import { HullMesh } from '../geometry/mesh';
import { quatRotateVec3 } from '../math/quat';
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
  /** Number of damped-Jacobi iterations for solving A * phi = b */
  solverIterations: number;
  /** Damped-Jacobi relaxation factor omega (0.65..0.85) */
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

  const la = Math.hypot(ax, ay, az);
  const lb = Math.hypot(bx, by, bz);
  const lc = Math.hypot(cx, cy, cz);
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

  return (2 * Math.atan2(num, den)) * INV_4PI;
}

/**
 * Single-layer source potential integral (1 / 4pi) * int_T (1 / |p - y|) dS.
 * Uses 4-point Dunavant triangle quadrature in near-field and monopole in far-field.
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
    return Math.sqrt(Math.max(0, area)) / (2 * Math.sqrt(Math.PI));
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
  const m0x = 0.5 * (v0.x + v1.x), m0y = 0.5 * (v0.y + v1.y), m0z = 0.5 * (v0.z + v1.z);
  const m1x = 0.5 * (v1.x + v2.x), m1y = 0.5 * (v1.y + v2.y), m1z = 0.5 * (v1.z + v2.z);
  const m2x = 0.5 * (v2.x + v0.x), m2y = 0.5 * (v2.y + v0.y), m2z = 0.5 * (v2.z + v0.z);

  const eps = 1e-4 * Math.sqrt(area) + 1e-6;
  const r0 = Math.hypot(p.x - m0x, p.y - m0y, p.z - m0z) + eps;
  const r1 = Math.hypot(p.x - m1x, p.y - m1y, p.z - m1z) + eps;
  const r2 = Math.hypot(p.x - m2x, p.y - m2y, p.z - m2z) + eps;

  return (area * INV_4PI / 3) * (1 / r0 + 1 / r1 + 1 / r2);
}

/**
 * Desingularized solid angle Omega / (4*pi) for a trailing wake triangle so an upstream wake
 * sheet (e.g. fin keel wake at y=0) passing through a downstream appendage (spade rudder at y=0)
 * transitions smoothly without a discontinuous +/- 0.5 jump singularity.
 */
function wakeTriangleSolidAngleOver4Pi(
  p: Vec3,
  v0: Vec3,
  v1: Vec3,
  v2: Vec3,
  core: number,
): number {
  const ax = v0.x - p.x, ay = v0.y - p.y, az = v0.z - p.z;
  const bx = v1.x - p.x, by = v1.y - p.y, bz = v1.z - p.z;
  const cx = v2.x - p.x, cy = v2.y - p.y, cz = v2.z - p.z;

  const c2 = core * core;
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
  // Regularize plane-crossing denominator smoothly with core^3 scale
  const den = la * lb * lc + ab * lc + bc * la + ca * lb + c2 * core * 0.5;

  return (2 * Math.atan2(num, den)) * INV_4PI;
}

/**
 * Quad wake doublet influence = sum of 2 triangles (pA, pB, pB_far) and (pA, pB_far, pA_far)
 * oriented so its normal aligns with `wakeNormal`.
 */
function wakeQuadSolidAngleOver4Pi(
  obs: Vec3,
  pA: Vec3,
  pB: Vec3,
  pBFar: Vec3,
  pAFar: Vec3,
  core: number,
): number {
  return (
    wakeTriangleSolidAngleOver4Pi(obs, pA, pB, pBFar, core) +
    wakeTriangleSolidAngleOver4Pi(obs, pA, pBFar, pAFar, core)
  );
}

/**
 * Diagonal-preconditioned BiCGSTAB solver for dense non-symmetric BEM systems A * x = b.
 * Converges reliably in ~8-20 iterations even on thin lifting NACA foils with Kutta wakes.
 */
