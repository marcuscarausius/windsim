import { Vec3, v3Add, v3Cross, v3Len, v3Lerp, v3Normalize, v3Scale, v3Sub, vec3 } from '../math/vec3';
import { SimpleVisualMesh } from './rigGeometry';

export type SailKind = 'square' | 'main' | 'jib' | 'gaff';

export interface SailTrimState {
  /** Square-rig yard brace angle (deg, -55..+55): positive rotates starboard yardarm forward (+X), port yardarm aft (-X) */
  yardBraceDeg: number;
  /** Fore-and-aft mainsail/spanker boom angle (deg, -82..+82): positive swings boom to PORT (+Y) */
  mainSheetDeg: number;
  /** Jib / staysail clew sheet angle (deg, -70..+70): positive swings clew to PORT (+Y) */
  jibSheetDeg: number;
  /** Reefing fraction [0 = full sail, 0.7 = heavily reefed] */
  reefFrac: number;
  /** Direction of sail camber belly (+1 = bows toward +normal/port, -1 = bows toward -normal/starboard) */
  camberSign: number;
}

export function defaultSailTrim(): SailTrimState {
  return {
    yardBraceDeg: 0,
    mainSheetDeg: 25,
    jibSheetDeg: 22,
    reefFrac: 0,
    camberSign: 1,
  };
}

export interface SailQuadPanel {
  /** Which sail this panel belongs to (index in SailPlan.sails) */
  sailIndex: number;
  /** Chordwise grid index (0 = luff/leading edge, nu-1 = leech/trailing edge) */
  iu: number;
  /** Spanwise grid index (0 = foot, nv-1 = head) */
  iv: number;
  nu: number;
  nv: number;
  /** Vertex indices into SailMesh.positions: (q00=luff-foot, q10=leech-foot, q11=leech-head, q01=luff-head) */
  v00: number;
  v10: number;
  v11: number;
  v01: number;
  /** Upstream chordwise panel index (-1 if leading edge) for bound circulation deltaGamma = Gamma_i - Gamma_up */
  upstreamPanel: number;
  /** True if this panel lies on the trailing edge (leech) and sheds a semi-infinite trailing wake */
  isTrailingEdge: boolean;
}

export interface SailSpec {
  id: string;
  name: string;
  kind: SailKind;
  /** Structured quad counts: nu = chordwise panels (luff->leech), nv = spanwise panels (foot->head) */
  nu: number;
  nv: number;
  /** Peak camber / chord ratio (e.g. 0.11 for Bermudan main, 0.14 for square sail) */
  camberRatio: number;
  /** Chordwise location of max draft (0.35..0.50) */
  draftPos: number;
  /** Upper-leech twist angle (rad) */
  twistRad: number;
  /** Evaluate the 4 un-cambered hull-local corners (luffFoot, leechFoot, leechHead, luffHead) for current trim */
  evalCorners: (trim: SailTrimState) => {
    luffFoot: Vec3;
    leechFoot: Vec3;
    leechHead: Vec3;
    luffHead: Vec3;
  };
}

export interface BuiltSailMesh {
  /** Flat hull-local vertex positions [x, y, z, ...] */
  positions: Float32Array;
  /** Smooth vertex normals [nx, ny, nz, ...] */
  normals: Float32Array;
  /** Render triangle indices (2 triangles per quad panel: 6 indices per panel) */
  indices: Uint32Array;
  /** Panel index for each render triangle (length = indices.length / 3) */
  triToPanel: Uint32Array;
  /** Structured VLM quad panels */
  panels: SailQuadPanel[];
  /** Total sail area (m^2) */
  totalArea: number;
  /** Characteristic rig reference area for mast/spar windage (m^2) */
  rigWindageArea: number;
  /** Characteristic rig windage center height (m) */
  rigWindageZ: number;
}

export interface VesselSailPlan {
  rigStyle: 'frigate' | 'cutter' | 'sloop' | 'none';
  sails: SailSpec[];
  rigWindageArea: number;
  rigWindageZ: number;
  /** Build articulated 3D spars (masts, braced yards, swung booms/gaffs) matching current trim */
  buildSpars: (trim: SailTrimState) => SimpleVisualMesh;
}

/**
 * Helper: rotate a point around a vertical pivot (pivotX, 0, z) by angleRad around +Z.
 */
