import { HullMesh } from '../geometry/mesh';
import { BuiltSailMesh, SailTrimState, VesselSailPlan } from '../geometry/sailplan';
import { vec3 } from '../math/vec3';
import {
  AeroResult,
  AeroVlmConfig,
  SailWakeRibbon,
  WindConfig,
  defaultAeroVlmConfig,
} from './aeroVlmCpu';
import { HydroDampingConfig, HydroResult } from './hydrostaticsCpu';
import { KelvinWakeConfig } from './kelvinWakeCpu';
import { MassProperties } from './mass';
import {
  KuttaWakeEdge,
  PanelHydroConfig,
  PanelHydroResult,
  defaultPanelHydroConfig,
} from './panelHydroCpu';
import { RigidBodyState } from './rigidBody';
import {
  SailClothConfig,
  SailClothStepResult,
  defaultSailClothConfig,
  flattenSparTracks,
} from './sailClothCpu';
import { SeaStateConfig } from './waterSurface';

export interface WindSimWasmModule {
  wasmMemory: WebAssembly.Memory;
  UTF8ToString(ptr: number): string;

  _ws_alloc(bytes: number): number;
  _ws_free(ptr: number): void;
  _ws_set_num_threads(n: number): void;
  _ws_get_num_threads(): number;
  _ws_get_ready_workers(): number;
  _ws_get_target_name(): number;
  _ws_is_multithreaded(): number;

  _ws_create_vessel(): number;
  _ws_destroy_vessel(h: number): void;
  _ws_reset_vessel(h: number): void;
  _ws_reset_panel(h: number): void;
  _ws_reset_aero(h: number): void;
  _ws_reset_free_wake(h: number): void;
  _ws_reset_wake(h: number): void;

  _ws_get_state_buf(h: number): number;
  _ws_get_sea_buf(h: number): number;
  _ws_get_result_buf(h: number): number;

  _ws_set_hull_mesh(
    h: number,
    vertCount: number,
    triCount: number,
    edgeCount: number,
    positionsPtr: number,
    indicesPtr: number,
    smoothNeighborsPtr: number,
    edgeIntsPtr: number,
    edgeDihedralsPtr: number,
  ): void;
  _ws_update_hull_positions(h: number, vertCount: number, positionsPtr: number): void;
  _ws_set_wake_config(
    h: number,
    gridSize: number,
    domainSize: number,
    d0: number,
    d1: number,
    d2: number,
    viscosity: number,
    spongeStrength: number,
    spongeStartFrac: number,
    kCutoffFrac: number,
  ): void;
  _ws_set_sail_vlm_topology(
    h: number,
    vertCount: number,
    panelCount: number,
    rigWindageArea: number,
    rigWindageZ: number,
    positionsPtr: number,
    panelIntsPtr: number,
  ): void;
  _ws_update_sail_positions(
    h: number,
    vertCount: number,
    positionsPtr: number,
    velocitiesPtr: number,
  ): void;
  _ws_set_cloth_topology(
    h: number,
    vertCount: number,
    initPosPtr: number,
    initNormPtr: number,
    invMassPtr: number,
    vertAreaPtr: number,
    addedMassPtr: number,
    isPinnedPtr: number,
    vertSailIdxPtr: number,
    vertUPtr: number,
    vertVPtr: number,
    sailCount: number,
    sailRangeIntsPtr: number,
    sailRangeCharLensPtr: number,
    cstCount: number,
    cstIdxPtr: number,
    cstFloatsPtr: number,
    cstColorOffsetsPtr: number,
    distCount: number,
    distIdxPtr: number,
    distFloatsPtr: number,
    distColorOffsetsPtr: number,
    trackCount: number,
    trackIdxPtr: number,
    trackFloatsPtr: number,
    initCableCount: number,
    initCableLensPtr: number,
  ): void;
  _ws_sync_cloth_state(h: number, posPtr: number, normPtr: number, velPtr: number): void;

  _ws_solve_panel_hydro(
    h: number,
    freeSurfaceMirror: number,
    waterLevelZ: number,
    solverIterations: number,
    enableSharpEdgeSeparation: number,
    sharpEdgeCd: number,
    wakeLengthFactor: number,
    vesselLength: number,
  ): void;
  _ws_get_panel_tri_cp_ptr(h: number): number;
  _ws_get_kutta_edges_ptr(h: number): number;

  _ws_solve_aero_vlm(
    h: number,
    windSpeed10: number,
    windFromRad: number,
    shearExponent: number,
    freeSurfaceMirror: number,
    enableStallSeparation: number,
    enableWindShadow: number,
    enableRigWindage: number,
    enableFreeWake: number,
    freeWakeRows: number,
    wakeLength: number,
    solverIterations: number,
    dtWake: number,
    useClothLiveState: number,
  ): void;
  _ws_get_aero_panel_cp_ptr(h: number): number;
  _ws_get_aero_panel_forces_ptr(h: number): number;
  _ws_get_aero_gammas_ptr(h: number): number;
  _ws_get_wake_ribbons_ptr(h: number): number;
  _ws_get_wake_ribbons_floats_len(h: number): number;

  _ws_step_sail_cloth(
    h: number,
    sailCornerCount: number,
    sailCornersFloatsPtr: number,
    cableCount: number,
    cableFloatsPtr: number,
    cableIntsPtr: number,
    capsuleCount: number,
    capsuleFloatsPtr: number,
    externalPanelForcesPtr: number,
    dt: number,
    substeps: number,
    aeroRelax: number,
    rayleighDamp: number,
    enableCollisions: number,
  ): void;
  _ws_get_cloth_pos_ptr(h: number): number;
  _ws_get_cloth_norm_ptr(h: number): number;
  _ws_get_cloth_vel_ptr(h: number): number;

  _ws_step_kelvin_wake(h: number, simTime: number, dt: number): void;
  _ws_get_wake_eta_packed_ptr(h: number): number;
  _ws_get_wake_eta_surface_ptr(h: number): number;
  _ws_get_wake_eta_band_ptr(h: number, band: number): number;

