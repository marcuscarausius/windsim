/**
 * Byte-for-byte compatible TypeScript codec for WindSim's canonical binary weather formats:
 *   - "WSCK" v1: Lossless float32 3D/2D atmospheric checkpoint + static geography + PlanetParams + CRC32
 *     (exact wire match to native/weather/nwp_io.cpp serializeCheckpoint / deserializeCheckpoint).
 *   - "WSOS" v1: Compact 16-byte planar-delta World Owner God-View global slab + CRC32
 *     (exact wire match to native/weather/nwp_io.cpp exportOwnerGlobalSlab / decodeOwnerGlobalSlab).
 */

import { CELL_GEOM_FLOATS, CubedSphereGrid } from './cubedSphere';
import { DIAG2D_FLOATS, STATE3D_FLOATS, SURF2D_FLOATS } from './nwpCpu';
import {
  GridResolution,
  NUM_LEVELS,
  PlanetParams,
  createDefaultPlanetParams,
} from './planetConfig';
import { GeneratedPlanetSurface } from './planetGenerator';

const CHECKPOINT_VERSION = 1;
const CHECKPOINT_HEADER_BYTES = 192;
const OWNER_SLAB_VERSION = 1;
const OWNER_SLAB_HEADER_BYTES = 32;

let crc32Table: Uint32Array | null = null;

/** Exact IEEE 802.3 CRC32 matching native/weather/nwp_io.cpp computeCrc32(). */
export function computeCrc32(data: Uint8Array, offset = 0, length = data.byteLength - offset): number {
  if (!crc32Table) {
    crc32Table = new Uint32Array(256);
    for (let i = 0; i < 256; i++) {
      let c = i;
      for (let b = 0; b < 8; b++) {
        c = (c & 1) !== 0 ? (0xedb88320 ^ (c >>> 1)) >>> 0 : c >>> 1;
      }
      crc32Table[i] = c >>> 0;
    }
  }
  let crc = 0xffffffff;
  const end = offset + length;
  for (let i = offset; i < end; i++) {
    crc = (crc32Table[(crc ^ data[i]) & 0xff] ^ (crc >>> 8)) >>> 0;
  }
  return (crc ^ 0xffffffff) >>> 0;
}

export interface StaticGeographyPlanes {
  elevM: Float32Array;
  landFrac: Float32Array;
  albedoBase: Float32Array;
  roughnessZ0: Float32Array;
  visualElevM: Float32Array;
}

export interface WsckHeader {
  gridN: number;
  numCells: number;
  numLevels: number;
  physicsInterval: number;
  enablePhysics: boolean;
  enableHyperdiff: boolean;
  dtDyn: number;
  nu4: number;
  simTimeSec: number;
  prevPsTimeSec: number;
  stepCount: number;
  crc32: number;
  params: PlanetParams;
}

export interface WsckStateData extends WsckHeader {
  elevM: Float32Array;
  landFrac: Float32Array;
  albedoBase: Float32Array;
  roughnessZ0: Float32Array;
  visualElevM: Float32Array;
  /** AoS [numCells * 12 * 8]: vx, vy, vz, theta, q, phiPrime, omega, cloud */
  state3d: Float32Array;
  /** AoS [numCells * 4]: ps, Ts, wSoil, precipRate */
  surf2d: Float32Array;
  oceanMixDepth: Float32Array;
  prevPs: Float32Array;
  /** AoS [numCells * 16] */
  diag2d: Float32Array;
}

export interface DecodedOwnerSlabMeta {
  gridN: number;
  numCells: number;
  simTimeSec: number;
  stepCount: number;
}

/** Extract static geography planes from an active CubedSphereGrid + GeneratedPlanetSurface. */
export function extractStaticGeography(
  grid: CubedSphereGrid,
  surface: GeneratedPlanetSurface,
): StaticGeographyPlanes {
  const n = grid.numCells;
  const elevM = new Float32Array(n);
  const landFrac = new Float32Array(n);
  const albedoBase = new Float32Array(n);
  const roughnessZ0 = new Float32Array(n);
  const visualElevM = Float32Array.from(surface.visualElevM);
  for (let c = 0; c < n; c++) {
    const b = c * CELL_GEOM_FLOATS;
    elevM[c] = grid.cellGeom[b + 12];
    landFrac[c] = grid.cellGeom[b + 13];
    albedoBase[c] = grid.cellGeom[b + 14];
    roughnessZ0[c] = grid.cellGeom[b + 15];
  }
  return { elevM, landFrac, albedoBase, roughnessZ0, visualElevM };
}

