/**
 * WebGPU Compute Solver for WindSim's 12-Level Global NWP Model.
 *
 * Mirrors NwpCpuSolver 1-to-1 on GPU using nwpDynamics.wgsl (6 storage buffers)
 * and nwpPhysics.wgsl (5 storage buffers), staying well below WebGPU's 8-buffer
 * per-stage limit.
 *
 * Uses 3 pre-bound RK3 stage uniform buffers + a 256-byte dynamic-offset physics
 * uniform ring so dozens of dynamics + physics steps execute in a single GPU
 * command buffer submission with zero CPU stalls and exact rotating-sun updates.
 */

import { CubedSphereGrid } from './cubedSphere';
import {
  DIAG2D_FLOATS,
  GRAD3D_FLOATS,
  NwpCpuSolver,
  NwpOptions,
  STATE3D_FLOATS,
  SURF2D_FLOATS,
} from './nwpCpu';
import {
  CP_WATER,
  NUM_LEVELS,
  PlanetParams,
  RHO_WATER,
  computeSunDirection,
  recommendedDynamicsDt,
} from './planetConfig';
import dynamicsWgsl from './nwpDynamics.wgsl?raw';
import physicsWgsl from './nwpPhysics.wgsl?raw';

const DYN_UNIFORM_BYTES = 64; // 16 x 4B
const PHYS_UNIFORM_STRIDE = 256; // WebGPU minUniformBufferOffsetAlignment
const MAX_BATCH_PHYS = 16; // up to 16 physics updates (48 dyn steps) per GPU submit (TDR-safe at 12 levels)

async function createCheckedShaderModule(
  device: GPUDevice,
  code: string,
  label: string,
): Promise<GPUShaderModule> {
  const mod = device.createShaderModule({ code, label });
  const info = await mod.getCompilationInfo();
  const errs = info.messages.filter((m) => m.type === 'error');
  if (errs.length > 0) {
    const formatted = errs
      .map((e) => `${label}:${e.lineNum}:${e.linePos} ${e.message}`)
      .join('\n');
    throw new Error(`WGSL compilation error in ${label}:\n${formatted}`);
  }
  return mod;
}

export class NwpGpuSolver {
  public readonly device: GPUDevice;
  public readonly grid: CubedSphereGrid;
  public params: PlanetParams;
  public readonly dtDyn: number;
  public readonly physicsInterval: number;
  public enablePhysics: boolean;
  public enableHyperdiff: boolean;
  public readonly nu4: number;

  public simTimeSec = 0;
  public stepCount = 0;
  private prevBaroSec = 0;

  // Exposed zero-copy GPU buffers for the 3D globe renderer & wind streamlines
  public readonly cellGeomBuffer: GPUBuffer;
  public readonly edgeGeomBuffer: GPUBuffer;
  public readonly statePoolBuffer: GPUBuffer;
  public readonly surfPoolBuffer: GPUBuffer;
  public readonly gradBuffer: GPUBuffer;
  public readonly diag2dBuffer: GPUBuffer;

  // Staging buffers for serialized async readbacks
  private readonly readSurfBuffer: GPUBuffer;
  private readonly readDiagBuffer: GPUBuffer;
  private readonly readState0Buffer: GPUBuffer;

  // Uniform buffers
  private readonly dynStageUniforms: GPUBuffer[]; // 3 static stage uniforms (stage 0, 1, 2)
  private readonly physUniformRing: GPUBuffer; // MAX_BATCH_PHYS * 256 bytes

  // Compute pipelines
  private readonly pHydro: GPUComputePipeline;
  private readonly pGrad: GPUComputePipeline;
  private readonly pFlux: GPUComputePipeline;
  private readonly pHdPrep: GPUComputePipeline;
  private readonly pHdLap: GPUComputePipeline;
  private readonly pHdApply: GPUComputePipeline;
  private readonly pDiagOnly: GPUComputePipeline;

  private readonly pOceanDiff: GPUComputePipeline;
  private readonly pColPhys: GPUComputePipeline;
  private readonly pBaroSnap: GPUComputePipeline;

