/**
 * CPU Reference Solver for WindSim's 12-Level Hybrid Sigma-P Hydrostatic Primitive
 * Equations (HPE) Global NWP Model on an Equiangular Cubed Sphere.
 *
 * Uses identical Float32Array memory layouts as the WGSL WebGPU compute solver so
 * both solvers can be benchmarked and verified side-by-side with exact parity.
 *
 * Dynamical core:
 *   - 3D tangent-plane Cartesian velocity (vx, vy, vz) with exact geodesic parallel transport
 *   - Simmons-Burridge hydrostatic integration with isothermal reference-state splitting (f32-safe)
 *   - Exact 2nd-order WLS tangent gradients + Venkatakrishnan / Barth-Jespersen TVD limiters
 *   - Symmetric Rhie-Chow face velocity + conservative finite-volume advection
 *   - Unsplit 3-stage SSP-RK3 time integration + conservative biharmonic hyperdiffusion (nabla^4)
 *
 * Column physics (operator-split every physicsInterval dynamics steps):
 *   - Exact orbital + 24-hour rotating-sun (or diurnal-mean) insolation
 *   - Interactive 2-stream gray SW/LW radiation (layer-by-layer water vapor + 3-deck max-random clouds)
 *   - Realistic Charnock/WISHE marine fluxes, land thermal roughness (z0h = 0.1 z0m) & 12-level implicit Thomas PBL
 *   - Large-scale saturation condensation + exact-LCL entraining-plume deep & trade-inversion-capped shallow convection
 *   - Native parcel CAPE, CIN, deep shear, and parameterized thunderstorm / squall intensity
 *   - Interactive slab ocean (with ocean-only horizontal heat diffusion) + land soil moisture bucket
 */

import {
  CELL_GEOM_FLOATS,
  CubedSphereGrid,
  EDGE_GEOM_FLOATS,
} from './cubedSphere';
import {
  CP_DRY,
  CP_WATER,
  EPS_VAPOR,
  GRAVITY,
  HYBRID_A,
  HYBRID_B,
  KAPPA,
  LEVEL_500,
  LEVEL_700,
  LEVEL_SFC,
  LEVEL_SHALLOW_TOP,
  LEVEL_SHEAR_TOP,
  L_VAPOR,
  NUM_LEVELS,
  P_REF,
  P_SEA_LEVEL,
  PlanetParams,
  RHO_WATER,
  R_DRY,
  R_VAPOR,
  STEFAN_BOLTZMANN,
  T_REF,
  computeSunDirection,
  recommendedDynamicsDt,
} from './planetConfig';

/** 3D cell stride: 2 x vec4<f32> = 8 floats: [vx, vy, vz, theta, q, phiPrime, omega, cloud] */
export const STATE3D_FLOATS = 8;
/** 2D surface stride: 1 x vec4<f32> = 4 floats: [ps, Ts, ws, precipRate] */
export const SURF2D_FLOATS = 4;
/** 2D diagnostics stride: 4 x vec4<f32> = 16 floats */
export const DIAG2D_FLOATS = 16;
/**
 * Diagnostic layout per 2D cell (16 floats = 4 x vec4):
 *   vec0: [u10_vx, u10_vy, u10_vz, mslpPa]
 *   vec1: [cape, cin, stormIdx, precipMmDay]
 *   vec2: [cloudFrac, deepShear, v500Mag, omega700]
 *   vec3: [t2mK, insolationWm2, gustBoostMs, pTendPaHr]
 */

/** Per-3D-cell gradient buffer stride: 6 x vec4<f32> = 24 floats */
export const GRAD3D_FLOATS = 24;
/**
 * Gradient layout per 3D cell:
 *   0..3:  [pgfX, pgfY, pgfZ, TvPrime]
 *   4..7:  [gThetaX, gThetaY, gThetaZ, pMid]
 *   8..11: [gQX, gQY, gQZ, dp]
 *  12..15: [gVxX, gVxY, gVxZ, 0]
 *  16..19: [gVyX, gVyY, gVyZ, 0]
 *  20..23: [gVzX, gVzY, gVzZ, 0]
 */

export interface NwpOptions {
  /** Override dynamics timestep (s); default uses recommendedDynamicsDt(grid.N, params.radiusM) */
  dtDyn?: number;
  /** Number of dynamics steps between column physics passes (default 3) */
  physicsInterval?: number;
  /** Enable full column physics (set false for dry dynamical-core benchmarks) */
  enablePhysics?: boolean;
  /** Enable biharmonic hyperdiffusion (default true) */
  enableHyperdiff?: boolean;
  /** e-folding damping timescale at 2*dx (seconds, default 21600 = 6 hr) */
  hyperdiffTauSec?: number;
}

export interface GlobalDiagnosticsSummary {
  simTimeSec: number;
  dayOfYear: number;
  hourOfDay: number;
  declDeg: number;
  totalMassKg: number;
  minMslpHpa: number;
  maxMslpHpa: number;
  maxWind10Kt: number;
  tropicsMinMslpHpa: number;
  tropicsMaxMslpHpa: number;
  tropicsMaxWind10Kt: number;
  highLatMinMslpHpa: number;
  highLatMaxMslpHpa: number;
  highLatMaxWind10Kt: number;
  meanTemp2mC: number;
  maxCape: number;
  itczLatDeg: number;
  meanTradeU10Ms: number;
  meanMidLatU10Ms: number;
  hasNonFinite: boolean;
}

/** Bolton (1980) saturation vapor pressure (Pa) */
export function saturationVaporPressurePa(TK: number): number {
  const Tc = Math.max(-80.0, Math.min(60.0, TK - 273.15));
  return 611.2 * Math.exp((17.67 * Tc) / (Tc + 243.5));
}

/** Saturation specific humidity q_sat (kg/kg) */
export function saturationSpecificHumidity(TK: number, pPa: number): number {
  const es = Math.min(0.5 * pPa, saturationVaporPressurePa(TK));
  return (EPS_VAPOR * es) / Math.max(1.0, pPa - (1.0 - EPS_VAPOR) * es);
}

/** Exact-LCL dry-to-moist adiabatic parcel lifting step from pPrev -> pCur */
function liftParcelStep(
  tPrev: number,
  qPrev: number,
  pPrev: number,
  pCur: number,
): [number, number] {
  const tDry = tPrev * Math.pow(Math.max(1e-6, pCur / pPrev), KAPPA);
  const qsDry = saturationSpecificHumidity(tDry, pCur);
  if (qPrev <= qsDry) {
    return [tDry, qPrev];
  }

  const qsPrev = saturationSpecificHumidity(tPrev, pPrev);
  let pStart = pPrev;
  let tStart = tPrev;
  if (qPrev < qsPrev && qsPrev > qsDry * 1.0001) {
    const den = Math.max(1e-6, Math.log(qsPrev / Math.max(1e-8, qsDry)));
    const fDry = Math.max(0.0, Math.min(1.0, Math.log(qsPrev / Math.max(1e-8, qPrev)) / den));
    pStart = pPrev * Math.pow(Math.max(1e-6, pCur / pPrev), fDry);
    tStart = tPrev * Math.pow(Math.max(1e-6, pStart / pPrev), KAPPA);
  }

  let tp = tStart;
  let pp = pStart;
  const dLnP = Math.log(Math.max(1e-6, pCur / pp)) * 0.5;
  for (let sub = 0; sub < 2; sub++) {
    const pMidSub = pp * Math.exp(0.5 * dLnP);
    const qs1 = saturationSpecificHumidity(tp, pp);
    const slope1 =
      (R_DRY * tp + L_VAPOR * qs1) /
      (CP_DRY + (L_VAPOR * L_VAPOR * qs1) / (R_VAPOR * tp * tp));
    const tSub = Math.max(170.0, tp + 0.5 * dLnP * slope1);
    const qs2 = saturationSpecificHumidity(tSub, pMidSub);
    const slope2 =
      (R_DRY * tSub + L_VAPOR * qs2) /
      (CP_DRY + (L_VAPOR * L_VAPOR * qs2) / (R_VAPOR * tSub * tSub));
    tp = Math.max(170.0, tp + dLnP * slope2);
    pp *= Math.exp(dLnP);
  }
  return [tp, saturationSpecificHumidity(tp, pCur)];
}

/**
 * Exact Simmons-Burridge full-level pressure p_k, layer thickness dp_k, and alpha_k
 * guaranteeing exact algebraic consistency with isothermal hydrostatic reference splitting.
 */
export function levelPressureGeometry(
  ps: number,
  k: number,
): { pTop: number; pBot: number; dp: number; alpha: number; pMid: number } {
  const pTop = HYBRID_A[k] * P_REF + HYBRID_B[k] * ps;
  const pBot = HYBRID_A[k + 1] * P_REF + HYBRID_B[k + 1] * ps;
  const dp = Math.max(10.0, pBot - pTop);
  const lnRatio = Math.log(pBot / Math.max(1.0, pTop));
  const alpha = Math.max(1e-4, Math.min(0.99, 1.0 - (pTop / dp) * lnRatio));
  const pMid = pBot * Math.exp(-alpha);
  return { pTop, pBot, dp, alpha, pMid };
}

/** Smooth Venkatakrishnan limiter for non-chattering 2nd-order TVD reconstruction */
function venkatLimiter(deltaMax: number, deltaMin: number, deltaFace: number, epsSq: number): number {
  if (deltaFace > 1e-12) {
    const a = Math.max(0.0, deltaMax);
    const b = deltaFace;
    const num = a * a + 2.0 * a * b + epsSq;
    const den = a * a + 2.0 * b * b + a * b + epsSq;
    return Math.max(0.0, Math.min(1.0, num / den));
  }
  if (deltaFace < -1e-12) {
    const a = Math.max(0.0, -deltaMin);
    const b = -deltaFace;
    const num = a * a + 2.0 * a * b + epsSq;
    const den = a * a + 2.0 * b * b + a * b + epsSq;
    return Math.max(0.0, Math.min(1.0, num / den));
  }
  return 1.0;
}

/** Strict Barth-Jespersen limiter (guarantees monotonicity and q >= 0) */
function barthLimiter(deltaMax: number, deltaMin: number, deltaFace: number): number {
  if (deltaFace > 1e-12) {
    return Math.min(1.0, Math.max(0.0, deltaMax / deltaFace));
  }
  if (deltaFace < -1e-12) {
    return Math.min(1.0, Math.max(0.0, deltaMin / deltaFace));
  }
  return 1.0;
}

export class NwpCpuSolver {
  public readonly grid: CubedSphereGrid;
  public params: PlanetParams;
  public readonly dtDyn: number;
  public readonly physicsInterval: number;
  public enablePhysics: boolean;
  public enableHyperdiff: boolean;
  public readonly nu4: number;

  public simTimeSec = 0;
  public stepCount = 0;

  /**
   * Pooled state arrays mirroring GPU statePool / surfPool:
   *   slot 0: active state (u0)
   *   slot 1: RK3 stage 1 (u1)
   *   slot 2: RK3 stage 2 (u2)
   *   slot 3: Laplacian scratch
   */
  public readonly state3dSlots: Float32Array[];
  public readonly surf2dSlots: Float32Array[];
  public readonly grad3d: Float32Array;
  public readonly diag2d: Float32Array;

  /** Previous-hour surface pressure snapshot for barometer tendency (Pa/hr) */
  private readonly prevPs: Float32Array;
  private prevPsTimeSec = 0;
  /** Scratch for ocean-only horizontal heat diffusion */
  private readonly oceanTempScratch: Float32Array;
  /** Prognostic ocean mixed-layer depth (m), deepened smoothly by gale winds & storm convection */
  public readonly oceanMixDepth: Float32Array;

  constructor(grid: CubedSphereGrid, params: PlanetParams, opts: NwpOptions = {}) {
    this.grid = grid;
    this.params = { ...params };
    this.dtDyn = opts.dtDyn ?? recommendedDynamicsDt(grid.N, params.radiusM);
    this.physicsInterval = Math.max(1, opts.physicsInterval ?? 3);
    this.enablePhysics = opts.enablePhysics ?? true;
    this.enableHyperdiff = opts.enableHyperdiff ?? true;

    const tau2dx = opts.hyperdiffTauSec ?? 36000.0; // 10 hours at 2*dx (crisper baroclinic eddies)
    const dx4 = Math.pow(grid.meanDxM, 4);
    // 2D biharmonic max eigenvalue is 64 / dx_min^4
    const maxStableNu4 = (0.18 * Math.pow(grid.minDxM, 4)) / (64.0 * this.dtDyn);
    this.nu4 = Math.min(maxStableNu4, dx4 / (64.0 * tau2dx));

    const n3 = grid.numCells * NUM_LEVELS * STATE3D_FLOATS;
    const n2 = grid.numCells * SURF2D_FLOATS;
    this.state3dSlots = [
      new Float32Array(n3),
      new Float32Array(n3),
      new Float32Array(n3),
      new Float32Array(n3),
    ];
    this.surf2dSlots = [
      new Float32Array(n2),
      new Float32Array(n2),
      new Float32Array(n2),
    ];
    this.grad3d = new Float32Array(grid.numCells * NUM_LEVELS * GRAD3D_FLOATS);
    this.diag2d = new Float32Array(grid.numCells * DIAG2D_FLOATS);
    this.prevPs = new Float32Array(grid.numCells);
    this.oceanTempScratch = new Float32Array(grid.numCells);
    this.oceanMixDepth = new Float32Array(grid.numCells);

    this.initRealisticClimate();
  }

  public get state3d(): Float32Array {
    return this.state3dSlots[0];
  }

  public get surf2d(): Float32Array {
    return this.surf2dSlots[0];
  }

