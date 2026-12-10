import { Mat3, mat3FromQuat, mat3Mul, mat3MulVec3, mat3Transpose } from '../math/mat';
import { Quat, quatIdentity, quatIntegrateWorldOmega, quatRotateVec3 } from '../math/quat';
import { Vec3, v3Add, v3AddScaled, v3Dot, v3Len, v3Scale, v3Sub, vec3 } from '../math/vec3';
import { MassProperties } from './mass';

export function isFiniteVec3(v: Vec3): boolean {
  return Number.isFinite(v.x) && Number.isFinite(v.y) && Number.isFinite(v.z);
}

export function isFiniteRigidBody(state: RigidBodyState): boolean {
  return (
    isFiniteVec3(state.posCG) &&
    isFiniteVec3(state.velCG) &&
    isFiniteVec3(state.angMom) &&
    isFiniteVec3(state.omega) &&
    Number.isFinite(state.quat.x) &&
    Number.isFinite(state.quat.y) &&
    Number.isFinite(state.quat.z) &&
    Number.isFinite(state.quat.w)
  );
}

export const GRAVITY = 9.80665; // m/s^2
export const SEAWATER_DENSITY = 1025.0; // kg/m^3

export interface RigidBodyState {
  /** World-space position of the center of gravity (m). */
  posCG: Vec3;
  /** Body-to-world orientation quaternion. */
  quat: Quat;
  /** World-space linear velocity of CG (m/s). */
  velCG: Vec3;
  /** World-space angular momentum about CG (kg*m^2/s). */
  angMom: Vec3;
  /** Cached world-space angular velocity (rad/s) derived from angMom. */
  omega: Vec3;
}

export function createRigidBodyState(
  hullOriginWorld: Vec3,
  quat: Quat,
  massProps: MassProperties,
): RigidBodyState {
  const cgOffsetWorld = quatRotateVec3(quat, massProps.cgLocal);
  return {
    posCG: v3Add(hullOriginWorld, cgOffsetWorld),
    quat: { ...quat },
    velCG: vec3(0, 0, 0),
    angMom: vec3(0, 0, 0),
    omega: vec3(0, 0, 0),
  };
}

/**
 * Compute world-space position of the hull reference origin from CG state.
 */
export function getHullOriginWorld(state: RigidBodyState, massProps: MassProperties): Vec3 {
  const cgOffsetWorld = quatRotateVec3(state.quat, massProps.cgLocal);
  return v3Sub(state.posCG, cgOffsetWorld);
}

/**
 * Update CG position when mass distribution changes (e.g., cargo/cannons moved)
 * while keeping the physical hull stationary at its current world pose.
 */
export function remapStateForNewMassProps(
  state: RigidBodyState,
  oldMass: MassProperties,
  newMass: MassProperties,
): void {
  const hullOrigin = getHullOriginWorld(state, oldMass);
  const newCgWorld = quatRotateVec3(state.quat, newMass.cgLocal);
  state.posCG = v3Add(hullOrigin, newCgWorld);
  // Recompute angular momentum to keep current angular velocity continuous
  const R = mat3FromQuat(state.quat);
  const Iworld = mat3Mul(mat3Mul(R, newMass.inertiaBody), mat3Transpose(R));
  state.angMom = mat3MulVec3(Iworld, state.omega);
}

export function computeWorldInvInertia(quat: Quat, massProps: MassProperties): Mat3 {
  const R = mat3FromQuat(quat);
  return mat3Mul(mat3Mul(R, massProps.invInertiaBody), mat3Transpose(R));
}

/**
 * Symplectic (semi-implicit) Euler step for 6-DOF rigid body using angular momentum
 * formulation (automatically includes Euler gyroscopic torque).
 *
 * @param netForceWorld Total world-space force including gravity & hydro forces (N)
 * @param netTorqueWorld Total world-space torque about CG (N*m)
 */
export function stepRigidBody(
  state: RigidBodyState,
  massProps: MassProperties,
  netForceWorld: Vec3,
  netTorqueWorld: Vec3,
  dt: number,
): void {
  const invMass = 1.0 / massProps.totalMassKg;

  // Linear momentum update
  state.velCG = v3AddScaled(state.velCG, netForceWorld, invMass * dt);
  state.posCG = v3AddScaled(state.posCG, state.velCG, dt);

  // Angular momentum update
  state.angMom = v3AddScaled(state.angMom, netTorqueWorld, dt);
  const invIWorld = computeWorldInvInertia(state.quat, massProps);
  state.omega = mat3MulVec3(invIWorld, state.angMom);

  // Orientation update
  state.quat = quatIntegrateWorldOmega(state.quat, state.omega, dt);

  // Refresh omega with updated orientation
  const invIWorldNew = computeWorldInvInertia(state.quat, massProps);
  state.omega = mat3MulVec3(invIWorldNew, state.angMom);
}

