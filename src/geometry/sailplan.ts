import { Vec3, v3Add, v3Cross, v3Dot, v3Len, v3Lerp, v3Normalize, v3Scale, v3Sub, vec3 } from '../math/vec3';
import { SimpleVisualMesh } from './rigGeometry';

export type SailKind =
  | 'square'
  | 'main'
  | 'jib'
  | 'gaff'
  | 'lateen'
  | 'sprit'
  | 'junk'
  | 'spinnaker';

export type SailEdgeName = 'luff' | 'leech' | 'head' | 'foot';
export type SailCornerName = 'luffFoot' | 'leechFoot' | 'leechHead' | 'luffHead' | 'clew';
export type SailLoadRouteMode = 'none' | 'clew' | 'clewAndPeak';

export interface SailAttachmentSpec {
  /** Edges whose cloth vertices are pinned directly to rigid spars/stays (invMass = 0) */
  pinnedEdges?: SailEdgeName[];
  /** Individual corners pinned directly to halyards/tacks/spars even when their full edge is free */
  pinnedCorners?: SailCornerName[];
  /** Intermediate edge spar tracks (e.g. rigidly lashed gaff head or loose-footed boom shelf) */
  sparTracks?: Array<{
    edge: SailEdgeName;
    /** 0 = rigidly lashed collinear with spar endpoints, > 0 = loose shelf max sag (m) */
    looseMaxSag: number;
  }>;
  /** Race-free unilateral LRA tether topology */
  lraMode?: 'fromHead' | 'fromLuff' | 'fromPinnedCorners';
  /** Conservative radial load-path routing to rigged corners */
  loadRouteMode?: SailLoadRouteMode;
  /** Optional explicit corner hardware/block inertia masses (kg) */
  cornerMassKg?: Partial<Record<SailCornerName, number>>;
  /** Corners carrying rigged hardware (lighter Robin added-mass/damping for brisk sheet swing) */
  riggedCorners?: SailCornerName[];
  /** True if leading/trailing edges swap symmetrically across tacks in VLM (square sails) */
  reversibleEdges?: boolean;
  /** Designed broadseamed belly orientation ('forward' = +X for square sails, 'lateral' = port/stbd) */
  bellyMode?: 'forward' | 'lateral';
  /** Optional warp/weft CST membrane compliance (m^2/N) */
  stretchCompliance?: number;
  /** Which narrow tip edge(s) act as stiff bilateral plates ('head' = standard triangle, 'foot' = pure inverted triangle, 'both' = mid-height high-clew triangle, 'none' = 4-sided quad) */
  headboardEdge?: 'head' | 'foot' | 'both' | 'leech' | 'none';
  /**
   * Optional normalized span location [0..1] of the clew apex along u = 1 for high-clew / inverted
   * triangular sails. When omitted or <= 0, the clew is at leechFoot (v = 0). When >= 0.90, the clew
   * sits at leechHead (v = 1). When in (0, 0.90), the clew snaps to a coarse VLM grid row along u = 1
   * so both Tack->Clew and Clew->Head act as full-span Kutta trailing edges!
   */
  clewVFrac?: number;
}

export interface SailTrimState {
  /** Square-rig yard brace angle (deg, -55..+55): positive rotates port yardarm forward (+X), stbd aft (-X) */
  yardBraceDeg: number;
  /** Fore-and-aft mainsail/spanker boom/sheet limit angle (deg, -82..+82): positive swings boom to PORT (+Y) */
  mainSheetDeg: number;
  /** Jib / staysail clew sheet angle (deg, -70..+70): positive swings clew to PORT (+Y) */
  jibSheetDeg: number;
  /** Reefing fraction [0 = full sail, 0.7 = heavily reefed] */
  reefFrac: number;
  /** Direction of parametric sail camber belly (+1 = port, -1 = starboard); unused by cloth FSI (emerges physically!) */
  camberSign: number;
  /** Optional Boom Vang / Kicker tension [0 = loose/max twist, 1 = hard on/flat leech] (default 0.72) */
  vangFrac?: number;
  /** Optional Jib / Genoa fairlead car fore-aft position [-1 = aft/open twist, 0 = mid, +1 = forward/tight leech] (default 0) */
  jibCarFrac?: number;
  /** Optional per-group trim angles (deg) for arbitrary user-defined trim channels (A18 generalization) */
  groupAnglesDeg?: Record<string, number>;
  /** Optional per-group reefing overrides [0..1] (>= 0.99 = doused) */
  groupReefFrac?: Record<string, number>;
  /** Optional per-sail reefing overrides keyed by SailSpec.id [0..1] (>= 0.99 = doused) */
  sailReefFrac?: Record<string, number>;
  /** Optional per-group boom vang / kicker tension [0..1] for boomed sheet channels */
  groupVangFrac?: Record<string, number>;
  /** Optional per-group jib fairlead car fore-aft position [-1..+1] for headsail channels */
  groupJibCarFrac?: Record<string, number>;
}

/** Reefing threshold at or above which a sail is completely doused (taken down). */
export const SAIL_REEF_DOUSED_THRESHOLD = 0.99;

export interface SailReefNotch {
  id: 'full' | 'reef1' | 'reef2' | 'doused';
  label: string;
  shortLabel: string;
  value: number;
}

/** Four discrete Sea Trials reefing notches: Full, First Reef, Second Reef, and Doused. */
export const SAIL_REEF_NOTCHES: readonly SailReefNotch[] = [
  { id: 'full', label: 'Full', shortLabel: 'Full', value: 0 },
  { id: 'reef1', label: 'First Reef', shortLabel: '1st Reef', value: 0.35 },
  { id: 'reef2', label: 'Second Reef', shortLabel: '2nd Reef', value: 0.68 },
  { id: 'doused', label: 'Doused', shortLabel: 'Doused', value: 1.0 },
] as const;

export function getRawSailReefFrac(
  sail: Pick<SailSpec, 'id' | 'trimGroupId'>,
  trim: SailTrimState,
): number {
  if (trim.sailReefFrac && sail.id in trim.sailReefFrac) {
    return Math.max(0, Math.min(1, trim.sailReefFrac[sail.id]));
  }
  if (sail.trimGroupId && trim.groupReefFrac && sail.trimGroupId in trim.groupReefFrac) {
    return Math.max(0, Math.min(1, trim.groupReefFrac[sail.trimGroupId]));
  }
  return Math.max(0, Math.min(1, trim.reefFrac));
}

export function isSailDoused(
  sail: Pick<SailSpec, 'id' | 'trimGroupId'>,
  trim: SailTrimState,
): boolean {
  return getRawSailReefFrac(sail, trim) >= SAIL_REEF_DOUSED_THRESHOLD;
}

export function snapReefToNotch(reefFrac: number): SailReefNotch {
  if (reefFrac >= SAIL_REEF_DOUSED_THRESHOLD) return SAIL_REEF_NOTCHES[3];
  if (reefFrac >= 0.52) return SAIL_REEF_NOTCHES[2];
  if (reefFrac >= 0.18) return SAIL_REEF_NOTCHES[1];
  return SAIL_REEF_NOTCHES[0];
}

export function defaultSailTrim(): SailTrimState {
  return {
    yardBraceDeg: 0,
    mainSheetDeg: 25,
    jibSheetDeg: 22,
    reefFrac: 0,
    camberSign: 1,
    vangFrac: 0.75,
    jibCarFrac: 0,
  };
}

export interface SailQuadPanel {
  /** Which sail this panel belongs to (index in SailPlan.sails) */
  sailIndex: number;
  /** Chordwise VLM grid index (0 = luff/leading edge, nu-1 = leech/trailing edge) */
  iu: number;
  /** Spanwise VLM grid index (0 = foot, nv-1 = head) */
  iv: number;
  nu: number;
  nv: number;
  /** Corner vertex indices into SailMesh.positions: (v00=luff-foot, v10=leech-foot, v11=leech-head, v01=luff-head) */
  v00: number;
  v10: number;
  v11: number;
  v01: number;
  /**
   * Optional 2:1 nested fine-cloth midpoint vertex indices for accurate curved 3/4-chord VLM collocation
   * and conservative 9-node aerodynamic force distribution (-1 when clothSubdiv == 1).
   */
  vMidFoot: number;
  vMidLeech: number;
  vMidHead: number;
  vMidLuff: number;
  vCenter: number;
  /** Upstream chordwise panel index (-1 if leading edge) for bound circulation deltaGamma = Gamma_i - Gamma_up */
  upstreamPanel: number;
  /** True if this panel lies on the trailing edge (leech) and sheds a trailing wake */
  isTrailingEdge: boolean;
  /** True if this panel belongs to a square sail (whose leading/trailing yardarm swaps on port vs starboard tack) */
  isSquare: boolean;
}

export interface SailSpec {
  id: string;
  name: string;
  kind: SailKind;
  /** Coarse VLM structured quad counts: nu = chordwise panels (luff->leech), nv = spanwise panels (foot->head) */
  nu: number;
  nv: number;
  /** Peak designed broadseam camber / chord ratio (e.g. 0.10 for Bermudan main, 0.13 for square sail) */
  camberRatio: number;
  /** Chordwise location of max draft (0.35..0.50) */
  draftPos: number;
  /** Upper-leech twist angle (rad) */
  twistRad: number;
  /** Sailcloth areal density (kg/m^2): ~0.65 for heavy frigate flax canvas, ~0.38 for modern Dacron */
  arealDensityKgM2?: number;
  /** Optional normalized spanwise locations [0..1] of stiff fiberglass/wood battens (e.g. [0.22, 0.44, 0.66, 0.84]) */
  battenFracs?: number[];
  /** Optional data-driven cloth attachment, spar-track, and load-path descriptor (A12 generalization) */
  attachment?: SailAttachmentSpec;
  /** Optional assigned trim group ID (A18 generalization) */
  trimGroupId?: string;
  /** Evaluate the 4 un-cambered hull-local corners (plus optional mid-leech clew apex for high-clew triangles) for current trim */
  evalCorners: (trim: SailTrimState) => {
    luffFoot: Vec3;
    leechFoot: Vec3;
    leechHead: Vec3;
    luffHead: Vec3;
    leechClew?: Vec3;
  };
  /** Optional running-rigging cable specs evaluated dynamically from current trim */
  evalRigging?: (trim: SailTrimState) => {
    /** Hull-local anchor points & max cable lengths for free sail corners */
    cables: Array<{
      corner: SailCornerName;
      anchor: Vec3;
      restLen: number;
      /** If true, enforces bilateral rigid spar length (boom / gaff) instead of unilateral rope */
      bilateral?: boolean;
      compliance?: number;
      /** Optional boom-span attachment fraction [0..1] for realistic visual rendering (e.g. boom vang/kicker at ~0.34) */
      visualBoomFrac?: number;
    }>;
  };
}

export interface RigCapsule {
  p0: Vec3;
  p1: Vec3;
  radius: number;
}

export interface SailClothCstTri {
  i0: number;
  i1: number;
  i2: number;
  /** Inverse 2x2 rest material frame Dm^-1 = [d00, d01; d10, d11] (column-major: col0=(d00,d10), col1=(d01,d11)) */
  invDm00: number;
  invDm01: number;
  invDm10: number;
  invDm11: number;
  /** Rest triangle area (m^2) */
  restArea: number;
  /** Warp/weft membrane compliance (m^2/N) */
  stretchCompliance: number;
  /** Bias shear compliance (m^2/N, typically 5-8x softer than warp/weft for woven sailcloth) */
  shearCompliance: number;
  /** Disjoint parallel graph-coloring batch [0..7] */
  color: number;
}

export interface SailClothDistConstraint {
  i0: number;
  i1: number;
  restLen: number;
  compliance: number;
  /** 0 = bilateral (batten/rigid edge), 1 = unilateral tension-only (boltrope/rope: active only if d > restLen) */
  unilateral: number;
  /** Disjoint parallel graph-coloring batch [0..5] (0..3 = boltrope/batten/bending, 4..5 = unilateral LRA tethers) */
  color: number;
}

export interface SailClothCable {
  /** Cloth vertex index attached to this sheet/tack/vang/spar cable */
  vertIdx: number;
  sailIndex: number;
  corner: SailCornerName;
  anchor: Vec3;
  restLen: number;
  bilateral: boolean;
  compliance: number;
  /** Optional boom-span attachment fraction [0..1] for visual rendering (e.g. boom vang/kicker at ~0.34) */
  visualBoomFrac?: number;
}

