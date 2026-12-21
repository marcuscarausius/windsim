#pragma once

#include "weather/cubed_sphere.hpp"
#include "weather/nwp_state.hpp"

#include <cstdint>
#include <string>
#include <vector>

namespace windsim {
namespace weather {

/**
 * Compact 16-byte quantized weather cell for Fog-of-War local stencils (144 B for 3x3,
 * 400 B for 5x5) and World Owner god-view global slabs (~150 KB Brotli at C64).
 */
struct LocalWeatherCell16 {
    int16_t  u10EastQ;  // 0.01 m/s  ([-327.68, +327.67] m/s)
    int16_t  v10NorthQ; // 0.01 m/s
    uint16_t mslpQ;     // 0.05 hPa offset from 800.0 hPa ([800.0, 4076.75] hPa)
    uint16_t precipQ;   // 0.02 mm/day ([0, 1310.7] mm/day)
    int16_t  t2mQ;      // 0.01 deg C ([-327.68, +327.67] C)
    int16_t  tSfcQ;     // 0.01 deg C
    uint8_t  gustQ;     // 0.1 m/s ([0, 25.5] m/s)
    uint8_t  cloudQ;    // 0..255 -> [0..1]
    uint8_t  stormQ;    // 0..255 -> [0..1]
    uint8_t  capeQ;     // 25 J/kg ([0, 6375] J/kg)
};
static_assert(sizeof(LocalWeatherCell16) == 16, "LocalWeatherCell16 must be exactly 16 bytes");

struct DecodedWeatherCell {
    float u10EastMs;
    float v10NorthMs;
    float mslpHpa;
    float precipMmDay;
    float t2mC;
    float tSfcC;
    float gustMs;
    float cloudFrac;
    float stormIdx;
    float cape;
};

struct LocalWeatherStencil {
    int32_t gridN = 0;
    int32_t centerFace = 0;
    int32_t centerI = 0;
    int32_t centerJ = 0;
    int32_t halfWidth = 1; // 1 -> 3x3 (9 cells = 144 B), 2 -> 5x5 (25 cells = 400 B)
    double  simTimeSec = 0.0;
    std::vector<int32_t> cellIndices;
    std::vector<LocalWeatherCell16> cells;

    int sideLength() const { return 2 * halfWidth + 1; }
    size_t payloadBytes() const { return cells.size() * sizeof(LocalWeatherCell16); }
};

/** IEEE 802.3 CRC32 checksum for checkpoint integrity verification. */
uint32_t computeCrc32(const uint8_t* data, size_t len);

/** Pack/unpack a single cell to/from 16-byte wire representation. */
LocalWeatherCell16 quantizeWeatherCell(const CubedSphereGridHwy& grid, const NwpWorldState& world, int c);
DecodedWeatherCell decodeWeatherCell(const LocalWeatherCell16& q);

/**
 * Serialize complete lossless float32 3D/2D atmospheric state + static geography + PlanetParams
 * into a versioned binary checkpoint ("WSCK" v1 + CRC32). Guaranteed bit-exact resume across
 * SIMD widths (AVX-512, AVX2, NEON, WASM SIMD128) because padding is stripped during I/O.
 */
void serializeCheckpoint(
    const CubedSphereGridHwy& grid,
    const NwpWorldState& world,
    std::vector<uint8_t>& outBytes
);

/**
 * Deserialize a "WSCK" v1 checkpoint into `world` (validating magic, version, CRC32, and grid N).
 * Returns true on success; sets `errOut` on failure.
 */
bool deserializeCheckpoint(
    const uint8_t* data,
    size_t len,
    const CubedSphereGridHwy& grid,
    NwpWorldState& world,
    std::string* errOut = nullptr
);

/** Peek checkpoint grid resolution N and PlanetParams without full state allocation. */
bool inspectCheckpointHeader(
    const uint8_t* data,
    size_t len,
    int32_t& outN,
    PlanetParams& outParams,
    double& outSimTimeSec,
    int32_t& outStepCount
);

/**
 * Fog-of-War local stencil extractor (< 1 us): resolves (lat, lon) -> (face, i, j) and extracts
 * a (2*halfWidth + 1)^2 cross-face patch via resolveFaceTap(). Never leaks global storms.
 */
LocalWeatherStencil extractLocalStencil(
    const CubedSphereGridHwy& grid,
    const NwpWorldState& world,
    double latRad,
    double lonRad,
    int halfWidth = 1
);

/** Pack a LocalWeatherStencil into a flat WebSocket-ready binary frame (24B header + 16B/cell). */
void packLocalStencilBytes(const LocalWeatherStencil& stencil, std::vector<uint8_t>& outBytes);

/**
 * World Owner God-View global slab exporter ("WSOS" v1):
 * Quantizes all numCells to 16 B/cell, splits into 16 planar byte streams, and applies
 * 1D spatial delta encoding so Brotli/zstd compresses C64 (393 KB raw) down to ~150 KB.
 */
void exportOwnerGlobalSlab(
    const CubedSphereGridHwy& grid,
    const NwpWorldState& world,
    std::vector<uint8_t>& outBytes
);

/** Decode a "WSOS" v1 owner global slab back to quantized LocalWeatherCell16 array. */
bool decodeOwnerGlobalSlab(
    const uint8_t* data,
    size_t len,
    int32_t& outN,
    double& outSimTimeSec,
    std::vector<LocalWeatherCell16>& outCells
);

} // namespace weather
} // namespace windsim
