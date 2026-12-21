#include "weather/planet_generator.hpp"

#include <algorithm>
#include <cmath>
#include <cstdint>
#include <limits>
#include <vector>

namespace windsim {
namespace weather {

namespace {

inline double clampD(double v, double lo, double hi) {
    return v < lo ? lo : (v > hi ? hi : v);
}

inline double smoothstepD(double edge0, double edge1, double x) {
    if (edge0 == edge1) return x < edge0 ? 0.0 : 1.0;
    const double t = clampD((x - edge0) / (edge1 - edge0), 0.0, 1.0);
    return t * t * (3.0 - 2.0 * t);
}

inline double hypot3(double x, double y, double z) {
    return std::sqrt(x * x + y * y + z * z);
}

class Noise3D {
public:
    explicit Noise3D(uint32_t seed) {
        Mulberry32 rng(seed ^ 0x9e3779b9u);
        uint8_t p[256];
        for (int i = 0; i < 256; ++i) p[i] = static_cast<uint8_t>(i);
        for (int i = 255; i > 0; --i) {
            const int j = static_cast<int>(std::floor(rng.next() * static_cast<double>(i + 1)));
            std::swap(p[i], p[j]);
        }
        for (int i = 0; i < 512; ++i) perm_[i] = p[i & 255];
    }

    double sample(double x, double y, double z) const {
        const double xi = std::floor(x);
        const double yi = std::floor(y);
        const double zi = std::floor(z);
        const int X = static_cast<int>(xi) & 255;
        const int Y = static_cast<int>(yi) & 255;
        const int Z = static_cast<int>(zi) & 255;
        const double xf = x - xi;
        const double yf = y - yi;
        const double zf = z - zi;
        const double u = fade(xf);
        const double v = fade(yf);
        const double w = fade(zf);

        const int A = perm_[X] + Y;
        const int AA = perm_[A] + Z;
        const int AB = perm_[A + 1] + Z;
        const int B = perm_[X + 1] + Y;
        const int BA = perm_[B] + Z;
        const int BB = perm_[B + 1] + Z;

        const double g000 = grad(perm_[AA], xf, yf, zf);
        const double g100 = grad(perm_[BA], xf - 1.0, yf, zf);
        const double g010 = grad(perm_[AB], xf, yf - 1.0, zf);
        const double g110 = grad(perm_[BB], xf - 1.0, yf - 1.0, zf);
        const double g001 = grad(perm_[AA + 1], xf, yf, zf - 1.0);
        const double g101 = grad(perm_[BA + 1], xf - 1.0, yf, zf - 1.0);
        const double g011 = grad(perm_[AB + 1], xf, yf - 1.0, zf - 1.0);
        const double g111 = grad(perm_[BB + 1], xf - 1.0, yf - 1.0, zf - 1.0);

        const double x00 = g000 + u * (g100 - g000);
        const double x10 = g010 + u * (g110 - g010);
        const double x01 = g001 + u * (g101 - g001);
        const double x11 = g011 + u * (g111 - g011);
        const double y0 = x00 + v * (x10 - x00);
        const double y1 = x01 + v * (x11 - x01);
        return y0 + w * (y1 - y0);
    }

    double fbm(double x, double y, double z, int octaves, double lacunarity = 2.05, double gain = 0.5) const {
        double sum = 0.0;
        double amp = 0.5;
        double freq = 1.0;
        for (int o = 0; o < octaves; ++o) {
            sum += amp * sample(x * freq, y * freq, z * freq);
            freq *= lacunarity;
            amp *= gain;
        }
        return sum;
    }

