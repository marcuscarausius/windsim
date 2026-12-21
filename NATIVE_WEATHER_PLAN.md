# WindSim Native C++ / Portable SIMD (Google Highway) & WASM Weather Plan

> **Purpose of This Document**
> This is the persistent engineering plan and handoff reference for porting WindSim's 12-level Global Numerical Weather Prediction (NWP) engine (`src/weather/`) from parallel TypeScript CPU (`nwpCpu.ts`) + WebGPU (`WGSL`) compute solvers to a **single, portable C++17 + Google Highway (`hwy`) atmospheric core** that compiles to:
> 1. **Client-side WebAssembly (`WASM SIMD128` + multi-threaded Web Workers / `pthreads`)** for fast, cross-browser, GPU-independent single-player planet exploration (`weather.html`) and World Owner offline climate testing.
> 2. **Server-side Native Binaries / Node.js Addons (`x86-64 AVX2 / AVX-512` and `ARM64 NEON`)** for cheap, CPU-only authoritative multi-Realm weather hosting (Minecraft Realms model), sub-minute custom-world spin-ups, fog-of-war local weather stencils, World Owner god-view slabs, and zero-IPC coupling with WindSim's native C++ sailboat physics server ([NATIVE_PHYSICS_PLAN.md](./NATIVE_PHYSICS_PLAN.md)).
>
> **Current Status (Phases 0–4 + Authoritative Server & Checkpoint UI Implemented & Verified):**
> The portable C++17 + Google Highway 12-level Global NWP core (`native/weather/`), Emscripten ST & 4T MT (256 MB SAB) WASM SIMD128 bundles (`public/wasm/windsim_weather_{st,mt}.{mjs,wasm}`), live `weather.html` 3-tab World Setup (`New World` · `Load .wsck` · `Connect Server`) + 3-backend integration (**`GPU (WGSL)` default** · `WASM 4T/1T` · `CPU Ref` + 3-way parity), lossless cross-backend `.wsck` export/import, and the standalone zero-dependency Native C++ server (`windsim_weather_server`, Linux `Dockerfile`, `nwp_io.{hpp,cpp}`, `weather_feed.{hpp,cpp}`, `bench_realms_server`) are all implemented and verified. See **[WEATHER_PERFORMANCE.md](./WEATHER_PERFORMANCE.md)** for measured 5-backend benchmarks and **[WEATHER_SERVER.md](./WEATHER_SERVER.md)** for server API & GCP deployment steps. All **64/64 Vitest tests** pass.

---

## 1. Strategic Goals & Motivation

### 1.1 Why Build a Portable C++ / Google Highway Core for Global Weather?
WindSim's Global NWP solver (`12`-level Simmons–Burridge hybrid $\sigma$–$p$ Hydrostatic Primitive Equations on an equiangular cubed sphere; see [WEATHER_NWP.md](./WEATHER_NWP.md)) currently runs in two separate implementations: `nwpCpu.ts` (TypeScript reference) and `nwpDynamics.wgsl` + `nwpPhysics.wgsl` (WebGPU compute). Porting the atmospheric core to the same C++17 + Google Highway stack already proven for sailboat physics solves five hard problems for both single-player and multiplayer deployment:

1. **Eliminating Cloud GPU Costs for Multiplayer Worlds:**
   - An always-on cloud GPU (e.g., GCP `g2-standard-4` with NVIDIA L4 at ~\$516/mo on-demand or ~\$309/mo Spot) is financially incompatible with Minecraft-Realms-style private worlds and operationally heavy (Linux Vulkan/NVIDIA drivers, Spot preemptions, GPU quotas).
   - Interactive `weather.html` only needed a GPU to fast-forward months at `~86,400×` real time. At realistic persistent-game clock speeds (`1×–24×` real time), a **C++ Highway CPU solver** runs an entire `C64 × 12` planet at **`~1,800–2,400×` real time on a single cloud vCPU**—meaning **one active `C64` Realm at `12×` game speed uses `< 0.7%` of a single cheap CPU core**, and even a **15-day atmospheric spin-up for a brand-new custom world finishes in ~60–90 seconds on an 8-vCPU CPU host** with zero cloud GPU required.
2. **Fog-of-War Security & Zero-Egress Local Weather Delivery:**
   - Regular players should only observe weather in the immediate neighborhood of their boats; the full global atmosphere stays private to the **World Owner** (official admins or private Realm subscribers).
   - Client-side deterministic lockstep is **impossible** for NWP: atmospheric flow is chaotic (errors double every ~1.5–3 simulated days) and `float32` CPU-vs-GPU divergence reaches `5.3e-4 m/s` in just 6 steps—meaning players on different GPUs would experience different hurricanes within 1–2 weeks, and distributing global states would break fog-of-war.
   - Running the canonical C++ weather engine **authoritatively on the Realm server** lets the server keep the current global slab in RAM (`~1.5 MB` at `C64`), push only a **`3×3` or `5×5` cell stencil (`144–400 bytes`)** to each player over their gameplay WebSocket (~2 B/s, eliminating any public weather CDN), and serve full global `150 KB` slabs strictly to authenticated World Owners.
3. **Zero-IPC In-Process Coupling with Server-Side Sailboat Physics & NPCs:**
   - Because WindSim's authoritative sailboat engine (`native/solvers/`) is already C++17 + Highway, compiling the NWP engine into the same native library lets the authoritative `20 Hz` sailboat solver and LOD-0/1/2 NPC merchant/pirate fleets query continuous local wind, MSLP, CAPE/squalls, precipitation, and SST directly in memory (`WeatherFeed::sampleAt(lat, lon)`) with zero serialization overhead.
4. **Universal Client-Side Single-Player Portability:**
   - Compiling the identical C++ Highway NWP core to **WASM SIMD128 + 4-worker Pthreads** enables smooth, interactive `C48` / `C64` global weather simulation directly in browsers without WebGPU compute support (Safari/iOS, Firefox, Linux, older laptops) while uploading compact display slices to `GlobeRenderer` (or a future WebGL2 globe renderer).
5. **Single Canonical CPU Solver (Avoiding a 3-Way Parity Tax):**
   - Porting `nwpCpu.ts` to C++ Highway avoids maintaining three separate NWP engines (JS + WGSL + Server C++). Once verified, the C++ core serves both client WASM and native Linux servers, with `nwpCpu.ts` retained only as an archival test reference (or retired alongside Phase 5 consolidation).

### 1.2 Target Execution Profiles (One Codebase, Two Deployment Targets)