  _ws_compute_hydrostatics(
    h: number,
    simTime: number,
    dampEnabled: number,
    cnPush: number,
    cnPull: number,
    cLinNormal: number,
    cfTangent: number,
    cLinTangent: number,
    wakeEnabled: number,
    longitudinalFormScale: number,
    writeTriMetrics: number,
  ): void;
  _ws_get_hydro_tri_metrics_ptr(h: number): number;

  _ws_step_rigid_body_stabilized(
    h: number,
    fx: number,
    fy: number,
    fz: number,
    tx: number,
    ty: number,
    tz: number,
    dt: number,
  ): void;
}

export interface WasmLoadOptions {
  forceSingleThread?: boolean;
  forceMultiThread?: boolean;
  threads?: number;
  wasmBaseUrl?: string;
}

export class WasmPhysicsRuntime {
  public readonly mod: WindSimWasmModule;
  public readonly targetName: string;
  public readonly isMultiThreaded: boolean;
  public readonly numThreads: number;

  constructor(mod: WindSimWasmModule, threads: number) {
    this.mod = mod;
    this.targetName = mod.UTF8ToString(mod._ws_get_target_name());
    this.isMultiThreaded = mod._ws_is_multithreaded() !== 0;
    if (this.isMultiThreaded && threads > 1) {
      mod._ws_set_num_threads(threads);
    }
    this.numThreads = mod._ws_get_num_threads();
  }

  public get readyWorkers(): number {
    return this.mod._ws_get_ready_workers();
  }

  public get label(): string {
    return this.isMultiThreaded
      ? `WASM ${this.targetName} (${this.numThreads}T)`
      : `WASM ${this.targetName} (1T)`;
  }

  public get shortLabel(): string {
    return this.isMultiThreaded ? `WASM ${this.numThreads}T` : 'WASM 1T';
  }

  public createVessel(): WasmVesselEngine {
    return new WasmVesselEngine(this);
  }
}

let cachedDefaultRuntime: Promise<WasmPhysicsRuntime> | null = null;

export function canUseMultiThreadedWasm(): boolean {
  if (typeof globalThis.SharedArrayBuffer === 'undefined') return false;
  if (typeof window !== 'undefined') {
    return Boolean(window.crossOriginIsolated);
  }
  return true;
}

/**
 * On static hosts that cannot send COOP/COEP HTTP headers (e.g. GitHub Pages), register our
 * zero-dependency service worker so subsequent loads get SharedArrayBuffer + 4-worker WASM pthreads.
 * On hosts already serving COOP/COEP (Vite dev/preview, Cloudflare/VPS), this is a no-op.
 */
function ensureCoiServiceWorkerForStaticHosts(): void {
  if (typeof window === 'undefined' || window.crossOriginIsolated) return;
  if (!('serviceWorker' in navigator) || !window.isSecureContext) return;
  const swUrl = new URL('./coi-serviceworker.js', window.location.href);
  navigator.serviceWorker
    .register(swUrl)
    .then((reg) => {
      if (reg.active && !navigator.serviceWorker.controller) {
        if (!sessionStorage.getItem('windsim_coi_reloaded')) {
          sessionStorage.setItem('windsim_coi_reloaded', '1');
          window.location.reload();
        }
      } else if (reg.installing) {
        reg.installing.addEventListener('statechange', function () {
          if (this.state === 'activated' && !sessionStorage.getItem('windsim_coi_reloaded')) {
            sessionStorage.setItem('windsim_coi_reloaded', '1');
            window.location.reload();
          }
        });
      }
    })
    .catch(() => {
      // Restricted context: seamlessly stay on 1T WASM SIMD128
    });
}

export async function loadWasmPhysicsRuntime(
  opts: WasmLoadOptions = {},
): Promise<WasmPhysicsRuntime> {
  const isDefault =
    !opts.forceSingleThread &&
    !opts.forceMultiThread &&
    opts.threads === undefined &&
    opts.wasmBaseUrl === undefined;
  if (isDefault && cachedDefaultRuntime) {
    return cachedDefaultRuntime;
  }

  const doLoad = async (): Promise<WasmPhysicsRuntime> => {
    const isBrowser = typeof window !== 'undefined' && typeof document !== 'undefined';
    if (isBrowser && !opts.forceSingleThread) {
      ensureCoiServiceWorkerForStaticHosts();
    }
    const wantMt = opts.forceSingleThread
      ? false
      : opts.forceMultiThread
        ? true
        : isBrowser
          ? canUseMultiThreadedWasm()
          : false; // Default to ST in Node/Vitest unless forceMultiThread requested

    const hwThreads = isBrowser
      ? Math.max(1, Math.min(4, navigator.hardwareConcurrency || 4))
      : 4;
    const requestedThreads = wantMt ? Math.max(1, Math.min(4, opts.threads ?? hwThreads)) : 1;

    const loadVariant = async (mt: boolean): Promise<WasmPhysicsRuntime> => {
      const fileName = mt ? 'windsim_physics_mt.mjs' : 'windsim_physics_st.mjs';
      let url: string;
      if (opts.wasmBaseUrl) {
        url = `${opts.wasmBaseUrl}${fileName}`;
      } else if (isBrowser) {
        const baseHref = new URL('./', window.location.href).href;
        url = `${baseHref}wasm/${fileName}`;
      } else {
        const rel = '../../public/wasm/' + fileName;
        url = new URL(rel, import.meta.url).href;
      }
      const imported = (await import(/* @vite-ignore */ url)) as {
        default: (arg?: Record<string, unknown>) => Promise<WindSimWasmModule>;
      };
      const mod = await imported.default();
      return new WasmPhysicsRuntime(mod, mt ? requestedThreads : 1);
    };

    if (wantMt) {
      try {
        return await loadVariant(true);
      } catch (err) {
        console.warn('[WindSim WASM] Multi-threaded pthreads load failed; falling back to 1T SIMD128:', err);
        return await loadVariant(false);
      }
    }
    return await loadVariant(false);
  };

  const promise = doLoad();
  if (isDefault) {
    cachedDefaultRuntime = promise.catch((err) => {
      cachedDefaultRuntime = null;
      throw err;
    });
  }
  return promise;
}