  /**
   * Initialize an exact isothermal resting atmosphere over any topography
   * (used to verify exact lake-at-rest and zero mountain PGF error).
   */
  public initIsothermalRest(Tiso = T_REF): void {
    const { numCells, cellGeom } = this.grid;
    const s3 = this.state3dSlots[0];
    const s2 = this.surf2dSlots[0];
    s3.fill(0);
    s2.fill(0);
    this.diag2d.fill(0);
    this.oceanMixDepth.fill(this.params.oceanMixedLayerM);
    this.simTimeSec = 0;
    this.stepCount = 0;
    this.prevPsTimeSec = 0;

    for (let c = 0; c < numCells; c++) {
      const elev = cellGeom[c * CELL_GEOM_FLOATS + 12];
      const ps = P_SEA_LEVEL * Math.exp((-GRAVITY * elev) / (R_DRY * Tiso));
      s2[c * SURF2D_FLOATS + 0] = ps;
      s2[c * SURF2D_FLOATS + 1] = Tiso;
      s2[c * SURF2D_FLOATS + 2] = 0.05;
      s2[c * SURF2D_FLOATS + 3] = 0.0;
      this.prevPs[c] = ps;

      for (let k = 0; k < NUM_LEVELS; k++) {
        const { pMid } = levelPressureGeometry(ps, k);
        const theta = Tiso * Math.pow(P_REF / pMid, KAPPA);
        const idx = (c * NUM_LEVELS + k) * STATE3D_FLOATS;
        s3[idx + 0] = 0;
        s3[idx + 1] = 0;
        s3[idx + 2] = 0;
        s3[idx + 3] = theta;
        s3[idx + 4] = 0;
      }
    }
    this.computeHydrostatic(0);
    this.updateDiagnostics();
  }

  /**
   * Initialize Jablonowski & Williamson (2006) baroclinic wave benchmark:
   * analytically balanced mid-latitude zonal jets + localized Gaussian wind perturbation
   * that grows spontaneously into strong cyclonic low-pressure systems over days 4-10.
   */
  public initBaroclinicWaveTest(perturbAmp = 1.0): void {
    const { numCells, cellGeom, latRad, lonRad } = this.grid;
    const s3 = this.state3dSlots[0];
    const s2 = this.surf2dSlots[0];
    s3.fill(0);
    s2.fill(0);
    this.diag2d.fill(0);
    this.oceanMixDepth.fill(this.params.oceanMixedLayerM);
    this.simTimeSec = 0;
    this.stepCount = 0;
    this.prevPsTimeSec = 0;

    const u0 = 35.0; // m/s jet peak
    const T0 = 288.0;
    const gamma = 0.005; // K/m lapse rate
    const dT = 4.8e5; // empirical stratospheric temperature jump
    const eta0 = 0.252;
    const etaT = 0.2;
    const omega = (2.0 * Math.PI) / this.params.dayLengthSec;
    const a = this.params.radiusM;
    const lonC = Math.PI / 9.0; // 20 deg E
    const latC = (2.0 * Math.PI) / 9.0; // 40 deg N
    const etaSfc = 1.0;
    const cosEtaVs = Math.cos((etaSfc - eta0) * (Math.PI * 0.5));
    const u0Sfc = u0 * Math.pow(cosEtaVs, 1.5);

    for (let c = 0; c < numCells; c++) {
      const base = c * CELL_GEOM_FLOATS;
      const ex = cellGeom[base + 4];
      const ey = cellGeom[base + 5];
      const ez = cellGeom[base + 6];
      const lat = latRad[c];
      const lon = lonRad[c];
      const sinLat = Math.sin(lat);
      const cosLat = Math.cos(lat);
      const sin2Lat = Math.sin(2.0 * lat);

      // Exact Jablonowski-Williamson (2006) Eq. (7) balanced surface geopotential Phi_s(lat),
      // encoded via hydrostatically equivalent surface pressure on a flat sphere (elev = 0)
      const fs1 =
        (-2.0 * Math.pow(sinLat, 6) * (cosLat * cosLat + 1.0 / 3.0) + 10.0 / 63.0) * u0Sfc;
      const fs2 =
        ((8.0 / 5.0) * Math.pow(cosLat, 3) * (sinLat * sinLat + 2.0 / 3.0) - Math.PI / 4.0) *
        a *
        omega;
      const phiSfcBalanced = u0Sfc * (fs1 + fs2);
      const ps = P_REF * Math.exp(phiSfcBalanced / (R_DRY * T0));
      s2[c * SURF2D_FLOATS + 0] = ps;
      s2[c * SURF2D_FLOATS + 1] = T0;
      s2[c * SURF2D_FLOATS + 2] = 0.05;
      s2[c * SURF2D_FLOATS + 3] = 0.0;
      this.prevPs[c] = ps;

      // Great-circle distance to perturbation center (lonC, latC)
      const cosDist = Math.max(
        -1,
        Math.min(1, Math.sin(latC) * sinLat + Math.cos(latC) * cosLat * Math.cos(lon - lonC)),
      );
      const rDist = Math.acos(cosDist);
      const uPert = perturbAmp * Math.exp(-Math.pow(rDist / 0.1, 2));

      for (let k = 0; k < NUM_LEVELS; k++) {
        const { pMid } = levelPressureGeometry(ps, k);
        const eta = pMid / P_REF;
        const etaV = (eta - eta0) * (Math.PI * 0.5);
        const cosEtaV = Math.cos(etaV);
        const sinEtaV = Math.sin(etaV);

        // Balanced zonal wind u(lat, eta)
        const uZonal = u0 * Math.pow(cosEtaV, 1.5) * sin2Lat * sin2Lat + uPert;

        // Horizontal-mean temperature T_mean(eta)
        let tMean = T0 * Math.pow(eta, (R_DRY * gamma) / GRAVITY);
        if (eta < etaT) {
          tMean += dT * Math.pow(etaT - eta, 5);
        }

        // Meridional balanced temperature perturbation from thermal wind
        const f1 =
          (-2.0 * Math.pow(sinLat, 6) * (cosLat * cosLat + 1.0 / 3.0) + 10.0 / 63.0) *
          2.0 *
          u0 *
          Math.pow(cosEtaV, 1.5);
        const f2 =
          ((8.0 / 5.0) * Math.pow(cosLat, 3) * (sinLat * sinLat + 2.0 / 3.0) - Math.PI / 4.0) *
          a *
          omega;
        const T =
          tMean +
          0.75 *
            ((eta * Math.PI * u0) / R_DRY) *
            sinEtaV *
            Math.sqrt(Math.max(0, cosEtaV)) *
            (f1 + f2);

        const theta = Math.max(180.0, T) * Math.pow(P_REF / pMid, KAPPA);
        const idx = (c * NUM_LEVELS + k) * STATE3D_FLOATS;
        s3[idx + 0] = uZonal * ex;
        s3[idx + 1] = uZonal * ey;
        s3[idx + 2] = uZonal * ez;
        s3[idx + 3] = theta;
        s3[idx + 4] = 0.0; // dry test
      }
    }

    this.computeHydrostatic(0);
    this.updateDiagnostics();
  }

  /**
   * Warm-start realistic moist planetary climate close to radiative-convective
   * and thermal-wind equilibrium, seeded with subtle mid-latitude baroclinic waves
   * so trade winds, ITCZ, and low-pressure cyclones appear rapidly.
   */
  public initRealisticClimate(): void {
    const { numCells, cellGeom, latRad, lonRad } = this.grid;
    const s3 = this.state3dSlots[0];
    const s2 = this.surf2dSlots[0];
    s3.fill(0);
    s2.fill(0);
    this.diag2d.fill(0);
    this.oceanMixDepth.fill(this.params.oceanMixedLayerM);
    this.simTimeSec = 0;
    this.stepCount = 0;
    this.prevPsTimeSec = 0;

    const sun = computeSunDirection(0, this.params);
    const thermalEqLat = sun.declRad * 0.45;

    for (let c = 0; c < numCells; c++) {
      const base = c * CELL_GEOM_FLOATS;
      const ex = cellGeom[base + 4];
      const ey = cellGeom[base + 5];
      const ez = cellGeom[base + 6];
      const elev = cellGeom[base + 12];
      const landFrac = cellGeom[base + 13];
      const lat = latRad[c];
      const lon = lonRad[c];

      // Realistic equator-to-pole surface temperature profile (~30 C equator, ~-18 C poles)
      const dLat = lat - thermalEqLat;
      const cosL = Math.cos(Math.max(-Math.PI * 0.5, Math.min(Math.PI * 0.5, dLat)));
      const tSea = 254.0 + 48.5 * Math.pow(Math.max(0, cosL), 1.45);
      const tSfc = Math.max(232.0, tSea - 0.0062 * elev);

      // Hydrostatic surface pressure with realistic Equatorial Trough, Subtropical Highs (~30 deg),
      // and Subpolar Lows (~60 deg)
      const absL = Math.abs(lat);
      const subTropHi = 950.0 * Math.exp(-Math.pow((absL - 0.54) / 0.22, 2));
      const subPolLo = -1400.0 * Math.exp(-Math.pow((absL - 1.05) / 0.24, 2));
      const eqTrough = -550.0 * Math.exp(-Math.pow((lat - thermalEqLat) / 0.20, 2));
      const beltP = subTropHi + subPolLo + eqTrough;
      // Planetary baroclinic wave seed in mid-latitudes so cyclones spin up promptly
      const midEnv = Math.exp(-Math.pow((absL - 0.78) / 0.26, 2));
      const waveSeed =
        midEnv *
        (320.0 * Math.sin(4.0 * lon + 1.5 * lat) +
          240.0 * Math.cos(6.0 * lon - 2.0 * lat) +
          180.0 * Math.sin(5.0 * lon + 0.7));
      const mslp = P_SEA_LEVEL + beltP + waveSeed;
      const tMeanCol = Math.max(230.0, tSfc + 0.0031 * elev);
      const ps = mslp * Math.exp((-GRAVITY * elev) / (R_DRY * tMeanCol));

      s2[c * SURF2D_FLOATS + 0] = ps;
      s2[c * SURF2D_FLOATS + 1] = tSfc;
      // Initial land moisture wetter in tropics/mid-latitudes, drier in subtropics
      const subtropDry = 1.0 - 0.65 * Math.exp(-Math.pow((absL - 0.44) / 0.22, 2));
      s2[c * SURF2D_FLOATS + 2] = landFrac > 0.5 ? 0.07 * subtropDry : 0.15;
      s2[c * SURF2D_FLOATS + 3] = 0.0;
      this.prevPs[c] = ps;

      // Vertical profile: realistic lapse rate, moist PBL, strong thermal-wind jet + trades/westerlies
      const sin2Lat = Math.sin(2.0 * lat);
      const tradeEnv = Math.exp(-Math.pow((absL - 0.28) / 0.20, 2));
      const westEnv = Math.exp(-Math.pow((absL - 0.82) / 0.22, 2));
      for (let k = 0; k < NUM_LEVELS; k++) {
        const { pMid } = levelPressureGeometry(ps, k);
        const sigma = pMid / ps;
        // Tropospheric lapse rate ~6.5 K/km down to ~205 K tropopause
        const zApprox = Math.max(0, -7800.0 * Math.log(Math.max(0.02, sigma)));
        const tTropopause = 202.0 + 16.0 * Math.sin(lat) * Math.sin(lat);
        const T = Math.max(tTropopause, tSfc - 0.0065 * zApprox);
        const theta = T * Math.pow(P_REF / pMid, KAPPA);

        // Initial specific humidity (~76% RH near surface decaying sharply aloft)
        const rh = sigma > 0.25 ? (0.76 * Math.pow(sigma, 1.4)) * (0.65 + 0.35 * (1 - landFrac)) : 0.05;
        const q = rh * saturationSpecificHumidity(T, pMid);

        // Balanced initial zonal flow: 36 m/s upper jet + surface trades (-7 m/s) & westerlies (+7 m/s)
        const jetProfile = Math.exp(-Math.pow((sigma - 0.24) / 0.26, 2));
        const uJet = 36.0 * jetProfile * sin2Lat * sin2Lat;
        const uSfcBelts = (-7.0 * tradeEnv + 7.5 * westEnv) * Math.pow(sigma, 1.2);
        const uPert = 3.5 * midEnv * Math.sin(4.0 * lon + 1.0) * (1.0 - 0.4 * sigma);
        const uTot = uJet + uSfcBelts + uPert;

        const idx = (c * NUM_LEVELS + k) * STATE3D_FLOATS;
        s3[idx + 0] = uTot * ex;
        s3[idx + 1] = uTot * ey;
        s3[idx + 2] = uTot * ez;
        s3[idx + 3] = theta;
        s3[idx + 4] = q;
      }
    }

    this.computeHydrostatic(0);
    this.updateDiagnostics();
  }

  /** Advance simulation by one full dynamics step (SSP-RK3 + optional hyperdiff + operator-split physics) */
  public step(): void {
    const dt = this.dtDyn;

    // SSP-RK3 Stage 0: slot 0 -> slot 1 (u1 = u0 + dt * L(u0))
    this.computeHydrostatic(0);
    this.computeGradients(0);
    this.computeFluxAndStage(0, 0, 1, 0, dt);

    // SSP-RK3 Stage 1: slot 1 -> slot 2 (u2 = 0.75 u0 + 0.25 (u1 + dt * L(u1)))
    this.computeHydrostatic(1);
    this.computeGradients(1);
    this.computeFluxAndStage(0, 1, 2, 1, dt);

    // SSP-RK3 Stage 2: slot 2 -> slot 0 (u_new = (1/3) u0 + (2/3) (u2 + dt * L(u2)))
    this.computeHydrostatic(2);
    this.computeGradients(2);
    this.computeFluxAndStage(0, 2, 0, 2, dt);

    // Conservative biharmonic hyperdiffusion (nabla^4)
    if (this.enableHyperdiff) {
      this.applyHyperdiffusion(dt);
    }

    this.stepCount++;
    this.simTimeSec += dt;

    // Operator-split column physics every physicsInterval dynamics steps
    if (this.enablePhysics && this.stepCount % this.physicsInterval === 0) {
      this.stepColumnPhysics(dt * this.physicsInterval);
    } else if (!this.enablePhysics) {
      this.computeHydrostatic(0);
      this.updateDiagnostics();
    }

    // Update barometer tendency snapshot every ~1 simulated hour
    if (this.simTimeSec - this.prevPsTimeSec >= 3600.0) {
      const s2 = this.surf2dSlots[0];
      const dtHr = (this.simTimeSec - this.prevPsTimeSec) / 3600.0;
      for (let c = 0; c < this.grid.numCells; c++) {
        const ps = s2[c * SURF2D_FLOATS + 0];
        this.diag2d[c * DIAG2D_FLOATS + 15] = (ps - this.prevPs[c]) / dtHr;
        this.prevPs[c] = ps;
      }
      this.prevPsTimeSec = this.simTimeSec;
    }
  }

  /** Step multiple dynamics steps */
  public stepMany(numSteps: number): void {
    for (let s = 0; s < numSteps; s++) {
      this.step();
    }
  }

