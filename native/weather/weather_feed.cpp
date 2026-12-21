#include "weather/weather_feed.hpp"

#include <algorithm>
#include <cmath>

namespace windsim {
namespace weather {

namespace {

static inline float bilinearSample(
    const std::vector<float>& arr,
    const BilinearTap& tap
) {
    const float a = arr[tap.c00] + tap.wx * (arr[tap.c10] - arr[tap.c00]);
    const float b = arr[tap.c01] + tap.wx * (arr[tap.c11] - arr[tap.c01]);
    return a + tap.wy * (b - a);
}

// Smooth deterministic spatio-temporal convective squall gust modulation in [0, 1]
static inline float deterministicSquallPulse(double latRad, double lonRad, double simTimeSec, uint32_t seed) {
    const double s = static_cast<double>(seed & 0xFFFFu) * 0.00137;
    const double t = simTimeSec * (1.0 / 900.0); // ~15-minute convective gust-front cycle
    const double p1 = std::sin(latRad * 47.0 + lonRad * 31.0 + t * 1.13 + s);
    const double p2 = std::cos(latRad * 29.0 - lonRad * 53.0 - t * 0.79 + 2.3 * s);
    const double p3 = std::sin((latRad + lonRad) * 67.0 + t * 1.71 - s);
    const double raw = 0.5 + 0.25 * p1 + 0.15 * p2 + 0.10 * p3;
    const double c = std::max(0.0, std::min(1.0, raw));
    return static_cast<float>(c * c * (3.0 - 2.0 * c));
}

} // namespace

WeatherSample WeatherFeed::sampleAt(
    const CubedSphereGridHwy& grid,
    const NwpWorldState& world,
    double latRad,
    double lonRad,
    bool includeSubgridSquall
) {
    const double cosLat = std::cos(latRad);
    const double sinLat = std::sin(latRad);
    const double cosLon = std::cos(lonRad);
    const double sinLon = std::sin(lonRad);

    const double rx = cosLat * cosLon;
    const double ry = cosLat * sinLon;
    const double rz = sinLat;

    // Exact local East & North tangent unit vectors at query point (seam-free across cube edges!)
    const double ex = -sinLon;
    const double ey =  cosLon;
    const double ez =  0.0;
    const double nx = -sinLat * cosLon;
    const double ny = -sinLat * sinLon;
    const double nz =  cosLat;

    const BilinearTap taps = lookupBilinear(rx, ry, rz, grid.N);

    // Bilinearly interpolate 3D Cartesian 10 m wind vector, then project onto local tangent basis
    const float u10x = bilinearSample(world.u10x, taps);
    const float u10y = bilinearSample(world.u10y, taps);
    const float u10z = bilinearSample(world.u10z, taps);
    const float uEastBase = static_cast<float>(u10x * ex + u10y * ey + u10z * ez);
    const float vNorthBase = static_cast<float>(u10x * nx + u10y * ny + u10z * nz);

    WeatherSample s;
    s.mslpPa      = bilinearSample(world.mslp, taps);
    s.pTendPaHr   = bilinearSample(world.pTendPaHr, taps);
    s.t2mK        = bilinearSample(world.t2m, taps);
    s.tSfcK       = bilinearSample(world.Ts, taps);
    s.precipMmDay = std::max(0.0f, bilinearSample(world.precipMmDay, taps));
    s.cloudFrac   = std::max(0.0f, std::min(1.0f, bilinearSample(world.cloudFrac, taps)));
    s.cape        = std::max(0.0f, bilinearSample(world.cape, taps));
    s.cin         = std::max(0.0f, bilinearSample(world.cin, taps));
    s.stormIdx    = std::max(0.0f, std::min(1.0f, bilinearSample(world.stormIdx, taps)));
    s.omega700    = bilinearSample(world.omega700, taps);
    s.deepShearMs = std::max(0.0f, bilinearSample(world.deepShear, taps));
    s.landFrac    = std::max(0.0f, std::min(1.0f, bilinearSample(world.landFrac, taps)));
    s.elevM       = bilinearSample(world.elevM, taps);

    const float baseGustMax = std::max(0.0f, bilinearSample(world.gustBoost, taps));
    float gustAdd = 0.0f;
    if (includeSubgridSquall && baseGustMax > 0.01f) {
        const float pulse = deterministicSquallPulse(latRad, lonRad, world.simTimeSec, world.params.seed);
        gustAdd = baseGustMax * (0.25f + 0.75f * pulse);
    }
    s.gustBoostMs = gustAdd;

    const float baseSpd = std::sqrt(uEastBase * uEastBase + vNorthBase * vNorthBase);
    const float totalSpd = baseSpd + gustAdd;
    if (baseSpd > 1e-4f) {
        const float scale = totalSpd / baseSpd;
        s.u10EastMs = uEastBase * scale;
        s.v10NorthMs = vNorthBase * scale;
    } else {
        s.u10EastMs = gustAdd;
        s.v10NorthMs = 0.0f;
    }
    s.windSpeed10Ms = totalSpd;

    // Meteorological wind-FROM bearing: atan2(-uEast, -vNorth) in [0, 2*pi)
    double fromRad = std::atan2(-static_cast<double>(s.u10EastMs), -static_cast<double>(s.v10NorthMs));
    if (fromRad < 0.0) fromRad += 2.0 * PI_D;
    s.windFromRad = static_cast<float>(fromRad);

    // Fetch-capped Pierson-Moskowitz equilibrium wave height & peak period from sustained wind
    const float uWave = std::min(35.0f, std::max(1.5f, baseSpd + 0.35f * gustAdd));
    const float hs = std::min(11.0f, std::max(0.12f, 0.0212f * uWave * uWave));
    const float tp = std::min(16.0f, std::max(3.0f, 0.78f * uWave));
    s.seaWaveHsM = (s.landFrac < 0.5f) ? hs : 0.0f;
    s.seaWaveTpS = tp;
    double waveToRad = std::atan2(static_cast<double>(s.u10EastMs), static_cast<double>(s.v10NorthMs));
    if (waveToRad < 0.0) waveToRad += 2.0 * PI_D;
    s.seaWaveDirRad = static_cast<float>(waveToRad);

    return s;
}

void WeatherFeed::fillSailboatEnvironment(
    const WeatherSample& sample,
    double simTimeSec,
    float& outWindSpeed10Ms,
    float& outWindFromRad,
    SeaStateData& outSea
) {
    outWindSpeed10Ms = sample.windSpeed10Ms;
    outWindFromRad = sample.windFromRad;

    outSea.waveScale = (sample.seaWaveHsM > 0.01f) ? 1.0f : 0.0f;
    outSea.waveCount = 4;

    // Convert wave propagation direction (0=North=+Y, pi/2=East=+X) into sailboat 2D (dirX, dirY)
    const float baseAngle = static_cast<float>(PI_D * 0.5) - sample.seaWaveDirRad;
    const float hs = std::max(0.1f, sample.seaWaveHsM);
    const float tp = std::max(3.0f, sample.seaWaveTpS);
    const float lPeak = static_cast<float>((NWP_GRAVITY_D / (2.0 * PI_D)) * tp * tp);

    // 4 directional spectral wave components preserving Hs^2 = 8 * sum(a_i^2)
    static constexpr float ampWeights[4] = {0.58f, 0.38f, 0.24f, 0.16f};
    static constexpr float lenScales[4]  = {1.00f, 0.72f, 1.38f, 0.45f};
    static constexpr float dirOffsets[4] = {0.00f, 0.28f, -0.34f, 0.52f};
    static constexpr float phaseSeeds[4] = {0.00f, 1.41f, 2.73f, 4.19f};

    for (int i = 0; i < 4; ++i) {
        const float ang = baseAngle + dirOffsets[i];
        const float amp = 0.5f * hs * ampWeights[i];
        const float wl = std::max(8.0f, lPeak * lenScales[i]);
        outSea.waves[i] = {
            std::cos(ang),
            std::sin(ang),
            amp,
            wl,
            static_cast<float>(phaseSeeds[i] + 0.0001 * simTimeSec)
        };
    }
}

} // namespace weather
} // namespace windsim
