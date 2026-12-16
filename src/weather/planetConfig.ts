/**
 * Planetary configuration, atmospheric constants, and 12-level hybrid sigma-p grid
 * for WindSim's global Numerical Weather Prediction (NWP) prototype.
 */

export const NUM_LEVELS = 12;
export const NUM_HALF_LEVELS = NUM_LEVELS + 1;

// Key diagnostic & physics level indices on the 12-level grid (at sea level ps = 1013.25 hPa):
//   k=0:  ~45 hPa (stratosphere sponge)
//   k=1: ~110 hPa (tropopause)
//   k=2: ~196 hPa (tropical cyclone outflow & subtropical jet)
//   k=3: ~299 hPa (upper troposphere / deep-shear top)
//   k=5: ~533 hPa (500 hPa jet & steering level)
//   k=6: ~648 hPa (~700 hPa mid-lower ascent)
//   k=8: ~832 hPa (~1.55 km trade-wind inversion cap)
//   k=11: ~995 hPa (~139 m AGL surface Ekman PBL)
export const LEVEL_OUTFLOW = 2;
export const LEVEL_SHEAR_TOP = 3;
export const LEVEL_500 = 5;
export const LEVEL_700 = 6;
export const LEVEL_SHALLOW_TOP = 8;
export const LEVEL_SFC = NUM_LEVELS - 1;

// Fundamental atmospheric & physical constants (SI)
export const R_DRY = 287.05;           // J / (kg K)
export const R_VAPOR = 461.5;          // J / (kg K)
export const EPS_VAPOR = R_DRY / R_VAPOR; // 0.62199
export const CP_DRY = 1004.5;          // J / (kg K)
export const KAPPA = R_DRY / CP_DRY;   // 0.28576
export const L_VAPOR = 2.501e6;        // J / kg
export const GRAVITY = 9.80665;        // m / s^2
export const STEFAN_BOLTZMANN = 5.670374e-8; // W / (m^2 K^4)
export const P_REF = 100000.0;         // Pa (1000 hPa reference)
export const P_SEA_LEVEL = 101325.0;   // Pa (1013.25 hPa standard MSLP)
export const T_REF = 288.0;            // K (isothermal hydrostatic reference state)
export const RHO_WATER = 1025.0;       // kg / m^3
export const CP_WATER = 3990.0;        // J / (kg K)

/**
 * 12-level Simmons-Burridge hybrid sigma-p interface coefficients:
 *   p_{k+1/2} = HYBRID_A[k] * P_REF + HYBRID_B[k] * p_s
 * Index 0 = model top (20 hPa pure isobaric lid), index 12 = surface (p_s).
 * Resolves the ~1.5 km trade-wind inversion, shallow trade-cumulus layer,
 * and 150-245 hPa tropical-cyclone outflow while keeping dp > 11 hPa even over
 * 5,000 m mountain peaks (p_s ~ 520 hPa).
 */
export const HYBRID_A = new Float32Array([
  0.020, 0.075, 0.145, 0.215, 0.260, 0.265, 0.235, 0.180, 0.125, 0.075, 0.035, 0.010, 0.000,
]);

export const HYBRID_B = new Float32Array([
  0.000, 0.000, 0.005, 0.030, 0.095, 0.205, 0.355, 0.515, 0.660, 0.785, 0.885, 0.955, 1.000,
]);

export type GridResolution = 16 | 24 | 32 | 48 | 64 | 96;

export interface PlanetParams {
  /** Deterministic PRNG seed for continents, islands, mountains */
  seed: number;
  /** Planet mean radius (m). Earth = 6,371,000 m */
  radiusM: number;
  /** Sidereal/solar day length (s). Earth = 86,400 s */
  dayLengthSec: number;
  /** Orbital year length in planetary days. Demo default = 90 days (Earth = 365.25) */
  yearDays: number;
  /** Axial tilt / obliquity (degrees). Earth = 23.44 deg */
  axialTiltDeg: number;
  /** Top-of-atmosphere solar constant S0 (W/m^2). Earth = 1361 */
  solarConstant: number;
  /**
   * Slab ocean mixed-layer depth (m).
   * When autoScaleOceanDepth is true, scales as 45 * (yearDays / 365.25)
   * so seasonal ITCZ amplitude and phase lag match Earth regardless of year length.
   */
  oceanMixedLayerM: number;
  /** Keep oceanMixedLayerM scaled proportionally to yearDays */
  autoScaleOceanDepth: boolean;
  /** Target ocean area fraction [0.0..1.0]. Default = 0.95 */
  oceanFraction: number;
  /** Maximum continental mountain elevation (m). Default = 3600 */
  maxMountainM: number;
  /** Number of tectonic plates partitioning the sphere [6..20]. Default = 12 */
  numPlates: number;
  /** Target number of continental nuclei [1..10]. Default = 5 */
  continentCount: number;
  /** Global continental distribution uniformity [0 = clustered/Pangaea .. 1 = maximally even]. Default = 0.78 */
  continentSpread: number;
  /** Coastline warp and fractal irregularity [0..1]. Default = 0.60 */
  coastRoughness: number;
  /** Density & land-share of scattered mid-ocean hotspot chains and seamount islands [0..1]. Default = 0.60 */
  islandDensity: number;
  /** Strength of emergent oceanic–oceanic convergent volcanic island arcs [0..1]. Default = 0.55 */
  islandArcStrength: number;
  /** Characteristic angular scale multiplier for ocean islands [0.6..1.8]. Default = 1.0 */
  islandScale: number;
  /** True = full 24-hour rotating sun (diurnal heating/breezes); False = diurnal-mean */
  diurnalCycle: boolean;
  /** Starting day of year [0..yearDays). 0 = Northern Spring Equinox */
  initialDayOfYear: number;
}

