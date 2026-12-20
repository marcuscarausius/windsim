# WindSim Sailboat Simulation — Numerical Design, Algorithms & Verification Reference

This document is the deep mathematical, algorithmic, and verification companion to [ARCHITECTURE.md](./ARCHITECTURE.md) for WindSim's sailing simulation (`index.html`, `designer.html`, `src/physics/`, `native/`, `src/geometry/`, `tests/`). It explains **which** numerical methods govern each of the 5 coupled physics passes, **how** they are discretized across the TypeScript CPU reference solvers, the portable C++17 + Google Highway WASM SIMD128 engine ([NATIVE_PHYSICS_PLAN.md](./NATIVE_PHYSICS_PLAN.md)), and the WebGPU (`WGSL`) compute shaders, **why** specific stabilization guards exist, and **how** the codebase validates physical fidelity and CPU–WASM–GPU parity.

> For a systematic audit of the assumptions baked into these algorithms—and how hard each is to remove for a freeform "KSP-style" ship designer—see [SAILBOAT_ASSUMPTIONS.md](./SAILBOAT_ASSUMPTIONS.md).

---

## 1. Coupled Multi-Physics Decomposition & Time-Stepping Architecture

### Why This 5-Solver Decomposition?
Typical real-time sailing simulations rely on Velocity Prediction Program (VPP) polar lookup tables or 2D strip-theory lift/drag curves authored per boat. Those cannot generalize to arbitrary hull forms, appendage combinations, or multi-sail interactions. Conversely, full 3D incompressible Navier–Stokes CFD (VoF / Lattice-Boltzmann / SPH) at hull-to-rig Reynolds numbers ($Re \sim 10^7$) is orders of magnitude too slow for interactive 60 FPS WebGPU execution.

WindSim occupies the naval-architecture sweet spot between those extremes by decomposing the fluid–structure problem into **five first-principles reduced-order continuum solvers** coupled through a single 6-DOF rigid body:

1. **Exact Clipped-Triangle 3D Hydrostatics + Viscous/Form Drag** (`O(N_tri)`) — exact buoyancy, righting moments, ambient wave Froude–Krylov loads, ITTC-57 skin friction, and cross-flow damping.
2. **2D Spectral Deep-Water Kelvin Wake** (`O(G^2 \log G)`, $G = 128$) — linear free-surface wave radiation, bow/stern wave interference, hull-speed drag wall, and dynamic wave trim.
3. **3D Morino Source–Doublet Panel Method (BEM)** (`O(N_{\text{bem}}^2)`) — 3D attached hydrodynamic lift, rudder steering torque, keel/hull hydrodynamic interaction, induced drag, and sharp-edge cross-flow separation.
4. **3D Unsteady Vortex-Ring Lattice (UVLM) + Convecting Free Wake** (`O(N_{\text{vlm}}^2 + N_{\text{vlm}} N_{\text{wake}})`) — 3D multi-sail lifting aerodynamics, slot/downwash coupling, unsteady Wagner ramp, Kirchhoff stall/downwind bluff drag, and wind shadow.
5. **10-Substep Continuum XPBD Deformable Sailcloth** (`O(S \cdot N_{\text{cloth}})`) — two-way aeroelastic billowing, tension-only wrinkling, tack inversion, battens, running rigging, and dynamic spar articulation.

### Multi-Rate Per-Frame Execution & Dataflow

In production (`GPU Compute` mode in [src/main.ts](src/main.ts)), expensive $O(N^2)$ boundary-integral and aeroelastic passes run **once per rendered frame (~60 Hz)**, while the fast wave, hydrostatic, and 6-DOF rigid-body passes run at **2 substeps per frame** (1 substep in CPU mode) with $\Delta t = \min(\Delta t_{\text{frame}}, 1/45) / \text{substeps}$:

```mermaid
flowchart LR
    Trim["Auto-Trim / Manual Sheet & Rudder Sync"] --> BEM["3D Hull BEM\npanelHydro.wgsl (1x/frame)"]
    Trim --> UVLM["3D Sail UVLM + Free Wake\naeroVlm.wgsl (1x/frame)"]
    UVLM -->|"panelForces (3D world)"| Cloth["10-Substep XPBD Cloth FSI\nsailCloth.wgsl (1x/frame)"]
    Cloth -->|"Deformed positions & vCloth"| UVLM
    Cloth -->|"Live clew/peak verts"| Render["WebGPU Renderer\nshaders.wgsl"]
    BEM -->|"triCpBuffer (zero-copy)"| Render
    UVLM -->|"panelCpBuffer (zero-copy)"| Render
    subgraph Sub["Inner Loop (2x/frame GPU, 1x CPU)"]
        Wake["2D Spectral Kelvin Wake\nkelvinWake.wgsl"] -->|"etaBandsBuffer (zero-copy)"| Hydro["Clipped-Tri Hydrostatics\nhydrostatics.wgsl"]
        Hydro -->|"F_hydro, T_hydro"| RB["6-DOF Rigid Body\nstepRigidBodyStabilized"]
        BEM -.->|"F_bem, T_bem (held)"| RB
        UVLM -.->|"F_aero, T_aero (held)"| RB
        RB -->|"Updated pose, vel, omega"| Wake
    end
    Wake -->|"etaBandsBuffer.w (zero-copy)"| Render
    Hydro -->|"triMetricsBuffer (zero-copy)"| Render
```

### Verified Baseline Mesh & Solver Complexity (Default Presets)

| Preset | Hull Tris / Verts | Sharp Edges (`> 42°`) | Displacement (t) | $GM_0$ (m) / AVS | Sails / Area ($\text{m}^2$) | UVLM Panels | Cloth Verts / CST Tris / Dist / Cables |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Age-of-Sail Frigate (36 m)** | 1,788 / 898 | 250 | 561.0 | 1.432 / 129.8° | 12 (9 sq + 1 gaff + 2 jib) / 1,218.0 | 168 | 862 / 1,344 / 2,308 / 28 |
| **Traditional Full-Keel Cutter (11.5 m)** | 1,580 / 794 | 234 | 9.92 | 0.432 / 149.4° | 3 (1 gaff + 2 jib) / 84.2 | 75 | 363 / 600 / 1,009 / 10 |
| **Modern Fin-Keel Sloop (12.2 m)** | 2,024 / 1,020 | 249 | 7.21 | 1.602 / 134.5° | 2 (1 main + 1 genoa) / 90.4 | 100 | 460 / 800 / 1,300 / 5 |
| **Wigley Benchmark Hull (16 m)** | 1,452 / 728 | 143 | 11.66 | 0.402 / 160°+ | 0 / 0.0 | 0 | 0 / 0 / 0 / 0 |

---

## 2. Rigid-Body 6-DOF Dynamics, Mass Composition & Static Stability

**Implementation:** [src/physics/mass.ts](src/physics/mass.ts), [src/physics/rigidBody.ts](src/physics/rigidBody.ts), [src/physics/stability.ts](src/physics/stability.ts), [src/math/quat.ts](src/math/quat.ts)

### 2.1 Mass & Inertia Tensor Composition
A vessel's inertia is assembled in `float64` from an arbitrary array of enabled solid cuboid `MassItem` entries $(m_i, \mathbf{p}_i, (l_{x,i}, l_{y,i}, l_{z,i}))$ via the exact parallel-axis theorem:
$$M = \sum_i m_i, \qquad \mathbf{x}_{\text{CG}} = \frac{1}{M}\sum_i m_i \mathbf{p}_i, \qquad \mathbf{r}_i = \mathbf{p}_i - \mathbf{x}_{\text{CG}}$$
$$I_{xx} = \sum_i \left[\frac{m_i}{12}(l_{y,i}^2 + l_{z,i}^2) + m_i(r_{y,i}^2 + r_{z,i}^2)\right], \qquad I_{xy} = -\sum_i m_i r_{x,i} r_{y,i}$$
and cyclically for $I_{yy}, I_{zz}, I_{xz}, I_{yz}$. The full symmetric $3\times 3$ tensor $\mathbf{I}_{\text{body}}$ and its analytical inverse $\mathbf{I}_{\text{body}}^{-1}$ are stored column-major (`Mat3`). When mass items change dynamically (e.g., unloading cannons or adding deck cargo), `remapStateForNewMassProps()` holds the geometric hull origin $\mathbf{x}_{\text{hull}} = \mathbf{x}_{\text{CG}} - \mathbf{R}\mathbf{x}_{\text{CG,local}}$ stationary in world space and recomputes angular momentum $\mathbf{L} = \mathbf{I}_{\text{world}}\boldsymbol{\omega}$ to preserve continuous angular velocity.

