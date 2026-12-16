/**
 * Deterministic 3D spherical procedural planet generator.
 *
 * Combines:
 *  1. Randomly rotated, jittered & repelled Fibonacci tectonic plates on S^2.
 *  2. Spread-controlled continental plate selection (soft farthest-point + global
 *     centroid/hemisphere balance at high spread, clustering/Pangaea at low spread)
 *     with low-frequency noise-bias compensation so no single plate drowns the rest.
 *  3. Two-stage sea-level coupling that injects blue-noise oceanic hotspot chains,
 *     segmented oceanic–oceanic convergent volcanic island arcs, and band-limited
 *     mid-ocean seamounts referenced to the preliminary ocean level before exact
 *     final quantile calibration to params.oceanFraction.
 *  4. Fast connected-component geography diagnostics (continents, separate islands,
 *     global spread index, hemispheric balance, and 10°-band latitude land profile).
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
  /** Maximum unsmoothed visual elevation (m) */
  readonly maxVisualElevM: number;
  /** Number of separate connected major landmasses (area >= 0.45% of globe) */
  readonly continentCountActual: number;
  /** Number of separate connected smaller landmasses / islands (area < 0.45% of globe) */
  readonly islandCountActual: number;
  /** Total separate connected landmasses (continents + islands) */
  readonly landmassCount: number;
  /** Global land distribution score [0..1]: 1 - ||area-weighted land centroid|| */
  readonly landSpreadScore: number;
  /** Fraction of total land area in the Northern Hemisphere [0..1] */
  readonly northLandFraction: number;
  /** Land area fraction per 10° latitude band (18 bins from 90°S to 90°N) */
  readonly latLandBins: Float32Array;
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
  isContinental: boolean;
  baseHeight: number;
  velX: number;
  velY: number;
  velZ: number;
}

interface IslandDome {
  x: number;
  y: number;
  z: number;
  /** Unit tangent axis for organic elliptical elongation */
  tx: number;
  ty: number;
  tz: number;
  /** Inverse squared major and minor chord radii */
  invMajor2: number;
  invMinor2: number;
  /** Peak dome signal amplitude */
  amp: number;
}