function rotAroundZ(p: Vec3, pivotX: number, angleRad: number): Vec3 {
  const dx = p.x - pivotX;
  const dy = p.y;
  const c = Math.cos(angleRad);
  const s = Math.sin(angleRad);
  return vec3(pivotX + dx * c - dy * s, dx * s + dy * c, p.z);
}

function appendTaperedSpar(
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
 * Helper to define a square sail suspended between an upper yard and lower yard/sheets on a mast at `mastX`.
 * Chordwise direction `u` goes from the windward yardarm (luff) to the leeward yardarm (leech) when braced,
 * or port->starboard (horizontal airfoil section!) while spanwise `v` goes bottom->top!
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
): SailSpec {
  return {
    id,
    name,
    kind: 'square',
    nu: 4,
    nv: 4,
    camberRatio: 0.13,
    draftPos: 0.48,
    twistRad: 0.05,
    evalCorners: (trim) => {
      // Positive yardBraceDeg braces the PORT (+Y) yardarm FORWARD (+X) and STARBOARD (-Y) yardarm AFT (-X)
      // (proper trim for wind coming from PORT, awaRad > 0!).
      // Rotate by -braceRad so (+yh) -> dx' = +yh * sin(braceRad) > 0 (forward!).
      const braceRad = (trim.yardBraceDeg * Math.PI) / 180;
      const zFootReef = zHead - (zHead - zFoot) * (1 - 0.65 * trim.reefFrac);
      const xSail = mastX + xOffset;

      const portLeading = braceRad >= 0;
      const yLuffSign = portLeading ? 1 : -1;
      const yLeechSign = -yLuffSign;

      const lf = rotAroundZ(vec3(xSail, yLuffSign * halfWidthFoot, zFootReef), mastX, -braceRad);
      const tf = rotAroundZ(vec3(xSail, yLeechSign * halfWidthFoot, zFootReef), mastX, -braceRad);
      const th = rotAroundZ(vec3(xSail, yLeechSign * halfWidthHead, zHead), mastX, -braceRad);
      const lh = rotAroundZ(vec3(xSail, yLuffSign * halfWidthHead, zHead), mastX, -braceRad);
      return { luffFoot: lf, leechFoot: tf, leechHead: th, luffHead: lh };
    },
  };
}

/**
 * Helper to define a fore-and-aft triangular Bermudan sail (mainsail or jib) or 4-sided gaff sail.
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
  peakBase?: Vec3; // Optional 4th corner for gaff sail; if omitted, uses tiny headboard near head
  pivotX: number;
  useJibSheet: boolean;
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
    evalCorners: (trim) => {
      const sheetDeg = opts.useJibSheet ? trim.jibSheetDeg : trim.mainSheetDeg;
      // Rotate aft-pointing clew around mast/stay pivot:
      // Remember: dx = clew.x - pivotX < 0; rotating by theta = -sheetRad swings clew to PORT (+Y) when sheetDeg > 0!
      const theta = -(sheetDeg * Math.PI) / 180;
      const reefScale = 1 - 0.65 * trim.reefFrac;

      const headPos = v3Lerp(opts.tack, opts.head, reefScale);
      const clewReef = v3Lerp(opts.tack, opts.clewBase, 0.2 + 0.8 * reefScale);
      const clewRot = rotAroundZ(clewReef, opts.pivotX, theta);

      let peakRot: Vec3;
      if (opts.peakBase) {
        const peakReef = v3Lerp(opts.tack, opts.peakBase, reefScale);
        // Apply slight natural leech twist (gaff sags slightly further leeward than boom)
        const twistTheta = theta + Math.sign(theta || 1) * (-opts.twistRad);
        peakRot = rotAroundZ(peakReef, opts.pivotX, twistTheta);
      } else {
        // Small 6% headboard at top of Bermudan triangular sail so top VLM panels stay well-conditioned
        const hbVec = v3Scale(v3Sub(clewRot, opts.tack), 0.06);
        peakRot = v3Add(headPos, vec3(hbVec.x, hbVec.y, 0));
      }

      return {
        luffFoot: opts.tack,
        leechFoot: clewRot,
        leechHead: peakRot,
        luffHead: headPos,
      };
    },
  };
}

/**
 * Create the complete parametric sailplan + articulated spar builder for any vessel rig style.
 */
