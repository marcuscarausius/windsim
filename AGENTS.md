# WindSim — Agent Handoff & Workspace Guidelines

This repository (`c:\Users\mjmrp\windsim`) contains **WindSim**, a sailing and global weather simulation prototype built with **TypeScript + Vite + Vitest + raw WebGPU (`WGSL`) + portable C++17 / Google Highway (`hwy`) WebAssembly SIMD128** and **zero external runtime dependencies**.

It currently houses three standalone interactive WebGPU apps sharing math utilities, core solvers, and build/test tooling:
1. **Sailboat Naval Physics & Sailing Prototype (`index.html`, `src/main.ts`)** — 6-DOF rigid body, clipped-triangle 3D hydrostatics, 2D spectral Kelvin wake, 3D Morino BEM hull hydrodynamics, and two-way coupled deformable XPBD sail cloth + unsteady Free-Wake 3D UVLM sail aerodynamics across 4 naval presets, selectable across **GPU (WGSL)**, **WASM (C++ Highway 4T/1T SIMD128)**, and **CPU Reference** backends with 5-solver parity checks. Full reference: **[ARCHITECTURE.md](./ARCHITECTURE.md)**, **[SAILBOAT_NUMERICS.md](./SAILBOAT_NUMERICS.md)**, & **[NATIVE_PHYSICS_PLAN.md](./NATIVE_PHYSICS_PLAN.md)**.
2. **WindSim Shipyard — Interactive Boat Designer & Sea Trials (`designer.html`, `src/designer/designerMain.ts`)** — KSP-inspired two-mode Design (5-tab `Hull & Keel` · `Masts & Stays` · `Sails` · `Running Rigging` · `Cargo & Guns` workbench) ↔ Sea Trials (Left `SAILBOAT CONTROLS` + Right telemetry/environment/visualization/solvers/ballast panels) workbench **powered by the C++17 + Google Highway WASM SIMD128 engine by default** (`WASM 4T` Pthreads with automatic `WASM 1T` fallback, zero GPU compute dispatches in WASM mode, switchable to `GPU (WGSL)` / `CPU Ref` + 5-solver parity), featuring 3 parametric hull families (`classic`, `wigley`, `hardChine`), monohull/catamaran/trimaran layouts, guaranteed-non-intersecting keels & multi-rudders, arbitrary `(x, y)` masts & bowsprit, first-class standing stays (`stays[]`), 7 spar/running-rigging sail categories (`Bermudan`, `Staysail`, `Gaff` w/ Sprit option, `Square`, `Lateen`, `Junk`, `Spinnaker`) with focused per-category editors and Mast/Stay mount targeting, dedicated `Running Rigging` channel assignment with drag-and-drop ordering synced to Sea Trials, unified per-sail control boxes (merging dedicated `peakTrimGroupId` peak halyards with their owning sail), discrete 4-notch per-sail reefing (`Full`, `1st Reef`, `2nd Reef`, `Doused`) with constant-length rigid spars, 3D shaded naval cannons & cargo crates with X-ray hold indicators, geometry-derived mass/ballast/windage, adaptive GPU mesh budget allocation, live Naval Architecture Inspector, and JSON blueprint export/import. Full reference: **[SHIP_DESIGNER.md](./SHIP_DESIGNER.md)** & **[SAILBOAT_ASSUMPTIONS.md](./SAILBOAT_ASSUMPTIONS.md)**.
3. **Global NWP Weather Simulation Demo (`weather.html`, `src/weather/weatherMain.ts`)** — 12-level Hybrid $\sigma$–$p$ Hydrostatic Primitive Equations on an equiangular cubed sphere (`C48`/`C64`/`C96`) with a Shipyard-style two-mode **Planet Builder ↔ Simulation** workbench (repelled Fibonacci tectonic plates, spread-controlled continents, oceanic hotspot chains & volcanic island arcs, live Planet Geography Inspector), interactive layer-by-layer water-vapor & cloud 2-stream radiation, Charnock/WISHE implicit PBL, exact-LCL entraining-plume deep & trade-inversion-capped shallow convection (native CAPE/CIN), 24-hour diurnal cycle, interactive slab ocean/land bucket, 5 weather overlays (Composite with radar Precipitation, 13-level Wind altitude slider across `10 m` and all 12 model layers, MSLP Isobars, CAPE & Storms, Surface Temp) with mode-aware layer toggles, GPU wind streamlines, emergent tropical cyclones/ITCZ breakdown vortices, and seamless 3D globe rendering. Full reference: **[WEATHER_NWP.md](./WEATHER_NWP.md)** & **[NATIVE_WEATHER_PLAN.md](./NATIVE_WEATHER_PLAN.md)**.

