// Standalone native C++17 / Google Highway verification & benchmark suite for Phases 1 & 2.
#include "core/thread_pool.hpp"
#include "weather/cubed_sphere.hpp"
#include "weather/nwp_dynamics.hpp"
#include "weather/nwp_physics.hpp"
#include "weather/nwp_solver.hpp"
#include "weather/nwp_state.hpp"
#include "weather/planet_config.hpp"
#include "weather/planet_generator.hpp"

#include <chrono>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <fstream>
#include <string>
#include <vector>

using namespace windsim;
using namespace windsim::weather;

static double nowMs() {
    using clock = std::chrono::high_resolution_clock;
    return std::chrono::duration<double, std::milli>(clock::now().time_since_epoch()).count();
}

static bool testGridGeometry() {
    const double R = 6371000.0;
    const CubedSphereGridHwy g = buildCubedSphereGridHwy(16, R);

    double totalArea = 0.0;
    for (int c = 0; c < g.numCells; ++c) totalArea += static_cast<double>(g.area[c]);
    const double exactArea = 4.0 * PI_D * R * R;
    const double areaErr = std::abs(totalArea - exactArea) / exactArea;

    const size_t S = static_cast<size_t>(g.cellStride);
    for (int c = 0; c < g.numCells; ++c) {
        for (int d = 0; d < 4; ++d) {
            const int nb = g.neighborIdx[c * 4 + d];
            const int rdir = g.neighborRevDir[c * 4 + d];
            if (g.neighborIdx[nb * 4 + rdir] != c) return false;
            const size_t e1 = static_cast<size_t>(d) * S + static_cast<size_t>(c);
            const size_t e2 = static_cast<size_t>(rdir) * S + static_cast<size_t>(nb);
            if (g.nx[e1] != -g.nx[e2] || g.ny[e1] != -g.ny[e2] || g.nz[e1] != -g.nz[e2] ||
                g.edgeLen[e1] != g.edgeLen[e2]) return false;
        }
    }

    double maxGradErr = 0.0;
    for (int c = 0; c < g.numCells; ++c) {
        const double rx = g.rx[c], ry = g.ry[c], rz = g.rz[c];
        double gx = 0, gy = 0, gz = 0;
        for (int d = 0; d < 4; ++d) {
            const int nb = g.neighborIdx[c * 4 + d];
            const double diff = R * (static_cast<double>(g.rz[nb]) - rz);
            const size_t e = static_cast<size_t>(d) * S + static_cast<size_t>(c);
            gx += g.wGradX[e] * diff;
            gy += g.wGradY[e] * diff;
            gz += g.wGradZ[e] * diff;
        }
        const double err = std::sqrt(
            (gx + rz * rx) * (gx + rz * rx) +
            (gy + rz * ry) * (gy + rz * ry) +
            (gz - (1.0 - rz * rz)) * (gz - (1.0 - rz * rz)));
        if (err > maxGradErr) maxGradErr = err;
    }

    const bool ok = (areaErr < 1e-6) && (maxGradErr < 0.015);
    std::printf("[%s] Grid C16 Geometry: areaErr=%.2e, maxWlsGradErr=%.5f\n",
                ok ? "PASS" : "FAIL", areaErr, maxGradErr);
    return ok;
}

static bool testLakeAtRest() {
    PlanetParams p = createDefaultPlanetParams(42);
    CubedSphereGridHwy g = buildCubedSphereGridHwy(16, p.radiusM);
    NwpWorldState w;
    w.allocate(g, p, 0.0, 3, false, true);
    for (int c = 0; c < g.numCells; ++c) {
        const double dLat = static_cast<double>(g.latRad[c]) - PI_D / 6.0;
        const double dLon = static_cast<double>(g.lonRad[c]) - PI_D / 4.0;
        const double elevM = 3500.0 * std::exp(-(dLat * dLat + dLon * dLon) / (0.28 * 0.28));
        w.elevM[c] = static_cast<float>(elevM);
        w.landFrac[c] = elevM > 50.0 ? 1.0f : 0.0f;
    }
    NwpThreadScratch sc;
    initIsothermalRest(g, w, sc, 288.0);
    const double mass0 = computeGlobalSummary(g, w).totalMassKg;

    for (int s = 0; s < 20; ++s) stepDynamicsOne(g, w, sc);
    computeHydrostaticHwy(g, w.s0, w.elevM.data(), w.phiPrime.data(), sc);
    updateDiagnosticsHwy(g, w);
    const GlobalDiagnosticsSummary sum = computeGlobalSummary(g, w);
    const double massDrift = std::abs(sum.totalMassKg - mass0) / mass0;

    const bool ok = !sum.hasNonFinite && sum.maxWind10Kt < 0.01 && massDrift < 1e-6;
    std::printf("[%s] Lake-at-Rest (3500m mtn, 20 st): maxWind=%.6f kt, massDrift=%.2e\n",
                ok ? "PASS" : "FAIL", sum.maxWind10Kt, massDrift);
    return ok;
}

