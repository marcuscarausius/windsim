import {
  generateBoxMesh,
  generateFinKeelMesh,
  generateRudderMesh,
  loftClosedRings,
} from '../geometry/hullPresets';
import {
  HullMesh,
  MeshValidationResult,
  RudderArticulation,
  mergeHullMeshesWithRanges,
  validateWatertightMesh,
} from '../geometry/mesh';
import { Vec3, v3Cross, v3Len, v3Sub, vec3 } from '../math/vec3';
import { MassItem } from '../physics/mass';
import { SEAWATER_DENSITY } from '../physics/rigidBody';
import {
  HULL_MATERIAL_SPECS,
  HullDesignParams,
  VesselBlueprint,
} from './vesselBlueprint';

export interface HullSurfaceSampler {
  /** Overall vessel length (m) */
  length: number;
  /** Overall vessel beam including multihull outriggers (m) */
  overallBeam: number;
  /** Single primary hull / demihull beam (m) */
  primaryBeam: number;
  /** Total draft from z=0 to lowest keel/bulb point (m) */
  draftTotal: number;
  /** Midships freeboard above z=0 (m) */
  freeboard: number;
  /** Y centerlines of primary hulls (e.g. [0] for monohull, [-s/2, +s/2] for catamaran, [0] + amas for trimaran) */
  hullCenterYs: number[];
  /** Approximate deck height Z at hull-local (x, y) for clean mast & fairlead stepping */
  deckZAt: (x: number, y: number) => number;
  /** Exact primary hull bottom Z at hull-local x (above any detached fin keel) */
  bottomZAt: (x: number) => number;
  /** Approximate local half-beam of the primary hull at x */
  halfBeamAt: (x: number) => number;
  /** Bow stem tip point (x, 0, z) on centerline (or crossbeam bow on catamaran) */
  bowPoint: Vec3;
}

