# WindSim Architecture & Agent Handoff Guide

This document is the technical blueprint for **WindSim** (`c:\Users\mjmrp\windsim`). It captures every architectural decision, coordinate convention, solver detail, GPU buffer layout, hard-won WebGPU/WGSL invariant, and verified test/parity baseline so a new developer or agent session can resume cleanly.

---

## 1. Core Constraints & Design Decisions

- **Tech Stack:** TypeScript + Vite + Vitest + raw WebGPU (`WGSL`). **Zero external runtime dependencies** (only devDependencies: `vite`, `typescript`, `vitest`, `@webgpu/types`).
- **Numeric Precision:** `float32` on GPU (`WGSL` compute shaders), paired with CPU reference solvers validated by Vitest analytical/naval benchmarks and live in-app 3-solver CPU-vs-GPU parity checks.
- **Vessel Scope:** Arbitrary displacement sailing vessels (from Age-of-Sail square-rigged timber-bar-keel ships to modern fin-keel sloops). Twin-canting hydrofoiling racers are out of scope.
- **Interactive Performance:** All 4 coupled physics passes run in WebGPU at **~60 FPS (`14–16 ms/frame`)** on desktop GPUs.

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
| **Square-Rig Yard Brace (`yardBraceDeg`)** | Positive braces the **Port** yardarm forward (`+X`) for wind from Port (`awaRad > 0`). Square sails always billow forward (`+X`). |
| **Fore-and-Aft Sheets (`mainSheetDeg`, `jibSheetDeg`)** | Boom/clew deflection angle from centerline: negative swings boom/clew to **Starboard** (`-Y`) for wind from Port (`awaRad > 0`). |

---

## 3. Repository & Module Map

### Math (`src/math/`)
- `src/math/vec3.ts` — 3D vector ops (`Vec3`, `v3Add`, `v3Sub`, `v3Cross`, `v3Dot`, `v3Normalize`, etc.).
- `src/math/quat.ts` — Unit quaternion ops (`quatFromEulerZYX`, `quatToEulerZYX`, `quatRotateVec3`, `quatIntegrateWorldOmega`).
- `src/math/mat.ts` — Column-major `Mat3`/`Mat4` ops (`mat3Invert`, `mat3FromQuat`, `mat4PerspectiveZeroToOne` for WebGPU `[0, 1]` clip Z, `mat4LookAt`).
- `src/math/fft2d.ts` — In-place radix-2 1D & 2D FFT (`fft2d`, `fft1d`) on interleaved `Float32Array` complex grids for the CPU Kelvin wake solver.

### Geometry & Sailplans (`src/geometry/`)
- `src/geometry/mesh.ts` — `HullMesh` representation (positions, normals, indices, triangle areas, edge manifold topology, dihedral sharp-edge tagging `> 32°`, `smoothNeighbors` 1-ring array with sharp edges masked out), watertight validator (`validateWatertightMesh`), mesh merging (`mergeHullMeshes`, `mergeHullMeshesWithRanges`), and live 3D rudder articulation (`applyRudderDeflection`).
- `src/geometry/hullPresets.ts` — Mirror-symmetric lofting (`loftClosedRings`), NACA 0012 foil generator (`generateNaca0012FoilMesh`), analytical validation box (`generateBoxMesh`), and the 4 vessel presets (`frigate`, `cutter`, `sloop`, `wigley`) with default `MassItem[]` payloads and `RudderArticulation` metadata.
- `src/geometry/rigGeometry.ts` — Legacy/helper procedural mast & spar cylinder builders used by the rig system.
- `src/geometry/sailplan.ts` — Parametric 3D sailplan definitions & articulated spar builders for `frigate` (9 sails, 152 VLM panels), `cutter` (3 sails), and `sloop` (2 sails, 100 VLM panels); `buildSailMesh()` builds double-sided quad meshes with camber/twist/reefing and panel topology (`upstreamPanel`, `isTrailingEdge`, `sailIndex`); `computeAutoSailTrim()` computes realistic trim from `awaRad`.