static bool testWilliamson2() {
    PlanetParams p = createDefaultPlanetParams(1);
    CubedSphereGridHwy g = buildCubedSphereGridHwy(16, p.radiusM);
    NwpWorldState w;
    w.allocate(g, p, 0.0, 3, false, false);
    NwpThreadScratch sc;
    initWilliamsonSolidBody(g, w, sc, 30.0);
    const double mass0 = computeGlobalSummary(g, w).totalMassKg;

    const int stepsPerDay = static_cast<int>(std::round(86400.0 / w.dtDyn));
    for (int s = 0; s < stepsPerDay; ++s) stepDynamicsOne(g, w, sc);
    computeHydrostaticHwy(g, w.s0, w.elevM.data(), w.phiPrime.data(), sc);
    updateDiagnosticsHwy(g, w);
    const GlobalDiagnosticsSummary sum = computeGlobalSummary(g, w);
    const double massDrift = std::abs(sum.totalMassKg - mass0) / mass0;

    const size_t S = static_cast<size_t>(g.cellStride);
    double eqU = 0.0; int eqN = 0;
    for (int c = 0; c < g.numCells; ++c) {
        if (std::abs(g.sinLat[c]) < 0.2f) {
            const size_t off = static_cast<size_t>(5) * S + static_cast<size_t>(c);
            eqU += w.s0.vx[off] * g.eastX[c] + w.s0.vy[off] * g.eastY[c] + w.s0.vz[off] * g.eastZ[c];
            eqN++;
        }
    }
    const double meanEqU = eqU / std::max(1, eqN);
    const bool ok = !sum.hasNonFinite && massDrift < 1e-6 && meanEqU > 29.0 && meanEqU < 30.5;
    std::printf("[%s] Williamson TC2 (1 day, %d st): eqU=%.3f m/s, massDrift=%.2e\n",
                ok ? "PASS" : "FAIL", stepsPerDay, meanEqU, massDrift);
    return ok;
}

static bool testJablonowskiWilliamson() {
    PlanetParams p = createDefaultPlanetParams(7);
    CubedSphereGridHwy g = buildCubedSphereGridHwy(24, p.radiusM);
    NwpWorldState w;
    w.allocate(g, p, 0.0, 3, false, true);
    NwpThreadScratch sc;
    initBaroclinicWaveTest(g, w, sc, 1.0);
    const double mass0 = computeGlobalSummary(g, w).totalMassKg;

    const int steps9d = static_cast<int>(std::round((9.0 * 86400.0) / w.dtDyn));
    const double t0 = nowMs();
    for (int s = 0; s < steps9d; ++s) stepDynamicsOne(g, w, sc);
    const double elapsed = nowMs() - t0;
    computeHydrostaticHwy(g, w.s0, w.elevM.data(), w.phiPrime.data(), sc);
    updateDiagnosticsHwy(g, w);
    const GlobalDiagnosticsSummary sum = computeGlobalSummary(g, w);
    const double massDrift = std::abs(sum.totalMassKg - mass0) / mass0;

    const bool ok = !sum.hasNonFinite && massDrift < 1e-6 && sum.minMslpHpa < 995.0 && sum.maxWind10Kt > 20.0;
    std::printf("[%s] Jablonowski-Williamson C24 (9d, %.0f ms): minMSLP=%.1f hPa, maxW=%.1f kt, massDrift=%.2e\n",
                ok ? "PASS" : "FAIL", elapsed, sum.minMslpHpa, sum.maxWind10Kt, massDrift);
    return ok;
}

