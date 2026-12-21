// Portable Google Highway 12-Level Moist Column Physics & Ocean Heat Diffusion
// Vectorized horizontally across L independent columns (L = 4 WASM/NEON, 8 AVX2, 16 AVX-512)
// with zero architecture-specific intrinsics and shared-LU Thomas PBL + cached LW transmittance.

#undef HWY_TARGET_INCLUDE
#define HWY_TARGET_INCLUDE "weather/nwp_physics.cpp"
#include "hwy/foreach_target.h"
#include "hwy/highway.h"
#include "hwy/contrib/math/math-inl.h"

#include "core/thread_pool.hpp"
#include "weather/nwp_physics.hpp"

#include <algorithm>
#include <cmath>

HWY_BEFORE_NAMESPACE();
namespace windsim {
namespace weather {
namespace HWY_NAMESPACE {

namespace hn = hwy::HWY_NAMESPACE;

template <class D, class V>
HWY_INLINE V ClampVec(D d, V v, V lo, V hi) {
    return hn::Min(hi, hn::Max(lo, v));
}

template <class D, class V>
HWY_INLINE V SatVaporPressureVec(D d, V tK) {
    const V tC = ClampVec(d, hn::Sub(tK, hn::Set(d, 273.15f)), hn::Set(d, -80.0f), hn::Set(d, 60.0f));
    const V arg = hn::Div(hn::Mul(hn::Set(d, 17.67f), tC), hn::Add(tC, hn::Set(d, 243.5f)));
    return hn::Mul(hn::Set(d, 611.2f), hn::Exp(d, arg));
}

template <class D, class V>
HWY_INLINE V SatSpecHumidityVec(D d, V tK, V pPa) {
    const V es = hn::Min(hn::Mul(hn::Set(d, 0.5f), pPa), SatVaporPressureVec(d, tK));
    const V eps = hn::Set(d, EPS_VAPOR_F);
    const V oneMinusEps = hn::Set(d, 1.0f - EPS_VAPOR_F);
    const V den = hn::Max(hn::Set(d, 1.0f), hn::NegMulAdd(oneMinusEps, es, pPa));
    return hn::Div(hn::Mul(eps, es), den);
}

// Exact-LCL dry-to-moist adiabatic parcel lifting step vectorized across L columns
template <class D, class V>
HWY_INLINE void LiftParcelStepVec(
    D d, V tPrev, V qPrev, V pPrev, V pCur, V& tOut, V& qOut
) {
    const V kZero = hn::Zero(d);
    const V kHalf = hn::Set(d, 0.5f);
    const V kOne = hn::Set(d, 1.0f);
    const V k1e6 = hn::Set(d, 1e-6f);
    const V k1e8 = hn::Set(d, 1e-8f);
    const V k170 = hn::Set(d, 170.0f);
    const V kKappa = hn::Set(d, KAPPA_F);
    const V kRDry = hn::Set(d, R_DRY_F);
    const V kLv = hn::Set(d, L_VAPOR_F);
    const V kCp = hn::Set(d, CP_DRY_F);
    const V kLv2OverRv = hn::Set(d, static_cast<float>((L_VAPOR_D * L_VAPOR_D) / R_VAPOR_D));

    const V lnPRatio = hn::Log(d, hn::Max(k1e6, hn::Div(pCur, pPrev)));
    const V tDry = hn::Mul(tPrev, hn::Exp(d, hn::Mul(kKappa, lnPRatio)));
    const V qsDry = SatSpecHumidityVec(d, tDry, pCur);

    const auto moistMask = hn::Gt(qPrev, qsDry);
    if (hn::AllFalse(d, moistMask)) {
        tOut = tDry;
        qOut = qPrev;
        return;
    }

    const V qsPrev = SatSpecHumidityVec(d, tPrev, pPrev);
    const auto needLcl = hn::And(hn::Lt(qPrev, qsPrev), hn::Gt(qsPrev, hn::Mul(qsDry, hn::Set(d, 1.0001f))));
    const V den = hn::Max(k1e6, hn::Log(d, hn::Div(qsPrev, hn::Max(k1e8, qsDry))));
    const V fDry = ClampVec(d, hn::Div(hn::Log(d, hn::Div(qsPrev, hn::Max(k1e8, qPrev))), den), kZero, kOne);
    const V fLnR = hn::Mul(fDry, lnPRatio);
    const V pStartLcl = hn::Mul(pPrev, hn::Exp(d, fLnR));
    const V tStartLcl = hn::Mul(tPrev, hn::Exp(d, hn::Mul(kKappa, fLnR)));

    const V pStart = hn::IfThenElse(needLcl, pStartLcl, pPrev);
    const V tStart = hn::IfThenElse(needLcl, tStartLcl, tPrev);

    V tp = tStart;
    V pp = pStart;
    const V dLnP = hn::Mul(kHalf, hn::Log(d, hn::Max(k1e6, hn::Div(pCur, pp))));
    const V halfDLnP = hn::Mul(kHalf, dLnP);
    const V expHalf = hn::Exp(d, halfDLnP);
    const V expFull = hn::Mul(expHalf, expHalf);

    for (int sub = 0; sub < 2; ++sub) {
        const V pMidSub = hn::Mul(pp, expHalf);
        const V qs1 = SatSpecHumidityVec(d, tp, pp);
        const V slope1 = hn::Div(
            hn::MulAdd(kRDry, tp, hn::Mul(kLv, qs1)),
            hn::Add(kCp, hn::Div(hn::Mul(kLv2OverRv, qs1), hn::Mul(tp, tp))));
        const V tSub = hn::Max(k170, hn::MulAdd(halfDLnP, slope1, tp));
        const V qs2 = SatSpecHumidityVec(d, tSub, pMidSub);
        const V slope2 = hn::Div(
            hn::MulAdd(kRDry, tSub, hn::Mul(kLv, qs2)),
            hn::Add(kCp, hn::Div(hn::Mul(kLv2OverRv, qs2), hn::Mul(tSub, tSub))));
        tp = hn::Max(k170, hn::MulAdd(dLnP, slope2, tp));
        pp = hn::Mul(pp, expFull);
    }

    const V qMoist = SatSpecHumidityVec(d, tp, pCur);
    tOut = hn::IfThenElse(moistMask, tp, tDry);
    qOut = hn::IfThenElse(moistMask, qMoist, qPrev);
}

// Shared-LU 12-level implicit Thomas tridiagonal factorization + solve
template <class D>
HWY_INLINE void FactorTridiag12(
    D d,
    const float dp[NUM_LEVELS][16],
    const float kDiffRate[NUM_LEVELS - 1][16],
    float dtPhys,
    hn::Vec<D> sfcRate,
    float invB[NUM_LEVELS][16],
    float triC[NUM_LEVELS][16],
    float lMult[NUM_LEVELS][16]
) {
    using V = hn::Vec<D>;
    const V kOne = hn::Set(d, 1.0f);
    const V kDtG = hn::Set(d, dtPhys * NWP_GRAVITY_F);
    const V kDt = hn::Set(d, dtPhys);
    alignas(64) float triB[NUM_LEVELS][16];

    for (int k = 0; k < NUM_LEVELS; ++k) {
        const V invDp = hn::Div(kOne, hn::Load(d, dp[k]));
        const V upC = (k > 0) ? hn::Mul(hn::Mul(kDtG, hn::Load(d, kDiffRate[k - 1])), invDp) : hn::Zero(d);
        const V dnC = (k < LEVEL_SFC) ? hn::Mul(hn::Mul(kDtG, hn::Load(d, kDiffRate[k])), invDp) : hn::Zero(d);
        const V sfcC = (k == LEVEL_SFC) ? hn::Mul(kDt, sfcRate) : hn::Zero(d);

        const V a = hn::Neg(upC);
        V b = hn::Add(hn::Add(kOne, upC), hn::Add(dnC, sfcC));
        const V c = hn::Neg(dnC);

        if (k > 0) {
            const V w = hn::Mul(a, hn::Load(d, invB[k - 1]));
            b = hn::NegMulAdd(w, hn::Load(d, triC[k - 1]), b);
            hn::Store(w, d, lMult[k]);
        } else {
            hn::Store(hn::Zero(d), d, lMult[0]);
        }
        hn::Store(b, d, triB[k]);
        hn::Store(hn::Div(kOne, b), d, invB[k]);
        hn::Store(c, d, triC[k]);
    }
}

template <class D>
HWY_INLINE void SolveFactoredTridiag12(
    D d,
    float arr[NUM_LEVELS][16],
    const float invB[NUM_LEVELS][16],
    const float triC[NUM_LEVELS][16],
    const float lMult[NUM_LEVELS][16],
    hn::Vec<D> sfcAddRhs
) {
    using V = hn::Vec<D>;
    alignas(64) float rhs[NUM_LEVELS][16];
    hn::Store(hn::Load(d, arr[0]), d, rhs[0]);
    for (int k = 1; k < NUM_LEVELS; ++k) {
        V dk = hn::Load(d, arr[k]);
        if (k == LEVEL_SFC) dk = hn::Add(dk, sfcAddRhs);
        dk = hn::NegMulAdd(hn::Load(d, lMult[k]), hn::Load(d, rhs[k - 1]), dk);
        hn::Store(dk, d, rhs[k]);
    }
    V x = hn::Mul(hn::Load(d, rhs[LEVEL_SFC]), hn::Load(d, invB[LEVEL_SFC]));
    hn::Store(x, d, arr[LEVEL_SFC]);
    for (int k = LEVEL_SFC - 1; k >= 0; --k) {
        x = hn::Mul(hn::NegMulAdd(hn::Load(d, triC[k]), x, hn::Load(d, rhs[k])), hn::Load(d, invB[k]));
        hn::Store(x, d, arr[k]);
    }
}

// =========================================================================
// Pass P1: Ocean-Only Horizontal Heat Diffusion (Interior SIMD + Perimeter)
// =========================================================================
void ComputeOceanHeatDiffImpl(
    const CubedSphereGridHwy& grid,
    const NwpWorldState& world,
    NwpThreadScratch& scratch,
    float dtPhys
) {
    const hn::ScalableTag<float> d;
    using V = hn::Vec<decltype(d)>;
    const int iL = static_cast<int>(hn::Lanes(d));
    const int N = grid.N;
    const size_t S = static_cast<size_t>(grid.cellStride);

    const double yearScale = 365.25 / std::max(20.0, world.params.yearDays);
    const double kOceanDiff = 0.45e5 * yearScale;
    const double maxDiffStep = (0.15 * grid.minDxM * grid.minDxM) / std::max(1.0, static_cast<double>(dtPhys));
    const float kOcnSafe = static_cast<float>(std::min(kOceanDiff, maxDiffStep));

    const float* HWY_RESTRICT lfPtr = world.landFrac.data();
    const float* HWY_RESTRICT tsPtr = world.Ts.data();
    const float* HWY_RESTRICT invAreaPtr = grid.invArea.data();
    const float* HWY_RESTRICT wLapPtr = grid.wLap.data();
    float* HWY_RESTRICT outPtr = scratch.oceanTempScratch.data();

    const int nbOffsets[4] = {1, -1, N, -N};
    const int totalRows = NUM_FACES * N;
    const int32_t* HWY_RESTRICT nbIdxPtr = grid.neighborIdx.data();

    auto doOcnPerim = [&](int c) {
        if (lfPtr[c] > 0.5f) {
            outPtr[c] = 0.0f;
            return;
        }
        const float tsC = tsPtr[c];
        float lapT = 0.0f;
        for (int dir = 0; dir < 4; ++dir) {
            const int nb = nbIdxPtr[c * 4 + dir];
            if (lfPtr[nb] <= 0.5f) {
                const size_t eOff = static_cast<size_t>(dir) * S + static_cast<size_t>(c);
                lapT += wLapPtr[eOff] * (tsPtr[nb] - tsC);
            }
        }
        outPtr[c] = kOcnSafe * lapT * invAreaPtr[c];
    };

    ParallelRuntime::instance().parallelForRange(0, totalRows, 8, [&](int rBeg, int rEnd) {
        const V kZero = hn::Zero(d);
        const V kHalf = hn::Set(d, 0.5f);
        const V kOcn = hn::Set(d, kOcnSafe);

        for (int rowIdx = rBeg; rowIdx < rEnd; ++rowIdx) {
            const int f = rowIdx / N;
            const int j = rowIdx % N;
            const int rowBase = (f * N + j) * N;
            if (j == 0 || j == N - 1) {
                for (int i = 0; i < N; ++i) doOcnPerim(rowBase + i);
                continue;
            }
            doOcnPerim(rowBase);
            for (int i = 1; i < N - 1; i += iL) {
                const int rem = (N - 1) - i;
                const bool isFull = rem >= iL;
                const auto maskRem = hn::FirstN(d, static_cast<size_t>(rem));
                const int c = rowBase + i;

                const auto isOcean = hn::Le(hn::LoadU(d, lfPtr + c), kHalf);
                const V tsC = hn::LoadU(d, tsPtr + c);
                V lapT = kZero;

                for (int dir = 0; dir < 4; ++dir) {
                    const int nb = c + nbOffsets[dir];
                    const size_t eOff = static_cast<size_t>(dir) * S + static_cast<size_t>(c);
                    const auto nbOcean = hn::Le(hn::LoadU(d, lfPtr + nb), kHalf);
                    const V term = hn::Mul(hn::LoadU(d, wLapPtr + eOff), hn::Sub(hn::LoadU(d, tsPtr + nb), tsC));
                    lapT = hn::Add(lapT, hn::IfThenElseZero(nbOcean, term));
                }
                const V res = hn::IfThenElseZero(isOcean, hn::Mul(hn::Mul(kOcn, lapT), hn::LoadU(d, invAreaPtr + c)));
                if (isFull) hn::StoreU(res, d, outPtr + c);
                else hn::BlendedStore(res, maskRem, d, outPtr + c);
            }
            doOcnPerim(rowBase + (N - 1));
        }
    });
}

// =========================================================================
// Pass P2: Full 12-Level Moist Column Physics (Horizontally SIMD across L cols)
// =========================================================================
void StepColumnPhysicsImpl(
    const CubedSphereGridHwy& grid,
    NwpWorldState& world,
    NwpThreadScratch& scratch,
    float dtPhys
) {
    const hn::ScalableTag<float> d;
    using V = hn::Vec<decltype(d)>;
    const int iL = static_cast<int>(hn::Lanes(d));
    const int numCells = grid.numCells;
    const size_t S = static_cast<size_t>(grid.cellStride);

    const SunDirection sun = computeSunDirection(world.simTimeSec, world.params);
    const bool diurnalCycle = world.params.diurnalCycle;
    const float sunXf = static_cast<float>(sun.sunX);
    const float sunYf = static_cast<float>(sun.sunY);
    const float sunZf = static_cast<float>(sun.sunZ);
    const float sinDeclF = static_cast<float>(std::sin(sun.declRad));
    const float cosDeclF = static_cast<float>(std::cos(sun.declRad));
    const float solarConstF = static_cast<float>(world.params.solarConstant);
    const float hOceanBaseF = static_cast<float>(world.params.oceanMixedLayerM);
    const float hOceanStormF = std::max(hOceanBaseF, 42.0f);
    static constexpr float C_LAND_F = 7.5e5f;
    static constexpr float W_MAX_SOIL_F = 150.0f;

    const int numBlocks = (numCells + 15) / 16;
    ParallelRuntime::instance().parallelForRange(0, numBlocks, 16, [&](int bBeg, int bEnd) {
        const int cBeg = bBeg * 16;
        const int cEnd = std::min(numCells, bEnd * 16);

        const V kZero = hn::Zero(d);
        const V kHalf = hn::Set(d, 0.5f);
        const V kOne = hn::Set(d, 1.0f);
        const V kTwo = hn::Set(d, 2.0f);
        const V kThree = hn::Set(d, 3.0f);
        const V kTen = hn::Set(d, 10.0f);
        const V k1e6 = hn::Set(d, 1e-6f);
        const V k160 = hn::Set(d, 160.0f);
        const V k360 = hn::Set(d, 360.0f);
        const V k750 = hn::Set(d, 750.0f);
        const V kPRef = hn::Set(d, P_REF_F);
        const V kInvPRef = hn::Set(d, INV_P_REF_F);
        const V kRDry = hn::Set(d, R_DRY_F);
        const V kCpDry = hn::Set(d, CP_DRY_F);
        const V kKappa = hn::Set(d, KAPPA_F);
        const V kLv = hn::Set(d, L_VAPOR_F);
        const V kLvOverCp = hn::Set(d, static_cast<float>(L_VAPOR_D / CP_DRY_D));
        const V kLvOverRv = hn::Set(d, static_cast<float>(L_VAPOR_D / R_VAPOR_D));
        const V kGrav = hn::Set(d, NWP_GRAVITY_F);
        const V kInvGrav = hn::Set(d, static_cast<float>(1.0 / NWP_GRAVITY_D));
        const V kGravOverCp = hn::Set(d, static_cast<float>(NWP_GRAVITY_D / CP_DRY_D));
        const V kRDryOverG = hn::Set(d, static_cast<float>(R_DRY_D / NWP_GRAVITY_D));
        const V kSigmaSB = hn::Set(d, STEFAN_BOLTZMANN_F);
        const V k0608 = hn::Set(d, 0.608f);
        const V kDt = hn::Set(d, dtPhys);
        const V kInvDt = hn::Set(d, 1.0f / dtPhys);
        const V kAlphaMin = hn::Set(d, 1e-4f);
        const V kAlphaMax = hn::Set(d, 0.99f);
        const V kSunX = hn::Set(d, sunXf);
        const V kSunY = hn::Set(d, sunYf);
        const V kSunZ = hn::Set(d, sunZf);
        const V kSinDecl = hn::Set(d, sinDeclF);
        const V kCosDecl = hn::Set(d, std::max(1e-6f, cosDeclF));
        const V kS0 = hn::Set(d, solarConstF);
        const V kHOcnBase = hn::Set(d, hOceanBaseF);
        const V kHOcnStorm = hn::Set(d, hOceanStormF);
        const V kCLand = hn::Set(d, C_LAND_F);
        const V kWMax = hn::Set(d, W_MAX_SOIL_F);
        const V kRhoCpW = hn::Set(d, RHO_WATER_F * CP_WATER_F);
        const V k86400 = hn::Set(d, 86400.0f);

        alignas(64) float pHalf[NUM_HALF_LEVELS][16];
        alignas(64) float pMid[NUM_LEVELS][16];
        alignas(64) float dp[NUM_LEVELS][16];
        alignas(64) float lnRatio[NUM_LEVELS][16];
        alignas(64) float exner[NUM_LEVELS][16];
        alignas(64) float T[NUM_LEVELS][16];
        alignas(64) float q[NUM_LEVELS][16];
        alignas(64) float vx[NUM_LEVELS][16];
        alignas(64) float vy[NUM_LEVELS][16];
        alignas(64) float vz[NUM_LEVELS][16];
        alignas(64) float zMid[NUM_LEVELS][16];
        alignas(64) float cloudLvl[NUM_LEVELS][16];
        alignas(64) float trans[NUM_LEVELS][16];
        alignas(64) float planckB[NUM_LEVELS][16];
        alignas(64) float downLw[NUM_HALF_LEVELS][16];
        alignas(64) float upLw[NUM_HALF_LEVELS][16];
        alignas(64) float kDiffRate[NUM_LEVELS - 1][16];
        alignas(64) float thArr[NUM_LEVELS][16];
        alignas(64) float dThRad[NUM_LEVELS][16];
        alignas(64) float invB[NUM_LEVELS][16];
        alignas(64) float triC[NUM_LEVELS][16];
        alignas(64) float lMult[NUM_LEVELS][16];
        alignas(64) float tEnt[NUM_LEVELS][16];
        alignas(64) float qEnt[NUM_LEVELS][16];

        for (int c = cBeg; c < cEnd; c += iL) {
            const int rem = cEnd - c;
            const bool isFull = rem >= iL;
            const auto maskRem = hn::FirstN(d, static_cast<size_t>(rem));

            const V rx = hn::LoadU(d, grid.rx.data() + c);
            const V ry = hn::LoadU(d, grid.ry.data() + c);
            const V rz = hn::LoadU(d, grid.rz.data() + c);
            const V sinLat = hn::LoadU(d, grid.sinLat.data() + c);
            const V cosLat = hn::LoadU(d, grid.cosLat.data() + c);
            const V elev = hn::LoadU(d, world.elevM.data() + c);
            const V landFrac = hn::LoadU(d, world.landFrac.data() + c);
            const V baseAlbedo = hn::LoadU(d, world.albedoBase.data() + c);
            const V baseZ0 = hn::LoadU(d, world.roughnessZ0.data() + c);
            const auto isOcean = hn::Lt(landFrac, kHalf);

            const V ps = hn::LoadU(d, world.s0.ps.data() + c);
            const V invPs = hn::Div(kOne, ps);
            V Ts = hn::LoadU(d, world.Ts.data() + c);
            V ws = hn::LoadU(d, world.ws.data() + c);

            // Unpack 12-level column & cache lnRatio, pMid, dp, exner
            const V lnPsOverPref = hn::Log(d, hn::Mul(ps, kInvPRef));
            for (int k = 0; k < NUM_LEVELS; ++k) {
                const size_t off = static_cast<size_t>(k) * S + static_cast<size_t>(c);
                const V pTop = hn::MulAdd(hn::Set(d, HYBRID_B[k]), ps, hn::Mul(hn::Set(d, HYBRID_A[k]), kPRef));
                const V pBot = hn::MulAdd(hn::Set(d, HYBRID_B[k + 1]), ps, hn::Mul(hn::Set(d, HYBRID_A[k + 1]), kPRef));
                const V dpK = hn::Max(kTen, hn::Sub(pBot, pTop));
                const V lnR = hn::Log(d, hn::Div(pBot, hn::Max(kOne, pTop)));
                const V alpha = ClampVec(d, hn::NegMulAdd(hn::Div(pTop, dpK), lnR, kOne), kAlphaMin, kAlphaMax);
                const V lnPBot = (k == LEVEL_SFC) ? lnPsOverPref : hn::Log(d, hn::Mul(pBot, kInvPRef));
                const V lnPOverPref = hn::Sub(lnPBot, alpha);
                const V exK = hn::Exp(d, hn::Mul(kKappa, lnPOverPref));
                const V pMidK = hn::Mul(pBot, hn::Exp(d, hn::Neg(alpha)));

                hn::Store(pTop, d, pHalf[k]);
                hn::Store(pMidK, d, pMid[k]);
                hn::Store(dpK, d, dp[k]);
                hn::Store(lnR, d, lnRatio[k]);
                hn::Store(exK, d, exner[k]);

                hn::Store(hn::LoadU(d, world.s0.vx.data() + off), d, vx[k]);
                hn::Store(hn::LoadU(d, world.s0.vy.data() + off), d, vy[k]);
                hn::Store(hn::LoadU(d, world.s0.vz.data() + off), d, vz[k]);
                const V thInit = hn::LoadU(d, world.s0.theta.data() + off);
                const V tK = ClampVec(d, hn::Mul(thInit, exK), k160, k360);
                const V qK = hn::Max(kZero, hn::LoadU(d, world.s0.q.data() + off));
                hn::Store(thInit, d, thArr[k]);
                hn::Store(tK, d, T[k]);
                hn::Store(qK, d, q[k]);
            }
            hn::Store(ps, d, pHalf[NUM_LEVELS]);

            // Hydrostatic heights AGL zMid[k] (bottom-up, reusing cached lnRatio[k])
            V zHalf = kZero;
            for (int k = LEVEL_SFC; k >= 0; --k) {
                const V Tv = hn::Mul(hn::Load(d, T[k]), hn::MulAdd(k0608, hn::Load(d, q[k]), kOne));
                const V dZ = hn::Mul(hn::Mul(kRDryOverG, Tv), hn::Load(d, lnRatio[k]));
                hn::Store(hn::MulAdd(kHalf, dZ, zHalf), d, zMid[k]);
                zHalf = hn::Add(zHalf, dZ);
            }

            // Diagnostic layer clouds (smooth RH curve + omega modulation + anvil memory)
            hn::Store(kZero, d, cloudLvl[0]);
            hn::Store(kZero, d, cloudLvl[1]);
            for (int k = 2; k < NUM_LEVELS; ++k) {
                const size_t off = static_cast<size_t>(k) * S + static_cast<size_t>(c);
                const V qs = SatSpecHumidityVec(d, hn::Load(d, T[k]), hn::Load(d, pMid[k]));
                const V rh = hn::Div(hn::Load(d, q[k]), hn::Max(k1e6, qs));
                const V omK = hn::LoadU(d, world.omega.data() + off);

                const float rhCritF = (k <= 4) ? 0.70f : (k <= 8) ? 0.76f : (k <= 10) ? 0.82f : 0.94f;
                const V rhCloud = ClampVec(d, hn::Mul(hn::Sub(rh, hn::Set(d, rhCritF)), hn::Set(d, 1.0f / (1.0f - rhCritF))), kZero, kOne);
                const V baseCf = hn::Mul(rhCloud, hn::Sqrt(rhCloud));

                V cf;
                if (k <= 4) {
                    const V liftH = ClampVec(d, hn::Mul(hn::Sub(hn::Set(d, 0.015f), omK), hn::Set(d, 1.0f / 0.045f)), kZero, kOne);
                    const V sLiftH = hn::Mul(hn::Mul(liftH, liftH), hn::NegMulAdd(kTwo, liftH, kThree));
                    const V dynH = hn::MulAdd(hn::Set(d, 0.72f), sLiftH, hn::Set(d, 0.28f));
                    const V prevC = ClampVec(d, hn::LoadU(d, world.cloud.data() + off), kZero, kOne);
                    cf = hn::Max(hn::Min(kOne, hn::Mul(baseCf, dynH)), hn::Mul(hn::Set(d, 0.60f), prevC));
                } else {
                    const V liftM = ClampVec(d, hn::Mul(hn::Sub(hn::Set(d, 0.035f), omK), hn::Set(d, 1.0f / 0.095f)), kZero, kOne);
                    const V sLiftM = hn::Mul(hn::Mul(liftM, liftM), hn::NegMulAdd(kTwo, liftM, kThree));
                    const float df = (k >= 9) ? 0.07f : 0.03f;
                    const V dynM = hn::MulAdd(hn::Set(d, 1.0f - df), sLiftM, hn::Set(d, df));
                    cf = hn::Min(kOne, hn::Mul(baseCf, dynM));
                }
                hn::Store(cf, d, cloudLvl[k]);
            }

            V cloudHigh = hn::Max(hn::Load(d, cloudLvl[2]), hn::Max(hn::Load(d, cloudLvl[3]), hn::Load(d, cloudLvl[4])));
            V cloudMid = hn::Max(hn::Max(hn::Load(d, cloudLvl[5]), hn::Load(d, cloudLvl[6])),
                                 hn::Max(hn::Load(d, cloudLvl[7]), hn::Load(d, cloudLvl[8])));
            V cloudLow = hn::Max(hn::Load(d, cloudLvl[9]), hn::Max(hn::Load(d, cloudLvl[10]), hn::Load(d, cloudLvl[11])));

            // --- 1. Insolation (24h rotating sun OR diurnal-mean) & Albedo ---
            V cosZ;
            if (diurnalCycle) {
                cosZ = hn::Max(kZero, hn::MulAdd(rx, kSunX, hn::MulAdd(ry, kSunY, hn::Mul(rz, kSunZ))));
            } else {
                const V tanProd = hn::Neg(hn::Mul(hn::Div(sinLat, cosLat), hn::Div(kSinDecl, kCosDecl)));
                const V cosH0 = ClampVec(d, tanProd, hn::Set(d, -1.0f), kOne);
                const V H0 = hn::Acos(d, cosH0);
                const V num = hn::MulAdd(hn::Mul(H0, sinLat), kSinDecl, hn::Mul(hn::Mul(cosLat, kCosDecl), hn::Sin(d, H0)));
                cosZ = hn::Max(kZero, hn::Mul(num, hn::Set(d, static_cast<float>(1.0 / PI_D))));
            }
            const V sToa = hn::Mul(kS0, cosZ);

            const V iceFrac = ClampVec(d, hn::Mul(hn::Sub(hn::Set(d, 271.5f), Ts), hn::Set(d, 1.0f / 4.5f)), kZero, kOne);
            const V albOcean = hn::MulAdd(iceFrac, hn::Sub(hn::Set(d, 0.50f), baseAlbedo), baseAlbedo);
            const V snowFrac = ClampVec(d, hn::Mul(hn::Sub(hn::Set(d, 271.0f), Ts), hn::Set(d, 1.0f / 6.0f)), kZero, kOne);
            const V albLand = hn::Max(baseAlbedo, hn::MulAdd(snowFrac, hn::Sub(hn::Set(d, 0.55f), baseAlbedo), baseAlbedo));
            const V albedoSfc = hn::IfThenElse(isOcean, albOcean, albLand);

            // --- 2. Interactive 2-Stream SW & Layer-by-Layer Water-Vapor + Cloud LW Radiation ---
            const V cloudSwEff = hn::Sub(kOne,
                hn::Mul(hn::NegMulAdd(hn::Set(d, 0.90f), cloudLow, kOne),
                hn::Mul(hn::NegMulAdd(hn::Set(d, 0.78f), cloudMid, kOne),
                        hn::NegMulAdd(hn::Set(d, 0.52f), cloudHigh, kOne))));
            const V atmReflect = hn::MulAdd(hn::Set(d, 0.37f), cloudSwEff, hn::Set(d, 0.08f));
            const V swTop = hn::Mul(sToa, hn::Sub(kOne, atmReflect));
            const V kNegTauSw0 = hn::Set(d, -0.22f);

            V swPrev = swTop;
            for (int k = 0; k < NUM_LEVELS; ++k) {
                const V sigBot = hn::Mul(hn::Load(d, pHalf[k + 1]), invPs);
                const V swBot = hn::Mul(swTop, hn::Exp(d, hn::Mul(kNegTauSw0, hn::Mul(sigBot, sigBot))));
                const V dTSw = hn::Mul(kDt, hn::Mul(hn::Div(kGravOverCp, hn::Load(d, dp[k])), hn::Sub(swPrev, swBot)));
                hn::Store(hn::Add(hn::Load(d, T[k]), dTSw), d, T[k]);
                hn::Store(hn::Div(dTSw, hn::Load(d, exner[k])), d, dThRad[k]);
                swPrev = swBot;
            }
            const V swSfcAbsorbed = hn::Mul(hn::Sub(kOne, albedoSfc), swPrev);

            // Precompute LW optical depth, transmittance exp(-dTau) & Planck B = sigma*T^4 ONCE for both sweeps!
            for (int k = 0; k < NUM_LEVELS; ++k) {
                const V dpK = hn::Load(d, dp[k]);
                const V sigMid = hn::Mul(hn::Load(d, pMid[k]), invPs);
                const V dSig = hn::Mul(dpK, invPs);
                const V sig3 = hn::Mul(sigMid, hn::Mul(sigMid, sigMid));
                const V dTauDry = hn::Mul(hn::Add(hn::Set(d, 0.76f), sig3), dSig);
                const V wLayer = hn::Mul(hn::Mul(hn::Load(d, q[k]), dpK), kInvGrav);
                const V dTauWv = hn::Mul(hn::Mul(hn::Set(d, 0.072f), wLayer), hn::MulAdd(hn::Set(d, 1.45f), sigMid, hn::Set(d, 0.55f)));
                const V dTauCld = (k >= 2 && k <= 10) ? hn::Mul(hn::Set(d, 1.25f), hn::Load(d, cloudLvl[k])) : kZero;
                const V dTau = ClampVec(d, hn::Add(hn::Add(dTauDry, dTauWv), dTauCld), kZero, hn::Set(d, 6.0f));

                const V tK = hn::Load(d, T[k]);
                const V tk2 = hn::Mul(tK, tK);
                hn::Store(hn::Exp(d, hn::Neg(dTau)), d, trans[k]);
                hn::Store(hn::Mul(kSigmaSB, hn::Mul(tk2, tk2)), d, planckB[k]);
            }

            // Downward LW sweep (TOA -> surface)
            hn::Store(kZero, d, downLw[0]);
            for (int k = 0; k < NUM_LEVELS; ++k) {
                const V tr = hn::Load(d, trans[k]);
                const V B = hn::Load(d, planckB[k]);
                hn::Store(hn::MulAdd(hn::Load(d, downLw[k]), tr, hn::Mul(B, hn::Sub(kOne, tr))), d, downLw[k + 1]);
            }
            // Upward LW sweep (surface -> TOA)
            const V ts2 = hn::Mul(Ts, Ts);
            hn::Store(hn::Mul(kSigmaSB, hn::Mul(ts2, ts2)), d, upLw[NUM_LEVELS]);
            for (int k = LEVEL_SFC; k >= 0; --k) {
                const V tr = hn::Load(d, trans[k]);
                const V B = hn::Load(d, planckB[k]);
                hn::Store(hn::MulAdd(hn::Load(d, upLw[k + 1]), tr, hn::Mul(B, hn::Sub(kOne, tr))), d, upLw[k]);
            }
            for (int k = 0; k < NUM_LEVELS; ++k) {
                const V netRad = hn::Add(hn::Sub(hn::Load(d, upLw[k + 1]), hn::Load(d, upLw[k])),
                                         hn::Sub(hn::Load(d, downLw[k]), hn::Load(d, downLw[k + 1])));
                const V dT = hn::Mul(hn::Mul(kDt, hn::Div(kGravOverCp, hn::Load(d, dp[k]))), netRad);
                const V tOld = hn::Load(d, T[k]);
                const V tUnclamped = hn::Add(tOld, dT);
                const V tNew = ClampVec(d, tUnclamped, k160, k360);
                const V dTAct = hn::IfThenElse(hn::Eq(tNew, tUnclamped), dT, hn::Sub(tNew, tOld));
                hn::Store(tNew, d, T[k]);
                hn::Store(hn::Add(hn::Load(d, dThRad[k]), hn::Div(dTAct, hn::Load(d, exner[k]))), d, dThRad[k]);
            }

            // --- 3. Charnock/WISHE Surface Fluxes & Shared-LU 12-Level Implicit Thomas PBL ---
            const V zSfc = hn::Max(hn::Set(d, 35.0f), hn::Load(d, zMid[LEVEL_SFC]));
            const V vxS = hn::Load(d, vx[LEVEL_SFC]);
            const V vyS = hn::Load(d, vy[LEVEL_SFC]);
            const V vzS = hn::Load(d, vz[LEVEL_SFC]);
            const V vSfcSq = hn::MulAdd(vxS, vxS, hn::MulAdd(vyS, vyS, hn::Mul(vzS, vzS)));
            const V vSfcMag = hn::Sqrt(vSfcSq);
            const V vEffSq = hn::Add(vSfcSq, hn::Set(d, 2.25f));
            const V vEff = hn::Sqrt(vEffSq);

            const V z0Ocean = ClampVec(d, hn::MulAdd(hn::Set(d, 2.4e-6f), vSfcSq, hn::Set(d, 0.00012f)),
                                       hn::Set(d, 0.00012f), hn::Set(d, 0.0016f));
            const V z0 = hn::IfThenElse(isOcean, z0Ocean, baseZ0);
            const V lnZ = hn::Log(d, hn::Div(zSfc, z0));
            const V k04 = hn::Set(d, 0.4f);
            const V cdNeutral = hn::Mul(hn::Div(k04, lnZ), hn::Div(k04, lnZ));

            const V exnerSfc = hn::Exp(d, hn::Mul(kKappa, lnPsOverPref));
            const V tSfcAir = hn::Load(d, T[LEVEL_SFC]);
            const V qSfcAir = hn::Load(d, q[LEVEL_SFC]);
            const V thSfcAir = hn::Add(hn::Load(d, thArr[LEVEL_SFC]), hn::Load(d, dThRad[LEVEL_SFC]));
            const V thGround = hn::Div(Ts, exnerSfc);
            const V qSatSfc = SatSpecHumidityVec(d, Ts, ps);
            const V thvAir = hn::Mul(thSfcAir, hn::MulAdd(k0608, qSfcAir, kOne));
            const V thvGround = hn::Mul(thGround, hn::MulAdd(k0608, qSatSfc, kOne));
            const V riBulk = hn::Mul(
                hn::Div(hn::Mul(kGrav, zSfc), hn::Max(hn::Set(d, 200.0f), thvAir)),
                hn::Div(hn::Sub(thvAir, thvGround), vEffSq));

            const auto unstable = hn::Lt(riBulk, kZero);
            const V absRi = hn::Max(kZero, hn::Neg(riBulk));
            const V sqrtAbsRi = hn::Sqrt(absRi);
            const V denomUnst = hn::MulAdd(kThree, sqrtAbsRi, kOne);
            const V sDragU = hn::Min(hn::Set(d, 1.55f), hn::Add(kOne, hn::Div(hn::Mul(hn::Set(d, 3.2f), absRi), denomUnst)));
            const V sHeatU = hn::Min(hn::Set(d, 2.10f), hn::Add(kOne, hn::Div(hn::Mul(hn::Set(d, 4.8f), absRi), denomUnst)));
            const V dStab = hn::MulAdd(hn::Set(d, 5.0f), hn::Max(kZero, riBulk), kOne);
            const V sFacStab = hn::Max(hn::Set(d, 0.15f), hn::Div(kOne, hn::Mul(dStab, dStab)));

            const V stabDrag = hn::IfThenElse(unstable, sDragU, sFacStab);
            const V stabHeat = hn::IfThenElse(unstable, sHeatU, sFacStab);
            const V cDrag = hn::Mul(cdNeutral, stabDrag);

            const V lnZh = hn::Add(lnZ, hn::Set(d, 2.302585f));
            const V cdHeatLand = hn::Mul(hn::Div(k04, lnZh), hn::Div(k04, lnZh));
            const V cHeatLand = hn::Min(hn::Set(d, 0.025f), hn::Mul(cdHeatLand, stabHeat));

            const V spT = ClampVec(d, hn::Mul(hn::Sub(vSfcMag, hn::Set(d, 12.0f)), hn::Set(d, 1.0f / 14.0f)), kZero, kOne);
            const V sprayBoost = hn::Mul(hn::Mul(spT, spT), hn::NegMulAdd(kTwo, spT, kThree));
            const V ckRatio = hn::MulAdd(hn::Set(d, 0.22f), sprayBoost, hn::Set(d, 1.12f));
            const V cHeatOcean = hn::Min(hn::Set(d, 0.025f), hn::Mul(hn::Mul(ckRatio, cdNeutral), stabHeat));
            const V cHeat = hn::IfThenElse(isOcean, cHeatOcean, cHeatLand);

            const V rhoSfc = hn::Div(ps, hn::Mul(kRDry, hn::Max(hn::Set(d, 200.0f), hn::Mul(tSfcAir, hn::MulAdd(k0608, qSfcAir, kOne)))));
            const V evapBeta = hn::IfThenElse(isOcean, kOne,
                ClampVec(d, hn::Mul(ws, hn::Set(d, 1.0f / (0.45f * W_MAX_SOIL_F))), hn::Set(d, 0.05f), kOne));

            const V massSfc = hn::Mul(hn::Load(d, dp[LEVEL_SFC]), kInvGrav);
            const V rhoVOverM = hn::Div(hn::Mul(rhoSfc, vEff), massSfc);
            const V dragRate = hn::Mul(rhoVOverM, cDrag);
            const V heatRate = hn::Mul(rhoVOverM, cHeat);
            const V evapRate = hn::Mul(heatRate, evapBeta);

            // Vertical eddy diffusivity Kz at interior interfaces k = 0..10
            for (int k = 0; k < LEVEL_SFC; ++k) {
                const V zUp = hn::Load(d, zMid[k]);
                const V zDn = hn::Load(d, zMid[k + 1]);
                const V dz = hn::Max(hn::Set(d, 80.0f), hn::Sub(zUp, zDn));
                const V invDz = hn::Div(kOne, dz);
                const V zInt = hn::Mul(kHalf, hn::Add(zUp, zDn));

                const V dVx = hn::Sub(hn::Load(d, vx[k]), hn::Load(d, vx[k + 1]));
                const V dVy = hn::Sub(hn::Load(d, vy[k]), hn::Load(d, vy[k + 1]));
                const V dVz = hn::Sub(hn::Load(d, vz[k]), hn::Load(d, vz[k + 1]));
                const V shearSq = hn::Mul(hn::MulAdd(dVx, dVx, hn::MulAdd(dVy, dVy, hn::Mul(dVz, dVz))), hn::Mul(invDz, invDz));

                const V th0Up = hn::Load(d, thArr[k]);
                const V th0Dn = hn::Load(d, thArr[k + 1]);
                const V dThRUp = hn::Load(d, dThRad[k]);
                const V dThRDn = hn::Load(d, dThRad[k + 1]);
                const V thUp = hn::Add(th0Up, dThRUp);
                const V thDn = hn::Add(th0Dn, dThRDn);
                const V qUp  = hn::Load(d, q[k]);
                const V qDn  = hn::Load(d, q[k + 1]);
                const V thvUp = hn::Mul(thUp, hn::MulAdd(k0608, qUp, kOne));
                const V thvDn = hn::Mul(thDn, hn::MulAdd(k0608, qDn, kOne));
                const V dThExact = hn::Add(hn::Sub(th0Up, th0Dn), hn::Sub(dThRUp, dThRDn));
                const V dThv  = hn::MulAdd(k0608, hn::Sub(hn::Mul(thUp, qUp), hn::Mul(thDn, qDn)), dThExact);
                const V nSq = hn::Mul(hn::Mul(hn::Div(kGrav, hn::Max(hn::Set(d, 200.0f), hn::Mul(kHalf, hn::Add(thvUp, thvDn)))),
                                              dThv), invDz);
                const V ri = hn::Div(nSq, hn::Max(k1e6, shearSq));

                const V lMax = hn::Mul(hn::Set(d, 150.0f), hn::Exp(d, hn::Mul(zInt, hn::Set(d, -1.0f / 2000.0f))));
                const V kz04 = hn::Mul(k04, zInt);
                const V lMix = hn::Div(kz04, hn::Add(kOne, hn::Div(kz04, hn::Max(hn::Set(d, 5.0f), lMax))));

                const V fRiUnst = hn::Min(hn::Set(d, 4.0f), hn::NegMulAdd(hn::Set(d, 12.0f), ri, kOne));
                const V oneMinus4Ri = hn::Max(kZero, hn::NegMulAdd(hn::Set(d, 4.0f), ri, kOne));
                const V fRiStab = hn::Mul(oneMinus4Ri, oneMinus4Ri);
                const V fRi = hn::IfThenElse(hn::Lt(ri, kZero), fRiUnst, fRiStab);

                const V kzBg = hn::MulAdd(hn::Set(d, 0.24f), hn::Exp(d, hn::Mul(zInt, hn::Set(d, -1.0f / 1800.0f))), hn::Set(d, 0.06f));
                const V Kz = hn::Min(hn::Set(d, 120.0f),
                    hn::MulAdd(hn::Mul(hn::Mul(lMix, lMix), hn::Sqrt(hn::Add(shearSq, k1e6))), fRi, kzBg));
                const V rhoInt = hn::Div(hn::Load(d, pHalf[k + 1]),
                    hn::Mul(kRDry, hn::Max(hn::Set(d, 200.0f), hn::Mul(kHalf, hn::Add(hn::Load(d, T[k]), hn::Load(d, T[k + 1]))))));
                hn::Store(hn::Mul(hn::Mul(rhoInt, Kz), invDz), d, kDiffRate[k]);
            }

            // Shared LU factorization for vx, vy, vz (factored ONCE, solved 3x!)
            FactorTridiag12(d, dp, kDiffRate, dtPhys, dragRate, invB, triC, lMult);
            SolveFactoredTridiag12(d, vx, invB, triC, lMult, kZero);
            SolveFactoredTridiag12(d, vy, invB, triC, lMult, kZero);
            SolveFactoredTridiag12(d, vz, invB, triC, lMult, kZero);
            for (int k = 0; k < NUM_LEVELS; ++k) {
                V x = hn::Load(d, vx[k]), y = hn::Load(d, vy[k]), z = hn::Load(d, vz[k]);
                const V vr = hn::MulAdd(x, rx, hn::MulAdd(y, ry, hn::Mul(z, rz)));
                hn::Store(hn::NegMulAdd(vr, rx, x), d, vx[k]);
                hn::Store(hn::NegMulAdd(vr, ry, y), d, vy[k]);
                hn::Store(hn::NegMulAdd(vr, rz, z), d, vz[k]);
            }

            // Implicit PBL for potential temperature theta
            for (int k = 0; k < NUM_LEVELS; ++k) {
                hn::Store(hn::Add(hn::Load(d, thArr[k]), hn::Load(d, dThRad[k])), d, thArr[k]);
            }
            FactorTridiag12(d, dp, kDiffRate, dtPhys, heatRate, invB, triC, lMult);
            SolveFactoredTridiag12(d, thArr, invB, triC, lMult, hn::Mul(hn::Mul(kDt, heatRate), thGround));
            for (int k = 0; k < NUM_LEVELS; ++k) {
                hn::Store(ClampVec(d, hn::Mul(hn::Load(d, thArr[k]), hn::Load(d, exner[k])), k160, k360), d, T[k]);
            }
            const V shFlux = hn::Mul(hn::Mul(kCpDry, massSfc),
                hn::Mul(heatRate, hn::Mul(hn::Sub(thGround, hn::Load(d, thArr[LEVEL_SFC])), exnerSfc)));

            // Implicit PBL for specific humidity q
            FactorTridiag12(d, dp, kDiffRate, dtPhys, evapRate, invB, triC, lMult);
            SolveFactoredTridiag12(d, q, invB, triC, lMult, hn::Mul(hn::Mul(kDt, evapRate), qSatSfc));
            for (int k = 0; k < NUM_LEVELS; ++k) {
                hn::Store(hn::Max(kZero, hn::Load(d, q[k])), d, q[k]);
            }
            const V evapMassFlux = hn::Mul(hn::Mul(massSfc, evapRate), hn::Sub(qSatSfc, hn::Load(d, q[LEVEL_SFC])));
            const V lhFlux = hn::Mul(kLv, evapMassFlux);

            // --- 4. Large-Scale Grid Condensation (2-step Newton saturation adjustment) ---
            V precipLs = kZero;
            for (int k = 0; k < NUM_LEVELS; ++k) {
                V tk = hn::Load(d, T[k]);
                V qk = hn::Load(d, q[k]);
                const V pm = hn::Load(d, pMid[k]);
                V qs = SatSpecHumidityVec(d, tk, pm);
                if (!hn::AllFalse(d, hn::Gt(qk, qs))) {
                    const V massOverDt = hn::Mul(hn::Mul(hn::Load(d, dp[k]), kInvGrav), kInvDt);
                    for (int it = 0; it < 2; ++it) {
                        if (it > 0) qs = SatSpecHumidityVec(d, tk, pm);
                        const auto sup = hn::Gt(qk, qs);
                        if (hn::AllFalse(d, sup)) break;
                        const V dqsDT = hn::Div(hn::Mul(kLvOverRv, qs), hn::Mul(tk, tk));
                        const V dq = hn::IfThenElseZero(sup, hn::Div(hn::Sub(qk, qs), hn::MulAdd(kLvOverCp, dqsDT, kOne)));
                        qk = hn::Sub(qk, dq);
                        tk = hn::MulAdd(kLvOverCp, dq, tk);
                        precipLs = hn::MulAdd(dq, massOverDt, precipLs);
                    }
                    hn::Store(tk, d, T[k]);
                    hn::Store(qk, d, q[k]);
                }
            }

            // --- 5a. Undiluted Exact-LCL Parcel Lift (Diagnostic CAPE / CIN) ---
            V tUndil = hn::Load(d, T[LEVEL_SFC]);
            V qUndil = hn::Load(d, q[LEVEL_SFC]);
            V cape = kZero;
            V cinRaw = kZero;
            auto hasPosBuoy = hn::MaskFalse(d);

            for (int k = LEVEL_SFC - 1; k >= 1; --k) {
                V tL, qL;
                LiftParcelStepVec(d, tUndil, qUndil, hn::Load(d, pMid[k + 1]), hn::Load(d, pMid[k]), tL, qL);
                tUndil = tL;
                qUndil = qL;
                const V tvP = hn::Mul(tUndil, hn::MulAdd(k0608, qUndil, kOne));
                const V tvE = hn::Mul(hn::Load(d, T[k]), hn::MulAdd(k0608, hn::Load(d, q[k]), kOne));
                const V buoy = hn::Mul(hn::Mul(kRDry, hn::Sub(tvP, tvE)), hn::Load(d, lnRatio[k]));
                const auto pos = hn::Gt(buoy, kZero);
                cape = hn::Add(cape, hn::IfThenElseZero(pos, buoy));
                cinRaw = hn::Add(cinRaw, hn::IfThenElseZero(hn::Not(hn::Or(pos, hasPosBuoy)), hn::Neg(buoy)));
                hasPosBuoy = hn::Or(hasPosBuoy, pos);
            }
            const V cin = hn::IfThenElseZero(hasPosBuoy, cinRaw);

            // --- 5b. Entraining Plume Lift (adaptive shielding in humid ascending cores) ---
            const V om500 = hn::LoadU(d, world.omega.data() + static_cast<size_t>(LEVEL_500) * S + static_cast<size_t>(c));
            const V om700 = hn::LoadU(d, world.omega.data() + static_cast<size_t>(LEVEL_700) * S + static_cast<size_t>(c));
            const V omegaMid = hn::Mul(kHalf, hn::Add(om500, om700));
            const V rh500 = hn::Div(hn::Load(d, q[LEVEL_500]), hn::Max(k1e6, SatSpecHumidityVec(d, hn::Load(d, T[LEVEL_500]), hn::Load(d, pMid[LEVEL_500]))));
            const V rh700 = hn::Div(hn::Load(d, q[LEVEL_700]), hn::Max(k1e6, SatSpecHumidityVec(d, hn::Load(d, T[LEVEL_700]), hn::Load(d, pMid[LEVEL_700]))));
            const V rhMid = hn::Mul(kHalf, hn::Add(rh500, rh700));
            const V shHum = ClampVec(d, hn::Mul(hn::Sub(rhMid, hn::Set(d, 0.58f)), hn::Set(d, 1.0f / 0.28f)), kZero, kOne);
            const V shLift = ClampVec(d, hn::Mul(hn::Sub(hn::Neg(omegaMid), hn::Set(d, 0.005f)), hn::Set(d, 1.0f / 0.075f)), kZero, kOne);
            const V epsEnt = hn::NegMulAdd(hn::Set(d, 0.07e-3f), hn::Mul(shHum, shLift), hn::Set(d, 0.18e-3f));

            hn::Store(hn::Load(d, T[LEVEL_SFC]), d, tEnt[LEVEL_SFC]);
            hn::Store(hn::Load(d, q[LEVEL_SFC]), d, qEnt[LEVEL_SFC]);
            V capeEnt = kZero;
            V cinEntRaw = kZero;
            auto hasEntPos = hn::MaskFalse(d);
            auto stillAlive = hn::Not(hn::MaskFalse(d));
            V lnbEntV = hn::Set(d, static_cast<float>(LEVEL_SFC));

            for (int k = LEVEL_SFC - 1; k >= 1; --k) {
                if (hn::AllFalse(d, stillAlive)) {
                    hn::Store(hn::Load(d, T[k]), d, tEnt[k]);
                    hn::Store(hn::Load(d, q[k]), d, qEnt[k]);
                    continue;
                }
                V tLift, qLift;
                LiftParcelStepVec(d, hn::Load(d, tEnt[k + 1]), hn::Load(d, qEnt[k + 1]),
                                  hn::Load(d, pMid[k + 1]), hn::Load(d, pMid[k]), tLift, qLift);
                const V dz = hn::Max(hn::Set(d, 80.0f), hn::Sub(hn::Load(d, zMid[k]), hn::Load(d, zMid[k + 1])));
                const V lam = hn::Sub(kOne, hn::Exp(d, hn::Neg(hn::Mul(epsEnt, dz))));
                const V oneMinusLam = hn::Sub(kOne, lam);
                const V tEnv = hn::Load(d, T[k]);
                const V qEnv = hn::Load(d, q[k]);
                V tMix = hn::MulAdd(oneMinusLam, tLift, hn::Mul(lam, tEnv));
                V qMix = hn::MulAdd(oneMinusLam, qLift, hn::Mul(lam, qEnv));
                const V qsMix = SatSpecHumidityVec(d, tMix, hn::Load(d, pMid[k]));
                const auto mixSup = hn::Gt(qMix, qsMix);
                if (!hn::AllFalse(d, mixSup)) {
                    const V dqsDT = hn::Div(hn::Mul(kLvOverRv, qsMix), hn::Mul(tMix, tMix));
                    const V dq = hn::IfThenElseZero(mixSup, hn::Div(hn::Sub(qMix, qsMix), hn::MulAdd(kLvOverCp, dqsDT, kOne)));
                    qMix = hn::Sub(qMix, dq);
                    tMix = hn::MulAdd(kLvOverCp, dq, tMix);
                }
                hn::Store(tMix, d, tEnt[k]);
                hn::Store(qMix, d, qEnt[k]);

                const V tvP = hn::Mul(tMix, hn::MulAdd(k0608, qMix, kOne));
                const V tvE = hn::Mul(tEnv, hn::MulAdd(k0608, qEnv, kOne));
                const V buoy = hn::Mul(hn::Mul(kRDry, hn::Sub(tvP, tvE)), hn::Load(d, lnRatio[k]));

                const auto pos = hn::And(stillAlive, hn::Gt(buoy, kZero));
                const auto cinAdd = hn::AndNot(hn::Or(pos, hasEntPos), stillAlive);
                const auto stopNow = hn::And(stillAlive, hn::And(hasEntPos, hn::AndNot(pos, hn::Lt(buoy, hn::Set(d, -15.0f)))));

                capeEnt = hn::Add(capeEnt, hn::IfThenElseZero(pos, buoy));
                cinEntRaw = hn::Add(cinEntRaw, hn::IfThenElseZero(cinAdd, hn::Neg(buoy)));
                lnbEntV = hn::IfThenElse(pos, hn::Set(d, static_cast<float>(k)), lnbEntV);
                hasEntPos = hn::Or(hasEntPos, pos);
                stillAlive = hn::AndNot(stopNow, stillAlive);
            }
            const V cinEnt = hn::IfThenElse(hasEntPos, cinEntRaw, hn::Set(d, 9999.0f));

            // --- 5c. Deep Precipitating Convection vs. Trade-Inversion-Capped Shallow Cumulus ---
            V precipConv = kZero;
            auto didDeep = hn::MaskFalse(d);
            const auto deepCand = hn::And(hn::Gt(capeEnt, hn::Set(d, 35.0f)),
                                  hn::And(hn::Le(lnbEntV, hn::Set(d, 5.0f)),
                                          hn::Lt(cinEnt, hn::Set(d, 110.0f))));

            if (!hn::AllFalse(d, deepCand)) {
                const V cinGate = hn::Exp(d, hn::Mul(cinEnt, hn::Set(d, -1.0f / 45.0f)));
                const V coreT = ClampVec(d, hn::Mul(hn::Sub(hn::Neg(omegaMid), hn::Set(d, 0.01f)), hn::Set(d, 1.0f / 0.11f)), kZero, kOne);
                const V coreFrac = hn::Mul(hn::Mul(coreT, coreT), hn::NegMulAdd(kTwo, coreT, kThree));
                const V tauDeep = hn::NegMulAdd(hn::Set(d, 6300.0f), coreFrac, hn::Set(d, 10800.0f));
                const V alphaDeep = hn::Mul(hn::Sub(kOne, hn::Exp(d, hn::Neg(hn::Div(kDt, tauDeep)))), cinGate);

                V posQ = kZero, negQ = kZero, sumCpMw = kZero;
                for (int k = 1; k < LEVEL_SFC; ++k) {
                    const auto actK = hn::And(deepCand, hn::Ge(hn::Set(d, static_cast<float>(k)), lnbEntV));
                    if (hn::AllFalse(d, actK)) continue;
                    const V mK = hn::Mul(hn::Load(d, dp[k]), kInvGrav);
                    const float rhAmbF = (k <= 4) ? 0.78f : (k <= 8) ? 0.80f : 0.83f;
                    const V rhTarget = hn::MulAdd(hn::Set(d, 0.92f - rhAmbF), coreFrac, hn::Set(d, rhAmbF));
                    const V qTgt = hn::Mul(rhTarget, SatSpecHumidityVec(d, hn::Load(d, T[k]), hn::Load(d, pMid[k])));
                    const V eDiff = hn::Mul(kLv, hn::Mul(hn::Sub(hn::Load(d, q[k]), qTgt), mK));
                    const auto posE = hn::Ge(eDiff, kZero);
                    posQ = hn::Add(posQ, hn::IfThenElseZero(hn::And(actK, posE), eDiff));
                    negQ = hn::Add(negQ, hn::IfThenElseZero(hn::AndNot(posE, actK), hn::Neg(eDiff)));

                    const V dTBuoy = hn::Max(kZero, hn::Sub(hn::Load(d, tEnt[k]), hn::Load(d, T[k])));
                    const V topBoost = hn::MulAdd(hn::Set(d, 0.65f), hn::Max(kZero, hn::NegMulAdd(hn::Load(d, pMid[k]), invPs, kOne)), kOne);
                    const V wk = hn::MulAdd(dTBuoy, topBoost, hn::Set(d, k <= 7 ? 0.15f : 0.05f));
                    sumCpMw = hn::Add(sumCpMw, hn::IfThenElseZero(actK, hn::Mul(hn::Mul(kCpDry, mK), wk)));
                }

                const V mSfcC = hn::Mul(hn::Load(d, dp[LEVEL_SFC]), kInvGrav);
                const V rhSfcTgt = hn::MulAdd(hn::Set(d, 0.08f), coreFrac, hn::Set(d, 0.84f));
                const V qTgtSfc = hn::Mul(rhSfcTgt, SatSpecHumidityVec(d, hn::Load(d, T[LEVEL_SFC]), hn::Load(d, pMid[LEVEL_SFC])));
                const V dqSfcEx = hn::Max(kZero, hn::Sub(hn::Load(d, q[LEVEL_SFC]), qTgtSfc));
                const V sfcExpFrac = hn::Set(d, 0.60f);
                const V dESfcRate = hn::Mul(sfcExpFrac, hn::Mul(kLv, hn::Mul(dqSfcEx, mSfcC)));
                const V posQTot = hn::Add(posQ, dESfcRate);

                const V detrainScale = hn::IfThenElseZero(hn::Gt(negQ, k1e6),
                    hn::Min(kOne, hn::Div(hn::Mul(hn::Set(d, 0.40f), posQTot), hn::Max(k1e6, negQ))));
                const V deltaQTot = hn::NegMulAdd(detrainScale, negQ, posQTot);

                didDeep = hn::And(deepCand, hn::And(hn::Gt(deltaQTot, kZero), hn::Gt(sumCpMw, kZero)));
                if (!hn::AllFalse(d, didDeep)) {
                    const V safeSum = hn::Max(k1e6, sumCpMw);
                    const V rawScale = hn::Div(deltaQTot, safeSum);
                    const V effScale = hn::Min(rawScale, hn::Set(d, 1.8f));
                    const V alphaQ = hn::Mul(alphaDeep, hn::Div(effScale, hn::Max(k1e6, rawScale)));

                    for (int k = 1; k < LEVEL_SFC; ++k) {
                        const auto actK = hn::And(didDeep, hn::Ge(hn::Set(d, static_cast<float>(k)), lnbEntV));
                        if (hn::AllFalse(d, actK)) continue;
                        const float rhAmbF = (k <= 4) ? 0.78f : (k <= 8) ? 0.80f : 0.83f;
                        const V rhTarget = hn::MulAdd(hn::Set(d, 0.92f - rhAmbF), coreFrac, hn::Set(d, rhAmbF));
                        const V tK = hn::Load(d, T[k]);
                        const V qK = hn::Load(d, q[k]);
                        const V qTgt = hn::Mul(rhTarget, SatSpecHumidityVec(d, tK, hn::Load(d, pMid[k])));
                        const V dTBuoy = hn::Max(kZero, hn::Sub(hn::Load(d, tEnt[k]), tK));
                        const V topBoost = hn::MulAdd(hn::Set(d, 0.65f), hn::Max(kZero, hn::NegMulAdd(hn::Load(d, pMid[k]), invPs, kOne)), kOne);
                        const V wk = hn::MulAdd(dTBuoy, topBoost, hn::Set(d, k <= 7 ? 0.15f : 0.05f));

                        const V tNew = ClampVec(d, hn::MulAdd(hn::Mul(alphaDeep, effScale), wk, tK), k160, k360);
                        const V dqK = hn::Sub(qTgt, qK);
                        const V qStep = hn::IfThenElse(hn::Le(dqK, kZero), hn::Mul(alphaQ, dqK), hn::Mul(hn::Mul(alphaQ, detrainScale), dqK));
                        const V qNew = hn::Max(kZero, hn::Add(qK, qStep));
                        hn::Store(hn::IfThenElse(actK, tNew, tK), d, T[k]);
                        hn::Store(hn::IfThenElse(actK, qNew, qK), d, q[k]);
                    }
                    const V qSfcCur = hn::Load(d, q[LEVEL_SFC]);
                    const V qSfcNew = hn::Max(kZero, hn::NegMulAdd(hn::Mul(sfcExpFrac, alphaQ), dqSfcEx, qSfcCur));
                    hn::Store(hn::IfThenElse(didDeep, qSfcNew, qSfcCur), d, q[LEVEL_SFC]);
                    precipConv = hn::IfThenElseZero(didDeep, hn::Div(hn::Mul(alphaQ, deltaQTot), hn::Mul(kLv, kDt)));
                }
            }

            // Shallow trade-inversion-capped convection (kTopSh = max(lnbEnt, LEVEL_SHALLOW_TOP=8))
            const auto shCand = hn::AndNot(didDeep, hn::And(hasEntPos, hn::Lt(lnbEntV, hn::Set(d, static_cast<float>(LEVEL_SFC)))));
            if (!hn::AllFalse(d, shCand)) {
                const V kTopShV = hn::Max(lnbEntV, hn::Set(d, static_cast<float>(LEVEL_SHALLOW_TOP)));
                const V rhSh = hn::Set(d, 0.78f);
                const V alphaSh = hn::Set(d, 0.45f * (1.0f - std::exp(-dtPhys / 10800.0f)));

                V deltaH = kZero, sumCpM = kZero, sumM = kZero, sumQdiff = kZero;
                for (int k = LEVEL_SHALLOW_TOP; k <= LEVEL_SFC; ++k) {
                    const auto actK = hn::And(shCand, hn::Ge(hn::Set(d, static_cast<float>(k)), kTopShV));
                    if (hn::AllFalse(d, actK)) continue;
                    const V mK = hn::Mul(hn::Load(d, dp[k]), kInvGrav);
                    const V tE = hn::Load(d, tEnt[k]);
                    const V qTgt = hn::Mul(rhSh, SatSpecHumidityVec(d, tE, hn::Load(d, pMid[k])));
                    deltaH = hn::Add(deltaH, hn::IfThenElseZero(actK, hn::Mul(hn::Mul(kCpDry, hn::Sub(tE, hn::Load(d, T[k]))), mK)));
                    sumCpM = hn::Add(sumCpM, hn::IfThenElseZero(actK, hn::Mul(kCpDry, mK)));
                    sumQdiff = hn::Add(sumQdiff, hn::IfThenElseZero(actK, hn::Mul(hn::Sub(qTgt, hn::Load(d, q[k])), mK)));
                    sumM = hn::Add(sumM, hn::IfThenElseZero(actK, mK));
                }

                const auto doSh = hn::And(shCand, hn::And(hn::Gt(deltaH, kZero), hn::Gt(sumCpM, kZero)));
                if (!hn::AllFalse(d, doSh)) {
                    const V shiftQ = hn::Div(sumQdiff, hn::Max(kOne, sumM));
                    const V shiftT = hn::Neg(hn::Div(deltaH, hn::Max(kOne, sumCpM)));
                    for (int k = LEVEL_SHALLOW_TOP; k <= LEVEL_SFC; ++k) {
                        const auto actK = hn::And(doSh, hn::Ge(hn::Set(d, static_cast<float>(k)), kTopShV));
                        if (hn::AllFalse(d, actK)) continue;
                        const V tE = hn::Load(d, tEnt[k]);
                        const V tK = hn::Load(d, T[k]);
                        const V qK = hn::Load(d, q[k]);
                        const V qTgt = hn::Sub(hn::Mul(rhSh, SatSpecHumidityVec(d, tE, hn::Load(d, pMid[k]))), shiftQ);
                        const V tNew = hn::MulAdd(alphaSh, hn::Sub(hn::Add(tE, shiftT), tK), tK);
                        const V qNew = hn::Max(kZero, hn::MulAdd(alphaSh, hn::Sub(qTgt, qK), qK));
                        hn::Store(hn::IfThenElse(actK, tNew, tK), d, T[k]);
                        hn::Store(hn::IfThenElse(actK, qNew, qK), d, q[k]);
                    }
                    // Moisture-gated cloud-top entrainment across trade inversion (kTopSh in {8, 9, 10})
                    for (int kt = LEVEL_SHALLOW_TOP; kt <= LEVEL_SFC - 1; ++kt) {
                        const auto maskKt = hn::And(doSh, hn::Eq(kTopShV, hn::Set(d, static_cast<float>(kt))));
                        if (hn::AllFalse(d, maskKt)) continue;
                        const int kAbv = kt - 1;
                        const V tTop = hn::Load(d, T[kt]), qTop = hn::Load(d, q[kt]);
                        const V tAbv = hn::Load(d, T[kAbv]), qAbv = hn::Load(d, q[kAbv]);
                        const V rhTop = hn::Div(qTop, hn::Max(k1e6, SatSpecHumidityVec(d, tTop, hn::Load(d, pMid[kt]))));
                        const V rhAbv = hn::Div(qAbv, hn::Max(k1e6, SatSpecHumidityVec(d, tAbv, hn::Load(d, pMid[kAbv]))));
                        const auto doEnt = hn::And(maskKt, hn::And(hn::Gt(rhTop, hn::Set(d, 0.78f)), hn::Lt(rhAbv, hn::Set(d, 0.72f))));
                        if (hn::AllFalse(d, doEnt)) continue;

                        const V entGate = ClampVec(d, hn::Mul(hn::Sub(rhTop, hn::Set(d, 0.78f)), hn::Set(d, 1.0f / 0.22f)), kZero, kOne);
                        const V mAbv = hn::Mul(hn::Load(d, dp[kAbv]), kInvGrav);
                        const V mTop = hn::Mul(hn::Load(d, dp[kt]), kInvGrav);
                        const V dM = hn::Mul(hn::Mul(hn::Set(d, 0.10f), entGate), hn::Mul(alphaSh, hn::Min(mAbv, mTop)));
                        const V exAbv = hn::Load(d, exner[kAbv]);
                        const V exTop = hn::Load(d, exner[kt]);
                        const V thAbv = hn::Div(tAbv, exAbv);
                        const V thTop = hn::Div(tTop, exTop);
                        const V dTh = hn::Sub(thAbv, thTop);
                        const V dQ = hn::Sub(qAbv, qTop);

                        const V rAbv = hn::Div(dM, mAbv);
                        const V rTop = hn::Div(dM, mTop);
                        const V tAbvN = ClampVec(d, hn::Mul(hn::NegMulAdd(rAbv, dTh, thAbv), exAbv), k160, k360);
                        const V tTopN = ClampVec(d, hn::Mul(hn::MulAdd(rTop, dTh, thTop), exTop), k160, k360);
                        const V qAbvN = hn::Max(kZero, hn::NegMulAdd(rAbv, dQ, qAbv));
                        const V qTopN = hn::Max(kZero, hn::MulAdd(rTop, dQ, qTop));

                        hn::Store(hn::IfThenElse(doEnt, tAbvN, tAbv), d, T[kAbv]);
                        hn::Store(hn::IfThenElse(doEnt, tTopN, tTop), d, T[kt]);
                        hn::Store(hn::IfThenElse(doEnt, qAbvN, qAbv), d, q[kAbv]);
                        hn::Store(hn::IfThenElse(doEnt, qTopN, qTop), d, q[kt]);
                    }
                }
            }

            // --- 6. Surface Thermal Integration (Prognostic Storm Mixed-Layer Ocean / Land) & Soil Bucket ---
            const V totalPrecip = hn::Max(kZero, hn::Add(precipLs, precipConv));
            const V netSfcFlux = hn::Sub(hn::Sub(hn::Sub(hn::Add(swSfcAbsorbed, hn::Load(d, downLw[NUM_LEVELS])),
                                                         hn::Load(d, upLw[NUM_LEVELS])), shFlux), lhFlux);

            const V wWindT = ClampVec(d, hn::Mul(hn::Sub(vSfcMag, hn::Set(d, 9.5f)), hn::Set(d, 1.0f / 10.5f)), kZero, kOne);
            const V wWind = hn::Mul(hn::Mul(wWindT, wWindT), hn::NegMulAdd(kTwo, wWindT, kThree));
            const V hTarget = hn::MulAdd(hn::Sub(kHOcnStorm, kHOcnBase), wWind, kHOcnBase);
            const V hMixIn = hn::LoadU(d, world.oceanMixDepth.data() + c);
            const V hMixStart = hn::IfThenElse(hn::Lt(hMixIn, kOne), kHOcnBase, hMixIn);
            const V tauMix = hn::IfThenElse(hn::Ge(hTarget, hMixStart), hn::Set(d, 28800.0f), hn::Set(d, 129600.0f));
            const V hMixNew = ClampVec(d,
                hn::MulAdd(hn::Sub(kOne, hn::Exp(d, hn::Neg(hn::Div(kDt, tauMix)))), hn::Sub(hTarget, hMixStart), hMixStart),
                kHOcnBase, kHOcnStorm);
            const V hMixOut = hn::IfThenElse(isOcean, hMixNew, hMixIn);

            const V cSfc = hn::IfThenElse(isOcean, hn::Mul(kRhoCpW, hMixNew), kCLand);
            const V ocnDiff = hn::IfThenElseZero(isOcean, hn::LoadU(d, scratch.oceanTempScratch.data() + c));
            const V dTsDt = hn::Add(hn::Div(netSfcFlux, cSfc), ocnDiff);
            Ts = ClampVec(d, hn::MulAdd(kDt, dTsDt, Ts), hn::Set(d, 225.0f), hn::Set(d, 335.0f));

            const V wsLand = ClampVec(d, hn::MulAdd(kDt, hn::Sub(totalPrecip, evapMassFlux), ws), kZero, kWMax);
            ws = hn::IfThenElse(isOcean, kWMax, wsLand);

            // Active convective tower & anvil clouds
            const V tropPrecip = hn::Add(precipConv, hn::IfThenElseZero(hn::Gt(cape, hn::Set(d, 250.0f)), precipLs));
            const V convCloud = ClampVec(d, hn::Mul(hn::Sub(hn::Mul(tropPrecip, k86400), hn::Set(d, 1.5f)), hn::Set(d, 1.0f / 22.0f)),
                                         kZero, hn::Set(d, 0.95f));
            const auto addConvCloud = hn::And(
                hn::Or(didDeep, hn::And(hn::Gt(cape, hn::Set(d, 250.0f)), hn::Gt(precipLs, kZero))),
                hn::Gt(convCloud, kZero));
            if (!hn::AllFalse(d, addConvCloud)) {
                const V kCloudTop = hn::IfThenElse(didDeep, lnbEntV, hn::Min(lnbEntV, kThree));
                const V kAnvilBot = hn::Min(hn::Set(d, 5.0f), hn::Add(kCloudTop, kTwo));
                for (int k = 2; k <= 9; ++k) {
                    const V kV = hn::Set(d, static_cast<float>(k));
                    const auto actK = hn::And(addConvCloud, hn::Ge(kV, kCloudTop));
                    if (hn::AllFalse(d, actK)) continue;
                    const V wC = hn::IfThenElse(hn::Le(kV, kAnvilBot), kOne, hn::Set(d, 0.65f));
                    const V curC = hn::Load(d, cloudLvl[k]);
                    hn::Store(hn::IfThenElse(actK, hn::Max(curC, hn::Mul(convCloud, wC)), curC), d, cloudLvl[k]);
                }
            }
            cloudHigh = hn::Max(hn::Load(d, cloudLvl[2]), hn::Max(hn::Load(d, cloudLvl[3]), hn::Load(d, cloudLvl[4])));
            cloudMid = hn::Max(hn::Max(hn::Load(d, cloudLvl[5]), hn::Load(d, cloudLvl[6])),
                               hn::Max(hn::Load(d, cloudLvl[7]), hn::Load(d, cloudLvl[8])));
            cloudLow = hn::Max(hn::Load(d, cloudLvl[9]), hn::Max(hn::Load(d, cloudLvl[10]), hn::Load(d, cloudLvl[11])));
            const V colCloud = hn::Sub(kOne, hn::Mul(hn::Sub(kOne, cloudLow), hn::Mul(hn::Sub(kOne, cloudMid), hn::Sub(kOne, cloudHigh))));

            // Write back updated surface & 3D column state
            if (isFull) {
                hn::StoreU(Ts, d, world.Ts.data() + c);
                hn::StoreU(ws, d, world.ws.data() + c);
                hn::StoreU(totalPrecip, d, world.precipRate.data() + c);
                hn::StoreU(hMixOut, d, world.oceanMixDepth.data() + c);
            } else {
                hn::BlendedStore(Ts, maskRem, d, world.Ts.data() + c);
                hn::BlendedStore(ws, maskRem, d, world.ws.data() + c);
                hn::BlendedStore(totalPrecip, maskRem, d, world.precipRate.data() + c);
                hn::BlendedStore(hMixOut, maskRem, d, world.oceanMixDepth.data() + c);
            }

            for (int k = 0; k < NUM_LEVELS; ++k) {
                const size_t off = static_cast<size_t>(k) * S + static_cast<size_t>(c);
                const V thOut = ClampVec(d, hn::Div(hn::Load(d, T[k]), hn::Load(d, exner[k])), k160, k750);
                const V qOut  = ClampVec(d, hn::Load(d, q[k]), kZero, hn::Set(d, 0.06f));
                if (isFull) {
                    hn::StoreU(hn::Load(d, vx[k]), d, world.s0.vx.data() + off);
                    hn::StoreU(hn::Load(d, vy[k]), d, world.s0.vy.data() + off);
                    hn::StoreU(hn::Load(d, vz[k]), d, world.s0.vz.data() + off);
                    hn::StoreU(thOut, d, world.s0.theta.data() + off);
                    hn::StoreU(qOut, d, world.s0.q.data() + off);
                    hn::StoreU(hn::Load(d, cloudLvl[k]), d, world.cloud.data() + off);
                } else {
                    hn::BlendedStore(hn::Load(d, vx[k]), maskRem, d, world.s0.vx.data() + off);
                    hn::BlendedStore(hn::Load(d, vy[k]), maskRem, d, world.s0.vy.data() + off);
                    hn::BlendedStore(hn::Load(d, vz[k]), maskRem, d, world.s0.vz.data() + off);
                    hn::BlendedStore(thOut, maskRem, d, world.s0.theta.data() + off);
                    hn::BlendedStore(qOut, maskRem, d, world.s0.q.data() + off);
                    hn::BlendedStore(hn::Load(d, cloudLvl[k]), maskRem, d, world.cloud.data() + off);
                }
            }

            // --- 7. Sailing & Subgrid Thunderstorm Diagnostics ---
            const V r10 = ClampVec(d, hn::Div(hn::Log(d, hn::Div(kTen, z0)), lnZ), hn::Set(d, 0.42f), hn::Set(d, 0.90f));
            const V vxSfcNew = hn::Load(d, vx[LEVEL_SFC]);
            const V vySfcNew = hn::Load(d, vy[LEVEL_SFC]);
            const V vzSfcNew = hn::Load(d, vz[LEVEL_SFC]);
            const V u10x = hn::Mul(vxSfcNew, r10);
            const V u10y = hn::Mul(vySfcNew, r10);
            const V u10z = hn::Mul(vzSfcNew, r10);

            const V t2m = hn::MulAdd(hn::Set(d, 0.65f), hn::Load(d, T[LEVEL_SFC]), hn::Mul(hn::Set(d, 0.35f), Ts));
            const V tMeanRef = hn::Max(hn::Set(d, 255.0f), hn::MulAdd(hn::Set(d, 0.00325f), elev, t2m));
            const V mslp = hn::Mul(ps, hn::Exp(d, hn::Div(hn::Mul(hn::Set(d, NWP_GRAVITY_F / R_DRY_F), elev), tMeanRef)));

            const V shX = hn::Sub(hn::Load(d, vx[LEVEL_SHEAR_TOP]), vxSfcNew);
            const V shY = hn::Sub(hn::Load(d, vy[LEVEL_SHEAR_TOP]), vySfcNew);
            const V shZ = hn::Sub(hn::Load(d, vz[LEVEL_SHEAR_TOP]), vzSfcNew);
            const V deepShear = hn::Sqrt(hn::MulAdd(shX, shX, hn::MulAdd(shY, shY, hn::Mul(shZ, shZ))));

            const V v5x = hn::Load(d, vx[LEVEL_500]);
            const V v5y = hn::Load(d, vy[LEVEL_500]);
            const V v5z = hn::Load(d, vz[LEVEL_500]);
            const V v500Mag = hn::Sqrt(hn::MulAdd(v5x, v5x, hn::MulAdd(v5y, v5y, hn::Mul(v5z, v5z))));

            const V precipMmDay = hn::Mul(totalPrecip, k86400);
            const V fCape = hn::Min(hn::Set(d, 1.4f), hn::Max(kZero, hn::Mul(hn::Sub(cape, hn::Set(d, 180.0f)), hn::Set(d, 1.0f / 1600.0f))));
            const V fCin = hn::Exp(d, hn::Mul(cin, hn::Set(d, -1.0f / 120.0f)));
            const V fLift = hn::Min(hn::Set(d, 1.5f),
                hn::Add(hn::Set(d, 0.10f),
                        hn::Add(hn::Mul(hn::Max(kZero, hn::Neg(om700)), hn::Set(d, 1.0f / 0.09f)),
                                hn::Mul(hn::Mul(tropPrecip, k86400), hn::Set(d, 1.0f / 22.0f)))));
            const V fShear = hn::MulAdd(hn::Set(d, 0.018f), hn::Min(hn::Set(d, 35.0f), deepShear), hn::Set(d, 0.78f));
            const V stormIdx = ClampVec(d, hn::Mul(hn::Mul(fCape, fCin), hn::Mul(fLift, fShear)), kZero, kOne);
            const V gustBoost = hn::Mul(stormIdx, hn::Min(hn::Set(d, 20.0f), hn::Mul(hn::Set(d, 0.34f), hn::Sqrt(hn::Mul(kTwo, hn::Max(kZero, cape))))));

            if (isFull) {
                hn::StoreU(u10x, d, world.u10x.data() + c);
                hn::StoreU(u10y, d, world.u10y.data() + c);
                hn::StoreU(u10z, d, world.u10z.data() + c);
                hn::StoreU(mslp, d, world.mslp.data() + c);
                hn::StoreU(cape, d, world.cape.data() + c);
                hn::StoreU(cin, d, world.cin.data() + c);
                hn::StoreU(stormIdx, d, world.stormIdx.data() + c);
                hn::StoreU(precipMmDay, d, world.precipMmDay.data() + c);
                hn::StoreU(colCloud, d, world.cloudFrac.data() + c);
                hn::StoreU(deepShear, d, world.deepShear.data() + c);
                hn::StoreU(v500Mag, d, world.v500Mag.data() + c);
                hn::StoreU(om700, d, world.omega700.data() + c);
                hn::StoreU(t2m, d, world.t2m.data() + c);
                hn::StoreU(sToa, d, world.insolation.data() + c);
                hn::StoreU(gustBoost, d, world.gustBoost.data() + c);
            } else {
                hn::BlendedStore(u10x, maskRem, d, world.u10x.data() + c);
                hn::BlendedStore(u10y, maskRem, d, world.u10y.data() + c);
                hn::BlendedStore(u10z, maskRem, d, world.u10z.data() + c);
                hn::BlendedStore(mslp, maskRem, d, world.mslp.data() + c);
                hn::BlendedStore(cape, maskRem, d, world.cape.data() + c);
                hn::BlendedStore(cin, maskRem, d, world.cin.data() + c);
                hn::BlendedStore(stormIdx, maskRem, d, world.stormIdx.data() + c);
                hn::BlendedStore(precipMmDay, maskRem, d, world.precipMmDay.data() + c);
                hn::BlendedStore(colCloud, maskRem, d, world.cloudFrac.data() + c);
                hn::BlendedStore(deepShear, maskRem, d, world.deepShear.data() + c);
                hn::BlendedStore(v500Mag, maskRem, d, world.v500Mag.data() + c);
                hn::BlendedStore(om700, maskRem, d, world.omega700.data() + c);
                hn::BlendedStore(t2m, maskRem, d, world.t2m.data() + c);
                hn::BlendedStore(sToa, maskRem, d, world.insolation.data() + c);
                hn::BlendedStore(gustBoost, maskRem, d, world.gustBoost.data() + c);
            }
        }
    });
}

// =========================================================================
// Pass P3: Barometer Tendency Snapshot (Pa/hr)
// =========================================================================
void SnapshotBarometerImpl(const CubedSphereGridHwy& grid, NwpWorldState& world, float dtHr) {
    const hn::ScalableTag<float> d;
    const int iL = static_cast<int>(hn::Lanes(d));
    const int numCells = grid.numCells;
    const float invDtHr = 1.0f / std::max(1e-4f, dtHr);

    const float* HWY_RESTRICT psPtr = world.s0.ps.data();
    float* HWY_RESTRICT prevPtr = world.prevPs.data();
    float* HWY_RESTRICT tendPtr = world.pTendPaHr.data();

    const int numBlocks = (numCells + 15) / 16;
    ParallelRuntime::instance().parallelForRange(0, numBlocks, 32, [&](int bBeg, int bEnd) {
        const int cBeg = bBeg * 16;
        const int cEnd = std::min(numCells, bEnd * 16);
        const auto kInv = hn::Set(d, invDtHr);
        for (int c = cBeg; c < cEnd; c += iL) {
            const int rem = cEnd - c;
            const auto ps = hn::LoadU(d, psPtr + c);
            const auto prev = hn::LoadU(d, prevPtr + c);
            const auto tend = hn::Mul(hn::Sub(ps, prev), kInv);
            if (rem >= iL) {
                hn::StoreU(tend, d, tendPtr + c);
                hn::StoreU(ps, d, prevPtr + c);
            } else {
                const auto mask = hn::FirstN(d, static_cast<size_t>(rem));
                hn::BlendedStore(tend, mask, d, tendPtr + c);
                hn::BlendedStore(ps, mask, d, prevPtr + c);
            }
        }
    });
}

} // namespace HWY_NAMESPACE
} // namespace weather
} // namespace windsim
HWY_AFTER_NAMESPACE();

