import { HullMesh } from '../geometry/mesh';
import { SimpleVisualMesh } from '../geometry/rigGeometry';
import { BuiltSailMesh } from '../geometry/sailplan';
import { mat4FromRotationTranslation } from '../math/mat';
import { Quat, quatRotateVec3 } from '../math/quat';
import { Vec3, v3Add, v3Lerp, v3Normalize, v3Scale, v3Sub, vec3 } from '../math/vec3';
import { AeroResult, WindConfig, evalTrueWindWorld } from '../physics/aeroVlmCpu';
import { HydroResult } from '../physics/hydrostaticsCpu';
import { KelvinWakeConfig } from '../physics/kelvinWakeCpu';
import { MassItem, MassProperties } from '../physics/mass';
import { PanelHydroResult } from '../physics/panelHydroCpu';
import { RigidBodyState, getHullOriginWorld } from '../physics/rigidBody';
import { SeaStateConfig, packWavesToFloat32 } from '../physics/waterSurface';
import { OrbitCamera } from './orbitCamera';
import renderWgsl from './shaders.wgsl?raw';

export type HullVizMode = 0 | 1 | 2 | 3; // 0 = Natural, 1 = Pressure, 2 = Wet + Wire, 3 = Hydro Cp (3D BEM)

export interface DebugLineSegment {
  a: Vec3;
  b: Vec3;
  r: number;
  g: number;
  bl: number;
}

export interface ColoredVisualMesh {
  positions: Float32Array;
  normals: Float32Array;
  colors: Float32Array;
  indices: Uint32Array;
}

export interface RenderOptions {
  vizMode: HullVizMode;
  waterAlpha: number;
  showVectors: boolean;
  showMassBoxes: boolean;
  showSharpEdges: boolean;
  showWakeRibbons: boolean;
  wakeHeatmap: boolean;
  wakeEnabled: boolean;
  maxPressureScalePa: number;
  /** Hide ocean waterplane (used in Shipyard Design Mode) */
  hideWater?: boolean;
  /** Toggle physical running rigging lines (defaults to true) */
  showRiggingLines?: boolean;
  /** Optional custom background clear color (defaults to ocean dark navy) */
  clearColor?: { r: number; g: number; b: number; a: number };
  /** Optional extra 3D debug/overlay line segments in world coordinates (grid, CE/CLR markers, selection highlights) */
  customLines?: readonly DebugLineSegment[];
  /** Optional X-ray overlay line segments rendered through solid hull geometry (cargo hold indicators, selected payload frames) */
  xrayLines?: readonly DebugLineSegment[];
  /** Whether camera follows hull origin XY (defaults to true) */
  cameraFollowHull?: boolean;
}

// SceneUniforms: 2 mat4 (32) + 5 vec4 (20) + 4*2 vec4 waves (32) = 84 floats = 336 bytes
const SCENE_UNIFORM_FLOATS = 84;
const MAX_DEBUG_LINE_VERTS = 24000;
const MAX_XRAY_LINE_VERTS = 8000;

export class WebGPURenderer {
  public device!: GPUDevice;
  private context!: GPUCanvasContext;
  private format!: GPUTextureFormat;
  private msaaTexture?: GPUTexture;
  private depthTexture?: GPUTexture;
  private width = 1;
  private height = 1;

  private sceneUniformBuffer!: GPUBuffer;
  private sceneData = new Float32Array(SCENE_UNIFORM_FLOATS);
  private waveScratch = new Float32Array(32);

  private bindGroupLayout!: GPUBindGroupLayout;
  private sceneBindGroup!: GPUBindGroup;

  private hullPipeline!: GPURenderPipeline;
  private rigPipeline!: GPURenderPipeline;
  private payloadPipeline!: GPURenderPipeline;
  private sailPipeline!: GPURenderPipeline;
  private waterPipeline!: GPURenderPipeline;
  private linePipeline!: GPURenderPipeline;
  private xrayLinePipeline!: GPURenderPipeline;

  private hullVertexBuffer?: GPUBuffer;
  private hullVertexCount = 0;

  private rigVertexBuffer?: GPUBuffer;
  private rigIndexBuffer?: GPUBuffer;
  private rigIndexCount = 0;

  private payloadVertexBuffer?: GPUBuffer;
  private payloadIndexBuffer?: GPUBuffer;
  private payloadIndexCount = 0;

  private sailVertexBuffer?: GPUBuffer;
  private sailVertexCount = 0;
  private sailUploadScratch = new Float32Array(0);
  private currentSailMesh?: BuiltSailMesh;

  private waterVertexBuffer!: GPUBuffer;
  private waterIndexBuffer!: GPUBuffer;
  private waterIndexCount = 0;

  private lineVertexBuffer!: GPUBuffer;
  private lineData = new Float32Array(MAX_DEBUG_LINE_VERTS * 6);
  private lineVertCount = 0;

  private xrayLineVertexBuffer!: GPUBuffer;
  private xrayLineData = new Float32Array(MAX_XRAY_LINE_VERTS * 6);
  private xrayLineVertCount = 0;

  private currentHullMesh?: HullMesh;

  constructor(private canvas: HTMLCanvasElement) {}