### 2.2 Symplectic 6-DOF Integration & Explicit-Coupling Stabilization
World-space inverse inertia is $\mathbf{I}_{\text{world}}^{-1} = \mathbf{R}\,\mathbf{I}_{\text{body}}^{-1}\,\mathbf{R}^\top$, where $\mathbf{R}$ is formed from unit quaternion $\mathbf{q} = (x, y, z, w)$ representing body-to-world rotation (intrinsic ZYX naval convention: $\mathbf{q} = \mathbf{q}_z(\psi)\mathbf{q}_y(\theta)\mathbf{q}_x(\phi)$).

- **Exact Symplectic Euler (`stepRigidBody`, used in analytical unit tests):**
  $$\mathbf{v}^{n+1} = \mathbf{v}^n + \frac{\Delta t}{M}\mathbf{F}_{\text{net}}, \qquad \mathbf{x}_{\text{CG}}^{n+1} = \mathbf{x}_{\text{CG}}^n + \Delta t\,\mathbf{v}^{n+1}$$
  $$\mathbf{L}^{n+1} = \mathbf{L}^n + \Delta t\,\boldsymbol{\tau}_{\text{net}}, \qquad \boldsymbol{\omega}^{n+1} = \mathbf{I}_{\text{world}}^{-1}\mathbf{L}^{n+1}, \qquad \mathbf{q}^{n+1} = \text{normalize}\!\left(\mathbf{q}^n + \frac{\Delta t}{2}(\boldsymbol{\omega}_q^{n+1}\otimes\mathbf{q}^n)\right)$$
  Using angular momentum $\mathbf{L}$ automatically captures Euler gyroscopic cross-coupling without an explicit $\boldsymbol{\omega}\times(\mathbf{I}\boldsymbol{\omega})$ term.
- **Stabilized Production Integrator (`stepRigidBodyStabilized`):** Because BEM and UVLM forces are solved once per frame and applied explicitly across 2 substeps, sharp quadratic damping or restoring roll torques on lightweight fin-keel hulls in 35 kn gales can reverse velocity in a single explicit step. `stepRigidBodyStabilized()` applies four strictly non-invasive guards:
  1. Rejects any non-finite force/torque/timestep input.
  2. **Opposing-damping overshoot cap:** If $|\mathbf{v}| > 0.25\text{ m/s}$ (or $|\boldsymbol{\omega}| > 0.08\text{ rad/s}$), limits the component of $\Delta\mathbf{v}$ (or $\Delta\boldsymbol{\omega}$) opposing the current velocity direction to at most $-0.75|\mathbf{v}|$ (or $-0.75|\boldsymbol{\omega}|$).
  3. **Acceleration caps:** $\|\Delta\mathbf{v}\| \le 6g\,\Delta t$, $\|\Delta\boldsymbol{\omega}\| \le 12\,\Delta t\text{ rad/s}$.
  4. **Absolute speed caps:** $\|\mathbf{v}\| \le 35\text{ m/s}$, $\|\boldsymbol{\omega}\| \le 5\text{ rad/s}$, then resynchronizes $\mathbf{L} = \mathbf{I}_{\text{world}}\boldsymbol{\omega}$.

### 2.3 Quasi-Static Naval Stability Curve ($GZ(\phi)$, $GM_0$, AVS)
`computeStabilityCurve()` in [src/physics/stability.ts](src/physics/stability.ts) evaluates pure calm-water hydrostatics (damping disabled) over starboard heel angles $\phi \in [0^\circ, 160^\circ]$ in $5^\circ$ increments at fixed $\theta = 0$:
- At each $\phi$, `findEquilibriumZ()` performs 34 bisection iterations over $z \in [-S, +S]$ ($S = \max(4, z_{\max} - z_{\min} + 4)$) until $F_{z,\text{buoy}}(z) = Mg$ (sub-millimeter convergence).
- Righting arm is $GZ(\phi) = -\tau_{x,\text{world}} / (Mg)$ (positive roll = starboard heel, so restoring torque is negative about $+X$).
- Initial metacentric height is computed via central finite difference at $\pm 1.5^\circ$: $GM_0 = \frac{GZ(+1.5^\circ) - GZ(-1.5^\circ)}{2\Delta\phi}$.
- Angle of Vanishing Stability (AVS) is linearly interpolated across the first downward zero-crossing of $GZ(\phi)$.

---

## 3. Clipped-Triangle 3D Hydrostatics, Ambient Waves & Viscous/Form Drag

**Implementation:** [src/physics/waterSurface.ts](src/physics/waterSurface.ts), [src/physics/hydrostaticsCpu.ts](src/physics/hydrostaticsCpu.ts), [src/physics/hydrostatics.wgsl](src/physics/hydrostatics.wgsl), [src/physics/hydrostaticsGpu.ts](src/physics/hydrostaticsGpu.ts)

### 3.1 Ambient Ocean Swell
`waterSurface.ts` evaluates a 4-component linear Airy deep-water wave superposition with exact dispersion $\omega_m = \sqrt{g k_m}$, $k_m = 2\pi / \lambda_m$:
$$\eta_{\text{amb}}(x, y, t) = \sum_{m=1}^{4} (s A_m)\cos\theta_m, \qquad \theta_m = k_m(\hat{d}_{x,m} x + \hat{d}_{y,m} y) - \omega_m t + \varphi_m$$
$$\mathbf{u}_{\text{amb}}(x, y, t) = \sum_{m=1}^{4} (s A_m \omega_m)\big(\hat{d}_{x,m}\cos\theta_m,\; \hat{d}_{y,m}\cos\theta_m,\; \sin\theta_m\big)$$
where $s = \text{waveScale}$. Default wavelengths span $42\text{ m}, 24\text{ m}, 15\text{ m}, 9.5\text{ m}$ across four headings.

### 3.2 Exact Waterplane Clipping & Linear Pressure Integration
For every hull triangle $(\mathbf{w}_0, \mathbf{w}_1, \mathbf{w}_2)$ transformed into world space, signed submergence depth is $h_k = \eta_{\text{amb}}(w_{k,x}, w_{k,y}, t) - w_{k,z}$. Triangles are classified by `subCount` $\in \{0, 1, 2, 3\}$:
- `0`: skipped.
- `3`: integrated directly as 1 submerged triangle.
- `1`: cyclic-rotated so vertex $\mathbf{a}$ is submerged ($h_a > 0$), edges intersected linearly at $t_{ab} = \frac{h_a}{h_a - h_b}$, $t_{ac} = \frac{h_a}{h_a - h_c}$, yielding 1 submerged triangle $(\mathbf{a}, \mathbf{p}_{ab}, \mathbf{p}_{ac})$ with depths $(h_a, 0, 0)$.
- `2`: cyclic-rotated so vertex $\mathbf{a}$ is dry ($h_a \le 0$), yielding 2 submerged triangles $(\mathbf{p}_{ab}, \mathbf{b}, \mathbf{c})$ and $(\mathbf{p}_{ab}, \mathbf{c}, \mathbf{p}_{ac})$.

On each submerged sub-triangle $(\mathbf{a}, \mathbf{b}, \mathbf{c})$ with outward unit normal $\hat{\mathbf{n}}$ and area $A$, linear hydrostatic pressure $p(\mathbf{x}) = \rho g h(\mathbf{x})$ integrates **analytically** without quadrature error:
$$\mathbf{F}_h = -\rho g \bar{h} A \hat{\mathbf{n}}, \qquad \bar{h} = \frac{h_a + h_b + h_c}{3}$$
$$\mathbf{c}_p = \frac{(2h_a + h_b + h_c)\mathbf{a} + (h_a + 2h_b + h_c)\mathbf{b} + (h_a + h_b + 2h_c)\mathbf{c}}{4(h_a + h_b + h_c)}, \qquad \boldsymbol{\tau}_h = (\mathbf{c}_p - \mathbf{x}_{\text{CG}}) \times \mathbf{F}_h$$
Submerged volume and 3D Center of Buoyancy moments are integrated identically via Gauss's divergence theorem on the submerged closed surface:
$$\Delta V = -A\bar{h}\,n_z, \qquad \Delta M_x = c_{p,x}\Delta V, \qquad \Delta M_y = c_{p,y}\Delta V, \qquad \Delta M_z = A n_z\!\left(-\bar{\eta}\bar{h} + \frac{1}{2}\overline{h^2}\right)$$
where $\overline{h^2} = \frac{1}{6}(h_a^2 + h_b^2 + h_c^2 + h_a h_b + h_b h_c + h_c h_a)$ is the exact triangle integral of $h^2$.

### 3.3 Calibrated Viscous Skin Friction & Directional Form/Eddy Damping
At each submerged sub-triangle centroid $\mathbf{c}$, relative water velocity is $\mathbf{v}_{\text{rel}} = \mathbf{v}_{\text{CG}} + \boldsymbol{\omega}\times(\mathbf{c} - \mathbf{x}_{\text{CG}}) - \mathbf{u}_{\text{amb}}$. Rather than applying isotropic bluff-body damping—which over-damps forward speed when the Kelvin wake already resolves wave resistance—the solver decomposes both normal and tangential components relative to the vessel's world forward axis $\hat{\mathbf{f}}_{\text{fwd}} = \mathbf{R}(1, 0, 0)^\top$:

