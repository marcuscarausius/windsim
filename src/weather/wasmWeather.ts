/**
 * TypeScript / WebAssembly SIMD128 (+ optional 4-worker Pthreads) bridge for WindSim's
 * portable C++17 + Google Highway 12-level Global NWP Weather Engine.
 *
 * Key invariants:
 *   - Separate WASM bundle (public/wasm/windsim_weather_{st,mt}.{mjs,wasm}) from sailboat physics.
 *   - Fixed 256 MB SharedArrayBuffer for MT builds so C96 x 12 fits with zero memory growth.
 *   - Non-literal URL resolution so Vite never duplicates public/wasm/ into dist/assets/.
 *   - All WebGPU upload arrays (surf2d, diag2d, state3d, cellGeom, visualElev) are copied out of
 *     SharedArrayBuffer-backed WASM memory into persistent non-shared JS Float32Arrays before
 *     device.queue.writeBuffer().
 */

import { CELL_GEOM_FLOATS, CubedSphereGrid } from './cubedSphere';
import {
  DIAG2D_FLOATS,
  GlobalDiagnosticsSummary,
  NwpCpuSolver,
  NwpOptions,
  STATE3D_FLOATS,
  SURF2D_FLOATS,
} from './nwpCpu';
import { GridResolution, NUM_LEVELS, PlanetParams } from './planetConfig';
import { GeneratedPlanetSurface } from './planetGenerator';

export interface WindSimWeatherWasmModule {
  wasmMemory: WebAssembly.Memory;
  UTF8ToString(ptr: number): string;

  _ws_nwp_alloc(bytes: number): number;
  _ws_nwp_free(ptr: number): void;
  _ws_nwp_set_num_threads(n: number): void;
  _ws_nwp_get_num_threads(): number;
  _ws_nwp_get_ready_workers(): number;
  _ws_nwp_get_target_name(): number;
  _ws_nwp_is_multithreaded(): number;

  _ws_nwp_create(): number;
  _ws_nwp_destroy(h: number): void;
  _ws_nwp_get_params_buf(h: number): number;
  _ws_nwp_get_summary_buf(h: number): number;
  _ws_nwp_get_geo_buf(h: number): number;
  _ws_nwp_get_sample_buf(h: number): number;

  _ws_nwp_build_grid(
    h: number,
    N: number,
    dtDynOverride: number,
    physicsInterval: number,
    enablePhysics: number,
    enableHyperdiff: number,
  ): number;
  _ws_nwp_update_params(h: number): void;
  _ws_nwp_generate_planet(h: number): void;
  _ws_nwp_import_surface(
    h: number,
    elevPtr: number,
    landPtr: number,
    albedoPtr: number,
    z0Ptr: number,
    visElevPtr: number,
  ): void;
  _ws_nwp_init_realistic_climate(h: number): void;
  _ws_nwp_init_isothermal_rest(h: number, tIso: number): void;
  _ws_nwp_init_williamson2(h: number, u0: number): void;
  _ws_nwp_import_state_aos(
    h: number,
    state3dPtr: number,
    surf2dPtr: number,
    oceanMixPtr: number,
    diag2dPtr: number,
    simTimeSec: number,
    stepCount: number,
  ): void;

  _ws_nwp_step_many(h: number, numSteps: number): number;
  _ws_nwp_pack_render_2d(h: number): void;
  _ws_nwp_pack_render_3d(h: number): void;
  _ws_nwp_pack_cell_geom(h: number): void;

  _ws_nwp_get_surf2d_ptr(h: number): number;
  _ws_nwp_get_diag2d_ptr(h: number): number;
  _ws_nwp_get_state3d_ptr(h: number): number;
  _ws_nwp_get_cell_geom_ptr(h: number): number;
  _ws_nwp_get_visual_elev_ptr(h: number): number;
  _ws_nwp_get_elev_ptr(h: number): number;
  _ws_nwp_get_land_frac_ptr(h: number): number;
  _ws_nwp_get_ocean_mix_ptr(h: number): number;

