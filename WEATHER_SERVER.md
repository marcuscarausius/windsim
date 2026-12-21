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
| `GET /api/status` | Viewer / Admin* | JSON `{server, world, summary}` | SIMD target, `role` (`admin`/`viewer`), threads, `worldVersion`, speed, `ms/step`, RAM & climate diagnostics |
| `GET /api/geography` | Viewer / Admin* | Binary `"WSGO"` v1 (`480 KB` @ `C64`, CRC32) | Static `elevM`, `landFrac`, `albedoBase`, `roughnessZ0`, `visualElevM` (fetched once per `worldVersion`) |
| `GET /api/slab` | Viewer / Admin* | Binary `"WSOS"` v1 (`384 KB` @ `C64`, CRC32) | Planar byte-split + delta-encoded 16 B/cell Owner God-View slab (`X-World-Version` header) |
| `GET /api/checkpoint` | Admin* | Binary `"WSCK"` v1 (`11.53 MB` @ `C64`, CRC32) | Lossless `float32` 3D/2D checkpoint download (resumes bit-identically on any SIMD width or GPU) |
| `POST /api/checkpoint` | Admin* | Request: raw `"WSCK"` v1 → JSON status | Hot-swap / warm-start the running world (auto-switches `gridN`, bumps `worldVersion`, triggers autosave) |
| `POST /api/control` | Admin* | JSON `{"paused", "speedRt", "step", "save", "reset"}` | Live pause/resume, target `RT×` (`0` = max), manual step, immediate disk autosave, or climate reset |
| `GET /api/sample?lat=&lon=&squall=1` | Viewer / Admin* | JSON `WeatherSample` | Continuous `C^0` bilinear wind, gust, MSLP, CAPE, precip, and JONSWAP `Hs`/`Tp` wave state (`WeatherFeed`) |
| `GET /api/stencil?lat=&lon=&hw=1` | Viewer / Admin* | Binary `"WSLS"` (`144 B` for `3×3`, `400 B` for `5×5`) | Player Fog-of-War local weather patch (never leaks global storm positions) |

*\*When `--token` (`WINDSIM_TOKEN`) is set, Admin endpoints (`POST /api/checkpoint`, `POST /api/control`, `GET /api/checkpoint`) strictly require `Authorization: Bearer <WINDSIM_TOKEN>`. Set `--viewer-token` (`WINDSIM_VIEWER_TOKEN`) for a separate read-only viewer passcode (viewers get `403 Forbidden` on Admin routes), or `--public-read` (`WINDSIM_PUBLIC_READ=1`) for unauthenticated read-only viewing.*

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
| `--token <secret>` | `WINDSIM_TOKEN` | none | Admin Bearer secret (full access + mutations) |
| `--viewer-token <secret>` | `WINDSIM_VIEWER_TOKEN` | none | Read-only Viewer Bearer secret (`403` on Admin mutations) |
| `--public-read` | `WINDSIM_PUBLIC_READ` | off | Allow unauthenticated read-only `GET` access even when `WINDSIM_TOKEN` is set |
| `--cors <origins>` | `WINDSIM_CORS` | `*` | Allowed `Access-Control-Allow-Origin` origin or comma-separated allowlist |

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

### Option A — Containerized Build & 100% Google Cloud Run Deployment (Verified for Short-Term Testing)

Everything in this workflow uses **100% Google-owned services** (Google Cloud Build, Artifact Registry, Cloud Run Gen2, and Google-managed `https://*.run.app` TLS — zero third-party proxies or external DNS).

#### 1. Local `gcloud` Profile Isolation (Windows PowerShell 5.1)
Keep WindSim isolated from any other Google accounts via a named `gcloud` configuration (use `gcloud.cmd` in PowerShell 5.1 if script execution policy blocks `gcloud.ps1`):

```powershell
gcloud.cmd config configurations create windsim
gcloud.cmd auth login marcuscarausius@gmail.com
gcloud.cmd config set project windsim-518313
gcloud.cmd config set compute/region us-central1
gcloud.cmd config set compute/zone us-central1-a
```

#### 2. Build & Push to Artifact Registry via Cloud Build
Note that `.gitignore` excludes `third_party/`, so always pass `--ignore-file=docker/gcloudignore.weather-server` to include `third_party/highway/` while keeping the upload tarball compact (`~7.3 MiB`, `277` files; compiles in `~2 min`, well inside Cloud Build's 2,500 free build-min/month and Artifact Registry's 0.5 GB free tier):

