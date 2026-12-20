# WindSim Architecture & Agent Handoff Guide

This document is the technical blueprint for **WindSim** (`c:\Users\mjmrp\windsim`). It captures every architectural decision, coordinate convention, solver detail, GPU buffer layout, hard-won WebGPU/WGSL invariant, and verified test/parity baseline so a new developer or agent session can resume cleanly.

> **Companion Sailboat Reference Docs:**
> - **[SHIP_DESIGNER.md](./SHIP_DESIGNER.md)** — Architecture, `VesselBlueprint` JSON schema, parametric hull/multihull builders, 8-sail-type rig compiler, multi-channel trim groups, adaptive GPU budget allocator, and Design ↔ Sea Trials UX (`designer.html`, `src/designer/`).
> - **[SAILBOAT_NUMERICS.md](./SAILBOAT_NUMERICS.md)** — Detailed mathematical & algorithmic design of all 5 coupled naval/aeroelastic solvers, TS/WGSL implementation mapping, and verification/validation methodology.
> - **[SAILBOAT_ASSUMPTIONS.md](./SAILBOAT_ASSUMPTIONS.md)** — Exhaustive audit of baked-in geometric, physical, control, and GPU assumptions, classified by root cause, implementation status, and engineering difficulty to generalize for a KSP-style ship designer.
> - **[NATIVE_PHYSICS_PLAN.md](./NATIVE_PHYSICS_PLAN.md)** — Roadmap & empirical benchmarks for porting WindSim's sailboat physics to a single C++17 + Google Highway (`hwy`) SIMD core targeting both multi-threaded WASM clients and cheat-proof authoritative multiplayer servers.
> - **[WEATHER_NWP.md](./WEATHER_NWP.md)** — Numerical methods and architecture reference for the Global NWP Weather Simulation (`weather.html`, `src/weather/`).

---

## 1. Core Constraints & Design Decisions

- **Tech Stack:** TypeScript + Vite + Vitest + raw WebGPU (`WGSL`) + portable C++17 / Google Highway (`hwy`) WebAssembly SIMD128 (`native/` → `public/wasm/`). **Zero external runtime dependencies** (only devDependencies: `vite`, `typescript`, `vitest`, `@webgpu/types`).
- **Numeric Precision:** `float32` on GPU (`WGSL` compute shaders) and in the portable C++17 + Highway SIMD128 engine (`WASM 4T` Pthreads / `WASM 1T`), paired with TypeScript CPU reference solvers validated by Vitest analytical/naval/WASM benchmarks and live in-app **5-solver `CPU · WASM · GPU` parity checks** (Hydrostatics, Kelvin Wake, 3D BEM, 3D UVLM, and XPBD Cloth).
- **Vessel Scope:** Arbitrary displacement sailing vessels (from Age-of-Sail square-rigged timber-bar-keel ships to modern fin-keel sloops and custom Shipyard multihulls). Twin-canting hydrofoiling racers are out of scope.
- **Interactive Performance:** All 5 coupled physics passes (Hydrostatics, Kelvin Wake, 3D BEM, 3D UVLM, and 10-substep XPBD Cloth FSI) run at **60 FPS (`4.8–11.8 ms/tick`)** on CPU-only `WASM 4T` Pthreads (default in Shipyard `designer.html`, with zero GPU compute dispatches) and at **~53–60 FPS (`16–19.5 ms/frame`)** on desktop WebGPU compute.

---

## 2. Coordinate System & Sign Conventions

Everything in WindSim uses a **right-handed Z-up** frame:

| Axis / Quantity | Positive Direction / Sign Convention |
| :--- | :--- |
| **`+X`** | Forward (Bow) |
| **`+Y`** | Port (Left) |
| **`+Z`** | Up (Skyward); calm mean waterplane is `z = 0` |
| **Roll (`roll`, Euler X)** | Positive = **Starboard heel** (`+Y` port lifts up, `-Y` starboard drops down) |
| **Pitch (`pitch`, Euler Y)** | Positive = **Bow down** (`+X` rotates toward `-Z`) |
| **Yaw (`yaw`, Euler Z)** | Positive = **Bow turns to Port** (`+X` rotates toward `+Y`) |
| **Quaternion (`Quat`)** | Stored as `(x, y, z, w)` matching `vec4<f32>` in WGSL; body-to-world rotation; intrinsic ZYX `q = qz(yaw) * qy(pitch) * qx(roll)` |
| **True Wind Dir (`trueWindFromRad`)** | Angle wind blows **FROM** in world XY (`0` = from `+X` headwind, `+90°` = from `+Y` Port beam, `180°` = from `-X` dead run). Wind velocity vector points **TOWARD** `(-cos, -sin, 0)`. |
| **Apparent Wind Angle (`awaRad`)** | Relative to ship bow: `0` = dead ahead, `+π/2` = from Port, `-π/2` = from Starboard. Computed as `atan2(-dot(aw, portW), -dot(aw, fwdW))`. |
| **Rudder Angle (`rudderDeg`)** | Positive swings rudder trailing edge toward **Port** (`+Y`), generating starboard lateral force at stern → positive yaw torque → turns bow to **Port** (`A`/`←` increases `rudderDeg`). |
| **Square-Rig Yard Brace (`yardBraceDeg`)** | Positive braces the **Port** yardarm forward (`+X`) for wind from Port (`awaRad > 0`). Square sails are broadseamed to billow forward (`+X`) at rest and deform freely under wind load; cloth indexing stays continuously Port (`u = 0`) to Starboard (`u = 1`) across tacks. |
| **Fore-and-Aft Sheet Ease, Vang & Car (`mainSheetDeg`, `jibSheetDeg`, `vangFrac`, `jibCarFrac`)** | Sheets are internally signed by leeward tack (`leeSign = -1` Starboard for wind from Port, `+1` Port for wind from Starboard), breaking `0°` ties via `camberSign >= 0` so sails never snap windward on port tack. In the HUD, sliders expose physical unsigned ease (**`Main Sheet (Max Boom)`** `0°–80°`, **`Jib Sheet (Ease)`** `8°–75°`), **`Boom Vang (Kicker)`** (`0%` Loose → `100%` Hard on Bermudan mains), and **`Jib Fairlead Car`** (`-100%` Aft ↔ `+100%` Fwd), with ±5° head-to-wind leeward hysteresis when manual. |

---

## 3. Repository & Module Map

