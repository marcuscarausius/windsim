// Portable Google Highway 12-Level Hybrid Sigma-P Hydrostatic Primitive Equations Dynamical Core
// Zero architecture-specific intrinsics; compiles identically to AVX-512, AVX2, NEON, and WASM SIMD128.
//
// Cache architecture: Level-Major SoA with single-level L3-resident gradient & Laplacian planes
// (1.76 MB @ C64 instead of 21.2 MB), fused level-by-level (Grad[k] -> FluxHoriz[k]) followed by
// pure 1D unit-stride SIMD vertical continuity + SSP-RK3 stage combine.

#undef HWY_TARGET_INCLUDE
#define HWY_TARGET_INCLUDE "weather/nwp_dynamics.cpp"
#include "hwy/foreach_target.h"
#include "hwy/highway.h"
#include "hwy/contrib/math/math-inl.h"

#include "core/thread_pool.hpp"
#include "weather/nwp_dynamics.hpp"

#include <algorithm>
#include <cmath>
#include <limits>

HWY_BEFORE_NAMESPACE();
namespace windsim {
namespace weather {
namespace HWY_NAMESPACE {

namespace hn = hwy::HWY_NAMESPACE;

const char* GetWeatherTargetNameImpl() {
    return hwy::TargetName(HWY_TARGET);
}

template <class D, class V>
HWY_INLINE V ClampVec(D d, V v, V lo, V hi) {
    return hn::Min(hi, hn::Max(lo, v));
}

// Sign-safe Venkatakrishnan limiter (guarantees result strictly in [0, 1], zero unguarded division)
template <class D, class V>
HWY_INLINE V VenkatLimiterVec(D d, V dMax, V dMin, V df, V epsSq) {
    const V kZero = hn::Zero(d);
    const V kOne = hn::Set(d, 1.0f);
    const V kTwo = hn::Set(d, 2.0f);
    const V kEps12 = hn::Set(d, 1e-12f);

    const auto posMask = hn::Gt(df, kZero);
    const V a = hn::Max(kZero, hn::IfThenElse(posMask, dMax, hn::Neg(dMin)));
    const V b = hn::Abs(df);
    const V a2 = hn::Mul(a, a);
    const V ab = hn::Mul(a, b);
    const V b2 = hn::Mul(b, b);
    const V num = hn::Add(hn::MulAdd(kTwo, ab, a2), epsSq);
    const V den = hn::Add(hn::MulAdd(kTwo, b2, hn::Add(a2, ab)), epsSq);
    const V ratio = ClampVec(d, hn::Div(num, den), kZero, kOne);
    return hn::IfThenElse(hn::Gt(b, kEps12), ratio, kOne);
}

// Strict Barth-Jespersen limiter (guarantees monotonicity and q >= 0)
template <class D, class V>
HWY_INLINE V BarthLimiterVec(D d, V dMax, V dMin, V df) {
    const V kZero = hn::Zero(d);
    const V kOne = hn::Set(d, 1.0f);
    const V kEps12 = hn::Set(d, 1e-12f);

    const V absDf = hn::Abs(df);
    const auto active = hn::Gt(absDf, kEps12);
    const auto posMask = hn::Gt(df, kZero);
    const V num = hn::IfThenElse(posMask, dMax, dMin);
    const V safeDf = hn::IfThenElse(active, df, kOne);
    const V ratio = ClampVec(d, hn::Div(num, safeDf), kZero, kOne);
    return hn::IfThenElse(active, ratio, kOne);
}

HWY_INLINE float VenkatLimiterScalar(float dMax, float dMin, float df, float epsSq) {
    if (df > 1e-12f) {
        const float a = std::max(0.0f, dMax);
        const float b = df;
        const float num = a * a + 2.0f * a * b + epsSq;
        const float den = a * a + 2.0f * b * b + a * b + epsSq;
        return std::max(0.0f, std::min(1.0f, num / den));
    }
    if (df < -1e-12f) {
        const float a = std::max(0.0f, -dMin);
        const float b = -df;
        const float num = a * a + 2.0f * a * b + epsSq;
        const float den = a * a + 2.0f * b * b + a * b + epsSq;
        return std::max(0.0f, std::min(1.0f, num / den));
    }
    return 1.0f;
}

HWY_INLINE float BarthLimiterScalar(float dMax, float dMin, float df) {
    if (df > 1e-12f) return std::max(0.0f, std::min(1.0f, dMax / df));
    if (df < -1e-12f) return std::max(0.0f, std::min(1.0f, dMin / df));
    return 1.0f;
}

// =========================================================================
// Pass A1: Exact Simmons-Burridge Hydrostatic Integration + Scratch Caching
// =========================================================================
void ComputeHydrostaticImpl(
    const CubedSphereGridHwy& grid,
    const AdvectedSlot& slot,
    const float* HWY_RESTRICT elevM,
    float* HWY_RESTRICT phiPrimeOut,
    NwpThreadScratch& scratch
) {
    const hn::ScalableTag<float> d;
    using V = hn::Vec<decltype(d)>;
    const int iL = static_cast<int>(hn::Lanes(d));
    const int numCells = grid.numCells;
    const size_t S = static_cast<size_t>(grid.cellStride);

    const float* HWY_RESTRICT psPtr = slot.ps.data();
    const float* HWY_RESTRICT thPtr = slot.theta.data();
    const float* HWY_RESTRICT qPtr = slot.q.data();
    float* HWY_RESTRICT lnPPtr = scratch.lnPOverPref.data();
    float* HWY_RESTRICT dpPtr = scratch.dp.data();
    float* HWY_RESTRICT tvPtr = scratch.tvPrime.data();

    const int numBlocks = (numCells + 15) / 16;
    ParallelRuntime::instance().parallelForRange(0, numBlocks, 16, [&](int bBeg, int bEnd) {
        const int cBeg = bBeg * 16;
        const int cEnd = std::min(numCells, bEnd * 16);

        const V kZero = hn::Zero(d);
        const V kOne = hn::Set(d, 1.0f);
        const V kTen = hn::Set(d, 10.0f);
        const V kPRef = hn::Set(d, P_REF_F);
        const V kInvPRef = hn::Set(d, INV_P_REF_F);
        const V kRDry = hn::Set(d, R_DRY_F);
        const V kTRef = hn::Set(d, T_REF_F);
        const V kRDryTRef = hn::Set(d, R_DRY_F * T_REF_F);
        const V kGrav = hn::Set(d, NWP_GRAVITY_F);
        const V kKappa = hn::Set(d, KAPPA_F);
        const V kAlphaMin = hn::Set(d, 1e-4f);
        const V kAlphaMax = hn::Set(d, 0.99f);
        const V k0608 = hn::Set(d, 0.608f);

        for (int c = cBeg; c < cEnd; c += iL) {
            const int rem = cEnd - c;
            const bool isFull = rem >= iL;
            const auto maskRem = hn::FirstN(d, static_cast<size_t>(rem));

            const V ps = hn::LoadU(d, psPtr + c);
            const V elev = hn::LoadU(d, elevM + c);
            const V lnPsOverPref = hn::Log(d, hn::Mul(ps, kInvPRef));
            V phiHalf = hn::MulAdd(kGrav, elev, hn::Mul(kRDryTRef, lnPsOverPref));

            for (int k = NUM_LEVELS - 1; k >= 0; --k) {
                const size_t off = static_cast<size_t>(k) * S + static_cast<size_t>(c);
                const V aTop = hn::Set(d, HYBRID_A[k]);
                const V bTop = hn::Set(d, HYBRID_B[k]);
                const V aBot = hn::Set(d, HYBRID_A[k + 1]);
                const V bBot = hn::Set(d, HYBRID_B[k + 1]);

                const V pTop = hn::MulAdd(bTop, ps, hn::Mul(aTop, kPRef));
                const V pBot = hn::MulAdd(bBot, ps, hn::Mul(aBot, kPRef));
                const V dp = hn::Max(kTen, hn::Sub(pBot, pTop));
                const V pTopSafe = hn::Max(kOne, pTop);
                const V lnRatio = hn::Log(d, hn::Div(pBot, pTopSafe));
                const V alpha = ClampVec(d, hn::NegMulAdd(hn::Div(pTop, dp), lnRatio, kOne), kAlphaMin, kAlphaMax);

                const V lnPBotOverPref = (k == NUM_LEVELS - 1)
                    ? lnPsOverPref
                    : hn::Log(d, hn::Mul(pBot, kInvPRef));
                const V lnPOverPref = hn::Sub(lnPBotOverPref, alpha);
                const V exner = hn::Exp(d, hn::Mul(kKappa, lnPOverPref));

                const V th = hn::LoadU(d, thPtr + off);
                const V q = hn::Max(kZero, hn::LoadU(d, qPtr + off));
                const V T = hn::Mul(th, exner);
                const V tvPrime = hn::Sub(hn::Mul(T, hn::MulAdd(k0608, q, kOne)), kTRef);

                const V rdTv = hn::Mul(kRDry, tvPrime);
                const V phiFull = hn::MulAdd(alpha, rdTv, phiHalf);
                phiHalf = hn::MulAdd(rdTv, lnRatio, phiHalf);

                if (isFull) {
                    hn::StoreU(phiFull, d, phiPrimeOut + off);
                    hn::StoreU(lnPOverPref, d, lnPPtr + off);
                    hn::StoreU(dp, d, dpPtr + off);
                    hn::StoreU(tvPrime, d, tvPtr + off);
                } else {
                    hn::BlendedStore(phiFull, maskRem, d, phiPrimeOut + off);
                    hn::BlendedStore(lnPOverPref, maskRem, d, lnPPtr + off);
                    hn::BlendedStore(dp, maskRem, d, dpPtr + off);
                    hn::BlendedStore(tvPrime, maskRem, d, tvPtr + off);
                }
            }
        }
    });
}

// =========================================================================
// Pass A2 (Single Level k): Exact 2nd-Order WLS Gradients, PGF & TVD Limiters
// Writes into L3-resident single-level scratch buffers (1.76 MB @ C64).
// =========================================================================
void ComputeGradientsLevelImpl(
    const CubedSphereGridHwy& grid,
    const AdvectedSlot& slot,
    const float* HWY_RESTRICT phiPrimeAll,
    NwpThreadScratch& scratch,
    int k
) {
    const hn::ScalableTag<float> d;
    using V = hn::Vec<decltype(d)>;
    const int iL = static_cast<int>(hn::Lanes(d));
    const int N = grid.N;
    const size_t S = static_cast<size_t>(grid.cellStride);
    const size_t kBase = static_cast<size_t>(k) * S;

    const float* HWY_RESTRICT rxPtr = grid.rx.data();
    const float* HWY_RESTRICT ryPtr = grid.ry.data();
    const float* HWY_RESTRICT rzPtr = grid.rz.data();
    const float* HWY_RESTRICT wGX = grid.wGradX.data();
    const float* HWY_RESTRICT wGY = grid.wGradY.data();
    const float* HWY_RESTRICT wGZ = grid.wGradZ.data();
    const float* HWY_RESTRICT drmXPtr = grid.drmX.data();
    const float* HWY_RESTRICT drmYPtr = grid.drmY.data();
    const float* HWY_RESTRICT drmZPtr = grid.drmZ.data();
    const float* HWY_RESTRICT sNCXPtr = grid.sNC_x.data();
    const float* HWY_RESTRICT sNCYPtr = grid.sNC_y.data();
    const float* HWY_RESTRICT sNCZPtr = grid.sNC_z.data();

    const float* HWY_RESTRICT vxPtr = slot.vx.data() + kBase;
    const float* HWY_RESTRICT vyPtr = slot.vy.data() + kBase;
    const float* HWY_RESTRICT vzPtr = slot.vz.data() + kBase;
    const float* HWY_RESTRICT thPtr = slot.theta.data() + kBase;
    const float* HWY_RESTRICT qPtr  = slot.q.data() + kBase;
    const float* HWY_RESTRICT phiPtr = phiPrimeAll + kBase;
    const float* HWY_RESTRICT lnPPtr = scratch.lnPOverPref.data() + kBase;
    const float* HWY_RESTRICT tvPtr  = scratch.tvPrime.data() + kBase;

    float* HWY_RESTRICT pgfXOut = scratch.pgfX.data();
    float* HWY_RESTRICT pgfYOut = scratch.pgfY.data();
    float* HWY_RESTRICT pgfZOut = scratch.pgfZ.data();
    float* HWY_RESTRICT gThXOut = scratch.gThX.data();
    float* HWY_RESTRICT gThYOut = scratch.gThY.data();
    float* HWY_RESTRICT gThZOut = scratch.gThZ.data();
    float* HWY_RESTRICT gQXOut  = scratch.gQX.data();
    float* HWY_RESTRICT gQYOut  = scratch.gQY.data();
    float* HWY_RESTRICT gQZOut  = scratch.gQZ.data();
    float* HWY_RESTRICT gVxXOut = scratch.gVxX.data();
    float* HWY_RESTRICT gVxYOut = scratch.gVxY.data();
    float* HWY_RESTRICT gVxZOut = scratch.gVxZ.data();
    float* HWY_RESTRICT gVyXOut = scratch.gVyX.data();
    float* HWY_RESTRICT gVyYOut = scratch.gVyY.data();
    float* HWY_RESTRICT gVyZOut = scratch.gVyZ.data();
    float* HWY_RESTRICT gVzXOut = scratch.gVzX.data();
    float* HWY_RESTRICT gVzYOut = scratch.gVzY.data();
    float* HWY_RESTRICT gVzZOut = scratch.gVzZ.data();

    const int nbOffsets[4] = {1, -1, N, -N};
    const int totalRows = NUM_FACES * N;
    const int32_t* HWY_RESTRICT nbIdxPtr = grid.neighborIdx.data();

    auto doGradPerim = [&](int c) {
        const float rx = rxPtr[c], ry = ryPtr[c], rz = rzPtr[c];
        const float vxC = vxPtr[c], vyC = vyPtr[c], vzC = vzPtr[c];
        const float thC = thPtr[c], qC = qPtr[c];
        const float phiC = phiPtr[c], lnPC = lnPPtr[c], tvPC = tvPtr[c];

        float gPhiX = 0, gPhiY = 0, gPhiZ = 0;
        float gLnPX = 0, gLnPY = 0, gLnPZ = 0;
        float gThX = 0, gThY = 0, gThZ = 0;
        float gQX = 0, gQY = 0, gQZ = 0;
        float gVxX = 0, gVxY = 0, gVxZ = 0;
        float gVyX = 0, gVyY = 0, gVyZ = 0;
        float gVzX = 0, gVzY = 0, gVzZ = 0;

        float thMax = 0, thMin = 0, qMax = 0, qMin = 0;
        float vxMax = 0, vxMin = 0, vyMax = 0, vyMin = 0, vzMax = 0, vzMin = 0;

        for (int dir = 0; dir < 4; ++dir) {
            const int nb = nbIdxPtr[c * 4 + dir];
            const size_t eOff = static_cast<size_t>(dir) * S + static_cast<size_t>(c);
            const float wx = wGX[eOff], wy = wGY[eOff], wz = wGZ[eOff];

            const float dPhi = phiPtr[nb] - phiC;
            const float dLnP = lnPPtr[nb] - lnPC;
            const float dTh  = thPtr[nb] - thC;
            const float dQ   = qPtr[nb] - qC;
            const float nvx = vxPtr[nb], nvy = vyPtr[nb], nvz = vzPtr[nb];
            const float ptDot = nvx * rx + nvy * ry + nvz * rz;
            const float dVx = (nvx - ptDot * sNCXPtr[eOff]) - vxC;
            const float dVy = (nvy - ptDot * sNCYPtr[eOff]) - vyC;
            const float dVz = (nvz - ptDot * sNCZPtr[eOff]) - vzC;

            gPhiX += wx * dPhi; gPhiY += wy * dPhi; gPhiZ += wz * dPhi;
            gLnPX += wx * dLnP; gLnPY += wy * dLnP; gLnPZ += wz * dLnP;
            gThX  += wx * dTh;  gThY  += wy * dTh;  gThZ  += wz * dTh;
            gQX   += wx * dQ;   gQY   += wy * dQ;   gQZ   += wz * dQ;
            gVxX  += wx * dVx;  gVxY  += wy * dVx;  gVxZ  += wz * dVx;
            gVyX  += wx * dVy;  gVyY  += wy * dVy;  gVyZ  += wz * dVy;
            gVzX  += wx * dVz;  gVzY  += wy * dVz;  gVzZ  += wz * dVz;

            if (dTh > thMax) thMax = dTh; if (dTh < thMin) thMin = dTh;
            if (dQ > qMax) qMax = dQ;     if (dQ < qMin) qMin = dQ;
            if (dVx > vxMax) vxMax = dVx; if (dVx < vxMin) vxMin = dVx;
            if (dVy > vyMax) vyMax = dVy; if (dVy < vyMin) vyMin = dVy;
            if (dVz > vzMax) vzMax = dVz; if (dVz < vzMin) vzMin = dVz;
        }

        float psiTh = 1.0f, psiQ = 1.0f, psiVx = 1.0f, psiVy = 1.0f, psiVz = 1.0f;
        for (int dir = 0; dir < 4; ++dir) {
            const size_t eOff = static_cast<size_t>(dir) * S + static_cast<size_t>(c);
            const float dx = drmXPtr[eOff], dy = drmYPtr[eOff], dz = drmZPtr[eOff];
            psiTh = std::min(psiTh, VenkatLimiterScalar(thMax, thMin, gThX * dx + gThY * dy + gThZ * dz, 0.25f));
            psiQ  = std::min(psiQ,  BarthLimiterScalar(qMax, qMin, gQX * dx + gQY * dy + gQZ * dz));
            psiVx = std::min(psiVx, VenkatLimiterScalar(vxMax, vxMin, gVxX * dx + gVxY * dy + gVxZ * dz, 0.25f));
            psiVy = std::min(psiVy, VenkatLimiterScalar(vyMax, vyMin, gVyX * dx + gVyY * dy + gVyZ * dz, 0.25f));
            psiVz = std::min(psiVz, VenkatLimiterScalar(vzMax, vzMin, gVzX * dx + gVzY * dy + gVzZ * dz, 0.25f));
        }

        float pgfX = -(gPhiX + R_DRY_F * tvPC * gLnPX);
        float pgfY = -(gPhiY + R_DRY_F * tvPC * gLnPY);
        float pgfZ = -(gPhiZ + R_DRY_F * tvPC * gLnPZ);
        const float pgfRad = pgfX * rx + pgfY * ry + pgfZ * rz;
        pgfX -= pgfRad * rx; pgfY -= pgfRad * ry; pgfZ -= pgfRad * rz;

        pgfXOut[c] = pgfX; pgfYOut[c] = pgfY; pgfZOut[c] = pgfZ;
        gThXOut[c] = gThX * psiTh; gThYOut[c] = gThY * psiTh; gThZOut[c] = gThZ * psiTh;
        gQXOut[c]  = gQX  * psiQ;  gQYOut[c]  = gQY  * psiQ;  gQZOut[c]  = gQZ  * psiQ;
        gVxXOut[c] = gVxX * psiVx; gVxYOut[c] = gVxY * psiVx; gVxZOut[c] = gVxZ * psiVx;
        gVyXOut[c] = gVyX * psiVy; gVyYOut[c] = gVyY * psiVy; gVyZOut[c] = gVyZ * psiVy;
        gVzXOut[c] = gVzX * psiVz; gVzYOut[c] = gVzY * psiVz; gVzZOut[c] = gVzZ * psiVz;
    };

    ParallelRuntime::instance().parallelForRange(0, totalRows, 8, [&](int rBeg, int rEnd) {
        const V kZero = hn::Zero(d);
        const V kOne = hn::Set(d, 1.0f);
        const V kEpsSq = hn::Set(d, 0.25f);
        const V kRDry = hn::Set(d, R_DRY_F);

        for (int rowIdx = rBeg; rowIdx < rEnd; ++rowIdx) {
            const int f = rowIdx / N;
            const int j = rowIdx % N;
            const int rowBase = (f * N + j) * N;
            if (j == 0 || j == N - 1) {
                for (int i = 0; i < N; ++i) doGradPerim(rowBase + i);
                continue;
            }
            doGradPerim(rowBase);

            for (int i = 1; i < N - 1; i += iL) {
                const int rem = (N - 1) - i;
                const bool isFull = rem >= iL;
                const auto maskRem = hn::FirstN(d, static_cast<size_t>(rem));
                const int c = rowBase + i;

                const V rx = hn::LoadU(d, rxPtr + c);
                const V ry = hn::LoadU(d, ryPtr + c);
                const V rz = hn::LoadU(d, rzPtr + c);

                const V vxC = hn::LoadU(d, vxPtr + c);
                const V vyC = hn::LoadU(d, vyPtr + c);
                const V vzC = hn::LoadU(d, vzPtr + c);
                const V thC = hn::LoadU(d, thPtr + c);
                const V qC  = hn::LoadU(d, qPtr + c);
                const V phiC = hn::LoadU(d, phiPtr + c);
                const V lnPC = hn::LoadU(d, lnPPtr + c);
                const V tvPC = hn::LoadU(d, tvPtr + c);

                V gPhiX = kZero, gPhiY = kZero, gPhiZ = kZero;
                V gLnPX = kZero, gLnPY = kZero, gLnPZ = kZero;
                V gThX = kZero, gThY = kZero, gThZ = kZero;
                V gQX = kZero, gQY = kZero, gQZ = kZero;
                V gVxX = kZero, gVxY = kZero, gVxZ = kZero;
                V gVyX = kZero, gVyY = kZero, gVyZ = kZero;
                V gVzX = kZero, gVzY = kZero, gVzZ = kZero;

                V thMax = kZero, thMin = kZero;
                V qMax = kZero, qMin = kZero;
                V vxMax = kZero, vxMin = kZero;
                V vyMax = kZero, vyMin = kZero;
                V vzMax = kZero, vzMin = kZero;

                for (int dir = 0; dir < 4; ++dir) {
                    const size_t eOff = static_cast<size_t>(dir) * S + static_cast<size_t>(c);
                    const int nb = c + nbOffsets[dir];
                    const V wx = hn::LoadU(d, wGX + eOff);
                    const V wy = hn::LoadU(d, wGY + eOff);
                    const V wz = hn::LoadU(d, wGZ + eOff);

                    const V dPhi = hn::Sub(hn::LoadU(d, phiPtr + nb), phiC);
                    const V dLnP = hn::Sub(hn::LoadU(d, lnPPtr + nb), lnPC);
                    const V dTh  = hn::Sub(hn::LoadU(d, thPtr + nb), thC);
                    const V dQ   = hn::Sub(hn::LoadU(d, qPtr + nb), qC);

                    const V nvx = hn::LoadU(d, vxPtr + nb);
                    const V nvy = hn::LoadU(d, vyPtr + nb);
                    const V nvz = hn::LoadU(d, vzPtr + nb);
                    const V ptDot = hn::MulAdd(nvx, rx, hn::MulAdd(nvy, ry, hn::Mul(nvz, rz)));
                    const V dVx = hn::Sub(hn::NegMulAdd(ptDot, hn::LoadU(d, sNCXPtr + eOff), nvx), vxC);
                    const V dVy = hn::Sub(hn::NegMulAdd(ptDot, hn::LoadU(d, sNCYPtr + eOff), nvy), vyC);
                    const V dVz = hn::Sub(hn::NegMulAdd(ptDot, hn::LoadU(d, sNCZPtr + eOff), nvz), vzC);

                    gPhiX = hn::MulAdd(wx, dPhi, gPhiX); gPhiY = hn::MulAdd(wy, dPhi, gPhiY); gPhiZ = hn::MulAdd(wz, dPhi, gPhiZ);
                    gLnPX = hn::MulAdd(wx, dLnP, gLnPX); gLnPY = hn::MulAdd(wy, dLnP, gLnPY); gLnPZ = hn::MulAdd(wz, dLnP, gLnPZ);
                    gThX  = hn::MulAdd(wx, dTh, gThX);   gThY  = hn::MulAdd(wy, dTh, gThY);   gThZ  = hn::MulAdd(wz, dTh, gThZ);
                    gQX   = hn::MulAdd(wx, dQ, gQX);     gQY   = hn::MulAdd(wy, dQ, gQY);     gQZ   = hn::MulAdd(wz, dQ, gQZ);
                    gVxX  = hn::MulAdd(wx, dVx, gVxX);   gVxY  = hn::MulAdd(wy, dVx, gVxY);   gVxZ  = hn::MulAdd(wz, dVx, gVxZ);
                    gVyX  = hn::MulAdd(wx, dVy, gVyX);   gVyY  = hn::MulAdd(wy, dVy, gVyY);   gVyZ  = hn::MulAdd(wz, dVy, gVyZ);
                    gVzX  = hn::MulAdd(wx, dVz, gVzX);   gVzY  = hn::MulAdd(wy, dVz, gVzY);   gVzZ  = hn::MulAdd(wz, dVz, gVzZ);

                    thMax = hn::Max(thMax, dTh); thMin = hn::Min(thMin, dTh);
                    qMax  = hn::Max(qMax, dQ);   qMin  = hn::Min(qMin, dQ);
                    vxMax = hn::Max(vxMax, dVx); vxMin = hn::Min(vxMin, dVx);
                    vyMax = hn::Max(vyMax, dVy); vyMin = hn::Min(vyMin, dVy);
                    vzMax = hn::Max(vzMax, dVz); vzMin = hn::Min(vzMin, dVz);
                }

                V psiTh = kOne, psiQ = kOne, psiVx = kOne, psiVy = kOne, psiVz = kOne;
                for (int dir = 0; dir < 4; ++dir) {
                    const size_t eOff = static_cast<size_t>(dir) * S + static_cast<size_t>(c);
                    const V dx = hn::LoadU(d, drmXPtr + eOff);
                    const V dy = hn::LoadU(d, drmYPtr + eOff);
                    const V dz = hn::LoadU(d, drmZPtr + eOff);

                    const V dfTh = hn::MulAdd(gThX, dx, hn::MulAdd(gThY, dy, hn::Mul(gThZ, dz)));
                    const V dfQ  = hn::MulAdd(gQX,  dx, hn::MulAdd(gQY,  dy, hn::Mul(gQZ,  dz)));
                    const V dfVx = hn::MulAdd(gVxX, dx, hn::MulAdd(gVxY, dy, hn::Mul(gVxZ, dz)));
                    const V dfVy = hn::MulAdd(gVyX, dx, hn::MulAdd(gVyY, dy, hn::Mul(gVyZ, dz)));
                    const V dfVz = hn::MulAdd(gVzX, dx, hn::MulAdd(gVzY, dy, hn::Mul(gVzZ, dz)));

                    psiTh = hn::Min(psiTh, VenkatLimiterVec(d, thMax, thMin, dfTh, kEpsSq));
                    psiQ  = hn::Min(psiQ,  BarthLimiterVec(d, qMax, qMin, dfQ));
                    psiVx = hn::Min(psiVx, VenkatLimiterVec(d, vxMax, vxMin, dfVx, kEpsSq));
                    psiVy = hn::Min(psiVy, VenkatLimiterVec(d, vyMax, vyMin, dfVy, kEpsSq));
                    psiVz = hn::Min(psiVz, VenkatLimiterVec(d, vzMax, vzMin, dfVz, kEpsSq));
                }

                const V rdTv = hn::Mul(kRDry, tvPC);
                V pgfX = hn::Neg(hn::MulAdd(rdTv, gLnPX, gPhiX));
                V pgfY = hn::Neg(hn::MulAdd(rdTv, gLnPY, gPhiY));
                V pgfZ = hn::Neg(hn::MulAdd(rdTv, gLnPZ, gPhiZ));
                const V pgfRad = hn::MulAdd(pgfX, rx, hn::MulAdd(pgfY, ry, hn::Mul(pgfZ, rz)));
                pgfX = hn::NegMulAdd(pgfRad, rx, pgfX);
                pgfY = hn::NegMulAdd(pgfRad, ry, pgfY);
                pgfZ = hn::NegMulAdd(pgfRad, rz, pgfZ);

                if (isFull) {
                    hn::StoreU(pgfX, d, pgfXOut + c); hn::StoreU(pgfY, d, pgfYOut + c); hn::StoreU(pgfZ, d, pgfZOut + c);
                    hn::StoreU(hn::Mul(gThX, psiTh), d, gThXOut + c); hn::StoreU(hn::Mul(gThY, psiTh), d, gThYOut + c); hn::StoreU(hn::Mul(gThZ, psiTh), d, gThZOut + c);
                    hn::StoreU(hn::Mul(gQX, psiQ), d, gQXOut + c);    hn::StoreU(hn::Mul(gQY, psiQ), d, gQYOut + c);    hn::StoreU(hn::Mul(gQZ, psiQ), d, gQZOut + c);
                    hn::StoreU(hn::Mul(gVxX, psiVx), d, gVxXOut + c); hn::StoreU(hn::Mul(gVxY, psiVx), d, gVxYOut + c); hn::StoreU(hn::Mul(gVxZ, psiVx), d, gVxZOut + c);
                    hn::StoreU(hn::Mul(gVyX, psiVy), d, gVyXOut + c); hn::StoreU(hn::Mul(gVyY, psiVy), d, gVyYOut + c); hn::StoreU(hn::Mul(gVyZ, psiVy), d, gVyZOut + c);
                    hn::StoreU(hn::Mul(gVzX, psiVz), d, gVzXOut + c); hn::StoreU(hn::Mul(gVzY, psiVz), d, gVzYOut + c); hn::StoreU(hn::Mul(gVzZ, psiVz), d, gVzZOut + c);
                } else {
                    hn::BlendedStore(pgfX, maskRem, d, pgfXOut + c); hn::BlendedStore(pgfY, maskRem, d, pgfYOut + c); hn::BlendedStore(pgfZ, maskRem, d, pgfZOut + c);
                    hn::BlendedStore(hn::Mul(gThX, psiTh), maskRem, d, gThXOut + c); hn::BlendedStore(hn::Mul(gThY, psiTh), maskRem, d, gThYOut + c); hn::BlendedStore(hn::Mul(gThZ, psiTh), maskRem, d, gThZOut + c);
                    hn::BlendedStore(hn::Mul(gQX, psiQ), maskRem, d, gQXOut + c);    hn::BlendedStore(hn::Mul(gQY, psiQ), maskRem, d, gQYOut + c);    hn::BlendedStore(hn::Mul(gQZ, psiQ), maskRem, d, gQZOut + c);
                    hn::BlendedStore(hn::Mul(gVxX, psiVx), maskRem, d, gVxXOut + c); hn::BlendedStore(hn::Mul(gVxY, psiVx), maskRem, d, gVxYOut + c); hn::BlendedStore(hn::Mul(gVxZ, psiVx), maskRem, d, gVxZOut + c);
                    hn::BlendedStore(hn::Mul(gVyX, psiVy), maskRem, d, gVyXOut + c); hn::BlendedStore(hn::Mul(gVyY, psiVy), maskRem, d, gVyYOut + c); hn::BlendedStore(hn::Mul(gVyZ, psiVy), maskRem, d, gVyZOut + c);
                    hn::BlendedStore(hn::Mul(gVzX, psiVz), maskRem, d, gVzXOut + c); hn::BlendedStore(hn::Mul(gVzY, psiVz), maskRem, d, gVzYOut + c); hn::BlendedStore(hn::Mul(gVzZ, psiVz), maskRem, d, gVzZOut + c);
                }
            }
            doGradPerim(rowBase + (N - 1));
        }
    });
}

// =========================================================================
// Pass B1 (Single Level k): Rhie-Chow + TVD Horizontal Flux Divergence
// Reads L3-resident single-level gradients, folds -dp*pgf into divV.
// =========================================================================
void ComputeFluxHorizLevelImpl(
    const CubedSphereGridHwy& grid,
    const AdvectedSlot& inSlot,
    const float* HWY_RESTRICT phiPrimeAll,
    NwpThreadScratch& scratch,
    int k,
    float dt
) {
    const hn::ScalableTag<float> d;
    using V = hn::Vec<decltype(d)>;
    const int iL = static_cast<int>(hn::Lanes(d));
    const int N = grid.N;
    const size_t S = static_cast<size_t>(grid.cellStride);
    const size_t kBase = static_cast<size_t>(k) * S;
    const float tauRC = 0.28f * dt;

    const float* HWY_RESTRICT rxPtr = grid.rx.data();
    const float* HWY_RESTRICT ryPtr = grid.ry.data();
    const float* HWY_RESTRICT rzPtr = grid.rz.data();
    const float* HWY_RESTRICT invAreaPtr = grid.invArea.data();

    const float* HWY_RESTRICT nxPtr = grid.nx.data();
    const float* HWY_RESTRICT nyPtr = grid.ny.data();
    const float* HWY_RESTRICT nzPtr = grid.nz.data();
    const float* HWY_RESTRICT eLenPtr = grid.edgeLen.data();
    const float* HWY_RESTRICT mxPtr = grid.mx.data();
    const float* HWY_RESTRICT myPtr = grid.my.data();
    const float* HWY_RESTRICT mzPtr = grid.mz.data();
    const float* HWY_RESTRICT invDistPtr = grid.invDistCenter.data();
    const float* HWY_RESTRICT exPtr = grid.ex.data();
    const float* HWY_RESTRICT eyPtr = grid.ey.data();
    const float* HWY_RESTRICT ezPtr = grid.ez.data();
    const float* HWY_RESTRICT cosNOPtr = grid.cosNO.data();
    const float* HWY_RESTRICT drmXPtr = grid.drmX.data();
    const float* HWY_RESTRICT drmYPtr = grid.drmY.data();
    const float* HWY_RESTRICT drmZPtr = grid.drmZ.data();
    const float* HWY_RESTRICT nrmXPtr = grid.nrmX.data();
    const float* HWY_RESTRICT nrmYPtr = grid.nrmY.data();
    const float* HWY_RESTRICT nrmZPtr = grid.nrmZ.data();
    const float* HWY_RESTRICT sCMXPtr = grid.sCM_x.data();
    const float* HWY_RESTRICT sCMYPtr = grid.sCM_y.data();
    const float* HWY_RESTRICT sCMZPtr = grid.sCM_z.data();
    const float* HWY_RESTRICT sNMXPtr = grid.sNM_x.data();
    const float* HWY_RESTRICT sNMYPtr = grid.sNM_y.data();
    const float* HWY_RESTRICT sNMZPtr = grid.sNM_z.data();

    const float* HWY_RESTRICT vxI = inSlot.vx.data() + kBase;
    const float* HWY_RESTRICT vyI = inSlot.vy.data() + kBase;
    const float* HWY_RESTRICT vzI = inSlot.vz.data() + kBase;
    const float* HWY_RESTRICT thI = inSlot.theta.data() + kBase;
    const float* HWY_RESTRICT qI  = inSlot.q.data() + kBase;
    const float* HWY_RESTRICT phiI = phiPrimeAll + kBase;
    const float* HWY_RESTRICT lnPPtr = scratch.lnPOverPref.data() + kBase;
    const float* HWY_RESTRICT dpPtr  = scratch.dp.data() + kBase;
    const float* HWY_RESTRICT tvPtr  = scratch.tvPrime.data() + kBase;

    const float* HWY_RESTRICT pgfXPtr = scratch.pgfX.data();
    const float* HWY_RESTRICT pgfYPtr = scratch.pgfY.data();
    const float* HWY_RESTRICT pgfZPtr = scratch.pgfZ.data();
    const float* HWY_RESTRICT gThXPtr = scratch.gThX.data();
    const float* HWY_RESTRICT gThYPtr = scratch.gThY.data();
    const float* HWY_RESTRICT gThZPtr = scratch.gThZ.data();
    const float* HWY_RESTRICT gQXPtr  = scratch.gQX.data();
    const float* HWY_RESTRICT gQYPtr  = scratch.gQY.data();
    const float* HWY_RESTRICT gQZPtr  = scratch.gQZ.data();
    const float* HWY_RESTRICT gVxXPtr = scratch.gVxX.data();
    const float* HWY_RESTRICT gVxYPtr = scratch.gVxY.data();
    const float* HWY_RESTRICT gVxZPtr = scratch.gVxZ.data();
    const float* HWY_RESTRICT gVyXPtr = scratch.gVyX.data();
    const float* HWY_RESTRICT gVyYPtr = scratch.gVyY.data();
    const float* HWY_RESTRICT gVyZPtr = scratch.gVyZ.data();
    const float* HWY_RESTRICT gVzXPtr = scratch.gVzX.data();
    const float* HWY_RESTRICT gVzYPtr = scratch.gVzY.data();
    const float* HWY_RESTRICT gVzZPtr = scratch.gVzZ.data();

    float* HWY_RESTRICT divMOut  = scratch.divM.data() + kBase;
    float* HWY_RESTRICT divThOut = scratch.divTh.data() + kBase;
    float* HWY_RESTRICT divQOut  = scratch.divQ.data() + kBase;
    float* HWY_RESTRICT divVxOut = scratch.divVx.data() + kBase;
    float* HWY_RESTRICT divVyOut = scratch.divVy.data() + kBase;
    float* HWY_RESTRICT divVzOut = scratch.divVz.data() + kBase;

    const int nbOffsets[4] = {1, -1, N, -N};
    const int totalRows = NUM_FACES * N;
    const int32_t* HWY_RESTRICT nbIdxPtr = grid.neighborIdx.data();

    auto doFluxPerim = [&](int c) {
        const float rx = rxPtr[c], ry = ryPtr[c], rz = rzPtr[c];
        const float invArea = invAreaPtr[c];
        const float vxC = vxI[c], vyC = vyI[c], vzC = vzI[c];
        const float thC = thI[c], qC = qI[c], phiC = phiI[c];
        const float lnPC = lnPPtr[c], dpC = dpPtr[c], tvPC = tvPtr[c];
        const float pgfCX = pgfXPtr[c], pgfCY = pgfYPtr[c], pgfCZ = pgfZPtr[c];

        float fM = 0, fTh = 0, fQ = 0, fVx = 0, fVy = 0, fVz = 0;

        for (int dir = 0; dir < 4; ++dir) {
            const int nb = nbIdxPtr[c * 4 + dir];
            const size_t eOff = static_cast<size_t>(dir) * S + static_cast<size_t>(c);
            const float mx = mxPtr[eOff], my = myPtr[eOff], mz = mzPtr[eOff];
            const float scmX = sCMXPtr[eOff], scmY = sCMYPtr[eOff], scmZ = sCMZPtr[eOff];
            const float snmX = sNMXPtr[eOff], snmY = sNMYPtr[eOff], snmZ = sNMZPtr[eOff];

            const float vxN = vxI[nb], vyN = vyI[nb], vzN = vzI[nb];
            const float phiN = phiI[nb], lnPN = lnPPtr[nb], dpN = dpPtr[nb], tvPN = tvPtr[nb];
            const float pgfNX = pgfXPtr[nb], pgfNY = pgfYPtr[nb], pgfNZ = pgfZPtr[nb];

            const float dVCm = vxC * mx + vyC * my + vzC * mz;
            const float vCmX = vxC - dVCm * scmX, vCmY = vyC - dVCm * scmY, vCmZ = vzC - dVCm * scmZ;
            const float dPCm = pgfCX * mx + pgfCY * my + pgfCZ * mz;
            const float pCmX = pgfCX - dPCm * scmX, pCmY = pgfCY - dPCm * scmY, pCmZ = pgfCZ - dPCm * scmZ;

            const float dVNm = vxN * mx + vyN * my + vzN * mz;
            const float vNmX = vxN - dVNm * snmX, vNmY = vyN - dVNm * snmY, vNmZ = vzN - dVNm * snmZ;
            const float dPNm = pgfNX * mx + pgfNY * my + pgfNZ * mz;
            const float pNmX = pgfNX - dPNm * snmX, pNmY = pgfNY - dPNm * snmY, pNmZ = pgfNZ - dPNm * snmZ;

            const float unBar = 0.5f * ((vCmX + vNmX) * nxPtr[eOff] + (vCmY + vNmY) * nyPtr[eOff] + (vCmZ + vNmZ) * nzPtr[eOff]);
            const float pgfFace = ((phiC - phiN) - 0.5f * R_DRY_F * (tvPC + tvPN) * (lnPN - lnPC)) * invDistPtr[eOff];
            const float pgfAvg = 0.5f * ((pCmX + pNmX) * exPtr[eOff] + (pCmY + pNmY) * eyPtr[eOff] + (pCmZ + pNmZ) * ezPtr[eOff]);
            const float un = unBar + tauRC * (pgfFace - pgfAvg) * cosNOPtr[eOff];
            const float fluxM = 0.5f * (dpC + dpN) * un * eLenPtr[eOff];

            float thU, qU, vxUm, vyUm, vzUm;
            if (un >= 0.0f) {
                const float dx = drmXPtr[eOff], dy = drmYPtr[eOff], dz = drmZPtr[eOff];
                thU = thC + gThXPtr[c] * dx + gThYPtr[c] * dy + gThZPtr[c] * dz;
                qU  = qC  + gQXPtr[c]  * dx + gQYPtr[c]  * dy + gQZPtr[c]  * dz;
                const float rVx = vxC + gVxXPtr[c] * dx + gVxYPtr[c] * dy + gVxZPtr[c] * dz;
                const float rVy = vyC + gVyXPtr[c] * dx + gVyYPtr[c] * dy + gVyZPtr[c] * dz;
                const float rVz = vzC + gVzXPtr[c] * dx + gVzYPtr[c] * dy + gVzZPtr[c] * dz;
                const float fR = rVx * mx + rVy * my + rVz * mz;
                vxUm = rVx - fR * scmX; vyUm = rVy - fR * scmY; vzUm = rVz - fR * scmZ;
            } else {
                const float dx = nrmXPtr[eOff], dy = nrmYPtr[eOff], dz = nrmZPtr[eOff];
                thU = thI[nb] + gThXPtr[nb] * dx + gThYPtr[nb] * dy + gThZPtr[nb] * dz;
                qU  = qI[nb]  + gQXPtr[nb]  * dx + gQYPtr[nb]  * dy + gQZPtr[nb]  * dz;
                const float rVx = vxN + gVxXPtr[nb] * dx + gVxYPtr[nb] * dy + gVxZPtr[nb] * dz;
                const float rVy = vyN + gVyXPtr[nb] * dx + gVyYPtr[nb] * dy + gVyZPtr[nb] * dz;
                const float rVz = vzN + gVzXPtr[nb] * dx + gVzYPtr[nb] * dy + gVzZPtr[nb] * dz;
                const float fR = rVx * mx + rVy * my + rVz * mz;
                vxUm = rVx - fR * snmX; vyUm = rVy - fR * snmY; vzUm = rVz - fR * snmZ;
            }

            const float fBack = vxUm * rx + vyUm * ry + vzUm * rz;
            fM  += fluxM;
            fTh += fluxM * (thU - thC);
            fQ  += fluxM * (std::max(0.0f, qU) - qC);
            fVx += fluxM * ((vxUm - fBack * scmX) - vxC);
            fVy += fluxM * ((vyUm - fBack * scmY) - vyC);
            fVz += fluxM * ((vzUm - fBack * scmZ) - vzC);
        }

        divMOut[c]  = fM * invArea;
        divThOut[c] = fTh * invArea;
        divQOut[c]  = fQ * invArea;
        divVxOut[c] = fVx * invArea - dpC * pgfCX;
        divVyOut[c] = fVy * invArea - dpC * pgfCY;
        divVzOut[c] = fVz * invArea - dpC * pgfCZ;
    };

    ParallelRuntime::instance().parallelForRange(0, totalRows, 8, [&](int rBeg, int rEnd) {
        const V kZero = hn::Zero(d);
        const V kHalf = hn::Set(d, 0.5f);
        const V kTauRC = hn::Set(d, tauRC);
        const V kHalfRDry = hn::Set(d, 0.5f * R_DRY_F);

        for (int rowIdx = rBeg; rowIdx < rEnd; ++rowIdx) {
            const int f = rowIdx / N;
            const int j = rowIdx % N;
            const int rowBase = (f * N + j) * N;
            if (j == 0 || j == N - 1) {
                for (int i = 0; i < N; ++i) doFluxPerim(rowBase + i);
                continue;
            }
            doFluxPerim(rowBase);

            for (int i = 1; i < N - 1; i += iL) {
                const int rem = (N - 1) - i;
                const bool isFull = rem >= iL;
                const auto maskRem = hn::FirstN(d, static_cast<size_t>(rem));
                const int c = rowBase + i;

                const V rx = hn::LoadU(d, rxPtr + c);
                const V ry = hn::LoadU(d, ryPtr + c);
                const V rz = hn::LoadU(d, rzPtr + c);
                const V invArea = hn::LoadU(d, invAreaPtr + c);

                const V vxC = hn::LoadU(d, vxI + c);
                const V vyC = hn::LoadU(d, vyI + c);
                const V vzC = hn::LoadU(d, vzI + c);
                const V thC = hn::LoadU(d, thI + c);
                const V qC  = hn::LoadU(d, qI + c);
                const V phiC = hn::LoadU(d, phiI + c);
                const V lnPC = hn::LoadU(d, lnPPtr + c);
                const V dpC  = hn::LoadU(d, dpPtr + c);
                const V tvPC = hn::LoadU(d, tvPtr + c);
                const V pgfCX = hn::LoadU(d, pgfXPtr + c);
                const V pgfCY = hn::LoadU(d, pgfYPtr + c);
                const V pgfCZ = hn::LoadU(d, pgfZPtr + c);

                V fM = kZero, fTh = kZero, fQ = kZero, fVx = kZero, fVy = kZero, fVz = kZero;

                for (int dir = 0; dir < 4; ++dir) {
                    const size_t eOff = static_cast<size_t>(dir) * S + static_cast<size_t>(c);
                    const int nb = c + nbOffsets[dir];

                    const V mx = hn::LoadU(d, mxPtr + eOff);
                    const V my = hn::LoadU(d, myPtr + eOff);
                    const V mz = hn::LoadU(d, mzPtr + eOff);
                    const V scmX = hn::LoadU(d, sCMXPtr + eOff);
                    const V scmY = hn::LoadU(d, sCMYPtr + eOff);
                    const V scmZ = hn::LoadU(d, sCMZPtr + eOff);
                    const V snmX = hn::LoadU(d, sNMXPtr + eOff);
                    const V snmY = hn::LoadU(d, sNMYPtr + eOff);
                    const V snmZ = hn::LoadU(d, sNMZPtr + eOff);

                    const V vxN = hn::LoadU(d, vxI + nb);
                    const V vyN = hn::LoadU(d, vyI + nb);
                    const V vzN = hn::LoadU(d, vzI + nb);
                    const V phiN = hn::LoadU(d, phiI + nb);
                    const V lnPN = hn::LoadU(d, lnPPtr + nb);
                    const V dpN  = hn::LoadU(d, dpPtr + nb);
                    const V tvPN = hn::LoadU(d, tvPtr + nb);
                    const V pgfNX = hn::LoadU(d, pgfXPtr + nb);
                    const V pgfNY = hn::LoadU(d, pgfYPtr + nb);
                    const V pgfNZ = hn::LoadU(d, pgfZPtr + nb);

                    const V dVCm = hn::MulAdd(vxC, mx, hn::MulAdd(vyC, my, hn::Mul(vzC, mz)));
                    const V vCmX = hn::NegMulAdd(dVCm, scmX, vxC);
                    const V vCmY = hn::NegMulAdd(dVCm, scmY, vyC);
                    const V vCmZ = hn::NegMulAdd(dVCm, scmZ, vzC);

                    const V dPCm = hn::MulAdd(pgfCX, mx, hn::MulAdd(pgfCY, my, hn::Mul(pgfCZ, mz)));
                    const V pCmX = hn::NegMulAdd(dPCm, scmX, pgfCX);
                    const V pCmY = hn::NegMulAdd(dPCm, scmY, pgfCY);
                    const V pCmZ = hn::NegMulAdd(dPCm, scmZ, pgfCZ);

                    const V dVNm = hn::MulAdd(vxN, mx, hn::MulAdd(vyN, my, hn::Mul(vzN, mz)));
                    const V vNmX = hn::NegMulAdd(dVNm, snmX, vxN);
                    const V vNmY = hn::NegMulAdd(dVNm, snmY, vyN);
                    const V vNmZ = hn::NegMulAdd(dVNm, snmZ, vzN);

                    const V dPNm = hn::MulAdd(pgfNX, mx, hn::MulAdd(pgfNY, my, hn::Mul(pgfNZ, mz)));
                    const V pNmX = hn::NegMulAdd(dPNm, snmX, pgfNX);
                    const V pNmY = hn::NegMulAdd(dPNm, snmY, pgfNY);
                    const V pNmZ = hn::NegMulAdd(dPNm, snmZ, pgfNZ);

                    const V unBar = hn::Mul(kHalf,
                        hn::MulAdd(hn::Add(vCmX, vNmX), hn::LoadU(d, nxPtr + eOff),
                        hn::MulAdd(hn::Add(vCmY, vNmY), hn::LoadU(d, nyPtr + eOff),
                                   hn::Mul(hn::Add(vCmZ, vNmZ), hn::LoadU(d, nzPtr + eOff)))));

                    const V invDist = hn::LoadU(d, invDistPtr + eOff);
                    const V pgfFace = hn::Mul(
                        hn::NegMulAdd(hn::Mul(kHalfRDry, hn::Add(tvPC, tvPN)), hn::Sub(lnPN, lnPC),
                                      hn::Sub(phiC, phiN)),
                        invDist);
                    const V pgfAvg = hn::Mul(kHalf,
                        hn::MulAdd(hn::Add(pCmX, pNmX), hn::LoadU(d, exPtr + eOff),
                        hn::MulAdd(hn::Add(pCmY, pNmY), hn::LoadU(d, eyPtr + eOff),
                                   hn::Mul(hn::Add(pCmZ, pNmZ), hn::LoadU(d, ezPtr + eOff)))));

                    const V un = hn::MulAdd(kTauRC, hn::Mul(hn::Sub(pgfFace, pgfAvg), hn::LoadU(d, cosNOPtr + eOff)), unBar);
                    const V dpFace = hn::Mul(kHalf, hn::Add(dpC, dpN));
                    const V fluxM = hn::Mul(hn::Mul(dpFace, un), hn::LoadU(d, eLenPtr + eOff));

                    const auto maskPos = hn::Ge(un, kZero);
                    V thU, qU, vxUm, vyUm, vzUm;

                    if (isFull && hn::AllTrue(d, maskPos)) {
                        const V dx = hn::LoadU(d, drmXPtr + eOff);
                        const V dy = hn::LoadU(d, drmYPtr + eOff);
                        const V dz = hn::LoadU(d, drmZPtr + eOff);
                        thU = hn::MulAdd(hn::LoadU(d, gThXPtr + c), dx, hn::MulAdd(hn::LoadU(d, gThYPtr + c), dy, hn::MulAdd(hn::LoadU(d, gThZPtr + c), dz, thC)));
                        qU  = hn::MulAdd(hn::LoadU(d, gQXPtr  + c), dx, hn::MulAdd(hn::LoadU(d, gQYPtr  + c), dy, hn::MulAdd(hn::LoadU(d, gQZPtr  + c), dz, qC)));
                        const V rVx = hn::MulAdd(hn::LoadU(d, gVxXPtr + c), dx, hn::MulAdd(hn::LoadU(d, gVxYPtr + c), dy, hn::MulAdd(hn::LoadU(d, gVxZPtr + c), dz, vxC)));
                        const V rVy = hn::MulAdd(hn::LoadU(d, gVyXPtr + c), dx, hn::MulAdd(hn::LoadU(d, gVyYPtr + c), dy, hn::MulAdd(hn::LoadU(d, gVyZPtr + c), dz, vyC)));
                        const V rVz = hn::MulAdd(hn::LoadU(d, gVzXPtr + c), dx, hn::MulAdd(hn::LoadU(d, gVzYPtr + c), dy, hn::MulAdd(hn::LoadU(d, gVzZPtr + c), dz, vzC)));
                        const V fR = hn::MulAdd(rVx, mx, hn::MulAdd(rVy, my, hn::Mul(rVz, mz)));
                        vxUm = hn::NegMulAdd(fR, scmX, rVx);
                        vyUm = hn::NegMulAdd(fR, scmY, rVy);
                        vzUm = hn::NegMulAdd(fR, scmZ, rVz);
                    } else if (isFull && hn::AllFalse(d, maskPos)) {
                        const V dx = hn::LoadU(d, nrmXPtr + eOff);
                        const V dy = hn::LoadU(d, nrmYPtr + eOff);
                        const V dz = hn::LoadU(d, nrmZPtr + eOff);
                        thU = hn::MulAdd(hn::LoadU(d, gThXPtr + nb), dx, hn::MulAdd(hn::LoadU(d, gThYPtr + nb), dy, hn::MulAdd(hn::LoadU(d, gThZPtr + nb), dz, hn::LoadU(d, thI + nb))));
                        qU  = hn::MulAdd(hn::LoadU(d, gQXPtr  + nb), dx, hn::MulAdd(hn::LoadU(d, gQYPtr  + nb), dy, hn::MulAdd(hn::LoadU(d, gQZPtr  + nb), dz, hn::LoadU(d, qI + nb))));
                        const V rVx = hn::MulAdd(hn::LoadU(d, gVxXPtr + nb), dx, hn::MulAdd(hn::LoadU(d, gVxYPtr + nb), dy, hn::MulAdd(hn::LoadU(d, gVxZPtr + nb), dz, vxN)));
                        const V rVy = hn::MulAdd(hn::LoadU(d, gVyXPtr + nb), dx, hn::MulAdd(hn::LoadU(d, gVyYPtr + nb), dy, hn::MulAdd(hn::LoadU(d, gVyZPtr + nb), dz, vyN)));
                        const V rVz = hn::MulAdd(hn::LoadU(d, gVzXPtr + nb), dx, hn::MulAdd(hn::LoadU(d, gVzYPtr + nb), dy, hn::MulAdd(hn::LoadU(d, gVzZPtr + nb), dz, vzN)));
                        const V fR = hn::MulAdd(rVx, mx, hn::MulAdd(rVy, my, hn::Mul(rVz, mz)));
                        vxUm = hn::NegMulAdd(fR, snmX, rVx);
                        vyUm = hn::NegMulAdd(fR, snmY, rVy);
                        vzUm = hn::NegMulAdd(fR, snmZ, rVz);
                    } else {
                        const V dxC = hn::LoadU(d, drmXPtr + eOff), dyC = hn::LoadU(d, drmYPtr + eOff), dzC = hn::LoadU(d, drmZPtr + eOff);
                        const V thP = hn::MulAdd(hn::LoadU(d, gThXPtr + c), dxC, hn::MulAdd(hn::LoadU(d, gThYPtr + c), dyC, hn::MulAdd(hn::LoadU(d, gThZPtr + c), dzC, thC)));
                        const V qP  = hn::MulAdd(hn::LoadU(d, gQXPtr  + c), dxC, hn::MulAdd(hn::LoadU(d, gQYPtr  + c), dyC, hn::MulAdd(hn::LoadU(d, gQZPtr  + c), dzC, qC)));
                        const V rVxP = hn::MulAdd(hn::LoadU(d, gVxXPtr + c), dxC, hn::MulAdd(hn::LoadU(d, gVxYPtr + c), dyC, hn::MulAdd(hn::LoadU(d, gVxZPtr + c), dzC, vxC)));
                        const V rVyP = hn::MulAdd(hn::LoadU(d, gVyXPtr + c), dxC, hn::MulAdd(hn::LoadU(d, gVyYPtr + c), dyC, hn::MulAdd(hn::LoadU(d, gVyZPtr + c), dzC, vyC)));
                        const V rVzP = hn::MulAdd(hn::LoadU(d, gVzXPtr + c), dxC, hn::MulAdd(hn::LoadU(d, gVzYPtr + c), dyC, hn::MulAdd(hn::LoadU(d, gVzZPtr + c), dzC, vzC)));
                        const V fRP = hn::MulAdd(rVxP, mx, hn::MulAdd(rVyP, my, hn::Mul(rVzP, mz)));
                        const V vxP = hn::NegMulAdd(fRP, scmX, rVxP);
                        const V vyP = hn::NegMulAdd(fRP, scmY, rVyP);
                        const V vzP = hn::NegMulAdd(fRP, scmZ, rVzP);

                        const V dxN = hn::LoadU(d, nrmXPtr + eOff), dyN = hn::LoadU(d, nrmYPtr + eOff), dzN = hn::LoadU(d, nrmZPtr + eOff);
                        const V thM = hn::MulAdd(hn::LoadU(d, gThXPtr + nb), dxN, hn::MulAdd(hn::LoadU(d, gThYPtr + nb), dyN, hn::MulAdd(hn::LoadU(d, gThZPtr + nb), dzN, hn::LoadU(d, thI + nb))));
                        const V qM  = hn::MulAdd(hn::LoadU(d, gQXPtr  + nb), dxN, hn::MulAdd(hn::LoadU(d, gQYPtr  + nb), dyN, hn::MulAdd(hn::LoadU(d, gQZPtr  + nb), dzN, hn::LoadU(d, qI + nb))));
                        const V rVxM = hn::MulAdd(hn::LoadU(d, gVxXPtr + nb), dxN, hn::MulAdd(hn::LoadU(d, gVxYPtr + nb), dyN, hn::MulAdd(hn::LoadU(d, gVxZPtr + nb), dzN, vxN)));
                        const V rVyM = hn::MulAdd(hn::LoadU(d, gVyXPtr + nb), dxN, hn::MulAdd(hn::LoadU(d, gVyYPtr + nb), dyN, hn::MulAdd(hn::LoadU(d, gVyZPtr + nb), dzN, vyN)));
                        const V rVzM = hn::MulAdd(hn::LoadU(d, gVzXPtr + nb), dxN, hn::MulAdd(hn::LoadU(d, gVzYPtr + nb), dyN, hn::MulAdd(hn::LoadU(d, gVzZPtr + nb), dzN, vzN)));
                        const V fRM = hn::MulAdd(rVxM, mx, hn::MulAdd(rVyM, my, hn::Mul(rVzM, mz)));
                        const V vxM = hn::NegMulAdd(fRM, snmX, rVxM);
                        const V vyM = hn::NegMulAdd(fRM, snmY, rVyM);
                        const V vzM = hn::NegMulAdd(fRM, snmZ, rVzM);

                        thU  = hn::IfThenElse(maskPos, thP, thM);
                        qU   = hn::IfThenElse(maskPos, qP,  qM);
                        vxUm = hn::IfThenElse(maskPos, vxP, vxM);
                        vyUm = hn::IfThenElse(maskPos, vyP, vyM);
                        vzUm = hn::IfThenElse(maskPos, vzP, vzM);
                    }

                    const V fBack = hn::MulAdd(vxUm, rx, hn::MulAdd(vyUm, ry, hn::Mul(vzUm, rz)));
                    const V vxUc = hn::NegMulAdd(fBack, scmX, vxUm);
                    const V vyUc = hn::NegMulAdd(fBack, scmY, vyUm);
                    const V vzUc = hn::NegMulAdd(fBack, scmZ, vzUm);

                    fM  = hn::Add(fM, fluxM);
                    fTh = hn::MulAdd(fluxM, hn::Sub(thU, thC), fTh);
                    fQ  = hn::MulAdd(fluxM, hn::Sub(hn::Max(kZero, qU), qC), fQ);
                    fVx = hn::MulAdd(fluxM, hn::Sub(vxUc, vxC), fVx);
                    fVy = hn::MulAdd(fluxM, hn::Sub(vyUc, vyC), fVy);
                    fVz = hn::MulAdd(fluxM, hn::Sub(vzUc, vzC), fVz);
                }

                // Fold -dpC * pgfC directly into divV so Pass B2 needs zero multi-level pgf storage!
                const V netVx = hn::NegMulAdd(dpC, pgfCX, hn::Mul(fVx, invArea));
                const V netVy = hn::NegMulAdd(dpC, pgfCY, hn::Mul(fVy, invArea));
                const V netVz = hn::NegMulAdd(dpC, pgfCZ, hn::Mul(fVz, invArea));

                if (isFull) {
                    hn::StoreU(hn::Mul(fM, invArea),  d, divMOut  + c);
                    hn::StoreU(hn::Mul(fTh, invArea), d, divThOut + c);
                    hn::StoreU(hn::Mul(fQ,  invArea), d, divQOut  + c);
                    hn::StoreU(netVx, d, divVxOut + c);
                    hn::StoreU(netVy, d, divVyOut + c);
                    hn::StoreU(netVz, d, divVzOut + c);
                } else {
                    hn::BlendedStore(hn::Mul(fM, invArea),  maskRem, d, divMOut  + c);
                    hn::BlendedStore(hn::Mul(fTh, invArea), maskRem, d, divThOut + c);
                    hn::BlendedStore(hn::Mul(fQ,  invArea), maskRem, d, divQOut  + c);
                    hn::BlendedStore(netVx, maskRem, d, divVxOut + c);
                    hn::BlendedStore(netVy, maskRem, d, divVyOut + c);
                    hn::BlendedStore(netVz, maskRem, d, divVzOut + c);
                }
            }
            doFluxPerim(rowBase + (N - 1));
        }
    });
}

// =========================================================================
// Pass B2: Pure 1D Unit-Stride Vertical Continuity, Upwind Advection,
//          Coriolis, Top Sponge & Float32-Unbiased SSP-RK3 Stage Combine
// =========================================================================
void ComputeVerticalAndStageImpl(
    const CubedSphereGridHwy& grid,
    const AdvectedSlot& baseSlot,
    const AdvectedSlot& inSlot,
    AdvectedSlot& outSlot,
    float* HWY_RESTRICT omegaOutOrNull,
    NwpThreadScratch& scratch,
    int stage,
    float dt,
    float omegaRot
) {
    const hn::ScalableTag<float> d;
    using V = hn::Vec<decltype(d)>;
    const int iL = static_cast<int>(hn::Lanes(d));
    const int numCells = grid.numCells;
    const size_t S = static_cast<size_t>(grid.cellStride);

    const float spongeRate = 1.0f / (2.5f * 86400.0f);
    const float twoOmega = 2.0f * omegaRot;
    const float rkWeight = (stage == 1) ? 0.25f : (2.0f / 3.0f);

    const float* HWY_RESTRICT rxPtr = grid.rx.data();
    const float* HWY_RESTRICT ryPtr = grid.ry.data();
    const float* HWY_RESTRICT rzPtr = grid.rz.data();

    const float* HWY_RESTRICT vxB = baseSlot.vx.data();
    const float* HWY_RESTRICT vyB = baseSlot.vy.data();
    const float* HWY_RESTRICT vzB = baseSlot.vz.data();
    const float* HWY_RESTRICT thB = baseSlot.theta.data();
    const float* HWY_RESTRICT qB  = baseSlot.q.data();
    const float* HWY_RESTRICT psB = baseSlot.ps.data();

    const float* HWY_RESTRICT vxI = inSlot.vx.data();
    const float* HWY_RESTRICT vyI = inSlot.vy.data();
    const float* HWY_RESTRICT vzI = inSlot.vz.data();
    const float* HWY_RESTRICT thI = inSlot.theta.data();
    const float* HWY_RESTRICT qI  = inSlot.q.data();
    const float* HWY_RESTRICT psI = inSlot.ps.data();

    float* HWY_RESTRICT vxO = outSlot.vx.data();
    float* HWY_RESTRICT vyO = outSlot.vy.data();
    float* HWY_RESTRICT vzO = outSlot.vz.data();
    float* HWY_RESTRICT thO = outSlot.theta.data();
    float* HWY_RESTRICT qO  = outSlot.q.data();
    float* HWY_RESTRICT psO = outSlot.ps.data();

    const float* HWY_RESTRICT dpPtr = scratch.dp.data();
    const float* HWY_RESTRICT divMPtr  = scratch.divM.data();
    const float* HWY_RESTRICT divThPtr = scratch.divTh.data();
    const float* HWY_RESTRICT divQPtr  = scratch.divQ.data();
    const float* HWY_RESTRICT divVxPtr = scratch.divVx.data();
    const float* HWY_RESTRICT divVyPtr = scratch.divVy.data();
    const float* HWY_RESTRICT divVzPtr = scratch.divVz.data();

    const int numBlocks = (numCells + 15) / 16;
    ParallelRuntime::instance().parallelForRange(0, numBlocks, 16, [&](int bBeg, int bEnd) {
        const int cBeg = bBeg * 16;
        const int cEnd = std::min(numCells, bEnd * 16);

        const V kZero = hn::Zero(d);
        const V kHalf = hn::Set(d, 0.5f);
        const V kOne = hn::Set(d, 1.0f);
        const V kTen = hn::Set(d, 10.0f);
        const V kDt = hn::Set(d, dt);
        const V kTwoOmega = hn::Set(d, twoOmega);
        const V kSponge = hn::Set(d, spongeRate);
        const V kRkW = hn::Set(d, rkWeight);
        const V kPsMin = hn::Set(d, 40000.0f);
        const V kPsMax = hn::Set(d, 115000.0f);
        const V kThMin = hn::Set(d, 160.0f);
        const V kThMax = hn::Set(d, 750.0f);
        const V kQMax  = hn::Set(d, 0.06f);
        const V kVMax  = hn::Set(d, 140.0f);
        const V kPRef  = hn::Set(d, P_REF_F);

        alignas(64) float vertFluxM[NUM_HALF_LEVELS][16];

        for (int c = cBeg; c < cEnd; c += iL) {
            const int rem = cEnd - c;
            const bool isFull = rem >= iL;
            const auto maskRem = hn::FirstN(d, static_cast<size_t>(rem));

            const V rx = hn::LoadU(d, rxPtr + c);
            const V ry = hn::LoadU(d, ryPtr + c);
            const V rz = hn::LoadU(d, rzPtr + c);

            V sumDivM = kZero;
            for (int k = 0; k < NUM_LEVELS; ++k) {
                sumDivM = hn::Add(sumDivM, hn::LoadU(d, divMPtr + static_cast<size_t>(k) * S + static_cast<size_t>(c)));
            }
            const V dPsDt = hn::Neg(sumDivM);

            hn::Store(kZero, d, vertFluxM[0]);
            hn::Store(kZero, d, vertFluxM[NUM_LEVELS]);
            V cumDiv = kZero;
            for (int k = 0; k < NUM_LEVELS - 1; ++k) {
                cumDiv = hn::Add(cumDiv, hn::LoadU(d, divMPtr + static_cast<size_t>(k) * S + static_cast<size_t>(c)));
                const V vf = hn::Neg(hn::MulAdd(hn::Set(d, HYBRID_B[k + 1]), dPsDt, cumDiv));
                hn::Store(vf, d, vertFluxM[k + 1]);
            }

            const V ps0 = hn::LoadU(d, psB + c);
            const V psIn = hn::LoadU(d, psI + c);
            const V psEuler = hn::MulAdd(kDt, dPsDt, psIn);
            V psNew = (stage == 0) ? psEuler : hn::MulAdd(kRkW, hn::Sub(psEuler, ps0), ps0);
            psNew = ClampVec(d, psNew, kPsMin, kPsMax);

            if (isFull) hn::StoreU(psNew, d, psO + c);
            else hn::BlendedStore(psNew, maskRem, d, psO + c);

            for (int k = 0; k < NUM_LEVELS; ++k) {
                const size_t off = static_cast<size_t>(k) * S + static_cast<size_t>(c);
                const V dA = hn::Set(d, HYBRID_A[k + 1] - HYBRID_A[k]);
                const V dB = hn::Set(d, HYBRID_B[k + 1] - HYBRID_B[k]);
                const V dp0 = hn::MulAdd(dB, ps0, hn::Mul(dA, kPRef));
                const V dpIn = hn::LoadU(d, dpPtr + off);
                const V dpNew = hn::MulAdd(dB, psNew, hn::Mul(dA, kPRef));

                const V vxIn = hn::LoadU(d, vxI + off);
                const V vyIn = hn::LoadU(d, vyI + off);
                const V vzIn = hn::LoadU(d, vzI + off);
                const V thIn = hn::LoadU(d, thI + off);
                const V qIn  = hn::LoadU(d, qI + off);

                V vFluxTh = kZero, vFluxQ = kZero, vFluxVx = kZero, vFluxVy = kZero, vFluxVz = kZero;
                const V mTop = hn::Load(d, vertFluxM[k]);
                if (k > 0) {
                    const size_t upOff = static_cast<size_t>(k - 1) * S + static_cast<size_t>(c);
                    const auto topPos = hn::Ge(mTop, kZero);
                    vFluxTh = hn::NegMulAdd(mTop, hn::IfThenElseZero(topPos, hn::Sub(hn::LoadU(d, thI + upOff), thIn)), vFluxTh);
                    vFluxQ  = hn::NegMulAdd(mTop, hn::IfThenElseZero(topPos, hn::Sub(hn::LoadU(d, qI  + upOff), qIn)),  vFluxQ);
                    vFluxVx = hn::NegMulAdd(mTop, hn::IfThenElseZero(topPos, hn::Sub(hn::LoadU(d, vxI + upOff), vxIn)), vFluxVx);
                    vFluxVy = hn::NegMulAdd(mTop, hn::IfThenElseZero(topPos, hn::Sub(hn::LoadU(d, vyI + upOff), vyIn)), vFluxVy);
                    vFluxVz = hn::NegMulAdd(mTop, hn::IfThenElseZero(topPos, hn::Sub(hn::LoadU(d, vzI + upOff), vzIn)), vFluxVz);
                }
                const V mBot = hn::Load(d, vertFluxM[k + 1]);
                if (k < NUM_LEVELS - 1) {
                    const size_t dnOff = static_cast<size_t>(k + 1) * S + static_cast<size_t>(c);
                    const auto botNeg = hn::Lt(mBot, kZero);
                    vFluxTh = hn::MulAdd(mBot, hn::IfThenElseZero(botNeg, hn::Sub(hn::LoadU(d, thI + dnOff), thIn)), vFluxTh);
                    vFluxQ  = hn::MulAdd(mBot, hn::IfThenElseZero(botNeg, hn::Sub(hn::LoadU(d, qI  + dnOff), qIn)),  vFluxQ);
                    vFluxVx = hn::MulAdd(mBot, hn::IfThenElseZero(botNeg, hn::Sub(hn::LoadU(d, vxI + dnOff), vxIn)), vFluxVx);
                    vFluxVy = hn::MulAdd(mBot, hn::IfThenElseZero(botNeg, hn::Sub(hn::LoadU(d, vyI + dnOff), vyIn)), vFluxVy);
                    vFluxVz = hn::MulAdd(mBot, hn::IfThenElseZero(botNeg, hn::Sub(hn::LoadU(d, vzI + dnOff), vzIn)), vFluxVz);
                }

                // Coriolis + optional top sponge (PGF already folded into divVx/Y/Z!)
                V accX = hn::Mul(kTwoOmega, vyIn);
                V accY = hn::Neg(hn::Mul(kTwoOmega, vxIn));
                V accZ = kZero;
                if (k == 0) {
                    accX = hn::NegMulAdd(kSponge, vxIn, accX);
                    accY = hn::NegMulAdd(kSponge, vyIn, accY);
                    accZ = hn::Neg(hn::Mul(kSponge, vzIn));
                }

                // Exact conservative perturbation-form SSP-RK3 combine for all 5 advected fields
                const V dtForceVx = hn::Mul(kDt, hn::Sub(hn::Mul(dpIn, accX), hn::Add(hn::LoadU(d, divVxPtr + off), vFluxVx)));
                const V dtForceVy = hn::Mul(kDt, hn::Sub(hn::Mul(dpIn, accY), hn::Add(hn::LoadU(d, divVyPtr + off), vFluxVy)));
                const V dtForceVz = hn::Mul(kDt, hn::Sub(hn::Mul(dpIn, accZ), hn::Add(hn::LoadU(d, divVzPtr + off), vFluxVz)));
                const V dtFluxTh  = hn::Mul(kDt, hn::Add(hn::LoadU(d, divThPtr + off), vFluxTh));
                const V dtFluxQ   = hn::Mul(kDt, hn::Add(hn::LoadU(d, divQPtr  + off), vFluxQ));

                const V invDp = hn::Div(kOne, hn::Max(kTen, dpNew));
                V vxNew, vyNew, vzNew, thNew, qNew;
                if (stage == 0) {
                    vxNew = hn::MulAdd(dtForceVx, invDp, vxIn);
                    vyNew = hn::MulAdd(dtForceVy, invDp, vyIn);
                    vzNew = hn::MulAdd(dtForceVz, invDp, vzIn);
                    thNew = ClampVec(d, hn::NegMulAdd(dtFluxTh, invDp, thIn), kThMin, kThMax);
                    qNew  = ClampVec(d, hn::NegMulAdd(dtFluxQ,  invDp, qIn),  kZero,  kQMax);
                } else {
                    const V vx0 = hn::LoadU(d, vxB + off);
                    const V vy0 = hn::LoadU(d, vyB + off);
                    const V vz0 = hn::LoadU(d, vzB + off);
                    const V th0 = hn::LoadU(d, thB + off);
                    const V q0  = hn::LoadU(d, qB  + off);
                    const V dpEul = hn::MulAdd(dB, psEuler, hn::Mul(dA, kPRef));
                    const V wInvDp = hn::Mul(kRkW, invDp);

                    vxNew = hn::MulAdd(wInvDp, hn::MulAdd(dpEul, hn::Sub(vxIn, vx0), dtForceVx), vx0);
                    vyNew = hn::MulAdd(wInvDp, hn::MulAdd(dpEul, hn::Sub(vyIn, vy0), dtForceVy), vy0);
                    vzNew = hn::MulAdd(wInvDp, hn::MulAdd(dpEul, hn::Sub(vzIn, vz0), dtForceVz), vz0);
                    thNew = ClampVec(d, hn::MulAdd(wInvDp, hn::Sub(hn::Mul(dpEul, hn::Sub(thIn, th0)), dtFluxTh), th0), kThMin, kThMax);
                    qNew  = ClampVec(d, hn::MulAdd(wInvDp, hn::Sub(hn::Mul(dpEul, hn::Sub(qIn,  q0)),  dtFluxQ),  q0),  kZero,  kQMax);
                }

                const V vRad = hn::MulAdd(vxNew, rx, hn::MulAdd(vyNew, ry, hn::Mul(vzNew, rz)));
                vxNew = hn::NegMulAdd(vRad, rx, vxNew);
                vyNew = hn::NegMulAdd(vRad, ry, vyNew);
                vzNew = hn::NegMulAdd(vRad, rz, vzNew);

                const V vMag = hn::Sqrt(hn::MulAdd(vxNew, vxNew, hn::MulAdd(vyNew, vyNew, hn::Mul(vzNew, vzNew))));
                const V vSc = hn::Div(kVMax, hn::Max(kVMax, vMag));
                vxNew = hn::Mul(vxNew, vSc);
                vyNew = hn::Mul(vyNew, vSc);
                vzNew = hn::Mul(vzNew, vSc);

                if (isFull) {
                    hn::StoreU(vxNew, d, vxO + off);
                    hn::StoreU(vyNew, d, vyO + off);
                    hn::StoreU(vzNew, d, vzO + off);
                    hn::StoreU(thNew, d, thO + off);
                    hn::StoreU(qNew,  d, qO  + off);
                    if (omegaOutOrNull) {
                        const V bMid = hn::Set(d, 0.5f * (HYBRID_B[k] + HYBRID_B[k + 1]));
                        const V om = hn::MulAdd(bMid, dPsDt, hn::Mul(kHalf, hn::Add(mTop, mBot)));
                        hn::StoreU(om, d, omegaOutOrNull + off);
                    }
                } else {
                    hn::BlendedStore(vxNew, maskRem, d, vxO + off);
                    hn::BlendedStore(vyNew, maskRem, d, vyO + off);
                    hn::BlendedStore(vzNew, maskRem, d, vzO + off);
                    hn::BlendedStore(thNew, maskRem, d, thO + off);
                    hn::BlendedStore(qNew,  maskRem, d, qO  + off);
                    if (omegaOutOrNull) {
                        const V bMid = hn::Set(d, 0.5f * (HYBRID_B[k] + HYBRID_B[k + 1]));
                        const V om = hn::MulAdd(bMid, dPsDt, hn::Mul(kHalf, hn::Add(mTop, mBot)));
                        hn::BlendedStore(om, maskRem, d, omegaOutOrNull + off);
                    }
                }
            }
        }
    });
}

// =========================================================================
// Pass C: Level-by-Level L2/L3-Resident Conservative Biharmonic Hyperdiffusion
// =========================================================================
void ApplyHyperdiffusionImpl(
    const CubedSphereGridHwy& grid,
    AdvectedSlot& s0,
    NwpThreadScratch& scratch,
    float dt,
    float nu4
) {
    const float coeff = dt * nu4;
    if (coeff <= 0.0f) return;

    const hn::ScalableTag<float> d;
    using V = hn::Vec<decltype(d)>;
    const int iL = static_cast<int>(hn::Lanes(d));
    const int N = grid.N;
    const int numCells = grid.numCells;
    const size_t S = static_cast<size_t>(grid.cellStride);

    const float* HWY_RESTRICT psPtr = s0.ps.data();
    float* HWY_RESTRICT thP   = scratch.thPrimeData();
    float* HWY_RESTRICT lapVx = scratch.lapVxData();
    float* HWY_RESTRICT lapVy = scratch.lapVyData();
    float* HWY_RESTRICT lapVz = scratch.lapVzData();
    float* HWY_RESTRICT lapTh = scratch.lapThData();
    float* HWY_RESTRICT lapQ  = scratch.lapQData();

    const float* HWY_RESTRICT rxPtr = grid.rx.data();
    const float* HWY_RESTRICT ryPtr = grid.ry.data();
    const float* HWY_RESTRICT rzPtr = grid.rz.data();
    const float* HWY_RESTRICT invAreaPtr = grid.invArea.data();
    const float* HWY_RESTRICT wLapPtr = grid.wLap.data();
    const float* HWY_RESTRICT sNCXPtr = grid.sNC_x.data();
    const float* HWY_RESTRICT sNCYPtr = grid.sNC_y.data();
    const float* HWY_RESTRICT sNCZPtr = grid.sNC_z.data();

    const int nbOffsets[4] = {1, -1, N, -N};
    const int totalRows = NUM_FACES * N;
    const int32_t* HWY_RESTRICT nbIdxPtr = grid.neighborIdx.data();
    const int numBlocks = (numCells + 15) / 16;

    for (int k = 0; k < NUM_LEVELS; ++k) {
        const size_t kBase = static_cast<size_t>(k) * S;
        float* HWY_RESTRICT vxPtr = s0.vx.data() + kBase;
        float* HWY_RESTRICT vyPtr = s0.vy.data() + kBase;
        float* HWY_RESTRICT vzPtr = s0.vz.data() + kBase;
        float* HWY_RESTRICT thPtr = s0.theta.data() + kBase;
        float* HWY_RESTRICT qPtr  = s0.q.data() + kBase;

        // C0: theta' for level k (single-level buffer = 98 KB @ C64, L2 hot!)
        const float aTop = HYBRID_A[k], bTop = HYBRID_B[k];
        const float aBot = HYBRID_A[k + 1], bBot = HYBRID_B[k + 1];
        ParallelRuntime::instance().parallelForRange(0, numBlocks, 16, [&](int bBeg, int bEnd) {
            const int cBeg = bBeg * 16;
            const int cEnd = std::min(numCells, bEnd * 16);
            const V kOne = hn::Set(d, 1.0f);
            const V kTen = hn::Set(d, 10.0f);
            const V kPRef = hn::Set(d, P_REF_F);
            const V kInvPRef = hn::Set(d, INV_P_REF_F);
            const V kTRef = hn::Set(d, T_REF_F);
            const V kNegKappa = hn::Set(d, -KAPPA_F);
            const V kAlphaMin = hn::Set(d, 1e-4f);
            const V kAlphaMax = hn::Set(d, 0.99f);
            const V vATopP = hn::Set(d, aTop * P_REF_F);
            const V vBTop  = hn::Set(d, bTop);
            const V vABotP = hn::Set(d, aBot * P_REF_F);
            const V vBBot  = hn::Set(d, bBot);

            for (int c = cBeg; c < cEnd; c += iL) {
                const int rem = cEnd - c;
                const bool isFull = rem >= iL;
                const auto maskRem = hn::FirstN(d, static_cast<size_t>(rem));
                const V ps = hn::LoadU(d, psPtr + c);
                const V pTop = hn::MulAdd(vBTop, ps, vATopP);
                const V pBot = hn::MulAdd(vBBot, ps, vABotP);
                const V dp = hn::Max(kTen, hn::Sub(pBot, pTop));
                const V lnRatio = hn::Log(d, hn::Div(pBot, hn::Max(kOne, pTop)));
                const V alpha = ClampVec(d, hn::NegMulAdd(hn::Div(pTop, dp), lnRatio, kOne), kAlphaMin, kAlphaMax);
                const V lnPOverPref = hn::Sub(hn::Log(d, hn::Mul(pBot, kInvPRef)), alpha);
                const V thRef = hn::Mul(kTRef, hn::Exp(d, hn::Mul(kNegKappa, lnPOverPref)));
                const V tp = hn::Sub(hn::LoadU(d, thPtr + c), thRef);
                if (isFull) hn::StoreU(tp, d, thP + c);
                else hn::BlendedStore(tp, maskRem, d, thP + c);
            }
        });

        // C1: lap = nabla^2(state) for level k (row-fused interior SIMD + perimeter)
        auto doLapPerim = [&](int c) {
            const float rx = rxPtr[c], ry = ryPtr[c], rz = rzPtr[c], invArea = invAreaPtr[c];
            const float vxC = vxPtr[c], vyC = vyPtr[c], vzC = vzPtr[c], thC = thP[c], qC = qPtr[c];
            float lVx = 0, lVy = 0, lVz = 0, lTh = 0, lQ = 0;
            for (int dir = 0; dir < 4; ++dir) {
                const int nb = nbIdxPtr[c * 4 + dir];
                const size_t eOff = static_cast<size_t>(dir) * S + static_cast<size_t>(c);
                const float wL = wLapPtr[eOff];
                const float nvx = vxPtr[nb], nvy = vyPtr[nb], nvz = vzPtr[nb];
                const float dot = nvx * rx + nvy * ry + nvz * rz;
                lVx += wL * ((nvx - dot * sNCXPtr[eOff]) - vxC);
                lVy += wL * ((nvy - dot * sNCYPtr[eOff]) - vyC);
                lVz += wL * ((nvz - dot * sNCZPtr[eOff]) - vzC);
                lTh += wL * (thP[nb] - thC);
                lQ  += wL * (qPtr[nb] - qC);
            }
            lapVx[c] = lVx * invArea; lapVy[c] = lVy * invArea; lapVz[c] = lVz * invArea;
            lapTh[c] = lTh * invArea; lapQ[c]  = lQ  * invArea;
        };

        ParallelRuntime::instance().parallelForRange(0, totalRows, 8, [&](int rBeg, int rEnd) {
            const V kZero = hn::Zero(d);
            for (int rowIdx = rBeg; rowIdx < rEnd; ++rowIdx) {
                const int f = rowIdx / N;
                const int j = rowIdx % N;
                const int rowBase = (f * N + j) * N;
                if (j == 0 || j == N - 1) {
                    for (int i = 0; i < N; ++i) doLapPerim(rowBase + i);
                    continue;
                }
                doLapPerim(rowBase);
                for (int i = 1; i < N - 1; i += iL) {
                    const int rem = (N - 1) - i;
                    const bool isFull = rem >= iL;
                    const auto maskRem = hn::FirstN(d, static_cast<size_t>(rem));
                    const int c = rowBase + i;

                    const V rx = hn::LoadU(d, rxPtr + c), ry = hn::LoadU(d, ryPtr + c), rz = hn::LoadU(d, rzPtr + c);
                    const V invArea = hn::LoadU(d, invAreaPtr + c);
                    const V vxC = hn::LoadU(d, vxPtr + c), vyC = hn::LoadU(d, vyPtr + c), vzC = hn::LoadU(d, vzPtr + c);
                    const V thC = hn::LoadU(d, thP + c), qC = hn::LoadU(d, qPtr + c);

                    V lVx = kZero, lVy = kZero, lVz = kZero, lTh = kZero, lQ = kZero;
                    for (int dir = 0; dir < 4; ++dir) {
                        const size_t eOff = static_cast<size_t>(dir) * S + static_cast<size_t>(c);
                        const int nb = c + nbOffsets[dir];
                        const V wL = hn::LoadU(d, wLapPtr + eOff);
                        const V nvx = hn::LoadU(d, vxPtr + nb), nvy = hn::LoadU(d, vyPtr + nb), nvz = hn::LoadU(d, vzPtr + nb);
                        const V dot = hn::MulAdd(nvx, rx, hn::MulAdd(nvy, ry, hn::Mul(nvz, rz)));
                        lVx = hn::MulAdd(wL, hn::Sub(hn::NegMulAdd(dot, hn::LoadU(d, sNCXPtr + eOff), nvx), vxC), lVx);
                        lVy = hn::MulAdd(wL, hn::Sub(hn::NegMulAdd(dot, hn::LoadU(d, sNCYPtr + eOff), nvy), vyC), lVy);
                        lVz = hn::MulAdd(wL, hn::Sub(hn::NegMulAdd(dot, hn::LoadU(d, sNCZPtr + eOff), nvz), vzC), lVz);
                        lTh = hn::MulAdd(wL, hn::Sub(hn::LoadU(d, thP + nb), thC), lTh);
                        lQ  = hn::MulAdd(wL, hn::Sub(hn::LoadU(d, qPtr + nb), qC), lQ);
                    }
                    if (isFull) {
                        hn::StoreU(hn::Mul(lVx, invArea), d, lapVx + c);
                        hn::StoreU(hn::Mul(lVy, invArea), d, lapVy + c);
                        hn::StoreU(hn::Mul(lVz, invArea), d, lapVz + c);
                        hn::StoreU(hn::Mul(lTh, invArea), d, lapTh + c);
                        hn::StoreU(hn::Mul(lQ,  invArea), d, lapQ  + c);
                    } else {
                        hn::BlendedStore(hn::Mul(lVx, invArea), maskRem, d, lapVx + c);
                        hn::BlendedStore(hn::Mul(lVy, invArea), maskRem, d, lapVy + c);
                        hn::BlendedStore(hn::Mul(lVz, invArea), maskRem, d, lapVz + c);
                        hn::BlendedStore(hn::Mul(lTh, invArea), maskRem, d, lapTh + c);
                        hn::BlendedStore(hn::Mul(lQ,  invArea), maskRem, d, lapQ  + c);
                    }
                }
                doLapPerim(rowBase + (N - 1));
            }
        });

        // C2: state -= dt * nu4 * nabla^2(lap) for level k (row-fused interior SIMD + perimeter)
        auto doBiharmPerim = [&](int c) {
            const float rx = rxPtr[c], ry = ryPtr[c], rz = rzPtr[c];
            const float cInvA = coeff * invAreaPtr[c];
            const float lVxC = lapVx[c], lVyC = lapVy[c], lVzC = lapVz[c], lThC = lapTh[c], lQC = lapQ[c];
            float bVx = 0, bVy = 0, bVz = 0, bTh = 0, bQ = 0;
            for (int dir = 0; dir < 4; ++dir) {
                const int nb = nbIdxPtr[c * 4 + dir];
                const size_t eOff = static_cast<size_t>(dir) * S + static_cast<size_t>(c);
                const float wL = wLapPtr[eOff];
                const float nvx = lapVx[nb], nvy = lapVy[nb], nvz = lapVz[nb];
                const float dot = nvx * rx + nvy * ry + nvz * rz;
                bVx += wL * ((nvx - dot * sNCXPtr[eOff]) - lVxC);
                bVy += wL * ((nvy - dot * sNCYPtr[eOff]) - lVyC);
                bVz += wL * ((nvz - dot * sNCZPtr[eOff]) - lVzC);
                bTh += wL * (lapTh[nb] - lThC);
                bQ  += wL * (lapQ[nb]  - lQC);
            }
            float vx = vxPtr[c] - cInvA * bVx;
            float vy = vyPtr[c] - cInvA * bVy;
            float vz = vzPtr[c] - cInvA * bVz;
            const float vRad = vx * rx + vy * ry + vz * rz;
            vx -= vRad * rx; vy -= vRad * ry; vz -= vRad * rz;
            vxPtr[c] = vx; vyPtr[c] = vy; vzPtr[c] = vz;
            thPtr[c] = std::max(160.0f, std::min(750.0f, thPtr[c] - cInvA * bTh));
            qPtr[c]  = std::max(0.0f, qPtr[c] - 0.5f * cInvA * bQ);
        };

        ParallelRuntime::instance().parallelForRange(0, totalRows, 8, [&](int rBeg, int rEnd) {
            const V kZero = hn::Zero(d);
            const V kCoeff = hn::Set(d, coeff);
            const V kHalfCoeff = hn::Set(d, 0.5f * coeff);
            const V kThMin = hn::Set(d, 160.0f);
            const V kThMax = hn::Set(d, 750.0f);

            for (int rowIdx = rBeg; rowIdx < rEnd; ++rowIdx) {
                const int f = rowIdx / N;
                const int j = rowIdx % N;
                const int rowBase = (f * N + j) * N;
                if (j == 0 || j == N - 1) {
                    for (int i = 0; i < N; ++i) doBiharmPerim(rowBase + i);
                    continue;
                }
                doBiharmPerim(rowBase);
                for (int i = 1; i < N - 1; i += iL) {
                    const int rem = (N - 1) - i;
                    const bool isFull = rem >= iL;
                    const auto maskRem = hn::FirstN(d, static_cast<size_t>(rem));
                    const int c = rowBase + i;

                    const V rx = hn::LoadU(d, rxPtr + c), ry = hn::LoadU(d, ryPtr + c), rz = hn::LoadU(d, rzPtr + c);
                    const V cInvA = hn::Mul(kCoeff, hn::LoadU(d, invAreaPtr + c));
                    const V cHalfInvA = hn::Mul(kHalfCoeff, hn::LoadU(d, invAreaPtr + c));
                    const V lVxC = hn::LoadU(d, lapVx + c), lVyC = hn::LoadU(d, lapVy + c), lVzC = hn::LoadU(d, lapVz + c);
                    const V lThC = hn::LoadU(d, lapTh + c), lQC = hn::LoadU(d, lapQ + c);

                    V bVx = kZero, bVy = kZero, bVz = kZero, bTh = kZero, bQ = kZero;
                    for (int dir = 0; dir < 4; ++dir) {
                        const size_t eOff = static_cast<size_t>(dir) * S + static_cast<size_t>(c);
                        const int nb = c + nbOffsets[dir];
                        const V wL = hn::LoadU(d, wLapPtr + eOff);
                        const V nvx = hn::LoadU(d, lapVx + nb), nvy = hn::LoadU(d, lapVy + nb), nvz = hn::LoadU(d, lapVz + nb);
                        const V dot = hn::MulAdd(nvx, rx, hn::MulAdd(nvy, ry, hn::Mul(nvz, rz)));
                        bVx = hn::MulAdd(wL, hn::Sub(hn::NegMulAdd(dot, hn::LoadU(d, sNCXPtr + eOff), nvx), lVxC), bVx);
                        bVy = hn::MulAdd(wL, hn::Sub(hn::NegMulAdd(dot, hn::LoadU(d, sNCYPtr + eOff), nvy), lVyC), bVy);
                        bVz = hn::MulAdd(wL, hn::Sub(hn::NegMulAdd(dot, hn::LoadU(d, sNCZPtr + eOff), nvz), lVzC), bVz);
                        bTh = hn::MulAdd(wL, hn::Sub(hn::LoadU(d, lapTh + nb), lThC), bTh);
                        bQ  = hn::MulAdd(wL, hn::Sub(hn::LoadU(d, lapQ  + nb), lQC), bQ);
                    }

                    V vx = hn::NegMulAdd(cInvA, bVx, hn::LoadU(d, vxPtr + c));
                    V vy = hn::NegMulAdd(cInvA, bVy, hn::LoadU(d, vyPtr + c));
                    V vz = hn::NegMulAdd(cInvA, bVz, hn::LoadU(d, vzPtr + c));
                    const V vRad = hn::MulAdd(vx, rx, hn::MulAdd(vy, ry, hn::Mul(vz, rz)));
                    vx = hn::NegMulAdd(vRad, rx, vx);
                    vy = hn::NegMulAdd(vRad, ry, vy);
                    vz = hn::NegMulAdd(vRad, rz, vz);
                    const V thNew = ClampVec(d, hn::NegMulAdd(cInvA, bTh, hn::LoadU(d, thPtr + c)), kThMin, kThMax);
                    const V qNew  = hn::Max(kZero, hn::NegMulAdd(cHalfInvA, bQ, hn::LoadU(d, qPtr + c)));

                    if (isFull) {
                        hn::StoreU(vx, d, vxPtr + c); hn::StoreU(vy, d, vyPtr + c); hn::StoreU(vz, d, vzPtr + c);
                        hn::StoreU(thNew, d, thPtr + c); hn::StoreU(qNew, d, qPtr + c);
                    } else {
                        hn::BlendedStore(vx, maskRem, d, vxPtr + c); hn::BlendedStore(vy, maskRem, d, vyPtr + c); hn::BlendedStore(vz, maskRem, d, vzPtr + c);
                        hn::BlendedStore(thNew, maskRem, d, thPtr + c); hn::BlendedStore(qNew, maskRem, d, qPtr + c);
                    }
                }
                doBiharmPerim(rowBase + (N - 1));
            }
        });
    }
}

// =========================================================================
// Lightweight Diagnostics Update (for initial state & dry dynamical runs)
// =========================================================================
void UpdateDiagnosticsImpl(const CubedSphereGridHwy& grid, NwpWorldState& world) {
    const hn::ScalableTag<float> d;
    using V = hn::Vec<decltype(d)>;
    const int iL = static_cast<int>(hn::Lanes(d));
    const int numCells = grid.numCells;
    const size_t S = static_cast<size_t>(grid.cellStride);

    const SunDirection sun = computeSunDirection(world.simTimeSec, world.params);
    const float sunXf = static_cast<float>(sun.sunX);
    const float sunYf = static_cast<float>(sun.sunY);
    const float sunZf = static_cast<float>(sun.sunZ);
    const float solarConstF = static_cast<float>(world.params.solarConstant);

    const size_t offSfc = static_cast<size_t>(LEVEL_SFC) * S;
    const size_t off500 = static_cast<size_t>(LEVEL_500) * S;
    const size_t offUp  = static_cast<size_t>(LEVEL_SHEAR_TOP) * S;
    const size_t off700 = static_cast<size_t>(LEVEL_700) * S;

    const int numBlocks = (numCells + 15) / 16;
    ParallelRuntime::instance().parallelForRange(0, numBlocks, 16, [&](int bBeg, int bEnd) {
        const int cBeg = bBeg * 16;
        const int cEnd = std::min(numCells, bEnd * 16);

        const V kZero = hn::Zero(d);
        const V kOne = hn::Set(d, 1.0f);
        const V kTen = hn::Set(d, 10.0f);
        const V kHalf = hn::Set(d, 0.5f);
        const V kPRef = hn::Set(d, P_REF_F);
        const V kInvPRef = hn::Set(d, INV_P_REF_F);
        const V kKappa = hn::Set(d, KAPPA_F);
        const V kAlphaMin = hn::Set(d, 1e-4f);
        const V kAlphaMax = hn::Set(d, 0.99f);
        const V kGravOverR = hn::Set(d, NWP_GRAVITY_F / R_DRY_F);
        const V kSunX = hn::Set(d, sunXf);
        const V kSunY = hn::Set(d, sunYf);
        const V kSunZ = hn::Set(d, sunZf);
        const V kS0 = hn::Set(d, solarConstF);
        const V kA11 = hn::Set(d, HYBRID_A[LEVEL_SFC]);
        const V kB11 = hn::Set(d, HYBRID_B[LEVEL_SFC]);

        for (int c = cBeg; c < cEnd; c += iL) {
            const int rem = cEnd - c;
            const bool isFull = rem >= iL;
            const auto maskRem = hn::FirstN(d, static_cast<size_t>(rem));

            const V rx = hn::LoadU(d, grid.rx.data() + c);
            const V ry = hn::LoadU(d, grid.ry.data() + c);
            const V rz = hn::LoadU(d, grid.rz.data() + c);
            const V elev = hn::LoadU(d, world.elevM.data() + c);
            const V lf = hn::LoadU(d, world.landFrac.data() + c);
            const V ps = hn::LoadU(d, world.s0.ps.data() + c);
            const V Ts = hn::LoadU(d, world.Ts.data() + c);

            const V vxS = hn::LoadU(d, world.s0.vx.data() + offSfc + c);
            const V vyS = hn::LoadU(d, world.s0.vy.data() + offSfc + c);
            const V vzS = hn::LoadU(d, world.s0.vz.data() + offSfc + c);
            const V thS = hn::LoadU(d, world.s0.theta.data() + offSfc + c);

            const V r10 = hn::IfThenElse(hn::Lt(lf, kHalf), hn::Set(d, 0.80f), hn::Set(d, 0.62f));
            const V pTop = hn::MulAdd(kB11, ps, hn::Mul(kA11, kPRef));
            const V dp = hn::Max(kTen, hn::Sub(ps, pTop));
            const V lnRatio = hn::Log(d, hn::Div(ps, hn::Max(kOne, pTop)));
            const V alpha = ClampVec(d, hn::NegMulAdd(hn::Div(pTop, dp), lnRatio, kOne), kAlphaMin, kAlphaMax);
            const V lnPOverPref = hn::Sub(hn::Log(d, hn::Mul(ps, kInvPRef)), alpha);
            const V tSfcAir = hn::Mul(thS, hn::Exp(d, hn::Mul(kKappa, lnPOverPref)));
            const V t2m = hn::MulAdd(hn::Set(d, 0.65f), tSfcAir, hn::Mul(hn::Set(d, 0.35f), Ts));
            const V tMean = hn::Max(hn::Set(d, 255.0f), hn::MulAdd(hn::Set(d, 0.00325f), elev, t2m));
            const V mslp = hn::Mul(ps, hn::Exp(d, hn::Div(hn::Mul(kGravOverR, elev), tMean)));
            const V cosZ = hn::Max(kZero, hn::MulAdd(rx, kSunX, hn::MulAdd(ry, kSunY, hn::Mul(rz, kSunZ))));

            const V shX = hn::Sub(hn::LoadU(d, world.s0.vx.data() + offUp + c), vxS);
            const V shY = hn::Sub(hn::LoadU(d, world.s0.vy.data() + offUp + c), vyS);
            const V shZ = hn::Sub(hn::LoadU(d, world.s0.vz.data() + offUp + c), vzS);
            const V shear = hn::Sqrt(hn::MulAdd(shX, shX, hn::MulAdd(shY, shY, hn::Mul(shZ, shZ))));

            const V v5x = hn::LoadU(d, world.s0.vx.data() + off500 + c);
            const V v5y = hn::LoadU(d, world.s0.vy.data() + off500 + c);
            const V v5z = hn::LoadU(d, world.s0.vz.data() + off500 + c);
            const V v500 = hn::Sqrt(hn::MulAdd(v5x, v5x, hn::MulAdd(v5y, v5y, hn::Mul(v5z, v5z))));
            const V om700 = hn::LoadU(d, world.omega.data() + off700 + c);

            if (isFull) {
                hn::StoreU(hn::Mul(vxS, r10), d, world.u10x.data() + c);
                hn::StoreU(hn::Mul(vyS, r10), d, world.u10y.data() + c);
                hn::StoreU(hn::Mul(vzS, r10), d, world.u10z.data() + c);
                hn::StoreU(mslp, d, world.mslp.data() + c);
                hn::StoreU(shear, d, world.deepShear.data() + c);
                hn::StoreU(v500, d, world.v500Mag.data() + c);
                hn::StoreU(om700, d, world.omega700.data() + c);
                hn::StoreU(t2m, d, world.t2m.data() + c);
                hn::StoreU(hn::Mul(kS0, cosZ), d, world.insolation.data() + c);
            } else {
                hn::BlendedStore(hn::Mul(vxS, r10), maskRem, d, world.u10x.data() + c);
                hn::BlendedStore(hn::Mul(vyS, r10), maskRem, d, world.u10y.data() + c);
                hn::BlendedStore(hn::Mul(vzS, r10), maskRem, d, world.u10z.data() + c);
                hn::BlendedStore(mslp, maskRem, d, world.mslp.data() + c);
                hn::BlendedStore(shear, maskRem, d, world.deepShear.data() + c);
                hn::BlendedStore(v500, maskRem, d, world.v500Mag.data() + c);
                hn::BlendedStore(om700, maskRem, d, world.omega700.data() + c);
                hn::BlendedStore(t2m, maskRem, d, world.t2m.data() + c);
                hn::BlendedStore(hn::Mul(kS0, cosZ), maskRem, d, world.insolation.data() + c);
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

HWY_EXPORT(GetWeatherTargetNameImpl);
HWY_EXPORT(ComputeHydrostaticImpl);
HWY_EXPORT(ComputeGradientsLevelImpl);
HWY_EXPORT(ComputeFluxHorizLevelImpl);
HWY_EXPORT(ComputeVerticalAndStageImpl);
HWY_EXPORT(ApplyHyperdiffusionImpl);
HWY_EXPORT(UpdateDiagnosticsImpl);

const char* weatherHighwayTargetName() {
    return HWY_DYNAMIC_DISPATCH(GetWeatherTargetNameImpl)();
}

void computeHydrostaticHwy(
    const CubedSphereGridHwy& grid,
    const AdvectedSlot& slot,
    const float* elevM,
    float* phiPrimeOut,
    NwpThreadScratch& scratch
) {
    scratch.ensureCapacity(grid.cellStride);
    HWY_DYNAMIC_DISPATCH(ComputeHydrostaticImpl)(grid, slot, elevM, phiPrimeOut, scratch);
}

void computeGradientsLevelHwy(
    const CubedSphereGridHwy& grid,
    const AdvectedSlot& slot,
    const float* phiPrime,
    NwpThreadScratch& scratch,
    int k
) {
    scratch.ensureCapacity(grid.cellStride);
    HWY_DYNAMIC_DISPATCH(ComputeGradientsLevelImpl)(grid, slot, phiPrime, scratch, k);
}

void computeFluxHorizLevelHwy(
    const CubedSphereGridHwy& grid,
    const AdvectedSlot& inSlot,
    const float* phiPrimeIn,
    NwpThreadScratch& scratch,
    int k,
    float dt
) {
    scratch.ensureCapacity(grid.cellStride);
    HWY_DYNAMIC_DISPATCH(ComputeFluxHorizLevelImpl)(grid, inSlot, phiPrimeIn, scratch, k, dt);
}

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
) {
    scratch.ensureCapacity(grid.cellStride);
    HWY_DYNAMIC_DISPATCH(ComputeVerticalAndStageImpl)(
        grid, baseSlot, inSlot, outSlot, omegaOutOrNull, scratch, stage, dt, omegaRot);
}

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
) {
    scratch.ensureCapacity(grid.cellStride);
    for (int k = 0; k < NUM_LEVELS; ++k) {
        HWY_DYNAMIC_DISPATCH(ComputeGradientsLevelImpl)(grid, inSlot, phiPrimeIn, scratch, k);
        HWY_DYNAMIC_DISPATCH(ComputeFluxHorizLevelImpl)(grid, inSlot, phiPrimeIn, scratch, k, dt);
    }
    HWY_DYNAMIC_DISPATCH(ComputeVerticalAndStageImpl)(
        grid, baseSlot, inSlot, outSlot, omegaOutOrNull, scratch, stage, dt, omegaRot);
}

void applyHyperdiffusionHwy(
    const CubedSphereGridHwy& grid,
    AdvectedSlot& s0,
    NwpThreadScratch& scratch,
    float dt,
    float nu4
) {
    scratch.ensureCapacity(grid.cellStride);
    HWY_DYNAMIC_DISPATCH(ApplyHyperdiffusionImpl)(grid, s0, scratch, dt, nu4);
}

void updateDiagnosticsHwy(const CubedSphereGridHwy& grid, NwpWorldState& world) {
    HWY_DYNAMIC_DISPATCH(UpdateDiagnosticsImpl)(grid, world);
}

void stepDynamicsOne(
    const CubedSphereGridHwy& grid,
    NwpWorldState& world,
    NwpThreadScratch& scratch
) {
    scratch.ensureCapacity(grid.cellStride);
    const float dt = static_cast<float>(world.dtDyn);
    const float omegaRot = static_cast<float>((2.0 * PI_D) / world.params.dayLengthSec);

    // SSP-RK3 Stage 0: s0 -> rk1
    computeHydrostaticHwy(grid, world.s0, world.elevM.data(), world.phiPrime.data(), scratch);
    computeGradientsAndFluxStageHwy(grid, world.s0, world.s0, scratch.rk1, world.phiPrime.data(), nullptr, scratch, 0, dt, omegaRot);

    // SSP-RK3 Stage 1: rk1 -> rk2
    computeHydrostaticHwy(grid, scratch.rk1, world.elevM.data(), scratch.phiPrimeStage.data(), scratch);
    computeGradientsAndFluxStageHwy(grid, world.s0, scratch.rk1, scratch.rk2, scratch.phiPrimeStage.data(), nullptr, scratch, 1, dt, omegaRot);

    // SSP-RK3 Stage 2: rk2 -> s0
    computeHydrostaticHwy(grid, scratch.rk2, world.elevM.data(), scratch.phiPrimeStage.data(), scratch);
    computeGradientsAndFluxStageHwy(grid, world.s0, scratch.rk2, world.s0, scratch.phiPrimeStage.data(), world.omega.data(), scratch, 2, dt, omegaRot);

    if (world.enableHyperdiff && world.nu4 > 0.0) {
        applyHyperdiffusionHwy(grid, world.s0, scratch, dt, static_cast<float>(world.nu4));
    }

    world.stepCount++;
    world.simTimeSec += world.dtDyn;
}

GlobalDiagnosticsSummary computeGlobalSummary(
    const CubedSphereGridHwy& grid,
    const NwpWorldState& world
) {
    const int numCells = grid.numCells;
    const SunDirection sun = computeSunDirection(world.simTimeSec, world.params);

    double totalMass = 0.0, totalArea = 0.0;
    double minMslp = std::numeric_limits<double>::infinity();
    double maxMslp = -std::numeric_limits<double>::infinity();
    double maxWindMs = 0.0;
    double tropMinMslp = std::numeric_limits<double>::infinity();
    double tropMaxMslp = -std::numeric_limits<double>::infinity();
    double tropMaxWindMs = 0.0;
    double hiMinMslp = std::numeric_limits<double>::infinity();
    double hiMaxMslp = -std::numeric_limits<double>::infinity();
    double hiMaxWindMs = 0.0;
    double sumT2mArea = 0.0, maxCape = 0.0;
    bool hasNonFinite = false;

    double itczNum = 0.0, itczDen = 0.0;
    double tradeU = 0.0, tradeArea = 0.0;
    double midU = 0.0, midArea = 0.0;

    for (int c = 0; c < numCells; ++c) {
        const double area = static_cast<double>(grid.area[c]);
        const double ps = static_cast<double>(world.s0.ps[c]);
        const double u10x = static_cast<double>(world.u10x[c]);
        const double u10y = static_cast<double>(world.u10y[c]);
        const double u10z = static_cast<double>(world.u10z[c]);
        const double mslp = static_cast<double>(world.mslp[c]);
        const double cape = static_cast<double>(world.cape[c]);
        const double precip = static_cast<double>(world.precipMmDay[c]);
        const double t2m = static_cast<double>(world.t2m[c]);

        if (!std::isfinite(ps) || !std::isfinite(u10x) || !std::isfinite(mslp)) {
            hasNonFinite = true;
            continue;
        }

        totalMass += (ps * area) / NWP_GRAVITY_D;
        totalArea += area;
        if (mslp < minMslp) minMslp = mslp;
        if (mslp > maxMslp) maxMslp = mslp;

        const double wMag = std::sqrt(u10x * u10x + u10y * u10y + u10z * u10z);
        if (wMag > maxWindMs) maxWindMs = wMag;
        if (cape > maxCape) maxCape = cape;
        sumT2mArea += t2m * area;

        const double uEast = u10x * grid.eastX[c] + u10y * grid.eastY[c] + u10z * grid.eastZ[c];
        const double latDeg = (static_cast<double>(grid.latRad[c]) * 180.0) / PI_D;
        const double absLat = std::abs(latDeg);

        if (absLat <= 30.0) {
            if (mslp < tropMinMslp) tropMinMslp = mslp;
            if (mslp > tropMaxMslp) tropMaxMslp = mslp;
            if (wMag > tropMaxWindMs) tropMaxWindMs = wMag;
        } else {
            if (mslp < hiMinMslp) hiMinMslp = mslp;
            if (mslp > hiMaxMslp) hiMaxMslp = mslp;
            if (wMag > hiMaxWindMs) hiMaxWindMs = wMag;
        }

        if (absLat <= 28.0) {
            const double wP = precip * precip * area;
            itczNum += latDeg * wP;
            itczDen += wP;
        }
        if (absLat >= 6.0 && absLat <= 26.0) {
            tradeU += uEast * area;
            tradeArea += area;
        } else if (absLat >= 36.0 && absLat <= 58.0) {
            midU += uEast * area;
            midArea += area;
        }
    }

    GlobalDiagnosticsSummary s;
    s.simTimeSec = world.simTimeSec;
    s.dayOfYear = sun.dayOfYear;
    s.hourOfDay = sun.hourOfDay;
    s.declDeg = (sun.declRad * 180.0) / PI_D;
    s.totalMassKg = totalMass;
    s.minMslpHpa = minMslp / 100.0;
    s.maxMslpHpa = maxMslp / 100.0;
    s.maxWind10Kt = maxWindMs * 1.943844;
    s.tropicsMinMslpHpa = (std::isfinite(tropMinMslp) ? tropMinMslp : minMslp) / 100.0;
    s.tropicsMaxMslpHpa = (std::isfinite(tropMaxMslp) ? tropMaxMslp : maxMslp) / 100.0;
    s.tropicsMaxWind10Kt = tropMaxWindMs * 1.943844;
    s.highLatMinMslpHpa = (std::isfinite(hiMinMslp) ? hiMinMslp : minMslp) / 100.0;
    s.highLatMaxMslpHpa = (std::isfinite(hiMaxMslp) ? hiMaxMslp : maxMslp) / 100.0;
    s.highLatMaxWind10Kt = hiMaxWindMs * 1.943844;
    s.meanTemp2mC = sumT2mArea / std::max(1.0, totalArea) - 273.15;
    s.maxCape = maxCape;
    s.itczLatDeg = itczDen > 1e-6 ? itczNum / itczDen : 0.0;
    s.meanTradeU10Ms = tradeArea > 0.0 ? tradeU / tradeArea : 0.0;
    s.meanMidLatU10Ms = midArea > 0.0 ? midU / midArea : 0.0;
    s.hasNonFinite = hasNonFinite;
    return s;
}

static void zeroWorldDynamicFields(NwpWorldState& world) {
    std::fill(world.s0.vx.begin(), world.s0.vx.end(), 0.0f);
    std::fill(world.s0.vy.begin(), world.s0.vy.end(), 0.0f);
    std::fill(world.s0.vz.begin(), world.s0.vz.end(), 0.0f);
    std::fill(world.s0.theta.begin(), world.s0.theta.end(), 288.0f);
    std::fill(world.s0.q.begin(), world.s0.q.end(), 0.0f);
    std::fill(world.phiPrime.begin(), world.phiPrime.end(), 0.0f);
    std::fill(world.omega.begin(), world.omega.end(), 0.0f);
    std::fill(world.cloud.begin(), world.cloud.end(), 0.0f);
    std::fill(world.precipRate.begin(), world.precipRate.end(), 0.0f);
    std::fill(world.oceanMixDepth.begin(), world.oceanMixDepth.end(), static_cast<float>(world.params.oceanMixedLayerM));
    std::fill(world.cape.begin(), world.cape.end(), 0.0f);
    std::fill(world.cin.begin(), world.cin.end(), 0.0f);
    std::fill(world.stormIdx.begin(), world.stormIdx.end(), 0.0f);
    std::fill(world.precipMmDay.begin(), world.precipMmDay.end(), 0.0f);
    std::fill(world.cloudFrac.begin(), world.cloudFrac.end(), 0.0f);
    std::fill(world.gustBoost.begin(), world.gustBoost.end(), 0.0f);
    std::fill(world.pTendPaHr.begin(), world.pTendPaHr.end(), 0.0f);
    world.simTimeSec = 0.0;
    world.stepCount = 0;
    world.prevPsTimeSec = 0.0;
}

void initIsothermalRest(const CubedSphereGridHwy& grid, NwpWorldState& world, NwpThreadScratch& scratch, double Tiso) {
    zeroWorldDynamicFields(world);
    const int numCells = grid.numCells;
    const size_t S = static_cast<size_t>(grid.cellStride);

    for (int c = 0; c < numCells; ++c) {
        const double elev = static_cast<double>(world.elevM[c]);
        const double ps = P_SEA_LEVEL_D * std::exp((-NWP_GRAVITY_D * elev) / (R_DRY_D * Tiso));
        world.s0.ps[c] = static_cast<float>(ps);
        world.Ts[c] = static_cast<float>(Tiso);
        world.ws[c] = 0.05f;
        world.prevPs[c] = static_cast<float>(ps);

        for (int k = 0; k < NUM_LEVELS; ++k) {
            const LevelPressureGeom lp = levelPressureGeometry(ps, k);
            const double theta = Tiso * std::pow(P_REF_D / lp.pMid, KAPPA_D);
            const size_t off = static_cast<size_t>(k) * S + static_cast<size_t>(c);
            world.s0.theta[off] = static_cast<float>(theta);
        }
    }
    computeHydrostaticHwy(grid, world.s0, world.elevM.data(), world.phiPrime.data(), scratch);
    updateDiagnosticsHwy(grid, world);
}

void initWilliamsonSolidBody(const CubedSphereGridHwy& grid, NwpWorldState& world, NwpThreadScratch& scratch, double u0) {
    zeroWorldDynamicFields(world);
    const int numCells = grid.numCells;
    const size_t S = static_cast<size_t>(grid.cellStride);
    const double omega = (2.0 * PI_D) / world.params.dayLengthSec;
    const double phiCoeff = world.params.radiusM * omega * u0 + 0.5 * u0 * u0;

    for (int c = 0; c < numCells; ++c) {
        const double sinLat = static_cast<double>(grid.sinLat[c]);
        const double cosLat = std::sqrt(std::max(0.0, 1.0 - sinLat * sinLat));
        const double ps = P_REF_D * std::exp((-phiCoeff * sinLat * sinLat) / (R_DRY_D * T_REF_D));
        world.s0.ps[c] = static_cast<float>(ps);
        world.Ts[c] = T_REF_F;
        world.ws[c] = 0.05f;
        world.prevPs[c] = static_cast<float>(ps);

        const double u = u0 * cosLat;
        const double ex = static_cast<double>(grid.eastX[c]);
        const double ey = static_cast<double>(grid.eastY[c]);
        const double ez = static_cast<double>(grid.eastZ[c]);
        for (int k = 0; k < NUM_LEVELS; ++k) {
            const LevelPressureGeom lp = levelPressureGeometry(ps, k);
            const size_t off = static_cast<size_t>(k) * S + static_cast<size_t>(c);
            world.s0.vx[off] = static_cast<float>(u * ex);
            world.s0.vy[off] = static_cast<float>(u * ey);
            world.s0.vz[off] = static_cast<float>(u * ez);
            world.s0.theta[off] = static_cast<float>(T_REF_D * std::pow(P_REF_D / lp.pMid, KAPPA_D));
        }
    }
    computeHydrostaticHwy(grid, world.s0, world.elevM.data(), world.phiPrime.data(), scratch);
    updateDiagnosticsHwy(grid, world);
}

void initBaroclinicWaveTest(const CubedSphereGridHwy& grid, NwpWorldState& world, NwpThreadScratch& scratch, double perturbAmp) {
    zeroWorldDynamicFields(world);
    const int numCells = grid.numCells;
    const size_t S = static_cast<size_t>(grid.cellStride);

    const double u0 = 35.0;
    const double T0 = 288.0;
    const double gamma = 0.005;
    const double dT = 4.8e5;
    const double eta0 = 0.252;
    const double etaT = 0.2;
    const double omega = (2.0 * PI_D) / world.params.dayLengthSec;
    const double a = world.params.radiusM;
    const double lonC = PI_D / 9.0;
    const double latC = (2.0 * PI_D) / 9.0;
    const double cosEtaVs = std::cos((1.0 - eta0) * (PI_D * 0.5));
    const double u0Sfc = u0 * std::pow(cosEtaVs, 1.5);

    for (int c = 0; c < numCells; ++c) {
        const double ex = static_cast<double>(grid.eastX[c]);
        const double ey = static_cast<double>(grid.eastY[c]);
        const double ez = static_cast<double>(grid.eastZ[c]);
        const double lat = static_cast<double>(grid.latRad[c]);
        const double lon = static_cast<double>(grid.lonRad[c]);
        const double sinLat = std::sin(lat);
        const double cosLat = std::cos(lat);
        const double sin2Lat = std::sin(2.0 * lat);

        const double fs1 = (-2.0 * std::pow(sinLat, 6.0) * (cosLat * cosLat + 1.0 / 3.0) + 10.0 / 63.0) * u0Sfc;
        const double fs2 = ((8.0 / 5.0) * std::pow(cosLat, 3.0) * (sinLat * sinLat + 2.0 / 3.0) - PI_D / 4.0) * a * omega;
        const double phiSfcBalanced = u0Sfc * (fs1 + fs2);
        const double ps = P_REF_D * std::exp(phiSfcBalanced / (R_DRY_D * T0));

        world.s0.ps[c] = static_cast<float>(ps);
        world.Ts[c] = static_cast<float>(T0);
        world.ws[c] = 0.05f;
        world.prevPs[c] = static_cast<float>(ps);

        const double cosDist = std::max(-1.0, std::min(1.0,
            std::sin(latC) * sinLat + std::cos(latC) * cosLat * std::cos(lon - lonC)));
        const double rDist = std::acos(cosDist);
        const double uPert = perturbAmp * std::exp(-std::pow(rDist / 0.1, 2.0));

        for (int k = 0; k < NUM_LEVELS; ++k) {
            const LevelPressureGeom lp = levelPressureGeometry(ps, k);
            const double eta = lp.pMid / P_REF_D;
            const double etaV = (eta - eta0) * (PI_D * 0.5);
            const double cosEtaV = std::cos(etaV);
            const double sinEtaV = std::sin(etaV);

            const double uZonal = u0 * std::pow(cosEtaV, 1.5) * sin2Lat * sin2Lat + uPert;
            double tMean = T0 * std::pow(eta, (R_DRY_D * gamma) / NWP_GRAVITY_D);
            if (eta < etaT) {
                tMean += dT * std::pow(etaT - eta, 5.0);
            }

            const double f1 = (-2.0 * std::pow(sinLat, 6.0) * (cosLat * cosLat + 1.0 / 3.0) + 10.0 / 63.0)
                * 2.0 * u0 * std::pow(cosEtaV, 1.5);
            const double f2 = ((8.0 / 5.0) * std::pow(cosLat, 3.0) * (sinLat * sinLat + 2.0 / 3.0) - PI_D / 4.0) * a * omega;
            const double T = tMean + 0.75 * ((eta * PI_D * u0) / R_DRY_D) * sinEtaV * std::sqrt(std::max(0.0, cosEtaV)) * (f1 + f2);

            const double theta = std::max(180.0, T) * std::pow(P_REF_D / lp.pMid, KAPPA_D);
            const size_t off = static_cast<size_t>(k) * S + static_cast<size_t>(c);
            world.s0.vx[off] = static_cast<float>(uZonal * ex);
            world.s0.vy[off] = static_cast<float>(uZonal * ey);
            world.s0.vz[off] = static_cast<float>(uZonal * ez);
            world.s0.theta[off] = static_cast<float>(theta);
        }
    }
    computeHydrostaticHwy(grid, world.s0, world.elevM.data(), world.phiPrime.data(), scratch);
    updateDiagnosticsHwy(grid, world);
}

void initRealisticClimate(const CubedSphereGridHwy& grid, NwpWorldState& world, NwpThreadScratch& scratch) {
    zeroWorldDynamicFields(world);
    const int numCells = grid.numCells;
    const size_t S = static_cast<size_t>(grid.cellStride);
    const SunDirection sun = computeSunDirection(0.0, world.params);
    const double thermalEqLat = sun.declRad * 0.45;

    for (int c = 0; c < numCells; ++c) {
        const double ex = static_cast<double>(grid.eastX[c]);
        const double ey = static_cast<double>(grid.eastY[c]);
        const double ez = static_cast<double>(grid.eastZ[c]);
        const double elev = static_cast<double>(world.elevM[c]);
        const double landFrac = static_cast<double>(world.landFrac[c]);
        const double lat = static_cast<double>(grid.latRad[c]);
        const double lon = static_cast<double>(grid.lonRad[c]);

        const double dLat = lat - thermalEqLat;
        const double cosL = std::cos(std::max(-PI_D * 0.5, std::min(PI_D * 0.5, dLat)));
        const double tSea = 254.0 + 48.5 * std::pow(std::max(0.0, cosL), 1.45);
        const double tSfc = std::max(232.0, tSea - 0.0062 * elev);

        const double absL = std::abs(lat);
        const double subTropHi = 950.0 * std::exp(-std::pow((absL - 0.54) / 0.22, 2.0));
        const double subPolLo = -1400.0 * std::exp(-std::pow((absL - 1.05) / 0.24, 2.0));
        const double eqTrough = -550.0 * std::exp(-std::pow((lat - thermalEqLat) / 0.20, 2.0));
        const double beltP = subTropHi + subPolLo + eqTrough;
        const double midEnv = std::exp(-std::pow((absL - 0.78) / 0.26, 2.0));
        const double waveSeed = midEnv * (
            320.0 * std::sin(4.0 * lon + 1.5 * lat) +
            240.0 * std::cos(6.0 * lon - 2.0 * lat) +
            180.0 * std::sin(5.0 * lon + 0.7)
        );
        const double mslp = P_SEA_LEVEL_D + beltP + waveSeed;
        const double tMeanCol = std::max(230.0, tSfc + 0.0031 * elev);
        const double ps = mslp * std::exp((-NWP_GRAVITY_D * elev) / (R_DRY_D * tMeanCol));

        world.s0.ps[c] = static_cast<float>(ps);
        world.Ts[c] = static_cast<float>(tSfc);
        const double subtropDry = 1.0 - 0.65 * std::exp(-std::pow((absL - 0.44) / 0.22, 2.0));
        world.ws[c] = static_cast<float>(landFrac > 0.5 ? 0.07 * subtropDry : 0.15);
        world.prevPs[c] = static_cast<float>(ps);

        const double sin2Lat = std::sin(2.0 * lat);
        const double tradeEnv = std::exp(-std::pow((absL - 0.28) / 0.20, 2.0));
        const double westEnv = std::exp(-std::pow((absL - 0.82) / 0.22, 2.0));

        for (int k = 0; k < NUM_LEVELS; ++k) {
            const LevelPressureGeom lp = levelPressureGeometry(ps, k);
            const double sigma = lp.pMid / ps;
            const double zApprox = std::max(0.0, -7800.0 * std::log(std::max(0.02, sigma)));
            const double tTropopause = 202.0 + 16.0 * std::sin(lat) * std::sin(lat);
            const double T = std::max(tTropopause, tSfc - 0.0065 * zApprox);
            const double theta = T * std::pow(P_REF_D / lp.pMid, KAPPA_D);

            const double rh = sigma > 0.25 ? (0.76 * std::pow(sigma, 1.4)) * (0.65 + 0.35 * (1.0 - landFrac)) : 0.05;
            const double q = rh * saturationSpecificHumidity(T, lp.pMid);

            const double jetProfile = std::exp(-std::pow((sigma - 0.24) / 0.26, 2.0));
            const double uJet = 36.0 * jetProfile * sin2Lat * sin2Lat;
            const double uSfcBelts = (-7.0 * tradeEnv + 7.5 * westEnv) * std::pow(sigma, 1.2);
            const double uPert = 3.5 * midEnv * std::sin(4.0 * lon + 1.0) * (1.0 - 0.4 * sigma);
            const double uTot = uJet + uSfcBelts + uPert;

            const size_t off = static_cast<size_t>(k) * S + static_cast<size_t>(c);
            world.s0.vx[off] = static_cast<float>(uTot * ex);
            world.s0.vy[off] = static_cast<float>(uTot * ey);
            world.s0.vz[off] = static_cast<float>(uTot * ez);
            world.s0.theta[off] = static_cast<float>(theta);
            world.s0.q[off] = static_cast<float>(q);
        }
    }
    computeHydrostaticHwy(grid, world.s0, world.elevM.data(), world.phiPrime.data(), scratch);
    updateDiagnosticsHwy(grid, world);
}

} // namespace weather
} // namespace windsim

#endif // HWY_ONCE
