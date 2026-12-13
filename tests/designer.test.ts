import { describe, expect, it } from 'vitest';
import {
  buildBlueprintMassItems,
  buildHullAssemblyFromBlueprint,
} from '../src/designer/hullBuilder';
import {
  buildRigFromBlueprint,
  computeBlueprintAutoTrim,
  createDefaultMastForHull,
  createDefaultSailForMast,
  createInitialBlueprintTrim,
} from '../src/designer/rigBuilder';
import { STARTER_TEMPLATES, createStarterBlueprint } from '../src/designer/starterTemplates';
import { HullFamily, MultihullLayout } from '../src/designer/vesselBlueprint';
import { applyRuddersDeflection } from '../src/geometry/mesh';
import { SailKind, buildSailMesh } from '../src/geometry/sailplan';
import { quatIdentity } from '../src/math/quat';
import { v3Len, vec3 } from '../src/math/vec3';
import { AeroVlmCPU, defaultAeroVlmConfig, defaultWindConfig } from '../src/physics/aeroVlmCpu';
import { computeMassProperties } from '../src/physics/mass';
import { PanelHydroCPU, defaultPanelHydroConfig } from '../src/physics/panelHydroCpu';
import { createRigidBodyState } from '../src/physics/rigidBody';
import { SailClothCPU, defaultSailClothConfig } from '../src/physics/sailClothCpu';
import { computeStabilityCurve } from '../src/physics/stability';

const KNOTS_TO_MS = 0.514444;

