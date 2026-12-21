/**
 * Raw WebGPU 3D Planet & Weather Visualizer for WindSim's Global NWP Demo.
 *
 * Renders the procedural planet mesh zero-copy directly from NwpGpuSolver's
 * storage buffers (cellGeom, surfPool, diag2d, statePool) + 20k–160k (default 90k)
 * GPU-advected curved multi-segment spherical wind streamlines, anti-aliased 4 hPa isobars,
 * clouds, CAPE/thunderstorm glow, day/night solar terminator, latitude grid,
 * subsolar marker, and interactive click-to-probe weather station pin.
 */

import { Mat4, mat4LookAt, mat4Mul, mat4PerspectiveZeroToOne } from '../math/mat';
import { Vec3, vec3 } from '../math/vec3';
import { CubedSphereGrid, faceAlphaBetaToUnitVec } from './cubedSphere';
import { DIAG2D_FLOATS, STATE3D_FLOATS, SURF2D_FLOATS } from './nwpCpu';
import { NwpGpuSolver } from './nwpGpu';
import { NUM_LEVELS, P_SEA_LEVEL } from './planetConfig';
import { GeneratedPlanetSurface } from './planetGenerator';
import globeShadersWgsl from './globeShaders.wgsl?raw';
import globeParticlesWgsl from './globeParticles.wgsl?raw';

export type WeatherVizMode = 0 | 1 | 2 | 3 | 4;
// 0 = Composite Weather (Terrain + Clouds + Precipitation + Isobars)
// 1 = Wind (selectable 10 m surface or any of the 12 model levels k=11..0)
// 2 = MSLP & Isobars
// 3 = CAPE & Thunderstorms
// 4 = Surface Temp

export interface WindLevelDef {
  /** Slider index: 0 = 10 m surface, 1..12 = simulation level k = 12 - level */
  readonly level: number;
  /** Simulation vertical level index k (0 = top stratosphere, 11 = surface PBL), or null for 10 m */
  readonly modelK: number | null;
  readonly label: string;
  readonly shortLabel: string;
  readonly maxKt: number;
  readonly advectScale: number;
  readonly trailBase: number;
}

export const WIND_LEVEL_DEFS: readonly WindLevelDef[] = [
  { level: 0,  modelK: null, label: '10 m Surface',           shortLabel: '10 m',    maxKt: 52, advectScale: 0.0045, trailBase: 0.0023 },
  { level: 1,  modelK: 11,   label: 'L11 · ~995 hPa (PBL)',   shortLabel: '995 hPa', maxKt: 52, advectScale: 0.0045, trailBase: 0.0023 },
  { level: 2,  modelK: 10,   label: 'L10 · ~955 hPa (0.5 km)',shortLabel: '955 hPa', maxKt: 55, advectScale: 0.0042, trailBase: 0.0021 },
  { level: 3,  modelK: 9,    label: 'L9 · ~901 hPa (1.0 km)', shortLabel: '901 hPa', maxKt: 58, advectScale: 0.0039, trailBase: 0.0020 },
  { level: 4,  modelK: 8,    label: 'L8 · ~832 hPa (Trade Inv)', shortLabel: '832 hPa', maxKt: 62, advectScale: 0.0036, trailBase: 0.0018 },
  { level: 5,  modelK: 7,    label: 'L7 · ~748 hPa (2.5 km)', shortLabel: '748 hPa', maxKt: 66, advectScale: 0.0033, trailBase: 0.0016 },
  { level: 6,  modelK: 6,    label: 'L6 · ~648 hPa (3.6 km)', shortLabel: '648 hPa', maxKt: 72, advectScale: 0.0029, trailBase: 0.0014 },
  { level: 7,  modelK: 5,    label: 'L5 · ~533 hPa (500 Jet)',shortLabel: '533 hPa', maxKt: 78, advectScale: 0.0024, trailBase: 0.0012 },
  { level: 8,  modelK: 4,    label: 'L4 · ~414 hPa (7.0 km)', shortLabel: '414 hPa', maxKt: 86, advectScale: 0.0020, trailBase: 0.0010 },
  { level: 9,  modelK: 3,    label: 'L3 · ~299 hPa (Upper Jet)', shortLabel: '299 hPa', maxKt: 94, advectScale: 0.0017, trailBase: 0.0009 },
  { level: 10, modelK: 2,    label: 'L2 · ~196 hPa (Outflow)',shortLabel: '196 hPa', maxKt: 96, advectScale: 0.0017, trailBase: 0.0009 },
  { level: 11, modelK: 1,    label: 'L1 · ~110 hPa (Tropopause)', shortLabel: '110 hPa', maxKt: 88, advectScale: 0.0020, trailBase: 0.0010 },
  { level: 12, modelK: 0,    label: 'L0 · ~45 hPa (Stratosphere)', shortLabel: '45 hPa', maxKt: 80, advectScale: 0.0023, trailBase: 0.0011 },
];

export const MIN_STREAMLINES = 20_000;
export const MAX_STREAMLINES = 160_000;
export const DEFAULT_STREAMLINES = 90_000;
export const DEFAULT_STREAMLINE_LENGTH = 1.8;

const TRAIL_SEGMENTS = 4;
const TRAIL_POINTS = TRAIL_SEGMENTS + 1;

export interface GlobeRenderOptions {
  vizMode: WeatherVizMode;
  /** Selected wind altitude level in Wind mode: 0 = 10 m surface, 1..12 = simulation level k = 12 - windLevel */
  windLevel: number;
  showClouds: boolean;
  showIsobars: boolean;
  showDayNight: boolean;
  showGraticule: boolean;
  showStreamlines: boolean;
  /** Radar-style precipitation overlay in Composite mode */
  showPrecip: boolean;
  streamlineCount: number;
  streamlineLength: number;
}

const MESH_DIVS = 56; // 6 x 56 x 56 x 2 = 37,632 tris -> crisp sphere silhouette

async function createCheckedShader(
  device: GPUDevice,
  code: string,
  label: string,
): Promise<GPUShaderModule> {
  const mod = device.createShaderModule({ code, label });
  const info = await mod.getCompilationInfo();
  const errs = info.messages.filter((m) => m.type === 'error');
  if (errs.length > 0) {
    throw new Error(
      `WGSL error in ${label}:\n` +
        errs.map((e) => `${label}:${e.lineNum}:${e.linePos} ${e.message}`).join('\n'),
    );
  }
  return mod;
}