### Math (`src/math/`)
- `src/math/vec3.ts` — 3D vector ops (`Vec3`, `v3Add`, `v3Sub`, `v3Cross`, `v3Dot`, `v3Normalize`, etc.).
- `src/math/quat.ts` — Unit quaternion ops (`quatFromEulerZYX`, `quatToEulerZYX`, `quatRotateVec3`, `quatIntegrateWorldOmega`).
- `src/math/mat.ts` — Column-major `Mat3`/`Mat4` ops (`mat3Invert`, `mat3FromQuat`, `mat4PerspectiveZeroToOne` for WebGPU `[0, 1]` clip Z, `mat4LookAt`).
- `src/math/fft2d.ts` — In-place radix-2 1D & 2D FFT (`fft2d`, `fft1d`) on interleaved `Float32Array` complex grids for the CPU Kelvin wake solver.

### Geometry & Sailplans (`src/geometry/`)
- `src/geometry/mesh.ts` — `HullMesh` representation (positions, normals, indices, triangle areas, edge manifold topology, dihedral sharp-edge tagging `> 42°` default, `smoothNeighbors` 1-ring array with sharp edges masked out), watertight validator (`validateWatertightMesh`), mesh merging (`mergeHullMeshes`, `mergeHullMeshesWithRanges`), and live 3D single/multi-rudder articulation (`applyRudderDeflection`, `applyRuddersDeflection`, optional `hingeY`).
- `src/geometry/hullPresets.ts` — Exported mirror-symmetric lofting (`loftClosedRings`), NACA 0012 foil generator (`generateNaca0012FoilMesh`), analytical validation box (`generateBoxMesh`), and the 4 vessel presets (`frigate`, `cutter`, `sloop`, `wigley`) with default `MassItem[]` payloads and `RudderArticulation` metadata.
- `src/geometry/rigGeometry.ts` — Legacy/helper procedural mast & spar cylinder builders used by the rig system.
- `src/geometry/sailplan.ts` — Parametric 3D sailplan definitions & articulated spar builders for the 4 presets (`frigate`, `cutter`, `sloop`, `none`) plus generalized data-driven `SailAttachmentSpec` (supporting 8 sail kinds: `square`, `main`, `jib`, `gaff`, `lateen`, `sprit`, `junk`, `spinnaker`), isometric 3D luff-axis rotation (`rotAroundAxis3D`, `luffRotAngleForAzimuth`, plus `rotAroundAxisZ`), yaw-invariant mast-base boom vang (`computeBoomVangCable`), exported `appendTaperedSpar()`, discrete 4-notch reefing/dousing helpers (`SAIL_REEF_NOTCHES`, `SAIL_REEF_DOUSED_THRESHOLD`, `getRawSailReefFrac`, `isSailDoused`, `snapReefToNotch`), and optional global/per-group/per-sail trim channels (`vangFrac`, `jibCarFrac`, `groupAnglesDeg`, `groupReefFrac`, `sailReefFrac`, `groupVangFrac`, `groupJibCarFrac`); `buildSailMesh()` builds a 2:1 nested fine-cloth / coarse-VLM mesh with full `SailClothTopology` (omitting cloth/panels/cables for doused sails while keeping 1-to-1 `sailRanges` indexing, 8-color graph-colored CST continuum triangles with intrinsic broadseamed & twisted rest metric, bilateral headboards on triangular `main`/`jib`, 6-color boltrope/batten/bending/race-free unilateral LRA constraints, unilateral running-rigging cables, arbitrary edge spar tracks, corner hardware masses, and mast/bowsprit collision capsules); `buildSpars()` dynamically tracks live deformed boom/gaff/sprit corners while preserving full unreefed spar lengths; `computeAutoSailTrim()` computes attached trim, vang, and fairlead car targets from `awaRad`.

### Shipyard Vessel Designer (`src/designer/`, `designer.html`)
See **[SHIP_DESIGNER.md](./SHIP_DESIGNER.md)** for full details:
- `src/designer/vesselBlueprint.ts` — Serializable `VesselBlueprint` (`version: 1`) JSON schema, `StayBlueprint` standing-rigging schema, composable rigging fields (`luffMount`, `sailCut`, `headSpar`, `clewLead`), & hull material specs.
- `src/designer/hullBuilder.ts` — Parametric hull builders (`classic`, `wigley`, `hardChine`), multihull layouts (`monohull`, `catamaran`, `trimaran`), guaranteed-non-intersecting keel/rudder placement, design waterline volume & CLR estimator, and geometry-derived mass/ballast builder.
- `src/designer/rigBuilder.ts` — Composable arbitrary-mast, bowsprit & standing-stay builder, unified composable fore-and-aft + 7 spar/running-rigging sail category compiler (`Bermudan`, `Staysail`, `Gaff` w/ Sprit, `Square`, `Lateen`, `Junk`, `Spinnaker`), constant-length rigid spar enforcement across reefing/dousing (`evalSparSegments`), adaptive GPU mesh budget allocator, geometry-derived rig mass/windage & CE calculation, drag-and-drop channel ordering sync, and generalized multi-group Auto-Trim.
- `src/designer/payloadGeometry.ts` — 3D shaded naval cannon & strapped cargo crate mesh builder (`buildPayloadVisualMesh`, `resolveCannonPlacements`) and through-hull X-ray cargo hold / above-deck hatch locator overlay builder (`buildPayloadIndicatorLines`).
- `src/designer/starterTemplates.ts` — 8 starter vessel blueprints (Sloop, Cherubini 48 Staysail Schooner, Twin-Mast Brig, Lateen Caravel, Chinese Junk Schooner, Spritsail Barge, Twin-Mast Catamaran, Blank Hull).
- `src/designer/designerUi.ts` / `src/designer/designer.css` / `src/designer/designerMain.ts` — Interactive two-mode Design Mode (studio VAB, 5-tab `Hull & Keel` · `Masts & Stays` · `Sails` · `Running Rigging` · `Cargo & Guns` workbench + live Naval Inspector) ↔ Sea Trials Mode (defaulting to `WASM 4T`/`1T` C++ Highway SIMD128 with zero GPU compute dispatches, switchable to `GPU (WGSL)` & `CPU Ref`; Left `SAILBOAT CONTROLS` with unified per-sail control boxes & discrete 4-notch `Full`/`1st Reef`/`2nd Reef`/`Doused` reefing; Right telemetry, $GZ(\phi)$, environment, visualization, solvers, 5-solver parity & ballast).

