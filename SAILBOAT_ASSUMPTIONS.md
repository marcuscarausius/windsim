# WindSim Sailboat Simulation — Baked-In Assumptions & Ship-Designer Generalization Audit

This document complements [ARCHITECTURE.md](./ARCHITECTURE.md), [SAILBOAT_NUMERICS.md](./SAILBOAT_NUMERICS.md), and [SHIP_DESIGNER.md](./SHIP_DESIGNER.md) by cataloguing every assumption originally baked into WindSim's `index.html` sailboat simulation, assessing what breaks when a player constructs unconventional or "Kerbal Space Program"-style sailing craft, classifying **why** each assumption exists and **how hard** it is to remove, and tracking implementation status as Shipyard generalizes them.

---

## Classification Framework

Every baked-in assumption is evaluated along **two axes**:

### 1. Root-Cause Category (Why does this assumption exist?)
- **`[AFD]` Algorithmic Failure Domain:** The assumption guards against a physical, geometric, or numerical regime where the chosen mathematical formulation or PDE approximation breaks down completely (e.g., invalid boundary integral jump, unmodeled multiphase physics, or explicit coupling divergence).
- **`[CBT]` Computational Intensity Tradeoff:** The assumption is a deliberate algorithmic or discretization restriction chosen to maintain ~60 FPS on desktop WebGPU (`float32`, $\le 8$ storage buffers per stage, $O(N^2)$ dense matrix budgets, in-workgroup FFT memory).
- **`[DSE]` Demo Software Expedience:** The assumption reflects non-numerical data structures, hardcoded preset switches, geometry helpers, or UI controls simplified solely to ship the 4-vessel prototype quickly.

*(Several real-world constraints are hybrids—e.g. `[AFD] + [DSE]`—and both drivers are called out explicitly.)*

### 2. Removal Difficulty Scale
- **Trivial / Low (hours–1 day):** Pure software generalization or localized math fix; core solvers remain untouched.
- **Medium (2–5 days):** Requires clean architectural refactoring, new geometry/budget pipelines, or targeted numerical extensions with new unit tests.
- **High (1–2+ weeks):** Requires non-trivial computational geometry (e.g., watertight CSG), hierarchical/new solver passes, or careful FSI stabilization.
- **Fundamental Redesign:** Cannot be cleanly bolted onto the current reduced-order PDEs; requires replacing a core solver paradigm.

---

## Executive Summary Matrix

| ID | Assumption | Domain | Root Cause | Difficulty | Shipyard Status | Blocks Which "KSP" Experiments? |
| :---: | :--- | :--- | :---: | :---: | :---: | :--- |
| **A1** | Watertight closed-manifold & zero self-intersection | Hull / BEM / Hydro | `[AFD] + [DSE]` | **Medium** *(sockets)* / **High** *(free CSG)* | **Solved (Parametric)** | Freely overlapping parts/keels/pontoons (Shipyard guarantees non-intersecting hulls, crossbeams & appendages) |
| **A2** | Sealed solid hulls (no open cockpits or downflooding) | Hull / Hydro | `[AFD] + [DSE]` | **Medium** *(compartments)* / **High** *(true open)* | Open | Swamping low-freeboard boats, knockdowns taking on water |
| **A3** | Single centerline vertical rudder (`y = 0`, `+Z` axis) | Appendages | `[DSE]` | **Trivial / Low** | **Partial (Multi-Rudder)** | Twin catamaran rudders unlocked (`hingeY`, `applyRuddersDeflection`); angled oars/leeboards remain |
| **A4** | Single mirror-symmetric canoe hull generator | Hull Geometry | `[DSE]` | **Low** | **Solved (Mono/Cat/Tri)** | 3 parametric hull families + Catamaran/Trimaran unlocked; asymmetric proas remain |
| **A5** | BEM Kutta wakes restricted to near-vertical edges & horizontal wakes | Hull BEM | `[AFD] + [DSE]` | **Low–Med** *(submerged foils)* / **High** *(surface-piercing)* | Open | Winged keels, T-foils, horizontal stabilizers, canted hydrofoils |
| **A6** | Rigid-lid flat `z = 0` BEM & linear wake (no planing/ventilation/cavitation) | Hydro / BEM / Wake | `[AFD] + [CBT]` | **Medium** *(empirical planing)* / **Fundamental** *(true free surface)* | Open | High-speed planing skiffs, surface-piercing foilers, breaking waves |
| **A7** | Streamlined `+X` axis bias in drag, d'Alembert clamp & global `L_WL` | Hydro / BEM | `[AFD] + [DSE]` | **Medium** | Open | Blunt barges/bricks, sideways rafts, bi-directional shunting proas |
| **A8** | Fixed `128×128` Kelvin wake grid sized only to `vesselLength` | Kelvin Wake | `[CBT] + [DSE]` | **Low** *(adaptive box)* / **High** *(multi-res/256+)* | **Partial (`max(L, B)`)** | Shipyard sizes wake box to `max(L, overallBeam)`; 256×256/multi-res remains |
| **A9** | Omission of hydrodynamic added mass/inertia on 6-DOF rigid body | Rigid Body | `[CBT] + [AFD]` | **Medium** | Open | Ultralight balsa rafts, featherweight racing multihulls (bouncy heave/roll) |
| **A10** | Zero aerodynamic windage on dry hull & superstructure | Aero / Hull | `[DSE]` | **Low** | Open | High-freeboard galleon sterncastles, floating towers, bare-pole drift |
| **A11** | Starboard-only (`0°..160°`), zero-pitch stability sweep | Stability UI | `[DSE]` | **Low** | Open | Asymmetric Pacific proas, unbalanced cargo/outrigger stability |
| **A12** | Four hardcoded sail archetypes (`square`, `main`, `jib`, `gaff`) | Sailplan / Cloth | `[DSE]` | **Medium** | **Solved (`SailAttachmentSpec` + Composable)** | Data-driven attachments + 8 archetypes + typed composable rigging (`luffMount`, `sailCut` incl. `highClew` & sparless `quad`, `headSpar`, `hasBoom`) |
| **A13** | Centerline `y = 0` rig pivots & heuristic fairlead anchors | Sailplan / Rig | `[DSE]` | **Low** | **Solved (Stays & 3D Pivots)** | Off-center `(x, y)` masts, explicit `stays[]`, isometric `rotAroundAxis3D`, mast-base boom vang, fore-aft fairlead car & elevated `mastBlock` / flying peak halyards unlocked; cloth-to-moving-boom anchors & custom deck cleats remain |
| **A14** | Thin structured `(nu × nv)` quad-grid sails only | UVLM / Cloth | `[AFD] + [CBT]` | **Medium** *(magnus/degen)* / **High** *(unstructured/thick)* | Open | Flettner rotors, thick rigid 3D wingsails, perforated/cutout sails |
| **A15** | Global ship-wide square-sail reversal (`awaRad < -0.05`) | Aero UVLM | `[DSE]` | **Low** | Open | Skewed/angled square sails, counter-braced boxhauling, weird biplanes |
| **A16** | Fixed meter-scale wind shadow & no water drag on knocked-down sails | Aero UVLM | `[DSE] + [CBT]` | **Low** | Open | Tiny 3 m dinghies, 80 m mega-ships, realistic capsize roll arrest |
| **A17** | One-way inertial coupling from cloth to hull (no rigging reaction impulses) | Cloth / Rigid Body | `[AFD] + [CBT]` | **Medium–High** | Open | Heavy swinging boom gybe-slams imparting direct momentum kicks to hull |
| **A18** | Three global sail trim channels & conventional auto-trim schedule | Controls / Trim | `[DSE]` | **Low–Medium** | **Solved (Trim Groups)** | Arbitrary named `brace`/`sheet`/`peakTrimGroupId` channels with drag-and-drop ordering, unified per-sail boxes, Boom Vang (Kicker), Fairlead Car, and discrete 4-notch per-sail reefing & dousing (`Full`/`1st Reef`/`2nd Reef`/`Doused`) with constant-length spars in Shipyard |
| **A19** | Detached hand-authored mass, inertia & scalar rig windage | Mass / Rig | `[DSE]` | **Low** | **Solved (Shipyard)** | Hull shell, spar/canvas mass & CG, and rig windage auto-derived from geometry |
| **A20** | Unbreakable masts, rigging, cloth & hull (no structural failure) | Structural | `[DSE]` | **Low–Med** *(snap/furl)* / **High** *(free debris)* | Open | Over-canvased demasting, parted sheets, KSP-style failure feedback |
| **A21** | Static GPU buffer caps & quadratic $O(N^2)$ BEM/UVLM scaling | GPU / Compute | `[CBT] + [DSE]` | **Low** *(adaptive budget)* / **High** *(FMM / >2k panels)* | **Solved (Allocator + Dynamic WASM)** | Adaptive hull/sail resolution allocator enforces WebGPU ceilings cleanly; C++/Highway WASM (`PanelHydroHwy`) lifts the fixed 1,600-panel BEM cap dynamically |
| **A22** | Single rigid-body vessel frame (no articulated hulls or flexible beams) | Rigid Body | `[CBT] + [DSE]` | **Medium–High** | Open | Articulated/hinged multi-segment rafts, flexing outrigger beams, towing |

