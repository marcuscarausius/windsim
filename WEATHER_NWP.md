# WindSim Global NWP Weather Simulation — Numerical Methods & Architecture Reference

This document is the complete technical reference for WindSim's GPU-accelerated global Numerical Weather Prediction (NWP) prototype (`src/weather/`, `weather.html`, `tests/nwp.test.ts`). It explains **what** numerical methods and physics parameterizations are used, **why** each was chosen, how the codebase and WebGPU buffers are structured, every hard-won numerical/WGSL invariant, and verified baselines for continuing development in a fresh session.

> For the sailboat hydrodynamics/aerodynamics prototype (`index.html`, `src/physics/`, `src/geometry/`), see [ARCHITECTURE.md](./ARCHITECTURE.md).

---

## 1. Design Goals & Model Selection Rationale

WindSim requires a global planetary atmosphere simulator for procedurally generated spherical planets with random continents, islands, mountain chains, and Earth-like axial tilts that:
1. Emergently produces **trade winds**, a **seasonally migrating ITCZ**, subtropical highs, mid-latitude baroclinic **low-pressure systems with quasi-geostrophic spiraling high winds**, and **24-hour diurnal land/sea heating cycles**.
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
  - `C96`: `55,296` columns (`~96 km` mean $\Delta x$, `Δt = 70 s`) — sharper fronts and coastal diurnal thermal gradients on RTX 3080+.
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
   - 3-deck maximum-random cloud overlap (`High: k=2–4`, `Mid: k=5–8`, `Low: k=9–11`) with `rhCrit = 0.82–0.88`, scattered fair-weather shallow trade cumulus, and decaying convective anvil memory into radiation.
   - Shortwave reflection weights low/mid water clouds strongly (`0.90`/`0.78`) vs. moderate high ice anvils (`0.52`), plus $\tau_{\text{sw}}(\sigma) = 0.22\sigma^2$ atmospheric absorption.
   - Layer-by-layer longwave optical depth combines latitude-independent well-mixed GHG absorption, pressure-broadened prognostic layer water vapor (`0.072 * wLayer * (0.55 + 1.45 * sigMid)`), and layer cloud LW emissivity (`1.25 * cloudLvl[k]` for `k=2..10`). Dry subsiding subtropics radiate efficiently to space (building strong subtropical highs), while humid ITCZ towers and tropical cyclones trap outgoing LW aloft (cloud-radiative feedback).
3. **Realistic Charnock Marine Fluxes (WISHE-Ready) & 12-Level Implicit Vertical PBL:**
   - True Charnock ocean roughness (`z0 = clamp(0.00012 + 2.6e-6 * v^2, 0.00012, 0.0024)`) with Powell/Donelan high-wind saturation vs. terrain-dependent land roughness, separate momentum vs. heat/moisture bulk Richardson stability factors (`C_D ≈ 1.1–1.5e-3` in trades, saturating near `~1.6–2.0e-3` in gales; marine enthalpy-to-drag ratio $C_k / C_D \approx 1.12\text{–}1.25$ enabling WISHE tropical-cyclone intensification), sensible heat ($\text{SH}$), and latent heat ($\text{LH}$) scaled by land soil-moisture efficiency $\beta(w_s)$.
   - Vertical eddy diffusivity $K_z$ (mixing-length + gradient Richardson number with low free-tropospheric background floor `0.06 m²/s` preserving sharp trade inversions) solved via a **12-level implicit backward-Euler tridiagonal (Thomas) solver** in registers.
4. **Large-Scale Condensation & Exact-LCL Entraining-Plume Deep/Shallow Convection:**
   - 2-step Newton saturation adjustment (Bolton 1980 saturation vapor pressure) for grid-scale supersaturation.
   - Exact-LCL dry-to-moist adiabatic parcel lifting computes standard diagnostic **CAPE** and **CIN** (undiluted) alongside an **entraining plume** ($\varepsilon = 0.18\text{ km}^{-1}$) sensitive to free-tropospheric humidity and trade-wind inversions.
   - **Deep precipitating convection** triggers when entraining CAPE $> 35\text{ J/kg}$, CIN $< 110\text{ J/kg}$, and LNB reaches $\le k = 5$ ($\sim 530\text{ hPa}$), relaxing free-tropospheric levels (`k = lnb..10`, $\tau = 3\text{ hr}$, $RH_{\text{ref}} = 0.80$) while exporting excess subcloud moisture above $84\%$ RH upward into free-tropospheric latent heating — strictly conserving column moist static energy while keeping the surface layer `k = 11` fueled for WISHE.
   - **Shallow non-precipitating trade-wind cumulus** is strictly capped at the trade inversion (`k = max(lnb, 8)..11`, $\sim 1.55\text{ km}$) with conservative cloud-top entrainment across `kTopSh - 1 <-> kTopSh`, allowing the dry subsiding subtropics to stay dry aloft (`10–40%` RH) while trades transport moisture equatorward into a tight `~6°–10°` ITCZ that undergoes barotropic breakdown into tropical lows and cyclones.
