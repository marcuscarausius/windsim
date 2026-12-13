import { Vec3, vec3 } from '../math/vec3';
import { MassItem } from '../physics/mass';
import {
  HullMesh,
  RudderArticulation,
  buildHullMesh,
  mergeHullMeshes,
  mergeHullMeshesWithRanges,
} from './mesh';

export interface ClassicHullParams {
  /** Overall hull length along X (m) */
  length: number;
  /** Maximum beam along Y (m) */
  beam: number;
  /** Canoe body draft below z=0 (m) */
  draft: number;
  /** Freeboard at midships above z=0 (m) */
  freeboard: number;
  /** Sheer rise at bow (m) */
  bowSheer: number;
  /** Sheer rise at stern (m) */
  sternSheer: number;
  /** Inward tumblehome fraction at upper topsides (0 = vertical, 0.22 = classic warship) */
  tumblehome: number;
  /** Stern transom half-beam fraction of max half-beam (0.1..0.75) */
  transomFraction: number;
  /** Bow fullness exponent (smaller = fuller bluff bow, larger = finer clipper bow) */
  bowExponent: number;
  /** Protruding bar/full keel depth below canoe body (m) */
  keelDepth: number;
  /** Keel half-thickness (m): ~0.18 for timber bar keel, ~0.25 for full keel */
  keelHalfWidth: number;
  /** Wineglass hollow/deadwood factor (0 = flat bottom, 1 = deep wineglass S-section) */
  wineglass: number;
  /** Longitudinal stations */
  stations: number;
  /** Vertical profile subdivisions per side */
  profileSteps: number;
}

export interface RudderParams {
  xLeadingEdge: number;
  chord: number;
  zTop: number;
  zBottom: number;
  halfThickness: number;
}

export interface FinKeelParams {
  xCenter: number;
  rootChord: number;
  tipChord: number;
  zTop: number;
  zBottom: number;
  thicknessRatio: number;
  bulbLength: number;
  bulbRadius: number;
}

export interface VesselPreset {
  id: string;
  name: string;
  subtitle: string;
  mesh: HullMesh;
  /** Un-deflected base vertex positions (used when articulating the 3D rudder) */
  basePositions: Float32Array;
  /** Optional articulated 3D rudder hinge & sub-mesh vertex range */
  rudder?: RudderArticulation;
  defaultMassItems: MassItem[];
  rigStyle: 'frigate' | 'cutter' | 'sloop' | 'none';
  dimensions: {
    length: number;
    beam: number;
    draftTotal: number;
    freeboard: number;
  };
}

/**
 * Create an exact watertight axis-aligned box centered at `center` with dimensions (lx, ly, lz).
 * Used for analytical hydrostatic validation tests (Archimedes, GM, GZ).
 */
export function generateBoxMesh(
  lx: number,
  ly: number,
  lz: number,
  center: Vec3 = vec3(0, 0, 0),
): HullMesh {
  const hx = lx * 0.5;
  const hy = ly * 0.5;
  const hz = lz * 0.5;
  const cx = center.x;
  const cy = center.y;
  const cz = center.z;

  const positions = new Float32Array([
    cx - hx, cy - hy, cz - hz, // 0: - - -
    cx + hx, cy - hy, cz - hz, // 1: + - -
    cx + hx, cy + hy, cz - hz, // 2: + + -
    cx - hx, cy + hy, cz - hz, // 3: - + -
    cx - hx, cy - hy, cz + hz, // 4: - - +
    cx + hx, cy - hy, cz + hz, // 5: + - +
    cx + hx, cy + hy, cz + hz, // 6: + + +
    cx - hx, cy + hy, cz + hz, // 7: - + +
  ]);

  // All faces CCW when viewed from outside (outward normals)
  const indices = new Uint32Array([
    // Bottom (-Z)
    0, 3, 2, 0, 2, 1,
    // Top (+Z)
    4, 5, 6, 4, 6, 7,
    // Front (+X)
    1, 2, 6, 1, 6, 5,
    // Back (-X)
    0, 4, 7, 0, 7, 3,
    // Port (+Y)
    3, 7, 6, 3, 6, 2,
    // Starboard (-Y)
    0, 1, 5, 0, 5, 4,
  ]);

  return buildHullMesh(positions, indices);
}

