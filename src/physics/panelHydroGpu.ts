import { HullMesh } from '../geometry/mesh';
import { quatRotateVec3 } from '../math/quat';
import {
  Vec3,
  v3Add,
  v3Cross,
  v3Dot,
  v3Len,
  v3Normalize,
  v3Scale,
  v3Sub,
  vec3,
} from '../math/vec3';
import { MassProperties } from './mass';
import {
  KuttaWakeEdge,
  PanelHydroConfig,
  PanelHydroResult,
  defaultPanelHydroConfig,
} from './panelHydroCpu';
import panelWgsl from './panelHydro.wgsl?raw';
import { RigidBodyState, SEAWATER_DENSITY, getHullOriginWorld } from './rigidBody';

// Second lightweight shader module for surface gradient, Bernoulli Cp (zero-copy triCpBuffer),
// and workgroup force/torque/CLR reduction (keeps bindings <= 8 per stage cleanly!).
const PANEL_FORCE_WGSL = /* wgsl */ `
struct PanelUniforms {
  counts: vec4<f32>,
  cgRho: vec4<f32>,
  originWake: vec4<f32>,
  fwdQRef: vec4<f32>,
  portMisc: vec4<f32>,
};

struct ActivePanelGPU {
  v0_area: vec4<f32>,
  v1_sigma: vec4<f32>,
  v2_meshTri: vec4<f32>,
  cen_pad: vec4<f32>,
  norm_pad: vec4<f32>,
  vRel_pad: vec4<f32>,
  nb0: vec4<i32>,
  nb1: vec4<i32>,
};

struct PanelWGReduce {
  force_side: vec4<f32>,
  torque_mX: vec4<f32>,
};

@group(0) @binding(0) var<uniform> u: PanelUniforms;
@group(0) @binding(1) var<storage, read> panels: array<ActivePanelGPU>;
@group(0) @binding(2) var<storage, read> phiX: array<f32>;
@group(0) @binding(3) var<storage, read_write> triCp: array<f32>;
@group(0) @binding(4) var<storage, read_write> wgOut: array<PanelWGReduce>;

var<workgroup> smemForceSide: array<vec4<f32>, 64>;
var<workgroup> smemTorqueMx: array<vec4<f32>, 64>;

@compute @workgroup_size(64)
fn clearTriCp(@builtin(global_invocation_id) gid: vec3<u32>) {
  let totalTris = u32(u.portMisc.w + 0.5);
  if (gid.x < totalTris) {
    triCp[gid.x] = 0.0;
  }
}

@compute @workgroup_size(64)
fn computeForces(
  @builtin(global_invocation_id) gid: vec3<u32>,
  @builtin(local_invocation_id) lid: vec3<u32>,
  @builtin(workgroup_id) wid: vec3<u32>,
) {
  let activeN = u32(u.counts.x + 0.5);
  let i = gid.x;

  var fVec = vec3<f32>(0.0);
  var tVec = vec3<f32>(0.0);
  var sideAcc: f32 = 0.0;
  var mXAcc: f32 = 0.0;

  if (i < activeN) {
    let pan = panels[i];
    let n = pan.norm_pad.xyz;
    let cen = pan.cen_pad.xyz;
    let vRel = pan.vRel_pad.xyz;
    let area = pan.v0_area.w;
    let phiI = phiX[i];

    let refVec = select(vec3<f32>(1.0, 0.0, 0.0), vec3<f32>(0.0, 0.0, 1.0), abs(n.z) < 0.85);
    let e1 = normalize(cross(refVec, n));
    let e2 = cross(n, e1);

    let vInf = -vRel;
    let vInfT = vInf - dot(vInf, n) * n;

    var m00: f32 = 1e-6;
    var m01: f32 = 0.0;
    var m11: f32 = 1e-6;
    var r0: f32 = 0.0;
    var r1: f32 = 0.0;

    let nbArr = array<i32, 8>(
      pan.nb0.x, pan.nb0.y, pan.nb0.z, pan.nb0.w,
      pan.nb1.x, pan.nb1.y, pan.nb1.z, pan.nb1.w,
    );
    let nbWeights = array<f32, 8>(1.0, 1.0, 1.0, 0.25, 0.25, 0.25, 0.25, 0.25);

    for (var k: u32 = 0u; k < 8u; k = k + 1u) {
      let nb = nbArr[k];
      if (nb >= 0 && u32(nb) != i) {
        let dPos = panels[u32(nb)].cen_pad.xyz - cen;
        let du = dot(dPos, e1);
        let dv = dot(dPos, e2);
        let dPhi = phiX[u32(nb)] - phiI;
        let w = nbWeights[k] / (du * du + dv * dv + 1e-6);
        m00 = m00 + w * du * du;
        m01 = m01 + w * du * dv;
        m11 = m11 + w * dv * dv;
        r0 = r0 + w * du * dPhi;
        r1 = r1 + w * dv * dPhi;
      }
    }

    let det = m00 * m11 - m01 * m01;
    var gu: f32 = 0.0;
    var gv: f32 = 0.0;
    if (det > 1e-10) {
      gu = (m11 * r0 - m01 * r1) / det;
      gv = (-m01 * r0 + m00 * r1) / det;
    }

    let vTot = vInfT + gu * e1 + gv * e2;
    let vInfSq = min(dot(vRel, vRel), 900.0);
    let vTotSq = dot(vTot, vTot);
    var cpRaw: f32 = 0.0;
    if (vInfSq > 1e-6 && vTotSq == vTotSq) {
      cpRaw = 1.0 - vTotSq / vInfSq;
    }
    let cpClamped = clamp(cpRaw, -2.6, 1.0);
    let rho = u.cgRho.w;
    let pDyn = 0.5 * rho * vInfSq * cpClamped;

    let qRef = u.fwdQRef.w;
    let meshTri = u32(pan.v2_meshTri.w + 0.5);
    if (qRef > 1e-4) {
      triCp[meshTri] = clamp(pDyn / qRef, -2.5, 1.0);
    } else {
      triCp[meshTri] = 0.0;
    }

    fVec = (-pDyn * area) * n;
    tVec = cross(cen - u.cgRho.xyz, fVec);

    let sideF = dot(fVec, u.portMisc.xyz);
    let localX = dot(cen - u.originWake.xyz, u.fwdQRef.xyz);
    sideAcc = sideF;
    mXAcc = sideF * localX;
  }

  let l = lid.x;
  smemForceSide[l] = vec4<f32>(fVec, sideAcc);
  smemTorqueMx[l] = vec4<f32>(tVec, mXAcc);
  workgroupBarrier();

  for (var stride: u32 = 32u; stride > 0u; stride = stride >> 1u) {
    if (l < stride) {
      smemForceSide[l] = smemForceSide[l] + smemForceSide[l + stride];
      smemTorqueMx[l] = smemTorqueMx[l] + smemTorqueMx[l + stride];
    }
    workgroupBarrier();
  }

  if (l == 0u) {
    wgOut[wid.x].force_side = smemForceSide[0];
    wgOut[wid.x].torque_mX = smemTorqueMx[0];
  }
}
`;