- **Normal form & radiation damping:**
  $$v_{n,\text{fwd}} = (\mathbf{v}_{\text{rel}}\cdot\hat{\mathbf{f}}_{\text{fwd}})(\hat{\mathbf{n}}\cdot\hat{\mathbf{f}}_{\text{fwd}}), \qquad v_{n,\text{eff}} = (v_n - v_{n,\text{fwd}}) + \lambda_{\text{long}} v_{n,\text{fwd}}$$
  $$f_n = -\left(\frac{1}{2}\rho C_n |v_{n,\text{eff}}| v_{n,\text{eff}} + c_{\text{lin},n} v_{n,\text{eff}}\right) A$$
  where $C_n = c_{n,\text{push}}$ for $v_{n,\text{eff}} \ge 0$ (`0.28` with BEM on, `0.75` without) and $c_{n,\text{pull}}$ for retreating faces (`0.16` with BEM, `0.35` without), $c_{\text{lin},n} = 240\text{ N}\cdot\text{s/m}^3$, and $\lambda_{\text{long}} = 0.08$ when the Kelvin wake is active (`1.0` otherwise). Heave, roll, pitch, and leeway retain 100% normal damping while longitudinal wave drag is not double-counted.
- **ITTC-1957 turbulent skin friction + cross-flow bilge-eddy damping:**
  $$C_F = \frac{0.075}{(\log_{10} Re - 2)^2}(1 + k), \qquad Re = \max\!\left(2\times 10^5,\; \frac{|U_{\text{fwd}}|L_{\text{WL}}}{\nu}\right), \qquad \nu = 1.19\times 10^{-6}\text{ m}^2/\text{s},\; k = 0.15$$
  Tangential velocity $\mathbf{v}_t = \mathbf{v}_{\text{rel}} - v_n\hat{\mathbf{n}}$ splits into $\mathbf{v}_{t,\text{fwd}} = (\mathbf{v}_t\cdot\hat{\mathbf{f}}_{\text{fwd}})\hat{\mathbf{f}}_{\text{fwd}}$ and $\mathbf{v}_{t,\text{cross}} = \mathbf{v}_t - \mathbf{v}_{t,\text{fwd}}$:
  $$\mathbf{f}_t = -\frac{1}{2}\rho C_F |\mathbf{v}_t| A\,\mathbf{v}_t - c_{\text{lin},t} A\,(0.03\,\mathbf{v}_{t,\text{fwd}} + \mathbf{v}_{t,\text{cross}})$$
  with $c_{\text{lin},t} = 16\text{ N}\cdot\text{s/m}^3$. Pure straight-ahead motion obeys ITTC-57 while roll/heave retains full linear bilge-eddy damping.

### 3.4 Zero-Copy Wake Gather & GPU Reduction
When `wakeEnabled` is active, each submerged hull triangle gathers the depth-attenuated Kelvin wake elevation $\eta_{\text{att}}(c_x, c_y, d)$ directly from `wakeEtaBands` (`@binding(5)`) and adds $\mathbf{F}_w = -\rho g \eta_{\text{att}} A_{\text{wet}}\hat{\mathbf{n}}$ (exact transpose of the wake scatter pass). Per-triangle diagnostics are written zero-copy to `triMetricsBuffer` as `vec4(subFrac, meanPressurePa, wettedArea, dragMag)`, and 64-thread workgroups perform shared-memory binary-tree reductions into `WorkgroupSum` (4 `vec4` per workgroup) before a tiny host readback.

---

## 4. 2D Spectral Deep-Water Kelvin Wake Solver

**Implementation:** [src/math/fft2d.ts](src/math/fft2d.ts), [src/physics/kelvinWakeCpu.ts](src/physics/kelvinWakeCpu.ts), [src/physics/kelvinWake.wgsl](src/physics/kelvinWake.wgsl), [src/physics/kelvinWakeGpu.ts](src/physics/kelvinWakeGpu.ts)

### 4.1 Linearized Free-Surface Potential Formulation
On a periodic toroidal horizontal grid of size $N \times N$ ($N = 128$, physical side length $L = \max(48, \text{round}(5.2 L_{\text{vessel}}))$, cell spacing $\Delta x = L/N$), the free-surface elevation $\eta(\mathbf{x}, t)$ and surface velocity potential $\phi(\mathbf{x}, t)$ satisfy the linearized deep-water gravity-wave equations forced by submerged hull normal volume fluxes distributed across 3 representative depth bands $d_0 < d_1 < d_2$:
$$\frac{\partial \eta}{\partial t} = \mathcal{L}[\phi] + \sum_{b=0}^{2} \mathcal{F}^{-1}\!\left\{e^{-|\mathbf{k}| d_b} W(|\mathbf{k}|)\,\widehat{S}_b(\mathbf{k})\right\} - \gamma(\mathbf{x})\eta$$
$$\frac{\partial \phi}{\partial t} = -g\eta - \gamma(\mathbf{x})\phi$$
where $\widehat{\mathcal{L}[\phi]}(\mathbf{k}) = |\mathbf{k}|\hat{\phi}(\mathbf{k})$ reproduces exact deep-water dispersion $\omega(\mathbf{k}) = \sqrt{g|\mathbf{k}|}$ (phase speed $c_p = \sqrt{g/k}$, group speed $c_g = \frac{1}{2}c_p$, exact $19.47^\circ$ Kelvin wedge angle) without any finite-difference phase error. Depth bands default to:
$$d_0 = \max(0.08, \min(0.25 T, 0.35\Delta x)), \qquad d_1 = \max(d_0 + 0.15, 0.45 T), \qquad d_2 = \max(d_1 + 0.25, 1.05 T)$$

### 4.2 Exact Exponential Time-Stepping & Adjoint Depth-Band Coupling
Assuming constant modal source $\hat{S}_{\text{eff}}(\mathbf{k}) = \sum_b e^{-k d_b} W(k)\hat{S}_b(\mathbf{k})$ over $[0, \Delta t]$, each non-DC Fourier mode ($\mathbf{k} \ne \mathbf{0}$, DC explicitly zeroed) is integrated **analytically** with high-$k$ viscous regularization $\nu = 0.015\Delta x$:
$$\hat{\eta}^{n+1} = \left[\hat{\eta}^n\cos(\omega\Delta t) + \frac{k}{\omega}\hat{\phi}^n\sin(\omega\Delta t) + \hat{S}_{\text{eff}}\frac{\sin(\omega\Delta t)}{\omega}\right] e^{-2\nu k^2 \Delta t}$$
$$\hat{\phi}^{n+1} = \left[\hat{\phi}^n\cos(\omega\Delta t) - \frac{g}{\omega}\hat{\eta}^n\sin(\omega\Delta t) - \hat{S}_{\text{eff}}\frac{g(1 - \cos(\omega\Delta t))}{\omega^2}\right] e^{-2\nu k^2 \Delta t}$$
The smooth cosine anti-aliasing rolloff $W(k) = \frac{1}{2}(1 + \cos(\pi\frac{k - k_{\text{cut}}}{k_{\text{Nyq}} - k_{\text{cut}}}))$ for $k > 0.78 k_{\text{Nyq}}$ is applied **only** during source injection and depth-band reconstruction—never repeatedly to $(\hat{\eta}, \hat{\phi})$—so radiated waves conserve energy cleanly.

**Discrete Energy Conservation (Exact Transpose):**
1. **Scatter:** Each submerged triangle computes approximate wetted fraction $\text{subFrac}$ and normal volume flux $Q = (\mathbf{v}_{\text{rel}}\cdot\hat{\mathbf{n}})A_{\text{wet}}$, distributes $Q$ linearly across the 3 depth bands via `computeDepthWeights(depth)` (with an exponential tail beyond $d_2$), and bilinearly splats $Q / \Delta x^2$ onto the 4 surrounding grid nodes.
2. **Gather (in `hydrostatics.wgsl` / `gatherWakeForces`):** Each triangle samples the 3 depth-attenuated elevation fields $\eta_b = \mathcal{F}^{-1}\{e^{-k d_b} W(k) \hat{\eta}\}$ with the **identical** bilinear stencil and `computeDepthWeights(depth)`, applying $\mathbf{F}_w = -\rho g \eta_{\text{att}} A_{\text{wet}} \hat{\mathbf{n}}$. Because the scatter and gather operators are exact discrete transposes, mechanical wave-drag power equals the rate of energy injected into the spectral wave field ($-\mathbf{F}_w\cdot\mathbf{v} = dE_{\text{wave}}/dt$).