/**
 * Helper: loft a closed ring of cross-sections along X with watertight planar end caps.
 * Every ring has `M` vertices ordered counter-clockwise when looking toward -X (from bow toward stern),
 * so connecting ring `i` (aft) to ring `i+1` (forward) produces outward-facing CCW triangles.
 */
export function loftClosedRings(rings: Vec3[][]): HullMesh {
  const numRings = rings.length;
  const ringLen = rings[0].length;
  const positions: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i < numRings; i++) {
    for (let j = 0; j < ringLen; j++) {
      const p = rings[i][j];
      positions.push(p.x, p.y, p.z);
    }
  }

  // Side quads between consecutive stations
  // Verify outward normal:
  // Going aft -> forward (+X) from i to i+1, and around ring in CCW-looking-from-+X direction:
  // Let ring go: bottom(0, -z) -> starboard(-y, 0) -> top(0, +z) -> port(+y, 0).
  // Wait: looking from +X toward -X: right is -Y (starboard), up is +Z, left is +Y (port), down is -Z.
  // So bottom -> starboard(-Y) -> top(+Z) -> port(+Y) is COUNTER-CLOCKWISE when viewed from +X!
  // Check outward normal for quad (a=ring[i][j], b=ring[i+1][j], c=ring[i+1][jNext], d=ring[i][jNext]):
  // At bottom (0, 0, -1): b-a = (+1, 0, 0), d-a = (0, -1, 0) (toward starboard).
  // (b-a) x (d-a) = (+1,0,0) x (0,-1,0) = (0, 0, -1) = OUTWARD!
  // Therefore triangles (a, b, c) and (a, c, d) are OUTWARD-FACING!
  const halfRing = Math.floor(ringLen / 2);
  for (let i = 0; i < numRings - 1; i++) {
    const r0 = i * ringLen;
    const r1 = (i + 1) * ringLen;
    for (let j = 0; j < ringLen; j++) {
      const jNext = (j + 1) % ringLen;
      const a = r0 + j;
      const b = r1 + j;
      const c = r1 + jNext;
      const d = r0 + jNext;
      // Mirror quad triangulation diagonal across the Y=0 symmetry plane so port and starboard
      // triangles are exact mirror reflections (guarantees zero spurious yaw/roll bias at 0 deg!).
      if (j < halfRing) {
        indices.push(a, b, c);
        indices.push(a, c, d);
      } else {
        indices.push(a, b, d);
        indices.push(b, c, d);
      }
    }
  }

  // Aft cap (ring 0, outward normal points -X):
  // Since ring is CCW viewed from +X, it is CW viewed from -X -> reverse order with centroid!
  const aftCenterIdx = positions.length / 3;
  let ax = 0, ay = 0, az = 0;
  for (const p of rings[0]) {
    ax += p.x;
    ay += p.y;
    az += p.z;
  }
  positions.push(ax / ringLen, ay / ringLen, az / ringLen);
  for (let j = 0; j < ringLen; j++) {
    const jNext = (j + 1) % ringLen;
    // Outward normal points along -axis (e.g. -X for stern cap, -Z for keel tip cap)
    indices.push(aftCenterIdx, j, jNext);
  }

  // Forward cap (last ring, outward normal points +axis):
  const fwdBase = (numRings - 1) * ringLen;
  const fwdCenterIdx = positions.length / 3;
  let fx = 0, fy = 0, fz = 0;
  for (const p of rings[numRings - 1]) {
    fx += p.x;
    fy += p.y;
    fz += p.z;
  }
  positions.push(fx / ringLen, fy / ringLen, fz / ringLen);
  for (let j = 0; j < ringLen; j++) {
    const jNext = (j + 1) % ringLen;
    // Outward normal points along +axis (e.g. +X for bow cap, +Z for keel root cap)
    indices.push(fwdCenterIdx, fwdBase + jNext, fwdBase + j);
  }

  return buildHullMesh(new Float32Array(positions), new Uint32Array(indices));
}

/**
 * Parametric classic displacement hull with integrated wineglass deadwood and timber bar keel / full keel.
 * Covers Age-of-Sail frigates, traditional full-keel cutters, and canoe bodies (when keelDepth = 0).
 */
