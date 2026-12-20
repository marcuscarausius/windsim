// WindSim Zero-Copy Linear-Memory C ABI for WebAssembly (SIMD128 + optional Pthreads) & Native C++
// Exposes all 5 coupled sailboat physics solvers with persistent flat buffers (zero per-frame JS allocations).

#include "core/math.hpp"
#include "core/mesh.hpp"
#include "core/rigid_body.hpp"
#include "core/thread_pool.hpp"
#include "core/water_surface.hpp"
#include "solvers/aero_vlm.hpp"
#include "solvers/hydrostatics.hpp"
#include "solvers/kelvin_wake.hpp"
#include "solvers/panel_hydro.hpp"
#include "solvers/sail_cloth.hpp"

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

struct VesselSim {
    HullMeshData hull;

    // Sail VLM static/dynamic data
    int32_t sailVertCount = 0;
    float rigWindageArea = 0.0f;
    float rigWindageZ = 0.0f;
    std::vector<float> externalSailPos;
    std::vector<float> externalSailVel;
    bool hasExternalSailVel = false;
    std::vector<VlmPanelTopology> sailPanels;

    // All 5 coupled physics solvers
    PanelHydroHwy panelHydro;
    AeroVlmHwy aeroVlm;
    SailClothHwy sailCloth;
    KelvinWakeHwy kelvinWake;
    HydrostaticsHwy hydrostatics;

    // Persistent flat ABI staging buffers (pinned in WASM linear memory!)
    // stateBuf[0..39]:
    //   [0..2]   posCG.xyz
    //   [3..6]   quat.xyzw
    //   [7..9]   velCG.xyz
    //   [10..12] angMom.xyz
    //   [13..15] omega.xyz
    //   [16]     totalMassKg
    //   [17..19] cgLocal.xyz
    //   [20..28] inertiaBody[0..8]
    //   [29..37] invInertiaBody[0..8]
    double stateBuf[40] = {};

    // seaBuf[0..23]:
    //   [0] waveScale, [1] waveCount, [2..21] 4 * (dirX, dirY, amplitude, wavelength, phase)
    float seaBuf[24] = {};

    // resultBuf[0..31]: scalar/vector solver outputs
    double resultBuf[32] = {};

    // Packed variable-length visualization outputs
    std::vector<float> kuttaPacked;   // K * 13 floats: pA(3), pB(3), wakeNormal(3), wakeDir(3), gamma
    std::vector<float> ribbonsPacked; // flat: [numPts, gamma, x0,y0,z0, ...] per ribbon

    // Temporary input decoding buffers (reused across frames, zero steady-state allocations)
    std::vector<ClothSailCornersInput> cornerScratch;
    std::vector<ClothCableInput> cableScratch;
    std::vector<ClothCapsuleInput> capsuleScratch;

    void readStateAndMass(RigidBodyStateData& st, MassPropertiesData& mp) const {
        st.posCG  = {stateBuf[0], stateBuf[1], stateBuf[2]};
        st.quat   = {static_cast<float>(stateBuf[3]), static_cast<float>(stateBuf[4]),
                     static_cast<float>(stateBuf[5]), static_cast<float>(stateBuf[6])};
        st.velCG  = {stateBuf[7], stateBuf[8], stateBuf[9]};
        st.angMom = {stateBuf[10], stateBuf[11], stateBuf[12]};
        st.omega  = {stateBuf[13], stateBuf[14], stateBuf[15]};
        mp.totalMassKg = stateBuf[16];
        mp.cgLocal = {stateBuf[17], stateBuf[18], stateBuf[19]};
        for (int i = 0; i < 9; ++i) {
            mp.inertiaBody.m[i] = static_cast<float>(stateBuf[20 + i]);
            mp.invInertiaBody.m[i] = static_cast<float>(stateBuf[29 + i]);
        }
    }

    void writeState(const RigidBodyStateData& st) {
        stateBuf[0] = st.posCG.x; stateBuf[1] = st.posCG.y; stateBuf[2] = st.posCG.z;
        stateBuf[3] = st.quat.x;  stateBuf[4] = st.quat.y;  stateBuf[5] = st.quat.z; stateBuf[6] = st.quat.w;
        stateBuf[7] = st.velCG.x; stateBuf[8] = st.velCG.y; stateBuf[9] = st.velCG.z;
        stateBuf[10] = st.angMom.x; stateBuf[11] = st.angMom.y; stateBuf[12] = st.angMom.z;
        stateBuf[13] = st.omega.x;  stateBuf[14] = st.omega.y;  stateBuf[15] = st.omega.z;
    }

