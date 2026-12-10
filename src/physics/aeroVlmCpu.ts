import { BuiltSailMesh } from '../geometry/sailplan';
import { quatRotateVec3 } from '../math/quat';
import {
  Vec3,
  v3Add,
  v3Cross,
  v3Dot,
  v3Len,
  v3Lerp,
  v3Normalize,
  v3Scale,
  v3Sub,
  vec3,
} from '../math/vec3';
import { MassProperties } from './mass';
import { solveBiCGSTAB } from './panelHydroCpu';
import { RigidBodyState, getHullOriginWorld } from './rigidBody';

export const AIR_DENSITY = 1.225; // kg/m^3 at 15 deg C, sea level
const INV_4PI = 1 / (4 * Math.PI);

export interface WindConfig {
  /** True wind speed at 10 m reference height (m/s) */
  trueWindSpeed10: number;
  /**
   * True wind direction in world XY plane (rad) indicating where wind blows FROM:
   *   0 = wind from +X (headwind when heading +X)
   *   +pi/2 = wind from +Y (Port beam wind)
   *   pi = wind from -X (dead tailwind / run)
   */
  trueWindFromRad: number;
  /** Power-law atmospheric boundary layer exponent (0.14 = open ocean, 0 = uniform wind for tests) */
  shearExponent: number;
}

export function defaultWindConfig(speedMs = 8.2, fromDeg = 90): WindConfig {
  return {
    trueWindSpeed10: speedMs,
    trueWindFromRad: (fromDeg * Math.PI) / 180,
    shearExponent: 0.14,
  };
}

/**
 * Evaluate true wind velocity vector (m/s, direction wind blows TOWARD) at altitude z (m).
 */
export function evalTrueWindWorld(z: number, wind: WindConfig): Vec3 {
  if (wind.trueWindSpeed10 <= 1e-5) return vec3(0, 0, 0);
  const zClamped = Math.max(0.5, z);
  const shear = wind.shearExponent > 0 ? Math.pow(zClamped / 10.0, wind.shearExponent) : 1.0;
  const speed = wind.trueWindSpeed10 * shear;
  // Wind blowing FROM angle `fromRad` travels TOWARD `fromRad + pi` -> (-cos, -sin, 0)
  return vec3(-Math.cos(wind.trueWindFromRad) * speed, -Math.sin(wind.trueWindFromRad) * speed, 0);
}

export interface AeroVlmConfig {
  /** Include sea-surface mirror image across z = 0 (deck/waterplane endplate effect) */
  freeSurfaceMirror: boolean;
  /** Enable Kirchhoff post-stall & downwind bluff-body separation blending */
  enableStallSeparation: boolean;
  /** Enable multi-mast / multi-sail downwind wind-shadow blanketing */
  enableWindShadow: boolean;
  /** Include mast/spar/rigging parasitic windage drag */
  enableRigWindage: boolean;
  /** Trailing wake length (m) */
  wakeLength: number;
  /** BiCGSTAB max iterations */
  solverIterations: number;
}

export function defaultAeroVlmConfig(freeSurfaceMirror = true): AeroVlmConfig {
  return {
    freeSurfaceMirror,
    enableStallSeparation: true,
    enableWindShadow: true,
    enableRigWindage: true,
    wakeLength: 80.0,
    solverIterations: 20,
  };
}

export interface AeroResult {
  /** Total aerodynamic force (sails + rig windage) in world space (N) */
  forceWorld: Vec3;
  /** Total aerodynamic torque about CG in world space (N*m) */
  torqueWorld: Vec3;
  /** Pure sail aerodynamic force (N) */
  sailForceWorld: Vec3;
  /** Mast & rigging parasitic windage force (N) */
  rigWindageForceWorld: Vec3;
  /** Per-panel signed pressure differential coefficient deltaCp = (F.n)/(q*A) for rendering */
  panelCp: Float32Array;
  /** Solved vortex-ring circulations Gamma (m^2/s) */
  gammas: Float32Array;
  /** Mean apparent wind speed at 10 m height (m/s) */
  apparentWindSpeed: number;
  /** Mean apparent wind angle relative to ship bow (rad: 0 = bow, +pi/2 = from Port, -pi/2 = from Stbd) */
  apparentWindAngleRad: number;
  /** Mean attached-flow fraction across sails [0 = fully stalled/downwind, 1 = fully attached lift] */
  attachedFraction: number;
  /** Number of active sail panels */
  panelCount: number;
}

