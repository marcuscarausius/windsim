import { Quat } from './quat';
import { Vec3, v3Cross, v3Dot, v3Normalize, v3Sub } from './vec3';

/**
 * Column-major 3x3 matrix stored in Float32Array(9) (indices: col * 3 + row).
 */
export type Mat3 = Float32Array;

/**
 * Column-major 4x4 matrix stored in Float32Array(16) (indices: col * 4 + row).
 * Matches WGSL mat4x4<f32> layout directly.
 */
export type Mat4 = Float32Array;

export function mat3Identity(): Mat3 {
  const m = new Float32Array(9);
  m[0] = 1;
  m[4] = 1;
  m[8] = 1;
  return m;
}

export function mat3FromQuat(q: Quat): Mat3 {
  const x2 = q.x + q.x;
  const y2 = q.y + q.y;
  const z2 = q.z + q.z;
  const xx = q.x * x2;
  const xy = q.x * y2;
  const xz = q.x * z2;
  const yy = q.y * y2;
  const yz = q.y * z2;
  const zz = q.z * z2;
  const wx = q.w * x2;
  const wy = q.w * y2;
  const wz = q.w * z2;

  const m = new Float32Array(9);
  // Column 0
  m[0] = 1 - (yy + zz);
  m[1] = xy + wz;
  m[2] = xz - wy;
  // Column 1
  m[3] = xy - wz;
  m[4] = 1 - (xx + zz);
  m[5] = yz + wx;
  // Column 2
  m[6] = xz + wy;
  m[7] = yz - wx;
  m[8] = 1 - (xx + yy);
  return m;
}

export function mat3Transpose(a: Mat3): Mat3 {
  const m = new Float32Array(9);
  m[0] = a[0];
  m[1] = a[3];
  m[2] = a[6];
  m[3] = a[1];
  m[4] = a[4];
  m[5] = a[7];
  m[6] = a[2];
  m[7] = a[5];
  m[8] = a[8];
  return m;
}

export function mat3Mul(a: Mat3, b: Mat3): Mat3 {
  const out = new Float32Array(9);
  for (let col = 0; col < 3; col++) {
    const b0 = b[col * 3 + 0];
    const b1 = b[col * 3 + 1];
    const b2 = b[col * 3 + 2];
    out[col * 3 + 0] = a[0] * b0 + a[3] * b1 + a[6] * b2;
    out[col * 3 + 1] = a[1] * b0 + a[4] * b1 + a[7] * b2;
    out[col * 3 + 2] = a[2] * b0 + a[5] * b1 + a[8] * b2;
  }
  return out;
}

export function mat3MulVec3(m: Mat3, v: Vec3): Vec3 {
  return {
    x: m[0] * v.x + m[3] * v.y + m[6] * v.z,
    y: m[1] * v.x + m[4] * v.y + m[7] * v.z,
    z: m[2] * v.x + m[5] * v.y + m[8] * v.z,
  };
}

export function mat3Invert(a: Mat3): Mat3 {
  const a00 = a[0], a10 = a[1], a20 = a[2];
  const a01 = a[3], a11 = a[4], a21 = a[5];
  const a02 = a[6], a12 = a[7], a22 = a[8];

  const b01 = a22 * a11 - a12 * a21;
  const b11 = -a22 * a10 + a12 * a20;
  const b21 = a21 * a10 - a11 * a20;

  const det = a00 * b01 + a01 * b11 + a02 * b21;
  if (Math.abs(det) < 1e-12) {
    return mat3Identity();
  }
  const invDet = 1.0 / det;
  const out = new Float32Array(9);
  out[0] = b01 * invDet;
  out[1] = b11 * invDet;
  out[2] = b21 * invDet;
  out[3] = (-a22 * a01 + a02 * a21) * invDet;
  out[4] = (a22 * a00 - a02 * a20) * invDet;
  out[5] = (-a21 * a00 + a01 * a20) * invDet;
  out[6] = (a12 * a01 - a02 * a11) * invDet;
  out[7] = (-a12 * a00 + a02 * a10) * invDet;
  out[8] = (a11 * a00 - a01 * a10) * invDet;
  return out;
}

export function mat4Identity(): Mat4 {
  const m = new Float32Array(16);
  m[0] = 1;
  m[5] = 1;
  m[10] = 1;
  m[15] = 1;
  return m;
}

export function mat4Mul(a: Mat4, b: Mat4): Mat4 {
  const out = new Float32Array(16);
  for (let col = 0; col < 4; col++) {
    const b0 = b[col * 4 + 0];
    const b1 = b[col * 4 + 1];
    const b2 = b[col * 4 + 2];
    const b3 = b[col * 4 + 3];
    out[col * 4 + 0] = a[0] * b0 + a[4] * b1 + a[8] * b2 + a[12] * b3;
    out[col * 4 + 1] = a[1] * b0 + a[5] * b1 + a[9] * b2 + a[13] * b3;
    out[col * 4 + 2] = a[2] * b0 + a[6] * b1 + a[10] * b2 + a[14] * b3;
    out[col * 4 + 3] = a[3] * b0 + a[7] * b1 + a[11] * b2 + a[15] * b3;
  }
  return out;
}

export function mat4FromRotationTranslation(q: Quat, t: Vec3): Mat4 {
  const r = mat3FromQuat(q);
  const m = new Float32Array(16);
  m[0] = r[0]; m[1] = r[1]; m[2] = r[2]; m[3] = 0;
  m[4] = r[3]; m[5] = r[4]; m[6] = r[5]; m[7] = 0;
  m[8] = r[6]; m[9] = r[7]; m[10] = r[8]; m[11] = 0;
  m[12] = t.x; m[13] = t.y; m[14] = t.z; m[15] = 1;
  return m;
}

/**
 * Right-handed perspective matrix for WebGPU clip space z in [0, 1].
 */
export function mat4PerspectiveZeroToOne(
  fovYRad: number,
  aspect: number,
  near: number,
  far: number,
): Mat4 {
  const f = 1.0 / Math.tan(fovYRad * 0.5);
  const nf = 1.0 / (near - far);
  const m = new Float32Array(16);
  m[0] = f / aspect;
  m[5] = f;
  m[10] = far * nf;
  m[11] = -1;
  m[14] = far * near * nf;
  return m;
}

/**
 * Right-handed lookAt view matrix (works cleanly with Z-up: up = (0, 0, 1)).
 */
export function mat4LookAt(eye: Vec3, target: Vec3, up: Vec3): Mat4 {
  const zAxis = v3Normalize(v3Sub(eye, target)); // camera backward
  const xAxis = v3Normalize(v3Cross(up, zAxis)); // camera right
  const yAxis = v3Cross(zAxis, xAxis); // camera up

  const m = new Float32Array(16);
  m[0] = xAxis.x; m[1] = yAxis.x; m[2] = zAxis.x; m[3] = 0;
  m[4] = xAxis.y; m[5] = yAxis.y; m[6] = zAxis.y; m[7] = 0;
  m[8] = xAxis.z; m[9] = yAxis.z; m[10] = zAxis.z; m[11] = 0;
  m[12] = -v3Dot(xAxis, eye);
  m[13] = -v3Dot(yAxis, eye);
  m[14] = -v3Dot(zAxis, eye);
  m[15] = 1;
  return m;
}
