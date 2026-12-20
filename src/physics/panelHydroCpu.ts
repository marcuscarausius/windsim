import { HullMesh } from '../geometry/mesh';
import {
  Vec3,
  v3Add,
  v3Cross,
  v3Dot,
  v3Len,
  v3Normalize,
  v3Scale,
  v3Sub,
  vec3,
} from '../math/vec3';
import { MassProperties } from './mass';
import { RigidBodyState, SEAWATER_DENSITY, getHullOriginWorld } from './rigidBody';

export interface PanelHydroConfig {
  /** Include double-body mirror image across z = waterLevel (true for floating hulls, false for deep submerged test foils) */
  freeSurfaceMirror: boolean;
  /** Mean water surface Z for clipping & mirror plane (m) */
  waterLevelZ: number;
  /** Number of BiCGSTAB iterations for solving A * phi = b */
  solverIterations: number;
  /** Legacy relaxation factor kept for config compatibility */
  relaxation: number;
  /** Enable sharp-edge cross-flow separation drag (bar keels, hard chines, transoms) */
  enableSharpEdgeSeparation: boolean;
  /** Cross-flow separation drag coefficient for 90-deg sharp chines / timber bar keels */
  sharpEdgeCd: number;
  /** Trailing wake ribbon length as multiple of vessel length */
  wakeLengthFactor: number;
}

export function defaultPanelHydroConfig(freeSurfaceMirror = true): PanelHydroConfig {
  return {
    freeSurfaceMirror,
    waterLevelZ: 0,
    solverIterations: 18,
    relaxation: 0.72,
    enableSharpEdgeSeparation: true,
    sharpEdgeCd: 1.35,
    wakeLengthFactor: 4.5,
  };
}

export interface KuttaWakeEdge {
  /** World-space endpoints of the trailing edge */
  pA: Vec3;
  pB: Vec3;
  /** Active panel indices (0..activeCount-1) on the +nW and -nW sides */
  panelL: number;
  panelR: number;
  /** Unit wake normal oriented toward panelL */
  wakeNormal: Vec3;
  /** Trailing wake strip direction (downstream unit vector) */
  wakeDir: Vec3;
  /** Solved circulation jump Gamma = phi_L - phi_R (m^2/s) */
  gamma: number;
}

export interface PanelHydroResult {
  /** Total 3D BEM + sharp-edge separation hydrodynamic force in world space (N) */
  forceWorld: Vec3;
  /** Total torque about CG in world space (N*m) */
  torqueWorld: Vec3;
  /** Pure 3D potential/lifting pressure force (N) */
  potentialForceWorld: Vec3;
  /** Pure sharp-edge cross-flow separation force (N) */
  separationForceWorld: Vec3;
  /** Estimated Center of Lateral Resistance X in hull-local coords (m), NaN if sideforce tiny */
  clrLocalX: number;
  /** Active submerged panel count */
  activePanelCount: number;
  /** Detected Kutta trailing edges with solved circulations (also used for 3D wake ribbon rendering) */
  kuttaEdges: KuttaWakeEdge[];
  /** Per-mesh-triangle dynamic pressure coefficient Cp (length = mesh.triangleCount) for GPU visualization */
  triCp: Float32Array;
}

const INV_4PI = 1 / (4 * Math.PI);
const TWO_INV_4PI = 2 * INV_4PI;
const INV_2SQRTPI = 1 / (2 * Math.sqrt(Math.PI));

/**
 * Van Oosterom & Strackee (1983) exact solid angle Omega / (4*pi) subtended by planar triangle (v0, v1, v2)
 * as viewed from observation point p.
 * Sign convention:
 *   positive when p is on the -n (interior) side of the triangle,
 *   negative when p is on the +n (exterior) side of the triangle.
 * Returns Omega / (4*pi) directly.
 */
export function triangleSolidAngleOver4Pi(
  p: Vec3,
  v0: Vec3,
  v1: Vec3,
  v2: Vec3,
): number {
  const ax = v0.x - p.x, ay = v0.y - p.y, az = v0.z - p.z;
  const bx = v1.x - p.x, by = v1.y - p.y, bz = v1.z - p.z;
  const cx = v2.x - p.x, cy = v2.y - p.y, cz = v2.z - p.z;

  const la = Math.sqrt(ax * ax + ay * ay + az * az);
  const lb = Math.sqrt(bx * bx + by * by + bz * bz);
  const lc = Math.sqrt(cx * cx + cy * cy + cz * cz);
  if (la < 1e-9 || lb < 1e-9 || lc < 1e-9) return 0;

  // Triple product a . (b x c)
  const num =
    ax * (by * cz - bz * cy) +
    ay * (bz * cx - bx * cz) +
    az * (bx * cy - by * cx);

  const ab = ax * bx + ay * by + az * bz;
  const bc = bx * cx + by * cy + bz * cz;
  const ca = cx * ax + cy * ay + cz * az;
  const den = la * lb * lc + ab * lc + bc * la + ca * lb;

  return Math.atan2(num, den) * TWO_INV_4PI;
}

/**
 * Single-layer source potential integral (1 / 4pi) * int_T (1 / |p - y|) dS.
 * Uses 3-point midpoint quadrature in near-field and monopole in far-field.
 */