export type PlanetLandmassFields = Pick<
  PlanetParams,
  | 'oceanFraction'
  | 'maxMountainM'
  | 'numPlates'
  | 'continentCount'
  | 'continentSpread'
  | 'coastRoughness'
  | 'islandDensity'
  | 'islandArcStrength'
  | 'islandScale'
>;

export interface PlanetLandmassPreset {
  readonly id: string;
  readonly label: string;
  readonly summary: string;
  readonly fields: PlanetLandmassFields;
}

export const PLANET_LANDMASS_PRESETS: readonly PlanetLandmassPreset[] = [
  {
    id: 'ocean95',
    label: 'Ocean World (95%)',
    summary: 'Vast sailing oceans with spread mini-continents & scattered island chains',
    fields: {
      oceanFraction: 0.95,
      maxMountainM: 3600,
      numPlates: 14,
      continentCount: 5,
      continentSpread: 0.78,
      coastRoughness: 0.62,
      islandDensity: 0.60,
      islandArcStrength: 0.55,
      islandScale: 1.0,
    },
  },
  {
    id: 'earthlike',
    label: 'Earth-Like (68%)',
    summary: 'Well-distributed continents across both hemispheres plus volcanic archipelagos',
    fields: {
      oceanFraction: 0.68,
      maxMountainM: 3800,
      numPlates: 15,
      continentCount: 6,
      continentSpread: 0.78,
      coastRoughness: 0.66,
      islandDensity: 0.55,
      islandArcStrength: 0.55,
      islandScale: 1.0,
    },
  },
  {
    id: 'archipelago',
    label: 'Archipelago (82%)',
    summary: 'Fractured islands, long hotspot chains, and active subduction arcs',
    fields: {
      oceanFraction: 0.82,
      maxMountainM: 3200,
      numPlates: 16,
      continentCount: 6,
      continentSpread: 0.86,
      coastRoughness: 0.78,
      islandDensity: 0.92,
      islandArcStrength: 0.85,
      islandScale: 0.95,
    },
  },
  {
    id: 'balanced',
    label: 'Even Continents (60%)',
    summary: 'Maximally balanced continental distribution spanning all ocean basins',
    fields: {
      oceanFraction: 0.60,
      maxMountainM: 3600,
      numPlates: 16,
      continentCount: 6,
      continentSpread: 0.96,
      coastRoughness: 0.58,
      islandDensity: 0.45,
      islandArcStrength: 0.45,
      islandScale: 1.05,
    },
  },
  {
    id: 'pangaea',
    label: 'Supercontinent (66%)',
    summary: 'Clustered Pangaea landmass facing a wide Panthalassa ocean',
    fields: {
      oceanFraction: 0.66,
      maxMountainM: 4400,
      numPlates: 10,
      continentCount: 4,
      continentSpread: 0.05,
      coastRoughness: 0.62,
      islandDensity: 0.35,
      islandArcStrength: 0.45,
      islandScale: 0.95,
    },
  },
  {
    id: 'aquaplanet',
    label: '100% Aquaplanet',
    summary: 'Pure deep-ocean benchmark world with zero land or coastlines',
    fields: {
      oceanFraction: 1.0,
      maxMountainM: 3600,
      numPlates: 12,
      continentCount: 5,
      continentSpread: 0.78,
      coastRoughness: 0.60,
      islandDensity: 0.0,
      islandArcStrength: 0.0,
      islandScale: 1.0,
    },
  },
];

export function computeScaledOceanDepth(yearDays: number): number {
  // Earth effective tropical/subtropical mixed-layer thermal inertia (~28 m over 365.25 d)
  // produces ~1.2-1.5 month seasonal lag and +-10..15 deg ocean ITCZ excursion.
  // Scaling linearly with yearDays preserves the dimensionless phase lag omega_year * C_ocn / lambda.
  const scaled = 28.0 * (yearDays / 365.25);
  return Math.max(3.5, Math.min(60.0, scaled));
}

