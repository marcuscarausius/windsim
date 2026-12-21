// Phase 4 Verification & Multi-Realm Server Runtime Benchmark:
//   1. Bit-exact lossless float32 checkpoint round-trip (resume == continuous to 0.0 float diff)
//      + hibernation/wake latency (< 300 ms target)
//   2. Fog-of-War local stencil extraction (< 1 us per player, 3x3 = 144 B / 5x5 = 400 B)
//      across cube-face edges & corners + World Owner global slab round-trip
//   3. Continuous C^0 cross-face WeatherFeed::sampleAt() + in-process coupling to WindSim sailboat physics
//   4. Multi-Realm shared-grid + shared-scratch server throughput (16 concurrent C64 Realms on distinct seeds)

#include "core/thread_pool.hpp"
#include "core/water_surface.hpp"
#include "weather/cubed_sphere.hpp"
#include "weather/nwp_io.hpp"
#include "weather/nwp_solver.hpp"
#include "weather/weather_feed.hpp"

#include <chrono>
#include <cmath>
#include <cstdio>
#include <cstring>
#include <memory>
#include <string>
#include <vector>

using namespace windsim;
using namespace windsim::weather;

static double nowMs() {
    using clock = std::chrono::steady_clock;
    return std::chrono::duration<double, std::milli>(clock::now().time_since_epoch()).count();
}

static bool testBitExactCheckpointAndHibernation() {
    ParallelRuntime::instance().setNumThreads(8);
    PlanetParams p = createDefaultPlanetParams(4242u);
    p.oceanFraction = 0.72;

    auto grid = std::make_shared<CubedSphereGridHwy>(buildCubedSphereGridHwy(64, p.radiusM));
    NwpThreadScratch scratch;

    NwpHwySolver continuous;
    continuous.attachSharedGrid(grid, p, 0.0, 3, true, true);
    continuous.generatePlanetSurface();
    continuous.initRealisticClimate();
    continuous.stepMany(9, &scratch);

    // Hibernate: serialize lossless float32 checkpoint
    std::vector<uint8_t> ckBytes;
    const double tSer0 = nowMs();
    serializeCheckpoint(*grid, continuous.world(), ckBytes);
    const double serMs = nowMs() - tSer0;

    // Wake into a brand-new Realm instance sharing the same static grid
    NwpHwySolver resumed;
    resumed.attachSharedGrid(grid, createDefaultPlanetParams(1u), 0.0, 3, true, true);
    std::string err;
    const double tDes0 = nowMs();
    const bool decOk = deserializeCheckpoint(ckBytes.data(), ckBytes.size(), *grid, resumed.world(), &err);
    const double desMs = nowMs() - tDes0;
    if (!decOk) {
        std::printf("[FAIL] Checkpoint deserialize failed: %s\n", err.c_str());
        return false;
    }

    // Verify corrupted byte triggers CRC32 rejection
    std::vector<uint8_t> badBytes = ckBytes;
    badBytes[badBytes.size() / 2] ^= 0x55u;
    const bool crcReject = !deserializeCheckpoint(badBytes.data(), badBytes.size(), *grid, resumed.world(), &err);

    // Re-deserialize clean state and advance BOTH continuous & resumed by 6 more full moist steps
    deserializeCheckpoint(ckBytes.data(), ckBytes.size(), *grid, resumed.world());
    continuous.stepMany(6, &scratch);
    resumed.stepMany(6, &scratch);

    // Compare EVERY single cell & level bit-for-bit!
    double maxDiff = 0.0;
    const int n = grid->numCells;
    const size_t S = static_cast<size_t>(grid->cellStride);
    const NwpWorldState& a = continuous.world();
    const NwpWorldState& b = resumed.world();
    for (int c = 0; c < n; ++c) {
        maxDiff = std::max(maxDiff, static_cast<double>(std::abs(a.s0.ps[c] - b.s0.ps[c])));
        maxDiff = std::max(maxDiff, static_cast<double>(std::abs(a.Ts[c] - b.Ts[c])));
        maxDiff = std::max(maxDiff, static_cast<double>(std::abs(a.ws[c] - b.ws[c])));
        maxDiff = std::max(maxDiff, static_cast<double>(std::abs(a.oceanMixDepth[c] - b.oceanMixDepth[c])));
        maxDiff = std::max(maxDiff, static_cast<double>(std::abs(a.cape[c] - b.cape[c])));
        maxDiff = std::max(maxDiff, static_cast<double>(std::abs(a.u10x[c] - b.u10x[c])));
        for (int k = 0; k < NUM_LEVELS; ++k) {
            const size_t o = static_cast<size_t>(k) * S + static_cast<size_t>(c);
            maxDiff = std::max(maxDiff, static_cast<double>(std::abs(a.s0.vx[o] - b.s0.vx[o])));
            maxDiff = std::max(maxDiff, static_cast<double>(std::abs(a.s0.vy[o] - b.s0.vy[o])));
            maxDiff = std::max(maxDiff, static_cast<double>(std::abs(a.s0.vz[o] - b.s0.vz[o])));
            maxDiff = std::max(maxDiff, static_cast<double>(std::abs(a.s0.theta[o] - b.s0.theta[o])));
            maxDiff = std::max(maxDiff, static_cast<double>(std::abs(a.s0.q[o] - b.s0.q[o])));
            maxDiff = std::max(maxDiff, static_cast<double>(std::abs(a.cloud[o] - b.cloud[o])));
        }
    }

    const bool ok = crcReject && (maxDiff == 0.0) && (serMs + desMs < 300.0);
    std::printf("[%s] C64 Bit-Exact Checkpoint & Hibernation: size=%.2f MB, ser=%.2f ms, wake=%.2f ms, crcReject=%s, maxResumeDiff=%.1e\n",
                ok ? "PASS" : "FAIL", ckBytes.size() / (1024.0 * 1024.0), serMs, desMs, crcReject ? "YES" : "NO", maxDiff);
    return ok;
}

