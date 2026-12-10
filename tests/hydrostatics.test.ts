import { describe, expect, it } from 'vitest';
import { createVesselPresets, generateBoxMesh } from '../src/geometry/hullPresets';
import { quatIdentity } from '../src/math/quat';
import { vec3 } from '../src/math/vec3';
import { computeHydrostaticsCPU, defaultHydroDamping } from '../src/physics/hydrostaticsCpu';
import { MassItem, computeMassProperties } from '../src/physics/mass';
import {
  GRAVITY,
  SEAWATER_DENSITY,
  createRigidBodyState,
  gravityForce,
  stepRigidBody,
} from '../src/physics/rigidBody';
import { computeStabilityCurve } from '../src/physics/stability';
import { createDefaultSeaState } from '../src/physics/waterSurface';
import { v3Add } from '../src/math/vec3';
import { quatToEulerZYX } from '../src/math/quat';

const CALM_SEA = createDefaultSeaState(0);
const NO_DAMPING = defaultHydroDamping(false);

describe('Exact clipped-triangle 3D hydrostatics', () => {
  it('obeys Archimedes principle and exact center of buoyancy for a half-submerged box', () => {
    // Box: L=10, B=4, H=2 centered at z=0 -> bottom at z=-1, top at z=+1 -> half-submerged V = 40 m^3
    const box = generateBoxMesh(10, 4, 2, vec3(0, 0, 0));
    const massProps = computeMassProperties([
      {
        id: 'b',
        name: 'Box',
        category: 'hull',
        massKg: 40 * SEAWATER_DENSITY,
        position: vec3(0, 0, -0.2),
        size: vec3(10, 4, 2),
        enabled: true,
      },
    ]);
    const state = createRigidBodyState(vec3(0, 0, 0), quatIdentity(), massProps);
    const res = computeHydrostaticsCPU(box, state, massProps, CALM_SEA, 0, NO_DAMPING);

    expect(res.submergedVolume).toBeCloseTo(40.0, 4);
    expect(res.buoyancyForceZ).toBeCloseTo(40.0 * SEAWATER_DENSITY * GRAVITY, 0);
    expect(res.forceWorld.x).toBeCloseTo(0, 3);
    expect(res.forceWorld.y).toBeCloseTo(0, 3);
    expect(res.centerOfBuoyancyWorld.x).toBeCloseTo(0, 4);
    expect(res.centerOfBuoyancyWorld.y).toBeCloseTo(0, 4);
    expect(res.centerOfBuoyancyWorld.z).toBeCloseTo(-0.5, 4);
    // Wetted area: bottom (10*4=40) + 2 sides (10*1*2=20) + 2 ends (4*1*2=8) = 68 m^2
    expect(res.wettedArea).toBeCloseTo(68.0, 4);
  });

  it('computes exact volume and center of buoyancy for a fully submerged box', () => {
    const box = generateBoxMesh(10, 4, 2, vec3(0, 0, 0));
    const massProps = computeMassProperties([
      {
        id: 'b',
        name: 'Box',
        category: 'hull',
        massKg: 80000,
        position: vec3(0, 0, 0),
        size: vec3(10, 4, 2),
        enabled: true,
      },
    ]);
    const state = createRigidBodyState(vec3(1.5, -2.0, -3.0), quatIdentity(), massProps);
    const res = computeHydrostaticsCPU(box, state, massProps, CALM_SEA, 0, NO_DAMPING);

    expect(res.submergedVolume).toBeCloseTo(80.0, 4);
    expect(res.centerOfBuoyancyWorld.x).toBeCloseTo(1.5, 4);
    expect(res.centerOfBuoyancyWorld.y).toBeCloseTo(-2.0, 4);
    expect(res.centerOfBuoyancyWorld.z).toBeCloseTo(-3.0, 4);
  });

  it('matches exact textbook metacentric height GM = KB + BM - KG for a pontoon box', () => {
    // Pontoon: L=10, B=4, H=2, floating at draft T = 1.0 m (mass = 40 * rho)
    // Keel at z = -1.0 -> KB = 0.5 m, BM = B^2 / (12 * T) = 16 / 12 = 1.333333 m.
    const box = generateBoxMesh(10, 4, 2, vec3(0, 0, 0));
    const targetMass = 40 * SEAWATER_DENSITY;

    // Stable case: CG at z = -0.2 (KG = 0.8 m) -> GM = 0.5 + 1.333333 - 0.8 = 1.033333 m
    const stableMass = computeMassProperties([
      {
        id: 'b',
        name: 'Box',
        category: 'hull',
        massKg: targetMass,
        position: vec3(0, 0, -0.2),
        size: vec3(10, 4, 2),
        enabled: true,
      },
    ]);
    const stableStab = computeStabilityCurve(box, stableMass, 60, 10);
    expect(stableStab.equilibriumZ).toBeCloseTo(0, 4);
    expect(stableStab.gmMeters).toBeCloseTo(1.033333, 2);

    // Unstable top-heavy case: CG at z = +1.0 (KG = 2.0 m) -> GM = 0.5 + 1.333333 - 2.0 = -0.166667 m
    const unstableMass = computeMassProperties([
      {
        id: 'b',
        name: 'Top-Heavy Box',
        category: 'hull',
        massKg: targetMass,
        position: vec3(0, 0, 1.0),
        size: vec3(10, 4, 2),
        enabled: true,
      },
    ]);
    const unstableStab = computeStabilityCurve(box, unstableMass, 40, 10);
    expect(unstableStab.gmMeters).toBeCloseTo(-0.166667, 2);
  });

  it('produces realistic stability across Frigate, Full-Keel Cutter, and Fin-Keel Sloop presets', () => {
    const presets = createVesselPresets();
    const summaries = new Map<string, ReturnType<typeof computeStabilityCurve>>();

    for (const p of presets) {
      const mp = computeMassProperties(p.defaultMassItems);
      const s = computeStabilityCurve(p.mesh, mp, 160, 10);
      summaries.set(p.id, s);

      expect(s.gmMeters, `${p.id} positive GM`).toBeGreaterThan(0.3);
      expect(s.maxGZ, `${p.id} positive max GZ`).toBeGreaterThan(0.2);
      // Vessel should float reasonably near its design waterline z=0
      expect(Math.abs(s.equilibriumZ), `${p.id} floats near design WL`).toBeLessThan(1.0);
    }

    // Modern fin-keel sloop with deep lead bulb has higher vanishing stability angle than frigate
    const frigate = summaries.get('frigate')!;
    const sloop = summaries.get('sloop')!;
    expect(sloop.vanishingAngleDeg).toBeGreaterThan(frigate.vanishingAngleDeg);
  });

  it('responds physically to unloading port cannons (lists to starboard) and adding upper deck weight', () => {
    const frigate = createVesselPresets().find((p) => p.id === 'frigate')!;
    const baseMass = computeMassProperties(frigate.defaultMassItems);
    const baseStab = computeStabilityCurve(frigate.mesh, baseMass, 110, 10);

    // Add 60 tonnes of extra upper-deck cannons -> lowers GM and deepens draft
    const overloadedItems: MassItem[] = [
      ...frigate.defaultMassItems,
      {
        id: 'extra_guns',
        name: 'Upper Deck Heavy Guns',
        category: 'cannons',
        massKg: 60000,
        position: vec3(0, 0, 3.2),
        size: vec3(20, 6, 1.2),
        enabled: true,
      },
    ];
    const overloadedMass = computeMassProperties(overloadedItems);
    const overloadedStab = computeStabilityCurve(frigate.mesh, overloadedMass, 110, 10);
    expect(overloadedStab.gmMeters).toBeLessThan(baseStab.gmMeters);
    expect(overloadedStab.equilibriumZ).toBeLessThan(baseStab.equilibriumZ);

    // Disable port broadside cannons -> ship must heel to starboard (roll > 0) in 6-DOF sim
    const asymmetricItems = frigate.defaultMassItems.map((m) =>
      m.id === 'cannons_port' ? { ...m, enabled: false } : m,
    );
    const asymMass = computeMassProperties(asymmetricItems);
    const state = createRigidBodyState(vec3(0, 0, 0), quatIdentity(), asymMass);
    const damping = defaultHydroDamping(true);
    const dt = 0.02;
    for (let i = 0; i < 400; i++) {
      const h = computeHydrostaticsCPU(frigate.mesh, state, asymMass, CALM_SEA, i * dt, damping);
      const netF = v3Add(h.forceWorld, gravityForce(asymMass));
      stepRigidBody(state, asymMass, netF, h.torqueWorld, dt);
    }
    const { roll } = quatToEulerZYX(state.quat);
    // Starboard cannons remain on -Y -> ship lists to starboard (positive roll > 0)
    expect((roll * 180) / Math.PI).toBeGreaterThan(2.0);
  });
});
