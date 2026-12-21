import { describe, expect, it } from 'vitest';
import { CELL_GEOM_FLOATS, buildCubedSphereGrid } from '../src/weather/cubedSphere';
import {
  applyGeographyToGrid,
  decodeOwnerGlobalSlabIntoRenderBuffers,
  decodeWsckCheckpoint,
  encodeWsckCheckpoint,
  extractStaticGeography,
} from '../src/weather/nwpCheckpoint';
import {
  DIAG2D_FLOATS,
  NwpCpuSolver,
  STATE3D_FLOATS,
  SURF2D_FLOATS,
} from '../src/weather/nwpCpu';
import { NUM_LEVELS, createDefaultPlanetParams } from '../src/weather/planetConfig';
import { generatePlanetSurface, setSyntheticTopography } from '../src/weather/planetGenerator';
import { WasmWeatherRuntime, loadWasmWeatherRuntime } from '../src/weather/wasmWeather';

async function verifyMoistParityWithRuntime(rt: WasmWeatherRuntime): Promise<void> {
  const params = createDefaultPlanetParams(1337);
  params.oceanFraction = 0.68;
  const grid = buildCubedSphereGrid(16, params.radiusM);
  const surface = generatePlanetSurface(grid, params);

  // 1. Verify C++ WASM procedural planet generator matches JS generator
  const genEng = rt.createEngine();
  genEng.buildGrid(16, params, { enablePhysics: true, enableHyperdiff: true });
  const geo = genEng.generatePlanetSurface(params);
  const wasmElev = genEng.getElevArray();
  const wasmLand = genEng.getLandFracArray();
  let landMismatch = 0;
  let maxElevDiff = 0;
  for (let c = 0; c < grid.numCells; c++) {
    if (Math.abs(wasmLand[c] - surface.landFrac[c]) > 0.1) landMismatch++;
    maxElevDiff = Math.max(maxElevDiff, Math.abs(wasmElev[c] - grid.cellGeom[c * CELL_GEOM_FLOATS + 12]));
  }
  expect(landMismatch).toBe(0);
  expect(maxElevDiff).toBeLessThan(0.05);
  expect(Math.abs(geo.actualOceanFraction - surface.actualOceanFraction)).toBeLessThan(1e-4);
  genEng.destroy();

  // 2. Verify C16x12 6-step full moist RK3 + Hyperdiff + Column Physics parity vs JS CPU Reference
  const cpu = new NwpCpuSolver(grid, params, {
    enablePhysics: true,
    enableHyperdiff: true,
  });
  const wasm = rt.createEngine();
  wasm.buildGrid(16, params, {
    dtDyn: cpu.dtDyn,
    physicsInterval: cpu.physicsInterval,
    enablePhysics: true,
    enableHyperdiff: true,
  });
  wasm.uploadFromCpu(cpu, surface);

  const nSteps = 6;
  cpu.stepMany(nSteps);
  const finiteOk = wasm.stepMany(nSteps);
  expect(finiteOk).toBe(true);

  const { surf2d, diag2d } = wasm.packRender2D();
  const state3d = wasm.packRender3D();

  let maxPsRel = 0;
  let maxThRel = 0;
  let maxVErr = 0;
  let maxVRef = 1.0;
  let maxCapeDiff = 0;
  let minQ = Infinity;

  for (let c = 0; c < grid.numCells; c++) {
    const psR = cpu.surf2d[c * SURF2D_FLOATS];
    const psW = surf2d[c * SURF2D_FLOATS];
    maxPsRel = Math.max(maxPsRel, Math.abs(psR - psW) / Math.max(1, psR));
    maxCapeDiff = Math.max(
      maxCapeDiff,
      Math.abs(cpu.diag2d[c * DIAG2D_FLOATS + 4] - diag2d[c * DIAG2D_FLOATS + 4]),
    );

    for (let k = 0; k < NUM_LEVELS; k++) {
      const i = (c * NUM_LEVELS + k) * STATE3D_FLOATS;
      const dv = Math.hypot(
        cpu.state3d[i] - state3d[i],
        cpu.state3d[i + 1] - state3d[i + 1],
        cpu.state3d[i + 2] - state3d[i + 2],
      );
      const vm = Math.hypot(cpu.state3d[i], cpu.state3d[i + 1], cpu.state3d[i + 2]);
      if (dv > maxVErr) maxVErr = dv;
      if (vm > maxVRef) maxVRef = vm;
      const thR = cpu.state3d[i + 3];
      const thW = state3d[i + 3];
      maxThRel = Math.max(maxThRel, Math.abs(thR - thW) / Math.max(1, thR));
      if (state3d[i + 4] < minQ) minQ = state3d[i + 4];
    }
  }

  expect(maxPsRel * 100).toBeLessThan(1e-3);
  expect(maxThRel * 100).toBeLessThan(2e-3);
  expect((maxVErr / maxVRef) * 100).toBeLessThan(5e-3);
  expect(maxCapeDiff).toBeLessThan(0.5);
  expect(minQ).toBeGreaterThanOrEqual(0.0);

  // 3. Verify non-shared JS upload buffer invariant (critical for WebGPU queue.writeBuffer!)
  expect(surf2d.buffer instanceof ArrayBuffer).toBe(true);
  expect(diag2d.buffer instanceof ArrayBuffer).toBe(true);
  expect(state3d.buffer instanceof ArrayBuffer).toBe(true);

  wasm.destroy();
}