/**
 * Stabilized symplectic Euler 6-DOF step for coupled real-time hydro/aero solvers.
 * Protects against explicit-Euler quadratic-damping overshoot (e.g. fast roll/yaw spikes
 * on lightweight fin-keel hulls under gale wind or heavy waves) without distorting normal
 * sailing physics:
 *  - Rejects non-finite force/torque inputs
 *  - Prevents opposing damping impulses from reversing > 75% of current velocity/omega in one step
 *  - Clamps unphysical single-step accelerations (> 6g linear, > 12 rad/s^2 angular) and extreme speeds
 */
export function stepRigidBodyStabilized(
  state: RigidBodyState,
  massProps: MassProperties,
  netForceWorld: Vec3,
  netTorqueWorld: Vec3,
  dt: number,
): void {
  if (!isFiniteVec3(netForceWorld) || !isFiniteVec3(netTorqueWorld) || !Number.isFinite(dt) || dt <= 0) {
    return;
  }

  const invMass = 1.0 / Math.max(1.0, massProps.totalMassKg);
  const invIWorld = computeWorldInvInertia(state.quat, massProps);

  // 1. Linear velocity increment with explicit-damping overshoot & acceleration guard
  let dVel = v3Scale(netForceWorld, invMass * dt);
  const vSpeed = v3Len(state.velCG);
  if (vSpeed > 0.25) {
    const vDir = v3Scale(state.velCG, 1 / vSpeed);
    const dvAlong = v3Dot(dVel, vDir);
    const maxOppose = -0.75 * vSpeed;
    if (dvAlong < maxOppose) {
      dVel = v3AddScaled(dVel, vDir, maxOppose - dvAlong);
    }
  }
  const maxDVel = 6.0 * GRAVITY * dt;
  const dVelMag = v3Len(dVel);
  if (dVelMag > maxDVel && dVelMag > 1e-9) {
    dVel = v3Scale(dVel, maxDVel / dVelMag);
  }

  let newVel = v3Add(state.velCG, dVel);
  const newSpeed = v3Len(newVel);
  if (newSpeed > 35.0) {
    newVel = v3Scale(newVel, 35.0 / newSpeed);
  }
  state.velCG = newVel;
  state.posCG = v3AddScaled(state.posCG, state.velCG, dt);

  // 2. Angular velocity increment with explicit-damping overshoot & acceleration guard
  let dOmega = mat3MulVec3(invIWorld, v3Scale(netTorqueWorld, dt));
  const wSpeed = v3Len(state.omega);
  if (wSpeed > 0.08) {
    const wDir = v3Scale(state.omega, 1 / wSpeed);
    const dwAlong = v3Dot(dOmega, wDir);
    const maxOpposeW = -0.75 * wSpeed;
    if (dwAlong < maxOpposeW) {
      dOmega = v3AddScaled(dOmega, wDir, maxOpposeW - dwAlong);
    }
  }
  const maxDOmega = 12.0 * dt;
  const dOmegaMag = v3Len(dOmega);
  if (dOmegaMag > maxDOmega && dOmegaMag > 1e-9) {
    dOmega = v3Scale(dOmega, maxDOmega / dOmegaMag);
  }

  let newOmega = v3Add(state.omega, dOmega);
  const newWMag = v3Len(newOmega);
  if (newWMag > 5.0) {
    newOmega = v3Scale(newOmega, 5.0 / newWMag);
  }

  // Integrate orientation & resync angular momentum consistent with stabilized omega
  state.quat = quatIntegrateWorldOmega(state.quat, newOmega, dt);
  const R = mat3FromQuat(state.quat);
  const Iworld = mat3Mul(mat3Mul(R, massProps.inertiaBody), mat3Transpose(R));
  state.omega = newOmega;
  state.angMom = mat3MulVec3(Iworld, newOmega);
}

/**
 * Apply an instantaneous world-space force impulse at a world-space point (or CG if omitted).
 */
export function applyWorldImpulse(
  state: RigidBodyState,
  massProps: MassProperties,
  impulseWorld: Vec3,
  torqueImpulseWorld: Vec3 = vec3(0, 0, 0),
): void {
  state.velCG = v3AddScaled(state.velCG, impulseWorld, 1.0 / massProps.totalMassKg);
  state.angMom = v3Add(state.angMom, torqueImpulseWorld);
  const invIWorld = computeWorldInvInertia(state.quat, massProps);
  state.omega = mat3MulVec3(invIWorld, state.angMom);
}

export function gravityForce(massProps: MassProperties): Vec3 {
  return v3Scale(vec3(0, 0, -1), massProps.totalMassKg * GRAVITY);
}

export function resetRigidBodyAtOrigin(
  massProps: MassProperties,
  zOffset = 0,
  quat: Quat = quatIdentity(),
): RigidBodyState {
  return createRigidBodyState(vec3(0, 0, zOffset), quat, massProps);
}