/**
 * Write checkpoint/remote static geography into `grid.cellGeom` and reconstruct a
 * `GeneratedPlanetSurface` summary (ocean fraction, spread score, lat bins, landmass counts).
 */
export function applyGeographyToGrid(
  grid: CubedSphereGrid,
  geo: StaticGeographyPlanes,
): GeneratedPlanetSurface {
  const n = grid.numCells;
  let totalArea = 0;
  let oceanArea = 0;
  let landArea = 0;
  let northLandArea = 0;
  let cx = 0;
  let cy = 0;
  let cz = 0;
  let maxNwpElevM = 0;
  let maxVisualElevM = -Infinity;

  const latLandArea = new Float64Array(18);
  const latTotalArea = new Float64Array(18);

  for (let c = 0; c < n; c++) {
    const b = c * CELL_GEOM_FLOATS;
    const elev = geo.elevM[c];
    const lf = geo.landFrac[c];
    const alb = geo.albedoBase[c];
    const z0 = geo.roughnessZ0[c];
    const vElev = geo.visualElevM[c];

    grid.cellGeom[b + 12] = elev;
    grid.cellGeom[b + 13] = lf;
    grid.cellGeom[b + 14] = alb;
    grid.cellGeom[b + 15] = z0;

    if (elev > maxNwpElevM) maxNwpElevM = elev;
    if (vElev > maxVisualElevM) maxVisualElevM = vElev;

    const area = grid.areaM2[c];
    totalArea += area;
    const latDeg = (grid.latRad[c] * 180.0) / Math.PI;
    const bin = Math.max(0, Math.min(17, Math.floor((latDeg + 90.0) / 10.0)));
    latTotalArea[bin] += area;

    if (lf >= 0.5) {
      landArea += area;
      latLandArea[bin] += area;
      if (grid.latRad[c] >= 0) northLandArea += area;
      cx += grid.cellGeom[b + 0] * area;
      cy += grid.cellGeom[b + 1] * area;
      cz += grid.cellGeom[b + 2] * area;
    } else {
      oceanArea += area;
    }
  }

  const latLandBins = new Float32Array(18);
  for (let i = 0; i < 18; i++) {
    latLandBins[i] = latTotalArea[i] > 0 ? latLandArea[i] / latTotalArea[i] : 0;
  }

  const landCentroidNorm =
    landArea > 0 ? Math.hypot(cx / landArea, cy / landArea, cz / landArea) : 0;
  const landSpreadScore = landArea > 0 ? Math.max(0, Math.min(1, 1.0 - landCentroidNorm)) : 0;
  const northLandFraction = landArea > 0 ? northLandArea / landArea : 0.5;

  // Connected-component landmass count (continents >= 0.45% globe area vs islands)
  const visited = new Uint8Array(n);
  const queue = new Int32Array(n);
  const continentAreaThresh = 0.0045 * totalArea;
  let continentCountActual = 0;
  let islandCountActual = 0;

  for (let c = 0; c < n; c++) {
    if (visited[c] || geo.landFrac[c] < 0.5) continue;
    let head = 0;
    let tail = 0;
    queue[tail++] = c;
    visited[c] = 1;
    let compArea = 0;
    while (head < tail) {
      const cur = queue[head++];
      compArea += grid.areaM2[cur];
      const nbBase = cur * 4;
      for (let d = 0; d < 4; d++) {
        const nb = grid.neighborIdx[nbBase + d];
        if (!visited[nb] && geo.landFrac[nb] >= 0.5) {
          visited[nb] = 1;
          queue[tail++] = nb;
        }
      }
    }
    if (compArea >= continentAreaThresh) continentCountActual++;
    else islandCountActual++;
  }

  return {
    visualElevM: Float32Array.from(geo.visualElevM),
    nwpElevM: Float32Array.from(geo.elevM),
    landFrac: Float32Array.from(geo.landFrac),
    actualOceanFraction: totalArea > 0 ? oceanArea / totalArea : 1.0,
    maxNwpElevM,
    maxVisualElevM: Number.isFinite(maxVisualElevM) ? maxVisualElevM : 0,
    continentCountActual,
    islandCountActual,
    landmassCount: continentCountActual + islandCountActual,
    landSpreadScore,
    northLandFraction,
    latLandBins,
  };
}

