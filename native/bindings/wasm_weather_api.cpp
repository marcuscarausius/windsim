// WindSim Global NWP Zero-Copy Linear-Memory C ABI for WebAssembly (SIMD128 + optional Pthreads)
// Exposes the complete 12-level Highway NWP atmospheric solver, procedural planet generator,
// selective 2D/3D WebGPU render packing, lossless checkpoints, fog-of-war stencils & WeatherFeed.

#include "core/thread_pool.hpp"
#include "weather/cubed_sphere.hpp"
#include "weather/nwp_dynamics.hpp"
#include "weather/nwp_io.hpp"
#include "weather/nwp_physics.hpp"
#include "weather/nwp_solver.hpp"
#include "weather/planet_config.hpp"
#include "weather/planet_generator.hpp"
#include "weather/weather_feed.hpp"

#include <algorithm>
#include <cmath>
#include <cstdint>
#include <cstdlib>
#include <cstring>
#include <memory>
#include <unordered_map>
#include <vector>

#if defined(__EMSCRIPTEN__)
#include <emscripten/emscripten.h>
#define WS_EXPORT extern "C" EMSCRIPTEN_KEEPALIVE
#elif defined(_WIN32)
#define WS_EXPORT extern "C" __declspec(dllexport)
#else
#define WS_EXPORT extern "C" __attribute__((visibility("default")))
#endif

namespace windsim {
namespace weather {

struct NwpInstance {
    NwpHwySolver solver;

    // Flat staging buffers in linear memory (zero per-frame JS allocations)
    // paramsBuf[0..23]:
    //   [0] seed, [1] radiusM, [2] dayLengthSec, [3] yearDays, [4] axialTiltDeg,
    //   [5] solarConstant, [6] oceanMixedLayerM, [7] autoScaleOceanDepth (0/1),
    //   [8] oceanFraction, [9] maxMountainM, [10] numPlates, [11] continentCount,
    //   [12] continentSpread, [13] coastRoughness, [14] islandDensity, [15] islandArcStrength,
    //   [16] islandScale, [17] diurnalCycle (0/1), [18] initialDayOfYear
    double paramsBuf[24] = {};

    // summaryBuf[0..23]: GlobalDiagnosticsSummary (20 fields)
    //   [0] simTimeSec, [1] dayOfYear, [2] hourOfDay, [3] declDeg, [4] totalMassKg,
    //   [5] minMslpHpa, [6] maxMslpHpa, [7] maxWind10Kt,
    //   [8] tropicsMinMslpHpa, [9] tropicsMaxMslpHpa, [10] tropicsMaxWind10Kt,
    //   [11] highLatMinMslpHpa, [12] highLatMaxMslpHpa, [13] highLatMaxWind10Kt,
    //   [14] meanTemp2mC, [15] maxCape, [16] itczLatDeg,
    //   [17] meanTradeU10Ms, [18] meanMidLatU10Ms, [19] hasNonFinite (0/1)
    double summaryBuf[24] = {};

    // geoBuf[0..31]: PlanetGeographySummary (7 scalars + 18 latLandBins)
    //   [0] actualOceanFraction, [1] maxVisualElevM, [2] continentCountActual,
    //   [3] islandCountActual, [4] landmassCount, [5] landSpreadScore,
    //   [6] northLandFraction, [7..24] latLandBins[0..17]
    double geoBuf[32] = {};

    // sampleBuf[0..23]: WeatherSample output from ws_nwp_sample_weather
    float sampleBuf[24] = {};

    // Packed AoS render staging buffers (allocated on grid build / on-demand for 3D)
    std::vector<float> surf2dAoS;    // numCells * 4
    std::vector<float> diag2dAoS;    // numCells * 16
    std::vector<float> state3dAoS;   // numCells * 12 * 8 (allocated lazily on packRender3D)
    std::vector<float> cellGeomAoS;  // numCells * 32 (allocated lazily on packCellGeom)

