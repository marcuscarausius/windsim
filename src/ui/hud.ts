import { VesselPreset } from '../geometry/hullPresets';
import { SailTrimState } from '../geometry/sailplan';
import { MassItem, MassProperties } from '../physics/mass';
import { StabilitySummary } from '../physics/stability';
import { HullVizMode, RenderOptions } from '../render/webgpuRenderer';

export type SolverMode = 'gpu' | 'wasm' | 'cpu';
export type SimDriveMode = 'sail' | 'thrust' | 'tow';

export interface DriveControlsState {
  mode: SimDriveMode;
  /** True wind speed at 10 m height (knots) */
  windSpeedKnots: number;
  /** True wind FROM direction in world frame (deg: 0=+X, 90=+Y Port, 180=-X) */
  windFromDeg: number;
  /** Automatically trim yards & sheets for apparent wind angle */
  autoTrim: boolean;
  /** Manual or auto-computed sail trim */
  sailTrim: SailTrimState;
  /** Applied forward thrust (N) when mode === 'thrust' */
  thrustN: number;
  /** Target Froude number when mode === 'tow' */
  targetFroude: number;
  /** Articulated 3D rudder angle (deg): positive swings TE port -> turns bow to PORT */
  rudderDeg: number;
  /** Simulated side-wind beam load [0..1] in Towing Tank modes */
  sideWindFrac: number;
}

export interface HudCallbacks {
  onSelectPreset: (presetId: string) => void;
  onSolverModeChange: (mode: SolverMode) => void;
  onRunParityCheck: () => Promise<string>;
  onRenderOptionsChange: (opts: RenderOptions) => void;
  onWaveScaleChange: (scale: number) => void;
  onDriveControlsChange: (ctrl: DriveControlsState) => void;
  onSetRelativeWindAngle: (twaDeg: number) => void;
  onWakeEnabledChange: (enabled: boolean) => void;
  onPanelBemEnabledChange: (enabled: boolean) => void;
  onClothFsiEnabledChange: (enabled: boolean) => void;
  onFreeWakeEnabledChange: (enabled: boolean) => void;
  onHeelTest: (deg: number) => void;
  onDropTest: () => void;
  onRollImpulse: () => void;
  onResetEquilibrium: () => void;
  onTogglePause: () => boolean;
  onStepOnce: () => void;
  onMassItemsChanged: (items: MassItem[]) => void;
  onResetMassItems: () => void;
  onAddDeckCannons: () => void;
}

export interface TelemetrySnapshot {
  heelDeg: number;
  trimDeg: number;
  heaveZ: number;
  speedMs: number;
  vmgMs: number;
  froude: number;
  leewayDeg: number;
  rudderDeg: number;
  awsKnots: number;
  awaDeg: number;
  aeroDriveN: number;
  aeroHeelN: number;
  sailAreaM2: number;
  attachedPct: number;
  waveDragN: number;
  viscousDragN: number;
  panelSideLiftN: number;
  barKeelSepN: number;
  clrLocalX: number;
  activePanels: number;
  kuttaEdges: number;
  sailPanels: number;
  clothVerts: number;
  sheetTensionN: number;
  totalMassTonnes: number;
  submergedVol: number;
  wettedArea: number;
  gmMeters: number;
  maxGZ: number;
  avsDeg: number;
  cgLocalZ: number;
  fps: number;
  computeMs: number;
  solverMode: SolverMode;
  solverLabel?: string;
  triCount: number;
}

const CAT_COLORS: Record<MassItem['category'], string> = {
  hull: '#94a3b8',
  ballast: '#60a5fa',
  rig: '#d4a373',
  cannons: '#f87171',
  cargo: '#fbbf24',
};

export class HudController {
  private root: HTMLElement;
  private presetSubtitleEl!: HTMLElement;
  private telemetryEl!: HTMLElement;
  private gzCanvas!: HTMLCanvasElement;
  private massListEl!: HTMLElement;
  private parityEl!: HTMLElement;
  private pauseBtn!: HTMLButtonElement;
  private gpuBtn!: HTMLButtonElement;
  private wasmBtn!: HTMLButtonElement;
  private cpuBtn!: HTMLButtonElement;
  private addDeckBtn!: HTMLButtonElement;

  private sailModeBtn!: HTMLButtonElement;
  private thrustModeBtn!: HTMLButtonElement;
  private towModeBtn!: HTMLButtonElement;
  private sailControlsBox!: HTMLElement;
  private tankControlsBox!: HTMLElement;
  private thrustSliderWrap!: HTMLElement;
  private froudeSliderWrap!: HTMLElement;

  private windSpdInput!: HTMLInputElement;
  private windSpdValEl!: HTMLElement;
  private windDirInput!: HTMLInputElement;
  private windDirValEl!: HTMLElement;
  private braceOrMainInput!: HTMLInputElement;
  private braceOrMainLabelEl!: HTMLElement;
  private braceOrMainValEl!: HTMLElement;
  private jibSheetInput!: HTMLInputElement;
  private jibSheetValEl!: HTMLElement;
  private vangWrap!: HTMLElement;
  private vangInput!: HTMLInputElement;
  private vangValEl!: HTMLElement;
  private jibCarWrap!: HTMLElement;
  private jibCarInput!: HTMLInputElement;
  private jibCarValEl!: HTMLElement;
  private reefInput!: HTMLInputElement;
  private reefValEl!: HTMLElement;
  private autoTrimInput!: HTMLInputElement;

