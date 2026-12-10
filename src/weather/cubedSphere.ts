/**
 * Equiangular Gnomonic Cubed-Sphere Finite-Volume Grid on the Sphere.
 *
 * Right-handed Z-up planetary frame:
 *   +Z = North Pole (lat = +90 deg)
 *   -Z = South Pole (lat = -90 deg)
 *   +X = Prime Meridian at Equator (lat = 0, lon = 0)
 *   +Y = 90 deg East at Equator (lat = 0, lon = +90 deg)
 *
 * Every cell has exact spherical quadrilateral area, 4 direct across-face
 * neighbors (no ghost/halo exchange needed), symmetric edge normals/midpoints
 * guaranteeing exact discrete flux conservation across all 12 cube edges and
 * 8 corners, and precomputed 2nd-order exact weighted least-squares (WLS)
 * tangent-plane gradient weights.
 */

export const NUM_FACES = 6;
export const CELL_GEOM_FLOATS = 32; // 8 x vec4<f32> per cell
export const EDGE_GEOM_FLOATS = 16; // 4 x vec4<f32> per directed edge (4 edges/cell = 64 floats/cell)

export interface CubedSphereGrid {
  readonly N: number;
  readonly numCells: number;
  readonly radiusM: number;
  readonly meanDxM: number;
  readonly minDxM: number;

  /** Per-cell packed GPU/CPU geometry buffer (numCells * 32 floats) */
  readonly cellGeom: Float32Array;
  /** Per-cell x 4 edges packed GPU/CPU buffer (numCells * 4 * 16 floats) */
  readonly edgeGeom: Float32Array;
  /** Direct neighbor indices (numCells * 4) */
  readonly neighborIdx: Uint32Array;
  /** Reverse edge index on neighbor cell (numCells * 4) */
  readonly neighborRevDir: Uint8Array;

  /** Convenient per-cell metadata for CPU/UI probes */
  readonly latRad: Float32Array;
  readonly lonRad: Float32Array;
  readonly areaM2: Float32Array;
}

/**
 * Map face index f in [0..5] and equiangular coordinates alpha, beta in [-pi/4, pi/4]
 * to unit vector on the sphere.
 * All 6 faces are oriented right-handed so (+i x +j) points radially outward.
 */
export function faceAlphaBetaToUnitVec(
  f: number,
  alpha: number,
  beta: number,
): [number, number, number] {
  const u = Math.tan(alpha);
  const v = Math.tan(beta);
  let x = 0;
  let y = 0;
  let z = 0;
  switch (f) {
    case 0: // +X
      x = 1; y = u; z = v;
      break;
    case 1: // +Y
      x = -u; y = 1; z = v;
      break;
    case 2: // -X
      x = -1; y = -u; z = v;
      break;
    case 3: // -Y
      x = u; y = -1; z = v;
      break;
    case 4: // +Z (North Pole)
      x = -v; y = u; z = 1;
      break;
    default: // 5: -Z (South Pole)
      x = v; y = u; z = -1;
      break;
  }
  const invLen = 1.0 / Math.hypot(x, y, z);
  return [x * invLen, y * invLen, z * invLen];
}

/**
 * Inverse mapping: unit vector (x, y, z) on sphere -> (face, fi, fj) continuous indices in [0, N].
 */
export function unitVecToFaceCoords(
  x: number,
  y: number,
  z: number,
  N: number,
): { face: number; fi: number; fj: number; i: number; j: number } {
  const ax = Math.abs(x);
  const ay = Math.abs(y);
  const az = Math.abs(z);

  let face = 0;
  let u = 0;
  let v = 0;
  if (ax >= ay && ax >= az) {
    if (x >= 0) {
      face = 0; u = y / x; v = z / x;
    } else {
      face = 2; u = y / x; v = -z / x; // since x < 0: -u = y/(-x) => u = y/x; +v = z/(-x)
    }
  } else if (ay >= ax && ay >= az) {
    if (y >= 0) {
      face = 1; u = -x / y; v = z / y;
    } else {
      face = 3; u = -x / y; v = -z / y; // since y < 0: +u = x/(-y) => u = -x/y; +v = z/(-y)
    }
  } else {
    if (z >= 0) {
      face = 4; u = y / z; v = -x / z;
    } else {
      face = 5; u = -y / z; v = -x / z; // since z < 0: +u = y/(-z), +v = x/(-z)
    }
  }

  const alpha = Math.atan(u);
  const beta = Math.atan(v);
  const fi = ((alpha / (Math.PI * 0.25)) * 0.5 + 0.5) * N;
  const fj = ((beta / (Math.PI * 0.25)) * 0.5 + 0.5) * N;
  const i = Math.max(0, Math.min(N - 1, Math.floor(fi)));
  const j = Math.max(0, Math.min(N - 1, Math.floor(fj)));
  return { face, fi, fj, i, j };
}

