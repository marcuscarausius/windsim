#include "weather/nwp_solver.hpp"

#include <algorithm>
#include <cmath>

namespace windsim {
namespace weather {

void NwpHwySolver::init(
    int N,
    const PlanetParams& params,
    double overrideDtDyn,
    int physicsInterval,
    bool enablePhysics,
    bool enableHyperdiff
) {
    auto g = std::make_shared<CubedSphereGridHwy>(buildCubedSphereGridHwy(N, params.radiusM));
    attachSharedGrid(std::move(g), params, overrideDtDyn, physicsInterval, enablePhysics, enableHyperdiff);
}

void NwpHwySolver::attachSharedGrid(
    std::shared_ptr<const CubedSphereGridHwy> sharedGrid,
    const PlanetParams& params,
    double overrideDtDyn,
    int physicsInterval,
    bool enablePhysics,
    bool enableHyperdiff
) {
    grid_ = std::move(sharedGrid);
    world_.allocate(*grid_, params, overrideDtDyn, physicsInterval, enablePhysics, enableHyperdiff);
}

PlanetGeographySummary NwpHwySolver::generatePlanetSurface() {
    return generatePlanetSurfaceHwy(*grid_, world_);
}

void NwpHwySolver::initRealisticClimate() {
    windsim::weather::initRealisticClimate(*grid_, world_, ownedScratch_);
}

void NwpHwySolver::updateParams(const PlanetParams& p) {
    world_.params = p;
}

void NwpHwySolver::step(NwpThreadScratch* externalScratch) {
    NwpThreadScratch& sc = externalScratch ? *externalScratch : ownedScratch_;
    stepDynamicsOne(*grid_, world_, sc);

    if (world_.enablePhysics && (world_.stepCount % world_.physicsInterval == 0)) {
        const float dtPhys = static_cast<float>(world_.dtDyn * world_.physicsInterval);
        computeOceanHeatDiffHwy(*grid_, world_, sc, dtPhys);
        stepColumnPhysicsHwy(*grid_, world_, sc, dtPhys);
    } else if (!world_.enablePhysics) {
        computeHydrostaticHwy(*grid_, world_.s0, world_.elevM.data(), world_.phiPrime.data(), sc);
        updateDiagnosticsHwy(*grid_, world_);
    }

    if (world_.simTimeSec - world_.prevPsTimeSec >= 3600.0) {
        const float dtHr = static_cast<float>((world_.simTimeSec - world_.prevPsTimeSec) / 3600.0);
        snapshotBarometerHwy(*grid_, world_, dtHr);
        world_.prevPsTimeSec = world_.simTimeSec;
    }
}

bool NwpHwySolver::stepMany(int numSteps, NwpThreadScratch* externalScratch) {
    const double prevHourBucket = std::floor(world_.simTimeSec / 3600.0);
    double lastCheckedBucket = prevHourBucket;
    for (int s = 0; s < numSteps; ++s) {
        step(externalScratch);
        const double curBucket = std::floor(world_.simTimeSec / 3600.0);
        if (curBucket > lastCheckedBucket) {
            lastCheckedBucket = curBucket;
            if (hasNonFiniteState()) return false;
        }
    }
    return !hasNonFiniteState();
}

bool NwpHwySolver::hasNonFiniteState() const {
    const int n = grid_->numCells;
    for (int c = 0; c < n; ++c) {
        if (!std::isfinite(world_.s0.ps[c]) ||
            !std::isfinite(world_.Ts[c]) ||
            !std::isfinite(world_.u10x[c]) ||
            !std::isfinite(world_.mslp[c])) {
            return true;
        }
    }
    return false;
}

GlobalDiagnosticsSummary NwpHwySolver::computeSummary() const {
    return computeGlobalSummary(*grid_, world_);
}

void NwpHwySolver::importStateFromAoS(
    const float* state3dAoS,
    const float* surf2dAoS,
    const float* oceanMix,
    const float* diag2dAoS
) {
    const int n = grid_->numCells;
    const size_t S = static_cast<size_t>(grid_->cellStride);

    for (int c = 0; c < n; ++c) {
        if (surf2dAoS) {
            world_.s0.ps[c] = surf2dAoS[c * 4 + 0];
            world_.Ts[c] = surf2dAoS[c * 4 + 1];
            world_.ws[c] = surf2dAoS[c * 4 + 2];
            world_.precipRate[c] = surf2dAoS[c * 4 + 3];
            world_.prevPs[c] = surf2dAoS[c * 4 + 0];
        }
        if (oceanMix) {
            world_.oceanMixDepth[c] = oceanMix[c];
        }
        if (state3dAoS) {
            for (int k = 0; k < NUM_LEVELS; ++k) {
                const size_t src = (static_cast<size_t>(c) * NUM_LEVELS + static_cast<size_t>(k)) * 8u;
                const size_t dst = static_cast<size_t>(k) * S + static_cast<size_t>(c);
                world_.s0.vx[dst] = state3dAoS[src + 0];
                world_.s0.vy[dst] = state3dAoS[src + 1];
                world_.s0.vz[dst] = state3dAoS[src + 2];
                world_.s0.theta[dst] = state3dAoS[src + 3];
                world_.s0.q[dst] = state3dAoS[src + 4];
                world_.phiPrime[dst] = state3dAoS[src + 5];
                world_.omega[dst] = state3dAoS[src + 6];
                world_.cloud[dst] = state3dAoS[src + 7];
            }
        }
        if (diag2dAoS) {
            const size_t d = static_cast<size_t>(c) * 16u;
            world_.u10x[c] = diag2dAoS[d + 0];
            world_.u10y[c] = diag2dAoS[d + 1];
            world_.u10z[c] = diag2dAoS[d + 2];
            world_.mslp[c] = diag2dAoS[d + 3];
            world_.cape[c] = diag2dAoS[d + 4];
            world_.cin[c] = diag2dAoS[d + 5];
            world_.stormIdx[c] = diag2dAoS[d + 6];
            world_.precipMmDay[c] = diag2dAoS[d + 7];
            world_.cloudFrac[c] = diag2dAoS[d + 8];
            world_.deepShear[c] = diag2dAoS[d + 9];
            world_.v500Mag[c] = diag2dAoS[d + 10];
            world_.omega700[c] = diag2dAoS[d + 11];
            world_.t2m[c] = diag2dAoS[d + 12];
            world_.insolation[c] = diag2dAoS[d + 13];
            world_.gustBoost[c] = diag2dAoS[d + 14];
            world_.pTendPaHr[c] = diag2dAoS[d + 15];
        }
    }
}

void NwpHwySolver::packRender2D(float* surf2dAoS, float* diag2dAoS) const {
    const int n = grid_->numCells;
    for (int c = 0; c < n; ++c) {
        if (surf2dAoS) {
            float* s = surf2dAoS + static_cast<size_t>(c) * 4u;
            s[0] = world_.s0.ps[c];
            s[1] = world_.Ts[c];
            s[2] = world_.ws[c];
            s[3] = world_.precipRate[c];
        }
        if (diag2dAoS) {
            float* d = diag2dAoS + static_cast<size_t>(c) * 16u;
            d[0] = world_.u10x[c];
            d[1] = world_.u10y[c];
            d[2] = world_.u10z[c];
            d[3] = world_.mslp[c];
            d[4] = world_.cape[c];
            d[5] = world_.cin[c];
            d[6] = world_.stormIdx[c];
            d[7] = world_.precipMmDay[c];
            d[8] = world_.cloudFrac[c];
            d[9] = world_.deepShear[c];
            d[10] = world_.v500Mag[c];
            d[11] = world_.omega700[c];
            d[12] = world_.t2m[c];
            d[13] = world_.insolation[c];
            d[14] = world_.gustBoost[c];
            d[15] = world_.pTendPaHr[c];
        }
    }
}

void NwpHwySolver::packRender3D(float* state3dAoS) const {
    const int n = grid_->numCells;
    const size_t S = static_cast<size_t>(grid_->cellStride);
    for (int c = 0; c < n; ++c) {
        for (int k = 0; k < NUM_LEVELS; ++k) {
            const size_t src = static_cast<size_t>(k) * S + static_cast<size_t>(c);
            float* dst = state3dAoS + (static_cast<size_t>(c) * NUM_LEVELS + static_cast<size_t>(k)) * 8u;
            dst[0] = world_.s0.vx[src];
            dst[1] = world_.s0.vy[src];
            dst[2] = world_.s0.vz[src];
            dst[3] = world_.s0.theta[src];
            dst[4] = world_.s0.q[src];
            dst[5] = world_.phiPrime[src];
            dst[6] = world_.omega[src];
            dst[7] = world_.cloud[src];
        }
    }
}

void NwpHwySolver::exportStateToAoS(float* state3dAoS, float* surf2dAoS, float* diag2dAoS) const {
    packRender2D(surf2dAoS, diag2dAoS);
    if (state3dAoS) packRender3D(state3dAoS);
}

void NwpHwySolver::packCellGeomAoS(float* cellGeomAoS) const {
    const int n = grid_->numCells;
    const size_t S = static_cast<size_t>(grid_->cellStride);
    for (int c = 0; c < n; ++c) {
        float* b = cellGeomAoS + static_cast<size_t>(c) * 32u;
        b[0] = grid_->rx[c]; b[1] = grid_->ry[c]; b[2] = grid_->rz[c]; b[3] = grid_->area[c];
        b[4] = grid_->eastX[c]; b[5] = grid_->eastY[c]; b[6] = grid_->eastZ[c]; b[7] = grid_->sinLat[c];
        b[8] = grid_->northX[c]; b[9] = grid_->northY[c]; b[10] = grid_->northZ[c]; b[11] = grid_->invArea[c];
        b[12] = world_.elevM[c]; b[13] = world_.landFrac[c]; b[14] = world_.albedoBase[c]; b[15] = world_.roughnessZ0[c];
        for (int dir = 0; dir < 4; ++dir) {
            const size_t e = static_cast<size_t>(dir) * S + static_cast<size_t>(c);
            b[16 + dir * 4 + 0] = grid_->wGradX[e];
            b[16 + dir * 4 + 1] = grid_->wGradY[e];
            b[16 + dir * 4 + 2] = grid_->wGradZ[e];
            b[16 + dir * 4 + 3] = grid_->wLap[e];
        }
    }
}

} // namespace weather
} // namespace windsim
