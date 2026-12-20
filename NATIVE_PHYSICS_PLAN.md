# WindSim Native C++ / Portable SIMD (Google Highway) & WASM Physics Plan

> **Purpose of This Document**
> This is the persistent engineering plan and handoff reference for migrating WindSim's sailboat physics stack from parallel TypeScript CPU + WebGPU (`WGSL`) compute solvers to a **single, portable C++17 + Google Highway (`hwy`) physics core** that compiles to:
> 1. **Client-side WebAssembly (`WASM SIMD128` + multi-threaded Web Workers / `pthreads`)** for fast, cross-browser, GPU-independent sailing and Sea Trials.
> 2. **Server-side Native Binaries / Node.js Addons (`x86-64 AVX2 / AVX-512` and `ARM64 NEON`)** for cheat-proof, server-authoritative multiplayer simulation and sub-second Digital Towing-Tank blueprint certification.
>
> **Current Policy:** Keep the existing TypeScript CPU (`src/physics/*Cpu.ts`) and WebGPU compute (`src/physics/*Gpu.ts`, `*.wgsl`) solvers live and passing all tests until the C++ / WASM solver reaches full feature + numerical parity and is ready to replace them.

---

## 1. Strategic Goals & Motivation

### 1.1 Why Move Beyond Client-Only JavaScript & WebGPU Compute?
WindSim currently runs two full copies of its 5 coupled naval/aeroelastic solvers: a TypeScript CPU reference (`src/physics/*Cpu.ts`) and raw WebGPU compute shaders (`src/physics/*.wgsl` + `*Gpu.ts`). While WebGPU delivers ~53–60 FPS on desktop GPUs, that architecture hits four hard walls for a real multiplayer game:

1. **JavaScript CPU Performance Ceiling:** Even after porting exact, zero-error JS optimizations (`3.2×–3.6×` speedup in commit `e16aeec`), a full 5-solver tick in Node.js V8 still takes `40–148 ms` (`216 ms` BEM alone on a Shipyard Twin-Mast Catamaran)—far too slow for server-side execution or non-WebGPU clients.
2. **WebGPU Compute Portability & Server Limitations:**
   - **Client:** WebGPU compute is unavailable or unstable on many Safari/iOS, Firefox, Linux, and older laptop configurations.
   - **Server:** Running cloud GPUs (e.g. NVIDIA L4 at ~$530+/mo each) for server-side physics is operationally heavy and economically unviable for Minecraft-Realms-style hosting.
   - **Readback Overhead:** On desktop GPUs, `PanelHydroGPU` spends `6.2 ms` wall-clock on the Frigate (CPU panel prep + command submit + `mapAsync` readback), which **single-core native C++ AVX2/AVX-512 already beats (`3.6–4.1 ms` 1T, `0.8–1.0 ms` 4T–8T)** with zero GPU driver dependencies.
3. **Maintenance Burden of Duplicate Solvers:** Maintaining feature parity across TypeScript CPU + WGSL GPU + a separate native server solver means writing and debugging every physics change three times. A single C++ + Google Highway core collapses this into **one canonical physics implementation** shared by server and client.
4. **Zero-Cheat Server-Authoritative Multiplayer:**
   - In client-only WebGPU physics, players can tamper with client memory to sail faster than the wind, point impossibly high into the wind, ignore knockdowns/capsizing, or fake cargo weight.
   - Running the **authoritative physics on the server**—where clients send *only* control inputs (`rudderDeg`, `trimGroupAngles`, `reefNotches`, `fireCannon`) while the server owns vessel pose, velocity, flooding/damage, cargo mass, and cannonball trajectories—eliminates client-side physics cheating completely.

### 1.2 Target Execution Profiles (One Codebase, Two Deployment Targets)

