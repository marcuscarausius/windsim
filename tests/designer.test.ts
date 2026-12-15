import { describe, expect, it } from 'vitest';
import {
  buildBlueprintMassItems,
  buildHullAssemblyFromBlueprint,
} from '../src/designer/hullBuilder';
import {
  buildRigFromBlueprint,
  computeBlueprintAutoTrim,
  createComposableSailPreset,
  createDefaultMastForHull,
  createDefaultSailForMast,
  createInitialBlueprintTrim,
  getActiveTrimGroups,
} from '../src/designer/rigBuilder';
import { STARTER_TEMPLATES, createStarterBlueprint } from '../src/designer/starterTemplates';
import { HullFamily, MultihullLayout } from '../src/designer/vesselBlueprint';
import { applyRuddersDeflection } from '../src/geometry/mesh';
import { SailKind, buildSailMesh, createSailPlanForRig } from '../src/geometry/sailplan';
import { quatIdentity } from '../src/math/quat';
import { v3Len, v3Sub, vec3 } from '../src/math/vec3';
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

  it('keeps jib, spinnaker, lateen, junk, gaff, and sprit rigging continuous at 0° on both tacks', () => {
    // 1. Custom Ship Designer jib & spinnaker: 0° must preserve leeward sheet side via camberSign
    for (const kind of ['jib', 'spinnaker'] as const) {
      const bp = createStarterBlueprint('blank_hull');
      bp.bowsprit.enabled = true;
      const mast = createDefaultMastForHull(bp, 0);
      bp.masts.push(mast);
      const sailBp = createDefaultSailForMast(bp, kind, mast, 0);
      bp.sails.push(sailBp);

      const hull = buildHullAssemblyFromBlueprint(bp);
      const rig = buildRigFromBlueprint(bp, hull.sampler, hull.mesh.triangleCount);
      const spec = rig.sailPlan.sails[0];

      // Wind from Port -> Starboard leeward (camberSign = -1): -1° and 0° (and -0) must both keep stbd sheet active!
      const trimStbd1 = createInitialBlueprintTrim(bp, -1, 0);
      trimStbd1.camberSign = -1;
      const trimStbd0 = createInitialBlueprintTrim(bp, -0, 0);
      trimStbd0.camberSign = -1;
      const rigStbd1 = spec.evalRigging!(trimStbd1);
      const rigStbd0 = spec.evalRigging!(trimStbd0);
      expect(rigStbd1.cables[1].restLen, `${kind} stbd -1° active`).toBeLessThan(rigStbd1.cables[0].restLen);
      expect(rigStbd0.cables[1].restLen, `${kind} stbd 0° stays active`).toBeLessThan(rigStbd0.cables[0].restLen);
      expect(Math.abs(rigStbd0.cables[1].restLen - rigStbd1.cables[1].restLen)).toBeLessThan(1e-4);

      // Wind from Starboard -> Port leeward (camberSign = +1): +1° and 0° must both keep port sheet active!
      const trimPort1 = createInitialBlueprintTrim(bp, 1, 0);
      trimPort1.camberSign = 1;
      const trimPort0 = createInitialBlueprintTrim(bp, 0, 0);
      trimPort0.camberSign = 1;
      const rigPort1 = spec.evalRigging!(trimPort1);
      const rigPort0 = spec.evalRigging!(trimPort0);
      expect(rigPort1.cables[0].restLen, `${kind} port +1° active`).toBeLessThan(rigPort1.cables[1].restLen);
      expect(rigPort0.cables[0].restLen, `${kind} port 0° stays active`).toBeLessThan(rigPort0.cables[1].restLen);
      expect(Math.abs(rigPort0.cables[0].restLen - rigPort1.cables[0].restLen)).toBeLessThan(1e-4);
    }

    // 2. Built-in sloop jib in sailplan.ts: same 0° continuity on starboard-leeward tack
    const sloopPlan = createSailPlanForRig('sloop');
    const sloopJib = sloopPlan.sails.find((s) => s.kind === 'jib')!;
    const sRig1 = sloopJib.evalRigging!({ yardBraceDeg: 0, mainSheetDeg: -10, jibSheetDeg: -1, reefFrac: 0, camberSign: -1 });
    const sRig0 = sloopJib.evalRigging!({ yardBraceDeg: 0, mainSheetDeg: -10, jibSheetDeg: 0, reefFrac: 0, camberSign: -1 });
    expect(sRig0.cables[1].restLen).toBeLessThan(sRig0.cables[0].restLen);
    expect(Math.abs(sRig0.cables[1].restLen - sRig1.cables[1].restLen)).toBeLessThan(1e-4);

    // 3. Lateen, junk, gaff, and sprit corners must not jump across the mast at 0° on either tack
    for (const kind of ['lateen', 'junk', 'gaff', 'sprit'] as const) {
      const bp = createStarterBlueprint('blank_hull');
      const mast = createDefaultMastForHull(bp, 0);
      bp.masts.push(mast);
      const sailBp = createDefaultSailForMast(bp, kind, mast, 0);
      bp.sails.push(sailBp);

      const hull = buildHullAssemblyFromBlueprint(bp);
      const rig = buildRigFromBlueprint(bp, hull.sampler, hull.mesh.triangleCount);
      const spec = rig.sailPlan.sails[0];

      for (const lee of [-1, 1] as const) {
        const tSmall = createInitialBlueprintTrim(bp, lee * 0.1, 0);
        tSmall.camberSign = lee;
        const tZero = createInitialBlueprintTrim(bp, 0, 0);
        tZero.camberSign = lee;
        const cSmall = spec.evalCorners(tSmall);
        const cZero = spec.evalCorners(tZero);
        expect(Math.abs(cZero.luffHead.y - cSmall.luffHead.y), `${kind} lee=${lee} luffHead.y`).toBeLessThan(0.05);
        expect(Math.abs(cZero.leechHead.y - cSmall.leechHead.y), `${kind} lee=${lee} leechHead.y`).toBeLessThan(0.05);
      }
    }
  });

  it('preserves exact slanted-forestay / raked-mast leech isometry, designed upper twist, boom vang, and jib fairlead car physics', () => {
    const bp = createStarterBlueprint('sloop_modern');
    const hull = buildHullAssemblyFromBlueprint(bp);
    const rig = buildRigFromBlueprint(bp, hull.sampler, hull.mesh.triangleCount);
    const { massItems } = buildBlueprintMassItems(bp, hull, rig.rigMass);
    const mp = computeMassProperties(massItems);

    const mainSpec = rig.sailPlan.sails.find((s) => s.kind === 'main')!;
    const jibSpec = rig.sailPlan.sails.find((s) => s.kind === 'jib')!;

    // 1. Exact 3D luff-axis isometry: head-to-clew leech length & foot length must stay invariant across 0° -> -50° ease!
    const trim0 = createInitialBlueprintTrim(bp, 0, 0);
    trim0.camberSign = -1;
    const trim50 = createInitialBlueprintTrim(bp, -50, 0);
    trim50.camberSign = -1;

    for (const [label, sp] of [
      ['main', mainSpec],
      ['genoa', jibSpec],
    ] as const) {
      const c0 = sp.evalCorners(trim0);
      const c50 = sp.evalCorners(trim50);
      const leech0 = v3Len(v3Sub(c0.leechFoot, c0.luffHead));
      const leech50 = v3Len(v3Sub(c50.leechFoot, c50.luffHead));
      const foot0 = v3Len(v3Sub(c0.leechFoot, c0.luffFoot));
      const foot50 = v3Len(v3Sub(c50.leechFoot, c50.luffFoot));
      expect(Math.abs(leech50 - leech0), `${label} leech isometric`).toBeLessThan(1e-4);
      expect(Math.abs(foot50 - foot0), `${label} foot isometric`).toBeLessThan(1e-4);
    }

    // 2. Designed Upper Twist (twistDeg) visibly twists upper chord on Bermudan main & Genoa while keeping foot unchanged
    const bpFlat = createStarterBlueprint('sloop_modern');
    const bpTwist = createStarterBlueprint('sloop_modern');
    for (const s of bpFlat.sails) s.twistDeg = 0;
    for (const s of bpTwist.sails) s.twistDeg = 16;
    const rigFlat = buildRigFromBlueprint(bpFlat, hull.sampler, hull.mesh.triangleCount);
    const rigTwist = buildRigFromBlueprint(bpTwist, hull.sampler, hull.mesh.triangleCount);
    const tPrev = createInitialBlueprintTrim(bpFlat, -12, 0);
    tPrev.camberSign = -1;
    const mFlat = buildSailMesh(rigFlat.sailPlan, tPrev, 2);
    const mTwist = buildSailMesh(rigTwist.sailPlan, tPrev, 2);

    const chordAngleDeg = (mesh: ReturnType<typeof buildSailMesh>, sailIdx: number, ivFrac: number): number => {
      const sr = mesh.clothTopology!.sails[sailIdx];
      const iv = Math.round(sr.cNv * ivFrac);
      const stride = sr.cNu + 1;
      const iLuff = (sr.vertStart + iv * stride) * 3;
      const iLeech = (sr.vertStart + iv * stride + sr.cNu) * 3;
      const dx = mesh.positions[iLeech] - mesh.positions[iLuff];
      const dy = mesh.positions[iLeech + 1] - mesh.positions[iLuff + 1];
      return (Math.atan2(-dy, -dx) * 180) / Math.PI; // positive = leeward starboard (-Y)
    };
    // Foot angle identical at 0° vs 16° twist; upper chord (v=0.75) opens by > 8° when twistDeg=16°!
    expect(Math.abs(chordAngleDeg(mTwist, 0, 0) - chordAngleDeg(mFlat, 0, 0))).toBeLessThan(0.1);
    expect(chordAngleDeg(mTwist, 0, 0.75) - chordAngleDeg(mFlat, 0, 0.75)).toBeGreaterThan(8.0);
    expect(chordAngleDeg(mTwist, 1, 0.75) - chordAngleDeg(mFlat, 1, 0.75)).toBeGreaterThan(8.0);

    // 3. Boom Vang / Kicker: cable length invariant to boom yaw angle, and physically pulls boom down & closes twist!
    const tV0 = createInitialBlueprintTrim(bp, 0, 0);
    tV0.groupVangFrac = { main_sheet: 0.9 };
    const tV65 = createInitialBlueprintTrim(bp, -65, 0);
    tV65.groupVangFrac = { main_sheet: 0.9 };
    const vangCable0 = mainSpec.evalRigging!(tV0).cables.find((c) => c.visualBoomFrac !== undefined)!;
    const vangCable65 = mainSpec.evalRigging!(tV65).cables.find((c) => c.visualBoomFrac !== undefined)!;
    expect(vangCable0.visualBoomFrac).toBeGreaterThan(0.2);
    expect(Math.abs(vangCable65.restLen - vangCable0.restLen)).toBeLessThan(1e-5);

    const runSloopFsi = (
      mainSheetDeg: number,
      jibSheetDeg: number,
      vangFrac: number,
      jibCarFrac: number,
      windFromDeg: number,
    ) => {
      const trim = createInitialBlueprintTrim(bpFlat, -20, 0);
      trim.camberSign = -1;
      trim.groupAnglesDeg = { main_sheet: mainSheetDeg, jib_sheet: jibSheetDeg };
      trim.groupVangFrac = { main_sheet: vangFrac, jib_sheet: vangFrac };
      trim.groupJibCarFrac = { main_sheet: 0, jib_sheet: jibCarFrac };
      trim.vangFrac = vangFrac;
      trim.jibCarFrac = jibCarFrac;

      const mesh = buildSailMesh(rigFlat.sailPlan, trim, 2);
      const cloth = new SailClothCPU();
      cloth.initFromMesh(mesh);
      const aero = new AeroVlmCPU();
      const st = createRigidBodyState(vec3(0, 0, 0), quatIdentity(), mp);
      st.velCG = vec3(5.0 * KNOTS_TO_MS, 0, 0);
      const wind = defaultWindConfig(20 * KNOTS_TO_MS, windFromDeg);
      const aCfg = defaultAeroVlmConfig(true);
      const cCfg = defaultSailClothConfig();
      for (let k = 0; k < 50; k++) {
        const a = aero.solve(mesh, st, mp, wind, aCfg, 0.02);
        const c = cloth.step(rigFlat.sailPlan, trim, mesh, st, a.panelForces, 0.02, cCfg);
        expect(c.allFinite).toBe(true);
      }
      const mainSr = mesh.clothTopology!.sails[0];
      const jibSr = mesh.clothTopology!.sails[1];
      return {
        boomClewZ: mesh.positions[mainSr.vLeechFoot * 3 + 2],
        mainTwistDeg: chordAngleDeg(mesh, 0, 0.75) - chordAngleDeg(mesh, 0, 0),
        jibClewZ: mesh.positions[jibSr.vLeechFoot * 3 + 2],
        jibTwistDeg: chordAngleDeg(mesh, 1, 0.75) - chordAngleDeg(mesh, 1, 0),
      };
    };

    // Reaching at 45° mainsheet ease: hard Boom Vang (1.0) vs loose (0.0) pulls boom down & cuts upper mainsail twist!
    const vangLoose = runSloopFsi(-45, -35, 0.0, 0.0, 95);
    const vangHard = runSloopFsi(-45, -35, 1.0, 0.0, 95);
    expect(vangHard.boomClewZ, 'hard vang pulls boom lower').toBeLessThan(vangLoose.boomClewZ - 0.15);
    expect(vangHard.mainTwistDeg, 'hard vang reduces upper mainsail twist').toBeLessThan(vangLoose.mainTwistDeg - 3.0);

    // Close-hauled: Genoa Fairlead Car forward (+1) vs aft (-1) pulls clew lower & reduces upper Genoa twist!
    const carAft = runSloopFsi(-10, -10, 0.9, -1.0, 55);
    const carFwd = runSloopFsi(-10, -10, 0.9, 1.0, 55);
    expect(carFwd.jibClewZ, 'forward jib car pulls clew down').toBeLessThan(carAft.jibClewZ - 0.08);
    expect(carFwd.jibTwistDeg, 'forward jib car reduces upper Genoa twist').toBeLessThan(carAft.jibTwistDeg - 2.0);
  });

  it('compiles and stably simulates Cherubini 48 Staysail Schooner (A: boomed staysail, B: high-clew topmast staysail, C: sparless Fisherman)', () => {
    // Configuration 1 (default template): Main + Boomed Main Staysail (A) + Sparless Fisherman (C) + Genoa
    const bpAC = createStarterBlueprint('schooner_cherubini_48');
    expect(bpAC.stays?.length).toBe(3);
    const hullAC = buildHullAssemblyFromBlueprint(bpAC);
    const rigAC = buildRigFromBlueprint(bpAC, hullAC.sampler, hullAC.mesh.triangleCount);
    expect(rigAC.sailPlan.standingStays?.length).toBe(3);
    expect(rigAC.budget.vlmPanels).toBeLessThanOrEqual(256);
    expect(rigAC.budget.clothVerts).toBeLessThanOrEqual(1280);
    expect(rigAC.budget.cables).toBeLessThanOrEqual(64);

    // Verify Boomed Main Staysail (A) has a rigid boom & no gaff spar on Sparless Fisherman (C)
    const trimAC = computeBlueprintAutoTrim(bpAC, (65 * Math.PI) / 180, 0);
    const meshAC = buildSailMesh(rigAC.sailPlan, trimAC, 2);
    expect(meshAC.standingStays?.length).toBe(3);
    const topoAC = meshAC.clothTopology!;
    const stayA = topoAC.sails[1];
    const fishC = topoAC.sails[2];
    expect(stayA.kind).toBe('jib');
    expect(fishC.kind).toBe('gaff');
    // Fisherman (C) must have zero head spar track (sparless!), independent sheet & peak halyard channels,
    // and easing peak halyard changes ONLY leechHead restLen while leaving leechFoot sheet restLen untouched!
    expect(topoAC.sparTracks.some((tr) => tr.sailIndex === 2 && tr.vertIndices.length > 0)).toBe(false);
    expect(topoAC.cables.some((c) => c.sailIndex === 2 && c.corner === 'leechHead' && !c.bilateral)).toBe(true);
    expect(topoAC.cables.some((c) => c.sailIndex === 2 && c.corner === 'leechFoot' && !c.bilateral)).toBe(true);
    const activeIds = getActiveTrimGroups(bpAC).map((g) => g.id);
    expect(activeIds).toContain('fisherman_sheet');
    expect(activeIds).toContain('fisherman_halyard');
    const fishSpec = rigAC.sailPlan.sails[2];
    const trimBase = {
      ...trimAC,
      groupAnglesDeg: { ...trimAC.groupAnglesDeg, fisherman_sheet: -15, fisherman_halyard: -15 },
    };
    const trimEasedPeak = {
      ...trimAC,
      groupAnglesDeg: { ...trimAC.groupAnglesDeg, fisherman_sheet: -15, fisherman_halyard: -55 },
    };
    const rigBase = fishSpec.evalRigging!(trimBase).cables;
    const rigEasedPeak = fishSpec.evalRigging!(trimEasedPeak).cables;
    const sheetBase = rigBase.find((c) => c.corner === 'leechFoot')!;
    const sheetEased = rigEasedPeak.find((c) => c.corner === 'leechFoot')!;
    const halBase = rigBase.find((c) => c.corner === 'leechHead')!;
    const halEased = rigEasedPeak.find((c) => c.corner === 'leechHead')!;
    expect(Math.abs(sheetEased.restLen - sheetBase.restLen), 'clew sheet unaffected by peak halyard ease').toBeLessThan(1e-6);
    expect(halEased.restLen, 'peak halyard eases independently').toBeGreaterThan(halBase.restLen + 0.8);
    // Boomed Main Staysail (A) must have a bilateral boom cable + foot spar track
    expect(topoAC.cables.some((c) => c.sailIndex === 1 && c.bilateral)).toBe(true);
    expect(topoAC.sparTracks.some((tr) => tr.sailIndex === 1)).toBe(true);

    const { massItems: mAC } = buildBlueprintMassItems(bpAC, hullAC, rigAC.rigMass);
    const mpAC = computeMassProperties(mAC);
    const stateAC = createRigidBodyState(vec3(0, 0, 0), quatIdentity(), mpAC);
    stateAC.velCG = vec3(5.5 * KNOTS_TO_MS, 0, 0);
    const wind = defaultWindConfig(18 * KNOTS_TO_MS, 70);
    const aCfg = defaultAeroVlmConfig(true);
    const cCfg = defaultSailClothConfig();
    const clothAC = new SailClothCPU();
    clothAC.initFromMesh(meshAC);
    const aeroAC = new AeroVlmCPU();
    let lastAeroAC = aeroAC.solve(meshAC, stateAC, mpAC, wind, aCfg, 0.02);
    let lastClothAC = clothAC.step(rigAC.sailPlan, trimAC, meshAC, stateAC, lastAeroAC.panelForces, 0.02, cCfg);
    for (let k = 0; k < 25; k++) {
      lastAeroAC = aeroAC.solve(meshAC, stateAC, mpAC, wind, aCfg, 0.02);
      lastClothAC = clothAC.step(rigAC.sailPlan, trimAC, meshAC, stateAC, lastAeroAC.panelForces, 0.02, cCfg);
    }
    expect(lastClothAC.allFinite).toBe(true);
    expect(lastClothAC.maxClothSpeed).toBeLessThan(18);
    expect(lastAeroAC.sailForceWorld.x).toBeGreaterThan(800);

    // Configuration 2: Swap Fisherman (C) for High-Clew / Inverted Topmast Staysail (B)
    const bpAB = createStarterBlueprint('schooner_cherubini_48');
    bpAB.sails = bpAB.sails.filter((s) => s.id !== 'schooner_fisherman');
    const foreMast = bpAB.masts.find((m) => m.id === 'fore_mast')!;
    const topStaysail = createComposableSailPreset(bpAB, 'topmast_staysail', foreMast, bpAB.sails.length);
    bpAB.sails.push(topStaysail);

    const rigAB = buildRigFromBlueprint(bpAB, hullAC.sampler, hullAC.mesh.triangleCount);
    const trimAB = computeBlueprintAutoTrim(bpAB, (65 * Math.PI) / 180, 0);
    const meshAB = buildSailMesh(rigAB.sailPlan, trimAB, 2);
    const topSpec = rigAB.sailPlan.sails[3];
    const topCorners = topSpec.evalCorners(trimAB);
    const topRange = meshAB.clothTopology!.sails[3];
    // Full-span bent-leech high-clew shape:
    // - u = 1 trailing edge spans nearly the full vertical luff height (zero corner bunching!)
    // - active clew vertex vClew is elevated well above tack and carries the mast-block sheet cable!
    const luffSpan = v3Len(v3Sub(topCorners.luffHead, topCorners.luffFoot));
    const leechSpan = v3Len(v3Sub(topCorners.leechHead, topCorners.leechFoot));
    expect(leechSpan, 'u=1 trailing edge spans full vertical height').toBeGreaterThan(luffSpan * 0.78);
    const clewPosZ = meshAB.positions[topRange.vClew * 3 + 2];
    expect(clewPosZ, 'active clew vertex is elevated high above tack').toBeGreaterThan(topCorners.luffFoot.z + 1.5);
    expect(
      meshAB.clothTopology!.cables.some((c) => c.sailIndex === 3 && c.vertIdx === topRange.vClew && !c.bilateral),
      'mast-block sheet cable attaches directly to active vClew vertex',
    ).toBe(true);

    // Verify GPU race-free LRA invariant on Color 4 & Color 5 (i0 pinned, no duplicate free i1 per color)
    const topoAB = meshAB.clothTopology!;
    for (const color of [4, 5]) {
      const seenFree = new Set<number>();
      for (let k = topoAB.distColorOffsets[color]; k < topoAB.distColorOffsets[color + 1]; k++) {
        const dc = topoAB.distConstraints[k];
        expect(topoAB.isPinned[dc.i0], `LRA color ${color} i0 must be pinned`).toBe(1);
        expect(seenFree.has(dc.i1), `LRA color ${color} must not repeat free vertex ${dc.i1}`).toBe(false);
        seenFree.add(dc.i1);
      }
    }

    const clothAB = new SailClothCPU();
    clothAB.initFromMesh(meshAB);
    const aeroAB = new AeroVlmCPU();
    let lastAeroAB = aeroAB.solve(meshAB, stateAC, mpAC, wind, aCfg, 0.02);
    let lastClothAB = clothAB.step(rigAB.sailPlan, trimAB, meshAB, stateAC, lastAeroAB.panelForces, 0.02, cCfg);
    for (let k = 0; k < 25; k++) {
      lastAeroAB = aeroAB.solve(meshAB, stateAC, mpAC, wind, aCfg, 0.02);
      lastClothAB = clothAB.step(rigAB.sailPlan, trimAB, meshAB, stateAC, lastAeroAB.panelForces, 0.02, cCfg);
    }
    expect(lastClothAB.allFinite).toBe(true);
    expect(lastClothAB.maxClothSpeed).toBeLessThan(18);
    expect(lastAeroAB.sailForceWorld.x).toBeGreaterThan(800);

    // Verify UVLM free-vortex wake ribbons shed across the full vertical span of the high-clew sail
    // (not bunched at one corner!)
    const tePanelsAll = meshAB.panels.filter((p) => p.isTrailingEdge);
    const topRibbonZs: number[] = [];
    for (let tIdx = 0; tIdx < tePanelsAll.length; tIdx++) {
      if (tePanelsAll[tIdx].sailIndex === 3 && tIdx < lastAeroAB.wakeRibbons.length) {
        const startPt = lastAeroAB.wakeRibbons[tIdx].points[0];
        if (startPt) topRibbonZs.push(startPt.z);
      }
    }
    expect(topRibbonZs.length).toBe(topSpec.nv);
    const wakeSpanZ = Math.max(...topRibbonZs) - Math.min(...topRibbonZs);
    expect(wakeSpanZ, 'high-clew UVLM wake ribbons span > 65% of luff height').toBeGreaterThan(luffSpan * 0.65);

    // Also verify pure upside-down / inverted triangle (clewHeightFrac = 0.96 -> ivClew = nv, headboardEdge = 'foot')
    const bpInv = createStarterBlueprint('schooner_cherubini_48');
    bpInv.sails = bpInv.sails.filter((s) => s.id !== 'schooner_fisherman');
    const invSail = createComposableSailPreset(bpInv, 'topmast_staysail', foreMast, bpInv.sails.length);
    invSail.clewHeightFrac = 0.96;
    bpInv.sails.push(invSail);
    const rigInv = buildRigFromBlueprint(bpInv, hullAC.sampler, hullAC.mesh.triangleCount);
    const meshInv = buildSailMesh(rigInv.sailPlan, trimAB, 2);
    const invSpec = rigInv.sailPlan.sails[3];
    const invRange = meshInv.clothTopology!.sails[3];
    expect(invSpec.attachment?.headboardEdge).toBe('foot');
    expect(invRange.vClew).toBe(invRange.vLeechHead);
    const clothInv = new SailClothCPU();
    clothInv.initFromMesh(meshInv);
    const aeroInv = new AeroVlmCPU();
    let resInv = clothInv.step(rigInv.sailPlan, trimAB, meshInv, stateAC, null, 0.02, cCfg);
    for (let k = 0; k < 15; k++) {
      const aInv = aeroInv.solve(meshInv, stateAC, mpAC, wind, aCfg, 0.02);
      resInv = clothInv.step(rigInv.sailPlan, trimAB, meshInv, stateAC, aInv.panelForces, 0.02, cCfg);
    }
    expect(resInv.allFinite).toBe(true);
    expect(resInv.maxClothSpeed).toBeLessThan(18);
  });
});