---

## Quick Commands (Windows PowerShell 5.1)

> **Shell rule:** This workspace runs Windows PowerShell 5.1 — do **not** chain commands with `&&` or `||`; use `;` and check `$LASTEXITCODE`.

```powershell
npm run dev        # Start Vite dev server (emits COOP/COEP headers for 4T WASM Pthreads):
                   #   Sailboat sim:     http://localhost:5173/index.html
                   #   Shipyard builder: http://localhost:5173/designer.html
                   #   Global NWP:       http://localhost:5173/weather.html
npm test           # Run all 11 Vitest suites (59 tests: 30 sailing + 14 designer + 7 WASM + 8 NWP)
npm run build      # Strict tsc --noEmit + multi-page Vite production build
npm run build:wasm # Compile ST + 4T Pthreads WASM SIMD128 bundles into public/wasm/ (via third_party/emsdk)
npm run bench:wasm # Benchmark 1T & 4T WASM SIMD128 5-solver tick across presets + Ocean Catamaran
npm run deploy     # Build dist/ and publish to GitHub Pages (gh-pages branch)
```

Live GitHub Pages site (served from `gh-pages` branch):
- Sailboat sim:     `https://marcuscarausius.github.io/windsim/`
- Shipyard builder: `https://marcuscarausius.github.io/windsim/designer.html`
- Global NWP:       `https://marcuscarausius.github.io/windsim/weather.html`

---

## Core Constraints & Non-Negotiable Engineering Invariants

Read **[ARCHITECTURE.md](./ARCHITECTURE.md)** & **[NATIVE_PHYSICS_PLAN.md](./NATIVE_PHYSICS_PLAN.md)** (Sailboat), **[SHIP_DESIGNER.md](./SHIP_DESIGNER.md)** (Shipyard), and **[WEATHER_NWP.md](./WEATHER_NWP.md)** & **[NATIVE_WEATHER_PLAN.md](./NATIVE_WEATHER_PLAN.md)** (Global NWP) before editing solvers, builders, or shaders. Never violate these invariants:

### Shared WebGPU / WGSL Invariants
1. **Zero Runtime Dependencies:** Keep `dependencies` empty in `package.json` (only dev tooling like `vite`, `typescript`, `vitest`, `@webgpu/types`).
2. **8-Storage-Buffer Per-Stage Limit:** Default `adapter.requestDevice()` limits `maxStorageBuffersPerShaderStage = 8`. Pack multi-slot arrays into pooled storage buffers (`workVecs` in BEM/VLM; `statePool`/`surfPool` in NWP) so every shader stays $\le 8$.
3. **WGSL Reserved Keywords & Eager `select`:** Never use `half`, `filter`, `target`, `active`, or other WGSL §15.2 reserved words as identifiers. Never divide inside `select(0.0, a / b, cond)` (both operands evaluate eagerly); use explicit `if` guards. Always check `shaderModule.getCompilationInfo()` and wire `device.onuncapturederror`.
4. **Vertex/Fragment Storage Access:** Vertex and fragment shaders may only bind `var<storage, read>` (`read-only-storage`); keep `read_write` compute passes in separate shader modules (e.g., `globeParticles.wgsl` vs. `globeShaders.wgsl`).
5. **Serialized & Destroy-Safe `mapAsync` Readbacks:** Chain GPU readbacks through a promise queue so UI/parity checks cannot race on `MAP_READ` buffers, and guard `mapAsync` with `try/catch` + `this.destroyed` checks so world/vessel rebuilds never emit uncaught `AbortError`s.
6. **CPU + WASM + GPU Parity Culture:** Every sailboat physics solver maintains paired TypeScript CPU reference (`*Cpu.ts`), portable C++17/Highway WASM (`native/solvers/*.cpp` + `src/physics/wasmPhysics.ts`), and WGSL GPU (`*Gpu.ts` + `*.wgsl`) implementations sharing exact buffer layouts, validated by Vitest analytical/conservation/parity benchmarks and live in-app 5-solver parity checks.

