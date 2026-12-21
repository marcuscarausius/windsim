#pragma once

#include "weather/cubed_sphere.hpp"
#include "weather/nwp_state.hpp"
#include "weather/planet_config.hpp"

#include <array>

namespace windsim {
namespace weather {

struct PlanetGeographySummary {
    double actualOceanFraction = 0.0;
    double maxNwpElevM = 0.0;
    double maxVisualElevM = 0.0;
    int32_t continentCountActual = 0;
    int32_t islandCountActual = 0;
    int32_t landmassCount = 0;
    double landSpreadScore = 1.0;
    double northLandFraction = 0.5;
    std::array<float, 18> latLandBins = {};
};

/**
 * Deterministic 3D spherical procedural planet generator matching src/weather/planetGenerator.ts.
 * Populates world.elevM, world.landFrac, world.albedoBase, world.roughnessZ0, and world.visualElevM.
 */
PlanetGeographySummary generatePlanetSurfaceHwy(
    const CubedSphereGridHwy& grid,
    NwpWorldState& world
);

} // namespace weather
} // namespace windsim
