import { BuiltSailMesh } from '../geometry/sailplan';
import { quatRotateVec3 } from '../math/quat';
import {
  Vec3,
  v3Add,
  v3Cross,
  v3Dot,
  v3Len,
  v3Lerp,
  v3Normalize,
  v3Scale,
  v3Sub,
  vec3,
} from '../math/vec3';
import { MassProperties } from './mass';
import { BiCGSTABScratch, createBiCGSTABScratch, solveBiCGSTAB } from './panelHydroCpu';
import { RigidBodyState, getHullOriginWorld } from './rigidBody';

export const AIR_DENSITY = 1.225; // kg/m^3 at 15 deg C, sea level
const INV_4PI = 1 / (4 * Math.PI);
export const MAX_WAKE_RINGS = 384;
/** Fixed physical Vatistas (n=2) vortex-core radius (m) applied ONLY between distinct sails to guard filament crossings */
const INTER_SAIL_VATISTAS_CORE_M = 0.14;
/** Strictly short-range distance (m) below which nearly-coincident panels from distinct sails soften off-diagonal VLM coupling */
const COINCIDENT_PANEL_DIST_M = 0.12;

export interface WindConfig {
  /** True wind speed at 10 m reference height (m/s) */
  trueWindSpeed10: number;
  /**
   * True wind direction in world XY plane (rad) indicating where wind blows FROM:
   *   0 = wind from +X (headwind when heading +X)
   *   +pi/2 = wind from +Y (Port beam wind)
   *   pi = wind from -X (dead tailwind / run)
   */
  trueWindFromRad: number;
  /** Power-law atmospheric boundary layer exponent (0.14 = open ocean, 0 = uniform wind for tests) */
  shearExponent: number;
}

export function defaultWindConfig(speedMs = 8.2, fromDeg = 90): WindConfig {
  return {
    trueWindSpeed10: speedMs,
    trueWindFromRad: (fromDeg * Math.PI) / 180,
    shearExponent: 0.14,
  };
}

/**
 * Evaluate true wind velocity vector (m/s, direction wind blows TOWARD) at altitude z (m).
 */
export function evalTrueWindWorld(z: number, wind: WindConfig): Vec3 {
  if (wind.trueWindSpeed10 <= 1e-5) return vec3(0, 0, 0);
  const zClamped = Math.max(0.5, z);
  const shear = wind.shearExponent > 0 ? Math.pow(zClamped / 10.0, wind.shearExponent) : 1.0;
  const speed = wind.trueWindSpeed10 * shear;
  // Wind blowing FROM angle `fromRad` travels TOWARD `fromRad + pi` -> (-cos, -sin, 0)
  return vec3(-Math.cos(wind.trueWindFromRad) * speed, -Math.sin(wind.trueWindFromRad) * speed, 0);
}

export interface AeroVlmConfig {
  /** Include sea-surface mirror image across z = 0 (deck/waterplane endplate effect) */
  freeSurfaceMirror: boolean;
  /** Enable Kirchhoff post-stall & downwind bluff-body separation blending */
  enableStallSeparation: boolean;
  /** Enable multi-mast / multi-sail downwind viscous bluff wind-shadow blanketing */
  enableWindShadow: boolean;
  /** Include mast/spar/rigging parasitic windage drag */
  enableRigWindage: boolean;
  /** Enable Unsteady Free Vortex Wake (UVLM) convecting trailing vortex rings */
  enableFreeWake: boolean;
  /** Number of discrete free wake rows shed behind each trailing edge panel */
  freeWakeRows: number;
  /** Far-wake / steady trailing wake length (m) */
  wakeLength: number;
  /** BiCGSTAB max iterations */
  solverIterations: number;
}

export function defaultAeroVlmConfig(freeSurfaceMirror = true): AeroVlmConfig {
  return {
    freeSurfaceMirror,
    enableStallSeparation: true,
    enableWindShadow: true,
    enableRigWindage: true,
    enableFreeWake: true,
    freeWakeRows: 5,
    wakeLength: 80.0,
    solverIterations: 20,
  };
}

export interface WakeVortexRing {
  r0: Vec3;
  r1: Vec3;
  r2: Vec3;
  r3: Vec3;
  gamma: number;
  /** Desingularization core radius (m), grows gently downstream for viscous diffusion */
  core: number;
  sailIndex: number;
}

export interface SailWakeRibbon {
  /** Sequence of world-space trailing-vortex polyline points from leech downstream */
  points: Vec3[];
  gamma: number;
}

export interface AeroResult {
  /** Total aerodynamic force (sails + rig windage) in world space (N) */
  forceWorld: Vec3;
  /** Total aerodynamic torque about CG in world space (N*m) */
  torqueWorld: Vec3;
  /** Pure sail aerodynamic force (N) */
  sailForceWorld: Vec3;
  /** Mast & rigging parasitic windage force (N) */
  rigWindageForceWorld: Vec3;
  /** Per-panel signed pressure differential coefficient deltaCp = (F.n)/(q*A) for rendering */
  panelCp: Float32Array;
  /** Per-panel 3D world aerodynamic force + local apparent wind speed [fx, fy, fz, vAppMag] for Cloth FSI */
  panelForces: Float32Array;
  /** Solved vortex-ring circulations Gamma (m^2/s) */
  gammas: Float32Array;
  /** Mean apparent wind speed at 10 m height (m/s) */
  apparentWindSpeed: number;
  /** Mean apparent wind angle relative to ship bow (rad: 0 = bow, +pi/2 = from Port, -pi/2 = from Stbd) */
  apparentWindAngleRad: number;
  /** Mean attached-flow fraction across sails [0 = fully stalled/downwind, 1 = fully attached lift] */
  attachedFraction: number;
  /** Number of active sail panels */
  panelCount: number;
  /** Optional live 3D convecting UVLM wake ribbons for debug/flow visualization */
  wakeRibbons: SailWakeRibbon[];
}

export interface VlmPanelGeom {
  colloc: Vec3;
  boundMid: Vec3;
  boundVec: Vec3; // r0 - r3 (bound filament vector for Kutta-Joukowski)
  r0: Vec3;
  r1: Vec3;
  r2: Vec3;
  r3: Vec3;
  teFoot: Vec3;
  teHead: Vec3;
  normal: Vec3;
  chordDir: Vec3;
  area: number;
  chordLen: number;
  vAppColloc: Vec3;
  vAppBound: Vec3;
  sailIndex: number;
  upstreamPanel: number;
  isTrailingEdge: boolean;
}

/**
 * Shared Unsteady Free Vortex Wake (UVLM) state manager for both CPU and GPU VLM solvers.
 * Maintains discrete Lagrangian convecting trailing vortex rings behind every sail trailing edge,
 * capturing physical jib-mainsail slot interaction, multi-mast downwash, and unsteady shedding!
 */
export class SailFreeWakeManager {
  private numTe = 0;
  private numRows = 0;
  private reverseSquareSign = false;
  /** Per-TE strip: (numRows + 1) downstream stations, each storing (footPt, headPt) */
  private footPts: Vec3[][] = [];
  private headPts: Vec3[][] = [];
  /** Historical shed circulation for each discrete free wake row [teIdx][row] */
  private rowGammas: number[][] = [];
  private shedAccum = 0;
  private initialized = false;

