// Portable Google Highway SIMD utilities for WindSim physics kernels.
// IMPORTANT: Never include architecture-specific intrinsics (<immintrin.h>, <arm_neon.h>, <wasm_simd128.h>)!
// Uses Highway's toggle guard so this header is re-included cleanly for every target in
// multi-target HWY_DYNAMIC_DISPATCH (foreach_target.h) builds as well as static WASM SIMD128 builds.

#if defined(WINDSIM_CORE_SIMD_MATH_INL_H_) == defined(HWY_TARGET_TOGGLE)
#ifdef WINDSIM_CORE_SIMD_MATH_INL_H_
#undef WINDSIM_CORE_SIMD_MATH_INL_H_
#else
#define WINDSIM_CORE_SIMD_MATH_INL_H_
#endif

#include "math.hpp"
#include "hwy/highway.h"

HWY_BEFORE_NAMESPACE();
namespace windsim {
namespace HWY_NAMESPACE {

namespace hn = hwy::HWY_NAMESPACE;

// Portable 6-term minimax odd polynomial atan2(y, x) (~1.5e-6 rad max error).
// 22%-41% faster than hn::Atan2 across AVX2, AVX-512, and WASM SIMD128 while maintaining < 0.012% phi error.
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
// exact 1/Sqrt on targets without fast hardware rsqrt (WASM SIMD128, scalar).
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

// Blocked 4-row dense matrix-vector multiply y = A * x over row range [rowBegin, rowEnd).
// Row stride must be padded to a multiple of Lanes(d) (we pad all matrices to multiples of 16 floats).
template <class D>
HWY_INLINE void MatvecHwyBlocked4Range(
    D d,
    const float* HWY_RESTRICT A,
    const float* HWY_RESTRICT x,
    float* HWY_RESTRICT y,
    int rowBegin,
    int rowEnd,
    int stride
) {
    const size_t L = hn::Lanes(d);
    const size_t uStride = static_cast<size_t>(stride);
    int i = rowBegin;
    for (; i + 3 < rowEnd; i += 4) {
        const float* r0 = A + static_cast<size_t>(i + 0) * uStride;
        const float* r1 = A + static_cast<size_t>(i + 1) * uStride;
        const float* r2 = A + static_cast<size_t>(i + 2) * uStride;
        const float* r3 = A + static_cast<size_t>(i + 3) * uStride;
        auto s0 = hn::Zero(d), s1 = hn::Zero(d), s2 = hn::Zero(d), s3 = hn::Zero(d);
        for (size_t j = 0; j < uStride; j += L) {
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
    for (; i < rowEnd; ++i) {
        const float* r0 = A + static_cast<size_t>(i) * uStride;
        auto s0 = hn::Zero(d);
        for (size_t j = 0; j < uStride; j += L) {
            s0 = hn::MulAdd(hn::LoadU(d, r0 + j), hn::LoadU(d, x + j), s0);
        }
        y[i] = hn::ReduceSum(d, s0);
    }
}

} // namespace HWY_NAMESPACE
} // namespace windsim
HWY_AFTER_NAMESPACE();

#endif // WINDSIM_CORE_SIMD_MATH_INL_H_
