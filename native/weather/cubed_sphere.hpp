#pragma once

#include "weather/planet_config.hpp"

#include <cstdint>
#include <vector>

namespace windsim {
namespace weather {

struct FaceCoords {
    int face = 0;
    double fi = 0.0;
    double fj = 0.0;
    int i = 0;
    int j = 0;
};

struct BilinearTap {
    int c00 = 0;
    int c10 = 0;
    int c01 = 0;
    int c11 = 0;
    float wx = 0.0f;
    float wy = 0.0f;
};

void faceAlphaBetaToUnitVec(int f, double alpha, double beta, double& x, double& y, double& z);
FaceCoords unitVecToFaceCoords(double x, double y, double z, int N);
int unitVecToCellIndex(double x, double y, double z, int N);
int resolveFaceTap(int face, int ix, int jy, int N);
BilinearTap lookupBilinear(double x, double y, double z, int N);

/**
 * Immutable static equiangular cubed-sphere geometry in SoA layout.
 * Shared read-only across any number of Realm worlds at the same resolution N!
 */
struct CubedSphereGridHwy {
    int N = 0;
    int numCells = 0;
    int cellStride = 0; // padded to multiple of 16 floats for AVX-512/AVX2/WASM SIMD
    double radiusM = 6371000.0;
    double meanDxM = 0.0;
    double minDxM = 0.0;

    // Cell-centered geometry (each length = cellStride)
    std::vector<float> rx, ry, rz;
    std::vector<float> area, invArea;
    std::vector<float> eastX, eastY, eastZ;
    std::vector<float> northX, northY, northZ;
    std::vector<float> sinLat, cosLat, latRad, lonRad;

    // Per-direction WLS gradient weights & Laplacian weights (4 * cellStride, indexed [d * cellStride + c])
    std::vector<float> wGradX, wGradY, wGradZ, wLap;

    // Per-direction precomputed static edge geometry (4 * cellStride, indexed [d * cellStride + c])
    std::vector<float> nx, ny, nz, edgeLen;
    std::vector<float> mx, my, mz, invDistCenter;
    std::vector<float> ex, ey, ez, cosNO;
    std::vector<float> drmX, drmY, drmZ; // cell center -> edge midpoint in r_c tangent plane
    std::vector<float> nrmX, nrmY, nrmZ; // neighbor center -> edge midpoint in r_nb tangent plane (precomputed!)
    std::vector<float> sCM_x, sCM_y, sCM_z; // (r_c + m) / (1 + r_c . m)
    std::vector<float> sNM_x, sNM_y, sNM_z; // (r_nb + m) / (1 + r_nb . m)
    std::vector<float> sNC_x, sNC_y, sNC_z; // (r_nb + r_c) / (1 + r_nb . r_c)

    // Direct 4-neighbor connectivity (numCells * 4, indexed [c * 4 + d])
    std::vector<int32_t> neighborIdx;
    std::vector<uint8_t> neighborRevDir;

    // Perimeter cell indices (6 * (4*N - 4) cells where i==0 || i==N-1 || j==0 || j==N-1)
    std::vector<int32_t> perimeterCells;
};

CubedSphereGridHwy buildCubedSphereGridHwy(int N, double radiusM = 6371000.0);

} // namespace weather
} // namespace windsim