  public reset(): void {
    this.initialized = false;
    this.numTe = 0;
    this.numRows = 0;
    this.footPts = [];
    this.headPts = [];
    this.rowGammas = [];
    this.shedAccum = 0;
  }

  /**
   * Build the active free-wake ring list + optional 3D ribbons for the current step,
   * and return the attached first-station endpoints so trailing-edge bound rings close seamlessly onto station 0.
   */
  public prepareStep(
    geoms: VlmPanelGeom[],
    prevGamma: Float32Array,
    wind: WindConfig,
    wakeDir: Vec3,
    wakeLen: number,
    rowsRequested: number,
    dt: number,
    reverseSquare: boolean,
  ): { wakeRings: WakeVortexRing[]; ribbons: SailWakeRibbon[]; teIndices: number[] } {
    const teIndices: number[] = [];
    for (let i = 0; i < geoms.length; i++) {
      if (geoms[i].isTrailingEdge) teIndices.push(i);
    }
    const nTe = teIndices.length;
    const nRows = Math.max(2, Math.min(6, rowsRequested));

    if (nTe === 0 || dt <= 1e-6) {
      return { wakeRings: [], ribbons: [], teIndices };
    }

    // Re-seed wake sheets cleanly if sail topology or square-sail tack orientation changed
    if (
      !this.initialized ||
      this.numTe !== nTe ||
      this.numRows !== nRows ||
      this.reverseSquareSign !== reverseSquare
    ) {
      this.numTe = nTe;
      this.numRows = nRows;
      this.reverseSquareSign = reverseSquare;
      this.footPts = new Array(nTe);
      this.headPts = new Array(nTe);
      this.rowGammas = new Array(nTe);
      this.shedAccum = 0;

      for (let t = 0; t < nTe; t++) {
        const g = geoms[teIndices[t]];
        const stepLen = Math.max(0.8, Math.min(3.0, g.chordLen * 1.1));
        const fRow: Vec3[] = new Array(nRows + 1);
        const hRow: Vec3[] = new Array(nRows + 1);
        const gRow: number[] = new Array(nRows).fill(0);

        for (let r = 0; r <= nRows; r++) {
          const dist = r === 0 ? stepLen * 0.45 : stepLen * (0.45 + r);
          fRow[r] = v3Add(g.teFoot, v3Scale(wakeDir, dist));
          hRow[r] = v3Add(g.teHead, v3Scale(wakeDir, dist));
        }
        this.footPts[t] = fRow;
        this.headPts[t] = hRow;
        this.rowGammas[t] = gRow;
      }
      this.initialized = true;
    }

    // Advect existing free-wake stations downstream with local wind velocity (Lagrangian wake motion)
    const dtClamped = Math.min(0.05, dt);
    const meanChord =
      teIndices.reduce((acc, idx) => acc + geoms[idx].chordLen, 0) / Math.max(1, nTe);
    const windSpeed10 = Math.max(0.5, wind.trueWindSpeed10);
    const shedPeriod = Math.max(0.06, Math.min(0.35, (meanChord * 1.05) / windSpeed10));
    this.shedAccum += dtClamped;
    const doShift = this.shedAccum >= shedPeriod;
    if (doShift) {
      this.shedAccum = 0;
    }

    // Compute mild rollup velocity at station 1 from nearby TE circulations so wakes curve physically!
    for (let t = 0; t < nTe; t++) {
      const pIdx = teIndices[t];
      const g = geoms[pIdx];
      const fRow = this.footPts[t];
      const hRow = this.headPts[t];
      const gRow = this.rowGammas[t];
      const teGamma = pIdx < prevGamma.length && Number.isFinite(prevGamma[pIdx]) ? prevGamma[pIdx] : 0;

      // Station 0 stays pinned just downstream of the live trailing edge (forms exact Kutta TE closure!)
      const ds0 = Math.max(0.35, Math.min(1.4, g.chordLen * 0.45));
      const f0New = v3Add(g.teFoot, v3Scale(wakeDir, ds0));
      const h0New = v3Add(g.teHead, v3Scale(wakeDir, ds0));

      if (doShift) {
        // Shift discrete Lagrangian wake rows downstream (convecting historical shed circulation!)
        for (let r = nRows; r >= 2; r--) {
          fRow[r] = fRow[r - 1];
          hRow[r] = hRow[r - 1];
        }
        for (let r = nRows - 1; r >= 1; r--) {
          // Gentle viscous turbulent wake decay (~93% per row)
          gRow[r] = gRow[r - 1] * 0.93;
        }
        fRow[1] = fRow[0];
        hRow[1] = hRow[0];
        gRow[0] = teGamma;
      } else {
        // Smoothly update row 0's leading gamma for continuous unsteady shedding
        gRow[0] = gRow[0] * 0.7 + teGamma * 0.3;
      }

      fRow[0] = f0New;
      hRow[0] = h0New;

      // Advect all free wake stations r >= 1 downstream by local true wind + gentle wake drift
      for (let r = 1; r <= nRows; r++) {
        const wf = evalTrueWindWorld(Math.max(0.6, fRow[r].z), wind);
        const wh = evalTrueWindWorld(Math.max(0.6, hRow[r].z), wind);
        fRow[r] = vec3(
          fRow[r].x + wf.x * dtClamped,
          fRow[r].y + wf.y * dtClamped,
          Math.max(0.35, fRow[r].z + wf.z * dtClamped),
        );
        hRow[r] = vec3(
          hRow[r].x + wh.x * dtClamped,
          hRow[r].y + wh.y * dtClamped,
          Math.max(0.35, hRow[r].z + wh.z * dtClamped),
        );

        // Guard against wake stations drifting wildly far away during teleports/resets
        const maxDist = Math.max(4.0, g.chordLen * (r + 2.5) * 2.5);
        const df = v3Sub(fRow[r], g.teFoot);
        const dfLen = v3Len(df);
        if (dfLen > maxDist || !Number.isFinite(dfLen)) {
          fRow[r] = v3Add(g.teFoot, v3Scale(wakeDir, g.chordLen * (0.45 + r * 1.05)));
        }
        const dh = v3Sub(hRow[r], g.teHead);
        const dhLen = v3Len(dh);
        if (dhLen > maxDist || !Number.isFinite(dhLen)) {
          hRow[r] = v3Add(g.teHead, v3Scale(wakeDir, g.chordLen * (0.45 + r * 1.05)));
        }
      }

      // Attach the TE bound panel's trailing edge (r1, r2) cleanly to station 0!
      // Because shed wake ring 0 starts at station 0 with matching circulation, their shared
      // transverse vortex cancels cleanly in steady state while capturing dGamma/dt in unsteady flow!
      g.r1 = fRow[0];
      g.r2 = hRow[0];
    }

    // Build flat WakeVortexRing array (up to MAX_WAKE_RINGS) & 3D ribbons for visualization
    const wakeRings: WakeVortexRing[] = [];
    const ribbons: SailWakeRibbon[] = [];

    for (let t = 0; t < nTe; t++) {
      const pIdx = teIndices[t];
      const g = geoms[pIdx];
      const fRow = this.footPts[t];
      const hRow = this.headPts[t];
      const gRow = this.rowGammas[t];

      for (let r = 0; r < nRows; r++) {
        if (wakeRings.length >= MAX_WAKE_RINGS) break;
        const gam = gRow[r];
        if (Math.abs(gam) < 1e-4) continue;

        const isLast = r === nRows - 1;
        // Core radius grows downstream (turbulent vortex diffusion prevents singular kicks on downwind sails!)
        const core = 0.14 * g.chordLen + 0.08 * (r + 1);
        const r0 = fRow[r];
        const r3 = hRow[r];
        const r1 = isLast ? v3Add(fRow[r], v3Scale(wakeDir, wakeLen)) : fRow[r + 1];
        const r2 = isLast ? v3Add(hRow[r], v3Scale(wakeDir, wakeLen)) : hRow[r + 1];

        wakeRings.push({ r0, r1, r2, r3, gamma: gam, core, sailIndex: g.sailIndex });
      }

      // Add one ribbon polyline along the midpoint of this trailing-edge panel's wake
      const midPts: Vec3[] = [v3Lerp(g.teFoot, g.teHead, 0.5)];
      for (let r = 0; r <= nRows; r++) {
        midPts.push(v3Lerp(fRow[r], hRow[r], 0.5));
      }
      ribbons.push({ points: midPts, gamma: gRow[0] });
    }

    return { wakeRings, ribbons, teIndices };
  }
}

