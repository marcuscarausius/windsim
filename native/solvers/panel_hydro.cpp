// Portable Google Highway 6-Stage 3D Morino Source-Doublet Panel Method (BEM)
// Zero architecture-specific intrinsics; compiles identically to AVX-512, AVX2, NEON, and WASM SIMD128.

#undef HWY_TARGET_INCLUDE
#define HWY_TARGET_INCLUDE "solvers/panel_hydro.cpp"
#include "hwy/foreach_target.h"
#include "hwy/highway.h"

#include "core/simd_math.hpp"
#include "core/thread_pool.hpp"
#include "solvers/panel_hydro.hpp"

#include <algorithm>
#include <cmath>
#include <cstring>
#include <limits>

HWY_BEFORE_NAMESPACE();
namespace windsim {
namespace HWY_NAMESPACE {

namespace hn = hwy::HWY_NAMESPACE;

HWY_INLINE float TriSolidAngleScalar(
    float px, float py, float pz,
    float v0x, float v0y, float v0z,
    float v1x, float v1y, float v1z,
    float v2x, float v2y, float v2z
) {
    float ax = v0x - px, ay = v0y - py, az = v0z - pz;
    float bx = v1x - px, by = v1y - py, bz = v1z - pz;
    float cx = v2x - px, cy = v2y - py, cz = v2z - pz;
    float la = std::sqrt(ax * ax + ay * ay + az * az);
    float lb = std::sqrt(bx * bx + by * by + bz * bz);
    float lc = std::sqrt(cx * cx + cy * cy + cz * cz);
    if (la < 1e-8f || lb < 1e-8f || lc < 1e-8f) return 0.0f;
    float num = ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx);
    float den = la * lb * lc
        + (ax * bx + ay * by + az * bz) * lc
        + (bx * cx + by * cy + bz * cz) * la
        + (cx * ax + cy * ay + cz * az) * lb;
    return std::atan2(num, den) * TWO_INV_4PI_F;
}

HWY_INLINE float TriSourceScalar(
    float px, float py, float pz,
    float v0x, float v0y, float v0z,
    float v1x, float v1y, float v1z,
    float v2x, float v2y, float v2z,
    float area4, float sqrtA
) {
    float m0x = 0.5f * (v0x + v1x) - px, m0y = 0.5f * (v0y + v1y) - py, m0z = 0.5f * (v0z + v1z) - pz;
    float m1x = 0.5f * (v1x + v2x) - px, m1y = 0.5f * (v1y + v2y) - py, m1z = 0.5f * (v1z + v2z) - pz;
    float m2x = 0.5f * (v2x + v0x) - px, m2y = 0.5f * (v2y + v0y) - py, m2z = 0.5f * (v2z + v0z) - pz;
    float eps = 1e-4f * sqrtA + 1e-6f;
    float r0 = std::sqrt(m0x * m0x + m0y * m0y + m0z * m0z) + eps;
    float r1 = std::sqrt(m1x * m1x + m1y * m1y + m1z * m1z) + eps;
    float r2 = std::sqrt(m2x * m2x + m2y * m2y + m2z * m2z) + eps;
    return (area4 * (1.0f / 3.0f)) * (1.0f / r0 + 1.0f / r1 + 1.0f / r2);
}

template <class D>
HWY_INLINE hn::Vec<D> WakeTriHwy(
    D d,
    hn::Vec<D> px, hn::Vec<D> py, hn::Vec<D> pz,
    hn::Vec<D> x0, hn::Vec<D> y0, hn::Vec<D> z0,
    hn::Vec<D> x1, hn::Vec<D> y1, hn::Vec<D> z1,
    hn::Vec<D> x2, hn::Vec<D> y2, hn::Vec<D> z2,
    hn::Vec<D> vc2, hn::Vec<D> vc3h
) {
    using V = hn::Vec<D>;
    const V ax = hn::Sub(x0, px), ay = hn::Sub(y0, py), az = hn::Sub(z0, pz);
    const V bx = hn::Sub(x1, px), by = hn::Sub(y1, py), bz = hn::Sub(z1, pz);
    const V cx = hn::Sub(x2, px), cy = hn::Sub(y2, py), cz = hn::Sub(z2, pz);

    const V la = hn::Sqrt(hn::MulAdd(ax, ax, hn::MulAdd(ay, ay, hn::MulAdd(az, az, vc2))));
    const V lb = hn::Sqrt(hn::MulAdd(bx, bx, hn::MulAdd(by, by, hn::MulAdd(bz, bz, vc2))));
    const V lc = hn::Sqrt(hn::MulAdd(cx, cx, hn::MulAdd(cy, cy, hn::MulAdd(cz, cz, vc2))));

    const V num = hn::MulAdd(ax, hn::MulSub(by, cz, hn::Mul(bz, cy)),
                  hn::MulAdd(ay, hn::MulSub(bz, cx, hn::Mul(bx, cz)),
                  hn::Mul(az, hn::MulSub(bx, cy, hn::Mul(by, cx)))));
    const V ab = hn::MulAdd(ax, bx, hn::MulAdd(ay, by, hn::Mul(az, bz)));
    const V bc = hn::MulAdd(bx, cx, hn::MulAdd(by, cy, hn::Mul(bz, cz)));
    const V ca = hn::MulAdd(cx, ax, hn::MulAdd(cy, ay, hn::Mul(cz, az)));
    const V den = hn::MulAdd(hn::Mul(la, lb), lc,
                  hn::MulAdd(ab, lc, hn::MulAdd(bc, la, hn::MulAdd(ca, lb, vc3h))));

    return hn::Mul(FastAtan2Hwy(d, num, den), hn::Set(d, TWO_INV_4PI_F));
}

template <bool UseMirror>
void AssembleAndFoldKuttaImpl(const PanelBemAssemblyData& c, float* A, float* rhs) {
    const hn::ScalableTag<float> d;
    const int N = c.N;
    const int stride = c.Npad;
    const float twoWZ = 2.0f * c.waterZ;
    const size_t L = hn::Lanes(d);
    const auto vTwoInv4Pi = hn::Set(d, TWO_INV_4PI_F);
    const auto v48 = hn::Set(d, 4.8f);
    const auto vTiny = hn::Set(d, 1e-8f);

    ParallelRuntime::instance().parallelForRange(0, N, 32, [&](int rowBegin, int rowEnd) {
        for (int i = rowBegin; i < rowEnd; ++i) {
            const float px = c.cx[i], py = c.cy[i], pz = c.cz[i];
            const auto vpx = hn::Set(d, px), vpy = hn::Set(d, py), vpz = hn::Set(d, pz);
            const auto vpzMir = hn::Set(d, twoWZ - pz);
            float* rowA = A + static_cast<size_t>(i) * stride;
            auto biAcc = hn::Zero(d);

            int nearBody[512], nearMir[512];
            int nbBody = 0, nbMir = 0;

            for (size_t j = 0; j < static_cast<size_t>(stride); j += L) {
                const auto v0x = hn::LoadU(d, &c.v0x[j]), v0y = hn::LoadU(d, &c.v0y[j]), v0z = hn::LoadU(d, &c.v0z[j]);
                const auto v1x = hn::LoadU(d, &c.v1x[j]), v1y = hn::LoadU(d, &c.v1y[j]), v1z = hn::LoadU(d, &c.v1z[j]);
                const auto v2x = hn::LoadU(d, &c.v2x[j]), v2y = hn::LoadU(d, &c.v2y[j]), v2z = hn::LoadU(d, &c.v2z[j]);
                const auto cxj = hn::LoadU(d, &c.cx[j]),  cyj = hn::LoadU(d, &c.cy[j]),  czj = hn::LoadU(d, &c.cz[j]);
                const auto aj  = hn::LoadU(d, &c.area[j]), a4j = hn::LoadU(d, &c.area4[j]), sig = hn::LoadU(d, &c.sigma[j]);

                const auto ax = hn::Sub(v0x, vpx), ay = hn::Sub(v0y, vpy);
                const auto bx = hn::Sub(v1x, vpx), by = hn::Sub(v1y, vpy);
                const auto cx = hn::Sub(v2x, vpx), cy = hn::Sub(v2y, vpy);
                const auto axy2 = hn::MulAdd(ax, ax, hn::Mul(ay, ay));
                const auto bxy2 = hn::MulAdd(bx, bx, hn::Mul(by, by));
                const auto cxy2 = hn::MulAdd(cx, cx, hn::Mul(cy, cy));
                const auto abxy = hn::MulAdd(ax, bx, hn::Mul(ay, by));
                const auto bcxy = hn::MulAdd(bx, cx, hn::Mul(by, cy));
                const auto caxy = hn::MulAdd(cx, ax, hn::Mul(cy, ay));
                const auto bxyCross = hn::MulSub(bx, cy, hn::Mul(by, cx));

                // Body exact solid angle
                const auto az = hn::Sub(v0z, vpz), bz = hn::Sub(v1z, vpz), cz = hn::Sub(v2z, vpz);
                const auto la = hn::Sqrt(hn::MulAdd(az, az, axy2));
                const auto lb = hn::Sqrt(hn::MulAdd(bz, bz, bxy2));
                const auto lc = hn::Sqrt(hn::MulAdd(cz, cz, cxy2));
                const auto num = hn::MulAdd(ax, hn::MulSub(by, cz, hn::Mul(bz, cy)),
                                 hn::MulAdd(ay, hn::MulSub(bz, cx, hn::Mul(bx, cz)),
                                 hn::Mul(az, bxyCross)));
                const auto den = hn::MulAdd(hn::Mul(la, lb), lc,
                                 hn::MulAdd(hn::MulAdd(az, bz, abxy), lc,
                                 hn::MulAdd(hn::MulAdd(bz, cz, bcxy), la,
                                 hn::Mul(hn::MulAdd(cz, az, caxy), lb))));
                auto cij = hn::Mul(FastAtan2Hwy(d, num, den), vTwoInv4Pi);

                const auto dx = hn::Sub(vpx, cxj), dy = hn::Sub(vpy, cyj);
                const auto dxy2 = hn::MulAdd(dx, dx, hn::Mul(dy, dy));
                const auto dz = hn::Sub(vpz, czj);
                const auto d2 = hn::MulAdd(dz, dz, dxy2);
                const auto thr = hn::Mul(v48, aj);
                const auto invD = RsqrtNRHwy(d, hn::Max(d2, vTiny));
                const auto keepB = hn::Gt(d2, thr);

                if constexpr (UseMirror) {
                    const auto maz = hn::Sub(vpzMir, v0z), mbz = hn::Sub(vpzMir, v2z), mcz = hn::Sub(vpzMir, v1z);
                    const auto mla = hn::Sqrt(hn::MulAdd(maz, maz, axy2));
                    const auto mlb = hn::Sqrt(hn::MulAdd(mbz, mbz, cxy2));
                    const auto mlc = hn::Sqrt(hn::MulAdd(mcz, mcz, bxy2));
                    const auto mnum = hn::MulAdd(ax, hn::MulSub(cy, mcz, hn::Mul(mbz, by)),
                                      hn::NegMulAdd(maz, bxyCross,
                                      hn::Mul(ay, hn::MulSub(mbz, bx, hn::Mul(cx, mcz)))));
                    const auto mden = hn::MulAdd(hn::Mul(mla, mlb), mlc,
                                      hn::MulAdd(hn::MulAdd(maz, mbz, caxy), mlc,
                                      hn::MulAdd(hn::MulAdd(mbz, mcz, bcxy), mla,
                                      hn::Mul(hn::MulAdd(mcz, maz, abxy), mlb))));
                    cij = hn::Add(cij, hn::Mul(FastAtan2Hwy(d, mnum, mden), vTwoInv4Pi));

                    const auto dzM = hn::Sub(czj, vpzMir);
                    const auto d2M = hn::MulAdd(dzM, dzM, dxy2);
                    const auto invDM = RsqrtNRHwy(d, hn::Max(d2M, vTiny));
                    const auto keepM = hn::Gt(d2M, thr);
                    auto bij = hn::Mul(a4j, hn::Add(invD, invDM));
                    if (HWY_UNLIKELY(!hn::AllTrue(d, keepB) || !hn::AllTrue(d, keepM))) {
                        bij = hn::Mul(a4j, hn::Add(hn::IfThenElseZero(keepB, invD), hn::IfThenElseZero(keepM, invDM)));
                        if (!hn::AllTrue(d, keepB)) {
                            uint64_t bits = 0;
                            hn::StoreMaskBits(d, hn::Not(keepB), reinterpret_cast<uint8_t*>(&bits));
                            while (bits) {
                                size_t lane = hwy::Num0BitsBelowLS1Bit_Nonzero64(bits);
                                bits &= bits - 1;
                                if (j + lane < static_cast<size_t>(N) && nbBody < 512)
                                    nearBody[nbBody++] = static_cast<int>(j + lane);
                            }
                        }
                        if (!hn::AllTrue(d, keepM)) {
                            uint64_t bits = 0;
                            hn::StoreMaskBits(d, hn::Not(keepM), reinterpret_cast<uint8_t*>(&bits));
                            while (bits) {
                                size_t lane = hwy::Num0BitsBelowLS1Bit_Nonzero64(bits);
                                bits &= bits - 1;
                                if (j + lane < static_cast<size_t>(N) && nbMir < 512)
                                    nearMir[nbMir++] = static_cast<int>(j + lane);
                            }
                        }
                    }
                    biAcc = hn::NegMulAdd(bij, sig, biAcc);
                } else {
                    auto bij = hn::Mul(a4j, invD);
                    if (HWY_UNLIKELY(!hn::AllTrue(d, keepB))) {
                        bij = hn::Mul(a4j, hn::IfThenElseZero(keepB, invD));
                        uint64_t bits = 0;
                        hn::StoreMaskBits(d, hn::Not(keepB), reinterpret_cast<uint8_t*>(&bits));
                        while (bits) {
                            size_t lane = hwy::Num0BitsBelowLS1Bit_Nonzero64(bits);
                            bits &= bits - 1;
                            if (j + lane < static_cast<size_t>(N) && nbBody < 512)
                                nearBody[nbBody++] = static_cast<int>(j + lane);
                        }
                    }
                    biAcc = hn::NegMulAdd(bij, sig, biAcc);
                }
                hn::StoreU(cij, d, rowA + j);
            }

            float bi = hn::ReduceSum(d, biAcc);
            if constexpr (UseMirror) {
                float mv0z = twoWZ - c.v0z[i], mv1z = twoWZ - c.v2z[i], mv2z = twoWZ - c.v1z[i];
                rowA[i] = 0.5f + TriSolidAngleScalar(
                    px, py, pz,
                    c.v0x[i], c.v0y[i], mv0z,
                    c.v2x[i], c.v2y[i], mv1z,
                    c.v1x[i], c.v1y[i], mv2z);
            } else {
                rowA[i] = 0.5f;
            }
            for (int k = 0; k < nbBody; ++k) {
                int j = nearBody[k];
                float b = (j == i)
                    ? (c.sqrtArea[j] * INV_2SQRTPI_F)
                    : TriSourceScalar(
                          px, py, pz,
                          c.v0x[j], c.v0y[j], c.v0z[j],
                          c.v1x[j], c.v1y[j], c.v1z[j],
                          c.v2x[j], c.v2y[j], c.v2z[j],
                          c.area4[j], c.sqrtArea[j]);
                bi -= b * c.sigma[j];
            }
            if constexpr (UseMirror) {
                for (int k = 0; k < nbMir; ++k) {
                    int j = nearMir[k];
                    float mv0z = twoWZ - c.v0z[j], mv1z = twoWZ - c.v2z[j], mv2z = twoWZ - c.v1z[j];
                    bi -= TriSourceScalar(
                              px, py, pz,
                              c.v0x[j], c.v0y[j], mv0z,
                              c.v2x[j], c.v2y[j], mv1z,
                              c.v1x[j], c.v1y[j], mv2z,
                              c.area4[j], c.sqrtArea[j]) * c.sigma[j];
                }
            }
            for (int j = N; j < stride; ++j) rowA[j] = 0.0f;
            rhs[i] = bi;
        }
    });

    if (c.K <= 0) return;

    const int iL = static_cast<int>(L);
    ParallelRuntime::instance().parallelForRange(0, N, 64, [&](int rowBegin, int rowEnd) {
        alignas(64) float tmp[64];
        for (int i0 = rowBegin; i0 < rowEnd; i0 += iL) {
            const int lanes = std::min(iL, rowEnd - i0);
            const auto px = hn::LoadU(d, &c.cx[i0]);
            const auto py = hn::LoadU(d, &c.cy[i0]);
            const auto pz = hn::LoadU(d, &c.cz[i0]);

            for (int w = 0; w < c.K; ++w) {
                const KuttaWakeEdgeData& ke = c.kutta[w];
                const float edx = ke.pB.x - ke.pA.x;
                const float edy = ke.pB.y - ke.pA.y;
                const float edz = ke.pB.z - ke.pA.z;
                const float edgeLen = std::sqrt(edx * edx + edy * edy + edz * edz);
                const float core = 0.08f * edgeLen + 0.035f;
                const float c2 = core * core;
                const float c3h = c2 * core * 0.5f;
                const auto vc2 = hn::Set(d, c2), vc3h = hn::Set(d, c3h);

                const auto pAx = hn::Set(d, ke.pA.x), pAy = hn::Set(d, ke.pA.y), pAz = hn::Set(d, ke.pA.z);
                const auto pBx = hn::Set(d, ke.pB.x), pBy = hn::Set(d, ke.pB.y), pBz = hn::Set(d, ke.pB.z);
                const float afx = ke.pA.x + ke.wakeDir.x * c.wakeLen;
                const float afy = ke.pA.y + ke.wakeDir.y * c.wakeLen;
                const float afz = ke.pA.z + ke.wakeDir.z * c.wakeLen;
                const float bfx = ke.pB.x + ke.wakeDir.x * c.wakeLen;
                const float bfy = ke.pB.y + ke.wakeDir.y * c.wakeLen;
                const float bfz = ke.pB.z + ke.wakeDir.z * c.wakeLen;

                const auto pAFx = hn::Set(d, afx), pAFy = hn::Set(d, afy), pAFz = hn::Set(d, afz);
                const auto pBFx = hn::Set(d, bfx), pBFy = hn::Set(d, bfy), pBFz = hn::Set(d, bfz);

                auto ciw = hn::Add(
                    WakeTriHwy(d, px, py, pz, pAx, pAy, pAz, pBx, pBy, pBz, pBFx, pBFy, pBFz, vc2, vc3h),
                    WakeTriHwy(d, px, py, pz, pAx, pAy, pAz, pBFx, pBFy, pBFz, pAFx, pAFy, pAFz, vc2, vc3h));

                if constexpr (UseMirror) {
                    const auto mpAz = hn::Set(d, twoWZ - ke.pA.z), mpBz = hn::Set(d, twoWZ - ke.pB.z);
                    const auto mpAFz = hn::Set(d, twoWZ - afz), mpBFz = hn::Set(d, twoWZ - bfz);
                    ciw = hn::Add(ciw, hn::Add(
                        WakeTriHwy(d, px, py, pz, pBx, pBy, mpBz, pAx, pAy, mpAz, pAFx, pAFy, mpAFz, vc2, vc3h),
                        WakeTriHwy(d, px, py, pz, pBx, pBy, mpBz, pAFx, pAFy, mpAFz, pBFx, pBFy, mpBFz, vc2, vc3h)));
                }

                hn::StoreU(ciw, d, tmp);
                for (int k = 0; k < lanes; ++k) {
                    A[static_cast<size_t>(i0 + k) * stride + ke.panelL] += tmp[k];
                    A[static_cast<size_t>(i0 + k) * stride + ke.panelR] -= tmp[k];
                }
            }
        }
    });
}

void AssembleBemDispatch(const PanelBemAssemblyData& c, float* A, float* rhs) {
    if (c.useMirror) {
        AssembleAndFoldKuttaImpl<true>(c, A, rhs);
    } else {
        AssembleAndFoldKuttaImpl<false>(c, A, rhs);
    }
}

void MatvecBemDispatch(const float* A, const float* x, float* y, int N, int stride) {
    const hn::ScalableTag<float> d;
    ParallelRuntime::instance().parallelForRange(0, N, 64, [&](int rBeg, int rEnd) {
        MatvecHwyBlocked4Range(d, A, x, y, rBeg, rEnd, stride);
    });
}

const char* GetTargetNameImpl() {
    return hwy::TargetName(HWY_TARGET);
}

} // namespace HWY_NAMESPACE
} // namespace windsim
HWY_AFTER_NAMESPACE();