  public async init(): Promise<void> {
    if (!navigator.gpu) {
      throw new Error('WebGPU is not supported in this browser. Please use Chrome or Edge with WebGPU enabled.');
    }
    const adapter = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' });
    if (!adapter) {
      throw new Error('Failed to acquire a WebGPU GPUAdapter.');
    }
    this.device = await adapter.requestDevice();
    this.device.addEventListener('uncapturederror', (ev) => {
      console.error('[WebGPU Uncaptured Error]', ev.error.message);
    });

    const ctx = this.canvas.getContext('webgpu');
    if (!ctx) {
      throw new Error('Failed to create WebGPU canvas context.');
    }
    this.context = ctx;
    this.format = navigator.gpu.getPreferredCanvasFormat();
    this.context.configure({
      device: this.device,
      format: this.format,
      alphaMode: 'premultiplied',
    });

    this.sceneUniformBuffer = this.device.createBuffer({
      label: 'Scene Uniforms',
      size: SCENE_UNIFORM_FLOATS * 4,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    });

    this.bindGroupLayout = this.device.createBindGroupLayout({
      label: 'Scene BindGroupLayout',
      entries: [
        {
          binding: 0,
          visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT,
          buffer: { type: 'uniform' },
        },
        {
          binding: 1,
          visibility: GPUShaderStage.FRAGMENT,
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
      ],
    });

    const shaderModule = this.device.createShaderModule({
      label: 'WindSim Render Shaders',
      code: renderWgsl,
    });
    const compInfo = await shaderModule.getCompilationInfo();
    for (const msg of compInfo.messages) {
      if (msg.type === 'error') {
        console.error(`[WGSL Render Error] L${msg.lineNum}:${msg.linePos} ${msg.message}`);
      }
    }
    const pipelineLayout = this.device.createPipelineLayout({
      bindGroupLayouts: [this.bindGroupLayout],
    });

    const sampleCount = 4;

    this.hullPipeline = this.device.createRenderPipeline({
      label: 'Hull Pipeline',
      layout: pipelineLayout,
      vertex: {
        module: shaderModule,
        entryPoint: 'vsHull',
        buffers: [
          {
            arrayStride: 9 * 4,
            attributes: [
              { shaderLocation: 0, offset: 0, format: 'float32x3' },
              { shaderLocation: 1, offset: 3 * 4, format: 'float32x3' },
              { shaderLocation: 2, offset: 6 * 4, format: 'float32x3' },
            ],
          },
        ],
      },
      fragment: {
        module: shaderModule,
        entryPoint: 'fsHull',
        targets: [{ format: this.format }],
      },
      primitive: { topology: 'triangle-list', cullMode: 'back', frontFace: 'ccw' },
      depthStencil: { format: 'depth24plus', depthWriteEnabled: true, depthCompare: 'less' },
      multisample: { count: sampleCount },
    });

    this.rigPipeline = this.device.createRenderPipeline({
      label: 'Rig Pipeline',
      layout: pipelineLayout,
      vertex: {
        module: shaderModule,
        entryPoint: 'vsRig',
        buffers: [
          {
            arrayStride: 6 * 4,
            attributes: [
              { shaderLocation: 0, offset: 0, format: 'float32x3' },
              { shaderLocation: 1, offset: 3 * 4, format: 'float32x3' },
            ],
          },
        ],
      },
      fragment: {
        module: shaderModule,
        entryPoint: 'fsRig',
        targets: [{ format: this.format }],
      },
      primitive: { topology: 'triangle-list', cullMode: 'back', frontFace: 'ccw' },
      depthStencil: { format: 'depth24plus', depthWriteEnabled: true, depthCompare: 'less' },
      multisample: { count: sampleCount },
    });

    this.payloadPipeline = this.device.createRenderPipeline({
      label: 'Payload (Cannons & Cargo) Pipeline',
      layout: pipelineLayout,
      vertex: {
        module: shaderModule,
        entryPoint: 'vsPayload',
        buffers: [
          {
            arrayStride: 9 * 4,
            attributes: [
              { shaderLocation: 0, offset: 0, format: 'float32x3' },
              { shaderLocation: 1, offset: 3 * 4, format: 'float32x3' },
              { shaderLocation: 2, offset: 6 * 4, format: 'float32x3' },
            ],
          },
        ],
      },
      fragment: {
        module: shaderModule,
        entryPoint: 'fsPayload',
        targets: [{ format: this.format }],
      },
      primitive: { topology: 'triangle-list', cullMode: 'back', frontFace: 'ccw' },
      depthStencil: { format: 'depth24plus', depthWriteEnabled: true, depthCompare: 'less' },
      multisample: { count: sampleCount },
    });

    this.sailPipeline = this.device.createRenderPipeline({
      label: 'Sail Cloth Pipeline',
      layout: pipelineLayout,
      vertex: {
        module: shaderModule,
        entryPoint: 'vsSail',
        buffers: [
          {
            arrayStride: 9 * 4,
            attributes: [
              { shaderLocation: 0, offset: 0, format: 'float32x3' },
              { shaderLocation: 1, offset: 3 * 4, format: 'float32x3' },
              { shaderLocation: 2, offset: 6 * 4, format: 'float32x3' },
            ],
          },
        ],
      },
      fragment: {
        module: shaderModule,
        entryPoint: 'fsSail',
        targets: [{ format: this.format }],
      },
      primitive: { topology: 'triangle-list', cullMode: 'none' },
      depthStencil: { format: 'depth24plus', depthWriteEnabled: true, depthCompare: 'less' },
      multisample: { count: sampleCount },
    });

    this.waterPipeline = this.device.createRenderPipeline({
      label: 'Ocean Pipeline',
      layout: pipelineLayout,
      vertex: {
        module: shaderModule,
        entryPoint: 'vsWater',
        buffers: [
          {
            arrayStride: 2 * 4,
            attributes: [{ shaderLocation: 0, offset: 0, format: 'float32x2' }],
          },
        ],
      },
      fragment: {
        module: shaderModule,
        entryPoint: 'fsWater',
        targets: [
          {
            format: this.format,
            blend: {
              color: { srcFactor: 'src-alpha', dstFactor: 'one-minus-src-alpha', operation: 'add' },
              alpha: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha', operation: 'add' },
            },
          },
        ],
      },
      primitive: { topology: 'triangle-list', cullMode: 'none' },
      depthStencil: { format: 'depth24plus', depthWriteEnabled: false, depthCompare: 'less' },
      multisample: { count: sampleCount },
    });

    this.linePipeline = this.device.createRenderPipeline({
      label: 'Debug Lines Pipeline',
      layout: pipelineLayout,
      vertex: {
        module: shaderModule,
        entryPoint: 'vsLines',
        buffers: [
          {
            arrayStride: 6 * 4,
            attributes: [
              { shaderLocation: 0, offset: 0, format: 'float32x3' },
              { shaderLocation: 1, offset: 3 * 4, format: 'float32x3' },
            ],
          },
        ],
      },
      fragment: {
        module: shaderModule,
        entryPoint: 'fsLines',
        targets: [{ format: this.format }],
      },
      primitive: { topology: 'line-list' },
      depthStencil: { format: 'depth24plus', depthWriteEnabled: false, depthCompare: 'less-equal' },
      multisample: { count: sampleCount },
    });

    this.lineVertexBuffer = this.device.createBuffer({
      label: 'Debug Lines VB',
      size: this.lineData.byteLength,
      usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST,
    });

    this.xrayLinePipeline = this.device.createRenderPipeline({
      label: 'X-Ray Overlay Lines Pipeline',
      layout: pipelineLayout,
      vertex: {
        module: shaderModule,
        entryPoint: 'vsLines',
        buffers: [
          {
            arrayStride: 6 * 4,
            attributes: [
              { shaderLocation: 0, offset: 0, format: 'float32x3' },
              { shaderLocation: 1, offset: 3 * 4, format: 'float32x3' },
            ],
          },
        ],
      },
      fragment: {
        module: shaderModule,
        entryPoint: 'fsXrayLines',
        targets: [
          {
            format: this.format,
            blend: {
              color: { srcFactor: 'src-alpha', dstFactor: 'one-minus-src-alpha', operation: 'add' },
              alpha: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha', operation: 'add' },
            },
          },
        ],
      },
      primitive: { topology: 'line-list' },
      depthStencil: { format: 'depth24plus', depthWriteEnabled: false, depthCompare: 'always' },
      multisample: { count: sampleCount },
    });

    this.xrayLineVertexBuffer = this.device.createBuffer({
      label: 'X-Ray Lines VB',
      size: this.xrayLineData.byteLength,
      usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST,
    });

    this.buildWaterGrid(160, 340.0);
    this.resizeIfNeeded();
  }

  private buildWaterGrid(segments: number, size: number): void {
    const verts: number[] = [];
    const indices: number[] = [];
    const half = size * 0.5;
    for (let j = 0; j <= segments; j++) {
      for (let i = 0; i <= segments; i++) {
        const u = (i / segments) * 2 - 1;
        const v = (j / segments) * 2 - 1;
        const sx = Math.sign(u) * Math.pow(Math.abs(u), 1.55) * half;
        const sy = Math.sign(v) * Math.pow(Math.abs(v), 1.55) * half;
        verts.push(sx, sy);
      }
    }
    const stride = segments + 1;
    for (let j = 0; j < segments; j++) {
      for (let i = 0; i < segments; i++) {
        const a = j * stride + i;
        const b = a + 1;
        const c = a + stride + 1;
        const d = a + stride;
        indices.push(a, b, c, a, c, d);
      }
    }

    const vbData = new Float32Array(verts);
    const ibData = new Uint32Array(indices);
    this.waterIndexCount = ibData.length;

    this.waterVertexBuffer = this.device.createBuffer({
      label: 'Water Grid VB',
      size: vbData.byteLength,
      usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST,
    });
    this.device.queue.writeBuffer(this.waterVertexBuffer, 0, vbData);

    this.waterIndexBuffer = this.device.createBuffer({
      label: 'Water Grid IB',
      size: ibData.byteLength,
      usage: GPUBufferUsage.INDEX | GPUBufferUsage.COPY_DST,
    });
    this.device.queue.writeBuffer(this.waterIndexBuffer, 0, ibData);
  }

  public updateHullVertices(hull: HullMesh): void {
    if (!this.hullVertexBuffer) return;
    const triCount = hull.triangleCount;
    const expanded = new Float32Array(triCount * 3 * 9);
    const barys: [number, number, number][] = [
      [1, 0, 0],
      [0, 1, 0],
      [0, 0, 1],
    ];
    for (let t = 0; t < triCount; t++) {
      for (let k = 0; k < 3; k++) {
        const idx = hull.indices[t * 3 + k];
        const dst = (t * 3 + k) * 9;
        expanded[dst + 0] = hull.positions[idx * 3 + 0];
        expanded[dst + 1] = hull.positions[idx * 3 + 1];
        expanded[dst + 2] = hull.positions[idx * 3 + 2];
        expanded[dst + 3] = hull.normals[idx * 3 + 0];
        expanded[dst + 4] = hull.normals[idx * 3 + 1];
        expanded[dst + 5] = hull.normals[idx * 3 + 2];
        expanded[dst + 6] = barys[k][0];
        expanded[dst + 7] = barys[k][1];
        expanded[dst + 8] = barys[k][2];
      }
    }
    this.device.queue.writeBuffer(this.hullVertexBuffer, 0, expanded);
  }

  public updateRigMesh(rig: SimpleVisualMesh): void {
    const rigVertCount = rig.positions.length / 3;
    this.rigIndexCount = rig.indices.length;
    if (rigVertCount > 0 && this.rigIndexCount > 0) {
      const rigData = new Float32Array(rigVertCount * 6);
      for (let i = 0; i < rigVertCount; i++) {
        rigData[i * 6 + 0] = rig.positions[i * 3 + 0];
        rigData[i * 6 + 1] = rig.positions[i * 3 + 1];
        rigData[i * 6 + 2] = rig.positions[i * 3 + 2];
        rigData[i * 6 + 3] = rig.normals[i * 3 + 0];
        rigData[i * 6 + 4] = rig.normals[i * 3 + 1];
        rigData[i * 6 + 5] = rig.normals[i * 3 + 2];
      }
      if (!this.rigVertexBuffer || this.rigVertexBuffer.size !== rigData.byteLength) {
        this.rigVertexBuffer?.destroy();
        this.rigVertexBuffer = this.device.createBuffer({
          label: 'Rig VB',
          size: rigData.byteLength,
          usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST,
        });
      }
      this.device.queue.writeBuffer(this.rigVertexBuffer, 0, rigData);

      if (!this.rigIndexBuffer || this.rigIndexBuffer.size !== rig.indices.byteLength) {
        this.rigIndexBuffer?.destroy();
        this.rigIndexBuffer = this.device.createBuffer({
          label: 'Rig IB',
          size: rig.indices.byteLength,
          usage: GPUBufferUsage.INDEX | GPUBufferUsage.COPY_DST,
        });
      }
      this.device.queue.writeBuffer(this.rigIndexBuffer, 0, rig.indices as GPUAllowSharedBufferSource);
    } else {
      this.rigIndexCount = 0;
    }
  }

  public updatePayloadMesh(payload: ColoredVisualMesh | null): void {
    if (!payload || payload.positions.length === 0 || payload.indices.length === 0) {
      this.payloadIndexCount = 0;
      return;
    }
    const vertCount = payload.positions.length / 3;
    this.payloadIndexCount = payload.indices.length;
    const data = new Float32Array(vertCount * 9);
    for (let i = 0; i < vertCount; i++) {
      const dst = i * 9;
      const src = i * 3;
      data[dst + 0] = payload.positions[src + 0];
      data[dst + 1] = payload.positions[src + 1];
      data[dst + 2] = payload.positions[src + 2];
      data[dst + 3] = payload.normals[src + 0];
      data[dst + 4] = payload.normals[src + 1];
      data[dst + 5] = payload.normals[src + 2];
      data[dst + 6] = payload.colors[src + 0];
      data[dst + 7] = payload.colors[src + 1];
      data[dst + 8] = payload.colors[src + 2];
    }
    if (!this.payloadVertexBuffer || this.payloadVertexBuffer.size !== data.byteLength) {
      this.payloadVertexBuffer?.destroy();
      this.payloadVertexBuffer = this.device.createBuffer({
        label: 'Payload VB',
        size: data.byteLength,
        usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST,
      });
    }
    this.device.queue.writeBuffer(this.payloadVertexBuffer, 0, data);

    if (!this.payloadIndexBuffer || this.payloadIndexBuffer.size !== payload.indices.byteLength) {
      this.payloadIndexBuffer?.destroy();
      this.payloadIndexBuffer = this.device.createBuffer({
        label: 'Payload IB',
        size: payload.indices.byteLength,
        usage: GPUBufferUsage.INDEX | GPUBufferUsage.COPY_DST,
      });
    }
    this.device.queue.writeBuffer(this.payloadIndexBuffer, 0, payload.indices as GPUAllowSharedBufferSource);
  }

  public updateSailClothVertices(sailMesh: BuiltSailMesh): void {
    this.currentSailMesh = sailMesh;
    const triCount = sailMesh.indices.length / 3;
    this.sailVertexCount = triCount * 3;
    if (triCount <= 0) return;

    const neededFloats = this.sailVertexCount * 9;
    if (this.sailUploadScratch.length < neededFloats) {
      this.sailUploadScratch = new Float32Array(neededFloats);
    }
    const sailData = this.sailUploadScratch;
    const pos = sailMesh.positions;
    const norm = sailMesh.normals;
    const idx = sailMesh.indices;
    const triToPanel = sailMesh.triToPanel;
    const uvs = sailMesh.uvs;

    for (let t = 0; t < triCount; t++) {
      const pIdx = triToPanel[t];
      for (let k = 0; k < 3; k++) {
        const vid = idx[t * 3 + k];
        const dst = (t * 3 + k) * 9;
        sailData[dst + 0] = pos[vid * 3 + 0];
        sailData[dst + 1] = pos[vid * 3 + 1];
        sailData[dst + 2] = pos[vid * 3 + 2];
        sailData[dst + 3] = norm[vid * 3 + 0];
        sailData[dst + 4] = norm[vid * 3 + 1];
        sailData[dst + 5] = norm[vid * 3 + 2];
        sailData[dst + 6] = pIdx;
        sailData[dst + 7] = uvs[vid * 2 + 0];
        sailData[dst + 8] = uvs[vid * 2 + 1];
      }
    }

    const byteLen = neededFloats * 4;
    if (!this.sailVertexBuffer || this.sailVertexBuffer.size !== byteLen) {
      this.sailVertexBuffer?.destroy();
      this.sailVertexBuffer = this.device.createBuffer({
        label: 'Sail Cloth VB',
        size: byteLen,
        usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST,
      });
    }
    this.device.queue.writeBuffer(this.sailVertexBuffer, 0, sailData.subarray(0, neededFloats));
  }

  public updateRigAndSailMeshes(rig: SimpleVisualMesh, sailMesh: BuiltSailMesh): void {
    this.updateRigMesh(rig);
    this.updateSailClothVertices(sailMesh);
  }

  public setVesselMeshes(
    hull: HullMesh,
    rig: SimpleVisualMesh,
    sailMesh: BuiltSailMesh,
    triMetricsBuffer: GPUBuffer,
    wakeEtaBandsBuffer: GPUBuffer,
    triCpBuffer: GPUBuffer,
    sailPanelCpBuffer: GPUBuffer,
  ): void {
    this.currentHullMesh = hull;
    this.hullVertexBuffer?.destroy();

    const triCount = hull.triangleCount;
    this.hullVertexCount = triCount * 3;
    this.hullVertexBuffer = this.device.createBuffer({
      label: 'Hull Expanded VB',
      size: this.hullVertexCount * 9 * 4,
      usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST,
    });
    this.updateHullVertices(hull);
    this.updateRigAndSailMeshes(rig, sailMesh);

    this.sceneBindGroup = this.device.createBindGroup({
      label: 'Scene BindGroup',
      layout: this.bindGroupLayout,
      entries: [
        { binding: 0, resource: { buffer: this.sceneUniformBuffer } },
        { binding: 1, resource: { buffer: triMetricsBuffer } },
        { binding: 2, resource: { buffer: wakeEtaBandsBuffer } },
        { binding: 3, resource: { buffer: triCpBuffer } },
        { binding: 4, resource: { buffer: sailPanelCpBuffer } },
      ],
    });
  }

  private resizeIfNeeded(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.floor(this.canvas.clientWidth * dpr));
    const h = Math.max(1, Math.floor(this.canvas.clientHeight * dpr));
    if (w === this.width && h === this.height && this.depthTexture && this.msaaTexture) {
      return;
    }
    this.width = w;
    this.height = h;
    this.canvas.width = w;
    this.canvas.height = h;

    this.msaaTexture?.destroy();
    this.depthTexture?.destroy();

    this.msaaTexture = this.device.createTexture({
      label: 'MSAA Color',
      size: [w, h],
      sampleCount: 4,
      format: this.format,
      usage: GPUTextureUsage.RENDER_ATTACHMENT,
    });

    this.depthTexture = this.device.createTexture({
      label: 'Depth Texture',
      size: [w, h],
      sampleCount: 4,
      format: 'depth24plus',
      usage: GPUTextureUsage.RENDER_ATTACHMENT,
    });
  }

