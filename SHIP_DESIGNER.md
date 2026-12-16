# WindSim Shipyard — Interactive Sailboat Designer & Sea Trials Guide

This document is the architectural, data-model, and extension reference for **WindSim Shipyard** (`designer.html`, `src/designer/`), WindSim's interactive "Kerbal Space Program for the Age of Sail" vessel builder and sea-trials workbench.

> **Companion Sailboat Docs:**
> - **[ARCHITECTURE.md](./ARCHITECTURE.md)** — Core sailboat simulation architecture, coordinate conventions, shared WebGPU renderer, and test/parity baselines (`index.html`, `src/geometry/`, `src/physics/`, `src/render/`).
> - **[SAILBOAT_NUMERICS.md](./SAILBOAT_NUMERICS.md)** — Mathematical formulations and discretizations of the 5 coupled WebGPU/CPU physics solvers.
> - **[SAILBOAT_ASSUMPTIONS.md](./SAILBOAT_ASSUMPTIONS.md)** — Audit of baked-in assumptions (`A1`–`A22`), tracking which `[DSE]` limitations have been lifted by Shipyard and which remain for future milestones.

---

## 1. Design Goals & Two-Mode UX Flow

WindSim Shipyard separates **vessel authoring** from **live physics sea trials** while reusing the exact same 5-solver WebGPU/CPU simulation engine (`Hydrostatics`, `KelvinWake`, `PanelHydro BEM`, `AeroVlm UVLM`, `SailCloth XPBD`) without modifying any core WGSL compute shaders.

```mermaid
flowchart LR
    subgraph Design["Design Mode (Shipyard — No Physics)"]
        S1["Step 1: Hull & Keel\n(Blueprints · 3 Families · Mono/Cat/Tri · Hull Material)"] --> S2["Step 2: Masts & Stays\n(Arbitrary Masts · Bowsprit · Standing Stays)"]
        S2 --> S3["Step 3: Sails\n(8 Sail Types · Composable Staysails · Target Mast)"]
        S3 --> S4["Step 4: Trim & Mass\n(Named Trim Channels · Auto/Manual Ballast · Cargo)"]
        S1 -.-> Inspect["Live Naval Inspector\nGM0, GZ(phi), CE vs CLR, GPU Budgets"]
        S2 -.-> Inspect
        S3 -.-> Inspect
        S4 -.-> Inspect
    end
    Design -->|"Launch Sea Trials ▶"| Test["Sea Trials Mode\n(Live 5-Solver WebGPU/CPU Physics\n+ Dynamic Multi-Channel Trim HUD)"]
    Test -->|"◀ Return to Designer"| Design
```

### Key UX & Lifecycle Properties
1. **Initial State (`mode = 'design'`):** Opens centered on a stationary vessel (`blank_hull` by default, with 7 additional rigged starter templates available) in Step 1 (`Hull & Keel`). The 4-step navigation tabs (`Hull & Keel`, `Masts & Stays`, `Sails`, `Trim & Mass`) remain anchored directly beneath the Shipyard header across all steps; **Starting Blueprint & Save / Load** and **Hull Material** live in Step 1, **Masts & Bowsprit** and **Standing Stays** live in Step 2, **Static Rig Articulation Preview**, multi-mast **Target Mast** selection, and sail authoring live in Step 3, and **Sail Trim Control Channels**, **Keel Ballast**, and **Custom Cargo, Cannons & Crew** live in Step 4. No physics stepping occurs; the ocean waterplane is hidden (`hideWater: true`) and replaced by a studio waterline metric grid (`z = 0`), hull axis arrows, `CG`/`CB`/`CE`/`CLR` balance markers, and active mast/stay/sail selection highlights.
2. **Coalesced Live Rebuilds:** Rapid slider drags set a single dirty-level flag (`pendingDesignDirty: 'hull' | 'rig' | 'mass'`) that flushes once per `requestAnimationFrame`:
   - `'hull'`: rebuilds watertight hull + appendages → re-uploads to `hydroGPU` & `wakeGPU` → rebuilds rig/sails & mass → recomputes calm-water stability & waterline metrics → rebinds `renderer.setVesselMeshes(...)`.
   - `'rig'`: rebuilds masts/sails/spars & rig mass → updates `renderer.updateRigAndSailMeshes(...)` → recomputes stability & waterline metrics.
   - `'mass'`: recomputes `MassProperties`, `StabilitySummary`, and equilibrium sinkage `z` → dispatches `hydroGPU.dispatchMetricsOnly(...)`.