export interface SailClothSpanTrack {
  /** Which sail this belongs to */
  sailIndex: number;
  /** Vertex indices along a rigid articulated spar (e.g., gaff head vertices between pinned throat and free peak) */
  vertIndices: number[];
  /** Start vertex (pinned throat/tack) and end vertex (free peak/clew) */
  startVert: number;
  endVert: number;
  /** If true, enforces loose-foot max sag distance instead of hard collinear pin */
  looseMaxSag: number;
}

export interface SailClothSailRange {
  sailIndex: number;
  kind: SailKind;
  vertStart: number;
  vertCount: number;
  cNu: number;
  cNv: number;
  /** Key corner cloth vertex indices */
  vLuffFoot: number;
  vLeechFoot: number;
  vLeechHead: number;
  vLuffHead: number;
  /** Active sheeted clew cloth vertex (equals vLeechFoot on standard sails, vAt(cNu, cIvClew) on high-clew sails) */
  vClew: number;
  /** Characteristic chord/span scale for analytical air added-mass regularization (m) */
  charLength: number;
  arealDensity: number;
  /** Data-driven conservative load-path routing mode */
  loadRouteMode: SailLoadRouteMode;
  /** Bitmask of rigged hardware corners (1=luffFoot, 2=leechFoot, 4=leechHead, 8=luffHead, 16=clew) */
  riggedCornerMask: number;
}

export interface SailClothTopology {
  /** Fine-mesh vertex count across all sails */
  vertCount: number;
  /** Subdivision factor relative to VLM panels (2 for interactive cloth FSI, 1 for un-subdivided tests) */
  clothSubdiv: number;
  /** Per-sail cloth grid metadata */
  sails: SailClothSailRange[];
  /** Per-vertex inverse mass (0 for pinned mast/yard/forestay vertices) */
  invMass: Float32Array;
  /** Per-vertex lumped surface area (m^2) */
  vertArea: Float32Array;
  /** Per-vertex analytical air added mass (kg) for Robin FSI stability */
  addedMass: Float32Array;
  /** Per-vertex pin flag (1 = pinned to rig spar/stay, 0 = free cloth) */
  isPinned: Uint8Array;
  /** Per-vertex normalized (u, v) coordinates inside its sail [0..1] for pin-target updates */
  vertSailIdx: Uint16Array;
  vertU: Float32Array;
  vertV: Float32Array;
  /** 8-color graph-colored continuum CST triangle membrane constraints (with tension-only wrinkling!) */
  cstTris: SailClothCstTri[];
  cstColorOffsets: number[];
  /** 4-color graph-colored boltrope + bending + batten distance constraints */
  distConstraints: SailClothDistConstraint[];
  distColorOffsets: number[];
  /** Dynamic running-rigging cables (sheets, tacks, clewlines, boom/gaff rigid spars) */
  cables: SailClothCable[];
  /** Intermediate spar tracks (gaff head along live gaff spar, loose-foot shelf) */
  sparTracks: SailClothSpanTrack[];
  /** Mast / bowsprit / spreader collision capsules in hull-local frame */
  capsules: RigCapsule[];
}

export interface BuiltSailMesh {
  /** Flat hull-local vertex positions [x, y, z, ...] (mutated live by Cloth FSI when active!) */
  positions: Float32Array;
  /** Smooth vertex normals [nx, ny, nz, ...] */
  normals: Float32Array;
  /** Optional hull-local instantaneous cloth vertex velocities [vx, vy, vz, ...] for unsteady VLM RHS */
  velocities?: Float32Array;
  /** Render triangle indices (2 triangles per fine cloth quad) */
  indices: Uint32Array;
  /** Parent coarse VLM panel index for each render triangle (length = indices.length / 3) */
  triToPanel: Uint32Array;
  /** Per-vertex UV within its parent sail [u, v] for realistic canvas panel-seam shading */
  uvs: Float32Array;
  /** Structured coarse VLM quad panels */
  panels: SailQuadPanel[];
  /** Total sail area (m^2) */
  totalArea: number;
  /** Characteristic rig reference area for mast/spar windage (m^2) */
  rigWindageArea: number;
  /** Characteristic rig windage center height (m) */
  rigWindageZ: number;
  /** Subdivision level used when building this mesh (1 = VLM-only, 2 = 2:1 nested cloth mesh) */
  clothSubdiv: number;
  /** Optional cloth simulation topology (built when clothSubdiv >= 2 or requested) */
  clothTopology?: SailClothTopology;
  /** Optional standing rigging stays (world/hull-local endpoints) for clean rendering in Design & Sea Trials */
  standingStays?: Array<{ id?: string; p0: Vec3; p1: Vec3 }>;
}

export interface VesselSailPlan {
  rigStyle: 'frigate' | 'cutter' | 'sloop' | 'custom' | 'none';
  sails: SailSpec[];
  rigWindageArea: number;
  rigWindageZ: number;
  /** Build articulated 3D spars (masts, braced yards, swung booms/gaffs) matching current trim or live cloth corners */
  buildSpars: (trim: SailTrimState, livePositions?: Float32Array, clothTopo?: SailClothTopology) => SimpleVisualMesh;
  /** Build hull-local collision capsules (masts, yards, bowsprit) for cloth collision projection */
  buildCapsules?: (trim: SailTrimState) => RigCapsule[];
  /** Optional standing rigging stays (forestays, inter-mast stays, triatic stays) */
  standingStays?: Array<{ id?: string; p0: Vec3; p1: Vec3 }>;
}

/**
 * Helper: rotate a point around a vertical pivot axis (pivotX, pivotY, z) by angleRad around +Z.
 */
export function rotAroundAxisZ(p: Vec3, pivotX: number, pivotY: number, angleRad: number): Vec3 {
  const dx = p.x - pivotX;
  const dy = p.y - pivotY;
  const c = Math.cos(angleRad);
  const s = Math.sin(angleRad);
  return vec3(pivotX + dx * c - dy * s, pivotY + dx * s + dy * c, p.z);
}

/**
 * Rodrigues' rotation of point `p` around an arbitrary 3D axis passing through `origin`
 * with unit direction `unitAxis`. Preserves distances to EVERY point along a slanted forestay
 * or raked mast (`tack -> head`), eliminating slanted-luff leech over-stretch!
 */
export function rotAroundAxis3D(p: Vec3, origin: Vec3, unitAxis: Vec3, angleRad: number): Vec3 {
  const vx = p.x - origin.x;
  const vy = p.y - origin.y;
  const vz = p.z - origin.z;
  const ax = unitAxis.x;
  const ay = unitAxis.y;
  const az = unitAxis.z;
  const c = Math.cos(angleRad);
  const s = Math.sin(angleRad);
  const dot = ax * vx + ay * vy + az * vz;
  const cx = ay * vz - az * vy;
  const cy = az * vx - ax * vz;
  const cz = ax * vy - ay * vx;
  const omc = 1 - c;
  return vec3(
    origin.x + vx * c + cx * s + ax * dot * omc,
    origin.y + vy * c + cy * s + ay * dot * omc,
    origin.z + vz * c + cz * s + az * dot * omc,
  );
}

/**
 * Convert a desired horizontal clew azimuth `targetAzimuthRad` (negative = Port +Y, positive = Stbd -Y)
 * into the exact isometric 3D rotation angle around a slanted luff axis `(tack -> head)`.
 * For a vertical mast (`luffAxis = +Z`), returns `targetAzimuthRad` identically.
 */
export function luffRotAngleForAzimuth(
  vClew: Vec3,
  luffAxis: Vec3,
  targetAzimuthRad: number,
): number {
  const sign = targetAzimuthRad < 0 ? -1 : 1;
  const alpha = Math.min(Math.PI * 0.49, Math.abs(targetAzimuthRad));
  if (alpha < 1e-6) return 0;

  const dot = v3Dot(vClew, luffAxis);
  const vParX = luffAxis.x * dot;
  const vPerpX = vClew.x - vParX;
  const vPerpY = vClew.y - luffAxis.y * dot;
  const vPerpZ = vClew.z - luffAxis.z * dot;
  const rPerp = Math.hypot(vPerpX, vPerpY, vPerpZ);
  if (rPerp < 1e-5) return targetAzimuthRad;

  const P = -vParX;
  const Q = -vPerpX;
  const sinA = Math.sin(alpha);
  const cosA = Math.cos(alpha);
  const A = rPerp * cosA;
  const B = Q * sinA;
  const R = Math.hypot(A, B);
  if (R < 1e-6) return targetAzimuthRad;

  const delta = Math.atan2(B, A);
  const ratio = Math.max(-0.995, Math.min(0.995, (P * sinA) / R));
  const phi = Math.min(Math.PI * 0.82, Math.max(0, delta + Math.asin(ratio)));
  return sign * phi;
}

/**
 * Build a physically symmetric Boom Vang / Kicker unilateral cable anchored at the mast base
 * strictly along the luff axis below the gooseneck (`tack`). Because the anchor lies on the boom's
 * rotation axis, its length depends ONLY on boom elevation (leech tension / twist) and works
 * identically at every sheet angle (0..80 deg) and across tacks & gybes!
 */
export function computeBoomVangCable(
  tack: Vec3,
  clewReef: Vec3,
  luffAxis: Vec3,
  deckZ: number,
  vangFrac: number,
): {
  corner: 'leechFoot';
  anchor: Vec3;
  restLen: number;
  bilateral: false;
  compliance: number;
  visualBoomFrac: number;
} {
  const v = Math.max(0, Math.min(1, vangFrac));
  const hVang = Math.max(0.65, tack.z - deckZ);
  const anchor = v3Sub(tack, v3Scale(luffAxis, hVang));
  const boomVec0 = v3Sub(clewReef, tack);
  const bUp = v3Dot(boomVec0, luffAxis);
  const bAft = Math.max(0.3, v3Len(v3Sub(boomVec0, v3Scale(luffAxis, bUp))));

  // 0% (loose) -> allows +11 deg boom rise (generous twist); 100% (hard on) -> pulls boom -2.4 deg down (drum-tight leech!)
  const maxBoomRiseDeg = 11.0 * (1 - v) - 2.4 * v;
  const riseRad = (maxBoomRiseDeg * Math.PI) / 180;
  const bUpNew = bUp * Math.cos(riseRad) + bAft * Math.sin(riseRad);
  const bAftNew = Math.max(0.2, bAft * Math.cos(riseRad) - bUp * Math.sin(riseRad));
  const restLen = Math.max(0.5, Math.hypot(bAftNew, bUpNew + hVang));

  return {
    corner: 'leechFoot',
    anchor,
    restLen,
    bilateral: false,
    compliance: 1.0e-6,
    visualBoomFrac: 0.34,
  };
}

/**
 * Helper: rotate a point around a centerline vertical pivot (pivotX, 0, z) by angleRad around +Z.
 */
function rotAroundZ(p: Vec3, pivotX: number, angleRad: number): Vec3 {
  return rotAroundAxisZ(p, pivotX, 0, angleRad);
}

export function appendTaperedSpar(
  positions: number[],
  normals: number[],
  indices: number[],
  p0: Vec3,
  p1: Vec3,
  r0: number,
  r1: number,
  sides = 8,
): void {
  const axis = v3Sub(p1, p0);
  const len = v3Len(axis);
  if (len < 1e-5) return;
  const dir = { x: axis.x / len, y: axis.y / len, z: axis.z / len };
  const ref = Math.abs(dir.z) < 0.9 ? vec3(0, 0, 1) : vec3(1, 0, 0);
  const u = v3Normalize(v3Cross(ref, dir));
  const v = v3Cross(dir, u);

  const baseIdx = positions.length / 3;
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * Math.PI * 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const nx = u.x * ca + v.x * sa;
    const ny = u.y * ca + v.y * sa;
    const nz = u.z * ca + v.z * sa;

    positions.push(p0.x + nx * r0, p0.y + ny * r0, p0.z + nz * r0);
    normals.push(nx, ny, nz);
    positions.push(p1.x + nx * r1, p1.y + ny * r1, p1.z + nz * r1);
    normals.push(nx, ny, nz);
  }
  for (let i = 0; i < sides; i++) {
    const iNext = (i + 1) % sides;
    const a0 = baseIdx + i * 2;
    const a1 = baseIdx + i * 2 + 1;
    const b0 = baseIdx + iNext * 2;
    const b1 = baseIdx + iNext * 2 + 1;
    indices.push(a0, b0, b1, a0, b1, a1);
  }
}

