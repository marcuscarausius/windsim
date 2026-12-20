// Portable Google Highway 3D Unsteady Vortex-Ring Lattice (UVLM) + Free Vortex Wake Solver
// Zero architecture-specific intrinsics; compiles identically to AVX-512, AVX2, NEON, and WASM SIMD128.

#undef HWY_TARGET_INCLUDE
#define HWY_TARGET_INCLUDE "solvers/aero_vlm.cpp"
#include "hwy/foreach_target.h"
#include "hwy/highway.h"

#include "core/simd_math.hpp"
#include "core/thread_pool.hpp"
#include "solvers/aero_vlm.hpp"

#include <algorithm>
#include <cmath>
#include <cstring>

HWY_BEFORE_NAMESPACE();
namespace windsim {
namespace HWY_NAMESPACE {

namespace hn = hwy::HWY_NAMESPACE;

static constexpr float RC4_INTER_F =
    (INTER_SAIL_VATISTAS_CORE_M * INTER_SAIL_VATISTAS_CORE_M) *
    (INTER_SAIL_VATISTAS_CORE_M * INTER_SAIL_VATISTAS_CORE_M);

// Portable SIMD Biot-Savart segment contribution: accumulates induced velocity from segments (p1 -> p2)
// into (accX, accY, accZ) across all SIMD lanes.
template <class D, bool CheckVatistas>
HWY_INLINE void AddBiotSavartSegHwy(
    D d,
    hn::Vec<D> ox, hn::Vec<D> oy, hn::Vec<D> oz,
    hn::Vec<D> p1x, hn::Vec<D> p1y, hn::Vec<D> p1z,
    hn::Vec<D> p2x, hn::Vec<D> p2y, hn::Vec<D> p2z,
    hn::Vec<D> coreCoeff,
    hn::Mask<D> useVatistasMask,
    hn::Vec<D> vRc4,
    hn::Vec<D> gain,
    hn::Vec<D>& accX, hn::Vec<D>& accY, hn::Vec<D>& accZ
) {
    using V = hn::Vec<D>;
    const V r0x = hn::Sub(p2x, p1x), r0y = hn::Sub(p2y, p1y), r0z = hn::Sub(p2z, p1z);
    const V l0Sq = hn::MulAdd(r0x, r0x, hn::MulAdd(r0y, r0y, hn::Mul(r0z, r0z)));

    const V r1x = hn::Sub(ox, p1x), r1y = hn::Sub(oy, p1y), r1z = hn::Sub(oz, p1z);
    const V r2x = hn::Sub(ox, p2x), r2y = hn::Sub(oy, p2y), r2z = hn::Sub(oz, p2z);

    const V l1Sq = hn::MulAdd(r1x, r1x, hn::MulAdd(r1y, r1y, hn::Mul(r1z, r1z)));
    const V l2Sq = hn::MulAdd(r2x, r2x, hn::MulAdd(r2y, r2y, hn::Mul(r2z, r2z)));
    const V vTinySq = hn::Set(d, 1e-14f);
    const V invL1 = RsqrtNRHwy(d, hn::Max(l1Sq, vTinySq));
    const V invL2 = RsqrtNRHwy(d, hn::Max(l2Sq, vTinySq));

    const auto valid = hn::And(
        hn::Ge(l0Sq, hn::Set(d, 1e-10f)),
        hn::And(hn::Ge(l1Sq, vTinySq), hn::Ge(l2Sq, vTinySq)));

    const V cx = hn::MulSub(r1y, r2z, hn::Mul(r1z, r2y));
    const V cy = hn::MulSub(r1z, r2x, hn::Mul(r1x, r2z));
    const V cz = hn::MulSub(r1x, r2y, hn::Mul(r1y, r2x));
    const V cSq = hn::MulAdd(cx, cx, hn::MulAdd(cy, cy, hn::Mul(cz, cz)));

    const V coreSq = hn::MulAdd(coreCoeff, l0Sq, hn::Set(d, 1e-5f));
    V denom = hn::Add(cSq, coreSq);
    if constexpr (CheckVatistas) {
        if (HWY_UNLIKELY(!hn::AllFalse(d, useVatistasMask))) {
            const V safeL0Sq = hn::Max(l0Sq, hn::Set(d, 1e-10f));
            const V dSq = hn::Div(cSq, safeL0Sq);
            const V vatDen = hn::MulAdd(hn::Sqrt(hn::MulAdd(dSq, dSq, vRc4)), l0Sq, coreSq);
            denom = hn::IfThenElse(useVatistasMask, vatDen, denom);
        }
    }

    const V dot1 = hn::MulAdd(r0x, r1x, hn::MulAdd(r0y, r1y, hn::Mul(r0z, r1z)));
    const V dot2 = hn::MulAdd(r0x, r2x, hn::MulAdd(r0y, r2y, hn::Mul(r0z, r2z)));
    const V dotTerm = hn::MulSub(dot1, invL1, hn::Mul(dot2, invL2));

    const V rawScale = hn::Div(hn::Mul(hn::Mul(gain, hn::Set(d, INV_4PI_F)), dotTerm), denom);
    const V scale = hn::IfThenElseZero(valid, rawScale);

    accX = hn::MulAdd(cx, scale, accX);
    accY = hn::MulAdd(cy, scale, accY);
    accZ = hn::MulAdd(cz, scale, accZ);
}

template <class D, bool CheckVatistas>
HWY_INLINE void AddBiotSavartRingHwy(
    D d,
    hn::Vec<D> ox, hn::Vec<D> oy, hn::Vec<D> oz,
    hn::Vec<D> x0, hn::Vec<D> y0, hn::Vec<D> z0,
    hn::Vec<D> x1, hn::Vec<D> y1, hn::Vec<D> z1,
    hn::Vec<D> x2, hn::Vec<D> y2, hn::Vec<D> z2,
    hn::Vec<D> x3, hn::Vec<D> y3, hn::Vec<D> z3,
    hn::Vec<D> coreCoeff,
    hn::Mask<D> useVatistasMask,
    hn::Vec<D> vRc4,
    hn::Vec<D> gain,
    hn::Vec<D>& accX, hn::Vec<D>& accY, hn::Vec<D>& accZ
) {
    AddBiotSavartSegHwy<D, CheckVatistas>(d, ox, oy, oz, x0, y0, z0, x1, y1, z1, coreCoeff, useVatistasMask, vRc4, gain, accX, accY, accZ);
    AddBiotSavartSegHwy<D, CheckVatistas>(d, ox, oy, oz, x1, y1, z1, x2, y2, z2, coreCoeff, useVatistasMask, vRc4, gain, accX, accY, accZ);
    AddBiotSavartSegHwy<D, CheckVatistas>(d, ox, oy, oz, x2, y2, z2, x3, y3, z3, coreCoeff, useVatistasMask, vRc4, gain, accX, accY, accZ);
    AddBiotSavartSegHwy<D, CheckVatistas>(d, ox, oy, oz, x3, y3, z3, x0, y0, z0, coreCoeff, useVatistasMask, vRc4, gain, accX, accY, accZ);
}

template <class D, bool UseMirror>
HWY_INLINE void EvalWakeAtPointHwy(
    D d,
    const VlmSimdInputs& in,
    float ox, float oy, float oz,
    float maxMag,
    float& outX, float& outY, float& outZ
) {
    if (in.Nw <= 0) {
        outX = outY = outZ = 0.0f;
        return;
    }
    const size_t L = hn::Lanes(d);
    const auto vox = hn::Set(d, ox), voy = hn::Set(d, oy), voz = hn::Set(d, oz);
    const auto falseMask = hn::FirstN(d, 0);
    const auto vZero = hn::Zero(d);
    auto accX = vZero, accY = vZero, accZ = vZero;

    for (size_t w = 0; w < static_cast<size_t>(in.NwPad); w += L) {
        const auto gam = hn::LoadU(d, &in.wGam[w]);
        const auto cc  = hn::LoadU(d, &in.wCoreCoeff[w]);
        const auto x0 = hn::LoadU(d, &in.w0x[w]), y0 = hn::LoadU(d, &in.w0y[w]), z0 = hn::LoadU(d, &in.w0z[w]);
        const auto x1 = hn::LoadU(d, &in.w1x[w]), y1 = hn::LoadU(d, &in.w1y[w]), z1 = hn::LoadU(d, &in.w1z[w]);
        const auto x2 = hn::LoadU(d, &in.w2x[w]), y2 = hn::LoadU(d, &in.w2y[w]), z2 = hn::LoadU(d, &in.w2z[w]);
        const auto x3 = hn::LoadU(d, &in.w3x[w]), y3 = hn::LoadU(d, &in.w3y[w]), z3 = hn::LoadU(d, &in.w3z[w]);

        AddBiotSavartRingHwy<D, false>(d, vox, voy, voz, x0, y0, z0, x1, y1, z1, x2, y2, z2, x3, y3, z3, cc, falseMask, vZero, gam, accX, accY, accZ);
        if constexpr (UseMirror) {
            AddBiotSavartRingHwy<D, false>(d, vox, voy, voz,
                x3, y3, hn::Neg(z3),
                x2, y2, hn::Neg(z2),
                x1, y1, hn::Neg(z1),
                x0, y0, hn::Neg(z0),
                cc, falseMask, vZero, gam, accX, accY, accZ);
        }
    }

    float ax = hn::ReduceSum(d, accX);
    float ay = hn::ReduceSum(d, accY);
    float az = hn::ReduceSum(d, accZ);
    float mag = std::sqrt(ax * ax + ay * ay + az * az);
    if (mag > maxMag && mag > 1e-6f) {
        float sc = maxMag / mag;
        ax *= sc; ay *= sc; az *= sc;
    }
    outX = ax; outY = ay; outZ = az;
}

template <bool UseMirror>
void AssembleVlmImpl(const VlmSimdInputs& in, float* A, float* rhs) {
    using D = hn::ScalableTag<float>;
    const D d;
    const hn::Rebind<int32_t, D> di;
    const int N = in.N;
    const int stride = in.Npad;
    const size_t L = hn::Lanes(d);
    const auto vBaseCore = hn::Set(d, VLM_BASE_CORE_COEFF);
    const auto vRc4 = hn::Set(d, RC4_INTER_F);
    const auto vOne = hn::Set(d, 1.0f);
    const auto vZero = hn::Zero(d);
    const auto falseMask = hn::FirstN(d, 0);

    ParallelRuntime::instance().parallelForRange(0, N, 16, [&](int rBeg, int rEnd) {
        for (int i = rBeg; i < rEnd; ++i) {
            const float ox = in.colX[i], oy = in.colY[i], oz = in.colZ[i];
            const float nix = in.normX[i], niy = in.normY[i], niz = in.normZ[i];
            const int32_t si = in.sIdx[i];

            float wx = 0.0f, wy = 0.0f, wz = 0.0f;
            EvalWakeAtPointHwy<D, UseMirror>(d, in, ox, oy, oz, in.effVLen[i] * 0.75f, wx, wy, wz);
            rhs[i] = -((in.effVx[i] + wx) * nix + (in.effVy[i] + wy) * niy + (in.effVz[i] + wz) * niz);

            const auto vox = hn::Set(d, ox), voy = hn::Set(d, oy), voz = hn::Set(d, oz);
            const auto vnx = hn::Set(d, nix), vny = hn::Set(d, niy), vnz = hn::Set(d, niz);
            const auto vsi = hn::Set(di, si);
            float* rowA = A + static_cast<size_t>(i) * stride;

            for (size_t j = 0; j < static_cast<size_t>(stride); j += L) {
                const auto x0 = hn::LoadU(d, &in.r0x[j]), y0 = hn::LoadU(d, &in.r0y[j]), z0 = hn::LoadU(d, &in.r0z[j]);
                const auto x1 = hn::LoadU(d, &in.r1x[j]), y1 = hn::LoadU(d, &in.r1y[j]), z1 = hn::LoadU(d, &in.r1z[j]);
                const auto x2 = hn::LoadU(d, &in.r2x[j]), y2 = hn::LoadU(d, &in.r2y[j]), z2 = hn::LoadU(d, &in.r2z[j]);
                const auto x3 = hn::LoadU(d, &in.r3x[j]), y3 = hn::LoadU(d, &in.r3y[j]), z3 = hn::LoadU(d, &in.r3z[j]);

                const auto sj = hn::LoadU(di, &in.sIdx[j]);
                const auto diffSail = hn::RebindMask(d, hn::Ne(sj, vsi));

                auto ax = vZero, ay = vZero, az = vZero;
                AddBiotSavartRingHwy<D, true>(d, vox, voy, voz, x0, y0, z0, x1, y1, z1, x2, y2, z2, x3, y3, z3, vBaseCore, diffSail, vRc4, vOne, ax, ay, az);
                if constexpr (UseMirror) {
                    AddBiotSavartRingHwy<D, false>(d, vox, voy, voz,
                        x3, y3, hn::Neg(z3),
                        x2, y2, hn::Neg(z2),
                        x1, y1, hn::Neg(z1),
                        x0, y0, hn::Neg(z0),
                        vBaseCore, falseMask, vZero, vOne, ax, ay, az);
                }
                const auto aij = hn::MulAdd(ax, vnx, hn::MulAdd(ay, vny, hn::Mul(az, vnz)));
                hn::StoreU(aij, d, rowA + j);
            }
            for (int j = N; j < stride; ++j) rowA[j] = 0.0f;

            // Coincident inter-sail panel diagonal regularization
            float maxProx = 0.0f;
            for (int k = 0; k < N; ++k) {
                if (in.sIdx[k] == si) continue;
                float dcx = ox - in.colX[k], dcy = oy - in.colY[k], dcz = oz - in.colZ[k];
                float dColloc = std::sqrt(dcx * dcx + dcy * dcy + dcz * dcz);
                if (dColloc < COINCIDENT_PANEL_DIST_M) {
                    float p = 1.0f - dColloc / COINCIDENT_PANEL_DIST_M;
                    if (p > maxProx) maxProx = p;
                }
            }
            if (maxProx > 0.0f) {
                rowA[i] *= (1.0f + 0.18f * maxProx * maxProx);
            }
        }
    });
}

template <bool UseMirror>
void ComputeInducedVelAtBoundImpl(const VlmSimdInputs& in, float* outVx, float* outVy, float* outVz) {
    using D = hn::ScalableTag<float>;
    const D d;
    const hn::Rebind<int32_t, D> di;
    const int N = in.N;
    const int stride = in.Npad;
    const size_t L = hn::Lanes(d);
    const auto vBaseCore = hn::Set(d, VLM_BASE_CORE_COEFF);
    const auto vRc4 = hn::Set(d, RC4_INTER_F);
    const auto vZero = hn::Zero(d);
    const auto falseMask = hn::FirstN(d, 0);
    const auto vIota = hn::Iota(di, 0);

    ParallelRuntime::instance().parallelForRange(0, N, 16, [&](int rBeg, int rEnd) {
        for (int i = rBeg; i < rEnd; ++i) {
            const float bx = in.bmX[i], by = in.bmY[i], bz = in.bmZ[i];
            const int32_t si = in.sIdx[i];
            const auto vbx = hn::Set(d, bx), vby = hn::Set(d, by), vbz = hn::Set(d, bz);
            const auto vsi = hn::Set(di, si);
            const auto vi = hn::Set(di, i);

            auto accX = vZero, accY = vZero, accZ = vZero;
            for (size_t j = 0; j < static_cast<size_t>(stride); j += L) {
                const auto gJ = hn::LoadU(d, &in.gammas[j]);
                const auto x0 = hn::LoadU(d, &in.r0x[j]), y0 = hn::LoadU(d, &in.r0y[j]), z0 = hn::LoadU(d, &in.r0z[j]);
                const auto x1 = hn::LoadU(d, &in.r1x[j]), y1 = hn::LoadU(d, &in.r1y[j]), z1 = hn::LoadU(d, &in.r1z[j]);
                const auto x2 = hn::LoadU(d, &in.r2x[j]), y2 = hn::LoadU(d, &in.r2y[j]), z2 = hn::LoadU(d, &in.r2z[j]);
                const auto x3 = hn::LoadU(d, &in.r3x[j]), y3 = hn::LoadU(d, &in.r3y[j]), z3 = hn::LoadU(d, &in.r3z[j]);

                const auto sj = hn::LoadU(di, &in.sIdx[j]);
                const auto diffSail = hn::RebindMask(d, hn::Ne(sj, vsi));
                const auto vj = hn::Add(vIota, hn::Set(di, static_cast<int32_t>(j)));
                const auto notSelf = hn::RebindMask(d, hn::Ne(vj, vi));
                const auto gSeg3 = hn::IfThenElseZero(notSelf, gJ);

                AddBiotSavartSegHwy<D, true>(d, vbx, vby, vbz, x0, y0, z0, x1, y1, z1, vBaseCore, diffSail, vRc4, gJ, accX, accY, accZ);
                AddBiotSavartSegHwy<D, true>(d, vbx, vby, vbz, x1, y1, z1, x2, y2, z2, vBaseCore, diffSail, vRc4, gJ, accX, accY, accZ);
                AddBiotSavartSegHwy<D, true>(d, vbx, vby, vbz, x2, y2, z2, x3, y3, z3, vBaseCore, diffSail, vRc4, gJ, accX, accY, accZ);
                AddBiotSavartSegHwy<D, true>(d, vbx, vby, vbz, x3, y3, z3, x0, y0, z0, vBaseCore, diffSail, vRc4, gSeg3, accX, accY, accZ);

                if constexpr (UseMirror) {
                    AddBiotSavartRingHwy<D, false>(d, vbx, vby, vbz,
                        x3, y3, hn::Neg(z3),
                        x2, y2, hn::Neg(z2),
                        x1, y1, hn::Neg(z1),
                        x0, y0, hn::Neg(z0),
                        vBaseCore, falseMask, vZero, gJ, accX, accY, accZ);
                }
            }

            float vix = hn::ReduceSum(d, accX);
            float viy = hn::ReduceSum(d, accY);
            float viz = hn::ReduceSum(d, accZ);

            float wx = 0.0f, wy = 0.0f, wz = 0.0f;
            EvalWakeAtPointHwy<D, UseMirror>(d, in, bx, by, bz, in.bndVAppMag[i] * 0.75f, wx, wy, wz);
            vix += wx; viy += wy; viz += wz;

            float vIndMag = std::sqrt(vix * vix + viy * viy + viz * viz);
            float maxInd = in.bndVAppMag[i] * 0.9f;
            if (vIndMag > maxInd && vIndMag > 1e-6f) {
                float sc = maxInd / vIndMag;
                vix *= sc; viy *= sc; viz *= sc;
            }
            outVx[i] = vix; outVy[i] = viy; outVz[i] = viz;
        }
    });
}

void AssembleVlmDispatch(const VlmSimdInputs& in, float* A, float* rhs) {
    if (in.useMirror) AssembleVlmImpl<true>(in, A, rhs);
    else AssembleVlmImpl<false>(in, A, rhs);
}

void MatvecVlmDispatch(const float* A, const float* x, float* y, int N, int stride) {
    const hn::ScalableTag<float> d;
    ParallelRuntime::instance().parallelForRange(0, N, 64, [&](int rBeg, int rEnd) {
        MatvecHwyBlocked4Range(d, A, x, y, rBeg, rEnd, stride);
    });
}

void ComputeInducedVelDispatch(const VlmSimdInputs& in, float* outVx, float* outVy, float* outVz) {
    if (in.useMirror) ComputeInducedVelAtBoundImpl<true>(in, outVx, outVy, outVz);
    else ComputeInducedVelAtBoundImpl<false>(in, outVx, outVy, outVz);
}

} // namespace HWY_NAMESPACE
} // namespace windsim
HWY_AFTER_NAMESPACE();

