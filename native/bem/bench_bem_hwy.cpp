// WindSim Native C++ 3D Hull BEM Benchmark — Portable Google Highway (hwy) SIMD Implementation
// Zero x86-specific intrinsics: compiles identically to x86 AVX2 (8-wide), x86 AVX-512 (16-wide),
// ARM64 NEON (4-wide), and WebAssembly SIMD128 (4-wide) from one single C++ source file!

#include "bem_case.hpp"

#include "hwy/highway.h"
#include "hwy/contrib/math/math-inl.h"

#ifdef _OPENMP
#include <omp.h>
#endif

namespace hn = hwy::HWY_NAMESPACE;
using namespace windsim_bem;

namespace {

// Portable 6-term minimax odd polynomial atan2(y, x) (~1.5e-6 rad max error)
// Works identically across AVX2, AVX-512, ARM NEON, and WASM SIMD128.
template <class D, class V>
HWY_INLINE V FastAtan2Hwy(D d, V y, V x) {
    const V ax = hn::Abs(x);
    const V ay = hn::Abs(y);
    const V mn = hn::Min(ax, ay);
    const V mx = hn::Max(hn::Max(ax, ay), hn::Set(d, 1e-30f));
    const V t = hn::Div(mn, mx);
    const V t2 = hn::Mul(t, t);

    V r = hn::Set(d, -0.01172120f);
    r = hn::MulAdd(r, t2, hn::Set(d, 0.05265332f));
    r = hn::MulAdd(r, t2, hn::Set(d, -0.11643287f));
    r = hn::MulAdd(r, t2, hn::Set(d, 0.19354346f));
    r = hn::MulAdd(r, t2, hn::Set(d, -0.33262347f));
    r = hn::MulAdd(r, t2, hn::Set(d, 0.99997726f));
    r = hn::Mul(r, t);

    r = hn::IfThenElse(hn::Gt(ay, ax), hn::Sub(hn::Set(d, HALF_PI_F), r), r);
    r = hn::IfThenElse(hn::Lt(x, hn::Zero(d)), hn::Sub(hn::Set(d, PI_F), r), r);
    return hn::CopySign(r, y);
}

// Portable reciprocal sqrt: hardware ApproximateReciprocalSqrt + 1 NR step on AVX/NEON,
// exact 1/Sqrt on targets without fast rsqrt (e.g. WASM SIMD128).
template <class D, class V>
HWY_INLINE V RsqrtNRHwy(D d, V x) {
#if HWY_TARGET == HWY_WASM || HWY_TARGET == HWY_WASM_EMU256 || HWY_TARGET == HWY_SCALAR
    return hn::Div(hn::Set(d, 1.0f), hn::Sqrt(x));
#else
    const V r = hn::ApproximateReciprocalSqrt(x);
    const V half = hn::Set(d, 0.5f);
    const V three = hn::Set(d, 3.0f);
    return hn::Mul(hn::Mul(half, r), hn::NegMulAdd(x, hn::Mul(r, r), three));
#endif
}

template <class D, bool UseBuiltinAtan2>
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

    const V ang = UseBuiltinAtan2 ? hn::Atan2(d, num, den) : FastAtan2Hwy(d, num, den);
    return hn::Mul(ang, hn::Set(d, TWO_INV_4PI));
}

