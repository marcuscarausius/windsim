// WindSim Native C++ 3D Hull BEM Benchmark — Hardcoded x86 AVX2 / AVX-512 Intrinsics Baseline
// Serves as the ground-truth x86 SIMD reference before porting to portable Google Highway (hwy).

#include "bem_case.hpp"
#include <immintrin.h>
#ifdef _OPENMP
#include <omp.h>
#endif

using namespace windsim_bem;

static inline __m256 atan2_avx2(__m256 y, __m256 x) {
    const __m256 signMask = _mm256_set1_ps(-0.0f);
    const __m256 absMask = _mm256_castsi256_ps(_mm256_set1_epi32(0x7fffffff));
    const __m256 ax = _mm256_and_ps(x, absMask);
    const __m256 ay = _mm256_and_ps(y, absMask);
    const __m256 mn = _mm256_min_ps(ax, ay);
    const __m256 mx = _mm256_max_ps(_mm256_max_ps(ax, ay), _mm256_set1_ps(1e-30f));
    const __m256 t = _mm256_div_ps(mn, mx);
    const __m256 t2 = _mm256_mul_ps(t, t);

    // Hastings / Abramowitz-Stegun minimax odd polynomial on [0, 1] (~1.5e-6 rad max err)
    __m256 r = _mm256_set1_ps(-0.01172120f);
    r = _mm256_fmadd_ps(r, t2, _mm256_set1_ps(0.05265332f));
    r = _mm256_fmadd_ps(r, t2, _mm256_set1_ps(-0.11643287f));
    r = _mm256_fmadd_ps(r, t2, _mm256_set1_ps(0.19354346f));
    r = _mm256_fmadd_ps(r, t2, _mm256_set1_ps(-0.33262347f));
    r = _mm256_fmadd_ps(r, t2, _mm256_set1_ps(0.99997726f));
    r = _mm256_mul_ps(r, t);

    __m256 gtMask = _mm256_cmp_ps(ay, ax, _CMP_GT_OQ);
    r = _mm256_blendv_ps(r, _mm256_sub_ps(_mm256_set1_ps(HALF_PI_F), r), gtMask);
    __m256 xNeg = _mm256_cmp_ps(x, _mm256_setzero_ps(), _CMP_LT_OQ);
    r = _mm256_blendv_ps(r, _mm256_sub_ps(_mm256_set1_ps(PI_F), r), xNeg);
    return _mm256_or_ps(r, _mm256_and_ps(y, signMask));
}

static inline __m256 rsqrt_nr_avx2(__m256 x) {
    __m256 r = _mm256_rsqrt_ps(x);
    __m256 half = _mm256_set1_ps(0.5f);
    __m256 three = _mm256_set1_ps(3.0f);
    return _mm256_mul_ps(_mm256_mul_ps(half, r), _mm256_fnmadd_ps(x, _mm256_mul_ps(r, r), three));
}

static inline float hsum256(__m256 v) {
    __m128 lo = _mm256_castps256_ps128(v);
    __m128 hi = _mm256_extractf128_ps(v, 1);
    __m128 s = _mm_add_ps(lo, hi);
    __m128 shuf = _mm_movehdup_ps(s);
    s = _mm_add_ps(s, shuf);
    shuf = _mm_movehl_ps(shuf, s);
    s = _mm_add_ss(s, shuf);
    return _mm_cvtss_f32(s);
}

#ifdef __AVX512F__
static inline __m512 atan2_avx512(__m512 y, __m512 x) {
    const __m512i signMaskI = _mm512_set1_epi32(0x80000000);
    const __m512i absMaskI = _mm512_set1_epi32(0x7fffffff);
    const __m512 ax = _mm512_castsi512_ps(_mm512_and_si512(_mm512_castps_si512(x), absMaskI));
    const __m512 ay = _mm512_castsi512_ps(_mm512_and_si512(_mm512_castps_si512(y), absMaskI));
    const __m512 mn = _mm512_min_ps(ax, ay);
    const __m512 mx = _mm512_max_ps(_mm512_max_ps(ax, ay), _mm512_set1_ps(1e-30f));
    const __m512 t = _mm512_div_ps(mn, mx);
    const __m512 t2 = _mm512_mul_ps(t, t);

    __m512 r = _mm512_set1_ps(-0.01172120f);
    r = _mm512_fmadd_ps(r, t2, _mm512_set1_ps(0.05265332f));
    r = _mm512_fmadd_ps(r, t2, _mm512_set1_ps(-0.11643287f));
    r = _mm512_fmadd_ps(r, t2, _mm512_set1_ps(0.19354346f));
    r = _mm512_fmadd_ps(r, t2, _mm512_set1_ps(-0.33262347f));
    r = _mm512_fmadd_ps(r, t2, _mm512_set1_ps(0.99997726f));
    r = _mm512_mul_ps(r, t);

    __mmask16 gtMask = _mm512_cmp_ps_mask(ay, ax, _CMP_GT_OQ);
    r = _mm512_mask_sub_ps(r, gtMask, _mm512_set1_ps(HALF_PI_F), r);
    __mmask16 xNeg = _mm512_cmp_ps_mask(x, _mm512_setzero_ps(), _CMP_LT_OQ);
    r = _mm512_mask_sub_ps(r, xNeg, _mm512_set1_ps(PI_F), r);
    __m512i ySign = _mm512_and_si512(_mm512_castps_si512(y), signMaskI);
    return _mm512_castsi512_ps(_mm512_or_si512(_mm512_castps_si512(r), ySign));
}