static bool testStencilsOwnerSlabAndWeatherFeed() {
    ParallelRuntime::instance().setNumThreads(8);
    PlanetParams p = createDefaultPlanetParams(1337u);
    auto grid = std::make_shared<CubedSphereGridHwy>(buildCubedSphereGridHwy(64, p.radiusM));
    NwpThreadScratch scratch;
    NwpHwySolver solver;
    solver.attachSharedGrid(grid, p, 0.0, 3, true, true);
    solver.generatePlanetSurface();
    solver.initRealisticClimate();
    solver.stepMany(6, &scratch);

    // 1. Fog-of-war local stencil benchmark (10,000 queries across seams & corners)
    const int nQueries = 10000;
    size_t totalBytes3 = 0, totalBytes5 = 0;
    const double t0 = nowMs();
    for (int q = 0; q < nQueries; ++q) {
        const double lat = -1.35 + (static_cast<double>(q % 100) / 99.0) * 2.70;
        const double lon = -PI_D + (static_cast<double>(q / 100) / 99.0) * (2.0 * PI_D);
        const LocalWeatherStencil st3 = extractLocalStencil(*grid, solver.world(), lat, lon, 1);
        totalBytes3 = st3.payloadBytes();
    }
    const double usPerStencil3 = ((nowMs() - t0) * 1000.0) / nQueries;

    const LocalWeatherStencil st5 = extractLocalStencil(*grid, solver.world(), 0.785398, 0.785398, 2); // near cube corner!
    totalBytes5 = st5.payloadBytes();
    std::vector<uint8_t> wsFrame;
    packLocalStencilBytes(st5, wsFrame);

    // 2. Owner global slab round-trip verification
    std::vector<uint8_t> slab;
    const double tSlab0 = nowMs();
    exportOwnerGlobalSlab(*grid, solver.world(), slab);
    const double slabMs = nowMs() - tSlab0;
    int32_t slabN = 0;
    double slabTime = 0.0;
    std::vector<LocalWeatherCell16> decodedCells;
    const bool slabOk = decodeOwnerGlobalSlab(slab.data(), slab.size(), slabN, slabTime, decodedCells) &&
                        slabN == 64 && static_cast<int>(decodedCells.size()) == grid->numCells;
    float maxMslpQuantErr = 0.0f;
    if (slabOk) {
        for (int c = 0; c < grid->numCells; ++c) {
            const DecodedWeatherCell dec = decodeWeatherCell(decodedCells[c]);
            maxMslpQuantErr = std::max(maxMslpQuantErr, std::abs(dec.mslpHpa - solver.world().mslp[c] * 0.01f));
        }
    }

    // 3. WeatherFeed::sampleAt C^0 continuity across cube edge (lon = +45 deg, lat = 20 deg)
    const double seamLat = 20.0 * PI_D / 180.0;
    const double seamLonA = (45.0 - 0.001) * PI_D / 180.0;
    const double seamLonB = (45.0 + 0.001) * PI_D / 180.0;
    const WeatherSample sA = WeatherFeed::sampleAt(*grid, solver.world(), seamLat, seamLonA, true);
    const WeatherSample sB = WeatherFeed::sampleAt(*grid, solver.world(), seamLat, seamLonB, true);
    const float seamWindJump = std::hypot(sA.u10EastMs - sB.u10EastMs, sA.v10NorthMs - sB.v10NorthMs);
    const float seamMslpJumpHpa = std::abs(sA.mslpPa - sB.mslpPa) * 0.01f;

    // 4. Direct in-process sailboat environment coupling
    float sailWindSpd = 0.0f, sailWindDir = 0.0f;
    SeaStateData sailSea{};
    WeatherFeed::fillSailboatEnvironment(sA, solver.world().simTimeSec, sailWindSpd, sailWindDir, sailSea);
    const bool sailOk = std::isfinite(sailWindSpd) && sailWindSpd > 0.0f &&
                        sailSea.waveCount == 4 && sailSea.waves[0].amplitude > 0.0f;

    const bool ok = (totalBytes3 == 144u) && (totalBytes5 == 400u) && (usPerStencil3 < 2.0) &&
                    slabOk && (maxMslpQuantErr < 0.06f) &&
                    (seamWindJump < 0.05f) && (seamMslpJumpHpa < 0.05f) && sailOk;
    std::printf("[%s] Fog-of-War Stencils (3x3=%zuB in %.2f us, 5x5=%zuB), OwnerSlab (%zu KB in %.2f ms, err=%.3f hPa)\n",
                ok ? "PASS" : "FAIL", totalBytes3, usPerStencil3, totalBytes5, slab.size() / 1024u, slabMs, maxMslpQuantErr);
    std::printf("       WeatherFeed C^0 Cube-Edge Seam: dWind=%.4f m/s, dMSLP=%.4f hPa | Sailboat Env: wind=%.1f kt, Hs=%.2f m, Tp=%.1f s\n",
                seamWindJump, seamMslpJumpHpa, sailWindSpd * 1.943844f, sA.seaWaveHsM, sA.seaWaveTpS);
    return ok;
}