```mermaid
flowchart TB
    CORE["Canonical C++17 Physics Core (native/)\nPortable SIMD via Google Highway (hwy)\nZero x86/ARM/WASM-specific intrinsics in kernels"]

    CORE -->|"clang++ / cl.exe / GCC\nHWY_AVX2 (8x f32) · HWY_AVX3 (16x f32) · HWY_NEON (4x f32)\n+ OpenMP / Thread Pool"| SERVER["Authoritative Server Binary / Node N-API Addon"]
    CORE -->|"Emscripten (em++)\n-O3 -msimd128 [-pthread]\nHWY_WASM (4x f32) + SharedArrayBuffer Workers"| CLIENT["Browser Client WASM Module"]

    SERVER --> S_SMALL["Small Co-Op Realms (4-12 ships)\nLive 10 Hz exact BEM + UVLM + 20 Hz Hydro\n(~4-10 ships / cloud vCPU)"]
    SERVER --> S_LARGE["Large Realms (20 players + 300 NPCs)\n< 0.3 s Digital Towing-Tank Certifier\n+ Tier S3 6-DOF Surrogate (140-1,000+ ships / vCPU)"]

    CLIENT --> C_SIM["Client-Side Prediction & Local Sea Trials\n4-Worker WASM SIMD128 -> ~60 FPS CPU-only\n(Auto-fallback to 1T WASM SIMD128 if not cross-origin isolated)"]
    CLIENT --> C_REN["Thin Buffer Upload (< 0.1 ms/frame)\ntriCp, panelCp, cloth verts, wake eta -> WebGPU / WebGL2 Renderer"]
```

---

## 2. Empirical Performance Baseline & Verified Checkpoints

All measurements below were run on the same **AMD Ryzen 7 7800X3D** (Zen 4, 8C/16T, 4.2–5.05 GHz, 96 MB L3) against WindSim's exact vessel presets and Shipyard templates (`Fr = 0.25`, `12°` heel, `8°` rudder, `5°` leeway, warm-started BiCGSTAB at `relTol = 1e-5`).

### 2.1 Completed Git Checkpoints on `main`
1. **`e16aeec` — Exact JS/TS CPU Optimizations & Benchmark Harnesses:**
   - Replaced `Math.hypot` with `Math.sqrt`, flattened `PanelHydroCPU` & `AeroVlmCPU` to persistent SoA TypedArrays, shared body/mirror XY dot/cross terms, 4× unrolled BiCGSTAB `matvec`, precomputed FFT bit-reversal/twiddle & spectral dispersion tables in `fft2d.ts`/`kelvinWakeCpu.ts`, and added `npm run bench:cpu` ([bench/profileSailboatCpu.ts](./bench/profileSailboatCpu.ts)) and `npm run bench:export-bem` ([bench/exportBemCases.ts](./bench/exportBemCases.ts)).
   - Result: **3.2×–3.6× exact full-tick speedup**, 0 errors on `npm run build`, **52/52 Vitest tests passing**.
2. **`4807f71` — Hardcoded x86 AVX2 / AVX-512 C++ 3D Hull BEM Baseline:**
   - Checked in [native/bem/bem_case.hpp](./native/bem/bem_case.hpp), [native/bem/bench_bem_avx.cpp](./native/bem/bench_bem_avx.cpp), and [native/bem/README.md](./native/bem/README.md).
   - Proved **65×–94× single-core exact speedup** over unmodified JS (no far-field dipole approximation needed!).
3. **`2b8bc55` — Portable Google Highway (`hwy`) SIMD 3D Hull BEM Verification:**
   - Checked in [native/bem/bench_bem_hwy.cpp](./native/bem/bench_bem_hwy.cpp) with **zero x86 intrinsics** (`<immintrin.h>` removed).
   - Verified near-zero abstraction overhead vs. raw intrinsics (**2%–10%** on 1T AVX2, **6%–15%** on 1T AVX-512, and **faster** than raw intrinsics on 8T OpenMP), plus verified 4-wide 128-bit lane safety (`CappedTag<float, 4>`).

### 2.2 Measured 3D Hull BEM (`O(N²)`) Performance Ladder

