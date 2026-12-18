import {
  BuiltSailMesh,
  SailTrimState,
  VesselSailPlan,
} from '../geometry/sailplan';
import { quatConjugate, quatRotateVec3 } from '../math/quat';
import { vec3 } from '../math/vec3';
import { GRAVITY, RigidBodyState } from './rigidBody';
import {
  FlattenedSparTrackNode,
  SailClothConfig,
  SailClothStepResult,
  buildClothGridNeighbors,
  computePinTargets,
  defaultSailClothConfig,
  distributeAeroForcesToCloth,
  flattenSparTracks,
  updateDynamicRiggingCables,
} from './sailClothCpu';
import clothWgsl from './sailCloth.wgsl?raw';

const MAX_VERTS = 1280;
const MAX_PACKED_VEC4 = 16384; // Fits CST + Dist + LRA + Cables + Tracks + Caps + GridNb cleanly!
const UNIFORM_FLOATS = 44; // 11 vec4 (176 bytes)

/**
 * WebGPU Substepped XPBD Sail Cloth Solver (`sailCloth.wgsl`).
 * Executes all 10 substeps (predict + 8-color CST membrane + 4-color boltrope/batten + rigging cables +
 * capsule collisions + zero-atomic normals) inside a single command encoder with exact CPU parity.
 */
export class SailClothGPU {
  private device: GPUDevice;
  private uniformBuffer: GPUBuffer;
  private uniformF32 = new Float32Array(UNIFORM_FLOATS);
  private uniformU32 = new Uint32Array(this.uniformF32.buffer);

  private vertsPosBuffer: GPUBuffer;
  private vertsPrevBuffer: GPUBuffer;
  private vertsVelBuffer: GPUBuffer;
  private vertsExtBuffer: GPUBuffer;
  private pinTargetsBuffer: GPUBuffer;
  private packedDataBuffer: GPUBuffer;
  private vertsNormalBuffer: GPUBuffer;

  private posReadbackBuffer: GPUBuffer;
  private velReadbackBuffer: GPUBuffer;
  private normReadbackBuffer: GPUBuffer;

  private bg0: GPUBindGroup;

  private pInitPins: GPUComputePipeline;
  private pPredict: GPUComputePipeline;
  private pCst: GPUComputePipeline[];
  private pDist: GPUComputePipeline[];
  private pRigging: GPUComputePipeline;
  private pCollideVel: GPUComputePipeline;
  private pFinalizePins: GPUComputePipeline;
  private pComputeNormals: GPUComputePipeline;

  private vertCount = 0;
  private cstOffset = 0;
  private distOffset = 0;
  private cableOffset = 0;
  private trackOffset = 0;
  private capsuleOffset = 0;
  private nbOffset = 0;
  private cstColorOffsets = new Uint32Array(9);
  private distColorOffsets = new Uint32Array(7);
  private cableCount = 0;
  private trackCount = 0;
  private capsuleCount = 0;

  private pinTargetsScratch = new Float32Array(MAX_VERTS * 4);
  private vertsExtScratch = new Float32Array(MAX_VERTS * 4);
  private prevAeroLocal = new Float32Array(MAX_VERTS * 3);
  private initPositions = new Float32Array(0);
  private dynamicCableScratch = new Float32Array(64 * 8);
  private dynamicCapScratch = new Float32Array(32 * 8);
  private prevCableLens = new Float32Array(0);
  private startCableLens = new Float32Array(0);
  private flatTracks: FlattenedSparTrackNode[] = [];

  private stepQueue: Promise<unknown> = Promise.resolve();
  private destroyed = false;

