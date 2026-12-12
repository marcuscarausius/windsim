import { BuiltSailMesh } from '../geometry/sailplan';
import { quatRotateVec3 } from '../math/quat';
import {
  v3Add,
  v3Cross,
  v3Dot,
  v3Len,
  v3Normalize,
  v3Scale,
  v3Sub,
  vec3,
} from '../math/vec3';
import {
  AIR_DENSITY,
  AeroResult,
  AeroVlmConfig,
  MAX_WAKE_RINGS,
  SailFreeWakeManager,
  SailWakeRibbon,
  WakeVortexRing,
  WindConfig,
  buildVlmPanelGeometries,
  defaultAeroVlmConfig,
  evalTrueWindWorld,
} from './aeroVlmCpu';
import aeroWgsl from './aeroVlm.wgsl?raw';
import { MassProperties } from './mass';
import { RigidBodyState, getHullOriginWorld } from './rigidBody';

const MAX_PANELS = 256;
const MAX_WG = Math.ceil(MAX_PANELS / 64);
const PANEL_FLOATS = 44; // 11 vec4 (176 bytes)
const WAKE_FLOATS = 16; // 4 vec4 (64 bytes)
const UNIFORM_FLOATS = 12; // 3 vec4 (48 bytes)

/**
 * WebGPU Two-Way Coupled 3D Unsteady Vortex-Ring Lattice (UVLM) + Convecting Free Vortex Wake
 * + Post-Stall/Downwind Separation + Multi-Mast Wind Shadow + Per-Panel Cloth FSI Force Export.
 * Strictly uses 8 storage buffers (<= WebGPU universal limit) and exposes `panelCpBuffer` zero-copy to shaders.wgsl.
 */
export class AeroVlmGPU {
  public readonly panelCpBuffer: GPUBuffer;
  public readonly freeWake = new SailFreeWakeManager();

  private device: GPUDevice;
  private uniformBuffer: GPUBuffer;
  private uniformData = new Float32Array(UNIFORM_FLOATS);

  private panelsBuffer: GPUBuffer;
  private matABuffer: GPUBuffer;
  private workVecsBuffer: GPUBuffer;
  private scalarsBuffer: GPUBuffer;
  private wgOutBuffer: GPUBuffer;
  private panelForcesBuffer: GPUBuffer;
  private wakeRingsBuffer: GPUBuffer;

  private wgReadbackBuffer: GPUBuffer;
  private gammaReadbackBuffer: GPUBuffer;
  private forcesReadbackBuffer: GPUBuffer;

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
  private wakeUpload = new Float32Array(MAX_WAKE_RINGS * WAKE_FLOATS);
  private prevGamma = new Float32Array(MAX_PANELS);
  private prevPanelCount = 0;
  private solveQueue: Promise<unknown> = Promise.resolve();
  private destroyed = false;