export interface BuiltHullAssembly {
  mesh: HullMesh;
  basePositions: Float32Array;
  rudders: RudderArticulation[];
  validation: MeshValidationResult;
  sampler: HullSurfaceSampler;
  /** Exact submerged volume of the hull assembly below z = 0 (m^3) for auto-ballast sizing */
  designSubmergedVolume: number;
  /** Estimated Center of Lateral Resistance X (m) from submerged side-projected triangle area */
  approxClrX: number;
  /** Total wet lateral area (m^2) below z = 0 */
  submergedLateralArea: number;
  /** Lowest point of keel / ballast pocket for automatic ballast vertical placement */
  ballastCenterZ: number;
  /** Suggested hull & keel shell mass items derived directly from geometry + material */
  hullShellMassKg: number;
  hullCentroid: Vec3;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function translateMesh(mesh: HullMesh, dx: number, dy: number, dz: number): HullMesh {
  if (Math.abs(dx) < 1e-9 && Math.abs(dy) < 1e-9 && Math.abs(dz) < 1e-9) {
    return mesh;
  }
  const positions = new Float32Array(mesh.positions.length);
  for (let i = 0; i < mesh.positions.length; i += 3) {
    positions[i] = mesh.positions[i] + dx;
    positions[i + 1] = mesh.positions[i + 1] + dy;
    positions[i + 2] = mesh.positions[i + 2] + dz;
  }
  return {
    ...mesh,
    positions,
    bounds: {
      min: vec3(mesh.bounds.min.x + dx, mesh.bounds.min.y + dy, mesh.bounds.min.z + dz),
      max: vec3(mesh.bounds.max.x + dx, mesh.bounds.max.y + dy, mesh.bounds.max.z + dz),
    },
  };
}

interface SingleHullEval {
  halfBeamAt: (x: number) => number;
  sheerZAt: (x: number) => number;
  bottomZAt: (x: number) => number;
}

function makeSingleHullEvaluator(
  h: HullDesignParams,
  length: number,
  beam: number,
  draft: number,
  freeboard: number,
  barKeelDepth: number,
): SingleHullEval {
  const halfL = length * 0.5;
  const halfB = beam * 0.5;
  const maxU = clamp(h.maxBeamPos, 0.35, 0.68);
  const bowExp = clamp(h.bowFullness, 1.15, 3.6);
  const transom = clamp(h.transomFraction, 0.06, 0.94);
  const rocker = clamp(h.rocker, 0, 1);
  const longExp = clamp(h.longitudinalExp, 1.3, 4.2);
  const bowTaper = clamp(h.bowTaper, 0.10, 0.90);

  const uOf = (x: number) => clamp((x + halfL) / Math.max(0.1, length), 0, 1);

  const halfBeamAt = (x: number): number => {
    const u = uOf(x);
    if (h.family === 'wigley') {
      const xi = Math.abs(2 * u - 1);
      const env = Math.max(0.018, 1 - Math.pow(xi, longExp));
      return Math.max(0.03, halfB * env);
    }
    if (h.family === 'hardChine') {
      let env: number;
      if (u >= maxU) {
        const t = (u - maxU) / Math.max(0.05, 1 - maxU);
        env = bowTaper + (1 - bowTaper) * Math.pow(Math.max(0, 1 - Math.pow(t, 1.45)), 0.72);
      } else {
        const t = (maxU - u) / Math.max(0.05, maxU);
        env = transom + (1 - transom) * Math.pow(Math.max(0, 1 - t * t), 0.75);
      }
      return Math.max(0.05, halfB * env);
    }
    // Classic displacement hull
    let env: number;
    if (u >= maxU) {
      const t = (u - maxU) / Math.max(0.05, 1 - maxU);
      env = Math.pow(Math.max(0, 1 - Math.pow(t, bowExp)), 0.72);
    } else {
      const t = (maxU - u) / Math.max(0.05, maxU);
      env = transom + (1 - transom) * Math.pow(Math.max(0, 1 - t * t), 0.75);
    }
    return Math.max(0.055, halfB * env);
  };

  const sheerZAt = (x: number): number => {
    const u = uOf(x);
    const bowT = Math.max(0, (u - 0.5) * 2);
    const sternT = Math.max(0, (0.5 - u) * 2);
    return freeboard + h.bowSheer * bowT * bowT + h.sternSheer * sternT * sternT;
  };

  const bottomZAt = (x: number): number => {
    const u = uOf(x);
    if (h.family === 'wigley') {
      return -draft;
    }
    const bowT = Math.max(0, (u - 0.5) * 2);
    const sternT = Math.max(0, (0.5 - u) * 2);
    const rockerStern = 0.55 * rocker * draft * Math.pow(sternT, 2.1);
    const rockerBow = 0.75 * rocker * draft * Math.pow(bowT, 2.4);
    const zRabbet = -draft + rockerStern + rockerBow;
    if (barKeelDepth > 0.02 && h.family === 'classic') {
      let kd = barKeelDepth;
      if (u > 0.86) {
        const kt = (u - 0.86) / 0.14;
        kd *= Math.max(0.05, 1 - kt * kt);
      }
      return zRabbet - kd;
    }
    return zRabbet;
  };

  return { halfBeamAt, sheerZAt, bottomZAt };
}

/**
 * Generate a single watertight parametric hull body using one of the 3 supported hull families:
 * - 'classic': wineglass/U-bilge/hard-chine displacement hull with optional tumblehome & integrated bar keel
 * - 'wigley': generalized parabolic/analytical slender hull with configurable longitudinal & vertical exponents
 * - 'hardChine': flat/V-deadrise bottom + flared planar sides (sharpie / barge / scow)
 */
function generateSingleParametricHull(
  h: HullDesignParams,
  length: number,
  beam: number,
  draft: number,
  freeboard: number,
  barKeelDepth: number,
  barKeelHalfWidth: number,
  stations: number,
  profileSteps: number,
): { mesh: HullMesh; evalFn: SingleHullEval } {
  const halfL = length * 0.5;
  const evalFn = makeSingleHullEvaluator(h, length, beam, draft, freeboard, barKeelDepth);
  const rings: Vec3[][] = [];

  if (h.family === 'wigley') {
    const vertExp = clamp(h.verticalExp, 1.3, 4.2);
    for (let i = 0; i <= stations; i++) {
      const u = i / stations;
      const x = -halfL + u * length;
      const localHalfB = evalFn.halfBeamAt(x);
      const zSheer = evalFn.sheerZAt(x);
      const halfProfile: Array<{ y: number; z: number }> = [];
      for (let s = 1; s <= profileSteps; s++) {
        const v = s / profileSteps;
        const z = -draft + v * (draft + zSheer);
        const zClamp = Math.min(0, z);
        const zeta = Math.abs(zClamp / Math.max(0.1, draft));
        const zFactor = Math.max(0.018, 1 - Math.pow(zeta, vertExp));
        const y = Math.max(0.018, localHalfB * zFactor);
        halfProfile.push({ y, z });
      }
      const ring: Vec3[] = [];
      ring.push(vec3(x, 0, -draft));
      for (let k = 0; k < halfProfile.length; k++) {
        ring.push(vec3(x, -halfProfile[k].y, halfProfile[k].z));
      }
      ring.push(vec3(x, 0, zSheer + 0.03 * localHalfB));
      for (let k = halfProfile.length - 1; k >= 0; k--) {
        ring.push(vec3(x, halfProfile[k].y, halfProfile[k].z));
      }
      rings.push(ring);
    }
    return { mesh: loftClosedRings(rings), evalFn };
  }

  if (h.family === 'hardChine') {
    const bottomFrac = clamp(h.bottomWidthFrac, 0.42, 0.96);
    const deadriseRad = (clamp(h.deadriseDeg, 0, 24) * Math.PI) / 180;
    const stepsBottom = Math.max(2, Math.floor(profileSteps * 0.4));
    const stepsSide = Math.max(3, profileSteps - stepsBottom);

    for (let i = 0; i <= stations; i++) {
      const u = i / stations;
      const x = -halfL + u * length;
      const localHalfB = evalFn.halfBeamAt(x);
      const zSheer = evalFn.sheerZAt(x);
      const zKeel = evalFn.bottomZAt(x);
      const chineY = Math.max(0.035, localHalfB * bottomFrac);
      const maxDeadriseRise = Math.min((zSheer - zKeel) * 0.36, chineY * Math.tan(deadriseRad));
      const zChine = zKeel + maxDeadriseRise;
      const deckCamber = 0.03 * localHalfB;

      const halfProfile: Array<{ y: number; z: number }> = [];
      // Crisp V/flat bottom from centerline to chine
      for (let s = 1; s <= stepsBottom; s++) {
        const f = s / stepsBottom;
        halfProfile.push({
          y: Math.max(0.02, chineY * f),
          z: zKeel + (zChine - zKeel) * f,
        });
      }
      // Flared planar topside from chine to gunwale
      for (let s = 1; s <= stepsSide; s++) {
        const f = s / stepsSide;
        const flareY = chineY + (localHalfB - chineY) * f;
        halfProfile.push({
          y: Math.max(0.025, flareY),
          z: zChine + (zSheer - zChine) * f,
        });
      }

      const ring: Vec3[] = [];
      ring.push(vec3(x, 0, zKeel));
      for (let k = 0; k < halfProfile.length; k++) {
        ring.push(vec3(x, -halfProfile[k].y, halfProfile[k].z));
      }
      ring.push(vec3(x, 0, zSheer + deckCamber));
      for (let k = halfProfile.length - 1; k >= 0; k--) {
        ring.push(vec3(x, halfProfile[k].y, halfProfile[k].z));
      }
      rings.push(ring);
    }
    return { mesh: loftClosedRings(rings), evalFn };
  }

  // Classic parametric displacement hull (generalized with maxBeamPos, rocker, flare/tumblehome, chineHardness)
  const rocker = clamp(h.rocker, 0, 1);
  const chineHard = clamp(h.chineHardness, 0, 1);
  const wineglass = clamp(h.wineglass, 0, 1);
  const tumblehome = clamp(h.tumblehome, -0.22, 0.32);

  for (let i = 0; i <= stations; i++) {
    const u = i / stations;
    const x = -halfL + u * length;
    const localHalfB = evalFn.halfBeamAt(x);
    const zSheer = evalFn.sheerZAt(x);
    const deckCamber = 0.04 * localHalfB;

    const bowT = Math.max(0, (u - 0.5) * 2);
    const sternT = Math.max(0, (0.5 - u) * 2);
    const rockerStern = 0.55 * rocker * draft * Math.pow(sternT, 2.1);
    const rockerBow = 0.75 * rocker * draft * Math.pow(bowT, 2.4);
    const zRabbet = -draft + rockerStern + rockerBow;

    let keelLocalDepth = barKeelDepth;
    if (u > 0.86) {
      const kt = (u - 0.86) / 0.14;
      keelLocalDepth *= Math.max(0.05, 1 - kt * kt);
    }
    const zKeelBot = zRabbet - keelLocalDepth;
    const minStemHalfW = Math.min(Math.max(0.025, barKeelHalfWidth * 0.65), 0.055);
    const kw = barKeelDepth > 0.02 ? Math.min(barKeelHalfWidth, localHalfB * 0.65) : Math.min(0.04, localHalfB * 0.35);

    const endPinch = 0.35 + 0.65 * Math.pow(Math.abs(u - 0.52) * 2, 1.4);
    const wineglassStrength = wineglass * endPinch * (1 - 0.8 * chineHard);

    const halfProfile: Array<{ y: number; z: number }> = [];
    if (barKeelDepth > 0.02) {
      halfProfile.push({ y: kw, z: zKeelBot });
      halfProfile.push({ y: kw, z: zRabbet });
    }

    for (let s = 1; s <= profileSteps; s++) {
      const v = s / profileSteps;
      const z = zRabbet + v * (zSheer - zRabbet);

      let yNorm: number;
      if (v < 0.62) {
        const bv = v / 0.62;
        const uBilge = Math.sin(bv * Math.PI * 0.5);
        const sBilge = bv * bv * (3 - 2 * bv);
        const smoothBilge = uBilge * (1 - wineglassStrength) + sBilge * wineglassStrength;
        // Hard-chine turn: sharper diagonal bottom rising to corner at bv ~ 0.48
        const chineBilge = bv < 0.45 ? (bv / 0.45) * 0.88 : 0.88 + ((bv - 0.45) / 0.55) * 0.12;
        yNorm = smoothBilge * (1 - chineHard) + chineBilge * chineHard;
      } else {
        const tv = (v - 0.62) / 0.38;
        const th = tumblehome >= 0 ? tumblehome * (1 - 0.65 * bowT * bowT) : tumblehome * (0.6 + 0.5 * bowT);
        yNorm = Math.max(0.35, 1.0 - th * tv * tv);
      }

      const y = kw + (localHalfB - kw) * yNorm;
      halfProfile.push({ y: Math.max(minStemHalfW, y), z });
    }

    const ring: Vec3[] = [];
    ring.push(vec3(x, 0, barKeelDepth > 0.02 ? zKeelBot : zRabbet));
    for (let k = 0; k < halfProfile.length; k++) {
      ring.push(vec3(x, -halfProfile[k].y, halfProfile[k].z));
    }
    ring.push(vec3(x, 0, zSheer + deckCamber));
    for (let k = halfProfile.length - 1; k >= 0; k--) {
      ring.push(vec3(x, halfProfile[k].y, halfProfile[k].z));
    }
    rings.push(ring);
  }

  return { mesh: loftClosedRings(rings), evalFn };
}

/**
 * Evaluate exact submerged volume and submerged lateral area (and CLR_x) below flat z = 0
 * for a watertight HullMesh in its design (z = 0) coordinate frame.
 */
function computeDesignWaterlineMetrics(mesh: HullMesh): {
  submergedVolume: number;
  approxClrX: number;
  submergedLateralArea: number;
} {
  const { positions, indices, triangleCount } = mesh;
  let vol6 = 0;
  let latArea = 0;
  let latMomentX = 0;

  // Clip each triangle against z <= 0 and accumulate exact submerged divergence volume + |ny| lateral area
  const clipZ = (p0: Vec3, p1: Vec3, p2: Vec3): Vec3[][] => {
    const pts = [p0, p1, p2];
    const out: Vec3[] = [];
    for (let i = 0; i < 3; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % 3];
      const aIn = a.z <= 0;
      const bIn = b.z <= 0;
      if (aIn) out.push(a);
      if (aIn !== bIn) {
        const t = (0 - a.z) / (b.z - a.z);
        out.push(vec3(a.x + t * (b.x - a.x), a.y + t * (b.y - a.y), 0));
      }
    }
    if (out.length < 3) return [];
    if (out.length === 3) return [[out[0], out[1], out[2]]];
    return [
      [out[0], out[1], out[2]],
      [out[0], out[2], out[3]],
    ];
  };

