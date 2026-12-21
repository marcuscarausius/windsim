#if defined(_WIN32) && !defined(_CRT_SECURE_NO_WARNINGS)
#define _CRT_SECURE_NO_WARNINGS
#endif
/**
 * WindSim Authoritative Native C++17 + Google Highway Weather Server (`windsim_weather_server`).
 *
 * Zero external dependencies (Win32 Winsock2 / Linux POSIX sockets + std::thread + OpenMP).
 * Runs the canonical 12-level Global NWP solver (`NwpHwySolver`) on a background thread at
 * configurable real-time speed (1x..Max RT) while exposing a lightweight HTTP/1.1 API for:
 *   - GET  /health                         (public GCP health probe)
 *   - GET  /api/status                     (JSON server telemetry, world params & climate summary)
 *   - GET  /api/geography                  ("WSGO" v1 static terrain/bathymetry/landmask planes)
 *   - GET  /api/slab                       ("WSOS" v1 Owner God-View 16B/cell planar-delta slab)
 *   - GET  /api/checkpoint                 ("WSCK" v1 lossless float32 checkpoint download)
 *   - POST /api/checkpoint                 ("WSCK" v1 hot-swap upload — warm-start from local WGSL!)
 *   - POST /api/control                    (JSON: paused, speedRt, step, save, reset)
 *   - GET  /api/sample?lat=deg&lon=deg     (JSON continuous C^0 WeatherFeed + sea-state sample)
 *   - GET  /api/stencil?lat=deg&lon=deg&hw=1 ("WSLS" 144B/400B Fog-of-War local player stencil)
 */

#include "core/thread_pool.hpp"
#include "weather/nwp_dynamics.hpp"
#include "weather/nwp_io.hpp"
#include "weather/nwp_solver.hpp"
#include "weather/planet_config.hpp"
#include "weather/weather_feed.hpp"

#include <algorithm>
#include <atomic>
#include <chrono>
#include <cmath>
#include <csignal>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <fstream>
#include <iomanip>
#include <iostream>
#include <mutex>
#include <sstream>
#include <string>
#include <thread>
#include <unordered_map>
#include <vector>

#if defined(_WIN32)
#ifndef NOMINMAX
#define NOMINMAX
#endif
#ifndef _CRT_SECURE_NO_WARNINGS
#define _CRT_SECURE_NO_WARNINGS
#endif
#include <winsock2.h>
#include <ws2tcpip.h>
using SocketFd = SOCKET;
static constexpr SocketFd INVALID_SOCK = INVALID_SOCKET;
static inline void closeSocket(SocketFd s) { closesocket(s); }
#else
#include <arpa/inet.h>
#include <netinet/in.h>
#include <sys/socket.h>
#include <sys/time.h>
#include <unistd.h>
using SocketFd = int;
static constexpr SocketFd INVALID_SOCK = -1;
static inline void closeSocket(SocketFd s) { close(s); }
#endif

using namespace windsim::weather;

namespace {

static constexpr size_t MAX_HTTP_HEADER_BYTES = 64u * 1024u;
static constexpr size_t MAX_HTTP_BODY_BYTES = 64u * 1024u * 1024u; // 64 MB (> C96 WSCK ~26 MB)
static constexpr double PI_VAL = 3.14159265358979323846;

std::atomic<bool> gRunning{true};
SocketFd gListenSock = INVALID_SOCK;

void onSignal(int) {
    gRunning.store(false);
    if (gListenSock != INVALID_SOCK) {
        closeSocket(gListenSock);
        gListenSock = INVALID_SOCK;
    }
}

struct ServerConfig {
    std::string host = "0.0.0.0";
    int port = 8787;
    int threads = 0; // 0 = auto
    int gridN = 64;
    uint32_t seed = 1337u;
    double targetSpeedRt = 24.0; // 0 = max speed
    bool startPaused = false;
    std::string checkpointPath;
    std::string autosavePath;
    double autosaveIntervalSec = 300.0;
    std::string authToken;
    std::string corsOrigin = "*";
};

struct WeatherServerState {
    std::mutex mtx;
    NwpHwySolver solver;
    std::unordered_map<int, std::shared_ptr<const CubedSphereGridHwy>> gridCache;
    GlobalDiagnosticsSummary cachedSummary{};
    uint64_t worldVersion = 1;
    bool paused = false;
    double targetSpeedRt = 24.0;
    double msPerStepSmooth = 0.0;
    double stepsPerSecSmooth = 0.0;
    double effectiveRtSmooth = 0.0;
    std::chrono::steady_clock::time_point startTime = std::chrono::steady_clock::now();
    std::chrono::steady_clock::time_point lastSummaryTime = std::chrono::steady_clock::now();
    std::chrono::steady_clock::time_point lastAutosaveTime = std::chrono::steady_clock::now();

    std::shared_ptr<const CubedSphereGridHwy> getOrBuildGrid(int N, double radiusM) {
        auto it = gridCache.find(N);
        if (it != gridCache.end() && std::abs(it->second->radiusM - radiusM) < 1.0) {
            return it->second;
        }
        auto g = std::make_shared<CubedSphereGridHwy>(buildCubedSphereGridHwy(N, radiusM));
        gridCache[N] = g;
        return g;
    }

