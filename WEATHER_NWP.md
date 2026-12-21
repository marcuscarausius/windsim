# WindSim Global NWP Weather Simulation — Numerical Methods & Architecture Reference

This document is the complete technical reference for WindSim's GPU-accelerated global Numerical Weather Prediction (NWP) prototype (`src/weather/`, `weather.html`, `tests/nwp.test.ts`). It explains **what** numerical methods and physics parameterizations are used, **why** each was chosen, how the codebase and WebGPU buffers are structured, every hard-won numerical/WGSL invariant, and verified baselines for continuing development in a fresh session.

> **Companion Docs:**
> - **[WEATHER_PERFORMANCE.md](./WEATHER_PERFORMANCE.md)** — Measured 5-backend benchmark report (`GPU WGSL` · `Native AVX2 8T/1T` · `WASM 4T/1T` · `JS CPU`), ISA/threading analysis, optimization case study, and multi-Realm server sizing.
> - **[WEATHER_SERVER.md](./WEATHER_SERVER.md)** — Authoritative Native C++ server (`windsim_weather_server`), lossless `.wsck` checkpoint export/import, live browser Server Monitor/Control panel, and Linux Docker / GCP deployment guide.
> - **[NATIVE_WEATHER_PLAN.md](./NATIVE_WEATHER_PLAN.md)** — Engineering roadmap for porting this 12-level Global NWP engine to portable **C++17 + Google Highway (`hwy`)** compiling to both client **WASM SIMD128 + Pthreads** (`weather.html`) and native **x86-64/ARM64 authoritative multi-Realm servers** (fog-of-war local stencils, Owner god-view slabs, hibernation checkpoints, and in-process sailboat `WeatherFeed` coupling).
> - **[ARCHITECTURE.md](./ARCHITECTURE.md)** & **[NATIVE_PHYSICS_PLAN.md](./NATIVE_PHYSICS_PLAN.md)** — Sailboat hydrodynamics/aerodynamics prototype and C++ Highway WASM physics engine.

---

## 1. Design Goals & Model Selection Rationale

WindSim requires a global planetary atmosphere simulator for procedurally generated spherical planets with random continents, islands, mountain chains, and Earth-like axial tilts that:
1. Emergently produces **brisk trade winds**, a **sharp seasonally migrating ITCZ** (`~6°–10°` wide), **dry subsiding subtropical highs**, **emergent tropical cyclones / ITCZ-breakdown vortices**, mid-latitude baroclinic **low-pressure systems with quasi-geostrophic spiraling high winds**, and **24-hour diurnal land/sea heating cycles**.
2. Computes physically grounded vertical thermodynamic diagnostics (**CAPE**, **CIN**, vertical wind shear, mid-level ascent) to drive **subgrid thunderstorm / squall parametrizations** without needing cloud-resolving (< 10 km) global grids.
3. Supports **flexible planetary parameters** (arbitrary orbital year length — defaulting to a 90-day gameplay year with scaled ocean thermal inertia — arbitrary axial tilt, 0%–100% ocean coverage including pure aquaplanets, and selectable grid resolutions `C48` / `C64` / `C96`).
4. Runs interactively in **raw WebGPU (`WGSL`, `float32`, zero external runtime dependencies)** on moderate-to-high-end desktop GPUs (e.g., RTX 3080) with a paired CPU reference solver and strict unit/parity verification.

### Why 12-Level Hydrostatic Primitive Equations (HPE)?
- **Why not 1-layer or 2-layer Shallow Water / QG?**
  - 1-layer barotropic shallow water has no vertical overturning (no Hadley cell or ITCZ), no baroclinic instability (no mid-latitude cyclones), and no vertical lapse rate for CAPE.
  - Quasi-geostrophic (QG) models break down at the equator ($f = 2\Omega \sin\phi \to 0$) and cannot model the ITCZ or trade winds.
  - 2-layer models lack a dedicated planetary boundary layer (Ekman cross-isobaric inflow) and cannot represent vertical $T(p), q(p)$ profiles needed for CAPE/CIN.
- **Why not 3D Non-Hydrostatic Compressible Euler (WRF / MPAS)?**
  - At synoptic grid spacings ($\Delta x \approx 96\text{–}190\text{ km}$), the atmospheric aspect ratio $H/L \lesssim 0.08$ makes the hydrostatic approximation accurate to $< 0.1\%$. Eliminating vertically propagating acoustic waves relaxes the explicit CFL timestep by ~15–20× and removes the need for split-explicit acoustic or implicit vertical elliptic solvers.
- **Chosen Lineage — Idealized Moist GCM (SPEEDY / Frierson et al. 2006–2007) with Tropical Convection & Radiation Refinements:**
  - 12 vertical levels with 3D hydrostatic dynamics + prognostic specific humidity ($q$) + interactive layer-by-layer water-vapor & high/mid/low cloud 2-stream radiation + implicit vertical PBL with WISHE-ready Charnock marine fluxes + exact-LCL entraining-plume deep & trade-inversion-capped shallow convection + slab ocean/land thermal surface reproduces Earth-like general circulation, sharp seasonally migrating ITCZ, dry subtropical subsidence, brisk trade winds, baroclinic mid-latitude storm tracks, and emergent tropical cyclones / ITCZ-breakdown vortices.

---

## 2. Numerical Methods & Physical Motivation

### 2.1 Horizontal Grid: Equiangular Cubed Sphere (`6 × N × N`)
Implemented in `src/weather/cubedSphere.ts`.

- **Why Cubed Sphere instead of Lat–Lon, Spectral, or Icosahedral?**
  - *Lat–Lon* suffers from polar meridian convergence ($\Delta x \to 0$), forcing tiny CFL timesteps or global polar FFT filters.
  - *Spectral (Spherical Harmonics)* requires global Legendre transforms ($O(N^3)$) that map poorly to local GPU stencils and exhibit Gibbs ringing over steep procedural islands/mountains.
  - *Icosahedral* uses irregular 5/6-neighbor meshes and complex C-grid vector reconstructions (TRiSK).
  - *Equiangular Cubed Sphere* has **no pole singularity** ($\Delta x_{\max} / \Delta x_{\min} = \sqrt{2} \approx 1.41$), packs cleanly into structured GPU buffers (`numCells = 6 * N * N`), and maps 1-to-1 to spherical fragment lookups for zero-copy rendering.