### 4.3 Toroidal Sponge Layer & GPU Packed-FFT Execution
Because the world-space grid wraps toroidally (`wx / dx mod N`), moving ships never require buffer shifts or advection interpolation. Periodic wake wrap-around is eliminated by a ship-centered Chebyshev-box absorbing sponge ($r = \max(|\Delta x_{\text{rel}}|, |\Delta y_{\text{rel}}|)$):
$$\gamma(r) = \gamma_{\max}\left(\text{clamp}\!\left(\frac{r - r_{\text{start}}}{L/2 - r_{\text{start}}}, 0, 1\right)\right)^2, \qquad r_{\text{start}} = 0.72\frac{L}{2}, \quad \gamma_{\max} = 2.8\text{ s}^{-1}$$
applied in physical space via $e^{-\gamma\Delta t}$ (with safety clamps $|\eta| \le 8\text{ m}$, $|\phi| \le 40\text{ m}^2/\text{s}$).

**GPU optimizations (`kelvinWake.wgsl` + `FFT128_WGSL` in `kelvinWakeGpu.ts`):**
- **Fixed-point atomic splatting:** Flux density is clamped to $[-30, 30]\text{ m/s}$ and quantized by `FIXED_SCALE = 16384.0` into `array<atomic<i32>>` (`3 × 128 × 128`), avoiding `i32` overflow during violent drop-tests while remaining race-free.
- **2-for-1 real-signal complex packing:** Two real 2D fields $(A, B)$ are packed as $Z = A + iB$ for a single 2D FFT and unpacked in spectral space via Hermitian symmetry $\hat{A}[\mathbf{k}] = \frac{1}{2}(\hat{Z}[\mathbf{k}] + \hat{Z}[-\mathbf{k}]^*)$, $\hat{B}[\mathbf{k}] = -\frac{i}{2}(\hat{Z}[\mathbf{k}] - \hat{Z}[-\mathbf{k}]^*)$. This cuts the full step down to **6** 2D FFTs (forward `b0+ib1`, forward `b2`, inverse `eta+iphi` for sponge, forward `eta+iphi` post-sponge, inverse `band0+iband1`, inverse `band2`).
- **In-workgroup radix-2 FFT:** Each 1D 128-point row/column pass runs in a single 128-thread workgroup using `var<workgroup> smem: array<vec2<f32>, 128>` and WGSL's hardware `reverseBits()`. All passes execute in **one command encoder with zero CPU readbacks**, writing `etaBandsBuffer` (`vec4(b0, b1, b2, etaSurface)`) directly for zero-copy reads by both `HydrostaticsGPU` and `WebGPURenderer`.

---

## 5. 3D Morino Source–Doublet Panel Method (BEM)

**Implementation:** [src/physics/panelHydroCpu.ts](src/physics/panelHydroCpu.ts), [src/physics/panelHydro.wgsl](src/physics/panelHydro.wgsl), [src/physics/panelHydroGpu.ts](src/physics/panelHydroGpu.ts)

### 5.1 Boundary Integral Equation & Free-Surface Double-Body Mirror
Assuming incompressible, irrotational perturbation potential $\nabla^2\phi = 0$ exterior to the submerged hull surface $S_B$ and trailing vortex wake sheets $S_W$, Morino's interior Dirichlet formulation enforces zero total perturbation potential inside the body ($\phi_{\text{int}} = 0$) and impermeability on $S_B$ ($\partial\phi/\partial n = -\mathbf{v}_{\text{rel}}\cdot\hat{\mathbf{n}} \equiv -\sigma$):
$$\frac{1}{2}\phi_i + \sum_{j=1}^{N} C_{ij}\phi_j + \sum_{w=1}^{N_W} C_{iw}\Gamma_w = -\sum_{j=1}^{N} B_{ij}\sigma_j$$
Active panels are hull triangles whose centroid satisfies $c_z < z_{\text{water}} - 10^{-4}$ (with straddling dry vertices clamped to $z_{\text{water}}$). When `freeSurfaceMirror` is enabled, every panel $j$ and wake strip $w$ is mirrored across $z = z_{\text{water}}$ (swapping vertices $v_1 \leftrightarrow v_2$ to preserve outward normals), enforcing the low-Froude rigid-lid condition $\partial\phi/\partial z = 0$ on $z = z_{\text{water}}$:
- **Doublet influence $C_{ij}$:** Exact planar solid angle via **Van Oosterom & Strackee (1983)**:
  $$C_{ij} = \frac{\Omega_{ij}}{4\pi} = \frac{1}{2\pi}\operatorname{atan2}\!\Big(\mathbf{a}\cdot(\mathbf{b}\times\mathbf{c}),\; |\mathbf{a}||\mathbf{b}||\mathbf{c}| + (\mathbf{a}\cdot\mathbf{b})|\mathbf{c}| + (\mathbf{b}\cdot\mathbf{c})|\mathbf{a}| + (\mathbf{c}\cdot\mathbf{a})|\mathbf{b}|\Big)$$
  with $C_{ii} = \frac{1}{2}$ on the self-panel.
- **Source influence $B_{ij}$:**
  - Self ($i = j$): exact equivalent-area disk integral $\frac{\sqrt{A_j}}{2\sqrt{\pi}}$.
  - Far-field ($|\mathbf{p}_i - \mathbf{c}_j|^2 > 4.8 A_j$): monopole $\frac{A_j}{4\pi|\mathbf{p}_i - \mathbf{c}_j|}$ (`< 0.4%` error).
  - Near-field ($|\mathbf{p}_i - \mathbf{c}_j|^2 \le 4.8 A_j$): 3-point edge-midpoint quadrature ($\frac{A_j}{12\pi}\sum_{m=0}^{2} \frac{1}{|\mathbf{p}_i - \mathbf{m}_m| + \varepsilon}$, $\varepsilon = 10^{-4}\sqrt{A_j} + 10^{-6}$).

### 5.2 Automatic Kutta Trailing-Edge Detection & Sharp-Edge Cross-Flow Separation
Every sharp manifold edge (`dihedralRad > 42°` from `buildHullMesh()`) whose adjacent panels $(p_L, p_R)$ are both active is classified using edge tangent $\hat{\mathbf{e}}$, average outward normal $\bar{\mathbf{n}} = \text{normalize}(\hat{\mathbf{n}}_L + \hat{\mathbf{n}}_R)$, and local relative water flow direction $\hat{\mathbf{f}}_{\text{loc}} = -\mathbf{v}_{\text{loc}}/|\mathbf{v}_{\text{loc}}|$:

1. **Kutta Lifting Trailing Edge** if all three hold:
   - Near-vertical span: $|\hat{e}_z| > 0.55$
   - Laterally opposing sides: $\hat{\mathbf{n}}_L\cdot\hat{\mathbf{n}}_R < -0.15$
   - Facing downstream: $\bar{\mathbf{n}}\cdot\hat{\mathbf{f}}_{\text{loc}} > 0.15$
   
   A horizontal semi-infinite wake quad of length $L_W = \max(8, 4.5 L_{\text{vessel}})$ extends along $\hat{\mathbf{w}} = \text{normalize}(f_{\text{loc},x}, f_{\text{loc},y}, 0)$. Its desingularized solid-angle influence $C_{iw}$ (core radius $r_c = 0.08 L_e + 0.035$ so an upstream fin-keel wake sheet passes smoothly across a downstream spade rudder without a $\pm 0.5$ jump singularity) is **folded directly into the linear system** using the Morino Kutta condition $\Gamma_w = \phi_{p_L} - \phi_{p_R}$:
   $$A_{i, p_L} \leftarrow A_{i, p_L} + C_{iw}, \qquad A_{i, p_R} \leftarrow A_{i, p_R} - C_{iw}$$
2. **Sharp-Edge Cross-Flow Separation** (otherwise, if $\bar{\mathbf{n}}\cdot\hat{\mathbf{f}}_{\text{loc}} > -0.45$, skipping cleaving bow stems):
   $$\mathbf{d}_\perp = \text{normalize}(\hat{\mathbf{e}}\times\bar{\mathbf{n}}), \qquad A_{\text{sep}} = L_e \min\!\left(0.85,\; \frac{1.35\sqrt{A_L A_R}}{L_e}\right)$$
   $$C_{d,\text{edge}} = 1.35\left(1 - 0.82\max(0, \bar{\mathbf{n}}\cdot\hat{\mathbf{f}}_{\text{loc}})^2\right), \qquad \mathbf{F}_{\text{sep}} = -\frac{1}{2}\rho C_{d,\text{edge}} \sin\!\left(\frac{\theta_{\text{dih}}}{2}\right) |v_\perp| v_\perp A_{\text{sep}}\,\mathbf{d}_\perp$$
   This captures cross-flow vortex shedding off 90° timber bar keels and hard chines while attenuating downstream-facing transom base drag.