  private pushLine(a: Vec3, b: Vec3, r: number, g: number, bl: number): void {
    if (this.lineVertCount + 2 > MAX_DEBUG_LINE_VERTS) return;
    const o = this.lineVertCount * 6;
    this.lineData[o + 0] = a.x;
    this.lineData[o + 1] = a.y;
    this.lineData[o + 2] = a.z;
    this.lineData[o + 3] = r;
    this.lineData[o + 4] = g;
    this.lineData[o + 5] = bl;

    this.lineData[o + 6] = b.x;
    this.lineData[o + 7] = b.y;
    this.lineData[o + 8] = b.z;
    this.lineData[o + 9] = r;
    this.lineData[o + 10] = g;
    this.lineData[o + 11] = bl;
    this.lineVertCount += 2;
  }

  private pushCross(c: Vec3, s: number, r: number, g: number, b: number): void {
    this.pushLine(vec3(c.x - s, c.y, c.z), vec3(c.x + s, c.y, c.z), r, g, b);
    this.pushLine(vec3(c.x, c.y - s, c.z), vec3(c.x, c.y + s, c.z), r, g, b);
    this.pushLine(vec3(c.x, c.y, c.z - s), vec3(c.x, c.y, c.z + s), r, g, b);
  }

  private pushOrientedBox(
    hullOrigin: Vec3,
    quat: Quat,
    centerLocal: Vec3,
    size: Vec3,
    r: number,
    g: number,
    b: number,
  ): void {
    const hx = size.x * 0.5;
    const hy = size.y * 0.5;
    const hz = size.z * 0.5;
    const cornersLocal = [
      vec3(centerLocal.x - hx, centerLocal.y - hy, centerLocal.z - hz),
      vec3(centerLocal.x + hx, centerLocal.y - hy, centerLocal.z - hz),
      vec3(centerLocal.x + hx, centerLocal.y + hy, centerLocal.z - hz),
      vec3(centerLocal.x - hx, centerLocal.y + hy, centerLocal.z - hz),
      vec3(centerLocal.x - hx, centerLocal.y - hy, centerLocal.z + hz),
      vec3(centerLocal.x + hx, centerLocal.y - hy, centerLocal.z + hz),
      vec3(centerLocal.x + hx, centerLocal.y + hy, centerLocal.z + hz),
      vec3(centerLocal.x - hx, centerLocal.y + hy, centerLocal.z + hz),
    ];
    const w = cornersLocal.map((p) => v3Add(hullOrigin, quatRotateVec3(quat, p)));
    const edges: [number, number][] = [
      [0, 1], [1, 2], [2, 3], [3, 0],
      [4, 5], [5, 6], [6, 7], [7, 4],
      [0, 4], [1, 5], [2, 6], [3, 7],
    ];
    for (const [i, j] of edges) {
      this.pushLine(w[i], w[j], r, g, b);
    }
  }