/**
 * Desingularized Biot-Savart induced velocity from unit-circulation straight vortex segment (p1 -> p2) at obs.
 */
export function biotSavartSegment(obs: Vec3, p1: Vec3, p2: Vec3, coreRatio = 0.04): Vec3 {
  const r0x = p2.x - p1.x, r0y = p2.y - p1.y, r0z = p2.z - p1.z;
  const r1x = obs.x - p1.x, r1y = obs.y - p1.y, r1z = obs.z - p1.z;
  const r2x = obs.x - p2.x, r2y = obs.y - p2.y, r2z = obs.z - p2.z;

  const l0Sq = r0x * r0x + r0y * r0y + r0z * r0z;
  if (l0Sq < 1e-10) return vec3(0, 0, 0);

  const l1 = Math.hypot(r1x, r1y, r1z);
  const l2 = Math.hypot(r2x, r2y, r2z);
  if (l1 < 1e-7 || l2 < 1e-7) return vec3(0, 0, 0);

  // c = r1 x r2
  const cx = r1y * r2z - r1z * r2y;
  const cy = r1z * r2x - r1x * r2z;
  const cz = r1x * r2y - r1y * r2x;
  const cSq = cx * cx + cy * cy + cz * cz;

  const coreSq = coreRatio * coreRatio * l0Sq + 1e-5;
  const dotTerm =
    (r0x * r1x + r0y * r1y + r0z * r1z) / l1 -
    (r0x * r2x + r0y * r2y + r0z * r2z) / l2;

  const scale = (INV_4PI * dotTerm) / (cSq + coreSq);
  return vec3(cx * scale, cy * scale, cz * scale);
}

/**
 * Induced velocity of a closed 4-segment vortex ring (r0 -> r1 -> r2 -> r3 -> r0) with unit circulation.
 */
export function biotSavartRing(obs: Vec3, r0: Vec3, r1: Vec3, r2: Vec3, r3: Vec3): Vec3 {
  const v0 = biotSavartSegment(obs, r0, r1);
  const v1 = biotSavartSegment(obs, r1, r2);
  const v2 = biotSavartSegment(obs, r2, r3);
  const v3 = biotSavartSegment(obs, r3, r0);
  return vec3(v0.x + v1.x + v2.x + v3.x, v0.y + v1.y + v2.y + v3.y, v0.z + v1.z + v2.z + v3.z);
}

/**
 * Smooth Kirchhoff attached-flow fraction f_att(alpha) in [0, 1]:
 *   |alpha| <= 15 deg -> 1.0 (fully attached lifting foil)
 *   15..36 deg        -> smooth cosine stall roll-off
 *   |alpha| >= 36 deg -> 0.0 (separated bluff sail / downwind cup drag)
 */
export function computeAttachedFraction(sinAbsAlpha: number, cosAlpha: number): number {
  // Backwinded flow coming from behind the leech (cosAlpha < -0.15) is treated as separated/bluff
  const alpha = Math.atan2(sinAbsAlpha, Math.max(0.0, cosAlpha));
  const aStart = (15 * Math.PI) / 180;
  const aEnd = (36 * Math.PI) / 180;
  if (alpha <= aStart) return 1.0;
  if (alpha >= aEnd) return 0.0;
  const t = (alpha - aStart) / (aEnd - aStart);
  return 0.5 * (1 + Math.cos(Math.PI * t));
}

/**
 * CPU reference 3D Vortex-Ring Lattice (VLM) + Post-Stall/Downwind Bluff-Body Separation
 * + Multi-Mast Wind Shadow + Rig Windage solver.
 */
export class AeroVlmCPU {
  private prevGamma = new Float32Array(0);

  public reset(): void {
    this.prevGamma.fill(0);
  }