export function unitVecToCellIndex(x: number, y: number, z: number, N: number): number {
  const { face, i, j } = unitVecToFaceCoords(x, y, z, N);
  return (face * N + j) * N + i;
}

/** Exact Van Oosterom & Strackee spherical triangle solid angle (CCW unit vectors) */
function sphericalTriangleArea(
  a: [number, number, number],
  b: [number, number, number],
  c: [number, number, number],
): number {
  const bxC0 = b[1] * c[2] - b[2] * c[1];
  const bxC1 = b[2] * c[0] - b[0] * c[2];
  const bxC2 = b[0] * c[1] - b[1] * c[0];
  const num = a[0] * bxC0 + a[1] * bxC1 + a[2] * bxC2;
  const ab = a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const bc = b[0] * c[0] + b[1] * c[1] + b[2] * c[2];
  const ca = c[0] * a[0] + c[1] * a[1] + c[2] * a[2];
  return 2.0 * Math.atan2(num, 1.0 + ab + bc + ca);
}

/**
 * Exact geodesic parallel transport of tangent vector v at unit point rFrom
 * to unit point rTo along the connecting great circle.
 */
export function parallelTransport(
  vx: number,
  vy: number,
  vz: number,
  rFromX: number,
  rFromY: number,
  rFromZ: number,
  rToX: number,
  rToY: number,
  rToZ: number,
): [number, number, number] {
  const denom = 1.0 + rFromX * rToX + rFromY * rToY + rFromZ * rToZ;
  if (denom < 1e-12) return [vx, vy, vz];
  const factor = (vx * rToX + vy * rToY + vz * rToZ) / denom;
  return [
    vx - factor * (rFromX + rToX),
    vy - factor * (rFromY + rToY),
    vz - factor * (rFromZ + rToZ),
  ];
}

function cornerUnitVec(f: number, ic: number, jc: number, N: number): [number, number, number] {
  const alpha = ((ic / N) * 2.0 - 1.0) * (Math.PI * 0.25);
  const beta = ((jc / N) * 2.0 - 1.0) * (Math.PI * 0.25);
  return faceAlphaBetaToUnitVec(f, alpha, beta);
}

function cellCenterUnitVec(f: number, i: number, j: number, N: number): [number, number, number] {
  const alpha = (((i + 0.5) / N) * 2.0 - 1.0) * (Math.PI * 0.25);
  const beta = (((j + 0.5) / N) * 2.0 - 1.0) * (Math.PI * 0.25);
  return faceAlphaBetaToUnitVec(f, alpha, beta);
}

/**
 * Build an equiangular cubed-sphere finite-volume grid of resolution N per face.
 */