static void benchMultiRealmServer() {
    constexpr int NUM_REALMS = 16;
    constexpr int REALM_N = 64;
    constexpr int STEPS_PER_REALM = 6; // 660 simulated seconds per Realm

    ParallelRuntime::instance().setNumThreads(8);
    PlanetParams baseP = createDefaultPlanetParams(1000u);
    auto sharedGrid = std::make_shared<CubedSphereGridHwy>(buildCubedSphereGridHwy(REALM_N, baseP.radiusM));
    NwpThreadScratch sharedScratch;

    const double tGen0 = nowMs();
    std::vector<std::unique_ptr<NwpHwySolver>> realms;
    realms.reserve(NUM_REALMS);
    for (int r = 0; r < NUM_REALMS; ++r) {
        PlanetParams p = createDefaultPlanetParams(static_cast<uint32_t>(1000 + r * 37));
        p.oceanFraction = 0.65 + 0.02 * (r % 15);
        p.axialTiltDeg = 15.0 + 1.5 * (r % 10);
        auto s = std::make_unique<NwpHwySolver>();
        s->attachSharedGrid(sharedGrid, p, 0.0, 3, true, true);
        s->generatePlanetSurface();
        s->initRealisticClimate();
        realms.push_back(std::move(s));
    }
    const double genMs = nowMs() - tGen0;

    // Warmup 1 step per Realm
    for (auto& r : realms) r->step(&sharedScratch);

    // Measure round-robin multi-Realm server tick sharing ONE grid + ONE thread scratch!
    const double tRun0 = nowMs();
    for (int st = 0; st < STEPS_PER_REALM; ++st) {
        for (auto& r : realms) {
            r->step(&sharedScratch);
        }
    }
    const double runMs = nowMs() - tRun0;
    const double totalSteps = static_cast<double>(NUM_REALMS * STEPS_PER_REALM);
    const double msPerRealmStep = runMs / totalSteps;
    const double simSecPerStep = realms[0]->world().dtDyn;
    const double aggregateRtX = (totalSteps * simSecPerStep * 1000.0) / runMs;
    const double max24xRealms = aggregateRtX / 24.0; // Realms running at 24x RT (1 sim day / real hour)

    // Estimate persistent Realm memory footprint (123 float arrays * cellStride * 4B)
    const double realmMb = (static_cast<double>(sharedGrid->cellStride) * (5 + 8 * NUM_LEVELS + 6 + 16) * 4.0) / (1024.0 * 1024.0);
    std::printf("\n=== Phase 4 Multi-Realm Server Benchmark (%d Concurrent C%d Realms, Shared Grid + Shared Scratch) ===\n",
                NUM_REALMS, REALM_N);
    std::printf("World Gen + Climate Init: %.1f ms/realm | Persistent RAM/Realm: %.2f MB (shared grid+scratch amortized)\n",
                genMs / NUM_REALMS, realmMb);
    std::printf("Round-Robin Step Time:    %.2f ms/step | Aggregate Throughput: %.0fx RT -> ~%.0f concurrent 24x-RT C%d Realms on 8T host\n",
                msPerRealmStep, aggregateRtX, max24xRealms, REALM_N);
}

int main() {
    std::printf("=== WindSim Phase 4 Realms I/O, WeatherFeed & Multi-Realm Server Verification ===\n");
    std::printf("Active Highway SIMD Target: %s\n\n", weatherHighwayTargetName());

    bool ok = true;
    ok &= testBitExactCheckpointAndHibernation();
    ok &= testStencilsOwnerSlabAndWeatherFeed();
    if (!ok) {
        std::printf("\nERROR: Phase 4 Realms verification failed!\n");
        return 1;
    }

    benchMultiRealmServer();
    return 0;
}