static inline __m512 rsqrt_nr_avx512(__m512 x) {
    __m512 r = _mm512_rsqrt14_ps(x);
    __m512 half = _mm512_set1_ps(0.5f);
    __m512 three = _mm512_set1_ps(3.0f);
    return _mm512_mul_ps(_mm512_mul_ps(half, r), _mm512_fnmadd_ps(x, _mm512_mul_ps(r, r), three));
}
#endif

static inline __m256 wakeTriAvx2(
    __m256 px, __m256 py, __m256 pz,
    __m256 x0, __m256 y0, __m256 z0,
    __m256 x1, __m256 y1, __m256 z1,
    __m256 x2, __m256 y2, __m256 z2,
    __m256 vc2, __m256 vc3h
) {
    __m256 ax = _mm256_sub_ps(x0, px), ay = _mm256_sub_ps(y0, py), az = _mm256_sub_ps(z0, pz);
    __m256 bx = _mm256_sub_ps(x1, px), by = _mm256_sub_ps(y1, py), bz = _mm256_sub_ps(z1, pz);
    __m256 cx = _mm256_sub_ps(x2, px), cy = _mm256_sub_ps(y2, py), cz = _mm256_sub_ps(z2, pz);
    __m256 la = _mm256_sqrt_ps(_mm256_fmadd_ps(ax, ax, _mm256_fmadd_ps(ay, ay, _mm256_fmadd_ps(az, az, vc2))));
    __m256 lb = _mm256_sqrt_ps(_mm256_fmadd_ps(bx, bx, _mm256_fmadd_ps(by, by, _mm256_fmadd_ps(bz, bz, vc2))));
    __m256 lc = _mm256_sqrt_ps(_mm256_fmadd_ps(cx, cx, _mm256_fmadd_ps(cy, cy, _mm256_fmadd_ps(cz, cz, vc2))));
    __m256 num = _mm256_fmadd_ps(ax, _mm256_fmsub_ps(by, cz, _mm256_mul_ps(bz, cy)),
                 _mm256_fmadd_ps(ay, _mm256_fmsub_ps(bz, cx, _mm256_mul_ps(bx, cz)),
                 _mm256_mul_ps(az, _mm256_fmsub_ps(bx, cy, _mm256_mul_ps(by, cx)))));
    __m256 ab = _mm256_fmadd_ps(ax, bx, _mm256_fmadd_ps(ay, by, _mm256_mul_ps(az, bz)));
    __m256 bc = _mm256_fmadd_ps(bx, cx, _mm256_fmadd_ps(by, cy, _mm256_mul_ps(bz, cz)));
    __m256 ca = _mm256_fmadd_ps(cx, ax, _mm256_fmadd_ps(cy, ay, _mm256_mul_ps(cz, az)));
    __m256 den = _mm256_fmadd_ps(_mm256_mul_ps(la, lb), lc,
                 _mm256_fmadd_ps(ab, lc, _mm256_fmadd_ps(bc, la, _mm256_fmadd_ps(ca, lb, vc3h))));
    return _mm256_mul_ps(atan2_avx2(num, den), _mm256_set1_ps(TWO_INV_4PI));
}

