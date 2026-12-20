import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildBlueprintMassItems, buildHullAssemblyFromBlueprint } from '../src/designer/hullBuilder';
import {
  buildRigFromBlueprint,
  computeBlueprintAutoTrim,
} from '../src/designer/rigBuilder';
import { STARTER_TEMPLATES } from '../src/designer/starterTemplates';
import { createVesselPresets } from '../src/geometry/hullPresets';
import { applyRudderDeflection, applyRuddersDeflection } from '../src/geometry/mesh';
import { buildSailMesh, computeAutoSailTrim, createSailPlanForRig } from '../src/geometry/sailplan';
import { quatFromEulerZYX, quatRotateVec3 } from '../src/math/quat';
import { Vec3, v3Add, v3Dot, v3Len, v3Sub, vec3 } from '../src/math/vec3';
import {
  AeroResult,
  AeroVlmCPU,
  defaultAeroVlmConfig,
  defaultWindConfig,
} from '../src/physics/aeroVlmCpu';
import {
  computeHydrostaticsCPU,
  computeITTC57FrictionCoeff,
  defaultHydroDamping,
} from '../src/physics/hydrostaticsCpu';
import { KelvinWakeCPU, createKelvinWakeConfig } from '../src/physics/kelvinWakeCpu';
import { computeMassProperties } from '../src/physics/mass';
import {
  PanelHydroCPU,
  PanelHydroResult,
  defaultPanelHydroConfig,
} from '../src/physics/panelHydroCpu';
import {
  GRAVITY,
  createRigidBodyState,
  gravityForce,
  isFiniteRigidBody,
  stepRigidBodyStabilized,
} from '../src/physics/rigidBody';
import {
  SailClothCPU,
  SailClothStepResult,
  defaultSailClothConfig,
} from '../src/physics/sailClothCpu';
import { computeStabilityCurve } from '../src/physics/stability';
import {
  WasmPhysicsRuntime,
  loadWasmPhysicsRuntime,
} from '../src/physics/wasmPhysics';
import { createDefaultSeaState } from '../src/physics/waterSurface';

function relVecErr(a: Vec3, b: Vec3, floor = 1.0): number {
  return v3Len(v3Sub(a, b)) / Math.max(floor, v3Len(b));
}

function relArrayErr(a: Float32Array, b: Float32Array, floor = 1e-6): number {
  let diffSq = 0;
  let refSq = 0;
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) {
    const d = a[i] - b[i];
    diffSq += d * d;
    refSq += b[i] * b[i];
  }
  return Math.sqrt(diffSq) / Math.max(floor, Math.sqrt(refSq));
}

