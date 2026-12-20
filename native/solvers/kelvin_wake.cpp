// Portable Google Highway 2D Spectral Deep-Water Kelvin Wake Solver
// Uses split real/imaginary contiguous column-batch SIMD 2D FFT (zero shuffles, full SIMD width!).

#undef HWY_TARGET_INCLUDE
#define HWY_TARGET_INCLUDE "solvers/kelvin_wake.cpp"
#include "hwy/foreach_target.h"
#include "hwy/highway.h"

#include "core/simd_math.hpp"
#include "core/thread_pool.hpp"
#include "solvers/kelvin_wake.hpp"

#include <algorithm>
#include <cmath>
#include <cstring>

HWY_BEFORE_NAMESPACE();
namespace windsim {
namespace HWY_NAMESPACE {

namespace hn = hwy::HWY_NAMESPACE;

// Batch-SIMD 1D radix-2 FFT along columns of an N x N split-complex matrix (row-major).
// Processes `L = Lanes(d)` adjacent columns simultaneously so every load/store is 100% contiguous
// with zero de-interleave shuffles across AVX-512 (16 cols), AVX2 (8 cols), and WASM SIMD128 (4 cols)!
void Fft1DColumnsHwy(
    float* HWY_RESTRICT re,
    float* HWY_RESTRICT im,
    int N,
    const int32_t* HWY_RESTRICT bitRev,
    const float* HWY_RESTRICT twRe,
    const float* HWY_RESTRICT twIm,
    bool inverse
) {
    using D = hn::ScalableTag<float>;
    const D d;
    const int L = static_cast<int>(hn::Lanes(d));
    const float invN = 1.0f / static_cast<float>(N);
    const auto vInvN = hn::Set(d, invN);

    const int nBatches = N / L;
    ParallelRuntime::instance().parallelForRange(0, nBatches, 4, [&](int bBeg, int bEnd) {
        for (int b = bBeg; b < bEnd; ++b) {
            const int x0 = b * L;

            // 1. Bit-reversal permutation across L columns at once
            for (int i = 0; i < N; ++i) {
                const int j = bitRev[i];
                if (j > i) {
                    const size_t oi = static_cast<size_t>(i) * N + x0;
                    const size_t oj = static_cast<size_t>(j) * N + x0;
                    const auto ri = hn::LoadU(d, re + oi);
                    const auto ii = hn::LoadU(d, im + oi);
                    const auto rj = hn::LoadU(d, re + oj);
                    const auto ij = hn::LoadU(d, im + oj);
                    hn::StoreU(rj, d, re + oi);
                    hn::StoreU(ij, d, im + oi);
                    hn::StoreU(ri, d, re + oj);
                    hn::StoreU(ii, d, im + oj);
                }
            }

            // 2. Radix-2 Cooley-Tukey butterfly stages (full SIMD width on every stage!)
            for (int size = 2; size <= N; size <<= 1) {
                const int half = size >> 1;
                for (int start = 0; start < N; start += size) {
                    for (int k = 0; k < half; ++k) {
                        const auto wr = hn::Set(d, twRe[half + k]);
                        const auto wi = hn::Set(d, twIm[half + k]);
                        const size_t oEven = static_cast<size_t>(start + k) * N + x0;
                        const size_t oOdd = static_cast<size_t>(start + k + half) * N + x0;

                        const auto orV = hn::LoadU(d, re + oOdd);
                        const auto oiV = hn::LoadU(d, im + oOdd);
                        const auto tr = hn::MulSub(wr, orV, hn::Mul(wi, oiV));
                        const auto ti = hn::MulAdd(wr, oiV, hn::Mul(wi, orV));

                        const auto er = hn::LoadU(d, re + oEven);
                        const auto ei = hn::LoadU(d, im + oEven);

                        hn::StoreU(hn::Add(er, tr), d, re + oEven);
                        hn::StoreU(hn::Add(ei, ti), d, im + oEven);
                        hn::StoreU(hn::Sub(er, tr), d, re + oOdd);
                        hn::StoreU(hn::Sub(ei, ti), d, im + oOdd);
                    }
                }
            }

            // 3. Inverse scaling
            if (inverse) {
                for (int i = 0; i < N; ++i) {
                    const size_t oi = static_cast<size_t>(i) * N + x0;
                    hn::StoreU(hn::Mul(hn::LoadU(d, re + oi), vInvN), d, re + oi);
                    hn::StoreU(hn::Mul(hn::LoadU(d, im + oi), vInvN), d, im + oi);
                }
            }
        }
    });

    // Scalar tail only if N is not divisible by L (never happens for N = 64/128/256 with L <= 16)
    for (int x = nBatches * L; x < N; ++x) {
        for (int i = 0; i < N; ++i) {
            const int j = bitRev[i];
            if (j > i) {
                std::swap(re[static_cast<size_t>(i) * N + x], re[static_cast<size_t>(j) * N + x]);
                std::swap(im[static_cast<size_t>(i) * N + x], im[static_cast<size_t>(j) * N + x]);
            }
        }
        for (int size = 2; size <= N; size <<= 1) {
            const int half = size >> 1;
            for (int start = 0; start < N; start += size) {
                for (int k = 0; k < half; ++k) {
                    const float wr = twRe[half + k], wi = twIm[half + k];
                    const size_t oE = static_cast<size_t>(start + k) * N + x;
                    const size_t oO = static_cast<size_t>(start + k + half) * N + x;
                    const float orV = re[oO], oiV = im[oO];
                    const float tr = wr * orV - wi * oiV;
                    const float ti = wr * oiV + wi * orV;
                    const float er = re[oE], ei = im[oE];
                    re[oE] = er + tr; im[oE] = ei + ti;
                    re[oO] = er - tr; im[oO] = ei - ti;
                }
            }
        }
        if (inverse) {
            for (int i = 0; i < N; ++i) {
                const size_t oi = static_cast<size_t>(i) * N + x;
                re[oi] *= invN; im[oi] *= invN;
            }
        }
    }
}

} // namespace HWY_NAMESPACE
} // namespace windsim
HWY_AFTER_NAMESPACE();

