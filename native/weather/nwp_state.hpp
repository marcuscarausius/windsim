#pragma once

#include "weather/cubed_sphere.hpp"
#include "weather/planet_config.hpp"

#include <algorithm>
#include <cmath>
#include <cstdint>
#include <vector>

namespace windsim {
namespace weather {

/**
 * 5 advected 3D fields + 2D surface pressure in Level-Major SoA layout.
 * Element (k, c) resides at [k * cellStride + c].
 */
struct AdvectedSlot {
    std::vector<float> vx, vy, vz, theta, q; // NUM_LEVELS * cellStride
    std::vector<float> ps;                   // cellStride

    void resize(int cellStride) {
        const size_t n3 = static_cast<size_t>(NUM_LEVELS) * static_cast<size_t>(cellStride);
        const size_t n2 = static_cast<size_t>(cellStride);
        vx.assign(n3, 0.0f);
        vy.assign(n3, 0.0f);
        vz.assign(n3, 0.0f);
        theta.assign(n3, 288.0f);
        q.assign(n3, 0.0f);
        ps.assign(n2, P_SEA_LEVEL_F);
    }
};

/**
 * Lightweight per-Realm persistent planetary state (~12.1 MB at C64).
 * Completely decoupled from ephemeral RK3/gradient scratch and static cubed-sphere topology,
 * enabling a multi-Realm server to hold 150+ active C64 worlds in 2 GB RAM.
 */
struct NwpWorldState {
    int N = 0;
    int numCells = 0;
    int cellStride = 0;

    PlanetParams params;
    double dtDyn = 110.0;
    int32_t physicsInterval = 3;
    bool enablePhysics = true;
    bool enableHyperdiff = true;
    double nu4 = 0.0;

    double simTimeSec = 0.0;
    int32_t stepCount = 0;
    double prevPsTimeSec = 0.0;

    // Static per-world geography (cellStride each)
    std::vector<float> elevM;
    std::vector<float> landFrac;
    std::vector<float> albedoBase;
    std::vector<float> roughnessZ0;
    std::vector<float> visualElevM;

    // Persistent prognostic slot 0
    AdvectedSlot s0;
    std::vector<float> phiPrime;      // NUM_LEVELS * cellStride
    std::vector<float> omega;         // NUM_LEVELS * cellStride
    std::vector<float> cloud;         // NUM_LEVELS * cellStride

    // Persistent 2D surface state (cellStride each)
    std::vector<float> Ts;
    std::vector<float> ws;
    std::vector<float> precipRate;
    std::vector<float> oceanMixDepth;
    std::vector<float> prevPs;

    // Persistent 2D diagnostics (16 SoA arrays of length cellStride)
    std::vector<float> u10x, u10y, u10z, mslp;
    std::vector<float> cape, cin, stormIdx, precipMmDay;
    std::vector<float> cloudFrac, deepShear, v500Mag, omega700;
    std::vector<float> t2m, insolation, gustBoost, pTendPaHr;

    void allocate(const CubedSphereGridHwy& grid, const PlanetParams& p,
                  double overrideDtDyn = 0.0, int physInt = 3,
                  bool enPhys = true, bool enHyper = true, double hyperTauSec = 36000.0) {
        N = grid.N;
        numCells = grid.numCells;
        cellStride = grid.cellStride;
        params = p;
        dtDyn = overrideDtDyn > 0.0 ? overrideDtDyn : recommendedDynamicsDt(grid.N, p.radiusM);
        physicsInterval = std::max(1, physInt);
        enablePhysics = enPhys;
        enableHyperdiff = enHyper;

        const double dx4 = std::pow(grid.meanDxM, 4.0);
        const double maxStableNu4 = (0.18 * std::pow(grid.minDxM, 4.0)) / (64.0 * dtDyn);
        nu4 = std::min(maxStableNu4, dx4 / (64.0 * hyperTauSec));

        simTimeSec = 0.0;
        stepCount = 0;
        prevPsTimeSec = 0.0;

        const size_t S = static_cast<size_t>(cellStride);
        const size_t N3 = static_cast<size_t>(NUM_LEVELS) * S;

        elevM.assign(S, 0.0f);
        landFrac.assign(S, 0.0f);
        albedoBase.assign(S, 0.07f);
        roughnessZ0.assign(S, 0.0005f);
        visualElevM.assign(S, -3000.0f);

        s0.resize(cellStride);
        phiPrime.assign(N3, 0.0f);
        omega.assign(N3, 0.0f);
        cloud.assign(N3, 0.0f);

        Ts.assign(S, T_REF_F);
        ws.assign(S, 150.0f);
        precipRate.assign(S, 0.0f);
        oceanMixDepth.assign(S, static_cast<float>(p.oceanMixedLayerM));
        prevPs.assign(S, P_SEA_LEVEL_F);

        u10x.assign(S, 0.0f); u10y.assign(S, 0.0f); u10z.assign(S, 0.0f); mslp.assign(S, P_SEA_LEVEL_F);
        cape.assign(S, 0.0f); cin.assign(S, 0.0f); stormIdx.assign(S, 0.0f); precipMmDay.assign(S, 0.0f);
        cloudFrac.assign(S, 0.0f); deepShear.assign(S, 0.0f); v500Mag.assign(S, 0.0f); omega700.assign(S, 0.0f);
        t2m.assign(S, T_REF_F); insolation.assign(S, 0.0f); gustBoost.assign(S, 0.0f); pTendPaHr.assign(S, 0.0f);
    }
};

/**
 * Ephemeral RK3, Hydrostatic Cache, Single-Level WLS Gradient & Flux-Divergence scratch arena.
 * Shared 1-per-worker-thread across all Realms on a server!
 *
 * Key L3-cache optimization: Because horizontal gradients & hyperdiffusion are strictly
 * decoupled across vertical levels k = 0..11, processing level-by-level needs only
 * ONE level (18 planes = 1.76 MB @ C64) of gradient scratch instead of 12 levels (21.2 MB),
 * keeping the entire active RK3 working set L3-resident and slashing DRAM traffic!
 */
struct NwpThreadScratch {
    int cellStride = 0;