```mermaid
flowchart TB
    CORE["Canonical C++17 Global NWP Core (native/weather/)\nLevel-Major SoA + Cubed-Sphere Unit-Stride SIMD (Google Highway)\nZero x86/ARM/WASM-specific intrinsics"]

    CORE -->|"clang++ / cl.exe / GCC\nHWY_AVX2 (8x f32) · HWY_AVX3 (16x f32) · HWY_NEON (4x f32)\n+ OpenMP / Thread Pool"| SERVER["Native Realm Server / Node N-API Addon"]
    CORE -->|"Emscripten (em++)\n-O3 -msimd128 [-pthread]\nHWY_WASM (4x f32) + 256 MB SharedArrayBuffer"| CLIENT["Browser Client WASM Module (windsim_weather)"]

    SERVER --> S_LIVE["Multi-Realm Authoritative Weather\n100+ active C64 Realms / vCPU @ 12x RT\n~60-90s 15-day spin-up on 8 CPU cores"]
    SERVER --> S_FEED["In-Process WeatherFeed + Fog-of-War Stencils\n144-400 B local patch/player over WebSocket\nZero-IPC wind/storm feed into C++ Sailboat & NPC solvers"]
    SERVER --> S_IO["Private Storage Checkpoints & Owner God-View\n8.4 MB lossless f32 3D ckpt (hibernate < 300 ms)\n150 KB Brotli 2D global slabs (Owner-only)"]

    CLIENT --> C_SIM["Single-Player & Offline Planet Explorer\n4-Worker WASM SIMD128 (~55-90 steps/s @ C64)\n(Auto-fallback to 1T SIMD128 if !crossOriginIsolated)"]
    CLIENT --> C_REN["Selective Renderer Upload (< 0.15 ms/frame)\nsurf0 + diag2d (1.96 MB @ C64) -> GlobeRenderer\n(state0 uploaded only when upper-air wind slider active)"]
```

---

## 2. Empirical JS Baseline, Algorithmic Bottlenecks & Performance Projections

### 2.1 Measured Per-Kernel JS CPU Profile (`src/weather/nwpCpu.ts`)

Measured directly in Node.js V8 with full 12-level moist column physics (`physicsInterval = 3`) and biharmonic $\nabla^4$ hyperdiffusion enabled on the default 95% ocean planet (`seed = 1337`):

| Kernel *(amortized per full dynamics step)* | `C48 × 12` (`13,824` cols, `dt = 150 s`) | `C64 × 12` (`24,576` cols, `dt = 110 s`) | `C96 × 12` (`55,296` cols, `dt = 75 s`) | Share of Step |
| :--- | :---: | :---: | :---: | :---: |
| **`computeGradients` (3× RK3 stages)** | `248.1 ms` | **`448.2 ms`** | `1,016.5 ms` | **47.6%–49.4%** |
| **`computeFluxAndStage` (3× RK3 stages)** | `135.5 ms` | **`259.3 ms`** | `568.9 ms` | **26.0%–28.1%** |
| **`stepColumnPhysics` (1/3× amortized)** | `69.7 ms` *(209 ms/call)* | **`92.2 ms`** *(276 ms/call)* | `198.1 ms` *(594 ms/call)* | **9.6%–13.4%** |
| **`computeHydrostatic` (3× RK3 stages)** | `42.8 ms` | **`77.9 ms`** | `174.6 ms` | **8.2%–8.5%** |
| **`applyHyperdiffusion` (1× per step)** | `25.3 ms` | **`45.3 ms`** | `101.6 ms` | **4.9%** |
| **Total Wall Time per Step (1 JS Thread)** | **`521.5 ms`** | **`922.8 ms`** | **`2,059.6 ms`** | **100%** |
| **Wall Time per Simulated Day (1 JS Thread)** | `4.8 min` (`576` steps) | **`12.0 min`** (`786` steps) | `39.4 min` (`1,152` steps) | — |
| **Max Speedup vs. `1×` Real Time (1 JS Thread)** | `288×` RT | **`119×` RT** | `36.4×` RT | — |

### 2.2 Five Compounding Algorithmic & SIMD Optimizations

Inspecting `nwpCpu.ts` against the profile above reveals why `computeGradients` + `computeFluxAndStage` burn **76%–77%** of total runtime—and how exact algorithmic refactoring + Google Highway SIMD combine for a **`30×–55×` single-core speedup** (and **`120×–220×` multi-core**) with **zero physics compromise**:

1. **Eliminating ~684 Redundant Transcendentals & ~72 `acos`/`sqrt` Calls per Column per Step (~3.0×–4.0× before SIMD):**
   - **`computeHydrostatic` → Cached `lnP`, `dp`, `TvPrime`, `exner`:** Currently `computeGradients` recomputes `log(pBot/pTop)`, `exp(-alpha)`, and `log(pMid)` for `c` *and* all 4 neighbors (`5 × 12 × 3 = 180` `log/exp/log` triples = **540 transcendentals/column/step**!), and `computeFluxAndStage` recomputes `log(pMidN)` **144 more times**. Using the exact algebraic identity $\ln p_{\text{mid}} = \ln p_{\text{bot}} - \alpha$ once inside `computeHydrostatic` and storing compact per-`(k, c)` scratch planes `lnP`, `dp`, `TvPrime`, and `exner` removes **100% of `log`, `exp`, and `pow` calls** from `computeGradients`, `computeFluxAndStage`, and `applyHyperdiffusion` (`thRef = T_REF / exner`)!
   - **Precomputed Static Neighbor Reconstruction & Parallel-Transport Constants:** In `computeFluxAndStage`, every `un < 0` face (~50% of all faces = `~72` times/column/step) currently calls `Math.acos(dotNM)` and `Math.sqrt(...)` to reconstruct the neighbor-to-midpoint tangent vector `nrm`, even though `nrm` is **100% static geometry** (`edgeGeom[nb, revDir].drm`). Likewise, `invDenCM = 1/(1 + r_c · m)`, `invDenNM = 1/(1 + r_nb · m)`, `sCM = (r_c + m) * invDenCM`, and `sNM = (r_nb + m) * invDenNM` are constant across all 12 levels and all timesteps. Precomputing them once at grid build removes all `acos`/`sqrt`/divisions from the flux loop.
   - **Column Physics Deduplication:** Inside `stepColumnPhysics`, cache `trans[k] = exp(-dTauLayer[k])` and Planck emission `B[k] = σ * T[k]^4` once across both the downward and upward LW sweeps (currently computed twice), reuse `lnRatio[k]`, and **share the 12-level Thomas tridiagonal LU factorization** across `vx`, `vy`, `vz` (identical matrix—currently built and factored 3 separate times!).