5. **Subgrid Thunderstorm & Squall Parametrization:**
   - Combines CAPE buoyancy, CIN cap suppression ($\exp(-\text{CIN}/120)$), dynamic ascent/convective lift ($-\omega_{700}$ & $P_{\text{conv}}$), and deep-layer shear ($|\mathbf{v}_{300} - \mathbf{v}_{\text{sfc}}|$) into `stormIdx ∈ [0, 1]` and convective gust boost $\Delta v_{\text{gust}} \propto \text{stormIdx}\sqrt{2\cdot\text{CAPE}}$.
6. **Interactive Slab Ocean & Land Bucket:**
   - Ocean mixed-layer depth automatically scales with orbital year length:
     $$h_{\text{mix}} = \text{clamp}\!\left(28.0 \cdot \frac{Y_{\text{days}}}{365.25},\; 3.5,\; 60.0\right)\text{ m}$$
     For the 90-day default year, $h_{\text{mix}} \approx 6.9\text{ m}$ preserves the dimensionless seasonal thermal inertia $\omega_{\text{yr}} C_{\text{ocn}} / \lambda$ (Earth-like ~1.3-month equivalent lag and ITCZ swing) while keeping diurnal ocean temperature drift $< 0.3\text{ K}$.
   - Gentle **ocean-only horizontal heat diffusion** ($K_{\text{ocn}} = 0.45\times 10^5 \cdot (365.25/Y_{\text{days}})$) prevents polar snowball freeze-out without washing out mid-latitude baroclinicity; smooth sea-ice/snow albedo ramp below `271.5 K`.
   - Land cells use realistic diurnal soil thermal capacity ($C_{\text{land}} = 7.5\times 10^5\text{ J m}^{-2}\text{ K}^{-1}$, producing crisp 7–11 K 24-hour diurnal land heating cycles peaking mid-afternoon) and a 150 mm soil moisture bucket ($w_s$) that naturally drives desert vs. lush biomes.

---

## 3. Codebase Structure & Module Map

### Entry Points & Build Config
- `weather.html` — Standalone Global NWP demo page (`<canvas id="gpu-canvas">` + `<div id="hud-root">`, loads `/src/weather/weatherMain.ts`).
- `vite.config.ts` — Multi-page Rollup build outputting both `dist/index.html` (Sailboat) and `dist/weather.html` (Weather NWP).