// Phase 2 Parity Test: loads native/weather/data/weather_c16.bin exported by JS NwpCpuSolver
static bool testJsMoistParity(const std::string& binPath) {
    std::ifstream in(binPath, std::ios::binary);
    if (!in) {
        std::printf("[SKIP] JS Moist Parity fixture not found at %s\n", binPath.c_str());
        return true;
    }
    char hdr[128];
    in.read(hdr, 128);
    if (!in || std::memcmp(hdr, "WSWX", 4) != 0) {
        std::printf("[FAIL] Invalid WSWX header in %s\n", binPath.c_str());
        return false;
    }
    auto rdI32 = [&](int o) { int32_t v; std::memcpy(&v, hdr + o, 4); return v; };
    auto rdF32 = [&](int o) { float v; std::memcpy(&v, hdr + o, 4); return v; };
    auto rdF64 = [&](int o) { double v; std::memcpy(&v, hdr + o, 8); return v; };

    const int N = rdI32(8);
    const int numCells = rdI32(12);
    const int physInt = rdI32(20);
    const int refSteps = rdI32(24);
    PlanetParams p = createDefaultPlanetParams(static_cast<uint32_t>(rdI32(28)));
    const float dtDyn = rdF32(32);
    p.radiusM = rdF32(36);
    p.dayLengthSec = rdF32(40);
    p.yearDays = rdF32(44);
    p.axialTiltDeg = rdF32(48);
    p.solarConstant = rdF32(52);
    p.oceanMixedLayerM = rdF32(56);
    p.autoScaleOceanDepth = false;
    p.oceanFraction = rdF32(60);
    p.maxMountainM = rdF32(64);
    p.numPlates = rdI32(68);
    p.continentCount = rdI32(72);
    p.continentSpread = rdF32(76);
    p.coastRoughness = rdF32(80);
    p.islandDensity = rdF32(84);
    p.islandArcStrength = rdF32(88);
    p.islandScale = rdF32(92);
    p.diurnalCycle = rdI32(96) != 0;
    p.initialDayOfYear = rdF32(100);
    const double initSimTimeSec = rdF64(104);
    const int initStepCount = rdI32(112);

    std::vector<float> staticSurf(static_cast<size_t>(numCells) * 5u);
    std::vector<float> initState(static_cast<size_t>(numCells) * NUM_LEVELS * 8u);
    std::vector<float> initSurf(static_cast<size_t>(numCells) * 4u);
    std::vector<float> initOcnMix(static_cast<size_t>(numCells));
    std::vector<float> initDiag(static_cast<size_t>(numCells) * 16u);
    std::vector<float> refState(static_cast<size_t>(numCells) * NUM_LEVELS * 8u);
    std::vector<float> refSurf(static_cast<size_t>(numCells) * 4u);
    std::vector<float> refOcnMix(static_cast<size_t>(numCells));
    std::vector<float> refDiag(static_cast<size_t>(numCells) * 16u);

    auto readVec = [&](std::vector<float>& v) {
        in.read(reinterpret_cast<char*>(v.data()), static_cast<std::streamsize>(v.size() * sizeof(float)));
    };
    readVec(staticSurf);
    readVec(initState); readVec(initSurf); readVec(initOcnMix); readVec(initDiag);
    readVec(refState);  readVec(refSurf);  readVec(refOcnMix);  readVec(refDiag);

    // 1. Verify C++ planetGenerator reproduces JS planetGenerator surface!
    NwpHwySolver solver;
    solver.init(N, p, dtDyn, physInt, true, true);
    solver.generatePlanetSurface();
    float maxElevDiff = 0.0f, maxVisDiff = 0.0f;
    int landMismatch = 0;
    for (int c = 0; c < numCells; ++c) {
        maxElevDiff = std::max(maxElevDiff, std::abs(solver.world().elevM[c] - staticSurf[c * 5 + 0]));
        if (std::abs(solver.world().landFrac[c] - staticSurf[c * 5 + 1]) > 0.1f) landMismatch++;
        maxVisDiff = std::max(maxVisDiff, std::abs(solver.world().visualElevM[c] - staticSurf[c * 5 + 4]));
    }
    const bool genOk = (landMismatch == 0) && (maxElevDiff < 0.05f) && (maxVisDiff < 0.05f);
    std::printf("[%s] PlanetGenerator C%d Parity vs JS: landMismatch=%d, maxElevDiff=%.4fm, maxVisDiff=%.4fm\n",
                genOk ? "PASS" : "FAIL", N, landMismatch, maxElevDiff, maxVisDiff);

    // Load exact static surface from fixture & initial 24h-spun-up state
    for (int c = 0; c < numCells; ++c) {
        solver.world().elevM[c] = staticSurf[c * 5 + 0];
        solver.world().landFrac[c] = staticSurf[c * 5 + 1];
        solver.world().albedoBase[c] = staticSurf[c * 5 + 2];
        solver.world().roughnessZ0[c] = staticSurf[c * 5 + 3];
        solver.world().visualElevM[c] = staticSurf[c * 5 + 4];
    }
    solver.importStateFromAoS(initState.data(), initSurf.data(), initOcnMix.data(), initDiag.data());
    solver.world().simTimeSec = initSimTimeSec;
    solver.world().stepCount = initStepCount;
    solver.world().prevPsTimeSec = initSimTimeSec;

    // 2. Step refSteps full moist RK3 + Hyperdiff + Column Physics steps and compare vs JS!
    solver.stepMany(refSteps);

    std::vector<float> outState(refState.size()), outSurf(refSurf.size()), outDiag(refDiag.size());
    solver.exportStateToAoS(outState.data(), outSurf.data(), outDiag.data());

    double maxPsRel = 0.0, maxThRel = 0.0, maxVErr = 0.0, maxVRef = 1.0, maxCapeDiff = 0.0;
    double rmsVErrSq = 0.0, rmsCapeSq = 0.0;
    int worstVC = -1, worstVK = -1, worstCapeC = -1, worstThC = -1, worstThK = -1;
    float minQ = 1e9f;
    for (int c = 0; c < numCells; ++c) {
        const double psR = refSurf[c * 4 + 0];
        const double psC = outSurf[c * 4 + 0];
        maxPsRel = std::max(maxPsRel, std::abs(psC - psR) / std::max(1.0, psR));
        const double cd = std::abs(static_cast<double>(outDiag[c * 16 + 4]) - refDiag[c * 16 + 4]);
        rmsCapeSq += cd * cd;
        if (cd > maxCapeDiff) { maxCapeDiff = cd; worstCapeC = c; }

        for (int k = 0; k < NUM_LEVELS; ++k) {
            const size_t i = (static_cast<size_t>(c) * NUM_LEVELS + static_cast<size_t>(k)) * 8u;
            const double dv = std::sqrt(
                (outState[i + 0] - refState[i + 0]) * (outState[i + 0] - refState[i + 0]) +
                (outState[i + 1] - refState[i + 1]) * (outState[i + 1] - refState[i + 1]) +
                (outState[i + 2] - refState[i + 2]) * (outState[i + 2] - refState[i + 2]));
            rmsVErrSq += dv * dv;
            const double vm = std::sqrt(
                refState[i + 0] * refState[i + 0] +
                refState[i + 1] * refState[i + 1] +
                refState[i + 2] * refState[i + 2]);
            if (dv > maxVErr) { maxVErr = dv; worstVC = c; worstVK = k; }
            if (vm > maxVRef) maxVRef = vm;
            const double thR = std::abs(static_cast<double>(outState[i + 3]) - refState[i + 3]) / std::max(1.0, static_cast<double>(refState[i + 3]));
            if (thR > maxThRel) { maxThRel = thR; worstThC = c; worstThK = k; }
            if (outState[i + 4] < minQ) minQ = outState[i + 4];
        }
    }
    const double vRelPct = (maxVErr / maxVRef) * 100.0;
    const double psRelPct = maxPsRel * 100.0;
    const double thRelPct = maxThRel * 100.0;
    const double rmsV = std::sqrt(rmsVErrSq / (numCells * NUM_LEVELS));
    const double rmsVRelPct = (rmsV / maxVRef) * 100.0;
    const double rmsCape = std::sqrt(rmsCapeSq / numCells);

    // 24h-spun-up turbulent C16x12 float32-vs-float64 parity (tight max + RMS bounds)
    const bool parityOk = (psRelPct < 1e-3) && (thRelPct < 2e-3) &&
                          (rmsVRelPct < 5e-3) && (vRelPct < 2e-2) &&
                          (rmsCape < 0.25) && (maxCapeDiff < 1.0) && (minQ >= 0.0f);
    std::printf("[%s] Moist C%dx12 (%d-st Parity vs JS): ps=%.2e%%, th=%.2e%%, vMax=%.2e%% (vRms=%.2e%%), CAPEmax=%.3f (rms=%.3f) J/kg, minQ=%.1e\n",
                parityOk ? "PASS" : "FAIL", N, refSteps, psRelPct, thRelPct, vRelPct, rmsVRelPct, maxCapeDiff, rmsCape, minQ);
    if (!parityOk) {
        std::printf("   [DIAG] rmsV=%.3e m/s, rmsCAPE=%.3f J/kg | worstV=(c=%d,k=%d,lf=%.1f) worstTh=(c=%d,k=%d,lf=%.1f) worstCAPE=(c=%d,ref=%.1f,out=%.1f)\n",
                    rmsV, rmsCape,
                    worstVC, worstVK, worstVC >= 0 ? solver.world().landFrac[worstVC] : -1.0f,
                    worstThC, worstThK, worstThC >= 0 ? solver.world().landFrac[worstThC] : -1.0f,
                    worstCapeC, worstCapeC >= 0 ? refDiag[worstCapeC * 16 + 4] : 0.0f, worstCapeC >= 0 ? outDiag[worstCapeC * 16 + 4] : 0.0f);
    }
    return genOk && parityOk;
}

