import '../style.css';
import './designer.css';
import { applyRuddersDeflection } from '../geometry/mesh';
import { BuiltSailMesh, SailTrimState, buildSailMesh } from '../geometry/sailplan';
import { quatFromEulerZYX, quatRotateVec3, quatToEulerZYX } from '../math/quat';
import { Vec3, v3Add, v3Dot, v3Len, v3Scale, v3Sub, vec3 } from '../math/vec3';
import {
  AeroResult,
  AeroVlmCPU,
  WindConfig,
  defaultAeroVlmConfig,
  defaultWindConfig,
  evalTrueWindWorld,
} from '../physics/aeroVlmCpu';
import { AeroVlmGPU } from '../physics/aeroVlmGpu';
import {
  HydroResult,
  computeHydrostaticsCPU,
  computeITTC57FrictionCoeff,
  defaultHydroDamping,
} from '../physics/hydrostaticsCpu';
import { HydrostaticsGPU } from '../physics/hydrostaticsGpu';
import { KelvinWakeCPU, KelvinWakeConfig, createKelvinWakeConfig } from '../physics/kelvinWakeCpu';
import { KelvinWakeGPU } from '../physics/kelvinWakeGpu';
import { MassItem, MassProperties, computeMassProperties } from '../physics/mass';
import {
  PanelHydroCPU,
  PanelHydroResult,
  defaultPanelHydroConfig,
} from '../physics/panelHydroCpu';
import { PanelHydroGPU } from '../physics/panelHydroGpu';
import {
  GRAVITY,
  RigidBodyState,
  SEAWATER_DENSITY,
  createRigidBodyState,
  getHullOriginWorld,
  gravityForce,
  isFiniteRigidBody,
  isFiniteVec3,
  remapStateForNewMassProps,
  stepRigidBodyStabilized,
} from '../physics/rigidBody';
import {
  SailClothCPU,
  SailClothStepResult,
  defaultSailClothConfig,
} from '../physics/sailClothCpu';
import { SailClothGPU } from '../physics/sailClothGpu';
import { StabilitySummary, computeStabilityCurve } from '../physics/stability';
import {
  WasmPhysicsRuntime,
  WasmVesselEngine,
  loadWasmPhysicsRuntime,
} from '../physics/wasmPhysics';
import { createDefaultSeaState } from '../physics/waterSurface';
import { OrbitCamera } from '../render/orbitCamera';
import { DebugLineSegment, RenderOptions, WebGPURenderer } from '../render/webgpuRenderer';
import { SolverMode } from '../ui/hud';
import {
  DesignStep,
  DesignViewOptions,
  DesignerAppMode,
  DesignerUiController,
  TestDriveState,
} from './designerUi';
import { buildPayloadIndicatorLines, buildPayloadVisualMesh } from './payloadGeometry';
import {
  BuiltHullAssembly,
  buildBlueprintMassItems,
  buildHullAssemblyFromBlueprint,
} from './hullBuilder';
import {
  CompiledRigResult,
  buildRigFromBlueprint,
  computeBlueprintAutoTrim,
  createInitialBlueprintTrim,
  getActiveTrimGroups,
} from './rigBuilder';
import { createStarterBlueprint } from './starterTemplates';
import { VesselBlueprint, cloneBlueprint } from './vesselBlueprint';

const KNOTS_TO_MS = 0.514444;
const DESIGN_CLEAR_COLOR = { r: 0.08, g: 0.11, b: 0.16, a: 1.0 };
const OCEAN_CLEAR_COLOR = { r: 0.06, g: 0.11, b: 0.18, a: 1.0 };

function buildDesignOverlayLines(
  hull: BuiltHullAssembly,
  rig: CompiledRigResult,
  massProps: MassProperties,
  state: RigidBodyState,
  hydro: HydroResult,
  opts: DesignViewOptions,
  selectedMastId: string | null,
  selectedSailId: string | null,
  selectedStayId: string | null,
): DebugLineSegment[] {
  const lines: DebugLineSegment[] = [];
  const origin = getHullOriginWorld(state, massProps);
  const L = hull.sampler.length;
  const B = hull.sampler.overallBeam;

  const push = (a: Vec3, b: Vec3, r: number, g: number, bl: number) => {
    lines.push({ a, b, r, g, bl });
  };
  const pushCross = (c: Vec3, s: number, r: number, g: number, bl: number) => {
    push(vec3(c.x - s, c.y, c.z), vec3(c.x + s, c.y, c.z), r, g, bl);
    push(vec3(c.x, c.y - s, c.z), vec3(c.x, c.y + s, c.z), r, g, bl);
    push(vec3(c.x, c.y, c.z - s), vec3(c.x, c.y, c.z + s), r, g, bl);
  };

  // 1. Clean metric reference waterline grid at z = 0
  if (opts.showGrid) {
    const halfGrid = Math.max(12, Math.ceil(Math.max(L, B) * 0.75 / 2) * 2);
    const step = halfGrid > 26 ? 4 : 2;
    for (let g = -halfGrid; g <= halfGrid; g += step) {
      const isAxis = g === 0;
      const col = isAxis ? [0.22, 0.52, 0.72] : [0.15, 0.24, 0.34];
      push(vec3(-halfGrid, g, 0), vec3(halfGrid, g, 0), col[0], col[1], col[2]);
      push(vec3(g, -halfGrid, 0), vec3(g, halfGrid, 0), col[0], col[1], col[2]);
    }
    // Bow (+X) and Port (+Y) reference arrows just beyond hull ends
    push(vec3(L * 0.52, 0, 0.02), vec3(L * 0.65, 0, 0.02), 0.96, 0.38, 0.36);
    push(vec3(0, B * 0.55, 0.02), vec3(0, B * 0.55 + Math.max(1.5, L * 0.1), 0.02), 0.32, 0.92, 0.52);
  }

  // 2. Naval balance markers: CG (gold), CB (cyan), CE (emerald), CLR (magenta)
  if (opts.showMarkers) {
    const ms = Math.max(0.45, L * 0.036);
    // CG
    pushCross(state.posCG, ms, 1.0, 0.80, 0.16);
    // CB
    pushCross(hydro.centerOfBuoyancyWorld, ms, 0.14, 0.90, 0.98);
    // Vertical plumb line between CG and CB
    push(state.posCG, hydro.centerOfBuoyancyWorld, 0.95, 0.95, 0.45);
    // Approximate CLR at design waterline
    const clrW = v3Add(origin, vec3(hull.approxClrX, 0, -hull.sampler.draftTotal * 0.38));
    pushCross(clrW, ms * 0.95, 0.96, 0.42, 0.96);
    // Center of Sail Effort (CE)
    if (rig.totalSailArea > 0.2) {
      const ceW = v3Add(origin, rig.ceLocal);
      pushCross(ceW, ms * 1.1, 0.20, 0.95, 0.52);
      // Dashed-like vertical alignment drop from CE down to waterline so CE vs CLR lead is instantly visible!
      push(ceW, vec3(ceW.x, ceW.y, 0), 0.20, 0.85, 0.48);
      push(vec3(ceW.x, ceW.y, 0.03), vec3(clrW.x, clrW.y, 0.03), 0.96, 0.72, 0.25);
    }
  }

  // 3. Selected Mast highlight (bright cyan column)
  if (selectedMastId) {
    const ep = rig.mastEndpoints.get(selectedMastId);
    if (ep) {
      const p0 = v3Add(origin, ep.base);
      const p1 = v3Add(origin, ep.top);
      const off = ep.radius + 0.12;
      push(vec3(p0.x + off, p0.y, p0.z), vec3(p1.x + off, p1.y, p1.z), 0.22, 0.92, 1.0);
      push(vec3(p0.x - off, p0.y, p0.z), vec3(p1.x - off, p1.y, p1.z), 0.22, 0.92, 1.0);
      push(vec3(p0.x, p0.y + off, p0.z), vec3(p1.x, p1.y + off, p1.z), 0.22, 0.92, 1.0);
      push(vec3(p0.x, p0.y - off, p0.z), vec3(p1.x, p1.y - off, p1.z), 0.22, 0.92, 1.0);
    }
  }

  // 4. Selected Sail perimeter highlight (bright gold outline)
  if (selectedSailId) {
    const sc = rig.sailPreviewCorners.get(selectedSailId);
    if (sc) {
      const a = v3Add(origin, sc.luffFoot);
      const b = v3Add(origin, sc.leechFoot);
      const c = v3Add(origin, sc.leechHead);
      const d = v3Add(origin, sc.luffHead);
      push(a, b, 1.0, 0.85, 0.20);
      if (sc.leechClew) {
        const cl = v3Add(origin, sc.leechClew);
        push(b, cl, 1.0, 0.85, 0.20);
        push(cl, c, 1.0, 0.85, 0.20);
      } else {
        push(b, c, 1.0, 0.85, 0.20);
      }
      push(c, d, 1.0, 0.85, 0.20);
      push(d, a, 1.0, 0.85, 0.20);
    }
  }

  // 5. Selected Stay highlight (bright cyan wire)
  if (selectedStayId) {
    const st = rig.stayEndpoints.get(selectedStayId);
    if (st) {
      push(v3Add(origin, st.p0), v3Add(origin, st.p1), 0.22, 0.92, 1.0);
    }
  }

  return lines;
}

