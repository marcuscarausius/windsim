import { SAIL_REEF_NOTCHES, SailTrimState, snapReefToNotch } from '../geometry/sailplan';
import { vec3 } from '../math/vec3';
import { MassItem, MassProperties } from '../physics/mass';
import { StabilitySummary } from '../physics/stability';
import { HullVizMode, RenderOptions } from '../render/webgpuRenderer';
import { SimDriveMode, SolverMode, TelemetrySnapshot } from '../ui/hud';
import { BuiltHullAssembly } from './hullBuilder';
import {
  CompiledRigResult,
  SailUiCategory,
  createDefaultMastForHull,
  createDefaultStayForHull,
  createSailForCategory,
  getActiveTrimGroups,
  isForeAndAftSailKind,
  reorderListItem,
  resolveSailClewLead,
  resolveSailCut,
  resolveSailHeadSpar,
  resolveSailLuffMount,
  resolveSailUiCategory,
  resolveStayMastId,
  syncTrimGroupOrderFromSails,
} from './rigBuilder';
import { STARTER_TEMPLATES } from './starterTemplates';
import {
  CustomSailBlueprint,
  HULL_MATERIAL_SPECS,
  HullFamily,
  HullMaterial,
  KeelType,
  MultihullLayout,
  RudderType,
  SailClewLead,
  SailCut,
  SailTackTarget,
  StayBlueprint,
  StayEndpoint,
  TrimControlKind,
  VesselBlueprint,
} from './vesselBlueprint';

export type DesignerAppMode = 'design' | 'test';
export type DesignStep = 'hull' | 'masts' | 'sails' | 'runningRigging' | 'payload';

export interface DesignViewOptions {
  showGrid: boolean;
  showMarkers: boolean;
  showRigging: boolean;
  showMassBoxes: boolean;
  showSharpEdges: boolean;
  wireframeMode: boolean;
  previewBraceDeg: number;
  previewSheetDeg: number;
}

export interface TestDriveState {
  mode: SimDriveMode;
  windSpeedKnots: number;
  windFromDeg: number;
  /** Per-group auto-trim flags keyed by TrimGroupBlueprint.id */
  groupAutoTrim: Record<string, boolean>;
  sailTrim: SailTrimState;
  thrustN: number;
  targetFroude: number;
  rudderDeg: number;
  sideWindFrac: number;
  waveScale: number;
}

export interface DesignInspectorSnapshot {
  hull: BuiltHullAssembly;
  rig: CompiledRigResult;
  massProps: MassProperties;
  resolvedBallastKg: number;
  stability: StabilitySummary;
}

export interface DesignerUiCallbacks {
  onLoadTemplate: (templateId: string) => void;
  onImportBlueprint: (bp: VesselBlueprint) => void;
  onExportBlueprint: () => void;
  onBlueprintChanged: (kind: 'hull' | 'rig' | 'mass') => void;
  onSelectionChanged: (sel: {
    mastId: string | null;
    sailId: string | null;
    stayId?: string | null;
    payloadId?: string | null;
  }) => void;
  onActiveStepChanged?: (step: DesignStep) => void;
  onDesignViewOptionsChanged: (opts: DesignViewOptions) => void;
  onResetDesignCamera: () => void;
  onLaunchSeaTrials: () => void;
  onReturnToDesigner: () => void;

  // Sea Trials callbacks
  onTestDriveChanged: (state: TestDriveState) => void;
  onSetRelativeWindAngle: (twaDeg: number) => void;
  onTestRenderOptsChanged: (opts: RenderOptions) => void;
  onSolverModeChanged: (mode: SolverMode) => void;
  onRunParityCheck: () => Promise<string>;
  onWakeEnabledChanged: (enabled: boolean) => void;
  onPanelBemEnabledChanged: (enabled: boolean) => void;
  onClothFsiEnabledChanged: (enabled: boolean) => void;
  onFreeWakeEnabledChanged: (enabled: boolean) => void;
  onTogglePause: () => boolean;
  onStepOnce: () => void;
  onHeelTest: (deg: number) => void;
  onResetTrials: () => void;
  onTestMassItemsChanged: (items: MassItem[]) => void;
}

const CAT_COLORS: Record<MassItem['category'], string> = {
  hull: '#94a3b8',
  ballast: '#60a5fa',
  rig: '#d4a373',
  cannons: '#f87171',
  cargo: '#fbbf24',
};

export function drawGZCurveOnCanvas(
  canvas: HTMLCanvasElement,
  stability: StabilitySummary | undefined,
  currentHeelDeg: number,
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx || !stability) return;

  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  const padL = 32;
  const padR = 10;
  const padT = 10;
  const padB = 18;
  const pw = w - padL - padR;
  const ph = h - padT - padB;

  const maxAbsGZ = Math.max(
    0.4,
    ...stability.curve.map((s) => Math.abs(s.gzMeters)),
  );
  const yMax = maxAbsGZ * 1.15;
  const yMin = -yMax * 0.45;
  const maxDeg = stability.curve[stability.curve.length - 1]?.heelDeg ?? 160;

  const xOf = (deg: number) => padL + (deg / maxDeg) * pw;
  const yOf = (gz: number) => padT + ((yMax - gz) / (yMax - yMin)) * ph;

  ctx.strokeStyle = 'rgba(148,163,184,0.16)';
  ctx.lineWidth = 1;
  for (const deg of [0, 30, 60, 90, 120, 150]) {
    const x = xOf(deg);
    ctx.beginPath();
    ctx.moveTo(x, padT);
    ctx.lineTo(x, h - padB);
    ctx.stroke();
  }

  const y0 = yOf(0);
  ctx.strokeStyle = 'rgba(148,163,184,0.45)';
  ctx.beginPath();
  ctx.moveTo(padL, y0);
  ctx.lineTo(w - padR, y0);
  ctx.stroke();

  ctx.beginPath();
  for (let i = 0; i < stability.curve.length; i++) {
    const s = stability.curve[i];
    const x = xOf(s.heelDeg);
    const y = yOf(s.gzMeters);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Fill positive area
  ctx.lineTo(xOf(maxDeg), y0);
  ctx.lineTo(xOf(0), y0);
  ctx.closePath();
  ctx.fillStyle = 'rgba(56,189,248,0.12)';
  ctx.fill();

  const clampedHeel = Math.max(0, Math.min(maxDeg, Math.abs(currentHeelDeg)));
  const hx = xOf(clampedHeel);
  ctx.strokeStyle = '#f87171';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(hx, padT);
  ctx.lineTo(hx, h - padB);
  ctx.stroke();

  ctx.fillStyle = '#94a3b8';
  ctx.font = '10px ui-monospace, monospace';
  ctx.fillText(`${yMax.toFixed(1)}m`, 2, padT + 8);
  ctx.fillText('0', 16, y0 + 3);
  for (const deg of [0, 60, 120]) {
    ctx.fillText(`${deg}°`, xOf(deg) - 7, h - 4);
  }
}

export class DesignerUiController {
  private mode: DesignerAppMode = 'design';
  private step: DesignStep = 'hull';
  private selectedMastId: string | null = null;
  private selectedSailId: string | null = null;
  private selectedStayId: string | null = null;
  private selectedPayloadId: string | null = null;
  private addSailMountTarget: { kind: 'mast' | 'stay'; id: string } | null = null;
  private activeTemplateId = 'blank_hull';

  // Design Inspector live refs (so dragging sliders updates inspector without tearing down left panel!)
  private inspectorMetricsEl: HTMLElement | null = null;
  private inspectorBudgetEl: HTMLElement | null = null;
  private inspectorGzCanvas: HTMLCanvasElement | null = null;
  private lastDesignSnapshot: DesignInspectorSnapshot | null = null;

  // Scrollbar preservation across in-place re-renders within the same mode & step
  private leftPanelEl: HTMLElement | null = null;
  private rightPanelEl: HTMLElement | null = null;
  private lastRenderedMode: DesignerAppMode | null = null;
  private lastRenderedStep: DesignStep | null = null;

  // Test Mode live refs
  private testTelemetryEl: HTMLElement | null = null;
  private testGzCanvas: HTMLCanvasElement | null = null;
  private testParityEl: HTMLElement | null = null;
  private testPauseBtn: HTMLButtonElement | null = null;
  private testWindDirInput: HTMLInputElement | null = null;
  private testWindDirValEl: HTMLElement | null = null;
  private testRudderInput: HTMLInputElement | null = null;
  private testRudderValEl: HTMLElement | null = null;
  private testGroupSliders = new Map<
    string,
    Array<{
      input: HTMLInputElement;
      valEl: HTMLElement;
      controlKind: TrimControlKind;
      minDeg: number;
      vangInput?: HTMLInputElement;
      vangValEl?: HTMLElement;
      jibCarInput?: HTMLInputElement;
      jibCarValEl?: HTMLElement;
    }>
  >();
  private testBoxAutoChecks: Array<{ check: HTMLInputElement; groupIds: string[] }> = [];
  private testSailReefControls = new Map<
    string,
    { valEl: HTMLElement; buttons: Array<{ notchId: string; value: number; btn: HTMLButtonElement }> }
  >();
  private testStability?: StabilitySummary;
  private lastTestMassItems: MassItem[] = [];
  private testClothFsiEnabled = true;
  private testFreeWakeEnabled = true;
  private testPanelBemEnabled = true;
  private testSolverMode: SolverMode = 'gpu';
  private wasmAvailable = false;
  private wasmLabel = 'C++ WASM';
  private testPaused = false;

  constructor(
    private root: HTMLElement,
    private blueprint: VesselBlueprint,
    private designViewOpts: DesignViewOptions,
    private testRenderOpts: RenderOptions,
    private testDrive: TestDriveState,
    private cb: DesignerUiCallbacks,
  ) {
    this.selectedMastId = blueprint.masts[0]?.id ?? null;
    this.selectedSailId = blueprint.sails[0]?.id ?? null;
    this.selectedStayId = blueprint.stays?.[0]?.id ?? null;
    this.selectedPayloadId = blueprint.mass.customItems[0]?.id ?? null;
    this.syncDefaultAddSailTarget();
    this.render();
  }

  private syncDefaultAddSailTarget(): void {
    const bp = this.blueprint;
    if (this.addSailMountTarget) {
      if (
        this.addSailMountTarget.kind === 'mast' &&
        bp.masts.some((m) => m.id === this.addSailMountTarget!.id)
      ) {
        return;
      }
      if (
        this.addSailMountTarget.kind === 'stay' &&
        (bp.stays ?? []).some((st) => st.id === this.addSailMountTarget!.id)
      ) {
        return;
      }
    }
    if (this.selectedMastId && bp.masts.some((m) => m.id === this.selectedMastId)) {
      this.addSailMountTarget = { kind: 'mast', id: this.selectedMastId };
    } else if (bp.masts.length > 0) {
      this.addSailMountTarget = { kind: 'mast', id: bp.masts[0].id };
    } else if ((bp.stays ?? []).length > 0) {
      this.addSailMountTarget = { kind: 'stay', id: bp.stays![0].id };
    } else {
      this.addSailMountTarget = null;
    }
  }

  private emitSelection(): void {
    this.cb.onSelectionChanged({
      mastId: this.selectedMastId,
      sailId: this.selectedSailId,
      stayId: this.selectedStayId,
      payloadId: this.selectedPayloadId,
    });
  }

  public setBlueprint(bp: VesselBlueprint, templateId?: string): void {
    this.blueprint = bp;
    if (templateId) this.activeTemplateId = templateId;
    this.selectedMastId = bp.masts[0]?.id ?? null;
    this.selectedSailId = bp.sails[0]?.id ?? null;
    this.selectedStayId = bp.stays?.[0]?.id ?? null;
    this.selectedPayloadId = bp.mass.customItems[0]?.id ?? null;
    this.addSailMountTarget = null;
    this.syncDefaultAddSailTarget();
    this.emitSelection();
    this.render(undefined, true);
  }

  public setWasmStatus(available: boolean, label = 'C++ WASM', active = false): void {
    this.wasmAvailable = available;
    this.wasmLabel = label;
    if (available && active) {
      this.testSolverMode = 'wasm';
    } else if (!available && this.testSolverMode === 'wasm') {
      this.testSolverMode = 'gpu';
    }
    if (this.mode === 'test') {
      this.render(this.lastTestMassItems);
    }
  }

  public setMode(
    mode: DesignerAppMode,
    testDrive?: TestDriveState,
    testRenderOpts?: RenderOptions,
    testMassItems?: MassItem[],
    testStability?: StabilitySummary,
  ): void {
    this.mode = mode;
    if (testDrive) this.testDrive = testDrive;
    if (testRenderOpts) this.testRenderOpts = { ...testRenderOpts };
    if (testMassItems) this.lastTestMassItems = testMassItems.map((m) => ({ ...m, position: { ...m.position }, size: { ...m.size } }));
    if (testStability) this.testStability = testStability;
    if (mode === 'test') {
      this.testPaused = false;
    }
    this.render(this.lastTestMassItems);
  }