template <class D, bool UseBuiltinAtan2>
void FoldKuttaHwy(D d, const BemCase& c, float* A, bool useOmp) {
    const int N = c.N;
    const int stride = c.Npad;
    const float twoWZ = 2.0f * c.waterZ;
    const int L = static_cast<int>(hn::Lanes(d));

    #pragma omp parallel for schedule(static) if(useOmp)
    for (int i0 = 0; i0 < N; i0 += L) {
        const auto px = hn::LoadU(d, &c.cx[i0]);
        const auto py = hn::LoadU(d, &c.cy[i0]);
        const auto pz = hn::LoadU(d, &c.cz[i0]);
        const int lanes = std::min(L, N - i0);
        alignas(64) float tmp[64];

        for (int w = 0; w < c.K; ++w) {
            const KuttaEdge& ke = c.kutta[w];
            const float c2 = ke.core * ke.core;
            const float c3h = c2 * ke.core * 0.5f;
            const auto vc2 = hn::Set(d, c2), vc3h = hn::Set(d, c3h);

            const auto pAx = hn::Set(d, ke.pAx), pAy = hn::Set(d, ke.pAy), pAz = hn::Set(d, ke.pAz);
            const auto pBx = hn::Set(d, ke.pBx), pBy = hn::Set(d, ke.pBy), pBz = hn::Set(d, ke.pBz);
            const float afx = ke.pAx + ke.wDx * c.wakeLen;
            const float afy = ke.pAy + ke.wDy * c.wakeLen;
            const float afz = ke.pAz + ke.wDz * c.wakeLen;
            const float bfx = ke.pBx + ke.wDx * c.wakeLen;
            const float bfy = ke.pBy + ke.wDy * c.wakeLen;
            const float bfz = ke.pBz + ke.wDz * c.wakeLen;

            const auto pAFx = hn::Set(d, afx), pAFy = hn::Set(d, afy), pAFz = hn::Set(d, afz);
            const auto pBFx = hn::Set(d, bfx), pBFy = hn::Set(d, bfy), pBFz = hn::Set(d, bfz);
            const auto mpAz = hn::Set(d, twoWZ - ke.pAz), mpBz = hn::Set(d, twoWZ - ke.pBz);
            const auto mpAFz = hn::Set(d, twoWZ - afz), mpBFz = hn::Set(d, twoWZ - bfz);

            const auto ciw = hn::Add(
                hn::Add(
                    WakeTriHwy<D, UseBuiltinAtan2>(d, px, py, pz, pAx, pAy, pAz, pBx, pBy, pBz, pBFx, pBFy, pBFz, vc2, vc3h),
                    WakeTriHwy<D, UseBuiltinAtan2>(d, px, py, pz, pAx, pAy, pAz, pBFx, pBFy, pBFz, pAFx, pAFy, pAFz, vc2, vc3h)),
                hn::Add(
                    WakeTriHwy<D, UseBuiltinAtan2>(d, px, py, pz, pBx, pBy, mpBz, pAx, pAy, mpAz, pAFx, pAFy, mpAFz, vc2, vc3h),
                    WakeTriHwy<D, UseBuiltinAtan2>(d, px, py, pz, pBx, pBy, mpBz, pAFx, pAFy, mpAFz, pBFx, pBFy, mpBFz, vc2, vc3h)));

            hn::StoreU(ciw, d, tmp);
            for (int k = 0; k < lanes; ++k) {
                A[static_cast<size_t>(i0 + k) * stride + ke.panelL] += tmp[k];
                A[static_cast<size_t>(i0 + k) * stride + ke.panelR] -= tmp[k];
            }
        }
    }
}