3. **Zero-Churn GPU Lifecycle Across Design ↔ Test:** All 5 GPU solver objects (`KelvinWakeGPU`, `HydrostaticsGPU`, `PanelHydroGPU`, `AeroVlmGPU`, `SailClothGPU`) are instantiated once in `bootstrapDesigner()` and reused cleanly across mode switches (`uploadMesh`, `setConfig`, `uploadMeshTopology`, `reset()`), gated by `frameInFlight` so `mapAsync` readbacks can never race or abort.

---

## 2. Module Map (`src/designer/` & Shared Core Hooks)

| File | Responsibility |
| :--- | :--- |
| [designer.html](designer.html) | Multi-page Vite entry point mounting `#gpu-canvas`, `#hud-root`, and `src/designer/designerMain.ts`. |
| [src/designer/vesselBlueprint.ts](src/designer/vesselBlueprint.ts) | Serializable `VesselBlueprint` (`version: 1`) JSON schema, `StayBlueprint` / `StayEndpoint` standing-rigging schema, composable sail rigging fields (`luffMount`, `sailCut`, `headSpar`, `clewLead`), material density specs (`HULL_MATERIAL_SPECS`), sail labels, and deep-clone helper. |
| [src/designer/hullBuilder.ts](src/designer/hullBuilder.ts) | Parametric hull generators (`classic`, `wigley`, `hardChine`), multihull assembly (`monohull`, `catamaran`, `trimaran`), guaranteed-non-intersecting keel/rudder placement, Gauss-divergence design waterline volume & CLR estimator, and geometry-derived mass/ballast compiler (`buildBlueprintMassItems`). |
| [src/designer/rigBuilder.ts](src/designer/rigBuilder.ts) | Arbitrary 3D mast, bowsprit & standing-stay resolver, unified composable fore-and-aft + 8-archetype sail compiler, adaptive GPU mesh budget allocator, geometry-derived rig mass/windage, area-weighted 3D Center of Effort (`ceLocal`), generalized multi-group Auto-Trim (`computeBlueprintAutoTrim`), and smart part/stay/staysail factories (`createDefaultMastForHull`, `createDefaultStayForHull`, `createDefaultSailForMast`, `createComposableSailPreset`). |
| [src/designer/starterTemplates.ts](src/designer/starterTemplates.ts) | 8 ready-to-sail or blank starter blueprints showcasing all hull families, multihull layouts, sail archetypes, composable staysail schooner rigs (`Cherubini 48 Staysail Schooner`), and multi-channel trim groups. |
| [src/designer/designerUi.ts](src/designer/designerUi.ts) | Dual-mode UI controller: top mode bar (vessel name, `Launch Sea Trials ▶` / `◀ Return to Designer`, cross-page links), Design Mode 4-step workbench (`Hull & Keel`, `Masts & Stays`, `Sails`, `Trim & Mass`) & Naval Architecture Inspector, and Sea Trials Mode dynamic multi-group trim HUD & telemetry. |
| [src/designer/designerMain.ts](src/designer/designerMain.ts) | Application entry point, Design Mode studio overlay builder (`buildDesignOverlayLines`), coalesced rebuild loop, `enterTestMode()` / `enterDesignMode()` transitions, and 5-solver Sea Trials physics + 4-solver parity runner. |
| [src/designer/designer.css](src/designer/designer.css) | Dedicated top-band layout (`padding-top: 62px` so the mode bar never overlaps side panels), stepper tabs, item cards, budget bars, and trim-group boxes. |
| [tests/designer.test.ts](tests/designer.test.ts) | 8 Vitest integration tests covering watertightness/stability across all templates & hull matrices, twin catamaran rudder BEM yaw torque, coupled UVLM + XPBD Cloth FSI for all 8 sail types, independent multi-group bracing, GPU budget allocation & honest rig-mass stability scaling, `0°` tack continuity across both tacks, slanted-luff leech isometry / designed upper twist / boom vang / fairlead car physics, and Cherubini 48 Staysail Schooner composable rigs (`boomed_staysail`, `topmast_staysail`, sparless `fisherman_staysail`). |