  public solve(
    sailMesh: BuiltSailMesh,
    state: RigidBodyState,
    massProps: MassProperties,
    wind: WindConfig,
    config: AeroVlmConfig = defaultAeroVlmConfig(true),
  ): AeroResult {
    const N = sailMesh.panels.length;
    const hullOrigin = getHullOriginWorld(state, massProps);

    // Reference apparent wind at z = 10 m
    const fwdWorld = quatRotateVec3(state.quat, vec3(1, 0, 0));
    const portWorld = quatRotateVec3(state.quat, vec3(0, 1, 0));
    const tw10 = evalTrueWindWorld(10.0, wind);
    const aw10 = v3Sub(tw10, state.velCG);
    const awSpeed10 = Math.hypot(aw10.x, aw10.y, aw10.z);

    // Apparent wind angle FROM which wind hits the boat: -aw10 projected on (fwdWorld, portWorld)
    const awFromFwd = -v3Dot(aw10, fwdWorld);
    const awFromPort = -v3Dot(aw10, portWorld);
    const awaRad = awSpeed10 > 0.05 ? Math.atan2(awFromPort, awFromFwd) : 0;

    if (N === 0 || awSpeed10 < 0.05) {
      return {
        forceWorld: vec3(0, 0, 0),
        torqueWorld: vec3(0, 0, 0),
        sailForceWorld: vec3(0, 0, 0),
        rigWindageForceWorld: vec3(0, 0, 0),
        panelCp: new Float32Array(N),
        gammas: new Float32Array(N),
        apparentWindSpeed: awSpeed10,
        apparentWindAngleRad: awaRad,
        attachedFraction: 1,
        panelCount: N,
      };
    }

    if (this.prevGamma.length !== N) {
      this.prevGamma = new Float32Array(N);
    }

    // 1. Transform sail vertices to world space
    const vertCount = sailMesh.positions.length / 3;
    const wVerts: Vec3[] = new Array(vertCount);
    for (let i = 0; i < vertCount; i++) {
      const lp = vec3(
        sailMesh.positions[i * 3],
        sailMesh.positions[i * 3 + 1],
        sailMesh.positions[i * 3 + 2],
      );
      wVerts[i] = v3Add(hullOrigin, quatRotateVec3(state.quat, lp));
    }

    const wakeDir = v3Normalize(vec3(aw10.x, aw10.y, 0));
    const wakeLen = config.wakeLength;

    // 2. Build 3/4-chord collocation points, 1/4-chord bound vortex rings, and local apparent wind per panel
    interface VlmPanelGeom {
      colloc: Vec3;
      boundMid: Vec3;
      boundVec: Vec3; // r0 - r3 (bound filament vector for Kutta-Joukowski)
      r0: Vec3;
      r1: Vec3;
      r2: Vec3;
      r3: Vec3;
      normal: Vec3;
      chordDir: Vec3;
      area: number;
      vAppColloc: Vec3;
      vAppBound: Vec3;
      sailIndex: number;
      upstreamPanel: number;
    }

    const geoms: VlmPanelGeom[] = new Array(N);
    for (let i = 0; i < N; i++) {
      const p = sailMesh.panels[i];
      const p00 = wVerts[p.v00];
      const p10 = wVerts[p.v10];
      const p11 = wVerts[p.v11];
      const p01 = wVerts[p.v01];

      const cVec = vec3(
        0.5 * (p10.x - p00.x + p11.x - p01.x),
        0.5 * (p10.y - p00.y + p11.y - p01.y),
        0.5 * (p10.z - p00.z + p11.z - p01.z),
      );
      const sVec = vec3(
        0.5 * (p01.x - p00.x + p11.x - p10.x),
        0.5 * (p01.y - p00.y + p11.y - p10.y),
        0.5 * (p01.z - p00.z + p11.z - p10.z),
      );
      const crossCS = v3Cross(cVec, sVec);
      const area = Math.max(1e-6, v3Len(crossCS));
      const normal = v3Scale(crossCS, 1 / area);
      const chordDir = v3Normalize(cVec);

      // 1/4-chord leading vertices (r0 at foot, r3 at head)
      const r0 = v3Lerp(p00, p10, 0.25);
      const r3 = v3Lerp(p01, p11, 0.25);

      // 5/4-chord trailing vertices (or semi-infinite wake for trailing-edge panels!)
      let r1: Vec3;
      let r2: Vec3;
      if (p.isTrailingEdge) {
        r1 = v3Add(p10, v3Scale(wakeDir, wakeLen));
        r2 = v3Add(p11, v3Scale(wakeDir, wakeLen));
      } else {
        r1 = v3Add(p00, v3Scale(v3Sub(p10, p00), 1.25));
        r2 = v3Add(p01, v3Scale(v3Sub(p11, p01), 1.25));
      }

      // 3/4-chord collocation point (Pistolesi theorem -> exact 2*pi lift slope!)
      const q34Foot = v3Lerp(p00, p10, 0.75);
      const q34Head = v3Lerp(p01, p11, 0.75);
      const colloc = v3Lerp(q34Foot, q34Head, 0.5);
      const boundMid = v3Lerp(r0, r3, 0.5);
      const boundVec = v3Sub(r0, r3); // r3 -> r0

      const vAppAt = (pt: Vec3): Vec3 => {
        const tw = evalTrueWindWorld(pt.z, wind);
        const r = v3Sub(pt, state.posCG);
        const vBody = v3Add(state.velCG, v3Cross(state.omega, r));
        return v3Sub(tw, vBody);
      };

      geoms[i] = {
        colloc,
        boundMid,
        boundVec,
        r0,
        r1,
        r2,
        r3,
        normal,
        chordDir,
        area,
        vAppColloc: vAppAt(colloc),
        vAppBound: vAppAt(boundMid),
        sailIndex: p.sailIndex,
        upstreamPanel: p.upstreamPanel,
      };
    }

    // 3. Multi-mast / multi-sail downwind wind-shadow velocity factor (critical for 3-masted square-riggers!)
    const shadowFactor = new Float32Array(N);
    shadowFactor.fill(1.0);
    if (config.enableWindShadow && N > 1) {
      for (let i = 0; i < N; i++) {
        const gi = geoms[i];
        const vLen = v3Len(gi.vAppColloc);
        if (vLen < 0.1) continue;
        const wDir = v3Scale(gi.vAppColloc, 1 / vLen);
        let deficit = 0;

        for (let j = 0; j < N; j++) {
          const gj = geoms[j];
          if (gj.sailIndex === gi.sailIndex) continue; // Only other sails blanket this sail
          const d = v3Sub(gi.colloc, gj.colloc);
          const distDown = v3Dot(d, wDir); // > 0 means panel i is DOWNWIND of panel j
          if (distDown <= 0.4 || distDown > 38.0) continue;
          const perp = v3Sub(d, v3Scale(wDir, distDown));
          const perpDistSq = v3Dot(perp, perp);
          const radius = Math.sqrt(gj.area) * 1.15 + 0.14 * distDown;
          if (perpDistSq < radius * radius) {
            const alignment = Math.abs(v3Dot(gj.normal, wDir));
            const spread = 1 - perpDistSq / (radius * radius);
            const decay = 1 / (1 + 0.08 * distDown);
            deficit += 0.22 * alignment * spread * decay;
          }
        }
        // Cap max wake velocity deficit at 52% (wind behind a solid sail retains ~48% turbulent flow)
        shadowFactor[i] = 1 - Math.min(0.52, deficit);
      }
    }

    // 4. Assemble N x N VLM aerodynamic influence matrix A[i, j] = v_ring_j(colloc_i) . n_i
    //    with sea-surface mirror image (z -> -z, reversed ring order -> w = 0 at z = 0!)
    const A = new Float32Array(N * N);
    const rhs = new Float32Array(N);
    const mirror = (v: Vec3): Vec3 => vec3(v.x, v.y, -v.z);

    for (let i = 0; i < N; i++) {
      const gi = geoms[i];
      if (config.freeSurfaceMirror) {
        const airFrac = Math.max(0, Math.min(1, (gi.colloc.z - 0.05) / 0.35));
        shadowFactor[i] *= airFrac;
      }
      const row = i * N;
      const effVApp = v3Scale(gi.vAppColloc, shadowFactor[i]);
      rhs[i] = -v3Dot(effVApp, gi.normal);

      for (let j = 0; j < N; j++) {
        const gj = geoms[j];
        let vInd = biotSavartRing(gi.colloc, gj.r0, gj.r1, gj.r2, gj.r3);
        if (config.freeSurfaceMirror) {
          // Reversed ring order on mirrored vertices gives opposite circulation -> w_z = 0 at sea surface z=0
          const vMir = biotSavartRing(
            gi.colloc,
            mirror(gj.r3),
            mirror(gj.r2),
            mirror(gj.r1),
            mirror(gj.r0),
          );
          vInd = v3Add(vInd, vMir);
        }
        A[row + j] = v3Dot(vInd, gi.normal);
      }
    }

    // 5. Solve A * gamma = rhs via Preconditioned BiCGSTAB
    const gammas = new Float32Array(this.prevGamma);
    solveBiCGSTAB(A, rhs, gammas, N, config.solverIterations, 1e-5);
    let gammaOk = true;
    for (let i = 0; i < N; i++) {
      if (!Number.isFinite(gammas[i]) || Math.abs(gammas[i]) > 1e5) {
        gammaOk = false;
        gammas[i] = 0;
      }
    }
    if (gammaOk) {
      this.prevGamma.set(gammas);
    } else {
      this.prevGamma.fill(0);
    }

    // 6. Compute 3D panel forces via Kutta-Joukowski (with induced velocity for exact 3D induced drag!)
    //    smoothly blended with separated bluff-sail drag at high AoA / dead downwind!
    const panelCp = new Float32Array(N);
    const qRef = 0.5 * AIR_DENSITY * awSpeed10 * awSpeed10;

    let sailFx = 0, sailFy = 0, sailFz = 0;
    let sailTx = 0, sailTy = 0, sailTz = 0;
    let attAreaSum = 0;
    let totalAreaSum = 0;

    for (let i = 0; i < N; i++) {
      const gi = geoms[i];
      const sf = shadowFactor[i];
      const vApp = v3Scale(gi.vAppBound, sf);
      const vAppMag = v3Len(vApp);

      // Local bound circulation deltaGamma = Gamma_i - Gamma_upstream (clamped to physical lift envelope)
      const gammaUp = gi.upstreamPanel >= 0 ? gammas[gi.upstreamPanel] : 0;
      const maxDGamma = 6.0 * vAppMag * Math.sqrt(Math.max(1e-4, gi.area));
      const dGamma = Math.max(-maxDGamma, Math.min(maxDGamma, gammas[i] - gammaUp));

      // Evaluate induced velocity at bound filament midpoint from all OTHER rings & trailing wakes
      // (gives exact 3D induced drag via Kutta-Joukowski v_ind x boundVec!)
      let vIndX = 0, vIndY = 0, vIndZ = 0;
      for (let j = 0; j < N; j++) {
        const gj = geoms[j];
        const gJ = gammas[j];
        if (Math.abs(gJ) < 1e-9) continue;
        // Skip self bound segment r3->r0 (self-induced velocity of straight segment on its own midpoint is 0)
        if (j === i) {
          const s0 = biotSavartSegment(gi.boundMid, gj.r0, gj.r1);
          const s1 = biotSavartSegment(gi.boundMid, gj.r1, gj.r2);
          const s2 = biotSavartSegment(gi.boundMid, gj.r2, gj.r3);
          vIndX += gJ * (s0.x + s1.x + s2.x);
          vIndY += gJ * (s0.y + s1.y + s2.y);
          vIndZ += gJ * (s0.z + s1.z + s2.z);
        } else {
          const vr = biotSavartRing(gi.boundMid, gj.r0, gj.r1, gj.r2, gj.r3);
          vIndX += gJ * vr.x;
          vIndY += gJ * vr.y;
          vIndZ += gJ * vr.z;
        }
        if (config.freeSurfaceMirror) {
          const vm = biotSavartRing(
            gi.boundMid,
            mirror(gj.r3),
            mirror(gj.r2),
            mirror(gj.r1),
            mirror(gj.r0),
          );
          vIndX += gJ * vm.x;
          vIndY += gJ * vm.y;
          vIndZ += gJ * vm.z;
        }
      }

      // Clamp induced speed gently for numerical hygiene at extreme stall angles
      const vIndMag = Math.hypot(vIndX, vIndY, vIndZ);
      const maxInd = vAppMag * 0.9;
      if (vIndMag > maxInd && vIndMag > 1e-6) {
        const s = maxInd / vIndMag;
        vIndX *= s; vIndY *= s; vIndZ *= s;
      }

      const vLoc = vec3(vApp.x + vIndX, vApp.y + vIndY, vApp.z + vIndZ);
      // Kutta-Joukowski attached lifting + induced-drag force: F_kj = rho * dGamma * (vLoc x boundVec)
      const fKj = v3Scale(v3Cross(vLoc, gi.boundVec), AIR_DENSITY * dGamma);

      // Post-stall & downwind bluff-body separation blending
      let fAtt = 1.0;
      let fSep = vec3(0, 0, 0);
      if (config.enableStallSeparation && vAppMag > 0.05) {
        const vn = v3Dot(vApp, gi.normal);
        const vc = v3Dot(vApp, gi.chordDir);
        const sinAbs = Math.abs(vn) / vAppMag;
        const cosA = vc / vAppMag;
        fAtt = computeAttachedFraction(sinAbs, cosA);

        // Cupped/cambered sail bluff-body normal drag (Cd_90 = 1.38)
        const cd90 = 1.38;
        const sepMag = 0.5 * AIR_DENSITY * cd90 * vAppMag * vn * gi.area;
        fSep = v3Scale(gi.normal, sepMag);
      }

      // Cloth skin friction drag (Cf = 0.014) along local tangential wind
      const vnApp = v3Dot(vApp, gi.normal);
      const vtApp = v3Sub(vApp, v3Scale(gi.normal, vnApp));
      const vtMag = v3Len(vtApp);
      const fFric = v3Scale(vtApp, 0.5 * AIR_DENSITY * 0.014 * vtMag * gi.area);

      const fPanel = vec3(
        fAtt * fKj.x + (1 - fAtt) * fSep.x + fFric.x,
        fAtt * fKj.y + (1 - fAtt) * fSep.y + fFric.y,
        fAtt * fKj.z + (1 - fAtt) * fSep.z + fFric.z,
      );

      panelCp[i] = qRef > 1e-4 ? Math.max(-3.0, Math.min(3.0, v3Dot(fPanel, gi.normal) / (qRef * gi.area))) : 0;

      const rArm = v3Sub(gi.boundMid, state.posCG);
      sailFx += fPanel.x;
      sailFy += fPanel.y;
      sailFz += fPanel.z;
      sailTx += rArm.y * fPanel.z - rArm.z * fPanel.y;
      sailTy += rArm.z * fPanel.x - rArm.x * fPanel.z;
      sailTz += rArm.x * fPanel.y - rArm.y * fPanel.x;

      attAreaSum += fAtt * gi.area;
      totalAreaSum += gi.area;
    }

    // 7. Parasitic mast, spar & standing rigging windage drag (Cd_rig = 1.15)
    let rigF = vec3(0, 0, 0);
    let rigT = vec3(0, 0, 0);
    if (config.enableRigWindage && sailMesh.rigWindageArea > 0) {
      const ceWorld = v3Add(hullOrigin, quatRotateVec3(state.quat, vec3(0, 0, sailMesh.rigWindageZ)));
      const twRig = evalTrueWindWorld(ceWorld.z, wind);
      const rRig = v3Sub(ceWorld, state.posCG);
      const vAppRig = v3Sub(twRig, v3Add(state.velCG, v3Cross(state.omega, rRig)));
      const vRigMag = v3Len(vAppRig);
      rigF = v3Scale(vAppRig, 0.5 * AIR_DENSITY * 1.15 * vRigMag * sailMesh.rigWindageArea);
      rigT = v3Cross(rRig, rigF);
    }

    return {
      forceWorld: vec3(sailFx + rigF.x, sailFy + rigF.y, sailFz + rigF.z),
      torqueWorld: vec3(sailTx + rigT.x, sailTy + rigT.y, sailTz + rigT.z),
      sailForceWorld: vec3(sailFx, sailFy, sailFz),
      rigWindageForceWorld: rigF,
      panelCp,
      gammas,
      apparentWindSpeed: awSpeed10,
      apparentWindAngleRad: awaRad,
      attachedFraction: totalAreaSum > 1e-5 ? attAreaSum / totalAreaSum : 1,
      panelCount: N,
    };
  }
}
