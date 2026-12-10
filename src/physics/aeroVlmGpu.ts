import { BuiltSailMesh } from '../geometry/sailplan';
import { quatRotateVec3 } from '../math/quat';
import {
  Vec3,
  v3Add,
  v3Cross,
  v3Dot,
  v3Len,
  v3Lerp,
  v3Normalize,
  v3Scale,
  v3Sub,
  vec3,
} from '../math/vec3';
import {
  AIR_DENSITY,
  AeroResult,
  AeroVlmConfig,
  WindConfig,
  defaultAeroVlmConfig,
  evalTrueWindWorld,
} from './aeroVlmCpu';
import aeroWgsl from './aeroVlm.wgsl?raw';
import { MassProperties } from './mass';
import { RigidBodyState, getHullOriginWorld } from './rigidBody';

const MAX_PANELS = 256;
const MAX_WG = Math.ceil(MAX_PANELS / 64);
const PANEL_FLOATS = 44; // 11 vec4 (176 bytes)
const UNIFORM_FLOATS = 12; // 3 vec4 (48 bytes)

/**
 * WebGPU 3D Vortex-Ring Lattice (VLM) + Post-Stall/Downwind Separation + Multi-Mast Wind Shadow solver.
 * Runs in ~0.2-0.5 ms on GPU and exposes `panelCpBuffer` zero-copy to the 3D sail renderer.
 */
export class AeroVlmGPU {
  public readonly panelCpBuffer: GPUBuffer;

  private device: GPUDevice;
  private uniformBuffer: GPUBuffer;
  private uniformData = new Float32Array(UNIFORM_FLOATS);

  private panelsBuffer: GPUBuffer;
  private matABuffer: GPUBuffer;
  private workVecsBuffer: GPUBuffer;
  private scalarsBuffer: GPUBuffer;
  private wgOutBuffer: GPUBuffer;
  private wgReadbackBuffer: GPUBuffer;
  private gammaReadbackBuffer: GPUBuffer;

  private bg0: GPUBindGroup;

  private pShadowRhs: GPUComputePipeline;
  private pAssemble: GPUComputePipeline;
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
  private pComputeForces: GPUComputePipeline;

  private panelUpload = new Float32Array(MAX_PANELS * PANEL_FLOATS);
  private prevGamma = new Float32Array(MAX_PANELS);
  private prevPanelCount = 0;
  private solveQueue: Promise<unknown> = Promise.resolve();