/** Peek the 192-byte "WSCK" v1 header without decoding payload planes. */
export function inspectWsckHeader(bytes: Uint8Array): WsckHeader | null {
  if (bytes.byteLength < CHECKPOINT_HEADER_BYTES) return null;
  if (bytes[0] !== 0x57 || bytes[1] !== 0x53 || bytes[2] !== 0x43 || bytes[3] !== 0x4b) {
    return null; // "WSCK"
  }
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const version = dv.getUint32(4, true);
  if (version !== CHECKPOINT_VERSION) return null;

  const gridN = dv.getInt32(8, true);
  const numCells = dv.getInt32(12, true);
  const numLevels = dv.getInt32(16, true);
  if (numLevels !== NUM_LEVELS || gridN <= 0 || numCells !== 6 * gridN * gridN) return null;

  const physicsInterval = dv.getInt32(20, true);
  const flags = dv.getUint32(24, true);
  const seed = dv.getUint32(28, true);
  const stepCount = dv.getInt32(32, true);
  const numPlates = dv.getInt32(36, true);
  const continentCount = dv.getInt32(40, true);
  const crc32 = dv.getUint32(44, true);

  const dtDyn = dv.getFloat64(48, true);
  const nu4 = dv.getFloat64(56, true);
  const simTimeSec = dv.getFloat64(64, true);
  const prevPsTimeSec = dv.getFloat64(72, true);

  const params: PlanetParams = {
    ...createDefaultPlanetParams(seed),
    seed,
    radiusM: dv.getFloat64(80, true),
    dayLengthSec: dv.getFloat64(88, true),
    yearDays: dv.getFloat64(96, true),
    axialTiltDeg: dv.getFloat64(104, true),
    solarConstant: dv.getFloat64(112, true),
    oceanMixedLayerM: dv.getFloat64(120, true),
    oceanFraction: dv.getFloat64(128, true),
    maxMountainM: dv.getFloat64(136, true),
    numPlates,
    continentCount,
    continentSpread: dv.getFloat64(144, true),
    coastRoughness: dv.getFloat64(152, true),
    islandDensity: dv.getFloat64(160, true),
    islandArcStrength: dv.getFloat64(168, true),
    islandScale: dv.getFloat64(176, true),
    initialDayOfYear: dv.getFloat64(184, true),
    diurnalCycle: (flags & 4) !== 0,
    autoScaleOceanDepth: (flags & 8) !== 0,
  };

  return {
    gridN,
    numCells,
    numLevels,
    physicsInterval,
    enablePhysics: (flags & 1) !== 0,
    enableHyperdiff: (flags & 2) !== 0,
    dtDyn,
    nu4,
    simTimeSec,
    prevPsTimeSec,
    stepCount,
    crc32,
    params,
  };
}

/**
 * Serialize complete lossless float32 state into a "WSCK" v1 binary checkpoint.
 * Guaranteed byte-for-byte identical to C++ native/weather/nwp_io.cpp serializeCheckpoint().
 */