/**
 * Helper to define a square sail suspended from an upper braced yard, with lower corners (tack & clew)
 * sheeted down to the lower yardarms (for topsails/topgallants) or deck sheet blocks (for courses).
 */
function makeSquareSailSpec(
  id: string,
  name: string,
  mastX: number,
  xOffset: number,
  zFoot: number,
  zHead: number,
  halfWidthFoot: number,
  halfWidthHead: number,
  nu = 4,
  nv = 4,
): SailSpec {
  return {
    id,
    name,
    kind: 'square',
    nu,
    nv,
    camberRatio: 0.135,
    draftPos: 0.48,
    twistRad: 0.04,
    arealDensityKgM2: 0.65,
    evalCorners: (trim) => {
      // Positive yardBraceDeg braces the PORT (+Y) yardarm FORWARD (+X) and STARBOARD (-Y) yardarm AFT (-X)
      // (proper trim for wind coming from PORT, awaRad > 0!).
      // Keep vertex indexing strictly continuous across tacking (u=0 is ALWAYS Port yardarm, u=1 ALWAYS Starboard yardarm)
      // so dynamic cloth never swaps vertices when yardBraceDeg crosses 0; VLM flips wake side automatically on starboard tack!
      const braceRad = (trim.yardBraceDeg * Math.PI) / 180;
      const zFootReef = zHead - (zHead - zFoot) * (1 - 0.62 * trim.reefFrac);
      const xSail = mastX + xOffset;

      const lf = rotAroundZ(vec3(xSail, halfWidthFoot, zFootReef), mastX, -braceRad);
      const tf = rotAroundZ(vec3(xSail, -halfWidthFoot, zFootReef), mastX, -braceRad);
      const th = rotAroundZ(vec3(xSail, -halfWidthHead, zHead), mastX, -braceRad);
      const lh = rotAroundZ(vec3(xSail, halfWidthHead, zHead), mastX, -braceRad);
      return { luffFoot: lf, leechFoot: tf, leechHead: th, luffHead: lh };
    },
    evalRigging: (trim) => {
      const braceRad = (trim.yardBraceDeg * Math.PI) / 180;
      const zFootReef = zHead - (zHead - zFoot) * (1 - 0.62 * trim.reefFrac);
      const xSail = mastX + xOffset;

      // Sheet/tack blocks sit slightly outboard & below the lower corners (on lower yardarms or deck)
      const drop = 0.55;
      const out = 0.35;
      const portAnchor = rotAroundZ(
        vec3(xSail + 0.15, halfWidthFoot + out, zFootReef - drop),
        mastX,
        -braceRad,
      );
      const stbdAnchor = rotAroundZ(
        vec3(xSail + 0.15, -(halfWidthFoot + out), zFootReef - drop),
        mastX,
        -braceRad,
      );
      const ropeLen = Math.hypot(out, drop) + 0.25;
      return {
        cables: [
          { corner: 'luffFoot', anchor: portAnchor, restLen: ropeLen, bilateral: false, compliance: 2e-6 },
          { corner: 'leechFoot', anchor: stbdAnchor, restLen: ropeLen, bilateral: false, compliance: 2e-6 },
        ],
      };
    },
  };
}

/**
 * Helper to define a fore-and-aft triangular Bermudan sail (mainsail or jib) or 4-sided gaff sail,
 * including physical unilateral running rigging (mainsheet, gaff vang, dual jib sheets, boom/gaff spars).
 */
function makeForeAftSailSpec(opts: {
  id: string;
  name: string;
  kind: 'main' | 'jib' | 'gaff';
  nu: number;
  nv: number;
  camberRatio: number;
  draftPos: number;
  twistRad: number;
  tack: Vec3;
  head: Vec3;
  clewBase: Vec3;
  peakBase?: Vec3;
  pivotX: number;
  useJibSheet: boolean;
  arealDensityKgM2?: number;
  battenFracs?: number[];
  /** Hull-local deck traveler / fairlead anchor specs for physical cloth sheets */
  sheetAnchorX?: number;
  sheetAnchorY?: number; // Half-beam lateral fairlead offset for jib sheets (0 for centerline mainsheet traveler)
  sheetAnchorZ?: number;
}): SailSpec {
  return {
    id: opts.id,
    name: opts.name,
    kind: opts.kind,
    nu: opts.nu,
    nv: opts.nv,
    camberRatio: opts.camberRatio,
    draftPos: opts.draftPos,
    twistRad: opts.twistRad,
    arealDensityKgM2: opts.arealDensityKgM2 ?? 0.42,
    battenFracs: opts.battenFracs,
    evalCorners: (trim) => {
      const sheetDeg = opts.useJibSheet ? trim.jibSheetDeg : trim.mainSheetDeg;
      // dx = clew.x - tack.x < 0; rotating by theta = -sheetRad around luffAxis swings clew to PORT (+Y) when sheetDeg > 0!
      const theta = -(sheetDeg * Math.PI) / 180;
      const reefScale = 1 - 0.62 * trim.reefFrac;

      const headPos = v3Lerp(opts.tack, opts.head, reefScale);
      const clewReef = v3Lerp(opts.tack, opts.clewBase, 0.25 + 0.75 * reefScale);
      const luffAxis = v3Normalize(v3Sub(headPos, opts.tack));
      const vClew = v3Sub(clewReef, opts.tack);
      const phi = luffRotAngleForAzimuth(vClew, luffAxis, theta);
      const clewRot = rotAroundAxis3D(clewReef, opts.tack, luffAxis, phi);

      let peakRot: Vec3;
      if (opts.peakBase) {
        const peakReef = v3Lerp(opts.tack, opts.peakBase, reefScale);
        const thetaSign = Math.abs(theta) > 1e-6 ? Math.sign(theta) : (trim.camberSign >= 0 ? -1 : 1);
        const twistPhi = phi + thetaSign * opts.twistRad;
        peakRot = rotAroundAxis3D(peakReef, opts.tack, luffAxis, twistPhi);
      } else {
        const peakBase = v3Add(headPos, vec3((clewReef.x - opts.tack.x) * 0.06, 0, 0));
        peakRot = rotAroundAxis3D(peakBase, opts.tack, luffAxis, phi);
      }

      return {
        luffFoot: opts.tack,
        leechFoot: clewRot,
        leechHead: peakRot,
        luffHead: headPos,
      };
    },
    evalRigging: (trim) => {
      const sheetDeg = opts.useJibSheet ? trim.jibSheetDeg : trim.mainSheetDeg;
      const reefScale = 1 - 0.62 * trim.reefFrac;
      const headPos = v3Lerp(opts.tack, opts.head, reefScale);
      const clewReef = v3Lerp(opts.tack, opts.clewBase, 0.25 + 0.75 * reefScale);
      const luffAxis = v3Normalize(v3Sub(headPos, opts.tack));
      const vClew = v3Sub(clewReef, opts.tack);
      const theta = -(sheetDeg * Math.PI) / 180;
      const phi = luffRotAngleForAzimuth(vClew, luffAxis, theta);
      const targetClew = rotAroundAxis3D(clewReef, opts.tack, luffAxis, phi);

      const cables: Array<{
        corner: 'luffFoot' | 'leechFoot' | 'leechHead' | 'luffHead';
        anchor: Vec3;
        restLen: number;
        bilateral?: boolean;
        compliance?: number;
        visualBoomFrac?: number;
      }> = [];

      if (opts.kind === 'main' || opts.kind === 'gaff') {
        // Rigid boom spar length from gooseneck (tack) to clew!
        const boomLen = v3Len(v3Sub(clewReef, opts.tack));
        cables.push({
          corner: 'leechFoot',
          anchor: opts.tack,
          restLen: boomLen,
          bilateral: true,
          compliance: 2e-7,
        });

        // Topping lift from masthead to boom clew (prevents gravity from dropping boom onto deck,
        // with enough sailing slack on Bermudan mains so hard boom vang never fights the topping lift!)
        const topLiftAnchor = vec3(opts.head.x, 0, Math.max(opts.head.z, (opts.peakBase?.z ?? opts.head.z) + 1.5));
        const topLiftSlack = opts.kind === 'main' ? Math.max(0.32, boomLen * 0.065) : 0.08;
        const topLiftLen = v3Len(v3Sub(clewReef, topLiftAnchor)) + topLiftSlack;
        cables.push({
          corner: 'leechFoot',
          anchor: topLiftAnchor,
          restLen: topLiftLen,
          bilateral: false,
          compliance: 6e-7,
        });

        // Unilateral mainsheet from deck traveler to clew:
        // Symmetric centerline traveler lets the boom swing freely across during tacks/gybes
        // and catch taut at `|sheetDeg|` on whichever side the wind pushes!
        const travX = opts.sheetAnchorX ?? clewReef.x - 0.35;
        const travZ = opts.sheetAnchorZ ?? Math.max(0.6, opts.tack.z - 1.1);
        const travAnchor = vec3(travX, 0, travZ);
        const sheetRestLen = Math.max(0.4, v3Len(v3Sub(targetClew, travAnchor)));
        cables.push({
          corner: 'leechFoot',
          anchor: travAnchor,
          restLen: sheetRestLen,
          bilateral: false,
          compliance: 1.2e-6,
        });

        if (opts.kind === 'main') {
          // Physical Boom Vang / Kicker pulling the boom down from mast base to tighten mainsail leech & control twist!
          const vangFrac = trim.vangFrac ?? 0.75;
          cables.push(computeBoomVangCable(opts.tack, clewReef, luffAxis, travZ, vangFrac));
        }

        if (opts.kind === 'gaff' && opts.peakBase) {
          const peakReef = v3Lerp(opts.tack, opts.peakBase, reefScale);
          const gaffLen = v3Len(v3Sub(peakReef, headPos));
          // Rigid gaff spar from throat (luffHead) to peak (leechHead)
          cables.push({
            corner: 'leechHead',
            anchor: headPos,
            restLen: gaffLen,
            bilateral: true,
            compliance: 2e-7,
          });
          // Peak halyard from upper masthead to gaff peak (hoists & supports the gaff spar against gravity/vang!)
          const peakHalAnchor = vec3(opts.head.x, 0, peakReef.z + 3.2);
          const peakHalLen = v3Len(v3Sub(peakReef, peakHalAnchor)) + 0.08;
          cables.push({
            corner: 'leechHead',
            anchor: peakHalAnchor,
            restLen: peakHalLen,
            bilateral: false,
            compliance: 6e-7,
          });
          // Unilateral gaff vang / peak-sheet allowing authentic OPEN upper-leech twist
          // (strictly smooth & symmetric around 0° — zero sign-flip discontinuity!)
          const easeRad = Math.abs(phi);
          const gaffEaseRad = Math.min(Math.PI * 0.48, easeRad + opts.twistRad);
          const targetPeak = rotAroundAxis3D(peakReef, opts.tack, luffAxis, -gaffEaseRad);
          const vangAnchor = vec3(travX - 0.3, 0, travZ);
          const vangLen = Math.max(0.5, v3Len(v3Sub(targetPeak, vangAnchor)));
          cables.push({
            corner: 'leechHead',
            anchor: vangAnchor,
            restLen: vangLen,
            bilateral: false,
            compliance: 1.5e-6,
          });
        }
      } else {
        // Jib / Genoa / Staysail: dual port & starboard inboard deck fairlead sheets with fore-aft fairlead car!
        // Active leeward sheet has exact isometric length to targetClew along the forestay cone; lazy windward
        // sheet is cast off slack so the sail blows cleanly to leeward without ever snagging.
        const footLen = Math.max(0.5, v3Len(vClew));
        const car = Math.max(-1, Math.min(1, trim.jibCarFrac ?? 0));
        const carShift = car * Math.max(0.5, Math.min(1.25, footLen * 0.16));
        const baseLeadX = opts.sheetAnchorX ?? clewReef.x - 1.2;
        const leadX = Math.min(clewReef.x + 0.15, baseLeadX + carShift);
        const leadY = opts.sheetAnchorY ?? 0.95;
        const leadZ = opts.sheetAnchorZ ?? Math.max(0.8, opts.tack.z - 0.6);
        const portLead = vec3(leadX, leadY, leadZ);
        const stbdLead = vec3(leadX, -leadY, leadZ);

        const activeOnPort = Math.abs(sheetDeg) > 1e-4 ? sheetDeg > 0 : trim.camberSign >= 0;
        const activeLead = activeOnPort ? portLead : stbdLead;
        // Clamp rotation to at least the fairlead track angle around the slanted forestay so hauling tighter NEVER lengthens the sheet!
        const vPerp = v3Sub(vClew, v3Scale(luffAxis, v3Dot(vClew, luffAxis)));
        const rPerp = Math.max(0.5, v3Len(vPerp));
        const minLeadPhi = Math.asin(Math.min(0.92, leadY / rPerp));
        const effPhiMag = Math.max(Math.abs(phi), minLeadPhi);
        const effPhi = activeOnPort ? -effPhiMag : effPhiMag;
        const activeTargetClew = rotAroundAxis3D(clewReef, opts.tack, luffAxis, effPhi);
        // Forward fairlead car pulls clew more steeply down (tighter leech, less twist); aft car allows slight lift (open twist)
        const dzCar = -car * Math.min(0.26, footLen * 0.032);
        const tunedTargetClew = vec3(
          activeTargetClew.x,
          activeTargetClew.y,
          Math.max(leadZ + 0.32, activeTargetClew.z + dzCar),
        );
        const activeLen = Math.max(0.4, v3Len(v3Sub(tunedTargetClew, activeLead)));
        const lazyLen = activeLen + 3.2 * leadY + 3.0;

        cables.push(
          {
            corner: 'leechFoot',
            anchor: portLead,
            restLen: activeOnPort ? activeLen : lazyLen,
            bilateral: false,
            compliance: 1.2e-6,
          },
          {
            corner: 'leechFoot',
            anchor: stbdLead,
            restLen: activeOnPort ? lazyLen : activeLen,
            bilateral: false,
            compliance: 1.2e-6,
          },
        );
      }

      return { cables };
    },
  };
}

