/**
 * Deterministic 3D spherical procedural planet generator.
 *
 * Uses Voronoi tectonic plates (oceanic vs. continental plates with convergent
 * mountain ridges & volcanic island arcs) blended with multi-octave 3D value
 * gradient noise on the unit sphere, calibrated to exact target ocean fraction.
 *
 * Writes smoothed dynamical orography z_s, land fraction, base albedo, and
 * aerodynamic surface roughness z0 directly into CubedSphereGrid.cellGeom, and
 * also returns crisp unsmoothed visual elevation for high-contrast coastlines.
 */

import { CELL_GEOM_FLOATS, CubedSphereGrid } from './cubedSphere';
import { PlanetParams, makeRng } from './planetConfig';

export interface GeneratedPlanetSurface {
  /** Unsmoothed visual elevation (m, negative = ocean bathymetry, positive = land) */
  readonly visualElevM: Float32Array;
  /** Smoothed NWP orography (m, >= 0) used in hydrostatic equations */
  readonly nwpElevM: Float32Array;
  /** Land fraction [0..1] */
  readonly landFrac: Float32Array;
  /** Achieved ocean fraction */
  readonly actualOceanFraction: number;
  /** Maximum smoothed elevation (m) */
  readonly maxNwpElevM: number;
}

/** Deterministic 3D gradient noise with seeded permutation table */
class Noise3D {
  private perm = new Uint8Array(512);

  constructor(seed: number) {
    const rng = makeRng(seed ^ 0x9e3779b9);
    const p = new Uint8Array(256);
    for (let i = 0; i < 256; i++) p[i] = i;
    for (let i = 255; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = p[i];
      p[i] = p[j];
      p[j] = tmp;
    }
    for (let i = 0; i < 512; i++) this.perm[i] = p[i & 255];
  }

  private static fade(t: number): number {
    return t * t * t * (t * (t * 6 - 15) + 10);
  }

  private static grad(hash: number, x: number, y: number, z: number): number {
    const h = hash & 15;
    const u = h < 8 ? x : y;
    const v = h < 4 ? y : h === 12 || h === 14 ? x : z;
    return ((h & 1) === 0 ? u : -u) + ((h & 2) === 0 ? v : -v);
  }

  public sample(x: number, y: number, z: number): number {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const zi = Math.floor(z);
    const X = xi & 255;
    const Y = yi & 255;
    const Z = zi & 255;
    const xf = x - xi;
    const yf = y - yi;
    const zf = z - zi;
    const u = Noise3D.fade(xf);
    const v = Noise3D.fade(yf);
    const w = Noise3D.fade(zf);
    const p = this.perm;

    const A = p[X] + Y;
    const AA = p[A] + Z;
    const AB = p[A + 1] + Z;
    const B = p[X + 1] + Y;
    const BA = p[B] + Z;
    const BB = p[B + 1] + Z;

    const g000 = Noise3D.grad(p[AA], xf, yf, zf);
    const g100 = Noise3D.grad(p[BA], xf - 1, yf, zf);
    const g010 = Noise3D.grad(p[AB], xf, yf - 1, zf);
    const g110 = Noise3D.grad(p[BB], xf - 1, yf - 1, zf);
    const g001 = Noise3D.grad(p[AA + 1], xf, yf, zf - 1);
    const g101 = Noise3D.grad(p[BA + 1], xf - 1, yf, zf - 1);
    const g011 = Noise3D.grad(p[AB + 1], xf, yf - 1, zf - 1);
    const g111 = Noise3D.grad(p[BB + 1], xf - 1, yf - 1, zf - 1);

    const x00 = g000 + u * (g100 - g000);
    const x10 = g010 + u * (g110 - g010);
    const x01 = g001 + u * (g101 - g001);
    const x11 = g011 + u * (g111 - g011);
    const y0 = x00 + v * (x10 - x00);
    const y1 = x01 + v * (x11 - x01);
    return y0 + w * (y1 - y0);
  }

