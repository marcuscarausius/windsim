#include "weather/cubed_sphere.hpp"

#include <algorithm>
#include <cmath>
#include <limits>

namespace windsim {
namespace weather {

static constexpr double QUARTER_PI_D = PI_D * 0.25;

void faceAlphaBetaToUnitVec(int f, double alpha, double beta, double& x, double& y, double& z) {
    const double u = std::tan(alpha);
    const double v = std::tan(beta);
    switch (f) {
        case 0: x = 1.0; y = u; z = v; break;
        case 1: x = -u; y = 1.0; z = v; break;
        case 2: x = -1.0; y = -u; z = v; break;
        case 3: x = u; y = -1.0; z = v; break;
        case 4: x = -v; y = u; z = 1.0; break;
        default: x = v; y = u; z = -1.0; break;
    }
    const double invLen = 1.0 / std::sqrt(x * x + y * y + z * z);
    x *= invLen;
    y *= invLen;
    z *= invLen;
}

FaceCoords unitVecToFaceCoords(double x, double y, double z, int N) {
    const double ax = std::abs(x);
    const double ay = std::abs(y);
    const double az = std::abs(z);

    int face = 0;
    double u = 0.0;
    double v = 0.0;
    if (ax >= ay && ax >= az) {
        if (x >= 0.0) {
            face = 0; u = y / x; v = z / x;
        } else {
            face = 2; u = y / x; v = -z / x;
        }
    } else if (ay >= ax && ay >= az) {
        if (y >= 0.0) {
            face = 1; u = -x / y; v = z / y;
        } else {
            face = 3; u = -x / y; v = -z / y;
        }
    } else {
        if (z >= 0.0) {
            face = 4; u = y / z; v = -x / z;
        } else {
            face = 5; u = -y / z; v = -x / z;
        }
    }

    const double alpha = std::atan(u);
    const double beta = std::atan(v);
    const double fi = ((alpha / QUARTER_PI_D) * 0.5 + 0.5) * static_cast<double>(N);
    const double fj = ((beta / QUARTER_PI_D) * 0.5 + 0.5) * static_cast<double>(N);
    const int i = std::max(0, std::min(N - 1, static_cast<int>(std::floor(fi))));
    const int j = std::max(0, std::min(N - 1, static_cast<int>(std::floor(fj))));
    return {face, fi, fj, i, j};
}

int unitVecToCellIndex(double x, double y, double z, int N) {
    const FaceCoords fc = unitVecToFaceCoords(x, y, z, N);
    return (fc.face * N + fc.j) * N + fc.i;
}

int resolveFaceTap(int face, int ix, int jy, int N) {
    if (ix >= 0 && ix < N && jy >= 0 && jy < N) {
        return (face * N + jy) * N + ix;
    }
    const double nF = static_cast<double>(N);
    const double alpha = (((static_cast<double>(ix) + 0.5) / nF) * 2.0 - 1.0) * QUARTER_PI_D;
    const double beta = (((static_cast<double>(jy) + 0.5) / nF) * 2.0 - 1.0) * QUARTER_PI_D;
    double dx, dy, dz;
    faceAlphaBetaToUnitVec(face, alpha, beta, dx, dy, dz);
    return unitVecToCellIndex(dx, dy, dz, N);
}

BilinearTap lookupBilinear(double x, double y, double z, int N) {
    const FaceCoords fs = unitVecToFaceCoords(x, y, z, N);
    const double sx = fs.fi - 0.5;
    const double sy = fs.fj - 0.5;
    const int i0 = static_cast<int>(std::floor(sx));
    const int j0 = static_cast<int>(std::floor(sy));
    const float wx = static_cast<float>(std::max(0.0, std::min(1.0, sx - static_cast<double>(i0))));
    const float wy = static_cast<float>(std::max(0.0, std::min(1.0, sy - static_cast<double>(j0))));
    return {
        resolveFaceTap(fs.face, i0, j0, N),
        resolveFaceTap(fs.face, i0 + 1, j0, N),
        resolveFaceTap(fs.face, i0, j0 + 1, N),
        resolveFaceTap(fs.face, i0 + 1, j0 + 1, N),
        wx,
        wy
    };
}

namespace {

inline double sphericalTriangleArea(const Vec3d& a, const Vec3d& b, const Vec3d& c) {
    const double bxC0 = b.y * c.z - b.z * c.y;
    const double bxC1 = b.z * c.x - b.x * c.z;
    const double bxC2 = b.x * c.y - b.y * c.x;
    const double num = a.x * bxC0 + a.y * bxC1 + a.z * bxC2;
    const double ab = a.x * b.x + a.y * b.y + a.z * b.z;
    const double bc = b.x * c.x + b.y * c.y + b.z * c.z;
    const double ca = c.x * a.x + c.y * a.y + c.z * a.z;
    return 2.0 * std::atan2(num, 1.0 + ab + bc + ca);
}

inline Vec3d cornerUnitVec(int f, int ic, int jc, int N) {
    const double alpha = ((static_cast<double>(ic) / static_cast<double>(N)) * 2.0 - 1.0) * QUARTER_PI_D;
    const double beta = ((static_cast<double>(jc) / static_cast<double>(N)) * 2.0 - 1.0) * QUARTER_PI_D;
    double x, y, z;
    faceAlphaBetaToUnitVec(f, alpha, beta, x, y, z);
    return {x, y, z};
}

inline Vec3d cellCenterUnitVec(int f, int i, int j, int N) {
    const double alpha = (((static_cast<double>(i) + 0.5) / static_cast<double>(N)) * 2.0 - 1.0) * QUARTER_PI_D;
    const double beta = (((static_cast<double>(j) + 0.5) / static_cast<double>(N)) * 2.0 - 1.0) * QUARTER_PI_D;
    double x, y, z;
    faceAlphaBetaToUnitVec(f, alpha, beta, x, y, z);
    return {x, y, z};
}

} // namespace

CubedSphereGridHwy buildCubedSphereGridHwy(int N, double radiusM) {
    CubedSphereGridHwy g;
    g.N = N;
    g.numCells = NUM_FACES * N * N;
    // +16 guard floats so interior tail LoadU(c+N) is always in-bounds;
    // avoid 4KB-page aliasing across levels (e.g. C64=24576*4=24*4096, C96=55296*4=54*4096)
    int stride = pad16(g.numCells) + 16;
    const int modPageFloats = stride & 1023;
    if (modPageFloats < 64 || modPageFloats > 960) {
        stride += 112; // +448 bytes (7 cache lines, coprime to 64-set L1D)
    }
    g.cellStride = stride;
    g.radiusM = radiusM;

    const size_t S = static_cast<size_t>(g.cellStride);
    const size_t S4 = S * 4u;

    g.rx.assign(S, 1.0f);
    g.ry.assign(S, 0.0f);
    g.rz.assign(S, 0.0f);
    g.area.assign(S, 1.0f);
    g.invArea.assign(S, 1.0f);
    g.eastX.assign(S, 0.0f);
    g.eastY.assign(S, 1.0f);
    g.eastZ.assign(S, 0.0f);
    g.northX.assign(S, 0.0f);
    g.northY.assign(S, 0.0f);
    g.northZ.assign(S, 1.0f);
    g.sinLat.assign(S, 0.0f);
    g.cosLat.assign(S, 1.0f);
    g.latRad.assign(S, 0.0f);
    g.lonRad.assign(S, 0.0f);

    g.wGradX.assign(S4, 0.0f);
    g.wGradY.assign(S4, 0.0f);
    g.wGradZ.assign(S4, 0.0f);
    g.wLap.assign(S4, 0.0f);

    g.nx.assign(S4, 0.0f);
    g.ny.assign(S4, 0.0f);
    g.nz.assign(S4, 0.0f);
    g.edgeLen.assign(S4, 0.0f);
    g.mx.assign(S4, 1.0f);
    g.my.assign(S4, 0.0f);
    g.mz.assign(S4, 0.0f);
    g.invDistCenter.assign(S4, 1.0f);
    g.ex.assign(S4, 0.0f);
    g.ey.assign(S4, 0.0f);
    g.ez.assign(S4, 0.0f);
    g.cosNO.assign(S4, 1.0f);
    g.drmX.assign(S4, 0.0f);
    g.drmY.assign(S4, 0.0f);
    g.drmZ.assign(S4, 0.0f);
    g.nrmX.assign(S4, 0.0f);
    g.nrmY.assign(S4, 0.0f);
    g.nrmZ.assign(S4, 0.0f);
    g.sCM_x.assign(S4, 0.0f);
    g.sCM_y.assign(S4, 0.0f);
    g.sCM_z.assign(S4, 0.0f);
    g.sNM_x.assign(S4, 0.0f);
    g.sNM_y.assign(S4, 0.0f);
    g.sNM_z.assign(S4, 0.0f);
    g.sNC_x.assign(S4, 0.0f);
    g.sNC_y.assign(S4, 0.0f);
    g.sNC_z.assign(S4, 0.0f);

    g.neighborIdx.assign(static_cast<size_t>(g.numCells) * 4u, 0);
    g.neighborRevDir.assign(static_cast<size_t>(g.numCells) * 4u, 0);
    g.perimeterCells.reserve(static_cast<size_t>(NUM_FACES * std::max(1, 4 * N - 4)));

    std::vector<Vec3d> centers(static_cast<size_t>(g.numCells));
    const double R2 = radiusM * radiusM;

    // Pass 1: cell centers, areas, lat/lon, East/North basis vectors, perimeter list
    for (int f = 0; f < NUM_FACES; ++f) {
        for (int j = 0; j < N; ++j) {
            for (int i = 0; i < N; ++i) {
                const int c = (f * N + j) * N + i;
                if (i == 0 || i == N - 1 || j == 0 || j == N - 1) {
                    g.perimeterCells.push_back(c);
                }

                const Vec3d r = cellCenterUnitVec(f, i, j, N);
                centers[c] = r;

                const Vec3d c00 = cornerUnitVec(f, i, j, N);
                const Vec3d c10 = cornerUnitVec(f, i + 1, j, N);
                const Vec3d c11 = cornerUnitVec(f, i + 1, j + 1, N);
                const Vec3d c01 = cornerUnitVec(f, i, j + 1, N);
                const double solidAngle =
                    sphericalTriangleArea(c00, c10, c11) +
                    sphericalTriangleArea(c00, c11, c01);
                const double area = solidAngle * R2;

                const double sinLat = std::max(-1.0, std::min(1.0, r.z));
                const double cosLat = std::sqrt(std::max(1e-8, 1.0 - sinLat * sinLat));
                const double lat = std::asin(sinLat);
                const double lon = std::atan2(r.y, r.x);

                const double rhoXY = std::hypot(r.x, r.y);
                double ex, ey, ez;
                if (rhoXY > 1e-8) {
                    ex = -r.y / rhoXY;
                    ey = r.x / rhoXY;
                    ez = 0.0;
                } else {
                    ex = 0.0; ey = 1.0; ez = 0.0;
                }
                const double nx = r.y * ez - r.z * ey;
                const double ny = r.z * ex - r.x * ez;
                const double nz = r.x * ey - r.y * ex;
                const double nInv = 1.0 / std::sqrt(nx * nx + ny * ny + nz * nz);

                g.rx[c] = static_cast<float>(r.x);
                g.ry[c] = static_cast<float>(r.y);
                g.rz[c] = static_cast<float>(r.z);
                g.area[c] = static_cast<float>(area);
                g.invArea[c] = static_cast<float>(1.0 / area);
                g.eastX[c] = static_cast<float>(ex);
                g.eastY[c] = static_cast<float>(ey);
                g.eastZ[c] = static_cast<float>(ez);
                g.northX[c] = static_cast<float>(nx * nInv);
                g.northY[c] = static_cast<float>(ny * nInv);
                g.northZ[c] = static_cast<float>(nz * nInv);
                g.sinLat[c] = static_cast<float>(sinLat);
                g.cosLat[c] = static_cast<float>(cosLat);
                g.latRad[c] = static_cast<float>(lat);
                g.lonRad[c] = static_cast<float>(lon);
            }
        }
    }

    // Pass 2: 4-edge connectivity, symmetric edge geometry, precomputed transport vectors & WLS gradients
    static constexpr int diArr[4] = {1, -1, 0, 0};
    static constexpr int djArr[4] = {0, 0, 1, -1};
    double minDxM = std::numeric_limits<double>::infinity();

    for (int f = 0; f < NUM_FACES; ++f) {
        for (int j = 0; j < N; ++j) {
            for (int i = 0; i < N; ++i) {
                const int c = (f * N + j) * N + i;
                const Vec3d r = centers[c];

                const Vec3d c00 = cornerUnitVec(f, i, j, N);
                const Vec3d c10 = cornerUnitVec(f, i + 1, j, N);
                const Vec3d c11 = cornerUnitVec(f, i + 1, j + 1, N);
                const Vec3d c01 = cornerUnitVec(f, i, j + 1, N);

                const Vec3d edgeA[4] = {c10, c01, c11, c00};
                const Vec3d edgeB[4] = {c11, c00, c01, c10};

                const double b1x = static_cast<double>(g.eastX[c]);
                const double b1y = static_cast<double>(g.eastY[c]);
                const double b1z = static_cast<double>(g.eastZ[c]);
                const double b2x = static_cast<double>(g.northX[c]);
                const double b2y = static_cast<double>(g.northY[c]);
                const double b2z = static_cast<double>(g.northZ[c]);

                double m11 = 0.0, m12 = 0.0, m22 = 0.0;
                double dx1[4] = {}, dx2[4] = {}, invDistSq[4] = {};

                for (int d = 0; d < 4; ++d) {
                    const Vec3d& pA = edgeA[d];
                    const Vec3d& pB = edgeB[d];

                    // Shared edge midpoint (exact symmetric)
                    double mx = pA.x + pB.x;
                    double my = pA.y + pB.y;
                    double mz = pA.z + pB.z;
                    const double mInv = 1.0 / std::sqrt(mx * mx + my * my + mz * mz);
                    mx *= mInv; my *= mInv; mz *= mInv;

                    // Shared edge geodesic arc length
                    const double dotAB = std::max(-1.0, std::min(1.0, pA.x * pB.x + pA.y * pB.y + pA.z * pB.z));
                    const double edgeLen = radiusM * std::acos(dotAB);

                    // Outward unit normal at midpoint: t_e x m
                    const double tx = pB.x - pA.x;
                    const double ty = pB.y - pA.y;
                    const double tz = pB.z - pA.z;
                    double nx = ty * mz - tz * my;
                    double ny = tz * mx - tx * mz;
                    double nz = tx * my - ty * mx;
                    const double nInv = 1.0 / std::sqrt(nx * nx + ny * ny + nz * nz);
                    nx *= nInv; ny *= nInv; nz *= nInv;

                    // Resolve neighbor index
                    const int ni = i + diArr[d];
                    const int nj = j + djArr[d];
                    int nb;
                    if (ni >= 0 && ni < N && nj >= 0 && nj < N) {
                        nb = (f * N + nj) * N + ni;
                    } else {
                        const double stepEps = (0.35 * PI_D * 0.5) / static_cast<double>(N);
                        const double px = mx + nx * stepEps;
                        const double py = my + ny * stepEps;
                        const double pz = mz + nz * stepEps;
                        const double pInv = 1.0 / std::sqrt(px * px + py * py + pz * pz);
                        nb = unitVecToCellIndex(px * pInv, py * pInv, pz * pInv, N);
                    }
                    g.neighborIdx[static_cast<size_t>(c) * 4u + static_cast<size_t>(d)] = nb;

                    const Vec3d nr = centers[nb];
                    const double dotRN = std::max(-1.0, std::min(1.0, r.x * nr.x + r.y * nr.y + r.z * nr.z));
                    const double distCenter = radiusM * std::acos(dotRN);
                    if (distCenter < minDxM) minDxM = distCenter;

                    // Center-to-center geodesic unit tangent at edge midpoint m
                    const double diffX = nr.x - r.x;
                    const double diffY = nr.y - r.y;
                    const double diffZ = nr.z - r.z;
                    const double dotDM = diffX * mx + diffY * my + diffZ * mz;
                    double ex = diffX - dotDM * mx;
                    double ey = diffY - dotDM * my;
                    double ez = diffZ - dotDM * mz;
                    const double eInv = 1.0 / std::sqrt(ex * ex + ey * ey + ez * ez);
                    ex *= eInv; ey *= eInv; ez *= eInv;

                    const double cosNO = ex * nx + ey * ny + ez * nz;

                    // Tangent displacement from r_c to midpoint m
                    const double dotRM = std::max(-1.0, std::min(1.0, r.x * mx + r.y * my + r.z * mz));
                    const double distCM = radiusM * std::acos(dotRM);
                    double rmx = mx - dotRM * r.x;
                    double rmy = my - dotRM * r.y;
                    double rmz = mz - dotRM * r.z;
                    const double rmInv = distCM / std::max(1e-12, std::sqrt(rmx * rmx + rmy * rmy + rmz * rmz));
                    rmx *= rmInv; rmy *= rmInv; rmz *= rmInv;

                    // Precomputed parallel-transport scaling vectors
                    const double denCM = 1.0 + r.x * mx + r.y * my + r.z * mz;
                    const double invDenCM = denCM > 1e-12 ? 1.0 / denCM : 0.0;
                    const double denNC = 1.0 + nr.x * r.x + nr.y * r.y + nr.z * r.z;
                    const double invDenNC = denNC > 1e-12 ? 1.0 / denNC : 0.0;

                    const size_t eIdx = static_cast<size_t>(d) * S + static_cast<size_t>(c);
                    g.nx[eIdx] = static_cast<float>(nx);
                    g.ny[eIdx] = static_cast<float>(ny);
                    g.nz[eIdx] = static_cast<float>(nz);
                    g.edgeLen[eIdx] = static_cast<float>(edgeLen);

                    g.mx[eIdx] = static_cast<float>(mx);
                    g.my[eIdx] = static_cast<float>(my);
                    g.mz[eIdx] = static_cast<float>(mz);
                    g.invDistCenter[eIdx] = static_cast<float>(1.0 / distCenter);

                    g.ex[eIdx] = static_cast<float>(ex);
                    g.ey[eIdx] = static_cast<float>(ey);
                    g.ez[eIdx] = static_cast<float>(ez);
                    g.cosNO[eIdx] = static_cast<float>(cosNO);

                    g.drmX[eIdx] = static_cast<float>(rmx);
                    g.drmY[eIdx] = static_cast<float>(rmy);
                    g.drmZ[eIdx] = static_cast<float>(rmz);

                    g.sCM_x[eIdx] = static_cast<float>((r.x + mx) * invDenCM);
                    g.sCM_y[eIdx] = static_cast<float>((r.y + my) * invDenCM);
                    g.sCM_z[eIdx] = static_cast<float>((r.z + mz) * invDenCM);

                    g.sNC_x[eIdx] = static_cast<float>((nr.x + r.x) * invDenNC);
                    g.sNC_y[eIdx] = static_cast<float>((nr.y + r.y) * invDenNC);
                    g.sNC_z[eIdx] = static_cast<float>((nr.z + r.z) * invDenNC);

                    g.wLap[eIdx] = static_cast<float>(edgeLen / distCenter);

                    // WLS tangent displacement from r_c to r_nb
                    double tnx = nr.x - dotRN * r.x;
                    double tny = nr.y - dotRN * r.y;
                    double tnz = nr.z - dotRN * r.z;
                    const double tnInv = distCenter / std::max(1e-12, std::sqrt(tnx * tnx + tny * tny + tnz * tnz));
                    tnx *= tnInv; tny *= tnInv; tnz *= tnInv;

                    const double p1 = tnx * b1x + tny * b1y + tnz * b1z;
                    const double p2 = tnx * b2x + tny * b2y + tnz * b2z;
                    const double w = 1.0 / (distCenter * distCenter);
                    dx1[d] = p1;
                    dx2[d] = p2;
                    invDistSq[d] = w;
                    m11 += w * p1 * p1;
                    m12 += w * p1 * p2;
                    m22 += w * p2 * p2;
                }

                // Solve 2x2 WLS normal equations
                const double det = m11 * m22 - m12 * m12;
                const double invDet = 1.0 / det;
                const double i11 = m22 * invDet;
                const double i12 = -m12 * invDet;
                const double i22 = m11 * invDet;

                for (int d = 0; d < 4; ++d) {
                    const double w = invDistSq[d];
                    const double a1 = (i11 * dx1[d] + i12 * dx2[d]) * w;
                    const double a2 = (i12 * dx1[d] + i22 * dx2[d]) * w;
                    const size_t eIdx = static_cast<size_t>(d) * S + static_cast<size_t>(c);
                    g.wGradX[eIdx] = static_cast<float>(a1 * b1x + a2 * b2x);
                    g.wGradY[eIdx] = static_cast<float>(a1 * b1y + a2 * b2y);
                    g.wGradZ[eIdx] = static_cast<float>(a1 * b1z + a2 * b2z);
                }
            }
        }
    }

    // Pass 3: resolve reverse edge directions & copy exact reciprocal nrm/sNM & enforce bit-exact symmetry
    for (int c = 0; c < g.numCells; ++c) {
        for (int d = 0; d < 4; ++d) {
            const int nb = g.neighborIdx[static_cast<size_t>(c) * 4u + static_cast<size_t>(d)];
            int found = 0;
            for (int rdir = 0; rdir < 4; ++rdir) {
                if (g.neighborIdx[static_cast<size_t>(nb) * 4u + static_cast<size_t>(rdir)] == c) {
                    found = rdir;
                    break;
                }
            }
            g.neighborRevDir[static_cast<size_t>(c) * 4u + static_cast<size_t>(d)] = static_cast<uint8_t>(found);

            const size_t eIdx = static_cast<size_t>(d) * S + static_cast<size_t>(c);
            const size_t revIdx = static_cast<size_t>(found) * S + static_cast<size_t>(nb);

            // Neighbor-to-midpoint displacement & transport vector are IDENTICAL to neighbor's reverse edge!
            g.nrmX[eIdx] = g.drmX[revIdx];
            g.nrmY[eIdx] = g.drmY[revIdx];
            g.nrmZ[eIdx] = g.drmZ[revIdx];

            g.sNM_x[eIdx] = g.sCM_x[revIdx];
            g.sNM_y[eIdx] = g.sCM_y[revIdx];
            g.sNM_z[eIdx] = g.sCM_z[revIdx];

            // Enforce exact bit-level anti-symmetry across shared edges (guarantees exact mass conservation)
            if (c < nb) {
                g.nx[revIdx] = -g.nx[eIdx];
                g.ny[revIdx] = -g.ny[eIdx];
                g.nz[revIdx] = -g.nz[eIdx];
                g.ex[revIdx] = -g.ex[eIdx];
                g.ey[revIdx] = -g.ey[eIdx];
                g.ez[revIdx] = -g.ez[eIdx];
                g.mx[revIdx] = g.mx[eIdx];
                g.my[revIdx] = g.my[eIdx];
                g.mz[revIdx] = g.mz[eIdx];
                g.edgeLen[revIdx] = g.edgeLen[eIdx];
                g.invDistCenter[revIdx] = g.invDistCenter[eIdx];
                g.cosNO[revIdx] = g.cosNO[eIdx];
                g.wLap[revIdx] = g.wLap[eIdx];
            }
        }
    }

    g.minDxM = minDxM;
    g.meanDxM = std::sqrt((4.0 * PI_D * R2) / static_cast<double>(g.numCells));
    return g;
}

} // namespace weather
} // namespace windsim