### Physics Solvers (`src/physics/`)
- `src/physics/mass.ts` — Arbitrary 3D cuboid mass item composition (`computeMassProperties`) via parallel-axis theorem into total mass, `cgLocal`, `inertiaBody`, and `invInertiaBody`.
- `src/physics/rigidBody.ts` — `RigidBodyState`, `stepRigidBody` (exact symplectic Euler for unit tests), `stepRigidBodyStabilized` (production coupled-solver integrator with opposing-damping overshoot protection, acceleration/speed caps, and finite guards), `remapStateForNewMassProps`, `isFiniteVec3`, `isFiniteRigidBody`.
- `src/physics/waterSurface.ts` — 4-component linear Airy deep-water ambient ocean swell (`evalWaterHeight`, `evalWaterVelocity`).
- `src/physics/stability.ts` — Quasi-static naval stability analyzer (`computeStabilityCurve`) computing equilibrium sinkage `z`, metacentric height $GM_0$, max righting arm $GZ_{\max}$, vanishing angle (AVS, scanned up to `160°`), and $GZ(\phi)$ curve.
- `src/physics/hydrostaticsCpu.ts` / `hydrostatics.wgsl` / `hydrostaticsGpu.ts` — Exact waterplane-clipped-triangle 3D hydrostatic pressure & buoyancy centroid integration, ITTC-57 viscous friction (`computeITTC57FrictionCoeff`) decomposed into longitudinal vs. cross-flow bilge-eddy damping, longitudinal vs. cross-flow normal form damping, and zero-copy 3-depth-band Kelvin wake pressure gather. Exposes `triMetricsBuffer` (`vec4(subFrac, meanPressurePa, wettedArea, dragMag)` per triangle) and `uploadCpuTriMetrics()` for thin WASM/CPU-to-renderer uploads.
- `src/physics/kelvinWakeCpu.ts` / `kelvinWake.wgsl` / `kelvinWakeGpu.ts` — `128×128` 2D spectral deep-water Kelvin wake solver. Scatters hull triangle volume fluxes into 3 depth bands (via clamped `i32` fixed-point atomics on GPU), executes in-workgroup 128-point radix-2 FFTs, steps exact deep-water dispersion ($\omega = \sqrt{g|k|}$), applies ship-centered toroidal sponge absorption, and writes physical depth-attenuated elevations into `etaBandsBuffer` (`vec4(band0, band1, band2, surface)`), plus `uploadBandsPacked()` for zero-compute WASM wake rendering.
- `src/physics/panelHydroCpu.ts` / `panelHydro.wgsl` / `panelHydroGpu.ts` — Unified 3D Morino Source–Doublet Panel Method with free-surface mirror image across `z = waterZ`, automatic vertical trailing-edge Kutta wake detection & doublet folding, exact d'Alembert / Trefftz-plane longitudinal potential drag projection, bow-stagnation-guarded sharp-edge cross-flow separation drag (for timber bar keels and chines), and Diagonal-Preconditioned BiCGSTAB (CPU & GPU). Exposes zero-copy `triCpBuffer` (`f32` per mesh triangle).
- `src/physics/aeroVlmCpu.ts` / `aeroVlm.wgsl` / `aeroVlmGpu.ts` — Unsteady 3D Vortex-Ring Lattice (UVLM) with sea-surface mirror image across `z = 0`, 2:1 nested curved cloth collocation points & damped cloth velocity RHS, convecting Free Vortex Wake (`SailFreeWakeManager`, up to 384 discrete trailing rings + 3D wake ribbons + Wagner lift ramp), power-law wind shear ($\alpha = 0.14$), multi-mast downwind wind shadow, GPU/CPU Preconditioned BiCGSTAB, Kutta–Joukowski force with local induced velocity (exact 3D induced drag), Kirchhoff post-stall & downwind bluff-body separation blend (`Cd_90 = 1.38`), cloth skin friction (`Cf = 0.014`), and mast/spar parasitic windage. Exports zero-copy `panelCpBuffer` (`f32` per sail panel) and per-panel 3D aero forces (`panelForces`) for two-way cloth FSI.
- `src/physics/sailClothCpu.ts` / `sailCloth.wgsl` / `sailClothGpu.ts` — Paired CPU & WGSL GPU 10-substep XPBD deformable sailcloth solver (`7` storage buffers). Solves 8-color unilateral tension-only CST continuum membrane constraints (intrinsic 3D broadseamed rest metric, zero hardcoded tack camber), 6-color distance constraints (boltropes, headboards, battens, 2-hop bending, race-free unilateral LRA tethers), unilateral running-rigging cables (sheets, tacks, topping lifts, peak halyards, mast-base boom vangs, gaff vangs) + bilateral booms/gaffs + gaff head tracks, mast/bowsprit collision capsules, Robin added-mass + implicit normal aero-damping stabilization, and zero-atomic 4-quadrant area-weighted normal recomputation.
- `src/physics/wasmPhysics.ts` — TypeScript wrapper (`WasmPhysicsRuntime` + `WasmVesselEngine`) around the Emscripten WASM SIMD128 bundles (`public/wasm/windsim_physics_{st,mt}.{mjs,wasm}`): auto-selects 4-worker Pthreads when `window.crossOriginIsolated` (registering `public/coi-serviceworker.js` automatically on static hosts like GitHub Pages, with seamless 1T SIMD128 fallback), uses persistent linear-memory staging buffers, and copies output arrays (`triCp`, `panelCp`, `triMetrics`, `wakeBands`, cloth positions/normals) into non-shared JS `Float32Array`s safe for WebGPU `queue.writeBuffer`.