  constructor(device: GPUDevice) {
    this.device = device;
    const mod = device.createShaderModule({ label: 'AeroUVLM 3D Sail Shaders', code: aeroWgsl });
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
    this.panelForcesBuffer = mkBuf(
      'Aero PanelForces',
      MAX_PANELS * 16,
      GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC,
    );
    this.wakeRingsBuffer = mkBuf(
      'Aero WakeRings',
      MAX_WAKE_RINGS * WAKE_FLOATS * 4,
      GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
    );

    this.wgReadbackBuffer = mkBuf('Aero WG Readback', MAX_WG * 8 * 4, GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST);
    this.gammaReadbackBuffer = mkBuf('Aero Gamma Readback', MAX_PANELS * 4, GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST);
    this.forcesReadbackBuffer = mkBuf('Aero Forces Readback', MAX_PANELS * 16, GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST);

    const layout0 = device.createBindGroupLayout({
      label: 'AeroUVLM Layout (8 Storage Buffers)',
      entries: [
        { binding: 0, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'uniform' } },
        { binding: 1, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'read-only-storage' } },
        { binding: 2, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'storage' } },
        { binding: 3, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'storage' } },
        { binding: 4, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'storage' } },
        { binding: 5, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'storage' } },
        { binding: 6, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'storage' } },
        { binding: 7, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'storage' } },
        { binding: 8, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'read-only-storage' } },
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
        { binding: 7, resource: { buffer: this.panelForcesBuffer } },
        { binding: 8, resource: { buffer: this.wakeRingsBuffer } },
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
    this.freeWake.reset();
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
    dtWake = 0.0,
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

      if (this.destroyed || N === 0 || awSpeed10 < 0.05) {
        return {
          forceWorld: vec3(0, 0, 0),
          torqueWorld: vec3(0, 0, 0),
          sailForceWorld: vec3(0, 0, 0),
          rigWindageForceWorld: vec3(0, 0, 0),
          panelCp: new Float32Array(N),
          panelForces: new Float32Array(N * 4),
          gammas: new Float32Array(N),
          apparentWindSpeed: awSpeed10,
          apparentWindAngleRad: awaRad,
          attachedFraction: 1,
          panelCount: N,
          wakeRibbons: [],
        };
      }

      if (this.prevPanelCount !== N) {
        this.prevGamma.fill(0);
        this.freeWake.reset();
        this.prevPanelCount = N;
      }

      const wakeDir = v3Normalize(vec3(aw10.x, aw10.y, 0));
      const wakeLen = config.wakeLength;

      // 1. Build identical live curved panels & unsteady cloth velocities via shared helper
      const { geoms, reverseSquare } = buildVlmPanelGeometries(
        sailMesh,
        state,
        massProps,
        wind,
        wakeDir,
        wakeLen,
        awaRad,
      );

      // 2. Advect & pack Unsteady Free Vortex Wake rings
      let wakeRings: WakeVortexRing[] = [];
      let wakeRibbons: SailWakeRibbon[] = [];
      if (config.enableFreeWake && dtWake > 1e-6) {
        const fw = this.freeWake.prepareStep(
          geoms,
          this.prevGamma,
          wind,
          wakeDir,
          wakeLen,
          config.freeWakeRows,
          dtWake,
          reverseSquare,
        );
        wakeRings = fw.wakeRings;
        wakeRibbons = fw.ribbons;
      }

      const pu = this.panelUpload;
      for (let i = 0; i < N; i++) {
        const g = geoms[i];
        const o = i * PANEL_FLOATS;
        pu[o + 0] = g.colloc.x; pu[o + 1] = g.colloc.y; pu[o + 2] = g.colloc.z; pu[o + 3] = g.area;
        pu[o + 4] = g.boundMid.x; pu[o + 5] = g.boundMid.y; pu[o + 6] = g.boundMid.z; pu[o + 7] = g.sailIndex;
        pu[o + 8] = g.boundVec.x; pu[o + 9] = g.boundVec.y; pu[o + 10] = g.boundVec.z; pu[o + 11] = g.upstreamPanel;
        pu[o + 12] = g.r0.x; pu[o + 13] = g.r0.y; pu[o + 14] = g.r0.z; pu[o + 15] = 0;
        pu[o + 16] = g.r1.x; pu[o + 17] = g.r1.y; pu[o + 18] = g.r1.z; pu[o + 19] = 0;
        pu[o + 20] = g.r2.x; pu[o + 21] = g.r2.y; pu[o + 22] = g.r2.z; pu[o + 23] = 0;
        pu[o + 24] = g.r3.x; pu[o + 25] = g.r3.y; pu[o + 26] = g.r3.z; pu[o + 27] = 0;
        pu[o + 28] = g.normal.x; pu[o + 29] = g.normal.y; pu[o + 30] = g.normal.z; pu[o + 31] = 0;
        pu[o + 32] = g.chordDir.x; pu[o + 33] = g.chordDir.y; pu[o + 34] = g.chordDir.z; pu[o + 35] = 0;
        pu[o + 36] = g.vAppColloc.x; pu[o + 37] = g.vAppColloc.y; pu[o + 38] = g.vAppColloc.z; pu[o + 39] = 0;
        pu[o + 40] = g.vAppBound.x; pu[o + 41] = g.vAppBound.y; pu[o + 42] = g.vAppBound.z; pu[o + 43] = 0;
      }

      const wakeCount = Math.min(MAX_WAKE_RINGS, wakeRings.length);
      if (wakeCount > 0) {
        const wu = this.wakeUpload;
        for (let w = 0; w < wakeCount; w++) {
          const wr = wakeRings[w];
          const o = w * WAKE_FLOATS;
          wu[o + 0] = wr.r0.x; wu[o + 1] = wr.r0.y; wu[o + 2] = wr.r0.z; wu[o + 3] = wr.gamma;
          wu[o + 4] = wr.r1.x; wu[o + 5] = wr.r1.y; wu[o + 6] = wr.r1.z; wu[o + 7] = wr.core;
          wu[o + 8] = wr.r2.x; wu[o + 9] = wr.r2.y; wu[o + 10] = wr.r2.z; wu[o + 11] = wr.sailIndex;
          wu[o + 12] = wr.r3.x; wu[o + 13] = wr.r3.y; wu[o + 14] = wr.r3.z; wu[o + 15] = 0;
        }
        this.device.queue.writeBuffer(this.wakeRingsBuffer, 0, wu.subarray(0, wakeCount * WAKE_FLOATS));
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
      u[9] = wakeCount;
      u[10] = 0;
      u[11] = 0;

      this.device.queue.writeBuffer(this.uniformBuffer, 0, u);
      this.device.queue.writeBuffer(this.panelsBuffer, 0, pu.subarray(0, N * PANEL_FLOATS));
      this.device.queue.writeBuffer(this.workVecsBuffer, 0, this.prevGamma.subarray(0, N));

      const enc = this.device.createCommandEncoder({ label: 'AeroUVLM 3D Sail Solve' });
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
      const fBytes = N * 16;
      enc.copyBufferToBuffer(this.wgOutBuffer, 0, this.wgReadbackBuffer, 0, wgBytes);
      enc.copyBufferToBuffer(this.workVecsBuffer, 0, this.gammaReadbackBuffer, 0, gBytes);
      enc.copyBufferToBuffer(this.panelForcesBuffer, 0, this.forcesReadbackBuffer, 0, fBytes);
      this.device.queue.submit([enc.finish()]);

      try {
        await Promise.all([
          this.wgReadbackBuffer.mapAsync(GPUMapMode.READ, 0, wgBytes),
          this.gammaReadbackBuffer.mapAsync(GPUMapMode.READ, 0, gBytes),
          this.forcesReadbackBuffer.mapAsync(GPUMapMode.READ, 0, fBytes),
        ]);
      } catch {
        return {
          forceWorld: vec3(0, 0, 0),
          torqueWorld: vec3(0, 0, 0),
          sailForceWorld: vec3(0, 0, 0),
          rigWindageForceWorld: vec3(0, 0, 0),
          panelCp: new Float32Array(0),
          panelForces: new Float32Array(N * 4),
          gammas: new Float32Array(N),
          apparentWindSpeed: awSpeed10,
          apparentWindAngleRad: awaRad,
          attachedFraction: 1,
          panelCount: N,
          wakeRibbons: [],
        };
      }

      if (this.destroyed) {
        try { this.wgReadbackBuffer.unmap(); } catch { /* ignore */ }
        try { this.gammaReadbackBuffer.unmap(); } catch { /* ignore */ }
        try { this.forcesReadbackBuffer.unmap(); } catch { /* ignore */ }
        return {
          forceWorld: vec3(0, 0, 0),
          torqueWorld: vec3(0, 0, 0),
          sailForceWorld: vec3(0, 0, 0),
          rigWindageForceWorld: vec3(0, 0, 0),
          panelCp: new Float32Array(0),
          panelForces: new Float32Array(N * 4),
          gammas: new Float32Array(N),
          apparentWindSpeed: awSpeed10,
          apparentWindAngleRad: awaRad,
          attachedFraction: 1,
          panelCount: N,
          wakeRibbons: [],
        };
      }

      const wgView = new Float32Array(this.wgReadbackBuffer.getMappedRange(0, wgBytes));
      const gView = new Float32Array(this.gammaReadbackBuffer.getMappedRange(0, gBytes));
      const fView = new Float32Array(this.forcesReadbackBuffer.getMappedRange(0, fBytes));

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
      const panelForces = new Float32Array(N * 4);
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
        const fx = fView[i * 4 + 0];
        const fy = fView[i * 4 + 1];
        const fz = fView[i * 4 + 2];
        const vm = fView[i * 4 + 3];
        if (Number.isFinite(fx) && Number.isFinite(fy) && Number.isFinite(fz) && Number.isFinite(vm)) {
          panelForces[i * 4 + 0] = fx;
          panelForces[i * 4 + 1] = fy;
          panelForces[i * 4 + 2] = fz;
          panelForces[i * 4 + 3] = vm;
        }
      }
      if (gValid) {
        this.prevGamma.set(gammas, 0);
      } else {
        this.prevGamma.fill(0);
        sailFx = 0; sailFy = 0; sailFz = 0;
        sailTx = 0; sailTy = 0; sailTz = 0;
        panelForces.fill(0);
      }

      this.wgReadbackBuffer.unmap();
      this.gammaReadbackBuffer.unmap();
      this.forcesReadbackBuffer.unmap();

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
        panelForces,
        gammas,
        apparentWindSpeed: awSpeed10,
        apparentWindAngleRad: awaRad,
        attachedFraction: totArea > 1e-5 ? attArea / totArea : 1,
        panelCount: N,
        wakeRibbons,
      };
    };

    const next = this.solveQueue.then(run, run);
    this.solveQueue = next.catch(() => {});
    return next;
  }

  public destroy(): void {
    this.destroyed = true;
  }
}
