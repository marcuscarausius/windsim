import * as fs from 'node:fs';
import * as path from 'node:path';
import { CELL_GEOM_FLOATS, buildCubedSphereGrid } from '../src/weather/cubedSphere';
import {
  DIAG2D_FLOATS,
  NwpCpuSolver,
  STATE3D_FLOATS,
  SURF2D_FLOATS,
} from '../src/weather/nwpCpu';
import {
  GridResolution,
  NUM_LEVELS,
  PlanetParams,
  createDefaultPlanetParams,
} from '../src/weather/planetConfig';
import { generatePlanetSurface } from '../src/weather/planetGenerator';

/**
 * Exports deterministic binary weather test fixtures for standalone C++ / Highway parity & benchmarking.
 *
 * Binary layout (little-endian):
 *   Header (128 bytes):
 *     [0..3]    magic = 'WSWX'
 *     [4..7]    uint32 version = 1
 *     [8..11]   int32  N
 *     [12..15]  int32  numCells
 *     [16..19]  int32  numLevels (12)
 *     [20..23]  int32  physicsInterval
 *     [24..27]  int32  refSteps (number of steps between init snapshot and ref snapshot)
 *     [28..31]  int32  seed
 *     [32..35]  float32 dtDyn
 *     [36..39]  float32 radiusM
 *     [40..43]  float32 dayLengthSec
 *     [44..47]  float32 yearDays
 *     [48..51]  float32 axialTiltDeg
 *     [52..55]  float32 solarConstant
 *     [56..59]  float32 oceanMixedLayerM
 *     [60..63]  float32 oceanFraction
 *     [64..67]  float32 maxMountainM
 *     [68..71]  int32  numPlates
 *     [72..75]  int32  continentCount
 *     [76..79]  float32 continentSpread
 *     [80..83]  float32 coastRoughness
 *     [84..87]  float32 islandDensity
 *     [88..91]  float32 islandArcStrength
 *     [92..95]  float32 islandScale
 *     [96..99]  int32  diurnalCycle (0 or 1)
 *     [100..103] float32 initialDayOfYear
 *     [104..111] float64 initSimTimeSec
 *     [112..115] int32  initStepCount
 *     [116..119] float32 nu4
 *     [120..127] float64 refSimTimeSec
 *
 *   Payloads (all Float32Array, contiguous):
 *     1. staticSurf: numCells * 5 floats [elevM, landFrac, albedo, z0, visualElevM]
 *     2. initState3d: numCells * 12 * 8 floats (AoS matching NwpCpuSolver)
 *     3. initSurf2d:  numCells * 4 floats
 *     4. initOceanMix: numCells floats
 *     5. initDiag2d:  numCells * 16 floats
 *     6. refState3d:  numCells * 12 * 8 floats (after refSteps full steps)
 *     7. refSurf2d:   numCells * 4 floats
 *     8. refOceanMix: numCells floats
 *     9. refDiag2d:   numCells * 16 floats
 */