#if HWY_ONCE

namespace windsim {

HWY_EXPORT(AssembleBemDispatch);
HWY_EXPORT(MatvecBemDispatch);
HWY_EXPORT(GetTargetNameImpl);

const char* activeHighwayTargetName() {
    return HWY_DYNAMIC_DISPATCH(GetTargetNameImpl)();
}

void PanelHydroHwy::reset() {
    std::fill(prevPhi_.begin(), prevPhi_.end(), 0.0f);
}

void PanelHydroHwy::ensureCapacity(int Npad, int triCount, int vertCount) {
    if (static_cast<int>(triToActive_.size()) < triCount) {
        triToActive_.resize(static_cast<size_t>(triCount), -1);
    }
    if (static_cast<int>(wVerts_.size()) < vertCount * 3) {
        wVerts_.resize(static_cast<size_t>(vertCount) * 3, 0.0);
    }
    if (Npad > capNpad_) {
        capNpad_ = std::max(Npad, 256);
        const size_t cap = static_cast<size_t>(capNpad_);
        matA_.assign(cap * cap, 0.0f);
        rhs_.assign(cap, 0.0f);
        phiCur_.assign(cap, 0.0f);
        bicgWs_.ensure(capNpad_);

        v0x_.assign(cap, 0.0f); v0y_.assign(cap, 0.0f); v0z_.assign(cap, 0.0f);
        v1x_.assign(cap, 0.0f); v1y_.assign(cap, 0.0f); v1z_.assign(cap, 0.0f);
        v2x_.assign(cap, 0.0f); v2y_.assign(cap, 0.0f); v2z_.assign(cap, 0.0f);
        cx_.assign(cap, 0.0f);  cy_.assign(cap, 0.0f);  cz_.assign(cap, 0.0f);
        nx_.assign(cap, 0.0f);  ny_.assign(cap, 0.0f);  nz_.assign(cap, 0.0f);
        area_.assign(cap, 0.0f);
        area4_.assign(cap, 0.0f);
        sqrtArea_.assign(cap, 0.0f);
        sigma_.assign(cap, 0.0f);
        vrx_.assign(cap, 0.0f); vry_.assign(cap, 0.0f); vrz_.assign(cap, 0.0f);
        meshTri_.assign(cap, 0);
    }
}

const PanelHydroResult& PanelHydroHwy::solve(
    const HullMeshData& mesh,
    const RigidBodyStateData& state,
    const MassPropertiesData& massProps,
    const PanelHydroConfig& config,
    double vesselLength
) {
    const int triCount = mesh.triCount;
    result_.triCp.assign(static_cast<size_t>(triCount), 0.0f);
    result_.kuttaEdges.clear();
    result_.forceWorld = {0.0, 0.0, 0.0};
    result_.torqueWorld = {0.0, 0.0, 0.0};
    result_.potentialForceWorld = {0.0, 0.0, 0.0};
    result_.separationForceWorld = {0.0, 0.0, 0.0};
    result_.clrLocalX = std::numeric_limits<double>::quiet_NaN();
    result_.activePanelCount = 0;

    if (triCount <= 0 || mesh.vertCount <= 0) return result_;

    if (prevMeshTriCount_ != triCount) {
        prevPhi_.assign(static_cast<size_t>(triCount), 0.0f);
        prevMeshTriCount_ = triCount;
    }

    const Vec3d hullOrigin = getHullOriginWorld(state, massProps);
    const double vcx = state.velCG.x, vcy = state.velCG.y, vcz = state.velCG.z;
    const double omx = state.omega.x, omy = state.omega.y, omz = state.omega.z;
    const double speedCg = std::sqrt(vcx * vcx + vcy * vcy + vcz * vcz);
    const double omegaMag = std::sqrt(omx * omx + omy * omy + omz * omz);
    const double refSpeed = std::max(speedCg, omegaMag * vesselLength * 0.25);

    if (refSpeed < 0.04) {
        return result_;
    }

    const int vertCount = mesh.vertCount;
    const int maxNpad = pad16(triCount);
    ensureCapacity(maxNpad, triCount, vertCount);

    // Stage 1: Transform vertices to world space
    const double qx = state.quat.x, qy = state.quat.y, qz = state.quat.z, qw = state.quat.w;
    const double r00 = 1.0 - 2.0 * (qy * qy + qz * qz), r01 = 2.0 * (qx * qy - qz * qw), r02 = 2.0 * (qx * qz + qy * qw);
    const double r10 = 2.0 * (qx * qy + qz * qw), r11 = 1.0 - 2.0 * (qx * qx + qz * qz), r12 = 2.0 * (qy * qz - qx * qw);
    const double r20 = 2.0 * (qx * qz - qy * qw), r21 = 2.0 * (qy * qz + qx * qw), r22 = 1.0 - 2.0 * (qx * qx + qy * qy);
    const double ox = hullOrigin.x, oy = hullOrigin.y, oz = hullOrigin.z;
    const float* pos = mesh.positions.data();
    double* wv = wVerts_.data();

    for (int i = 0; i < vertCount; ++i) {
        const size_t o = static_cast<size_t>(i) * 3;
        const double lx = pos[o], ly = pos[o + 1], lz = pos[o + 2];
        wv[o]     = ox + r00 * lx + r01 * ly + r02 * lz;
        wv[o + 1] = oy + r10 * lx + r11 * ly + r12 * lz;
        wv[o + 2] = oz + r20 * lx + r21 * ly + r22 * lz;
    }

    // Filter active submerged panels & clamp stray vertices to waterZ
    const double waterZ = config.waterLevelZ;
    std::fill(triToActive_.begin(), triToActive_.begin() + triCount, -1);
    const uint32_t* idx = mesh.indices.data();
    const double cgx = state.posCG.x, cgy = state.posCG.y, cgz = state.posCG.z;
    int N = 0;

    for (int t = 0; t < triCount; ++t) {
        const size_t i0 = static_cast<size_t>(idx[t * 3 + 0]) * 3;
        const size_t i1 = static_cast<size_t>(idx[t * 3 + 1]) * 3;
        const size_t i2 = static_cast<size_t>(idx[t * 3 + 2]) * 3;

        const double x0 = wv[i0], y0 = wv[i0 + 1];
        double z0 = wv[i0 + 2];
        const double x1 = wv[i1], y1 = wv[i1 + 1];
        double z1 = wv[i1 + 2];
        const double x2 = wv[i2], y2 = wv[i2 + 1];
        double z2 = wv[i2 + 2];

        if (config.freeSurfaceMirror) {
            const double czRaw = (z0 + z1 + z2) / 3.0;
            if (czRaw >= waterZ - 1e-4) continue;
            if (z0 > waterZ) z0 = waterZ;
            if (z1 > waterZ) z1 = waterZ;
            if (z2 > waterZ) z2 = waterZ;
        }

        const double e1x = x1 - x0, e1y = y1 - y0, e1z = z1 - z0;
        const double e2x = x2 - x0, e2y = y2 - y0, e2z = z2 - z0;
        const double crx = e1y * e2z - e1z * e2y;
        const double cry = e1z * e2x - e1x * e2z;
        const double crz = e1x * e2y - e1y * e2x;
        const double area2 = std::sqrt(crx * crx + cry * cry + crz * crz);
        if (area2 < 1e-8) continue;

        const double area = 0.5 * area2;
        const double invA2 = 1.0 / area2;
        const double nx = crx * invA2, ny = cry * invA2, nz = crz * invA2;
        const double cx = (x0 + x1 + x2) / 3.0;
        const double cy = (y0 + y1 + y2) / 3.0;
        const double cz = (z0 + z1 + z2) / 3.0;

        const double rx = cx - cgx, ry = cy - cgy, rz = cz - cgz;
        const double vrx = vcx + omy * rz - omz * ry;
        const double vry = vcy + omz * rx - omx * rz;
        const double vrz = vcz + omx * ry - omy * rx;

        v0x_[N] = static_cast<float>(x0); v0y_[N] = static_cast<float>(y0); v0z_[N] = static_cast<float>(z0);
        v1x_[N] = static_cast<float>(x1); v1y_[N] = static_cast<float>(y1); v1z_[N] = static_cast<float>(z1);
        v2x_[N] = static_cast<float>(x2); v2y_[N] = static_cast<float>(y2); v2z_[N] = static_cast<float>(z2);
        cx_[N]  = static_cast<float>(cx); cy_[N]  = static_cast<float>(cy); cz_[N]  = static_cast<float>(cz);
        nx_[N]  = static_cast<float>(nx); ny_[N]  = static_cast<float>(ny); nz_[N]  = static_cast<float>(nz);
        area_[N] = static_cast<float>(area);
        area4_[N] = static_cast<float>(area * INV_4PI_D);
        sqrtArea_[N] = static_cast<float>(std::sqrt(area));
        vrx_[N] = static_cast<float>(vrx); vry_[N] = static_cast<float>(vry); vrz_[N] = static_cast<float>(vrz);
        sigma_[N] = static_cast<float>(vrx * nx + vry * ny + vrz * nz);
        meshTri_[N] = t;

        triToActive_[t] = N;
        N++;
    }

    if (N == 0) {
        return result_;
    }

    // Pad active SoA tail to multiple of 16 floats with far-away dummy coords & zero area/sigma
    const int Npad = pad16(N);
    for (int i = N; i < Npad; ++i) {
        cx_[i] = 1e5f; cy_[i] = 1e5f; cz_[i] = -1e5f;
        v0x_[i] = 1e5f; v0y_[i] = 1e5f; v0z_[i] = -1e5f;
        v1x_[i] = 1e5f + 1.0f; v1y_[i] = 1e5f; v1z_[i] = -1e5f;
        v2x_[i] = 1e5f; v2y_[i] = 1e5f + 1.0f; v2z_[i] = -1e5f;
        area_[i] = 0.0f; area4_[i] = 0.0f; sqrtArea_[i] = 0.0f; sigma_[i] = 0.0f;
        phiCur_[i] = 0.0f;
    }

    // Stage 2: Detect Kutta trailing edges & accumulate bar-keel/chine cross-flow separation
    const Vec3d fwdWorld = {r00, r10, r20};
    const Vec3d portWorld = {r01, r11, r21};
    const Vec3d flowDir = (speedCg > 0.1)
        ? v3Normalize(vec3d(-vcx, -vcy, -vcz))
        : v3Normalize(vec3d(-fwdWorld.x, -fwdWorld.y, -fwdWorld.z));

    const double wakeLen = std::max(8.0, vesselLength * static_cast<double>(config.wakeLengthFactor));
    double sepFx = 0.0, sepFy = 0.0, sepFz = 0.0;
    double sepTx = 0.0, sepTy = 0.0, sepTz = 0.0;

    for (const MeshEdgeData& edge : mesh.edges) {
        if (!edge.isSharp) continue;
        const int pL = triToActive_[edge.triL];
        const int pR = triToActive_[edge.triR];
        if (pL < 0 || pR < 0) continue;

        const size_t iA = static_cast<size_t>(edge.vA) * 3;
        const size_t iB = static_cast<size_t>(edge.vB) * 3;
        const double eAx = wv[iA], eAy = wv[iA + 1];
        double eAz = wv[iA + 2];
        const double eBx = wv[iB], eBy = wv[iB + 1];
        double eBz = wv[iB + 2];
        if (config.freeSurfaceMirror) {
            if (eAz > waterZ && eBz > waterZ) continue;
            if (eAz > waterZ) eAz = waterZ;
            if (eBz > waterZ) eBz = waterZ;
        }

        const double evx = eBx - eAx, evy = eBy - eAy, evz = eBz - eAz;
        const double edgeLen = std::sqrt(evx * evx + evy * evy + evz * evz);
        if (edgeLen < 1e-4) continue;
        const double etx = evx / edgeLen, ety = evy / edgeLen, etz = evz / edgeLen;

        const double nLx = nx_[pL], nLy = ny_[pL], nLz = nz_[pL];
        const double nRx = nx_[pR], nRy = ny_[pR], nRz = nz_[pR];
        const Vec3d avgN = v3Normalize(vec3d(nLx + nRx, nLy + nRy, nLz + nRz));
        const double midX = 0.5 * (eAx + eBx), midY = 0.5 * (eAy + eBy), midZ = 0.5 * (eAz + eBz);
        const double rmx = midX - cgx, rmy = midY - cgy, rmz = midZ - cgz;
        const double vlbx = vcx + omy * rmz - omz * rmy;
        const double vlby = vcy + omz * rmx - omx * rmz;
        const double vlbz = vcz + omx * rmy - omy * rmx;
        const double vFlowMag = std::sqrt(vlbx * vlbx + vlby * vlby + vlbz * vlbz);
        const Vec3d localFlowDir = (vFlowMag > 0.05)
            ? vec3d(-vlbx / vFlowMag, -vlby / vFlowMag, -vlbz / vFlowMag)
            : flowDir;

        const bool isVerticalish = std::fabs(etz) > 0.55;
        const bool opposesLaterally = (nLx * nRx + nLy * nRy + nLz * nRz) < -0.15;
        const bool facesDownstream = v3Dot(avgN, localFlowDir) > 0.15;

        if (isVerticalish && opposesLaterally && facesDownstream) {
            int useL = pL;
            int useR = pR;
            Vec3d wNormal = v3Normalize(vec3d(nLx - nRx, nLy - nRy, nLz - nRz));
            if (v3Dot(wNormal, portWorld) < 0.0) {
                useL = pR;
                useR = pL;
                wNormal = {-wNormal.x, -wNormal.y, -wNormal.z};
            }
            Vec3d pA = {eAx, eAy, eAz};
            Vec3d pB = {eBx, eBy, eBz};
            const Vec3d wakeDir = v3Normalize(vec3d(localFlowDir.x, localFlowDir.y, 0.0));
            const Vec3d testN = v3Cross(v3Sub(pB, pA), wakeDir);
            if (v3Dot(testN, wNormal) < 0.0) {
                std::swap(pA, pB);
            }
            KuttaWakeEdgeData ke;
            ke.pA = toVec3(pA);
            ke.pB = toVec3(pB);
            ke.panelL = useL;
            ke.panelR = useR;
            ke.wakeNormal = toVec3(wNormal);
            ke.wakeDir = toVec3(wakeDir);
            ke.gamma = 0.0f;
            result_.kuttaEdges.push_back(ke);
        } else if (config.enableSharpEdgeSeparation && vFlowMag > 0.05 && v3Dot(avgN, localFlowDir) > -0.45) {
            const Vec3d crossDir = v3Normalize(v3Cross(vec3d(etx, ety, etz), avgN));
            const double vCross = vlbx * crossDir.x + vlby * crossDir.y + vlbz * crossDir.z;
            const double hEff = (1.35 * std::sqrt(static_cast<double>(area_[pL]) * static_cast<double>(area_[pR]))) / edgeLen;
            const double sepArea = edgeLen * std::min(hEff, 0.85);
            const double aftFace = std::max(0.0, v3Dot(avgN, localFlowDir));
            const double edgeCd = static_cast<double>(config.sharpEdgeCd) * (1.0 - 0.82 * aftFace * aftFace);
            const double sharpness = std::sin(0.5 * static_cast<double>(edge.dihedralRad));
            const double fSepMag = -0.5 * SEAWATER_DENSITY_D * edgeCd * sharpness * std::fabs(vCross) * vCross * sepArea;

            const double dfx = fSepMag * crossDir.x;
            const double dfy = fSepMag * crossDir.y;
            const double dfz = fSepMag * crossDir.z;
            sepFx += dfx; sepFy += dfy; sepFz += dfz;
            sepTx += rmy * dfz - rmz * dfy;
            sepTy += rmz * dfx - rmx * dfz;
            sepTz += rmx * dfy - rmy * dfx;
        }
    }

    // Stage 3 & 4: Highway SIMD exact solid-angle assembly + Kutta wake fold
    PanelBemAssemblyData asmData;
    asmData.N = N;
    asmData.Npad = Npad;
    asmData.waterZ = config.waterLevelZ;
    asmData.wakeLen = static_cast<float>(wakeLen);
    asmData.useMirror = config.freeSurfaceMirror;
    asmData.v0x = v0x_.data(); asmData.v0y = v0y_.data(); asmData.v0z = v0z_.data();
    asmData.v1x = v1x_.data(); asmData.v1y = v1y_.data(); asmData.v1z = v1z_.data();
    asmData.v2x = v2x_.data(); asmData.v2y = v2y_.data(); asmData.v2z = v2z_.data();
    asmData.cx = cx_.data();   asmData.cy = cy_.data();   asmData.cz = cz_.data();
    asmData.area = area_.data(); asmData.area4 = area4_.data(); asmData.sqrtArea = sqrtArea_.data();
    asmData.sigma = sigma_.data();
    asmData.kutta = result_.kuttaEdges.data();
    asmData.K = static_cast<int32_t>(result_.kuttaEdges.size());

    HWY_DYNAMIC_DISPATCH(AssembleBemDispatch)(asmData, matA_.data(), rhs_.data());

    // Stage 5: Warm-started BiCGSTAB with Highway blocked-4 matvec (relTol = 1e-5!)
    for (int i = 0; i < N; ++i) {
        phiCur_[i] = prevPhi_[meshTri_[i]];
    }
    solveBiCGSTAB(
        matA_.data(), rhs_.data(), phiCur_.data(), N, Npad,
        config.solverIterations, 1e-5, bicgWs_,
        [&](const float* in, float* out) {
            HWY_DYNAMIC_DISPATCH(MatvecBemDispatch)(matA_.data(), in, out, N, Npad);
        });

    bool phiValid = true;
    std::fill(prevPhi_.begin(), prevPhi_.end(), 0.0f);
    for (int i = 0; i < N; ++i) {
        if (std::isfinite(phiCur_[i]) && std::fabs(phiCur_[i]) < 1e4f) {
            prevPhi_[meshTri_[i]] = phiCur_[i];
        } else {
            phiValid = false;
            phiCur_[i] = 0.0f;
        }
    }
    if (!phiValid) std::fill(prevPhi_.begin(), prevPhi_.end(), 0.0f);

    for (KuttaWakeEdgeData& ke : result_.kuttaEdges) {
        float gRaw = phiValid ? (phiCur_[ke.panelL] - phiCur_[ke.panelR]) : 0.0f;
        ke.gamma = std::isfinite(gRaw) ? std::max(-200.0f, std::min(200.0f, gRaw)) : 0.0f;
    }

    // Stage 6: 1-ring + 2-ring smooth-neighbor least-squares surface gradient -> Bernoulli Cp & forces
    double potFx = 0.0, potFy = 0.0, potFz = 0.0;
    double potTx = 0.0, potTy = 0.0, potTz = 0.0;
    double sideForceAcc = 0.0;
    double sideMomentXAcc = 0.0;

    const double qRef = 0.5 * SEAWATER_DENSITY_D * refSpeed * refSpeed;
    const int32_t* smNb = mesh.smoothNeighbors.data();

    for (int i = 0; i < N; ++i) {
        const double nX = nx_[i], nY = ny_[i], nZ = nz_[i];
        double e1x, e1y, e1z;
        if (std::fabs(nZ) < 0.85) {
            const double invL = 1.0 / std::sqrt(nY * nY + nX * nX);
            e1x = -nY * invL; e1y = nX * invL; e1z = 0.0;
        } else {
            const double invL = 1.0 / std::sqrt(nZ * nZ + nY * nY);
            e1x = 0.0; e1y = -nZ * invL; e1z = nY * invL;
        }
        const double e2x = nY * e1z - nZ * e1y;
        const double e2y = nZ * e1x - nX * e1z;
        const double e2z = nX * e1y - nY * e1x;

        const double vrx = vrx_[i], vry = vry_[i], vrz = vrz_[i];
        const double vix = -vrx, viy = -vry, viz = -vrz;
        const double vInfN = vix * nX + viy * nY + viz * nZ;
        const double vInfTx = vix - vInfN * nX;
        const double vInfTy = viy - vInfN * nY;
        const double vInfTz = viz - vInfN * nZ;

        double m00 = 1e-6, m01 = 0.0, m11 = 1e-6;
        double r0 = 0.0, r1 = 0.0;
        const double phiI = phiCur_[i];
        const double cix = cx_[i], ciy = cy_[i], ciz = cz_[i];

        auto addNeighbor = [&](int nbActive, double weight) {
            if (nbActive < 0 || nbActive == i) return;
            const double dpx = cx_[nbActive] - cix;
            const double dpy = cy_[nbActive] - ciy;
            const double dpz = cz_[nbActive] - ciz;
            const double du = dpx * e1x + dpy * e1y + dpz * e1z;
            const double dv = dpx * e2x + dpy * e2y + dpz * e2z;
            const double dPhi = static_cast<double>(phiCur_[nbActive]) - phiI;
            const double w = weight / (du * du + dv * dv + 1e-6);
            m00 += w * du * du;
            m01 += w * du * dv;
            m11 += w * dv * dv;
            r0 += w * du * dPhi;
            r1 += w * dv * dPhi;
        };

        const int mTri = meshTri_[i];
        for (int s = 0; s < 3; ++s) {
            const int nbMeshTri = smNb[mTri * 3 + s];
            if (nbMeshTri < 0) continue;
            const int nbActive = triToActive_[nbMeshTri];
            if (nbActive < 0) continue;
            addNeighbor(nbActive, 1.0);
            for (int s2 = 0; s2 < 3; ++s2) {
                const int nb2Mesh = smNb[nbMeshTri * 3 + s2];
                if (nb2Mesh >= 0 && nb2Mesh != mTri) {
                    addNeighbor(triToActive_[nb2Mesh], 0.25);
                }
            }
        }

        const double det = m00 * m11 - m01 * m01;
        double gu = 0.0, gv = 0.0;
        if (det > 1e-10) {
            gu = (m11 * r0 - m01 * r1) / det;
            gv = (-m01 * r0 + m00 * r1) / det;
        }

        const double vTotX = vInfTx + gu * e1x + gv * e2x;
        const double vTotY = vInfTy + gu * e1y + gv * e2y;
        const double vTotZ = vInfTz + gu * e1z + gv * e2z;

        const double vInfSq = std::min(900.0, vrx * vrx + vry * vry + vrz * vrz);
        const double vTotSq = vTotX * vTotX + vTotY * vTotY + vTotZ * vTotZ;

        const double cpRaw = (vInfSq > 1e-6 && std::isfinite(vTotSq)) ? (1.0 - vTotSq / vInfSq) : 0.0;
        const double cpClamped = std::max(-2.6, std::min(1.0, cpRaw));
        const double pDyn = 0.5 * SEAWATER_DENSITY_D * vInfSq * cpClamped;
        result_.triCp[mTri] = (qRef > 1e-4)
            ? static_cast<float>(std::max(-2.5, std::min(1.0, pDyn / qRef)))
            : 0.0f;

        const double fMag = -pDyn * static_cast<double>(area_[i]);
        const double dfx = fMag * nX;
        const double dfy = fMag * nY;
        const double dfz = fMag * nZ;

        const double rx = cix - cgx, ry = ciy - cgy, rz = ciz - cgz;
        potFx += dfx; potFy += dfy; potFz += dfz;
        potTx += ry * dfz - rz * dfy;
        potTy += rz * dfx - rx * dfz;
        potTz += rx * dfy - ry * dfx;

        const double sideF = dfx * portWorld.x + dfy * portWorld.y + dfz * portWorld.z;
        const double localX = (cix - ox) * fwdWorld.x + (ciy - oy) * fwdWorld.y + (ciz - oz) * fwdWorld.z;
        sideForceAcc += sideF;
        sideMomentXAcc += sideF * localX;
    }

    // Enforce exact d'Alembert / Trefftz-plane potential-flow longitudinal drag
    if (speedCg > 0.1) {
        double inducedDrag = 0.0;
        for (const KuttaWakeEdgeData& ke : result_.kuttaEdges) {
            const Vec3d pA = toVec3d(ke.pA);
            const Vec3d pB = toVec3d(ke.pB);
            const Vec3d wN = toVec3d(ke.wakeNormal);
            const double edgeLen = v3Len(v3Sub(pB, pA));
            const Vec3d mid = {0.5 * (pA.x + pB.x), 0.5 * (pA.y + pB.y), 0.5 * (pA.z + pB.z)};
            double wInd = 0.0;
            for (const KuttaWakeEdgeData& other : result_.kuttaEdges) {
                const Vec3d oA = toVec3d(other.pA);
                const Vec3d oB = toVec3d(other.pB);
                const Vec3d oDir = toVec3d(other.wakeDir);
                const Vec3d rA = v3Sub(mid, oA);
                const Vec3d rB = v3Sub(mid, oB);
                const Vec3d crossA = v3Cross(oDir, rA);
                const Vec3d crossB = v3Cross(oDir, rB);
                const double core = 0.08 * edgeLen + 0.03;
                const double dA2 = v3Dot(crossA, crossA) + core * core;
                const double dB2 = v3Dot(crossB, crossB) + core * core;
                const double gO = static_cast<double>(other.gamma);
                const Vec3d vIndA = v3Scale(crossA, (gO * INV_4PI_D) / dA2);
                const Vec3d vIndB = v3Scale(crossB, (-gO * INV_4PI_D) / dB2);
                wInd += v3Dot(v3Add(vIndA, vIndB), wN);
            }
            inducedDrag += 0.5 * SEAWATER_DENSITY_D * std::fabs(static_cast<double>(ke.gamma) * wInd) * edgeLen;
        }
        const double currentDrag = potFx * flowDir.x + potFy * flowDir.y + potFz * flowDir.z;
        const double corrD = inducedDrag - currentDrag;
        potFx += flowDir.x * corrD;
        potFy += flowDir.y * corrD;
        potFz += flowDir.z * corrD;
    }

    const double totalFx = potFx + sepFx;
    const double totalFy = potFy + sepFy;
    const double totalFz = potFz + sepFz;
    const double totalTx = potTx + sepTx;
    const double totalTy = potTy + sepTy;
    const double totalTz = potTz + sepTz;

    const double sepSide = sepFx * portWorld.x + sepFy * portWorld.y + sepFz * portWorld.z;
    const double totalSide = sideForceAcc + sepSide;

    result_.forceWorld = {totalFx, totalFy, totalFz};
    result_.torqueWorld = {totalTx, totalTy, totalTz};
    result_.potentialForceWorld = {potFx, potFy, potFz};
    result_.separationForceWorld = {sepFx, sepFy, sepFz};
    result_.clrLocalX = (std::fabs(totalSide) > 50.0) ? (sideMomentXAcc / totalSide) : std::numeric_limits<double>::quiet_NaN();
    result_.activePanelCount = N;

    return result_;
}

} // namespace windsim

#endif // HWY_ONCE