export function buildCubedSphereGrid(N: number, radiusM: number): CubedSphereGrid {
  const numCells = NUM_FACES * N * N;
  const cellGeom = new Float32Array(numCells * CELL_GEOM_FLOATS);
  const edgeGeom = new Float32Array(numCells * 4 * EDGE_GEOM_FLOATS);
  const neighborIdx = new Uint32Array(numCells * 4);
  const neighborRevDir = new Uint8Array(numCells * 4);
  const latRad = new Float32Array(numCells);
  const lonRad = new Float32Array(numCells);
  const areaM2 = new Float32Array(numCells);

  const centers = new Float64Array(numCells * 3);
  const R2 = radiusM * radiusM;

  // Pass 1: cell centers, areas, lat/lon, East/North basis vectors
  for (let f = 0; f < NUM_FACES; f++) {
    for (let j = 0; j < N; j++) {
      for (let i = 0; i < N; i++) {
        const c = (f * N + j) * N + i;
        const r = cellCenterUnitVec(f, i, j, N);
        centers[c * 3 + 0] = r[0];
        centers[c * 3 + 1] = r[1];
        centers[c * 3 + 2] = r[2];

        // 4 corners CCW around cell: (i,j) -> (i+1,j) -> (i+1,j+1) -> (i,j+1)
        const c00 = cornerUnitVec(f, i, j, N);
        const c10 = cornerUnitVec(f, i + 1, j, N);
        const c11 = cornerUnitVec(f, i + 1, j + 1, N);
        const c01 = cornerUnitVec(f, i, j + 1, N);
        const solidAngle =
          sphericalTriangleArea(c00, c10, c11) +
          sphericalTriangleArea(c00, c11, c01);
        const area = solidAngle * R2;
        areaM2[c] = area;

        const sinLat = Math.max(-1, Math.min(1, r[2]));
        const lat = Math.asin(sinLat);
        const lon = Math.atan2(r[1], r[0]);
        latRad[c] = lat;
        lonRad[c] = lon;

        // Local geographic East & North unit vectors (smooth fallback right at poles)
        const rhoXY = Math.hypot(r[0], r[1]);
        let ex: number; let ey: number; let ez: number;
        if (rhoXY > 1e-8) {
          ex = -r[1] / rhoXY;
          ey = r[0] / rhoXY;
          ez = 0;
        } else {
          ex = 0; ey = 1; ez = 0;
        }
        // North = r x East (wait: check sign! At (1,0,0), East=(0,1,0), r x East = (0,0,1) = North! Exact!)
        const nx = r[1] * ez - r[2] * ey;
        const ny = r[2] * ex - r[0] * ez;
        const nz = r[0] * ey - r[1] * ex;
        const nInv = 1.0 / Math.hypot(nx, ny, nz);

        const base = c * CELL_GEOM_FLOATS;
        cellGeom[base + 0] = r[0];
        cellGeom[base + 1] = r[1];
        cellGeom[base + 2] = r[2];
        cellGeom[base + 3] = area;

        cellGeom[base + 4] = ex;
        cellGeom[base + 5] = ey;
        cellGeom[base + 6] = ez;
        cellGeom[base + 7] = sinLat;

        cellGeom[base + 8] = nx * nInv;
        cellGeom[base + 9] = ny * nInv;
        cellGeom[base + 10] = nz * nInv;
        cellGeom[base + 11] = 1.0 / area;

        // Default static surface properties (ocean), overwritten by planetGenerator
        cellGeom[base + 12] = 0.0;    // elevM
        cellGeom[base + 13] = 0.0;    // landFrac
        cellGeom[base + 14] = 0.07;   // albedoBase
        cellGeom[base + 15] = 0.0005; // roughnessZ0
      }
    }
  }

  // Pass 2: exact 4-edge connectivity, symmetric edge geometry, and exact 2nd-order WLS gradients
  // Edge directions:
  //   0 (+i): corners (i+1, j) -> (i+1, j+1)
  //   1 (-i): corners (i, j+1) -> (i, j)
  //   2 (+j): corners (i+1, j+1) -> (i, j+1)
  //   3 (-j): corners (i, j) -> (i+1, j)
  // All 4 corner pairs are ordered CCW around the cell so (pB - pA) x mid points OUTWARD!
  const diArr = [1, -1, 0, 0];
  const djArr = [0, 0, 1, -1];
  let minDxM = Infinity;

  for (let f = 0; f < NUM_FACES; f++) {
    for (let j = 0; j < N; j++) {
      for (let i = 0; i < N; i++) {
        const c = (f * N + j) * N + i;
        const rx = centers[c * 3 + 0];
        const ry = centers[c * 3 + 1];
        const rz = centers[c * 3 + 2];

        const c00 = cornerUnitVec(f, i, j, N);
        const c10 = cornerUnitVec(f, i + 1, j, N);
        const c11 = cornerUnitVec(f, i + 1, j + 1, N);
        const c01 = cornerUnitVec(f, i, j + 1, N);

        const edgeCorners: [[number, number, number], [number, number, number]][] = [
          [c10, c11], // +i
          [c01, c00], // -i
          [c11, c01], // +j
          [c00, c10], // -j
        ];

        // Orthonormal tangent basis (b1, b2) at cell center for WLS gradient
        const base = c * CELL_GEOM_FLOATS;
        const b1x = cellGeom[base + 4];
        const b1y = cellGeom[base + 5];
        const b1z = cellGeom[base + 6];
        const b2x = cellGeom[base + 8];
        const b2y = cellGeom[base + 9];
        const b2z = cellGeom[base + 10];

        // Accumulate 2x2 normal matrix for WLS gradient
        let m11 = 0; let m12 = 0; let m22 = 0;
        const dx1 = new Float64Array(4);
        const dx2 = new Float64Array(4);
        const invDistSq = new Float64Array(4);

        for (let dir = 0; dir < 4; dir++) {
          const [pA, pB] = edgeCorners[dir];
          // Shared edge midpoint (exact symmetric between L and R)
          let mx = pA[0] + pB[0];
          let my = pA[1] + pB[1];
          let mz = pA[2] + pB[2];
          const mInv = 1.0 / Math.hypot(mx, my, mz);
          mx *= mInv; my *= mInv; mz *= mInv;

          // Shared edge geodesic arc length
          const dotAB = Math.max(-1, Math.min(1, pA[0] * pB[0] + pA[1] * pB[1] + pA[2] * pB[2]));
          const edgeLen = radiusM * Math.acos(dotAB);

          // Exact outward unit normal at midpoint: t_e x m
          const tx = pB[0] - pA[0];
          const ty = pB[1] - pA[1];
          const tz = pB[2] - pA[2];
          let nx = ty * mz - tz * my;
          let ny = tz * mx - tx * mz;
          let nz = tx * my - ty * mx;
          const nInv = 1.0 / Math.hypot(nx, ny, nz);
          nx *= nInv; ny *= nInv; nz *= nInv;

          // Resolve neighbor cell index (direct if same face, exact projection past edge if cross-face)
          const ni = i + diArr[dir];
          const nj = j + djArr[dir];
          let nb: number;
          if (ni >= 0 && ni < N && nj >= 0 && nj < N) {
            nb = (f * N + nj) * N + ni;
          } else {
            // Step slightly past edge midpoint along outward normal into adjacent cube face
            const stepEps = (0.35 * Math.PI * 0.5) / N;
            const px = mx + nx * stepEps;
            const py = my + ny * stepEps;
            const pz = mz + nz * stepEps;
            const pInv = 1.0 / Math.hypot(px, py, pz);
            nb = unitVecToCellIndex(px * pInv, py * pInv, pz * pInv, N);
          }

          if (nb === c) {
            throw new Error(`Cubed-sphere topology error: self-neighbor at f=${f}, i=${i}, j=${j}, dir=${dir}`);
          }
          neighborIdx[c * 4 + dir] = nb;

          const nrx = centers[nb * 3 + 0];
          const nry = centers[nb * 3 + 1];
          const nrz = centers[nb * 3 + 2];

          // Verify outward normal points toward neighbor
          const dotOut = nx * (nrx - rx) + ny * (nry - ry) + nz * (nrz - rz);
          if (dotOut <= 0) {
            throw new Error(`Cubed-sphere outward normal inverted at cell ${c} dir ${dir}`);
          }

          // Great-circle distance between cell centers
          const dotRN = Math.max(-1, Math.min(1, rx * nrx + ry * nry + rz * nrz));
          const distCenter = radiusM * Math.acos(dotRN);
          if (distCenter < minDxM) minDxM = distCenter;

          // Unit tangent vector along center-to-center geodesic at edge midpoint m (anti-symmetric L<->R!)
          const diffX = nrx - rx;
          const diffY = nry - ry;
          const diffZ = nrz - rz;
          const dotDM = diffX * mx + diffY * my + diffZ * mz;
          let ex = diffX - dotDM * mx;
          let ey = diffY - dotDM * my;
          let ez = diffZ - dotDM * mz;
          const eInv = 1.0 / Math.hypot(ex, ey, ez);
          ex *= eInv; ey *= eInv; ez *= eInv;

          // Non-orthogonality cosine (e . n in [0.866, 1.0])
          const cosNonOrtho = ex * nx + ey * ny + ez * nz;

          // Tangent displacement from cell center r_c to edge midpoint m (in r_c's tangent plane)
          const dotRM = Math.max(-1, Math.min(1, rx * mx + ry * my + rz * mz));
          const distCM = radiusM * Math.acos(dotRM);
          let rmx = mx - dotRM * rx;
          let rmy = my - dotRM * ry;
          let rmz = mz - dotRM * rz;
          const rmInv = distCM / Math.max(1e-12, Math.hypot(rmx, rmy, rmz));
          rmx *= rmInv; rmy *= rmInv; rmz *= rmInv;

          // Store edge geometry
          const eBase = (c * 4 + dir) * EDGE_GEOM_FLOATS;
          edgeGeom[eBase + 0] = nx;
          edgeGeom[eBase + 1] = ny;
          edgeGeom[eBase + 2] = nz;
          edgeGeom[eBase + 3] = edgeLen;

          edgeGeom[eBase + 4] = mx;
          edgeGeom[eBase + 5] = my;
          edgeGeom[eBase + 6] = mz;
          edgeGeom[eBase + 7] = distCenter;

          edgeGeom[eBase + 8] = ex;
          edgeGeom[eBase + 9] = ey;
          edgeGeom[eBase + 10] = ez;
          edgeGeom[eBase + 11] = nb; // exact integer in f32 (numCells <= 55,296 << 2^24)

          edgeGeom[eBase + 12] = rmx;
          edgeGeom[eBase + 13] = rmy;
          edgeGeom[eBase + 14] = rmz;
          edgeGeom[eBase + 15] = cosNonOrtho;

          // WLS tangent displacement from r_c to r_nb along great circle
          let tnx = nrx - dotRN * rx;
          let tny = nry - dotRN * ry;
          let tnz = nrz - dotRN * rz;
          const tnInv = distCenter / Math.max(1e-12, Math.hypot(tnx, tny, tnz));
          tnx *= tnInv; tny *= tnInv; tnz *= tnInv;

          const p1 = tnx * b1x + tny * b1y + tnz * b1z;
          const p2 = tnx * b2x + tny * b2y + tnz * b2z;
          const w = 1.0 / (distCenter * distCenter);
          dx1[dir] = p1;
          dx2[dir] = p2;
          invDistSq[dir] = w;

          m11 += w * p1 * p1;
          m12 += w * p1 * p2;
          m22 += w * p2 * p2;

          // Symmetric Laplacian weight: edgeLen / distCenter
          cellGeom[base + 16 + dir * 4 + 3] = edgeLen / distCenter;
        }

        // Solve 2x2 WLS system to obtain exact 3D tangent gradient weight vectors
        const det = m11 * m22 - m12 * m12;
        const invDet = 1.0 / det;
        const i11 = m22 * invDet;
        const i12 = -m12 * invDet;
        const i22 = m11 * invDet;

        for (let dir = 0; dir < 4; dir++) {
          const w = invDistSq[dir];
          const a1 = (i11 * dx1[dir] + i12 * dx2[dir]) * w;
          const a2 = (i12 * dx1[dir] + i22 * dx2[dir]) * w;
          const wx = a1 * b1x + a2 * b2x;
          const wy = a1 * b1y + a2 * b2y;
          const wz = a1 * b1z + a2 * b2z;

          cellGeom[base + 16 + dir * 4 + 0] = wx;
          cellGeom[base + 16 + dir * 4 + 1] = wy;
          cellGeom[base + 16 + dir * 4 + 2] = wz;
        }
      }
    }
  }

  // Pass 3: verify exact edge reciprocity across all 12 cube edges and 8 corners
  for (let c = 0; c < numCells; c++) {
    for (let dir = 0; dir < 4; dir++) {
      const nb = neighborIdx[c * 4 + dir];
      let found = -1;
      for (let rdir = 0; rdir < 4; rdir++) {
        if (neighborIdx[nb * 4 + rdir] === c) {
          found = rdir;
          break;
        }
      }
      if (found < 0) {
        throw new Error(`Cubed-sphere reciprocity failed between cell ${c} (dir ${dir}) and ${nb}`);
      }
      neighborRevDir[c * 4 + dir] = found;
    }
  }

  const meanDxM = Math.sqrt((4.0 * Math.PI * R2) / numCells);

  return {
    N,
    numCells,
    radiusM,
    meanDxM,
    minDxM,
    cellGeom,
    edgeGeom,
    neighborIdx,
    neighborRevDir,
    latRad,
    lonRad,
    areaM2,
  };
}