export function generateClassicDisplacementHull(p: ClassicHullParams): HullMesh {
  const halfL = p.length * 0.5;
  const halfB = p.beam * 0.5;
  const rings: Vec3[][] = [];

  for (let i = 0; i <= p.stations; i++) {
    // u in [0, 1] from stern (-halfL) to bow (+halfL)
    const u = i / p.stations;
    const x = -halfL + u * p.length;

    // Longitudinal beam envelope (max beam slightly forward of midships at u ~ 0.55)
    let beamEnv: number;
    if (u >= 0.55) {
      const t = (u - 0.55) / 0.45; // 0 at midships -> 1 at stem
      beamEnv = Math.pow(Math.max(0, 1 - Math.pow(t, p.bowExponent)), 0.72);
    } else {
      const t = (0.55 - u) / 0.55; // 0 at midships -> 1 at stern
      beamEnv = p.transomFraction + (1 - p.transomFraction) * Math.pow(Math.max(0, 1 - t * t), 0.75);
    }
    // Keep tiny non-zero stem thickness at u=1 so end cap is valid & non-degenerate
    const minStemHalfW = Math.min(p.keelHalfWidth * 0.65, 0.06);
    const localHalfB = Math.max(minStemHalfW * 1.4, halfB * beamEnv);

    // Sheer line (deck edge height)
    const bowT = Math.max(0, (u - 0.5) * 2);
    const sternT = Math.max(0, (0.5 - u) * 2);
    const zSheer = p.freeboard + p.bowSheer * bowT * bowT + p.sternSheer * sternT * sternT;
    const deckCamber = 0.04 * localHalfB;

    // Canoe body bottom (rocker lifts at bow & stern)
    const rockerStern = 0.35 * p.draft * Math.pow(sternT, 2.2);
    const rockerBow = 0.55 * p.draft * Math.pow(bowT, 2.6);
    const zRabbet = -p.draft + rockerStern + rockerBow;

    // Structural bar keel / full keel bottom profile along length
    // Tapers up sharply at extreme forefoot (u > 0.88) and stops cleanly at sternpost (u = 0)
    let keelLocalDepth = p.keelDepth;
    if (u > 0.86) {
      const kt = (u - 0.86) / 0.14;
      keelLocalDepth *= Math.max(0.05, 1 - kt * kt);
    } else if (u < 0.06) {
      // Full depth right to sternpost (classic bar/full keel)
      keelLocalDepth *= 1.0;
    }
    const zKeelBot = zRabbet - keelLocalDepth;
    const kw = Math.min(p.keelHalfWidth, localHalfB * 0.7);

    // Wineglass / deadwood pinching factor stronger toward stern and bow
    const endPinch = 0.35 + 0.65 * Math.pow(Math.abs(u - 0.52) * 2, 1.4);
    const wineglassStrength = p.wineglass * endPinch;

    // Build half-profile (y >= 0) from bottom keel corner up to deck gunwale
    const halfProfile: Array<{ y: number; z: number }> = [];

    if (p.keelDepth > 0.02) {
      // Crisp 90-degree bottom corner & vertical keel side up to rabbet
      halfProfile.push({ y: kw, z: zKeelBot });
      halfProfile.push({ y: kw, z: zRabbet });
    }

    for (let s = 1; s <= p.profileSteps; s++) {
      const v = s / p.profileSteps; // 0 = rabbet -> 1 = sheer/gunwale
      const z = zRabbet + v * (zSheer - zRabbet);

      // Base bilge curve (full rounded bilge reaching max beam around v ~ 0.65)
      let yNorm: number;
      if (v < 0.65) {
        const bv = v / 0.65;
        // Blend between smooth U-bilge and S-shaped wineglass hollow near garboard
        const uBilge = Math.sin(bv * Math.PI * 0.5);
        const sBilge = bv * bv * (3 - 2 * bv);
        yNorm = uBilge * (1 - wineglassStrength) + sBilge * wineglassStrength;
      } else {
        // Upper topsides: apply tumblehome inward curve above max beam
        const tv = (v - 0.65) / 0.35;
        const th = p.tumblehome * (1 - 0.65 * bowT * bowT); // less tumblehome at flaring bow
        yNorm = 1.0 - th * tv * tv;
      }

      const y = kw + (localHalfB - kw) * yNorm;
      halfProfile.push({ y: Math.max(minStemHalfW, y), z });
    }

    // Construct full closed CCW ring (viewed from +X toward -X):
    // Bottom centerline -> Starboard (-Y) bottom-to-gunwale -> Deck centerline -> Port (+Y) gunwale-to-bottom
    const ring: Vec3[] = [];
    // Bottom keel centerline
    ring.push(vec3(x, 0, p.keelDepth > 0.02 ? zKeelBot : zRabbet));
    // Starboard side (-Y) ascending
    for (let k = 0; k < halfProfile.length; k++) {
      ring.push(vec3(x, -halfProfile[k].y, halfProfile[k].z));
    }
    // Deck centerline
    ring.push(vec3(x, 0, zSheer + deckCamber));
    // Port side (+Y) descending
    for (let k = halfProfile.length - 1; k >= 0; k--) {
      ring.push(vec3(x, halfProfile[k].y, halfProfile[k].z));
    }

    rings.push(ring);
  }

  return loftClosedRings(rings);
}

