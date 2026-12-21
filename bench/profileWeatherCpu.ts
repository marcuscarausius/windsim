import { performance } from 'node:perf_hooks';
import { buildCubedSphereGrid } from '../src/weather/cubedSphere';
import { NwpCpuSolver } from '../src/weather/nwpCpu';
import {
  GridResolution,
  createDefaultPlanetParams,
  recommendedDynamicsDt,
} from '../src/weather/planetConfig';
import { generatePlanetSurface } from '../src/weather/planetGenerator';

function parseResolutions(): GridResolution[] {
  const arg = process.argv.find((a) => a.startsWith('--res='));
  if (!arg) return [48, 64, 96];
  const vals = arg
    .slice('--res='.length)
    .split(',')
    .map((s) => Number(s.trim()))
    .filter((n): n is GridResolution => [16, 24, 32, 48, 64, 96].includes(n));
  return vals.length > 0 ? vals : [48, 64, 96];
}

function profileResolution(res: GridResolution, numSteps: number): void {
  const params = createDefaultPlanetParams(1337);
  const tGrid0 = performance.now();
  const grid = buildCubedSphereGrid(res, params.radiusM);
  generatePlanetSurface(grid, params);
  const gridMs = performance.now() - tGrid0;

  const dtDyn = recommendedDynamicsDt(res, params.radiusM);
  const solver = new NwpCpuSolver(grid, params, {
    dtDyn,
    physicsInterval: 3,
    enablePhysics: true,
    enableHyperdiff: true,
  });

  // Warmup 3 steps (1 full physics cycle) to stabilize V8 JIT
  solver.stepMany(3);
  const mass0 = solver.computeSummary().totalMassKg;

  let hydroMs = 0;
  let gradMs = 0;
  let fluxMs = 0;
  let hyperMs = 0;
  let physMs = 0;
  let physCalls = 0;

  const dt = solver.dtDyn;
  for (let s = 0; s < numSteps; s++) {
    // Stage 0
    let t = performance.now();
    solver.computeHydrostatic(0);
    hydroMs += performance.now() - t;
    t = performance.now();
    solver.computeGradients(0);
    gradMs += performance.now() - t;
    t = performance.now();
    solver.computeFluxAndStage(0, 0, 1, 0, dt);
    fluxMs += performance.now() - t;

    // Stage 1
    t = performance.now();
    solver.computeHydrostatic(1);
    hydroMs += performance.now() - t;
    t = performance.now();
    solver.computeGradients(1);
    gradMs += performance.now() - t;
    t = performance.now();
    solver.computeFluxAndStage(0, 1, 2, 1, dt);
    fluxMs += performance.now() - t;

    // Stage 2
    t = performance.now();
    solver.computeHydrostatic(2);
    hydroMs += performance.now() - t;
    t = performance.now();
    solver.computeGradients(2);
    gradMs += performance.now() - t;
    t = performance.now();
    solver.computeFluxAndStage(0, 2, 0, 2, dt);
    fluxMs += performance.now() - t;

    // Hyperdiffusion
    t = performance.now();
    solver.applyHyperdiffusion(dt);
    hyperMs += performance.now() - t;

    solver.stepCount++;
    solver.simTimeSec += dt;

    if (solver.stepCount % solver.physicsInterval === 0) {
      t = performance.now();
      solver.stepColumnPhysics(dt * solver.physicsInterval);
      physMs += performance.now() - t;
      physCalls++;
    }
  }

  const summary = solver.computeSummary();
  const massDrift = Math.abs(summary.totalMassKg - mass0) / Math.max(1, mass0);

  const hydroStep = hydroMs / numSteps;
  const gradStep = gradMs / numSteps;
  const fluxStep = fluxMs / numSteps;
  const hyperStep = hyperMs / numSteps;
  const physStep = physMs / numSteps;
  const totStep = hydroStep + gradStep + fluxStep + hyperStep + physStep;
  const stepsPerDay = 86400 / dt;
  const minPerDay = (totStep * stepsPerDay) / 60000;
  const rtSpeedup = (dt * 1000) / Math.max(0.001, totStep);

  console.log(
    `C${String(res).padEnd(2)} (${String(grid.numCells).padStart(5)})`.padEnd(14) +
      `${dt}s`.padStart(6) +
      hydroStep.toFixed(1).padStart(8) +
      gradStep.toFixed(1).padStart(9) +
      fluxStep.toFixed(1).padStart(9) +
      hyperStep.toFixed(1).padStart(9) +
      physStep.toFixed(1).padStart(9) +
      totStep.toFixed(1).padStart(9) +
      `${minPerDay.toFixed(1)}m`.padStart(8) +
      `${rtSpeedup.toFixed(0)}x`.padStart(8) +
      `  drift=${massDrift.toExponential(1)} T2m=${summary.meanTemp2mC.toFixed(1)}C maxW=${summary.maxWind10Kt.toFixed(1)}kt (grid ${gridMs.toFixed(0)}ms, physCalls=${physCalls})`,
  );
}

function main(): void {
  const resolutions = parseResolutions();
  const stepsArg = process.argv.find((a) => a.startsWith('--steps='));
  const numSteps = stepsArg ? Math.max(3, Number(stepsArg.slice('--steps='.length))) : 6;

  console.log(`=== WindSim Global NWP JS CPU Baseline (Node.js V8, ${numSteps} steps/res, physicsInterval=3) ===\n`);
  console.log(
    'Grid (Cols)'.padEnd(14) +
      'dt'.padStart(6) +
      'Hydro'.padStart(8) +
      'Grad'.padStart(9) +
      'Flux'.padStart(9) +
      'Hyper'.padStart(9) +
      'ColPhys'.padStart(9) +
      'Tot(ms)'.padStart(9) +
      'Min/Day'.padStart(8) +
      'RTx'.padStart(8) +
      '  Telemetry',
  );
  console.log('-'.repeat(126));

  for (const res of resolutions) {
    profileResolution(res, numSteps);
  }
}

main();