export function triangleSourcePotential(
  p: Vec3,
  v0: Vec3,
  v1: Vec3,
  v2: Vec3,
  centroid: Vec3,
  area: number,
  isSelf: boolean,
): number {
  if (isSelf) {
    // Exact equivalent-area disk self-integral: (1 / 4pi) * 2 * sqrt(pi * A) = sqrt(A) / (2 * sqrt(pi))
    return Math.sqrt(Math.max(0, area)) * INV_2SQRTPI;
  }

  const dx = p.x - centroid.x;
  const dy = p.y - centroid.y;
  const dz = p.z - centroid.z;
  const distSq = dx * dx + dy * dy + dz * dz;
  // Far-field threshold: r > 2.2 * sqrt(area) -> monopole error < 0.4%
  if (distSq > 4.8 * area) {
    return (area * INV_4PI) / Math.sqrt(distSq);
  }

  // Near-field 3-point midpoint rule (positive weights 1/3 each, exact for quadratics, never hits vertices)
  const m0x = 0.5 * (v0.x + v1.x) - p.x, m0y = 0.5 * (v0.y + v1.y) - p.y, m0z = 0.5 * (v0.z + v1.z) - p.z;
  const m1x = 0.5 * (v1.x + v2.x) - p.x, m1y = 0.5 * (v1.y + v2.y) - p.y, m1z = 0.5 * (v1.z + v2.z) - p.z;
  const m2x = 0.5 * (v2.x + v0.x) - p.x, m2y = 0.5 * (v2.y + v0.y) - p.y, m2z = 0.5 * (v2.z + v0.z) - p.z;

  const eps = 1e-4 * Math.sqrt(area) + 1e-6;
  const r0 = Math.sqrt(m0x * m0x + m0y * m0y + m0z * m0z) + eps;
  const r1 = Math.sqrt(m1x * m1x + m1y * m1y + m1z * m1z) + eps;
  const r2 = Math.sqrt(m2x * m2x + m2y * m2y + m2z * m2z) + eps;

  return ((area * INV_4PI) / 3) * (1 / r0 + 1 / r1 + 1 / r2);
}

/**
 * Reusable workspace vectors for zero-allocation solveBiCGSTAB calls.
 */
export interface BiCGSTABScratch {
  cap: number;
  invDiag: Float32Array;
  r: Float32Array;
  rHat: Float32Array;
  p: Float32Array;
  v: Float32Array;
  s: Float32Array;
  t: Float32Array;
  y: Float32Array;
  z: Float32Array;
}

export function createBiCGSTABScratch(n: number): BiCGSTABScratch {
  const cap = Math.max(1, n);
  return {
    cap,
    invDiag: new Float32Array(cap),
    r: new Float32Array(cap),
    rHat: new Float32Array(cap),
    p: new Float32Array(cap),
    v: new Float32Array(cap),
    s: new Float32Array(cap),
    t: new Float32Array(cap),
    y: new Float32Array(cap),
    z: new Float32Array(cap),
  };
}

/**
 * Diagonal-preconditioned BiCGSTAB solver for dense non-symmetric BEM/VLM systems A * x = b.
 * Uses 4x unrolled multi-accumulator matvec to break JS scalar FP addition latency chains.
 * Converges reliably in ~8-20 iterations even on thin lifting NACA foils with Kutta wakes.
 */
export function solveBiCGSTAB(
  A: Float32Array,
  b: Float32Array,
  x: Float32Array,
  n: number,
  maxIter = 24,
  relTol = 1e-5,
  scratch?: BiCGSTABScratch,
): void {
  const ws = scratch && scratch.cap >= n ? scratch : createBiCGSTABScratch(n);
  const { invDiag, r, rHat, p, v, s, t, y, z } = ws;

  for (let i = 0; i < n; i++) {
    const d = A[i * n + i];
    invDiag[i] = Math.abs(d) > 1e-6 ? 1.0 / d : 1.0;
  }

  const n4 = n & ~3;
  const matvec = (vec: Float32Array, out: Float32Array): void => {
    for (let i = 0; i < n; i++) {
      const row = i * n;
      let s0 = 0;
      let s1 = 0;
      let s2 = 0;
      let s3 = 0;
      let j = 0;
      for (; j < n4; j += 4) {
        const rj = row + j;
        s0 += A[rj] * vec[j];
        s1 += A[rj + 1] * vec[j + 1];
        s2 += A[rj + 2] * vec[j + 2];
        s3 += A[rj + 3] * vec[j + 3];
      }
      let sum = s0 + s1 + (s2 + s3);
      for (; j < n; j++) {
        sum += A[row + j] * vec[j];
      }
      out[i] = sum;
    }
  };

  const dot = (u: Float32Array, w: Float32Array): number => {
    let acc = 0;
    for (let i = 0; i < n; i++) acc += u[i] * w[i];
    return acc;
  };

  matvec(x, v);
  let bNormSq = 0;
  let rNormSq = 0;
  for (let i = 0; i < n; i++) {
    const ri = b[i] - v[i];
    r[i] = ri;
    rHat[i] = ri;
    bNormSq += b[i] * b[i];
    rNormSq += ri * ri;
  }
  const tolSq = Math.max(1e-12, relTol * relTol * bNormSq);
  if (rNormSq <= tolSq) return;

  let rhoPrev = 1;
  let alpha = 1;
  let omega = 1;

  for (let iter = 0; iter < maxIter; iter++) {
    const rho = dot(rHat, r);
    if (Math.abs(rho) < 1e-24) break;

    if (iter === 0) {
      for (let i = 0; i < n; i++) p[i] = r[i];
    } else {
      const beta = (rho / rhoPrev) * (alpha / omega);
      for (let i = 0; i < n; i++) {
        p[i] = r[i] + beta * (p[i] - omega * v[i]);
      }
    }

    for (let i = 0; i < n; i++) y[i] = invDiag[i] * p[i];
    matvec(y, v);

    const rHatDotV = dot(rHat, v);
    if (Math.abs(rHatDotV) < 1e-24) break;
    alpha = rho / rHatDotV;

    let sNormSq = 0;
    for (let i = 0; i < n; i++) {
      const si = r[i] - alpha * v[i];
      s[i] = si;
      sNormSq += si * si;
    }
    if (sNormSq <= tolSq) {
      for (let i = 0; i < n; i++) x[i] += alpha * y[i];
      break;
    }

    for (let i = 0; i < n; i++) z[i] = invDiag[i] * s[i];
    matvec(z, t);

    const tDotT = dot(t, t);
    if (tDotT < 1e-24) {
      for (let i = 0; i < n; i++) x[i] += alpha * y[i];
      break;
    }
    omega = dot(t, s) / tDotT;

    rNormSq = 0;
    for (let i = 0; i < n; i++) {
      x[i] += alpha * y[i] + omega * z[i];
      const ri = s[i] - omega * t[i];
      r[i] = ri;
      rNormSq += ri * ri;
    }

    if (rNormSq <= tolSq || Math.abs(omega) < 1e-18) break;
    rhoPrev = rho;
  }
}

