#pragma once

#include "core/bicgstab.hpp"
#include "core/math.hpp"
#include "core/rigid_body.hpp"
#include <cstdint>
#include <vector>

namespace windsim {

static constexpr int MAX_WAKE_RINGS = 384;
static constexpr float INTER_SAIL_VATISTAS_CORE_M = 0.14f;
static constexpr float COINCIDENT_PANEL_DIST_M = 0.12f;
static constexpr float VLM_BASE_CORE_COEFF = 0.04f * 0.04f;

struct WindConfigData {
    float trueWindSpeed10 = 8.2f;
    float trueWindFromRad = HALF_PI_F;
    float shearExponent = 0.14f;
};

inline Vec3d evalTrueWindWorld(double z, const WindConfigData& wind) {
    if (wind.trueWindSpeed10 <= 1e-5f) return {0.0, 0.0, 0.0};
    double zClamped = std::max(0.5, z);
    double shear = (wind.shearExponent > 0.0f)
        ? std::pow(zClamped / 10.0, static_cast<double>(wind.shearExponent))
        : 1.0;
    double speed = static_cast<double>(wind.trueWindSpeed10) * shear;
    double ang = static_cast<double>(wind.trueWindFromRad);
    return {-std::cos(ang) * speed, -std::sin(ang) * speed, 0.0};
}

struct AeroVlmConfig {
    bool freeSurfaceMirror = true;
    bool enableStallSeparation = true;
    bool enableWindShadow = true;
    bool enableRigWindage = true;
    bool enableFreeWake = true;
    int freeWakeRows = 5;
    float wakeLength = 80.0f;
    int solverIterations = 16;
};

struct VlmPanelTopology {
    int32_t sailIndex = 0;
    int32_t iu = 0;
    int32_t iv = 0;
    int32_t nu = 1;
    int32_t nv = 1;
    int32_t v00 = 0, v10 = 0, v11 = 0, v01 = 0;
    int32_t vMidFoot = -1, vMidLeech = -1, vMidHead = -1, vMidLuff = -1, vCenter = -1;
    int32_t upstreamPanel = -1;
    uint8_t isTrailingEdge = 0;
    uint8_t isSquare = 0;
};

struct SailMeshVlmData {
    int32_t vertCount = 0;
    const float* positions = nullptr;   // length = vertCount * 3 (hull-local)
    const float* velocities = nullptr;  // optional length = vertCount * 3 (hull-local)
    int32_t panelCount = 0;
    const VlmPanelTopology* panels = nullptr;
    float rigWindageArea = 0.0f;
    float rigWindageZ = 0.0f;
};

struct WakeVortexRingData {
    Vec3 r0, r1, r2, r3;
    float gamma = 0.0f;
    float core = 0.1f;
    int32_t sailIndex = 0;
};

struct VlmPanelGeomData {
    Vec3d colloc, boundMid, boundVec;
    Vec3d r0, r1, r2, r3;
    Vec3d teFoot, teHead;
    Vec3d normal, chordDir;
    double area = 0.0;
    double chordLen = 0.1;
    Vec3d vAppColloc, vAppBound;
    int32_t sailIndex = 0;
    int32_t upstreamPanel = -1;
    bool isTrailingEdge = false;
};

struct SailWakeRibbonData {
    std::vector<Vec3> points;
    float gamma = 0.0f;
};

struct AeroVlmResult {
    Vec3d forceWorld = {0.0, 0.0, 0.0};
    Vec3d torqueWorld = {0.0, 0.0, 0.0};
    Vec3d sailForceWorld = {0.0, 0.0, 0.0};
    Vec3d rigWindageForceWorld = {0.0, 0.0, 0.0};
    std::vector<float> panelCp;
    std::vector<float> panelForces; // length = panelCount * 4: [fx, fy, fz, vAppMag]
    std::vector<float> gammas;
    double apparentWindSpeed = 0.0;
    double apparentWindAngleRad = 0.0;
    double attachedFraction = 1.0;
    int32_t panelCount = 0;
    std::vector<SailWakeRibbonData> wakeRibbons;
};

class SailFreeWakeManager {
public:
    void reset();