### Portable Native C++17 / Google Highway & WASM Core (`native/`, `public/`, `scripts/`, `bench/`)
See **[NATIVE_PHYSICS_PLAN.md](./NATIVE_PHYSICS_PLAN.md)** for full details:
- `native/core/` — Portable math (`math.hpp`), Google Highway multi-target SIMD kernels (`simd_math.hpp`), browser-safe futex/OpenMP `ParallelRuntime` (`thread_pool.hpp`), mesh/water/rigid-body structs (`mesh.hpp`, `water_surface.hpp`, `rigid_body.hpp`), and blocked-4 Highway BiCGSTAB (`bicgstab.hpp`).
- `native/solvers/` — Full C++17 + Highway SIMD implementations of all 5 solvers (`hydrostatics.{hpp,cpp}`, `kelvin_wake.{hpp,cpp}`, `panel_hydro.{hpp,cpp}` with no 1,600-panel cap, `aero_vlm.{hpp,cpp}`, `sail_cloth.{hpp,cpp}`).
- `native/bindings/wasm_api.cpp` & `native/CMakeLists.txt` — Zero-copy `ws_*` C ABI with persistent staging buffers + dual CMake native (`HWY_DYNAMIC_DISPATCH`) & Emscripten build configuration.
- `scripts/build-wasm.ps1`, `public/wasm/windsim_physics_{st,mt}.{mjs,wasm}`, `public/coi-serviceworker.js`, `bench/profileSailboatWasm.ts` — Build script, checked-in dual ST/4T WASM bundles, static-host COOP/COEP service worker, and WASM 1T/4T profiler (`npm run bench:wasm`).

### Rendering, UI & Entrypoint (`src/render/`, `src/ui/`, `src/`)
- `src/render/orbitCamera.ts` — Z-up orbit camera with vessel-length auto-framing.
- `src/render/shaders.wgsl` — 7 render pipelines sharing a single `SceneUniforms` + 4 zero-copy storage buffers (`triMetrics`, `wakeEtaBands`, `triCp`, `sailPanelCp`):
  1. `vsHull` / `fsHull` — Natural wood/dark hull, `Hydro P` pressure heatmap, `Aero+Hydro Cp` (`vizMode == 3`), `Wet+Wire` submergence + barycentric wireframe.
  2. `vsRig` / `fsRig` — Shaded masts, booms, yards, and spars.
  3. `vsSail` / `fsSail` — Double-sided cloth shader (back-face normal flip via `@builtin(front_facing)`) supporting Natural stitched canvas (`vizMode != 3`) and Aero $\Delta C_p$ (`vizMode == 3`).
  4. `vsWater` / `fsWater` — Ship-centered displaced ocean grid combining ambient 4-wave swell + zero-copy `wakeEtaBands.w` Kelvin wake elevation + Fresnel sky reflection / optional wake heatmap.
  5. `vsLines` / `fsLines` — 3D vector & debug lines (CG/CB axes, buoyancy/hydro/aero forces, True Wind sky-blue, Apparent Wind gold, Sail Force emerald-green, 3D Kutta wake ribbons, mass boxes, sharp edges).
  6. `vsPayload` / `fsPayload` — Vertex-colored 3D shaded naval cannons and cargo crate clusters.
  7. `vsLines` / `fsXrayLines` — Depth-untested translucent X-ray line overlay for through-hull cargo hold & deck hatch indicators.
- `src/render/webgpuRenderer.ts` — Raw WebGPU context/device setup (`device.onuncapturederror` + `getCompilationInfo()` error reporting), 4× MSAA + `depth24plus`, dynamic vertex buffer updates for articulated rudders, trimmed sails/spars, and 3D payload meshes (`updatePayloadMesh`), plus optional Design Mode hooks (`hideWater`, `customLines`, `xrayLines`, `clearColor`, `cameraFollowHull`, `showRiggingLines`).
- `src/ui/hud.ts` — Two-column glassmorphic HUD for `index.html` (vessel presets, Shipyard Designer navigation link, sailing/towing/helm controls, 3-way `GPU / WASM / CPU` backend selector & 5-solver parity panel, visualization toggles, sea state, telemetry grid, live Canvas 2D $GZ(\phi)$ curve with dynamic heel marker, interactive mass/ballast/cargo editor).
- `src/main.ts` — Application bootstrap, fixed-cap simulation loop (`frame()`), auto-trim slew, rudder keyboard handler, `gpu` / `wasm` / `cpu` backend execution, 5-solver parity runner, and finite-state guards.

---

## 4. Per-Frame Execution & Zero-Copy GPU Dataflow

In `GPU Compute (WGSL)` mode (`src/main.ts`), each animation frame runs:

1. **Auto-Trim, Leeward Tack & Geometry Sync:** In `mode === 'sail'`, `autoTrim` slews `yardBraceDeg`, `mainSheetDeg`, `jibSheetDeg`, `vangFrac`, and `jibCarFrac` toward `computeAutoSailTrim(awaRad)`. In manual mode, `camberSign` tracks the active leeward side with ±5° hysteresis around head-to-wind so unsigned `Main Sheet (Max Boom)` and `Jib Sheet (Ease)` sliders always trim the active leeward sheet without windward snaps (even at `0°`). When `clothFsiEnabled`, pin targets and dynamic rigging cables update every frame while `reefing` changes rebuild the cloth topology cleanly.
2. **3D Hull BEM (`panelGPU.solve`)** — 1× per frame:
   - Lightweight CPU pass filters submerged triangles (`MAX_PANELS = 1600`), classifies sharp edges into Kutta trailing edges (`MAX_KUTTA = 128`) vs. cross-flow separation edges, and evaluates sharp-edge separation forces.
   - GPU computes `N×N` Morino matrix + Kutta wake folding → GPU Preconditioned BiCGSTAB → surface gradient & Bernoulli pressure (`triCpBuffer` zero-copy on GPU) + workgroup potential force/torque reduction; CPU readback adds exact d'Alembert / Trefftz-plane longitudinal induced-drag projection and combines separation forces.
3. **Two-Way Coupled 3D Sail UVLM + XPBD Cloth FSI (`aeroGPU.solve` + `clothGPU.step`)** — 1× per frame (when `mode === 'sail'`):
   - `buildVlmPanelGeometries()` extracts spanwise-filtered 3/4-chord curved cloth collocation points/normals and damped cloth velocity `vCloth` from the 2:1 fine cloth mesh (`MAX_PANELS = 256`), while `SailFreeWakeManager` convects and sheds up to 384 trailing wake rings.
   - GPU UVLM computes multi-mast wind shadow + free-wake induced RHS → `N×N` Biot–Savart matrix → GPU Preconditioned BiCGSTAB → Kutta–Joukowski + Kirchhoff stall blend → writes **`panelCpBuffer`** directly on GPU and outputs per-panel 3D forces (`panelForces`).
   - `distributeAeroForcesToCloth()` maps coarse-panel 3D forces conservatively onto the 2:1 fine cloth vertices (routing the radial lever-arm load path into boom clew / gaff peak / jib clew while conserving 100% of total force); `clothGPU.step()` runs 10 XPBD substeps in a single command encoder (Robin added-mass + scale-separated implicit normal aero-damping, 8-color unilateral CST membrane, 6-color boltrope/batten/LRA constraints, two-way momentum-conserving spar tracks, 2-pass substep-interpolated rigging cables, mast/bowsprit collisions, zero-atomic normals) and updates live deformed sail & dynamic boom/gaff buffers.