    SeaStateData readSea() const {
        SeaStateData sea;
        sea.waveScale = seaBuf[0];
        sea.waveCount = std::max(0, std::min(MAX_WAVES, static_cast<int>(seaBuf[1])));
        for (int i = 0; i < sea.waveCount; ++i) {
            const int o = 2 + i * 5;
            sea.waves[i] = {seaBuf[o + 0], seaBuf[o + 1], seaBuf[o + 2], seaBuf[o + 3], seaBuf[o + 4]};
        }
        return sea;
    }
};

static int32_t gNextVesselId = 1;
static std::unordered_map<int32_t, std::unique_ptr<VesselSim>> gVessels;

static VesselSim* getVessel(int32_t h) {
    auto it = gVessels.find(h);
    return (it != gVessels.end()) ? it->second.get() : nullptr;
}

} // namespace windsim

using namespace windsim;

// --- Runtime & Memory ---

WS_EXPORT void* ws_alloc(uint32_t bytes) {
    return std::malloc(bytes > 0 ? bytes : 1);
}

WS_EXPORT void ws_free(void* ptr) {
    std::free(ptr);
}

WS_EXPORT void ws_set_num_threads(int32_t n) {
    ParallelRuntime::instance().setNumThreads(n);
}

WS_EXPORT int32_t ws_get_num_threads() {
    return ParallelRuntime::instance().numThreads();
}

WS_EXPORT int32_t ws_get_ready_workers() {
    return ParallelRuntime::instance().readyWorkerCount();
}

WS_EXPORT const char* ws_get_target_name() {
    return activeHighwayTargetName();
}

WS_EXPORT int32_t ws_is_multithreaded() {
#if defined(WINDSIM_SINGLE_THREAD)
    return 0;
#elif defined(__EMSCRIPTEN_PTHREADS__) || defined(_OPENMP)
    return 1;
#else
    return 0;
#endif
}

// --- Vessel Lifecycle ---

WS_EXPORT int32_t ws_create_vessel() {
    int32_t id = gNextVesselId++;
    gVessels[id] = std::make_unique<VesselSim>();
    return id;
}

WS_EXPORT void ws_destroy_vessel(int32_t h) {
    gVessels.erase(h);
}

WS_EXPORT void ws_reset_vessel(int32_t h) {
    if (VesselSim* v = getVessel(h)) {
        v->panelHydro.reset();
        v->aeroVlm.reset();
        v->kelvinWake.reset();
        v->sailCloth.reset();
    }
}

WS_EXPORT void ws_reset_panel(int32_t h) {
    if (VesselSim* v = getVessel(h)) v->panelHydro.reset();
}

WS_EXPORT void ws_reset_aero(int32_t h) {
    if (VesselSim* v = getVessel(h)) v->aeroVlm.reset();
}

WS_EXPORT void ws_reset_free_wake(int32_t h) {
    if (VesselSim* v = getVessel(h)) v->aeroVlm.resetFreeWake();
}

WS_EXPORT void ws_reset_wake(int32_t h) {
    if (VesselSim* v = getVessel(h)) v->kelvinWake.reset();
}

// --- Staging Buffer Pointers ---

WS_EXPORT double* ws_get_state_buf(int32_t h) {
    VesselSim* v = getVessel(h);
    return v ? v->stateBuf : nullptr;
}

WS_EXPORT float* ws_get_sea_buf(int32_t h) {
    VesselSim* v = getVessel(h);
    return v ? v->seaBuf : nullptr;
}

WS_EXPORT double* ws_get_result_buf(int32_t h) {
    VesselSim* v = getVessel(h);
    return v ? v->resultBuf : nullptr;
}

// --- Mesh & Topology Uploads ---

WS_EXPORT void ws_set_hull_mesh(
    int32_t h,
    int32_t vertCount,
    int32_t triCount,
    int32_t edgeCount,
    const float* positions,
    const uint32_t* indices,
    const int32_t* smoothNeighbors,
    const int32_t* edgeInts,
    const float* edgeDihedrals
) {
    VesselSim* v = getVessel(h);
    if (!v || vertCount <= 0 || triCount <= 0) return;

    v->hull.vertCount = vertCount;
    v->hull.triCount = triCount;
    v->hull.positions.assign(positions, positions + static_cast<size_t>(vertCount) * 3);
    v->hull.indices.assign(indices, indices + static_cast<size_t>(triCount) * 3);
    v->hull.smoothNeighbors.assign(smoothNeighbors, smoothNeighbors + static_cast<size_t>(triCount) * 3);
    v->hull.edges.resize(static_cast<size_t>(std::max(0, edgeCount)));
    for (int i = 0; i < edgeCount; ++i) {
        MeshEdgeData& e = v->hull.edges[i];
        e.vA = edgeInts[i * 5 + 0];
        e.vB = edgeInts[i * 5 + 1];
        e.triL = edgeInts[i * 5 + 2];
        e.triR = edgeInts[i * 5 + 3];
        e.isSharp = static_cast<uint8_t>(edgeInts[i * 5 + 4] != 0 ? 1 : 0);
        e.dihedralRad = edgeDihedrals[i];
    }
    v->panelHydro.reset();
}