/**
 * Desingularized Biot-Savart induced velocity from unit-circulation straight vortex segment (p1 -> p2) at obs.
 * Optional `physCoreM > 0` applies a length-independent Vatistas (n = 2) physical core radius (m)
 * whose error decays as (r_c / d)^4 so non-overlapping sails remain >99.8% exact while crossing filaments stay bounded.
 */
export function biotSavartSegment(
  obs: Vec3,
  p1: Vec3,
  p2: Vec3,
  coreRatio = 0.04,
  minCore = 0.0,
  physCoreM = 0.0,
): Vec3 {
  const r0x = p2.x - p1.x, r0y = p2.y - p1.y, r0z = p2.z - p1.z;
  const r1x = obs.x - p1.x, r1y = obs.y - p1.y, r1z = obs.z - p1.z;
  const r2x = obs.x - p2.x, r2y = obs.y - p2.y, r2z = obs.z - p2.z;

  const l0Sq = r0x * r0x + r0y * r0y + r0z * r0z;
  if (l0Sq < 1e-10) return vec3(0, 0, 0);

  const l1 = Math.sqrt(r1x * r1x + r1y * r1y + r1z * r1z);
  const l2 = Math.sqrt(r2x * r2x + r2y * r2y + r2z * r2z);
  if (l1 < 1e-7 || l2 < 1e-7) return vec3(0, 0, 0);

  // c = r1 x r2 (|c| = l0 * d_perp)
  const cx = r1y * r2z - r1z * r2y;
  const cy = r1z * r2x - r1x * r2z;
  const cz = r1x * r2y - r1y * r2x;
  const cSq = cx * cx + cy * cy + cz * cz;

  const coreSq = coreRatio * coreRatio * l0Sq + minCore * minCore * l0Sq + 1e-5;
  let denom = cSq + coreSq;
  if (physCoreM > 0.0) {
    const dSq = cSq / l0Sq;
    const rc2 = physCoreM * physCoreM;
    denom = Math.sqrt(dSq * dSq + rc2 * rc2) * l0Sq + coreSq;
  }
  const dotTerm =
    (r0x * r1x + r0y * r1y + r0z * r1z) / l1 -
    (r0x * r2x + r0y * r2y + r0z * r2z) / l2;

  const scale = (INV_4PI * dotTerm) / denom;
  return vec3(cx * scale, cy * scale, cz * scale);
}

/**
 * Induced velocity of a closed 4-segment vortex ring (r0 -> r1 -> r2 -> r3 -> r0) with unit circulation.
 */
export function biotSavartRing(
  obs: Vec3,
  r0: Vec3,
  r1: Vec3,
  r2: Vec3,
  r3: Vec3,
  minCore = 0.0,
  physCoreM = 0.0,
): Vec3 {
  const v0 = biotSavartSegment(obs, r0, r1, 0.04, minCore, physCoreM);
  const v1 = biotSavartSegment(obs, r1, r2, 0.04, minCore, physCoreM);
  const v2 = biotSavartSegment(obs, r2, r3, 0.04, minCore, physCoreM);
  const v3 = biotSavartSegment(obs, r3, r0, 0.04, minCore, physCoreM);
  return vec3(v0.x + v1.x + v2.x + v3.x, v0.y + v1.y + v2.y + v3.y, v0.z + v1.z + v2.z + v3.z);
}

/**
 * Smooth Kirchhoff attached-flow fraction f_att(alpha) in [0, 1]:
 *   |alpha| <= 15 deg -> 1.0 (fully attached lifting foil)
 *   15..36 deg        -> smooth cosine stall roll-off
 *   |alpha| >= 36 deg -> 0.0 (separated bluff sail / downwind cup drag)
 */
export function computeAttachedFraction(sinAbsAlpha: number, cosAlpha: number): number {
  // Backwinded flow coming from behind the leech (cosAlpha < -0.15) is treated as separated/bluff
  const alpha = Math.atan2(sinAbsAlpha, Math.max(0.0, cosAlpha));
  const aStart = (15 * Math.PI) / 180;
  const aEnd = (36 * Math.PI) / 180;
  if (alpha <= aStart) return 1.0;
  if (alpha >= aEnd) return 0.0;
  const t = (alpha - aStart) / (aEnd - aStart);
  return 0.5 * (1 + Math.cos(Math.PI * t));
}

/**
 * Shared panel geometry + unsteady cloth velocity builder used identically by both AeroVlmCPU and AeroVlmGPU!
 * Supports:
 * - Curved 3/4-chord collocation & normal sampling on 2:1 nested fine cloth meshes
 * - Instantaneous nodal cloth velocity v_cloth in VLM boundary condition
 * - Seamless square-sail leading/trailing edge flip when tacking from port to starboard wind
 */
