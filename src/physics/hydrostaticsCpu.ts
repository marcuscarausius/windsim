import { HullMesh } from '../geometry/mesh';
import { quatRotateVec3 } from '../math/quat';
import {
  Vec3,
  v3Add,
  v3Cross,
  v3Len,
  v3Lerp,
  v3Sub,
  vec3,
} from '../math/vec3';
import { KelvinWakeCPU } from './kelvinWakeCpu';
import { MassProperties } from './mass';
import { GRAVITY, RigidBodyState, SEAWATER_DENSITY, getHullOriginWorld } from './rigidBody';
import { SeaStateConfig, evalWaterHeight, evalWaterVelocity } from './waterSurface';

export const SEAWATER_KINEMATIC_VISC = 1.19e-6; // m^2/s at 15 deg C

/**
 * Official ITTC-1957 model-ship correlation line for turbulent flat-plate skin friction:
 *   C_F = 0.075 / (log10(Re) - 2)^2
 * Multiplied by a mild 3D hull form factor (1 + k = 1.15).
 */
export function computeITTC57FrictionCoeff(speedMs: number, lengthWL: number, formFactor = 0.15): number {
  const re = Math.max(2e5, (Math.abs(speedMs) * Math.max(1.0, lengthWL)) / SEAWATER_KINEMATIC_VISC);
  const logRe = Math.log10(re);
  const denom = Math.max(1.0, logRe - 2.0);
  const cf = 0.075 / (denom * denom);
  return cf * (1.0 + formFactor);
}

export interface HydroDampingConfig {
  enabled: boolean;
  /** Quadratic normal pressure drag (pushing into water — primarily heave/roll/leeway) */
  cnPush: number;
  /** Quadratic normal suction drag (retreating / transom separation) */
  cnPull: number;
  /** Linear normal radiation damping coefficient (N*s / m^3) */
  cLinNormal: number;
  /** Tangential skin friction coefficient (set dynamically from ITTC-57 when moving) */
  cfTangent: number;
  /** Linear tangential damping at tiny velocities (N*s / m^3) */
  cLinTangent: number;
  /** Enable spectral Kelvin-wake wave pressure feedback */
  wakeEnabled: boolean;
  /** Scale factor on normal drag along hull forward axis when Kelvin wake handles bow/stern wave drag */
  longitudinalFormScale: number;
}

export function defaultHydroDamping(enabled = true, wakeEnabled = false): HydroDampingConfig {
  return {
    enabled,
    cnPush: 0.75,
    cnPull: 0.35,
    cLinNormal: 240.0,
    cfTangent: 0.0035,
    cLinTangent: 16.0,
    wakeEnabled,
    // When Kelvin wake provides real wave-making resistance, avoid double-counting bluff bow drag
    longitudinalFormScale: wakeEnabled ? 0.08 : 1.0,
  };
}

export interface HydroResult {
  /** Total hydrodynamic + hydrostatic + wake world-space force (N) */
  forceWorld: Vec3;
  /** Total hydrodynamic + hydrostatic + wake world-space torque about CG (N*m) */
  torqueWorld: Vec3;
  /** Pure hydrostatic buoyancy vertical force Fz (N) */
  buoyancyForceZ: number;
  /** Pure Kelvin-wake pressure force vector in world space (N) */
  waveForceWorld: Vec3;
  /** Total viscous + residual drag force projected opposing velocity (N) */
  viscousDragN: number;
  /** Exact submerged volume (m^3) */
  submergedVolume: number;
  /** Exact wetted surface area (m^2) */
  wettedArea: number;
  /** Exact 3D center of buoyancy in world space (m) */
  centerOfBuoyancyWorld: Vec3;
  /** Number of partially or fully submerged hull triangles */
  submergedTriCount: number;
  /** Optional per-triangle debug metrics: [submergedFrac, meanPressurePa, wettedArea, dragMag] */
  triMetrics?: Float32Array;
}

/**
 * Exact clipped-triangle 3D hydrostatics + ITTC-57 viscous friction + optional 3-band
 * Kelvin-wake wave-making pressure feedback (CPU reference solver).
 * Matches hydrostatics.wgsl step-for-step for exact CPU-vs-GPU parity verification.
 */