### Shared Core Generalizations Added for Shipyard
All core WGSL shaders (`hydrostatics.wgsl`, `kelvinWake.wgsl`, `panelHydro.wgsl`, `aeroVlm.wgsl`, `sailCloth.wgsl`) remain **unchanged**. Targeted `[DSE]` generalizations were added cleanly to shared geometry/CPU topology helpers (100% backward-compatible with `index.html` and all 34 original tests):
- **[src/geometry/mesh.ts](src/geometry/mesh.ts):** Optional `hingeY?: number` on `RudderArticulation` and `applyRuddersDeflection()` for multi-rudder articulation (`A3`).
- **[src/geometry/hullPresets.ts](src/geometry/hullPresets.ts):** Exported `loftClosedRings()` so custom hull families reuse exact port–starboard mirrored quad triangulation diagonals.
- **[src/geometry/sailplan.ts](src/geometry/sailplan.ts):** Extended `SailKind` to 8 types, added optional `SailAttachmentSpec` (`pinnedEdges`, `pinnedCorners`, `sparTracks`, `lraMode`, `loadRouteMode`, `riggedCorners`, `reversibleEdges`, `bellyMode`, `stretchCompliance`, `headboardEdge`, `clewVFrac`), added `standingStays` to `VesselSailPlan`/`BuiltSailMesh`, added `vangFrac` / `jibCarFrac` and per-group `groupAnglesDeg` / `groupReefFrac` / `groupVangFrac` / `groupJibCarFrac` to `SailTrimState` (`A12`, `A18`), exported `rotAroundAxisZ()`, `rotAroundAxis3D()`, `luffRotAngleForAzimuth()`, `computeBoomVangCable()`, and `appendTaperedSpar()` (`A13`), wired designed upper twist (`twistRad`) into `evalDesignedCamberedPoint()`, and added bilateral tip-board stiffening (`headboardEdge = 'head' | 'foot' | 'both'`) plus full-span bent-leech high-clew vertex routing (`vClew`).
- **[src/physics/sailClothCpu.ts](src/physics/sailClothCpu.ts):** Generalized `computePinTargets()` to bilinear corner interpolation (exact for any pinned edge or corner), preserved cable `visualBoomFrac` metadata during dynamic rigging refresh, and switched `distributeAeroForcesToCloth()` to read data-driven `sr.loadRouteMode` and `sr.riggedCornerMask`.
- **[src/render/webgpuRenderer.ts](src/render/webgpuRenderer.ts):** Added optional `RenderOptions` fields (`hideWater`, `showRiggingLines`, `clearColor`, `customLines`, `cameraFollowHull`) for clean studio rendering without adding a new shader pipeline, standing-stay wire rendering (`standingStays`), and diagonal boom-span cable rendering (`visualBoomFrac`) for Bermudan boom vangs.

---

## 3. `VesselBlueprint` Schema (`version: 1`)

Every custom vessel is fully captured by a single JSON-serializable `VesselBlueprint` object ([src/designer/vesselBlueprint.ts](src/designer/vesselBlueprint.ts)) with export/import (`*.windsim.json`):