export function buildVlmPanelGeometries(
  sailMesh: BuiltSailMesh,
  state: RigidBodyState,
  massProps: MassProperties,
  wind: WindConfig,
  wakeDir: Vec3,
  wakeLen: number,
  awaRad: number,
): { geoms: VlmPanelGeom[]; reverseSquare: boolean } {
  const N = sailMesh.panels.length;
  const hullOrigin = getHullOriginWorld(state, massProps);
  const vertCount = sailMesh.positions.length / 3;
  const hasClothVel = !!sailMesh.velocities && sailMesh.velocities.length === sailMesh.positions.length;

  const wVerts: Vec3[] = new Array(vertCount);
  const wVels: Vec3[] | null = hasClothVel ? new Array(vertCount) : null;

  for (let i = 0; i < vertCount; i++) {
    const lp = vec3(
      sailMesh.positions[i * 3],
      sailMesh.positions[i * 3 + 1],
      sailMesh.positions[i * 3 + 2],
    );
    wVerts[i] = v3Add(hullOrigin, quatRotateVec3(state.quat, lp));
    if (wVels && sailMesh.velocities) {
      const lv = vec3(
        sailMesh.velocities[i * 3],
        sailMesh.velocities[i * 3 + 1],
        sailMesh.velocities[i * 3 + 2],
      );
      wVels[i] = quatRotateVec3(state.quat, lv);
    }
  }

  // On square sails, cloth u=0 is always Port (+Y) and u=1 always Starboard (-Y).
  // When wind comes from Starboard (awaRad < -0.05), Starboard is the leading edge and Port is the trailing edge!
  const reverseSquare = awaRad < -0.05;

  const vAppAt = (pt: Vec3, clothVelWorld: Vec3): Vec3 => {
    const tw = evalTrueWindWorld(pt.z, wind);
    const r = v3Sub(pt, state.posCG);
    const vBody = v3Add(state.velCG, v3Cross(state.omega, r));
    const vRelX = tw.x - vBody.x;
    const vRelY = tw.y - vBody.y;
    const vRelZ = tw.z - vBody.z;
    // Couple instantaneous cloth velocity smoothly into VLM RHS while preventing 1-frame explicit-lag
    // over-driving (high-frequency unsteady normal damping is handled implicitly inside XPBD substeps!).
    const vRelMag = Math.sqrt(vRelX * vRelX + vRelY * vRelY + vRelZ * vRelZ);
    let cvx = clothVelWorld.x * 0.25;
    let cvy = clothVelWorld.y * 0.25;
    let cvz = clothVelWorld.z * 0.25;
    const cvMag = Math.sqrt(cvx * cvx + cvy * cvy + cvz * cvz);
    const cvCap = Math.max(0.5, vRelMag * 0.30);
    if (cvMag > cvCap && cvMag > 1e-6) {
      const s = cvCap / cvMag;
      cvx *= s; cvy *= s; cvz *= s;
    }
    return vec3(vRelX - cvx, vRelY - cvy, vRelZ - cvz);
  };

  const zeroV = vec3(0, 0, 0);
  const geoms: VlmPanelGeom[] = new Array(N);

  for (let i = 0; i < N; i++) {
    const p = sailMesh.panels[i];
    const flip = p.isSquare && reverseSquare;

    const p00 = wVerts[flip ? p.v10 : p.v00];
    const p10 = wVerts[flip ? p.v00 : p.v10];
    const p11 = wVerts[flip ? p.v01 : p.v11];
    const p01 = wVerts[flip ? p.v11 : p.v01];

    const cVecCoarse = vec3(
      0.5 * (p10.x - p00.x + p11.x - p01.x),
      0.5 * (p10.y - p00.y + p11.y - p01.y),
      0.5 * (p10.z - p00.z + p11.z - p01.z),
    );
    const sVecCoarse = vec3(
      0.5 * (p01.x - p00.x + p11.x - p10.x),
      0.5 * (p01.y - p00.y + p11.y - p10.y),
      0.5 * (p01.z - p00.z + p11.z - p10.z),
    );
    const crossCoarse = v3Cross(cVecCoarse, sVecCoarse);
    const area = Math.max(1e-6, v3Len(crossCoarse));
    const chordLen = Math.max(0.1, v3Len(cVecCoarse));
    let normal = v3Scale(crossCoarse, 1 / area);
    let chordDir = v3Normalize(cVecCoarse);

    // 1/4-chord bound vortex leading vertices (r0 at foot, r3 at head)
    const r0 = v3Lerp(p00, p10, 0.25);
    const r3 = v3Lerp(p01, p11, 0.25);

    const effIsTrailing = flip ? p.iu === 0 : p.isTrailingEdge;
    const effUpstream = flip ? (p.iu < p.nu - 1 ? i + 1 : -1) : p.upstreamPanel;

    // Default trailing vertices (overridden by free wake manager if UVLM is active on TE!)
    let r1: Vec3;
    let r2: Vec3;
    if (effIsTrailing) {
      r1 = v3Add(p10, v3Scale(wakeDir, wakeLen));
      r2 = v3Add(p11, v3Scale(wakeDir, wakeLen));
    } else {
      r1 = v3Add(p00, v3Scale(v3Sub(p10, p00), 1.25));
      r2 = v3Add(p01, v3Scale(v3Sub(p11, p01), 1.25));
    }

    // Exact curved 3/4-chord collocation point, local camber normal & cloth velocity on 2:1 nested cloth mesh!
    let colloc: Vec3;
    let vClothColloc = zeroV;
    let vClothBound = zeroV;

    if (p.vCenter >= 0) {
      const idxLuff = flip ? p.vMidLeech : p.vMidLuff;
      const idxLeech = flip ? p.vMidLuff : p.vMidLeech;
      const pCen = wVerts[p.vCenter];
      const pLeechMid = wVerts[idxLeech];
      const pFootMid = wVerts[p.vMidFoot];
      const pHeadMid = wVerts[p.vMidHead];

      // 3/4-chord collocation point averaged smoothly across the panel's aft half (u in [0.5, 1.0])
      // to capture true cloth camber & twist while filtering grid-scale 1-vertex checkerboard wrinkles!
      const aftFoot = v3Lerp(pFootMid, p10, 0.5);
      const aftCen = v3Lerp(pCen, pLeechMid, 0.5);
      const aftHead = v3Lerp(pHeadMid, p11, 0.5);
      colloc = vec3(
        0.25 * aftFoot.x + 0.5 * aftCen.x + 0.25 * aftHead.x,
        0.25 * aftFoot.y + 0.5 * aftCen.y + 0.25 * aftHead.y,
        0.25 * aftFoot.z + 0.5 * aftCen.z + 0.25 * aftHead.z,
      );

      // Spanwise-filtered aft chord slope blended gently with coarse chord tangent for robust VLM-cloth FSI
      const cAft = vec3(
        0.5 * (p10.x - pFootMid.x) + (pLeechMid.x - pCen.x) + 0.5 * (p11.x - pHeadMid.x),
        0.5 * (p10.y - pFootMid.y) + (pLeechMid.y - pCen.y) + 0.5 * (p11.y - pHeadMid.y),
        0.5 * (p10.z - pFootMid.z) + (pLeechMid.z - pCen.z) + 0.5 * (p11.z - pHeadMid.z),
      );
      const cVec34 = vec3(
        0.45 * cVecCoarse.x + 0.55 * cAft.x,
        0.45 * cVecCoarse.y + 0.55 * cAft.y,
        0.45 * cVecCoarse.z + 0.55 * cAft.z,
      );
      const cr34 = v3Cross(cVec34, sVecCoarse);
      const cr34Len = v3Len(cr34);
      if (cr34Len > 1e-6) {
        normal = v3Scale(cr34, 1 / cr34Len);
        chordDir = v3Normalize(cVec34);
      }

      if (wVels) {
        vClothColloc = v3Lerp(wVels[p.vCenter], wVels[idxLeech], 0.5);
        vClothBound = v3Lerp(wVels[idxLuff], wVels[p.vCenter], 0.5);
      }
    } else {
      const q34Foot = v3Lerp(p00, p10, 0.75);
      const q34Head = v3Lerp(p01, p11, 0.75);
      colloc = v3Lerp(q34Foot, q34Head, 0.5);
      if (wVels) {
        const v00 = wVels[flip ? p.v10 : p.v00];
        const v10 = wVels[flip ? p.v00 : p.v10];
        const v11 = wVels[flip ? p.v01 : p.v11];
        const v01 = wVels[flip ? p.v11 : p.v01];
        vClothColloc = v3Lerp(v3Lerp(v00, v10, 0.75), v3Lerp(v01, v11, 0.75), 0.5);
        vClothBound = v3Lerp(v3Lerp(v00, v10, 0.25), v3Lerp(v01, v11, 0.25), 0.5);
      }
    }

    const boundMid = v3Lerp(r0, r3, 0.5);
    const boundVec = v3Sub(r0, r3); // r3 -> r0

    geoms[i] = {
      colloc,
      boundMid,
      boundVec,
      r0,
      r1,
      r2,
      r3,
      teFoot: p10,
      teHead: p11,
      normal,
      chordDir,
      area,
      chordLen,
      vAppColloc: vAppAt(colloc, vClothColloc),
      vAppBound: vAppAt(boundMid, vClothBound),
      sailIndex: p.sailIndex,
      upstreamPanel: effUpstream,
      isTrailingEdge: effIsTrailing,
    };
  }

  return { geoms, reverseSquare };
}