    // Binary I/O staging buffer (checkpoint, local stencil, or owner global slab)
    std::vector<uint8_t> ioBuf;

    PlanetParams readParams() const {
        PlanetParams p = createDefaultPlanetParams(static_cast<uint32_t>(std::max(1.0, paramsBuf[0])));
        p.radiusM             = paramsBuf[1] > 0.0 ? paramsBuf[1] : p.radiusM;
        p.dayLengthSec        = paramsBuf[2] > 0.0 ? paramsBuf[2] : p.dayLengthSec;
        p.yearDays            = paramsBuf[3] > 0.0 ? paramsBuf[3] : p.yearDays;
        p.axialTiltDeg        = paramsBuf[4];
        p.solarConstant       = paramsBuf[5] > 0.0 ? paramsBuf[5] : p.solarConstant;
        p.oceanMixedLayerM    = paramsBuf[6] > 0.0 ? paramsBuf[6] : p.oceanMixedLayerM;
        p.autoScaleOceanDepth = paramsBuf[7] != 0.0;
        p.oceanFraction       = paramsBuf[8];
        p.maxMountainM        = paramsBuf[9];
        p.numPlates           = static_cast<int32_t>(std::llround(paramsBuf[10]));
        p.continentCount      = static_cast<int32_t>(std::llround(paramsBuf[11]));
        p.continentSpread     = paramsBuf[12];
        p.coastRoughness      = paramsBuf[13];
        p.islandDensity       = paramsBuf[14];
        p.islandArcStrength   = paramsBuf[15];
        p.islandScale         = paramsBuf[16] > 0.0 ? paramsBuf[16] : 1.0;
        p.diurnalCycle        = paramsBuf[17] != 0.0;
        p.initialDayOfYear    = paramsBuf[18];
        return p;
    }

    void writeParams(const PlanetParams& p) {
        paramsBuf[0]  = static_cast<double>(p.seed);
        paramsBuf[1]  = p.radiusM;
        paramsBuf[2]  = p.dayLengthSec;
        paramsBuf[3]  = p.yearDays;
        paramsBuf[4]  = p.axialTiltDeg;
        paramsBuf[5]  = p.solarConstant;
        paramsBuf[6]  = p.oceanMixedLayerM;
        paramsBuf[7]  = p.autoScaleOceanDepth ? 1.0 : 0.0;
        paramsBuf[8]  = p.oceanFraction;
        paramsBuf[9]  = p.maxMountainM;
        paramsBuf[10] = static_cast<double>(p.numPlates);
        paramsBuf[11] = static_cast<double>(p.continentCount);
        paramsBuf[12] = p.continentSpread;
        paramsBuf[13] = p.coastRoughness;
        paramsBuf[14] = p.islandDensity;
        paramsBuf[15] = p.islandArcStrength;
        paramsBuf[16] = p.islandScale;
        paramsBuf[17] = p.diurnalCycle ? 1.0 : 0.0;
        paramsBuf[18] = p.initialDayOfYear;
    }

    void writeSummary(const GlobalDiagnosticsSummary& s) {
        summaryBuf[0]  = s.simTimeSec;
        summaryBuf[1]  = s.dayOfYear;
        summaryBuf[2]  = s.hourOfDay;
        summaryBuf[3]  = s.declDeg;
        summaryBuf[4]  = s.totalMassKg;
        summaryBuf[5]  = s.minMslpHpa;
        summaryBuf[6]  = s.maxMslpHpa;
        summaryBuf[7]  = s.maxWind10Kt;
        summaryBuf[8]  = s.tropicsMinMslpHpa;
        summaryBuf[9]  = s.tropicsMaxMslpHpa;
        summaryBuf[10] = s.tropicsMaxWind10Kt;
        summaryBuf[11] = s.highLatMinMslpHpa;
        summaryBuf[12] = s.highLatMaxMslpHpa;
        summaryBuf[13] = s.highLatMaxWind10Kt;
        summaryBuf[14] = s.meanTemp2mC;
        summaryBuf[15] = s.maxCape;
        summaryBuf[16] = s.itczLatDeg;
        summaryBuf[17] = s.meanTradeU10Ms;
        summaryBuf[18] = s.meanMidLatU10Ms;
        summaryBuf[19] = s.hasNonFinite ? 1.0 : 0.0;
    }

