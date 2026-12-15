import { describe, expect, it } from 'vitest';
import { createVesselPresets } from '../src/geometry/hullPresets';
import {
  VesselSailPlan,
  buildSailMesh,
  computeAutoSailTrim,
  createSailPlanForRig,
  defaultSailTrim,
} from '../src/geometry/sailplan';
import { quatFromEulerZYX, quatIdentity } from '../src/math/quat';
import { v3Add, vec3 } from '../src/math/vec3';
import {
  AIR_DENSITY,
  AeroVlmCPU,
  biotSavartSegment,
  defaultAeroVlmConfig,
  defaultWindConfig,
} from '../src/physics/aeroVlmCpu';
import { computeHydrostaticsCPU, defaultHydroDamping } from '../src/physics/hydrostaticsCpu';
import { computeMassProperties } from '../src/physics/mass';
import {
  createRigidBodyState,
  gravityForce,
  isFiniteRigidBody,
  stepRigidBodyStabilized,
} from '../src/physics/rigidBody';
import { createDefaultSeaState } from '../src/physics/waterSurface';

function makeFlatWingPlan(chord: number, span: number, nu = 5, nv = 12): VesselSailPlan {
  return {
    rigStyle: 'none',
    rigWindageArea: 0,
    rigWindageZ: 0,
    buildSpars: () => ({
      positions: new Float32Array(0),
      normals: new Float32Array(0),
      indices: new Uint32Array(0),
    }),
    sails: [
      {
        id: 'flat_wing',
        name: 'Flat Rectangular Wing',
        kind: 'main',
        nu,
        nv,
        camberRatio: 0,
        draftPos: 0.5,
        twistRad: 0,
        evalCorners: () => ({
          luffFoot: vec3(chord * 0.5, 0, 10 - span * 0.5),
          leechFoot: vec3(-chord * 0.5, 0, 10 - span * 0.5),
          leechHead: vec3(-chord * 0.5, 0, 10 + span * 0.5),
          luffHead: vec3(chord * 0.5, 0, 10 + span * 0.5),
        }),
      },
    ],
  };
}