export function createSailPlanForRig(rigStyle: 'frigate' | 'cutter' | 'sloop' | 'none'): VesselSailPlan {
  if (rigStyle === 'frigate') {
    // 3-Masted Age-of-Sail Frigate: Fore, Main, Mizzen square sails + Spanker + Bowsprit Jib!
    const masts = [
      { name: 'Fore', x: 10.2, h: 25.5, r: 0.34, yards: [9.5, 16.5, 22.0], yHalf: [7.2, 5.4, 3.6] },
      { name: 'Main', x: -0.4, h: 29.5, r: 0.40, yards: [10.5, 18.5, 25.0], yHalf: [8.6, 6.4, 4.2] },
      { name: 'Mizzen', x: -11.0, h: 22.0, r: 0.28, yards: [9.5, 15.5], yHalf: [5.5, 3.9] },
    ];

    const sails: SailSpec[] = [
      // Foremast: Course, Topsail, Topgallant
      makeSquareSailSpec('fore_course', 'Fore Course', 10.2, 0.55, 5.2, 9.5, 6.6, 6.8),
      makeSquareSailSpec('fore_top', 'Fore Topsail', 10.2, 0.50, 9.9, 16.4, 6.6, 5.1),
      makeSquareSailSpec('fore_tgal', 'Fore Topgallant', 10.2, 0.42, 16.8, 21.9, 4.9, 3.4),
      // Mainmast: Course, Topsail, Topgallant
      makeSquareSailSpec('main_course', 'Main Course', -0.4, 0.60, 5.4, 10.5, 8.0, 8.2),
      makeSquareSailSpec('main_top', 'Main Topsail', -0.4, 0.55, 10.9, 18.4, 7.9, 6.0),
      makeSquareSailSpec('main_tgal', 'Main Topgallant', -0.4, 0.45, 18.8, 24.9, 5.8, 4.0),
      // Mizzenmast: Topsail, Topgallant
      makeSquareSailSpec('mizzen_top', 'Mizzen Topsail', -11.0, 0.45, 9.8, 15.4, 5.1, 3.7),
      // Spanker (gaff fore-and-aft sail behind Mizzenmast for weather helm & tacking!)
      makeForeAftSailSpec({
        id: 'spanker',
        name: 'Mizzen Spanker',
        kind: 'gaff',
        nu: 4,
        nv: 5,
        camberRatio: 0.09,
        draftPos: 0.42,
        twistRad: 0.08,
        tack: vec3(-11.35, 0, 5.8),
        head: vec3(-11.35, 0, 11.2),
        clewBase: vec3(-19.2, 0, 6.3),
        peakBase: vec3(-17.6, 0, 14.6),
        pivotX: -11.2,
        useJibSheet: false,
      }),
      // Bowsprit Jib (balances spanker & aids tacking)
      makeForeAftSailSpec({
        id: 'frigate_jib',
        name: 'Bowsprit Jib',
        kind: 'jib',
        nu: 4,
        nv: 5,
        camberRatio: 0.11,
        draftPos: 0.42,
        twistRad: 0.10,
        tack: vec3(24.8, 0, 7.5),
        head: vec3(10.5, 0, 21.5),
        clewBase: vec3(12.2, 0, 6.8),
        pivotX: 24.8,
        useJibSheet: true,
      }),
    ];

    return {
      rigStyle: 'frigate',
      sails,
      rigWindageArea: 48.0,
      rigWindageZ: 11.5,
      buildSpars: (trim) => {
        const positions: number[] = [];
        const normals: number[] = [];
        const indices: number[] = [];
        const braceRad = (trim.yardBraceDeg * Math.PI) / 180;
        const spankerTheta = -(trim.mainSheetDeg * Math.PI) / 180;

        for (const m of masts) {
          appendTaperedSpar(positions, normals, indices, vec3(m.x, 0, 2.5), vec3(m.x, 0, m.h), m.r, m.r * 0.38);
          for (let k = 0; k < m.yards.length; k++) {
            const z = m.yards[k];
            const yh = m.yHalf[k];
            const p0 = rotAroundZ(vec3(m.x + m.r * 1.15, -yh, z), m.x, -braceRad);
            const p1 = rotAroundZ(vec3(m.x + m.r * 1.15, yh, z), m.x, -braceRad);
            appendTaperedSpar(positions, normals, indices, p0, p1, 0.16, 0.16);
          }
        }
        // Bowsprit
        appendTaperedSpar(positions, normals, indices, vec3(15.5, 0, 4.3), vec3(25.5, 0, 7.6), 0.32, 0.14);
        // Articulated Spanker boom & gaff
        const boomEnd = rotAroundZ(vec3(-19.5, 0, 6.3), -11.2, spankerTheta);
        const gaffEnd = rotAroundZ(vec3(-17.8, 0, 14.8), -11.2, spankerTheta);
        appendTaperedSpar(positions, normals, indices, vec3(-11.2, 0, 5.8), boomEnd, 0.14, 0.10);
        appendTaperedSpar(positions, normals, indices, vec3(-11.2, 0, 11.2), gaffEnd, 0.12, 0.08);
        return {
          positions: new Float32Array(positions),
          normals: new Float32Array(normals),
          indices: new Uint32Array(indices),
        };
      },
    };
  }

  if (rigStyle === 'cutter') {
    // Traditional Full-Keel Gaff Cutter: Gaff Mainsail + Staysail + Bowsprit Jib
    const sails: SailSpec[] = [
      makeForeAftSailSpec({
        id: 'cutter_main',
        name: 'Gaff Mainsail',
        kind: 'gaff',
        nu: 6,
        nv: 8,
        camberRatio: 0.11,
        draftPos: 0.42,
        twistRad: 0.10,
        tack: vec3(0.42, 0, 2.15),
        head: vec3(0.35, 0, 7.2),
        clewBase: vec3(-4.95, 0, 2.25),
        peakBase: vec3(-4.15, 0, 10.4),
        pivotX: 0.5,
        useJibSheet: false,
      }),
      makeForeAftSailSpec({
        id: 'cutter_staysail',
        name: 'Forestaysail',
        kind: 'jib',
        nu: 4,
        nv: 6,
        camberRatio: 0.11,
        draftPos: 0.40,
        twistRad: 0.08,
        tack: vec3(5.3, 0, 1.5),
        head: vec3(0.45, 0, 9.2),
        clewBase: vec3(0.95, 0, 2.0),
        pivotX: 5.3,
        useJibSheet: true,
      }),
      makeForeAftSailSpec({
        id: 'cutter_jib',
        name: 'Bowsprit Jib',
        kind: 'jib',
        nu: 4,
        nv: 6,
        camberRatio: 0.10,
        draftPos: 0.40,
        twistRad: 0.10,
        tack: vec3(7.7, 0, 1.75),
        head: vec3(0.35, 0, 11.4),
        clewBase: vec3(2.3, 0, 2.2),
        pivotX: 7.7,
        useJibSheet: true,
      }),
    ];

    return {
      rigStyle: 'cutter',
      sails,
      rigWindageArea: 3.6,
      rigWindageZ: 5.2,
      buildSpars: (trim) => {
        const positions: number[] = [];
        const normals: number[] = [];
        const indices: number[] = [];
        const theta = -(trim.mainSheetDeg * Math.PI) / 180;
        appendTaperedSpar(positions, normals, indices, vec3(0.6, 0, 0.9), vec3(0.3, 0, 12.2), 0.13, 0.06);
        appendTaperedSpar(positions, normals, indices, vec3(4.5, 0, 1.3), vec3(7.9, 0, 1.7), 0.09, 0.05);
        const boomEnd = rotAroundZ(vec3(-5.1, 0, 2.25), 0.5, theta);
        const gaffEnd = rotAroundZ(vec3(-4.2, 0, 10.5), 0.4, theta);
        appendTaperedSpar(positions, normals, indices, vec3(0.5, 0, 2.15), boomEnd, 0.08, 0.06);
        appendTaperedSpar(positions, normals, indices, vec3(0.4, 0, 7.2), gaffEnd, 0.07, 0.05);
        return {
          positions: new Float32Array(positions),
          normals: new Float32Array(normals),
          indices: new Uint32Array(indices),
        };
      },
    };
  }

  if (rigStyle === 'sloop') {
    // Modern Fin-Keel Bermudan Sloop: High-Aspect-Ratio Mainsail + Overlapping Genoa Jib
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
        head: vec3(0.25, 0, 17.2),
        clewBase: vec3(-4.25, 0, 2.15),
        pivotX: 0.5,
        useJibSheet: false,
      }),
      makeForeAftSailSpec({
        id: 'sloop_jib',
        name: '110% Genoa Jib',
        kind: 'jib',
        nu: 5,
        nv: 8,
        camberRatio: 0.11,
        draftPos: 0.38,
        twistRad: 0.11,
        tack: vec3(5.85, 0, 1.55),
        head: vec3(0.32, 0, 16.6),
        clewBase: vec3(-0.35, 0, 2.05),
        pivotX: 5.85,
        useJibSheet: true,
      }),
    ];

    return {
      rigStyle: 'sloop',
      sails,
      rigWindageArea: 3.2,
      rigWindageZ: 7.4,
      buildSpars: (trim) => {
        const positions: number[] = [];
        const normals: number[] = [];
        const indices: number[] = [];
        const theta = -(trim.mainSheetDeg * Math.PI) / 180;
        appendTaperedSpar(positions, normals, indices, vec3(0.55, 0, 1.0), vec3(0.25, 0, 17.5), 0.11, 0.055);
        const boomEnd = rotAroundZ(vec3(-4.35, 0, 2.15), 0.5, theta);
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
    buildSpars: () => ({
      positions: new Float32Array(0),
      normals: new Float32Array(0),
      indices: new Uint32Array(0),
    }),
  };
}