export function encodeWsckCheckpoint(data: Omit<WsckStateData, 'numLevels' | 'crc32'>): Uint8Array {
  const n = data.numCells;
  const payloadFloats = n * (5 + 8 * NUM_LEVELS + 6 + 16);
  const payloadBytes = payloadFloats * 4;
  const out = new Uint8Array(CHECKPOINT_HEADER_BYTES + payloadBytes);
  const dv = new DataView(out.buffer);

  // Magic "WSCK"
  out[0] = 0x57;
  out[1] = 0x53;
  out[2] = 0x43;
  out[3] = 0x4b;

  dv.setUint32(4, CHECKPOINT_VERSION, true);
  dv.setInt32(8, data.gridN, true);
  dv.setInt32(12, n, true);
  dv.setInt32(16, NUM_LEVELS, true);
  dv.setInt32(20, data.physicsInterval, true);

  const flags =
    (data.enablePhysics ? 1 : 0) |
    (data.enableHyperdiff ? 2 : 0) |
    (data.params.diurnalCycle ? 4 : 0) |
    (data.params.autoScaleOceanDepth ? 8 : 0);
  dv.setUint32(24, flags >>> 0, true);
  dv.setUint32(28, data.params.seed >>> 0, true);
  dv.setInt32(32, data.stepCount, true);
  dv.setInt32(36, data.params.numPlates, true);
  dv.setInt32(40, data.params.continentCount, true);
  // [44..47] CRC32 written after payload

  dv.setFloat64(48, data.dtDyn, true);
  dv.setFloat64(56, data.nu4, true);
  dv.setFloat64(64, data.simTimeSec, true);
  dv.setFloat64(72, data.prevPsTimeSec, true);
  dv.setFloat64(80, data.params.radiusM, true);
  dv.setFloat64(88, data.params.dayLengthSec, true);
  dv.setFloat64(96, data.params.yearDays, true);
  dv.setFloat64(104, data.params.axialTiltDeg, true);
  dv.setFloat64(112, data.params.solarConstant, true);
  dv.setFloat64(120, data.params.oceanMixedLayerM, true);
  dv.setFloat64(128, data.params.oceanFraction, true);
  dv.setFloat64(136, data.params.maxMountainM, true);
  dv.setFloat64(144, data.params.continentSpread, true);
  dv.setFloat64(152, data.params.coastRoughness, true);
  dv.setFloat64(160, data.params.islandDensity, true);
  dv.setFloat64(168, data.params.islandArcStrength, true);
  dv.setFloat64(176, data.params.islandScale, true);
  dv.setFloat64(184, data.params.initialDayOfYear, true);

  // Payload float view (CHECKPOINT_HEADER_BYTES = 192 is 4-byte aligned)
  const payload = new Float32Array(out.buffer, CHECKPOINT_HEADER_BYTES, payloadFloats);
  let off = 0;

  const writePlane = (src: Float32Array): void => {
    payload.set(src.subarray(0, n), off);
    off += n;
  };

  // 1. Static geography (5 planes)
  writePlane(data.elevM);
  writePlane(data.landFrac);
  writePlane(data.albedoBase);
  writePlane(data.roughnessZ0);
  writePlane(data.visualElevM);

  // 2. Prognostic 3D fields (8 fields x 12 levels, Level-Major SoA)
  // Order matches nwp_io.cpp: vx, vy, vz, theta, q, phiPrime, omega, cloud
  const s3 = data.state3d;
  for (let field = 0; field < STATE3D_FLOATS; field++) {
    for (let k = 0; k < NUM_LEVELS; k++) {
      for (let c = 0; c < n; c++) {
        payload[off + c] = s3[(c * NUM_LEVELS + k) * STATE3D_FLOATS + field];
      }
      off += n;
    }
  }

  // 3. 2D surface state (6 planes: ps, Ts, ws, precipRate, oceanMixDepth, prevPs)
  const s2 = data.surf2d;
  for (let f = 0; f < SURF2D_FLOATS; f++) {
    for (let c = 0; c < n; c++) {
      payload[off + c] = s2[c * SURF2D_FLOATS + f];
    }
    off += n;
  }
  writePlane(data.oceanMixDepth);
  writePlane(data.prevPs);

  // 4. 2D diagnostics (16 planes)
  const d2 = data.diag2d;
  for (let f = 0; f < DIAG2D_FLOATS; f++) {
    for (let c = 0; c < n; c++) {
      payload[off + c] = d2[c * DIAG2D_FLOATS + f];
    }
    off += n;
  }

  const crc = computeCrc32(out, CHECKPOINT_HEADER_BYTES, payloadBytes);
  dv.setUint32(44, crc, true);
  return out;
}

/**
 * Decode and CRC32-validate a "WSCK" v1 binary checkpoint produced by either browser
 * WGSL/WASM/CPU or Native C++ Highway server (`native/weather/nwp_io.cpp`).
 */