2. **Level-Major SoA Layout Vectorized Across Horizontal Columns (`L = 4` WASM/NEON, `8` AVX2, `16` AVX-512):**
   - **Why horizontal columns instead of vertical levels (`K = 12`)?** Four major kernels have strict sequential vertical dependencies (`computeHydrostatic` `k = 11 → 0`, 2-stream SW/LW radiation sweeps, 12-level Thomas tridiagonal PBL solve, and upward exact-LCL CAPE/CIN & entraining-plume parcel lifts), and `K = 12` does not evenly fill 8-wide AVX2 or 16-wide AVX-512 lanes.
   - Storing every 3D field in **Level-Major SoA** (`field[k * cellStride + c]`, with `cellStride = (numCells + 15) & ~15`) lets every SIMD register process **`L` independent adjacent columns `(c .. c+L-1)` simultaneously** at **100% lane utilization** across all dynamics *and* column-physics kernels!
   - Better yet: at `C64`, one full cube face (`64 × 64 = 4,096` columns) of a single field/level is just **`16 KB`** (fits completely in L1 cache), and the active 3D state fits inside modern L3 caches (96 MB on Ryzen 7800X3D).
3. **Cubed-Sphere Interior Unit-Stride Fast Path (`93.8%` of `C64`, `95.9%` of `C96` — Zero `GatherIndex`!):**
   - In `cubedSphere.ts`, cell indices are strictly `c = (f * N + j) * N + i`, with edge directions `d = 0 (+i)`, `1 (-i)`, `2 (+j)`, `3 (-j)`.
   - For every **interior cell** `(i ∈ [1..N-2], j ∈ [1..N-2])` on every face `f ∈ [0..5]`, the 4 neighbor indices are **exact constant offsets**: `c + 1`, `c - 1`, `c + N`, and `c - N`!
   - That means `computeGradients`, `computeFluxAndStage`, `hyperdiffLap`, `hyperdiffApply`, and `computeOceanHeatDiff` use **contiguous unaligned SIMD loads (`hn::LoadU(d, ptr + c ± 1 / c ± N)`)** across **94%–96% of the entire planet**—completely avoiding `GatherIndex` (which WASM SIMD128 lacks in hardware and emulates via slow scalar lane inserts!).
   - Only the `4N - 4` perimeter cells per face (`6.2%` at `C64`, `4.1%` at `C96`) execute the general cross-face `neighborIdx[c*4 + d]` path.
4. **Portable `1–2 ULP` Highway SIMD Transcendentals (`hwy/contrib/math/math-inl.h`):**
   - Google Highway (`third_party/highway/hwy/contrib/math/math-inl.h`, already checked into this repo) provides vector-length-agnostic, `~1–2 ULP` `hn::Exp`, `hn::Log`, `hn::Log2`, and `hn::Exp2` across AVX2, AVX-512, NEON, and WASM SIMD128.
   - Replace `pow(pMid / P_REF, KAPPA)` with `hn::Exp2(d, hn::Mul(kKappa, hn::Log2(d, ratio)))` (skipping redundant `ln(2)` scaling) while maintaining exact `float32` hydrostatic lake-at-rest (`< 0.01 kt` over 3,500 m mountains).
5. **Lock-Free Multi-Threading via Existing `ParallelRuntime` (`native/core/thread_pool.hpp`):**
   - Every NWP dynamics pass and column-physics pass has zero horizontal write-after-write dependencies; partitioning across `(face, row)` slabs (`minGrain >= 256` columns) gives clean cache-line-aligned scaling across both **4-worker WASM Pthreads** (zero `Atomics.wait` on main thread) and **8T+ Native OpenMP** on servers.

### 2.3 Roofline & Projected Performance Ladder (Desktop, Client WASM & Cloud Server)

Total memory traffic per full `C64` RK3+$\nabla^4$+Physics step in compact Level-Major SoA is `~380–420 MB` (`~6.5 ms` DDR5 floor at 60 GB/s; `~2–3 ms` L3-resident on 7800X3D). Combining roofline bounds with our measured sailboat Highway ratios yields realistic target ranges:

| Execution Target | `C48 × 12` (`dt = 150 s`) | `C64 × 12` (`dt = 110 s`) | `C96 × 12` (`dt = 75 s`) | `C64` 15-Day Spin-Up | `C64` Realms / 1 Cloud vCPU *(12× RT)* |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **Current Unmodified JS (`nwpCpu.ts`, 1T desktop)** | `521 ms` (`288×` RT) | **`923 ms`** (`119×` RT) | `2,060 ms` (`36×` RT) | `~3.0 hr` *(5.4 hr cloud)* | `~5` Realms |
| **Target Exact Opt. JS (Phase 0, 1T desktop)** | `~150–190 ms` | **`~270–340 ms`** | `~600–750 ms` | `~55–65 min` | `~15–20` Realms |
| **Target C++ Hwy AVX2 / AVX-512 (1T desktop)** | `~10–16 ms` (`~11,000×` RT) | **`~18–30 ms`** (`~4,500×` RT) | `~42–68 ms` (`~1,400×` RT) | `~3.5–6 min` | — |
| **Target C++ Hwy AVX2 / AVX-512 (8T desktop)** | `~2.5–4.5 ms` | **`~4.5–8.0 ms`** (`~18,000×` RT) | `~11–18 ms` (`~5,200×` RT) | **`~50–95 s`** | — |
| **Target C++ Hwy Cloud Server (1 vCPU, 2× derate)** | `~22–32 ms` (`~5,500×` RT) | **`~40–60 ms`** (`~2,200×` RT) | `~95–135 ms` (`~650×` RT) | `~1.5–2.5 min` *(on 8 vCPU)* | **`~100–150` Realms** *(C96: ~40)* |
| **Target Client WASM SIMD128 (1T)** | `~20–30 ms` (`33–50` steps/s) | **`~35–55 ms`** (`18–28` steps/s) | `~85–125 ms` (`8–12` steps/s) | `~7–11 min` | — |
| **Target Client WASM SIMD128 (4T Pthreads)** | `~6–10 ms` (`100+` steps/s) | **`~11–18 ms`** (`55–90` steps/s) | `~26–42 ms` (`24–38` steps/s) | `~2.2–3.5 min` | — |

