#pragma once

#include "math.hpp"
#include <cmath>

namespace windsim {

static constexpr int MAX_WAVES = 4;

struct WaveComponentData {
    float dirX = 1.0f;
    float dirY = 0.0f;
    float amplitude = 0.0f;
    float wavelength = 20.0f;
    float phase = 0.0f;
};

struct SeaStateData {
    float waveScale = 0.0f;
    int waveCount = 0;
    WaveComponentData waves[MAX_WAVES];
};

inline double evalWaterHeight(double x, double y, double time, const SeaStateData& sea) {
    if (sea.waveScale <= 1e-6f || sea.waveCount <= 0) return 0.0;
    double eta = 0.0;
    for (int i = 0; i < sea.waveCount; ++i) {
        const WaveComponentData& w = sea.waves[i];
        double amp = static_cast<double>(w.amplitude) * static_cast<double>(sea.waveScale);
        if (amp <= 1e-6) continue;
        double k = (2.0 * PI_D) / static_cast<double>(w.wavelength);
        double omega = std::sqrt(GRAVITY_D * k);
        double theta = k * (w.dirX * x + w.dirY * y) - omega * time + w.phase;
        eta += amp * std::cos(theta);
    }
    return eta;
}

inline Vec3d evalWaterVelocity(double x, double y, double time, const SeaStateData& sea) {
    if (sea.waveScale <= 1e-6f || sea.waveCount <= 0) return {0.0, 0.0, 0.0};
    double vx = 0.0, vy = 0.0, vz = 0.0;
    for (int i = 0; i < sea.waveCount; ++i) {
        const WaveComponentData& w = sea.waves[i];
        double amp = static_cast<double>(w.amplitude) * static_cast<double>(sea.waveScale);
        if (amp <= 1e-6) continue;
        double k = (2.0 * PI_D) / static_cast<double>(w.wavelength);
        double omega = std::sqrt(GRAVITY_D * k);
        double theta = k * (w.dirX * x + w.dirY * y) - omega * time + w.phase;
        double c = std::cos(theta);
        double s = std::sin(theta);
        double aw = amp * omega;
        vx += aw * w.dirX * c;
        vy += aw * w.dirY * c;
        vz += aw * s;
    }
    return {vx, vy, vz};
}

} // namespace windsim