```ts
interface VesselBlueprint {
  version: 1;
  name: string;
  description: string;
  hull: HullDesignParams;          // family, layout, material, dimensions, family-specific shape params, multihull spacing
  keel: KeelDesignParams;          // 'none' | 'bar' | 'fin' | 'twinFin' + chords, depth, bulb, twin spacing
  rudder: RudderDesignParams;      // 'transom' | 'spade' | 'none' + chord, depth, xFrac, thickness
  bowsprit: BowspritBlueprint;     // enabled, length, steeve angleDeg, radius
  masts: MastBlueprint[];          // arbitrary array: id, name, xFrac, yOffset, height, rakeDeg, baseRadius, spreaders
  stays?: StayBlueprint[];         // optional explicit standing stays: id, name, from/to StayEndpoints (bow/bowsprit/deck/mast)
  trimGroups: TrimGroupBlueprint[];// arbitrary named channels: id, name, controlKind ('brace' | 'sheet')
  sails: CustomSailBlueprint[];    // arbitrary array referencing mastId, optional stayId, trimGroupId & composable rig fields
  mass: BallastAndMassBlueprint;   // autoBallast, ballastKg, ballastXFrac, customItems: MassItem[]
}
```

---

## 4. Parametric Hull, Multihull & Mass Architecture (`hullBuilder.ts`)

### 4.1 Supported Hull Families & Extensibility Pattern
Each hull family implements a `SingleHullEval` (`halfBeamAt(x)`, `sheerZAt(x)`, `bottomZAt(x)`) and generates closed CCW cross-section rings lofted via `loftClosedRings()`:
1. **`classic` — Classic Parametric Displacement Hull:** Generalized wineglass/U-bilge/hard-chine monohull or demihull with configurable `maxBeamPos`, `bowFullness`, `transomFraction`, `wineglass`, `tumblehome` (negative = flare, positive = warship inward tumblehome), `rocker`, `chineHardness`, and optional integrated timber bar/full keel.
2. **`wigley` — Generalized Parabolic / Analytical Slender Hull:** Half-beam $\propto (1 - |2u - 1|^{p_x})(1 - |z/T|^{p_z})$ with configurable longitudinal (`longitudinalExp`) and vertical (`verticalExp`) exponents plus optional bow/stern sheer.
3. **`hardChine` — Sharpie / Barge / Flat-Bottomed Hull:** Flat or shallow-V bottom (`bottomWidthFrac`, `deadriseDeg`) meeting crisp planar flared sides with configurable `bowTaper` (pointed sharpie to blunt scow/barge), `transomFraction`, and `rocker`.

**How to add future academic hull parametrizations (e.g., NURBS/B-Spline, Lackenby $C_P$/LCB shift, Series 60, Delft Systematic Yacht Series):**
1. Add the new discriminant to `HullFamily` and its optional/default parameters to `HullDesignParams` in [vesselBlueprint.ts](src/designer/vesselBlueprint.ts).
2. Add its analytic evaluator branch in `makeSingleHullEvaluator()` and its ring generator branch in `generateSingleParametricHull()` in [hullBuilder.ts](src/designer/hullBuilder.ts), preserving strictly positive stem/stern half-width (`>= 0.018 m`) so end caps stay non-degenerate and `loftClosedRings()` preserves mirrored diagonals.
3. Add its parameter slider block in `appendHullStepContent()` in [designerUi.ts](src/designer/designerUi.ts) and include the new family in the watertight matrix test in [tests/designer.test.ts](tests/designer.test.ts).

