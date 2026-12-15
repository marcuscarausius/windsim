import { SailKind } from '../geometry/sailplan';
import { MassItem } from '../physics/mass';

export type HullFamily = 'classic' | 'wigley' | 'hardChine';
export type MultihullLayout = 'monohull' | 'catamaran' | 'trimaran';
export type HullMaterial = 'oak_warship' | 'timber_cruiser' | 'composite_light';
export type KeelType = 'none' | 'bar' | 'fin' | 'twinFin';
export type RudderType = 'transom' | 'spade' | 'none';
export type TrimControlKind = 'brace' | 'sheet';
export type SailTackTarget = 'bow' | 'bowspritTip' | 'bowspritMid' | 'mast';
export type SailLuffMount = 'mast' | 'stay' | 'flying';
export type SailCut = 'triangle' | 'highClew' | 'quad';
export type SailHeadSpar = 'none' | 'gaff' | 'sprit';
export type SailClewLead = 'traveler' | 'deckFairleads' | 'mastBlock';

export type StayEndpoint =
  | { kind: 'bow' }
  | { kind: 'bowspritTip' }
  | { kind: 'bowspritMid' }
  | { kind: 'deck'; xFrac: number; yOffset?: number }
  | { kind: 'mast'; mastId: string; zFrac: number };

export interface StayBlueprint {
  id: string;
  name: string;
  /** Lower / forward stay anchor */
  from: StayEndpoint;
  /** Upper / aft stay anchor */
  to: StayEndpoint;
}

export interface HullDesignParams {
  family: HullFamily;
  layout: MultihullLayout;
  material: HullMaterial;
  /** Overall length along X (m) */
  length: number;
  /** Maximum beam along Y of the primary hull (or single demihull on catamarans) (m) */
  beam: number;
  /** Canoe-body draft below design waterline z = 0 (m) */
  draft: number;
  /** Midships freeboard above design waterline z = 0 (m) */
  freeboard: number;
  /** Bow sheer rise above midships freeboard (m) */
  bowSheer: number;
  /** Stern sheer rise above midships freeboard (m) */
  sternSheer: number;
  /** Longitudinal station of maximum beam in [0.35..0.68] (0=stern, 1=bow) */
  maxBeamPos: number;
  /** Bow fullness exponent [1.2..3.4]: smaller = fine clipper, larger = fuller bluff bow */
  bowFullness: number;
  /** Stern transom half-beam fraction [0.08..0.92] */
  transomFraction: number;
  /** Upper topsides slope [-0.20..0.30]: negative = flare, positive = warship tumblehome */
  tumblehome: number;
  /** Bilge wineglass hollow [0..1] (classic displacement family) */
  wineglass: number;
  /** Bottom longitudinal rocker intensity [0..1] */
  rocker: number;
  /** Bilge turn sharpness [0..1] (0 = smooth round bilge, 1 = crisp hard chine) */
  chineHardness: number;
  /** Wigley / analytical hull longitudinal shape exponent [1.4..4.0] */
  longitudinalExp: number;
  /** Wigley / analytical hull vertical section exponent [1.4..4.0] */
  verticalExp: number;
  /** Hard-chine flat bottom width fraction of deck beam [0.45..0.95] */
  bottomWidthFrac: number;
  /** Hard-chine bottom V deadrise angle (deg, [0..22]) */
  deadriseDeg: number;
  /** Hard-chine bow beam taper fraction [0.10..0.88] (0.12 = pointed sharpie, 0.85 = blunt scow/barge) */
  bowTaper: number;
  /** Multihull spacing (m): center-to-center demihull separation for catamaran, or center-to-ama for trimaran */
  hullSpacing: number;
  /** Trimaran outrigger ama length / main hull length [0.55..1.0] */
  amaLengthFrac: number;
  /** Trimaran outrigger ama beam / main hull beam [0.22..0.55] */
  amaBeamFrac: number;
  /** Trimaran outrigger ama draft / main hull draft [0.45..0.95] */
  amaDraftFrac: number;
}

export interface KeelDesignParams {
  type: KeelType;
  /** Longitudinal center as fraction of hull length [-0.25..0.25] */
  xFrac: number;
  /** Protruding depth below hull bottom (m) */
  depth: number;
  /** Root chord for NACA fin / twinFin keels (m) */
  rootChord: number;
  /** Tip chord for NACA fin / twinFin keels (m) */
  tipChord: number;
  /** NACA foil thickness-to-chord ratio [0.08..0.22] */
  thicknessRatio: number;
  /** Half-width of integrated timber bar/full keel (m) */
  barHalfWidth: number;
  /** Optional torpedo lead bulb length (m; 0 disables bulb) */
  bulbLength: number;
  /** Torpedo lead bulb radius (m) */
  bulbRadius: number;
  /** Lateral placement fraction of half-beam when twinFin is used on a monohull [0.35..0.75] */
  twinSpacingFrac: number;
}

