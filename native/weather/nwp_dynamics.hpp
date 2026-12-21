#pragma once

#include "weather/cubed_sphere.hpp"
#include "weather/nwp_state.hpp"

namespace windsim {
namespace weather {

const char* weatherHighwayTargetName();

/**
 * Pass A1: Exact Simmons-Burridge hydrostatic integration with isothermal reference splitting.
 * Populates phiPrimeOut[k, c] and caches lnPOverPref[k, c], dp[k, c], tvPrime[k, c] in scratch.
 */
void computeHydrostaticHwy(
    const CubedSphereGridHwy& grid,
    const AdvectedSlot& slot,
    const float* elevM,
    float* phiPrimeOut,
    NwpThreadScratch& scratch
);

/**
 * Pass A2 (single vertical level k): Exact 2nd-order WLS tangent gradients, PGF, and TVD limiters
 * into L3-resident single-level scratch buffers.
 */
void computeGradientsLevelHwy(
    const CubedSphereGridHwy& grid,
    const AdvectedSlot& slot,
    const float* phiPrime,
    NwpThreadScratch& scratch,
    int k
);

/**
 * Pass B1 (single vertical level k): Symmetric Rhie-Chow + TVD horizontal flux divergence
 * reading single-level gradients hot from L3 and writing divM..divVz[k] (folding -dp*pgf into divV).
 */
void computeFluxHorizLevelHwy(
    const CubedSphereGridHwy& grid,
    const AdvectedSlot& inSlot,
    const float* phiPrimeIn,
    NwpThreadScratch& scratch,
    int k,
    float dt
);

/**
 * Pass B2: Exact vertical continuity, upwind vertical advection, Coriolis, sponge &
 * float32-unbiased incremental SSP-RK3 stage combine across all 12 levels.
 */
void computeVerticalAndStageHwy(
    const CubedSphereGridHwy& grid,
    const AdvectedSlot& baseSlot,
    const AdvectedSlot& inSlot,
    AdvectedSlot& outSlot,
    float* omegaOutOrNull,
    NwpThreadScratch& scratch,
    int stage,
    float dt,
    float omegaRot
);

/** Convenience wrapper running level-by-level Gradients(k) + FluxHoriz(k) + VerticalStage */
void computeGradientsAndFluxStageHwy(
    const CubedSphereGridHwy& grid,
    const AdvectedSlot& baseSlot,
    const AdvectedSlot& inSlot,
    AdvectedSlot& outSlot,
    const float* phiPrimeIn,
    float* omegaOutOrNull,
    NwpThreadScratch& scratch,
    int stage,
    float dt,
    float omegaRot
);

/**
 * Pass C: Conservative spherical biharmonic hyperdiffusion (-nu4 * nabla^4)
 * on (vx, vy, vz, theta', q) with terrain-referenced theta' = theta - T_REF * (P_REF / pMid)^kappa.
 */
void applyHyperdiffusionHwy(
    const CubedSphereGridHwy& grid,
    AdvectedSlot& s0,
    NwpThreadScratch& scratch,
    float dt,
    float nu4
);

/** Lightweight diagnostics update (for initial state & dry dynamical-core benchmarks) */
void updateDiagnosticsHwy(
    const CubedSphereGridHwy& grid,
    NwpWorldState& world
);

/** Advance 1 full SSP-RK3 dynamics step (+ optional biharmonic hyperdiffusion) */
void stepDynamicsOne(
    const CubedSphereGridHwy& grid,
    NwpWorldState& world,
    NwpThreadScratch& scratch
);

/** Compute global climate & dynamical summary (matches summarizeGlobalState in nwpCpu.ts) */
GlobalDiagnosticsSummary computeGlobalSummary(
    const CubedSphereGridHwy& grid,
    const NwpWorldState& world
);

/** Analytical / climate initializers matching NwpCpuSolver */
void initIsothermalRest(const CubedSphereGridHwy& grid, NwpWorldState& world, NwpThreadScratch& scratch, double Tiso = T_REF_D);
void initBaroclinicWaveTest(const CubedSphereGridHwy& grid, NwpWorldState& world, NwpThreadScratch& scratch, double perturbAmp = 1.0);
void initWilliamsonSolidBody(const CubedSphereGridHwy& grid, NwpWorldState& world, NwpThreadScratch& scratch, double u0 = 30.0);
void initRealisticClimate(const CubedSphereGridHwy& grid, NwpWorldState& world, NwpThreadScratch& scratch);

} // namespace weather
} // namespace windsim