*(Note: For pure visual `86,400×` climate time-lapsing on high-end desktops, `NwpGpuSolver` on an RTX 3080 remains ~5–10× faster than 8T CPU—so `weather.html` can retain `GPU (WGSL)` as an optional turbo mode while `WASM (C++ Highway)` handles portable client execution and native Highway handles all server Realms!)*

### 2.4 Memory Footprint, Fixed MT WASM Sizing & Multi-Realm Server RAM Sharing

Because C++ separates **persistent prognostic state** from **ephemeral RK3/gradient scratch**, memory usage drops substantially compared to the 4-slot pooled GPU buffers (`statePool` + `gradBuf`):

| Memory Pool | `C48 × 12` (`13,824`) | `C64 × 12` (`24,576`) | `C96 × 12` (`55,296`) | Shared Across Multi-Realm Server Worlds? |
| :--- | :---: | :---: | :---: | :---: |
| **Static Cubed-Sphere Topology & Edge Precomp** | `5.8 MB` | `10.3 MB` | `23.2 MB` | **Yes** (1 copy per resolution `N`!) |
| **Per-World Persistent Prognostic State** (`slot 0`: `vx,vy,vz,θ,q,ω,cloud`, `surf0`, `hMix`, `prevPs`, `elev/land/albedo/z0`, `diag2d`) | **`6.8 MB`** | **`12.1 MB`** | **`27.2 MB`** | No (per active Realm; `8.4 MB` gzip when hibernated!) |
| **Ephemeral Step Scratch** (`RK1/RK2` 5-field slots, `grad` 18-field + `lnP/dp/Tv'/exner`, `lap` scratch) | `19.5 MB` | `34.7 MB` | `78.1 MB` | **Yes** (1 scratch arena per worker thread!) |
| **Packed GPU-Upload Staging** (`surf0 + diag2d` + optional `state0`, client WASM only) | `6.5 MB` | `11.6 MB` | `26.0 MB` | Client only |
| **Total Standalone Client WASM Heap** | **`~38.6 MB`** | **`~68.7 MB`** | **`~154.5 MB`** | — |
| **Incremental Server RAM per Active Realm** | **`~6.8 MB`** | **`~12.1 MB`** | **`~27.2 MB`** | **~150 active `C64` Realms fit in 2 GB RAM!** |

> **Critical WASM MT Sizing Invariant:** Unlike the sailboat MT WASM bundle (`128 MB` fixed `SharedArrayBuffer`), the standalone weather MT WASM bundle (`public/wasm/windsim_weather_mt.wasm`) **must allocate `256 MB` fixed `SharedArrayBuffer`** (`-sALLOW_MEMORY_GROWTH=0 -sINITIAL_MEMORY=268435456`) so `C96 × 12` (`~155 MB` peak heap) runs cleanly without memory growth warnings or OOMs.

---

## 3. Target Architecture & Codebase Organization

Integrate the NWP engine cleanly beside the existing sailboat physics core inside `native/`, reusing `native/core/math.hpp`, `native/core/simd_math.hpp`, and `native/core/thread_pool.hpp`:

```text
native/
├── CMakeLists.txt                     # Builds windsim_physics, windsim_weather, and unified windsim_server
├── core/                              # Shared by Sailboat Physics & Global Weather
│   ├── math.hpp                       # Vec3, constants
│   ├── simd_math.hpp                  # Highway toggle-guarded helpers (+ FastExp/Log wrappers via math-inl.h)
│   └── thread_pool.hpp                # Futex-free ParallelRuntime (WASM Pthreads / OpenMP / ST)
├── weather/
│   ├── planet_config.hpp              # Physical constants, HYBRID_A/B, PlanetParams, computeSunDirection()
│   ├── cubed_sphere.hpp/.cpp          # Equiangular grid builder, WLS gradients, precomputed nrm/sCM/sNM edge tables
│   ├── planet_generator.hpp/.cpp      # Deterministic tectonic plates, spread control, hotspot chains, island arcs
│   ├── nwp_state.hpp                  # Level-Major SoA buffers, shared ThreadScratch arena, 16-float alignment
│   ├── nwp_dynamics.hpp/.cpp          # Highway kernels: Hydrostatic, WLS Gradients/TVD, Rhie-Chow Flux/RK3, Nabla^4
│   ├── nwp_physics.hpp/.cpp           # Highway kernels: OceanHeatDiff, Radiation, Charnock/Thomas PBL, Exact-LCL CAPE & Convection
│   ├── nwp_solver.hpp/.cpp            # High-level NwpHwySolver orchestrator, diagnostics, NaN/mass watchdog
│   ├── nwp_io.hpp/.cpp                # Lossless f32 3D checkpoints, Owner 16 B/cell quantized global slabs, Fog-of-War local stencils
│   └── weather_feed.hpp/.cpp          # Exact C^0 cross-face bilinear sampler (matches globeShaders.wgsl resolveFaceTap)
├── bindings/
│   ├── wasm_api.cpp                   # Existing sailboat WASM C ABI
│   ├── wasm_weather_api.cpp           # Separate weather WASM C ABI (flat linear-memory pointers, zero JS objects)
│   └── node_weather_addon.cpp         # Node-API (N-API) server addon (or unified Realm server C++ executable)
└── solvers/                           # Existing 5 C++ Highway sailboat solvers
```

### 3.1 Internal Level-Major SoA Layout & Interior/Perimeter Execution Pattern

Every 3D variable uses contiguous horizontal stride `S = (numCells + 15) & ~15` floats per level (`ptr(k, c) = base + k * S + c`):
- **Prognostic State (`slot 0`):** `vx[12*S]`, `vy[12*S]`, `vz[12*S]`, `theta[12*S]`, `q[12*S]`, `phiPrime[12*S]`, `omega[12*S]`, `cloud[12*S]`.
- **RK3 Staging (`slots 1, 2`):** Only the 5 advected fields (`vx, vy, vz, theta, q`) + `ps[S]` are needed in `RK1`/`RK2` (saving 37% RAM vs. full 8-field slots!).
- **Hydrostatic Cache (populated in Pass A1, consumed in A2, B, C):** `lnP[12*S]`, `dp[12*S]`, `tvPrime[12*S]`, `exner[12*S]`.
- **Cubed-Sphere Stencil Execution (Passes A2, B, C1, C2):**
  ```cpp
  // For each face f in 0..5, parallelized across (f, j) rows via ParallelRuntime:
  //   1. Interior strip j in [1..N-2], i in [1..N-2]:
  //      Vectorize across i += Lanes(d) using contiguous LoadU(c+1), LoadU(c-1), LoadU(c+N), LoadU(c-N)!
  //      Tail (remaining < Lanes(d) interior cells) handled cleanly with masked or scalar fallback.
  //   2. Perimeter ring (j == 0, j == N-1, i == 0, i == N-1):
  //      Only 4*N - 4 cells/face (6.2% @ C64); uses exact cross-face neighborIdx[c*4 + d].
  ```