  /**
   * Pass A1: Exact Simmons-Burridge hydrostatic integration with isothermal reference splitting.
   * Writes perturbation geopotential phiPrime into state3d[slot][idx + 5].
   */
  public computeHydrostatic(slot: number): void {
    const { numCells, cellGeom } = this.grid;
    const s3 = this.state3dSlots[slot];
    const s2 = this.surf2dSlots[slot];

    for (let c = 0; c < numCells; c++) {
      const ps = s2[c * SURF2D_FLOATS + 0];
      const elev = cellGeom[c * CELL_GEOM_FLOATS + 12];
      // Surface perturbation geopotential: g*z_s - (-R_d * T_ref * ln(ps / P_REF))
      let phiHalf = GRAVITY * elev + R_DRY * T_REF * Math.log(ps / P_REF);

      for (let k = NUM_LEVELS - 1; k >= 0; k--) {
        const idx = (c * NUM_LEVELS + k) * STATE3D_FLOATS;
        const theta = s3[idx + 3];
        const q = Math.max(0.0, s3[idx + 4]);
        const { pTop, pBot, alpha, pMid } = levelPressureGeometry(ps, k);
        const T = theta * Math.pow(pMid / P_REF, KAPPA);
        const TvPrime = T * (1.0 + 0.608 * q) - T_REF;

        const phiFull = phiHalf + alpha * R_DRY * TvPrime;
        s3[idx + 5] = phiFull;
        phiHalf += R_DRY * TvPrime * Math.log(pBot / Math.max(1.0, pTop));
      }
    }
  }

  /**
   * Pass A2: Exact 2nd-order WLS tangent gradients, PGF, and Venkatakrishnan/Barth limiters.
   */
  public computeGradients(slot: number): void {
    const { numCells, cellGeom, edgeGeom, neighborIdx } = this.grid;
    const s3 = this.state3dSlots[slot];
    const s2 = this.surf2dSlots[slot];
    const grad = this.grad3d;

    for (let c = 0; c < numCells; c++) {
      const cBase = c * CELL_GEOM_FLOATS;
      const rx = cellGeom[cBase + 0];
      const ry = cellGeom[cBase + 1];
      const rz = cellGeom[cBase + 2];
      const psC = s2[c * SURF2D_FLOATS + 0];

      const n0 = neighborIdx[c * 4 + 0];
      const n1 = neighborIdx[c * 4 + 1];
      const n2 = neighborIdx[c * 4 + 2];
      const n3 = neighborIdx[c * 4 + 3];

      for (let k = 0; k < NUM_LEVELS; k++) {
        const idx = (c * NUM_LEVELS + k) * STATE3D_FLOATS;
        const vxC = s3[idx + 0];
        const vyC = s3[idx + 1];
        const vzC = s3[idx + 2];
        const thC = s3[idx + 3];
        const qC = s3[idx + 4];
        const phiC = s3[idx + 5];

        const aTop = HYBRID_A[k];
        const bTop = HYBRID_B[k];
        const aBot = HYBRID_A[k + 1];
        const bBot = HYBRID_B[k + 1];
        const pTopC = aTop * P_REF + bTop * psC;
        const pBotC = aBot * P_REF + bBot * psC;
        const dp = Math.max(10.0, pBotC - pTopC);
        const alphaC = Math.max(1e-4, Math.min(0.99, 1.0 - (pTopC / dp) * Math.log(pBotC / Math.max(1.0, pTopC))));
        const pMid = pBotC * Math.exp(-alphaC);
        const lnPC = Math.log(pMid);
        const TC = thC * Math.pow(pMid / P_REF, KAPPA);
        const TvPrime = TC * (1.0 + 0.608 * Math.max(0.0, qC)) - T_REF;

        let gPhiX = 0; let gPhiY = 0; let gPhiZ = 0;
        let gLnPX = 0; let gLnPY = 0; let gLnPZ = 0;
        let gThX = 0; let gThY = 0; let gThZ = 0;
        let gQX = 0; let gQY = 0; let gQZ = 0;
        let gVxX = 0; let gVxY = 0; let gVxZ = 0;
        let gVyX = 0; let gVyY = 0; let gVyZ = 0;
        let gVzX = 0; let gVzY = 0; let gVzZ = 0;

        let thMax = 0; let thMin = 0;
        let qMax = 0; let qMin = 0;
        let vxMax = 0; let vxMin = 0;
        let vyMax = 0; let vyMin = 0;
        let vzMax = 0; let vzMin = 0;

        for (let d = 0; d < 4; d++) {
          const nb = d === 0 ? n0 : d === 1 ? n1 : d === 2 ? n2 : n3;
          const psNb = s2[nb * SURF2D_FLOATS + 0];
          const wBase = cBase + 16 + d * 4;
          const wx = cellGeom[wBase + 0];
          const wy = cellGeom[wBase + 1];
          const wz = cellGeom[wBase + 2];

          const nbIdx = (nb * NUM_LEVELS + k) * STATE3D_FLOATS;
          const nbBase = nb * CELL_GEOM_FLOATS;
          const nrx = cellGeom[nbBase + 0];
          const nry = cellGeom[nbBase + 1];
          const nrz = cellGeom[nbBase + 2];

          const pTopN = aTop * P_REF + bTop * psNb;
          const pBotN = aBot * P_REF + bBot * psNb;
          const dpN = Math.max(10.0, pBotN - pTopN);
          const alphaN = Math.max(1e-4, Math.min(0.99, 1.0 - (pTopN / dpN) * Math.log(pBotN / Math.max(1.0, pTopN))));
          const pMidN = pBotN * Math.exp(-alphaN);
          const dPhi = s3[nbIdx + 5] - phiC;
          const dLnP = Math.log(pMidN) - lnPC;
          const dTh = s3[nbIdx + 3] - thC;
          const dQ = s3[nbIdx + 4] - qC;

          // Inline parallel transport from neighbor to cell c
          const nvx = s3[nbIdx + 0];
          const nvy = s3[nbIdx + 1];
          const nvz = s3[nbIdx + 2];
          const ptDen = 1.0 + nrx * rx + nry * ry + nrz * rz;
          const ptFac = ptDen > 1e-12 ? (nvx * rx + nvy * ry + nvz * rz) / ptDen : 0.0;
          const dVx = nvx - ptFac * (nrx + rx) - vxC;
          const dVy = nvy - ptFac * (nry + ry) - vyC;
          const dVz = nvz - ptFac * (nrz + rz) - vzC;

          gPhiX += wx * dPhi; gPhiY += wy * dPhi; gPhiZ += wz * dPhi;
          gLnPX += wx * dLnP; gLnPY += wy * dLnP; gLnPZ += wz * dLnP;
          gThX += wx * dTh; gThY += wy * dTh; gThZ += wz * dTh;
          gQX += wx * dQ; gQY += wy * dQ; gQZ += wz * dQ;
          gVxX += wx * dVx; gVxY += wy * dVx; gVxZ += wz * dVx;
          gVyX += wx * dVy; gVyY += wy * dVy; gVyZ += wz * dVy;
          gVzX += wx * dVz; gVzY += wy * dVz; gVzZ += wz * dVz;

          if (dTh > thMax) thMax = dTh;
          if (dTh < thMin) thMin = dTh;
          if (dQ > qMax) qMax = dQ;
          if (dQ < qMin) qMin = dQ;
          if (dVx > vxMax) vxMax = dVx;
          if (dVx < vxMin) vxMin = dVx;
          if (dVy > vyMax) vyMax = dVy;
          if (dVy < vyMin) vyMin = dVy;
          if (dVz > vzMax) vzMax = dVz;
          if (dVz < vzMin) vzMin = dVz;
        }

        // Compute cell-wide minimum slope limiter across all 4 cell edge midpoints
        let psiTh = 1.0;
        let psiQ = 1.0;
        let psiVx = 1.0;
        let psiVy = 1.0;
        let psiVz = 1.0;

        for (let d = 0; d < 4; d++) {
          const eBase = (c * 4 + d) * EDGE_GEOM_FLOATS;
          const drmX = edgeGeom[eBase + 12];
          const drmY = edgeGeom[eBase + 13];
          const drmZ = edgeGeom[eBase + 14];

          const dfTh = gThX * drmX + gThY * drmY + gThZ * drmZ;
          const dfQ = gQX * drmX + gQY * drmY + gQZ * drmZ;
          const dfVx = gVxX * drmX + gVxY * drmY + gVxZ * drmZ;
          const dfVy = gVyX * drmX + gVyY * drmY + gVyZ * drmZ;
          const dfVz = gVzX * drmX + gVzY * drmY + gVzZ * drmZ;

          psiTh = Math.min(psiTh, venkatLimiter(thMax, thMin, dfTh, 0.25));
          psiQ = Math.min(psiQ, barthLimiter(qMax, qMin, dfQ));
          psiVx = Math.min(psiVx, venkatLimiter(vxMax, vxMin, dfVx, 0.25));
          psiVy = Math.min(psiVy, venkatLimiter(vyMax, vyMin, dfVy, 0.25));
          psiVz = Math.min(psiVz, venkatLimiter(vzMax, vzMin, dfVz, 0.25));
        }

        // Pressure gradient acceleration (strictly projected tangent to sphere)
        let pgfX = -(gPhiX + R_DRY * TvPrime * gLnPX);
        let pgfY = -(gPhiY + R_DRY * TvPrime * gLnPY);
        let pgfZ = -(gPhiZ + R_DRY * TvPrime * gLnPZ);
        const pgfRad = pgfX * rx + pgfY * ry + pgfZ * rz;
        pgfX -= pgfRad * rx;
        pgfY -= pgfRad * ry;
        pgfZ -= pgfRad * rz;

        const gBase = (c * NUM_LEVELS + k) * GRAD3D_FLOATS;
        grad[gBase + 0] = pgfX;
        grad[gBase + 1] = pgfY;
        grad[gBase + 2] = pgfZ;
        grad[gBase + 3] = TvPrime;

        grad[gBase + 4] = gThX * psiTh;
        grad[gBase + 5] = gThY * psiTh;
        grad[gBase + 6] = gThZ * psiTh;
        grad[gBase + 7] = pMid;

        grad[gBase + 8] = gQX * psiQ;
        grad[gBase + 9] = gQY * psiQ;
        grad[gBase + 10] = gQZ * psiQ;
        grad[gBase + 11] = dp;

        grad[gBase + 12] = gVxX * psiVx;
        grad[gBase + 13] = gVxY * psiVx;
        grad[gBase + 14] = gVxZ * psiVx;
        grad[gBase + 15] = 0;

        grad[gBase + 16] = gVyX * psiVy;
        grad[gBase + 17] = gVyY * psiVy;
        grad[gBase + 18] = gVyZ * psiVy;
        grad[gBase + 19] = 0;

        grad[gBase + 20] = gVzX * psiVz;
        grad[gBase + 21] = gVzY * psiVz;
        grad[gBase + 22] = gVzZ * psiVz;
        grad[gBase + 23] = 0;
      }
    }
  }