static void foldKuttaAvx2(const BemCase& c, float* A, bool useOmp) {
    const int N = c.N, stride = c.Npad;
    const float twoWZ = 2.0f * c.waterZ;
    #pragma omp parallel for schedule(static) if(useOmp)
    for (int i0 = 0; i0 < N; i0 += 8) {
        __m256 px = _mm256_loadu_ps(&c.cx[i0]);
        __m256 py = _mm256_loadu_ps(&c.cy[i0]);
        __m256 pz = _mm256_loadu_ps(&c.cz[i0]);
        int lanes = std::min(8, N - i0);
        for (int w = 0; w < c.K; ++w) {
            const KuttaEdge& ke = c.kutta[w];
            float c2 = ke.core * ke.core;
            float c3h = c2 * ke.core * 0.5f;
            __m256 vc2 = _mm256_set1_ps(c2), vc3h = _mm256_set1_ps(c3h);
            __m256 pAx = _mm256_set1_ps(ke.pAx), pAy = _mm256_set1_ps(ke.pAy), pAz = _mm256_set1_ps(ke.pAz);
            __m256 pBx = _mm256_set1_ps(ke.pBx), pBy = _mm256_set1_ps(ke.pBy), pBz = _mm256_set1_ps(ke.pBz);
            __m256 pAFx = _mm256_set1_ps(ke.pAx + ke.wDx * c.wakeLen);
            __m256 pAFy = _mm256_set1_ps(ke.pAy + ke.wDy * c.wakeLen);
            __m256 pAFz = _mm256_set1_ps(ke.pAz + ke.wDz * c.wakeLen);
            __m256 pBFx = _mm256_set1_ps(ke.pBx + ke.wDx * c.wakeLen);
            __m256 pBFy = _mm256_set1_ps(ke.pBy + ke.wDy * c.wakeLen);
            __m256 pBFz = _mm256_set1_ps(ke.pBz + ke.wDz * c.wakeLen);
            __m256 mpAz = _mm256_set1_ps(twoWZ - ke.pAz), mpBz = _mm256_set1_ps(twoWZ - ke.pBz);
            __m256 mpAFz = _mm256_set1_ps(twoWZ - (ke.pAz + ke.wDz * c.wakeLen));
            __m256 mpBFz = _mm256_set1_ps(twoWZ - (ke.pBz + ke.wDz * c.wakeLen));

            __m256 ciw = _mm256_add_ps(
                _mm256_add_ps(
                    wakeTriAvx2(px, py, pz, pAx, pAy, pAz, pBx, pBy, pBz, pBFx, pBFy, pBFz, vc2, vc3h),
                    wakeTriAvx2(px, py, pz, pAx, pAy, pAz, pBFx, pBFy, pBFz, pAFx, pAFy, pAFz, vc2, vc3h)),
                _mm256_add_ps(
                    wakeTriAvx2(px, py, pz, pBx, pBy, mpBz, pAx, pAy, mpAz, pAFx, pAFy, mpAFz, vc2, vc3h),
                    wakeTriAvx2(px, py, pz, pBx, pBy, mpBz, pAFx, pAFy, mpAFz, pBFx, pBFy, mpBFz, vc2, vc3h)));
            alignas(32) float tmp[8];
            _mm256_store_ps(tmp, ciw);
            for (int k = 0; k < lanes; ++k) {
                A[static_cast<size_t>(i0 + k) * stride + ke.panelL] += tmp[k];
                A[static_cast<size_t>(i0 + k) * stride + ke.panelR] -= tmp[k];
            }
        }
    }
}

static void assembleScalarExact(const BemCase& c, float* A, float* rhs, bool useOmp) {
    const int N = c.N, stride = c.Npad;
    const float twoWZ = 2.0f * c.waterZ;
    #pragma omp parallel for schedule(static) if(useOmp)
    for (int i = 0; i < N; ++i) {
        float px = c.cx[i], py = c.cy[i], pz = c.cz[i];
        float pzMir = twoWZ - pz;
        float* rowA = A + static_cast<size_t>(i) * stride;
        double bi = 0.0;
        for (int j = 0; j < N; ++j) {
            float cij, bij;
            float dx = px - c.cx[j], dy = py - c.cy[j];
            float dxy2 = dx * dx + dy * dy;
            if (i == j) {
                cij = 0.5f;
                bij = c.sqrtArea[j] * INV_2SQRTPI;
            } else {
                float dz = pz - c.cz[j];
                cij = triSolidAngleScalar(px, py, pz, c.v0x[j], c.v0y[j], c.v0z[j], c.v1x[j], c.v1y[j], c.v1z[j], c.v2x[j], c.v2y[j], c.v2z[j]);
                bij = triSourceScalar(px, py, pz, c.v0x[j], c.v0y[j], c.v0z[j], c.v1x[j], c.v1y[j], c.v1z[j], c.v2x[j], c.v2y[j], c.v2z[j], dxy2 + dz * dz, c.area[j], c.area4[j], c.sqrtArea[j]);
            }
            float mv0z = twoWZ - c.v0z[j], mv1z = twoWZ - c.v2z[j], mv2z = twoWZ - c.v1z[j];
            float dzM = c.cz[j] - pzMir;
            cij += triSolidAngleScalar(px, py, pz, c.v0x[j], c.v0y[j], mv0z, c.v2x[j], c.v2y[j], mv1z, c.v1x[j], c.v1y[j], mv2z);
            bij += triSourceScalar(px, py, pz, c.v0x[j], c.v0y[j], mv0z, c.v2x[j], c.v2y[j], mv1z, c.v1x[j], c.v1y[j], mv2z, dxy2 + dzM * dzM, c.area[j], c.area4[j], c.sqrtArea[j]);
            rowA[j] = cij;
            bi -= static_cast<double>(bij) * static_cast<double>(c.sigma[j]);
        }
        for (int j = N; j < stride; ++j) rowA[j] = 0.0f;
        rhs[i] = static_cast<float>(bi);
    }
    foldKuttaAvx2(c, A, useOmp);
}