    void writeGeoSummary(const PlanetGeographySummary& g) {
        geoBuf[0] = g.actualOceanFraction;
        geoBuf[1] = g.maxVisualElevM;
        geoBuf[2] = static_cast<double>(g.continentCountActual);
        geoBuf[3] = static_cast<double>(g.islandCountActual);
        geoBuf[4] = static_cast<double>(g.landmassCount);
        geoBuf[5] = g.landSpreadScore;
        geoBuf[6] = g.northLandFraction;
        for (int i = 0; i < 18; ++i) {
            geoBuf[7 + i] = static_cast<double>(g.latLandBins[i]);
        }
    }
};

static int32_t gNextNwpId = 1;
static std::unordered_map<int32_t, std::unique_ptr<NwpInstance>> gNwpInstances;

static NwpInstance* getNwp(int32_t h) {
    auto it = gNwpInstances.find(h);
    return (it != gNwpInstances.end()) ? it->second.get() : nullptr;
}

} // namespace weather
} // namespace windsim

using namespace windsim;
using namespace windsim::weather;

// --- Runtime & Memory ---

WS_EXPORT void* ws_nwp_alloc(uint32_t bytes) {
    return std::malloc(bytes > 0 ? bytes : 1);
}

WS_EXPORT void ws_nwp_free(void* ptr) {
    std::free(ptr);
}

WS_EXPORT void ws_nwp_set_num_threads(int32_t n) {
    ParallelRuntime::instance().setNumThreads(n);
}

WS_EXPORT int32_t ws_nwp_get_num_threads() {
    return ParallelRuntime::instance().numThreads();
}

WS_EXPORT int32_t ws_nwp_get_ready_workers() {
    return ParallelRuntime::instance().readyWorkerCount();
}

WS_EXPORT const char* ws_nwp_get_target_name() {
    return weatherHighwayTargetName();
}

WS_EXPORT int32_t ws_nwp_is_multithreaded() {
#if defined(WINDSIM_SINGLE_THREAD)
    return 0;
#elif defined(__EMSCRIPTEN_PTHREADS__) || defined(_OPENMP)
    return 1;
#else
    return 0;
#endif
}

// --- Instance Lifecycle & Staging Buffers ---

WS_EXPORT int32_t ws_nwp_create() {
    const int32_t id = gNextNwpId++;
    auto inst = std::make_unique<NwpInstance>();
    inst->writeParams(createDefaultPlanetParams(1337u));
    gNwpInstances[id] = std::move(inst);
    return id;
}

WS_EXPORT void ws_nwp_destroy(int32_t h) {
    gNwpInstances.erase(h);
}

WS_EXPORT double* ws_nwp_get_params_buf(int32_t h) {
    NwpInstance* inst = getNwp(h);
    return inst ? inst->paramsBuf : nullptr;
}

WS_EXPORT double* ws_nwp_get_summary_buf(int32_t h) {
    NwpInstance* inst = getNwp(h);
    return inst ? inst->summaryBuf : nullptr;
}

WS_EXPORT double* ws_nwp_get_geo_buf(int32_t h) {
    NwpInstance* inst = getNwp(h);
    return inst ? inst->geoBuf : nullptr;
}

WS_EXPORT float* ws_nwp_get_sample_buf(int32_t h) {
    NwpInstance* inst = getNwp(h);
    return inst ? inst->sampleBuf : nullptr;
}

// --- Grid, Planet Generation & Initialization ---

