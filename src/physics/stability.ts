import { HullMesh } from '../geometry/mesh';
import { quatFromEulerZYX } from '../math/quat';
import { vec3 } from '../math/vec3';
import { computeHydrostaticsCPU, defaultHydroDamping } from './hydrostaticsCpu';
import { MassProperties } from './mass';
import { GRAVITY, createRigidBodyState } from './rigidBody';
import { createDefaultSeaState } from './waterSurface';

export interface GZSample {
  heelDeg: number;
  gzMeters: number;
  eqZOffset: number;
  submergedVolume: number;
}

export interface StabilitySummary {
  /** Equilibrium hull origin Z offset in calm water at 0 deg heel (m) */
  equilibriumZ: number;
  /** Initial transverse metacentric height GM_0 estimated from small-angle slope d(GZ)/d(phi) (m) */
  gmMeters: number;
  /** Maximum righting arm GZ_max (m) */
  maxGZ: number;
  /** Heel angle at which GZ_max occurs (deg) */
  angleOfMaxGZDeg: number;
  /** Angle of vanishing stability (AVS, deg) where GZ drops back below 0 */
  vanishingAngleDeg: number;
  /** Samples for plotting GZ(phi) */
  curve: GZSample[];
}

const CALM_SEA = createDefaultSeaState(0);
const NO_DAMPING = defaultHydroDamping(false);

/**
 * Find the exact vertical hull-origin Z offset where hydrostatic buoyancy equals ship weight
 * (Fz = m * g) at a fixed heel & pitch angle via bisection.
 */
export function findEquilibriumZ(
  mesh: HullMesh,
  massProps: MassProperties,
  heelRad: number,
  pitchRad = 0,
): { zEq: number; hydro: ReturnType<typeof computeHydrostaticsCPU> } {
  const targetWeight = massProps.totalMassKg * GRAVITY;
  const quat = quatFromEulerZYX(heelRad, pitchRad, 0);

  // Bracket search range comfortably around hull bounds
  const span = Math.max(4, mesh.bounds.max.z - mesh.bounds.min.z + 4);
  let zLow = -span; // deeply submerged -> high buoyancy
  let zHigh = span; // completely dry -> zero buoyancy

  for (let iter = 0; iter < 34; iter++) {
    const zMid = 0.5 * (zLow + zHigh);
    const state = createRigidBodyState(vec3(0, 0, zMid), quat, massProps);
    const h = computeHydrostaticsCPU(mesh, state, massProps, CALM_SEA, 0, NO_DAMPING);
    if (h.buoyancyForceZ > targetWeight) {
      zLow = zMid;
    } else {
      zHigh = zMid;
    }
  }

  const zEq = 0.5 * (zLow + zHigh);
  const state = createRigidBodyState(vec3(0, 0, zEq), quat, massProps);
  const hydro = computeHydrostaticsCPU(mesh, state, massProps, CALM_SEA, 0, NO_DAMPING);
  return { zEq, hydro };
}

/**
 * Compute full static stability curve GZ(phi) from 0 to 120 degrees starboard heel,
 * plus initial metacentric height GM_0 = d(GZ)/d(phi)|_0.
 */
export function computeStabilityCurve(
  mesh: HullMesh,
  massProps: MassProperties,
  maxHeelDeg = 160,
  stepDeg = 5,
): StabilitySummary {
  const weight = massProps.totalMassKg * GRAVITY;
  const curve: GZSample[] = [];

  // Positive heel (roll > 0 = starboard heel) produces a restoring (negative X) roll torque
  // when the vessel is stable: GZ = -torqueX / weight.
  for (let deg = 0; deg <= maxHeelDeg; deg += stepDeg) {
    const rad = (deg * Math.PI) / 180;
    const { zEq, hydro } = findEquilibriumZ(mesh, massProps, rad, 0);
    const gz = -hydro.torqueWorld.x / weight;
    curve.push({
      heelDeg: deg,
      gzMeters: gz,
      eqZOffset: zEq,
      submergedVolume: hydro.submergedVolume,
    });
  }

  // Accurate small-angle GM via central finite difference at +/- 1.5 degrees
  const dPhi = (1.5 * Math.PI) / 180;
  const plus = findEquilibriumZ(mesh, massProps, dPhi, 0);
  const minus = findEquilibriumZ(mesh, massProps, -dPhi, 0);
  const gzPlus = -plus.hydro.torqueWorld.x / weight;
  const gzMinus = -minus.hydro.torqueWorld.x / weight;
  const gmMeters = (gzPlus - gzMinus) / (2 * dPhi);

  let maxGZ = -Infinity;
  let angleOfMaxGZDeg = 0;
  let vanishingAngleDeg = maxHeelDeg;
  let foundVanishing = false;

  for (let i = 0; i < curve.length; i++) {
    const s = curve[i];
    if (s.gzMeters > maxGZ) {
      maxGZ = s.gzMeters;
      angleOfMaxGZDeg = s.heelDeg;
    }
    if (!foundVanishing && i > 0 && s.gzMeters <= 0 && curve[i - 1].gzMeters > 0) {
      const prev = curve[i - 1];
      const frac = prev.gzMeters / (prev.gzMeters - s.gzMeters);
      vanishingAngleDeg = prev.heelDeg + frac * (s.heelDeg - prev.heelDeg);
      foundVanishing = true;
    }
  }

  return {
    equilibriumZ: curve[0]?.eqZOffset ?? 0,
    gmMeters,
    maxGZ,
    angleOfMaxGZDeg,
    vanishingAngleDeg,
    curve,
  };
}
