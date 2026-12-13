import { Vec3, v3Cross, v3Dot, v3Len, v3Normalize, v3Sub, vec3 } from '../math/vec3';

/**
 * Edge shared by two oriented triangles on a closed watertight mesh.
 */
export interface MeshEdge {
  vA: number;
  vB: number;
  /** Triangle where directed edge goes vA -> vB */
  triL: number;
  /** Triangle where directed edge goes vB -> vA */
  triR: number;
  /** Dihedral angle between outward face normals (0 = coplanar, pi/2 = 90 deg corner, ~pi = knife edge) */
  dihedralRad: number;
  isSharp: boolean;
}

/**
 * Watertight 3D surface mesh in hull-local coordinates (Z-up, +X forward, +Y port).
 * Triangles have counter-clockwise winding when viewed from outside (outward normals).
 */
export interface HullMesh {
  /** Flat array of vertex positions: [x0, y0, z0, x1, y1, z1, ...] */
  positions: Float32Array;
  /** Flat array of outward vertex normals (for rendering): [nx0, ny0, nz0, ...] */
  normals: Float32Array;
  /** Triangle indices: 3 uint32 per triangle */
  indices: Uint32Array;
  /** Number of triangles */
  triangleCount: number;
  /** Sharp edge index pairs [vA0, vB0, vA1, vB1, ...] (dihedral > threshold) */
  sharpEdges: Uint32Array;
  /** All unique undirected manifold edges with adjacent triangles and dihedral angle */
  edges: MeshEdge[];
  /**
   * Smooth neighbor triangle indices (3 per triangle, -1 across sharp edges or boundaries).
   * Used by the 3D panel method to compute surface potential gradients without crossing sharp/Kutta jumps.
   */
  smoothNeighbors: Int32Array;
  /** Axis-aligned bounding box in hull-local coordinates */
  bounds: { min: Vec3; max: Vec3 };
}

export interface RudderArticulation {
  /** First vertex index belonging to the rudder sub-mesh (inclusive) */
  vertStart: number;
  /** End vertex index (exclusive) */
  vertEnd: number;
  /** First triangle index belonging to the rudder sub-mesh (inclusive) */
  triStart: number;
  /** End triangle index (exclusive) */
  triEnd: number;
  /** Rudder hinge post X coordinate in hull-local space (m) */
  hingeX: number;
  /** Rudder hinge post Z reference coordinate (m) */
  hingeZ: number;
  /** Optional rudder hinge post Y coordinate (m, defaults to 0 for centerline rudders; ±spacing/2 for twin rudders) */
  hingeY?: number;
}

export interface MeshValidationResult {
  watertight: boolean;
  openEdgeCount: number;
  nonManifoldEdgeCount: number;
  signedVolume: number;
  surfaceArea: number;
  centroid: Vec3;
  degenerateTriCount: number;
}

/**
 * Compute smooth area-weighted vertex normals, bounding box, manifold edge topology,
 * smooth neighbor table, and sharp-edge list from raw positions and triangle indices.
 */
