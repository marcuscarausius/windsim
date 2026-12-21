#pragma once

#include "weather/cubed_sphere.hpp"
#include "weather/nwp_dynamics.hpp"
#include "weather/nwp_physics.hpp"
#include "weather/nwp_state.hpp"
#include "weather/planet_config.hpp"
#include "weather/planet_generator.hpp"

#include <memory>
#include <vector>

namespace windsim {
namespace weather {

/**
 * High-level portable C++17 + Google Highway 12-Level Global NWP Solver.
 * Supports both standalone client WASM execution (owns grid + world + scratch)
 * and multi-Realm server execution (shared immutable grid & shared per-worker scratch).
 */
class NwpHwySolver {
public:
    NwpHwySolver() = default;

    /** Build a brand-new grid (or attach an existing shared grid) and allocate world state */
    void init(
        int N,
        const PlanetParams& params,
        double overrideDtDyn = 0.0,
        int physicsInterval = 3,
        bool enablePhysics = true,
        bool enableHyperdiff = true
    );

    void attachSharedGrid(
        std::shared_ptr<const CubedSphereGridHwy> sharedGrid,
        const PlanetParams& params,
        double overrideDtDyn = 0.0,
        int physicsInterval = 3,
        bool enablePhysics = true,
        bool enableHyperdiff = true
    );

    /** Generate procedural continents, islands & orography for world.params */
    PlanetGeographySummary generatePlanetSurface();

    /** Initialize warm-started realistic planetary climate */
    void initRealisticClimate();

    /** Advance by 1 full dynamics step (+ operator-split column physics & hourly barometer) */
    void step(NwpThreadScratch* externalScratch = nullptr);

    /** Advance by numSteps dynamics steps; returns false if watchdog detects NaN/Inf */
    bool stepMany(int numSteps, NwpThreadScratch* externalScratch = nullptr);

    /** Update live climate parameters (axial tilt, year length, ocean depth, diurnal cycle) */
    void updateParams(const PlanetParams& p);

    /** Compute global diagnostics summary (matches summarizeGlobalState in nwpCpu.ts) */
    GlobalDiagnosticsSummary computeSummary() const;

    /** Lightweight NaN/Inf watchdog check across 2D surface + 10m wind */
    bool hasNonFiniteState() const;

    // Interop with JS/WebGPU AoS layouts (NwpCpuSolver / GlobeRenderer)
    void importStateFromAoS(
        const float* state3dAoS, // numCells * 12 * 8
        const float* surf2dAoS,  // numCells * 4
        const float* oceanMix,   // numCells
        const float* diag2dAoS   // numCells * 16 (optional)
    );
    void exportStateToAoS(
        float* state3dAoS, // numCells * 12 * 8
        float* surf2dAoS,  // numCells * 4
        float* diag2dAoS   // numCells * 16
    ) const;

    /** Selective 2D render export for GlobeRenderer.uploadWasmFrame() (~1.96 MB @ C64) */
    void packRender2D(float* surf2dAoS, float* diag2dAoS) const;
    /** On-demand 3D render export for upper-air wind slider (k = 0..11) */
    void packRender3D(float* state3dAoS) const;
    /** Pack static cellGeom AoS (numCells * 32 floats) matching cubedSphere.ts */
    void packCellGeomAoS(float* cellGeomAoS) const;

    const CubedSphereGridHwy& grid() const { return *grid_; }
    std::shared_ptr<const CubedSphereGridHwy> sharedGrid() const { return grid_; }
    NwpWorldState& world() { return world_; }
    const NwpWorldState& world() const { return world_; }
    NwpThreadScratch& scratch() { return ownedScratch_; }

private:
    std::shared_ptr<const CubedSphereGridHwy> grid_;
    NwpWorldState world_;
    NwpThreadScratch ownedScratch_;
};

} // namespace weather
} // namespace windsim
