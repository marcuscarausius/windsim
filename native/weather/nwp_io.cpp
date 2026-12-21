#include "weather/nwp_io.hpp"

#include <algorithm>
#include <cmath>
#include <cstring>

namespace windsim {
namespace weather {

namespace {

static constexpr uint32_t CHECKPOINT_VERSION = 1u;
static constexpr size_t CHECKPOINT_HEADER_BYTES = 192u;
static constexpr uint32_t OWNER_SLAB_VERSION = 1u;
static constexpr size_t OWNER_SLAB_HEADER_BYTES = 32u;

static inline void wrU32(uint8_t* buf, size_t off, uint32_t v) { std::memcpy(buf + off, &v, 4); }
static inline void wrI32(uint8_t* buf, size_t off, int32_t v)  { std::memcpy(buf + off, &v, 4); }
static inline void wrF64(uint8_t* buf, size_t off, double v)   { std::memcpy(buf + off, &v, 8); }

static inline uint32_t rdU32(const uint8_t* buf, size_t off) { uint32_t v; std::memcpy(&v, buf + off, 4); return v; }
static inline int32_t  rdI32(const uint8_t* buf, size_t off) { int32_t v;  std::memcpy(&v, buf + off, 4); return v; }
static inline double   rdF64(const uint8_t* buf, size_t off) { double v;   std::memcpy(&v, buf + off, 8); return v; }

static inline int16_t clampI16(double v) {
    const double c = std::max(-32767.0, std::min(32767.0, std::round(v)));
    return static_cast<int16_t>(c);
}

static inline uint16_t clampU16(double v) {
    const double c = std::max(0.0, std::min(65535.0, std::round(v)));
    return static_cast<uint16_t>(c);
}

static inline uint8_t clampU8(double v) {
    const double c = std::max(0.0, std::min(255.0, std::round(v)));
    return static_cast<uint8_t>(c);
}

} // namespace

uint32_t computeCrc32(const uint8_t* data, size_t len) {
    static uint32_t table[256];
    static bool initialized = false;
    if (!initialized) {
        for (uint32_t i = 0; i < 256; ++i) {
            uint32_t c = i;
            for (int b = 0; b < 8; ++b) {
                c = (c & 1u) ? (0xEDB88320u ^ (c >> 1)) : (c >> 1);
            }
            table[i] = c;
        }
        initialized = true;
    }
    uint32_t crc = 0xFFFFFFFFu;
    for (size_t i = 0; i < len; ++i) {
        crc = table[(crc ^ data[i]) & 0xFFu] ^ (crc >> 8);
    }
    return crc ^ 0xFFFFFFFFu;
}

LocalWeatherCell16 quantizeWeatherCell(
    const CubedSphereGridHwy& grid,
    const NwpWorldState& world,
    int c
) {
    const float u10x = world.u10x[c];
    const float u10y = world.u10y[c];
    const float u10z = world.u10z[c];
    const float uEast = u10x * grid.eastX[c] + u10y * grid.eastY[c] + u10z * grid.eastZ[c];
    const float vNorth = u10x * grid.northX[c] + u10y * grid.northY[c] + u10z * grid.northZ[c];

    const float mslpHpa = world.mslp[c] * 0.01f;
    const float t2mC = world.t2m[c] - 273.15f;
    const float tSfcC = world.Ts[c] - 273.15f;

    LocalWeatherCell16 q{};
    q.u10EastQ  = clampI16(static_cast<double>(uEast) * 100.0);
    q.v10NorthQ = clampI16(static_cast<double>(vNorth) * 100.0);
    q.mslpQ     = clampU16((static_cast<double>(mslpHpa) - 800.0) * 20.0);
    q.precipQ   = clampU16(static_cast<double>(world.precipMmDay[c]) * 50.0);
    q.t2mQ      = clampI16(static_cast<double>(t2mC) * 100.0);
    q.tSfcQ     = clampI16(static_cast<double>(tSfcC) * 100.0);
    q.gustQ     = clampU8(static_cast<double>(world.gustBoost[c]) * 10.0);
    q.cloudQ    = clampU8(static_cast<double>(world.cloudFrac[c]) * 255.0);
    q.stormQ    = clampU8(static_cast<double>(world.stormIdx[c]) * 255.0);
    q.capeQ     = clampU8(static_cast<double>(world.cape[c]) / 25.0);
    return q;
}

DecodedWeatherCell decodeWeatherCell(const LocalWeatherCell16& q) {
    DecodedWeatherCell d{};
    d.u10EastMs   = static_cast<float>(q.u10EastQ) * 0.01f;
    d.v10NorthMs  = static_cast<float>(q.v10NorthQ) * 0.01f;
    d.mslpHpa     = 800.0f + static_cast<float>(q.mslpQ) * 0.05f;
    d.precipMmDay = static_cast<float>(q.precipQ) * 0.02f;
    d.t2mC        = static_cast<float>(q.t2mQ) * 0.01f;
    d.tSfcC       = static_cast<float>(q.tSfcQ) * 0.01f;
    d.gustMs      = static_cast<float>(q.gustQ) * 0.1f;
    d.cloudFrac   = static_cast<float>(q.cloudQ) / 255.0f;
    d.stormIdx    = static_cast<float>(q.stormQ) / 255.0f;
    d.cape        = static_cast<float>(q.capeQ) * 25.0f;
    return d;
}

void serializeCheckpoint(
    const CubedSphereGridHwy& grid,
    const NwpWorldState& world,
    std::vector<uint8_t>& outBytes
) {
    const int n = grid.numCells;
    const size_t S = static_cast<size_t>(grid.cellStride);

    // Payload float count:
    //   5 static 2D + 8 * 12 prognostic 3D + 6 surface 2D + 16 diag 2D = (27 + 96) * n = 123 * n floats
    const size_t payloadFloats = static_cast<size_t>(n) * (5u + 8u * NUM_LEVELS + 6u + 16u);
    const size_t payloadBytes = payloadFloats * sizeof(float);
    outBytes.assign(CHECKPOINT_HEADER_BYTES + payloadBytes, 0u);

    uint8_t* hdr = outBytes.data();
    std::memcpy(hdr, "WSCK", 4);
    wrU32(hdr, 4, CHECKPOINT_VERSION);
    wrI32(hdr, 8, grid.N);
    wrI32(hdr, 12, n);
    wrI32(hdr, 16, NUM_LEVELS);
    wrI32(hdr, 20, world.physicsInterval);
    const uint32_t flags =
        (world.enablePhysics ? 1u : 0u) |
        (world.enableHyperdiff ? 2u : 0u) |
        (world.params.diurnalCycle ? 4u : 0u) |
        (world.params.autoScaleOceanDepth ? 8u : 0u);
    wrU32(hdr, 24, flags);
    wrU32(hdr, 28, world.params.seed);
    wrI32(hdr, 32, world.stepCount);
    wrI32(hdr, 36, world.params.numPlates);
    wrI32(hdr, 40, world.params.continentCount);
    // [44..47] reserved for CRC32 written after payload copy

    wrF64(hdr, 48, world.dtDyn);
    wrF64(hdr, 56, world.nu4);
    wrF64(hdr, 64, world.simTimeSec);
    wrF64(hdr, 72, world.prevPsTimeSec);
    wrF64(hdr, 80, world.params.radiusM);
    wrF64(hdr, 88, world.params.dayLengthSec);
    wrF64(hdr, 96, world.params.yearDays);
    wrF64(hdr, 104, world.params.axialTiltDeg);
    wrF64(hdr, 112, world.params.solarConstant);
    wrF64(hdr, 120, world.params.oceanMixedLayerM);
    wrF64(hdr, 128, world.params.oceanFraction);
    wrF64(hdr, 136, world.params.maxMountainM);
    wrF64(hdr, 144, world.params.continentSpread);
    wrF64(hdr, 152, world.params.coastRoughness);
    wrF64(hdr, 160, world.params.islandDensity);
    wrF64(hdr, 168, world.params.islandArcStrength);
    wrF64(hdr, 176, world.params.islandScale);
    wrF64(hdr, 184, world.params.initialDayOfYear);

    uint8_t* dst = outBytes.data() + CHECKPOINT_HEADER_BYTES;
    auto writePlane = [&](const float* src) {
        const size_t bytes = static_cast<size_t>(n) * sizeof(float);
        std::memcpy(dst, src, bytes);
        dst += bytes;
    };
    auto write3D = [&](const std::vector<float>& arr) {
        for (int k = 0; k < NUM_LEVELS; ++k) {
            writePlane(arr.data() + static_cast<size_t>(k) * S);
        }
    };

    // Static geography
    writePlane(world.elevM.data());
    writePlane(world.landFrac.data());
    writePlane(world.albedoBase.data());
    writePlane(world.roughnessZ0.data());
    writePlane(world.visualElevM.data());

    // Prognostic 3D fields (lossless float32)
    write3D(world.s0.vx);
    write3D(world.s0.vy);
    write3D(world.s0.vz);
    write3D(world.s0.theta);
    write3D(world.s0.q);
    write3D(world.phiPrime);
    write3D(world.omega);
    write3D(world.cloud);

    // 2D surface state
    writePlane(world.s0.ps.data());
    writePlane(world.Ts.data());
    writePlane(world.ws.data());
    writePlane(world.precipRate.data());
    writePlane(world.oceanMixDepth.data());
    writePlane(world.prevPs.data());

    // 2D diagnostics
    writePlane(world.u10x.data());
    writePlane(world.u10y.data());
    writePlane(world.u10z.data());
    writePlane(world.mslp.data());
    writePlane(world.cape.data());
    writePlane(world.cin.data());
    writePlane(world.stormIdx.data());
    writePlane(world.precipMmDay.data());
    writePlane(world.cloudFrac.data());
    writePlane(world.deepShear.data());
    writePlane(world.v500Mag.data());
    writePlane(world.omega700.data());
    writePlane(world.t2m.data());
    writePlane(world.insolation.data());
    writePlane(world.gustBoost.data());
    writePlane(world.pTendPaHr.data());

    const uint32_t crc = computeCrc32(outBytes.data() + CHECKPOINT_HEADER_BYTES, payloadBytes);
    wrU32(hdr, 44, crc);
}

bool inspectCheckpointHeader(
    const uint8_t* data,
    size_t len,
    int32_t& outN,
    PlanetParams& outParams,
    double& outSimTimeSec,
    int32_t& outStepCount
) {
    if (!data || len < CHECKPOINT_HEADER_BYTES) return false;
    if (std::memcmp(data, "WSCK", 4) != 0) return false;
    if (rdU32(data, 4) != CHECKPOINT_VERSION) return false;
    if (rdI32(data, 16) != NUM_LEVELS) return false;

    outN = rdI32(data, 8);
    const uint32_t flags = rdU32(data, 24);
    outParams.seed = rdU32(data, 28);
    outStepCount = rdI32(data, 32);
    outParams.numPlates = rdI32(data, 36);
    outParams.continentCount = rdI32(data, 40);
    outSimTimeSec = rdF64(data, 64);
    outParams.radiusM = rdF64(data, 80);
    outParams.dayLengthSec = rdF64(data, 88);
    outParams.yearDays = rdF64(data, 96);
    outParams.axialTiltDeg = rdF64(data, 104);
    outParams.solarConstant = rdF64(data, 112);
    outParams.oceanMixedLayerM = rdF64(data, 120);
    outParams.oceanFraction = rdF64(data, 128);
    outParams.maxMountainM = rdF64(data, 136);
    outParams.continentSpread = rdF64(data, 144);
    outParams.coastRoughness = rdF64(data, 152);
    outParams.islandDensity = rdF64(data, 160);
    outParams.islandArcStrength = rdF64(data, 168);
    outParams.islandScale = rdF64(data, 176);
    outParams.initialDayOfYear = rdF64(data, 184);
    outParams.diurnalCycle = (flags & 4u) != 0;
    outParams.autoScaleOceanDepth = (flags & 8u) != 0;
    return true;
}

bool deserializeCheckpoint(
    const uint8_t* data,
    size_t len,
    const CubedSphereGridHwy& grid,
    NwpWorldState& world,
    std::string* errOut
) {
    auto fail = [&](const char* msg) {
        if (errOut) *errOut = msg;
        return false;
    };
    if (!data || len < CHECKPOINT_HEADER_BYTES) return fail("Checkpoint buffer too small");
    if (std::memcmp(data, "WSCK", 4) != 0) return fail("Invalid checkpoint magic");
    if (rdU32(data, 4) != CHECKPOINT_VERSION) return fail("Unsupported checkpoint version");

    const int32_t ckN = rdI32(data, 8);
    const int32_t ckCells = rdI32(data, 12);
    const int32_t ckLevels = rdI32(data, 16);
    if (ckN != grid.N || ckCells != grid.numCells || ckLevels != NUM_LEVELS) {
        return fail("Checkpoint grid dimensions do not match active CubedSphereGrid");
    }

    const size_t payloadFloats = static_cast<size_t>(ckCells) * (5u + 8u * NUM_LEVELS + 6u + 16u);
    const size_t expectedBytes = CHECKPOINT_HEADER_BYTES + payloadFloats * sizeof(float);
    if (len < expectedBytes) return fail("Truncated checkpoint payload");

    const uint32_t expectedCrc = rdU32(data, 44);
    const uint32_t actualCrc = computeCrc32(data + CHECKPOINT_HEADER_BYTES, payloadFloats * sizeof(float));
    if (expectedCrc != actualCrc) return fail("Checkpoint CRC32 checksum mismatch");

    PlanetParams p;
    int32_t dummyN = 0, stepCount = 0;
    double simTime = 0.0;
    inspectCheckpointHeader(data, len, dummyN, p, simTime, stepCount);

    const uint32_t flags = rdU32(data, 24);
    const int32_t physInt = rdI32(data, 20);
    const double dtDyn = rdF64(data, 48);
    const double nu4 = rdF64(data, 56);
    const double prevPsTime = rdF64(data, 72);

    world.allocate(grid, p, dtDyn, physInt, (flags & 1u) != 0, (flags & 2u) != 0);
    world.nu4 = nu4;
    world.simTimeSec = simTime;
    world.stepCount = stepCount;
    world.prevPsTimeSec = prevPsTime;

    const int n = grid.numCells;
    const size_t S = static_cast<size_t>(grid.cellStride);
    const uint8_t* src = data + CHECKPOINT_HEADER_BYTES;
    auto readPlane = [&](float* dst) {
        const size_t bytes = static_cast<size_t>(n) * sizeof(float);
        std::memcpy(dst, src, bytes);
        src += bytes;
    };
    auto read3D = [&](std::vector<float>& arr) {
        for (int k = 0; k < NUM_LEVELS; ++k) {
            readPlane(arr.data() + static_cast<size_t>(k) * S);
        }
    };

    readPlane(world.elevM.data());
    readPlane(world.landFrac.data());
    readPlane(world.albedoBase.data());
    readPlane(world.roughnessZ0.data());
    readPlane(world.visualElevM.data());

    read3D(world.s0.vx);
    read3D(world.s0.vy);
    read3D(world.s0.vz);
    read3D(world.s0.theta);
    read3D(world.s0.q);
    read3D(world.phiPrime);
    read3D(world.omega);
    read3D(world.cloud);

    readPlane(world.s0.ps.data());
    readPlane(world.Ts.data());
    readPlane(world.ws.data());
    readPlane(world.precipRate.data());
    readPlane(world.oceanMixDepth.data());
    readPlane(world.prevPs.data());

    readPlane(world.u10x.data());
    readPlane(world.u10y.data());
    readPlane(world.u10z.data());
    readPlane(world.mslp.data());
    readPlane(world.cape.data());
    readPlane(world.cin.data());
    readPlane(world.stormIdx.data());
    readPlane(world.precipMmDay.data());
    readPlane(world.cloudFrac.data());
    readPlane(world.deepShear.data());
    readPlane(world.v500Mag.data());
    readPlane(world.omega700.data());
    readPlane(world.t2m.data());
    readPlane(world.insolation.data());
    readPlane(world.gustBoost.data());
    readPlane(world.pTendPaHr.data());

    return true;
}

LocalWeatherStencil extractLocalStencil(
    const CubedSphereGridHwy& grid,
    const NwpWorldState& world,
    double latRad,
    double lonRad,
    int halfWidth
) {
    const int hw = std::max(0, std::min(8, halfWidth));
    const double cosLat = std::cos(latRad);
    const double rx = cosLat * std::cos(lonRad);
    const double ry = cosLat * std::sin(lonRad);
    const double rz = std::sin(latRad);

    const FaceCoords fc = unitVecToFaceCoords(rx, ry, rz, grid.N);
    const int i0 = std::max(0, std::min(grid.N - 1, fc.i));
    const int j0 = std::max(0, std::min(grid.N - 1, fc.j));

    const int side = 2 * hw + 1;
    LocalWeatherStencil st;
    st.gridN = grid.N;
    st.centerFace = fc.face;
    st.centerI = i0;
    st.centerJ = j0;
    st.halfWidth = hw;
    st.simTimeSec = world.simTimeSec;
    st.cellIndices.resize(static_cast<size_t>(side * side));
    st.cells.resize(static_cast<size_t>(side * side));

    size_t idx = 0;
    for (int dj = -hw; dj <= hw; ++dj) {
        for (int di = -hw; di <= hw; ++di) {
            const int c = resolveFaceTap(fc.face, i0 + di, j0 + dj, grid.N);
            st.cellIndices[idx] = c;
            st.cells[idx] = quantizeWeatherCell(grid, world, c);
            idx++;
        }
    }
    return st;
}

void packLocalStencilBytes(const LocalWeatherStencil& st, std::vector<uint8_t>& outBytes) {
    static constexpr size_t HDR = 24u;
    const size_t body = st.cells.size() * sizeof(LocalWeatherCell16);
    outBytes.resize(HDR + body);
    uint8_t* h = outBytes.data();
    std::memcpy(h, "WSLS", 4);
    h[4] = static_cast<uint8_t>(st.centerFace);
    h[5] = static_cast<uint8_t>(st.halfWidth);
    const uint16_t n16 = static_cast<uint16_t>(st.gridN);
    std::memcpy(h + 6, &n16, 2);
    wrI32(h, 8, st.centerI);
    wrI32(h, 12, st.centerJ);
    wrF64(h, 16, st.simTimeSec);
    if (body > 0) {
        std::memcpy(outBytes.data() + HDR, st.cells.data(), body);
    }
}

void exportOwnerGlobalSlab(
    const CubedSphereGridHwy& grid,
    const NwpWorldState& world,
    std::vector<uint8_t>& outBytes
) {
    const int n = grid.numCells;
    const size_t bodyBytes = static_cast<size_t>(n) * 16u;
    outBytes.assign(OWNER_SLAB_HEADER_BYTES + bodyBytes, 0u);

    uint8_t* hdr = outBytes.data();
    std::memcpy(hdr, "WSOS", 4);
    wrU32(hdr, 4, OWNER_SLAB_VERSION);
    wrI32(hdr, 8, grid.N);
    wrI32(hdr, 12, n);
    wrF64(hdr, 16, world.simTimeSec);

    // Planar byte-split + 1D spatial delta across 16 byte streams for high Brotli/zstd ratio
    uint8_t* planes = outBytes.data() + OWNER_SLAB_HEADER_BYTES;
    uint8_t prev[16] = {};
    for (int c = 0; c < n; ++c) {
        const LocalWeatherCell16 cell = quantizeWeatherCell(grid, world, c);
        uint8_t raw[16];
        std::memcpy(raw, &cell, 16);
        for (int b = 0; b < 16; ++b) {
            const uint8_t cur = raw[b];
            planes[static_cast<size_t>(b) * static_cast<size_t>(n) + static_cast<size_t>(c)] =
                static_cast<uint8_t>(cur - prev[b]);
            prev[b] = cur;
        }
    }
    const uint32_t crc = computeCrc32(planes, bodyBytes);
    wrU32(hdr, 24, crc);
    wrI32(hdr, 28, world.stepCount);
}

bool decodeOwnerGlobalSlab(
    const uint8_t* data,
    size_t len,
    int32_t& outN,
    double& outSimTimeSec,
    std::vector<LocalWeatherCell16>& outCells
) {
    if (!data || len < OWNER_SLAB_HEADER_BYTES) return false;
    if (std::memcmp(data, "WSOS", 4) != 0) return false;
    if (rdU32(data, 4) != OWNER_SLAB_VERSION) return false;

    outN = rdI32(data, 8);
    const int32_t n = rdI32(data, 12);
    outSimTimeSec = rdF64(data, 16);
    const uint32_t expectedCrc = rdU32(data, 24);
    const size_t bodyBytes = static_cast<size_t>(n) * 16u;
    if (n <= 0 || len < OWNER_SLAB_HEADER_BYTES + bodyBytes) return false;

    const uint8_t* planes = data + OWNER_SLAB_HEADER_BYTES;
    if (computeCrc32(planes, bodyBytes) != expectedCrc) return false;

    outCells.resize(static_cast<size_t>(n));
    uint8_t acc[16] = {};
    for (int c = 0; c < n; ++c) {
        uint8_t raw[16];
        for (int b = 0; b < 16; ++b) {
            acc[b] = static_cast<uint8_t>(
                acc[b] + planes[static_cast<size_t>(b) * static_cast<size_t>(n) + static_cast<size_t>(c)]);
            raw[b] = acc[b];
        }
        std::memcpy(&outCells[c], raw, 16);
    }
    return true;
}

} // namespace weather
} // namespace windsim