static void assembleAvx2Exact(const BemCase& c, float* A, float* rhs, bool useOmp) {
    const int N = c.N, stride = c.Npad;
    const float twoWZ = 2.0f * c.waterZ;
    const __m256 vTwoInv4Pi = _mm256_set1_ps(TWO_INV_4PI);
    const __m256 v48 = _mm256_set1_ps(4.8f);
    const __m256 vTiny = _mm256_set1_ps(1e-8f);

    #pragma omp parallel for schedule(static) if(useOmp)
    for (int i = 0; i < N; ++i) {
        const float px = c.cx[i], py = c.cy[i], pz = c.cz[i];
        const __m256 vpx = _mm256_set1_ps(px), vpy = _mm256_set1_ps(py), vpz = _mm256_set1_ps(pz);
        const __m256 vpzMir = _mm256_set1_ps(twoWZ - pz);
        float* rowA = A + static_cast<size_t>(i) * stride;
        __m256 biAcc = _mm256_setzero_ps();
        int nearBody[256], nearMir[256];
        int nbBody = 0, nbMir = 0;

        for (int j = 0; j < stride; j += 8) {
            __m256 v0x = _mm256_loadu_ps(&c.v0x[j]), v0y = _mm256_loadu_ps(&c.v0y[j]), v0z = _mm256_loadu_ps(&c.v0z[j]);
            __m256 v1x = _mm256_loadu_ps(&c.v1x[j]), v1y = _mm256_loadu_ps(&c.v1y[j]), v1z = _mm256_loadu_ps(&c.v1z[j]);
            __m256 v2x = _mm256_loadu_ps(&c.v2x[j]), v2y = _mm256_loadu_ps(&c.v2y[j]), v2z = _mm256_loadu_ps(&c.v2z[j]);
            __m256 cxj = _mm256_loadu_ps(&c.cx[j]),  cyj = _mm256_loadu_ps(&c.cy[j]),  czj = _mm256_loadu_ps(&c.cz[j]);
            __m256 aj  = _mm256_loadu_ps(&c.area[j]), a4j = _mm256_loadu_ps(&c.area4[j]), sig = _mm256_loadu_ps(&c.sigma[j]);

            __m256 ax = _mm256_sub_ps(v0x, vpx), ay = _mm256_sub_ps(v0y, vpy);
            __m256 bx = _mm256_sub_ps(v1x, vpx), by = _mm256_sub_ps(v1y, vpy);
            __m256 cx = _mm256_sub_ps(v2x, vpx), cy = _mm256_sub_ps(v2y, vpy);
            __m256 axy2 = _mm256_fmadd_ps(ax, ax, _mm256_mul_ps(ay, ay));
            __m256 bxy2 = _mm256_fmadd_ps(bx, bx, _mm256_mul_ps(by, by));
            __m256 cxy2 = _mm256_fmadd_ps(cx, cx, _mm256_mul_ps(cy, cy));
            __m256 abxy = _mm256_fmadd_ps(ax, bx, _mm256_mul_ps(ay, by));
            __m256 bcxy = _mm256_fmadd_ps(bx, cx, _mm256_mul_ps(by, cy));
            __m256 caxy = _mm256_fmadd_ps(cx, ax, _mm256_mul_ps(cy, ay));

            __m256 az = _mm256_sub_ps(v0z, vpz), bz = _mm256_sub_ps(v1z, vpz), cz = _mm256_sub_ps(v2z, vpz);
            __m256 la = _mm256_sqrt_ps(_mm256_fmadd_ps(az, az, axy2));
            __m256 lb = _mm256_sqrt_ps(_mm256_fmadd_ps(bz, bz, bxy2));
            __m256 lc = _mm256_sqrt_ps(_mm256_fmadd_ps(cz, cz, cxy2));
            __m256 num = _mm256_fmadd_ps(ax, _mm256_fmsub_ps(by, cz, _mm256_mul_ps(bz, cy)),
                         _mm256_fmadd_ps(ay, _mm256_fmsub_ps(bz, cx, _mm256_mul_ps(bx, cz)),
                         _mm256_mul_ps(az, _mm256_fmsub_ps(bx, cy, _mm256_mul_ps(by, cx)))));
            __m256 den = _mm256_fmadd_ps(_mm256_mul_ps(la, lb), lc,
                         _mm256_fmadd_ps(_mm256_fmadd_ps(az, bz, abxy), lc,
                         _mm256_fmadd_ps(_mm256_fmadd_ps(bz, cz, bcxy), la,
                         _mm256_mul_ps(_mm256_fmadd_ps(cz, az, caxy), lb))));
            __m256 cij = _mm256_mul_ps(atan2_avx2(num, den), vTwoInv4Pi);

            __m256 maz = _mm256_sub_ps(vpzMir, v0z), mbz = _mm256_sub_ps(vpzMir, v2z), mcz = _mm256_sub_ps(vpzMir, v1z);
            __m256 mla = _mm256_sqrt_ps(_mm256_fmadd_ps(maz, maz, axy2));
            __m256 mlb = _mm256_sqrt_ps(_mm256_fmadd_ps(mbz, mbz, cxy2));
            __m256 mlc = _mm256_sqrt_ps(_mm256_fmadd_ps(mcz, mcz, bxy2));
            __m256 mnum = _mm256_fmadd_ps(ax, _mm256_fmsub_ps(cy, mcz, _mm256_mul_ps(mbz, by)),
                          _mm256_fmadd_ps(ay, _mm256_fmsub_ps(mbz, bx, _mm256_mul_ps(cx, mcz)),
                          _mm256_mul_ps(maz, _mm256_fmsub_ps(cx, by, _mm256_mul_ps(cy, bx)))));
            __m256 mden = _mm256_fmadd_ps(_mm256_mul_ps(mla, mlb), mlc,
                          _mm256_fmadd_ps(_mm256_fmadd_ps(maz, mbz, caxy), mlc,
                          _mm256_fmadd_ps(_mm256_fmadd_ps(mbz, mcz, bcxy), mla,
                          _mm256_mul_ps(_mm256_fmadd_ps(mcz, maz, abxy), mlb))));
            cij = _mm256_add_ps(cij, _mm256_mul_ps(atan2_avx2(mnum, mden), vTwoInv4Pi));
            _mm256_storeu_ps(rowA + j, cij);

            __m256 dx = _mm256_sub_ps(vpx, cxj), dy = _mm256_sub_ps(vpy, cyj);
            __m256 dxy2 = _mm256_fmadd_ps(dx, dx, _mm256_mul_ps(dy, dy));
            __m256 dz = _mm256_sub_ps(vpz, czj), dzM = _mm256_sub_ps(czj, vpzMir);
            __m256 d2 = _mm256_fmadd_ps(dz, dz, dxy2), d2M = _mm256_fmadd_ps(dzM, dzM, dxy2);
            __m256 thr = _mm256_mul_ps(v48, aj);
            __m256 invD = rsqrt_nr_avx2(_mm256_max_ps(d2, vTiny));
            __m256 invDM = rsqrt_nr_avx2(_mm256_max_ps(d2M, vTiny));
            __m256 bij = _mm256_mul_ps(a4j, _mm256_add_ps(invD, invDM));
            int mB = _mm256_movemask_ps(_mm256_cmp_ps(d2, thr, _CMP_LE_OQ));
            int mM = _mm256_movemask_ps(_mm256_cmp_ps(d2M, thr, _CMP_LE_OQ));
            if (mB || mM) {
                __m256 keepB = _mm256_cmp_ps(d2, thr, _CMP_GT_OQ);
                __m256 keepM = _mm256_cmp_ps(d2M, thr, _CMP_GT_OQ);
                bij = _mm256_mul_ps(a4j, _mm256_add_ps(_mm256_and_ps(invD, keepB), _mm256_and_ps(invDM, keepM)));
                while (mB) { int lane = _tzcnt_u32(mB); mB &= mB - 1; if (j + lane < N && nbBody < 256) nearBody[nbBody++] = j + lane; }
                while (mM) { int lane = _tzcnt_u32(mM); mM &= mM - 1; if (j + lane < N && nbMir < 256) nearMir[nbMir++] = j + lane; }
            }
            biAcc = _mm256_fnmadd_ps(bij, sig, biAcc);
        }
        float bi = hsum256(biAcc);
        {
            float mv0z = twoWZ - c.v0z[i], mv1z = twoWZ - c.v2z[i], mv2z = twoWZ - c.v1z[i];
            rowA[i] = 0.5f + triSolidAngleScalar(px, py, pz, c.v0x[i], c.v0y[i], mv0z, c.v2x[i], c.v2y[i], mv1z, c.v1x[i], c.v1y[i], mv2z);
        }
        for (int k = 0; k < nbBody; ++k) {
            int j = nearBody[k];
            float b = (j == i) ? (c.sqrtArea[j] * INV_2SQRTPI) : triSourceScalar(px, py, pz, c.v0x[j], c.v0y[j], c.v0z[j], c.v1x[j], c.v1y[j], c.v1z[j], c.v2x[j], c.v2y[j], c.v2z[j], 0.0f, c.area[j], c.area4[j], c.sqrtArea[j]);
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
    foldKuttaAvx2(c, A, useOmp);
}

#ifdef __AVX512F__
static void assembleAvx512Exact(const BemCase& c, float* A, float* rhs, bool useOmp) {
    const int N = c.N, stride = c.Npad;
    const float twoWZ = 2.0f * c.waterZ;
    const __m512 vTwoInv4Pi = _mm512_set1_ps(TWO_INV_4PI);
    const __m512 v48 = _mm512_set1_ps(4.8f);
    const __m512 vTiny = _mm512_set1_ps(1e-8f);

    #pragma omp parallel for schedule(static) if(useOmp)
    for (int i = 0; i < N; ++i) {
        const float px = c.cx[i], py = c.cy[i], pz = c.cz[i];
        const __m512 vpx = _mm512_set1_ps(px), vpy = _mm512_set1_ps(py), vpz = _mm512_set1_ps(pz);
        const __m512 vpzMir = _mm512_set1_ps(twoWZ - pz);
        float* rowA = A + static_cast<size_t>(i) * stride;
        __m512 biAcc = _mm512_setzero_ps();
        int nearBody[256], nearMir[256];
        int nbBody = 0, nbMir = 0;

        for (int j = 0; j < stride; j += 16) {
            __m512 v0x = _mm512_loadu_ps(&c.v0x[j]), v0y = _mm512_loadu_ps(&c.v0y[j]), v0z = _mm512_loadu_ps(&c.v0z[j]);
            __m512 v1x = _mm512_loadu_ps(&c.v1x[j]), v1y = _mm512_loadu_ps(&c.v1y[j]), v1z = _mm512_loadu_ps(&c.v1z[j]);
            __m512 v2x = _mm512_loadu_ps(&c.v2x[j]), v2y = _mm512_loadu_ps(&c.v2y[j]), v2z = _mm512_loadu_ps(&c.v2z[j]);
            __m512 cxj = _mm512_loadu_ps(&c.cx[j]),  cyj = _mm512_loadu_ps(&c.cy[j]),  czj = _mm512_loadu_ps(&c.cz[j]);
            __m512 aj  = _mm512_loadu_ps(&c.area[j]), a4j = _mm512_loadu_ps(&c.area4[j]), sig = _mm512_loadu_ps(&c.sigma[j]);

            __m512 ax = _mm512_sub_ps(v0x, vpx), ay = _mm512_sub_ps(v0y, vpy);
            __m512 bx = _mm512_sub_ps(v1x, vpx), by = _mm512_sub_ps(v1y, vpy);
            __m512 cx = _mm512_sub_ps(v2x, vpx), cy = _mm512_sub_ps(v2y, vpy);
            __m512 axy2 = _mm512_fmadd_ps(ax, ax, _mm512_mul_ps(ay, ay));
            __m512 bxy2 = _mm512_fmadd_ps(bx, bx, _mm512_mul_ps(by, by));
            __m512 cxy2 = _mm512_fmadd_ps(cx, cx, _mm512_mul_ps(cy, cy));
            __m512 abxy = _mm512_fmadd_ps(ax, bx, _mm512_mul_ps(ay, by));
            __m512 bcxy = _mm512_fmadd_ps(bx, cx, _mm512_mul_ps(by, cy));
            __m512 caxy = _mm512_fmadd_ps(cx, ax, _mm512_mul_ps(cy, ay));

            __m512 az = _mm512_sub_ps(v0z, vpz), bz = _mm512_sub_ps(v1z, vpz), cz = _mm512_sub_ps(v2z, vpz);
            __m512 la = _mm512_sqrt_ps(_mm512_fmadd_ps(az, az, axy2));
            __m512 lb = _mm512_sqrt_ps(_mm512_fmadd_ps(bz, bz, bxy2));
            __m512 lc = _mm512_sqrt_ps(_mm512_fmadd_ps(cz, cz, cxy2));
            __m512 num = _mm512_fmadd_ps(ax, _mm512_fmsub_ps(by, cz, _mm512_mul_ps(bz, cy)),
                         _mm512_fmadd_ps(ay, _mm512_fmsub_ps(bz, cx, _mm512_mul_ps(bx, cz)),
                         _mm512_mul_ps(az, _mm512_fmsub_ps(bx, cy, _mm512_mul_ps(by, cx)))));
            __m512 den = _mm512_fmadd_ps(_mm512_mul_ps(la, lb), lc,
                         _mm512_fmadd_ps(_mm512_fmadd_ps(az, bz, abxy), lc,
                         _mm512_fmadd_ps(_mm512_fmadd_ps(bz, cz, bcxy), la,
                         _mm512_mul_ps(_mm512_fmadd_ps(cz, az, caxy), lb))));
            __m512 cij = _mm512_mul_ps(atan2_avx512(num, den), vTwoInv4Pi);

            __m512 maz = _mm512_sub_ps(vpzMir, v0z), mbz = _mm512_sub_ps(vpzMir, v2z), mcz = _mm512_sub_ps(vpzMir, v1z);
            __m512 mla = _mm512_sqrt_ps(_mm512_fmadd_ps(maz, maz, axy2));
            __m512 mlb = _mm512_sqrt_ps(_mm512_fmadd_ps(mbz, mbz, cxy2));
            __m512 mlc = _mm512_sqrt_ps(_mm512_fmadd_ps(mcz, mcz, bxy2));
            __m512 mnum = _mm512_fmadd_ps(ax, _mm512_fmsub_ps(cy, mcz, _mm512_mul_ps(mbz, by)),
                          _mm512_fmadd_ps(ay, _mm512_fmsub_ps(mbz, bx, _mm512_mul_ps(cx, mcz)),
                          _mm512_mul_ps(maz, _mm512_fmsub_ps(cx, by, _mm512_mul_ps(cy, bx)))));
            __m512 mden = _mm512_fmadd_ps(_mm512_mul_ps(mla, mlb), mlc,
                          _mm512_fmadd_ps(_mm512_fmadd_ps(maz, mbz, caxy), mlc,
                          _mm512_fmadd_ps(_mm512_fmadd_ps(mbz, mcz, bcxy), mla,
                          _mm512_mul_ps(_mm512_fmadd_ps(mcz, maz, abxy), mlb))));
            cij = _mm512_add_ps(cij, _mm512_mul_ps(atan2_avx512(mnum, mden), vTwoInv4Pi));
            _mm512_storeu_ps(rowA + j, cij);

            __m512 dx = _mm512_sub_ps(vpx, cxj), dy = _mm512_sub_ps(vpy, cyj);
            __m512 dxy2 = _mm512_fmadd_ps(dx, dx, _mm512_mul_ps(dy, dy));
            __m512 dz = _mm512_sub_ps(vpz, czj), dzM = _mm512_sub_ps(czj, vpzMir);
            __m512 d2 = _mm512_fmadd_ps(dz, dz, dxy2), d2M = _mm512_fmadd_ps(dzM, dzM, dxy2);
            __m512 thr = _mm512_mul_ps(v48, aj);
            __m512 invD = rsqrt_nr_avx512(_mm512_max_ps(d2, vTiny));
            __m512 invDM = rsqrt_nr_avx512(_mm512_max_ps(d2M, vTiny));
            __mmask16 keepB = _mm512_cmp_ps_mask(d2, thr, _CMP_GT_OQ);
            __mmask16 keepM = _mm512_cmp_ps_mask(d2M, thr, _CMP_GT_OQ);
            __m512 bij = _mm512_mul_ps(a4j, _mm512_add_ps(_mm512_maskz_mov_ps(keepB, invD), _mm512_maskz_mov_ps(keepM, invDM)));
            uint32_t mB = (~static_cast<uint32_t>(keepB)) & 0xFFFFu;
            uint32_t mM = (~static_cast<uint32_t>(keepM)) & 0xFFFFu;
            while (mB) { int lane = _tzcnt_u32(mB); mB &= mB - 1; if (j + lane < N && nbBody < 256) nearBody[nbBody++] = j + lane; }
            while (mM) { int lane = _tzcnt_u32(mM); mM &= mM - 1; if (j + lane < N && nbMir < 256) nearMir[nbMir++] = j + lane; }
            biAcc = _mm512_fnmadd_ps(bij, sig, biAcc);
        }
        float bi = _mm512_reduce_add_ps(biAcc);
        {
            float mv0z = twoWZ - c.v0z[i], mv1z = twoWZ - c.v2z[i], mv2z = twoWZ - c.v1z[i];
            rowA[i] = 0.5f + triSolidAngleScalar(px, py, pz, c.v0x[i], c.v0y[i], mv0z, c.v2x[i], c.v2y[i], mv1z, c.v1x[i], c.v1y[i], mv2z);
        }
        for (int k = 0; k < nbBody; ++k) {
            int j = nearBody[k];
            float b = (j == i) ? (c.sqrtArea[j] * INV_2SQRTPI) : triSourceScalar(px, py, pz, c.v0x[j], c.v0y[j], c.v0z[j], c.v1x[j], c.v1y[j], c.v1z[j], c.v2x[j], c.v2y[j], c.v2z[j], 0.0f, c.area[j], c.area4[j], c.sqrtArea[j]);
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
    foldKuttaAvx2(c, A, useOmp);
}
#endif

static void matvecAvx2Blocked4(const float* A, const float* x, float* y, int N, int stride, bool useOmp) {
    int n4 = N & ~3;
    #pragma omp parallel for schedule(static) if(useOmp)
    for (int i = 0; i < n4; i += 4) {
        const float* r0 = A + static_cast<size_t>(i + 0) * stride;
        const float* r1 = A + static_cast<size_t>(i + 1) * stride;
        const float* r2 = A + static_cast<size_t>(i + 2) * stride;
        const float* r3 = A + static_cast<size_t>(i + 3) * stride;
        __m256 s0 = _mm256_setzero_ps(), s1 = _mm256_setzero_ps(), s2 = _mm256_setzero_ps(), s3 = _mm256_setzero_ps();
        for (int j = 0; j < stride; j += 8) {
            __m256 vx = _mm256_loadu_ps(x + j);
            s0 = _mm256_fmadd_ps(_mm256_loadu_ps(r0 + j), vx, s0);
            s1 = _mm256_fmadd_ps(_mm256_loadu_ps(r1 + j), vx, s1);
            s2 = _mm256_fmadd_ps(_mm256_loadu_ps(r2 + j), vx, s2);
            s3 = _mm256_fmadd_ps(_mm256_loadu_ps(r3 + j), vx, s3);
        }
        y[i + 0] = hsum256(s0); y[i + 1] = hsum256(s1); y[i + 2] = hsum256(s2); y[i + 3] = hsum256(s3);
    }
    for (int i = n4; i < N; ++i) {
        const float* r0 = A + static_cast<size_t>(i) * stride;
        __m256 s0 = _mm256_setzero_ps();
        for (int j = 0; j < stride; j += 8) s0 = _mm256_fmadd_ps(_mm256_loadu_ps(r0 + j), _mm256_loadu_ps(x + j), s0);
        y[i] = hsum256(s0);
    }
}

#ifdef __AVX512F__
static void matvecAvx512Blocked4(const float* A, const float* x, float* y, int N, int stride, bool useOmp) {
    int n4 = N & ~3;
    #pragma omp parallel for schedule(static) if(useOmp)
    for (int i = 0; i < n4; i += 4) {
        const float* r0 = A + static_cast<size_t>(i + 0) * stride;
        const float* r1 = A + static_cast<size_t>(i + 1) * stride;
        const float* r2 = A + static_cast<size_t>(i + 2) * stride;
        const float* r3 = A + static_cast<size_t>(i + 3) * stride;
        __m512 s0 = _mm512_setzero_ps(), s1 = _mm512_setzero_ps(), s2 = _mm512_setzero_ps(), s3 = _mm512_setzero_ps();
        for (int j = 0; j < stride; j += 16) {
            __m512 vx = _mm512_loadu_ps(x + j);
            s0 = _mm512_fmadd_ps(_mm512_loadu_ps(r0 + j), vx, s0);
            s1 = _mm512_fmadd_ps(_mm512_loadu_ps(r1 + j), vx, s1);
            s2 = _mm512_fmadd_ps(_mm512_loadu_ps(r2 + j), vx, s2);
            s3 = _mm512_fmadd_ps(_mm512_loadu_ps(r3 + j), vx, s3);
        }
        y[i + 0] = _mm512_reduce_add_ps(s0); y[i + 1] = _mm512_reduce_add_ps(s1);
        y[i + 2] = _mm512_reduce_add_ps(s2); y[i + 3] = _mm512_reduce_add_ps(s3);
    }
    for (int i = n4; i < N; ++i) {
        const float* r0 = A + static_cast<size_t>(i) * stride;
        __m512 s0 = _mm512_setzero_ps();
        for (int j = 0; j < stride; j += 16) s0 = _mm512_fmadd_ps(_mm512_loadu_ps(r0 + j), _mm512_loadu_ps(x + j), s0);
        y[i] = _mm512_reduce_add_ps(s0);
    }
}
#endif

int main(int argc, char** argv) {
    const std::string dir = (argc > 1) ? std::string(argv[1]) : "native/bem/data";
    const char* names[] = { "cutter", "frigate", "sloop", "catamaran" };

#ifdef __AVX512F__
    std::printf("=== NATIVE C++ HARDCODED INTRINSICS (/O2 /arch:AVX512 + OpenMP) ===\n\n");
#else
    std::printf("=== NATIVE C++ HARDCODED INTRINSICS (/O2 /arch:AVX2 + OpenMP) ===\n\n");
#endif

    BiCGWorkspace ws;
    for (const char* name : names) {
        BemCase c;
        if (!loadCase(dir + "/bem_" + name + ".bin", name, c)) continue;
        std::vector<float> A(static_cast<size_t>(c.N) * c.Npad, 0.0f);
        std::vector<float> rhs(c.Npad, 0.0f), phi(c.Npad, 0.0f);

        std::printf("VESSEL: %-10s (N=%4d, K=%2d)\n", name, c.N, c.K);
        std::printf("%-42s %9s %9s %9s %6s %10s\n", "Kernel", "Total(ms)", "Asm(ms)", "Solve(ms)", "Iters", "PhiErr%");
        std::printf("---------------------------------------------------------------------------------------\n");

        auto bench = [&](const char* label, int mode, int threads, int runs) {
#ifdef _OPENMP
            omp_set_num_threads(threads);
#endif
            bool useOmp = (threads > 1);
            auto runOnce = [&](double& asmMs, double& slvMs, int& iters) {
                std::memcpy(phi.data(), c.warmPhi.data(), static_cast<size_t>(c.Npad) * sizeof(float));
                auto t0 = std::chrono::high_resolution_clock::now();
                if (mode == 0) assembleScalarExact(c, A.data(), rhs.data(), useOmp);
                else if (mode == 1) assembleAvx2Exact(c, A.data(), rhs.data(), useOmp);
#ifdef __AVX512F__
                else if (mode == 2) assembleAvx512Exact(c, A.data(), rhs.data(), useOmp);
#endif
                auto t1 = std::chrono::high_resolution_clock::now();
                iters = solveBiCGSTAB(A.data(), rhs.data(), phi.data(), c.N, c.Npad, 14, 1e-5, ws,
                    [&](const float* in, float* out) {
                        if (mode == 0) matvecScalar(A.data(), in, out, c.N, c.Npad);
#ifdef __AVX512F__
                        else if (mode == 2) matvecAvx512Blocked4(A.data(), in, out, c.N, c.Npad, useOmp);
#endif
                        else matvecAvx2Blocked4(A.data(), in, out, c.N, c.Npad, useOmp);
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
            std::printf("%-42s %9.2f %9.2f %9.2f %6d %9.4f%%\n",
                label, sumA + sumS, sumA, sumS, it, phiRelErrPct(phi.data(), c.refPhi, c.N));
        };

        bench("Scalar Exact (1T, std::atan2)",          0, 1, 10);
        bench("AVX2 Exact (1T, 8-wide atan2 + FMA)",    1, 1, 25);
#ifdef __AVX512F__
        bench("AVX-512 Exact (1T, 16-wide atan2 + FMA)",2, 1, 30);
#endif
        bench("AVX2 Exact (4T OpenMP)",                 1, 4, 25);
        bench("AVX2 Exact (8T OpenMP)",                 1, 8, 30);
#ifdef __AVX512F__
        bench("AVX-512 Exact (4T OpenMP)",              2, 4, 30);
        bench("AVX-512 Exact (8T OpenMP)",              2, 8, 30);
#endif
        std::printf("\n");
    }
    return 0;
}