| Vessel (`N` active submerged BEM panels) | Unmod. JS `PanelHydroCPU` | Opt. Exact JS (`e16aeec`) | Raw C++ AVX2 (1T) | **Hwy AVX2 (1T)** | **Hwy AVX3 / AVX-512 (1T)** | **Hwy 4-Wide 128-bit Sim (1T)** | **Hwy AVX3 (8T)** | Est. WASM SIMD128 (1T / 4W) |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Full-Keel Cutter** (`N = 608`) | `92.0 ms` | `27.2 ms` | `1.36 ms` | **`1.39 ms`** | **`1.14 ms`** | `2.37 ms` | **`0.20 ms`** | `~3.5–5 ms` / `~1.5 ms` |
| **Age-of-Sail Frigate** (`N = 1,066`) | `280.0 ms` | `76.3 ms` | `3.75 ms` | **`4.12 ms`** | **`3.63 ms`** | `6.85 ms` | **`0.83 ms`** | `~10–13 ms` / `~3–4 ms` |
| **Fin-Keel Sloop** (`N = 1,299`) | `425.7 ms` | `130.8 ms` | `6.49 ms` | **`6.75 ms`** | **`5.61 ms`** | `11.36 ms` | **`1.19 ms`** | `~17–22 ms` / `~5–6 ms` |
| **Shipyard Ocean Catamaran** (`N = 1,690`) | `756.0 ms` | `215.8 ms` | `11.19 ms` | **`11.56 ms`** | **`10.04 ms`** | `19.62 ms` | **`2.25 ms`** | `~32–40 ms` / `~10–12 ms` |

*(For reference: desktop WebGPU `PanelHydroGPU` takes `6.2 ms` wall-clock on Frigate including host prep and `mapAsync` readback. Notice also that `N` is the submerged hull+appendage triangle count—not physical boat length—and Shipyard's Ocean Catamaran reaches `N = 1,703–1,711`, which exceeds `PanelHydroGPU`'s `MAX_PANELS = 1600` cap; the C++ solver allocates dynamically with no fixed 1,600-panel truncation.)*

### 2.3 Full 5-Solver Server Capacity Reality Check (`20 Hz` Authoritative Tick, `2.0×` Cloud vCPU Derating)
Because multi-threading lowers single-boat *latency* without reducing total *core-seconds*, server fleet capacity depends on single-core throughput:

| Server Physics Mode | Frigate (1 core desktop) | Sloop (1 core desktop) | Catamaran (1 core desktop) | Ships / 1 Cloud vCPU *(2× derate)* | Cloud vCPUs for 40 Active Ships |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **Unmodified JS (Full 5-Solver, `20 Hz`)** | `343 ms/tick` | `475 ms/tick` | `~810 ms/tick` | `0.03–0.07` | `~450–760` *(Impossible)* |
| **Optimized Exact JS (`e16aeec`, `20 Hz`)** | `100 ms/tick` | `148 ms/tick` | `~240 ms/tick` | `0.10–0.25` | `~160–240` *(Impossible)* |
| **C++ Highway AVX2 Full 5-Solver (`20 Hz`)** | `~7.6 ms/tick` | `~9.8 ms/tick` | `~15.3 ms/tick` | **`1.6–3.3`** *(Cutter: `5.8`)* | **`~12–25`** |
| **C++ Highway AVX2 Live Server (`10 Hz` exact BEM+UVLM, `20 Hz` Hydro, client-side Cloth/Wake)** | `~52 ms/s` | `~75 ms/s` | `~130 ms/s` | **`3.8–9.6`** *(Cutter: `23`)* | **`~4–10`** *(Viable for small Realms!)* |
| **Tier S3 Digital Towing-Tank 6-DOF Surrogate (certified in `< 0.3 s` by C++ Highway)** | `0.04–0.35 ms/tick` | `0.04–0.35 ms/tick` | `0.04–0.35 ms/tick` | **`140–1,000+`** | **`0.04–0.28`** *(Required for large Realms + NPCs)* |