/** Build a smooth unit cubed-sphere triangle mesh (positions = unit sphere directions) */
function buildSphereMesh(divs: number): { vertices: Float32Array; indices: Uint32Array } {
  const vertsPerFace = (divs + 1) * (divs + 1);
  const vertices = new Float32Array(6 * vertsPerFace * 3);
  const indices = new Uint32Array(6 * divs * divs * 6);

  let vOff = 0;
  let iOff = 0;
  for (let f = 0; f < 6; f++) {
    const faceBase = f * vertsPerFace;
    for (let j = 0; j <= divs; j++) {
      const beta = ((j / divs) * 2.0 - 1.0) * (Math.PI * 0.25);
      for (let i = 0; i <= divs; i++) {
        const alpha = ((i / divs) * 2.0 - 1.0) * (Math.PI * 0.25);
        const [x, y, z] = faceAlphaBetaToUnitVec(f, alpha, beta);
        vertices[vOff++] = x;
        vertices[vOff++] = y;
        vertices[vOff++] = z;
      }
    }
    for (let j = 0; j < divs; j++) {
      for (let i = 0; i < divs; i++) {
        const v00 = faceBase + j * (divs + 1) + i;
        const v10 = v00 + 1;
        const v01 = v00 + (divs + 1);
        const v11 = v01 + 1;
        indices[iOff++] = v00;
        indices[iOff++] = v10;
        indices[iOff++] = v11;
        indices[iOff++] = v00;
        indices[iOff++] = v11;
        indices[iOff++] = v01;
      }
    }
  }
  return { vertices, indices };
}

/** Z-up Spherical Planet Orbit Camera with drag-vs-click probe support */
export class PlanetOrbitCamera {
  public yaw = 0.55;
  public pitch = 0.34;
  public distance = 3.05;

  private dragging = false;
  private movedPx = 0;
  private lastX = 0;
  private lastY = 0;
  private onPickCallback: ((clientX: number, clientY: number) => void) | null = null;

  constructor(private canvas: HTMLCanvasElement) {
    canvas.addEventListener('pointerdown', this.onDown);
    window.addEventListener('pointermove', this.onMove);
    window.addEventListener('pointerup', this.onUp);
    canvas.addEventListener('wheel', this.onWheel, { passive: false });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  public setOnPick(cb: (clientX: number, clientY: number) => void): void {
    this.onPickCallback = cb;
  }

  public getEye(): Vec3 {
    const cp = Math.cos(this.pitch);
    return vec3(
      this.distance * cp * Math.cos(this.yaw),
      this.distance * cp * Math.sin(this.yaw),
      this.distance * Math.sin(this.pitch),
    );
  }

  public getViewProj(aspect: number): { viewProj: Mat4; eye: Vec3; view: Mat4; proj: Mat4 } {
    const eye = this.getEye();
    const view = mat4LookAt(eye, vec3(0, 0, 0), vec3(0, 0, 1));
    const proj = mat4PerspectiveZeroToOne((42 * Math.PI) / 180, aspect, 0.05, 50.0);
    return { viewProj: mat4Mul(proj, view), eye, view, proj };
  }

  /** Ray-sphere intersection for clicking any location on the unit planet sphere */
  public pickUnitSphere(clientX: number, clientY: number): Vec3 | null {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const ndcX = ((clientX - rect.left) / rect.width) * 2.0 - 1.0;
    const ndcY = 1.0 - ((clientY - rect.top) / rect.height) * 2.0;
    const aspect = rect.width / rect.height;

    const eye = this.getEye();
    // Construct camera basis matching mat4LookAt(eye, origin, +Z)
    const invD = 1.0 / Math.hypot(eye.x, eye.y, eye.z);
    const fwd = vec3(-eye.x * invD, -eye.y * invD, -eye.z * invD);
    // right = normalize(fwd x up)
    let rx = fwd.y;
    let ry = -fwd.x;
    let rz = 0;
    const rLen = Math.hypot(rx, ry, rz) || 1;
    rx /= rLen; ry /= rLen; rz /= rLen;
    // camUp = right x fwd
    const ux = ry * fwd.z - rz * fwd.y;
    const uy = rz * fwd.x - rx * fwd.z;
    const uz = rx * fwd.y - ry * fwd.x;

    const tanHalfFov = Math.tan((42 * Math.PI) / 360);
    let dx = fwd.x + ndcX * aspect * tanHalfFov * rx + ndcY * tanHalfFov * ux;
    let dy = fwd.y + ndcX * aspect * tanHalfFov * ry + ndcY * tanHalfFov * uy;
    let dz = fwd.z + ndcX * aspect * tanHalfFov * rz + ndcY * tanHalfFov * uz;
    const dLen = Math.hypot(dx, dy, dz);
    dx /= dLen; dy /= dLen; dz /= dLen;

    // Solve |eye + t*dir|^2 = 1
    const b = eye.x * dx + eye.y * dy + eye.z * dz;
    const c = eye.x * eye.x + eye.y * eye.y + eye.z * eye.z - 1.0;
    const disc = b * b - c;
    if (disc < 0) return null;
    const t = -b - Math.sqrt(disc);
    if (t <= 0) return null;

    const hx = eye.x + t * dx;
    const hy = eye.y + t * dy;
    const hz = eye.z + t * dz;
    const hLen = Math.hypot(hx, hy, hz) || 1;
    return vec3(hx / hLen, hy / hLen, hz / hLen);
  }

  private onDown = (e: PointerEvent): void => {
    this.dragging = true;
    this.movedPx = 0;
    this.lastX = e.clientX;
    this.lastY = e.clientY;
    this.canvas.setPointerCapture(e.pointerId);
  };

  private onMove = (e: PointerEvent): void => {
    if (!this.dragging) return;
    const dx = e.clientX - this.lastX;
    const dy = e.clientY - this.lastY;
    this.movedPx += Math.hypot(dx, dy);
    this.lastX = e.clientX;
    this.lastY = e.clientY;
    const speed = 0.0055 * Math.max(0.35, (this.distance - 0.9) / 2.2);
    this.yaw -= dx * speed;
    this.pitch = Math.max(-1.52, Math.min(1.52, this.pitch + dy * speed));
  };

  private onUp = (e: PointerEvent): void => {
    if (!this.dragging) return;
    this.dragging = false;
    if (this.movedPx < 5.0 && this.onPickCallback) {
      this.onPickCallback(e.clientX, e.clientY);
    }
  };

  private onWheel = (e: WheelEvent): void => {
    e.preventDefault();
    const factor = Math.exp(e.deltaY * 0.0011);
    this.distance = Math.max(1.32, Math.min(6.2, this.distance * factor));
  };
}

export interface RenderFrameProfile {
  usedTimestampQuery: boolean;
  particlesGpuMs: number;
  renderPassGpuMs: number;
  totalWallMs: number;
  canvasW: number;
  canvasH: number;
  streamlineCount: number;
}

export class GlobeRenderer {
  public readonly device: GPUDevice;
  public readonly context: GPUCanvasContext;
  public readonly format: GPUTextureFormat;
  public readonly camera: PlanetOrbitCamera;
  public readonly hasTimestampQuery: boolean;
  public readonly adapterDesc: string;