### 4.2 Guaranteed Watertight, Non-Intersecting Assembly (`A1`, `A3`, `A4`)
- **Multihulls:** Catamaran demihulls sit at $y = \pm S/2$ with watertight box crossbeams placed strictly between inner gunwales (`spanY = spacing - beam - 0.14`) above `z = 0.88 * freeboard`, plus a raised centerline spine pod for clean centerline mast stepping. Trimarans place slender parabolic outrigger amas at $y = \pm S_{\text{ama}}$ with strictly non-overlapping port/starboard crossbeams.
- **Appendage Clearance:** Detached `fin` / `twinFin` keels and `spade` rudders sample `minBottomZOver(xMin, xMax)` along the actual hull bottom profile and set `zTop = minBottomZ - 0.04` (transom rudders sit at `xLE = -length/2 - 0.06`), guaranteeing zero sub-mesh self-intersection for Morino BEM regardless of user draft/rocker edits.
- **Twin Rudders:** On catamarans, `rudder.type !== 'none'` generates twin rudders at `hingeY = ±spacing/2`, both articulated cleanly via `applyRuddersDeflection()`.

### 4.3 Design Waterline Metrics & Geometry-Derived Mass (`A19`)
- `computeDesignWaterlineMetrics()` clips every hull/appendage triangle against $z \le 0$ and integrates exact submerged volume via Gauss's divergence theorem ($\nabla = \iint_{S_{\text{wet}}} z\,n_z\,dA$) alongside side-projected lateral area to estimate `approxClrX`.
- `buildBlueprintMassItems()` derives:
  1. **Hull Shell Mass:** `surfaceArea * shellKgPerM2 * (L/12)^0.35`, with structural CG positioned slightly below the hollow enclosed centroid (`min(centroid.z, 0.22 * (freeboard - draft))`) to reflect heavy lower floors/keelson vs. light upper topsides.
  2. **Rig Mass:** Cylinder volume of every placed mast, bowsprit, yard, boom, gaff, sprit, and spreader × `sparDensityKgM3` (+ standing rigging multiplier) + sail canvas mass at each sail's exact 3D centroid.
  3. **Ballast:** When `autoBallast` is enabled, targets `98%` of design waterline displacement (`designSubmergedVolume * 1025`) with a monohull minimum floor (`22%`), placed automatically in the keel bulb or bilge pocket (`ballastCenterZ`).

---

## 5. Composable Rig, 8 Sail Archetypes & Trim Groups (`rigBuilder.ts`)

### 5.1 Data-Driven Mapping of All 8 Sail Archetypes (`A12`)

Every sail compiles into a structured `(nu × nv)` quad patch (`2:1` nested cloth mesh) with explicit `SailAttachmentSpec`, running rigging cables, and dynamic spars:

| Sail Kind | Pinned Vertices | LRA Mode | Spar Tracks | Running Rigging Cables | Dynamic Rendered Spars | VLM Reversible? |
| :--- | :--- | :--- | :--- | :--- | :--- | :---: |
| **`square`** | `head` edge | `fromHead` | None | Port & Stbd tack/sheet blocks | Braced upper yard | Yes |
| **`main`** (Bermudan) | `luff` edge | `fromLuff` | `foot` (loose shelf) | Rigid boom, topping lift (with sailing slack), mainsheet, mast-base boom vang / kicker (`visualBoomFrac = 0.34`) + bilateral headboard | Live-tracked boom | No |
| **`gaff`** | `luff` edge | `fromLuff` | `head` (rigid) + `foot` (loose) | Rigid boom, topping lift, mainsheet, rigid gaff, peak halyard, gaff vang | Live-tracked boom + gaff | No |
| **`jib`** / Staysail | `luff` edge | `fromLuff` | None | Dual Port/Stbd inboard fairlead sheets with fore-aft fairlead car + bilateral headboard | None (stay-hung) | No |
| **`lateen`** | `luff` edge (diagonal yard) | `fromLuff` | None | Aft traveler sheet, light clew lift | Pivoting diagonal lateen yard | No |
| **`sprit`** | `luff` edge | `fromLuff` | Optional `foot` (if boomed) | Rigid diagonal sprit (snotter→peak), peak halyard, vang, sheet (+ optional boom/lift) | Live-tracked diagonal sprit (+ optional boom) | No |
| **`junk`** (Chinese) | `head` edge + `luffFoot` corner | `fromHead` | `foot` (tight boom track) | Rigid balanced boom, topping lift, sheet + 3–6 stiff full battens | Balanced upper yard + live-tracked boom | No |
| **`spinnaker`** | `luffHead` + `luffFoot` corners only | `fromPinnedCorners` | None | Dual Port/Stbd outboard sheets | None (free-flying chute) | No |