  constructor(device: GPUDevice) {
    this.device = device;
    const mod = device.createShaderModule({ label: 'SailCloth XPBD Shaders', code: clothWgsl });
    void mod.getCompilationInfo().then((info) => {
      for (const m of info.messages) {
        if (m.type === 'error') {
          console.error(`[WGSL sailCloth.wgsl:${m.lineNum}:${m.linePos}] ${m.message}`);
        }
      }
    });

    const mkBuf = (label: string, size: number, usage: GPUBufferUsageFlags) =>
      device.createBuffer({ label, size, usage });

    this.uniformBuffer = mkBuf('Cloth Uniforms', UNIFORM_FLOATS * 4, GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST);
    this.vertsPosBuffer = mkBuf(
      'Cloth Pos',
      MAX_VERTS * 16,
      GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST | GPUBufferUsage.COPY_SRC,
    );
    this.vertsPrevBuffer = mkBuf('Cloth Prev', MAX_VERTS * 16, GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST);
    this.vertsVelBuffer = mkBuf(
      'Cloth Vel',
      MAX_VERTS * 16,
      GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST | GPUBufferUsage.COPY_SRC,
    );
    this.vertsExtBuffer = mkBuf('Cloth ExtAero', MAX_VERTS * 16, GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST);
    this.pinTargetsBuffer = mkBuf('Cloth PinTargets', MAX_VERTS * 16, GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST);
    this.packedDataBuffer = mkBuf(
      'Cloth PackedConstraints',
      MAX_PACKED_VEC4 * 16,
      GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
    );
    this.vertsNormalBuffer = mkBuf(
      'Cloth Normals',
      MAX_VERTS * 16,
      GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST | GPUBufferUsage.COPY_SRC,
    );

    this.posReadbackBuffer = mkBuf('Cloth Pos Readback', MAX_VERTS * 16, GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST);
    this.velReadbackBuffer = mkBuf('Cloth Vel Readback', MAX_VERTS * 16, GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST);
    this.normReadbackBuffer = mkBuf('Cloth Norm Readback', MAX_VERTS * 16, GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST);

    const layout0 = device.createBindGroupLayout({
      label: 'SailCloth Layout',
      entries: [
        { binding: 0, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'uniform' } },
        { binding: 1, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'storage' } },
        { binding: 2, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'storage' } },
        { binding: 3, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'storage' } },
        { binding: 4, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'read-only-storage' } },
        { binding: 5, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'read-only-storage' } },
        { binding: 6, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'read-only-storage' } },
        { binding: 7, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'storage' } },
      ],
    });

    this.bg0 = device.createBindGroup({
      layout: layout0,
      entries: [
        { binding: 0, resource: { buffer: this.uniformBuffer } },
        { binding: 1, resource: { buffer: this.vertsPosBuffer } },
        { binding: 2, resource: { buffer: this.vertsPrevBuffer } },
        { binding: 3, resource: { buffer: this.vertsVelBuffer } },
        { binding: 4, resource: { buffer: this.vertsExtBuffer } },
        { binding: 5, resource: { buffer: this.pinTargetsBuffer } },
        { binding: 6, resource: { buffer: this.packedDataBuffer } },
        { binding: 7, resource: { buffer: this.vertsNormalBuffer } },
      ],
    });

    const pLayout = device.createPipelineLayout({ bindGroupLayouts: [layout0] });
    const mkPipe = (entryPoint: string) =>
      device.createComputePipeline({ label: `Cloth:${entryPoint}`, layout: pLayout, compute: { module: mod, entryPoint } });

    this.pInitPins = mkPipe('initPinnedSteps');
    this.pPredict = mkPipe('predictPass');
    this.pCst = [0, 1, 2, 3, 4, 5, 6, 7].map((c) => mkPipe(`solveCst${c}`));
    this.pDist = [0, 1, 2, 3, 4, 5].map((c) => mkPipe(`solveDist${c}`));
    this.pRigging = mkPipe('solveRiggingAndTracks');
    this.pCollideVel = mkPipe('collideAndUpdateVel');
    this.pFinalizePins = mkPipe('finalizePinsPass');
    this.pComputeNormals = mkPipe('computeNormalsPass');
  }

  public reset(): void {
    this.prevAeroLocal.fill(0);
    this.prevCableLens = new Float32Array(0);
    this.startCableLens = new Float32Array(0);
  }

  public uploadMeshTopology(mesh: BuiltSailMesh): void {
    const topo = mesh.clothTopology;
    if (!topo || topo.vertCount === 0) {
      this.vertCount = 0;
      return;
    }

    const V = Math.min(MAX_VERTS, topo.vertCount);
    this.vertCount = V;
    this.initPositions = new Float32Array(mesh.positions);
    this.prevAeroLocal.fill(0);
    this.pinTargetsScratch.fill(0);

    const posInit = new Float32Array(V * 4);
    const prevInit = new Float32Array(V * 4);
    const velInit = new Float32Array(V * 4);
    const normInit = new Float32Array(V * 4);
    const pinInit = new Float32Array(V * 4);

    for (let i = 0; i < V; i++) {
      const px = mesh.positions[i * 3];
      const py = mesh.positions[i * 3 + 1];
      const pz = mesh.positions[i * 3 + 2];
      posInit[i * 4 + 0] = px; posInit[i * 4 + 1] = py; posInit[i * 4 + 2] = pz; posInit[i * 4 + 3] = topo.invMass[i];
      prevInit[i * 4 + 0] = px; prevInit[i * 4 + 1] = py; prevInit[i * 4 + 2] = pz; prevInit[i * 4 + 3] = topo.vertArea[i];
      velInit[i * 4 + 0] = 0; velInit[i * 4 + 1] = 0; velInit[i * 4 + 2] = 0; velInit[i * 4 + 3] = topo.addedMass[i];
      normInit[i * 4 + 0] = mesh.normals[i * 3];
      normInit[i * 4 + 1] = mesh.normals[i * 3 + 1];
      normInit[i * 4 + 2] = mesh.normals[i * 3 + 2];
      normInit[i * 4 + 3] = 0;
      pinInit[i * 4 + 0] = px; pinInit[i * 4 + 1] = py; pinInit[i * 4 + 2] = pz; pinInit[i * 4 + 3] = topo.isPinned[i];
    }

    // Pack CST + Dist + Cables + SparTracks + Capsules + GridNeighbors into packedDataBuffer
    this.flatTracks = flattenSparTracks(topo);
    const gridNb = buildClothGridNeighbors(topo);

    const cstVec4s = topo.cstTris.length * 3;
    const distVec4s = topo.distConstraints.length * 2;
    const maxCables = Math.min(64, Math.max(1, topo.cables.length));
    const maxCaps = Math.min(32, Math.max(1, topo.capsules.length + 4));
    const trackVec4s = this.flatTracks.length * 2;

    this.cstOffset = 0;
    this.distOffset = this.cstOffset + cstVec4s;
    this.cableOffset = this.distOffset + distVec4s;
    this.trackOffset = this.cableOffset + maxCables * 2;
    this.capsuleOffset = this.trackOffset + trackVec4s;
    this.nbOffset = this.capsuleOffset + maxCaps * 2;

    const totalVec4 = this.nbOffset + V;
    if (totalVec4 > MAX_PACKED_VEC4) {
      console.warn(`[SailClothGPU] Packed constraint buffer exceeded (${totalVec4} > ${MAX_PACKED_VEC4}).`);
    }

    const packed = new Float32Array(Math.min(MAX_PACKED_VEC4, totalVec4) * 4);

    // 1. CST triangles
    for (let k = 0; k < topo.cstTris.length; k++) {
      const tri = topo.cstTris[k];
      const o = (this.cstOffset + k * 3) * 4;
      packed[o + 0] = tri.i0; packed[o + 1] = tri.i1; packed[o + 2] = tri.i2; packed[o + 3] = tri.restArea;
      packed[o + 4] = tri.invDm00; packed[o + 5] = tri.invDm01; packed[o + 6] = tri.invDm10; packed[o + 7] = tri.invDm11;
      packed[o + 8] = tri.stretchCompliance; packed[o + 9] = tri.shearCompliance; packed[o + 10] = 0; packed[o + 11] = 0;
    }
    for (let c = 0; c < 9; c++) this.cstColorOffsets[c] = topo.cstColorOffsets[c] ?? 0;

    // 2. Distance constraints
    for (let k = 0; k < topo.distConstraints.length; k++) {
      const dc = topo.distConstraints[k];
      const o = (this.distOffset + k * 2) * 4;
      packed[o + 0] = dc.i0; packed[o + 1] = dc.i1; packed[o + 2] = dc.restLen; packed[o + 3] = dc.compliance;
      packed[o + 4] = dc.unilateral; packed[o + 5] = 0; packed[o + 6] = 0; packed[o + 7] = 0;
    }
    for (let c = 0; c < 7; c++) this.distColorOffsets[c] = topo.distColorOffsets[c] ?? 0;

    // 3. Cables
    this.cableCount = Math.min(maxCables, topo.cables.length);
    this.prevCableLens = new Float32Array(topo.cables.length);
    this.startCableLens = new Float32Array(topo.cables.length);
    for (let k = 0; k < topo.cables.length; k++) {
      this.prevCableLens[k] = topo.cables[k].restLen;
      this.startCableLens[k] = topo.cables[k].restLen;
    }
    for (let k = 0; k < this.cableCount; k++) {
      const cb = topo.cables[k];
      const o = (this.cableOffset + k * 2) * 4;
      packed[o + 0] = cb.anchor.x; packed[o + 1] = cb.anchor.y; packed[o + 2] = cb.anchor.z; packed[o + 3] = cb.restLen;
      packed[o + 4] = cb.vertIdx; packed[o + 5] = cb.bilateral ? 1 : 0; packed[o + 6] = cb.compliance; packed[o + 7] = cb.restLen;
    }

    // 4. Spar tracks
    this.trackCount = this.flatTracks.length;
    for (let k = 0; k < this.trackCount; k++) {
      const tr = this.flatTracks[k];
      const o = (this.trackOffset + k * 2) * 4;
      packed[o + 0] = tr.vertIdx; packed[o + 1] = tr.startVert; packed[o + 2] = tr.endVert; packed[o + 3] = tr.tFrac;
      packed[o + 4] = tr.looseMaxSag; packed[o + 5] = 0; packed[o + 6] = 0; packed[o + 7] = 0;
    }

    // 5. Capsules
    this.capsuleCount = Math.min(maxCaps, topo.capsules.length);
    for (let k = 0; k < this.capsuleCount; k++) {
      const cp = topo.capsules[k];
      const o = (this.capsuleOffset + k * 2) * 4;
      packed[o + 0] = cp.p0.x; packed[o + 1] = cp.p0.y; packed[o + 2] = cp.p0.z; packed[o + 3] = cp.radius;
      packed[o + 4] = cp.p1.x; packed[o + 5] = cp.p1.y; packed[o + 6] = cp.p1.z; packed[o + 7] = 0;
    }

    // 6. Structured grid neighbors for zero-atomic smooth normals
    for (let i = 0; i < V; i++) {
      const o = (this.nbOffset + i) * 4;
      packed[o + 0] = gridNb[i * 4 + 0];
      packed[o + 1] = gridNb[i * 4 + 1];
      packed[o + 2] = gridNb[i * 4 + 2];
      packed[o + 3] = gridNb[i * 4 + 3];
    }

    this.device.queue.writeBuffer(this.vertsPosBuffer, 0, posInit);
    this.device.queue.writeBuffer(this.vertsPrevBuffer, 0, prevInit);
    this.device.queue.writeBuffer(this.vertsVelBuffer, 0, velInit);
    this.device.queue.writeBuffer(this.vertsNormalBuffer, 0, normInit);
    this.device.queue.writeBuffer(this.pinTargetsBuffer, 0, pinInit);
    this.device.queue.writeBuffer(this.packedDataBuffer, 0, packed);
  }

  /**
   * Synchronize CPU mesh positions/velocities/normals directly onto GPU buffers (used for exact parity tests!).
   */
  public syncStateFromMesh(mesh: BuiltSailMesh): void {
    const topo = mesh.clothTopology;
    if (!topo || topo.vertCount === 0) {
      this.vertCount = 0;
      return;
    }
    if (this.vertCount !== topo.vertCount) {
      this.uploadMeshTopology(mesh);
      return;
    }
    const V = this.vertCount;
    const posBuf = new Float32Array(V * 4);
    const velBuf = new Float32Array(V * 4);
    const normBuf = new Float32Array(V * 4);
    const vels = mesh.velocities;
    for (let i = 0; i < V; i++) {
      posBuf[i * 4 + 0] = mesh.positions[i * 3 + 0];
      posBuf[i * 4 + 1] = mesh.positions[i * 3 + 1];
      posBuf[i * 4 + 2] = mesh.positions[i * 3 + 2];
      posBuf[i * 4 + 3] = topo.invMass[i];
      velBuf[i * 4 + 0] = vels ? vels[i * 3 + 0] : 0;
      velBuf[i * 4 + 1] = vels ? vels[i * 3 + 1] : 0;
      velBuf[i * 4 + 2] = vels ? vels[i * 3 + 2] : 0;
      velBuf[i * 4 + 3] = topo.addedMass[i];
      normBuf[i * 4 + 0] = mesh.normals[i * 3 + 0];
      normBuf[i * 4 + 1] = mesh.normals[i * 3 + 1];
      normBuf[i * 4 + 2] = mesh.normals[i * 3 + 2];
      normBuf[i * 4 + 3] = 0;
    }
    this.device.queue.writeBuffer(this.vertsPosBuffer, 0, posBuf);
    this.device.queue.writeBuffer(this.vertsVelBuffer, 0, velBuf);
    this.device.queue.writeBuffer(this.vertsNormalBuffer, 0, normBuf);
  }

  public step(
    plan: VesselSailPlan,
    trim: SailTrimState,
    mesh: BuiltSailMesh,
    state: RigidBodyState,
    panelForcesWorld: Float32Array | null,
    dt: number,
    config: SailClothConfig = defaultSailClothConfig(),
  ): Promise<SailClothStepResult> {
    const run = async (): Promise<SailClothStepResult> => {
      const topo = mesh.clothTopology;
      if (this.destroyed || !topo || topo.vertCount === 0) {
        return { totalSheetTensionN: 0, maxClothSpeed: 0, meanDisplacementM: 0, allFinite: true };
      }
      if (this.vertCount !== topo.vertCount) {
        this.uploadMeshTopology(mesh);
      }
      const V = this.vertCount;
      if (!mesh.velocities || mesh.velocities.length !== V * 3) {
        mesh.velocities = new Float32Array(V * 3);
      }

      const frameDt = Math.min(0.033, Math.max(0.001, dt));
      const substeps = Math.max(4, Math.min(16, Math.round(config.substeps)));
      const dtSub = frameDt / substeps;
      const invDtSubSq = 1.0 / (dtSub * dtSub);

      // 1. Update pin targets, dynamic rigging cables, collision capsules & VLM aero forces
      this.pinTargetsScratch.fill(0, 0, V * 4);
      computePinTargets(plan, trim, topo, this.pinTargetsScratch);
      updateDynamicRiggingCables(plan, trim, topo, this.prevCableLens, frameDt, this.startCableLens);
      distributeAeroForcesToCloth(
        mesh,
        topo,
        state,
        panelForcesWorld,
        this.prevAeroLocal,
        config.aeroRelax,
        this.vertsExtScratch,
      );

      // Upload dynamic per-frame inputs (tiny: a few KB)
      this.device.queue.writeBuffer(this.pinTargetsBuffer, 0, this.pinTargetsScratch.subarray(0, V * 4));
      this.device.queue.writeBuffer(this.vertsExtBuffer, 0, this.vertsExtScratch.subarray(0, V * 4));

      if (this.cableCount > 0) {
        for (let k = 0; k < this.cableCount; k++) {
          const cb = topo.cables[k];
          const o = k * 8;
          this.dynamicCableScratch[o + 0] = cb.anchor.x;
          this.dynamicCableScratch[o + 1] = cb.anchor.y;
          this.dynamicCableScratch[o + 2] = cb.anchor.z;
          this.dynamicCableScratch[o + 3] = cb.restLen;
          this.dynamicCableScratch[o + 4] = cb.vertIdx;
          this.dynamicCableScratch[o + 5] = cb.bilateral ? 1 : 0;
          this.dynamicCableScratch[o + 6] = cb.compliance;
          this.dynamicCableScratch[o + 7] = k < this.startCableLens.length ? this.startCableLens[k] : cb.restLen;
        }
        this.device.queue.writeBuffer(
          this.packedDataBuffer,
          this.cableOffset * 16,
          this.dynamicCableScratch.subarray(0, this.cableCount * 8),
        );
      }

      const curCaps = Math.min(32, topo.capsules.length);
      this.capsuleCount = curCaps;
      if (curCaps > 0) {
        for (let k = 0; k < curCaps; k++) {
          const cp = topo.capsules[k];
          const o = k * 8;
          this.dynamicCapScratch[o + 0] = cp.p0.x;
          this.dynamicCapScratch[o + 1] = cp.p0.y;
          this.dynamicCapScratch[o + 2] = cp.p0.z;
          this.dynamicCapScratch[o + 3] = cp.radius;
          this.dynamicCapScratch[o + 4] = cp.p1.x;
          this.dynamicCapScratch[o + 5] = cp.p1.y;
          this.dynamicCapScratch[o + 6] = cp.p1.z;
          this.dynamicCapScratch[o + 7] = 0;
        }
        this.device.queue.writeBuffer(
          this.packedDataBuffer,
          this.capsuleOffset * 16,
          this.dynamicCapScratch.subarray(0, curCaps * 8),
        );
      }

      const qInv = quatConjugate(state.quat);
      const gLoc = quatRotateVec3(qInv, vec3(0, 0, -GRAVITY));
      const omegaLoc = quatRotateVec3(qInv, state.omega);

      const uf = this.uniformF32;
      const uu = this.uniformU32;
      uf[0] = V; uf[1] = substeps; uf[2] = dtSub; uf[3] = config.rayleighDamp;
      uf[4] = gLoc.x; uf[5] = gLoc.y; uf[6] = gLoc.z; uf[7] = config.enableCollisions ? 1.0 : 0.0;
      uf[8] = omegaLoc.x; uf[9] = omegaLoc.y; uf[10] = omegaLoc.z; uf[11] = invDtSubSq;
      uu[12] = this.cstOffset; uu[13] = this.distOffset; uu[14] = this.cableOffset; uu[15] = this.trackOffset;
      uu[16] = this.capsuleOffset; uu[17] = this.nbOffset; uu[18] = this.cableCount; uu[19] = this.trackCount;
      uu[20] = this.capsuleCount; uu[21] = 0; uu[22] = 0; uu[23] = 0;
      uu[24] = this.cstColorOffsets[0]; uu[25] = this.cstColorOffsets[1]; uu[26] = this.cstColorOffsets[2]; uu[27] = this.cstColorOffsets[3];
      uu[28] = this.cstColorOffsets[4]; uu[29] = this.cstColorOffsets[5]; uu[30] = this.cstColorOffsets[6]; uu[31] = this.cstColorOffsets[7];
      uu[32] = this.cstColorOffsets[8]; uu[33] = 0; uu[34] = 0; uu[35] = 0;
      uu[36] = this.distColorOffsets[0]; uu[37] = this.distColorOffsets[1]; uu[38] = this.distColorOffsets[2]; uu[39] = this.distColorOffsets[3];
      uu[40] = this.distColorOffsets[4]; uu[41] = this.distColorOffsets[5]; uu[42] = this.distColorOffsets[6]; uu[43] = 0;

      this.device.queue.writeBuffer(this.uniformBuffer, 0, uf);

      // 2. Encode all substeps in ONE compute pass!
      const enc = this.device.createCommandEncoder({ label: 'SailCloth XPBD Step' });
      const pass = enc.beginComputePass();
      pass.setBindGroup(0, this.bg0);

      const wgVerts = Math.ceil(V / 64);

      pass.setPipeline(this.pInitPins);
      pass.dispatchWorkgroups(wgVerts);

      for (let s = 0; s < substeps; s++) {
        pass.setPipeline(this.pPredict);
        pass.dispatchWorkgroups(wgVerts);

        for (let c = 0; c < 8; c++) {
          const cnt = this.cstColorOffsets[c + 1] - this.cstColorOffsets[c];
          if (cnt > 0) {
            pass.setPipeline(this.pCst[c]);
            pass.dispatchWorkgroups(Math.ceil(cnt / 64));
          }
        }

        for (let c = 0; c < 6; c++) {
          const cnt = this.distColorOffsets[c + 1] - this.distColorOffsets[c];
          if (cnt > 0) {
            pass.setPipeline(this.pDist[c]);
            pass.dispatchWorkgroups(Math.ceil(cnt / 64));
          }
        }

        if (this.cableCount > 0 || this.trackCount > 0) {
          pass.setPipeline(this.pRigging);
          pass.dispatchWorkgroups(1);
        }

        pass.setPipeline(this.pCollideVel);
        pass.dispatchWorkgroups(wgVerts);
      }

      pass.setPipeline(this.pFinalizePins);
      pass.dispatchWorkgroups(wgVerts);
      pass.setPipeline(this.pComputeNormals);
      pass.dispatchWorkgroups(wgVerts);
      pass.end();

      const bytes = V * 16;
      enc.copyBufferToBuffer(this.vertsPosBuffer, 0, this.posReadbackBuffer, 0, bytes);
      enc.copyBufferToBuffer(this.vertsVelBuffer, 0, this.velReadbackBuffer, 0, bytes);
      enc.copyBufferToBuffer(this.vertsNormalBuffer, 0, this.normReadbackBuffer, 0, bytes);
      this.device.queue.submit([enc.finish()]);

      try {
        await Promise.all([
          this.posReadbackBuffer.mapAsync(GPUMapMode.READ, 0, bytes),
          this.velReadbackBuffer.mapAsync(GPUMapMode.READ, 0, bytes),
          this.normReadbackBuffer.mapAsync(GPUMapMode.READ, 0, bytes),
        ]);
      } catch {
        return { totalSheetTensionN: 0, maxClothSpeed: 0, meanDisplacementM: 0, allFinite: true };
      }

      if (this.destroyed) {
        try { this.posReadbackBuffer.unmap(); } catch { /* ignore */ }
        try { this.velReadbackBuffer.unmap(); } catch { /* ignore */ }
        try { this.normReadbackBuffer.unmap(); } catch { /* ignore */ }
        return { totalSheetTensionN: 0, maxClothSpeed: 0, meanDisplacementM: 0, allFinite: true };
      }

      const posView = new Float32Array(this.posReadbackBuffer.getMappedRange(0, bytes));
      const velView = new Float32Array(this.velReadbackBuffer.getMappedRange(0, bytes));
      const normView = new Float32Array(this.normReadbackBuffer.getMappedRange(0, bytes));

      const tensionN = Number.isFinite(normView[3]) ? normView[3] : 0;
      let maxSpd = 0;
      let dispAcc = 0;
      let allFinite = true;

      for (let i = 0; i < V; i++) {
        const px = posView[i * 4 + 0];
        const py = posView[i * 4 + 1];
        const pz = posView[i * 4 + 2];
        const vx = velView[i * 4 + 0];
        const vy = velView[i * 4 + 1];
        const vz = velView[i * 4 + 2];
        const nx = normView[i * 4 + 0];
        const ny = normView[i * 4 + 1];
        const nz = normView[i * 4 + 2];

        if (Number.isFinite(px) && Number.isFinite(py) && Number.isFinite(pz)) {
          mesh.positions[i * 3 + 0] = px;
          mesh.positions[i * 3 + 1] = py;
          mesh.positions[i * 3 + 2] = pz;
        } else {
          allFinite = false;
          mesh.positions[i * 3 + 0] = this.initPositions[i * 3 + 0];
          mesh.positions[i * 3 + 1] = this.initPositions[i * 3 + 1];
          mesh.positions[i * 3 + 2] = this.initPositions[i * 3 + 2];
        }

        mesh.velocities[i * 3 + 0] = Number.isFinite(vx) ? vx : 0;
        mesh.velocities[i * 3 + 1] = Number.isFinite(vy) ? vy : 0;
        mesh.velocities[i * 3 + 2] = Number.isFinite(vz) ? vz : 0;

        mesh.normals[i * 3 + 0] = Number.isFinite(nx) ? nx : 0;
        mesh.normals[i * 3 + 1] = Number.isFinite(ny) ? ny : 1;
        mesh.normals[i * 3 + 2] = Number.isFinite(nz) ? nz : 0;

        if (!topo.isPinned[i]) {
          const spd = Math.hypot(mesh.velocities[i * 3], mesh.velocities[i * 3 + 1], mesh.velocities[i * 3 + 2]);
          if (spd > maxSpd) maxSpd = spd;
          dispAcc += Math.hypot(
            mesh.positions[i * 3 + 0] - this.initPositions[i * 3 + 0],
            mesh.positions[i * 3 + 1] - this.initPositions[i * 3 + 1],
            mesh.positions[i * 3 + 2] - this.initPositions[i * 3 + 2],
          );
        }
      }

      this.posReadbackBuffer.unmap();
      this.velReadbackBuffer.unmap();
      this.normReadbackBuffer.unmap();

      if (!allFinite) {
        this.syncStateFromMesh(mesh);
      }

      return {
        totalSheetTensionN: tensionN,
        maxClothSpeed: maxSpd,
        meanDisplacementM: V > 0 ? dispAcc / V : 0,
        allFinite,
      };
    };

    const next = this.stepQueue.then(run, run);
    this.stepQueue = next.catch(() => {});
    return next;
  }

  public destroy(): void {
    this.destroyed = true;
  }
}
