import { Mat3, mat3Invert } from '../math/mat';
import { Vec3, vec3 } from '../math/vec3';

export type MassCategory = 'hull' | 'ballast' | 'rig' | 'cannons' | 'cargo';

export interface MassItem {
  id: string;
  name: string;
  category: MassCategory;
  massKg: number;
  /** Center of this mass item in hull-local coordinates (m). */
  position: Vec3;
  /** Bounding box dimensions (lx, ly, lz) in meters for solid-box local inertia. */
  size: Vec3;
  enabled: boolean;
}

export interface MassProperties {
  totalMassKg: number;
  /** Center of gravity in hull-local coordinates (m). */
  cgLocal: Vec3;
  /** 3x3 inertia tensor about CG in hull-local axes (kg*m^2), column-major. */
  inertiaBody: Mat3;
  /** Inverse of inertiaBody. */
  invInertiaBody: Mat3;
}

/**
 * Compute exact combined mass, center of gravity, and 3x3 inertia tensor
 * from an arbitrary list of enabled box-shaped mass items (hull, ballast,
 * masts/spars, cannons, cargo holds, etc.) using the parallel-axis theorem.
 */
export function computeMassProperties(items: readonly MassItem[]): MassProperties {
  let totalMass = 0;
  let mx = 0;
  let my = 0;
  let mz = 0;

  for (const item of items) {
    if (!item.enabled || item.massKg <= 0) continue;
    totalMass += item.massKg;
    mx += item.massKg * item.position.x;
    my += item.massKg * item.position.y;
    mz += item.massKg * item.position.z;
  }

  if (totalMass <= 1e-6) {
    const id = new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1]);
    return {
      totalMassKg: 1,
      cgLocal: vec3(0, 0, 0),
      inertiaBody: id,
      invInertiaBody: new Float32Array(id),
    };
  }

  const cgLocal = vec3(mx / totalMass, my / totalMass, mz / totalMass);

  // Symmetric 3x3 inertia tensor accumulated in float64 for clean precision
  let ixx = 0;
  let iyy = 0;
  let izz = 0;
  let ixy = 0;
  let ixz = 0;
  let iyz = 0;

  for (const item of items) {
    if (!item.enabled || item.massKg <= 0) continue;
    const m = item.massKg;
    const lx = Math.max(item.size.x, 0.05);
    const ly = Math.max(item.size.y, 0.05);
    const lz = Math.max(item.size.z, 0.05);

    // Local solid cuboid inertia about its own center
    const lxx = (m * (ly * ly + lz * lz)) / 12;
    const lyy = (m * (lx * lx + lz * lz)) / 12;
    const lzz = (m * (lx * lx + ly * ly)) / 12;

    // Parallel-axis offset r = p_i - cg
    const rx = item.position.x - cgLocal.x;
    const ry = item.position.y - cgLocal.y;
    const rz = item.position.z - cgLocal.z;

    ixx += lxx + m * (ry * ry + rz * rz);
    iyy += lyy + m * (rx * rx + rz * rz);
    izz += lzz + m * (rx * rx + ry * ry);
    ixy -= m * rx * ry;
    ixz -= m * rx * rz;
    iyz -= m * ry * rz;
  }

  const inertiaBody = new Float32Array([
    ixx, ixy, ixz,
    ixy, iyy, iyz,
    ixz, iyz, izz,
  ]);
  const invInertiaBody = mat3Invert(inertiaBody);

  return {
    totalMassKg: totalMass,
    cgLocal,
    inertiaBody,
    invInertiaBody,
  };
}