function exportCase(
  outDir: string,
  tag: string,
  res: GridResolution,
  params: PlanetParams,
  spinupHours: number,
  refSteps: number,
): void {
  const grid = buildCubedSphereGrid(res, params.radiusM);
  const surface = generatePlanetSurface(grid, params);
  const solver = new NwpCpuSolver(grid, params, {
    physicsInterval: 3,
    enablePhysics: true,
    enableHyperdiff: true,
  });

  const spinupSteps = Math.max(3, Math.round((spinupHours * 3600) / solver.dtDyn));
  solver.stepMany(spinupSteps);

  const initSimTimeSec = solver.simTimeSec;
  const initStepCount = solver.stepCount;
  const initState3d = Float32Array.from(solver.state3d);
  const initSurf2d = Float32Array.from(solver.surf2d);
  const initOceanMix = Float32Array.from(solver.oceanMixDepth);
  const initDiag2d = Float32Array.from(solver.diag2d);

  solver.stepMany(refSteps);

  const refSimTimeSec = solver.simTimeSec;
  const refState3d = Float32Array.from(solver.state3d);
  const refSurf2d = Float32Array.from(solver.surf2d);
  const refOceanMix = Float32Array.from(solver.oceanMixDepth);
  const refDiag2d = Float32Array.from(solver.diag2d);

  const numCells = grid.numCells;
  const staticSurf = new Float32Array(numCells * 5);
  for (let c = 0; c < numCells; c++) {
    const b = c * CELL_GEOM_FLOATS;
    staticSurf[c * 5 + 0] = grid.cellGeom[b + 12];
    staticSurf[c * 5 + 1] = grid.cellGeom[b + 13];
    staticSurf[c * 5 + 2] = grid.cellGeom[b + 14];
    staticSurf[c * 5 + 3] = grid.cellGeom[b + 15];
    staticSurf[c * 5 + 4] = surface.visualElevM[c];
  }

  const headerBytes = 128;
  const payloads = [
    staticSurf,
    initState3d,
    initSurf2d,
    initOceanMix,
    initDiag2d,
    refState3d,
    refSurf2d,
    refOceanMix,
    refDiag2d,
  ];
  let totalBytes = headerBytes;
  for (const p of payloads) totalBytes += p.byteLength;

  const outBuf = Buffer.allocUnsafe(totalBytes);
  outBuf.write('WSWX', 0, 'ascii');
  outBuf.writeUInt32LE(1, 4);
  outBuf.writeInt32LE(res, 8);
  outBuf.writeInt32LE(numCells, 12);
  outBuf.writeInt32LE(NUM_LEVELS, 16);
  outBuf.writeInt32LE(solver.physicsInterval, 20);
  outBuf.writeInt32LE(refSteps, 24);
  outBuf.writeInt32LE(params.seed, 28);
  outBuf.writeFloatLE(solver.dtDyn, 32);
  outBuf.writeFloatLE(params.radiusM, 36);
  outBuf.writeFloatLE(params.dayLengthSec, 40);
  outBuf.writeFloatLE(params.yearDays, 44);
  outBuf.writeFloatLE(params.axialTiltDeg, 48);
  outBuf.writeFloatLE(params.solarConstant, 52);
  outBuf.writeFloatLE(params.oceanMixedLayerM, 56);
  outBuf.writeFloatLE(params.oceanFraction, 60);
  outBuf.writeFloatLE(params.maxMountainM, 64);
  outBuf.writeInt32LE(params.numPlates, 68);
  outBuf.writeInt32LE(params.continentCount, 72);
  outBuf.writeFloatLE(params.continentSpread, 76);
  outBuf.writeFloatLE(params.coastRoughness, 80);
  outBuf.writeFloatLE(params.islandDensity, 84);
  outBuf.writeFloatLE(params.islandArcStrength, 88);
  outBuf.writeFloatLE(params.islandScale, 92);
  outBuf.writeInt32LE(params.diurnalCycle ? 1 : 0, 96);
  outBuf.writeFloatLE(params.initialDayOfYear, 100);
  outBuf.writeDoubleLE(initSimTimeSec, 104);
  outBuf.writeInt32LE(initStepCount, 112);
  outBuf.writeFloatLE(solver.nu4, 116);
  outBuf.writeDoubleLE(refSimTimeSec, 120);

  let off = headerBytes;
  for (const p of payloads) {
    Buffer.from(p.buffer, p.byteOffset, p.byteLength).copy(outBuf, off);
    off += p.byteLength;
  }

  const outPath = path.join(outDir, `weather_${tag}.bin`);
  fs.writeFileSync(outPath, outBuf);
  const sum = solver.computeSummary();
  console.log(
    `Exported ${outPath}: C${res} (${numCells} cols), spinup=${spinupSteps}st (${spinupHours}h), ref=${refSteps}st, ` +
      `size=${(totalBytes / (1024 * 1024)).toFixed(2)} MB, T2m=${sum.meanTemp2mC.toFixed(1)}C, maxCAPE=${sum.maxCape.toFixed(0)}`,
  );
  // Sanity-check stride constants used
  if (
    initState3d.length !== numCells * NUM_LEVELS * STATE3D_FLOATS ||
    initSurf2d.length !== numCells * SURF2D_FLOATS ||
    initDiag2d.length !== numCells * DIAG2D_FLOATS
  ) {
    throw new Error('Unexpected state array size');
  }
}

function main(): void {
  const outDir = process.argv[2] && !process.argv[2].startsWith('--')
    ? path.resolve(process.argv[2])
    : path.resolve('native/weather/data');
  fs.mkdirSync(outDir, { recursive: true });

  const onlyC16 = process.argv.includes('--c16-only');
  const pC16 = createDefaultPlanetParams(1337);
  pC16.oceanFraction = 0.68; // ample land & ocean for unit/parity tests
  exportCase(outDir, 'c16', 16, pC16, 24, 6);

  if (!onlyC16) {
    const pDefault = createDefaultPlanetParams(1337);
    exportCase(outDir, 'c48', 48, pDefault, 2, 6);
  }
}

main();
