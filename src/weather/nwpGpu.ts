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
  NUM_LEVELS,
  PlanetParams,
  computeSunDirection,
  recommendedDynamicsDt,
} from './planetConfig';
import dynamicsWgsl from './nwpDynamics.wgsl?raw';
import physicsWgsl from './nwpPhysics.wgsl?raw';

const DYN_UNIFORM_BYTES = 64; // 16 x 4B
const PHYS_UNIFORM_STRIDE = 256; // WebGPU minUniformBufferOffsetAlignment
const MAX_BATCH_PHYS = 16; // up to 16 physics updates (48 dyn steps) per GPU submit (TDR-safe at 12 levels)

export interface KernelTimingEntry {
  name: string;
  calls: number;
  totalMs: number;
  msPerStep: number;
  msPerCall: number;
  pct: number;
}

export interface NwpGpuProfileResult {
  gridN: number;
  numCells: number;
  usedTimestampQuery: boolean;
  profiledSteps: number;
  singlePassBatchSteps: number;
  singlePassMsPerStep: number;
  singlePassMaxStepsPerSec: number;
  splitPassWallMsPerStep: number;
  sumKernelsMsPerStep: number;
  kernels: KernelTimingEntry[];
}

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
  private readonly readSurfSlot3Buffer: GPUBuffer;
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
  private readonly wgFluxCols: number;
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
    this.wgFluxCols = Math.ceil(numCells / 8); // matches @workgroup_size(12, 8, 1) in computeFluxAndStage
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
    this.readSurfSlot3Buffer = device.createBuffer({
      label: 'nwp-readSurfSlot3',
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

  public get prevPsTimeSec(): number {
    return this.prevBaroSec;
  }

  public set prevPsTimeSec(v: number) {
    this.prevBaroSec = v;
  }

  /** Upload initial state from a CPU solver snapshot (guarantees identical initial conditions!) */
  public uploadFromCpu(cpu: NwpCpuSolver): void {
    this.simTimeSec = cpu.simTimeSec;
    this.stepCount = cpu.stepCount;
    this.prevBaroSec = cpu.prevPsTimeSec;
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
    // Also initialize barometer prevPs (.y) and ocean mixed-layer depth (.z) in surfPool slot 3
    const slot3Init = new Float32Array(this.grid.numCells * SURF2D_FLOATS);
    for (let c = 0; c < this.grid.numCells; c++) {
      const prevPsVal = cpu.prevPs[c];
      slot3Init[c * SURF2D_FLOATS + 1] =
        prevPsVal > 0 ? prevPsVal : cpu.surf2d[c * SURF2D_FLOATS + 0];
      slot3Init[c * SURF2D_FLOATS + 2] = cpu.oceanMixDepth[c];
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
    const hOceanBase = this.params.oceanMixedLayerM;
    const hOceanStorm = Math.max(hOceanBase, 42.0);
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
    f32[11] = hOceanBase;
    f32[12] = cLand;
    f32[13] = kOceanDiff;
    f32[14] = baroDtHr;
    f32[15] = hOceanStorm;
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
        pass.dispatchWorkgroups(this.wgFluxCols);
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

  /** Serialized async readback of full lossless 3D/2D state + slot 3 (hMix & prevPs) for parity & checkpoints */
  public readbackFullState(): Promise<{
    state3d: Float32Array;
    surf2d: Float32Array;
    diag2d: Float32Array;
    oceanMixDepth: Float32Array;
    prevPs: Float32Array;
    prevPsTimeSec: number;
  }> {
    const empty = () => ({
      state3d: new Float32Array(this.grid.numCells * NUM_LEVELS * STATE3D_FLOATS),
      surf2d: new Float32Array(this.grid.numCells * SURF2D_FLOATS),
      diag2d: new Float32Array(this.grid.numCells * DIAG2D_FLOATS),
      oceanMixDepth: new Float32Array(this.grid.numCells),
      prevPs: new Float32Array(this.grid.numCells),
      prevPsTimeSec: this.prevBaroSec,
    });
    const task = this.readbackQueue.then(async () => {
      if (this.destroyed) return empty();
      const enc = this.device.createCommandEncoder({ label: 'nwp-readback-full' });
      enc.copyBufferToBuffer(this.statePoolBuffer, 0, this.readState0Buffer, 0, this.stateSlotBytes);
      enc.copyBufferToBuffer(this.surfPoolBuffer, 0, this.readSurfBuffer, 0, this.surfSlotBytes);
      enc.copyBufferToBuffer(
        this.surfPoolBuffer,
        this.surfSlotBytes * 3,
        this.readSurfSlot3Buffer,
        0,
        this.surfSlotBytes,
      );
      enc.copyBufferToBuffer(this.diag2dBuffer, 0, this.readDiagBuffer, 0, this.diagBytes);
      this.device.queue.submit([enc.finish()]);

      try {
        await Promise.all([
          this.readState0Buffer.mapAsync(GPUMapMode.READ),
          this.readSurfBuffer.mapAsync(GPUMapMode.READ),
          this.readSurfSlot3Buffer.mapAsync(GPUMapMode.READ),
          this.readDiagBuffer.mapAsync(GPUMapMode.READ),
        ]);
      } catch (err) {
        if (this.destroyed) return empty();
        throw err;
      }
      if (this.destroyed) return empty();
      const state3d = new Float32Array(this.readState0Buffer.getMappedRange().slice(0));
      const surf2d = new Float32Array(this.readSurfBuffer.getMappedRange().slice(0));
      const slot3 = new Float32Array(this.readSurfSlot3Buffer.getMappedRange().slice(0));
      const diag2d = new Float32Array(this.readDiagBuffer.getMappedRange().slice(0));
      this.readState0Buffer.unmap();
      this.readSurfBuffer.unmap();
      this.readSurfSlot3Buffer.unmap();
      this.readDiagBuffer.unmap();

      const n = this.grid.numCells;
      const oceanMixDepth = new Float32Array(n);
      const prevPs = new Float32Array(n);
      for (let c = 0; c < n; c++) {
        prevPs[c] = slot3[c * SURF2D_FLOATS + 1];
        oceanMixDepth[c] = slot3[c * SURF2D_FLOATS + 2];
      }
      return {
        state3d,
        surf2d,
        diag2d,
        oceanMixDepth,
        prevPs,
        prevPsTimeSec: this.prevBaroSec,
      };
    });
    this.readbackQueue = task.catch(() => {});
    return task;
  }

  /**
   * Run an execution profile directly on the active GPU solver:
   *  1. Measures production single-pass `stepMany(batchSteps)` GPU wall time (pure compute ceiling).
   *  2. If `timestamp-query` is available, runs `profileSteps` (default 6 = 2 full physics cycles)
   *     with per-kernel compute passes + GPU hardware timestampWrites to break down every WGSL kernel.
   *  3. Falls back cleanly to `onSubmittedWorkDone()` phase timings if `timestamp-query` is unavailable.
   */
  public async profileSteps(
    singlePassBatchSteps: number,
    profileSteps = 6,
  ): Promise<NwpGpuProfileResult> {
    const emptyRes = (): NwpGpuProfileResult => ({
      gridN: this.grid.N,
      numCells: this.grid.numCells,
      usedTimestampQuery: this.device.features.has('timestamp-query'),
      profiledSteps: 0,
      singlePassBatchSteps,
      singlePassMsPerStep: 0,
      singlePassMaxStepsPerSec: 0,
      splitPassWallMsPerStep: 0,
      sumKernelsMsPerStep: 0,
      kernels: [],
    });

    const task = this.readbackQueue.then(async (): Promise<NwpGpuProfileResult> => {
      if (this.destroyed) return emptyRes();

      const hasTs = this.device.features.has('timestamp-query');
      const batchN = Math.max(this.physicsInterval, Math.min(MAX_BATCH_PHYS * this.physicsInterval, singlePassBatchSteps));

      // 1. Measure production single-pass batched GPU throughput (warm up 1 step, then time 2 batches)
      await this.device.queue.onSubmittedWorkDone();
      const tBatch0 = performance.now();
      this.stepMany(batchN);
      this.stepMany(batchN);
      await this.device.queue.onSubmittedWorkDone();
      const singlePassMsPerStep = (performance.now() - tBatch0) / (2 * batchN);
      const singlePassMaxStepsPerSec = singlePassMsPerStep > 0 ? 1000.0 / singlePassMsPerStep : 0;

      if (this.destroyed) return emptyRes();

      // 2. Per-kernel hardware GPU timestamps (split each kernel into its own timed compute pass)
      const nSteps = Math.max(this.physicsInterval, Math.min(12, profileSteps));
      const dt = this.dtDyn;
      const dtPhys = dt * this.physicsInterval;

      if (!hasTs) {
        // Fallback: isolate RK3 vs Hyperdiff vs Physics using onSubmittedWorkDone wall clock
        const prevPhys = this.enablePhysics;
        const prevHd = this.enableHyperdiff;
        const measureMode = async (phys: boolean, hd: boolean, steps: number): Promise<number> => {
          this.enablePhysics = phys;
          this.enableHyperdiff = hd;
          await this.device.queue.onSubmittedWorkDone();
          const t0 = performance.now();
          this.stepMany(steps);
          await this.device.queue.onSubmittedWorkDone();
          return (performance.now() - t0) / steps;
        };
        const msDynOnly = await measureMode(false, false, nSteps);
        const msDynHd = await measureMode(false, true, nSteps);
        const msFull = await measureMode(true, true, nSteps);
        this.enablePhysics = prevPhys;
        this.enableHyperdiff = prevHd;

        const msHd = Math.max(0, msDynHd - msDynOnly);
        const msPhys = Math.max(0, msFull - msDynHd);
        const tot = Math.max(1e-6, msDynOnly + msHd + msPhys);
        const kernels: KernelTimingEntry[] = [
          { name: 'RK3 Dynamics (all)', calls: nSteps * 9, totalMs: msDynOnly * nSteps, msPerStep: msDynOnly, msPerCall: msDynOnly / 9, pct: (100 * msDynOnly) / tot },
          { name: 'Hyperdiffusion (∇⁴)', calls: nSteps * 3, totalMs: msHd * nSteps, msPerStep: msHd, msPerCall: msHd / 3, pct: (100 * msHd) / tot },
          { name: 'Column Physics + Ocn', calls: Math.max(1, Math.floor(nSteps / this.physicsInterval)) * 2, totalMs: msPhys * nSteps, msPerStep: msPhys, msPerCall: msPhys * this.physicsInterval, pct: (100 * msPhys) / tot },
        ].sort((a, b) => b.msPerStep - a.msPerStep);

        return {
          gridN: this.grid.N,
          numCells: this.grid.numCells,
          usedTimestampQuery: false,
          profiledSteps: nSteps,
          singlePassBatchSteps: batchN,
          singlePassMsPerStep,
          singlePassMaxStepsPerSec,
          splitPassWallMsPerStep: msFull,
          sumKernelsMsPerStep: tot,
          kernels,
        };
      }

      // Plan nSteps physics/baro uniform ring slots identically to submitBatch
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

      for (let s = 0; s < nSteps; s++) {
        stepN++;
        simT += dt;
        const runPhysics = this.enablePhysics && stepN % this.physicsInterval === 0;
        const runBaro = simT - lastBaroT >= 3600.0;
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

      if (physSlotsUsed > 0) {
        this.device.queue.writeBuffer(
          this.physUniformRing,
          0,
          physRingCpu,
          0,
          physSlotsUsed * PHYS_UNIFORM_STRIDE,
        );
      }

      // Count exact passes needed (2 timestamps per pass)
      let passCount = 0;
      for (const ev of events) {
        passCount += 9; // 3 x (hydro + grad + flux)
        if (this.enableHyperdiff) passCount += 3;
        if (ev.runPhysics) passCount += 2;
        if (ev.runBaro) passCount += 1;
      }
      const queryCount = passCount * 2;
      const querySet = this.device.createQuerySet({
        label: 'nwp-profile-ts',
        type: 'timestamp',
        count: queryCount,
      });
      const resolveBuf = this.device.createBuffer({
        label: 'nwp-profile-ts-resolve',
        size: queryCount * 8,
        usage: GPUBufferUsage.QUERY_RESOLVE | GPUBufferUsage.COPY_SRC,
      });
      const readBuf = this.device.createBuffer({
        label: 'nwp-profile-ts-read',
        size: queryCount * 8,
        usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ,
      });

      const passNames: string[] = [];
      try {
        await this.device.queue.onSubmittedWorkDone();
        const tSplit0 = performance.now();
        const encoder = this.device.createCommandEncoder({ label: 'nwp-profile-batch' });
        let qIdx = 0;

        const dispatchTimed = (
          name: string,
          bg: GPUBindGroup,
          pipeline: GPUComputePipeline,
          wg: number,
          dynOffsets?: number[],
        ): void => {
          const pass = encoder.beginComputePass({
            label: `prof-${name}`,
            timestampWrites: {
              querySet,
              beginningOfPassWriteIndex: qIdx,
              endOfPassWriteIndex: qIdx + 1,
            },
          });
          qIdx += 2;
          passNames.push(name);
          if (dynOffsets) {
            pass.setBindGroup(0, bg, dynOffsets);
          } else {
            pass.setBindGroup(0, bg);
          }
          pass.setPipeline(pipeline);
          pass.dispatchWorkgroups(wg);
          pass.end();
        };

        for (let i = 0; i < events.length; i++) {
          const ev = events[i];
          for (let st = 0; st < 3; st++) {
            const bg = this.dynBindGroups[st];
            dispatchTimed('computeHydrostatic', bg, this.pHydro, this.wgCols);
            dispatchTimed('computeGradients', bg, this.pGrad, this.wg3D);
            dispatchTimed('computeFluxAndStage', bg, this.pFlux, this.wgFluxCols);
          }
          if (this.enableHyperdiff) {
            const bg0 = this.dynBindGroups[0];
            dispatchTimed('hyperdiffPrep', bg0, this.pHdPrep, this.wg3D);
            dispatchTimed('hyperdiffLap', bg0, this.pHdLap, this.wg3D);
            dispatchTimed('hyperdiffApply', bg0, this.pHdApply, this.wg3D);
          }
          if (ev.runPhysics) {
            const dynOff = [ev.physSlot * PHYS_UNIFORM_STRIDE];
            dispatchTimed('computeOceanHeatDiff', this.physBindGroup, this.pOceanDiff, this.wgCols, dynOff);
            dispatchTimed('stepColumnPhysics', this.physBindGroup, this.pColPhys, this.wgCols, dynOff);
          }
          if (ev.runBaro) {
            const dynOff = [ev.baroSlot * PHYS_UNIFORM_STRIDE];
            dispatchTimed('snapshotBarometer', this.physBindGroup, this.pBaroSnap, this.wgCols, dynOff);
          }
        }

        encoder.resolveQuerySet(querySet, 0, queryCount, resolveBuf, 0);
        encoder.copyBufferToBuffer(resolveBuf, 0, readBuf, 0, queryCount * 8);
        this.device.queue.submit([encoder.finish()]);
        await this.device.queue.onSubmittedWorkDone();
        const splitPassWallMsPerStep = (performance.now() - tSplit0) / nSteps;

        if (this.destroyed) return emptyRes();
        await readBuf.mapAsync(GPUMapMode.READ);
        const ts = new BigUint64Array(readBuf.getMappedRange().slice(0));
        readBuf.unmap();

        const acc = new Map<string, { calls: number; ns: number }>();
        let totalNs = 0;
        for (let p = 0; p < passNames.length; p++) {
          const t0 = ts[p * 2];
          const t1 = ts[p * 2 + 1];
          const dtNs = t1 >= t0 ? Number(t1 - t0) : 0;
          totalNs += dtNs;
          const prev = acc.get(passNames[p]) ?? { calls: 0, ns: 0 };
          prev.calls += 1;
          prev.ns += dtNs;
          acc.set(passNames[p], prev);
        }

        const totalMsAll = totalNs / 1e6;
        const sumKernelsMsPerStep = totalMsAll / nSteps;
        const kernels: KernelTimingEntry[] = Array.from(acc.entries())
          .map(([name, v]) => {
            const totalMs = v.ns / 1e6;
            return {
              name,
              calls: v.calls,
              totalMs,
              msPerStep: totalMs / nSteps,
              msPerCall: totalMs / Math.max(1, v.calls),
              pct: totalMsAll > 0 ? (100 * totalMs) / totalMsAll : 0,
            };
          })
          .sort((a, b) => b.msPerStep - a.msPerStep);

        return {
          gridN: this.grid.N,
          numCells: this.grid.numCells,
          usedTimestampQuery: true,
          profiledSteps: nSteps,
          singlePassBatchSteps: batchN,
          singlePassMsPerStep,
          singlePassMaxStepsPerSec,
          splitPassWallMsPerStep,
          sumKernelsMsPerStep,
          kernels,
        };
      } finally {
        querySet.destroy();
        resolveBuf.destroy();
        readBuf.destroy();
      }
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
    this.readSurfSlot3Buffer.destroy();
    this.readDiagBuffer.destroy();
    this.readState0Buffer.destroy();
    this.physUniformRing.destroy();
    for (const u of this.dynStageUniforms) u.destroy();
  }
}
