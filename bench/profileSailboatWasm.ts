import * as path from 'node:path';
import { pathToFileURL } from 'node:url';
import { performance } from 'node:perf_hooks';
import { buildBlueprintMassItems, buildHullAssemblyFromBlueprint } from '../src/designer/hullBuilder';
import { buildRigFromBlueprint, computeBlueprintAutoTrim } from '../src/designer/rigBuilder';
import { STARTER_TEMPLATES } from '../src/designer/starterTemplates';
import { createVesselPresets } from '../src/geometry/hullPresets';
import { applyRudderDeflection, applyRuddersDeflection, HullMesh } from '../src/geometry/mesh';
import {
  BuiltSailMesh,
  SailTrimState,
  VesselSailPlan,
  buildSailMesh,
  computeAutoSailTrim,
  createSailPlanForRig,
} from '../src/geometry/sailplan';
import { quatFromEulerZYX } from '../src/math/quat';
import { vec3 } from '../src/math/vec3';
import { defaultAeroVlmConfig, defaultWindConfig } from '../src/physics/aeroVlmCpu';
import { computeITTC57FrictionCoeff, defaultHydroDamping } from '../src/physics/hydrostaticsCpu';
import { createKelvinWakeConfig } from '../src/physics/kelvinWakeCpu';
import { MassProperties, computeMassProperties } from '../src/physics/mass';
import { defaultPanelHydroConfig } from '../src/physics/panelHydroCpu';
import { GRAVITY, createRigidBodyState } from '../src/physics/rigidBody';
import { defaultSailClothConfig } from '../src/physics/sailClothCpu';
import { computeStabilityCurve } from '../src/physics/stability';
import { WasmPhysicsRuntime, loadWasmPhysicsRuntime } from '../src/physics/wasmPhysics';
import { createDefaultSeaState } from '../src/physics/waterSurface';

interface BenchVessel {
  name: string;
  mesh: HullMesh;
  massProps: MassProperties;
  length: number;
  draft: number;
  sailPlan: VesselSailPlan;
  trim: SailTrimState;
  sailMesh: BuiltSailMesh;
}

function buildBenchVessels(): BenchVessel[] {
  const out: BenchVessel[] = [];
  for (const preset of createVesselPresets()) {
    if (preset.rigStyle === 'none') continue;
    applyRudderDeflection(preset.basePositions, preset.mesh, preset.rudder, (8 * Math.PI) / 180);
    const massProps = computeMassProperties(preset.defaultMassItems);
    const sailPlan = createSailPlanForRig(preset.rigStyle);
    const trim = computeAutoSailTrim((85 * Math.PI) / 180, 0, preset.rigStyle);
    const sailMesh = buildSailMesh(sailPlan, trim, 2);
    out.push({
      name: preset.id,
      mesh: preset.mesh,
      massProps,
      length: preset.dimensions.length,
      draft: preset.dimensions.draftTotal,
      sailPlan,
      trim,
      sailMesh,
    });
  }
  const catTpl = STARTER_TEMPLATES.find((t) => t.label.toLowerCase().includes('catamaran'));
  if (catTpl) {
    const bp = catTpl.create();
    const hull = buildHullAssemblyFromBlueprint(bp);
    applyRuddersDeflection(hull.basePositions, hull.mesh, hull.rudders, (8 * Math.PI) / 180);
    const trim = computeBlueprintAutoTrim(bp, (85 * Math.PI) / 180, 0);
    const rig = buildRigFromBlueprint(bp, hull.sampler, hull.mesh.triangleCount, trim);
    const { massItems } = buildBlueprintMassItems(bp, hull, rig.rigMass);
    out.push({
      name: 'shipyard_catamaran',
      mesh: hull.mesh,
      massProps: computeMassProperties(massItems),
      length: hull.sampler.length,
      draft: hull.sampler.draftTotal,
      sailPlan: rig.sailPlan,
      trim,
      sailMesh: buildSailMesh(rig.sailPlan, trim, 2),
    });
  }
  return out;
}

