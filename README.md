# WindSim — Naval Physics, Native/WASM SIMD & GPU Sailing Simulation Prototype

**WindSim** is a physically grounded 3D sailing and global weather simulation prototype built with **TypeScript, Vite, Vitest, raw WebGPU (`WGSL`), and a portable C++17 + Google Highway (`hwy`) WebAssembly SIMD128 engine** with **zero external runtime dependencies** (no Three.js or JS physics libraries).

The prototype prioritizes numerical fidelity and broad naval-architecture flexibility across historical-to-modern **displacement** sailing vessels — from 18th-century square-rigged warships with structural timber bar keels to traditional full-keel cutters and modern fin-keel sloops — including arbitrary 3D mass/inertia distributions (cargo, cannons, ballast) for future gameplay systems.

---

## Quick Start

Requires Node.js and a WebGPU-capable browser (Chrome/Edge 113+ on Windows/macOS/Linux).

**Live GitHub Pages Demos:**
- Sailboat Physics Prototype: https://marcuscarausius.github.io/windsim/
- Shipyard Boat Designer & Sea Trials: https://marcuscarausius.github.io/windsim/designer.html
- Global NWP Weather Simulation: https://marcuscarausius.github.io/windsim/weather.html

```bash
npm install
npm run dev        # Start Vite dev server (with COOP/COEP headers for 4T WASM Pthreads):
                   #   Sailboat sim:     http://localhost:5173/index.html
                   #   Shipyard builder: http://localhost:5173/designer.html
                   #   Global NWP:       http://localhost:5173/weather.html
npm test           # Run all 59 Vitest physics, WASM, designer & NWP unit tests (11 suites)
npm run build      # Type-check (tsc --noEmit) and multi-page production build
npm run build:wasm # Rebuild ST + 4T Pthreads WASM SIMD128 bundles into public/wasm/ (requires Emscripten)
npm run bench:wasm # Benchmark 1T & 4T WASM SIMD128 5-solver tick across all vessels
npm run deploy     # Build dist/ and publish directly to the gh-pages branch
```

> **Windows PowerShell 5.1 note:** Do not use `&&` command chaining; use `; if ($LASTEXITCODE -eq 0) { ... }`.

---

## Completed Milestones (M1–M7 & Global NWP)

