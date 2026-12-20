import { HullMesh } from '../geometry/mesh';
import { fft2d } from '../math/fft2d';
import { Vec3, vec3 } from '../math/vec3';
import { MassProperties } from './mass';
import { GRAVITY, RigidBodyState, SEAWATER_DENSITY, getHullOriginWorld } from './rigidBody';
import { SeaStateConfig, evalWaterHeight, evalWaterVelocity } from './waterSurface';

export interface KelvinWakeConfig {
  /** Grid resolution per axis (power of 2, e.g. 64 or 128) */
  gridSize: number;
  /** Physical domain width & height (m) */
  domainSize: number;
  /** 3 representative depth bands (m) for exact e^(-k*d) spectral attenuation */
  depthBands: [number, number, number];
  /** Effective kinematic surface viscosity for high-k de-aliasing (m^2/s) */
  viscosity: number;
  /** Maximum sponge damping rate at domain edge (1/s) */
  spongeStrength: number;
  /** Fraction of half-domain where sponge layer starts (e.g. 0.72) */
  spongeStartFrac: number;
  /** Cutoff fraction of Nyquist wavenumber for smooth low-pass filter */
  kCutoffFrac: number;
}

export function createKelvinWakeConfig(
  vesselLength: number,
  draftTotal: number,
  gridSize = 128,
): KelvinWakeConfig {
  // Choose domain ~ 5x vessel length so Kelvin wake trails cleanly ~2.5 ship lengths behind
  const domainSize = Math.max(48, Math.round(vesselLength * 5.2));
  const dx = domainSize / gridSize;
  // 3 depth bands spanning waterline -> mid-draft -> deep keel
  const d0 = Math.max(0.08, Math.min(0.25 * draftTotal, 0.35 * dx));
  const d1 = Math.max(d0 + 0.15, 0.45 * draftTotal);
  const d2 = Math.max(d1 + 0.25, 1.05 * draftTotal);
  return {
    gridSize,
    domainSize,
    depthBands: [d0, d1, d2],
    viscosity: 0.015 * dx,
    spongeStrength: 2.8,
    spongeStartFrac: 0.72,
    kCutoffFrac: 0.78,
  };
}

export interface WakeFeedbackResult {
  /** World-space wave-making force on hull from wake pressure (N) */
  waveForceWorld: Vec3;
  /** World-space torque about CG from wake pressure (N*m) */
  waveTorqueWorld: Vec3;
  /** Maximum wake elevation magnitude on free surface (m) */
  maxWakeHeight: number;
}

/**
 * Compute linear interpolation weights [w0, w1, w2] for a depth d >= 0 across 3 depth bands.
 * Matches WGSL `computeDepthWeights` identically.
 */
export function computeDepthWeights(
  depth: number,
  bands: [number, number, number],
): [number, number, number] {
  const [d0, d1, d2] = bands;
  if (depth <= d0) {
    return [1, 0, 0];
  } else if (depth < d1) {
    const t = (depth - d0) / Math.max(1e-5, d1 - d0);
    return [1 - t, t, 0];
  } else if (depth < d2) {
    const t = (depth - d1) / Math.max(1e-5, d2 - d1);
    return [0, 1 - t, t];
  }
  // Smooth exponential tail beyond deepest band
  const tail = Math.exp(-(depth - d2) / Math.max(0.5, d2));
  return [0, 0, tail];
}

/**
 * CPU reference 2D spectral deep-water Kelvin wake solver.
 *
 * Physics:
 *   d(eta)/dt = L[phi] + sum_b F^{-1}{ e^(-k * d_b) * F{ S_b } } - gamma(x) * eta
 *   d(phi)/dt = -g * eta                                          - gamma(x) * phi
 * where L[phi] <-> |k| * phi_hat gives exact deep-water dispersion omega = sqrt(g * |k|).
 *
 * Uses a toroidal world-space grid (no buffer shifting needed as ship moves) with a smooth
 * ship-centered absorbing sponge boundary layer to eliminate periodic wrap-around.
 */
export class KelvinWakeCPU {
  public readonly config: KelvinWakeConfig;
  public readonly N: number;
  public readonly dx: number;

  // Spectral state: interleaved complex [re, im] of size 2 * N * N
  public etaHat: Float32Array;
  public phiHat: Float32Array;

  // Physical-space source accumulation for 3 depth bands (each N * N)
  public sourceBands: [Float32Array, Float32Array, Float32Array];

