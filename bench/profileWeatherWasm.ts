import * as path from 'node:path';
import { pathToFileURL } from 'node:url';
import { performance } from 'node:perf_hooks';
import { GridResolution, createDefaultPlanetParams } from '../src/weather/planetConfig';
import { loadWasmWeatherRuntime } from '../src/weather/wasmWeather';

/**
 * Benchmarks WindSim's 12-level Global NWP C++17 + Google Highway WASM SIMD128 solver
 * in both Single-Threaded (1T) and Multi-Threaded Pthreads (4T, fixed 256 MB SAB) modes
 * across C48, C64, and C96 resolutions.
 *
 * Usage:
 *   npm run bench:weather-wasm
 *   npm run bench:weather-wasm -- --res=48,64,96 --steps=6
 */

function parseResList(): GridResolution[] {
  const arg = process.argv.find((a) => a.startsWith('--res='));
  if (!arg) return [48, 64, 96];
  return arg
    .slice('--res='.length)
    .split(',')
    .map((x) => parseInt(x.trim(), 10) as GridResolution)
    .filter((n) => n === 16 || n === 24 || n === 32 || n === 48 || n === 64 || n === 96);
}

function parseSteps(): number {
  const arg = process.argv.find((a) => a.startsWith('--steps='));
  return arg ? Math.max(3, parseInt(arg.slice('--steps='.length), 10)) : 6;
}

async function benchVariant(
  label: string,
  mt: boolean,
  threads: number,
  resolutions: GridResolution[],
  steps: number,
): Promise<void> {
  const wasmBaseUrl = pathToFileURL(path.resolve('public/wasm')).href + '/';
  const rt = await loadWasmWeatherRuntime({
    forceSingleThread: !mt,
    forceMultiThread: mt,
    threads,
    wasmBaseUrl,
  });
  console.log(`\n=== ${label} (${rt.label}) ===`);

  for (const res of resolutions) {
    const p = createDefaultPlanetParams(1337);
    const eng = rt.createEngine();
    eng.buildGrid(res, p, { enablePhysics: true, enableHyperdiff: true });
    eng.generatePlanetSurface(p);
    eng.initRealisticClimate();

    // Warmup 3 steps (includes 1 full column physics pass)
    eng.stepMany(3);

    const nSteps = res >= 96 ? Math.min(steps, 6) : steps;
    const t0 = performance.now();
    const ok = eng.stepMany(nSteps);
    const stepWallMs = performance.now() - t0;
    const msPerStep = stepWallMs / nSteps;

    const tP2 = performance.now();
    eng.packRender2D();
    const pack2dMs = performance.now() - tP2;

    const tP3 = performance.now();
    eng.packRender3D();
    const pack3dMs = performance.now() - tP3;

    const rtX = (eng.dtDyn * 1000.0) / Math.max(0.01, msPerStep);
    const minPerDay = ((86400.0 / eng.dtDyn) * msPerStep) / 60000.0;
    const sum = eng.computeSummary();
    console.log(
      `C${String(res).padEnd(2)} (${String(eng.numCells).padStart(5)} cols) | dt=${String(eng.dtDyn).padStart(3)}s | ` +
        `${msPerStep.toFixed(1).padStart(6)} ms/st | ${rtX.toFixed(0).padStart(5)}x RT (${minPerDay.toFixed(2)} min/d) | ` +
        `pack2D=${pack2dMs.toFixed(2)}ms pack3D=${pack3dMs.toFixed(2)}ms | finite=${ok && !sum.hasNonFinite}`,
    );
    eng.destroy();
  }
}

async function main(): Promise<void> {
  const resolutions = parseResList();
  const steps = parseSteps();
  console.log(`WindSim Global NWP WASM SIMD128 Benchmark (res=${resolutions.join(',')}, steps=${steps})`);

  await benchVariant('Single-Threaded WASM SIMD128', false, 1, resolutions, steps);
  await benchVariant('Multi-Threaded 4T Pthreads WASM SIMD128 (256 MB SAB)', true, 4, resolutions, steps);
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