/**
 * Create the complete parametric sailplan + articulated spar builder + collision capsules for any vessel rig style.
 */
export function createSailPlanForRig(rigStyle: 'frigate' | 'cutter' | 'sloop' | 'none'): VesselSailPlan {
  if (rigStyle === 'frigate') {
    // 3-Masted Age-of-Sail 32-Gun Frigate (~1,180 m^2 working canvas, 12 sails, 168 VLM panels, 862 cloth verts)
    const masts = [
      { name: 'Fore', x: 10.6, h: 30.5, r: 0.36, yards: [11.0, 19.8, 26.8], yHalf: [8.8, 6.8, 4.6] },
      { name: 'Main', x: -0.4, h: 34.5, r: 0.42, yards: [12.2, 22.2, 30.2], yHalf: [10.4, 8.0, 5.4] },
      { name: 'Mizzen', x: -11.4, h: 26.5, r: 0.30, yards: [10.6, 18.2, 23.6], yHalf: [6.8, 5.2, 3.5] },
    ];

    const sails: SailSpec[] = [
      // Foremast: Course, Topsail, Topgallant
      makeSquareSailSpec('fore_course', 'Fore Course', 10.6, 0.58, 5.4, 11.0, 8.2, 8.5, 4, 4),
      makeSquareSailSpec('fore_top', 'Fore Topsail', 10.6, 0.52, 11.4, 19.7, 8.3, 6.4, 4, 4),
      makeSquareSailSpec('fore_tgal', 'Fore Topgallant', 10.6, 0.44, 20.1, 26.7, 6.2, 4.3, 3, 3),
      // Mainmast: Course, Topsail, Topgallant
      makeSquareSailSpec('main_course', 'Main Course', -0.4, 0.62, 5.6, 12.2, 9.8, 10.1, 4, 4),
      makeSquareSailSpec('main_top', 'Main Topsail', -0.4, 0.56, 12.6, 22.1, 9.8, 7.6, 4, 4),
      makeSquareSailSpec('main_tgal', 'Main Topgallant', -0.4, 0.46, 22.5, 30.1, 7.3, 5.1, 3, 3),
      // Mizzenmast: Crossjack/Course, Topsail, Topgallant
      makeSquareSailSpec('mizzen_course', 'Mizzen Course', -11.4, 0.48, 6.2, 10.6, 6.2, 6.5, 3, 3),
      makeSquareSailSpec('mizzen_top', 'Mizzen Topsail', -11.4, 0.45, 11.0, 18.1, 6.3, 4.9, 4, 4),
      makeSquareSailSpec('mizzen_tgal', 'Mizzen Topgallant', -11.4, 0.38, 18.5, 23.5, 4.7, 3.3, 3, 3),
      // Mizzen Spanker (gaff fore-and-aft sail behind Mizzenmast for weather helm & tacking)
      makeForeAftSailSpec({
        id: 'spanker',
        name: 'Mizzen Spanker',
        kind: 'gaff',
        nu: 4,
        nv: 5,
        camberRatio: 0.10,
        draftPos: 0.42,
        twistRad: 0.08,
        tack: vec3(-11.8, 0, 6.0),
        head: vec3(-11.8, 0, 12.6),
        clewBase: vec3(-21.2, 0, 6.5),
        peakBase: vec3(-19.4, 0, 16.5),
        pivotX: -11.6,
        useJibSheet: false,
        arealDensityKgM2: 0.58,
        sheetAnchorX: -18.2,
        sheetAnchorZ: 4.8,
      }),
      // Inner Forestaysail
      makeForeAftSailSpec({
        id: 'frigate_staysail',
        name: 'Forestaysail',
        kind: 'jib',
        nu: 3,
        nv: 4,
        camberRatio: 0.11,
        draftPos: 0.40,
        twistRad: 0.08,
        tack: vec3(20.8, 0, 6.3),
        head: vec3(10.9, 0, 20.5),
        clewBase: vec3(12.2, 0, 5.8),
        pivotX: 20.8,
        useJibSheet: true,
        arealDensityKgM2: 0.52,
        sheetAnchorX: 11.5,
        sheetAnchorY: 1.95,
        sheetAnchorZ: 4.2,
      }),
      // Outer Bowsprit Jib
      makeForeAftSailSpec({
        id: 'frigate_jib',
        name: 'Bowsprit Jib',
        kind: 'jib',
        nu: 4,
        nv: 5,
        camberRatio: 0.11,
        draftPos: 0.42,
        twistRad: 0.10,
        tack: vec3(27.2, 0, 8.3),
        head: vec3(10.9, 0, 26.8),
        clewBase: vec3(13.4, 0, 6.8),
        pivotX: 27.2,
        useJibSheet: true,
        arealDensityKgM2: 0.50,
        sheetAnchorX: 12.5,
        sheetAnchorY: 2.55,
        sheetAnchorZ: 4.3,
      }),
    ];

    const buildCapsules = (_trim: SailTrimState): RigCapsule[] => {
      const caps: RigCapsule[] = [];
      for (const m of masts) {
        // Keep mast collision radius strictly behind the sail xOffset so square sails wrap around
        // masts cleanly when taken aback without pinching against pinned head vertices.
        caps.push({ p0: vec3(m.x, 0, 3.0), p1: vec3(m.x, 0, m.h), radius: m.r + 0.04 });
      }
      caps.push({ p0: vec3(15.5, 0, 4.3), p1: vec3(27.8, 0, 8.5), radius: 0.30 });
      return caps;
    };

    return {
      rigStyle: 'frigate',
      sails,
      rigWindageArea: 52.0,
      rigWindageZ: 13.5,
      buildCapsules,
      buildSpars: (trim, livePositions, clothTopo) => {
        const positions: number[] = [];
        const normals: number[] = [];
        const indices: number[] = [];
        const braceRad = (trim.yardBraceDeg * Math.PI) / 180;
        const spankerTheta = -(trim.mainSheetDeg * Math.PI) / 180;

        for (const m of masts) {
          appendTaperedSpar(positions, normals, indices, vec3(m.x, 0, 2.5), vec3(m.x, 0, m.h), m.r, m.r * 0.36);
          for (let k = 0; k < m.yards.length; k++) {
            const z = m.yards[k];
            const yh = m.yHalf[k];
            const p0 = rotAroundZ(vec3(m.x + m.r * 1.15, -yh, z), m.x, -braceRad);
            const p1 = rotAroundZ(vec3(m.x + m.r * 1.15, yh, z), m.x, -braceRad);
            appendTaperedSpar(positions, normals, indices, p0, p1, 0.17, 0.17);
          }
        }
        // Bowsprit & jibboom
        appendTaperedSpar(positions, normals, indices, vec3(15.5, 0, 4.3), vec3(27.8, 0, 8.5), 0.34, 0.14);

        // Articulated Spanker boom & gaff (track live cloth corners when Cloth FSI is active!)
        let boomEnd = rotAroundZ(vec3(-21.5, 0, 6.5), -11.6, spankerTheta);
        let gaffEnd = rotAroundZ(vec3(-19.6, 0, 16.7), -11.6, spankerTheta);
        const reefScale = 1 - 0.62 * trim.reefFrac;
        const gaffThroat = vec3(-11.6, 0, 6.0 + (12.6 - 6.0) * reefScale);
        if (livePositions && clothTopo) {
          const spankerRange = clothTopo.sails.find((s) => s.kind === 'gaff');
          if (spankerRange) {
            const ci = spankerRange.vLeechFoot * 3;
            const pi = spankerRange.vLeechHead * 3;
            boomEnd = vec3(livePositions[ci], livePositions[ci + 1], livePositions[ci + 2]);
            gaffEnd = vec3(livePositions[pi], livePositions[pi + 1], livePositions[pi + 2]);
          }
        }
        appendTaperedSpar(positions, normals, indices, vec3(-11.6, 0, 6.0), boomEnd, 0.14, 0.10);
        appendTaperedSpar(positions, normals, indices, gaffThroat, gaffEnd, 0.12, 0.08);
        return {
          positions: new Float32Array(positions),
          normals: new Float32Array(normals),
          indices: new Uint32Array(indices),
        };
      },
    };
  }

  if (rigStyle === 'cutter') {
    // Traditional Full-Keel Gaff Cutter: Gaff Mainsail + Forestaysail + Bowsprit Jib (~90 m^2)
    const sails: SailSpec[] = [
      makeForeAftSailSpec({
        id: 'cutter_main',
        name: 'Gaff Mainsail',
        kind: 'gaff',
        nu: 5,
        nv: 7,
        camberRatio: 0.11,
        draftPos: 0.42,
        twistRad: 0.10,
        tack: vec3(0.42, 0, 2.15),
        head: vec3(0.35, 0, 7.6),
        clewBase: vec3(-5.15, 0, 2.25),
        peakBase: vec3(-4.35, 0, 10.9),
        pivotX: 0.5,
        useJibSheet: false,
        arealDensityKgM2: 0.46,
        battenFracs: [0.32, 0.64],
        sheetAnchorX: -4.9,
        sheetAnchorZ: 1.05,
      }),
      makeForeAftSailSpec({
        id: 'cutter_staysail',
        name: 'Forestaysail',
        kind: 'jib',
        nu: 4,
        nv: 5,
        camberRatio: 0.11,
        draftPos: 0.40,
        twistRad: 0.08,
        tack: vec3(5.3, 0, 1.5),
        head: vec3(0.45, 0, 9.4),
        clewBase: vec3(0.95, 0, 2.0),
        pivotX: 5.3,
        useJibSheet: true,
        arealDensityKgM2: 0.42,
        sheetAnchorX: 0.25,
        sheetAnchorY: 0.72,
        sheetAnchorZ: 1.15,
      }),
      makeForeAftSailSpec({
        id: 'cutter_jib',
        name: 'Bowsprit Jib',
        kind: 'jib',
        nu: 4,
        nv: 5,
        camberRatio: 0.10,
        draftPos: 0.40,
        twistRad: 0.10,
        tack: vec3(7.7, 0, 1.75),
        head: vec3(0.35, 0, 11.6),
        clewBase: vec3(2.3, 0, 2.2),
        pivotX: 7.7,
        useJibSheet: true,
        arealDensityKgM2: 0.38,
        sheetAnchorX: 1.2,
        sheetAnchorY: 0.95,
        sheetAnchorZ: 1.15,
      }),
    ];

    const buildCapsules = (): RigCapsule[] => [
      { p0: vec3(0.6, 0, 0.9), p1: vec3(0.3, 0, 12.6), radius: 0.18 },
      { p0: vec3(4.5, 0, 1.3), p1: vec3(7.9, 0, 1.7), radius: 0.12 },
    ];

    return {
      rigStyle: 'cutter',
      sails,
      rigWindageArea: 3.6,
      rigWindageZ: 5.2,
      buildCapsules,
      buildSpars: (trim, livePositions, clothTopo) => {
        const positions: number[] = [];
        const normals: number[] = [];
        const indices: number[] = [];
        const theta = -(trim.mainSheetDeg * Math.PI) / 180;
        appendTaperedSpar(positions, normals, indices, vec3(0.6, 0, 0.9), vec3(0.3, 0, 12.6), 0.13, 0.06);
        appendTaperedSpar(positions, normals, indices, vec3(4.5, 0, 1.3), vec3(7.9, 0, 1.7), 0.09, 0.05);

        let boomEnd = rotAroundZ(vec3(-5.25, 0, 2.25), 0.5, theta);
        let gaffEnd = rotAroundZ(vec3(-4.4, 0, 11.0), 0.4, theta);
        const reefScale = 1 - 0.62 * trim.reefFrac;
        const gaffThroat = vec3(0.4, 0, 2.15 + (7.6 - 2.15) * reefScale);
        if (livePositions && clothTopo) {
          const mainRange = clothTopo.sails.find((s) => s.kind === 'gaff');
          if (mainRange) {
            const ci = mainRange.vLeechFoot * 3;
            const pi = mainRange.vLeechHead * 3;
            boomEnd = vec3(livePositions[ci], livePositions[ci + 1], livePositions[ci + 2]);
            gaffEnd = vec3(livePositions[pi], livePositions[pi + 1], livePositions[pi + 2]);
          }
        }
        appendTaperedSpar(positions, normals, indices, vec3(0.5, 0, 2.15), boomEnd, 0.08, 0.06);
        appendTaperedSpar(positions, normals, indices, gaffThroat, gaffEnd, 0.07, 0.05);
        return {
          positions: new Float32Array(positions),
          normals: new Float32Array(normals),
          indices: new Uint32Array(indices),
        };
      },
    };
  }

  if (rigStyle === 'sloop') {
    // Modern Fin-Keel Bermudan Sloop: High-Aspect-Ratio Mainsail (4 full battens) + 115% Genoa Jib
    const sails: SailSpec[] = [
      makeForeAftSailSpec({
        id: 'sloop_main',
        name: 'Bermudan Mainsail',
        kind: 'main',
        nu: 6,
        nv: 10,
        camberRatio: 0.10,
        draftPos: 0.40,
        twistRad: 0.12,
        tack: vec3(0.42, 0, 2.2),
        head: vec3(0.25, 0, 17.4),
        clewBase: vec3(-4.35, 0, 2.15),
        pivotX: 0.5,
        useJibSheet: false,
        arealDensityKgM2: 0.36,
        battenFracs: [0.20, 0.40, 0.60, 0.80],
        sheetAnchorX: -4.2,
        sheetAnchorZ: 1.15,
      }),
      makeForeAftSailSpec({
        id: 'sloop_jib',
        name: '115% Genoa Jib',
        kind: 'jib',
        nu: 5,
        nv: 8,
        camberRatio: 0.11,
        draftPos: 0.38,
        twistRad: 0.11,
        tack: vec3(5.85, 0, 1.55),
        head: vec3(0.32, 0, 16.8),
        clewBase: vec3(-0.45, 0, 2.05),
        pivotX: 5.85,
        useJibSheet: true,
        arealDensityKgM2: 0.34,
        sheetAnchorX: -1.45,
        sheetAnchorY: 1.05,
        sheetAnchorZ: 1.2,
      }),
    ];

    const buildCapsules = (): RigCapsule[] => [
      { p0: vec3(0.55, 0, 1.0), p1: vec3(0.25, 0, 17.7), radius: 0.16 },
      { p0: vec3(0.45, -1.5, 7.5), p1: vec3(0.45, 1.5, 7.5), radius: 0.06 },
      { p0: vec3(0.38, -1.1, 12.5), p1: vec3(0.38, 1.1, 12.5), radius: 0.05 },
    ];

    return {
      rigStyle: 'sloop',
      sails,
      rigWindageArea: 3.2,
      rigWindageZ: 7.4,
      buildCapsules,
      buildSpars: (trim, livePositions, clothTopo) => {
        const positions: number[] = [];
        const normals: number[] = [];
        const indices: number[] = [];
        const theta = -(trim.mainSheetDeg * Math.PI) / 180;
        appendTaperedSpar(positions, normals, indices, vec3(0.55, 0, 1.0), vec3(0.25, 0, 17.7), 0.11, 0.055);

        let boomEnd = rotAroundZ(vec3(-4.45, 0, 2.15), 0.5, theta);
        if (livePositions && clothTopo) {
          const mainRange = clothTopo.sails.find((s) => s.kind === 'main');
          if (mainRange) {
            const ci = mainRange.vLeechFoot * 3;
            boomEnd = vec3(livePositions[ci], livePositions[ci + 1], livePositions[ci + 2]);
          }
        }
        appendTaperedSpar(positions, normals, indices, vec3(0.5, 0, 2.2), boomEnd, 0.075, 0.055);
        appendTaperedSpar(positions, normals, indices, vec3(0.45, -1.5, 7.5), vec3(0.45, 1.5, 7.5), 0.035, 0.035);
        appendTaperedSpar(positions, normals, indices, vec3(0.38, -1.1, 12.5), vec3(0.38, 1.1, 12.5), 0.03, 0.03);
        return {
          positions: new Float32Array(positions),
          normals: new Float32Array(normals),
          indices: new Uint32Array(indices),
        };
      },
    };
  }

  return {
    rigStyle: 'none',
    sails: [],
    rigWindageArea: 0.5,
    rigWindageZ: 0.5,
    buildCapsules: () => [],
    buildSpars: () => ({
      positions: new Float32Array(0),
      normals: new Float32Array(0),
      indices: new Uint32Array(0),
    }),
  };
}