template <class D, bool UseBuiltinAtan2>
void AssembleHwyExact(D d, const BemCase& c, float* A, float* rhs, bool useOmp) {
    const int N = c.N;
    const int stride = c.Npad;
    const float twoWZ = 2.0f * c.waterZ;
    const size_t L = hn::Lanes(d);
    const auto vTwoInv4Pi = hn::Set(d, TWO_INV_4PI);
    const auto v48 = hn::Set(d, 4.8f);
    const auto vTiny = hn::Set(d, 1e-8f);

    #pragma omp parallel for schedule(static) if(useOmp)
    for (int i = 0; i < N; ++i) {
        const float px = c.cx[i], py = c.cy[i], pz = c.cz[i];
        const auto vpx = hn::Set(d, px), vpy = hn::Set(d, py), vpz = hn::Set(d, pz);
        const auto vpzMir = hn::Set(d, twoWZ - pz);
        float* rowA = A + static_cast<size_t>(i) * stride;
        auto biAcc = hn::Zero(d);

        int nearBody[256], nearMir[256];
        int nbBody = 0, nbMir = 0;

        for (size_t j = 0; j < static_cast<size_t>(stride); j += L) {
            const auto v0x = hn::LoadU(d, &c.v0x[j]), v0y = hn::LoadU(d, &c.v0y[j]), v0z = hn::LoadU(d, &c.v0z[j]);
            const auto v1x = hn::LoadU(d, &c.v1x[j]), v1y = hn::LoadU(d, &c.v1y[j]), v1z = hn::LoadU(d, &c.v1z[j]);
            const auto v2x = hn::LoadU(d, &c.v2x[j]), v2y = hn::LoadU(d, &c.v2y[j]), v2z = hn::LoadU(d, &c.v2z[j]);
            const auto cxj = hn::LoadU(d, &c.cx[j]),  cyj = hn::LoadU(d, &c.cy[j]),  czj = hn::LoadU(d, &c.cz[j]);
            const auto aj  = hn::LoadU(d, &c.area[j]), a4j = hn::LoadU(d, &c.area4[j]), sig = hn::LoadU(d, &c.sigma[j]);

            // Shared XY vectors, squared lengths, and XY dot products between body and mirror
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

            // --- BODY exact solid angle ---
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
            auto cij = hn::Mul(UseBuiltinAtan2 ? hn::Atan2(d, num, den) : FastAtan2Hwy(d, num, den), vTwoInv4Pi);

            // --- MIRROR exact solid angle (swaps b <-> c, reuses XY terms) ---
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
            cij = hn::Add(cij, hn::Mul(UseBuiltinAtan2 ? hn::Atan2(d, mnum, mden) : FastAtan2Hwy(d, mnum, mden), vTwoInv4Pi));
            hn::StoreU(cij, d, rowA + j);

            // --- Source monopole with portable near-field mask fixup (< 2% of pairs) ---
            const auto dx = hn::Sub(vpx, cxj), dy = hn::Sub(vpy, cyj);
            const auto dxy2 = hn::MulAdd(dx, dx, hn::Mul(dy, dy));
            const auto dz = hn::Sub(vpz, czj), dzM = hn::Sub(czj, vpzMir);
            const auto d2 = hn::MulAdd(dz, dz, dxy2), d2M = hn::MulAdd(dzM, dzM, dxy2);
            const auto thr = hn::Mul(v48, aj);
            const auto invD = RsqrtNRHwy(d, hn::Max(d2, vTiny));
            const auto invDM = RsqrtNRHwy(d, hn::Max(d2M, vTiny));

            const auto keepB = hn::Gt(d2, thr);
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
                        if (j + lane < static_cast<size_t>(N) && nbBody < 256)
                            nearBody[nbBody++] = static_cast<int>(j + lane);
                    }
                }
                if (!hn::AllTrue(d, keepM)) {
                    uint64_t bits = 0;
                    hn::StoreMaskBits(d, hn::Not(keepM), reinterpret_cast<uint8_t*>(&bits));
                    while (bits) {
                        size_t lane = hwy::Num0BitsBelowLS1Bit_Nonzero64(bits);
                        bits &= bits - 1;
                        if (j + lane < static_cast<size_t>(N) && nbMir < 256)
                            nearMir[nbMir++] = static_cast<int>(j + lane);
                    }
                }
            }
            biAcc = hn::NegMulAdd(bij, sig, biAcc);
        }

        float bi = hn::ReduceSum(d, biAcc);
        {
            float mv0z = twoWZ - c.v0z[i], mv1z = twoWZ - c.v2z[i], mv2z = twoWZ - c.v1z[i];
            rowA[i] = 0.5f + triSolidAngleScalar(px, py, pz, c.v0x[i], c.v0y[i], mv0z, c.v2x[i], c.v2y[i], mv1z, c.v1x[i], c.v1y[i], mv2z);
        }
        for (int k = 0; k < nbBody; ++k) {
            int j = nearBody[k];
            float b = (j == i)
                ? (c.sqrtArea[j] * INV_2SQRTPI)
                : triSourceScalar(px, py, pz, c.v0x[j], c.v0y[j], c.v0z[j], c.v1x[j], c.v1y[j], c.v1z[j], c.v2x[j], c.v2y[j], c.v2z[j], 0.0f, c.area[j], c.area4[j], c.sqrtArea[j]);
            bi -= b * c.sigma[j];
        }
        for (int k = 0; k < nbMir; ++k) {
            int j = nearMir[k];
            float mv0z = twoWZ - c.v0z[j], mv1z = twoWZ - c.v2z[j], mv2z = twoWZ - c.v1z[j];
            bi -= triSourceScalar(px, py, pz, c.v0x[j], c.v0y[j], mv0z, c.v2x[j], c.v2y[j], mv1z, c.v1x[j], c.v1y[j], mv2z, 0.0f, c.area[j], c.area4[j], c.sqrtArea[j]) * c.sigma[j];
        }
        for (int j = N; j < stride; ++j) rowA[j] = 0.0f;
        rhs[i] = bi;
    }

    FoldKuttaHwy<D, UseBuiltinAtan2>(d, c, A, useOmp);
}