export function buildHullMesh(
  positions: Float32Array,
  indices: Uint32Array,
  sharpAngleDeg = 42,
): HullMesh {
  const vertCount = positions.length / 3;
  const triCount = indices.length / 3;
  const normals = new Float32Array(positions.length);

  const min = vec3(Infinity, Infinity, Infinity);
  const max = vec3(-Infinity, -Infinity, -Infinity);
  for (let i = 0; i < vertCount; i++) {
    const x = positions[i * 3];
    const y = positions[i * 3 + 1];
    const z = positions[i * 3 + 2];
    if (x < min.x) min.x = x;
    if (y < min.y) min.y = y;
    if (z < min.z) min.z = z;
    if (x > max.x) max.x = x;
    if (y > max.y) max.y = y;
    if (z > max.z) max.z = z;
  }

  const faceNormals = new Float32Array(triCount * 3);
  interface HalfEdgeRec {
    vA: number;
    vB: number;
    tri: number;
    localSlot: number;
  }
  const edgeMap = new Map<string, HalfEdgeRec[]>();

  for (let t = 0; t < triCount; t++) {
    const i0 = indices[t * 3];
    const i1 = indices[t * 3 + 1];
    const i2 = indices[t * 3 + 2];

    const p0 = vec3(positions[i0 * 3], positions[i0 * 3 + 1], positions[i0 * 3 + 2]);
    const p1 = vec3(positions[i1 * 3], positions[i1 * 3 + 1], positions[i1 * 3 + 2]);
    const p2 = vec3(positions[i2 * 3], positions[i2 * 3 + 1], positions[i2 * 3 + 2]);

    const cross = v3Cross(v3Sub(p1, p0), v3Sub(p2, p0));
    const len = v3Len(cross);
    const fn = len > 1e-12 ? { x: cross.x / len, y: cross.y / len, z: cross.z / len } : vec3(0, 0, 1);
    faceNormals[t * 3] = fn.x;
    faceNormals[t * 3 + 1] = fn.y;
    faceNormals[t * 3 + 2] = fn.z;

    for (const idx of [i0, i1, i2]) {
      normals[idx * 3] += cross.x;
      normals[idx * 3 + 1] += cross.y;
      normals[idx * 3 + 2] += cross.z;
    }

    const triEdges: [number, number, number][] = [
      [i0, i1, 0],
      [i1, i2, 1],
      [i2, i0, 2],
    ];
    for (const [a, b, slot] of triEdges) {
      const key = a < b ? `${a}_${b}` : `${b}_${a}`;
      let list = edgeMap.get(key);
      if (!list) {
        list = [];
        edgeMap.set(key, list);
      }
      list.push({ vA: a, vB: b, tri: t, localSlot: slot });
    }
  }

  for (let i = 0; i < vertCount; i++) {
    const n = v3Normalize(vec3(normals[i * 3], normals[i * 3 + 1], normals[i * 3 + 2]));
    normals[i * 3] = n.x;
    normals[i * 3 + 1] = n.y;
    normals[i * 3 + 2] = n.z;
  }

  const sharpAngleRad = (sharpAngleDeg * Math.PI) / 180;
  const sharpList: number[] = [];
  const edges: MeshEdge[] = [];
  const smoothNeighbors = new Int32Array(triCount * 3);
  smoothNeighbors.fill(-1);

  for (const recs of edgeMap.values()) {
    if (recs.length === 2) {
      const r0 = recs[0];
      const r1 = recs[1];
      const t0 = r0.tri;
      const t1 = r1.tri;
      const dot = Math.max(
        -1,
        Math.min(
          1,
          faceNormals[t0 * 3] * faceNormals[t1 * 3] +
            faceNormals[t0 * 3 + 1] * faceNormals[t1 * 3 + 1] +
            faceNormals[t0 * 3 + 2] * faceNormals[t1 * 3 + 2],
        ),
      );
      const dihedralRad = Math.acos(dot);
      const isSharp = dihedralRad > sharpAngleRad;

      edges.push({
        vA: r0.vA,
        vB: r0.vB,
        triL: t0,
        triR: t1,
        dihedralRad,
        isSharp,
      });

      if (isSharp) {
        sharpList.push(r0.vA, r0.vB);
      } else {
        smoothNeighbors[t0 * 3 + r0.localSlot] = t1;
        smoothNeighbors[t1 * 3 + r1.localSlot] = t0;
      }
    }
  }

  return {
    positions,
    normals,
    indices,
    triangleCount: triCount,
    sharpEdges: new Uint32Array(sharpList),
    edges,
    smoothNeighbors,
    bounds: { min, max },
  };
}

/**
 * Recompute smooth vertex normals in-place after deforming/articulating vertices (e.g. rudder deflection).
 */