/**
 * Evaluate the smooth designed 3D cambered point on a sail at normalized (u, vGrid) in [0..1],
 * supporting both straight 4-corner leeches and full-span bent leeches (`corners.leechClew` at `vGridClew`).
 * Used both for initial cloth placement and for extracting the intrinsic broadseamed CST rest metric!
 */
function evalDesignedCamberedPoint(
  sail: SailSpec,
  corners: { luffFoot: Vec3; leechFoot: Vec3; leechHead: Vec3; luffHead: Vec3; leechClew?: Vec3 },
  bellyDir: Vec3,
  u: number,
  vGrid: number,
  vLuff: number,
  vGridClew: number,
  vLuffClew: number,
): Vec3 {
  const pLuff = v3Lerp(corners.luffFoot, corners.luffHead, vLuff);
  let pLeech: Vec3;
  if (corners.leechClew && vGridClew > 1e-4 && vGridClew < 1 - 1e-4) {
    if (vGrid <= vGridClew) {
      pLeech = v3Lerp(corners.leechFoot, corners.leechClew, vGrid / vGridClew);
    } else {
      pLeech = v3Lerp(corners.leechClew, corners.leechHead, (vGrid - vGridClew) / (1 - vGridClew));
    }
  } else {
    pLeech = v3Lerp(corners.leechFoot, corners.leechHead, vGrid);
  }
  let localBelly = bellyDir;

  // Apply designed upper-span aerodynamic twist around the luff axis above the sheeted clew
  // for luff-pinned sails without an articulated peak spar.
  if (
    sail.twistRad > 1e-4 &&
    vLuff > vLuffClew + 1e-4 &&
    vLuffClew < 0.99 &&
    sail.attachment?.headboardEdge !== 'leech' &&
    (sail.kind === 'main' || sail.kind === 'jib' || sail.kind === 'lateen')
  ) {
    const luffVec = v3Sub(corners.luffHead, corners.luffFoot);
    const luffLen = v3Len(luffVec);
    if (luffLen > 1e-4) {
      const luffAxis = v3Scale(luffVec, 1 / luffLen);
      const chordVec = v3Sub(pLeech, pLuff);
      const twistSign = v3Dot(v3Cross(luffAxis, chordVec), bellyDir) >= 0 ? 1 : -1;
      const vAbove = (vLuff - vLuffClew) / Math.max(1e-4, 1 - vLuffClew);
      const twistAng = twistSign * sail.twistRad * Math.pow(vAbove, 1.5);
      pLeech = rotAroundAxis3D(pLeech, pLuff, luffAxis, twistAng);
      localBelly = v3Sub(rotAroundAxis3D(v3Add(pLuff, bellyDir), pLuff, luffAxis, twistAng), pLuff);
    }
  }

  const localChord = v3Len(v3Sub(pLeech, pLuff));
  const spanEnv = Math.sin(Math.PI * (0.12 + 0.76 * vLuff));

  const dp = sail.draftPos;
  let camberShape: number;
  if (u <= dp) {
    const t = u / dp;
    camberShape = 2 * t - t * t;
  } else {
    const t = (1 - u) / (1 - dp);
    camberShape = 2 * t - t * t;
  }
  const offset = localChord * sail.camberRatio * camberShape * spanEnv;
  const pBase = v3Lerp(pLuff, pLeech, u);
  return v3Add(pBase, v3Scale(localBelly, offset));
}

/**
 * Recompute smooth area-weighted vertex normals in-place for a BuiltSailMesh.
 */
export function recomputeSailMeshNormals(mesh: BuiltSailMesh): void {
  const { positions, indices, normals } = mesh;
  normals.fill(0);
  for (let t = 0; t < indices.length; t += 3) {
    const i0 = indices[t];
    const i1 = indices[t + 1];
    const i2 = indices[t + 2];
    const ax = positions[i0 * 3], ay = positions[i0 * 3 + 1], az = positions[i0 * 3 + 2];
    const bx = positions[i1 * 3], by = positions[i1 * 3 + 1], bz = positions[i1 * 3 + 2];
    const cx = positions[i2 * 3], cy = positions[i2 * 3 + 1], cz = positions[i2 * 3 + 2];
    const e1x = bx - ax, e1y = by - ay, e1z = bz - az;
    const e2x = cx - ax, e2y = cy - ay, e2z = cz - az;
    const nx = e1y * e2z - e1z * e2y;
    const ny = e1z * e2x - e1x * e2z;
    const nz = e1x * e2y - e1y * e2x;
    normals[i0 * 3] += nx; normals[i0 * 3 + 1] += ny; normals[i0 * 3 + 2] += nz;
    normals[i1 * 3] += nx; normals[i1 * 3 + 1] += ny; normals[i1 * 3 + 2] += nz;
    normals[i2 * 3] += nx; normals[i2 * 3 + 1] += ny; normals[i2 * 3 + 2] += nz;
  }
  for (let i = 0; i < normals.length; i += 3) {
    const l = Math.hypot(normals[i], normals[i + 1], normals[i + 2]);
    if (l > 1e-8) {
      normals[i] /= l;
      normals[i + 1] /= l;
      normals[i + 2] /= l;
    } else {
      normals[i] = 0;
      normals[i + 1] = 1;
      normals[i + 2] = 0;
    }
  }
}

interface ResolvedSailAttachment {
  pinnedEdges: Set<SailEdgeName>;
  pinnedCorners: Set<SailCornerName>;
  sparTracks: Array<{ edge: SailEdgeName; looseMaxSag: number }>;
  lraMode: 'fromHead' | 'fromLuff' | 'fromPinnedCorners';
  loadRouteMode: SailLoadRouteMode;
  cornerMassKg: Partial<Record<SailCornerName, number>>;
  riggedCornerMask: number;
  reversibleEdges: boolean;
  bellyMode: 'forward' | 'lateral';
  stretchCompliance: number;
  headboardEdge: 'head' | 'foot' | 'both' | 'leech' | 'none';
  clewVFrac?: number;
}