### Physics Solvers (`src/physics/`)
- `src/physics/mass.ts` — Arbitrary 3D cuboid mass item composition (`computeMassProperties`) via parallel-axis theorem into total mass, `cgLocal`, `inertiaBody`, and `invInertiaBody`.
- `src/physics/rigidBody.ts` — `RigidBodyState`, `stepRigidBody` (exact symplectic Euler for unit tests), `stepRigidBodyStabilized` (production coupled-solver integrator with opposing-damping overshoot protection, acceleration/speed caps, and finite guards), `remapStateForNewMassProps`, `isFiniteVec3`, `isFiniteRigidBody`.
- `src/physics/waterSurface.ts` — 4-component Gerstner/linear ambient ocean swell (`evalWaterHeight`, `evalWaterVelocity`).
- `src/physics/stability.ts` — Quasi-static naval stability analyzer (`computeStabilityCurve`) computing equilibrium sinkage `z`, metacentric height $GM_0$, max righting arm $GZ_{\max}$, vanishing angle (AVS, scanned up to `160°`), and $GZ(\phi)$ curve.
- `src/physics/hydrostaticsCpu.ts` / `hydrostatics.wgsl` / `hydrostaticsGpu.ts` — Exact waterplane-clipped-triangle 3D hydrostatic pressure & buoyancy centroid integration, ITTC-57 viscous friction (`computeITTC57FrictionCoeff`), form damping, and zero-copy 3-depth-band Kelvin wake pressure gather. Exposes `triMetricsBuffer` (`vec4(subFrac, meanPressurePa, dragMag, 0)` per triangle).
- `src/physics/kelvinWakeCpu.ts` / `kelvinWake.wgsl` / `kelvinWakeGpu.ts` — `128×128` 2D spectral deep-water Kelvin wake solver. Scatters hull triangle volume fluxes into 3 depth bands (via clamped `i32` fixed-point atomics on GPU), executes in-workgroup 128-point radix-2 FFTs, steps exact deep-water dispersion ($\omega = \sqrt{g|k|}$), applies ship-centered toroidal sponge absorption, and writes physical depth-attenuated elevations into `etaBandsBuffer` (`vec4(band0, band1, band2, surface)`).
- `src/physics/panelHydroCpu.ts` / `panelHydro.wgsl` / `panelHydroGpu.ts` — Unified 3D Morino Source–Doublet Panel Method with free-surface mirror image across `z = waterZ`, automatic vertical trailing-edge Kutta wake detection & doublet folding, sharp-edge cross-flow separation drag (for timber bar keels and chines), Trefftz-plane induced-drag floor, and Diagonal-Preconditioned BiCGSTAB (CPU & GPU). Exposes zero-copy `triCpBuffer` (`f32` per mesh triangle).
- `src/physics/aeroVlmCpu.ts` / `aeroVlm.wgsl` / `aeroVlmGpu.ts` — 3D Vortex-Ring Lattice (Pistolesi 1/4–3/4 chord) with sea-surface mirror image across `z = 0`, power-law wind shear ($\alpha = 0.14$), multi-mast downwind wind shadow, GPU/CPU Preconditioned BiCGSTAB, Kutta–Joukowski force with local induced velocity (exact 3D induced drag), Kirchhoff post-stall & downwind bluff-body separation blend (`Cd_90 = 1.38`), cloth skin friction (`Cf = 0.014`), and mast/spar parasitic windage. Exposes zero-copy `panelCpBuffer` (`f32` per sail panel).

### Rendering, UI & Entrypoint (`src/render/`, `src/ui/`, `src/`)
- `src/render/orbitCamera.ts` — Z-up orbit camera with vessel-length auto-framing.
- `src/render/shaders.wgsl` — 5 render pipelines sharing a single `SceneUniforms` + 4 zero-copy storage buffers (`triMetrics`, `wakeEtaBands`, `triCp`, `sailPanelCp`):
  1. `vsHull` / `fsHull` — Natural wood/dark hull, `Hydro P` pressure heatmap, `Aero+Hydro Cp` (`vizMode == 3`), `Wet+Wire` submergence + barycentric wireframe.
  2. `vsRig` / `fsRig` — Shaded masts, booms, yards, and spars.
  3. `vsSail` / `fsSail` — Double-sided cloth shader (back-face normal flip via `@builtin(front_facing)`) supporting Natural stitched canvas (`vizMode != 3`) and Aero $\Delta C_p$ (`vizMode == 3`).
  4. `vsWater` / `fsWater` — Ship-centered displaced ocean grid combining ambient 4-wave swell + zero-copy `wakeEtaBands.w` Kelvin wake elevation + Fresnel sky reflection / optional wake heatmap.
  5. `vsDebug` / `fsDebug` — 3D vector & debug lines (CG/CB axes, buoyancy/hydro/aero forces, True Wind sky-blue, Apparent Wind gold, Sail Force emerald-green, 3D Kutta wake ribbons, mass boxes, sharp edges).
- `src/render/webgpuRenderer.ts` — Raw WebGPU context/device setup (`device.onuncapturederror` + `getCompilationInfo()` error reporting), 4× MSAA + `depth24plus`, dynamic vertex buffer updates for articulated rudder and trimmed sails/spars.
- `src/ui/hud.ts` — Two-column glassmorphic HUD (vessel presets, sailing/towing/helm controls, 3-solver parity panel, visualization toggles, sea state, telemetry grid, live Canvas 2D $GZ(\phi)$ curve with dynamic heel marker, interactive mass/ballast/cargo editor).
- `src/main.ts` — Application bootstrap, fixed-cap simulation loop (`frame()`), auto-trim slew, rudder keyboard handler, 3-solver parity runner, and finite-state guards.