WS_EXPORT int32_t ws_nwp_build_grid(
    int32_t h,
    int32_t N,
    double dtDynOverride,
    int32_t physicsInterval,
    int32_t enablePhysics,
    int32_t enableHyperdiff
) {
    NwpInstance* inst = getNwp(h);
    if (!inst || N < 8 || N > 128) return 0;

    const PlanetParams p = inst->readParams();
    inst->solver.init(N, p, dtDynOverride, physicsInterval, enablePhysics != 0, enableHyperdiff != 0);

    const size_t nCells = static_cast<size_t>(inst->solver.grid().numCells);
    inst->surf2dAoS.assign(nCells * 4u, 0.0f);
    inst->diag2dAoS.assign(nCells * 16u, 0.0f);
    // Keep 3D and cellGeom AoS lazily allocated so C96 fits easily in 256 MB MT heap
    inst->state3dAoS.clear();
    inst->state3dAoS.shrink_to_fit();
    inst->cellGeomAoS.clear();
    inst->cellGeomAoS.shrink_to_fit();
    return inst->solver.grid().numCells;
}

WS_EXPORT void ws_nwp_update_params(int32_t h) {
    NwpInstance* inst = getNwp(h);
    if (!inst) return;
    inst->solver.updateParams(inst->readParams());
}

WS_EXPORT void ws_nwp_generate_planet(int32_t h) {
    NwpInstance* inst = getNwp(h);
    if (!inst) return;
    inst->solver.updateParams(inst->readParams());
    const PlanetGeographySummary g = inst->solver.generatePlanetSurface();
    inst->writeGeoSummary(g);
}

WS_EXPORT void ws_nwp_import_surface(
    int32_t h,
    const float* elevM,
    const float* landFrac,
    const float* albedoBase,
    const float* roughnessZ0,
    const float* visualElevM
) {
    NwpInstance* inst = getNwp(h);
    if (!inst) return;
    const int n = inst->solver.grid().numCells;
    NwpWorldState& w = inst->solver.world();
    if (elevM)       std::memcpy(w.elevM.data(), elevM, static_cast<size_t>(n) * sizeof(float));
    if (landFrac)    std::memcpy(w.landFrac.data(), landFrac, static_cast<size_t>(n) * sizeof(float));
    if (albedoBase)  std::memcpy(w.albedoBase.data(), albedoBase, static_cast<size_t>(n) * sizeof(float));
    if (roughnessZ0) std::memcpy(w.roughnessZ0.data(), roughnessZ0, static_cast<size_t>(n) * sizeof(float));
    if (visualElevM) std::memcpy(w.visualElevM.data(), visualElevM, static_cast<size_t>(n) * sizeof(float));
}

WS_EXPORT void ws_nwp_init_realistic_climate(int32_t h) {
    NwpInstance* inst = getNwp(h);
    if (!inst) return;
    inst->solver.initRealisticClimate();
}

WS_EXPORT void ws_nwp_init_isothermal_rest(int32_t h, double tIso) {
    NwpInstance* inst = getNwp(h);
    if (!inst) return;
    initIsothermalRest(inst->solver.grid(), inst->solver.world(), inst->solver.scratch(), tIso);
}

WS_EXPORT void ws_nwp_init_williamson2(int32_t h, double u0) {
    NwpInstance* inst = getNwp(h);
    if (!inst) return;
    initWilliamsonSolidBody(inst->solver.grid(), inst->solver.world(), inst->solver.scratch(), u0);
}

WS_EXPORT void ws_nwp_import_state_aos(
    int32_t h,
    const float* state3dAoS,
    const float* surf2dAoS,
    const float* oceanMix,
    const float* diag2dAoS,
    double simTimeSec,
    int32_t stepCount
) {
    NwpInstance* inst = getNwp(h);
    if (!inst) return;
    inst->solver.importStateFromAoS(state3dAoS, surf2dAoS, oceanMix, diag2dAoS);
    inst->solver.world().simTimeSec = simTimeSec;
    inst->solver.world().stepCount = stepCount;
    inst->solver.world().prevPsTimeSec = simTimeSec;
}

// --- Stepping & Render Packing ---