const CORNER_BIT: Record<SailCornerName, number> = {
  luffFoot: 1,
  leechFoot: 2,
  leechHead: 4,
  luffHead: 8,
  clew: 16,
};

function resolveSailAttachment(sail: SailSpec, footLen: number): ResolvedSailAttachment {
  const a = sail.attachment;
  const k = sail.kind;

  const defaultPinnedEdges: SailEdgeName[] =
    k === 'square' || k === 'junk'
      ? ['head']
      : k === 'spinnaker'
        ? []
        : ['luff'];

  const defaultPinnedCorners: SailCornerName[] =
    k === 'spinnaker'
      ? ['luffHead', 'luffFoot']
      : k === 'junk'
        ? ['luffFoot']
        : [];

  const defaultTracks: Array<{ edge: SailEdgeName; looseMaxSag: number }> = [];
  if (k === 'gaff') {
    defaultTracks.push({ edge: 'head', looseMaxSag: 0.0 });
  }
  if (k === 'main' || k === 'gaff') {
    defaultTracks.push({ edge: 'foot', looseMaxSag: Math.max(0.14, footLen * 0.065) });
  } else if (k === 'junk') {
    defaultTracks.push({ edge: 'foot', looseMaxSag: Math.max(0.06, footLen * 0.03) });
  }

  const defaultLra: 'fromHead' | 'fromLuff' | 'fromPinnedCorners' =
    k === 'square' || k === 'junk'
      ? 'fromHead'
      : k === 'spinnaker'
        ? 'fromPinnedCorners'
        : 'fromLuff';

  const defaultLoadRoute: SailLoadRouteMode =
    k === 'square'
      ? 'none'
      : k === 'gaff' || k === 'sprit'
        ? 'clewAndPeak'
        : 'clew';

  const defaultRigged: SailCornerName[] =
    k === 'square'
      ? []
      : k === 'gaff' || k === 'sprit'
        ? ['leechFoot', 'leechHead']
        : ['leechFoot'];

  const riggedList = a?.riggedCorners ?? defaultRigged;
  let riggedCornerMask = 0;
  for (const rc of riggedList) riggedCornerMask |= CORNER_BIT[rc];

  return {
    pinnedEdges: new Set<SailEdgeName>(a?.pinnedEdges ?? defaultPinnedEdges),
    pinnedCorners: new Set<SailCornerName>(a?.pinnedCorners ?? defaultPinnedCorners),
    sparTracks: a?.sparTracks ?? defaultTracks,
    lraMode: a?.lraMode ?? defaultLra,
    loadRouteMode: a?.loadRouteMode ?? defaultLoadRoute,
    cornerMassKg: a?.cornerMassKg ?? {},
    riggedCornerMask,
    reversibleEdges: a?.reversibleEdges ?? (k === 'square'),
    bellyMode: a?.bellyMode ?? (k === 'square' ? 'forward' : 'lateral'),
    stretchCompliance: a?.stretchCompliance ?? (k === 'square' ? 6.5e-6 : 4.2e-6),
    headboardEdge: a?.headboardEdge ?? (k === 'main' || k === 'jib' ? 'head' : 'none'),
    clewVFrac: a?.clewVFrac,
  };
}

/**
 * Evaluate the complete 3D cambered & twisted sail mesh + VLM quad lattice + optional 2:1 nested
 * XPBD cloth topology (with intrinsic broadseamed CST rest triangles, boltropes, battens, running rigging,
 * and mast/yard collision capsules).
 *
 * `clothSubdiv = 1` produces the classic VLM-resolution mesh (used by rigid/analytical tests);
 * `clothSubdiv = 2` produces a 2:1 nested fine cloth mesh coupled to the exact same coarse VLM panel lattice!
 */