  public fbm(x: number, y: number, z: number, octaves: number, lacunarity = 2.05, gain = 0.5): number {
    let sum = 0;
    let amp = 0.5;
    let freq = 1.0;
    for (let o = 0; o < octaves; o++) {
      sum += amp * this.sample(x * freq, y * freq, z * freq);
      freq *= lacunarity;
      amp *= gain;
    }
    return sum;
  }

  public ridged(x: number, y: number, z: number, octaves: number): number {
    let sum = 0;
    let amp = 0.5;
    let freq = 1.0;
    for (let o = 0; o < octaves; o++) {
      const n = 1.0 - Math.abs(this.sample(x * freq, y * freq, z * freq));
      sum += amp * n * n;
      freq *= 2.1;
      amp *= 0.5;
    }
    return sum;
  }
}

interface PlateSeed {
  x: number;
  y: number;
  z: number;
  baseHeight: number; // positive = continental, negative = oceanic
  velX: number;
  velY: number;
  velZ: number;
}

/**
 * Populate a cubed-sphere grid with procedural continents, islands, and mountains.
 */
export function generatePlanetSurface(
  grid: CubedSphereGrid,
  params: PlanetParams,
): GeneratedPlanetSurface {
  const { numCells, cellGeom, neighborIdx } = grid;
  const rng = makeRng(params.seed);
  const noiseMain = new Noise3D(params.seed + 17);
  const noiseWarp = new Noise3D(params.seed + 101);
  const noiseRidge = new Noise3D(params.seed + 313);

  // Generate random tectonic plates distributed roughly evenly on the sphere
  const numPlates = Math.max(5, Math.min(16, Math.round(params.numPlates)));
  const plates: PlateSeed[] = [];
  const numContPlates = Math.max(2, Math.round(numPlates * (1.0 - params.oceanFraction + 0.14)));

  for (let p = 0; p < numPlates; p++) {
    // Marsaglia uniform sphere point
    const z = rng() * 2 - 1;
    const phi = rng() * Math.PI * 2;
    const r = Math.sqrt(Math.max(0, 1 - z * z));
    const px = r * Math.cos(phi);
    const py = r * Math.sin(phi);
    const pz = z;

    // Random tangent drift velocity for convergent mountain building
    let vx = rng() * 2 - 1;
    let vy = rng() * 2 - 1;
    let vz = rng() * 2 - 1;
    const dot = vx * px + vy * py + vz * pz;
    vx -= dot * px; vy -= dot * py; vz -= dot * pz;
    const vLen = Math.hypot(vx, vy, vz) || 1;
    vx /= vLen; vy /= vLen; vz /= vLen;

    const isContinental = p < numContPlates;
    const baseHeight = isContinental ? 0.28 + rng() * 0.25 : -0.35 - rng() * 0.20;
    plates.push({ x: px, y: py, z: pz, baseHeight, velX: vx, velY: vy, velZ: vz });
  }

  // Raw dimensionless height field before sea-level quantile calibration
  const rawHeight = new Float32Array(numCells);
  const mountainBoost = new Float32Array(numCells);

  for (let c = 0; c < numCells; c++) {
    const base = c * CELL_GEOM_FLOATS;
    const rx = cellGeom[base + 0];
    const ry = cellGeom[base + 1];
    const rz = cellGeom[base + 2];

    // Domain-warp position on unit sphere for organic coastlines & archipelagos
    const wx = rx + 0.28 * noiseWarp.fbm(rx * 2.3 + 4.1, ry * 2.3 - 1.7, rz * 2.3 + 0.9, 3);
    const wy = ry + 0.28 * noiseWarp.fbm(rx * 2.3 - 3.2, ry * 2.3 + 5.4, rz * 2.3 - 2.1, 3);
    const wz = rz + 0.28 * noiseWarp.fbm(rx * 2.3 + 1.5, ry * 2.3 + 2.8, rz * 2.3 + 6.3, 3);
    const wInv = 1.0 / Math.hypot(wx, wy, wz);
    const sx = wx * wInv;
    const sy = wy * wInv;
    const sz = wz * wInv;

    // Find 2 nearest plates (Voronoi)
    let bestIdx = 0;
    let secondIdx = 1;
    let bestDot = -2;
    let secondDot = -2;
    for (let p = 0; p < numPlates; p++) {
      const pl = plates[p];
      const d = sx * pl.x + sy * pl.y + sz * pl.z;
      if (d > bestDot) {
        secondDot = bestDot;
        secondIdx = bestIdx;
        bestDot = d;
        bestIdx = p;
      } else if (d > secondDot) {
        secondDot = d;
        secondIdx = p;
      }
    }

    const p1 = plates[bestIdx];
    const p2 = plates[secondIdx];
    const boundaryGap = Math.max(0, bestDot - secondDot); // 0 right at plate boundary
    const boundaryFactor = Math.exp(-boundaryGap * 14.0);

    // Convergence intensity along plate boundary
    const dpx = p2.x - p1.x;
    const dpy = p2.y - p1.y;
    const dpz = p2.z - p1.z;
    const dpLen = Math.hypot(dpx, dpy, dpz) || 1;
    const dvx = p1.velX - p2.velX;
    const dvy = p1.velY - p2.velY;
    const dvz = p1.velZ - p2.velZ;
    const convergence = (dvx * dpx + dvy * dpy + dvz * dpz) / dpLen;

    // Smooth blend of plate base heights near boundary
    const blendW = 0.5 * Math.exp(-boundaryGap * 9.0);
    const plateH = p1.baseHeight * (1 - blendW) + p2.baseHeight * blendW;

    // Multi-scale continental & archipelago detail
    const contDetail = 0.55 * noiseMain.fbm(rx * 2.4 + 1.2, ry * 2.4 - 0.8, rz * 2.4 + 2.1, 5);
    const islandDetail = 0.22 * noiseMain.fbm(rx * 6.5 - 4.3, ry * 6.5 + 3.1, rz * 6.5 - 1.9, 4);

    // Convergent orogeny / volcanic island arcs
    const ridgeNoise = noiseRidge.ridged(rx * 4.2 + 2.0, ry * 4.2 - 3.5, rz * 4.2 + 1.1, 4);
    const tectonicLift = Math.max(0, convergence + 0.15) * boundaryFactor * (0.35 + 0.45 * ridgeNoise);

    rawHeight[c] = plateH + contDetail + islandDetail + 0.35 * tectonicLift;
    mountainBoost[c] = 0.45 * tectonicLift + 0.35 * Math.max(0, ridgeNoise - 0.35);
  }

  // Calibrate sea level exactly to params.oceanFraction using sorted quantile
  // Supports full [0.0 .. 1.0] range including 100% aquaplanet and 0% arid land planet
  const sorted = Float32Array.from(rawHeight).sort();
  let seaLevel: number;
  if (params.oceanFraction >= 0.999) {
    seaLevel = sorted[numCells - 1] + 0.25;
  } else if (params.oceanFraction <= 0.001) {
    seaLevel = sorted[0] - 0.10;
  } else {
    const qIdx = Math.max(0, Math.min(numCells - 1, Math.floor(params.oceanFraction * numCells)));
    seaLevel = sorted[qIdx];
  }
  const maxAbove = Math.max(0.15, sorted[numCells - 1] - seaLevel);
  const maxBelow = Math.max(0.15, seaLevel - sorted[0]);

  const visualElevM = new Float32Array(numCells);
  const landFrac = new Float32Array(numCells);
  const nwpElevRaw = new Float32Array(numCells);
  let oceanCount = 0;

  for (let c = 0; c < numCells; c++) {
    const h = rawHeight[c] - seaLevel;
    if (h <= 0) {
      oceanCount++;
      const depthNorm = Math.min(1, -h / maxBelow);
      // On a 100% aquaplanet keep bathymetry strictly deep (<= -900m) so no spurious coastal shelf/line appears
      const minDepth = params.oceanFraction >= 0.999 ? 900.0 : 0.0;
      visualElevM[c] = -(minDepth + (4500.0 - minDepth) * Math.pow(depthNorm, 0.85));
      landFrac[c] = 0.0;
      nwpElevRaw[c] = 0.0;
    } else {
      const hNorm = Math.min(1.2, h / maxAbove);
      // Combine continental plateau + mountain spine relief
      const elev =
        params.maxMountainM *
        (0.42 * Math.pow(hNorm, 1.35) + 0.58 * hNorm * Math.min(1.0, mountainBoost[c] * 1.45));
      visualElevM[c] = Math.min(params.maxMountainM, Math.max(15.0, elev));
      landFrac[c] = 1.0;
      nwpElevRaw[c] = visualElevM[c];
    }
  }

  // Smooth NWP orography (2 passes of conservative 4-neighbor average) to suppress 2*dx mountain cliffs
  const nwpElevM = new Float32Array(nwpElevRaw);
  const tmpElev = new Float32Array(numCells);
  const smoothPasses = grid.N >= 48 ? 2 : 1;
  for (let pass = 0; pass < smoothPasses; pass++) {
    for (let c = 0; c < numCells; c++) {
      let sum = 2.0 * nwpElevM[c];
      for (let d = 0; d < 4; d++) {
        sum += nwpElevM[neighborIdx[c * 4 + d]];
      }
      // Keep open ocean strictly at 0 m, gentle coastal ramp
      const avg = sum / 6.0;
      tmpElev[c] = landFrac[c] > 0.5 ? avg : avg * 0.25;
    }
    nwpElevM.set(tmpElev);
  }

  let maxNwpElevM = 0;
  for (let c = 0; c < numCells; c++) {
    const base = c * CELL_GEOM_FLOATS;
    const lf = landFrac[c];
    const zNwp = nwpElevM[c];
    if (zNwp > maxNwpElevM) maxNwpElevM = zNwp;

    const absLat = Math.abs(grid.latRad[c]);
    // Physically reasonable surface albedo & aerodynamic roughness length z0 (m)
    let albedo: number;
    let z0: number;
    if (lf < 0.5) {
      albedo = 0.07;
      z0 = 0.0005; // ocean base (Charnock wind-speed boost applied in physics)
    } else {
      // Subtropical land brighter (desert-prone), high-altitude mountains/snow brighter
      const desertWeight = Math.exp(-Math.pow((absLat - 0.42) / 0.26, 2));
      const alpineWeight = Math.max(0, Math.min(1, (zNwp - 2000) / 1800));
      albedo = 0.17 + 0.13 * desertWeight + 0.22 * alpineWeight;
      z0 = 0.15 + 0.85 * Math.min(1.0, zNwp / 2000.0);
    }

    cellGeom[base + 12] = zNwp;
    cellGeom[base + 13] = lf;
    cellGeom[base + 14] = albedo;
    cellGeom[base + 15] = z0;
  }

  return {
    visualElevM,
    nwpElevM,
    landFrac,
    actualOceanFraction: oceanCount / numCells,
    maxNwpElevM,
  };
}

/**
 * Helper to create a pure aquaplanet (or synthetic test topography, e.g. mountain benchmark)
 * directly on a CubedSphereGrid for Vitest validation suites.
 */
export function setSyntheticTopography(
  grid: CubedSphereGrid,
  evalFn: (rx: number, ry: number, rz: number, latRad: number, lonRad: number) => {
    elevM: number;
    landFrac: number;
    albedo?: number;
    roughnessZ0?: number;
  },
): void {
  const { numCells, cellGeom, latRad, lonRad } = grid;
  for (let c = 0; c < numCells; c++) {
    const base = c * CELL_GEOM_FLOATS;
    const rx = cellGeom[base + 0];
    const ry = cellGeom[base + 1];
    const rz = cellGeom[base + 2];
    const res = evalFn(rx, ry, rz, latRad[c], lonRad[c]);
    cellGeom[base + 12] = res.elevM;
    cellGeom[base + 13] = res.landFrac;
    cellGeom[base + 14] = res.albedo ?? (res.landFrac > 0.5 ? 0.22 : 0.07);
    cellGeom[base + 15] = res.roughnessZ0 ?? (res.landFrac > 0.5 ? 0.25 : 0.0005);
  }
}