describe('C++17 + Google Highway WASM SIMD128 5-Solver Parity & Sea Trials', () => {
  let runtime: WasmPhysicsRuntime;

  beforeAll(async () => {
    runtime = await loadWasmPhysicsRuntime({ forceSingleThread: true });
  });

  afterAll(() => {
    // Nothing persistent to tear down in ST mode
  });

  it('matches HydrostaticsCPU + ITTC-57 + Airy waves + triMetrics to < 1e-4 across presets & templates', () => {
    expect(runtime.targetName).toBe('WASM');
    const presets = createVesselPresets();
    const sea = createDefaultSeaState(0.65);

    for (const preset of presets) {
      const massProps = computeMassProperties(preset.defaultMassItems);
      const stab = computeStabilityCurve(preset.mesh, massProps, 60, 15);
      const state = createRigidBodyState(
        vec3(1.5, -0.8, stab.equilibriumZ - 0.05),
        quatFromEulerZYX(0.22, -0.04, 0.35),
        massProps,
      );
      state.velCG = vec3(3.8, -0.45, 0.12);
      state.omega = vec3(0.05, -0.02, 0.04);

      const damping = defaultHydroDamping(true, false);
      damping.cfTangent = computeITTC57FrictionCoeff(3.8, preset.dimensions.length);

      const cpu = computeHydrostaticsCPU(preset.mesh, state, massProps, sea, 2.35, damping, true);

      const eng = runtime.createVessel();
      try {
        eng.uploadHullMesh(preset.mesh);
        const wasm = eng.computeHydrostatics(state, massProps, sea, 2.35, damping, true);

        expect(relVecErr(wasm.forceWorld, cpu.forceWorld)).toBeLessThan(1e-4);
        expect(relVecErr(wasm.torqueWorld, cpu.torqueWorld)).toBeLessThan(1e-4);
        expect(Math.abs(wasm.submergedVolume - cpu.submergedVolume) / Math.max(1e-3, cpu.submergedVolume)).toBeLessThan(1e-5);
        expect(Math.abs(wasm.wettedArea - cpu.wettedArea) / Math.max(1e-3, cpu.wettedArea)).toBeLessThan(1e-5);
        expect(wasm.submergedTriCount).toBe(cpu.submergedTriCount);
        expect(relArrayErr(wasm.triMetrics!, cpu.triMetrics!, 1e-3)).toBeLessThan(1e-4);
      } finally {
        eng.destroy();
      }
    }
  });

  it('matches KelvinWakeCPU 128x128 2D FFT spectral evolution & 3-band wake pressure gather to < 5e-4', () => {
    const preset = createVesselPresets().find((p) => p.id === 'frigate')!;
    const massProps = computeMassProperties(preset.defaultMassItems);
    const stab = computeStabilityCurve(preset.mesh, massProps, 60, 15);
    const state = createRigidBodyState(vec3(0, 0, stab.equilibriumZ), quatFromEulerZYX(0.1, 0, 0), massProps);
    state.velCG = vec3(5.2, -0.3, 0);

    const sea = createDefaultSeaState(0.25);
    const wakeCfg = createKelvinWakeConfig(preset.dimensions.length, preset.dimensions.draftTotal, 128);
    const wakeCpu = new KelvinWakeCPU(wakeCfg);

    const eng = runtime.createVessel();
    try {
      eng.uploadHullMesh(preset.mesh);
      eng.setWakeConfig(wakeCfg);

      const dt = 0.016;
      for (let step = 0; step < 6; step++) {
        const t = (step + 1) * dt;
        state.posCG.x += state.velCG.x * dt;
        wakeCpu.scatterHullSources(preset.mesh, state, massProps, sea, t);
        wakeCpu.stepSpectral(dt, state.posCG.x, state.posCG.y);
        eng.stepKelvinWake(state, massProps, sea, t, dt);
      }

      const wasmSurf = eng.getWakeEtaSurface();
      expect(relArrayErr(wasmSurf, wakeCpu.etaSurface, 1e-4)).toBeLessThan(5e-4);

      const damping = defaultHydroDamping(true, true);
      const cpuH = computeHydrostaticsCPU(preset.mesh, state, massProps, sea, 0.1, damping, false, wakeCpu);
      const wasmH = eng.computeHydrostatics(state, massProps, sea, 0.1, damping, false);
      expect(relVecErr(wasmH.waveForceWorld, cpuH.waveForceWorld, 10)).toBeLessThan(5e-4);
      expect(relVecErr(wasmH.forceWorld, cpuH.forceWorld, 10)).toBeLessThan(2e-4);
    } finally {
      eng.destroy();
    }
  });

  it('matches PanelHydroCPU end-to-end (< 0.35% force/torque parity) across presets & Shipyard Ocean Catamaran', () => {
    const presets = createVesselPresets().filter((p) => p.rigStyle !== 'none');
    const cfg = defaultPanelHydroConfig(true);
    cfg.solverIterations = 16;

    for (const preset of presets) {
      applyRudderDeflection(preset.basePositions, preset.mesh, preset.rudder, (8 * Math.PI) / 180);
      const massProps = computeMassProperties(preset.defaultMassItems);
      const stab = computeStabilityCurve(preset.mesh, massProps, 60, 15);
      const speed = 0.25 * Math.sqrt(GRAVITY * preset.dimensions.length);

      const cpu = new PanelHydroCPU();
      const eng = runtime.createVessel();
      try {
        eng.uploadHullMesh(preset.mesh);

        let lastCpu!: PanelHydroResult;
        let lastWasm!: PanelHydroResult;
        for (let k = 0; k < 3; k++) {
          const st = createRigidBodyState(
            vec3(k * 0.2, 0, stab.equilibriumZ),
            quatFromEulerZYX(((12 + 0.2 * k) * Math.PI) / 180, 0.02, 0.01 * k),
            massProps,
          );
          st.velCG = vec3(speed * Math.cos(0.08), -speed * Math.sin(0.08), 0);
          st.omega = vec3(0.02, -0.01, 0.03);

          lastCpu = cpu.solve(preset.mesh, st, massProps, cfg, preset.dimensions.length);
          lastWasm = eng.solvePanelHydro(st, massProps, cfg, preset.dimensions.length);
        }

        expect(lastWasm.activePanelCount).toBe(lastCpu.activePanelCount);
        expect(lastWasm.kuttaEdges.length).toBe(lastCpu.kuttaEdges.length);
        expect(relVecErr(lastWasm.forceWorld, lastCpu.forceWorld, 10)).toBeLessThan(0.0035);
        expect(relVecErr(lastWasm.torqueWorld, lastCpu.torqueWorld, 10)).toBeLessThan(0.0035);
        expect(relVecErr(lastWasm.potentialForceWorld, lastCpu.potentialForceWorld, 10)).toBeLessThan(0.0035);
        expect(relVecErr(lastWasm.separationForceWorld, lastCpu.separationForceWorld, 5)).toBeLessThan(0.001);
        expect(relArrayErr(lastWasm.triCp, lastCpu.triCp, 1e-3)).toBeLessThan(0.005);
      } finally {
        eng.destroy();
      }
    }

    // Verify Shipyard Ocean Catamaran (> 1600 submerged BEM panels -> zero PanelHydroGPU truncation!)
    const catTpl = STARTER_TEMPLATES.find((t) => t.label.toLowerCase().includes('catamaran'))!;
    const catBp = catTpl.create();
    const catHull = buildHullAssemblyFromBlueprint(catBp);
    applyRuddersDeflection(catHull.basePositions, catHull.mesh, catHull.rudders, (10 * Math.PI) / 180);
    const catRig = buildRigFromBlueprint(catBp, catHull.sampler, catHull.mesh.triangleCount);
    const { massItems } = buildBlueprintMassItems(catBp, catHull, catRig.rigMass);
    const catMass = computeMassProperties(massItems);
    const catStab = computeStabilityCurve(catHull.mesh, catMass, 60, 15);
    const catState = createRigidBodyState(vec3(0, 0, catStab.equilibriumZ), quatFromEulerZYX(0.08, 0.01, 0), catMass);
    catState.velCG = vec3(5.0, -0.4, 0);

    const catCpuSolver = new PanelHydroCPU();
    const catEng = runtime.createVessel();
    try {
      catEng.uploadHullMesh(catHull.mesh);
      let catCpu!: PanelHydroResult;
      let catWasm!: PanelHydroResult;
      for (let k = 0; k < 2; k++) {
        catCpu = catCpuSolver.solve(catHull.mesh, catState, catMass, cfg, catHull.sampler.length);
        catWasm = catEng.solvePanelHydro(catState, catMass, cfg, catHull.sampler.length);
      }
      expect(catWasm.activePanelCount).toBeGreaterThan(1600);
      expect(catWasm.activePanelCount).toBe(catCpu.activePanelCount);
      expect(relVecErr(catWasm.forceWorld, catCpu.forceWorld, 10)).toBeLessThan(0.0035);
      expect(relVecErr(catWasm.torqueWorld, catCpu.torqueWorld, 10)).toBeLessThan(0.0035);
    } finally {
      catEng.destroy();
    }
  });

  it('matches AeroVlmCPU (including free wake, square-sail tack flip & Cherubini schooner) to < 0.25%', () => {
    const cfg = defaultAeroVlmConfig(true);
    cfg.solverIterations = 18;

    // Test both Port wind (awa > 0) and Starboard wind (awa < 0 -> reverseSquare = true!) on Frigate
    const frigate = createVesselPresets().find((p) => p.id === 'frigate')!;
    const fMass = computeMassProperties(frigate.defaultMassItems);
    const fStab = computeStabilityCurve(frigate.mesh, fMass, 60, 15);
    const fPlan = createSailPlanForRig(frigate.rigStyle);

    for (const windFromDeg of [105, -105]) {
      const wind = defaultWindConfig(9.5, windFromDeg);
      const trim = computeAutoSailTrim((windFromDeg * Math.PI) / 180, 0, frigate.rigStyle);
      const sailMesh = buildSailMesh(fPlan, trim, 2);
      const st = createRigidBodyState(vec3(0, 0, fStab.equilibriumZ), quatFromEulerZYX(0.14, 0, 0), fMass);
      st.velCG = vec3(4.2, -0.25, 0);

      const cpu = new AeroVlmCPU();
      const eng = runtime.createVessel();
      try {
        eng.uploadSailMesh(sailMesh);
        let cpuRes!: AeroResult;
        let wasmRes!: AeroResult;
        for (let step = 0; step < 4; step++) {
          st.posCG.x += 0.1;
          cpuRes = cpu.solve(sailMesh, st, fMass, wind, cfg, 0.04);
          wasmRes = eng.solveAeroVlm(st, fMass, wind, cfg, 0.04, false);
        }
        expect(wasmRes.panelCount).toBe(cpuRes.panelCount);
        expect(relVecErr(wasmRes.forceWorld, cpuRes.forceWorld, 10)).toBeLessThan(0.0025);
        expect(relVecErr(wasmRes.torqueWorld, cpuRes.torqueWorld, 10)).toBeLessThan(0.0025);
        expect(relArrayErr(wasmRes.panelForces, cpuRes.panelForces, 1)).toBeLessThan(0.003);
        expect(relArrayErr(wasmRes.panelCp, cpuRes.panelCp, 1e-3)).toBeLessThan(0.003);
        expect(wasmRes.wakeRibbons.length).toBe(cpuRes.wakeRibbons.length);
      } finally {
        eng.destroy();
      }
    }

    // Also test Shipyard Cherubini 48 Staysail Schooner (boomed staysail + high-clew + sparless Fisherman!)
    const schTpl = STARTER_TEMPLATES.find((t) => t.label.toLowerCase().includes('cherubini') || t.label.toLowerCase().includes('schooner'))!;
    const schBp = schTpl.create();
    const schHull = buildHullAssemblyFromBlueprint(schBp);
    const schTrim = computeBlueprintAutoTrim(schBp, (85 * Math.PI) / 180, 0);
    const schRig = buildRigFromBlueprint(schBp, schHull.sampler, schHull.mesh.triangleCount, schTrim);
    const { massItems } = buildBlueprintMassItems(schBp, schHull, schRig.rigMass);
    const schMass = computeMassProperties(massItems);
    const schState = createRigidBodyState(vec3(0, 0, 0), quatFromEulerZYX(0.15, 0, 0), schMass);
    schState.velCG = vec3(3.5, -0.2, 0);
    const wind = defaultWindConfig(8.5, 85);

    const cpu = new AeroVlmCPU().solve(schRig.initialSailMesh, schState, schMass, wind, cfg, 0.02);
    const eng = runtime.createVessel();
    try {
      eng.uploadSailMesh(schRig.initialSailMesh);
      const wasm = eng.solveAeroVlm(schState, schMass, wind, cfg, 0.02, false);
      expect(relVecErr(wasm.forceWorld, cpu.forceWorld, 10)).toBeLessThan(0.0025);
      expect(relVecErr(wasm.torqueWorld, cpu.torqueWorld, 10)).toBeLessThan(0.0025);
    } finally {
      eng.destroy();
    }
  });

  it('matches SailClothCPU 10-substep XPBD positions, normals & sheet tension to < 2e-4', () => {
    const schTpl = STARTER_TEMPLATES.find((t) => t.label.toLowerCase().includes('cherubini') || t.label.toLowerCase().includes('schooner'))!;
    const bp = schTpl.create();
    const hull = buildHullAssemblyFromBlueprint(bp);
    const trim = computeBlueprintAutoTrim(bp, (90 * Math.PI) / 180, 0);
    const rig = buildRigFromBlueprint(bp, hull.sampler, hull.mesh.triangleCount, trim);
    const { massItems } = buildBlueprintMassItems(bp, hull, rig.rigMass);
    const massProps = computeMassProperties(massItems);
    const state = createRigidBodyState(vec3(0, 0, 0), quatFromEulerZYX(0.16, 0.02, 0), massProps);
    state.velCG = vec3(3.6, -0.2, 0);
    state.omega = vec3(0.03, -0.01, 0.02);

    const wind = defaultWindConfig(9.0, 90);
    const aeroCfg = defaultAeroVlmConfig(true);
    const clothCfg = defaultSailClothConfig();

    const cpuMesh = buildSailMesh(rig.sailPlan, trim, 2);
    const wasmMesh = buildSailMesh(rig.sailPlan, trim, 2);

    const aeroCpu = new AeroVlmCPU();
    const aeroRes = aeroCpu.solve(cpuMesh, state, massProps, wind, aeroCfg, 0.016);

    const clothCpu = new SailClothCPU();
    clothCpu.initFromMesh(cpuMesh);

    const eng = runtime.createVessel();
    try {
      eng.uploadSailMesh(wasmMesh);
      // Regression guard: reset() must reset dynamic state without wiping uploaded cloth topology!
      eng.reset();

      let cpuStep!: SailClothStepResult;
      let wasmStep!: SailClothStepResult;
      for (let f = 0; f < 5; f++) {
        // Also change trim slightly to exercise winch haul-in slew & substep cable interpolation!
        const tLive = {
          ...trim,
          groupAnglesDeg: { ...(trim.groupAnglesDeg ?? {}) },
          sailReefFrac: { ...(trim.sailReefFrac ?? {}) },
        };
        for (const k of Object.keys(tLive.groupAnglesDeg)) {
          tLive.groupAnglesDeg[k] = (tLive.groupAnglesDeg[k] ?? 20) * (1 - 0.04 * f);
        }
        cpuStep = clothCpu.step(rig.sailPlan, tLive, cpuMesh, state, aeroRes.panelForces, 0.016, clothCfg);
        wasmStep = eng.stepSailCloth(
          rig.sailPlan,
          tLive,
          wasmMesh,
          state,
          massProps,
          aeroRes.panelForces,
          0.016,
          clothCfg,
        );
      }

      expect(wasmStep.allFinite).toBe(true);
      expect(wasmStep.totalSheetTensionN).toBeGreaterThan(100);
      expect(relArrayErr(wasmMesh.positions, cpuMesh.positions, 1e-4)).toBeLessThan(2e-4);
      expect(relArrayErr(wasmMesh.normals, cpuMesh.normals, 1e-4)).toBeLessThan(5e-4);
      expect(Math.abs(wasmStep.totalSheetTensionN - cpuStep.totalSheetTensionN) / Math.max(10, cpuStep.totalSheetTensionN)).toBeLessThan(1e-3);
    } finally {
      eng.destroy();
    }
  });

  it('sails Shipyard vessels stably end-to-end using 100% C++ Highway WASM physics (all 5 solvers coupled)', () => {
    const sloopTpl = STARTER_TEMPLATES.find((t) => t.label.toLowerCase().includes('sloop') || t.label.toLowerCase().includes('racer')) ?? STARTER_TEMPLATES[1];
    const bp = sloopTpl.create();
    const hull = buildHullAssemblyFromBlueprint(bp);
    const trim = computeBlueprintAutoTrim(bp, (90 * Math.PI) / 180, 0);
    const rig = buildRigFromBlueprint(bp, hull.sampler, hull.mesh.triangleCount, trim);
    const { massItems } = buildBlueprintMassItems(bp, hull, rig.rigMass);
    const massProps = computeMassProperties(massItems);
    const stab = computeStabilityCurve(hull.mesh, massProps, 90, 15);

    const stateWasm = createRigidBodyState(vec3(0, 0, stab.equilibriumZ), quatFromEulerZYX(0, 0, 0), massProps);
    stateWasm.velCG = vec3(2.5, 0, 0);
    const stateCpu = createRigidBodyState(vec3(0, 0, stab.equilibriumZ), quatFromEulerZYX(0, 0, 0), massProps);
    stateCpu.velCG = vec3(2.5, 0, 0);

    const sailMeshWasm = buildSailMesh(rig.sailPlan, trim, 2);
    const sailMeshCpu = buildSailMesh(rig.sailPlan, trim, 2);

    const wakeCfg = createKelvinWakeConfig(hull.sampler.length, hull.sampler.draftTotal, 128);
    const panelCfg = defaultPanelHydroConfig(true);
    panelCfg.solverIterations = 14;
    const aeroCfg = defaultAeroVlmConfig(true);
    aeroCfg.solverIterations = 16;
    const clothCfg = defaultSailClothConfig();
    const wind = defaultWindConfig(8.5, 90);
    const sea = createDefaultSeaState(0.0);
    const damping = defaultHydroDamping(true, true);
    damping.cnPush = 0.28;
    damping.cnPull = 0.16;

    const wakeCpu = new KelvinWakeCPU(wakeCfg);
    const panelCpu = new PanelHydroCPU();
    const aeroCpu = new AeroVlmCPU();
    const clothCpu = new SailClothCPU();
    clothCpu.initFromMesh(sailMeshCpu);

    const eng = runtime.createVessel();
    try {
      eng.uploadHullMesh(hull.mesh);
      eng.setWakeConfig(wakeCfg);
      eng.uploadSailMesh(sailMeshWasm);

      const frameDt = 1 / 50;
      const substeps = 2;
      const dt = frameDt / substeps;
      let simTime = 0;

      for (let frame = 0; frame < 25; frame++) {
        const pW = eng.solvePanelHydro(stateWasm, massProps, panelCfg, hull.sampler.length);
        const aW = eng.solveAeroVlm(stateWasm, massProps, wind, aeroCfg, frameDt, true);
        const cW = eng.stepSailCloth(rig.sailPlan, trim, sailMeshWasm, stateWasm, massProps, null, frameDt, clothCfg);
        expect(cW.allFinite).toBe(true);

        const pC = panelCpu.solve(hull.mesh, stateCpu, massProps, panelCfg, hull.sampler.length);
        const aC = aeroCpu.solve(sailMeshCpu, stateCpu, massProps, wind, aeroCfg, frameDt);
        clothCpu.step(rig.sailPlan, trim, sailMeshCpu, stateCpu, aC.panelForces, frameDt, clothCfg);

        for (let s = 0; s < substeps; s++) {
          simTime += dt;
          const fwdW = quatRotateVec3(stateWasm.quat, vec3(1, 0, 0));
          const spdW = v3Dot(stateWasm.velCG, fwdW);
          damping.cfTangent = computeITTC57FrictionCoeff(spdW, hull.sampler.length);

          eng.stepKelvinWake(stateWasm, massProps, sea, simTime, dt);
          const hW = eng.computeHydrostatics(stateWasm, massProps, sea, simTime, damping, s === substeps - 1);
          const totFW = v3Add(v3Add(v3Add(hW.forceWorld, gravityForce(massProps)), pW.forceWorld), aW.forceWorld);
          const totTW = v3Add(v3Add(hW.torqueWorld, pW.torqueWorld), aW.torqueWorld);
          eng.stepRigidBodyStabilized(stateWasm, massProps, totFW, totTW, dt);

          const fwdC = quatRotateVec3(stateCpu.quat, vec3(1, 0, 0));
          const spdC = v3Dot(stateCpu.velCG, fwdC);
          damping.cfTangent = computeITTC57FrictionCoeff(spdC, hull.sampler.length);
          wakeCpu.scatterHullSources(hull.mesh, stateCpu, massProps, sea, simTime);
          wakeCpu.stepSpectral(dt, stateCpu.posCG.x, stateCpu.posCG.y);
          const hC = computeHydrostaticsCPU(hull.mesh, stateCpu, massProps, sea, simTime, damping, false, wakeCpu);
          const totFC = v3Add(v3Add(v3Add(hC.forceWorld, gravityForce(massProps)), pC.forceWorld), aC.forceWorld);
          const totTC = v3Add(v3Add(hC.torqueWorld, pC.torqueWorld), aC.torqueWorld);
          stepRigidBodyStabilized(stateCpu, massProps, totFC, totTC, dt);
        }

        expect(isFiniteRigidBody(stateWasm)).toBe(true);
      }

      // After 0.5 s of full 5-solver coupled sailing, WASM & CPU trajectories match tightly!
      expect(stateWasm.velCG.x).toBeGreaterThan(2.0);
      expect(v3Len(v3Sub(stateWasm.posCG, stateCpu.posCG))).toBeLessThan(0.02);
      expect(v3Len(v3Sub(stateWasm.velCG, stateCpu.velCG))).toBeLessThan(0.05);
    } finally {
      eng.destroy();
    }
  });

  it('matches ST WASM bit-closely (< 1e-5) using the 4-worker Pthreads MT WASM engine', async () => {
    const mtRuntime = await loadWasmPhysicsRuntime({ forceMultiThread: true, threads: 4 });
    try {
      expect(mtRuntime.isMultiThreaded).toBe(true);
      // Wait briefly for pthread workers to join pool
      for (let i = 0; i < 40 && mtRuntime.readyWorkers < 3; i++) {
        await new Promise((r) => setTimeout(r, 15));
      }
      expect(mtRuntime.readyWorkers).toBe(3);

      const frigate = createVesselPresets().find((p) => p.id === 'frigate')!;
      applyRudderDeflection(frigate.basePositions, frigate.mesh, frigate.rudder, (8 * Math.PI) / 180);
      const massProps = computeMassProperties(frigate.defaultMassItems);
      const stab = computeStabilityCurve(frigate.mesh, massProps, 60, 15);
      const st = createRigidBodyState(vec3(0, 0, stab.equilibriumZ), quatFromEulerZYX(0.18, 0.01, 0), massProps);
      st.velCG = vec3(4.5, -0.35, 0);
      const plan = createSailPlanForRig(frigate.rigStyle);
      const trim = computeAutoSailTrim((100 * Math.PI) / 180, 0, frigate.rigStyle);
      const sailMesh = buildSailMesh(plan, trim, 2);
      const wakeCfg = createKelvinWakeConfig(frigate.dimensions.length, frigate.dimensions.draftTotal, 128);
      const panelCfg = defaultPanelHydroConfig(true);
      const aeroCfg = defaultAeroVlmConfig(true);
      const wind = defaultWindConfig(9.0, 100);
      const sea = createDefaultSeaState(0.3);

      const engSt = runtime.createVessel();
      const engMt = mtRuntime.createVessel();
      try {
        engSt.uploadHullMesh(frigate.mesh);
        engSt.setWakeConfig(wakeCfg);
        engSt.uploadSailMesh(sailMesh);

        engMt.uploadHullMesh(frigate.mesh);
        engMt.setWakeConfig(wakeCfg);
        engMt.uploadSailMesh(sailMesh);

        const pSt = engSt.solvePanelHydro(st, massProps, panelCfg, frigate.dimensions.length);
        const pMt = engMt.solvePanelHydro(st, massProps, panelCfg, frigate.dimensions.length);
        expect(relVecErr(pMt.forceWorld, pSt.forceWorld, 10)).toBeLessThan(1e-5);
        expect(relVecErr(pMt.torqueWorld, pSt.torqueWorld, 10)).toBeLessThan(1e-5);

        const aSt = engSt.solveAeroVlm(st, massProps, wind, aeroCfg, 0.02, false);
        const aMt = engMt.solveAeroVlm(st, massProps, wind, aeroCfg, 0.02, false);
        expect(relVecErr(aMt.forceWorld, aSt.forceWorld, 10)).toBeLessThan(1e-5);
        expect(relVecErr(aMt.torqueWorld, aSt.torqueWorld, 10)).toBeLessThan(1e-5);

        engSt.stepKelvinWake(st, massProps, sea, 0.016, 0.016);
        engMt.stepKelvinWake(st, massProps, sea, 0.016, 0.016);
        expect(relArrayErr(engMt.getWakeEtaSurface(), engSt.getWakeEtaSurface(), 1e-6)).toBeLessThan(1e-5);
      } finally {
        engSt.destroy();
        engMt.destroy();
      }
    } finally {
      mtRuntime.mod._ws_set_num_threads(1);
    }
  });
});
