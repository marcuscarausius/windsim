import { HullMesh } from '../geometry/mesh';
import { KelvinWakeConfig } from './kelvinWakeCpu';
import wakeWgsl from './kelvinWake.wgsl?raw';
import { MassProperties } from './mass';
import { GRAVITY, RigidBodyState, getHullOriginWorld } from './rigidBody';
import { SeaStateConfig, packWavesToFloat32 } from './waterSurface';

const GRID_N = 128;
const CELLS = GRID_N * GRID_N;
// WakeUniforms: 8 vec4 (32 floats) + 4*2 vec4 waves (32 floats) = 64 floats = 256 bytes
const WAKE_UNIFORM_FLOATS = 64;

const FFT128_WGSL = /* wgsl */ `
const N: u32 = 128u;
const LOG2_N: u32 = 7u;
const PI: f32 = 3.14159265358979323846;

struct FFTParams {
  axis: u32,
  inverse: u32,
  pad0: u32,
  pad1: u32,
};

@group(0) @binding(0) var<uniform> fftP: FFTParams;
@group(0) @binding(1) var<storage, read_write> fftTarget: array<vec2<f32>>;

var<workgroup> smem: array<vec2<f32>, 128>;

@compute @workgroup_size(128)
fn fftPass128(
  @builtin(workgroup_id) wid: vec3<u32>,
  @builtin(local_invocation_id) lid: vec3<u32>,
) {
  let line = wid.x;
  let i = lid.x;
  let rev = reverseBits(i) >> (32u - LOG2_N);

  let loadIdx = select(rev * N + line, line * N + rev, fftP.axis == 0u);
  smem[i] = fftTarget[loadIdx];
  workgroupBarrier();

  let dir = select(-1.0, 1.0, fftP.inverse != 0u);

  for (var stage: u32 = 0u; stage < LOG2_N; stage = stage + 1u) {
    let halfSize = 1u << stage;
    let blockSize = halfSize << 1u;
    let blockStart = i & ~(blockSize - 1u);
    let k = i & (halfSize - 1u);
    let isOdd = (i & halfSize) != 0u;

    let evenIdx = blockStart + k;
    let oddIdx = evenIdx + halfSize;

    let a = smem[evenIdx];
    let b = smem[oddIdx];

    let angle = dir * 2.0 * PI * f32(k) / f32(blockSize);
    let c = cos(angle);
    let s = sin(angle);
    let t = vec2<f32>(c * b.x - s * b.y, s * b.x + c * b.y);

    let outVal = select(a + t, a - t, isOdd);
    workgroupBarrier();
    smem[i] = outVal;
    workgroupBarrier();
  }

  let scale = select(1.0, 1.0 / f32(N), fftP.inverse != 0u);
  let storeIdx = select(i * N + line, line * N + i, fftP.axis == 0u);
  fftTarget[storeIdx] = smem[i] * scale;
}
`;

/**
 * Full WebGPU 128x128 2D Spectral Deep-Water Kelvin Wake Solver.
 * Runs entirely on the GPU in a single command encoder per step (zero CPU stalls):
 *   clearSources -> scatterHullSources -> packSources -> 2D FFT -> spectralStep ->
 *   2D IFFT -> applySponge -> 2D FFT -> unpackSponge -> packDepthBands -> 2D IFFT -> storeDepthBands
 *
 * Exposes `etaBandsBuffer` (`array<vec4<f32>>`: band0, band1, band2, surface) zero-copy to
 * both `HydrostaticsGPU` (exact wake-pressure feedback) and `WebGPURenderer` (live 3D Kelvin wake).
 */
export class KelvinWakeGPU {
  public readonly gridSize = GRID_N;
  public config: KelvinWakeConfig;
  public readonly etaBandsBuffer: GPUBuffer;

  private device: GPUDevice;
  private uniformBuffer: GPUBuffer;
  private uniformData = new Float32Array(WAKE_UNIFORM_FLOATS);
  private waveScratch = new Float32Array(32);

  private sourceAtomicBuffer: GPUBuffer;
  private etaHatBuffer: GPUBuffer;
  private phiHatBuffer: GPUBuffer;
  private fftBuf0: GPUBuffer;
  private fftBuf1: GPUBuffer;

  private vertexBuffer?: GPUBuffer;
  private triIndexBuffer?: GPUBuffer;
  private triangleCount = 0;