  private readonly dynBindGroups: GPUBindGroup[]; // 3 bind groups matching dynStageUniforms[0..2]
  private readonly physBindGroup: GPUBindGroup;

  private readonly wgCols: number;
  private readonly wg3D: number;
  private readonly stateSlotBytes: number;
  private readonly surfSlotBytes: number;
  private readonly diagBytes: number;

  private readbackQueue: Promise<unknown> = Promise.resolve();
  private destroyed = false;

  private constructor(
    device: GPUDevice,
    grid: CubedSphereGrid,
    params: PlanetParams,
    opts: NwpOptions,
    dynMod: GPUShaderModule,
    physMod: GPUShaderModule,
  ) {
    this.device = device;
    this.grid = grid;
    this.params = { ...params };
    this.dtDyn = opts.dtDyn ?? recommendedDynamicsDt(grid.N, params.radiusM);
    this.physicsInterval = Math.max(1, opts.physicsInterval ?? 3);
    this.enablePhysics = opts.enablePhysics ?? true;
    this.enableHyperdiff = opts.enableHyperdiff ?? true;

    const tau2dx = opts.hyperdiffTauSec ?? 36000.0;
    const dx4 = Math.pow(grid.meanDxM, 4);
    const maxStableNu4 = (0.18 * Math.pow(grid.minDxM, 4)) / (64.0 * this.dtDyn);
    this.nu4 = Math.min(maxStableNu4, dx4 / (64.0 * tau2dx));

    const numCells = grid.numCells;
    const num3D = numCells * NUM_LEVELS;
    this.wgCols = Math.ceil(numCells / 64);
    this.wg3D = Math.ceil(num3D / 64);

    this.stateSlotBytes = num3D * STATE3D_FLOATS * 4;
    this.surfSlotBytes = numCells * SURF2D_FLOATS * 4;
    this.diagBytes = numCells * DIAG2D_FLOATS * 4;

    // Create static geometry storage buffers
    this.cellGeomBuffer = device.createBuffer({
      label: 'nwp-cellGeom',
      size: grid.cellGeom.byteLength,
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
    });
    device.queue.writeBuffer(
      this.cellGeomBuffer,
      0,
      grid.cellGeom.buffer,
      grid.cellGeom.byteOffset,
      grid.cellGeom.byteLength,
    );

    this.edgeGeomBuffer = device.createBuffer({
      label: 'nwp-edgeGeom',
      size: grid.edgeGeom.byteLength,
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
    });
    device.queue.writeBuffer(
      this.edgeGeomBuffer,
      0,
      grid.edgeGeom.buffer,
      grid.edgeGeom.byteOffset,
      grid.edgeGeom.byteLength,
    );

    // Pooled state buffers (4 slots each)
    this.statePoolBuffer = device.createBuffer({
      label: 'nwp-statePool',
      size: this.stateSlotBytes * 4,
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST | GPUBufferUsage.COPY_SRC,
    });
    this.surfPoolBuffer = device.createBuffer({
      label: 'nwp-surfPool',
      size: this.surfSlotBytes * 4,
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST | GPUBufferUsage.COPY_SRC,
    });
    this.gradBuffer = device.createBuffer({
      label: 'nwp-grad3d',
      size: num3D * GRAD3D_FLOATS * 4,
      usage: GPUBufferUsage.STORAGE,
    });
    this.diag2dBuffer = device.createBuffer({
      label: 'nwp-diag2d',
      size: this.diagBytes,
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST | GPUBufferUsage.COPY_SRC,
    });

    // Readback staging buffers
    this.readSurfBuffer = device.createBuffer({
      label: 'nwp-readSurf',
      size: this.surfSlotBytes,
      usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ,
    });
    this.readDiagBuffer = device.createBuffer({
      label: 'nwp-readDiag',
      size: this.diagBytes,
      usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ,
    });
    this.readState0Buffer = device.createBuffer({
      label: 'nwp-readState0',
      size: this.stateSlotBytes,
      usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ,
    });

    // Uniform buffers
    this.dynStageUniforms = [0, 1, 2].map((stage) =>
      device.createBuffer({
        label: `nwp-dynU-stage${stage}`,
        size: DYN_UNIFORM_BYTES,
        usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
      }),
    );
    this.physUniformRing = device.createBuffer({
      label: 'nwp-physU-ring',
      size: MAX_BATCH_PHYS * PHYS_UNIFORM_STRIDE,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    });

    // Explicit bind group layouts (allows sharing cleanly across all entry points)
    const dynBgl = device.createBindGroupLayout({
      label: 'nwp-dyn-bgl',
      entries: [
        { binding: 0, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'uniform' } },
        { binding: 1, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'read-only-storage' } },
        { binding: 2, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'read-only-storage' } },
        { binding: 3, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'storage' } },
        { binding: 4, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'storage' } },
        { binding: 5, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'storage' } },
        { binding: 6, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'storage' } },
      ],
    });
    const dynPl = device.createPipelineLayout({ bindGroupLayouts: [dynBgl] });

    const physBgl = device.createBindGroupLayout({
      label: 'nwp-phys-bgl',
      entries: [
        {
          binding: 0,
          visibility: GPUShaderStage.COMPUTE,
          buffer: { type: 'uniform', hasDynamicOffset: true },
        },
        { binding: 1, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'read-only-storage' } },
        { binding: 2, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'read-only-storage' } },
        { binding: 3, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'storage' } },
        { binding: 4, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'storage' } },
        { binding: 5, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'storage' } },
      ],
    });
    const physPl = device.createPipelineLayout({ bindGroupLayouts: [physBgl] });

    this.pHydro = device.createComputePipeline({
      label: 'nwp-hydro',
      layout: dynPl,
      compute: { module: dynMod, entryPoint: 'computeHydrostatic' },
    });
    this.pGrad = device.createComputePipeline({
      label: 'nwp-grad',
      layout: dynPl,
      compute: { module: dynMod, entryPoint: 'computeGradients' },
    });
    this.pFlux = device.createComputePipeline({
      label: 'nwp-flux',
      layout: dynPl,
      compute: { module: dynMod, entryPoint: 'computeFluxAndStage' },
    });
    this.pHdPrep = device.createComputePipeline({
      label: 'nwp-hd-prep',
      layout: dynPl,
      compute: { module: dynMod, entryPoint: 'hyperdiffPrep' },
    });
    this.pHdLap = device.createComputePipeline({
      label: 'nwp-hd-lap',
      layout: dynPl,
      compute: { module: dynMod, entryPoint: 'hyperdiffLap' },
    });
    this.pHdApply = device.createComputePipeline({
      label: 'nwp-hd-apply',
      layout: dynPl,
      compute: { module: dynMod, entryPoint: 'hyperdiffApply' },
    });
    this.pDiagOnly = device.createComputePipeline({
      label: 'nwp-diag-only',
      layout: dynPl,
      compute: { module: dynMod, entryPoint: 'updateDiagnostics' },
    });

    this.pOceanDiff = device.createComputePipeline({
      label: 'nwp-ocean-diff',
      layout: physPl,
      compute: { module: physMod, entryPoint: 'computeOceanHeatDiff' },
    });
    this.pColPhys = device.createComputePipeline({
      label: 'nwp-col-phys',
      layout: physPl,
      compute: { module: physMod, entryPoint: 'stepColumnPhysics' },
    });
    this.pBaroSnap = device.createComputePipeline({
      label: 'nwp-baro-snap',
      layout: physPl,
      compute: { module: physMod, entryPoint: 'snapshotBarometer' },
    });

    this.dynBindGroups = this.dynStageUniforms.map((ubuf, stage) =>
      device.createBindGroup({
        label: `nwp-dyn-bg-${stage}`,
        layout: dynBgl,
        entries: [
          { binding: 0, resource: { buffer: ubuf } },
          { binding: 1, resource: { buffer: this.cellGeomBuffer } },
          { binding: 2, resource: { buffer: this.edgeGeomBuffer } },
          { binding: 3, resource: { buffer: this.statePoolBuffer } },
          { binding: 4, resource: { buffer: this.surfPoolBuffer } },
          { binding: 5, resource: { buffer: this.gradBuffer } },
          { binding: 6, resource: { buffer: this.diag2dBuffer } },
        ],
      }),
    );

    this.physBindGroup = device.createBindGroup({
      label: 'nwp-phys-bg',
      layout: physBgl,
      entries: [
        {
          binding: 0,
          resource: { buffer: this.physUniformRing, offset: 0, size: 64 },
        },
        { binding: 1, resource: { buffer: this.cellGeomBuffer } },
        { binding: 2, resource: { buffer: this.edgeGeomBuffer } },
        { binding: 3, resource: { buffer: this.statePoolBuffer } },
        { binding: 4, resource: { buffer: this.surfPoolBuffer } },
        { binding: 5, resource: { buffer: this.diag2dBuffer } },
      ],
    });

    this.uploadDynamicsUniforms();
  }

  public static async create(
    device: GPUDevice,
    grid: CubedSphereGrid,
    params: PlanetParams,
    opts: NwpOptions = {},
  ): Promise<NwpGpuSolver> {
    const [dynMod, physMod] = await Promise.all([
      createCheckedShaderModule(device, dynamicsWgsl, 'nwpDynamics.wgsl'),
      createCheckedShaderModule(device, physicsWgsl, 'nwpPhysics.wgsl'),
    ]);
    return new NwpGpuSolver(device, grid, params, opts, dynMod, physMod);
  }

  /** Re-upload static cellGeom (e.g. after regenerating continents on same N) */
  public uploadGeometry(): void {
    this.device.queue.writeBuffer(
      this.cellGeomBuffer,
      0,
      this.grid.cellGeom.buffer,
      this.grid.cellGeom.byteOffset,
      this.grid.cellGeom.byteLength,
    );
  }

  /** Upload initial state from a CPU solver snapshot (guarantees identical initial conditions!) */
  public uploadFromCpu(cpu: NwpCpuSolver): void {
    this.simTimeSec = cpu.simTimeSec;
    this.stepCount = cpu.stepCount;
    this.prevBaroSec = cpu.simTimeSec;
    this.params = { ...cpu.params };
    this.uploadDynamicsUniforms();

    this.device.queue.writeBuffer(
      this.statePoolBuffer,
      0,
      cpu.state3d.buffer,
      cpu.state3d.byteOffset,
      cpu.state3d.byteLength,
    );
    this.device.queue.writeBuffer(
      this.surfPoolBuffer,
      0,
      cpu.surf2d.buffer,
      cpu.surf2d.byteOffset,
      cpu.surf2d.byteLength,
    );
    // Also initialize barometer prevPs in surfPool slot 3 .y
    const slot3Init = new Float32Array(this.grid.numCells * SURF2D_FLOATS);
    for (let c = 0; c < this.grid.numCells; c++) {
      slot3Init[c * SURF2D_FLOATS + 1] = cpu.surf2d[c * SURF2D_FLOATS + 0];
    }
    this.device.queue.writeBuffer(
      this.surfPoolBuffer,
      this.surfSlotBytes * 3,
      slot3Init.buffer,
      slot3Init.byteOffset,
      slot3Init.byteLength,
    );
    this.device.queue.writeBuffer(
      this.diag2dBuffer,
      0,
      cpu.diag2d.buffer,
      cpu.diag2d.byteOffset,
      cpu.diag2d.byteLength,
    );
  }

  /** Update planetary runtime parameters (axial tilt, year length, ocean depth, diurnal cycle) */
  public updateParams(params: PlanetParams): void {
    this.params = { ...params };
    this.uploadDynamicsUniforms();
  }

  private uploadDynamicsUniforms(): void {
    const sun = computeSunDirection(this.simTimeSec, this.params);
    const omegaRot = (2.0 * Math.PI) / this.params.dayLengthSec;
    // Stage 0: base=0, in=0, out=1
    // Stage 1: base=0, in=1, out=2
    // Stage 2: base=0, in=2, out=0
    const configs: [number, number, number, number][] = [
      [0, 0, 1, 0],
      [0, 1, 2, 1],
      [0, 2, 0, 2],
    ];
    for (let s = 0; s < 3; s++) {
      const [baseSlot, inSlot, outSlot, stage] = configs[s];
      const buf = new ArrayBuffer(DYN_UNIFORM_BYTES);
      const u32 = new Uint32Array(buf);
      const f32 = new Float32Array(buf);
      u32[0] = this.grid.numCells;
      u32[1] = baseSlot;
      u32[2] = inSlot;
      u32[3] = outSlot;
      u32[4] = stage;
      u32[5] = 0;
      u32[6] = 0;
      u32[7] = 0;
      f32[8] = this.dtDyn;
      f32[9] = omegaRot;
      f32[10] = this.params.radiusM;
      f32[11] = this.nu4;
      f32[12] = sun.sunX;
      f32[13] = sun.sunY;
      f32[14] = sun.sunZ;
      f32[15] = this.params.solarConstant;
      this.device.queue.writeBuffer(this.dynStageUniforms[s], 0, buf);
    }
  }

  private writePhysUniform(
    targetBuf: ArrayBuffer,
    byteOffset: number,
    simTimeSec: number,
    dtPhys: number,
    baroDtHr: number,
  ): void {
    const sun = computeSunDirection(simTimeSec, this.params);
    const cOcean = RHO_WATER * CP_WATER * this.params.oceanMixedLayerM;
    const cLand = 7.5e5;
    const yearScale = 365.25 / Math.max(20.0, this.params.yearDays);
    const kOceanDiff = Math.min(
      0.45e5 * yearScale,
      (0.15 * this.grid.minDxM * this.grid.minDxM) / Math.max(1.0, dtPhys),
    );

    const u32 = new Uint32Array(targetBuf, byteOffset, 16);
    const f32 = new Float32Array(targetBuf, byteOffset, 16);
    u32[0] = this.grid.numCells;
    u32[1] = this.params.diurnalCycle ? 1 : 0;
    u32[2] = 0;
    u32[3] = 0;
    f32[4] = dtPhys;
    f32[5] = this.params.solarConstant;
    f32[6] = sun.sunX;
    f32[7] = sun.sunY;
    f32[8] = sun.sunZ;
    f32[9] = Math.sin(sun.declRad);
    f32[10] = Math.cos(sun.declRad);
    f32[11] = cOcean;
    f32[12] = cLand;
    f32[13] = kOceanDiff;
    f32[14] = baroDtHr;
    f32[15] = 0.0;
  }

  /**
   * Encode and submit `numSteps` dynamics steps (and intervening physics/barometer passes)
   * on the GPU with zero CPU readbacks. Automatically chunks large batches to fit
   * MAX_BATCH_PHYS dynamic uniform slots cleanly.
   */
  public stepMany(numSteps: number): void {
    if (this.destroyed || numSteps <= 0) return;

    let remaining = numSteps;
    const maxStepsPerSubmit = MAX_BATCH_PHYS * this.physicsInterval;

    while (remaining > 0) {
      const batchSteps = Math.min(remaining, maxStepsPerSubmit);
      this.submitBatch(batchSteps);
      remaining -= batchSteps;
    }
  }

  private submitBatch(batchSteps: number): void {
    const dt = this.dtDyn;
    const dtPhys = dt * this.physicsInterval;

    // Pre-plan physics & barometer uniform ring entries for this batch
    const physRingCpu = new ArrayBuffer(MAX_BATCH_PHYS * PHYS_UNIFORM_STRIDE);
    interface StepEvent {
      runPhysics: boolean;
      physSlot: number;
      runBaro: boolean;
      baroSlot: number;
    }
    const events: StepEvent[] = [];
    let physSlotsUsed = 0;

    let simT = this.simTimeSec;
    let stepN = this.stepCount;
    let lastBaroT = this.prevBaroSec;

    for (let s = 0; s < batchSteps; s++) {
      stepN++;
      simT += dt;
      const runPhysics = this.enablePhysics && stepN % this.physicsInterval === 0;
      const runBaro = simT - lastBaroT >= 3600.0;

      // Ensure we never exceed MAX_BATCH_PHYS uniform slots in one submit
      const slotsNeeded = (runPhysics ? 1 : 0) + (runBaro && !runPhysics ? 1 : 0);
      if (physSlotsUsed + slotsNeeded > MAX_BATCH_PHYS) {
        // Flush remaining steps in next chunk
        this.executePlannedBatch(events, physRingCpu, physSlotsUsed);
        this.submitBatch(batchSteps - s);
        return;
      }

      let physSlot = -1;
      let baroSlot = -1;
      let baroDtHr = 0.0;
      if (runBaro) {
        baroDtHr = (simT - lastBaroT) / 3600.0;
        lastBaroT = simT;
      }
      if (runPhysics || runBaro) {
        physSlot = physSlotsUsed++;
        baroSlot = physSlot;
        this.writePhysUniform(physRingCpu, physSlot * PHYS_UNIFORM_STRIDE, simT, dtPhys, baroDtHr);
      }
      events.push({ runPhysics, physSlot, runBaro, baroSlot });
    }

    this.simTimeSec = simT;
    this.stepCount = stepN;
    this.prevBaroSec = lastBaroT;

    this.executePlannedBatch(events, physRingCpu, physSlotsUsed);
  }

  private executePlannedBatch(
    events: { runPhysics: boolean; physSlot: number; runBaro: boolean; baroSlot: number }[],
    physRingCpu: ArrayBuffer,
    physSlotsUsed: number,
  ): void {
    if (physSlotsUsed > 0) {
      this.device.queue.writeBuffer(
        this.physUniformRing,
        0,
        physRingCpu,
        0,
        physSlotsUsed * PHYS_UNIFORM_STRIDE,
      );
    }

    const encoder = this.device.createCommandEncoder({ label: 'nwp-batch' });
    const pass = encoder.beginComputePass({ label: 'nwp-compute-pass' });

    for (let i = 0; i < events.length; i++) {
      const ev = events[i];

      // 3-Stage SSP-RK3 dynamics
      for (let st = 0; st < 3; st++) {
        pass.setBindGroup(0, this.dynBindGroups[st]);
        pass.setPipeline(this.pHydro);
        pass.dispatchWorkgroups(this.wgCols);

        pass.setPipeline(this.pGrad);
        pass.dispatchWorkgroups(this.wg3D);

        pass.setPipeline(this.pFlux);
        pass.dispatchWorkgroups(this.wgCols);
      }

      // Conservative biharmonic hyperdiffusion
      if (this.enableHyperdiff) {
        pass.setBindGroup(0, this.dynBindGroups[0]);
        pass.setPipeline(this.pHdPrep);
        pass.dispatchWorkgroups(this.wg3D);

        pass.setPipeline(this.pHdLap);
        pass.dispatchWorkgroups(this.wg3D);

        pass.setPipeline(this.pHdApply);
        pass.dispatchWorkgroups(this.wg3D);
      }

      // Operator-split column physics
      if (ev.runPhysics) {
        const dynOff = ev.physSlot * PHYS_UNIFORM_STRIDE;
        pass.setBindGroup(0, this.physBindGroup, [dynOff]);
        pass.setPipeline(this.pOceanDiff);
        pass.dispatchWorkgroups(this.wgCols);

        pass.setPipeline(this.pColPhys);
        pass.dispatchWorkgroups(this.wgCols);
      } else if (!this.enablePhysics && i === events.length - 1) {
        pass.setBindGroup(0, this.dynBindGroups[0]);
        pass.setPipeline(this.pHydro);
        pass.dispatchWorkgroups(this.wgCols);
        pass.setPipeline(this.pDiagOnly);
        pass.dispatchWorkgroups(this.wgCols);
      }

      if (ev.runBaro) {
        const dynOff = ev.baroSlot * PHYS_UNIFORM_STRIDE;
        pass.setBindGroup(0, this.physBindGroup, [dynOff]);
        pass.setPipeline(this.pBaroSnap);
        pass.dispatchWorkgroups(this.wgCols);
      }
    }

    pass.end();
    this.device.queue.submit([encoder.finish()]);
  }

  /** Serialized async readback of active 2D surface + diagnostics for telemetry/probe/charts */
  public readbackSurfaceAndDiag(): Promise<{ surf2d: Float32Array; diag2d: Float32Array }> {
    const empty = () => ({
      surf2d: new Float32Array(this.grid.numCells * SURF2D_FLOATS),
      diag2d: new Float32Array(this.grid.numCells * DIAG2D_FLOATS),
    });
    const task = this.readbackQueue.then(async () => {
      if (this.destroyed) return empty();
      const enc = this.device.createCommandEncoder({ label: 'nwp-readback-2d' });
      enc.copyBufferToBuffer(this.surfPoolBuffer, 0, this.readSurfBuffer, 0, this.surfSlotBytes);
      enc.copyBufferToBuffer(this.diag2dBuffer, 0, this.readDiagBuffer, 0, this.diagBytes);
      this.device.queue.submit([enc.finish()]);

      try {
        await Promise.all([
          this.readSurfBuffer.mapAsync(GPUMapMode.READ),
          this.readDiagBuffer.mapAsync(GPUMapMode.READ),
        ]);
      } catch (err) {
        if (this.destroyed) return empty();
        throw err;
      }
      if (this.destroyed) return empty();
      const surf2d = new Float32Array(this.readSurfBuffer.getMappedRange().slice(0));
      const diag2d = new Float32Array(this.readDiagBuffer.getMappedRange().slice(0));
      this.readSurfBuffer.unmap();
      this.readDiagBuffer.unmap();
      return { surf2d, diag2d };
    });
    this.readbackQueue = task.catch(() => {});
    return task;
  }

  /** Serialized async readback of full 3D state slot 0 (for CPU vs GPU parity benchmark) */
  public readbackFullState(): Promise<{
    state3d: Float32Array;
    surf2d: Float32Array;
    diag2d: Float32Array;
  }> {
    const empty = () => ({
      state3d: new Float32Array(this.grid.numCells * NUM_LEVELS * STATE3D_FLOATS),
      surf2d: new Float32Array(this.grid.numCells * SURF2D_FLOATS),
      diag2d: new Float32Array(this.grid.numCells * DIAG2D_FLOATS),
    });
    const task = this.readbackQueue.then(async () => {
      if (this.destroyed) return empty();
      const enc = this.device.createCommandEncoder({ label: 'nwp-readback-full' });
      enc.copyBufferToBuffer(this.statePoolBuffer, 0, this.readState0Buffer, 0, this.stateSlotBytes);
      enc.copyBufferToBuffer(this.surfPoolBuffer, 0, this.readSurfBuffer, 0, this.surfSlotBytes);
      enc.copyBufferToBuffer(this.diag2dBuffer, 0, this.readDiagBuffer, 0, this.diagBytes);
      this.device.queue.submit([enc.finish()]);

      try {
        await Promise.all([
          this.readState0Buffer.mapAsync(GPUMapMode.READ),
          this.readSurfBuffer.mapAsync(GPUMapMode.READ),
          this.readDiagBuffer.mapAsync(GPUMapMode.READ),
        ]);
      } catch (err) {
        if (this.destroyed) return empty();
        throw err;
      }
      if (this.destroyed) return empty();
      const state3d = new Float32Array(this.readState0Buffer.getMappedRange().slice(0));
      const surf2d = new Float32Array(this.readSurfBuffer.getMappedRange().slice(0));
      const diag2d = new Float32Array(this.readDiagBuffer.getMappedRange().slice(0));
      this.readState0Buffer.unmap();
      this.readSurfBuffer.unmap();
      this.readDiagBuffer.unmap();
      return { state3d, surf2d, diag2d };
    });
    this.readbackQueue = task.catch(() => {});
    return task;
  }

  public destroy(): void {
    this.destroyed = true;
    this.cellGeomBuffer.destroy();
    this.edgeGeomBuffer.destroy();
    this.statePoolBuffer.destroy();
    this.surfPoolBuffer.destroy();
    this.gradBuffer.destroy();
    this.diag2dBuffer.destroy();
    this.readSurfBuffer.destroy();
    this.readDiagBuffer.destroy();
    this.readState0Buffer.destroy();
    this.physUniformRing.destroy();
    for (const u of this.dynStageUniforms) u.destroy();
  }
}