  public updateDesignInspector(snap: DesignInspectorSnapshot): void {
    this.lastDesignSnapshot = snap;
    if (this.mode !== 'design') return;
    if (this.inspectorMetricsEl) {
      const dispT = snap.massProps.totalMassKg / 1000;
      const dispM3 = snap.massProps.totalMassKg / 1025;
      const saDisp = dispM3 > 0.05 ? snap.rig.totalSailArea / Math.pow(dispM3, 2 / 3) : 0;
      const ballastPct =
        snap.massProps.totalMassKg > 1 ? (snap.resolvedBallastKg / snap.massProps.totalMassKg) * 100 : 0;
      const gm = snap.stability.gmMeters;
      const gmClass = gm < 0.05 ? 'danger' : gm < 0.35 ? 'warn' : 'ok';
      const gmTag = gm < 0.05 ? 'UNSTABLE' : gm < 0.35 ? 'Tender' : gm > 2.2 ? 'Stiff' : 'Balanced';

      const leadPct =
        snap.rig.totalSailArea > 0.2
          ? ((snap.rig.ceLocal.x - snap.hull.approxClrX) / Math.max(1, snap.hull.sampler.length)) * 100
          : 0;
      const helmHint =
        snap.rig.totalSailArea <= 0.2
          ? 'No Sails'
          : leadPct > 12
            ? 'Lee Helm'
            : leadPct < -8
              ? 'Strong Weather'
              : 'Balanced Helm';

      const sinkage = -snap.stability.equilibriumZ;
      const remFreeboard = snap.hull.sampler.freeboard - sinkage;
      const fbClass = remFreeboard < 0.25 ? 'danger' : remFreeboard < 0.55 ? 'warn' : '';

      this.inspectorMetricsEl.innerHTML = `
        <div class="stat-card">
          <div class="stat-label">Displacement · Ballast</div>
          <div class="stat-val">${dispT.toFixed(1)} t · ${ballastPct.toFixed(0)}%</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">Stability GM₀ (${gmTag})</div>
          <div class="stat-val ${gmClass}">${gm.toFixed(2)} m</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">Max GZ · Vanishing (AVS)</div>
          <div class="stat-val">${snap.stability.maxGZ.toFixed(2)} m · ${snap.stability.vanishingAngleDeg.toFixed(0)}°</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">Predicted Freeboard</div>
          <div class="stat-val ${fbClass}">${remFreeboard.toFixed(2)} m</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">Sail Area · SA/Δ²ᐟ³</div>
          <div class="stat-val">${snap.rig.totalSailArea.toFixed(1)} m² · ${saDisp.toFixed(1)}</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">CE vs CLR Lead</div>
          <div class="stat-val">${leadPct >= 0 ? '+' : ''}${leadPct.toFixed(1)}% · ${helmHint}</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">LOA × Overall Beam</div>
          <div class="stat-val">${snap.hull.sampler.length.toFixed(1)} × ${snap.hull.sampler.overallBeam.toFixed(1)} m</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">Total Draft · CG Z</div>
          <div class="stat-val">${snap.hull.sampler.draftTotal.toFixed(2)} m · ${snap.massProps.cgLocal.z.toFixed(2)} m</div>
        </div>
      `;
    }

    if (this.inspectorGzCanvas) {
      drawGZCurveOnCanvas(this.inspectorGzCanvas, snap.stability, 0);
    }

    if (this.inspectorBudgetEl) {
      const b = snap.rig.budget;
      const wtOk = snap.hull.validation.watertight && snap.hull.validation.degenerateTriCount === 0;
      const bar = (label: string, val: number, max: number) => {
        const pct = Math.min(100, (val / Math.max(1, max)) * 100);
        const cls = val > max ? 'danger' : pct > 85 ? 'warn' : '';
        return `
          <div class="budget-row">
            <div class="budget-head"><span>${label}</span><strong>${val} / ${max}</strong></div>
            <div class="budget-bar"><div class="budget-fill ${cls}" style="width:${pct.toFixed(1)}%"></div></div>
          </div>
        `;
      };
      const warnHtml =
        b.warnings.length > 0 || !wtOk
          ? `<div class="warn-banner">${[
              !wtOk ? 'Mesh watertightness check flagged open edges!' : '',
              ...b.warnings,
            ]
              .filter(Boolean)
              .join('<br>')}</div>`
          : '';
      this.inspectorBudgetEl.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px">
          <span class="ok-pill">${wtOk ? 'Watertight Manifold ✓' : 'Check Mesh !'}</span>
          <span style="font-size:10px;color:var(--muted)">${snap.hull.rudders.length} rudder(s) · ${this.blueprint.sails.length} sail(s)</span>
        </div>
        <div class="budget-list">
          ${bar('Hull Mesh Tris', b.hullTris, b.maxHullTris)}
          ${bar('UVLM Sail Panels', b.vlmPanels, b.maxVlmPanels)}
          ${bar('XPBD Cloth Verts', b.clothVerts, b.maxClothVerts)}
          ${bar('Rigging Cables', b.cables, b.maxCables)}
        </div>
        ${warnHtml}
      `;
    }
  }

  public syncTestControls(state: TestDriveState): void {
    this.testDrive = state;
    if (this.mode !== 'test') return;
    const activeEl = document.activeElement;
    if (this.testWindDirInput && activeEl !== this.testWindDirInput) {
      this.testWindDirInput.value = String(Math.round(((state.windFromDeg % 360) + 360) % 360));
    }
    if (this.testWindDirValEl) {
      this.testWindDirValEl.textContent = `${Math.round(((state.windFromDeg % 360) + 360) % 360)}°`;
    }
    if (this.testRudderInput && activeEl !== this.testRudderInput) {
      this.testRudderInput.value = String(Math.round(state.rudderDeg));
    }
    if (this.testRudderValEl) {
      const r = state.rudderDeg;
      this.testRudderValEl.textContent =
        Math.abs(r) < 0.5 ? '0° Center' : r > 0 ? `+${r.toFixed(0)}° Port` : `${r.toFixed(0)}° Stbd`;
    }

    const leeSide = state.sailTrim.camberSign < 0 ? 'Stbd' : 'Port';
    for (const boxAuto of this.testBoxAutoChecks) {
      boxAuto.check.checked = boxAuto.groupIds.every((id) => state.groupAutoTrim[id] ?? true);
    }
    for (const [gid, refList] of this.testGroupSliders.entries()) {
      const val = state.sailTrim.groupAnglesDeg?.[gid] ?? 0;
      for (const refs of refList) {
        if (refs.controlKind === 'brace') {
          if (activeEl !== refs.input) refs.input.value = String(Math.round(val));
          refs.valEl.textContent = `${val >= 0 ? '+' : ''}${val.toFixed(0)}°`;
        } else {
          const mag = Math.max(refs.minDeg, Math.abs(val));
          if (activeEl !== refs.input) refs.input.value = String(Math.round(mag));
          refs.valEl.textContent =
            refs.minDeg === 0 && mag < 0.5 ? '0° Center' : `${mag.toFixed(0)}° · ${leeSide}`;
          if (refs.vangInput && refs.vangValEl) {
            const vp = Math.round((state.sailTrim.groupVangFrac?.[gid] ?? state.sailTrim.vangFrac ?? 0.75) * 100);
            if (activeEl !== refs.vangInput) refs.vangInput.value = String(vp);
            refs.vangValEl.textContent = vp < 3 ? '0% Loose' : vp > 97 ? '100% Hard' : `${vp}%`;
          }
          if (refs.jibCarInput && refs.jibCarValEl) {
            const cp = Math.round((state.sailTrim.groupJibCarFrac?.[gid] ?? state.sailTrim.jibCarFrac ?? 0) * 100);
            if (activeEl !== refs.jibCarInput) refs.jibCarInput.value = String(cp);
            refs.jibCarValEl.textContent = Math.abs(cp) < 3 ? 'Mid' : cp > 0 ? `+${cp}% Fwd` : `${cp}% Aft`;
          }
        }
      }
    }

    for (const [sid] of this.testSailReefControls.entries()) {
      const rf = state.sailTrim.sailReefFrac?.[sid] ?? state.sailTrim.reefFrac ?? 0;
      this.syncReefControlVisual(sid, rf);
    }
  }

  private syncReefControlVisual(sailId: string, reefFrac: number): void {
    const ctrl = this.testSailReefControls.get(sailId);
    if (!ctrl) return;
    const notch = snapReefToNotch(reefFrac);
    ctrl.valEl.textContent = notch.label;
    ctrl.valEl.classList.toggle('doused-label', notch.id === 'doused');
    for (const b of ctrl.buttons) {
      b.btn.classList.toggle('active', b.notchId === notch.id);
    }
  }

  public updateTestTelemetry(t: TelemetrySnapshot, stability: StabilitySummary): void {
    this.testStability = stability;
    if (this.mode !== 'test' || !this.testTelemetryEl) return;

    const knots = t.speedMs / 0.514444;
    const vmgKnots = t.vmgMs / 0.514444;
    const heelClass = Math.abs(t.heelDeg) > 45 ? 'danger' : Math.abs(t.heelDeg) > 25 ? 'warn' : '';
    const gmClass = t.gmMeters < 0.05 ? 'danger' : t.gmMeters < 0.35 ? 'warn' : 'ok';
    const awaSide = t.awaDeg >= 0 ? 'Port' : 'Stbd';

    this.testTelemetryEl.innerHTML = `
      <div class="stat-card">
        <div class="stat-label">Boat Speed · VMG</div>
        <div class="stat-val ok">${knots.toFixed(2)} kn · ${vmgKnots.toFixed(2)}</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">Froude · Leeway</div>
        <div class="stat-val">${t.froude.toFixed(2)} · ${t.leewayDeg.toFixed(1)}°</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">Apparent Wind</div>
        <div class="stat-val">${t.awsKnots.toFixed(1)} kn @ ${Math.abs(t.awaDeg).toFixed(0)}° ${awaSide}</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">Heel · Trim</div>
        <div class="stat-val ${heelClass}">${t.heelDeg.toFixed(1)}° · ${t.trimDeg.toFixed(1)}°</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">Sail Drive · Heel Force</div>
        <div class="stat-val">${(t.aeroDriveN / 1000).toFixed(2)} / ${(t.aeroHeelN / 1000).toFixed(2)} kN</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">Sail Area · Attached</div>
        <div class="stat-val">${t.sailAreaM2.toFixed(0)} m² · ${t.attachedPct}%</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">Wave · Viscous Drag</div>
        <div class="stat-val">${(t.waveDragN / 1000).toFixed(2)} / ${(t.viscousDragN / 1000).toFixed(2)} kN</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">BEM Side Lift · Sheet T</div>
        <div class="stat-val">${(t.panelSideLiftN / 1000).toFixed(2)} / ${(t.sheetTensionN / 1000).toFixed(1)} kN</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">Mass · Stability GM₀</div>
        <div class="stat-val ${gmClass}">${t.totalMassTonnes.toFixed(1)} t · ${t.gmMeters.toFixed(2)} m</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">Perf (${t.solverLabel ?? t.solverMode.toUpperCase()})</div>
        <div class="stat-val">${t.fps.toFixed(0)} FPS · ${t.computeMs.toFixed(1)} ms</div>
      </div>
    `;

    if (this.testGzCanvas) {
      drawGZCurveOnCanvas(this.testGzCanvas, stability, t.heelDeg);
    }
  }

  private render(testMassItems?: MassItem[], resetScroll = false): void {
    const preserveScroll =
      !resetScroll &&
      this.lastRenderedMode === this.mode &&
      (this.mode !== 'design' || this.lastRenderedStep === this.step);
    const prevLeftScroll = preserveScroll && this.leftPanelEl ? this.leftPanelEl.scrollTop : 0;
    const prevRightScroll = preserveScroll && this.rightPanelEl ? this.rightPanelEl.scrollTop : 0;

    this.root.innerHTML = '';
    this.leftPanelEl = null;
    this.rightPanelEl = null;
    this.inspectorMetricsEl = null;
    this.inspectorBudgetEl = null;
    this.inspectorGzCanvas = null;
    this.testTelemetryEl = null;
    this.testGzCanvas = null;
    this.testGroupSliders.clear();
    this.testBoxAutoChecks = [];
    this.testSailReefControls.clear();

    const topBar = this.buildTopBar();
    this.root.appendChild(topBar);

    let left: HTMLElement;
    let right: HTMLElement;
    if (this.mode === 'design') {
      left = this.buildDesignLeftPanel();
      right = this.buildDesignRightPanel();
      const hint = document.createElement('div');
      hint.className = 'hint-bar';
      hint.textContent =
        'Shipyard Design Mode (No Physics) · Left-drag: Orbit · Right-drag / Shift+drag: Pan · Scroll: Zoom';
      this.root.append(left, right, hint);
    } else {
      left = this.buildTestLeftPanel();
      right = this.buildTestRightPanel(testMassItems ?? this.lastTestMassItems);
      const hint = document.createElement('div');
      hint.className = 'hint-bar';
      hint.textContent =
        'Sea Trials · A/D or ←/→: Rudder · Space: Center Rudder · Left-drag: Orbit · Scroll: Zoom';
      this.root.append(left, right, hint);
    }

    this.leftPanelEl = left;
    this.rightPanelEl = right;
    this.lastRenderedMode = this.mode;
    this.lastRenderedStep = this.step;

    if (this.mode === 'design' && this.lastDesignSnapshot) {
      this.updateDesignInspector(this.lastDesignSnapshot);
    }
    if (preserveScroll) {
      left.scrollTop = prevLeftScroll;
      right.scrollTop = prevRightScroll;
    }
  }

  private buildTopBar(): HTMLElement {
    const bar = document.createElement('div');
    bar.className = 'top-bar';

    const nameInput = document.createElement('input');
    nameInput.type = 'text';
    nameInput.className = 'vessel-name-input';
    nameInput.value = this.blueprint.name;
    nameInput.title = 'Vessel Name';
    nameInput.disabled = this.mode === 'test';
    nameInput.addEventListener('change', () => {
      this.blueprint.name = nameInput.value.trim() || 'Unnamed Vessel';
    });

    const pill = document.createElement('span');
    pill.className = `mode-pill ${this.mode}`;
    pill.textContent = this.mode === 'design' ? 'Design Mode' : 'Sea Trials';

    const cta = document.createElement('button');
    if (this.mode === 'design') {
      cta.className = 'cta-launch';
      cta.textContent = 'Launch Sea Trials ▶';
      cta.addEventListener('click', () => this.cb.onLaunchSeaTrials());
    } else {
      cta.className = 'cta-return';
      cta.textContent = '◀ Return to Designer';
      cta.addEventListener('click', () => this.cb.onReturnToDesigner());
    }

    const nav = document.createElement('div');
    nav.className = 'nav-links';
    const aPresets = document.createElement('a');
    aPresets.className = 'nav-link';
    aPresets.href = './index.html';
    aPresets.textContent = 'Presets';
    const aWeather = document.createElement('a');
    aWeather.className = 'nav-link';
    aWeather.href = './weather.html';
    aWeather.textContent = 'Weather';
    nav.append(aPresets, aWeather);

    bar.append(nameInput, pill, cta, nav);
    return bar;
  }

  // ===========================================================================
  // DESIGN MODE — LEFT WORKBENCH PANEL
  // ===========================================================================
  private buildDesignLeftPanel(): HTMLElement {
    const panel = document.createElement('div');
    panel.className = 'panel panel-designer';

    panel.innerHTML = `
      <div class="title-row">
        <h1>WINDSIM SHIPYARD</h1>
        <span class="badge">Vessel Designer</span>
      </div>
    `;

    // 5-tab Shipyard Workbench Navigation (no step numbers, all tabs directly accessible)
    const tabs = document.createElement('div');
    tabs.className = 'step-tabs';
    const stepDefs: Array<{ id: DesignStep; label: string; tip: string }> = [
      { id: 'hull', label: 'Hull & Keel', tip: 'Starting Blueprint, Hull Shape, Material, Keel, Rudder & Ballast' },
      { id: 'masts', label: 'Masts & Stays', tip: 'Masts, Bowsprit & Standing Stays' },
      { id: 'sails', label: 'Sails', tip: 'Add & Configure Sails, Mounts, Cuts & Spars' },
      { id: 'runningRigging', label: 'Running Rigging', tip: 'Sail Trim Control Channels & Sail Channel Assignments' },
      { id: 'payload', label: 'Cargo & Guns', tip: 'Custom Cargo, Cannons & Crew Payloads' },
    ];
    for (const sd of stepDefs) {
      const b = document.createElement('button');
      b.className = `step-tab ${this.step === sd.id ? 'active' : ''}`;
      b.textContent = sd.label;
      b.title = sd.tip;
      b.addEventListener('click', () => {
        this.step = sd.id;
        this.cb.onActiveStepChanged?.(sd.id);
        this.render();
      });
      tabs.appendChild(b);
    }
    panel.appendChild(tabs);

    if (this.step === 'hull') {
      this.appendHullStepContent(panel);
    } else if (this.step === 'masts') {
      this.appendMastsStaysStepContent(panel);
    } else if (this.step === 'sails') {
      this.appendSailsStepContent(panel);
    } else if (this.step === 'runningRigging') {
      this.appendRunningRiggingStepContent(panel);
    } else {
      this.appendPayloadStepContent(panel);
    }

    return panel;
  }

  private appendHullStepContent(panel: HTMLElement): void {
    const h = this.blueprint.hull;
    const k = this.blueprint.keel;
    const r = this.blueprint.rudder;

    // Template & JSON Save/Load bar (Step 1 only)
    const tplSec = document.createElement('div');
    tplSec.className = 'section';
    tplSec.innerHTML = `<div class="section-title">Starting Blueprint & Save / Load</div>`;
    const tplSel = document.createElement('select');
    for (const t of STARTER_TEMPLATES) {
      const opt = document.createElement('option');
      opt.value = t.id;
      opt.textContent = t.label;
      if (t.id === this.activeTemplateId) opt.selected = true;
      tplSel.appendChild(opt);
    }
    tplSel.addEventListener('change', () => {
      this.activeTemplateId = tplSel.value;
      this.cb.onLoadTemplate(tplSel.value);
    });

    const ioRow = document.createElement('div');
    ioRow.className = 'btn-row';
    const saveBtn = this.makeBtn('Save JSON', () => this.cb.onExportBlueprint());
    const loadBtn = this.makeBtn('Load JSON', () => {
      const inp = document.createElement('input');
      inp.type = 'file';
      inp.accept = '.json,application/json';
      inp.onchange = async () => {
        const f = inp.files?.[0];
        if (!f) return;
        try {
          const parsed = JSON.parse(await f.text()) as VesselBlueprint;
          if (parsed && parsed.version === 1 && parsed.hull) {
            this.cb.onImportBlueprint(parsed);
          }
        } catch (err) {
          console.error('Failed to load blueprint JSON:', err);
        }
      };
      inp.click();
    });
    ioRow.append(saveBtn, loadBtn);
    tplSec.append(tplSel, ioRow);
    panel.appendChild(tplSec);

    // 1. Parametrization Family, Multihull Layout & Hull Material
    const famSec = document.createElement('div');
    famSec.className = 'section';
    famSec.innerHTML = `<div class="section-title">Hull Parametrization, Layout & Material</div>`;

    const famRow = this.makeSelectRow<HullFamily>(
      'Hull Family',
      [
        ['classic', 'Classic Displacement (Wineglass / Warship / Yacht)'],
        ['wigley', 'Parabolic Slender (Generalized Wigley)'],
        ['hardChine', 'Hard-Chine Barge / Sharpie (Flat / V-Bottom)'],
      ],
      h.family,
      (val) => {
        h.family = val;
        if (val !== 'classic' && k.type === 'bar') k.type = 'fin';
        this.cb.onBlueprintChanged('hull');
        this.render();
      },
    );

    const layoutRow = this.makeSelectRow<MultihullLayout>(
      'Hull Layout',
      [
        ['monohull', 'Monohull (Single Hull)'],
        ['catamaran', 'Catamaran (Twin Demihulls + Twin Rudders)'],
        ['trimaran', 'Trimaran (Main Hull + Twin Outrigger Amas)'],
      ],
      h.layout,
      (val) => {
        h.layout = val;
        if (val === 'catamaran') {
          h.beam = Math.min(h.beam, 2.4);
          h.hullSpacing = Math.max(h.hullSpacing, h.beam + 3.2);
          if (k.type === 'bar') k.type = 'twinFin';
        }
        this.cb.onBlueprintChanged('hull');
        this.render();
      },
    );

    const matRow = this.makeSelectRow<HullMaterial>(
      'Hull Material',
      (Object.keys(HULL_MATERIAL_SPECS) as HullMaterial[]).map((key) => [key, HULL_MATERIAL_SPECS[key].label]),
      h.material,
      (val) => {
        h.material = val;
        this.cb.onBlueprintChanged('hull');
        this.render();
      },
    );
    matRow.title = HULL_MATERIAL_SPECS[h.material].hullColorHint;

    famSec.append(famRow, layoutRow, matRow);
    panel.appendChild(famSec);

    // 2. Principal Dimensions
    const dimSec = document.createElement('div');
    dimSec.className = 'section';
    dimSec.innerHTML = `<div class="section-title">Principal Dimensions</div>`;
    const triggerHull = () => this.cb.onBlueprintChanged('hull');

    dimSec.append(
      this.makeSlider('Length Overall (LOA)', 6, 46, 0.5, h.length, (v) => { h.length = v; triggerHull(); }, (v) => `${v.toFixed(1)} m`),
      this.makeSlider(
        h.layout === 'catamaran' ? 'Demihull Beam' : 'Maximum Beam',
        1.1,
        12.5,
        0.1,
        h.beam,
        (v) => { h.beam = v; triggerHull(); },
        (v) => `${v.toFixed(1)} m`,
      ),
      this.makeSlider('Canoe Draft', 0.3, 4.2, 0.05, h.draft, (v) => { h.draft = v; triggerHull(); }, (v) => `${v.toFixed(2)} m`),
      this.makeSlider('Midships Freeboard', 0.4, 5.0, 0.05, h.freeboard, (v) => { h.freeboard = v; triggerHull(); }, (v) => `${v.toFixed(2)} m`),
      this.makeSlider('Bow Sheer Rise', 0, 2.8, 0.05, h.bowSheer, (v) => { h.bowSheer = v; triggerHull(); }, (v) => `${v.toFixed(2)} m`),
      this.makeSlider('Stern Sheer Rise', 0, 3.2, 0.05, h.sternSheer, (v) => { h.sternSheer = v; triggerHull(); }, (v) => `${v.toFixed(2)} m`),
    );

    if (h.layout !== 'monohull') {
      dimSec.append(
        this.makeSlider(
          h.layout === 'catamaran' ? 'Demihull Spacing' : 'Outrigger Span',
          3.5,
          18.0,
          0.2,
          h.hullSpacing,
          (v) => { h.hullSpacing = v; triggerHull(); },
          (v) => `${v.toFixed(1)} m`,
        ),
      );
      if (h.layout === 'trimaran') {
        dimSec.append(
          this.makeSlider('Ama Length Ratio', 0.55, 1.0, 0.02, h.amaLengthFrac, (v) => { h.amaLengthFrac = v; triggerHull(); }, (v) => `${Math.round(v * 100)}%`),
          this.makeSlider('Ama Beam Ratio', 0.22, 0.55, 0.02, h.amaBeamFrac, (v) => { h.amaBeamFrac = v; triggerHull(); }, (v) => `${Math.round(v * 100)}%`),
        );
      }
    }
    panel.appendChild(dimSec);

    // 3. Family-Specific Shape Parameters
    const shapeSec = document.createElement('div');
    shapeSec.className = 'section';
    shapeSec.innerHTML = `<div class="section-title">Hull Form Parameters</div>`;
    if (h.family === 'classic') {
      shapeSec.append(
        this.makeSlider('Max Beam Position (Aft↔Fwd)', 0.36, 0.66, 0.01, h.maxBeamPos, (v) => { h.maxBeamPos = v; triggerHull(); }, (v) => `${Math.round(v * 100)}%`),
        this.makeSlider('Bow Fullness (Clipper↔Bluff)', 1.2, 3.3, 0.05, h.bowFullness, (v) => { h.bowFullness = v; triggerHull(); }, (v) => v.toFixed(2)),
        this.makeSlider('Transom Width Fraction', 0.08, 0.90, 0.02, h.transomFraction, (v) => { h.transomFraction = v; triggerHull(); }, (v) => `${Math.round(v * 100)}%`),
        this.makeSlider('Wineglass Bilge Hollow', 0, 1.0, 0.02, h.wineglass, (v) => { h.wineglass = v; triggerHull(); }, (v) => `${Math.round(v * 100)}%`),
        this.makeSlider('Topsides (Flare↔Tumblehome)', -0.20, 0.30, 0.01, h.tumblehome, (v) => { h.tumblehome = v; triggerHull(); }, (v) => `${v >= 0 ? '+' : ''}${Math.round(v * 100)}%`),
        this.makeSlider('Bottom Rocker', 0, 1.0, 0.02, h.rocker, (v) => { h.rocker = v; triggerHull(); }, (v) => `${Math.round(v * 100)}%`),
        this.makeSlider('Chine Sharpness', 0, 1.0, 0.05, h.chineHardness, (v) => { h.chineHardness = v; triggerHull(); }, (v) => `${Math.round(v * 100)}%`),
      );
    } else if (h.family === 'wigley') {
      shapeSec.append(
        this.makeSlider('Longitudinal Exponent (2=Parabolic)', 1.4, 4.0, 0.1, h.longitudinalExp, (v) => { h.longitudinalExp = v; triggerHull(); }, (v) => v.toFixed(1)),
        this.makeSlider('Vertical Section Exponent', 1.4, 4.0, 0.1, h.verticalExp, (v) => { h.verticalExp = v; triggerHull(); }, (v) => v.toFixed(1)),
      );
    } else {
      shapeSec.append(
        this.makeSlider('Bottom Flatness / Width', 0.45, 0.95, 0.02, h.bottomWidthFrac, (v) => { h.bottomWidthFrac = v; triggerHull(); }, (v) => `${Math.round(v * 100)}%`),
        this.makeSlider('V-Bottom Deadrise Angle', 0, 22, 1, h.deadriseDeg, (v) => { h.deadriseDeg = v; triggerHull(); }, (v) => `${v.toFixed(0)}°`),
        this.makeSlider('Bow Taper (Sharpie↔Scow)', 0.12, 0.88, 0.02, h.bowTaper, (v) => { h.bowTaper = v; triggerHull(); }, (v) => `${Math.round(v * 100)}%`),
        this.makeSlider('Transom Width Fraction', 0.30, 0.95, 0.02, h.transomFraction, (v) => { h.transomFraction = v; triggerHull(); }, (v) => `${Math.round(v * 100)}%`),
        this.makeSlider('Bottom Rocker', 0, 1.0, 0.02, h.rocker, (v) => { h.rocker = v; triggerHull(); }, (v) => `${Math.round(v * 100)}%`),
      );
    }
    panel.appendChild(shapeSec);

    // 4. Keel & Rudder Appendages
    const appSec = document.createElement('div');
    appSec.className = 'section';
    appSec.innerHTML = `<div class="section-title">Keel & Steering Rudder</div>`;

    const keelOpts: Array<[KeelType, string]> = [
      ['none', 'No Keel (Shoal Canoe Body)'],
      ...(h.family === 'classic' ? ([['bar', 'Integrated Timber Bar / Full Keel']] as Array<[KeelType, string]>) : []),
      ['fin', 'Detached NACA Fin Keel (+ Optional Bulb)'],
      ['twinFin', h.layout === 'catamaran' ? 'Twin Demihull Daggerboards' : 'Twin Bilge Keels'],
    ];
    appSec.appendChild(
      this.makeSelectRow<KeelType>('Keel Type', keelOpts, k.type, (val) => {
        k.type = val;
        this.cb.onBlueprintChanged('hull');
        this.render();
      }),
    );

    if (k.type !== 'none') {
      appSec.appendChild(
        this.makeSlider('Keel Depth', 0.25, 3.8, 0.05, k.depth, (v) => { k.depth = v; triggerHull(); }, (v) => `${v.toFixed(2)} m`),
      );
      if (k.type === 'bar') {
        appSec.appendChild(
          this.makeSlider('Bar Keel Half-Width', 0.08, 0.38, 0.01, k.barHalfWidth, (v) => { k.barHalfWidth = v; triggerHull(); }, (v) => `${v.toFixed(2)} m`),
        );
      } else {
        appSec.append(
          this.makeSlider('Keel Fore/Aft Pos', -0.22, 0.22, 0.01, k.xFrac, (v) => { k.xFrac = v; triggerHull(); }, (v) => `${(v * 100).toFixed(0)}% L`),
          this.makeSlider('Root Chord', 0.5, Math.max(4.5, h.length * 0.35), 0.1, k.rootChord, (v) => { k.rootChord = v; triggerHull(); }, (v) => `${v.toFixed(1)} m`),
          this.makeSlider('Tip Chord', 0.3, Math.max(3.5, h.length * 0.28), 0.1, k.tipChord, (v) => { k.tipChord = v; triggerHull(); }, (v) => `${v.toFixed(1)} m`),
        );
        if (k.type === 'fin') {
          appSec.append(
            this.makeSlider('Lead Bulb Length (0=Off)', 0, 4.2, 0.1, k.bulbLength, (v) => { k.bulbLength = v; triggerHull(); }, (v) => (v < 0.05 ? 'None' : `${v.toFixed(1)} m`)),
            this.makeSlider('Lead Bulb Radius', 0.08, 0.55, 0.02, k.bulbRadius, (v) => { k.bulbRadius = v; triggerHull(); }, (v) => `${v.toFixed(2)} m`),
          );
        }
      }
    }

    appSec.appendChild(
      this.makeSelectRow<RudderType>(
        'Rudder Type',
        [
          ['transom', 'Transom-Hung Sternpost Rudder'],
          ['spade', 'Balanced Underwater Spade Rudder'],
          ['none', 'No Rudder (Sail-Steering Only)'],
        ],
        r.type,
        (val) => {
          r.type = val;
          this.cb.onBlueprintChanged('hull');
          this.render();
        },
      ),
    );
    if (r.type !== 'none') {
      appSec.append(
        this.makeSlider('Rudder Chord', 0.3, 2.0, 0.05, r.chord, (v) => { r.chord = v; triggerHull(); }, (v) => `${v.toFixed(2)} m`),
        this.makeSlider('Rudder Span / Depth', 0.5, 4.4, 0.1, r.depth, (v) => { r.depth = v; triggerHull(); }, (v) => `${v.toFixed(1)} m`),
      );
      if (r.type === 'spade') {
        appSec.appendChild(
          this.makeSlider('Spade Rudder Pos', -0.46, -0.24, 0.01, r.xFrac, (v) => { r.xFrac = v; triggerHull(); }, (v) => `${(v * 100).toFixed(0)}% L`),
        );
      }
    }
    panel.appendChild(appSec);

    // 5. Keel Ballast (moved from Trim & Mass into Hull & Keel!)
    const bp = this.blueprint;
    const triggerMass = () => this.cb.onBlueprintChanged('mass');
    const balSec = document.createElement('div');
    balSec.className = 'section';
    balSec.innerHTML = `<div class="section-title">Keel Ballast (Auto-Derived Mass)</div>`;

    balSec.appendChild(
      this.makeCheckbox('Auto-Balance Ballast to Design Waterline', bp.mass.autoBallast, (checked) => {
        bp.mass.autoBallast = checked;
        triggerMass();
        this.render();
      }),
    );

    if (!bp.mass.autoBallast) {
      const maxBallast = Math.max(15000, Math.round(h.length * h.beam * h.draft * 700));
      balSec.appendChild(
        this.makeSlider(
          'Ballast Mass',
          0,
          maxBallast,
          Math.max(50, Math.round(maxBallast / 120)),
          bp.mass.ballastKg,
          (v) => { bp.mass.ballastKg = v; triggerMass(); },
          (v) => `${(v / 1000).toFixed(2)} t`,
        ),
      );
    }
    balSec.appendChild(
      this.makeSlider(
        'Ballast Fore/Aft Trim',
        -0.20,
        0.20,
        0.01,
        bp.mass.ballastXFrac,
        (v) => { bp.mass.ballastXFrac = v; triggerMass(); },
        (v) => `${v >= 0 ? '+' : ''}${(v * 100).toFixed(0)}% L`,
      ),
    );
    panel.appendChild(balSec);
  }

  private appendMastsStaysStepContent(panel: HTMLElement): void {
    const bp = this.blueprint;
    const triggerRig = () => this.cb.onBlueprintChanged('rig');

    // Masts & Bowsprit Section
    const mastSec = document.createElement('div');
    mastSec.className = 'section';
    const mastHeader = document.createElement('div');
    mastHeader.style.display = 'flex';
    mastHeader.style.justifyContent = 'space-between';
    mastHeader.style.alignItems = 'center';
    mastHeader.innerHTML = `<div class="section-title">Masts (${bp.masts.length}) & Bowsprit</div>`;
    const addMastBtn = this.makeBtn('+ Add Mast', () => {
      const m = createDefaultMastForHull(bp, bp.masts.length);
      bp.masts.push(m);
      this.selectedMastId = m.id;
      this.emitSelection();
      triggerRig();
      this.render();
    });
    addMastBtn.className = 'mini-btn active';
    mastHeader.appendChild(addMastBtn);
    mastSec.appendChild(mastHeader);

    // Bowsprit quick toggle + sliders
    const bsCheck = this.makeCheckbox('Enable Bowsprit / Jibboom', bp.bowsprit.enabled, (checked) => {
      bp.bowsprit.enabled = checked;
      triggerRig();
      this.render();
    });
    mastSec.appendChild(bsCheck);
    if (bp.bowsprit.enabled) {
      mastSec.append(
        this.makeSlider('Bowsprit Length', 1.0, 14.0, 0.2, bp.bowsprit.length, (v) => { bp.bowsprit.length = v; triggerRig(); }, (v) => `${v.toFixed(1)} m`),
        this.makeSlider('Bowsprit Angle', 0, 26, 1, bp.bowsprit.angleDeg, (v) => { bp.bowsprit.angleDeg = v; triggerRig(); }, (v) => `${v.toFixed(0)}°`),
      );
    }

    // Mast list
    const mastList = document.createElement('div');
    mastList.className = 'item-list';
    for (const m of bp.masts) {
      const card = document.createElement('div');
      card.className = `item-card ${m.id === this.selectedMastId ? 'selected' : ''}`;
      card.innerHTML = `
        <div class="item-meta">
          <div class="item-title">${m.name}</div>
          <div class="item-sub">X ${(m.xFrac * 100).toFixed(0)}% · Y ${m.yOffset.toFixed(1)}m · H ${m.height.toFixed(1)}m</div>
        </div>
      `;
      const acts = document.createElement('div');
      acts.className = 'item-actions';
      const del = this.makeBtn('×', () => {
        bp.masts = bp.masts.filter((x) => x.id !== m.id);
        bp.sails = bp.sails.filter((s) => s.mastId !== m.id);
        if (bp.stays) {
          bp.stays = bp.stays.filter(
            (st) =>
              !(st.from.kind === 'mast' && st.from.mastId === m.id) &&
              !(st.to.kind === 'mast' && st.to.mastId === m.id),
          );
        }
        if (this.selectedMastId === m.id) this.selectedMastId = bp.masts[0]?.id ?? null;
        if (!bp.sails.some((s) => s.id === this.selectedSailId)) this.selectedSailId = bp.sails[0]?.id ?? null;
        if (!bp.stays?.some((st) => st.id === this.selectedStayId)) this.selectedStayId = bp.stays?.[0]?.id ?? null;
        this.emitSelection();
        triggerRig();
        this.render();
      });
      del.className = 'mini-btn danger';
      del.addEventListener('click', (e) => e.stopPropagation());
      acts.appendChild(del);
      card.appendChild(acts);
      card.addEventListener('click', () => {
        this.selectedMastId = m.id;
        this.addSailMountTarget = { kind: 'mast', id: m.id };
        this.emitSelection();
        this.render();
      });
      mastList.appendChild(card);
    }
    mastSec.appendChild(mastList);

    // Selected Mast Editor
    const selMast = bp.masts.find((m) => m.id === this.selectedMastId);
    if (selMast) {
      const box = document.createElement('div');
      box.className = 'editor-box';
      box.innerHTML = `<div class="editor-header"><span>Edit Mast: ${selMast.name}</span></div>`;
      const nameRow = document.createElement('div');
      nameRow.className = 'field-row';
      nameRow.innerHTML = `<span>Name</span>`;
      const inp = document.createElement('input');
      inp.type = 'text';
      inp.value = selMast.name;
      inp.addEventListener('change', () => {
        selMast.name = inp.value.trim() || 'Mast';
        this.render();
      });
      nameRow.appendChild(inp);
      box.appendChild(nameRow);

      const maxY = Math.max(2.0, bp.hull.layout === 'monohull' ? bp.hull.beam * 0.45 : bp.hull.hullSpacing * 0.55);
      box.append(
        this.makeSlider('Fore/Aft Pos (X)', -0.44, 0.44, 0.01, selMast.xFrac, (v) => { selMast.xFrac = v; triggerRig(); }, (v) => `${(v * 100).toFixed(0)}% L`),
        this.makeSlider('Lateral Offset (Y, Twin Masts)', -maxY, maxY, 0.1, selMast.yOffset, (v) => { selMast.yOffset = v; triggerRig(); }, (v) => `${v >= 0 ? '+' : ''}${v.toFixed(1)} m`),
        this.makeSlider('Mast Height Above Deck', 3.5, 42, 0.5, selMast.height, (v) => { selMast.height = v; triggerRig(); }, (v) => `${v.toFixed(1)} m`),
        this.makeSlider('Mast Rake (+ = Aft)', -10, 18, 0.5, selMast.rakeDeg, (v) => { selMast.rakeDeg = v; triggerRig(); }, (v) => `${v >= 0 ? '+' : ''}${v.toFixed(1)}°`),
        this.makeSlider('Base Radius', 0.06, 0.48, 0.01, selMast.baseRadius, (v) => { selMast.baseRadius = v; triggerRig(); }, (v) => `${v.toFixed(2)} m`),
        this.makeCheckbox('Spreaders', selMast.spreaders, (checked) => { selMast.spreaders = checked; triggerRig(); }),
      );
      mastSec.appendChild(box);
    }
    panel.appendChild(mastSec);

    // Standing Stays Section (Forestays, Inter-Mast Stays, Triatic Stays)
    if (!bp.stays) bp.stays = [];
    const staySec = document.createElement('div');
    staySec.className = 'section';
    const stayHeader = document.createElement('div');
    stayHeader.style.display = 'flex';
    stayHeader.style.justifyContent = 'space-between';
    stayHeader.style.alignItems = 'center';
    stayHeader.innerHTML = `<div class="section-title">Standing Stays (${bp.stays.length})</div>`;
    const addStayBtn = this.makeBtn('+ Add Stay', () => {
      const st = createDefaultStayForHull(bp, bp.stays!.length);
      bp.stays!.push(st);
      this.selectedStayId = st.id;
      this.emitSelection();
      triggerRig();
      this.render();
    });
    addStayBtn.className = 'mini-btn active';
    stayHeader.appendChild(addStayBtn);
    staySec.appendChild(stayHeader);

    const fmtEp = (ep: StayEndpoint): string => {
      if (ep.kind === 'bow') return 'Bow';
      if (ep.kind === 'bowspritTip') return 'Bowsprit Tip';
      if (ep.kind === 'bowspritMid') return 'Bowsprit Mid';
      if (ep.kind === 'deck') return `Deck (${Math.round(ep.xFrac * 100)}%)`;
      const mName = bp.masts.find((m) => m.id === ep.mastId)?.name ?? 'Mast';
      return `${mName} @ ${Math.round(ep.zFrac * 100)}%`;
    };

    const stayList = document.createElement('div');
    stayList.className = 'item-list';
    for (const st of bp.stays) {
      const card = document.createElement('div');
      card.className = `item-card ${st.id === this.selectedStayId ? 'selected' : ''}`;
      card.innerHTML = `
        <div class="item-meta">
          <div class="item-title">${st.name}</div>
          <div class="item-sub">${fmtEp(st.from)} → ${fmtEp(st.to)}</div>
        </div>
      `;
      const acts = document.createElement('div');
      acts.className = 'item-actions';
      const del = this.makeBtn('×', () => {
        bp.stays = (bp.stays ?? []).filter((x) => x.id !== st.id);
        for (const sl of bp.sails) {
          if (sl.stayId === st.id) sl.stayId = bp.stays[0]?.id;
        }
        if (this.selectedStayId === st.id) this.selectedStayId = bp.stays[0]?.id ?? null;
        this.emitSelection();
        triggerRig();
        this.render();
      });
      del.className = 'mini-btn danger';
      del.addEventListener('click', (e) => e.stopPropagation());
      acts.appendChild(del);
      card.appendChild(acts);
      card.addEventListener('click', () => {
        this.selectedStayId = st.id;
        this.addSailMountTarget = { kind: 'stay', id: st.id };
        this.emitSelection();
        this.render();
      });
      stayList.appendChild(card);
    }
    staySec.appendChild(stayList);

    const selStay = bp.stays.find((st) => st.id === this.selectedStayId);
    if (selStay) {
      staySec.appendChild(this.buildStayEditorBox(selStay, triggerRig));
    }
    panel.appendChild(staySec);
  }

  private describeSailSummary(s: CustomSailBlueprint): string {
    const bp = this.blueprint;
    const mName = bp.masts.find((m) => m.id === s.mastId)?.name ?? 'Mast';
    const cat = resolveSailUiCategory(s);
    if (cat === 'square') return `SQUARE · ${mName}`;
    if (cat === 'lateen') return `LATEEN · ${mName}`;
    if (cat === 'junk') return `JUNK · ${mName}`;
    if (cat === 'spinnaker') return `SPINNAKER · ${mName}`;
    if (cat === 'gaff') {
      const sparTag = resolveSailHeadSpar(s) === 'sprit' ? 'SPRITSAIL' : 'GAFF';
      return `${sparTag} · ${mName}`;
    }
    const luffMount = resolveSailLuffMount(s);
    const mountStr =
      luffMount === 'stay'
        ? `Stay: ${bp.stays?.find((st) => st.id === s.stayId)?.name ?? 'Standing Stay'}`
        : mName;
    if (cat === 'bermudan') {
      return `BERMUDAN · ${mountStr}`;
    }
    const sailCut = resolveSailCut(s);
    const shapeTag =
      sailCut === 'quad' ? 'QUAD STAYSAIL' : sailCut === 'highClew' ? 'HIGH-CLEW STAYSAIL' : 'STAYSAIL';
    return `${shapeTag} · ${mountStr}`;
  }

  private describeSailEditorKind(s: CustomSailBlueprint): string {
    const cat = resolveSailUiCategory(s);
    if (cat === 'square') return 'Square';
    if (cat === 'gaff') return resolveSailHeadSpar(s) === 'sprit' ? 'Gaff (Spritsail)' : 'Gaff';
    if (cat === 'junk') return 'Junk';
    if (cat === 'lateen') return 'Lateen';
    if (cat === 'bermudan') return 'Bermudan';
    if (cat === 'spinnaker') return 'Spinnaker';
    return 'Staysail';
  }

  private appendRigPreviewSection(panel: HTMLElement): void {
    const prevSec = document.createElement('div');
    prevSec.className = 'section';
    prevSec.innerHTML = `<div class="section-title">Static Rig Articulation Preview</div>`;
    prevSec.append(
      this.makeSlider(
        'Preview Yard Brace',
        -50,
        50,
        2,
        this.designViewOpts.previewBraceDeg,
        (v) => {
          this.designViewOpts.previewBraceDeg = v;
          this.cb.onDesignViewOptionsChanged({ ...this.designViewOpts });
        },
        (v) => `${v >= 0 ? '+' : ''}${v.toFixed(0)}°`,
      ),
      this.makeSlider(
        'Preview Sheet Ease',
        -70,
        70,
        2,
        this.designViewOpts.previewSheetDeg,
        (v) => {
          this.designViewOpts.previewSheetDeg = v;
          this.cb.onDesignViewOptionsChanged({ ...this.designViewOpts });
        },
        (v) => `${v >= 0 ? '+' : ''}${v.toFixed(0)}°`,
      ),
    );
    panel.appendChild(prevSec);
  }

  private appendSailsStepContent(panel: HTMLElement): void {
    const bp = this.blueprint;
    const triggerRig = () => this.cb.onBlueprintChanged('rig');
    this.syncDefaultAddSailTarget();

    // Static Rig Trim Preview
    this.appendRigPreviewSection(panel);

    // Sails Section — 4 non-overlapping sail families + Target Mast / Stay selector
    const sailSec = document.createElement('div');
    sailSec.className = 'section';
    sailSec.innerHTML = `<div class="section-title">Sails (${bp.sails.length}) — Add Sail</div>`;

    const stays = bp.stays ?? [];
    if (bp.masts.length > 0 || stays.length > 0) {
      const targetRow = document.createElement('div');
      targetRow.className = 'field-row';
      targetRow.innerHTML = `<span>Mount Target</span>`;

      const targetSel = document.createElement('select');
      const curVal = this.addSailMountTarget
        ? `${this.addSailMountTarget.kind}:${this.addSailMountTarget.id}`
        : '';

      if (bp.masts.length > 0) {
        const ogMasts = document.createElement('optgroup');
        ogMasts.label = 'Masts';
        for (const m of bp.masts) {
          const opt = document.createElement('option');
          opt.value = `mast:${m.id}`;
          opt.textContent = `Mast: ${m.name}`;
          if (opt.value === curVal) opt.selected = true;
          ogMasts.appendChild(opt);
        }
        targetSel.appendChild(ogMasts);
      }

      if (stays.length > 0) {
        const ogStays = document.createElement('optgroup');
        ogStays.label = 'Standing Stays';
        for (const st of stays) {
          const opt = document.createElement('option');
          opt.value = `stay:${st.id}`;
          opt.textContent = `Stay: ${st.name}`;
          if (opt.value === curVal) opt.selected = true;
          ogStays.appendChild(opt);
        }
        targetSel.appendChild(ogStays);
      }

      targetSel.addEventListener('change', () => {
        const [tKind, ...rest] = targetSel.value.split(':');
        const tId = rest.join(':');
        if (tKind === 'mast') {
          this.addSailMountTarget = { kind: 'mast', id: tId };
          this.selectedMastId = tId;
          this.selectedStayId = null;
        } else if (tKind === 'stay') {
          this.addSailMountTarget = { kind: 'stay', id: tId };
          this.selectedStayId = tId;
          this.selectedMastId = null;
        }
        this.emitSelection();
        this.render();
      });

      const addStayMini = this.makeBtn('+Stay', () => {
        bp.stays ??= [];
        if (bp.masts.length === 0) {
          const m = createDefaultMastForHull(bp, 0);
          bp.masts.push(m);
        }
        const st = createDefaultStayForHull(bp, bp.stays.length);
        bp.stays.push(st);
        this.addSailMountTarget = { kind: 'stay', id: st.id };
        this.selectedStayId = st.id;
        this.selectedMastId = null;
        this.emitSelection();
        triggerRig();
        this.render();
      });
      addStayMini.className = 'mini-btn';
      addStayMini.title = 'Add a new Standing Stay and target it for stay-bent sails';

      targetRow.append(targetSel, addStayMini);
      sailSec.appendChild(targetRow);
    } else {
      const note = document.createElement('div');
      note.className = 'subtitle';
      note.textContent = 'No masts or stays yet — adding a sail will auto-step a Mainmast (or configure them in Masts & Stays).';
      sailSec.appendChild(note);
    }

    const isStayTarget = this.addSailMountTarget?.kind === 'stay';
    const ensureTargetMast = () => {
      if (this.addSailMountTarget?.kind === 'mast') {
        const found = bp.masts.find((m) => m.id === this.addSailMountTarget!.id);
        if (found) return found;
      }
      let m = bp.masts.find((x) => x.id === this.selectedMastId) ?? bp.masts[0];
      if (!m) {
        m = createDefaultMastForHull(bp, 0);
        bp.masts.push(m);
        this.selectedMastId = m.id;
        this.addSailMountTarget = { kind: 'mast', id: m.id };
      }
      return m;
    };

    const addGrid = document.createElement('div');
    addGrid.className = 'add-sail-grid';

    // 7 spar & controllable-running-rigging sail categories:
    // Bermudan & Staysail mount to either a Mast or a Standing Stay; the other 5 mount to a Mast.
    const sailCategoryDefs: Array<{
      cat: SailUiCategory;
      label: string;
      stayLabel?: string;
      supportsStay: boolean;
      tip: string;
    }> = [
      {
        cat: 'bermudan',
        label: '+ Bermudan',
        stayLabel: '+ Bermudan (Stay)',
        supportsStay: true,
        tip: 'Triangular sail bent to a mast or stay with a fitted boom, controllable sheet & kicker',
      },
      {
        cat: 'staysail',
        label: '+ Staysail',
        stayLabel: '+ Staysail (Stay)',
        supportsStay: true,
        tip: 'Sparless triangular or quadrangular sail bent to a stay or mast (sheet + optional peak halyard)',
      },
      {
        cat: 'gaff',
        label: '+ Gaff',
        supportsStay: false,
        tip: '4-sided mast sail with gaff or sprit upper spar and boom, controllable mainsheet',
      },
      {
        cat: 'square',
        label: '+ Square',
        supportsStay: false,
        tip: 'Sail bent to a single horizontal upper yard perpendicular to mast & centerline, controllable braces',
      },
      {
        cat: 'lateen',
        label: '+ Lateen',
        supportsStay: false,
        tip: 'Triangular sail bent to a canted pivoting diagonal yard attached partway along mast, controllable mainsheet',
      },
      {
        cat: 'junk',
        label: '+ Junk',
        supportsStay: false,
        tip: '4-sided battened lug with head & foot spars extending ahead of mast, controllable mainsheet',
      },
      {
        cat: 'spinnaker',
        label: '+ Spinnaker',
        supportsStay: false,
        tip: 'Free-flying triangular sail with no bent edges (head halyard to mast, tack & clew sheets)',
      },
    ];

    for (const def of sailCategoryDefs) {
      const disabled = isStayTarget && !def.supportsStay;
      const btnText = isStayTarget && def.stayLabel ? def.stayLabel : def.label;
      const b = this.makeBtn(btnText, () => {
        const targetMast = ensureTargetMast();
        const targetStay =
          isStayTarget && def.supportsStay
            ? (bp.stays ?? []).find((st) => st.id === this.addSailMountTarget!.id)
            : undefined;
        const newSail = createSailForCategory(bp, def.cat, targetMast, bp.sails.length, targetStay?.id);
        bp.sails.push(newSail);
        this.selectedSailId = newSail.id;
        if (targetStay) this.selectedStayId = targetStay.id;
        this.emitSelection();
        triggerRig();
        this.render();
      });
      b.disabled = disabled;
      b.title = disabled ? 'Select a Mast in Mount Target to add this sail' : def.tip;
      addGrid.appendChild(b);
    }
    sailSec.appendChild(addGrid);

    const sailList = document.createElement('div');
    sailList.className = 'item-list';
    for (const s of bp.sails) {
      const card = document.createElement('div');
      card.className = `item-card ${s.id === this.selectedSailId ? 'selected' : ''}`;
      card.innerHTML = `
        <div class="item-meta">
          <div class="item-title">${s.name}</div>
          <div class="item-sub">${this.describeSailSummary(s)}</div>
        </div>
      `;
      const acts = document.createElement('div');
      acts.className = 'item-actions';
      const dup = this.makeBtn('Dup', () => {
        const copy: CustomSailBlueprint = {
          ...s,
          id: `sail_${Date.now().toString(36)}_${bp.sails.length}`,
          name: `${s.name} Copy`,
          zFootFrac: Math.min(0.72, s.zFootFrac + 0.14),
          zHeadFrac: Math.min(0.96, s.zHeadFrac + 0.14),
        };
        bp.sails.push(copy);
        this.selectedSailId = copy.id;
        this.emitSelection();
        triggerRig();
        this.render();
      });
      dup.className = 'mini-btn';
      dup.addEventListener('click', (e) => e.stopPropagation());

      const del = this.makeBtn('×', () => {
        bp.sails = bp.sails.filter((x) => x.id !== s.id);
        if (this.selectedSailId === s.id) this.selectedSailId = bp.sails[0]?.id ?? null;
        this.emitSelection();
        triggerRig();
        this.render();
      });
      del.className = 'mini-btn danger';
      del.addEventListener('click', (e) => e.stopPropagation());

      acts.append(dup, del);
      card.appendChild(acts);
      card.addEventListener('click', () => {
        this.selectedSailId = s.id;
        this.emitSelection();
        this.render();
      });
      sailList.appendChild(card);
    }
    sailSec.appendChild(sailList);

    // Selected Sail Editor
    const selSail = bp.sails.find((s) => s.id === this.selectedSailId);
    if (selSail) {
      sailSec.appendChild(this.buildSailEditorBox(selSail, triggerRig));
    }
    panel.appendChild(sailSec);
  }

  private buildStayEditorBox(st: StayBlueprint, triggerRig: () => void): HTMLElement {
    const bp = this.blueprint;
    const box = document.createElement('div');
    box.className = 'editor-box';
    box.innerHTML = `<div class="editor-header"><span>Edit Stay: ${st.name}</span></div>`;

    const nameRow = document.createElement('div');
    nameRow.className = 'field-row';
    nameRow.innerHTML = `<span>Name</span>`;
    const inp = document.createElement('input');
    inp.type = 'text';
    inp.value = st.name;
    inp.addEventListener('change', () => {
      st.name = inp.value.trim() || 'Stay';
      this.render();
    });
    nameRow.appendChild(inp);
    box.appendChild(nameRow);

    const buildEndpointEditor = (label: string, getEp: () => StayEndpoint, setEp: (ep: StayEndpoint) => void) => {
      const ep = getEp();
      const epKinds: Array<[StayEndpoint['kind'], string]> = [
        ['bow', 'Bow Stem'],
        ...(bp.bowsprit.enabled
          ? ([
              ['bowspritTip', 'Bowsprit Tip'],
              ['bowspritMid', 'Bowsprit Mid'],
            ] as Array<[StayEndpoint['kind'], string]>)
          : []),
        ['deck', 'Deck Station'],
        ...(bp.masts.length > 0 ? ([['mast', 'Mast']] as Array<[StayEndpoint['kind'], string]>) : []),
      ];
      box.appendChild(
        this.makeSelectRow<StayEndpoint['kind']>(label, epKinds, ep.kind, (val) => {
          if (val === 'mast' && bp.masts.length > 0) {
            setEp({ kind: 'mast', mastId: bp.masts[0].id, zFrac: label.startsWith('From') ? 0.12 : 0.94 });
          } else if (val === 'deck') {
            setEp({ kind: 'deck', xFrac: 0.42, yOffset: 0 });
          } else if (val === 'bowspritTip' || val === 'bowspritMid' || val === 'bow') {
            setEp({ kind: val });
          }
          triggerRig();
          this.render();
        }),
      );
      if (ep.kind === 'mast' && bp.masts.length > 0) {
        box.appendChild(
          this.makeSelectRow(
            `${label} Mast`,
            bp.masts.map((m) => [m.id, m.name]),
            ep.mastId,
            (val) => {
              ep.mastId = val;
              triggerRig();
              this.render();
            },
          ),
        );
        box.appendChild(
          this.makeSlider(`${label} Height (%)`, 0.04, 0.99, 0.01, ep.zFrac, (v) => { ep.zFrac = v; triggerRig(); }, (v) => `${Math.round(v * 100)}%`),
        );
      } else if (ep.kind === 'deck') {
        box.appendChild(
          this.makeSlider(`${label} Fore/Aft X`, -0.46, 0.48, 0.02, ep.xFrac, (v) => { ep.xFrac = v; triggerRig(); }, (v) => `${Math.round(v * 100)}% L`),
        );
      }
    };

    buildEndpointEditor('From (Tack)', () => st.from, (ep) => { st.from = ep; });
    buildEndpointEditor('To (Head)', () => st.to, (ep) => { st.to = ep; });
    return box;
  }

  private buildSailEditorBox(s: CustomSailBlueprint, triggerRig: () => void): HTMLElement {
    const bp = this.blueprint;
    const cat = resolveSailUiCategory(s);
    const box = document.createElement('div');
    box.className = 'editor-box';
    box.innerHTML = `<div class="editor-header"><span>Edit Sail (${this.describeSailEditorKind(s)})</span></div>`;

    const nameRow = document.createElement('div');
    nameRow.className = 'field-row';
    nameRow.innerHTML = `<span>Name</span>`;
    const nameInp = document.createElement('input');
    nameInp.type = 'text';
    nameInp.value = s.name;
    nameInp.addEventListener('change', () => {
      s.name = nameInp.value.trim() || 'Sail';
      this.render();
    });
    nameRow.appendChild(nameInp);
    box.appendChild(nameRow);

    const maxSpan = Math.max(16, bp.hull.length * 0.9);

    const appendMastSelect = (label: string) => {
      if (bp.masts.length === 0) return;
      box.appendChild(
        this.makeSelectRow(
          label,
          bp.masts.map((m) => [m.id, m.name]),
          s.mastId,
          (val) => {
            s.mastId = val;
            triggerRig();
            this.render();
          },
        ),
      );
    };

    const appendStayOrMastLuffControls = (luffMount: 'mast' | 'stay') => {
      box.appendChild(
        this.makeSelectRow<'mast' | 'stay'>(
          'Luff Mount',
          [
            ['mast', 'Mast (Bent to Mast)'],
            ['stay', 'Standing Stay (Hank-On)'],
          ],
          luffMount,
          (val) => {
            s.luffMount = val;
            if (val === 'stay') {
              bp.stays ??= [];
              if (bp.stays.length === 0) {
                const st = createDefaultStayForHull(bp, 0);
                bp.stays.push(st);
                this.selectedStayId = st.id;
              }
              if (!s.stayId || !bp.stays.some((st) => st.id === s.stayId)) {
                s.stayId = bp.stays[0].id;
              }
              const chosenStay = bp.stays.find((st) => st.id === s.stayId);
              if (chosenStay) s.mastId = resolveStayMastId(bp, chosenStay, s.mastId);
            }
            triggerRig();
            this.render();
          },
        ),
      );

      if (luffMount === 'mast') {
        appendMastSelect('Mount Mast');
        box.append(
          this.makeSlider('Tack Height (% Mast)', 0.04, 0.80, 0.02, s.zFootFrac, (v) => { s.zFootFrac = v; if (s.zHeadFrac < v + 0.14) s.zHeadFrac = Math.min(0.98, v + 0.14); triggerRig(); }, (v) => `${Math.round(v * 100)}%`),
          this.makeSlider('Head Height (% Mast)', 0.24, 0.98, 0.02, s.zHeadFrac, (v) => { s.zHeadFrac = Math.max(s.zFootFrac + 0.14, v); triggerRig(); }, (v) => `${Math.round(v * 100)}%`),
        );
      } else {
        const stayList = bp.stays ?? [];
        if (stayList.length > 0) {
          const hasValidStay = !!s.stayId && stayList.some((st) => st.id === s.stayId);
          const stayOpts: Array<[string, string]> = hasValidStay
            ? stayList.map((st): [string, string] => [st.id, st.name])
            : [['', '— Select Standing Stay —'], ...stayList.map((st): [string, string] => [st.id, st.name])];
          box.appendChild(
            this.makeSelectRow('Standing Stay', stayOpts, hasValidStay ? s.stayId! : '', (val) => {
              if (!val) return;
              s.stayId = val;
              const chosen = stayList.find((st) => st.id === val);
              if (chosen) s.mastId = resolveStayMastId(bp, chosen, s.mastId);
              this.selectedStayId = val;
              this.emitSelection();
              triggerRig();
              this.render();
            }),
          );
          if (hasValidStay) {
            box.append(
              this.makeSlider('Stay Foot Pos (%)', 0.0, 0.72, 0.02, s.stayFootFrac ?? 0.02, (v) => { s.stayFootFrac = v; if ((s.stayHeadFrac ?? 0.96) < v + 0.16) s.stayHeadFrac = Math.min(1.0, v + 0.16); triggerRig(); }, (v) => `${Math.round(v * 100)}%`),
              this.makeSlider('Stay Head Pos (%)', 0.20, 1.0, 0.02, s.stayHeadFrac ?? 0.96, (v) => { s.stayHeadFrac = Math.max((s.stayFootFrac ?? 0.02) + 0.16, v); triggerRig(); }, (v) => `${Math.round(v * 100)}%`),
            );
          }
        } else {
          const noStayRow = document.createElement('div');
          noStayRow.className = 'btn-row';
          noStayRow.style.marginBottom = '6px';
          const addStayBtn = this.makeBtn('+ Create Standing Stay', () => {
            bp.stays ??= [];
            const st = createDefaultStayForHull(bp, bp.stays.length);
            bp.stays.push(st);
            s.stayId = st.id;
            s.mastId = resolveStayMastId(bp, st, s.mastId);
            this.selectedStayId = st.id;
            this.emitSelection();
            triggerRig();
            this.render();
          });
          noStayRow.appendChild(addStayBtn);
          box.appendChild(noStayRow);
        }
      }
    };

    if (cat === 'square') {
      appendMastSelect('Mount Mast');
      box.append(
        this.makeSlider('Foot Height (% Mast)', 0.08, 0.80, 0.02, s.zFootFrac, (v) => { s.zFootFrac = v; if (s.zHeadFrac < v + 0.12) s.zHeadFrac = Math.min(0.98, v + 0.12); triggerRig(); }, (v) => `${Math.round(v * 100)}%`),
        this.makeSlider('Upper Yard Height (% Mast)', 0.22, 0.98, 0.02, s.zHeadFrac, (v) => { s.zHeadFrac = Math.max(s.zFootFrac + 0.12, v); triggerRig(); }, (v) => `${Math.round(v * 100)}%`),
        this.makeSlider('Lower Foot Width', 2.0, maxSpan, 0.2, s.footLength, (v) => { s.footLength = v; triggerRig(); }, (v) => `${v.toFixed(1)} m`),
        this.makeSlider('Upper Yard Width', 2.0, maxSpan, 0.2, s.headLength, (v) => { s.headLength = v; triggerRig(); }, (v) => `${v.toFixed(1)} m`),
      );
    } else if (cat === 'gaff') {
      const headSpar: 'gaff' | 'sprit' = resolveSailHeadSpar(s) === 'sprit' ? 'sprit' : 'gaff';
      appendMastSelect('Mount Mast');
      box.append(
        this.makeSelectRow<'gaff' | 'sprit'>(
          'Upper Spar',
          [
            ['gaff', 'Gaff Spar (Head Bent to Spar)'],
            ['sprit', 'Sprit Spar (Peak Only, Snotter)'],
          ],
          headSpar,
          (val) => {
            s.headSpar = val;
            s.sailCut = 'quad';
            s.luffMount = 'mast';
            triggerRig();
            this.render();
          },
        ),
        this.makeSlider('Tack Height (% Mast)', 0.04, 0.72, 0.02, s.zFootFrac, (v) => { s.zFootFrac = v; if (s.zHeadFrac < v + 0.14) s.zHeadFrac = Math.min(0.95, v + 0.14); triggerRig(); }, (v) => `${Math.round(v * 100)}%`),
        this.makeSlider('Throat Height (% Mast)', 0.24, 0.95, 0.02, s.zHeadFrac, (v) => { s.zHeadFrac = Math.max(s.zFootFrac + 0.14, v); triggerRig(); }, (v) => `${Math.round(v * 100)}%`),
        this.makeSlider(s.hasBoom ? 'Boom / Foot Length' : 'Foot Length', 1.2, maxSpan, 0.2, s.footLength, (v) => { s.footLength = v; triggerRig(); }, (v) => `${v.toFixed(1)} m`),
        this.makeSlider(headSpar === 'gaff' ? 'Gaff Spar Length' : 'Head / Peak Length', 1.0, maxSpan * 0.9, 0.2, Math.max(1.0, s.headLength), (v) => { s.headLength = v; triggerRig(); }, (v) => `${v.toFixed(1)} m`),
        this.makeSlider('Peak Rise Angle', 10, 58, 1, Math.max(10, s.peakAngleDeg), (v) => { s.peakAngleDeg = v; triggerRig(); }, (v) => `${v.toFixed(0)}°`),
        this.makeCheckbox('Fitted Lower Boom', s.hasBoom, (checked) => {
          s.hasBoom = checked;
          s.clewLead = 'traveler';
          triggerRig();
          this.render();
        }),
      );
    } else if (cat === 'junk') {
      appendMastSelect('Mount Mast');
      box.append(
        this.makeSlider('Foot Height (% Mast)', 0.06, 0.40, 0.02, s.zFootFrac, (v) => { s.zFootFrac = v; triggerRig(); }, (v) => `${Math.round(v * 100)}%`),
        this.makeSlider('Yard Height (% Mast)', 0.45, 0.96, 0.02, s.zHeadFrac, (v) => { s.zHeadFrac = Math.max(s.zFootFrac + 0.2, v); triggerRig(); }, (v) => `${Math.round(v * 100)}%`),
        this.makeSlider('Foot Chord Length', 2.0, maxSpan, 0.2, s.footLength, (v) => { s.footLength = v; triggerRig(); }, (v) => `${v.toFixed(1)} m`),
        this.makeSlider('Upper Yard Length', 1.5, maxSpan, 0.2, s.headLength, (v) => { s.headLength = v; triggerRig(); }, (v) => `${v.toFixed(1)} m`),
        this.makeSlider('Forward Balance (% Ahead of Mast)', 0.14, 0.40, 0.02, s.balanceFrac, (v) => { s.balanceFrac = v; triggerRig(); }, (v) => `${Math.round(v * 100)}%`),
        this.makeSlider('Upper Yard Tilt', 0, 30, 1, s.peakAngleDeg, (v) => { s.peakAngleDeg = v; triggerRig(); }, (v) => `${v.toFixed(0)}°`),
      );
    } else if (cat === 'lateen') {
      appendMastSelect('Mount Mast');
      box.append(
        this.makeSlider('Halyard Height (% Mast)', 0.42, 0.94, 0.02, s.zHeadFrac, (v) => { s.zHeadFrac = v; triggerRig(); }, (v) => `${Math.round(v * 100)}%`),
        this.makeSlider('Diagonal Yard Length', 3.0, Math.max(24, bp.hull.length * 1.4), 0.5, s.footLength, (v) => { s.footLength = v; triggerRig(); }, (v) => `${v.toFixed(1)} m`),
        this.makeSlider('Yard Tilt Angle', 22, 58, 1, s.peakAngleDeg, (v) => { s.peakAngleDeg = v; triggerRig(); }, (v) => `${v.toFixed(0)}°`),
        this.makeSlider('Forward Yard Balance', 0.25, 0.52, 0.02, s.balanceFrac, (v) => { s.balanceFrac = v; triggerRig(); }, (v) => `${Math.round(v * 100)}%`),
      );
    } else if (cat === 'bermudan') {
      const luffMount: 'mast' | 'stay' = resolveSailLuffMount(s) === 'stay' ? 'stay' : 'mast';
      appendStayOrMastLuffControls(luffMount);
      box.appendChild(
        this.makeSlider('Boom / Foot Length', 1.2, maxSpan, 0.2, s.footLength, (v) => { s.footLength = v; triggerRig(); }, (v) => `${v.toFixed(1)} m`),
      );
    } else if (cat === 'staysail') {
      const luffMount: 'mast' | 'stay' = resolveSailLuffMount(s) === 'mast' ? 'mast' : 'stay';
      const sailCut = resolveSailCut(s);
      const clewLead = resolveSailClewLead(s);
      appendStayOrMastLuffControls(luffMount);

      box.appendChild(
        this.makeSelectRow<SailCut>(
          'Sail Shape',
          [
            ['triangle', 'Standard Triangle'],
            ['highClew', 'High-Clew / Inverted Triangle'],
            ['quad', 'Quadrangular (Peak Halyard)'],
          ],
          sailCut,
          (val) => {
            s.sailCut = val;
            s.headSpar = 'none';
            s.hasBoom = false;
            if (val === 'quad') {
              if (s.headLength < 1.2) {
                s.headLength = Math.max(1.5, Math.round(s.footLength * 0.85 * 2) / 2);
              }
              if (s.peakAngleDeg < 8) s.peakAngleDeg = 24;
              if (!s.peakMastId && bp.masts.length > 0) {
                s.peakMastId = bp.masts.find((m) => m.id !== s.mastId)?.id ?? s.mastId;
                s.peakHeightFrac = 0.96;
              }
            }
            if (val === 'highClew' && bp.masts.length > 1 && s.clewLead !== 'mastBlock') {
              s.clewLead = 'mastBlock';
              s.clewMastId = bp.masts.find((m) => m.id !== s.mastId)?.id;
              s.clewMastHeightFrac = 0.76;
            }
            triggerRig();
            this.render();
          },
        ),
      );

      box.appendChild(
        this.makeSlider('Foot / Clew Reach', 1.2, maxSpan, 0.2, s.footLength, (v) => { s.footLength = v; triggerRig(); }, (v) => `${v.toFixed(1)} m`),
      );

      if (sailCut === 'highClew') {
        box.appendChild(
          this.makeSlider('Clew Height (% Luff)', 0.15, 1.10, 0.02, s.clewHeightFrac ?? 0.72, (v) => { s.clewHeightFrac = v; triggerRig(); }, (v) => `${Math.round(v * 100)}%`),
        );
      } else if (sailCut === 'quad') {
        const aftDefault = bp.masts.find((m) => m.id !== s.mastId)?.id ?? s.mastId;
        box.append(
          this.makeSlider('Head / Peak Length', 1.0, maxSpan * 0.9, 0.2, Math.max(1.0, s.headLength), (v) => { s.headLength = v; triggerRig(); }, (v) => `${v.toFixed(1)} m`),
          this.makeSlider('Peak Rise Angle', 8, 58, 1, Math.max(8, s.peakAngleDeg), (v) => { s.peakAngleDeg = v; triggerRig(); }, (v) => `${v.toFixed(0)}°`),
        );
        if (bp.masts.length > 0) {
          box.append(
            this.makeSelectRow(
              'Peak Halyard Mast',
              bp.masts.map((m) => [m.id, m.name]),
              s.peakMastId ?? aftDefault,
              (val) => {
                s.peakMastId = val;
                triggerRig();
              },
            ),
            this.makeSlider('Peak Halyard Height (%)', 0.35, 0.99, 0.01, s.peakHeightFrac ?? 0.96, (v) => { s.peakHeightFrac = v; triggerRig(); }, (v) => `${Math.round(v * 100)}%`),
          );
        }
      }

      box.appendChild(
        this.makeSelectRow<SailClewLead>(
          'Clew Sheet Lead',
          [
            ['deckFairleads', 'Dual Deck Fairleads'],
            ['traveler', 'Centerline Deck Traveler'],
            ...(bp.masts.length > 0 ? ([['mastBlock', 'Elevated Mast Block']] as Array<[SailClewLead, string]>) : []),
          ],
          clewLead,
          (val) => {
            s.clewLead = val;
            if (val === 'mastBlock' && !s.clewMastId) {
              s.clewMastId = bp.masts.find((m) => m.id !== s.mastId)?.id ?? s.mastId;
            }
            triggerRig();
            this.render();
          },
        ),
      );

      if (clewLead === 'deckFairleads') {
        box.appendChild(
          this.makeSlider('Fairlead Spread (% Half-Beam)', 0.35, 0.94, 0.02, s.fairleadSpreadFrac, (v) => { s.fairleadSpreadFrac = v; triggerRig(); }, (v) => `${Math.round(v * 100)}%`),
        );
      } else if (clewLead === 'mastBlock' && bp.masts.length > 0) {
        const aftDefault = bp.masts.find((m) => m.id !== s.mastId)?.id ?? s.mastId;
        box.append(
          this.makeSelectRow(
            'Sheet Block Mast',
            bp.masts.map((m) => [m.id, m.name]),
            s.clewMastId ?? aftDefault,
            (val) => {
              s.clewMastId = val;
              triggerRig();
            },
          ),
          this.makeSlider('Block Height on Mast (%)', 0.10, 0.96, 0.02, s.clewMastHeightFrac ?? 0.52, (v) => { s.clewMastHeightFrac = v; triggerRig(); }, (v) => `${Math.round(v * 100)}%`),
        );
      }
    } else {
      // 'spinnaker': free-flying triangular sail (head halyard to mast, tack & clew to sheets)
      appendMastSelect('Head Halyard Mast');
      box.appendChild(
        this.makeSlider('Head Height (% Mast)', 0.35, 0.98, 0.02, s.zHeadFrac, (v) => { s.zHeadFrac = v; triggerRig(); }, (v) => `${Math.round(v * 100)}%`),
      );
      const tackOpts: Array<[SailTackTarget, string]> = [
        ['bow', 'Bow Stem'],
        ...(bp.bowsprit.enabled
          ? ([
              ['bowspritTip', 'Bowsprit Tip'],
              ['bowspritMid', 'Bowsprit Midpoint'],
            ] as Array<[SailTackTarget, string]>)
          : []),
        ...(bp.masts.length > 1 ? ([['mast', 'Forward Mast']] as Array<[SailTackTarget, string]>) : []),
      ];
      box.appendChild(
        this.makeSelectRow<SailTackTarget>('Tack Sheet Lead', tackOpts, s.tackTarget, (val) => {
          s.tackTarget = val;
          if (val === 'mast' && !s.tackMastId) {
            s.tackMastId = bp.masts.find((m) => m.id !== s.mastId)?.id;
          }
          triggerRig();
          this.render();
        }),
      );
      if (s.tackTarget === 'mast') {
        const otherMasts = bp.masts.filter((m) => m.id !== s.mastId);
        if (otherMasts.length > 0) {
          box.append(
            this.makeSelectRow(
              'Tack Mast',
              otherMasts.map((m) => [m.id, m.name]),
              s.tackMastId ?? otherMasts[0].id,
              (val) => {
                s.tackMastId = val;
                triggerRig();
              },
            ),
            this.makeSlider('Tack Height on Mast', 0.05, 0.65, 0.02, s.tackHeightFrac, (v) => { s.tackHeightFrac = v; triggerRig(); }, (v) => `${Math.round(v * 100)}%`),
          );
        }
      }
      box.append(
        this.makeSlider('Foot / Clew Reach', 1.5, maxSpan, 0.2, s.footLength, (v) => { s.footLength = v; triggerRig(); }, (v) => `${v.toFixed(1)} m`),
        this.makeSlider('Sheet Fairlead Spread', 0.40, 0.94, 0.02, s.fairleadSpreadFrac, (v) => { s.fairleadSpreadFrac = v; triggerRig(); }, (v) => `${Math.round(v * 100)}%`),
      );
    }

    // Shared Cloth & Aerodynamic Cut Parameters
    box.append(
      this.makeSlider('Broadseam Camber', 0.05, 0.25, 0.005, s.camberRatio, (v) => { s.camberRatio = v; triggerRig(); }, (v) => `${(v * 100).toFixed(1)}%`),
    );
    if (cat !== 'square' && cat !== 'spinnaker') {
      box.appendChild(
        this.makeSlider('Upper Twist', 0, 18, 1, s.twistDeg, (v) => { s.twistDeg = v; triggerRig(); }, (v) => `${v.toFixed(0)}°`),
      );
    }
    box.appendChild(
      this.makeSlider('Cloth Weight (Flax↔Dacron)', 0.24, 0.78, 0.02, s.arealDensityKgM2, (v) => { s.arealDensityKgM2 = v; triggerRig(); }, (v) => `${v.toFixed(2)} kg/m²`),
    );
    if (cat !== 'square' && cat !== 'spinnaker') {
      box.appendChild(
        this.makeSlider('Full-Length Battens', cat === 'junk' ? 3 : 0, 6, 1, s.battenCount, (v) => { s.battenCount = v; triggerRig(); }, (v) => (v === 0 ? 'None' : `${v} battens`)),
      );
    }

    return box;
  }

  private attachDragReorder(
    el: HTMLElement,
    index: number,
    dragState: { fromIdx: number | null },
    onReorder: (fromIdx: number, targetIdx: number, placeAfter: boolean) => void,
  ): void {
    el.draggable = true;
    el.classList.add('draggable-item');

    el.addEventListener('pointerdown', (e) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLSelectElement ||
        e.target instanceof HTMLButtonElement
      ) {
        el.draggable = false;
        window.addEventListener(
          'pointerup',
          () => {
            el.draggable = true;
          },
          { once: true },
        );
      } else {
        el.draggable = true;
      }
    });

    el.addEventListener('dragstart', (e) => {
      dragState.fromIdx = index;
      el.classList.add('dragging');
      if (e.dataTransfer) {
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', String(index));
      }
    });

    el.addEventListener('dragover', (e) => {
      if (dragState.fromIdx === null) return;
      e.preventDefault();
      if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
      const rect = el.getBoundingClientRect();
      const placeAfter = e.clientY > rect.top + rect.height * 0.5;
      el.classList.toggle('drag-over-top', !placeAfter);
      el.classList.toggle('drag-over-bottom', placeAfter);
    });

    el.addEventListener('dragleave', () => {
      el.classList.remove('drag-over-top', 'drag-over-bottom');
    });

    el.addEventListener('drop', (e) => {
      if (dragState.fromIdx === null) return;
      e.preventDefault();
      const fromIdx = dragState.fromIdx;
      const rect = el.getBoundingClientRect();
      const placeAfter = e.clientY > rect.top + rect.height * 0.5;
      dragState.fromIdx = null;
      el.classList.remove('drag-over-top', 'drag-over-bottom');
      onReorder(fromIdx, index, placeAfter);
    });

    el.addEventListener('dragend', () => {
      dragState.fromIdx = null;
      el.classList.remove('dragging', 'drag-over-top', 'drag-over-bottom');
    });
  }

  private appendRunningRiggingStepContent(panel: HTMLElement): void {
    const bp = this.blueprint;
    const triggerRig = () => this.cb.onBlueprintChanged('rig');

    // 1. Named Trim Channels (Brace & Sheet control groups — drag to reorder Sea Trials channels!)
    const tgSec = document.createElement('div');
    tgSec.className = 'section';
    tgSec.innerHTML = `<div class="section-title">Sail Trim Control Channels (${bp.trimGroups.length})</div>`;
    const tgBtnRow = document.createElement('div');
    tgBtnRow.className = 'btn-row';
    tgBtnRow.append(
      this.makeBtn('+ Yard Brace Channel', () => {
        bp.trimGroups.push({
          id: `brace_${Date.now().toString(36)}`,
          name: `Yards Channel ${bp.trimGroups.length + 1}`,
          controlKind: 'brace',
        });
        this.render();
      }),
      this.makeBtn('+ Sheet Channel', () => {
        bp.trimGroups.push({
          id: `sheet_${Date.now().toString(36)}`,
          name: `Sheet Channel ${bp.trimGroups.length + 1}`,
          controlKind: 'sheet',
        });
        this.render();
      }),
    );
    tgSec.appendChild(tgBtnRow);

    const tgList = document.createElement('div');
    tgList.className = 'item-list';
    const tgDragState: { fromIdx: number | null } = { fromIdx: null };
    for (let gIdx = 0; gIdx < bp.trimGroups.length; gIdx++) {
      const g = bp.trimGroups[gIdx];
      const count = bp.sails.filter((s) => s.trimGroupId === g.id || s.peakTrimGroupId === g.id).length;
      const row = document.createElement('div');
      row.className = 'item-card';
      row.title = 'Drag to reorder control channels in Sea Trials';
      const grip = document.createElement('span');
      grip.className = 'drag-handle';
      grip.textContent = '⋮⋮';
      const inp = document.createElement('input');
      inp.type = 'text';
      inp.value = g.name;
      inp.style.flex = '1';
      inp.style.minWidth = '0';
      inp.style.background = 'transparent';
      inp.style.border = 'none';
      inp.style.color = '#f1f5f9';
      inp.style.fontSize = '11px';
      inp.style.fontWeight = '600';
      inp.addEventListener('change', () => {
        g.name = inp.value.trim() || g.id;
        this.render();
      });
      const badge = document.createElement('span');
      badge.className = 'item-sub';
      badge.textContent = `${g.controlKind === 'brace' ? 'Brace' : 'Sheet'} · ${count} sail${count === 1 ? '' : 's'}`;
      row.append(grip, inp, badge);
      if (count === 0 && bp.trimGroups.length > 1) {
        const del = this.makeBtn('×', () => {
          bp.trimGroups = bp.trimGroups.filter((x) => x.id !== g.id);
          this.render();
        });
        del.className = 'mini-btn danger';
        row.appendChild(del);
      }
      this.attachDragReorder(row, gIdx, tgDragState, (fromIdx, targetIdx, placeAfter) => {
        bp.trimGroups = reorderListItem(bp.trimGroups, fromIdx, targetIdx, placeAfter);
        this.render();
      });
      tgList.appendChild(row);
    }
    tgSec.appendChild(tgList);
    panel.appendChild(tgSec);

    // 2. Sail Control Channel Assignments (drag to reorder both this list & Sea Trials channel order!)
    const assignSec = document.createElement('div');
    assignSec.className = 'section';
    assignSec.innerHTML = `<div class="section-title">Sail Control Channel Assignments (${bp.sails.length})</div>`;

    if (bp.sails.length === 0) {
      const note = document.createElement('div');
      note.className = 'subtitle';
      note.textContent = 'No sails fitted yet — add sails in the Sails tab to assign running rigging control channels.';
      assignSec.appendChild(note);
    } else {
      const dragHint = document.createElement('div');
      dragHint.className = 'subtitle';
      dragHint.textContent = 'Drag cards to reorder sails and control channels in Sea Trials.';
      assignSec.appendChild(dragHint);

      const assignList = document.createElement('div');
      assignList.className = 'mass-list';
      const sailDragState: { fromIdx: number | null } = { fromIdx: null };

      for (let sIdx = 0; sIdx < bp.sails.length; sIdx++) {
        const s = bp.sails[sIdx];
        const card = document.createElement('div');
        card.className = `channel-assign-card ${s.id === this.selectedSailId ? 'selected' : ''}`;
        card.title = 'Drag to reorder this sail and its control channel in Sea Trials';
        card.innerHTML = `
          <div class="channel-assign-head">
            <span class="drag-handle">⋮⋮</span>
            <div class="item-meta">
              <div class="item-title">${s.name}</div>
              <div class="item-sub">${this.describeSailSummary(s)}</div>
            </div>
          </div>
        `;
        card.addEventListener('click', (e) => {
          if (e.target instanceof HTMLSelectElement || e.target instanceof HTMLButtonElement) return;
          this.selectedSailId = s.id;
          this.emitSelection();
          this.render();
        });
        this.attachDragReorder(card, sIdx, sailDragState, (fromIdx, targetIdx, placeAfter) => {
          bp.sails = reorderListItem(bp.sails, fromIdx, targetIdx, placeAfter);
          syncTrimGroupOrderFromSails(bp);
          triggerRig();
          this.render();
        });

        const reqKind: TrimControlKind = s.kind === 'square' ? 'brace' : 'sheet';
        let compatGroups = bp.trimGroups.filter((g) => g.controlKind === reqKind);
        if (compatGroups.length === 0) {
          const fallbackId = `${reqKind}_${Date.now().toString(36)}`;
          bp.trimGroups.push({
            id: fallbackId,
            name: reqKind === 'brace' ? 'Yards Channel' : 'Sheet Channel',
            controlKind: reqKind,
          });
          s.trimGroupId = fallbackId;
          compatGroups = bp.trimGroups.filter((g) => g.controlKind === reqKind);
        }

        const chRow = document.createElement('div');
        chRow.className = 'field-row';
        chRow.innerHTML = `<span>${reqKind === 'brace' ? 'Brace Channel' : 'Sheet Channel'}</span>`;
        const gSel = document.createElement('select');
        for (const g of compatGroups) {
          const opt = document.createElement('option');
          opt.value = g.id;
          opt.textContent = g.name;
          if (g.id === s.trimGroupId) opt.selected = true;
          gSel.appendChild(opt);
        }
        gSel.addEventListener('change', () => {
          s.trimGroupId = gSel.value;
          this.selectedSailId = s.id;
          this.emitSelection();
          triggerRig();
          this.render();
        });
        const newGrpBtn = this.makeBtn('+New', () => {
          const gId = `${reqKind}_${Date.now().toString(36)}`;
          const label =
            reqKind === 'brace'
              ? `${s.name} Brace`
              : `${s.name} Sheet`;
          bp.trimGroups.push({ id: gId, name: label, controlKind: reqKind });
          s.trimGroupId = gId;
          this.selectedSailId = s.id;
          this.emitSelection();
          triggerRig();
          this.render();
        });
        newGrpBtn.className = 'mini-btn';
        newGrpBtn.title = `Create a dedicated ${reqKind} channel for ${s.name}`;
        chRow.append(gSel, newGrpBtn);
        card.appendChild(chRow);

        // Optional Peak Halyard Channel for sparless 4-sided sails (e.g. Fisherman Staysail)
        if (
          isForeAndAftSailKind(s.kind) &&
          resolveSailCut(s) === 'quad' &&
          resolveSailHeadSpar(s) === 'none'
        ) {
          const sheetGroups = bp.trimGroups.filter((g) => g.controlKind === 'sheet');
          const peakChOpts: Array<[string, string]> = [
            ['', 'Same as Clew Sheet'],
            ...sheetGroups.map((g): [string, string] => [g.id, g.name]),
            ['__new__', '+ Create New Channel'],
          ];
          const curPeakCh =
            s.peakTrimGroupId && sheetGroups.some((g) => g.id === s.peakTrimGroupId) ? s.peakTrimGroupId : '';
          card.appendChild(
            this.makeSelectRow('Peak Halyard Channel', peakChOpts, curPeakCh, (val) => {
              if (val === '__new__') {
                const newId = `halyard_${Date.now().toString(36)}`;
                bp.trimGroups.push({
                  id: newId,
                  name: `${s.name} Peak Halyard`,
                  controlKind: 'sheet',
                });
                s.peakTrimGroupId = newId;
              } else {
                s.peakTrimGroupId = val || undefined;
              }
              this.selectedSailId = s.id;
              this.emitSelection();
              triggerRig();
              this.render();
            }),
          );
        }

        assignList.appendChild(card);
      }
      assignSec.appendChild(assignList);
    }
    panel.appendChild(assignSec);

    // 3. Static Rig Articulation Preview (convenient for testing yard brace & sheet ease)
    this.appendRigPreviewSection(panel);
  }

  private appendPayloadStepContent(panel: HTMLElement): void {
    const bp = this.blueprint;
    const triggerMass = () => this.cb.onBlueprintChanged('mass');

    const cargoSec = document.createElement('div');
    cargoSec.className = 'section';
    cargoSec.innerHTML = `<div class="section-title">Custom Cargo, Cannons & Crew (${bp.mass.customItems.length})</div>`;

    const addRow = document.createElement('div');
    addRow.className = 'btn-row';
    const scaleMass = Math.max(200, Math.round(bp.hull.length * bp.hull.beam * 22));
    const deckZ = this.lastDesignSnapshot?.hull.sampler.deckZAt(0, 0) ?? bp.hull.freeboard;
    addRow.append(
      this.makeBtn('+ Cargo Hold', () => {
        const item: MassItem = {
          id: `cargo_${Date.now().toString(36)}`,
          name: `Cargo Hold #${bp.mass.customItems.length + 1}`,
          category: 'cargo',
          massKg: scaleMass,
          position: vec3(0, 0, -bp.hull.draft * 0.25),
          size: vec3(bp.hull.length * 0.25, bp.hull.beam * 0.45, bp.hull.draft * 0.65),
          enabled: true,
        };
        bp.mass.customItems.push(item);
        this.selectedPayloadId = item.id;
        this.emitSelection();
        triggerMass();
        this.render();
      }),
      this.makeBtn('+ Deck Guns', () => {
        const item: MassItem = {
          id: `guns_${Date.now().toString(36)}`,
          name: `Deck Battery #${bp.mass.customItems.length + 1}`,
          category: 'cannons',
          massKg: Math.round(scaleMass * 0.65),
          position: vec3(0, 0, Math.round((deckZ + 0.34) * 10) / 10),
          size: vec3(bp.hull.length * 0.42, bp.hull.beam * 0.68, 0.85),
          enabled: true,
        };
        bp.mass.customItems.push(item);
        this.selectedPayloadId = item.id;
        this.emitSelection();
        triggerMass();
        this.render();
      }),
      this.makeBtn('+ Crew', () => {
        const item: MassItem = {
          id: `crew_${Date.now().toString(36)}`,
          name: `Crew #${bp.mass.customItems.length + 1}`,
          category: 'cargo',
          massKg: Math.max(240, Math.round(bp.hull.length * 32)),
          position: vec3(Math.round(-bp.hull.length * 0.14 * 10) / 10, 0, Math.round((deckZ + 0.32) * 10) / 10),
          size: vec3(Math.min(3.0, bp.hull.length * 0.18), Math.min(1.6, bp.hull.beam * 0.32), 0.75),
          enabled: true,
        };
        bp.mass.customItems.push(item);
        this.selectedPayloadId = item.id;
        this.emitSelection();
        triggerMass();
        this.render();
      }),
    );
    cargoSec.appendChild(addRow);

    if (bp.mass.customItems.length === 0) {
      const note = document.createElement('div');
      note.className = 'subtitle';
      note.textContent = 'Add Cargo Holds (amber 3D crates + X-ray hold marker), Deck Guns (3D naval cannons), or Crew to adjust weight, trim, and heel stability.';
      cargoSec.appendChild(note);
    }

    const list = document.createElement('div');
    list.className = 'mass-list';
    for (const item of bp.mass.customItems) {
      const card = document.createElement('div');
      card.className = `mass-card ${item.enabled ? '' : 'disabled'} ${item.id === this.selectedPayloadId ? 'selected' : ''}`;
      const selectThisCard = () => {
        if (this.selectedPayloadId === item.id) return;
        this.selectedPayloadId = item.id;
        this.emitSelection();
        list.querySelectorAll('.mass-card').forEach((el) => el.classList.remove('selected'));
        card.classList.add('selected');
      };
      card.addEventListener('pointerdown', selectThisCard);

      const hdr = document.createElement('div');
      hdr.className = 'mass-header';
      const left = document.createElement('div');
      left.className = 'mass-name';
      left.style.flex = '1';
      left.style.minWidth = '0';
      const chk = document.createElement('input');
      chk.type = 'checkbox';
      chk.checked = item.enabled;
      chk.addEventListener('change', () => {
        item.enabled = chk.checked;
        card.classList.toggle('disabled', !item.enabled);
        triggerMass();
      });
      const dot = document.createElement('span');
      dot.className = 'cat-dot';
      dot.style.background = CAT_COLORS[item.category];
      const nameInp = document.createElement('input');
      nameInp.type = 'text';
      nameInp.value = item.name;
      nameInp.style.flex = '1';
      nameInp.style.minWidth = '0';
      nameInp.style.background = 'transparent';
      nameInp.style.border = 'none';
      nameInp.style.color = '#f1f5f9';
      nameInp.style.fontSize = '11px';
      nameInp.style.fontWeight = '600';
      nameInp.addEventListener('change', () => {
        item.name = nameInp.value.trim() || 'Payload';
      });
      left.append(chk, dot, nameInp);
      const del = this.makeBtn('×', () => {
        bp.mass.customItems = bp.mass.customItems.filter((x) => x.id !== item.id);
        if (this.selectedPayloadId === item.id) {
          this.selectedPayloadId = bp.mass.customItems[0]?.id ?? null;
          this.emitSelection();
        }
        triggerMass();
        this.render();
      });
      del.className = 'mini-btn danger';
      del.addEventListener('click', (e) => e.stopPropagation());
      hdr.append(left, del);
      card.appendChild(hdr);

      const maxM = Math.max(5000, Math.round(bp.hull.length * bp.hull.beam * 80), item.massKg * 2.5);
      card.append(
        this.makeSlider('Mass', 0, maxM, Math.max(25, Math.round(maxM / 100)), item.massKg, (v) => { item.massKg = v; triggerMass(); }, (v) => `${(v / 1000).toFixed(2)} t`),
        this.makeSlider('Fore/Aft X', -bp.hull.length * 0.44, bp.hull.length * 0.44, 0.2, item.position.x, (v) => { item.position.x = v; triggerMass(); }, (v) => `${v.toFixed(1)} m`),
        this.makeSlider('Port/Stbd Y', -bp.hull.beam * 0.48, bp.hull.beam * 0.48, 0.1, item.position.y, (v) => { item.position.y = v; triggerMass(); }, (v) => `${v.toFixed(1)} m`),
        this.makeSlider('Vertical Z', -bp.hull.draft, bp.hull.freeboard * 1.45, 0.1, item.position.z, (v) => { item.position.z = v; triggerMass(); }, (v) => `${v.toFixed(1)} m`),
        this.makeSlider('Span X (Length)', 0.6, Math.max(4.0, bp.hull.length * 0.72), 0.2, item.size.x, (v) => { item.size.x = v; triggerMass(); }, (v) => `${v.toFixed(1)} m`),
        this.makeSlider('Spread Y (Width)', 0.5, Math.max(2.0, bp.hull.beam * 0.92), 0.1, item.size.y, (v) => { item.size.y = v; triggerMass(); }, (v) => `${v.toFixed(1)} m`),
      );
      list.appendChild(card);
    }
    cargoSec.appendChild(list);
    panel.appendChild(cargoSec);
  }

  // ===========================================================================
  // DESIGN MODE — RIGHT NAVAL ARCHITECTURE INSPECTOR
  // ===========================================================================
  private buildDesignRightPanel(): HTMLElement {
    const right = document.createElement('div');
    right.className = 'panel panel-inspector';

    const metSec = document.createElement('div');
    metSec.innerHTML = `<div class="section-title" style="margin-bottom:6px">Naval Architecture & Balance Inspector</div>`;
    this.inspectorMetricsEl = document.createElement('div');
    this.inspectorMetricsEl.className = 'telemetry-grid';
    metSec.appendChild(this.inspectorMetricsEl);
    right.appendChild(metSec);

    const gzSec = document.createElement('div');
    gzSec.className = 'section';
    gzSec.innerHTML = `<div class="section-title">Predicted Static Righting Arm GZ(φ)</div>`;
    this.inspectorGzCanvas = document.createElement('canvas');
    this.inspectorGzCanvas.className = 'gz-canvas';
    this.inspectorGzCanvas.width = 304;
    this.inspectorGzCanvas.height = 96;
    gzSec.appendChild(this.inspectorGzCanvas);
    right.appendChild(gzSec);

    const budSec = document.createElement('div');
    budSec.className = 'section';
    budSec.innerHTML = `<div class="section-title">Watertightness & GPU Solver Budget</div>`;
    this.inspectorBudgetEl = document.createElement('div');
    budSec.appendChild(this.inspectorBudgetEl);
    right.appendChild(budSec);

    const viewSec = document.createElement('div');
    viewSec.className = 'section';
    viewSec.innerHTML = `<div class="section-title">Studio Display Overlays</div>`;
    const checks = document.createElement('div');
    checks.className = 'check-grid';
    const emitView = () => this.cb.onDesignViewOptionsChanged({ ...this.designViewOpts });
    checks.append(
      this.makeCheckbox('Waterline Grid', this.designViewOpts.showGrid, (v) => { this.designViewOpts.showGrid = v; emitView(); }),
      this.makeCheckbox('CG/CB/CE/CLR', this.designViewOpts.showMarkers, (v) => { this.designViewOpts.showMarkers = v; emitView(); }),
      this.makeCheckbox('Rigging Lines', this.designViewOpts.showRigging, (v) => { this.designViewOpts.showRigging = v; emitView(); }),
      this.makeCheckbox('Wet + Wire', this.designViewOpts.wireframeMode, (v) => { this.designViewOpts.wireframeMode = v; emitView(); }),
      this.makeCheckbox('Mass Boxes', this.designViewOpts.showMassBoxes, (v) => { this.designViewOpts.showMassBoxes = v; emitView(); }),
      this.makeCheckbox('Sharp Edges', this.designViewOpts.showSharpEdges, (v) => { this.designViewOpts.showSharpEdges = v; emitView(); }),
    );
    const camBtn = this.makeBtn('Reset Camera View', () => this.cb.onResetDesignCamera());
    viewSec.append(checks, camBtn);
    right.appendChild(viewSec);

    return right;
  }

  // ===========================================================================
  // TEST MODE (SEA TRIALS) — LEFT (SAILBOAT CONTROLS) & RIGHT (TELEMETRY + CONFIG)
  // ===========================================================================
  private emitTestDrive(): void {
    this.cb.onTestDriveChanged({
      ...this.testDrive,
      groupAutoTrim: { ...this.testDrive.groupAutoTrim },
      sailTrim: {
        ...this.testDrive.sailTrim,
        groupAnglesDeg: { ...(this.testDrive.sailTrim.groupAnglesDeg ?? {}) },
        groupVangFrac: { ...(this.testDrive.sailTrim.groupVangFrac ?? {}) },
        groupJibCarFrac: { ...(this.testDrive.sailTrim.groupJibCarFrac ?? {}) },
        sailReefFrac: { ...(this.testDrive.sailTrim.sailReefFrac ?? {}) },
      },
    });
  }

  private buildTestLeftPanel(): HTMLElement {
    const left = document.createElement('div');
    left.className = 'panel';

    left.innerHTML = `
      <div class="title-row">
        <h1>SAILBOAT CONTROLS</h1>
        <span class="badge">Helm & Rig</span>
      </div>
    `;

    // 1. Helm & Propulsion Controls
    const helmSec = document.createElement('div');
    helmSec.className = 'section';
    helmSec.innerHTML = `<div class="section-title">Helm & Propulsion</div>`;

    const modeRow = document.createElement('div');
    modeRow.className = 'btn-row';
    for (const [m, lbl] of [
      ['sail', 'Sail (Wind)'],
      ['thrust', 'Thrust'],
      ['tow', 'Tow (Fr)'],
    ] as const) {
      const b = this.makeBtn(lbl, () => {
        this.testDrive.mode = m;
        this.emitTestDrive();
        this.render();
      });
      if (this.testDrive.mode === m) b.classList.add('active');
      modeRow.appendChild(b);
    }
    helmSec.appendChild(modeRow);

    const rud = this.makeSliderWithRefs('3D Rudder (A/D · Space=0°)', -32, 32, 1, this.testDrive.rudderDeg, (v) => {
      this.testDrive.rudderDeg = v;
      this.emitTestDrive();
    }, (v) => (Math.abs(v) < 0.5 ? '0° Center' : v > 0 ? `+${v.toFixed(0)}° Port` : `${v.toFixed(0)}° Stbd`));
    this.testRudderInput = rud.input;
    this.testRudderValEl = rud.valEl;
    helmSec.appendChild(rud.wrap);

    if (this.testDrive.mode === 'thrust') {
      const maxT = Math.max(20000, Math.round(this.blueprint.hull.length * 4000));
      helmSec.appendChild(
        this.makeSlider('Forward Thrust', 0, maxT, Math.max(200, Math.round(maxT / 100)), this.testDrive.thrustN, (v) => {
          this.testDrive.thrustN = v;
          this.emitTestDrive();
        }, (v) => `${(v / 1000).toFixed(1)} kN`),
      );
    } else if (this.testDrive.mode === 'tow') {
      helmSec.appendChild(
        this.makeSlider('Target Froude Number (Fr)', 0, 0.55, 0.01, this.testDrive.targetFroude, (v) => {
          this.testDrive.targetFroude = v;
          this.emitTestDrive();
        }, (v) => (v < 0.01 ? '0.00 (Stop)' : `Fr ${v.toFixed(2)}`)),
      );
    }
    left.appendChild(helmSec);

    // 2. Multi-Channel Sail Trim & Individual Reefing (in Running Rigging order!)
    if (this.testDrive.mode === 'sail') {
      const sailSec = document.createElement('div');
      sailSec.className = 'section';
      sailSec.innerHTML = `<div class="section-title">Sail Trim & Reefing</div>`;

      const activeGroups = getActiveTrimGroups(this.blueprint);
      if (activeGroups.length > 0) {
        const autoRow = document.createElement('div');
        autoRow.className = 'btn-row';
        autoRow.append(
          this.makeBtn('Auto-Trim All', () => {
            for (const g of activeGroups) this.testDrive.groupAutoTrim[g.id] = true;
            this.emitTestDrive();
            this.syncTestControls(this.testDrive);
          }),
          this.makeBtn('Manual All', () => {
            for (const g of activeGroups) this.testDrive.groupAutoTrim[g.id] = false;
            this.emitTestDrive();
            this.syncTestControls(this.testDrive);
          }),
        );
        sailSec.appendChild(autoRow);

        const leeSide = () => (this.testDrive.sailTrim.camberSign < 0 ? 'Stbd' : 'Port');
        const registerGroupSlider = (
          gid: string,
          ref: {
            input: HTMLInputElement;
            valEl: HTMLElement;
            controlKind: TrimControlKind;
            minDeg: number;
            vangInput?: HTMLInputElement;
            vangValEl?: HTMLElement;
            jibCarInput?: HTMLInputElement;
            jibCarValEl?: HTMLElement;
          },
        ) => {
          const list = this.testGroupSliders.get(gid) ?? [];
          list.push(ref);
          this.testGroupSliders.set(gid, list);
        };

        // Identify trim groups that exist solely as peak-halyard controls for sails in a primary sheet group
        // so all controls for a sail (Sheet + Peak Halyard + Vang/Car + Reefing) live inside ONE single box!
        const peakOnlyGroupIds = new Set<string>();
        for (const g of activeGroups) {
          if (g.controlKind === 'brace') continue;
          const hasPrimary = this.blueprint.sails.some((s) => s.trimGroupId === g.id);
          const hasPeak = this.blueprint.sails.some((s) => s.peakTrimGroupId === g.id);
          if (!hasPrimary && hasPeak) {
            peakOnlyGroupIds.add(g.id);
          }
        }

        const renderedGroupIds = new Set<string>();
        const renderGroupBox = (g: (typeof activeGroups)[number]) => {
          const gBox = document.createElement('div');
          gBox.className = 'trim-group-box';

          const isBrace = g.controlKind === 'brace';
          const groupSails = this.blueprint.sails.filter((s) => s.trimGroupId === g.id);
          const isPeakHalyardOnly =
            !isBrace &&
            groupSails.length === 0 &&
            this.blueprint.sails.some((s) => s.peakTrimGroupId === g.id);

          // Collect any peak-halyard-only groups attached to sails in this primary group
          const embeddedPeakGroups = isPeakHalyardOnly
            ? []
            : activeGroups.filter(
                (pk) =>
                  pk.id !== g.id &&
                  peakOnlyGroupIds.has(pk.id) &&
                  groupSails.some((s) => s.peakTrimGroupId === pk.id),
              );
          const boxGroupIds = [g.id, ...embeddedPeakGroups.map((pk) => pk.id)];
          for (const id of boxGroupIds) renderedGroupIds.add(id);

          const top = document.createElement('div');
          top.className = 'trim-group-top';
          const title = document.createElement('strong');
          title.textContent = g.name;
          const autoLbl = document.createElement('label');
          const autoChk = document.createElement('input');
          autoChk.type = 'checkbox';
          autoChk.checked = boxGroupIds.every((id) => this.testDrive.groupAutoTrim[id] ?? true);
          autoChk.addEventListener('change', () => {
            for (const id of boxGroupIds) {
              this.testDrive.groupAutoTrim[id] = autoChk.checked;
            }
            this.emitTestDrive();
          });
          autoLbl.append(autoChk, document.createTextNode('Auto'));
          top.append(title, autoLbl);
          this.testBoxAutoChecks.push({ check: autoChk, groupIds: boxGroupIds });

          const curAngle = this.testDrive.sailTrim.groupAnglesDeg?.[g.id] ?? 0;
          const isHeadsailGroup =
            !isBrace &&
            groupSails.length > 0 &&
            groupSails.every(
              (s) =>
                isForeAndAftSailKind(s.kind) &&
                resolveSailClewLead(s) === 'deckFairleads' &&
                resolveSailLuffMount(s) !== 'mast',
            );
          const hasBermudanMain =
            !isBrace &&
            groupSails.some((s) => resolveSailUiCategory(s) === 'bermudan');
          const hasJib =
            !isBrace &&
            groupSails.some(
              (s) =>
                isForeAndAftSailKind(s.kind) &&
                resolveSailLuffMount(s) !== 'flying' &&
                resolveSailClewLead(s) === 'deckFairleads',
            );
          const minDeg = isBrace ? -55 : isHeadsailGroup ? 8 : 0;
          const maxDeg = isBrace ? 55 : 80;
          const sl = this.makeSliderWithRefs(
            isBrace ? 'Yard Brace' : isPeakHalyardOnly ? 'Peak Halyard Ease' : 'Sheet Ease',
            minDeg,
            maxDeg,
            1,
            isBrace ? curAngle : Math.max(minDeg, Math.abs(curAngle)),
            (v) => {
              this.testDrive.groupAutoTrim[g.id] = false;
              autoChk.checked = false;
              if (!this.testDrive.sailTrim.groupAnglesDeg) this.testDrive.sailTrim.groupAnglesDeg = {};
              if (isBrace) {
                this.testDrive.sailTrim.groupAnglesDeg[g.id] = v;
                this.testDrive.sailTrim.yardBraceDeg = v;
              } else {
                const lee = this.testDrive.sailTrim.camberSign < 0 ? -1 : 1;
                this.testDrive.sailTrim.groupAnglesDeg[g.id] = lee * Math.max(minDeg, v);
              }
              this.emitTestDrive();
            },
            (v) =>
              isBrace
                ? `${v >= 0 ? '+' : ''}${v.toFixed(0)}°`
                : minDeg === 0 && v < 0.5
                  ? '0° Center'
                  : `${v.toFixed(0)}° · ${leeSide()}`,
          );

          gBox.append(top, sl.wrap);

          // Embedded Peak Halyard Ease slider(s) inside the same sail box!
          for (const pkG of embeddedPeakGroups) {
            const pkCur = this.testDrive.sailTrim.groupAnglesDeg?.[pkG.id] ?? 0;
            const pkLabel =
              embeddedPeakGroups.length === 1 ? 'Peak Halyard Ease' : `Peak Halyard · ${pkG.name}`;
            const pkSl = this.makeSliderWithRefs(
              pkLabel,
              0,
              80,
              1,
              Math.abs(pkCur),
              (v) => {
                this.testDrive.groupAutoTrim[pkG.id] = false;
                autoChk.checked = false;
                if (!this.testDrive.sailTrim.groupAnglesDeg) this.testDrive.sailTrim.groupAnglesDeg = {};
                const lee = this.testDrive.sailTrim.camberSign < 0 ? -1 : 1;
                this.testDrive.sailTrim.groupAnglesDeg[pkG.id] = lee * v;
                this.emitTestDrive();
              },
              (v) => (v < 0.5 ? '0° Center' : `${v.toFixed(0)}° · ${leeSide()}`),
            );
            gBox.appendChild(pkSl.wrap);
            registerGroupSlider(pkG.id, {
              input: pkSl.input,
              valEl: pkSl.valEl,
              controlKind: pkG.controlKind,
              minDeg: 0,
            });
          }

          let vangInput: HTMLInputElement | undefined;
          let vangValEl: HTMLElement | undefined;
          let jibCarInput: HTMLInputElement | undefined;
          let jibCarValEl: HTMLElement | undefined;

          if (hasBermudanMain) {
            const curVangPct = Math.round(
              (this.testDrive.sailTrim.groupVangFrac?.[g.id] ?? this.testDrive.sailTrim.vangFrac ?? 0.75) * 100,
            );
            const vSl = this.makeSliderWithRefs(
              'Boom Vang (Kicker)',
              0,
              100,
              2,
              curVangPct,
              (v) => {
                this.testDrive.groupAutoTrim[g.id] = false;
                autoChk.checked = false;
                if (!this.testDrive.sailTrim.groupVangFrac) this.testDrive.sailTrim.groupVangFrac = {};
                this.testDrive.sailTrim.groupVangFrac[g.id] = v / 100;
                this.testDrive.sailTrim.vangFrac = v / 100;
                this.emitTestDrive();
              },
              (v) => (v < 3 ? '0% Loose' : v > 97 ? '100% Hard' : `${Math.round(v)}%`),
            );
            vangInput = vSl.input;
            vangValEl = vSl.valEl;
            gBox.appendChild(vSl.wrap);
          }

          if (hasJib) {
            const curCarPct = Math.round(
              (this.testDrive.sailTrim.groupJibCarFrac?.[g.id] ?? this.testDrive.sailTrim.jibCarFrac ?? 0) * 100,
            );
            const cSl = this.makeSliderWithRefs(
              'Fairlead Car (Twist)',
              -100,
              100,
              5,
              curCarPct,
              (v) => {
                this.testDrive.groupAutoTrim[g.id] = false;
                autoChk.checked = false;
                if (!this.testDrive.sailTrim.groupJibCarFrac) this.testDrive.sailTrim.groupJibCarFrac = {};
                this.testDrive.sailTrim.groupJibCarFrac[g.id] = v / 100;
                this.testDrive.sailTrim.jibCarFrac = v / 100;
                this.emitTestDrive();
              },
              (v) => (Math.abs(v) < 3 ? 'Mid' : v > 0 ? `+${Math.round(v)}% Fwd` : `${Math.round(v)}% Aft`),
            );
            jibCarInput = cSl.input;
            jibCarValEl = cSl.valEl;
            gBox.appendChild(cSl.wrap);
          }

          // Individual per-sail 4-notch discrete reefing controls (Full / 1st Reef / 2nd Reef / Doused)
          for (const s of groupSails) {
            const curReef = this.testDrive.sailTrim.sailReefFrac?.[s.id] ?? this.testDrive.sailTrim.reefFrac ?? 0;
            const curNotch = snapReefToNotch(curReef);
            const reefWrap = document.createElement('div');
            reefWrap.className = 'reef-row';

            const head = document.createElement('div');
            head.className = 'slider-header';
            const lbl = document.createElement('span');
            lbl.textContent = groupSails.length > 1 ? `Reef · ${s.name}` : `Reef (${s.name})`;
            const valEl = document.createElement('strong');
            valEl.textContent = curNotch.label;
            valEl.classList.toggle('doused-label', curNotch.id === 'doused');
            head.append(lbl, valEl);

            const notches = document.createElement('div');
            notches.className = 'reef-notches';
            const btnRefs: Array<{ notchId: string; value: number; btn: HTMLButtonElement }> = [];
            for (const notch of SAIL_REEF_NOTCHES) {
              const btn = document.createElement('button');
              btn.type = 'button';
              btn.className = `reef-notch-btn${notch.id === 'doused' ? ' doused' : ''}${notch.id === curNotch.id ? ' active' : ''}`;
              btn.textContent = notch.shortLabel;
              btn.title =
                notch.id === 'doused'
                  ? `${s.name}: Doused (sail completely taken down; spars stay full size)`
                  : `${s.name}: ${notch.label}`;
              btn.addEventListener('click', () => {
                if (!this.testDrive.sailTrim.sailReefFrac) this.testDrive.sailTrim.sailReefFrac = {};
                this.testDrive.sailTrim.sailReefFrac[s.id] = notch.value;
                this.syncReefControlVisual(s.id, notch.value);
                this.emitTestDrive();
              });
              btnRefs.push({ notchId: notch.id, value: notch.value, btn });
              notches.appendChild(btn);
            }

            this.testSailReefControls.set(s.id, { valEl, buttons: btnRefs });
            reefWrap.append(head, notches);
            gBox.appendChild(reefWrap);
          }

          registerGroupSlider(g.id, {
            input: sl.input,
            valEl: sl.valEl,
            controlKind: g.controlKind,
            minDeg,
            vangInput,
            vangValEl,
            jibCarInput,
            jibCarValEl,
          });
          sailSec.appendChild(gBox);
        };

        for (const g of activeGroups) {
          if (peakOnlyGroupIds.has(g.id)) continue;
          renderGroupBox(g);
        }
        // Fallback: render any orphaned peak-only group not already merged into a primary box
        for (const g of activeGroups) {
          if (!renderedGroupIds.has(g.id)) {
            renderGroupBox(g);
          }
        }
      } else {
        const note = document.createElement('div');
        note.className = 'subtitle';
        note.textContent = 'No sails fitted — switch to Thrust/Tow or Return to Designer to add sails.';
        sailSec.appendChild(note);
      }
      left.appendChild(sailSec);
    }

    return left;
  }

  private buildTestRightPanel(massItems: MassItem[]): HTMLElement {
    const right = document.createElement('div');
    right.className = 'panel panel-right';

    // 1. Live Sea Trials Telemetry
    const teleSec = document.createElement('div');
    teleSec.innerHTML = `<div class="section-title" style="margin-bottom:6px">Live Sea Trials Telemetry</div>`;
    this.testTelemetryEl = document.createElement('div');
    this.testTelemetryEl.className = 'telemetry-grid';
    teleSec.appendChild(this.testTelemetryEl);
    right.appendChild(teleSec);

    // 2. Live Stability Curve
    const gzSec = document.createElement('div');
    gzSec.className = 'section';
    gzSec.innerHTML = `<div class="section-title">Live Stability Curve GZ(φ)</div>`;
    this.testGzCanvas = document.createElement('canvas');
    this.testGzCanvas.className = 'gz-canvas';
    this.testGzCanvas.width = 310;
    this.testGzCanvas.height = 96;
    gzSec.appendChild(this.testGzCanvas);
    if (this.testStability) drawGZCurveOnCanvas(this.testGzCanvas, this.testStability, 0);
    right.appendChild(gzSec);

    // 3. Wind & Sea Environment (non-boat controls moved to right panel!)
    const envSec = document.createElement('div');
    envSec.className = 'section';
    envSec.innerHTML = `<div class="section-title">Wind & Sea Environment</div>`;
    if (this.testDrive.mode === 'sail') {
      envSec.appendChild(
        this.makeSlider('True Wind Speed (TWS)', 0, 35, 1, this.testDrive.windSpeedKnots, (v) => {
          this.testDrive.windSpeedKnots = v;
          this.emitTestDrive();
        }, (v) => `${v.toFixed(0)} kn`),
      );
      const wdir = this.makeSliderWithRefs('Wind From Dir (World)', 0, 360, 5, this.testDrive.windFromDeg, (v) => {
        this.testDrive.windFromDeg = v;
        this.emitTestDrive();
      }, (v) => `${v.toFixed(0)}°`);
      this.testWindDirInput = wdir.input;
      this.testWindDirValEl = wdir.valEl;
      envSec.appendChild(wdir.wrap);

      const posRow = document.createElement('div');
      posRow.className = 'btn-row';
      for (const [lbl, twa] of [
        ['Close 48°', 48],
        ['Beam 90°', 90],
        ['Broad 140°', 140],
        ['Run 180°', 180],
      ] as const) {
        posRow.appendChild(this.makeBtn(lbl, () => this.cb.onSetRelativeWindAngle(twa)));
      }
      envSec.appendChild(posRow);
    }
    envSec.appendChild(
      this.makeSlider('Ambient Ocean Swell', 0, 2.5, 0.1, this.testDrive.waveScale, (v) => {
        this.testDrive.waveScale = v;
        this.emitTestDrive();
      }, (v) => (v <= 0.01 ? 'Calm Sea' : `${v.toFixed(1)}×`)),
    );
    right.appendChild(envSec);

    // 4. Visualization & Overlays
    const vizSec = document.createElement('div');
    vizSec.className = 'section';
    vizSec.innerHTML = `<div class="section-title">Visualization & Overlays</div>`;
    const vizRow = document.createElement('div');
    vizRow.className = 'btn-row';
    const vizBtns: HTMLButtonElement[] = [];
    for (const [mode, lbl] of [
      [0, 'Natural'],
      [1, 'Hydro P'],
      [3, 'Aero+Hydro Cp'],
      [2, 'Wet+Wire'],
    ] as [HullVizMode, string][]) {
      const b = this.makeBtn(lbl, () => {
        vizBtns.forEach((x) => x.classList.remove('active'));
        b.classList.add('active');
        this.testRenderOpts.vizMode = mode;
        this.cb.onTestRenderOptsChanged({ ...this.testRenderOpts });
      });
      if (this.testRenderOpts.vizMode === mode) b.classList.add('active');
      vizBtns.push(b);
      vizRow.appendChild(b);
    }

    const opSlider = this.makeSlider('Water Opacity', 0.1, 0.95, 0.05, this.testRenderOpts.waterAlpha, (v) => {
      this.testRenderOpts.waterAlpha = v;
      this.cb.onTestRenderOptsChanged({ ...this.testRenderOpts });
    }, (v) => `${Math.round(v * 100)}%`);

    const vChecks = document.createElement('div');
    vChecks.className = 'check-grid';
    vChecks.append(
      this.makeCheckbox('Wind & Force Vecs', this.testRenderOpts.showVectors, (v) => {
        this.testRenderOpts.showVectors = v;
        this.cb.onTestRenderOptsChanged({ ...this.testRenderOpts });
      }),
      this.makeCheckbox('Cargo Boxes', this.testRenderOpts.showMassBoxes, (v) => {
        this.testRenderOpts.showMassBoxes = v;
        this.cb.onTestRenderOptsChanged({ ...this.testRenderOpts });
      }),
      this.makeCheckbox('Sharp Edges', this.testRenderOpts.showSharpEdges, (v) => {
        this.testRenderOpts.showSharpEdges = v;
        this.cb.onTestRenderOptsChanged({ ...this.testRenderOpts });
      }),
      this.makeCheckbox('Wake Elevation', this.testRenderOpts.wakeHeatmap, (v) => {
        this.testRenderOpts.wakeHeatmap = v;
        this.cb.onTestRenderOptsChanged({ ...this.testRenderOpts });
      }),
      this.makeCheckbox('Kutta & Wakes', this.testRenderOpts.showWakeRibbons, (v) => {
        this.testRenderOpts.showWakeRibbons = v;
        this.cb.onTestRenderOptsChanged({ ...this.testRenderOpts });
      }),
    );
    vizSec.append(vizRow, opSlider, vChecks);
    right.appendChild(vizSec);

    // 5. Simulation Controls & Physics Solvers
    const simSec = document.createElement('div');
    simSec.className = 'section';
    simSec.innerHTML = `<div class="section-title">Simulation & Physics Solvers</div>`;
    const simRow = document.createElement('div');
    simRow.className = 'btn-row';
    this.testPauseBtn = this.makeBtn(this.testPaused ? 'Resume' : 'Pause', () => {
      const p = this.cb.onTogglePause();
      this.testPaused = p;
      if (this.testPauseBtn) {
        this.testPauseBtn.textContent = p ? 'Resume' : 'Pause';
        this.testPauseBtn.classList.toggle('active', p);
      }
    });
    if (this.testPaused) this.testPauseBtn.classList.add('active');
    simRow.append(
      this.testPauseBtn,
      this.makeBtn('Step', () => {
        this.testPaused = true;
        if (this.testPauseBtn) {
          this.testPauseBtn.textContent = 'Resume';
          this.testPauseBtn.classList.add('active');
        }
        this.cb.onStepOnce();
      }),
      this.makeBtn('Heel 25°', () => this.cb.onHeelTest(25)),
      this.makeBtn('Reset', () => this.cb.onResetTrials()),
    );

    const physChecks = document.createElement('div');
    physChecks.className = 'check-grid';
    physChecks.append(
      this.makeCheckbox('Cloth FSI (XPBD)', this.testClothFsiEnabled, (v) => {
        this.testClothFsiEnabled = v;
        this.cb.onClothFsiEnabledChanged(v);
      }),
      this.makeCheckbox('UVLM Free Wake', this.testFreeWakeEnabled, (v) => {
        this.testFreeWakeEnabled = v;
        this.cb.onFreeWakeEnabledChanged(v);
      }),
      this.makeCheckbox('3D Hull BEM', this.testPanelBemEnabled, (v) => {
        this.testPanelBemEnabled = v;
        this.cb.onPanelBemEnabledChanged(v);
      }),
      this.makeCheckbox('Kelvin Wake', this.testRenderOpts.wakeEnabled, (v) => {
        this.testRenderOpts.wakeEnabled = v;
        this.cb.onWakeEnabledChanged(v);
        this.cb.onTestRenderOptsChanged({ ...this.testRenderOpts });
      }),
    );
    simSec.append(simRow, physChecks);
    right.appendChild(simSec);

    // 6. Compute Backend & Parity
    const solvSec = document.createElement('div');
    solvSec.className = 'section';
    solvSec.innerHTML = `<div class="section-title">Compute Backend & Parity</div>`;
    const solvRow = document.createElement('div');
    solvRow.className = 'btn-row';
    const wasmB = this.makeBtn(this.wasmLabel, () => {
      if (!this.wasmAvailable) return;
      this.testSolverMode = 'wasm';
      wasmB.classList.add('active');
      gpuB.classList.remove('active');
      cpuB.classList.remove('active');
      this.cb.onSolverModeChanged('wasm');
    });
    wasmB.disabled = !this.wasmAvailable;
    const gpuB = this.makeBtn('GPU (WGSL)', () => {
      this.testSolverMode = 'gpu';
      gpuB.classList.add('active');
      wasmB.classList.remove('active');
      cpuB.classList.remove('active');
      this.cb.onSolverModeChanged('gpu');
    });
    const cpuB = this.makeBtn('CPU Ref', () => {
      this.testSolverMode = 'cpu';
      cpuB.classList.add('active');
      wasmB.classList.remove('active');
      gpuB.classList.remove('active');
      this.cb.onSolverModeChanged('cpu');
    });
    if (this.testSolverMode === 'wasm') wasmB.classList.add('active');
    else if (this.testSolverMode === 'gpu') gpuB.classList.add('active');
    else cpuB.classList.add('active');
    solvRow.append(wasmB, gpuB, cpuB);
    const parBtn = this.makeBtn('Run 5-Solver Parity (CPU · WASM · GPU)', async () => {
      if (this.testParityEl) {
        this.testParityEl.textContent = 'Running 5-solver parity check...';
        this.testParityEl.textContent = await this.cb.onRunParityCheck();
      }
    });
    this.testParityEl = document.createElement('div');
    this.testParityEl.className = 'parity-box';
    this.testParityEl.textContent = this.wasmAvailable
      ? `Active: ${this.wasmLabel} (C++17 + Highway SIMD). Verifies Hydro + Wake + BEM + UVLM + Cloth.`
      : 'Verifies custom vessel across Hydro + Wake + BEM + UVLM + Cloth.';
    solvSec.append(solvRow, parBtn, this.testParityEl);
    right.appendChild(solvSec);

    // 7. Live Weight & Ballast Breakdown
    const massSec = document.createElement('div');
    massSec.className = 'section';
    massSec.innerHTML = `<div class="section-title">Live Weight & Ballast Breakdown</div>`;
    const list = document.createElement('div');
    list.className = 'mass-list';
    const localItems = massItems.map((m) => ({ ...m, position: { ...m.position }, size: { ...m.size } }));
    for (const item of localItems) {
      const card = document.createElement('div');
      card.className = `mass-card ${item.enabled ? '' : 'disabled'}`;
      const hdr = document.createElement('div');
      hdr.className = 'mass-header';
      const lbl = document.createElement('label');
      lbl.className = 'mass-name';
      const chk = document.createElement('input');
      chk.type = 'checkbox';
      chk.checked = item.enabled;
      chk.disabled = item.category === 'hull';
      chk.addEventListener('change', () => {
        item.enabled = chk.checked;
        card.classList.toggle('disabled', !item.enabled);
        this.lastTestMassItems = localItems.map((m) => ({ ...m, position: { ...m.position }, size: { ...m.size } }));
        this.cb.onTestMassItemsChanged(localItems);
      });
      const dot = document.createElement('span');
      dot.className = 'cat-dot';
      dot.style.background = CAT_COLORS[item.category];
      lbl.append(chk, dot, document.createTextNode(item.name));
      const wt = document.createElement('span');
      wt.style.fontWeight = '600';
      wt.textContent = `${(item.massKg / 1000).toFixed(2)} t`;
      hdr.append(lbl, wt);
      card.appendChild(hdr);
      if (item.category !== 'hull' && item.category !== 'rig') {
        const yMax = Math.max(1.5, this.blueprint.hull.beam * 0.45);
        card.appendChild(
          this.makeSlider('Lateral Shift Y', -yMax, yMax, 0.1, item.position.y, (v) => {
            item.position.y = v;
            this.lastTestMassItems = localItems.map((m) => ({ ...m, position: { ...m.position }, size: { ...m.size } }));
            this.cb.onTestMassItemsChanged(localItems);
          }, (v) => `${v >= 0 ? '+' : ''}${v.toFixed(1)} m`),
        );
      }
      list.appendChild(card);
    }
    massSec.appendChild(list);
    right.appendChild(massSec);

    return right;
  }

  // ===========================================================================
  // UI PRIMITIVE HELPERS
  // ===========================================================================
  private makeBtn(text: string, onClick: () => void): HTMLButtonElement {
    const b = document.createElement('button');
    b.textContent = text;
    b.addEventListener('click', onClick);
    return b;
  }

  private makeCheckbox(label: string, initial: boolean, onChange: (checked: boolean) => void): HTMLElement {
    const lbl = document.createElement('label');
    lbl.className = 'check-item';
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.checked = initial;
    input.addEventListener('change', () => onChange(input.checked));
    lbl.append(input, document.createTextNode(label));
    return lbl;
  }

  private makeSelectRow<T extends string>(
    label: string,
    options: Array<[T, string]>,
    value: T,
    onChange: (val: T) => void,
  ): HTMLElement {
    const row = document.createElement('div');
    row.className = 'field-row';
    const span = document.createElement('span');
    span.textContent = label;
    const sel = document.createElement('select');
    for (const [val, txt] of options) {
      const opt = document.createElement('option');
      opt.value = val;
      opt.textContent = txt;
      if (val === value) opt.selected = true;
      sel.appendChild(opt);
    }
    sel.addEventListener('change', () => onChange(sel.value as T));
    row.append(span, sel);
    return row;
  }

  private makeSliderWithRefs(
    label: string,
    min: number,
    max: number,
    step: number,
    value: number,
    onChange: (v: number) => void,
    format: (v: number) => string,
  ): { wrap: HTMLElement; input: HTMLInputElement; valEl: HTMLElement } {
    const wrap = document.createElement('div');
    wrap.className = 'slider-row';
    const header = document.createElement('div');
    header.className = 'slider-header';
    const labelEl = document.createElement('span');
    labelEl.textContent = label;
    const valEl = document.createElement('strong');
    valEl.textContent = format(value);
    header.append(labelEl, valEl);

    const input = document.createElement('input');
    input.type = 'range';
    input.min = String(min);
    input.max = String(max);
    input.step = String(step);
    input.value = String(value);
    input.addEventListener('input', () => {
      const v = Number(input.value);
      valEl.textContent = format(v);
      onChange(v);
    });
    wrap.append(header, input);
    return { wrap, input, valEl };
  }

  private makeSlider(
    label: string,
    min: number,
    max: number,
    step: number,
    value: number,
    onChange: (v: number) => void,
    format: (v: number) => string,
  ): HTMLElement {
    return this.makeSliderWithRefs(label, min, max, step, value, onChange, format).wrap;
  }
}