### 5.3 GPU Preconditioned BiCGSTAB, Bernoulli Pressure & Trefftz-Plane Drag
Because thin lifting foils coupled to Kutta wake columns produce non-symmetric, non-diagonally-dominant systems (where Jacobi diverges), both CPU and GPU solve $\mathbf{A}\boldsymbol{\phi} = \mathbf{b}$ via **Right-Diagonal-Preconditioned BiCGSTAB** warm-started from the previous frame's $\phi$ (indexed by `meshTri`).

- **GPU Implementation (`panelHydro.wgsl` + `PANEL_FORCE_WGSL` in `panelHydroGpu.ts`):**
  - Packs all 9 length-$N$ vectors (`phi, rhs, invD, r, rHat, p, v, s, t`) into one `workVecs` buffer (`V_STRIDE = 1600`), staying at **6 storage buffers** in the main pass and **4** in the force pass.
  - Runs 8–18 fixed iterations in a single command encoder with **zero CPU syncs** using an early-convergence/breakdown freeze (`scalars.iterFlag = -1.0` once $\|\mathbf{r}\|^2 \le \max(10^{-8}, 10^{-7}\|\mathbf{b}\|^2)$ or $|\text{denom}| \le 10^{-12}\max(1, |\text{num}|)$). Reduction kernels keep every thread reaching `workgroupBarrier()` uniformly (never early-returning on storage flags).
  - Note: CPU `solveBiCGSTAB` uses `relTol = 1e-5` (`tolSq = max(1e-12, 1e-10 * ||b||^2)`), while GPU uses `tolSq = max(1e-8, 1e-7 * ||b||^2)` to stop cleanly above `float32` rounding noise.
- **Tangential Velocity & Bernoulli Pressure:**
  On each panel $i$ with local orthonormal tangent basis $(\hat{\mathbf{e}}_1, \hat{\mathbf{e}}_2)$, perturbation surface gradient $(g_u, g_v) = \nabla_s \phi_i$ is solved by $2\times 2$ inverse-distance-squared weighted least squares across smooth neighbors (`smoothNeighbors`, never crossing sharp/Kutta edges), using weight `1.0` for 1-ring neighbors and `0.25` for 2-ring neighbors (full 1-ring + 2-ring on CPU; 3 one-ring + up to 5 two-ring packed into `nb0`/`nb1` on GPU):
  $$\mathbf{v}_t = \mathbf{v}_{\infty, t} + g_u\hat{\mathbf{e}}_1 + g_v\hat{\mathbf{e}}_2, \qquad C_p = \text{clamp}\!\left(1 - \frac{|\mathbf{v}_t|^2}{\min(900, |\mathbf{v}_{\text{rel}}|^2)},\; -2.6,\; 1.0\right)$$
  The lower suction clamp $C_p \ge -2.6$ prevents unphysical infinite suction peaks on heavily deflected rudders or sharp leading edges. Pressure integrates inward as $\mathbf{F}_i = -(\frac{1}{2}\rho |\mathbf{v}_{\text{rel}}|^2 C_p) A_i \hat{\mathbf{n}}_i$ and writes `triCpBuffer` zero-copy on GPU.
- **Exact d'Alembert / Trefftz-Plane Longitudinal Drag Correction:**
  Low-order constant-potential triangles on coarse hulls with sharp bows/transoms suffer non-cancelling longitudinal pressure integration error along `flowDir`. After summing potential forces, the longitudinal component along `flowDir` is replaced by the **Trefftz-plane vortex-wake induced drag** evaluated across all Kutta trailing edges:
  $$D_i = \frac{1}{2}\rho \sum_{w} |\Gamma_w w_{\text{ind}, w}|\,L_w, \qquad \mathbf{F}_{\text{pot}} \leftarrow \mathbf{F}_{\text{pot}} + \big(D_i - (\mathbf{F}_{\text{pot}}\cdot\hat{\mathbf{f}}_{\text{flow}})\big)\hat{\mathbf{f}}_{\text{flow}}$$
  This enforces exact $0.00\text{ kN}$ potential drag straight ahead at zero leeway while retaining 100% of 3D foil lift, rudder torque, and induced drag.

---

## 6. 3D Unsteady Vortex-Ring Lattice (UVLM) & Free Vortex Wake

**Implementation:** [src/physics/aeroVlmCpu.ts](src/physics/aeroVlmCpu.ts), [src/physics/aeroVlm.wgsl](src/physics/aeroVlm.wgsl), [src/physics/aeroVlmGpu.ts](src/physics/aeroVlmGpu.ts)

### 6.1 Wind Profile, 2:1 Curved Cloth Geometry Extraction & Square-Sail Reversal
True wind follows a power-law marine atmospheric boundary layer:
$$\mathbf{v}_{\text{true}}(z) = U_{10}\left(\frac{\max(0.5, z)}{10}\right)^{\alpha}\begin{pmatrix}-\cos\psi_{\text{from}} \\ -\sin\psi_{\text{from}} \\ 0\end{pmatrix}, \qquad \alpha = 0.14$$
`buildVlmPanelGeometries()` maps the live deformed 2:1 fine cloth mesh (`clothSubdiv = 2`, 9 fine vertices per coarse aero panel) into coarse VLM panels:
- **Bound vortex ring:** Leading bound filament runs from $\mathbf{r}_3 \to \mathbf{r}_0$ at the 1/4-chord (`0.25` from luff to leech). Interior rings extend downstream to `1.25` chord; trailing-edge rings attach seamlessly onto station 0 of the free wake (or extend by `wakeLen = 80 m` in steady mode).
- **Filtered 3/4-chord curved collocation:** On 2:1 nested meshes, the collocation point is spanwise-averaged (`0.25 / 0.50 / 0.25`) across the panel's aft half ($u \in [0.5, 1.0]$), and the local camber normal uses a blended aft chord vector `0.45 * cCoarse + 0.55 * cAft`—capturing true broadseam camber and twist while suppressing grid-scale cloth–VLM checkerboard flutter.
- **Damped unsteady cloth velocity:** Nodal cloth velocity enters apparent wind damped to `0.25 * vCloth` (capped at `0.30 * |vRel|`) to avoid 1-frame-lagged explicit negative damping while Robin normal damping operates implicitly inside the XPBD substeps.
- **Square-sail tack flip:** Cloth indexing stays continuously Port ($u = 0$) to Starboard ($u = 1$) across tacks. Whenever `awaRad < -0.05` (wind from Starboard), `buildVlmPanelGeometries()` flips `v00 ↔ v10`, `v01 ↔ v11`, and trailing-edge/upstream indices for all `isSquare` panels so the trailing wake always sheds from the leeward yardarm without permuting cloth vertices.

### 6.2 Convecting Free Vortex Wake (`SailFreeWakeManager`)
Shared identically by CPU and GPU, `SailFreeWakeManager` tracks discrete Lagrangian wake stations behind every trailing-edge panel ($n_{\text{rows}} = 5$, up to `MAX_WAKE_RINGS = 384`):
- Station `0` stays pinned $d_{s0} = \text{clamp}(0.45 c, 0.35, 1.4)\text{ m}$ downstream of the live trailing edge so the trailing bound filament cancels cleanly with row 0's leading filament in steady state while capturing $\partial\Gamma/\partial t$ shedding (reproducing the **Wagner starting-vortex lift ramp**).
- Stations $r \ge 1$ advect in world space each frame by local true wind $\mathbf{v}_{\text{true}}(z)\,\Delta t$ (so relative to the moving ship, wakes trail along apparent wind $\mathbf{v}_{\text{true}} - \mathbf{v}_{\text{boat}}$), with a teleport/divergence reset guard.
- Discrete rows shift downstream every $\Delta t_{\text{shed}} = \text{clamp}(1.05\bar{c}/U_{10}, 0.06, 0.35)\text{ s}$ with `0.93×` per-row viscous circulation decay and downstream-growing vortex core $r_c = 0.14 c + 0.08(r + 1)$ to prevent singular velocity kicks on downwind sails. Row $n_{\text{rows}} - 1$ extends its aft edge by `wakeLen = 80 m` for far-wake closure.