#if HWY_ONCE

namespace windsim {

HWY_EXPORT(AssembleVlmDispatch);
HWY_EXPORT(MatvecVlmDispatch);
HWY_EXPORT(ComputeInducedVelDispatch);

static double computeAttachedFraction(double sinAbsAlpha, double cosAlpha) {
    const double alpha = std::atan2(sinAbsAlpha, std::max(0.0, cosAlpha));
    constexpr double aStart = (15.0 * PI_D) / 180.0;
    constexpr double aEnd = (36.0 * PI_D) / 180.0;
    if (alpha <= aStart) return 1.0;
    if (alpha >= aEnd) return 0.0;
    const double t = (alpha - aStart) / (aEnd - aStart);
    return 0.5 * (1.0 + std::cos(PI_D * t));
}

void SailFreeWakeManager::reset() {
    initialized_ = false;
    numTe_ = 0;
    numRows_ = 0;
    footPts_.clear();
    headPts_.clear();
    rowGammas_.clear();
    shedAccum_ = 0.0;
}

void SailFreeWakeManager::prepareStep(
    std::vector<VlmPanelGeomData>& geoms,
    const std::vector<float>& prevGamma,
    const WindConfigData& wind,
    const Vec3d& wakeDir,
    double wakeLen,
    int rowsRequested,
    double dt,
    bool reverseSquare,
    std::vector<WakeVortexRingData>& outWakeRings,
    std::vector<SailWakeRibbonData>& outRibbons
) {
    outWakeRings.clear();
    outRibbons.clear();
    teIndices_.clear();
    for (int i = 0; i < static_cast<int>(geoms.size()); ++i) {
        if (geoms[i].isTrailingEdge) teIndices_.push_back(i);
    }
    const int nTe = static_cast<int>(teIndices_.size());
    const int nRows = std::max(2, std::min(6, rowsRequested));
    if (nTe == 0 || dt <= 1e-6) return;

    const int strideSt = nRows + 1;

    if (!initialized_ || numTe_ != nTe || numRows_ != nRows || reverseSquareSign_ != reverseSquare) {
        numTe_ = nTe;
        numRows_ = nRows;
        reverseSquareSign_ = reverseSquare;
        footPts_.assign(static_cast<size_t>(nTe) * strideSt, {0, 0, 0});
        headPts_.assign(static_cast<size_t>(nTe) * strideSt, {0, 0, 0});
        rowGammas_.assign(static_cast<size_t>(nTe) * nRows, 0.0);
        shedAccum_ = 0.0;

        for (int t = 0; t < nTe; ++t) {
            const VlmPanelGeomData& g = geoms[teIndices_[t]];
            const double stepLen = std::max(0.8, std::min(3.0, g.chordLen * 1.1));
            for (int r = 0; r <= nRows; ++r) {
                const double dist = (r == 0) ? (stepLen * 0.45) : (stepLen * (0.45 + r));
                footPts_[t * strideSt + r] = v3Add(g.teFoot, v3Scale(wakeDir, dist));
                headPts_[t * strideSt + r] = v3Add(g.teHead, v3Scale(wakeDir, dist));
            }
        }
        initialized_ = true;
    }

    const double dtClamped = std::min(0.05, dt);
    double chordSum = 0.0;
    for (int idx : teIndices_) chordSum += geoms[idx].chordLen;
    const double meanChord = chordSum / std::max(1, nTe);
    const double windSpeed10 = std::max(0.5, static_cast<double>(wind.trueWindSpeed10));
    const double shedPeriod = std::max(0.06, std::min(0.35, (meanChord * 1.05) / windSpeed10));
    shedAccum_ += dtClamped;
    const bool doShift = (shedAccum_ >= shedPeriod);
    if (doShift) shedAccum_ = 0.0;

    for (int t = 0; t < nTe; ++t) {
        const int pIdx = teIndices_[t];
        VlmPanelGeomData& g = geoms[pIdx];
        Vec3d* fRow = &footPts_[t * strideSt];
        Vec3d* hRow = &headPts_[t * strideSt];
        double* gRow = &rowGammas_[t * nRows];
        const double teGamma = (pIdx < static_cast<int>(prevGamma.size()) && std::isfinite(prevGamma[pIdx]))
            ? static_cast<double>(prevGamma[pIdx]) : 0.0;

        const double ds0 = std::max(0.35, std::min(1.4, g.chordLen * 0.45));
        const Vec3d f0New = v3Add(g.teFoot, v3Scale(wakeDir, ds0));
        const Vec3d h0New = v3Add(g.teHead, v3Scale(wakeDir, ds0));

        if (doShift) {
            for (int r = nRows; r >= 2; --r) {
                fRow[r] = fRow[r - 1];
                hRow[r] = hRow[r - 1];
            }
            for (int r = nRows - 1; r >= 1; --r) {
                gRow[r] = gRow[r - 1] * 0.93;
            }
            fRow[1] = fRow[0];
            hRow[1] = hRow[0];
            gRow[0] = teGamma;
        } else {
            gRow[0] = gRow[0] * 0.7 + teGamma * 0.3;
        }

        fRow[0] = f0New;
        hRow[0] = h0New;

        for (int r = 1; r <= nRows; ++r) {
            const Vec3d wf = evalTrueWindWorld(std::max(0.6, fRow[r].z), wind);
            const Vec3d wh = evalTrueWindWorld(std::max(0.6, hRow[r].z), wind);
            fRow[r] = {
                fRow[r].x + wf.x * dtClamped,
                fRow[r].y + wf.y * dtClamped,
                std::max(0.35, fRow[r].z + wf.z * dtClamped)
            };
            hRow[r] = {
                hRow[r].x + wh.x * dtClamped,
                hRow[r].y + wh.y * dtClamped,
                std::max(0.35, hRow[r].z + wh.z * dtClamped)
            };

            const double maxDist = std::max(4.0, g.chordLen * (r + 2.5) * 2.5);
            const double dfLen = v3Len(v3Sub(fRow[r], g.teFoot));
            if (dfLen > maxDist || !std::isfinite(dfLen)) {
                fRow[r] = v3Add(g.teFoot, v3Scale(wakeDir, g.chordLen * (0.45 + r * 1.05)));
            }
            const double dhLen = v3Len(v3Sub(hRow[r], g.teHead));
            if (dhLen > maxDist || !std::isfinite(dhLen)) {
                hRow[r] = v3Add(g.teHead, v3Scale(wakeDir, g.chordLen * (0.45 + r * 1.05)));
            }
        }

        g.r1 = fRow[0];
        g.r2 = hRow[0];
    }

    for (int t = 0; t < nTe; ++t) {
        const int pIdx = teIndices_[t];
        const VlmPanelGeomData& g = geoms[pIdx];
        const Vec3d* fRow = &footPts_[t * strideSt];
        const Vec3d* hRow = &headPts_[t * strideSt];
        const double* gRow = &rowGammas_[t * nRows];

        for (int r = 0; r < nRows; ++r) {
            if (static_cast<int>(outWakeRings.size()) >= MAX_WAKE_RINGS) break;
            const double gam = gRow[r];
            if (std::fabs(gam) < 1e-4) continue;

            const bool isLast = (r == nRows - 1);
            const float core = static_cast<float>(0.14 * g.chordLen + 0.08 * (r + 1));
            const Vec3d r0 = fRow[r];
            const Vec3d r3 = hRow[r];
            const Vec3d r1 = isLast ? v3Add(fRow[r], v3Scale(wakeDir, wakeLen)) : fRow[r + 1];
            const Vec3d r2 = isLast ? v3Add(hRow[r], v3Scale(wakeDir, wakeLen)) : hRow[r + 1];
            outWakeRings.push_back({toVec3(r0), toVec3(r1), toVec3(r2), toVec3(r3), static_cast<float>(gam), core, g.sailIndex});
        }

        SailWakeRibbonData rib;
        rib.points.reserve(static_cast<size_t>(nRows + 2));
        rib.points.push_back(toVec3(v3Lerp(g.teFoot, g.teHead, 0.5)));
        for (int r = 0; r <= nRows; ++r) {
            rib.points.push_back(toVec3(v3Lerp(fRow[r], hRow[r], 0.5)));
        }
        rib.gamma = static_cast<float>(gRow[0]);
        outRibbons.push_back(std::move(rib));
    }
}

void AeroVlmHwy::reset() {
    std::fill(prevGamma_.begin(), prevGamma_.end(), 0.0f);
    freeWake_.reset();
}

void AeroVlmHwy::ensureCapacity(int Npad, int vertCount) {
    if (static_cast<int>(wVerts_.size()) < vertCount) {
        wVerts_.resize(static_cast<size_t>(vertCount));
        wVels_.resize(static_cast<size_t>(vertCount));
    }
    const int wCap = pad16(MAX_WAKE_RINGS);
    if (static_cast<int>(w0x_.size()) < wCap) {
        w0x_.assign(wCap, 0.0f); w0y_.assign(wCap, 0.0f); w0z_.assign(wCap, 0.0f);
        w1x_.assign(wCap, 0.0f); w1y_.assign(wCap, 0.0f); w1z_.assign(wCap, 0.0f);
        w2x_.assign(wCap, 0.0f); w2y_.assign(wCap, 0.0f); w2z_.assign(wCap, 0.0f);
        w3x_.assign(wCap, 0.0f); w3y_.assign(wCap, 0.0f); w3z_.assign(wCap, 0.0f);
        wGam_.assign(wCap, 0.0f);
        wCoreCoeff_.assign(wCap, VLM_BASE_CORE_COEFF);
    }
    if (Npad > capNpad_) {
        capNpad_ = std::max(Npad, 64);
        const size_t cap = static_cast<size_t>(capNpad_);
        matA_.assign(cap * cap, 0.0f);
        rhs_.assign(cap, 0.0f);
        gammaCur_.assign(cap, 0.0f);
        shadowFactor_.assign(cap, 1.0f);
        bicgWs_.ensure(capNpad_);

        r0x_.assign(cap, 0.0f); r0y_.assign(cap, 0.0f); r0z_.assign(cap, 0.0f);
        r1x_.assign(cap, 0.0f); r1y_.assign(cap, 0.0f); r1z_.assign(cap, 0.0f);
        r2x_.assign(cap, 0.0f); r2y_.assign(cap, 0.0f); r2z_.assign(cap, 0.0f);
        r3x_.assign(cap, 0.0f); r3y_.assign(cap, 0.0f); r3z_.assign(cap, 0.0f);
        sIdx_.assign(cap, -1);

        colX_.assign(cap, 0.0f); colY_.assign(cap, 0.0f); colZ_.assign(cap, 0.0f);
        normX_.assign(cap, 0.0f); normY_.assign(cap, 0.0f); normZ_.assign(cap, 0.0f);
        effVx_.assign(cap, 0.0f); effVy_.assign(cap, 0.0f); effVz_.assign(cap, 0.0f); effVLen_.assign(cap, 0.0f);
        bmX_.assign(cap, 0.0f); bmY_.assign(cap, 0.0f); bmZ_.assign(cap, 0.0f); bndVAppMag_.assign(cap, 0.0f);
        vIndX_.assign(cap, 0.0f); vIndY_.assign(cap, 0.0f); vIndZ_.assign(cap, 0.0f);
    }
}

const AeroVlmResult& AeroVlmHwy::solve(
    const SailMeshVlmData& sailMesh,
    const RigidBodyStateData& state,
    const MassPropertiesData& massProps,
    const WindConfigData& wind,
    const AeroVlmConfig& config,
    double dtWake
) {
    const int N = sailMesh.panelCount;
    result_.panelCp.assign(static_cast<size_t>(std::max(0, N)), 0.0f);
    result_.panelForces.assign(static_cast<size_t>(std::max(0, N)) * 4, 0.0f);
    result_.gammas.assign(static_cast<size_t>(std::max(0, N)), 0.0f);
    result_.wakeRibbons.clear();
    result_.forceWorld = {0.0, 0.0, 0.0};
    result_.torqueWorld = {0.0, 0.0, 0.0};
    result_.sailForceWorld = {0.0, 0.0, 0.0};
    result_.rigWindageForceWorld = {0.0, 0.0, 0.0};
    result_.panelCount = N;

    const Vec3d hullOrigin = getHullOriginWorld(state, massProps);
    const Vec3d fwdWorld = quatRotateVec3d(state.quat, {1.0, 0.0, 0.0});
    const Vec3d portWorld = quatRotateVec3d(state.quat, {0.0, 1.0, 0.0});
    const Vec3d tw10 = evalTrueWindWorld(10.0, wind);
    const Vec3d aw10 = v3Sub(tw10, state.velCG);
    const double awSpeed10 = v3Len(aw10);

    const double awFromFwd = -v3Dot(aw10, fwdWorld);
    const double awFromPort = -v3Dot(aw10, portWorld);
    const double awaRad = (awSpeed10 > 0.05) ? std::atan2(awFromPort, awFromFwd) : 0.0;

    result_.apparentWindSpeed = awSpeed10;
    result_.apparentWindAngleRad = awaRad;
    result_.attachedFraction = 1.0;

    if (N <= 0 || awSpeed10 < 0.05 || !sailMesh.positions || !sailMesh.panels) {
        return result_;
    }

    if (static_cast<int>(prevGamma_.size()) != N) {
        prevGamma_.assign(static_cast<size_t>(N), 0.0f);
        freeWake_.reset();
    }

    const int Npad = pad16(N);
    ensureCapacity(Npad, sailMesh.vertCount);

    const Vec3d wakeDir = v3Normalize(vec3d(aw10.x, aw10.y, 0.0));
    const double wakeLen = config.wakeLength;

    // 1. Transform sail vertices (+ optional cloth velocities) to world space & build VLM panel geometries
    const bool hasClothVel = (sailMesh.velocities != nullptr);
    for (int i = 0; i < sailMesh.vertCount; ++i) {
        const size_t o = static_cast<size_t>(i) * 3;
        Vec3d lp = {sailMesh.positions[o], sailMesh.positions[o + 1], sailMesh.positions[o + 2]};
        wVerts_[i] = v3Add(hullOrigin, quatRotateVec3d(state.quat, lp));
        if (hasClothVel) {
            Vec3d lv = {sailMesh.velocities[o], sailMesh.velocities[o + 1], sailMesh.velocities[o + 2]};
            wVels_[i] = quatRotateVec3d(state.quat, lv);
        }
    }

    const bool reverseSquare = (awaRad < -0.05);
    auto vAppAt = [&](const Vec3d& pt, const Vec3d& clothVelWorld) -> Vec3d {
        const Vec3d tw = evalTrueWindWorld(pt.z, wind);
        const Vec3d r = v3Sub(pt, state.posCG);
        const Vec3d vBody = v3Add(state.velCG, v3Cross(state.omega, r));
        const double vRelX = tw.x - vBody.x;
        const double vRelY = tw.y - vBody.y;
        const double vRelZ = tw.z - vBody.z;
        const double vRelMag = std::sqrt(vRelX * vRelX + vRelY * vRelY + vRelZ * vRelZ);
        double cvx = clothVelWorld.x * 0.25;
        double cvy = clothVelWorld.y * 0.25;
        double cvz = clothVelWorld.z * 0.25;
        const double cvMag = std::sqrt(cvx * cvx + cvy * cvy + cvz * cvz);
        const double cvCap = std::max(0.5, vRelMag * 0.30);
        if (cvMag > cvCap && cvMag > 1e-6) {
            const double s = cvCap / cvMag;
            cvx *= s; cvy *= s; cvz *= s;
        }
        return {vRelX - cvx, vRelY - cvy, vRelZ - cvz};
    };

    geoms_.resize(static_cast<size_t>(N));
    const Vec3d zeroV = {0.0, 0.0, 0.0};

    for (int i = 0; i < N; ++i) {
        const VlmPanelTopology& p = sailMesh.panels[i];
        const bool flip = (p.isSquare != 0) && reverseSquare;

        const Vec3d& p00 = wVerts_[flip ? p.v10 : p.v00];
        const Vec3d& p10 = wVerts_[flip ? p.v00 : p.v10];
        const Vec3d& p11 = wVerts_[flip ? p.v01 : p.v11];
        const Vec3d& p01 = wVerts_[flip ? p.v11 : p.v01];

        const Vec3d cVecCoarse = {
            0.5 * (p10.x - p00.x + p11.x - p01.x),
            0.5 * (p10.y - p00.y + p11.y - p01.y),
            0.5 * (p10.z - p00.z + p11.z - p01.z)
        };
        const Vec3d sVecCoarse = {
            0.5 * (p01.x - p00.x + p11.x - p10.x),
            0.5 * (p01.y - p00.y + p11.y - p10.y),
            0.5 * (p01.z - p00.z + p11.z - p10.z)
        };
        const Vec3d crossCoarse = v3Cross(cVecCoarse, sVecCoarse);
        const double area = std::max(1e-6, v3Len(crossCoarse));
        const double chordLen = std::max(0.1, v3Len(cVecCoarse));
        Vec3d normal = v3Scale(crossCoarse, 1.0 / area);
        Vec3d chordDir = v3Normalize(cVecCoarse);

        const Vec3d r0 = v3Lerp(p00, p10, 0.25);
        const Vec3d r3 = v3Lerp(p01, p11, 0.25);
        const bool effIsTrailing = flip ? (p.iu == 0) : (p.isTrailingEdge != 0);
        const int effUpstream = flip ? (p.iu < p.nu - 1 ? i + 1 : -1) : p.upstreamPanel;

        Vec3d r1, r2;
        if (effIsTrailing) {
            r1 = v3Add(p10, v3Scale(wakeDir, wakeLen));
            r2 = v3Add(p11, v3Scale(wakeDir, wakeLen));
        } else {
            r1 = v3Add(p00, v3Scale(v3Sub(p10, p00), 1.25));
            r2 = v3Add(p01, v3Scale(v3Sub(p11, p01), 1.25));
        }

        Vec3d colloc;
        Vec3d vClothColloc = zeroV;
        Vec3d vClothBound = zeroV;

        if (p.vCenter >= 0) {
            const int idxLuff = flip ? p.vMidLeech : p.vMidLuff;
            const int idxLeech = flip ? p.vMidLuff : p.vMidLeech;
            const Vec3d& pCen = wVerts_[p.vCenter];
            const Vec3d& pLeechMid = wVerts_[idxLeech];
            const Vec3d& pFootMid = wVerts_[p.vMidFoot];
            const Vec3d& pHeadMid = wVerts_[p.vMidHead];

            const Vec3d aftFoot = v3Lerp(pFootMid, p10, 0.5);
            const Vec3d aftCen = v3Lerp(pCen, pLeechMid, 0.5);
            const Vec3d aftHead = v3Lerp(pHeadMid, p11, 0.5);
            colloc = {
                0.25 * aftFoot.x + 0.5 * aftCen.x + 0.25 * aftHead.x,
                0.25 * aftFoot.y + 0.5 * aftCen.y + 0.25 * aftHead.y,
                0.25 * aftFoot.z + 0.5 * aftCen.z + 0.25 * aftHead.z
            };

            const Vec3d cAft = {
                0.5 * (p10.x - pFootMid.x) + (pLeechMid.x - pCen.x) + 0.5 * (p11.x - pHeadMid.x),
                0.5 * (p10.y - pFootMid.y) + (pLeechMid.y - pCen.y) + 0.5 * (p11.y - pHeadMid.y),
                0.5 * (p10.z - pFootMid.z) + (pLeechMid.z - pCen.z) + 0.5 * (p11.z - pHeadMid.z)
            };
            const Vec3d cVec34 = {
                0.45 * cVecCoarse.x + 0.55 * cAft.x,
                0.45 * cVecCoarse.y + 0.55 * cAft.y,
                0.45 * cVecCoarse.z + 0.55 * cAft.z
            };
            const Vec3d cr34 = v3Cross(cVec34, sVecCoarse);
            const double cr34Len = v3Len(cr34);
            if (cr34Len > 1e-6) {
                normal = v3Scale(cr34, 1.0 / cr34Len);
                chordDir = v3Normalize(cVec34);
            }
            if (hasClothVel) {
                vClothColloc = v3Lerp(wVels_[p.vCenter], wVels_[idxLeech], 0.5);
                vClothBound = v3Lerp(wVels_[idxLuff], wVels_[p.vCenter], 0.5);
            }
        } else {
            const Vec3d q34Foot = v3Lerp(p00, p10, 0.75);
            const Vec3d q34Head = v3Lerp(p01, p11, 0.75);
            colloc = v3Lerp(q34Foot, q34Head, 0.5);
            if (hasClothVel) {
                const Vec3d& v00 = wVels_[flip ? p.v10 : p.v00];
                const Vec3d& v10 = wVels_[flip ? p.v00 : p.v10];
                const Vec3d& v11 = wVels_[flip ? p.v01 : p.v11];
                const Vec3d& v01 = wVels_[flip ? p.v11 : p.v01];
                vClothColloc = v3Lerp(v3Lerp(v00, v10, 0.75), v3Lerp(v01, v11, 0.75), 0.5);
                vClothBound = v3Lerp(v3Lerp(v00, v10, 0.25), v3Lerp(v01, v11, 0.25), 0.5);
            }
        }

        const Vec3d boundMid = v3Lerp(r0, r3, 0.5);
        const Vec3d boundVec = v3Sub(r0, r3);

        VlmPanelGeomData& g = geoms_[i];
        g.colloc = colloc;
        g.boundMid = boundMid;
        g.boundVec = boundVec;
        g.r0 = r0; g.r1 = r1; g.r2 = r2; g.r3 = r3;
        g.teFoot = p10; g.teHead = p11;
        g.normal = normal; g.chordDir = chordDir;
        g.area = area; g.chordLen = chordLen;
        g.vAppColloc = vAppAt(colloc, vClothColloc);
        g.vAppBound = vAppAt(boundMid, vClothBound);
        g.sailIndex = p.sailIndex;
        g.upstreamPanel = effUpstream;
        g.isTrailingEdge = effIsTrailing;
    }

    // 2. Unsteady Free Vortex Wake
    wakeRings_.clear();
    if (config.enableFreeWake && dtWake > 1e-6) {
        freeWake_.prepareStep(
            geoms_, prevGamma_, wind, wakeDir, wakeLen,
            config.freeWakeRows, dtWake, reverseSquare,
            wakeRings_, result_.wakeRibbons);
    }

    // 3. Multi-mast / multi-sail wind-shadow velocity factor
    std::fill(shadowFactor_.begin(), shadowFactor_.begin() + N, 1.0f);
    if (config.enableWindShadow && N > 1) {
        for (int i = 0; i < N; ++i) {
            const VlmPanelGeomData& gi = geoms_[i];
            const double vLen = v3Len(gi.vAppColloc);
            if (vLen < 0.1) continue;
            const double wx = gi.vAppColloc.x / vLen;
            const double wy = gi.vAppColloc.y / vLen;
            const double wz = gi.vAppColloc.z / vLen;
            double deficit = 0.0;
            for (int j = 0; j < N; ++j) {
                const VlmPanelGeomData& gj = geoms_[j];
                if (gj.sailIndex == gi.sailIndex) continue;
                const double dx = gi.colloc.x - gj.colloc.x;
                const double dy = gi.colloc.y - gj.colloc.y;
                const double dz = gi.colloc.z - gj.colloc.z;
                const double distDown = dx * wx + dy * wy + dz * wz;
                if (distDown <= 0.4 || distDown > 38.0) continue;
                const double px = dx - wx * distDown;
                const double py = dy - wy * distDown;
                const double pz = dz - wz * distDown;
                const double perpDistSq = px * px + py * py + pz * pz;
                const double radius = std::sqrt(gj.area) * 1.15 + 0.14 * distDown;
                const double r2 = radius * radius;
                if (perpDistSq < r2) {
                    const double alignment = std::fabs(gj.normal.x * wx + gj.normal.y * wy + gj.normal.z * wz);
                    const double spread = 1.0 - perpDistSq / r2;
                    const double decay = 1.0 / (1.0 + 0.08 * distDown);
                    deficit += 0.22 * alignment * spread * decay;
                }
            }
            shadowFactor_[i] = static_cast<float>(1.0 - std::min(0.52, deficit));
        }
    }

    // Pack SoA arrays (padded to multiple of 16 floats)
    for (int i = 0; i < N; ++i) {
        const VlmPanelGeomData& g = geoms_[i];
        if (config.freeSurfaceMirror) {
            const float airFrac = static_cast<float>(std::max(0.0, std::min(1.0, (g.colloc.z - 0.05) / 0.35)));
            shadowFactor_[i] *= airFrac;
        }
        const float sf = shadowFactor_[i];
        r0x_[i] = static_cast<float>(g.r0.x); r0y_[i] = static_cast<float>(g.r0.y); r0z_[i] = static_cast<float>(g.r0.z);
        r1x_[i] = static_cast<float>(g.r1.x); r1y_[i] = static_cast<float>(g.r1.y); r1z_[i] = static_cast<float>(g.r1.z);
        r2x_[i] = static_cast<float>(g.r2.x); r2y_[i] = static_cast<float>(g.r2.y); r2z_[i] = static_cast<float>(g.r2.z);
        r3x_[i] = static_cast<float>(g.r3.x); r3y_[i] = static_cast<float>(g.r3.y); r3z_[i] = static_cast<float>(g.r3.z);
        sIdx_[i] = g.sailIndex;

        colX_[i] = static_cast<float>(g.colloc.x); colY_[i] = static_cast<float>(g.colloc.y); colZ_[i] = static_cast<float>(g.colloc.z);
        normX_[i] = static_cast<float>(g.normal.x); normY_[i] = static_cast<float>(g.normal.y); normZ_[i] = static_cast<float>(g.normal.z);
        const float evx = static_cast<float>(g.vAppColloc.x) * sf;
        const float evy = static_cast<float>(g.vAppColloc.y) * sf;
        const float evz = static_cast<float>(g.vAppColloc.z) * sf;
        effVx_[i] = evx; effVy_[i] = evy; effVz_[i] = evz;
        effVLen_[i] = std::sqrt(evx * evx + evy * evy + evz * evz);

        bmX_[i] = static_cast<float>(g.boundMid.x); bmY_[i] = static_cast<float>(g.boundMid.y); bmZ_[i] = static_cast<float>(g.boundMid.z);
        const float bvx = static_cast<float>(g.vAppBound.x) * sf;
        const float bvy = static_cast<float>(g.vAppBound.y) * sf;
        const float bvz = static_cast<float>(g.vAppBound.z) * sf;
        bndVAppMag_[i] = std::sqrt(bvx * bvx + bvy * bvy + bvz * bvz);
    }
    for (int i = N; i < Npad; ++i) {
        r0x_[i] = 1e5f; r0y_[i] = 1e5f; r0z_[i] = 1e5f;
        r1x_[i] = 1e5f; r1y_[i] = 1e5f; r1z_[i] = 1e5f;
        r2x_[i] = 1e5f; r2y_[i] = 1e5f; r2z_[i] = 1e5f;
        r3x_[i] = 1e5f; r3y_[i] = 1e5f; r3z_[i] = 1e5f;
        sIdx_[i] = -1;
        gammaCur_[i] = 0.0f;
    }

    const int Nw = std::min(static_cast<int>(wakeRings_.size()), MAX_WAKE_RINGS);
    const int NwPad = pad16(Nw);
    for (int w = 0; w < Nw; ++w) {
        const WakeVortexRingData& wr = wakeRings_[w];
        w0x_[w] = wr.r0.x; w0y_[w] = wr.r0.y; w0z_[w] = wr.r0.z;
        w1x_[w] = wr.r1.x; w1y_[w] = wr.r1.y; w1z_[w] = wr.r1.z;
        w2x_[w] = wr.r2.x; w2y_[w] = wr.r2.y; w2z_[w] = wr.r2.z;
        w3x_[w] = wr.r3.x; w3y_[w] = wr.r3.y; w3z_[w] = wr.r3.z;
        wGam_[w] = wr.gamma;
        wCoreCoeff_[w] = VLM_BASE_CORE_COEFF + wr.core * wr.core;
    }
    for (int w = Nw; w < NwPad; ++w) {
        w0x_[w] = 1e5f; w0y_[w] = 1e5f; w0z_[w] = 1e5f;
        w1x_[w] = 1e5f; w1y_[w] = 1e5f; w1z_[w] = 1e5f;
        w2x_[w] = 1e5f; w2y_[w] = 1e5f; w2z_[w] = 1e5f;
        w3x_[w] = 1e5f; w3y_[w] = 1e5f; w3z_[w] = 1e5f;
        wGam_[w] = 0.0f;
        wCoreCoeff_[w] = VLM_BASE_CORE_COEFF;
    }

    VlmSimdInputs simdIn;
    simdIn.N = N;
    simdIn.Npad = Npad;
    simdIn.Nw = Nw;
    simdIn.NwPad = NwPad;
    simdIn.useMirror = config.freeSurfaceMirror;
    simdIn.r0x = r0x_.data(); simdIn.r0y = r0y_.data(); simdIn.r0z = r0z_.data();
    simdIn.r1x = r1x_.data(); simdIn.r1y = r1y_.data(); simdIn.r1z = r1z_.data();
    simdIn.r2x = r2x_.data(); simdIn.r2y = r2y_.data(); simdIn.r2z = r2z_.data();
    simdIn.r3x = r3x_.data(); simdIn.r3y = r3y_.data(); simdIn.r3z = r3z_.data();
    simdIn.sIdx = sIdx_.data();
    simdIn.w0x = w0x_.data(); simdIn.w0y = w0y_.data(); simdIn.w0z = w0z_.data();
    simdIn.w1x = w1x_.data(); simdIn.w1y = w1y_.data(); simdIn.w1z = w1z_.data();
    simdIn.w2x = w2x_.data(); simdIn.w2y = w2y_.data(); simdIn.w2z = w2z_.data();
    simdIn.w3x = w3x_.data(); simdIn.w3y = w3y_.data(); simdIn.w3z = w3z_.data();
    simdIn.wGam = wGam_.data();
    simdIn.wCoreCoeff = wCoreCoeff_.data();
    simdIn.colX = colX_.data(); simdIn.colY = colY_.data(); simdIn.colZ = colZ_.data();
    simdIn.normX = normX_.data(); simdIn.normY = normY_.data(); simdIn.normZ = normZ_.data();
    simdIn.effVx = effVx_.data(); simdIn.effVy = effVy_.data(); simdIn.effVz = effVz_.data(); simdIn.effVLen = effVLen_.data();
    simdIn.bmX = bmX_.data(); simdIn.bmY = bmY_.data(); simdIn.bmZ = bmZ_.data(); simdIn.bndVAppMag = bndVAppMag_.data();

    // 4. Assemble influence matrix & RHS using Highway SIMD
    HWY_DYNAMIC_DISPATCH(AssembleVlmDispatch)(simdIn, matA_.data(), rhs_.data());

    // 5. Solve A * gamma = rhs via Preconditioned BiCGSTAB
    std::memcpy(gammaCur_.data(), prevGamma_.data(), static_cast<size_t>(N) * sizeof(float));
    for (int i = N; i < Npad; ++i) gammaCur_[i] = 0.0f;

    solveBiCGSTAB(
        matA_.data(), rhs_.data(), gammaCur_.data(), N, Npad,
        config.solverIterations, 1e-5, bicgWs_,
        [&](const float* inV, float* outV) {
            HWY_DYNAMIC_DISPATCH(MatvecVlmDispatch)(matA_.data(), inV, outV, N, Npad);
        });

    bool gammaOk = true;
    for (int i = 0; i < N; ++i) {
        if (!std::isfinite(gammaCur_[i]) || std::fabs(gammaCur_[i]) > 1e5f) {
            gammaOk = false;
            gammaCur_[i] = 0.0f;
        }
    }
    if (gammaOk) {
        std::memcpy(prevGamma_.data(), gammaCur_.data(), static_cast<size_t>(N) * sizeof(float));
    } else {
        std::fill(prevGamma_.begin(), prevGamma_.end(), 0.0f);
    }
    std::memcpy(result_.gammas.data(), gammaCur_.data(), static_cast<size_t>(N) * sizeof(float));

    // 6. Compute bound-midpoint induced velocity via Highway SIMD, then Kutta-Joukowski + Kirchhoff stall blend
    simdIn.gammas = gammaCur_.data();
    HWY_DYNAMIC_DISPATCH(ComputeInducedVelDispatch)(simdIn, vIndX_.data(), vIndY_.data(), vIndZ_.data());

    const double qRef = 0.5 * AIR_DENSITY_D * awSpeed10 * awSpeed10;
    double sailFx = 0.0, sailFy = 0.0, sailFz = 0.0;
    double sailTx = 0.0, sailTy = 0.0, sailTz = 0.0;
    double attAreaSum = 0.0, totalAreaSum = 0.0;
    const double cgx = state.posCG.x, cgy = state.posCG.y, cgz = state.posCG.z;

    for (int i = 0; i < N; ++i) {
        const VlmPanelGeomData& gi = geoms_[i];
        const double sf = shadowFactor_[i];
        const double vAx = gi.vAppBound.x * sf;
        const double vAy = gi.vAppBound.y * sf;
        const double vAz = gi.vAppBound.z * sf;
        const double vAppMag = std::sqrt(vAx * vAx + vAy * vAy + vAz * vAz);

        const double gammaUp = (gi.upstreamPanel >= 0) ? static_cast<double>(gammaCur_[gi.upstreamPanel]) : 0.0;
        const double maxDGamma = 6.0 * vAppMag * std::sqrt(std::max(1e-4, gi.area));
        const double dGamma = std::max(-maxDGamma, std::min(maxDGamma, static_cast<double>(gammaCur_[i]) - gammaUp));

        const double vlx = vAx + static_cast<double>(vIndX_[i]);
        const double vly = vAy + static_cast<double>(vIndY_[i]);
        const double vlz = vAz + static_cast<double>(vIndZ_[i]);
        const double kjGain = AIR_DENSITY_D * dGamma;
        const double fKjx = (vly * gi.boundVec.z - vlz * gi.boundVec.y) * kjGain;
        const double fKjy = (vlz * gi.boundVec.x - vlx * gi.boundVec.z) * kjGain;
        const double fKjz = (vlx * gi.boundVec.y - vly * gi.boundVec.x) * kjGain;

        const double nix = gi.normal.x, niy = gi.normal.y, niz = gi.normal.z;
        const double vnApp = vAx * nix + vAy * niy + vAz * niz;

        double fAtt = 1.0;
        double fSepX = 0.0, fSepY = 0.0, fSepZ = 0.0;
        if (config.enableStallSeparation && vAppMag > 0.05) {
            const double vc = vAx * gi.chordDir.x + vAy * gi.chordDir.y + vAz * gi.chordDir.z;
            fAtt = computeAttachedFraction(std::fabs(vnApp) / vAppMag, vc / vAppMag);
            const double sepMag = 0.5 * AIR_DENSITY_D * 1.38 * vAppMag * vnApp * gi.area;
            fSepX = nix * sepMag;
            fSepY = niy * sepMag;
            fSepZ = niz * sepMag;
        }

        const double vtx = vAx - nix * vnApp;
        const double vty = vAy - niy * vnApp;
        const double vtz = vAz - niz * vnApp;
        const double vtMag = std::sqrt(vtx * vtx + vty * vty + vtz * vtz);
        const double fricGain = 0.5 * AIR_DENSITY_D * 0.014 * vtMag * gi.area;

        const double fpx = fAtt * fKjx + (1.0 - fAtt) * fSepX + vtx * fricGain;
        const double fpy = fAtt * fKjy + (1.0 - fAtt) * fSepY + vty * fricGain;
        const double fpz = fAtt * fKjz + (1.0 - fAtt) * fSepZ + vtz * fricGain;

        const double fDotN = fpx * nix + fpy * niy + fpz * niz;
        result_.panelCp[i] = (qRef > 1e-4)
            ? static_cast<float>(std::max(-3.0, std::min(3.0, fDotN / (qRef * gi.area))))
            : 0.0f;
        result_.panelForces[static_cast<size_t>(i) * 4 + 0] = static_cast<float>(fpx);
        result_.panelForces[static_cast<size_t>(i) * 4 + 1] = static_cast<float>(fpy);
        result_.panelForces[static_cast<size_t>(i) * 4 + 2] = static_cast<float>(fpz);
        result_.panelForces[static_cast<size_t>(i) * 4 + 3] = static_cast<float>(vAppMag);

        const double rArmX = gi.boundMid.x - cgx;
        const double rArmY = gi.boundMid.y - cgy;
        const double rArmZ = gi.boundMid.z - cgz;
        sailFx += fpx; sailFy += fpy; sailFz += fpz;
        sailTx += rArmY * fpz - rArmZ * fpy;
        sailTy += rArmZ * fpx - rArmX * fpz;
        sailTz += rArmX * fpy - rArmY * fpx;

        attAreaSum += fAtt * gi.area;
        totalAreaSum += gi.area;
    }

    // 7. Parasitic mast, spar & standing rigging windage drag (Cd_rig = 1.15)
    Vec3d rigF = {0.0, 0.0, 0.0};
    Vec3d rigT = {0.0, 0.0, 0.0};
    if (config.enableRigWindage && sailMesh.rigWindageArea > 0.0f) {
        const Vec3d ceWorld = v3Add(hullOrigin, quatRotateVec3d(state.quat, {0.0, 0.0, static_cast<double>(sailMesh.rigWindageZ)}));
        const Vec3d twRig = evalTrueWindWorld(ceWorld.z, wind);
        const Vec3d rRig = v3Sub(ceWorld, state.posCG);
        const Vec3d vAppRig = v3Sub(twRig, v3Add(state.velCG, v3Cross(state.omega, rRig)));
        const double vRigMag = v3Len(vAppRig);
        rigF = v3Scale(vAppRig, 0.5 * AIR_DENSITY_D * 1.15 * vRigMag * static_cast<double>(sailMesh.rigWindageArea));
        rigT = v3Cross(rRig, rigF);
    }

    result_.sailForceWorld = {sailFx, sailFy, sailFz};
    result_.rigWindageForceWorld = rigF;
    result_.forceWorld = {sailFx + rigF.x, sailFy + rigF.y, sailFz + rigF.z};
    result_.torqueWorld = {sailTx + rigT.x, sailTy + rigT.y, sailTz + rigT.z};
    result_.attachedFraction = (totalAreaSum > 1e-5) ? (attAreaSum / totalAreaSum) : 1.0;

    return result_;
}

} // namespace windsim

#endif // HWY_ONCE