WS_EXPORT void ws_update_hull_positions(int32_t h, int32_t vertCount, const float* positions) {
    VesselSim* v = getVessel(h);
    if (!v || !positions || vertCount != v->hull.vertCount) return;
    std::memcpy(v->hull.positions.data(), positions, static_cast<size_t>(vertCount) * 3 * sizeof(float));
}

WS_EXPORT void ws_set_wake_config(
    int32_t h,
    int32_t gridSize,
    float domainSize,
    float d0, float d1, float d2,
    float viscosity,
    float spongeStrength,
    float spongeStartFrac,
    float kCutoffFrac
) {
    VesselSim* v = getVessel(h);
    if (!v) return;
    KelvinWakeConfig cfg;
    cfg.gridSize = gridSize;
    cfg.domainSize = domainSize;
    cfg.depthBands[0] = d0;
    cfg.depthBands[1] = d1;
    cfg.depthBands[2] = d2;
    cfg.viscosity = viscosity;
    cfg.spongeStrength = spongeStrength;
    cfg.spongeStartFrac = spongeStartFrac;
    cfg.kCutoffFrac = kCutoffFrac;
    v->kelvinWake.setConfig(cfg);
}

WS_EXPORT void ws_set_sail_vlm_topology(
    int32_t h,
    int32_t vertCount,
    int32_t panelCount,
    float rigWindageArea,
    float rigWindageZ,
    const float* positions,
    const int32_t* panelInts
) {
    VesselSim* v = getVessel(h);
    if (!v) return;
    v->sailVertCount = std::max(0, vertCount);
    v->rigWindageArea = rigWindageArea;
    v->rigWindageZ = rigWindageZ;
    v->hasExternalSailVel = false;
    if (positions && vertCount > 0) {
        v->externalSailPos.assign(positions, positions + static_cast<size_t>(vertCount) * 3);
    } else {
        v->externalSailPos.clear();
    }
    v->externalSailVel.clear();

    v->sailPanels.resize(static_cast<size_t>(std::max(0, panelCount)));
    for (int i = 0; i < panelCount; ++i) {
        const int o = i * 17;
        VlmPanelTopology& p = v->sailPanels[i];
        p.sailIndex = panelInts[o + 0];
        p.iu = panelInts[o + 1];
        p.iv = panelInts[o + 2];
        p.nu = panelInts[o + 3];
        p.nv = panelInts[o + 4];
        p.v00 = panelInts[o + 5];
        p.v10 = panelInts[o + 6];
        p.v11 = panelInts[o + 7];
        p.v01 = panelInts[o + 8];
        p.vMidFoot = panelInts[o + 9];
        p.vMidLeech = panelInts[o + 10];
        p.vMidHead = panelInts[o + 11];
        p.vMidLuff = panelInts[o + 12];
        p.vCenter = panelInts[o + 13];
        p.upstreamPanel = panelInts[o + 14];
        p.isTrailingEdge = static_cast<uint8_t>(panelInts[o + 15] != 0 ? 1 : 0);
        p.isSquare = static_cast<uint8_t>(panelInts[o + 16] != 0 ? 1 : 0);
    }
}

WS_EXPORT void ws_update_sail_positions(
    int32_t h,
    int32_t vertCount,
    const float* positions,
    const float* velocities
) {
    VesselSim* v = getVessel(h);
    if (!v || vertCount <= 0 || !positions) return;
    v->sailVertCount = vertCount;
    v->externalSailPos.assign(positions, positions + static_cast<size_t>(vertCount) * 3);
    if (velocities) {
        v->externalSailVel.assign(velocities, velocities + static_cast<size_t>(vertCount) * 3);
        v->hasExternalSailVel = true;
    } else {
        v->hasExternalSailVel = false;
    }
}