- **Default & Configurable Resolutions (Earth radius $R = 6{,}371\text{ km}$):**
  - `C48`: `13,824` columns (`~190 km` mean $\Delta x$, `Δt ≈ 150 s`) — fast low-end GPU / preview.
  - `C64` *(default)*: `24,576` columns (`~144 km` mean $\Delta x$, `111 km` min edge width, `Δt = 110 s`) — Rossby deformation radius $L_D \approx 1{,}000\text{ km}$ spans ~7 cells; cyclones span ~14–20 cells.
  - `C96`: `55,296` columns (`~96 km` mean $\Delta x$, `Δt = 75 s`) — sharper fronts and coastal diurnal thermal gradients on RTX 3080+.
  - `C16` / `C24`: used by Vitest CPU unit tests and live in-app CPU-vs-GPU parity checks.
- **Exact Spherical Finite-Volume Geometry (Zero Halo-Exchange Shader):**
  - Every cell $c = (f \cdot N + j) \cdot N + i$ stores its exact 4 direct neighbor indices across all 6 faces (verified for strict reciprocity and shared-corner identity at construction time), eliminating separate ghost/halo exchange kernels.
  - Cell areas $A_c$ are computed via **Van Oosterom & Strackee's exact spherical triangle solid-angle formula** (sum equals $4\pi R^2$ to machine precision).
  - Every shared cell edge stores symmetric geodesic length $\Delta s_e$, shared midpoint $\hat{\mathbf{m}}$, strictly anti-symmetric outward unit normal $\hat{\mathbf{n}}_{L\to R} = -\hat{\mathbf{n}}_{R\to L}$, center-to-center distance $d_{LR}$, and anti-symmetric center-to-center tangent vector $\hat{\mathbf{e}}_{L\to R} = -\hat{\mathbf{e}}_{R\to L}$ — guaranteeing exact discrete flux conservation across all 12 cube edges and 8 corners.
  - **Precomputed 2nd-Order Weighted Least-Squares (WLS) Tangent Gradients:** Because cubed-sphere cells skew to $120^\circ$ at the 8 cube corners, a 2×2 WLS normal-equation solve in each cell's local tangent plane precomputes 4 constant 3D weight vectors $\mathbf{w}_{c,d}$ so $\nabla_s \phi_c = \sum_{d=0}^{3} \mathbf{w}_{c,d}(\phi_{nb_d} - \phi_c)$ is 2nd-order exact everywhere (including skewed corners and cube edges) in 4 multiply-adds.

### 2.2 3D Tangent-Plane Cartesian Velocities & Geodesic Parallel Transport
- Horizontal wind is stored as a 3D Cartesian vector $\mathbf{v} = (v_x, v_y, v_z)$ constrained tangent to the unit sphere ($\mathbf{v} \cdot \hat{\mathbf{r}} = 0$).
- **Motivation:** Completely eliminates Christoffel curvature symbols, polar coordinate singularities (poles sit smoothly in the centers of the `±Z` cube faces), and cube-edge covariant/contravariant basis rotation matrices.
- Coriolis acceleration is a single 3D cross product projected onto the tangent plane:
  $$\mathbf{a}_{\text{Cor}} = -2(\boldsymbol{\Omega} \times \mathbf{v})_{\text{tan}} = (2\Omega v_y,\; -2\Omega v_x,\; 0)_{\text{tan}}$$
- Moving a tangent vector between cell centers and edge midpoints uses **exact norm- and tangency-preserving geodesic parallel transport** (5 FMA ops):
  $$\mathbf{v}_{A \to B} = \mathbf{v}_A - \frac{\mathbf{v}_A \cdot \hat{\mathbf{r}}_B}{1 + \hat{\mathbf{r}}_A \cdot \hat{\mathbf{r}}_B}(\hat{\mathbf{r}}_A + \hat{\mathbf{r}}_B)$$

### 2.3 Vertical Grid & `float32`-Safe Hydrostatic Balance
- **12 Hybrid $\sigma$–$p$ ($\eta$) Levels (Simmons & Burridge 1981):**
  $$p_{k+1/2} = A_{k+1/2} \, p_{\text{ref}} + B_{k+1/2} \, p_s, \qquad p_{\text{ref}} = 1000\text{ hPa}$$
  - `HYBRID_A = [0.020, 0.075, 0.145, 0.215, 0.260, 0.265, 0.235, 0.180, 0.125, 0.075, 0.035, 0.010, 0.000]`
  - `HYBRID_B = [0.000, 0.000, 0.005, 0.030, 0.095, 0.205, 0.355, 0.515, 0.660, 0.785, 0.885, 0.955, 1.000]`
  - Transitions from pure terrain-following at the surface (`k = 11`, ~995 hPa / ~139 m AGL Ekman PBL) across dedicated shallow trade-cumulus (`k = 9–10`, ~901–955 hPa) and trade-wind inversion (`k = 8`, ~832 hPa / ~1.55 km) layers, 500 hPa jet/steering (`k = 5`, ~533 hPa), and tropical-cyclone outflow (`k = 2`, ~196 hPa) up to a flat isobaric stratosphere lid (`k = 0`, 20–75 hPa with a gentle 2.5-day Rayleigh wave-absorbing sponge).
  - Strictly positive $\Delta p_k > 11\text{ hPa}$ even over 5,000 m mountain peaks ($p_s \approx 520\text{ hPa}$).