  _ws_nwp_compute_summary(h: number): void;
  _ws_nwp_get_sim_time(h: number): number;
  _ws_nwp_get_step_count(h: number): number;
  _ws_nwp_get_dt_dyn(h: number): number;
  _ws_nwp_get_nu4(h: number): number;

  _ws_nwp_serialize_checkpoint(h: number): number;
  _ws_nwp_deserialize_checkpoint(h: number, ptr: number, len: number): number;
  _ws_nwp_extract_local_stencil(h: number, latRad: number, lonRad: number, halfWidth: number): number;
  _ws_nwp_export_owner_slab(h: number): number;
  _ws_nwp_get_io_buf_ptr(h: number): number;
  _ws_nwp_sample_weather(h: number, latRad: number, lonRad: number, includeSquall: number): void;
}

export interface WasmWeatherLoadOptions {
  forceSingleThread?: boolean;
  forceMultiThread?: boolean;
  threads?: number;
  wasmBaseUrl?: string;
}

export interface WasmWeatherSample {
  u10EastMs: number;
  v10NorthMs: number;
  windSpeed10Ms: number;
  windFromRad: number;
  gustBoostMs: number;
  mslpPa: number;
  pTendPaHr: number;
  t2mK: number;
  tSfcK: number;
  precipMmDay: number;
  cloudFrac: number;
  cape: number;
  cin: number;
  stormIdx: number;
  omega700: number;
  deepShearMs: number;
  landFrac: number;
  elevM: number;
  seaWaveHsM: number;
  seaWaveTpS: number;
  seaWaveDirRad: number;
}

export interface WasmGeoSummary {
  actualOceanFraction: number;
  maxVisualElevM: number;
  continentCountActual: number;
  islandCountActual: number;
  landmassCount: number;
  landSpreadScore: number;
  northLandFraction: number;
  latLandBins: Float32Array;
}

export class WasmWeatherRuntime {
  public readonly mod: WindSimWeatherWasmModule;
  public readonly targetName: string;
  public readonly isMultiThreaded: boolean;
  public readonly numThreads: number;

  constructor(mod: WindSimWeatherWasmModule, threads: number) {
    this.mod = mod;
    this.targetName = mod.UTF8ToString(mod._ws_nwp_get_target_name());
    this.isMultiThreaded = mod._ws_nwp_is_multithreaded() !== 0;
    if (this.isMultiThreaded && threads > 1) {
      mod._ws_nwp_set_num_threads(threads);
    }
    this.numThreads = mod._ws_nwp_get_num_threads();
  }

  public get readyWorkers(): number {
    return this.mod._ws_nwp_get_ready_workers();
  }

  public get label(): string {
    const tgt = this.targetName.toUpperCase() === 'WASM' ? 'SIMD128' : this.targetName;
    return this.isMultiThreaded
      ? `WASM ${tgt} (${this.numThreads}T)`
      : `WASM ${tgt} (1T)`;
  }

  public get shortLabel(): string {
    return this.isMultiThreaded ? `WASM ${this.numThreads}T` : 'WASM 1T';
  }

  public createEngine(): WasmWeatherEngine {
    return new WasmWeatherEngine(this);
  }
}

let cachedDefaultWeatherRuntime: Promise<WasmWeatherRuntime> | null = null;

export function canUseMultiThreadedWeatherWasm(): boolean {
  if (typeof globalThis.SharedArrayBuffer === 'undefined') return false;
  if (typeof window !== 'undefined') {
    return Boolean(window.crossOriginIsolated);
  }
  return true;
}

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
      // Restricted context: stay on 1T WASM SIMD128
    });
}