**Key Architectural Conclusion:**
- **Small co-op Realms (4–12 active ships):** Native C++ Highway running **live 10 Hz exact BEM + UVLM + 20 Hz Hydrostatics** fits cleanly on a single cheap 4–8 vCPU VPS with zero surrogate approximation.
- **Large Realms (20+ players + 20–300 NPCs):** Keep the **Tier S3 Digital Towing-Tank 6-DOF Surrogate** (`140–1,000+` ships/vCPU), powered by the exact same C++ Highway core so server-side blueprint certification drops from `~15–20 s` (unmodified JS) to **`< 0.3 s`** and both server and client share the identical C++ surrogate kernel.

---

## 3. Target Architecture & Codebase Organization

```text
native/
├── CMakeLists.txt                # Builds native targets (MSVC/Clang/GCC) & Emscripten WASM targets
├── core/
│   ├── math.hpp                  # Vec3, Quat, Mat3, rigid-body ZYX conventions (matches src/math/)
│   ├── simd_math.hpp             # Portable Highway helpers: FastAtan2Hwy, RsqrtNRHwy, MaskExtract
│   ├── mesh.hpp                  # HullMesh, RudderArticulation, live rudder deflection
│   ├── mass.hpp                  # Cuboid parallel-axis MassProperties
│   ├── rigid_body.hpp            # RigidBodyState, stepRigidBody & stepRigidBodyStabilized
│   └── water_surface.hpp         # 4-component Airy ambient ocean swell
├── solvers/
│   ├── panel_hydro.hpp/.cpp      # 3D Morino BEM (Highway assembly, Kutta fold, blocked FMA BiCGSTAB, Cp, Trefftz)
│   ├── aero_vlm.hpp/.cpp         # 3D UVLM + SailFreeWakeManager (Highway Biot-Savart + Kirchhoff stall)
│   ├── kelvin_wake.hpp/.cpp      # 128x128 2D spectral Kelvin wake (SIMD 2D FFT + 3-band transpose)
│   ├── sail_cloth.hpp/.cpp       # 10-substep continuum XPBD cloth (8-color CST, 6-color dist/LRA, tracks, cables)
│   ├── hydrostatics.hpp/.cpp     # Clipped-triangle hydrostatics + ITTC-57 + wake gather + stability curve
│   └── surrogate_6dof.hpp/.cpp   # Optional Tier S3 Digital Towing-Tank certifier & 0.04 ms 6-DOF evaluator
├── bindings/
│   ├── wasm_api.cpp              # Emscripten C ABI / embind with direct WASM linear-memory Float32Array views
│   ├── node_addon.cpp            # Node-API (N-API) native server addon (zero-copy TypedArray interop)
│   └── sim_world.hpp/.cpp        # Unified vessel stepping loop shared by WASM client & native server
└── bem/                          # Existing verified benchmarks (bench_bem_avx.cpp, bench_bem_hwy.cpp)
```

### 3.1 Client-Side WASM Multi-Threading & Renderer Bridge
1. **Compilation Flags (Emscripten):**
   - Multi-threaded build: `em++ -O3 -std=c++17 -msimd128 -pthread -sPTHREAD_POOL_SIZE=4 -sALLOW_MEMORY_GROWTH=1` (add `-mrelaxed-simd` optionally when FMA relaxed-SIMD browser coverage is acceptable; keep baseline `-msimd128` as universal default).
   - Single-threaded fallback build (or runtime thread-count `1` fallback): `em++ -O3 -std=c++17 -msimd128` for browsers where `window.crossOriginIsolated` is `false`.
2. **Cross-Origin Isolation (`SharedArrayBuffer`) Deployment:**
   - **Own Host / Cloudflare Pages / Netlify / VPS:** Serve `Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Embedder-Policy: require-corp` natively via server config or `_headers` (zero reload overhead).
   - **GitHub Pages:** Include a drop-in `public/coi-serviceworker.js` shim + `<script src="coi-serviceworker.js"></script>` in `index.html`/`designer.html` (triggers one automatic reload on a brand-new visit, then runs multi-threaded WASM transparently). Because WindSim has zero external third-party runtime assets, `COEP: require-corp` causes zero asset breakage.
   - **Graceful Degradation:** Check `window.crossOriginIsolated` at startup; if unavailable (e.g. restricted private browsing), automatically load single-threaded WASM SIMD128.