    void prepareStep(
        std::vector<VlmPanelGeomData>& geoms,
        const std::vector<float>& prevGamma,
        const WindConfigData& wind,
        const Vec3d& wakeDir,
        double wakeLen,
        int rowsRequested,
        double dt,
        bool reverseSquare,
        std::vector<WakeVortexRingData>& outWakeRings,
        std::vector<SailWakeRibbonData>& outRibbons
    );

private:
    int numTe_ = 0;
    int numRows_ = 0;
    bool reverseSquareSign_ = false;
    bool initialized_ = false;
    double shedAccum_ = 0.0;
    // Flattened [t * (numRows_ + 1) + r]
    std::vector<Vec3d> footPts_;
    std::vector<Vec3d> headPts_;
    // Flattened [t * numRows_ + r]
    std::vector<double> rowGammas_;
    std::vector<int32_t> teIndices_;
};

struct VlmSimdInputs {
    int32_t N = 0;
    int32_t Npad = 0;
    int32_t Nw = 0;
    int32_t NwPad = 0;
    bool useMirror = true;

    const float* r0x = nullptr; const float* r0y = nullptr; const float* r0z = nullptr;
    const float* r1x = nullptr; const float* r1y = nullptr; const float* r1z = nullptr;
    const float* r2x = nullptr; const float* r2y = nullptr; const float* r2z = nullptr;
    const float* r3x = nullptr; const float* r3y = nullptr; const float* r3z = nullptr;
    const int32_t* sIdx = nullptr;

    const float* w0x = nullptr; const float* w0y = nullptr; const float* w0z = nullptr;
    const float* w1x = nullptr; const float* w1y = nullptr; const float* w1z = nullptr;
    const float* w2x = nullptr; const float* w2y = nullptr; const float* w2z = nullptr;
    const float* w3x = nullptr; const float* w3y = nullptr; const float* w3z = nullptr;
    const float* wGam = nullptr;
    const float* wCoreCoeff = nullptr;

    const float* colX = nullptr; const float* colY = nullptr; const float* colZ = nullptr;
    const float* normX = nullptr; const float* normY = nullptr; const float* normZ = nullptr;
    const float* effVx = nullptr; const float* effVy = nullptr; const float* effVz = nullptr;
    const float* effVLen = nullptr;

    const float* bmX = nullptr; const float* bmY = nullptr; const float* bmZ = nullptr;
    const float* bndVAppMag = nullptr;
    const float* gammas = nullptr;
};

class AeroVlmHwy {
public:
    void reset();
    void resetFreeWake() { freeWake_.reset(); }

    const AeroVlmResult& solve(
        const SailMeshVlmData& sailMesh,
        const RigidBodyStateData& state,
        const MassPropertiesData& massProps,
        const WindConfigData& wind,
        const AeroVlmConfig& config,
        double dtWake = 0.0
    );

    const AeroVlmResult& lastResult() const { return result_; }

private:
    void ensureCapacity(int Npad, int vertCount);

    std::vector<float> prevGamma_;
    SailFreeWakeManager freeWake_;

    int32_t capNpad_ = 0;
    std::vector<float> matA_;
    std::vector<float> rhs_;
    std::vector<float> gammaCur_;
    std::vector<float> shadowFactor_;
    BiCGWorkspace bicgWs_;

    std::vector<Vec3d> wVerts_;
    std::vector<Vec3d> wVels_;
    std::vector<VlmPanelGeomData> geoms_;
    std::vector<WakeVortexRingData> wakeRings_;

    // Padded SoA panel ring arrays
    std::vector<float> r0x_, r0y_, r0z_;
    std::vector<float> r1x_, r1y_, r1z_;
    std::vector<float> r2x_, r2y_, r2z_;
    std::vector<float> r3x_, r3y_, r3z_;
    std::vector<int32_t> sIdx_;

    // Collocation / bound midpoint SoA arrays
    std::vector<float> colX_, colY_, colZ_;
    std::vector<float> normX_, normY_, normZ_;
    std::vector<float> effVx_, effVy_, effVz_, effVLen_;
    std::vector<float> bmX_, bmY_, bmZ_, bndVAppMag_;
    std::vector<float> vIndX_, vIndY_, vIndZ_;

    // Padded SoA wake ring arrays (up to pad16(MAX_WAKE_RINGS))
    std::vector<float> w0x_, w0y_, w0z_;
    std::vector<float> w1x_, w1y_, w1z_;
    std::vector<float> w2x_, w2y_, w2z_;
    std::vector<float> w3x_, w3y_, w3z_;
    std::vector<float> wGam_, wCoreCoeff_;

    AeroVlmResult result_;
};

} // namespace windsim
