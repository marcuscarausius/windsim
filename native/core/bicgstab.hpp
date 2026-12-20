#pragma once

#include <algorithm>
#include <cmath>
#include <cstring>
#include <vector>

namespace windsim {

struct BiCGWorkspace {
    std::vector<float> invD, r, rHat, p, v, s, t, y, z;

    void ensure(int stride) {
        if (static_cast<int>(invD.size()) < stride) {
            invD.assign(static_cast<size_t>(stride), 0.0f);
            r.assign(static_cast<size_t>(stride), 0.0f);
            rHat.assign(static_cast<size_t>(stride), 0.0f);
            p.assign(static_cast<size_t>(stride), 0.0f);
            v.assign(static_cast<size_t>(stride), 0.0f);
            s.assign(static_cast<size_t>(stride), 0.0f);
            t.assign(static_cast<size_t>(stride), 0.0f);
            y.assign(static_cast<size_t>(stride), 0.0f);
            z.assign(static_cast<size_t>(stride), 0.0f);
        }
    }
};

// Diagonal-preconditioned BiCGSTAB matching panelHydroCpu.ts (relTol = 1e-5).
// Matrix A has row stride `stride` (padded to multiple of 16 floats).
template <typename MatVecFn>
inline int solveBiCGSTAB(
    const float* A,
    const float* b,
    float* x,
    int N,
    int stride,
    int maxIter,
    double relTol,
    BiCGWorkspace& ws,
    MatVecFn&& mv
) {
    if (N <= 0) return 0;
    ws.ensure(stride);
    auto& invD = ws.invD;
    auto& r = ws.r;
    auto& rHat = ws.rHat;
    auto& p = ws.p;
    auto& v = ws.v;
    auto& s = ws.s;
    auto& t = ws.t;
    auto& y = ws.y;
    auto& z = ws.z;

    for (int i = 0; i < N; ++i) {
        float d = A[static_cast<size_t>(i) * stride + i];
        invD[i] = std::fabs(d) > 1e-6f ? 1.0f / d : 1.0f;
    }
    for (int i = N; i < stride; ++i) {
        x[i] = 0.0f;
        y[i] = 0.0f;
        z[i] = 0.0f;
    }

    auto dot = [&](const float* u, const float* w) {
        double acc = 0.0;
        for (int i = 0; i < N; ++i) {
            acc += static_cast<double>(u[i]) * static_cast<double>(w[i]);
        }
        return acc;
    };

    mv(x, v.data());
    double bNormSq = 0.0, rNormSq = 0.0;
    for (int i = 0; i < N; ++i) {
        float ri = b[i] - v[i];
        r[i] = ri;
        rHat[i] = ri;
        bNormSq += static_cast<double>(b[i]) * static_cast<double>(b[i]);
        rNormSq += static_cast<double>(ri) * static_cast<double>(ri);
    }
    const double tolSq = std::max(1e-12, relTol * relTol * bNormSq);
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
            for (int i = 0; i < N; ++i) {
                p[i] = r[i] + beta * (p[i] - omF * v[i]);
            }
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
            sNormSq += static_cast<double>(si) * static_cast<double>(si);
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
            rNormSq += static_cast<double>(ri) * static_cast<double>(ri);
        }
        if (rNormSq <= tolSq || std::fabs(omega) < 1e-18) break;
        rhoPrev = rho;
    }
    return iters;
}

} // namespace windsim
