#pragma once

#include "weather/cubed_sphere.hpp"
#include "weather/nwp_state.hpp"

namespace windsim {
namespace weather {

/**
 * Pass P1: Ocean-only horizontal heat diffusion tendency into scratch.oceanTempScratch (K/s).
 * Uses cubed-sphere interior unit-stride SIMD fast path + perimeter path.
 */
void computeOceanHeatDiffHwy(
    const CubedSphereGridHwy& grid,
    const NwpWorldState& world,
    NwpThreadScratch& scratch,
    float dtPhys
);

/**
 * Pass P2: Full 12-level column physics vectorized horizontally across L independent columns:
 *  - 24h rotating-sun or diurnal-mean insolation + polar ice/snow albedo
 *  - 3-deck max-random clouds with omega modulation & convective anvil memory
 *  - Interactive 2-stream gray SW & layer-by-layer water-vapor + cloud LW radiation (single exp/B pass)
 *  - Charnock/WISHE marine fluxes, z0h = 0.1 z0m land fluxes & shared-LU 12-level implicit Thomas PBL
 *  - 2-step Newton large-scale condensation
 *  - Exact-LCL dry-to-moist parcel lift (undiluted CAPE/CIN + entraining plume)
 *  - Top-heavy deep convection & trade-inversion-capped (LEVEL_SHALLOW_TOP=8) shallow convection
 *  - Kraus-Turner wind-driven storm mixed-layer deepening (hBase -> 42 m) & 150 mm land soil bucket
 *  - Sailing 10m wind, MSLP, deep shear, thunderstorm index & squall gust diagnostics
 */
void stepColumnPhysicsHwy(
    const CubedSphereGridHwy& grid,
    NwpWorldState& world,
    NwpThreadScratch& scratch,
    float dtPhys
);

/** Pass P3: Hourly barometer tendency snapshot (Pa/hr) */
void snapshotBarometerHwy(
    const CubedSphereGridHwy& grid,
    NwpWorldState& world,
    float dtHr
);

} // namespace weather
} // namespace windsim
