import {
  BuiltSailMesh,
  RigCapsule,
  SAIL_REEF_DOUSED_THRESHOLD,
  SailAttachmentSpec,
  SailClothTopology,
  SailCornerName,
  SailKind,
  SailSpec,
  SailTrimState,
  VesselSailPlan,
  appendTaperedSpar,
  buildSailMesh,
  computeAutoSailTrim,
  computeBoomVangCable,
  defaultSailTrim,
  getRawSailReefFrac,
  luffRotAngleForAzimuth,
  rotAroundAxis3D,
  rotAroundAxisZ,
} from '../geometry/sailplan';
import { SimpleVisualMesh } from '../geometry/rigGeometry';
import { Vec3, v3Add, v3Cross, v3Dot, v3Len, v3Lerp, v3Normalize, v3Scale, v3Sub, vec3 } from '../math/vec3';
import { HullSurfaceSampler, RigMassSummary } from './hullBuilder';
import {
  CustomSailBlueprint,
  HULL_MATERIAL_SPECS,
  MastBlueprint,
  SailClewLead,
  SailCut,
  SailHeadSpar,
  SailLuffMount,
  StayBlueprint,
  StayEndpoint,
  TrimGroupBlueprint,
  VesselBlueprint,
} from './vesselBlueprint';

export interface SimBudgetReport {
  hullTris: number;
  maxHullTris: number;
  vlmPanels: number;
  maxVlmPanels: number;
  clothVerts: number;
  maxClothVerts: number;
  wakeRings: number;
  maxWakeRings: number;
  cables: number;
  maxCables: number;
  capsules: number;
  maxCapsules: number;
  packedVec4: number;
  maxPackedVec4: number;
  warnings: string[];
}

export interface CompiledRigResult {
  sailPlan: VesselSailPlan;
  initialTrim: SailTrimState;
  initialSailMesh: BuiltSailMesh;
  initialSpars: SimpleVisualMesh;
  rigMass: RigMassSummary;
  totalSailArea: number;
  ceLocal: Vec3;
  budget: SimBudgetReport;
  /** Resolved 3D geometry of each mast (for Design Mode selection highlighting & UI hints) */
  mastEndpoints: Map<string, { base: Vec3; top: Vec3; radius: number }>;
  /** Resolved 3D endpoints of each explicit standing stay (for Design Mode selection highlighting) */
  stayEndpoints: Map<string, { p0: Vec3; p1: Vec3; name: string }>;
  /** Resolved 3D corners of each sail at initialTrim (for Design Mode selection highlighting) */
  sailPreviewCorners: Map<
    string,
    { luffFoot: Vec3; leechFoot: Vec3; leechHead: Vec3; luffHead: Vec3; leechClew?: Vec3 }
  >;
  /** Evaluate resolved 3D sail-attached spar endpoints (yard, boom, gaff, sprit, lateenYard, junkYard, junkBoom) */
  evalSparSegments: (
    trim: SailTrimState,
    livePositions?: Float32Array,
    clothTopo?: SailClothTopology,
  ) => Array<{ kind: string; sailId: string; p0: Vec3; p1: Vec3; length: number }>;
}