interface HotspotChain {
  /** Bounding spherical cap center */
  cx: number;
  cy: number;
  cz: number;
  /** Minimum dot product to fall inside bounding cap */
  minCos: number;
  domes: IslandDome[];
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  if (edge0 === edge1) return x < edge0 ? 0 : 1;
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/** Generate a uniform random 3x3 rotation matrix on SO(3) via Shoemake quaternion sampling */
function randomRotationMatrix(rng: () => number): Float64Array {
  const u1 = rng();
  const u2 = rng() * Math.PI * 2;
  const u3 = rng() * Math.PI * 2;
  const s1 = Math.sqrt(Math.max(0, 1 - u1));
  const s2 = Math.sqrt(Math.max(0, u1));
  const qx = s1 * Math.sin(u2);
  const qy = s1 * Math.cos(u2);
  const qz = s2 * Math.sin(u3);
  const qw = s2 * Math.cos(u3);

  const xx = qx * qx;
  const yy = qy * qy;
  const zz = qz * qz;
  const xy = qx * qy;
  const xz = qx * qz;
  const yz = qy * qz;
  const wx = qw * qx;
  const wy = qw * qy;
  const wz = qw * qz;

  return new Float64Array([
    1 - 2 * (yy + zz), 2 * (xy - wz), 2 * (xz + wy),
    2 * (xy + wz), 1 - 2 * (xx + zz), 2 * (yz - wx),
    2 * (xz - wy), 2 * (yz + wx), 1 - 2 * (xx + yy),
  ]);
}

/** Build a randomly rotated, jittered Fibonacci lattice on S^2 */
function generateFibonacciPoints(
  count: number,
  jitterFrac: number,
  rng: () => number,
  repelPasses = 0,
): { x: number; y: number; z: number }[] {
  const rot = randomRotationMatrix(rng);
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  const theta0 = Math.sqrt((4 * Math.PI) / Math.max(1, count));
  const pts: { x: number; y: number; z: number }[] = [];

  for (let i = 0; i < count; i++) {
    const z0 = 1 - (2 * (i + 0.5)) / count;
    const r0 = Math.sqrt(Math.max(0, 1 - z0 * z0));
    const phi = i * goldenAngle;
    const lx = r0 * Math.cos(phi);
    const ly = r0 * Math.sin(phi);
    const lz = z0;

    let x = rot[0] * lx + rot[1] * ly + rot[2] * lz;
    let y = rot[3] * lx + rot[4] * ly + rot[5] * lz;
    let z = rot[6] * lx + rot[7] * ly + rot[8] * lz;

    if (jitterFrac > 0) {
      // Random tangent perturbation
      let jx = rng() * 2 - 1;
      let jy = rng() * 2 - 1;
      let jz = rng() * 2 - 1;
      const dot = jx * x + jy * y + jz * z;
      jx -= dot * x;
      jy -= dot * y;
      jz -= dot * z;
      const jLen = Math.hypot(jx, jy, jz) || 1;
      const mag = jitterFrac * theta0 * Math.sqrt(rng());
      x += (jx / jLen) * mag;
      y += (jy / jLen) * mag;
      z += (jz / jLen) * mag;
      const inv = 1 / (Math.hypot(x, y, z) || 1);
      x *= inv;
      y *= inv;
      z *= inv;
    }

    pts.push({ x, y, z });
  }

  // Soft spherical repulsion passes prevent Voronoi slivers while staying organic
  for (let pass = 0; pass < repelPasses; pass++) {
    const fx = new Float64Array(count);
    const fy = new Float64Array(count);
    const fz = new Float64Array(count);
    for (let i = 0; i < count; i++) {
      const pi = pts[i];
      for (let j = i + 1; j < count; j++) {
        const pj = pts[j];
        const dx = pi.x - pj.x;
        const dy = pi.y - pj.y;
        const dz = pi.z - pj.z;
        const d2 = dx * dx + dy * dy + dz * dz + 0.08;
        const w = 1.0 / (d2 * Math.sqrt(d2));
        fx[i] += dx * w;
        fy[i] += dy * w;
        fz[i] += dz * w;
        fx[j] -= dx * w;
        fy[j] -= dy * w;
        fz[j] -= dz * w;
      }
    }
    const step = 0.045 * theta0;
    for (let i = 0; i < count; i++) {
      const pi = pts[i];
      const dot = fx[i] * pi.x + fy[i] * pi.y + fz[i] * pi.z;
      const tx = fx[i] - dot * pi.x;
      const ty = fy[i] - dot * pi.y;
      const tz = fz[i] - dot * pi.z;
      const tLen = Math.hypot(tx, ty, tz);
      if (tLen > 1e-6) {
        const move = Math.min(step, tLen * 0.012);
        const nx = pi.x + (tx / tLen) * move;
        const ny = pi.y + (ty / tLen) * move;
        const nz = pi.z + (tz / tLen) * move;
        const inv = 1 / (Math.hypot(nx, ny, nz) || 1);
        pi.x = nx * inv;
        pi.y = ny * inv;
        pi.z = nz * inv;
      }
    }
  }

  return pts;
}

/**
 * Select `numContPlates` continental plate indices controlled smoothly by `spread` [0..1]:
 *   spread = 0 -> tight Pangaea cluster
 *   spread ~ 0.78 -> natural balanced global continents across both hemispheres
 *   spread = 1 -> maximally spaced low-dipole global coverage
 */
function selectContinentalPlates(
  platePts: readonly { x: number; y: number; z: number }[],
  numContPlates: number,
  spread: number,
  rng: () => number,
): boolean[] {
  const numPlates = platePts.length;
  const numTrials = 16;
  const trials: { chosen: number[]; metric: number }[] = [];

  for (let tr = 0; tr < numTrials; tr++) {
    const chosen: number[] = [];
    const used = new Uint8Array(numPlates);

    // First continental plate chosen uniformly
    const first = Math.floor(rng() * numPlates);
    chosen.push(first);
    used[first] = 1;

    let sumX = platePts[first].x;
    let sumY = platePts[first].y;
    let sumZ = platePts[first].z;

    for (let k = 1; k < numContPlates; k++) {
      const candIdx: number[] = [];
      const candLogW: number[] = [];
      let maxLogW = -Infinity;

      for (let j = 0; j < numPlates; j++) {
        if (used[j]) continue;
        const pj = platePts[j];
        let maxDot = -2;
        for (let m = 0; m < chosen.length; m++) {
          const pc = platePts[chosen[m]];
          const d = pj.x * pc.x + pj.y * pc.y + pj.z * pc.z;
          if (d > maxDot) maxDot = d;
        }
        const minChord = Math.sqrt(Math.max(0, 2 - 2 * clamp(maxDot, -1, 1)));
        const nNext = chosen.length + 1;
        const cNorm = Math.hypot((sumX + pj.x) / nNext, (sumY + pj.y) / nNext, (sumZ + pj.z) / nNext);
        const hemiBias = Math.abs((sumZ + pj.z) / nNext);

        let logW: number;
        if (spread >= 0.5) {
          const t = (spread - 0.5) * 2;
          const score = minChord - 0.65 * cNorm - 0.20 * hemiBias;
          logW = (1.6 + 8.4 * t) * score;
        } else {
          const t = (0.5 - spread) * 2;
          logW = (0.6 + 7.4 * t) * (-minChord);
        }
        candIdx.push(j);
        candLogW.push(logW);
        if (logW > maxLogW) maxLogW = logW;
      }

      let totalW = 0;
      const weights = new Float64Array(candIdx.length);
      for (let i = 0; i < candIdx.length; i++) {
        const w = Math.exp(candLogW[i] - maxLogW);
        weights[i] = w;
        totalW += w;
      }

      let pick = candIdx[candIdx.length - 1];
      let r = rng() * totalW;
      for (let i = 0; i < candIdx.length; i++) {
        r -= weights[i];
        if (r <= 0) {
          pick = candIdx[i];
          break;
        }
      }

      chosen.push(pick);
      used[pick] = 1;
      sumX += platePts[pick].x;
      sumY += platePts[pick].y;
      sumZ += platePts[pick].z;
    }

    // Evaluate global balance metric for this candidate continental subset
    let minPairChord = 2.0;
    for (let a = 0; a < chosen.length; a++) {
      const pa = platePts[chosen[a]];
      for (let b = a + 1; b < chosen.length; b++) {
        const pb = platePts[chosen[b]];
        const dot = clamp(pa.x * pb.x + pa.y * pb.y + pa.z * pb.z, -1, 1);
        const chord = Math.sqrt(Math.max(0, 2 - 2 * dot));
        if (chord < minPairChord) minPairChord = chord;
      }
    }
    const centroidNorm = Math.hypot(sumX, sumY, sumZ) / Math.max(1, chosen.length);
    const meanAbsZ = Math.abs(sumZ) / Math.max(1, chosen.length);
    const metric = 0.75 * minPairChord - 1.20 * centroidNorm - 0.35 * meanAbsZ;
    trials.push({ chosen, metric });
  }

  trials.sort((a, b) => a.metric - b.metric);
  const pickIdx = clamp(Math.round(spread * (trials.length - 1)), 0, trials.length - 1);
  const isCont = new Array<boolean>(numPlates).fill(false);
  for (const idx of trials[pickIdx].chosen) {
    isCont[idx] = true;
  }
  return isCont;
}

/** Find nearest two plates to a unit vector on S^2 */
function findNearestTwoPlates(
  x: number,
  y: number,
  z: number,
  plates: readonly PlateSeed[],
): { bestIdx: number; secondIdx: number; bestDot: number; secondDot: number } {
  let bestIdx = 0;
  let secondIdx = 1;
  let bestDot = -2;
  let secondDot = -2;
  for (let p = 0; p < plates.length; p++) {
    const pl = plates[p];
    const d = x * pl.x + y * pl.y + z * pl.z;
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
  return { bestIdx, secondIdx, bestDot, secondDot };
}

/** Build blue-noise-spaced oceanic hotspot volcanic chains across oceanic plates */
function buildOceanicHotspotChains(
  plates: readonly PlateSeed[],
  noiseWarp: Noise3D,
  warpAmp: number,
  oceanFraction: number,
  islandDensity: number,
  islandScale: number,
  gridMinAngleRad: number,
  rng: () => number,
): HotspotChain[] {
  if (islandDensity <= 0.005 || oceanFraction <= 0.02 || oceanFraction >= 0.999) {
    return [];
  }

  const candCount = 180;
  const rawCands = generateFibonacciPoints(candCount, 0.38, rng, 1);

  interface OceanCand {
    x: number;
    y: number;
    z: number;
    plate: PlateSeed;
  }

  const oceanCands: OceanCand[] = [];
  for (const pt of rawCands) {
    const wx = pt.x + warpAmp * noiseWarp.fbm(pt.x * 2.3 + 4.1, pt.y * 2.3 - 1.7, pt.z * 2.3 + 0.9, 3);
    const wy = pt.y + warpAmp * noiseWarp.fbm(pt.x * 2.3 - 3.2, pt.y * 2.3 + 5.4, pt.z * 2.3 - 2.1, 3);
    const wz = pt.z + warpAmp * noiseWarp.fbm(pt.x * 2.3 + 1.5, pt.y * 2.3 + 2.8, pt.z * 2.3 + 6.3, 3);
    const wInv = 1 / (Math.hypot(wx, wy, wz) || 1);
    const sx = wx * wInv;
    const sy = wy * wInv;
    const sz = wz * wInv;

    const { bestIdx, secondIdx, bestDot, secondDot } = findNearestTwoPlates(sx, sy, sz, plates);
    const p1 = plates[bestIdx];
    const p2 = plates[secondIdx];
    const boundaryGap = Math.max(0, bestDot - secondDot);

    // Place hotspots inside oceanic basins, clear of deep continental interiors
    if (!p1.isContinental && !(p2.isContinental && boundaryGap < 0.055)) {
      oceanCands.push({ x: pt.x, y: pt.y, z: pt.z, plate: p1 });
    }
  }

  if (oceanCands.length === 0) return [];

  const targetChains = Math.min(
    oceanCands.length,
    Math.max(1, Math.round(islandDensity * (10 + 36 * Math.min(1, oceanFraction / 0.82)))),
  );

  // Soft farthest-point selection spreads chains evenly across every ocean basin
  const selected: OceanCand[] = [];
  const used = new Uint8Array(oceanCands.length);
  const firstIdx = Math.floor(rng() * oceanCands.length);
  selected.push(oceanCands[firstIdx]);
  used[firstIdx] = 1;

  for (let k = 1; k < targetChains; k++) {
    let bestPick = -1;
    let bestScore = -Infinity;
    for (let i = 0; i < oceanCands.length; i++) {
      if (used[i]) continue;
      const ci = oceanCands[i];
      let maxDot = -2;
      for (let m = 0; m < selected.length; m++) {
        const sm = selected[m];
        const d = ci.x * sm.x + ci.y * sm.y + ci.z * sm.z;
        if (d > maxDot) maxDot = d;
      }
      const minChord = Math.sqrt(Math.max(0, 2 - 2 * clamp(maxDot, -1, 1)));
      // Slight stochasticity prevents rigid spacing while guaranteeing global ocean coverage
      const score = minChord + rng() * 0.16;
      if (score > bestScore) {
        bestScore = score;
        bestPick = i;
      }
    }
    if (bestPick < 0) break;
    used[bestPick] = 1;
    selected.push(oceanCands[bestPick]);
  }

  const chains: HotspotChain[] = [];
  const scaleClamped = clamp(islandScale, 0.55, 1.85);

  for (const cand of selected) {
    const roll = rng();
    const chainLen = roll < 0.30 ? 1 : roll < 0.62 ? 2 : roll < 0.86 ? 3 : 4;

    // Build tangent drift direction along the local oceanic plate velocity with mild curvature
    let dx = cand.plate.velX;
    let dy = cand.plate.velY;
    let dz = cand.plate.velZ;
    const dDot = dx * cand.x + dy * cand.y + dz * cand.z;
    dx -= dDot * cand.x;
    dy -= dDot * cand.y;
    dz -= dDot * cand.z;
    let dLen = Math.hypot(dx, dy, dz);
    if (dLen < 1e-4) {
      dx = -cand.y;
      dy = cand.x;
      dz = 0;
      dLen = Math.hypot(dx, dy, dz) || 1;
    }
    dx /= dLen;
    dy /= dLen;
    dz /= dLen;

    // Perpendicular tangent axis for gentle arc curvature
    const bx = cand.y * dz - cand.z * dy;
    const by = cand.z * dx - cand.x * dz;
    const bz = cand.x * dy - cand.y * dx;

    const yaw = (rng() - 0.5) * 0.85;
    const cyaw = Math.cos(yaw);
    const syaw = Math.sin(yaw);
    let dirX = dx * cyaw + bx * syaw;
    let dirY = dy * cyaw + by * syaw;
    let dirZ = dz * cyaw + bz * syaw;

    const curveRate = (rng() - 0.5) * 0.45;
    let curX = cand.x;
    let curY = cand.y;
    let curZ = cand.z;

    const domes: IslandDome[] = [];
    let maxDomeR = 0;

    for (let m = 0; m < chainLen; m++) {
      // Base island radius: ~300-650 km diameter at scale 1.0 (well-resolved on C48/C64/C96)
      const rawR = (0.026 + rng() * 0.030) * scaleClamped * (1.0 - 0.13 * m);
      const rRad = Math.max(rawR, gridMinAngleRad);
      if (rRad > maxDomeR) maxDomeR = rRad;

      // Random elliptical orientation in local tangent plane
      const eAng = rng() * Math.PI;
      const ePerpX = curY * dirZ - curZ * dirY;
      const ePerpY = curZ * dirX - curX * dirZ;
      const ePerpZ = curX * dirY - curY * dirX;
      const epLen = Math.hypot(ePerpX, ePerpY, ePerpZ) || 1;
      const px = ePerpX / epLen;
      const py = ePerpY / epLen;
      const pz = ePerpZ / epLen;

      const ce = Math.cos(eAng);
      const se = Math.sin(eAng);
      let tx = dirX * ce + px * se;
      let ty = dirY * ce + py * se;
      let tz = dirZ * ce + pz * se;
      const tInv = 1 / (Math.hypot(tx, ty, tz) || 1);
      tx *= tInv;
      ty *= tInv;
      tz *= tInv;

      const elong = 1.08 + rng() * 0.68;
      const majorR = rRad * Math.sqrt(elong);
      const minorR = rRad / Math.sqrt(elong);

      // Lead volcano tallest, trailing islands step down in height (some emergent, some shallow banks)
      const amp = (0.76 + rng() * 0.44) * (1.0 - 0.09 * m);

      domes.push({
        x: curX,
        y: curY,
        z: curZ,
        tx,
        ty,
        tz,
        invMajor2: 1.0 / (majorR * majorR),
        invMinor2: 1.0 / (minorR * minorR),
        amp,
      });

      // Advance along curved volcanic chain track
      const stepRad = (rRad * 1.65 + 0.020 * scaleClamped) * (0.85 + 0.35 * rng());
      const nx = curX * Math.cos(stepRad) + dirX * Math.sin(stepRad);
      const ny = curY * Math.cos(stepRad) + dirY * Math.sin(stepRad);
      const nz = curZ * Math.cos(stepRad) + dirZ * Math.sin(stepRad);
      const nInv = 1 / (Math.hypot(nx, ny, nz) || 1);
      curX = nx * nInv;
      curY = ny * nInv;
      curZ = nz * nInv;

      // Parallel-transport & gently curve direction along sphere
      const proj = dirX * curX + dirY * curY + dirZ * curZ;
      dirX -= proj * curX;
      dirY -= proj * curY;
      dirZ -= proj * curZ;
      const d2Len = Math.hypot(dirX, dirY, dirZ) || 1;
      dirX /= d2Len;
      dirY /= d2Len;
      dirZ /= d2Len;

      const sideX = curY * dirZ - curZ * dirY;
      const sideY = curZ * dirX - curX * dirZ;
      const sideZ = curX * dirY - curY * dirX;
      dirX += curveRate * sideX;
      dirY += curveRate * sideY;
      dirZ += curveRate * sideZ;
      const d3Len = Math.hypot(dirX, dirY, dirZ) || 1;
      dirX /= d3Len;
      dirY /= d3Len;
      dirZ /= d3Len;
    }

    // Bounding spherical cap around entire chain for fast per-cell culling
    let cx = 0;
    let cy = 0;
    let cz = 0;
    for (const d of domes) {
      cx += d.x;
      cy += d.y;
      cz += d.z;
    }
    const cInv = 1 / (Math.hypot(cx, cy, cz) || 1);
    cx *= cInv;
    cy *= cInv;
    cz *= cInv;

    let maxSpanAngle = 0;
    for (const d of domes) {
      const ang = Math.acos(clamp(cx * d.x + cy * d.y + cz * d.z, -1, 1));
      if (ang > maxSpanAngle) maxSpanAngle = ang;
    }
    const boundAngle = Math.min(Math.PI, maxSpanAngle + maxDomeR * 2.8 + 0.08);
    chains.push({
      cx,
      cy,
      cz,
      minCos: Math.cos(boundAngle),
      domes,
    });
  }

  return chains;
}

/**
 * Populate a cubed-sphere grid with procedural continents, scattered islands,
 * volcanic island arcs, and mountain spines.
 */
export function generatePlanetSurface(
  grid: CubedSphereGrid,
  params: PlanetParams,
): GeneratedPlanetSurface {
  const { numCells, cellGeom, neighborIdx, areaM2, latRad } = grid;
  const rng = makeRng(params.seed);
  const noiseMain = new Noise3D(params.seed + 17);
  const noiseWarp = new Noise3D(params.seed + 101);
  const noiseRidge = new Noise3D(params.seed + 313);
  const noiseIsland = new Noise3D(params.seed + 719);

  // Sanitize all landmass tuning controls with safe backward-compatible defaults
  const oceanFraction = clamp(params.oceanFraction, 0, 1);
  const numPlates = clamp(Math.round(params.numPlates ?? 12), 6, 20);
  const continentSpread = clamp(params.continentSpread ?? 0.78, 0, 1);
  const coastRoughness = clamp(params.coastRoughness ?? 0.60, 0, 1);
  const islandDensity = clamp(params.islandDensity ?? 0.60, 0, 1);
  const islandArcStrength = clamp(params.islandArcStrength ?? 0.55, 0, 1);
  const islandScale = clamp(params.islandScale ?? 1.0, 0.55, 1.85);
  const numContPlates = clamp(Math.round(params.continentCount ?? 5), 1, Math.max(1, numPlates - 1));

  // 1. Repelled jittered Fibonacci tectonic plates partitioning the sphere cleanly
  const platePts = generateFibonacciPoints(numPlates, 0.42, rng, 5);
  const isContFlags = selectContinentalPlates(platePts, numContPlates, continentSpread, rng);

  const contAmp = 0.30 + 0.26 * coastRoughness;
  const plates: PlateSeed[] = [];

  for (let p = 0; p < numPlates; p++) {
    const pt = platePts[p];

    // Random tangent drift velocity for convergent mountain building & hotspot chain trails
    let vx = rng() * 2 - 1;
    let vy = rng() * 2 - 1;
    let vz = rng() * 2 - 1;
    const dot = vx * pt.x + vy * pt.y + vz * pt.z;
    vx -= dot * pt.x;
    vy -= dot * pt.y;
    vz -= dot * pt.z;
    const vLen = Math.hypot(vx, vy, vz) || 1;
    vx /= vLen;
    vy /= vLen;
    vz /= vLen;

    const isContinental = isContFlags[p];
    let baseHeight: number;
    if (isContinental) {
      // Sample low-frequency continental noise at the plate center and partially compensate
      // so high-spread worlds don't accidentally drown half their continents on a negative noise trough
      const centerNoise =
        contAmp * noiseMain.fbm(pt.x * 2.4 + 1.2, pt.y * 2.4 - 0.8, pt.z * 2.4 + 2.1, 5);
      const heightVarSpan = 0.22 - 0.16 * continentSpread;
      baseHeight = clamp(
        0.36 + (rng() - 0.5) * heightVarSpan - 0.65 * continentSpread * centerNoise,
        0.18,
        0.58,
      );
    } else {
      baseHeight = -0.46 + (rng() - 0.5) * 0.14;
    }

    plates.push({
      x: pt.x,
      y: pt.y,
      z: pt.z,
      isContinental,
      baseHeight,
      velX: vx,
      velY: vy,
      velZ: vz,
    });
  }

  // 2. Oceanic hotspot volcanic chains (resolution-consistent on C48/C64/C96, small floor on C16 test grids)
  const warpAmp = 0.16 + 0.22 * coastRoughness;
  const gridMinAngleRad = grid.N < 32 ? 0.95 * (grid.meanDxM / grid.radiusM) : 0.0;
  const hotspotChains = buildOceanicHotspotChains(
    plates,
    noiseWarp,
    warpAmp,
    oceanFraction,
    islandDensity,
    islandScale,
    gridMinAngleRad,
    rng,
  );

  // 3. Pass 1: Evaluate continental base field + ocean island signal per cell
  const baseRaw = new Float32Array(numCells);
  const islandSignal = new Float32Array(numCells);
  const mountainBoost = new Float32Array(numCells);

  const coastAmp = 0.12 + 0.16 * coastRoughness;
  const islWarpAmp = 0.036 * (0.50 + coastRoughness);
  const seamountFreq = 5.4 / Math.max(0.65, islandScale);

  for (let c = 0; c < numCells; c++) {
    const base = c * CELL_GEOM_FLOATS;
    const rx = cellGeom[base + 0];
    const ry = cellGeom[base + 1];
    const rz = cellGeom[base + 2];

    // Domain-warp position on unit sphere for organic coastlines & tectonic plates
    const nwx = noiseWarp.fbm(rx * 2.3 + 4.1, ry * 2.3 - 1.7, rz * 2.3 + 0.9, 3);
    const nwy = noiseWarp.fbm(rx * 2.3 - 3.2, ry * 2.3 + 5.4, rz * 2.3 - 2.1, 3);
    const nwz = noiseWarp.fbm(rx * 2.3 + 1.5, ry * 2.3 + 2.8, rz * 2.3 + 6.3, 3);
    const wx = rx + warpAmp * nwx;
    const wy = ry + warpAmp * nwy;
    const wz = rz + warpAmp * nwz;
    const wInv = 1.0 / (Math.hypot(wx, wy, wz) || 1);
    const sx = wx * wInv;
    const sy = wy * wInv;
    const sz = wz * wInv;

    const { bestIdx, secondIdx, bestDot, secondDot } = findNearestTwoPlates(sx, sy, sz, plates);
    const p1 = plates[bestIdx];
    const p2 = plates[secondIdx];
    const boundaryGap = Math.max(0, bestDot - secondDot);
    const boundaryFactor = Math.exp(-boundaryGap * 14.0);

    // Relative convergence intensity along plate boundary
    const dpx = p2.x - p1.x;
    const dpy = p2.y - p1.y;
    const dpz = p2.z - p1.z;
    const dpLen = Math.hypot(dpx, dpy, dpz) || 1;
    const dvx = p1.velX - p2.velX;
    const dvy = p1.velY - p2.velY;
    const dvz = p1.velZ - p2.velZ;
    const convergence = (dvx * dpx + dvy * dpy + dvz * dpz) / dpLen;

    // Smooth blend of plate base heights near boundary + wide organic passive-margin ocean basins
    // When continental plates happen to share a Voronoi border at moderate/high spread, open a broad
    // noise-modulated sea rather than a uniform narrow canal, while preserving Pangaea fusion at low spread.
    const blendW = 0.5 * Math.exp(-boundaryGap * 10.0);
    let plateH = p1.baseHeight * (1 - blendW) + p2.baseHeight * blendW;
    const riftStrength = smoothstep(0.22, 0.85, continentSpread);
    if (p1.isContinental && p2.isContinental && riftStrength > 0.001) {
      const riftNoise = clamp(
        0.72 + 1.05 * noiseMain.fbm(rx * 3.0 - 2.2, ry * 3.0 + 1.4, rz * 3.0 - 0.7, 3),
        0.22,
        1.40,
      );
      const convBridge = Math.max(0, convergence - 0.25) * (1.0 - 0.55 * continentSpread);
      const marginRift =
        Math.max(0, riftStrength * 0.52 * riftNoise - convBridge * 0.45) *
        Math.exp(-boundaryGap * 5.2);
      plateH -= marginRift;
    }
    const contDome = p1.isContinental
      ? (0.07 + 0.09 * continentSpread) * (1.0 - Math.exp(-boundaryGap * 7.0))
      : 0.0;

    // Multi-scale continental & coastline detail (band-limited to avoid sub-Nyquist static)
    const contDetail = contAmp * noiseMain.fbm(rx * 2.4 + 1.2, ry * 2.4 - 0.8, rz * 2.4 + 2.1, 5);
    const coastDetail = coastAmp * noiseMain.fbm(rx * 5.2 - 4.3, ry * 5.2 + 3.1, rz * 5.2 - 1.9, 3);

    // Continental convergent orogeny:
    //  - Andes/Rockies cordilleras rise slightly inland along continental–oceanic subduction margins
    //  - Himalaya-style interior collision ranges along continental–continental sutures
    const ridgeNoise = noiseRidge.ridged(rx * 4.2 + 2.0, ry * 4.2 - 3.5, rz * 4.2 + 1.1, 4);
    const bothCont = p1.isContinental && p2.isContinental;
    const orogenyBand =
      p1.isContinental && !p2.isContinental
        ? Math.exp(-Math.pow((boundaryGap - 0.055) / 0.075, 2))
        : boundaryFactor;
    const orogenyGate = bothCont ? Math.max(0.28, 1.0 - 0.55 * riftStrength) : 1.0;
    const contTectonicLift =
      p1.isContinental || p2.isContinental
        ? orogenyGate * Math.max(0, convergence + 0.22) * orogenyBand * (0.40 + 0.55 * ridgeNoise)
        : 0.0;

    baseRaw[c] = plateH + contDome + contDetail + coastDetail + 0.34 * contTectonicLift;

    // Oceanic volcanic island arcs along oceanic–oceanic convergent boundaries
    let arcSig = 0.0;
    if (islandArcStrength > 0.005 && !p1.isContinental && !p2.isContinental && convergence > -0.05) {
      const arcBand = Math.exp(-boundaryGap * 18.0);
      if (arcBand > 0.002) {
        const arcRaw = noiseIsland.ridged(rx * 6.8 + 3.1, ry * 6.8 - 2.4, rz * 6.8 + 5.2, 2);
        const arcBead = smoothstep(0.24, 0.72, arcRaw);
        const convScale = Math.min(1.25, Math.max(0, convergence + 0.14) * 1.15);
        arcSig = islandArcStrength * convScale * arcBand * arcBead * 1.22;
      }
    }

    // Oceanic hotspot & volcanic island chain domes (cap-culled for speed)
    let hotspotSig = 0.0;
    if (hotspotChains.length > 0) {
      let ix = rx;
      let iy = ry;
      let iz = rz;
      let warpedReady = false;

      for (let hIdx = 0; hIdx < hotspotChains.length; hIdx++) {
        const ch = hotspotChains[hIdx];
        if (rx * ch.cx + ry * ch.cy + rz * ch.cz < ch.minCos) continue;

        if (!warpedReady) {
          const iwx = rx + islWarpAmp * noiseIsland.fbm(rx * 5.8 + 2.7, ry * 5.8 - 5.1, rz * 5.8 + 1.3, 2);
          const iwy = ry + islWarpAmp * noiseIsland.fbm(rx * 5.8 - 4.1, ry * 5.8 + 3.8, rz * 5.8 - 2.9, 2);
          const iwz = rz + islWarpAmp * noiseIsland.fbm(rx * 5.8 + 1.9, ry * 5.8 + 2.2, rz * 5.8 + 4.7, 2);
          const iInv = 1.0 / (Math.hypot(iwx, iwy, iwz) || 1);
          ix = iwx * iInv;
          iy = iwy * iInv;
          iz = iwz * iInv;
          warpedReady = true;
        }

        const islShapeMod =
          0.86 + 0.36 * noiseIsland.fbm(rx * 8.6 - 1.3, ry * 8.6 + 2.9, rz * 8.6 - 4.1, 2);
        const domes = ch.domes;
        for (let m = 0; m < domes.length; m++) {
          const d = domes[m];
          const dx = ix - d.x;
          const dy = iy - d.y;
          const dz = iz - d.z;
          const chord2 = dx * dx + dy * dy + dz * dz;
          // Tangent-plane projection along dome's major & minor axes
          const uProj = dx * d.tx + dy * d.ty + dz * d.tz;
          const u2 = uProj * uProj;
          const v2 = Math.max(0, chord2 - u2);
          const r2Norm = u2 * d.invMajor2 + v2 * d.invMinor2;
          if (r2Norm < 4.8) {
            const val = d.amp * islShapeMod * Math.exp(-r2Norm * 1.45);
            if (val > hotspotSig) hotspotSig = val;
          }
        }
      }
    }

    // Sparse, positively skewed, band-limited mid-ocean seamount peaks
    let seamountSig = 0.0;
    if (islandDensity > 0.005 && !p1.isContinental) {
      const oceanMask = p2.isContinental ? smoothstep(0.02, 0.14, boundaryGap) : 1.0;
      if (oceanMask > 0.02) {
        const pk = noiseIsland.ridged(
          rx * seamountFreq - 1.7,
          ry * seamountFreq + 4.2,
          rz * seamountFreq - 3.3,
          2,
        );
        if (pk > 0.56) {
          const excess = (pk - 0.56) / 0.44;
          seamountSig = oceanMask * islandDensity * Math.pow(excess, 1.65) * 1.08;
        }
      }
    }

    const topSig = Math.max(hotspotSig, arcSig, seamountSig);
    const secondSig = hotspotSig + arcSig + seamountSig - topSig - Math.min(hotspotSig, arcSig, seamountSig);
    islandSignal[c] = Math.min(1.45, topSig + 0.22 * secondSig);

    const ridgeSpine = Math.pow(Math.max(0, (ridgeNoise - 0.28) / 0.72), 1.25);
    mountainBoost[c] =
      0.58 * contTectonicLift +
      0.55 * ridgeSpine +
      0.28 * Math.max(0, islandSignal[c] - 0.30);
  }

  // 4. Pass 2: Combine oceanic islands referenced directly to preliminary continental sea level
  const rawHeight = new Float32Array(numCells);
  const islandWeight = new Float32Array(numCells);
  const edgeFade =
    oceanFraction >= 0.999 || oceanFraction <= 0.001
      ? 0.0
      : smoothstep(0.999, 0.985, oceanFraction) * smoothstep(0.005, 0.10, oceanFraction);
  const islandIntensity = Math.min(1.0, 0.72 * islandDensity + 0.45 * islandArcStrength);

  if (edgeFade > 0.001 && islandIntensity > 0.005) {
    const sortedBase = Float32Array.from(baseRaw).sort();
    // Reserve realistic globe area for scattered ocean islands without ever starving continents
    // or shifting prelimSeaLevel far away from final seaLevel on low-ocean worlds
    const targetIslandGlobeFrac = Math.min(
      0.42 * (1.0 - oceanFraction),
      islandIntensity * oceanFraction * 0.055,
    );
    const prelimOceanFrac = Math.min(0.996, oceanFraction + targetIslandGlobeFrac);
    const prelimIdx = clamp(Math.floor(prelimOceanFrac * numCells), 0, numCells - 1);
    const prelimSeaLevel = sortedBase[prelimIdx];

    for (let c = 0; c < numCells; c++) {
      const bH = baseRaw[c];
      const sig = islandSignal[c] * edgeFade;
      if (sig > 0.0005) {
        // C1-smooth volcanic seamount profile rising gradually from local seafloor bH to prelimSeaLevel
        // at sig = 0.42, then emerging cleanly above sea level with zero deep-ocean shelf steps.
        const gapToSea = Math.max(0.0, prelimSeaLevel - bH);
        const riseFrac = Math.pow(Math.min(1.0, sig / 0.42), 1.35);
        const aboveSea = Math.max(0.0, sig - 0.42) * 0.42;
        const addedLift = gapToSea * riseFrac + aboveSea;
        rawHeight[c] = bH + addedLift;
        islandWeight[c] =
          clamp(addedLift / Math.max(0.14, gapToSea + 0.10), 0, 1) * smoothstep(0.28, 0.48, sig);
      } else {
        rawHeight[c] = bH;
      }
    }
  } else {
    rawHeight.set(baseRaw);
  }

  // 5. Final exact quantile calibration to params.oceanFraction
  // Supports full [0.0 .. 1.0] range including 100% aquaplanet and 0% arid land planet
  const sorted = Float32Array.from(rawHeight).sort();
  let seaLevel: number;
  if (oceanFraction >= 0.999) {
    seaLevel = sorted[numCells - 1] + 0.25;
  } else if (oceanFraction <= 0.001) {
    seaLevel = sorted[0] - 0.10;
  } else {
    const qIdx = clamp(Math.floor(oceanFraction * numCells), 0, numCells - 1);
    seaLevel = sorted[qIdx];
  }
  const maxAbove = Math.max(0.15, sorted[numCells - 1] - seaLevel);
  const maxBelow = Math.max(0.15, seaLevel - sorted[0]);

  const visualElevM = new Float32Array(numCells);
  const landFrac = new Float32Array(numCells);
  const nwpElevRaw = new Float32Array(numCells);
  let oceanCount = 0;
  let maxVisualElevM = 0;

  for (let c = 0; c < numCells; c++) {
    const h = rawHeight[c] - seaLevel;
    if (h <= 0) {
      oceanCount++;
      const depthNorm = Math.min(1, -h / maxBelow);
      // On a 100% aquaplanet keep bathymetry strictly deep (<= -900m) so no spurious coastal shelf/line appears
      const minDepth = oceanFraction >= 0.999 ? 900.0 : 0.0;
      visualElevM[c] = -(minDepth + (4500.0 - minDepth) * Math.pow(depthNorm, 0.85));
      landFrac[c] = 0.0;
      nwpElevRaw[c] = 0.0;
    } else {
      const hNorm = Math.min(1.2, h / maxAbove);
      const contElev =
        params.maxMountainM *
        Math.min(
          1.0,
          0.34 * Math.pow(hNorm, 1.25) + 0.74 * Math.pow(hNorm, 0.78) * Math.min(1.0, mountainBoost[c] * 1.35),
        );
      // Keep scattered volcanic ocean islands at realistic moderate relief (avoiding 4 km single-cell spikes)
      const islPeakCap = Math.min(params.maxMountainM * 0.55, 1750.0);
      const islNorm = Math.min(1.0, h / Math.max(0.10, maxAbove * 0.65));
      const islElev = islPeakCap * Math.pow(islNorm, 1.05);

      const wIsl = islandWeight[c];
      const elev = contElev * (1.0 - wIsl) + islElev * wIsl;
      const clampedElev = Math.min(params.maxMountainM, Math.max(15.0, elev));
      visualElevM[c] = clampedElev;
      if (clampedElev > maxVisualElevM) maxVisualElevM = clampedElev;
      landFrac[c] = 1.0;
      nwpElevRaw[c] = clampedElev;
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

    const absLat = Math.abs(latRad[c]);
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

  // 6. Fast connected-component & global distribution diagnostics for the Planet Builder Inspector
  let totalArea = 0;
  let totalLandArea = 0;
  let northLandArea = 0;
  let landCx = 0;
  let landCy = 0;
  let landCz = 0;

  const numLatBins = 18; // 10-degree latitude bands from -90 to +90
  const latLandArea = new Float64Array(numLatBins);
  const latTotalArea = new Float64Array(numLatBins);

  for (let c = 0; c < numCells; c++) {
    const a = areaM2[c];
    totalArea += a;
    const bin = clamp(Math.floor(((latRad[c] * 180) / Math.PI + 90) / 10), 0, numLatBins - 1);
    latTotalArea[bin] += a;
    if (landFrac[c] >= 0.5) {
      totalLandArea += a;
      latLandArea[bin] += a;
      if (latRad[c] >= 0) northLandArea += a;
      const b = c * CELL_GEOM_FLOATS;
      landCx += cellGeom[b + 0] * a;
      landCy += cellGeom[b + 1] * a;
      landCz += cellGeom[b + 2] * a;
    }
  }

  const latLandBins = new Float32Array(numLatBins);
  for (let i = 0; i < numLatBins; i++) {
    latLandBins[i] = latTotalArea[i] > 0 ? latLandArea[i] / latTotalArea[i] : 0;
  }

  let continentCountActual = 0;
  let islandCountActual = 0;
  const visited = new Uint8Array(numCells);
  const queue = new Int32Array(numCells);
  // Greenland-scale threshold (~0.45% of total planetary surface area) separates continents from islands
  const continentAreaThreshold = totalArea * 0.0045;

  for (let c = 0; c < numCells; c++) {
    if (landFrac[c] < 0.5 || visited[c]) continue;
    let qHead = 0;
    let qTail = 0;
    queue[qTail++] = c;
    visited[c] = 1;
    let compArea = 0;

    while (qHead < qTail) {
      const cur = queue[qHead++];
      compArea += areaM2[cur];
      const nbBase = cur * 4;
      for (let d = 0; d < 4; d++) {
        const nb = neighborIdx[nbBase + d];
        if (!visited[nb] && landFrac[nb] >= 0.5) {
          visited[nb] = 1;
          queue[qTail++] = nb;
        }
      }
    }

    if (compArea >= continentAreaThreshold) {
      continentCountActual++;
    } else {
      islandCountActual++;
    }
  }

  const landSpreadScore =
    totalLandArea > 0
      ? clamp(1.0 - Math.hypot(landCx, landCy, landCz) / totalLandArea, 0, 1)
      : 1.0;
  const northLandFraction = totalLandArea > 0 ? northLandArea / totalLandArea : 0.5;

  return {
    visualElevM,
    nwpElevM,
    landFrac,
    actualOceanFraction: oceanCount / numCells,
    maxNwpElevM,
    maxVisualElevM,
    continentCountActual,
    islandCountActual,
    landmassCount: continentCountActual + islandCountActual,
    landSpreadScore,
    northLandFraction,
    latLandBins,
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