export function recomputeVertexNormals(
  positions: Float32Array,
  indices: Uint32Array,
  outNormals: Float32Array,
): void {
  outNormals.fill(0);
  const triCount = indices.length / 3;
  for (let t = 0; t < triCount; t++) {
    const i0 = indices[t * 3];
    const i1 = indices[t * 3 + 1];
    const i2 = indices[t * 3 + 2];

    const p0x = positions[i0 * 3], p0y = positions[i0 * 3 + 1], p0z = positions[i0 * 3 + 2];
    const abx = positions[i1 * 3] - p0x, aby = positions[i1 * 3 + 1] - p0y, abz = positions[i1 * 3 + 2] - p0z;
    const acx = positions[i2 * 3] - p0x, acy = positions[i2 * 3 + 1] - p0y, acz = positions[i2 * 3 + 2] - p0z;

    const cx = aby * acz - abz * acy;
    const cy = abz * acx - abx * acz;
    const cz = abx * acy - aby * acx;

    outNormals[i0 * 3] += cx; outNormals[i0 * 3 + 1] += cy; outNormals[i0 * 3 + 2] += cz;
    outNormals[i1 * 3] += cx; outNormals[i1 * 3 + 1] += cy; outNormals[i1 * 3 + 2] += cz;
    outNormals[i2 * 3] += cx; outNormals[i2 * 3 + 1] += cy; outNormals[i2 * 3 + 2] += cz;
  }

  const vertCount = positions.length / 3;
  for (let i = 0; i < vertCount; i++) {
    const nx = outNormals[i * 3];
    const ny = outNormals[i * 3 + 1];
    const nz = outNormals[i * 3 + 2];
    const len = Math.hypot(nx, ny, nz);
    if (len > 1e-12) {
      outNormals[i * 3] = nx / len;
      outNormals[i * 3 + 1] = ny / len;
      outNormals[i * 3 + 2] = nz / len;
    }
  }
}

/**
 * Articulate one or more rudder sub-meshes around their respective vertical hinge axes (hingeX, hingeY, z)
 * by rudderAngleRad:
 *   positive rudderAngleRad = trailing edge swings to PORT (+Y), generating starboard-pointing
 *   rudder sideforce (-Y) at the stern -> turns bow to PORT (+Yaw)!
 */
export function applyRuddersDeflection(
  basePositions: Float32Array,
  mesh: HullMesh,
  rudders: readonly RudderArticulation[],
  rudderAngleRad: number,
): void {
  mesh.positions.set(basePositions);
  if (rudders.length === 0 || Math.abs(rudderAngleRad) < 1e-6) {
    recomputeVertexNormals(mesh.positions, mesh.indices, mesh.normals);
    return;
  }

  // Trailing edge lies at x < hingeX (dx < 0). Rotating around +Z by theta = -rudderAngleRad
  // swings trailing edge to PORT (+Y) when rudderAngleRad > 0 -> bow turns PORT (+Yaw).
  const theta = -rudderAngleRad;
  const c = Math.cos(theta);
  const s = Math.sin(theta);

  for (const rudder of rudders) {
    const hy = rudder.hingeY ?? 0;
    for (let v = rudder.vertStart; v < rudder.vertEnd; v++) {
      const bx = basePositions[v * 3 + 0];
      const by = basePositions[v * 3 + 1];
      const bz = basePositions[v * 3 + 2];
      const dx = bx - rudder.hingeX;
      const dy = by - hy;
      mesh.positions[v * 3 + 0] = rudder.hingeX + dx * c - dy * s;
      mesh.positions[v * 3 + 1] = hy + dx * s + dy * c;
      mesh.positions[v * 3 + 2] = bz;
    }
  }

  recomputeVertexNormals(mesh.positions, mesh.indices, mesh.normals);
}

/**
 * Articulate a single rudder sub-mesh around its vertical hinge axis.
 */
export function applyRudderDeflection(
  basePositions: Float32Array,
  mesh: HullMesh,
  rudder: RudderArticulation | undefined,
  rudderAngleRad: number,
): void {
  applyRuddersDeflection(basePositions, mesh, rudder ? [rudder] : [], rudderAngleRad);
}

/**
 * Merge multiple non-overlapping watertight sub-meshes (e.g. hull + fin keel + rudder)
 * into a single HullMesh, optionally returning vertex/triangle offsets for each sub-mesh.
 */
export function mergeHullMeshes(meshes: readonly HullMesh[]): HullMesh {
  return mergeHullMeshesWithRanges(meshes).mesh;
}