| Milestone | Scope | Key Physics & Compute Capabilities |
| :--- | :--- | :--- |
| **M1** | **Hydrostatics, 6-DOF & Mass/Inertia** | Symplectic 6-DOF rigid body, arbitrary 3D box mass/inertia composition (parallel-axis theorem), watertight parametric hulls, exact clipped-triangle 3D hydrostatics (CPU + WGSL GPU), static righting arm $GZ(\phi)$ curve, minimal raw WebGPU renderer & HUD. |
| **M2** | **2D Spectral Deep-Water Kelvin Wake** | `128×128` radix-2 2D FFT on CPU and WGSL GPU, energy-conserving 3-depth-band two-way hull–wave coupling ($\omega = \sqrt{g|k|}$), ship-centered toroidal sponge layer, ITTC-57 skin friction, Wigley parabolic hull Michell analytical benchmark. |
| **M3** | **3D Hull Panel Hydrodynamics (BEM)** | Unified 3D Morino Source–Doublet Boundary Element Method with free-surface mirror image, exact d'Alembert / Trefftz-plane potential longitudinal drag, automatic Kutta trailing-edge wake shedding, sharp-edge cross-flow separation (timber bar keel / chines), GPU-side Preconditioned BiCGSTAB, articulated 3D NACA rudders, `Hydro Cp` heatmap & 3D Kutta wake ribbons. |
| **M4** | **3D Sailplan, Articulated Spars & VLM** | Parametric 3D sailplans & articulated spars (Frigate 12-sail square rig, Gaff Cutter, Bermudan Sloop), 3D Vortex-Ring Lattice (VLM) with waterplane mirror, altitude wind shear, Kutta–Joukowski 3D induced drag, Kirchhoff post-stall/downwind bluff-body blend, multi-mast wind shadow, zero-copy coupled `Aero+Hydro Cp` rendering & sailing HUD. |
| **M5** | **Deformable Cloth Sails & Two-Way UVLM FSI** | 2:1 nested fine-cloth / coarse-UVLM aeroelastic FSI on CPU & WGSL GPU: 10-substep XPBD solver with 8-color unilateral tension-only CST continuum membrane constraints (intrinsic 3D broadseamed rest metric, designed upper twist, bilateral tip-boards, zero hardcoded tack camber), isometric 3D luff-axis rotation (eliminating slanted-forestay / raked-mast leech over-stretch), 6-color boltrope/batten/LRA constraints, two-way momentum-conserving spar tracks, 2-pass unilateral running-rigging cables (instant ease-out, substep-interpolated winch haul-in, yaw-invariant Bermudan boom vang/kicker, fore-aft jib fairlead car, smooth open gaff twist), conservative radial clew/peak load-path force coupling, live dynamically-tracked booms/gaffs, mast/bowsprit collision capsules, scale-separated Robin added-mass & implicit normal aero-damping, unsteady convecting Free Vortex Wake (UVLM) with length-independent Vatistas ($n=2$) inter-sail core & `< 12 cm` coincident-panel Tikhonov guard, Wagner lift ramp and 3D wake ribbons, and 4-solver CPU-vs-GPU parity verification. |
| **M6** | **WindSim Shipyard — Boat Designer & Sea Trials (`designer.html`)** | Interactive KSP-inspired two-mode Design Mode (stationary studio VAB, 5-tab `Hull & Keel` · `Masts & Stays` · `Sails` · `Running Rigging` · `Cargo & Guns` workbench, no physics) ↔ Sea Trials Mode (full 5-solver live physics): `Hull & Keel` blueprint save/load, 3 parametric hull families (`Classic Displacement`, `Parabolic Slender / Wigley`, `Hard-Chine Barge / Sharpie`), Monohull / Catamaran / Trimaran layouts, hull material, guaranteed-non-intersecting keels, keel ballast & twin rudders; `Masts & Stays` arbitrary 3D `(x, y)` masts, bowsprit & first-class standing stays (`stays[]`); `Sails` Mast/Stay mount targeting & 7 spar/running-rigging sail categories (`Bermudan`, `Staysail`, `Gaff` w/ Sprit option, `Square`, `Lateen`, `Junk`, `Spinnaker`) with focused per-category editors and static articulation preview; `Running Rigging` arbitrary named trim channels with drag-and-drop ordering synced to Sea Trials; `Cargo & Guns` 3D shaded naval cannons, cargo crate clusters & always-visible X-ray hold indicators; Sea Trials split into Left (`SAILBOAT CONTROLS` — helm + unified per-sail control boxes combining Sheet, Peak Halyard, Boom Vang/Kicker, Fairlead Car & discrete 4-notch `Full` / `1st Reef` / `2nd Reef` / `Doused` reefing with constant-length rigid spars) and Right (telemetry, $GZ(\phi)$, wind/sea environment, visualization overlays, solvers, 5-solver parity & live ballast breakdown); adaptive mesh budget allocation, live Naval Architecture Inspector, and 8 starter templates (including `Cherubini 48 Staysail Schooner`). |
| **M7** | **Portable C++17 + Google Highway WASM SIMD128 Engine (`native/`, `public/wasm/`)** | Single canonical C++17 + Google Highway (`hwy`) implementation of all 5 coupled sailboat solvers (`HydrostaticsHwy`, `KelvinWakeHwy`, `PanelHydroHwy`, `AeroVlmHwy`, `SailClothHwy`) with zero architecture-specific intrinsics, compiling to both native x86/ARM libraries (`native/CMakeLists.txt`) and dual browser WebAssembly SIMD128 bundles (`windsim_physics_st` 1T & `windsim_physics_mt` 4-worker Pthreads over fixed 128 MB `SharedArrayBuffer`, plus `public/coi-serviceworker.js` for static GitHub Pages isolation). Powers **WindSim Shipyard (`designer.html`) as the default Sea Trials compute engine** (`60 FPS`, `4.8–11.8 ms/tick` across all vessels, zero GPU compute dispatches, no 1,600-panel BEM cap) and is selectable in `index.html`, validated by 7 automated ST/MT Vitest parity tests and live 5-solver `CPU · WASM · GPU` parity diagnostics. |
| **Global NWP** | **Global NWP Weather Simulation (`weather.html`)** | 12-level Hybrid $\sigma$–$p$ Hydrostatic Primitive Equations on an equiangular cubed sphere (`C48`/`C64`/`C96`) in WebGPU (`WGSL`) + CPU reference, two-mode **Planet Builder ↔ Simulation** workbench (repelled Fibonacci tectonic plates, spread-controlled continents, oceanic hotspot chains & segmented volcanic island arcs, `0%–100%` ocean coverage, live Planet Geography Inspector), 3D tangent-plane velocities with geodesic parallel transport, Rhie–Chow + TVD fluxes, interactive layer-by-layer water-vapor & high/mid/low cloud 2-stream radiation, Charnock/sea-spray WISHE implicit Thomas PBL, exact-LCL entraining-plume deep (with detrainment pre-conditioning, top-heavy warm-core heating & ascent-coupled core saturation) & trade-inversion-capped shallow convection with native CAPE/CIN & thunderstorm parametrization, emergent sharp ITCZ & intensifying tropical cyclones, 24-hour diurnal cycle, prognostic wind-deepened storm mixed-layer ocean + land bucket, 5 weather overlays (Composite with radar Precipitation, 13-level Wind altitude slider across `10 m` and all 12 model levels, MSLP Isobars, CAPE & Storms, Surface Temp) with mode-aware layer toggles, split Tropics (`≤30°`) vs. High-Latitude (`>30°`) telemetry HUD, seamless 3D planet globe & `20k–160k` (default `90k`) curved GPU wind streamlines. |

