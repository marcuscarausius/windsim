import './style.css';
import { VesselPreset, createVesselPresets } from './geometry/hullPresets';
import { applyRudderDeflection } from './geometry/mesh';
import {
  BuiltSailMesh,
  VesselSailPlan,
  buildSailMesh,
  computeAutoSailTrim,
  createSailPlanForRig,
  defaultSailTrim,
} from './geometry/sailplan';
import { quatFromEulerZYX, quatRotateVec3, quatToEulerZYX } from './math/quat';
import { v3Add, v3Cross, v3Dot, v3Len, v3Scale, v3Sub, vec3 } from './math/vec3';
import {
  AeroResult,
  AeroVlmCPU,
  WindConfig,
  defaultAeroVlmConfig,
  defaultWindConfig,
  evalTrueWindWorld,
} from './physics/aeroVlmCpu';
import { AeroVlmGPU } from './physics/aeroVlmGpu';
import {
  SailClothCPU,
  SailClothStepResult,
  defaultSailClothConfig,
} from './physics/sailClothCpu';
import { SailClothGPU } from './physics/sailClothGpu';
import {
  HydroResult,
  computeHydrostaticsCPU,
  computeITTC57FrictionCoeff,
  defaultHydroDamping,
} from './physics/hydrostaticsCpu';
import { HydrostaticsGPU } from './physics/hydrostaticsGpu';
import { KelvinWakeCPU, KelvinWakeConfig, createKelvinWakeConfig } from './physics/kelvinWakeCpu';
import { KelvinWakeGPU } from './physics/kelvinWakeGpu';
import { MassItem, MassProperties, computeMassProperties } from './physics/mass';
import {
  PanelHydroCPU,
  PanelHydroResult,
  defaultPanelHydroConfig,
} from './physics/panelHydroCpu';
import { PanelHydroGPU } from './physics/panelHydroGpu';
import {
  GRAVITY,
  RigidBodyState,
  SEAWATER_DENSITY,
  applyWorldImpulse,
  createRigidBodyState,
  gravityForce,
  isFiniteRigidBody,
  isFiniteVec3,
  remapStateForNewMassProps,
  stepRigidBodyStabilized,
} from './physics/rigidBody';
import { StabilitySummary, computeStabilityCurve } from './physics/stability';
import {
  WasmPhysicsRuntime,
  WasmVesselEngine,
  loadWasmPhysicsRuntime,
} from './physics/wasmPhysics';
import { createDefaultSeaState } from './physics/waterSurface';
import { OrbitCamera } from './render/orbitCamera';
import { RenderOptions, WebGPURenderer } from './render/webgpuRenderer';
import { DriveControlsState, HudController, SolverMode } from './ui/hud';

const KNOTS_TO_MS = 0.514444;