export function mergeHullMeshesWithRanges(meshes: readonly HullMesh[]): {
  mesh: HullMesh;
  ranges: Array<{ vertStart: number; vertEnd: number; triStart: number; triEnd: number }>;
} {
  let totalVerts = 0;
  let totalIndices = 0;
  for (const m of meshes) {
    totalVerts += m.positions.length / 3;
    totalIndices += m.indices.length;
  }

  const positions = new Float32Array(totalVerts * 3);
  const indices = new Uint32Array(totalIndices);
  const ranges: Array<{ vertStart: number; vertEnd: number; triStart: number; triEnd: number }> = [];

  let vOffset = 0;
  let iOffset = 0;
  for (const m of meshes) {
    const vCount = m.positions.length / 3;
    const tCount = m.indices.length / 3;
    positions.set(m.positions, vOffset * 3);
    for (let i = 0; i < m.indices.length; i++) {
      indices[iOffset + i] = m.indices[i] + vOffset;
    }
    ranges.push({
      vertStart: vOffset,
      vertEnd: vOffset + vCount,
      triStart: iOffset / 3,
      triEnd: iOffset / 3 + tCount,
    });
    vOffset += vCount;
    iOffset += m.indices.length;
  }

  return { mesh: buildHullMesh(positions, indices), ranges };
}

/**
 * Verify topological watertightness (closed oriented 2-manifold), positive volume,
 * and surface area. Crucial for exact hydrostatic pressure integration and 3D BEM.
 */
export function validateWatertightMesh(mesh: HullMesh): MeshValidationResult {
  const { positions, indices, triangleCount } = mesh;
  const directedEdges = new Map<string, number>();

  let signedVolume6 = 0;
  let surfaceArea = 0;
  let cx = 0;
  let cy = 0;
  let cz = 0;
  let degenerateTriCount = 0;

  for (let t = 0; t < triangleCount; t++) {
    const i0 = indices[t * 3];
    const i1 = indices[t * 3 + 1];
    const i2 = indices[t * 3 + 2];

    const p0 = vec3(positions[i0 * 3], positions[i0 * 3 + 1], positions[i0 * 3 + 2]);
    const p1 = vec3(positions[i1 * 3], positions[i1 * 3 + 1], positions[i1 * 3 + 2]);
    const p2 = vec3(positions[i2 * 3], positions[i2 * 3 + 1], positions[i2 * 3 + 2]);

    const area2 = v3Len(v3Cross(v3Sub(p1, p0), v3Sub(p2, p0)));
    if (area2 < 1e-10) degenerateTriCount++;
    surfaceArea += 0.5 * area2;

    const v6 = v3Dot(p0, v3Cross(p1, p2));
    signedVolume6 += v6;
    cx += v6 * (p0.x + p1.x + p2.x);
    cy += v6 * (p0.y + p1.y + p2.y);
    cz += v6 * (p0.z + p1.z + p2.z);

    const edges: [number, number][] = [
      [i0, i1],
      [i1, i2],
      [i2, i0],
    ];
    for (const [a, b] of edges) {
      const k = `${a}->${b}`;
      directedEdges.set(k, (directedEdges.get(k) ?? 0) + 1);
    }
  }

  let openEdgeCount = 0;
  let nonManifoldEdgeCount = 0;
  for (const [key, count] of directedEdges.entries()) {
    if (count > 1) nonManifoldEdgeCount++;
    const [a, b] = key.split('->');
    const revCount = directedEdges.get(`${b}->${a}`) ?? 0;
    if (revCount !== 1) openEdgeCount++;
  }

  const signedVolume = signedVolume6 / 6;
  const centroid =
    Math.abs(signedVolume6) > 1e-12
      ? vec3(cx / (4 * signedVolume6), cy / (4 * signedVolume6), cz / (4 * signedVolume6))
      : vec3(0, 0, 0);

  return {
    watertight: openEdgeCount === 0 && nonManifoldEdgeCount === 0 && signedVolume > 0,
    openEdgeCount,
    nonManifoldEdgeCount,
    signedVolume,
    surfaceArea,
    centroid,
    degenerateTriCount,
  };
}