  constructor(device: GPUDevice) {
    this.device = device;
    const mod = device.createShaderModule({ label: 'AeroVLM 3D Sail Shaders', code: aeroWgsl });
    void mod.getCompilationInfo().then((info) => {
      for (const m of info.messages) {
        if (m.type === 'error') {
          console.error(`[WGSL aeroVlm.wgsl:${m.lineNum}:${m.linePos}] ${m.message}`);
        }
      }
    });

    const mkBuf = (label: string, size: number, usage: GPUBufferUsageFlags) =>
      device.createBuffer({ label, size, usage });

    this.uniformBuffer = mkBuf('Aero Uniforms', UNIFORM_FLOATS * 4, GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST);
    this.panelsBuffer = mkBuf('Aero Panels', MAX_PANELS * PANEL_FLOATS * 4, GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST);
    this.matABuffer = mkBuf('Aero MatA', MAX_PANELS * MAX_PANELS * 4, GPUBufferUsage.STORAGE);
    this.workVecsBuffer = mkBuf(
      'Aero WorkVecs (10xN)',
      10 * MAX_PANELS * 4,
      GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST | GPUBufferUsage.COPY_SRC,
    );
    this.scalarsBuffer = mkBuf('Aero Scalars', 32, GPUBufferUsage.STORAGE);
    this.panelCpBuffer = mkBuf('Aero PanelCp', MAX_PANELS * 4, GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST);
    this.wgOutBuffer = mkBuf('Aero WG Out', MAX_WG * 8 * 4, GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC);
    this.wgReadbackBuffer = mkBuf('Aero WG Readback', MAX_WG * 8 * 4, GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST);
    this.gammaReadbackBuffer = mkBuf('Aero Gamma Readback', MAX_PANELS * 4, GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST);

    const layout0 = device.createBindGroupLayout({
      label: 'AeroVLM Layout',
      entries: [
        { binding: 0, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'uniform' } },
        { binding: 1, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'read-only-storage' } },
        { binding: 2, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'storage' } },
        { binding: 3, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'storage' } },
        { binding: 4, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'storage' } },
        { binding: 5, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'storage' } },
        { binding: 6, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'storage' } },
      ],
    });

    this.bg0 = device.createBindGroup({
      layout: layout0,
      entries: [
        { binding: 0, resource: { buffer: this.uniformBuffer } },
        { binding: 1, resource: { buffer: this.panelsBuffer } },
        { binding: 2, resource: { buffer: this.matABuffer } },
        { binding: 3, resource: { buffer: this.workVecsBuffer } },
        { binding: 4, resource: { buffer: this.scalarsBuffer } },
        { binding: 5, resource: { buffer: this.panelCpBuffer } },
        { binding: 6, resource: { buffer: this.wgOutBuffer } },
      ],
    });

    const pLayout = device.createPipelineLayout({ bindGroupLayouts: [layout0] });
    const mkPipe = (entryPoint: string) =>
      device.createComputePipeline({ label: `Aero:${entryPoint}`, layout: pLayout, compute: { module: mod, entryPoint } });

    this.pShadowRhs = mkPipe('computeShadowAndRhs');
    this.pAssemble = mkPipe('assembleVlmMatrix');
    this.pBicgInit = mkPipe('bicgInit');
    this.pBicgInitScalars = mkPipe('bicgInitScalars');
    this.pBicgUpdateP = mkPipe('bicgUpdateP');
    this.pBicgMatvecV = mkPipe('bicgMatvecV');
    this.pBicgReduceAlpha = mkPipe('bicgReduceAlpha');
    this.pBicgUpdateS = mkPipe('bicgUpdateS');
    this.pBicgMatvecT = mkPipe('bicgMatvecT');
    this.pBicgReduceOmega = mkPipe('bicgReduceOmega');
    this.pBicgStepXR = mkPipe('bicgStepXR');
    this.pBicgReduceRho = mkPipe('bicgReduceRho');
    this.pComputeForces = mkPipe('computeSailForces');
  }

  public reset(): void {
    this.prevGamma.fill(0);
    this.device.queue.writeBuffer(this.panelCpBuffer, 0, new Float32Array(MAX_PANELS));
  }

  public uploadCpuCp(panelCp: Float32Array): void {
    const count = Math.min(MAX_PANELS, panelCp.length);
    this.device.queue.writeBuffer(this.panelCpBuffer, 0, panelCp.subarray(0, count) as Float32Array<ArrayBuffer>);
  }

  public solve(
    sailMesh: BuiltSailMesh,
    state: RigidBodyState,
    massProps: MassProperties,
    wind: WindConfig,
    config: AeroVlmConfig = defaultAeroVlmConfig(true),
  ): Promise<AeroResult> {
    const run = async (): Promise<AeroResult> => {
      const N = Math.min(MAX_PANELS, sailMesh.panels.length);
      const hullOrigin = getHullOriginWorld(state, massProps);

      const fwdWorld = quatRotateVec3(state.quat, vec3(1, 0, 0));
      const portWorld = quatRotateVec3(state.quat, vec3(0, 1, 0));
      const tw10 = evalTrueWindWorld(10.0, wind);
      const aw10 = v3Sub(tw10, state.velCG);
      const awSpeed10 = Math.hypot(aw10.x, aw10.y, aw10.z);
      const awaRad = awSpeed10 > 0.05 ? Math.atan2(-v3Dot(aw10, portWorld), -v3Dot(aw10, fwdWorld)) : 0;

      if (N === 0 || awSpeed10 < 0.05) {
        return {
          forceWorld: vec3(0, 0, 0),
          torqueWorld: vec3(0, 0, 0),
          sailForceWorld: vec3(0, 0, 0),
          rigWindageForceWorld: vec3(0, 0, 0),
          panelCp: new Float32Array(N),
          gammas: new Float32Array(N),
          apparentWindSpeed: awSpeed10,
          apparentWindAngleRad: awaRad,
          attachedFraction: 1,
          panelCount: N,
        };
      }

      if (this.prevPanelCount !== N) {
        this.prevGamma.fill(0);
        this.prevPanelCount = N;
      }

      // Pack sail panel geometry in world space (~0.04 ms for 184 panels)
      const vertCount = sailMesh.positions.length / 3;
      const wVerts: Vec3[] = new Array(vertCount);
      for (let i = 0; i < vertCount; i++) {
        const lp = vec3(
          sailMesh.positions[i * 3],
          sailMesh.positions[i * 3 + 1],
          sailMesh.positions[i * 3 + 2],
        );
        wVerts[i] = v3Add(hullOrigin, quatRotateVec3(state.quat, lp));
      }

      const wakeDir = v3Normalize(vec3(aw10.x, aw10.y, 0));
      const wakeLen = config.wakeLength;

      const vAppAt = (pt: Vec3): Vec3 => {
        const tw = evalTrueWindWorld(pt.z, wind);
        const r = v3Sub(pt, state.posCG);
        const vBody = v3Add(state.velCG, v3Cross(state.omega, r));
        return v3Sub(tw, vBody);
      };

      const pu = this.panelUpload;
      for (let i = 0; i < N; i++) {
        const p = sailMesh.panels[i];
        const p00 = wVerts[p.v00];
        const p10 = wVerts[p.v10];
        const p11 = wVerts[p.v11];
        const p01 = wVerts[p.v01];

        const cVec = vec3(
          0.5 * (p10.x - p00.x + p11.x - p01.x),
          0.5 * (p10.y - p00.y + p11.y - p01.y),
          0.5 * (p10.z - p00.z + p11.z - p01.z),
        );
        const sVec = vec3(
          0.5 * (p01.x - p00.x + p11.x - p10.x),
          0.5 * (p01.y - p00.y + p11.y - p10.y),
          0.5 * (p01.z - p00.z + p11.z - p10.z),
        );
        const crossCS = v3Cross(cVec, sVec);
        const area = Math.max(1e-6, v3Len(crossCS));
        const normal = v3Scale(crossCS, 1 / area);
        const chordDir = v3Normalize(cVec);

        const r0 = v3Lerp(p00, p10, 0.25);
        const r3 = v3Lerp(p01, p11, 0.25);
        const r1 = p.isTrailingEdge
          ? v3Add(p10, v3Scale(wakeDir, wakeLen))
          : v3Add(p00, v3Scale(v3Sub(p10, p00), 1.25));
        const r2 = p.isTrailingEdge
          ? v3Add(p11, v3Scale(wakeDir, wakeLen))
          : v3Add(p01, v3Scale(v3Sub(p11, p01), 1.25));

        const colloc = v3Lerp(v3Lerp(p00, p10, 0.75), v3Lerp(p01, p11, 0.75), 0.5);
        const boundMid = v3Lerp(r0, r3, 0.5);
        const boundVec = v3Sub(r0, r3);
        const vAppC = vAppAt(colloc);
        const vAppB = vAppAt(boundMid);

        const o = i * PANEL_FLOATS;
        pu[o + 0] = colloc.x; pu[o + 1] = colloc.y; pu[o + 2] = colloc.z; pu[o + 3] = area;
        pu[o + 4] = boundMid.x; pu[o + 5] = boundMid.y; pu[o + 6] = boundMid.z; pu[o + 7] = p.sailIndex;
        pu[o + 8] = boundVec.x; pu[o + 9] = boundVec.y; pu[o + 10] = boundVec.z; pu[o + 11] = p.upstreamPanel;
        pu[o + 12] = r0.x; pu[o + 13] = r0.y; pu[o + 14] = r0.z; pu[o + 15] = 0;
        pu[o + 16] = r1.x; pu[o + 17] = r1.y; pu[o + 18] = r1.z; pu[o + 19] = 0;
        pu[o + 20] = r2.x; pu[o + 21] = r2.y; pu[o + 22] = r2.z; pu[o + 23] = 0;
        pu[o + 24] = r3.x; pu[o + 25] = r3.y; pu[o + 26] = r3.z; pu[o + 27] = 0;
        pu[o + 28] = normal.x; pu[o + 29] = normal.y; pu[o + 30] = normal.z; pu[o + 31] = 0;
        pu[o + 32] = chordDir.x; pu[o + 33] = chordDir.y; pu[o + 34] = chordDir.z; pu[o + 35] = 0;
        pu[o + 36] = vAppC.x; pu[o + 37] = vAppC.y; pu[o + 38] = vAppC.z; pu[o + 39] = 0;
        pu[o + 40] = vAppB.x; pu[o + 41] = vAppB.y; pu[o + 42] = vAppB.z; pu[o + 43] = 0;
      }

      const qRef = 0.5 * AIR_DENSITY * awSpeed10 * awSpeed10;
      const u = this.uniformData;
      u[0] = N;
      u[1] = config.freeSurfaceMirror ? 1.0 : 0.0;
      u[2] = config.enableStallSeparation ? 1.0 : 0.0;
      u[3] = config.enableWindShadow ? 1.0 : 0.0;
      u[4] = state.posCG.x;
      u[5] = state.posCG.y;
      u[6] = state.posCG.z;
      u[7] = AIR_DENSITY;
      u[8] = qRef;
      u[9] = 0; u[10] = 0; u[11] = 0;

      this.device.queue.writeBuffer(this.uniformBuffer, 0, u);
      this.device.queue.writeBuffer(this.panelsBuffer, 0, pu.subarray(0, N * PANEL_FLOATS));
      this.device.queue.writeBuffer(this.workVecsBuffer, 0, this.prevGamma.subarray(0, N));

      const enc = this.device.createCommandEncoder({ label: 'AeroVLM 3D Sail Solve' });
      const pass = enc.beginComputePass();
      pass.setBindGroup(0, this.bg0);

      const wg1D = Math.ceil(N / 64);
      const wg2D = Math.ceil(N / 8);

      pass.setPipeline(this.pShadowRhs);
      pass.dispatchWorkgroups(wg1D);

      pass.setPipeline(this.pAssemble);
      pass.dispatchWorkgroups(wg2D, wg2D);

      pass.setPipeline(this.pBicgInit);
      pass.dispatchWorkgroups(wg1D);
      pass.setPipeline(this.pBicgInitScalars);
      pass.dispatchWorkgroups(1);

      const iters = Math.min(20, Math.max(10, config.solverIterations));
      for (let it = 0; it < iters; it++) {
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

      pass.setPipeline(this.pComputeForces);
      pass.dispatchWorkgroups(wg1D);
      pass.end();

      const wgBytes = wg1D * 8 * 4;
      const gBytes = N * 4;
      enc.copyBufferToBuffer(this.wgOutBuffer, 0, this.wgReadbackBuffer, 0, wgBytes);
      enc.copyBufferToBuffer(this.workVecsBuffer, 0, this.gammaReadbackBuffer, 0, gBytes);
      this.device.queue.submit([enc.finish()]);

      await Promise.all([
        this.wgReadbackBuffer.mapAsync(GPUMapMode.READ, 0, wgBytes),
        this.gammaReadbackBuffer.mapAsync(GPUMapMode.READ, 0, gBytes),
      ]);

      const wgView = new Float32Array(this.wgReadbackBuffer.getMappedRange(0, wgBytes));
      const gView = new Float32Array(this.gammaReadbackBuffer.getMappedRange(0, gBytes));

      let sailFx = 0, sailFy = 0, sailFz = 0, attArea = 0;
      let sailTx = 0, sailTy = 0, sailTz = 0, totArea = 0;
      for (let w = 0; w < wg1D; w++) {
        const o = w * 8;
        sailFx += wgView[o + 0];
        sailFy += wgView[o + 1];
        sailFz += wgView[o + 2];
        attArea += wgView[o + 3];
        sailTx += wgView[o + 4];
        sailTy += wgView[o + 5];
        sailTz += wgView[o + 6];
        totArea += wgView[o + 7];
      }

      const gammas = new Float32Array(N);
      let gValid = Number.isFinite(sailFx) && Number.isFinite(sailFy) && Number.isFinite(sailFz) &&
        Number.isFinite(sailTx) && Number.isFinite(sailTy) && Number.isFinite(sailTz);
      for (let i = 0; i < N; i++) {
        const gv = gView[i];
        if (Number.isFinite(gv) && Math.abs(gv) < 1e5) {
          gammas[i] = gv;
        } else {
          gValid = false;
          gammas[i] = 0;
        }
      }
      if (gValid) {
        this.prevGamma.set(gammas, 0);
      } else {
        this.prevGamma.fill(0);
        sailFx = 0; sailFy = 0; sailFz = 0;
        sailTx = 0; sailTy = 0; sailTz = 0;
      }

      this.wgReadbackBuffer.unmap();
      this.gammaReadbackBuffer.unmap();

      // Add rig/spar parasitic windage (exact match to CPU reference)
      let rigF = vec3(0, 0, 0);
      let rigT = vec3(0, 0, 0);
      if (config.enableRigWindage && sailMesh.rigWindageArea > 0) {
        const ceWorld = v3Add(hullOrigin, quatRotateVec3(state.quat, vec3(0, 0, sailMesh.rigWindageZ)));
        const twRig = evalTrueWindWorld(ceWorld.z, wind);
        const rRig = v3Sub(ceWorld, state.posCG);
        const vAppRig = v3Sub(twRig, v3Add(state.velCG, v3Cross(state.omega, rRig)));
        const vRigMag = v3Len(vAppRig);
        rigF = v3Scale(vAppRig, 0.5 * AIR_DENSITY * 1.15 * vRigMag * sailMesh.rigWindageArea);
        rigT = v3Cross(rRig, rigF);
      }

      return {
        forceWorld: vec3(sailFx + rigF.x, sailFy + rigF.y, sailFz + rigF.z),
        torqueWorld: vec3(sailTx + rigT.x, sailTy + rigT.y, sailTz + rigT.z),
        sailForceWorld: vec3(sailFx, sailFy, sailFz),
        rigWindageForceWorld: rigF,
        panelCp: new Float32Array(0),
        gammas,
        apparentWindSpeed: awSpeed10,
        apparentWindAngleRad: awaRad,
        attachedFraction: totArea > 1e-5 ? attArea / totArea : 1,
        panelCount: N,
      };
    };

    const next = this.solveQueue.then(run, run);
    this.solveQueue = next.catch(() => {});
    return next;
  }
}