function wakeTriSolidAngleFlat(
  px: number, py: number, pz: number,
  x0: number, y0: number, z0: number,
  x1: number, y1: number, z1: number,
  x2: number, y2: number, z2: number,
  c2: number, c3h: number,
): number {
  const ax = x0 - px, ay = y0 - py, az = z0 - pz;
  const bx = x1 - px, by = y1 - py, bz = z1 - pz;
  const cx = x2 - px, cy = y2 - py, cz = z2 - pz;

  const la = Math.sqrt(ax * ax + ay * ay + az * az + c2);
  const lb = Math.sqrt(bx * bx + by * by + bz * bz + c2);
  const lc = Math.sqrt(cx * cx + cy * cy + cz * cz + c2);

  const num =
    ax * (by * cz - bz * cy) +
    ay * (bz * cx - bx * cz) +
    az * (bx * cy - by * cx);

  const ab = ax * bx + ay * by + az * bz;
  const bc = bx * cx + by * cy + bz * cz;
  const ca = cx * ax + cy * ay + cz * az;
  const den = la * lb * lc + ab * lc + bc * la + ca * lb + c3h;

  return Math.atan2(num, den) * TWO_INV_4PI;
}

/**
 * CPU reference 3D Morino Source–Doublet Panel Method + Automatic Kutta Wake + Sharp-Edge Separation.
 * Uses flat SoA TypedArrays, persistent scratch buffers, shared body/mirror XY terms, and 4x unrolled
 * BiCGSTAB for zero-allocation, bit-exact performance without changing the numerical formulation.
 */
export class PanelHydroCPU {
  private prevPhi = new Float32Array(0);
  private prevMeshTriCount = 0;

  // Persistent SoA & linear-solver scratch buffers
  private capN = 0;
  private matA = new Float32Array(0);
  private rhs = new Float32Array(0);
  private phiCur = new Float32Array(0);
  private bicgScratch: BiCGSTABScratch = createBiCGSTABScratch(1);
  private triToActive = new Int32Array(0);
  private wVerts = new Float64Array(0);

  private v0x = new Float64Array(0); private v0y = new Float64Array(0); private v0z = new Float64Array(0);
  private v1x = new Float64Array(0); private v1y = new Float64Array(0); private v1z = new Float64Array(0);
  private v2x = new Float64Array(0); private v2y = new Float64Array(0); private v2z = new Float64Array(0);
  private cx = new Float64Array(0);  private cy = new Float64Array(0);  private cz = new Float64Array(0);
  private nx = new Float64Array(0);  private ny = new Float64Array(0);  private nz = new Float64Array(0);
  private area = new Float64Array(0);
  private areaInv4Pi = new Float64Array(0);
  private sqrtArea = new Float64Array(0);
  private sigma = new Float64Array(0);
  private vrx = new Float64Array(0); private vry = new Float64Array(0); private vrz = new Float64Array(0);
  private meshTri = new Int32Array(0);

  public reset(): void {
    this.prevPhi.fill(0);
  }

  private ensureCapacity(N: number, triCount: number, vertCount: number): void {
    if (this.triToActive.length < triCount) {
      this.triToActive = new Int32Array(triCount);
    }
    if (this.wVerts.length < vertCount * 3) {
      this.wVerts = new Float64Array(vertCount * 3);
    }
    if (N > this.capN) {
      this.capN = Math.max(N, 256);
      const cap = this.capN;
      this.matA = new Float32Array(cap * cap);
      this.rhs = new Float32Array(cap);
      this.phiCur = new Float32Array(cap);
      this.bicgScratch = createBiCGSTABScratch(cap);

      this.v0x = new Float64Array(cap); this.v0y = new Float64Array(cap); this.v0z = new Float64Array(cap);
      this.v1x = new Float64Array(cap); this.v1y = new Float64Array(cap); this.v1z = new Float64Array(cap);
      this.v2x = new Float64Array(cap); this.v2y = new Float64Array(cap); this.v2z = new Float64Array(cap);
      this.cx = new Float64Array(cap);  this.cy = new Float64Array(cap);  this.cz = new Float64Array(cap);
      this.nx = new Float64Array(cap);  this.ny = new Float64Array(cap);  this.nz = new Float64Array(cap);
      this.area = new Float64Array(cap);
      this.areaInv4Pi = new Float64Array(cap);
      this.sqrtArea = new Float64Array(cap);
      this.sigma = new Float64Array(cap);
      this.vrx = new Float64Array(cap); this.vry = new Float64Array(cap); this.vrz = new Float64Array(cap);
      this.meshTri = new Int32Array(cap);
    }
  }