export function computeHydrostaticsCPU(
  mesh: HullMesh,
  state: RigidBodyState,
  massProps: MassProperties,
  sea: SeaStateConfig,
  time: number,
  damping: HydroDampingConfig = defaultHydroDamping(true, false),
  writeTriMetrics = false,
  wakeCpu?: KelvinWakeCPU,
): HydroResult {
  const hullOrigin = getHullOriginWorld(state, massProps);
  const rho = SEAWATER_DENSITY;
  const rhoG = rho * GRAVITY;
  const { positions, indices, triangleCount } = mesh;

  // Ship forward unit vector in world space (+X body) for separating streamlined bow flow vs cross-flow
  const fwdWorld = quatRotateVec3(state.quat, vec3(1, 0, 0));

  const triMetrics = writeTriMetrics ? new Float32Array(triangleCount * 4) : undefined;

  let fx = 0, fy = 0, fz = 0;
  let tx = 0, ty = 0, tz = 0;
  let wfx = 0, wfy = 0, wfz = 0;
  let viscDragAcc = 0;
  let buoyFz = 0;
  let subVol = 0;
  let wetArea = 0;
  let bmx = 0, bmy = 0, bmz = 0;
  let submergedTriCount = 0;

  const accumulateSubTri = (
    a: Vec3,
    b: Vec3,
    c: Vec3,
    ha: number,
    hb: number,
    hc: number,
    ea: number,
    eb: number,
    ec: number,
  ): { area: number; meanP: number; dragMag: number } => {
    const ab = v3Sub(b, a);
    const ac = v3Sub(c, a);
    const cross = v3Cross(ab, ac);
    const area2 = v3Len(cross);
    if (area2 < 1e-10) return { area: 0, meanP: 0, dragMag: 0 };

    const area = 0.5 * area2;
    const invArea2 = 1.0 / area2;
    const nx = cross.x * invArea2;
    const ny = cross.y * invArea2;
    const nz = cross.z * invArea2;

    const hSum = ha + hb + hc;
    const hMean = hSum / 3.0;
    const meanP = rhoG * hMean;

    // Exact hydrostatic force: F = -rho * g * A * hMean * n
    const fMag = -meanP * area;
    const fhx = fMag * nx;
    const fhy = fMag * ny;
    const fhz = fMag * nz;

    // Exact hydrostatic center of pressure for linear pressure field over triangle
    let cpx: number, cpy: number, cpz: number;
    if (hSum > 1e-9) {
      const wa = 2 * ha + hb + hc;
      const wb = ha + 2 * hb + hc;
      const wc = ha + hb + 2 * hc;
      const invDen = 1.0 / (4 * hSum);
      cpx = (wa * a.x + wb * b.x + wc * c.x) * invDen;
      cpy = (wa * a.y + wb * b.y + wc * c.y) * invDen;
      cpz = (wa * a.z + wb * b.z + wc * c.z) * invDen;
    } else {
      cpx = (a.x + b.x + c.x) / 3.0;
      cpy = (a.y + b.y + c.y) / 3.0;
      cpz = (a.z + b.z + c.z) / 3.0;
    }

    const rx = cpx - state.posCG.x;
    const ry = cpy - state.posCG.y;
    const rz = cpz - state.posCG.z;

    fx += fhx;
    fy += fhy;
    fz += fhz;
    tx += ry * fhz - rz * fhy;
    ty += rz * fhx - rx * fhz;
    tz += rx * fhy - ry * fhx;

    buoyFz += fhz;
    wetArea += area;

    // Exact submerged volume & 3D center of buoyancy moments via Gauss's theorem
    const dV = -area * hMean * nz;
    subVol += dV;
    bmx += cpx * dV;
    bmy += cpy * dV;
    const h2Mean = (ha * ha + hb * hb + hc * hc + ha * hb + hb * hc + hc * ha) / 6.0;
    const etaMean = (ea + eb + ec) / 3.0;
    bmz += area * nz * (-etaMean * hMean + 0.5 * h2Mean);

    let dragMag = 0;
    if (damping.enabled) {
      const cx = (a.x + b.x + c.x) / 3.0;
      const cy = (a.y + b.y + c.y) / 3.0;
      const cz = (a.z + b.z + c.z) / 3.0;

      const rdx = cx - state.posCG.x;
      const rdy = cy - state.posCG.y;
      const rdz = cz - state.posCG.z;

      const vWater = evalWaterVelocity(cx, cy, time, sea);
      const vx = state.velCG.x + (state.omega.y * rdz - state.omega.z * rdy) - vWater.x;
      const vy = state.velCG.y + (state.omega.z * rdx - state.omega.x * rdz) - vWater.y;
      const vz = state.velCG.z + (state.omega.x * rdy - state.omega.y * rdx) - vWater.z;

      const vn = vx * nx + vy * ny + vz * nz;
      // Scale forward streaming normal drag by longitudinalFormScale when spectral Kelvin wake
      // handles wave-making pressure drag, while retaining 100% of heave/roll/pitch/leeway damping.
      const vFwdScalar = vx * fwdWorld.x + vy * fwdWorld.y + vz * fwdWorld.z;
      const nDotFwd = nx * fwdWorld.x + ny * fwdWorld.y + nz * fwdWorld.z;
      const vnFwd = vFwdScalar * nDotFwd;
      const vnCross = vn - vnFwd;
      const vnEff = vnCross + damping.longitudinalFormScale * vnFwd;

      const cn = vnEff >= 0 ? damping.cnPush : damping.cnPull;
      const fn = -(0.5 * rho * cn * Math.abs(vnEff) * vnEff + damping.cLinNormal * vnEff) * area;

      const vtx = vx - vn * nx;
      const vty = vy - vn * ny;
      const vtz = vz - vn * nz;
      const vtSpeed = Math.hypot(vtx, vty, vtz);
      // Apply pure ITTC-57 turbulent skin friction along all tangential directions,
      // while restricting linear bilge-eddy damping (cLinTangent) to cross-flow / roll / heave
      // tangential motion (so straight-ahead forward motion obeys pure ITTC-57 without fake linear drag).
      const vtFwdMag = vtx * fwdWorld.x + vty * fwdWorld.y + vtz * fwdWorld.z;
      const vtFwdX = vtFwdMag * fwdWorld.x;
      const vtFwdY = vtFwdMag * fwdWorld.y;
      const vtFwdZ = vtFwdMag * fwdWorld.z;
      const vtCrossX = vtx - vtFwdX;
      const vtCrossY = vty - vtFwdY;
      const vtCrossZ = vtz - vtFwdZ;

      const skinCoeff = -(0.5 * rho * damping.cfTangent * vtSpeed) * area;
      const linFwdCoeff = -(damping.cLinTangent * 0.03) * area;
      const linCrossCoeff = -damping.cLinTangent * area;

      const fdx = fn * nx + skinCoeff * vtx + linFwdCoeff * vtFwdX + linCrossCoeff * vtCrossX;
      const fdy = fn * ny + skinCoeff * vty + linFwdCoeff * vtFwdY + linCrossCoeff * vtCrossY;
      const fdz = fn * nz + skinCoeff * vtz + linFwdCoeff * vtFwdZ + linCrossCoeff * vtCrossZ;
      dragMag = Math.hypot(fdx, fdy, fdz);

      // Accumulate forward-opposing viscous/form drag for telemetry
      viscDragAcc += -(fdx * fwdWorld.x + fdy * fwdWorld.y + fdz * fwdWorld.z);

      fx += fdx;
      fy += fdy;
      fz += fdz;
      tx += rdy * fdz - rdz * fdy;
      ty += rdz * fdx - rdx * fdz;
      tz += rdx * fdy - rdy * fdx;
    }

    return { area, meanP, dragMag };
  };

  for (let t = 0; t < triangleCount; t++) {
    const i0 = indices[t * 3];
    const i1 = indices[t * 3 + 1];
    const i2 = indices[t * 3 + 2];

    const w0 = v3Add(
      hullOrigin,
      quatRotateVec3(state.quat, vec3(positions[i0 * 3], positions[i0 * 3 + 1], positions[i0 * 3 + 2])),
    );
    const w1 = v3Add(
      hullOrigin,
      quatRotateVec3(state.quat, vec3(positions[i1 * 3], positions[i1 * 3 + 1], positions[i1 * 3 + 2])),
    );
    const w2 = v3Add(
      hullOrigin,
      quatRotateVec3(state.quat, vec3(positions[i2 * 3], positions[i2 * 3 + 1], positions[i2 * 3 + 2])),
    );

    const e0 = evalWaterHeight(w0.x, w0.y, time, sea);
    const e1 = evalWaterHeight(w1.x, w1.y, time, sea);
    const e2 = evalWaterHeight(w2.x, w2.y, time, sea);

    const h0 = e0 - w0.z;
    const h1 = e1 - w1.z;
    const h2 = e2 - w2.z;

    const s0 = h0 > 0 ? 1 : 0;
    const s1 = h1 > 0 ? 1 : 0;
    const s2 = h2 > 0 ? 1 : 0;
    const subCount = s0 + s1 + s2;

    if (subCount === 0) {
      continue;
    }

    submergedTriCount++;
    const fullCross = v3Cross(v3Sub(w1, w0), v3Sub(w2, w0));
    const fullArea2 = v3Len(fullCross);
    const fullArea = 0.5 * fullArea2;
    let triWetArea = 0;
    let triPressureAcc = 0;
    let triDrag = 0;

    if (subCount === 3) {
      const r = accumulateSubTri(w0, w1, w2, h0, h1, h2, e0, e1, e2);
      triWetArea = r.area;
      triPressureAcc = r.meanP * r.area;
      triDrag = r.dragMag;
    } else if (subCount === 1) {
      let a = w0, b = w1, c = w2;
      let ha = h0, hb = h1, hc = h2;
      let ea = e0, eb = e1, ec = e2;
      if (s1 === 1) {
        a = w1; b = w2; c = w0;
        ha = h1; hb = h2; hc = h0;
        ea = e1; eb = e2; ec = e0;
      } else if (s2 === 1) {
        a = w2; b = w0; c = w1;
        ha = h2; hb = h0; hc = h1;
        ea = e2; eb = e0; ec = e1;
      }
      const tab = ha / (ha - hb);
      const tac = ha / (ha - hc);
      const pab = v3Lerp(a, b, tab);
      const pac = v3Lerp(a, c, tac);
      const eab = ea + (eb - ea) * tab;
      const eac = ea + (ec - ea) * tac;
      const r = accumulateSubTri(a, pab, pac, ha, 0, 0, ea, eab, eac);
      triWetArea = r.area;
      triPressureAcc = r.meanP * r.area;
      triDrag = r.dragMag;
    } else {
      let a = w0, b = w1, c = w2;
      let ha = h0, hb = h1, hc = h2;
      let ea = e0, eb = e1, ec = e2;
      if (s1 === 0) {
        a = w1; b = w2; c = w0;
        ha = h1; hb = h2; hc = h0;
        ea = e1; eb = e2; ec = e0;
      } else if (s2 === 0) {
        a = w2; b = w0; c = w1;
        ha = h2; hb = h0; hc = h1;
        ea = e2; eb = e0; ec = e1;
      }
      const tab = ha / (ha - hb);
      const tac = ha / (ha - hc);
      const pab = v3Lerp(a, b, tab);
      const pac = v3Lerp(a, c, tac);
      const eab = ea + (eb - ea) * tab;
      const eac = ea + (ec - ea) * tac;
      const r1 = accumulateSubTri(pab, b, c, 0, hb, hc, eab, eb, ec);
      const r2 = accumulateSubTri(pab, c, pac, 0, hc, 0, eab, ec, eac);
      triWetArea = r1.area + r2.area;
      triPressureAcc = r1.meanP * r1.area + r2.meanP * r2.area;
      triDrag = r1.dragMag + r2.dragMag;
    }

    // Exact transpose Kelvin-wake depth-attenuated pressure feedback
    if (damping.wakeEnabled && wakeCpu && fullArea2 > 1e-10) {
      const nx = fullCross.x / fullArea2;
      const ny = fullCross.y / fullArea2;
      const nz = fullCross.z / fullArea2;
      const cx = (w0.x + w1.x + w2.x) / 3.0;
      const cy = (w0.y + w1.y + w2.y) / 3.0;
      const cz = (w0.z + w1.z + w2.z) / 3.0;
      const etaC = (e0 + e1 + e2) / 3.0;
      const depth = Math.max(0, etaC - cz);

      const etaAtt = wakeCpu.sampleWakeAtDepth(cx, cy, depth);
      const fwMag = -rhoG * etaAtt * triWetArea;
      const dfwx = fwMag * nx;
      const dfwy = fwMag * ny;
      const dfwz = fwMag * nz;

      const rx = cx - state.posCG.x;
      const ry = cy - state.posCG.y;
      const rz = cz - state.posCG.z;

      wfx += dfwx;
      wfy += dfwy;
      wfz += dfwz;
      fx += dfwx;
      fy += dfwy;
      fz += dfwz;
      tx += ry * dfwz - rz * dfwy;
      ty += rz * dfwx - rx * dfwz;
      tz += rx * dfwy - ry * dfwx;
    }

    if (triMetrics) {
      triMetrics[t * 4 + 0] = fullArea > 1e-10 ? Math.min(1, triWetArea / fullArea) : 0;
      triMetrics[t * 4 + 1] = triWetArea > 1e-10 ? triPressureAcc / triWetArea : 0;
      triMetrics[t * 4 + 2] = triWetArea;
      triMetrics[t * 4 + 3] = triDrag;
    }
  }

  const centerOfBuoyancyWorld =
    subVol > 1e-6 ? vec3(bmx / subVol, bmy / subVol, bmz / subVol) : { ...state.posCG };

  return {
    forceWorld: vec3(fx, fy, fz),
    torqueWorld: vec3(tx, ty, tz),
    buoyancyForceZ: buoyFz,
    waveForceWorld: vec3(wfx, wfy, wfz),
    viscousDragN: viscDragAcc,
    submergedVolume: subVol,
    wettedArea: wetArea,
    centerOfBuoyancyWorld,
    submergedTriCount,
    triMetrics,
  };
}