3. **Zero-Overhead JS ↔ WASM Memory ABI:**
   - Never pass JS objects (`Vec3[]`) across the WASM boundary per frame.
   - Allocate persistent flat `float32` buffers inside WASM linear memory and expose `Float32Array` views directly (`new Float32Array(wasmMemory.buffer, ptr, len)`).
   - Each frame, JS writes only ~100 bytes of control inputs (`rudderDeg`, trim angles, wind, `dt`), calls `stepVessel(handle, dt)`, and uploads the compact output slices (`triCp`, `panelCp`, deformed sail vertex positions/normals, wake `etaSurface` — ~80 KB total, `< 0.1 ms` via `device.queue.writeBuffer`) straight into `WebGPURenderer` (or a future WebGL2 renderer).

### 3.2 Authoritative Multiplayer & Client Prediction Model
- **Client → Server (Inputs Only):** Sequence number, `rudderDeg`, `trimGroupAngles[]`, `reefNotches[]`, `fireCannon` triggers.
- **Server → Client (Authoritative Snapshots + Local Weather Stencil):** Authoritative `(posCG, quat, velCG, omega)`, vessel damage/cargo state, nearby ships, and `3×3` or `5×5` local NWP wind/wave patch (`144–400 bytes`).
- **Floating-Point Parity Tolerance:** Native 8-/16-wide AVX2/AVX-512 and client 4-wide WASM SIMD128 have different SIMD reduction trees and FMA rounding, producing `~1e-6` to `1e-4` float differences. This is completely benign for **snapshot-reconciled client prediction** (identical to standard authoritative vehicle/FPS netcode; do not rely on un-reconciled lockstep).

---

## 4. Phased Implementation Roadmap (For Fresh Agent Sessions)

Each phase has clear inputs, deliverables, and quantitative exit criteria so future agent conversations can execute one phase cleanly and checkpoint to git:

### Phase 0 — Completed Foundation *(Done)*
- [x] `e16aeec`: Exact JS/TS CPU optimizations (`3.2×–3.6×`) + `bench/profileSailboatCpu.ts` & `bench/exportBemCases.ts`.
- [x] `4807f71`: Hardcoded AVX2/AVX-512 C++ BEM baseline (`native/bem/bench_bem_avx.cpp`).
- [x] `2b8bc55`: Portable Google Highway SIMD BEM benchmark (`native/bem/bench_bem_hwy.cpp`) verified within 2%–15% of raw intrinsics on 1T AVX2/AVX3 and beating raw intrinsics on 8T.

### Phase 1 — Full End-to-End C++ Highway 3D Hull BEM (`PanelHydroHwy`) *(Done)*
- [x] Created `native/core/` (`math.hpp`, `simd_math.hpp`, `thread_pool.hpp`, `mesh.hpp`, `water_surface.hpp`, `rigid_body.hpp`, `bicgstab.hpp`), `native/solvers/panel_hydro.{hpp,cpp}`, and `native/CMakeLists.txt`.
- [x] Implemented all 6 stages of `PanelHydroCPU` (world transform + waterline clamping, Kutta detection + sharp-edge cross-flow separation, Highway exact solid-angle assembly + Kutta fold, blocked-4 BiCGSTAB at `relTol = 1e-5`, 1-ring + 2-ring smooth-neighbor least-squares $\nabla_s\phi$, Bernoulli $C_p$, CLR, and Trefftz induced drag) with zero fixed 1,600-panel cap.
- [x] Enabled multi-target `HWY_DYNAMIC_DISPATCH` (`foreach_target.h` + `targets.cc` + Highway toggle guard in `simd_math.hpp`) verified via CMake + MSVC Ninja (`windsim_physics.lib`).
- [x] Verified `< 0.03%` force/torque parity vs. `PanelHydroCPU` across presets & 1,691-panel Shipyard Ocean Catamaran (exceeding `< 0.35%` target).