  /**
   * Pass B: Symmetric finite-volume horizontal flux divergence, exact vertical mass flux
   * and advection, Coriolis force, top-lid Rayleigh sponge, and SSP-RK3 stage combination.
   */
  public computeFluxAndStage(
    baseSlot: number,
    inSlot: number,
    outSlot: number,
    stage: number,
    dt: number,
  ): void {
    const { numCells, cellGeom, edgeGeom, neighborIdx } = this.grid;
    const s3Base = this.state3dSlots[baseSlot];
    const s3In = this.state3dSlots[inSlot];
    const s3Out = this.state3dSlots[outSlot];
    const s2Base = this.surf2dSlots[baseSlot];
    const s2In = this.surf2dSlots[inSlot];
    const s2Out = this.surf2dSlots[outSlot];
    const grad = this.grad3d;

    const omegaRot = (2.0 * Math.PI) / this.params.dayLengthSec;
    const tauRC = 0.28 * dt; // Rhie-Chow checkerboard stabilization (minimal eddy damping)
    const spongeRate = 1.0 / (2.5 * 86400.0); // gentle top-level wave sponge

    // Local column arrays (mirroring WGSL per-thread register arrays!)
    const divM = new Float64Array(NUM_LEVELS);
    const divTh = new Float64Array(NUM_LEVELS);
    const divQ = new Float64Array(NUM_LEVELS);
    const divVx = new Float64Array(NUM_LEVELS);
    const divVy = new Float64Array(NUM_LEVELS);
    const divVz = new Float64Array(NUM_LEVELS);
    const vertFluxM = new Float64Array(NUM_LEVELS + 1);

    for (let c = 0; c < numCells; c++) {
      const cBase = c * CELL_GEOM_FLOATS;
      const rx = cellGeom[cBase + 0];
      const ry = cellGeom[cBase + 1];
      const rz = cellGeom[cBase + 2];
      const invArea = cellGeom[cBase + 11];

      const ps0 = s2Base[c * SURF2D_FLOATS + 0];
      const psIn = s2In[c * SURF2D_FLOATS + 0];

      let sumDivM = 0.0;

      // Horizontal fluxes for each vertical layer k = 0..7
      for (let k = 0; k < NUM_LEVELS; k++) {
        const idx = (c * NUM_LEVELS + k) * STATE3D_FLOATS;
        const gBase = (c * NUM_LEVELS + k) * GRAD3D_FLOATS;

        const vxC = s3In[idx + 0];
        const vyC = s3In[idx + 1];
        const vzC = s3In[idx + 2];
        const thC = s3In[idx + 3];
        const qC = s3In[idx + 4];
        const phiC = s3In[idx + 5];

        const pgfCX = grad[gBase + 0];
        const pgfCY = grad[gBase + 1];
        const pgfCZ = grad[gBase + 2];
        const tvPC = grad[gBase + 3];
        const pMidC = grad[gBase + 7];
        const dpC = grad[gBase + 11];
        const lnPC = Math.log(pMidC);

        let fM = 0.0;
        let fTh = 0.0;
        let fQ = 0.0;
        let fVx = 0.0;
        let fVy = 0.0;
        let fVz = 0.0;

        for (let d = 0; d < 4; d++) {
          const eBase = (c * 4 + d) * EDGE_GEOM_FLOATS;
          const nx = edgeGeom[eBase + 0];
          const ny = edgeGeom[eBase + 1];
          const nz = edgeGeom[eBase + 2];
          const edgeLen = edgeGeom[eBase + 3];

          const mx = edgeGeom[eBase + 4];
          const my = edgeGeom[eBase + 5];
          const mz = edgeGeom[eBase + 6];
          const distCenter = edgeGeom[eBase + 7];

          const ex = edgeGeom[eBase + 8];
          const ey = edgeGeom[eBase + 9];
          const ez = edgeGeom[eBase + 10];
          const nb = neighborIdx[c * 4 + d];

          const drmX = edgeGeom[eBase + 12];
          const drmY = edgeGeom[eBase + 13];
          const drmZ = edgeGeom[eBase + 14];
          const cosNO = edgeGeom[eBase + 15];

          const nbBase = nb * CELL_GEOM_FLOATS;
          const nrx = cellGeom[nbBase + 0];
          const nry = cellGeom[nbBase + 1];
          const nrz = cellGeom[nbBase + 2];

          const nbIdx = (nb * NUM_LEVELS + k) * STATE3D_FLOATS;
          const nbGBase = (nb * NUM_LEVELS + k) * GRAD3D_FLOATS;

          const vxN = s3In[nbIdx + 0];
          const vyN = s3In[nbIdx + 1];
          const vzN = s3In[nbIdx + 2];
          const phiN = s3In[nbIdx + 5];

          const tvPN = grad[nbGBase + 3];
          const pMidN = grad[nbGBase + 7];
          const dpN = grad[nbGBase + 11];

          // Inline parallel transport of velocities and cell PGFs to shared edge midpoint m
          const denCM = 1.0 + rx * mx + ry * my + rz * mz;
          const invDenCM = denCM > 1e-12 ? 1.0 / denCM : 0.0;
          const fVCm = (vxC * mx + vyC * my + vzC * mz) * invDenCM;
          const vCmX = vxC - fVCm * (rx + mx);
          const vCmY = vyC - fVCm * (ry + my);
          const vCmZ = vzC - fVCm * (rz + mz);
          const fPCm = (pgfCX * mx + pgfCY * my + pgfCZ * mz) * invDenCM;
          const pCmX = pgfCX - fPCm * (rx + mx);
          const pCmY = pgfCY - fPCm * (ry + my);
          const pCmZ = pgfCZ - fPCm * (rz + mz);

          const denNM = 1.0 + nrx * mx + nry * my + nrz * mz;
          const invDenNM = denNM > 1e-12 ? 1.0 / denNM : 0.0;
          const fVNm = (vxN * mx + vyN * my + vzN * mz) * invDenNM;
          const vNmX = vxN - fVNm * (nrx + mx);
          const vNmY = vyN - fVNm * (nry + my);
          const vNmZ = vzN - fVNm * (nrz + mz);
          const pgfNX = grad[nbGBase + 0];
          const pgfNY = grad[nbGBase + 1];
          const pgfNZ = grad[nbGBase + 2];
          const fPNm = (pgfNX * mx + pgfNY * my + pgfNZ * mz) * invDenNM;
          const pNmX = pgfNX - fPNm * (nrx + mx);
          const pNmY = pgfNY - fPNm * (nry + my);
          const pNmZ = pgfNZ - fPNm * (nrz + mz);

          // Centered normal velocity at midpoint (exact anti-symmetric L<->R!)
          const unBar = 0.5 * ((vCmX + vNmX) * nx + (vCmY + vNmY) * ny + (vCmZ + vNmZ) * nz);

          // Rhie-Chow checkerboard stabilization (vanishes identically at hydrostatic rest!)
          const pgfFace =
            -(phiN - phiC) / distCenter -
            R_DRY * 0.5 * (tvPC + tvPN) * ((Math.log(pMidN) - lnPC) / distCenter);
          const pgfAvg = 0.5 * ((pCmX + pNmX) * ex + (pCmY + pNmY) * ey + (pCmZ + pNmZ) * ez);
          const un = unBar + tauRC * (pgfFace - pgfAvg) * cosNO;

          // Symmetric face layer thickness & exact conservative mass flux
          const dpFace = 0.5 * (dpC + dpN);
          const fluxM = dpFace * un * edgeLen;

          // Upwind 2nd-order TVD reconstructed values (exact symmetric across edge!)
          let thU: number;
          let qU: number;
          let vxUm: number;
          let vyUm: number;
          let vzUm: number;

          if (un >= 0.0) {
            thU = thC + grad[gBase + 4] * drmX + grad[gBase + 5] * drmY + grad[gBase + 6] * drmZ;
            qU = qC + grad[gBase + 8] * drmX + grad[gBase + 9] * drmY + grad[gBase + 10] * drmZ;
            const rVx = vxC + grad[gBase + 12] * drmX + grad[gBase + 13] * drmY + grad[gBase + 14] * drmZ;
            const rVy = vyC + grad[gBase + 16] * drmX + grad[gBase + 17] * drmY + grad[gBase + 18] * drmZ;
            const rVz = vzC + grad[gBase + 20] * drmX + grad[gBase + 21] * drmY + grad[gBase + 22] * drmZ;
            const fR = (rVx * mx + rVy * my + rVz * mz) * invDenCM;
            vxUm = rVx - fR * (rx + mx);
            vyUm = rVy - fR * (ry + my);
            vzUm = rVz - fR * (rz + mz);
          } else {
            // Reconstruct from neighbor cell center to shared edge midpoint m
            const dotNM = Math.max(-1, Math.min(1, nrx * mx + nry * my + nrz * mz));
            const distNM = this.grid.radiusM * Math.acos(dotNM);
            let nrmX = mx - dotNM * nrx;
            let nrmY = my - dotNM * nry;
            let nrmZ = mz - dotNM * nrz;
            const nrmLen = Math.sqrt(nrmX * nrmX + nrmY * nrmY + nrmZ * nrmZ);
            const scaleNM = nrmLen > 1e-12 ? distNM / nrmLen : 0.0;
            nrmX *= scaleNM; nrmY *= scaleNM; nrmZ *= scaleNM;

            thU =
              s3In[nbIdx + 3] +
              grad[nbGBase + 4] * nrmX + grad[nbGBase + 5] * nrmY + grad[nbGBase + 6] * nrmZ;
            qU =
              s3In[nbIdx + 4] +
              grad[nbGBase + 8] * nrmX + grad[nbGBase + 9] * nrmY + grad[nbGBase + 10] * nrmZ;
            const rVx =
              vxN + grad[nbGBase + 12] * nrmX + grad[nbGBase + 13] * nrmY + grad[nbGBase + 14] * nrmZ;
            const rVy =
              vyN + grad[nbGBase + 16] * nrmX + grad[nbGBase + 17] * nrmY + grad[nbGBase + 18] * nrmZ;
            const rVz =
              vzN + grad[nbGBase + 20] * nrmX + grad[nbGBase + 21] * nrmY + grad[nbGBase + 22] * nrmZ;
            const fR = (rVx * mx + rVy * my + rVz * mz) * invDenNM;
            vxUm = rVx - fR * (nrx + mx);
            vyUm = rVy - fR * (nry + my);
            vzUm = rVz - fR * (nrz + mz);
          }

          // Parallel-transport midpoint momentum back to cell c's tangent plane
          const fBack = (vxUm * rx + vyUm * ry + vzUm * rz) * invDenCM;
          const vxUc = vxUm - fBack * (mx + rx);
          const vyUc = vyUm - fBack * (my + ry);
          const vzUc = vzUm - fBack * (mz + rz);

          fM += fluxM;
          fTh += fluxM * thU;
          fQ += fluxM * Math.max(0.0, qU);
          fVx += fluxM * vxUc;
          fVy += fluxM * vyUc;
          fVz += fluxM * vzUc;
        }

        divM[k] = fM * invArea;
        divTh[k] = fTh * invArea;
        divQ[k] = fQ * invArea;
        divVx[k] = fVx * invArea;
        divVy[k] = fVy * invArea;
        divVz[k] = fVz * invArea;
        sumDivM += divM[k];
      }

      // Surface pressure tendency & exact vertical interface mass fluxes
      const dPsDt = -sumDivM;
      vertFluxM[0] = 0.0;
      vertFluxM[NUM_LEVELS] = 0.0;
      let cumDiv = 0.0;
      for (let k = 0; k < NUM_LEVELS - 1; k++) {
        cumDiv += divM[k];
        vertFluxM[k + 1] = -HYBRID_B[k + 1] * dPsDt - cumDiv;
      }

      // SSP-RK3 update for surface pressure ps
      const psEuler = psIn + dt * dPsDt;
      let psNew: number;
      if (stage === 0) {
        psNew = psEuler;
      } else if (stage === 1) {
        psNew = 0.75 * ps0 + 0.25 * psEuler;
      } else {
        psNew = (1.0 / 3.0) * ps0 + (2.0 / 3.0) * psEuler;
      }
      psNew = Math.max(40000.0, Math.min(115000.0, psNew));

      const s2BaseIdx = c * SURF2D_FLOATS;
      s2Out[s2BaseIdx + 0] = psNew;
      s2Out[s2BaseIdx + 1] = s2Base[s2BaseIdx + 1];
      s2Out[s2BaseIdx + 2] = s2Base[s2BaseIdx + 2];
      s2Out[s2BaseIdx + 3] = s2Base[s2BaseIdx + 3];

      // Update each vertical layer k with vertical advection, Coriolis, PGF, and sponge
      for (let k = 0; k < NUM_LEVELS; k++) {
        const idx = (c * NUM_LEVELS + k) * STATE3D_FLOATS;
        const gBase = (c * NUM_LEVELS + k) * GRAD3D_FLOATS;

        const dp0 = (HYBRID_A[k + 1] - HYBRID_A[k]) * P_REF + (HYBRID_B[k + 1] - HYBRID_B[k]) * ps0;
        const dpIn = grad[gBase + 11];
        const dpNew = (HYBRID_A[k + 1] - HYBRID_A[k]) * P_REF + (HYBRID_B[k + 1] - HYBRID_B[k]) * psNew;

        const vxIn = s3In[idx + 0];
        const vyIn = s3In[idx + 1];
        const vzIn = s3In[idx + 2];
        const thIn = s3In[idx + 3];
        const qIn = s3In[idx + 4];

        // Vertical upwind flux across top (k) and bottom (k+1) interfaces
        let vFluxTh = 0.0;
        let vFluxQ = 0.0;
        let vFluxVx = 0.0;
        let vFluxVy = 0.0;
        let vFluxVz = 0.0;

        const mTop = vertFluxM[k];
        if (k > 0) {
          const upIdx = mTop >= 0 ? (c * NUM_LEVELS + (k - 1)) * STATE3D_FLOATS : idx;
          vFluxTh -= mTop * s3In[upIdx + 3];
          vFluxQ -= mTop * s3In[upIdx + 4];
          vFluxVx -= mTop * s3In[upIdx + 0];
          vFluxVy -= mTop * s3In[upIdx + 1];
          vFluxVz -= mTop * s3In[upIdx + 2];
        }
        const mBot = vertFluxM[k + 1];
        if (k < NUM_LEVELS - 1) {
          const upIdx = mBot >= 0 ? idx : (c * NUM_LEVELS + (k + 1)) * STATE3D_FLOATS;
          vFluxTh += mBot * s3In[upIdx + 3];
          vFluxQ += mBot * s3In[upIdx + 4];
          vFluxVx += mBot * s3In[upIdx + 0];
          vFluxVy += mBot * s3In[upIdx + 1];
          vFluxVz += mBot * s3In[upIdx + 2];
        }

        // Coriolis acceleration: -2 * (Omega_vec x v), Omega_vec = (0, 0, omegaRot)
        // Omega x v = (-omegaRot * vy, +omegaRot * vx, 0)
        // So -2 * (Omega x v) = (+2*omegaRot*vy, -2*omegaRot*vx, 0), projected tangent to sphere
        let accX = grad[gBase + 0] + 2.0 * omegaRot * vyIn;
        let accY = grad[gBase + 1] - 2.0 * omegaRot * vxIn;
        let accZ = grad[gBase + 2];

        // Gentle top-lid wave-absorbing Rayleigh sponge (k = 0 only)
        if (k === 0) {
          accX -= spongeRate * vxIn;
          accY -= spongeRate * vyIn;
          accZ -= spongeRate * vzIn;
        }

        // Euler forward tendency on conserved (dp * var)
        const eulMvx = dpIn * vxIn + dt * (-divVx[k] - vFluxVx + dpIn * accX);
        const eulMvy = dpIn * vyIn + dt * (-divVy[k] - vFluxVy + dpIn * accY);
        const eulMvz = dpIn * vzIn + dt * (-divVz[k] - vFluxVz + dpIn * accZ);
        const eulMth = dpIn * thIn + dt * (-divTh[k] - vFluxTh);
        const eulMq = dpIn * qIn + dt * (-divQ[k] - vFluxQ);

        let newMvx: number;
        let newMvy: number;
        let newMvz: number;
        let newMth: number;
        let newMq: number;

        if (stage === 0) {
          newMvx = eulMvx;
          newMvy = eulMvy;
          newMvz = eulMvz;
          newMth = eulMth;
          newMq = eulMq;
        } else if (stage === 1) {
          newMvx = 0.75 * (dp0 * s3Base[idx + 0]) + 0.25 * eulMvx;
          newMvy = 0.75 * (dp0 * s3Base[idx + 1]) + 0.25 * eulMvy;
          newMvz = 0.75 * (dp0 * s3Base[idx + 2]) + 0.25 * eulMvz;
          newMth = 0.75 * (dp0 * s3Base[idx + 3]) + 0.25 * eulMth;
          newMq = 0.75 * (dp0 * s3Base[idx + 4]) + 0.25 * eulMq;
        } else {
          newMvx = (1.0 / 3.0) * (dp0 * s3Base[idx + 0]) + (2.0 / 3.0) * eulMvx;
          newMvy = (1.0 / 3.0) * (dp0 * s3Base[idx + 1]) + (2.0 / 3.0) * eulMvy;
          newMvz = (1.0 / 3.0) * (dp0 * s3Base[idx + 2]) + (2.0 / 3.0) * eulMvz;
          newMth = (1.0 / 3.0) * (dp0 * s3Base[idx + 3]) + (2.0 / 3.0) * eulMth;
          newMq = (1.0 / 3.0) * (dp0 * s3Base[idx + 4]) + (2.0 / 3.0) * eulMq;
        }

        const invDp = 1.0 / Math.max(10.0, dpNew);
        let vx = newMvx * invDp;
        let vy = newMvy * invDp;
        let vz = newMvz * invDp;
        // Enforce strict tangency to unit sphere
        const vRad = vx * rx + vy * ry + vz * rz;
        vx -= vRad * rx;
        vy -= vRad * ry;
        vz -= vRad * rz;

        // Safety wind speed cap (140 m/s = 272 kt; prevents runaway CFL in extreme spin-up)
        const vMag = Math.hypot(vx, vy, vz);
        if (vMag > 140.0) {
          const sc = 140.0 / vMag;
          vx *= sc; vy *= sc; vz *= sc;
        }

        // Physical vertical pressure velocity omega (Pa/s; negative = ascent)
        const bMid = 0.5 * (HYBRID_B[k] + HYBRID_B[k + 1]);
        const omega = 0.5 * (mTop + mBot) + bMid * dPsDt;

        s3Out[idx + 0] = vx;
        s3Out[idx + 1] = vy;
        s3Out[idx + 2] = vz;
        s3Out[idx + 3] = Math.max(160.0, Math.min(750.0, newMth * invDp));
        s3Out[idx + 4] = Math.max(0.0, Math.min(0.06, newMq * invDp));
        s3Out[idx + 5] = s3In[idx + 5];
        s3Out[idx + 6] = omega;
        s3Out[idx + 7] = s3Base[idx + 7]; // preserve cloud fraction across dynamics stages
      }
    }
  }