4. **2 Physics Substeps (`substeps = 2` on GPU, `1` on CPU):**
   - **Kelvin Wake (`wakeGPU.step`)**: Scatters hull normal fluxes → 2D FFT → spectral dispersion → inverse FFT → ship-centered sponge → writes **`etaBandsBuffer`** directly on GPU.
   - **Hydrostatics + Wake Gather + ITTC-57 (`hydroGPU.compute`)**: Reads **`etaBandsBuffer`** zero-copy, integrates exact clipped triangles, writes **`triMetricsBuffer`** directly on GPU + reduces world force/torque.
   - **6-DOF Integration (`stepRigidBodyStabilized`)**: Validates all solver vectors are finite, sums forces/torques, applies explicit-damping overshoot protection, and steps `bodyState`.
5. **Render (`renderer.render`)**: Reads `triMetricsBuffer`, `etaBandsBuffer`, `triCpBuffer`, and `panelCpBuffer` zero-copy in `shaders.wgsl`.

In **`WASM (C++ Highway)` mode** (default in Shipyard `designer.html`, selectable in `index.html`), all 5 solvers execute inside the C++17 + Highway WASM SIMD128 linear memory with zero-copy internal coupling (`AeroVlmHwy -> SailClothHwy` and `KelvinWakeHwy -> HydrostaticsHwy`, running `2` inner substeps per frame just like GPU mode), and a thin `< 0.15 ms` JS-to-GPU upload (`uploadCpuTriMetrics`, `uploadBandsPacked`, `uploadTriCp`, `uploadPanelCp`, deformed sail/rudder buffers) feeds `renderer.render` with **zero WebGPU compute dispatches**.

---

## 5. Two-Way Coupled Aeroelastic Sail & Calibrated Hull Method (M5)

### 5.1 2:1 Nested Cloth / UVLM Mesh & Continuum XPBD Formulation
To capture realistic broadseamed camber, luffing, wrinkling, sheet-controlled twist, and dynamic tacking without excessive VLM matrix cost, each sail is built on a **2:1 nested mesh** (`clothSubdiv = 2` in `src/geometry/sailplan.ts`): every coarse UVLM aerodynamic quad spans a `2×2` block of fine cloth quads (9 cloth nodes per aerodynamic panel).

- **Unilateral Tension-Only CST Membrane (8 Graph Colors):** Each fine triangle precomputes its **intrinsic 3D broadseamed rest metric** $D_m^{-1}$ in its designed curved tangent plane. Warp stretch ($C_u = \|\mathbf{f}_1\| - 1 > 0$) and weft stretch ($C_v = \|\mathbf{f}_2\| - 1 > 0$) are strictly **unilateral** (tension-only) so sails compress and wrinkle smoothly when luffing and invert symmetrically across tacks purely under wind load with **zero hardcoded `camberSign`**. Woven bias shear ($C_s = \mathbf{f}_1 \cdot \mathbf{f}_2$) uses softer compliance and disables cleanly when triangles fold ($\|\mathbf{f}\| \le 0.65$). Checkerboard 8-color partitioning makes all CST passes 100% vertex-disjoint and race-free on GPU.
- **Boltropes, Tip-Boards, Battens, Bending & Unilateral LRA Tethers (6 Graph Colors):** Colors `0–3` enforce tension-only perimeter boltropes (`1.2e-6`, tighter `7.5e-7` along leeches), bilateral composite tip-boards (`headboardEdge = 'head' | 'foot' | 'both'`, `2.0e-5` 2-hop + bilateral tip edge) on standard and full-span bent-leech `highClew` triangles, stiff bilateral 2-hop battens (`3e-5`), and soft unilateral 2-hop canvas crease resistance (`1.6e-3`, skipping the single vertical 2-hop span across a mid-leech clew apex). Colors `4–5` add strictly unilateral, race-free **Long-Range Attachment (LRA)** tethers from pinned mast/forestay/yard edges (`1.002–1.004×` along leeches—split disjointly between `luffFoot → lower leech` and `luffHead → upper leech + clew` on `highClew` sails—and `1.008–1.015×` chordwise/head), eliminating multi-vertex XPBD chain sag and runaway leech twist without impeding luffing or tacking inversion.
- **Two-Way Spar Tracks & Substep-Interpolated Running Rigging:**
  - Intermediate cloth nodes along the gaff head (rigidly lashed, `looseMaxSag = 0`) and mainsail foot (loose-foot shelf camber `6.5%` of foot length) project via **momentum-conserving 3-node XPBD** ($w_{\text{eff}} = w_v + (1-t)^2 w_s + t^2 w_e$), applying exact equal-and-opposite Newton's 3rd-law impulse into the boom clew and gaff peak (`endVert`).
  - Immediately afterward, **2 micro-passes** per substep solve unilateral sheets, tacks, topping lifts, peak halyards, mast-base boom vangs, and gaff vangs alongside bilateral rigid booms and gaffs (`compliance = 2e-7..1.5e-6`).
  - **Asymmetric Winch Slew + Linear Substep Interpolation:** Easing out a sheet (`targetRestLen >= prevRestLen`) releases rope length **immediately** so wind swings the boom out right against the sheet stop; hauling in (`targetRestLen < prevRestLen`) limits haul rate to physical winch speeds (`4.8–7.5 m/s` on sheets, `1.8 m/s` on 4:1-leverage vertical gaff vangs) and interpolates `curRestLen = mix(startLen, restLen, (sub+1)/substeps)` across all 10 substeps to eliminate single-substep teleport jerks and overshoot past `0°`.
  - **Isometric 3D Luff Rotation, Boom Vang & Fore-Aft Jib Fairlead Car:** Fore-and-aft corners and rigging targets rotate around the true 3D luff axis (`tack → head`) via `rotAroundAxis3D()` + `luffRotAngleForAzimuth()`, keeping head-to-clew leech length strictly invariant across all sheet angles and preventing slanted-forestay / raked-mast rest-mesh over-stretch. Bermudan mainsails add a yaw-invariant unilateral **Boom Vang / Kicker** cable (`computeBoomVangCable`, rendered diagonally onto `34%` boom span) anchored on the luff axis at the mast base to control boom elevation and leech twist independently of mainsheet ease. Jib/genoa fairleads slide fore/aft via `jibCarFrac` (forward pulls steeper down to tighten the leech and reduce twist; aft opens twist) with a `camberSign` tie-break at `0°` and monotonic minimum-angle floor; gaff vang rest length uses symmetric `|phi| + twistRad`.