/**
 * Generate a watertight foil-shaped rudder (NACA symmetric profile with a crisp sharp trailing edge at y=0)
 * by lofting horizontal foil sections vertically from zBottom to zTop.
 */
export function generateRudderMesh(r: RudderParams): HullMesh {
  const zStations = 6;
  const foilPts = 10;
  const foilRings: Vec3[][] = [];

  for (let s = 0; s <= zStations; s++) {
    const v = s / zStations;
    const z = r.zBottom + v * (r.zTop - r.zBottom);
    const xLE = r.xLeadingEdge;

    // Clockwise viewed from +Z: LE -> Starboard (-Y) -> sharp TE (y=0) -> Port (+Y)
    const ring: Vec3[] = [];
    for (let i = 0; i < foilPts; i++) {
      const c = i / foilPts; // 0 = LE -> <1 near TE
      const x = xLE - c * r.chord;
      const yt =
        5 *
        (0.2969 * Math.sqrt(Math.max(0.002, c)) -
          0.126 * c -
          0.3516 * c * c +
          0.2843 * c * c * c -
          0.1015 * c * c * c * c);
      const y = -Math.max(0.006, r.halfThickness * (yt / 0.6));
      ring.push(vec3(x, i === 0 ? 0 : y, z));
    }
    ring.push(vec3(xLE - r.chord, 0, z)); // Crisp sharp trailing edge at y = 0!
    for (let i = foilPts - 1; i >= 1; i--) {
      const c = i / foilPts;
      const x = xLE - c * r.chord;
      const yt =
        5 *
        (0.2969 * Math.sqrt(Math.max(0.002, c)) -
          0.126 * c -
          0.3516 * c * c +
          0.2843 * c * c * c -
          0.1015 * c * c * c * c);
      const y = Math.max(0.006, r.halfThickness * (yt / 0.6));
      ring.push(vec3(x, y, z));
    }
    foilRings.push(ring);
  }

  return loftClosedRings(foilRings);
}

/**
 * Standalone watertight NACA 0012 vertical hydrofoil mesh (for lifting-line validation benchmarks).
 */
export function generateNaca0012FoilMesh(
  chord = 1.0,
  span = 2.0,
  zTop = -0.02,
): HullMesh {
  return generateFinKeelMesh({
    xCenter: 0,
    rootChord: chord,
    tipChord: chord,
    zTop,
    zBottom: zTop - span,
    thicknessRatio: 0.12,
    bulbLength: 0,
    bulbRadius: 0,
  });
}

/**
 * Generate a watertight modern NACA fin keel + optional torpedo lead bulb.
 */
