#pragma once

#include "core/bicgstab.hpp"
#include "core/math.hpp"
#include "core/mesh.hpp"
#include "core/rigid_body.hpp"
#include <cstdint>
#include <limits>
#include <vector>

namespace windsim {

struct PanelHydroConfig {
    bool freeSurfaceMirror = true;
    float waterLevelZ = 0.0f;
    int solverIterations = 18;
    float relaxation = 0.72f;
    bool enableSharpEdgeSeparation = true;
    float sharpEdgeCd = 1.35f;
    float wakeLengthFactor = 4.5f;
};

struct KuttaWakeEdgeData {
    Vec3 pA;
    Vec3 pB;
    int32_t panelL = 0;
    int32_t panelR = 0;
    Vec3 wakeNormal;
    Vec3 wakeDir;
    float gamma = 0.0f;
};

struct PanelHydroResult {
    Vec3d forceWorld = {0.0, 0.0, 0.0};
    Vec3d torqueWorld = {0.0, 0.0, 0.0};
    Vec3d potentialForceWorld = {0.0, 0.0, 0.0};
    Vec3d separationForceWorld = {0.0, 0.0, 0.0};
    double clrLocalX = std::numeric_limits<double>::quiet_NaN();
    int32_t activePanelCount = 0;
    std::vector<KuttaWakeEdgeData> kuttaEdges;
    std::vector<float> triCp;
};

struct PanelBemAssemblyData {
    int32_t N = 0;
    int32_t Npad = 0;
    float waterZ = 0.0f;
    float wakeLen = 0.0f;
    bool useMirror = true;

    const float* v0x = nullptr; const float* v0y = nullptr; const float* v0z = nullptr;
    const float* v1x = nullptr; const float* v1y = nullptr; const float* v1z = nullptr;
    const float* v2x = nullptr; const float* v2y = nullptr; const float* v2z = nullptr;
    const float* cx = nullptr;  const float* cy = nullptr;  const float* cz = nullptr;
    const float* area = nullptr; const float* area4 = nullptr; const float* sqrtArea = nullptr;
    const float* sigma = nullptr;

    const KuttaWakeEdgeData* kutta = nullptr;
    int32_t K = 0;
};

class PanelHydroHwy {
public:
    void reset();

    const PanelHydroResult& solve(
        const HullMeshData& mesh,
        const RigidBodyStateData& state,
        const MassPropertiesData& massProps,
        const PanelHydroConfig& config,
        double vesselLength = 16.0
    );

    const PanelHydroResult& lastResult() const { return result_; }
    const std::vector<float>& prevPhi() const { return prevPhi_; }

private:
    void ensureCapacity(int Npad, int triCount, int vertCount);

    std::vector<float> prevPhi_;
    int32_t prevMeshTriCount_ = 0;

    int32_t capNpad_ = 0;
    std::vector<float> matA_;
    std::vector<float> rhs_;
    std::vector<float> phiCur_;
    BiCGWorkspace bicgWs_;
    std::vector<int32_t> triToActive_;
    std::vector<double> wVerts_;

    // Padded (multiple of 16) SoA arrays for unmasked Highway SIMD loads
    std::vector<float> v0x_, v0y_, v0z_;
    std::vector<float> v1x_, v1y_, v1z_;
    std::vector<float> v2x_, v2y_, v2z_;
    std::vector<float> cx_, cy_, cz_;
    std::vector<float> nx_, ny_, nz_;
    std::vector<float> area_, area4_, sqrtArea_, sigma_;
    std::vector<float> vrx_, vry_, vrz_;
    std::vector<int32_t> meshTri_;

    PanelHydroResult result_;
};

// Active Highway target name for telemetry/logging
const char* activeHighwayTargetName();

} // namespace windsim
