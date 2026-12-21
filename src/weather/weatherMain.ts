/**
 * Standalone entry point for WindSim's Global NWP Weather Simulation Demo (weather.html).
 *
 * Orchestrates a two-stage interactive workflow across three selectable compute backends:
 *   - GPU (WGSL):  Zero-copy WebGPU compute shaders (highest desktop fast-forward speed)
 *   - WASM (Hwy):  Portable C++17 + Google Highway WASM SIMD128 (4T Pthreads / 1T fallback)
 *                  with selective slot-0 WebGPU uploads (zero GPU NWP compute passes)
 *   - CPU Ref:     TypeScript Float64 reference solver
 *
 * Stages:
 *   1. Planet Setup & Landmass Preview — instant 3D cubed-sphere terrain/bathymetry
 *      preview while adjusting Seed, Axial Tilt, Grid (C48/C64/C96), and Ocean Coverage.
 *   2. Atmosphere Simulation — builds the 12-level NWP solver on the active backend,
 *      spins up global weather, renders overlays + GPU wind streamlines, and drives
 *      live zonal climate profiling, click-to-probe telemetry & 3-way CPU·WASM·GPU parity.
 */

import { Vec3 } from '../math/vec3';
import {
  CELL_GEOM_FLOATS,
  CubedSphereGrid,
  buildCubedSphereGrid,
  unitVecToCellIndex,
} from './cubedSphere';
import {
  DEFAULT_STREAMLINES,
  DEFAULT_STREAMLINE_LENGTH,
  GlobeRenderOptions,
  GlobeRenderer,
} from './globeRenderer';
import {
  applyGeographyToGrid,
  decodeWsckCheckpoint,
  encodeWsckCheckpoint,
  extractStaticGeography,
  isUiGridResolution,
} from './nwpCheckpoint';
import {
  DIAG2D_FLOATS,
  NwpCpuSolver,
  STATE3D_FLOATS,
  SURF2D_FLOATS,
  summarizeGlobalState,
} from './nwpCpu';
import { NwpGpuSolver } from './nwpGpu';
import {
  GridResolution,
  NUM_LEVELS,
  PlanetParams,
  computeSunDirection,
  createDefaultPlanetParams,
} from './planetConfig';
import { GeneratedPlanetSurface, generatePlanetSurface } from './planetGenerator';
import {
  RemoteControlCommand,
  RemoteServerStatus,
  RemoteWeatherClient,
} from './remoteWeatherClient';
import {
  WasmWeatherEngine,
  WasmWeatherRuntime,
  loadWasmWeatherRuntime,
} from './wasmWeather';
import {
  WeatherBackend,
  WeatherHudController,
  WeatherProbeData,
  ZonalProfileData,
} from './weatherHud';

const COMPASS_16 = [
  'N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE',
  'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW',
];

function degToCompass(deg: number): string {
  const idx = Math.round((((deg % 360) + 360) % 360) / 22.5) % 16;
  return COMPASS_16[idx];
}

function computeZonalProfile(
  grid: CubedSphereGrid,
  diag2d: Float32Array,
  declDeg: number,
  itczLatDeg: number,
): ZonalProfileData {
  const bins = 36; // 5-degree latitude bands from -90 to +90
  const latDegs = new Float32Array(bins);
  const uSum = new Float64Array(bins);
  const pSum = new Float64Array(bins);
  const cSum = new Float64Array(bins);
  const wSum = new Float64Array(bins);

  for (let b = 0; b < bins; b++) {
    latDegs[b] = -87.5 + b * 5.0;
  }

  for (let c = 0; c < grid.numCells; c++) {
    const latD = (grid.latRad[c] * 180.0) / Math.PI;
    const b = Math.max(0, Math.min(bins - 1, Math.floor((latD + 90.0) / 5.0)));
    const area = grid.areaM2[c];
    const cBase = c * CELL_GEOM_FLOATS;
    const dBase = c * DIAG2D_FLOATS;

    const uEast =
      diag2d[dBase + 0] * grid.cellGeom[cBase + 4] +
      diag2d[dBase + 1] * grid.cellGeom[cBase + 5] +
      diag2d[dBase + 2] * grid.cellGeom[cBase + 6];

    uSum[b] += uEast * area;
    pSum[b] += diag2d[dBase + 7] * area;
    cSum[b] += diag2d[dBase + 4] * area;
    wSum[b] += area;
  }

  const u10Ms = new Float32Array(bins);
  const precipMmDay = new Float32Array(bins);
  const cape = new Float32Array(bins);
  for (let b = 0; b < bins; b++) {
    if (wSum[b] > 0) {
      u10Ms[b] = uSum[b] / wSum[b];
      precipMmDay[b] = pSum[b] / wSum[b];
      cape[b] = cSum[b] / wSum[b];
    }
  }
  return { latDegs, u10Ms, precipMmDay, cape, declDeg, itczLatDeg };
}

function buildPreviewProbeData(
  probeDir: Vec3,
  grid: CubedSphereGrid,
  surface: GeneratedPlanetSurface,
): WeatherProbeData {
  const c = unitVecToCellIndex(probeDir.x, probeDir.y, probeDir.z, grid.N);
  const latDeg = (grid.latRad[c] * 180.0) / Math.PI;
  const lonDeg = (grid.lonRad[c] * 180.0) / Math.PI;
  const isLand = surface.landFrac[c] >= 0.5;
  const elevM = surface.visualElevM[c];
  return {
    latDeg,
    lonDeg,
    isLand,
    elevM,
    hasAtmosphere: false,
    wind10Kt: 0,
    windFromDeg: 0,
    windCompass: 'N',
    gustBoostKt: 0,
    mslpHpa: 1013.25,
    baroHpaHr: 0,
    t2mC: 15,
    tSfcC: 15,
    cape: 0,
    cin: 0,
    stormProbPct: 0,
    precipMmDay: 0,
    cloudPct: 0,
    localSolarHr: 12,
    soilWetPct: 0,
  };
}

function buildProbeData(
  probeDir: Vec3,
  grid: CubedSphereGrid,
  surface: GeneratedPlanetSurface,
  surf2d: Float32Array,
  diag2d: Float32Array,
  simTimeSec: number,
  params: PlanetParams,
): WeatherProbeData {
  const c = unitVecToCellIndex(probeDir.x, probeDir.y, probeDir.z, grid.N);
  const cBase = c * CELL_GEOM_FLOATS;
  const sBase = c * SURF2D_FLOATS;
  const dBase = c * DIAG2D_FLOATS;

  const latDeg = (grid.latRad[c] * 180.0) / Math.PI;
  const lonDeg = (grid.lonRad[c] * 180.0) / Math.PI;
  const isLand = grid.cellGeom[cBase + 13] >= 0.5;
  const elevM = Math.max(0, surface.visualElevM[c]);

  const u10x = diag2d[dBase + 0];
  const u10y = diag2d[dBase + 1];
  const u10z = diag2d[dBase + 2];
  const wind10Ms = Math.hypot(u10x, u10y, u10z);
  const uEast =
    u10x * grid.cellGeom[cBase + 4] +
    u10y * grid.cellGeom[cBase + 5] +
    u10z * grid.cellGeom[cBase + 6];
  const vNorth =
    u10x * grid.cellGeom[cBase + 8] +
    u10y * grid.cellGeom[cBase + 9] +
    u10z * grid.cellGeom[cBase + 10];
  const windFromDeg = ((Math.atan2(-uEast, -vNorth) * 180.0) / Math.PI + 360.0) % 360.0;

  const sun = computeSunDirection(simTimeSec, params);
  const localSolarHr = ((sun.hourOfDay + lonDeg / 15.0) % 24.0 + 24.0) % 24.0;

  return {
    latDeg,
    lonDeg,
    isLand,
    elevM,
    hasAtmosphere: true,
    wind10Kt: wind10Ms * 1.943844,
    windFromDeg,
    windCompass: degToCompass(windFromDeg),
    gustBoostKt: diag2d[dBase + 14] * 1.943844,
    mslpHpa: diag2d[dBase + 3] / 100.0,
    baroHpaHr: diag2d[dBase + 15] / 100.0,
    t2mC: diag2d[dBase + 12] - 273.15,
    tSfcC: surf2d[sBase + 1] - 273.15,
    cape: diag2d[dBase + 4],
    cin: diag2d[dBase + 5],
    stormProbPct: diag2d[dBase + 6] * 100.0,
    precipMmDay: diag2d[dBase + 7],
    cloudPct: diag2d[dBase + 8] * 100.0,
    localSolarHr,
    soilWetPct: (surf2d[sBase + 2] / 150.0) * 100.0,
  };
}