### Phase 2 — Emscripten WASM SIMD128 + Pthreads Build & Live Browser Parity Mode *(Done)*
- [x] Installed Emscripten 7.0.5 (`third_party/emsdk`) and added `scripts/build-wasm.ps1` (`npm run build:wasm`) producing both `public/wasm/windsim_physics_st.{mjs,wasm}` (197 KB / 79 KB gz, universal 1T SIMD128) and `public/wasm/windsim_physics_mt.{mjs,wasm}` (216 KB / 89 KB gz, 4-worker pthreads SIMD128, fixed 128 MB `SharedArrayBuffer`).
- [x] Added `src/physics/wasmPhysics.ts` (`WasmPhysicsRuntime`, `WasmVesselEngine`), Vite COOP/COEP headers (`vite.config.ts`), and static-host `public/coi-serviceworker.js` with automatic fallback to 1T SIMD128 when `!window.crossOriginIsolated`.
- [x] Wired `WASM (C++ Highway)` into `designer.html` (active default compute backend) and `index.html` alongside `GPU (WGSL)` and `CPU Ref`, plus 5-solver live parity checks (`CPU · WASM · GPU`).
- [x] Verified live in WebGPU Chrome on `http://localhost:5173/designer.html`: **0 console/WebGPU/WASM errors**, `WASM 4T` active at **60 FPS** (`11.2–12.1 ms` on Twin-Mast Ocean Catamaran; `8.4–11.7 ms` on Cherubini 48 Staysail Schooner with live billowing sails, sheet tension, rudder steering, and reefing).

### Phase 3 — Port Remaining 4 Sailboat Solvers to C++ Highway *(Done)*
- [x] **`aero_vlm`** (`native/solvers/aero_vlm.{hpp,cpp}`): Highway-vectorized Biot–Savart (bound rings, mirrors, Vatistas $n=2$ inter-sail core, convecting free wake rings), `SailFreeWakeManager`, wind shadow, BiCGSTAB, Kirchhoff stall, rig windage. Measured `0.0001%` parity vs. `AeroVlmCPU`, `2.01 ms` (1T) / `0.73 ms` (4T) on Frigate (`168` panels).
- [x] **`kelvin_wake`** (`native/solvers/kelvin_wake.{hpp,cpp}`): Split-complex contiguous column-batch Highway SIMD 2D `128×128` FFT, exact dispersion, 3-band depth attenuation, ship-centered sponge, adjoint scatter/gather, pre-packed `etaBandsPacked` for single-call GPU texture upload. Measured `1.8e-5%` live parity, `1.80 ms` (1T) / `1.29–1.36 ms` (4T) per substep.
- [x] **`sail_cloth`** (`native/solvers/sail_cloth.{hpp,cpp}`): 10-substep XPBD (Robin implicit normal damping, 8-color CST membrane, 6-color boltrope/batten/LRA, two-way spar tracks, winch-slewed substep-interpolated cables, capsules, 4-quadrant normals). Measured `5e-5%` live parity, `0.30–0.73 ms`/frame.
- [x] **`hydrostatics` + `rigid_body`** (`native/solvers/hydrostatics.{hpp,cpp}`, `native/core/rigid_body.hpp`): Clipped-triangle hydrostatics, ITTC-57 friction, Airy swell, 3-band wake gather, `triMetrics` GPU upload (zero GPU compute dispatches in WASM mode!), and `stepRigidBodyStabilized`. Measured `9.2e-9%` live parity, `0.19–0.38 ms`/substep.
- [x] **Measured Real WASM SIMD128 Full 5-Solver Tick (`2×` Hydro + `2×` 128² Wake + BEM + UVLM + 10-substep Cloth, `npm run bench:wasm`):**
  - **Full-Keel Cutter (`612` BEM / `75` VLM / `363` cloth):** **`8.53 ms`** (1T, 117 FPS) · **`4.79 ms`** (4T, 120+ FPS)
  - **Age-of-Sail Frigate (`1,064` BEM / `168` VLM / `862` cloth):** **`16.86 ms`** (1T, 59 FPS) · **`7.91 ms`** (4T, 120+ FPS)
  - **Fin-Keel Sloop (`1,303` BEM / `100` VLM / `460` cloth):** **`21.98 ms`** (1T, 45 FPS) · **`9.15 ms`** (4T, 109 FPS)
  - **Shipyard Ocean Catamaran (`1,691` BEM / `56` VLM / `270` cloth):** **`31.74 ms`** (1T, 32 FPS) · **`11.83 ms`** (4T, 85 FPS)
