# WindSim Authoritative Native Weather Server & GCP Deployment Guide

This document describes WindSim's standalone, zero-dependency **Native C++17 + Google Highway Weather Server** (`windsim_weather_server`), its lossless cross-backend **`.wsck` checkpoint** format, the live **Server Monitor & Control Panel** built into [weather.html](./weather.html), and ready-to-run build/deployment steps for **Google Cloud Platform (GCP)**.

> **Companion Docs:**
> - **[WEATHER_PERFORMANCE.md](./WEATHER_PERFORMANCE.md)** — Measured 5-backend benchmarks (`GPU WGSL` vs. `Native AVX2 8T/1T` vs. `WASM 4T/1T` vs. `JS CPU`) and multi-Realm sizing (`~312` concurrent `24×-RT` `C64` Realms on 8 cores, `11.59 MB`/Realm).
> - **[NATIVE_WEATHER_PLAN.md](./NATIVE_WEATHER_PLAN.md)** — C++17 + Google Highway core, Level-Major SoA layout, and Phase 4 Realms I/O design.
> - **[WEATHER_NWP.md](./WEATHER_NWP.md)** — 12-level Hybrid $\sigma$–$p$ Hydrostatic Primitive Equations & column physics reference.

---

## 1. End-to-End Warm-Start & Cloud Hosting Workflow

```mermaid
flowchart LR
    LOCAL["Local Browser (weather.html)\nWebGPU WGSL on Desktop GPU\n~66,300x RT @ C64 (30 days in ~40 s)"]
    FILE[".wsck Binary Checkpoint\nLossless float32 + CRC32\n11.53 MB raw (~8.4 MB gzip)"]
    CLOUD["GCP Linux VM / Container\nwindsim_weather_server\nNative C++17 + Highway AVX-512 / AVX2\n24x RT (< 0.5% of 1 vCPU)"]
    OWNER["World Owner Monitor (weather.html)\n384 KB WSOS Owner God-View Slab\nLive 3D Globe + Pause / Speed / Pull"]
    PLAYERS["Sailboat Players / Game Server\n144-400 B WSLS Fog-of-War Stencils\n& C^0 WeatherFeed Queries"]

    LOCAL -->|"Export .wsck OR 1-click Push Local -> Srv"| FILE
    FILE -->|"POST /api/checkpoint (or --checkpoint)"| CLOUD
    CLOUD -->|"GET /api/status + GET /api/slab"| OWNER
    OWNER -->|"POST /api/control · GET /api/checkpoint"| CLOUD
    CLOUD -->|"GET /api/stencil · GET /api/sample"| PLAYERS
```

1. **Three Mutually Exclusive Entry Paths on World Setup (`weather.html`):**
   - **`New World` *(default)*:** Craft your procedural planet and launch locally on **GPU (`WGSL`)** — fast-forwarding 15–30 simulated days in seconds (`~1.3 s/sim-day` at `C64` on RTX 3080) until trade winds, ITCZ, jet streams, and cyclones are mature.
   - **`Load .wsck`:** Drag-and-drop or browse any saved `.wsck` checkpoint to validate its CRC32 checksum, inspect its metadata (`C48/C64/C96`, Seed, Sim Clock, Steps, Ocean %, Tilt/Year), preview its exact terrain on the 3D globe, select a resume backend (`GPU (WGSL)` / `WASM (Hwy)` / `CPU Ref`), and click **`Resume Simulation ▶`**.
   - **`Connect Server`:** Enter your server URL (persisted in `localStorage`, defaulting to `http://127.0.0.1:8787`) + optional Bearer token, click **`Probe Server`** to inspect live engine/world stats, and click **`Connect & Monitor ▶`** to attach directly to the server's `"WSOS"` Owner God-View stream without ever starting a local simulation.
2. **Export or Push `.wsck` (Mid-Session Warm-Start):**
   - Inside Simulation Mode, click **`Export .wsck`** to save a self-contained lossless `"WSCK"` v1 file (`windsim_C64_s1337_d030.wsck` — includes `PlanetParams`, exact static geography, clock, and all 12 levels of `float32` state + CRC32) that loads identically in any browser tab (`GPU WGSL`, `WASM 4T/1T`, or `CPU Ref`) or `windsim_weather_server`.
   - Or click **`Push Local → Srv`** in the **`Checkpoint & Native Server`** card for a 1-click warm-start upload directly from your GPU to the remote Native C++ server!
3. **Monitor, Control & Pull Back:** In **`Server Monitor`** mode, `weather.html` streams compact **`384 KB` `"WSOS"` Owner God-View slabs** into the 3D WebGPU globe (all 5 overlays + 90k wind streamlines + click-to-probe) with live **`Srv Pause/Resume`**, **`+6 st`**, and **`1× / 24× / 120× / Max`** speed buttons — or click **`Pull Srv → Local`** to snap the live cloud world back onto your local GPU at any time (and **`◀ World Setup`** to return to the 3-tab Setup workbench).

---