WS_EXPORT void ws_set_cloth_topology(
    int32_t h,
    int32_t vertCount,
    const float* initPos,
    const float* initNorm,
    const float* invMass,
    const float* vertArea,
    const float* addedMass,
    const uint8_t* isPinned,
    const uint16_t* vertSailIdx,
    const float* vertU,
    const float* vertV,
    int32_t sailCount,
    const int32_t* sailRangeInts,       // 12 ints per sail
    const float* sailRangeCharLens,     // 1 float per sail
    int32_t cstCount,
    const int32_t* cstIdx,              // 3 ints per CST tri
    const float* cstFloats,             // 7 floats per CST tri (invDm00,01,10,11, restArea, stretch, shear)
    const int32_t* cstColorOffsets,     // 9 ints
    int32_t distCount,
    const int32_t* distIdx,             // 2 ints per dist constraint
    const float* distFloats,            // 3 floats per dist constraint (restLen, compliance, unilateral)
    const int32_t* distColorOffsets,    // 7 ints
    int32_t trackCount,
    const int32_t* trackIdx,            // 3 ints per track node (vertIdx, startVert, endVert)
    const float* trackFloats,           // 2 floats per track node (tFrac, looseMaxSag)
    int32_t initCableCount,
    const float* initCableLens
) {
    VesselSim* v = getVessel(h);
    if (!v) return;
    if (vertCount <= 0) {
        int32_t zeroCst[9] = {};
        int32_t zeroDist[7] = {};
        v->sailCloth.initTopology(
            0, nullptr, nullptr, nullptr, nullptr, nullptr,
            nullptr, nullptr, nullptr, nullptr,
            {}, {}, zeroCst, {}, zeroDist, {}, 0, nullptr);
        return;
    }

    std::vector<ClothSailRangeData> sails(static_cast<size_t>(std::max(0, sailCount)));
    for (int i = 0; i < sailCount; ++i) {
        const int o = i * 12;
        ClothSailRangeData& s = sails[i];
        s.sailIndex = sailRangeInts[o + 0];
        s.vertStart = sailRangeInts[o + 1];
        s.vertCount = sailRangeInts[o + 2];
        s.cNu = sailRangeInts[o + 3];
        s.cNv = sailRangeInts[o + 4];
        s.vLuffFoot = sailRangeInts[o + 5];
        s.vLeechFoot = sailRangeInts[o + 6];
        s.vLeechHead = sailRangeInts[o + 7];
        s.vLuffHead = sailRangeInts[o + 8];
        s.vClew = sailRangeInts[o + 9];
        s.loadRouteMode = sailRangeInts[o + 10];
        s.riggedCornerMask = sailRangeInts[o + 11];
        s.charLength = sailRangeCharLens[i];
    }

    std::vector<ClothCstTriData> cstTris(static_cast<size_t>(std::max(0, cstCount)));
    for (int i = 0; i < cstCount; ++i) {
        ClothCstTriData& t = cstTris[i];
        t.i0 = cstIdx[i * 3 + 0];
        t.i1 = cstIdx[i * 3 + 1];
        t.i2 = cstIdx[i * 3 + 2];
        t.invDm00 = cstFloats[i * 7 + 0];
        t.invDm01 = cstFloats[i * 7 + 1];
        t.invDm10 = cstFloats[i * 7 + 2];
        t.invDm11 = cstFloats[i * 7 + 3];
        t.restArea = cstFloats[i * 7 + 4];
        t.stretchCompliance = cstFloats[i * 7 + 5];
        t.shearCompliance = cstFloats[i * 7 + 6];
    }

    std::vector<ClothDistConstraintData> distCs(static_cast<size_t>(std::max(0, distCount)));
    for (int i = 0; i < distCount; ++i) {
        ClothDistConstraintData& d = distCs[i];
        d.i0 = distIdx[i * 2 + 0];
        d.i1 = distIdx[i * 2 + 1];
        d.restLen = distFloats[i * 3 + 0];
        d.compliance = distFloats[i * 3 + 1];
        d.unilateral = distFloats[i * 3 + 2];
    }

    std::vector<ClothSparTrackNodeData> tracks(static_cast<size_t>(std::max(0, trackCount)));
    for (int i = 0; i < trackCount; ++i) {
        ClothSparTrackNodeData& tr = tracks[i];
        tr.vertIdx = trackIdx[i * 3 + 0];
        tr.startVert = trackIdx[i * 3 + 1];
        tr.endVert = trackIdx[i * 3 + 2];
        tr.tFrac = trackFloats[i * 2 + 0];
        tr.looseMaxSag = trackFloats[i * 2 + 1];
    }

    v->sailCloth.initTopology(
        vertCount, initPos, initNorm, invMass, vertArea, addedMass,
        isPinned, vertSailIdx, vertU, vertV,
        sails, cstTris, cstColorOffsets, distCs, distColorOffsets,
        tracks, initCableCount, initCableLens);
}