describe('3D Vortex-Ring Lattice (VLM) & Sail Aerodynamics', () => {
  it('matches finite-aspect-ratio lifting-line lift and quadratic induced drag on an AR=6 flat wing', () => {
    const chord = 1.0;
    const span = 6.0;
    const area = chord * span;
    const plan = makeFlatWingPlan(chord, span, 5, 12);
    const sailMesh = buildSailMesh(plan, defaultSailTrim());
    expect(sailMesh.totalArea).toBeCloseTo(area, 3);

    const massProps = computeMassProperties([
      { id: 'w', name: 'Wing', category: 'hull', massKg: 100, position: vec3(0, 0, 10), size: vec3(1, 1, 1), enabled: true },
    ]);
    const state = createRigidBodyState(vec3(0, 0, 0), quatIdentity(), massProps);

    const cfg = defaultAeroVlmConfig(false);
    cfg.enableStallSeparation = false;
    cfg.enableWindShadow = false;
    cfg.enableRigWindage = false;

    const evalAlpha = (alphaDeg: number) => {
      const U = 10.0;
      const wind = defaultWindConfig(U, alphaDeg);
      wind.shearExponent = 0; // uniform freestream for analytical comparison
      const solver = new AeroVlmCPU();
      const res = solver.solve(sailMesh, state, massProps, wind, cfg);

      // Wind blows TOWARD (-cos(a), -sin(a), 0)
      const rad = (alphaDeg * Math.PI) / 180;
      const dx = -Math.cos(rad);
      const dy = -Math.sin(rad);
      // Lift perpendicular to wind toward leeward (-Y when wind from +Y): (-dy, dx) -> (+sin(a), -cos(a))
      const lx = Math.sin(rad);
      const ly = -Math.cos(rad);

      const qS = 0.5 * AIR_DENSITY * U * U * area;
      const lift = res.sailForceWorld.x * lx + res.sailForceWorld.y * ly;
      // Subtract constant parasitic skin friction (Cf = 0.014) to inspect pure induced drag C_Di
      const totalDrag = res.sailForceWorld.x * dx + res.sailForceWorld.y * dy;
      return { cl: lift / qS, cdi: totalDrag / qS - 0.014 };
    };

    const r0 = evalAlpha(0);
    const r3 = evalAlpha(3);
    const r6 = evalAlpha(6);

    // Zero lift at 0 deg
    expect(Math.abs(r0.cl)).toBeLessThan(1e-3);
    // Exact Helmbold/Prandtl finite-wing CL(6 deg, AR=6) ~ 0.45..0.48
    expect(r6.cl).toBeGreaterThan(0.40);
    expect(r6.cl).toBeLessThan(0.55);
    // Linear lift slope
    expect(r6.cl / r3.cl).toBeCloseTo(2.0, 1);
    // Exact theoretical induced drag: C_Di = CL^2 / (pi * e * AR) ~ 0.012..0.015
    const theoreticalCDi = (r6.cl * r6.cl) / (Math.PI * 0.96 * 6.0);
    expect(r6.cdi).toBeGreaterThan(theoreticalCDi * 0.65);
    expect(r6.cdi).toBeLessThan(theoreticalCDi * 1.45);
    // Quadratic induced drag scaling (C_Di(6 deg) ~ 4x C_Di(3 deg))
    expect(r6.cdi / r3.cdi).toBeGreaterThan(3.4);
    expect(r6.cdi / r3.cdi).toBeLessThan(4.5);
  });

  it('produces realistic downwind bluff-body drive and multi-mast wind shadow on the 3-masted Frigate', () => {
    const plan = createSailPlanForRig('frigate');
    const trim = computeAutoSailTrim(Math.PI, 0, 'frigate'); // Dead downwind (180 deg)
    const mesh = buildSailMesh(plan, trim);
    expect(mesh.totalArea).toBeGreaterThan(500);

    const massProps = computeMassProperties([
      { id: 'h', name: 'Hull', category: 'hull', massKg: 500000, position: vec3(0, 0, 0), size: vec3(30, 8, 5), enabled: true },
    ]);
    const state = createRigidBodyState(vec3(0, 0, 0), quatIdentity(), massProps);
    const wind = defaultWindConfig(10.0, 180); // 10 m/s dead astern

    const cfgShadow = defaultAeroVlmConfig(true);
    const cfgNoShadow = { ...cfgShadow, enableWindShadow: false };

    const resShadow = new AeroVlmCPU().solve(mesh, state, massProps, wind, cfgShadow);
    const resNoShadow = new AeroVlmCPU().solve(mesh, state, massProps, wind, cfgNoShadow);

    // Dead downwind produces strong positive forward driving force (+X) and stalled/separated flow
    expect(resShadow.sailForceWorld.x).toBeGreaterThan(20000);
    expect(resNoShadow.sailForceWorld.x).toBeGreaterThan(32000);
    expect(resShadow.attachedFraction).toBeLessThan(0.25);
    // Multi-mast wind shadow noticeably reduces dead-downwind drive compared to unblanketed sails
    expect(resShadow.sailForceWorld.x).toBeLessThan(resNoShadow.sailForceWorld.x * 0.88);
  });

  it('reproduces authentic sailing polar differences between Bermudan Sloop, Gaff Cutter, and Square-Rigged Frigate', () => {
    const massSloop = computeMassProperties([
      { id: 'h', name: 'Sloop', category: 'hull', massKg: 7000, position: vec3(0, 0, -0.4), size: vec3(11, 3, 2), enabled: true },
    ]);
    const massFrigate = computeMassProperties([
      { id: 'h', name: 'Frigate', category: 'hull', massKg: 550000, position: vec3(0, 0, 0.5), size: vec3(34, 9, 5), enabled: true },
    ]);

    const evalVessel = (rigStyle: 'sloop' | 'cutter' | 'frigate', twaDeg: number, reef = 0) => {
      const plan = createSailPlanForRig(rigStyle);
      const trim = computeAutoSailTrim((twaDeg * Math.PI) / 180, reef, rigStyle);
      const mesh = buildSailMesh(plan, trim);
      const mp = rigStyle === 'frigate' ? massFrigate : massSloop;
      const state = createRigidBodyState(vec3(0, 0, 0), quatIdentity(), mp);
      const wind = defaultWindConfig(9.0, twaDeg);
      const res = new AeroVlmCPU().solve(mesh, state, mp, wind, defaultAeroVlmConfig(true));
      return {
        driveX: res.forceWorld.x,
        heelY: res.forceWorld.y,
        rollTorqueX: res.torqueWorld.x,
        area: mesh.totalArea,
        driveToHeel: res.forceWorld.x / Math.max(1, Math.abs(res.forceWorld.y)),
      };
    };

    // 1. Close-hauled (45 deg from port): Modern Bermudan Sloop drives forward strongly & beats Frigate efficiency!
    const sloopClose = evalVessel('sloop', 45);
    const frigateClose = evalVessel('frigate', 45);
    expect(sloopClose.driveX).toBeGreaterThan(1200);
    expect(sloopClose.rollTorqueX).toBeGreaterThan(0); // Wind from Port (+Y) heels ship to Starboard (+rollX!)
    expect(sloopClose.driveToHeel).toBeGreaterThan(frigateClose.driveToHeel);

    // 2. Beam reach (90 deg from port): All three sailing archetypes produce strong forward drive & starboard heel
    const sloopBeam = evalVessel('sloop', 90);
    const cutterBeam = evalVessel('cutter', 90);
    const frigateBeam = evalVessel('frigate', 90);
    expect(sloopBeam.driveX).toBeGreaterThan(2000);
    expect(cutterBeam.driveX).toBeGreaterThan(1500);
    expect(frigateBeam.driveX).toBeGreaterThan(20000);
    expect(frigateBeam.rollTorqueX).toBeGreaterThan(0);

    // 3. Reefing (50% reef) reduces both drive force and heeling moment substantially
    const sloopReefed = evalVessel('sloop', 90, 0.5);
    expect(sloopReefed.driveX).toBeLessThan(sloopBeam.driveX * 0.72);
    expect(sloopReefed.rollTorqueX).toBeLessThan(sloopBeam.rollTorqueX * 0.65);
  });

  it('remains numerically finite and bounded during extreme gale + knockdown 6-DOF sailing', () => {
    const sloop = createVesselPresets().find((p) => p.id === 'sloop')!;
    const massProps = computeMassProperties(sloop.defaultMassItems);
    const plan = createSailPlanForRig('sloop');
    const trim = computeAutoSailTrim((75 * Math.PI) / 180, 0, 'sloop');
    const sailMesh = buildSailMesh(plan, trim);

    // Start knocked down to 75 deg heel in a 35-knot gale with big ocean swell
    const state = createRigidBodyState(vec3(0, 0, -0.3), quatFromEulerZYX((75 * Math.PI) / 180, 0.1, 0), massProps);
    state.velCG = vec3(5.0, -2.5, -1.0);
    state.omega = vec3(2.5, 0.4, -0.8);

    const wind = defaultWindConfig(35 * 0.514444, 75);
    const sea = createDefaultSeaState(1.2);
    const damp = defaultHydroDamping(true, false);
    const aero = new AeroVlmCPU();
    const cfg = defaultAeroVlmConfig(true);
    cfg.solverIterations = 16;

    for (let step = 0; step < 60; step++) {
      const t = step * 0.02;
      const hydro = computeHydrostaticsCPU(sloop.mesh, state, massProps, sea, t, damp);
      const aRes = aero.solve(sailMesh, state, massProps, wind, cfg);
      const totalF = v3Add(v3Add(hydro.forceWorld, gravityForce(massProps)), aRes.forceWorld);
      const totalT = v3Add(hydro.torqueWorld, aRes.torqueWorld);
      stepRigidBodyStabilized(state, massProps, totalF, totalT, 0.02);
      expect(isFiniteRigidBody(state)).toBe(true);
    }

    // Should remain bounded in position, velocity, and angular rate (no NaN or explosion)
    expect(Math.hypot(state.velCG.x, state.velCG.y, state.velCG.z)).toBeLessThan(20);
    expect(Math.hypot(state.omega.x, state.omega.y, state.omega.z)).toBeLessThan(5);
  });

  it('guards overlapping/coincident sails with Vatistas (n=2) inter-sail core without perturbing separated slots', () => {
    // 1. Verify length-independent Vatistas (n=2) kernel accuracy at tight 0.6 m Genoa-Main slot
    //    even on an 80 m steady wake leg!
    const p1 = vec3(0, 0, 0);
    const p2Long = vec3(-80, 0, 0);
    const obsSlot = vec3(-10, 0.6, 0);
    const vExact = biotSavartSegment(obsSlot, p1, p2Long, 0.04, 0.0, 0.0);
    const vVat = biotSavartSegment(obsSlot, p1, p2Long, 0.04, 0.0, 0.14);
    const magExact = Math.hypot(vExact.x, vExact.y, vExact.z);
    const magVat = Math.hypot(vVat.x, vVat.y, vVat.z);
    expect(magVat / magExact, 'Vatistas 0.14m core stays >99.5% exact at 0.6m slot even on 80m wake').toBeGreaterThan(0.995);
    expect(magVat / magExact).toBeLessThanOrEqual(1.0);

    // Verify filament-crossing peak at d = 0.03 m is strongly bounded (no 1/r explosion)
    const obsCross = vec3(-1.0, 0.03, 0);
    const p2Short = vec3(-2.0, 0, 0);
    const vCrossExact = biotSavartSegment(obsCross, p1, p2Short, 0.04, 0.0, 0.0);
    const vCrossVat = biotSavartSegment(obsCross, p1, p2Short, 0.04, 0.0, 0.14);
    expect(Math.hypot(vCrossVat.x, vCrossVat.y, vCrossVat.z)).toBeLessThan(
      Math.hypot(vCrossExact.x, vCrossExact.y, vCrossExact.z) * 0.45,
    );

    // 2. Verify two nearly-coincident overlapping sails (1 cm apart) solve without +/- gamma checkerboard blow-up!
    const makeWingsPlan = (count: number, gapY: number): VesselSailPlan => ({
      rigStyle: 'none',
      rigWindageArea: 0,
      rigWindageZ: 0,
      buildSpars: () => ({ positions: new Float32Array(0), normals: new Float32Array(0), indices: new Uint32Array(0) }),
      sails: Array.from({ length: count }, (_, idx) => ({
        id: `wing_${idx}`,
        name: `Wing ${idx}`,
        kind: 'main' as const,
        nu: 3,
        nv: 4,
        camberRatio: 0.08,
        draftPos: 0.4,
        twistRad: 0,
        evalCorners: () => ({
          luffFoot: vec3(1.5, idx * gapY, 2.0),
          leechFoot: vec3(-1.5, idx * gapY, 2.0),
          leechHead: vec3(-1.5, idx * gapY, 8.0),
          luffHead: vec3(1.5, idx * gapY, 8.0),
        }),
      })),
    });

    const singleMesh = buildSailMesh(makeWingsPlan(1, 0), defaultSailTrim());
    const overlapMesh = buildSailMesh(makeWingsPlan(2, 0.01), defaultSailTrim());
    const mp = computeMassProperties([
      { id: 'w', name: 'Hull', category: 'hull', massKg: 1000, position: vec3(0, 0, 0), size: vec3(5, 2, 1), enabled: true },
    ]);
    const state = createRigidBodyState(vec3(0, 0, 0), quatIdentity(), mp);
    const wind = defaultWindConfig(9.0, 14); // 14 deg AoA (attached lifting flow)
    const cfg = defaultAeroVlmConfig(false);
    cfg.enableWindShadow = false;
    cfg.enableRigWindage = false;

    const singleRes = new AeroVlmCPU().solve(singleMesh, state, mp, wind, cfg);
    const overlapRes = new AeroVlmCPU().solve(overlapMesh, state, mp, wind, cfg);

    let maxSingleG = 0;
    for (let i = 0; i < singleRes.gammas.length; i++) maxSingleG = Math.max(maxSingleG, Math.abs(singleRes.gammas[i]));
    let maxOverlapG = 0;
    let signFlips = 0;
    const expectedSign = Math.sign(singleRes.gammas[0] || 1);
    for (let i = 0; i < overlapRes.gammas.length; i++) {
      const g = overlapRes.gammas[i];
      expect(Number.isFinite(g)).toBe(true);
      maxOverlapG = Math.max(maxOverlapG, Math.abs(g));
      if (Math.abs(g) > maxSingleG * 0.2 && Math.sign(g) !== expectedSign) signFlips++;
    }
    // Circulation stays well-behaved (bounded near single-wing magnitude, zero large +/- sign-flip spikes!)
    expect(maxOverlapG).toBeLessThan(maxSingleG * 1.4);
    expect(signFlips).toBe(0);
  });
});
