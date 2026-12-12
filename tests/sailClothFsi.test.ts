import { describe, expect, it } from 'vitest';
import { createVesselPresets } from '../src/geometry/hullPresets';
import {
  buildSailMesh,
  computeAutoSailTrim,
  createSailPlanForRig,
} from '../src/geometry/sailplan';
import { quatFromEulerZYX, quatIdentity, quatRotateVec3, quatToEulerZYX } from '../src/math/quat';
import { v3Add, v3Dot, v3Sub, vec3 } from '../src/math/vec3';
import {
  AeroVlmCPU,
  defaultAeroVlmConfig,
  defaultWindConfig,
  evalTrueWindWorld,
} from '../src/physics/aeroVlmCpu';
import {
  computeHydrostaticsCPU,
  computeITTC57FrictionCoeff,
  defaultHydroDamping,
} from '../src/physics/hydrostaticsCpu';
import { KelvinWakeCPU, createKelvinWakeConfig } from '../src/physics/kelvinWakeCpu';
import { computeMassProperties } from '../src/physics/mass';
import { PanelHydroCPU, defaultPanelHydroConfig } from '../src/physics/panelHydroCpu';
import {
  createRigidBodyState,
  gravityForce,
  isFiniteRigidBody,
  stepRigidBodyStabilized,
} from '../src/physics/rigidBody';
import { SailClothCPU, defaultSailClothConfig } from '../src/physics/sailClothCpu';
import { computeStabilityCurve } from '../src/physics/stability';
import { createDefaultSeaState } from '../src/physics/waterSurface';

const KNOTS_TO_MS = 0.514444;