---

## Detailed Assumption Breakdown

### Domain 1 — Hull Geometry, Topology & Articulated Appendages

#### **A1. Watertight Closed-Manifold & Zero Self-Intersection Requirement**
- **Where:** [src/geometry/mesh.ts](src/geometry/mesh.ts) (`validateWatertightMesh`, `mergeHullMeshesWithRanges`), [src/geometry/hullPresets.ts](src/geometry/hullPresets.ts#L734-L745), [src/physics/hydrostaticsCpu.ts](src/physics/hydrostaticsCpu.ts#L186-L192), [src/physics/panelHydroCpu.ts](src/physics/panelHydroCpu.ts#L583-L603).
- **What is assumed:** Every hull and appendage sub-mesh is a closed, outward-oriented 2-manifold that **never intersects** another sub-mesh. In `hullPresets.ts`, the sloop fin keel (`zTop = -0.65`) and spade rudder (`zTop = -0.54`) are manually positioned with tiny clearance gaps below the canoe hull so no triangle penetrates inside the hull volume.
- **Root Cause:** **`[AFD]` (Primary) + `[DSE]` (Secondary).** Gauss's divergence theorem (used to integrate exact volume & CB) double-counts overlapping volumes and breaks completely on open shells. Worse, Morino's BEM relies on the interior Dirichlet jump condition $\frac{1}{2}\phi_i + \sum C_{ij}\phi_j$: if an appendage panel's centroid lies inside the hull mesh, the closed hull subtends a solid angle of $+1$ instead of $0$, corrupting the linear system and causing wild pressure spikes or BiCGSTAB divergence.
- **Removal Difficulty:**
  - **Medium (Recommended KSP path — Avoid general CSG):** Design the ship builder around **guaranteed-non-intersecting parametric assemblies**—each hull body is lofted cleanly watertight, appendages mount flush to computed exterior surface normals (or with exact micro-clearance below the hull skin), and crossbeams/struts sit strictly above the design waterline or terminate cleanly on hull sockets.
  - **High (Arbitrary free-overlap 3D boolean CSG):** Supporting players shoving arbitrary shapes halfway through other shapes requires a rock-solid, zero-dependency, manifold-preserving 3D mesh boolean union engine (notoriously brittle in `float32`/`float64` with coplanar faces and sliver triangles that destabilize BEM).

#### **A2. Sealed Solid Hulls (No Open Cockpits, Bulwarks, or Downflooding)**
- **Where:** [src/geometry/hullPresets.ts](src/geometry/hullPresets.ts#L308-L310), [src/physics/hydrostaticsCpu.ts](src/physics/hydrostaticsCpu.ts).
- **What is assumed:** Every hull closes across its top sheer line with a watertight deck cap. Even if a player builds a canoe with `0.05 m` freeboard or rolls a frigate past `95°`, no water enters the interior—it behaves like an unsinkable sealed submarine whenever `totalMass < enclosedVolume × 1025`.
- **Root Cause:** **`[AFD]` (Primary) + `[DSE]` (Secondary).** Exact clipped-triangle hydrostatics assumes a single exterior fluid boundary; a true open hull with water pouring over the gunwale is a free-surface interior flooding + sloshing problem that surface pressure integration alone cannot represent.
- **Removal Difficulty:**
  - **Medium (Compartment/downflooding model):** Track discrete hull compartments / open deck hatches with a critical downflooding edge polyline; when any opening vertex submerges ($h > 0$), integrate inflow rate $Q \propto A_{\text{open}}\sqrt{2gh}$ into internal flood water mass items (dynamically increasing weight and free-surface list/CG shift).
  - **High:** True 3D open-shell interior free-surface water dynamics.

#### **A3. Single Centerline Vertical Rudder (`y = 0`, Pure `+Z` Rotation)**
- **Where:** [src/geometry/mesh.ts](src/geometry/mesh.ts#L44-L57), [src/geometry/mesh.ts](src/geometry/mesh.ts#L253-L288), [src/geometry/hullPresets.ts](src/geometry/hullPresets.ts#L69).
- **What is assumed:** A vessel has at most one `rudder?: RudderArticulation`. `applyRudderDeflection()` rotates vertices around `(hingeX, 0, z)` about body `+Z` (note: `by` is used directly without subtracting a `hingeY`).
- **Root Cause:** **`[DSE]` (Pure Demo Software Expedience).** Hydrostatics, Kelvin wake, and 3D BEM already operate on the live deformed `mesh.positions` with zero knowledge of where or how many rudders exist.
- **Removal Difficulty:** **Trivial / Low.** Generalize `rudder?` into `articulatedAppendages: ArticulatedFoil[]`, each carrying `{ vertStart, vertEnd, pivot: Vec3, axis: Vec3, controlChannel, gain, maxDeg }` using Rodrigues axis-angle rotation around arbitrary `(pivot, axis)`. Immediately unlocks twin catamaran rudders, bow rudders, steering oars, drop-down daggerboards, and leeboards.

#### **A4. Single Mirror-Symmetric Canoe Hull Generator**
- **Where:** [src/geometry/hullPresets.ts](src/geometry/hullPresets.ts#L132-L319).
- **What is assumed:** `generateClassicDisplacementHull()` produces one symmetric monohull centered on `y = 0` with one integrated centerline bar/full keel. `loftClosedRings()` mirrors quad triangulation diagonals across `j < halfRing` assuming port–starboard symmetry.
- **Root Cause:** **`[DSE]` (Primary)**, with one subtle **`[AFD]`** constraint: asymmetric quad triangulation across a symmetric hull introduces a small spurious `0°` yaw bias in low-order 3D BEM, so symmetric hull builders should preserve mirrored triangulation diagonals.
- **Removal Difficulty:** **Low.** `HullMesh` and `mergeHullMeshesWithRanges()` already accept arbitrary unions of disconnected watertight sub-meshes. Adding multi-hull placement `(offsetX, offsetY, offsetZ, scale, yaw)` plus crossbeams, asymmetric proa hull/ama sections, flat-bottomed chines/scows, and box/pontoon primitives works immediately in all three hydro solvers.

---

### Domain 2 — Hydrodynamics, Wave Resistance & 6-DOF Dynamics

#### **A5. BEM Kutta Trailing-Edge Detection Restricted to Near-Vertical Edges & Horizontal Wakes**
- **Where:** [src/physics/panelHydroCpu.ts](src/physics/panelHydroCpu.ts#L496-L520), [src/physics/panelHydroGpu.ts](src/physics/panelHydroGpu.ts#L528-L549).
- **What is assumed:** Sharp edges only shed Kutta lifting wakes if `Math.abs(edgeTan.z) > 0.55` (mostly vertical), `dot(nL, nR) < -0.15`, and `dot(avgN, localFlowDir) > 0.15`, and the wake direction is flattened horizontally (`vec3(localFlowDir.x, localFlowDir.y, 0)`).
- **Root Cause:** **`[AFD]` + `[DSE]` Hybrid.**
  - *Why `[DSE]` / heuristic guard:* Without the verticality filter, horizontal 90° bottom corners of the Frigate's timber bar keel or transom chines would satisfy downstream-facing sharp-edge checks and falsely shed lifting wakes! Because `HullMesh` didn't store semantic edge tags (`trailingEdge` vs `chine`), a geometric verticality heuristic was used.
  - *Where `[AFD]` kicks in:* Morino BEM itself handles arbitrary 3D lifting surfaces (horizontal T-foils, canted hydrofoils, winged keels) cleanly **when deeply submerged** if the wake extends along full 3D `localFlowDir` and `wNormal` isn't forced toward `portWorld`. However, if a horizontal foil approaches the free surface ($h < 1\text{ chord}$), the rigid-lid mirror breaks down (see **A6**).
- **Removal Difficulty:**
  - **Low–Medium (Submerged lifting appendages: winged keels, bilgeboards, canted leeboards, submerged T-foils):** Tag sharp trailing edges explicitly during foil mesh generation (`edgeRole: 'kutta' | 'separation'`), allow full 3D `wakeDir = localFlowDir`, and orient `wakeNormal` using the foil's local span/thickness basis instead of `portWorld`.
  - **High (Surface-piercing hydrofoilers):** Requires free-surface wave-depression, ventilation, and cavitation physics (see **A6**).

#### **A6. Flat Rigid-Lid Free Surface in BEM & Linear Deep-Water Wake (No Planing, Ventilation, or Cavitation)**
- **Where:** [src/physics/panelHydroCpu.ts](src/physics/panelHydroCpu.ts#L406-L413), [src/physics/kelvinWakeCpu.ts](src/physics/kelvinWakeCpu.ts#L82-L91).
- **What is assumed:**
  1. BEM clips submerged triangles against flat calm `z = waterLevelZ = 0` (ignoring ambient waves and Kelvin wake height) and mirrors across `z = 0` (exact only at $Fr \to 0$).
  2. Kelvin wake solves linearized deep-water potential waves (small wave steepness, infinite depth, no wave breaking).
  3. There is no dynamic planing lift (free-surface jet/spray root), no ventilated dry transom, and no foil cavitation/ventilation at high speed.
- **Root Cause:** **`[AFD]` (Primary) + `[CBT]` (Primary).** Nonlinear free-surface BEM (Rankine panel methods with iterative free-surface mesh deformation) or 3D two-phase Navier–Stokes CFD increases per-frame cost by 100×–10,000× and introduces severe free-surface mesh stability failures. This is why `ARCHITECTURE.md` explicitly scopes WindSim to displacement hulls (which matches Age-of-Sail ships and most cruising/classic yachts).
- **Removal Difficulty:**
  - **Medium (Semi-empirical planing supplement):** For lightweight wide flat-bottomed skiffs exceeding $Fr > 0.45$, add a Savitsky-style hydrodynamic stagnation lift pressure term on submerged shallow-deadrise bottom triangles facing forward-downward, plus simple suction cavitation clipping (`Cp_min = -sigma_cav(depth, U)`).
  - **Fundamental Redesign (First-principles planing/breaking/foiling):** Replacing linear wake + rigid-lid BEM with a nonlinear free-surface Rankine BEM or 3D SPH/VoF solver.

#### **A7. Streamlined `+X` Axis Bias in Viscous/Form Drag, d'Alembert Replacement & Global `vesselLength`**
- **Where:** [src/physics/hydrostaticsCpu.ts](src/physics/hydrostaticsCpu.ts#L212-L246), [src/physics/hydrostatics.wgsl](src/physics/hydrostatics.wgsl#L199-L216), [src/physics/panelHydroCpu.ts](src/physics/panelHydroCpu.ts#L548-L551), [src/physics/panelHydroCpu.ts](src/physics/panelHydroCpu.ts#L767-L793), [src/main.ts](src/main.ts#L694).
- **What is assumed:**
  1. `hydrostaticsCpu`/`wgsl` projects normal and tangential velocities onto hull `+X` (`fwdWorld`), attenuating forward normal drag by `longitudinalFormScale = 0.08` (when wake is active) and forward linear eddy drag by `0.03`.
  2. `panelHydroCpu`/`Gpu` replaces the entire longitudinal BEM pressure force along `flowDir` with Trefftz-plane induced drag (applied to force only, not torque!), and scales downstream-facing sharp-edge drag down by `1 - 0.82 * aftFace^2`.
  3. ITTC-57 friction evaluates a single ship-wide Reynolds number from `activePreset.dimensions.length` and `speedFwd`.
- **Root Cause:** **`[AFD]` (Primary) + `[DSE]` (Secondary).**
  - The d'Alembert projection (`[AFD]`) exists because constant-strength low-order BEM panels on coarse meshes suffer spurious non-zero pressure drag even on streamlined bodies in inviscid flow.
  - However, combining `longitudinalFormScale = 0.08`, zero BEM longitudinal pressure drag, and `82%`-attenuated transom sharp-edge drag assumes every hull is reasonably streamlined along `+X` (`[DSE]`). A blunt floating brick, wide flat-bowed barge, or a vessel sailing astern/sideways will under-predict bluff-body pressure separation drag along `+X`, and an asymmetric off-center drag distribution won't get yaw torque from the Trefftz-plane scalar force projection.
- **Removal Difficulty:** **Medium.**
  - Gate `longitudinalFormScale` per triangle by local face steepness $|\hat{\mathbf{n}}\cdot\hat{\mathbf{v}}_{\text{rel}}|$: fine streamlined bow entries ($|\hat{\mathbf{n}}\cdot\hat{\mathbf{v}}| < 0.35$) stay near `0.08` (letting Kelvin wake own wave drag), while genuinely blunt flat faces ($|\hat{\mathbf{n}}\cdot\hat{\mathbf{v}}| > 0.6$) retain realistic bluff-body separation drag (`~0.5–0.8`).
  - Use velocity-aligned flow projection instead of body `+X` for `vtCross`/`vtFwd`, and compute per-sub-hull Reynolds length $L_{\text{sub}}$ (so a slender 20 m outrigger and a 4 m ama each get accurate $C_F$).
  - Apply Trefftz induced drag at the circulation-weighted Kutta edge center of effort so asymmetric foils produce physically consistent yaw/pitch torque.

#### **A8. Fixed `128×128` Kelvin Wake Grid Sized Solely to `vesselLength`**
- **Where:** [src/physics/kelvinWakeCpu.ts](src/physics/kelvinWakeCpu.ts#L26-L47), [src/physics/kelvinWake.wgsl](src/physics/kelvinWake.wgsl#L11-L16), [src/physics/kelvinWakeGpu.ts](src/physics/kelvinWakeGpu.ts#L8).
- **What is assumed:** `domainSize = max(48, round(5.2 * vesselLength))` on a compile-time `128×128` grid (`dx ≈ 0.04 L`, sponge starting at `0.72 * halfL`), with 3 depth bands computed once from `draftTotal`.
- **Root Cause:** **`[CBT]` (Primary) + `[DSE]` (Secondary).** `N = 128` fits an entire 1D FFT row/column inside 128-thread WGSL workgroup shared memory (`1 KB`), executing 6 full 2D FFTs per substep well within ~1 ms. Scaling the box only to `vesselLength` is `[DSE]`: a wide catamaran/trimaran (`beam > length`) can have outriggers reach into the absorbing sponge layer (`dist > 0.72 * halfL`), while narrow multihull demihulls (`beam_demi < dx`) blur across a single grid cell and lose wave-resistance accuracy.
- **Removal Difficulty:**
  - **Low (Adaptive bounding box & depth bands):** Size `domainSize` from `max(length, beam) * 5.2` and dynamically size `[d0, d1, d2]` from actual submerged hull draft bounds.
  - **High (Resolving needle-thin wide-beam multihulls):** Upgrading to `256×256` (4× memory/work) or a two-level nested/anisotropic wake grid so thin hulls separated by wide crossbeams are well resolved without exploding GPU cost.

#### **A9. Omission of Hydrodynamic Added Mass & Added Inertia on the 6-DOF Hull Rigid Body**
- **Where:** [src/physics/rigidBody.ts](src/physics/rigidBody.ts#L127-L195), [src/physics/hydrostaticsCpu.ts](src/physics/hydrostaticsCpu.ts).
- **What is assumed:** The rigid body accelerates using only its dry structural mass $M$ and inertia $\mathbf{I}_{\text{body}}$, without the $6\times 6$ hydrodynamic added-mass tensor $\mathbf{M}_A$ of entrained seawater (which for a submerged hull in heave/sway/roll can equal 50%–200% of structural mass—and 500%+ for an empty hollow shell or wide flat barge!).
- **Root Cause:** **`[CBT]` (Primary) + `[AFD]` (Secondary).** Computing exact frequency-dependent added mass at every pose requires solving 6 additional BEM right-hand sides per frame (`[CBT]`). For heavy displacement presets, `cLinNormal` + `stepRigidBodyStabilized`'s `75%` opposing-velocity clamp masks the missing added mass. For **ultralight KSP designs** (empty hulls, balsa rafts, featherweight racing multihulls), missing added mass makes heave/pitch/roll unnaturally stiff and oscillatory (`[AFD]`), tripping the stabilization clamps continuously.
- **Removal Difficulty:** **Medium.** Two clean options:
  1. **Analytical/strip added-mass approximation (fast, dynamic):** Accumulate per-submerged-triangle directional added mass $\Delta m_{ij} \propto \rho A_{\text{wet}} L_{\text{char}} n_i n_j$ inside the hydrostatics pass (a tiny extra reduction!) and add it to the rigid body's effective $6\times 6$ mass matrix before inverting—zero extra BEM solves!
  2. **Precomputed 6-RHS zero-frequency BEM added-mass tensor:** Run `PanelHydroCPU` once at design waterline for unit surge/sway/heave/roll/pitch/yaw accelerations when a player finishes building a ship, caching $\mathbf{M}_A$ in body coordinates.

#### **A10. Zero Aerodynamic Windage on Dry Hull, Freeboard & Superstructure**
- **Where:** [src/physics/aeroVlmCpu.ts](src/physics/aeroVlmCpu.ts#L936-L947).
- **What is assumed:** Above-water hull triangles (`subFrac < 1`) receive **zero** aerodynamic force; only sail panels and one lumped rig scalar (`rigWindageArea` at `(0, 0, rigWindageZ)`) feel the wind.
- **Root Cause:** **`[DSE]` (Pure Demo Software Expedience).**
- **Removal Difficulty:** **Low.** Add a lightweight per-triangle pass (either on CPU or inside `hydrostatics.wgsl` for dry fraction `1 - subFrac`) computing bluff-body aerodynamic normal pressure + tangential drag using `evalTrueWindWorld(cen.z, wind)` relative to hull surface velocity. Instantly makes high-freeboard galleon sterncastles, giant floating barns, and bare-pole beam drift behave physically!

#### **A11. Starboard-Only, Zero-Pitch Quasi-Static Stability Analysis**
- **Where:** [src/physics/stability.ts](src/physics/stability.ts#L73-L131).
- **What is assumed:** `computeStabilityCurve()` sweeps only starboard heel $\phi \in [0^\circ, 160^\circ]$ at fixed `pitchRad = 0`.
- **Root Cause:** **`[DSE]` (Pure Demo Software Expedience).**
- **Removal Difficulty:** **Low.** Sweep $\phi \in [-160^\circ, +160^\circ]$ to report both port and starboard $GZ_{\max}$ / AVS (critical for asymmetric outrigger proas and unbalanced cargo), and optionally add a 5-step Newton/secant pitch-trim relaxation at each heel angle so slender-bowed hulls trim naturally as they heel.

---

### Domain 3 — Sailplan Topology, Cloth FSI & Aerodynamics

#### **A12. Four Hardcoded Sail Archetypes (`square`, `main`, `jib`, `gaff`)**
- **Where:** [src/geometry/sailplan.ts](src/geometry/sailplan.ts#L4), [L1053–1059](src/geometry/sailplan.ts#L1053-L1059), [L1232–1274](src/geometry/sailplan.ts#L1232-L1274), [L1302–1324](src/geometry/sailplan.ts#L1302-L1324), [L1383–1401](src/geometry/sailplan.ts#L1383-L1401); [src/physics/sailClothCpu.ts](src/physics/sailClothCpu.ts#L112-L118), [L232–245](src/physics/sailClothCpu.ts#L232-L245), [L279–283](src/physics/sailClothCpu.ts#L279-L283).
- **What is assumed:** Every sail's pinning edges, LRA tether geometry, spar tracks, corner hardware masses, conservative load-path routing, and Robin corner damping switch directly on `kind ∈ {'square', 'main', 'jib', 'gaff'}`.
- **Root Cause:** **`[DSE]` (Primary)**, with minor numerical tuning baked into the kind-specific corner hardware weights and load-path ratios. The underlying XPBD CST membrane, distance constraints, spar tracks, and cable constraints in `sailCloth.wgsl` are **already completely kind-agnostic**!
- **Removal Difficulty:** **Medium.** Replace `SailKind` branching with a **data-driven sail attachment descriptor**:
  - `pinnedEdges`: subset of `{luff, leech, head, foot}` or individual corner pins (enabling **spinnakers / kites** pinned only at head/tack/clew!).
  - `sparTracks`: arbitrary edge-to-spar tracks with configurable `looseMaxSag` (enabling **lateen yards**, **crab-claw spars**, **sprits**, and **Chinese junk full-length rigid batten spars**).
  - `cables`: arbitrary vertex-to-anchor unilateral/bilateral cables with hardware mass & load-path weights auto-derived from cable attachment topology.
  - `lraMode`: auto-generated unilateral LRA tethers from whichever vertices are pinned (`invMass == 0`).

#### **A13. Centerline `y = 0` Rig Pivots & Heuristic Fairlead/Halyard Anchors**
- **Where:** [src/geometry/sailplan.ts](src/geometry/sailplan.ts#L248-L254), [L333–356](src/geometry/sailplan.ts#L333-L356), [L459–558](src/geometry/sailplan.ts#L459-L558).
- **What is assumed:** `rotAroundZ(p, pivotX, angle)` pivots strictly around `(pivotX, y = 0)`. Topping lifts, peak halyards, travelers, and jib fairleads are generated from hardcoded centerline/half-beam heuristics (`vec3(travX, 0, travZ)`, `±leadY`).
- **Root Cause:** **`[DSE]` (Pure Demo Software Expedience).**
- **Removal Difficulty:** **Low.** Replace `pivotX` with full 3D `(pivot: Vec3, axis: Vec3)` (unlocking twin catamaran masts at `y = ±4 m` and canted/raked masts), and bind cable anchors directly to explicit deck/hull/spar hardpoint coordinates placed by the ship builder (with automatic snapping onto the nearest deck/hull surface).

#### **A14. Structured `(nu × nv)` Thin-Surface Quad-Grid Sails Only**
- **Where:** [src/geometry/sailplan.ts](src/geometry/sailplan.ts#L990-L1177), [src/physics/aeroVlmCpu.ts](src/physics/aeroVlmCpu.ts#L427-L619), [src/physics/sailClothCpu.ts](src/physics/sailClothCpu.ts#L57-L73), [src/physics/sailCloth.wgsl](src/physics/sailCloth.wgsl#L437-L471).
- **What is assumed:** Every aerodynamic device is an infinitely thin, topologically rectangular `(nu × nv)` quad patch (`2:1` subdivided to `(2nu × 2nv)`). Triangular sails (Bermudan main, jibs) are represented as quads with a tiny 6% headboard so panels don't degenerate to zero area.
- **Root Cause:** **`[AFD]` + `[CBT]` Hybrid.**
  - *`[AFD]` (Aerodynamic model):* Vortex-Ring Lattice (VLM) mathematically models thin lifting sheets; it **cannot** model viscous spinning-cylinder **Flettner rotors** (Magnus effect) or thick low-aspect-ratio solid airfoil thickness effects.
  - *`[CBT]` (GPU cloth parallelism):* The 8-color checkerboard CST partitioning, 6-color distance partitioning, and zero-atomic 4-quadrant normal gather (`iL, iR, iD, iU`) rely on a structured 2D quad grid.
- **Removal Difficulty:**
  - **Medium (Triangular/curved historical rigs & Flettner rotors):** Lateen, crab-claw, lug, junk, and spinnaker sails all map cleanly onto structured `(nu × nv)` quad grids (using small non-degenerate tip margins and curved edge corner evaluators). **Flettner rotors** can be added cleanly as a separate analytical Magnus-force component ($C_L(\text{spin ratio}), C_D(\text{spin ratio})$) summed alongside UVLM without touching the VLM matrix.
  - **High (Unstructured cloth meshes or thick 3D aero-BEM wingsails):** Arbitrary polygon cloth needs general graph coloring and atomic/scatter normals; thick 3D rigid wingsails would reuse a Morino aero-BEM pass (note: rigid wingsails can actually be approximated very well in UVLM as stiff cambered/zero-camber thin sheets!).

#### **A15. Global Ship-Wide Square-Sail Leading/Trailing Edge Reversal**
- **Where:** [src/physics/aeroVlmCpu.ts](src/physics/aeroVlmCpu.ts#L463), [L492](src/physics/aeroVlmCpu.ts#L492), [L211](src/physics/aeroVlmCpu.ts#L211).
- **What is assumed:** `reverseSquare = awaRad < -0.05` flips leading/trailing edges for **every** square sail on the vessel simultaneously using global ship apparent wind angle, assuming every square sail's `u = 0` edge is Port and `u = 1` is Starboard.
- **Root Cause:** **`[DSE]` (Pure Demo Software Expedience).**
- **Removal Difficulty:** **Low.** Track a per-sail flip bit `reverseMask` using each sail's local mean chord vector dotted against its local apparent wind vector (with small hysteresis deadband so panels don't chatter at dead-downwind $180^\circ$), and re-seed only that sail's free-wake strip on flip.

#### **A16. Fixed Meter-Scale Multi-Sail Wind Shadow & No Water Drag on Knocked-Down Sails**
- **Where:** [src/physics/aeroVlmCpu.ts](src/physics/aeroVlmCpu.ts#L761-L786), [src/physics/aeroVlm.wgsl](src/physics/aeroVlm.wgsl#L181-L197).
- **What is assumed:**
  1. Wind shadow activates strictly for downstream distances `0.4 m < distDown < 38.0 m` with `decay = 1 / (1 + 0.08 * distDown)` and cap `0.52`, regardless of vessel scale.
  2. When a sail panel dips below $z = 0.4\text{ m}$ during a knockdown, `airFrac` smoothly zeroes aerodynamic force, **but** no seawater drag or added mass is applied to the submerged canvas/spars—meaning a capsized mast plunges into the ocean almost frictionlessly.
- **Root Cause:** **`[DSE]` (Primary) + `[CBT]` (Secondary).** Analytical cone-shadowing avoids a 3D viscous air wake solver (`[CBT]`), while hardcoding meter thresholds and omitting underwater sail drag are `[DSE]`.
- **Removal Difficulty:** **Low.** Normalize shadow range and decay length by upstream panel characteristic chord $\sqrt{A_j}$ (e.g., `0.3..15 × L_ref`), and when `colloc.z < waterZ`, add a simple bluff-plate seawater drag force ($C_d \approx 1.4, \rho = 1025$) on submerged sail panels & spar segments (clamped smoothly to avoid explicit-step explosions).

#### **A17. One-Way Inertial Coupling From Cloth to Hull Rigid Body**
- **Where:** [src/physics/sailClothCpu.ts](src/physics/sailClothCpu.ts), [src/main.ts](src/main.ts#L650-L756).
- **What is assumed:** Aerodynamic forces enter the hull rigid body directly from UVLM's `panelForces` summed about `posCG`, rather than via the physical reaction impulses at the mast pins, gooseneck, and sheet blocks. Cloth/spar inertia accelerates in the hull-local frame without imparting equal-and-opposite reaction forces back onto the hull.
- **Root Cause:** **`[AFD]` + `[CBT]` Hybrid.** In steady sailing, $\sum \mathbf{F}_{\text{panel}} \equiv \sum \mathbf{F}_{\text{attachment}}$ identically. However, feeding raw 10-substep XPBD constraint impulses explicitly into a 60 Hz hull rigid body can trigger violent explicit mass-ratio FSI instability on lightweight boats unless solved monolithically or at matched substeps.
- **Removal Difficulty:** **Medium–High** to do fully two-way inertially (requires accumulating frame-averaged cable/pin reaction impulses or modeling heavy booms/yards as coupled rigid bodies). For a KSP ship designer, keeping UVLM forces for aerodynamic drive while optionally adding clamped inertial reaction impulses for massive articulated spars is usually sufficient.

---

### Domain 4 — Controls, Physical Mass Derivation & Structural Integrity

#### **A18. Fixed 3-Channel Global Sail Trim & Hardcoded Auto-Trim Schedule**
- **Where:** [src/geometry/sailplan.ts](src/geometry/sailplan.ts#L6-L17), [L1449–1501](src/geometry/sailplan.ts#L1449-L1501), [src/main.ts](src/main.ts#L582-L615), [src/ui/hud.ts](src/ui/hud.ts#L286-L353).
- **What is assumed:** Every sail on the ship is driven by one of 3 global trim angles (`yardBraceDeg`, `mainSheetDeg`, `jibSheetDeg`) + global `reefFrac`. Auto-trim uses a fixed lookup curve of `absAwaDeg` assuming conventional forward-sailing monohull rigs.
- **Root Cause:** **`[DSE]` (Pure Demo Software Expedience).**
- **Removal Difficulty:** **Low–Medium.** Replace the 3 hardcoded fields with **user-assignable control groups** (e.g., `Fore Yards`, `Main/Mizzen Yards`, `Port Main`, `Stbd Main`, `Headsails`, plus optional rudder/sail coupling for steering without a rudder!). For generalized auto-trim, compute each sail's optimal sheet/brace angle locally by aligning its mean chord to a target attached angle of attack ($\alpha_{\text{target}} \approx 14^\circ\text{–}18^\circ$ upwind/reaching, maximizing normal projection downwind) given its local apparent wind vector.

#### **A19. Detached Hand-Authored Mass, Inertia & Scalar Rig Windage**
- **Where:** [src/geometry/hullPresets.ts](src/geometry/hullPresets.ts#L563-L818), [src/geometry/sailplan.ts](src/geometry/sailplan.ts#L666-L667), [src/physics/mass.ts](src/physics/mass.ts).
- **What is assumed:** `defaultMassItems` and `rigWindageArea` / `rigWindageZ` are hand-typed constants disconnected from the actual hull mesh and rig geometry. If a player doubles mast height, thickens a keel, or stretches a hull, mass/CG/inertia and rig drag do **not** update automatically.
- **Root Cause:** **`[DSE]` (Pure Demo Software Expedience).**
- **Removal Difficulty:** **Low.** Derive structural mass/CG/inertia directly from geometry + material presets:
  - **Hull shell:** integrate triangle area $\times$ planking thickness $\times$ material density (oak, pine, steel, carbon) + exact triangle-mesh inertia (tetrahedral volume moments for solid lead bulbs/keels, thin-shell triangle moments for hollow hulls).
  - **Masts & spars:** compute exact cylinder mass, inertia, and projected windage area/center directly from each placed spar's `(p0, p1, r0, r1, woodDensity)`.
  - Keep user-placed cargo, cannons, crew, and internal ballast as explicit `MassItem` entries on top!

#### **A20. Unbreakable Structures & Zero Part-Failure Simulation**
- **Where:** Entire physics stack (`sailClothCpu.ts`, `rigidBody.ts`, `panelHydroCpu.ts`).
- **What is assumed:** Masts never snap, shrouds/sheets never part, sails never rip, and crossbeams never crack—even if a player mounts a 60 m frigate rig on a 5 m rowboat in a 35 kn gale.
- **Root Cause:** **`[DSE]` (Pure Demo Software Expedience).** Notably, the physical loads needed to drive realistic failure are *already computed every frame*: UVLM exports per-panel 3D forces (summable into mast root bending moment $M_{\text{root}} = \sum (z_i - z_{\text{deck}}) F_{\perp,i}$), XPBD computes per-cable tension (`|dLam| * invDtSubSq`), and hydrostatics/BEM compute per-sub-hull forces (giving catamaran crossbeam wracking moments).
- **Removal Difficulty:**
  - **Low–Medium (KSP-style structural failure & demasting):** Compare live mast root bending moment against section modulus $\sigma_{\max} \frac{\pi r^3}{4}$ (boosted by intact standing rigging stays), sheet tension against rope breaking strength, and cloth peak tension against canvas tear strength. Exceeding limits triggers HUD stress warnings → snapped/disabled mast & furled/torn sail (updating mass/inertia & rebuilding the sail mesh cleanly).
  - **High:** Simulating snapped masts/sails as separate floating, colliding, tangled 6-DOF debris bodies.

---

### Domain 5 — Computational Budgets, GPU Limits & Multi-Body Constraints

#### **A21. Static GPU Buffer Capacities & Quadratic $O(N^2)$ BEM/UVLM Scaling**
- **Where:** [src/physics/panelHydroGpu.ts](src/physics/panelHydroGpu.ts#L181-L183) (`MAX_PANELS = 1600`, `MAX_KUTTA = 128`, `maxMeshTris = 4096`), [src/physics/aeroVlmGpu.ts](src/physics/aeroVlmGpu.ts#L30) (`MAX_PANELS = 256`, `MAX_WAKE_RINGS = 384`), [src/physics/sailClothGpu.ts](src/physics/sailClothGpu.ts#L22-L23) (`MAX_VERTS = 1280`, `MAX_PACKED_VEC4 = 16384`, `64` cables, `32` capsules), plus `V_STRIDE` constants in `panelHydro.wgsl` and `aeroVlm.wgsl`.
- **What is assumed:** In `GPU (WGSL)` mode, any vessel must fit within those fixed ceilings (in the default `WASM` C++/Highway engine, `PanelHydroHwy` allocates dynamically with no 1,600-panel BEM cap, verified on the 1,691-panel Twin-Mast Ocean Catamaran). The existing 12-sail Frigate already consumes **66%** of the WebGPU UVLM budget (`168 / 256` panels), **67%** of cloth vertices (`862 / 1280`), and **68%** of active BEM panels (`~1,090 / 1,600`). Without an allocator, a player building a 24-sail super-galleon or a 4-hull multi-keel monster would overflow WebGPU caps silently (truncated panels/vertices!).
- **Root Cause:** **`[CBT]` (Primary) + `[DSE]` (Secondary).**
  - *`[CBT]` (Quadratic scaling):* Dense BEM ($N^2$ matrix assembly + $2\times 14$ BiCGSTAB matvecs) and UVLM ($N^2$ Biot–Savart matrix + $N \cdot N_{\text{wake}}$ wake induction) scale quadratically. Pushing `MAX_PANELS` to `4096` BEM or `1024` UVLM would increase GPU time ~6–16×, dropping below interactive frame rates on mid-range GPUs.
  - *`[DSE]` (Static caps & no budget allocator):* Hardcoding per-sail `(nu, nv)` and per-hull `(stations, profileSteps)` instead of dynamically allocating mesh resolution across whatever parts the player builds.
- **Removal Difficulty:**
  - **Low (Smart Adaptive Mesh Budget Allocator + Safe Ceiling Bump):** When compiling a player's vessel blueprint for simulation, automatically distribute a target triangle budget (`~1,400` submerged BEM tris) across hulls/appendages weighted by area/importance, and distribute a target UVLM panel budget (`~220–320` panels, bumping `AeroVlmGPU` to `MAX_PANELS = 384`, `MAX_WAKE_RINGS = 512`, `SailClothGPU` to `MAX_VERTS = 2048`, `maxCables = 128`, `maxCaps = 64`) across all placed sails weighted by sail area! A 30-sail monster gets `3×3` or `2×3` VLM panels per sail (still `4×6` fine cloth!) and runs smoothly at 60 FPS with zero silent overflow.
  - **High (Unbounded high-resolution scaling > 2,500 BEM / > 512 UVLM panels):** Requires Fast Multipole Method (FMM), Barnes–Hut treecode, or hierarchical low-rank ($\mathcal{H}$-matrix) matrix–vector products on GPU.

#### **A22. Single Rigid-Body Ship Frame (No Articulated Hulls or Flexing Beams)**
- **Where:** [src/physics/rigidBody.ts](src/physics/rigidBody.ts), [src/main.ts](src/main.ts).
- **What is assumed:** All hulls, crossbeams, keels, and masts move rigidly together as one 6-DOF frame (only rudder vertices and sailcloth/booms move in body-local space).
- **Root Cause:** **`[CBT]` + `[DSE]` Hybrid.** Multi-body hinge/spring constraints between floating hulls require either partitioned per-body BEM/hydrostatics or multi-body XPBD/LCP constraint solvers.
- **Removal Difficulty:** **Medium–High.** Not needed for 95% of classic/experimental sailing ships (monohulls, catamarans, trimarans, proas), only if players want articulated floating trains, hinged wave-piercing outriggers, or towed barges.

---

## Practical Roadmap: Unlocking a KSP-Style Ship Designer Without Rewriting the Core PDEs

The most encouraging takeaway from this audit is that **almost everything needed for a wildly fun, physically honest "KSP for the Age of Sail" lives in the `[DSE]` (Low / Medium) tier**—the 5 first-principles solvers already do the hard physics!

### Phase 1 — High-Leverage `[DSE]` Generalizations (Largely Shipped in `designer.html` — see [SHIP_DESIGNER.md](./SHIP_DESIGNER.md)!)
1. **Composable Vessel Blueprint Schema (`✅ Shipped`):** Multi-hull placement (monohull, catamaran, trimaran), multi-rudder articulation (`A3`, `A4`), arbitrary `(x, y, z)` masts, first-class standing stays (`stays[]`), and elevated mast-block / flying-halyard rigging (`A13`), plus guaranteed-watertight non-intersecting parametric part assembly (`A1`). *(Remaining: asymmetric proas, cloth-to-moving-boom sheet anchors, custom deck cleats, angled steering oars/leeboards.)*
2. **Automatic Geometry-Derived Mass, Inertia & Windage (`✅ Mass & Rig Shipped` / `A10 Open`):** Hull shell mass, spar/canvas mass & CG, and rig windage derive directly from geometry in Shipyard (`A19`); dry-hull aerodynamic windage (`A10`) remains open.
3. **Data-Driven Sail Attachments & Per-Group Trim (`✅ Shipped` / `A15 Open`):** Generalized `SailAttachmentSpec` (unlocking Square, Bermudan, Gaff, Jib/Staysail, Lateen, Spritsail, Chinese Junk, and Spinnaker rigs — `A12`) and user-assignable multi-channel trim groups + per-group Auto-Trim (`A18`). Per-sail square-edge reversal (`A15`) remains open.
4. **Adaptive Panel/Vertex Budget Allocator & Wake Domain (`✅ Allocator & Wake Box Shipped` / `A11 Open`):** Shipyard auto-scales hull stations and sail `(nu, nv)` cleanly inside GPU limits (`A21`) and sizes the Kelvin wake box to `max(L, overallBeam)` (`A8`). Symmetric `±160°` stability sweep (`A11`) remains open.

### Phase 2 — Targeted Numerical Upgrades (Handling Extreme / Silly Builds Gracefully)
5. **Bluff-Body Drag & Knocked-Down Sail Water Drag (`A7`, `A16`):** Steepness-gated longitudinal form drag for blunt barges/sideways craft, chord-scaled wind shadow, and seawater drag on submerged sails during capsizes.
6. **Approximate Hydrodynamic Added Mass (`A9`):** Per-triangle directional added mass so ultralight rafts and racing multihulls heave/roll smoothly without tripping explicit-damping clamps.
7. **Structural Stress & KSP Demasting (`A20`) + Compartment Downflooding (`A2`):** Real-time mast bending & rigging tension meters with snap/furl failure states and optional open-deck flooding.
8. **Explicitly Tagged Non-Vertical BEM Foils (`A5`) & Optional Magnus Rotors (`A14`):** Unlock winged keels, canted leeboards, submerged T-foils, and Flettner rotor experiments.

### Deliberate Boundaries to Keep Out of Scope (Unless Fundamental Redesign Is Desired)
- Arbitrary freely intersecting CSG meshes (`A1` free CSG) — enforce clean modular/socketed watertight hulls instead.
- First-principles planing jets, breaking waves, and surface-piercing ventilated hydrofoilers (`A6`) — keep displacement physics (with optional semi-empirical planing lift if desired later).
- Unbounded > 2,500-panel dense BEM/UVLM meshes (`A21` FMM) — rely on adaptive panel budget allocation instead.