  for (let t = 0; t < triangleCount; t++) {
    const i0 = indices[t * 3];
    const i1 = indices[t * 3 + 1];
    const i2 = indices[t * 3 + 2];
    const a = vec3(positions[i0 * 3], positions[i0 * 3 + 1], positions[i0 * 3 + 2]);
    const b = vec3(positions[i1 * 3], positions[i1 * 3 + 1], positions[i1 * 3 + 2]);
    const c = vec3(positions[i2 * 3], positions[i2 * 3 + 1], positions[i2 * 3 + 2]);
    if (a.z >= 0 && b.z >= 0 && c.z >= 0) continue;

    for (const [q0, q1, q2] of clipZ(a, b, c)) {
      const cr = v3Cross(v3Sub(q1, q0), v3Sub(q2, q0));
      const area = 0.5 * v3Len(cr);
      if (area < 1e-9) continue;
      // Exact submerged volume by Gauss divergence theorem: int div(0,0,z) dV = int_{S_wet} z * n_z dA
      // (Bottom faces have z < 0 and outward n_z < 0 -> z * n_z > 0; top of submerged bulb subtracts cleanly!)
      const zMean = (q0.z + q1.z + q2.z) / 3;
      const nz = cr.z / (2 * area);
      vol6 += zMean * nz * area * 6;

      // Side-projected lateral resistance area (weighted by |ny| and depth-enhanced fin effectiveness!)
      const nyAbs = Math.abs(cr.y) / (2 * area);
      const xMean = (q0.x + q1.x + q2.x) / 3;
      const sideProj = area * nyAbs * (0.65 + 0.35 * nyAbs);
      latArea += sideProj;
      latMomentX += sideProj * xMean;
    }
  }