async function bootstrapDesigner(): Promise<void> {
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
            WindSim Shipyard uses WebGPU compute shaders for real-time hydrodynamic and aerodynamic simulations.
            Open this page in Chrome 113+ or Edge 113+ with hardware acceleration enabled.
          </p>
        </div>
      </div>
    `;
    return;
  }

  // Initial blank hull blueprint in Design Mode (Step 1: Hull Shape first!)
  let blueprint: VesselBlueprint = createStarterBlueprint('blank_hull');
  let appMode: DesignerAppMode = 'design';

  let designViewOpts: DesignViewOptions = {
    showGrid: true,
    showMarkers: true,
    showRigging: true,
    showMassBoxes: false,
    showSharpEdges: false,
    wireframeMode: false,
    previewBraceDeg: 0,
    previewSheetDeg: 10,
  };
  let selectedMastId: string | null = null;
  let selectedSailId: string | null = null;
  let selectedStayId: string | null = null;
  let selectedPayloadId: string | null = null;
  let activeDesignStep: DesignStep = 'hull';

  // Build initial hull & rig assembly
  let hullAssembly: BuiltHullAssembly = buildHullAssemblyFromBlueprint(blueprint);
  let rigResult: CompiledRigResult = buildRigFromBlueprint(
    blueprint,
    hullAssembly.sampler,
    hullAssembly.mesh.triangleCount,
    createInitialBlueprintTrim(blueprint, designViewOpts.previewSheetDeg, designViewOpts.previewBraceDeg),
  );
  let massBuild = buildBlueprintMassItems(blueprint, hullAssembly, rigResult.rigMass);
  let massItems: MassItem[] = massBuild.massItems;
  let massProps: MassProperties = computeMassProperties(massItems);
  let stability: StabilitySummary = computeStabilityCurve(hullAssembly.mesh, massProps, 160, 5);
  let bodyState: RigidBodyState = createRigidBodyState(
    vec3(0, 0, stability.equilibriumZ),
    quatFromEulerZYX(0, 0, 0),
    massProps,
  );
  let sailMesh: BuiltSailMesh = rigResult.initialSailMesh;

  // Allocate reusable GPU + CPU solver instances (zero churn across Design <-> Test transitions!)
  let wakeConfig: KelvinWakeConfig = createKelvinWakeConfig(
    Math.max(hullAssembly.sampler.length, hullAssembly.sampler.overallBeam),
    hullAssembly.sampler.draftTotal,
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

  // Load unified C++17 + Google Highway WASM SIMD128 engine (4-worker pthreads when cross-origin isolated, auto-fallback to 1T)
  let wasmRuntime: WasmPhysicsRuntime | null = null;
  let wasmEngine: WasmVesselEngine | null = null;
  try {
    wasmRuntime = await loadWasmPhysicsRuntime();
    wasmEngine = wasmRuntime.createVessel();
  } catch (err) {
    console.warn('[WindSim Shipyard] C++ WASM physics failed to load; falling back to WebGPU compute:', err);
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

  let solverMode: SolverMode = wasmEngine ? 'wasm' : 'gpu';
  let paused = false;
  let stepOnceRequested = false;
  let simTime = 0;
  let appliedRudderDeg = 0;
  let lastReefKey = '';
  let lastTrimKey = '';

  const computeReefKey = (t: SailTrimState): string => {
    const entries = Object.entries(t.sailReefFrac ?? {})
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([id, v]) => `${id}:${v.toFixed(2)}`)
      .join(',');
    return `${t.reefFrac.toFixed(2)}|${entries}`;
  };

  let testDrive: TestDriveState = {
    mode: 'sail',
    windSpeedKnots: 16,
    windFromDeg: 90,
    groupAutoTrim: {},
    sailTrim: createInitialBlueprintTrim(blueprint, 20, 0),
    thrustN: 8000,
    targetFroude: 0.35,
    rudderDeg: 0,
    sideWindFrac: 0,
    waveScale: 0,
  };
  let windConfig: WindConfig = defaultWindConfig(testDrive.windSpeedKnots * KNOTS_TO_MS, testDrive.windFromDeg);

  let testRenderOpts: RenderOptions = {
    vizMode: 0,
    waterAlpha: 0.72,
    showVectors: true,
    showMassBoxes: false,
    showSharpEdges: false,
    showWakeRibbons: true,
    wakeHeatmap: false,
    wakeEnabled: true,
    maxPressureScalePa: SEAWATER_DENSITY * GRAVITY * hullAssembly.sampler.draftTotal * 1.15,
    hideWater: false,
    showRiggingLines: true,
    clearColor: OCEAN_CLEAR_COLOR,
    cameraFollowHull: true,
  };

  let lastHydro: HydroResult = computeHydrostaticsCPU(
    hullAssembly.mesh,
    bodyState,
    massProps,
    createDefaultSeaState(0),
    0,
    defaultHydroDamping(false),
  );
  let lastPanel: PanelHydroResult | null = null;
  let lastAero: AeroResult | null = null;
  let lastCloth: SailClothStepResult | null = null;

  // Coalesced dirty rebuild flag for Design Mode sliders
  let pendingDesignDirty: 'hull' | 'rig' | 'mass' | null = null;

  function frameDesignCamera(): void {
    const s = hullAssembly.sampler;
    const maxMastH = blueprint.masts.reduce((mx, m) => Math.max(mx, m.height), 0);
    const charSpan = Math.max(s.length, s.overallBeam * 1.25, maxMastH * 1.05);
    camera.setFrameForVessel(charSpan);
    camera.distance = Math.max(20, charSpan * 2.25);
    camera.yaw = -2.25;
    camera.pitch = 0.24;
    camera.followTarget = vec3(0, 0, 0);
    camera.targetOffset = vec3(0, 0, Math.max(s.freeboard * 0.25, maxMastH * 0.34));
  }

  function rebuildDesignScene(kind: 'hull' | 'rig' | 'mass', recenterCamera = false): void {
    if (kind === 'hull') {
      hullAssembly = buildHullAssemblyFromBlueprint(blueprint);
      wakeConfig = createKelvinWakeConfig(
        Math.max(hullAssembly.sampler.length, hullAssembly.sampler.overallBeam),
        hullAssembly.sampler.draftTotal,
        128,
      );
      wakeGPU.setConfig(wakeConfig);
      wakeGPU.uploadMesh(hullAssembly.mesh);
      wakeCPU = new KelvinWakeCPU(wakeConfig);
      hydroGPU.uploadMesh(hullAssembly.mesh);
      if (wasmEngine) {
        wasmEngine.uploadHullMesh(hullAssembly.mesh);
        wasmEngine.setWakeConfig(wakeConfig);
      }
    }

    if (kind === 'hull' || kind === 'rig') {
      const previewTrim = createInitialBlueprintTrim(
        blueprint,
        designViewOpts.previewSheetDeg,
        designViewOpts.previewBraceDeg,
      );
      rigResult = buildRigFromBlueprint(
        blueprint,
        hullAssembly.sampler,
        hullAssembly.mesh.triangleCount,
        previewTrim,
      );
      sailMesh = rigResult.initialSailMesh;
    }

    massBuild = buildBlueprintMassItems(blueprint, hullAssembly, rigResult.rigMass);
    if (blueprint.mass.autoBallast) {
      blueprint.mass.ballastKg = massBuild.resolvedBallastKg;
    }
    massItems = massBuild.massItems;
    massProps = computeMassProperties(massItems);
    stability = computeStabilityCurve(hullAssembly.mesh, massProps, 160, 5);

    bodyState = createRigidBodyState(
      vec3(0, 0, stability.equilibriumZ),
      quatFromEulerZYX(0, 0, 0),
      massProps,
    );

    if (kind === 'hull') {
      renderer.setVesselMeshes(
        hullAssembly.mesh,
        rigResult.initialSpars,
        sailMesh,
        hydroGPU.triMetricsBuffer,
        wakeGPU.etaBandsBuffer,
        panelGPU.triCpBuffer,
        aeroGPU.panelCpBuffer,
      );
    } else if (kind === 'rig') {
      renderer.updateRigAndSailMeshes(rigResult.initialSpars, sailMesh);
    }
    renderer.updatePayloadMesh(buildPayloadVisualMesh(massItems, hullAssembly.sampler));

    const calmSea = createDefaultSeaState(0);
    const noDamp = defaultHydroDamping(false);
    hydroGPU.dispatchMetricsOnly(bodyState, massProps, calmSea, 0, noDamp, wakeConfig);
    lastHydro = computeHydrostaticsCPU(hullAssembly.mesh, bodyState, massProps, calmSea, 0, noDamp);

    if (recenterCamera) {
      frameDesignCamera();
    }

    ui.updateDesignInspector({
      hull: hullAssembly,
      rig: rigResult,
      massProps,
      resolvedBallastKg: massBuild.resolvedBallastKg,
      stability,
    });
  }

  function applyTestRudderIfChanged(): void {
    if (Math.abs(testDrive.rudderDeg - appliedRudderDeg) < 1e-4) return;
    appliedRudderDeg = testDrive.rudderDeg;
    applyRuddersDeflection(
      hullAssembly.basePositions,
      hullAssembly.mesh,
      hullAssembly.rudders,
      (appliedRudderDeg * Math.PI) / 180,
    );
    renderer.updateHullVertices(hullAssembly.mesh);
    hydroGPU.updateVertexPositions(hullAssembly.mesh);
    wakeGPU.updateVertexPositions(hullAssembly.mesh);
    wasmEngine?.updateHullPositions(hullAssembly.mesh);
  }

  function rebuildTestSailsIfNeeded(force = false): void {
    const t = testDrive.sailTrim;
    const reefKey = computeReefKey(t);
    const gStr = Object.entries(t.groupAnglesDeg ?? {})
      .map(([k, v]) => `${k}:${v.toFixed(1)}`)
      .join(',');
    const key = `${gStr}_${reefKey}_${t.camberSign}_${clothFsiEnabled}`;
    const prevMask = (sailMesh.clothTopology?.sails ?? []).map((sr) => (sr.vertCount > 0 ? '1' : '0')).join('');
    const prevPanelCount = sailMesh.panels.length;

    if (clothFsiEnabled && !force) {
      if (reefKey !== lastReefKey) {
        lastReefKey = reefKey;
        lastTrimKey = key;
        sailMesh = buildSailMesh(rigResult.sailPlan, t, 2);
        const newMask = (sailMesh.clothTopology?.sails ?? []).map((sr) => (sr.vertCount > 0 ? '1' : '0')).join('');
        if (newMask !== prevMask || sailMesh.panels.length !== prevPanelCount) {
          aeroGPU.reset();
          aeroCPU.reset();
          wasmEngine?.resetAero();
        }
        clothGPU.uploadMeshTopology(sailMesh);
        clothCPU.initFromMesh(sailMesh);
        wasmEngine?.uploadSailMesh(sailMesh);
        const spars = rigResult.sailPlan.buildSpars(t, sailMesh.positions, sailMesh.clothTopology);
        renderer.updateRigAndSailMeshes(spars, sailMesh);
      } else if (sailMesh.panels.length === 0 && key !== lastTrimKey) {
        // All sails currently doused: keep bare spars swinging smoothly with trim/auto-trim!
        lastTrimKey = key;
        const spars = rigResult.sailPlan.buildSpars(t, sailMesh.positions, sailMesh.clothTopology);
        renderer.updateRigMesh(spars);
      }
      return;
    }
    if (!force && key === lastTrimKey) return;
    lastTrimKey = key;
    lastReefKey = reefKey;
    sailMesh = buildSailMesh(rigResult.sailPlan, t, 2);
    const newMask = (sailMesh.clothTopology?.sails ?? []).map((sr) => (sr.vertCount > 0 ? '1' : '0')).join('');
    if (newMask !== prevMask || sailMesh.panels.length !== prevPanelCount) {
      aeroGPU.reset();
      aeroCPU.reset();
      wasmEngine?.resetAero();
    }
    clothGPU.uploadMeshTopology(sailMesh);
    clothCPU.initFromMesh(sailMesh);
    wasmEngine?.uploadSailMesh(sailMesh);
    const spars = rigResult.sailPlan.buildSpars(t, sailMesh.positions, sailMesh.clothTopology);
    renderer.updateRigAndSailMeshes(spars, sailMesh);
  }

  function enterTestMode(): void {
    // Flush any pending design edits first
    if (pendingDesignDirty) {
      const k = pendingDesignDirty;
      pendingDesignDirty = null;
      rebuildDesignScene(k, false);
    }

    appMode = 'test';
    paused = false;
    stepOnceRequested = false;
    simTime = 0;
    appliedRudderDeg = 0;
    applyRuddersDeflection(hullAssembly.basePositions, hullAssembly.mesh, hullAssembly.rudders, 0);

    const hasSails = rigResult.sailPlan.sails.length > 0;
    const hasSquares = blueprint.sails.some((s) => s.kind === 'square');
    const defaultWindDeg = hasSquares ? 115 : 85;
    const initTrim = computeBlueprintAutoTrim(blueprint, (defaultWindDeg * Math.PI) / 180, 0);

    const groupAutoTrim: Record<string, boolean> = {};
    for (const g of getActiveTrimGroups(blueprint)) {
      groupAutoTrim[g.id] = true;
    }

    const totalMass = massProps.totalMassKg;
    const defaultThrustN = Math.round((totalMass * GRAVITY * 0.02) / 200) * 200;

    testDrive = {
      mode: hasSails ? 'sail' : 'tow',
      windSpeedKnots: 16,
      windFromDeg: defaultWindDeg,
      groupAutoTrim,
      sailTrim: initTrim,
      thrustN: defaultThrustN,
      targetFroude: 0.34,
      rudderDeg: 0,
      sideWindFrac: 0,
      waveScale: 0,
    };
    sea.waveScale = 0;
    windConfig = defaultWindConfig(testDrive.windSpeedKnots * KNOTS_TO_MS, testDrive.windFromDeg);

    const initFr = hasSails ? 0.20 : 0.32;
    const initSpeed = initFr * Math.sqrt(GRAVITY * hullAssembly.sampler.length);
    bodyState = createRigidBodyState(
      vec3(0, 0, stability.equilibriumZ),
      quatFromEulerZYX(0, 0, 0),
      massProps,
    );
    bodyState.velCG = vec3(initSpeed, 0, 0);

    sailMesh = buildSailMesh(rigResult.sailPlan, testDrive.sailTrim, 2);
    clothGPU.uploadMeshTopology(sailMesh);
    clothCPU.initFromMesh(sailMesh);
    const spars = rigResult.sailPlan.buildSpars(testDrive.sailTrim, sailMesh.positions, sailMesh.clothTopology);
    lastTrimKey = '';
    lastReefKey = computeReefKey(testDrive.sailTrim);

    wakeConfig = createKelvinWakeConfig(
      Math.max(hullAssembly.sampler.length, hullAssembly.sampler.overallBeam),
      hullAssembly.sampler.draftTotal,
      128,
    );
    wakeGPU.setConfig(wakeConfig);
    wakeGPU.uploadMesh(hullAssembly.mesh);
    wakeGPU.reset();
    wakeCPU = new KelvinWakeCPU(wakeConfig);
    panelGPU.reset();
    panelCPU.reset();
    aeroGPU.reset();
    aeroCPU.reset();
    clothGPU.reset();
    if (wasmEngine) {
      wasmEngine.reset();
      wasmEngine.uploadHullMesh(hullAssembly.mesh);
      wasmEngine.setWakeConfig(wakeConfig);
      wasmEngine.uploadSailMesh(sailMesh);
    }
    lastPanel = null;
    lastAero = null;
    lastCloth = null;

    hydroGPU.uploadMesh(hullAssembly.mesh);
    renderer.setVesselMeshes(
      hullAssembly.mesh,
      spars,
      sailMesh,
      hydroGPU.triMetricsBuffer,
      wakeGPU.etaBandsBuffer,
      panelGPU.triCpBuffer,
      aeroGPU.panelCpBuffer,
    );
    renderer.updatePayloadMesh(buildPayloadVisualMesh(massItems, hullAssembly.sampler));

    testRenderOpts = {
      ...testRenderOpts,
      maxPressureScalePa: SEAWATER_DENSITY * GRAVITY * hullAssembly.sampler.draftTotal * 1.15,
      hideWater: false,
      showRiggingLines: true,
      clearColor: OCEAN_CLEAR_COLOR,
      cameraFollowHull: true,
      customLines: undefined,
    };

    const maxMastH = blueprint.masts.reduce((mx, m) => Math.max(mx, m.height), 0);
    const charL = Math.max(hullAssembly.sampler.length, hullAssembly.sampler.overallBeam * 1.2, maxMastH * 0.95);
    camera.setFrameForVessel(charL);
    camera.distance = Math.max(20, charL * 2.1);
    camera.yaw = -2.28;
    camera.pitch = 0.26;
    camera.targetOffset = vec3(0, 0, Math.max(charL * 0.08, maxMastH * 0.30));

    hydroGPU.dispatchMetricsOnly(bodyState, massProps, sea, simTime, damping, wakeConfig);
    lastHydro = computeHydrostaticsCPU(hullAssembly.mesh, bodyState, massProps, sea, simTime, damping, false, wakeCPU);

    ui.setMode('test', testDrive, testRenderOpts, massItems, stability);
  }

  function enterDesignMode(): void {
    appMode = 'design';
    paused = false;
    appliedRudderDeg = 0;
    applyRuddersDeflection(hullAssembly.basePositions, hullAssembly.mesh, hullAssembly.rudders, 0);
    renderer.updateHullVertices(hullAssembly.mesh);
    hydroGPU.updateVertexPositions(hullAssembly.mesh);
    wasmEngine?.updateHullPositions(hullAssembly.mesh);

    lastPanel = null;
    lastAero = null;
    lastCloth = null;
    wakeGPU.reset();
    panelGPU.reset();
    aeroGPU.reset();
    wasmEngine?.reset();

    ui.setMode('design');
    rebuildDesignScene('rig', true);
  }

  const ui = new DesignerUiController(
    hudRoot,
    blueprint,
    designViewOpts,
    testRenderOpts,
    testDrive,
    {
      onLoadTemplate: (tplId) => {
        blueprint = createStarterBlueprint(tplId);
        selectedMastId = blueprint.masts[0]?.id ?? null;
        selectedSailId = blueprint.sails[0]?.id ?? null;
        selectedStayId = blueprint.stays?.[0]?.id ?? null;
        selectedPayloadId = blueprint.mass.customItems[0]?.id ?? null;
        ui.setBlueprint(blueprint, tplId);
        rebuildDesignScene('hull', true);
      },
      onImportBlueprint: (imported) => {
        blueprint = cloneBlueprint(imported);
        selectedMastId = blueprint.masts[0]?.id ?? null;
        selectedSailId = blueprint.sails[0]?.id ?? null;
        selectedStayId = blueprint.stays?.[0]?.id ?? null;
        selectedPayloadId = blueprint.mass.customItems[0]?.id ?? null;
        ui.setBlueprint(blueprint);
        rebuildDesignScene('hull', true);
      },
      onExportBlueprint: () => {
        const blob = new Blob([JSON.stringify(blueprint, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        const safeName = (blueprint.name || 'vessel').toLowerCase().replace(/[^a-z0-9]+/g, '_');
        a.download = `${safeName}.windsim.json`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      },
      onBlueprintChanged: (kind) => {
        // Coalesce rapid slider drags onto the next animation frame
        if (pendingDesignDirty === 'hull') return;
        if (kind === 'hull' || pendingDesignDirty === null) {
          pendingDesignDirty = kind;
        } else if (kind === 'rig' && pendingDesignDirty === 'mass') {
          pendingDesignDirty = 'rig';
        }
      },
      onSelectionChanged: (sel) => {
        selectedMastId = sel.mastId;
        selectedSailId = sel.sailId;
        selectedStayId = sel.stayId ?? null;
        selectedPayloadId = sel.payloadId ?? null;
      },
      onActiveStepChanged: (step) => {
        activeDesignStep = step;
      },
      onDesignViewOptionsChanged: (opts) => {
        const trimChanged =
          opts.previewBraceDeg !== designViewOpts.previewBraceDeg ||
          opts.previewSheetDeg !== designViewOpts.previewSheetDeg;
        designViewOpts = { ...opts };
        if (trimChanged && appMode === 'design') {
          pendingDesignDirty = pendingDesignDirty ?? 'rig';
        }
      },
      onResetDesignCamera: () => frameDesignCamera(),
      onLaunchSeaTrials: () => enterTestMode(),
      onReturnToDesigner: () => enterDesignMode(),

      // Sea Trials callbacks
      onTestDriveChanged: (state) => {
        testDrive = state;
        sea.waveScale = state.waveScale;
        windConfig.trueWindSpeed10 = state.windSpeedKnots * KNOTS_TO_MS;
        windConfig.trueWindFromRad = (state.windFromDeg * Math.PI) / 180;
        applyTestRudderIfChanged();
        rebuildTestSailsIfNeeded();
      },
      onSetRelativeWindAngle: (twaDeg) => {
        const yawDeg = (quatToEulerZYX(bodyState.quat).yaw * 180) / Math.PI;
        const worldFromDeg = (((yawDeg + twaDeg) % 360) + 360) % 360;
        testDrive.windFromDeg = worldFromDeg;
        windConfig.trueWindFromRad = (worldFromDeg * Math.PI) / 180;
        ui.syncTestControls(testDrive);
      },
      onTestRenderOptsChanged: (opts) => {
        testRenderOpts = { ...opts, hideWater: false, clearColor: OCEAN_CLEAR_COLOR, cameraFollowHull: true };
      },
      onSolverModeChanged: (mode) => {
        if (mode === 'wasm' && !wasmEngine) return;
        solverMode = mode;
        wakeGPU.reset();
        wakeCPU.reset();
        panelGPU.reset();
        panelCPU.reset();
        aeroGPU.reset();
        aeroCPU.reset();
        wasmEngine?.reset();
        if (mode === 'gpu') clothGPU.syncStateFromMesh(sailMesh);
        else if (mode === 'wasm') {
          wasmEngine?.uploadSailMesh(sailMesh);
          wasmEngine?.syncSailPositions(sailMesh);
        } else clothCPU.initFromMesh(sailMesh);
      },
      onRunParityCheck: async () => {
        const snapMesh = hullAssembly.mesh;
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
          // 1. Hydrostatics: CPU vs WASM vs GPU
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

          // 2. Kelvin Wake 128x128: CPU vs WASM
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

          // 3. 3D Hull BEM: CPU vs WASM vs GPU
          const pCfg = { ...panelConfig, solverIterations: 18 };
          const tp0 = performance.now();
          const cpuP = new PanelHydroCPU().solve(snapMesh, snapState, snapMass, pCfg, hullAssembly.sampler.length);
          const cpuPMs = performance.now() - tp0;
          let wasmPLine = '';
          if (parityWasm) {
            const tpw0 = performance.now();
            const wasmP = parityWasm.solvePanelHydro(snapState, snapMass, pCfg, hullAssembly.sampler.length);
            const wasmPMs = performance.now() - tpw0;
            const wpErr = v3Len(v3Sub(wasmP.forceWorld, cpuP.forceWorld)) / Math.max(10, v3Len(cpuP.forceWorld));
            wasmPLine = ` · WASM ${wasmPMs.toFixed(1)}ms (${(wpErr * 100).toExponential(1)}%)`;
          }
          panelGPU.reset();
          const tp1 = performance.now();
          const gpuP = await panelGPU.solve(snapMesh, snapState, snapMass, pCfg, hullAssembly.sampler.length);
          const gpuPMs = performance.now() - tp1;
          const pFErr = v3Len(v3Sub(gpuP.forceWorld, cpuP.forceWorld)) / Math.max(10, v3Len(cpuP.forceWorld));

          let aeroLine = '3D UVLM: (no sails)';
          let clothLine = 'XPBD Cloth: (no sails)';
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
            aeroLine = `3D UVLM (${gpuA.panelCount}p): CPU ${cpuAMs.toFixed(1)}ms${wasmALine} · GPU ${gpuAMs.toFixed(1)}ms (${(aFErr * 100).toExponential(1)}%)`;

            if (sailMesh.clothTopology) {
              const trimSnap = {
                ...testDrive.sailTrim,
                groupAnglesDeg: { ...(testDrive.sailTrim.groupAnglesDeg ?? {}) },
                groupVangFrac: { ...(testDrive.sailTrim.groupVangFrac ?? {}) },
                groupJibCarFrac: { ...(testDrive.sailTrim.groupJibCarFrac ?? {}) },
                sailReefFrac: { ...(testDrive.sailTrim.sailReefFrac ?? {}) },
              };
              const cpuMesh = buildSailMesh(rigResult.sailPlan, trimSnap, 2);
              const gpuMesh = buildSailMesh(rigResult.sailPlan, trimSnap, 2);
              const pClothCpu = new SailClothCPU();
              pClothCpu.initFromMesh(cpuMesh);
              const pClothGpu = new SailClothGPU(renderer.device);
              pClothGpu.uploadMeshTopology(gpuMesh);

              const tc0 = performance.now();
              pClothCpu.step(rigResult.sailPlan, trimSnap, cpuMesh, snapState, cpuA.panelForces, 0.016, clothConfig);
              const cpuCMs = performance.now() - tc0;

              let wasmCLine = '';
              if (parityWasm) {
                const wasmMesh = buildSailMesh(rigResult.sailPlan, trimSnap, 2);
                parityWasm.uploadSailMesh(wasmMesh);
                const tcw0 = performance.now();
                parityWasm.stepSailCloth(
                  rigResult.sailPlan,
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
              await pClothGpu.step(rigResult.sailPlan, trimSnap, gpuMesh, snapState, cpuA.panelForces, 0.016, clothConfig);
              const gpuCMs = performance.now() - tc1;
              pClothGpu.destroy();

              let diffSq = 0, refSq = 0;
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
      onWakeEnabledChanged: (enabled) => {
        damping.wakeEnabled = enabled;
        syncDampingForActiveSolvers();
        if (!enabled) {
          wakeGPU.reset();
          wakeCPU.reset();
          wasmEngine?.resetWake();
        }
      },
      onPanelBemEnabledChanged: (enabled) => {
        panelBemEnabled = enabled;
        syncDampingForActiveSolvers();
        if (!enabled) {
          lastPanel = null;
          panelGPU.reset();
          panelCPU.reset();
          wasmEngine?.resetPanel();
        }
      },
      onClothFsiEnabledChanged: (enabled) => {
        clothFsiEnabled = enabled;
        if (!enabled) {
          lastCloth = null;
          if (sailMesh.velocities) sailMesh.velocities.fill(0);
        }
        rebuildTestSailsIfNeeded(true);
      },
      onFreeWakeEnabledChanged: (enabled) => {
        aeroConfig.enableFreeWake = enabled;
        aeroGPU.freeWake.reset();
        aeroCPU.freeWake.reset();
        wasmEngine?.resetFreeWake();
      },
      onTogglePause: () => {
        paused = !paused;
        return paused;
      },
      onStepOnce: () => {
        paused = true;
        stepOnceRequested = true;
      },
      onHeelTest: (deg) => {
        const rad = (deg * Math.PI) / 180;
        const curYaw = quatToEulerZYX(bodyState.quat).yaw;
        bodyState.quat = quatFromEulerZYX(rad, 0, curYaw);
        bodyState.omega = vec3(0, 0, 0);
        bodyState.angMom = vec3(0, 0, 0);
      },
      onResetTrials: () => enterTestMode(),
      onTestMassItemsChanged: (updated) => {
        const oldMass = massProps;
        massItems = updated.map((m) => ({ ...m, position: { ...m.position }, size: { ...m.size } }));
        massProps = computeMassProperties(massItems);
        remapStateForNewMassProps(bodyState, oldMass, massProps);
        stability = computeStabilityCurve(hullAssembly.mesh, massProps, 160, 5);
        renderer.updatePayloadMesh(buildPayloadVisualMesh(massItems, hullAssembly.sampler));
      },
    },
  );

  // Inform UI about C++ Highway WASM backend availability (active by default in Shipyard!)
  ui.setWasmStatus(Boolean(wasmRuntime), wasmRuntime ? wasmRuntime.shortLabel : 'C++ WASM', solverMode === 'wasm');

  // Initial upload & studio camera framing
  rebuildDesignScene('hull', true);

  // Keyboard helm shortcuts in Test Mode (A/D or Left/Right for rudder, Space = center)
  window.addEventListener('keydown', (e) => {
    if (appMode !== 'test') return;
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
    if (e.key === 'a' || e.key === 'A' || e.key === 'ArrowLeft') {
      testDrive.rudderDeg = Math.min(32, testDrive.rudderDeg + 3);
      applyTestRudderIfChanged();
      ui.syncTestControls(testDrive);
    } else if (e.key === 'd' || e.key === 'D' || e.key === 'ArrowRight') {
      testDrive.rudderDeg = Math.max(-32, testDrive.rudderDeg - 3);
      applyTestRudderIfChanged();
      ui.syncTestControls(testDrive);
    } else if (e.key === ' ') {
      e.preventDefault();
      testDrive.rudderDeg = 0;
      applyTestRudderIfChanged();
      ui.syncTestControls(testDrive);
    }
  });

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

      if (appMode === 'design') {
        // DESIGN MODE: No physics stepping! Only rebuild geometry when sliders moved and render studio view.
        if (pendingDesignDirty) {
          const kind = pendingDesignDirty;
          pendingDesignDirty = null;
          rebuildDesignScene(kind, false);
        }

        const overlayLines = buildDesignOverlayLines(
          hullAssembly,
          rigResult,
          massProps,
          bodyState,
          lastHydro,
          designViewOpts,
          selectedMastId,
          selectedSailId,
          selectedStayId,
        );

        const hullOriginW = getHullOriginWorld(bodyState, massProps);
        const xrayLines = buildPayloadIndicatorLines(
          massItems,
          hullOriginW,
          bodyState.quat,
          hullAssembly.sampler,
          selectedPayloadId,
          true,
          activeDesignStep === 'payload',
        );

        const designRenderOpts: RenderOptions = {
          vizMode: designViewOpts.wireframeMode ? 2 : 0,
          waterAlpha: 0.0,
          showVectors: false,
          showMassBoxes: designViewOpts.showMassBoxes,
          showSharpEdges: designViewOpts.showSharpEdges,
          showWakeRibbons: false,
          wakeHeatmap: false,
          wakeEnabled: false,
          maxPressureScalePa: SEAWATER_DENSITY * GRAVITY * hullAssembly.sampler.draftTotal * 1.15,
          hideWater: true,
          showRiggingLines: designViewOpts.showRigging,
          clearColor: DESIGN_CLEAR_COLOR,
          customLines: overlayLines,
          xrayLines,
          cameraFollowHull: false,
        };

        renderer.render(
          camera,
          bodyState,
          massProps,
          massItems,
          lastHydro,
          null,
          null,
          null,
          createDefaultSeaState(0),
          wakeConfig,
          0,
          designRenderOpts,
          hullAssembly.sampler.length,
        );
      } else {
        // SEA TRIALS MODE: Full 5-solver coupled physics loop!
        const shouldStep = !paused || stepOnceRequested;
        if (shouldStep) {
          stepOnceRequested = false;
          const substeps = solverMode === 'cpu' ? 1 : 2;
          const dt = Math.min(frameDt, 1 / 45) / substeps;
          const tCompStart = performance.now();

          // Multi-group Auto-Trim & Leeward Tack Tracking (A18!)
          if (testDrive.mode === 'sail' && rigResult.sailPlan.sails.length > 0) {
            const fwdW = quatRotateVec3(bodyState.quat, vec3(1, 0, 0));
            const portW = quatRotateVec3(bodyState.quat, vec3(0, 1, 0));
            const tw10 = evalTrueWindWorld(10.0, windConfig);
            const aw10 = v3Sub(tw10, bodyState.velCG);
            const awaRad = Math.atan2(-v3Dot(aw10, portW), -v3Dot(aw10, fwdW));

            const targetTrim = computeBlueprintAutoTrim(blueprint, awaRad, testDrive.sailTrim.reefFrac);
            const alpha = Math.min(1, frameDt * 3.5);

            // Track leeward tack side with ±5 deg hysteresis around head-to-wind
            if (awaRad > 0.087) testDrive.sailTrim.camberSign = -1;
            else if (awaRad < -0.087) testDrive.sailTrim.camberSign = 1;
            const lee = testDrive.sailTrim.camberSign < 0 ? -1 : 1;

            if (!testDrive.sailTrim.groupAnglesDeg) testDrive.sailTrim.groupAnglesDeg = {};
            if (!testDrive.sailTrim.groupVangFrac) testDrive.sailTrim.groupVangFrac = {};
            if (!testDrive.sailTrim.groupJibCarFrac) testDrive.sailTrim.groupJibCarFrac = {};
            const activeGroups = getActiveTrimGroups(blueprint);
            for (const g of activeGroups) {
              const isAuto = testDrive.groupAutoTrim[g.id] ?? true;
              const curVal = testDrive.sailTrim.groupAnglesDeg[g.id] ?? 0;
              const tgtVal = targetTrim.groupAnglesDeg?.[g.id] ?? 0;
              if (isAuto) {
                testDrive.sailTrim.groupAnglesDeg[g.id] = curVal + (tgtVal - curVal) * alpha;
                if (g.controlKind === 'sheet') {
                  const curVang = testDrive.sailTrim.groupVangFrac[g.id] ?? testDrive.sailTrim.vangFrac ?? 0.75;
                  const tgtVang = targetTrim.groupVangFrac?.[g.id] ?? targetTrim.vangFrac ?? 0.75;
                  testDrive.sailTrim.groupVangFrac[g.id] = curVang + (tgtVang - curVang) * alpha;

                  const curCar = testDrive.sailTrim.groupJibCarFrac[g.id] ?? testDrive.sailTrim.jibCarFrac ?? 0;
                  const tgtCar = targetTrim.groupJibCarFrac?.[g.id] ?? targetTrim.jibCarFrac ?? 0;
                  testDrive.sailTrim.groupJibCarFrac[g.id] = curCar + (tgtCar - curCar) * alpha;
                }
              } else if (g.controlKind === 'sheet') {
                // Keep manual sheet ease aligned on active leeward side
                testDrive.sailTrim.groupAnglesDeg[g.id] = lee * Math.abs(curVal);
              }
            }
            // Keep global fallbacks synchronized
            testDrive.sailTrim.yardBraceDeg += (targetTrim.yardBraceDeg - testDrive.sailTrim.yardBraceDeg) * alpha;
            testDrive.sailTrim.mainSheetDeg = lee * Math.abs(targetTrim.mainSheetDeg);
            testDrive.sailTrim.jibSheetDeg = lee * Math.abs(targetTrim.jibSheetDeg);
            testDrive.sailTrim.vangFrac =
              (testDrive.sailTrim.vangFrac ?? 0.75) +
              ((targetTrim.vangFrac ?? 0.75) - (testDrive.sailTrim.vangFrac ?? 0.75)) * alpha;
            testDrive.sailTrim.jibCarFrac =
              (testDrive.sailTrim.jibCarFrac ?? 0) +
              ((targetTrim.jibCarFrac ?? 0) - (testDrive.sailTrim.jibCarFrac ?? 0)) * alpha;
            rebuildTestSailsIfNeeded();
          }

          // 3D Hull BEM
          if (panelBemEnabled) {
            if (solverMode === 'gpu') {
              lastPanel = await panelGPU.solve(
                hullAssembly.mesh,
                bodyState,
                massProps,
                panelConfig,
                hullAssembly.sampler.length,
              );
            } else if (solverMode === 'wasm' && wasmEngine) {
              lastPanel = wasmEngine.solvePanelHydro(
                bodyState,
                massProps,
                panelConfig,
                hullAssembly.sampler.length,
              );
              panelGPU.uploadCpuCp(lastPanel.triCp);
            } else {
              lastPanel = panelCPU.solve(
                hullAssembly.mesh,
                bodyState,
                massProps,
                panelConfig,
                hullAssembly.sampler.length,
              );
              panelGPU.uploadCpuCp(lastPanel.triCp);
            }
          } else {
            lastPanel = null;
          }

          // 3D Sail UVLM + 10-substep XPBD Cloth FSI
          if (testDrive.mode === 'sail' && sailMesh.panels.length > 0) {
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

            if (clothFsiEnabled && sailMesh.clothTopology) {
              const fCloth = lastAero ? lastAero.panelForces : null;
              if (solverMode === 'gpu') {
                lastCloth = await clothGPU.step(
                  rigResult.sailPlan,
                  testDrive.sailTrim,
                  sailMesh,
                  bodyState,
                  fCloth,
                  dtAero,
                  clothConfig,
                );
              } else if (solverMode === 'wasm' && wasmEngine) {
                lastCloth = wasmEngine.stepSailCloth(
                  rigResult.sailPlan,
                  testDrive.sailTrim,
                  sailMesh,
                  bodyState,
                  massProps,
                  null,
                  dtAero,
                  clothConfig,
                );
              } else {
                lastCloth = clothCPU.step(
                  rigResult.sailPlan,
                  testDrive.sailTrim,
                  sailMesh,
                  bodyState,
                  fCloth,
                  dtAero,
                  clothConfig,
                );
              }
              renderer.updateSailClothVertices(sailMesh);
              const liveSpars = rigResult.sailPlan.buildSpars(
                testDrive.sailTrim,
                sailMesh.positions,
                sailMesh.clothTopology,
              );
              renderer.updateRigMesh(liveSpars);
            } else {
              lastCloth = null;
            }
          } else {
            lastAero = null;
            lastCloth = null;
          }

          // 2x Hydro + Kelvin Wake + 6-DOF Substeps
          for (let s = 0; s < substeps; s++) {
            simTime += dt;
            const fwdWorld = quatRotateVec3(bodyState.quat, vec3(1, 0, 0));
            const fwdHLen = Math.hypot(fwdWorld.x, fwdWorld.y);
            const fwdH = fwdHLen > 1e-4 ? vec3(fwdWorld.x / fwdHLen, fwdWorld.y / fwdHLen, 0) : vec3(1, 0, 0);
            const speedFwd = v3Dot(bodyState.velCG, fwdH);
            damping.cfTangent = computeITTC57FrictionCoeff(speedFwd, hullAssembly.sampler.length);

            if (solverMode === 'gpu') {
              if (damping.wakeEnabled) {
                wakeGPU.step(bodyState, massProps, sea, simTime, dt);
              }
              lastHydro = await hydroGPU.compute(bodyState, massProps, sea, simTime, damping, wakeConfig);
            } else if (solverMode === 'wasm' && wasmEngine) {
              const isLastSub = s === substeps - 1;
              if (damping.wakeEnabled) {
                const packedWake = wasmEngine.stepKelvinWake(bodyState, massProps, sea, simTime, dt);
                if (isLastSub) {
                  wakeGPU.uploadBandsPacked(packedWake);
                }
              }
              lastHydro = wasmEngine.computeHydrostatics(bodyState, massProps, sea, simTime, damping, isLastSub);
              if (isLastSub && lastHydro.triMetrics) {
                hydroGPU.uploadCpuTriMetrics(lastHydro.triMetrics);
              }
            } else {
              if (damping.wakeEnabled) {
                wakeCPU.scatterHullSources(hullAssembly.mesh, bodyState, massProps, sea, simTime);
                wakeCPU.stepSpectral(dt, bodyState.posCG.x, bodyState.posCG.y);
                wakeGPU.uploadBandsFromCPU(
                  wakeCPU.etaBands[0],
                  wakeCPU.etaBands[1],
                  wakeCPU.etaBands[2],
                  wakeCPU.etaSurface,
                );
              }
              lastHydro = computeHydrostaticsCPU(
                hullAssembly.mesh,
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
                panelGPU.reset();
                panelCPU.reset();
                wasmEngine?.resetPanel();
                lastPanel = null;
              }
            }

            if (testDrive.mode === 'sail') {
              if (lastAero) {
                if (isFiniteVec3(lastAero.forceWorld) && isFiniteVec3(lastAero.torqueWorld)) {
                  totalForce = v3Add(totalForce, lastAero.forceWorld);
                  totalTorque = v3Add(totalTorque, lastAero.torqueWorld);
                } else {
                  aeroGPU.reset();
                  aeroCPU.reset();
                  wasmEngine?.resetAero();
                  lastAero = null;
                }
              }
            } else {
              let driveForceMag = 0;
              if (testDrive.mode === 'thrust') {
                driveForceMag = testDrive.thrustN;
              } else {
                const targetU = testDrive.targetFroude * Math.sqrt(GRAVITY * hullAssembly.sampler.length);
                const speedErr = targetU - speedFwd;
                const hydroOppose = -v3Dot(v3Sub(totalForce, gravityForce(massProps)), fwdH);
                driveForceMag = Math.max(-massProps.totalMassKg * 2.0, hydroOppose + massProps.totalMassKg * 1.4 * speedErr);
              }
              totalForce = v3Add(totalForce, v3Scale(fwdH, driveForceMag));
            }

            if (solverMode === 'wasm' && wasmEngine) {
              wasmEngine.stepRigidBodyStabilized(bodyState, massProps, totalForce, totalTorque, dt);
            } else {
              stepRigidBodyStabilized(bodyState, massProps, totalForce, totalTorque, dt);
            }

            if (!isFiniteRigidBody(bodyState)) {
              console.warn('[WindSim Shipyard] Non-finite rigid body state recovered to equilibrium.');
              enterTestMode();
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

        const testHullOrigin = getHullOriginWorld(bodyState, massProps);
        const testFrameOpts: RenderOptions = testRenderOpts.showMassBoxes
          ? {
              ...testRenderOpts,
              xrayLines: buildPayloadIndicatorLines(
                massItems,
                testHullOrigin,
                bodyState.quat,
                hullAssembly.sampler,
                null,
                true,
                false,
              ),
            }
          : testRenderOpts;

        renderer.render(
          camera,
          bodyState,
          massProps,
          massItems,
          lastHydro,
          lastPanel,
          lastAero,
          testDrive.mode === 'sail' ? windConfig : null,
          sea,
          wakeConfig,
          simTime,
          testFrameOpts,
          hullAssembly.sampler.length,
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
          const froude = speedMs / Math.sqrt(GRAVITY * hullAssembly.sampler.length);
          const leewayDeg = speedMs > 0.2 ? (Math.atan2(vPort, Math.max(0.1, Math.abs(vFwd))) * 180) / Math.PI : 0;
          const windFromDir = vec3(Math.cos(windConfig.trueWindFromRad), Math.sin(windConfig.trueWindFromRad), 0);
          const vmgMs = v3Dot(bodyState.velCG, windFromDir);

          ui.syncTestControls(testDrive);
          ui.updateTestTelemetry(
            {
              heelDeg: (euler.roll * 180) / Math.PI,
              trimDeg: (euler.pitch * 180) / Math.PI,
              heaveZ: bodyState.posCG.z - massProps.cgLocal.z,
              speedMs,
              vmgMs,
              froude,
              leewayDeg,
              rudderDeg: testDrive.rudderDeg,
              awsKnots: lastAero ? lastAero.apparentWindSpeed / KNOTS_TO_MS : testDrive.windSpeedKnots,
              awaDeg: lastAero ? (lastAero.apparentWindAngleRad * 180) / Math.PI : 0,
              aeroDriveN: lastAero ? v3Dot(lastAero.forceWorld, fwdH) : 0,
              aeroHeelN: lastAero ? Math.abs(v3Dot(lastAero.forceWorld, portH)) : 0,
              sailAreaM2: sailMesh.totalArea,
              attachedPct: lastAero ? Math.round(lastAero.attachedFraction * 100) : 0,
              waveDragN: -v3Dot(lastHydro.waveForceWorld, fwdH),
              viscousDragN: lastHydro.viscousDragN,
              panelSideLiftN: lastPanel ? Math.abs(v3Dot(lastPanel.potentialForceWorld, portH)) : 0,
              barKeelSepN: lastPanel ? Math.abs(v3Dot(lastPanel.separationForceWorld, portH)) : 0,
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
              triCount: hullAssembly.mesh.triangleCount,
            },
            stability,
          );
        }
      }
    } catch (err) {
      console.error('WindSim Shipyard frame error:', err);
    } finally {
      frameInFlight = false;
      requestAnimationFrame(frame);
    }
  }

  requestAnimationFrame(frame);
}

bootstrapDesigner();