export function decodeWsckCheckpoint(bytes: Uint8Array): WsckStateData {
  const hdr = inspectWsckHeader(bytes);
  if (!hdr) {
    throw new Error('Invalid "WSCK" v1 checkpoint header (bad magic, version, or grid dimensions).');
  }
  const n = hdr.numCells;
  const payloadFloats = n * (5 + 8 * NUM_LEVELS + 6 + 16);
  const payloadBytes = payloadFloats * 4;
  if (bytes.byteLength < CHECKPOINT_HEADER_BYTES + payloadBytes) {
    throw new Error(
      `Truncated checkpoint payload: expected ${CHECKPOINT_HEADER_BYTES + payloadBytes} bytes, got ${bytes.byteLength}.`,
    );
  }
  const actualCrc = computeCrc32(bytes, CHECKPOINT_HEADER_BYTES, payloadBytes);
  if (actualCrc !== hdr.crc32) {
    throw new Error(
      `Checkpoint CRC32 checksum mismatch (expected 0x${hdr.crc32.toString(16)}, got 0x${actualCrc.toString(16)}).`,
    );
  }

  // Copy into aligned buffer if byteOffset is not 4-byte aligned
  let payload: Float32Array;
  if ((bytes.byteOffset + CHECKPOINT_HEADER_BYTES) % 4 === 0) {
    payload = new Float32Array(
      bytes.buffer,
      bytes.byteOffset + CHECKPOINT_HEADER_BYTES,
      payloadFloats,
    );
  } else {
    const aligned = new Uint8Array(payloadBytes);
    aligned.set(bytes.subarray(CHECKPOINT_HEADER_BYTES, CHECKPOINT_HEADER_BYTES + payloadBytes));
    payload = new Float32Array(aligned.buffer);
  }

  let off = 0;
  const readPlane = (): Float32Array => {
    const out = Float32Array.from(payload.subarray(off, off + n));
    off += n;
    return out;
  };

  // 1. Static geography
  const elevM = readPlane();
  const landFrac = readPlane();
  const albedoBase = readPlane();
  const roughnessZ0 = readPlane();
  const visualElevM = readPlane();

  // 2. Prognostic 3D (transpose Level-Major SoA -> AoS [numCells * 12 * 8])
  const state3d = new Float32Array(n * NUM_LEVELS * STATE3D_FLOATS);
  for (let field = 0; field < STATE3D_FLOATS; field++) {
    for (let k = 0; k < NUM_LEVELS; k++) {
      for (let c = 0; c < n; c++) {
        state3d[(c * NUM_LEVELS + k) * STATE3D_FLOATS + field] = payload[off + c];
      }
      off += n;
    }
  }

  // 3. 2D surface state
  const surf2d = new Float32Array(n * SURF2D_FLOATS);
  for (let f = 0; f < SURF2D_FLOATS; f++) {
    for (let c = 0; c < n; c++) {
      surf2d[c * SURF2D_FLOATS + f] = payload[off + c];
    }
    off += n;
  }
  const oceanMixDepth = readPlane();
  const prevPs = readPlane();

  // 4. 2D diagnostics
  const diag2d = new Float32Array(n * DIAG2D_FLOATS);
  for (let f = 0; f < DIAG2D_FLOATS; f++) {
    for (let c = 0; c < n; c++) {
      diag2d[c * DIAG2D_FLOATS + f] = payload[off + c];
    }
    off += n;
  }

  return {
    ...hdr,
    elevM,
    landFrac,
    albedoBase,
    roughnessZ0,
    visualElevM,
    state3d,
    surf2d,
    oceanMixDepth,
    prevPs,
    diag2d,
  };
}

/** Check whether a grid resolution N is one of the interactive UI resolutions (48/64/96). */
export function isUiGridResolution(n: number): n is GridResolution {
  return n === 48 || n === 64 || n === 96;
}

/**
 * Decode a compact "WSOS" v1 World Owner God-View global slab (384 KB @ C64) directly into
 * GlobeRenderer-ready `surf2d` and `diag2d` Float32Arrays using `grid`'s east/north tangent basis.
 */
