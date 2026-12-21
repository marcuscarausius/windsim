#pragma once

#include "core/water_surface.hpp"
#include "weather/cubed_sphere.hpp"
#include "weather/nwp_state.hpp"

namespace windsim {
namespace weather {

/**
 * Continuous C^0 atmospheric + subgrid squall + equilibrium sea-state sample at any (lat, lon)
 * on the planet sphere, directly callable in-process by WindSim sailboat physics & NPC AI.
 */
struct WeatherSample {
    float u10EastMs = 0.0f;
    float v10NorthMs = 0.0f;
    float windSpeed10Ms = 0.0f;
    float windFromRad = 0.0f;     // meteorological bearing wind blows FROM (0 = N, pi/2 = E)
    float gustBoostMs = 0.0f;     // instantaneous deterministic subgrid squall boost (m/s)
    float mslpPa = P_SEA_LEVEL_F;
    float pTendPaHr = 0.0f;
    float t2mK = T_REF_F;
    float tSfcK = T_REF_F;
    float precipMmDay = 0.0f;
    float cloudFrac = 0.0f;
    float cape = 0.0f;
    float cin = 0.0f;
    float stormIdx = 0.0f;
    float omega700 = 0.0f;
    float deepShearMs = 0.0f;
    float landFrac = 0.0f;
    float elevM = 0.0f;

    // Equilibrium wind-sea estimate for sailboat wave synthesis
    float seaWaveHsM = 0.25f;
    float seaWaveTpS = 4.5f;
    float seaWaveDirRad = 0.0f;   // wave propagation direction (blowing WITH wind)
};

class WeatherFeed {
public:
    /**
     * Sample continuous weather at (latRad, lonRad) using exact C^0 cross-face bilinear
     * interpolation matching globeShaders.wgsl (`resolveFaceTap` + `lookupBilinear`).
     * Thread-safe and allocation-free.
     */
    static WeatherSample sampleAt(
        const CubedSphereGridHwy& grid,
        const NwpWorldState& world,
        double latRad,
        double lonRad,
        bool includeSubgridSquall = true
    );

    /**
     * Convert a WeatherSample into sailboat aerodynamics wind parameters (speed, direction in
     * WindSim's world frame) and a 4-component JONSWAP/Pierson-Moskowitz SeaStateData spectrum.
     */
    static void fillSailboatEnvironment(
        const WeatherSample& sample,
        double simTimeSec,
        float& outWindSpeed10Ms,
        float& outWindFromRad,
        SeaStateData& outSea
    );
};

} // namespace weather
} // namespace windsim