export function buildSailMesh(
  plan: VesselSailPlan,
  trim: SailTrimState,
  clothSubdiv = 1,
): BuiltSailMesh {
  const sub = Math.max(1, Math.min(2, Math.round(clothSubdiv)));
  const posArr: number[] = [];
  const uvArr: number[] = [];
  const idxArr: number[] = [];
  const triToPanelArr: number[] = [];
  const panels: SailQuadPanel[] = [];
  let totalArea = 0;

  // Cloth topology accumulators
  const sailRanges: SailClothSailRange[] = [];
  const resolvedAttachments: ResolvedSailAttachment[] = [];
  const isPinnedArr: number[] = [];
  const vertSailArr: number[] = [];
  const vertUArr: number[] = [];
  const vertVArr: number[] = [];
  const rawCstBuckets: SailClothCstTri[][] = Array.from({ length: 8 }, () => []);
  const rawDistBuckets: SailClothDistConstraint[][] = Array.from({ length: 6 }, () => []);
  const cables: SailClothCable[] = [];
  const sparTracks: SailClothSpanTrack[] = [];

  for (let sIdx = 0; sIdx < plan.sails.length; sIdx++) {
    const sail = plan.sails[sIdx];
    if (isSailDoused(sail, trim)) {
      // Sail is completely doused (taken down): emit zero cloth verts, VLM panels, constraints, or cables,
      // while keeping sailRanges & resolvedAttachments aligned 1-to-1 with plan.sails[sIdx].
      const att = resolveSailAttachment(sail, 1.0);
      resolvedAttachments.push(att);
      sailRanges.push({
        sailIndex: sIdx,
        kind: sail.kind,
        vertStart: posArr.length / 3,
        vertCount: 0,
        cNu: 0,
        cNv: 0,
        vLuffFoot: -1,
        vLeechFoot: -1,
        vLeechHead: -1,
        vLuffHead: -1,
        vClew: -1,
        charLength: 0,
        arealDensity: sail.arealDensityKgM2 ?? 0.45,
        loadRouteMode: att.loadRouteMode,
        riggedCornerMask: att.riggedCornerMask,
      });
      continue;
    }
    const corners = sail.evalCorners(trim);
    const { luffFoot, leechFoot, leechHead, luffHead, leechClew } = corners;
    const { nu, nv } = sail;
    const cNu = nu * sub;
    const cNv = nv * sub;

    const rawClewV = sail.attachment?.clewVFrac;
    const ivClew =
      rawClewV === undefined
        ? 0
        : rawClewV >= 0.90
          ? nv
          : Math.max(0, Math.min(nv, Math.round(rawClewV * nv)));
    const cIvClew = ivClew * sub;
    const vGridClew = ivClew / nv;
    const vLuffClew =
      ivClew > 0 && ivClew < nv && rawClewV !== undefined
        ? Math.max(0.12, Math.min(0.88, rawClewV))
        : vGridClew;

    const clewRef = leechClew ?? (ivClew === nv ? leechHead : leechFoot);
    const footVec = v3Sub(clewRef, luffFoot);
    const footLen = v3Len(footVec);
    const att = resolveSailAttachment(sail, footLen);
    resolvedAttachments.push(att);

    const luffVec = v3Sub(luffHead, luffFoot);
    const baseNormal = v3Normalize(v3Cross(footVec, luffVec));
    let bellySign = 1;
    if (att.bellyMode === 'forward') {
      bellySign = baseNormal.x >= 0 ? 1 : -1;
    } else {
      const targetY = trim.camberSign >= 0 ? 1 : -1;
      bellySign = baseNormal.y * targetY >= 0 ? 1 : -1;
    }
    const bellyDir = v3Scale(baseNormal, bellySign);

    const vertBase = posArr.length / 3;
    const stride = cNu + 1;

    // 1. Build fine-grid vertices (cNu+1) x (cNv+1) with data-driven edge & corner pinning
    for (let iv = 0; iv <= cNv; iv++) {
      const vGrid = iv / cNv;
      let vLuff = vGrid;
      if (ivClew > 0 && ivClew < nv) {
        if (vGrid <= vGridClew) {
          vLuff = (vGrid / vGridClew) * vLuffClew;
        } else {
          vLuff = vLuffClew + ((vGrid - vGridClew) / (1 - vGridClew)) * (1 - vLuffClew);
        }
      }
      for (let iu = 0; iu <= cNu; iu++) {
        const u = iu / cNu;
        const p = evalDesignedCamberedPoint(sail, corners, bellyDir, u, vGrid, vLuff, vGridClew, vLuffClew);
        posArr.push(p.x, p.y, p.z);
        uvArr.push(u, vLuff);
        vertSailArr.push(sIdx);
        vertUArr.push(u);
        vertVArr.push(vLuff);

        let pinned = 0;
        if (
          (iu === 0 && att.pinnedEdges.has('luff')) ||
          (iu === cNu && att.pinnedEdges.has('leech')) ||
          (iv === cNv && att.pinnedEdges.has('head')) ||
          (iv === 0 && att.pinnedEdges.has('foot'))
        ) {
          pinned = 1;
        }
        if (
          (iu === 0 && iv === 0 && att.pinnedCorners.has('luffFoot')) ||
          (iu === cNu && iv === 0 && att.pinnedCorners.has('leechFoot')) ||
          (iu === cNu && iv === cNv && att.pinnedCorners.has('leechHead')) ||
          (iu === 0 && iv === cNv && att.pinnedCorners.has('luffHead')) ||
          (iu === cNu && iv === cIvClew && att.pinnedCorners.has('clew'))
        ) {
          pinned = 1;
        }
        isPinnedArr.push(pinned);
      }
    }

    const vAt = (iu: number, iv: number) => vertBase + iv * stride + iu;
    const pAt = (idx: number): Vec3 => vec3(posArr[idx * 3], posArr[idx * 3 + 1], posArr[idx * 3 + 2]);

    // 2. Build coarse VLM quad panels (nu x nv) with exact references to 4 corner & 5 interior fine cloth vertices
    const panelBase = panels.length;
    for (let iv = 0; iv < nv; iv++) {
      for (let iu = 0; iu < nu; iu++) {
        const u0 = iu * sub;
        const u1 = (iu + 1) * sub;
        const v0 = iv * sub;
        const v1 = (iv + 1) * sub;

        const v00 = vAt(u0, v0);
        const v10 = vAt(u1, v0);
        const v11 = vAt(u1, v1);
        const v01 = vAt(u0, v1);

        const vMidFoot = sub === 2 ? vAt(u0 + 1, v0) : -1;
        const vMidLeech = sub === 2 ? vAt(u1, v0 + 1) : -1;
        const vMidHead = sub === 2 ? vAt(u0 + 1, v1) : -1;
        const vMidLuff = sub === 2 ? vAt(u0, v0 + 1) : -1;
        const vCenter = sub === 2 ? vAt(u0 + 1, v0 + 1) : -1;

        const upstreamPanel = iu > 0 ? panelBase + iv * nu + (iu - 1) : -1;
        panels.push({
          sailIndex: sIdx,
          iu,
          iv,
          nu,
          nv,
          v00,
          v10,
          v11,
          v01,
          vMidFoot,
          vMidLeech,
          vMidHead,
          vMidLuff,
          vCenter,
          upstreamPanel,
          isTrailingEdge: iu === nu - 1,
          isSquare: att.reversibleEdges,
        });
      }
    }

    // 3. Build fine render triangles + 8-color intrinsic broadseamed CST membrane constraints
    let sailArea = 0;
    const stretchComp = att.stretchCompliance;
    const shearComp = stretchComp * 6.0; // Bias weave is ~6x more compliant in shear -> authentic diagonal wrinkling!

    const addCstTri = (i0: number, i1: number, i2: number, color: number): void => {
      const a = pAt(i0);
      const b = pAt(i1);
      const c = pAt(i2);
      const e1 = v3Sub(b, a);
      const e2 = v3Sub(c, a);
      const cr = v3Cross(e1, e2);
      const area2 = v3Len(cr);
      if (area2 < 1e-7) return;
      const area = 0.5 * area2;
      sailArea += area;

      // Local orthonormal material basis in triangle's designed 3D cambered tangent plane:
      // Align material axis-1 along chord/warp (u) and axis-2 orthogonal in tangent plane (weft v)
      const nTri = v3Scale(cr, 1 / area2);
      const uDir = v3Normalize(e1);
      const vDir = v3Cross(nTri, uDir);

      // 2x2 rest edge matrix Dm = [x10.u  x20.u; x10.v  x20.v]
      const m00 = v3Dot(e1, uDir);
      const m10 = v3Dot(e1, vDir);
      const m01 = v3Dot(e2, uDir);
      const m11 = v3Dot(e2, vDir);
      const det = m00 * m11 - m01 * m10;
      if (Math.abs(det) < 1e-8) return;
      const invDet = 1 / det;

      rawCstBuckets[color].push({
        i0,
        i1,
        i2,
        invDm00: m11 * invDet,
        invDm01: -m01 * invDet,
        invDm10: -m10 * invDet,
        invDm11: m00 * invDet,
        restArea: area,
        stretchCompliance: stretchComp,
        shearCompliance: shearComp,
        color,
      });
    };

    for (let iv = 0; iv < cNv; iv++) {
      for (let iu = 0; iu < cNu; iu++) {
        const q00 = vAt(iu, iv);
        const q10 = vAt(iu + 1, iv);
        const q11 = vAt(iu + 1, iv + 1);
        const q01 = vAt(iu, iv + 1);

        const parentP = panelBase + Math.floor(iv / sub) * nu + Math.floor(iu / sub);
        idxArr.push(q00, q10, q11, q00, q11, q01);
        triToPanelArr.push(parentP, parentP);

        // 8-color vertex-disjoint coloring on a 2x2 quad tiling:
        // blockColor in [0..3] ensures no two quads of the same color share ANY vertex;
        // tri 0 uses blockColor*2, tri 1 uses blockColor*2 + 1!
        const blockColor = ((iu & 1) | ((iv & 1) << 1));
        addCstTri(q00, q10, q11, blockColor * 2);
        addCstTri(q00, q11, q01, blockColor * 2 + 1);
      }
    }
    totalArea += sailArea;

    // 4. Build 4-color boltrope edge constraints + 2-hop bending & batten constraints
    const battenRows = new Set<number>();
    if (sail.battenFracs) {
      for (const bf of sail.battenFracs) {
        const row = Math.max(1, Math.min(cNv - 1, Math.round(bf * cNv)));
        battenRows.add(row);
      }
    }

    const addDist = (i0: number, i1: number, compliance: number, unilateral: number, color: number): void => {
      // Skip if both endpoints are pinned
      if (isPinnedArr[i0] && isPinnedArr[i1]) return;
      const len = v3Len(v3Sub(pAt(i1), pAt(i0)));
      if (len < 1e-4) return;
      rawDistBuckets[color].push({ i0, i1, restLen: len, compliance, unilateral, color });
    };

    // 4a. Perimeter boltropes (stiff tension-only wire/hemp edges along luff, leech, foot, head;
    //     narrow tip edges of triangular/inverted-triangular sails behave as stiff bilateral boards)
    const boltropeComp = 1.2e-6;
    const leechComp = 7.5e-7;
    const headBoardTop = att.headboardEdge === 'head' || att.headboardEdge === 'both';
    const tackBoardBot = att.headboardEdge === 'foot' || att.headboardEdge === 'both';
    const clewBoardLeech = att.headboardEdge === 'leech';
    for (let iu = 0; iu < cNu; iu++) {
      // Foot boltrope / tack-board (iv = 0) & Head boltrope / headboard (iv = cNv)
      addDist(vAt(iu, 0), vAt(iu + 1, 0), boltropeComp, tackBoardBot ? 0 : 1, iu & 1);
      addDist(vAt(iu, cNv), vAt(iu + 1, cNv), boltropeComp, headBoardTop ? 0 : 1, iu & 1);
    }
    for (let iv = 0; iv < cNv; iv++) {
      // Luff boltrope (iu = 0) & taut Leech boltrope (iu = cNu)
      addDist(vAt(0, iv), vAt(0, iv + 1), boltropeComp, 1, 2 + (iv & 1));
      addDist(vAt(cNu, iv), vAt(cNu, iv + 1), leechComp, clewBoardLeech ? 0 : 1, 2 + (iv & 1));
    }

    // 4b. 2-hop bending & batten constraints (stride-2 edges partitioned cleanly into 4 disjoint colors!)
    for (let iv = 0; iv <= cNv; iv++) {
      const isBatten = battenRows.has(iv);
      const isHeadboard = (headBoardTop && iv === cNv) || (tackBoardBot && iv === 0);
      // Stiff fiberglass/wood battens & composite headboards/tack-boards keep airfoil arch; regular canvas wrinkles softly
      const bendComp = isHeadboard ? 2.0e-5 : isBatten ? 3.0e-5 : 1.6e-3;
      const uni = isBatten || isHeadboard ? 0 : 1;
      for (let iu = 0; iu + 2 <= cNu; iu++) {
        addDist(vAt(iu, iv), vAt(iu + 2, iv), bendComp, uni, (iu >> 1) & 1);
      }
    }
    // Vertical 2-hop (iv <-> iv+2): soft spanwise crease smoothing (skip sharp mid-leech clew kink at cIvClew)
    for (let iu = 0; iu <= cNu; iu++) {
      const isClewPlate = clewBoardLeech && iu === cNu;
      const vBendComp = isClewPlate ? 2.0e-5 : 2.2e-3;
      const vUni = isClewPlate ? 0 : 1;
      for (let iv = 0; iv + 2 <= cNv; iv++) {
        if (iu === cNu && ivClew > 0 && ivClew < nv && iv + 1 === cIvClew) continue;
        addDist(vAt(iu, iv), vAt(iu, iv + 2), vBendComp, vUni, 2 + ((iv >> 1) & 1));
      }
    }

    // 4c. Long-Range Attachment (LRA) unilateral tethers from pinned rig edges/corners (colors 4 & 5, 100% race-free!):
    //     Eliminates XPBD multi-vertex chain sag while staying strictly unilateral (zero resistance when luffing/tacking!).
    const lraComp = 2.0e-6;
    if (att.lraMode === 'fromHead') {
      // Color 4: vertical tether from pinned upper yard (iu, cNv) directly down to every free cloth node (iu, iv)
      for (let iv = 0; iv < cNv; iv++) {
        for (let iu = 0; iu <= cNu; iu++) {
          const iPin = vAt(iu, cNv);
          const iFree = vAt(iu, iv);
          if (!isPinnedArr[iPin] || isPinnedArr[iFree]) continue;
          const dLen = v3Len(v3Sub(pAt(iFree), pAt(iPin))) * 1.008;
          if (dLen > 1e-4) {
            rawDistBuckets[4].push({ i0: iPin, i1: iFree, restLen: dLen, compliance: lraComp, unilateral: 1, color: 4 });
          }
        }
      }
      // Color 5: diagonal tether from pinned port/stbd yardarms to opposite lower corners to prevent lateral collapse
      const iP0 = vAt(0, cNv), iF0 = vAt(cNu, 0);
      if (isPinnedArr[iP0] && !isPinnedArr[iF0]) {
        const dDiagA = v3Len(v3Sub(pAt(iF0), pAt(iP0))) * 1.015;
        if (dDiagA > 1e-4) {
          rawDistBuckets[5].push({ i0: iP0, i1: iF0, restLen: dDiagA, compliance: lraComp, unilateral: 1, color: 5 });
        }
      }
      const iP1 = vAt(cNu, cNv), iF1 = vAt(0, 0);
      if (isPinnedArr[iP1] && !isPinnedArr[iF1]) {
        const dDiagB = v3Len(v3Sub(pAt(iF1), pAt(iP1))) * 1.015;
        if (dDiagB > 1e-4) {
          rawDistBuckets[5].push({ i0: iP1, i1: iF1, restLen: dDiagB, compliance: lraComp, unilateral: 1, color: 5 });
        }
      }
    } else if (att.lraMode === 'fromPinnedCorners') {
      // Free-flying corner-pinned sails (spinnakers / gennakers):
      // Color 4: unilateral tether from pinned head (0, cNv) to every free node (each free node appears once!)
      // Color 5: unilateral tether from pinned tack (0, 0) to every free node (each free node appears once!)
      const iHead = vAt(0, cNv);
      const iTack = vAt(0, 0);
      for (let iv = 0; iv <= cNv; iv++) {
        for (let iu = 0; iu <= cNu; iu++) {
          const iFree = vAt(iu, iv);
          if (isPinnedArr[iFree]) continue;
          if (isPinnedArr[iHead]) {
            const dH = v3Len(v3Sub(pAt(iFree), pAt(iHead))) * 1.03;
            if (dH > 1e-4) {
              rawDistBuckets[4].push({ i0: iHead, i1: iFree, restLen: dH, compliance: lraComp, unilateral: 1, color: 4 });
            }
          }
          if (isPinnedArr[iTack]) {
            const dT = v3Len(v3Sub(pAt(iFree), pAt(iTack))) * 1.03;
            if (dT > 1e-4) {
              rawDistBuckets[5].push({ i0: iTack, i1: iFree, restLen: dT, compliance: lraComp, unilateral: 1, color: 5 });
            }
          }
        }
      }
    } else {
      // Fore-and-aft (Bermudan main, Gaff, Jib, Lateen, Spritsail):
      // Color 4: chordwise LRA tether from pinned mast/forestay/yard luff (0, iv) to every free node (iu, iv)
      for (let iv = 0; iv <= cNv; iv++) {
        const iPin = vAt(0, iv);
        if (!isPinnedArr[iPin]) continue;
        for (let iu = 1; iu <= cNu; iu++) {
          const iFree = vAt(iu, iv);
          if (isPinnedArr[iFree]) continue;
          const dLen = v3Len(v3Sub(pAt(iFree), pAt(iPin))) * 1.012;
          if (dLen > 1e-4) {
            rawDistBuckets[4].push({ i0: iPin, i1: iFree, restLen: dLen, compliance: lraComp, unilateral: 1, color: 4 });
          }
        }
      }
      // Color 5: race-free leech LRA tethers from pinned luffHead / luffFoot to disjoint free leech vertices
      const iHead = vAt(0, cNv);
      const iTack = vAt(0, 0);
      if (ivClew === 0) {
        if (isPinnedArr[iHead]) {
          for (let iv = 0; iv < cNv; iv++) {
            const iLeech = vAt(cNu, iv);
            if (isPinnedArr[iLeech]) continue;
            const dLen = v3Len(v3Sub(pAt(iLeech), pAt(iHead))) * 1.002;
            if (dLen > 1e-4) {
              rawDistBuckets[5].push({ i0: iHead, i1: iLeech, restLen: dLen, compliance: lraComp, unilateral: 1, color: 5 });
            }
          }
        }
      } else if (ivClew === nv) {
        // Pure inverted triangle: tether entire ascending Tack -> Clew leech directly to pinned luffFoot
        if (isPinnedArr[iTack]) {
          for (let iv = 1; iv <= cNv; iv++) {
            const iLeech = vAt(cNu, iv);
            if (isPinnedArr[iLeech]) continue;
            const dLen = v3Len(v3Sub(pAt(iLeech), pAt(iTack))) * 1.002;
            if (dLen > 1e-4) {
              rawDistBuckets[5].push({ i0: iTack, i1: iLeech, restLen: dLen, compliance: lraComp, unilateral: 1, color: 5 });
            }
          }
        }
      } else {
        // Bent full-span high-clew triangle: strictly disjoint subsets so each free vertex appears at most once!
        // Lower aft edge (iv = 1 .. cIvClew - 1) -> pinned luffFoot; upper aft edge + clew (iv = cIvClew .. cNv - 1) -> pinned luffHead.
        if (isPinnedArr[iTack]) {
          for (let iv = 1; iv < cIvClew; iv++) {
            const iLeech = vAt(cNu, iv);
            if (isPinnedArr[iLeech]) continue;
            const dLen = v3Len(v3Sub(pAt(iLeech), pAt(iTack))) * 1.004;
            if (dLen > 1e-4) {
              rawDistBuckets[5].push({ i0: iTack, i1: iLeech, restLen: dLen, compliance: lraComp, unilateral: 1, color: 5 });
            }
          }
        }
        if (isPinnedArr[iHead]) {
          for (let iv = cIvClew; iv < cNv; iv++) {
            const iLeech = vAt(cNu, iv);
            if (isPinnedArr[iLeech]) continue;
            const dLen = v3Len(v3Sub(pAt(iLeech), pAt(iHead))) * 1.004;
            if (dLen > 1e-4) {
              rawDistBuckets[5].push({ i0: iHead, i1: iLeech, restLen: dLen, compliance: lraComp, unilateral: 1, color: 5 });
            }
          }
        }
      }
    }

    // 5. Running-rigging cables for free sail corners (sheets, tacks, clewlines, boom/gaff/sprit spars)
    const vClew = vAt(cNu, cIvClew);
    const cornerMap: Record<SailCornerName, number> = {
      luffFoot: vAt(0, 0),
      leechFoot: vAt(cNu, 0),
      leechHead: vAt(cNu, cNv),
      luffHead: vAt(0, cNv),
      clew: vClew,
    };

    if (sail.evalRigging) {
      const rig = sail.evalRigging(trim);
      for (const c of rig.cables) {
        cables.push({
          vertIdx: cornerMap[c.corner],
          sailIndex: sIdx,
          corner: c.corner,
          anchor: { ...c.anchor },
          restLen: c.restLen,
          bilateral: !!c.bilateral,
          compliance: c.compliance ?? 2e-6,
          visualBoomFrac: c.visualBoomFrac,
        });
      }
    }

    // 6. Data-driven intermediate spar tracks on any specified edge (gaff head, loose-footed boom, junk boom, etc.)
    for (const tr of att.sparTracks) {
      const edgeVerts: number[] = [];
      let startVert = cornerMap.luffFoot;
      let endVert = cornerMap.leechFoot;
      if (tr.edge === 'head') {
        startVert = cornerMap.luffHead;
        endVert = cornerMap.leechHead;
        for (let iu = 1; iu < cNu; iu++) edgeVerts.push(vAt(iu, cNv));
      } else if (tr.edge === 'foot') {
        startVert = cornerMap.luffFoot;
        endVert = cornerMap.leechFoot;
        for (let iu = 1; iu < cNu; iu++) edgeVerts.push(vAt(iu, 0));
      } else if (tr.edge === 'luff') {
        startVert = cornerMap.luffFoot;
        endVert = cornerMap.luffHead;
        for (let iv = 1; iv < cNv; iv++) edgeVerts.push(vAt(0, iv));
      } else if (tr.edge === 'leech') {
        startVert = cornerMap.leechFoot;
        endVert = cornerMap.leechHead;
        for (let iv = 1; iv < cNv; iv++) edgeVerts.push(vAt(cNu, iv));
      }
      if (edgeVerts.length > 0) {
        sparTracks.push({
          sailIndex: sIdx,
          vertIndices: edgeVerts,
          startVert,
          endVert,
          looseMaxSag: tr.looseMaxSag,
        });
      }
    }

    sailRanges.push({
      sailIndex: sIdx,
      kind: sail.kind,
      vertStart: vertBase,
      vertCount: (cNu + 1) * (cNv + 1),
      cNu,
      cNv,
      vLuffFoot: cornerMap.luffFoot,
      vLeechFoot: cornerMap.leechFoot,
      vLeechHead: cornerMap.leechHead,
      vLuffHead: cornerMap.luffHead,
      vClew,
      charLength: Math.sqrt(Math.max(0.5, sailArea)),
      arealDensity: sail.arealDensityKgM2 ?? 0.45,
      loadRouteMode: att.loadRouteMode,
      riggedCornerMask: att.riggedCornerMask,
    });
  }

  const positions = new Float32Array(posArr);
  const indices = new Uint32Array(idxArr);
  const normals = new Float32Array(positions.length);
  const vertCount = positions.length / 3;

  // Flatten colored constraint arrays with exact offsets for parallel WGSL dispatch
  const cstTris: SailClothCstTri[] = [];
  const cstColorOffsets: number[] = [0];
  for (let c = 0; c < 8; c++) {
    for (const tri of rawCstBuckets[c]) cstTris.push(tri);
    cstColorOffsets.push(cstTris.length);
  }
  const distConstraints: SailClothDistConstraint[] = [];
  const distColorOffsets: number[] = [0];
  for (let c = 0; c < 6; c++) {
    for (const dc of rawDistBuckets[c]) distConstraints.push(dc);
    distColorOffsets.push(distConstraints.length);
  }

  // Compute lumped per-vertex surface area, cloth mass, and analytical air added mass
  const vertArea = new Float32Array(vertCount);
  for (const tri of cstTris) {
    const a3 = tri.restArea / 3;
    vertArea[tri.i0] += a3;
    vertArea[tri.i1] += a3;
    vertArea[tri.i2] += a3;
  }

  const invMass = new Float32Array(vertCount);
  const addedMass = new Float32Array(vertCount);
  const isPinned = new Uint8Array(isPinnedArr);
  const vertSailIdx = new Uint16Array(vertSailArr);
  const AIR_RHO = 1.225;

  for (let i = 0; i < vertCount; i++) {
    const sIdx = vertSailIdx[i];
    const sr = sailRanges[sIdx];
    const att = resolvedAttachments[sIdx];
    const area = Math.max(0.02, vertArea[i]);
    let clothMass = Math.max(0.05, area * sr.arealDensity);
    // Include realistic hardware / spar-end inertia at rigged clew/peak corners
    // (boom end + sheet block, gaff/sprit peak, jib/lateen/spinnaker clew shackle, square clew blocks)
    if (!isPinned[i]) {
      const isLarge = sr.charLength > 6.5;
      let extraMass = 0;
      if (i === sr.vLuffFoot) {
        extraMass = att.cornerMassKg.luffFoot ?? (sr.kind === 'square' ? 2.8 : 0);
      } else if (i === sr.vClew && sr.vClew !== sr.vLeechFoot) {
        extraMass = att.cornerMassKg.clew ?? (isLarge ? 2.5 : 0.7);
      } else if (i === sr.vLeechFoot) {
        extraMass =
          att.cornerMassKg.leechFoot ??
          (sr.vClew !== sr.vLeechFoot
            ? 0
            : sr.kind === 'main' || sr.kind === 'gaff' || sr.kind === 'junk'
              ? isLarge ? 12.0 : 2.2
              : sr.kind === 'square'
                ? 2.8
                : isLarge ? 2.5 : 0.7);
      } else if (i === sr.vLeechHead) {
        extraMass =
          att.cornerMassKg.leechHead ??
          (sr.kind === 'gaff' || sr.kind === 'sprit' ? (isLarge ? 8.0 : 1.4) : 0);
      } else if (i === sr.vLuffHead) {
        extraMass = att.cornerMassKg.luffHead ?? 0;
      }
      clothMass += extraMass;
    }
    invMass[i] = isPinned[i] ? 0.0 : 1.0 / clothMass;
    // Thin-membrane analytical normal air added mass: strong stabilization on thin interior cloth
    // (rock-solid in 35 kt gales) with light added mass on rigged clew/peak hardware for crisp boom swing!
    const isRigCorner =
      (i === sr.vLuffFoot && (sr.riggedCornerMask & 1) !== 0) ||
      (i === sr.vLeechFoot && (sr.riggedCornerMask & 2) !== 0) ||
      (i === sr.vLeechHead && (sr.riggedCornerMask & 4) !== 0) ||
      (i === sr.vLuffHead && (sr.riggedCornerMask & 8) !== 0) ||
      (i === sr.vClew && (sr.riggedCornerMask & 16) !== 0);
    addedMass[i] = (isRigCorner ? 0.14 : 0.55) * AIR_RHO * Math.min(sr.charLength, 6.0) * area;
  }

  const clothTopology: SailClothTopology = {
    vertCount,
    clothSubdiv: sub,
    sails: sailRanges,
    invMass,
    vertArea,
    addedMass,
    isPinned,
    vertSailIdx,
    vertU: new Float32Array(vertUArr),
    vertV: new Float32Array(vertVArr),
    cstTris,
    cstColorOffsets,
    distConstraints,
    distColorOffsets,
    cables,
    sparTracks,
    capsules: plan.buildCapsules ? plan.buildCapsules(trim) : [],
  };

  const mesh: BuiltSailMesh = {
    positions,
    normals,
    velocities: new Float32Array(positions.length),
    indices,
    triToPanel: new Uint32Array(triToPanelArr),
    uvs: new Float32Array(uvArr),
    panels,
    totalArea,
    rigWindageArea: plan.rigWindageArea,
    rigWindageZ: plan.rigWindageZ,
    clothSubdiv: sub,
    clothTopology,
    standingStays: plan.standingStays,
  };

  recomputeSailMeshNormals(mesh);
  return mesh;
}

