#pragma once

#include "core/math.hpp"

#include <algorithm>
#include <cmath>
#include <cstdint>

namespace windsim {
namespace weather {

static constexpr int NUM_FACES = 6;
static constexpr int NUM_LEVELS = 12;
static constexpr int NUM_HALF_LEVELS = NUM_LEVELS + 1;

static constexpr int LEVEL_OUTFLOW = 2;
static constexpr int LEVEL_SHEAR_TOP = 3;
static constexpr int LEVEL_500 = 5;
static constexpr int LEVEL_700 = 6;
static constexpr int LEVEL_SHALLOW_TOP = 8;
static constexpr int LEVEL_SFC = NUM_LEVELS - 1;

// Fundamental atmospheric & physical constants (SI) matching src/weather/planetConfig.ts
static constexpr double R_DRY_D = 287.05;
static constexpr double R_VAPOR_D = 461.5;
static constexpr double EPS_VAPOR_D = R_DRY_D / R_VAPOR_D;
static constexpr double CP_DRY_D = 1004.5;
static constexpr double KAPPA_D = R_DRY_D / CP_DRY_D;
static constexpr double L_VAPOR_D = 2.501e6;
static constexpr double NWP_GRAVITY_D = 9.80665;
static constexpr double STEFAN_BOLTZMANN_D = 5.670374e-8;
static constexpr double P_REF_D = 100000.0;
static constexpr double P_SEA_LEVEL_D = 101325.0;
static constexpr double T_REF_D = 288.0;
static constexpr double RHO_WATER_D = 1025.0;
static constexpr double CP_WATER_D = 3990.0;

static constexpr float R_DRY_F = 287.05f;
static constexpr float R_VAPOR_F = 461.5f;
static constexpr float EPS_VAPOR_F = static_cast<float>(EPS_VAPOR_D);
static constexpr float CP_DRY_F = 1004.5f;
static constexpr float KAPPA_F = static_cast<float>(KAPPA_D);
static constexpr float L_VAPOR_F = 2.501e6f;
static constexpr float NWP_GRAVITY_F = 9.80665f;
static constexpr float STEFAN_BOLTZMANN_F = 5.670374e-8f;
static constexpr float P_REF_F = 100000.0f;
static constexpr float INV_P_REF_F = 1.0f / 100000.0f;
static constexpr float P_SEA_LEVEL_F = 101325.0f;
static constexpr float T_REF_F = 288.0f;
static constexpr float RHO_WATER_F = 1025.0f;
static constexpr float CP_WATER_F = 3990.0f;

// 12-level Simmons-Burridge hybrid sigma-p interface coefficients
static constexpr float HYBRID_A[NUM_HALF_LEVELS] = {
    0.020f, 0.075f, 0.145f, 0.215f, 0.260f, 0.265f,
    0.235f, 0.180f, 0.125f, 0.075f, 0.035f, 0.010f, 0.000f
};

static constexpr float HYBRID_B[NUM_HALF_LEVELS] = {
    0.000f, 0.000f, 0.005f, 0.030f, 0.095f, 0.205f,
    0.355f, 0.515f, 0.660f, 0.785f, 0.885f, 0.955f, 1.000f
};

struct PlanetParams {
    uint32_t seed = 1337u;
    double radiusM = 6371000.0;
    double dayLengthSec = 86400.0;
    double yearDays = 90.0;
    double axialTiltDeg = 23.4;
    double solarConstant = 1361.0;
    double oceanMixedLayerM = 6.899383983572895; // computeScaledOceanDepth(90)
    bool autoScaleOceanDepth = true;
    double oceanFraction = 0.95;
    double maxMountainM = 3600.0;
    int32_t numPlates = 14;
    int32_t continentCount = 5;
    double continentSpread = 0.78;
    double coastRoughness = 0.62;
    double islandDensity = 0.60;
    double islandArcStrength = 0.55;
    double islandScale = 1.0;
    bool diurnalCycle = true;
    double initialDayOfYear = 0.0;
};

inline double computeScaledOceanDepth(double yearDays) {
    double scaled = 28.0 * (yearDays / 365.25);
    return std::max(3.5, std::min(60.0, scaled));
}

inline PlanetParams createDefaultPlanetParams(uint32_t seed = 1337u) {
    PlanetParams p;
    p.seed = seed;
    p.oceanMixedLayerM = computeScaledOceanDepth(p.yearDays);
    return p;
}

// Guardrails for untrusted custom-world multiplayer Realm configuration (NATIVE_WEATHER_PLAN §3.3)
inline void clampServerPlanetParams(PlanetParams& p) {
    p.radiusM = std::max(1000000.0, std::min(20000000.0, p.radiusM));
    p.dayLengthSec = std::max(7200.0, std::min(864000.0, p.dayLengthSec));
    p.yearDays = std::max(30.0, std::min(730.0, p.yearDays));
    p.axialTiltDeg = std::max(0.0, std::min(45.0, p.axialTiltDeg));
    p.solarConstant = std::max(1150.0, std::min(1550.0, p.solarConstant));
    p.oceanFraction = std::max(0.0, std::min(1.0, p.oceanFraction));
    p.maxMountainM = std::max(0.0, std::min(5000.0, p.maxMountainM));
    p.numPlates = std::max(6, std::min(20, p.numPlates));
    p.continentCount = std::max(1, std::min(std::max(1, p.numPlates - 1), p.continentCount));
    p.continentSpread = std::max(0.0, std::min(1.0, p.continentSpread));
    p.coastRoughness = std::max(0.0, std::min(1.0, p.coastRoughness));
    p.islandDensity = std::max(0.0, std::min(1.0, p.islandDensity));
    p.islandArcStrength = std::max(0.0, std::min(1.0, p.islandArcStrength));
    p.islandScale = std::max(0.55, std::min(1.85, p.islandScale));
    if (p.autoScaleOceanDepth) {
        p.oceanMixedLayerM = computeScaledOceanDepth(p.yearDays);
    } else {
        p.oceanMixedLayerM = std::max(3.5, std::min(80.0, p.oceanMixedLayerM));
    }
}

inline double recommendedDynamicsDt(int N, double radiusM = 6371000.0) {
    const double dxMin = ((PI_D * 0.5) / static_cast<double>(N)) * radiusM * 0.70710678118654752440;
    const double cMax = 430.0;
    const double dt = (0.62 * dxMin) / (1.41421356237309504880 * cMax);
    return std::max(20.0, std::floor(dt / 5.0) * 5.0);
}

struct SunDirection {
    double sunX = 1.0;
    double sunY = 0.0;
    double sunZ = 0.0;
    double declRad = 0.0;
    double dayOfYear = 0.0;
    double hourOfDay = 0.0;
};

inline SunDirection computeSunDirection(double simTimeSec, const PlanetParams& params) {
    const double yearSec = params.yearDays * params.dayLengthSec;
    const double startSec = params.initialDayOfYear * params.dayLengthSec;
    const double totalSec = simTimeSec + startSec;
    const double orbitalAngle = (2.0 * PI_D * totalSec) / yearSec;
    const double tiltRad = (params.axialTiltDeg * PI_D) / 180.0;
    const double sinDecl = std::sin(tiltRad) * std::sin(orbitalAngle);
    const double declRad = std::asin(std::max(-0.999, std::min(0.999, sinDecl)));
    const double cosDecl = std::cos(declRad);

    double remDay = std::fmod(simTimeSec, params.dayLengthSec);
    if (remDay < 0.0) remDay += params.dayLengthSec;
    const double dayFrac = remDay / params.dayLengthSec;
    const double subsolarLon = -2.0 * PI_D * dayFrac;

    double dayOfYear = std::fmod(totalSec / params.dayLengthSec, params.yearDays);
    if (dayOfYear < 0.0) dayOfYear += params.yearDays;

    SunDirection out;
    out.sunX = cosDecl * std::cos(subsolarLon);
    out.sunY = cosDecl * std::sin(subsolarLon);
    out.sunZ = sinDecl;
    out.declRad = declRad;
    out.dayOfYear = dayOfYear;
    out.hourOfDay = dayFrac * 24.0;
    return out;
}

// Deterministic mulberry32 PRNG matching src/weather/planetConfig.ts makeRng() bit-for-bit
struct Mulberry32 {
    uint32_t a;
    explicit Mulberry32(uint32_t seed) : a(seed ? seed : 1u) {}
    double next() {
        a += 0x6d2b79f5u;
        uint32_t t = (a ^ (a >> 15)) * (1u | a);
        t = (t + ((t ^ (t >> 7)) * (61u | t))) ^ t;
        return static_cast<double>(t ^ (t >> 14)) / 4294967296.0;
    }
};

struct LevelPressureGeom {
    double pTop;
    double pBot;
    double dp;
    double alpha;
    double pMid;
};

inline LevelPressureGeom levelPressureGeometry(double ps, int k) {
    const double pTop = static_cast<double>(HYBRID_A[k]) * P_REF_D + static_cast<double>(HYBRID_B[k]) * ps;
    const double pBot = static_cast<double>(HYBRID_A[k + 1]) * P_REF_D + static_cast<double>(HYBRID_B[k + 1]) * ps;
    const double dp = std::max(10.0, pBot - pTop);
    const double lnRatio = std::log(pBot / std::max(1.0, pTop));
    const double alpha = std::max(1e-4, std::min(0.99, 1.0 - (pTop / dp) * lnRatio));
    const double pMid = pBot * std::exp(-alpha);
    return {pTop, pBot, dp, alpha, pMid};
}

inline double saturationVaporPressurePa(double TK) {
    const double Tc = std::max(-80.0, std::min(60.0, TK - 273.15));
    return 611.2 * std::exp((17.67 * Tc) / (Tc + 243.5));
}

inline double saturationSpecificHumidity(double TK, double pPa) {
    const double es = std::min(0.5 * pPa, saturationVaporPressurePa(TK));
    return (EPS_VAPOR_D * es) / std::max(1.0, pPa - (1.0 - EPS_VAPOR_D) * es);
}

} // namespace weather
} // namespace windsim