export function generateFinKeelMesh(k: FinKeelParams): HullMesh {
  const zStations = 8;
  const foilPts = 12;
  const rings: Vec3[][] = [];

  // Loft along X? Since root chord != tip chord, let's build horizontal foil sections
  // and loft vertically from zBottom to zTop!
  // Let's check winding for vertical loft along +Z (from zBottom to zTop):
  // If ring is CCW when viewed from +Z (from above): (+X, 0) -> (0, +Y) -> (-X, 0) -> (0, -Y).
  // Then connecting ring[i] (lower) to ring[i+1] (upper):
  // At (+X, 0): b-a = (0,0,+1), d-a = (0,+1,0) -> (b-a)x(d-a) = (-1,0,0) INWARD!
  // So for +Z loft, if ring is CLOCKWISE viewed from +Z: (+X,0) -> (0,-Y) -> (-X,0) -> (0,+Y):
  // (b-a)x(d-a) = (0,0,+1) x (0,-1,0) = (+1, 0, 0) OUTWARD!
  const foilRings: Vec3[][] = [];
  for (let s = 0; s <= zStations; s++) {
    const v = s / zStations; // 0 = tip (bottom) -> 1 = root (top)
    const z = k.zBottom + v * (k.zTop - k.zBottom);
    const chord = k.tipChord + v * (k.rootChord - k.tipChord);
    const xLE = k.xCenter + chord * 0.42;
    const maxHalfT = chord * k.thicknessRatio * 0.5;

    // Clockwise viewed from +Z: LE -> Starboard (-Y) -> TE -> Port (+Y)
    const ring: Vec3[] = [];
    for (let i = 0; i < foilPts; i++) {
      const c = i / foilPts; // 0 = LE -> <1 near TE
      const x = xLE - c * chord;
      const yt =
        5 *
        (0.2969 * Math.sqrt(Math.max(0.002, c)) -
          0.126 * c -
          0.3516 * c * c +
          0.2843 * c * c * c -
          0.1015 * c * c * c * c);
      const y = -Math.max(0.006, maxHalfT * (yt / 0.6));
      ring.push(vec3(x, i === 0 ? 0 : y, z));
    }
    ring.push(vec3(xLE - chord, 0, z));
    for (let i = foilPts - 1; i >= 1; i--) {
      const c = i / foilPts;
      const x = xLE - c * chord;
      const yt =
        5 *
        (0.2969 * Math.sqrt(Math.max(0.002, c)) -
          0.126 * c -
          0.3516 * c * c +
          0.2843 * c * c * c -
          0.1015 * c * c * c * c);
      const y = Math.max(0.006, maxHalfT * (yt / 0.6));
      ring.push(vec3(x, y, z));
    }
    foilRings.push(ring);
  }

  // Loft the foil vertically using the exact same ring topology
  const finMesh = loftClosedRings(foilRings);

  if (k.bulbRadius <= 0.02 || k.bulbLength <= 0.05) {
    return finMesh;
  }

  // Add a watertight torpedo ballast bulb at zBottom (lofted along X)
  const bStations = 12;
  const bRadPts = 12;
  const xMin = k.xCenter - k.bulbLength * 0.55;
  const zCenter = k.zBottom - k.bulbRadius * 0.85;
  for (let i = 0; i <= bStations; i++) {
    const u = i / bStations; // 0 = tail -> 1 = nose
    const x = xMin + u * k.bulbLength;
    const rEnv = Math.max(0.02, Math.sin(Math.pow(u, 0.78) * Math.PI));
    const ry = k.bulbRadius * rEnv;
    const rz = k.bulbRadius * 0.78 * rEnv;

    // CCW viewed from +X: bottom -> starboard (-Y) -> top -> port (+Y)
    const ring: Vec3[] = [];
    for (let j = 0; j < bRadPts; j++) {
      const ang = (j / bRadPts) * Math.PI * 2;
      const y = -Math.sin(ang) * ry;
      const z = zCenter - Math.cos(ang) * rz;
      ring.push(vec3(x, y, z));
    }
    rings.push(ring);
  }
  const bulbMesh = loftClosedRings(rings);

  return mergeHullMeshes([finMesh, bulbMesh]);
}

