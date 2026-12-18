import { Quat, quatRotateVec3 } from '../math/quat';
import { Vec3, v3Add, v3Cross, v3Normalize, v3Scale, vec3 } from '../math/vec3';
import { MassItem } from '../physics/mass';
import { DebugLineSegment } from '../render/webgpuRenderer';
import { HullSurfaceSampler } from './hullBuilder';

export interface ColoredVisualMesh {
  positions: Float32Array;
  normals: Float32Array;
  colors: Float32Array;
  indices: Uint32Array;
}

interface MeshBuilder {
  positions: number[];
  normals: number[];
  colors: number[];
  indices: number[];
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function pushVert(b: MeshBuilder, p: Vec3, n: Vec3, col: readonly [number, number, number]): number {
  const idx = b.positions.length / 3;
  b.positions.push(p.x, p.y, p.z);
  b.normals.push(n.x, n.y, n.z);
  b.colors.push(col[0], col[1], col[2]);
  return idx;
}

function pushQuad(
  b: MeshBuilder,
  p0: Vec3,
  p1: Vec3,
  p2: Vec3,
  p3: Vec3,
  n: Vec3,
  col: readonly [number, number, number],
): void {
  const i0 = pushVert(b, p0, n, col);
  const i1 = pushVert(b, p1, n, col);
  const i2 = pushVert(b, p2, n, col);
  const i3 = pushVert(b, p3, n, col);
  b.indices.push(i0, i1, i2, i0, i2, i3);
}

/**
 * Append an oriented solid box centered at `center` with orthonormal basis `(ex, ey, ez)`
 * and full extents `(lx, ly, lz)`. Outward CCW normals.
 */
function appendOrientedBox(
  b: MeshBuilder,
  center: Vec3,
  ex: Vec3,
  ey: Vec3,
  ez: Vec3,
  lx: number,
  ly: number,
  lz: number,
  col: readonly [number, number, number],
): void {
  const hx = lx * 0.5;
  const hy = ly * 0.5;
  const hz = lz * 0.5;
  const pt = (sx: number, sy: number, sz: number): Vec3 =>
    vec3(
      center.x + ex.x * sx * hx + ey.x * sy * hy + ez.x * sz * hz,
      center.y + ex.y * sx * hx + ey.y * sy * hy + ez.y * sz * hz,
      center.z + ex.z * sx * hx + ey.z * sy * hy + ez.z * sz * hz,
    );

  // +X face
  pushQuad(b, pt(1, -1, -1), pt(1, 1, -1), pt(1, 1, 1), pt(1, -1, 1), ex, col);
  // -X face
  pushQuad(b, pt(-1, 1, -1), pt(-1, -1, -1), pt(-1, -1, 1), pt(-1, 1, 1), v3Scale(ex, -1), col);
  // +Y face
  pushQuad(b, pt(1, 1, -1), pt(-1, 1, -1), pt(-1, 1, 1), pt(1, 1, 1), ey, col);
  // -Y face
  pushQuad(b, pt(-1, -1, -1), pt(1, -1, -1), pt(1, -1, 1), pt(-1, -1, 1), v3Scale(ey, -1), col);
  // +Z face
  pushQuad(b, pt(-1, -1, 1), pt(1, -1, 1), pt(1, 1, 1), pt(-1, 1, 1), ez, col);
  // -Z face
  pushQuad(b, pt(-1, 1, -1), pt(1, 1, -1), pt(1, -1, -1), pt(-1, -1, -1), v3Scale(ez, -1), col);
}

/**
 * Append a closed solid of revolution (lathe) along axis `axisDir` starting from `origin`,
 * given profile stations `{ s, r, col }`. Outward CCW normals with end caps.
 */
function appendLathe(
  b: MeshBuilder,
  origin: Vec3,
  axisDir: Vec3,
  uDir: Vec3,
  vDir: Vec3,
  stations: Array<{ s: number; r: number; col: readonly [number, number, number] }>,
  sides = 10,
): void {
  if (stations.length < 2) return;
  const ringStarts: number[] = [];

  for (let k = 0; k < stations.length; k++) {
    const st = stations[k];
    const prev = stations[Math.max(0, k - 1)];
    const next = stations[Math.min(stations.length - 1, k + 1)];
    const ds = next.s - prev.s;
    const dr = next.r - prev.r;
    // Outward normal tilt from slope dr/ds
    const slopeLen = Math.hypot(ds, dr) || 1;
    const nRad = ds / slopeLen;
    const nAx = -dr / slopeLen;

    const ringStart = b.positions.length / 3;
    ringStarts.push(ringStart);
    for (let i = 0; i < sides; i++) {
      const ang = (i / sides) * Math.PI * 2;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const rx = uDir.x * ca + vDir.x * sa;
      const ry = uDir.y * ca + vDir.y * sa;
      const rz = uDir.z * ca + vDir.z * sa;

      const px = origin.x + axisDir.x * st.s + rx * st.r;
      const py = origin.y + axisDir.y * st.s + ry * st.r;
      const pz = origin.z + axisDir.z * st.s + rz * st.r;

      const nx = rx * nRad + axisDir.x * nAx;
      const ny = ry * nRad + axisDir.y * nAx;
      const nz = rz * nRad + axisDir.z * nAx;
      const nl = Math.hypot(nx, ny, nz) || 1;
      pushVert(b, vec3(px, py, pz), vec3(nx / nl, ny / nl, nz / nl), st.col);
    }
  }

  // Note: (uDir, vDir, axisDir) must be right-handed so (a0, b0, b1) is outward CCW!
  for (let k = 0; k < stations.length - 1; k++) {
    const r0 = ringStarts[k];
    const r1 = ringStarts[k + 1];
    for (let i = 0; i < sides; i++) {
      const iNext = (i + 1) % sides;
      const a0 = r0 + i;
      const b0 = r0 + iNext;
      const a1 = r1 + i;
      const b1 = r1 + iNext;
      b.indices.push(a0, b0, b1, a0, b1, a1);
    }
  }

  // Start cap (-axisDir)
  const st0 = stations[0];
  if (st0.r > 1e-4) {
    const nBack = v3Scale(axisDir, -1);
    const cIdx = pushVert(
      b,
      v3Add(origin, v3Scale(axisDir, st0.s)),
      nBack,
      st0.col,
    );
    const capStart = b.positions.length / 3;
    for (let i = 0; i < sides; i++) {
      const ang = (i / sides) * Math.PI * 2;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const px = origin.x + axisDir.x * st0.s + (uDir.x * ca + vDir.x * sa) * st0.r;
      const py = origin.y + axisDir.y * st0.s + (uDir.y * ca + vDir.y * sa) * st0.r;
      const pz = origin.z + axisDir.z * st0.s + (uDir.z * ca + vDir.z * sa) * st0.r;
      pushVert(b, vec3(px, py, pz), nBack, st0.col);
    }
    for (let i = 0; i < sides; i++) {
      const iNext = (i + 1) % sides;
      b.indices.push(cIdx, capStart + iNext, capStart + i);
    }
  }

  // End cap (+axisDir)
  const stEnd = stations[stations.length - 1];
  if (stEnd.r > 1e-4) {
    const boreCol: readonly [number, number, number] = [
      stEnd.col[0] * 0.35,
      stEnd.col[1] * 0.35,
      stEnd.col[2] * 0.35,
    ];
    const cIdx = pushVert(
      b,
      v3Add(origin, v3Scale(axisDir, stEnd.s)),
      axisDir,
      boreCol,
    );
    const capStart = b.positions.length / 3;
    for (let i = 0; i < sides; i++) {
      const ang = (i / sides) * Math.PI * 2;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const px = origin.x + axisDir.x * stEnd.s + (uDir.x * ca + vDir.x * sa) * stEnd.r;
      const py = origin.y + axisDir.y * stEnd.s + (uDir.y * ca + vDir.y * sa) * stEnd.r;
      const pz = origin.z + axisDir.z * stEnd.s + (uDir.z * ca + vDir.z * sa) * stEnd.r;
      pushVert(b, vec3(px, py, pz), axisDir, stEnd.col);
    }
    for (let i = 0; i < sides; i++) {
      const iNext = (i + 1) % sides;
      b.indices.push(cIdx, capStart + i, capStart + iNext);
    }
  }
}

/**
 * Append a closed cylinder centered at `center` with axis `axisDir`, length `len`, radius `r`.
 */
function appendCylinder(
  b: MeshBuilder,
  center: Vec3,
  axisDir: Vec3,
  len: number,
  r: number,
  col: readonly [number, number, number],
  sides = 8,
): void {
  const ax = v3Normalize(axisDir);
  const ref = Math.abs(ax.z) < 0.9 ? vec3(0, 0, 1) : vec3(1, 0, 0);
  const u = v3Normalize(v3Cross(ref, ax));
  const v = v3Cross(ax, u);
  appendLathe(
    b,
    center,
    ax,
    u,
    v,
    [
      { s: -len * 0.5, r, col },
      { s: len * 0.5, r, col },
    ],
    sides,
  );
}

/**
 * Append a complete 3D naval cannon (tapered iron barrel with cascabel & muzzle swell, trunnions,
 * stepped wooden naval gun carriage, and 4 truck wheels) aimed along `aimDir` at `(cx, cy, zCenter)`.
 */
function appendNavalCannon(
  b: MeshBuilder,
  center: Vec3,
  aimDirIn: Vec3,
  barrelLen: number,
): void {
  const aim = v3Normalize(vec3(aimDirIn.x, aimDirIn.y, 0));
  const up = vec3(0, 0, 1);
  // Right-handed basis: side x up = aim  =>  side = up x aim
  const side = v3Normalize(v3Cross(up, aim));

  const ironDark: readonly [number, number, number] = [0.16, 0.18, 0.21];
  const ironMid: readonly [number, number, number] = [0.24, 0.26, 0.30];
  const brassBand: readonly [number, number, number] = [0.58, 0.45, 0.22];
  const carriageWood: readonly [number, number, number] = [0.56, 0.23, 0.14];
  const wheelWood: readonly [number, number, number] = [0.28, 0.18, 0.11];

  const breechR = barrelLen * 0.115;
  const muzzleR = barrelLen * 0.070;
  const tulipR = barrelLen * 0.096;

  // Barrel axis slightly above carriage center
  const barrelOrigin = vec3(center.x, center.y, center.z + breechR * 0.35);
  const zDeck = center.z - breechR * 1.85;

  // Right-handed lathe basis (u, v, axis): side x up = aim!
  appendLathe(
    b,
    barrelOrigin,
    aim,
    side,
    up,
    [
      { s: -0.53 * barrelLen, r: breechR * 0.22, col: ironDark },
      { s: -0.49 * barrelLen, r: breechR * 0.56, col: ironMid },
      { s: -0.45 * barrelLen, r: breechR * 0.38, col: ironDark },
      { s: -0.42 * barrelLen, r: breechR * 1.12, col: ironMid },
      { s: -0.37 * barrelLen, r: breechR * 1.02, col: ironDark },
      { s: -0.10 * barrelLen, r: breechR * 0.92, col: ironMid },
      { s: 0.02 * barrelLen, r: breechR * 0.84, col: ironDark },
      { s: 0.38 * barrelLen, r: muzzleR, col: ironDark },
      { s: 0.43 * barrelLen, r: tulipR, col: brassBand },
      { s: 0.49 * barrelLen, r: tulipR * 0.92, col: ironMid },
      { s: 0.50 * barrelLen, r: muzzleR * 0.60, col: ironDark },
    ],
    10,
  );

  // Twin side trunnions
  const trunCenter = v3Add(barrelOrigin, v3Scale(aim, -0.04 * barrelLen));
  appendCylinder(b, trunCenter, side, breechR * 2.95, breechR * 0.34, ironMid, 8);

  // Wooden gun carriage: lower bed, twin stepped cheeks, and 4 truck wheels
  const wheelR = breechR * 0.66;
  const wheelThick = breechR * 0.42;
  const carriageLen = barrelLen * 0.62;
  const carriageCenterS = -0.12 * barrelLen;
  const bedH = breechR * 0.55;
  const bedZ = zDeck + wheelR * 1.15 + bedH * 0.5;
  const cheekSpread = breechR * 1.12;
  const cheekThick = breechR * 0.40;

  // Bed transom
  appendOrientedBox(
    b,
    vec3(
      center.x + aim.x * carriageCenterS,
      center.y + aim.y * carriageCenterS,
      bedZ,
    ),
    aim,
    side,
    up,
    carriageLen,
    cheekSpread * 2.0,
    bedH,
    carriageWood,
  );

  // Twin stepped side cheeks (front trunnion step + lower rear step)
  const frontCheekLen = carriageLen * 0.55;
  const frontCheekH = breechR * 1.25;
  const frontCheekS = carriageCenterS + carriageLen * 0.22;
  const rearCheekLen = carriageLen * 0.45;
  const rearCheekH = breechR * 0.78;
  const rearCheekS = carriageCenterS - carriageLen * 0.26;

  for (const sgn of [-1, 1] as const) {
    const offY = sgn * cheekSpread;
    appendOrientedBox(
      b,
      vec3(
        center.x + aim.x * frontCheekS + side.x * offY,
        center.y + aim.y * frontCheekS + side.y * offY,
        bedZ + bedH * 0.5 + frontCheekH * 0.5,
      ),
      aim,
      side,
      up,
      frontCheekLen,
      cheekThick,
      frontCheekH,
      carriageWood,
    );
    appendOrientedBox(
      b,
      vec3(
        center.x + aim.x * rearCheekS + side.x * offY,
        center.y + aim.y * rearCheekS + side.y * offY,
        bedZ + bedH * 0.5 + rearCheekH * 0.5,
      ),
      aim,
      side,
      up,
      rearCheekLen,
      cheekThick,
      rearCheekH,
      carriageWood,
    );

    // Front & rear truck wheels
    for (const axleS of [carriageCenterS + carriageLen * 0.34, carriageCenterS - carriageLen * 0.34]) {
      const wheelY = sgn * (cheekSpread + wheelThick * 0.65);
      appendCylinder(
        b,
        vec3(
          center.x + aim.x * axleS + side.x * wheelY,
          center.y + aim.y * axleS + side.y * wheelY,
          zDeck + wheelR,
        ),
        side,
        wheelThick,
        wheelR,
        wheelWood,
        8,
      );
    }
  }
}

/**
 * Append a cluster of 3D strapped wooden cargo crates filling the cargo item's volume.
 */
function appendCargoCrates(b: MeshBuilder, item: MassItem): void {
  const sx = Math.max(0.4, item.size.x);
  const sy = Math.max(0.4, item.size.y);
  const sz = Math.max(0.35, item.size.z);
  const nx = clamp(Math.round(sx / 1.45), 1, 4);
  const ny = clamp(Math.round(sy / 1.15), 1, 3);
  const nz = clamp(Math.round(sz / 0.95), 1, 2);

  const cellX = sx / nx;
  const cellY = sy / ny;
  const cellZ = sz / nz;

  const ex = vec3(1, 0, 0);
  const ey = vec3(0, 1, 0);
  const ez = vec3(0, 0, 1);

  const crateBase: readonly [number, number, number] = [0.82, 0.62, 0.25];
  const crateAlt: readonly [number, number, number] = [0.74, 0.54, 0.22];
  const strapCol: readonly [number, number, number] = [0.44, 0.30, 0.14];

  for (let ix = 0; ix < nx; ix++) {
    for (let iy = 0; iy < ny; iy++) {
      for (let iz = 0; iz < nz; iz++) {
        const cx = item.position.x + (ix + 0.5 - nx * 0.5) * cellX;
        const cy = item.position.y + (iy + 0.5 - ny * 0.5) * cellY;
        const cz = item.position.z + (iz + 0.5 - nz * 0.5) * cellZ;
        const bx = cellX * 0.88;
        const by = cellY * 0.88;
        const bz = cellZ * 0.88;
        const col = (ix + iy + iz) % 2 === 0 ? crateBase : crateAlt;
        appendOrientedBox(b, vec3(cx, cy, cz), ex, ey, ez, bx, by, bz, col);
        // Dark timber/iron batten straps around crate perimeter
        appendOrientedBox(b, vec3(cx, cy, cz), ex, ey, ez, bx * 1.03, by * 1.03, bz * 0.16, strapCol);
        appendOrientedBox(b, vec3(cx, cy, cz), ex, ey, ez, bx * 0.16, by * 1.03, bz * 1.03, strapCol);
      }
    }
  }
}

/**
 * Resolve all individual 3D cannon placements for a `cannons` MassItem (shared by 3D mesh & unit tests).
 */
export function resolveCannonPlacements(
  item: MassItem,
  sampler: HullSurfaceSampler,
): Array<{ center: Vec3; aimDir: Vec3; barrelLen: number }> {
  const out: Array<{ center: Vec3; aimDir: Vec3; barrelLen: number }> = [];
  if (!item.enabled || item.massKg <= 0 || item.category !== 'cannons') return out;

  const pos = item.position;
  const sx = Math.max(0.5, item.size.x);
  const sy = Math.max(0.4, item.size.y);
  const isCentered = Math.abs(pos.y) <= Math.max(0.28, sy * 0.35);

  if (isCentered && sy < 1.1 && sx < 1.8) {
    // Single centerline pivot / bow or stern chaser cannon
    const barrelLen = clamp(0.85 + Math.pow(item.massKg / 420, 0.33) * 0.65, 0.90, 2.1);
    const aim = pos.x >= 0 ? vec3(1, 0, 0) : vec3(-1, 0, 0);
    out.push({ center: { ...pos }, aimDir: aim, barrelLen });
    return out;
  }

  const sides: Array<1 | -1> = isCentered ? [1, -1] : [pos.y >= 0 ? 1 : -1];
  const nPerRow = clamp(Math.round(sx / 1.85), 1, 10);
  const totalGuns = nPerRow * sides.length;
  const massPerGun = Math.max(120, item.massKg / Math.max(1, totalGuns));
  const barrelLen = clamp(0.82 + Math.pow(massPerGun / 420, 0.33) * 0.66, 0.88, 2.15);

  for (const sgn of sides) {
    for (let i = 0; i < nPerRow; i++) {
      const frac = nPerRow === 1 ? 0 : i / (nPerRow - 1) - 0.5;
      const gx = pos.x + frac * Math.max(0.4, sx - Math.min(1.2, sx * 0.25));
      const localHB = Math.max(0.45, sampler.halfBeamAt(gx));
      const deckZ = sampler.deckZAt(gx, sgn * Math.min(localHB * 0.6, Math.abs(pos.y)));
      const belowDeck = pos.z < deckZ - 0.25;

      let gy: number;
      if (isCentered) {
        const halfSpread = clamp(sy * 0.44, 0.35, Math.max(0.4, localHB - 0.35));
        gy = belowDeck
          ? sgn * Math.max(halfSpread, localHB - barrelLen * 0.22)
          : pos.y + sgn * halfSpread;
      } else {
        gy = belowDeck
          ? sgn * Math.max(Math.abs(pos.y), localHB - barrelLen * 0.22)
          : pos.y;
      }

      out.push({
        center: vec3(gx, gy, pos.z),
        aimDir: vec3(0, sgn, 0),
        barrelLen,
      });
    }
  }
  return out;
}

/**
 * Build the combined 3D colored visual mesh for all enabled cannons (barrels + carriages + wheels)
 * and cargo crate clusters in hull-local coordinates.
 */
export function buildPayloadVisualMesh(
  massItems: readonly MassItem[],
  sampler: HullSurfaceSampler,
): ColoredVisualMesh {
  const b: MeshBuilder = {
    positions: [],
    normals: [],
    colors: [],
    indices: [],
  };

  for (const item of massItems) {
    if (!item.enabled || item.massKg <= 0) continue;
    if (item.category === 'cannons') {
      const placements = resolveCannonPlacements(item, sampler);
      for (const p of placements) {
        appendNavalCannon(b, p.center, p.aimDir, p.barrelLen);
      }
    } else if (item.category === 'cargo') {
      appendCargoCrates(b, item);
    }
  }

  return {
    positions: new Float32Array(b.positions),
    normals: new Float32Array(b.normals),
    colors: new Float32Array(b.colors),
    indices: new Uint32Array(b.indices),
  };
}

/**
 * Build world-space X-ray indicator lines for cargo holds (always visible through the hull in Design Mode!)
 * and selected payload items (cannons or cargo), including an above-deck hatch/beacon stem when cargo sits below deck.
 */
export function buildPayloadIndicatorLines(
  massItems: readonly MassItem[],
  hullOrigin: Vec3,
  quat: Quat,
  sampler: HullSurfaceSampler,
  selectedPayloadId: string | null,
  includeAllCargo = true,
  includeAllCannons = false,
): DebugLineSegment[] {
  const lines: DebugLineSegment[] = [];
  const toWorld = (p: Vec3): Vec3 => v3Add(hullOrigin, quatRotateVec3(quat, p));
  const push = (aLocal: Vec3, bLocal: Vec3, r: number, g: number, bl: number) => {
    lines.push({ a: toWorld(aLocal), b: toWorld(bLocal), r, g, bl });
  };

  for (const item of massItems) {
    if (!item.enabled || item.massKg <= 0) continue;
    const isCargo = item.category === 'cargo';
    const isCannon = item.category === 'cannons';
    if (!isCargo && !isCannon) continue;

    const isSel = item.id === selectedPayloadId;
    if (isCargo && !includeAllCargo && !isSel) continue;
    if (isCannon && !includeAllCannons && !isSel) continue;

    const c = item.position;
    const hx = Math.max(0.2, item.size.x * 0.5);
    const hy = Math.max(0.2, item.size.y * 0.5);
    const hz = Math.max(0.18, item.size.z * 0.5);

    const col: readonly [number, number, number] = isCargo
      ? isSel
        ? [1.0, 0.92, 0.35]
        : [0.98, 0.74, 0.16]
      : isSel
        ? [1.0, 0.45, 0.38]
        : [0.95, 0.28, 0.24];

    // Oriented bounding box in hull-local frame
    const corners = [
      vec3(c.x - hx, c.y - hy, c.z - hz),
      vec3(c.x + hx, c.y - hy, c.z - hz),
      vec3(c.x + hx, c.y + hy, c.z - hz),
      vec3(c.x - hx, c.y + hy, c.z - hz),
      vec3(c.x - hx, c.y - hy, c.z + hz),
      vec3(c.x + hx, c.y - hy, c.z + hz),
      vec3(c.x + hx, c.y + hy, c.z + hz),
      vec3(c.x - hx, c.y + hy, c.z + hz),
    ];
    const edges: [number, number][] = [
      [0, 1], [1, 2], [2, 3], [3, 0],
      [4, 5], [5, 6], [6, 7], [7, 4],
      [0, 4], [1, 5], [2, 6], [3, 7],
    ];
    for (const [i, j] of edges) {
      push(corners[i], corners[j], col[0], col[1], col[2]);
    }

    // Center 3D crosshair at exact payload CG
    const cs = Math.max(0.28, Math.min(hx, hy, hz) * 0.7);
    push(vec3(c.x - cs, c.y, c.z), vec3(c.x + cs, c.y, c.z), col[0], col[1], col[2]);
    push(vec3(c.x, c.y - cs, c.z), vec3(c.x, c.y + cs, c.z), col[0], col[1], col[2]);
    push(vec3(c.x, c.y, c.z - cs), vec3(c.x, c.y, c.z + cs), col[0], col[1], col[2]);

    if (isCargo) {
      // Top & bottom X-crosses for instant cargo crate recognition
      push(corners[4], corners[6], col[0] * 0.85, col[1] * 0.85, col[2] * 0.85);
      push(corners[5], corners[7], col[0] * 0.85, col[1] * 0.85, col[2] * 0.85);

      // If cargo is stowed inside the hull below deck, draw a deck-level hatch frame + vertical locator pin!
      const deckZ = sampler.deckZAt(c.x, c.y);
      if (c.z + hz < deckZ + 0.08) {
        const zHatch = deckZ + 0.05;
        const dhx = Math.min(hx * 0.75, sampler.length * 0.2);
        const dhy = Math.min(hy * 0.75, Math.max(0.35, sampler.halfBeamAt(c.x) * 0.65));
        const h0 = vec3(c.x - dhx, c.y - dhy, zHatch);
        const h1 = vec3(c.x + dhx, c.y - dhy, zHatch);
        const h2 = vec3(c.x + dhx, c.y + dhy, zHatch);
        const h3 = vec3(c.x - dhx, c.y + dhy, zHatch);
        push(h0, h1, col[0], col[1], col[2]);
        push(h1, h2, col[0], col[1], col[2]);
        push(h2, h3, col[0], col[1], col[2]);
        push(h3, h0, col[0], col[1], col[2]);

        // Vertical plumb line & 3D diamond beacon above deck
        const zBeacon = zHatch + 0.55;
        push(c, vec3(c.x, c.y, zBeacon), col[0], col[1], col[2]);
        const d = 0.22;
        const top = vec3(c.x, c.y, zBeacon + d);
        const bot = vec3(c.x, c.y, zBeacon - d);
        const m0 = vec3(c.x + d, c.y, zBeacon);
        const m1 = vec3(c.x, c.y + d, zBeacon);
        const m2 = vec3(c.x - d, c.y, zBeacon);
        const m3 = vec3(c.x, c.y - d, zBeacon);
        for (const m of [m0, m1, m2, m3]) {
          push(top, m, col[0], col[1], col[2]);
          push(bot, m, col[0], col[1], col[2]);
        }
        push(m0, m1, col[0], col[1], col[2]);
        push(m1, m2, col[0], col[1], col[2]);
        push(m2, m3, col[0], col[1], col[2]);
        push(m3, m0, col[0], col[1], col[2]);
      }
    }
  }

  return lines;
}