interface ResolvedMastGeom {
  bp: MastBlueprint;
  base: Vec3;
  top: Vec3;
  pointAtFrac: (frac: number) => Vec3;
  radiusAtFrac: (frac: number) => number;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function resolveMastGeom(m: MastBlueprint, sampler: HullSurfaceSampler): ResolvedMastGeom {
  const xBase = clamp(m.xFrac, -0.46, 0.46) * sampler.length;
  const yBase = clamp(m.yOffset, -sampler.overallBeam * 0.48, sampler.overallBeam * 0.48);
  const zDeck = sampler.deckZAt(xBase, yBase);
  const height = clamp(m.height, 2.5, 48);
  const rakeRad = (clamp(m.rakeDeg, -14, 22) * Math.PI) / 180;
  // Positive rake tilts masthead aft (-X)
  const topX = xBase - Math.sin(rakeRad) * height;
  const topZ = zDeck + Math.cos(rakeRad) * height;
  const base = vec3(xBase, yBase, zDeck - 0.15);
  const top = vec3(topX, yBase, topZ);
  const rBase = clamp(m.baseRadius, 0.04, 0.6);
  const rTop = rBase * 0.42;

  return {
    bp: m,
    base,
    top,
    pointAtFrac: (frac: number) => {
      const f = clamp(frac, 0, 1);
      return vec3(
        xBase + (topX - xBase) * f,
        yBase,
        zDeck + (topZ - zDeck) * f,
      );
    },
    radiusAtFrac: (frac: number) => rBase + (rTop - rBase) * clamp(frac, 0, 1),
  };
}

function resolveBowspritGeom(
  bp: VesselBlueprint,
  sampler: HullSurfaceSampler,
): { enabled: boolean; base: Vec3; tip: Vec3; mid: Vec3; radius: number } {
  const bow = sampler.bowPoint;
  const len = clamp(bp.bowsprit.length, 0.8, 16.0);
  const angRad = (clamp(bp.bowsprit.angleDeg, 0, 30) * Math.PI) / 180;
  const base = vec3(bow.x - Math.min(1.6, sampler.length * 0.12), 0, bow.z - 0.08);
  const tip = vec3(bow.x + Math.cos(angRad) * len, 0, bow.z + Math.sin(angRad) * len);
  const mid = v3Lerp(bow, tip, 0.5);
  return {
    enabled: bp.bowsprit.enabled,
    base,
    tip,
    mid,
    radius: clamp(bp.bowsprit.radius, 0.04, 0.45),
  };
}

function readGroupAngleDeg(
  trim: SailTrimState,
  groupId: string,
  fallbackKind: SailKind,
): number {
  if (trim.groupAnglesDeg && groupId in trim.groupAnglesDeg) {
    return trim.groupAnglesDeg[groupId];
  }
  if (fallbackKind === 'square') return trim.yardBraceDeg;
  if (fallbackKind === 'jib' || fallbackKind === 'spinnaker') return trim.jibSheetDeg;
  return trim.mainSheetDeg;
}

function readSailReef(trim: SailTrimState, sailId: string, groupId: string): number {
  const raw = getRawSailReefFrac({ id: sailId, trimGroupId: groupId }, trim);
  // Doused sails (>= 0.99) have their cloth omitted by buildSailMesh; returning 0 keeps bare spars at full size.
  return raw >= SAIL_REEF_DOUSED_THRESHOLD ? 0 : clamp(raw, 0, 0.72);
}

function unreefedTrimForSail(trim: SailTrimState, sailId: string, groupId: string): SailTrimState {
  return {
    ...trim,
    reefFrac: 0,
    groupReefFrac: trim.groupReefFrac ? { ...trim.groupReefFrac, [groupId]: 0 } : { [groupId]: 0 },
    sailReefFrac: trim.sailReefFrac ? { ...trim.sailReefFrac, [sailId]: 0 } : { [sailId]: 0 },
  };
}

function extendSparToLength(
  p0: Vec3,
  p1: Vec3,
  fullLength: number,
  fallbackDir: Vec3 = vec3(-1, 0, 0),
): Vec3 {
  const d = v3Sub(p1, p0);
  const len = v3Len(d);
  const dir = len > 1e-4 ? v3Scale(d, 1 / len) : fallbackDir;
  return v3Add(p0, v3Scale(dir, fullLength));
}

function readGroupVangFrac(trim: SailTrimState, groupId: string): number {
  if (trim.groupVangFrac && groupId in trim.groupVangFrac) {
    return clamp(trim.groupVangFrac[groupId], 0, 1);
  }
  return clamp(trim.vangFrac ?? 0.75, 0, 1);
}

function readGroupJibCarFrac(trim: SailTrimState, groupId: string): number {
  if (trim.groupJibCarFrac && groupId in trim.groupJibCarFrac) {
    return clamp(trim.groupJibCarFrac[groupId], -1, 1);
  }
  return clamp(trim.jibCarFrac ?? 0, -1, 1);
}

/**
 * Resolve which side is leeward (+Y Port vs -Y Starboard) without flipping sides at `sheetDeg === 0`.
 * Uses the signed sheet angle when non-zero, falling back to `trim.camberSign` at 0°.
 */
function isLeewardPort(sheetDeg: number, trim: SailTrimState): boolean {
  if (Math.abs(sheetDeg) > 1e-4) return sheetDeg > 0;
  return trim.camberSign >= 0;
}

export function resolveSailLuffMount(s: CustomSailBlueprint): SailLuffMount {
  if (s.luffMount) return s.luffMount;
  if (s.kind === 'spinnaker') return 'flying';
  if (s.kind === 'jib') return 'stay';
  return 'mast';
}

export function resolveSailCut(s: CustomSailBlueprint): SailCut {
  if (s.sailCut) return s.sailCut;
  if (s.kind === 'gaff' || s.kind === 'sprit') return 'quad';
  return 'triangle';
}

export function resolveSailHeadSpar(s: CustomSailBlueprint): SailHeadSpar {
  if (s.headSpar) return s.headSpar;
  if (s.kind === 'gaff') return 'gaff';
  if (s.kind === 'sprit') return 'sprit';
  return 'none';
}

export function resolveSailClewLead(s: CustomSailBlueprint): SailClewLead {
  if (s.clewLead) return s.clewLead;
  if (s.hasBoom) return 'traveler';
  if (s.kind === 'jib' || s.kind === 'spinnaker') return 'deckFairleads';
  return 'traveler';
}

export type SailUiCategory =
  | 'square'
  | 'gaff'
  | 'junk'
  | 'lateen'
  | 'bermudan'
  | 'staysail'
  | 'spinnaker';

export function isForeAndAftSailKind(kind: SailKind): boolean {
  return kind === 'main' || kind === 'gaff' || kind === 'jib' || kind === 'sprit' || kind === 'spinnaker';
}

/**
 * Classify any CustomSailBlueprint into its canonical spar & running-rigging sail category:
 * - square: single perpendicular upper yard, brace lines
 * - gaff: 4-sided mast sail with gaff or sprit upper spar (+ optional boom)
 * - junk: balanced 4-sided battened lug with spars extending ahead of mast
 * - lateen: triangular sail bent to a canted pivoting diagonal yard
 * - bermudan: triangular sail bent to a mast or stay with a boom & kicker
 * - staysail: sparless triangular or quadrangular sail bent to a stay or mast (+ optional peak halyard)
 * - spinnaker: free-flying triangular sail (head halyard to mast, tack & clew sheets, no bent edges)
 */
export function resolveSailUiCategory(s: CustomSailBlueprint): SailUiCategory {
  if (s.kind === 'square') return 'square';
  if (s.kind === 'junk') return 'junk';
  if (s.kind === 'lateen') return 'lateen';
  const luffMount = resolveSailLuffMount(s);
  if (luffMount === 'flying') return 'spinnaker';
  const sailCut = resolveSailCut(s);
  const headSpar = sailCut === 'quad' ? resolveSailHeadSpar(s) : 'none';
  if (sailCut === 'quad' && headSpar !== 'none') return 'gaff';
  if (sailCut === 'triangle' && s.hasBoom) return 'bermudan';
  return 'staysail';
}

export function resolveStayMastId(bp: VesselBlueprint, stay: StayBlueprint, fallbackMastId: string): string {
  if (stay.to.kind === 'mast') {
    const toId = stay.to.mastId;
    if (bp.masts.some((m) => m.id === toId)) return toId;
  }
  if (stay.from.kind === 'mast') {
    const fromId = stay.from.mastId;
    if (bp.masts.some((m) => m.id === fromId)) return fromId;
  }
  return fallbackMastId;
}

function resolveStayEndpoint(
  ep: StayEndpoint,
  mastMap: Map<string, ResolvedMastGeom>,
  mastList: ResolvedMastGeom[],
  bowsprit: { enabled: boolean; base: Vec3; tip: Vec3; mid: Vec3 },
  sampler: HullSurfaceSampler,
): Vec3 {
  if (ep.kind === 'bowspritTip' && bowsprit.enabled) {
    return vec3(bowsprit.tip.x - 0.15, 0, bowsprit.tip.z + 0.12);
  }
  if (ep.kind === 'bowspritMid' && bowsprit.enabled) {
    return vec3(bowsprit.mid.x, 0, bowsprit.mid.z + 0.12);
  }
  if (ep.kind === 'deck') {
    const dx = clamp(ep.xFrac, -0.48, 0.48) * sampler.length;
    const dy = clamp(ep.yOffset ?? 0, -sampler.overallBeam * 0.45, sampler.overallBeam * 0.45);
    return vec3(dx, dy, sampler.deckZAt(dx, dy) + 0.16);
  }
  if (ep.kind === 'mast') {
    const m = mastMap.get(ep.mastId) ?? mastList[0];
    if (m) {
      return m.pointAtFrac(clamp(ep.zFrac, 0.02, 0.99));
    }
  }
  const bowX = sampler.length * 0.48;
  return vec3(bowX, 0, sampler.deckZAt(bowX, 0) + 0.25);
}

function buildBattenFracs(count: number): number[] | undefined {
  const n = Math.round(clamp(count, 0, 6));
  if (n <= 0) return undefined;
  const out: number[] = [];
  for (let i = 1; i <= n; i++) {
    out.push(i / (n + 1));
  }
  return out;
}

/**
 * Allocate coarse VLM `(nu, nv)` grid resolutions across arbitrary user sails so the compiled
 * vessel ALWAYS fits cleanly inside WebGPU buffer budgets (`MAX_PANELS = 256`, `MAX_VERTS = 1280`,
 * `MAX_WAKE_RINGS = 384`, `MAX_PACKED_VEC4 = 16384`) with zero silent truncation (A21).
 */
function allocateSailGridBudget(
  sailDrafts: Array<{ sail: CustomSailBlueprint; approxArea: number; aspect: number }>,
): Array<{ nu: number; nv: number }> {
  const N = sailDrafts.length;
  if (N === 0) return [];

  // Target ideal resolution per sail scaled by sqrt(area) & aspect ratio
  const alloc = sailDrafts.map(({ sail, approxArea, aspect }) => {
    const scale = clamp(Math.sqrt(approxArea) / 7.5, 0.65, 1.4);
    const luffMount = isForeAndAftSailKind(sail.kind) ? resolveSailLuffMount(sail) : 'mast';
    const sailCut = isForeAndAftSailKind(sail.kind) ? resolveSailCut(sail) : 'triangle';
    let nu: number;
    let nv: number;
    if (sail.kind === 'square') {
      nu = Math.round(clamp(4 * scale, 3, 5));
      nv = Math.round(clamp(4 * scale, 3, 5));
    } else if (isForeAndAftSailKind(sail.kind) && luffMount === 'mast' && sailCut === 'triangle') {
      nu = Math.round(clamp(5 * scale, 3, 6));
      nv = Math.round(clamp(7 * scale * clamp(aspect * 0.5, 0.8, 1.35), 4, 9));
    } else if (sail.kind === 'junk' || (isForeAndAftSailKind(sail.kind) && sailCut === 'quad')) {
      nu = Math.round(clamp(4 * scale, 3, 5));
      nv = Math.round(clamp(5 * scale, 3, 7));
    } else {
      // stay-mounted, high-clew, flying, lateen
      nu = Math.round(clamp(4 * scale, 3, 5));
      nv = Math.round(clamp(5 * scale, 3, 7));
    }
    return { nu, nv, area: approxArea, isFlying: isForeAndAftSailKind(sail.kind) && luffMount === 'flying' };
  });

  const evalTotals = () => {
    let panels = 0;
    let verts = 0;
    let tePanels = 0;
    let packed = 160; // cables + capsules margin
    for (const a of alloc) {
      const cNu = a.nu * 2;
      const cNv = a.nv * 2;
      const v = (cNu + 1) * (cNv + 1);
      panels += a.nu * a.nv;
      verts += v;
      tePanels += a.nv;
      const cstVec4 = 6 * cNu * cNv;
      const distCount =
        2 * (cNu + cNv) +
        (cNv + 1) * Math.max(0, cNu - 1) +
        (cNu + 1) * Math.max(0, cNv - 1) +
        (a.isFlying ? 2 * v : v + cNv + 2);
      packed += cstVec4 + 2 * distCount + 4 * cNu + v;
    }
    return { panels, verts, tePanels, packed };
  };

  // Iteratively trim the highest-cost sail until all 4 WebGPU budgets are strictly satisfied
  for (let guard = 0; guard < 200; guard++) {
    const t = evalTotals();
    if (t.panels <= 240 && t.verts <= 1220 && t.tePanels <= 72 && t.packed <= 15200) {
      break;
    }
    // Pick sail with largest grid cell count (preferring to preserve large sails when tied)
    let bestIdx = -1;
    let bestScore = -1;
    for (let i = 0; i < alloc.length; i++) {
      const a = alloc[i];
      if (a.nu <= 2 && a.nv <= 2) continue;
      const score = (a.nu * a.nv) / Math.pow(Math.max(4, a.area), 0.18);
      if (score > bestScore) {
        bestScore = score;
        bestIdx = i;
      }
    }
    if (bestIdx < 0) break;
    const chosen = alloc[bestIdx];
    // Prefer reducing nv if trailing-edge wake budget is tight or nv > nu
    if ((t.tePanels > 72 && chosen.nv > 2) || (chosen.nv >= chosen.nu && chosen.nv > 2)) {
      chosen.nv--;
    } else if (chosen.nu > 2) {
      chosen.nu--;
    } else if (chosen.nv > 2) {
      chosen.nv--;
    }
  }

  return alloc.map((a) => ({ nu: a.nu, nv: a.nv }));
}

/**
 * Compile a complete VesselBlueprint rig (masts, bowsprit, 8 sail types, trim groups, articulated spars,
 * collision capsules, geometry-derived mass/windage, and adaptive GPU budgets) into a live VesselSailPlan.
 */
export function buildRigFromBlueprint(
  bp: VesselBlueprint,
  sampler: HullSurfaceSampler,
  hullTriCount: number,
  previewTrim?: SailTrimState,
): CompiledRigResult {
  const mastMap = new Map<string, ResolvedMastGeom>();
  const mastList: ResolvedMastGeom[] = [];
  for (const m of bp.masts) {
    const rm = resolveMastGeom(m, sampler);
    mastMap.set(m.id, rm);
    mastList.push(rm);
  }
  const bowsprit = resolveBowspritGeom(bp, sampler);

  // Resolve explicit standing stays (forestays, inter-mast stays, triatic stays)
  const stayMap = new Map<string, { p0: Vec3; p1: Vec3; name: string }>();
  for (const st of bp.stays ?? []) {
    const p0 = resolveStayEndpoint(st.from, mastMap, mastList, bowsprit, sampler);
    const p1 = resolveStayEndpoint(st.to, mastMap, mastList, bowsprit, sampler);
    stayMap.set(st.id, { p0, p1, name: st.name });
  }

  // Filter sails whose parent mast exists (fallback to first mast if available)
  const validSails: Array<{ bp: CustomSailBlueprint; mast: ResolvedMastGeom }> = [];
  for (const s of bp.sails) {
    const mast = mastMap.get(s.mastId) ?? mastList[0];
    if (!mast) continue;
    validSails.push({ bp: s, mast });
  }

  // First pass: estimate area & aspect of each sail for adaptive GPU budget allocation
  const draftInfos = validSails.map(({ bp: s, mast }) => {
    const zF = clamp(s.zFootFrac, 0.03, 0.88);
    const zH = clamp(Math.max(zF + 0.12, s.zHeadFrac), 0.18, 0.99);
    const luffMount = resolveSailLuffMount(s);
    const sailCut = resolveSailCut(s);
    let span = Math.max(0.8, (zH - zF) * mast.bp.height);
    if (luffMount !== 'mast' && s.stayId && stayMap.has(s.stayId)) {
      const st = stayMap.get(s.stayId)!;
      const sf = clamp(s.stayFootFrac ?? 0.02, 0, 0.78);
      const sh = clamp(Math.max(sf + 0.14, s.stayHeadFrac ?? 0.96), 0.18, 1.0);
      span = Math.max(0.8, v3Len(v3Sub(v3Lerp(st.p0, st.p1, sh), v3Lerp(st.p0, st.p1, sf))));
    }
    let area = 10;
    let aspect = 1.2;
    if (s.kind === 'square') {
      const avgW = 0.5 * (Math.max(1, s.footLength) + Math.max(1, s.headLength));
      area = avgW * span;
      aspect = span / Math.max(0.5, avgW);
    } else if (sailCut === 'quad' || s.kind === 'junk') {
      const avgC = 0.5 * (Math.max(1, s.footLength) + Math.max(0.8, s.headLength));
      area = avgC * span * 1.15;
      aspect = span / Math.max(0.5, avgC);
    } else if (s.kind === 'lateen') {
      const yardLen = Math.max(2, s.footLength);
      area = 0.36 * yardLen * yardLen * Math.sin((clamp(s.peakAngleDeg, 20, 60) * Math.PI) / 180);
      aspect = 1.1;
    } else {
      // triangle or highClew
      area = 0.52 * Math.max(1, s.footLength) * span;
      aspect = span / Math.max(0.5, s.footLength);
    }
    return { sail: s, approxArea: Math.max(1.5, area), aspect };
  });

  const gridAlloc = allocateSailGridBudget(draftInfos);

  interface SparDef {
    kind: 'yard' | 'boom' | 'gaff' | 'lateenYard' | 'sprit' | 'junkYard' | 'junkBoom';
    sailIndex: number;
    mast: ResolvedMastGeom;
    sailBp: CustomSailBlueprint;
    evalStatic: (trim: SailTrimState) => { p0: Vec3; p1: Vec3; r0: number; r1: number };
    trackLiveCorners?: {
      startCorner: 'luffFoot' | 'luffHead' | 'snotter';
      endCorner: 'leechFoot' | 'leechHead' | 'clew';
      snotterPt?: Vec3;
      fullLength?: number;
      r0: number;
      r1: number;
    };
  }

  const sailSpecs: SailSpec[] = [];
  const sparDefs: SparDef[] = [];

  for (let i = 0; i < validSails.length; i++) {
    const { bp: s, mast } = validSails[i];
    const { nu, nv } = gridAlloc[i];
    const zF = clamp(s.zFootFrac, 0.03, 0.88);
    const zH = clamp(Math.max(zF + 0.12, s.zHeadFrac), 0.18, 0.99);
    const camberRatio = clamp(s.camberRatio, 0.04, 0.28);
    const draftPos = clamp(s.draftPos, 0.28, 0.58);
    const twistRad = (clamp(s.twistDeg, 0, 22) * Math.PI) / 180;
    const arealDensityKgM2 = clamp(s.arealDensityKgM2, 0.22, 0.85);
    const battenFracs = buildBattenFracs(s.battenCount);
    const mastY = mast.bp.yOffset;
    const deckZAtMast = sampler.deckZAt(mast.base.x, mastY);

    if (s.kind === 'square') {
      const halfWF = Math.max(0.6, s.footLength * 0.5);
      const halfWH = Math.max(0.6, s.headLength * 0.5);
      const pFootMast = mast.pointAtFrac(zF);
      const pHeadMast = mast.pointAtFrac(zH);
      const xOff = mast.radiusAtFrac(0.5 * (zF + zH)) + 0.16;

      const evalCorners = (trim: SailTrimState) => {
        const braceDeg = readGroupAngleDeg(trim, s.trimGroupId, 'square');
        const reef = readSailReef(trim, s.id, s.trimGroupId);
        const braceRad = (clamp(braceDeg, -58, 58) * Math.PI) / 180;
        const zFootReef = pHeadMast.z - (pHeadMast.z - pFootMast.z) * (1 - 0.62 * reef);
        const xFootReef = pHeadMast.x + (pFootMast.x - pHeadMast.x) * (1 - 0.62 * reef);
        const pivotX = 0.5 * (pFootMast.x + pHeadMast.x);

        const lf = rotAroundAxisZ(vec3(xFootReef + xOff, mastY + halfWF, zFootReef), pivotX, mastY, -braceRad);
        const tf = rotAroundAxisZ(vec3(xFootReef + xOff, mastY - halfWF, zFootReef), pivotX, mastY, -braceRad);
        const th = rotAroundAxisZ(vec3(pHeadMast.x + xOff, mastY - halfWH, pHeadMast.z), pivotX, mastY, -braceRad);
        const lh = rotAroundAxisZ(vec3(pHeadMast.x + xOff, mastY + halfWH, pHeadMast.z), pivotX, mastY, -braceRad);
        return { luffFoot: lf, leechFoot: tf, leechHead: th, luffHead: lh };
      };

      const evalRigging = (trim: SailTrimState) => {
        const braceDeg = readGroupAngleDeg(trim, s.trimGroupId, 'square');
        const reef = readSailReef(trim, s.id, s.trimGroupId);
        const braceRad = (clamp(braceDeg, -58, 58) * Math.PI) / 180;
        const zFootReef = pHeadMast.z - (pHeadMast.z - pFootMast.z) * (1 - 0.62 * reef);
        const xFootReef = pHeadMast.x + (pFootMast.x - pHeadMast.x) * (1 - 0.62 * reef);
        const pivotX = 0.5 * (pFootMast.x + pHeadMast.x);
        const drop = Math.max(0.4, Math.min(0.85, (pHeadMast.z - pFootMast.z) * 0.1));
        const out = Math.max(0.25, halfWF * 0.05);
        const portAnchor = rotAroundAxisZ(
          vec3(xFootReef + xOff + 0.15, mastY + halfWF + out, Math.max(deckZAtMast, zFootReef - drop)),
          pivotX,
          mastY,
          -braceRad,
        );
        const stbdAnchor = rotAroundAxisZ(
          vec3(xFootReef + xOff + 0.15, mastY - (halfWF + out), Math.max(deckZAtMast, zFootReef - drop)),
          pivotX,
          mastY,
          -braceRad,
        );
        const ropeLen = Math.hypot(out, drop) + 0.25;
        return {
          cables: [
            { corner: 'luffFoot' as const, anchor: portAnchor, restLen: ropeLen, bilateral: false, compliance: 2e-6 },
            { corner: 'leechFoot' as const, anchor: stbdAnchor, restLen: ropeLen, bilateral: false, compliance: 2e-6 },
          ],
        };
      };

      sailSpecs.push({
        id: s.id,
        name: s.name,
        kind: 'square',
        nu,
        nv,
        camberRatio,
        draftPos,
        twistRad,
        arealDensityKgM2,
        battenFracs,
        trimGroupId: s.trimGroupId,
        evalCorners,
        evalRigging,
      });

      const yardR = clamp(mast.radiusAtFrac(zH) * 0.55, 0.04, 0.2);
      sparDefs.push({
        kind: 'yard',
        sailIndex: i,
        mast,
        sailBp: s,
        evalStatic: (trim) => {
          const c = evalCorners(unreefedTrimForSail(trim, s.id, s.trimGroupId));
          const spanDir = v3Sub(c.luffHead, c.leechHead);
          const spanLen = Math.max(0.5, v3Len(spanDir));
          const ext = v3Scale(spanDir, 0.4 / spanLen);
          return {
            p0: v3Sub(c.leechHead, ext),
            p1: v3Add(c.luffHead, ext),
            r0: yardR,
            r1: yardR,
          };
        },
      });
    } else if (
      s.kind === 'main' ||
      s.kind === 'gaff' ||
      s.kind === 'jib' ||
      s.kind === 'sprit' ||
      s.kind === 'spinnaker'
    ) {
      // Unified Composable Fore-and-Aft Sail Compiler (Option 3):
      // Orthogonally composes Luff Mount (mast | stay | flying) x Sail Cut (triangle | highClew | quad)
      // x Attached Spars (optional boom, optional gaff/sprit or flying peak halyard) x Clew Lead (traveler | deckFairleads | mastBlock).
      const luffMount = resolveSailLuffMount(s);
      const sailCut = resolveSailCut(s);
      const headSpar = sailCut === 'quad' ? resolveSailHeadSpar(s) : 'none';
      const clewLead = resolveSailClewLead(s);
      const compiledKind: SailKind =
        luffMount === 'flying'
          ? 'spinnaker'
          : sailCut === 'quad'
            ? headSpar === 'sprit'
              ? 'sprit'
              : 'gaff'
            : luffMount === 'stay' || sailCut === 'highClew'
              ? 'jib'
              : 'main';

      // 1. Resolve Luff endpoints (tack & head)
      let tack: Vec3;
      let head: Vec3;
      if (luffMount === 'mast') {
        const pTackMast = mast.pointAtFrac(zF);
        const pHeadMast = mast.pointAtFrac(zH);
        const tackClear = mast.radiusAtFrac(zF) + (headSpar === 'gaff' ? 0.08 : 0.07);
        const headClear = mast.radiusAtFrac(zH) + (headSpar === 'gaff' ? 0.06 : 0.05);
        tack = vec3(pTackMast.x - tackClear, mastY, pTackMast.z);
        head = vec3(pHeadMast.x - headClear, mastY, pHeadMast.z);
      } else if (luffMount === 'stay' && s.stayId && stayMap.has(s.stayId)) {
        const st = stayMap.get(s.stayId)!;
        const sf = clamp(s.stayFootFrac ?? 0.02, 0, 0.78);
        const sh = clamp(Math.max(sf + 0.14, s.stayHeadFrac ?? 0.96), 0.18, 1.0);
        tack = v3Lerp(st.p0, st.p1, sf);
        head = v3Lerp(st.p0, st.p1, sh);
        if (head.z < tack.z) {
          const tmp = tack;
          tack = head;
          head = tmp;
        }
      } else {
        const pHeadMast = mast.pointAtFrac(zH);
        head = vec3(pHeadMast.x + mast.radiusAtFrac(zH) + 0.08, mastY, pHeadMast.z);
        if (s.tackTarget === 'bowspritTip' && bowsprit.enabled) {
          tack = vec3(bowsprit.tip.x - 0.15, mastY * 0.25, bowsprit.tip.z + 0.12);
        } else if (s.tackTarget === 'bowspritMid' && bowsprit.enabled) {
          tack = vec3(bowsprit.mid.x, mastY * 0.35, bowsprit.mid.z + 0.12);
        } else if (s.tackTarget === 'mast' && s.tackMastId && mastMap.has(s.tackMastId) && s.tackMastId !== mast.bp.id) {
          const fwdMast = mastMap.get(s.tackMastId)!;
          const pt = fwdMast.pointAtFrac(clamp(s.tackHeightFrac, 0.05, 0.7));
          tack = vec3(pt.x - fwdMast.radiusAtFrac(s.tackHeightFrac) - 0.08, pt.y, pt.z);
        } else {
          const bowX = sampler.length * 0.48;
          tack = vec3(bowX, mastY, sampler.deckZAt(bowX, mastY) + 0.25);
        }
        if (tack.x <= head.x + 0.8) {
          tack = vec3(head.x + Math.max(2.0, s.footLength * 0.7), tack.y, tack.z);
        }
      }

      const luffVec = v3Sub(head, tack);
      const luffLen = Math.max(0.8, v3Len(luffVec));
      const luffY = tack.y;

      // Resolve optional aft sheet-block mast (for high-clew topmast staysails & Fisherman staysails!)
      const fallbackAftMast =
        mastList.find((m) => m.bp.id !== mast.bp.id && m.base.x < tack.x - 0.5) ??
        mastList.find((m) => m.bp.id !== mast.bp.id) ??
        mast;
      const clewMast = (s.clewMastId ? mastMap.get(s.clewMastId) : undefined) ?? fallbackAftMast;
      const clewMastFrac = clamp(s.clewMastHeightFrac ?? (sailCut === 'highClew' ? 0.76 : 0.48), 0.10, 0.96);
      const clewMastPt = clewMast.pointAtFrac(clewMastFrac);

      // 2. Resolve Sail Cut corners (clewBase, optional peakBase, snotterPt)
      const footLen =
        luffMount === 'mast'
          ? Math.max(1.0, s.footLength)
          : clamp(s.footLength, 1.0, Math.max(3.0, luffLen * 1.45));

      let clewBase: Vec3;
      let peakBase: Vec3 | undefined;
      let highClewVFrac: number | undefined;
      let highClewRow = 0;
      const snotterPt = vec3(tack.x, luffY, tack.z + Math.min(0.65, Math.max(0.2, (head.z - tack.z) * 0.14)));

      if (sailCut === 'highClew') {
        let clewX = tack.x - footLen;
        if (clewLead === 'mastBlock' && clewMast.base.x < tack.x - 0.8) {
          clewX = Math.max(clewX, clewMastPt.x + clewMast.radiusAtFrac(clewMastFrac) + 0.28);
        }
        const chFrac = clamp(s.clewHeightFrac ?? 0.72, 0.15, 1.15);
        const clewZ = Math.max(sampler.deckZAt(clewX, luffY) + 0.45, tack.z + (head.z - tack.z) * chFrac);
        clewBase = vec3(clewX, luffY, clewZ);
        const actualFrac = (clewZ - tack.z) / Math.max(0.5, head.z - tack.z);
        highClewVFrac = actualFrac;
        highClewRow = actualFrac >= 0.90 ? nv : Math.max(0, Math.min(nv, Math.round(actualFrac * nv)));
      } else if (sailCut === 'quad') {
        const headLen = Math.max(1.0, s.headLength);
        const peakAngRad = (clamp(s.peakAngleDeg, 6, 62) * Math.PI) / 180;
        let clewX = tack.x - footLen;
        if (clewLead === 'mastBlock' && clewMast.base.x < tack.x - 0.8) {
          clewX = Math.max(clewX, clewMastPt.x + clewMast.radiusAtFrac(clewMastFrac) + 0.26);
        }
        let clewZ: number;
        if (s.hasBoom) {
          clewZ = tack.z + (headSpar === 'sprit' ? 0.12 : 0.15);
        } else if (clewLead === 'mastBlock') {
          clewZ = Math.max(sampler.deckZAt(clewX, luffY) + 0.4, clewMastPt.z);
        } else {
          clewZ = Math.max(
            sampler.deckZAt(clewX, luffY) + 0.4,
            tack.z + (head.z - tack.z) * clamp(s.clewHeightFrac ?? 0.08, -0.1, 0.6),
          );
        }
        clewBase = vec3(clewX, luffY, clewZ);
        peakBase = vec3(head.x - Math.cos(peakAngRad) * headLen, luffY, head.z + Math.sin(peakAngRad) * headLen);
      } else {
        // Standard Triangle (Bermudan main, Genoa, staysail, spinnaker, boomed staysail)
        let clewX = tack.x - footLen;
        if (clewLead === 'mastBlock' && clewMast.base.x < tack.x - 0.8) {
          clewX = Math.max(clewX, clewMastPt.x + clewMast.radiusAtFrac(clewMastFrac) + 0.26);
        }
        const clewZ =
          luffMount === 'mast'
            ? tack.z + 0.08
            : Math.max(
                sampler.deckZAt(clewX, luffY) + (s.hasBoom ? 0.35 : 0.45),
                tack.z + (s.hasBoom ? 0.12 : 0.25),
              );
        clewBase = vec3(clewX, luffY, clewZ);
      }

      const travX = clamp(clewBase.x - 0.25, -sampler.length * 0.48, sampler.length * 0.45);
      const travZ = Math.max(0.4, sampler.deckZAt(travX, luffY));
      const leadX = clamp(clewBase.x - 0.9, -sampler.length * 0.46, sampler.length * 0.45);
      const halfSpread = Math.max(
        0.55,
        sampler.overallBeam * 0.5 * clamp(s.fairleadSpreadFrac, 0.32, 0.94),
      );

      // Peak halyard anchor (when 4-sided quad has headSpar === 'none', e.g. Sparless Fisherman!)
      const peakMast = (s.peakMastId ? mastMap.get(s.peakMastId) : undefined) ?? fallbackAftMast;
      const peakMastFrac = clamp(s.peakHeightFrac ?? 0.96, 0.25, 0.99);
      const peakHalyardMastAnchor = (() => {
        if (peakMast.bp.id !== mast.bp.id || mastList.length > 1) {
          const p = peakMast.pointAtFrac(peakMastFrac);
          return vec3(p.x + peakMast.radiusAtFrac(peakMastFrac) + 0.06, p.y, p.z);
        }
        return vec3(
          peakBase ? peakBase.x - 0.4 : head.x - 1.5,
          luffY,
          Math.max(mast.top.z, (peakBase?.z ?? head.z) + 1.8),
        );
      })();

      const tipStubAlong = (fromPt: Vec3, toPt: Vec3): Vec3 => {
        const edge = v3Sub(toPt, fromPt);
        const edgeLen = v3Len(edge);
        if (edgeLen < 1e-4) return fromPt;
        const stubLen = Math.min(edgeLen * 0.25, clamp(edgeLen * 0.06, 0.18, 0.45));
        return v3Add(fromPt, v3Scale(edge, stubLen / edgeLen));
      };

      const evalCorners = (trim: SailTrimState) => {
        const sheetDeg = readGroupAngleDeg(trim, s.trimGroupId, compiledKind);
        const reef = readSailReef(trim, s.id, s.trimGroupId);
        const theta = -(sheetDeg * Math.PI) / 180;
        const reefScale = 1 - 0.62 * reef;
        const headPos = v3Lerp(tack, head, reefScale);
        const clewReef = v3Lerp(tack, clewBase, 0.25 + 0.75 * reefScale);
        const luffAxis = v3Normalize(v3Sub(headPos, tack));
        const phi = luffRotAngleForAzimuth(v3Sub(clewReef, tack), luffAxis, theta);
        const clewRot = rotAroundAxis3D(clewReef, tack, luffAxis, phi);

        if (sailCut === 'highClew') {
          if (highClewRow === nv) {
            // Pure upside-down / inverted triangle: tack-board stub at v = 0, full clew at v = 1, full-span ascending leech on u = 1
            return {
              luffFoot: tack,
              leechFoot: tipStubAlong(tack, clewRot),
              leechHead: clewRot,
              luffHead: headPos,
            };
          }
          if (highClewRow === 0) {
            return {
              luffFoot: tack,
              leechFoot: clewRot,
              leechHead: tipStubAlong(headPos, clewRot),
              luffHead: headPos,
            };
          }
          // Full-span bent-leech high-clew triangle: tack-board at v = 0, head-board at v = 1, clew apex at vGrid = highClewRow / nv along u = 1
          return {
            luffFoot: tack,
            leechFoot: tipStubAlong(tack, clewRot),
            leechClew: clewRot,
            leechHead: tipStubAlong(headPos, clewRot),
            luffHead: headPos,
          };
        }

        let peakRot: Vec3;
        if (sailCut === 'quad' && peakBase) {
          const peakReef = v3Lerp(tack, peakBase, reefScale);
          if (headSpar === 'none' && s.peakTrimGroupId) {
            const peakDeg = readGroupAngleDeg(trim, s.peakTrimGroupId, compiledKind);
            const peakTheta = -(peakDeg * Math.PI) / 180;
            const peakPhi = luffRotAngleForAzimuth(v3Sub(peakReef, tack), luffAxis, peakTheta);
            peakRot = rotAroundAxis3D(peakReef, tack, luffAxis, peakPhi);
          } else {
            const thetaSign = Math.abs(theta) > 1e-6 ? Math.sign(theta) : (isLeewardPort(sheetDeg, trim) ? -1 : 1);
            const twistPhi = phi + thetaSign * twistRad;
            peakRot = rotAroundAxis3D(peakReef, tack, luffAxis, twistPhi);
          }
        } else {
          const hbFrac = luffMount === 'mast' ? 0.06 : 0.065;
          const hbBase = v3Add(headPos, vec3((clewReef.x - tack.x) * hbFrac, 0, 0));
          peakRot = rotAroundAxis3D(hbBase, tack, luffAxis, phi);
        }

        return { luffFoot: tack, leechFoot: clewRot, leechHead: peakRot, luffHead: headPos };
      };

      const clewCorner: SailCornerName = sailCut === 'highClew' ? 'clew' : 'leechFoot';

      const evalRigging = (trim: SailTrimState) => {
        const sheetDeg = readGroupAngleDeg(trim, s.trimGroupId, compiledKind);
        const reef = readSailReef(trim, s.id, s.trimGroupId);
        const vangFrac = readGroupVangFrac(trim, s.trimGroupId);
        const car = luffMount !== 'flying' && clewLead === 'deckFairleads' ? readGroupJibCarFrac(trim, s.trimGroupId) : 0;
        const theta = -(sheetDeg * Math.PI) / 180;
        const reefScale = 1 - 0.62 * reef;
        const headPos = v3Lerp(tack, head, reefScale);
        const clewReef = v3Lerp(tack, clewBase, 0.25 + 0.75 * reefScale);
        const vClew = v3Sub(clewReef, tack);
        const luffAxis = v3Normalize(v3Sub(headPos, tack));
        const phi = luffRotAngleForAzimuth(vClew, luffAxis, theta);
        const targetClew = rotAroundAxis3D(clewReef, tack, luffAxis, phi);

        const cables: Array<{
          corner: SailCornerName;
          anchor: Vec3;
          restLen: number;
          bilateral?: boolean;
          compliance?: number;
          visualBoomFrac?: number;
        }> = [];

        // 2a. Optional lower Boom + Topping Lift + Boom Vang
        if (s.hasBoom) {
          const boomLen = v3Len(v3Sub(clewReef, tack));
          cables.push({
            corner: clewCorner,
            anchor: tack,
            restLen: boomLen,
            bilateral: true,
            compliance: 2e-7,
          });
          const topLiftAnchor = vec3(
            head.x,
            luffY,
            Math.max(head.z, luffMount === 'mast' ? mast.top.z : head.z + 0.2),
          );
          const topLiftSlack =
            luffMount === 'mast' && sailCut === 'triangle'
              ? Math.max(0.32, boomLen * 0.065)
              : 0.10;
          const topLiftLen = v3Len(v3Sub(clewReef, topLiftAnchor)) + topLiftSlack;
          cables.push({
            corner: clewCorner,
            anchor: topLiftAnchor,
            restLen: topLiftLen,
            bilateral: false,
            compliance: 6e-7,
          });
        }

        // 2b. Clew Sheeting Lead (Centerline Traveler | Mast Block | Dual Deck Fairleads)
        if (clewLead === 'mastBlock') {
          const blockAnchor = vec3(
            clewMastPt.x + (clewMast.base.x < tack.x ? clewMast.radiusAtFrac(clewMastFrac) + 0.06 : 0),
            clewMastPt.y,
            clewMastPt.z,
          );
          const sheetLen = Math.max(0.35, v3Len(v3Sub(targetClew, blockAnchor)));
          cables.push({
            corner: clewCorner,
            anchor: blockAnchor,
            restLen: sheetLen,
            bilateral: false,
            compliance: 1.1e-6,
          });
        } else if (clewLead === 'deckFairleads') {
          const fLen = Math.max(0.6, v3Len(vClew));
          const carShift = car * clamp(fLen * 0.16, 0.5, 1.3);
          const dynLeadX = clamp(leadX + carShift, -sampler.length * 0.46, Math.min(sampler.length * 0.45, clewReef.x + 0.15));
          const dynLeadZ = Math.max(0.4, sampler.deckZAt(dynLeadX, luffY));
          const portLead = vec3(dynLeadX, luffY + halfSpread, dynLeadZ);
          const stbdLead = vec3(dynLeadX, luffY - halfSpread, dynLeadZ);
          const activeOnPort = isLeewardPort(sheetDeg, trim);
          const activeLead = activeOnPort ? portLead : stbdLead;

          const vPerp = v3Sub(vClew, v3Scale(luffAxis, v3Dot(vClew, luffAxis)));
          const rPerp = Math.max(0.5, v3Len(vPerp));
          const minLeadPhi = Math.asin(Math.min(0.92, halfSpread / rPerp));
          const effPhiMag = Math.max(Math.abs(phi), minLeadPhi);
          const effPhi = activeOnPort ? -effPhiMag : effPhiMag;
          const activeTargetClew = rotAroundAxis3D(clewReef, tack, luffAxis, effPhi);
          const dzCar = -car * Math.min(0.26, fLen * 0.032);
          const tunedTargetClew = vec3(
            activeTargetClew.x,
            activeTargetClew.y,
            Math.max(dynLeadZ + 0.32, activeTargetClew.z + dzCar),
          );
          const activeLen = Math.max(0.4, v3Len(v3Sub(tunedTargetClew, activeLead)));
          const lazyLen = activeLen + 3.2 * halfSpread + 3.0;
          cables.push(
            {
              corner: clewCorner,
              anchor: portLead,
              restLen: activeOnPort ? activeLen : lazyLen,
              bilateral: false,
              compliance: 1.2e-6,
            },
            {
              corner: clewCorner,
              anchor: stbdLead,
              restLen: activeOnPort ? lazyLen : activeLen,
              bilateral: false,
              compliance: 1.2e-6,
            },
          );
        } else {
          // Centerline deck traveler
          const travAnchor = vec3(travX, luffY, travZ);
          const sheetLen = Math.max(0.38, v3Len(v3Sub(targetClew, travAnchor)));
          cables.push({
            corner: clewCorner,
            anchor: travAnchor,
            restLen: sheetLen,
            bilateral: false,
            compliance: 1.2e-6,
          });
        }

        // Boom Vang / Kicker (yaw-invariant along luffAxis on all Bermudan boomed triangles, mast or stay!)
        if (s.hasBoom && luffMount !== 'flying' && sailCut === 'triangle') {
          const deckZAtTack = luffMount === 'mast' ? deckZAtMast : sampler.deckZAt(tack.x, luffY);
          cables.push(computeBoomVangCable(tack, clewReef, luffAxis, deckZAtTack, vangFrac));
        }

        // 2c. Optional Upper Spar (Gaff / Sprit) OR Sparless Flying Peak Halyard (Fisherman!)
        if (sailCut === 'quad' && peakBase) {
          const peakReef = v3Lerp(tack, peakBase, reefScale);
          if (headSpar === 'gaff') {
            const gaffSparLen = v3Len(v3Sub(peakReef, headPos));
            const peakHalAnchor = vec3(head.x, luffY, Math.max(mast.top.z, peakReef.z + 2.4));
            const peakHalLen = v3Len(v3Sub(peakReef, peakHalAnchor)) + 0.08;
            const easeRad = Math.abs(phi);
            const gaffEaseRad = Math.min(Math.PI * 0.48, easeRad + twistRad);
            const targetPeak = rotAroundAxis3D(peakReef, tack, luffAxis, -gaffEaseRad);
            const vangAnchor = vec3(travX - 0.25, luffY, travZ);
            const vangLen = Math.max(0.5, v3Len(v3Sub(targetPeak, vangAnchor)));
            cables.push(
              { corner: 'leechHead', anchor: headPos, restLen: gaffSparLen, bilateral: true, compliance: 2e-7 },
              { corner: 'leechHead', anchor: peakHalAnchor, restLen: peakHalLen, bilateral: false, compliance: 6e-7 },
              { corner: 'leechHead', anchor: vangAnchor, restLen: vangLen, bilateral: false, compliance: 1.5e-6 },
            );
          } else if (headSpar === 'sprit') {
            const spritLen = v3Len(v3Sub(peakReef, snotterPt));
            const peakHalAnchor = vec3(head.x, luffY, Math.max(mast.top.z, peakReef.z + 1.8));
            const peakHalLen = v3Len(v3Sub(peakReef, peakHalAnchor)) + 0.10;
            const easeRad = Math.abs(phi);
            const peakEaseRad = Math.min(Math.PI * 0.48, easeRad + twistRad);
            const targetPeak = rotAroundAxis3D(peakReef, tack, luffAxis, -peakEaseRad);
            const vangAnchor = vec3(travX - 0.25, luffY, travZ);
            const vangLen = Math.max(0.5, v3Len(v3Sub(targetPeak, vangAnchor)));
            cables.push(
              { corner: 'leechHead', anchor: snotterPt, restLen: spritLen, bilateral: true, compliance: 2e-7 },
              { corner: 'leechHead', anchor: peakHalAnchor, restLen: peakHalLen, bilateral: false, compliance: 6e-7 },
              { corner: 'leechHead', anchor: vangAnchor, restLen: vangLen, bilateral: false, compliance: 1.5e-6 },
            );
          } else {
            // Sparless 4-sided sail (e.g. Fisherman Staysail): flying peak halyard to masthead!
            // Uses independent peakTrimGroupId when assigned, or follows clew sheet + twistRad when shared.
            let targetPeak: Vec3;
            if (s.peakTrimGroupId) {
              const peakDeg = readGroupAngleDeg(trim, s.peakTrimGroupId, compiledKind);
              const peakTheta = -(peakDeg * Math.PI) / 180;
              const peakPhi = luffRotAngleForAzimuth(v3Sub(peakReef, tack), luffAxis, peakTheta);
              targetPeak = rotAroundAxis3D(peakReef, tack, luffAxis, peakPhi);
            } else {
              const phiSign = Math.abs(theta) > 1e-6 ? Math.sign(theta) : (isLeewardPort(sheetDeg, trim) ? -1 : 1);
              targetPeak = rotAroundAxis3D(peakReef, tack, luffAxis, phi + phiSign * twistRad);
            }
            const peakHalLen = Math.max(0.35, v3Len(v3Sub(targetPeak, peakHalyardMastAnchor)));
            cables.push({
              corner: 'leechHead',
              anchor: peakHalyardMastAnchor,
              restLen: peakHalLen,
              bilateral: false,
              compliance: 9.0e-7,
            });
          }
        }

        return { cables };
      };

      // 3. Data-driven attachment spec (enables any combination of luffMount x sailCut x spars!)
      const sparTracks: SailAttachmentSpec['sparTracks'] = [];
      if (headSpar === 'gaff') {
        sparTracks.push({ edge: 'head', looseMaxSag: 0.0 });
      }
      if (s.hasBoom && !(sailCut === 'highClew' && highClewRow > 0)) {
        sparTracks.push({
          edge: 'foot',
          looseMaxSag: Math.max(0.12, footLen * (sailCut === 'triangle' ? 0.065 : 0.06)),
        });
      }
      const isQuad = sailCut === 'quad';
      const isLargeSail = Math.sqrt(Math.max(0.5, draftInfos[i].approxArea)) > 6.5;
      const highClewBoard: SailAttachmentSpec['headboardEdge'] =
        highClewRow === nv ? 'foot' : highClewRow === 0 ? 'head' : 'both';
      const cornerMassKg: SailAttachmentSpec['cornerMassKg'] = {
        leechFoot:
          sailCut === 'highClew' && highClewRow > 0
            ? 0
            : s.hasBoom
              ? isLargeSail ? 12.0 : 2.2
              : isLargeSail ? 2.5 : 0.7,
        clew: s.hasBoom ? (isLargeSail ? 12.0 : 2.2) : isLargeSail ? 2.5 : 0.7,
        leechHead: headSpar === 'gaff' || headSpar === 'sprit' ? (isLargeSail ? 8.0 : 1.4) : 0,
      };
      const attachment: SailAttachmentSpec = {
        pinnedEdges: luffMount === 'flying' ? [] : ['luff'],
        pinnedCorners: luffMount === 'flying' ? ['luffHead', 'luffFoot'] : [],
        sparTracks,
        lraMode: luffMount === 'flying' ? 'fromPinnedCorners' : 'fromLuff',
        loadRouteMode: isQuad ? 'clewAndPeak' : 'clew',
        cornerMassKg,
        riggedCorners: isQuad ? ['leechFoot', 'leechHead'] : [clewCorner],
        reversibleEdges: false,
        bellyMode: 'lateral',
        stretchCompliance: luffMount === 'flying' ? 5.5e-6 : 4.2e-6,
        headboardEdge: sailCut === 'triangle' ? 'head' : sailCut === 'highClew' ? highClewBoard : 'none',
        clewVFrac: sailCut === 'highClew' ? highClewVFrac : undefined,
      };

      sailSpecs.push({
        id: s.id,
        name: s.name,
        kind: compiledKind,
        nu,
        nv,
        camberRatio,
        draftPos,
        twistRad,
        arealDensityKgM2,
        battenFracs: luffMount === 'flying' ? undefined : battenFracs,
        attachment,
        trimGroupId: s.trimGroupId,
        evalCorners,
        evalRigging,
      });

      // 4. Optional articulated 3D spars (Boom, Gaff, Sprit) — retain exact unreefed length when reefing or doused!
      const sparBaseR = clamp(mast.bp.baseRadius * 0.52, 0.035, 0.16);
      if (s.hasBoom) {
        const boomR = luffMount === 'stay' ? sparBaseR * 0.85 : sparBaseR;
        const fullBoomLen = v3Len(v3Sub(clewBase, tack));
        sparDefs.push({
          kind: 'boom',
          sailIndex: i,
          mast,
          sailBp: s,
          evalStatic: (trim) => {
            const c = evalCorners(trim);
            const clewPt = c.leechClew ?? (sailCut === 'highClew' && highClewRow === nv ? c.leechHead : c.leechFoot);
            return {
              p0: c.luffFoot,
              p1: extendSparToLength(c.luffFoot, clewPt, fullBoomLen),
              r0: boomR,
              r1: boomR * 0.74,
            };
          },
          trackLiveCorners: {
            startCorner: 'luffFoot',
            endCorner: sailCut === 'highClew' ? 'clew' : 'leechFoot',
            fullLength: fullBoomLen,
            r0: boomR,
            r1: boomR * 0.74,
          },
        });
      }
      if (headSpar === 'gaff') {
        const gaffR = sparBaseR * 0.82;
        const fullGaffLen = peakBase ? v3Len(v3Sub(peakBase, head)) : Math.max(1.0, s.headLength);
        sparDefs.push({
          kind: 'gaff',
          sailIndex: i,
          mast,
          sailBp: s,
          evalStatic: (trim) => {
            const c = evalCorners(trim);
            return {
              p0: c.luffHead,
              p1: extendSparToLength(c.luffHead, c.leechHead, fullGaffLen),
              r0: gaffR,
              r1: gaffR * 0.7,
            };
          },
          trackLiveCorners: {
            startCorner: 'luffHead',
            endCorner: 'leechHead',
            fullLength: fullGaffLen,
            r0: gaffR,
            r1: gaffR * 0.7,
          },
        });
      } else if (headSpar === 'sprit') {
        const spritR = clamp(mast.bp.baseRadius * 0.48, 0.035, 0.13);
        const fullSpritLen = peakBase ? v3Len(v3Sub(peakBase, snotterPt)) : Math.max(1.5, s.headLength);
        sparDefs.push({
          kind: 'sprit',
          sailIndex: i,
          mast,
          sailBp: s,
          evalStatic: (trim) => {
            const c = evalCorners(trim);
            return {
              p0: snotterPt,
              p1: extendSparToLength(snotterPt, c.leechHead, fullSpritLen),
              r0: spritR,
              r1: spritR * 0.65,
            };
          },
          trackLiveCorners: {
            startCorner: 'snotter',
            endCorner: 'leechHead',
            snotterPt,
            fullLength: fullSpritLen,
            r0: spritR,
            r1: spritR * 0.65,
          },
        });
      }
    } else if (s.kind === 'lateen') {
      // Lateen Sail: long canted diagonal yard pivoted near mast halyard!
      // Entire luff edge (u = 0) runs along the diagonal yard from low forward tack to high aft peak!
      const halyardFrac = clamp(s.zHeadFrac, 0.42, 0.94);
      const pHalyard = mast.pointAtFrac(halyardFrac);
      const yardLen = Math.max(2.5, s.footLength);
      const tiltRad = (clamp(s.peakAngleDeg, 20, 60) * Math.PI) / 180;
      const fwdFrac = clamp(s.balanceFrac, 0.25, 0.52);
      const fwdLen = yardLen * fwdFrac;
      const aftLen = yardLen * (1 - fwdFrac);
      const yOffsetYard = mast.radiusAtFrac(halyardFrac) + 0.14; // Clear of mast side!

      // Base diagonal yard along X-Z plane (rotated smoothly around mast by sheet angle!)
      const tackBase = vec3(
        pHalyard.x + Math.cos(tiltRad) * fwdLen,
        mastY,
        Math.max(deckZAtMast + 0.5, pHalyard.z - Math.sin(tiltRad) * fwdLen),
      );
      const peakBase = vec3(
        pHalyard.x - Math.cos(tiltRad) * aftLen,
        mastY,
        pHalyard.z + Math.sin(tiltRad) * aftLen,
      );
      const clewBase = vec3(
        pHalyard.x - Math.cos(tiltRad) * aftLen * 0.78,
        mastY,
        Math.max(deckZAtMast + 0.65, tackBase.z + 0.15),
      );
      const pivotX = pHalyard.x;
      const yardAnchor = v3Lerp(tackBase, peakBase, fwdFrac);
      const travX = clamp(clewBase.x - 0.35, -sampler.length * 0.48, sampler.length * 0.45);
      const travZ = Math.max(0.4, sampler.deckZAt(travX, mastY));

      const evalCorners = (trim: SailTrimState) => {
        const sheetDeg = readGroupAngleDeg(trim, s.trimGroupId, 'lateen');
        const reef = readSailReef(trim, s.id, s.trimGroupId);
        // Lateen yard pivots around mast (~65% of sheet angle so yard swings smoothly out to leeward)
        const thetaClew = -(sheetDeg * Math.PI) / 180;
        const thetaYard = thetaClew * 0.68;
        const leeY = (isLeewardPort(sheetDeg, trim) ? 1 : -1) * yOffsetYard;
        const reefScale = 1 - 0.55 * reef;

        const tackReef = v3Lerp(yardAnchor, tackBase, reefScale);
        const peakReef = v3Lerp(yardAnchor, peakBase, reefScale);
        const clewReef = v3Lerp(tackReef, clewBase, 0.3 + 0.7 * reefScale);

        const tackRot = rotAroundAxisZ(vec3(tackReef.x, mastY + leeY, tackReef.z), pivotX, mastY, thetaYard);
        const peakRot = rotAroundAxisZ(vec3(peakReef.x, mastY + leeY, peakReef.z), pivotX, mastY, thetaYard);
        const clewRot = rotAroundAxisZ(clewReef, pivotX, mastY, thetaClew);
        const tipVec = v3Scale(v3Sub(clewRot, tackRot), 0.065);
        const leechHead = v3Add(peakRot, vec3(tipVec.x, tipVec.y, -0.05));

        return { luffFoot: tackRot, leechFoot: clewRot, leechHead, luffHead: peakRot };
      };

      const evalRigging = (trim: SailTrimState) => {
        const sheetDeg = readGroupAngleDeg(trim, s.trimGroupId, 'lateen');
        const reef = readSailReef(trim, s.id, s.trimGroupId);
        const thetaClew = -(sheetDeg * Math.PI) / 180;
        const reefScale = 1 - 0.55 * reef;
        const tackReef = v3Lerp(yardAnchor, tackBase, reefScale);
        const clewReef = v3Lerp(tackReef, clewBase, 0.3 + 0.7 * reefScale);
        const targetClew = rotAroundAxisZ(clewReef, pivotX, mastY, thetaClew);
        const travAnchor = vec3(travX, mastY, travZ);
        const sheetLen = Math.max(0.45, v3Len(v3Sub(targetClew, travAnchor)));
        // Light topping/vang control from masthead to prevent clew drop in calm air
        const liftAnchor = vec3(pHalyard.x, mastY, mast.top.z);
        const liftLen = v3Len(v3Sub(clewReef, liftAnchor)) + 0.35;
        return {
          cables: [
            { corner: 'leechFoot' as const, anchor: travAnchor, restLen: sheetLen, bilateral: false, compliance: 1.2e-6 },
            { corner: 'leechFoot' as const, anchor: liftAnchor, restLen: liftLen, bilateral: false, compliance: 1.2e-6 },
          ],
        };
      };

      sailSpecs.push({
        id: s.id,
        name: s.name,
        kind: 'lateen',
        nu,
        nv,
        camberRatio,
        draftPos,
        twistRad,
        arealDensityKgM2,
        battenFracs,
        attachment: {
          pinnedEdges: ['luff'],
          sparTracks: [],
          lraMode: 'fromLuff',
          loadRouteMode: 'clew',
          riggedCorners: ['leechFoot'],
          reversibleEdges: false,
          bellyMode: 'lateral',
        },
        trimGroupId: s.trimGroupId,
        evalCorners,
        evalRigging,
      });

      const yardR = clamp(mast.bp.baseRadius * 0.52, 0.035, 0.14);
      sparDefs.push({
        kind: 'lateenYard',
        sailIndex: i,
        mast,
        sailBp: s,
        evalStatic: (trim) => {
          const c = evalCorners(unreefedTrimForSail(trim, s.id, s.trimGroupId));
          return { p0: c.luffFoot, p1: c.luffHead, r0: yardR, r1: yardR * 0.55 };
        },
      });
    } else {
      // Chinese Junk Sail (Balanced Full-Battened Lug):
      // Balanced forward of mast (~balanceFrac), pinned along upper tilting yard + forward tack parrel,
      // rigid lower boom + 3..6 stiff full-length battens!
      const pFootMast = mast.pointAtFrac(zF);
      const pHeadMast = mast.pointAtFrac(zH);
      const footLen = Math.max(1.5, s.footLength);
      const headLen = Math.max(1.2, s.headLength);
      const bal = clamp(s.balanceFrac, 0.12, 0.42);
      const headTiltRad = (clamp(s.peakAngleDeg, 0, 32) * Math.PI) / 180;
      const yClear = mast.radiusAtFrac(0.5 * (zF + zH)) + 0.12;
      const pivotX = 0.5 * (pFootMast.x + pHeadMast.x);

      const tackBase = vec3(pFootMast.x + footLen * bal, mastY, pFootMast.z);
      const clewBase = vec3(pFootMast.x - footLen * (1 - bal), mastY, pFootMast.z + 0.1);
      const luffHeadBase = vec3(pHeadMast.x + headLen * bal, mastY, pHeadMast.z);
      const leechHeadBase = vec3(
        pHeadMast.x - headLen * (1 - bal) * Math.cos(headTiltRad),
        mastY,
        pHeadMast.z + headLen * (1 - bal) * Math.sin(headTiltRad),
      );
      const travX = clamp(clewBase.x - 0.3, -sampler.length * 0.48, sampler.length * 0.45);
      const travZ = Math.max(0.4, sampler.deckZAt(travX, mastY));

      const evalCorners = (trim: SailTrimState) => {
        const sheetDeg = readGroupAngleDeg(trim, s.trimGroupId, 'junk');
        const reef = readSailReef(trim, s.id, s.trimGroupId);
        const theta = -(sheetDeg * Math.PI) / 180;
        const thetaSign = Math.abs(theta) > 1e-6 ? Math.sign(theta) : (isLeewardPort(sheetDeg, trim) ? -1 : 1);
        const thetaHead = theta + thetaSign * twistRad;
        const leeY = (isLeewardPort(sheetDeg, trim) ? 1 : -1) * yClear;
        const reefScale = 1 - 0.62 * reef;

        const lhReef = v3Lerp(tackBase, luffHeadBase, reefScale);
        const phReef = v3Lerp(clewBase, leechHeadBase, reefScale);

        const lf = rotAroundAxisZ(vec3(tackBase.x, mastY + leeY, tackBase.z), pivotX, mastY, theta);
        const tf = rotAroundAxisZ(vec3(clewBase.x, mastY + leeY, clewBase.z), pivotX, mastY, theta);
        const lh = rotAroundAxisZ(vec3(lhReef.x, mastY + leeY, lhReef.z), pivotX, mastY, thetaHead);
        const th = rotAroundAxisZ(vec3(phReef.x, mastY + leeY, phReef.z), pivotX, mastY, thetaHead);
        return { luffFoot: lf, leechFoot: tf, leechHead: th, luffHead: lh };
      };

      const evalRigging = (trim: SailTrimState) => {
        const c = evalCorners(trim);
        const boomLen = v3Len(v3Sub(c.leechFoot, c.luffFoot));
        const travAnchor = vec3(travX, mastY, travZ);
        const sheetLen = Math.max(0.4, v3Len(v3Sub(c.leechFoot, travAnchor)));
        const topLiftAnchor = vec3(pHeadMast.x, mastY, Math.max(mast.top.z, c.leechHead.z + 1.0));
        const topLiftLen = v3Len(v3Sub(c.leechFoot, topLiftAnchor)) + 0.12;
        return {
          cables: [
            { corner: 'leechFoot' as const, anchor: c.luffFoot, restLen: boomLen, bilateral: true, compliance: 2e-7 },
            { corner: 'leechFoot' as const, anchor: topLiftAnchor, restLen: topLiftLen, bilateral: false, compliance: 6e-7 },
            { corner: 'leechFoot' as const, anchor: travAnchor, restLen: sheetLen, bilateral: false, compliance: 1.2e-6 },
          ],
        };
      };

      const junkBattens = buildBattenFracs(Math.max(3, s.battenCount));
      sailSpecs.push({
        id: s.id,
        name: s.name,
        kind: 'junk',
        nu,
        nv,
        camberRatio,
        draftPos,
        twistRad,
        arealDensityKgM2,
        battenFracs: junkBattens,
        attachment: {
          pinnedEdges: ['head'],
          pinnedCorners: ['luffFoot'],
          sparTracks: [{ edge: 'foot', looseMaxSag: Math.max(0.05, footLen * 0.025) }],
          lraMode: 'fromHead',
          loadRouteMode: 'clew',
          riggedCorners: ['leechFoot'],
          reversibleEdges: false,
          bellyMode: 'lateral',
        },
        trimGroupId: s.trimGroupId,
        evalCorners,
        evalRigging,
      });

      const sparR = clamp(mast.bp.baseRadius * 0.45, 0.035, 0.12);
      const fullJunkYardLen = v3Len(v3Sub(leechHeadBase, luffHeadBase));
      const fullJunkBoomLen = v3Len(v3Sub(clewBase, tackBase));
      sparDefs.push(
        {
          kind: 'junkYard',
          sailIndex: i,
          mast,
          sailBp: s,
          evalStatic: (trim) => {
            const c = evalCorners(trim);
            const parrel = v3Lerp(c.luffHead, c.leechHead, bal);
            const d = v3Sub(c.leechHead, c.luffHead);
            const dLen = v3Len(d);
            const dir = dLen > 1e-4 ? v3Scale(d, 1 / dLen) : vec3(-1, 0, 0);
            return {
              p0: v3Sub(parrel, v3Scale(dir, fullJunkYardLen * bal)),
              p1: v3Add(parrel, v3Scale(dir, fullJunkYardLen * (1 - bal))),
              r0: sparR,
              r1: sparR * 0.78,
            };
          },
        },
        {
          kind: 'junkBoom',
          sailIndex: i,
          mast,
          sailBp: s,
          evalStatic: (trim) => {
            const c = evalCorners(trim);
            return {
              p0: c.luffFoot,
              p1: extendSparToLength(c.luffFoot, c.leechFoot, fullJunkBoomLen),
              r0: sparR,
              r1: sparR * 0.8,
            };
          },
          trackLiveCorners: {
            startCorner: 'luffFoot',
            endCorner: 'leechFoot',
            fullLength: fullJunkBoomLen,
            r0: sparR,
            r1: sparR * 0.8,
          },
        },
      );
    }
  }

  // Build collision capsules (masts + optional spreaders + bowsprit, capped cleanly at 32 for SailClothGPU)
  const buildCapsules = (_trim: SailTrimState): RigCapsule[] => {
    const caps: RigCapsule[] = [];
    for (const m of mastList) {
      caps.push({ p0: m.base, p1: m.top, radius: m.bp.baseRadius + 0.03 });
      if (m.bp.spreaders && m.bp.height > 8 && caps.length < 28) {
        const sp1 = m.pointAtFrac(0.45);
        const w1 = Math.min(2.2, m.bp.height * 0.09);
        caps.push({ p0: vec3(sp1.x, sp1.y - w1, sp1.z), p1: vec3(sp1.x, sp1.y + w1, sp1.z), radius: 0.05 });
      }
    }
    if (bowsprit.enabled && caps.length < 32) {
      caps.push({ p0: bowsprit.base, p1: bowsprit.tip, radius: bowsprit.radius + 0.02 });
    }
    return caps.slice(0, 32);
  };

  const resolveSparEndpoint = (
    sd: SparDef,
    trim: SailTrimState,
    livePositions?: Float32Array,
    clothTopo?: SailClothTopology,
  ): { p0: Vec3; p1: Vec3; r0: number; r1: number } => {
    if (
      livePositions &&
      clothTopo &&
      sd.trackLiveCorners &&
      sd.sailIndex < clothTopo.sails.length &&
      clothTopo.sails[sd.sailIndex].vertCount > 0
    ) {
      const sr = clothTopo.sails[sd.sailIndex];
      const tc = sd.trackLiveCorners;
      const p0 =
        tc.startCorner === 'snotter' && tc.snotterPt
          ? tc.snotterPt
          : (() => {
              const idx = (tc.startCorner === 'luffFoot' ? sr.vLuffFoot : sr.vLuffHead) * 3;
              return vec3(livePositions[idx], livePositions[idx + 1], livePositions[idx + 2]);
            })();
      const eIdx =
        (tc.endCorner === 'clew'
          ? sr.vClew
          : tc.endCorner === 'leechFoot'
            ? sr.vLeechFoot
            : sr.vLeechHead) * 3;
      const rawP1 = vec3(livePositions[eIdx], livePositions[eIdx + 1], livePositions[eIdx + 2]);
      const p1 = tc.fullLength !== undefined ? extendSparToLength(p0, rawP1, tc.fullLength) : rawP1;
      return { p0, p1, r0: tc.r0, r1: tc.r1 };
    }
    return sd.evalStatic(trim);
  };

  const evalSparSegments = (
    trim: SailTrimState,
    livePositions?: Float32Array,
    clothTopo?: SailClothTopology,
  ) =>
    sparDefs.map((sd) => {
      const seg = resolveSparEndpoint(sd, trim, livePositions, clothTopo);
      return {
        kind: sd.kind,
        sailId: sd.sailBp.id,
        p0: seg.p0,
        p1: seg.p1,
        length: v3Len(v3Sub(seg.p1, seg.p0)),
      };
    });

  // Build 3D visual spar mesh (masts, spreaders, bowsprit, yards, live-tracked booms/gaffs/sprits!)
  const buildSpars = (
    trim: SailTrimState,
    livePositions?: Float32Array,
    clothTopo?: SailClothTopology,
  ): SimpleVisualMesh => {
    const positions: number[] = [];
    const normals: number[] = [];
    const indices: number[] = [];

    for (const m of mastList) {
      appendTaperedSpar(positions, normals, indices, m.base, m.top, m.bp.baseRadius, m.bp.baseRadius * 0.42);
      if (m.bp.spreaders && m.bp.height > 7) {
        const sp1 = m.pointAtFrac(0.44);
        const w1 = Math.min(2.2, m.bp.height * 0.09);
        appendTaperedSpar(
          positions,
          normals,
          indices,
          vec3(sp1.x, sp1.y - w1, sp1.z),
          vec3(sp1.x, sp1.y + w1, sp1.z),
          0.035,
          0.035,
          6,
        );
        if (m.bp.height > 13) {
          const sp2 = m.pointAtFrac(0.72);
          const w2 = w1 * 0.72;
          appendTaperedSpar(
            positions,
            normals,
            indices,
            vec3(sp2.x, sp2.y - w2, sp2.z),
            vec3(sp2.x, sp2.y + w2, sp2.z),
            0.03,
            0.03,
            6,
          );
        }
      }
    }

    if (bowsprit.enabled) {
      appendTaperedSpar(positions, normals, indices, bowsprit.base, bowsprit.tip, bowsprit.radius, bowsprit.radius * 0.45);
    }

    for (const sd of sparDefs) {
      const seg = resolveSparEndpoint(sd, trim, livePositions, clothTopo);
      appendTaperedSpar(positions, normals, indices, seg.p0, seg.p1, seg.r0, seg.r1);
    }

    return {
      positions: new Float32Array(positions),
      normals: new Float32Array(normals),
      indices: new Uint32Array(indices),
    };
  };

  // Geometry-derived Rig Mass & Windage (solves A19!)
  const matSpec = HULL_MATERIAL_SPECS[bp.hull.material];
  const sparDensity = matSpec.sparDensityKgM3;
  let totalRigMassKg = 0;
  let massX = 0, massY = 0, massZ = 0;
  let windArea = 0;
  let windMomentZ = 0;
  let minRx = Infinity, maxRx = -Infinity;
  let minRy = Infinity, maxRy = -Infinity;
  let minRz = Infinity, maxRz = -Infinity;

  const accumSparPhys = (p0: Vec3, p1: Vec3, r0: number, r1: number, weightMult = 1.35) => {
    const len = v3Len(v3Sub(p1, p0));
    if (len < 0.05) return;
    const rAvg = 0.5 * (r0 + r1);
    const vol = Math.PI * rAvg * rAvg * len;
    const mKg = vol * sparDensity * weightMult;
    const mid = v3Lerp(p0, p1, 0.5);
    totalRigMassKg += mKg;
    massX += mKg * mid.x;
    massY += mKg * mid.y;
    massZ += mKg * mid.z;

    const projArea = 2 * rAvg * len * 1.4; // includes shrouds/stays/blocks windage
    windArea += projArea;
    windMomentZ += projArea * Math.max(0.5, mid.z);

    minRx = Math.min(minRx, p0.x, p1.x);
    maxRx = Math.max(maxRx, p0.x, p1.x);
    minRy = Math.min(minRy, p0.y, p1.y);
    maxRy = Math.max(maxRy, p0.y, p1.y);
    minRz = Math.min(minRz, p0.z, p1.z);
    maxRz = Math.max(maxRz, p0.z, p1.z);
  };

  const neutralTrim = previewTrim ?? createInitialBlueprintTrim(bp, 0);
  for (const m of mastList) {
    accumSparPhys(m.base, m.top, m.bp.baseRadius, m.bp.baseRadius * 0.42, 1.45);
  }
  if (bowsprit.enabled) {
    accumSparPhys(bowsprit.base, bowsprit.tip, bowsprit.radius, bowsprit.radius * 0.45, 1.3);
  }
  for (const sd of sparDefs) {
    const st = sd.evalStatic(neutralTrim);
    accumSparPhys(st.p0, st.p1, st.r0, st.r1, 1.2);
  }
  const standingStays = Array.from(stayMap.entries()).map(([id, st]) => {
    accumSparPhys(st.p0, st.p1, 0.014, 0.014, 1.0);
    return { id, p0: st.p0, p1: st.p1 };
  });

  const rigWindageArea = Math.max(0.4, windArea);
  const rigWindageZ = windArea > 0.05 ? windMomentZ / windArea : Math.max(0.8, sampler.freeboard);

  const sailPlan: VesselSailPlan = {
    rigStyle: sailSpecs.length > 0 ? 'custom' : 'none',
    sails: sailSpecs,
    rigWindageArea,
    rigWindageZ,
    buildSpars,
    buildCapsules,
    standingStays,
  };

  const initialSailMesh = buildSailMesh(sailPlan, neutralTrim, 2);
  const initialSpars = buildSpars(neutralTrim, initialSailMesh.positions, initialSailMesh.clothTopology);

  // Add canvas weight to total rig mass & compute exact area-weighted 3D Center of Effort (CE)
  let ceXAcc = 0, ceYAcc = 0, ceZAcc = 0;
  let totalAreaCalc = 0;
  const sailPreviewCorners = new Map<
    string,
    { luffFoot: Vec3; leechFoot: Vec3; leechHead: Vec3; luffHead: Vec3; leechClew?: Vec3 }
  >();

  for (let i = 0; i < sailSpecs.length; i++) {
    const sp = sailSpecs[i];
    const c = sp.evalCorners(neutralTrim);
    sailPreviewCorners.set(sp.id, c);
    // Fan polygon (4-gon or 5-gon with bent high-clew apex) from luffFoot for exact area & 3D centroid
    const ring = c.leechClew
      ? [c.leechFoot, c.leechClew, c.leechHead, c.luffHead]
      : [c.leechFoot, c.leechHead, c.luffHead];
    let area = 0;
    let cxAcc = 0, cyAcc = 0, czAcc = 0;
    for (let t = 0; t + 1 < ring.length; t++) {
      const p1 = ring[t];
      const p2 = ring[t + 1];
      const triArea = 0.5 * v3Len(v3Cross(v3Sub(p1, c.luffFoot), v3Sub(p2, c.luffFoot)));
      area += triArea;
      cxAcc += triArea * ((c.luffFoot.x + p1.x + p2.x) / 3);
      cyAcc += triArea * ((c.luffFoot.y + p1.y + p2.y) / 3);
      czAcc += triArea * ((c.luffFoot.z + p1.z + p2.z) / 3);
    }
    const cent = area > 1e-5 ? vec3(cxAcc / area, cyAcc / area, czAcc / area) : c.luffFoot;
    totalAreaCalc += area;
    ceXAcc += area * cent.x;
    ceYAcc += area * cent.y;
    ceZAcc += area * cent.z;

    const canvasKg = area * (sp.arealDensityKgM2 ?? 0.45) * 1.4; // canvas + boltropes + blocks
    totalRigMassKg += canvasKg;
    massX += canvasKg * cent.x;
    massY += canvasKg * cent.y;
    massZ += canvasKg * cent.z;
  }

  const ceLocal =
    totalAreaCalc > 1e-4
      ? vec3(ceXAcc / totalAreaCalc, ceYAcc / totalAreaCalc, ceZAcc / totalAreaCalc)
      : vec3(0, 0, sampler.freeboard + 2);

  const rigCenter =
    totalRigMassKg > 1e-3
      ? vec3(massX / totalRigMassKg, massY / totalRigMassKg, massZ / totalRigMassKg)
      : vec3(0, 0, sampler.freeboard + 1);
  const rigSize =
    Number.isFinite(minRx)
      ? vec3(
          Math.max(0.8, maxRx - minRx),
          Math.max(0.5, maxRy - minRy),
          Math.max(1.5, maxRz - minRz),
        )
      : vec3(1, 0.4, 2);

  // Compute exact GPU budget report
  const topo = initialSailMesh.clothTopology;
  const vlmPanels = initialSailMesh.panels.length;
  const clothVerts = topo ? topo.vertCount : 0;
  const tePanels = initialSailMesh.panels.filter((p) => p.isTrailingEdge).length;
  const wakeRings = tePanels * 5;
  const cables = topo ? topo.cables.length : 0;
  const capsules = topo ? topo.capsules.length : 0;
  const packedVec4 = topo
    ? topo.cstTris.length * 3 +
      topo.distConstraints.length * 2 +
      Math.min(64, Math.max(1, cables)) * 2 +
      topo.sparTracks.reduce((acc, t) => acc + t.vertIndices.length * 2, 0) +
      Math.min(32, Math.max(1, capsules + 4)) * 2 +
      clothVerts
    : 0;

  const warnings: string[] = [];
  if (hullTriCount > 3600) warnings.push(`Hull triangles (${hullTriCount}) near GPU cap (4096).`);
  if (vlmPanels > 256) warnings.push(`VLM sail panels (${vlmPanels}) exceed GPU cap (256).`);
  if (clothVerts > 1280) warnings.push(`Cloth vertices (${clothVerts}) exceed GPU cap (1280).`);
  if (cables > 64) warnings.push(`Running rigging cables (${cables}) exceed GPU cap (64) — remove or combine sails.`);
  if (capsules > 32) warnings.push(`Rig capsules (${capsules}) exceed GPU cap (32).`);
  if (packedVec4 > 16384) warnings.push(`Cloth constraint buffer (${packedVec4}) exceeds GPU cap (16384).`);

  const mastEndpoints = new Map<string, { base: Vec3; top: Vec3; radius: number }>();
  for (const m of mastList) {
    mastEndpoints.set(m.bp.id, { base: m.base, top: m.top, radius: m.bp.baseRadius });
  }

  return {
    sailPlan,
    initialTrim: neutralTrim,
    initialSailMesh,
    initialSpars,
    rigMass: {
      totalRigMassKg,
      rigCenter,
      rigSize,
    },
    totalSailArea: initialSailMesh.totalArea,
    ceLocal,
    budget: {
      hullTris: hullTriCount,
      maxHullTris: 4096,
      vlmPanels,
      maxVlmPanels: 256,
      clothVerts,
      maxClothVerts: 1280,
      wakeRings,
      maxWakeRings: 384,
      cables,
      maxCables: 64,
      capsules,
      maxCapsules: 32,
      packedVec4,
      maxPackedVec4: 16384,
      warnings,
    },
    mastEndpoints,
    stayEndpoints: stayMap,
    sailPreviewCorners,
    evalSparSegments,
  };
}

/**
 * Create a clean initial SailTrimState populated with all trim groups in the blueprint.
 */
export function createInitialBlueprintTrim(
  bp: VesselBlueprint,
  previewSheetDeg = 0,
  previewBraceDeg = 0,
): SailTrimState {
  const base = defaultSailTrim();
  const groupAnglesDeg: Record<string, number> = {};
  const groupVangFrac: Record<string, number> = {};
  const groupJibCarFrac: Record<string, number> = {};
  const sailReefFrac: Record<string, number> = {};
  for (const g of bp.trimGroups) {
    groupAnglesDeg[g.id] = g.controlKind === 'brace' ? previewBraceDeg : previewSheetDeg;
    if (g.controlKind === 'sheet') {
      groupVangFrac[g.id] = base.vangFrac ?? 0.75;
      groupJibCarFrac[g.id] = base.jibCarFrac ?? 0;
    }
  }
  for (const s of bp.sails) {
    sailReefFrac[s.id] = 0;
  }
  return {
    ...base,
    yardBraceDeg: previewBraceDeg,
    mainSheetDeg: previewSheetDeg,
    jibSheetDeg: previewSheetDeg,
    reefFrac: 0,
    camberSign: previewSheetDeg < 0 ? -1 : 1,
    groupAnglesDeg,
    groupVangFrac,
    groupJibCarFrac,
    sailReefFrac,
  };
}

/**
 * Generalized multi-group Auto-Trim (A18): computes physically optimal target angles for EVERY
 * named trim group on a custom VesselBlueprint from apparent wind angle `awaRad`.
 */
export function computeBlueprintAutoTrim(
  bp: VesselBlueprint,
  awaRad: number,
  currentReefFrac: number,
  currentSailReefFrac?: Record<string, number>,
): SailTrimState {
  const base = computeAutoSailTrim(awaRad, currentReefFrac, 'custom');
  const absAwaDeg = Math.abs((awaRad * 180) / Math.PI);
  const leeSign = awaRad >= 0 ? -1 : 1;

  const groupAnglesDeg: Record<string, number> = {};
  const groupVangFrac: Record<string, number> = {};
  const groupJibCarFrac: Record<string, number> = {};
  const sailReefFrac: Record<string, number> = {};
  for (const s of bp.sails) {
    sailReefFrac[s.id] = currentSailReefFrac?.[s.id] ?? currentReefFrac;
  }
  for (const g of bp.trimGroups) {
    if (g.controlKind === 'brace') {
      groupAnglesDeg[g.id] = base.yardBraceDeg;
    } else {
      // Check predominant sail type in this sheet group for subtle aerodynamic tuning
      const members = bp.sails.filter((s) => s.trimGroupId === g.id);
      const peakMembers = bp.sails.filter((s) => s.peakTrimGroupId === g.id);
      const isPeakOnlyGroup = members.length === 0 && peakMembers.length > 0;
      const isHeadsailGroup =
        members.length > 0 &&
        members.every(
          (m) =>
            isForeAndAftSailKind(m.kind) &&
            resolveSailClewLead(m) === 'deckFairleads' &&
            resolveSailLuffMount(m) !== 'mast',
        );
      const isSpinnakerOnly =
        members.length > 0 &&
        members.every((m) => isForeAndAftSailKind(m.kind) && resolveSailLuffMount(m) === 'flying');
      if (isPeakOnlyGroup) {
        const meanTwist =
          peakMembers.reduce((acc, m) => acc + clamp(m.twistDeg, 0, 22), 0) / peakMembers.length;
        const peakMag = clamp(Math.abs(base.mainSheetDeg) + meanTwist, 0, 78);
        groupAnglesDeg[g.id] = leeSign * peakMag;
      } else if (isSpinnakerOnly) {
        const spMag = clamp(24 + (absAwaDeg - 60) * 0.55, 22, 74);
        groupAnglesDeg[g.id] = leeSign * spMag;
      } else if (isHeadsailGroup) {
        groupAnglesDeg[g.id] = base.jibSheetDeg;
      } else {
        groupAnglesDeg[g.id] = base.mainSheetDeg;
      }
      groupVangFrac[g.id] = base.vangFrac ?? 0.75;
      groupJibCarFrac[g.id] = base.jibCarFrac ?? 0;
    }
  }

  return {
    ...base,
    groupAnglesDeg,
    groupVangFrac,
    groupJibCarFrac,
    sailReefFrac,
  };
}

/**
 * Return the list of TrimGroups that actually have at least one sail assigned (or all groups for editing).
 */
export function getActiveTrimGroups(bp: VesselBlueprint): TrimGroupBlueprint[] {
  const used = new Set<string>();
  for (const s of bp.sails) {
    used.add(s.trimGroupId);
    if (s.peakTrimGroupId) used.add(s.peakTrimGroupId);
  }
  return bp.trimGroups.filter((g) => used.has(g.id));
}

/**
 * Immutably move an item from `fromIdx` to before/after `targetIdx`.
 */
export function reorderListItem<T>(
  list: readonly T[],
  fromIdx: number,
  targetIdx: number,
  placeAfter: boolean,
): T[] {
  if (fromIdx < 0 || fromIdx >= list.length || targetIdx < 0 || targetIdx >= list.length) {
    return [...list];
  }
  const copy = [...list];
  const [moved] = copy.splice(fromIdx, 1);
  let insertIdx = targetIdx + (placeAfter ? 1 : 0);
  if (fromIdx < insertIdx) insertIdx -= 1;
  insertIdx = Math.max(0, Math.min(copy.length, insertIdx));
  copy.splice(insertIdx, 0, moved);
  return copy;
}

/**
 * Reorder `bp.trimGroups` to match the first-appearance order of channels across `bp.sails`
 * (preserving any unused channels at the end in their existing relative order), so dragging
 * sail channel assignments directly updates the live Sea Trials control channel order.
 */
export function syncTrimGroupOrderFromSails(bp: VesselBlueprint): void {
  const byId = new Map(bp.trimGroups.map((g) => [g.id, g]));
  const ordered: TrimGroupBlueprint[] = [];
  const seen = new Set<string>();
  const pushGroup = (id: string | undefined) => {
    if (!id || seen.has(id)) return;
    const g = byId.get(id);
    if (g) {
      seen.add(id);
      ordered.push(g);
    }
  };
  for (const s of bp.sails) {
    pushGroup(s.trimGroupId);
    pushGroup(s.peakTrimGroupId);
  }
  for (const g of bp.trimGroups) {
    if (!seen.has(g.id)) ordered.push(g);
  }
  bp.trimGroups = ordered;
}

/**
 * Smart factory: create a proportionally sized new MastBlueprint for the current hull.
 */
export function createDefaultMastForHull(bp: VesselBlueprint, index: number): MastBlueprint {
  const L = bp.hull.length;
  const presetsX = [0.04, 0.28, -0.28, 0.16, -0.14];
  const names = ['Mainmast', 'Foremast', 'Mizzenmast', 'Jigger Mast', 'Extra Mast'];
  const height = Math.round(clamp(L * 1.15, 7, 36) * 2) / 2;
  const baseRadius = Math.round(clamp(height * 0.011, 0.08, 0.42) * 100) / 100;
  return {
    id: `mast_${Date.now().toString(36)}_${index}`,
    name: names[index % names.length],
    xFrac: presetsX[index % presetsX.length],
    yOffset: 0,
    height,
    rakeDeg: 3,
    baseRadius,
    spreaders: height > 11,
  };
}

/**
 * Smart factory: create a proportionally sized new CustomSailBlueprint of any of the 8 sail types,
 * automatically attached to the chosen mast and an appropriate Trim Group!
 */
export function createDefaultSailForMast(
  bp: VesselBlueprint,
  kind: SailKind,
  mast: MastBlueprint,
  index: number,
  targetStayId?: string,
): CustomSailBlueprint {
  const L = bp.hull.length;
  const H = mast.height;

  const ensureGroup = (preferredKind: 'brace' | 'sheet', preferredId: string, label: string): string => {
    const exact = bp.trimGroups.find((g) => g.id === preferredId && g.controlKind === preferredKind);
    if (exact) return exact.id;
    const compat = bp.trimGroups.find((g) => g.controlKind === preferredKind);
    if (compat) return compat.id;
    const newId = `${preferredId}_${bp.trimGroups.length + 1}`;
    bp.trimGroups.push({ id: newId, name: label, controlKind: preferredKind });
    return newId;
  };

  const id = `sail_${Date.now().toString(36)}_${index}`;

  if (kind === 'square') {
    const groupId = ensureGroup('brace', 'yards_main', 'Main Yards');
    const spanW = Math.round(clamp(L * 0.46, 3.5, 19) * 2) / 2;
    return {
      id,
      name: `${mast.name} Square #${index + 1}`,
      kind: 'square',
      mastId: mast.id,
      trimGroupId: groupId,
      zFootFrac: 0.18,
      zHeadFrac: 0.46,
      footLength: spanW,
      headLength: Math.round(spanW * 0.96 * 2) / 2,
      peakAngleDeg: 0,
      balanceFrac: 0.5,
      hasBoom: false,
      tackTarget: 'bow',
      tackHeightFrac: 0.1,
      fairleadSpreadFrac: 0.65,
      camberRatio: 0.135,
      draftPos: 0.48,
      twistDeg: 3,
      arealDensityKgM2: 0.58,
      battenCount: 0,
    };
  }

  if (kind === 'jib') {
    const groupId = ensureGroup('sheet', 'headsails', 'Headsails / Jibs');
    bp.stays ??= [];
    let stay =
      (targetStayId ? bp.stays.find((st) => st.id === targetStayId) : undefined) ??
      bp.stays.find(
        (st) =>
          (st.to.kind === 'mast' && st.to.mastId === mast.id && st.from.kind !== 'mast') ||
          (st.from.kind === 'mast' && st.from.mastId === mast.id && st.to.kind !== 'mast'),
      ) ??
      bp.stays[0];
    if (!stay) {
      stay = {
        id: `stay_${Date.now().toString(36)}_${bp.stays.length}`,
        name: bp.bowsprit.enabled ? 'Bowsprit Forestay' : 'Bow Forestay',
        from: { kind: bp.bowsprit.enabled ? 'bowspritTip' : 'bow' },
        to: { kind: 'mast', mastId: mast.id, zFrac: 0.92 },
      };
      bp.stays.push(stay);
    }
    const resolvedMastId = resolveStayMastId(bp, stay, mast.id);
    const estStayFoot = (() => {
      const epX = (ep: StayEndpoint): number => {
        if (ep.kind === 'bowspritTip' && bp.bowsprit.enabled) return L * 0.5 + bp.bowsprit.length;
        if (ep.kind === 'bowspritMid' && bp.bowsprit.enabled) return L * 0.5 + bp.bowsprit.length * 0.5;
        if (ep.kind === 'deck') return ep.xFrac * L;
        if (ep.kind === 'mast') {
          const m = bp.masts.find((x) => x.id === ep.mastId);
          return (m?.xFrac ?? 0) * L;
        }
        return L * 0.48;
      };
      const dx = Math.abs(epX(stay.from) - epX(stay.to));
      if (dx > 1.0) return Math.round(clamp(dx * 0.95, 2.2, Math.max(14, L * 0.55)) * 2) / 2;
      return Math.round(clamp(L * 0.44, 2.5, 14) * 2) / 2;
    })();
    return {
      id,
      name: targetStayId ? `${stay.name} Sail` : `Jib #${index + 1}`,
      kind: 'jib',
      mastId: resolvedMastId,
      trimGroupId: groupId,
      zFootFrac: 0.1,
      zHeadFrac: 0.92,
      footLength: estStayFoot,
      headLength: 0.5,
      peakAngleDeg: 0,
      balanceFrac: 0,
      hasBoom: false,
      tackTarget: bp.bowsprit.enabled ? 'bowspritTip' : 'bow',
      tackHeightFrac: 0.12,
      fairleadSpreadFrac: 0.62,
      camberRatio: 0.11,
      draftPos: 0.39,
      twistDeg: 6,
      arealDensityKgM2: 0.38,
      battenCount: 0,
      luffMount: 'stay',
      stayId: stay.id,
      stayFootFrac: 0.02,
      stayHeadFrac: 0.98,
    };
  }

  if (kind === 'spinnaker') {
    const groupId = ensureGroup('sheet', 'spinnaker', 'Spinnaker / Kite');
    return {
      id,
      name: `Spinnaker #${index + 1}`,
      kind: 'spinnaker',
      mastId: mast.id,
      trimGroupId: groupId,
      zFootFrac: 0.1,
      zHeadFrac: 0.96,
      footLength: Math.round(clamp(L * 0.56, 3.2, 16) * 2) / 2,
      headLength: 0.6,
      peakAngleDeg: 0,
      balanceFrac: 0,
      hasBoom: false,
      tackTarget: bp.bowsprit.enabled ? 'bowspritTip' : 'bow',
      tackHeightFrac: 0.1,
      fairleadSpreadFrac: 0.82,
      camberRatio: 0.21,
      draftPos: 0.46,
      twistDeg: 8,
      arealDensityKgM2: 0.26,
      battenCount: 0,
    };
  }

  if (kind === 'gaff') {
    const groupId = ensureGroup('sheet', 'main_sheet', 'Main / Gaff Sheet');
    return {
      id,
      name: `${mast.name} Gaff`,
      kind: 'gaff',
      mastId: mast.id,
      trimGroupId: groupId,
      zFootFrac: 0.1,
      zHeadFrac: 0.58,
      footLength: Math.round(clamp(L * 0.44, 2.8, 12) * 2) / 2,
      headLength: Math.round(clamp(L * 0.36, 2.2, 10) * 2) / 2,
      peakAngleDeg: 34,
      balanceFrac: 0,
      hasBoom: true,
      tackTarget: 'bow',
      tackHeightFrac: 0.1,
      fairleadSpreadFrac: 0.6,
      camberRatio: 0.11,
      draftPos: 0.42,
      twistDeg: 6,
      arealDensityKgM2: 0.46,
      battenCount: 2,
    };
  }

  if (kind === 'lateen') {
    const groupId = ensureGroup('sheet', 'lateen_sheet', 'Lateen Sheet');
    return {
      id,
      name: `${mast.name} Lateen`,
      kind: 'lateen',
      mastId: mast.id,
      trimGroupId: groupId,
      zFootFrac: 0.12,
      zHeadFrac: 0.72,
      footLength: Math.round(clamp(H * 1.35, 5, 28) * 2) / 2, // diagonal yard length
      headLength: 0.6,
      peakAngleDeg: 38,
      balanceFrac: 0.40,
      hasBoom: false,
      tackTarget: 'bow',
      tackHeightFrac: 0.1,
      fairleadSpreadFrac: 0.6,
      camberRatio: 0.12,
      draftPos: 0.42,
      twistDeg: 5,
      arealDensityKgM2: 0.44,
      battenCount: 0,
    };
  }

  if (kind === 'sprit') {
    const groupId = ensureGroup('sheet', 'sprit_sheet', 'Spritsail Sheet');
    return {
      id,
      name: `${mast.name} Spritsail`,
      kind: 'sprit',
      mastId: mast.id,
      trimGroupId: groupId,
      zFootFrac: 0.1,
      zHeadFrac: 0.62,
      footLength: Math.round(clamp(L * 0.42, 2.5, 11) * 2) / 2,
      headLength: Math.round(clamp(L * 0.36, 2.2, 9.5) * 2) / 2,
      peakAngleDeg: 32,
      balanceFrac: 0,
      hasBoom: false,
      tackTarget: 'bow',
      tackHeightFrac: 0.1,
      fairleadSpreadFrac: 0.6,
      camberRatio: 0.115,
      draftPos: 0.43,
      twistDeg: 6,
      arealDensityKgM2: 0.48,
      battenCount: 0,
    };
  }

  if (kind === 'junk') {
    const groupId = ensureGroup('sheet', 'junk_sheet', 'Junk Sail Sheet');
    return {
      id,
      name: `${mast.name} Junk Sail`,
      kind: 'junk',
      mastId: mast.id,
      trimGroupId: groupId,
      zFootFrac: 0.12,
      zHeadFrac: 0.84,
      footLength: Math.round(clamp(L * 0.46, 3.0, 13) * 2) / 2,
      headLength: Math.round(clamp(L * 0.40, 2.5, 11) * 2) / 2,
      peakAngleDeg: 14,
      balanceFrac: 0.25,
      hasBoom: true,
      tackTarget: 'bow',
      tackHeightFrac: 0.1,
      fairleadSpreadFrac: 0.6,
      camberRatio: 0.10,
      draftPos: 0.44,
      twistDeg: 4,
      arealDensityKgM2: 0.48,
      battenCount: 5,
    };
  }

  // Bermudan mainsail
  const groupId = ensureGroup('sheet', 'main_sheet', 'Main Sheet');
  return {
    id,
    name: `${mast.name} Mainsail`,
    kind: 'main',
    mastId: mast.id,
    trimGroupId: groupId,
    zFootFrac: 0.09,
    zHeadFrac: 0.96,
    footLength: Math.round(clamp(L * 0.40, 2.5, 11) * 2) / 2,
    headLength: 0.5,
    peakAngleDeg: 0,
    balanceFrac: 0,
    hasBoom: true,
    tackTarget: 'bow',
    tackHeightFrac: 0.1,
    fairleadSpreadFrac: 0.6,
    camberRatio: 0.10,
    draftPos: 0.40,
    twistDeg: 6,
    arealDensityKgM2: 0.38,
    battenCount: 4,
  };
}

export type ComposableSailPresetKind = 'boomed_staysail' | 'fisherman_staysail' | 'topmast_staysail';

/**
 * Create a smart default StayBlueprint (forestay if 1 mast, inter-mast staysail stay if 2+ masts).
 */
export function createDefaultStayForHull(bp: VesselBlueprint, index: number): StayBlueprint {
  const id = `stay_${Date.now().toString(36)}_${index}`;
  if (bp.masts.length >= 2) {
    // Sort masts fore-to-aft
    const sorted = [...bp.masts].sort((a, b) => b.xFrac - a.xFrac);
    const fwd = sorted[0];
    const aft = sorted[1];
    if (index === 0) {
      return {
        id,
        name: 'Inter-Mast Staysail Stay',
        from: { kind: 'mast', mastId: fwd.id, zFrac: 0.12 },
        to: { kind: 'mast', mastId: aft.id, zFrac: 0.76 },
      };
    }
    if (index === 1) {
      return {
        id,
        name: bp.bowsprit.enabled ? 'Bowsprit Forestay' : 'Bow Forestay',
        from: { kind: bp.bowsprit.enabled ? 'bowspritTip' : 'bow' },
        to: { kind: 'mast', mastId: fwd.id, zFrac: 0.94 },
      };
    }
    return {
      id,
      name: 'Triatic Masthead Stay',
      from: { kind: 'mast', mastId: fwd.id, zFrac: 0.96 },
      to: { kind: 'mast', mastId: aft.id, zFrac: 0.96 },
    };
  }
  const m = bp.masts[0];
  return {
    id,
    name: bp.bowsprit.enabled ? 'Bowsprit Forestay' : 'Bow Forestay',
    from: { kind: bp.bowsprit.enabled ? 'bowspritTip' : 'bow' },
    to: m ? { kind: 'mast', mastId: m.id, zFrac: 0.94 } : { kind: 'deck', xFrac: 0.0, yOffset: 0 },
  };
}

/**
 * Create one of the Cherubini-48-style composable inter-mast staysail presets,
 * automatically resolving masts and creating the required standing stay if missing.
 */
export function createComposableSailPreset(
  bp: VesselBlueprint,
  preset: ComposableSailPresetKind,
  selectedMast: MastBlueprint,
  index: number,
  targetStayId?: string,
): CustomSailBlueprint {
  if (!bp.stays) bp.stays = [];
  const L = bp.hull.length;
  const sorted = [...bp.masts].sort((a, b) => b.xFrac - a.xFrac); // [foremost, ..., aftmost]
  const fwdMast = sorted[0] ?? selectedMast;
  const aftMast = sorted.length >= 2 ? sorted[sorted.length - 1] : selectedMast;

  const ensureGroup = (preferredId: string, label: string): string => {
    const exact = bp.trimGroups.find((g) => g.id === preferredId && g.controlKind === 'sheet');
    if (exact) return exact.id;
    const newId = `${preferredId}_${bp.trimGroups.length + 1}`;
    bp.trimGroups.push({ id: newId, name: label, controlKind: 'sheet' });
    return newId;
  };

  const id = `sail_${Date.now().toString(36)}_${index}`;
  const mastSpan = Math.max(2.5, Math.abs(fwdMast.xFrac - aftMast.xFrac) * L);

  if (preset === 'boomed_staysail') {
    // (A) Boomed Main Staysail: luff on stay from foremast gooseneck -> 76% aft mainmast, boomed foot!
    let stay =
      (targetStayId ? bp.stays.find((st) => st.id === targetStayId) : undefined) ??
      bp.stays.find(
        (st) => st.from.kind === 'mast' && st.to.kind === 'mast' && st.to.zFrac < 0.88,
      );
    if (!stay && sorted.length >= 2) {
      stay = {
        id: `stay_main_staysail_${Date.now().toString(36)}`,
        name: 'Main Staysail Stay',
        from: { kind: 'mast', mastId: fwdMast.id, zFrac: 0.12 },
        to: { kind: 'mast', mastId: aftMast.id, zFrac: 0.76 },
      };
      bp.stays.push(stay);
    }
    const groupId = ensureGroup('staysail_sheet', 'Main Staysail');
    return {
      id,
      name: `Boomed Staysail #${index + 1}`,
      kind: 'jib',
      mastId: aftMast.id,
      trimGroupId: groupId,
      zFootFrac: 0.12,
      zHeadFrac: 0.76,
      footLength: Math.round(clamp(mastSpan * 0.84, 2.2, L * 0.36) * 10) / 10,
      headLength: 0.5,
      peakAngleDeg: 0,
      balanceFrac: 0,
      hasBoom: true,
      tackTarget: sorted.length >= 2 ? 'mast' : 'bow',
      tackMastId: fwdMast.id,
      tackHeightFrac: 0.12,
      fairleadSpreadFrac: 0.5,
      camberRatio: 0.10,
      draftPos: 0.40,
      twistDeg: 4,
      arealDensityKgM2: 0.38,
      battenCount: 2,
      luffMount: 'stay',
      stayId: stay?.id,
      stayFootFrac: 0.02,
      stayHeadFrac: 0.96,
      sailCut: 'triangle',
      headSpar: 'none',
      clewLead: 'traveler',
    };
  }

  if (preset === 'topmast_staysail') {
    // (B) High-Clew / Inverted Topmast Staysail: luff on upper foremast, clew sheeted to 76% aft mainmast block!
    const groupId = ensureGroup('topmast_staysail_sheet', 'Topmast Staysail');
    return {
      id,
      name: `Topmast Staysail #${index + 1}`,
      kind: 'jib',
      mastId: fwdMast.id,
      trimGroupId: groupId,
      zFootFrac: 0.48,
      zHeadFrac: 0.96,
      footLength: Math.round(clamp(mastSpan * 0.88, 2.0, L * 0.38) * 10) / 10,
      headLength: 0.5,
      peakAngleDeg: 0,
      balanceFrac: 0,
      hasBoom: false,
      tackTarget: 'bow',
      tackHeightFrac: 0.48,
      fairleadSpreadFrac: 0.5,
      camberRatio: 0.10,
      draftPos: 0.40,
      twistDeg: 4,
      arealDensityKgM2: 0.30,
      battenCount: 0,
      luffMount: 'mast',
      sailCut: 'highClew',
      headSpar: 'none',
      clewHeightFrac: 0.82,
      clewLead: 'mastBlock',
      clewMastId: aftMast.id,
      clewMastHeightFrac: 0.76,
    };
  }

  // (C) Sparless 4-Sided Fisherman Staysail: luff on foremast, independent flying peak halyard to mainmast head & clew sheet to mainmast mid-block!
  const groupId = ensureGroup('fisherman_sheet', 'Fisherman Sheet');
  const peakGroupId = ensureGroup('fisherman_halyard', 'Fisherman Peak Halyard');
  return {
    id,
    name: `Fisherman Staysail #${index + 1}`,
    kind: 'gaff',
    mastId: fwdMast.id,
    trimGroupId: groupId,
    peakTrimGroupId: peakGroupId,
    zFootFrac: 0.32,
    zHeadFrac: 0.94,
    footLength: Math.round(clamp(mastSpan * 0.86, 2.2, L * 0.38) * 10) / 10,
    headLength: Math.round(clamp(mastSpan * 0.82, 2.0, L * 0.36) * 10) / 10,
    peakAngleDeg: 24,
    balanceFrac: 0,
    hasBoom: false,
    tackTarget: 'bow',
    tackHeightFrac: 0.32,
    fairleadSpreadFrac: 0.5,
    camberRatio: 0.11,
    draftPos: 0.42,
    twistDeg: 6,
    arealDensityKgM2: 0.32,
    battenCount: 0,
    luffMount: 'mast',
    sailCut: 'quad',
    headSpar: 'none',
    peakMastId: aftMast.id,
    peakHeightFrac: 0.96,
    clewLead: 'mastBlock',
    clewMastId: aftMast.id,
    clewMastHeightFrac: 0.48,
  };
}

/**
 * Create a new CustomSailBlueprint for one of the 7 spar & running-rigging sail categories,
 * honoring `targetStayId` when adding a stay-bent Bermudan or Staysail.
 */
export function createSailForCategory(
  bp: VesselBlueprint,
  category: SailUiCategory,
  mast: MastBlueprint,
  index: number,
  targetStayId?: string,
): CustomSailBlueprint {
  const L = bp.hull.length;

  if (category === 'square' || category === 'lateen' || category === 'junk') {
    return createDefaultSailForMast(bp, category, mast, index);
  }

  if (category === 'gaff') {
    const s = createDefaultSailForMast(bp, 'gaff', mast, index);
    return {
      ...s,
      luffMount: 'mast',
      sailCut: 'quad',
      headSpar: 'gaff',
      hasBoom: true,
      clewLead: 'traveler',
    };
  }

  if (category === 'spinnaker') {
    const s = createDefaultSailForMast(bp, 'spinnaker', mast, index);
    return {
      ...s,
      luffMount: 'flying',
      sailCut: 'triangle',
      headSpar: 'none',
      hasBoom: false,
      clewLead: 'deckFairleads',
    };
  }

  if (category === 'bermudan') {
    if (targetStayId && (bp.stays ?? []).some((st) => st.id === targetStayId)) {
      const stay = bp.stays!.find((st) => st.id === targetStayId)!;
      const base = createDefaultSailForMast(bp, 'jib', mast, index, targetStayId);
      return {
        ...base,
        name: `${stay.name} Bermudan`,
        hasBoom: true,
        battenCount: 2,
        luffMount: 'stay',
        stayId: stay.id,
        sailCut: 'triangle',
        headSpar: 'none',
        clewLead: 'traveler',
      };
    }
    const s = createDefaultSailForMast(bp, 'main', mast, index);
    return {
      ...s,
      luffMount: 'mast',
      sailCut: 'triangle',
      headSpar: 'none',
      hasBoom: true,
      clewLead: 'traveler',
    };
  }

  // 'staysail': sparless triangular/quad sail bent to a Stay OR a Mast
  if (targetStayId && (bp.stays ?? []).some((st) => st.id === targetStayId)) {
    const stay = bp.stays!.find((st) => st.id === targetStayId)!;
    const base = createDefaultSailForMast(bp, 'jib', mast, index, targetStayId);
    return {
      ...base,
      name: `${stay.name} Staysail`,
      hasBoom: false,
      luffMount: 'stay',
      stayId: stay.id,
      sailCut: 'triangle',
      headSpar: 'none',
      clewLead: 'deckFairleads',
    };
  }

  // Mast-bent sparless Staysail (e.g. inter-mast or mast-luffed staysail)
  const ensureSheetGroup = (): string => {
    const existing = bp.trimGroups.find((g) => g.controlKind === 'sheet');
    if (existing) return existing.id;
    const newId = `staysail_sheet_${bp.trimGroups.length + 1}`;
    bp.trimGroups.push({ id: newId, name: 'Staysail Sheet', controlKind: 'sheet' });
    return newId;
  };
  const otherMast =
    bp.masts.find((m) => m.id !== mast.id && m.xFrac < mast.xFrac) ??
    bp.masts.find((m) => m.id !== mast.id);
  const footLen = otherMast
    ? Math.round(clamp(Math.abs(mast.xFrac - otherMast.xFrac) * L * 0.85, 2.2, L * 0.42) * 2) / 2
    : Math.round(clamp(L * 0.40, 2.5, 11) * 2) / 2;

  return {
    id: `sail_${Date.now().toString(36)}_${index}`,
    name: `${mast.name} Staysail`,
    kind: 'jib',
    mastId: mast.id,
    trimGroupId: ensureSheetGroup(),
    zFootFrac: 0.12,
    zHeadFrac: 0.92,
    footLength: footLen,
    headLength: Math.max(1.8, Math.round(footLen * 0.85 * 2) / 2),
    peakAngleDeg: 24,
    balanceFrac: 0,
    hasBoom: false,
    tackTarget: 'bow',
    tackHeightFrac: 0.12,
    fairleadSpreadFrac: 0.60,
    camberRatio: 0.11,
    draftPos: 0.40,
    twistDeg: 6,
    arealDensityKgM2: 0.36,
    battenCount: 0,
    luffMount: 'mast',
    sailCut: 'triangle',
    headSpar: 'none',
    clewLead: otherMast ? 'mastBlock' : 'deckFairleads',
    clewMastId: otherMast?.id,
    clewMastHeightFrac: 0.48,
    peakMastId: otherMast?.id,
    peakHeightFrac: 0.96,
  };
}