export function generateWigleyHull(
  length = 16.0,
  beam = 1.6,
  draft = 1.0,
  freeboard = 0.7,
  stations = 32,
  profileSteps = 10,
): HullMesh {
  const halfL = length * 0.5;
  const halfB = beam * 0.5;
  const rings: Vec3[][] = [];

  for (let i = 0; i <= stations; i++) {
    const u = i / stations;
    const x = -halfL + u * length;
    const xi = (2 * x) / length; // [-1, 1]
    const xFactor = Math.max(0.015, 1 - xi * xi);

    const halfProfile: Array<{ y: number; z: number }> = [];
    for (let s = 1; s <= profileSteps; s++) {
      const v = s / profileSteps;
      const z = -draft + v * (draft + freeboard);
      const zClamp = Math.min(0, z);
      const zeta = zClamp / draft; // [-1, 0]
      const zFactor = Math.max(0.015, 1 - zeta * zeta);
      const y = Math.max(0.015, halfB * xFactor * zFactor);
      halfProfile.push({ y, z });
    }

    // Closed CCW ring (viewed from +X toward -X): bottom -> stbd(-Y) -> deck -> port(+Y)
    const ring: Vec3[] = [];
    ring.push(vec3(x, 0, -draft));
    for (let k = 0; k < halfProfile.length; k++) {
      ring.push(vec3(x, -halfProfile[k].y, halfProfile[k].z));
    }
    ring.push(vec3(x, 0, freeboard + 0.03));
    for (let k = halfProfile.length - 1; k >= 0; k--) {
      ring.push(vec3(x, halfProfile[k].y, halfProfile[k].z));
    }
    rings.push(ring);
  }

  return loftClosedRings(rings);
}

/**
 * Build the naval presets spanning historical bar-keel -> full-keel -> modern fin-keel -> Wigley benchmark.
 */
