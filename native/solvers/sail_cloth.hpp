#pragma once

#include "core/math.hpp"
#include "core/rigid_body.hpp"
#include "solvers/aero_vlm.hpp"
#include <cstdint>
#include <vector>

namespace windsim {

struct SailClothConfig {
    int substeps = 10;
    float aeroRelax = 0.62f;
    float rayleighDamp = 0.985f;
    bool enableCollisions = true;
};

struct SailClothStepResult {
    float totalSheetTensionN = 0.0f;
    float maxClothSpeed = 0.0f;
    float meanDisplacementM = 0.0f;
    bool allFinite = true;
};

struct ClothSailRangeData {
    int32_t sailIndex = 0;
    int32_t vertStart = 0;
    int32_t vertCount = 0;
    int32_t cNu = 0;
    int32_t cNv = 0;
    int32_t vLuffFoot = 0;
    int32_t vLeechFoot = 0;
    int32_t vLeechHead = 0;
    int32_t vLuffHead = 0;
    int32_t vClew = 0;
    float charLength = 1.0f;
    int32_t loadRouteMode = 0; // 0=none, 1=clew, 2=clewAndPeak
    int32_t riggedCornerMask = 0;
};

struct ClothCstTriData {
    int32_t i0 = 0, i1 = 0, i2 = 0;
    float invDm00 = 0.0f, invDm01 = 0.0f, invDm10 = 0.0f, invDm11 = 0.0f;
    float restArea = 0.01f;
    float stretchCompliance = 1e-6f;
    float shearCompliance = 1e-5f;
};

struct ClothDistConstraintData {
    int32_t i0 = 0, i1 = 0;
    float restLen = 0.1f;
    float compliance = 1e-6f;
    float unilateral = 0.0f;
};

struct ClothSparTrackNodeData {
    int32_t vertIdx = 0;
    int32_t startVert = 0;
    int32_t endVert = 0;
    float tFrac = 0.5f;
    float looseMaxSag = 0.0f;
};

struct ClothCableInput {
    int32_t vertIdx = 0;
    float anchorX = 0.0f, anchorY = 0.0f, anchorZ = 0.0f;
    float restLen = 0.0f;
    float compliance = 6e-7f;
    uint8_t bilateral = 0;
    uint8_t isVerticalVang = 0;
};

struct ClothCapsuleInput {
    float p0x = 0.0f, p0y = 0.0f, p0z = 0.0f;
    float p1x = 0.0f, p1y = 0.0f, p1z = 0.0f;
    float radius = 0.1f;
};

struct ClothSailCornersInput {
    float luffFootX, luffFootY, luffFootZ;
    float leechFootX, leechFootY, leechFootZ;
    float leechHeadX, leechHeadY, leechHeadZ;
    float luffHeadX, luffHeadY, luffHeadZ;
};

class SailClothHwy {
public:
    void reset();

    void initTopology(
        int vertCount,
        const float* initPositions,
        const float* initNormals,
        const float* invMass,
        const float* vertArea,
        const float* addedMass,
        const uint8_t* isPinned,
        const uint16_t* vertSailIdx,
        const float* vertU,
        const float* vertV,
        const std::vector<ClothSailRangeData>& sails,
        const std::vector<ClothCstTriData>& cstTris,
        const int32_t cstColorOffsets[9],
        const std::vector<ClothDistConstraintData>& distConstraints,
        const int32_t distColorOffsets[7],
        const std::vector<ClothSparTrackNodeData>& flatTracks,
        int initialCableCount,
        const float* initialCableLens
    );

    void syncStateFromExternal(const float* pos, const float* norm, const float* vel);

    SailClothStepResult step(
        const VlmPanelTopology* panels,
        int panelCount,
        const ClothSailCornersInput* sailCorners,
        int sailCornerCount,
        const ClothCableInput* cables,
        int cableCount,
        const ClothCapsuleInput* capsules,
        int capsuleCount,
        const RigidBodyStateData& state,
        const float* panelForcesWorld, // length = panelCount * 4, or nullptr
        float dt,
        const SailClothConfig& config
    );

    int vertCount() const { return vertCount_; }
    const std::vector<float>& positions() const { return pos_; }
    const std::vector<float>& normals() const { return norm_; }
    const std::vector<float>& velocities() const { return vel_; }
    std::vector<float>& positionsMut() { return pos_; }
    std::vector<float>& normalsMut() { return norm_; }
    std::vector<float>& velocitiesMut() { return vel_; }

private:
    void computePinTargets(const ClothSailCornersInput* sailCorners, int sailCornerCount);
    void distributeAeroForces(
        const VlmPanelTopology* panels,
        int panelCount,
        const RigidBodyStateData& state,
        const float* panelForcesWorld,
        float aeroRelax
    );
    void computeNormalsFromNeighbors();

    int vertCount_ = 0;

    // Live simulation buffers (exposed directly to AeroVlmHwy and WebGPURenderer!)
    std::vector<float> pos_;
    std::vector<float> norm_;
    std::vector<float> vel_;
    std::vector<float> prevPos_;
    std::vector<float> initPositions_;

    // Topology buffers
    std::vector<float> invMass_;
    std::vector<float> vertArea_;
    std::vector<float> addedMass_;
    std::vector<uint8_t> isPinned_;
    std::vector<uint16_t> vertSailIdx_;
    std::vector<float> vertU_;
    std::vector<float> vertV_;
    std::vector<int32_t> gridNeighbors_; // 4 per vertex: L, R, D, U

    std::vector<ClothSailRangeData> sails_;
    std::vector<ClothCstTriData> cstTris_;
    int32_t cstColorOffsets_[9] = {};
    std::vector<ClothDistConstraintData> distConstraints_;
    int32_t distColorOffsets_[7] = {};
    std::vector<ClothSparTrackNodeData> flatTracks_;

    // Per-frame scratch buffers (zero heap allocation in step())
    std::vector<float> pinTargets_;    // 4 per vertex
    std::vector<float> vertsExt_;      // 4 per vertex: fx, fy, fz, normalDamp
    std::vector<float> prevAeroLocal_; // 3 per vertex
    std::vector<float> rawForce_;      // 3 per vertex
    std::vector<float> rawVApp_;       // 1 per vertex
    std::vector<float> weightSum_;     // 1 per vertex
    std::vector<float> prevCableLens_;
    std::vector<float> startCableLens_;
    std::vector<float> effCableLens_;
};

} // namespace windsim