  private thrustInput!: HTMLInputElement;
  private thrustValEl!: HTMLElement;
  private froudeInput!: HTMLInputElement;
  private froudeValEl!: HTMLElement;
  private rudderInput!: HTMLInputElement;
  private rudderValEl!: HTMLElement;
  private sideWindInput!: HTMLInputElement;
  private sideWindValEl!: HTMLElement;
  private vizBtns: HTMLButtonElement[] = [];

  private currentStability?: StabilitySummary;
  private currentMassItems: MassItem[] = [];
  private renderOpts: RenderOptions;
  private ctrl: DriveControlsState;
  private vesselBeam = 9.6;
  private rigStyle: VesselPreset['rigStyle'] = 'frigate';

  constructor(
    root: HTMLElement,
    presets: VesselPreset[],
    initialPreset: VesselPreset,
    initialRenderOpts: RenderOptions,
    initialCtrl: DriveControlsState,
    private cb: HudCallbacks,
  ) {
    this.root = root;
    this.renderOpts = { ...initialRenderOpts };
    this.ctrl = { ...initialCtrl, sailTrim: { ...initialCtrl.sailTrim } };
    this.rigStyle = initialPreset.rigStyle;
    this.buildLayout(presets, initialPreset);
  }

  private buildLayout(presets: VesselPreset[], initialPreset: VesselPreset): void {
    this.root.innerHTML = '';

    // =========================================================================
    // LEFT PANEL
    // =========================================================================
    const left = document.createElement('div');
    left.className = 'panel';

    left.innerHTML = `
      <div class="title-row">
        <h1>WINDSIM</h1>
        <div style="display:flex;gap:5px;align-items:center">
          <a href="./designer.html" class="badge" style="text-decoration:none;cursor:pointer">Shipyard Designer →</a>
          <span class="badge">M5 · Cloth FSI</span>
        </div>
      </div>
    `;

    // Vessel selector
    const vesselSec = document.createElement('div');
    vesselSec.className = 'section';
    vesselSec.innerHTML = `<div class="section-title">Vessel Preset</div>`;
    const sel = document.createElement('select');
    for (const p of presets) {
      const opt = document.createElement('option');
      opt.value = p.id;
      opt.textContent = p.name;
      if (p.id === initialPreset.id) opt.selected = true;
      sel.appendChild(opt);
    }
    sel.addEventListener('change', () => this.cb.onSelectPreset(sel.value));
    this.presetSubtitleEl = document.createElement('div');
    this.presetSubtitleEl.className = 'subtitle';
    this.presetSubtitleEl.textContent = initialPreset.subtitle;
    vesselSec.append(sel, this.presetSubtitleEl);
    left.appendChild(vesselSec);

    // Mode & Sailing / Towing Controls
    const driveSec = document.createElement('div');
    driveSec.className = 'section';
    driveSec.innerHTML = `<div class="section-title">Sailing Wind, Rig Trim & 3D Helm</div>`;

    const modeRow = document.createElement('div');
    modeRow.className = 'btn-row';
    this.sailModeBtn = document.createElement('button');
    this.sailModeBtn.textContent = 'Sail (Wind)';
    this.thrustModeBtn = document.createElement('button');
    this.thrustModeBtn.textContent = 'Thrust';
    this.towModeBtn = document.createElement('button');
    this.towModeBtn.textContent = 'Tow (Fr)';

    const setMode = (m: SimDriveMode) => {
      this.ctrl.mode = m;
      this.syncModeUI();
      this.cb.onDriveControlsChange(this.cloneCtrl());
    };
    this.sailModeBtn.addEventListener('click', () => setMode('sail'));
    this.thrustModeBtn.addEventListener('click', () => setMode('thrust'));
    this.towModeBtn.addEventListener('click', () => setMode('tow'));
    modeRow.append(this.sailModeBtn, this.thrustModeBtn, this.towModeBtn);

    // --- Sailing Wind & Sail Trim Box ---
    this.sailControlsBox = document.createElement('div');
    this.sailControlsBox.style.display = 'flex';
    this.sailControlsBox.style.flexDirection = 'column';
    this.sailControlsBox.style.gap = '5px';

    const wspd = this.makeSliderWithRefs(
      'True Wind Speed (TWS)',
      0,
      35,
      1,
      this.ctrl.windSpeedKnots,
      (v) => {
        this.ctrl.windSpeedKnots = v;
        this.cb.onDriveControlsChange(this.cloneCtrl());
      },
      (v) => `${v.toFixed(0)} kn`,
    );
    this.windSpdInput = wspd.input;
    this.windSpdValEl = wspd.valEl;

    const wdir = this.makeSliderWithRefs(
      'Wind From Dir (World)',
      0,
      360,
      5,
      this.ctrl.windFromDeg,
      (v) => {
        this.ctrl.windFromDeg = v;
        this.cb.onDriveControlsChange(this.cloneCtrl());
      },
      (v) => `${v.toFixed(0)}°`,
    );
    this.windDirInput = wdir.input;
    this.windDirValEl = wdir.valEl;

    // Quick Point-of-Sail buttons (sets wind relative to vessel's current heading!)
    const posRow = document.createElement('div');
    posRow.className = 'btn-row';
    for (const [lbl, twa] of [
      ['Close 48°', 48],
      ['Beam 90°', 90],
      ['Broad 140°', 140],
      ['Run 180°', 180],
    ] as const) {
      posRow.appendChild(
        this.makeBtn(lbl, () => {
          this.cb.onSetRelativeWindAngle(twa);
        }),
      );
    }

    const autoTrimLbl = document.createElement('label');
    autoTrimLbl.className = 'check-item';
    this.autoTrimInput = document.createElement('input');
    this.autoTrimInput.type = 'checkbox';
    this.autoTrimInput.checked = this.ctrl.autoTrim;
    this.autoTrimInput.addEventListener('change', () => {
      this.ctrl.autoTrim = this.autoTrimInput.checked;
      this.cb.onDriveControlsChange(this.cloneCtrl());
    });
    autoTrimLbl.append(this.autoTrimInput, document.createTextNode('Auto-Trim Sails & Yards for AWA'));

    const leeSideLabel = () => (this.ctrl.sailTrim.camberSign < 0 ? 'Stbd' : 'Port');

    const formatBraceOrMain = (v: number) => {
      if (this.rigStyle === 'frigate') {
        return `${v >= 0 ? '+' : ''}${v.toFixed(0)}°`;
      }
      return v < 0.5 ? '0° (Center)' : `${v.toFixed(0)}° · ${leeSideLabel()}`;
    };

    const formatJibEase = (v: number) => `${v.toFixed(0)}° · ${leeSideLabel()}`;

    const braceOrMain = this.makeSliderWithRefs(
      'Yard Brace',
      -55,
      55,
      1,
      this.ctrl.sailTrim.yardBraceDeg,
      (v) => {
        this.ctrl.autoTrim = false;
        this.autoTrimInput.checked = false;
        if (this.rigStyle === 'frigate') {
          this.ctrl.sailTrim.yardBraceDeg = v;
        } else {
          const lee = this.ctrl.sailTrim.camberSign < 0 ? -1 : 1;
          this.ctrl.sailTrim.mainSheetDeg = lee * Math.max(0, v);
        }
        this.cb.onDriveControlsChange(this.cloneCtrl());
      },
      formatBraceOrMain,
    );
    this.braceOrMainInput = braceOrMain.input;
    this.braceOrMainLabelEl = braceOrMain.labelEl;
    this.braceOrMainValEl = braceOrMain.valEl;

    const jibBuilt = this.makeSliderWithRefs(
      'Jib Sheet (Ease)',
      8,
      75,
      1,
      Math.max(8, Math.abs(this.ctrl.sailTrim.jibSheetDeg)),
      (v) => {
        this.ctrl.autoTrim = false;
        this.autoTrimInput.checked = false;
        const lee = this.ctrl.sailTrim.camberSign < 0 ? -1 : 1;
        this.ctrl.sailTrim.jibSheetDeg = lee * Math.max(8, v);
        this.cb.onDriveControlsChange(this.cloneCtrl());
      },
      formatJibEase,
    );
    this.jibSheetInput = jibBuilt.input;
    this.jibSheetValEl = jibBuilt.valEl;

    const vangBuilt = this.makeSliderWithRefs(
      'Boom Vang (Kicker)',
      0,
      100,
      2,
      Math.round((this.ctrl.sailTrim.vangFrac ?? 0.75) * 100),
      (v) => {
        this.ctrl.autoTrim = false;
        this.autoTrimInput.checked = false;
        this.ctrl.sailTrim.vangFrac = v / 100;
        this.cb.onDriveControlsChange(this.cloneCtrl());
      },
      (v) => (v < 3 ? '0% Loose' : v > 97 ? '100% Hard' : `${Math.round(v)}%`),
    );
    this.vangWrap = vangBuilt.wrap;
    this.vangInput = vangBuilt.input;
    this.vangValEl = vangBuilt.valEl;

    const jibCarBuilt = this.makeSliderWithRefs(
      'Jib Fairlead Car',
      -100,
      100,
      5,
      Math.round((this.ctrl.sailTrim.jibCarFrac ?? 0) * 100),
      (v) => {
        this.ctrl.autoTrim = false;
        this.autoTrimInput.checked = false;
        this.ctrl.sailTrim.jibCarFrac = v / 100;
        this.cb.onDriveControlsChange(this.cloneCtrl());
      },
      (v) => (Math.abs(v) < 3 ? 'Mid' : v > 0 ? `+${Math.round(v)}% Fwd` : `${Math.round(v)}% Aft`),
    );
    this.jibCarWrap = jibCarBuilt.wrap;
    this.jibCarInput = jibCarBuilt.input;
    this.jibCarValEl = jibCarBuilt.valEl;

    const reefBuilt = this.makeSliderWithRefs(
      'Sail Reefing',
      0,
      0.7,
      0.05,
      this.ctrl.sailTrim.reefFrac,
      (v) => {
        this.ctrl.sailTrim.reefFrac = v;
        this.cb.onDriveControlsChange(this.cloneCtrl());
      },
      (v) => (v < 0.02 ? 'Full Sail' : `${Math.round((1 - v) * 100)}% Area`),
    );
    this.reefInput = reefBuilt.input;
    this.reefValEl = reefBuilt.valEl;

    this.sailControlsBox.append(
      wspd.wrap,
      wdir.wrap,
      posRow,
      autoTrimLbl,
      braceOrMain.wrap,
      vangBuilt.wrap,
      jibBuilt.wrap,
      jibCarBuilt.wrap,
      reefBuilt.wrap,
    );

    // --- Towing Tank / Thrust Box ---
    this.tankControlsBox = document.createElement('div');
    this.tankControlsBox.style.display = 'flex';
    this.tankControlsBox.style.flexDirection = 'column';
    this.tankControlsBox.style.gap = '5px';

    const thrustBuilt = this.makeSliderWithRefs(
      'Forward Thrust',
      0,
      200000,
      2000,
      this.ctrl.thrustN,
      (v) => {
        this.ctrl.thrustN = v;
        this.cb.onDriveControlsChange(this.cloneCtrl());
      },
      (v) => `${(v / 1000).toFixed(1)} kN`,
    );
    this.thrustSliderWrap = thrustBuilt.wrap;
    this.thrustInput = thrustBuilt.input;
    this.thrustValEl = thrustBuilt.valEl;

    const froudeBuilt = this.makeSliderWithRefs(
      'Target Froude Number (Fr)',
      0,
      0.55,
      0.01,
      this.ctrl.targetFroude,
      (v) => {
        this.ctrl.targetFroude = v;
        this.cb.onDriveControlsChange(this.cloneCtrl());
      },
      (v) => (v < 0.01 ? '0.00 (Stop)' : `Fr ${v.toFixed(2)}`),
    );
    this.froudeSliderWrap = froudeBuilt.wrap;
    this.froudeInput = froudeBuilt.input;
    this.froudeValEl = froudeBuilt.valEl;

    const sideWindBuilt = this.makeSliderWithRefs(
      'Test Side-Wind (Leeway)',
      0,
      1,
      0.05,
      this.ctrl.sideWindFrac,
      (v) => {
        this.ctrl.sideWindFrac = v;
        this.cb.onDriveControlsChange(this.cloneCtrl());
      },
      (v) => (v < 0.01 ? 'None' : `${Math.round(v * 100)}%`),
    );
    this.sideWindInput = sideWindBuilt.input;
    this.sideWindValEl = sideWindBuilt.valEl;

    this.tankControlsBox.append(this.thrustSliderWrap, this.froudeSliderWrap, sideWindBuilt.wrap);

    // Shared 3D Rudder Control (active in ALL modes!)
    const rudderBuilt = this.makeSliderWithRefs(
      '3D Rudder Angle (A/D · Space=0°)',
      -32,
      32,
      1,
      this.ctrl.rudderDeg,
      (v) => {
        this.ctrl.rudderDeg = v;
        this.cb.onDriveControlsChange(this.cloneCtrl());
      },
      (v) => (Math.abs(v) < 0.5 ? '0° Center' : v > 0 ? `+${v.toFixed(0)}° Port` : `${v.toFixed(0)}° Stbd`),
    );
    this.rudderInput = rudderBuilt.input;
    this.rudderValEl = rudderBuilt.valEl;

    const physicsChecks = document.createElement('div');
    physicsChecks.className = 'check-grid';
    physicsChecks.append(
      this.makeCheckbox('Cloth FSI (XPBD)', true, (v) => this.cb.onClothFsiEnabledChange(v)),
      this.makeCheckbox('UVLM Free Wake', true, (v) => this.cb.onFreeWakeEnabledChange(v)),
      this.makeCheckbox('3D Hull BEM', true, (v) => this.cb.onPanelBemEnabledChange(v)),
      this.makeCheckbox('Kelvin Wake (FFT)', this.renderOpts.wakeEnabled, (v) => {
        this.renderOpts.wakeEnabled = v;
        this.cb.onWakeEnabledChange(v);
        this.cb.onRenderOptionsChange({ ...this.renderOpts });
      }),
      this.makeCheckbox('Wake Elevation', this.renderOpts.wakeHeatmap, (v) => {
        this.renderOpts.wakeHeatmap = v;
        this.cb.onRenderOptionsChange({ ...this.renderOpts });
      }),
      this.makeCheckbox('Kutta & Sail Wakes', this.renderOpts.showWakeRibbons, (v) => {
        this.renderOpts.showWakeRibbons = v;
        this.cb.onRenderOptionsChange({ ...this.renderOpts });
      }),
    );

    driveSec.append(modeRow, this.sailControlsBox, this.tankControlsBox, rudderBuilt.wrap, physicsChecks);
    left.appendChild(driveSec);
    this.syncModeUI();

    // Solver & 5-Engine Parity Check
    const solverSec = document.createElement('div');
    solverSec.className = 'section';
    solverSec.innerHTML = `<div class="section-title">Compute Backend (GPU / C++ WASM / CPU)</div>`;
    const solverRow = document.createElement('div');
    solverRow.className = 'btn-row';
    this.gpuBtn = document.createElement('button');
    this.gpuBtn.textContent = 'GPU (WGSL)';
    this.gpuBtn.className = 'active';
    this.wasmBtn = document.createElement('button');
    this.wasmBtn.textContent = 'C++ WASM';
    this.wasmBtn.disabled = true;
    this.cpuBtn = document.createElement('button');
    this.cpuBtn.textContent = 'CPU Ref';
    const activateSolverBtn = (mode: SolverMode) => {
      this.gpuBtn.classList.toggle('active', mode === 'gpu');
      this.wasmBtn.classList.toggle('active', mode === 'wasm');
      this.cpuBtn.classList.toggle('active', mode === 'cpu');
    };
    this.gpuBtn.addEventListener('click', () => {
      activateSolverBtn('gpu');
      this.cb.onSolverModeChange('gpu');
    });
    this.wasmBtn.addEventListener('click', () => {
      activateSolverBtn('wasm');
      this.cb.onSolverModeChange('wasm');
    });
    this.cpuBtn.addEventListener('click', () => {
      activateSolverBtn('cpu');
      this.cb.onSolverModeChange('cpu');
    });
    solverRow.append(this.gpuBtn, this.wasmBtn, this.cpuBtn);

    const parityBtn = document.createElement('button');
    parityBtn.textContent = 'Run 5-Solver Parity (CPU · WASM · GPU)';
    this.parityEl = document.createElement('div');
    this.parityEl.className = 'parity-box';
    this.parityEl.textContent = 'Verifies Hydro + Wake + BEM + UVLM + Cloth.';
    parityBtn.addEventListener('click', async () => {
      this.parityEl.textContent = 'Running 5-solver parity check...';
      this.parityEl.textContent = await this.cb.onRunParityCheck();
    });
    solverSec.append(solverRow, parityBtn, this.parityEl);
    left.appendChild(solverSec);

    // Visualization options
    const vizSec = document.createElement('div');
    vizSec.className = 'section';
    vizSec.innerHTML = `<div class="section-title">Hull, Sail & Water Visualization</div>`;
    const vizRow = document.createElement('div');
    vizRow.className = 'btn-row';
    const vizLabels: [HullVizMode, string][] = [
      [0, 'Natural'],
      [1, 'Hydro P'],
      [3, 'Aero+Hydro Cp'],
      [2, 'Wet+Wire'],
    ];
    for (const [mode, label] of vizLabels) {
      const b = document.createElement('button');
      b.textContent = label;
      if (mode === this.renderOpts.vizMode) b.classList.add('active');
      b.addEventListener('click', () => {
        this.vizBtns.forEach((btn) => btn.classList.remove('active'));
        b.classList.add('active');
        this.renderOpts.vizMode = mode;
        this.cb.onRenderOptionsChange({ ...this.renderOpts });
      });
      this.vizBtns.push(b);
      vizRow.appendChild(b);
    }

    const alphaWrap = this.makeSlider(
      'Water Opacity',
      0.1,
      0.95,
      0.05,
      this.renderOpts.waterAlpha,
      (v) => {
        this.renderOpts.waterAlpha = v;
        this.cb.onRenderOptionsChange({ ...this.renderOpts });
      },
      (v) => `${Math.round(v * 100)}%`,
    );

    const checks = document.createElement('div');
    checks.className = 'check-grid';
    checks.append(
      this.makeCheckbox('Wind & Force Vecs', this.renderOpts.showVectors, (v) => {
        this.renderOpts.showVectors = v;
        this.cb.onRenderOptionsChange({ ...this.renderOpts });
      }),
      this.makeCheckbox('Cargo Boxes', this.renderOpts.showMassBoxes, (v) => {
        this.renderOpts.showMassBoxes = v;
        this.cb.onRenderOptionsChange({ ...this.renderOpts });
      }),
      this.makeCheckbox('Sharp Edges', this.renderOpts.showSharpEdges, (v) => {
        this.renderOpts.showSharpEdges = v;
        this.cb.onRenderOptionsChange({ ...this.renderOpts });
      }),
    );
    vizSec.append(vizRow, alphaWrap, checks);
    left.appendChild(vizSec);

    // Sea State & Stability Tests
    const testSec = document.createElement('div');
    testSec.className = 'section';
    testSec.innerHTML = `<div class="section-title">Sea State & Controls</div>`;
    const waveSlider = this.makeSlider(
      'Ambient Ocean Swell',
      0,
      2.5,
      0.1,
      0.0,
      (v) => this.cb.onWaveScaleChange(v),
      (v) => (v <= 0.01 ? 'Calm Sea' : `${v.toFixed(1)}×`),
    );

    const simRow = document.createElement('div');
    simRow.className = 'btn-row';
    this.pauseBtn = this.makeBtn('Pause', () => {
      const paused = this.cb.onTogglePause();
      this.pauseBtn.textContent = paused ? 'Resume' : 'Pause';
      this.pauseBtn.classList.toggle('active', paused);
    });
    simRow.append(
      this.pauseBtn,
      this.makeBtn('Step', () => this.cb.onStepOnce()),
      this.makeBtn('Heel 25°', () => this.cb.onHeelTest(25)),
      this.makeBtn('Reset', () => this.cb.onResetEquilibrium()),
    );
    testSec.append(waveSlider, simRow);
    left.appendChild(testSec);

    // =========================================================================
    // RIGHT PANEL
    // =========================================================================
    const right = document.createElement('div');
    right.className = 'panel panel-right';

    const teleSec = document.createElement('div');
    teleSec.innerHTML = `<div class="section-title" style="margin-bottom:6px">Sailing, Aero & Hydro Telemetry</div>`;
    this.telemetryEl = document.createElement('div');
    this.telemetryEl.className = 'telemetry-grid';
    teleSec.appendChild(this.telemetryEl);
    right.appendChild(teleSec);

    const gzSec = document.createElement('div');
    gzSec.className = 'section';
    gzSec.innerHTML = `<div class="section-title">Static Righting Arm Curve GZ(φ)</div>`;
    this.gzCanvas = document.createElement('canvas');
    this.gzCanvas.className = 'gz-canvas';
    this.gzCanvas.width = 310;
    this.gzCanvas.height = 96;
    gzSec.appendChild(this.gzCanvas);
    right.appendChild(gzSec);

    const massSec = document.createElement('div');
    massSec.className = 'section';
    massSec.innerHTML = `<div class="section-title">Mass, Ballast, Cannons & Cargo</div>`;
    const quickRow = document.createElement('div');
    quickRow.className = 'btn-row';
    this.addDeckBtn = this.makeBtn('+ Upper-Deck Guns', () => this.cb.onAddDeckCannons());
    quickRow.append(
      this.addDeckBtn,
      this.makeBtn('Reset Load', () => this.cb.onResetMassItems()),
    );
    this.massListEl = document.createElement('div');
    this.massListEl.className = 'mass-list';
    massSec.append(quickRow, this.massListEl);
    right.appendChild(massSec);

    const hint = document.createElement('div');
    hint.className = 'hint-bar';
    hint.textContent = 'A/D or ←/→: Rudder · Space: Center Rudder · Left-drag: Orbit · Scroll: Zoom';

    this.root.append(left, right, hint);
  }