- **Precomputed Static Edge Geometry (SoA per direction `d ∈ 0..3`, stride `S`):**
  - Store `nx[d][c], ny[d][c], nz[d][c], edgeLen[d][c]`, `mx[d][c], my[d][c], mz[d][c], invDistCenter[d][c]`, `ex[d][c], ey[d][c], ez[d][c], cosNO[d][c]`, `drmX/Y/Z[d][c]`, **plus** precomputed `nrmX/Y/Z[d][c]` (neighbor-to-midpoint vector, eliminating `acos` + `sqrt`), `sCM_x/y/z[d][c] = (r_c + m)/(1 + r_c·m)`, and `sNM_x/y/z[d][c] = (r_nb + m)/(1 + r_nb·m)` (eliminating 24 divisions/column/stage!).

### 3.2 Client-Side WASM Build, Packaging & Selective `GlobeRenderer` Bridge

1. **Separate WASM Bundle (`public/wasm/windsim_weather_{st,mt}.{mjs,wasm}`):**
   - Keep `windsim_weather` separate from `windsim_physics` (`scripts/build-weather-wasm.ps1` + `npm run build:weather-wasm`) so `designer.html` / `index.html` never pay the 256 MB `SharedArrayBuffer` footprint or code size of the NWP solver, and `weather.html` stays self-contained.
   - Reuse the exact Emscripten 7.0.5 toolchain (`third_party/emsdk`), Vite COOP/COEP headers (`vite.config.ts`), `public/coi-serviceworker.js`, and runtime `!window.crossOriginIsolated` fallback to 1T SIMD128 already validated in `src/physics/wasmPhysics.ts`.
   - Use non-literal `new URL(rel, import.meta.url)` asset loading so Vite never duplicates `public/wasm/` into `dist/assets/`.
2. **Selective Zero-Compute WebGPU Renderer Upload (`GlobeRenderer.bindWasm()`):**
   - `globeShaders.wgsl` and `globeParticles.wgsl` read only **slot 0** of `surfPool`, `diag2d`, and (only when `vizMode == 1 && windLevel > 0`) **slot 0** of `statePool`.
   - Expose flat AoS-packed export buffers from C++ (`_ws_nwp_pack_render_2d()` → `surf0` + `diag2d`; `_ws_nwp_pack_render_3d()` → `state0` only on demand).
   - **Per-frame upload cost (`C64`):** **`1.96 MB` (`< 0.15 ms` over PCIe)** in Composite, 10 m Wind, MSLP Isobars, CAPE & Storms, and Surface Temp modes; `9.44 MB` (`~0.7 ms`) only when inspecting upper-air wind levels `k = 0..11`.
   - Copy `SharedArrayBuffer`-backed WASM views into persistent **non-shared** JS `Float32Array` scratch buffers before `device.queue.writeBuffer()` (mandatory WebGPU spec invariant).

### 3.3 Server-Side Multiplayer & Realms Integration (`nwp_io` + `weather_feed`)

Design the C++ weather engine from Day 1 for the **Minecraft Realms** multi-world architecture:

1. **Multi-Realm Shared-Scratch Runtime:**
   - One worker thread owns a single `NwpThreadScratch` (`~35 MB` at `C64`) and a single static `CubedSphereGridHwy` (`~10.3 MB`), and round-robins across dozens of lightweight `NwpWorldState` instances (`~12.1 MB` each).
   - **Hibernation (< 300 ms wake):** When 0 players occupy a private Realm for > 30 min, serialize `NwpWorldState` via `serializeCheckpoint()` (`8.4 MB` gzipped lossless `float32`) to private R2/GCS and free RAM (\$0.0002/mo dormant cost).
2. **Fog-of-War Local Stencil Extraction (`extractLocalStencil(lat, lon, halfWidth)`):**
   - Given a boat's `(lat, lon)`, resolve its cubed-sphere cell `(f, i, j)` and extract the `(2r+1) × (2r+1)` local cell neighborhood (`3×3` = 9 cells = `144 B`; `5×5` = 25 cells = `400 B` quantized to 16 B/cell: `u10E, u10N, mslp, precip, t2m, Ts, gust, cloud, stormIdx, cape`) across face boundaries via `resolveFaceTap()`.
   - Push directly over the player's gameplay WebSocket whenever the boat crosses a cell or a simulated hour ticks (~2 B/s/player). Players can never inspect distant hurricanes or decode global weather.
3. **World Owner God-View Global Slab Exporter (`exportOwnerGlobalSlab()`):**
   - Planar byte-split + spatial-delta quantized 16 B/cell snapshot (`~150 KB` Brotli at `C64`, `~3.6 MB/sim-day`) written to a **private** bucket or streamed over an authenticated owner dashboard socket so only the World Owner can view global storms in `weather.html`.
4. **In-Process `WeatherFeed::sampleAt(lat, lon, simTimeSec)`:**
   - Exact `C^0` cross-face bilinear interpolation matching `globeShaders.wgsl` (`resolveFaceTap`), plus deterministic seeded subgrid squall/gust synthesis from `(cape, stormIdx, gustBoost)` and future fetch-integrated wave parameters (`Hs, Tp, dir`). Called directly in C++ by both authoritative Tier S3/live sailboat physics and LOD-0/1/2 NPC ship AI.
5. **Custom-World Numerical Guardrails:**
   - Validate player-configured `PlanetParams` before launch (`solarConstant ∈ [1150, 1550]`, `axialTiltDeg ∈ [0, 45]`, `maxMountainM <= 5000`, `oceanFraction ∈ [0, 1]`, `yearDays ∈ [30, 730]`), and run a lightweight per-hour `hasNonFinite` + mass-drift watchdog inside `NwpHwySolver::stepMany()` so one misconfigured custom world can never corrupt a multi-tenant host.

---

## 4. Phased Implementation Roadmap (For Fresh Agent Sessions)

Each phase has concrete deliverables and quantitative exit criteria so future agent sessions can execute one phase cleanly and checkpoint to git:

### Phase 0 — Weather Benchmark Harness & Exact JS Reference Baseline
**Goal:** Establish repeatable, apples-to-apples timing and binary test-case fixtures before writing C++ kernels (mirroring `bench/profileSailboatCpu.ts`).
- **Tasks:**
  1. Add `bench/profileWeatherCpu.ts` (`npm run bench:weather-cpu`) reporting per-kernel wall time (`hydro`, `grad`, `flux`, `hyperdiff`, `colPhys`) across `C48`, `C64`, and `C96` plus mass drift and summary telemetry.
  2. Add `bench/exportWeatherCase.ts` exporting binary `C16` (unit/parity), `C48`, and `C64` planet/state fixtures (after 24h spin-up so clouds, diurnal contrast, and precipitation are active) for standalone native C++ benchmarking.
  3. *(Optional quick win)* Verify exact zero-error removal of redundant `log/exp/acos` in `nwpCpu.ts` only if desired for faster Vitest runs, keeping all 8 NWP tests passing with `< 1e-6` delta.
- **Exit Criteria:** `npm run bench:weather-cpu` runs cleanly; `npm test` and `npm run build` pass with 0 regressions.

### Phase 1 — Core C++17 Cubed-Sphere Geometry & Highway Dynamical Core (`NwpDynamicsHwy`)
**Goal:** Port the cubed-sphere grid + all 4 dry/moist dynamical-core passes to Level-Major SoA C++17 + Google Highway with `HWY_DYNAMIC_DISPATCH`.
- **Tasks:**
  1. Implement `native/weather/planet_config.hpp`, `cubed_sphere.{hpp,cpp}` (exact spherical solid-angle area, 4-neighbor cross-face reciprocity, WLS weights, precomputed `nrm`, `sCM`, `sNM` edge arrays), and `nwp_state.hpp` (16-float-padded Level-Major SoA + `NwpThreadScratch`).
  2. Implement `native/weather/nwp_dynamics.{hpp,cpp}` using `foreach_target.h` + `hwy/contrib/math/math-inl.h` (`hn::Log`, `hn::Exp`, `hn::Exp2`, `hn::Log2`):
     - `ComputeHydrostaticHwy` (caching `lnP`, `dp`, `tvPrime`, `exner`).
     - `ComputeGradientsHwy` (interior unit-stride `c±1, c±N` fast path + perimeter cross-face path, sign-safe Venkatakrishnan + Barth–Jespersen limiters).
     - `ComputeFluxAndStageHwy` (interior/perimeter Rhie–Chow + TVD upwind fluxes, exact vertical continuity, upwind vertical advection, float32-unbiased incremental SSP-RK3 `u0 + w*(uEul - u0)`).
     - `ApplyHyperdiffusionHwy` (terrain-referenced $\theta' = \theta - T_{\text{ref}} / \text{exner}$, interior/perimeter $\nabla^2$ + $-\nu_4 \nabla^4$).
  3. Add native benchmark (`native/weather/bench_nwp_hwy.cpp`) compiled with MSVC/Clang/GCC (`HWY_DYNAMIC_DISPATCH`: AVX2 / AVX-512 / NEON) testing 1T and 8T OpenMP.
- **Exit Criteria:**
  - Exact lake-at-rest over 3,500 m Gaussian mountain: `< 0.01 kt` spurious wind, `< 1e-6` mass drift.
  - Williamson Test Case 2 solid-body rotation (1 full day): `30 m/s` jet held within `< 1%`, `< 1e-6` mass drift.
  - Jablonowski–Williamson (2006) baroclinic cyclogenesis (`C24`, 9 days): matches `NwpCpuSolver` cyclone depth/winds within `< 0.05%`, mass drift `< 1e-6`.
  - Measured 1T/8T native AVX2/AVX-512 speedup verified (`>= 25×` 1T over unmodified JS dynamics).

### Phase 2 — Full Highway Column Physics & Procedural Planet Generator (`NwpPhysicsHwy`)
**Goal:** Port the complete 6-part column physics suite and deterministic planet generator so C++ can simulate and generate entire worlds standalone.
- **Tasks:**
  1. Implement `native/weather/nwp_physics.{hpp,cpp}` vectorized horizontally across `L` columns with branchless Highway masks (`IfThenElse`):
     - `ComputeOceanHeatDiffHwy` (interior/perimeter ocean-only horizontal diffusion).
     - `StepColumnPhysicsHwy`: 24h rotating-sun & diurnal-mean insolation, 3-deck max-random clouds with `omega` modulation & anvil memory, 2-stream SW & layer-by-layer water-vapor + cloud LW radiation (single `exp(-dTau)` + `B` pass), Charnock/WISHE marine fluxes & `z0h = 0.1 z0m` land fluxes, shared-LU 12-level implicit Thomas PBL solver, 2-step Newton large-scale condensation, exact-LCL dry-to-moist parcel lift (undiluted CAPE/CIN + entraining plume), deep top-heavy convection & `LEVEL_SHALLOW_TOP` (`k=8`) trade-inversion-capped shallow convection, storm index & gust boost, wind-driven storm mixed-layer deepening (`hBase → 42 m`), and 150 mm land bucket.
     - `SnapshotBarometerHwy` & `UpdateDiagnosticsHwy`.
  2. Port `native/weather/planet_generator.{hpp,cpp}` (exact mulberry32 PRNG, Noise3D, repelled Fibonacci plates, two-stage hotspot/arc sea-level coupling, `0%–100%` quantile calibration) so native servers can generate worlds directly from a `PlanetParams` JSON with bit-equivalent geography.
- **Exit Criteria:**
  - `C16 × 12` 6-step full moist parity vs. `NwpCpuSolver` and `NwpGpuSolver`: `ps` rel diff `< 1e-3%`, `θ` `< 2e-3%`, `v` `< 5e-3%`, `CAPE` `< 0.5 J/kg`, `q >= 0`.
  - 30-day `C64 × 12` full climate integration on native C++ Highway: mass drift `< 2e-5`, global mean `T2m ∈ [14.5, 16.5] °C`, sharp seasonally migrating ITCZ, brisk trade winds, and coherent intensifying tropical cyclones with 0 `NaN`/`Infinity`.

### Phase 3 — Emscripten WASM SIMD128 + Pthreads Bundle & Live `weather.html` Integration
**Goal:** Compile `native/weather/` to ST & 4T MT WASM SIMD128 and wire it cleanly into `weather.html` with live 3-way parity (`CPU · WASM · GPU`).
- **Tasks:**
  1. Implement `native/bindings/wasm_weather_api.cpp` (flat linear-memory pointers, `setPlanetParams`, `buildGrid`, `initRealisticClimate`, `stepMany`, `packRender2D`, `packRender3D`, `computeSummary`, `serializeCheckpoint`, `deserializeCheckpoint`).
  2. Add `scripts/build-weather-wasm.ps1` (`npm run build:weather-wasm`) compiling:
     - `public/wasm/windsim_weather_st.{mjs,wasm}` (`-DWINDSIM_SINGLE_THREAD -sALLOW_MEMORY_GROWTH=1 -sINITIAL_MEMORY=67108864 -sMAXIMUM_MEMORY=536870912`)
     - `public/wasm/windsim_weather_mt.{mjs,wasm}` (`-pthread -sALLOW_MEMORY_GROWTH=0 -sINITIAL_MEMORY=268435456 -sPTHREAD_POOL_SIZE=3 -sPTHREAD_POOL_SIZE_STRICT=0`)
  3. Add `src/weather/wasmWeather.ts` (`WasmWeatherRuntime`, `WasmWeatherEngine`) with non-shared JS upload scratch buffers, and add `GlobeRenderer.bindWasm()` + selective `uploadWasmFrame(includeUpperAir)` in `src/weather/globeRenderer.ts`.
  4. Wire backend selector (`GPU (WGSL)` · `WASM (C++ Highway)` · `CPU Ref`, auto-selecting `WASM` if WebGPU compute is unavailable) and 3-way parity check into `weatherHud.ts` / `weatherMain.ts`.
  5. Add `tests/wasmWeather.test.ts` (ST + 4T MT Vitest parity & conservation suite) and `bench/profileWeatherWasm.ts` (`npm run bench:weather-wasm`).
- **Exit Criteria:** All Vitest suites pass (including new `wasmWeather.test.ts`); `npm run build` passes with 0 errors; live `http://localhost:5173/weather.html` runs smoothly in `WASM 4T` mode across `C48`, `C64`, and `C96` with 0 console/WebGPU/WASM errors and tight 3-way `CPU · WASM · GPU` parity.

### Phase 4 — Server-Side Realms Runtime, Serialization & Sailboat Coupling
**Goal:** Expose the native C++ Highway weather engine for authoritative multi-Realm multiplayer servers with fog-of-war stencils, hibernation, and direct sailboat physics coupling.
- **Tasks:**
  1. Implement `native/weather/nwp_io.{hpp,cpp}`:
     - Lossless `float32` versioned binary checkpoint serializer/deserializer (with magic header, schema version, `PlanetParams`, `simTimeSec`, `stepCount`, `prevPsTimeSec`, `state0`, `surf0`, `hMix`, `prevPs`, checksum).
     - `extractLocalStencil(lat, lon, halfWidth)` producing `144–400 B` fog-of-war patches.
     - `exportOwnerGlobalSlab()` producing planar byte-split + spatial-delta `16 B/cell` buffers for Brotli compression (`~150 KB` @ `C64`).
  2. Implement `native/weather/weather_feed.{hpp,cpp}` (`sampleAt(lat, lon)` with exact cross-face `C^0` bilinear interpolation + deterministic subgrid squall gusts + extensible sea-state hook) and link it directly with `native/solvers/` (authoritative sailboat physics + LOD-0/1/2 NPC fleets).
  3. Build `native/bindings/node_weather_addon.cpp` (Node N-API addon) and/or a unified C++ `windsim_server` executable supporting multi-Realm shared-scratch scheduling and `< 300 ms` hibernate/wake.
  4. Benchmark multi-Realm throughput (`10–50` concurrent `C64` Realms on a single Linux 4–8 vCPU server) and 15-day custom-world spin-up latency.
- **Exit Criteria:** Verified bit-exact checkpoint round-trip (`resume == continuous` within `0.0` float error); `< 1 µs` local stencil extraction; verified Realm hibernation/wake `< 300 ms`; measured multi-Realm vCPU density matching Section 2.3 targets.

### Phase 5 — Consolidation & Optional WebGL2 / Wave-Fetch Extensions
**Goal:** Streamline long-term maintenance and prepare for full sailing-world integration.
- Retain `NwpGpuSolver` in `weather.html` as an optional desktop "Ultra Fast-Forward" accelerator (or retire if 4T WASM proves fast enough for all interactive use cases) while keeping C++ Highway as the single authoritative engine for servers and non-WebGPU clients.
- Extend `nwp_physics` + `nwp_io` with a lightweight prognostic 2D wind-sea/swell wave field (`Hs, Tp, dirX, dirY`, adding only `+4–6 B/cell`) so local weather stencils drive both wind *and* physically fetch-integrated ocean swell in the sailboat simulation.

---

## 5. Hard-Won Engineering Invariants & Pitfalls (Do Not Re-Discover!)

Every invariant below combines proven lessons from [WEATHER_NWP.md](./WEATHER_NWP.md) and [NATIVE_PHYSICS_PLAN.md](./NATIVE_PHYSICS_PLAN.md); violating any one causes silent numerical drift, crashes, or build failures:

1. **Exact Simmons–Burridge `alpha` Lower Bound & `ln(pMid)` Identity:**
   - Clamp `alpha` strictly to `[1e-4f, 0.99f]` (never `0.05f`—surface level `k=11` has $\alpha_{11} \approx 0.0178$).
   - Compute `lnP = log(pBot) - alpha` and `pMid = pBot * exp(-alpha)` consistently so $\ln(p_{\text{bot}}/p_{\text{mid}}) \equiv \alpha$ algebraically; never break isothermal reference cancellation ($T_{\text{ref}} = 288\text{ K}$) over 3,500 m mountains (`< 0.01 kt` lake-at-rest).
2. **`<= 1–2 ULP` SIMD Transcendentals in Hydrostatic & Saturation Kernels:**
   - Always use Google Highway's `hwy/contrib/math/math-inl.h` (`hn::Log`, `hn::Exp`, `hn::Log2`, `hn::Exp2`)—**never** low-precision 10–12 bit bit-hack `fast_log`/`fast_exp` approximations in `computeHydrostatic` or `computeGradients`, as `1e-4` log errors create fake 20+ knot mountain winds via `g*z_s + R_d*T_ref*ln(ps/P_REF)` cancellation!
3. **Float32-Unbiased Incremental SSP-RK3 Combination:**
   - In C++ `float32`, **always** use `u0 + w * (uEul - u0)` (`w = 0.25f` for stage 1, `w = 2.0f / 3.0f` for stage 2)—**never** `(1.0f - w) * u0 + w * uEul`! (Note that `nwpCpu.ts` got away with `(1/3)*u0 + (2/3)*uEul` only because JS scalars are `float64`; in `float32`, `f32(1/3) + f32(2/3) = 1.0000000298` injects `+2e-3` systematic mass gain over 65 days!)
4. **Sign-Safe Venkatakrishnan Limiter & Branchless SIMD Masking:**
   - Always compute $a = \max(0, \pm \Delta_{\max/\min}) \ge 0$ and $b = |\Delta_f| > 0$ before `(a² + 2ab + ε²)/(a² + 2b² + ab + ε²)`, guarding `|dFace| <= 1e-12f → 1.0f` via `hn::IfThenElse` (never divide inside an unguarded branch where NaN/Inf can propagate across lanes).
5. **Exact Edge Anti-Symmetry Across the Interior/Perimeter Split:**
   - When optimizing interior cells `(i ∈ [1..N-2], j ∈ [1..N-2])` with unit-stride `c±1, c±N` loads, verify that every edge's normal flux `fluxM = dpFace * un * edgeLen` is bit-for-bit anti-symmetric between cell `c` and neighbor `nb` (including across the 12 cube edges where an interior cell's neighbor is a perimeter cell!). Validate via `< 1e-6` global dry-mass conservation in unit tests.