  /**
   * Pass C: Conservative spherical biharmonic hyperdiffusion (-nu4 * nabla^4)
   * on (vx, vy, vz, theta', q), where theta' = theta - T_REF*(P_REF/p)^kappa
   * removes background mountain elevation bias while conserving integrals.
   */
  public applyHyperdiffusion(dt: number): void {
    const { numCells, cellGeom, neighborIdx } = this.grid;
    const s3 = this.state3dSlots[0];
    const s2 = this.surf2dSlots[0];
    const lap = this.state3dSlots[3];
    const coeff = dt * this.nu4;
    if (coeff <= 0) return;

    // Precompute theta' into lap[idx + 5] scratch (avoid recomputing pow per neighbor)
    for (let c = 0; c < numCells; c++) {
      const ps = s2[c * SURF2D_FLOATS + 0];
      for (let k = 0; k < NUM_LEVELS; k++) {
        const idx = (c * NUM_LEVELS + k) * STATE3D_FLOATS;
        const pTop = HYBRID_A[k] * P_REF + HYBRID_B[k] * ps;
        const pBot = HYBRID_A[k + 1] * P_REF + HYBRID_B[k + 1] * ps;
        const dp = Math.max(10.0, pBot - pTop);
        const alpha = Math.max(1e-4, Math.min(0.99, 1.0 - (pTop / dp) * Math.log(pBot / Math.max(1.0, pTop))));
        const pMid = pBot * Math.exp(-alpha);
        const thRef = T_REF * Math.pow(P_REF / pMid, KAPPA);
        lap[idx + 5] = s3[idx + 3] - thRef;
      }
    }

    // Pass C1: lap = nabla^2(state)
    for (let c = 0; c < numCells; c++) {
      const cBase = c * CELL_GEOM_FLOATS;
      const rx = cellGeom[cBase + 0];
      const ry = cellGeom[cBase + 1];
      const rz = cellGeom[cBase + 2];
      const invArea = cellGeom[cBase + 11];

      for (let k = 0; k < NUM_LEVELS; k++) {
        const idx = (c * NUM_LEVELS + k) * STATE3D_FLOATS;
        const vxC = s3[idx + 0];
        const vyC = s3[idx + 1];
        const vzC = s3[idx + 2];
        const thPC = lap[idx + 5];
        const qC = s3[idx + 4];

        let lVx = 0; let lVy = 0; let lVz = 0; let lTh = 0; let lQ = 0;
        for (let d = 0; d < 4; d++) {
          const nb = neighborIdx[c * 4 + d];
          const wLap = cellGeom[cBase + 16 + d * 4 + 3]; // edgeLen / distCenter
          const nbBase = nb * CELL_GEOM_FLOATS;
          const nrx = cellGeom[nbBase + 0];
          const nry = cellGeom[nbBase + 1];
          const nrz = cellGeom[nbBase + 2];
          const nbIdx = (nb * NUM_LEVELS + k) * STATE3D_FLOATS;
          const nvx = s3[nbIdx + 0];
          const nvy = s3[nbIdx + 1];
          const nvz = s3[nbIdx + 2];
          const den = 1.0 + nrx * rx + nry * ry + nrz * rz;
          const fac = den > 1e-12 ? (nvx * rx + nvy * ry + nvz * rz) / den : 0.0;
          const ptVx = nvx - fac * (nrx + rx);
          const ptVy = nvy - fac * (nry + ry);
          const ptVz = nvz - fac * (nrz + rz);

          lVx += wLap * (ptVx - vxC);
          lVy += wLap * (ptVy - vyC);
          lVz += wLap * (ptVz - vzC);
          lTh += wLap * (lap[nbIdx + 5] - thPC);
          lQ += wLap * (s3[nbIdx + 4] - qC);
        }
        lap[idx + 0] = lVx * invArea;
        lap[idx + 1] = lVy * invArea;
        lap[idx + 2] = lVz * invArea;
        lap[idx + 3] = lTh * invArea;
        lap[idx + 4] = lQ * invArea;
      }
    }

    // Pass C2: state -= dt * nu4 * nabla^2(lap)
    for (let c = 0; c < numCells; c++) {
      const cBase = c * CELL_GEOM_FLOATS;
      const rx = cellGeom[cBase + 0];
      const ry = cellGeom[cBase + 1];
      const rz = cellGeom[cBase + 2];
      const invArea = cellGeom[cBase + 11];

      for (let k = 0; k < NUM_LEVELS; k++) {
        const idx = (c * NUM_LEVELS + k) * STATE3D_FLOATS;
        const lVxC = lap[idx + 0];
        const lVyC = lap[idx + 1];
        const lVzC = lap[idx + 2];
        const lThC = lap[idx + 3];
        const lQC = lap[idx + 4];

        let bVx = 0; let bVy = 0; let bVz = 0; let bTh = 0; let bQ = 0;
        for (let d = 0; d < 4; d++) {
          const nb = neighborIdx[c * 4 + d];
          const wLap = cellGeom[cBase + 16 + d * 4 + 3];
          const nbBase = nb * CELL_GEOM_FLOATS;
          const nrx = cellGeom[nbBase + 0];
          const nry = cellGeom[nbBase + 1];
          const nrz = cellGeom[nbBase + 2];
          const nbIdx = (nb * NUM_LEVELS + k) * STATE3D_FLOATS;
          const nvx = lap[nbIdx + 0];
          const nvy = lap[nbIdx + 1];
          const nvz = lap[nbIdx + 2];
          const den = 1.0 + nrx * rx + nry * ry + nrz * rz;
          const fac = den > 1e-12 ? (nvx * rx + nvy * ry + nvz * rz) / den : 0.0;
          const ptVx = nvx - fac * (nrx + rx);
          const ptVy = nvy - fac * (nry + ry);
          const ptVz = nvz - fac * (nrz + rz);

          bVx += wLap * (ptVx - lVxC);
          bVy += wLap * (ptVy - lVyC);
          bVz += wLap * (ptVz - lVzC);
          bTh += wLap * (lap[nbIdx + 3] - lThC);
          bQ += wLap * (lap[nbIdx + 4] - lQC);
        }

        let vx = s3[idx + 0] - coeff * (bVx * invArea);
        let vy = s3[idx + 1] - coeff * (bVy * invArea);
        let vz = s3[idx + 2] - coeff * (bVz * invArea);
        const vRad = vx * rx + vy * ry + vz * rz;
        vx -= vRad * rx;
        vy -= vRad * ry;
        vz -= vRad * rz;

        s3[idx + 0] = vx;
        s3[idx + 1] = vy;
        s3[idx + 2] = vz;
        s3[idx + 3] = Math.max(160.0, Math.min(750.0, s3[idx + 3] - coeff * (bTh * invArea)));
        s3[idx + 4] = Math.max(0.0, s3[idx + 4] - 0.5 * coeff * (bQ * invArea));
      }
    }
  }