- **Isothermal Reference-State Splitting (Critical for `float32` & Mountains):**
  - Subtracting the exact analytical isothermal reference state $T_{\text{ref}} = 288\text{ K}$, $\Phi_{\text{ref}}(p) = -R_d T_{\text{ref}} \ln(p / p_{\text{ref}})$ cancels the huge hydrostatic mountain balance ($\nabla \Phi_{\text{ref}} + R_d T_{\text{ref}} \nabla \ln p \equiv 0$) analytically:
    $$\Phi'_{s} = g z_s + R_d T_{\text{ref}} \ln(p_s / p_{\text{ref}}), \qquad \mathbf{F}_{\text{PGF},k} = -\nabla_\eta \Phi'_k - R_d T'_{v,k} \nabla_\eta \ln p_k$$
  - Full-level pressures MUST use the exact Simmons–Burridge log-pressure midpoint $\alpha_k = 1 - \frac{p_{k-1/2}}{\Delta p_k}\ln(p_{k+1/2}/p_{k-1/2})$ (clamped only to `[1e-4, 0.99]`, **never** `0.05` since surface layer `k = 11` has $\alpha_{11} \approx 0.0178$!) and $p_k = p_{k+1/2} e^{-\alpha_k}$ so $\ln(p_{k+1/2}/p_k) \equiv \alpha_k$ algebraically. This preserves exact lake-at-rest over 3,500 m mountains to $< 0.01\text{ kt}$ in `float32`.

### 2.4 Flux-Form Dynamics, Rhie–Chow, TVD Limiters, SSP-RK3 & $\nabla^4$ Hyperdiffusion
- **Collocated Finite Volume + Rhie–Chow Stabilization:** Storing all variables at cell centers avoids staggered cube-corner metric singularities. Face normal velocity blends the centered parallel-transported velocity with a Rhie–Chow pressure-gradient correction ($\tau_{\text{RC}} = 0.28\Delta t$):
  $$u_{n,e} = \bar{u}_n + \tau_{\text{RC}} (\text{PGF}_{\text{face}} - \overline{\text{PGF}}_e)\cos_{\text{nonOrtho}}$$
  This eliminates $2\Delta x$ pressure checkerboarding, vanishes identically at hydrostatic rest over mountains, and avoids the heavy eddy damping of standard Rusanov fluxes.
- **2nd-Order TVD Slope Limiters:** Smooth **Venkatakrishnan limiter** (strictly sign-safe form using $a = \max(0, \pm \Delta_{\max/\min}) \ge 0, b = |\Delta_f| > 0$ so output is always in $(0, 1]$) on $(\theta, \mathbf{v})$ and strict **Barth–Jespersen limiter** on $q$ to guarantee $q \ge 0$ without Gibbs ringing.
- **Exact Discrete Vertical Continuity:** $\partial p_s/\partial t = -\sum_k D_k$ and downward vertical interface mass flux $\dot{M}_{k+1/2} = -B_{k+1/2}\partial_t p_s - \sum_{j=0}^{k} D_j$ satisfy $\partial (\Delta p_k)/\partial t = -D_k - (\dot{M}_{k+1/2} - \dot{M}_{k-1/2})$ identically, paired with upwind vertical advection.
- **Unsplit 3-Stage SSP-RK3 (Float32-Unbiased Form):**
  - Stage 0: $U^{(1)} = U^{(0)} + \Delta t L(U^{(0)})$
  - Stage 1: $U^{(2)} = U^{(0)} + 0.25 (U_{\text{eul}}^{(1)} - U^{(0)})$
  - Stage 2: $U^{\text{new}} = U^{(0)} + \frac{2}{3} (U_{\text{eul}}^{(2)} - U^{(0)})$
  - *Why incremental form `u0 + w * (uEul - u0)`?* In IEEE-754 `f32`, `f32(1/3) + f32(2/3) = 1.0000000298`, which injects a systematic `+2.98e-8/step` mass gain (~`2e-3` over 65 days at `C64`). The incremental form reduces 6-day GPU mass drift by ~300× down to `~5e-7`.
- **Conservative Terrain-Referenced Biharmonic Hyperdiffusion ($-\nu_4 \nabla^4$):**
  - Applied once per full step with e-folding time $\tau_{2\Delta x} = 10\text{ hr}$ capped against the exact 2D biharmonic stability eigenvalue $64 / \Delta x_{\min}^4$.
  - Diffuses **reference-subtracted potential temperature** $\theta' = \theta - T_{\text{ref}}(p_{\text{ref}}/p_{\text{mid}})^\kappa$ rather than raw $\theta$ so sloping terrain-following $\eta$-surfaces over mountains suffer zero artificial thermal diffusion.

### 2.5 Column Physics Suite (Operator-Split Every 3 Dynamics Steps)
Strictly column-local (1 GPU thread per column, `K = 12` in registers), mirrored identically between `nwpCpu.ts` and `nwpPhysics.wgsl`:

1. **Orbital & 24-Hour Rotating-Sun Astronomy (`planetConfig.ts`):**
   - Exact solar declination $\delta(t) = \arcsin(\sin\varepsilon \sin(2\pi t / Y_{\text{year}}))$ and planet-fixed subsolar unit vector $\hat{\mathbf{s}}(t)$ rotating westward at $2\pi / \text{dayLengthSec}$.
   - Supports full **24-hour diurnal cycle** (`cosZ = max(0, dot(rHat, sunDir))`, default ON) and **diurnal-mean** analytical insolation toggle.