6. **Terrain-Referenced $\theta'$ Hyperdiffusion & Biharmonic Stability Limit:**
   - Always diffuse $\theta' = \theta - T_{\text{ref}} / \text{exner}$ (never raw $\theta$) and cap $\nu_4 \le 0.18 \Delta x_{\min}^4 / (64 \Delta t)$.
7. **Column Physics Structural Invariants:**
   - Preserve exact fractional dry-to-moist LCL lifting (`liftParcelStep`), `LEVEL_SHALLOW_TOP` (`k=8`) trade-inversion cap with moisture-gated cloud-top entrainment (`rhTop > 0.78 && rhAbv < 0.72`), free-tropospheric `k = lnbEnt..10` deep convective heating (exporting excess `k=11` moisture without heating `k=11`), Charnock ocean roughness (`2.4e-6 * v²`, cap `0.0016 m`), WISHE marine $C_k/C_D \in [1.12, 1.34]$, storm mixed-layer deepening (`hBase → 42 m`, `8h/36h` inertia), and land thermal roughness $z_{0h} = 0.1 z_{0m}$.
8. **Zero Arch-Specific Intrinsics, Highway Toggle Guard & 16-Float Padding:**
   - Never `#include <immintrin.h>`, `<arm_neon.h>`, or `<wasm_simd128.h>` in `native/weather/`.
   - Any header included inside `foreach_target.h` (including `simd_math.hpp` and `hwy/contrib/math/math-inl.h`) must follow Highway's toggle guard (`HWY_TARGET_TOGGLE`). Pad all horizontal SoA level planes to multiples of 16 floats (`S = (numCells + 15) & ~15`), and pass `/DHWY_BROKEN_TARGETS=0` on MSVC 2022 for AVX-512 support.