export function solveBiCGSTAB(
  A: Float32Array,
  b: Float32Array,
  x: Float32Array,
  n: number,
  maxIter = 24,
  relTol = 1e-5,
): void {
  const invDiag = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const d = A[i * n + i];
    invDiag[i] = Math.abs(d) > 1e-6 ? 1.0 / d : 1.0;
  }

  const matvec = (vec: Float32Array, out: Float32Array): void => {
    for (let i = 0; i < n; i++) {
      const row = i * n;
      let sum = 0;
      for (let j = 0; j < n; j++) {
        sum += A[row + j] * vec[j];
      }
      out[i] = sum;
    }
  };

  const dot = (u: Float32Array, v: Float32Array): number => {
    let s = 0;
    for (let i = 0; i < n; i++) s += u[i] * v[i];
    return s;
  };

  const r = new Float32Array(n);
  const rHat = new Float32Array(n);
  const p = new Float32Array(n);
  const v = new Float32Array(n);
  const s = new Float32Array(n);
  const t = new Float32Array(n);
  const y = new Float32Array(n);
  const z = new Float32Array(n);

  matvec(x, v);
  let bNormSq = 0;
  let rNormSq = 0;
  for (let i = 0; i < n; i++) {
    r[i] = b[i] - v[i];
    rHat[i] = r[i];
    bNormSq += b[i] * b[i];
    rNormSq += r[i] * r[i];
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
      p.set(r);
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
      s[i] = r[i] - alpha * v[i];
      sNormSq += s[i] * s[i];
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
      r[i] = s[i] - omega * t[i];
      rNormSq += r[i] * r[i];
    }

    if (rNormSq <= tolSq || Math.abs(omega) < 1e-18) break;
    rhoPrev = rho;
  }
}

/**
 * CPU reference 3D Morino Source–Doublet Panel Method + Automatic Kutta Wake + Sharp-Edge Separation.
 * Supports warm-starting `prevPhi` across timesteps for fast convergence.
 */
export class PanelHydroCPU {
  private prevPhi = new Float32Array(0);
  private prevMeshTriCount = 0;