export async function loadWasmWeatherRuntime(
  opts: WasmWeatherLoadOptions = {},
): Promise<WasmWeatherRuntime> {
  const isDefault =
    !opts.forceSingleThread &&
    !opts.forceMultiThread &&
    opts.threads === undefined &&
    opts.wasmBaseUrl === undefined;
  if (isDefault && cachedDefaultWeatherRuntime) {
    return cachedDefaultWeatherRuntime;
  }

  const doLoad = async (): Promise<WasmWeatherRuntime> => {
    const isBrowser = typeof window !== 'undefined' && typeof document !== 'undefined';
    if (isBrowser && !opts.forceSingleThread) {
      ensureCoiServiceWorkerForStaticHosts();
    }
    const wantMt = opts.forceSingleThread
      ? false
      : opts.forceMultiThread
        ? true
        : isBrowser
          ? canUseMultiThreadedWeatherWasm()
          : false; // Default to ST in Node/Vitest unless forceMultiThread requested

    const hwThreads = isBrowser
      ? Math.max(1, Math.min(4, navigator.hardwareConcurrency || 4))
      : 4;
    const requestedThreads = wantMt ? Math.max(1, Math.min(4, opts.threads ?? hwThreads)) : 1;

    const loadVariant = async (mt: boolean): Promise<WasmWeatherRuntime> => {
      const fileName = mt ? 'windsim_weather_mt.mjs' : 'windsim_weather_st.mjs';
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
        default: (arg?: Record<string, unknown>) => Promise<WindSimWeatherWasmModule>;
      };
      const mod = await imported.default();
      return new WasmWeatherRuntime(mod, mt ? requestedThreads : 1);
    };

    if (wantMt) {
      try {
        return await loadVariant(true);
      } catch (err) {
        console.warn('[WindSim Weather WASM] MT pthreads load failed; falling back to 1T SIMD128:', err);
        return await loadVariant(false);
      }
    }
    return await loadVariant(false);
  };

  const promise = doLoad();
  if (isDefault) {
    cachedDefaultWeatherRuntime = promise.catch((err) => {
      cachedDefaultWeatherRuntime = null;
      throw err;
    });
  }
  return promise;
}

class WasmWeatherScratch {
  private ptr = 0;
  private capBytes = 0;
  constructor(private readonly mod: WindSimWeatherWasmModule) {}

  public ensure(bytes: number): number {
    const need = Math.max(16, bytes);
    if (need > this.capBytes) {
      if (this.ptr !== 0) this.mod._ws_nwp_free(this.ptr);
      this.capBytes = Math.max(need, this.capBytes * 2);
      this.ptr = this.mod._ws_nwp_alloc(this.capBytes);
    }
    return this.ptr;
  }

  public free(): void {
    if (this.ptr !== 0) {
      this.mod._ws_nwp_free(this.ptr);
      this.ptr = 0;
      this.capBytes = 0;
    }
  }
}

/**
 * High-performance bridge to one C++17 + Google Highway 12-level Global NWP solver instance.
 * Maintains persistent non-shared JS Float32Array upload buffers for safe WebGPU writeBuffer().
 */
export class WasmWeatherEngine {
  public readonly runtime: WasmWeatherRuntime;
  private readonly mod: WindSimWeatherWasmModule;
  private handle: number;
  private destroyed = false;

  public gridN = 0;
  public numCells = 0;
  public dtDyn = 110.0;
  public physicsInterval = 3;

  // Persistent non-shared JS buffers (safe for WebGPU queue.writeBuffer even in SAB MT mode!)
  public surf2dOut = new Float32Array(0);
  public diag2dOut = new Float32Array(0);
  public state3dOut = new Float32Array(0);
  public cellGeomOut = new Float32Array(0);
  public visualElevOut = new Float32Array(0);

  private readonly uploadScratch: WasmWeatherScratch;

  constructor(runtime: WasmWeatherRuntime) {
    this.runtime = runtime;
    this.mod = runtime.mod;
    this.handle = this.mod._ws_nwp_create();
    this.uploadScratch = new WasmWeatherScratch(this.mod);
  }

  private assertAlive(): void {
    if (this.destroyed || this.handle === 0) {
      throw new Error('WasmWeatherEngine has been destroyed');
    }
  }

