/**
 * Standalone entry point for WindSim's Global NWP Weather Simulation Demo (weather.html).
 *
 * Orchestrates a two-stage interactive workflow:
 *   1. Planet Setup & Landmass Preview — instant 3D cubed-sphere terrain/bathymetry
 *      preview (default 95% water) while adjusting Seed, Axial Tilt, Grid (C48/C64/C96),
 *      and Ocean Coverage, with zero atmospheric simulation running yet.
 *   2. Atmosphere Simulation — builds the 12-level WebGPU compute NWP solver on demand,
 *      spins up global weather, renders zero-copy overlays + dense curved wind streamlines,
 *      and drives live zonal climate profiling, click-to-probe telemetry & CPU-GPU parity.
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
  let initialMassKg = 1.0;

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

  function teardownAtmosphere(): void {
    buildToken++;
    pendingJumpSteps = 0;
    totalJumpSteps = 0;
    paused = false;
    if (gpuSolver) {
      gpuSolver.destroy();
      gpuSolver = null;
    }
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

    if (gpuSolver) {
      gpuSolver.destroy();
      gpuSolver = null;
    }

    params = { ...newParams };
    resolution = newRes;
    grid = getOrBuildGrid(resolution, params.radiusM);
    surface = generatePlanetSurface(grid, params);
    hud.updatePreviewSummary(makePreviewSummary(grid, surface, resolution));

    // Initialize realistic balanced climate on CPU, then upload once to GPU
    const cpuInit = new NwpCpuSolver(grid, params, {
      enablePhysics: true,
      enableHyperdiff: true,
    });
    initialMassKg = cpuInit.computeSummary().totalMassKg;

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

    cachedSurf2d = Float32Array.from(cpuInit.surf2d);
    cachedDiag2d = Float32Array.from(cpuInit.diag2d);

    hud.setAtmosphereActive(true, paused);
    if (probeDir) {
      hud.updateProbe(
        buildProbeData(probeDir, grid, surface, cachedSurf2d, cachedDiag2d, gpuSolver.simTimeSec, params),
      );
    }

    // Queue an automatic 6-day spin-up so baroclinic lows, ITCZ & trades emerge right away!
    adaptiveMaxSteps = resolution >= 96 ? 6 : 12;
    lastAdaptMs = performance.now();
    const stepsPerDay = Math.round(86400 / gpuSolver.dtDyn);
    pendingJumpSteps = stepsPerDay * 6;
    totalJumpSteps = pendingJumpSteps;
    hud.setJumpStatus('Spinning up atmosphere (6 simulated days)...');
  }

  async function runCpuVsGpuParity(): Promise<string> {
    const testN = 16;
    const pTest = createDefaultPlanetParams(params.seed);
    pTest.oceanFraction = 0.68; // ensure ample land & ocean columns in C16 parity check
    const gTest = buildCubedSphereGrid(testN, pTest.radiusM);
    generatePlanetSurface(gTest, pTest);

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

    const nSteps = 6; // includes 2 full physics passes + 6 RK3 dynamics + 6 hyperdiff passes!
    const tCpu0 = performance.now();
    cpu.stepMany(nSteps);
    const cpuMs = performance.now() - tCpu0;

    const tGpu0 = performance.now();
    gpu.stepMany(nSteps);
    const gpuOut = await gpu.readbackFullState();
    const gpuMs = performance.now() - tGpu0;

    let maxPsRel = 0;
    let maxVErr = 0;
    let maxVRef = 1.0;
    let maxThRel = 0;
    let maxCapeDiff = 0;
    for (let c = 0; c < gTest.numCells; c++) {
      const psC = cpu.surf2d[c * SURF2D_FLOATS];
      const psG = gpuOut.surf2d[c * SURF2D_FLOATS];
      maxPsRel = Math.max(maxPsRel, Math.abs(psC - psG) / Math.max(1, psC));

      const capeC = cpu.diag2d[c * DIAG2D_FLOATS + 4];
      const capeG = gpuOut.diag2d[c * DIAG2D_FLOATS + 4];
      maxCapeDiff = Math.max(maxCapeDiff, Math.abs(capeC - capeG));

      for (let k = 0; k < NUM_LEVELS; k++) {
        const i = (c * NUM_LEVELS + k) * STATE3D_FLOATS;
        const dv = Math.hypot(
          cpu.state3d[i] - gpuOut.state3d[i],
          cpu.state3d[i + 1] - gpuOut.state3d[i + 1],
          cpu.state3d[i + 2] - gpuOut.state3d[i + 2],
        );
        const vm = Math.hypot(cpu.state3d[i], cpu.state3d[i + 1], cpu.state3d[i + 2]);
        if (dv > maxVErr) maxVErr = dv;
        if (vm > maxVRef) maxVRef = vm;
        const thC = cpu.state3d[i + 3];
        const thG = gpuOut.state3d[i + 3];
        maxThRel = Math.max(maxThRel, Math.abs(thC - thG) / Math.max(1, thC));
      }
    }
    gpu.destroy();

    return (
      `C16×12 (${nSteps} RK3+Phys steps):\n` +
      `CPU ${cpuMs.toFixed(1)} ms · GPU ${gpuMs.toFixed(1)} ms (${(cpuMs / Math.max(0.1, gpuMs)).toFixed(1)}×)\n` +
      `ps rel diff: ${(maxPsRel * 100).toExponential(2)}%\n` +
      `θ  rel diff: ${(maxThRel * 100).toExponential(2)}%\n` +
      `v  max diff: ${maxVErr.toExponential(2)} m/s (${((maxVErr / maxVRef) * 100).toExponential(2)}%)\n` +
      `CAPE diff:   ${maxCapeDiff.toFixed(2)} J/kg`
    );
  }

  async function runGpuProfile(): Promise<string> {
    const solver = gpuSolver;
    if (!solver) {
      return 'Build the atmosphere first to profile GPU execution.';
    }
    profilingActive = true;
    const liveFpsSnap = fpsSmooth;
    const liveStSnap = stepsPerSecSmooth;
    const batchCap = Math.max(6, adaptiveMaxSteps);

    try {
      const nwpProf = await solver.profileSteps(batchCap, 6);
      if (solver !== gpuSolver) return 'Profile aborted (planet rebuilt).';

      const sun = computeSunDirection(solver.simTimeSec, params);
      const renderProf = await renderer.profileFrame(
        canvas,
        renderOpts,
        sun,
        (params.axialTiltDeg * Math.PI) / 180.0,
        probeDir,
        4,
      );

      const renderGpuMs = renderProf.particlesGpuMs + renderProf.renderPassGpuMs;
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
      },
      onBuildAtmosphere: (p, res) => {
        void buildAtmosphere(p, res);
      },
      onReturnToPreview: () => {
        applyLandmassPreview(params, resolution);
      },
      onRenderOptionsChange: (opts) => {
        renderOpts = opts;
      },
      onSpeedChange: (hrs) => {
        speedHrsPerSec = hrs;
      },
      onTogglePause: () => {
        paused = !paused;
        return paused;
      },
      onJumpDays: (days) => {
        if (!gpuSolver) return;
        const steps = Math.round((days * 86400) / gpuSolver.dtDyn);
        pendingJumpSteps += steps;
        totalJumpSteps = pendingJumpSteps;
        hud.setJumpStatus(`Fast-forwarding +${days} simulated days...`);
      },
      onRunParityCheck: runCpuVsGpuParity,
      onRunGpuProfile: runGpuProfile,
    },
  );

  renderer.camera.setOnPick((cx, cy) => {
    const hit = renderer.camera.pickUnitSphere(cx, cy);
    probeDir = hit;
    if (!hit) {
      hud.updateProbe(null);
      return;
    }
    if (gpuSolver && cachedSurf2d && cachedDiag2d) {
      hud.updateProbe(
        buildProbeData(hit, grid, surface, cachedSurf2d, cachedDiag2d, gpuSolver.simTimeSec, params),
      );
    } else if (grid && surface) {
      hud.updateProbe(buildPreviewProbeData(hit, grid, surface));
    }
  });

  // Start in unobstructed Landmass Preview mode (default 95% water) — do NOT start atmosphere yet!
  applyLandmassPreview(params, resolution);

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

    if (gpuSolver && !profilingActive) {
      const tEnc0 = performance.now();
      const hardMaxSteps = resolution >= 96 ? 24 : 36; // stays <= 48 steps/submit (TDR-safe)
      let stepsThisFrame = 0;
      let capHit = false;
      if (pendingJumpSteps > 0) {
        // Adaptive chunked fast-forward: scales up on fast GPUs, stays responsive & TDR-safe on slow GPUs
        stepsThisFrame = Math.min(adaptiveMaxSteps, pendingJumpSteps);
        capHit = stepsThisFrame >= adaptiveMaxSteps;
        pendingJumpSteps -= stepsThisFrame;
        if (pendingJumpSteps === 0) {
          hud.setJumpStatus('');
        } else {
          const pct = Math.round(((totalJumpSteps - pendingJumpSteps) / Math.max(1, totalJumpSteps)) * 100);
          hud.setJumpStatus(`Fast-forwarding atmosphere... ${pct}%`);
        }
      } else if (!paused) {
        const targetSimSec = speedHrsPerSec * 3600.0 * dtFrame;
        stepAccum += targetSimSec / gpuSolver.dtDyn;
        const wanted = Math.floor(stepAccum);
        stepsThisFrame = Math.min(adaptiveMaxSteps, wanted);
        capHit = wanted >= adaptiveMaxSteps;
        stepAccum -= stepsThisFrame;
        if (stepAccum > adaptiveMaxSteps) stepAccum = 0;
      }

      // Adapt per-frame step budget every ~150 ms targeting ~33 ms/frame (~30 FPS) when demand saturates the cap
      if (nowMs - lastAdaptMs >= 150) {
        if (capHit && frameMsSmooth < 26.0 && adaptiveMaxSteps < hardMaxSteps) {
          adaptiveMaxSteps++;
          lastAdaptMs = nowMs;
        } else if (stepsThisFrame > 1 && frameMsSmooth > 44.0 && adaptiveMaxSteps > 1) {
          adaptiveMaxSteps--;
          lastAdaptMs = nowMs;
        }
      }

      if (stepsThisFrame > 0) {
        gpuSolver.stepMany(stepsThisFrame);
        stepsDoneWindow += stepsThisFrame;
      }

      if (nowMs - stepsWindowStartMs >= 500) {
        stepsPerSecSmooth = (stepsDoneWindow * 1000) / (nowMs - stepsWindowStartMs);
        stepsDoneWindow = 0;
        stepsWindowStartMs = nowMs;
      }

      // Render 3D globe + GPU streamlines zero-copy every frame
      const sun = computeSunDirection(gpuSolver.simTimeSec, params);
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

      // Periodic non-blocking async readback (~4 Hz) for telemetry, zonal chart & clicked probe
      if (!readbackInFlight && nowMs - lastReadbackMs >= 260) {
        readbackInFlight = true;
        lastReadbackMs = nowMs;
        const tRbStart = performance.now();
        const solverRef = gpuSolver;
        const gridRef = grid;
        const surfRef = surface;
        const tSnap = solverRef.simTimeSec;
        solverRef
          .readbackSurfaceAndDiag()
          .then(({ surf2d, diag2d }) => {
            if (solverRef !== gpuSolver) return; // stale world rebuilt or returned to preview
            const rttMs = performance.now() - tRbStart;
            readbackRttMsSmooth = readbackRttMsSmooth === 0 ? rttMs : readbackRttMsSmooth * 0.8 + rttMs * 0.2;
            const tTel0 = performance.now();
            cachedSurf2d = surf2d;
            cachedDiag2d = diag2d;
            const summary = summarizeGlobalState(gridRef, surf2d, diag2d, tSnap, params);
            const massDrift = Math.abs(summary.totalMassKg - initialMassKg) / Math.max(1, initialMassKg);
            hud.updateTelemetry(summary, massDrift, fpsSmooth, stepsPerSecSmooth, gridRef.N);
            hud.drawZonalChart(
              computeZonalProfile(gridRef, diag2d, summary.declDeg, summary.itczLatDeg),
            );
            if (probeDir) {
              hud.updateProbe(
                buildProbeData(probeDir, gridRef, surfRef, surf2d, diag2d, tSnap, params),
              );
            }
            const telMs = performance.now() - tTel0;
            telemetryCpuMsSmooth = telemetryCpuMsSmooth === 0 ? telMs : telemetryCpuMsSmooth * 0.8 + telMs * 0.2;
          })
          .catch(() => {})
          .finally(() => {
            readbackInFlight = false;
          });
      }
    } else if (!gpuSolver) {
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