### Core Modules (`src/weather/`)
| File | Responsibilities |
| :--- | :--- |
| `planetConfig.ts` | Physical constants, `HYBRID_A`/`HYBRID_B`, `PlanetParams`, `computeScaledOceanDepth()`, `randomizePlanetParams()`, `recommendedDynamicsDt()`, `computeSunDirection()`. |
| `cubedSphere.ts` | Equiangular face-to-sphere mapping (`faceAlphaBetaToUnitVec`, `unitVecToFaceCoords`, `unitVecToCellIndex`), exact spherical areas, verified 4-neighbor cross-face topology, geodesic `parallelTransport()`, WLS tangent gradient weights, packed `cellGeom` & `edgeGeom` buffers. |
| `planetGenerator.ts` | Seeded 3D spherical Voronoi tectonic-plate + multi-octave fBm/ridged elevation generator supporting full `0%–100%` ocean coverage (including exact 100% aquaplanet with deep bathymetry and 0% land planet), smoothed NWP orography, albedo & roughness. |
| `nwpCpu.ts` | Full CPU reference NWP solver (`NwpCpuSolver`) mirroring GPU buffer layouts 1-to-1, plus benchmark initializers (`initIsothermalRest`, `initBaroclinicWaveTest`, `initRealisticClimate`), and shared `summarizeGlobalState()`. |
| `nwpDynamics.wgsl` | WebGPU compute kernels: `computeHydrostatic`, `computeGradients`, `computeFluxAndStage`, `hyperdiffPrep`, `hyperdiffLap`, `hyperdiffApply`, `updateDiagnostics` (**6 storage buffers**). |
| `nwpPhysics.wgsl` | WebGPU compute kernels: `computeOceanHeatDiff`, `stepColumnPhysics`, `snapshotBarometer` (**5 storage buffers**). |
| `nwpGpu.ts` | `NwpGpuSolver` managing all GPU buffers, 3 pre-bound RK3 stage uniforms, 256-byte dynamic-offset physics uniform ring (batching up to `16 × physicsInterval` steps per submit for Windows TDR safety), serialized `mapAsync` readbacks with `AbortError` destroy safety. |
| `globeShaders.wgsl` | Zero-copy 3D planet vertex/fragment shaders with exact **cross-face $C^0$ bilinear sampling** (`resolveFaceTap`), 7 weather overlays, high-contrast cobalt ocean/shelf + relief-shaded continents + coastline rims, screen-space anti-aliased 4 hPa isobars, 24h day/night terminator, clouds, CAPE storm glow, lat/tropics graticule, subsolar & probe markers, and streamline line-list rendering (**4 storage buffers**). |
| `globeParticles.wgsl` | GPU compute kernel (`stepWindParticles`) advecting `36,000` spherical wind streamline particles along live 10 m or 500 hPa wind (**4 storage buffers**). |
| `globeRenderer.ts` | Raw WebGPU 4× MSAA + `depth24plus` renderer, `PlanetOrbitCamera` with ray-sphere click picking, zero-copy `bindSolver(gpuSolver, visualElev)`. |
| `weatherHud.ts` | Glassmorphic HUD (time/seasonal controls, planet generator & `0–100%` ocean presets, 7 overlays, global telemetry grid, Canvas 2D zonal-mean Trades/Westerlies/ITCZ profile chart, click-to-probe weather station readout). |
| `weatherMain.ts` | Demo bootstrap, non-blocking chunked multi-day spin-up/season-jump loop, ~4 Hz async telemetry/probe readbacks, live `C16×8` CPU-vs-GPU parity runner. |
| `tests/nwp.test.ts` | 5 Vitest geometry, conservation, solid-body rotation, and moist physics tests. |

---

## 4. GPU Buffer Layouts & Zero-Copy Dataflow