2. **Interactive Water-Vapor & High/Mid/Low Cloud 2-Stream SW/LW Radiation:**
   - 3-deck maximum-random cloud overlap (`High: k=2–4`, `Mid: k=5–8`, `Low: k=9–11`) using a smooth subgrid RH power-law (`rhCloud * sqrt(rhCloud)`) over broadened critical thresholds (`rhCrit = 0.70` high cirrus `k=2–4`, `0.76` mid `k=5–8`, `0.82` marine PBL `k=9–10`, `0.94` surface fog `k=11`).
   - Continuous vertical-motion (`omega`) ascent/subsidence modulation smoothly scales stratiform decks (`k=5..11`, Hermite ramp across `omega = +0.035` to `-0.060 Pa/s` with `dynFloor = 0.03` mid / `0.07` low; gentler `+0.015` to `-0.030 Pa/s` ramp with `0.28` floor on upper cirrus `k=2..4`), paired with deep convective tower/anvil injection (`(precipConv * 86400 - 1.5) / 22`, capped at `0.95`) and decaying high anvil memory (`0.60× prevCloud` at `k=2–4`). This yields a realistic Earth-like ~50–65% global cloud-cover distribution spanning clear subtropical highs (`0–10%`), partly cloudy fair-weather trades (`10–40%`), broken decks (`40–80%`), and frontal/ITCZ overcast (`80–100%`).
   - Shortwave reflection weights low/mid water clouds strongly (`0.90`/`0.78`) vs. moderate high ice anvils (`0.52`) in `atmReflect = 0.08 + 0.37 * cloudSwEff`, plus $\tau_{\text{sw}}(\sigma) = 0.22\sigma^2$ atmospheric absorption, preserving Earth-like planetary albedo and ~14.5–15.5 °C global mean `T2m`.
   - Layer-by-layer longwave optical depth combines latitude-independent well-mixed GHG absorption (`(0.76 + 1.00 * sigMid^3) * dSig`), pressure-broadened prognostic layer water vapor (`0.072 * wLayer * (0.55 + 1.45 * sigMid)`), and layer cloud LW emissivity (`1.25 * cloudLvl[k]` for `k=2..10`). Dry subsiding subtropics radiate efficiently to space (building strong subtropical highs), while humid ITCZ towers and tropical cyclones trap outgoing LW aloft (cloud-radiative feedback).
3. **Realistic Charnock/WISHE Marine Fluxes, Land Thermal Roughness & 12-Level Implicit Vertical PBL:**
   - True Charnock ocean roughness (`z0 = clamp(0.00012 + 2.4e-6 * v^2, 0.00012, 0.0016)`) with Powell/Donelan gale-force drag saturation vs. terrain-dependent land momentum roughness (`z0m = 0.15–1.0 m`) paired with a smaller land thermal roughness length ($z_{0h} = 0.1\,z_{0m}$, Garratt 1992 / ECMWF) to preserve crisp 24-hour continental diurnal heating on the `~139 m` surface layer.
   - Separate momentum (`stabDrag <= 1.55`) vs. heat/moisture (`stabHeat <= 2.10`) unstable bulk Richardson stability factors give realistic ocean drag (`C_D ≈ 1.1–1.5e-3` in trades, saturating near `~1.7–1.9e-3` in gales) and marine enthalpy-to-drag ratio $C_k / C_D$ rising smoothly from `1.12` in trades up to `1.34` in gales/tropical storms (`vSfc = 12–26 m/s`) via sea-spray enthalpy transfer; sensible heat ($\text{SH}$) and latent heat ($\text{LH}$) scale with land soil-moisture efficiency $\beta(w_s)$ and low-wind gustiness floor `1.5 m/s`.
   - Vertical eddy diffusivity $K_z$ (mixing-length `lMax = 150 * exp(-zInt / 2000)` + gradient Richardson number + low free-tropospheric background floor `0.06 + 0.24 * exp(-zInt / 1800)` m²/s preserving sharp trade inversions) solved via a **12-level implicit backward-Euler tridiagonal (Thomas) solver** in registers.
4. **Large-Scale Condensation & Exact-LCL Entraining-Plume Deep/Shallow Convection:**
   - 2-step Newton saturation adjustment (Bolton 1980 saturation vapor pressure) for grid-scale supersaturation.
   - Exact-LCL dry-to-moist adiabatic parcel lifting (`liftParcelStep`, lifting dry to exact fractional LCL inside any layer crossing saturation before 2-substep midpoint moist ascent) computes standard diagnostic undiluted **CAPE** and **CIN** (with `CIN = 0` when `CAPE = 0`) alongside a laterally **entraining plume** ($\varepsilon = 0.18\text{ km}^{-1}$ ambient, shielding gently to $0.11\text{ km}^{-1}$ inside humid ascending vortex cores, terminating at inversions with `buoy < -15 J/kg`) sensitive to free-tropospheric humidity and trade-wind inversions.
   - **Deep precipitating convection** triggers when entraining `capeEnt > 35 J/kg`, `cinEnt < 110 J/kg`, and `lnbEnt <= 5` ($\sim 530\text{ hPa}$), with smooth CIN gate $\exp(-\text{cinEnt}/45)$. Target humidity is referenced to ambient $T_k$ (`rhAmb = 0.78–0.83` ambient, rising smoothly to `0.92` inside ascending cores `-omegaMid = 0.01 → 0.12 Pa/s` as adjustment accelerates from `3.0 hr` to `75 min`) with capped mid-level detrainment moistening (`<= 40%` of excess moisture) so developing tropical waves pre-condition their full `300–400 km` vortex envelope instead of stalling. Latent heat is distributed via a strictly non-negative top-heavy buoyancy profile (`k = lnbEnt..10`, peaking in `250–450 hPa` to maximize hydrostatic deepening and `k=2` outflow), while exporting excess `k = 11` moisture above `84% → 92%` RH (preserving high eyewall $\theta_e$ and WISHE disequilibrium) with exact column moist static energy and water conservation.
   - **Shallow non-precipitating trade-wind cumulus** is strictly capped at the trade inversion (`k = max(lnbEnt, 8)..11`, $\sim 1.55\text{ km}$, $RH_{\text{sh}} = 0.78$) with moisture-gated conservative cloud-top entrainment across `kTopSh - 1 <-> kTopSh` (`rhTop > 0.78 && rhAbv < 0.72`), keeping dry subsiding subtropics dry aloft (`10–40%` RH) and dry continents cloud-free aloft while trades transport moisture equatorward into a tight `~6°–10°` ITCZ that undergoes barotropic breakdown into tropical lows and cyclones.