describe('Deformable XPBD Sail Cloth, Two-Way UVLM FSI & Calibrated Hull Resistance', () => {
  it('enforces exact dAlembert zero potential drag and physical ITTC-57 straight-ahead hull resistance', () => {
    const presets = createVesselPresets();
    const sea = createDefaultSeaState(0);
    const pCfg = defaultPanelHydroConfig(true);
    pCfg.solverIterations = 18;

    for (const id of ['frigate', 'cutter', 'sloop', 'wigley']) {
      const p = presets.find((x) => x.id === id)!;
      const mp = computeMassProperties(p.defaultMassItems);
      const stab = computeStabilityCurve(p.mesh, mp, 160, 10);
      const U = 0.22 * Math.sqrt(9.80665 * p.dimensions.length);
      const state = createRigidBodyState(vec3(0, 0, stab.equilibriumZ), quatIdentity(), mp);
      state.velCG = vec3(U, 0, 0);

      const panel = new PanelHydroCPU().solve(p.mesh, state, mp, pCfg, p.dimensions.length);
      // Non-lifting symmetric straight-ahead hull obeys d'Alembert's paradox in potential BEM!
      expect(Math.abs(panel.potentialForceWorld.x), `${id} dAlembert potDrag`).toBeLessThan(150);

      if (id === 'frigate') {
        const damp = defaultHydroDamping(true, true);
        damp.cnPush = 0.28;
        damp.cnPull = 0.16;
        damp.longitudinalFormScale = 0.08;
        damp.cfTangent = computeITTC57FrictionCoeff(U, p.dimensions.length);
        const hydro = computeHydrostaticsCPU(p.mesh, state, mp, sea, 0, damp);
        // True ITTC-57 (1+k=1.15) at 8 kn is ~8.5-11 kN (must not have the old 48 kN linear-damping bug!)
        expect(hydro.viscousDragN).toBeGreaterThan(6000);
        expect(hydro.viscousDragN).toBeLessThan(16000);
      }
    }
  });

  it('maintains near-inextensible CST membrane strain and physical taut sheet tension under strong wind load', () => {
    const sloop = createVesselPresets().find((p) => p.id === 'sloop')!;
    const mp = computeMassProperties(sloop.defaultMassItems);
    const plan = createSailPlanForRig('sloop');
    const trim = computeAutoSailTrim((75 * Math.PI) / 180, 0, 'sloop');
    const mesh = buildSailMesh(plan, trim, 2);
    const topo = mesh.clothTopology!;
    expect(topo.vertCount).toBeGreaterThan(300);

    const cloth = new SailClothCPU();
    cloth.initFromMesh(mesh);
    const aero = new AeroVlmCPU();
    const state = createRigidBodyState(vec3(0, 0, 0), quatIdentity(), mp);
    state.velCG = vec3(6 * KNOTS_TO_MS, 0, 0);
    const wind = defaultWindConfig(24 * KNOTS_TO_MS, 90);
    const aCfg = defaultAeroVlmConfig(true);
    const cCfg = defaultSailClothConfig();

    let lastRes = cloth.step(plan, trim, mesh, state, null, 0.02, cCfg);
    for (let k = 0; k < 35; k++) {
      const a = aero.solve(mesh, state, mp, wind, aCfg, 0.02);
      lastRes = cloth.step(plan, trim, mesh, state, a.panelForces, 0.02, cCfg);
    }

    expect(lastRes.allFinite).toBe(true);
    expect(lastRes.totalSheetTensionN).toBeGreaterThan(100);
    expect(lastRes.maxClothSpeed).toBeLessThan(15);

    // Verify CST woven sailcloth stays near-inextensible (mean stretch strain < 4% in a 24 kn beam wind!)
    let strainSum = 0;
    for (const tri of topo.cstTris) {
      const x0x = mesh.positions[tri.i0 * 3], x0y = mesh.positions[tri.i0 * 3 + 1], x0z = mesh.positions[tri.i0 * 3 + 2];
      const x1x = mesh.positions[tri.i1 * 3], x1y = mesh.positions[tri.i1 * 3 + 1], x1z = mesh.positions[tri.i1 * 3 + 2];
      const x2x = mesh.positions[tri.i2 * 3], x2y = mesh.positions[tri.i2 * 3 + 1], x2z = mesh.positions[tri.i2 * 3 + 2];
      const d1x = x1x - x0x, d1y = x1y - x0y, d1z = x1z - x0z;
      const d2x = x2x - x0x, d2y = x2y - x0y, d2z = x2z - x0z;
      const f1x = tri.invDm00 * d1x + tri.invDm10 * d2x;
      const f1y = tri.invDm00 * d1y + tri.invDm10 * d2y;
      const f1z = tri.invDm00 * d1z + tri.invDm10 * d2z;
      const l1 = Math.hypot(f1x, f1y, f1z);
      strainSum += Math.max(0, l1 - 1.0);
    }
    const meanWarpStrain = strainSum / topo.cstTris.length;
    expect(meanWarpStrain).toBeLessThan(0.04);
  });

  it('physically inverts boom, jib clew, and sailcloth camber across a tack without hardcoded camberSign', () => {
    const sloop = createVesselPresets().find((p) => p.id === 'sloop')!;
    const mp = computeMassProperties(sloop.defaultMassItems);
    const plan = createSailPlanForRig('sloop');
    const trim = computeAutoSailTrim((50 * Math.PI) / 180, 0, 'sloop');
    const mesh = buildSailMesh(plan, trim, 2);
    const topo = mesh.clothTopology!;
    const mainSr = topo.sails[0];
    const jibSr = topo.sails[1];

    const cloth = new SailClothCPU();
    cloth.initFromMesh(mesh);
    const aero = new AeroVlmCPU();
    const state = createRigidBodyState(vec3(0, 0, 0), quatIdentity(), mp);
    state.velCG = vec3(5 * KNOTS_TO_MS, 0, 0);
    const aCfg = defaultAeroVlmConfig(true);
    const cCfg = defaultSailClothConfig();

    const dt = 0.025;
    let portTackMainY = 0;
    let portTackJibY = 0;

    for (let step = 0; step < 160; step++) {
      // Wind from +70 deg (Port reach) for steps 0..49, then smoothly tack across bow to -70 deg (Starboard reach)
      const fromDeg = step < 50 ? 70 : step < 100 ? 70 - ((step - 50) / 50) * 140 : -70;
      const wind = defaultWindConfig(18 * KNOTS_TO_MS, fromDeg);
      const tw10 = evalTrueWindWorld(10, wind);
      const aw10 = v3Sub(tw10, state.velCG);
      const awaRad = Math.atan2(-aw10.y, -aw10.x);
      const target = computeAutoSailTrim(awaRad, 0, 'sloop');
      trim.mainSheetDeg += (target.mainSheetDeg - trim.mainSheetDeg) * Math.min(1, dt * 4.5);
      trim.jibSheetDeg += (target.jibSheetDeg - trim.jibSheetDeg) * Math.min(1, dt * 4.5);

      const a = aero.solve(mesh, state, mp, wind, aCfg, dt);
      const c = cloth.step(plan, trim, mesh, state, a.panelForces, dt, cCfg);
      expect(c.allFinite).toBe(true);

      if (step === 45) {
        portTackMainY = mesh.positions[mainSr.vLeechFoot * 3 + 1];
        portTackJibY = mesh.positions[jibSr.vLeechFoot * 3 + 1];
      }
    }

    const stbdTackMainY = mesh.positions[mainSr.vLeechFoot * 3 + 1];
    const stbdTackJibY = mesh.positions[jibSr.vLeechFoot * 3 + 1];

    // On port wind (+70 deg), both boom clew & jib clew blow cleanly to Starboard (-Y)
    expect(portTackMainY).toBeLessThan(-0.7);
    expect(portTackJibY).toBeLessThan(-1.0);
    // After tacking to starboard wind (-70 deg), both physically invert to Port (+Y)!
    expect(stbdTackMainY).toBeGreaterThan(0.7);
    expect(stbdTackJibY).toBeGreaterThan(1.0);
  });

  it('sheds convecting UVLM free vortex wake ribbons and reproduces Wagner unsteady lift ramp', () => {
    const sloop = createVesselPresets().find((p) => p.id === 'sloop')!;
    const mp = computeMassProperties(sloop.defaultMassItems);
    const plan = createSailPlanForRig('sloop');
    const trim = computeAutoSailTrim((45 * Math.PI) / 180, 0, 'sloop');
    const mesh = buildSailMesh(plan, trim, 2);
    const state = createRigidBodyState(vec3(0, 0, 0), quatIdentity(), mp);
    state.velCG = vec3(6 * KNOTS_TO_MS, 0, 0);
    const wind = defaultWindConfig(18 * KNOTS_TO_MS, 55);
    const aCfg = defaultAeroVlmConfig(true);
    aCfg.enableFreeWake = true;

    const aero = new AeroVlmCPU();
    const first = aero.solve(mesh, state, mp, wind, aCfg, 0.025);
    let latest = first;
    for (let k = 0; k < 25; k++) {
      latest = aero.solve(mesh, state, mp, wind, aCfg, 0.025);
    }

    // Trailing wake ribbons generated for every trailing-edge panel across main + jib (10 + 8 = 18)
    expect(latest.wakeRibbons.length).toBe(18);
    expect(latest.wakeRibbons[0].points.length).toBeGreaterThanOrEqual(5);
    // Unsteady starting-vortex Wagner lift ramp: drive grows as wake convects downstream!
    expect(latest.sailForceWorld.x).toBeGreaterThan(first.sailForceWorld.x * 1.15);
    expect(latest.sailForceWorld.x).toBeGreaterThan(3500);
  });

  it('drives the 36m Frigate cleanly past 10 knots in a 35-knot beam wind under full coupled Cloth + UVLM FSI', () => {
    const frigate = createVesselPresets().find((p) => p.id === 'frigate')!;
    const mp = computeMassProperties(frigate.defaultMassItems);
    const stab = computeStabilityCurve(frigate.mesh, mp, 160, 10);
    const plan = createSailPlanForRig('frigate');
    const trim = computeAutoSailTrim((76 * Math.PI) / 180, 0, 'frigate');
    const mesh = buildSailMesh(plan, trim, 2);
    expect(mesh.totalArea).toBeGreaterThan(1050);

    const cloth = new SailClothCPU();
    cloth.initFromMesh(mesh);
    const aero = new AeroVlmCPU();
    const wakeCfg = createKelvinWakeConfig(frigate.dimensions.length, frigate.dimensions.draftTotal, 64);
    const wake = new KelvinWakeCPU(wakeCfg);
    const sea = createDefaultSeaState(0);
    const damp = defaultHydroDamping(true, true);
    damp.cnPush = 0.28;
    damp.cnPull = 0.16;
    damp.longitudinalFormScale = 0.08;

    const state = createRigidBodyState(vec3(0, 0, stab.equilibriumZ), quatFromEulerZYX((14 * Math.PI) / 180, 0, 0), mp);
    state.velCG = vec3(10.2 * KNOTS_TO_MS, 0, 0);
    const wind = defaultWindConfig(35 * KNOTS_TO_MS, 90);
    const aCfg = defaultAeroVlmConfig(true);
    aCfg.solverIterations = 12;
    const cCfg = defaultSailClothConfig();

    const dt = 0.04;
    let lastA = aero.solve(mesh, state, mp, wind, aCfg, dt);
    for (let step = 0; step < 90; step++) {
      const t = step * dt;
      const fwdW = quatRotateVec3(state.quat, vec3(1, 0, 0));
      const portW = quatRotateVec3(state.quat, vec3(0, 1, 0));
      const fl = Math.hypot(fwdW.x, fwdW.y) || 1;
      const fwdH = vec3(fwdW.x / fl, fwdW.y / fl, 0);

      const tw = evalTrueWindWorld(10, wind);
      const aw = v3Sub(tw, state.velCG);
      const awaRad = Math.atan2(-v3Dot(aw, portW), -v3Dot(aw, fwdW));
      const target = computeAutoSailTrim(awaRad, 0, 'frigate');
      trim.yardBraceDeg += (target.yardBraceDeg - trim.yardBraceDeg) * Math.min(1, dt * 3.5);
      trim.mainSheetDeg += (target.mainSheetDeg - trim.mainSheetDeg) * Math.min(1, dt * 3.5);
      trim.jibSheetDeg += (target.jibSheetDeg - trim.jibSheetDeg) * Math.min(1, dt * 3.5);

      lastA = aero.solve(mesh, state, mp, wind, aCfg, dt);
      const c = cloth.step(plan, trim, mesh, state, lastA.panelForces, dt, cCfg);
      expect(c.allFinite).toBe(true);

      damp.cfTangent = computeITTC57FrictionCoeff(v3Dot(state.velCG, fwdH), frigate.dimensions.length);
      wake.scatterHullSources(frigate.mesh, state, mp, sea, t);
      wake.stepSpectral(dt, state.posCG.x, state.posCG.y);
      const h = computeHydrostaticsCPU(frigate.mesh, state, mp, sea, t, damp, false, wake);

      // Gentle helm course hold on beam reach
      const euler = quatToEulerZYX(state.quat);
      const helmTz = -euler.yaw * mp.inertiaBody[8] * 0.9 - state.omega.z * mp.inertiaBody[8] * 0.6;
      const totF = v3Add(v3Add(h.forceWorld, gravityForce(mp)), lastA.forceWorld);
      const totT = v3Add(v3Add(h.torqueWorld, lastA.torqueWorld), vec3(0, 0, helmTz));
      stepRigidBodyStabilized(state, mp, totF, totT, dt);
      expect(isFiniteRigidBody(state)).toBe(true);
    }

    const finalSpeedKn = Math.hypot(state.velCG.x, state.velCG.y) / KNOTS_TO_MS;
    const finalHeelDeg = Math.abs((quatToEulerZYX(state.quat).roll * 180) / Math.PI);
    // Frigate in 35 kn beam wind must sail cleanly above 10 knots (not stall at ~5 kn!)
    expect(finalSpeedKn).toBeGreaterThan(10.0);
    expect(finalSpeedKn).toBeLessThan(15.5);
    expect(finalHeelDeg).toBeLessThan(40.0);
    expect(lastA.forceWorld.x).toBeGreaterThan(70000);
  });

  it('tracks Cutter mainsheet and jib sheet ease briskly and taut without hauling overshoot at 16 kn', () => {
    const cutter = createVesselPresets().find((p) => p.id === 'cutter')!;
    const mp = computeMassProperties(cutter.defaultMassItems);
    const stab = computeStabilityCurve(cutter.mesh, mp, 160, 5);
    const plan = createSailPlanForRig('cutter');
    const wind = defaultWindConfig(16 * KNOTS_TO_MS, 90); // 16 kn Port beam
    const state = createRigidBodyState(vec3(0, 0, stab.equilibriumZ), quatIdentity(), mp);
    state.velCG = vec3(5.0 * KNOTS_TO_MS, 0, 0);

    const trim = computeAutoSailTrim((85 * Math.PI) / 180, 0, 'cutter');
    trim.mainSheetDeg = 0; // Start hauled tight to centerline
    const mesh = buildSailMesh(plan, trim, 2);
    const topo = mesh.clothTopology!;
    const aero = new AeroVlmCPU();
    const cloth = new SailClothCPU();
    cloth.initFromMesh(mesh);
    const aCfg = defaultAeroVlmConfig(true);
    const cCfg = defaultSailClothConfig();

    const mainR = topo.sails[0];
    const jibR = topo.sails[2];
    const boomDeg = () => {
      const ti = mainR.vLuffFoot * 3;
      const ci = mainR.vLeechFoot * 3;
      return (Math.atan2(mesh.positions[ci + 1] - mesh.positions[ti + 1], -(mesh.positions[ci] - mesh.positions[ti])) * 180) / Math.PI;
    };
    const jibDeg = () => {
      const ti = jibR.vLuffFoot * 3;
      const ci = jibR.vLeechFoot * 3;
      return (Math.atan2(mesh.positions[ci + 1] - mesh.positions[ti + 1], -(mesh.positions[ci] - mesh.positions[ti])) * 180) / Math.PI;
    };

    const dt = 1 / 60;
    // Settle briefly at 0° centerline
    for (let i = 0; i < 30; i++) {
      const a = aero.solve(mesh, state, mp, wind, aCfg, dt);
      cloth.step(plan, trim, mesh, state, a.panelForces, dt, cCfg);
    }

    // Ease mainsheet from 0° -> 45° and verify boom snaps taut within ~1 second!
    trim.mainSheetDeg = -45;
    for (let i = 0; i < 65; i++) {
      const a = aero.solve(mesh, state, mp, wind, aCfg, dt);
      const c = cloth.step(plan, trim, mesh, state, a.panelForces, dt, cCfg);
      expect(c.allFinite).toBe(true);
    }
    const easedBoom = boomDeg();
    const mainCable = topo.cables[2];
    const ci = mainR.vLeechFoot * 3;
    const sheetDist = Math.hypot(
      mesh.positions[ci] - mainCable.anchor.x,
      mesh.positions[ci + 1] - mainCable.anchor.y,
      mesh.positions[ci + 2] - mainCable.anchor.z,
    );
    expect(easedBoom).toBeLessThan(-40); // Swung cleanly out to starboard leeward (> 40°)
    expect(sheetDist / mainCable.restLen).toBeGreaterThan(0.95); // Held taut right against sheet limit!

    // Rapidly haul mainsheet from 45° -> 5°: must NOT overshoot across 0° into wind!
    trim.mainSheetDeg = -5;
    let maxBoomPort = -90;
    for (let i = 0; i < 45; i++) {
      const a = aero.solve(mesh, state, mp, wind, aCfg, dt);
      const c = cloth.step(plan, trim, mesh, state, a.panelForces, dt, cCfg);
      expect(c.allFinite).toBe(true);
      maxBoomPort = Math.max(maxBoomPort, boomDeg());
    }
    expect(maxBoomPort).toBeLessThan(1.0); // Zero slingshot overshoot into the wind!

    // Jib sheet monotonic ease: 10° tight -> 55° eased
    trim.jibSheetDeg = -10;
    for (let i = 0; i < 35; i++) {
      const a = aero.solve(mesh, state, mp, wind, aCfg, dt);
      cloth.step(plan, trim, mesh, state, a.panelForces, dt, cCfg);
    }
    const tightJib = jibDeg();
    trim.jibSheetDeg = -55;
    for (let i = 0; i < 35; i++) {
      const a = aero.solve(mesh, state, mp, wind, aCfg, dt);
      cloth.step(plan, trim, mesh, state, a.panelForces, dt, cCfg);
    }
    const easedJib = jibDeg();
    expect(tightJib).toBeGreaterThan(-24);
    expect(easedJib).toBeLessThan(-45);
  });
});