  private cloneCtrl(): DriveControlsState {
    return { ...this.ctrl, sailTrim: { ...this.ctrl.sailTrim } };
  }

  private syncModeUI(): void {
    this.sailModeBtn.classList.toggle('active', this.ctrl.mode === 'sail');
    this.thrustModeBtn.classList.toggle('active', this.ctrl.mode === 'thrust');
    this.towModeBtn.classList.toggle('active', this.ctrl.mode === 'tow');
    this.sailControlsBox.style.display = this.ctrl.mode === 'sail' ? 'flex' : 'none';
    this.tankControlsBox.style.display = this.ctrl.mode === 'sail' ? 'none' : 'flex';
    this.thrustSliderWrap.style.display = this.ctrl.mode === 'thrust' ? 'flex' : 'none';
    this.froudeSliderWrap.style.display = this.ctrl.mode === 'tow' ? 'flex' : 'none';
  }

  public syncLiveTrimAndRudder(ctrl: DriveControlsState): void {
    this.ctrl = { ...ctrl, sailTrim: { ...ctrl.sailTrim } };
    const activeEl = document.activeElement;
    if (activeEl !== this.windDirInput) {
      this.windDirInput.value = String(Math.round(((ctrl.windFromDeg % 360) + 360) % 360));
    }
    this.windDirValEl.textContent = `${Math.round(((ctrl.windFromDeg % 360) + 360) % 360)}°`;

    const leeSide = ctrl.sailTrim.camberSign < 0 ? 'Stbd' : 'Port';
    if (this.rigStyle === 'frigate') {
      const braceVal = ctrl.sailTrim.yardBraceDeg;
      if (activeEl !== this.braceOrMainInput) {
        this.braceOrMainInput.value = String(Math.round(braceVal));
      }
      this.braceOrMainValEl.textContent = `${braceVal >= 0 ? '+' : ''}${braceVal.toFixed(0)}°`;
    } else {
      const mainEase = Math.abs(ctrl.sailTrim.mainSheetDeg);
      if (activeEl !== this.braceOrMainInput) {
        this.braceOrMainInput.value = String(Math.round(mainEase));
      }
      this.braceOrMainValEl.textContent =
        mainEase < 0.5 ? '0° (Center)' : `${mainEase.toFixed(0)}° · ${leeSide}`;
    }

    const jibEase = Math.max(8, Math.abs(ctrl.sailTrim.jibSheetDeg));
    if (activeEl !== this.jibSheetInput) {
      this.jibSheetInput.value = String(Math.round(jibEase));
    }
    this.jibSheetValEl.textContent = `${jibEase.toFixed(0)}° · ${leeSide}`;

    const vangPct = Math.round((ctrl.sailTrim.vangFrac ?? 0.75) * 100);
    if (activeEl !== this.vangInput) {
      this.vangInput.value = String(vangPct);
    }
    this.vangValEl.textContent = vangPct < 3 ? '0% Loose' : vangPct > 97 ? '100% Hard' : `${vangPct}%`;

    const carPct = Math.round((ctrl.sailTrim.jibCarFrac ?? 0) * 100);
    if (activeEl !== this.jibCarInput) {
      this.jibCarInput.value = String(carPct);
    }
    this.jibCarValEl.textContent = Math.abs(carPct) < 3 ? 'Mid' : carPct > 0 ? `+${carPct}% Fwd` : `${carPct}% Aft`;

    if (activeEl !== this.rudderInput) {
      this.rudderInput.value = String(Math.round(ctrl.rudderDeg));
    }
    this.rudderValEl.textContent =
      Math.abs(ctrl.rudderDeg) < 0.5
        ? '0° Center'
        : ctrl.rudderDeg > 0
          ? `+${ctrl.rudderDeg.toFixed(0)}° Port`
          : `${ctrl.rudderDeg.toFixed(0)}° Stbd`;
  }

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

