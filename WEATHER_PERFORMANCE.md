# WindSim Global NWP Weather Simulation — Performance & Architecture Benchmarks

This document is the empirical performance reference for WindSim's 12-level Global Numerical Weather Prediction (NWP) engine across all five execution backends:

1. **WebGPU Compute (`WGSL`)** — Default client-side backend for interactive desktop simulation in [weather.html](./weather.html).
2. **Native C++17 + Google Highway (`AVX2` / `AVX-512` / `NEON` + OpenMP)** — Authoritative server-side engine for multiplayer "Realm" hosting ([native/weather/](./native/weather/)).
3. **WebAssembly SIMD128 Multi-Threaded (`WASM 4T` Pthreads, 256 MB SAB)** — High-performance universal browser fallback for non-WebGPU clients or GPU-free benchmarking.
4. **WebAssembly SIMD128 Single-Threaded (`WASM 1T`)** — Automatic fallback when `SharedArrayBuffer` (`crossOriginIsolated`) is unavailable.
5. **TypeScript CPU Reference (`nwpCpu.ts`, `float64`)** — Archival numerical reference for unit tests and live 3-way `CPU · WASM · GPU` parity verification.

> **Companion Docs:**
> - **[WEATHER_SERVER.md](./WEATHER_SERVER.md)** — Authoritative Native C++ server (`windsim_weather_server`), lossless `.wsck` checkpointing, live browser Server Monitor/Control panel, and Linux Docker / GCP deployment guide.
> - **[WEATHER_NWP.md](./WEATHER_NWP.md)** — Numerical methods, 12-level hybrid $\sigma$–$p$ primitive equations, column physics, and WebGPU buffer architecture.
> - **[NATIVE_WEATHER_PLAN.md](./NATIVE_WEATHER_PLAN.md)** — C++17 + Google Highway implementation plan, Level-Major SoA layout, and Phase 4 Realms I/O & `WeatherFeed` specification.

---

## 1. Executive Summary & Deployment Policy

| Deployment Context | Canonical Backend | Why This Backend Wins Here |
| :--- | :--- | :--- |
| **Client-Side Interactive Explorer (`weather.html`)** | **WebGPU (`WGSL`)** *(default)* | At `C64 × 12` (`294,912` 3D cells), WebGPU on a desktop RTX 3080 achieves **`1.66 ms/step`** (`~66,300× RT`, `1.3 s/sim-day`) — **`18×` faster than optimized WASM 4T** and **`8.3×` faster than 8-core Native AVX2** — with zero-copy rendering into `GlobeRenderer` (`0.26 ms/frame`). |
| **Client-Side Non-WebGPU Fallback** | **WASM SIMD128 `4T`** *(auto-fallback `1T`)* | After Dekker spin-before-sleep + row-fused barrier optimization, browser `WASM 4T` reaches **`29.9 ms/step`** at `C64` (`3,675× RT`, `23.5 s/sim-day`, **`28×` faster than JS**) with `0` GPU compute dispatches and `< 0.7 ms` 2D display upload. |
| **Multiplayer Authoritative "Realm" Servers** | **Native C++17 + Highway (`AVX2` / `AVX-512` + OpenMP)** | Eliminates ~\$300–500/mo cloud GPUs, Spot preemptions, and driver ops. At persistent-world game speeds (`1×–24× RT`), an 8-core CPU host runs **`C64 × 12` at `7,957× RT`** (`13.8 ms/step`) — supporting **`~312` concurrent `24×-RT` Realms** at **`11.59 MB` RAM/Realm**, `43 ms` bit-exact hibernate+wake, and `0.58 µs` fog-of-war local weather stencils. |

---

## 2. Reference Hardware & Workload Definition

All benchmarks in this document were measured on the same local workstation:

- **CPU:** AMD Ryzen 7 7800X3D (8 physical cores / 16 logical threads, **96 MB L3 3D V-Cache**, AVX2 & AVX-512 capable; MSVC `HWY_DYNAMIC_DISPATCH` compiles to `HWY_AVX2` 256-bit; Linux Clang/GCC production builds automatically emit `HWY_AVX3_ZEN4` 512-bit via Highway's `foreach_target.h`).
- **GPU:** NVIDIA GeForce RTX 3080 (Ampere, GDDR6X) running Chromium WebGPU with hardware `timestamp-query` enabled.
- **Runtime:** Windows 11, MSVC 2022 (`/O2`) + Ninja, Emscripten (`-O3 -msimd128 [-pthread]`), Node.js V8, and Chromium WebGPU.
- **Workload:** Full 12-level moist Hydrostatic Primitive Equations (`3×` SSP-RK3 dynamics stages + `1×` terrain-referenced $\nabla^4$ biharmonic hyperdiffusion + amortized `1/3×` full moist column physics: 2-stream water-vapor/cloud radiation, Charnock/WISHE implicit tridiagonal PBL, exact-LCL entraining-plume deep & shallow convection, slab ocean/land bucket, ocean heat diffusion) on the default 95%-ocean procedural planet (`seed = 1337`):
  - **`C48 × 12`:** `13,824` columns (`165,888` 3D cells), $\Delta x \approx 190\text{ km}$, $\Delta t = 150\text{ s}$ (`576` steps/day).
  - **`C64 × 12` *(default)*:** `24,576` columns (`294,912` 3D cells), $\Delta x \approx 144\text{ km}$, $\Delta t = 110\text{ s}$ (`785.5` steps/day).
  - **`C96 × 12`:** `55,296` columns (`663,552` 3D cells), $\Delta x \approx 96\text{ km}$, $\Delta t = 75\text{ s}$ (`1,152` steps/day).

---

## 3. Complete 5-Backend Performance Ladder (`C48` / `C64` / `C96`)

### 3.1 `C64 × 12` (Default Gameplay Resolution — `24,576` Columns, `Δt = 110 s`)

| Backend | Wall Time / Step | Throughput | Real-Time Speedup | Wall Time / Sim Day | Speedup vs. JS | Ratio vs. RTX 3080 |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **GPU (`WGSL`, RTX 3080, batch)** | **`1.66 ms`** *(1.21 ms GPU)* | **`603 st/s`** *(567 live)* | **`~66,300× RT`** | **`1.30 s`** | **`508×`** | `1.0×` |
| **Native C++ Highway `AVX2` (`8T` OpenMP)** | **`13.82 ms`** | `72.4 st/s` | **`7,957× RT`** | **`10.9 s`** | **`61.0×`** | `8.3×` |
| **WASM SIMD128 `4T` (Browser, optimized)** | **`29.94 ms`** | `33.4 st/s` | **`3,675× RT`** | **`23.5 s`** | **`28.2×`** | `18.0×` |
| **WASM SIMD128 `4T` (Node V8, optimized)** | `32.20 ms` | `31.1 st/s` | `3,421× RT` | `25.3 s` | `26.2×` | `19.4×` |
| *WASM SIMD128 `4T` (Browser, pre-opt)* | *`55.03 ms`* | *`18.2 st/s`* | *`1,999× RT`* | *`43.2 s`* | *`15.3×`* | *`33.2×`* |
| **Native C++ Highway `AVX2` (`1T`)** | **`61.14 ms`** | `16.4 st/s` | **`1,799× RT`** | **`48.0 s`** | **`13.8×`** | `36.8×` |
| **WASM SIMD128 `1T` (Node V8)** | `114.3 ms` | `8.7 st/s` | `963× RT` | `89.8 s` | `7.4×` | `68.9×` |
| **JS/TS CPU Reference (`nwpCpu.ts`, `1T`)** | `843.7 ms` | `1.2 st/s` | `130× RT` | `11.0 min` | `1.0×` | `508×` |

### 3.2 `C48 × 12` (Fast Preview — `13,824` Columns, `Δt = 150 s`)

| Backend | Wall Time / Step | Throughput | Real-Time Speedup | Wall Time / Sim Day | Speedup vs. JS | Ratio vs. RTX 3080 |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **GPU (`WGSL`, RTX 3080, batch)** | **`1.04 ms`** *(0.64 ms GPU)* | **`964 st/s`** *(821 live)* | **`~144,600× RT`** | **`0.60 s`** | **`484×`** | `1.0×` |
| **Native C++ Highway `AVX2` (`8T` OpenMP)** | **`8.82 ms`** | `113.4 st/s` | **`17,010× RT`** | **`5.08 s`** | **`57.0×`** | `8.5×` |
| **WASM SIMD128 `4T` (Browser, optimized)** | **`18.14 ms`** | `55.1 st/s` | **`8,269× RT`** | **`10.5 s`** | **`27.7×`** | `17.4×` |
| **WASM SIMD128 `4T` (Node V8, optimized)** | `19.00 ms` | `52.6 st/s` | `7,900× RT` | `10.9 s` | `26.5×` | `18.3×` |
| *WASM SIMD128 `4T` (Browser, pre-opt)* | *`32.99 ms`* | *`30.3 st/s`* | *`4,547× RT`* | *`19.0 s`* | *`15.2×`* | *`31.7×`* |
| **Native C++ Highway `AVX2` (`1T`)** | **`36.14 ms`** | `27.7 st/s` | **`4,150× RT`** | **`20.8 s`** | **`13.9×`** | `34.8×` |
| **WASM SIMD128 `1T` (Node V8)** | `66.0 ms` | `15.2 st/s` | `2,273× RT` | `38.0 s` | `7.6×` | `63.5×` |
| **JS/TS CPU Reference (`nwpCpu.ts`, `1T`)** | `503.0 ms` | `2.0 st/s` | `298× RT` | `4.83 min` | `1.0×` | `484×` |

### 3.3 `C96 × 12` (High-Resolution Mesoscale — `55,296` Columns, `Δt = 75 s`)

| Backend | Wall Time / Step | Throughput | Real-Time Speedup | Wall Time / Sim Day | Speedup vs. JS | Ratio vs. RTX 3080 |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **GPU (`WGSL`, RTX 3080, batch)** | **`4.14 ms`** *(2.52 ms GPU)* | **`242 st/s`** | **`~18,100× RT`** | **`4.77 s`** | **`497×`** | `1.0×` |
| **Native C++ Highway `AVX2` (`8T` OpenMP)** | **`30.80 ms`** | `32.5 st/s` | **`2,435× RT`** | **`35.5 s`** | **`66.9×`** | `7.4×` |
| **WASM SIMD128 `4T` (Browser, optimized)** | **`69.24 ms`** | `14.4 st/s` | **`1,083× RT`** | **`79.8 s`** | **`29.7×`** | `16.7×` |
| **WASM SIMD128 `4T` (Node V8, optimized)** | `75.70 ms` | `13.2 st/s` | `991× RT` | `87.2 s` | `27.2×` | `18.3×` |
| *WASM SIMD128 `4T` (Browser, pre-opt)* | *`125.20 ms`* | *`8.0 st/s`* | *`599× RT`* | *`144.2 s`* | *`16.5×`* | *`30.2×`* |
| **Native C++ Highway `AVX2` (`1T`)** | **`145.30 ms`** | `6.9 st/s` | **`516× RT`** | **`167.4 s`** | **`14.2×`** | `35.1×` |
| **WASM SIMD128 `1T` (Node V8)** | `264.8 ms` | `3.8 st/s` | `283× RT` | `5.08 min` | `7.8×` | `64.0×` |
| **JS/TS CPU Reference (`nwpCpu.ts`, `1T`)** | `2,059.6 ms` | `0.49 st/s` | `36.4× RT` | `39.5 min` | `1.0×` | `497×` |

---

## 4. Per-Kernel Breakdown: GPU (`WGSL`) vs. Native `AVX2` vs. JS CPU

Comparing kernel time shares at **`C64 × 12`** exposes how differently the same equations behave on a bandwidth-rich GPU versus a cache-sensitive CPU:

| Stage *(amortized per full step @ `C64 × 12`)* | GPU `WGSL` (`timestamp-query`) | Native `AVX2 1T` | Native `AVX2 8T` | JS CPU (`nwpCpu.ts`) |
| :--- | :---: | :---: | :---: | :---: |
| **`computeHydrostatic` (3× RK3)** | `0.24 ms` (20%) | `1.98 ms` (3.2%) | `0.39 ms` (2.8%) | `77.9 ms` (8.4%) |
| **`computeGradients` (3× RK3)** | `0.31 ms` (26%) | `20.12 ms` (32.9%) | `4.72 ms` (34.2%) | `448.2 ms` (48.6%) |
| **`computeFluxHoriz` + `Vert/Stage` (3× RK3)** | `0.40 ms` (33%) | `30.98 ms` *(27.34 H + 3.64 V)* (50.7%) | `7.07 ms` *(6.23 H + 0.84 V)* (51.2%) | `259.3 ms` (28.1%) |
| **`applyHyperdiffusion` ($\nabla^4$, 1×)** | `0.15 ms` (12%) | `3.01 ms` (4.9%) | `0.79 ms` (5.7%) | `45.3 ms` (4.9%) |
| **`stepColumnPhysics` (1/3× amortized)** | `0.11 ms` (9%) | `5.06 ms` (8.3%) | `0.86 ms` (6.2%) | `92.2 ms` (10.0%) |
| **Compute Kernel Sum** | **`1.21 ms`** | **`61.14 ms`** | **`13.82 ms`** | **`922.8 ms`** *(initial profile)* |
| **Host/Driver Batch Overhead (`C64`)** | `+0.45 ms` (`1.66 ms` batch) | `~0 ms` | included | `~0 ms` |
| **Globe Render / WASM Upload Overhead** | `0.26 ms/fr` *(zero-copy)* | N/A (headless server) | N/A (headless server) | — |

**Selective GPU Upload in WASM Mode (`weather.html`):** When running `WASM 4T` in the browser, `GlobeRenderer.uploadWasmFrame()` only uploads the compact 2D display buffers (`surf0` + `diag2d` = `1.57 MB` at `C64` → **`0.44–0.70 ms`**) on normal frames, and skips the `9.44 MB` 3D `state0` buffer (`+1.6–2.8 ms`) unless the user actively drags the upper-air wind altitude slider off `10 m`.

---

## 5. Deep Dive: Hardware, ISA & Threading Analysis

### 5.1 Why WebGPU (`WGSL`) Is `17–18×` Faster Than Optimized `WASM 4T` (and `8×` Faster Than `8T` Native `AVX2`)

A 12-level Global NWP step is a textbook **massively data-parallel 3D stencil**: every column (`24,576` at `C64`) and horizontal level plane (`294,912` cells) updates independently within each sub-pass with ~380–420 MB of working memory traffic per step:

- **Execution Width:** An NVIDIA RTX 3080 exposes **8,704 FP32 CUDA cores** across 68 SMs (`~30 TFLOP/s`) backed by **760 GB/s GDDR6X VRAM** and zero-copy rendering directly out of the compute `storage` buffers.
- **CPU / WASM Bounds:** `WASM 4T` uses 4 CPU threads × 4-wide `f32x4` SIMD128 = **16 FP32 lanes** (without hardware FMA) competing on desktop DDR5 (`~60 GB/s` aggregate). Even 8-core `AVX2` (64 FP32 lanes with FMA, L3-resident in the 7800X3D's 96 MB 3D V-Cache) still sits `7.4–8.5×` behind the RTX 3080.
- **Implication:** For interactive single-player climate time-lapsing (fast-forwarding months in seconds), **WebGPU (`WGSL`) stays the undisputed default** in `weather.html`.

### 5.2 Why Single-Threaded Native `AVX2` Beats `WASM 1T` by `1.85×` (`61.1 ms` vs. `114.3 ms` @ `C64`)

Both binaries compile from the **exact same C++17 + Google Highway source code**, yet `Native AVX2 1T` runs **`1.82–1.87×` faster** per core than `WASM SIMD128 1T`:

| Architectural Factor | Native C++ Highway (`HWY_AVX2`) | Emscripten `WASM SIMD128` (`HWY_WASM`) |
| :--- | :--- | :--- |
| **Vector Width** | **256-bit (`8 × f32`)** — half the loop iterations | **128-bit (`4 × f32`)** — 2× loop iterations |
| **Fused Multiply-Add (`hn::MulAdd`)** | Single-cycle hardware `vfmadd231ps` (**16 FLOPs/cycle/core**) | No FMA in baseline WASM SIMD128; lowers to `f32x4.mul` + `f32x4.add` (**4 FLOPs/cycle/core**, 2× rounding) |
| **Memory Addressing & Bounds** | Direct RIP/base-relative 64-bit loads (`vmovups`) | 32-bit linear-memory offset + sandboxed base register |
| **Codegen & Register Pressure** | Native MSVC/LLVM backend with 16 `ymm` regs & full instruction scheduling | Emscripten → V8 Liftoff/TurboFan JIT over 128-bit registers (`FluxH` has heavy live state per face) |
| **Future Server Headroom (Linux)** | Clang/GCC `HWY_DYNAMIC_DISPATCH` unlocks **`HWY_AVX3_ZEN4` (512-bit, `16 × f32`, 32 `zmm` regs)** automatically on Zen 4 / Sapphire Rapids servers! | Capped at 128-bit until Relaxed SIMD FMA (`f32x4.relaxed_madd`) is universally enabled |

### 5.3 Optimization Case Study: Eliminating WASM 4T Futex Barrier Starvation (`55.0 → 29.9 ms`)

Before optimization, `WASM 4T` (`55.0 ms` at `C64`) scaled only **`2.01×`** over `WASM 1T` (`112.0 ms`) — making 4 browser threads barely faster than 1 native `AVX2` thread (`65.6 ms`)! Profiling exposed two compounding culprits inside `ParallelRuntime` (`native/core/thread_pool.hpp`) and `nwp_dynamics.cpp`:

1. **Cold Futex Sleep on Every Micro-Barrier:** A single RK3 + $\nabla^4$ + Physics step dispatched **`211` `parallelForRange` barriers** (`~0.1–0.5 ms` of compute each). Workers immediately parked in `emscripten_futex_wait` (`Atomics.wait`) after every barrier, paying `~70–100 µs × 211 ≈ 15–21 ms/step` of Web Worker OS wakeup latency (whereas native MSVC OpenMP actively spins for ~200 µs at `< 1–2 µs/barrier`).
2. **96 Tiny Perimeter Barriers:** Each level of `ComputeGradients`, `ComputeFluxHoriz`, and `ApplyHyperdiffusion` ran a separate `parallelForRange` for the 6% perimeter cells (`1,512` cells at `C64` ≈ `0.02 ms` of work), doubling total barriers per step.

**Two Clean Fixes Implemented:**
1. **Dekker `seq_cst` Adaptive Spin-Before-Sleep (`native/core/thread_pool.hpp`):** Workers now spin briefly (`16,000` light atomic-pause iterations ≈ `150–250 µs`) polling `epoch_` before falling back to `emscripten_futex_wait`. An atomic `sleepingWorkers_` counter lets the main thread skip `emscripten_futex_wake` completely during hot simulation steps while keeping **0% idle CPU** between frames and **zero `Atomics.wait` on the browser main thread**.
2. **Row-Fused Interior SIMD + Perimeter Scalar Dispatch (`nwp_dynamics.cpp`, `nwp_physics.cpp`):** Merged the interior `c ± 1 / c ± N` SIMD path and perimeter `neighborIdx` scalar path into a single `parallelForRange(0, NUM_FACES * N, 8, ...)` over cubed-sphere rows — cutting total barriers per step nearly in half (**`211 → 115`**) and improving cache locality for both WASM and native OpenMP!

#### Measured Before vs. After Optimization

| Configuration | Before Opt (`211` cold barriers) | After Opt (`115` fused barriers + Dekker spin) | Speedup | 4T Scaling vs. `1T` |
| :--- | :---: | :---: | :---: | :---: |
| **Browser WASM `4T` — `C48 × 12`** | `32.99 ms/st` (`4,547× RT`) | **`18.14 ms/st` (`8,269× RT`)** | **`1.82×`** | `1.93×` → **`3.47×`** *(Node)* |
| **Browser WASM `4T` — `C64 × 12`** | `55.03 ms/st` (`1,999× RT`) | **`29.94 ms/st` (`3,675× RT`)** | **`1.84×`** | `2.01×` → **`3.55×`** *(Node)* |
| **Browser WASM `4T` — `C96 × 12`** | `125.20 ms/st` (`599× RT`) | **`69.24 ms/st` (`1,083× RT`)** | **`1.81×`** | `2.22×` → **`3.50×`** *(Node)* |
| **Native `AVX2 8T` — `C64 × 12`** | `15.52 ms/st` (`7,087× RT`) | **`13.82 ms/st` (`7,957× RT`)** | **`1.12×`** | `4.23×` → **`4.42×`** *(8T/1T)* |
| **Native `AVX2 8T` — `C96 × 12`** | `35.52 ms/st` (`2,112× RT`) | **`30.80 ms/st` (`2,435× RT`)** | **`1.15×`** | `4.46×` → **`4.72×`** *(8T/1T)* |

> **Shared Sailboat Engine Win:** Because `native/core/thread_pool.hpp` is shared with WindSim's 5-solver sailboat WASM engine (`public/wasm/windsim_physics_mt.wasm`), Dekker spin-before-sleep also lifted **Sailboat WASM `4T` BEM scaling to `3.55–3.65×`** across all 4 presets (`cutter` `4.44 ms` / `120 FPS`, `frigate` `7.27 ms` / `120 FPS`, `sloop` `8.47 ms` / `118 FPS`, `shipyard_catamaran` `11.30 ms` / `89 FPS`).

### 5.4 Cache & Numerical Architecture Wins That Made CPU Competitive

Three earlier architectural choices in `native/weather/` contributed the largest single-thread speedups over the naive JS solver:

1. **Level-Fused L3-Resident `grad1` Scratch (`2.6×` Faster `FluxH`):** Instead of allocating full 3D `K = 12` gradient arrays (`18 × 12 × cellStride` = `21.2 MB` at `C64`, `47.8 MB` at `C96`), `StepDynamicsStage` loops `k = 0..11`, computing gradients into a **single-level `grad1` slab** (`1.76 MB` at `C64`, `3.98 MB` at `C96`) and immediately consuming it in `ComputeFluxHorizLevel`. That keeps the hottest working set completely inside L2/L3 cache!
2. **Precomputed Geometry & Cached Hydrostatic `lnP/dp/Tv'/exner`:** Eliminated ~684 redundant `log`/`exp`/`pow` calls and ~72 `acos`/`sqrt` calls per column per step from `computeGradients` and `computeFluxHoriz`, reducing JS `nwpCpu.ts` → Native `AVX2 1T` by **`13.8–14.2×`**.
3. **Perturbation-Form SSP-RK3 + Sterbenz-Exact `dThRad`:** Computing all 5 advected fields in perturbation form (`u + dt * rhs`) and separating radiative heating `dThRad` in `nwp_physics.cpp` cut `float32` mountain lake-at-rest error **20×** (`0.0024 → 0.000124 kt` over a 3,500 m peak) and made `WASM 4T` parity against `float64` JS (`v = 2.37e-4%`) **`7×` tighter than GPU `WGSL`** (`v = 1.69e-3%`).

---

## 6. Authoritative Multi-Realm Server Sizing & Cloud Economics

Measured directly via `native/weather/bench_realms_server.cpp` (`bench_realms_server.exe`) and `bench_nwp_hwy.exe --climate30` on the 8-core Ryzen 7 7800X3D (`AVX2`):

| Server Metric (`C64 × 12` Default Planet) | Measured Result | Multiplayer Server Implication |
| :--- | :---: | :--- |
| **Single-Realm 8T Throughput** | `13.82 ms/step` (`7,957× RT`) | **15-day custom-world spin-up** (`11,782` steps) finishes in **`~2.7 min`** on 8 cores (no GPU!) |
| **30-Day Full Moist Climate Validation** (`--climate30`) | `23,550 steps` in `378.8 s` *(pre-fusion)*, `T2m = 15.63 °C`, mass drift `1.02e-5`, `0` NaNs | Long-horizon stability verified: trades `-3.6 m/s`, ITCZ `+7.6° N`, `tropMSLP = 996 hPa`, `hiMSLP = 969 hPa`, `CAPE = 7,137 J/kg` |
| **16 Concurrent Realms (Shared Grid + Shared Scratch, 8T)** | `14.71 ms/step` round-robin (`7,477× RT` aggregate) | **`~312` concurrent `24×-RT` `C64` Realms** on one 8-core host (or **~`150+` Realms** on a conservative `2×`-derated cloud VM!) |
| **Incremental Persistent RAM per Active Realm** | **`11.59 MB`** *(grid `10.3 MB` & scratch `34.7 MB` shared across all Realms!)* | **150 active `C64` Realms fit inside `< 1.8 GB` RAM** |
| **Lossless `float32` Checkpoint Hibernate + Wake** | `11.53 MB` raw (`~8.4 MB` gzip), `ser = 22.3 ms`, `wake = 20.8 ms`, `maxDiff = 0.0`, CRC32 reject verified | **Bit-exact suspend/resume in `43 ms`** — idle Realms cost near-zero RAM/CPU and wake instantly when a player joins |
| **Per-Player Fog-of-War Stencil Extraction** | **`3×3 = 144 B` in `0.58 µs`** (`5×5 = 400 B`) | `~2 B/s` per player over existing WebSocket; zero weather CDN egress; global atmosphere stays hidden from clients |
| **World Owner God-View Global Slab** | `384 KB` planar byte-split (`~150 KB` Brotli) in `2.40 ms` (`0.025 hPa` quant error) | Instant admin / World Owner global weather map without touching the `float32` simulation state |
| **In-Process Sailboat Coupling (`WeatherFeed`)** | `C^0` cube-edge seam `dWind = 0.0009 m/s`, `dMSLP = 0.0014 hPa` | Zero-IPC continuous wind, barometer, CAPE/squall, and JONSWAP wave-state feed into `native/solvers/` |

---

## 7. Numerical Parity & Stability Verification

All optimizations preserve strict cross-backend parity (`CPU float64` vs. `WASM 4T float32` vs. `GPU WGSL float32`), measured live in `weather.html` (`C16 × 12`, 6 full moist RK3 + $\nabla^4$ + Physics steps):

| Comparison | Surface Pressure `ps` Rel. Diff | Potential Temp `θ` Rel. Diff | Wind `v` Rel. Diff *(Max Abs)* | CAPE Max Abs Diff |
| :--- | :---: | :---: | :---: | :---: |
| **`WASM 4T` vs. `JS CPU` (`float64`)** | **`2.34e-5%`** | **`8.87e-5%`** | **`2.37e-4%`** (`9.12e-5 m/s`) | **`0.11 J/kg`** |
| **`GPU (WGSL)` vs. `JS CPU` (`float64`)** | **`3.12e-5%`** | **`5.06e-4%`** | **`1.69e-3%`** (`6.52e-4 m/s`) | **`0.27 J/kg`** |
| **Target Acceptance Bound** | `< 1.0e-3%` | `< 1.0e-2%` | `< 5.0e-3%` | `< 1.0 J/kg` |

Additional analytical & conservation checks (all passing in `bench_nwp_hwy.exe` and `npm test`):
- **Lake-at-Rest (3,500 m Gaussian mountain, 20 steps):** `maxWind = 0.000124 kt`, `massDrift = 1.27e-9`.
- **Williamson Test Case 2 (solid-body rotation, 1 day / 192 steps):** `eqU = 29.808 m/s`, `massDrift = 8.38e-9`.
- **Jablonowski–Williamson Baroclinic Wave (`C24`, 9 days):** `minMSLP = 968.6 hPa`, `maxW = 33.9 kt`, `massDrift = 1.30e-8`.
- **Unit Test Coverage:** **64 / 64 Vitest tests** across 12 suites (including 8 JS NWP + 5 WASM ST/4T weather parity, byte-exact TS↔C++ `"WSCK"`/`"WSOS"` cross-codec, stencil, and `WeatherFeed` tests).

---

## 8. Reproducing These Benchmarks (Windows PowerShell 5.1)

```powershell
# 1. Build WASM SIMD128 bundles (ST + 4T Pthreads, 256 MB SAB)
npm run build:weather-wasm

# 2. Benchmark JS CPU reference vs. WASM 1T / 4T (Node.js V8)
npm run bench:weather-cpu
npm run bench:weather-wasm

# 3. Build & benchmark Native C++17 + Google Highway AVX2 (MSVC + Ninja)
cmd /c 'call "C:\Program Files\Microsoft Visual Studio\2022\Community\VC\Auxiliary\Build\vcvars64.bat" >nul && cmake -S native -B native/build/cmake_msvc -G Ninja -DCMAKE_BUILD_TYPE=Release && cmake --build native/build/cmake_msvc'
native\build\cmake_msvc\bench_nwp_hwy.exe            # Analytical tests + 1T vs 8T C48/C64/C96
native\build\cmake_msvc\bench_nwp_hwy.exe --climate30 # 30-day C64x12 climate stability run
native\build\cmake_msvc\bench_realms_server.exe      # Phase 4 checkpoints, stencils & 16-Realm throughput

# 4. Live browser WebGPU (WGSL) vs. WASM 4T interactive profiling & 3-way parity
npm run dev
# Open http://localhost:5173/weather.html -> Launch Simulation -> Profile / 3-Way Parity
```