## 2. Binary Wire Formats & HTTP/1.1 API (`native/weather/weather_server.cpp`)

`windsim_weather_server` has **zero external runtime dependencies** (Winsock2 on Windows, POSIX sockets on Linux, OpenMP + `std::thread`). Every binary format is shared **byte-for-byte** between C++ ([nwp_io.cpp](./native/weather/nwp_io.cpp)) and TypeScript ([nwpCheckpoint.ts](./src/weather/nwpCheckpoint.ts), [remoteWeatherClient.ts](./src/weather/remoteWeatherClient.ts)):

| Endpoint | Auth | Response / Payload | Purpose |
| :--- | :---: | :--- | :--- |
| `GET /health` | Public | JSON `{"ok":true,"status":"ready"}` | GCP load-balancer / container liveness probe |
| `GET /api/status` | Token* | JSON `{server, world, summary}` | SIMD target (`AVX2`/`AVX3_ZEN4`), threads, `worldVersion`, speed, `ms/step`, RAM, params & climate diagnostics |
| `GET /api/geography` | Token* | Binary `"WSGO"` v1 (`480 KB` @ `C64`, CRC32) | Static `elevM`, `landFrac`, `albedoBase`, `roughnessZ0`, `visualElevM` (fetched once per `worldVersion`) |
| `GET /api/slab` | Token* | Binary `"WSOS"` v1 (`384 KB` @ `C64`, CRC32) | Planar byte-split + delta-encoded 16 B/cell Owner God-View slab (`X-World-Version` header) |
| `GET /api/checkpoint` | Token* | Binary `"WSCK"` v1 (`11.53 MB` @ `C64`, CRC32) | Lossless `float32` 3D/2D checkpoint download (resumes bit-identically on any SIMD width or GPU) |
| `POST /api/checkpoint` | Token* | Request: raw `"WSCK"` v1 → JSON status | Hot-swap / warm-start the running world (auto-switches `gridN`, bumps `worldVersion`, triggers autosave) |
| `POST /api/control` | Token* | JSON `{"paused", "speedRt", "step", "save", "reset"}` | Live pause/resume, target `RT×` (`0` = max), manual step, immediate disk autosave, or climate reset |
| `GET /api/sample?lat=&lon=&squall=1` | Token* | JSON `WeatherSample` | Continuous `C^0` bilinear wind, gust, MSLP, CAPE, precip, and JONSWAP `Hs`/`Tp` wave state (`WeatherFeed`) |
| `GET /api/stencil?lat=&lon=&hw=1` | Token* | Binary `"WSLS"` (`144 B` for `3×3`, `400 B` for `5×5`) | Player Fog-of-War local weather patch (never leaks global storm positions) |

*\*When `--token <secret>` (or `WINDSIM_TOKEN`) is configured, all `/api/*` endpoints require `Authorization: Bearer <secret>`.*

### Server CLI Flags & Environment Variables

| Flag | Env Var | Default | Description |
| :--- | :--- | :---: | :--- |
| `--host <addr>` | `WINDSIM_HOST` | `0.0.0.0` | TCP bind address |
| `--port <port>` | `WINDSIM_PORT` / `PORT` | `8787` | HTTP listen port |
| `--threads <n>` | `WINDSIM_THREADS` | `min(8, cores)` | OpenMP worker threads |
| `--grid <48\|64\|96>` | — | `64` | Initial resolution if no `--checkpoint` exists |
| `--seed <u32>` | — | `1337` | Initial planet seed |
| `--speed <rt>` | — | `24.0` | Target real-time multiplier (`24` = 1 sim day/hr, `0` = max speed) |
| `--paused` | — | off | Start paused (e.g., waiting for warm-start `.wsck` upload) |
| `--checkpoint <path>` | `WINDSIM_CHECKPOINT` | none | Load `.wsck` from disk on startup if file exists |
| `--autosave <path>` | `WINDSIM_AUTOSAVE` | none | Atomic write-temp-then-rename `.wsck` persistence |
| `--autosave-sec <sec>` | — | `300` | Periodic autosave interval (seconds) |
| `--token <secret>` | `WINDSIM_TOKEN` | none | Bearer auth secret for `/api/*` |
| `--cors <origin>` | `WINDSIM_CORS` | `*` | `Access-Control-Allow-Origin` header (lock to `https://marcuscarausius.github.io` in prod) |

---

## 3. Building & Running Locally (Windows PowerShell 5.1)

```powershell
# Build native AVX2 server binary (MSVC 2022 + Ninja)
cmd /c 'call "C:\Program Files\Microsoft Visual Studio\2022\Community\VC\Auxiliary\Build\vcvars64.bat" >nul && cmake -S native -B native/build/cmake_msvc -G Ninja -DCMAKE_BUILD_TYPE=Release && cmake --build native/build/cmake_msvc --target windsim_weather_server'

# Run locally on port 8787 (4 threads, 24x RT, atomic autosave)
native\build\cmake_msvc\windsim_weather_server.exe --port 8787 --threads 4 --speed 24 --autosave world.wsck --checkpoint world.wsck
```