  public destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.uploadScratch.free();
    if (this.handle !== 0) {
      this.mod._ws_nwp_destroy(this.handle);
      this.handle = 0;
    }
  }

  private writeParamsToWasm(p: PlanetParams): void {
    const ptr = this.mod._ws_nwp_get_params_buf(this.handle);
    const view = new Float64Array(this.mod.wasmMemory.buffer, ptr, 24);
    view[0] = p.seed;
    view[1] = p.radiusM;
    view[2] = p.dayLengthSec;
    view[3] = p.yearDays;
    view[4] = p.axialTiltDeg;
    view[5] = p.solarConstant;
    view[6] = p.oceanMixedLayerM;
    view[7] = p.autoScaleOceanDepth ? 1 : 0;
    view[8] = p.oceanFraction;
    view[9] = p.maxMountainM;
    view[10] = p.numPlates;
    view[11] = p.continentCount;
    view[12] = p.continentSpread;
    view[13] = p.coastRoughness;
    view[14] = p.islandDensity;
    view[15] = p.islandArcStrength;
    view[16] = p.islandScale;
    view[17] = p.diurnalCycle ? 1 : 0;
    view[18] = p.initialDayOfYear;
  }

  public buildGrid(res: GridResolution | number, params: PlanetParams, opts: NwpOptions = {}): void {
    this.assertAlive();
    this.writeParamsToWasm(params);
    const dtOverride = opts.dtDyn ?? 0.0;
    const physInt = Math.max(1, opts.physicsInterval ?? 3);
    const enPhys = opts.enablePhysics ?? true ? 1 : 0;
    const enHyper = opts.enableHyperdiff ?? true ? 1 : 0;

    const cells = this.mod._ws_nwp_build_grid(
      this.handle,
      res,
      dtOverride,
      physInt,
      enPhys,
      enHyper,
    );
    if (cells <= 0) {
      throw new Error(`WASM weather buildGrid failed for C${res}`);
    }
    this.gridN = res;
    this.numCells = cells;
    this.dtDyn = this.mod._ws_nwp_get_dt_dyn(this.handle);
    this.physicsInterval = physInt;

    if (this.surf2dOut.length !== cells * SURF2D_FLOATS) {
      this.surf2dOut = new Float32Array(cells * SURF2D_FLOATS);
      this.diag2dOut = new Float32Array(cells * DIAG2D_FLOATS);
      this.visualElevOut = new Float32Array(cells);
    }
  }

  public updateParams(params: PlanetParams): void {
    this.assertAlive();
    this.writeParamsToWasm(params);
    this.mod._ws_nwp_update_params(this.handle);
  }

  public generatePlanetSurface(params?: PlanetParams): WasmGeoSummary {
    this.assertAlive();
    if (params) this.writeParamsToWasm(params);
    this.mod._ws_nwp_generate_planet(this.handle);

    const gPtr = this.mod._ws_nwp_get_geo_buf(this.handle);
    const gv = new Float64Array(this.mod.wasmMemory.buffer, gPtr, 32);
    const latBins = new Float32Array(18);
    for (let i = 0; i < 18; i++) latBins[i] = gv[7 + i];

    const vPtr = this.mod._ws_nwp_get_visual_elev_ptr(this.handle);
    this.visualElevOut.set(new Float32Array(this.mod.wasmMemory.buffer, vPtr, this.numCells));

    return {
      actualOceanFraction: gv[0],
      maxVisualElevM: gv[1],
      continentCountActual: Math.round(gv[2]),
      islandCountActual: Math.round(gv[3]),
      landmassCount: Math.round(gv[4]),
      landSpreadScore: gv[5],
      northLandFraction: gv[6],
      latLandBins: latBins,
    };
  }

  public importSurfaceFromGrid(grid: CubedSphereGrid, surface?: GeneratedPlanetSurface): void {
    this.assertAlive();
    const n = this.numCells;
    const totalFloats = n * 5;
    const basePtr = this.uploadScratch.ensure(totalFloats * 4);
    const dst = new Float32Array(this.mod.wasmMemory.buffer, basePtr, totalFloats);

    for (let c = 0; c < n; c++) {
      const b = c * CELL_GEOM_FLOATS;
      dst[0 * n + c] = grid.cellGeom[b + 12];
      dst[1 * n + c] = grid.cellGeom[b + 13];
      dst[2 * n + c] = grid.cellGeom[b + 14];
      dst[3 * n + c] = grid.cellGeom[b + 15];
      dst[4 * n + c] = surface ? surface.visualElevM[c] : grid.cellGeom[b + 12];
    }
    this.mod._ws_nwp_import_surface(
      this.handle,
      basePtr,
      basePtr + n * 4,
      basePtr + 2 * n * 4,
      basePtr + 3 * n * 4,
      basePtr + 4 * n * 4,
    );
    if (surface) {
      this.visualElevOut.set(surface.visualElevM);
    }
  }

  public initRealisticClimate(): void {
    this.assertAlive();
    this.mod._ws_nwp_init_realistic_climate(this.handle);
  }

  public initIsothermalRest(tIso = 288.0): void {
    this.assertAlive();
    this.mod._ws_nwp_init_isothermal_rest(this.handle, tIso);
  }

  public initWilliamson2(u0 = 30.0): void {
    this.assertAlive();
    this.mod._ws_nwp_init_williamson2(this.handle, u0);
  }

  public uploadFromCpu(cpu: NwpCpuSolver, surface?: GeneratedPlanetSurface): void {
    this.assertAlive();
    this.importSurfaceFromGrid(cpu.grid, surface);
    const n = this.numCells;
    const n3 = n * NUM_LEVELS * STATE3D_FLOATS;
    const n2 = n * SURF2D_FLOATS;
    const nO = n;
    const nD = n * DIAG2D_FLOATS;
    const totalFloats = n3 + n2 + nO + nD;

    const basePtr = this.uploadScratch.ensure(totalFloats * 4);
    const mem = new Float32Array(this.mod.wasmMemory.buffer, basePtr, totalFloats);
    let off = 0;
    mem.set(cpu.state3d, off);
    const pState = basePtr + off * 4;
    off += n3;
    mem.set(cpu.surf2d, off);
    const pSurf = basePtr + off * 4;
    off += n2;
    mem.set(cpu.oceanMixDepth, off);
    const pOcn = basePtr + off * 4;
    off += nO;
    mem.set(cpu.diag2d, off);
    const pDiag = basePtr + off * 4;

    this.mod._ws_nwp_import_state_aos(
      this.handle,
      pState,
      pSurf,
      pOcn,
      pDiag,
      cpu.simTimeSec,
      cpu.stepCount,
    );
  }

  public uploadStateAoS(
    state3d: Float32Array,
    surf2d: Float32Array,
    oceanMix: Float32Array | null,
    diag2d: Float32Array,
    simTimeSec: number,
    stepCount: number,
  ): void {
    this.assertAlive();
    const n = this.numCells;
    const n3 = state3d.length;
    const n2 = surf2d.length;
    const nO = oceanMix ? oceanMix.length : 0;
    const nD = diag2d.length;
    const totalFloats = n3 + n2 + nO + nD;

    const basePtr = this.uploadScratch.ensure(totalFloats * 4);
    const mem = new Float32Array(this.mod.wasmMemory.buffer, basePtr, totalFloats);
    let off = 0;
    mem.set(state3d, off);
    const pState = basePtr + off * 4;
    off += n3;
    mem.set(surf2d, off);
    const pSurf = basePtr + off * 4;
    off += n2;
    let pOcn = 0;
    if (oceanMix && nO === n) {
      mem.set(oceanMix, off);
      pOcn = basePtr + off * 4;
      off += nO;
    }
    mem.set(diag2d, off);
    const pDiag = basePtr + off * 4;

    this.mod._ws_nwp_import_state_aos(
      this.handle,
      pState,
      pSurf,
      pOcn,
      pDiag,
      simTimeSec,
      stepCount,
    );
  }

  public stepMany(numSteps: number): boolean {
    this.assertAlive();
    return this.mod._ws_nwp_step_many(this.handle, numSteps) !== 0;
  }

  public get simTimeSec(): number {
    return this.destroyed ? 0 : this.mod._ws_nwp_get_sim_time(this.handle);
  }

  public get stepCount(): number {
    return this.destroyed ? 0 : this.mod._ws_nwp_get_step_count(this.handle);
  }

  public get nu4(): number {
    return this.destroyed ? 0 : this.mod._ws_nwp_get_nu4(this.handle);
  }

  /**
   * Pack surface & 2D diagnostics into persistent non-shared JS Float32Arrays
   * (~1.96 MB at C64) ready for WebGPU upload.
   */
  public packRender2D(): { surf2d: Float32Array; diag2d: Float32Array } {
    this.assertAlive();
    this.mod._ws_nwp_pack_render_2d(this.handle);
    const sPtr = this.mod._ws_nwp_get_surf2d_ptr(this.handle);
    const dPtr = this.mod._ws_nwp_get_diag2d_ptr(this.handle);
    this.surf2dOut.set(
      new Float32Array(this.mod.wasmMemory.buffer, sPtr, this.numCells * SURF2D_FLOATS),
    );
    this.diag2dOut.set(
      new Float32Array(this.mod.wasmMemory.buffer, dPtr, this.numCells * DIAG2D_FLOATS),
    );
    return { surf2d: this.surf2dOut, diag2d: this.diag2dOut };
  }

  /**
   * Pack full 12-level 3D state into persistent non-shared JS Float32Array
   * (~7.5 MB at C64). Call only when upper-air wind slider is active or for parity checks!
   */
  public packRender3D(): Float32Array {
    this.assertAlive();
    this.mod._ws_nwp_pack_render_3d(this.handle);
    const len = this.numCells * NUM_LEVELS * STATE3D_FLOATS;
    if (this.state3dOut.length !== len) {
      this.state3dOut = new Float32Array(len);
    }
    const ptr = this.mod._ws_nwp_get_state3d_ptr(this.handle);
    this.state3dOut.set(new Float32Array(this.mod.wasmMemory.buffer, ptr, len));
    return this.state3dOut;
  }

  public packCellGeom(): Float32Array {
    this.assertAlive();
    this.mod._ws_nwp_pack_cell_geom(this.handle);
    const len = this.numCells * CELL_GEOM_FLOATS;
    if (this.cellGeomOut.length !== len) {
      this.cellGeomOut = new Float32Array(len);
    }
    const ptr = this.mod._ws_nwp_get_cell_geom_ptr(this.handle);
    this.cellGeomOut.set(new Float32Array(this.mod.wasmMemory.buffer, ptr, len));
    return this.cellGeomOut;
  }

  public getElevArray(): Float32Array {
    this.assertAlive();
    const out = new Float32Array(this.numCells);
    const ptr = this.mod._ws_nwp_get_elev_ptr(this.handle);
    out.set(new Float32Array(this.mod.wasmMemory.buffer, ptr, this.numCells));
    return out;
  }

  public getLandFracArray(): Float32Array {
    this.assertAlive();
    const out = new Float32Array(this.numCells);
    const ptr = this.mod._ws_nwp_get_land_frac_ptr(this.handle);
    out.set(new Float32Array(this.mod.wasmMemory.buffer, ptr, this.numCells));
    return out;
  }

  public getOceanMixArray(): Float32Array {
    this.assertAlive();
    const out = new Float32Array(this.numCells);
    const ptr = this.mod._ws_nwp_get_ocean_mix_ptr(this.handle);
    out.set(new Float32Array(this.mod.wasmMemory.buffer, ptr, this.numCells));
    return out;
  }

  public computeSummary(): GlobalDiagnosticsSummary {
    this.assertAlive();
    this.mod._ws_nwp_compute_summary(this.handle);
    const ptr = this.mod._ws_nwp_get_summary_buf(this.handle);
    const v = new Float64Array(this.mod.wasmMemory.buffer, ptr, 24);
    return {
      simTimeSec: v[0],
      dayOfYear: v[1],
      hourOfDay: v[2],
      declDeg: v[3],
      totalMassKg: v[4],
      minMslpHpa: v[5],
      maxMslpHpa: v[6],
      maxWind10Kt: v[7],
      tropicsMinMslpHpa: v[8],
      tropicsMaxMslpHpa: v[9],
      tropicsMaxWind10Kt: v[10],
      highLatMinMslpHpa: v[11],
      highLatMaxMslpHpa: v[12],
      highLatMaxWind10Kt: v[13],
      meanTemp2mC: v[14],
      maxCape: v[15],
      itczLatDeg: v[16],
      meanTradeU10Ms: v[17],
      meanMidLatU10Ms: v[18],
      hasNonFinite: v[19] !== 0,
    };
  }

  public serializeCheckpoint(): Uint8Array {
    this.assertAlive();
    const len = this.mod._ws_nwp_serialize_checkpoint(this.handle);
    if (len === 0) return new Uint8Array(0);
    const ptr = this.mod._ws_nwp_get_io_buf_ptr(this.handle);
    const out = new Uint8Array(len);
    out.set(new Uint8Array(this.mod.wasmMemory.buffer, ptr, len));
    return out;
  }

  public deserializeCheckpoint(bytes: Uint8Array): boolean {
    this.assertAlive();
    if (bytes.byteLength === 0) return false;
    const ptr = this.uploadScratch.ensure(bytes.byteLength);
    new Uint8Array(this.mod.wasmMemory.buffer, ptr, bytes.byteLength).set(bytes);
    const ok = this.mod._ws_nwp_deserialize_checkpoint(this.handle, ptr, bytes.byteLength) !== 0;
    if (ok) {
      this.dtDyn = this.mod._ws_nwp_get_dt_dyn(this.handle);
    }
    return ok;
  }

  public extractLocalStencil(latRad: number, lonRad: number, halfWidth = 1): Uint8Array {
    this.assertAlive();
    const len = this.mod._ws_nwp_extract_local_stencil(this.handle, latRad, lonRad, halfWidth);
    if (len === 0) return new Uint8Array(0);
    const ptr = this.mod._ws_nwp_get_io_buf_ptr(this.handle);
    const out = new Uint8Array(len);
    out.set(new Uint8Array(this.mod.wasmMemory.buffer, ptr, len));
    return out;
  }

  public exportOwnerGlobalSlab(): Uint8Array {
    this.assertAlive();
    const len = this.mod._ws_nwp_export_owner_slab(this.handle);
    if (len === 0) return new Uint8Array(0);
    const ptr = this.mod._ws_nwp_get_io_buf_ptr(this.handle);
    const out = new Uint8Array(len);
    out.set(new Uint8Array(this.mod.wasmMemory.buffer, ptr, len));
    return out;
  }

  public sampleWeather(latRad: number, lonRad: number, includeSquall = true): WasmWeatherSample {
    this.assertAlive();
    this.mod._ws_nwp_sample_weather(this.handle, latRad, lonRad, includeSquall ? 1 : 0);
    const ptr = this.mod._ws_nwp_get_sample_buf(this.handle);
    const v = new Float32Array(this.mod.wasmMemory.buffer, ptr, 24);
    return {
      u10EastMs: v[0],
      v10NorthMs: v[1],
      windSpeed10Ms: v[2],
      windFromRad: v[3],
      gustBoostMs: v[4],
      mslpPa: v[5],
      pTendPaHr: v[6],
      t2mK: v[7],
      tSfcK: v[8],
      precipMmDay: v[9],
      cloudFrac: v[10],
      cape: v[11],
      cin: v[12],
      stormIdx: v[13],
      omega700: v[14],
      deepShearMs: v[15],
      landFrac: v[16],
      elevM: v[17],
      seaWaveHsM: v[18],
      seaWaveTpS: v[19],
      seaWaveDirRad: v[20],
    };
  }
}