describe('WindSim Shipyard Vessel Designer (Parametric Hulls, 8 Sail Types, Trim Groups & Budgets)', () => {
  it('builds watertight, positively stable vessels across all starter templates and hull families', () => {
    for (const entry of STARTER_TEMPLATES) {
      const bp = entry.create();
      const hull = buildHullAssemblyFromBlueprint(bp);
      expect(hull.validation.watertight, `${entry.id} watertight`).toBe(true);
      expect(hull.validation.openEdgeCount, `${entry.id} open edges`).toBe(0);
      expect(hull.validation.nonManifoldEdgeCount, `${entry.id} non-manifold edges`).toBe(0);
      expect(hull.validation.degenerateTriCount, `${entry.id} degenerate tris`).toBe(0);
      expect(hull.validation.signedVolume, `${entry.id} volume`).toBeGreaterThan(5);

      const rig = buildRigFromBlueprint(bp, hull.sampler, hull.mesh.triangleCount);
      expect(rig.budget.vlmPanels, `${entry.id} VLM cap`).toBeLessThanOrEqual(256);
      expect(rig.budget.clothVerts, `${entry.id} cloth verts cap`).toBeLessThanOrEqual(1280);
      expect(rig.budget.cables, `${entry.id} cables cap`).toBeLessThanOrEqual(64);
      expect(rig.budget.capsules, `${entry.id} capsules cap`).toBeLessThanOrEqual(32);

      const { massItems } = buildBlueprintMassItems(bp, hull, rig.rigMass);
      const mp = computeMassProperties(massItems);
      const stab = computeStabilityCurve(hull.mesh, mp, 140, 10);
      expect(stab.gmMeters, `${entry.id} positive GM`).toBeGreaterThan(0.8);
      expect(stab.vanishingAngleDeg, `${entry.id} seaworthy AVS`).toBeGreaterThan(85);
    }

    // Explicit matrix across all 3 hull families x 3 multihull layouts
    const families: HullFamily[] = ['classic', 'wigley', 'hardChine'];
    const layouts: MultihullLayout[] = ['monohull', 'catamaran', 'trimaran'];
    for (const family of families) {
      for (const layout of layouts) {
        const bp = createStarterBlueprint('blank_hull');
        bp.hull.family = family;
        bp.hull.layout = layout;
        if (layout === 'catamaran') {
          bp.hull.beam = 1.6;
          bp.hull.hullSpacing = 6.2;
          bp.keel.type = 'twinFin';
          bp.rudder.type = 'spade';
        } else if (layout === 'trimaran') {
          bp.keel.type = 'fin';
          bp.rudder.type = 'transom';
        } else {
          bp.keel.type = family === 'classic' ? 'bar' : 'fin';
        }
        const hull = buildHullAssemblyFromBlueprint(bp);
        expect(hull.validation.watertight, `${family}/${layout} watertight`).toBe(true);
        expect(hull.validation.degenerateTriCount, `${family}/${layout} degenerate`).toBe(0);
        expect(hull.mesh.triangleCount, `${family}/${layout} tri budget`).toBeLessThanOrEqual(4096);
      }
    }
  });

  it('articulates twin catamaran rudders symmetrically with genuine 3D BEM yaw torque (A3 + A4)', () => {
    const bp = createStarterBlueprint('biplane_catamaran');
    const hull = buildHullAssemblyFromBlueprint(bp);
    expect(hull.rudders.length).toBe(2);
    expect(Math.abs((hull.rudders[0].hingeY ?? 0) + (hull.rudders[1].hingeY ?? 0))).toBeLessThan(1e-4);

    const rig = buildRigFromBlueprint(bp, hull.sampler, hull.mesh.triangleCount);
    const { massItems } = buildBlueprintMassItems(bp, hull, rig.rigMass);
    const mp = computeMassProperties(massItems);
    const stab = computeStabilityCurve(hull.mesh, mp, 90, 15);
    const pCfg = defaultPanelHydroConfig(true);
    pCfg.solverIterations = 16;

    const evalYawTorque = (rudDeg: number): number => {
      applyRuddersDeflection(hull.basePositions, hull.mesh, hull.rudders, (rudDeg * Math.PI) / 180);
      const st = createRigidBodyState(vec3(0, 0, stab.equilibriumZ), quatIdentity(), mp);
      st.velCG = vec3(5.0, 0, 0);
      const res = new PanelHydroCPU().solve(hull.mesh, st, mp, pCfg, hull.sampler.length);
      return res.torqueWorld.z;
    };

    const tzZero = evalYawTorque(0);
    const tzPort = evalYawTorque(15);
    const tzStbd = evalYawTorque(-15);

    expect(Math.abs(tzZero)).toBeLessThan(800);
    expect(tzPort).toBeGreaterThan(2000);
    expect(tzStbd).toBeLessThan(-2000);
    expect(Math.abs(tzPort + tzStbd) / Math.max(1, Math.abs(tzPort))).toBeLessThan(0.06);
  });

  it('simulates all 8 custom sail archetypes stably under coupled UVLM + XPBD Cloth FSI (A12)', () => {
    const allKinds: SailKind[] = ['square', 'main', 'gaff', 'jib', 'lateen', 'sprit', 'junk', 'spinnaker'];
    const aCfg = defaultAeroVlmConfig(true);
    const cCfg = defaultSailClothConfig();

    for (const kind of allKinds) {
      const bp = createStarterBlueprint('blank_hull');
      bp.bowsprit.enabled = true;
      const mast = createDefaultMastForHull(bp, 0);
      bp.masts.push(mast);
      const sail = createDefaultSailForMast(bp, kind, mast, 0);
      bp.sails.push(sail);

      const hull = buildHullAssemblyFromBlueprint(bp);
      const rig = buildRigFromBlueprint(bp, hull.sampler, hull.mesh.triangleCount);
      const { massItems } = buildBlueprintMassItems(bp, hull, rig.rigMass);
      const mp = computeMassProperties(massItems);

      // Broad reach (125 deg) for downwind square/spinnaker, beam reach (90 deg) for fore-and-aft
      const windDeg = kind === 'square' || kind === 'spinnaker' ? 125 : 90;
      const trim = computeBlueprintAutoTrim(bp, (windDeg * Math.PI) / 180, 0);
      const mesh = buildSailMesh(rig.sailPlan, trim, 2);
      expect(mesh.totalArea, `${kind} positive sail area`).toBeGreaterThan(5);

      const cloth = new SailClothCPU();
      cloth.initFromMesh(mesh);
      const aero = new AeroVlmCPU();
      const state = createRigidBodyState(vec3(0, 0, 0), quatIdentity(), mp);
      state.velCG = vec3(3.0, 0, 0);
      const wind = defaultWindConfig(18 * KNOTS_TO_MS, windDeg);

      let lastCloth = cloth.step(rig.sailPlan, trim, mesh, state, null, 0.016, cCfg);
      let lastAero = aero.solve(mesh, state, mp, wind, aCfg, 0.016);
      for (let k = 0; k < 18; k++) {
        lastAero = aero.solve(mesh, state, mp, wind, aCfg, 0.016);
        lastCloth = cloth.step(rig.sailPlan, trim, mesh, state, lastAero.panelForces, 0.016, cCfg);
      }

      expect(lastCloth.allFinite, `${kind} cloth finite`).toBe(true);
      expect(lastCloth.maxClothSpeed, `${kind} bounded cloth speed`).toBeLessThan(20);
      expect(v3Len(lastAero.sailForceWorld), `${kind} generates aero force`).toBeGreaterThan(400);
      expect(lastAero.sailForceWorld.x, `${kind} generates forward drive`).toBeGreaterThan(100);
    }
  });

  it('supports independent multi-group yard bracing that changes sails & yaw torque independently (A18)', () => {
    const bp = createStarterBlueprint('brig_independent_yards');
    const hull = buildHullAssemblyFromBlueprint(bp);
    const rig = buildRigFromBlueprint(bp, hull.sampler, hull.mesh.triangleCount);
    const { massItems } = buildBlueprintMassItems(bp, hull, rig.rigMass);
    const mp = computeMassProperties(massItems);

    const trimA = createInitialBlueprintTrim(bp, -30, 0);
    trimA.groupAnglesDeg = { fore_yards: 35, main_yards: 35, spanker_sheet: -35, jibs: -35 };
    const trimB = createInitialBlueprintTrim(bp, -30, 0);
    trimB.groupAnglesDeg = { fore_yards: -30, main_yards: 35, spanker_sheet: -35, jibs: -35 };

    const foreCourse = rig.sailPlan.sails.find((s) => s.id === 'fore_course')!;
    const mainCourse = rig.sailPlan.sails.find((s) => s.id === 'main_course')!;

    // Changing fore_yards moves fore_course corners while leaving main_course identical!
    const fcA = foreCourse.evalCorners(trimA);
    const fcB = foreCourse.evalCorners(trimB);
    const mcA = mainCourse.evalCorners(trimA);
    const mcB = mainCourse.evalCorners(trimB);

    expect(Math.abs(fcA.luffHead.x - fcB.luffHead.x)).toBeGreaterThan(4.0);
    expect(Math.abs(mcA.luffHead.x - mcB.luffHead.x)).toBeLessThan(1e-6);

    // Counter-bracing fore yards vs main yards produces a clear change in aerodynamic yaw torque!
    const state = createRigidBodyState(vec3(0, 0, 0), quatIdentity(), mp);
    const wind = defaultWindConfig(18 * KNOTS_TO_MS, 95);
    const aCfg = defaultAeroVlmConfig(true);
    const resA = new AeroVlmCPU().solve(buildSailMesh(rig.sailPlan, trimA, 1), state, mp, wind, aCfg, 0);
    const resB = new AeroVlmCPU().solve(buildSailMesh(rig.sailPlan, trimB, 1), state, mp, wind, aCfg, 0);
    expect(Math.abs(resA.torqueWorld.z - resB.torqueWorld.z)).toBeGreaterThan(15000);
  });

  it('auto-allocates GPU panel & cloth vertex budgets cleanly for large multi-mast ships (A21) and scales rig mass honestly (A19)', () => {
    // 1. Stress test 16-sail 4-masted super-rig budget allocator
    const bp = createStarterBlueprint('brig_independent_yards');
    bp.hull.length = 42;
    bp.hull.beam = 10.5;
    bp.masts.push(createDefaultMastForHull(bp, 2), createDefaultMastForHull(bp, 3));
    for (let mIdx = 0; mIdx < bp.masts.length; mIdx++) {
      const m = bp.masts[mIdx];
      for (let tier = 0; tier < 3; tier++) {
        const sq = createDefaultSailForMast(bp, 'square', m, bp.sails.length);
        sq.zFootFrac = 0.14 + tier * 0.25;
        sq.zHeadFrac = sq.zFootFrac + 0.22;
        bp.sails.push(sq);
      }
    }
    expect(bp.sails.length).toBeGreaterThanOrEqual(16);

    const hull = buildHullAssemblyFromBlueprint(bp);
    const rig = buildRigFromBlueprint(bp, hull.sampler, hull.mesh.triangleCount);
    expect(rig.budget.vlmPanels).toBeLessThanOrEqual(256);
    expect(rig.budget.clothVerts).toBeLessThanOrEqual(1280);
    expect(rig.budget.wakeRings).toBeLessThanOrEqual(384);
    expect(rig.budget.packedVec4).toBeLessThanOrEqual(16384);

    // 2. Honest geometry-derived rig mass & GM stability penalty (A19)
    const sloopShort = createStarterBlueprint('sloop_modern');
    sloopShort.mass.autoBallast = false;
    sloopShort.mass.ballastKg = 3000;
    const hShort = buildHullAssemblyFromBlueprint(sloopShort);
    const rShort = buildRigFromBlueprint(sloopShort, hShort.sampler, hShort.mesh.triangleCount);
    const mpShort = computeMassProperties(buildBlueprintMassItems(sloopShort, hShort, rShort.rigMass).massItems);
    const stabShort = computeStabilityCurve(hShort.mesh, mpShort, 120, 10);

    const sloopTall = createStarterBlueprint('sloop_modern');
    sloopTall.mass.autoBallast = false;
    sloopTall.mass.ballastKg = 3000;
    sloopTall.masts[0].height = 34;
    sloopTall.masts[0].baseRadius = 0.26;
    const hTall = buildHullAssemblyFromBlueprint(sloopTall);
    const rTall = buildRigFromBlueprint(sloopTall, hTall.sampler, hTall.mesh.triangleCount);
    const mpTall = computeMassProperties(buildBlueprintMassItems(sloopTall, hTall, rTall.rigMass).massItems);
    const stabTall = computeStabilityCurve(hTall.mesh, mpTall, 120, 10);

    expect(rTall.rigMass.totalRigMassKg).toBeGreaterThan(rShort.rigMass.totalRigMassKg * 4);
    expect(mpTall.cgLocal.z).toBeGreaterThan(mpShort.cgLocal.z + 0.5);
    expect(stabTall.gmMeters).toBeLessThan(stabShort.gmMeters - 0.5);
  });
});