/**
 * Evaluate the complete 3D cambered & twisted sail quad lattice mesh for the given sailplan & trim.
 */
export function buildSailMesh(plan: VesselSailPlan, trim: SailTrimState): BuiltSailMesh {
  const posArr: number[] = [];
  const idxArr: number[] = [];
  const triToPanelArr: number[] = [];
  const panels: SailQuadPanel[] = [];
  let totalArea = 0;

  for (let sIdx = 0; sIdx < plan.sails.length; sIdx++) {
    const sail = plan.sails[sIdx];
    const { luffFoot, leechFoot, leechHead, luffHead } = sail.evalCorners(trim);
    const { nu, nv } = sail;

    // Reference sail normal for camber offset:
    // - Square sails always billow FORWARD (+X component > 0)
    // - Fore-and-aft sails billow LEEWARD (aligned with trim.camberSign along Y)
    const footVec = v3Sub(leechFoot, luffFoot);
    const luffVec = v3Sub(luffHead, luffFoot);
    const baseNormal = v3Normalize(v3Cross(footVec, luffVec));
    let bellySign = 1;
    if (sail.kind === 'square') {
      bellySign = baseNormal.x >= 0 ? 1 : -1;
    } else {
      const targetY = trim.camberSign >= 0 ? 1 : -1;
      bellySign = baseNormal.y * targetY >= 0 ? 1 : -1;
    }
    const bellyDir = v3Scale(baseNormal, bellySign);

    const vertBase = posArr.length / 3;
    const stride = nu + 1;

    for (let iv = 0; iv <= nv; iv++) {
      const v = iv / nv;
      const pLuff = v3Lerp(luffFoot, luffHead, v);
      const pLeech = v3Lerp(leechFoot, leechHead, v);
      const localChord = v3Len(v3Sub(pLeech, pLuff));

      // Parabolic-like NACA-style camber profile peaking at draftPos (0 at luff & leech!)
      // Plus subtle spanwise taper near extreme foot/head for realistic sail belly
      const spanEnv = Math.sin(Math.PI * (0.12 + 0.76 * v));

      for (let iu = 0; iu <= nu; iu++) {
        const u = iu / nu;
        const pBase = v3Lerp(pLuff, pLeech, u);

        // Asymmetric airfoil camber curve peaking at u = draftPos
        let camberShape: number;
        const dp = sail.draftPos;
        if (u <= dp) {
          const t = u / dp;
          camberShape = 2 * t - t * t;
        } else {
          const t = (1 - u) / (1 - dp);
          camberShape = 2 * t - t * t;
        }
        const offset = localChord * sail.camberRatio * camberShape * spanEnv;
        const p = v3Add(pBase, v3Scale(bellyDir, offset));
        posArr.push(p.x, p.y, p.z);
      }
    }

    const panelBase = panels.length;
    for (let iv = 0; iv < nv; iv++) {
      for (let iu = 0; iu < nu; iu++) {
        const v00 = vertBase + iv * stride + iu;
        const v10 = vertBase + iv * stride + (iu + 1);
        const v11 = vertBase + (iv + 1) * stride + (iu + 1);
        const v01 = vertBase + (iv + 1) * stride + iu;

        const pIdx = panels.length;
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
          upstreamPanel,
          isTrailingEdge: iu === nu - 1,
        });

        // Two triangles for rendering this quad
        idxArr.push(v00, v10, v11, v00, v11, v01);
        triToPanelArr.push(pIdx, pIdx);

        // Accumulate area
        const p00 = vec3(posArr[v00 * 3], posArr[v00 * 3 + 1], posArr[v00 * 3 + 2]);
        const p10 = vec3(posArr[v10 * 3], posArr[v10 * 3 + 1], posArr[v10 * 3 + 2]);
        const p11 = vec3(posArr[v11 * 3], posArr[v11 * 3 + 1], posArr[v11 * 3 + 2]);
        const p01 = vec3(posArr[v01 * 3], posArr[v01 * 3 + 1], posArr[v01 * 3 + 2]);
        totalArea +=
          0.5 * v3Len(v3Cross(v3Sub(p10, p00), v3Sub(p11, p00))) +
          0.5 * v3Len(v3Cross(v3Sub(p11, p00), v3Sub(p01, p00)));
      }
    }
  }

  const positions = new Float32Array(posArr);
  const indices = new Uint32Array(idxArr);
  const normals = new Float32Array(positions.length);

  for (let t = 0; t < indices.length; t += 3) {
    const i0 = indices[t], i1 = indices[t + 1], i2 = indices[t + 2];
    const p0 = vec3(positions[i0 * 3], positions[i0 * 3 + 1], positions[i0 * 3 + 2]);
    const p1 = vec3(positions[i1 * 3], positions[i1 * 3 + 1], positions[i1 * 3 + 2]);
    const p2 = vec3(positions[i2 * 3], positions[i2 * 3 + 1], positions[i2 * 3 + 2]);
    const c = v3Cross(v3Sub(p1, p0), v3Sub(p2, p0));
    for (const id of [i0, i1, i2]) {
      normals[id * 3] += c.x;
      normals[id * 3 + 1] += c.y;
      normals[id * 3 + 2] += c.z;
    }
  }
  for (let i = 0; i < positions.length; i += 3) {
    const n = v3Normalize(vec3(normals[i], normals[i + 1], normals[i + 2]));
    normals[i] = n.x;
    normals[i + 1] = n.y;
    normals[i + 2] = n.z;
  }

  return {
    positions,
    normals,
    indices,
    triToPanel: new Uint32Array(triToPanelArr),
    panels,
    totalArea,
    rigWindageArea: plan.rigWindageArea,
    rigWindageZ: plan.rigWindageZ,
  };
}