    bool loadCheckpointBytesLocked(const uint8_t* data, size_t len, std::string& errOut) {
        int32_t ckN = 0;
        int32_t ckStep = 0;
        double ckTime = 0.0;
        PlanetParams ckParams;
        if (!inspectCheckpointHeader(data, len, ckN, ckParams, ckTime, ckStep)) {
            errOut = "Invalid WSCK v1 checkpoint header";
            return false;
        }
        if (ckN < 8 || ckN > 192) {
            errOut = "Unsupported checkpoint grid resolution N";
            return false;
        }
        auto g = getOrBuildGrid(ckN, ckParams.radiusM);
        NwpWorldState tmpWorld;
        if (!deserializeCheckpoint(data, len, *g, tmpWorld, &errOut)) {
            return false;
        }
        solver.attachSharedGrid(
            g, tmpWorld.params, tmpWorld.dtDyn, tmpWorld.physicsInterval,
            tmpWorld.enablePhysics, tmpWorld.enableHyperdiff);
        solver.world() = std::move(tmpWorld);
        cachedSummary = solver.computeSummary();
        lastSummaryTime = std::chrono::steady_clock::now();
        worldVersion++;
        return true;
    }

    bool saveCheckpointFileLocked(const std::string& path, std::string& errOut) const {
        if (path.empty()) return false;
        std::vector<uint8_t> bytes;
        serializeCheckpoint(solver.grid(), solver.world(), bytes);
        const std::string tmpPath = path + ".tmp";
        std::ofstream ofs(tmpPath, std::ios::binary | std::ios::trunc);
        if (!ofs) {
            errOut = "Failed to open temporary checkpoint file: " + tmpPath;
            return false;
        }
        ofs.write(reinterpret_cast<const char*>(bytes.data()), static_cast<std::streamsize>(bytes.size()));
        ofs.close();
        if (!ofs) {
            errOut = "Failed to write temporary checkpoint file: " + tmpPath;
            return false;
        }
        std::remove(path.c_str());
        if (std::rename(tmpPath.c_str(), path.c_str()) != 0) {
            errOut = "Failed to rename checkpoint file into place: " + path;
            return false;
        }
        return true;
    }
};

std::string toLower(std::string s) {
    for (char& ch : s) {
        if (ch >= 'A' && ch <= 'Z') ch = static_cast<char>(ch - 'A' + 'a');
    }
    return s;
}

std::string trim(const std::string& s) {
    size_t a = 0;
    while (a < s.size() && (s[a] == ' ' || s[a] == '\t' || s[a] == '\r' || s[a] == '\n')) a++;
    size_t b = s.size();
    while (b > a && (s[b - 1] == ' ' || s[b - 1] == '\t' || s[b - 1] == '\r' || s[b - 1] == '\n')) b--;
    return s.substr(a, b - a);
}

bool sendAll(SocketFd sock, const uint8_t* data, size_t len) {
    size_t sent = 0;
    while (sent < len) {
#if defined(_WIN32)
        const int chunk = static_cast<int>(std::min<size_t>(len - sent, 1u << 20));
        const int n = send(sock, reinterpret_cast<const char*>(data + sent), chunk, 0);
#else
        const size_t chunk = std::min<size_t>(len - sent, 1u << 20);
        const ssize_t n = send(sock, data + sent, chunk, MSG_NOSIGNAL);
#endif
        if (n <= 0) return false;
        sent += static_cast<size_t>(n);
    }
    return true;
}

struct HttpRequest {
    std::string method;
    std::string path;
    std::string query;
    std::unordered_map<std::string, std::string> headers;
    std::vector<uint8_t> body;
};

bool readHttpRequest(SocketFd sock, HttpRequest& req) {
    std::string raw;
    raw.reserve(4096);
    char buf[4096];
    size_t headerEnd = std::string::npos;

    while (headerEnd == std::string::npos) {
#if defined(_WIN32)
        const int n = recv(sock, buf, static_cast<int>(sizeof(buf)), 0);
#else
        const ssize_t n = recv(sock, buf, sizeof(buf), 0);
#endif
        if (n <= 0) return false;
        raw.append(buf, static_cast<size_t>(n));
        if (raw.size() > MAX_HTTP_HEADER_BYTES && raw.find("\r\n\r\n") == std::string::npos) {
            return false;
        }
        headerEnd = raw.find("\r\n\r\n");
    }

    const std::string headerBlock = raw.substr(0, headerEnd);
    std::istringstream iss(headerBlock);
    std::string reqLine;
    if (!std::getline(iss, reqLine)) return false;
    reqLine = trim(reqLine);

    std::istringstream rl(reqLine);
    std::string target;
    std::string version;
    if (!(rl >> req.method >> target >> version)) return false;

    const size_t qpos = target.find('?');
    if (qpos != std::string::npos) {
        req.path = target.substr(0, qpos);
        req.query = target.substr(qpos + 1);
    } else {
        req.path = target;
    }

    std::string line;
    while (std::getline(iss, line)) {
        line = trim(line);
        if (line.empty()) continue;
        const size_t colon = line.find(':');
        if (colon != std::string::npos) {
            req.headers[toLower(trim(line.substr(0, colon)))] = trim(line.substr(colon + 1));
        }
    }

    size_t contentLen = 0;
    auto itCl = req.headers.find("content-length");
    if (itCl != req.headers.end()) {
        contentLen = static_cast<size_t>(std::strtoull(itCl->second.c_str(), nullptr, 10));
        if (contentLen > MAX_HTTP_BODY_BYTES) return false;
    }

    const size_t bodyStart = headerEnd + 4;
    req.body.resize(contentLen);
    size_t already = 0;
    if (raw.size() > bodyStart && contentLen > 0) {
        already = std::min(contentLen, raw.size() - bodyStart);
        std::memcpy(req.body.data(), raw.data() + bodyStart, already);
    }
    while (already < contentLen) {
#if defined(_WIN32)
        const int chunk = static_cast<int>(std::min<size_t>(contentLen - already, 1u << 16));
        const int n = recv(sock, reinterpret_cast<char*>(req.body.data() + already), chunk, 0);
#else
        const size_t chunk = std::min<size_t>(contentLen - already, 1u << 16);
        const ssize_t n = recv(sock, req.body.data() + already, chunk, 0);
#endif
        if (n <= 0) return false;
        already += static_cast<size_t>(n);
    }
    return true;
}

void sendHttpResponse(
    SocketFd sock,
    int code,
    const char* reason,
    const std::string& contentType,
    const uint8_t* body,
    size_t bodyLen,
    const std::string& corsOrigin,
    const std::string& extraHeaders = ""
) {
    std::ostringstream hdr;
    hdr << "HTTP/1.1 " << code << " " << reason << "\r\n"
        << "Content-Type: " << contentType << "\r\n"
        << "Content-Length: " << bodyLen << "\r\n"
        << "Access-Control-Allow-Origin: " << corsOrigin << "\r\n"
        << "Access-Control-Allow-Methods: GET, POST, OPTIONS\r\n"
        << "Access-Control-Allow-Headers: Content-Type, Authorization\r\n"
        << "Access-Control-Expose-Headers: X-World-Version, Content-Disposition\r\n"
        << "Cache-Control: no-store\r\n"
        << "Connection: close\r\n"
        << extraHeaders
        << "\r\n";
    const std::string h = hdr.str();
    sendAll(sock, reinterpret_cast<const uint8_t*>(h.data()), h.size());
    if (body && bodyLen > 0) {
        sendAll(sock, body, bodyLen);
    }
}

void sendJson(SocketFd sock, int code, const char* reason, const std::string& json, const std::string& cors) {
    sendHttpResponse(
        sock, code, reason, "application/json; charset=utf-8",
        reinterpret_cast<const uint8_t*>(json.data()), json.size(), cors);
}

std::string getQueryParam(const std::string& query, const std::string& key, const std::string& defVal = "") {
    size_t pos = 0;
    while (pos < query.size()) {
        size_t amp = query.find('&', pos);
        if (amp == std::string::npos) amp = query.size();
        const std::string pair = query.substr(pos, amp - pos);
        const size_t eq = pair.find('=');
        if (eq != std::string::npos && pair.substr(0, eq) == key) {
            return pair.substr(eq + 1);
        }
        pos = amp + 1;
    }
    return defVal;
}

bool extractJsonBool(const std::string& json, const std::string& key, bool& outVal) {
    const std::string pat = "\"" + key + "\"";
    size_t p = json.find(pat);
    if (p == std::string::npos) return false;
    p = json.find(':', p + pat.size());
    if (p == std::string::npos) return false;
    p++;
    while (p < json.size() && (json[p] == ' ' || json[p] == '\t' || json[p] == '\n' || json[p] == '\r')) p++;
    if (json.compare(p, 4, "true") == 0) { outVal = true; return true; }
    if (json.compare(p, 5, "false") == 0) { outVal = false; return true; }
    return false;
}

bool extractJsonNumber(const std::string& json, const std::string& key, double& outVal) {
    const std::string pat = "\"" + key + "\"";
    size_t p = json.find(pat);
    if (p == std::string::npos) return false;
    p = json.find(':', p + pat.size());
    if (p == std::string::npos) return false;
    p++;
    while (p < json.size() && (json[p] == ' ' || json[p] == '\t' || json[p] == '\n' || json[p] == '\r')) p++;
    char* endPtr = nullptr;
    const double v = std::strtod(json.c_str() + p, &endPtr);
    if (endPtr == json.c_str() + p) return false;
    outVal = v;
    return true;
}

void packGeographyBytes(const CubedSphereGridHwy& grid, const NwpWorldState& world, uint64_t version, std::vector<uint8_t>& out) {
    static constexpr size_t HDR = 32u;
    const size_t n = static_cast<size_t>(grid.numCells);
    const size_t bodyBytes = n * 5u * sizeof(float);
    out.assign(HDR + bodyBytes, 0u);
    uint8_t* h = out.data();
    std::memcpy(h, "WSGO", 4);
    const uint32_t ver = 1u;
    const int32_t gN = grid.N;
    const int32_t nCells = grid.numCells;
    std::memcpy(h + 4, &ver, 4);
    std::memcpy(h + 8, &gN, 4);
    std::memcpy(h + 12, &nCells, 4);
    std::memcpy(h + 16, &version, 8);
    std::memcpy(h + 24, &world.params.seed, 4);
    uint8_t* dst = out.data() + HDR;
    auto wr = [&](const std::vector<float>& v) {
        std::memcpy(dst, v.data(), n * sizeof(float));
        dst += n * sizeof(float);
    };
    wr(world.elevM);
    wr(world.landFrac);
    wr(world.albedoBase);
    wr(world.roughnessZ0);
    wr(world.visualElevM);
    const uint32_t crc = computeCrc32(out.data() + HDR, bodyBytes);
    std::memcpy(h + 28, &crc, 4);
}

std::string buildStatusJson(const WeatherServerState& st) {
    const auto& g = st.solver.grid();
    const auto& w = st.solver.world();
    const auto& p = w.params;
    const auto& s = st.cachedSummary;
    const double uptimeSec = std::chrono::duration<double>(
        std::chrono::steady_clock::now() - st.startTime).count();
    const double ramMb =
        static_cast<double>(g.cellStride) * (5.0 + 8.0 * NUM_LEVELS + 6.0 + 16.0) * 4.0 / (1024.0 * 1024.0);

    std::ostringstream j;
    j << std::fixed << std::setprecision(4);
    j << "{"
      << "\"ok\":true,"
      << "\"server\":{"
      << "\"target\":\"" << weatherHighwayTargetName() << "\","
      << "\"threads\":" << windsim::ParallelRuntime::instance().numThreads() << ","
      << "\"uptimeSec\":" << uptimeSec << ","
      << "\"worldVersion\":" << st.worldVersion << ","
      << "\"paused\":" << (st.paused ? "true" : "false") << ","
      << "\"targetSpeedRt\":" << st.targetSpeedRt << ","
      << "\"msPerStep\":" << st.msPerStepSmooth << ","
      << "\"stepsPerSec\":" << st.stepsPerSecSmooth << ","
      << "\"effectiveRt\":" << st.effectiveRtSmooth << ","
      << "\"persistentRamMb\":" << ramMb
      << "},"
      << "\"world\":{"
      << "\"gridN\":" << g.N << ","
      << "\"numCells\":" << g.numCells << ","
      << "\"dtDyn\":" << w.dtDyn << ","
      << "\"simTimeSec\":" << w.simTimeSec << ","
      << "\"stepCount\":" << w.stepCount << ","
      << "\"params\":{"
      << "\"seed\":" << p.seed << ","
      << "\"radiusM\":" << p.radiusM << ","
      << "\"dayLengthSec\":" << p.dayLengthSec << ","
      << "\"yearDays\":" << p.yearDays << ","
      << "\"axialTiltDeg\":" << p.axialTiltDeg << ","
      << "\"solarConstant\":" << p.solarConstant << ","
      << "\"oceanMixedLayerM\":" << p.oceanMixedLayerM << ","
      << "\"autoScaleOceanDepth\":" << (p.autoScaleOceanDepth ? "true" : "false") << ","
      << "\"oceanFraction\":" << p.oceanFraction << ","
      << "\"maxMountainM\":" << p.maxMountainM << ","
      << "\"numPlates\":" << p.numPlates << ","
      << "\"continentCount\":" << p.continentCount << ","
      << "\"continentSpread\":" << p.continentSpread << ","
      << "\"coastRoughness\":" << p.coastRoughness << ","
      << "\"islandDensity\":" << p.islandDensity << ","
      << "\"islandArcStrength\":" << p.islandArcStrength << ","
      << "\"islandScale\":" << p.islandScale << ","
      << "\"diurnalCycle\":" << (p.diurnalCycle ? "true" : "false") << ","
      << "\"initialDayOfYear\":" << p.initialDayOfYear
      << "}},"
      << "\"summary\":{"
      << "\"simTimeSec\":" << s.simTimeSec << ","
      << "\"dayOfYear\":" << s.dayOfYear << ","
      << "\"hourOfDay\":" << s.hourOfDay << ","
      << "\"declDeg\":" << s.declDeg << ","
      << "\"totalMassKg\":" << std::scientific << std::setprecision(8) << s.totalMassKg << std::fixed << std::setprecision(4) << ","
      << "\"minMslpHpa\":" << s.minMslpHpa << ","
      << "\"maxMslpHpa\":" << s.maxMslpHpa << ","
      << "\"maxWind10Kt\":" << s.maxWind10Kt << ","
      << "\"tropicsMinMslpHpa\":" << s.tropicsMinMslpHpa << ","
      << "\"tropicsMaxMslpHpa\":" << s.tropicsMaxMslpHpa << ","
      << "\"tropicsMaxWind10Kt\":" << s.tropicsMaxWind10Kt << ","
      << "\"highLatMinMslpHpa\":" << s.highLatMinMslpHpa << ","
      << "\"highLatMaxMslpHpa\":" << s.highLatMaxMslpHpa << ","
      << "\"highLatMaxWind10Kt\":" << s.highLatMaxWind10Kt << ","
      << "\"meanTemp2mC\":" << s.meanTemp2mC << ","
      << "\"maxCape\":" << s.maxCape << ","
      << "\"itczLatDeg\":" << s.itczLatDeg << ","
      << "\"meanTradeU10Ms\":" << s.meanTradeU10Ms << ","
      << "\"meanMidLatU10Ms\":" << s.meanMidLatU10Ms << ","
      << "\"hasNonFinite\":" << (s.hasNonFinite ? "true" : "false")
      << "}}";
    return j.str();
}

void handleClient(SocketFd sock, WeatherServerState& state, const ServerConfig& cfg) {
#if defined(_WIN32)
    DWORD timeoutMs = 15000;
    setsockopt(sock, SOL_SOCKET, SO_RCVTIMEO, reinterpret_cast<const char*>(&timeoutMs), sizeof(timeoutMs));
    setsockopt(sock, SOL_SOCKET, SO_SNDTIMEO, reinterpret_cast<const char*>(&timeoutMs), sizeof(timeoutMs));
#else
    struct timeval tv{15, 0};
    setsockopt(sock, SOL_SOCKET, SO_RCVTIMEO, &tv, sizeof(tv));
    setsockopt(sock, SOL_SOCKET, SO_SNDTIMEO, &tv, sizeof(tv));
#endif

    HttpRequest req;
    if (!readHttpRequest(sock, req)) {
        closeSocket(sock);
        return;
    }

    if (req.method == "OPTIONS") {
        sendHttpResponse(sock, 204, "No Content", "text/plain", nullptr, 0, cfg.corsOrigin);
        closeSocket(sock);
        return;
    }

    if (req.method == "GET" && req.path == "/health") {
        sendJson(sock, 200, "OK", "{\"ok\":true,\"status\":\"ready\"}", cfg.corsOrigin);
        closeSocket(sock);
        return;
    }

    // Optional Bearer token authentication on /api/*
    if (!cfg.authToken.empty()) {
        auto itAuth = req.headers.find("authorization");
        const std::string expected = "Bearer " + cfg.authToken;
        if (itAuth == req.headers.end() || itAuth->second != expected) {
            sendJson(sock, 401, "Unauthorized", "{\"ok\":false,\"error\":\"Unauthorized\"}", cfg.corsOrigin);
            closeSocket(sock);
            return;
        }
    }

    if (req.method == "GET" && req.path == "/api/status") {
        std::string json;
        {
            std::lock_guard<std::mutex> lk(state.mtx);
            json = buildStatusJson(state);
        }
        sendJson(sock, 200, "OK", json, cfg.corsOrigin);
    } else if (req.method == "GET" && req.path == "/api/geography") {
        std::vector<uint8_t> bytes;
        uint64_t ver = 0;
        {
            std::lock_guard<std::mutex> lk(state.mtx);
            ver = state.worldVersion;
            packGeographyBytes(state.solver.grid(), state.solver.world(), ver, bytes);
        }
        sendHttpResponse(
            sock, 200, "OK", "application/octet-stream", bytes.data(), bytes.size(), cfg.corsOrigin,
            "X-World-Version: " + std::to_string(ver) + "\r\n");
    } else if (req.method == "GET" && req.path == "/api/slab") {
        std::vector<uint8_t> slab;
        uint64_t ver = 0;
        {
            std::lock_guard<std::mutex> lk(state.mtx);
            ver = state.worldVersion;
            exportOwnerGlobalSlab(state.solver.grid(), state.solver.world(), slab);
        }
        sendHttpResponse(
            sock, 200, "OK", "application/octet-stream", slab.data(), slab.size(), cfg.corsOrigin,
            "X-World-Version: " + std::to_string(ver) + "\r\n");
    } else if (req.method == "GET" && req.path == "/api/checkpoint") {
        std::vector<uint8_t> ckpt;
        std::string filename;
        {
            std::lock_guard<std::mutex> lk(state.mtx);
            serializeCheckpoint(state.solver.grid(), state.solver.world(), ckpt);
            const int dayInt = static_cast<int>(std::floor(state.solver.world().simTimeSec / 86400.0));
            std::ostringstream fn;
            fn << "windsim_C" << state.solver.grid().N
               << "_s" << state.solver.world().params.seed
               << "_d" << std::setw(3) << std::setfill('0') << dayInt << ".wsck";
            filename = fn.str();
        }
        sendHttpResponse(
            sock, 200, "OK", "application/octet-stream", ckpt.data(), ckpt.size(), cfg.corsOrigin,
            "Content-Disposition: attachment; filename=\"" + filename + "\"\r\n");
    } else if (req.method == "POST" && req.path == "/api/checkpoint") {
        std::string err;
        bool ok = false;
        std::string respJson;
        {
            std::lock_guard<std::mutex> lk(state.mtx);
            ok = state.loadCheckpointBytesLocked(req.body.data(), req.body.size(), err);
            if (ok) {
                if (!cfg.autosavePath.empty()) {
                    std::string saveErr;
                    state.saveCheckpointFileLocked(cfg.autosavePath, saveErr);
                    state.lastAutosaveTime = std::chrono::steady_clock::now();
                }
                std::cout << "[WindSim Server] Loaded WSCK checkpoint (" << req.body.size()
                          << " B): C" << state.solver.grid().N
                          << " seed=" << state.solver.world().params.seed
                          << " step=" << state.solver.world().stepCount
                          << " simDay=" << std::fixed << std::setprecision(2)
                          << (state.solver.world().simTimeSec / 86400.0)
                          << " worldVer=" << state.worldVersion << "\n" << std::flush;
                respJson = buildStatusJson(state);
            }
        }
        if (ok) {
            sendJson(sock, 200, "OK", respJson, cfg.corsOrigin);
        } else {
            sendJson(sock, 400, "Bad Request", "{\"ok\":false,\"error\":\"" + err + "\"}", cfg.corsOrigin);
        }
    } else if (req.method == "POST" && req.path == "/api/control") {
        const std::string bodyStr(req.body.begin(), req.body.end());
        std::string respJson;
        {
            std::lock_guard<std::mutex> lk(state.mtx);
            bool bVal = false;
            double dVal = 0.0;
            if (extractJsonBool(bodyStr, "paused", bVal)) {
                state.paused = bVal;
            }
            if (extractJsonNumber(bodyStr, "speedRt", dVal)) {
                state.targetSpeedRt = std::max(0.0, dVal);
            }
            if (extractJsonNumber(bodyStr, "step", dVal)) {
                const int nSteps = std::max(0, std::min(200, static_cast<int>(std::llround(dVal))));
                if (nSteps > 0) {
                    const auto t0 = std::chrono::steady_clock::now();
                    state.solver.stepMany(nSteps);
                    const double ms = std::chrono::duration<double, std::milli>(
                        std::chrono::steady_clock::now() - t0).count();
                    state.msPerStepSmooth = ms / nSteps;
                    state.cachedSummary = state.solver.computeSummary();
                    state.lastSummaryTime = std::chrono::steady_clock::now();
                }
            }
            if (extractJsonBool(bodyStr, "save", bVal) && bVal && !cfg.autosavePath.empty()) {
                std::string saveErr;
                state.saveCheckpointFileLocked(cfg.autosavePath, saveErr);
                state.lastAutosaveTime = std::chrono::steady_clock::now();
            }
            if (extractJsonBool(bodyStr, "reset", bVal) && bVal) {
                state.solver.initRealisticClimate();
                state.cachedSummary = state.solver.computeSummary();
                state.worldVersion++;
            }
            respJson = buildStatusJson(state);
        }
        sendJson(sock, 200, "OK", respJson, cfg.corsOrigin);
    } else if (req.method == "GET" && req.path == "/api/sample") {
        const double latDeg = std::atof(getQueryParam(req.query, "lat", "0").c_str());
        const double lonDeg = std::atof(getQueryParam(req.query, "lon", "0").c_str());
        const bool squall = getQueryParam(req.query, "squall", "1") != "0";
        WeatherSample smp{};
        double simTime = 0.0;
        {
            std::lock_guard<std::mutex> lk(state.mtx);
            simTime = state.solver.world().simTimeSec;
            smp = WeatherFeed::sampleAt(
                state.solver.grid(), state.solver.world(),
                latDeg * PI_VAL / 180.0, lonDeg * PI_VAL / 180.0, squall);
        }
        std::ostringstream j;
        j << std::fixed << std::setprecision(4)
          << "{\"ok\":true,\"simTimeSec\":" << simTime
          << ",\"latDeg\":" << latDeg << ",\"lonDeg\":" << lonDeg
          << ",\"u10EastMs\":" << smp.u10EastMs
          << ",\"v10NorthMs\":" << smp.v10NorthMs
          << ",\"windSpeed10Ms\":" << smp.windSpeed10Ms
          << ",\"windFromDeg\":" << (smp.windFromRad * 180.0 / PI_VAL)
          << ",\"gustBoostMs\":" << smp.gustBoostMs
          << ",\"mslpHpa\":" << (smp.mslpPa * 0.01f)
          << ",\"pTendPaHr\":" << smp.pTendPaHr
          << ",\"t2mC\":" << (smp.t2mK - 273.15f)
          << ",\"tSfcC\":" << (smp.tSfcK - 273.15f)
          << ",\"precipMmDay\":" << smp.precipMmDay
          << ",\"cloudFrac\":" << smp.cloudFrac
          << ",\"cape\":" << smp.cape
          << ",\"cin\":" << smp.cin
          << ",\"stormIdx\":" << smp.stormIdx
          << ",\"landFrac\":" << smp.landFrac
          << ",\"elevM\":" << smp.elevM
          << ",\"seaWaveHsM\":" << smp.seaWaveHsM
          << ",\"seaWaveTpS\":" << smp.seaWaveTpS
          << "}";
        sendJson(sock, 200, "OK", j.str(), cfg.corsOrigin);
    } else if (req.method == "GET" && req.path == "/api/stencil") {
        const double latDeg = std::atof(getQueryParam(req.query, "lat", "0").c_str());
        const double lonDeg = std::atof(getQueryParam(req.query, "lon", "0").c_str());
        const int hw = std::max(0, std::min(4, std::atoi(getQueryParam(req.query, "hw", "1").c_str())));
        std::vector<uint8_t> bytes;
        {
            std::lock_guard<std::mutex> lk(state.mtx);
            const LocalWeatherStencil st = extractLocalStencil(
                state.solver.grid(), state.solver.world(),
                latDeg * PI_VAL / 180.0, lonDeg * PI_VAL / 180.0, hw);
            packLocalStencilBytes(st, bytes);
        }
        sendHttpResponse(sock, 200, "OK", "application/octet-stream", bytes.data(), bytes.size(), cfg.corsOrigin);
    } else {
        sendJson(sock, 404, "Not Found", "{\"ok\":false,\"error\":\"Not found\"}", cfg.corsOrigin);
    }

    closeSocket(sock);
}

void printUsage() {
    std::cout
        << "WindSim Native C++17 + Google Highway Weather Server\n"
        << "Usage: windsim_weather_server [options]\n"
        << "  --host <addr>           Bind address (default 0.0.0.0, env WINDSIM_HOST)\n"
        << "  --port <port>           HTTP port (default 8787, env WINDSIM_PORT or PORT)\n"
        << "  --threads <n>           OpenMP worker threads (default auto, env WINDSIM_THREADS)\n"
        << "  --grid <48|64|96>       Initial cubed-sphere resolution N (default 64)\n"
        << "  --seed <u32>            Initial planet seed (default 1337)\n"
        << "  --speed <rt>            Target real-time multiplier (24 = 24x RT, 0 = max)\n"
        << "  --paused                Start paused (e.g., awaiting WSCK upload)\n"
        << "  --checkpoint <path>     Load initial .wsck checkpoint from disk if present\n"
        << "  --autosave <path>       Periodically save atomic .wsck checkpoint to path\n"
        << "  --autosave-sec <sec>    Autosave interval in seconds (default 300)\n"
        << "  --token <secret>        Require Authorization: Bearer <secret> on /api/*\n"
        << "  --cors <origin>         Access-Control-Allow-Origin value (default *)\n";
}

ServerConfig parseArgs(int argc, char** argv) {
    ServerConfig cfg;
    if (const char* e = std::getenv("WINDSIM_HOST")) cfg.host = e;
    if (const char* e = std::getenv("PORT")) cfg.port = std::atoi(e);
    if (const char* e = std::getenv("WINDSIM_PORT")) cfg.port = std::atoi(e);
    if (const char* e = std::getenv("WINDSIM_THREADS")) cfg.threads = std::atoi(e);
    if (const char* e = std::getenv("WINDSIM_TOKEN")) cfg.authToken = e;
    if (const char* e = std::getenv("WINDSIM_CORS")) cfg.corsOrigin = e;
    if (const char* e = std::getenv("WINDSIM_CHECKPOINT")) cfg.checkpointPath = e;
    if (const char* e = std::getenv("WINDSIM_AUTOSAVE")) cfg.autosavePath = e;

    for (int i = 1; i < argc; ++i) {
        const std::string arg = argv[i];
        auto needVal = [&](const char* name) -> std::string {
            if (i + 1 >= argc) {
                std::cerr << "Missing value for " << name << "\n";
                std::exit(2);
            }
            return argv[++i];
        };
        if (arg == "--help" || arg == "-h") { printUsage(); std::exit(0); }
        else if (arg == "--host") cfg.host = needVal("--host");
        else if (arg == "--port") cfg.port = std::atoi(needVal("--port").c_str());
        else if (arg == "--threads") cfg.threads = std::atoi(needVal("--threads").c_str());
        else if (arg == "--grid") cfg.gridN = std::atoi(needVal("--grid").c_str());
        else if (arg == "--seed") cfg.seed = static_cast<uint32_t>(std::strtoul(needVal("--seed").c_str(), nullptr, 10));
        else if (arg == "--speed") cfg.targetSpeedRt = std::atof(needVal("--speed").c_str());
        else if (arg == "--paused") cfg.startPaused = true;
        else if (arg == "--checkpoint") cfg.checkpointPath = needVal("--checkpoint");
        else if (arg == "--autosave") cfg.autosavePath = needVal("--autosave");
        else if (arg == "--autosave-sec") cfg.autosaveIntervalSec = std::atof(needVal("--autosave-sec").c_str());
        else if (arg == "--token") cfg.authToken = needVal("--token");
        else if (arg == "--cors") cfg.corsOrigin = needVal("--cors");
    }
    return cfg;
}

} // namespace