describe('WASM SIMD128 Global NWP Weather Engine (C++17 + Google Highway)', () => {
  it('passes exact 3,500 m mountain lake-at-rest and Williamson TC2 conservation in 1T WASM SIMD128', async () => {
    const rt = await loadWasmWeatherRuntime({ forceSingleThread: true });
    expect(rt.targetName).toMatch(/wasm/i);
    expect(rt.isMultiThreaded).toBe(false);

    // Lake-at-rest over 3,500 m Gaussian mountain
    const params = createDefaultPlanetParams(42);
    const grid = buildCubedSphereGrid(16, params.radiusM);
    setSyntheticTopography(grid, (_rx, _ry, _rz, lat, lon) => {
      const dLat = lat - Math.PI / 6;
      const dLon = lon - Math.PI / 4;
      const elevM = 3500.0 * Math.exp(-(dLat * dLat + dLon * dLon) / (0.28 * 0.28));
      return { elevM, landFrac: elevM > 50 ? 1 : 0 };
    });

    const lake = rt.createEngine();
    lake.buildGrid(16, params, { enablePhysics: false, enableHyperdiff: true });
    lake.importSurfaceFromGrid(grid);
    lake.initIsothermalRest(288.0);
    const mass0 = lake.computeSummary().totalMassKg;
    expect(lake.stepMany(20)).toBe(true);
    const lakeSum = lake.computeSummary();
    expect(lakeSum.hasNonFinite).toBe(false);
    expect(lakeSum.maxWind10Kt).toBeLessThan(0.01);
    expect(Math.abs(lakeSum.totalMassKg - mass0) / mass0).toBeLessThan(1e-6);
    lake.destroy();

    // Williamson TC2 solid-body rotation (1 day)
    const tc2 = rt.createEngine();
    tc2.buildGrid(16, createDefaultPlanetParams(1), { enablePhysics: false, enableHyperdiff: false });
    tc2.initWilliamson2(30.0);
    const tcMass0 = tc2.computeSummary().totalMassKg;
    const stepsPerDay = Math.round(86400 / tc2.dtDyn);
    expect(tc2.stepMany(stepsPerDay)).toBe(true);
    const tcSum = tc2.computeSummary();
    expect(tcSum.hasNonFinite).toBe(false);
    expect(Math.abs(tcSum.totalMassKg - tcMass0) / tcMass0).toBeLessThan(1e-6);
    tc2.destroy();
  }, 30000);

  it('achieves tight C16x12 full moist parity vs JS CPU Reference in 1T WASM SIMD128', async () => {
    const rt = await loadWasmWeatherRuntime({ forceSingleThread: true });
    await verifyMoistParityWithRuntime(rt);
  }, 30000);

  it('achieves tight C16x12 full moist parity & non-shared WebGPU upload buffers in 4T Pthreads WASM SIMD128', async () => {
    const rt = await loadWasmWeatherRuntime({ forceMultiThread: true, threads: 4 });
    expect(rt.isMultiThreaded).toBe(true);
    expect(rt.numThreads).toBe(4);
    await verifyMoistParityWithRuntime(rt);
  }, 30000);

  it('round-trips lossless float32 checkpoints bit-identically and extracts fog-of-war stencils & WeatherFeed samples', async () => {
    const rt = await loadWasmWeatherRuntime({ forceSingleThread: true });
    const params = createDefaultPlanetParams(777);
    params.oceanFraction = 0.75;

    const engA = rt.createEngine();
    engA.buildGrid(16, params, { enablePhysics: true, enableHyperdiff: true });
    engA.generatePlanetSurface(params);
    engA.initRealisticClimate();
    expect(engA.stepMany(6)).toBe(true);

    // Serialize lossless checkpoint
    const ck = engA.serializeCheckpoint();
    expect(ck.byteLength).toBeGreaterThan(100_000);

    // Resume into separate engine instance & verify bit-exact evolution over 6 more steps
    const engB = rt.createEngine();
    engB.buildGrid(16, createDefaultPlanetParams(1), { enablePhysics: true, enableHyperdiff: true });
    expect(engB.deserializeCheckpoint(ck)).toBe(true);

    expect(engA.stepMany(6)).toBe(true);
    expect(engB.stepMany(6)).toBe(true);

    const a2 = engA.packRender2D();
    const b2 = engB.packRender2D();
    const a3 = engA.packRender3D();
    const b3 = engB.packRender3D();
    let maxDiff = 0;
    for (let i = 0; i < a2.surf2d.length; i++) {
      maxDiff = Math.max(maxDiff, Math.abs(a2.surf2d[i] - b2.surf2d[i]));
    }
    for (let i = 0; i < a3.length; i++) {
      maxDiff = Math.max(maxDiff, Math.abs(a3[i] - b3[i]));
    }
    expect(maxDiff).toBe(0);

    // Fog-of-war local stencils (24B header + 9*16B = 168B for 3x3; 24B + 25*16B = 424B for 5x5)
    const st3 = engA.extractLocalStencil(0.35, 0.785398, 1);
    const st5 = engA.extractLocalStencil(0.35, 0.785398, 2);
    expect(st3.byteLength).toBe(24 + 9 * 16);
    expect(st5.byteLength).toBe(24 + 25 * 16);

    // Owner global slab (32B header + numCells * 16B)
    const slab = engA.exportOwnerGlobalSlab();
    expect(slab.byteLength).toBe(32 + engA.numCells * 16);

    // Continuous C^0 WeatherFeed sample across cube edge (lon = 45 deg)
    const sL = engA.sampleWeather(0.3, (44.999 * Math.PI) / 180, true);
    const sR = engA.sampleWeather(0.3, (45.001 * Math.PI) / 180, true);
    expect(Number.isFinite(sL.windSpeed10Ms)).toBe(true);
    expect(Math.hypot(sL.u10EastMs - sR.u10EastMs, sL.v10NorthMs - sR.v10NorthMs)).toBeLessThan(0.05);
    expect(Math.abs(sL.mslpPa - sR.mslpPa)).toBeLessThan(5.0);

    engA.destroy();
    engB.destroy();
  }, 30000);

  it('maintains byte-for-byte WSCK v1 & WSOS v1 cross-compatibility between TypeScript codec and C++ nwp_io', async () => {
    const rt = await loadWasmWeatherRuntime({ forceSingleThread: true });
    const params = createDefaultPlanetParams(2026);
    params.oceanFraction = 0.72;
    params.axialTiltDeg = 18.5;

    // 1. C++ WASM -> WSCK bytes -> TS decode -> TS re-encode MUST match byte-for-byte (including CRC32!)
    const engA = rt.createEngine();
    engA.buildGrid(16, params, { enablePhysics: true, enableHyperdiff: true });
    engA.generatePlanetSurface(params);
    engA.initRealisticClimate();
    expect(engA.stepMany(6)).toBe(true);

    const cppBytes = engA.serializeCheckpoint();
    const decoded = decodeWsckCheckpoint(cppBytes);
    expect(decoded.gridN).toBe(16);
    expect(decoded.stepCount).toBe(6);
    expect(decoded.params.seed).toBe(2026);
    expect(decoded.params.axialTiltDeg).toBeCloseTo(18.5, 6);

    const tsReencoded = encodeWsckCheckpoint(decoded);
    expect(tsReencoded.byteLength).toBe(cppBytes.byteLength);
    let byteMismatches = 0;
    for (let i = 0; i < cppBytes.byteLength; i++) {
      if (tsReencoded[i] !== cppBytes[i]) byteMismatches++;
    }
    expect(byteMismatches).toBe(0);

    // 2. Corrupted payload byte MUST fail CRC32 check in TS decoder
    const corrupted = Uint8Array.from(tsReencoded);
    corrupted[512] ^= 0x55;
    expect(() => decodeWsckCheckpoint(corrupted)).toThrow(/CRC32/i);

    // 3. Pure TS NwpCpuSolver -> TS encodeWsckCheckpoint -> C++ WASM deserializeCheckpoint -> 0.0 float diff!
    const grid = buildCubedSphereGrid(16, params.radiusM);
    const surface = generatePlanetSurface(grid, params);
    const cpu = new NwpCpuSolver(grid, params, { enablePhysics: true, enableHyperdiff: true });
    cpu.stepMany(6);
    const geo = extractStaticGeography(grid, surface);
    const tsBytes = encodeWsckCheckpoint({
      gridN: grid.N,
      numCells: grid.numCells,
      physicsInterval: cpu.physicsInterval,
      enablePhysics: cpu.enablePhysics,
      enableHyperdiff: cpu.enableHyperdiff,
      dtDyn: cpu.dtDyn,
      nu4: cpu.nu4,
      simTimeSec: cpu.simTimeSec,
      prevPsTimeSec: cpu.prevPsTimeSec,
      stepCount: cpu.stepCount,
      params,
      ...geo,
      state3d: cpu.state3d,
      surf2d: cpu.surf2d,
      oceanMixDepth: cpu.oceanMixDepth,
      prevPs: cpu.prevPs,
      diag2d: cpu.diag2d,
    });

    const engFromTs = rt.createEngine();
    engFromTs.buildGrid(16, createDefaultPlanetParams(1), { enablePhysics: true, enableHyperdiff: true });
    expect(engFromTs.deserializeCheckpoint(tsBytes)).toBe(true);
    expect(engFromTs.stepCount).toBe(cpu.stepCount);
    expect(engFromTs.simTimeSec).toBeCloseTo(cpu.simTimeSec, 9);

    const r2 = engFromTs.packRender2D();
    const r3 = engFromTs.packRender3D();
    let maxImportDiff = 0;
    for (let i = 0; i < cpu.surf2d.length; i++) {
      maxImportDiff = Math.max(maxImportDiff, Math.abs(r2.surf2d[i] - cpu.surf2d[i]));
    }
    for (let i = 0; i < cpu.state3d.length; i++) {
      maxImportDiff = Math.max(maxImportDiff, Math.abs(r3[i] - cpu.state3d[i]));
    }
    expect(maxImportDiff).toBe(0);

    // 4. C++ WSOS Owner Global Slab -> TS decodeOwnerGlobalSlabIntoRenderBuffers matches 2D render fields
    const slab = engFromTs.exportOwnerGlobalSlab();
    const outSurf = new Float32Array(grid.numCells * SURF2D_FLOATS);
    const outDiag = new Float32Array(grid.numCells * DIAG2D_FLOATS);
    const meta = decodeOwnerGlobalSlabIntoRenderBuffers(slab, grid, outSurf, outDiag);
    expect(meta.gridN).toBe(16);
    expect(meta.stepCount).toBe(6);
    let maxMslpErrPa = 0;
    let maxT2mErrK = 0;
    for (let c = 0; c < grid.numCells; c++) {
      const db = c * DIAG2D_FLOATS;
      maxMslpErrPa = Math.max(maxMslpErrPa, Math.abs(outDiag[db + 3] - r2.diag2d[db + 3]));
      maxT2mErrK = Math.max(maxT2mErrK, Math.abs(outDiag[db + 12] - r2.diag2d[db + 12]));
    }
    expect(maxMslpErrPa).toBeLessThan(3.5); // 0.05 hPa quantization = +/- 2.5 Pa
    expect(maxT2mErrK).toBeLessThan(0.02); // 0.01 C quantization

    // 5. applyGeographyToGrid reconstructs valid GeneratedPlanetSurface summary
    const restoredSurf = applyGeographyToGrid(grid, decoded);
    expect(restoredSurf.actualOceanFraction).toBeGreaterThan(0.65);
    expect(restoredSurf.actualOceanFraction).toBeLessThan(0.80);

    engA.destroy();
    engFromTs.destroy();
  }, 30000);
});