  private readonly globeUniformBuf: GPUBuffer;
  private readonly particleUniformBuf: GPUBuffer;
  private readonly sphereVertBuf: GPUBuffer;
  private readonly sphereIdxBuf: GPUBuffer;
  private readonly sphereIdxCount: number;

  private readonly particleCurrBuf: GPUBuffer;
  private readonly particleTrailBuf: GPUBuffer;
  private visualElevBuf: GPUBuffer | null = null;
  private visualElevCells = 0;

  // Lightweight preview buffers used before the user builds the atmosphere
  private previewCellGeomBuf: GPUBuffer | null = null;
  private previewSurfBuf: GPUBuffer | null = null;
  private previewDiagBuf: GPUBuffer | null = null;
  private previewCells = 0;
  private isPreviewMode = true;

  // Slot-0-only external solver buffers for WASM (C++ Highway) / CPU Ref backends (zero GPU NWP compute)
  private wasmCellGeomBuf: GPUBuffer | null = null;
  private wasmSurfBuf: GPUBuffer | null = null;
  private wasmDiagBuf: GPUBuffer | null = null;
  private wasmStateBuf: GPUBuffer | null = null;
  private wasmCells = 0;

  private readonly planetPipeline: GPURenderPipeline;
  private readonly streamPipeline: GPURenderPipeline;
  private readonly particleComputePipeline: GPUComputePipeline;

  private readonly renderBgl0: GPUBindGroupLayout;
  private readonly renderBgl1: GPUBindGroupLayout;
  private readonly particleCompBgl: GPUBindGroupLayout;

  private renderBg0: GPUBindGroup | null = null;
  private renderBg1: GPUBindGroup | null = null;
  private particleCompBg: GPUBindGroup | null = null;

  private boundGridN = 64;
  private msaaTexture: GPUTexture | null = null;
  private depthTexture: GPUTexture | null = null;
  private texW = 0;
  private texH = 0;
  private animTimeSec = 0;
  private frameCounter = 0;