int main(int argc, char** argv) {
    const ServerConfig cfg = parseArgs(argc, argv);

    const int hwThreads = static_cast<int>(std::max<unsigned>(1u, std::thread::hardware_concurrency()));
    const int threads = cfg.threads > 0 ? std::max(1, std::min(16, cfg.threads)) : std::min(8, hwThreads);
    windsim::ParallelRuntime::instance().setNumThreads(threads);

    WeatherServerState state;
    state.paused = cfg.startPaused;
    state.targetSpeedRt = std::max(0.0, cfg.targetSpeedRt);

    bool loadedFromDisk = false;
    if (!cfg.checkpointPath.empty()) {
        std::ifstream ifs(cfg.checkpointPath, std::ios::binary | std::ios::ate);
        if (ifs) {
            const std::streamsize sz = ifs.tellg();
            ifs.seekg(0, std::ios::beg);
            std::vector<uint8_t> buf(static_cast<size_t>(std::max<std::streamsize>(0, sz)));
            if (sz > 0 && ifs.read(reinterpret_cast<char*>(buf.data()), sz)) {
                std::string err;
                if (state.loadCheckpointBytesLocked(buf.data(), buf.size(), err)) {
                    loadedFromDisk = true;
                    std::cout << "[WindSim Server] Resumed checkpoint from " << cfg.checkpointPath
                              << " (C" << state.solver.grid().N << ", step=" << state.solver.world().stepCount
                              << ", day=" << std::fixed << std::setprecision(2)
                              << (state.solver.world().simTimeSec / 86400.0) << ")\n";
                } else {
                    std::cerr << "[WindSim Server] Failed to load checkpoint " << cfg.checkpointPath
                              << ": " << err << " (falling back to fresh planet)\n";
                }
            }
        }
    }

    if (!loadedFromDisk) {
        const PlanetParams p = createDefaultPlanetParams(cfg.seed);
        auto g = state.getOrBuildGrid(cfg.gridN, p.radiusM);
        state.solver.attachSharedGrid(g, p, 0.0, 3, true, true);
        state.solver.generatePlanetSurface();
        state.solver.initRealisticClimate();
        state.cachedSummary = state.solver.computeSummary();
    }

#if defined(_WIN32)
    WSADATA wsaData{};
    if (WSAStartup(MAKEWORD(2, 2), &wsaData) != 0) {
        std::cerr << "WSAStartup failed\n";
        return 1;
    }
#else
    std::signal(SIGPIPE, SIG_IGN);
#endif
    std::signal(SIGINT, onSignal);
    std::signal(SIGTERM, onSignal);

    gListenSock = socket(AF_INET, SOCK_STREAM, 0);
    if (gListenSock == INVALID_SOCK) {
        std::cerr << "Failed to create socket\n";
        return 1;
    }
    int reuse = 1;
    setsockopt(gListenSock, SOL_SOCKET, SO_REUSEADDR, reinterpret_cast<const char*>(&reuse), sizeof(reuse));

    sockaddr_in addr{};
    addr.sin_family = AF_INET;
    addr.sin_port = htons(static_cast<uint16_t>(cfg.port));
    if (cfg.host == "0.0.0.0" || cfg.host.empty()) {
        addr.sin_addr.s_addr = INADDR_ANY;
    } else {
        inet_pton(AF_INET, cfg.host.c_str(), &addr.sin_addr);
    }

    if (bind(gListenSock, reinterpret_cast<sockaddr*>(&addr), sizeof(addr)) != 0) {
        std::cerr << "Failed to bind " << cfg.host << ":" << cfg.port << "\n";
        closeSocket(gListenSock);
        return 1;
    }
    if (listen(gListenSock, 32) != 0) {
        std::cerr << "listen() failed\n";
        closeSocket(gListenSock);
        return 1;
    }

    std::cout << "=== WindSim Authoritative Native Weather Server ===\n"
              << "SIMD Target: " << weatherHighwayTargetName() << " | Threads: " << threads
              << " | Grid: C" << state.solver.grid().N << "x12"
              << " | Speed: " << (state.targetSpeedRt > 0 ? (std::to_string(state.targetSpeedRt) + "x RT") : "MAX")
              << (state.paused ? " (PAUSED)" : "") << "\n"
              << "Listening on http://" << cfg.host << ":" << cfg.port
              << (cfg.authToken.empty() ? " (open auth)" : " (Bearer token enabled)") << "\n"
              << std::flush;

    // Background authoritative simulation thread
    std::thread simThread([&]() {
        auto lastTick = std::chrono::steady_clock::now();
        double simDebtSec = 0.0;
        double stepsWindow = 0.0;
        double simSecWindow = 0.0;
        auto windowStart = std::chrono::steady_clock::now();

        while (gRunning.load()) {
            const auto now = std::chrono::steady_clock::now();
            const double dtWall = std::min(1.0, std::chrono::duration<double>(now - lastTick).count());
            lastTick = now;

            bool didWork = false;
            {
                std::lock_guard<std::mutex> lk(state.mtx);
                if (!state.paused) {
                    const double dtDyn = state.solver.world().dtDyn;
                    int stepsToRun = 0;
                    if (state.targetSpeedRt <= 0.0) {
                        stepsToRun = 1;
                        simDebtSec = 0.0;
                    } else {
                        simDebtSec = std::min(simDebtSec + dtWall * state.targetSpeedRt, dtDyn * 8.0);
                        stepsToRun = std::min(4, static_cast<int>(std::floor(simDebtSec / dtDyn)));
                        simDebtSec -= stepsToRun * dtDyn;
                    }

                    if (stepsToRun > 0) {
                        const auto t0 = std::chrono::steady_clock::now();
                        const bool finite = state.solver.stepMany(stepsToRun);
                        const double ms = std::chrono::duration<double, std::milli>(
                            std::chrono::steady_clock::now() - t0).count();
                        const double msPerStep = ms / stepsToRun;
                        state.msPerStepSmooth = state.msPerStepSmooth == 0.0
                            ? msPerStep
                            : state.msPerStepSmooth * 0.85 + msPerStep * 0.15;
                        stepsWindow += stepsToRun;
                        simSecWindow += stepsToRun * dtDyn;
                        didWork = true;
                        if (!finite) {
                            std::cerr << "[WindSim Server] Watchdog detected non-finite state; pausing simulation!\n";
                            state.paused = true;
                        }
                    }
                } else {
                    simDebtSec = 0.0;
                    state.stepsPerSecSmooth = 0.0;
                    state.effectiveRtSmooth = 0.0;
                }

                const auto nowAfter = std::chrono::steady_clock::now();
                const double winSec = std::chrono::duration<double>(nowAfter - windowStart).count();
                // For paced low speeds (e.g. 24x RT = 1 step every ~4.6s), only refresh the rate window
                // once at least 1 step fired OR after 6 seconds, so effectiveRt stays accurate!
                if (winSec >= 0.5 && (stepsWindow > 0.0 || winSec >= 6.0 || state.paused)) {
                    if (!state.paused) {
                        const double curStSec = stepsWindow / winSec;
                        const double curRt = simSecWindow / winSec;
                        state.stepsPerSecSmooth = state.stepsPerSecSmooth == 0.0
                            ? curStSec : state.stepsPerSecSmooth * 0.5 + curStSec * 0.5;
                        state.effectiveRtSmooth = state.effectiveRtSmooth == 0.0
                            ? curRt : state.effectiveRtSmooth * 0.5 + curRt * 0.5;
                    }
                    stepsWindow = 0.0;
                    simSecWindow = 0.0;
                    windowStart = nowAfter;
                }

                if (std::chrono::duration<double>(nowAfter - state.lastSummaryTime).count() >= 0.5) {
                    state.cachedSummary = state.solver.computeSummary();
                    state.lastSummaryTime = nowAfter;
                }

                if (!cfg.autosavePath.empty() && cfg.autosaveIntervalSec > 0.0 &&
                    std::chrono::duration<double>(nowAfter - state.lastAutosaveTime).count() >= cfg.autosaveIntervalSec) {
                    std::string err;
                    if (state.saveCheckpointFileLocked(cfg.autosavePath, err)) {
                        std::cout << "[WindSim Server] Autosaved checkpoint to " << cfg.autosavePath << "\n" << std::flush;
                    } else if (!err.empty()) {
                        std::cerr << "[WindSim Server] Autosave error: " << err << "\n";
                    }
                    state.lastAutosaveTime = nowAfter;
                }
            }

            if (!didWork) {
                std::this_thread::sleep_for(std::chrono::milliseconds(15));
            }
        }
    });

    // Main HTTP accept loop
    while (gRunning.load()) {
        sockaddr_in cliAddr{};
        socklen_t cliLen = sizeof(cliAddr);
        SocketFd cliSock = accept(gListenSock, reinterpret_cast<sockaddr*>(&cliAddr), &cliLen);
        if (cliSock == INVALID_SOCK) {
            if (!gRunning.load()) break;
            std::this_thread::sleep_for(std::chrono::milliseconds(5));
            continue;
        }
        std::thread(handleClient, cliSock, std::ref(state), std::cref(cfg)).detach();
    }

    if (simThread.joinable()) simThread.join();
    if (!cfg.autosavePath.empty()) {
        std::lock_guard<std::mutex> lk(state.mtx);
        std::string err;
        state.saveCheckpointFileLocked(cfg.autosavePath, err);
    }
#if defined(_WIN32)
    WSACleanup();
#endif
    return 0;
}