async function bootstrap(): Promise<void> {
  const canvas = document.getElementById('gpu-canvas') as HTMLCanvasElement;
  const hudRoot = document.getElementById('hud-root') as HTMLElement;

  const renderer = new WebGPURenderer(canvas);
  try {
    await renderer.init();
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    document.body.innerHTML = `
      <div class="error-overlay">
        <div class="error-box">
          <h2 style="margin-top:0;color:#f87171">WebGPU Initialization Error</h2>
          <p>${msg}</p>
          <p style="color:#94a3b8;font-size:13px">
            WindSim uses WebGPU compute shaders for real-time hydrodynamic and aerodynamic simulations.
            Open this page in Chrome 113+ or Edge 113+ with hardware acceleration enabled.
          </p>
        </div>
      </div>
    `;
    return;
  }

  const presets = createVesselPresets();
  let activePreset: VesselPreset = presets[0];

  let wakeConfig: KelvinWakeConfig = createKelvinWakeConfig(
    activePreset.dimensions.length,
    activePreset.dimensions.draftTotal,
    128,
  );
  const wakeGPU = new KelvinWakeGPU(renderer.device, wakeConfig);
  let wakeCPU = new KelvinWakeCPU(wakeConfig);
  const hydroGPU = new HydrostaticsGPU(renderer.device, wakeGPU.etaBandsBuffer);
  const panelGPU = new PanelHydroGPU(renderer.device);
  const panelCPU = new PanelHydroCPU();
  const aeroGPU = new AeroVlmGPU(renderer.device);
  const aeroCPU = new AeroVlmCPU();
  const clothGPU = new SailClothGPU(renderer.device);
  const clothCPU = new SailClothCPU();

  let wasmRuntime: WasmPhysicsRuntime | null = null;
  let wasmEngine: WasmVesselEngine | null = null;
  try {
    wasmRuntime = await loadWasmPhysicsRuntime();
    wasmEngine = wasmRuntime.createVessel();
  } catch (err) {
    console.warn('[WindSim] C++ WASM physics failed to load; keeping WebGPU compute:', err);
  }

  const panelConfig = defaultPanelHydroConfig(true);
  panelConfig.solverIterations = 14;
  const aeroConfig = defaultAeroVlmConfig(true);
  aeroConfig.solverIterations = 16;
  const clothConfig = defaultSailClothConfig();

  const camera = new OrbitCamera(canvas);
  const sea = createDefaultSeaState(0.0);
  const damping = defaultHydroDamping(true, true);
  let panelBemEnabled = true;
  let clothFsiEnabled = true;

  function syncDampingForActiveSolvers(): void {
    damping.cnPush = panelBemEnabled ? 0.28 : 0.75;
    damping.cnPull = panelBemEnabled ? 0.16 : 0.35;
    damping.longitudinalFormScale = damping.wakeEnabled ? 0.08 : 1.0;
  }
  syncDampingForActiveSolvers();

  let massItems: MassItem[] = cloneMassItems(activePreset.defaultMassItems);
  let massProps: MassProperties = computeMassProperties(massItems);
  let stability: StabilitySummary = computeStabilityCurve(activePreset.mesh, massProps, 160, 5);
  let bodyState: RigidBodyState = createRigidBodyState(
    vec3(0, 0, stability.equilibriumZ),
    quatFromEulerZYX(0, 0, 0),
    massProps,
  );

  let sailPlan: VesselSailPlan = createSailPlanForRig(activePreset.rigStyle);
  let sailMesh: BuiltSailMesh = buildSailMesh(sailPlan, defaultSailTrim(), 2);

  let solverMode: SolverMode = 'gpu';
  let paused = false;
  let stepOnceRequested = false;
  let simTime = 0;
  let appliedRudderDeg = 0;
  let lastTrimKey = '';
  let lastReefFrac = 0;

  let driveCtrl: DriveControlsState = {
    mode: 'sail',
    windSpeedKnots: 16,
    windFromDeg: 90,
    autoTrim: true,
    sailTrim: defaultSailTrim(),
    thrustN: 0,
    targetFroude: 0.35,
    rudderDeg: 0,
    sideWindFrac: 0,
  };

  let windConfig: WindConfig = defaultWindConfig(driveCtrl.windSpeedKnots * KNOTS_TO_MS, driveCtrl.windFromDeg);

  let renderOpts: RenderOptions = {
    vizMode: 0,
    waterAlpha: 0.72,
    showVectors: true,
    showMassBoxes: false,
    showSharpEdges: false,
    showWakeRibbons: true,
    wakeHeatmap: false,
    wakeEnabled: true,
    maxPressureScalePa: SEAWATER_DENSITY * GRAVITY * activePreset.dimensions.draftTotal * 1.15,
  };

  let lastHydro: HydroResult = computeHydrostaticsCPU(activePreset.mesh, bodyState, massProps, sea, 0, damping);
  let lastPanel: PanelHydroResult | null = null;
  let lastAero: AeroResult | null = null;
  let lastCloth: SailClothStepResult | null = null;

  function defaultMaxThrustFor(preset: VesselPreset): number {
    const totalMass = preset.defaultMassItems.reduce((s, m) => s + (m.enabled ? m.massKg : 0), 0);
    return Math.round((totalMass * GRAVITY * 0.045) / 500) * 500;
  }

  function applyRudderAngleIfChanged(): void {
    if (Math.abs(driveCtrl.rudderDeg - appliedRudderDeg) < 1e-4) return;
    appliedRudderDeg = driveCtrl.rudderDeg;
    applyRudderDeflection(
      activePreset.basePositions,
      activePreset.mesh,
      activePreset.rudder,
      (appliedRudderDeg * Math.PI) / 180,
    );
    renderer.updateHullVertices(activePreset.mesh);
    hydroGPU.updateVertexPositions(activePreset.mesh);
    wakeGPU.updateVertexPositions(activePreset.mesh);
    wasmEngine?.updateHullPositions(activePreset.mesh);
  }

  function rebuildSailsAndSparsIfTrimChanged(force = false): void {
    const t = driveCtrl.sailTrim;
    if (clothFsiEnabled && !force) {
      // In Cloth FSI mode, only rebuild rest mesh topology when reefing changes;
      // yard bracing & sheet lengths deform the live cloth dynamically every frame!
      if (Math.abs(t.reefFrac - lastReefFrac) > 0.01) {
        lastReefFrac = t.reefFrac;
        sailMesh = buildSailMesh(sailPlan, t, 2);
        clothGPU.uploadMeshTopology(sailMesh);
        clothCPU.initFromMesh(sailMesh);
        wasmEngine?.uploadSailMesh(sailMesh);
        const spars = sailPlan.buildSpars(t, sailMesh.positions, sailMesh.clothTopology);
        renderer.updateRigAndSailMeshes(spars, sailMesh);
      }
      return;
    }
    const key = `${t.yardBraceDeg.toFixed(1)}_${t.mainSheetDeg.toFixed(1)}_${t.jibSheetDeg.toFixed(1)}_${t.reefFrac.toFixed(2)}_${t.camberSign}_${clothFsiEnabled}`;
    if (!force && key === lastTrimKey) return;
    lastTrimKey = key;
    lastReefFrac = t.reefFrac;
    sailMesh = buildSailMesh(sailPlan, t, 2);
    clothGPU.uploadMeshTopology(sailMesh);
    clothCPU.initFromMesh(sailMesh);
    wasmEngine?.uploadSailMesh(sailMesh);
    const spars = sailPlan.buildSpars(t, sailMesh.positions, sailMesh.clothTopology);
    renderer.updateRigAndSailMeshes(spars, sailMesh);
  }

  function loadVessel(preset: VesselPreset): void {
    activePreset = preset;
    appliedRudderDeg = 0;
    applyRudderDeflection(preset.basePositions, preset.mesh, preset.rudder, 0);

    massItems = cloneMassItems(preset.defaultMassItems);
    massProps = computeMassProperties(massItems);
    stability = computeStabilityCurve(preset.mesh, massProps, 160, 5);

    const hasSails = preset.rigStyle !== 'none';
    const initFr = hasSails ? 0.22 : 0.34;
    const initSpeed = initFr * Math.sqrt(GRAVITY * preset.dimensions.length);

    bodyState = createRigidBodyState(
      vec3(0, 0, stability.equilibriumZ),
      quatFromEulerZYX(0, 0, 0),
      massProps,
    );
    bodyState.velCG = vec3(initSpeed, 0, 0);

    const maxThrustN = defaultMaxThrustFor(preset);
    const defaultWindDeg = preset.rigStyle === 'frigate' ? 115 : 85; // Broad/beam reach for frigate, beam/close reach for sloop/cutter!
    const initTrim = computeAutoSailTrim((defaultWindDeg * Math.PI) / 180, 0, preset.rigStyle);

    driveCtrl = {
      mode: hasSails ? 'sail' : 'tow',
      windSpeedKnots: 16,
      windFromDeg: defaultWindDeg,
      autoTrim: true,
      sailTrim: initTrim,
      thrustN: Math.round(maxThrustN * 0.35),
      targetFroude: 0.36,
      rudderDeg: 0,
      sideWindFrac: 0,
    };
    windConfig = defaultWindConfig(driveCtrl.windSpeedKnots * KNOTS_TO_MS, driveCtrl.windFromDeg);

    sailPlan = createSailPlanForRig(preset.rigStyle);
    sailMesh = buildSailMesh(sailPlan, driveCtrl.sailTrim, 2);
    clothGPU.uploadMeshTopology(sailMesh);
    clothCPU.initFromMesh(sailMesh);
    const spars = sailPlan.buildSpars(driveCtrl.sailTrim, sailMesh.positions, sailMesh.clothTopology);
    lastTrimKey = '';
    lastReefFrac = driveCtrl.sailTrim.reefFrac;

    wakeConfig = createKelvinWakeConfig(preset.dimensions.length, preset.dimensions.draftTotal, 128);
    wakeGPU.setConfig(wakeConfig);
    wakeGPU.uploadMesh(preset.mesh);
    wakeCPU = new KelvinWakeCPU(wakeConfig);
    panelGPU.reset();
    panelCPU.reset();
    aeroGPU.reset();
    aeroCPU.reset();
    clothGPU.reset();
    if (wasmEngine) {
      wasmEngine.reset();
      wasmEngine.uploadHullMesh(preset.mesh);
      wasmEngine.setWakeConfig(wakeConfig);
      wasmEngine.uploadSailMesh(sailMesh);
    }
    lastPanel = null;
    lastAero = null;
    lastCloth = null;

    renderOpts.maxPressureScalePa = SEAWATER_DENSITY * GRAVITY * preset.dimensions.draftTotal * 1.15;

    hydroGPU.uploadMesh(preset.mesh);
    renderer.setVesselMeshes(
      preset.mesh,
      spars,
      sailMesh,
      hydroGPU.triMetricsBuffer,
      wakeGPU.etaBandsBuffer,
      panelGPU.triCpBuffer,
      aeroGPU.panelCpBuffer,
    );
    camera.setFrameForVessel(preset.dimensions.length);
    camera.yaw = -2.28;
    camera.pitch = 0.28;
    camera.targetOffset = vec3(0, 0, preset.dimensions.length * (hasSails ? 0.16 : 0.05));

    hydroGPU.dispatchMetricsOnly(bodyState, massProps, sea, simTime, damping, wakeConfig);
    lastHydro = computeHydrostaticsCPU(preset.mesh, bodyState, massProps, sea, simTime, damping, false, wakeCPU);
    hud.setVesselInfo(preset, massItems, stability, driveCtrl, maxThrustN);
  }

  let extraGunsCount = 0;

  const hud = new HudController(hudRoot, presets, activePreset, renderOpts, driveCtrl, {
    onSelectPreset: (id) => {
      const found = presets.find((p) => p.id === id);
      if (found) {
        extraGunsCount = 0;
        loadVessel(found);
      }
    },
    onSolverModeChange: (mode) => {
      if (mode === 'wasm' && !wasmEngine) return;
      solverMode = mode;
      wakeGPU.reset();
      wakeCPU.reset();
      panelGPU.reset();
      panelCPU.reset();
      aeroGPU.reset();
      aeroCPU.reset();
      wasmEngine?.reset();
      if (mode === 'gpu') {
        clothGPU.syncStateFromMesh(sailMesh);
      } else if (mode === 'wasm') {
        wasmEngine?.uploadSailMesh(sailMesh);
        wasmEngine?.syncSailPositions(sailMesh);
      } else {
        clothCPU.initFromMesh(sailMesh);
      }
    },
    onRunParityCheck: async () => {
      const snapMesh = activePreset.mesh;
      const snapMass = massProps;
      const snapTime = simTime;
      const snapState: RigidBodyState = {
        posCG: { ...bodyState.posCG },
        quat: { ...bodyState.quat },
        velCG: { ...bodyState.velCG },
        angMom: { ...bodyState.angMom },
        omega: { ...bodyState.omega },
      };
      const parityDamp = { ...damping, wakeEnabled: false };
      const parityWasm = wasmRuntime ? wasmRuntime.createVessel() : null;
      if (parityWasm) {
        parityWasm.uploadHullMesh(snapMesh);
        parityWasm.setWakeConfig(wakeConfig);
      }

      try {
        // 1. Hydrostatics CPU vs WASM vs GPU
        const t0 = performance.now();
        const cpuH = computeHydrostaticsCPU(snapMesh, snapState, snapMass, sea, snapTime, parityDamp);
        const cpuHMs = performance.now() - t0;
        let wasmHLine = '';
        if (parityWasm) {
          const tw0 = performance.now();
          const wasmH = parityWasm.computeHydrostatics(snapState, snapMass, sea, snapTime, parityDamp, false);
          const wasmHMs = performance.now() - tw0;
          const whErr = v3Len(v3Sub(wasmH.forceWorld, cpuH.forceWorld)) / Math.max(1, v3Len(cpuH.forceWorld));
          wasmHLine = ` · WASM ${wasmHMs.toFixed(2)}ms (${(whErr * 100).toExponential(1)}%)`;
        }
        const t1 = performance.now();
        const gpuH = await hydroGPU.compute(snapState, snapMass, sea, snapTime, parityDamp, wakeConfig);
        const gpuHMs = performance.now() - t1;
        const hFErr = v3Len(v3Sub(gpuH.forceWorld, cpuH.forceWorld)) / Math.max(1, v3Len(cpuH.forceWorld));

        // 2. Kelvin Wake CPU vs WASM
        let wakeLine = 'Wake (128²): (WASM unavailable)';
        if (parityWasm) {
          const refWake = new KelvinWakeCPU(wakeConfig);
          const twc0 = performance.now();
          refWake.scatterHullSources(snapMesh, snapState, snapMass, sea, snapTime);
          refWake.stepSpectral(0.016, snapState.posCG.x, snapState.posCG.y);
          const cpuWMs = performance.now() - twc0;
          const tww0 = performance.now();
          parityWasm.stepKelvinWake(snapState, snapMass, sea, snapTime, 0.016);
          const wasmWMs = performance.now() - tww0;
          const wSurf = parityWasm.getWakeEtaSurface();
          let wDiff = 0, wRef = 0;
          for (let i = 0; i < refWake.etaSurface.length; i++) {
            const d = wSurf[i] - refWake.etaSurface[i];
            wDiff += d * d;
            wRef += refWake.etaSurface[i] * refWake.etaSurface[i];
          }
          const wErr = Math.sqrt(wDiff) / Math.max(1e-6, Math.sqrt(wRef));
          wakeLine = `Wake (128²): CPU ${cpuWMs.toFixed(1)}ms · WASM ${wasmWMs.toFixed(2)}ms | η ${(wErr * 100).toExponential(1)}%`;
        }

        // 3. 3D Hull BEM CPU vs WASM vs GPU
        const pCfg = { ...panelConfig, solverIterations: 18 };
        const tp0 = performance.now();
        const cpuP = new PanelHydroCPU().solve(snapMesh, snapState, snapMass, pCfg, activePreset.dimensions.length);
        const cpuPMs = performance.now() - tp0;
        let wasmPLine = '';
        if (parityWasm) {
          const tpw0 = performance.now();
          const wasmP = parityWasm.solvePanelHydro(snapState, snapMass, pCfg, activePreset.dimensions.length);
          const wasmPMs = performance.now() - tpw0;
          const wpErr = v3Len(v3Sub(wasmP.forceWorld, cpuP.forceWorld)) / Math.max(10, v3Len(cpuP.forceWorld));
          wasmPLine = ` · WASM ${wasmPMs.toFixed(1)}ms (${(wpErr * 100).toExponential(1)}%)`;
        }
        panelGPU.reset();
        const tp1 = performance.now();
        const gpuP = await panelGPU.solve(snapMesh, snapState, snapMass, pCfg, activePreset.dimensions.length);
        const gpuPMs = performance.now() - tp1;
        const pFErr = v3Len(v3Sub(gpuP.forceWorld, cpuP.forceWorld)) / Math.max(10, v3Len(cpuP.forceWorld));

        // 4 & 5. 3D Sail UVLM + XPBD Cloth
        let aeroLine = '3D UVLM: (no sails on preset)';
        let clothLine = 'XPBD Cloth: (no sails on preset)';
        if (sailMesh.panels.length > 0 && windConfig.trueWindSpeed10 > 0.1) {
          const aCfg = { ...aeroConfig, solverIterations: 18 };
          const ta0 = performance.now();
          const cpuA = new AeroVlmCPU().solve(sailMesh, snapState, snapMass, windConfig, aCfg, 0.016);
          const cpuAMs = performance.now() - ta0;
          let wasmALine = '';
          if (parityWasm) {
            parityWasm.uploadSailMesh(sailMesh);
            parityWasm.syncSailPositions(sailMesh);
            const taw0 = performance.now();
            const wasmA = parityWasm.solveAeroVlm(snapState, snapMass, windConfig, aCfg, 0.016, false);
            const wasmAMs = performance.now() - taw0;
            const waErr = v3Len(v3Sub(wasmA.forceWorld, cpuA.forceWorld)) / Math.max(1, v3Len(cpuA.forceWorld));
            wasmALine = ` · WASM ${wasmAMs.toFixed(2)}ms (${(waErr * 100).toExponential(1)}%)`;
          }
          aeroGPU.reset();
          const ta1 = performance.now();
          const gpuA = await aeroGPU.solve(sailMesh, snapState, snapMass, windConfig, aCfg, 0.016);
          const gpuAMs = performance.now() - ta1;
          const aFErr = v3Len(v3Sub(gpuA.forceWorld, cpuA.forceWorld)) / Math.max(1, v3Len(cpuA.forceWorld));
          aeroLine = `3D UVLM (${gpuA.panelCount}s): CPU ${cpuAMs.toFixed(1)}ms${wasmALine} · GPU ${gpuAMs.toFixed(1)}ms (${(aFErr * 100).toExponential(1)}%)`;

          if (sailMesh.clothTopology) {
            const trimSnap = { ...driveCtrl.sailTrim };
            const cpuMesh = buildSailMesh(sailPlan, trimSnap, 2);
            const gpuMesh = buildSailMesh(sailPlan, trimSnap, 2);
            const parityClothCpu = new SailClothCPU();
            parityClothCpu.initFromMesh(cpuMesh);
            const parityClothGpu = new SailClothGPU(renderer.device);
            parityClothGpu.uploadMeshTopology(gpuMesh);

            const tc0 = performance.now();
            parityClothCpu.step(sailPlan, trimSnap, cpuMesh, snapState, cpuA.panelForces, 0.016, clothConfig);
            const cpuCMs = performance.now() - tc0;

            let wasmCLine = '';
            if (parityWasm) {
              const wasmMesh = buildSailMesh(sailPlan, trimSnap, 2);
              parityWasm.uploadSailMesh(wasmMesh);
              const tcw0 = performance.now();
              parityWasm.stepSailCloth(
                sailPlan,
                trimSnap,
                wasmMesh,
                snapState,
                snapMass,
                cpuA.panelForces,
                0.016,
                clothConfig,
              );
              const wasmCMs = performance.now() - tcw0;
              let wDiff = 0, wRef = 0;
              for (let i = 0; i < cpuMesh.positions.length; i++) {
                const d = wasmMesh.positions[i] - cpuMesh.positions[i];
                wDiff += d * d;
                wRef += cpuMesh.positions[i] * cpuMesh.positions[i];
              }
              const wcErr = Math.sqrt(wDiff) / Math.max(1e-4, Math.sqrt(wRef));
              wasmCLine = ` · WASM ${wasmCMs.toFixed(2)}ms (${(wcErr * 100).toExponential(1)}%)`;
            }

            const tc1 = performance.now();
            await parityClothGpu.step(sailPlan, trimSnap, gpuMesh, snapState, cpuA.panelForces, 0.016, clothConfig);
            const gpuCMs = performance.now() - tc1;
            parityClothGpu.destroy();

            let diffSq = 0;
            let refSq = 0;
            for (let i = 0; i < cpuMesh.positions.length; i++) {
              const d = gpuMesh.positions[i] - cpuMesh.positions[i];
              diffSq += d * d;
              refSq += cpuMesh.positions[i] * cpuMesh.positions[i];
            }
            const cRelErr = Math.sqrt(diffSq) / Math.max(1e-4, Math.sqrt(refSq));
            clothLine = `XPBD Cloth (${cpuMesh.clothTopology?.vertCount ?? 0}v): CPU ${cpuCMs.toFixed(1)}ms${wasmCLine} · GPU ${gpuCMs.toFixed(1)}ms (${(cRelErr * 100).toExponential(1)}%)`;
          }
        }

        return [
          `Hydro (${snapMesh.triangleCount}t): CPU ${cpuHMs.toFixed(1)}ms${wasmHLine} · GPU ${gpuHMs.toFixed(1)}ms (${(hFErr * 100).toExponential(1)}%)`,
          wakeLine,
          `3D BEM (${gpuP.activePanelCount}p): CPU ${cpuPMs.toFixed(0)}ms${wasmPLine} · GPU ${gpuPMs.toFixed(1)}ms (${(pFErr * 100).toExponential(1)}%)`,
          aeroLine,
          clothLine,
        ].join('\n');
      } finally {
        parityWasm?.destroy();
      }
    },
    onRenderOptionsChange: (opts) => {
      renderOpts = opts;
    },
    onWaveScaleChange: (scale) => {
      sea.waveScale = scale;
    },
    onDriveControlsChange: (ctrl) => {
      driveCtrl = ctrl;
      windConfig.trueWindSpeed10 = ctrl.windSpeedKnots * KNOTS_TO_MS;
      windConfig.trueWindFromRad = (ctrl.windFromDeg * Math.PI) / 180;
      applyRudderAngleIfChanged();
      if (!ctrl.autoTrim) {
        rebuildSailsAndSparsIfTrimChanged();
      }
    },
    onSetRelativeWindAngle: (twaDeg) => {
      // Set true wind FROM angle relative to current ship heading (+twaDeg = from Port side)
      const yawDeg = (quatToEulerZYX(bodyState.quat).yaw * 180) / Math.PI;
      const worldFromDeg = (((yawDeg + twaDeg) % 360) + 360) % 360;
      driveCtrl.windFromDeg = worldFromDeg;
      windConfig.trueWindFromRad = (worldFromDeg * Math.PI) / 180;
      hud.syncLiveTrimAndRudder(driveCtrl);
    },
    onWakeEnabledChange: (enabled) => {
      damping.wakeEnabled = enabled;
      syncDampingForActiveSolvers();
      if (!enabled) {
        wakeGPU.reset();
        wakeCPU.reset();
        wasmEngine?.resetWake();
      }
    },
    onPanelBemEnabledChange: (enabled) => {
      panelBemEnabled = enabled;
      syncDampingForActiveSolvers();
      if (!enabled) {
        lastPanel = null;
        panelGPU.reset();
        panelCPU.reset();
        wasmEngine?.resetPanel();
      }
    },
    onClothFsiEnabledChange: (enabled) => {
      clothFsiEnabled = enabled;
      if (!enabled) {
        lastCloth = null;
        if (sailMesh.velocities) sailMesh.velocities.fill(0);
      }
      rebuildSailsAndSparsIfTrimChanged(true);
    },
    onFreeWakeEnabledChange: (enabled) => {
      aeroConfig.enableFreeWake = enabled;
      aeroGPU.freeWake.reset();
      aeroCPU.freeWake.reset();
      wasmEngine?.resetFreeWake();
    },
    onHeelTest: (deg) => {
      const rad = (deg * Math.PI) / 180;
      const curYaw = quatToEulerZYX(bodyState.quat).yaw;
      bodyState.quat = quatFromEulerZYX(rad, 0, curYaw);
      bodyState.omega = vec3(0, 0, 0);
      bodyState.angMom = vec3(0, 0, 0);
    },
    onDropTest: () => {
      bodyState.posCG.z += 2.0;
    },
    onRollImpulse: () => {
      const rollImpulse = massProps.inertiaBody[0] * 0.42;
      applyWorldImpulse(bodyState, massProps, vec3(0, 0, 0), vec3(rollImpulse, 0, 0));
    },
    onResetEquilibrium: () => {
      hud.setWasmStatus(Boolean(wasmRuntime), wasmRuntime ? wasmRuntime.shortLabel : 'C++ WASM', false);
  loadVessel(activePreset);
    },
    onTogglePause: () => {
      paused = !paused;
      return paused;
    },
    onStepOnce: () => {
      paused = true;
      stepOnceRequested = true;
    },
    onMassItemsChanged: (updated) => {
      const oldMass = massProps;
      massItems = cloneMassItems(updated);
      massProps = computeMassProperties(massItems);
      remapStateForNewMassProps(bodyState, oldMass, massProps);
      stability = computeStabilityCurve(activePreset.mesh, massProps, 160, 5);
      const { roll } = quatToEulerZYX(bodyState.quat);
      hud.updateStability(stability, Math.abs((roll * 180) / Math.PI));
    },
    onResetMassItems: () => {
      extraGunsCount = 0;
      const oldMass = massProps;
      massItems = cloneMassItems(activePreset.defaultMassItems);
      massProps = computeMassProperties(massItems);
      remapStateForNewMassProps(bodyState, oldMass, massProps);
      stability = computeStabilityCurve(activePreset.mesh, massProps, 160, 5);
      hud.setMassItems(massItems);
      hud.updateStability(stability, 0);
    },
    onAddDeckCannons: () => {
      extraGunsCount++;
      const oldMass = massProps;
      const isFrigate = activePreset.id === 'frigate';
      const addKg = isFrigate ? 35000 : 850;
      const zDeck = activePreset.dimensions.freeboard * 0.95;
      const newItem: MassItem = {
        id: `extra_deck_${extraGunsCount}`,
        name: isFrigate ? `Upper Deck Guns #${extraGunsCount}` : `Deck Cargo #${extraGunsCount}`,
        category: 'cannons',
        massKg: addKg,
        position: vec3(0, 0, zDeck),
        size: isFrigate ? vec3(18, 5.5, 1.1) : vec3(3.5, 1.8, 0.7),
        enabled: true,
      };
      massItems = [...massItems, newItem];
      massProps = computeMassProperties(massItems);
      remapStateForNewMassProps(bodyState, oldMass, massProps);
      stability = computeStabilityCurve(activePreset.mesh, massProps, 160, 5);
      hud.setMassItems(massItems);
      const { roll } = quatToEulerZYX(bodyState.quat);
      hud.updateStability(stability, Math.abs((roll * 180) / Math.PI));
    },
  });

  // Keyboard helm shortcuts (A/D or Left/Right for rudder, Space to center)
  window.addEventListener('keydown', (e) => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
    if (e.key === 'a' || e.key === 'A' || e.key === 'ArrowLeft') {
      driveCtrl.rudderDeg = Math.min(32, driveCtrl.rudderDeg + 3);
      applyRudderAngleIfChanged();
      hud.syncLiveTrimAndRudder(driveCtrl);
    } else if (e.key === 'd' || e.key === 'D' || e.key === 'ArrowRight') {
      driveCtrl.rudderDeg = Math.max(-32, driveCtrl.rudderDeg - 3);
      applyRudderAngleIfChanged();
      hud.syncLiveTrimAndRudder(driveCtrl);
    } else if (e.key === ' ') {
      e.preventDefault();
      driveCtrl.rudderDeg = 0;
      applyRudderAngleIfChanged();
      hud.syncLiveTrimAndRudder(driveCtrl);
    }
  });

  hud.setWasmStatus(Boolean(wasmRuntime), wasmRuntime ? wasmRuntime.shortLabel : 'C++ WASM', false);
  loadVessel(activePreset);

  let prevPerf = performance.now();
  let fpsSmooth = 60;
  let computeMsSmooth = 2.0;
  let hudTimer = 0;
  let frameInFlight = false;

  async function frame(now: number): Promise<void> {
    if (frameInFlight) {
      requestAnimationFrame(frame);
      return;
    }
    frameInFlight = true;

    try {
      const frameDt = Math.min(0.05, Math.max(0.001, (now - prevPerf) / 1000));
      prevPerf = now;
      fpsSmooth = fpsSmooth * 0.9 + (1 / frameDt) * 0.1;

      const shouldStep = !paused || stepOnceRequested;
      if (shouldStep) {
        stepOnceRequested = false;
        const substeps = solverMode === 'cpu' ? 1 : 2;
        const dt = Math.min(frameDt, 1 / 45) / substeps;
        const tCompStart = performance.now();

        // Update sail trim & leeward sheet tack tracking for current apparent wind angle
        if (driveCtrl.mode === 'sail' && sailPlan.sails.length > 0) {
          const fwdW = quatRotateVec3(bodyState.quat, vec3(1, 0, 0));
          const portW = quatRotateVec3(bodyState.quat, vec3(0, 1, 0));
          const tw10 = evalTrueWindWorld(10.0, windConfig);
          const aw10 = v3Sub(tw10, bodyState.velCG);
          const awaRad = Math.atan2(-v3Dot(aw10, portW), -v3Dot(aw10, fwdW));

          if (driveCtrl.autoTrim) {
            const targetTrim = computeAutoSailTrim(awaRad, driveCtrl.sailTrim.reefFrac, activePreset.rigStyle);
            // Smoothly slew yards & sheets (feels like real crew sheeting/bracing!)
            const alpha = Math.min(1, frameDt * 3.5);
            driveCtrl.sailTrim.yardBraceDeg += (targetTrim.yardBraceDeg - driveCtrl.sailTrim.yardBraceDeg) * alpha;
            driveCtrl.sailTrim.mainSheetDeg += (targetTrim.mainSheetDeg - driveCtrl.sailTrim.mainSheetDeg) * alpha;
            driveCtrl.sailTrim.jibSheetDeg += (targetTrim.jibSheetDeg - driveCtrl.sailTrim.jibSheetDeg) * alpha;
            driveCtrl.sailTrim.vangFrac =
              (driveCtrl.sailTrim.vangFrac ?? 0.75) +
              ((targetTrim.vangFrac ?? 0.75) - (driveCtrl.sailTrim.vangFrac ?? 0.75)) * alpha;
            driveCtrl.sailTrim.jibCarFrac =
              (driveCtrl.sailTrim.jibCarFrac ?? 0) +
              ((targetTrim.jibCarFrac ?? 0) - (driveCtrl.sailTrim.jibCarFrac ?? 0)) * alpha;
            driveCtrl.sailTrim.camberSign = targetTrim.camberSign;
          } else {
            // Manual sheet-ease mode: keep active leeward tack side aligned with apparent wind
            // (±5° hysteresis around head-to-wind so manual sheets never snap into the wind!)
            if (awaRad > 0.087) {
              driveCtrl.sailTrim.camberSign = -1; // Wind from Port -> leeward is Starboard
            } else if (awaRad < -0.087) {
              driveCtrl.sailTrim.camberSign = 1; // Wind from Stbd -> leeward is Port
            }
            const lee = driveCtrl.sailTrim.camberSign < 0 ? -1 : 1;
            if (activePreset.rigStyle === 'frigate') {
              const spankerEase = Math.max(10, Math.min(72, Math.abs(driveCtrl.sailTrim.yardBraceDeg) * 0.75 + 10));
              driveCtrl.sailTrim.mainSheetDeg = lee * spankerEase;
            } else {
              driveCtrl.sailTrim.mainSheetDeg = lee * Math.abs(driveCtrl.sailTrim.mainSheetDeg);
            }
            driveCtrl.sailTrim.jibSheetDeg = lee * Math.max(8, Math.abs(driveCtrl.sailTrim.jibSheetDeg));
          }
          rebuildSailsAndSparsIfTrimChanged();
        }

        // Solve 3D Hull BEM + 3D Sail VLM once per rendered frame (60 Hz)
        if (panelBemEnabled) {
          if (solverMode === 'gpu') {
            lastPanel = await panelGPU.solve(
              activePreset.mesh,
              bodyState,
              massProps,
              panelConfig,
              activePreset.dimensions.length,
            );
          } else if (solverMode === 'wasm' && wasmEngine) {
            lastPanel = wasmEngine.solvePanelHydro(
              bodyState,
              massProps,
              panelConfig,
              activePreset.dimensions.length,
            );
            panelGPU.uploadCpuCp(lastPanel.triCp);
          } else {
            lastPanel = panelCPU.solve(
              activePreset.mesh,
              bodyState,
              massProps,
              panelConfig,
              activePreset.dimensions.length,
            );
            panelGPU.uploadCpuCp(lastPanel.triCp);
          }
        } else {
          lastPanel = null;
        }

        if (driveCtrl.mode === 'sail' && sailMesh.panels.length > 0) {
          const dtAero = Math.min(frameDt, 1 / 35);
          if (solverMode === 'gpu') {
            lastAero = await aeroGPU.solve(sailMesh, bodyState, massProps, windConfig, aeroConfig, dtAero);
          } else if (solverMode === 'wasm' && wasmEngine) {
            lastAero = wasmEngine.solveAeroVlm(
              bodyState,
              massProps,
              windConfig,
              aeroConfig,
              dtAero,
              clothFsiEnabled && Boolean(sailMesh.clothTopology),
            );
            aeroGPU.uploadCpuCp(lastAero.panelCp);
          } else {
            lastAero = aeroCPU.solve(sailMesh, bodyState, massProps, windConfig, aeroConfig, dtAero);
            aeroGPU.uploadCpuCp(lastAero.panelCp);
          }

          // Two-Way Coupled XPBD Cloth Sail FSI: live UVLM panel forces deform sailcloth & articulate booms/gaffs!
          if (clothFsiEnabled && sailMesh.clothTopology) {
            const forcesForCloth = lastAero ? lastAero.panelForces : null;
            if (solverMode === 'gpu') {
              lastCloth = await clothGPU.step(
                sailPlan,
                driveCtrl.sailTrim,
                sailMesh,
                bodyState,
                forcesForCloth,
                dtAero,
                clothConfig,
              );
            } else if (solverMode === 'wasm' && wasmEngine) {
              lastCloth = wasmEngine.stepSailCloth(
                sailPlan,
                driveCtrl.sailTrim,
                sailMesh,
                bodyState,
                massProps,
                null,
                dtAero,
                clothConfig,
              );
            } else {
              lastCloth = clothCPU.step(
                sailPlan,
                driveCtrl.sailTrim,
                sailMesh,
                bodyState,
                forcesForCloth,
                dtAero,
                clothConfig,
              );
            }
            renderer.updateSailClothVertices(sailMesh);
            const liveSpars = sailPlan.buildSpars(driveCtrl.sailTrim, sailMesh.positions, sailMesh.clothTopology);
            renderer.updateRigMesh(liveSpars);
          } else {
            lastCloth = null;
          }
        } else {
          lastAero = null;
          lastCloth = null;
        }

        for (let s = 0; s < substeps; s++) {
          simTime += dt;

          const fwdWorld = quatRotateVec3(bodyState.quat, vec3(1, 0, 0));
          const fwdHorizLen = Math.hypot(fwdWorld.x, fwdWorld.y);
          const fwdH =
            fwdHorizLen > 1e-4 ? vec3(fwdWorld.x / fwdHorizLen, fwdWorld.y / fwdHorizLen, 0) : vec3(1, 0, 0);
          const portH = vec3(-fwdH.y, fwdH.x, 0);
          const speedFwd = v3Dot(bodyState.velCG, fwdH);
          damping.cfTangent = computeITTC57FrictionCoeff(speedFwd, activePreset.dimensions.length);

          if (solverMode === 'gpu') {
            if (damping.wakeEnabled) {
              wakeGPU.step(bodyState, massProps, sea, simTime, dt);
            }
            lastHydro = await hydroGPU.compute(bodyState, massProps, sea, simTime, damping, wakeConfig);
          } else if (solverMode === 'wasm' && wasmEngine) {
            const isLastSub = s === substeps - 1;
            if (damping.wakeEnabled) {
              const packedWake = wasmEngine.stepKelvinWake(bodyState, massProps, sea, simTime, dt);
              if (isLastSub) wakeGPU.uploadBandsPacked(packedWake);
            }
            lastHydro = wasmEngine.computeHydrostatics(bodyState, massProps, sea, simTime, damping, isLastSub);
            if (isLastSub && lastHydro.triMetrics) {
              hydroGPU.uploadCpuTriMetrics(lastHydro.triMetrics);
            }
          } else {
            if (damping.wakeEnabled) {
              wakeCPU.scatterHullSources(activePreset.mesh, bodyState, massProps, sea, simTime);
              wakeCPU.stepSpectral(dt, bodyState.posCG.x, bodyState.posCG.y);
              wakeGPU.uploadBandsFromCPU(
                wakeCPU.etaBands[0],
                wakeCPU.etaBands[1],
                wakeCPU.etaBands[2],
                wakeCPU.etaSurface,
              );
            }
            lastHydro = computeHydrostaticsCPU(
              activePreset.mesh,
              bodyState,
              massProps,
              sea,
              simTime,
              damping,
              false,
              damping.wakeEnabled ? wakeCPU : undefined,
            );
          }

          const hydroOk = isFiniteVec3(lastHydro.forceWorld) && isFiniteVec3(lastHydro.torqueWorld);
          if (!hydroOk) {
            console.warn('[WindSim] Non-finite hydro result detected; resetting wake buffers.');
            wakeGPU.reset();
            wakeCPU.reset();
            wasmEngine?.resetWake();
          }
          let totalForce = hydroOk ? v3Add(lastHydro.forceWorld, gravityForce(massProps)) : vec3(0, 0, 0);
          let totalTorque = hydroOk ? lastHydro.torqueWorld : vec3(0, 0, 0);

          if (lastPanel) {
            if (isFiniteVec3(lastPanel.forceWorld) && isFiniteVec3(lastPanel.torqueWorld)) {
              totalForce = v3Add(totalForce, lastPanel.forceWorld);
              totalTorque = v3Add(totalTorque, lastPanel.torqueWorld);
            } else {
              console.warn('[WindSim] Non-finite 3D BEM result detected; resetting BEM warm-start.');
              panelGPU.reset();
              panelCPU.reset();
              wasmEngine?.resetPanel();
              lastPanel = null;
            }
          }

          if (driveCtrl.mode === 'sail') {
            if (lastAero) {
              if (isFiniteVec3(lastAero.forceWorld) && isFiniteVec3(lastAero.torqueWorld)) {
                totalForce = v3Add(totalForce, lastAero.forceWorld);
                totalTorque = v3Add(totalTorque, lastAero.torqueWorld);
              } else {
                console.warn('[WindSim] Non-finite 3D Aero VLM result detected; resetting VLM warm-start.');
                aeroGPU.reset();
                aeroCPU.reset();
                wasmEngine?.resetAero();
                lastAero = null;
              }
            }
          } else {
            // Towing Tank / Thrust modes
            let driveForceMag = 0;
            if (driveCtrl.mode === 'thrust') {
              driveForceMag = driveCtrl.thrustN;
            } else {
              const targetU = driveCtrl.targetFroude * Math.sqrt(GRAVITY * activePreset.dimensions.length);
              const speedErr = targetU - speedFwd;
              const hydroOppose = -v3Dot(v3Sub(totalForce, gravityForce(massProps)), fwdH);
              const kp = massProps.totalMassKg * 1.4;
              driveForceMag = Math.max(-massProps.totalMassKg * 2.0, hydroOppose + kp * speedErr);
            }
            totalForce = v3Add(totalForce, v3Scale(fwdH, driveForceMag));

            if (driveCtrl.sideWindFrac > 0.005) {
              const fSideMag = massProps.totalMassKg * GRAVITY * 0.042 * driveCtrl.sideWindFrac;
              const sideWindF = v3Scale(portH, fSideMag);
              const ceOffsetWorld = quatRotateVec3(bodyState.quat, vec3(0, 0, activePreset.dimensions.freeboard * 1.65));
              totalForce = v3Add(totalForce, sideWindF);
              totalTorque = v3Add(totalTorque, v3Cross(ceOffsetWorld, sideWindF));
            }
          }

          if (solverMode === 'wasm' && wasmEngine) {
            wasmEngine.stepRigidBodyStabilized(bodyState, massProps, totalForce, totalTorque, dt);
          } else {
            stepRigidBodyStabilized(bodyState, massProps, totalForce, totalTorque, dt);
          }

          if (!isFiniteRigidBody(bodyState)) {
            console.warn('[WindSim] Non-finite rigid body state recovered to equilibrium.');
            hud.setWasmStatus(Boolean(wasmRuntime), wasmRuntime ? wasmRuntime.shortLabel : 'C++ WASM', false);
  loadVessel(activePreset);
            break;
          }
        }

        if (solverMode === 'cpu') {
          hydroGPU.dispatchMetricsOnly(bodyState, massProps, sea, simTime, damping, wakeConfig);
        }

        const compMs = performance.now() - tCompStart;
        computeMsSmooth = computeMsSmooth * 0.85 + compMs * 0.15;
      } else {
        hydroGPU.dispatchMetricsOnly(bodyState, massProps, sea, simTime, damping, wakeConfig);
      }

      renderer.render(
        camera,
        bodyState,
        massProps,
        massItems,
        lastHydro,
        lastPanel,
        lastAero,
        driveCtrl.mode === 'sail' ? windConfig : null,
        sea,
        wakeConfig,
        simTime,
        renderOpts,
        activePreset.dimensions.length,
      );

      hudTimer += frameDt;
      if (hudTimer >= 0.08) {
        hudTimer = 0;
        const euler = quatToEulerZYX(bodyState.quat);
        const fwdWorld = quatRotateVec3(bodyState.quat, vec3(1, 0, 0));
        const fl = Math.hypot(fwdWorld.x, fwdWorld.y) || 1;
        const fwdH = vec3(fwdWorld.x / fl, fwdWorld.y / fl, 0);
        const portH = vec3(-fwdH.y, fwdH.x, 0);

        const vFwd = v3Dot(bodyState.velCG, fwdH);
        const vPort = v3Dot(bodyState.velCG, portH);
        const speedMs = Math.hypot(vFwd, vPort);
        const froude = speedMs / Math.sqrt(GRAVITY * activePreset.dimensions.length);
        const leewayDeg = speedMs > 0.2 ? (Math.atan2(vPort, Math.max(0.1, Math.abs(vFwd))) * 180) / Math.PI : 0;

        // VMG to windward: component of boat velocity directly into the true wind source direction
        const windFromDir = vec3(Math.cos(windConfig.trueWindFromRad), Math.sin(windConfig.trueWindFromRad), 0);
        const vmgMs = v3Dot(bodyState.velCG, windFromDir);

        const waveDragN = -v3Dot(lastHydro.waveForceWorld, fwdH);
        const panelSideLiftN = lastPanel ? Math.abs(v3Dot(lastPanel.potentialForceWorld, portH)) : 0;
        const barKeelSepN = lastPanel ? Math.abs(v3Dot(lastPanel.separationForceWorld, portH)) : 0;
        const aeroDriveN = lastAero ? v3Dot(lastAero.forceWorld, fwdH) : 0;
        const aeroHeelN = lastAero ? Math.abs(v3Dot(lastAero.forceWorld, portH)) : 0;

        if (driveCtrl.autoTrim && driveCtrl.mode === 'sail') {
          hud.syncLiveTrimAndRudder(driveCtrl);
        }

        hud.updateTelemetry(
          {
            heelDeg: (euler.roll * 180) / Math.PI,
            trimDeg: (euler.pitch * 180) / Math.PI,
            heaveZ: bodyState.posCG.z - massProps.cgLocal.z,
            speedMs,
            vmgMs,
            froude,
            leewayDeg,
            rudderDeg: driveCtrl.rudderDeg,
            awsKnots: lastAero ? lastAero.apparentWindSpeed / KNOTS_TO_MS : driveCtrl.windSpeedKnots,
            awaDeg: lastAero ? (lastAero.apparentWindAngleRad * 180) / Math.PI : 0,
            aeroDriveN,
            aeroHeelN,
            sailAreaM2: sailMesh.totalArea,
            attachedPct: lastAero ? Math.round(lastAero.attachedFraction * 100) : 0,
            waveDragN,
            viscousDragN: lastHydro.viscousDragN,
            panelSideLiftN,
            barKeelSepN,
            clrLocalX: lastPanel ? lastPanel.clrLocalX : Number.NaN,
            activePanels: lastPanel ? lastPanel.activePanelCount : 0,
            kuttaEdges: lastPanel ? lastPanel.kuttaEdges.length : 0,
            sailPanels: sailMesh.panels.length,
            clothVerts: sailMesh.clothTopology ? sailMesh.clothTopology.vertCount : 0,
            sheetTensionN: lastCloth ? lastCloth.totalSheetTensionN : 0,
            totalMassTonnes: massProps.totalMassKg / 1000,
            submergedVol: lastHydro.submergedVolume,
            wettedArea: lastHydro.wettedArea,
            gmMeters: stability.gmMeters,
            maxGZ: stability.maxGZ,
            avsDeg: stability.vanishingAngleDeg,
            cgLocalZ: massProps.cgLocal.z,
            fps: fpsSmooth,
            computeMs: computeMsSmooth,
            solverMode,
            solverLabel:
              solverMode === 'wasm' && wasmRuntime
                ? wasmRuntime.shortLabel
                : solverMode.toUpperCase(),
            triCount: activePreset.mesh.triangleCount,
          },
          massProps,
        );
      }
    } catch (err) {
      console.error('WindSim frame error:', err);
    } finally {
      frameInFlight = false;
      requestAnimationFrame(frame);
    }
  }

  requestAnimationFrame(frame);
}

function cloneMassItems(items: readonly MassItem[]): MassItem[] {
  return items.map((m) => ({
    ...m,
    position: { ...m.position },
    size: { ...m.size },
  }));
}

bootstrap();