export function createDefaultPlanetParams(seed = 1337): PlanetParams {
  const yearDays = 90;
  return {
    seed,
    radiusM: 6_371_000,
    dayLengthSec: 86_400,
    yearDays,
    axialTiltDeg: 23.4,
    solarConstant: 1361.0,
    oceanMixedLayerM: computeScaledOceanDepth(yearDays),
    autoScaleOceanDepth: true,
    oceanFraction: 0.95,
    maxMountainM: 3600,
    numPlates: 14,
    continentCount: 5,
    continentSpread: 0.78,
    coastRoughness: 0.62,
    islandDensity: 0.60,
    islandArcStrength: 0.55,
    islandScale: 1.0,
    diurnalCycle: true,
    initialDayOfYear: 0,
  };
}

/** Deterministic mulberry32 PRNG */
export function makeRng(seed: number): () => number {
  let a = (seed >>> 0) || 1;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function randomizePlanetParams(
  seed = Math.floor(Math.random() * 999999) + 1,
  baseYearDays = 90,
): PlanetParams {
  const rng = makeRng(seed);
  const axialTiltDeg = +(17.0 + rng() * 12.0).toFixed(1); // 17° to 29°
  const oceanFraction = +(0.60 + rng() * 0.22).toFixed(2); // 60% to 82% ocean
  const maxMountainM = Math.round(2400 + rng() * 2000);
  const numPlates = 10 + Math.floor(rng() * 7); // 10 to 16 plates
  const continentCount = 4 + Math.floor(rng() * 4); // 4 to 7 continents
  const continentSpread = +(0.60 + rng() * 0.30).toFixed(2);
  const coastRoughness = +(0.45 + rng() * 0.35).toFixed(2);
  const islandDensity = +(0.40 + rng() * 0.45).toFixed(2);
  const islandArcStrength = +(0.35 + rng() * 0.45).toFixed(2);
  const islandScale = +(0.85 + rng() * 0.35).toFixed(2);
  const yearDays = baseYearDays;
  return {
    seed,
    radiusM: 6_371_000,
    dayLengthSec: 86_400,
    yearDays,
    axialTiltDeg,
    solarConstant: 1361.0,
    oceanMixedLayerM: computeScaledOceanDepth(yearDays),
    autoScaleOceanDepth: true,
    oceanFraction,
    maxMountainM,
    numPlates,
    continentCount,
    continentSpread,
    coastRoughness,
    islandDensity,
    islandArcStrength,
    islandScale,
    diurnalCycle: true,
    initialDayOfYear: 0,
  };
}

/**
 * Safe dynamics timestep (seconds) respecting external gravity-wave CFL on
 * equiangular cubed-sphere grid of resolution N and radius R.
 */
export function recommendedDynamicsDt(N: number, radiusM = 6_371_000): number {
  // Minimum edge-midpoint width on equiangular cubed-sphere:
  // dx_min = (pi / (2 * N)) * R / sqrt(2)
  const dxMin = ((Math.PI * 0.5) / N) * radiusM * Math.SQRT1_2;
  const cMax = 430.0; // Lamb wave (~340 m/s) + jet (~90 m/s)
  // Conservative 2D unsplit SSP-RK3 CFL (~0.62)
  const dt = (0.62 * dxMin) / (Math.SQRT2 * cMax);
  // Snap to clean integer seconds
  return Math.max(20, Math.floor(dt / 5) * 5);
}

/**
 * Solar declination (rad) and subsolar unit vector in planet-fixed Z-up frame.
 * Planet rotates eastward (CCW viewed from +Z North Pole).
 * At t = 0: Northern Spring Equinox (declination = 0), sun over lon = 0 (+X).
 */
export function computeSunDirection(
  simTimeSec: number,
  params: PlanetParams,
): { sunX: number; sunY: number; sunZ: number; declRad: number; dayOfYear: number; hourOfDay: number } {
  const yearSec = params.yearDays * params.dayLengthSec;
  const startSec = params.initialDayOfYear * params.dayLengthSec;
  const totalSec = simTimeSec + startSec;
  const orbitalAngle = (2.0 * Math.PI * totalSec) / yearSec;
  const tiltRad = (params.axialTiltDeg * Math.PI) / 180.0;
  const sinDecl = Math.sin(tiltRad) * Math.sin(orbitalAngle);
  const declRad = Math.asin(Math.max(-0.999, Math.min(0.999, sinDecl)));
  const cosDecl = Math.cos(declRad);

  // Sun moves westward across planet-fixed longitudes at 2*pi / dayLengthSec
  const dayFrac = ((simTimeSec % params.dayLengthSec) + params.dayLengthSec) % params.dayLengthSec / params.dayLengthSec;
  const subsolarLon = -2.0 * Math.PI * dayFrac; // noon starts at lon=0, moves west
  const sunX = cosDecl * Math.cos(subsolarLon);
  const sunY = cosDecl * Math.sin(subsolarLon);
  const sunZ = sinDecl;

  const dayOfYear = (((totalSec / params.dayLengthSec) % params.yearDays) + params.yearDays) % params.yearDays;
  const hourOfDay = dayFrac * 24.0;
  return { sunX, sunY, sunZ, declRad, dayOfYear, hourOfDay };
}
