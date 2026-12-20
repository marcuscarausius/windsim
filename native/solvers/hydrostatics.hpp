#pragma once

#include "core/math.hpp"
#include "core/mesh.hpp"
#include "core/rigid_body.hpp"
#include "core/water_surface.hpp"
#include "solvers/kelvin_wake.hpp"
#include <cstdint>
#include <vector>

namespace windsim {

inline double computeITTC57FrictionCoeff(double speedMs, double lengthWL, double formFactor = 0.15) {
    const double re = std::max(2e5, (std::fabs(speedMs) * std::max(1.0, lengthWL)) / SEAWATER_KINEMATIC_VISC_D);
    const double logRe = std::log10(re);
    const double denom = std::max(1.0, logRe - 2.0);
    const double cf = 0.075 / (denom * denom);
    return cf * (1.0 + formFactor);
}

struct HydroDampingConfig {
    bool enabled = true;
    float cnPush = 0.75f;
    float cnPull = 0.35f;
    float cLinNormal = 240.0f;
    float cfTangent = 0.0035f;
    float cLinTangent = 16.0f;
    bool wakeEnabled = false;
    float longitudinalFormScale = 1.0f;
};

struct HydroResult {
    Vec3d forceWorld = {0.0, 0.0, 0.0};
    Vec3d torqueWorld = {0.0, 0.0, 0.0};
    double buoyancyForceZ = 0.0;
    Vec3d waveForceWorld = {0.0, 0.0, 0.0};
    double viscousDragN = 0.0;
    double submergedVolume = 0.0;
    double wettedArea = 0.0;
    Vec3d centerOfBuoyancyWorld = {0.0, 0.0, 0.0};
    int32_t submergedTriCount = 0;
    std::vector<float> triMetrics; // length = triCount * 4 when writeTriMetrics == true
};

class HydrostaticsHwy {
public:
    const HydroResult& compute(
        const HullMeshData& mesh,
        const RigidBodyStateData& state,
        const MassPropertiesData& massProps,
        const SeaStateData& sea,
        double time,
        const HydroDampingConfig& damping,
        bool writeTriMetrics = false,
        const KelvinWakeHwy* wake = nullptr
    );

    const HydroResult& lastResult() const { return result_; }

private:
    std::vector<double> wVerts_;
    std::vector<double> wEta_;
    HydroResult result_;
};

} // namespace windsim