- [x] Added 7-test Vitest suite (`tests/wasmPhysics.test.ts`) verifying all 5 solvers (ST & 4-worker MT) and coupled Shipyard Sea Trials; **59/59** Vitest tests pass (`npm test`) and `npm run build` passes with 0 errors.

### Phase 4 — Authoritative Multiplayer Server Binding & Digital Towing-Tank Certifier
**Goal:** Run the identical C++ Highway physics engine authoritatively on the server for zero-cheat multiplayer.
- **Tasks:**
  1. Build a Node.js N-API native addon (`native/bindings/node_addon.cpp`) or standalone C++ authoritative game server linking `native/core` + `native/solvers`.
  2. Implement the **input-only network protocol** (client sends helm/trim/reef/fire inputs; server ticks vessels authoritatively and broadcasts compact state snapshots + local NWP weather stencils).
  3. Implement the **C++ Digital Towing-Tank Certifier** (`certifyBlueprint()` sweeping operating points in `< 0.3 s` using `PanelHydroHwy` + `AeroVlmHwy` + `SailClothHwy` + `StabilityCurve`) and shared **Tier S3 6-DOF Surrogate** (`surrogate_6dof.hpp`) for high-population Realms, alongside a config toggle for **live 10 Hz exact BEM+UVLM** on small co-op Realms (4–12 ships).
- **Exit Criteria:** Verified server-authoritative anti-cheat (tampered client states rejected/reconciled cleanly); `< 0.5 s` custom blueprint certification; benchmarked ships/vCPU on target Linux server hardware.

### Phase 5 — Client Cutover & Solver Consolidation
**Goal:** Retire duplicate JS/WGSL physics compute solvers once C++ WASM reaches full parity and stability across target browsers.
- Keep WebGPU (`src/render/`) purely for 3D rendering (hull, sails, ocean wake displacement, lines, payloads) and optionally add a WebGL2 renderer fallback so WindSim runs on virtually every desktop and mobile browser.
- Update `ARCHITECTURE.md`, `SAILBOAT_NUMERICS.md`, and `AGENTS.md` to reflect the unified C++/Highway/WASM architecture.

---

## 5. Hard-Won Engineering Invariants & Pitfalls (Do Not Re-Discover!)

1. **Zero Architecture-Specific Intrinsics in Physics Kernels:** Never `#include <immintrin.h>` inside `native/solvers/`. Write all SIMD loops strictly with Google Highway (`hwy/highway.h`) and `hn::ScalableTag<float>` so AVX2, AVX-512, ARM64 NEON, and WASM SIMD128 share one source of truth.
2. **Use Portable `FastAtan2Hwy` (Not `hn::Atan2` or Far-Field Dipole Split):**
   - Our 6-term minimax `FastAtan2Hwy` (`~1.5e-6 rad` error) is **22%–34% faster** than Highway's built-in `hn::Atan2` while matching JS reference `phi` to `< 0.012%`.
   - In SIMD C++, **100% exact Van Oosterom–Strackee beats or ties Two-Pass Far-Field Point-Dipole**, because ~9% scalar `std::atan2` near-field fixups cost as much as branchless SIMD `FastAtan2Hwy` over 100% of pairs. Keep 100% exact solid angles!