export function decodeOwnerGlobalSlabIntoRenderBuffers(
  bytes: Uint8Array,
  grid: CubedSphereGrid,
  outSurf2d: Float32Array,
  outDiag2d: Float32Array,
): DecodedOwnerSlabMeta {
  if (bytes.byteLength < OWNER_SLAB_HEADER_BYTES) {
    throw new Error('Owner global slab buffer too small.');
  }
  if (bytes[0] !== 0x57 || bytes[1] !== 0x53 || bytes[2] !== 0x4f || bytes[3] !== 0x53) {
    throw new Error('Invalid "WSOS" owner global slab magic.');
  }
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (dv.getUint32(4, true) !== OWNER_SLAB_VERSION) {
    throw new Error('Unsupported "WSOS" owner global slab version.');
  }
  const gridN = dv.getInt32(8, true);
  const numCells = dv.getInt32(12, true);
  const simTimeSec = dv.getFloat64(16, true);
  const expectedCrc = dv.getUint32(24, true);
  const stepCount = dv.getInt32(28, true);

  if (gridN !== grid.N || numCells !== grid.numCells) {
    throw new Error(
      `Owner slab grid mismatch: slab is C${gridN} (${numCells}), client grid is C${grid.N} (${grid.numCells}).`,
    );
  }
  const bodyBytes = numCells * 16;
  if (bytes.byteLength < OWNER_SLAB_HEADER_BYTES + bodyBytes) {
    throw new Error('Truncated "WSOS" owner global slab payload.');
  }
  const actualCrc = computeCrc32(bytes, OWNER_SLAB_HEADER_BYTES, bodyBytes);
  if (actualCrc !== expectedCrc) {
    throw new Error('Owner global slab CRC32 mismatch.');
  }

  const planes = bytes.subarray(OWNER_SLAB_HEADER_BYTES, OWNER_SLAB_HEADER_BYTES + bodyBytes);
  const acc = new Uint8Array(16);
  const rawDv = new DataView(acc.buffer);
  const cg = grid.cellGeom;

  outSurf2d.fill(0);
  outDiag2d.fill(0);

  for (let c = 0; c < numCells; c++) {
    for (let b = 0; b < 16; b++) {
      acc[b] = (acc[b] + planes[b * numCells + c]) & 0xff;
    }
    const uEast = rawDv.getInt16(0, true) * 0.01;
    const vNorth = rawDv.getInt16(2, true) * 0.01;
    const mslpPa = (800.0 + rawDv.getUint16(4, true) * 0.05) * 100.0;
    const precipMmDay = rawDv.getUint16(6, true) * 0.02;
    const t2mK = rawDv.getInt16(8, true) * 0.01 + 273.15;
    const tSfcK = rawDv.getInt16(10, true) * 0.01 + 273.15;
    const gustMs = acc[12] * 0.1;
    const cloudFrac = acc[13] / 255.0;
    const stormIdx = acc[14] / 255.0;
    const cape = acc[15] * 25.0;

    // Reconstruct 3D tangent-plane wind vector from east/north components
    const cb = c * CELL_GEOM_FLOATS;
    const u10x = uEast * cg[cb + 4] + vNorth * cg[cb + 8];
    const u10y = uEast * cg[cb + 5] + vNorth * cg[cb + 9];
    const u10z = uEast * cg[cb + 6] + vNorth * cg[cb + 10];

    // Approximate hydrostatic ps from mslp & surface elevation for mass/telemetry summaries
    const elevM = cg[cb + 12];
    const psApprox = mslpPa * Math.exp((-9.80665 * Math.max(0, elevM)) / (287.058 * Math.max(200, t2mK)));

    const sb = c * SURF2D_FLOATS;
    outSurf2d[sb + 0] = psApprox;
    outSurf2d[sb + 1] = tSfcK;
    outSurf2d[sb + 2] = 0.075; // nominal soil wetness (not quantized in 16B owner slab)
    outSurf2d[sb + 3] = precipMmDay / 86400.0;

    const db = c * DIAG2D_FLOATS;
    outDiag2d[db + 0] = u10x;
    outDiag2d[db + 1] = u10y;
    outDiag2d[db + 2] = u10z;
    outDiag2d[db + 3] = mslpPa;
    outDiag2d[db + 4] = cape;
    outDiag2d[db + 5] = 0.0;
    outDiag2d[db + 6] = stormIdx;
    outDiag2d[db + 7] = precipMmDay;
    outDiag2d[db + 8] = cloudFrac;
    outDiag2d[db + 9] = 0.0;
    outDiag2d[db + 10] = Math.hypot(uEast, vNorth);
    outDiag2d[db + 11] = 0.0;
    outDiag2d[db + 12] = t2mK;
    outDiag2d[db + 13] = 0.0;
    outDiag2d[db + 14] = gustMs;
    outDiag2d[db + 15] = 0.0;
  }

  return { gridN, numCells, simTimeSec, stepCount };
}
