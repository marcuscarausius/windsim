#pragma once

#include "core/math.hpp"
#include "core/mesh.hpp"
#include "core/rigid_body.hpp"
#include "core/water_surface.hpp"
#include <cstdint>
#include <vector>

namespace windsim {

struct KelvinWakeConfig {
    int32_t gridSize = 128;
    float domainSize = 80.0f;
    float depthBands[3] = {0.25f, 1.0f, 2.5f};
    float viscosity = 0.01f;
    float spongeStrength = 2.8f;
    float spongeStartFrac = 0.72f;
    float kCutoffFrac = 0.78f;
};

struct WakeFeedbackResult {
    Vec3d waveForceWorld = {0.0, 0.0, 0.0};
    Vec3d waveTorqueWorld = {0.0, 0.0, 0.0};
    float maxWakeHeight = 0.0f;
};

class KelvinWakeHwy {
public:
    KelvinWakeHwy() = default;
    explicit KelvinWakeHwy(const KelvinWakeConfig& cfg) { setConfig(cfg); }

    void setConfig(const KelvinWakeConfig& cfg);
    void reset();

    void scatterHullSources(
        const HullMeshData& mesh,
        const RigidBodyStateData& state,
        const MassPropertiesData& massProps,
        const SeaStateData& sea,
        double time
    );

    void stepSpectral(double dt, double shipWorldX, double shipWorldY);

    double sampleGrid(const float* grid, double wx, double wy) const;
    double sampleWakeAtDepth(double wx, double wy, double depth) const;

    WakeFeedbackResult gatherWakeForces(
        const HullMeshData& mesh,
        const RigidBodyStateData& state,
        const MassPropertiesData& massProps,
        const SeaStateData& sea,
        double time
    );

    const KelvinWakeConfig& config() const { return config_; }
    int gridSize() const { return N_; }
    const std::vector<float>& etaSurface() const { return etaSurface_; }
    const std::vector<float>& etaBand(int b) const { return etaBands_[b]; }
    // Packed [b0, b1, b2, surface] * N*N ready for single zero-loop GPU writeBuffer upload!
    const std::vector<float>& etaBandsPacked() const { return etaBandsPacked_; }

private:
    void transformVerticesOnce(
        const HullMeshData& mesh,
        const RigidBodyStateData& state,
        const MassPropertiesData& massProps,
        const SeaStateData& sea,
        double time
    );
    void splatFlux(float* grid, double wx, double wy, double fluxM3s);
    void fft2dSplit(float* re, float* im, bool inverse);

    KelvinWakeConfig config_;
    int N_ = 0;
    double dx_ = 1.0;

    // Split real/imag spectral state (size = N*N each)
    std::vector<float> etaHatRe_, etaHatIm_;
    std::vector<float> phiHatRe_, phiHatIm_;

    // Physical-space source bands & output elevation grids
    std::vector<float> sourceBands_[3];
    std::vector<float> etaSurface_;
    std::vector<float> etaBands_[3];
    std::vector<float> etaBandsPacked_; // 4 * N * N interleaved [b0, b1, b2, surf]

    // Split-complex scratch buffers for SIMD 2D FFT
    std::vector<float> tmp0Re_, tmp0Im_;
    std::vector<float> tmp1Re_, tmp1Im_;
    std::vector<float> transRe_, transIm_;

    // FFT plan tables
    std::vector<int32_t> bitRev_;
    std::vector<float> twFwdRe_, twFwdIm_;
    std::vector<float> twInvRe_, twInvIm_;

    // Precomputed spectral dispersion constants
    std::vector<float> kArr_, omegaArr_, kOverWArr_, gOverWArr_;
    std::vector<float> att0Arr_, att1Arr_, att2Arr_;
    std::vector<int32_t> negIdxArr_;

    double cachedDt_ = -1.0;
    std::vector<float> cosWdt_, sinWdt_, dampArr_, sEtaArr_, sPhiArr_;

    // Reusable per-vertex transform cache
    std::vector<double> wVerts_;
    std::vector<double> wEta_;
};

} // namespace windsim