#if HWY_ONCE

namespace windsim {

HWY_EXPORT(Fft1DColumnsHwy);

static void transposeBlocked(const float* src, float* dst, int N) {
    constexpr int B = 16;
    for (int y0 = 0; y0 < N; y0 += B) {
        const int yMax = std::min(N, y0 + B);
        for (int x0 = 0; x0 < N; x0 += B) {
            const int xMax = std::min(N, x0 + B);
            for (int y = y0; y < yMax; ++y) {
                const size_t sRow = static_cast<size_t>(y) * N;
                for (int x = x0; x < xMax; ++x) {
                    dst[static_cast<size_t>(x) * N + y] = src[sRow + x];
                }
            }
        }
    }
}

void KelvinWakeHwy::setConfig(const KelvinWakeConfig& cfg) {
    config_ = cfg;
    N_ = std::max(16, cfg.gridSize);
    dx_ = static_cast<double>(cfg.domainSize) / static_cast<double>(N_);
    const int N = N_;
    const size_t cells = static_cast<size_t>(N) * N;

    etaHatRe_.assign(cells, 0.0f); etaHatIm_.assign(cells, 0.0f);
    phiHatRe_.assign(cells, 0.0f); phiHatIm_.assign(cells, 0.0f);
    for (int b = 0; b < 3; ++b) {
        sourceBands_[b].assign(cells, 0.0f);
        etaBands_[b].assign(cells, 0.0f);
    }
    etaSurface_.assign(cells, 0.0f);
    etaBandsPacked_.assign(cells * 4, 0.0f);

    tmp0Re_.assign(cells, 0.0f); tmp0Im_.assign(cells, 0.0f);
    tmp1Re_.assign(cells, 0.0f); tmp1Im_.assign(cells, 0.0f);
    transRe_.assign(cells, 0.0f); transIm_.assign(cells, 0.0f);

    // Precompute FFT bit-reversal & twiddle tables
    int bits = 0;
    for (int v = N; v > 1; v >>= 1) bits++;
    bitRev_.resize(static_cast<size_t>(N));
    for (int i = 0; i < N; ++i) {
        int r = 0, x = i;
        for (int b = 0; b < bits; ++b) {
            r = (r << 1) | (x & 1);
            x >>= 1;
        }
        bitRev_[i] = r;
    }
    twFwdRe_.assign(static_cast<size_t>(N), 0.0f);
    twFwdIm_.assign(static_cast<size_t>(N), 0.0f);
    twInvRe_.assign(static_cast<size_t>(N), 0.0f);
    twInvIm_.assign(static_cast<size_t>(N), 0.0f);
    for (int size = 2; size <= N; size <<= 1) {
        const int half = size >> 1;
        const double step = (2.0 * PI_D) / static_cast<double>(size);
        for (int k = 0; k < half; ++k) {
            const double ang = step * k;
            const float c = static_cast<float>(std::cos(ang));
            const float s = static_cast<float>(std::sin(ang));
            twFwdRe_[half + k] = c;
            twFwdIm_[half + k] = -s;
            twInvRe_[half + k] = c;
            twInvIm_[half + k] = s;
        }
    }

    // Precompute spectral wavenumbers, dispersion & depth attenuation
    kArr_.assign(cells, 0.0f);
    omegaArr_.assign(cells, 0.0f);
    kOverWArr_.assign(cells, 0.0f);
    gOverWArr_.assign(cells, 0.0f);
    att0Arr_.assign(cells, 0.0f);
    att1Arr_.assign(cells, 0.0f);
    att2Arr_.assign(cells, 0.0f);
    negIdxArr_.assign(cells, 0);
    cosWdt_.assign(cells, 0.0f);
    sinWdt_.assign(cells, 0.0f);
    dampArr_.assign(cells, 0.0f);
    sEtaArr_.assign(cells, 0.0f);
    sPhiArr_.assign(cells, 0.0f);
    cachedDt_ = -1.0;

    const double dk = (2.0 * PI_D) / static_cast<double>(cfg.domainSize);
    const double kNyq = PI_D / dx_;
    const double kCut = kNyq * static_cast<double>(cfg.kCutoffFrac);
    const double d0 = cfg.depthBands[0], d1 = cfg.depthBands[1], d2 = cfg.depthBands[2];
    const int halfN = N >> 1;

    for (int kyIdx = 0; kyIdx < N; ++kyIdx) {
        const double ky = (kyIdx <= halfN ? kyIdx : kyIdx - N) * dk;
        const int negKyIdx = (N - kyIdx) & (N - 1);
        for (int kxIdx = 0; kxIdx < N; ++kxIdx) {
            const double kx = (kxIdx <= halfN ? kxIdx : kxIdx - N) * dk;
            const int negKxIdx = (N - kxIdx) & (N - 1);
            const int idx = kyIdx * N + kxIdx;
            negIdxArr_[idx] = negKyIdx * N + negKxIdx;

            const double k = std::sqrt(kx * kx + ky * ky);
            const double w = std::sqrt(GRAVITY_D * k);
            kArr_[idx] = static_cast<float>(k);
            omegaArr_[idx] = static_cast<float>(w);
            if (w > 1e-12) {
                kOverWArr_[idx] = static_cast<float>(k / w);
                gOverWArr_[idx] = static_cast<float>(GRAVITY_D / w);
            }

            double filter = 1.0;
            if (k > kCut) {
                const double t = std::min(1.0, (k - kCut) / std::max(1e-5, kNyq - kCut));
                filter = 0.5 * (1.0 + std::cos(PI_D * t));
            }
            att0Arr_[idx] = static_cast<float>(std::exp(-k * d0) * filter);
            att1Arr_[idx] = static_cast<float>(std::exp(-k * d1) * filter);
            att2Arr_[idx] = static_cast<float>(std::exp(-k * d2) * filter);
        }
    }
}

void KelvinWakeHwy::reset() {
    std::fill(etaHatRe_.begin(), etaHatRe_.end(), 0.0f);
    std::fill(etaHatIm_.begin(), etaHatIm_.end(), 0.0f);
    std::fill(phiHatRe_.begin(), phiHatRe_.end(), 0.0f);
    std::fill(phiHatIm_.begin(), phiHatIm_.end(), 0.0f);
    std::fill(etaSurface_.begin(), etaSurface_.end(), 0.0f);
    std::fill(etaBandsPacked_.begin(), etaBandsPacked_.end(), 0.0f);
    for (int b = 0; b < 3; ++b) {
        std::fill(sourceBands_[b].begin(), sourceBands_[b].end(), 0.0f);
        std::fill(etaBands_[b].begin(), etaBands_[b].end(), 0.0f);
    }
}

void KelvinWakeHwy::fft2dSplit(float* re, float* im, bool inverse) {
    const float* twRe = inverse ? twInvRe_.data() : twFwdRe_.data();
    const float* twIm = inverse ? twInvIm_.data() : twFwdIm_.data();

    // 1. Column FFTs in-place (contiguous across L columns!)
    HWY_DYNAMIC_DISPATCH(Fft1DColumnsHwy)(re, im, N_, bitRev_.data(), twRe, twIm, inverse);
    // 2. Cache-blocked transpose -> Row FFTs as contiguous column FFTs -> Transpose back
    transposeBlocked(re, transRe_.data(), N_);
    transposeBlocked(im, transIm_.data(), N_);
    HWY_DYNAMIC_DISPATCH(Fft1DColumnsHwy)(transRe_.data(), transIm_.data(), N_, bitRev_.data(), twRe, twIm, inverse);
    transposeBlocked(transRe_.data(), re, N_);
    transposeBlocked(transIm_.data(), im, N_);
}

void KelvinWakeHwy::transformVerticesOnce(
    const HullMeshData& mesh,
    const RigidBodyStateData& state,
    const MassPropertiesData& massProps,
    const SeaStateData& sea,
    double time
) {
    const Vec3d hullOrigin = getHullOriginWorld(state, massProps);
    const int vertCount = mesh.vertCount;
    if (static_cast<int>(wVerts_.size()) < vertCount * 3) {
        wVerts_.resize(static_cast<size_t>(vertCount) * 3);
        wEta_.resize(static_cast<size_t>(vertCount));
    }
    const double qx = state.quat.x, qy = state.quat.y, qz = state.quat.z, qw = state.quat.w;
    const double r00 = 1.0 - 2.0 * (qy * qy + qz * qz), r01 = 2.0 * (qx * qy - qz * qw), r02 = 2.0 * (qx * qz + qy * qw);
    const double r10 = 2.0 * (qx * qy + qz * qw), r11 = 1.0 - 2.0 * (qx * qx + qz * qz), r12 = 2.0 * (qy * qz - qx * qw);
    const double r20 = 2.0 * (qx * qz - qy * qw), r21 = 2.0 * (qy * qz + qx * qw), r22 = 1.0 - 2.0 * (qx * qx + qy * qy);
    const double ox = hullOrigin.x, oy = hullOrigin.y, oz = hullOrigin.z;
    const float* pos = mesh.positions.data();
    double* wv = wVerts_.data();
    double* we = wEta_.data();

    for (int i = 0; i < vertCount; ++i) {
        const size_t o = static_cast<size_t>(i) * 3;
        const double lx = pos[o], ly = pos[o + 1], lz = pos[o + 2];
        const double wx = ox + r00 * lx + r01 * ly + r02 * lz;
        const double wy = oy + r10 * lx + r11 * ly + r12 * lz;
        const double wz = oz + r20 * lx + r21 * ly + r22 * lz;
        wv[o] = wx; wv[o + 1] = wy; wv[o + 2] = wz;
        we[i] = evalWaterHeight(wx, wy, time, sea);
    }
}

void KelvinWakeHwy::splatFlux(float* grid, double wx, double wy, double fluxM3s) {
    const int N = N_;
    const int mask = N - 1;
    const double invDx = 1.0 / dx_;
    const double density = fluxM3s * invDx * invDx;
    double gx = std::fmod(wx * invDx, static_cast<double>(N));
    double gy = std::fmod(wy * invDx, static_cast<double>(N));
    if (gx < 0.0) gx += N;
    if (gy < 0.0) gy += N;
    if (gx >= N) gx = 0.0;
    if (gy >= N) gy = 0.0;

    const int ix0 = static_cast<int>(gx) & mask;
    const int iy0 = static_cast<int>(gy) & mask;
    const int ix1 = (ix0 + 1) & mask;
    const int iy1 = (iy0 + 1) & mask;
    const double fx = gx - ix0;
    const double fy = gy - iy0;
    const double omx = 1.0 - fx;
    const double omy = 1.0 - fy;

    const int row0 = iy0 * N;
    const int row1 = iy1 * N;
    grid[row0 + ix0] += static_cast<float>(density * omx * omy);
    grid[row0 + ix1] += static_cast<float>(density * fx * omy);
    grid[row1 + ix0] += static_cast<float>(density * omx * fy);
    grid[row1 + ix1] += static_cast<float>(density * fx * fy);
}

double KelvinWakeHwy::sampleGrid(const float* grid, double wx, double wy) const {
    const int N = N_;
    const int mask = N - 1;
    const double invDx = 1.0 / dx_;
    double gx = std::fmod(wx * invDx, static_cast<double>(N));
    double gy = std::fmod(wy * invDx, static_cast<double>(N));
    if (gx < 0.0) gx += N;
    if (gy < 0.0) gy += N;
    if (gx >= N) gx = 0.0;
    if (gy >= N) gy = 0.0;

    const int ix0 = static_cast<int>(gx) & mask;
    const int iy0 = static_cast<int>(gy) & mask;
    const int ix1 = (ix0 + 1) & mask;
    const int iy1 = (iy0 + 1) & mask;
    const double fx = gx - ix0;
    const double fy = gy - iy0;

    const int row0 = iy0 * N;
    const int row1 = iy1 * N;
    const double v00 = grid[row0 + ix0];
    const double v10 = grid[row0 + ix1];
    const double v01 = grid[row1 + ix0];
    const double v11 = grid[row1 + ix1];
    return (v00 * (1.0 - fx) + v10 * fx) * (1.0 - fy) + (v01 * (1.0 - fx) + v11 * fx) * fy;
}

double KelvinWakeHwy::sampleWakeAtDepth(double wx, double wy, double depth) const {
    if (N_ <= 0) return 0.0;
    const double d0 = config_.depthBands[0];
    const double d1 = config_.depthBands[1];
    const double d2 = config_.depthBands[2];
    double w0 = 0.0, w1 = 0.0, w2 = 0.0;
    if (depth <= d0) {
        w0 = 1.0;
    } else if (depth < d1) {
        const double t = (depth - d0) / std::max(1e-5, d1 - d0);
        w0 = 1.0 - t; w1 = t;
    } else if (depth < d2) {
        const double t = (depth - d1) / std::max(1e-5, d2 - d1);
        w1 = 1.0 - t; w2 = t;
    } else {
        w2 = std::exp(-(depth - d2) / std::max(0.5, d2));
    }
    double val = 0.0;
    if (w0 > 1e-6) val += w0 * sampleGrid(etaBands_[0].data(), wx, wy);
    if (w1 > 1e-6) val += w1 * sampleGrid(etaBands_[1].data(), wx, wy);
    if (w2 > 1e-6) val += w2 * sampleGrid(etaBands_[2].data(), wx, wy);
    return val;
}

void KelvinWakeHwy::scatterHullSources(
    const HullMeshData& mesh,
    const RigidBodyStateData& state,
    const MassPropertiesData& massProps,
    const SeaStateData& sea,
    double time
) {
    if (N_ <= 0) return;
    std::fill(sourceBands_[0].begin(), sourceBands_[0].end(), 0.0f);
    std::fill(sourceBands_[1].begin(), sourceBands_[1].end(), 0.0f);
    std::fill(sourceBands_[2].begin(), sourceBands_[2].end(), 0.0f);

    transformVerticesOnce(mesh, state, massProps, sea, time);
    const uint32_t* indices = mesh.indices.data();
    const int triCount = mesh.triCount;
    const double d0 = config_.depthBands[0], d1 = config_.depthBands[1], d2 = config_.depthBands[2];
    const double* wv = wVerts_.data();
    const double* we = wEta_.data();
    float* sb0 = sourceBands_[0].data();
    float* sb1 = sourceBands_[1].data();
    float* sb2 = sourceBands_[2].data();
    const double cgx = state.posCG.x, cgy = state.posCG.y, cgz = state.posCG.z;
    const double vcx = state.velCG.x, vcy = state.velCG.y, vcz = state.velCG.z;
    const double omx = state.omega.x, omy = state.omega.y, omz = state.omega.z;

    for (int t = 0; t < triCount; ++t) {
        const uint32_t i0 = indices[t * 3 + 0];
        const uint32_t i1 = indices[t * 3 + 1];
        const uint32_t i2 = indices[t * 3 + 2];

        const double e0 = we[i0], e1 = we[i1], e2 = we[i2];
        const size_t o0 = static_cast<size_t>(i0) * 3;
        const size_t o1 = static_cast<size_t>(i1) * 3;
        const size_t o2 = static_cast<size_t>(i2) * 3;
        const double w0x = wv[o0], w0y = wv[o0 + 1], w0z = wv[o0 + 2];
        const double w1x = wv[o1], w1y = wv[o1 + 1], w1z = wv[o1 + 2];
        const double w2x = wv[o2], w2y = wv[o2 + 1], w2z = wv[o2 + 2];

        const double h0 = e0 - w0z;
        const double h1 = e1 - w1z;
        const double h2 = e2 - w2z;
        if (h0 <= 0.0 && h1 <= 0.0 && h2 <= 0.0) continue;

        const double subFrac = (h0 > 0.0 && h1 > 0.0 && h2 > 0.0)
            ? 1.0
            : std::max(0.0, std::min(1.0,
                (std::max(0.0, h0) + std::max(0.0, h1) + std::max(0.0, h2)) /
                (std::fabs(h0) + std::fabs(h1) + std::fabs(h2) + 1e-9)));

        const double abx = w1x - w0x, aby = w1y - w0y, abz = w1z - w0z;
        const double acx = w2x - w0x, acy = w2y - w0y, acz = w2z - w0z;
        const double crx = aby * acz - abz * acy;
        const double cry = abz * acx - abx * acz;
        const double crz = abx * acy - aby * acx;
        const double area2 = std::sqrt(crx * crx + cry * cry + crz * crz);
        if (area2 < 1e-10) continue;
        const double wetArea = 0.5 * area2 * subFrac;
        const double invA2 = 1.0 / area2;
        const double nx = crx * invA2, ny = cry * invA2, nz = crz * invA2;

        const double cx = (w0x + w1x + w2x) / 3.0;
        const double cy = (w0y + w1y + w2y) / 3.0;
        const double cz = (w0z + w1z + w2z) / 3.0;
        const double depth = std::max(0.0, (e0 + e1 + e2) / 3.0 - cz);

        const double rx = cx - cgx, ry = cy - cgy, rz = cz - cgz;
        const Vec3d vWater = evalWaterVelocity(cx, cy, time, sea);
        const double vx = vcx + (omy * rz - omz * ry) - vWater.x;
        const double vy = vcy + (omz * rx - omx * rz) - vWater.y;
        const double vz = vcz + (omx * ry - omy * rx) - vWater.z;

        const double flux = (vx * nx + vy * ny + vz * nz) * wetArea;
        double bw0 = 0.0, bw1 = 0.0, bw2 = 0.0;
        if (depth <= d0) {
            bw0 = 1.0;
        } else if (depth < d1) {
            const double f = (depth - d0) / std::max(1e-5, d1 - d0);
            bw0 = 1.0 - f; bw1 = f;
        } else if (depth < d2) {
            const double f = (depth - d1) / std::max(1e-5, d2 - d1);
            bw1 = 1.0 - f; bw2 = f;
        } else {
            bw2 = std::exp(-(depth - d2) / std::max(0.5, d2));
        }

        if (bw0 > 1e-6) splatFlux(sb0, cx, cy, flux * bw0);
        if (bw1 > 1e-6) splatFlux(sb1, cx, cy, flux * bw1);
        if (bw2 > 1e-6) splatFlux(sb2, cx, cy, flux * bw2);
    }
}

void KelvinWakeHwy::stepSpectral(double dt, double shipWorldX, double shipWorldY) {
    if (N_ <= 0) return;
    const int N = N_;
    const int cells = N * N;
    const double L = static_cast<double>(config_.domainSize);

    if (std::fabs(dt - cachedDt_) > 1e-9) {
        cachedDt_ = dt;
        const double visc = static_cast<double>(config_.viscosity);
        for (int i = 1; i < cells; ++i) {
            const double k = kArr_[i];
            const double w = omegaArr_[i];
            const double c = std::cos(w * dt);
            const double s = std::sin(w * dt);
            cosWdt_[i] = static_cast<float>(c);
            sinWdt_[i] = static_cast<float>(s);
            dampArr_[i] = static_cast<float>(std::exp(-2.0 * visc * k * k * dt));
            sEtaArr_[i] = static_cast<float>(s / w);
            sPhiArr_[i] = static_cast<float>((GRAVITY_D * (1.0 - c)) / (w * w));
        }
    }

    // 1. Forward 2D FFT of the 3 real source bands (bands 0 & 1 packed in tmp0, band 2 in tmp1)
    std::memcpy(tmp0Re_.data(), sourceBands_[0].data(), static_cast<size_t>(cells) * sizeof(float));
    std::memcpy(tmp0Im_.data(), sourceBands_[1].data(), static_cast<size_t>(cells) * sizeof(float));
    std::memcpy(tmp1Re_.data(), sourceBands_[2].data(), static_cast<size_t>(cells) * sizeof(float));
    std::fill(tmp1Im_.begin(), tmp1Im_.end(), 0.0f);

    fft2dSplit(tmp0Re_.data(), tmp0Im_.data(), false);
    fft2dSplit(tmp1Re_.data(), tmp1Im_.data(), false);

    // 2. Spectral dispersion step + depth-attenuated source injection
    etaHatRe_[0] = 0.0f; etaHatIm_[0] = 0.0f;
    phiHatRe_[0] = 0.0f; phiHatIm_[0] = 0.0f;

    for (int idx = 1; idx < cells; ++idx) {
        const int ni = negIdxArr_[idx];
        const float zr = tmp0Re_[idx], zi = tmp0Im_[idx];
        const float znr = tmp0Re_[ni], zni = tmp0Im_[ni];

        const float a0 = att0Arr_[idx], a1 = att1Arr_[idx], a2 = att2Arr_[idx];
        const float sr = 0.5f * (zr + znr) * a0 + 0.5f * (zi + zni) * a1 + tmp1Re_[idx] * a2;
        const float si = 0.5f * (zi - zni) * a0 + 0.5f * (znr - zr) * a1 + tmp1Im_[idx] * a2;

        const float c = cosWdt_[idx], s = sinWdt_[idx], damp = dampArr_[idx];
        const float kOverW = kOverWArr_[idx], gOverW = gOverWArr_[idx];
        const float sEta = sEtaArr_[idx], sPhi = sPhiArr_[idx];

        const float e0r = etaHatRe_[idx], e0i = etaHatIm_[idx];
        const float p0r = phiHatRe_[idx], p0i = phiHatIm_[idx];

        etaHatRe_[idx] = (e0r * c + kOverW * p0r * s + sr * sEta) * damp;
        etaHatIm_[idx] = (e0i * c + kOverW * p0i * s + si * sEta) * damp;
        phiHatRe_[idx] = (p0r * c - gOverW * e0r * s - sr * sPhi) * damp;
        phiHatIm_[idx] = (p0i * c - gOverW * e0i * s - si * sPhi) * damp;
    }

    // 3. Ship-centered outer absorbing sponge in physical space
    for (int i = 0; i < cells; ++i) {
        tmp0Re_[i] = etaHatRe_[i] - phiHatIm_[i];
        tmp0Im_[i] = etaHatIm_[i] + phiHatRe_[i];
    }
    fft2dSplit(tmp0Re_.data(), tmp0Im_.data(), true);

    const double halfL = L * 0.5;
    const double rStart = halfL * static_cast<double>(config_.spongeStartFrac);
    const double invSpan = 1.0 / std::max(1e-5, halfL - rStart);
    const double spongeStr = static_cast<double>(config_.spongeStrength);

    for (int iy = 0; iy < N; ++iy) {
        double dy = std::fmod(iy * dx_ - shipWorldY, L);
        if (dy > halfL) dy -= L;
        if (dy < -halfL) dy += L;
        const double ady = std::fabs(dy);
        const int rowOff = iy * N;

        for (int ix = 0; ix < N; ++ix) {
            double dxRel = std::fmod(ix * dx_ - shipWorldX, L);
            if (dxRel > halfL) dxRel -= L;
            if (dxRel < -halfL) dxRel += L;
            const double adx = std::fabs(dxRel);

            const double dist = (adx > ady) ? adx : ady;
            const int idx = rowOff + ix;
            const float rawEta = tmp0Re_[idx];
            const float rawPhi = tmp0Im_[idx];
            float etaVal = std::isfinite(rawEta) ? std::max(-8.0f, std::min(8.0f, rawEta)) : 0.0f;
            float phiVal = std::isfinite(rawPhi) ? std::max(-40.0f, std::min(40.0f, rawPhi)) : 0.0f;

            if (dist > rStart) {
                const double u = std::min(1.0, (dist - rStart) * invSpan);
                const float decay = static_cast<float>(std::exp(-spongeStr * u * u * dt));
                etaVal *= decay;
                phiVal *= decay;
            }
            tmp0Re_[idx] = etaVal;
            tmp0Im_[idx] = phiVal;
            etaSurface_[idx] = etaVal;
        }
    }

    // Forward FFT back to spectral (etaHat, phiHat)
    fft2dSplit(tmp0Re_.data(), tmp0Im_.data(), false);
    for (int idx = 0; idx < cells; ++idx) {
        const int ni = negIdxArr_[idx];
        const float zr = tmp0Re_[idx], zi = tmp0Im_[idx];
        const float znr = tmp0Re_[ni], zni = tmp0Im_[ni];

        etaHatRe_[idx] = 0.5f * (zr + znr);
        etaHatIm_[idx] = 0.5f * (zi - zni);
        phiHatRe_[idx] = 0.5f * (zi + zni);
        phiHatIm_[idx] = 0.5f * (znr - zr);
    }

    // 4. Reconstruct physical depth-attenuated etaBands[0..2] via inverse FFT
    for (int idx = 0; idx < cells; ++idx) {
        const float er = etaHatRe_[idx], ei = etaHatIm_[idx];
        const float a0 = att0Arr_[idx], a1 = att1Arr_[idx], a2 = att2Arr_[idx];
        tmp0Re_[idx] = a0 * er - a1 * ei;
        tmp0Im_[idx] = a0 * ei + a1 * er;
        tmp1Re_[idx] = a2 * er;
        tmp1Im_[idx] = a2 * ei;
    }

    fft2dSplit(tmp0Re_.data(), tmp0Im_.data(), true);
    fft2dSplit(tmp1Re_.data(), tmp1Im_.data(), true);

    float* eb0 = etaBands_[0].data();
    float* eb1 = etaBands_[1].data();
    float* eb2 = etaBands_[2].data();
    float* packed = etaBandsPacked_.data();
    for (int i = 0; i < cells; ++i) {
        const float b0 = tmp0Re_[i];
        const float b1 = tmp0Im_[i];
        const float b2 = tmp1Re_[i];
        eb0[i] = b0;
        eb1[i] = b1;
        eb2[i] = b2;
        const size_t o = static_cast<size_t>(i) * 4;
        packed[o + 0] = b0;
        packed[o + 1] = b1;
        packed[o + 2] = b2;
        packed[o + 3] = etaSurface_[i];
    }
}

WakeFeedbackResult KelvinWakeHwy::gatherWakeForces(
    const HullMeshData& mesh,
    const RigidBodyStateData& state,
    const MassPropertiesData& massProps,
    const SeaStateData& sea,
    double time
) {
    WakeFeedbackResult out;
    if (N_ <= 0) return out;
    transformVerticesOnce(mesh, state, massProps, sea, time);
    const double rhoG = SEAWATER_DENSITY_D * GRAVITY_D;
    const uint32_t* indices = mesh.indices.data();
    const int triCount = mesh.triCount;
    const double* wv = wVerts_.data();
    const double* we = wEta_.data();
    const double cgx = state.posCG.x, cgy = state.posCG.y, cgz = state.posCG.z;

    double fx = 0.0, fy = 0.0, fz = 0.0;
    double tx = 0.0, ty = 0.0, tz = 0.0;

    for (int t = 0; t < triCount; ++t) {
        const uint32_t i0 = indices[t * 3 + 0];
        const uint32_t i1 = indices[t * 3 + 1];
        const uint32_t i2 = indices[t * 3 + 2];

        const double e0 = we[i0], e1 = we[i1], e2 = we[i2];
        const size_t o0 = static_cast<size_t>(i0) * 3;
        const size_t o1 = static_cast<size_t>(i1) * 3;
        const size_t o2 = static_cast<size_t>(i2) * 3;
        const double w0x = wv[o0], w0y = wv[o0 + 1], w0z = wv[o0 + 2];
        const double w1x = wv[o1], w1y = wv[o1 + 1], w1z = wv[o1 + 2];
        const double w2x = wv[o2], w2y = wv[o2 + 1], w2z = wv[o2 + 2];

        const double h0 = e0 - w0z, h1 = e1 - w1z, h2 = e2 - w2z;
        if (h0 <= 0.0 && h1 <= 0.0 && h2 <= 0.0) continue;

        const double subFrac = (h0 > 0.0 && h1 > 0.0 && h2 > 0.0)
            ? 1.0
            : std::max(0.0, std::min(1.0,
                (std::max(0.0, h0) + std::max(0.0, h1) + std::max(0.0, h2)) /
                (std::fabs(h0) + std::fabs(h1) + std::fabs(h2) + 1e-9)));

        const double abx = w1x - w0x, aby = w1y - w0y, abz = w1z - w0z;
        const double acx = w2x - w0x, acy = w2y - w0y, acz = w2z - w0z;
        const double crx = aby * acz - abz * acy;
        const double cry = abz * acx - abx * acz;
        const double crz = abx * acy - aby * acx;
        const double area2 = std::sqrt(crx * crx + cry * cry + crz * crz);
        if (area2 < 1e-10) continue;
        const double wetArea = 0.5 * area2 * subFrac;
        const double invA2 = 1.0 / area2;
        const double nx = crx * invA2, ny = cry * invA2, nz = crz * invA2;

        const double cx = (w0x + w1x + w2x) / 3.0;
        const double cy = (w0y + w1y + w2y) / 3.0;
        const double cz = (w0z + w1z + w2z) / 3.0;
        const double depth = std::max(0.0, (e0 + e1 + e2) / 3.0 - cz);

        const double etaAtt = sampleWakeAtDepth(cx, cy, depth);
        const double fMag = -rhoG * etaAtt * wetArea;
        const double dfx = fMag * nx, dfy = fMag * ny, dfz = fMag * nz;
        const double rx = cx - cgx, ry = cy - cgy, rz = cz - cgz;

        fx += dfx; fy += dfy; fz += dfz;
        tx += ry * dfz - rz * dfy;
        ty += rz * dfx - rx * dfz;
        tz += rx * dfy - ry * dfx;
    }

    float maxH = 0.0f;
    for (float v : etaSurface_) {
        float a = std::fabs(v);
        if (a > maxH) maxH = a;
    }
    out.waveForceWorld = {fx, fy, fz};
    out.waveTorqueWorld = {tx, ty, tz};
    out.maxWakeHeight = maxH;
    return out;
}

} // namespace windsim

#endif // HWY_ONCE