WS_EXPORT int32_t ws_nwp_step_many(int32_t h, int32_t numSteps) {
    NwpInstance* inst = getNwp(h);
    if (!inst || numSteps <= 0) return 1;
    return inst->solver.stepMany(numSteps) ? 1 : 0;
}

WS_EXPORT void ws_nwp_pack_render_2d(int32_t h) {
    NwpInstance* inst = getNwp(h);
    if (!inst) return;
    const size_t n = static_cast<size_t>(inst->solver.grid().numCells);
    if (inst->surf2dAoS.size() != n * 4u) inst->surf2dAoS.resize(n * 4u);
    if (inst->diag2dAoS.size() != n * 16u) inst->diag2dAoS.resize(n * 16u);
    inst->solver.packRender2D(inst->surf2dAoS.data(), inst->diag2dAoS.data());
}

WS_EXPORT void ws_nwp_pack_render_3d(int32_t h) {
    NwpInstance* inst = getNwp(h);
    if (!inst) return;
    const size_t n3 = static_cast<size_t>(inst->solver.grid().numCells) * static_cast<size_t>(NUM_LEVELS) * 8u;
    if (inst->state3dAoS.size() != n3) inst->state3dAoS.resize(n3);
    inst->solver.packRender3D(inst->state3dAoS.data());
}

WS_EXPORT void ws_nwp_pack_cell_geom(int32_t h) {
    NwpInstance* inst = getNwp(h);
    if (!inst) return;
    const size_t nc = static_cast<size_t>(inst->solver.grid().numCells) * 32u;
    if (inst->cellGeomAoS.size() != nc) inst->cellGeomAoS.resize(nc);
    inst->solver.packCellGeomAoS(inst->cellGeomAoS.data());
}

WS_EXPORT float* ws_nwp_get_surf2d_ptr(int32_t h) {
    NwpInstance* inst = getNwp(h);
    return (inst && !inst->surf2dAoS.empty()) ? inst->surf2dAoS.data() : nullptr;
}

WS_EXPORT float* ws_nwp_get_diag2d_ptr(int32_t h) {
    NwpInstance* inst = getNwp(h);
    return (inst && !inst->diag2dAoS.empty()) ? inst->diag2dAoS.data() : nullptr;
}

WS_EXPORT float* ws_nwp_get_state3d_ptr(int32_t h) {
    NwpInstance* inst = getNwp(h);
    return (inst && !inst->state3dAoS.empty()) ? inst->state3dAoS.data() : nullptr;
}

WS_EXPORT float* ws_nwp_get_cell_geom_ptr(int32_t h) {
    NwpInstance* inst = getNwp(h);
    return (inst && !inst->cellGeomAoS.empty()) ? inst->cellGeomAoS.data() : nullptr;
}

WS_EXPORT float* ws_nwp_get_visual_elev_ptr(int32_t h) {
    NwpInstance* inst = getNwp(h);
    return inst ? inst->solver.world().visualElevM.data() : nullptr;
}

WS_EXPORT float* ws_nwp_get_elev_ptr(int32_t h) {
    NwpInstance* inst = getNwp(h);
    return inst ? inst->solver.world().elevM.data() : nullptr;
}

WS_EXPORT float* ws_nwp_get_land_frac_ptr(int32_t h) {
    NwpInstance* inst = getNwp(h);
    return inst ? inst->solver.world().landFrac.data() : nullptr;
}

WS_EXPORT float* ws_nwp_get_ocean_mix_ptr(int32_t h) {
    NwpInstance* inst = getNwp(h);
    return inst ? inst->solver.world().oceanMixDepth.data() : nullptr;
}

// --- Diagnostics & Scalar Getters ---

WS_EXPORT void ws_nwp_compute_summary(int32_t h) {
    NwpInstance* inst = getNwp(h);
    if (!inst) return;
    inst->writeSummary(inst->solver.computeSummary());
}

WS_EXPORT double ws_nwp_get_sim_time(int32_t h) {
    NwpInstance* inst = getNwp(h);
    return inst ? inst->solver.world().simTimeSec : 0.0;
}