  // Physical-space wave elevation at:
  //   surface (d=0, for rendering) and each of the 3 depth bands (for exact transpose pressure gather)
  public etaSurface: Float32Array;
  public etaBands: [Float32Array, Float32Array, Float32Array];

  // Scratch complex grids for FFTs
  private tmpC0: Float32Array;
  private tmpC1: Float32Array;

  // Precomputed spectral constants (k, omega, att0..2, conjugate index) & dt-cached dispersion tables
  private kArr: Float32Array;
  private omegaArr: Float32Array;
  private kOverWArr: Float32Array;
  private gOverWArr: Float32Array;
  private att0Arr: Float32Array;
  private att1Arr: Float32Array;
  private att2Arr: Float32Array;
  private negIdxArr: Int32Array;
  private cachedDt = -1;
  private cosWdt: Float32Array;
  private sinWdt: Float32Array;
  private dampArr: Float32Array;
  private sEtaArr: Float32Array;
  private sPhiArr: Float32Array;

  // Reusable per-vertex transform cache for scatterHullSources / gatherWakeForces
  private wVerts = new Float64Array(0);
  private wEta = new Float64Array(0);

  constructor(config: KelvinWakeConfig) {
    this.config = config;
    this.N = config.gridSize;
    this.dx = config.domainSize / this.N;
    const N = this.N;
    const cells = N * N;

    this.etaHat = new Float32Array(cells * 2);
    this.phiHat = new Float32Array(cells * 2);
    this.sourceBands = [new Float32Array(cells), new Float32Array(cells), new Float32Array(cells)];
    this.etaSurface = new Float32Array(cells);
    this.etaBands = [new Float32Array(cells), new Float32Array(cells), new Float32Array(cells)];
    this.tmpC0 = new Float32Array(cells * 2);
    this.tmpC1 = new Float32Array(cells * 2);

    this.kArr = new Float32Array(cells);
    this.omegaArr = new Float32Array(cells);
    this.kOverWArr = new Float32Array(cells);
    this.gOverWArr = new Float32Array(cells);
    this.att0Arr = new Float32Array(cells);
    this.att1Arr = new Float32Array(cells);
    this.att2Arr = new Float32Array(cells);
    this.negIdxArr = new Int32Array(cells);
    this.cosWdt = new Float32Array(cells);
    this.sinWdt = new Float32Array(cells);
    this.dampArr = new Float32Array(cells);
    this.sEtaArr = new Float32Array(cells);
    this.sPhiArr = new Float32Array(cells);

    const dk = (2 * Math.PI) / config.domainSize;
    const kNyq = Math.PI / this.dx;
    const kCut = kNyq * config.kCutoffFrac;
    const [d0, d1, d2] = config.depthBands;
    const halfN = N >> 1;

    for (let kyIdx = 0; kyIdx < N; kyIdx++) {
      const ky = (kyIdx <= halfN ? kyIdx : kyIdx - N) * dk;
      const negKyIdx = (N - kyIdx) & (N - 1);
      for (let kxIdx = 0; kxIdx < N; kxIdx++) {
        const kx = (kxIdx <= halfN ? kxIdx : kxIdx - N) * dk;
        const negKxIdx = (N - kxIdx) & (N - 1);
        const idx = kyIdx * N + kxIdx;
        this.negIdxArr[idx] = negKyIdx * N + negKxIdx;

        const k = Math.sqrt(kx * kx + ky * ky);
        const w = Math.sqrt(GRAVITY * k);
        this.kArr[idx] = k;
        this.omegaArr[idx] = w;
        if (w > 1e-12) {
          this.kOverWArr[idx] = k / w;
          this.gOverWArr[idx] = GRAVITY / w;
        }

        let filter = 1.0;
        if (k > kCut) {
          const t = Math.min(1, (k - kCut) / Math.max(1e-5, kNyq - kCut));
          filter = 0.5 * (1 + Math.cos(Math.PI * t));
        }
        this.att0Arr[idx] = Math.exp(-k * d0) * filter;
        this.att1Arr[idx] = Math.exp(-k * d1) * filter;
        this.att2Arr[idx] = Math.exp(-k * d2) * filter;
      }
    }
  }

  public reset(): void {
    this.etaHat.fill(0);
    this.phiHat.fill(0);
    this.etaSurface.fill(0);
    for (let b = 0; b < 3; b++) {
      this.sourceBands[b].fill(0);
      this.etaBands[b].fill(0);
    }
  }