- **Conservative Load-Path Routing & Scale-Separated Robin FSI Damping:**
  - `distributeAeroForcesToCloth()` lumps each VLM panel's 3D force onto its 9 cloth nodes via exact bilinear FE weights (`sum = 1.0`), routing a chordwise lever-arm fraction ($0.48\,u_p$, ~24% of sail force) directly into the rigged boom clew / gaff peak / jib clew while subtracting the identical amount locally (100% total force conserved). This mimics acoustic membrane tension transfer (~1,500 m/s in real Dacron/canvas) without 10-substep Gauss-Seidel boom lag.
  - Because sailcloth mass per unit area is much smaller than the entrained air mass ($m_{\text{air}} \gg m_{\text{cloth}}$), `predictPass` uses anisotropic **Robin air added mass** ($m_n = m_{\text{cloth}} + m_{\text{add}}$) and **implicit normal velocity damping** $v_n^{k+1} = (v_n^k + \frac{\Delta t}{m_n} f_n) / (1 + \frac{\Delta t}{m_n} d_n)$. Thin interior cloth keeps strong flutter damping (`1.65 ρ vApp A`) for rock-solid 35 kn gale stability, while rigged clew/peak hardware uses lighter added mass and sail-area-proportional critical damping so booms swing briskly to taut sheet stops (`~0.5 s` at 16 kn) without cable-stop ringing.
  - Mast and bowsprit collision capsules project cloth outside solid spars, and `computeNormalsPass` recomputes smooth area-weighted normals via a zero-atomic 4-quadrant structured-grid gather.

### 5.2 Unsteady Free-Wake 3D UVLM Coupling
- **Curved Cloth Geometry Extraction (`buildVlmPanelGeometries`):** Each coarse VLM panel extracts its 3/4-chord collocation point and normal from the live deformed 2:1 cloth mesh using a spanwise-filtered aft slope blended with the coarse chord (`0.45 cCoarse + 0.55 cAft`) — preserving real camber and twist while suppressing grid-scale checkerboard cloth-VLM flutter.
- **Convecting Free Vortex Wake (`SailFreeWakeManager`):** Every frame, trailing-edge circulations $\Gamma_{\text{TE}}$ shed discrete wake vortex rings (5 convecting rows with the aft-most row extended by `wakeLen = 80 m` for far-wake closure, up to `MAX_WAKE_RINGS = 384`) advected in world space by local true wind (trailing along apparent wind $\mathbf{v}_{\text{true}} - \mathbf{v}_{\text{boat}}$ relative to the moving vessel). Wake-induced downwash enters the VLM RHS directly, capturing jib–main slot interaction, multi-mast wake, the unsteady **Wagner starting-vortex lift ramp**, and live 3D wake ribbons.
- **Damped Unsteady Cloth Velocity & Square-Sail Reversal:** Cloth velocity enters the VLM RHS damped (`0.25 vCloth`, capped at `0.30 |vRel|`) to avoid 1-frame-lagged explicit negative damping, while square sails automatically reverse chord/wake direction whenever `awaRad < -0.05` so cloth vertices never swap during tacking.
- **Inter-Sail Vatistas ($n = 2$) Core & Short-Range Coincident-Panel Guard:** Between *distinct* sails (`sailIndex_j !== sailIndex_i`), `biotSavartSegment` applies a length-independent Vatistas ($n = 2$) physical vortex core ($r_{\text{phys}} = 0.14\text{ m}$, error $\propto (r_{\text{phys}}/d_\perp)^4$, retaining `> 99.8%` accuracy at `0.6 m` Genoa–Main slots and unaffected by `80 m` steady wake legs), paired with a strictly `< 0.12 m` diagonal Tikhonov shift (`A[i,i] *= 1 + 0.18 * prox^2`) in `assembleVlmMatrix` to regularize stacked/overlapping sails without altering any non-overlapping rig.

### 5.3 Calibrated Hull Hydrodynamic Resistance
- **Longitudinal vs. Cross-Flow Viscous/Form Split (`hydrostaticsCpu.ts` / `hydrostatics.wgsl`):** Tangential velocity decomposes into fore-and-aft (`vtFwd`) vs. cross/roll/heave (`vtCross`) so pure ITTC-57 turbulent skin friction acts along `vtFwd` while linear bilge-eddy damping (`cLinTangent`) stays confined to `vtCross` (preserving 100% of roll damping while removing artificial straight-ahead drag). Normal velocity splits identically so `longitudinalFormScale` acts cleanly on streaming drag without softening heave/roll/leeway damping.
- **Exact d'Alembert / Trefftz-Plane Longitudinal BEM Drag (`panelHydroCpu.ts` / `panelHydroGpu.ts`):** Along the flow axis, coarse-mesh numerical transom pressure integration is projected onto exact Trefftz-plane induced drag (`0.00 kN` potential drag straight ahead at zero leeway across all 4 hulls) while retaining 100% of 3D foil lift, rudder yaw torque, and sharp-edge bar-keel cross-flow separation (with bow-stem stagnation and downstream-transom edge guards).

---

## 6. Critical Engineering Invariants & Hard-Won Pitfalls

**Do not violate these invariants when modifying shaders, meshes, or solvers:**

1. **WebGPU 8-Storage-Buffer Per-Stage Limit:**
   - Default `adapter.requestDevice()` limits `maxStorageBuffersPerShaderStage = 8`.
   - Every compute shader (`hydrostatics.wgsl` = 5 storage buffers, `panelHydro.wgsl` = 6 storage buffers, `PANEL_FORCE_WGSL` = 4 storage buffers, `sailCloth.wgsl` = 7 storage buffers, `aeroVlm.wgsl` = 8 storage buffers, `kelvinWake.wgsl` = 8 storage buffers) MUST stay $\le 8$. Both BiCGSTAB shaders achieve this by packing all length-`N` solver vectors into a single contiguous `workVecs` buffer (`V_STRIDE = 1600` for BEM, `256` for VLM).