All compute and render passes stay strictly $\le 6$ storage buffers per stage (under WebGPU's default limit of 8) and $< 128\text{ MiB}$ per buffer even at `C96 × 12` (`statePool = 81.0 MiB`, `gradBuf = 60.8 MiB`):

| Buffer | Stride & Layout (`f32` / `vec4<f32>`) | Size (`C64 × 12`) |
| :--- | :--- | :---: |
| `cellGeom` | `8 vec4`/cell: `0:(rx,ry,rz,area)`, `1:(ex,ey,ez,sinLat)`, `2:(nx,ny,nz,invArea)`, `3:(elevM,landFrac,albedo,z0)`, `4..7:(gradW[d].xyz, lapCoeff[d])` | `3.15 MB` |
| `edgeGeom` | `16 vec4`/cell (4 edges × 4): `0:(n.xyz,edgeLen)`, `1:(m.xyz,distCenter)`, `2:(eDir.xyz,f32(nbIdx))`, `3:(drm.xyz,cosNonOrtho)` | `6.29 MB` |
| `statePool` | `4 slots × numCells × 12 × 2 vec4`: `vec0:(vx,vy,vz,theta)`, `vec1:(q,phiPrime,omega,cloud)`. Slots: `0=active`, `1=RK1`, `2=RK2`, `3=Laplacian scratch` (`vec1.y=theta'`). | `37.75 MB` |
| `surfPool` | `4 slots × numCells × 1 vec4`: `(ps, Ts, wSoil, precipRate)`. Slot `3`: `.x=ocnDiffRate`, `.y=prevPs` (hourly barometer). | `1.57 MB` |
| `gradBuf` | `numCells × 12 × 6 vec4`: `0:(pgf.xyz,Tv')`, `1:(gTh.xyz,pMid)`, `2:(gQ.xyz,dp)`, `3..5:(gVx/y/z.xyz, 0)` | `28.31 MB` |
| `diag2d` | `numCells × 4 vec4`: `0:(u10.xyz,mslp)`, `1:(cape,cin,stormIdx,precipMmDay)`, `2:(cloud,shear,v500,omega700)`, `3:(t2m,insol,gustBoost,pTendPaHr)` | `1.57 MB` |

**Per-Step Execution Order:**
1. **3× SSP-RK3 stages:** `computeHydrostatic` → `computeGradients` → `computeFluxAndStage`
2. **Biharmonic $\nabla^4$:** `hyperdiffPrep` → `hyperdiffLap` → `hyperdiffApply`
3. **Every 3 dynamics steps:** `computeOceanHeatDiff` → `stepColumnPhysics` (+ `snapshotBarometer` every 1 simulated hour)
4. **Per animation frame:** `stepWindParticles` (36k particles) → `vsPlanet/fsPlanet` + `vsWindStream/fsWindStream` (all zero-copy from `statePool`/`surfPool`/`diag2d`).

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

---

## 6. Verified Baselines & Next Development Directions

### Verified Test & Live WebGPU Baselines
- **`npm run build`:** Clean `tsc --noEmit && vite build` (`~455 ms`) for both `index.html` and `weather.html`.
- **`npm test`:** **8/8 suites, 28/28 tests passing**, including:
  - Cubed-sphere exact spherical area ($< 10^{-6}$) & exact edge reciprocity, 2nd-order WLS gradient & exact parallel transport.
  - Exact lake-at-rest over a steep 3,500 m Gaussian mountain (`< 0.01 kt` spurious wind, mass drift `< 10^{-6}`).
  - Exact 3D Williamson Test Case 2 solid-body rotation (`30 m/s` jet held within `< 1%`, mass drift `< 10^{-6}`).
  - Balanced Jablonowski–Williamson (2006) baroclinic cyclogenesis (`C24` reaches `34 kt` surface winds by Day 9 with `-1.8e-8` mass drift).
  - Full moist tilted-planet physics: mass conservation (`< 10^{-5}`), non-negative moisture ($q \ge 0$), trade winds, realistic CAPE/storms, 24h diurnal land heating contrast, and seasonal ITCZ shift.
- **Live WebGPU Demo (`http://localhost:5173/weather.html`, 0 Console / WGSL / WebGPU errors):**
  - **CPU vs. GPU Parity (`C16×12`, 6 full RK3+Phys steps):** `ps` rel diff `3.26e-5%`, `θ` rel diff `4.10e-4%`, `v` max diff `8.10e-4 m/s` (`2.09e-3%`), CAPE diff `0.27 J/kg`.
  - **`C64×12` Climate & Tropical Dynamics:** `~120–219 steps/s`, `4.7e-7` to `9.0e-6` mass drift over 32 simulated days, sharp `~6°–10°` ITCZ rainband (`ITCZ: 9.6°N` in NH summer), brisk trade winds (`-4.3` to `-6.4 m/s` zonal mean, `13–18 kt` trades in both hemispheres), dual-hemisphere mid-latitude westerlies (`+1.7` to `+2.3 m/s`), dry subsiding subtropics (`10–40%` mid-tropospheric RH across a resolved trade-wind inversion), deep mid-latitude lows (`966 hPa`, `35+ kt`), and emergent closed tropical cyclones / ITCZ-breakdown vortices (e.g., `998.5 hPa` deepening core at `15.3°N` with 3–4 concentric 4 hPa isobars, calm eye, `22 kn` spiraling eyewall, `+39 kn` squall gusts, and `148 mm/day` spiral rainbands).

### Suggested Next Directions for the NWP Model
1. **Stronger Continental Mid-Latitude Westerlies & Deeper Storm Tracks:** On `100% Aquaplanet`, dual-hemisphere mid-latitude surface westerlies (`+W`) appear cleanly; on continental worlds (`68%` ocean), zonal-mean `36–58°` surface wind can still dip slightly negative when polar highs sit around `1045–1055 hPa`. Next experiments to strengthen the Ferrel cell and reach `35–55 kt` oceanic gales:
   - Slightly lower ocean surface drag / land mountain form drag at mid-latitudes,
   - Add a mild stratospheric polar-vortex radiative equilibrium floor (preventing excessive polar high-pressure domes above `1035 hPa`), or
   - Test a 10–12 vertical level grid (finer upper-tropospheric jet resolution) or split-explicit gravity-wave substepping for larger `Δt` at `C96`.
2. **Coastal Diurnal Land/Sea Breeze Analysis at `C96`:** Add a localized coastal probe / diurnal wind-vector anomaly visualizer (subtracting the 24-hour running mean wind to highlight pure onshore afternoon sea-breeze and offshore nighttime land-breeze convergence along shorelines).
3. **Subgrid Storm Cell & Wave Fetch Coupling (Preparing Integration with Sailboat Sim):**
   - Build a clean `WeatherFeed` query API (`sampleWeatherAt(lat, lon, timeSec)`) interpolating NWP 10 m wind, MSLP/barometer tendency, CAPE/CIN, squall gust cells, and fetch-integrated JONSWAP wave height/period directly into the sailboat simulation (`src/main.ts` / `src/physics/waterSurface.ts`).
   - Add a multi-year climate recorder (Hovmöller latitude-vs-day ITCZ & zonal-wind diagram) for tuning random planetary parameter ranges.