export interface RudderDesignParams {
  type: RudderType;
  /** Longitudinal leading-edge fraction for spade rudder [-0.46..-0.24] */
  xFrac: number;
  /** Rudder chord length (m) */
  chord: number;
  /** Rudder vertical span below hull / waterline (m) */
  depth: number;
  /** Rudder foil half-thickness (m) */
  halfThickness: number;
}

export interface BowspritBlueprint {
  enabled: boolean;
  /** Projection length ahead of the bow stem (m) */
  length: number;
  /** Upward steeve angle (deg, [0..28]) */
  angleDeg: number;
  /** Base spar radius (m) */
  radius: number;
}

export interface MastBlueprint {
  id: string;
  name: string;
  /** Longitudinal position as fraction of hull length [-0.44..0.44] */
  xFrac: number;
  /** Lateral offset Y from centerline (m; 0 = centerline, ± = catamaran/biplane masts) */
  yOffset: number;
  /** Height of mast above deck step (m) */
  height: number;
  /** Aft rake angle (deg, [-10..18], positive leans masthead aft) */
  rakeDeg: number;
  /** Mast base radius (m) */
  baseRadius: number;
  /** Include visual & collision spreaders on tall masts */
  spreaders: boolean;
}

export interface TrimGroupBlueprint {
  id: string;
  name: string;
  controlKind: TrimControlKind;
}

export interface CustomSailBlueprint {
  id: string;
  name: string;
  kind: SailKind;
  /** Primary mast ID this sail mounts to */
  mastId: string;
  /** Assigned trim group ID (A18 multi-channel trim) */
  trimGroupId: string;
  /** Foot/tack height as fraction of mast height above deck [0.04..0.88] */
  zFootFrac: number;
  /** Head/throat height as fraction of mast height above deck [0.22..0.98] */
  zHeadFrac: number;
  /**
   * Primary horizontal dimension (m):
   * - square: lower yard/foot full span width
   * - main/gaff/jib/sprit/junk/spinnaker: foot chord length
   * - lateen: total diagonal yard length
   */
  footLength: number;
  /**
   * Secondary upper horizontal dimension (m):
   * - square: upper yard full span width
   * - gaff: gaff spar length
   * - sprit/junk: head chord length
   */
  headLength: number;
  /**
   * Characteristic angular parameter (deg):
   * - gaff: peak elevation above horizontal [15..60]
   * - lateen: diagonal yard tilt from horizontal [22..58]
   * - sprit: peak elevation angle above throat [12..55]
   * - junk: upper yard tilt angle [0..28]
   */
  peakAngleDeg: number;
  /** Fraction of yard/sail extending forward of mast [0..0.55] (lateen & Chinese junk) */
  balanceFrac: number;
  /** Whether a spritsail carries a lower boom (false = classic loose-footed barge spritsail) */
  hasBoom: boolean;
  /** Tack attachment target for staysails, jibs, and spinnakers */
  tackTarget: SailTackTarget;
  /** Optional forward mast ID when tackTarget === 'mast' (inter-mast staysails!) */
  tackMastId?: string;
  /** Normalized tack height fraction when tackTarget === 'mast' [0.05..0.65] */
  tackHeightFrac: number;
  /** Lateral fairlead offset as fraction of hull half-beam [0.35..0.95] (jib / spinnaker / loose sprit) */
  fairleadSpreadFrac: number;
  /** Designed broadseam camber / chord ratio [0.05..0.26] */
  camberRatio: number;
  /** Chordwise position of maximum draft [0.30..0.55] */
  draftPos: number;
  /** Designed upper-leech twist (deg, [0..18]) */
  twistDeg: number;
  /** Sailcloth areal density (kg/m^2) */
  arealDensityKgM2: number;
  /** Number of stiff full-length battens [0..6] */
  battenCount: number;