### Native C++ / Google Highway / WASM Invariants (`native/`, `src/physics/wasmPhysics.ts`)
1. **Zero Architecture-Specific Intrinsics & Multi-Target Toggle Guard:** All SIMD kernels in `native/` must use portable Google Highway (`hwy`) ops only (`<immintrin.h>` / `<arm_neon.h>` / `<wasm_simd128.h>` are forbidden in production solvers). Shared Highway header `native/core/simd_math.hpp` MUST use Highway's `#if defined(WINDSIM_CORE_SIMD_MATH_INL_H_) == defined(HWY_TARGET_TOGGLE)` guard (never `#pragma once`) so `HWY_DYNAMIC_DISPATCH` builds compile cleanly.
2. **Browser Main-Thread Futex-Free Threading & Fixed MT Memory:** `ParallelRuntime` (`native/core/thread_pool.hpp`) must NEVER invoke `Atomics.wait` on the browser main thread (workers block via `emscripten_futex_wait`; main thread helps execute chunks and spins via `emscripten_futex_wake` + `std::atomic`). The multi-threaded sailboat WASM bundle (`public/wasm/windsim_physics_mt.{mjs,wasm}`) MUST compile with fixed 128 MB `SharedArrayBuffer` (`-sALLOW_MEMORY_GROWTH=0 -sINITIAL_MEMORY=134217728`), while the planned multi-threaded weather WASM bundle (`public/wasm/windsim_weather_mt.{mjs,wasm}`) MUST compile with fixed 256 MB `SharedArrayBuffer` (`-sINITIAL_MEMORY=268435456`) for `C96 × 12` headroom, preventing `SharedArrayBuffer` growth/detachment overhead and warnings.
3. **Non-Shared WebGPU Upload Scratch & Persistent Staging ABI:** WebGPU `queue.writeBuffer` rejects views backed by `SharedArrayBuffer`; `WasmVesselEngine` (`src/physics/wasmPhysics.ts`) must copy WASM heap slices (`triCp`, `panelCp`, `triMetrics`, `wakeBands`, cloth positions/normals) into non-shared JS `Float32Array`s before GPU upload.
4. **Topological Reset Discipline & Parity Tolerance:** `SailClothHwy::reset()` must reset only dynamic cloth/cable state while preserving uploaded topology (`vertCount_` and constraints), and `enterTestMode()` / `loadVessel()` must call `wasmEngine.reset()` before uploading sail/hull meshes. Keep BiCGSTAB `relTol = 1e-5` (never looser `1e-4`), 16-float-padded SoA rows, and non-literal `new URL(rel, import.meta.url)` asset resolution in `wasmPhysics.ts` so Vite does not duplicate `public/wasm/` into `dist/assets/`.

### Global NWP-Specific Invariants (`src/weather/`)
1. **Exact Simmons–Burridge `alpha` & Isothermal Reference Splitting:** Clamp `alpha` only to `[1e-4, 0.99]` (never `0.05` — surface level `k=11` has $\alpha_{11} \approx 0.0178$) and keep `pMid = pBot * exp(-alpha)` paired with `T_REF = 288 K` reference splitting so lake-at-rest over steep mountains stays `< 0.01 kt`.
2. **Sign-Safe Venkatakrishnan Slope Limiter:** Always compute $a = \max(0, \pm \Delta_{\max/\min}) \ge 0$ and $b = |\Delta_f| > 0$ so the limiter strictly stays in $(0, 1]$.
3. **Terrain-Referenced $\theta'$ Hyperdiffusion:** Always apply $\nabla^4$ to $\theta' = \theta - T_{\text{ref}}(p_{\text{ref}}/p_{\text{mid}})^\kappa$ (never raw $\theta$ across mountain slopes) and respect the 2D biharmonic eigenvalue limit $64/\Delta x_{\min}^4$.
4. **Float32-Unbiased RK3 Stage Combine:** Use `u0 + w * (uEul - u0)` (never `(1 - w) * u0 + w * uEul`) to eliminate the IEEE-754 `f32(1/3) + f32(2/3)` systematic mass-drift bias.
5. **Cross-Face Bilinear Sampling:** In `globeShaders.wgsl` and `globeParticles.wgsl`, always resolve out-of-bounds bilinear taps across cube faces via `resolveFaceTap()` so cube edges remain $C^0$-seamless with zero `fwidth()` contour seams.
6. **Full `0%–100%` Ocean Coverage Support:** Preserve exact edge-case handling in `planetGenerator.ts` for `100%` aquaplanets (deep bathymetry, zero land/coastlines) and `0%` dry worlds.
7. **Exact-LCL Lifting, Trade-Inversion Shallow Cap & Free-Tropospheric Deep Heating:** Always lift unsaturated parcels dry to exact fractional LCL before moist-adiabatic ascent, keep shallow trade cumulus capped at `LEVEL_SHALLOW_TOP` (`k=8`, ~1.55 km) with moisture-gated cloud-top entrainment (`rhTop > 0.78 && rhAbv < 0.72`), and keep deep convective heating in `k = lnbEnt..10` (exporting excess `k=11` moisture aloft without heating `k=11`).
8. **Marine Charnock/WISHE, Storm Mixed-Layer & Land Thermal Roughness:** Keep ocean Charnock roughness near `2.4e-6 * v^2` (capped at `0.0016 m`) with marine $C_k / C_D \in [1.12, 1.34]$ and wind-driven storm mixed-layer deepening (`hBase → 42 m`, `8h/36h` inertia) for WISHE tropical-cyclone intensification, and keep land thermal roughness $z_{0h} = 0.1\,z_{0m}$ paired with `cLand = 7.5e5 J/(m²·K)` for crisp 24-hour diurnal land heating on the `~139 m` surface layer.
9. **Windows WebGPU TDR Batch Budget:** Keep `MAX_BATCH_PHYS <= 16` in `nwpGpu.ts` and per-frame fast-forward chunks `<= 12` (`C64`) / `<= 6` (`C96`) in `weatherMain.ts` so 12-level submits stay well below Windows' 2-second GPU TDR timeout.
10. **Native C++ / Highway Weather Port Invariants (`native/weather/`, see `NATIVE_WEATHER_PLAN.md`):** Use `<= 1–2 ULP` Highway `hwy/contrib/math/math-inl.h` transcendentals (`hn::Log`/`hn::Exp`/`hn::Exp2`/`hn::Log2`) so hydrostatic mountain cancellation stays `< 0.01 kt`; keep Level-Major SoA horizontal planes padded to multiples of 16 floats with exact cross-edge flux anti-symmetry across the cubed-sphere interior/perimeter split; always checkpoint/resume from lossless `float32` 3D state (never quantized `int16` 2D slabs); and never run un-reconciled client-side lockstep NWP in multiplayer (server is the single weather authority pushing local fog-of-war stencils to clients).