  private transformVerticesOnce(
    mesh: HullMesh,
    state: RigidBodyState,
    massProps: MassProperties,
    sea: SeaStateConfig,
    time: number,
  ): void {
    const hullOrigin = getHullOriginWorld(state, massProps);
    const vertCount = mesh.positions.length / 3;
    if (this.wVerts.length < vertCount * 3) {
      this.wVerts = new Float64Array(vertCount * 3);
      this.wEta = new Float64Array(vertCount);
    }
    const qx = state.quat.x, qy = state.quat.y, qz = state.quat.z, qw = state.quat.w;
    const r00 = 1 - 2 * (qy * qy + qz * qz), r01 = 2 * (qx * qy - qz * qw), r02 = 2 * (qx * qz + qy * qw);
    const r10 = 2 * (qx * qy + qz * qw), r11 = 1 - 2 * (qx * qx + qz * qz), r12 = 2 * (qy * qz - qx * qw);
    const r20 = 2 * (qx * qz - qy * qw), r21 = 2 * (qy * qz + qx * qw), r22 = 1 - 2 * (qx * qx + qy * qy);
    const ox = hullOrigin.x, oy = hullOrigin.y, oz = hullOrigin.z;
    const pos = mesh.positions;
    const wv = this.wVerts;
    const we = this.wEta;
    for (let i = 0; i < vertCount; i++) {
      const o = i * 3;
      const lx = pos[o], ly = pos[o + 1], lz = pos[o + 2];
      const wx = ox + r00 * lx + r01 * ly + r02 * lz;
      const wy = oy + r10 * lx + r11 * ly + r12 * lz;
      const wz = oz + r20 * lx + r21 * ly + r22 * lz;
      wv[o] = wx;
      wv[o + 1] = wy;
      wv[o + 2] = wz;
      we[i] = evalWaterHeight(wx, wy, time, sea);
    }
  }

  /**
   * Bilinearly splat a scalar flux value into a toroidal N x N grid at world (wx, wy).
   * Divides by cell area dx^2 so grid stores vertical velocity flux (m/s).
   */
  private splatFlux(grid: Float32Array, wx: number, wy: number, fluxM3s: number): void {
    const N = this.N;
    const mask = N - 1;
    const invDx = 1 / this.dx;
    const density = fluxM3s * invDx * invDx;
    let gx = (wx * invDx) % N;
    let gy = (wy * invDx) % N;
    if (gx < 0) gx += N;
    if (gy < 0) gy += N;

    const ix0 = gx | 0;
    const iy0 = gy | 0;
    const ix1 = (ix0 + 1) & mask;
    const iy1 = (iy0 + 1) & mask;
    const fx = gx - ix0;
    const fy = gy - iy0;
    const omx = 1 - fx;
    const omy = 1 - fy;

    const row0 = iy0 * N;
    const row1 = iy1 * N;
    grid[row0 + ix0] += density * omx * omy;
    grid[row0 + ix1] += density * fx * omy;
    grid[row1 + ix0] += density * omx * fy;
    grid[row1 + ix1] += density * fx * fy;
  }

  /**
   * Bilinearly sample a toroidal N x N grid at world (wx, wy).
   */
  public sampleGrid(grid: Float32Array, wx: number, wy: number): number {
    const N = this.N;
    const mask = N - 1;
    const invDx = 1 / this.dx;
    let gx = (wx * invDx) % N;
    let gy = (wy * invDx) % N;
    if (gx < 0) gx += N;
    if (gy < 0) gy += N;

    const ix0 = gx | 0;
    const iy0 = gy | 0;
    const ix1 = (ix0 + 1) & mask;
    const iy1 = (iy0 + 1) & mask;
    const fx = gx - ix0;
    const fy = gy - iy0;

    const row0 = iy0 * N;
    const row1 = iy1 * N;
    const v00 = grid[row0 + ix0];
    const v10 = grid[row0 + ix1];
    const v01 = grid[row1 + ix0];
    const v11 = grid[row1 + ix1];
    return (v00 * (1 - fx) + v10 * fx) * (1 - fy) + (v01 * (1 - fx) + v11 * fx) * fy;
  }