  private makeSliderWithRefs(
    label: string,
    min: number,
    max: number,
    step: number,
    value: number,
    onChange: (v: number) => void,
    format: (v: number) => string,
  ): { wrap: HTMLElement; input: HTMLInputElement; valEl: HTMLElement; labelEl: HTMLElement } {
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
    return { wrap, input, valEl, labelEl };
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

  public setVesselInfo(
    preset: VesselPreset,
    massItems: MassItem[],
    stability: StabilitySummary,
    ctrl: DriveControlsState,
    maxThrustN: number,
  ): void {
    this.presetSubtitleEl.textContent = preset.subtitle;
    this.addDeckBtn.textContent = preset.id === 'frigate' ? '+ Upper-Deck Guns' : '+ Deck Cargo';
    this.vesselBeam = preset.dimensions.beam;
    this.rigStyle = preset.rigStyle;
    this.currentStability = stability;

    this.ctrl = { ...ctrl, sailTrim: { ...ctrl.sailTrim } };

    // Configure primary sail slider label & range for square rig vs fore-and-aft rig
    if (preset.rigStyle === 'frigate') {
      this.braceOrMainLabelEl.textContent = 'Yard Brace (Square Rig)';
      this.braceOrMainInput.min = '-55';
      this.braceOrMainInput.max = '55';
    } else {
      this.braceOrMainLabelEl.textContent = 'Main Sheet (Max Boom)';
      this.braceOrMainInput.min = '0';
      this.braceOrMainInput.max = '80';
    }
    this.vangWrap.style.display = preset.rigStyle === 'sloop' ? 'block' : 'none';
    this.jibCarWrap.style.display = preset.rigStyle === 'sloop' || preset.rigStyle === 'cutter' ? 'block' : 'none';

    this.windSpdInput.value = String(ctrl.windSpeedKnots);
    this.windSpdValEl.textContent = `${ctrl.windSpeedKnots.toFixed(0)} kn`;
    this.autoTrimInput.checked = ctrl.autoTrim;
    this.reefInput.value = String(ctrl.sailTrim.reefFrac);
    this.reefValEl.textContent =
      ctrl.sailTrim.reefFrac < 0.02 ? 'Full Sail' : `${Math.round((1 - ctrl.sailTrim.reefFrac) * 100)}% Area`;

    this.thrustInput.max = String(maxThrustN);
    this.thrustInput.step = String(Math.max(100, Math.round(maxThrustN / 100)));
    this.thrustInput.value = String(ctrl.thrustN);
    this.thrustValEl.textContent = `${(ctrl.thrustN / 1000).toFixed(1)} kN`;
    this.froudeInput.value = String(ctrl.targetFroude);
    this.froudeValEl.textContent = ctrl.targetFroude < 0.01 ? '0.00 (Stop)' : `Fr ${ctrl.targetFroude.toFixed(2)}`;
    this.sideWindInput.value = String(ctrl.sideWindFrac);
    this.sideWindValEl.textContent = ctrl.sideWindFrac < 0.01 ? 'None' : `${Math.round(ctrl.sideWindFrac * 100)}%`;

    this.syncModeUI();
    this.syncLiveTrimAndRudder(ctrl);
    this.setMassItems(massItems);
    this.drawGZCurve(0);
  }

  public updateStability(stability: StabilitySummary, currentHeelDeg: number): void {
    this.currentStability = stability;
    this.drawGZCurve(currentHeelDeg);
  }

  public setMassItems(items: MassItem[]): void {
    this.currentMassItems = items.map((m) => ({
      ...m,
      position: { ...m.position },
      size: { ...m.size },
    }));
    this.renderMassList();
  }

  private renderMassList(): void {
    this.massListEl.innerHTML = '';
    const yLimit = Number((this.vesselBeam * 0.48).toFixed(1));

    for (let idx = 0; idx < this.currentMassItems.length; idx++) {
      const item = this.currentMassItems[idx];
      const card = document.createElement('div');
      card.className = `mass-card${item.enabled ? '' : ' disabled'}`;

      const header = document.createElement('div');
      header.className = 'mass-header';

      const nameLbl = document.createElement('label');
      nameLbl.className = 'mass-name';
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.checked = item.enabled;
      cb.addEventListener('change', () => {
        this.currentMassItems[idx].enabled = cb.checked;
        card.classList.toggle('disabled', !cb.checked);
        this.cb.onMassItemsChanged(this.currentMassItems);
      });
      const dot = document.createElement('span');
      dot.className = 'cat-dot';
      dot.style.background = CAT_COLORS[item.category];
      nameLbl.append(cb, dot, document.createTextNode(item.name));

      const massStr =
        item.massKg >= 1000 ? `${(item.massKg / 1000).toFixed(1)} t` : `${Math.round(item.massKg)} kg`;
      const massBadge = document.createElement('strong');
      massBadge.style.fontSize = '11px';
      massBadge.textContent = massStr;

      header.append(nameLbl, massBadge);
      card.appendChild(header);

      if (item.category !== 'hull' && item.category !== 'rig') {
        const ySlider = this.makeSlider(
          'Lateral Y (+Port / −Stbd)',
          -yLimit,
          yLimit,
          0.1,
          item.position.y,
          (v) => {
            this.currentMassItems[idx].position.y = v;
            this.cb.onMassItemsChanged(this.currentMassItems);
          },
          (v) => `${v >= 0 ? '+' : ''}${v.toFixed(1)} m`,
        );
        const maxM = Math.max(item.massKg * 2.5, 1000);
        const stepM = maxM > 20000 ? 1000 : 50;
        const mSlider = this.makeSlider(
          'Mass',
          0,
          maxM,
          stepM,
          item.massKg,
          (v) => {
            this.currentMassItems[idx].massKg = v;
            massBadge.textContent = v >= 1000 ? `${(v / 1000).toFixed(1)} t` : `${Math.round(v)} kg`;
            this.cb.onMassItemsChanged(this.currentMassItems);
          },
          (v) => (v >= 1000 ? `${(v / 1000).toFixed(1)} t` : `${Math.round(v)} kg`),
        );
        card.append(mSlider, ySlider);
      }

      this.massListEl.appendChild(card);
    }
  }

  public updateTelemetry(t: TelemetrySnapshot, massProps: MassProperties): void {
    const knots = t.speedMs * 1.943844;
    const vmgKn = t.vmgMs * 1.943844;
    const frClass = t.froude >= 0.44 ? 'danger' : t.froude >= 0.36 ? 'warn' : 'ok';
    const heelSide = Math.abs(t.heelDeg) < 0.05 ? '' : t.heelDeg > 0 ? ' Stbd' : ' Port';
    const trimDir = Math.abs(t.trimDeg) < 0.05 ? '' : t.trimDeg > 0 ? ' Dn' : ' Up';
    const gmClass = t.gmMeters < 0.05 ? 'danger' : t.gmMeters < 0.35 ? 'warn' : 'ok';
    const leewaySide = Math.abs(t.leewayDeg) < 0.1 ? '' : t.leewayDeg > 0 ? ' P' : ' S';
    const awaSide = Math.abs(t.awaDeg) < 1 ? '' : t.awaDeg > 0 ? ' P' : ' S';

    this.telemetryEl.innerHTML = `
      <div class="stat-card">
        <div class="stat-label">Speed / VMG / Fr</div>
        <div class="stat-val ${frClass}">${knots.toFixed(1)} kn · ${vmgKn.toFixed(1)} · ${t.froude.toFixed(2)}</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">Apparent Wind (AWS / AWA)</div>
        <div class="stat-val">${t.awsKnots.toFixed(1)} kn · ${Math.abs(t.awaDeg).toFixed(0)}°${awaSide}</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">Sail Drive / Heel / Sheets</div>
        <div class="stat-val">${(t.aeroDriveN / 1000).toFixed(1)} / ${(t.aeroHeelN / 1000).toFixed(1)} / ${(t.sheetTensionN / 1000).toFixed(1)} kN</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">Leeway β / Rudder δ</div>
        <div class="stat-val">${Math.abs(t.leewayDeg).toFixed(1)}°${leewaySide} · ${t.rudderDeg.toFixed(0)}°</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">Wave Rw / Viscous Rv</div>
        <div class="stat-val">${(t.waveDragN / 1000).toFixed(1)} / ${(t.viscousDragN / 1000).toFixed(1)} kN</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">3D Side Lift / Keel Sep</div>
        <div class="stat-val">${(t.panelSideLiftN / 1000).toFixed(1)} / ${(t.barKeelSepN / 1000).toFixed(1)} kN</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">Heel / Trim / GM₀</div>
        <div class="stat-val ${gmClass}">${Math.abs(t.heelDeg).toFixed(1)}°${heelSide} · ${Math.abs(t.trimDeg).toFixed(1)}°${trimDir} · ${t.gmMeters.toFixed(2)}m</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">${t.solverLabel ?? t.solverMode.toUpperCase()} (${t.clothVerts}c+${t.sailPanels}s+${t.activePanels}h) / FPS</div>
        <div class="stat-val">${t.computeMs.toFixed(1)} ms · ${Math.round(t.fps)}</div>
      </div>
    `;
    void massProps;
    this.drawGZCurve(Math.abs(t.heelDeg));
  }

  private drawGZCurve(currentHeelDeg: number): void {
    const ctx = this.gzCanvas.getContext('2d');
    if (!ctx || !this.currentStability) return;
    const w = this.gzCanvas.width;
    const h = this.gzCanvas.height;
    ctx.clearRect(0, 0, w, h);

    const padL = 30;
    const padR = 10;
    const padT = 10;
    const padB = 20;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;

    const curve = this.currentStability.curve;
    const maxDeg = curve[curve.length - 1]?.heelDeg || 160;
    let maxVal = 0.5;
    let minVal = -0.3;
    for (const s of curve) {
      if (s.gzMeters > maxVal) maxVal = s.gzMeters;
      if (s.gzMeters < minVal) minVal = s.gzMeters;
    }
    maxVal *= 1.15;
    minVal = Math.min(-0.2 * maxVal, minVal * 1.1);

    const toX = (deg: number) => padL + (deg / maxDeg) * plotW;
    const toY = (gz: number) => padT + (1 - (gz - minVal) / (maxVal - minVal)) * plotH;

    const y0 = toY(0);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padL, y0);
    ctx.lineTo(w - padR, y0);
    ctx.stroke();

    ctx.fillStyle = '#8ea6be';
    ctx.font = '9px ui-monospace, monospace';
    for (const deg of [0, 30, 60, 90, 120, 150]) {
      if (deg > maxDeg) continue;
      const x = toX(deg);
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.12)';
      ctx.beginPath();
      ctx.moveTo(x, padT);
      ctx.lineTo(x, h - padB);
      ctx.stroke();
      ctx.fillText(`${deg}°`, x - 8, h - 6);
    }
    ctx.fillText(`${maxVal.toFixed(1)}m`, 2, padT + 7);
    ctx.fillText('0', 14, y0 + 3);

    ctx.beginPath();
    for (let i = 0; i < curve.length; i++) {
      const x = toX(curve[i].heelDeg);
      const y = toY(curve[i].gzMeters);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    ctx.stroke();

    const clampedHeel = Math.min(maxDeg, Math.max(0, currentHeelDeg));
    const hx = toX(clampedHeel);
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(hx, padT);
    ctx.lineTo(hx, h - padB);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  public setWasmStatus(available: boolean, label = 'C++ WASM', active = false): void {
    this.wasmBtn.disabled = !available;
    this.wasmBtn.textContent = label;
    if (active && available) {
      this.wasmBtn.classList.add('active');
      this.gpuBtn.classList.remove('active');
      this.cpuBtn.classList.remove('active');
    }
  }
}