3. **Keep BiCGSTAB `relTol = 1e-5`:** Do *not* loosen CPU/C++ BiCGSTAB tolerance to GPU's `3.16e-4`; on symmetric hulls with small rudder deflections (e.g., Frigate), loosening `relTol` stops before the small antisymmetric yaw mode converges, introducing up to **9.2% yaw torque error**.
4. **Do Not Cache Rigid-Body `C_body`/`B_body` Matrices:** Empirically measured to save only 5%–12% (due to `(1-f)² ≈ 37%–53%` waterline/rudder cache-hit drop and mandatory 100% mirror evaluation) while consuming 20–47 MB RAM per vessel and thrashing cache.
5. **Pad All SoA Arrays & Matrix Strides to Multiple of 16 Floats (`Npad = (N + 15) & ~15`):** Guarantees clean unmasked SIMD loads across 4-wide (WASM/NEON), 8-wide (AVX2), and 16-wide (AVX-512) targets, with far-away dummy padding coords (`1e5f`) and zeroed padding weights/areas/sigmas.
6. **MSVC AVX-512 Flag Note:** Highway disables `HWY_AVX3` by default on MSVC due to a legacy MSVC 2019 issue (`detect_targets.h`). Pass `/DHWY_BROKEN_TARGETS=0` with `/arch:AVX512` on MSVC 2022 14.42+ (Linux Clang/GCC and Emscripten need no override).
7. **WASM `RsqrtNRHwy` Guard:** WASM SIMD128 has no fast hardware `rsqrt`; `RsqrtNRHwy` automatically uses exact `1.0f / Sqrt(x)` on `HWY_WASM` / `HWY_WASM_EMU256` / `HWY_SCALAR` while using hardware `ApproximateReciprocalSqrt` + 1 Newton–Raphson step on AVX2/AVX-512/NEON.
8. **Highway Multi-Target Toggle Guard (`simd_math.hpp`):** Any header included inside a `foreach_target.h` translation unit must use Highway's `#if defined(GUARD_) == defined(HWY_TARGET_TOGGLE)` guard (never `#pragma once`), or `HWY_DYNAMIC_DISPATCH` fails on the second target pass.
9. **Browser Main-Thread Pthreads Fork-Join (`thread_pool.hpp`):** Never call `Atomics.wait` / contended mutexes on the browser main thread; workers sleep via `emscripten_futex_wait` (0% idle CPU), main thread wakes via `emscripten_futex_wake` (`Atomics.notify`), executes slice 0, and joins via atomic load, falling back to 1T if `readyWorkers < activeWorkers`. Keep MT WASM on fixed `128 MB` (`-sALLOW_MEMORY_GROWTH=0`) to avoid `-Wpthreads-mem-growth` overhead.
10. **Topology-Preserving Reset & Non-Shared WebGPU Scratch:** `SailClothHwy::reset()` resets only dynamic cloth/cable state while keeping uploaded topology intact (`vertCount_` & constraints), and `enterTestMode()` / `loadVessel()` always call `wasmEngine.reset()` before uploading hull/sail meshes. `WasmVesselEngine` copies `SharedArrayBuffer`-backed WASM views (`triCp`, `panelCp`, `triMetrics`, `wakeBands`, cloth positions/normals) into non-shared `Float32Array` scratch buffers before calling WebGPU `queue.writeBuffer()`.

---

## 6. Quick-Start Commands for Fresh Agent Sessions

```powershell
# 1. Rebuild ST & MT WASM SIMD128 bundles (requires third_party/highway + third_party/emsdk)
npm run build:wasm

# 2. Verify TypeScript/Vite build & full 59-test Vitest baseline (includes 7 ST/MT WASM tests)
npm run build
npm test

# 3. Benchmark real 1T & 4-worker Pthreads WASM SIMD128 across all 5 solvers
npm run bench:wasm

# 4. Benchmark optimized JS CPU stack across presets & Shipyard templates
npm run bench:cpu

# 5. Build native multi-target HWY_DYNAMIC_DISPATCH library (MSVC + Ninja)
cmd /c "call `"C:\Program Files\Microsoft Visual Studio\2022\Community\VC\Auxiliary\Build\vcvars64.bat`" >nul && cmake -S native -B native/build/cmake_msvc -G Ninja -DCMAKE_BUILD_TYPE=Release && cmake --build native/build/cmake_msvc"
```