#if HWY_ONCE

namespace windsim {
namespace weather {

HWY_EXPORT(ComputeOceanHeatDiffImpl);
HWY_EXPORT(StepColumnPhysicsImpl);
HWY_EXPORT(SnapshotBarometerImpl);

void computeOceanHeatDiffHwy(
    const CubedSphereGridHwy& grid,
    const NwpWorldState& world,
    NwpThreadScratch& scratch,
    float dtPhys
) {
    scratch.ensureCapacity(grid.cellStride);
    HWY_DYNAMIC_DISPATCH(ComputeOceanHeatDiffImpl)(grid, world, scratch, dtPhys);
}

void stepColumnPhysicsHwy(
    const CubedSphereGridHwy& grid,
    NwpWorldState& world,
    NwpThreadScratch& scratch,
    float dtPhys
) {
    scratch.ensureCapacity(grid.cellStride);
    HWY_DYNAMIC_DISPATCH(StepColumnPhysicsImpl)(grid, world, scratch, dtPhys);
}

void snapshotBarometerHwy(
    const CubedSphereGridHwy& grid,
    NwpWorldState& world,
    float dtHr
) {
    HWY_DYNAMIC_DISPATCH(SnapshotBarometerImpl)(grid, world, dtHr);
}

} // namespace weather
} // namespace windsim

#endif // HWY_ONCE