WS_EXPORT void ws_sync_cloth_state(int32_t h, const float* pos, const float* norm, const float* vel) {
    if (VesselSim* v = getVessel(h)) {
        v->sailCloth.syncStateFromExternal(pos, norm, vel);
    }
}

// --- Solver Entry Points ---

WS_EXPORT void ws_solve_panel_hydro(
    int32_t h,
    int32_t freeSurfaceMirror,
    float waterLevelZ,
    int32_t solverIterations,
    int32_t enableSharpEdgeSeparation,
    float sharpEdgeCd,
    float wakeLengthFactor,
    float vesselLength
) {
    VesselSim* v = getVessel(h);
    if (!v) return;

    RigidBodyStateData st;
    MassPropertiesData mp;
    v->readStateAndMass(st, mp);

    PanelHydroConfig cfg;
    cfg.freeSurfaceMirror = (freeSurfaceMirror != 0);
    cfg.waterLevelZ = waterLevelZ;
    cfg.solverIterations = solverIterations;
    cfg.enableSharpEdgeSeparation = (enableSharpEdgeSeparation != 0);
    cfg.sharpEdgeCd = sharpEdgeCd;
    cfg.wakeLengthFactor = wakeLengthFactor;

    const PanelHydroResult& res = v->panelHydro.solve(v->hull, st, mp, cfg, static_cast<double>(vesselLength));

    v->resultBuf[0] = res.forceWorld.x;
    v->resultBuf[1] = res.forceWorld.y;
    v->resultBuf[2] = res.forceWorld.z;
    v->resultBuf[3] = res.torqueWorld.x;
    v->resultBuf[4] = res.torqueWorld.y;
    v->resultBuf[5] = res.torqueWorld.z;
    v->resultBuf[6] = res.potentialForceWorld.x;
    v->resultBuf[7] = res.potentialForceWorld.y;
    v->resultBuf[8] = res.potentialForceWorld.z;
    v->resultBuf[9] = res.separationForceWorld.x;
    v->resultBuf[10] = res.separationForceWorld.y;
    v->resultBuf[11] = res.separationForceWorld.z;
    v->resultBuf[12] = res.clrLocalX;
    v->resultBuf[13] = static_cast<double>(res.activePanelCount);
    v->resultBuf[14] = static_cast<double>(res.kuttaEdges.size());

    // Pack Kutta edges for debug/wake-ribbon rendering: K * 13 floats
    const size_t K = res.kuttaEdges.size();
    v->kuttaPacked.resize(K * 13);
    for (size_t i = 0; i < K; ++i) {
        const KuttaWakeEdgeData& ke = res.kuttaEdges[i];
        float* dst = &v->kuttaPacked[i * 13];
        dst[0] = ke.pA.x; dst[1] = ke.pA.y; dst[2] = ke.pA.z;
        dst[3] = ke.pB.x; dst[4] = ke.pB.y; dst[5] = ke.pB.z;
        dst[6] = ke.wakeNormal.x; dst[7] = ke.wakeNormal.y; dst[8] = ke.wakeNormal.z;
        dst[9] = ke.wakeDir.x; dst[10] = ke.wakeDir.y; dst[11] = ke.wakeDir.z;
        dst[12] = ke.gamma;
    }
}

WS_EXPORT const float* ws_get_panel_tri_cp_ptr(int32_t h) {
    VesselSim* v = getVessel(h);
    return (v && !v->panelHydro.lastResult().triCp.empty()) ? v->panelHydro.lastResult().triCp.data() : nullptr;
}

WS_EXPORT const float* ws_get_kutta_edges_ptr(int32_t h) {
    VesselSim* v = getVessel(h);
    return (v && !v->kuttaPacked.empty()) ? v->kuttaPacked.data() : nullptr;
}

