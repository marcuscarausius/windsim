import { describe, expect, it } from 'vitest';
import { quatFromEulerZYX } from '../src/math/quat';
import { vec3 } from '../src/math/vec3';
import { MassItem, computeMassProperties } from '../src/physics/mass';
import {
  createRigidBodyState,
  getHullOriginWorld,
  remapStateForNewMassProps,
} from '../src/physics/rigidBody';

describe('Mass properties and inertia tensor', () => {
  it('computes exact cuboid inertia for a single centered box', () => {
    const items: MassItem[] = [
      {
        id: 'box',
        name: 'Box',
        category: 'hull',
        massKg: 1200,
        position: vec3(1, -2, 3),
        size: vec3(4, 2, 6),
        enabled: true,
      },
    ];
    const mp = computeMassProperties(items);
    expect(mp.totalMassKg).toBeCloseTo(1200, 6);
    expect(mp.cgLocal.x).toBeCloseTo(1, 6);
    expect(mp.cgLocal.y).toBeCloseTo(-2, 6);
    expect(mp.cgLocal.z).toBeCloseTo(3, 6);
    // Ixx = m*(ly^2 + lz^2)/12 = 1200*(4 + 36)/12 = 4000
    expect(mp.inertiaBody[0]).toBeCloseTo(4000, 4);
    // Iyy = m*(lx^2 + lz^2)/12 = 1200*(16 + 36)/12 = 5200
    expect(mp.inertiaBody[4]).toBeCloseTo(5200, 4);
    // Izz = m*(lx^2 + ly^2)/12 = 1200*(16 + 4)/12 = 2000
    expect(mp.inertiaBody[8]).toBeCloseTo(2000, 4);
  });

  it('applies the parallel-axis theorem for separated masses', () => {
    const items: MassItem[] = [
      {
        id: 'a',
        name: 'Port Cannons',
        category: 'cannons',
        massKg: 1000,
        position: vec3(0, 3, 0),
        size: vec3(0.05, 0.05, 0.05),
        enabled: true,
      },
      {
        id: 'b',
        name: 'Starboard Cannons',
        category: 'cannons',
        massKg: 1000,
        position: vec3(0, -3, 0),
        size: vec3(0.05, 0.05, 0.05),
        enabled: true,
      },
    ];
    const mp = computeMassProperties(items);
    expect(mp.cgLocal.y).toBeCloseTo(0, 6);
    // Each mass at |ry|=3 contributes m*ry^2 = 9000 -> total Ixx ~ 18000
    expect(mp.inertiaBody[0]).toBeCloseTo(18000, -1);
    expect(mp.inertiaBody[8]).toBeCloseTo(18000, -1);
  });

  it('keeps hull world origin stationary when cargo mass changes', () => {
    const baseItems: MassItem[] = [
      {
        id: 'hull',
        name: 'Hull',
        category: 'hull',
        massKg: 5000,
        position: vec3(0, 0, 0),
        size: vec3(10, 3, 2),
        enabled: true,
      },
    ];
    const oldMass = computeMassProperties(baseItems);
    const q = quatFromEulerZYX(0.2, -0.05, 0.4);
    const state = createRigidBodyState(vec3(2, -1, 0.3), q, oldMass);
    const hullBefore = getHullOriginWorld(state, oldMass);

    const newMass = computeMassProperties([
      ...baseItems,
      {
        id: 'cargo',
        name: 'Heavy Cargo',
        category: 'cargo',
        massKg: 2500,
        position: vec3(3, 1, -0.5),
        size: vec3(2, 1, 1),
        enabled: true,
      },
    ]);
    remapStateForNewMassProps(state, oldMass, newMass);
    const hullAfter = getHullOriginWorld(state, newMass);

    expect(hullAfter.x).toBeCloseTo(hullBefore.x, 5);
    expect(hullAfter.y).toBeCloseTo(hullBefore.y, 5);
    expect(hullAfter.z).toBeCloseTo(hullBefore.z, 5);
  });
});