/**
 * CPU reference Two-Way Coupled 3D Unsteady Vortex-Ring Lattice (UVLM) + Free Vortex Wake
 * + Post-Stall/Downwind Bluff-Body Separation + Multi-Mast Wind Shadow + Rig Windage solver.
 * Uses persistent SoA ring/wake arrays and zero-allocation Biot-Savart accumulation for
 * exact CPU-vs-GPU parity without per-segment heap allocations.
 */
export class AeroVlmCPU {
  private prevGamma = new Float32Array(0);
  public readonly freeWake = new SailFreeWakeManager();

  // Persistent scratch arrays (zero per-tick matrix/vector/ring heap allocations)
  private capN = 0;
  private matA = new Float32Array(0);
  private rhs = new Float32Array(0);
  private shadowFactor = new Float32Array(0);
  private bicgScratch: BiCGSTABScratch = createBiCGSTABScratch(1);

  private r0x = new Float64Array(0); private r0y = new Float64Array(0); private r0z = new Float64Array(0);
  private r1x = new Float64Array(0); private r1y = new Float64Array(0); private r1z = new Float64Array(0);
  private r2x = new Float64Array(0); private r2y = new Float64Array(0); private r2z = new Float64Array(0);
  private r3x = new Float64Array(0); private r3y = new Float64Array(0); private r3z = new Float64Array(0);
  private sIdx = new Int32Array(0);

  private w0x = new Float64Array(MAX_WAKE_RINGS); private w0y = new Float64Array(MAX_WAKE_RINGS); private w0z = new Float64Array(MAX_WAKE_RINGS);
  private w1x = new Float64Array(MAX_WAKE_RINGS); private w1y = new Float64Array(MAX_WAKE_RINGS); private w1z = new Float64Array(MAX_WAKE_RINGS);
  private w2x = new Float64Array(MAX_WAKE_RINGS); private w2y = new Float64Array(MAX_WAKE_RINGS); private w2z = new Float64Array(MAX_WAKE_RINGS);
  private w3x = new Float64Array(MAX_WAKE_RINGS); private w3y = new Float64Array(MAX_WAKE_RINGS); private w3z = new Float64Array(MAX_WAKE_RINGS);
  private wGam = new Float64Array(MAX_WAKE_RINGS);
  private wCoreCoeff = new Float64Array(MAX_WAKE_RINGS);

  private accX = 0;
  private accY = 0;
  private accZ = 0;

  public reset(): void {
    this.prevGamma.fill(0);
    this.freeWake.reset();
  }

  private ensureCapacity(N: number): void {
    if (N <= this.capN) return;
    this.capN = Math.max(N, 64);
    const cap = this.capN;
    this.matA = new Float32Array(cap * cap);
    this.rhs = new Float32Array(cap);
    this.shadowFactor = new Float32Array(cap);
    this.bicgScratch = createBiCGSTABScratch(cap);

    this.r0x = new Float64Array(cap); this.r0y = new Float64Array(cap); this.r0z = new Float64Array(cap);
    this.r1x = new Float64Array(cap); this.r1y = new Float64Array(cap); this.r1z = new Float64Array(cap);
    this.r2x = new Float64Array(cap); this.r2y = new Float64Array(cap); this.r2z = new Float64Array(cap);
    this.r3x = new Float64Array(cap); this.r3y = new Float64Array(cap); this.r3z = new Float64Array(cap);
    this.sIdx = new Int32Array(cap);
  }

  private addBiotSavartSeg(
    ox: number, oy: number, oz: number,
    p1x: number, p1y: number, p1z: number,
    p2x: number, p2y: number, p2z: number,
    coreCoeff: number,
    rc4: number,
    gain: number,
  ): void {
    const r0x = p2x - p1x, r0y = p2y - p1y, r0z = p2z - p1z;
    const l0Sq = r0x * r0x + r0y * r0y + r0z * r0z;
    if (l0Sq < 1e-10) return;

    const r1x = ox - p1x, r1y = oy - p1y, r1z = oz - p1z;
    const r2x = ox - p2x, r2y = oy - p2y, r2z = oz - p2z;
    const l1 = Math.sqrt(r1x * r1x + r1y * r1y + r1z * r1z);
    const l2 = Math.sqrt(r2x * r2x + r2y * r2y + r2z * r2z);
    if (l1 < 1e-7 || l2 < 1e-7) return;

    const cx = r1y * r2z - r1z * r2y;
    const cy = r1z * r2x - r1x * r2z;
    const cz = r1x * r2y - r1y * r2x;
    const cSq = cx * cx + cy * cy + cz * cz;

    const coreSq = coreCoeff * l0Sq + 1e-5;
    let denom = cSq + coreSq;
    if (rc4 > 0.0) {
      const dSq = cSq / l0Sq;
      denom = Math.sqrt(dSq * dSq + rc4) * l0Sq + coreSq;
    }
    const dotTerm =
      (r0x * r1x + r0y * r1y + r0z * r1z) / l1 -
      (r0x * r2x + r0y * r2y + r0z * r2z) / l2;
    const scale = (gain * INV_4PI * dotTerm) / denom;
    this.accX += cx * scale;
    this.accY += cy * scale;
    this.accZ += cz * scale;
  }