/**
 * Compute optimal realistic sail trim (yard brace, main sheet, jib sheet, belly sign)
 * for any apparent wind angle (AWA in radians: 0 = head-to-wind, +pi/2 = wind from Port (+Y), -pi/2 = wind from Stbd (-Y)).
 */
export function computeAutoSailTrim(
  awaRad: number,
  currentReefFrac: number,
  rigStyle: 'frigate' | 'cutter' | 'sloop' | 'none',
): SailTrimState {
  // Apparent wind blowing FROM angle awaRad:
  //   awaRad > 0 -> wind comes from PORT (+Y), so booms/clews ease to STARBOARD (-Y -> negative sheetDeg)!
  //   awaRad < 0 -> wind comes from STARBOARD (-Y), so booms/clews ease to PORT (+Y -> positive sheetDeg)!
  const absAwaDeg = Math.abs((awaRad * 180) / Math.PI);
  const leeSign = awaRad >= 0 ? -1 : 1; // leeward side sign in Y (+1 = Port, -1 = Stbd)

  // Fore-and-aft main & jib sheet easing schedule vs AWA:
  //   Close-hauled (AWA ~ 25..40 deg): main 6..12 deg, jib 10..15 deg
  //   Beam reach (AWA ~ 90 deg): main ~38 deg, jib ~40 deg
  //   Dead run (AWA ~ 180 deg): main ~78 deg, jib ~68 deg
  const mainMag = Math.max(5, Math.min(78, (absAwaDeg - 20) * 0.52));
  const jibMag = Math.max(8, Math.min(68, (absAwaDeg - 16) * 0.48));

  // Square-rig yard bracing schedule (yards can brace up to ~52 deg sharp!):
  //   Dead run (180 deg): yards square (0 deg)
  //   Beam reach (90 deg): yards braced ~34 deg (port yardarm forward when wind from port, awaRad > 0)
  //   Close-hauled (55 deg): yards braced sharp (~52 deg)
  const braceMag = Math.max(0, Math.min(52, (175 - absAwaDeg) * 0.50));
  const yardBraceDeg = (awaRad >= 0 ? 1 : -1) * braceMag;

  // Fore-and-aft sail belly bows leeward (+leeSign in Y); square sails auto-billow forward (+X)
  const camberSign = leeSign;
  void rigStyle;

  return {
    yardBraceDeg,
    mainSheetDeg: leeSign * mainMag,
    jibSheetDeg: leeSign * jibMag,
    reefFrac: currentReefFrac,
    camberSign,
  };
}