/**
 * Compute optimal realistic sail trim (yard brace, main sheet, jib sheet, belly sign)
 * for any apparent wind angle (AWA in radians: 0 = head-to-wind, +pi/2 = wind from Port (+Y), -pi/2 = wind from Stbd (-Y)).
 *
 * Calibrated for peak attached lifting efficiency across close-hauled, reaching, and running!
 */
export function computeAutoSailTrim(
  awaRad: number,
  currentReefFrac: number,
  rigStyle: 'frigate' | 'cutter' | 'sloop' | 'custom' | 'none',
): SailTrimState {
  // Apparent wind blowing FROM angle awaRad:
  //   awaRad > 0 -> wind comes from PORT (+Y), so booms/clews ease to STARBOARD (-Y -> negative sheetDeg)!
  //   awaRad < 0 -> wind comes from STARBOARD (-Y), so booms/clews ease to PORT (+Y -> positive sheetDeg)!
  const absAwaDeg = Math.abs((awaRad * 180) / Math.PI);
  const leeSign = awaRad >= 0 ? -1 : 1; // leeward side sign in Y (+1 = Port, -1 = Stbd)

  // Fore-and-aft main & jib sheet easing schedule vs AWA:
  //   Close-hauled (AWA ~ 28..42 deg): main sheeted tight (6..10 deg) so Genoa downwash doesn't backwind the luff;
  //                                    jib sheeted to 10..15 deg.
  //   Beam reach (AWA ~ 75..90 deg):   main eased ~48..58 deg, jib ~44..54 deg (attached lift!).
  //   Broad reach (AWA ~ 130 deg):     main ~72 deg, jib ~62 deg.
  //   Dead run (AWA ~ 180 deg):        main ~80 deg, jib ~68 deg.
  const mainMag =
    absAwaDeg <= 44
      ? Math.max(5, 5 + (absAwaDeg - 26) * 0.28)
      : Math.max(10, Math.min(80, 10 + (absAwaDeg - 44) * 0.92));
  const jibMag =
    absAwaDeg <= 44
      ? Math.max(9, 9 + (absAwaDeg - 24) * 0.30)
      : Math.max(15, Math.min(68, 15 + (absAwaDeg - 44) * 0.78));

  // Authentic square-rig yard bracing schedule (maintains ~18..22 deg AoA on reaching & close-hauled!):
  //   Dead run (AWA = 180 deg): yards square (0 deg)
  //   Broad reach (AWA = 135 deg): yards braced ~14 deg
  //   Beam reach (AWA = 90 deg -> 75 deg at speed): yards braced 24..36 deg (NOT 49 deg stall!)
  //   Close-hauled (AWA <= 58 deg): yards braced sharp up against lee shrouds (~52 deg)
  let braceMag: number;
  if (absAwaDeg <= 115) {
    // Keep yard angle ~20 deg off apparent wind (yard points at 90 - brace from bow -> AoA = AWA - (90 - brace))
    braceMag = Math.max(0, Math.min(52, 110 - absAwaDeg));
  } else {
    // Smoothly square the yards from 115 deg (brace ~0..18) to 180 deg (0 deg)
    const t = Math.max(0, Math.min(1, (180 - absAwaDeg) / 65));
    braceMag = 16 * t * t;
  }
  const yardBraceDeg = (awaRad >= 0 ? 1 : -1) * braceMag;

  const camberSign = leeSign;
  // Boom Vang / Kicker schedule: firm close-hauled (88%), moderate reaching (72%), controlled downwind (52%)
  const vangFrac = Math.max(0.50, Math.min(0.88, 0.88 - Math.max(0, absAwaDeg - 45) * 0.0038));
  // Jib fairlead car schedule: slightly forward close-hauled (+35% for crisp leech), neutral beam reach (0%), slightly aft downwind (-30%)
  const jibCarFrac = Math.max(-0.35, Math.min(0.35, 0.35 - Math.max(0, absAwaDeg - 45) * 0.0078));
  void rigStyle;

  return {
    yardBraceDeg,
    mainSheetDeg: leeSign * mainMag,
    jibSheetDeg: leeSign * jibMag,
    reefFrac: currentReefFrac,
    camberSign,
    vangFrac,
    jibCarFrac,
  };
}