WS_EXPORT void ws_solve_aero_vlm(
    int32_t h,
    float windSpeed10,
    float windFromRad,
    float shearExponent,
    int32_t freeSurfaceMirror,
    int32_t enableStallSeparation,
    int32_t enableWindShadow,
    int32_t enableRigWindage,
    int32_t enableFreeWake,
    int32_t freeWakeRows,
    float wakeLength,
    int32_t solverIterations,
    float dtWake,
    int32_t useClothLiveState
) {
    VesselSim* v = getVessel(h);
    if (!v) return;

    RigidBodyStateData st;
    MassPropertiesData mp;
    v->readStateAndMass(st, mp);

    WindConfigData wind;
    wind.trueWindSpeed10 = windSpeed10;
    wind.trueWindFromRad = windFromRad;
    wind.shearExponent = shearExponent;

    AeroVlmConfig cfg;
    cfg.freeSurfaceMirror = (freeSurfaceMirror != 0);
    cfg.enableStallSeparation = (enableStallSeparation != 0);
    cfg.enableWindShadow = (enableWindShadow != 0);
    cfg.enableRigWindage = (enableRigWindage != 0);
    cfg.enableFreeWake = (enableFreeWake != 0);
    cfg.freeWakeRows = freeWakeRows;
    cfg.wakeLength = wakeLength;
    cfg.solverIterations = solverIterations;

    SailMeshVlmData mesh;
    if (useClothLiveState != 0 && v->sailCloth.vertCount() > 0) {
        mesh.vertCount = v->sailCloth.vertCount();
        mesh.positions = v->sailCloth.positions().data();
        mesh.velocities = v->sailCloth.velocities().data();
    } else {
        mesh.vertCount = v->sailVertCount;
        mesh.positions = v->externalSailPos.empty() ? nullptr : v->externalSailPos.data();
        mesh.velocities = (v->hasExternalSailVel && !v->externalSailVel.empty()) ? v->externalSailVel.data() : nullptr;
    }
    mesh.panelCount = static_cast<int32_t>(v->sailPanels.size());
    mesh.panels = v->sailPanels.empty() ? nullptr : v->sailPanels.data();
    mesh.rigWindageArea = v->rigWindageArea;
    mesh.rigWindageZ = v->rigWindageZ;

    const AeroVlmResult& res = v->aeroVlm.solve(mesh, st, mp, wind, cfg, static_cast<double>(dtWake));

    v->resultBuf[0] = res.forceWorld.x;
    v->resultBuf[1] = res.forceWorld.y;
    v->resultBuf[2] = res.forceWorld.z;
    v->resultBuf[3] = res.torqueWorld.x;
    v->resultBuf[4] = res.torqueWorld.y;
    v->resultBuf[5] = res.torqueWorld.z;
    v->resultBuf[6] = res.sailForceWorld.x;
    v->resultBuf[7] = res.sailForceWorld.y;
    v->resultBuf[8] = res.sailForceWorld.z;
    v->resultBuf[9] = res.rigWindageForceWorld.x;
    v->resultBuf[10] = res.rigWindageForceWorld.y;
    v->resultBuf[11] = res.rigWindageForceWorld.z;
    v->resultBuf[12] = res.apparentWindSpeed;
    v->resultBuf[13] = res.apparentWindAngleRad;
    v->resultBuf[14] = res.attachedFraction;
    v->resultBuf[15] = static_cast<double>(res.panelCount);
    v->resultBuf[16] = static_cast<double>(res.wakeRibbons.size());

    // Pack wake ribbons flat for rendering: [numPts, gamma, x0,y0,z0, ...]
    v->ribbonsPacked.clear();
    for (const SailWakeRibbonData& rib : res.wakeRibbons) {
        v->ribbonsPacked.push_back(static_cast<float>(rib.points.size()));
        v->ribbonsPacked.push_back(rib.gamma);
        for (const Vec3& pt : rib.points) {
            v->ribbonsPacked.push_back(pt.x);
            v->ribbonsPacked.push_back(pt.y);
            v->ribbonsPacked.push_back(pt.z);
        }
    }
}

WS_EXPORT const float* ws_get_aero_panel_cp_ptr(int32_t h) {
    VesselSim* v = getVessel(h);
    return (v && !v->aeroVlm.lastResult().panelCp.empty()) ? v->aeroVlm.lastResult().panelCp.data() : nullptr;
}

WS_EXPORT const float* ws_get_aero_panel_forces_ptr(int32_t h) {
    VesselSim* v = getVessel(h);
    return (v && !v->aeroVlm.lastResult().panelForces.empty()) ? v->aeroVlm.lastResult().panelForces.data() : nullptr;
}

WS_EXPORT const float* ws_get_aero_gammas_ptr(int32_t h) {
    VesselSim* v = getVessel(h);
    return (v && !v->aeroVlm.lastResult().gammas.empty()) ? v->aeroVlm.lastResult().gammas.data() : nullptr;
}

WS_EXPORT const float* ws_get_wake_ribbons_ptr(int32_t h) {
    VesselSim* v = getVessel(h);
    return (v && !v->ribbonsPacked.empty()) ? v->ribbonsPacked.data() : nullptr;
}