  public solve(
    mesh: HullMesh,
    state: RigidBodyState,
    massProps: MassProperties,
    config: PanelHydroConfig = defaultPanelHydroConfig(true),
    vesselLength = 16.0,
  ): PanelHydroResult {
    const triCount = mesh.triangleCount;
    const triCp = new Float32Array(triCount);

    if (this.prevMeshTriCount !== triCount) {
      this.prevPhi = new Float32Array(triCount);
      this.prevMeshTriCount = triCount;
    }

    const hullOrigin = getHullOriginWorld(state, massProps);
    const vcx = state.velCG.x, vcy = state.velCG.y, vcz = state.velCG.z;
    const omx = state.omega.x, omy = state.omega.y, omz = state.omega.z;
    const speedCg = Math.sqrt(vcx * vcx + vcy * vcy + vcz * vcz);
    const omegaMag = Math.sqrt(omx * omx + omy * omy + omz * omz);
    const refSpeed = Math.max(speedCg, omegaMag * vesselLength * 0.25);

    if (refSpeed < 0.04) {
      return {
        forceWorld: vec3(0, 0, 0),
        torqueWorld: vec3(0, 0, 0),
        potentialForceWorld: vec3(0, 0, 0),
        separationForceWorld: vec3(0, 0, 0),
        clrLocalX: Number.NaN,
        activePanelCount: 0,
        kuttaEdges: [],
        triCp,
      };
    }

    const vertCount = mesh.positions.length / 3;
    this.ensureCapacity(triCount, triCount, vertCount);

    // 1. Transform all vertices to world space via direct rotation matrix (zero Vec3 allocations)
    const qx = state.quat.x, qy = state.quat.y, qz = state.quat.z, qw = state.quat.w;
    const r00 = 1 - 2 * (qy * qy + qz * qz), r01 = 2 * (qx * qy - qz * qw), r02 = 2 * (qx * qz + qy * qw);
    const r10 = 2 * (qx * qy + qz * qw), r11 = 1 - 2 * (qx * qx + qz * qz), r12 = 2 * (qy * qz - qx * qw);
    const r20 = 2 * (qx * qz - qy * qw), r21 = 2 * (qy * qz + qx * qw), r22 = 1 - 2 * (qx * qx + qy * qy);
    const ox = hullOrigin.x, oy = hullOrigin.y, oz = hullOrigin.z;
    const pos = mesh.positions;
    const wv = this.wVerts;
    for (let i = 0; i < vertCount; i++) {
      const o = i * 3;
      const lx = pos[o], ly = pos[o + 1], lz = pos[o + 2];
      wv[o] = ox + r00 * lx + r01 * ly + r02 * lz;
      wv[o + 1] = oy + r10 * lx + r11 * ly + r12 * lz;
      wv[o + 2] = oz + r20 * lx + r21 * ly + r22 * lz;
    }

    // 2. Identify active submerged panels (centroid below waterLevelZ; clamp stray vertices to waterLevelZ)
    const waterZ = config.waterLevelZ;
    const twoWaterZ = 2.0 * waterZ;
    const triToActive = this.triToActive;
    triToActive.fill(-1, 0, triCount);
    const idx = mesh.indices;

    const v0xA = this.v0x, v0yA = this.v0y, v0zA = this.v0z;
    const v1xA = this.v1x, v1yA = this.v1y, v1zA = this.v1z;
    const v2xA = this.v2x, v2yA = this.v2y, v2zA = this.v2z;
    const cxA = this.cx, cyA = this.cy, czA = this.cz;
    const nxA = this.nx, nyA = this.ny, nzA = this.nz;
    const areaA = this.area, area4A = this.areaInv4Pi, sqrtAA = this.sqrtArea;
    const sigA = this.sigma, vrxA = this.vrx, vryA = this.vry, vrzA = this.vrz;
    const mTriA = this.meshTri;

    const cgx = state.posCG.x, cgy = state.posCG.y, cgz = state.posCG.z;
    let N = 0;

    for (let t = 0; t < triCount; t++) {
      const i0 = idx[t * 3] * 3;
      const i1 = idx[t * 3 + 1] * 3;
      const i2 = idx[t * 3 + 2] * 3;

      const x0 = wv[i0], y0 = wv[i0 + 1];
      let z0 = wv[i0 + 2];
      const x1 = wv[i1], y1 = wv[i1 + 1];
      let z1 = wv[i1 + 2];
      const x2 = wv[i2], y2 = wv[i2 + 1];
      let z2 = wv[i2 + 2];

      if (config.freeSurfaceMirror) {
        const czRaw = (z0 + z1 + z2) / 3;
        if (czRaw >= waterZ - 1e-4) continue;
        if (z0 > waterZ) z0 = waterZ;
        if (z1 > waterZ) z1 = waterZ;
        if (z2 > waterZ) z2 = waterZ;
      }

      const e1x = x1 - x0, e1y = y1 - y0, e1z = z1 - z0;
      const e2x = x2 - x0, e2y = y2 - y0, e2z = z2 - z0;
      const crx = e1y * e2z - e1z * e2y;
      const cry = e1z * e2x - e1x * e2z;
      const crz = e1x * e2y - e1y * e2x;
      const area2 = Math.sqrt(crx * crx + cry * cry + crz * crz);
      if (area2 < 1e-8) continue;

      const area = 0.5 * area2;
      const invA2 = 1.0 / area2;
      const nx = crx * invA2, ny = cry * invA2, nz = crz * invA2;
      const cx = (x0 + x1 + x2) / 3;
      const cy = (y0 + y1 + y2) / 3;
      const cz = (z0 + z1 + z2) / 3;

      const rx = cx - cgx, ry = cy - cgy, rz = cz - cgz;
      const vrx = vcx + omy * rz - omz * ry;
      const vry = vcy + omz * rx - omx * rz;
      const vrz = vcz + omx * ry - omy * rx;

      v0xA[N] = x0; v0yA[N] = y0; v0zA[N] = z0;
      v1xA[N] = x1; v1yA[N] = y1; v1zA[N] = z1;
      v2xA[N] = x2; v2yA[N] = y2; v2zA[N] = z2;
      cxA[N] = cx; cyA[N] = cy; czA[N] = cz;
      nxA[N] = nx; nyA[N] = ny; nzA[N] = nz;
      areaA[N] = area;
      area4A[N] = area * INV_4PI;
      sqrtAA[N] = Math.sqrt(area);
      vrxA[N] = vrx; vryA[N] = vry; vrzA[N] = vrz;
      sigA[N] = vrx * nx + vry * ny + vrz * nz;
      mTriA[N] = t;

      triToActive[t] = N;
      N++;
    }

    if (N === 0) {
      return {
        forceWorld: vec3(0, 0, 0),
        torqueWorld: vec3(0, 0, 0),
        potentialForceWorld: vec3(0, 0, 0),
        separationForceWorld: vec3(0, 0, 0),
        clrLocalX: Number.NaN,
        activePanelCount: 0,
        kuttaEdges: [],
        triCp,
      };
    }

    // Mean downstream flow direction (fluid motion relative to ship = -velCG)
    const fwdWorld = vec3(r00, r10, r20);
    const portWorld = vec3(r01, r11, r21);
    const flowDir =
      speedCg > 0.1
        ? v3Normalize(vec3(-vcx, -vcy, -vcz))
        : v3Normalize(vec3(-fwdWorld.x, -fwdWorld.y, -fwdWorld.z));

    // 3. Detect Kutta trailing edges automatically from sharp manifold edges + local downstream orientation
    //    Also classify non-trailing submerged sharp edges for cross-flow separation (timber bar keel / chines!)
    const kuttaEdges: KuttaWakeEdge[] = [];
    const wakeLen = Math.max(8.0, vesselLength * config.wakeLengthFactor);

    let sepFx = 0, sepFy = 0, sepFz = 0;
    let sepTx = 0, sepTy = 0, sepTz = 0;

    for (const edge of mesh.edges) {
      if (!edge.isSharp) continue;
      const pL = triToActive[edge.triL];
      const pR = triToActive[edge.triR];
      if (pL < 0 || pR < 0) continue;

      const iA = edge.vA * 3;
      const iB = edge.vB * 3;
      const eAx = wv[iA], eAy = wv[iA + 1];
      let eAz = wv[iA + 2];
      const eBx = wv[iB], eBy = wv[iB + 1];
      let eBz = wv[iB + 2];
      if (config.freeSurfaceMirror) {
        if (eAz > waterZ && eBz > waterZ) continue;
        if (eAz > waterZ) eAz = waterZ;
        if (eBz > waterZ) eBz = waterZ;
      }

      const evx = eBx - eAx, evy = eBy - eAy, evz = eBz - eAz;
      const edgeLen = Math.sqrt(evx * evx + evy * evy + evz * evz);
      if (edgeLen < 1e-4) continue;
      const etx = evx / edgeLen, ety = evy / edgeLen, etz = evz / edgeLen;

      const nLx = nxA[pL], nLy = nyA[pL], nLz = nzA[pL];
      const nRx = nxA[pR], nRy = nyA[pR], nRz = nzA[pR];
      const avgN = v3Normalize(vec3(nLx + nRx, nLy + nRy, nLz + nRz));
      const midX = 0.5 * (eAx + eBx), midY = 0.5 * (eAy + eBy), midZ = 0.5 * (eAz + eBz);
      const rmx = midX - cgx, rmy = midY - cgy, rmz = midZ - cgz;
      const vlbx = vcx + omy * rmz - omz * rmy;
      const vlby = vcy + omz * rmx - omx * rmz;
      const vlbz = vcz + omx * rmy - omy * rmx;
      const vFlowMag = Math.sqrt(vlbx * vlbx + vlby * vlby + vlbz * vlbz);
      const localFlowDir =
        vFlowMag > 0.05 ? vec3(-vlbx / vFlowMag, -vlby / vFlowMag, -vlbz / vFlowMag) : flowDir;

      const isVerticalish = Math.abs(etz) > 0.55;
      const opposesLaterally = nLx * nRx + nLy * nRy + nLz * nRz < -0.15;
      const facesDownstream = v3Dot(avgN, localFlowDir) > 0.15;

      if (isVerticalish && opposesLaterally && facesDownstream) {
        let useL = pL;
        let useR = pR;
        let wNormal = v3Normalize(vec3(nLx - nRx, nLy - nRy, nLz - nRz));
        if (v3Dot(wNormal, portWorld) < 0) {
          useL = pR;
          useR = pL;
          wNormal = vec3(-wNormal.x, -wNormal.y, -wNormal.z);
        }

        let pA = vec3(eAx, eAy, eAz);
        let pB = vec3(eBx, eBy, eBz);
        const wakeDir = v3Normalize(vec3(localFlowDir.x, localFlowDir.y, 0));
        const testN = v3Cross(v3Sub(pB, pA), wakeDir);
        if (v3Dot(testN, wNormal) < 0) {
          const tmp = pA;
          pA = pB;
          pB = tmp;
        }

        kuttaEdges.push({
          pA,
          pB,
          panelL: useL,
          panelR: useR,
          wakeNormal: wNormal,
          wakeDir,
          gamma: 0,
        });
      } else if (config.enableSharpEdgeSeparation && vFlowMag > 0.05 && v3Dot(avgN, localFlowDir) > -0.45) {
        const crossDir = v3Normalize(v3Cross(vec3(etx, ety, etz), avgN));
        const vCross = vlbx * crossDir.x + vlby * crossDir.y + vlbz * crossDir.z;
        const hEff = (1.35 * Math.sqrt(areaA[pL] * areaA[pR])) / edgeLen;
        const sepArea = edgeLen * Math.min(hEff, 0.85);
        const aftFace = Math.max(0, v3Dot(avgN, localFlowDir));
        const edgeCd = config.sharpEdgeCd * (1.0 - 0.82 * aftFace * aftFace);
        const sharpness = Math.sin(0.5 * edge.dihedralRad);
        const fSepMag = -0.5 * SEAWATER_DENSITY * edgeCd * sharpness * Math.abs(vCross) * vCross * sepArea;

        const dfx = fSepMag * crossDir.x;
        const dfy = fSepMag * crossDir.y;
        const dfz = fSepMag * crossDir.z;
        sepFx += dfx;
        sepFy += dfy;
        sepFz += dfz;
        sepTx += rmy * dfz - rmz * dfy;
        sepTy += rmz * dfx - rmx * dfz;
        sepTz += rmx * dfy - rmy * dfx;
      }
    }

    // 4. Assemble Morino Dirichlet linear system:
    //    (0.5 * I + C_body + C_mirror + C_wake) * phi = -B_total * sigma
    //    Fuses body + mirror in flat SoA arrays and reuses shared XY dot/cross terms!
    const A = this.matA;
    const rhs = this.rhs;
    const useMirror = config.freeSurfaceMirror;

    for (let i = 0; i < N; i++) {
      const px = cxA[i], py = cyA[i], pz = czA[i];
      const pzMirRef = twoWaterZ - pz;
      const rowOff = i * N;
      let bi = 0;

      for (let j = 0; j < N; j++) {
        const aj = areaA[j];
        const a4j = area4A[j];
        const dx = px - cxA[j];
        const dy = py - cyA[j];
        const dxy2 = dx * dx + dy * dy;

        const ax = v0xA[j] - px, ay = v0yA[j] - py;
        const bx = v1xA[j] - px, by = v1yA[j] - py;
        const cx = v2xA[j] - px, cy = v2yA[j] - py;
        const axy2 = ax * ax + ay * ay;
        const bxy2 = bx * bx + by * by;
        const cxy2 = cx * cx + cy * cy;
        const abxy = ax * bx + ay * by;
        const bcxy = bx * cx + by * cy;
        const caxy = cx * ax + cy * ay;
        const bxyCross = bx * cy - by * cx;

        let cij = 0;
        let bij = 0;

        if (i === j) {
          cij = 0.5;
          bij = sqrtAA[j] * INV_2SQRTPI;
        } else {
          const az = v0zA[j] - pz;
          const bz = v1zA[j] - pz;
          const cz = v2zA[j] - pz;
          const la = Math.sqrt(axy2 + az * az);
          const lb = Math.sqrt(bxy2 + bz * bz);
          const lc = Math.sqrt(cxy2 + cz * cz);
          if (la >= 1e-9 && lb >= 1e-9 && lc >= 1e-9) {
            const num =
              ax * (by * cz - bz * cy) +
              ay * (bz * cx - bx * cz) +
              az * bxyCross;
            const den =
              la * lb * lc +
              (abxy + az * bz) * lc +
              (bcxy + bz * cz) * la +
              (caxy + cz * az) * lb;
            cij = Math.atan2(num, den) * TWO_INV_4PI;
          }

          const dz = pz - czA[j];
          const d2 = dxy2 + dz * dz;
          if (d2 > 4.8 * aj) {
            bij = a4j / Math.sqrt(d2);
          } else {
            const m0x = 0.5 * (ax + bx), m0y = 0.5 * (ay + by), m0z = 0.5 * (az + bz);
            const m1x = 0.5 * (bx + cx), m1y = 0.5 * (by + cy), m1z = 0.5 * (bz + cz);
            const m2x = 0.5 * (cx + ax), m2y = 0.5 * (cy + ay), m2z = 0.5 * (cz + az);
            const eps = 1e-4 * sqrtAA[j] + 1e-6;
            const r0 = Math.sqrt(m0x * m0x + m0y * m0y + m0z * m0z) + eps;
            const r1 = Math.sqrt(m1x * m1x + m1y * m1y + m1z * m1z) + eps;
            const r2 = Math.sqrt(m2x * m2x + m2y * m2y + m2z * m2z) + eps;
            bij = (a4j / 3) * (1 / r0 + 1 / r1 + 1 / r2);
          }
        }

        if (useMirror) {
          // Mirror across z = waterZ swaps v1 <-> v2: ma = (ax,ay,maz), mb = (cx,cy,mbz), mc = (bx,by,mcz)
          const maz = pzMirRef - v0zA[j];
          const mbz = pzMirRef - v2zA[j];
          const mcz = pzMirRef - v1zA[j];
          const mla = Math.sqrt(axy2 + maz * maz);
          const mlb = Math.sqrt(cxy2 + mbz * mbz);
          const mlc = Math.sqrt(bxy2 + mcz * mcz);
          if (mla >= 1e-9 && mlb >= 1e-9 && mlc >= 1e-9) {
            const mnum =
              ax * (cy * mcz - mbz * by) +
              ay * (mbz * bx - cx * mcz) -
              maz * bxyCross;
            const mden =
              mla * mlb * mlc +
              (caxy + maz * mbz) * mlc +
              (bcxy + mbz * mcz) * mla +
              (abxy + mcz * maz) * mlb;
            cij += Math.atan2(mnum, mden) * TWO_INV_4PI;
          }

          const dzM = czA[j] - pzMirRef;
          const d2M = dxy2 + dzM * dzM;
          if (d2M > 4.8 * aj) {
            bij += a4j / Math.sqrt(d2M);
          } else {
            const m0x = 0.5 * (ax + cx), m0y = 0.5 * (ay + cy), m0z = 0.5 * (maz + mbz);
            const m1x = 0.5 * (cx + bx), m1y = 0.5 * (cy + by), m1z = 0.5 * (mbz + mcz);
            const m2x = 0.5 * (bx + ax), m2y = 0.5 * (by + ay), m2z = 0.5 * (mcz + maz);
            const eps = 1e-4 * sqrtAA[j] + 1e-6;
            const r0 = Math.sqrt(m0x * m0x + m0y * m0y + m0z * m0z) + eps;
            const r1 = Math.sqrt(m1x * m1x + m1y * m1y + m1z * m1z) + eps;
            const r2 = Math.sqrt(m2x * m2x + m2y * m2y + m2z * m2z) + eps;
            bij += (a4j / 3) * (1 / r0 + 1 / r1 + 1 / r2);
          }
        }

        A[rowOff + j] = cij;
        bi -= bij * sigA[j];
      }
      rhs[i] = bi;
    }

    // Fold Kutta wake doublet influences directly into columns panelL (+C_iw) and panelR (-C_iw)
    for (const ke of kuttaEdges) {
      const pAx = ke.pA.x, pAy = ke.pA.y, pAz = ke.pA.z;
      const pBx = ke.pB.x, pBy = ke.pB.y, pBz = ke.pB.z;
      const edx = pBx - pAx, edy = pBy - pAy, edz = pBz - pAz;
      const edgeLen = Math.sqrt(edx * edx + edy * edy + edz * edz);
      const wakeCore = 0.08 * edgeLen + 0.035;
      const c2 = wakeCore * wakeCore;
      const c3h = c2 * wakeCore * 0.5;
      const pAFx = pAx + ke.wakeDir.x * wakeLen;
      const pAFy = pAy + ke.wakeDir.y * wakeLen;
      const pAFz = pAz + ke.wakeDir.z * wakeLen;
      const pBFx = pBx + ke.wakeDir.x * wakeLen;
      const pBFy = pBy + ke.wakeDir.y * wakeLen;
      const pBFz = pBz + ke.wakeDir.z * wakeLen;

      const mpAz = twoWaterZ - pAz;
      const mpBz = twoWaterZ - pBz;
      const mpAFz = twoWaterZ - pAFz;
      const mpBFz = twoWaterZ - pBFz;
      const pL = ke.panelL;
      const pR = ke.panelR;

      for (let i = 0; i < N; i++) {
        const px = cxA[i], py = cyA[i], pz = czA[i];
        let ciw =
          wakeTriSolidAngleFlat(px, py, pz, pAx, pAy, pAz, pBx, pBy, pBz, pBFx, pBFy, pBFz, c2, c3h) +
          wakeTriSolidAngleFlat(px, py, pz, pAx, pAy, pAz, pBFx, pBFy, pBFz, pAFx, pAFy, pAFz, c2, c3h);
        if (useMirror) {
          ciw +=
            wakeTriSolidAngleFlat(px, py, pz, pBx, pBy, mpBz, pAx, pAy, mpAz, pAFx, pAFy, mpAFz, c2, c3h) +
            wakeTriSolidAngleFlat(px, py, pz, pBx, pBy, mpBz, pAFx, pAFy, mpAFz, pBFx, pBFy, mpBFz, c2, c3h);
        }
        const rowOff = i * N;
        A[rowOff + pL] += ciw;
        A[rowOff + pR] -= ciw;
      }
    }

    // 5. Solve A * phi = rhs via Right-Diagonal-Preconditioned BiCGSTAB
    const phiCur = this.phiCur;
    for (let i = 0; i < N; i++) {
      phiCur[i] = this.prevPhi[mTriA[i]];
    }
    solveBiCGSTAB(A, rhs, phiCur, N, config.solverIterations, 1e-5, this.bicgScratch);

    // Cache solution for next frame's warm start (with NaN/explosion guard)
    let phiValid = true;
    this.prevPhi.fill(0);
    for (let i = 0; i < N; i++) {
      if (Number.isFinite(phiCur[i]) && Math.abs(phiCur[i]) < 1e4) {
        this.prevPhi[mTriA[i]] = phiCur[i];
      } else {
        phiValid = false;
        phiCur[i] = 0;
      }
    }
    if (!phiValid) this.prevPhi.fill(0);
    for (const ke of kuttaEdges) {
      const gRaw = phiValid ? phiCur[ke.panelL] - phiCur[ke.panelR] : 0;
      ke.gamma = Number.isFinite(gRaw) ? Math.max(-200, Math.min(200, gRaw)) : 0;
    }

    // 6. Compute tangential surface velocities via least-squares surface gradient of total potential
    //    Phi = phi_inf + phi_pert (across smooth non-sharp neighbors), then Bernoulli dynamic pressure!
    let potFx = 0, potFy = 0, potFz = 0;
    let potTx = 0, potTy = 0, potTz = 0;

    let sideForceAcc = 0;
    let sideMomentXAcc = 0;

    const qRef = 0.5 * SEAWATER_DENSITY * refSpeed * refSpeed;
    const smNb = mesh.smoothNeighbors;

    for (let i = 0; i < N; i++) {
      const nX = nxA[i], nY = nyA[i], nZ = nzA[i];

      // Build orthonormal tangent basis (e1, e2) on panel i
      let e1x: number, e1y: number, e1z: number;
      if (Math.abs(nZ) < 0.85) {
        // cross((0, 0, 1), n) = (-ny, nx, 0)
        const invL = 1.0 / Math.sqrt(nY * nY + nX * nX);
        e1x = -nY * invL; e1y = nX * invL; e1z = 0;
      } else {
        // cross((1, 0, 0), n) = (0, -nz, ny)
        const invL = 1.0 / Math.sqrt(nZ * nZ + nY * nY);
        e1x = 0; e1y = -nZ * invL; e1z = nY * invL;
      }
      const e2x = nY * e1z - nZ * e1y;
      const e2y = nZ * e1x - nX * e1z;
      const e2z = nX * e1y - nY * e1x;

      // Freestream tangential velocity on panel i: v_inf_t = (-vRel) projected onto tangent plane
      const vrx = vrxA[i], vry = vryA[i], vrz = vrzA[i];
      const vix = -vrx, viy = -vry, viz = -vrz;
      const vInfN = vix * nX + viy * nY + viz * nZ;
      const vInfTx = vix - vInfN * nX;
      const vInfTy = viy - vInfN * nY;
      const vInfTz = viz - vInfN * nZ;

      let m00 = 1e-6, m01 = 0, m11 = 1e-6;
      let r0 = 0, r1 = 0;
      const phiI = phiCur[i];
      const cix = cxA[i], ciy = cyA[i], ciz = czA[i];

      const addNeighbor = (nbActive: number, weight: number): void => {
        if (nbActive < 0 || nbActive === i) return;
        const dpx = cxA[nbActive] - cix;
        const dpy = cyA[nbActive] - ciy;
        const dpz = czA[nbActive] - ciz;
        const du = dpx * e1x + dpy * e1y + dpz * e1z;
        const dv = dpx * e2x + dpy * e2y + dpz * e2z;
        const dPhi = phiCur[nbActive] - phiI;
        const w = weight / (du * du + dv * dv + 1e-6);
        m00 += w * du * du;
        m01 += w * du * dv;
        m11 += w * dv * dv;
        r0 += w * du * dPhi;
        r1 += w * dv * dPhi;
      };

      const mTri = mTriA[i];
      for (let s = 0; s < 3; s++) {
        const nbMeshTri = smNb[mTri * 3 + s];
        if (nbMeshTri < 0) continue;
        const nbActive = triToActive[nbMeshTri];
        if (nbActive < 0) continue;
        addNeighbor(nbActive, 1.0);
        for (let s2 = 0; s2 < 3; s2++) {
          const nb2Mesh = smNb[nbMeshTri * 3 + s2];
          if (nb2Mesh >= 0 && nb2Mesh !== mTri) {
            addNeighbor(triToActive[nb2Mesh], 0.25);
          }
        }
      }

      const det = m00 * m11 - m01 * m01;
      let gu = 0, gv = 0;
      if (det > 1e-10) {
        gu = (m11 * r0 - m01 * r1) / det;
        gv = (-m01 * r0 + m00 * r1) / det;
      }

      const vTotX = vInfTx + gu * e1x + gv * e2x;
      const vTotY = vInfTy + gu * e1y + gv * e2y;
      const vTotZ = vInfTz + gu * e1z + gv * e2z;

      const vInfSq = Math.min(900.0, vrx * vrx + vry * vry + vrz * vrz);
      const vTotSq = vTotX * vTotX + vTotY * vTotY + vTotZ * vTotZ;

      const cpRaw = vInfSq > 1e-6 && Number.isFinite(vTotSq) ? 1.0 - vTotSq / vInfSq : 0;
      const cpClamped = Math.max(-2.6, Math.min(1.0, cpRaw));
      const pDyn = 0.5 * SEAWATER_DENSITY * vInfSq * cpClamped;
      triCp[mTri] = qRef > 1e-4 ? Math.max(-2.5, Math.min(1.0, pDyn / qRef)) : 0;

      const fMag = -pDyn * areaA[i];
      const dfx = fMag * nX;
      const dfy = fMag * nY;
      const dfz = fMag * nZ;

      const rx = cix - cgx, ry = ciy - cgy, rz = ciz - cgz;
      potFx += dfx;
      potFy += dfy;
      potFz += dfz;
      potTx += ry * dfz - rz * dfy;
      potTy += rz * dfx - rx * dfz;
      potTz += rx * dfy - ry * dfx;

      const sideF = dfx * portWorld.x + dfy * portWorld.y + dfz * portWorld.z;
      const localX = (cix - ox) * fwdWorld.x + (ciy - oy) * fwdWorld.y + (ciz - oz) * fwdWorld.z;
      sideForceAcc += sideF;
      sideMomentXAcc += sideF * localX;
    }

    // Enforce exact d'Alembert / Trefftz-plane potential-flow longitudinal drag
    if (speedCg > 0.1) {
      let inducedDrag = 0;
      for (const ke of kuttaEdges) {
        const edgeLen = v3Len(v3Sub(ke.pB, ke.pA));
        const mid = vec3(0.5 * (ke.pA.x + ke.pB.x), 0.5 * (ke.pA.y + ke.pB.y), 0.5 * (ke.pA.z + ke.pB.z));
        let wInd = 0;
        for (const other of kuttaEdges) {
          const rA = v3Sub(mid, other.pA);
          const rB = v3Sub(mid, other.pB);
          const crossA = v3Cross(other.wakeDir, rA);
          const crossB = v3Cross(other.wakeDir, rB);
          const core = 0.08 * edgeLen + 0.03;
          const dA2 = v3Dot(crossA, crossA) + core * core;
          const dB2 = v3Dot(crossB, crossB) + core * core;
          const vIndA = v3Scale(crossA, (other.gamma * INV_4PI) / dA2);
          const vIndB = v3Scale(crossB, (-other.gamma * INV_4PI) / dB2);
          wInd += v3Dot(v3Add(vIndA, vIndB), ke.wakeNormal);
        }
        inducedDrag += 0.5 * SEAWATER_DENSITY * Math.abs(ke.gamma * wInd) * edgeLen;
      }
      const currentDrag = potFx * flowDir.x + potFy * flowDir.y + potFz * flowDir.z;
      const corrD = inducedDrag - currentDrag;
      potFx += flowDir.x * corrD;
      potFy += flowDir.y * corrD;
      potFz += flowDir.z * corrD;
    }

    const totalFx = potFx + sepFx;
    const totalFy = potFy + sepFy;
    const totalFz = potFz + sepFz;
    const totalTx = potTx + sepTx;
    const totalTy = potTy + sepTy;
    const totalTz = potTz + sepTz;

    const sepSide = sepFx * portWorld.x + sepFy * portWorld.y + sepFz * portWorld.z;
    const totalSide = sideForceAcc + sepSide;
    const clrLocalX = Math.abs(totalSide) > 50 ? sideMomentXAcc / totalSide : Number.NaN;

    return {
      forceWorld: vec3(totalFx, totalFy, totalFz),
      torqueWorld: vec3(totalTx, totalTy, totalTz),
      potentialForceWorld: vec3(potFx, potFy, potFz),
      separationForceWorld: vec3(sepFx, sepFy, sepFz),
      clrLocalX,
      activePanelCount: N,
      kuttaEdges,
      triCp,
    };
  }
}