### 6.3 Influence Matrix, Inter-Sail Regularization, Wind Shadow, BiCGSTAB & Force Blending
Each vortex filament $(\mathbf{p}_1 \to \mathbf{p}_2)$ induces velocity via desingularized Biot–Savart:
$$\mathbf{v}(\mathbf{x}) = \frac{1}{4\pi}\frac{\mathbf{r}_1\times\mathbf{r}_2}{D}\left[\mathbf{r}_0\cdot\left(\frac{\mathbf{r}_1}{|\mathbf{r}_1|} - \frac{\mathbf{r}_2}{|\mathbf{r}_2|}\right)\right], \qquad r_c^2 = (0.04^2 + r_{\min}^2)|\mathbf{r}_0|^2 + 10^{-5}$$
where $D = |\mathbf{r}_1\times\mathbf{r}_2|^2 + r_c^2$ for same-sail rings, wake rings, and sea-surface mirror images. For **direct inter-sail interactions** (`sailIndex_j !== sailIndex_i`), a length-independent **Vatistas ($n = 2$) physical vortex core** ($r_{\text{phys}} = 0.14\text{ m}$, independent of segment length $|\mathbf{r}_0|$) replaces $|\mathbf{r}_1\times\mathbf{r}_2|^2 = d_\perp^2|\mathbf{r}_0|^2$ with $\sqrt{d_\perp^4 + r_{\text{phys}}^4}\,|\mathbf{r}_0|^2$:
$$D_{\text{inter}} = \sqrt{d_\perp^4 + r_{\text{phys}}^4}\,|\mathbf{r}_0|^2 + r_c^2, \qquad d_\perp^2 = \frac{|\mathbf{r}_1\times\mathbf{r}_2|^2}{|\mathbf{r}_0|^2}$$
Because its attenuation decays as $(r_{\text{phys}}/d_\perp)^4$, separated multi-sail rigs retain $> 99.8\%$ exact inviscid slot aerodynamics at `0.6 m` gaps (even on `80 m` steady wake legs) while eliminating $1/d_\perp$ velocity spikes when sails cross during tacking or tight overlap.