> **GPU Race-Freedom Invariant for LRA Tethers:** In `sailCloth.wgsl`, distance colors `4` and `5` execute in parallel without atomics. Every constraint in color `4` and color `5` must have a strictly pinned vertex (`invMass == 0`) as `i0` and a **unique** free vertex as `i1` within that color. All three `lraMode` topologies (`fromHead`, `fromLuff`, `fromPinnedCorners`) strictly preserve this invariant.

### 5.2 Typed Composable Fore-and-Aft Rigging & Standing Stays (`stays[]`, `rigBuilder.ts`)
In addition to the 8 sail archetypes, fore-and-aft sails (`main`, `gaff`, `jib`, `sprit`, `spinnaker`) share a unified composable compiler supporting orthogonal selection of:
- **Standing Stays (`StayBlueprint[]`):** First-class stays connecting any pair of `StayEndpoint`s (`bow`, `bowspritTip`, `bowspritMid`, `deck @ xFrac`, `mastId @ zFrac`), rendered in both Design Mode and Sea Trials.
- **Luff Mount (`luffMount`):** `mast` (bent to mast `zFootFrac..zHeadFrac`), `stay` (hanked onto any explicit `stayId` in `bp.stays` over `stayFootFrac..stayHeadFrac`, with one-click `+ Create Standing Stay` when empty), or `flying` (tack + head corners pinned only, configured via `Tack Attachment` + `Head Height`).
- **Sail Cut (`sailCut`):** `triangle` (wide foot, 6% bilateral headboard), `highClew` (inverted/high-clew triangle whose `u = 1` Kutta trailing edge spans the full vertical height from tack-board → snapped clew apex `vClew` → head-board, or pure upside-down triangle with tack-board at `v = 0` and clew at `v = 1` when `clewHeightFrac >= 0.90`, ensuring horizontal wind-aligned panels and full-span UVLM wake shedding), or `quad` (4-sided with distinct peak & clew).
- **Attached Spars (`hasBoom`, `headSpar`):** Optional fitted lower boom (`boom` + slacked topping lift + mast-base boom vang on mast-mounted triangles) and optional upper spar (`gaff`, `sprit`, or `none` — where `quad` + `headSpar: 'none'` rigs a **sparless Fisherman staysail** suspended by a flying peak halyard to `peakMastId @ peakHeightFrac`, optionally controlled on its own independent **`peakTrimGroupId`** channel).
- **Clew Sheeting Lead (`clewLead`):** `traveler` (centerline deck traveler), `deckFairleads` (dual port/starboard fairlead blocks with `jibCarFrac`), or `mastBlock` (elevated sheet block on `clewMastId @ clewMastHeightFrac` for high-clew topmast staysails and Fisherman staysails).

