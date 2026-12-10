/**
 * Standalone entry point for WindSim's Global NWP Weather Simulation Demo (weather.html).
 *
 * Orchestrates procedural cubed-sphere planet generation, 8-level WebGPU compute
 * NWP integration, zero-copy 3D planet & wind-streamline rendering, live zonal
 * climate profiling, click-to-probe weather telemetry, and CPU-vs-GPU parity checks.
 */

import { Vec3 } from '../math/vec3';
import {
  CELL_GEOM_FLOATS,
  CubedSphereGrid,
  buildCubedSphereGrid,
  unitVecToCellIndex,
} from './cubedSphere';
import { GlobeRenderOptions, GlobeRenderer } from './globeRenderer';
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
  randomizePlanetParams,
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
    showClouds: true,
    showIsobars: true,
    showDayNight: true,
    showGraticule: true,
    showStreamlines: true,
    showStormGlow: true,
  };

  let speedHrsPerSec = 24; // 1 sim day per real second by default
  let paused = false;
  let pendingJumpSteps = 0;
  let totalJumpSteps = 0;

  let grid!: CubedSphereGrid;
  let surface!: GeneratedPlanetSurface;
  let gpuSolver: NwpGpuSolver | null = null;
  let initialMassKg = 1.0;

  let cachedSurf2d: Float32Array | null = null;
  let cachedDiag2d: Float32Array | null = null;
  let probeDir: Vec3 | null = null;
  let readbackInFlight = false;
  let lastReadbackMs = 0;

  async function buildWorld(newParams: PlanetParams, newRes: GridResolution): Promise<void> {
    params = { ...newParams };
    resolution = newRes;
    pendingJumpSteps = 0;
    totalJumpSteps = 0;

    if (gpuSolver) {
      gpuSolver.destroy();
      gpuSolver = null;
    }

    grid = buildCubedSphereGrid(resolution, params.radiusM);
    surface = generatePlanetSurface(grid, params);

    // Initialize realistic balanced climate on CPU, then upload once to GPU
    const cpuInit = new NwpCpuSolver(grid, params, {
      enablePhysics: true,
      enableHyperdiff: true,
    });
    initialMassKg = cpuInit.computeSummary().totalMassKg;

    gpuSolver = await NwpGpuSolver.create(renderer.device, grid, params, {
      dtDyn: cpuInit.dtDyn,
      physicsInterval: cpuInit.physicsInterval,
      enablePhysics: true,
      enableHyperdiff: true,
    });
    gpuSolver.uploadFromCpu(cpuInit);
    renderer.bindSolver(gpuSolver, surface.visualElevM);

    cachedSurf2d = Float32Array.from(cpuInit.surf2d);
    cachedDiag2d = Float32Array.from(cpuInit.diag2d);

    // Queue an automatic 6-day spin-up so baroclinic lows, ITCZ & trades emerge right away!
    const stepsPerDay = Math.round(86400 / gpuSolver.dtDyn);
    pendingJumpSteps = stepsPerDay * 6;
    totalJumpSteps = pendingJumpSteps;
    hud.setJumpStatus('Spinning up atmosphere (6 simulated days)...');
  }

  async function runCpuVsGpuParity(): Promise<string> {
    const testN = 16;
    const pTest = createDefaultPlanetParams(params.seed);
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
      `C16×8 (${nSteps} RK3+Phys steps):\n` +
      `CPU ${cpuMs.toFixed(1)} ms · GPU ${gpuMs.toFixed(1)} ms (${(cpuMs / Math.max(0.1, gpuMs)).toFixed(1)}×)\n` +
      `ps rel diff: ${(maxPsRel * 100).toExponential(2)}%\n` +
      `θ  rel diff: ${(maxThRel * 100).toExponential(2)}%\n` +
      `v  max diff: ${maxVErr.toExponential(2)} m/s (${((maxVErr / maxVRef) * 100).toExponential(2)}%)\n` +
      `CAPE diff:   ${maxCapeDiff.toFixed(2)} J/kg`
    );
  }

  const hud = new WeatherHudController(
    hudRoot,
    params,
    resolution,
    renderOpts,
    speedHrsPerSec,
    {
      onResolutionChange: (res) => {
        void buildWorld(params, res);
      },
      onParamsLiveUpdate: (p) => {
        params = { ...p };
        gpuSolver?.updateParams(params);
      },
      onRebuildPlanet: (p) => {
        void buildWorld(p, resolution);
      },
      onRandomizePlanet: () => {
        const randP = randomizePlanetParams(undefined, params.yearDays);
        randP.diurnalCycle = params.diurnalCycle;
        hud.syncPlanetParams(randP);
        void buildWorld(randP, resolution);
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
    },
  );

  renderer.camera.setOnPick((cx, cy) => {
    const hit = renderer.camera.pickUnitSphere(cx, cy);
    probeDir = hit;
    if (hit && cachedSurf2d && cachedDiag2d && gpuSolver) {
      hud.updateProbe(
        buildProbeData(hit, grid, surface, cachedSurf2d, cachedDiag2d, gpuSolver.simTimeSec, params),
      );
    } else if (!hit) {
      hud.updateProbe(null);
    }
  });

  await buildWorld(params, resolution);

  // Main animation loop
  let prevFrameMs = performance.now();
  let fpsSmooth = 60.0;
  let stepAccum = 0.0;
  let stepsDoneWindow = 0;
  let stepsWindowStartMs = prevFrameMs;
  let stepsPerSecSmooth = 0;

  function frame(nowMs: number): void {
    const dtFrame = Math.min(0.05, Math.max(0.001, (nowMs - prevFrameMs) * 0.001));
    prevFrameMs = nowMs;
    fpsSmooth = fpsSmooth * 0.9 + (1.0 / dtFrame) * 0.1;

    if (gpuSolver) {
      let stepsThisFrame = 0;
      if (pendingJumpSteps > 0) {
        // Chunked fast-forward so UI & 3D planet animate smoothly while spinning up!
        const chunk = resolution >= 96 ? 12 : 24;
        stepsThisFrame = Math.min(chunk, pendingJumpSteps);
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
        const maxStepsPerFrame = resolution >= 96 ? 12 : 24;
        stepsThisFrame = Math.min(maxStepsPerFrame, Math.floor(stepAccum));
        stepAccum -= stepsThisFrame;
        if (stepAccum > maxStepsPerFrame) stepAccum = 0;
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

      // Periodic non-blocking async readback (~4 Hz) for telemetry, zonal chart & clicked probe
      if (!readbackInFlight && nowMs - lastReadbackMs >= 260) {
        readbackInFlight = true;
        lastReadbackMs = nowMs;
        const solverRef = gpuSolver;
        const gridRef = grid;
        const surfRef = surface;
        const tSnap = solverRef.simTimeSec;
        solverRef
          .readbackSurfaceAndDiag()
          .then(({ surf2d, diag2d }) => {
            if (solverRef !== gpuSolver) return; // stale world rebuilt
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
          })
          .catch(() => {})
          .finally(() => {
            readbackInFlight = false;
          });
      }
    }

    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
}

void bootstrap();