  /**
   * Column Physics Pass (Interactive Radiation, Charnock/WISHE Bulk Fluxes, 12-Level Implicit PBL,
   * Condensation, Exact-LCL Entraining Deep & Capped Shallow Convection + CAPE/CIN, Slab Ocean/Land & Diagnostics).
   */
  public stepColumnPhysics(dtPhys: number): void {
    const { numCells, cellGeom, neighborIdx } = this.grid;
    const s3 = this.state3dSlots[0];
    const s2 = this.surf2dSlots[0];
    const diag = this.diag2d;

    const sun = computeSunDirection(this.simTimeSec, this.params);
    const sinDecl = Math.sin(sun.declRad);
    const cosDecl = Math.cos(sun.declRad);

    // Ocean base seasonal mixed-layer depth vs. deep storm mixed-layer depth (~42 m)
    const hOceanBase = this.params.oceanMixedLayerM;
    const hOceanStorm = Math.max(hOceanBase, 42.0);
    const cLand = 7.5e5; // ~0.35 m diurnal soil skin depth -> crisp 7-11 K diurnal swing peaking ~14:30-15:30 LST
    const wMaxSoil = 150.0; // kg/m^2 (= 150 mm water bucket)

    // Pre-pass: gentle ocean-only horizontal heat diffusion (prevents polar freeze without flattening baroclinicity)
    const yearScale = 365.25 / Math.max(20.0, this.params.yearDays);
    const kOceanDiff = 0.45e5 * yearScale;
    const maxDiffStep = 0.15 * this.grid.minDxM * this.grid.minDxM / Math.max(1.0, dtPhys);
    const kOcnSafe = Math.min(kOceanDiff, maxDiffStep);

    for (let c = 0; c < numCells; c++) {
      const cBase = c * CELL_GEOM_FLOATS;
      const lf = cellGeom[cBase + 13];
      if (lf > 0.5) {
        this.oceanTempScratch[c] = 0.0;
        continue;
      }
      const tsC = s2[c * SURF2D_FLOATS + 1];
      const invArea = cellGeom[cBase + 11];
      let lapT = 0.0;
      for (let d = 0; d < 4; d++) {
        const nb = neighborIdx[c * 4 + d];
        if (cellGeom[nb * CELL_GEOM_FLOATS + 13] <= 0.5) {
          const wLap = cellGeom[cBase + 16 + d * 4 + 3];
          lapT += wLap * (s2[nb * SURF2D_FLOATS + 1] - tsC);
        }
      }
      this.oceanTempScratch[c] = kOcnSafe * lapT * invArea; // K/s
    }

    // Per-column physics arrays (small K=12 buffers, matching WGSL registers)
    const pHalf = new Float64Array(NUM_LEVELS + 1);
    const pMid = new Float64Array(NUM_LEVELS);
    const dp = new Float64Array(NUM_LEVELS);
    const T = new Float64Array(NUM_LEVELS);
    const q = new Float64Array(NUM_LEVELS);
    const vx = new Float64Array(NUM_LEVELS);
    const vy = new Float64Array(NUM_LEVELS);
    const vz = new Float64Array(NUM_LEVELS);
    const exner = new Float64Array(NUM_LEVELS);
    const zMid = new Float64Array(NUM_LEVELS);
    const cloudLvl = new Float64Array(NUM_LEVELS);
    const prevCloud = new Float64Array(NUM_LEVELS);
    const dTauLayer = new Float64Array(NUM_LEVELS);
    const downLw = new Float64Array(NUM_LEVELS + 1);
    const upLw = new Float64Array(NUM_LEVELS + 1);
    const tEnt = new Float64Array(NUM_LEVELS);
    const qEnt = new Float64Array(NUM_LEVELS);
    // Tridiagonal solver scratch (K = 12)
    const triA = new Float64Array(NUM_LEVELS);
    const triB = new Float64Array(NUM_LEVELS);
    const triC = new Float64Array(NUM_LEVELS);
    const triD = new Float64Array(NUM_LEVELS);
    const kDiffRate = new Float64Array(NUM_LEVELS - 1);
    const thArr = new Float64Array(NUM_LEVELS);

    for (let c = 0; c < numCells; c++) {
      const cBase = c * CELL_GEOM_FLOATS;
      const rx = cellGeom[cBase + 0];
      const ry = cellGeom[cBase + 1];
      const rz = cellGeom[cBase + 2];
      const sinLat = cellGeom[cBase + 7];
      const cosLat = Math.sqrt(Math.max(1e-8, 1.0 - sinLat * sinLat));
      const elev = cellGeom[cBase + 12];
      const landFrac = cellGeom[cBase + 13];
      const baseAlbedo = cellGeom[cBase + 14];
      const baseZ0 = cellGeom[cBase + 15];

      const s2Idx = c * SURF2D_FLOATS;
      const ps = s2[s2Idx + 0];
      let Ts = s2[s2Idx + 1];
      let ws = s2[s2Idx + 2];

      // Unpack column
      for (let k = 0; k < NUM_LEVELS; k++) {
        const idx = (c * NUM_LEVELS + k) * STATE3D_FLOATS;
        const geom = levelPressureGeometry(ps, k);
        pHalf[k] = geom.pTop;
        pMid[k] = geom.pMid;
        dp[k] = geom.dp;
        exner[k] = Math.pow(Math.max(1e-6, geom.pMid / P_REF), KAPPA);

        vx[k] = s3[idx + 0];
        vy[k] = s3[idx + 1];
        vz[k] = s3[idx + 2];
        T[k] = Math.max(160.0, Math.min(360.0, s3[idx + 3] * exner[k]));
        q[k] = Math.max(0.0, s3[idx + 4]);
        prevCloud[k] = Math.max(0.0, Math.min(1.0, s3[idx + 7]));
      }
      pHalf[NUM_LEVELS] = ps;

      // Hydrostatic heights AGL zMid[k] (bottom-up)
      let zHalf = 0.0;
      for (let k = NUM_LEVELS - 1; k >= 0; k--) {
        const Tv = T[k] * (1.0 + 0.608 * q[k]);
        const dZ = ((R_DRY * Tv) / GRAVITY) * Math.log(pHalf[k + 1] / Math.max(1.0, pHalf[k]));
        zMid[k] = zHalf + 0.5 * dZ;
        zHalf += dZ;
      }

      // Diagnostic layer clouds (smooth subgrid RH curve + synoptic ascent/subsidence modulation
      // + decaying convective anvil memory)
      for (let k = 0; k < NUM_LEVELS; k++) {
        let cf = 0.0;
        if (k >= 2) {
          const qs = saturationSpecificHumidity(T[k], pMid[k]);
          const rh = q[k] / Math.max(1e-6, qs);
          const omegaK = s3[(c * NUM_LEVELS + k) * STATE3D_FLOATS + 6];

          let rhCrit = 0.70;
          if (k >= 5 && k <= 8) {
            rhCrit = 0.76;
          } else if (k >= 9 && k <= 10) {
            rhCrit = 0.82;
          } else if (k === 11) {
            rhCrit = 0.94;
          }

          const rhCloud = Math.max(0.0, Math.min(1.0, (rh - rhCrit) / (1.0 - rhCrit)));
          const baseCf = rhCloud * Math.sqrt(rhCloud);

          if (k <= 4) {
            // Upper-tropospheric cirrus: gentler omega scaling + decaying deep convective anvil memory
            const liftH = Math.max(0.0, Math.min(1.0, (-omegaK + 0.015) / 0.045));
            const sLiftH = liftH * liftH * (3.0 - 2.0 * liftH);
            const dynH = 0.28 + 0.72 * sLiftH;
            cf = Math.min(1.0, baseCf * dynH);
            cf = Math.max(cf, 0.60 * prevCloud[k]);
          } else {
            // Mid/low stratiform & shallow cumulus: smooth ascent/subsidence modulation
            const liftM = Math.max(0.0, Math.min(1.0, (-omegaK + 0.035) / 0.095));
            const sLiftM = liftM * liftM * (3.0 - 2.0 * liftM);
            const dynFloor = k >= 9 ? 0.07 : 0.03;
            const dynM = dynFloor + (1.0 - dynFloor) * sLiftM;
            cf = Math.min(1.0, baseCf * dynM);
          }
        }
        cloudLvl[k] = cf;
      }

      // 3-deck maximum-random overlap (High: k=2..4, Mid: k=5..8, Low: k=9..11)
      let cloudHigh = Math.max(cloudLvl[2], cloudLvl[3], cloudLvl[4]);
      let cloudMid = Math.max(cloudLvl[5], cloudLvl[6], cloudLvl[7], cloudLvl[8]);
      let cloudLow = Math.max(cloudLvl[9], cloudLvl[10], cloudLvl[11]);
      let colCloud = 1.0 - (1.0 - cloudLow) * (1.0 - cloudMid) * (1.0 - cloudHigh);

      // --- 1. Insolation (24h rotating sun OR diurnal-mean) ---
      let cosZ: number;
      if (this.params.diurnalCycle) {
        cosZ = Math.max(0.0, rx * sun.sunX + ry * sun.sunY + rz * sun.sunZ);
      } else {
        const tanProd = -(sinLat / cosLat) * (sinDecl / Math.max(1e-6, cosDecl));
        const cosH0 = Math.max(-1.0, Math.min(1.0, tanProd));
        const H0 = Math.acos(cosH0);
        cosZ = Math.max(0.0, (H0 * sinLat * sinDecl + cosLat * cosDecl * Math.sin(H0)) / Math.PI);
      }
      const sToa = this.params.solarConstant * cosZ;

      // Surface albedo with smooth polar sea-ice transition
      let albedoSfc = baseAlbedo;
      if (landFrac < 0.5 && Ts < 271.5) {
        const iceFrac = Math.max(0.0, Math.min(1.0, (271.5 - Ts) / 4.5));
        albedoSfc = baseAlbedo + iceFrac * (0.50 - baseAlbedo);
      } else if (landFrac >= 0.5 && Ts < 271.0) {
        const snowFrac = Math.max(0.0, Math.min(1.0, (271.0 - Ts) / 6.0));
        albedoSfc = Math.max(albedoSfc, baseAlbedo + snowFrac * (0.55 - baseAlbedo));
      }

      // --- 2. Interactive 2-Stream Gray SW & Layer-by-Layer Water-Vapor + Cloud LW Radiation ---
      const cloudSwEff =
        1.0 - (1.0 - 0.90 * cloudLow) * (1.0 - 0.78 * cloudMid) * (1.0 - 0.52 * cloudHigh);
      const atmReflect = 0.08 + 0.37 * cloudSwEff;
      const swTop = sToa * (1.0 - atmReflect);
      const tauSw0 = 0.22;
      let swPrev = swTop;
      for (let k = 0; k < NUM_LEVELS; k++) {
        const sigBot = pHalf[k + 1] / ps;
        const swBot = swTop * Math.exp(-tauSw0 * sigBot * sigBot);
        const qSw = (GRAVITY / (CP_DRY * dp[k])) * (swPrev - swBot);
        T[k] += dtPhys * qSw;
        swPrev = swBot;
      }
      const swSfcAbsorbed = (1.0 - albedoSfc) * swPrev;

      for (let k = 0; k < NUM_LEVELS; k++) {
        const sigMid = pMid[k] / ps;
        const dSig = dp[k] / ps;
        const dTauDry = (0.76 + 1.00 * sigMid * sigMid * sigMid) * dSig;
        const wLayer = (q[k] * dp[k]) / GRAVITY;
        const dTauWv = 0.072 * wLayer * (0.55 + 1.45 * sigMid);
        const dTauCld = k >= 2 && k <= 10 ? 1.25 * cloudLvl[k] : 0.0;
        dTauLayer[k] = Math.max(0.0, Math.min(6.0, dTauDry + dTauWv + dTauCld));
      }

      // Downward LW sweep (TOA -> surface)
      downLw[0] = 0.0;
      for (let k = 0; k < NUM_LEVELS; k++) {
        const trans = Math.exp(-dTauLayer[k]);
        const tk2 = T[k] * T[k];
        const B = STEFAN_BOLTZMANN * tk2 * tk2;
        downLw[k + 1] = downLw[k] * trans + B * (1.0 - trans);
      }
      // Upward LW sweep (surface -> TOA)
      const ts2 = Ts * Ts;
      upLw[NUM_LEVELS] = STEFAN_BOLTZMANN * ts2 * ts2;
      for (let k = NUM_LEVELS - 1; k >= 0; k--) {
        const trans = Math.exp(-dTauLayer[k]);
        const tk2 = T[k] * T[k];
        const B = STEFAN_BOLTZMANN * tk2 * tk2;
        upLw[k] = upLw[k + 1] * trans + B * (1.0 - trans);
      }
      for (let k = 0; k < NUM_LEVELS; k++) {
        const netRad = (upLw[k + 1] - upLw[k]) + (downLw[k] - downLw[k + 1]);
        T[k] = Math.max(160.0, Math.min(360.0, T[k] + dtPhys * (GRAVITY / (CP_DRY * dp[k])) * netRad));
      }

      // --- 3. Realistic Charnock Marine Fluxes (WISHE-ready Ck/Cd) & 12-Level Implicit PBL ---
      const kSfc = LEVEL_SFC;
      const zSfc = Math.max(35.0, zMid[kSfc]);
      const vSfcMag = Math.hypot(vx[kSfc], vy[kSfc], vz[kSfc]);
      const vEff = Math.hypot(vSfcMag, 1.5);

      // True Charnock ocean roughness with Powell/Donelan gale-force saturation cap
      const z0 =
        landFrac < 0.5
          ? Math.max(0.00012, Math.min(0.0016, 0.00012 + 2.4e-6 * vSfcMag * vSfcMag))
          : baseZ0;
      const lnZ = Math.log(zSfc / z0);
      const cdNeutral = (0.4 / lnZ) * (0.4 / lnZ);

      // Bulk Richardson number for atmospheric stability
      const exnerSfc = Math.pow(Math.max(1e-6, ps / P_REF), KAPPA);
      const thSfcAir = T[kSfc] / exner[kSfc];
      const thGround = Ts / exnerSfc;
      const qSatSfc = saturationSpecificHumidity(Ts, ps);
      const thvAir = thSfcAir * (1.0 + 0.608 * q[kSfc]);
      const thvGround = thGround * (1.0 + 0.608 * qSatSfc);
      const riBulk = ((GRAVITY * zSfc) / Math.max(200.0, thvAir)) * ((thvAir - thvGround) / (vEff * vEff));

      let stabDrag: number;
      let stabHeat: number;
      if (riBulk < 0.0) {
        const absRi = -riBulk;
        stabDrag = Math.min(1.55, 1.0 + (3.2 * absRi) / (1.0 + 3.0 * Math.sqrt(absRi)));
        stabHeat = Math.min(2.10, 1.0 + (4.8 * absRi) / (1.0 + 3.0 * Math.sqrt(absRi)));
      } else {
        const dStab = 1.0 + 5.0 * riBulk;
        const sFac = Math.max(0.15, 1.0 / (dStab * dStab));
        stabDrag = sFac;
        stabHeat = sFac;
      }

      const cDrag = cdNeutral * stabDrag;
      // Over land, aerodynamic roughness for heat/moisture is ~0.1 * z0m (Garratt 1992 / ECMWF);
      // over ocean, keep WISHE-ready Ck/Cd = 1.12 in trades rising smoothly to ~1.34 in gales/TCs
      // via sea-spray enthalpy transfer as momentum drag saturates.
      let cHeat: number;
      if (landFrac >= 0.5) {
        const lnZh = lnZ + 2.302585;
        const cdHeatNeutral = (0.4 / lnZh) * (0.4 / lnZh);
        cHeat = Math.min(0.025, cdHeatNeutral * stabHeat);
      } else {
        const spT = Math.max(0.0, Math.min(1.0, (vSfcMag - 12.0) / 14.0));
        const sprayBoost = spT * spT * (3.0 - 2.0 * spT);
        const ckRatio = 1.12 + 0.22 * sprayBoost;
        cHeat = Math.min(0.025, ckRatio * cdNeutral * stabHeat);
      }
      const rhoSfc = ps / (R_DRY * Math.max(200.0, T[kSfc] * (1.0 + 0.608 * q[kSfc])));
      const evapBeta = landFrac < 0.5 ? 1.0 : Math.max(0.05, Math.min(1.0, ws / (0.45 * wMaxSoil)));

      const massSfc = dp[kSfc] / GRAVITY; // kg/m^2
      const dragRate = (rhoSfc * cDrag * vEff) / massSfc; // 1/s
      const heatRate = (rhoSfc * cHeat * vEff) / massSfc; // 1/s
      const evapRate = (rhoSfc * cHeat * evapBeta * vEff) / massSfc; // 1/s

      // Compute vertical eddy diffusivity Kz at interior interfaces k+1/2 (k = 0..10)
      for (let k = 0; k < kSfc; k++) {
        const dz = Math.max(80.0, zMid[k] - zMid[k + 1]);
        const zInt = 0.5 * (zMid[k] + zMid[k + 1]);
        const dVx = vx[k] - vx[k + 1];
        const dVy = vy[k] - vy[k + 1];
        const dVz = vz[k] - vz[k + 1];
        const shearSq = (dVx * dVx + dVy * dVy + dVz * dVz) / (dz * dz);

        const thvUp = (T[k] / exner[k]) * (1.0 + 0.608 * q[k]);
        const thvDn = (T[k + 1] / exner[k + 1]) * (1.0 + 0.608 * q[k + 1]);
        const nSq = ((GRAVITY / Math.max(200.0, 0.5 * (thvUp + thvDn))) * (thvUp - thvDn)) / dz;
        const ri = nSq / Math.max(1e-6, shearSq);

        const lMax = 150.0 * Math.exp(-zInt / 2000.0);
        const lMix = (0.4 * zInt) / (1.0 + (0.4 * zInt) / Math.max(5.0, lMax));
        let fRi: number;
        if (ri < 0.0) {
          fRi = Math.min(4.0, 1.0 - 12.0 * ri);
        } else {
          fRi = ri < 0.25 ? Math.pow(1.0 - 4.0 * ri, 2) : 0.0;
        }
        const kzBg = 0.06 + 0.24 * Math.exp(-zInt / 1800.0);
        const Kz = Math.min(120.0, lMix * lMix * Math.sqrt(shearSq + 1e-6) * fRi + kzBg);
        const rhoInt = pHalf[k + 1] / (R_DRY * Math.max(200.0, 0.5 * (T[k] + T[k + 1])));
        kDiffRate[k] = (rhoInt * Kz) / dz; // kg / (m^2 s)
      }

      // Helper to solve 12-level implicit backward-Euler tridiagonal diffusion in-place
      const solveTridiag = (
        arr: Float64Array,
        sfcRate: number,
        sfcTarget: number,
      ): void => {
        for (let k = 0; k < NUM_LEVELS; k++) {
          const mK = dp[k] / GRAVITY;
          const upC = k > 0 ? (dtPhys * kDiffRate[k - 1]) / mK : 0.0;
          const dnC = k < kSfc ? (dtPhys * kDiffRate[k]) / mK : 0.0;
          const sfcC = k === kSfc ? dtPhys * sfcRate : 0.0;
          triA[k] = -upC;
          triB[k] = 1.0 + upC + dnC + sfcC;
          triC[k] = -dnC;
          triD[k] = arr[k] + sfcC * sfcTarget;
        }
        for (let k = 1; k < NUM_LEVELS; k++) {
          const w = triA[k] / triB[k - 1];
          triB[k] -= w * triC[k - 1];
          triD[k] -= w * triD[k - 1];
        }
        arr[kSfc] = triD[kSfc] / triB[kSfc];
        for (let k = kSfc - 1; k >= 0; k--) {
          arr[k] = (triD[k] - triC[k] * arr[k + 1]) / triB[k];
        }
      };

      solveTridiag(vx, dragRate, 0.0);
      solveTridiag(vy, dragRate, 0.0);
      solveTridiag(vz, dragRate, 0.0);
      for (let k = 0; k < NUM_LEVELS; k++) {
        const vr = vx[k] * rx + vy[k] * ry + vz[k] * rz;
        vx[k] -= vr * rx; vy[k] -= vr * ry; vz[k] -= vr * rz;
      }

      for (let k = 0; k < NUM_LEVELS; k++) thArr[k] = T[k] / exner[k];
      solveTridiag(thArr, heatRate, thGround);
      for (let k = 0; k < NUM_LEVELS; k++) T[k] = Math.max(160.0, Math.min(360.0, thArr[k] * exner[k]));

      const shFlux = CP_DRY * massSfc * heatRate * (thGround - thArr[kSfc]) * exnerSfc;

      solveTridiag(q, evapRate, qSatSfc);
      for (let k = 0; k < NUM_LEVELS; k++) q[k] = Math.max(0.0, q[k]);
      const evapMassFlux = massSfc * evapRate * (qSatSfc - q[kSfc]); // kg / (m^2 s)
      const lhFlux = L_VAPOR * evapMassFlux;

      // --- 4. Large-Scale Grid Condensation (2-step Newton saturation adjustment) ---
      let precipLs = 0.0; // kg / (m^2 s)
      for (let k = 0; k < NUM_LEVELS; k++) {
        let qs = saturationSpecificHumidity(T[k], pMid[k]);
        if (q[k] > qs) {
          for (let it = 0; it < 2; it++) {
            qs = saturationSpecificHumidity(T[k], pMid[k]);
            if (q[k] <= qs) break;
            const dqsDT = (L_VAPOR * qs) / (R_VAPOR * T[k] * T[k]);
            const dq = (q[k] - qs) / (1.0 + (L_VAPOR / CP_DRY) * dqsDT);
            q[k] -= dq;
            T[k] += (L_VAPOR / CP_DRY) * dq;
            precipLs += (dq * dp[k]) / (GRAVITY * dtPhys);
          }
        }
      }

      // --- 5a. Undiluted Exact-LCL Parcel Lift (Diagnostic CAPE / CIN) ---
      let tUndil = T[kSfc];
      let qUndil = q[kSfc];
      let cape = 0.0;
      let cinRaw = 0.0;
      let hasPositiveBuoy = false;

      for (let k = kSfc - 1; k >= 1; k--) {
        const [tL, qL] = liftParcelStep(tUndil, qUndil, pMid[k + 1], pMid[k]);
        tUndil = tL;
        qUndil = qL;

        const tvP = tUndil * (1.0 + 0.608 * qUndil);
        const tvE = T[k] * (1.0 + 0.608 * q[k]);
        const dLnLayer = Math.log(pHalf[k + 1] / Math.max(1.0, pHalf[k]));
        const buoy = R_DRY * (tvP - tvE) * dLnLayer;

        if (buoy > 0.0) {
          cape += buoy;
          hasPositiveBuoy = true;
        } else if (!hasPositiveBuoy) {
          cinRaw += -buoy;
        }
      }
      const cin = hasPositiveBuoy ? cinRaw : 0.0;

      // --- 5b. Entraining Plume Lift (baseline 0.18 km^-1 keeps subtropics dry; mild ---
      //         mesoscale shielding down to 0.11 km^-1 inside humid ascending tropical vortices)
      const omega500 = s3[(c * NUM_LEVELS + LEVEL_500) * STATE3D_FLOATS + 6];
      const omega700Cur = s3[(c * NUM_LEVELS + LEVEL_700) * STATE3D_FLOATS + 6];
      const omegaMid = 0.5 * (omega500 + omega700Cur);
      const rh500 = q[LEVEL_500] / Math.max(1e-6, saturationSpecificHumidity(T[LEVEL_500], pMid[LEVEL_500]));
      const rh700 = q[LEVEL_700] / Math.max(1e-6, saturationSpecificHumidity(T[LEVEL_700], pMid[LEVEL_700]));
      const rhMid = 0.5 * (rh500 + rh700);
      const shHum = Math.max(0.0, Math.min(1.0, (rhMid - 0.58) / 0.28));
      const shLift = Math.max(0.0, Math.min(1.0, (-omegaMid - 0.005) / 0.075));
      const epsEnt = 0.18e-3 - 0.07e-3 * shHum * shLift;

      tEnt[kSfc] = T[kSfc];
      qEnt[kSfc] = q[kSfc];
      let capeEnt = 0.0;
      let cinEntRaw = 0.0;
      let hasEntPos = false;
      let lnbEnt = kSfc;

      for (let k = kSfc - 1; k >= 1; k--) {
        const [tLift, qLift] = liftParcelStep(tEnt[k + 1], qEnt[k + 1], pMid[k + 1], pMid[k]);
        const dz = Math.max(80.0, zMid[k] - zMid[k + 1]);
        const lam = 1.0 - Math.exp(-epsEnt * dz);
        let tMix = (1.0 - lam) * tLift + lam * T[k];
        let qMix = (1.0 - lam) * qLift + lam * q[k];
        const qsMix = saturationSpecificHumidity(tMix, pMid[k]);
        if (qMix > qsMix) {
          const dqsDT = (L_VAPOR * qsMix) / (R_VAPOR * tMix * tMix);
          const dq = (qMix - qsMix) / (1.0 + (L_VAPOR / CP_DRY) * dqsDT);
          qMix -= dq;
          tMix += (L_VAPOR / CP_DRY) * dq;
        }
        tEnt[k] = tMix;
        qEnt[k] = qMix;

        const tvP = tMix * (1.0 + 0.608 * qMix);
        const tvE = T[k] * (1.0 + 0.608 * q[k]);
        const dLnLayer = Math.log(pHalf[k + 1] / Math.max(1.0, pHalf[k]));
        const buoy = R_DRY * (tvP - tvE) * dLnLayer;

        if (buoy > 0.0) {
          capeEnt += buoy;
          hasEntPos = true;
          lnbEnt = k;
        } else if (!hasEntPos) {
          cinEntRaw += -buoy;
        } else if (buoy < -15.0) {
          break;
        }
      }
      const cinEnt = hasEntPos ? cinEntRaw : 9999.0;

      // --- 5c. Deep Precipitating Convection with Detrainment Pre-Conditioning, Top-Heavy ---
      //         Warm-Core Heating & Scale-Aware Core Saturation Preservation vs. Shallow Cumulus
      let precipConv = 0.0;
      let didDeep = false;

      if (capeEnt > 35.0 && lnbEnt <= 5 && cinEnt < 110.0) {
        const cinGate = Math.exp(-cinEnt / 45.0);
        // Smooth ascent factor [0..1] across -omegaMid = 0.01 -> 0.12 Pa/s:
        //  - Ambient air: tau = 3.0 hr, rhTarget ~ 0.80, qTgtSfc = 0.84 (Earth-like T2m & CAPE cap)
        //  - Ascending vortex core: tau -> 75 min, rhTarget -> 0.92, qTgtSfc -> 0.92 (preserves high
        //    WISHE boundary-layer theta_e and near-saturated moist-adiabatic eyewall ascent!)
        const coreT = Math.max(0.0, Math.min(1.0, (-omegaMid - 0.01) / 0.11));
        const coreFrac = coreT * coreT * (3.0 - 2.0 * coreT);
        const tauDeep = 10800.0 - 6300.0 * coreFrac; // 10800 s (3 hr) -> 4500 s (75 min)
        const alphaDeep = (1.0 - Math.exp(-dtPhys / tauDeep)) * cinGate;

        let posQ = 0.0;
        let negQ = 0.0;
        let sumCpMw = 0.0;
        for (let k = lnbEnt; k < kSfc; k++) {
          const mK = dp[k] / GRAVITY;
          const rhAmb = k <= 4 ? 0.78 : k <= 8 ? 0.80 : 0.83;
          const rhTarget = rhAmb + (0.92 - rhAmb) * coreFrac;
          const qTgt = rhTarget * saturationSpecificHumidity(T[k], pMid[k]);
          const eDiff = L_VAPOR * (q[k] - qTgt) * mK;
          if (eDiff >= 0.0) {
            posQ += eDiff;
          } else {
            negQ += -eDiff;
          }

          // Top-heavy buoyancy-weighted vertical heating (peaks in 250-450 hPa upper trop where
          // hydrostatic pressure falls and k=2 outflow gain maximum leverage per Joule)
          const dTBuoy = Math.max(0.0, tEnt[k] - T[k]);
          const topBoost = 1.0 + 0.65 * Math.max(0.0, 1.0 - pMid[k] / ps);
          const wk = dTBuoy * topBoost + (k <= 7 ? 0.15 : 0.05);
          sumCpMw += CP_DRY * mK * wk;
        }

        // Export excess subcloud moisture upward into free-tropospheric latent heating without
        // heating k=11; inside ascending cores rhSfcTgt -> 0.92 preserves high eyewall theta_e
        const mSfcC = dp[kSfc] / GRAVITY;
        const rhSfcTgt = 0.84 + 0.08 * coreFrac;
        const qTgtSfc = rhSfcTgt * saturationSpecificHumidity(T[kSfc], pMid[kSfc]);
        const dqSfcEx = Math.max(0.0, q[kSfc] - qTgtSfc);
        const sfcExportFrac = 0.60;
        const dESfcRate = sfcExportFrac * L_VAPOR * dqSfcEx * mSfcC;
        const posQTot = posQ + dESfcRate;

        // Capped mid-level detrainment moistening: dry mid-tropospheric layers are moistened
        // using at most 40% of available excess moisture so developing tropical waves precipitate,
        // pre-condition the 300-400 km vortex envelope, and strictly conserve column MSE & water!
        const detrainScale = negQ > 1e-6 ? Math.min(1.0, (0.40 * posQTot) / negQ) : 0.0;
        const deltaQTot = posQTot - detrainScale * negQ;

        if (deltaQTot > 0.0 && sumCpMw > 0.0) {
          const rawScale = deltaQTot / sumCpMw;
          const effScale = Math.min(rawScale, 1.8);
          const alphaQ = alphaDeep * (effScale / rawScale);
          for (let k = lnbEnt; k < kSfc; k++) {
            const rhAmb = k <= 4 ? 0.78 : k <= 8 ? 0.80 : 0.83;
            const rhTarget = rhAmb + (0.92 - rhAmb) * coreFrac;
            const qTgt = rhTarget * saturationSpecificHumidity(T[k], pMid[k]);
            const dTBuoy = Math.max(0.0, tEnt[k] - T[k]);
            const topBoost = 1.0 + 0.65 * Math.max(0.0, 1.0 - pMid[k] / ps);
            const wk = dTBuoy * topBoost + (k <= 7 ? 0.15 : 0.05);
            T[k] = Math.max(160.0, Math.min(360.0, T[k] + alphaDeep * effScale * wk));
            const dqK = qTgt - q[k];
            const qStep = dqK <= 0.0 ? alphaQ * dqK : alphaQ * detrainScale * dqK;
            q[k] = Math.max(0.0, q[k] + qStep);
          }
          q[kSfc] = Math.max(0.0, q[kSfc] - sfcExportFrac * alphaQ * dqSfcEx);
          precipConv = (alphaQ * deltaQTot) / (L_VAPOR * dtPhys);
          didDeep = true;
        }
      }

      if (!didDeep && hasEntPos && lnbEnt < kSfc) {
        const kTopSh = Math.max(lnbEnt, LEVEL_SHALLOW_TOP);
        const rhSh = 0.78;
        const alphaSh = 0.45 * (1.0 - Math.exp(-dtPhys / 10800.0));

        let deltaH = 0.0;
        let sumCpM = 0.0;
        let sumM = 0.0;
        let sumQdiff = 0.0;
        for (let k = kTopSh; k <= kSfc; k++) {
          const mK = dp[k] / GRAVITY;
          const qTgt = rhSh * saturationSpecificHumidity(tEnt[k], pMid[k]);
          deltaH += CP_DRY * (tEnt[k] - T[k]) * mK;
          sumCpM += CP_DRY * mK;
          sumQdiff += (qTgt - q[k]) * mK;
          sumM += mK;
        }
        if (deltaH > 0.0 && sumCpM > 0.0) {
          const shiftQ = sumQdiff / Math.max(1.0, sumM);
          const shiftT = -deltaH / sumCpM;
          for (let k = kTopSh; k <= kSfc; k++) {
            const qTgt = rhSh * saturationSpecificHumidity(tEnt[k], pMid[k]) - shiftQ;
            T[k] += alphaSh * (tEnt[k] + shiftT - T[k]);
            q[k] = Math.max(0.0, q[k] + alphaSh * (qTgt - q[k]));
          }
          // Cloud-top entrainment drying across trade inversion (kTopSh - 1 <-> kTopSh),
          // gated to humid cumulus tops (rhTop > 0.78) so dry continents stay cloud-free aloft
          if (kTopSh > 1) {
            const kAbv = kTopSh - 1;
            const rhTop = q[kTopSh] / Math.max(1e-6, saturationSpecificHumidity(T[kTopSh], pMid[kTopSh]));
            const rhAbv = q[kAbv] / Math.max(1e-6, saturationSpecificHumidity(T[kAbv], pMid[kAbv]));
            if (rhTop > 0.78 && rhAbv < 0.72) {
              const entGate = Math.max(0.0, Math.min(1.0, (rhTop - 0.78) / 0.22));
              const mAbv = dp[kAbv] / GRAVITY;
              const mTop = dp[kTopSh] / GRAVITY;
              const dM = 0.10 * entGate * alphaSh * Math.min(mAbv, mTop);
              const thAbv = T[kAbv] / exner[kAbv];
              const thTop = T[kTopSh] / exner[kTopSh];
              const dTh = thAbv - thTop;
              const dQ = q[kAbv] - q[kTopSh];
              T[kAbv] = Math.max(160.0, Math.min(360.0, (thAbv - (dM / mAbv) * dTh) * exner[kAbv]));
              T[kTopSh] = Math.max(160.0, Math.min(360.0, (thTop + (dM / mTop) * dTh) * exner[kTopSh]));
              q[kAbv] = Math.max(0.0, q[kAbv] - (dM / mAbv) * dQ);
              q[kTopSh] = Math.max(0.0, q[kTopSh] + (dM / mTop) * dQ);
            }
          }
        }
      }

      // --- 6. Surface Thermal Integration (Prognostic Mixed-Layer Ocean / Land) & Soil Moisture Bucket ---
      const totalPrecip = Math.max(0.0, precipLs + precipConv); // kg/(m^2 s) = mm/s
      const netSfcFlux = swSfcAbsorbed + downLw[NUM_LEVELS] - upLw[NUM_LEVELS] - shFlux - lhFlux;
      let cSfc = cLand;
      if (landFrac < 0.5) {
        // Pure wind-stress mixed-layer deepening (Kraus-Turner, asymmetric 8h deepen / 36h shoal):
        // Keeps short-year seasonal depth in calm trades & light-wind ITCZ (exact seasonal ITCZ lag),
        // while deepening smoothly to ~42 m under spinning tropical storms & gales (vSfc > 9.5 m/s)
        // so storms do not rapidly chill their own warm pool, with zero diurnal bias.
        const wWindT = Math.max(0.0, Math.min(1.0, (vSfcMag - 9.5) / 10.5));
        const wWind = wWindT * wWindT * (3.0 - 2.0 * wWindT);
        const hTarget = hOceanBase + (hOceanStorm - hOceanBase) * wWind;
        let hMix = this.oceanMixDepth[c];
        if (hMix < 1.0) hMix = hOceanBase;
        const tauMix = hTarget >= hMix ? 28800.0 : 129600.0;
        hMix = hMix + (1.0 - Math.exp(-dtPhys / tauMix)) * (hTarget - hMix);
        hMix = Math.max(hOceanBase, Math.min(hOceanStorm, hMix));
        this.oceanMixDepth[c] = hMix;
        cSfc = RHO_WATER * CP_WATER * hMix;
      }
      const dTsDt = netSfcFlux / cSfc + (landFrac < 0.5 ? this.oceanTempScratch[c] : 0.0);
      Ts = Math.max(225.0, Math.min(335.0, Ts + dtPhys * dTsDt));

      if (landFrac >= 0.5) {
        ws = Math.max(0.0, Math.min(wMaxSoil, ws + dtPhys * (totalPrecip - evapMassFlux)));
      } else {
        ws = wMaxSoil;
      }

      // Update layer clouds with active deep convective tower / anvil cloud
      // (including resolved saturated convective eyewalls where cape > 250 J/kg)
      const tropPrecip = precipConv + (cape > 250.0 ? precipLs : 0.0);
      const convCloud = Math.max(0.0, Math.min(0.95, (tropPrecip * 86400.0 - 1.5) / 22.0));
      if ((didDeep || (cape > 250.0 && precipLs > 0.0)) && convCloud > 0.0) {
        const kCloudTop = didDeep ? lnbEnt : Math.min(lnbEnt, 3);
        const kAnvilBot = Math.min(5, kCloudTop + 2);
        for (let k = kCloudTop; k <= 9; k++) {
          if (k >= 2) {
            const wC = k <= kAnvilBot ? 1.0 : 0.65;
            cloudLvl[k] = Math.max(cloudLvl[k], convCloud * wC);
          }
        }
      }
      cloudHigh = Math.max(cloudLvl[2], cloudLvl[3], cloudLvl[4]);
      cloudMid = Math.max(cloudLvl[5], cloudLvl[6], cloudLvl[7], cloudLvl[8]);
      cloudLow = Math.max(cloudLvl[9], cloudLvl[10], cloudLvl[11]);
      colCloud = 1.0 - (1.0 - cloudLow) * (1.0 - cloudMid) * (1.0 - cloudHigh);

      // Write back updated column state
      s2[s2Idx + 1] = Ts;
      s2[s2Idx + 2] = ws;
      s2[s2Idx + 3] = totalPrecip;

      for (let k = 0; k < NUM_LEVELS; k++) {
        const idx = (c * NUM_LEVELS + k) * STATE3D_FLOATS;
        s3[idx + 0] = vx[k];
        s3[idx + 1] = vy[k];
        s3[idx + 2] = vz[k];
        s3[idx + 3] = Math.max(160.0, Math.min(750.0, T[k] / exner[k]));
        s3[idx + 4] = Math.max(0.0, Math.min(0.06, q[k]));
        s3[idx + 7] = cloudLvl[k];
      }

      // --- 7. Sailing & Subgrid Thunderstorm Diagnostics ---
      const r10 = Math.max(0.42, Math.min(0.90, Math.log(10.0 / z0) / Math.log(zSfc / z0)));
      const u10x = vx[kSfc] * r10;
      const u10y = vy[kSfc] * r10;
      const u10z = vz[kSfc] * r10;

      const t2m = 0.65 * T[kSfc] + 0.35 * Ts;
      const tMeanRef = Math.max(255.0, t2m + 0.00325 * elev);
      const mslp = ps * Math.exp((GRAVITY * elev) / (R_DRY * tMeanRef));

      const shX = vx[LEVEL_SHEAR_TOP] - vx[kSfc];
      const shY = vy[LEVEL_SHEAR_TOP] - vy[kSfc];
      const shZ = vz[LEVEL_SHEAR_TOP] - vz[kSfc];
      const deepShear = Math.hypot(shX, shY, shZ);
      const v500Mag = Math.hypot(vx[LEVEL_500], vy[LEVEL_500], vz[LEVEL_500]);
      const omega700 = s3[(c * NUM_LEVELS + LEVEL_700) * STATE3D_FLOATS + 6];

      // Subgrid thunderstorm / convective squall intensity index [0..1]
      const precipMmDay = totalPrecip * 86400.0;
      const fCape = Math.min(1.4, Math.max(0.0, (cape - 180.0) / 1600.0));
      const fCin = Math.exp(-cin / 120.0);
      const fLift = Math.min(
        1.5,
        0.10 + Math.max(0.0, -omega700) / 0.09 + (tropPrecip * 86400.0) / 22.0,
      );
      const fShear = 0.78 + 0.018 * Math.min(35.0, deepShear);
      const stormIdx = Math.max(0.0, Math.min(1.0, fCape * fCin * fLift * fShear));
      const gustBoostMs = stormIdx * Math.min(20.0, 0.34 * Math.sqrt(2.0 * Math.max(0.0, cape)));

      const dBase = c * DIAG2D_FLOATS;
      diag[dBase + 0] = u10x;
      diag[dBase + 1] = u10y;
      diag[dBase + 2] = u10z;
      diag[dBase + 3] = mslp;

      diag[dBase + 4] = cape;
      diag[dBase + 5] = cin;
      diag[dBase + 6] = stormIdx;
      diag[dBase + 7] = precipMmDay;

      diag[dBase + 8] = colCloud;
      diag[dBase + 9] = deepShear;
      diag[dBase + 10] = v500Mag;
      diag[dBase + 11] = omega700;

      diag[dBase + 12] = t2m;
      diag[dBase + 13] = sToa;
      diag[dBase + 14] = gustBoostMs;
      // diag[dBase + 15] = pTendPaHr updated hourly
    }
  }

