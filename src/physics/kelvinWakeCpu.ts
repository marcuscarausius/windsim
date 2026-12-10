import { HullMesh } from '../geometry/mesh';
import { fft2d } from '../math/fft2d';
import { quatRotateVec3 } from '../math/quat';
import { Vec3, v3Add, v3Cross, v3Len, v3Sub, vec3 } from '../math/vec3';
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

  constructor(config: KelvinWakeConfig) {
    this.config = config;
    this.N = config.gridSize;
    this.dx = config.domainSize / this.N;
    const cells = this.N * this.N;

    this.etaHat = new Float32Array(cells * 2);
    this.phiHat = new Float32Array(cells * 2);
    this.sourceBands = [new Float32Array(cells), new Float32Array(cells), new Float32Array(cells)];
    this.etaSurface = new Float32Array(cells);
    this.etaBands = [new Float32Array(cells), new Float32Array(cells), new Float32Array(cells)];
    this.tmpC0 = new Float32Array(cells * 2);
    this.tmpC1 = new Float32Array(cells * 2);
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

  /**
   * Bilinearly splat a scalar flux value into a toroidal N x N grid at world (wx, wy).
   * Divides by cell area dx^2 so grid stores vertical velocity flux (m/s).
   */
  private splatFlux(grid: Float32Array, wx: number, wy: number, fluxM3s: number): void {
    const N = this.N;
    const invDx = 1 / this.dx;
    const density = fluxM3s * invDx * invDx;
    let gx = (wx * invDx) % N;
    let gy = (wy * invDx) % N;
    if (gx < 0) gx += N;
    if (gy < 0) gy += N;

    const ix0 = Math.floor(gx) & (N - 1);
    const iy0 = Math.floor(gy) & (N - 1);
    const ix1 = (ix0 + 1) & (N - 1);
    const iy1 = (iy0 + 1) & (N - 1);
    const fx = gx - Math.floor(gx);
    const fy = gy - Math.floor(gy);

    grid[iy0 * N + ix0] += density * (1 - fx) * (1 - fy);
    grid[iy0 * N + ix1] += density * fx * (1 - fy);
    grid[iy1 * N + ix0] += density * (1 - fx) * fy;
    grid[iy1 * N + ix1] += density * fx * fy;
  }

  /**
   * Bilinearly sample a toroidal N x N grid at world (wx, wy).
   */
  public sampleGrid(grid: Float32Array, wx: number, wy: number): number {
    const N = this.N;
    const invDx = 1 / this.dx;
    let gx = (wx * invDx) % N;
    let gy = (wy * invDx) % N;
    if (gx < 0) gx += N;
    if (gy < 0) gy += N;

    const ix0 = Math.floor(gx) & (N - 1);
    const iy0 = Math.floor(gy) & (N - 1);
    const ix1 = (ix0 + 1) & (N - 1);
    const iy1 = (iy0 + 1) & (N - 1);
    const fx = gx - Math.floor(gx);
    const fy = gy - Math.floor(gy);

    const v00 = grid[iy0 * N + ix0];
    const v10 = grid[iy0 * N + ix1];
    const v01 = grid[iy1 * N + ix0];
    const v11 = grid[iy1 * N + ix1];
    return (v00 * (1 - fx) + v10 * fx) * (1 - fy) + (v01 * (1 - fx) + v11 * fx) * fy;
  }

  /**
   * Sample depth-attenuated wake elevation eta_att(wx, wy, depth) matching the 3-band transpose.
   */
  public sampleWakeAtDepth(wx: number, wy: number, depth: number): number {
    const [w0, w1, w2] = computeDepthWeights(depth, this.config.depthBands);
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

    const hullOrigin = getHullOriginWorld(state, massProps);
    const { positions, indices, triangleCount } = mesh;
    const bands = this.config.depthBands;

    for (let t = 0; t < triangleCount; t++) {
      const i0 = indices[t * 3];
      const i1 = indices[t * 3 + 1];
      const i2 = indices[t * 3 + 2];

      const w0 = v3Add(
        hullOrigin,
        quatRotateVec3(state.quat, vec3(positions[i0 * 3], positions[i0 * 3 + 1], positions[i0 * 3 + 2])),
      );
      const w1 = v3Add(
        hullOrigin,
        quatRotateVec3(state.quat, vec3(positions[i1 * 3], positions[i1 * 3 + 1], positions[i1 * 3 + 2])),
      );
      const w2 = v3Add(
        hullOrigin,
        quatRotateVec3(state.quat, vec3(positions[i2 * 3], positions[i2 * 3 + 1], positions[i2 * 3 + 2])),
      );

      const e0 = evalWaterHeight(w0.x, w0.y, time, sea);
      const e1 = evalWaterHeight(w1.x, w1.y, time, sea);
      const e2 = evalWaterHeight(w2.x, w2.y, time, sea);

      const h0 = e0 - w0.z;
      const h1 = e1 - w1.z;
      const h2 = e2 - w2.z;
      if (h0 <= 0 && h1 <= 0 && h2 <= 0) continue;

      // Exact submerged fraction & centroid (reuse clipped triangle logic concisely)
      const subFrac =
        h0 > 0 && h1 > 0 && h2 > 0
          ? 1.0
          : Math.max(0, Math.min(1, (Math.max(0, h0) + Math.max(0, h1) + Math.max(0, h2)) /
              (Math.abs(h0) + Math.abs(h1) + Math.abs(h2) + 1e-9)));

      const cross = v3Cross(v3Sub(w1, w0), v3Sub(w2, w0));
      const area2 = v3Len(cross);
      if (area2 < 1e-10) continue;
      const wetArea = 0.5 * area2 * subFrac;
      const nx = cross.x / area2;
      const ny = cross.y / area2;
      const nz = cross.z / area2;

      const cx = (w0.x + w1.x + w2.x) / 3;
      const cy = (w0.y + w1.y + w2.y) / 3;
      const cz = (w0.z + w1.z + w2.z) / 3;
      const etaC = (e0 + e1 + e2) / 3;
      const depth = Math.max(0, etaC - cz);

      const r = v3Sub(vec3(cx, cy, cz), state.posCG);
      const vWater = evalWaterVelocity(cx, cy, time, sea);
      const vx = state.velCG.x + (state.omega.y * r.z - state.omega.z * r.y) - vWater.x;
      const vy = state.velCG.y + (state.omega.z * r.x - state.omega.x * r.z) - vWater.y;
      const vz = state.velCG.z + (state.omega.x * r.y - state.omega.y * r.x) - vWater.z;

      const vn = vx * nx + vy * ny + vz * nz;
      const flux = vn * wetArea;
      const [bw0, bw1, bw2] = computeDepthWeights(depth, bands);

      if (bw0 > 1e-6) this.splatFlux(this.sourceBands[0], cx, cy, flux * bw0);
      if (bw1 > 1e-6) this.splatFlux(this.sourceBands[1], cx, cy, flux * bw1);
      if (bw2 > 1e-6) this.splatFlux(this.sourceBands[2], cx, cy, flux * bw2);
    }
  }

  /**
   * Advance the spectral deep-water wave field by dt using exact dispersion + ship-centered sponge layer.
   */
  public stepSpectral(dt: number, shipWorldX: number, shipWorldY: number): void {
    const N = this.N;
    const cells = N * N;
    const L = this.config.domainSize;
    const dk = (2 * Math.PI) / L;
    const kNyq = Math.PI / this.dx;
    const kCut = kNyq * this.config.kCutoffFrac;
    const [d0, d1, d2] = this.config.depthBands;

    // 1. Forward 2D FFT of the 3 real source bands (pack bands 0 & 1 into tmpC0, band 2 into tmpC1)
    for (let i = 0; i < cells; i++) {
      this.tmpC0[i * 2] = this.sourceBands[0][i];
      this.tmpC0[i * 2 + 1] = this.sourceBands[1][i];
      this.tmpC1[i * 2] = this.sourceBands[2][i];
      this.tmpC1[i * 2 + 1] = 0;
    }
    fft2d(this.tmpC0, N, false);
    fft2d(this.tmpC1, N, false);

    // 2. Spectral deep-water dispersion step + depth-attenuated source injection:
    //    Unpack real FFTs from packed complex spectrum Z = A + iB:
    //      A_hat[k] = 0.5 * (Z[k] + conj(Z[-k]))
    //      B_hat[k] = -0.5i * (Z[k] - conj(Z[-k]))
    const halfN = N >> 1;
    const visc = this.config.viscosity;

    for (let kyIdx = 0; kyIdx < N; kyIdx++) {
      const kyInt = kyIdx <= halfN ? kyIdx : kyIdx - N;
      const ky = kyInt * dk;
      const negKyIdx = (N - kyIdx) & (N - 1);

      for (let kxIdx = 0; kxIdx < N; kxIdx++) {
        const kxInt = kxIdx <= halfN ? kxIdx : kxIdx - N;
        const kx = kxInt * dk;
        const negKxIdx = (N - kxIdx) & (N - 1);

        const idx = kyIdx * N + kxIdx;
        const negIdx = negKyIdx * N + negKxIdx;

        // Zero DC mode so mean water level stays exact at 0
        if (kxIdx === 0 && kyIdx === 0) {
          this.etaHat[0] = 0;
          this.etaHat[1] = 0;
          this.phiHat[0] = 0;
          this.phiHat[1] = 0;
          continue;
        }

        const k = Math.hypot(kx, ky);
        const omega = Math.sqrt(GRAVITY * k);

        // Unpack S0_hat and S1_hat from tmpC0
        const zr = this.tmpC0[idx * 2];
        const zi = this.tmpC0[idx * 2 + 1];
        const znr = this.tmpC0[negIdx * 2];
        const zni = this.tmpC0[negIdx * 2 + 1];

        const s0r = 0.5 * (zr + znr);
        const s0i = 0.5 * (zi - zni);
        const s1r = 0.5 * (zi + zni);
        const s1i = 0.5 * (znr - zr);
        const s2r = this.tmpC1[idx * 2];
        const s2i = this.tmpC1[idx * 2 + 1];

        // Smooth spectral low-pass rolloff near Nyquist to eliminate grid-scale ringing
        let filter = 1.0;
        if (k > kCut) {
          const t = Math.min(1, (k - kCut) / Math.max(1e-5, kNyq - kCut));
          filter = 0.5 * (1 + Math.cos(Math.PI * t));
        }

        const att0 = Math.exp(-k * d0) * filter;
        const att1 = Math.exp(-k * d1) * filter;
        const att2 = Math.exp(-k * d2) * filter;

        const sr = s0r * att0 + s1r * att1 + s2r * att2;
        const si = s0i * att0 + s1i * att1 + s2i * att2;

        // Exact analytical integration of:
        //   d(eta)/dt = k*phi + S,  d(phi)/dt = -g*eta  (constant S over [0, dt])
        // Solution:
        //   eta(dt) = eta0*cos(w*dt) + (k/w)*phi0*sin(w*dt) + S*(sin(w*dt)/w)
        //   phi(dt) = phi0*cos(w*dt) - (g/w)*eta0*sin(w*dt) - S*(g*(1 - cos(w*dt))/(w^2))
        const c = Math.cos(omega * dt);
        const s = Math.sin(omega * dt);
        const damp = Math.exp(-2 * visc * k * k * dt);

        const e0r = this.etaHat[idx * 2];
        const e0i = this.etaHat[idx * 2 + 1];
        const p0r = this.phiHat[idx * 2];
        const p0i = this.phiHat[idx * 2 + 1];

        const kOverW = k / omega;
        const gOverW = GRAVITY / omega;
        const sEtaCoeff = s / omega;
        const sPhiCoeff = (GRAVITY * (1 - c)) / (omega * omega);

        const e1r = (e0r * c + kOverW * p0r * s + sr * sEtaCoeff) * damp;
        const e1i = (e0i * c + kOverW * p0i * s + si * sEtaCoeff) * damp;
        const p1r = (p0r * c - gOverW * e0r * s - sr * sPhiCoeff) * damp;
        const p1i = (p0i * c - gOverW * e0i * s - si * sPhiCoeff) * damp;

        this.etaHat[idx * 2] = e1r;
        this.etaHat[idx * 2 + 1] = e1i;
        this.phiHat[idx * 2] = p1r;
        this.phiHat[idx * 2 + 1] = p1i;
      }
    }

    // 3. Apply ship-centered outer absorbing sponge layer in physical space to (eta, phi)
    //    Pack eta (real) + i*phi (real) into tmpC0 -> 1 inverse FFT -> sponge -> 1 forward FFT!
    for (let i = 0; i < cells; i++) {
      // For real fields A, B: Z_hat[k] = A_hat[k] + i * B_hat[k]
      const er = this.etaHat[i * 2];
      const ei = this.etaHat[i * 2 + 1];
      const pr = this.phiHat[i * 2];
      const pi = this.phiHat[i * 2 + 1];
      this.tmpC0[i * 2] = er - pi;
      this.tmpC0[i * 2 + 1] = ei + pr;
    }
    fft2d(this.tmpC0, N, true);

    const halfL = L * 0.5;
    const rStart = halfL * this.config.spongeStartFrac;
    const invSpan = 1 / Math.max(1e-5, halfL - rStart);
    const spongeStr = this.config.spongeStrength;

    for (let iy = 0; iy < N; iy++) {
      const wy = iy * this.dx;
      let dy = (wy - shipWorldY) % L;
      if (dy > halfL) dy -= L;
      if (dy < -halfL) dy += L;
      const ady = Math.abs(dy);

      for (let ix = 0; ix < N; ix++) {
        const wx = ix * this.dx;
        let dxRel = (wx - shipWorldX) % L;
        if (dxRel > halfL) dxRel -= L;
        if (dxRel < -halfL) dxRel += L;
        const adx = Math.abs(dxRel);

        const dist = Math.max(adx, ady);
        const idx = iy * N + ix;
        const rawEta = this.tmpC0[idx * 2];
        const rawPhi = this.tmpC0[idx * 2 + 1];
        let etaVal = Number.isFinite(rawEta) ? Math.max(-8.0, Math.min(8.0, rawEta)) : 0;
        let phiVal = Number.isFinite(rawPhi) ? Math.max(-40.0, Math.min(40.0, rawPhi)) : 0;

        if (dist > rStart) {
          const u = Math.min(1, (dist - rStart) * invSpan);
          const gamma = spongeStr * u * u;
          const decay = Math.exp(-gamma * dt);
          etaVal *= decay;
          phiVal *= decay;
        }
        this.tmpC0[idx * 2] = etaVal;
        this.tmpC0[idx * 2 + 1] = phiVal;
        // Save physical free-surface Kelvin wake elevation (d = 0)
        this.etaSurface[idx] = etaVal;
      }
    }

    // Forward FFT back to spectral (etaHat, phiHat) after sponge damping
    fft2d(this.tmpC0, N, false);
    for (let kyIdx = 0; kyIdx < N; kyIdx++) {
      const negKyIdx = (N - kyIdx) & (N - 1);
      for (let kxIdx = 0; kxIdx < N; kxIdx++) {
        const negKxIdx = (N - kxIdx) & (N - 1);
        const idx = kyIdx * N + kxIdx;
        const negIdx = negKyIdx * N + negKxIdx;

        const zr = this.tmpC0[idx * 2];
        const zi = this.tmpC0[idx * 2 + 1];
        const znr = this.tmpC0[negIdx * 2];
        const zni = this.tmpC0[negIdx * 2 + 1];

        this.etaHat[idx * 2] = 0.5 * (zr + znr);
        this.etaHat[idx * 2 + 1] = 0.5 * (zi - zni);
        this.phiHat[idx * 2] = 0.5 * (zi + zni);
        this.phiHat[idx * 2 + 1] = 0.5 * (znr - zr);
      }
    }

    // 4. Reconstruct physical depth-attenuated etaBands[0..2] via inverse FFT
    //    Pack bands 0 & 1 into tmpC0, band 2 into tmpC1
    for (let kyIdx = 0; kyIdx < N; kyIdx++) {
      const kyInt = kyIdx <= halfN ? kyIdx : kyIdx - N;
      const ky = kyInt * dk;
      for (let kxIdx = 0; kxIdx < N; kxIdx++) {
        const kxInt = kxIdx <= halfN ? kxIdx : kxIdx - N;
        const kx = kxInt * dk;
        const idx = kyIdx * N + kxIdx;
        const k = Math.hypot(kx, ky);
        let filter = 1.0;
        if (k > kCut) {
          const t = Math.min(1, (k - kCut) / Math.max(1e-5, kNyq - kCut));
          filter = 0.5 * (1 + Math.cos(Math.PI * t));
        }
        const a0 = Math.exp(-k * d0) * filter;
        const a1 = Math.exp(-k * d1) * filter;
        const a2 = Math.exp(-k * d2) * filter;

        const er = this.etaHat[idx * 2];
        const ei = this.etaHat[idx * 2 + 1];

        // Z = a0*eta + i*(a1*eta) => (a0*er - a1*ei) + i*(a0*ei + a1*er)
        this.tmpC0[idx * 2] = a0 * er - a1 * ei;
        this.tmpC0[idx * 2 + 1] = a0 * ei + a1 * er;
        this.tmpC1[idx * 2] = a2 * er;
        this.tmpC1[idx * 2 + 1] = a2 * ei;
      }
    }

    fft2d(this.tmpC0, N, true);
    fft2d(this.tmpC1, N, true);

    for (let i = 0; i < cells; i++) {
      this.etaBands[0][i] = this.tmpC0[i * 2];
      this.etaBands[1][i] = this.tmpC0[i * 2 + 1];
      this.etaBands[2][i] = this.tmpC1[i * 2];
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
    const hullOrigin = getHullOriginWorld(state, massProps);
    const rhoG = SEAWATER_DENSITY * GRAVITY;
    const { positions, indices, triangleCount } = mesh;

    let fx = 0, fy = 0, fz = 0;
    let tx = 0, ty = 0, tz = 0;

    for (let t = 0; t < triangleCount; t++) {
      const i0 = indices[t * 3];
      const i1 = indices[t * 3 + 1];
      const i2 = indices[t * 3 + 2];

      const w0 = v3Add(
        hullOrigin,
        quatRotateVec3(state.quat, vec3(positions[i0 * 3], positions[i0 * 3 + 1], positions[i0 * 3 + 2])),
      );
      const w1 = v3Add(
        hullOrigin,
        quatRotateVec3(state.quat, vec3(positions[i1 * 3], positions[i1 * 3 + 1], positions[i1 * 3 + 2])),
      );
      const w2 = v3Add(
        hullOrigin,
        quatRotateVec3(state.quat, vec3(positions[i2 * 3], positions[i2 * 3 + 1], positions[i2 * 3 + 2])),
      );

      const e0 = evalWaterHeight(w0.x, w0.y, time, sea);
      const e1 = evalWaterHeight(w1.x, w1.y, time, sea);
      const e2 = evalWaterHeight(w2.x, w2.y, time, sea);

      const h0 = e0 - w0.z;
      const h1 = e1 - w1.z;
      const h2 = e2 - w2.z;
      if (h0 <= 0 && h1 <= 0 && h2 <= 0) continue;

      const subFrac =
        h0 > 0 && h1 > 0 && h2 > 0
          ? 1.0
          : Math.max(0, Math.min(1, (Math.max(0, h0) + Math.max(0, h1) + Math.max(0, h2)) /
              (Math.abs(h0) + Math.abs(h1) + Math.abs(h2) + 1e-9)));

      const cross = v3Cross(v3Sub(w1, w0), v3Sub(w2, w0));
      const area2 = v3Len(cross);
      if (area2 < 1e-10) continue;
      const wetArea = 0.5 * area2 * subFrac;
      const nx = cross.x / area2;
      const ny = cross.y / area2;
      const nz = cross.z / area2;

      const cx = (w0.x + w1.x + w2.x) / 3;
      const cy = (w0.y + w1.y + w2.y) / 3;
      const cz = (w0.z + w1.z + w2.z) / 3;
      const etaC = (e0 + e1 + e2) / 3;
      const depth = Math.max(0, etaC - cz);

      const etaAtt = this.sampleWakeAtDepth(cx, cy, depth);
      const fMag = -rhoG * etaAtt * wetArea;
      const dfx = fMag * nx;
      const dfy = fMag * ny;
      const dfz = fMag * nz;

      const rx = cx - state.posCG.x;
      const ry = cy - state.posCG.y;
      const rz = cz - state.posCG.z;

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
