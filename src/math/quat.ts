import { Vec3 } from './vec3';

/**
 * Unit quaternion in (x, y, z, w) order matching WGSL vec4<f32>.
 */
export interface Quat {
  x: number;
  y: number;
  z: number;
  w: number;
}

export function quatIdentity(): Quat {
  return { x: 0, y: 0, z: 0, w: 1 };
}

export function quatNormalize(q: Quat): Quat {
  const len = Math.hypot(q.x, q.y, q.z, q.w);
  if (len < 1e-12) return quatIdentity();
  return { x: q.x / len, y: q.y / len, z: q.z / len, w: q.w / len };
}

export function quatConjugate(q: Quat): Quat {
  return { x: -q.x, y: -q.y, z: -q.z, w: q.w };
}

export function quatMul(a: Quat, b: Quat): Quat {
  return {
    x: a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y,
    y: a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x,
    z: a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w,
    w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z,
  };
}

export function quatFromAxisAngle(axis: Vec3, rad: number): Quat {
  const len = Math.hypot(axis.x, axis.y, axis.z);
  if (len < 1e-12) return quatIdentity();
  const half = rad * 0.5;
  const s = Math.sin(half) / len;
  return {
    x: axis.x * s,
    y: axis.y * s,
    z: axis.z * s,
    w: Math.cos(half),
  };
}

/**
 * Naval ZYX intrinsic Euler angles:
 *   q = qz(yaw) * qy(pitch) * qx(roll)
 * - roll > 0: starboard heel (+Y port lifts up, -Y starboard drops down)
 * - pitch > 0: bow down (+X rotates toward -Z)
 * - yaw > 0: turn to port (+X rotates toward +Y)
 */
export function quatFromEulerZYX(roll: number, pitch: number, yaw: number): Quat {
  const cr = Math.cos(roll * 0.5);
  const sr = Math.sin(roll * 0.5);
  const cp = Math.cos(pitch * 0.5);
  const sp = Math.sin(pitch * 0.5);
  const cy = Math.cos(yaw * 0.5);
  const sy = Math.sin(yaw * 0.5);

  return quatNormalize({
    x: sr * cp * cy - cr * sp * sy,
    y: cr * sp * cy + sr * cp * sy,
    z: cr * cp * sy - sr * sp * cy,
    w: cr * cp * cy + sr * sp * sy,
  });
}

export function quatToEulerZYX(q: Quat): { roll: number; pitch: number; yaw: number } {
  const sinrCosp = 2 * (q.w * q.x + q.y * q.z);
  const cosrCosp = 1 - 2 * (q.x * q.x + q.y * q.y);
  const roll = Math.atan2(sinrCosp, cosrCosp);

  const sinp = 2 * (q.w * q.y - q.z * q.x);
  const pitch = Math.abs(sinp) >= 1 ? Math.sign(sinp) * (Math.PI / 2) : Math.asin(sinp);

  const sinyCosp = 2 * (q.w * q.z + q.x * q.y);
  const cosyCosp = 1 - 2 * (q.y * q.y + q.z * q.z);
  const yaw = Math.atan2(sinyCosp, cosyCosp);

  return { roll, pitch, yaw };
}

export function quatRotateVec3(q: Quat, v: Vec3): Vec3 {
  // v' = v + 2 * cross(q.xyz, cross(q.xyz, v) + q.w * v)
  const tx = 2 * (q.y * v.z - q.z * v.y);
  const ty = 2 * (q.z * v.x - q.x * v.z);
  const tz = 2 * (q.x * v.y - q.y * v.x);
  return {
    x: v.x + q.w * tx + (q.y * tz - q.z * ty),
    y: v.y + q.w * ty + (q.z * tx - q.x * tz),
    z: v.z + q.w * tz + (q.x * ty - q.y * tx),
  };
}

/**
 * Integrate quaternion q by world-space angular velocity omega over dt:
 * dq/dt = 0.5 * (omega_quat * q)
 */
export function quatIntegrateWorldOmega(q: Quat, omega: Vec3, dt: number): Quat {
  const halfDt = 0.5 * dt;
  const dq: Quat = {
    x: halfDt * (omega.x * q.w + omega.y * q.z - omega.z * q.y),
    y: halfDt * (omega.y * q.w + omega.z * q.x - omega.x * q.z),
    z: halfDt * (omega.z * q.w + omega.x * q.y - omega.y * q.x),
    w: halfDt * (-omega.x * q.x - omega.y * q.y - omega.z * q.z),
  };
  return quatNormalize({
    x: q.x + dq.x,
    y: q.y + dq.y,
    z: q.z + dq.z,
    w: q.w + dq.w,
  });
}