  /** Lightweight diagnostics update (for initial state & dry dynamical benchmarks) */
  public updateDiagnostics(): void {
    const { numCells, cellGeom } = this.grid;
    const s3 = this.state3dSlots[0];
    const s2 = this.surf2dSlots[0];
    const diag = this.diag2d;
    const sun = computeSunDirection(this.simTimeSec, this.params);
    const kSfc = NUM_LEVELS - 1;

    for (let c = 0; c < numCells; c++) {
      const cBase = c * CELL_GEOM_FLOATS;
      const rx = cellGeom[cBase + 0];
      const ry = cellGeom[cBase + 1];
      const rz = cellGeom[cBase + 2];
      const elev = cellGeom[cBase + 12];
      const landFrac = cellGeom[cBase + 13];
      const ps = s2[c * SURF2D_FLOATS + 0];
      const Ts = s2[c * SURF2D_FLOATS + 1];

      const idxSfc = (c * NUM_LEVELS + kSfc) * STATE3D_FLOATS;
      const idxMid = (c * NUM_LEVELS + LEVEL_500) * STATE3D_FLOATS;
      const idxUp = (c * NUM_LEVELS + LEVEL_SHEAR_TOP) * STATE3D_FLOATS;
      const idx700 = (c * NUM_LEVELS + LEVEL_700) * STATE3D_FLOATS;

      const r10 = landFrac < 0.5 ? 0.80 : 0.62;
      const vxS = s3[idxSfc + 0];
      const vyS = s3[idxSfc + 1];
      const vzS = s3[idxSfc + 2];
      const { pMid } = levelPressureGeometry(ps, kSfc);
      const tSfcAir = s3[idxSfc + 3] * Math.pow(pMid / P_REF, KAPPA);
      const t2m = 0.65 * tSfcAir + 0.35 * Ts;
      const mslp = ps * Math.exp((GRAVITY * elev) / (R_DRY * Math.max(220.0, t2m + 0.00325 * elev)));
      const cosZ = Math.max(0.0, rx * sun.sunX + ry * sun.sunY + rz * sun.sunZ);

      const dBase = c * DIAG2D_FLOATS;
      diag[dBase + 0] = vxS * r10;
      diag[dBase + 1] = vyS * r10;
      diag[dBase + 2] = vzS * r10;
      diag[dBase + 3] = mslp;
      diag[dBase + 9] = Math.hypot(s3[idxUp + 0] - vxS, s3[idxUp + 1] - vyS, s3[idxUp + 2] - vzS);
      diag[dBase + 10] = Math.hypot(s3[idxMid + 0], s3[idxMid + 1], s3[idxMid + 2]);
      diag[dBase + 11] = s3[idx700 + 6];
      diag[dBase + 12] = t2m;
      diag[dBase + 13] = this.params.solarConstant * cosZ;
    }
  }

