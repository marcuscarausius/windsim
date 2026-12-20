#pragma once

#include "math.hpp"
#include <cstdint>
#include <vector>

namespace windsim {

struct MeshEdgeData {
    int32_t vA = 0;
    int32_t vB = 0;
    int32_t triL = 0;
    int32_t triR = 0;
    float dihedralRad = 0.0f;
    uint8_t isSharp = 0;
};

struct HullMeshData {
    int32_t vertCount = 0;
    int32_t triCount = 0;
    // Flat hull-local positions [x0, y0, z0, ...] (length = vertCount * 3)
    std::vector<float> positions;
    // Triangle vertex indices [i0, i1, i2, ...] (length = triCount * 3)
    std::vector<uint32_t> indices;
    // Smooth neighbor triangle indices [nb0, nb1, nb2, ...] (-1 across sharp edges/boundaries)
    std::vector<int32_t> smoothNeighbors;
    // Unique manifold sharp edges (or all manifold edges; PanelHydro checks isSharp != 0)
    std::vector<MeshEdgeData> edges;
};

} // namespace windsim