2. **WGSL Reserved Keywords:**
   - `half`, `filter`, `target`, `active`, etc. are WGSL reserved keywords (§15.2) and silently invalidate shader modules if used as identifiers. Always keep `device.onuncapturederror` and `shaderModule.getCompilationInfo()` wired.
3. **WGSL Uniformity Around `workgroupBarrier()`:**
   - Never `return;` early based on a `storage` buffer value (like `scalars.iterFlag < -0.5`) before calling `workgroupBarrier()` in reduction kernels (`bicgReduceAlpha`, `bicgReduceOmega`, `bicgReduceRho`). Guard the accumulation loop and final `l == 0u` scalar write instead so all threads reach every barrier uniformly.
4. **GPU BiCGSTAB Convergence Freeze & `float32` Safety:**
   - Fixed-iteration GPU BiCGSTAB without an early-convergence freeze (`iterFlag = -1.0` once `||r||^2 <= tolSq` or `|denom| <= 1e-12 * max(1, |num|)`) will divide `float32` rounding noise after iteration ~5 and explode to `NaN`, poisoning warm-start buffers.
   - Never use `select(0.0, num / den, cond)` for divisions in WGSL because `select` evaluates both operands eagerly; use explicit `if` statements.
5. **Strict Port–Starboard Mesh Symmetry & Non-Intersecting Appendages:**
   - `loftClosedRings` in `hullPresets.ts` mirrors quad triangulation diagonals across `y = 0` (`j < halfRing` vs. `j >= halfRing`). Breaking this introduces spurious non-zero yaw torque in 3D BEM at `0°` rudder/leeway.
   - Appendage sub-meshes (rudder, fin keel, bulb) must remain cleanly outside the closed canoe hull (e.g. `sloopRudder.zTop = -0.54`, `sloopFin.zTop = -0.65`) so BEM collocation points never fall inside the hull volume.
6. **Serialized Async GPU Readbacks (`mapAsync`):**
   - `HydrostaticsGPU`, `PanelHydroGPU`, `AeroVlmGPU`, and `SailClothGPU` each serialize `compute()`/`solve()`/`step()` through an internal promise chain (`computeQueue` / `solveQueue` / `stepQueue`) so on-demand parity checks cannot race with the `requestAnimationFrame` loop on the same `MAP_READ` buffers.
7. **Kelvin Wake Fixed-Point Atomic Clamping & Spectral Filter:**
   - `splatBand` in `kelvinWake.wgsl` clamps flux density to `[-30, 30]` before scaling by `FIXED_SCALE = 16384.0` to prevent `i32` `atomicAdd` overflow/sign-wrap during violent impacts.
   - Apply the high-wavenumber cosine `kFilter` only on scatter injection and depth-band gather (never repeatedly to `etaHat`/`phiHat` each step, or energy decays artificially).
8. **Explicit-Damping Stability (`stepRigidBodyStabilized`):**
   - Because 3D BEM and 3D VLM are solved once per frame and applied across 2 substeps, quadratic opposing drag/roll torques on lightweight hulls (e.g. Fin-Keel Sloop in 35 kn gales) can overshoot in raw explicit Euler. `stepRigidBodyStabilized` caps single-step opposing velocity/omega reversal at `75%` and clamps unphysical accelerations (`6g` / `12 rad/s²`), staying 100% transparent during normal sailing.

---

## 7. Verified Test & Parity Baselines

### Unit Tests (`npm test` — 11 suites, 59/59 passing: 30 sailing + 14 designer + 7 WASM ST/MT + 8 NWP)
| Test File | Verified Physics & Regressions |
| :--- | :--- |
| `tests/math.test.ts` (2) | Quaternion Euler round-trips, rotation composition, matrix inversion. |
| `tests/mass.test.ts` (3) | Parallel-axis inertia tensor, CG shift, rigid-body momentum integration. |
| `tests/hull.test.ts` (2) | Watertight closed-manifold validation & positive volume across all 4 vessel presets. |
| `tests/hydrostatics.test.ts` (5) | Exact Archimedes buoyancy, metacentric height $GM_0$ & $GZ(\phi)$ analytical box match, realistic stability across Frigate/Cutter/Sloop, listing when unloading port cannons & adding upper-deck weight. |
| `tests/kelvinWake.test.ts` (3) | 2D FFT Parseval energy conservation & round-trip, free-wave deep-water dispersion ($\omega = \sqrt{gk}$), Wigley parabolic hull wave resistance hull-speed surge (`> 6×` from $Fr = 0.28$ to $0.45$), bow-up dynamic trim torque, and quantitative match within `[0.75, 1.25]` of exact 1898 Michell analytical integral at $Fr = 0.45$ with zero tuning factors. |
| `tests/panelHydro.test.ts` (4) | Sphere analytical $C_p = 1 - \frac{9}{4}\sin^2\theta$ & near-zero d'Alembert force, finite-span NACA 0012 lifting-line lift slope & induced drag, near-zero `0°` rudder yaw bias and symmetric opposite yaw torque at `±15°`, Fin-Keel vs. Full-Keel vs. Bar-Keel leeway physics. |
| `tests/aeroVlm.test.ts` (5) | AR=6 flat wing lifting-line lift & quadratic induced drag, Frigate dead-downwind bluff drag & multi-mast wind shadow, Sloop vs. Cutter vs. Frigate upwind/downwind sailing polars & reefing, 35-knot gale + 75° knockdown + swell 6-DOF finite stability regression test, and Vatistas ($n=2$, `0.14 m`) inter-sail slot accuracy (`>99.5%` at `0.6 m` on `80 m` wake) + `1 cm` overlapping-sail stability with zero $\pm\Gamma$ checkerboard flips. |
| `tests/sailClothFsi.test.ts` (6) | Exact d'Alembert zero straight-ahead BEM potential drag & physical ITTC-57 hull resistance; near-inextensible CST membrane strain & taut sheet tension; dynamic boom/jib/sailcloth camber inversion across a tack with zero hardcoded `camberSign`; convecting UVLM free vortex wake ribbons & Wagner lift ramp; 36 m Frigate exceeding 10 knots (`~12 kn` equilibrium) in 35 kn beam wind under full coupled Cloth + UVLM FSI; Cutter 16 kn brisk taut mainsheet/jib-sheet tracking with zero haul-in overshoot. |
| `tests/designer.test.ts` (14) | Shipyard watertightness & positive seaworthy stability ($GM_0 > 0.8\text{ m}$, AVS $> 85^\circ$) across all 8 starter templates and 3 hull families × 3 multihull layouts; symmetric twin catamaran rudder BEM yaw torque (`A3`+`A4`); coupled UVLM + XPBD Cloth FSI stability across all 8 sail archetypes (`A12`); independent multi-group yard bracing yaw torque (`A18`); 16+ sail adaptive GPU budget allocation (`A21`) and geometry-derived mast mass stability penalty (`A19`); `0°` tack continuity on port and starboard tacks across jib/spinnaker/lateen/junk/gaff/sprit; exact slanted-forestay / raked-mast leech isometry, designed upper twist (`twistDeg`), yaw-invariant Boom Vang / Kicker boom drop & twist reduction, and Jib Fairlead Car twist control; Cherubini 48 Staysail Schooner composable rigs (`boomed_staysail`, full-span bent-leech & pure-inverted `highClew` `topmast_staysail` with full-height UVLM wake ribbons and race-free Color 4/5 LRA, and sparless `fisherman_staysail` with independent `fisherman_sheet` & `fisherman_halyard` trim channels); individual per-sail reefing & 4 discrete reef notches (`Full`, `First Reef`, `Second Reef`, `Doused`) with clean cloth/panel/cable removal; `< 1e-3 m` constant spar length invariance across reefing & dousing for all 6 sparred sail types; 7 spar/rigging sail category creation & Mast/Stay mount targeting; drag-and-drop control channel reordering; and 3D naval cannon & X-ray cargo indicator geometry. |
| `tests/wasmPhysics.test.ts` (7) | End-to-end C++17/Highway WASM SIMD128 parity vs. TypeScript CPU reference across all 5 solvers: Hydrostatics + `triMetrics`, 2D `128×128` Kelvin Wake + Wigley wave drag, 3D Hull BEM (Cutter, Frigate, Sloop, and 1,691-panel Ocean Catamaran), 3D Sail UVLM (Frigate port/starboard tack flip + Cherubini 48 Staysail Schooner), 10-substep XPBD Sail Cloth (including `reset()` topology-preservation regression), 25-frame coupled 5-solver Sea Trials trajectory, and 1T ST vs. 4T Pthreads MT determinism parity. |
| `tests/nwp.test.ts` (8) | Cubed-sphere global NWP hydrostatic primitive equations, lake-at-rest, Williamson Case 2 rotation, moist trades/ITCZ/CAPE/diurnal cycle, storm ocean mixed-layer deepening & tropical wave warm core, procedural global landmass spread / ocean-island / aquaplanet generator checks, and conservation checks. |