### 5.3 Arbitrary Named Trim Channels, Leech/Twist Controls & Isometric Luff Rotation (`A18`)
- Each `CustomSailBlueprint` references a `trimGroupId` matching a `TrimGroupBlueprint` (`controlKind: 'brace' | 'sheet'`), and sparless 4-sided sails (`quad` + `headSpar: 'none'`) may additionally bind an independent **`peakTrimGroupId`** so the flying peak halyard can be trimmed separately from the clew sheet.
- `evalCorners(trim)` and `evalRigging(trim)` read `trim.groupAnglesDeg?.[groupId]`, `groupReefFrac?.[groupId]`, `groupVangFrac?.[groupId]`, and `groupJibCarFrac?.[groupId]`, falling back gracefully to legacy global channels if absent. All fore-and-aft corner/rigging rotations pivot around the exact 3D luff axis (`tack → head`) via `rotAroundAxis3D()` + `luffRotAngleForAzimuth()`, preserving exact head-to-clew leech length regardless of forestay slant or mast rake, and break `sheetDeg === 0` ties using `trim.camberSign >= 0` so sails never snap across to windward on port tack.
- In Design Mode, `Upper Twist` (`twistDeg`) applies smooth upper-span aerodynamic twist above the clew on `main`, `jib`, and `lateen` (`evalDesignedCamberedPoint`), peak vang twist on `gaff`/`sprit`, and upper-yard twist on `junk` (and is hidden on `square` and `spinnaker` sails). In-place panel re-renders preserve both left and right panel scroll offsets and cached Naval Architecture Inspector metrics.
- In Sea Trials Mode, `designerUi.ts` dynamically generates one control card per active trim group (including dedicated `peakTrimGroupId` channels) with its own **Auto** checkbox and live controls: `Yard Brace` (`-55°..+55°`) for brace groups, `Sheet Ease` (`0°..80°`, or `8°..80°` for headsail-only groups), **`Peak Halyard Ease`** (`0°..80°`) for dedicated flying peak halyard channels, **`Boom Vang (Kicker)`** (`0% Loose` → `100% Hard`) on groups containing Bermudan mainsails, and **`Fairlead Car (Twist)`** (`-100% Aft` ↔ `+100% Fwd`) on groups containing jibs.
- `computeBlueprintAutoTrim()` computes optimal per-group target angles, boom vang tension, and jib fairlead car positions from `awaRad` (distinguishing square brace groups, headsail groups, spinnaker-only groups, dedicated peak-halyard groups with natural `+twistDeg` twist, and main/lateen/junk/sprit groups).

### 5.4 Adaptive GPU Mesh Budget Allocator (`A21`)
To ensure player-built vessels never silently truncate GPU buffers in the untouched compute shaders, `hullBuilder.ts` and `allocateSailGridBudget()` in `rigBuilder.ts` enforce:

| Resource | Hard GPU Solver Ceiling | Shipyard Allocator Target | Where Enforced |
| :--- | :---: | :---: | :--- |
| Hull total tris | `4,096` (`PanelHydroGPU.maxMeshTris`) | `900–2,100` (adaptive `stations`/`profileSteps` by layout) | `hullBuilder.ts` |
| Submerged BEM panels | `1,600` (`PanelHydroGPU.MAX_PANELS`) | `< 1,450` | `hullBuilder.ts` |
| Coarse UVLM sail panels | `256` (`AeroVlmGPU.MAX_PANELS`) | `<= 240` | `allocateSailGridBudget()` |
| Fine XPBD cloth verts (`2:1`) | `1,280` (`SailClothGPU.MAX_VERTS`) | `<= 1,220` | `allocateSailGridBudget()` |
| Free-wake rings (`5 × TE`) | `384` (`MAX_WAKE_RINGS`) | `<= 360` (`<= 72` TE panels) | `allocateSailGridBudget()` |
| Cloth packed constraint `vec4`s | `16,384` (`SailClothGPU.MAX_PACKED_VEC4`) | `<= 15,200` | `allocateSailGridBudget()` |
| Running rigging cables | `64` (`SailClothGPU`) | Warned in Inspector if `> 64` | `buildRigFromBlueprint()` |
| Rig collision capsules | `32` (`SailClothGPU`) | Clamped `<= 32` | `buildCapsules()` |

---

## 6. Starter Templates & Verified Baselines