  private addBiotSavartRing(
    ox: number, oy: number, oz: number,
    x0: number, y0: number, z0: number,
    x1: number, y1: number, z1: number,
    x2: number, y2: number, z2: number,
    x3: number, y3: number, z3: number,
    coreCoeff: number,
    rc4: number,
    gain: number,
  ): void {
    this.addBiotSavartSeg(ox, oy, oz, x0, y0, z0, x1, y1, z1, coreCoeff, rc4, gain);
    this.addBiotSavartSeg(ox, oy, oz, x1, y1, z1, x2, y2, z2, coreCoeff, rc4, gain);
    this.addBiotSavartSeg(ox, oy, oz, x2, y2, z2, x3, y3, z3, coreCoeff, rc4, gain);
    this.addBiotSavartSeg(ox, oy, oz, x3, y3, z3, x0, y0, z0, coreCoeff, rc4, gain);
  }

  public solve(
    sailMesh: BuiltSailMesh,
    state: RigidBodyState,
    massProps: MassProperties,
    wind: WindConfig,
    config: AeroVlmConfig = defaultAeroVlmConfig(true),
    dtWake = 0.0,
  ): AeroResult {
    const N = sailMesh.panels.length;
    const hullOrigin = getHullOriginWorld(state, massProps);

    // Reference apparent wind at z = 10 m
    const fwdWorld = quatRotateVec3(state.quat, vec3(1, 0, 0));
    const portWorld = quatRotateVec3(state.quat, vec3(0, 1, 0));
    const tw10 = evalTrueWindWorld(10.0, wind);
    const aw10 = v3Sub(tw10, state.velCG);
    const awSpeed10 = Math.sqrt(aw10.x * aw10.x + aw10.y * aw10.y + aw10.z * aw10.z);

    // Apparent wind angle FROM which wind hits the boat: -aw10 projected on (fwdWorld, portWorld)
    const awFromFwd = -v3Dot(aw10, fwdWorld);
    const awFromPort = -v3Dot(aw10, portWorld);
    const awaRad = awSpeed10 > 0.05 ? Math.atan2(awFromPort, awFromFwd) : 0;

    if (N === 0 || awSpeed10 < 0.05) {
      return {
        forceWorld: vec3(0, 0, 0),
        torqueWorld: vec3(0, 0, 0),
        sailForceWorld: vec3(0, 0, 0),
        rigWindageForceWorld: vec3(0, 0, 0),
        panelCp: new Float32Array(N),
        panelForces: new Float32Array(N * 4),
        gammas: new Float32Array(N),
        apparentWindSpeed: awSpeed10,
        apparentWindAngleRad: awaRad,
        attachedFraction: 1,
        panelCount: N,
        wakeRibbons: [],
      };
    }

    if (this.prevGamma.length !== N) {
      this.prevGamma = new Float32Array(N);
      this.freeWake.reset();
    }
    this.ensureCapacity(N);

    const wakeDir = v3Normalize(vec3(aw10.x, aw10.y, 0));
    const wakeLen = config.wakeLength;

    // 1. Build live curved 3/4-chord panels & unsteady cloth velocities
    const { geoms, reverseSquare } = buildVlmPanelGeometries(
      sailMesh,
      state,
      massProps,
      wind,
      wakeDir,
      wakeLen,
      awaRad,
    );

    // 2. Advect & prepare Unsteady Free Vortex Wake rings (when dtWake > 0 and enabled)
    let wakeRings: WakeVortexRing[] = [];
    let wakeRibbons: SailWakeRibbon[] = [];
    if (config.enableFreeWake && dtWake > 1e-6) {
      const fw = this.freeWake.prepareStep(
        geoms,
        this.prevGamma,
        wind,
        wakeDir,
        wakeLen,
        config.freeWakeRows,
        dtWake,
        reverseSquare,
      );
      wakeRings = fw.wakeRings;
      wakeRibbons = fw.ribbons;
    }

    // Pack panel rings & wake rings into flat SoA arrays for zero-allocation Biot-Savart loops
    const r0x = this.r0x, r0y = this.r0y, r0z = this.r0z;
    const r1x = this.r1x, r1y = this.r1y, r1z = this.r1z;
    const r2x = this.r2x, r2y = this.r2y, r2z = this.r2z;
    const r3x = this.r3x, r3y = this.r3y, r3z = this.r3z;
    const sIdx = this.sIdx;
    for (let j = 0; j < N; j++) {
      const g = geoms[j];
      r0x[j] = g.r0.x; r0y[j] = g.r0.y; r0z[j] = g.r0.z;
      r1x[j] = g.r1.x; r1y[j] = g.r1.y; r1z[j] = g.r1.z;
      r2x[j] = g.r2.x; r2y[j] = g.r2.y; r2z[j] = g.r2.z;
      r3x[j] = g.r3.x; r3y[j] = g.r3.y; r3z[j] = g.r3.z;
      sIdx[j] = g.sailIndex;
    }

    const Nw = Math.min(wakeRings.length, MAX_WAKE_RINGS);
    const w0x = this.w0x, w0y = this.w0y, w0z = this.w0z;
    const w1x = this.w1x, w1y = this.w1y, w1z = this.w1z;
    const w2x = this.w2x, w2y = this.w2y, w2z = this.w2z;
    const w3x = this.w3x, w3y = this.w3y, w3z = this.w3z;
    const wGam = this.wGam;
    const wCoreCoeff = this.wCoreCoeff;
    const BASE_CORE_COEFF = 0.04 * 0.04;
    for (let w = 0; w < Nw; w++) {
      const wr = wakeRings[w];
      w0x[w] = wr.r0.x; w0y[w] = wr.r0.y; w0z[w] = wr.r0.z;
      w1x[w] = wr.r1.x; w1y[w] = wr.r1.y; w1z[w] = wr.r1.z;
      w2x[w] = wr.r2.x; w2y[w] = wr.r2.y; w2z[w] = wr.r2.z;
      w3x[w] = wr.r3.x; w3y[w] = wr.r3.y; w3z[w] = wr.r3.z;
      wGam[w] = wr.gamma;
      wCoreCoeff[w] = BASE_CORE_COEFF + wr.core * wr.core;
    }

    const useMirror = config.freeSurfaceMirror;
    const evalWakeIntoAcc = (ox: number, oy: number, oz: number, maxMag: number): void => {
      this.accX = 0; this.accY = 0; this.accZ = 0;
      if (Nw === 0) return;
      for (let w = 0; w < Nw; w++) {
        const g = wGam[w];
        const cc = wCoreCoeff[w];
        this.addBiotSavartRing(
          ox, oy, oz,
          w0x[w], w0y[w], w0z[w],
          w1x[w], w1y[w], w1z[w],
          w2x[w], w2y[w], w2z[w],
          w3x[w], w3y[w], w3z[w],
          cc, 0.0, g,
        );
        if (useMirror) {
          this.addBiotSavartRing(
            ox, oy, oz,
            w3x[w], w3y[w], -w3z[w],
            w2x[w], w2y[w], -w2z[w],
            w1x[w], w1y[w], -w1z[w],
            w0x[w], w0y[w], -w0z[w],
            cc, 0.0, g,
          );
        }
      }
      const mag = Math.sqrt(this.accX * this.accX + this.accY * this.accY + this.accZ * this.accZ);
      if (mag > maxMag && mag > 1e-6) {
        const sc = maxMag / mag;
        this.accX *= sc; this.accY *= sc; this.accZ *= sc;
      }
    };

    // 3. Multi-mast / multi-sail downwind bluff wind-shadow velocity factor
    const shadowFactor = this.shadowFactor;
    shadowFactor.fill(1.0, 0, N);
    if (config.enableWindShadow && N > 1) {
      for (let i = 0; i < N; i++) {
        const gi = geoms[i];
        const vLen = Math.sqrt(
          gi.vAppColloc.x * gi.vAppColloc.x +
          gi.vAppColloc.y * gi.vAppColloc.y +
          gi.vAppColloc.z * gi.vAppColloc.z,
        );
        if (vLen < 0.1) continue;
        const wx = gi.vAppColloc.x / vLen;
        const wy = gi.vAppColloc.y / vLen;
        const wz = gi.vAppColloc.z / vLen;
        let deficit = 0;

        for (let j = 0; j < N; j++) {
          const gj = geoms[j];
          if (gj.sailIndex === gi.sailIndex) continue;
          const dx = gi.colloc.x - gj.colloc.x;
          const dy = gi.colloc.y - gj.colloc.y;
          const dz = gi.colloc.z - gj.colloc.z;
          const distDown = dx * wx + dy * wy + dz * wz;
          if (distDown <= 0.4 || distDown > 38.0) continue;
          const px = dx - wx * distDown;
          const py = dy - wy * distDown;
          const pz = dz - wz * distDown;
          const perpDistSq = px * px + py * py + pz * pz;
          const radius = Math.sqrt(gj.area) * 1.15 + 0.14 * distDown;
          const r2 = radius * radius;
          if (perpDistSq < r2) {
            const alignment = Math.abs(gj.normal.x * wx + gj.normal.y * wy + gj.normal.z * wz);
            const spread = 1 - perpDistSq / r2;
            const decay = 1 / (1 + 0.08 * distDown);
            deficit += 0.22 * alignment * spread * decay;
          }
        }
        shadowFactor[i] = 1 - Math.min(0.52, deficit);
      }
    }

    // 4. Assemble N x N VLM aerodynamic influence matrix A[i, j] = v_ring_j(colloc_i) . n_i
    //    and RHS b_i = -dot(vApp_eff + vWake, n_i)
    const A = this.matA;
    const rhs = this.rhs;
    const rc2Inter = INTER_SAIL_VATISTAS_CORE_M * INTER_SAIL_VATISTAS_CORE_M;
    const RC4_INTER = rc2Inter * rc2Inter;

    for (let i = 0; i < N; i++) {
      const gi = geoms[i];
      if (useMirror) {
        const airFrac = Math.max(0, Math.min(1, (gi.colloc.z - 0.05) / 0.35));
        shadowFactor[i] *= airFrac;
      }
      const row = i * N;
      const sf = shadowFactor[i];
      const evx = gi.vAppColloc.x * sf;
      const evy = gi.vAppColloc.y * sf;
      const evz = gi.vAppColloc.z * sf;
      const evLen = Math.sqrt(evx * evx + evy * evy + evz * evz);
      const ox = gi.colloc.x, oy = gi.colloc.y, oz = gi.colloc.z;
      const nix = gi.normal.x, niy = gi.normal.y, niz = gi.normal.z;

      evalWakeIntoAcc(ox, oy, oz, evLen * 0.75);
      rhs[i] = -((evx + this.accX) * nix + (evy + this.accY) * niy + (evz + this.accZ) * niz);

      const si = gi.sailIndex;
      for (let j = 0; j < N; j++) {
        const rc4 = sIdx[j] === si ? 0.0 : RC4_INTER;
        this.accX = 0; this.accY = 0; this.accZ = 0;
        this.addBiotSavartRing(
          ox, oy, oz,
          r0x[j], r0y[j], r0z[j],
          r1x[j], r1y[j], r1z[j],
          r2x[j], r2y[j], r2z[j],
          r3x[j], r3y[j], r3z[j],
          BASE_CORE_COEFF, rc4, 1.0,
        );
        if (useMirror) {
          this.addBiotSavartRing(
            ox, oy, oz,
            r3x[j], r3y[j], -r3z[j],
            r2x[j], r2y[j], -r2z[j],
            r1x[j], r1y[j], -r1z[j],
            r0x[j], r0y[j], -r0z[j],
            BASE_CORE_COEFF, 0.0, 1.0,
          );
        }
        let aij = this.accX * nix + this.accY * niy + this.accZ * niz;
        if (i === j) {
          let maxProx = 0;
          for (let k = 0; k < N; k++) {
            const gk = geoms[k];
            if (gk.sailIndex === si) continue;
            const dcx = ox - gk.colloc.x, dcy = oy - gk.colloc.y, dcz = oz - gk.colloc.z;
            const dColloc = Math.sqrt(dcx * dcx + dcy * dcy + dcz * dcz);
            if (dColloc < COINCIDENT_PANEL_DIST_M) {
              const p = 1 - dColloc / COINCIDENT_PANEL_DIST_M;
              if (p > maxProx) maxProx = p;
            }
          }
          if (maxProx > 0) {
            aij *= 1 + 0.18 * maxProx * maxProx;
          }
        }
        A[row + j] = aij;
      }
    }

    // 5. Solve A * gamma = rhs via Preconditioned BiCGSTAB
    const gammas = new Float32Array(this.prevGamma);
    solveBiCGSTAB(A, rhs, gammas, N, config.solverIterations, 1e-5, this.bicgScratch);
    let gammaOk = true;
    for (let i = 0; i < N; i++) {
      if (!Number.isFinite(gammas[i]) || Math.abs(gammas[i]) > 1e5) {
        gammaOk = false;
        gammas[i] = 0;
      }
    }
    if (gammaOk) {
      this.prevGamma.set(gammas);
    } else {
      this.prevGamma.fill(0);
    }

    // 6. Compute 3D panel forces via Kutta-Joukowski (including free-wake downwash!) + Kirchhoff stall blend
    const panelCp = new Float32Array(N);
    const panelForces = new Float32Array(N * 4);
    const qRef = 0.5 * AIR_DENSITY * awSpeed10 * awSpeed10;

    let sailFx = 0, sailFy = 0, sailFz = 0;
    let sailTx = 0, sailTy = 0, sailTz = 0;
    let attAreaSum = 0;
    let totalAreaSum = 0;
    const cgx = state.posCG.x, cgy = state.posCG.y, cgz = state.posCG.z;

    for (let i = 0; i < N; i++) {
      const gi = geoms[i];
      const sf = shadowFactor[i];
      const vAx = gi.vAppBound.x * sf;
      const vAy = gi.vAppBound.y * sf;
      const vAz = gi.vAppBound.z * sf;
      const vAppMag = Math.sqrt(vAx * vAx + vAy * vAy + vAz * vAz);

      const gammaUp = gi.upstreamPanel >= 0 ? gammas[gi.upstreamPanel] : 0;
      const maxDGamma = 6.0 * vAppMag * Math.sqrt(Math.max(1e-4, gi.area));
      const dGamma = Math.max(-maxDGamma, Math.min(maxDGamma, gammas[i] - gammaUp));

      const bx = gi.boundMid.x, by = gi.boundMid.y, bz = gi.boundMid.z;
      const si = gi.sailIndex;

      this.accX = 0; this.accY = 0; this.accZ = 0;
      for (let j = 0; j < N; j++) {
        const gJ = gammas[j];
        if (Math.abs(gJ) < 1e-9) continue;
        if (j === i) {
          this.addBiotSavartSeg(bx, by, bz, r0x[j], r0y[j], r0z[j], r1x[j], r1y[j], r1z[j], BASE_CORE_COEFF, 0.0, gJ);
          this.addBiotSavartSeg(bx, by, bz, r1x[j], r1y[j], r1z[j], r2x[j], r2y[j], r2z[j], BASE_CORE_COEFF, 0.0, gJ);
          this.addBiotSavartSeg(bx, by, bz, r2x[j], r2y[j], r2z[j], r3x[j], r3y[j], r3z[j], BASE_CORE_COEFF, 0.0, gJ);
        } else {
          const rc4 = sIdx[j] === si ? 0.0 : RC4_INTER;
          this.addBiotSavartRing(
            bx, by, bz,
            r0x[j], r0y[j], r0z[j],
            r1x[j], r1y[j], r1z[j],
            r2x[j], r2y[j], r2z[j],
            r3x[j], r3y[j], r3z[j],
            BASE_CORE_COEFF, rc4, gJ,
          );
        }
        if (useMirror) {
          this.addBiotSavartRing(
            bx, by, bz,
            r3x[j], r3y[j], -r3z[j],
            r2x[j], r2y[j], -r2z[j],
            r1x[j], r1y[j], -r1z[j],
            r0x[j], r0y[j], -r0z[j],
            BASE_CORE_COEFF, 0.0, gJ,
          );
        }
      }

      let vIndX = this.accX;
      let vIndY = this.accY;
      let vIndZ = this.accZ;

      // Include induced velocity from convecting UVLM free wake rings!
      evalWakeIntoAcc(bx, by, bz, vAppMag * 0.75);
      vIndX += this.accX;
      vIndY += this.accY;
      vIndZ += this.accZ;

      const vIndMag = Math.sqrt(vIndX * vIndX + vIndY * vIndY + vIndZ * vIndZ);
      const maxInd = vAppMag * 0.9;
      if (vIndMag > maxInd && vIndMag > 1e-6) {
        const sc = maxInd / vIndMag;
        vIndX *= sc; vIndY *= sc; vIndZ *= sc;
      }

      const vlx = vAx + vIndX, vly = vAy + vIndY, vlz = vAz + vIndZ;
      const kjGain = AIR_DENSITY * dGamma;
      const fKjx = (vly * gi.boundVec.z - vlz * gi.boundVec.y) * kjGain;
      const fKjy = (vlz * gi.boundVec.x - vlx * gi.boundVec.z) * kjGain;
      const fKjz = (vlx * gi.boundVec.y - vly * gi.boundVec.x) * kjGain;

      const nix = gi.normal.x, niy = gi.normal.y, niz = gi.normal.z;
      const vnApp = vAx * nix + vAy * niy + vAz * niz;

      let fAtt = 1.0;
      let fSepX = 0, fSepY = 0, fSepZ = 0;
      if (config.enableStallSeparation && vAppMag > 0.05) {
        const vc = vAx * gi.chordDir.x + vAy * gi.chordDir.y + vAz * gi.chordDir.z;
        fAtt = computeAttachedFraction(Math.abs(vnApp) / vAppMag, vc / vAppMag);
        const sepMag = 0.5 * AIR_DENSITY * 1.38 * vAppMag * vnApp * gi.area;
        fSepX = nix * sepMag;
        fSepY = niy * sepMag;
        fSepZ = niz * sepMag;
      }

      const vtx = vAx - nix * vnApp;
      const vty = vAy - niy * vnApp;
      const vtz = vAz - niz * vnApp;
      const vtMag = Math.sqrt(vtx * vtx + vty * vty + vtz * vtz);
      const fricGain = 0.5 * AIR_DENSITY * 0.014 * vtMag * gi.area;

      const fpx = fAtt * fKjx + (1 - fAtt) * fSepX + vtx * fricGain;
      const fpy = fAtt * fKjy + (1 - fAtt) * fSepY + vty * fricGain;
      const fpz = fAtt * fKjz + (1 - fAtt) * fSepZ + vtz * fricGain;

      const fDotN = fpx * nix + fpy * niy + fpz * niz;
      panelCp[i] = qRef > 1e-4 ? Math.max(-3.0, Math.min(3.0, fDotN / (qRef * gi.area))) : 0;
      panelForces[i * 4 + 0] = fpx;
      panelForces[i * 4 + 1] = fpy;
      panelForces[i * 4 + 2] = fpz;
      panelForces[i * 4 + 3] = vAppMag;

      const rArmX = bx - cgx, rArmY = by - cgy, rArmZ = bz - cgz;
      sailFx += fpx;
      sailFy += fpy;
      sailFz += fpz;
      sailTx += rArmY * fpz - rArmZ * fpy;
      sailTy += rArmZ * fpx - rArmX * fpz;
      sailTz += rArmX * fpy - rArmY * fpx;

      attAreaSum += fAtt * gi.area;
      totalAreaSum += gi.area;
    }

    // 7. Parasitic mast, spar & standing rigging windage drag (Cd_rig = 1.15)
    let rigF = vec3(0, 0, 0);
    let rigT = vec3(0, 0, 0);
    if (config.enableRigWindage && sailMesh.rigWindageArea > 0) {
      const ceWorld = v3Add(hullOrigin, quatRotateVec3(state.quat, vec3(0, 0, sailMesh.rigWindageZ)));
      const twRig = evalTrueWindWorld(ceWorld.z, wind);
      const rRig = v3Sub(ceWorld, state.posCG);
      const vAppRig = v3Sub(twRig, v3Add(state.velCG, v3Cross(state.omega, rRig)));
      const vRigMag = v3Len(vAppRig);
      rigF = v3Scale(vAppRig, 0.5 * AIR_DENSITY * 1.15 * vRigMag * sailMesh.rigWindageArea);
      rigT = v3Cross(rRig, rigF);
    }

    return {
      forceWorld: vec3(sailFx + rigF.x, sailFy + rigF.y, sailFz + rigF.z),
      torqueWorld: vec3(sailTx + rigT.x, sailTy + rigT.y, sailTz + rigT.z),
      sailForceWorld: vec3(sailFx, sailFy, sailFz),
      rigWindageForceWorld: rigF,
      panelCp,
      panelForces,
      gammas,
      apparentWindSpeed: awSpeed10,
      apparentWindAngleRad: awaRad,
      attachedFraction: totalAreaSum > 1e-5 ? attAreaSum / totalAreaSum : 1,
      panelCount: N,
      wakeRibbons,
    };
  }
}