  private buildDebugLines(
    state: RigidBodyState,
    massProps: MassProperties,
    massItems: readonly MassItem[],
    hydro: HydroResult,
    panelHydro: PanelHydroResult | null,
    aero: AeroResult | null,
    wind: WindConfig | null,
    opts: RenderOptions,
    vesselLength: number,
  ): void {
    this.lineVertCount = 0;
    const hullOrigin = getHullOriginWorld(state, massProps);
    const scaleLen = Math.max(2.0, vesselLength * 0.16);

    if (opts.showVectors) {
      this.pushCross(state.posCG, vesselLength * 0.035, 1.0, 0.78, 0.15);
      const gravEnd = v3Add(state.posCG, vec3(0, 0, -scaleLen));
      this.pushLine(state.posCG, gravEnd, 0.98, 0.25, 0.22);

      const cb = hydro.centerOfBuoyancyWorld;
      this.pushCross(cb, vesselLength * 0.035, 0.12, 0.92, 0.98);
      const buoyRatio = Math.min(2.2, hydro.buoyancyForceZ / Math.max(1, massProps.totalMassKg * 9.80665));
      const buoyEnd = v3Add(cb, vec3(0, 0, scaleLen * buoyRatio));
      this.pushLine(cb, buoyEnd, 0.12, 0.92, 0.98);

      this.pushLine(state.posCG, vec3(cb.x, cb.y, state.posCG.z), 0.95, 0.95, 0.4);

      const bow = v3Add(hullOrigin, quatRotateVec3(state.quat, vec3(vesselLength * 0.55, 0, 0)));
      const port = v3Add(hullOrigin, quatRotateVec3(state.quat, vec3(0, vesselLength * 0.2, 0)));
      this.pushLine(hullOrigin, bow, 1.0, 0.35, 0.35);
      this.pushLine(hullOrigin, port, 0.3, 0.95, 0.45);

      // Draw hydrodynamic CLR marker + 3D sideforce arrow when active
      if (panelHydro && Number.isFinite(panelHydro.clrLocalX)) {
        const clrWorld = v3Add(
          hullOrigin,
          quatRotateVec3(state.quat, vec3(panelHydro.clrLocalX, 0, -vesselLength * 0.04)),
        );
        this.pushCross(clrWorld, vesselLength * 0.03, 0.95, 0.42, 0.98);
        const fMag = Math.hypot(panelHydro.forceWorld.x, panelHydro.forceWorld.y);
        if (fMag > 50) {
          const fScale = (scaleLen * 1.4) / Math.max(fMag, massProps.totalMassKg * 0.5);
          const fEnd = v3Add(
            clrWorld,
            vec3(panelHydro.forceWorld.x * fScale, panelHydro.forceWorld.y * fScale, 0),
          );
          this.pushLine(clrWorld, fEnd, 0.95, 0.42, 0.98);
        }
      }

      // Draw 3D True Wind (sky blue), Apparent Wind (gold), and Net Sail Aero Force (emerald green)
      if (wind && wind.trueWindSpeed10 > 0.2) {
        const zWind = Math.max(8.0, vesselLength * 0.62);
        const wOrigin = vec3(hullOrigin.x, hullOrigin.y, zWind);
        const tw = evalTrueWindWorld(10.0, wind);
        const twDir = v3Normalize(tw);
        const arrowLen = Math.max(3.5, vesselLength * 0.28);
        const twTip = v3Add(wOrigin, v3Scale(twDir, arrowLen));
        this.pushLine(wOrigin, twTip, 0.35, 0.78, 1.0);
        // Arrowhead wings
        const side = vec3(-twDir.y, twDir.x, 0);
        const back = v3Scale(twDir, -arrowLen * 0.22);
        this.pushLine(twTip, v3Add(v3Add(twTip, back), v3Scale(side, arrowLen * 0.12)), 0.35, 0.78, 1.0);
        this.pushLine(twTip, v3Add(v3Add(twTip, back), v3Scale(side, -arrowLen * 0.12)), 0.35, 0.78, 1.0);

        const aw = v3Sub(tw, state.velCG);
        const awMag = Math.hypot(aw.x, aw.y, aw.z);
        if (awMag > 0.2) {
          const awDir = v3Scale(aw, 1 / awMag);
          const awLen = arrowLen * Math.min(1.5, awMag / Math.max(1, wind.trueWindSpeed10));
          const awTip = v3Add(wOrigin, v3Scale(awDir, awLen));
          this.pushLine(wOrigin, awTip, 1.0, 0.84, 0.22);
        }
      }

      if (aero && aero.panelCount > 0) {
        const fAeroMag = Math.hypot(aero.sailForceWorld.x, aero.sailForceWorld.y);
        if (fAeroMag > 20) {
          const ceAnchor = v3Add(hullOrigin, quatRotateVec3(state.quat, vec3(0, 0, Math.max(4.5, vesselLength * 0.3))));
          const fScale = (scaleLen * 1.6) / Math.max(fAeroMag, massProps.totalMassKg * 0.25);
          const fTip = v3Add(
            ceAnchor,
            vec3(aero.sailForceWorld.x * fScale, aero.sailForceWorld.y * fScale, aero.sailForceWorld.z * fScale),
          );
          this.pushLine(ceAnchor, fTip, 0.18, 0.94, 0.52);
        }
      }
    }

    // Draw standing rigging stays (forestays, inter-mast stays, triatic stays)
    if ((opts.showRiggingLines ?? true) && this.currentSailMesh?.standingStays) {
      for (const stay of this.currentSailMesh.standingStays) {
        const p0W = v3Add(hullOrigin, quatRotateVec3(state.quat, stay.p0));
        const p1W = v3Add(hullOrigin, quatRotateVec3(state.quat, stay.p1));
        this.pushLine(p0W, p1W, 0.64, 0.72, 0.80);
      }
    }

    // Draw physical running rigging ropes (sheets, tacks, topping lifts, peak halyards, boom vangs!)
    if ((opts.showRiggingLines ?? true) && this.currentSailMesh?.clothTopology) {
      const topo = this.currentSailMesh.clothTopology;
      const pos = this.currentSailMesh.positions;
      for (const cable of topo.cables) {
        if (cable.bilateral) continue; // Rigid booms & gaffs are already rendered as 3D timber/carbon spars
        const vi = cable.vertIdx * 3;
        const vLocal = vec3(pos[vi], pos[vi + 1], pos[vi + 2]);
        const dist = Math.hypot(
          vLocal.x - cable.anchor.x,
          vLocal.y - cable.anchor.y,
          vLocal.z - cable.anchor.z,
        );
        const taut = dist >= cable.restLen * 0.96;
        // Boom Vang / Kicker: render diagonally from mast base up to ~34% along the live boom!
        let pAttachLocal = vLocal;
        if (
          cable.visualBoomFrac !== undefined &&
          cable.sailIndex < topo.sails.length &&
          topo.sails[cable.sailIndex].vLuffFoot >= 0
        ) {
          const ti = topo.sails[cable.sailIndex].vLuffFoot * 3;
          const vTack = vec3(pos[ti], pos[ti + 1], pos[ti + 2]);
          pAttachLocal = v3Lerp(vTack, vLocal, cable.visualBoomFrac);
        }
        const pAnchorW = v3Add(hullOrigin, quatRotateVec3(state.quat, cable.anchor));
        const pCornerW = v3Add(hullOrigin, quatRotateVec3(state.quat, pAttachLocal));
        // Warm taut hemp/spectra line (amber-gold for taut boom vang) vs muted slack line
        if (taut) {
          if (cable.visualBoomFrac !== undefined) {
            this.pushLine(pAnchorW, pCornerW, 0.96, 0.72, 0.24);
          } else {
            this.pushLine(pAnchorW, pCornerW, 0.88, 0.78, 0.54);
          }
        } else {
          this.pushLine(pAnchorW, pCornerW, 0.42, 0.46, 0.52);
        }
      }
    }

    if (opts.showWakeRibbons && aero && aero.wakeRibbons.length > 0) {
      for (const rib of aero.wakeRibbons) {
        const pts = rib.points;
        if (pts.length < 2) continue;
        const gAbs = Math.abs(rib.gamma);
        const t = Math.min(1.0, gAbs / 18.0);
        const r = rib.gamma >= 0 ? 0.25 + 0.72 * t : 0.14 + 0.22 * t;
        const g = 0.76 + 0.16 * t;
        const b = rib.gamma >= 0 ? 0.88 - 0.52 * t : 0.95;
        for (let k = 0; k < pts.length - 1; k++) {
          const fade = 1.0 - (k / pts.length) * 0.55;
          this.pushLine(pts[k], pts[k + 1], r * fade, g * fade, b * fade);
        }
      }
    }

    if (opts.showWakeRibbons && panelHydro && panelHydro.kuttaEdges.length > 0) {
      const ribbonLen = Math.max(4.0, vesselLength * 0.65);
      for (const ke of panelHydro.kuttaEdges) {
        const gAbs = Math.abs(ke.gamma);
        // Color by circulation strength: cool teal near 0, bright cyan/amber for strong lifting vorticity!
        const t = Math.min(1.0, gAbs / 1.5);
        const r = ke.gamma >= 0 ? 0.15 + 0.85 * t : 0.08 + 0.12 * t;
        const g = ke.gamma >= 0 ? 0.65 + 0.10 * t : 0.65 + 0.30 * t;
        const b = ke.gamma >= 0 ? 0.70 - 0.55 * t : 0.85 + 0.15 * t;

        const pAFar = v3Add(ke.pA, v3Scale(ke.wakeDir, ribbonLen));
        const pBFar = v3Add(ke.pB, v3Scale(ke.wakeDir, ribbonLen));
        // Trailing vortex filaments + trailing-edge highlight + midpoint cross-rib
        this.pushLine(ke.pA, ke.pB, r, g, b);
        this.pushLine(ke.pA, pAFar, r, g, b);
        this.pushLine(ke.pB, pBFar, r, g, b);
        const mA = v3Add(ke.pA, v3Scale(ke.wakeDir, ribbonLen * 0.45));
        const mB = v3Add(ke.pB, v3Scale(ke.wakeDir, ribbonLen * 0.45));
        this.pushLine(mA, mB, r * 0.75, g * 0.75, b * 0.75);
      }
    }

    if (opts.showMassBoxes) {
      for (const item of massItems) {
        if (!item.enabled || item.massKg <= 0 || item.category === 'hull' || item.category === 'rig') {
          continue;
        }
        let r = 0.95, g = 0.78, b = 0.2;
        if (item.category === 'cannons') {
          r = 0.98; g = 0.26; b = 0.24;
        } else if (item.category === 'ballast') {
          r = 0.45; g = 0.75; b = 1.0;
        }
        this.pushOrientedBox(hullOrigin, state.quat, item.position, item.size, r, g, b);
      }
    }

    if (opts.showSharpEdges && this.currentHullMesh) {
      const { positions, sharpEdges } = this.currentHullMesh;
      for (let i = 0; i < sharpEdges.length; i += 2) {
        const a = sharpEdges[i];
        const b = sharpEdges[i + 1];
        const pa = v3Add(
          hullOrigin,
          quatRotateVec3(state.quat, vec3(positions[a * 3], positions[a * 3 + 1], positions[a * 3 + 2])),
        );
        const pb = v3Add(
          hullOrigin,
          quatRotateVec3(state.quat, vec3(positions[b * 3], positions[b * 3 + 1], positions[b * 3 + 2])),
        );
        this.pushLine(pa, pb, 1.0, 0.85, 0.12);
      }
    }

    if (opts.customLines) {
      for (const seg of opts.customLines) {
        this.pushLine(seg.a, seg.b, seg.r, seg.g, seg.bl);
      }
    }

    if (this.lineVertCount > 0) {
      this.device.queue.writeBuffer(
        this.lineVertexBuffer,
        0,
        this.lineData.subarray(0, this.lineVertCount * 6),
      );
    }

    this.xrayLineVertCount = 0;
    if (opts.xrayLines && opts.xrayLines.length > 0) {
      for (const seg of opts.xrayLines) {
        if (this.xrayLineVertCount + 2 > MAX_XRAY_LINE_VERTS) break;
        const o = this.xrayLineVertCount * 6;
        this.xrayLineData[o + 0] = seg.a.x;
        this.xrayLineData[o + 1] = seg.a.y;
        this.xrayLineData[o + 2] = seg.a.z;
        this.xrayLineData[o + 3] = seg.r;
        this.xrayLineData[o + 4] = seg.g;
        this.xrayLineData[o + 5] = seg.bl;
        this.xrayLineData[o + 6] = seg.b.x;
        this.xrayLineData[o + 7] = seg.b.y;
        this.xrayLineData[o + 8] = seg.b.z;
        this.xrayLineData[o + 9] = seg.r;
        this.xrayLineData[o + 10] = seg.g;
        this.xrayLineData[o + 11] = seg.bl;
        this.xrayLineVertCount += 2;
      }
      if (this.xrayLineVertCount > 0) {
        this.device.queue.writeBuffer(
          this.xrayLineVertexBuffer,
          0,
          this.xrayLineData.subarray(0, this.xrayLineVertCount * 6),
        );
      }
    }
  }