Eight starter templates live in [src/designer/starterTemplates.ts](src/designer/starterTemplates.ts):
1. **`sloop_modern`** — Fin-Keel Bermudan Sloop (composite hull, NACA fin + lead bulb, spade rudder, Bermudan main + 115% Genoa).
2. **`schooner_cherubini_48`** — Cherubini 48 Staysail Schooner (timber hull, fin keel, bowsprit, 3 explicit standing stays, Bermudan main, Boomed Main Staysail `(A)` on inter-mast stay, Sparless 4-sided Fisherman Staysail `(C)` with independent `Fisherman Sheet` & `Fisherman Peak Halyard` trim channels, and Bowsprit Genoa — plus 1-click `+ Topmast Staysail` `(B)` preset).
3. **`brig_independent_yards`** — Age-of-Sail Twin-Mast Brig (oak warship hull, bar keel, transom rudder, independent `Fore Yards` & `Main Yards` brace channels + gaff spanker + bowsprit jib + port/starboard broadsides).
4. **`caravel_lateen`** — Mediterranean Lateen Caravel (wineglass hull, twin diagonal lateen yards).
5. **`junk_schooner`** — Chinese Junk Schooner (hard-chine hull, twin full-battened balanced Chinese Junk sails).
6. **`dutch_spritsail_barge`** — Thames / Dutch Spritsail Barge (flat-bottomed hard-chine hull, twin bilge keels, loose-footed diagonal spritsail + bowsprit jib).
7. **`biplane_catamaran`** — Twin-Mast Ocean Catamaran (twin parabolic demihulls, crossbeams, twin daggerboards, twin synchronized rudders, off-center port/stbd biplane masts & independent sheet channels).
8. **`blank_hull`** — Clean customizable bare hull (default startup state on `designer.html`).

### Verified Live WebGPU Parity Baseline (Twin-Mast Brig, `53–56 FPS`, 0 Console/WGSL Errors)
- **Hydrostatics** (`1,480` tris): CPU `2.6 ms` · GPU `1.8 ms` | Force diff **`5.9e-6%`**
- **3D Hull BEM** (`957` active panels): CPU `209 ms` · GPU `27.1 ms` | Force diff **`3.9e-1%`**
- **3D Sail UVLM** (`160` panels): CPU `41.1 ms` · GPU `4.9 ms` | Force diff **`2.4e-3%`**
- **XPBD Cloth FSI** (`770` verts, 10 substeps): CPU `15.6 ms` · GPU `4.8 ms` | Pos diff **`1.5e-2%`**

---

## 7. Roadmap for Future Shipyard Development

Near-term architectural extensions designed to slot cleanly into `VesselBlueprint` and the existing builders:
1. **Independent Spars & Dynamic Moving-Anchor Coupling:** Decouple yards, booms, gaffs, and sprits into first-class attachable spar parts; add remaining fine shape controls on top of the implemented **standing stays**, **boom vang (kicker)**, **jib fairlead car**, and **mast-block/flying-halyard staysail leads**: **outhaul** (modulating foot `looseMaxSag` and foot tension), **cunningham / halyard tension** (modulating luff boltrope rest length / draft position), **downhaul / brails** (per-group `groupReefFrac` furling), **arbitrary custom deck cleats**, and **cloth-to-moving-spar cable anchors** (for sheeting one sail directly onto another sail's live boom).
2. **Additional Academic Hull Parametrizations:** Add NURBS/B-Spline control-point hulls, Lackenby $C_P$/LCB affine distortion of base hulls, and asymmetric Pacific proa / outrigger layouts (`hullBuilder.ts` + `±160°` symmetric stability sweep for `A11`).
3. **Interactive 3D Viewport Picking & Gizmos:** Raycast clicks in Design Mode onto masts, sails, and deck hardpoints to select/drag parts directly in 3D alongside the numeric sliders.
4. **Remaining Physics Generalizations (from [SAILBOAT_ASSUMPTIONS.md](./SAILBOAT_ASSUMPTIONS.md)):** Per-sail square-edge reversal (`A15`, unlocking true counter-braced boxhauling aerodynamics), dry-hull windage (`A10`), bluff-body drag gating (`A7`), knocked-down sail water drag (`A16`), approximate hydrodynamic added mass (`A9`), and KSP-style mast/rigging stress meters & demasting (`A20`).
5. **Automated VPP Polar Generator:** Background wind-angle sweep (`35°..180°`) inside Shipyard to preview predicted boat speed and VMG polar curves before launching Sea Trials.