  public reset(): void {
    this.prevPhi.fill(0);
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
    const speedCg = Math.hypot(state.velCG.x, state.velCG.y, state.velCG.z);
    const omegaMag = Math.hypot(state.omega.x, state.omega.y, state.omega.z);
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

    // 1. Transform all vertices to world space
    const vertCount = mesh.positions.length / 3;
    const worldVerts: Vec3[] = new Array(vertCount);
    for (let i = 0; i < vertCount; i++) {
      const local = vec3(mesh.positions[i * 3], mesh.positions[i * 3 + 1], mesh.positions[i * 3 + 2]);
      worldVerts[i] = v3Add(hullOrigin, quatRotateVec3(state.quat, local));
    }

    // 2. Identify active submerged panels (centroid below waterLevelZ; clamp stray vertices to waterLevelZ)
    const waterZ = config.waterLevelZ;
    const triToActive = new Int32Array(triCount);
    triToActive.fill(-1);

    interface ActivePanel {
      meshTri: number;
      v0: Vec3;
      v1: Vec3;
      v2: Vec3;
      centroid: Vec3;
      normal: Vec3;
      area: number;
      /** Local body velocity relative to stationary water: v_CG + omega x (c - posCG) */
      vRel: Vec3;
      /** Source strength sigma = vRel . n */
      sigma: number;
    }
    const panels: ActivePanel[] = [];

    for (let t = 0; t < triCount; t++) {
      const i0 = mesh.indices[t * 3];
      const i1 = mesh.indices[t * 3 + 1];
      const i2 = mesh.indices[t * 3 + 2];

      let v0 = worldVerts[i0];
      let v1 = worldVerts[i1];
      let v2 = worldVerts[i2];

      if (config.freeSurfaceMirror) {
        const czRaw = (v0.z + v1.z + v2.z) / 3;
        if (czRaw >= waterZ - 1e-4) continue;
        // Clamp any dry vertex to waterplane so double-body meets mirror cleanly
        if (v0.z > waterZ) v0 = vec3(v0.x, v0.y, waterZ);
        if (v1.z > waterZ) v1 = vec3(v1.x, v1.y, waterZ);
        if (v2.z > waterZ) v2 = vec3(v2.x, v2.y, waterZ);
      }

      const cross = v3Cross(v3Sub(v1, v0), v3Sub(v2, v0));
      const area2 = v3Len(cross);
      if (area2 < 1e-8) continue;

      const area = 0.5 * area2;
      const normal = vec3(cross.x / area2, cross.y / area2, cross.z / area2);
      const centroid = vec3(
        (v0.x + v1.x + v2.x) / 3,
        (v0.y + v1.y + v2.y) / 3,
        (v0.z + v1.z + v2.z) / 3,
      );

      const r = v3Sub(centroid, state.posCG);
      const vRel = v3Add(state.velCG, v3Cross(state.omega, r));
      const sigma = v3Dot(vRel, normal);

      triToActive[t] = panels.length;
      panels.push({ meshTri: t, v0, v1, v2, centroid, normal, area, vRel, sigma });
    }

    const N = panels.length;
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
    const fwdWorld = quatRotateVec3(state.quat, vec3(1, 0, 0));
    const flowDir =
      speedCg > 0.1
        ? v3Normalize(vec3(-state.velCG.x, -state.velCG.y, -state.velCG.z))
        : v3Normalize(vec3(-fwdWorld.x, -fwdWorld.y, -fwdWorld.z));

    // 3. Detect Kutta trailing edges automatically from sharp manifold edges + local downstream orientation
    //    Also classify non-trailing submerged sharp edges for cross-flow separation (timber bar keel / chines!)
    const kuttaEdges: KuttaWakeEdge[] = [];
    const wakeLen = Math.max(8.0, vesselLength * config.wakeLengthFactor);
    const portWorld = quatRotateVec3(state.quat, vec3(0, 1, 0));

    let sepFx = 0, sepFy = 0, sepFz = 0;
    let sepTx = 0, sepTy = 0, sepTz = 0;

    for (const edge of mesh.edges) {
      if (!edge.isSharp) continue;
      const pL = triToActive[edge.triL];
      const pR = triToActive[edge.triR];
      if (pL < 0 || pR < 0) continue;

      const panL = panels[pL];
      const panR = panels[pR];

      let eA = worldVerts[edge.vA];
      let eB = worldVerts[edge.vB];
      if (config.freeSurfaceMirror) {
        if (eA.z > waterZ && eB.z > waterZ) continue;
        if (eA.z > waterZ) eA = vec3(eA.x, eA.y, waterZ);
        if (eB.z > waterZ) eB = vec3(eB.x, eB.y, waterZ);
      }

      const edgeVec = v3Sub(eB, eA);
      const edgeLen = v3Len(edgeVec);
      if (edgeLen < 1e-4) continue;
      const edgeTan = vec3(edgeVec.x / edgeLen, edgeVec.y / edgeLen, edgeVec.z / edgeLen);

      // Average outward normal of the two faces meeting at this sharp edge
      const avgN = v3Normalize(v3Add(panL.normal, panR.normal));
      const mid = vec3(0.5 * (eA.x + eB.x), 0.5 * (eA.y + eB.y), 0.5 * (eA.z + eB.z));
      const rMid = v3Sub(mid, state.posCG);
      const vLocalBody = v3Add(state.velCG, v3Cross(state.omega, rMid));
      const vLocalFlow = vec3(-vLocalBody.x, -vLocalBody.y, -vLocalBody.z);
      const vFlowMag = v3Len(vLocalFlow);
      const localFlowDir = vFlowMag > 0.05 ? v3Scale(vLocalFlow, 1 / vFlowMag) : flowDir;

      // Trailing-edge test:
      // 1) Sharp knife/foil trailing edge (dihedral > 110 deg) OR sternpost ridge facing downstream
      // 2) Edge is primarily vertical/lifting-span (not horizontal bar keel bottom edge!)
      // 3) Faces oppose each other laterally (port vs starboard) and average normal points downstream (+flowDir)
      const isVerticalish = Math.abs(edgeTan.z) > 0.55;
      const opposesLaterally = v3Dot(panL.normal, panR.normal) < -0.15;
      const facesDownstream = v3Dot(avgN, localFlowDir) > 0.15;

      if (isVerticalish && opposesLaterally && facesDownstream) {
        // Orient panelL as the +port-ish side so wakeNormal aligns cleanly with (panL.normal - panR.normal)
        let useL = pL;
        let useR = pR;
        let wNormal = v3Normalize(v3Sub(panL.normal, panR.normal));
        if (v3Dot(wNormal, portWorld) < 0) {
          useL = pR;
          useR = pL;
          wNormal = vec3(-wNormal.x, -wNormal.y, -wNormal.z);
        }

        // Order (pA, pB) so cross(pB - pA, wakeDir) aligns with +wNormal!
        // Check: for triangle (pA, pB, pBFar), normal is cross(pB - pA, wakeDir).
        let pA = eA;
        let pB = eB;
        const wakeDir = v3Normalize(vec3(localFlowDir.x, localFlowDir.y, 0));
        const testN = v3Cross(v3Sub(pB, pA), wakeDir);
        if (v3Dot(testN, wNormal) < 0) {
          pA = eB;
          pB = eA;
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
      } else if (config.enableSharpEdgeSeparation && vFlowMag > 0.05) {
        // Non-trailing sharp edge (e.g., 90-degree timber bar keel bottom edges, hard chines, transom!):
        // Flow moving laterally across a sharp edge separates and sheds longitudinal vortices.
        // Cross-flow vector perpendicular to edge tangent AND perpendicular to average outward normal:
        const crossDir = v3Normalize(v3Cross(edgeTan, avgN));
        const vCross = v3Dot(vLocalBody, crossDir);
        // Effective separation strip width scales with adjacent panel height perpendicular to edge
        const hEff = 0.5 * (panL.area + panR.area) / edgeLen;
        const sepArea = edgeLen * Math.min(hEff, 1.2);
        // Scale by sin(dihedral/2) so 90-deg bar keel edges separate strongly while gentle creases don't
        const sharpness = Math.sin(0.5 * edge.dihedralRad);
        const fSepMag = -0.5 * SEAWATER_DENSITY * config.sharpEdgeCd * sharpness * Math.abs(vCross) * vCross * sepArea;

        const dfx = fSepMag * crossDir.x;
        const dfy = fSepMag * crossDir.y;
        const dfz = fSepMag * crossDir.z;
        sepFx += dfx;
        sepFy += dfy;
        sepFz += dfz;
        sepTx += rMid.y * dfz - rMid.z * dfy;
        sepTy += rMid.z * dfx - rMid.x * dfz;
        sepTz += rMid.x * dfy - rMid.y * dfx;
      }
    }

    // 4. Assemble Morino Dirichlet linear system:
    //    (0.5 * I + C_body + C_mirror + C_wake) * phi = -B_total * sigma
    const A = new Float32Array(N * N);
    const rhs = new Float32Array(N);

    const mirrorPt = (p: Vec3): Vec3 => vec3(p.x, p.y, 2 * waterZ - p.z);

    // Precompute mirrored panel geometry when freeSurfaceMirror is enabled
    const mirrorPanels = config.freeSurfaceMirror
      ? panels.map((pan) => ({
          // Swap v1 & v2 after mirroring Z so outward normal is preserved!
          v0: mirrorPt(pan.v0),
          v1: mirrorPt(pan.v2),
          v2: mirrorPt(pan.v1),
          centroid: mirrorPt(pan.centroid),
        }))
      : null;

    for (let i = 0; i < N; i++) {
      const pi = panels[i].centroid;
      let bi = 0;
      const rowOff = i * N;

      for (let j = 0; j < N; j++) {
        const pj = panels[j];
        let cij = i === j ? 0.5 : triangleSolidAngleOver4Pi(pi, pj.v0, pj.v1, pj.v2);
        let bij = triangleSourcePotential(pi, pj.v0, pj.v1, pj.v2, pj.centroid, pj.area, i === j);

        if (mirrorPanels) {
          const mp = mirrorPanels[j];
          cij += triangleSolidAngleOver4Pi(pi, mp.v0, mp.v1, mp.v2);
          bij += triangleSourcePotential(pi, mp.v0, mp.v1, mp.v2, mp.centroid, pj.area, false);
        }

        A[rowOff + j] = cij;
        bi -= bij * pj.sigma;
      }
      rhs[i] = bi;
    }

    // Fold Kutta wake doublet influences directly into columns panelL (+C_iw) and panelR (-C_iw)
    for (const ke of kuttaEdges) {
      const edgeLen = v3Len(v3Sub(ke.pB, ke.pA));
      const wakeCore = 0.08 * edgeLen + 0.035;
      const pAFar = v3Add(ke.pA, v3Scale(ke.wakeDir, wakeLen));
      const pBFar = v3Add(ke.pB, v3Scale(ke.wakeDir, wakeLen));

      // Mirror wake quad across waterplane z = waterZ (swap pA/pB to maintain mirrored outward normal!)
      const mPA = config.freeSurfaceMirror ? mirrorPt(ke.pA) : ke.pA;
      const mPB = config.freeSurfaceMirror ? mirrorPt(ke.pB) : ke.pB;
      const mPAFar = config.freeSurfaceMirror ? mirrorPt(pAFar) : pAFar;
      const mPBFar = config.freeSurfaceMirror ? mirrorPt(pBFar) : pBFar;

      for (let i = 0; i < N; i++) {
        const pi = panels[i].centroid;
        let ciw = wakeQuadSolidAngleOver4Pi(pi, ke.pA, ke.pB, pBFar, pAFar, wakeCore);
        if (config.freeSurfaceMirror) {
          ciw += wakeQuadSolidAngleOver4Pi(pi, mPB, mPA, mPAFar, mPBFar, wakeCore);
        }
        const rowOff = i * N;
        A[rowOff + ke.panelL] += ciw;
        A[rowOff + ke.panelR] -= ciw;
      }
    }

    // 5. Solve A * phi = rhs via Right-Diagonal-Preconditioned BiCGSTAB
    //    (handles thin lifting foils + Kutta wake coupling where Jacobi diverges!)
    const phiCur = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      phiCur[i] = this.prevPhi[panels[i].meshTri];
    }
    solveBiCGSTAB(A, rhs, phiCur, N, config.solverIterations, 1e-5);

    // Cache solution for next frame's warm start (with NaN/explosion guard)
    let phiValid = true;
    this.prevPhi.fill(0);
    for (let i = 0; i < N; i++) {
      if (Number.isFinite(phiCur[i]) && Math.abs(phiCur[i]) < 1e4) {
        this.prevPhi[panels[i].meshTri] = phiCur[i];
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

    // For estimating longitudinal Center of Lateral Resistance (CLR)
    let sideForceAcc = 0;
    let sideMomentXAcc = 0;

    const qRef = 0.5 * SEAWATER_DENSITY * refSpeed * refSpeed;

    for (let i = 0; i < N; i++) {
      const pan = panels[i];
      const n = pan.normal;

      // Build orthonormal tangent basis (e1, e2) on panel i
      const refVec = Math.abs(n.z) < 0.85 ? vec3(0, 0, 1) : vec3(1, 0, 0);
      const e1 = v3Normalize(v3Cross(refVec, n));
      const e2 = v3Cross(n, e1);

      // Freestream tangential velocity on panel i: v_inf_t = (-vRel) projected onto tangent plane
      const vInf = vec3(-pan.vRel.x, -pan.vRel.y, -pan.vRel.z);
      const vInfN = v3Dot(vInf, n);
      const vInfT = vec3(vInf.x - vInfN * n.x, vInf.y - vInfN * n.y, vInf.z - vInfN * n.z);

      // Least-squares fit for surface gradient (gu, gv) of perturbation potential phi across smooth neighbors
      // (plus 2-ring smooth neighbors when a panel borders a sharp edge so trailing-edge panels have full rank!)
      let m00 = 1e-6, m01 = 0, m11 = 1e-6;
      let r0 = 0, r1 = 0;
      const phiI = phiCur[i];

      const addNeighbor = (nbActive: number, weight: number): void => {
        if (nbActive < 0 || nbActive === i) return;
        const dPos = v3Sub(panels[nbActive].centroid, pan.centroid);
        const du = v3Dot(dPos, e1);
        const dv = v3Dot(dPos, e2);
        const dPhi = phiCur[nbActive] - phiI;
        const w = weight / (du * du + dv * dv + 1e-6);
        m00 += w * du * du;
        m01 += w * du * dv;
        m11 += w * dv * dv;
        r0 += w * du * dPhi;
        r1 += w * dv * dPhi;
      };

      const mTri = pan.meshTri;
      for (let s = 0; s < 3; s++) {
        const nbMeshTri = mesh.smoothNeighbors[mTri * 3 + s];
        if (nbMeshTri < 0) continue;
        const nbActive = triToActive[nbMeshTri];
        if (nbActive < 0) continue;
        addNeighbor(nbActive, 1.0);
        // 2-ring smooth neighbors (lower weight) ensure well-conditioned gradient even at trailing edges
        for (let s2 = 0; s2 < 3; s2++) {
          const nb2Mesh = mesh.smoothNeighbors[nbMeshTri * 3 + s2];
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

      const vTotX = vInfT.x + gu * e1.x + gv * e2.x;
      const vTotY = vInfT.y + gu * e1.y + gv * e2.y;
      const vTotZ = vInfT.z + gu * e1.z + gv * e2.z;

      const vInfSq = Math.min(
        900.0,
        pan.vRel.x * pan.vRel.x + pan.vRel.y * pan.vRel.y + pan.vRel.z * pan.vRel.z,
      );
      const vTotSq = vTotX * vTotX + vTotY * vTotY + vTotZ * vTotZ;

      // Raw Bernoulli dynamic pressure coefficient Cp = 1 - |v_t|^2 / |v_rel|^2
      let cpRaw = vInfSq > 1e-6 && Number.isFinite(vTotSq) ? 1.0 - vTotSq / vInfSq : 0;

      // Smooth physical stall suction clamp (real hydrofoils separate when suction peak exceeds Cp ~ -2.6,
      // preventing unphysical infinite suction on stalled 35-deg rudders or sharp leading edges!)
      const cpClamped = Math.max(-2.6, Math.min(1.0, cpRaw));
      const pDyn = 0.5 * SEAWATER_DENSITY * vInfSq * cpClamped;
      triCp[pan.meshTri] = qRef > 1e-4 ? Math.max(-2.5, Math.min(1.0, pDyn / qRef)) : 0;

      // Pressure acts inward (-n): F = -pDyn * Area * n
      const fMag = -pDyn * pan.area;
      const dfx = fMag * n.x;
      const dfy = fMag * n.y;
      const dfz = fMag * n.z;

      const r = v3Sub(pan.centroid, state.posCG);
      potFx += dfx;
      potFy += dfy;
      potFz += dfz;
      potTx += r.y * dfz - r.z * dfy;
      potTy += r.z * dfx - r.x * dfz;
      potTz += r.x * dfy - r.y * dfx;

      // Track port/starboard side force weighted by hull-local X for CLR telemetry
      const sideF = dfx * portWorld.x + dfy * portWorld.y + dfz * portWorld.z;
      const localX = v3Dot(v3Sub(pan.centroid, hullOrigin), fwdWorld);
      sideForceAcc += sideF;
      sideMomentXAcc += sideF * localX;
    }

    // Add Kutta-Joukowski / Trefftz-plane vortex-wake induced drag correction on trailing edges
    // (guarantees exact non-negative induced drag even on coarse meshes where discrete LE suction varies!)
    if (kuttaEdges.length > 0 && speedCg > 0.1) {
      let inducedDrag = 0;
      const halfSpanInv = 1 / Math.max(0.5, vesselLength * 0.25);
      for (const ke of kuttaEdges) {
        const edgeLen = v3Len(v3Sub(ke.pB, ke.pA));
        // Self/downwash induced drag scale: D_i ~ 0.5 * rho * Gamma^2 * (edgeLen / span)
        // Computed accurately via Biot-Savart downwash from all trailing vortex filaments at ke midpoint!
        const mid = vec3(0.5 * (ke.pA.x + ke.pB.x), 0.5 * (ke.pA.y + ke.pB.y), 0.5 * (ke.pA.z + ke.pB.z));
        let wInd = 0;
        for (const other of kuttaEdges) {
          // Each wake strip has bound trailing vortex filaments at pA (+gamma) and pB (-gamma)
          const rA = v3Sub(mid, other.pA);
          const rB = v3Sub(mid, other.pB);
          // Perpendicular distance to semi-infinite vortex line along wakeDir
          const crossA = v3Cross(other.wakeDir, rA);
          const crossB = v3Cross(other.wakeDir, rB);
          const core = 0.08 * edgeLen + 0.03;
          const dA2 = v3Dot(crossA, crossA) + core * core;
          const dB2 = v3Dot(crossB, crossB) + core * core;
          // Trefftz-plane downwash (semi-infinite filament factor = 1 / (4*pi*r) at TE!)
          const vIndA = v3Scale(crossA, (other.gamma * INV_4PI) / dA2);
          const vIndB = v3Scale(crossB, (-other.gamma * INV_4PI) / dB2);
          wInd += v3Dot(v3Add(vIndA, vIndB), ke.wakeNormal);
        }
        // Induced drag = 0.5 * rho * |Gamma * wInd| * edgeLen
        inducedDrag += 0.5 * SEAWATER_DENSITY * Math.abs(ke.gamma * wInd) * edgeLen;
      }
      void halfSpanInv;
      // Add induced drag opposing flow velocity (only the positive shortfall if surface pressure drag < Di)
      const currentDrag = -(potFx * (-flowDir.x) + potFy * (-flowDir.y) + potFz * (-flowDir.z));
      if (inducedDrag > currentDrag) {
        const extraD = inducedDrag - Math.max(0, currentDrag);
        potFx += flowDir.x * extraD;
        potFy += flowDir.y * extraD;
        potFz += flowDir.z * extraD;
      }
    }

    const totalFx = potFx + sepFx;
    const totalFy = potFy + sepFy;
    const totalFz = potFz + sepFz;
    const totalTx = potTx + sepTx;
    const totalTy = potTy + sepTy;
    const totalTz = potTz + sepTz;

    // Include separation force in CLR estimate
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