template <class D>
void MatvecHwyBlocked4(D d, const float* A, const float* x, float* y, int N, int stride, bool useOmp) {
    const int n4 = N & ~3;
    const size_t L = hn::Lanes(d);

    #pragma omp parallel for schedule(static) if(useOmp)
    for (int i = 0; i < n4; i += 4) {
        const float* r0 = A + static_cast<size_t>(i + 0) * stride;
        const float* r1 = A + static_cast<size_t>(i + 1) * stride;
        const float* r2 = A + static_cast<size_t>(i + 2) * stride;
        const float* r3 = A + static_cast<size_t>(i + 3) * stride;
        auto s0 = hn::Zero(d), s1 = hn::Zero(d), s2 = hn::Zero(d), s3 = hn::Zero(d);
        for (size_t j = 0; j < static_cast<size_t>(stride); j += L) {
            const auto vx = hn::LoadU(d, x + j);
            s0 = hn::MulAdd(hn::LoadU(d, r0 + j), vx, s0);
            s1 = hn::MulAdd(hn::LoadU(d, r1 + j), vx, s1);
            s2 = hn::MulAdd(hn::LoadU(d, r2 + j), vx, s2);
            s3 = hn::MulAdd(hn::LoadU(d, r3 + j), vx, s3);
        }
        y[i + 0] = hn::ReduceSum(d, s0);
        y[i + 1] = hn::ReduceSum(d, s1);
        y[i + 2] = hn::ReduceSum(d, s2);
        y[i + 3] = hn::ReduceSum(d, s3);
    }
    for (int i = n4; i < N; ++i) {
        const float* r0 = A + static_cast<size_t>(i) * stride;
        auto s0 = hn::Zero(d);
        for (size_t j = 0; j < static_cast<size_t>(stride); j += L) {
            s0 = hn::MulAdd(hn::LoadU(d, r0 + j), hn::LoadU(d, x + j), s0);
        }
        y[i] = hn::ReduceSum(d, s0);
    }
}