function compareStates(
  numCells: number,
  refState: Float32Array,
  refSurf: Float32Array,
  refDiag: Float32Array,
  testState: Float32Array,
  testSurf: Float32Array,
  testDiag: Float32Array,
): { psRelPct: number; thRelPct: number; vRelPct: number; maxVErr: number; maxCapeDiff: number } {
  let maxPsRel = 0;
  let maxVErr = 0;
  let maxVRef = 1.0;
  let maxThRel = 0;
  let maxCapeDiff = 0;
  for (let c = 0; c < numCells; c++) {
    const psR = refSurf[c * SURF2D_FLOATS];
    const psT = testSurf[c * SURF2D_FLOATS];
    maxPsRel = Math.max(maxPsRel, Math.abs(psR - psT) / Math.max(1, psR));

    const capeR = refDiag[c * DIAG2D_FLOATS + 4];
    const capeT = testDiag[c * DIAG2D_FLOATS + 4];
    maxCapeDiff = Math.max(maxCapeDiff, Math.abs(capeR - capeT));

    for (let k = 0; k < NUM_LEVELS; k++) {
      const i = (c * NUM_LEVELS + k) * STATE3D_FLOATS;
      const dv = Math.hypot(
        refState[i] - testState[i],
        refState[i + 1] - testState[i + 1],
        refState[i + 2] - testState[i + 2],
      );
      const vm = Math.hypot(refState[i], refState[i + 1], refState[i + 2]);
      if (dv > maxVErr) maxVErr = dv;
      if (vm > maxVRef) maxVRef = vm;
      const thR = refState[i + 3];
      const thT = testState[i + 3];
      maxThRel = Math.max(maxThRel, Math.abs(thR - thT) / Math.max(1, thR));
    }
  }
  return {
    psRelPct: maxPsRel * 100,
    thRelPct: maxThRel * 100,
    vRelPct: (maxVErr / maxVRef) * 100,
    maxVErr,
    maxCapeDiff,
  };
}