### Shipyard Designer Invariants (`src/designer/`, `src/geometry/sailplan.ts`)
1. **Guaranteed Watertight Non-Intersecting Parts:** Every hull family (`classic`, `wigley`, `hardChine`) must keep non-zero stem/stern thickness (`>= 0.018 m`), reuse `loftClosedRings()` mirrored diagonals, place multihull crossbeams strictly outside hull skins, and mount detached keels/spade rudders at `minBottomZ - 0.04 m` so Morino BEM never gets an interior panel centroid.
2. **GPU Race-Free LRA Tethers:** In `buildSailMesh()`, distance colors `4` and `5` must always put a strictly pinned vertex (`invMass == 0`) at `i0` and never repeat the same free vertex `i1` within the same color.
3. **Adaptive GPU Budget Compliance:** Any blueprint compiled by `hullBuilder.ts` + `rigBuilder.ts` must stay within `4096` hull tris, `256` UVLM panels, `1280` cloth verts, `384` wake rings, `16384` packed cloth `vec4`s, and `<= 32` rig capsules.
4. **Isometric 3D Luff Rotation & `0°` Tack Continuity:** Fore-and-aft sails (`main`, `jib`, `spinnaker`, `gaff`, `sprit`) must rotate corners and rigging targets around the true 3D luff axis (`tack → head`) via `rotAroundAxis3D()` + `luffRotAngleForAzimuth()` so slanted forestays and raked masts never bake excess leech slack into the rest cloth mesh; leeward-side tie-breaks at `sheetDeg === 0` must fall back to `trim.camberSign >= 0` (never bare `sheetDeg >= 0`) so sails never snap across to windward on port tack.
5. **Doused Sail Indexing & Constant-Length Rigid Spars:** Dousing a sail (`reef >= SAIL_REEF_DOUSED_THRESHOLD = 0.99`) omits its cloth vertices, VLM panels, constraints, and cables while preserving 1-to-1 `sailRanges[sIdx]` indexing (`vertCount = 0`) and resetting UVLM wake state on douse/hoist transitions; all rigid spars (`boom`, `gaff`, `sprit`, `yard`, `lateenYard`, `junkYard`, `junkBoom`) must preserve their exact unreefed `fullLength` across `Full`, `First Reef`, `Second Reef`, and `Doused`.

---

## Verification Standard Before Finishing Changes

1. Run `npm run build` (`tsc --noEmit && vite build`) — must pass with 0 errors (and run `npm run build:wasm` first whenever editing anything under `native/`).
2. Run `npm test` — all 59+ unit tests across Sailboat, Shipyard Designer, WASM ST/MT Parity, and NWP suites must pass.
3. For GPU/WASM/visual/shader changes, verify live in a WebGPU browser (`http://localhost:5173/designer.html`, `index.html`, and/or `weather.html`) with **0 console/WebGPU/WGSL/WASM errors** and confirm **CPU vs. WASM vs. GPU parity** remains tight (`< 1e-3%` on `ps`, `< 5e-3%` on `v` in NWP; `< 1e-2%` on Hydro/Wake/UVLM/Cloth and `< 0.5%` on BEM in Sailboat/Shipyard).