  /**
   * Sample depth-attenuated wake elevation eta_att(wx, wy, depth) matching the 3-band transpose.
   */
  public sampleWakeAtDepth(wx: number, wy: number, depth: number): number {
    const [d0, d1, d2] = this.config.depthBands;
    let w0 = 0, w1 = 0, w2 = 0;
    if (depth <= d0) {
      w0 = 1;
    } else if (depth < d1) {
      const t = (depth - d0) / Math.max(1e-5, d1 - d0);
      w0 = 1 - t;
      w1 = t;
    } else if (depth < d2) {
      const t = (depth - d1) / Math.max(1e-5, d2 - d1);
      w1 = 1 - t;
      w2 = t;
    } else {
      w2 = Math.exp(-(depth - d2) / Math.max(0.5, d2));
    }
    let val = 0;
    if (w0 > 1e-6) val += w0 * this.sampleGrid(this.etaBands[0], wx, wy);
    if (w1 > 1e-6) val += w1 * this.sampleGrid(this.etaBands[1], wx, wy);
    if (w2 > 1e-6) val += w2 * this.sampleGrid(this.etaBands[2], wx, wy);
    return val;
  }

  /**
   * Scatter submerged hull triangle normal volume fluxes into the 3 depth-banded source grids.
   * For every submerged (or clipped) triangle: Q = (v_rel . n) * Area.
   */
  public scatterHullSources(
    mesh: HullMesh,
    state: RigidBodyState,
    massProps: MassProperties,
    sea: SeaStateConfig,
    time: number,
  ): void {
    this.sourceBands[0].fill(0);
    this.sourceBands[1].fill(0);
    this.sourceBands[2].fill(0);

    this.transformVerticesOnce(mesh, state, massProps, sea, time);
    const { indices, triangleCount } = mesh;
    const [d0, d1, d2] = this.config.depthBands;
    const wv = this.wVerts;
    const we = this.wEta;
    const sb0 = this.sourceBands[0];
    const sb1 = this.sourceBands[1];
    const sb2 = this.sourceBands[2];
    const cgx = state.posCG.x, cgy = state.posCG.y, cgz = state.posCG.z;
    const vcx = state.velCG.x, vcy = state.velCG.y, vcz = state.velCG.z;
    const omx = state.omega.x, omy = state.omega.y, omz = state.omega.z;

    for (let t = 0; t < triangleCount; t++) {
      const i0 = indices[t * 3];
      const i1 = indices[t * 3 + 1];
      const i2 = indices[t * 3 + 2];

      const e0 = we[i0], e1 = we[i1], e2 = we[i2];
      const o0 = i0 * 3, o1 = i1 * 3, o2 = i2 * 3;
      const w0x = wv[o0], w0y = wv[o0 + 1], w0z = wv[o0 + 2];
      const w1x = wv[o1], w1y = wv[o1 + 1], w1z = wv[o1 + 2];
      const w2x = wv[o2], w2y = wv[o2 + 1], w2z = wv[o2 + 2];

      const h0 = e0 - w0z;
      const h1 = e1 - w1z;
      const h2 = e2 - w2z;
      if (h0 <= 0 && h1 <= 0 && h2 <= 0) continue;

      const subFrac =
        h0 > 0 && h1 > 0 && h2 > 0
          ? 1.0
          : Math.max(
              0,
              Math.min(
                1,
                (Math.max(0, h0) + Math.max(0, h1) + Math.max(0, h2)) /
                  (Math.abs(h0) + Math.abs(h1) + Math.abs(h2) + 1e-9),
              ),
            );

      const abx = w1x - w0x, aby = w1y - w0y, abz = w1z - w0z;
      const acx = w2x - w0x, acy = w2y - w0y, acz = w2z - w0z;
      const crx = aby * acz - abz * acy;
      const cry = abz * acx - abx * acz;
      const crz = abx * acy - aby * acx;
      const area2 = Math.sqrt(crx * crx + cry * cry + crz * crz);
      if (area2 < 1e-10) continue;
      const wetArea = 0.5 * area2 * subFrac;
      const invA2 = 1.0 / area2;
      const nx = crx * invA2, ny = cry * invA2, nz = crz * invA2;

      const cx = (w0x + w1x + w2x) / 3;
      const cy = (w0y + w1y + w2y) / 3;
      const cz = (w0z + w1z + w2z) / 3;
      const depth = Math.max(0, (e0 + e1 + e2) / 3 - cz);

      const rx = cx - cgx, ry = cy - cgy, rz = cz - cgz;
      const vWater = evalWaterVelocity(cx, cy, time, sea);
      const vx = vcx + (omy * rz - omz * ry) - vWater.x;
      const vy = vcy + (omz * rx - omx * rz) - vWater.y;
      const vz = vcz + (omx * ry - omy * rx) - vWater.z;

      const flux = (vx * nx + vy * ny + vz * nz) * wetArea;
      let bw0 = 0, bw1 = 0, bw2 = 0;
      if (depth <= d0) {
        bw0 = 1;
      } else if (depth < d1) {
        const f = (depth - d0) / Math.max(1e-5, d1 - d0);
        bw0 = 1 - f;
        bw1 = f;
      } else if (depth < d2) {
        const f = (depth - d1) / Math.max(1e-5, d2 - d1);
        bw1 = 1 - f;
        bw2 = f;
      } else {
        bw2 = Math.exp(-(depth - d2) / Math.max(0.5, d2));
      }

      if (bw0 > 1e-6) this.splatFlux(sb0, cx, cy, flux * bw0);
      if (bw1 > 1e-6) this.splatFlux(sb1, cx, cy, flux * bw1);
      if (bw2 > 1e-6) this.splatFlux(sb2, cx, cy, flux * bw2);
    }
  }