/**
 * Reusable linear-memory byte scratch inside WASM (zero per-frame malloc/free).
 */
class WasmScratchBuf {
  private ptr = 0;
  private capBytes = 0;
  constructor(private readonly mod: WindSimWasmModule) {}

  public ensure(bytes: number): number {
    const need = Math.max(16, bytes);
    if (need > this.capBytes) {
      if (this.ptr !== 0) this.mod._ws_free(this.ptr);
      this.capBytes = Math.max(need, this.capBytes * 2);
      this.ptr = this.mod._ws_alloc(this.capBytes);
    }
    return this.ptr;
  }

  public free(): void {
    if (this.ptr !== 0) {
      this.mod._ws_free(this.ptr);
      this.ptr = 0;
      this.capBytes = 0;
    }
  }
}

/**
 * High-performance per-vessel bridge into WindSim's C++17 + Google Highway WASM physics core.
 * Wraps all 5 solvers (BEM, UVLM+FreeWake, XPBD Cloth, 128x128 Kelvin Wake, Clipped Hydrostatics)
 * + stabilized 6-DOF rigid body using persistent linear-memory buffers.
 */
export class WasmVesselEngine {
  public readonly runtime: WasmPhysicsRuntime;
  private readonly mod: WindSimWasmModule;
  private handle: number;
  private destroyed = false;

  private statePtr: number;
  private seaPtr: number;
  private resultPtr: number;

  // Reusable per-frame WASM staging buffers (zero malloc/free during Sea Trials!)
  private hullPosScratch: WasmScratchBuf;
  private clothCornersScratch: WasmScratchBuf;
  private clothCableFScratch: WasmScratchBuf;
  private clothCableIScratch: WasmScratchBuf;
  private clothCapScratch: WasmScratchBuf;
  private extPanelForcesScratch: WasmScratchBuf;

  // Non-shared JS output buffers (100% WebGPU writeBuffer safe even under SharedArrayBuffer!)
  private triCount = 0;
  private wakeGridSize = 128;
  private triCpOut = new Float32Array(0);
  private triMetricsOut = new Float32Array(0);
  private panelCpOut = new Float32Array(0);
  private panelForcesOut = new Float32Array(0);
  private gammasOut = new Float32Array(0);
  private wakePackedOut = new Float32Array(0);
  private wakeSurfOut = new Float32Array(0);

  constructor(runtime: WasmPhysicsRuntime) {
    this.runtime = runtime;
    this.mod = runtime.mod;
    this.handle = this.mod._ws_create_vessel();
    this.statePtr = this.mod._ws_get_state_buf(this.handle);
    this.seaPtr = this.mod._ws_get_sea_buf(this.handle);
    this.resultPtr = this.mod._ws_get_result_buf(this.handle);

    this.hullPosScratch = new WasmScratchBuf(this.mod);
    this.clothCornersScratch = new WasmScratchBuf(this.mod);
    this.clothCableFScratch = new WasmScratchBuf(this.mod);
    this.clothCableIScratch = new WasmScratchBuf(this.mod);
    this.clothCapScratch = new WasmScratchBuf(this.mod);
    this.extPanelForcesScratch = new WasmScratchBuf(this.mod);
  }