9. **Fixed `256 MB` MT WASM Memory, Futex-Free Threading & Non-Shared GPU Upload Scratch:**
   - Keep `windsim_weather_mt.wasm` on fixed `256 MB` `SharedArrayBuffer` (`-sALLOW_MEMORY_GROWTH=0 -sINITIAL_MEMORY=268435456`) so `C96 × 12` fits cleanly without memory growth overhead.
   - Reuse `ParallelRuntime` (`native/core/thread_pool.hpp`) so the browser main thread never invokes `Atomics.wait`.
   - Always copy `SharedArrayBuffer`-backed WASM views (`surf0`, `diag2d`, `state0`) into non-shared JS `Float32Array`s before `device.queue.writeBuffer()`.
10. **Lossless `float32` Restart Checkpoints & Server-Single-Source-of-Truth Discipline:**
    - Never resume the 12-level NWP solver from quantized `int16` 2D slabs—always checkpoint/resume from lossless `float32` 3D state (`8.4 MB` gzip @ `C64`).
    - Because AVX2 (8-wide), AVX-512 (16-wide), NEON (4-wide), and WASM SIMD128 (4-wide) differ in FMA contraction and reduction order, never run un-reconciled client-side lockstep weather in multiplayer; the server is always the single authoritative weather producer.

---

## 6. Quick-Start & Planned Build / Verification Commands

```powershell
# Verified commands (all 12 Vitest suites / 64 tests passing):
npm test                   # 64/64 Vitest tests (includes 8 JS NWP + 5 WASM ST/4T & WSCK/WSOS cross-codec tests)
npm run build              # Strict tsc --noEmit + Vite multi-page build (0 errors)
npm run bench:weather-cpu  # Phase 0: Per-kernel JS CPU baseline (C48: 503 ms, C64: 844 ms)
npm run build:weather-wasm # Phase 3: Build ST (232 KB) & 4T MT (267 KB, 256 MB SAB) WASM SIMD128 into public/wasm/
npm run bench:weather-wasm # Phase 3: Benchmark 1T & 4T WASM SIMD128 (4T Node C48: 19.0 ms / 7900x RT, C64: 32.2 ms / 3421x RT, C96: 75.7 ms / 991x RT; browser C64: 29.9 ms / 3675x RT)

# Native multi-target HWY_DYNAMIC_DISPATCH build & verification (Windows MSVC + Ninja, AVX2):
cmd /c 'call "C:\Program Files\Microsoft Visual Studio\2022\Community\VC\Auxiliary\Build\vcvars64.bat" >nul && cmake -S native -B native/build/cmake_msvc -G Ninja -DCMAKE_BUILD_TYPE=Release && cmake --build native/build/cmake_msvc'
native\build\cmake_msvc\bench_nwp_hwy.exe           # Phases 1–2 parity + 1T/8T native AVX2 bench (8T C48: 8.8 ms / 17010x RT, C64: 13.8 ms / 7957x RT, C96: 30.8 ms / 2435x RT)
native\build\cmake_msvc\bench_nwp_hwy.exe --climate30 # 30-day C64x12 climate (23,550 st in 378.8s = 6843x RT, T2m=15.63C, drift=1.02e-5, 0 NaNs)
native\build\cmake_msvc\bench_realms_server.exe     # Phase 4 Realms server (0.0 bit-exact ckpt in 43 ms, 0.58 us stencils, ~312 concurrent 24x-RT C64 Realms on 8T)
```