  /** Compute global climate & dynamical telemetry summary */
  public computeSummary(): GlobalDiagnosticsSummary {
    return summarizeGlobalState(this.grid, this.surf2dSlots[0], this.diag2d, this.simTimeSec, this.params);
  }
}

/**
 * Shared summary analyzer usable by BOTH CPU and GPU solvers (from readback arrays).
 */
export function summarizeGlobalState(
  grid: CubedSphereGrid,
  surf2d: Float32Array,
  diag2d: Float32Array,
  simTimeSec: number,
  params: PlanetParams,
): GlobalDiagnosticsSummary {
  const { numCells, cellGeom, latRad, areaM2 } = grid;
  const sun = computeSunDirection(simTimeSec, params);

  let totalMass = 0;
  let totalArea = 0;
  let minMslp = Infinity;
  let maxMslp = -Infinity;
  let maxWindMs = 0;
  let tropMinMslp = Infinity;
  let tropMaxMslp = -Infinity;
  let tropMaxWindMs = 0;
  let hiMinMslp = Infinity;
  let hiMaxMslp = -Infinity;
  let hiMaxWindMs = 0;
  let sumT2mArea = 0;
  let maxCape = 0;
  let hasNonFinite = false;

  // Tropical precipitation-weighted centroid for ITCZ latitude (|lat| <= 28 deg)
  let itczNum = 0;
  let itczDen = 0;
  let tradeU = 0;
  let tradeArea = 0;
  let midU = 0;
  let midArea = 0;

  for (let c = 0; c < numCells; c++) {
    const area = areaM2[c];
    const ps = surf2d[c * SURF2D_FLOATS + 0];
    const dBase = c * DIAG2D_FLOATS;
    const u10x = diag2d[dBase + 0];
    const u10y = diag2d[dBase + 1];
    const u10z = diag2d[dBase + 2];
    const mslp = diag2d[dBase + 3];
    const cape = diag2d[dBase + 4];
    const precip = diag2d[dBase + 7];
    const t2m = diag2d[dBase + 12];

    if (!Number.isFinite(ps) || !Number.isFinite(u10x) || !Number.isFinite(mslp)) {
      hasNonFinite = true;
      continue;
    }

    totalMass += (ps * area) / GRAVITY;
    totalArea += area;
    if (mslp < minMslp) minMslp = mslp;
    if (mslp > maxMslp) maxMslp = mslp;

    const wMag = Math.hypot(u10x, u10y, u10z);
    if (wMag > maxWindMs) maxWindMs = wMag;
    if (cape > maxCape) maxCape = cape;
    sumT2mArea += t2m * area;

    // Zonal (eastward) component of 10 m wind
    const cBase = c * CELL_GEOM_FLOATS;
    const uEast = u10x * cellGeom[cBase + 4] + u10y * cellGeom[cBase + 5] + u10z * cellGeom[cBase + 6];
    const latDeg = (latRad[c] * 180.0) / Math.PI;
    const absLat = Math.abs(latDeg);

    if (absLat <= 30.0) {
      if (mslp < tropMinMslp) tropMinMslp = mslp;
      if (mslp > tropMaxMslp) tropMaxMslp = mslp;
      if (wMag > tropMaxWindMs) tropMaxWindMs = wMag;
    } else {
      if (mslp < hiMinMslp) hiMinMslp = mslp;
      if (mslp > hiMaxMslp) hiMaxMslp = mslp;
      if (wMag > hiMaxWindMs) hiMaxWindMs = wMag;
    }

    if (absLat <= 28.0) {
      // Weight ITCZ by squared precipitation (sharpens rainband centroid)
      const wP = precip * precip * area;
      itczNum += latDeg * wP;
      itczDen += wP;
    }
    if (absLat >= 6.0 && absLat <= 26.0) {
      tradeU += uEast * area;
      tradeArea += area;
    } else if (absLat >= 36.0 && absLat <= 58.0) {
      midU += uEast * area;
      midArea += area;
    }
  }

  return {
    simTimeSec,
    dayOfYear: sun.dayOfYear,
    hourOfDay: sun.hourOfDay,
    declDeg: (sun.declRad * 180.0) / Math.PI,
    totalMassKg: totalMass,
    minMslpHpa: minMslp / 100.0,
    maxMslpHpa: maxMslp / 100.0,
    maxWind10Kt: maxWindMs * 1.943844,
    tropicsMinMslpHpa: (Number.isFinite(tropMinMslp) ? tropMinMslp : minMslp) / 100.0,
    tropicsMaxMslpHpa: (Number.isFinite(tropMaxMslp) ? tropMaxMslp : maxMslp) / 100.0,
    tropicsMaxWind10Kt: tropMaxWindMs * 1.943844,
    highLatMinMslpHpa: (Number.isFinite(hiMinMslp) ? hiMinMslp : minMslp) / 100.0,
    highLatMaxMslpHpa: (Number.isFinite(hiMaxMslp) ? hiMaxMslp : maxMslp) / 100.0,
    highLatMaxWind10Kt: hiMaxWindMs * 1.943844,
    meanTemp2mC: sumT2mArea / Math.max(1.0, totalArea) - 273.15,
    maxCape,
    itczLatDeg: itczDen > 1e-6 ? itczNum / itczDen : 0.0,
    meanTradeU10Ms: tradeArea > 0 ? tradeU / tradeArea : 0.0,
    meanMidLatU10Ms: midArea > 0 ? midU / midArea : 0.0,
    hasNonFinite,
  };
}