---

## 4. Per-Frame Execution & Zero-Copy GPU Dataflow

In `GPU Compute (WGSL)` mode (`src/main.ts`), each animation frame runs:

1. **Auto-Trim & Geometry Sync:** If `mode === 'sail'` and `autoTrim`, smoothly slew `yardBraceDeg`, `mainSheetDeg`, `jibSheetDeg` toward `computeAutoSailTrim(awaRad)` and rebuild sail/spar vertex buffers only when trim changes.
2. **3D Hull BEM (`panelGPU.solve`)** — 1× per frame:
   - Lightweight CPU pass filters submerged triangles (`MAX_PANELS = 1600`), classifies sharp edges into Kutta trailing edges vs. cross-flow separation edges.
   - GPU computes `N×N` Morino matrix + Kutta wake folding → GPU Preconditioned BiCGSTAB → surface gradient & Bernoulli pressure → writes **`triCpBuffer`** directly on GPU + reduces world force/torque.
3. **3D Sail VLM (`aeroGPU.solve`)** — 1× per frame (when `mode === 'sail'`):
   - Lightweight CPU pass transforms sail vertices (`MAX_PANELS = 256`) and packs vortex-ring coordinates.
   - GPU computes multi-mast wind shadow + RHS → `N×N` Biot–Savart matrix → GPU Preconditioned BiCGSTAB → Kutta–Joukowski + Kirchhoff stall blend → writes **`panelCpBuffer`** directly on GPU + reduces world force/torque.
4. **2 Physics Substeps (`substeps = 2` on GPU, `1` on CPU):**
   - **Kelvin Wake (`wakeGPU.step`)**: Scatters hull normal fluxes → 2D FFT → spectral dispersion → inverse FFT → ship-centered sponge → writes **`etaBandsBuffer`** directly on GPU.
   - **Hydrostatics + Wake Gather + ITTC-57 (`hydroGPU.compute`)**: Reads **`etaBandsBuffer`** zero-copy, integrates exact clipped triangles, writes **`triMetricsBuffer`** directly on GPU + reduces world force/torque.
   - **6-DOF Integration (`stepRigidBodyStabilized`)**: Validates all solver vectors are finite, sums forces/torques, applies explicit-damping overshoot protection, and steps `bodyState`.
5. **Render (`renderer.render`)**: Reads `triMetricsBuffer`, `etaBandsBuffer`, `triCpBuffer`, and `panelCpBuffer` zero-copy in `shaders.wgsl`.

---

## 5. Critical Engineering Invariants & Hard-Won Pitfalls

**Do not violate these invariants when modifying shaders, meshes, or solvers:**

1. **WebGPU 8-Storage-Buffer Per-Stage Limit:**
   - Default `adapter.requestDevice()` limits `maxStorageBuffersPerShaderStage = 8`.
   - Every compute shader (`panelHydro.wgsl` = 6 storage buffers, `aeroVlm.wgsl` = 6 storage buffers, `kelvinWake.wgsl` = 8 storage buffers) MUST stay $\le 8$. Both BiCGSTAB shaders achieve this by packing all length-`N` solver vectors into a single contiguous `workVecs` buffer (`V_STRIDE = 1600` for BEM, `256` for VLM).
2. **WGSL Reserved Keywords:**
   - `half` and `filter` are WGSL reserved keywords (§15.2) and silently invalidate shader modules if used as identifiers. Always keep `device.onuncapturederror` and `shaderModule.getCompilationInfo()` wired.
3. **WGSL Uniformity Around `workgroupBarrier()`:**
   - Never `return;` early based on a `storage` buffer value (like `scalars.iterFlag < -0.5`) before calling `workgroupBarrier()` in reduction kernels (`bicgReduceAlpha`, `bicgReduceOmega`, `bicgReduceRho`). Guard the accumulation loop and final `l == 0u` scalar write instead so all threads reach every barrier uniformly.
4. **GPU BiCGSTAB Convergence Freeze & `float32` Safety:**
   - Fixed-iteration GPU BiCGSTAB without an early-convergence freeze (`iterFlag = -1.0` once `||r||^2 <= tolSq` or `|denom| <= 1e-12 * max(1, |num|)`) will divide `float32` rounding noise after iteration ~5 and explode to `NaN`, poisoning warm-start buffers.
   - Never use `select(0.0, num / den, cond)` for divisions in WGSL because `select` evaluates both operands eagerly; use explicit `if` statements.
