#pragma once

#include <algorithm>
#include <chrono>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstring>
#include <string>
#include <vector>

namespace windsim_bem {

static constexpr float INV_4PI = 0.07957747154594767f;
static constexpr float TWO_INV_4PI = 0.15915494309189535f;
static constexpr float INV_2SQRTPI = 0.28209479177387814f;
static constexpr float PI_F = 3.14159265358979323846f;
static constexpr float HALF_PI_F = 1.57079632679489661923f;

struct KuttaEdge {
    float pAx, pAy, pAz;
    float pBx, pBy, pBz;
    float wDx, wDy, wDz;
    float core;
    int32_t panelL;
    int32_t panelR;
};

struct BemCase {
    std::string name;
    int32_t N = 0;
    int32_t Npad = 0;
    int32_t K = 0;
    float waterZ = 0.0f;
    float wakeLen = 0.0f;

    std::vector<float> v0x, v0y, v0z;
    std::vector<float> v1x, v1y, v1z;
    std::vector<float> v2x, v2y, v2z;
    std::vector<float> cx, cy, cz;
    std::vector<float> nx, ny, nz;
    std::vector<float> area, area4, sqrtArea, sigma;
    std::vector<float> warmPhi, refPhi;
    std::vector<KuttaEdge> kutta;
};

inline bool loadCase(const std::string& path, const std::string& name, BemCase& c) {
    FILE* f = std::fopen(path.c_str(), "rb");
    if (!f) {
        std::fprintf(stderr, "Failed to open %s\n", path.c_str());
        return false;
    }
    c.name = name;
    if (std::fread(&c.N, sizeof(int32_t), 1, f) != 1 ||
        std::fread(&c.K, sizeof(int32_t), 1, f) != 1 ||
        std::fread(&c.waterZ, sizeof(float), 1, f) != 1 ||
        std::fread(&c.wakeLen, sizeof(float), 1, f) != 1) {
        std::fclose(f);
        return false;
    }

    // Pad rows to multiple of 16 floats (64 bytes) for clean AVX2/AVX-512/WASM128/NEON loads
    c.Npad = (c.N + 15) & ~15;
    auto alloc = [&](std::vector<float>& v) { v.assign(static_cast<size_t>(c.Npad), 0.0f); };
    alloc(c.v0x); alloc(c.v0y); alloc(c.v0z);
    alloc(c.v1x); alloc(c.v1y); alloc(c.v1z);
    alloc(c.v2x); alloc(c.v2y); alloc(c.v2z);
    alloc(c.cx);  alloc(c.cy);  alloc(c.cz);
    alloc(c.nx);  alloc(c.ny);  alloc(c.nz);
    alloc(c.area); alloc(c.area4); alloc(c.sqrtArea); alloc(c.sigma);
    alloc(c.warmPhi); alloc(c.refPhi);

    for (int i = 0; i < c.N; ++i) {
        float buf[19];
        if (std::fread(buf, sizeof(float), 19, f) != 19) {
            std::fclose(f);
            return false;
        }
        c.v0x[i] = buf[0];  c.v0y[i] = buf[1];  c.v0z[i] = buf[2];
        c.v1x[i] = buf[3];  c.v1y[i] = buf[4];  c.v1z[i] = buf[5];
        c.v2x[i] = buf[6];  c.v2y[i] = buf[7];  c.v2z[i] = buf[8];
        c.cx[i]  = buf[9];  c.cy[i]  = buf[10]; c.cz[i]  = buf[11];
        c.nx[i]  = buf[12]; c.ny[i]  = buf[13]; c.nz[i]  = buf[14];
        c.area[i] = buf[15];
        c.area4[i] = buf[15] * INV_4PI;
        c.sqrtArea[i] = std::sqrt(buf[15]);
        c.sigma[i] = buf[16];
        c.warmPhi[i] = buf[17];
        c.refPhi[i] = buf[18];
    }
    // Fill padding lanes with far-away dummy coords so SIMD lanes never NaN or trigger near-field
    for (int i = c.N; i < c.Npad; ++i) {
        c.cx[i] = 1e5f; c.cy[i] = 1e5f; c.cz[i] = -1e5f;
        c.v0x[i] = 1e5f; c.v1x[i] = 1e5f + 1.0f; c.v2x[i] = 1e5f;
        c.area[i] = 0.0f; c.area4[i] = 0.0f; c.sigma[i] = 0.0f;
    }

    c.kutta.resize(static_cast<size_t>(c.K));
    for (int w = 0; w < c.K; ++w) {
        float fb[11];
        int32_t ib[2];
        if (std::fread(fb, sizeof(float), 11, f) != 11 ||
            std::fread(ib, sizeof(int32_t), 2, f) != 2) {
            std::fclose(f);
            return false;
        }
        c.kutta[w] = { fb[0], fb[1], fb[2], fb[3], fb[4], fb[5], fb[6], fb[7], fb[8], fb[9], ib[0], ib[1] };
    }
    std::fclose(f);
    return true;
}

inline float triSolidAngleScalar(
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
    return std::atan2(num, den) * TWO_INV_4PI;
}

inline float triSourceScalar(
    float px, float py, float pz,
    float v0x, float v0y, float v0z,
    float v1x, float v1y, float v1z,
    float v2x, float v2y, float v2z,
    float d2, float area, float area4, float sqrtA
) {
    if (d2 > 4.8f * area) return area4 / std::sqrt(d2);
    float m0x = 0.5f * (v0x + v1x) - px, m0y = 0.5f * (v0y + v1y) - py, m0z = 0.5f * (v0z + v1z) - pz;
    float m1x = 0.5f * (v1x + v2x) - px, m1y = 0.5f * (v1y + v2y) - py, m1z = 0.5f * (v1z + v2z) - pz;
    float m2x = 0.5f * (v2x + v0x) - px, m2y = 0.5f * (v2y + v0y) - py, m2z = 0.5f * (v2z + v0z) - pz;
    float eps = 1e-4f * sqrtA + 1e-6f;
    float r0 = std::sqrt(m0x * m0x + m0y * m0y + m0z * m0z) + eps;
    float r1 = std::sqrt(m1x * m1x + m1y * m1y + m1z * m1z) + eps;
    float r2 = std::sqrt(m2x * m2x + m2y * m2y + m2z * m2z) + eps;
    return (area4 * (1.0f / 3.0f)) * (1.0f / r0 + 1.0f / r1 + 1.0f / r2);
}

inline void matvecScalar(const float* A, const float* x, float* y, int N, int stride) {
    for (int i = 0; i < N; ++i) {
        const float* row = A + static_cast<size_t>(i) * stride;
        float s = 0.0f;
        for (int j = 0; j < N; ++j) s += row[j] * x[j];
        y[i] = s;
    }
}

struct BiCGWorkspace {
    std::vector<float> invD, r, rHat, p, v, s, t, y, z;
    void ensure(int stride) {
        if (static_cast<int>(invD.size()) < stride) {
            invD.assign(stride, 0.0f); r.assign(stride, 0.0f); rHat.assign(stride, 0.0f);
            p.assign(stride, 0.0f); v.assign(stride, 0.0f); s.assign(stride, 0.0f);
            t.assign(stride, 0.0f); y.assign(stride, 0.0f); z.assign(stride, 0.0f);
        }
    }
};

template <typename MatVecFn>
inline int solveBiCGSTAB(
    const float* A, const float* b, float* x, int N, int stride,
    int maxIter, double relTol, BiCGWorkspace& ws, MatVecFn&& mv
) {
    ws.ensure(stride);
    auto& invD = ws.invD; auto& r = ws.r; auto& rHat = ws.rHat;
    auto& p = ws.p; auto& v = ws.v; auto& s = ws.s;
    auto& t = ws.t; auto& y = ws.y; auto& z = ws.z;

    for (int i = 0; i < N; ++i) {
        float d = A[static_cast<size_t>(i) * stride + i];
        invD[i] = std::fabs(d) > 1e-6f ? 1.0f / d : 1.0f;
    }
    for (int i = N; i < stride; ++i) { x[i] = 0.0f; y[i] = 0.0f; z[i] = 0.0f; }

    auto dot = [&](const float* u, const float* w) {
        double acc = 0.0;
        for (int i = 0; i < N; ++i) acc += static_cast<double>(u[i]) * static_cast<double>(w[i]);
        return acc;
    };

    mv(x, v.data());
    double bNormSq = 0.0, rNormSq = 0.0;
    for (int i = 0; i < N; ++i) {
        float ri = b[i] - v[i];
        r[i] = ri; rHat[i] = ri;
        bNormSq += static_cast<double>(b[i]) * b[i];
        rNormSq += static_cast<double>(ri) * ri;
    }
    double tolSq = std::max(1e-12, relTol * relTol * bNormSq);
    if (rNormSq <= tolSq) return 0;

    double rhoPrev = 1.0, alpha = 1.0, omega = 1.0;
    int iters = 0;
    for (int iter = 0; iter < maxIter; ++iter) {
        iters++;
        double rho = dot(rHat.data(), r.data());
        if (std::fabs(rho) < 1e-24) break;
        if (iter == 0) {
            std::memcpy(p.data(), r.data(), static_cast<size_t>(N) * sizeof(float));
        } else {
            float beta = static_cast<float>((rho / rhoPrev) * (alpha / omega));
            float omF = static_cast<float>(omega);
            for (int i = 0; i < N; ++i) p[i] = r[i] + beta * (p[i] - omF * v[i]);
        }
        for (int i = 0; i < N; ++i) y[i] = invD[i] * p[i];
        mv(y.data(), v.data());

        double rHatDotV = dot(rHat.data(), v.data());
        if (std::fabs(rHatDotV) < 1e-24) break;
        alpha = rho / rHatDotV;
        float alF = static_cast<float>(alpha);

        double sNormSq = 0.0;
        for (int i = 0; i < N; ++i) {
            float si = r[i] - alF * v[i];
            s[i] = si;
            sNormSq += static_cast<double>(si) * si;
        }
        if (sNormSq <= tolSq) {
            for (int i = 0; i < N; ++i) x[i] += alF * y[i];
            break;
        }
        for (int i = 0; i < N; ++i) z[i] = invD[i] * s[i];
        mv(z.data(), t.data());

        double tDotT = dot(t.data(), t.data());
        if (tDotT < 1e-24) {
            for (int i = 0; i < N; ++i) x[i] += alF * y[i];
            break;
        }
        omega = dot(t.data(), s.data()) / tDotT;
        float omF = static_cast<float>(omega);

        rNormSq = 0.0;
        for (int i = 0; i < N; ++i) {
            x[i] += alF * y[i] + omF * z[i];
            float ri = s[i] - omF * t[i];
            r[i] = ri;
            rNormSq += static_cast<double>(ri) * ri;
        }
        if (rNormSq <= tolSq || std::fabs(omega) < 1e-18) break;
        rhoPrev = rho;
    }
    return iters;
}

inline double phiRelErrPct(const float* phi, const std::vector<float>& ref, int N) {
    double num = 0.0, den = 0.0;
    for (int i = 0; i < N; ++i) {
        double d = static_cast<double>(phi[i]) - static_cast<double>(ref[i]);
        num += d * d;
        den += static_cast<double>(ref[i]) * static_cast<double>(ref[i]);
    }
    return 100.0 * std::sqrt(num / std::max(1e-12, den));
}

} // namespace windsim_bem