```powershell
# One-time setup (if not already enabled/created):
gcloud.cmd services enable run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com --configuration=windsim --project=windsim-518313 --quiet
gcloud.cmd artifacts repositories create windsim --repository-format=docker --location=us-central1 --configuration=windsim --project=windsim-518313 --quiet

# Build Linux C++17 + Highway multi-target container (~80 MB debian:bookworm-slim non-root image):
gcloud.cmd builds submit . `
  --config=docker/cloudbuild.weather-server.yaml `
  --ignore-file=docker/gcloudignore.weather-server `
  --substitutions=_IMAGE_URI=us-central1-docker.pkg.dev/windsim-518313/windsim/weather-server:latest `
  --timeout=15m --configuration=windsim --project=windsim-518313 --quiet
```

#### 3. Deploy to Cloud Run Gen2 (Secrets via Temporary Env File — Never in GitHub)
Write runtime tokens into a temporary YAML file **outside** the repository (e.g., `%TEMP%\windsim-cloudrun-env.yaml`), deploy, and immediately delete the temp file:

```yaml
WINDSIM_TOKEN: "<RANDOM_ADMIN_TOKEN>"
WINDSIM_VIEWER_TOKEN: "<RANDOM_VIEWER_TOKEN>"
WINDSIM_CORS: "https://marcuscarausius.github.io,http://localhost:5173,http://127.0.0.1:5173"
WINDSIM_THREADS: "1"
```

```powershell
gcloud.cmd run deploy windsim-weather `
  --image=us-central1-docker.pkg.dev/windsim-518313/windsim/weather-server:latest `
  --region=us-central1 `
  --execution-environment=gen2 `
  --port=8787 `
  --cpu=2 --memory=1Gi `
  --concurrency=80 `
  --min-instances=1 --max-instances=1 `
  --scaling-cpu-target=disabled `
  --no-cpu-throttling `
  --no-invoker-iam-check `
  --env-vars-file="$env:TEMP\windsim-cloudrun-env.yaml" `
  --configuration=windsim --project=windsim-518313 --quiet

Remove-Item "$env:TEMP\windsim-cloudrun-env.yaml" -Force
```

#### 4. Key Engineering Lessons Learned from Live Cloud Run Testing
- **Why `--execution-environment=gen2` + `WINDSIM_THREADS=1` (on 2 vCPU):** Cloud Run Gen1 runs inside gVisor where LLVM `libomp5`'s default busy-wait barriers add severe thread-sync contention (`78+ ms/st` and 100% CPU saturation). Running on **Gen2** (full Linux microVM) with `WINDSIM_THREADS=1` on a 2-vCPU container keeps vCPU #2 100% free for HTTP polling while Google Highway automatically dispatches **`AVX3_ZEN4`** (512-bit AMD Zen 4 AVX-512).
- **Why `--scaling-cpu-target=disabled` is mandatory for `--max-instances=1`:** Without it, clicking **`Max`** speed saturates CPU above Cloud Run's 60% autoscaling target; because `--max-instances=1` prevents scale-out, Cloud Run's front-end rejects all requests (even `OPTIONS` and `/health`) with HTTP **`429 Too Many Requests`** (lacking CORS headers, surfaced by Chrome as `TypeError: Failed to fetch`).
- **Why `weather_server.cpp` uses a lock-isolated snapshot cache (`snapshotMtx`) + `PriorityLock` (`httpWaiters`):** In `Max` mode (`speedRt = 0`), `simThread` continuously advances steps. Publishing pre-encoded `status`/`geography`/`slab` snapshots into `snapshotMtx` lets any number of Admin and Viewer tabs poll `/api/status` and `/api/slab` with zero solver mutex contention, while `httpWaiters` guarantees `POST /api/control` and `POST /api/checkpoint` always win `state.mtx` immediately after the current step finishes (`73 ms` RTT observed live at `Max` speed).
- **Measured Live Cloud Run Gen2 Results (`C48 × 12`, `windsim_C48_s337219_d092.wsck`):**
  - Target: `AVX3_ZEN4` (1T), `99.5 ms/st`, **`10.6 st/s` (`~1,591× RT` — ~1.8 sim-days/min)** at uncapped `Max` speed.
  - Concurrent Admin + Viewer + Slab + Health stress test at `Max`: `0` errors (`0` `429`s), bit-identical step/day synchronization across Admin & Viewer clients, and `73 ms` RTT to switch back to `24× RT`.
- **Shareable Read-Only Live Viewer Link:** Use the URL `#fragment` (never query strings) so the viewer token stays out of HTTP requests and server/proxy logs:
  ```text
  https://marcuscarausius.github.io/windsim/weather.html#server=https://<CLOUD_RUN_URL>&token=<WINDSIM_VIEWER_TOKEN>
  ```
  The HUD detects `role: "viewer"` from `/api/status`, opens directly in **`Live Viewer (RO)`** mode, hides admin speed/pause controls, and the server enforces **`403 Forbidden`** on `POST /api/control`, `POST /api/checkpoint`, and `GET /api/checkpoint`.