  /**
   * Advance the spectral deep-water wave field by dt using exact dispersion + ship-centered sponge layer.
   */
  public stepSpectral(dt: number, shipWorldX: number, shipWorldY: number): void {
    const N = this.N;
    const cells = N * N;
    const L = this.config.domainSize;

    // Refresh dt-dependent trigonometric/exponential dispersion tables only when dt changes
    if (Math.abs(dt - this.cachedDt) > 1e-9) {
      this.cachedDt = dt;
      const visc = this.config.viscosity;
      const kArr = this.kArr;
      const omegaArr = this.omegaArr;
      for (let i = 1; i < cells; i++) {
        const k = kArr[i];
        const w = omegaArr[i];
        const c = Math.cos(w * dt);
        const s = Math.sin(w * dt);
        this.cosWdt[i] = c;
        this.sinWdt[i] = s;
        this.dampArr[i] = Math.exp(-2 * visc * k * k * dt);
        this.sEtaArr[i] = s / w;
        this.sPhiArr[i] = (GRAVITY * (1 - c)) / (w * w);
      }
    }

    // 1. Forward 2D FFT of the 3 real source bands (pack bands 0 & 1 into tmpC0, band 2 into tmpC1)
    const sb0 = this.sourceBands[0], sb1 = this.sourceBands[1], sb2 = this.sourceBands[2];
    const tmpC0 = this.tmpC0, tmpC1 = this.tmpC1;
    for (let i = 0; i < cells; i++) {
      const o = i * 2;
      tmpC0[o] = sb0[i];
      tmpC0[o + 1] = sb1[i];
      tmpC1[o] = sb2[i];
      tmpC1[o + 1] = 0;
    }
    fft2d(tmpC0, N, false);
    fft2d(tmpC1, N, false);

    // 2. Spectral deep-water dispersion step + depth-attenuated source injection
    const etaHat = this.etaHat;
    const phiHat = this.phiHat;
    const negIdxArr = this.negIdxArr;
    const att0Arr = this.att0Arr, att1Arr = this.att1Arr, att2Arr = this.att2Arr;
    const cosWdt = this.cosWdt, sinWdt = this.sinWdt, dampArr = this.dampArr;
    const kOverWArr = this.kOverWArr, gOverWArr = this.gOverWArr;
    const sEtaArr = this.sEtaArr, sPhiArr = this.sPhiArr;

    // Zero DC mode so mean water level stays exact at 0
    etaHat[0] = 0;
    etaHat[1] = 0;
    phiHat[0] = 0;
    phiHat[1] = 0;

    for (let idx = 1; idx < cells; idx++) {
      const o = idx * 2;
      const no = negIdxArr[idx] * 2;

      const zr = tmpC0[o];
      const zi = tmpC0[o + 1];
      const znr = tmpC0[no];
      const zni = tmpC0[no + 1];

      const att0 = att0Arr[idx];
      const att1 = att1Arr[idx];
      const att2 = att2Arr[idx];

      const sr = 0.5 * (zr + znr) * att0 + 0.5 * (zi + zni) * att1 + tmpC1[o] * att2;
      const si = 0.5 * (zi - zni) * att0 + 0.5 * (znr - zr) * att1 + tmpC1[o + 1] * att2;

      const c = cosWdt[idx];
      const s = sinWdt[idx];
      const damp = dampArr[idx];
      const kOverW = kOverWArr[idx];
      const gOverW = gOverWArr[idx];
      const sEtaCoeff = sEtaArr[idx];
      const sPhiCoeff = sPhiArr[idx];

      const e0r = etaHat[o];
      const e0i = etaHat[o + 1];
      const p0r = phiHat[o];
      const p0i = phiHat[o + 1];

      etaHat[o] = (e0r * c + kOverW * p0r * s + sr * sEtaCoeff) * damp;
      etaHat[o + 1] = (e0i * c + kOverW * p0i * s + si * sEtaCoeff) * damp;
      phiHat[o] = (p0r * c - gOverW * e0r * s - sr * sPhiCoeff) * damp;
      phiHat[o + 1] = (p0i * c - gOverW * e0i * s - si * sPhiCoeff) * damp;
    }

    // 3. Apply ship-centered outer absorbing sponge layer in physical space to (eta, phi)
    for (let i = 0; i < cells; i++) {
      const o = i * 2;
      tmpC0[o] = etaHat[o] - phiHat[o + 1];
      tmpC0[o + 1] = etaHat[o + 1] + phiHat[o];
    }
    fft2d(tmpC0, N, true);

    const halfL = L * 0.5;
    const rStart = halfL * this.config.spongeStartFrac;
    const invSpan = 1 / Math.max(1e-5, halfL - rStart);
    const spongeStr = this.config.spongeStrength;
    const etaSurface = this.etaSurface;

    for (let iy = 0; iy < N; iy++) {
      let dy = (iy * this.dx - shipWorldY) % L;
      if (dy > halfL) dy -= L;
      if (dy < -halfL) dy += L;
      const ady = Math.abs(dy);
      const rowOff = iy * N;

      for (let ix = 0; ix < N; ix++) {
        let dxRel = (ix * this.dx - shipWorldX) % L;
        if (dxRel > halfL) dxRel -= L;
        if (dxRel < -halfL) dxRel += L;
        const adx = Math.abs(dxRel);

        const dist = adx > ady ? adx : ady;
        const idx = rowOff + ix;
        const o = idx * 2;
        const rawEta = tmpC0[o];
        const rawPhi = tmpC0[o + 1];
        let etaVal = Number.isFinite(rawEta) ? Math.max(-8.0, Math.min(8.0, rawEta)) : 0;
        let phiVal = Number.isFinite(rawPhi) ? Math.max(-40.0, Math.min(40.0, rawPhi)) : 0;

        if (dist > rStart) {
          const u = Math.min(1, (dist - rStart) * invSpan);
          const decay = Math.exp(-spongeStr * u * u * dt);
          etaVal *= decay;
          phiVal *= decay;
        }
        tmpC0[o] = etaVal;
        tmpC0[o + 1] = phiVal;
        etaSurface[idx] = etaVal;
      }
    }

    // Forward FFT back to spectral (etaHat, phiHat) after sponge damping
    fft2d(tmpC0, N, false);
    for (let idx = 0; idx < cells; idx++) {
      const o = idx * 2;
      const no = negIdxArr[idx] * 2;
      const zr = tmpC0[o];
      const zi = tmpC0[o + 1];
      const znr = tmpC0[no];
      const zni = tmpC0[no + 1];

      etaHat[o] = 0.5 * (zr + znr);
      etaHat[o + 1] = 0.5 * (zi - zni);
      phiHat[o] = 0.5 * (zi + zni);
      phiHat[o + 1] = 0.5 * (znr - zr);
    }

    // 4. Reconstruct physical depth-attenuated etaBands[0..2] via inverse FFT
    for (let idx = 0; idx < cells; idx++) {
      const o = idx * 2;
      const er = etaHat[o];
      const ei = etaHat[o + 1];
      const a0 = att0Arr[idx];
      const a1 = att1Arr[idx];
      const a2 = att2Arr[idx];

      tmpC0[o] = a0 * er - a1 * ei;
      tmpC0[o + 1] = a0 * ei + a1 * er;
      tmpC1[o] = a2 * er;
      tmpC1[o + 1] = a2 * ei;
    }

    fft2d(tmpC0, N, true);
    fft2d(tmpC1, N, true);

    const eb0 = this.etaBands[0], eb1 = this.etaBands[1], eb2 = this.etaBands[2];
    for (let i = 0; i < cells; i++) {
      const o = i * 2;
      eb0[i] = tmpC0[o];
      eb1[i] = tmpC0[o + 1];
      eb2[i] = tmpC1[o];
    }
  }