    double ridged(double x, double y, double z, int octaves) const {
        double sum = 0.0;
        double amp = 0.5;
        double freq = 1.0;
        for (int o = 0; o < octaves; ++o) {
            const double n = 1.0 - std::abs(sample(x * freq, y * freq, z * freq));
            sum += amp * n * n;
            freq *= 2.1;
            amp *= 0.5;
        }
        return sum;
    }

private:
    static inline double fade(double t) {
        return t * t * t * (t * (t * 6.0 - 15.0) + 10.0);
    }
    static inline double grad(int hash, double x, double y, double z) {
        const int h = hash & 15;
        const double u = h < 8 ? x : y;
        const double v = h < 4 ? y : (h == 12 || h == 14 ? x : z);
        return ((h & 1) == 0 ? u : -u) + ((h & 2) == 0 ? v : -v);
    }
    uint8_t perm_[512] = {};
};

struct PlateSeed {
    double x, y, z;
    bool isContinental;
    double baseHeight;
    double velX, velY, velZ;
};

struct IslandDome {
    double x, y, z;
    double tx, ty, tz;
    double invMajor2, invMinor2;
    double amp;
};

struct HotspotChain {
    double cx, cy, cz;
    double minCos;
    std::vector<IslandDome> domes;
};

std::array<double, 9> randomRotationMatrix(Mulberry32& rng) {
    const double u1 = rng.next();
    const double u2 = rng.next() * PI_D * 2.0;
    const double u3 = rng.next() * PI_D * 2.0;
    const double s1 = std::sqrt(std::max(0.0, 1.0 - u1));
    const double s2 = std::sqrt(std::max(0.0, u1));
    const double qx = s1 * std::sin(u2);
    const double qy = s1 * std::cos(u2);
    const double qz = s2 * std::sin(u3);
    const double qw = s2 * std::cos(u3);

    const double xx = qx * qx, yy = qy * qy, zz = qz * qz;
    const double xy = qx * qy, xz = qx * qz, yz = qy * qz;
    const double wx = qw * qx, wy = qw * qy, wz = qw * qz;

    return {
        1.0 - 2.0 * (yy + zz), 2.0 * (xy - wz), 2.0 * (xz + wy),
        2.0 * (xy + wz), 1.0 - 2.0 * (xx + zz), 2.0 * (yz - wx),
        2.0 * (xz - wy), 2.0 * (yz + wx), 1.0 - 2.0 * (xx + yy)
    };
}

std::vector<Vec3d> generateFibonacciPoints(int count, double jitterFrac, Mulberry32& rng, int repelPasses) {
    const auto rot = randomRotationMatrix(rng);
    const double goldenAngle = PI_D * (3.0 - std::sqrt(5.0));
    const double theta0 = std::sqrt((4.0 * PI_D) / std::max(1, count));
    std::vector<Vec3d> pts;
    pts.reserve(static_cast<size_t>(count));

    for (int i = 0; i < count; ++i) {
        const double z0 = 1.0 - (2.0 * (static_cast<double>(i) + 0.5)) / static_cast<double>(count);
        const double r0 = std::sqrt(std::max(0.0, 1.0 - z0 * z0));
        const double phi = static_cast<double>(i) * goldenAngle;
        const double lx = r0 * std::cos(phi);
        const double ly = r0 * std::sin(phi);
        const double lz = z0;

        double x = rot[0] * lx + rot[1] * ly + rot[2] * lz;
        double y = rot[3] * lx + rot[4] * ly + rot[5] * lz;
        double z = rot[6] * lx + rot[7] * ly + rot[8] * lz;

        if (jitterFrac > 0.0) {
            double jx = rng.next() * 2.0 - 1.0;
            double jy = rng.next() * 2.0 - 1.0;
            double jz = rng.next() * 2.0 - 1.0;
            const double dot = jx * x + jy * y + jz * z;
            jx -= dot * x; jy -= dot * y; jz -= dot * z;
            double jLen = hypot3(jx, jy, jz);
            if (jLen == 0.0) jLen = 1.0;
            const double mag = jitterFrac * theta0 * std::sqrt(rng.next());
            x += (jx / jLen) * mag;
            y += (jy / jLen) * mag;
            z += (jz / jLen) * mag;
            double len = hypot3(x, y, z);
            if (len == 0.0) len = 1.0;
            const double inv = 1.0 / len;
            x *= inv; y *= inv; z *= inv;
        }
        pts.push_back({x, y, z});
    }

    for (int pass = 0; pass < repelPasses; ++pass) {
        std::vector<double> fx(static_cast<size_t>(count), 0.0);
        std::vector<double> fy(static_cast<size_t>(count), 0.0);
        std::vector<double> fz(static_cast<size_t>(count), 0.0);
        for (int i = 0; i < count; ++i) {
            for (int j = i + 1; j < count; ++j) {
                const double dx = pts[i].x - pts[j].x;
                const double dy = pts[i].y - pts[j].y;
                const double dz = pts[i].z - pts[j].z;
                const double d2 = dx * dx + dy * dy + dz * dz + 0.08;
                const double w = 1.0 / (d2 * std::sqrt(d2));
                fx[i] += dx * w; fy[i] += dy * w; fz[i] += dz * w;
                fx[j] -= dx * w; fy[j] -= dy * w; fz[j] -= dz * w;
            }
        }
        const double step = 0.045 * theta0;
        for (int i = 0; i < count; ++i) {
            const double dot = fx[i] * pts[i].x + fy[i] * pts[i].y + fz[i] * pts[i].z;
            const double tx = fx[i] - dot * pts[i].x;
            const double ty = fy[i] - dot * pts[i].y;
            const double tz = fz[i] - dot * pts[i].z;
            const double tLen = hypot3(tx, ty, tz);
            if (tLen > 1e-6) {
                const double move = std::min(step, tLen * 0.012);
                const double nx = pts[i].x + (tx / tLen) * move;
                const double ny = pts[i].y + (ty / tLen) * move;
                const double nz = pts[i].z + (tz / tLen) * move;
                double len = hypot3(nx, ny, nz);
                if (len == 0.0) len = 1.0;
                const double inv = 1.0 / len;
                pts[i] = {nx * inv, ny * inv, nz * inv};
            }
        }
    }
    return pts;
}

std::vector<bool> selectContinentalPlates(
    const std::vector<Vec3d>& platePts,
    int numContPlates,
    double spread,
    Mulberry32& rng
) {
    const int numPlates = static_cast<int>(platePts.size());
    static constexpr int NUM_TRIALS = 16;
    struct Trial { std::vector<int> chosen; double metric; };
    std::vector<Trial> trials;
    trials.reserve(NUM_TRIALS);

    for (int tr = 0; tr < NUM_TRIALS; ++tr) {
        std::vector<int> chosen;
        chosen.reserve(static_cast<size_t>(numContPlates));
        std::vector<uint8_t> used(static_cast<size_t>(numPlates), 0);

        const int first = static_cast<int>(std::floor(rng.next() * numPlates));
        chosen.push_back(first);
        used[first] = 1;
        double sumX = platePts[first].x, sumY = platePts[first].y, sumZ = platePts[first].z;

        for (int k = 1; k < numContPlates; ++k) {
            std::vector<int> candIdx;
            std::vector<double> candLogW;
            double maxLogW = -std::numeric_limits<double>::infinity();

            for (int j = 0; j < numPlates; ++j) {
                if (used[j]) continue;
                const Vec3d& pj = platePts[j];
                double maxDot = -2.0;
                for (int cid : chosen) {
                    const Vec3d& pc = platePts[cid];
                    const double d = pj.x * pc.x + pj.y * pc.y + pj.z * pc.z;
                    if (d > maxDot) maxDot = d;
                }
                const double minChord = std::sqrt(std::max(0.0, 2.0 - 2.0 * clampD(maxDot, -1.0, 1.0)));
                const double nNext = static_cast<double>(chosen.size() + 1);
                const double cNorm = hypot3((sumX + pj.x) / nNext, (sumY + pj.y) / nNext, (sumZ + pj.z) / nNext);
                const double hemiBias = std::abs((sumZ + pj.z) / nNext);

                double logW;
                if (spread >= 0.5) {
                    const double t = (spread - 0.5) * 2.0;
                    const double score = minChord - 0.65 * cNorm - 0.20 * hemiBias;
                    logW = (1.6 + 8.4 * t) * score;
                } else {
                    const double t = (0.5 - spread) * 2.0;
                    logW = (0.6 + 7.4 * t) * (-minChord);
                }
                candIdx.push_back(j);
                candLogW.push_back(logW);
                if (logW > maxLogW) maxLogW = logW;
            }

            double totalW = 0.0;
            std::vector<double> weights(candIdx.size());
            for (size_t i = 0; i < candIdx.size(); ++i) {
                const double w = std::exp(candLogW[i] - maxLogW);
                weights[i] = w;
                totalW += w;
            }

            int pick = candIdx.back();
            double r = rng.next() * totalW;
            for (size_t i = 0; i < candIdx.size(); ++i) {
                r -= weights[i];
                if (r <= 0.0) {
                    pick = candIdx[i];
                    break;
                }
            }
            chosen.push_back(pick);
            used[pick] = 1;
            sumX += platePts[pick].x; sumY += platePts[pick].y; sumZ += platePts[pick].z;
        }

        double minPairChord = 2.0;
        for (size_t a = 0; a < chosen.size(); ++a) {
            const Vec3d& pa = platePts[chosen[a]];
            for (size_t b = a + 1; b < chosen.size(); ++b) {
                const Vec3d& pb = platePts[chosen[b]];
                const double dot = clampD(pa.x * pb.x + pa.y * pb.y + pa.z * pb.z, -1.0, 1.0);
                const double chord = std::sqrt(std::max(0.0, 2.0 - 2.0 * dot));
                if (chord < minPairChord) minPairChord = chord;
            }
        }
        const double denom = std::max(1.0, static_cast<double>(chosen.size()));
        const double centroidNorm = hypot3(sumX, sumY, sumZ) / denom;
        const double meanAbsZ = std::abs(sumZ) / denom;
        const double metric = 0.75 * minPairChord - 1.20 * centroidNorm - 0.35 * meanAbsZ;
        trials.push_back({std::move(chosen), metric});
    }

    std::stable_sort(trials.begin(), trials.end(),
                     [](const Trial& a, const Trial& b) { return a.metric < b.metric; });
    const int pickIdx = std::max(0, std::min(static_cast<int>(trials.size()) - 1,
        static_cast<int>(std::round(spread * static_cast<double>(trials.size() - 1)))));
    std::vector<bool> isCont(static_cast<size_t>(numPlates), false);
    for (int idx : trials[pickIdx].chosen) isCont[idx] = true;
    return isCont;
}

struct NearestPlates {
    int bestIdx, secondIdx;
    double bestDot, secondDot;
};

NearestPlates findNearestTwoPlates(double x, double y, double z, const std::vector<PlateSeed>& plates) {
    int bestIdx = 0, secondIdx = 1;
    double bestDot = -2.0, secondDot = -2.0;
    for (int p = 0; p < static_cast<int>(plates.size()); ++p) {
        const auto& pl = plates[p];
        const double d = x * pl.x + y * pl.y + z * pl.z;
        if (d > bestDot) {
            secondDot = bestDot; secondIdx = bestIdx;
            bestDot = d; bestIdx = p;
        } else if (d > secondDot) {
            secondDot = d; secondIdx = p;
        }
    }
    return {bestIdx, secondIdx, bestDot, secondDot};
}

std::vector<HotspotChain> buildOceanicHotspotChains(
    const std::vector<PlateSeed>& plates,
    const Noise3D& noiseWarp,
    double warpAmp,
    double oceanFraction,
    double islandDensity,
    double islandScale,
    double gridMinAngleRad,
    Mulberry32& rng
) {
    if (islandDensity <= 0.005 || oceanFraction <= 0.02 || oceanFraction >= 0.999) {
        return {};
    }

    const auto rawCands = generateFibonacciPoints(180, 0.38, rng, 1);
    struct OceanCand { double x, y, z; int plateIdx; };
    std::vector<OceanCand> oceanCands;

    for (const Vec3d& pt : rawCands) {
        const double wx = pt.x + warpAmp * noiseWarp.fbm(pt.x * 2.3 + 4.1, pt.y * 2.3 - 1.7, pt.z * 2.3 + 0.9, 3);
        const double wy = pt.y + warpAmp * noiseWarp.fbm(pt.x * 2.3 - 3.2, pt.y * 2.3 + 5.4, pt.z * 2.3 - 2.1, 3);
        const double wz = pt.z + warpAmp * noiseWarp.fbm(pt.x * 2.3 + 1.5, pt.y * 2.3 + 2.8, pt.z * 2.3 + 6.3, 3);
        double wLen = hypot3(wx, wy, wz);
        if (wLen == 0.0) wLen = 1.0;
        const double sx = wx / wLen, sy = wy / wLen, sz = wz / wLen;

        const auto np = findNearestTwoPlates(sx, sy, sz, plates);
        const auto& p1 = plates[np.bestIdx];
        const auto& p2 = plates[np.secondIdx];
        const double boundaryGap = std::max(0.0, np.bestDot - np.secondDot);
        if (!p1.isContinental && !(p2.isContinental && boundaryGap < 0.055)) {
            oceanCands.push_back({pt.x, pt.y, pt.z, np.bestIdx});
        }
    }
    if (oceanCands.empty()) return {};

    const int targetChains = std::min(
        static_cast<int>(oceanCands.size()),
        std::max(1, static_cast<int>(std::round(islandDensity * (10.0 + 36.0 * std::min(1.0, oceanFraction / 0.82)))))
    );

    std::vector<OceanCand> selected;
    selected.reserve(static_cast<size_t>(targetChains));
    std::vector<uint8_t> used(oceanCands.size(), 0);
    const int firstIdx = static_cast<int>(std::floor(rng.next() * static_cast<double>(oceanCands.size())));
    selected.push_back(oceanCands[firstIdx]);
    used[firstIdx] = 1;

    for (int k = 1; k < targetChains; ++k) {
        int bestPick = -1;
        double bestScore = -std::numeric_limits<double>::infinity();
        for (int i = 0; i < static_cast<int>(oceanCands.size()); ++i) {
            if (used[i]) continue;
            const auto& ci = oceanCands[i];
            double maxDot = -2.0;
            for (const auto& sm : selected) {
                const double d = ci.x * sm.x + ci.y * sm.y + ci.z * sm.z;
                if (d > maxDot) maxDot = d;
            }
            const double minChord = std::sqrt(std::max(0.0, 2.0 - 2.0 * clampD(maxDot, -1.0, 1.0)));
            const double score = minChord + rng.next() * 0.16;
            if (score > bestScore) { bestScore = score; bestPick = i; }
        }
        if (bestPick < 0) break;
        used[bestPick] = 1;
        selected.push_back(oceanCands[bestPick]);
    }

    std::vector<HotspotChain> chains;
    chains.reserve(selected.size());
    const double scaleClamped = clampD(islandScale, 0.55, 1.85);

    for (const auto& cand : selected) {
        const auto& pl = plates[cand.plateIdx];
        const double roll = rng.next();
        const int chainLen = roll < 0.30 ? 1 : (roll < 0.62 ? 2 : (roll < 0.86 ? 3 : 4));

        double dx = pl.velX, dy = pl.velY, dz = pl.velZ;
        const double dDot = dx * cand.x + dy * cand.y + dz * cand.z;
        dx -= dDot * cand.x; dy -= dDot * cand.y; dz -= dDot * cand.z;
        double dLen = hypot3(dx, dy, dz);
        if (dLen < 1e-4) {
            dx = -cand.y; dy = cand.x; dz = 0.0;
            dLen = hypot3(dx, dy, dz);
            if (dLen == 0.0) dLen = 1.0;
        }
        dx /= dLen; dy /= dLen; dz /= dLen;

        const double bx = cand.y * dz - cand.z * dy;
        const double by = cand.z * dx - cand.x * dz;
        const double bz = cand.x * dy - cand.y * dx;

        const double yaw = (rng.next() - 0.5) * 0.85;
        const double cyaw = std::cos(yaw), syaw = std::sin(yaw);
        double dirX = dx * cyaw + bx * syaw;
        double dirY = dy * cyaw + by * syaw;
        double dirZ = dz * cyaw + bz * syaw;

        const double curveRate = (rng.next() - 0.5) * 0.45;
        double curX = cand.x, curY = cand.y, curZ = cand.z;

        std::vector<IslandDome> domes;
        domes.reserve(static_cast<size_t>(chainLen));
        double maxDomeR = 0.0;

        for (int m = 0; m < chainLen; ++m) {
            const double rawR = (0.026 + rng.next() * 0.030) * scaleClamped * (1.0 - 0.13 * m);
            const double rRad = std::max(rawR, gridMinAngleRad);
            if (rRad > maxDomeR) maxDomeR = rRad;

            const double eAng = rng.next() * PI_D;
            const double ePerpX = curY * dirZ - curZ * dirY;
            const double ePerpY = curZ * dirX - curX * dirZ;
            const double ePerpZ = curX * dirY - curY * dirX;
            double epLen = hypot3(ePerpX, ePerpY, ePerpZ);
            if (epLen == 0.0) epLen = 1.0;
            const double px = ePerpX / epLen, py = ePerpY / epLen, pz = ePerpZ / epLen;

            const double ce = std::cos(eAng), se = std::sin(eAng);
            double tx = dirX * ce + px * se;
            double ty = dirY * ce + py * se;
            double tz = dirZ * ce + pz * se;
            double tLen = hypot3(tx, ty, tz);
            if (tLen == 0.0) tLen = 1.0;
            tx /= tLen; ty /= tLen; tz /= tLen;

            const double elong = 1.08 + rng.next() * 0.68;
            const double majorR = rRad * std::sqrt(elong);
            const double minorR = rRad / std::sqrt(elong);
            const double amp = (0.76 + rng.next() * 0.44) * (1.0 - 0.09 * m);

            domes.push_back({
                curX, curY, curZ,
                tx, ty, tz,
                1.0 / (majorR * majorR), 1.0 / (minorR * minorR),
                amp
            });

            const double stepRad = (rRad * 1.65 + 0.020 * scaleClamped) * (0.85 + 0.35 * rng.next());
            const double cs = std::cos(stepRad), ss = std::sin(stepRad);
            const double nx = curX * cs + dirX * ss;
            const double ny = curY * cs + dirY * ss;
            const double nz = curZ * cs + dirZ * ss;
            double nLen = hypot3(nx, ny, nz);
            if (nLen == 0.0) nLen = 1.0;
            curX = nx / nLen; curY = ny / nLen; curZ = nz / nLen;

            const double proj = dirX * curX + dirY * curY + dirZ * curZ;
            dirX -= proj * curX; dirY -= proj * curY; dirZ -= proj * curZ;
            double d2Len = hypot3(dirX, dirY, dirZ);
            if (d2Len == 0.0) d2Len = 1.0;
            dirX /= d2Len; dirY /= d2Len; dirZ /= d2Len;

            const double sideX = curY * dirZ - curZ * dirY;
            const double sideY = curZ * dirX - curX * dirZ;
            const double sideZ = curX * dirY - curY * dirX;
            dirX += curveRate * sideX; dirY += curveRate * sideY; dirZ += curveRate * sideZ;
            double d3Len = hypot3(dirX, dirY, dirZ);
            if (d3Len == 0.0) d3Len = 1.0;
            dirX /= d3Len; dirY /= d3Len; dirZ /= d3Len;
        }

        double cx = 0, cy = 0, cz = 0;
        for (const auto& dm : domes) { cx += dm.x; cy += dm.y; cz += dm.z; }
        double cLen = hypot3(cx, cy, cz);
        if (cLen == 0.0) cLen = 1.0;
        cx /= cLen; cy /= cLen; cz /= cLen;

        double maxSpanAngle = 0.0;
        for (const auto& dm : domes) {
            const double ang = std::acos(clampD(cx * dm.x + cy * dm.y + cz * dm.z, -1.0, 1.0));
            if (ang > maxSpanAngle) maxSpanAngle = ang;
        }
        const double boundAngle = std::min(PI_D, maxSpanAngle + maxDomeR * 2.8 + 0.08);
        chains.push_back({cx, cy, cz, std::cos(boundAngle), std::move(domes)});
    }
    return chains;
}

} // namespace

PlanetGeographySummary generatePlanetSurfaceHwy(
    const CubedSphereGridHwy& grid,
    NwpWorldState& world
) {
    const int numCells = grid.numCells;
    const PlanetParams& params = world.params;
    Mulberry32 rng(params.seed);
    const Noise3D noiseMain(params.seed + 17u);
    const Noise3D noiseWarp(params.seed + 101u);
    const Noise3D noiseRidge(params.seed + 313u);
    const Noise3D noiseIsland(params.seed + 719u);

    const double oceanFraction = clampD(params.oceanFraction, 0.0, 1.0);
    const int numPlates = std::max(6, std::min(20, params.numPlates));
    const double continentSpread = clampD(params.continentSpread, 0.0, 1.0);
    const double coastRoughness = clampD(params.coastRoughness, 0.0, 1.0);
    const double islandDensity = clampD(params.islandDensity, 0.0, 1.0);
    const double islandArcStrength = clampD(params.islandArcStrength, 0.0, 1.0);
    const double islandScale = clampD(params.islandScale, 0.55, 1.85);
    const int numContPlates = std::max(1, std::min(std::max(1, numPlates - 1), params.continentCount));

    const auto platePts = generateFibonacciPoints(numPlates, 0.42, rng, 5);
    const auto isContFlags = selectContinentalPlates(platePts, numContPlates, continentSpread, rng);

    const double contAmp = 0.30 + 0.26 * coastRoughness;
    std::vector<PlateSeed> plates;
    plates.reserve(static_cast<size_t>(numPlates));

    for (int p = 0; p < numPlates; ++p) {
        const Vec3d& pt = platePts[p];
        double vx = rng.next() * 2.0 - 1.0;
        double vy = rng.next() * 2.0 - 1.0;
        double vz = rng.next() * 2.0 - 1.0;
        const double dot = vx * pt.x + vy * pt.y + vz * pt.z;
        vx -= dot * pt.x; vy -= dot * pt.y; vz -= dot * pt.z;
        double vLen = hypot3(vx, vy, vz);
        if (vLen == 0.0) vLen = 1.0;
        vx /= vLen; vy /= vLen; vz /= vLen;

        const bool isCont = isContFlags[p];
        double baseHeight;
        if (isCont) {
            const double centerNoise = contAmp * noiseMain.fbm(pt.x * 2.4 + 1.2, pt.y * 2.4 - 0.8, pt.z * 2.4 + 2.1, 5);
            const double heightVarSpan = 0.22 - 0.16 * continentSpread;
            baseHeight = clampD(0.36 + (rng.next() - 0.5) * heightVarSpan - 0.65 * continentSpread * centerNoise, 0.18, 0.58);
        } else {
            baseHeight = -0.46 + (rng.next() - 0.5) * 0.14;
        }
        plates.push_back({pt.x, pt.y, pt.z, isCont, baseHeight, vx, vy, vz});
    }

    const double warpAmp = 0.16 + 0.22 * coastRoughness;
    const double gridMinAngleRad = grid.N < 32 ? 0.95 * (grid.meanDxM / grid.radiusM) : 0.0;
    const auto hotspotChains = buildOceanicHotspotChains(
        plates, noiseWarp, warpAmp, oceanFraction, islandDensity, islandScale, gridMinAngleRad, rng);

    std::vector<float> baseRaw(static_cast<size_t>(numCells));
    std::vector<float> islandSignal(static_cast<size_t>(numCells));
    std::vector<float> mountainBoost(static_cast<size_t>(numCells));

    const double coastAmp = 0.12 + 0.16 * coastRoughness;
    const double islWarpAmp = 0.036 * (0.50 + coastRoughness);
    const double seamountFreq = 5.4 / std::max(0.65, islandScale);

    for (int c = 0; c < numCells; ++c) {
        const double rx = static_cast<double>(grid.rx[c]);
        const double ry = static_cast<double>(grid.ry[c]);
        const double rz = static_cast<double>(grid.rz[c]);

        const double nwx = noiseWarp.fbm(rx * 2.3 + 4.1, ry * 2.3 - 1.7, rz * 2.3 + 0.9, 3);
        const double nwy = noiseWarp.fbm(rx * 2.3 - 3.2, ry * 2.3 + 5.4, rz * 2.3 - 2.1, 3);
        const double nwz = noiseWarp.fbm(rx * 2.3 + 1.5, ry * 2.3 + 2.8, rz * 2.3 + 6.3, 3);
        const double wx = rx + warpAmp * nwx;
        const double wy = ry + warpAmp * nwy;
        const double wz = rz + warpAmp * nwz;
        double wLen = hypot3(wx, wy, wz);
        if (wLen == 0.0) wLen = 1.0;
        const double sx = wx / wLen, sy = wy / wLen, sz = wz / wLen;

        const auto np = findNearestTwoPlates(sx, sy, sz, plates);
        const auto& p1 = plates[np.bestIdx];
        const auto& p2 = plates[np.secondIdx];
        const double boundaryGap = std::max(0.0, np.bestDot - np.secondDot);
        const double boundaryFactor = std::exp(-boundaryGap * 14.0);

        const double dpx = p2.x - p1.x, dpy = p2.y - p1.y, dpz = p2.z - p1.z;
        double dpLen = hypot3(dpx, dpy, dpz);
        if (dpLen == 0.0) dpLen = 1.0;
        const double convergence = ((p1.velX - p2.velX) * dpx + (p1.velY - p2.velY) * dpy + (p1.velZ - p2.velZ) * dpz) / dpLen;

        const double blendW = 0.5 * std::exp(-boundaryGap * 10.0);
        double plateH = p1.baseHeight * (1.0 - blendW) + p2.baseHeight * blendW;
        const double riftStrength = smoothstepD(0.22, 0.85, continentSpread);
        if (p1.isContinental && p2.isContinental && riftStrength > 0.001) {
            const double riftNoise = clampD(0.72 + 1.05 * noiseMain.fbm(rx * 3.0 - 2.2, ry * 3.0 + 1.4, rz * 3.0 - 0.7, 3), 0.22, 1.40);
            const double convBridge = std::max(0.0, convergence - 0.25) * (1.0 - 0.55 * continentSpread);
            const double marginRift = std::max(0.0, riftStrength * 0.52 * riftNoise - convBridge * 0.45) * std::exp(-boundaryGap * 5.2);
            plateH -= marginRift;
        }
        const double contDome = p1.isContinental
            ? (0.07 + 0.09 * continentSpread) * (1.0 - std::exp(-boundaryGap * 7.0))
            : 0.0;

        const double contDetail = contAmp * noiseMain.fbm(rx * 2.4 + 1.2, ry * 2.4 - 0.8, rz * 2.4 + 2.1, 5);
        const double coastDetail = coastAmp * noiseMain.fbm(rx * 5.2 - 4.3, ry * 5.2 + 3.1, rz * 5.2 - 1.9, 3);

        const double ridgeNoise = noiseRidge.ridged(rx * 4.2 + 2.0, ry * 4.2 - 3.5, rz * 4.2 + 1.1, 4);
        const bool bothCont = p1.isContinental && p2.isContinental;
        const double orogenyBand = (p1.isContinental && !p2.isContinental)
            ? std::exp(-std::pow((boundaryGap - 0.055) / 0.075, 2.0))
            : boundaryFactor;
        const double orogenyGate = bothCont ? std::max(0.28, 1.0 - 0.55 * riftStrength) : 1.0;
        const double contTectonicLift = (p1.isContinental || p2.isContinental)
            ? orogenyGate * std::max(0.0, convergence + 0.22) * orogenyBand * (0.40 + 0.55 * ridgeNoise)
            : 0.0;

        baseRaw[c] = static_cast<float>(plateH + contDome + contDetail + coastDetail + 0.34 * contTectonicLift);

        double arcSig = 0.0;
        if (islandArcStrength > 0.005 && !p1.isContinental && !p2.isContinental && convergence > -0.05) {
            const double arcBand = std::exp(-boundaryGap * 18.0);
            if (arcBand > 0.002) {
                const double arcRaw = noiseIsland.ridged(rx * 6.8 + 3.1, ry * 6.8 - 2.4, rz * 6.8 + 5.2, 2);
                const double arcBead = smoothstepD(0.24, 0.72, arcRaw);
                const double convScale = std::min(1.25, std::max(0.0, convergence + 0.14) * 1.15);
                arcSig = islandArcStrength * convScale * arcBand * arcBead * 1.22;
            }
        }

        double hotspotSig = 0.0;
        if (!hotspotChains.empty()) {
            double ix = rx, iy = ry, iz = rz;
            bool warpedReady = false;
            for (const auto& ch : hotspotChains) {
                if (rx * ch.cx + ry * ch.cy + rz * ch.cz < ch.minCos) continue;
                if (!warpedReady) {
                    const double iwx = rx + islWarpAmp * noiseIsland.fbm(rx * 5.8 + 2.7, ry * 5.8 - 5.1, rz * 5.8 + 1.3, 2);
                    const double iwy = ry + islWarpAmp * noiseIsland.fbm(rx * 5.8 - 4.1, ry * 5.8 + 3.8, rz * 5.8 - 2.9, 2);
                    const double iwz = rz + islWarpAmp * noiseIsland.fbm(rx * 5.8 + 1.9, ry * 5.8 + 2.2, rz * 5.8 + 4.7, 2);
                    double iLen = hypot3(iwx, iwy, iwz);
                    if (iLen == 0.0) iLen = 1.0;
                    ix = iwx / iLen; iy = iwy / iLen; iz = iwz / iLen;
                    warpedReady = true;
                }
                const double islShapeMod = 0.86 + 0.36 * noiseIsland.fbm(rx * 8.6 - 1.3, ry * 8.6 + 2.9, rz * 8.6 - 4.1, 2);
                for (const auto& dm : ch.domes) {
                    const double dx = ix - dm.x, dy = iy - dm.y, dz = iz - dm.z;
                    const double chord2 = dx * dx + dy * dy + dz * dz;
                    const double uProj = dx * dm.tx + dy * dm.ty + dz * dm.tz;
                    const double u2 = uProj * uProj;
                    const double v2 = std::max(0.0, chord2 - u2);
                    const double r2Norm = u2 * dm.invMajor2 + v2 * dm.invMinor2;
                    if (r2Norm < 4.8) {
                        const double val = dm.amp * islShapeMod * std::exp(-r2Norm * 1.45);
                        if (val > hotspotSig) hotspotSig = val;
                    }
                }
            }
        }

        double seamountSig = 0.0;
        if (islandDensity > 0.005 && !p1.isContinental) {
            const double oceanMask = p2.isContinental ? smoothstepD(0.02, 0.14, boundaryGap) : 1.0;
            if (oceanMask > 0.02) {
                const double pk = noiseIsland.ridged(rx * seamountFreq - 1.7, ry * seamountFreq + 4.2, rz * seamountFreq - 3.3, 2);
                if (pk > 0.56) {
                    const double excess = (pk - 0.56) / 0.44;
                    seamountSig = oceanMask * islandDensity * std::pow(excess, 1.65) * 1.08;
                }
            }
        }

        const double topSig = std::max({hotspotSig, arcSig, seamountSig});
        const double minSig = std::min({hotspotSig, arcSig, seamountSig});
        const double secondSig = hotspotSig + arcSig + seamountSig - topSig - minSig;
        islandSignal[c] = static_cast<float>(std::min(1.45, topSig + 0.22 * secondSig));

        const double ridgeSpine = std::pow(std::max(0.0, (ridgeNoise - 0.28) / 0.72), 1.25);
        mountainBoost[c] = static_cast<float>(
            0.58 * contTectonicLift + 0.55 * ridgeSpine + 0.28 * std::max(0.0, static_cast<double>(islandSignal[c]) - 0.30));
    }

    // Pass 2: Combine oceanic islands referenced to preliminary sea level
    std::vector<float> rawHeight(static_cast<size_t>(numCells));
    std::vector<float> islandWeight(static_cast<size_t>(numCells), 0.0f);
    const double edgeFade = (oceanFraction >= 0.999 || oceanFraction <= 0.001)
        ? 0.0
        : smoothstepD(0.999, 0.985, oceanFraction) * smoothstepD(0.005, 0.10, oceanFraction);
    const double islandIntensity = std::min(1.0, 0.72 * islandDensity + 0.45 * islandArcStrength);

    if (edgeFade > 0.001 && islandIntensity > 0.005) {
        std::vector<float> sortedBase = baseRaw;
        std::sort(sortedBase.begin(), sortedBase.end());
        const double targetIslandGlobeFrac = std::min(0.42 * (1.0 - oceanFraction), islandIntensity * oceanFraction * 0.055);
        const double prelimOceanFrac = std::min(0.996, oceanFraction + targetIslandGlobeFrac);
        const int prelimIdx = std::max(0, std::min(numCells - 1, static_cast<int>(std::floor(prelimOceanFrac * numCells))));
        const double prelimSeaLevel = static_cast<double>(sortedBase[prelimIdx]);

        for (int c = 0; c < numCells; ++c) {
            const double bH = static_cast<double>(baseRaw[c]);
            const double sig = static_cast<double>(islandSignal[c]) * edgeFade;
            if (sig > 0.0005) {
                const double gapToSea = std::max(0.0, prelimSeaLevel - bH);
                const double riseFrac = std::pow(std::min(1.0, sig / 0.42), 1.35);
                const double aboveSea = std::max(0.0, sig - 0.42) * 0.42;
                const double addedLift = gapToSea * riseFrac + aboveSea;
                rawHeight[c] = static_cast<float>(bH + addedLift);
                islandWeight[c] = static_cast<float>(
                    clampD(addedLift / std::max(0.14, gapToSea + 0.10), 0.0, 1.0) * smoothstepD(0.28, 0.48, sig));
            } else {
                rawHeight[c] = baseRaw[c];
            }
        }
    } else {
        rawHeight = baseRaw;
    }

    // Final exact quantile calibration to params.oceanFraction (supports full 0%-100% range)
    std::vector<float> sorted = rawHeight;
    std::sort(sorted.begin(), sorted.end());
    double seaLevel;
    if (oceanFraction >= 0.999) {
        seaLevel = static_cast<double>(sorted[numCells - 1]) + 0.25;
    } else if (oceanFraction <= 0.001) {
        seaLevel = static_cast<double>(sorted[0]) - 0.10;
    } else {
        const int qIdx = std::max(0, std::min(numCells - 1, static_cast<int>(std::floor(oceanFraction * numCells))));
        seaLevel = static_cast<double>(sorted[qIdx]);
    }
    const double maxAbove = std::max(0.15, static_cast<double>(sorted[numCells - 1]) - seaLevel);
    const double maxBelow = std::max(0.15, seaLevel - static_cast<double>(sorted[0]));

    std::vector<float> nwpElevRaw(static_cast<size_t>(numCells), 0.0f);
    int oceanCount = 0;
    double maxVisualElevM = 0.0;

    for (int c = 0; c < numCells; ++c) {
        const double h = static_cast<double>(rawHeight[c]) - seaLevel;
        if (h <= 0.0) {
            oceanCount++;
            const double depthNorm = std::min(1.0, -h / maxBelow);
            const double minDepth = oceanFraction >= 0.999 ? 900.0 : 0.0;
            world.visualElevM[c] = static_cast<float>(-(minDepth + (4500.0 - minDepth) * std::pow(depthNorm, 0.85)));
            world.landFrac[c] = 0.0f;
            nwpElevRaw[c] = 0.0f;
        } else {
            const double hNorm = std::min(1.2, h / maxAbove);
            const double contElev = params.maxMountainM * std::min(
                1.0,
                0.34 * std::pow(hNorm, 1.25) + 0.74 * std::pow(hNorm, 0.78) * std::min(1.0, static_cast<double>(mountainBoost[c]) * 1.35));
            const double islPeakCap = std::min(params.maxMountainM * 0.55, 1750.0);
            const double islNorm = std::min(1.0, h / std::max(0.10, maxAbove * 0.65));
            const double islElev = islPeakCap * std::pow(islNorm, 1.05);
            const double wIsl = static_cast<double>(islandWeight[c]);
            const double elev = contElev * (1.0 - wIsl) + islElev * wIsl;
            const double clampedElev = std::min(params.maxMountainM, std::max(15.0, elev));
            world.visualElevM[c] = static_cast<float>(clampedElev);
            if (clampedElev > maxVisualElevM) maxVisualElevM = clampedElev;
            world.landFrac[c] = 1.0f;
            nwpElevRaw[c] = static_cast<float>(clampedElev);
        }
    }

    // Smooth NWP orography (conservative 4-neighbor average)
    std::vector<float> nwpElevM = nwpElevRaw;
    std::vector<float> tmpElev(static_cast<size_t>(numCells));
    const int smoothPasses = grid.N >= 48 ? 2 : 1;
    for (int pass = 0; pass < smoothPasses; ++pass) {
        for (int c = 0; c < numCells; ++c) {
            float sum = 2.0f * nwpElevM[c];
            for (int d = 0; d < 4; ++d) {
                sum += nwpElevM[grid.neighborIdx[static_cast<size_t>(c) * 4u + static_cast<size_t>(d)]];
            }
            const float avg = sum / 6.0f;
            tmpElev[c] = world.landFrac[c] > 0.5f ? avg : avg * 0.25f;
        }
        nwpElevM.swap(tmpElev);
    }

    double maxNwpElevM = 0.0;
    for (int c = 0; c < numCells; ++c) {
        const float lf = world.landFrac[c];
        const float zNwp = nwpElevM[c];
        if (static_cast<double>(zNwp) > maxNwpElevM) maxNwpElevM = static_cast<double>(zNwp);

        const double absLat = std::abs(static_cast<double>(grid.latRad[c]));
        double albedo, z0;
        if (lf < 0.5f) {
            albedo = 0.07;
            z0 = 0.0005;
        } else {
            const double desertWeight = std::exp(-std::pow((absLat - 0.42) / 0.26, 2.0));
            const double alpineWeight = std::max(0.0, std::min(1.0, (static_cast<double>(zNwp) - 2000.0) / 1800.0));
            albedo = 0.17 + 0.13 * desertWeight + 0.22 * alpineWeight;
            z0 = 0.15 + 0.85 * std::min(1.0, static_cast<double>(zNwp) / 2000.0);
        }
        world.elevM[c] = zNwp;
        world.albedoBase[c] = static_cast<float>(albedo);
        world.roughnessZ0[c] = static_cast<float>(z0);
    }

    // Connected-component & global distribution diagnostics
    double totalArea = 0.0, totalLandArea = 0.0, northLandArea = 0.0;
    double landCx = 0.0, landCy = 0.0, landCz = 0.0;
    double latLandArea[18] = {}, latTotalArea[18] = {};

    for (int c = 0; c < numCells; ++c) {
        const double a = static_cast<double>(grid.area[c]);
        totalArea += a;
        const int bin = std::max(0, std::min(17, static_cast<int>(std::floor(((static_cast<double>(grid.latRad[c]) * 180.0) / PI_D + 90.0) / 10.0))));
        latTotalArea[bin] += a;
        if (world.landFrac[c] >= 0.5f) {
            totalLandArea += a;
            latLandArea[bin] += a;
            if (grid.latRad[c] >= 0.0f) northLandArea += a;
            landCx += static_cast<double>(grid.rx[c]) * a;
            landCy += static_cast<double>(grid.ry[c]) * a;
            landCz += static_cast<double>(grid.rz[c]) * a;
        }
    }

    PlanetGeographySummary summary;
    for (int i = 0; i < 18; ++i) {
        summary.latLandBins[i] = latTotalArea[i] > 0.0 ? static_cast<float>(latLandArea[i] / latTotalArea[i]) : 0.0f;
    }

    int continentCountActual = 0, islandCountActual = 0;
    std::vector<uint8_t> visited(static_cast<size_t>(numCells), 0);
    std::vector<int32_t> queue(static_cast<size_t>(numCells));
    const double continentAreaThreshold = totalArea * 0.0045;

    for (int c = 0; c < numCells; ++c) {
        if (world.landFrac[c] < 0.5f || visited[c]) continue;
        int qHead = 0, qTail = 0;
        queue[qTail++] = c;
        visited[c] = 1;
        double compArea = 0.0;
        while (qHead < qTail) {
            const int cur = queue[qHead++];
            compArea += static_cast<double>(grid.area[cur]);
            for (int d = 0; d < 4; ++d) {
                const int nb = grid.neighborIdx[static_cast<size_t>(cur) * 4u + static_cast<size_t>(d)];
                if (!visited[nb] && world.landFrac[nb] >= 0.5f) {
                    visited[nb] = 1;
                    queue[qTail++] = nb;
                }
            }
        }
        if (compArea >= continentAreaThreshold) continentCountActual++;
        else islandCountActual++;
    }

    summary.actualOceanFraction = static_cast<double>(oceanCount) / static_cast<double>(numCells);
    summary.maxNwpElevM = maxNwpElevM;
    summary.maxVisualElevM = maxVisualElevM;
    summary.continentCountActual = continentCountActual;
    summary.islandCountActual = islandCountActual;
    summary.landmassCount = continentCountActual + islandCountActual;
    summary.landSpreadScore = totalLandArea > 0.0
        ? clampD(1.0 - hypot3(landCx, landCy, landCz) / totalLandArea, 0.0, 1.0)
        : 1.0;
    summary.northLandFraction = totalLandArea > 0.0 ? northLandArea / totalLandArea : 0.5;
    return summary;
}

} // namespace weather
} // namespace windsim