With sea-surface mirroring across $z = 0$ (reversed ring order `r3, r2, r1, r0` enforcing zero vertical velocity at the waterplane), the linear system solves:
$$\sum_{j=1}^{N}\big[(\mathbf{v}_{\text{ring},j}(\mathbf{c}_i) + \mathbf{v}_{\text{mir},j}(\mathbf{c}_i))\cdot\hat{\mathbf{n}}_i\big]\Gamma_j = -\big(s_i \mathbf{v}_{\text{app},i} + \mathbf{v}_{\text{wake}}(\mathbf{c}_i)\big)\cdot\hat{\mathbf{n}}_i$$
where $s_i = \text{shadow}_i \cdot \text{airFrac}_i$:
- **Strictly short-range coincident-panel Tikhonov guard (`< 0.12 m`):** If a panel $k$ from a *different* sail lies within $d_{\text{colloc}} = |\mathbf{c}_i - \mathbf{c}_k| < 0.12\text{ m}$, the diagonal entry $A_{ii}$ is shifted outward by $A_{ii} \leftarrow A_{ii}\big(1 + 0.18\,\max_k(1 - d_{\text{colloc}}/0.12)^2\big)$. This regularizes the singular antisymmetric ($\pm\Gamma$ checkerboard) mode of stacked sails without distorting the symmetric lifting mode or modifying any rig separated by $\ge 12\text{ cm}$.
- **Multi-sail viscous wind shadow:** Downwind panels ($0.4\text{ m} < d_\parallel < 38\text{ m}$ behind another sail's panel $j$) accumulate a cone-spread velocity deficit ($R = 1.15\sqrt{A_j} + 0.14 d_\parallel$, capped at `deficit <= 0.52`).
- **Knockdown air-submergence ramp:** $\text{airFrac}_i = \text{clamp}((c_{i,z} - 0.05)/0.35, 0, 1)$ smoothly zeros aerodynamic force if a sail dips into the sea.
- **GPU BiCGSTAB (`aeroVlm.wgsl`):** Identical right-diagonal-preconditioned frozen-convergence BiCGSTAB packed into `workVecs` (`10 × 256` floats = 10 slots including `S_SHADOW`), strictly using **8 storage buffers**.

From solved $\Gamma_i$, bound circulation jump $\Delta\Gamma_i = \text{clamp}(\Gamma_i - \Gamma_{\text{up}}, \pm 6|\mathbf{v}_{\text{app}}|\sqrt{A_i})$ drives the **Kutta–Joukowski** force using local total velocity (apparent + self-panel non-bound segments + all other rings + mirrors + convecting free wake, with $|\mathbf{v}_{\text{ind}}| \le 0.9|\mathbf{v}_{\text{app}}|$):
$$\mathbf{F}_{\text{KJ},i} = \rho_{\text{air}}\Delta\Gamma_i\big((\mathbf{v}_{\text{app},i} + \mathbf{v}_{\text{ind},i})\times\mathbf{b}_i\big)$$
This naturally captures exact 3D induced drag $C_{Di} = C_L^2 / (\pi e AR)$ without an empirical formula. It blends via a smooth cosine **Kirchhoff attached-flow fraction** $f_{\text{att}}(\alpha) \in [0, 1]$ (`1.0` for $|\alpha| \le 15^\circ$, cosine rolloff to `0.0` at $|\alpha| \ge 36^\circ$, backwinded $\cos\alpha < 0$ treated as separated) into normal bluff-body cup drag ($C_{d,90} = 1.38$) plus tangential canvas skin friction ($C_f = 0.014$):
$$\mathbf{F}_i = f_{\text{att}}\mathbf{F}_{\text{KJ},i} + (1 - f_{\text{att}})\left(\frac{1}{2}\rho_{\text{air}} C_{d,90}|\mathbf{v}_{\text{app},i}|(\mathbf{v}_{\text{app},i}\cdot\hat{\mathbf{n}}_i)A_i\hat{\mathbf{n}}_i\right) + \frac{1}{2}\rho_{\text{air}} C_f |\mathbf{v}_{t,i}| A_i \mathbf{v}_{t,i}$$
A lumped parasitic rig windage drag ($C_{d,\text{rig}} = 1.15$, area `rigWindageArea` at `(0, 0, rigWindageZ)`) is added on the host side. GPU outputs zero-copy `panelCpBuffer` and `panelForcesBuffer` (`vec4(fx, fy, fz, vAppMag)`).

---

## 7. Substepped XPBD Deformable Sailcloth & Two-Way Aeroelastic FSI

**Implementation:** [src/geometry/sailplan.ts](src/geometry/sailplan.ts), [src/physics/sailClothCpu.ts](src/physics/sailClothCpu.ts), [src/physics/sailCloth.wgsl](src/physics/sailCloth.wgsl), [src/physics/sailClothGpu.ts](src/physics/sailClothGpu.ts)

### 7.1 2:1 Nested Mesh & Conservative Load-Path Force Transfer
Each sail's coarse $(n_u \times n_v)$ UVLM lattice is refined $2\times 2$ into a fine $(2n_u \times 2n_v)$ cloth grid (`9` cloth nodes per aero panel). Each frame, `distributeAeroForcesToCloth()` transforms world UVLM panel forces into hull-local coordinates, applies temporal relaxation (`aeroRelax = 0.62`), and lumps forces conservatively onto the 9 fine nodes via exact bilinear FE weights (`0.0625` corners, `0.125` edge midpoints, `0.25` center; sum $= 1.0$).

To reproduce the acoustic membrane tension wave speed ($\sim 1{,}500\text{ m/s}$ in Dacron/canvas) without requiring 100+ Gauss–Seidel substeps for boom responsiveness, fore-and-aft sails route a lever-arm fraction $s_{\text{corner}} = 0.48\,u_{\text{cent}}$ (~24% of total sail force) directly into the active rigged clew vertex `vClew` (and `vLeechHead` on 4-sided quads) while scaling local panel weights by $(1 - s_{\text{corner}})$ — **conserving 100% of total aerodynamic force**. On high-clew / inverted triangular sails (`sailCut = 'highClew'`), `vClew` snaps to a coarse VLM grid row $i_{v,\text{clew}}$ along $u = 1$ (with piecewise-linear $v_{\text{luff}}$ mapping and narrow bilateral tip boards at $v = 0$ and/or $v = 1$) so the entire full-height aft boundary (`Tack → Clew → Head`) acts as a horizontal-chord Kutta trailing edge instead of bunching wake ribbons into one corner.

### 7.2 Robin Air Added Mass & Scale-Separated Implicit Normal Damping
Because real sailcloth areal mass ($\sim 0.35\text{–}0.65\text{ kg/m}^2$) is far smaller than the entrained air mass ($m_{\text{air}} \gg m_{\text{cloth}}$), standard explicit FSI violently diverges at gale wind speeds. In `predictPass` (10 substeps per frame, $\Delta t_{\text{sub}} = \Delta t_{\text{frame}}/10$), each vertex solves an **anisotropic implicit Robin prediction** in the local smooth normal/tangent frame (including local gravity and clamped centrifugal acceleration $-\boldsymbol{\omega}\times(\boldsymbol{\omega}\times\mathbf{p})$):
$$m_n = m_{\text{cloth}} + m_{\text{add}}, \qquad m_{\text{add}} = c_{\text{add}}\,\rho_{\text{air}}\min(L_{\text{char}}, 6.0)A_i$$
$$v_n^{k+1} = \frac{v_n^k + \frac{\Delta t_{\text{sub}}}{m_n} f_n}{1 + \frac{\Delta t_{\text{sub}}}{m_n} d_n}, \qquad \mathbf{v}_t^{k+1} = \frac{\mathbf{v}_t^k + \frac{\Delta t_{\text{sub}}}{m_{\text{cloth}}}\mathbf{f}_t}{1 + \frac{\Delta t_{\text{sub}}}{m_{\text{cloth}}}(0.08\,d_n)}$$
- Thin interior cloth uses strong stabilization ($c_{\text{add}} = 0.55$, $d_n = 1.65\rho_{\text{air}} v_{\text{app}} A_i + 0.85 A_i$), making 35 kn gale flutter unconditionally stable.
- Rigged clew/peak hardware (boom clew, gaff peak, jib clew) carries physical hardware mass (`0.5–12 kg`) paired with lighter added mass ($c_{\text{add}} = 0.14$) and sail-area-proportional critical damping ($d_n = 0.28\rho_{\text{air}} v_{\text{app}} A_{\text{eff}} + 0.18 A_{\text{eff}}$), allowing booms to swing briskly to taut sheet stops (~0.5 s at 16 kn) without ringing.

### 7.3 Substep Constraint Pipeline (100% Race-Free on GPU)
Every substep executes five ordered constraint stages (packed into `packedDataBuffer` so `sailCloth.wgsl` stays at **7 storage buffers**):

1. **8-Color Unilateral CST Continuum Membrane (`solveCst0..7`):**
   Every fine triangle stores its $2\times 2$ inverse rest frame $\mathbf{D}_m^{-1}$ computed in its **intrinsic 3D broadseamed cambered tangent plane** (encoding designed draft without any hardcoded tack sign). With deformation gradient columns $\mathbf{f}_1 = a_1\mathbf{d}_1 + a_2\mathbf{d}_2$ (warp) and $\mathbf{f}_2 = b_1\mathbf{d}_1 + b_2\mathbf{d}_2$ (weft):
   - **Tension-only warp/weft:** $C_u = \|\mathbf{f}_1\| - 1 > 0$ and $C_v = \|\mathbf{f}_2\| - 1 > 0$, projected via XPBD $\Delta\lambda = -C / (\sum w_k \|\nabla_k C\|^2 + \tilde{\alpha})$, $\tilde{\alpha} = \alpha_{\text{stretch}} / (A_{\text{rest}}\Delta t_{\text{sub}}^2)$ ($\alpha_{\text{stretch}} = 6.5\times 10^{-6}\text{ m}^2/\text{N}$ flax, $4.2\times 10^{-6}$ Dacron). Compressive modes ($|\mathbf{f}| \le 1$) exert zero force, allowing authentic wrinkling and tack inversion.
   - **Woven bias shear:** $C_s = \mathbf{f}_1\cdot\mathbf{f}_2$ ($\alpha_{\text{shear}} = 6\alpha_{\text{stretch}}$), gated on $\|\mathbf{f}_1\| > 0.65 \land \|\mathbf{f}_2\| > 0.65$ so folded triangles collapse freely.
   - A $2\times 2$ quad checkerboard coloring (`blockColor * 2 + triIdx`) partitions all triangles into 8 strictly vertex-disjoint GPU dispatches.
2. **6-Color Distance, Tip-Board, Batten & Unilateral LRA Constraints (`solveDist0..5`):**
   - Colors `0–3`: tension-only perimeter boltropes ($\alpha = 1.2\times 10^{-6}$, tighter $\alpha = 7.5\times 10^{-7}$ along leeches), bilateral composite tip boards on triangular and high-clew/inverted sails (`headboardEdge = 'head' | 'foot' | 'both'`, $\alpha = 2\times 10^{-5}$ 2-hop + bilateral tip edge), bilateral 2-hop battens ($\alpha = 3\times 10^{-5}$), and soft unilateral 2-hop canvas crease resistance ($\alpha = 1.6\text{–}2.2\times 10^{-3}$, skipping the single vertical 2-hop span straddling a mid-leech clew apex).
   - Colors `4–5`: strictly unilateral, GPU race-free **Long-Range Attachment (LRA)** tethers ($\alpha = 2\times 10^{-6}$) directly from pinned mast/forestay/yard nodes at `1.002–1.004×` (leech) to `1.008–1.015×` (chord/head) rest length, eliminating multi-segment XPBD chain sag without impeding luffing. On full-span bent-leech `highClew` sails, Color `5` partitions leech vertices into strictly disjoint subsets (`luffFoot → lower leech` and `luffHead → upper leech + clew`) so no free vertex repeats within the same color.
3. **Two-Way Momentum-Conserving Spar Tracks (`solveRiggingAndTracks` Part 4a):**
   Intermediate vertices along gaff heads (`looseMaxSag = 0`) and loose-footed mainsail booms (`looseMaxSag = max(0.14, 0.065 * footLen)`) project toward the live segment $\mathbf{p}(t) = (1-t)\mathbf{p}_S + t\mathbf{p}_E$ with Newton's 3rd-law impulse split:
   $$w_{\text{eff}} = w_v + (1-t)^2 w_S + t^2 w_E, \qquad \Delta\mathbf{p}_v = \frac{w_v}{w_{\text{eff}}}\Delta\mathbf{p}, \quad \Delta\mathbf{p}_E = -\frac{t w_E}{w_{\text{eff}}}\Delta\mathbf{p}, \quad \Delta\mathbf{p}_S = -\frac{(1-t)w_S}{w_{\text{eff}}}\Delta\mathbf{p}$$
4. **2-Pass Substep-Interpolated Running Rigging (`solveRiggingAndTracks` Part 4b):**
   Solves bilateral rigid spars (booms, gaffs, sprits: $\alpha = 2\times 10^{-7}$) and unilateral ropes (sheets, topping lifts, independent or shared flying peak halyards via `peakTrimGroupId`, mast-base Bermudan boom vangs $\alpha = 1.0\times 10^{-6}$, fore-aft fairlead jib sheets, gaff vangs: $\alpha = 6\times 10^{-7}\text{..}2\times 10^{-6}$). Fore-and-aft corner and sheet targets rotate isometrically around the 3D luff axis (`tack → head`) via Rodrigues rotation (`rotAroundAxis3D` + `luffRotAngleForAzimuth`) so slanted forestays and raked masts preserve exact leech length across all sheet angles. Easing out (`target >= prev`) releases rope length immediately; hauling in is winch-rate-limited (`4.8–7.5 m/s` sheets, `1.8 m/s` peak/gaff vangs) and linearly interpolated across all 10 substeps to prevent single-substep teleport slingshots.
5. **Capsule Collisions, Velocity Update & Zero-Atomic Normals (`collideAndUpdateVel`, `finalizePinsPass`, `computeNormalsPass`):**
   Free vertices project outside solid mast/bowsprit/spreader capsules, update velocity $\mathbf{v} = (\mathbf{p} - \mathbf{p}_{\text{prev}}) \cdot (\text{rayleighDamp}/\Delta t_{\text{sub}})$ (`rayleighDamp = 0.985`), and recompute smooth area-weighted normals via a 4-quadrant structured grid gather (`iL, iR, iD, iU`) requiring zero atomics.

---

## 8. GPU Pipeline & Buffer Budget Reference

All WebGPU shaders strictly obey default `maxStorageBuffersPerShaderStage = 8`, serialize `mapAsync` readbacks through promise chains, and report compilation errors via `getCompilationInfo()`.

| Solver Module | WGSL Shader(s) | Storage Buffers | Hardcoded GPU Capacities | CPU-Side Work in GPU Mode |
| :--- | :--- | :---: | :--- | :--- |
| **Hydrostatics** (`hydrostaticsGpu.ts`) | `hydrostatics.wgsl` | 5 | Dynamic (sized to hull mesh) | Sum `wgSums` workgroup partial sums (~30 structs) |
| **Kelvin Wake** (`kelvinWakeGpu.ts`) | `kelvinWake.wgsl` + `FFT128_WGSL` | 8 / 1 | `128×128` grid, 3 depth bands | Zero readbacks (pure GPU-to-GPU via `etaBandsBuffer`) |
| **3D Hull BEM** (`panelHydroGpu.ts`) | `panelHydro.wgsl` + `PANEL_FORCE_WGSL` | 6 / 4 | `1600` panels, `128` Kutta edges, `4096` tris | Active-panel filter, Kutta/sep classification, sharp-edge sep force, Trefftz induced-drag projection |
| **3D Sail UVLM** (`aeroVlmGpu.ts`) | `aeroVlm.wgsl` | 8 | `256` panels, `384` wake rings | `buildVlmPanelGeometries`, `SailFreeWakeManager` advection, scalar rig windage |
| **XPBD Cloth** (`sailClothGpu.ts`) | `sailCloth.wgsl` | 7 | `1280` verts, `16384` packed `vec4`, `64` cables, `32` capsules | Pin target eval, dynamic cable winch slew, `distributeAeroForcesToCloth` |

---

## 9. Verification, Analytical Validation & CPU–WASM–GPU Parity Strategy

WindSim validates numerical correctness across **four complementary tiers** (30 automated sailing Vitest unit tests + 14 Shipyard designer tests + 7 automated C++/WASM ST & 4T MT parity tests + live in-app 5-solver `CPU · WASM · GPU` parity diagnostics):

### Tier 1 — Exact Analytical Solutions & Mathematical Conservation Laws
- **3D Math & Mass (`tests/math.test.ts` [2], `tests/mass.test.ts` [3]):** ZYX Euler quaternion round-trip and starboard-heel sign; $3\times 3$ matrix inversion; exact cuboid inertia and parallel-axis theorem; stationary world hull origin across dynamic cargo mass shifts.
- **Mesh Topology (`tests/hull.test.ts` [2]):** Exact box volume (`80 m³`), surface area (`136 m²`), and strict closed oriented 2-manifold validation (`openEdgeCount == 0`, `nonManifoldEdgeCount == 0`, `degenerateTriCount == 0`) across all 4 vessel presets.
- **Hydrostatics & Stability (`tests/hydrostatics.test.ts` [3 analytical]):** Half-submerged & fully submerged box Archimedes force, exact center of buoyancy (`z = -0.5 m`), wetted area (`68 m²`), and textbook pontoon metacentric height $GM = KB + BM - KG$ ($+1.033\text{ m}$ stable and $-0.167\text{ m}$ top-heavy unstable).
- **2D FFT & Deep-Water Waves (`tests/kelvinWake.test.ts` [3]):** 2D FFT Parseval energy conservation and `< 1e-5` inverse round-trip; exact free-wave dispersion $\omega = \sqrt{gk}$ at $T/4$ ($\eta \approx 0$) and $T/2$ ($\eta \approx -1$); **Wigley parabolic hull vs. exact 1898 Michell wave-resistance integral** verifying $> 6\times$ hull-speed surge ($Fr = 0.28 \to 0.45$), bow-up dynamic trim torque, and quantitative agreement within `[0.75, 1.25]` of Michell at $Fr = 0.45$ with zero tuning factors.
- **3D BEM Potential & Lifting Theory (`tests/panelHydro.test.ts` [2 analytical]):** 320-triangle icosphere matching analytical potential $C_p = 1 - \frac{9}{4}\sin^2\theta$ at equator ($\approx -1.25$) and poles ($\to +1.0$) with near-zero net d'Alembert force; vertical NACA 0012 hydrofoil with waterplane mirror ($AR_{\text{eff}} = 4$) matching Prandtl lifting-line lift slope ($C_L \approx 4.19\alpha$), linearity ($6^\circ / 3^\circ \approx 2$), and positive induced drag; exact d'Alembert zero straight-ahead potential drag (`< 150 N`) across all 4 hulls (`tests/sailClothFsi.test.ts`).
- **3D VLM Lifting-Line & Induced Drag (`tests/aeroVlm.test.ts` [1 analytical]):** $AR = 6$ flat rectangular wing matching Helmbold/Prandtl finite-wing $C_L(6^\circ)$, linear lift slope, and quadratic induced drag $C_{Di} = C_L^2 / (\pi e AR)$ ($C_{Di}(6^\circ)/C_{Di}(3^\circ) \approx 4$).

### Tier 2 — Differential Naval Archetype & Physical Mechanism Tests
- **Vessel Stability & Asymmetric Loading (`tests/hydrostatics.test.ts` [2]):** Positive $GM_0$ and design-WL floatation across presets; fin-keel sloop AVS > frigate AVS; adding 60 t upper-deck guns lowers $GM_0$ and deepens draft; disabling port cannons induces $> 2^\circ$ starboard list in 6-DOF integration.
- **3D Rudder & Keel Physics (`tests/panelHydro.test.ts` [2]):** Sloop 3D rudder articulation produces near-zero `0°` yaw bias (`< 500 N·m`) and symmetric opposite yaw torque (`> 3 kN·m`) at `±15°`; Fin-Keel Sloop exhibits a higher potential-lift-to-total-sideforce ratio than the sharp-bar-keel Frigate (which gets strong cross-flow separation leeway resistance).
- **Sailplan Polars, Wind Shadow & Unsteady Aeroelasticity (`tests/aeroVlm.test.ts` [2], `tests/sailClothFsi.test.ts` [3]):** Dead-downwind Frigate bluff drive and $> 12\%$ multi-mast wind-shadow reduction; close-hauled drive-to-heel efficiency Sloop > Frigate; 50% reefing load reduction; convecting UVLM free wake reproducing $> 15\%$ Wagner unsteady lift ramp across 18 sloop trailing-edge ribbons; physically driven boom, jib clew, and cloth camber inversion across a $+70^\circ \to -70^\circ$ tack with zero hardcoded `camberSign`.

### Tier 3 — Extreme-Regime Stability & Coupled Equilibrium Regressions
- **Gale Knockdown & Overlapping-Sail Regularization (`tests/aeroVlm.test.ts` [2]):** Sloop initialized at $75^\circ$ knockdown in a 35 kn gale + swell stays strictly finite and velocity-bounded across 60 coupled steps; length-independent Vatistas ($n = 2$, $r_{\text{phys}} = 0.14\text{ m}$) inter-sail core retains $> 99.5\%$ exact Biot–Savart velocity at a tight `0.6 m` slot even on an `80 m` steady wake leg while bounding filament crossings (`< 45%` peak at `3 cm`), and two cambered sails stacked `1 cm` apart solve with bounded circulation and zero $\pm\Gamma$ checkerboard sign flips.
- **Coupled Full-Ship Sailing & Sheet Dynamics (`tests/sailClothFsi.test.ts` [3]):** Sloop CST mean warp strain `< 4%` in 24 kn beam wind with taut sheet tension; 36 m Frigate driven cleanly between `10.0–15.5 kn` (`< 40°` heel) in 35 kn beam wind under full coupled Cloth + UVLM + Kelvin Wake + ITTC-57 (calibrated against the old linear-damping bug: Frigate straight-ahead viscous drag verified in `6–16 kN`); Cutter brisk taut boom swing (`> 40°`, `> 95%` sheet length) on ease-out, `< 1°` overshoot on rapid haul-in, and strictly monotonic jib sheet easing.

### Tier 4 — Automated WASM ST/MT & Live In-App 5-Solver Parity Verification
Automated Node/Vitest parity tests in [tests/wasmPhysics.test.ts](tests/wasmPhysics.test.ts) validate all 5 C++17 + Highway WASM SIMD128 solvers (both 1T ST and 4T Pthreads MT) directly against the TypeScript CPU reference on every `npm test` run. Because headless Node/Vitest has no WebGPU device, WGSL shader fidelity alongside WASM is additionally validated live in-browser via the 5-solver parity harness in [src/main.ts](src/main.ts) and [src/designer/designerMain.ts](src/designer/designerMain.ts), which captures an exact frozen snapshot of `(mesh, state, massProps, sea, wind, trim)` and compares CPU reference, WASM (`4T`/`1T`), and GPU compute side-by-side:

| Solver | Parity Metric | Typical Observed Error (WASM / GPU vs. CPU) | Physical / Numerical Source of Residual Discrepancy |
| :--- | :--- | :---: | :--- |
| **Hydrostatics** | Relative 3D force vector diff | `~10⁻⁸%` (WASM) / `~3×10⁻⁶%` (GPU) | `float32`/`float64` accumulation rounding |
| **2D Kelvin Wake** | Relative surface elevation diff | `~2×10⁻⁵%` (WASM) / `< 10⁻³%` (GPU) | `float32` 2D FFT & scatter rounding |
| **3D Hull BEM** | Relative 3D force vector diff | `~0.02%` (WASM) / `~0.1–0.2%` (GPU) | GPU packs 3+5 smooth neighbors vs CPU/WASM 3+9; GPU BiCGSTAB `tolSq = 1e-7` vs CPU/WASM `relTol = 1e-5` |
| **3D Sail UVLM** | Relative force / torque diff | `~0.0001%` (WASM) / `~0.003–0.008%` (GPU) | `float32` Biot–Savart & BiCGSTAB convergence floor |
| **XPBD Cloth (10 substeps)** | Relative vertex position L2 diff | `~0.00005%` (WASM) / `~0.015–0.08%` (GPU) | 10-substep `float32` nonlinear constraint projection drift |

> **Current Verification Gaps:** (1) Automated Vitest suites validate both CPU reference (`*Cpu.ts`) and C++/Highway WASM ST/MT (`tests/wasmPhysics.test.ts`), while WGSL compute shaders still rely on live browser 5-solver parity runs; (2) no automated tests yet cover asymmetric vessels (e.g. Pacific proas) or non-vertical hydrofoils (multihulls and all 8 sail archetypes are covered in `tests/designer.test.ts`).
