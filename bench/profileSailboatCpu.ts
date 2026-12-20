import { performance } from 'node:perf_hooks';
import { createVesselPresets } from '../src/geometry/hullPresets';
import { applyRudderDeflection } from '../src/geometry/mesh';
import { buildSailMesh, computeAutoSailTrim, createSailPlanForRig } from '../src/geometry/sailplan';
import { STARTER_TEMPLATES } from '../src/designer/starterTemplates';
import { buildBlueprintMassItems, buildHullAssemblyFromBlueprint } from '../src/designer/hullBuilder';
import { buildRigFromBlueprint } from '../src/designer/rigBuilder';
import { quatFromEulerZYX } from '../src/math/quat';
import { vec3 } from '../src/math/vec3';
import { computeMassProperties } from '../src/physics/mass';
import { createRigidBodyState, GRAVITY } from '../src/physics/rigidBody';
import { createDefaultSeaState } from '../src/physics/waterSurface';
import {
  computeHydrostaticsCPU,
  computeITTC57FrictionCoeff,
  defaultHydroDamping,
} from '../src/physics/hydrostaticsCpu';
import { createKelvinWakeConfig, KelvinWakeCPU } from '../src/physics/kelvinWakeCpu';
import { defaultPanelHydroConfig, PanelHydroCPU } from '../src/physics/panelHydroCpu';
import { AeroVlmCPU, defaultAeroVlmConfig, defaultWindConfig } from '../src/physics/aeroVlmCpu';
import { defaultSailClothConfig, SailClothCPU } from '../src/physics/sailClothCpu';
import { computeStabilityCurve } from '../src/physics/stability';

