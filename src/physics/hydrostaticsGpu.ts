import { HullMesh } from '../geometry/mesh';
import { vec3 } from '../math/vec3';
import { HydroDampingConfig, HydroResult } from './hydrostaticsCpu';
import hydroWgsl from './hydrostatics.wgsl?raw';
import { KelvinWakeConfig } from './kelvinWakeCpu';
import { MassProperties } from './mass';
import { GRAVITY, RigidBodyState, SEAWATER_DENSITY, getHullOriginWorld } from './rigidBody';
import { SeaStateConfig, packWavesToFloat32 } from './waterSurface';

const WORKGROUP_SIZE = 64;
// HydroUniforms: 8 vec4 (32 floats) + 4 * 2 vec4 waves (32 floats) = 64 floats = 256 bytes
const UNIFORM_FLOATS = 64;
const WG_SUM_FLOATS = 16; // 4 vec4 per workgroup

/**
 * WebGPU compute shader hydrostatics + ITTC-57 friction + zero-copy Kelvin-wake pressure solver.
 */
export class HydrostaticsGPU {
  private device: GPUDevice;
  private pipeline: GPUComputePipeline;
  private bindGroupLayout: GPUBindGroupLayout;

  private uniformBuffer: GPUBuffer;
  private uniformData = new Float32Array(UNIFORM_FLOATS);
  private waveScratch = new Float32Array(32);

  private vertexBuffer?: GPUBuffer;
  private triIndexBuffer?: GPUBuffer;
  private wgSumsBuffer!: GPUBuffer;
  private readbackBuffer!: GPUBuffer;
  public triMetricsBuffer!: GPUBuffer;
  private wakeEtaBandsBuffer: GPUBuffer;

  private bindGroup!: GPUBindGroup;
  private triangleCount = 0;
  private numWorkgroups = 0;
  private computeQueue: Promise<unknown> = Promise.resolve();