WS_EXPORT int32_t ws_get_wake_ribbons_floats_len(int32_t h) {
    VesselSim* v = getVessel(h);
    return v ? static_cast<int32_t>(v->ribbonsPacked.size()) : 0;
}

WS_EXPORT void ws_step_sail_cloth(
    int32_t h,
    int32_t sailCornerCount,
    const float* sailCornersFloats,     // 12 floats per sail
    int32_t cableCount,
    const float* cableFloats,           // 5 floats per cable: anchor(3), restLen, compliance
    const int32_t* cableInts,           // 3 ints per cable: vertIdx, bilateral, isVerticalVang
    int32_t capsuleCount,
    const float* capsuleFloats,         // 7 floats per capsule: p0(3), p1(3), radius
    const float* externalPanelForces,   // nullptr -> use AeroVlmHwy's internal panelForces directly!
    float dt,
    int32_t substeps,
    float aeroRelax,
    float rayleighDamp,
    int32_t enableCollisions
) {
    VesselSim* v = getVessel(h);
    if (!v) return;

    RigidBodyStateData st;
    MassPropertiesData mp;
    v->readStateAndMass(st, mp);

    v->cornerScratch.resize(static_cast<size_t>(std::max(0, sailCornerCount)));
    for (int i = 0; i < sailCornerCount; ++i) {
        const float* s = sailCornersFloats + i * 12;
        v->cornerScratch[i] = {s[0], s[1], s[2], s[3], s[4], s[5], s[6], s[7], s[8], s[9], s[10], s[11]};
    }

    v->cableScratch.resize(static_cast<size_t>(std::max(0, cableCount)));
    for (int i = 0; i < cableCount; ++i) {
        const float* cf = cableFloats + i * 5;
        const int32_t* ci = cableInts + i * 3;
        v->cableScratch[i] = {
            ci[0], cf[0], cf[1], cf[2], cf[3], cf[4],
            static_cast<uint8_t>(ci[1] != 0 ? 1 : 0),
            static_cast<uint8_t>(ci[2] != 0 ? 1 : 0)
        };
    }

    v->capsuleScratch.resize(static_cast<size_t>(std::max(0, capsuleCount)));
    for (int i = 0; i < capsuleCount; ++i) {
        const float* pf = capsuleFloats + i * 7;
        v->capsuleScratch[i] = {pf[0], pf[1], pf[2], pf[3], pf[4], pf[5], pf[6]};
    }

    const float* forcesPtr = externalPanelForces;
    if (!forcesPtr && !v->aeroVlm.lastResult().panelForces.empty()) {
        forcesPtr = v->aeroVlm.lastResult().panelForces.data();
    }

    SailClothConfig cfg;
    cfg.substeps = substeps;
    cfg.aeroRelax = aeroRelax;
    cfg.rayleighDamp = rayleighDamp;
    cfg.enableCollisions = (enableCollisions != 0);

    const SailClothStepResult res = v->sailCloth.step(
        v->sailPanels.empty() ? nullptr : v->sailPanels.data(),
        static_cast<int>(v->sailPanels.size()),
        v->cornerScratch.empty() ? nullptr : v->cornerScratch.data(),
        sailCornerCount,
        v->cableScratch.empty() ? nullptr : v->cableScratch.data(),
        cableCount,
        v->capsuleScratch.empty() ? nullptr : v->capsuleScratch.data(),
        capsuleCount,
        st,
        forcesPtr,
        dt,
        cfg);

    v->resultBuf[0] = res.totalSheetTensionN;
    v->resultBuf[1] = res.maxClothSpeed;
    v->resultBuf[2] = res.meanDisplacementM;
    v->resultBuf[3] = res.allFinite ? 1.0 : 0.0;
}

WS_EXPORT const float* ws_get_cloth_pos_ptr(int32_t h) {
    VesselSim* v = getVessel(h);
    return (v && !v->sailCloth.positions().empty()) ? v->sailCloth.positions().data() : nullptr;
}

WS_EXPORT const float* ws_get_cloth_norm_ptr(int32_t h) {
    VesselSim* v = getVessel(h);
    return (v && !v->sailCloth.normals().empty()) ? v->sailCloth.normals().data() : nullptr;
}

WS_EXPORT const float* ws_get_cloth_vel_ptr(int32_t h) {
    VesselSim* v = getVessel(h);
    return (v && !v->sailCloth.velocities().empty()) ? v->sailCloth.velocities().data() : nullptr;
}

