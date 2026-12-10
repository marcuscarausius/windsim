import { describe, expect, it } from 'vitest';
import { createVesselPresets, generateNaca0012FoilMesh } from '../src/geometry/hullPresets';
import {
  HullMesh,
  applyRudderDeflection,
  buildHullMesh,
  validateWatertightMesh,
} from '../src/geometry/mesh';
import { quatIdentity } from '../src/math/quat';
import { vec3 } from '../src/math/vec3';
import { computeMassProperties } from '../src/physics/mass';
import { PanelHydroCPU, defaultPanelHydroConfig } from '../src/physics/panelHydroCpu';
import { SEAWATER_DENSITY, createRigidBodyState } from '../src/physics/rigidBody';

/**
 * Generate a watertight geodesic icosphere of radius R for analytical potential-flow Cp validation.
 */
function generateIcosphere(radius = 1.0, subdivisions = 2): HullMesh {
  const t = (1 + Math.sqrt(5)) / 2;
  const verts: [number, number, number][] = [
    [-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0],
    [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t],
    [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1],
  ].map(([x, y, z]) => {
    const l = Math.hypot(x, y, z);
    return [(x / l) * radius, (y / l) * radius, (z / l) * radius] as [number, number, number];
  });

  let tris: [number, number, number][] = [
    [0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11],
    [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
    [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9],
    [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1],
  ];

  for (let sub = 0; sub < subdivisions; sub++) {
    const midCache = new Map<string, number>();
    const getMid = (a: number, b: number): number => {
      const key = a < b ? `${a}_${b}` : `${b}_${a}`;
      const existing = midCache.get(key);
      if (existing !== undefined) return existing;
      const va = verts[a], vb = verts[b];
      const mx = 0.5 * (va[0] + vb[0]);
      const my = 0.5 * (va[1] + vb[1]);
      const mz = 0.5 * (va[2] + vb[2]);
      const l = Math.hypot(mx, my, mz);
      const idx = verts.length;
      verts.push([(mx / l) * radius, (my / l) * radius, (mz / l) * radius]);
      midCache.set(key, idx);
      return idx;
    };

    const nextTris: [number, number, number][] = [];
    for (const [a, b, c] of tris) {
      const ab = getMid(a, b);
      const bc = getMid(b, c);
      const ca = getMid(c, a);
      nextTris.push([a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca]);
    }
    tris = nextTris;
  }

  const positions = new Float32Array(verts.length * 3);
  for (let i = 0; i < verts.length; i++) {
    positions[i * 3] = verts[i][0];
    positions[i * 3 + 1] = verts[i][1];
    positions[i * 3 + 2] = verts[i][2];
  }
  const indices = new Uint32Array(tris.length * 3);
  for (let i = 0; i < tris.length; i++) {
    indices[i * 3] = tris[i][0];
    indices[i * 3 + 1] = tris[i][1];
    indices[i * 3 + 2] = tris[i][2];
  }
  return buildHullMesh(positions, indices);
}

describe('3D Source-Doublet Panel Method & Sharp-Edge Separation', () => {
  it('reproduces analytical potential-flow Cp = 1 - 9/4 sin^2(theta) on a 3D sphere', () => {
    const sphere = generateIcosphere(1.0, 2); // 320 triangles
    expect(validateWatertightMesh(sphere).watertight).toBe(true);

    const massProps = computeMassProperties([
      {
        id: 's',
        name: 'Sphere',
        category: 'hull',
        massKg: 4000,
        position: vec3(0, 0, 0),
        size: vec3(2, 2, 2),
        enabled: true,
      },
    ]);
    const state = createRigidBodyState(vec3(0, 0, -5), quatIdentity(), massProps);
    state.velCG = vec3(4.0, 0, 0);

    const cfg = defaultPanelHydroConfig(false);
    cfg.solverIterations = 30;
    cfg.enableSharpEdgeSeparation = false;
    const solver = new PanelHydroCPU();
    const res = solver.solve(sphere, state, massProps, cfg, 2.0);

    // Inspect equatorial triangles (|x| < 0.25) -> exact analytical Cp = -1.25
    // and nose/tail triangles (|x| > 0.85) -> exact analytical Cp -> +1.0
    let eqSum = 0, eqCnt = 0;
    let noseSum = 0, noseCnt = 0;
    for (let t = 0; t < sphere.triangleCount; t++) {
      const i0 = sphere.indices[t * 3];
      const i1 = sphere.indices[t * 3 + 1];
      const i2 = sphere.indices[t * 3 + 2];
      const cx = (sphere.positions[i0 * 3] + sphere.positions[i1 * 3] + sphere.positions[i2 * 3]) / 3;
      if (Math.abs(cx) < 0.25) {
        eqSum += res.triCp[t];
        eqCnt++;
      } else if (Math.abs(cx) > 0.85) {
        noseSum += res.triCp[t];
        noseCnt++;
      }
    }

    const eqCp = eqSum / eqCnt;
    const noseCp = noseSum / noseCnt;

    // Exact analytical sphere equator Cp = -1.25 (averaged over |x|<0.25 gives ~-1.20)
    expect(eqCp).toBeGreaterThan(-1.35);
    expect(eqCp).toBeLessThan(-1.05);
    // Exact analytical nose/tail cap averaged over |x|>0.85 is 0.676
    expect(noseCp).toBeGreaterThan(0.62);
    expect(noseCp).toBeLessThan(0.80);
    // Symmetric sphere in steady potential flow has near-zero net force (d'Alembert)
    const qArea = 0.5 * SEAWATER_DENSITY * 16 * Math.PI;
    expect(Math.abs(res.forceWorld.x) / qArea).toBeLessThan(0.05);
    expect(Math.abs(res.forceWorld.y) / qArea).toBeLessThan(0.05);
  });

  it('matches finite-span lifting-line lift slope on a vertical NACA 0012 hydrofoil with waterplane mirror', () => {
    // Chord = 1.0 m, Span = 2.0 m right under free surface -> mirror doubles AR_eff = 4.0
    // Prandtl lifting-line: CL(alpha) ~ 2*pi*alpha / (1 + 2/AR_eff) = 4.19 * alpha
    const foil = generateNaca0012FoilMesh(1.0, 2.0, -0.01);
    expect(validateWatertightMesh(foil).watertight).toBe(true);

    const massProps = computeMassProperties([
      {
        id: 'f',
        name: 'Foil',
        category: 'hull',
        massKg: 500,
        position: vec3(0, 0, -1),
        size: vec3(1, 0.12, 2),
        enabled: true,
      },
    ]);
    const cfg = defaultPanelHydroConfig(true);
    cfg.solverIterations = 36;
    cfg.enableSharpEdgeSeparation = false;

    const evalCL = (alphaDeg: number): { cl: number; cd: number; kuttaCount: number } => {
      const U = 5.0;
      const rad = (alphaDeg * Math.PI) / 180;
      const state = createRigidBodyState(vec3(0, 0, 0), quatIdentity(), massProps);
      // Hull moves forward (+X) and slips slightly to port (+Y) -> water approaches from forward-port -> lift to starboard (-Y)
      state.velCG = vec3(U * Math.cos(rad), U * Math.sin(rad), 0);

      const solver = new PanelHydroCPU();
      const res = solver.solve(foil, state, massProps, cfg, 2.0);
      const qS = 0.5 * SEAWATER_DENSITY * U * U * (1.0 * 2.0);
      // Lift perpendicular to velocity opposing port leeway
      const lift = -res.forceWorld.y * Math.cos(rad) + res.forceWorld.x * Math.sin(rad);
      const drag = -res.forceWorld.x * Math.cos(rad) - res.forceWorld.y * Math.sin(rad);
      return { cl: lift / qS, cd: drag / qS, kuttaCount: res.kuttaEdges.length };
    };

    const r0 = evalCL(0);
    const r3 = evalCL(3);
    const r6 = evalCL(6);

    // Kutta trailing edges automatically detected on the NACA 0012 trailing edge!
    expect(r6.kuttaCount).toBeGreaterThanOrEqual(6);
    // Symmetric foil at 0 deg has zero lift
    expect(Math.abs(r0.cl)).toBeLessThan(0.02);
    // At 6 deg: theoretical CL ~ 4.19 * 0.1047 = 0.439
    expect(r6.cl).toBeGreaterThan(0.28);
    expect(r6.cl).toBeLessThan(0.60);
    // Linear lift slope between 3 deg and 6 deg
    expect(r6.cl / r3.cl).toBeGreaterThan(1.85);
    expect(r6.cl / r3.cl).toBeLessThan(2.15);
    // Positive induced drag at 6 deg
    expect(r6.cd).toBeGreaterThan(0.005);
  });

  it('generates genuine hydrodynamic yaw torque when articulating the 3D rudder mesh', () => {
    const sloop = createVesselPresets().find((p) => p.id === 'sloop')!;
    const massProps = computeMassProperties(sloop.defaultMassItems);
    const state = createRigidBodyState(vec3(0, 0, 0), quatIdentity(), massProps);
    state.velCG = vec3(4.5, 0, 0);

    const cfg = defaultPanelHydroConfig(true);
    cfg.solverIterations = 24;

    const evalRudder = (deg: number) => {
      applyRudderDeflection(sloop.basePositions, sloop.mesh, sloop.rudder, (deg * Math.PI) / 180);
      const solver = new PanelHydroCPU();
      return solver.solve(sloop.mesh, state, massProps, cfg, sloop.dimensions.length);
    };

    const r0 = evalRudder(0);
    const rPort = evalRudder(15); // +15 deg -> TE swings port -> stern pushed starboard -> bow turns PORT (+tauZ!)
    const rStbd = evalRudder(-15);

    // Restore base mesh
    applyRudderDeflection(sloop.basePositions, sloop.mesh, sloop.rudder, 0);

    expect(Math.abs(r0.torqueWorld.z)).toBeLessThan(500);
    expect(rPort.torqueWorld.z).toBeGreaterThan(3000);
    expect(rStbd.torqueWorld.z).toBeLessThan(-3000);
    expect(rPort.torqueWorld.z).toBeCloseTo(-rStbd.torqueWorld.z, -2);
  });

  it('distinguishes Fin-Keel Sloop, Full-Keel Cutter, and Bar-Keel Frigate leeway physics', () => {
    const presets = createVesselPresets();
    const cfg = defaultPanelHydroConfig(true);
    cfg.solverIterations = 22;

    const evalLeeway = (id: string) => {
      const p = presets.find((x) => x.id === id)!;
      const mp = computeMassProperties(p.defaultMassItems);
      const U = 0.30 * Math.sqrt(9.80665 * p.dimensions.length);
      const beta = (8 * Math.PI) / 180;
      const state = createRigidBodyState(vec3(0, 0, 0), quatIdentity(), mp);
      state.velCG = vec3(U * Math.cos(beta), U * Math.sin(beta), 0);

      const solver = new PanelHydroCPU();
      const res = solver.solve(p.mesh, state, mp, cfg, p.dimensions.length);
      const q = 0.5 * SEAWATER_DENSITY * U * U;
      const latAreaRef = p.dimensions.length * p.dimensions.draftTotal;
      return {
        sideForce: -res.forceWorld.y,
        potSide: -res.potentialForceWorld.y,
        sepSide: -res.separationForceWorld.y,
        cSide: -res.forceWorld.y / (q * latAreaRef),
        kuttaCount: res.kuttaEdges.length,
        clrLocalX: res.clrLocalX,
      };
    };

    const frigate = evalLeeway('frigate');
    const cutter = evalLeeway('cutter');
    const sloop = evalLeeway('sloop');

    // All three vessels generate strong restoring side force opposing port leeway
    expect(frigate.sideForce).toBeGreaterThan(20000);
    expect(cutter.sideForce).toBeGreaterThan(1500);
    expect(sloop.sideForce).toBeGreaterThan(2000);

    // All three automatically detect trailing edges (rudder/sternpost/fin keel)
    expect(frigate.kuttaCount).toBeGreaterThan(0);
    expect(cutter.kuttaCount).toBeGreaterThan(0);
    expect(sloop.kuttaCount).toBeGreaterThan(10); // Fin keel + spade rudder!

    // Sharp timber bar keel on Age-of-Sail Frigate produces substantial cross-flow separation leeway resistance
    expect(frigate.sepSide).toBeGreaterThan(5000);

    // Modern Fin-Keel Sloop generates stronger potential-flow lift efficiency than the Age-of-Sail Frigate
    const sloopPotCoeff = sloop.potSide / (sloop.sideForce + 1e-6);
    const frigatePotCoeff = frigate.potSide / (frigate.sideForce + 1e-6);
    expect(sloopPotCoeff).toBeGreaterThan(frigatePotCoeff);
  });
});