  return {
    submergedVolume: Math.max(0.01, vol6 / 6),
    approxClrX: latArea > 1e-4 ? latMomentX / latArea : 0,
    submergedLateralArea: latArea,
  };
}

/**
 * Compile a VesselBlueprint's hull, multihull outriggers/crossbeams, keel(s), and articulated rudder(s)
 * into a guaranteed-watertight, non-self-intersecting HullMesh staying well inside GPU BEM budgets (A1, A3, A4, A21).
 */
export function buildHullAssemblyFromBlueprint(bp: VesselBlueprint): BuiltHullAssembly {
  const h = bp.hull;
  const k = bp.keel;
  const r = bp.rudder;

  const length = clamp(h.length, 5, 50);
  const beam = clamp(h.beam, 1.0, 14);
  const draft = clamp(h.draft, 0.25, 5.0);
  const freeboard = clamp(h.freeboard, 0.35, 6.0);

  // Adaptive hull mesh resolution budget (A21): keeps total triangles <= ~1,650 and submerged BEM panels < 1,450!
  const isCat = h.layout === 'catamaran';
  const isTri = h.layout === 'trimaran';
  const stations = isCat ? 16 : isTri ? 14 : 24;
  const profileSteps = isCat ? 6 : isTri ? 6 : 9;

  const useBarKeel = k.type === 'bar' && h.family === 'classic';
  const barKeelDepth = useBarKeel ? clamp(k.depth, 0.05, 3.5) : 0;
  const barKeelHalfWidth = clamp(k.barHalfWidth, 0.06, Math.min(0.45, beam * 0.22));

  const primaryBuilt = generateSingleParametricHull(
    h,
    length,
    beam,
    draft,
    freeboard,
    barKeelDepth,
    barKeelHalfWidth,
    stations,
    profileSteps,
  );

  const subMeshes: HullMesh[] = [];
  let hullCenterYs: number[] = [0];
  let overallBeam = beam;
  let crossbeamTopZ = freeboard;

  if (isCat) {
    const minSpacing = beam + 1.4;
    const spacing = Math.max(minSpacing, clamp(h.hullSpacing, 3.0, 22.0));
    const halfS = spacing * 0.5;
    hullCenterYs = [-halfS, halfS];
    overallBeam = spacing + beam;

    subMeshes.push(translateMesh(primaryBuilt.mesh, 0, halfS, 0));
    subMeshes.push(translateMesh(primaryBuilt.mesh, 0, -halfS, 0));

    // Add 2 watertight crossbeams strictly between inner gunwales (zero intersection with hulls!)
    const beamSpanY = Math.max(0.4, spacing - beam - 0.14);
    const beamH = clamp(freeboard * 0.28, 0.18, 0.65);
    const beamW = clamp(length * 0.055, 0.30, 1.1);
    const zBeamCenter = freeboard * 0.88;
    crossbeamTopZ = zBeamCenter + beamH * 0.5;
    subMeshes.push(generateBoxMesh(beamW, beamSpanY, beamH, vec3(length * 0.22, 0, zBeamCenter)));
    subMeshes.push(generateBoxMesh(beamW, beamSpanY, beamH, vec3(-length * 0.24, 0, zBeamCenter)));
    // Centerline cat spine pod above crossbeams for clean centerline mast/bowsprit stepping
    const spineLen = length * 0.62;
    const spineW = clamp(beam * 0.35, 0.4, 1.4);
    subMeshes.push(
      generateBoxMesh(spineLen, spineW, beamH * 0.85, vec3(length * 0.02, 0, zBeamCenter + beamH * 0.96)),
    );
    crossbeamTopZ = zBeamCenter + beamH * 0.96 + beamH * 0.425;
  } else if (isTri) {
    const amaLen = length * clamp(h.amaLengthFrac, 0.55, 1.0);
    const amaBeam = Math.max(0.55, beam * clamp(h.amaBeamFrac, 0.22, 0.58));
    const amaDraft = Math.max(0.22, draft * clamp(h.amaDraftFrac, 0.45, 0.95));
    const amaFreeboard = Math.max(0.32, freeboard * 0.72);
    const minSpacing = beam * 0.5 + amaBeam * 0.5 + 1.2;
    const spacing = Math.max(minSpacing, clamp(h.hullSpacing * 0.65, minSpacing, 14.0));
    hullCenterYs = [0];
    overallBeam = spacing * 2 + amaBeam;

    subMeshes.push(primaryBuilt.mesh);
    const amaBuilt = generateSingleParametricHull(
      { ...h, family: 'wigley', longitudinalExp: 2.0, verticalExp: 2.0, bowSheer: h.bowSheer * 0.4, sternSheer: h.sternSheer * 0.3 },
      amaLen,
      amaBeam,
      amaDraft,
      amaFreeboard,
      0,
      0.04,
      12,
      5,
    );
    subMeshes.push(translateMesh(amaBuilt.mesh, 0, spacing, 0));
    subMeshes.push(translateMesh(amaBuilt.mesh, 0, -spacing, 0));

    // Port & Starboard crossbeams strictly outside center hull & amas (zero overlap!)
    const innerY = beam * 0.5 + 0.08;
    const outerY = spacing - amaBeam * 0.5 - 0.08;
    if (outerY - innerY > 0.25) {
      const spanY = outerY - innerY;
      const midY = 0.5 * (innerY + outerY);
      const beamH = clamp(freeboard * 0.24, 0.16, 0.50);
      const beamW = clamp(length * 0.048, 0.25, 0.85);
      const zBeam = Math.min(freeboard, amaFreeboard) * 0.85;
      for (const xOff of [length * 0.16, -length * 0.18]) {
        subMeshes.push(generateBoxMesh(beamW, spanY, beamH, vec3(xOff, midY, zBeam)));
        subMeshes.push(generateBoxMesh(beamW, spanY, beamH, vec3(xOff, -midY, zBeam)));
      }
    }
  } else {
    subMeshes.push(primaryBuilt.mesh);
  }

  // Helper to evaluate lowest hull bottom over an X span so appendages NEVER intersect the hull!
  const minBottomZOver = (xMin: number, xMax: number): number => {
    let minZ = Infinity;
    for (let s = 0; s <= 8; s++) {
      const x = xMin + (s / 8) * (xMax - xMin);
      const zb = primaryBuilt.evalFn.bottomZAt(x);
      if (zb < minZ) minZ = zb;
    }
    return minZ;
  };

  let lowestZ = -draft - barKeelDepth;
  let ballastCenterZ = -draft * 0.78 - barKeelDepth * 0.65;

  // Detached NACA Fin Keel(s)
  if (k.type === 'fin' || k.type === 'twinFin') {
    const xCenter = clamp(k.xFrac, -0.25, 0.25) * length;
    const rootChord = clamp(k.rootChord, 0.4, length * 0.45);
    const tipChord = clamp(k.tipChord, 0.25, rootChord * 1.1);
    const depth = clamp(k.depth, 0.3, 4.2);
    const thick = clamp(k.thicknessRatio, 0.08, 0.22);
    const bulbLen = k.type === 'fin' ? clamp(k.bulbLength, 0, Math.min(5.0, rootChord * 2.0)) : 0;
    const bulbRad = bulbLen > 0.1 ? clamp(k.bulbRadius, 0, 0.65) : 0;

    const xMinK = xCenter - rootChord * 0.58;
    const xMaxK = xCenter + rootChord * 0.44;
    const zTop = minBottomZOver(xMinK, xMaxK) - 0.04;
    const zBottom = zTop - depth;

    const finYs =
      k.type === 'twinFin'
        ? isCat
          ? hullCenterYs
          : [-beam * 0.5 * clamp(k.twinSpacingFrac, 0.30, 0.72), beam * 0.5 * clamp(k.twinSpacingFrac, 0.30, 0.72)]
        : isCat
          ? hullCenterYs
          : [0];

    // Slightly lift twin bilge keels on monohull so root stays cleanly below curved bilge
    const extraClearance = k.type === 'twinFin' && !isCat ? 0.08 : 0.0;
    for (const fy of finYs) {
      const fin = generateFinKeelMesh({
        xCenter,
        rootChord,
        tipChord,
        zTop: zTop - extraClearance,
        zBottom: zBottom - extraClearance,
        thicknessRatio: thick,
        bulbLength: bulbLen,
        bulbRadius: bulbRad,
      });
      subMeshes.push(translateMesh(fin, 0, fy, 0));
    }
    const keelLowest = zBottom - extraClearance - (bulbRad > 0.02 ? bulbRad * 1.65 : 0);
    if (keelLowest < lowestZ) lowestZ = keelLowest;
    ballastCenterZ = bulbRad > 0.02 ? zBottom - bulbRad * 0.85 : 0.5 * (zTop + zBottom) - depth * 0.2;
  }

  // Articulated 3D Rudder(s) — supports single centerline rudder OR twin catamaran rudders (A3!)
  const rudderSubIndices: Array<{ subIdx: number; hingeX: number; hingeY: number; hingeZ: number }> = [];
  if (r.type !== 'none') {
    const chord = clamp(r.chord, 0.25, Math.max(0.6, length * 0.15));
    const depth = clamp(r.depth, 0.4, 4.8);
    const halfThick = clamp(r.halfThickness, 0.025, Math.min(0.28, chord * 0.18));

    for (const hy of hullCenterYs) {
      if (r.type === 'transom') {
        const xLE = -length * 0.5 - 0.06;
        const zTop = Math.min(freeboard * 0.45, primaryBuilt.evalFn.sheerZAt(-length * 0.5) * 0.55);
        const zBot = Math.min(primaryBuilt.evalFn.bottomZAt(-length * 0.5) - 0.05, -draft * 0.9 - barKeelDepth * 0.7);
        const zBotEff = Math.min(zBot, zTop - Math.max(0.6, depth));
        const rud = generateRudderMesh({
          xLeadingEdge: xLE,
          chord,
          zTop,
          zBottom: zBotEff,
          halfThickness: halfThick,
        });
        const subIdx = subMeshes.length;
        subMeshes.push(translateMesh(rud, 0, hy, 0));
        rudderSubIndices.push({ subIdx, hingeX: xLE, hingeY: hy, hingeZ: 0.5 * (zTop + zBotEff) });
        if (zBotEff < lowestZ) lowestZ = zBotEff;
      } else {
        // Balanced underwater spade rudder cleanly below hull bottom
        const xLE = clamp(r.xFrac, -0.46, -0.22) * length;
        const zTop = minBottomZOver(xLE - chord, xLE) - 0.045;
        const zBot = zTop - depth;
        const rud = generateRudderMesh({
          xLeadingEdge: xLE,
          chord,
          zTop,
          zBottom: zBot,
          halfThickness: halfThick,
        });
        const subIdx = subMeshes.length;
        subMeshes.push(translateMesh(rud, 0, hy, 0));
        rudderSubIndices.push({
          subIdx,
          hingeX: xLE - chord * 0.2,
          hingeY: hy,
          hingeZ: 0.5 * (zTop + zBot),
        });
        if (zBot < lowestZ) lowestZ = zBot;
      }
    }
  }

  const merged = mergeHullMeshesWithRanges(subMeshes);
  const mesh = merged.mesh;
  const basePositions = new Float32Array(mesh.positions);
  const rudders: RudderArticulation[] = rudderSubIndices.map((info) => ({
    ...merged.ranges[info.subIdx],
    hingeX: info.hingeX,
    hingeY: info.hingeY,
    hingeZ: info.hingeZ,
  }));

  const validation = validateWatertightMesh(mesh);
  const wlMetrics = computeDesignWaterlineMetrics(mesh);

  const matSpec = HULL_MATERIAL_SPECS[h.material];
  // Scale structural shell mass smoothly with vessel size (larger ships have thicker frames/decks!)
  const scaleFactor = Math.pow(clamp(length / 12.0, 0.5, 4.0), 0.35);
  const hullShellMassKg = Math.max(120, Math.round(validation.surfaceArea * matSpec.shellKgPerM2 * scaleFactor));

  const deckZAt = (x: number, y: number): number => {
    if (isCat) {
      const distToCenter = Math.abs(y);
      const halfS = Math.abs(hullCenterYs[0]);
      if (distToCenter < Math.max(0.5, halfS - beam * 0.45)) {
        return crossbeamTopZ;
      }
    }
    const sheer = primaryBuilt.evalFn.sheerZAt(x);
    const localHB = primaryBuilt.evalFn.halfBeamAt(x);
    return sheer + 0.03 * localHB;
  };

  const bowPoint = vec3(
    length * 0.5,
    0,
    isCat ? crossbeamTopZ : primaryBuilt.evalFn.sheerZAt(length * 0.5),
  );

  const sampler: HullSurfaceSampler = {
    length,
    overallBeam,
    primaryBeam: beam,
    draftTotal: Math.max(0.3, -lowestZ),
    freeboard,
    hullCenterYs,
    deckZAt,
    bottomZAt: primaryBuilt.evalFn.bottomZAt,
    halfBeamAt: primaryBuilt.evalFn.halfBeamAt,
    bowPoint,
  };

  return {
    mesh,
    basePositions,
    rudders,
    validation,
    sampler,
    designSubmergedVolume: wlMetrics.submergedVolume,
    approxClrX: wlMetrics.approxClrX,
    submergedLateralArea: wlMetrics.submergedLateralArea,
    ballastCenterZ,
    hullShellMassKg,
    hullCentroid: validation.centroid,
  };
}