  private mainLayout: GPUBindGroupLayout;
  private fftLayout: GPUBindGroupLayout;
  private mainBindGroup!: GPUBindGroup;

  // 8 tiny pre-built FFT bind groups: {buf0, buf1} x {row, col} x {fwd, inv}
  private fftBGs: Record<string, GPUBindGroup> = {};

  private pClear: GPUComputePipeline;
  private pScatter: GPUComputePipeline;
  private pPackSrc: GPUComputePipeline;
  private pFFT: GPUComputePipeline;
  private pSpectralStep: GPUComputePipeline;
  private pPackEtaPhi: GPUComputePipeline;
  private pSponge: GPUComputePipeline;
  private pUnpackSponge: GPUComputePipeline;
  private pPackBands: GPUComputePipeline;
  private pStoreBands: GPUComputePipeline;

  constructor(device: GPUDevice, config: KelvinWakeConfig) {
    this.device = device;
    this.config = { ...config, gridSize: GRID_N };

    const module = device.createShaderModule({
      label: 'Kelvin Wake Compute Shaders',
      code: wakeWgsl,
    });
    void module.getCompilationInfo().then((info) => {
      for (const m of info.messages) {
        if (m.type === 'error') {
          console.error(`[WGSL kelvinWake.wgsl:${m.lineNum}:${m.linePos}] ${m.message}`);
        }
      }
    });
    const fftModule = device.createShaderModule({
      label: 'Radix-2 128-pt FFT Compute Shader',
      code: FFT128_WGSL,
    });
    void fftModule.getCompilationInfo().then((info) => {
      for (const m of info.messages) {
        if (m.type === 'error') {
          console.error(`[WGSL FFT128:${m.lineNum}:${m.linePos}] ${m.message}`);
        }
      }
    });

    this.uniformBuffer = device.createBuffer({
      label: 'Wake Uniforms',
      size: WAKE_UNIFORM_FLOATS * 4,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    });

    this.sourceAtomicBuffer = device.createBuffer({
      label: 'Wake Source Atomics',
      size: 3 * CELLS * 4,
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
    });

    const complexBytes = CELLS * 2 * 4;
    this.etaHatBuffer = device.createBuffer({
      label: 'Wake etaHat',
      size: complexBytes,
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
    });
    this.phiHatBuffer = device.createBuffer({
      label: 'Wake phiHat',
      size: complexBytes,
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
    });
    this.fftBuf0 = device.createBuffer({
      label: 'Wake FFT Buf0',
      size: complexBytes,
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
    });
    this.fftBuf1 = device.createBuffer({
      label: 'Wake FFT Buf1',
      size: complexBytes,
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
    });
    this.etaBandsBuffer = device.createBuffer({
      label: 'Wake etaBands (band0, band1, band2, surface)',
      size: CELLS * 4 * 4,
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
    });

    this.mainLayout = device.createBindGroupLayout({
      label: 'Wake Main Layout',
      entries: [
        { binding: 0, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'uniform' } },
        { binding: 1, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'read-only-storage' } },
        { binding: 2, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'read-only-storage' } },
        { binding: 3, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'storage' } },
        { binding: 4, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'storage' } },
        { binding: 5, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'storage' } },
        { binding: 6, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'storage' } },
        { binding: 7, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'storage' } },
        { binding: 8, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'storage' } },
      ],
    });

    this.fftLayout = device.createBindGroupLayout({
      label: 'Wake FFT Layout',
      entries: [
        { binding: 0, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'uniform' } },
        { binding: 1, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'storage' } },
      ],
    });

    const mainPipelineLayout = device.createPipelineLayout({
      bindGroupLayouts: [this.mainLayout],
    });
    const fftPipelineLayout = device.createPipelineLayout({
      bindGroupLayouts: [this.fftLayout],
    });

    const mkPipe = (entryPoint: string, mod = module, layout = mainPipelineLayout) =>
      device.createComputePipeline({
        label: `Wake:${entryPoint}`,
        layout,
        compute: { module: mod, entryPoint },
      });

    this.pClear = mkPipe('clearSources');
    this.pScatter = mkPipe('scatterHullSources');
    this.pPackSrc = mkPipe('packSourcesToFFT');
    this.pFFT = mkPipe('fftPass128', fftModule, fftPipelineLayout);
    this.pSpectralStep = mkPipe('spectralStep');
    this.pPackEtaPhi = mkPipe('packEtaPhi');
    this.pSponge = mkPipe('applySponge');
    this.pUnpackSponge = mkPipe('unpackSponge');
    this.pPackBands = mkPipe('packDepthBands');
    this.pStoreBands = mkPipe('storeDepthBands');

    // Pre-build FFT bind groups for buf0/buf1 x row/col x fwd/inv
    for (const [bName, buf] of [
      ['b0', this.fftBuf0],
      ['b1', this.fftBuf1],
    ] as const) {
      for (const axis of [0, 1]) {
        for (const inv of [0, 1]) {
          const pBuf = device.createBuffer({
            size: 16,
            usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
          });
          device.queue.writeBuffer(pBuf, 0, new Uint32Array([axis, inv, 0, 0]));
          const key = `${bName}_${axis}_${inv}`;
          this.fftBGs[key] = device.createBindGroup({
            label: `FFT_${key}`,
            layout: this.fftLayout,
            entries: [
              { binding: 0, resource: { buffer: pBuf } },
              { binding: 1, resource: { buffer: buf } },
            ],
          });
        }
      }
    }
  }

  public setConfig(config: KelvinWakeConfig): void {
    this.config = { ...config, gridSize: GRID_N };
    this.reset();
  }

  public reset(): void {
    const zerosComplex = new Float32Array(CELLS * 2);
    const zerosBands = new Float32Array(CELLS * 4);
    this.device.queue.writeBuffer(this.etaHatBuffer, 0, zerosComplex);
    this.device.queue.writeBuffer(this.phiHatBuffer, 0, zerosComplex);
    this.device.queue.writeBuffer(this.etaBandsBuffer, 0, zerosBands);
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
    this.vertexBuffer?.destroy();
    this.triIndexBuffer?.destroy();

    const vertCount = mesh.positions.length / 3;
    this.triangleCount = mesh.triangleCount;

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
      label: 'Wake Hull Vertices',
      size: packedVerts.byteLength,
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
    });
    this.device.queue.writeBuffer(this.vertexBuffer, 0, packedVerts);

    this.triIndexBuffer = this.device.createBuffer({
      label: 'Wake Hull Tris',
      size: packedTris.byteLength,
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
    });
    this.device.queue.writeBuffer(this.triIndexBuffer, 0, packedTris);

    this.mainBindGroup = this.device.createBindGroup({
      label: 'Wake Main BindGroup',
      layout: this.mainLayout,
      entries: [
        { binding: 0, resource: { buffer: this.uniformBuffer } },
        { binding: 1, resource: { buffer: this.vertexBuffer } },
        { binding: 2, resource: { buffer: this.triIndexBuffer } },
        { binding: 3, resource: { buffer: this.sourceAtomicBuffer } },
        { binding: 4, resource: { buffer: this.etaHatBuffer } },
        { binding: 5, resource: { buffer: this.phiHatBuffer } },
        { binding: 6, resource: { buffer: this.fftBuf0 } },
        { binding: 7, resource: { buffer: this.fftBuf1 } },
        { binding: 8, resource: { buffer: this.etaBandsBuffer } },
      ],
    });
  }

  public uploadBandsPacked(packed: Float32Array): void {
    const count = Math.min(CELLS * 4, packed.length);
    this.device.queue.writeBuffer(
      this.etaBandsBuffer,
      0,
      packed.subarray(0, count) as Float32Array<ArrayBuffer>,
    );
  }

  /**
   * Upload CPU-computed etaBands + etaSurface into GPU etaBandsBuffer when running CPU solver mode,
   * so the live 3D ocean surface still visualizes the CPU Kelvin wake seamlessly.
   */
  public uploadBandsFromCPU(
    b0: Float32Array,
    b1: Float32Array,
    b2: Float32Array,
    surf: Float32Array,
  ): void {
    const packed = new Float32Array(CELLS * 4);
    for (let i = 0; i < CELLS; i++) {
      packed[i * 4 + 0] = b0[i];
      packed[i * 4 + 1] = b1[i];
      packed[i * 4 + 2] = b2[i];
      packed[i * 4 + 3] = surf[i];
    }
    this.device.queue.writeBuffer(this.etaBandsBuffer, 0, packed);
  }

  /**
   * Execute one complete GPU spectral Kelvin-wake step (no CPU readback, zero stalls).
   */
  public step(
    state: RigidBodyState,
    massProps: MassProperties,
    sea: SeaStateConfig,
    time: number,
    dt: number,
  ): void {
    if (!this.mainBindGroup) return;

    const hullOrigin = getHullOriginWorld(state, massProps);
    const dx = this.config.domainSize / GRID_N;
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
    // 8..11: posCG.xyz, dt
    d[8] = state.posCG.x;
    d[9] = state.posCG.y;
    d[10] = state.posCG.z;
    d[11] = dt;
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
    // 20..23: domainSize, dx, viscosity, kCutoffFrac
    d[20] = this.config.domainSize;
    d[21] = dx;
    d[22] = this.config.viscosity;
    d[23] = this.config.kCutoffFrac;
    // 24..27: d0, d1, d2, spongeStrength
    d[24] = this.config.depthBands[0];
    d[25] = this.config.depthBands[1];
    d[26] = this.config.depthBands[2];
    d[27] = this.config.spongeStrength;
    // 28..31: shipX, shipY, spongeStartFrac, 0
    d[28] = state.posCG.x;
    d[29] = state.posCG.y;
    d[30] = this.config.spongeStartFrac;
    d[31] = 0;
    // 32..63: waves
    packWavesToFloat32(sea, this.waveScratch);
    d.set(this.waveScratch, 32);

    this.device.queue.writeBuffer(this.uniformBuffer, 0, d);

    const enc = this.device.createCommandEncoder({ label: 'Kelvin Wake Step' });
    const pass = enc.beginComputePass();
    pass.setBindGroup(0, this.mainBindGroup);

    const cellGroups = CELLS / 64; // 256
    const triGroups = Math.max(1, Math.ceil(this.triangleCount / 64));

    const runFFT2D = (bufName: 'b0' | 'b1', inv: 0 | 1) => {
      pass.setPipeline(this.pFFT);
      pass.setBindGroup(0, this.fftBGs[`${bufName}_0_${inv}`]);
      pass.dispatchWorkgroups(GRID_N);
      pass.setBindGroup(0, this.fftBGs[`${bufName}_1_${inv}`]);
      pass.dispatchWorkgroups(GRID_N);
    };

    // 1. Clear source atomics
    pass.setPipeline(this.pClear);
    pass.dispatchWorkgroups(cellGroups * 3);

    // 2. Scatter hull normal volume fluxes
    pass.setPipeline(this.pScatter);
    pass.dispatchWorkgroups(triGroups);

    // 3. Pack sources into complex buffers
    pass.setPipeline(this.pPackSrc);
    pass.dispatchWorkgroups(cellGroups);

    // 4. Forward 2D FFT of sources
    runFFT2D('b0', 0);
    runFFT2D('b1', 0);

    // 5. Spectral deep-water dispersion step + race-free pack of eta+i*phi
    pass.setBindGroup(0, this.mainBindGroup);
    pass.setPipeline(this.pSpectralStep);
    pass.dispatchWorkgroups(cellGroups);
    pass.setPipeline(this.pPackEtaPhi);
    pass.dispatchWorkgroups(cellGroups);

    // 6. Inverse 2D FFT -> physical (eta, phi)
    runFFT2D('b0', 1);

    // 7. Apply ship-centered toroidal sponge & store etaSurface
    pass.setBindGroup(0, this.mainBindGroup);
    pass.setPipeline(this.pSponge);
    pass.dispatchWorkgroups(cellGroups);

    // 8. Forward 2D FFT -> sponge-damped spectrum
    runFFT2D('b0', 0);

    // 9. Unpack sponge-damped etaHat & phiHat
    pass.setBindGroup(0, this.mainBindGroup);
    pass.setPipeline(this.pUnpackSponge);
    pass.dispatchWorkgroups(cellGroups);

    // 10. Pack depth-attenuated bands into fftBuf0 & fftBuf1
    pass.setPipeline(this.pPackBands);
    pass.dispatchWorkgroups(cellGroups);

    // 11. Inverse 2D FFT -> physical depth-attenuated bands
    runFFT2D('b0', 1);
    runFFT2D('b1', 1);

    // 12. Store depth bands into unified etaBandsBuffer
    pass.setBindGroup(0, this.mainBindGroup);
    pass.setPipeline(this.pStoreBands);
    pass.dispatchWorkgroups(cellGroups);

    pass.end();
    this.device.queue.submit([enc.finish()]);
  }
}