Then open `http://localhost:5173/weather.html`, launch Simulation, and use the **`Checkpoint & Native Server`** card (`http://127.0.0.1:8787`) to **Push Local → Srv**, **Connect**, control speed/pause live, or **Pull Srv → Local**.

---

## 4. Linux Build & Google Cloud Platform (GCP) Deployment Guide

Because Google Highway uses **`HWY_DYNAMIC_DISPATCH` (`foreach_target.h`)**, compiling with Linux `clang++` (or `g++`) produces **one portable Linux binary** that automatically selects the fastest SIMD ISA at boot:
- **`HWY_AVX3_ZEN4` / `HWY_AVX3` (512-bit, `16 × f32`):** GCP `c3d` (AMD Genoa Zen 4), `c3` / `c4` (Intel Sapphire/Emerald Rapids)
- **`HWY_AVX2` (256-bit, `8 × f32`):** GCP `e2`, `n2`, `n2d`
- **`HWY_NEON` (128-bit, `4 × f32`):** GCP `t2a` / `c4a` (ARM64)

### Option A — Containerized Build (`docker/Dockerfile.weather-server`, Recommended for GCP)

Build locally with Docker or directly in Google Cloud Build with zero local cross-compiler setup:

```bash
# Local Docker build (~80 MB debian:bookworm-slim non-root runtime image)
docker build -f docker/Dockerfile.weather-server -t windsim-weather-server .

# Or build & push directly in GCP Artifact Registry via Cloud Build:
gcloud builds submit --tag us-central1-docker.pkg.dev/<PROJECT_ID>/windsim/weather-server:latest \
  --file docker/Dockerfile.weather-server .
```

Run container with persistent `.wsck` volume & Bearer auth:

```bash
docker run -d --name windsim-weather --restart unless-stopped \
  -p 127.0.0.1:8787:8787 \
  -v /var/lib/windsim:/data \
  -e WINDSIM_CHECKPOINT=/data/world.wsck \
  -e WINDSIM_AUTOSAVE=/data/world.wsck \
  -e WINDSIM_TOKEN="<STRONG_RANDOM_TOKEN>" \
  -e WINDSIM_CORS="https://marcuscarausius.github.io" \
  windsim-weather-server --threads 4 --speed 24 --autosave-sec 300
```

### Option B — Direct Native Linux Build on a GCE VM (`scripts/build-linux-server.sh`)

On a Debian 12 / Ubuntu 24.04 GCE VM (`e2-small` / `e2-medium` for 1–10 Realms, or `c3d-standard-4` for AVX-512 multi-Realm hosting):

```bash
sudo apt-get update && sudo apt-get install -y clang cmake ninja-build libomp-dev git
git clone --recursive https://github.com/marcuscarausius/windsim.git
cd windsim
bash scripts/build-linux-server.sh
./native/build/linux_release/windsim_weather_server \
  --host 127.0.0.1 --port 8787 --threads 4 --speed 24 \
  --checkpoint /var/lib/windsim/world.wsck --autosave /var/lib/windsim/world.wsck \
  --token "<STRONG_RANDOM_TOKEN>" --cors "https://marcuscarausius.github.io"
```

### GCP Production Checklist (Next Session)
1. **VM Choice:** A single `e2-medium` (2 vCPU, 4 GB RAM, ~\$25/mo) easily runs `C64 × 12` at `24× RT` using `< 2%` CPU and `~60 MB` total RSS; `c3d-standard-4` (4 vCPU Zen 4 AVX-512) handles `100+` concurrent Realms.
2. **HTTPS Termination (Required for GitHub Pages Client):** Because `https://marcuscarausius.github.io/windsim/weather.html` is served over HTTPS, browsers block plain `http://<gcp-ip>:8787` requests (Mixed Content). Put **Caddy** (automatic Let's Encrypt TLS in 4 lines of `Caddyfile`) or a GCP HTTPS Load Balancer in front of `127.0.0.1:8787`:
   ```caddyfile
   weather.yourdomain.com {
       reverse_proxy 127.0.0.1:8787
   }
   ```
3. **Firewall & Auth:** Open only `443/tcp` (and `80/tcp` for ACME HTTP-01) in the GCP VPC firewall; keep `8787` bound to `127.0.0.1`; always set `WINDSIM_TOKEN` and lock `WINDSIM_CORS`.
4. **Systemd / Persistent Disk:** Mount a persistent disk at `/var/lib/windsim` with `--checkpoint /var/lib/windsim/world.wsck --autosave /var/lib/windsim/world.wsck` so VM reboots resume bit-identically in `~21 ms`.
5. **Warm-Start Upload:** Open `weather.html` locally on your RTX 3080, spin up 20–30 days in ~30 seconds, paste `https://weather.yourdomain.com` + your token into **`Checkpoint & Native Server`**, click **`Push Local → Srv`**, and then **`Connect`** to verify live cloud simulation!