  public destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.hullPosScratch.free();
    this.clothCornersScratch.free();
    this.clothCableFScratch.free();
    this.clothCableIScratch.free();
    this.clothCapScratch.free();
    this.extPanelForcesScratch.free();
    this.mod._ws_destroy_vessel(this.handle);
    this.handle = 0;
  }

  public reset(): void {
    if (!this.destroyed) this.mod._ws_reset_vessel(this.handle);
  }
  public resetPanel(): void {
    if (!this.destroyed) this.mod._ws_reset_panel(this.handle);
  }
  public resetAero(): void {
    if (!this.destroyed) this.mod._ws_reset_aero(this.handle);
  }
  public resetFreeWake(): void {
    if (!this.destroyed) this.mod._ws_reset_free_wake(this.handle);
  }
  public resetWake(): void {
    if (!this.destroyed) this.mod._ws_reset_wake(this.handle);
  }

  private memBuf(): ArrayBufferLike {
    return this.mod.wasmMemory.buffer;
  }

  private writeStateAndMass(state: RigidBodyState, massProps: MassProperties): void {
    const view = new Float64Array(this.memBuf(), this.statePtr, 40);
    view[0] = state.posCG.x;
    view[1] = state.posCG.y;
    view[2] = state.posCG.z;
    view[3] = state.quat.x;
    view[4] = state.quat.y;
    view[5] = state.quat.z;
    view[6] = state.quat.w;
    view[7] = state.velCG.x;
    view[8] = state.velCG.y;
    view[9] = state.velCG.z;
    view[10] = state.angMom.x;
    view[11] = state.angMom.y;
    view[12] = state.angMom.z;
    view[13] = state.omega.x;
    view[14] = state.omega.y;
    view[15] = state.omega.z;
    view[16] = massProps.totalMassKg;
    view[17] = massProps.cgLocal.x;
    view[18] = massProps.cgLocal.y;
    view[19] = massProps.cgLocal.z;
    for (let i = 0; i < 9; i++) {
      view[20 + i] = massProps.inertiaBody[i];
      view[29 + i] = massProps.invInertiaBody[i];
    }
  }

  private writeSea(sea: SeaStateConfig): void {
    const view = new Float32Array(this.memBuf(), this.seaPtr, 24);
    const nW = Math.min(4, sea.waves.length);
    view[0] = sea.waveScale;
    view[1] = nW;
    for (let i = 0; i < nW; i++) {
      const w = sea.waves[i];
      const o = 2 + i * 5;
      view[o + 0] = w.dirX;
      view[o + 1] = w.dirY;
      view[o + 2] = w.amplitude;
      view[o + 3] = w.wavelength;
      view[o + 4] = w.phase;
    }
  }

  public uploadHullMesh(mesh: HullMesh): void {
    const vertCount = mesh.positions.length / 3;
    const triCount = mesh.triangleCount;
    const sharpEdges = mesh.edges.filter((e) => e.isSharp);
    const edgeCount = sharpEdges.length;

    this.triCount = triCount;
    if (this.triCpOut.length !== triCount) this.triCpOut = new Float32Array(triCount);
    if (this.triMetricsOut.length !== triCount * 4) this.triMetricsOut = new Float32Array(triCount * 4);

    const posPtr = this.hullPosScratch.ensure(mesh.positions.byteLength);
    const idxPtr = this.mod._ws_alloc(Math.max(4, mesh.indices.byteLength));
    const nbPtr = this.mod._ws_alloc(Math.max(4, mesh.smoothNeighbors.byteLength));
    const edgeIntPtr = this.mod._ws_alloc(Math.max(4, edgeCount * 5 * 4));
    const edgeDihPtr = this.mod._ws_alloc(Math.max(4, edgeCount * 4));

    try {
      const buf = this.memBuf();
      new Float32Array(buf, posPtr, mesh.positions.length).set(mesh.positions);
      new Uint32Array(buf, idxPtr, mesh.indices.length).set(mesh.indices);
      new Int32Array(buf, nbPtr, mesh.smoothNeighbors.length).set(mesh.smoothNeighbors);
      if (edgeCount > 0) {
        const ei = new Int32Array(buf, edgeIntPtr, edgeCount * 5);
        const ed = new Float32Array(buf, edgeDihPtr, edgeCount);
        for (let i = 0; i < edgeCount; i++) {
          const e = sharpEdges[i];
          ei[i * 5 + 0] = e.vA;
          ei[i * 5 + 1] = e.vB;
          ei[i * 5 + 2] = e.triL;
          ei[i * 5 + 3] = e.triR;
          ei[i * 5 + 4] = 1;
          ed[i] = e.dihedralRad;
        }
      }
      this.mod._ws_set_hull_mesh(
        this.handle,
        vertCount,
        triCount,
        edgeCount,
        posPtr,
        idxPtr,
        nbPtr,
        edgeIntPtr,
        edgeDihPtr,
      );
    } finally {
      this.mod._ws_free(idxPtr);
      this.mod._ws_free(nbPtr);
      this.mod._ws_free(edgeIntPtr);
      this.mod._ws_free(edgeDihPtr);
    }
  }

  public updateHullPositions(mesh: HullMesh): void {
    const vertCount = mesh.positions.length / 3;
    const posPtr = this.hullPosScratch.ensure(mesh.positions.byteLength);
    new Float32Array(this.memBuf(), posPtr, mesh.positions.length).set(mesh.positions);
    this.mod._ws_update_hull_positions(this.handle, vertCount, posPtr);
  }

  public setWakeConfig(cfg: KelvinWakeConfig): void {
    this.wakeGridSize = cfg.gridSize;
    const cells = cfg.gridSize * cfg.gridSize;
    if (this.wakePackedOut.length !== cells * 4) this.wakePackedOut = new Float32Array(cells * 4);
    if (this.wakeSurfOut.length !== cells) this.wakeSurfOut = new Float32Array(cells);
    this.mod._ws_set_wake_config(
      this.handle,
      cfg.gridSize,
      cfg.domainSize,
      cfg.depthBands[0],
      cfg.depthBands[1],
      cfg.depthBands[2],
      cfg.viscosity,
      cfg.spongeStrength,
      cfg.spongeStartFrac,
      cfg.kCutoffFrac,
    );
  }

  public uploadSailMesh(sailMesh: BuiltSailMesh): void {
    const vertCount = sailMesh.positions.length / 3;
    const panelCount = sailMesh.panels.length;
    if (this.panelCpOut.length !== panelCount) this.panelCpOut = new Float32Array(panelCount);
    if (this.panelForcesOut.length !== panelCount * 4) this.panelForcesOut = new Float32Array(panelCount * 4);
    if (this.gammasOut.length !== panelCount) this.gammasOut = new Float32Array(panelCount);

    // 1. Upload VLM panel topology
    const posPtr = this.mod._ws_alloc(Math.max(4, sailMesh.positions.byteLength));
    const panPtr = this.mod._ws_alloc(Math.max(4, panelCount * 17 * 4));
    try {
      const buf = this.memBuf();
      if (vertCount > 0) {
        new Float32Array(buf, posPtr, sailMesh.positions.length).set(sailMesh.positions);
      }
      if (panelCount > 0) {
        const pi = new Int32Array(buf, panPtr, panelCount * 17);
        for (let i = 0; i < panelCount; i++) {
          const p = sailMesh.panels[i];
          const o = i * 17;
          pi[o + 0] = p.sailIndex;
          pi[o + 1] = p.iu;
          pi[o + 2] = p.iv;
          pi[o + 3] = p.nu;
          pi[o + 4] = p.nv;
          pi[o + 5] = p.v00;
          pi[o + 6] = p.v10;
          pi[o + 7] = p.v11;
          pi[o + 8] = p.v01;
          pi[o + 9] = p.vMidFoot;
          pi[o + 10] = p.vMidLeech;
          pi[o + 11] = p.vMidHead;
          pi[o + 12] = p.vMidLuff;
          pi[o + 13] = p.vCenter;
          pi[o + 14] = p.upstreamPanel;
          pi[o + 15] = p.isTrailingEdge ? 1 : 0;
          pi[o + 16] = p.isSquare ? 1 : 0;
        }
      }
      this.mod._ws_set_sail_vlm_topology(
        this.handle,
        vertCount,
        panelCount,
        sailMesh.rigWindageArea,
        sailMesh.rigWindageZ,
        vertCount > 0 ? posPtr : 0,
        panelCount > 0 ? panPtr : 0,
      );
    } finally {
      this.mod._ws_free(posPtr);
      this.mod._ws_free(panPtr);
    }

    // 2. Upload XPBD cloth topology if present
    const topo = sailMesh.clothTopology;
    if (!topo || topo.vertCount === 0) {
      this.mod._ws_set_cloth_topology(
        this.handle, 0,
        0, 0, 0, 0, 0, 0, 0, 0, 0,
        0, 0, 0,
        0, 0, 0, 0,
        0, 0, 0, 0,
        0, 0, 0,
        0, 0,
      );
      return;
    }

    if (!sailMesh.velocities || sailMesh.velocities.length !== topo.vertCount * 3) {
      sailMesh.velocities = new Float32Array(topo.vertCount * 3);
    } else {
      sailMesh.velocities.fill(0);
    }

    const V = topo.vertCount;
    const S = topo.sails.length;
    const Cst = topo.cstTris.length;
    const Dist = topo.distConstraints.length;
    const flatTracks = flattenSparTracks(topo);
    const Tr = flatTracks.length;
    const Cab = topo.cables.length;

    const allocs: number[] = [];
    const alloc = (bytes: number): number => {
      const p = this.mod._ws_alloc(Math.max(4, bytes));
      allocs.push(p);
      return p;
    };

    try {
      const pInitPos = alloc(V * 3 * 4);
      const pInitNorm = alloc(V * 3 * 4);
      const pInvMass = alloc(V * 4);
      const pVertArea = alloc(V * 4);
      const pAddedMass = alloc(V * 4);
      const pIsPinned = alloc(V);
      const pVertSail = alloc(V * 2);
      const pVertU = alloc(V * 4);
      const pVertV = alloc(V * 4);

      const pSailInts = alloc(S * 12 * 4);
      const pSailChars = alloc(S * 4);

      const pCstIdx = alloc(Cst * 3 * 4);
      const pCstF = alloc(Cst * 7 * 4);
      const pCstOff = alloc(9 * 4);

      const pDistIdx = alloc(Dist * 2 * 4);
      const pDistF = alloc(Dist * 3 * 4);
      const pDistOff = alloc(7 * 4);

      const pTrackIdx = alloc(Tr * 3 * 4);
      const pTrackF = alloc(Tr * 2 * 4);

      const pCableLens = alloc(Cab * 4);

      const buf = this.memBuf();
      new Float32Array(buf, pInitPos, V * 3).set(sailMesh.positions.subarray(0, V * 3));
      new Float32Array(buf, pInitNorm, V * 3).set(sailMesh.normals.subarray(0, V * 3));
      new Float32Array(buf, pInvMass, V).set(topo.invMass);
      new Float32Array(buf, pVertArea, V).set(topo.vertArea);
      new Float32Array(buf, pAddedMass, V).set(topo.addedMass);
      new Uint8Array(buf, pIsPinned, V).set(topo.isPinned);
      new Uint16Array(buf, pVertSail, V).set(topo.vertSailIdx);
      new Float32Array(buf, pVertU, V).set(topo.vertU);
      new Float32Array(buf, pVertV, V).set(topo.vertV);

      const sailInts = new Int32Array(buf, pSailInts, S * 12);
      const sailChars = new Float32Array(buf, pSailChars, S);
      for (let i = 0; i < S; i++) {
        const sr = topo.sails[i];
        const o = i * 12;
        sailInts[o + 0] = sr.sailIndex;
        sailInts[o + 1] = sr.vertStart;
        sailInts[o + 2] = sr.vertCount;
        sailInts[o + 3] = sr.cNu;
        sailInts[o + 4] = sr.cNv;
        sailInts[o + 5] = sr.vLuffFoot;
        sailInts[o + 6] = sr.vLeechFoot;
        sailInts[o + 7] = sr.vLeechHead;
        sailInts[o + 8] = sr.vLuffHead;
        sailInts[o + 9] = sr.vClew;
        sailInts[o + 10] = sr.loadRouteMode === 'clewAndPeak' ? 2 : sr.loadRouteMode === 'clew' ? 1 : 0;
        sailInts[o + 11] = sr.riggedCornerMask;
        sailChars[i] = sr.charLength;
      }

      const cstIdx = new Int32Array(buf, pCstIdx, Cst * 3);
      const cstF = new Float32Array(buf, pCstF, Cst * 7);
      for (let i = 0; i < Cst; i++) {
        const t = topo.cstTris[i];
        cstIdx[i * 3 + 0] = t.i0;
        cstIdx[i * 3 + 1] = t.i1;
        cstIdx[i * 3 + 2] = t.i2;
        cstF[i * 7 + 0] = t.invDm00;
        cstF[i * 7 + 1] = t.invDm01;
        cstF[i * 7 + 2] = t.invDm10;
        cstF[i * 7 + 3] = t.invDm11;
        cstF[i * 7 + 4] = t.restArea;
        cstF[i * 7 + 5] = t.stretchCompliance;
        cstF[i * 7 + 6] = t.shearCompliance;
      }
      const cstOff = new Int32Array(buf, pCstOff, 9);
      for (let i = 0; i < 9; i++) cstOff[i] = topo.cstColorOffsets[i] ?? Cst;

      const distIdx = new Int32Array(buf, pDistIdx, Dist * 2);
      const distF = new Float32Array(buf, pDistF, Dist * 3);
      for (let i = 0; i < Dist; i++) {
        const d = topo.distConstraints[i];
        distIdx[i * 2 + 0] = d.i0;
        distIdx[i * 2 + 1] = d.i1;
        distF[i * 3 + 0] = d.restLen;
        distF[i * 3 + 1] = d.compliance;
        distF[i * 3 + 2] = d.unilateral;
      }
      const distOff = new Int32Array(buf, pDistOff, 7);
      for (let i = 0; i < 7; i++) distOff[i] = topo.distColorOffsets[i] ?? Dist;

      const trackIdx = new Int32Array(buf, pTrackIdx, Tr * 3);
      const trackF = new Float32Array(buf, pTrackF, Tr * 2);
      for (let i = 0; i < Tr; i++) {
        const tr = flatTracks[i];
        trackIdx[i * 3 + 0] = tr.vertIdx;
        trackIdx[i * 3 + 1] = tr.startVert;
        trackIdx[i * 3 + 2] = tr.endVert;
        trackF[i * 2 + 0] = tr.tFrac;
        trackF[i * 2 + 1] = tr.looseMaxSag;
      }

      const cabLens = new Float32Array(buf, pCableLens, Cab);
      for (let i = 0; i < Cab; i++) cabLens[i] = topo.cables[i].restLen;

      this.mod._ws_set_cloth_topology(
        this.handle,
        V,
        pInitPos,
        pInitNorm,
        pInvMass,
        pVertArea,
        pAddedMass,
        pIsPinned,
        pVertSail,
        pVertU,
        pVertV,
        S,
        pSailInts,
        pSailChars,
        Cst,
        pCstIdx,
        pCstF,
        pCstOff,
        Dist,
        pDistIdx,
        pDistF,
        pDistOff,
        Tr,
        pTrackIdx,
        pTrackF,
        Cab,
        pCableLens,
      );
    } finally {
      for (const p of allocs) this.mod._ws_free(p);
    }
  }

  public syncSailPositions(sailMesh: BuiltSailMesh): void {
    const V = sailMesh.positions.length / 3;
    if (V <= 0) return;
    const pPos = this.mod._ws_alloc(V * 3 * 4);
    const pNorm = this.mod._ws_alloc(V * 3 * 4);
    const hasVel = Boolean(sailMesh.velocities && sailMesh.velocities.length === V * 3);
    const pVel = hasVel ? this.mod._ws_alloc(V * 3 * 4) : 0;
    try {
      const buf = this.memBuf();
      new Float32Array(buf, pPos, V * 3).set(sailMesh.positions);
      new Float32Array(buf, pNorm, V * 3).set(sailMesh.normals);
      if (hasVel && sailMesh.velocities) {
        new Float32Array(buf, pVel, V * 3).set(sailMesh.velocities);
      }
      this.mod._ws_update_sail_positions(this.handle, V, pPos, pVel);
      this.mod._ws_sync_cloth_state(this.handle, pPos, pNorm, pVel);
    } finally {
      this.mod._ws_free(pPos);
      this.mod._ws_free(pNorm);
      if (pVel) this.mod._ws_free(pVel);
    }
  }

  public solvePanelHydro(
    state: RigidBodyState,
    massProps: MassProperties,
    config: PanelHydroConfig = defaultPanelHydroConfig(true),
    vesselLength = 16.0,
  ): PanelHydroResult {
    this.writeStateAndMass(state, massProps);
    this.mod._ws_solve_panel_hydro(
      this.handle,
      config.freeSurfaceMirror ? 1 : 0,
      config.waterLevelZ,
      config.solverIterations,
      config.enableSharpEdgeSeparation ? 1 : 0,
      config.sharpEdgeCd,
      config.wakeLengthFactor,
      vesselLength,
    );

    const buf = this.memBuf();
    const r = new Float64Array(buf, this.resultPtr, 16);
    const activePanelCount = r[13] | 0;
    const kuttaCount = r[14] | 0;

    const cpPtr = this.mod._ws_get_panel_tri_cp_ptr(this.handle);
    if (cpPtr && this.triCount > 0) {
      this.triCpOut.set(new Float32Array(buf, cpPtr, this.triCount));
    } else {
      this.triCpOut.fill(0);
    }

    const kuttaEdges: KuttaWakeEdge[] = new Array(kuttaCount);
    if (kuttaCount > 0) {
      const kPtr = this.mod._ws_get_kutta_edges_ptr(this.handle);
      const kd = new Float32Array(buf, kPtr, kuttaCount * 13);
      for (let i = 0; i < kuttaCount; i++) {
        const o = i * 13;
        kuttaEdges[i] = {
          pA: vec3(kd[o + 0], kd[o + 1], kd[o + 2]),
          pB: vec3(kd[o + 3], kd[o + 4], kd[o + 5]),
          panelL: 0,
          panelR: 0,
          wakeNormal: vec3(kd[o + 6], kd[o + 7], kd[o + 8]),
          wakeDir: vec3(kd[o + 9], kd[o + 10], kd[o + 11]),
          gamma: kd[o + 12],
        };
      }
    }

    return {
      forceWorld: vec3(r[0], r[1], r[2]),
      torqueWorld: vec3(r[3], r[4], r[5]),
      potentialForceWorld: vec3(r[6], r[7], r[8]),
      separationForceWorld: vec3(r[9], r[10], r[11]),
      clrLocalX: r[12],
      activePanelCount,
      kuttaEdges,
      triCp: this.triCpOut,
    };
  }

  public solveAeroVlm(
    state: RigidBodyState,
    massProps: MassProperties,
    wind: WindConfig,
    config: AeroVlmConfig = defaultAeroVlmConfig(true),
    dtWake = 0.0,
    useClothLiveState = true,
  ): AeroResult {
    this.writeStateAndMass(state, massProps);
    this.mod._ws_solve_aero_vlm(
      this.handle,
      wind.trueWindSpeed10,
      wind.trueWindFromRad,
      wind.shearExponent,
      config.freeSurfaceMirror ? 1 : 0,
      config.enableStallSeparation ? 1 : 0,
      config.enableWindShadow ? 1 : 0,
      config.enableRigWindage ? 1 : 0,
      config.enableFreeWake ? 1 : 0,
      config.freeWakeRows,
      config.wakeLength,
      config.solverIterations,
      dtWake,
      useClothLiveState ? 1 : 0,
    );

    const buf = this.memBuf();
    const r = new Float64Array(buf, this.resultPtr, 18);
    const N = r[15] | 0;
    const ribCount = r[16] | 0;

    if (N > 0) {
      const cpPtr = this.mod._ws_get_aero_panel_cp_ptr(this.handle);
      const fPtr = this.mod._ws_get_aero_panel_forces_ptr(this.handle);
      const gPtr = this.mod._ws_get_aero_gammas_ptr(this.handle);
      if (cpPtr) this.panelCpOut.set(new Float32Array(buf, cpPtr, N));
      if (fPtr) this.panelForcesOut.set(new Float32Array(buf, fPtr, N * 4));
      if (gPtr) this.gammasOut.set(new Float32Array(buf, gPtr, N));
    }

    const wakeRibbons: SailWakeRibbon[] = [];
    if (ribCount > 0) {
      const ribLen = this.mod._ws_get_wake_ribbons_floats_len(this.handle);
      const ribPtr = this.mod._ws_get_wake_ribbons_ptr(this.handle);
      if (ribPtr && ribLen > 0) {
        const rd = new Float32Array(buf, ribPtr, ribLen);
        let cur = 0;
        while (cur + 2 <= ribLen) {
          const nPts = rd[cur] | 0;
          const gamma = rd[cur + 1];
          cur += 2;
          const pts = new Array(nPts);
          for (let k = 0; k < nPts && cur + 3 <= ribLen; k++) {
            pts[k] = vec3(rd[cur], rd[cur + 1], rd[cur + 2]);
            cur += 3;
          }
          wakeRibbons.push({ points: pts, gamma });
        }
      }
    }

    return {
      forceWorld: vec3(r[0], r[1], r[2]),
      torqueWorld: vec3(r[3], r[4], r[5]),
      sailForceWorld: vec3(r[6], r[7], r[8]),
      rigWindageForceWorld: vec3(r[9], r[10], r[11]),
      panelCp: this.panelCpOut,
      panelForces: this.panelForcesOut,
      gammas: this.gammasOut,
      apparentWindSpeed: r[12],
      apparentWindAngleRad: r[13],
      attachedFraction: r[14],
      panelCount: N,
      wakeRibbons,
    };
  }

  public stepSailCloth(
    plan: VesselSailPlan,
    trim: SailTrimState,
    sailMesh: BuiltSailMesh,
    state: RigidBodyState,
    massProps: MassProperties,
    externalPanelForces: Float32Array | null,
    dt: number,
    config: SailClothConfig = defaultSailClothConfig(),
  ): SailClothStepResult {
    const topo = sailMesh.clothTopology;
    if (!topo || topo.vertCount === 0) {
      return { totalSheetTensionN: 0, maxClothSpeed: 0, meanDisplacementM: 0, allFinite: true };
    }

    this.writeStateAndMass(state, massProps);

    // 1. Pack per-sail corners
    const S = plan.sails.length;
    const pCorners = this.clothCornersScratch.ensure(S * 12 * 4);
    const cornersView = new Float32Array(this.memBuf(), pCorners, S * 12);
    for (let sIdx = 0; sIdx < S; sIdx++) {
      const c = plan.sails[sIdx].evalCorners(trim);
      const o = sIdx * 12;
      cornersView[o + 0] = c.luffFoot.x;
      cornersView[o + 1] = c.luffFoot.y;
      cornersView[o + 2] = c.luffFoot.z;
      cornersView[o + 3] = c.leechFoot.x;
      cornersView[o + 4] = c.leechFoot.y;
      cornersView[o + 5] = c.leechFoot.z;
      cornersView[o + 6] = c.leechHead.x;
      cornersView[o + 7] = c.leechHead.y;
      cornersView[o + 8] = c.leechHead.z;
      cornersView[o + 9] = c.luffHead.x;
      cornersView[o + 10] = c.luffHead.y;
      cornersView[o + 11] = c.luffHead.z;
    }

    // 2. Pack dynamic cables & mirror anchors onto topo.cables for live WebGPURenderer rigging lines
    const maxCables = topo.cables.length;
    const pCabF = this.clothCableFScratch.ensure(Math.max(1, maxCables) * 5 * 4);
    const pCabI = this.clothCableIScratch.ensure(Math.max(1, maxCables) * 3 * 4);
    const buf1 = this.memBuf();
    const cabF = new Float32Array(buf1, pCabF, Math.max(1, maxCables) * 5);
    const cabI = new Int32Array(buf1, pCabI, Math.max(1, maxCables) * 3);

    let cabCount = 0;
    for (let sIdx = 0; sIdx < S; sIdx++) {
      const sail = plan.sails[sIdx];
      if (!sail.evalRigging || topo.sails[sIdx]?.vertCount === 0) continue;
      const rig = sail.evalRigging(trim);
      for (const c of rig.cables) {
        if (cabCount < maxCables) {
          const tc = topo.cables[cabCount];
          tc.anchor = { ...c.anchor };
          tc.restLen = c.restLen;
          tc.bilateral = Boolean(c.bilateral);
          tc.compliance = c.compliance ?? 6e-7;
          tc.visualBoomFrac = c.visualBoomFrac;

          const fo = cabCount * 5;
          const io = cabCount * 3;
          cabF[fo + 0] = c.anchor.x;
          cabF[fo + 1] = c.anchor.y;
          cabF[fo + 2] = c.anchor.z;
          cabF[fo + 3] = c.restLen;
          cabF[fo + 4] = tc.compliance;

          cabI[io + 0] = tc.vertIdx;
          cabI[io + 1] = tc.bilateral ? 1 : 0;
          cabI[io + 2] = c.corner === 'leechHead' ? 1 : 0;
        }
        cabCount++;
      }
    }
    const usedCables = Math.min(cabCount, maxCables);

    // 3. Pack collision capsules
    if (plan.buildCapsules) {
      topo.capsules = plan.buildCapsules(trim);
    }
    const caps = topo.capsules;
    const capCount = caps.length;
    const pCaps = this.clothCapScratch.ensure(Math.max(1, capCount) * 7 * 4);
    if (capCount > 0) {
      const capView = new Float32Array(this.memBuf(), pCaps, capCount * 7);
      for (let i = 0; i < capCount; i++) {
        const cp = caps[i];
        const o = i * 7;
        capView[o + 0] = cp.p0.x;
        capView[o + 1] = cp.p0.y;
        capView[o + 2] = cp.p0.z;
        capView[o + 3] = cp.p1.x;
        capView[o + 4] = cp.p1.y;
        capView[o + 5] = cp.p1.z;
        capView[o + 6] = cp.radius;
      }
    }

    // 4. Optional external panelForces (null -> uses internal AeroVlmHwy forces with zero copy!)
    let pExtForces = 0;
    if (externalPanelForces && externalPanelForces.length > 0) {
      pExtForces = this.extPanelForcesScratch.ensure(externalPanelForces.byteLength);
      new Float32Array(this.memBuf(), pExtForces, externalPanelForces.length).set(externalPanelForces);
    }

    this.mod._ws_step_sail_cloth(
      this.handle,
      S,
      pCorners,
      usedCables,
      pCabF,
      pCabI,
      capCount,
      pCaps,
      pExtForces,
      dt,
      config.substeps,
      config.aeroRelax,
      config.rayleighDamp,
      config.enableCollisions ? 1 : 0,
    );

    // Copy updated positions, normals & velocities back to sailMesh for WebGPURenderer + buildSpars
    const V = topo.vertCount;
    const buf2 = this.memBuf();
    const posPtr = this.mod._ws_get_cloth_pos_ptr(this.handle);
    const normPtr = this.mod._ws_get_cloth_norm_ptr(this.handle);
    const velPtr = this.mod._ws_get_cloth_vel_ptr(this.handle);
    if (posPtr) sailMesh.positions.set(new Float32Array(buf2, posPtr, V * 3));
    if (normPtr) sailMesh.normals.set(new Float32Array(buf2, normPtr, V * 3));
    if (!sailMesh.velocities || sailMesh.velocities.length !== V * 3) {
      sailMesh.velocities = new Float32Array(V * 3);
    }
    if (velPtr) sailMesh.velocities.set(new Float32Array(buf2, velPtr, V * 3));

    const r = new Float64Array(buf2, this.resultPtr, 4);
    return {
      totalSheetTensionN: r[0],
      maxClothSpeed: r[1],
      meanDisplacementM: r[2],
      allFinite: r[3] > 0.5,
    };
  }

  public stepKelvinWake(
    state: RigidBodyState,
    massProps: MassProperties,
    sea: SeaStateConfig,
    simTime: number,
    dt: number,
  ): Float32Array {
    this.writeStateAndMass(state, massProps);
    this.writeSea(sea);
    this.mod._ws_step_kelvin_wake(this.handle, simTime, dt);
    const ptr = this.mod._ws_get_wake_eta_packed_ptr(this.handle);
    const len = this.wakeGridSize * this.wakeGridSize * 4;
    if (ptr && len > 0) {
      this.wakePackedOut.set(new Float32Array(this.memBuf(), ptr, len));
    }
    return this.wakePackedOut;
  }

  public getWakeEtaSurface(): Float32Array {
    const ptr = this.mod._ws_get_wake_eta_surface_ptr(this.handle);
    const cells = this.wakeGridSize * this.wakeGridSize;
    if (ptr && cells > 0) {
      this.wakeSurfOut.set(new Float32Array(this.memBuf(), ptr, cells));
    }
    return this.wakeSurfOut;
  }

  public computeHydrostatics(
    state: RigidBodyState,
    massProps: MassProperties,
    sea: SeaStateConfig,
    simTime: number,
    damping: HydroDampingConfig,
    writeTriMetrics = false,
  ): HydroResult {
    this.writeStateAndMass(state, massProps);
    this.writeSea(sea);
    this.mod._ws_compute_hydrostatics(
      this.handle,
      simTime,
      damping.enabled ? 1 : 0,
      damping.cnPush,
      damping.cnPull,
      damping.cLinNormal,
      damping.cfTangent,
      damping.cLinTangent,
      damping.wakeEnabled ? 1 : 0,
      damping.longitudinalFormScale,
      writeTriMetrics ? 1 : 0,
    );

    const buf = this.memBuf();
    const r = new Float64Array(buf, this.resultPtr, 18);

    let triMetrics: Float32Array | undefined;
    if (writeTriMetrics && this.triCount > 0) {
      const tmPtr = this.mod._ws_get_hydro_tri_metrics_ptr(this.handle);
      if (tmPtr) {
        this.triMetricsOut.set(new Float32Array(buf, tmPtr, this.triCount * 4));
      }
      triMetrics = this.triMetricsOut;
    }

    return {
      forceWorld: vec3(r[0], r[1], r[2]),
      torqueWorld: vec3(r[3], r[4], r[5]),
      buoyancyForceZ: r[6],
      waveForceWorld: vec3(r[7], r[8], r[9]),
      viscousDragN: r[10],
      submergedVolume: r[11],
      wettedArea: r[12],
      centerOfBuoyancyWorld: vec3(r[13], r[14], r[15]),
      submergedTriCount: r[16] | 0,
      triMetrics,
    };
  }

  public stepRigidBodyStabilized(
    state: RigidBodyState,
    massProps: MassProperties,
    totalForce: { x: number; y: number; z: number },
    totalTorque: { x: number; y: number; z: number },
    dt: number,
  ): void {
    this.writeStateAndMass(state, massProps);
    this.mod._ws_step_rigid_body_stabilized(
      this.handle,
      totalForce.x,
      totalForce.y,
      totalForce.z,
      totalTorque.x,
      totalTorque.y,
      totalTorque.z,
      dt,
    );
    const v = new Float64Array(this.memBuf(), this.statePtr, 16);
    state.posCG.x = v[0];
    state.posCG.y = v[1];
    state.posCG.z = v[2];
    state.quat.x = v[3];
    state.quat.y = v[4];
    state.quat.z = v[5];
    state.quat.w = v[6];
    state.velCG.x = v[7];
    state.velCG.y = v[8];
    state.velCG.z = v[9];
    state.angMom.x = v[10];
    state.angMom.y = v[11];
    state.angMom.z = v[12];
    state.omega.x = v[13];
    state.omega.y = v[14];
    state.omega.z = v[15];
  }
}