function main(): void {
  const presets = createVesselPresets();
  const sea = createDefaultSeaState(0.5);
  const wind = defaultWindConfig(8.2, 85);

  console.log('=== 1. FULL 5-SOLVER CPU SAILBOAT PHYSICS TIMINGS (Node.js V8) ===\n');
  console.log(
    'Vessel'.padEnd(22) +
      'Tris/BEM'.padStart(11) +
      'Kutta'.padStart(7) +
      'VLM/Clth'.padStart(11) +
      'Hydro'.padStart(8) +
      'Wake'.padStart(8) +
      'BEM(ms)'.padStart(10) +
      'VLM(ms)'.padStart(10) +
      'Cloth'.padStart(8) +
      'Tick(2x/1x)'.padStart(13),
  );
  console.log('-'.repeat(108));

  for (const preset of presets) {
    if (preset.rigStyle === 'none') continue;
    applyRudderDeflection(preset.basePositions, preset.mesh, preset.rudder, (8 * Math.PI) / 180);
    const massProps = computeMassProperties(preset.defaultMassItems);
    const stab = computeStabilityCurve(preset.mesh, massProps, 90, 10);
    const state = createRigidBodyState(
      vec3(0, 0, stab.equilibriumZ),
      quatFromEulerZYX((12 * Math.PI) / 180, (1 * Math.PI) / 180, 0),
      massProps,
    );
    const speed = 0.25 * Math.sqrt(GRAVITY * preset.dimensions.length);
    state.velCG = vec3(speed * Math.cos(0.08), -speed * Math.sin(0.08), 0);
    state.omega = vec3(0.02, -0.01, 0.03);

    const sailPlan = createSailPlanForRig(preset.rigStyle);
    const trim = computeAutoSailTrim((85 * Math.PI) / 180, 0, preset.rigStyle);
    const sailMesh = buildSailMesh(sailPlan, trim, 2);

    const wakeCfg = createKelvinWakeConfig(preset.dimensions.length, preset.dimensions.draftTotal, 128);
    const wakeCpu = new KelvinWakeCPU(wakeCfg);
    const panelCpu = new PanelHydroCPU();
    const panelCfg = defaultPanelHydroConfig(true);
    panelCfg.solverIterations = 14;
    const aeroCpu = new AeroVlmCPU();
    const aeroCfg = defaultAeroVlmConfig(true);
    aeroCfg.solverIterations = 16;
    const clothCpu = new SailClothCPU();
    clothCpu.initFromMesh(sailMesh);
    const clothCfg = defaultSailClothConfig();
    const damping = defaultHydroDamping(true, true);
    damping.cnPush = 0.28;
    damping.cnPull = 0.16;
    damping.cfTangent = computeITTC57FrictionCoeff(speed, preset.dimensions.length);

    // Warmup 6 ticks (populates JIT, free wake rings, and BEM/VLM warm-starts)
    for (let w = 0; w < 6; w++) {
      state.posCG.x += speed * 0.016;
      state.quat = quatFromEulerZYX(((12 + 0.15 * Math.sin(w)) * Math.PI) / 180, 0.015, 0.002 * w);
      wakeCpu.scatterHullSources(preset.mesh, state, massProps, sea, w * 0.016);
      wakeCpu.stepSpectral(0.016, state.posCG.x, state.posCG.y);
      computeHydrostaticsCPU(preset.mesh, state, massProps, sea, w * 0.016, damping, false, wakeCpu);
      panelCpu.solve(preset.mesh, state, massProps, panelCfg, preset.dimensions.length);
      const ar = aeroCpu.solve(sailMesh, state, massProps, wind, aeroCfg, 0.016);
      clothCpu.step(sailPlan, trim, sailMesh, state, ar.panelForces, 0.016, clothCfg);
    }

    const ITERS = 12;
    let hydroMs = 0, wakeMs = 0, bemMs = 0, vlmMs = 0, clothMs = 0;
    let bemN = 0, kuttaN = 0;

    for (let it = 0; it < ITERS; it++) {
      state.posCG.x += speed * 0.016;
      state.quat = quatFromEulerZYX(
        ((12 + 0.2 * Math.sin(it)) * Math.PI) / 180,
        0.015 + 0.002 * Math.cos(it),
        0.003 * it,
      );

      let s = performance.now();
      wakeCpu.scatterHullSources(preset.mesh, state, massProps, sea, (it + 10) * 0.016);
      wakeCpu.stepSpectral(0.016, state.posCG.x, state.posCG.y);
      wakeMs += performance.now() - s;

      s = performance.now();
      computeHydrostaticsCPU(preset.mesh, state, massProps, sea, (it + 10) * 0.016, damping, false, wakeCpu);
      hydroMs += performance.now() - s;

      s = performance.now();
      const pr = panelCpu.solve(preset.mesh, state, massProps, panelCfg, preset.dimensions.length);
      bemMs += performance.now() - s;
      bemN = pr.activePanelCount;
      kuttaN = pr.kuttaEdges.length;

      s = performance.now();
      const ar = aeroCpu.solve(sailMesh, state, massProps, wind, aeroCfg, 0.016);
      vlmMs += performance.now() - s;

      s = performance.now();
      clothCpu.step(sailPlan, trim, sailMesh, state, ar.panelForces, 0.016, clothCfg);
      clothMs += performance.now() - s;
    }

    hydroMs /= ITERS;
    wakeMs /= ITERS;
    bemMs /= ITERS;
    vlmMs /= ITERS;
    clothMs /= ITERS;
    const fullGpuParityTick = bemMs + vlmMs + clothMs + 2 * hydroMs + 2 * wakeMs;
    const fullCpuModeTick = bemMs + vlmMs + clothMs + hydroMs + wakeMs;

    console.log(
      preset.id.padEnd(22) +
        `${preset.mesh.triangleCount}/${bemN}`.padStart(11) +
        `${kuttaN}`.padStart(7) +
        `${sailMesh.panels.length}/${sailMesh.clothTopology?.vertCount ?? 0}`.padStart(11) +
        hydroMs.toFixed(2).padStart(8) +
        wakeMs.toFixed(2).padStart(8) +
        bemMs.toFixed(2).padStart(10) +
        vlmMs.toFixed(2).padStart(10) +
        clothMs.toFixed(2).padStart(8) +
        `${fullGpuParityTick.toFixed(1)}/${fullCpuModeTick.toFixed(1)}`.padStart(13),
    );
  }

  console.log('\n=== 2. SHIPYARD STARTER TEMPLATES (Hull Tris & Submerged BEM Panels) ===\n');
  for (const tpl of STARTER_TEMPLATES) {
    const bp = tpl.create();
    const builtHull = buildHullAssemblyFromBlueprint(bp);
    const builtRig = buildRigFromBlueprint(bp, builtHull.sampler);
    const { massItems } = buildBlueprintMassItems(bp, builtHull, builtRig.rigMass);
    const massProps = computeMassProperties(massItems);
    const stab = computeStabilityCurve(builtHull.mesh, massProps, 90, 15);
    const state = createRigidBodyState(vec3(0, 0, stab.equilibriumZ), quatFromEulerZYX(0.15, 0, 0), massProps);
    state.velCG = vec3(4.0, -0.3, 0);
    const panelCpu = new PanelHydroCPU();
    const cfg = defaultPanelHydroConfig(true);
    cfg.solverIterations = 14;
    for (let w = 0; w < 3; w++) panelCpu.solve(builtHull.mesh, state, massProps, cfg, builtHull.sampler.length);

    const runs = 5;
    let accMs = 0;
    let activeN = 0;
    let kuttaN = 0;
    for (let r = 0; r < runs; r++) {
      state.quat = quatFromEulerZYX(0.15 + 0.003 * r, 0.01, 0.002 * r);
      const t0 = performance.now();
      const res = panelCpu.solve(builtHull.mesh, state, massProps, cfg, builtHull.sampler.length);
      accMs += performance.now() - t0;
      activeN = res.activePanelCount;
      kuttaN = res.kuttaEdges.length;
    }
    console.log(
      `${tpl.label.padEnd(34)} tris=${String(builtHull.mesh.triangleCount).padStart(4)}  BEM_N=${String(activeN).padStart(4)}  kutta=${String(kuttaN).padStart(3)}  VLM=${String(builtRig.initialSailMesh.panels.length).padStart(3)}  BEM_ms=${(accMs / runs).toFixed(2)}`,
    );
  }
}

main();