static bool testClimate30Days() {
    ParallelRuntime::instance().setNumThreads(8);
    PlanetParams p = createDefaultPlanetParams(1337);
    NwpHwySolver solver;
    solver.init(64, p, 0.0, 3, true, true);
    solver.generatePlanetSurface();
    solver.initRealisticClimate();

    const double mass0 = solver.computeSummary().totalMassKg;
    const int stepsPerDay = static_cast<int>(std::round(86400.0 / solver.world().dtDyn));
    const int totalSteps = stepsPerDay * 30; // 30 full simulated days!
    const double t0 = nowMs();
    const bool finiteOk = solver.stepMany(totalSteps);
    const double elapsedSec = (nowMs() - t0) / 1000.0;

    const GlobalDiagnosticsSummary sum = solver.computeSummary();
    const double massDrift = std::abs(sum.totalMassKg - mass0) / mass0;
    const bool ok = finiteOk && !sum.hasNonFinite && massDrift < 2e-5 &&
                    sum.meanTemp2mC >= 14.5 && sum.meanTemp2mC <= 16.5 &&
                    sum.meanTradeU10Ms < -1.0 && sum.meanMidLatU10Ms > 0.3 &&
                    sum.maxCape > 1000.0;
    std::printf("[%s] 30-Day C64x12 Climate (%d st in %.1fs = %.0fx RT): T2m=%.2fC, tropMSLP=%.0f hPa, hiMSLP=%.0f hPa, maxW=%.1f kt, trades=%.1f m/s, west=+%.1f m/s, ITCZ=%.1f deg, CAPE=%.0f, drift=%.2e\n",
                ok ? "PASS" : "FAIL", totalSteps, elapsedSec, (30.0 * 86400.0) / elapsedSec,
                sum.meanTemp2mC, sum.tropicsMinMslpHpa, sum.highLatMinMslpHpa, sum.maxWind10Kt,
                sum.meanTradeU10Ms, sum.meanMidLatU10Ms, sum.itczLatDeg, sum.maxCape, massDrift);
    return ok;
}