export function createVesselPresets(): VesselPreset[] {
  // ---------------------------------------------------------------------------
  // 1. Age-of-Sail Frigate: wineglass hull, tumblehome, structural timber bar keel
  // ---------------------------------------------------------------------------
  const frigateHull = generateClassicDisplacementHull({
    length: 36.0,
    beam: 9.6,
    draft: 3.1,
    freeboard: 3.4,
    bowSheer: 1.35,
    sternSheer: 1.95,
    tumblehome: 0.22,
    transomFraction: 0.52,
    bowExponent: 2.35,
    keelDepth: 0.65, // Structural oak bar keel
    keelHalfWidth: 0.22,
    wineglass: 0.68,
    stations: 28,
    profileSteps: 10,
  });
  const frigateRudder = generateRudderMesh({
    xLeadingEdge: -18.08,
    chord: 1.35,
    zTop: 1.2,
    zBottom: -3.45,
    halfThickness: 0.16,
  });
  const frigateMerged = mergeHullMeshesWithRanges([frigateHull, frigateRudder]);
  const frigateMesh = frigateMerged.mesh;
  const frigateRudderInfo: RudderArticulation = {
    ...frigateMerged.ranges[1],
    hingeX: -18.08,
    hingeZ: -1.1,
  };

  const frigateMass: MassItem[] = [
    {
      id: 'hull',
      name: 'Oak Hull & Decks',
      category: 'hull',
      massKg: 310000,
      position: vec3(-0.3, 0, 1.05),
      size: vec3(32, 8.2, 5.4),
      enabled: true,
    },
    {
      id: 'ballast',
      name: 'Iron Pig Ballast (Bilge)',
      category: 'ballast',
      massKg: 115000,
      position: vec3(0.4, 0, -2.55),
      size: vec3(18, 3.0, 0.9),
      enabled: true,
    },
    {
      id: 'rig',
      name: '3 Masts, Yards & Standing Rig',
      category: 'rig',
      massKg: 32000,
      position: vec3(0.5, 0, 10.5),
      size: vec3(24, 1.5, 22),
      enabled: true,
    },
    {
      id: 'cannons_port',
      name: 'Port Broadside (14 × 12-pdr)',
      category: 'cannons',
      massKg: 24000,
      position: vec3(0.0, 3.6, 1.55),
      size: vec3(22, 1.4, 1.0),
      enabled: true,
    },
    {
      id: 'cannons_stbd',
      name: 'Starboard Broadside (14 × 12-pdr)',
      category: 'cannons',
      massKg: 24000,
      position: vec3(0.0, -3.6, 1.55),
      size: vec3(22, 1.4, 1.0),
      enabled: true,
    },
    {
      id: 'cargo_fwd',
      name: 'Forward Cargo & Stores',
      category: 'cargo',
      massKg: 28000,
      position: vec3(6.5, 0, -1.1),
      size: vec3(8, 4.5, 2.0),
      enabled: true,
    },
    {
      id: 'cargo_aft',
      name: 'Aft Cargo & Powder Magazine',
      category: 'cargo',
      massKg: 28000,
      position: vec3(-6.5, 0, -1.1),
      size: vec3(8, 4.5, 2.0),
      enabled: true,
    },
  ];

  // ---------------------------------------------------------------------------
  // 2. Traditional Full-Keel Cutter: wineglass S-sections, deep integrated full keel
  // ---------------------------------------------------------------------------
  const cutterHull = generateClassicDisplacementHull({
    length: 11.5,
    beam: 3.65,
    draft: 0.92,
    freeboard: 1.05,
    bowSheer: 0.35,
    sternSheer: 0.25,
    tumblehome: 0.04,
    transomFraction: 0.38,
    bowExponent: 2.1,
    keelDepth: 1.05, // Deep integrated full keel
    keelHalfWidth: 0.18,
    wineglass: 0.45,
    stations: 24,
    profileSteps: 10,
  });
  const cutterRudder = generateRudderMesh({
    xLeadingEdge: -5.8,
    chord: 0.65,
    zTop: 0.35,
    zBottom: -1.80,
    halfThickness: 0.06,
  });
  const cutterMerged = mergeHullMeshesWithRanges([cutterHull, cutterRudder]);
  const cutterMesh = cutterMerged.mesh;
  const cutterRudderInfo: RudderArticulation = {
    ...cutterMerged.ranges[1],
    hingeX: -5.8,
    hingeZ: -0.7,
  };

  const cutterMass: MassItem[] = [
    {
      id: 'hull',
      name: 'Timber Hull & Cabin',
      category: 'hull',
      massKg: 3800,
      position: vec3(-0.15, 0, -0.15),
      size: vec3(10.0, 3.0, 1.5),
      enabled: true,
    },
    {
      id: 'ballast',
      name: 'Full-Keel Lead Ballast',
      category: 'ballast',
      massKg: 4800,
      position: vec3(0.05, 0, -1.62),
      size: vec3(5.6, 0.36, 0.6),
      enabled: true,
    },
    {
      id: 'rig',
      name: 'Spruce Mast & Gaff Rig',
      category: 'rig',
      massKg: 320,
      position: vec3(0.6, 0, 4.4),
      size: vec3(1.5, 0.4, 10.5),
      enabled: true,
    },
    {
      id: 'cargo_fwd',
      name: 'Cruising Stores & Anchor Chain',
      category: 'cargo',
      massKg: 500,
      position: vec3(2.2, 0, -0.35),
      size: vec3(2.2, 1.4, 0.8),
      enabled: true,
    },
    {
      id: 'cargo_aft',
      name: 'Crew & Water Tanks',
      category: 'cargo',
      massKg: 500,
      position: vec3(-1.8, 0, -0.2),
      size: vec3(2.0, 1.8, 0.7),
      enabled: true,
    },
  ];

  // ---------------------------------------------------------------------------
  // 3. Modern Fin-Keel Sloop: flat canoe body, deep NACA fin keel + bulb, spade rudder
  // ---------------------------------------------------------------------------
  const sloopCanoe = generateClassicDisplacementHull({
    length: 12.2,
    beam: 3.85,
    draft: 0.62,
    freeboard: 1.18,
    bowSheer: 0.25,
    sternSheer: 0.12,
    tumblehome: 0.0,
    transomFraction: 0.76,
    bowExponent: 1.85,
    keelDepth: 0.0,
    keelHalfWidth: 0.04,
    wineglass: 0.12,
    stations: 24,
    profileSteps: 9,
  });
  const sloopFin = generateFinKeelMesh({
    xCenter: 0.25,
    rootChord: 1.65,
    tipChord: 1.15,
    zTop: -0.65,
    zBottom: -2.25,
    thicknessRatio: 0.13,
    bulbLength: 2.1,
    bulbRadius: 0.24,
  });
  const sloopRudder = generateRudderMesh({
    xLeadingEdge: -4.75,
    chord: 0.55,
    zTop: -0.54, // Cleanly below canoe body bottom (-0.495 m at x = -4.75) with zero self-intersection
    zBottom: -1.85,
    halfThickness: 0.055,
  });
  const sloopMerged = mergeHullMeshesWithRanges([sloopCanoe, sloopFin, sloopRudder]);
  const sloopMesh = sloopMerged.mesh;
  const sloopRudderInfo: RudderArticulation = {
    ...sloopMerged.ranges[2],
    hingeX: -4.85, // Balanced spade rudder post at ~20% chord
    hingeZ: -1.0,
  };

  const sloopMass: MassItem[] = [
    {
      id: 'hull',
      name: 'Composite Canoe Hull & Deck',
      category: 'hull',
      massKg: 3500,
      position: vec3(-0.35, 0, 0.35),
      size: vec3(11.4, 3.4, 1.5),
      enabled: true,
    },
    {
      id: 'ballast',
      name: 'Deep Lead Keel Bulb',
      category: 'ballast',
      massKg: 2950,
      position: vec3(0.25, 0, -2.35),
      size: vec3(2.1, 0.48, 0.4),
      enabled: true,
    },
    {
      id: 'rig',
      name: 'Carbon Mast & Boom',
      category: 'rig',
      massKg: 280,
      position: vec3(0.55, 0, 7.2),
      size: vec3(1.2, 0.3, 16.5),
      enabled: true,
    },
    {
      id: 'cargo_crew',
      name: 'Crew on Rail (Movable)',
      category: 'cargo',
      massKg: 480,
      position: vec3(-1.4, 0.0, 1.15),
      size: vec3(2.5, 0.6, 0.9),
      enabled: true,
    },
  ];

  // ---------------------------------------------------------------------------
  // 4. Wigley Parabolic Hull (Canonical Naval Architecture Wave-Resistance Benchmark)
  // ---------------------------------------------------------------------------
  const wigleyMesh = generateWigleyHull(16.0, 1.6, 1.0, 0.75, 32, 10);
  // Exact analytical submerged volume of Wigley hull: V = (4/9) * L * B * T = 11.3778 m^3 -> ~11.66 tonnes
  const wigleyMass: MassItem[] = [
    {
      id: 'hull',
      name: 'Wigley Parabolic Hull (L/B=10)',
      category: 'hull',
      massKg: 5800,
      position: vec3(0, 0, -0.25),
      size: vec3(14.0, 1.4, 1.2),
      enabled: true,
    },
    {
      id: 'ballast',
      name: 'Keel Trim Ballast',
      category: 'ballast',
      massKg: 5860,
      position: vec3(0, 0, -0.86),
      size: vec3(10.0, 0.45, 0.25),
      enabled: true,
    },
  ];

  return [
    {
      id: 'frigate',
      name: 'Age-of-Sail Frigate (36m)',
      subtitle: 'Wineglass hull · Tumblehome · Timber bar keel · 28-gun broadside',
      mesh: frigateMesh,
      basePositions: new Float32Array(frigateMesh.positions),
      rudder: frigateRudderInfo,
      defaultMassItems: frigateMass,
      rigStyle: 'frigate',
      dimensions: { length: 36.0, beam: 9.6, draftTotal: 3.75, freeboard: 3.4 },
    },
    {
      id: 'cutter',
      name: 'Traditional Full-Keel Cutter (11.5m)',
      subtitle: 'Deep S-frame wineglass · Integrated full keel · Gaff rig',
      mesh: cutterMesh,
      basePositions: new Float32Array(cutterMesh.positions),
      rudder: cutterRudderInfo,
      defaultMassItems: cutterMass,
      rigStyle: 'cutter',
      dimensions: { length: 11.5, beam: 3.65, draftTotal: 1.97, freeboard: 1.05 },
    },
    {
      id: 'sloop',
      name: 'Modern Fin-Keel Sloop (12.2m)',
      subtitle: 'Wide canoe body · NACA fin keel + lead bulb · Spade rudder',
      mesh: sloopMesh,
      basePositions: new Float32Array(sloopMesh.positions),
      rudder: sloopRudderInfo,
      defaultMassItems: sloopMass,
      rigStyle: 'sloop',
      dimensions: { length: 12.2, beam: 3.85, draftTotal: 2.5, freeboard: 1.18 },
    },
    {
      id: 'wigley',
      name: 'Wigley Benchmark Hull (16m)',
      subtitle: 'Canonical parabolic towing-tank hull (L/B=10, B/T=1.6) · Michell validation',
      mesh: wigleyMesh,
      basePositions: new Float32Array(wigleyMesh.positions),
      defaultMassItems: wigleyMass,
      rigStyle: 'none',
      dimensions: { length: 16.0, beam: 1.6, draftTotal: 1.0, freeboard: 0.75 },
    },
  ];
}