5. **Strict Port–Starboard Mesh Symmetry & Non-Intersecting Appendages:**
   - `loftClosedRings` in `hullPresets.ts` mirrors quad triangulation diagonals across `y = 0` (`j < halfRing` vs. `j >= halfRing`). Breaking this introduces spurious non-zero yaw torque in 3D BEM at `0°` rudder/leeway.
   - Appendage sub-meshes (rudder, fin keel, bulb) must remain cleanly outside the closed canoe hull (e.g. `sloopRudder.zTop = -0.54`, `sloopFin.zTop = -0.65`) so BEM collocation points never fall inside the hull volume.
6. **Serialized Async GPU Readbacks (`mapAsync`):**
   - `HydrostaticsGPU`, `PanelHydroGPU`, and `AeroVlmGPU` each serialize `compute()`/`solve()` through an internal promise chain (`computeQueue` / `solveQueue`) so on-demand parity checks cannot race with the `requestAnimationFrame` loop on the same `MAP_READ` buffers.
7. **Kelvin Wake Fixed-Point Atomic Clamping & Spectral Filter:**
   - `splatBand` in `kelvinWake.wgsl` clamps flux density to `[-30, 30]` before scaling by `FIXED_SCALE = 16384.0` to prevent `i32` `atomicAdd` overflow/sign-wrap during violent impacts.
   - Apply the high-wavenumber cosine `kFilter` only on scatter injection and depth-band gather (never repeatedly to `etaHat`/`phiHat` each step, or energy decays artificially).
8. **Explicit-Damping Stability (`stepRigidBodyStabilized`):**
   - Because 3D BEM and 3D VLM are solved once per frame and applied across 2 substeps, quadratic opposing drag/roll torques on lightweight hulls (e.g. Fin-Keel Sloop in 35 kn gales) can overshoot in raw explicit Euler. `stepRigidBodyStabilized` caps single-step opposing velocity/omega reversal at `75%` and clamps unphysical accelerations (`6g` / `12 rad/s²`), staying 100% transparent during normal sailing.

---

## 6. Verified Test & Parity Baselines

### Unit Tests (`npm test` — 7 suites, 23/23 passing)
| Test File | Verified Physics & Regressions |
| :--- | :--- |
| `tests/math.test.ts` (2) | Quaternion Euler round-trips, rotation composition, matrix inversion. |
| `tests/mass.test.ts` (3) | Parallel-axis inertia tensor, CG shift, rigid-body momentum integration. |
| `tests/hull.test.ts` (2) | Watertight closed-manifold validation & positive volume across all 4 vessel presets. |
| `tests/hydrostatics.test.ts` (5) | Exact Archimedes buoyancy, metacentric height $GM_0$ & $GZ(\phi)$ analytical box match, realistic stability across Frigate/Cutter/Sloop, listing when unloading port cannons & adding upper-deck weight. |
| `tests/kelvinWake.test.ts` (3) | 2D FFT round-trip, Kelvin wake energy conservation & radiation, Wigley parabolic hull wave resistance matching 83.4% of exact 1898 Michell analytical integral at $Fr = 0.45$ with zero tuning factors. |
| `tests/panelHydro.test.ts` (4) | Sphere analytical $C_p$ within 0.4%, finite-span NACA 0012 lifting-line lift slope & induced drag, exact zero `0°` rudder yaw bias (`~10⁻¹³ N·m`) and symmetric `±29.1 kN·m` at `±15°`, Fin-Keel vs. Full-Keel vs. Bar-Keel leeway physics. |
| `tests/aeroVlm.test.ts` (4) | AR=6 flat wing lifting-line lift & quadratic induced drag, Frigate dead-downwind bluff drag & multi-mast wind shadow, Sloop vs. Cutter vs. Frigate upwind/downwind sailing polars & reefing, 35-knot gale + 75° knockdown + swell 6-DOF finite stability regression test. |

### Live WebGPU Benchmarks (`http://localhost:5173/`, 0 Console / WGSL / WebGPU Errors)
- **Age-of-Sail Frigate 3-Solver CPU vs. GPU Parity (`60 FPS`, `14.5–16 ms/frame`):**
  - **Hydrostatics** (`1,788` tris): CPU `1.6 ms` · GPU `1.2 ms` | Force diff **`8.0e-7%`**
  - **3D Hull BEM** (`1,088` panels): CPU `270 ms` · GPU `6.0 ms` (**45× speedup**) | Force diff **`0.33%`**
  - **3D Sail VLM** (`152` panels): CPU `24.0 ms` · GPU `5.0 ms` (**4.8× speedup**) | Force diff **`2.0e-4%`**, Torque diff **`3.8e-4%`**
- **Fin-Keel Sloop Stress Test:** Verified stable with **0 `NaN`/`Infinity`** across `35 kn` TWS + `2.5×` swell + `+30°` rudder + `Heel 25°`, `0 kn` zero-RHS BiCGSTAB early-exit, and `25 kn` close-hauled (`6.9 kn`, `+2.4 kn` upwind VMG, `51.7°` heel) at **60 FPS**.