WS_EXPORT int32_t ws_nwp_get_step_count(int32_t h) {
    NwpInstance* inst = getNwp(h);
    return inst ? inst->solver.world().stepCount : 0;
}

WS_EXPORT double ws_nwp_get_dt_dyn(int32_t h) {
    NwpInstance* inst = getNwp(h);
    return inst ? inst->solver.world().dtDyn : 0.0;
}

WS_EXPORT double ws_nwp_get_nu4(int32_t h) {
    NwpInstance* inst = getNwp(h);
    return inst ? inst->solver.world().nu4 : 0.0;
}

// --- Phase 4 Realms Checkpoints, Fog-of-War Stencils & Continuous WeatherFeed ---

WS_EXPORT uint32_t ws_nwp_serialize_checkpoint(int32_t h) {
    NwpInstance* inst = getNwp(h);
    if (!inst) return 0u;
    serializeCheckpoint(inst->solver.grid(), inst->solver.world(), inst->ioBuf);
    return static_cast<uint32_t>(inst->ioBuf.size());
}

WS_EXPORT int32_t ws_nwp_deserialize_checkpoint(int32_t h, const uint8_t* ptr, uint32_t len) {
    NwpInstance* inst = getNwp(h);
    if (!inst || !ptr || len == 0) return 0;
    const bool ok = deserializeCheckpoint(ptr, len, inst->solver.grid(), inst->solver.world());
    if (ok) {
        inst->writeParams(inst->solver.world().params);
    }
    return ok ? 1 : 0;
}

WS_EXPORT uint32_t ws_nwp_extract_local_stencil(int32_t h, double latRad, double lonRad, int32_t halfWidth) {
    NwpInstance* inst = getNwp(h);
    if (!inst) return 0u;
    const LocalWeatherStencil st = extractLocalStencil(inst->solver.grid(), inst->solver.world(), latRad, lonRad, halfWidth);
    packLocalStencilBytes(st, inst->ioBuf);
    return static_cast<uint32_t>(inst->ioBuf.size());
}

WS_EXPORT uint32_t ws_nwp_export_owner_slab(int32_t h) {
    NwpInstance* inst = getNwp(h);
    if (!inst) return 0u;
    exportOwnerGlobalSlab(inst->solver.grid(), inst->solver.world(), inst->ioBuf);
    return static_cast<uint32_t>(inst->ioBuf.size());
}

WS_EXPORT uint8_t* ws_nwp_get_io_buf_ptr(int32_t h) {
    NwpInstance* inst = getNwp(h);
    return (inst && !inst->ioBuf.empty()) ? inst->ioBuf.data() : nullptr;
}

WS_EXPORT void ws_nwp_sample_weather(int32_t h, double latRad, double lonRad, int32_t includeSquall) {
    NwpInstance* inst = getNwp(h);
    if (!inst) return;
    const WeatherSample s = WeatherFeed::sampleAt(inst->solver.grid(), inst->solver.world(), latRad, lonRad, includeSquall != 0);
    float* o = inst->sampleBuf;
    o[0]  = s.u10EastMs;
    o[1]  = s.v10NorthMs;
    o[2]  = s.windSpeed10Ms;
    o[3]  = s.windFromRad;
    o[4]  = s.gustBoostMs;
    o[5]  = s.mslpPa;
    o[6]  = s.pTendPaHr;
    o[7]  = s.t2mK;
    o[8]  = s.tSfcK;
    o[9]  = s.precipMmDay;
    o[10] = s.cloudFrac;
    o[11] = s.cape;
    o[12] = s.cin;
    o[13] = s.stormIdx;
    o[14] = s.omega700;
    o[15] = s.deepShearMs;
    o[16] = s.landFrac;
    o[17] = s.elevM;
    o[18] = s.seaWaveHsM;
    o[19] = s.seaWaveTpS;
    o[20] = s.seaWaveDirRad;
}