5. **Subgrid Thunderstorm & Squall Parametrization:**
   - Combines CAPE buoyancy (`(cape - 180) / 1600`), CIN cap suppression ($\exp(-\text{CIN}/120)$), dynamic ascent/convective lift (`0.10 + max(0, -omega700)/0.09 + tropPrecip/22`, including saturated convective eyewall `precipLs` when `cape > 250 J/kg`), and deep-layer shear ($|\mathbf{v}_{300} - \mathbf{v}_{\text{sfc}}|$) into `stormIdx ∈ [0, 1]` and convective gust boost $\Delta v_{\text{gust}} \propto \text{stormIdx}\sqrt{2\cdot\text{CAPE}}$.
6. **Interactive Prognostic Mixed-Layer Slab Ocean & Land Bucket:**
   - Base seasonal ocean mixed-layer depth automatically scales with orbital year length:
     $$h_{\text{mix,base}} = \text{clamp}\!\left(28.0 \cdot \frac{Y_{\text{days}}}{365.25},\; 3.5,\; 60.0\right)\text{ m}$$
     For the 90-day default year, $h_{\text{mix,base}} \approx 6.9\text{ m}$ preserves the dimensionless seasonal thermal inertia $\omega_{\text{yr}} C_{\text{ocn}} / \lambda$ (Earth-like ~1.3-month equivalent lag and ITCZ swing) while keeping diurnal ocean temperature drift $< 0.3\text{ K}$.
   - **Wind-stress storm mixed-layer deepening (`surfPool` slot 3 `.z`):** Under spinning tropical storms and gales (`vSfc = 9.5 → 20.0 m/s`), the prognostic ocean mixed layer deepens smoothly toward a real storm mixed layer (`hStorm = max(hBase, 42.0 m)`) with asymmetric `8 hr` deepening / `36 hr` shoaling inertia (eliminating 24h diurnal bias while preventing short-year `6.9 m` slabs from artificially refrigerating tropical cyclone warm pools).
   - Gentle **ocean-only horizontal heat diffusion** ($K_{\text{ocn}} = 0.45\times 10^5 \cdot (365.25/Y_{\text{days}})$) prevents polar snowball freeze-out without washing out mid-latitude baroclinicity; smooth sea-ice/snow albedo ramp below `271.5 K`.
   - Land cells use realistic diurnal soil thermal capacity ($C_{\text{land}} = 7.5\times 10^5\text{ J m}^{-2}\text{ K}^{-1}$, producing crisp 7–11 K 24-hour diurnal land heating cycles peaking mid-afternoon) and a 150 mm soil moisture bucket ($w_s$) that naturally drives desert vs. lush biomes.

---

## 3. Codebase Structure & Module Map

### Entry Points & Build Config
- `weather.html` — Standalone Global NWP demo page (`<canvas id="gpu-canvas">` + `<div id="hud-root">`, loads `/src/weather/weatherMain.ts`).
- `vite.config.ts` — Multi-page Rollup build outputting `dist/index.html` (Sailboat), `dist/designer.html` (Shipyard), and `dist/weather.html` (Weather NWP).