static void benchFullMoist(int N, int threads, int numSteps) {
    ParallelRuntime::instance().setNumThreads(threads);
    PlanetParams p = createDefaultPlanetParams(1337);
    NwpHwySolver solver;
    solver.init(N, p, 0.0, 3, true, true);
    solver.generatePlanetSurface();
    solver.initRealisticClimate();

    // Warmup 3 steps
    solver.stepMany(3);

    const CubedSphereGridHwy& g = solver.grid();
    NwpWorldState& w = solver.world();
    NwpThreadScratch& sc = solver.scratch();
    const float dt = static_cast<float>(w.dtDyn);
    const float omegaRot = static_cast<float>((2.0 * PI_D) / w.params.dayLengthSec);

    double hydroMs = 0, gradMs = 0, fluxMs = 0, vertMs = 0, hyperMs = 0, physMs = 0;
    auto timedStage = [&](const AdvectedSlot& inS, AdvectedSlot& outS, float* phiP, float* omOut, int st) {
        double t = nowMs(); computeHydrostaticHwy(g, inS, w.elevM.data(), phiP, sc); hydroMs += nowMs() - t;
        for (int k = 0; k < NUM_LEVELS; ++k) {
            t = nowMs(); computeGradientsLevelHwy(g, inS, phiP, sc, k); gradMs += nowMs() - t;
            t = nowMs(); computeFluxHorizLevelHwy(g, inS, phiP, sc, k, dt); fluxMs += nowMs() - t;
        }
        t = nowMs(); computeVerticalAndStageHwy(g, w.s0, inS, outS, omOut, sc, st, dt, omegaRot); vertMs += nowMs() - t;
    };

    for (int s = 0; s < numSteps; ++s) {
        timedStage(w.s0, sc.rk1, w.phiPrime.data(), nullptr, 0);
        timedStage(sc.rk1, sc.rk2, sc.phiPrimeStage.data(), nullptr, 1);
        timedStage(sc.rk2, w.s0, sc.phiPrimeStage.data(), w.omega.data(), 2);
        double t = nowMs(); applyHyperdiffusionHwy(g, w.s0, sc, dt, static_cast<float>(w.nu4)); hyperMs += nowMs() - t;
        w.stepCount++; w.simTimeSec += w.dtDyn;
        if (w.stepCount % w.physicsInterval == 0) {
            const float dtPhys = static_cast<float>(w.dtDyn * w.physicsInterval);
            t = nowMs();
            computeOceanHeatDiffHwy(g, w, sc, dtPhys);
            stepColumnPhysicsHwy(g, w, sc, dtPhys);
            physMs += nowMs() - t;
        }
    }

    hydroMs /= numSteps; gradMs /= numSteps; fluxMs /= numSteps;
    vertMs /= numSteps; hyperMs /= numSteps; physMs /= numSteps;
    const double totMs = hydroMs + gradMs + fluxMs + vertMs + hyperMs + physMs;
    const double rtX = (w.dtDyn * 1000.0) / std::max(0.001, totMs);

    std::printf("C%-2d (%5d) %dT | dt=%3.0fs | Hydro=%4.2f Grad=%5.2f FluxH=%5.2f Vert=%4.2f Hyper=%4.2f Phys=%4.2f | Tot=%6.2f ms/st | %6.0fx RT\n",
                N, g.numCells, threads, w.dtDyn, hydroMs, gradMs, fluxMs, vertMs, hyperMs, physMs, totMs, rtX);
}