- **Direct PowerShell `.wsck` Warm-Start Upload:**
  ```powershell
  Invoke-WebRequest -Method POST `
    -Uri "https://<CLOUD_RUN_URL>/api/checkpoint" `
    -Headers @{ Authorization = "Bearer <WINDSIM_TOKEN>" } `
    -ContentType "application/octet-stream" `
    -InFile "C:\path\to\world.wsck" -UseBasicParsing
  ```
- **Teardown After Short-Term Testing (Stops Compute Billing Immediately):**
  ```powershell
  gcloud.cmd run services delete windsim-weather --region=us-central1 --configuration=windsim --project=windsim-518313 --quiet
  ```
  *(The ~80 MB image in Artifact Registry stays inside the 0.5 GB free tier at \$0/mo, so future tests redeploy in ~15 seconds without rebuilding.)*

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
  --token "<STRONG_ADMIN_TOKEN>" --viewer-token "<STRONG_VIEWER_TOKEN>" \
  --cors "https://apparentwind.games,https://marcuscarausius.github.io"
```

### GCP Hosting Cost Comparison & `apparentwind.games` Production Roadmap

We purchased **`apparentwind.games`** via **Google Cloud Domains** (hosted on **Google Cloud DNS**, ~\$0.20/mo) in project `windsim-518313` to keep the entire production multiplayer stack **100% Google-owned** (no third-party reverse proxies or external wildcard DNS):

| Hosting Option (`us-central1`, 24/7 Always-On) | Compute | 100%-Google HTTPS | Est. Cost / Day | Est. Cost / Month | Role |
| :--- | :---: | :---: | :---: | :---: | :--- |
| **Cloud Run Gen2** (2 vCPU, 1 GiB, `--no-cpu-throttling`) | ~\$98/mo | Included (`*.run.app`) | ~\$3.28 | ~\$98 | Short-term tests (pay per hour, delete after test) |
| **Cloud Run Gen2** (1 vCPU, 512 MiB, `--no-cpu-throttling`) | ~\$49/mo | Included (`*.run.app`) | ~\$1.64 | ~\$49 | Lower-cost short/medium Cloud Run test |
| **GCE `e2-small`** (2 vCPU shared, 2 GiB) + **GCP HTTPS LB** | ~\$12/mo | ~\$18/mo (Google-managed SSL) | ~\$1.00 | ~\$30 | Cheapest 24/7 live weather server w/ persistent SSD |
| **GCE `e2-medium`** (2 vCPU shared, 4 GiB) + **GCP HTTPS LB** | ~\$25/mo | ~\$18/mo (Google-managed SSL) | ~\$1.42 | ~\$43 | Recommended 24/7 weather + early multiplayer hosts |
| **GCE `c3d-standard-4`** (4 vCPU Zen 4 AVX-512) + **GCP HTTPS LB** | ~\$130/mo | ~\$18/mo (Google-managed SSL) | ~\$4.90 | ~\$148 | Multi-Realm production (100+ worlds + sailboat sims) |

*(Note on viewer egress: first 1 GiB/mo North America egress is free, then ~\$0.12/GiB; an active open browser tab streaming `384 KB` slabs at ~1.5 Hz pulls ~2 GiB/hr.)*

#### Production Checklist for `apparentwind.games`
1. **100% Google-Managed HTTPS Frontend:** Attach a single **Google Cloud External Application Load Balancer** (~\$18/mo) with a **Google-managed SSL certificate** covering `apparentwind.games` (web client), `weather.apparentwind.games` (weather server), and future `play.apparentwind.games` (multiplayer sailboat servers) via Cloud DNS `A` records.
2. **Persistent Disk & Systemd:** Mount a persistent SSD at `/var/lib/windsim` with `--checkpoint /var/lib/windsim/world.wsck --autosave /var/lib/windsim/world.wsck` so VM reboots resume bit-identically in `~21 ms`.
3. **Firewall & Auth Hygiene:** Keep `windsim_weather_server` private behind the Load Balancer / VPC firewall, store `WINDSIM_TOKEN` and `WINDSIM_VIEWER_TOKEN` in **Google Cloud Secret Manager** (never in GitHub), and lock `WINDSIM_CORS` to `https://apparentwind.games,https://marcuscarausius.github.io`.
4. **Warm-Start Workflow:** Spin up 20–90 simulated days locally on desktop WebGPU in seconds, push via **`Push Local → Srv`** (or PowerShell `POST /api/checkpoint`) using `WINDSIM_TOKEN`, and share read-only `weather.apparentwind.games` access using `WINDSIM_VIEWER_TOKEN` (or `--public-read` for open public demos).
