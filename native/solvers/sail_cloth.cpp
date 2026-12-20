// Continuum 10-substep XPBD Sail Cloth Solver (matches src/physics/sailClothCpu.ts step-for-step)

#include "solvers/sail_cloth.hpp"
#include <algorithm>
#include <cmath>
#include <cstring>

namespace windsim {

void SailClothHwy::reset() {
    if (vertCount_ <= 0) return;
    pos_ = initPositions_;
    prevPos_ = initPositions_;
    std::fill(vel_.begin(), vel_.end(), 0.0f);
    std::fill(prevAeroLocal_.begin(), prevAeroLocal_.end(), 0.0f);
    startCableLens_ = prevCableLens_;
    effCableLens_ = prevCableLens_;
    computeNormalsFromNeighbors();
}

void SailClothHwy::initTopology(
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
) {
    vertCount_ = std::max(0, vertCount);
    const size_t V = static_cast<size_t>(vertCount_);
    if (V == 0) {
        pos_.clear(); initPositions_.clear(); prevPos_.clear(); norm_.clear(); vel_.clear();
        invMass_.clear(); vertArea_.clear(); addedMass_.clear(); isPinned_.clear();
        vertSailIdx_.clear(); vertU_.clear(); vertV_.clear(); gridNeighbors_.clear();
        sails_.clear(); cstTris_.clear(); distConstraints_.clear(); flatTracks_.clear();
        prevCableLens_.clear(); startCableLens_.clear(); effCableLens_.clear();
        return;
    }

    pos_.assign(initPositions, initPositions + V * 3);
    initPositions_.assign(initPositions, initPositions + V * 3);
    prevPos_.assign(initPositions, initPositions + V * 3);
    if (initNormals) {
        norm_.assign(initNormals, initNormals + V * 3);
    } else {
        norm_.assign(V * 3, 0.0f);
    }
    vel_.assign(V * 3, 0.0f);

    invMass_.assign(invMass, invMass + V);
    vertArea_.assign(vertArea, vertArea + V);
    addedMass_.assign(addedMass, addedMass + V);
    isPinned_.assign(isPinned, isPinned + V);
    vertSailIdx_.assign(vertSailIdx, vertSailIdx + V);
    vertU_.assign(vertU, vertU + V);
    vertV_.assign(vertV, vertV + V);

    sails_ = sails;
    cstTris_ = cstTris;
    std::memcpy(cstColorOffsets_, cstColorOffsets, 9 * sizeof(int32_t));
    distConstraints_ = distConstraints;
    std::memcpy(distColorOffsets_, distColorOffsets, 7 * sizeof(int32_t));
    flatTracks_ = flatTracks;

    // Build 4-quadrant structured grid neighbors (L, R, D, U) directly from sail ranges
    gridNeighbors_.assign(V * 4, -1);
    for (const ClothSailRangeData& sr : sails_) {
        if (sr.vertCount <= 0) continue;
        const int stride = sr.cNu + 1;
        for (int iv = 0; iv <= sr.cNv; ++iv) {
            for (int iu = 0; iu <= sr.cNu; ++iu) {
                const int idx = sr.vertStart + iv * stride + iu;
                if (idx < 0 || idx >= vertCount_) continue;
                gridNeighbors_[static_cast<size_t>(idx) * 4 + 0] = (iu > 0) ? (idx - 1) : -1;
                gridNeighbors_[static_cast<size_t>(idx) * 4 + 1] = (iu < sr.cNu) ? (idx + 1) : -1;
                gridNeighbors_[static_cast<size_t>(idx) * 4 + 2] = (iv > 0) ? (idx - stride) : -1;
                gridNeighbors_[static_cast<size_t>(idx) * 4 + 3] = (iv < sr.cNv) ? (idx + stride) : -1;
            }
        }
    }

    pinTargets_.assign(V * 4, 0.0f);
    vertsExt_.assign(V * 4, 0.0f);
    prevAeroLocal_.assign(V * 3, 0.0f);
    rawForce_.assign(V * 3, 0.0f);
    rawVApp_.assign(V, 0.0f);
    weightSum_.assign(V, 0.0f);

    const size_t C = static_cast<size_t>(std::max(0, initialCableCount));
    prevCableLens_.assign(C, 0.0f);
    startCableLens_.assign(C, 0.0f);
    effCableLens_.assign(C, 0.0f);
    if (initialCableLens && C > 0) {
        std::memcpy(prevCableLens_.data(), initialCableLens, C * sizeof(float));
        std::memcpy(startCableLens_.data(), initialCableLens, C * sizeof(float));
        std::memcpy(effCableLens_.data(), initialCableLens, C * sizeof(float));
    }

    if (!initNormals && vertCount_ > 0) {
        computeNormalsFromNeighbors();
    }
}

void SailClothHwy::syncStateFromExternal(const float* pos, const float* norm, const float* vel) {
    if (vertCount_ <= 0) return;
    const size_t n3 = static_cast<size_t>(vertCount_) * 3;
    if (pos) {
        std::memcpy(pos_.data(), pos, n3 * sizeof(float));
        std::memcpy(prevPos_.data(), pos, n3 * sizeof(float));
    }
    if (norm) {
        std::memcpy(norm_.data(), norm, n3 * sizeof(float));
    }
    if (vel) {
        std::memcpy(vel_.data(), vel, n3 * sizeof(float));
    } else {
        std::fill(vel_.begin(), vel_.end(), 0.0f);
    }
}

void SailClothHwy::computePinTargets(const ClothSailCornersInput* sailCorners, int sailCornerCount) {
    for (int i = 0; i < vertCount_; ++i) {
        if (!isPinned_[i]) continue;
        const int sIdx = vertSailIdx_[i];
        if (sIdx < 0 || sIdx >= sailCornerCount) continue;
        const ClothSailCornersInput& c = sailCorners[sIdx];
        const float u = vertU_[i];
        const float v = vertV_[i];
        const float fx = c.luffFootX + (c.leechFootX - c.luffFootX) * u;
        const float fy = c.luffFootY + (c.leechFootY - c.luffFootY) * u;
        const float fz = c.luffFootZ + (c.leechFootZ - c.luffFootZ) * u;
        const float hx = c.luffHeadX + (c.leechHeadX - c.luffHeadX) * u;
        const float hy = c.luffHeadY + (c.leechHeadY - c.luffHeadY) * u;
        const float hz = c.luffHeadZ + (c.leechHeadZ - c.luffHeadZ) * u;
        const size_t o = static_cast<size_t>(i) * 4;
        pinTargets_[o + 0] = fx + (hx - fx) * v;
        pinTargets_[o + 1] = fy + (hy - fy) * v;
        pinTargets_[o + 2] = fz + (hz - fz) * v;
        pinTargets_[o + 3] = 1.0f;
    }
}

void SailClothHwy::distributeAeroForces(
    const VlmPanelTopology* panels,
    int panelCount,
    const RigidBodyStateData& state,
    const float* panelForcesWorld,
    float aeroRelax
) {
    const int V = vertCount_;
    std::fill(rawForce_.begin(), rawForce_.end(), 0.0f);
    std::fill(rawVApp_.begin(), rawVApp_.end(), 0.0f);
    std::fill(weightSum_.begin(), weightSum_.end(), 0.0f);

    const Quat qInv = quatConjugate(state.quat);

    if (panelForcesWorld && panels && panelCount > 0) {
        auto addNode = [&](int vIdx, float fx, float fy, float fz, float vMag, float w) {
            if (vIdx < 0 || vIdx >= V) return;
            rawForce_[static_cast<size_t>(vIdx) * 3 + 0] += fx * w;
            rawForce_[static_cast<size_t>(vIdx) * 3 + 1] += fy * w;
            rawForce_[static_cast<size_t>(vIdx) * 3 + 2] += fz * w;
            rawVApp_[vIdx] += vMag * w;
            weightSum_[vIdx] += w;
        };

        const int numSails = static_cast<int>(sails_.size());
        for (int pIdx = 0; pIdx < panelCount; ++pIdx) {
            const VlmPanelTopology& p = panels[pIdx];
            const float fwx = panelForcesWorld[pIdx * 4 + 0];
            const float fwy = panelForcesWorld[pIdx * 4 + 1];
            const float fwz = panelForcesWorld[pIdx * 4 + 2];
            const float vMag = panelForcesWorld[pIdx * 4 + 3];
            if (!std::isfinite(fwx) || !std::isfinite(fwy) || !std::isfinite(fwz)) continue;

            const Vec3 fl = quatRotateVec3(qInv, {fwx, fwy, fwz});
            float localScale = 1.0f;

            if (p.sailIndex >= 0 && p.sailIndex < numSails) {
                const ClothSailRangeData& sr = sails_[p.sailIndex];
                if (sr.loadRouteMode != 0) {
                    const float uCent = (p.vCenter >= 0)
                        ? vertU_[p.vCenter]
                        : 0.5f * (vertU_[p.v00] + vertU_[p.v10]);
                    const float vCent = (p.vCenter >= 0)
                        ? vertV_[p.vCenter]
                        : 0.5f * (vertV_[p.v00] + vertV_[p.v01]);
                    const float cornerShare = 0.48f * uCent;
                    localScale = 1.0f - cornerShare;
                    if (sr.loadRouteMode == 2) {
                        const float peakFrac = vCent * vCent;
                        addNode(sr.vLeechFoot, fl.x, fl.y, fl.z, vMag, cornerShare * (1.0f - peakFrac));
                        addNode(sr.vLeechHead, fl.x, fl.y, fl.z, vMag, cornerShare * peakFrac);
                    } else {
                        addNode(sr.vClew, fl.x, fl.y, fl.z, vMag, cornerShare);
                    }
                }
            }

            if (p.vCenter >= 0) {
                addNode(p.v00, fl.x, fl.y, fl.z, vMag, 0.0625f * localScale);
                addNode(p.v10, fl.x, fl.y, fl.z, vMag, 0.0625f * localScale);
                addNode(p.v11, fl.x, fl.y, fl.z, vMag, 0.0625f * localScale);
                addNode(p.v01, fl.x, fl.y, fl.z, vMag, 0.0625f * localScale);
                addNode(p.vMidFoot, fl.x, fl.y, fl.z, vMag, 0.125f * localScale);
                addNode(p.vMidLeech, fl.x, fl.y, fl.z, vMag, 0.125f * localScale);
                addNode(p.vMidHead, fl.x, fl.y, fl.z, vMag, 0.125f * localScale);
                addNode(p.vMidLuff, fl.x, fl.y, fl.z, vMag, 0.125f * localScale);
                addNode(p.vCenter, fl.x, fl.y, fl.z, vMag, 0.25f * localScale);
            } else {
                addNode(p.v00, fl.x, fl.y, fl.z, vMag, 0.25f * localScale);
                addNode(p.v10, fl.x, fl.y, fl.z, vMag, 0.25f * localScale);
                addNode(p.v11, fl.x, fl.y, fl.z, vMag, 0.25f * localScale);
                addNode(p.v01, fl.x, fl.y, fl.z, vMag, 0.25f * localScale);
            }
        }
    }

    const int numSails = static_cast<int>(sails_.size());
    const float omR = 1.0f - aeroRelax;

    for (int i = 0; i < V; ++i) {
        const size_t o3 = static_cast<size_t>(i) * 3;
        const float fx = prevAeroLocal_[o3 + 0] * omR + rawForce_[o3 + 0] * aeroRelax;
        const float fy = prevAeroLocal_[o3 + 1] * omR + rawForce_[o3 + 1] * aeroRelax;
        const float fz = prevAeroLocal_[o3 + 2] * omR + rawForce_[o3 + 2] * aeroRelax;
        prevAeroLocal_[o3 + 0] = fx;
        prevAeroLocal_[o3 + 1] = fy;
        prevAeroLocal_[o3 + 2] = fz;

        const float vAppLoc = (weightSum_[i] > 1e-5f) ? (rawVApp_[i] / weightSum_[i]) : 0.0f;
        const float area = std::max(0.02f, vertArea_[i]);
        const int sIdx = vertSailIdx_[i];
        bool isRigCorner = false;
        float sailAreaApprox = area;
        if (sIdx >= 0 && sIdx < numSails) {
            const ClothSailRangeData& sr = sails_[sIdx];
            sailAreaApprox = sr.charLength * sr.charLength;
            const int m = sr.riggedCornerMask;
            isRigCorner =
                ((i == sr.vLuffFoot && (m & 1) != 0) ||
                 (i == sr.vLeechFoot && (m & 2) != 0) ||
                 (i == sr.vLeechHead && (m & 4) != 0) ||
                 (i == sr.vLuffHead && (m & 8) != 0) ||
                 (i == sr.vClew && (m & 16) != 0));
        }

        const float cornerEffArea = area + 0.08f * sailAreaApprox;
        const float normalDamp = isRigCorner
            ? (0.28f * AIR_DENSITY_F * vAppLoc * cornerEffArea + 0.18f * cornerEffArea)
            : (1.65f * AIR_DENSITY_F * vAppLoc * area + 0.85f * area);

        const size_t o4 = static_cast<size_t>(i) * 4;
        vertsExt_[o4 + 0] = fx;
        vertsExt_[o4 + 1] = fy;
        vertsExt_[o4 + 2] = fz;
        vertsExt_[o4 + 3] = normalDamp;
    }
}

void SailClothHwy::computeNormalsFromNeighbors() {
    for (int i = 0; i < vertCount_; ++i) {
        const size_t o3 = static_cast<size_t>(i) * 3;
        const float px = pos_[o3], py = pos_[o3 + 1], pz = pos_[o3 + 2];
        const size_t o4 = static_cast<size_t>(i) * 4;
        const int iL = gridNeighbors_[o4 + 0];
        const int iR = gridNeighbors_[o4 + 1];
        const int iD = gridNeighbors_[o4 + 2];
        const int iU = gridNeighbors_[o4 + 3];

        float nx = 0.0f, ny = 0.0f, nz = 0.0f;
        auto addQuad = [&](int a, int b) {
            if (a < 0 || b < 0) return;
            const size_t oa = static_cast<size_t>(a) * 3;
            const size_t ob = static_cast<size_t>(b) * 3;
            const float ax = pos_[oa] - px, ay = pos_[oa + 1] - py, az = pos_[oa + 2] - pz;
            const float bx = pos_[ob] - px, by = pos_[ob + 1] - py, bz = pos_[ob + 2] - pz;
            nx += ay * bz - az * by;
            ny += az * bx - ax * bz;
            nz += ax * by - ay * bx;
        };
        addQuad(iR, iU);
        addQuad(iU, iL);
        addQuad(iL, iD);
        addQuad(iD, iR);

        const float len = std::sqrt(nx * nx + ny * ny + nz * nz);
        if (len > 1e-8f) {
            const float inv = 1.0f / len;
            norm_[o3 + 0] = nx * inv;
            norm_[o3 + 1] = ny * inv;
            norm_[o3 + 2] = nz * inv;
        } else {
            norm_[o3 + 0] = 0.0f;
            norm_[o3 + 1] = 1.0f;
            norm_[o3 + 2] = 0.0f;
        }
    }
}

SailClothStepResult SailClothHwy::step(
    const VlmPanelTopology* panels,
    int panelCount,
    const ClothSailCornersInput* sailCorners,
    int sailCornerCount,
    const ClothCableInput* cables,
    int cableCount,
    const ClothCapsuleInput* capsules,
    int capsuleCount,
    const RigidBodyStateData& state,
    const float* panelForcesWorld,
    float dt,
    const SailClothConfig& config
) {
    SailClothStepResult res;
    if (vertCount_ <= 0) return res;

    const int V = vertCount_;
    const float frameDt = std::min(0.033f, std::max(0.001f, dt));
    const int substeps = std::max(4, std::min(16, config.substeps));
    const float dtSub = frameDt / static_cast<float>(substeps);
    const float invDtSub = 1.0f / dtSub;
    const float invDtSubSq = invDtSub * invDtSub;

    // 1a. Update pin targets
    computePinTargets(sailCorners, sailCornerCount);

    // 1b. Update dynamic cable winch haul-in slew (matches updateDynamicRiggingCables in sailClothCpu.ts)
    if (static_cast<int>(prevCableLens_.size()) != cableCount) {
        prevCableLens_.resize(static_cast<size_t>(std::max(0, cableCount)), 0.0f);
        startCableLens_.resize(static_cast<size_t>(std::max(0, cableCount)), 0.0f);
        effCableLens_.resize(static_cast<size_t>(std::max(0, cableCount)), 0.0f);
        for (int k = 0; k < cableCount; ++k) {
            prevCableLens_[k] = cables[k].restLen;
            startCableLens_[k] = cables[k].restLen;
            effCableLens_[k] = cables[k].restLen;
        }
    }
    for (int k = 0; k < cableCount; ++k) {
        const ClothCableInput& c = cables[k];
        float startLen = c.restLen;
        float effLen = c.restLen;
        if (!c.bilateral && prevCableLens_[k] > 1e-4f) {
            const float prev = prevCableLens_[k];
            startLen = prev;
            if (effLen < prev) {
                const float speedLimit = c.isVerticalVang
                    ? 1.8f
                    : std::min(7.5f, std::max(4.8f, prev * 0.85f));
                const float maxHaul = speedLimit * std::max(0.004f, frameDt);
                effLen = std::max(effLen, prev - maxHaul);
            }
        }
        startCableLens_[k] = startLen;
        effCableLens_[k] = effLen;
        prevCableLens_[k] = effLen;
    }

    // 1c. Distribute VLM aerodynamic forces onto cloth vertices
    distributeAeroForces(panels, panelCount, state, panelForcesWorld, config.aeroRelax);

    // Hull-local gravity & angular velocity
    const Quat qInv = quatConjugate(state.quat);
    const Vec3 gLoc = quatRotateVec3(qInv, {0.0f, 0.0f, -GRAVITY_F});
    const Vec3 omegaLoc = quatRotateVec3(qInv, toVec3(state.omega));

    float* pos = pos_.data();
    const float* norm = norm_.data();
    float* vel = vel_.data();
    float* prevPos = prevPos_.data();
    const float* invMass = invMass_.data();
    const float* addedMass = addedMass_.data();
    const uint8_t* isPinned = isPinned_.data();
    const float* vertsExt = vertsExt_.data();

    // Precompute per-substep linear slew step for pinned vertices
    const float invSub = 1.0f / static_cast<float>(substeps);
    for (int i = 0; i < V; ++i) {
        if (isPinned[i]) {
            const size_t o3 = static_cast<size_t>(i) * 3;
            const size_t o4 = static_cast<size_t>(i) * 4;
            vel[o3 + 0] = (pinTargets_[o4 + 0] - pos[o3 + 0]) * invSub;
            vel[o3 + 1] = (pinTargets_[o4 + 1] - pos[o3 + 1]) * invSub;
            vel[o3 + 2] = (pinTargets_[o4 + 2] - pos[o3 + 2]) * invSub;
        }
    }

    float meanFrameTension = 0.0f;
    const int activeCapsules = config.enableCollisions ? capsuleCount : 0;

    for (int sub = 0; sub < substeps; ++sub) {
        // 2. Prediction step with anisotropic Robin air added-mass + implicit normal damping
        for (int i = 0; i < V; ++i) {
            const size_t o = static_cast<size_t>(i) * 3;
            const float px = pos[o], py = pos[o + 1], pz = pos[o + 2];
            prevPos[o] = px; prevPos[o + 1] = py; prevPos[o + 2] = pz;

            if (isPinned[i]) {
                pos[o] = px + vel[o];
                pos[o + 1] = py + vel[o + 1];
                pos[o + 2] = pz + vel[o + 2];
                continue;
            }

            const float w = invMass[i];
            if (w <= 0.0f) continue;
            const float mCloth = 1.0f / w;
            const float mNorm = mCloth + addedMass[i];

            const float nx = norm[o], ny = norm[o + 1], nz = norm[o + 2];

            const float ox = omegaLoc.x, oy = omegaLoc.y, oz = omegaLoc.z;
            const float wrx = oy * pz - oz * py;
            const float wry = oz * px - ox * pz;
            const float wrz = ox * py - oy * px;
            float axInert = -(oy * wrz - oz * wry);
            float ayInert = -(oz * wrx - ox * wrz);
            float azInert = -(ox * wry - oy * wrx);
            const float aInertMag = std::sqrt(axInert * axInert + ayInert * ayInert + azInert * azInert);
            if (aInertMag > 18.0f) {
                const float s = 18.0f / aInertMag;
                axInert *= s; ayInert *= s; azInert *= s;
            }

            const size_t o4 = static_cast<size_t>(i) * 4;
            const float fx = mCloth * (gLoc.x + axInert) + vertsExt[o4 + 0];
            const float fy = mCloth * (gLoc.y + ayInert) + vertsExt[o4 + 1];
            const float fz = mCloth * (gLoc.z + azInert) + vertsExt[o4 + 2];
            const float dN = vertsExt[o4 + 3];

            const float vx = vel[o], vy = vel[o + 1], vz = vel[o + 2];
            const float vn = vx * nx + vy * ny + vz * nz;
            const float fn = fx * nx + fy * ny + fz * nz;

            const float vtx = vx - vn * nx, vty = vy - vn * ny, vtz = vz - vn * nz;
            const float ftx = fx - fn * nx, fty = fy - fn * ny, ftz = fz - fn * nz;

            const float dtOverMNorm = dtSub / mNorm;
            const float dtOverMCloth = dtSub / mCloth;
            const float vnNew = (vn + dtOverMNorm * fn) / (1.0f + dtOverMNorm * dN);
            const float tDen = 1.0f / (1.0f + dtOverMCloth * (0.08f * dN));
            const float vtxNew = (vtx + dtOverMCloth * ftx) * tDen;
            const float vtyNew = (vty + dtOverMCloth * fty) * tDen;
            const float vtzNew = (vtz + dtOverMCloth * ftz) * tDen;

            float nvx = vnNew * nx + vtxNew;
            float nvy = vnNew * ny + vtyNew;
            float nvz = vnNew * nz + vtzNew;
            const float nSpd = std::sqrt(nvx * nvx + nvy * nvy + nvz * nvz);
            if (nSpd > 32.0f) {
                const float s = 32.0f / nSpd;
                nvx *= s; nvy *= s; nvz *= s;
            }

            pos[o] = px + nvx * dtSub;
            pos[o + 1] = py + nvy * dtSub;
            pos[o + 2] = pz + nvz * dtSub;
        }

        // 3. 8-color Continuum CST Triangle Membrane Constraints
        for (int color = 0; color < 8; ++color) {
            const int start = cstColorOffsets_[color];
            const int end = cstColorOffsets_[color + 1];
            for (int k = start; k < end; ++k) {
                const ClothCstTriData& tri = cstTris_[k];
                const float w0 = invMass[tri.i0], w1 = invMass[tri.i1], w2 = invMass[tri.i2];
                if (w0 + w1 + w2 <= 0.0f) continue;

                const size_t o0 = static_cast<size_t>(tri.i0) * 3;
                const size_t o1 = static_cast<size_t>(tri.i1) * 3;
                const size_t o2 = static_cast<size_t>(tri.i2) * 3;
                float x0x = pos[o0], x0y = pos[o0 + 1], x0z = pos[o0 + 2];
                float x1x = pos[o1], x1y = pos[o1 + 1], x1z = pos[o1 + 2];
                float x2x = pos[o2], x2y = pos[o2 + 1], x2z = pos[o2 + 2];

                const float a1 = tri.invDm00, a2 = tri.invDm10, a0 = -(a1 + a2);
                const float b1 = tri.invDm01, b2 = tri.invDm11, b0 = -(b1 + b2);
                const float invAreaDt2 = invDtSubSq / std::max(1e-5f, tri.restArea);

                // 3a. Warp tension-only
                float d1x = x1x - x0x, d1y = x1y - x0y, d1z = x1z - x0z;
                float d2x = x2x - x0x, d2y = x2y - x0y, d2z = x2z - x0z;
                float f1x = a1 * d1x + a2 * d2x;
                float f1y = a1 * d1y + a2 * d2y;
                float f1z = a1 * d1z + a2 * d2z;
                float l1 = std::sqrt(f1x * f1x + f1y * f1y + f1z * f1z);
                if (l1 > 1.0f) {
                    const float alphaTilde = tri.stretchCompliance * invAreaDt2;
                    const float denom = w0 * a0 * a0 + w1 * a1 * a1 + w2 * a2 * a2 + alphaTilde;
                    const float dLam = -(l1 - 1.0f) / denom;
                    const float invL1 = 1.0f / l1;
                    const float ux = f1x * invL1, uy = f1y * invL1, uz = f1z * invL1;
                    const float s0 = w0 * a0 * dLam, s1 = w1 * a1 * dLam, s2 = w2 * a2 * dLam;
                    x0x += s0 * ux; x0y += s0 * uy; x0z += s0 * uz;
                    x1x += s1 * ux; x1y += s1 * uy; x1z += s1 * uz;
                    x2x += s2 * ux; x2y += s2 * uy; x2z += s2 * uz;
                }

                // 3b. Weft tension-only
                d1x = x1x - x0x; d1y = x1y - x0y; d1z = x1z - x0z;
                d2x = x2x - x0x; d2y = x2y - x0y; d2z = x2z - x0z;
                float f2x = b1 * d1x + b2 * d2x;
                float f2y = b1 * d1y + b2 * d2y;
                float f2z = b1 * d1z + b2 * d2z;
                float l2 = std::sqrt(f2x * f2x + f2y * f2y + f2z * f2z);
                if (l2 > 1.0f) {
                    const float alphaTilde = tri.stretchCompliance * invAreaDt2;
                    const float denom = w0 * b0 * b0 + w1 * b1 * b1 + w2 * b2 * b2 + alphaTilde;
                    const float dLam = -(l2 - 1.0f) / denom;
                    const float invL2 = 1.0f / l2;
                    const float vx = f2x * invL2, vy = f2y * invL2, vz = f2z * invL2;
                    const float s0 = w0 * b0 * dLam, s1 = w1 * b1 * dLam, s2 = w2 * b2 * dLam;
                    x0x += s0 * vx; x0y += s0 * vy; x0z += s0 * vz;
                    x1x += s1 * vx; x1y += s1 * vy; x1z += s1 * vz;
                    x2x += s2 * vx; x2y += s2 * vy; x2z += s2 * vz;
                }

                // 3c. Woven bias shear
                d1x = x1x - x0x; d1y = x1y - x0y; d1z = x1z - x0z;
                d2x = x2x - x0x; d2y = x2y - x0y; d2z = x2z - x0z;
                f1x = a1 * d1x + a2 * d2x; f1y = a1 * d1y + a2 * d2y; f1z = a1 * d1z + a2 * d2z;
                f2x = b1 * d1x + b2 * d2x; f2y = b1 * d1y + b2 * d2y; f2z = b1 * d1z + b2 * d2z;
                l1 = std::sqrt(f1x * f1x + f1y * f1y + f1z * f1z);
                l2 = std::sqrt(f2x * f2x + f2y * f2y + f2z * f2z);
                if (l1 > 0.65f && l2 > 0.65f) {
                    const float cs = f1x * f2x + f1y * f2y + f1z * f2z;
                    const float g0x = a0 * f2x + b0 * f1x, g0y = a0 * f2y + b0 * f1y, g0z = a0 * f2z + b0 * f1z;
                    const float g1x = a1 * f2x + b1 * f1x, g1y = a1 * f2y + b1 * f1y, g1z = a1 * f2z + b1 * f1z;
                    const float g2x = a2 * f2x + b2 * f1x, g2y = a2 * f2y + b2 * f1y, g2z = a2 * f2z + b2 * f1z;
                    const float alphaShear = tri.shearCompliance * invAreaDt2;
                    const float denom =
                        w0 * (g0x * g0x + g0y * g0y + g0z * g0z) +
                        w1 * (g1x * g1x + g1y * g1y + g1z * g1z) +
                        w2 * (g2x * g2x + g2y * g2y + g2z * g2z) +
                        alphaShear;
                    if (denom > 1e-10f) {
                        const float dLam = -cs / denom;
                        x0x += w0 * dLam * g0x; x0y += w0 * dLam * g0y; x0z += w0 * dLam * g0z;
                        x1x += w1 * dLam * g1x; x1y += w1 * dLam * g1y; x1z += w1 * dLam * g1z;
                        x2x += w2 * dLam * g2x; x2y += w2 * dLam * g2y; x2z += w2 * dLam * g2z;
                    }
                }

                pos[o0] = x0x; pos[o0 + 1] = x0y; pos[o0 + 2] = x0z;
                pos[o1] = x1x; pos[o1 + 1] = x1y; pos[o1 + 2] = x1z;
                pos[o2] = x2x; pos[o2 + 1] = x2y; pos[o2 + 2] = x2z;
            }
        }

        // 4. 6-color Boltrope, Batten, 2-Hop Bending & Unilateral LRA Distance Constraints
        for (int color = 0; color < 6; ++color) {
            const int start = distColorOffsets_[color];
            const int end = distColorOffsets_[color + 1];
            for (int k = start; k < end; ++k) {
                const ClothDistConstraintData& dc = distConstraints_[k];
                const float w0 = invMass[dc.i0], w1 = invMass[dc.i1];
                const float wSum = w0 + w1;
                if (wSum <= 0.0f) continue;
                const size_t o0 = static_cast<size_t>(dc.i0) * 3;
                const size_t o1 = static_cast<size_t>(dc.i1) * 3;
                const float dx = pos[o1] - pos[o0];
                const float dy = pos[o1 + 1] - pos[o0 + 1];
                const float dz = pos[o1 + 2] - pos[o0 + 2];
                const float len = std::sqrt(dx * dx + dy * dy + dz * dz);
                if (len < 1e-6f) continue;
                const float cVal = len - dc.restLen;
                if (dc.unilateral > 0.5f && cVal <= 0.0f) continue;
                const float dLam = -cVal / (wSum + dc.compliance * invDtSubSq);
                const float sc = dLam / len;
                pos[o0] -= w0 * sc * dx; pos[o0 + 1] -= w0 * sc * dy; pos[o0 + 2] -= w0 * sc * dz;
                pos[o1] += w1 * sc * dx; pos[o1 + 1] += w1 * sc * dy; pos[o1 + 2] += w1 * sc * dz;
            }
        }

        // 5. Two-way momentum-conserving spar tracks
        for (const ClothSparTrackNodeData& tr : flatTracks_) {
            const float wV = invMass[tr.vertIdx];
            const float wS = invMass[tr.startVert];
            const float wE = invMass[tr.endVert];
            const float t = tr.tFrac;
            const float omT = 1.0f - t;
            const float wEff = wV + omT * omT * wS + t * t * wE;
            if (wEff <= 1e-12f) continue;

            const size_t oV = static_cast<size_t>(tr.vertIdx) * 3;
            const size_t oS = static_cast<size_t>(tr.startVert) * 3;
            const size_t oE = static_cast<size_t>(tr.endVert) * 3;
            const float tx = pos[oS] + (pos[oE] - pos[oS]) * t;
            const float ty = pos[oS + 1] + (pos[oE + 1] - pos[oS + 1]) * t;
            const float tz = pos[oS + 2] + (pos[oE + 2] - pos[oS + 2]) * t;

            float dpx = 0.0f, dpy = 0.0f, dpz = 0.0f;
            if (tr.looseMaxSag <= 1e-5f) {
                dpx = tx - pos[oV];
                dpy = ty - pos[oV + 1];
                dpz = tz - pos[oV + 2];
            } else {
                const float dx = pos[oV] - tx, dy = pos[oV + 1] - ty, dz = pos[oV + 2] - tz;
                const float dist = std::sqrt(dx * dx + dy * dy + dz * dz);
                if (dist > tr.looseMaxSag) {
                    const float k = tr.looseMaxSag / dist - 1.0f;
                    dpx = dx * k; dpy = dy * k; dpz = dz * k;
                }
            }
            if (dpx != 0.0f || dpy != 0.0f || dpz != 0.0f) {
                const float invW = 1.0f / wEff;
                const float sV = wV * invW;
                pos[oV] += dpx * sV; pos[oV + 1] += dpy * sV; pos[oV + 2] += dpz * sV;
                if (wE > 0.0f) {
                    const float sE = t * wE * invW;
                    pos[oE] -= dpx * sE; pos[oE + 1] -= dpy * sE; pos[oE + 2] -= dpz * sE;
                }
                if (wS > 0.0f) {
                    const float sS = omT * wS * invW;
                    pos[oS] -= dpx * sS; pos[oS + 1] -= dpy * sS; pos[oS + 2] -= dpz * sS;
                }
            }
        }

        // 6. Running-rigging cables (2 micro-passes per substep, substep-interpolated)
        float subTension = 0.0f;
        const float subFrac = static_cast<float>(sub + 1) * invSub;
        for (int pass = 0; pass < 2; ++pass) {
            for (int cIdx = 0; cIdx < cableCount; ++cIdx) {
                const ClothCableInput& cable = cables[cIdx];
                if (cable.vertIdx < 0 || cable.vertIdx >= V) continue;
                const float w = invMass[cable.vertIdx];
                if (w <= 0.0f) continue;
                const size_t o = static_cast<size_t>(cable.vertIdx) * 3;
                const float dx = pos[o] - cable.anchorX;
                const float dy = pos[o + 1] - cable.anchorY;
                const float dz = pos[o + 2] - cable.anchorZ;
                const float len = std::sqrt(dx * dx + dy * dy + dz * dz);
                if (len < 1e-6f) continue;
                const float startL = startCableLens_[cIdx];
                const float effL = effCableLens_[cIdx];
                const float curRestLen = (cable.bilateral || startL <= 1e-4f)
                    ? effL
                    : (startL + (effL - startL) * subFrac);
                const float cVal = len - curRestLen;
                if (!cable.bilateral && cVal <= 0.0f) continue;
                const float dLam = -cVal / (w + cable.compliance * invDtSubSq);
                const float sc = (w * dLam) / len;
                pos[o] += sc * dx;
                pos[o + 1] += sc * dy;
                pos[o + 2] += sc * dz;
                if (!cable.bilateral) {
                    subTension += std::fabs(dLam) * invDtSubSq;
                }
            }
        }
        meanFrameTension += subTension * invSub;

        // 7. Capsule collision projection + Rayleigh velocity update
        const float damp = config.rayleighDamp;
        for (int i = 0; i < V; ++i) {
            if (isPinned[i]) continue;
            const size_t o = static_cast<size_t>(i) * 3;
            float px = pos[o], py = pos[o + 1], pz = pos[o + 2];

            for (int c = 0; c < activeCapsules; ++c) {
                const ClothCapsuleInput& cap = capsules[c];
                const float abx = cap.p1x - cap.p0x;
                const float aby = cap.p1y - cap.p0y;
                const float abz = cap.p1z - cap.p0z;
                const float abLenSq = abx * abx + aby * aby + abz * abz;
                if (abLenSq < 1e-8f) continue;
                const float apx = px - cap.p0x, apy = py - cap.p0y, apz = pz - cap.p0z;
                const float t = std::max(0.0f, std::min(1.0f, (apx * abx + apy * aby + apz * abz) / abLenSq));
                const float qx = cap.p0x + abx * t;
                const float qy = cap.p0y + aby * t;
                const float qz = cap.p0z + abz * t;
                const float rx = px - qx, ry = py - qy, rz = pz - qz;
                const float dSq = rx * rx + ry * ry + rz * rz;
                const float r2 = cap.radius * cap.radius;
                if (dSq < r2) {
                    const float d = std::sqrt(dSq);
                    if (d > 1e-6f) {
                        const float push = cap.radius / d;
                        px = qx + rx * push;
                        py = qy + ry * push;
                        pz = qz + rz * push;
                    } else {
                        px = qx + cap.radius;
                    }
                }
            }

            pos[o] = px; pos[o + 1] = py; pos[o + 2] = pz;
            vel[o]     = (px - prevPos[o]) * invDtSub * damp;
            vel[o + 1] = (py - prevPos[o + 1]) * invDtSub * damp;
            vel[o + 2] = (pz - prevPos[o + 2]) * invDtSub * damp;
        }
    }

    // 8. Finalize pinned targets, NaN recovery & smooth normals
    float maxSpd = 0.0f;
    float dispAcc = 0.0f;
    bool allFinite = true;

    for (int i = 0; i < V; ++i) {
        const size_t o = static_cast<size_t>(i) * 3;
        if (isPinned[i]) {
            const size_t o4 = static_cast<size_t>(i) * 4;
            const float tx = pinTargets_[o4 + 0];
            const float ty = pinTargets_[o4 + 1];
            const float tz = pinTargets_[o4 + 2];
            vel[o + 0] = (tx - prevPos[o + 0]) * invDtSub;
            vel[o + 1] = (ty - prevPos[o + 1]) * invDtSub;
            vel[o + 2] = (tz - prevPos[o + 2]) * invDtSub;
            pos[o + 0] = tx; pos[o + 1] = ty; pos[o + 2] = tz;
        } else {
            if (!std::isfinite(pos[o]) || !std::isfinite(pos[o + 1]) || !std::isfinite(pos[o + 2])) {
                allFinite = false;
                pos[o] = initPositions_[o];
                pos[o + 1] = initPositions_[o + 1];
                pos[o + 2] = initPositions_[o + 2];
                vel[o] = 0.0f; vel[o + 1] = 0.0f; vel[o + 2] = 0.0f;
            }
            const float spd = std::sqrt(vel[o] * vel[o] + vel[o + 1] * vel[o + 1] + vel[o + 2] * vel[o + 2]);
            if (spd > maxSpd) maxSpd = spd;
            const float dpx = pos[o] - initPositions_[o];
            const float dpy = pos[o + 1] - initPositions_[o + 1];
            const float dpz = pos[o + 2] - initPositions_[o + 2];
            dispAcc += std::sqrt(dpx * dpx + dpy * dpy + dpz * dpz);
        }
    }

    computeNormalsFromNeighbors();

    res.totalSheetTensionN = meanFrameTension;
    res.maxClothSpeed = maxSpd;
    res.meanDisplacementM = (V > 0) ? (dispAcc / static_cast<float>(V)) : 0.0f;
    res.allFinite = allFinite;
    return res;
}

} // namespace windsim