int main(int argc, char** argv) {
    bool runClimate30 = false;
    std::string fixturePath = "native/weather/data/weather_c16.bin";
    for (int i = 1; i < argc; ++i) {
        if (std::string(argv[i]) == "--climate30") runClimate30 = true;
        else fixturePath = argv[i];
    }

    std::printf("=== WindSim Native C++17 + Google Highway NWP Verification (Phases 1 & 2) ===\n");
    std::printf("Active Highway SIMD Target: %s\n\n", weatherHighwayTargetName());

    ParallelRuntime::instance().setNumThreads(8);
    bool allOk = true;
    allOk &= testGridGeometry();
    allOk &= testLakeAtRest();
    allOk &= testWilliamson2();
    allOk &= testJablonowskiWilliamson();
    allOk &= testJsMoistParity(fixturePath);
    if (runClimate30) {
        allOk &= testClimate30Days();
    }

    if (!allOk) {
        std::printf("\nERROR: One or more NWP verification checks failed!\n");
        return 1;
    }

    std::printf("\n=== Full Moist NWP Native Benchmark (RK3 + Nabla^4 + ColPhys/3, 1T vs 8T) ===\n");
    for (int t : {1, 8}) {
        benchFullMoist(48, t, 9);
        benchFullMoist(64, t, 9);
        benchFullMoist(96, t, 6);
        std::printf("\n");
    }
    return 0;
}