  // --- Optional Typed Composable Rigging Overrides (Option 3; omit for kind defaults) ---
  /** How the sail luff (u = 0) attaches: mast, standing stay, or flying (tack + head corners only) */
  luffMount?: SailLuffMount;
  /** Explicit StayBlueprint ID when luffMount === 'stay' */
  stayId?: string;
  /** Normalized start/end fractions along stayId [0..1] */
  stayFootFrac?: number;
  stayHeadFrac?: number;
  /** Sail outline cut: standard triangle, high-clew / inverted triangle, or 4-sided quad */
  sailCut?: SailCut;
  /** Upper spar / peak support for 4-sided quads ('none' = flying peak halyard, 'gaff', or 'sprit') */
  headSpar?: SailHeadSpar;
  /** Clew height fraction along luff span for high-clew / elevated-clew sails [0.1..1.15] */
  clewHeightFrac?: number;
  /** Target mast ID for flying peak halyard (e.g. sparless Fisherman staysail hoisted to mainmast head) */
  peakMastId?: string;
  /** Height fraction along peakMastId [0.25..0.99] */
  peakHeightFrac?: number;
  /** Optional separate trim group ID for a sparless 4-sided sail's flying peak halyard (omitted = shares trimGroupId with clew sheet) */
  peakTrimGroupId?: string;
  /** Clew sheeting lead geometry: centerline deck traveler, dual deck fairleads, or elevated mast block */
  clewLead?: SailClewLead;
  /** Target mast ID when clewLead === 'mastBlock' */
  clewMastId?: string;
  /** Height fraction along clewMastId [0.10..0.96] */
  clewMastHeightFrac?: number;
}

export interface BallastAndMassBlueprint {
  /** Automatically tune ballast mass so vessel floats near design waterline z = 0 */
  autoBallast: boolean;
  /** Explicit ballast mass (kg) when autoBallast === false (also cached from auto calculation) */
  ballastKg: number;
  /** Longitudinal ballast placement offset as fraction of hull length [-0.22..0.22] */
  ballastXFrac: number;
  /** User-added custom payload mass items (cargo, cannons, crew, stores) */
  customItems: MassItem[];
}

export interface VesselBlueprint {
  version: 1;
  name: string;
  description: string;
  hull: HullDesignParams;
  keel: KeelDesignParams;
  rudder: RudderDesignParams;
  bowsprit: BowspritBlueprint;
  masts: MastBlueprint[];
  /** Optional explicit standing rigging stays (forestays, inter-mast stays, triatic stays) */
  stays?: StayBlueprint[];
  trimGroups: TrimGroupBlueprint[];
  sails: CustomSailBlueprint[];
  mass: BallastAndMassBlueprint;
}

export const HULL_MATERIAL_SPECS: Record<
  HullMaterial,
  { label: string; shellKgPerM2: number; sparDensityKgM3: number; hullColorHint: string }
> = {
  oak_warship: {
    label: 'Heavy Oak Timber',
    shellKgPerM2: 135,
    sparDensityKgM3: 640,
    hullColorHint: 'Age-of-Sail heavy oak framing & thick planking',
  },
  timber_cruiser: {
    label: 'Carvel / Cedar Timber',
    shellKgPerM2: 72,
    sparDensityKgM3: 520,
    hullColorHint: 'Traditional wooden cruising hull & spruce spars',
  },
  composite_light: {
    label: 'Light Composite / Carbon',
    shellKgPerM2: 36,
    sparDensityKgM3: 320,
    hullColorHint: 'Lightweight fiberglass/composite shell & carbon spars',
  },
};

export const SAIL_KIND_LABELS: Record<SailKind, string> = {
  square: 'Square Sail (Braced Yard)',
  main: 'Bermudan Mainsail',
  gaff: 'Gaff Sail / Spanker',
  jib: 'Jib / Staysail',
  lateen: 'Lateen Sail (Diagonal Yard)',
  sprit: 'Spritsail (Diagonal Sprit)',
  junk: 'Chinese Junk Sail (Battened)',
  spinnaker: 'Asymmetric Spinnaker',
};

function cloneStayEndpoint(ep: StayEndpoint): StayEndpoint {
  return { ...ep };
}

export function cloneBlueprint(bp: VesselBlueprint): VesselBlueprint {
  return {
    version: 1,
    name: bp.name,
    description: bp.description,
    hull: { ...bp.hull },
    keel: { ...bp.keel },
    rudder: { ...bp.rudder },
    bowsprit: { ...bp.bowsprit },
    masts: bp.masts.map((m) => ({ ...m })),
    stays: (bp.stays ?? []).map((st) => ({
      ...st,
      from: cloneStayEndpoint(st.from),
      to: cloneStayEndpoint(st.to),
    })),
    trimGroups: bp.trimGroups.map((g) => ({ ...g })),
    sails: bp.sails.map((s) => ({ ...s })),
    mass: {
      ...bp.mass,
      customItems: bp.mass.customItems.map((item) => ({
        ...item,
        position: { ...item.position },
        size: { ...item.size },
      })),
    },
  };
}