  private constructor(
    canvas: HTMLCanvasElement,
    device: GPUDevice,
    context: GPUCanvasContext,
    format: GPUTextureFormat,
    renderMod: GPUShaderModule,
    particleMod: GPUShaderModule,
    adapterDesc: string,
  ) {
    this.device = device;
    this.context = context;
    this.format = format;
    this.camera = new PlanetOrbitCamera(canvas);
    this.hasTimestampQuery = device.features.has('timestamp-query');
    this.adapterDesc = adapterDesc;

    // Uniform buffers
    // GlobeUniforms: mat4 (64B) + 5 x vec4 (80B) = 144 bytes -> round to 160B
    this.globeUniformBuf = device.createBuffer({
      label: 'globe-uniforms',
      size: 160,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    });
    this.particleUniformBuf = device.createBuffer({
      label: 'particle-uniforms',
      size: 32,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    });

    // Sphere mesh
    const mesh = buildSphereMesh(MESH_DIVS);
    this.sphereIdxCount = mesh.indices.length;
    this.sphereVertBuf = device.createBuffer({
      label: 'sphere-verts',
      size: mesh.vertices.byteLength,
      usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST,
    });
    device.queue.writeBuffer(this.sphereVertBuf, 0, mesh.vertices.buffer);

    this.sphereIdxBuf = device.createBuffer({
      label: 'sphere-indices',
      size: mesh.indices.byteLength,
      usage: GPUBufferUsage.INDEX | GPUBufferUsage.COPY_DST,
    });
    device.queue.writeBuffer(this.sphereIdxBuf, 0, mesh.indices.buffer);

    // Pre-allocate up to MAX_STREAMLINES curved wind particles uniformly on the sphere
    this.particleCurrBuf = device.createBuffer({
      label: 'wind-particles-curr',
      size: MAX_STREAMLINES * 4 * 4,
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
    });
    this.particleTrailBuf = device.createBuffer({
      label: 'wind-particles-trail',
      size: MAX_STREAMLINES * TRAIL_POINTS * 4 * 4,
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
    });
    this.resetParticles();

    // Bind group layouts
    this.renderBgl0 = device.createBindGroupLayout({
      label: 'globe-render-bgl0',
      entries: [
        {
          binding: 0,
          visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT,
          buffer: { type: 'uniform' },
        },
        {
          binding: 1,
          visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT,
          buffer: { type: 'read-only-storage' },
        },
        {
          binding: 2,
          visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT,
          buffer: { type: 'read-only-storage' },
        },
        {
          binding: 3,
          visibility: GPUShaderStage.FRAGMENT,
          buffer: { type: 'read-only-storage' },
        },
        {
          binding: 4,
          visibility: GPUShaderStage.FRAGMENT,
          buffer: { type: 'read-only-storage' },
        },
        {
          binding: 5,
          visibility: GPUShaderStage.FRAGMENT,
          buffer: { type: 'read-only-storage' },
        },
      ],
    });

    this.renderBgl1 = device.createBindGroupLayout({
      label: 'globe-stream-bgl1',
      entries: [
        { binding: 0, visibility: GPUShaderStage.VERTEX, buffer: { type: 'read-only-storage' } },
        { binding: 1, visibility: GPUShaderStage.VERTEX, buffer: { type: 'read-only-storage' } },
      ],
    });

    this.particleCompBgl = device.createBindGroupLayout({
      label: 'globe-particle-comp-bgl',
      entries: [
        { binding: 0, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'uniform' } },
        { binding: 1, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'read-only-storage' } },
        { binding: 2, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'read-only-storage' } },
        { binding: 3, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'storage' } },
        { binding: 4, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'storage' } },
      ],
    });

    this.planetPipeline = device.createRenderPipeline({
      label: 'globe-planet-pipeline',
      layout: device.createPipelineLayout({ bindGroupLayouts: [this.renderBgl0] }),
      vertex: {
        module: renderMod,
        entryPoint: 'vsPlanet',
        buffers: [
          {
            arrayStride: 12,
            attributes: [{ shaderLocation: 0, offset: 0, format: 'float32x3' }],
          },
        ],
      },
      fragment: {
        module: renderMod,
        entryPoint: 'fsPlanet',
        targets: [{ format }],
      },
      primitive: { topology: 'triangle-list', cullMode: 'back' },
      depthStencil: { format: 'depth24plus', depthWriteEnabled: true, depthCompare: 'less' },
      multisample: { count: 4 },
    });

    this.streamPipeline = device.createRenderPipeline({
      label: 'globe-stream-pipeline',
      layout: device.createPipelineLayout({ bindGroupLayouts: [this.renderBgl0, this.renderBgl1] }),
      vertex: {
        module: renderMod,
        entryPoint: 'vsWindStream',
      },
      fragment: {
        module: renderMod,
        entryPoint: 'fsWindStream',
        targets: [
          {
            format,
            blend: {
              color: {
                srcFactor: 'src-alpha',
                dstFactor: 'one-minus-src-alpha',
                operation: 'add',
              },
              alpha: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha', operation: 'add' },
            },
          },
        ],
      },
      primitive: { topology: 'line-list' },
      depthStencil: { format: 'depth24plus', depthWriteEnabled: false, depthCompare: 'less' },
      multisample: { count: 4 },
    });

    this.particleComputePipeline = device.createComputePipeline({
      label: 'globe-particle-compute',
      layout: device.createPipelineLayout({ bindGroupLayouts: [this.particleCompBgl] }),
      compute: { module: particleMod, entryPoint: 'stepWindParticles' },
    });
  }

  public static async create(canvas: HTMLCanvasElement): Promise<GlobeRenderer> {
    if (!navigator.gpu) {
      throw new Error('WebGPU is not available in this browser.');
    }
    const adapter = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' });
    if (!adapter) {
      throw new Error('Failed to acquire a WebGPU adapter.');
    }
    const requiredFeatures: GPUFeatureName[] = [];
    if (adapter.features.has('timestamp-query')) {
      requiredFeatures.push('timestamp-query');
    }
    const device = await adapter.requestDevice({ requiredFeatures });
    device.addEventListener('uncapturederror', (e) => {
      console.error('WebGPU uncaptured error:', e.error?.message ?? e);
    });

    const info = (adapter as unknown as { info?: { vendor?: string; architecture?: string; description?: string } }).info;
    const descParts = [info?.vendor, info?.architecture, info?.description].filter(Boolean);
    const adapterDesc = descParts.length > 0 ? descParts.join(' / ') : 'WebGPU Adapter';

    const context = canvas.getContext('webgpu');
    if (!context) {
      throw new Error('Failed to acquire WebGPU canvas context.');
    }
    const format = navigator.gpu.getPreferredCanvasFormat();
    context.configure({ device, format, alphaMode: 'opaque' });

    const [renderMod, particleMod] = await Promise.all([
      createCheckedShader(device, globeShadersWgsl, 'globeShaders.wgsl'),
      createCheckedShader(device, globeParticlesWgsl, 'globeParticles.wgsl'),
    ]);
    return new GlobeRenderer(canvas, device, context, format, renderMod, particleMod, adapterDesc);
  }

  private resetParticles(): void {
    const initCurr = new Float32Array(MAX_STREAMLINES * 4);
    const initTrail = new Float32Array(MAX_STREAMLINES * TRAIL_POINTS * 4);
    for (let i = 0; i < MAX_STREAMLINES; i++) {
      const z = Math.random() * 2.0 - 1.0;
      const phi = Math.random() * Math.PI * 2.0;
      const r = Math.sqrt(Math.max(0, 1.0 - z * z));
      const x = r * Math.cos(phi);
      const y = r * Math.sin(phi);
      initCurr[i * 4 + 0] = x;
      initCurr[i * 4 + 1] = y;
      initCurr[i * 4 + 2] = z;
      initCurr[i * 4 + 3] = Math.random(); // staggered age [0..1]
      const tBase = i * TRAIL_POINTS * 4;
      for (let s = 0; s < TRAIL_POINTS; s++) {
        initTrail[tBase + s * 4 + 0] = x;
        initTrail[tBase + s * 4 + 1] = y;
        initTrail[tBase + s * 4 + 2] = z;
        initTrail[tBase + s * 4 + 3] = 0.0;
      }
    }
    this.device.queue.writeBuffer(this.particleCurrBuf, 0, initCurr.buffer);
    this.device.queue.writeBuffer(this.particleTrailBuf, 0, initTrail.buffer);
  }

  private uploadVisualElev(visualElev: Float32Array): boolean {
    let recreated = false;
    if (!this.visualElevBuf || this.visualElevCells !== visualElev.length) {
      this.visualElevBuf?.destroy();
      this.visualElevCells = visualElev.length;
      this.visualElevBuf = this.device.createBuffer({
        label: 'globe-visualElev',
        size: visualElev.byteLength,
        usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
      });
      recreated = true;
    }
    this.device.queue.writeBuffer(
      this.visualElevBuf,
      0,
      visualElev.buffer,
      visualElev.byteOffset,
      visualElev.byteLength,
    );
    return recreated;
  }

  /**
   * Bind lightweight landmass/bathymetry preview buffers so the user can inspect
   * continents, islands, grid resolution, and axial tilt BEFORE building the atmosphere.
   */
  public bindPreview(grid: CubedSphereGrid, surface: GeneratedPlanetSurface): void {
    const numCells = grid.numCells;
    const prevWasPreview = this.isPreviewMode;
    this.isPreviewMode = true;
    this.boundGridN = grid.N;
    this.particleCompBg = null;
    this.renderBg1 = null;

    const elevRecreated = this.uploadVisualElev(surface.visualElevM);

    let previewRecreated = false;
    if (!this.previewCellGeomBuf || this.previewCells !== numCells) {
      this.previewCellGeomBuf?.destroy();
      this.previewSurfBuf?.destroy();
      this.previewDiagBuf?.destroy();
      this.previewCells = numCells;
      this.previewCellGeomBuf = this.device.createBuffer({
        label: 'globe-preview-cellGeom',
        size: grid.cellGeom.byteLength,
        usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
      });
      this.previewSurfBuf = this.device.createBuffer({
        label: 'globe-preview-surf',
        size: numCells * SURF2D_FLOATS * 4,
        usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
      });
      this.previewDiagBuf = this.device.createBuffer({
        label: 'globe-preview-diag',
        size: numCells * DIAG2D_FLOATS * 4,
        usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
      });
      // Zeroed diagnostics so no weather signals leak in preview mode
      this.device.queue.writeBuffer(
        this.previewDiagBuf,
        0,
        new Float32Array(numCells * DIAG2D_FLOATS).buffer,
      );
      previewRecreated = true;
    }

    this.device.queue.writeBuffer(
      this.previewCellGeomBuf!,
      0,
      grid.cellGeom.buffer,
      grid.cellGeom.byteOffset,
      grid.cellGeom.byteLength,
    );

    // Populate climatological preview surface temps & biome wetness so relief & polar ice read cleanly
    const surfPreview = new Float32Array(numCells * SURF2D_FLOATS);
    for (let c = 0; c < numCells; c++) {
      const lat = grid.latRad[c];
      const absLat = Math.abs(lat);
      const cosL = Math.cos(lat);
      const elev = Math.max(0, surface.visualElevM[c]);
      const tSea = 254.0 + 48.5 * Math.pow(Math.max(0, cosL), 1.45);
      const tSfc = Math.max(232.0, tSea - 0.0062 * elev);
      const subtropDry = 1.0 - 0.62 * Math.exp(-Math.pow((absLat - 0.44) / 0.22, 2));
      const base = c * SURF2D_FLOATS;
      surfPreview[base + 0] = P_SEA_LEVEL;
      surfPreview[base + 1] = tSfc;
      surfPreview[base + 2] = surface.landFrac[c] >= 0.5 ? 92.0 * subtropDry : 150.0;
      surfPreview[base + 3] = 0.0;
    }
    this.device.queue.writeBuffer(this.previewSurfBuf!, 0, surfPreview.buffer);

    if (!this.renderBg0 || !prevWasPreview || previewRecreated || elevRecreated) {
      this.renderBg0 = this.device.createBindGroup({
        label: 'globe-preview-bg0',
        layout: this.renderBgl0,
        entries: [
          { binding: 0, resource: { buffer: this.globeUniformBuf } },
          { binding: 1, resource: { buffer: this.previewCellGeomBuf! } },
          { binding: 2, resource: { buffer: this.visualElevBuf! } },
          { binding: 3, resource: { buffer: this.previewSurfBuf! } },
          { binding: 4, resource: { buffer: this.previewDiagBuf! } },
          { binding: 5, resource: { buffer: this.previewDiagBuf! } },
        ],
      });
    }
  }

  /** Clear active bind groups before destroying GPU solver buffers to prevent rAF use-after-destroy */
  public clearBinding(): void {
    this.renderBg0 = null;
    this.renderBg1 = null;
    this.particleCompBg = null;
  }

  /** Bind renderer zero-copy to the active NwpGpuSolver buffers and visual elevation */
  public bindSolver(gpuSolver: NwpGpuSolver, visualElev: Float32Array): void {
    this.isPreviewMode = false;
    this.boundGridN = gpuSolver.grid.N;
    this.uploadVisualElev(visualElev);
    this.resetParticles();

    this.renderBg0 = this.device.createBindGroup({
      label: 'globe-render-bg0',
      layout: this.renderBgl0,
      entries: [
        { binding: 0, resource: { buffer: this.globeUniformBuf } },
        { binding: 1, resource: { buffer: gpuSolver.cellGeomBuffer } },
        { binding: 2, resource: { buffer: this.visualElevBuf! } },
        { binding: 3, resource: { buffer: gpuSolver.surfPoolBuffer } },
        { binding: 4, resource: { buffer: gpuSolver.diag2dBuffer } },
        { binding: 5, resource: { buffer: gpuSolver.statePoolBuffer } },
      ],
    });

    this.renderBg1 = this.device.createBindGroup({
      label: 'globe-render-bg1',
      layout: this.renderBgl1,
      entries: [
        { binding: 0, resource: { buffer: this.particleCurrBuf } },
        { binding: 1, resource: { buffer: this.particleTrailBuf } },
      ],
    });

    this.particleCompBg = this.device.createBindGroup({
      label: 'globe-particle-comp-bg',
      layout: this.particleCompBgl,
      entries: [
        { binding: 0, resource: { buffer: this.particleUniformBuf } },
        { binding: 1, resource: { buffer: gpuSolver.diag2dBuffer } },
        { binding: 2, resource: { buffer: gpuSolver.statePoolBuffer } },
        { binding: 3, resource: { buffer: this.particleCurrBuf } },
        { binding: 4, resource: { buffer: this.particleTrailBuf } },
      ],
    });
  }

  /**
   * Bind renderer to slot-0-only WebGPU storage buffers fed selectively by WASM (C++ Highway)
   * or CPU Ref solvers, requiring zero GPU NWP compute passes.
   */
  public bindWasm(grid: CubedSphereGrid, visualElev: Float32Array, resetStreams = true): void {
    const numCells = grid.numCells;
    this.isPreviewMode = false;
    this.boundGridN = grid.N;
    this.uploadVisualElev(visualElev);
    if (resetStreams) {
      this.resetParticles();
    }

    if (!this.wasmCellGeomBuf || this.wasmCells !== numCells) {
      this.wasmCellGeomBuf?.destroy();
      this.wasmSurfBuf?.destroy();
      this.wasmDiagBuf?.destroy();
      this.wasmStateBuf?.destroy();
      this.wasmCells = numCells;

      this.wasmCellGeomBuf = this.device.createBuffer({
        label: 'globe-wasm-cellGeom',
        size: grid.cellGeom.byteLength,
        usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
      });
      this.wasmSurfBuf = this.device.createBuffer({
        label: 'globe-wasm-surf0',
        size: numCells * SURF2D_FLOATS * 4,
        usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
      });
      this.wasmDiagBuf = this.device.createBuffer({
        label: 'globe-wasm-diag2d',
        size: numCells * DIAG2D_FLOATS * 4,
        usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
      });
      this.wasmStateBuf = this.device.createBuffer({
        label: 'globe-wasm-state0',
        size: numCells * NUM_LEVELS * STATE3D_FLOATS * 4,
        usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
      });
    }

    this.device.queue.writeBuffer(
      this.wasmCellGeomBuf,
      0,
      grid.cellGeom.buffer,
      grid.cellGeom.byteOffset,
      grid.cellGeom.byteLength,
    );

    this.renderBg0 = this.device.createBindGroup({
      label: 'globe-wasm-render-bg0',
      layout: this.renderBgl0,
      entries: [
        { binding: 0, resource: { buffer: this.globeUniformBuf } },
        { binding: 1, resource: { buffer: this.wasmCellGeomBuf } },
        { binding: 2, resource: { buffer: this.visualElevBuf! } },
        { binding: 3, resource: { buffer: this.wasmSurfBuf! } },
        { binding: 4, resource: { buffer: this.wasmDiagBuf! } },
        { binding: 5, resource: { buffer: this.wasmStateBuf! } },
      ],
    });

    this.renderBg1 = this.device.createBindGroup({
      label: 'globe-wasm-render-bg1',
      layout: this.renderBgl1,
      entries: [
        { binding: 0, resource: { buffer: this.particleCurrBuf } },
        { binding: 1, resource: { buffer: this.particleTrailBuf } },
      ],
    });

    this.particleCompBg = this.device.createBindGroup({
      label: 'globe-wasm-particle-comp-bg',
      layout: this.particleCompBgl,
      entries: [
        { binding: 0, resource: { buffer: this.particleUniformBuf } },
        { binding: 1, resource: { buffer: this.wasmDiagBuf! } },
        { binding: 2, resource: { buffer: this.wasmStateBuf! } },
        { binding: 3, resource: { buffer: this.particleCurrBuf } },
        { binding: 4, resource: { buffer: this.particleTrailBuf } },
      ],
    });
  }

  /**
   * Selective per-frame upload from non-shared JS Float32Arrays:
   * always uploads surf0 + diag2d (~1.96 MB at C64), and uploads 3D state0 (~7.5 MB)
   * ONLY when upper-air wind levels (vizMode === 1 && windLevel > 0) are active.
   */
  public uploadWasmFrame(
    surf2d: Float32Array,
    diag2d: Float32Array,
    state3d?: Float32Array | null,
  ): void {
    if (!this.wasmSurfBuf || !this.wasmDiagBuf) return;
    this.device.queue.writeBuffer(
      this.wasmSurfBuf,
      0,
      surf2d.buffer,
      surf2d.byteOffset,
      surf2d.byteLength,
    );
    this.device.queue.writeBuffer(
      this.wasmDiagBuf,
      0,
      diag2d.buffer,
      diag2d.byteOffset,
      diag2d.byteLength,
    );
    if (state3d && this.wasmStateBuf && state3d.byteLength === this.wasmStateBuf.size) {
      this.device.queue.writeBuffer(
        this.wasmStateBuf,
        0,
        state3d.buffer,
        state3d.byteOffset,
        state3d.byteLength,
      );
    }
  }

  private ensureTargets(w: number, h: number): void {
    if (w === this.texW && h === this.texH && this.msaaTexture && this.depthTexture) return;
    this.msaaTexture?.destroy();
    this.depthTexture?.destroy();
    this.texW = w;
    this.texH = h;
    this.msaaTexture = this.device.createTexture({
      label: 'globe-msaa',
      size: [w, h],
      sampleCount: 4,
      format: this.format,
      usage: GPUTextureUsage.RENDER_ATTACHMENT,
    });
    this.depthTexture = this.device.createTexture({
      label: 'globe-depth',
      size: [w, h],
      sampleCount: 4,
      format: 'depth24plus',
      usage: GPUTextureUsage.RENDER_ATTACHMENT,
    });
  }

  public render(
    canvas: HTMLCanvasElement,
    dtFrame: number,
    options: GlobeRenderOptions,
    sun: { sunX: number; sunY: number; sunZ: number; declRad: number },
    axialTiltRad: number,
    probeDir: Vec3 | null,
  ): void {
    if (!this.renderBg0) return;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.max(1, Math.floor(canvas.clientWidth * dpr));
    const h = Math.max(1, Math.floor(canvas.clientHeight * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    this.ensureTargets(w, h);
    this.animTimeSec += Math.min(0.05, dtFrame);
    this.frameCounter = (this.frameCounter + 1) >>> 0;

    const aspect = w / h;
    const { viewProj, eye } = this.camera.getViewProj(aspect);
    const preview = this.isPreviewMode;
    const activeVizMode = preview ? 0 : options.vizMode;
    const activeWindLevel =
      !preview && activeVizMode === 1
        ? Math.max(0, Math.min(WIND_LEVEL_DEFS.length - 1, Math.round(options.windLevel)))
        : 0;
    const windDef = WIND_LEVEL_DEFS[activeWindLevel];
    const windRampScale = 52.0 / windDef.maxKt;
    const activeParticles = Math.max(
      MIN_STREAMLINES,
      Math.min(MAX_STREAMLINES, Math.round(options.streamlineCount)),
    );
    const lenScale = Math.max(0.4, Math.min(4.5, options.streamlineLength));
    const canDrawStreams =
      !preview && options.showStreamlines && this.renderBg1 !== null && this.particleCompBg !== null;

    let bitmask = 0;
    if (preview) {
      if (options.showGraticule) bitmask |= 8;
      bitmask |= 64;
    } else {
      if (options.showClouds) bitmask |= 1;
      if (options.showIsobars) bitmask |= 2;
      if (options.showDayNight) bitmask |= 4;
      if (options.showGraticule) bitmask |= 8;
      if (options.showPrecip) bitmask |= 16;
    }

    // Upload GlobeUniforms (160B)
    const uBuf = new ArrayBuffer(160);
    const f32 = new Float32Array(uBuf);
    const u32 = new Uint32Array(uBuf);
    f32.set(viewProj, 0); // 0..15
    f32[16] = eye.x; f32[17] = eye.y; f32[18] = eye.z; f32[19] = 1.0;
    f32[20] = sun.sunX; f32[21] = sun.sunY; f32[22] = sun.sunZ; f32[23] = sun.declRad;
    f32[24] = probeDir ? probeDir.x : 0;
    f32[25] = probeDir ? probeDir.y : 0;
    f32[26] = probeDir ? probeDir.z : 1;
    f32[27] = probeDir ? 1.0 : 0.0;
    u32[28] = this.boundGridN;
    u32[29] = activeVizMode;
    u32[30] = bitmask;
    u32[31] = activeWindLevel;
    f32[32] = dtFrame;
    f32[33] = this.animTimeSec;
    f32[34] = axialTiltRad;
    f32[35] = windRampScale;
    this.device.queue.writeBuffer(this.globeUniformBuf, 0, uBuf);

    // Upload ParticleUniforms (32B)
    if (canDrawStreams) {
      const pBuf = new ArrayBuffer(32);
      const pu32 = new Uint32Array(pBuf);
      const pf32 = new Float32Array(pBuf);
      pu32[0] = this.boundGridN;
      pu32[1] = activeParticles;
      pu32[2] = activeWindLevel;
      pu32[3] = this.frameCounter;
      pf32[4] = dtFrame;
      pf32[5] = this.animTimeSec;
      pf32[6] = windDef.advectScale;
      pf32[7] = windDef.trailBase * lenScale;
      this.device.queue.writeBuffer(this.particleUniformBuf, 0, pBuf);
    }

    const encoder = this.device.createCommandEncoder({ label: 'globe-frame' });

    // 1. Advect GPU streamline particles along live NWP wind field
    if (canDrawStreams) {
      const cPass = encoder.beginComputePass({ label: 'streamline-advect' });
      cPass.setPipeline(this.particleComputePipeline);
      cPass.setBindGroup(0, this.particleCompBg!);
      cPass.dispatchWorkgroups(Math.ceil(activeParticles / 64));
      cPass.end();
    }

    // 2. Render 3D planet + streamlines
    const colorView = this.context.getCurrentTexture().createView();
    const rPass = encoder.beginRenderPass({
      label: 'globe-render-pass',
      colorAttachments: [
        {
          view: this.msaaTexture!.createView(),
          resolveTarget: colorView,
          clearValue: { r: 0.015, g: 0.025, b: 0.055, a: 1.0 },
          loadOp: 'clear',
          storeOp: 'discard',
        },
      ],
      depthStencilAttachment: {
        view: this.depthTexture!.createView(),
        depthClearValue: 1.0,
        depthLoadOp: 'clear',
        depthStoreOp: 'discard',
      },
    });

    rPass.setPipeline(this.planetPipeline);
    rPass.setBindGroup(0, this.renderBg0);
    rPass.setVertexBuffer(0, this.sphereVertBuf);
    rPass.setIndexBuffer(this.sphereIdxBuf, 'uint32');
    rPass.drawIndexed(this.sphereIdxCount);

    if (canDrawStreams) {
      rPass.setPipeline(this.streamPipeline);
      rPass.setBindGroup(0, this.renderBg0);
      rPass.setBindGroup(1, this.renderBg1!);
      rPass.draw(activeParticles * TRAIL_SEGMENTS * 2);
    }

    rPass.end();
    this.device.queue.submit([encoder.finish()]);
  }

  /**
   * Capture exact GPU timings for one full render frame (streamline compute + 4x MSAA planet/streamlines)
   * using WebGPU timestamp-query (or queue wall-clock fallback) against an offscreen resolve target
   * so swapchain/VSync timing does not pollute GPU execution measurements.
   */
  public async profileFrame(
    canvas: HTMLCanvasElement,
    options: GlobeRenderOptions,
    sun: { sunX: number; sunY: number; sunZ: number; declRad: number },
    axialTiltRad: number,
    probeDir: Vec3 | null,
    sampleFrames = 4,
  ): Promise<RenderFrameProfile> {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.max(1, Math.floor(canvas.clientWidth * dpr));
    const h = Math.max(1, Math.floor(canvas.clientHeight * dpr));
    this.ensureTargets(w, h);

    const preview = this.isPreviewMode;
    const activeVizMode = preview ? 0 : options.vizMode;
    const activeWindLevel =
      !preview && activeVizMode === 1
        ? Math.max(0, Math.min(WIND_LEVEL_DEFS.length - 1, Math.round(options.windLevel)))
        : 0;
    const windDef = WIND_LEVEL_DEFS[activeWindLevel];
    const windRampScale = 52.0 / windDef.maxKt;
    const activeParticles = Math.max(
      MIN_STREAMLINES,
      Math.min(MAX_STREAMLINES, Math.round(options.streamlineCount)),
    );
    const lenScale = Math.max(0.4, Math.min(4.5, options.streamlineLength));
    const canDrawStreams =
      !preview && options.showStreamlines && this.renderBg1 !== null && this.particleCompBg !== null;

    if (!this.renderBg0) {
      return {
        usedTimestampQuery: this.hasTimestampQuery,
        particlesGpuMs: 0,
        renderPassGpuMs: 0,
        totalWallMs: 0,
        canvasW: w,
        canvasH: h,
        streamlineCount: canDrawStreams ? activeParticles : 0,
      };
    }

    // Upload current uniforms cleanly
    const aspect = w / h;
    const { viewProj, eye } = this.camera.getViewProj(aspect);
    let bitmask = 0;
    if (preview) {
      if (options.showGraticule) bitmask |= 8;
      bitmask |= 64;
    } else {
      if (options.showClouds) bitmask |= 1;
      if (options.showIsobars) bitmask |= 2;
      if (options.showDayNight) bitmask |= 4;
      if (options.showGraticule) bitmask |= 8;
      if (options.showPrecip) bitmask |= 16;
    }

    const uBuf = new ArrayBuffer(160);
    const f32 = new Float32Array(uBuf);
    const u32 = new Uint32Array(uBuf);
    f32.set(viewProj, 0);
    f32[16] = eye.x; f32[17] = eye.y; f32[18] = eye.z; f32[19] = 1.0;
    f32[20] = sun.sunX; f32[21] = sun.sunY; f32[22] = sun.sunZ; f32[23] = sun.declRad;
    f32[24] = probeDir ? probeDir.x : 0;
    f32[25] = probeDir ? probeDir.y : 0;
    f32[26] = probeDir ? probeDir.z : 1;
    f32[27] = probeDir ? 1.0 : 0.0;
    u32[28] = this.boundGridN;
    u32[29] = activeVizMode;
    u32[30] = bitmask;
    u32[31] = activeWindLevel;
    f32[32] = 0.016;
    f32[33] = this.animTimeSec;
    f32[34] = axialTiltRad;
    f32[35] = windRampScale;
    this.device.queue.writeBuffer(this.globeUniformBuf, 0, uBuf);

    if (canDrawStreams) {
      const pBuf = new ArrayBuffer(32);
      const pu32 = new Uint32Array(pBuf);
      const pf32 = new Float32Array(pBuf);
      pu32[0] = this.boundGridN;
      pu32[1] = activeParticles;
      pu32[2] = activeWindLevel;
      pu32[3] = this.frameCounter;
      pf32[4] = 0.016;
      pf32[5] = this.animTimeSec;
      pf32[6] = windDef.advectScale;
      pf32[7] = windDef.trailBase * lenScale;
      this.device.queue.writeBuffer(this.particleUniformBuf, 0, pBuf);
    }

    const offscreenResolve = this.device.createTexture({
      label: 'globe-profile-resolve',
      size: [w, h],
      format: this.format,
      usage: GPUTextureUsage.RENDER_ATTACHMENT,
    });
    const resolveView = offscreenResolve.createView();

    const nFrames = Math.max(1, sampleFrames);
    const queryCount = nFrames * 4;
    let querySet: GPUQuerySet | null = null;
    let resolveBuf: GPUBuffer | null = null;
    let readBuf: GPUBuffer | null = null;

    try {
      if (this.hasTimestampQuery) {
        querySet = this.device.createQuerySet({
          label: 'globe-profile-ts',
          type: 'timestamp',
          count: queryCount,
        });
        resolveBuf = this.device.createBuffer({
          label: 'globe-profile-ts-resolve',
          size: queryCount * 8,
          usage: GPUBufferUsage.QUERY_RESOLVE | GPUBufferUsage.COPY_SRC,
        });
        readBuf = this.device.createBuffer({
          label: 'globe-profile-ts-read',
          size: queryCount * 8,
          usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ,
        });
      }

      await this.device.queue.onSubmittedWorkDone();
      const tWall0 = performance.now();
      const encoder = this.device.createCommandEncoder({ label: 'globe-profile-frames' });

      for (let f = 0; f < nFrames; f++) {
        const qBase = f * 4;
        if (canDrawStreams) {
          const cDesc: GPUComputePassDescriptor = { label: 'profile-streamline-advect' };
          if (querySet) {
            cDesc.timestampWrites = {
              querySet,
              beginningOfPassWriteIndex: qBase,
              endOfPassWriteIndex: qBase + 1,
            };
          }
          const cPass = encoder.beginComputePass(cDesc);
          cPass.setPipeline(this.particleComputePipeline);
          cPass.setBindGroup(0, this.particleCompBg!);
          cPass.dispatchWorkgroups(Math.ceil(activeParticles / 64));
          cPass.end();
        }

        const rDesc: GPURenderPassDescriptor = {
          label: 'profile-globe-render-pass',
          colorAttachments: [
            {
              view: this.msaaTexture!.createView(),
              resolveTarget: resolveView,
              clearValue: { r: 0.015, g: 0.025, b: 0.055, a: 1.0 },
              loadOp: 'clear',
              storeOp: 'discard',
            },
          ],
          depthStencilAttachment: {
            view: this.depthTexture!.createView(),
            depthClearValue: 1.0,
            depthLoadOp: 'clear',
            depthStoreOp: 'discard',
          },
        };
        if (querySet) {
          rDesc.timestampWrites = {
            querySet,
            beginningOfPassWriteIndex: qBase + 2,
            endOfPassWriteIndex: qBase + 3,
          };
        }
        const rPass = encoder.beginRenderPass(rDesc);
        rPass.setPipeline(this.planetPipeline);
        rPass.setBindGroup(0, this.renderBg0);
        rPass.setVertexBuffer(0, this.sphereVertBuf);
        rPass.setIndexBuffer(this.sphereIdxBuf, 'uint32');
        rPass.drawIndexed(this.sphereIdxCount);

        if (canDrawStreams) {
          rPass.setPipeline(this.streamPipeline);
          rPass.setBindGroup(0, this.renderBg0);
          rPass.setBindGroup(1, this.renderBg1!);
          rPass.draw(activeParticles * TRAIL_SEGMENTS * 2);
        }
        rPass.end();
      }

      if (querySet && resolveBuf && readBuf) {
        encoder.resolveQuerySet(querySet, 0, queryCount, resolveBuf, 0);
        encoder.copyBufferToBuffer(resolveBuf, 0, readBuf, 0, queryCount * 8);
      }

      this.device.queue.submit([encoder.finish()]);
      await this.device.queue.onSubmittedWorkDone();
      const totalWallMs = (performance.now() - tWall0) / nFrames;

      let particlesGpuMs = 0;
      let renderPassGpuMs = totalWallMs;

      if (readBuf) {
        await readBuf.mapAsync(GPUMapMode.READ);
        const ts = new BigUint64Array(readBuf.getMappedRange().slice(0));
        readBuf.unmap();
        let pNs = 0;
        let rNs = 0;
        for (let f = 0; f < nFrames; f++) {
          const qBase = f * 4;
          if (canDrawStreams && ts[qBase + 1] >= ts[qBase]) {
            pNs += Number(ts[qBase + 1] - ts[qBase]);
          }
          if (ts[qBase + 3] >= ts[qBase + 2]) {
            rNs += Number(ts[qBase + 3] - ts[qBase + 2]);
          }
        }
        particlesGpuMs = pNs / (nFrames * 1e6);
        renderPassGpuMs = rNs / (nFrames * 1e6);
      }

      return {
        usedTimestampQuery: this.hasTimestampQuery,
        particlesGpuMs,
        renderPassGpuMs,
        totalWallMs,
        canvasW: w,
        canvasH: h,
        streamlineCount: canDrawStreams ? activeParticles : 0,
      };
    } finally {
      offscreenResolve.destroy();
      querySet?.destroy();
      resolveBuf?.destroy();
      readBuf?.destroy();
    }
  }
}