template <class D, bool UseBuiltinAtan2>
void RunBenchConfig(
    D d, const char* label, const BemCase& c,
    std::vector<float>& A, std::vector<float>& rhs, std::vector<float>& phi,
    BiCGWorkspace& ws, int threads, int runs
) {
#ifdef _OPENMP
    omp_set_num_threads(threads);
#endif
    const bool useOmp = (threads > 1);
    auto runOnce = [&](double& asmMs, double& slvMs, int& iters) {
        std::memcpy(phi.data(), c.warmPhi.data(), static_cast<size_t>(c.Npad) * sizeof(float));
        auto t0 = std::chrono::high_resolution_clock::now();
        AssembleHwyExact<D, UseBuiltinAtan2>(d, c, A.data(), rhs.data(), useOmp);
        auto t1 = std::chrono::high_resolution_clock::now();
        iters = solveBiCGSTAB(A.data(), rhs.data(), phi.data(), c.N, c.Npad, 14, 1e-5, ws,
            [&](const float* in, float* out) {
                MatvecHwyBlocked4(d, A.data(), in, out, c.N, c.Npad, useOmp);
            });
        auto t2 = std::chrono::high_resolution_clock::now();
        asmMs = std::chrono::duration<double, std::milli>(t1 - t0).count();
        slvMs = std::chrono::duration<double, std::milli>(t2 - t1).count();
    };

    double a = 0, s = 0; int it = 0;
    for (int w = 0; w < 3; ++w) runOnce(a, s, it);
    double sumA = 0, sumS = 0;
    for (int r = 0; r < runs; ++r) { runOnce(a, s, it); sumA += a; sumS += s; }
    sumA /= runs; sumS /= runs;
    std::printf("%-46s %9.2f %9.2f %9.2f %6d %9.4f%%\n",
        label, sumA + sumS, sumA, sumS, it, phiRelErrPct(phi.data(), c.refPhi, c.N));
}

} // namespace

int main(int argc, char** argv) {
    const std::string dir = (argc > 1) ? std::string(argv[1]) : "native/bem/data";
    const char* names[] = { "cutter", "frigate", "sloop", "catamaran" };

    const hn::ScalableTag<float> dNative;
    const hn::CappedTag<float, 4> d128; // 4-wide (matches WASM SIMD128 / ARM NEON lane count!)

    std::printf("=== PORTABLE GOOGLE HIGHWAY (hwy) 3D HULL BEM BENCHMARK ===\n");
    std::printf("Active Highway Target: %s | Native Lanes(f32)=%zu | Capped128 Lanes(f32)=%zu\n\n",
        hwy::TargetName(HWY_TARGET), hn::Lanes(dNative), hn::Lanes(d128));

    BiCGWorkspace ws;
    for (const char* name : names) {
        BemCase c;
        if (!loadCase(dir + "/bem_" + name + ".bin", name, c)) continue;
        std::vector<float> A(static_cast<size_t>(c.N) * c.Npad, 0.0f);
        std::vector<float> rhs(c.Npad, 0.0f), phi(c.Npad, 0.0f);

        std::printf("VESSEL: %-10s (N=%4d, K=%2d)\n", name, c.N, c.K);
        std::printf("%-46s %9s %9s %9s %6s %10s\n", "Highway Configuration", "Total(ms)", "Asm(ms)", "Solve(ms)", "Iters", "PhiErr%");
        std::printf("-------------------------------------------------------------------------------------------\n");

        RunBenchConfig<decltype(dNative), false>(dNative, "Hwy Native FastAtan2 (1T)",          c, A, rhs, phi, ws, 1, 25);
        RunBenchConfig<decltype(dNative), true >(dNative, "Hwy Native hn::Atan2 built-in (1T)", c, A, rhs, phi, ws, 1, 20);
        RunBenchConfig<decltype(d128),    false>(d128,    "Hwy 4-wide (128-bit sim) FastAtan2 (1T)", c, A, rhs, phi, ws, 1, 20);
        RunBenchConfig<decltype(dNative), false>(dNative, "Hwy Native FastAtan2 (4T OpenMP)",   c, A, rhs, phi, ws, 4, 25);
        RunBenchConfig<decltype(dNative), false>(dNative, "Hwy Native FastAtan2 (8T OpenMP)",   c, A, rhs, phi, ws, 8, 30);
        std::printf("\n");
    }
    return 0;
}