const MAX_PANELS = 1600;
const MAX_KUTTA = 128;
const MAX_WG = Math.ceil(MAX_PANELS / 64);
const PANEL_FLOATS = 32; // 8 vec4 (128 bytes)
const KUTTA_FLOATS = 16; // 4 vec4 (64 bytes)
const UNIFORM_FLOATS = 20; // 5 vec4 (80 bytes)
const INV_4PI = 1 / (4 * Math.PI);

/**
 * WebGPU 3D Morino Source-Doublet Panel Method + GPU BiCGSTAB + Zero-Copy Cp buffer.
 * Offloads the O(N^2) matrix assembly, wake folding, BiCGSTAB solve, and Bernoulli force
 * integration to GPU compute shaders (~0.6-1.5 ms for ~1000 submerged panels).
 */
export class PanelHydroGPU {
  public readonly triCpBuffer: GPUBuffer;

  private device: GPUDevice;
  private uniformBuffer: GPUBuffer;
  private uniformData = new Float32Array(UNIFORM_FLOATS);

  private panelsBuffer: GPUBuffer;
  private kuttaBuffer: GPUBuffer;
  private matABuffer: GPUBuffer;
  private matBSigmaBuffer: GPUBuffer;
  /** Packs all 9 BiCGSTAB vectors (phiX, rhs, invDiag, r, rHat, p, v, s, t) into 1 buffer (6 storage buffers total!) */
  private workVecsBuffer: GPUBuffer;
  private scalarsBuffer: GPUBuffer;

  private wgOutBuffer: GPUBuffer;
  private wgReadbackBuffer: GPUBuffer;
  private phiReadbackBuffer: GPUBuffer;

  private bg0: GPUBindGroup;
  private bgForce: GPUBindGroup;

  private pAssemble: GPUComputePipeline;
  private pFinalizeRows: GPUComputePipeline;
  private pBicgInit: GPUComputePipeline;
  private pBicgInitScalars: GPUComputePipeline;
  private pBicgUpdateP: GPUComputePipeline;
  private pBicgMatvecV: GPUComputePipeline;
  private pBicgReduceAlpha: GPUComputePipeline;
  private pBicgUpdateS: GPUComputePipeline;
  private pBicgMatvecT: GPUComputePipeline;
  private pBicgReduceOmega: GPUComputePipeline;
  private pBicgStepXR: GPUComputePipeline;
  private pBicgReduceRho: GPUComputePipeline;
  private pClearCp: GPUComputePipeline;
  private pComputeForces: GPUComputePipeline;