WS_EXPORT void ws_step_kelvin_wake(int32_t h, float simTime, float dt) {
    VesselSim* v = getVessel(h);
    if (!v) return;
    RigidBodyStateData st;
    MassPropertiesData mp;
    v->readStateAndMass(st, mp);
    const SeaStateData sea = v->readSea();

    v->kelvinWake.scatterHullSources(v->hull, st, mp, sea, static_cast<double>(simTime));
    v->kelvinWake.stepSpectral(static_cast<double>(dt), st.posCG.x, st.posCG.y);
}

WS_EXPORT const float* ws_get_wake_eta_packed_ptr(int32_t h) {
    VesselSim* v = getVessel(h);
    return (v && !v->kelvinWake.etaBandsPacked().empty()) ? v->kelvinWake.etaBandsPacked().data() : nullptr;
}

WS_EXPORT const float* ws_get_wake_eta_surface_ptr(int32_t h) {
    VesselSim* v = getVessel(h);
    return (v && !v->kelvinWake.etaSurface().empty()) ? v->kelvinWake.etaSurface().data() : nullptr;
}

WS_EXPORT const float* ws_get_wake_eta_band_ptr(int32_t h, int32_t band) {
    VesselSim* v = getVessel(h);
    if (!v || band < 0 || band > 2) return nullptr;
    return v->kelvinWake.etaBand(band).empty() ? nullptr : v->kelvinWake.etaBand(band).data();
}

WS_EXPORT void ws_compute_hydrostatics(
    int32_t h,
    float simTime,
    int32_t dampEnabled,
    float cnPush,
    float cnPull,
    float cLinNormal,
    float cfTangent,
    float cLinTangent,
    int32_t wakeEnabled,
    float longitudinalFormScale,
    int32_t writeTriMetrics
) {
    VesselSim* v = getVessel(h);
    if (!v) return;

    RigidBodyStateData st;
    MassPropertiesData mp;
    v->readStateAndMass(st, mp);
    const SeaStateData sea = v->readSea();

    HydroDampingConfig d;
    d.enabled = (dampEnabled != 0);
    d.cnPush = cnPush;
    d.cnPull = cnPull;
    d.cLinNormal = cLinNormal;
    d.cfTangent = cfTangent;
    d.cLinTangent = cLinTangent;
    d.wakeEnabled = (wakeEnabled != 0);
    d.longitudinalFormScale = longitudinalFormScale;

    const HydroResult& res = v->hydrostatics.compute(
        v->hull, st, mp, sea, static_cast<double>(simTime), d,
        writeTriMetrics != 0,
        d.wakeEnabled ? &v->kelvinWake : nullptr);

    v->resultBuf[0] = res.forceWorld.x;
    v->resultBuf[1] = res.forceWorld.y;
    v->resultBuf[2] = res.forceWorld.z;
    v->resultBuf[3] = res.torqueWorld.x;
    v->resultBuf[4] = res.torqueWorld.y;
    v->resultBuf[5] = res.torqueWorld.z;
    v->resultBuf[6] = res.buoyancyForceZ;
    v->resultBuf[7] = res.waveForceWorld.x;
    v->resultBuf[8] = res.waveForceWorld.y;
    v->resultBuf[9] = res.waveForceWorld.z;
    v->resultBuf[10] = res.viscousDragN;
    v->resultBuf[11] = res.submergedVolume;
    v->resultBuf[12] = res.wettedArea;
    v->resultBuf[13] = res.centerOfBuoyancyWorld.x;
    v->resultBuf[14] = res.centerOfBuoyancyWorld.y;
    v->resultBuf[15] = res.centerOfBuoyancyWorld.z;
    v->resultBuf[16] = static_cast<double>(res.submergedTriCount);
}

WS_EXPORT const float* ws_get_hydro_tri_metrics_ptr(int32_t h) {
    VesselSim* v = getVessel(h);
    return (v && !v->hydrostatics.lastResult().triMetrics.empty())
        ? v->hydrostatics.lastResult().triMetrics.data() : nullptr;
}

WS_EXPORT void ws_step_rigid_body_stabilized(
    int32_t h,
    double fx, double fy, double fz,
    double tx, double ty, double tz,
    double dt
) {
    VesselSim* v = getVessel(h);
    if (!v) return;
    RigidBodyStateData st;
    MassPropertiesData mp;
    v->readStateAndMass(st, mp);
    stepRigidBodyStabilized(st, mp, {fx, fy, fz}, {tx, ty, tz}, dt);
    v->writeState(st);
}