### Core Modules (`src/weather/`)
| File | Responsibilities |
| :--- | :--- |
| `planetConfig.ts` | Physical constants, 12-level `HYBRID_A`/`HYBRID_B`, level-index constants (`LEVEL_OUTFLOW`, `LEVEL_SHEAR_TOP`, `LEVEL_500`, `LEVEL_700`, `LEVEL_SHALLOW_TOP`, `LEVEL_SFC`), `PlanetParams` (including tectonic/island builder controls), `PLANET_LANDMASS_PRESETS`, `computeScaledOceanDepth()`, `randomizePlanetParams()`, `recommendedDynamicsDt()`, `computeSunDirection()`. |
| `cubedSphere.ts` | Equiangular face-to-sphere mapping (`faceAlphaBetaToUnitVec`, `unitVecToFaceCoords`, `unitVecToCellIndex`), exact spherical areas, verified 4-neighbor cross-face topology, geodesic `parallelTransport()`, WLS tangent gradient weights, packed `cellGeom` & `edgeGeom` buffers. |
| `planetGenerator.ts` | Deterministic 3D spherical landmass & island generator: rotated/repelled Fibonacci tectonic plates, spread-controlled continental plate selection (low-dipole global balance ↔ clustered Pangaea) with center-noise compensation and organic passive-margin seas, two-stage sea-level coupling injecting blue-noise oceanic hotspot chains, segmented oceanic–oceanic volcanic island arcs, and band-limited mid-ocean seamounts on a $C^1$-smooth volcanic ramp, exact `0%–100%` `oceanFraction` quantile calibration, smoothed NWP orography, and fast connected-component geography diagnostics (`continentCountActual`, `islandCountActual`, `landSpreadScore`, `northLandFraction`, `latLandBins`). |
| `nwpCpu.ts` | Full 12-level CPU reference NWP solver (`NwpCpuSolver`) mirroring GPU buffer layouts 1-to-1, plus benchmark initializers (`initIsothermalRest`, `initBaroclinicWaveTest`, `initRealisticClimate`), and shared `summarizeGlobalState()`. |
| `nwpDynamics.wgsl` | WebGPU compute kernels: `computeHydrostatic`, `computeGradients`, `computeFluxAndStage`, `hyperdiffPrep`, `hyperdiffLap`, `hyperdiffApply`, `updateDiagnostics` (**6 storage buffers**). |
| `nwpPhysics.wgsl` | WebGPU compute kernels: `computeOceanHeatDiff`, `stepColumnPhysics`, `snapshotBarometer` (**5 storage buffers**). |
| `nwpGpu.ts` | `NwpGpuSolver` managing all GPU buffers, 3 pre-bound RK3 stage uniforms, 256-byte dynamic-offset physics uniform ring (batching up to `16 × physicsInterval` steps per submit for Windows TDR safety), and serialized `mapAsync` readbacks (including `surfPool` slot 3 `oceanMixDepth` + `prevPs` for lossless `.wsck` checkpoints) with `AbortError` destroy safety. |
| `wasmWeather.ts` | TypeScript ↔ Emscripten bridge (`WasmWeatherRuntime` / `WasmWeatherEngine`) for the C++17 + Google Highway `4T` Pthreads (256 MB SAB) / `1T` SIMD128 fallback weather bundles, with non-shared WebGPU upload staging, `.wsck` serialization, fog-of-war stencils, and `WeatherFeed` sampling. |
| `nwpCheckpoint.ts` | Pure TypeScript byte-exact `"WSCK"` v1 lossless checkpoint encoder/decoder + IEEE 802.3 CRC32 + static geography reconstructor (`applyGeographyToGrid`), plus `"WSOS"` v1 16 B/cell planar-delta Owner God-View slab decoder matching C++ `native/weather/nwp_io.cpp`. |
| `remoteWeatherClient.ts` | Zero-dependency HTTP/1.1 client for `windsim_weather_server` supporting `/api/status`, `"WSGO"` geography sync, `"WSOS"` Owner God-View streaming, lossless `"WSCK"` push/pull, and `/api/control`. |
| `globeShaders.wgsl` | Zero-copy 3D planet vertex/fragment shaders with exact **cross-face $C^0$ bilinear sampling** (`resolveFaceTap`), 5 weather overlays (`Composite` with radar-style Precipitation + Clouds + Isobars, altitude-selectable `Wind` reading `10 m` or any of the 12 model levels `k = 0..11` from `statePool`, diverging `MSLP Isobars`, perceptually monotonic `CAPE & Storms` with cyan `stormIdx` contours, and `Surface Temp`), high-contrast cobalt ocean/shelf + relief-shaded continents + coastline rims, 24h day/night terminator, perceptually graded multi-regime clouds (`3% → 100%`), lat/tropics graticule, subsolar & probe markers, and curved 4-segment streamline line-list rendering (**5 storage buffers**). |
| `globeParticles.wgsl` | GPU compute kernel (`stepWindParticles`) with PCG-RXS-M-XS-32 respawn hashing advecting `20,000–160,000` (default `90,000`) curved 4-segment spherical wind streamlines along `10 m` surface wind or any of the 12 vertical simulation layers `k = 0..11` (**4 storage buffers**). |
| `globeRenderer.ts` | Raw WebGPU 4× MSAA + `depth24plus` renderer, `PlanetOrbitCamera` with ray-sphere click picking, unobstructed landmass preview (`bindPreview`), zero-copy GPU solver binding (`bindSolver`), selective slot-0 WASM/remote slab uploads (`bindWasm` / `uploadWasmFrame`), and teardown-safe `clearBinding()`. |
| `weatherHud.ts` | Shipyard-style two-mode glassmorphic HUD with floating top-center mode/action bar (**3-tab World Setup** `New World` · `Load .wsck` · `Connect Server` ↔ **Simulation / Server Monitor**): `New World` exposes 6 world presets, seed/ocean/tectonics/islands/climate sliders, and live Planet Geography Inspector; `Load .wsck` offers drag-and-drop checkpoint validation, terrain preview, and resume-backend selection; `Connect Server` offers `Probe Server` and direct `Connect & Monitor ▶` without starting a local sim; Simulation Mode provides Time/Seasonal controls, Compute Backend switching (`GPU`/`WASM`/`CPU`), `Checkpoint & Native Server` (`Export/Import .wsck`, `Push Local → Srv`, `Pull Srv → Local`, live remote `Pause/+6 st/Speed`), 5 weather overlays, streamline controls, telemetry + zonal chart, 3-way parity & profiling, and weather station probe. |
| `weatherMain.ts` | Demo bootstrap, 3-tab World Setup ↔ Simulation / Server Monitor lifecycle, live backend switching (`GPU` default · `WASM 4T/1T` · `CPU Ref`), lossless `.wsck` export/import & preview, `"WSOS"` remote server streaming loop, TDR-safe chunked spin-up/season jumps, ~4 Hz telemetry/probe readbacks, and live `C16×12` 3-way `CPU · WASM · GPU` parity runner. |
| `tests/nwp.test.ts` & `tests/wasmWeather.test.ts` | 13 Vitest weather tests (8 JS NWP geometry/conservation/moist-physics/generator tests + 5 WASM 1T/4T conservation, moist parity, bit-exact `.wsck` / `"WSOS"` TS↔C++ cross-codec, fog-of-war stencil, and `WeatherFeed` tests). |

---

## 4. GPU Buffer Layouts & Zero-Copy Dataflow