    // RK3 staging slots (5 advected fields + ps each)
    AdvectedSlot rk1, rk2;

    // Hydrostatic cache (populated in Pass A1, consumed in A2/B)
    std::vector<float> phiPrimeStage; // NUM_LEVELS * cellStride (for stages 1 & 2)
    std::vector<float> lnPOverPref;   // NUM_LEVELS * cellStride = ln(pMid / P_REF)
    std::vector<float> dp;            // NUM_LEVELS * cellStride
    std::vector<float> tvPrime;       // NUM_LEVELS * cellStride

    // Single-level WLS Gradients & PGF (18 planes x cellStride — fits in L2/L3 cache!)
    std::vector<float> pgfX, pgfY, pgfZ;
    std::vector<float> gThX, gThY, gThZ;
    std::vector<float> gQX, gQY, gQZ;
    std::vector<float> gVxX, gVxY, gVxZ;
    std::vector<float> gVyX, gVyY, gVyZ;
    std::vector<float> gVzX, gVzY, gVzZ;

    // Full-column horizontal flux divergences (6 planes x NUM_LEVELS * cellStride)
    // Note: divVx/Y/Z store (fluxDivV - dpIn * pgf) so Phase 2 doesn't need multi-level pgf!
    std::vector<float> divM, divTh, divQ, divVx, divVy, divVz;

    // Ocean heat diffusion tendency scratch (cellStride)
    std::vector<float> oceanTempScratch;

    // Alias single-level hyperdiffusion planes onto single-level gradient buffers (0 extra RAM!)
    float* thPrimeData() { return gThX.data(); }
    float* lapVxData() { return gVxX.data(); }
    float* lapVyData() { return gVxY.data(); }
    float* lapVzData() { return gVxZ.data(); }
    float* lapThData() { return gVyX.data(); }
    float* lapQData() { return gVyY.data(); }

    void ensureCapacity(int stride) {
        if (cellStride >= stride) return;
        cellStride = stride;
        const size_t S = static_cast<size_t>(stride);
        const size_t N3 = static_cast<size_t>(NUM_LEVELS) * S;

        rk1.resize(stride);
        rk2.resize(stride);

        phiPrimeStage.assign(N3, 0.0f);
        lnPOverPref.assign(N3, 0.0f);
        dp.assign(N3, 1000.0f);
        tvPrime.assign(N3, 0.0f);

        // Only 1 level of gradient scratch (12x smaller!)
        pgfX.assign(S, 0.0f); pgfY.assign(S, 0.0f); pgfZ.assign(S, 0.0f);
        gThX.assign(S, 0.0f); gThY.assign(S, 0.0f); gThZ.assign(S, 0.0f);
        gQX.assign(S, 0.0f);  gQY.assign(S, 0.0f);  gQZ.assign(S, 0.0f);
        gVxX.assign(S, 0.0f); gVxY.assign(S, 0.0f); gVxZ.assign(S, 0.0f);
        gVyX.assign(S, 0.0f); gVyY.assign(S, 0.0f); gVyZ.assign(S, 0.0f);
        gVzX.assign(S, 0.0f); gVzY.assign(S, 0.0f); gVzZ.assign(S, 0.0f);

        divM.assign(N3, 0.0f); divTh.assign(N3, 0.0f); divQ.assign(N3, 0.0f);
        divVx.assign(N3, 0.0f); divVy.assign(N3, 0.0f); divVz.assign(N3, 0.0f);

        oceanTempScratch.assign(S, 0.0f);
    }
};

struct GlobalDiagnosticsSummary {
    double simTimeSec = 0.0;
    double dayOfYear = 0.0;
    double hourOfDay = 0.0;
    double declDeg = 0.0;
    double totalMassKg = 0.0;
    double minMslpHpa = 1013.25;
    double maxMslpHpa = 1013.25;
    double maxWind10Kt = 0.0;
    double tropicsMinMslpHpa = 1013.25;
    double tropicsMaxMslpHpa = 1013.25;
    double tropicsMaxWind10Kt = 0.0;
    double highLatMinMslpHpa = 1013.25;
    double highLatMaxMslpHpa = 1013.25;
    double highLatMaxWind10Kt = 0.0;
    double meanTemp2mC = 15.0;
    double maxCape = 0.0;
    double itczLatDeg = 0.0;
    double meanTradeU10Ms = 0.0;
    double meanMidLatU10Ms = 0.0;
    bool hasNonFinite = false;
};

} // namespace weather
} // namespace windsim