  public render(
    camera: OrbitCamera,
    state: RigidBodyState,
    massProps: MassProperties,
    massItems: readonly MassItem[],
    hydro: HydroResult,
    panelHydro: PanelHydroResult | null,
    aero: AeroResult | null,
    wind: WindConfig | null,
    sea: SeaStateConfig,
    wakeCfg: KelvinWakeConfig,
    time: number,
    opts: RenderOptions,
    vesselLength: number,
  ): void {
    this.resizeIfNeeded();
    if (!this.hullVertexBuffer || !this.sceneBindGroup) return;

    const hullOrigin = getHullOriginWorld(state, massProps);
    if (opts.cameraFollowHull ?? true) {
      camera.followTarget = vec3(hullOrigin.x, hullOrigin.y, 0);
    }

    const aspect = this.width / this.height;
    const { viewProj, eye } = camera.getViewProj(aspect);
    const hullModel = mat4FromRotationTranslation(state.quat, hullOrigin);

    const s = this.sceneData;
    s.set(viewProj, 0);
    s.set(hullModel, 16);
    // 32..35: cameraPos + time
    s[32] = eye.x;
    s[33] = eye.y;
    s[34] = eye.z;
    s[35] = time;
    // 36..39: sunDir + vizMode
    s[36] = 0.55;
    s[37] = 0.35;
    s[38] = 0.76;
    s[39] = opts.vizMode;
    // 40..43: waterParams
    s[40] = opts.waterAlpha;
    s[41] = opts.maxPressureScalePa;
    s[42] = Math.round(hullOrigin.x / 5) * 5;
    s[43] = Math.round(hullOrigin.y / 5) * 5;
    // 44..47: wakeRender (domainSize, dx, heatmap, enabled)
    s[44] = wakeCfg.domainSize;
    s[45] = wakeCfg.domainSize / wakeCfg.gridSize;
    s[46] = opts.wakeHeatmap ? 1.0 : 0.0;
    s[47] = opts.wakeEnabled ? 1.0 : 0.0;
    // 48..51: shipPos (x, y, wakeColorScaleM, 0)
    s[48] = state.posCG.x;
    s[49] = state.posCG.y;
    s[50] = Math.max(0.18, vesselLength * 0.016);
    s[51] = 0;
    // 52..83: waves (32 floats)
    packWavesToFloat32(sea, this.waveScratch);
    s.set(this.waveScratch, 52);

    this.device.queue.writeBuffer(this.sceneUniformBuffer, 0, s);
    this.buildDebugLines(state, massProps, massItems, hydro, panelHydro, aero, wind, opts, vesselLength);

    const encoder = this.device.createCommandEncoder({ label: 'Frame Render' });
    const clearCol = opts.clearColor ?? { r: 0.06, g: 0.11, b: 0.18, a: 1.0 };
    const pass = encoder.beginRenderPass({
      colorAttachments: [
        {
          view: this.msaaTexture!.createView(),
          resolveTarget: this.context.getCurrentTexture().createView(),
          clearValue: clearCol,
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

    pass.setBindGroup(0, this.sceneBindGroup);

    pass.setPipeline(this.hullPipeline);
    pass.setVertexBuffer(0, this.hullVertexBuffer);
    pass.draw(this.hullVertexCount);

    if (this.rigVertexBuffer && this.rigIndexBuffer && this.rigIndexCount > 0) {
      pass.setPipeline(this.rigPipeline);
      pass.setVertexBuffer(0, this.rigVertexBuffer);
      pass.setIndexBuffer(this.rigIndexBuffer, 'uint32');
      pass.drawIndexed(this.rigIndexCount);
    }

    if (this.payloadVertexBuffer && this.payloadIndexBuffer && this.payloadIndexCount > 0) {
      pass.setPipeline(this.payloadPipeline);
      pass.setVertexBuffer(0, this.payloadVertexBuffer);
      pass.setIndexBuffer(this.payloadIndexBuffer, 'uint32');
      pass.drawIndexed(this.payloadIndexCount);
    }

    if (this.sailVertexBuffer && this.sailVertexCount > 0) {
      pass.setPipeline(this.sailPipeline);
      pass.setVertexBuffer(0, this.sailVertexBuffer);
      pass.draw(this.sailVertexCount);
    }

    if (!opts.hideWater) {
      pass.setPipeline(this.waterPipeline);
      pass.setVertexBuffer(0, this.waterVertexBuffer);
      pass.setIndexBuffer(this.waterIndexBuffer, 'uint32');
      pass.drawIndexed(this.waterIndexCount);
    }

    if (this.lineVertCount > 0) {
      pass.setPipeline(this.linePipeline);
      pass.setVertexBuffer(0, this.lineVertexBuffer);
      pass.draw(this.lineVertCount);
    }

    if (this.xrayLineVertCount > 0) {
      pass.setPipeline(this.xrayLinePipeline);
      pass.setVertexBuffer(0, this.xrayLineVertexBuffer);
      pass.draw(this.xrayLineVertCount);
    }

    pass.end();
    this.device.queue.submit([encoder.finish()]);
  }
}