  private panelUploadF32 = new Float32Array(MAX_PANELS * PANEL_FLOATS);
  private panelUploadI32 = new Int32Array(this.panelUploadF32.buffer);
  private kuttaUploadF32 = new Float32Array(MAX_KUTTA * KUTTA_FLOATS);
  private kuttaUploadU32 = new Uint32Array(this.kuttaUploadF32.buffer);

  private prevPhiByMeshTri = new Float32Array(0);
  private phiSeedScratch = new Float32Array(MAX_PANELS);
  private maxMeshTris = 4096;
  private solveQueue: Promise<unknown> = Promise.resolve();

  constructor(device: GPUDevice) {
    this.device = device;

    const mainMod = device.createShaderModule({ label: 'PanelHydro BEM Shaders', code: panelWgsl });
    const forceMod = device.createShaderModule({ label: 'PanelHydro Force Shader', code: PANEL_FORCE_WGSL });
    for (const [name, mod] of [
      ['panelHydro.wgsl', mainMod],
      ['PANEL_FORCE_WGSL', forceMod],
    ] as const) {
      void mod.getCompilationInfo().then((info) => {
        for (const m of info.messages) {
          if (m.type === 'error') {
            console.error(`[WGSL ${name}:${m.lineNum}:${m.linePos}] ${m.message}`);
          }
        }
      });
    }

    const mkBuf = (label: string, size: number, usage: GPUBufferUsageFlags) =>
      device.createBuffer({ label, size, usage });

    this.uniformBuffer = mkBuf('Panel Uniforms', UNIFORM_FLOATS * 4, GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST);
    this.panelsBuffer = mkBuf('Panel Active', MAX_PANELS * PANEL_FLOATS * 4, GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST);
    this.kuttaBuffer = mkBuf('Panel Kutta', MAX_KUTTA * KUTTA_FLOATS * 4, GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST);
    this.matABuffer = mkBuf('Panel MatA', MAX_PANELS * MAX_PANELS * 4, GPUBufferUsage.STORAGE);
    this.matBSigmaBuffer = mkBuf('Panel MatBSigma', MAX_PANELS * MAX_PANELS * 4, GPUBufferUsage.STORAGE);
    this.workVecsBuffer = mkBuf(
      'Panel WorkVecs (9xN)',
      9 * MAX_PANELS * 4,
      GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST | GPUBufferUsage.COPY_SRC,
    );
    this.scalarsBuffer = mkBuf('Panel BiCG Scalars', 32, GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST);

    this.triCpBuffer = mkBuf('Panel triCp', this.maxMeshTris * 4, GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST);
    this.wgOutBuffer = mkBuf('Panel WG Out', MAX_WG * 8 * 4, GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC);
    this.wgReadbackBuffer = mkBuf('Panel WG Readback', MAX_WG * 8 * 4, GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST);
    this.phiReadbackBuffer = mkBuf('Panel phi Readback', MAX_PANELS * 4, GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST);

    const layout0 = device.createBindGroupLayout({
      label: 'Panel BG0 Layout',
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
    const forceLayout = device.createBindGroupLayout({
      label: 'Panel Force Layout',
      entries: [
        { binding: 0, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'uniform' } },
        { binding: 1, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'read-only-storage' } },
        { binding: 2, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'read-only-storage' } },
        { binding: 3, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'storage' } },
        { binding: 4, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'storage' } },
      ],
    });

    this.bg0 = device.createBindGroup({
      layout: layout0,
      entries: [
        { binding: 0, resource: { buffer: this.uniformBuffer } },
        { binding: 1, resource: { buffer: this.panelsBuffer } },
        { binding: 2, resource: { buffer: this.kuttaBuffer } },
        { binding: 3, resource: { buffer: this.matABuffer } },
        { binding: 4, resource: { buffer: this.matBSigmaBuffer } },
        { binding: 5, resource: { buffer: this.workVecsBuffer } },
        { binding: 6, resource: { buffer: this.scalarsBuffer } },
      ],
    });
    this.bgForce = device.createBindGroup({
      layout: forceLayout,
      entries: [
        { binding: 0, resource: { buffer: this.uniformBuffer } },
        { binding: 1, resource: { buffer: this.panelsBuffer } },
        { binding: 2, resource: { buffer: this.workVecsBuffer } },
        { binding: 3, resource: { buffer: this.triCpBuffer } },
        { binding: 4, resource: { buffer: this.wgOutBuffer } },
      ],
    });

    const pLayout0 = device.createPipelineLayout({ bindGroupLayouts: [layout0] });
    const pLayoutF = device.createPipelineLayout({ bindGroupLayouts: [forceLayout] });

    const mkPipe = (mod: GPUShaderModule, entryPoint: string, layout: GPUPipelineLayout) =>
      device.createComputePipeline({ label: `Panel:${entryPoint}`, layout, compute: { module: mod, entryPoint } });

    this.pAssemble = mkPipe(mainMod, 'assembleMatrix', pLayout0);
    this.pFinalizeRows = mkPipe(mainMod, 'finalizeRows', pLayout0);
    this.pBicgInit = mkPipe(mainMod, 'bicgInit', pLayout0);
    this.pBicgInitScalars = mkPipe(mainMod, 'bicgInitScalars', pLayout0);
    this.pBicgUpdateP = mkPipe(mainMod, 'bicgUpdateP', pLayout0);
    this.pBicgMatvecV = mkPipe(mainMod, 'bicgMatvecV', pLayout0);
    this.pBicgReduceAlpha = mkPipe(mainMod, 'bicgReduceAlpha', pLayout0);
    this.pBicgUpdateS = mkPipe(mainMod, 'bicgUpdateS', pLayout0);
    this.pBicgMatvecT = mkPipe(mainMod, 'bicgMatvecT', pLayout0);
    this.pBicgReduceOmega = mkPipe(mainMod, 'bicgReduceOmega', pLayout0);
    this.pBicgStepXR = mkPipe(mainMod, 'bicgStepXR', pLayout0);
    this.pBicgReduceRho = mkPipe(mainMod, 'bicgReduceRho', pLayout0);
    this.pClearCp = mkPipe(forceMod, 'clearTriCp', pLayoutF);
    this.pComputeForces = mkPipe(forceMod, 'computeForces', pLayoutF);
  }

  public reset(): void {
    this.prevPhiByMeshTri.fill(0);
    this.device.queue.writeBuffer(this.triCpBuffer, 0, new Float32Array(this.maxMeshTris));
  }

  public uploadCpuCp(triCp: Float32Array): void {
    const count = Math.min(this.maxMeshTris, triCp.length);
    this.device.queue.writeBuffer(this.triCpBuffer, 0, triCp.subarray(0, count) as Float32Array<ArrayBuffer>);
  }

  public solve(
    mesh: HullMesh,
    state: RigidBodyState,
    massProps: MassProperties,
    config: PanelHydroConfig = defaultPanelHydroConfig(true),
    vesselLength = 16.0,
  ): Promise<PanelHydroResult> {
    const run = async (): Promise<PanelHydroResult> => {
      const triCount = mesh.triangleCount;
      if (this.prevPhiByMeshTri.length !== triCount) {
        this.prevPhiByMeshTri = new Float32Array(triCount);
      }

      const hullOrigin = getHullOriginWorld(state, massProps);
      const speedCg = Math.hypot(state.velCG.x, state.velCG.y, state.velCG.z);
      const omegaMag = Math.hypot(state.omega.x, state.omega.y, state.omega.z);
      const refSpeed = Math.max(speedCg, omegaMag * vesselLength * 0.25);

      if (refSpeed < 0.04) {
        return {
          forceWorld: vec3(0, 0, 0),
          torqueWorld: vec3(0, 0, 0),
          potentialForceWorld: vec3(0, 0, 0),
          separationForceWorld: vec3(0, 0, 0),
          clrLocalX: Number.NaN,
          activePanelCount: 0,
          kuttaEdges: [],
          triCp: new Float32Array(0),
        };
      }

      // 1. Lightweight CPU active-panel filtering & sharp-edge classification (~0.15 ms)
      const vertCount = mesh.positions.length / 3;
      const worldVerts: Vec3[] = new Array(vertCount);
      for (let i = 0; i < vertCount; i++) {
        const loc = vec3(mesh.positions[i * 3], mesh.positions[i * 3 + 1], mesh.positions[i * 3 + 2]);
        worldVerts[i] = v3Add(hullOrigin, quatRotateVec3(state.quat, loc));
      }

      const waterZ = config.waterLevelZ;
      const triToActive = new Int32Array(triCount);
      triToActive.fill(-1);

      const activeMeshTris: number[] = [];
      const activeNormals: Vec3[] = [];
      const activeAreas: number[] = [];

      let activeN = 0;
      for (let t = 0; t < triCount && activeN < MAX_PANELS; t++) {
        const i0 = mesh.indices[t * 3];
        const i1 = mesh.indices[t * 3 + 1];
        const i2 = mesh.indices[t * 3 + 2];
        let v0 = worldVerts[i0];
        let v1 = worldVerts[i1];
        let v2 = worldVerts[i2];

        if (config.freeSurfaceMirror) {
          const czRaw = (v0.z + v1.z + v2.z) / 3;
          if (czRaw >= waterZ - 1e-4) continue;
          if (v0.z > waterZ) v0 = vec3(v0.x, v0.y, waterZ);
          if (v1.z > waterZ) v1 = vec3(v1.x, v1.y, waterZ);
          if (v2.z > waterZ) v2 = vec3(v2.x, v2.y, waterZ);
        }

        const cross = v3Cross(v3Sub(v1, v0), v3Sub(v2, v0));
        const area2 = v3Len(cross);
        if (area2 < 1e-8) continue;

        const area = 0.5 * area2;
        const n = vec3(cross.x / area2, cross.y / area2, cross.z / area2);
        const cen = vec3((v0.x + v1.x + v2.x) / 3, (v0.y + v1.y + v2.y) / 3, (v0.z + v1.z + v2.z) / 3);
        const r = v3Sub(cen, state.posCG);
        const vRel = v3Add(state.velCG, v3Cross(state.omega, r));
        const sigma = v3Dot(vRel, n);

        const o = activeN * PANEL_FLOATS;
        this.panelUploadF32[o + 0] = v0.x; this.panelUploadF32[o + 1] = v0.y; this.panelUploadF32[o + 2] = v0.z; this.panelUploadF32[o + 3] = area;
        this.panelUploadF32[o + 4] = v1.x; this.panelUploadF32[o + 5] = v1.y; this.panelUploadF32[o + 6] = v1.z; this.panelUploadF32[o + 7] = sigma;
        this.panelUploadF32[o + 8] = v2.x; this.panelUploadF32[o + 9] = v2.y; this.panelUploadF32[o + 10] = v2.z; this.panelUploadF32[o + 11] = t;
        this.panelUploadF32[o + 12] = cen.x; this.panelUploadF32[o + 13] = cen.y; this.panelUploadF32[o + 14] = cen.z; this.panelUploadF32[o + 15] = 0;
        this.panelUploadF32[o + 16] = n.x; this.panelUploadF32[o + 17] = n.y; this.panelUploadF32[o + 18] = n.z; this.panelUploadF32[o + 19] = 0;
        this.panelUploadF32[o + 20] = vRel.x; this.panelUploadF32[o + 21] = vRel.y; this.panelUploadF32[o + 22] = vRel.z; this.panelUploadF32[o + 23] = 0;

        this.phiSeedScratch[activeN] = this.prevPhiByMeshTri[t];
        triToActive[t] = activeN;
        activeMeshTris.push(t);
        activeNormals.push(n);
        activeAreas.push(area);
        activeN++;
      }

      if (activeN === 0) {
        return {
          forceWorld: vec3(0, 0, 0),
          torqueWorld: vec3(0, 0, 0),
          potentialForceWorld: vec3(0, 0, 0),
          separationForceWorld: vec3(0, 0, 0),
          clrLocalX: Number.NaN,
          activePanelCount: 0,
          kuttaEdges: [],
          triCp: new Float32Array(0),
        };
      }

      // Pack 1-ring (slots 0..2) and up to 5 2-ring smooth neighbors (slots 3..7) per active panel
      for (let i = 0; i < activeN; i++) {
        const mTri = activeMeshTris[i];
        const o = i * PANEL_FLOATS;
        let ring2Slot = 3;
        for (let k = 0; k < 8; k++) this.panelUploadI32[o + 24 + k] = -1;

        for (let s = 0; s < 3; s++) {
          const nbMesh = mesh.smoothNeighbors[mTri * 3 + s];
          const nbAct = nbMesh >= 0 ? triToActive[nbMesh] : -1;
          this.panelUploadI32[o + 24 + s] = nbAct;
          if (nbAct >= 0) {
            for (let s2 = 0; s2 < 3 && ring2Slot < 8; s2++) {
              const nb2Mesh = mesh.smoothNeighbors[nbMesh * 3 + s2];
              if (nb2Mesh >= 0 && nb2Mesh !== mTri) {
                const nb2Act = triToActive[nb2Mesh];
                if (nb2Act >= 0 && nb2Act !== i) {
                  this.panelUploadI32[o + 24 + ring2Slot] = nb2Act;
                  ring2Slot++;
                }
              }
            }
          }
        }
      }

      // Detect Kutta trailing edges & evaluate sharp-edge cross-flow separation (timber bar keel / chines)
      const fwdWorld = quatRotateVec3(state.quat, vec3(1, 0, 0));
      const portWorld = quatRotateVec3(state.quat, vec3(0, 1, 0));
      const flowDir =
        speedCg > 0.1
          ? v3Normalize(vec3(-state.velCG.x, -state.velCG.y, -state.velCG.z))
          : v3Normalize(vec3(-fwdWorld.x, -fwdWorld.y, -fwdWorld.z));

      const kuttaEdges: KuttaWakeEdge[] = [];
      let sepFx = 0, sepFy = 0, sepFz = 0;
      let sepTx = 0, sepTy = 0, sepTz = 0;

      for (const edge of mesh.edges) {
        if (!edge.isSharp) continue;
        const pL = triToActive[edge.triL];
        const pR = triToActive[edge.triR];
        if (pL < 0 || pR < 0) continue;

        let eA = worldVerts[edge.vA];
        let eB = worldVerts[edge.vB];
        if (config.freeSurfaceMirror) {
          if (eA.z > waterZ && eB.z > waterZ) continue;
          if (eA.z > waterZ) eA = vec3(eA.x, eA.y, waterZ);
          if (eB.z > waterZ) eB = vec3(eB.x, eB.y, waterZ);
        }

        const edgeVec = v3Sub(eB, eA);
        const edgeLen = v3Len(edgeVec);
        if (edgeLen < 1e-4) continue;
        const edgeTan = vec3(edgeVec.x / edgeLen, edgeVec.y / edgeLen, edgeVec.z / edgeLen);

        const nL = activeNormals[pL];
        const nR = activeNormals[pR];
        const avgN = v3Normalize(v3Add(nL, nR));
        const mid = vec3(0.5 * (eA.x + eB.x), 0.5 * (eA.y + eB.y), 0.5 * (eA.z + eB.z));
        const rMid = v3Sub(mid, state.posCG);
        const vLocalBody = v3Add(state.velCG, v3Cross(state.omega, rMid));
        const vLocalFlow = vec3(-vLocalBody.x, -vLocalBody.y, -vLocalBody.z);
        const vFlowMag = v3Len(vLocalFlow);
        const localFlowDir = vFlowMag > 0.05 ? v3Scale(vLocalFlow, 1 / vFlowMag) : flowDir;

        const isVerticalish = Math.abs(edgeTan.z) > 0.55;
        const opposesLaterally = v3Dot(nL, nR) < -0.15;
        const facesDownstream = v3Dot(avgN, localFlowDir) > 0.15;

        if (isVerticalish && opposesLaterally && facesDownstream && kuttaEdges.length < MAX_KUTTA) {
          let useL = pL;
          let useR = pR;
          let wNormal = v3Normalize(v3Sub(nL, nR));
          if (v3Dot(wNormal, portWorld) < 0) {
            useL = pR;
            useR = pL;
            wNormal = vec3(-wNormal.x, -wNormal.y, -wNormal.z);
          }

          let pA = eA;
          let pB = eB;
          const wakeDir = v3Normalize(vec3(localFlowDir.x, localFlowDir.y, 0));
          const testN = v3Cross(v3Sub(pB, pA), wakeDir);
          if (v3Dot(testN, wNormal) < 0) {
            pA = eB;
            pB = eA;
          }

          const kIdx = kuttaEdges.length;
          const ko = kIdx * KUTTA_FLOATS;
          const core = 0.08 * edgeLen + 0.035;
          this.kuttaUploadF32[ko + 0] = pA.x; this.kuttaUploadF32[ko + 1] = pA.y; this.kuttaUploadF32[ko + 2] = pA.z; this.kuttaUploadF32[ko + 3] = core;
          this.kuttaUploadF32[ko + 4] = pB.x; this.kuttaUploadF32[ko + 5] = pB.y; this.kuttaUploadF32[ko + 6] = pB.z; this.kuttaUploadF32[ko + 7] = 0;
          this.kuttaUploadF32[ko + 8] = wakeDir.x; this.kuttaUploadF32[ko + 9] = wakeDir.y; this.kuttaUploadF32[ko + 10] = wakeDir.z; this.kuttaUploadF32[ko + 11] = 0;
          this.kuttaUploadU32[ko + 12] = useL; this.kuttaUploadU32[ko + 13] = useR; this.kuttaUploadU32[ko + 14] = 0; this.kuttaUploadU32[ko + 15] = 0;

          kuttaEdges.push({ pA, pB, panelL: useL, panelR: useR, wakeNormal: wNormal, wakeDir, gamma: 0 });
        } else if (config.enableSharpEdgeSeparation && vFlowMag > 0.05 && v3Dot(avgN, localFlowDir) > -0.45) {
          const crossDir = v3Normalize(v3Cross(edgeTan, avgN));
          const vCross = v3Dot(vLocalBody, crossDir);
          const hEff = (1.35 * Math.sqrt(activeAreas[pL] * activeAreas[pR])) / edgeLen;
          const sepArea = edgeLen * Math.min(hEff, 0.85);
          const aftFace = Math.max(0, v3Dot(avgN, localFlowDir));
          const edgeCd = config.sharpEdgeCd * (1.0 - 0.82 * aftFace * aftFace);
          const sharpness = Math.sin(0.5 * edge.dihedralRad);
          const fSepMag = -0.5 * SEAWATER_DENSITY * edgeCd * sharpness * Math.abs(vCross) * vCross * sepArea;

          const dfx = fSepMag * crossDir.x;
          const dfy = fSepMag * crossDir.y;
          const dfz = fSepMag * crossDir.z;
          sepFx += dfx; sepFy += dfy; sepFz += dfz;
          sepTx += rMid.y * dfz - rMid.z * dfy;
          sepTy += rMid.z * dfx - rMid.x * dfz;
          sepTz += rMid.x * dfy - rMid.y * dfx;
        }
      }

      // 2. Upload uniforms, active panels, Kutta edges, and warm-start phiX to GPU
      const wakeLen = Math.max(8.0, vesselLength * config.wakeLengthFactor);
      const qRef = 0.5 * SEAWATER_DENSITY * refSpeed * refSpeed;
      const u = this.uniformData;
      u[0] = activeN; u[1] = kuttaEdges.length; u[2] = config.freeSurfaceMirror ? 1.0 : 0.0; u[3] = waterZ;
      u[4] = state.posCG.x; u[5] = state.posCG.y; u[6] = state.posCG.z; u[7] = SEAWATER_DENSITY;
      u[8] = hullOrigin.x; u[9] = hullOrigin.y; u[10] = hullOrigin.z; u[11] = wakeLen;
      u[12] = fwdWorld.x; u[13] = fwdWorld.y; u[14] = fwdWorld.z; u[15] = qRef;
      u[16] = portWorld.x; u[17] = portWorld.y; u[18] = portWorld.z; u[19] = Math.min(this.maxMeshTris, triCount);

      this.device.queue.writeBuffer(this.uniformBuffer, 0, u);
      this.device.queue.writeBuffer(this.panelsBuffer, 0, this.panelUploadF32.subarray(0, activeN * PANEL_FLOATS));
      if (kuttaEdges.length > 0) {
        this.device.queue.writeBuffer(this.kuttaBuffer, 0, this.kuttaUploadF32.subarray(0, kuttaEdges.length * KUTTA_FLOATS));
      }
      this.device.queue.writeBuffer(this.workVecsBuffer, 0, this.phiSeedScratch.subarray(0, activeN));

      // 3. Encode full GPU BEM assembly + GPU BiCGSTAB + Force/Cp reduction in ONE command encoder!
      const enc = this.device.createCommandEncoder({ label: 'PanelHydro 3D BEM' });
      const pass = enc.beginComputePass();

      const wg1D = Math.ceil(activeN / 64);
      const wg2D = Math.ceil(activeN / 8);

      // Assemble N x N matrix & RHS
      pass.setBindGroup(0, this.bg0);
      pass.setPipeline(this.pAssemble);
      pass.dispatchWorkgroups(wg2D, wg2D);

      pass.setPipeline(this.pFinalizeRows);
      pass.dispatchWorkgroups(wg1D);

      // GPU-side Preconditioned BiCGSTAB (zero CPU syncs!)
      pass.setPipeline(this.pBicgInit);
      pass.dispatchWorkgroups(wg1D);
      pass.setPipeline(this.pBicgInitScalars);
      pass.dispatchWorkgroups(1);

      const gpuIters = Math.min(18, Math.max(8, config.solverIterations));
      for (let it = 0; it < gpuIters; it++) {
        pass.setPipeline(this.pBicgUpdateP);
        pass.dispatchWorkgroups(wg1D);
        pass.setPipeline(this.pBicgMatvecV);
        pass.dispatchWorkgroups(wg1D);
        pass.setPipeline(this.pBicgReduceAlpha);
        pass.dispatchWorkgroups(1);
        pass.setPipeline(this.pBicgUpdateS);
        pass.dispatchWorkgroups(wg1D);
        pass.setPipeline(this.pBicgMatvecT);
        pass.dispatchWorkgroups(wg1D);
        pass.setPipeline(this.pBicgReduceOmega);
        pass.dispatchWorkgroups(1);
        pass.setPipeline(this.pBicgStepXR);
        pass.dispatchWorkgroups(wg1D);
        pass.setPipeline(this.pBicgReduceRho);
        pass.dispatchWorkgroups(1);
      }

      // Compute Bernoulli Cp (zero-copy into triCpBuffer) & reduce forces/torques
      pass.setBindGroup(0, this.bgForce);
      pass.setPipeline(this.pClearCp);
      pass.dispatchWorkgroups(Math.ceil(Math.min(this.maxMeshTris, triCount) / 64));
      pass.setPipeline(this.pComputeForces);
      pass.dispatchWorkgroups(wg1D);

      pass.end();

      const wgBytes = wg1D * 8 * 4;
      const phiBytes = activeN * 4;
      enc.copyBufferToBuffer(this.wgOutBuffer, 0, this.wgReadbackBuffer, 0, wgBytes);
      enc.copyBufferToBuffer(this.workVecsBuffer, 0, this.phiReadbackBuffer, 0, phiBytes);
      this.device.queue.submit([enc.finish()]);

      // Map both tiny readback buffers in parallel
      await Promise.all([
        this.wgReadbackBuffer.mapAsync(GPUMapMode.READ, 0, wgBytes),
        this.phiReadbackBuffer.mapAsync(GPUMapMode.READ, 0, phiBytes),
      ]);

      const wgView = new Float32Array(this.wgReadbackBuffer.getMappedRange(0, wgBytes));
      const phiView = new Float32Array(this.phiReadbackBuffer.getMappedRange(0, phiBytes));

      let potFx = 0, potFy = 0, potFz = 0, sideForceAcc = 0;
      let potTx = 0, potTy = 0, potTz = 0, sideMomentXAcc = 0;
      for (let w = 0; w < wg1D; w++) {
        const o = w * 8;
        potFx += wgView[o + 0];
        potFy += wgView[o + 1];
        potFz += wgView[o + 2];
        sideForceAcc += wgView[o + 3];
        potTx += wgView[o + 4];
        potTy += wgView[o + 5];
        potTz += wgView[o + 6];
        sideMomentXAcc += wgView[o + 7];
      }

      // Cache warm-start potentials and extract Kutta wake circulations (with NaN/explosion guard)
      let potValid =
        Number.isFinite(potFx) && Number.isFinite(potFy) && Number.isFinite(potFz) &&
        Number.isFinite(potTx) && Number.isFinite(potTy) && Number.isFinite(potTz);
      this.prevPhiByMeshTri.fill(0);
      for (let i = 0; i < activeN; i++) {
        const pv = phiView[i];
        if (Number.isFinite(pv) && Math.abs(pv) < 1e4) {
          this.prevPhiByMeshTri[activeMeshTris[i]] = pv;
        } else {
          potValid = false;
        }
      }
      if (!potValid) {
        this.prevPhiByMeshTri.fill(0);
        potFx = 0; potFy = 0; potFz = 0; sideForceAcc = 0;
        potTx = 0; potTy = 0; potTz = 0; sideMomentXAcc = 0;
      }
      for (const ke of kuttaEdges) {
        const gRaw = potValid ? phiView[ke.panelL] - phiView[ke.panelR] : 0;
        ke.gamma = Number.isFinite(gRaw) ? Math.max(-200, Math.min(200, gRaw)) : 0;
      }

      this.wgReadbackBuffer.unmap();
      this.phiReadbackBuffer.unmap();

      // Exact d'Alembert / Trefftz-plane potential-flow longitudinal drag (matches CPU reference identically)
      if (speedCg > 0.1) {
        let inducedDrag = 0;
        for (const ke of kuttaEdges) {
          const edgeLen = v3Len(v3Sub(ke.pB, ke.pA));
          const mid = vec3(0.5 * (ke.pA.x + ke.pB.x), 0.5 * (ke.pA.y + ke.pB.y), 0.5 * (ke.pA.z + ke.pB.z));
          let wInd = 0;
          for (const other of kuttaEdges) {
            const rA = v3Sub(mid, other.pA);
            const rB = v3Sub(mid, other.pB);
            const crossA = v3Cross(other.wakeDir, rA);
            const crossB = v3Cross(other.wakeDir, rB);
            const core = 0.08 * edgeLen + 0.03;
            const dA2 = v3Dot(crossA, crossA) + core * core;
            const dB2 = v3Dot(crossB, crossB) + core * core;
            const vIndA = v3Scale(crossA, (other.gamma * INV_4PI) / dA2);
            const vIndB = v3Scale(crossB, (-other.gamma * INV_4PI) / dB2);
            wInd += v3Dot(v3Add(vIndA, vIndB), ke.wakeNormal);
          }
          inducedDrag += 0.5 * SEAWATER_DENSITY * Math.abs(ke.gamma * wInd) * edgeLen;
        }
        const currentDrag = potFx * flowDir.x + potFy * flowDir.y + potFz * flowDir.z;
        const corrD = inducedDrag - currentDrag;
        potFx += flowDir.x * corrD;
        potFy += flowDir.y * corrD;
        potFz += flowDir.z * corrD;
      }

      const sepSide = sepFx * portWorld.x + sepFy * portWorld.y + sepFz * portWorld.z;
      const totalSide = sideForceAcc + sepSide;
      const clrLocalX = Math.abs(totalSide) > 50 ? sideMomentXAcc / totalSide : Number.NaN;

      return {
        forceWorld: vec3(potFx + sepFx, potFy + sepFy, potFz + sepFz),
        torqueWorld: vec3(potTx + sepTx, potTy + sepTy, potTz + sepTz),
        potentialForceWorld: vec3(potFx, potFy, potFz),
        separationForceWorld: vec3(sepFx, sepFy, sepFz),
        clrLocalX,
        activePanelCount: activeN,
        kuttaEdges,
        triCp: new Float32Array(0),
      };
    };

    const next = this.solveQueue.then(run, run);
    this.solveQueue = next.catch(() => {});
    return next;
  }
}