  constructor(device: GPUDevice, wakeEtaBandsBuffer: GPUBuffer) {
    this.device = device;
    this.wakeEtaBandsBuffer = wakeEtaBandsBuffer;

    const shaderModule = device.createShaderModule({
      label: 'Hydrostatics Compute Shader',
      code: hydroWgsl,
    });

    this.bindGroupLayout = device.createBindGroupLayout({
      label: 'Hydrostatics BindGroupLayout',
      entries: [
        { binding: 0, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'uniform' } },
        { binding: 1, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'read-only-storage' } },
        { binding: 2, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'read-only-storage' } },
        { binding: 3, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'storage' } },
        { binding: 4, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'storage' } },
        { binding: 5, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'read-only-storage' } },
      ],
    });

    this.pipeline = device.createComputePipeline({
      label: 'Hydrostatics Compute Pipeline',
      layout: device.createPipelineLayout({ bindGroupLayouts: [this.bindGroupLayout] }),
      compute: { module: shaderModule, entryPoint: 'main' },
    });

    this.uniformBuffer = device.createBuffer({
      label: 'Hydrostatics Uniforms',
      size: UNIFORM_FLOATS * 4,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    });
  }

  public updateVertexPositions(mesh: HullMesh): void {
    if (!this.vertexBuffer) return;
    const vertCount = mesh.positions.length / 3;
    const packedVerts = new Float32Array(vertCount * 4);
    for (let i = 0; i < vertCount; i++) {
      packedVerts[i * 4 + 0] = mesh.positions[i * 3 + 0];
      packedVerts[i * 4 + 1] = mesh.positions[i * 3 + 1];
      packedVerts[i * 4 + 2] = mesh.positions[i * 3 + 2];
    }
    this.device.queue.writeBuffer(this.vertexBuffer, 0, packedVerts);
  }

  public uploadMesh(mesh: HullMesh): void {
    const oldBuffers = [
      this.vertexBuffer,
      this.triIndexBuffer,
      this.wgSumsBuffer,
      this.readbackBuffer,
      this.triMetricsBuffer,
    ].filter((b): b is GPUBuffer => Boolean(b));
    if (oldBuffers.length > 0) {
      void this.computeQueue.finally(() => {
        for (const b of oldBuffers) b.destroy();
      });
    }

    const vertCount = mesh.positions.length / 3;
    this.triangleCount = mesh.triangleCount;
    this.numWorkgroups = Math.max(1, Math.ceil(this.triangleCount / WORKGROUP_SIZE));

    const packedVerts = new Float32Array(vertCount * 4);
    for (let i = 0; i < vertCount; i++) {
      packedVerts[i * 4 + 0] = mesh.positions[i * 3 + 0];
      packedVerts[i * 4 + 1] = mesh.positions[i * 3 + 1];
      packedVerts[i * 4 + 2] = mesh.positions[i * 3 + 2];
    }

    const packedTris = new Uint32Array(this.triangleCount * 4);
    for (let t = 0; t < this.triangleCount; t++) {
      packedTris[t * 4 + 0] = mesh.indices[t * 3 + 0];
      packedTris[t * 4 + 1] = mesh.indices[t * 3 + 1];
      packedTris[t * 4 + 2] = mesh.indices[t * 3 + 2];
    }

    this.vertexBuffer = this.device.createBuffer({
      label: 'Hydro Vertices',
      size: packedVerts.byteLength,
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
    });
    this.device.queue.writeBuffer(this.vertexBuffer, 0, packedVerts);

    this.triIndexBuffer = this.device.createBuffer({
      label: 'Hydro Triangles',
      size: packedTris.byteLength,
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
    });
    this.device.queue.writeBuffer(this.triIndexBuffer, 0, packedTris);

    const wgByteSize = this.numWorkgroups * WG_SUM_FLOATS * 4;
    this.wgSumsBuffer = this.device.createBuffer({
      label: 'Hydro Workgroup Sums',
      size: wgByteSize,
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC,
    });

    this.readbackBuffer = this.device.createBuffer({
      label: 'Hydro Readback',
      size: wgByteSize,
      usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST,
    });

    this.triMetricsBuffer = this.device.createBuffer({
      label: 'Hydro Per-Triangle Metrics',
      size: Math.max(16, this.triangleCount * 4 * 4),
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
    });

    this.bindGroup = this.device.createBindGroup({
      label: 'Hydrostatics BindGroup',
      layout: this.bindGroupLayout,
      entries: [
        { binding: 0, resource: { buffer: this.uniformBuffer } },
        { binding: 1, resource: { buffer: this.vertexBuffer } },
        { binding: 2, resource: { buffer: this.triIndexBuffer } },
        { binding: 3, resource: { buffer: this.wgSumsBuffer } },
        { binding: 4, resource: { buffer: this.triMetricsBuffer } },
        { binding: 5, resource: { buffer: this.wakeEtaBandsBuffer } },
      ],
    });
  }

  private writeUniforms(
    state: RigidBodyState,
    massProps: MassProperties,
    sea: SeaStateConfig,
    time: number,
    damping: HydroDampingConfig,
    wakeCfg: KelvinWakeConfig,
  ): void {
    const hullOrigin = getHullOriginWorld(state, massProps);
    const d = this.uniformData;
    // 0..3: hullOrigin.xyz, time
    d[0] = hullOrigin.x;
    d[1] = hullOrigin.y;
    d[2] = hullOrigin.z;
    d[3] = time;
    // 4..7: bodyQuat
    d[4] = state.quat.x;
    d[5] = state.quat.y;
    d[6] = state.quat.z;
    d[7] = state.quat.w;
    // 8..11: posCG.xyz, rho
    d[8] = state.posCG.x;
    d[9] = state.posCG.y;
    d[10] = state.posCG.z;
    d[11] = SEAWATER_DENSITY;
    // 12..15: velCG.xyz, gravity
    d[12] = state.velCG.x;
    d[13] = state.velCG.y;
    d[14] = state.velCG.z;
    d[15] = GRAVITY;
    // 16..19: omega.xyz, triCount
    d[16] = state.omega.x;
    d[17] = state.omega.y;
    d[18] = state.omega.z;
    d[19] = this.triangleCount;
    // 20..23: damp0
    d[20] = damping.enabled ? 1.0 : 0.0;
    d[21] = damping.cnPush;
    d[22] = damping.cnPull;
    d[23] = damping.cLinNormal;
    // 24..27: damp1
    d[24] = damping.cfTangent;
    d[25] = damping.cLinTangent;
    d[26] = damping.wakeEnabled ? 1.0 : 0.0;
    d[27] = damping.longitudinalFormScale;
    // 28..31: wakeParams (d0, d1, d2, wakeDx)
    d[28] = wakeCfg.depthBands[0];
    d[29] = wakeCfg.depthBands[1];
    d[30] = wakeCfg.depthBands[2];
    d[31] = wakeCfg.domainSize / wakeCfg.gridSize;
    // 32..63: 4 wave components
    packWavesToFloat32(sea, this.waveScratch);
    d.set(this.waveScratch, 32);

    this.device.queue.writeBuffer(this.uniformBuffer, 0, d);
  }

  public uploadCpuTriMetrics(triMetrics: Float32Array): void {
    if (!this.triMetricsBuffer || triMetrics.length === 0) return;
    const maxFloats = this.triangleCount * 4;
    const count = Math.min(maxFloats, triMetrics.length);
    this.device.queue.writeBuffer(
      this.triMetricsBuffer,
      0,
      triMetrics.subarray(0, count) as Float32Array<ArrayBuffer>,
    );
  }

  public dispatchMetricsOnly(
    state: RigidBodyState,
    massProps: MassProperties,
    sea: SeaStateConfig,
    time: number,
    damping: HydroDampingConfig,
    wakeCfg: KelvinWakeConfig,
  ): void {
    this.writeUniforms(state, massProps, sea, time, damping, wakeCfg);
    const encoder = this.device.createCommandEncoder({ label: 'Hydro Metrics Dispatch' });
    const pass = encoder.beginComputePass();
    pass.setPipeline(this.pipeline);
    pass.setBindGroup(0, this.bindGroup);
    pass.dispatchWorkgroups(this.numWorkgroups);
    pass.end();
    this.device.queue.submit([encoder.finish()]);
  }

  public compute(
    state: RigidBodyState,
    massProps: MassProperties,
    sea: SeaStateConfig,
    time: number,
    damping: HydroDampingConfig,
    wakeCfg: KelvinWakeConfig,
  ): Promise<HydroResult> {
    const run = async (): Promise<HydroResult> => {
      const wgCount = this.numWorkgroups;
      const wgSums = this.wgSumsBuffer;
      const readback = this.readbackBuffer;
      const bindGroup = this.bindGroup;

      this.writeUniforms(state, massProps, sea, time, damping, wakeCfg);

      const wgByteSize = wgCount * WG_SUM_FLOATS * 4;
      const encoder = this.device.createCommandEncoder({ label: 'Hydro Compute + Readback' });
      const pass = encoder.beginComputePass();
      pass.setPipeline(this.pipeline);
      pass.setBindGroup(0, bindGroup);
      pass.dispatchWorkgroups(wgCount);
      pass.end();
      encoder.copyBufferToBuffer(wgSums, 0, readback, 0, wgByteSize);
      this.device.queue.submit([encoder.finish()]);

      await readback.mapAsync(GPUMapMode.READ);
      const view = new Float32Array(readback.getMappedRange());

      let fx = 0, fy = 0, fz = 0;
      let tx = 0, ty = 0, tz = 0;
      let vol = 0, area = 0, buoyFz = 0;
      let bmx = 0, bmy = 0, bmz = 0;
      let wfx = 0, wfy = 0, wfz = 0, viscDrag = 0;

      for (let w = 0; w < wgCount; w++) {
        const o = w * WG_SUM_FLOATS;
        fx += view[o + 0];
        fy += view[o + 1];
        fz += view[o + 2];
        vol += view[o + 3];

        tx += view[o + 4];
        ty += view[o + 5];
        tz += view[o + 6];
        area += view[o + 7];

        bmx += view[o + 8];
        bmy += view[o + 9];
        bmz += view[o + 10];
        buoyFz += view[o + 11];

        wfx += view[o + 12];
        wfy += view[o + 13];
        wfz += view[o + 14];
        viscDrag += view[o + 15];
      }

      readback.unmap();

      const centerOfBuoyancyWorld =
        vol > 1e-6 ? vec3(bmx / vol, bmy / vol, bmz / vol) : { ...state.posCG };

      return {
        forceWorld: vec3(fx, fy, fz),
        torqueWorld: vec3(tx, ty, tz),
        buoyancyForceZ: buoyFz,
        waveForceWorld: vec3(wfx, wfy, wfz),
        viscousDragN: viscDrag,
        submergedVolume: vol,
        wettedArea: area,
        centerOfBuoyancyWorld,
        submergedTriCount: 0,
      };
    };

    const next = this.computeQueue.then(run, run);
    this.computeQueue = next.catch(() => {});
    return next;
  }
}