---

## Vessel Presets

1. **Age-of-Sail Frigate (36 m):** Bluff bow, tumblehome topsides, structural timber bar keel (cross-flow separation dominated), articulated transom-hung rudder, 12 articulated sails (`~1,246 m²` working canvas: 7 square courses/topsails/t'gallants on bracing yards across 3 masts + gaff spanker + 4 fore-triangle jibs/staysails), movable port/starboard gun decks & stone ballast.
2. **Traditional Full-Keel Cutter (11.5 m):** Wineglass long keel bridging hydrofoil lift and structural stability, gaff mainsail (boom + gaff spar), staysail, and bowsprit jib.
3. **Modern Fin-Keel Sloop (12.2 m):** Wide canoe body with detached NACA 0012 fin keel + lead bulb and spade rudder, Bermudan mainsail and 110% overlapping genoa.
4. **Wigley Parabolic Hull (16 m):** Canonical naval-architecture towing-tank benchmark hull ($\eta = \frac{B}{2}(1 - (2x/L)^2)(1 - (z/T)^2)$) validated against Michell's 1898 analytical wave-resistance integral.

---

## Interactive Controls & HUD

- **Camera:** Left-drag to orbit, scroll wheel to zoom.
- **Helm (3D Articulated Rudder):** `A` / `D` or `←` / `→` to steer rudder (`±32°`), `Space` to center rudder, or drag the HUD slider.
- **Propulsion Modes:**
  - `Sail (Wind)`: Two-way coupled 3D UVLM free-wake sail aerodynamics + 10-substep XPBD deformable sailcloth + 3D BEM hull hydrodynamics + Kelvin wake. Includes TWS (`0–35 kn`), TWD (`0–360°`), quick Point-of-Sail presets (`Close 48°`, `Beam 90°`, `Broad 140°`, `Run 180°`), `Auto-Trim` vs. manual **`Main Sheet (Max Boom)`** (`0°` Center → `80°` Full Ease on Cutter/Sloop), **`Boom Vang (Kicker)`** (`0%` Loose → `100%` Hard on Sloop), **`Yard Brace`** (`-55°..+55°` on Frigate), **`Jib Sheet (Ease)`** (`8°` Tight → `75°` Full Ease, automatically trimming the active leeward sheet), **`Jib Fairlead Car`** (`-100%` Aft ↔ `+100%` Fwd on Sloop/Cutter), and `Sail Reefing`.
  - `Thrust` / `Tow (Fr)`: Controlled towing-tank experiments with target Froude number and optional beam side-wind load.
- **Visualization Modes:** `Natural` (wood/canvas), `Hydro P` (hydrostatic + wake pressure), `Aero+Hydro Cp` (zero-copy coupled sail $\Delta C_p$ and submerged hull/keel/rudder $C_p$), and `Wet+Wire` (submergence + wireframe).
- **Mass, Ballast & Cargo Panel:** Toggle items on/off, adjust mass or lateral `Y` offset live, or click `+ Deck Guns / Cargo` to watch $GM_0$, $GZ(\phi)$, list, and heel stiffness respond immediately.
- **Solver Backends & Parity:** Switch between `WASM (C++ Highway)` (`4T` Pthreads when cross-origin isolated, automatic `1T` SIMD128 fallback — default in Shipyard `designer.html`), `GPU Compute (WGSL)`, and `CPU Reference`, toggle `Cloth FSI (XPBD)` and `UVLM Free Wake`, or click **`Run 5-Solver Parity (CPU · WASM · GPU)`** to benchmark Hydrostatics, 2D Kelvin Wake, 3D Hull BEM, 3D Sail UVLM, and XPBD Cloth side by side.

---

## Suggested Next Directions (Milestone 8+)

1. **Decoupled Spars, Control Lines & Academic Hull Parametrizations (`designer.html`):** Separate masts, yards, booms, gaffs, and additional fine sail-shape control lines (outhaul, cunningham, downhaul/brails, custom deck cleats — building on the existing Boom Vang and Jib Fairlead Car); add NURBS/Lackenby hull parametrizations, asymmetric proas (`±160°` stability), and automated GPU VPP polar curves.
2. **Remaining KSP Physics Generalizations ([SAILBOAT_ASSUMPTIONS.md](./SAILBOAT_ASSUMPTIONS.md)):** Per-sail square reversal (`A15`), dry-hull windage (`A10`), bluff-body drag gating (`A7`), knocked-down sail water drag (`A16`), approximate hydrodynamic added mass (`A9`), and structural mast/rigging stress failure (`A20`).
3. **Spectral Ocean Seakeeping & Global NWP Coupling:** Multi-directional GPU JONSWAP FFT ocean, wind gusts/shifts, compartment downflooding (`A2`), and feeding real-time surface winds & sea states from `weather.html` into local sailing scenarios.

---

## Documentation Index

- **[AGENTS.md](./AGENTS.md)** — Agent onboarding & workspace guidelines: build/test commands, shared WebGPU/WGSL constraints, non-negotiable numerical & Shipyard invariants, and verification checklist.
- **[ARCHITECTURE.md](./ARCHITECTURE.md)** — Engineering reference for the Sailboat Physics & Sailing Prototype (`index.html`, `src/physics/`, `src/geometry/`, `src/render/`).
- **[SHIP_DESIGNER.md](./SHIP_DESIGNER.md)** — Complete architecture, `VesselBlueprint` schema, parametric hull/rig builders, 8 sail archetypes, trim groups, and GPU budget guide for WindSim Shipyard (`designer.html`, `src/designer/`).
- **[SAILBOAT_NUMERICS.md](./SAILBOAT_NUMERICS.md)** — Mathematical formulations, discretizations, and verification methodology for all 5 coupled sailboat physics solvers.
- **[SAILBOAT_ASSUMPTIONS.md](./SAILBOAT_ASSUMPTIONS.md)** — Audit of 22 baked-in assumptions (`A1`–`A22`) with root causes, difficulty ratings, and live Shipyard generalization status.
- **[NATIVE_PHYSICS_PLAN.md](./NATIVE_PHYSICS_PLAN.md)** — Portable C++17 + Google Highway (`hwy`) SIMD core architecture, dual ST/4T WASM SIMD128 build & benchmarks, browser verification, and Phase 4+ server-authoritative multiplayer & fleet scaling roadmap.
- **[WEATHER_NWP.md](./WEATHER_NWP.md)** — Complete numerical-methods, atmospheric-physics, GPU buffer layout, and codebase guide for the Global NWP Weather Simulation (`weather.html`, `src/weather/`).