All compute and render passes stay strictly $\le 6$ storage buffers per stage (under WebGPU's default limit of 8) and $< 128\text{ MiB}$ per buffer even at `C96 × 12` (`statePool = 81.0 MiB`, `gradBuf = 60.8 MiB`):

| Buffer | Stride & Layout (`f32` / `vec4<f32>`) | Size (`C64 × 12`) |
| :--- | :--- | :---: |
| `cellGeom` | `8 vec4`/cell: `0:(rx,ry,rz,area)`, `1:(ex,ey,ez,sinLat)`, `2:(nx,ny,nz,invArea)`, `3:(elevM,landFrac,albedo,z0)`, `4..7:(gradW[d].xyz, lapCoeff[d])` | `3.15 MB` |
| `edgeGeom` | `16 vec4`/cell (4 edges × 4): `0:(n.xyz,edgeLen)`, `1:(m.xyz,distCenter)`, `2:(eDir.xyz,f32(nbIdx))`, `3:(drm.xyz,cosNonOrtho)` | `6.29 MB` |
| `statePool` | `4 slots × numCells × 12 × 2 vec4`: `vec0:(vx,vy,vz,theta)`, `vec1:(q,phiPrime,omega,cloud)`. Slots: `0=active`, `1=RK1`, `2=RK2`, `3=Laplacian scratch` (`vec1.y=theta'`). | `37.75 MB` |
| `surfPool` | `4 slots × numCells × 1 vec4`: `(ps, Ts, wSoil, precipRate)`. Slot `3`: `.x=ocnDiffRate`, `.y=prevPs` (hourly barometer), `.z=hMix` (prognostic ocean mixed-layer depth, m). | `1.57 MB` |
| `gradBuf` | `numCells × 12 × 6 vec4`: `0:(pgf.xyz,Tv')`, `1:(gTh.xyz,pMid)`, `2:(gQ.xyz,dp)`, `3..5:(gVx/y/z.xyz, 0)` | `28.31 MB` |
| `diag2d` | `numCells × 4 vec4`: `0:(u10.xyz,mslp)`, `1:(cape,cin,stormIdx,precipMmDay)`, `2:(cloud,shear,v500,omega700)`, `3:(t2m,insol,gustBoost,pTendPaHr)` | `1.57 MB` |

**Per-Step Execution Order:**
1. **3× SSP-RK3 stages:** `computeHydrostatic` → `computeGradients` → `computeFluxAndStage`
2. **Biharmonic $\nabla^4$:** `hyperdiffPrep` → `hyperdiffLap` → `hyperdiffApply`
3. **Every 3 dynamics steps:** `computeOceanHeatDiff` → `stepColumnPhysics` (+ `snapshotBarometer` every 1 simulated hour)
4. **Per animation frame:** `stepWindParticles` (`20k–160k`, default `90k` curved 4-segment streamlines) → `vsPlanet/fsPlanet` + `vsWindStream/fsWindStream` (all zero-copy from `statePool`/`surfPool`/`diag2d`).

---

## 5. Hard-Won Numerical & WebGPU Invariants

Do **not** break these when extending the NWP solver or shaders:

1. **Exact Simmons–Burridge `alpha` Lower Bound:** Keep `alpha` clamped to `[1e-4, 0.99]`, never `0.05` (surface layer `k=11` has $\alpha_{11} \approx 0.0178$). Violating this breaks `pMid` and ruins hydrostatic lake-at-rest over mountains.
2. **Sign-Safe Venkatakrishnan Limiter:** Always compute $a = \max(0, \pm \Delta_{\max/\min}) \ge 0$ and $b = |\Delta_f| > 0$ before evaluating $(a^2 + 2ab + \varepsilon^2)/(a^2 + 2b^2 + ab + \varepsilon^2)$. Never multiply both sides by signed `deltaFace` with a positive floor in the denominator.
3. **Terrain-Referenced $\theta'$ Hyperdiffusion:** Never apply $\nabla^4$ directly to raw $\theta$ along sloping $\eta$-levels; always subtract $T_{\text{ref}}(p_{\text{ref}}/p_{\text{mid}})^\kappa$ first so mountain slopes don't spuriously heat/cool.
4. **Float32-Unbiased RK3 Combination:** Always use `u0 + w * (uEul - u0)` instead of `(1 - w) * u0 + w * uEul` in WGSL to avoid the `+2.98e-8/step` IEEE-754 `f32(1/3) + f32(2/3)` rounding drift.
5. **Cross-Face Bilinear Sampling (`resolveFaceTap`):** Never clamp bilinear coordinates `(i0, i1, j0, j1)` to `[0, N-1]` inside `globeShaders.wgsl` or `globeParticles.wgsl`; doing so creates visible cube-edge steps and `fwidth()` dotted contour artifacts along all 12 cube edges.
6. **Read-Only Storage in Vertex/Fragment Shaders:** Keep particle compute (`globeParticles.wgsl`, `storage, read_write`) in its own module separate from particle rendering (`globeShaders.wgsl`, `storage, read`), as WebGPU forbids `read_write` storage bindings in vertex shaders.
7. **Destroy-Safe `mapAsync` Readbacks:** Rebuilding a planet destroys the old `NwpGpuSolver` while a periodic `readbackSurfaceAndDiag()` may be awaiting `mapAsync`. Always guard `mapAsync` with `try/catch` checking `this.destroyed` so rebuilds never emit uncaught `AbortError`s.
8. **CPU/GPU Parity Lockstep:** Any physics or numerical change made in `nwpDynamics.wgsl` / `nwpPhysics.wgsl` MUST be mirrored in `nwpCpu.ts` (and vice versa) and verified via the in-app `CPU vs GPU Parity` button and `npm test`.
9. **Exact-LCL Lifting, Trade-Inversion Shallow Cap & Free-Tropospheric Deep Heating:** Always lift unsaturated parcels dry to the exact fractional LCL before moist-adiabatic integration (never integrate moist from `pPrev` when unsaturated there), keep shallow trade cumulus strictly capped at `LEVEL_SHALLOW_TOP` (`k=8`, ~1.55 km) with moisture-gated cloud-top entrainment (`rhTop > 0.78 && rhAbv < 0.72`), and keep deep convective heating in `k = lnbEnt..10` (exporting excess `k=11` moisture aloft without heating `k=11`).
10. **Marine Charnock/WISHE, Storm Mixed-Layer & Land Thermal Roughness:** Keep ocean Charnock roughness near `2.4e-6 * v^2` (capped at `0.0016 m`) with marine $C_k / C_D \in [1.12, 1.34]$ and wind-driven storm mixed-layer deepening (`hBase → 42 m`, `8h/36h` inertia) for WISHE tropical-cyclone intensification, and keep land thermal roughness $z_{0h} = 0.1\,z_{0m}$ paired with $C_{\text{land}} = 7.5\times 10^5\text{ J m}^{-2}\text{ K}^{-1}$ so diurnal continental heating stays realistic on the `~139 m` surface layer.
11. **Windows WebGPU TDR Batch Budget:** Keep `MAX_BATCH_PHYS <= 16` in `nwpGpu.ts` and per-frame fast-forward chunks `<= 12` (`C64`) / `<= 6` (`C96`) in `weatherMain.ts` so 12-level compute submits never trigger Windows WDDM's 2-second GPU TDR reset.

---

## 6. Verified Baselines & Next Development Directions

### Verified Test & Live WebGPU Baselines
- **`npm run build`:** Clean `tsc --noEmit && vite build` (`~590 ms`) for `index.html`, `designer.html`, and `weather.html`.
- **`npm test`:** **12/12 suites, 64/64 tests passing**, including:
  - Cubed-sphere exact spherical area ($< 10^{-6}$) & exact edge reciprocity, 2nd-order WLS gradient & exact parallel transport.
  - Exact lake-at-rest over a steep 3,500 m Gaussian mountain (`< 0.01 kt` spurious wind, mass drift `< 10^{-6}`).
  - Exact 3D Williamson Test Case 2 solid-body rotation (`30 m/s` jet held within `< 1%`, mass drift `< 10^{-6}`).
  - Balanced Jablonowski–Williamson (2006) baroclinic cyclogenesis (`C24` reaches `34 kt` surface winds by Day 9 with `-1.8e-8` mass drift).
  - Full 12-level moist tilted-planet physics: mass conservation (`< 10^{-5}`), non-negative moisture ($q \ge 0$), strong trade winds, realistic CAPE/storms, 24h diurnal land heating contrast, seasonal ITCZ shift, and wind-driven storm mixed-layer deepening + developing-wave upper-tropospheric convective heating.
  - Procedural spherical landmass & ocean-island generator: high-spread global continent uniformity vs. clustered Pangaea, abundant separate ocean islands & volcanic arcs, exact `0%–100%` ocean fraction calibration, deep `<= -900 m` pure aquaplanet bathymetry, and seed determinism.
- **Live WebGPU Demo (`http://localhost:5173/weather.html`, 0 Console / WGSL / WebGPU / TDR errors):**
  - **CPU vs. GPU Parity (`C16×12`, 6 full RK3+Phys steps):** `ps` rel diff `3.21e-5%`, `θ` rel diff `4.31e-4%`, `v` max diff `5.27e-4 m/s` (`1.36e-3%`), CAPE diff `0.25 J/kg`.
  - **`C64×12` & `C96×12` Climate & Deep Tropical Cyclones:** `59–60 FPS`, `1.2e-5`–`1.6e-5` mass drift over 36–39 simulated days, global mean `T2m = 15.5–16.1 °C`, sharp ITCZ (`9.0°–11.1°N` in late NH summer), brisk trade winds (`-3.2` to `-3.4 m/s` zonal mean), deep mid-latitude lows (`964–968 hPa`, `38–41 kt`), and coherent, deeply intensifying emergent tropical cyclones across both grids (e.g., `992.4 hPa` with `36.7 kn` sustained eyewall + `+38 kn` gusts on `C64`, and `978–988 hPa` with `35–50 kn` sustained eyewall winds, `+38 kn` gusts, and `227+ mm/day` spiral rainbands on `C96`).

### Suggested Next Directions for the NWP Model
1. **Portable C++17 + Google Highway SIMD / WASM & Authoritative Server Port ([NATIVE_WEATHER_PLAN.md](./NATIVE_WEATHER_PLAN.md)):**
   - Empirical Node.js profiling of `nwpCpu.ts` (`C48`: `521 ms/step`, `C64`: `923 ms/step`, `C96`: `2,060 ms/step`) shows **`computeGradients` (48%–49%)** and **`computeFluxAndStage` (26%–28%)** dominate runtime due to ~684 redundant `log`/`exp`/`pow` calls and ~72 `acos`/`sqrt` calls per column per step.
   - Follow Phases 0–4 in [NATIVE_WEATHER_PLAN.md](./NATIVE_WEATHER_PLAN.md): Level-Major SoA horizontal-column Highway SIMD, cubed-sphere interior unit-stride (`c±1`, `c±N`) fast paths, `hwy/contrib/math/math-inl.h` transcendentals, separate `256 MB` MT WASM bundles (`public/wasm/windsim_weather_{st,mt}.{mjs,wasm}`), lossless `float32` checkpoints, fog-of-war `3×3`/`5×5` local player stencils, authenticated Owner-only global slabs, and zero-IPC `WeatherFeed` integration with `native/solvers/`.
2. **Optional Equatorial Ocean Upwelling & Stronger Mid-Latitude Gales:**
   - Add an optional universal wind-driven equatorial Ekman upwelling term to the slab ocean (forming a natural equatorial cool tongue under easterlies) if even sharper equatorial SST gradients or ENSO-like zonal asymmetries are desired.
   - Explore a mild stratospheric polar-vortex radiative floor (keeping polar highs below `~1035 hPa`) and split-explicit gravity-wave substepping for larger `Δt` at `C96×12`.
3. **Coastal Diurnal Land/Sea Breeze Analysis at `C96`:** Add a localized coastal probe / diurnal wind-vector anomaly visualizer (subtracting the 24-hour running mean wind to highlight pure onshore afternoon sea-breeze and offshore nighttime land-breeze convergence along shorelines).
4. **Subgrid Storm Cell & Wave Fetch Coupling (Preparing Integration with Sailboat Sim):**
   - Build a clean `WeatherFeed` query API (`sampleWeatherAt(lat, lon, timeSec)`) interpolating NWP 10 m wind, MSLP/barometer tendency, CAPE/CIN, squall gust cells, and fetch-integrated JONSWAP wave height/period directly into the sailboat simulation (`src/main.ts` / `src/physics/waterSurface.ts` and `native/weather/weather_feed.{hpp,cpp}`).
   - Add a multi-year climate recorder (Hovmöller latitude-vs-day ITCZ & zonal-wind diagram) for tuning random planetary parameter ranges.