async function bootstrap(): Promise<void> {
  const canvas = document.getElementById('gpu-canvas') as HTMLCanvasElement;
  const hudRoot = document.getElementById('hud-root') as HTMLElement;

  let renderer: GlobeRenderer;
  try {
    renderer = await GlobeRenderer.create(canvas);
  } catch (err) {
    hudRoot.innerHTML = `<div style="padding:24px;color:#fca5a5;font-family:sans-serif;">
      <h2>WebGPU Initialization Failed</h2>
      <p>${String(err)}</p>
      <p>Please open this demo in Chrome or Edge 113+ with WebGPU enabled.</p>
    </div>`;
    return;
  }

  let params: PlanetParams = createDefaultPlanetParams(1337);
  let resolution: GridResolution = 64;
  let activeBackend: WeatherBackend = 'gpu';
  let renderOpts: GlobeRenderOptions = {
    vizMode: 0,
    windLevel: 0,
    showClouds: true,
    showIsobars: true,
    showDayNight: true,
    showGraticule: true,
    showStreamlines: true,
    showPrecip: true,
    streamlineCount: DEFAULT_STREAMLINES,
    streamlineLength: DEFAULT_STREAMLINE_LENGTH,
  };

  let speedHrsPerSec = 24; // 1 sim day per real second by default
  let paused = false;
  let profilingActive = false;
  let pendingJumpSteps = 0;
  let totalJumpSteps = 0;
  let buildToken = 0;

  // Cache cubed-sphere grids per resolution so seed & ocean-coverage preview drags stay snappy
  const gridCache = new Map<GridResolution, CubedSphereGrid>();
  function getOrBuildGrid(res: GridResolution, radiusM: number): CubedSphereGrid {
    const cached = gridCache.get(res);
    if (cached && cached.radiusM === radiusM) return cached;
    const g = buildCubedSphereGrid(res, radiusM);
    gridCache.set(res, g);
    return g;
  }

  let grid!: CubedSphereGrid;
  let surface!: GeneratedPlanetSurface;
  let gpuSolver: NwpGpuSolver | null = null;
  let wasmSolver: WasmWeatherEngine | null = null;
  let cpuSolver: NwpCpuSolver | null = null;
  let wasmRuntime: WasmWeatherRuntime | null = null;
  let wasmUpperAirDirty = true;
  let initialMassKg = 1.0;

  // Remote Authoritative Native Server Monitor state
  let remoteClient: RemoteWeatherClient | null = null;
  let remoteWorldVersion = -1;
  let remotePollInFlight = false;
  let lastRemotePollMs = 0;
  let remoteSimTimeSec = 0;
  let remoteDtDyn = 110.0;
  let remoteSurf2d: Float32Array | null = null;
  let remoteDiag2d: Float32Array | null = null;
  let lastRemoteSlabKb = 0;
  let lastRemoteRttMs = 0;

  let cachedSurf2d: Float32Array | null = null;
  let cachedDiag2d: Float32Array | null = null;
  let probeDir: Vec3 | null = null;
  let readbackInFlight = false;
  let lastReadbackMs = 0;
  let encodeCpuMsSmooth = 0;
  let telemetryCpuMsSmooth = 0;
  let readbackRttMsSmooth = 0;

  // Coalesce rapid slider drags (e.g., Ocean Coverage) to at most one preview regen per animation frame
  let pendingPreview: { params: PlanetParams; res: GridResolution } | null = null;
  let previewRafId = 0;

  function hasActiveAtmosphere(): boolean {
    return gpuSolver !== null || wasmSolver !== null || cpuSolver !== null || remoteClient !== null;
  }

  function getActiveDtDyn(): number {
    if (gpuSolver) return gpuSolver.dtDyn;
    if (wasmSolver) return wasmSolver.dtDyn;
    if (cpuSolver) return cpuSolver.dtDyn;
    if (remoteClient) return remoteDtDyn;
    return 110.0;
  }

  function getActiveSimTime(): number {
    if (gpuSolver) return gpuSolver.simTimeSec;
    if (wasmSolver) return wasmSolver.simTimeSec;
    if (cpuSolver) return cpuSolver.simTimeSec;
    if (remoteClient) return remoteSimTimeSec;
    return 0;
  }

  async function ensureWasmRuntime(): Promise<WasmWeatherRuntime> {
    if (wasmRuntime) return wasmRuntime;
    wasmRuntime = await loadWasmWeatherRuntime();
    return wasmRuntime;
  }

  function backendShortLabel(b: WeatherBackend): string {
    if (b === 'gpu') return 'GPU (WGSL)';
    if (b === 'wasm') return wasmRuntime ? wasmRuntime.shortLabel : 'WASM (Hwy)';
    return 'CPU Ref';
  }

  function destroySolvers(): void {
    renderer.clearBinding();
    if (gpuSolver) {
      gpuSolver.destroy();
      gpuSolver = null;
    }
    if (wasmSolver) {
      wasmSolver.destroy();
      wasmSolver = null;
    }
    cpuSolver = null;
    wasmUpperAirDirty = true;
  }

  function disconnectRemoteServer(silent = false): void {
    remoteClient = null;
    remoteWorldVersion = -1;
    remotePollInFlight = false;
    remoteSurf2d = null;
    remoteDiag2d = null;
    if (!silent) {
      hud.setRemoteServerState(false, 'Disconnected from remote server.');
    } else {
      hud.setRemoteServerState(false, '');
    }
  }

  function teardownAtmosphere(): void {
    buildToken++;
    pendingJumpSteps = 0;
    totalJumpSteps = 0;
    paused = false;
    disconnectRemoteServer(true);
    destroySolvers();
    cachedSurf2d = null;
    cachedDiag2d = null;
  }

  function makePreviewSummary(
    g: CubedSphereGrid,
    s: GeneratedPlanetSurface,
    res: GridResolution,
  ) {
    return {
      actualOceanFraction: s.actualOceanFraction,
      maxVisualElevM: s.maxVisualElevM,
      gridN: res,
      numCells: g.numCells,
      meanDxKm: g.meanDxM / 1000.0,
      continentCountActual: s.continentCountActual,
      islandCountActual: s.islandCountActual,
      landmassCount: s.landmassCount,
      landSpreadScore: s.landSpreadScore,
      northLandFraction: s.northLandFraction,
      latLandBins: s.latLandBins,
    };
  }

  function applyLandmassPreview(newParams: PlanetParams, newRes: GridResolution): void {
    teardownAtmosphere();
    params = { ...newParams };
    resolution = newRes;

    grid = getOrBuildGrid(resolution, params.radiusM);
    surface = generatePlanetSurface(grid, params);
    renderer.bindPreview(grid, surface);

    hud.setAtmosphereActive(false);
    hud.updatePreviewSummary(makePreviewSummary(grid, surface, resolution));
    if (probeDir) {
      hud.updateProbe(buildPreviewProbeData(probeDir, grid, surface));
    }
  }

  function scheduleLandmassPreview(newParams: PlanetParams, newRes: GridResolution): void {
    pendingPreview = { params: { ...newParams }, res: newRes };
    if (previewRafId === 0) {
      previewRafId = requestAnimationFrame(() => {
        previewRafId = 0;
        const job = pendingPreview;
        pendingPreview = null;
        if (job) {
          applyLandmassPreview(job.params, job.res);
        }
      });
    }
  }

  function refreshHudFrom2D(surf2d: Float32Array, diag2d: Float32Array, simTimeSec: number): void {
    const tTel0 = performance.now();
    cachedSurf2d = surf2d;
    cachedDiag2d = diag2d;
    const summary = summarizeGlobalState(grid, surf2d, diag2d, simTimeSec, params);
    const massDrift = Math.abs(summary.totalMassKg - initialMassKg) / Math.max(1, initialMassKg);
    hud.updateTelemetry(summary, massDrift, fpsSmooth, stepsPerSecSmooth, grid.N);
    hud.drawZonalChart(computeZonalProfile(grid, diag2d, summary.declDeg, summary.itczLatDeg));
    if (probeDir) {
      hud.updateProbe(buildProbeData(probeDir, grid, surface, surf2d, diag2d, simTimeSec, params));
    }
    const telMs = performance.now() - tTel0;
    telemetryCpuMsSmooth = telemetryCpuMsSmooth === 0 ? telMs : telemetryCpuMsSmooth * 0.8 + telMs * 0.2;
  }

  async function buildAtmosphere(newParams: PlanetParams, newRes: GridResolution): Promise<void> {
    if (previewRafId !== 0) {
      cancelAnimationFrame(previewRafId);
      previewRafId = 0;
      pendingPreview = null;
    }
    const myToken = ++buildToken;
    pendingJumpSteps = 0;
    totalJumpSteps = 0;
    paused = false;

    disconnectRemoteServer(true);
    destroySolvers();

    params = { ...newParams };
    resolution = newRes;
    grid = getOrBuildGrid(resolution, params.radiusM);
    surface = generatePlanetSurface(grid, params);
    hud.updatePreviewSummary(makePreviewSummary(grid, surface, resolution));

    // Initialize realistic balanced climate on CPU, then hydrate active backend
    const cpuInit = new NwpCpuSolver(grid, params, {
      enablePhysics: true,
      enableHyperdiff: true,
    });
    initialMassKg = cpuInit.computeSummary().totalMassKg;

    if (activeBackend === 'gpu') {
      const solver = await NwpGpuSolver.create(renderer.device, grid, params, {
        dtDyn: cpuInit.dtDyn,
        physicsInterval: cpuInit.physicsInterval,
        enablePhysics: true,
        enableHyperdiff: true,
      });
      if (myToken !== buildToken) {
        solver.destroy();
        return;
      }
      gpuSolver = solver;
      gpuSolver.uploadFromCpu(cpuInit);
      renderer.bindSolver(gpuSolver, surface.visualElevM);
    } else if (activeBackend === 'wasm') {
      const rt = await ensureWasmRuntime();
      if (myToken !== buildToken) return;
      const engine = rt.createEngine();
      engine.buildGrid(resolution, params, {
        dtDyn: cpuInit.dtDyn,
        physicsInterval: cpuInit.physicsInterval,
        enablePhysics: true,
        enableHyperdiff: true,
      });
      engine.uploadFromCpu(cpuInit, surface);
      wasmSolver = engine;
      renderer.bindWasm(grid, surface.visualElevM, true);
      const { surf2d, diag2d } = wasmSolver.packRender2D();
      const state3d = wasmSolver.packRender3D();
      renderer.uploadWasmFrame(surf2d, diag2d, state3d);
      wasmUpperAirDirty = false;
    } else {
      cpuSolver = cpuInit;
      renderer.bindWasm(grid, surface.visualElevM, true);
      renderer.uploadWasmFrame(cpuSolver.surf2d, cpuSolver.diag2d, cpuSolver.state3d);
      wasmUpperAirDirty = false;
    }

    hud.setBackendState(activeBackend, backendShortLabel(activeBackend));
    cachedSurf2d = Float32Array.from(cpuInit.surf2d);
    cachedDiag2d = Float32Array.from(cpuInit.diag2d);

    hud.setAtmosphereActive(true, paused);
    refreshHudFrom2D(cachedSurf2d, cachedDiag2d, getActiveSimTime());

    // Queue automatic initial spin-up (6 days on GPU, 2 days on WASM so launch feels snappy, 0.25d on CPU Ref)
    adaptiveMaxSteps =
      activeBackend === 'gpu' ? (resolution >= 96 ? 6 : 12) : activeBackend === 'wasm' ? 2 : 1;
    lastAdaptMs = performance.now();
    const stepsPerDay = Math.round(86400 / getActiveDtDyn());
    const spinDays = activeBackend === 'gpu' ? 6 : activeBackend === 'wasm' ? 1.5 : 0.25;
    pendingJumpSteps = Math.max(6, Math.round(stepsPerDay * spinDays));
    totalJumpSteps = pendingJumpSteps;
    hud.setJumpStatus(`Spinning up atmosphere (${spinDays} simulated days on ${backendShortLabel(activeBackend)})...`);
  }

  /** Seamlessly switch compute backend while preserving live planetary state */
  async function switchBackend(target: WeatherBackend): Promise<void> {
    if (target === activeBackend) return;
    if (!hasActiveAtmosphere()) {
      activeBackend = target;
      if (target === 'wasm') {
        await ensureWasmRuntime();
      }
      hud.setBackendState(activeBackend, backendShortLabel(activeBackend));
      return;
    }

    const myToken = ++buildToken;
    pendingJumpSteps = 0;
    totalJumpSteps = 0;

    // 1. Capture live state snapshot from current active backend
    let snapState3d: Float32Array;
    let snapSurf2d: Float32Array;
    let snapDiag2d: Float32Array;
    let snapOceanMix: Float32Array | null = null;
    let snapPrevPs: Float32Array | null = null;
    let snapPrevPsTime = 0;
    const snapTime = getActiveSimTime();
    let snapStepCount = 0;
    const snapDt = getActiveDtDyn();

    if (gpuSolver) {
      snapStepCount = gpuSolver.stepCount;
      const full = await gpuSolver.readbackFullState();
      if (myToken !== buildToken) return;
      snapState3d = full.state3d;
      snapSurf2d = full.surf2d;
      snapDiag2d = full.diag2d;
      snapOceanMix = full.oceanMixDepth;
      snapPrevPs = full.prevPs;
      snapPrevPsTime = full.prevPsTimeSec;
    } else if (wasmSolver) {
      snapStepCount = wasmSolver.stepCount;
      const { surf2d, diag2d } = wasmSolver.packRender2D();
      snapSurf2d = Float32Array.from(surf2d);
      snapDiag2d = Float32Array.from(diag2d);
      snapState3d = Float32Array.from(wasmSolver.packRender3D());
      snapOceanMix = wasmSolver.getOceanMixArray();
    } else if (cpuSolver) {
      snapStepCount = cpuSolver.stepCount;
      snapState3d = Float32Array.from(cpuSolver.state3d);
      snapSurf2d = Float32Array.from(cpuSolver.surf2d);
      snapDiag2d = Float32Array.from(cpuSolver.diag2d);
      snapOceanMix = Float32Array.from(cpuSolver.oceanMixDepth);
      snapPrevPs = Float32Array.from(cpuSolver.prevPs);
      snapPrevPsTime = cpuSolver.prevPsTimeSec;
    } else if (remoteClient) {
      // Switching to a local compute backend while monitoring remote pulls its exact checkpoint!
      activeBackend = target;
      const { bytes } = await remoteClient.downloadCheckpoint();
      if (myToken !== buildToken) return;
      await loadCheckpointBytes(bytes, target);
      return;
    } else {
      return;
    }

    // 2. Initialize target backend BEFORE destroying old one if async load could fail
    if (target === 'wasm') {
      try {
        await ensureWasmRuntime();
      } catch (err) {
        console.error('[WindSim Weather] Failed to load WASM weather runtime:', err);
        hud.setJumpStatus(`WASM load failed: ${String(err)}`);
        return;
      }
      if (myToken !== buildToken) return;
    }

    destroySolvers();
    activeBackend = target;

    if (target === 'gpu') {
      const cpuBridge = new NwpCpuSolver(grid, params, {
        dtDyn: snapDt,
        enablePhysics: true,
        enableHyperdiff: true,
      });
      cpuBridge.state3d.set(snapState3d);
      cpuBridge.surf2d.set(snapSurf2d);
      cpuBridge.diag2d.set(snapDiag2d);
      if (snapOceanMix) cpuBridge.oceanMixDepth.set(snapOceanMix);
      if (snapPrevPs) cpuBridge.prevPs.set(snapPrevPs);
      cpuBridge.prevPsTimeSec = snapPrevPsTime || snapTime;
      cpuBridge.simTimeSec = snapTime;
      cpuBridge.stepCount = snapStepCount;

      const solver = await NwpGpuSolver.create(renderer.device, grid, params, {
        dtDyn: snapDt,
        physicsInterval: cpuBridge.physicsInterval,
        enablePhysics: true,
        enableHyperdiff: true,
      });
      if (myToken !== buildToken) {
        solver.destroy();
        return;
      }
      gpuSolver = solver;
      gpuSolver.uploadFromCpu(cpuBridge);
      renderer.bindSolver(gpuSolver, surface.visualElevM);
      adaptiveMaxSteps = resolution >= 96 ? 6 : 12;
    } else if (target === 'wasm') {
      const engine = wasmRuntime!.createEngine();
      engine.buildGrid(resolution, params, {
        dtDyn: snapDt,
        physicsInterval: 3,
        enablePhysics: true,
        enableHyperdiff: true,
      });
      engine.importSurfaceFromGrid(grid, surface);
      engine.uploadStateAoS(snapState3d, snapSurf2d, snapOceanMix, snapDiag2d, snapTime, snapStepCount);
      wasmSolver = engine;
      renderer.bindWasm(grid, surface.visualElevM, false);
      const { surf2d, diag2d } = wasmSolver.packRender2D();
      renderer.uploadWasmFrame(surf2d, diag2d, snapState3d);
      wasmUpperAirDirty = false;
      adaptiveMaxSteps = resolution >= 96 ? 1 : 2;
    } else {
      const cpu = new NwpCpuSolver(grid, params, {
        dtDyn: snapDt,
        enablePhysics: true,
        enableHyperdiff: true,
      });
      cpu.state3d.set(snapState3d);
      cpu.surf2d.set(snapSurf2d);
      cpu.diag2d.set(snapDiag2d);
      if (snapOceanMix) cpu.oceanMixDepth.set(snapOceanMix);
      if (snapPrevPs) cpu.prevPs.set(snapPrevPs);
      cpu.prevPsTimeSec = snapPrevPsTime || snapTime;
      cpu.simTimeSec = snapTime;
      cpu.stepCount = snapStepCount;
      cpuSolver = cpu;
      renderer.bindWasm(grid, surface.visualElevM, false);
      renderer.uploadWasmFrame(cpuSolver.surf2d, cpuSolver.diag2d, cpuSolver.state3d);
      wasmUpperAirDirty = false;
      adaptiveMaxSteps = 1;
    }

    hud.setBackendState(activeBackend, backendShortLabel(activeBackend));
    hud.setJumpStatus('');
    stepsDoneWindow = 0;
    stepsWindowStartMs = performance.now();
    refreshHudFrom2D(snapSurf2d, snapDiag2d, snapTime);
  }

  function makeCheckpointFilename(resN: number, seed: number, simTimeSec: number): string {
    const dayStr = String(Math.floor(Math.max(0, simTimeSec) / 86400)).padStart(3, '0');
    return `windsim_C${resN}_s${seed}_d${dayStr}.wsck`;
  }

  function triggerBinaryDownload(bytes: Uint8Array, filename: string): void {
    const copy = new ArrayBuffer(bytes.byteLength);
    new Uint8Array(copy).set(bytes);
    const blob = new Blob([copy], { type: 'application/octet-stream' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }

  /** Capture a lossless "WSCK" v1 checkpoint from whichever backend is currently active. */
  async function captureActiveCheckpointBytes(): Promise<{ bytes: Uint8Array; filename: string }> {
    if (remoteClient) {
      return await remoteClient.downloadCheckpoint();
    }
    if (gpuSolver) {
      const full = await gpuSolver.readbackFullState();
      const geo = extractStaticGeography(grid, surface);
      const bytes = encodeWsckCheckpoint({
        gridN: grid.N,
        numCells: grid.numCells,
        physicsInterval: gpuSolver.physicsInterval,
        enablePhysics: gpuSolver.enablePhysics,
        enableHyperdiff: gpuSolver.enableHyperdiff,
        dtDyn: gpuSolver.dtDyn,
        nu4: gpuSolver.nu4,
        simTimeSec: gpuSolver.simTimeSec,
        prevPsTimeSec: full.prevPsTimeSec,
        stepCount: gpuSolver.stepCount,
        params,
        ...geo,
        state3d: full.state3d,
        surf2d: full.surf2d,
        oceanMixDepth: full.oceanMixDepth,
        prevPs: full.prevPs,
        diag2d: full.diag2d,
      });
      return { bytes, filename: makeCheckpointFilename(grid.N, params.seed, gpuSolver.simTimeSec) };
    }
    if (wasmSolver) {
      const bytes = wasmSolver.serializeCheckpoint();
      return { bytes, filename: makeCheckpointFilename(grid.N, params.seed, wasmSolver.simTimeSec) };
    }
    if (cpuSolver) {
      const geo = extractStaticGeography(grid, surface);
      const bytes = encodeWsckCheckpoint({
        gridN: grid.N,
        numCells: grid.numCells,
        physicsInterval: cpuSolver.physicsInterval,
        enablePhysics: cpuSolver.enablePhysics,
        enableHyperdiff: cpuSolver.enableHyperdiff,
        dtDyn: cpuSolver.dtDyn,
        nu4: cpuSolver.nu4,
        simTimeSec: cpuSolver.simTimeSec,
        prevPsTimeSec: cpuSolver.prevPsTimeSec,
        stepCount: cpuSolver.stepCount,
        params,
        ...geo,
        state3d: cpuSolver.state3d,
        surf2d: cpuSolver.surf2d,
        oceanMixDepth: cpuSolver.oceanMixDepth,
        prevPs: cpuSolver.prevPs,
        diag2d: cpuSolver.diag2d,
      });
      return { bytes, filename: makeCheckpointFilename(grid.N, params.seed, cpuSolver.simTimeSec) };
    }
    throw new Error('Launch a simulation first before exporting a checkpoint.');
  }

  /** Hydrate local GPU / WASM / CPU backend from a lossless "WSCK" v1 binary checkpoint. */
  async function loadCheckpointBytes(
    bytes: Uint8Array,
    preferredBackend?: WeatherBackend,
  ): Promise<string> {
    const t0 = performance.now();
    const ckpt = decodeWsckCheckpoint(bytes);
    if (!isUiGridResolution(ckpt.gridN)) {
      throw new Error(`Unsupported UI grid resolution C${ckpt.gridN} (expected C48, C64, or C96).`);
    }

    const myToken = ++buildToken;
    pendingJumpSteps = 0;
    totalJumpSteps = 0;
    paused = false;

    const targetBackend = preferredBackend ?? activeBackend;
    if (targetBackend === 'wasm') {
      await ensureWasmRuntime();
      if (myToken !== buildToken) return 'Cancelled.';
    }

    disconnectRemoteServer(true);
    destroySolvers();

    activeBackend = targetBackend;
    resolution = ckpt.gridN;
    params = { ...ckpt.params };
    grid = getOrBuildGrid(resolution, params.radiusM);
    surface = applyGeographyToGrid(grid, ckpt);

    if (activeBackend === 'gpu') {
      const cpuBridge = new NwpCpuSolver(grid, params, {
        dtDyn: ckpt.dtDyn,
        physicsInterval: ckpt.physicsInterval,
        enablePhysics: ckpt.enablePhysics,
        enableHyperdiff: ckpt.enableHyperdiff,
      });
      cpuBridge.state3d.set(ckpt.state3d);
      cpuBridge.surf2d.set(ckpt.surf2d);
      cpuBridge.diag2d.set(ckpt.diag2d);
      cpuBridge.oceanMixDepth.set(ckpt.oceanMixDepth);
      cpuBridge.prevPs.set(ckpt.prevPs);
      cpuBridge.prevPsTimeSec = ckpt.prevPsTimeSec;
      cpuBridge.simTimeSec = ckpt.simTimeSec;
      cpuBridge.stepCount = ckpt.stepCount;

      const solver = await NwpGpuSolver.create(renderer.device, grid, params, {
        dtDyn: ckpt.dtDyn,
        physicsInterval: ckpt.physicsInterval,
        enablePhysics: ckpt.enablePhysics,
        enableHyperdiff: ckpt.enableHyperdiff,
      });
      if (myToken !== buildToken) {
        solver.destroy();
        return 'Cancelled.';
      }
      gpuSolver = solver;
      gpuSolver.uploadFromCpu(cpuBridge);
      renderer.bindSolver(gpuSolver, surface.visualElevM);
      adaptiveMaxSteps = resolution >= 96 ? 6 : 12;
    } else if (activeBackend === 'wasm') {
      const engine = wasmRuntime!.createEngine();
      engine.buildGrid(resolution, params, {
        dtDyn: ckpt.dtDyn,
        physicsInterval: ckpt.physicsInterval,
        enablePhysics: ckpt.enablePhysics,
        enableHyperdiff: ckpt.enableHyperdiff,
      });
      if (!engine.deserializeCheckpoint(bytes)) {
        engine.destroy();
        throw new Error('WASM C++ engine rejected WSCK checkpoint.');
      }
      wasmSolver = engine;
      renderer.bindWasm(grid, surface.visualElevM, true);
      const { surf2d, diag2d } = wasmSolver.packRender2D();
      const state3d = wasmSolver.packRender3D();
      renderer.uploadWasmFrame(surf2d, diag2d, state3d);
      wasmUpperAirDirty = false;
      adaptiveMaxSteps = resolution >= 96 ? 1 : 2;
    } else {
      const cpu = new NwpCpuSolver(grid, params, {
        dtDyn: ckpt.dtDyn,
        physicsInterval: ckpt.physicsInterval,
        enablePhysics: ckpt.enablePhysics,
        enableHyperdiff: ckpt.enableHyperdiff,
      });
      cpu.state3d.set(ckpt.state3d);
      cpu.surf2d.set(ckpt.surf2d);
      cpu.diag2d.set(ckpt.diag2d);
      cpu.oceanMixDepth.set(ckpt.oceanMixDepth);
      cpu.prevPs.set(ckpt.prevPs);
      cpu.prevPsTimeSec = ckpt.prevPsTimeSec;
      cpu.simTimeSec = ckpt.simTimeSec;
      cpu.stepCount = ckpt.stepCount;
      cpuSolver = cpu;
      renderer.bindWasm(grid, surface.visualElevM, true);
      renderer.uploadWasmFrame(cpuSolver.surf2d, cpuSolver.diag2d, cpuSolver.state3d);
      wasmUpperAirDirty = false;
      adaptiveMaxSteps = 1;
    }

    const sum = summarizeGlobalState(grid, ckpt.surf2d, ckpt.diag2d, ckpt.simTimeSec, params);
    initialMassKg = sum.totalMassKg;
    cachedSurf2d = Float32Array.from(ckpt.surf2d);
    cachedDiag2d = Float32Array.from(ckpt.diag2d);

    hud.syncFromLoadedWorld(params, resolution, makePreviewSummary(grid, surface, resolution));
    hud.setBackendState(activeBackend, backendShortLabel(activeBackend));
    hud.setAtmosphereActive(true, paused);
    hud.setJumpStatus('');
    refreshHudFrom2D(cachedSurf2d, cachedDiag2d, ckpt.simTimeSec);

    const ms = performance.now() - t0;
    const mb = (bytes.byteLength / (1024 * 1024)).toFixed(2);
    const dayStr = (ckpt.simTimeSec / 86400).toFixed(2);
    return `Loaded WSCK (${mb} MB in ${ms.toFixed(0)} ms): C${ckpt.gridN} · Day ${dayStr} · Step ${ckpt.stepCount} on ${backendShortLabel(activeBackend)}`;
  }

  function formatRemoteServerBanner(st: RemoteServerStatus, slabKb: number, rttMs: number): string {
    const srv = st.server;
    const spd = srv.paused
      ? 'PAUSED'
      : srv.targetSpeedRt <= 0
        ? `MAX (${srv.effectiveRt.toFixed(0)}× RT)`
        : `${srv.targetSpeedRt.toFixed(0)}× RT (${srv.effectiveRt.toFixed(1)}× actual)`;
    const roleTag = srv.role === 'viewer' ? 'READ-ONLY' : 'ADMIN';
    return [
      `LIVE [${roleTag}] ${srv.target} (${srv.threads}T) · C${st.world.gridN} · ${spd}`,
      `Step ${st.world.stepCount} · ${srv.msPerStep.toFixed(1)} ms/st · ${srv.persistentRamMb.toFixed(1)} MB RAM`,
      `Owner Slab: ${slabKb.toFixed(0)} KB @ ${rttMs.toFixed(0)} ms RTT`,
    ].join('\n');
  }

  /** Sync geography + latest WSOS Owner God-View slab from connected windsim_weather_server. */
  async function syncRemoteServerFrame(client: RemoteWeatherClient, forceGeo = false): Promise<void> {
    if (remotePollInFlight || client !== remoteClient) return;
    remotePollInFlight = true;
    try {
      const { status, latencyMs } = await client.fetchStatus();
      if (client !== remoteClient) return;

      const srvN = status.world.gridN;
      if (!isUiGridResolution(srvN)) {
        throw new Error(`Server grid C${srvN} is outside UI resolutions (C48/C64/C96).`);
      }

      const needGeo =
        forceGeo ||
        status.server.worldVersion !== remoteWorldVersion ||
        !remoteSurf2d ||
        !remoteDiag2d ||
        resolution !== srvN;

      if (needGeo) {
        const geoPkt = await client.fetchGeography();
        if (client !== remoteClient) return;
        resolution = srvN;
        params = { ...status.world.params };
        grid = getOrBuildGrid(resolution, params.radiusM);
        surface = applyGeographyToGrid(grid, geoPkt.geo);
        remoteSurf2d = new Float32Array(grid.numCells * SURF2D_FLOATS);
        remoteDiag2d = new Float32Array(grid.numCells * DIAG2D_FLOATS);
        remoteWorldVersion = geoPkt.worldVersion;
        initialMassKg = status.summary.totalMassKg > 0 ? status.summary.totalMassKg : 1.0;

        renderer.bindWasm(grid, surface.visualElevM, true);
        hud.syncFromLoadedWorld(params, resolution, makePreviewSummary(grid, surface, resolution));
        hud.setAtmosphereActive(true, status.server.paused);
      }

      const slabMeta = await client.fetchOwnerSlab(grid, remoteSurf2d!, remoteDiag2d!);
      if (client !== remoteClient) return;

      remoteSimTimeSec = slabMeta.simTimeSec;
      remoteDtDyn = status.world.dtDyn;
      lastRemoteSlabKb = slabMeta.bytes / 1024;
      lastRemoteRttMs = latencyMs + slabMeta.latencyMs;

      renderer.uploadWasmFrame(remoteSurf2d!, remoteDiag2d!, null);
      cachedSurf2d = remoteSurf2d;
      cachedDiag2d = remoteDiag2d;

      const massDrift = 0;
      hud.updateTelemetry(
        status.summary,
        massDrift,
        fpsSmooth,
        status.server.stepsPerSec,
        grid.N,
      );
      hud.drawZonalChart(
        computeZonalProfile(grid, remoteDiag2d!, status.summary.declDeg, status.summary.itczLatDeg),
      );
      if (probeDir) {
        hud.updateProbe(
          buildProbeData(probeDir, grid, surface, remoteSurf2d!, remoteDiag2d!, remoteSimTimeSec, params),
        );
      }
      hud.setRemoteServerState(
        true,
        formatRemoteServerBanner(status, lastRemoteSlabKb, lastRemoteRttMs),
        status.server.paused,
        status.server.targetSpeedRt,
        status.server.role ?? 'admin',
      );
    } finally {
      remotePollInFlight = false;
    }
  }

  async function connectToRemoteServer(url: string, token: string): Promise<boolean> {
    if (remoteClient) {
      disconnectRemoteServer(false);
      applyLandmassPreview(params, resolution);
      return false;
    }
    const cleanUrl = url.trim();
    if (!cleanUrl) throw new Error('Enter a server URL (e.g. http://localhost:8787).');
    const client = new RemoteWeatherClient(cleanUrl, token);
    // Probe status first before tearing down local solver
    await client.fetchStatus();

    buildToken++;
    pendingJumpSteps = 0;
    totalJumpSteps = 0;
    destroySolvers();
    remoteClient = client;
    remoteWorldVersion = -1;
    await syncRemoteServerFrame(client, true);
    lastRemotePollMs = performance.now();
    return true;
  }

  async function runThreeWayParity(): Promise<string> {
    const testN = 16;
    const pTest = createDefaultPlanetParams(params.seed);
    pTest.oceanFraction = 0.68; // ensure ample land & ocean columns in C16 parity check
    const gTest = buildCubedSphereGrid(testN, pTest.radiusM);
    const sTest = generatePlanetSurface(gTest, pTest);

    const cpu = new NwpCpuSolver(gTest, pTest, {
      enablePhysics: true,
      enableHyperdiff: true,
    });
    const gpu = await NwpGpuSolver.create(renderer.device, gTest, pTest, {
      dtDyn: cpu.dtDyn,
      physicsInterval: cpu.physicsInterval,
      enablePhysics: true,
      enableHyperdiff: true,
    });
    gpu.uploadFromCpu(cpu);

    const rt = await ensureWasmRuntime();
    const wasm = rt.createEngine();
    wasm.buildGrid(testN, pTest, {
      dtDyn: cpu.dtDyn,
      physicsInterval: cpu.physicsInterval,
      enablePhysics: true,
      enableHyperdiff: true,
    });
    wasm.uploadFromCpu(cpu, sTest);

    const nSteps = 6; // 2 full physics passes + 6 RK3 dynamics + 6 hyperdiff passes!
    const tCpu0 = performance.now();
    cpu.stepMany(nSteps);
    const cpuMs = performance.now() - tCpu0;

    const tWasm0 = performance.now();
    wasm.stepMany(nSteps);
    const wasm2d = wasm.packRender2D();
    const wasm3d = wasm.packRender3D();
    const wasmMs = performance.now() - tWasm0;

    const tGpu0 = performance.now();
    gpu.stepMany(nSteps);
    const gpuOut = await gpu.readbackFullState();
    const gpuMs = performance.now() - tGpu0;

    const dWasm = compareStates(
      gTest.numCells,
      cpu.state3d,
      cpu.surf2d,
      cpu.diag2d,
      wasm3d,
      wasm2d.surf2d,
      wasm2d.diag2d,
    );
    const dGpu = compareStates(
      gTest.numCells,
      cpu.state3d,
      cpu.surf2d,
      cpu.diag2d,
      gpuOut.state3d,
      gpuOut.surf2d,
      gpuOut.diag2d,
    );

    gpu.destroy();
    wasm.destroy();

    return (
      `C16×12 (${nSteps} RK3+Phys steps · ${rt.shortLabel}):\n` +
      `CPU ${cpuMs.toFixed(1)}ms · WASM ${wasmMs.toFixed(1)}ms (${(cpuMs / Math.max(0.1, wasmMs)).toFixed(1)}×) · GPU ${gpuMs.toFixed(1)}ms\n` +
      `WASM vs CPU:\n` +
      `  ps ${dWasm.psRelPct.toExponential(2)}% · θ ${dWasm.thRelPct.toExponential(2)}%\n` +
      `  v  ${dWasm.vRelPct.toExponential(2)}% (${dWasm.maxVErr.toExponential(2)} m/s) · CAPE ${dWasm.maxCapeDiff.toFixed(2)} J/kg\n` +
      `GPU  vs CPU:\n` +
      `  ps ${dGpu.psRelPct.toExponential(2)}% · θ ${dGpu.thRelPct.toExponential(2)}%\n` +
      `  v  ${dGpu.vRelPct.toExponential(2)}% (${dGpu.maxVErr.toExponential(2)} m/s) · CAPE ${dGpu.maxCapeDiff.toFixed(2)} J/kg`
    );
  }

  async function runActiveProfile(): Promise<string> {
    if (!hasActiveAtmosphere()) {
      return 'Build the atmosphere first to profile solver execution.';
    }
    profilingActive = true;
    const liveFpsSnap = fpsSmooth;
    const liveStSnap = stepsPerSecSmooth;

    try {
      const sun = computeSunDirection(getActiveSimTime(), params);
      const renderProf = await renderer.profileFrame(
        canvas,
        renderOpts,
        sun,
        (params.axialTiltDeg * Math.PI) / 180.0,
        probeDir,
        4,
      );
      const renderGpuMs = renderProf.particlesGpuMs + renderProf.renderPassGpuMs;

      if (gpuSolver) {
        const solver = gpuSolver;
        const batchCap = Math.max(6, adaptiveMaxSteps);
        const nwpProf = await solver.profileSteps(batchCap, 6);
        if (solver !== gpuSolver) return 'Profile aborted (planet rebuilt).';

        const frameBudgetEstMs = nwpProf.singlePassMsPerStep * batchCap + renderGpuMs;
        const estCombinedStSec = frameBudgetEstMs > 0 ? (batchCap * 1000.0) / frameBudgetEstMs : 0;

        const lines: string[] = [
          `GPU Profile C${nwpProf.gridN}×12 (${nwpProf.numCells.toLocaleString()} cols)`,
          `Adapter: ${renderer.adapterDesc}`,
          `Timers: ${nwpProf.usedTimestampQuery ? 'timestamp-query (HW GPU)' : 'queue wall-clock fallback'}`,
          `Live: ${liveFpsSnap.toFixed(0)} FPS · ${liveStSnap.toFixed(0)} st/s (cap ${adaptiveMaxSteps}/fr)`,
          `Batch(${batchCap} st): ${(nwpProf.singlePassMsPerStep * batchCap).toFixed(2)} ms (${nwpProf.singlePassMsPerStep.toFixed(2)} ms/st)`,
          `Compute ceiling: ${nwpProf.singlePassMaxStepsPerSec.toFixed(0)} st/s`,
          `Compute+Render est: ${estCombinedStSec.toFixed(0)} st/s (${frameBudgetEstMs.toFixed(1)} ms/fr)`,
          ``,
          `NWP Kernels (ms/step · % · ms/call):`,
        ];

        for (const k of nwpProf.kernels) {
          const shortName = k.name
            .replace('computeHydrostatic', 'Hydrostatic')
            .replace('computeGradients', 'Gradients')
            .replace('computeFluxAndStage', 'Flux+Stage')
            .replace('hyperdiffPrep', 'HD Prep')
            .replace('hyperdiffLap', 'HD Lap')
            .replace('hyperdiffApply', 'HD Apply')
            .replace('computeOceanHeatDiff', 'OceanDiff')
            .replace('stepColumnPhysics', 'ColPhysics')
            .replace('snapshotBarometer', 'BaroSnap');
          lines.push(
            `  ${shortName.padEnd(12)} ${k.msPerStep.toFixed(2).padStart(5)}ms ${k.pct.toFixed(1).padStart(4)}% (${k.msPerCall.toFixed(2)}×${(k.calls / nwpProf.profiledSteps).toFixed(2).replace(/\.00$/, '')})`,
          );
        }
        lines.push(
          `  Sum kernels  ${nwpProf.sumKernelsMsPerStep.toFixed(2).padStart(5)}ms (split wall ${nwpProf.splitPassWallMsPerStep.toFixed(2)}ms)`,
          ``,
          `Render (${renderProf.canvasW}×${renderProf.canvasH}, ${(renderProf.streamlineCount / 1000).toFixed(0)}k streams):`,
          `  Particles    ${renderProf.particlesGpuMs.toFixed(2).padStart(5)}ms/fr`,
          `  Globe 4×MSAA ${renderProf.renderPassGpuMs.toFixed(2).padStart(5)}ms/fr  (tot ${renderGpuMs.toFixed(2)}ms)`,
          `CPU: enc ${encodeCpuMsSmooth.toFixed(2)}ms · tel ${telemetryCpuMsSmooth.toFixed(1)}ms · rb ${readbackRttMsSmooth.toFixed(0)}ms`,
        );

        const report = lines.join('\n');
        console.log('[WindSim GPU Profile]\n' + report);
        return report;
      }

      if (wasmSolver) {
        const nSteps = resolution >= 96 ? 3 : 6;
        const t0 = performance.now();
        wasmSolver.stepMany(nSteps);
        const stepMs = (performance.now() - t0) / nSteps;

        const tP2 = performance.now();
        const { surf2d, diag2d } = wasmSolver.packRender2D();
        renderer.uploadWasmFrame(surf2d, diag2d, null);
        const upload2dMs = performance.now() - tP2;

        const tP3 = performance.now();
        const state3d = wasmSolver.packRender3D();
        renderer.uploadWasmFrame(surf2d, diag2d, state3d);
        const upload3dMs = performance.now() - tP3;

        const stSec = 1000.0 / Math.max(0.01, stepMs);
        const rtX = (wasmSolver.dtDyn * 1000.0) / Math.max(0.01, stepMs);
        const report = [
          `${wasmSolver.runtime.label} Profile C${resolution}×12 (${grid.numCells.toLocaleString()} cols)`,
          `Live: ${liveFpsSnap.toFixed(0)} FPS · ${liveStSnap.toFixed(1)} st/s (0 GPU NWP dispatches)`,
          `Step (${nSteps}-st avg): ${stepMs.toFixed(2)} ms/st (${stSec.toFixed(1)} st/s · ${rtX.toFixed(0)}× RT)`,
          `Selective GPU Upload: 2D ${upload2dMs.toFixed(2)} ms · 2D+3D ${upload3dMs.toFixed(2)} ms`,
          `Render (${renderProf.canvasW}×${renderProf.canvasH}, ${(renderProf.streamlineCount / 1000).toFixed(0)}k streams): ${renderGpuMs.toFixed(2)} ms/fr`,
        ].join('\n');
        console.log('[WindSim WASM Profile]\n' + report);
        return report;
      }

      if (cpuSolver) {
        const nSteps = 3;
        const t0 = performance.now();
        cpuSolver.stepMany(nSteps);
        const stepMs = (performance.now() - t0) / nSteps;
        const rtX = (cpuSolver.dtDyn * 1000.0) / Math.max(0.01, stepMs);
        return [
          `CPU Ref Profile C${resolution}×12 (${grid.numCells.toLocaleString()} cols)`,
          `Step (${nSteps}-st avg): ${stepMs.toFixed(1)} ms/st (${rtX.toFixed(0)}× RT)`,
          `Render GPU: ${renderGpuMs.toFixed(2)} ms/fr`,
        ].join('\n');
      }

      return 'No active solver.';
    } finally {
      profilingActive = false;
      prevFrameMs = performance.now();
    }
  }

  const hud = new WeatherHudController(
    hudRoot,
    params,
    resolution,
    renderOpts,
    speedHrsPerSec,
    {
      onPreviewConfigChange: (newParams, newRes) => {
        scheduleLandmassPreview(newParams, newRes);
      },
      onParamsLiveUpdate: (p) => {
        params = { ...p };
        gpuSolver?.updateParams(params);
        wasmSolver?.updateParams(params);
        if (cpuSolver) cpuSolver.params = { ...params };
      },
      onBuildAtmosphere: (p, res) => {
        void buildAtmosphere(p, res);
      },
      onReturnToPreview: () => {
        applyLandmassPreview(params, resolution);
      },
      onRenderOptionsChange: (opts) => {
        const prevUpper = renderOpts.vizMode === 1 && renderOpts.windLevel > 0;
        const nextUpper = opts.vizMode === 1 && opts.windLevel > 0;
        renderOpts = opts;
        if (!prevUpper && nextUpper && (wasmSolver || cpuSolver)) {
          wasmUpperAirDirty = true;
        }
      },
      onSpeedChange: (hrs) => {
        speedHrsPerSec = hrs;
      },
      onTogglePause: () => {
        paused = !paused;
        return paused;
      },
      onJumpDays: (days) => {
        if (!hasActiveAtmosphere()) return;
        const steps = Math.round((days * 86400) / getActiveDtDyn());
        pendingJumpSteps += steps;
        totalJumpSteps = pendingJumpSteps;
        hud.setJumpStatus(`Fast-forwarding +${days} simulated days...`);
      },
      onBackendChange: (backend) => {
        void switchBackend(backend);
      },
      onRunParityCheck: runThreeWayParity,
      onRunGpuProfile: runActiveProfile,
      onExportCheckpoint: async () => {
        const t0 = performance.now();
        const { bytes, filename } = await captureActiveCheckpointBytes();
        triggerBinaryDownload(bytes, filename);
        const ms = performance.now() - t0;
        const mb = (bytes.byteLength / (1024 * 1024)).toFixed(2);
        return `Exported ${filename} (${mb} MB in ${ms.toFixed(0)} ms)`;
      },
      onImportCheckpoint: async (bytes) => {
        return await loadCheckpointBytes(bytes);
      },
      onPreviewCheckpoint: (bytes, filename) => {
        const ckpt = decodeWsckCheckpoint(bytes);
        if (!isUiGridResolution(ckpt.gridN)) {
          throw new Error(`Unsupported UI grid resolution C${ckpt.gridN} (expected C48, C64, or C96).`);
        }
        const previewGrid = getOrBuildGrid(ckpt.gridN, ckpt.params.radiusM);
        const previewSurface = applyGeographyToGrid(previewGrid, ckpt);
        grid = previewGrid;
        surface = previewSurface;
        renderer.bindPreview(previewGrid, previewSurface);
        hud.updatePreviewSummary(makePreviewSummary(previewGrid, previewSurface, ckpt.gridN));
        if (probeDir) {
          hud.updateProbe(buildPreviewProbeData(probeDir, previewGrid, previewSurface));
        }
        return {
          filename,
          byteLength: bytes.byteLength,
          gridN: ckpt.gridN,
          seed: ckpt.params.seed,
          simTimeSec: ckpt.simTimeSec,
          stepCount: ckpt.stepCount,
          oceanFraction: previewSurface.actualOceanFraction,
          axialTiltDeg: ckpt.params.axialTiltDeg,
          yearDays: ckpt.params.yearDays,
          diurnalCycle: ckpt.params.diurnalCycle,
          enablePhysics: ckpt.enablePhysics,
        };
      },
      onClearCheckpointPreview: () => {
        applyLandmassPreview(params, resolution);
      },
      onResumeCheckpoint: async (bytes, backend) => {
        return await loadCheckpointBytes(bytes, backend);
      },
      onProbeServer: async (url, token) => {
        const cleanUrl = url.trim();
        if (!cleanUrl) throw new Error('Enter a server URL (e.g. http://127.0.0.1:8787).');
        const client = new RemoteWeatherClient(cleanUrl, token);
        return await client.fetchStatus();
      },
      onServerConnectToggle: async (url, token) => {
        return await connectToRemoteServer(url, token);
      },
      onServerPushLocal: async (url, token) => {
        if (remoteClient) {
          throw new Error('Disconnect remote monitor (or pull locally) before pushing a local state.');
        }
        const t0 = performance.now();
        const { bytes } = await captureActiveCheckpointBytes();
        const client = new RemoteWeatherClient(url, token);
        const status = await client.uploadCheckpoint(bytes);
        const ms = performance.now() - t0;
        const mb = (bytes.byteLength / (1024 * 1024)).toFixed(2);
        const dayStr = (status.world.simTimeSec / 86400).toFixed(2);
        return `Pushed ${mb} MB WSCK to ${status.server.target} (${status.server.threads}T) in ${ms.toFixed(0)} ms → C${status.world.gridN} Day ${dayStr} Step ${status.world.stepCount}`;
      },
      onServerPullToLocal: async (url, token) => {
        const client = remoteClient ?? new RemoteWeatherClient(url, token);
        const { bytes } = await client.downloadCheckpoint();
        return await loadCheckpointBytes(bytes);
      },
      onServerControl: async (cmd: RemoteControlCommand) => {
        if (!remoteClient) return;
        const st = await remoteClient.sendControl(cmd);
        hud.setRemoteServerState(
          true,
          formatRemoteServerBanner(st, lastRemoteSlabKb, lastRemoteRttMs),
          st.server.paused,
          st.server.targetSpeedRt,
          st.server.role ?? 'admin',
        );
        void syncRemoteServerFrame(remoteClient, false);
      },
    },
  );

  renderer.camera.setOnPick((cx, cy) => {
    const hit = renderer.camera.pickUnitSphere(cx, cy);
    probeDir = hit;
    if (!hit) {
      hud.updateProbe(null);
      return;
    }
    if (hasActiveAtmosphere() && cachedSurf2d && cachedDiag2d) {
      hud.updateProbe(
        buildProbeData(hit, grid, surface, cachedSurf2d, cachedDiag2d, getActiveSimTime(), params),
      );
    } else if (grid && surface) {
      hud.updateProbe(buildPreviewProbeData(hit, grid, surface));
    }
  });

  // Start in unobstructed Landmass Preview mode (default 95% water) — do NOT start atmosphere yet!
  applyLandmassPreview(params, resolution);

  // Support direct shareable links: weather.html#server=https://...&token=<viewer-token> (or ?server=...)
  // Putting tokens in the URL #fragment keeps them out of HTTP requests and server/proxy logs.
  {
    const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
    const queryParams = new URLSearchParams(window.location.search);
    const autoServer = (hashParams.get('server') ?? queryParams.get('server') ?? '').trim();
    const autoToken = (hashParams.get('token') ?? queryParams.get('token') ?? '').trim();
    if (autoServer) {
      hud.selectSetupTab('server');
      hud.setServerConnectionInputs(autoServer, autoToken);
      hud.setSetupServerStatus(`Auto-connecting to ${autoServer}...`);
      void connectToRemoteServer(autoServer, autoToken).catch((err) => {
        hud.setSetupServerStatus(`Auto-connect failed: ${String(err)}`);
      });
    }
  }

  // Main animation loop
  let prevFrameMs = performance.now();
  let fpsSmooth = 60.0;
  let frameMsSmooth = 16.7;
  let adaptiveMaxSteps = resolution >= 96 ? 6 : 12;
  let lastAdaptMs = prevFrameMs;
  let stepAccum = 0.0;
  let stepsDoneWindow = 0;
  let stepsWindowStartMs = prevFrameMs;
  let stepsPerSecSmooth = 0;

  function frame(nowMs: number): void {
    const rawFrameMs = Math.min(500, Math.max(1, nowMs - prevFrameMs));
    const dtFrame = Math.min(0.05, rawFrameMs * 0.001);
    prevFrameMs = nowMs;
    fpsSmooth = fpsSmooth * 0.9 + (1000.0 / rawFrameMs) * 0.1;
    frameMsSmooth = frameMsSmooth * 0.85 + rawFrameMs * 0.15;

    if (remoteClient) {
      // Live Server Monitor mode — poll Owner God-View slab (~1.5 Hz) & render 3D WebGPU globe
      if (!remotePollInFlight && nowMs - lastRemotePollMs >= 650) {
        lastRemotePollMs = nowMs;
        const cli = remoteClient;
        syncRemoteServerFrame(cli, false).catch((err) => {
          if (cli === remoteClient) {
            hud.setCheckpointStatus(`Server poll warning: ${String(err)}`);
          }
        });
      }
      const sun = computeSunDirection(getActiveSimTime(), params);
      renderer.render(
        canvas,
        dtFrame,
        renderOpts,
        sun,
        (params.axialTiltDeg * Math.PI) / 180.0,
        probeDir,
      );
    } else if (hasActiveAtmosphere() && !profilingActive) {
      const tEnc0 = performance.now();
      const hardMaxSteps =
        activeBackend === 'gpu'
          ? resolution >= 96
            ? 24
            : 36 // stays <= 48 steps/submit (TDR-safe)
          : activeBackend === 'wasm'
            ? resolution >= 96
              ? 1
              : 3
            : 1;
      const curDt = getActiveDtDyn();
      let stepsThisFrame = 0;
      let capHit = false;
      if (pendingJumpSteps > 0) {
        stepsThisFrame = Math.min(Math.min(adaptiveMaxSteps, hardMaxSteps), pendingJumpSteps);
        capHit = stepsThisFrame >= Math.min(adaptiveMaxSteps, hardMaxSteps);
        pendingJumpSteps -= stepsThisFrame;
        if (pendingJumpSteps === 0) {
          hud.setJumpStatus('');
        } else {
          const pct = Math.round(((totalJumpSteps - pendingJumpSteps) / Math.max(1, totalJumpSteps)) * 100);
          hud.setJumpStatus(`Fast-forwarding atmosphere... ${pct}%`);
        }
      } else if (!paused) {
        const targetSimSec = speedHrsPerSec * 3600.0 * dtFrame;
        stepAccum += targetSimSec / curDt;
        const wanted = Math.floor(stepAccum);
        const cap = Math.min(adaptiveMaxSteps, hardMaxSteps);
        stepsThisFrame = Math.min(cap, wanted);
        capHit = wanted >= cap;
        stepAccum -= stepsThisFrame;
        if (stepAccum > cap) stepAccum = 0;
      }

      if (nowMs - lastAdaptMs >= 150) {
        if (capHit && frameMsSmooth < 26.0 && adaptiveMaxSteps < hardMaxSteps) {
          adaptiveMaxSteps++;
          lastAdaptMs = nowMs;
        } else if (stepsThisFrame > 1 && frameMsSmooth > 44.0 && adaptiveMaxSteps > 1) {
          adaptiveMaxSteps--;
          lastAdaptMs = nowMs;
        }
      }

      const needUpperAir = renderOpts.vizMode === 1 && renderOpts.windLevel > 0;

      if (gpuSolver) {
        if (stepsThisFrame > 0) {
          gpuSolver.stepMany(stepsThisFrame);
          stepsDoneWindow += stepsThisFrame;
        }
      } else if (wasmSolver) {
        if (stepsThisFrame > 0) {
          wasmSolver.stepMany(stepsThisFrame);
          stepsDoneWindow += stepsThisFrame;
          wasmUpperAirDirty = true;
          const { surf2d, diag2d } = wasmSolver.packRender2D();
          const state3d = needUpperAir ? wasmSolver.packRender3D() : null;
          renderer.uploadWasmFrame(surf2d, diag2d, state3d);
          if (needUpperAir) wasmUpperAirDirty = false;
        } else if (needUpperAir && wasmUpperAirDirty) {
          const { surf2d, diag2d } = wasmSolver.packRender2D();
          const state3d = wasmSolver.packRender3D();
          renderer.uploadWasmFrame(surf2d, diag2d, state3d);
          wasmUpperAirDirty = false;
        }
      } else if (cpuSolver) {
        if (stepsThisFrame > 0) {
          cpuSolver.stepMany(stepsThisFrame);
          stepsDoneWindow += stepsThisFrame;
          wasmUpperAirDirty = true;
          renderer.uploadWasmFrame(
            cpuSolver.surf2d,
            cpuSolver.diag2d,
            needUpperAir ? cpuSolver.state3d : null,
          );
          if (needUpperAir) wasmUpperAirDirty = false;
        } else if (needUpperAir && wasmUpperAirDirty) {
          renderer.uploadWasmFrame(cpuSolver.surf2d, cpuSolver.diag2d, cpuSolver.state3d);
          wasmUpperAirDirty = false;
        }
      }

      if (nowMs - stepsWindowStartMs >= 500) {
        stepsPerSecSmooth = (stepsDoneWindow * 1000) / (nowMs - stepsWindowStartMs);
        stepsDoneWindow = 0;
        stepsWindowStartMs = nowMs;
      }

      // Render 3D globe + GPU streamlines every frame
      const sun = computeSunDirection(getActiveSimTime(), params);
      renderer.render(
        canvas,
        dtFrame,
        renderOpts,
        sun,
        (params.axialTiltDeg * Math.PI) / 180.0,
        probeDir,
      );
      const encMs = performance.now() - tEnc0;
      encodeCpuMsSmooth = encodeCpuMsSmooth === 0 ? encMs : encodeCpuMsSmooth * 0.9 + encMs * 0.1;

      // Periodic telemetry, zonal chart & clicked probe refresh (~4 Hz)
      if (gpuSolver) {
        if (!readbackInFlight && nowMs - lastReadbackMs >= 260) {
          readbackInFlight = true;
          lastReadbackMs = nowMs;
          const tRbStart = performance.now();
          const solverRef = gpuSolver;
          const tSnap = solverRef.simTimeSec;
          solverRef
            .readbackSurfaceAndDiag()
            .then(({ surf2d, diag2d }) => {
              if (solverRef !== gpuSolver) return;
              const rttMs = performance.now() - tRbStart;
              readbackRttMsSmooth = readbackRttMsSmooth === 0 ? rttMs : readbackRttMsSmooth * 0.8 + rttMs * 0.2;
              refreshHudFrom2D(surf2d, diag2d, tSnap);
            })
            .catch(() => {})
            .finally(() => {
              readbackInFlight = false;
            });
        }
      } else if (nowMs - lastReadbackMs >= 260) {
        lastReadbackMs = nowMs;
        if (wasmSolver) {
          refreshHudFrom2D(wasmSolver.surf2dOut, wasmSolver.diag2dOut, wasmSolver.simTimeSec);
        } else if (cpuSolver) {
          refreshHudFrom2D(cpuSolver.surf2d, cpuSolver.diag2d, cpuSolver.simTimeSec);
        }
      }
    } else if (!hasActiveAtmosphere()) {
      // Landmass Preview Mode — render 3D planet topology & graticule with zero NWP compute
      const sun = computeSunDirection(0, params);
      renderer.render(
        canvas,
        dtFrame,
        renderOpts,
        sun,
        (params.axialTiltDeg * Math.PI) / 180.0,
        probeDir,
      );
    }

    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
}

void bootstrap();