async function benchRuntime(label: string, runtime: WasmPhysicsRuntime, vessels: BenchVessel[]): Promise<void> {
  if (runtime.isMultiThreaded) {
    // Allow pthread workers to finish booting before timing
    for (let i = 0; i < 40 && runtime.readyWorkers < runtime.numThreads - 1; i++) {
      await new Promise((r) => setTimeout(r, 15));
    }
  }
  const sea = createDefaultSeaState(0.5);
  const wind = defaultWindConfig(8.2, 85);

  console.log(`\n=== ${label} (target=${runtime.targetName}, threads=${runtime.numThreads}, readyWorkers=${runtime.readyWorkers}) ===\n`);
  console.log(
    'Vessel'.padEnd(20) +
      'Tris/BEM'.padStart(11) +
      'VLM/Clth'.padStart(11) +
      'Hydro'.padStart(8) +
      'Wake'.padStart(8) +
      'BEM(ms)'.padStart(9) +
      'VLM(ms)'.padStart(9) +
      'Cloth'.padStart(8) +
      'Full2x(ms)'.padStart(12) +
      'EstFPS'.padStart(8),
  );
  console.log('-'.repeat(104));

  for (const v of vessels) {
    const stab = computeStabilityCurve(v.mesh, v.massProps, 90, 15);
    const state = createRigidBodyState(
      vec3(0, 0, stab.equilibriumZ),
      quatFromEulerZYX((12 * Math.PI) / 180, (1 * Math.PI) / 180, 0),
      v.massProps,
    );
    const speed = 0.25 * Math.sqrt(GRAVITY * v.length);
    state.velCG = vec3(speed * Math.cos(0.08), -speed * Math.sin(0.08), 0);
    state.omega = vec3(0.02, -0.01, 0.03);

    const wakeCfg = createKelvinWakeConfig(v.length, v.draft, 128);
    const panelCfg = defaultPanelHydroConfig(true);
    panelCfg.solverIterations = 14;
    const aeroCfg = defaultAeroVlmConfig(true);
    aeroCfg.solverIterations = 16;
    const clothCfg = defaultSailClothConfig();
    const damping = defaultHydroDamping(true, true);
    damping.cnPush = 0.28;
    damping.cnPull = 0.16;
    damping.cfTangent = computeITTC57FrictionCoeff(speed, v.length);

    const eng = runtime.createVessel();
    eng.uploadHullMesh(v.mesh);
    eng.setWakeConfig(wakeCfg);
    eng.uploadSailMesh(v.sailMesh);

    // Warmup
    for (let w = 0; w < 6; w++) {
      state.posCG.x += speed * 0.016;
      state.quat = quatFromEulerZYX(((12 + 0.15 * Math.sin(w)) * Math.PI) / 180, 0.015, 0.002 * w);
      eng.stepKelvinWake(state, v.massProps, sea, w * 0.016, 0.016);
      eng.computeHydrostatics(state, v.massProps, sea, w * 0.016, damping, true);
      eng.solvePanelHydro(state, v.massProps, panelCfg, v.length);
      eng.solveAeroVlm(state, v.massProps, wind, aeroCfg, 0.016, true);
      eng.stepSailCloth(v.sailPlan, v.trim, v.sailMesh, state, v.massProps, null, 0.016, clothCfg);
    }

    const ITERS = 20;
    let hydroMs = 0, wakeMs = 0, bemMs = 0, vlmMs = 0, clothMs = 0;
    let bemN = 0;

    for (let it = 0; it < ITERS; it++) {
      state.posCG.x += speed * 0.016;
      state.quat = quatFromEulerZYX(
        ((12 + 0.2 * Math.sin(it)) * Math.PI) / 180,
        0.015 + 0.002 * Math.cos(it),
        0.003 * it,
      );

      let s = performance.now();
      eng.stepKelvinWake(state, v.massProps, sea, (it + 10) * 0.016, 0.016);
      wakeMs += performance.now() - s;

      s = performance.now();
      eng.computeHydrostatics(state, v.massProps, sea, (it + 10) * 0.016, damping, true);
      hydroMs += performance.now() - s;

      s = performance.now();
      const pr = eng.solvePanelHydro(state, v.massProps, panelCfg, v.length);
      bemMs += performance.now() - s;
      bemN = pr.activePanelCount;

      s = performance.now();
      eng.solveAeroVlm(state, v.massProps, wind, aeroCfg, 0.016, true);
      vlmMs += performance.now() - s;

      s = performance.now();
      eng.stepSailCloth(v.sailPlan, v.trim, v.sailMesh, state, v.massProps, null, 0.016, clothCfg);
      clothMs += performance.now() - s;
    }

    eng.destroy();

    hydroMs /= ITERS;
    wakeMs /= ITERS;
    bemMs /= ITERS;
    vlmMs /= ITERS;
    clothMs /= ITERS;
    const full2x = bemMs + vlmMs + clothMs + 2 * hydroMs + 2 * wakeMs;
    const estFps = Math.min(120, 1000 / Math.max(0.1, full2x));

    console.log(
      v.name.padEnd(20) +
        `${v.mesh.triangleCount}/${bemN}`.padStart(11) +
        `${v.sailMesh.panels.length}/${v.sailMesh.clothTopology?.vertCount ?? 0}`.padStart(11) +
        hydroMs.toFixed(2).padStart(8) +
        wakeMs.toFixed(2).padStart(8) +
        bemMs.toFixed(2).padStart(9) +
        vlmMs.toFixed(2).padStart(9) +
        clothMs.toFixed(2).padStart(8) +
        full2x.toFixed(2).padStart(12) +
        estFps.toFixed(0).padStart(8),
    );
  }
}

async function main(): Promise<void> {
  const vessels = buildBenchVessels();
  const wasmBaseUrl = pathToFileURL(path.resolve('public/wasm')).href + '/';
  const rtSt = await loadWasmPhysicsRuntime({ forceSingleThread: true, wasmBaseUrl });
  await benchRuntime('1. WASM SIMD128 Single-Threaded (1T)', rtSt, vessels);

  const rtMt = await loadWasmPhysicsRuntime({ forceMultiThread: true, threads: 4, wasmBaseUrl });
  await benchRuntime('2. WASM SIMD128 Multi-Threaded Pthreads (4T)', rtMt, vessels);
  rtMt.mod._ws_set_num_threads(1);
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