  /**
   * Gather exact depth-attenuated Kelvin-wake pressure forces onto every submerged hull triangle:
   *   F_w = -rho * g * eta_att(x, y, depth) * Area_wet * n_hat
   * Exact transpose of scatterHullSources -> exact energy conservation (P_drag = dE_wave/dt).
   */
  public gatherWakeForces(
    mesh: HullMesh,
    state: RigidBodyState,
    massProps: MassProperties,
    sea: SeaStateConfig,
    time: number,
  ): WakeFeedbackResult {
    this.transformVerticesOnce(mesh, state, massProps, sea, time);
    const rhoG = SEAWATER_DENSITY * GRAVITY;
    const { indices, triangleCount } = mesh;
    const wv = this.wVerts;
    const we = this.wEta;
    const cgx = state.posCG.x, cgy = state.posCG.y, cgz = state.posCG.z;

    let fx = 0, fy = 0, fz = 0;
    let tx = 0, ty = 0, tz = 0;

    for (let t = 0; t < triangleCount; t++) {
      const i0 = indices[t * 3];
      const i1 = indices[t * 3 + 1];
      const i2 = indices[t * 3 + 2];

      const e0 = we[i0], e1 = we[i1], e2 = we[i2];
      const o0 = i0 * 3, o1 = i1 * 3, o2 = i2 * 3;
      const w0x = wv[o0], w0y = wv[o0 + 1], w0z = wv[o0 + 2];
      const w1x = wv[o1], w1y = wv[o1 + 1], w1z = wv[o1 + 2];
      const w2x = wv[o2], w2y = wv[o2 + 1], w2z = wv[o2 + 2];

      const h0 = e0 - w0z;
      const h1 = e1 - w1z;
      const h2 = e2 - w2z;
      if (h0 <= 0 && h1 <= 0 && h2 <= 0) continue;

      const subFrac =
        h0 > 0 && h1 > 0 && h2 > 0
          ? 1.0
          : Math.max(
              0,
              Math.min(
                1,
                (Math.max(0, h0) + Math.max(0, h1) + Math.max(0, h2)) /
                  (Math.abs(h0) + Math.abs(h1) + Math.abs(h2) + 1e-9),
              ),
            );

      const abx = w1x - w0x, aby = w1y - w0y, abz = w1z - w0z;
      const acx = w2x - w0x, acy = w2y - w0y, acz = w2z - w0z;
      const crx = aby * acz - abz * acy;
      const cry = abz * acx - abx * acz;
      const crz = abx * acy - aby * acx;
      const area2 = Math.sqrt(crx * crx + cry * cry + crz * crz);
      if (area2 < 1e-10) continue;
      const wetArea = 0.5 * area2 * subFrac;
      const invA2 = 1.0 / area2;
      const nx = crx * invA2, ny = cry * invA2, nz = crz * invA2;

      const cx = (w0x + w1x + w2x) / 3;
      const cy = (w0y + w1y + w2y) / 3;
      const cz = (w0z + w1z + w2z) / 3;
      const depth = Math.max(0, (e0 + e1 + e2) / 3 - cz);

      const etaAtt = this.sampleWakeAtDepth(cx, cy, depth);
      const fMag = -rhoG * etaAtt * wetArea;
      const dfx = fMag * nx;
      const dfy = fMag * ny;
      const dfz = fMag * nz;

      const rx = cx - cgx;
      const ry = cy - cgy;
      const rz = cz - cgz;

      fx += dfx;
      fy += dfy;
      fz += dfz;
      tx += ry * dfz - rz * dfy;
      ty += rz * dfx - rx * dfz;
      tz += rx * dfy - ry * dfx;
    }

    let maxWakeHeight = 0;
    for (let i = 0; i < this.etaSurface.length; i++) {
      const a = Math.abs(this.etaSurface[i]);
      if (a > maxWakeHeight) maxWakeHeight = a;
    }

    return {
      waveForceWorld: vec3(fx, fy, fz),
      waveTorqueWorld: vec3(tx, ty, tz),
      maxWakeHeight,
    };
  }
}