export interface RigMassSummary {
  totalRigMassKg: number;
  rigCenter: Vec3;
  rigSize: Vec3;
}

/**
 * Derive physical MassItem[] list directly from the hull geometry, rig spars, ballast setting,
 * and custom cargo/cannon payloads (solves A19!).
 */
export function buildBlueprintMassItems(
  bp: VesselBlueprint,
  hull: BuiltHullAssembly,
  rigSummary: RigMassSummary,
): { massItems: MassItem[]; resolvedBallastKg: number } {
  const s = hull.sampler;
  const items: MassItem[] = [];

  // 1. Auto-derived hull & structural deck shell mass
  // Lower hull planking, floors, and keelson are heavier than upper sheer/bulwarks, placing structural
  // hull CG slightly below the raw geometric centroid of the enclosed hollow volume.
  const structZ = Math.min(hull.hullCentroid.z, (s.freeboard - bp.hull.draft) * 0.22);
  items.push({
    id: 'hull_struct',
    name: `Hull Shell (${HULL_MATERIAL_SPECS[bp.hull.material].label})`,
    category: 'hull',
    massKg: hull.hullShellMassKg,
    position: vec3(hull.hullCentroid.x, hull.hullCentroid.y, structZ),
    size: vec3(s.length * 0.86, s.overallBeam * 0.82, (s.draftTotal + s.freeboard) * 0.72),
    enabled: true,
  });

  // 2. Auto-derived masts, yards, booms & standing rigging mass
  if (rigSummary.totalRigMassKg > 1) {
    items.push({
      id: 'rig_struct',
      name: 'Masts, Spars & Standing Rig',
      category: 'rig',
      massKg: Math.round(rigSummary.totalRigMassKg),
      position: { ...rigSummary.rigCenter },
      size: { ...rigSummary.rigSize },
      enabled: true,
    });
  }

  // 3. Custom payload items (cargo, cannons, crew)
  let customMassKg = 0;
  for (const ci of bp.mass.customItems) {
    if (ci.enabled && ci.massKg > 0) customMassKg += ci.massKg;
  }

  // 4. Ballast: either auto-balanced to float cleanly on the design waterline z = 0, or explicit user value
  const designDisplacementKg = hull.designSubmergedVolume * SEAWATER_DENSITY;
  const nonBallastKg = hull.hullShellMassKg + rigSummary.totalRigMassKg + customMassKg;
  let ballastKg = bp.mass.ballastKg;
  if (bp.mass.autoBallast) {
    // Target ~98% of design waterline volume so vessel sits right on its designed beam & stability lines
    const targetTotalKg = designDisplacementKg * 0.98;
    const minBallast = bp.hull.layout === 'monohull' ? Math.max(80, designDisplacementKg * 0.22) : 0;
    ballastKg = Math.round(Math.max(minBallast, targetTotalKg - nonBallastKg));
  }
  ballastKg = Math.max(0, Math.round(ballastKg));

  if (ballastKg > 0) {
    const bx = clamp(bp.mass.ballastXFrac, -0.25, 0.25) * s.length + (bp.keel.type === 'fin' ? bp.keel.xFrac * s.length : 0);
    const isFinBulb = bp.keel.type === 'fin' && bp.keel.bulbRadius > 0.04;
    items.push({
      id: 'ballast_keel',
      name: isFinBulb ? 'Keel Lead Bulb Ballast' : 'Bilge / Keel Ballast',
      category: 'ballast',
      massKg: ballastKg,
      position: vec3(bx, 0, hull.ballastCenterZ),
      size: isFinBulb
        ? vec3(Math.max(1.0, bp.keel.bulbLength), Math.max(0.25, bp.keel.bulbRadius * 2), Math.max(0.25, bp.keel.bulbRadius * 1.6))
        : vec3(s.length * 0.42, Math.max(0.35, s.primaryBeam * 0.35), Math.max(0.35, s.draftTotal * 0.28)),
      enabled: true,
    });
  }

  for (const ci of bp.mass.customItems) {
    items.push({
      ...ci,
      position: { ...ci.position },
      size: { ...ci.size },
    });
  }

  return { massItems: items, resolvedBallastKg: ballastKg };
}