### Live WASM 4T SIMD128 & WebGPU Benchmarks (0 Console / WGSL / WebGPU / WASM Errors)
- **Shipyard `WASM 4T` Pthreads Sea Trials (`designer.html`, 60 FPS, zero GPU compute dispatches, live 5-solver parity):**
  - **Twin-Mast Ocean Catamaran** (`1,691` BEM panels, `56` UVLM, `270` cloth verts): `11.2–12.1 ms/tick` (`~85 FPS` budget; `11.83 ms` in `npm run bench:wasm`) — **Hydro** `9.2e-9%`, **Wake** `1.8e-5%`, **BEM** `0.020%`, **UVLM** `0.00013%`, **Cloth** `0.00005%` vs. CPU reference.
  - **Cherubini 48 Staysail Schooner** (`1,250+` BEM panels, 4 composable sails): `8.4–11.7 ms/tick`, full billowing XPBD cloth (`Sheet T: 2.7–22.8 kN`), responsive helm & 4-notch reefing (`1st Reef` verified live).
  - **Preset 5-Solver Tick (`npm run bench:wasm`, Ryzen 7 7800X3D):** Cutter `4.79 ms` (`4T`) / `8.53 ms` (`1T`), Frigate `7.91 ms` (`4T`) / `16.86 ms` (`1T`), Sloop `9.15 ms` (`4T`) / `21.98 ms` (`1T`).
- **Age-of-Sail Frigate 4-Solver CPU vs. GPU Parity (`53 FPS`, `18.9 ms/frame` for 862 cloth verts + 168 UVLM panels + 1,090 BEM panels + 1,788 hydro tris + Kelvin wake):**
  - **Hydrostatics** (`1,788` tris): CPU `2.8 ms` · GPU `3.5 ms` | Force diff **`3.3e-6%`**
  - **3D Hull BEM** (`1,084` panels): CPU `258 ms` · GPU `6.2 ms` (**42× speedup**) | Force diff **`1.3e-1%`**
  - **3D Sail UVLM** (`168` panels): CPU `40.5 ms` · GPU `5.4 ms` (**7.5× speedup**) | Force diff **`2.9e-3%`**, Torque diff **`4.6e-3%`**
  - **XPBD Cloth FSI** (`862` verts, 10 substeps): CPU `15.6 ms` · GPU `5.6 ms` (**2.8× speedup**) | Pos diff **`1.5e-2%`**
- **Traditional Full-Keel Cutter 4-Solver Parity & Manual Sheet Control (16 kn Beam Wind):**
  - **Hydrostatics** (`1,580` tris): Force diff **`5.3e-6%`** · **3D BEM** (`609` panels): **`2.3e-1%`** · **3D UVLM** (`75` panels): **`7.7e-3%` / `2.5e-3%`** · **XPBD Cloth** (`363` verts): **`8.1e-2%`**
- **Shipyard Twin-Mast Brig (`designer.html`, `53–56 FPS`, 4-Solver Parity on Custom Vessel):**
  - **Hydrostatics** (`1,480` tris): CPU `2.6 ms` · GPU `1.8 ms` | Force diff **`5.9e-6%`**
  - **3D Hull BEM** (`957` panels): CPU `209 ms` · GPU `27.1 ms` | Force diff **`3.9e-1%`**
  - **3D Sail UVLM** (`160` panels): CPU `41.1 ms` · GPU `4.9 ms` | Force diff **`2.4e-3%`**
  - **XPBD Cloth FSI** (`770` verts): CPU `15.6 ms` · GPU `4.8 ms` | Pos diff **`1.5e-2%`**
- **Fin-Keel Sloop Coupled FSI + `Aero+Hydro Cp` (`55 FPS`, `19.5 ms/frame`):** Smooth billowing sails with live `Aero Cp`, underwater NACA fin/bulb `Hydro Cp`, taut running rigging, and convecting 3D UVLM wake ribbons with zero `NaN`/`Infinity`.
