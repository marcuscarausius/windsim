/**
 * Interactive Glassmorphic HUD for WindSim's Global NWP Planet Demo.
 * Displays planetary controls, seasonal/diurnal time controls, 7 weather overlays,
 * live global telemetry, a Canvas 2D zonal-mean Trades/Westerlies/ITCZ profile chart,
 * and a click-to-probe local weather station readout.
 */

import { GlobeRenderOptions, WeatherVizMode } from './globeRenderer';
import { GlobalDiagnosticsSummary } from './nwpCpu';
import { GridResolution, PlanetParams, computeScaledOceanDepth } from './planetConfig';

export interface ZonalProfileData {
  latDegs: Float32Array;
  u10Ms: Float32Array;
  precipMmDay: Float32Array;
  cape: Float32Array;
  declDeg: number;
  itczLatDeg: number;
}

export interface WeatherProbeData {
  latDeg: number;
  lonDeg: number;
  isLand: boolean;
  elevM: number;
  wind10Kt: number;
  windFromDeg: number;
  windCompass: string;
  gustBoostKt: number;
  mslpHpa: number;
  baroHpaHr: number;
  t2mC: number;
  tSfcC: number;
  cape: number;
  cin: number;
  stormProbPct: number;
  precipMmDay: number;
  cloudPct: number;
  localSolarHr: number;
  soilWetPct: number;
}

export interface WeatherHudCallbacks {
  onResolutionChange: (res: GridResolution) => void;
  onParamsLiveUpdate: (params: PlanetParams) => void;
  onRebuildPlanet: (params: PlanetParams) => void;
  onRandomizePlanet: () => void;
  onRenderOptionsChange: (opts: GlobeRenderOptions) => void;
  onSpeedChange: (simHoursPerSec: number) => void;
  onTogglePause: () => boolean;
  onJumpDays: (days: number) => void;
  onRunParityCheck: () => Promise<string>;
}

const VIZ_MODES: { id: WeatherVizMode; label: string; legend: string }[] = [
  { id: 0, label: 'Composite', legend: 'Terrain + Clouds + Storms + Isobars' },
  { id: 1, label: '10m Wind', legend: '0 kt (Navy) → 20 kt (Teal) → 40+ kt (Orange/Magenta)' },
  { id: 2, label: 'MSLP Isobars', legend: '972 hPa Low (Violet/Blue) ↔ 1040 hPa High (Amber/Red) · 4 hPa lines' },
  { id: 3, label: 'CAPE & Storms', legend: '0 → 2200+ J/kg CAPE (Gold/Magenta) + Cyan Thunderstorm Cores' },
  { id: 4, label: 'Precip / ITCZ', legend: '0.5 → 45+ mm/day Rain Rate (Blue → Green → Yellow → Red)' },
  { id: 5, label: 'Surface Temp', legend: '-25°C (Indigo) → 0°C (Ice) → 15°C (Green) → 40°C (Red)' },
  { id: 6, label: '500 hPa Jet', legend: 'Mid-Tropospheric Rossby Wave Jet Stream (kn)' },
];

const SPEED_PRESETS: { hrsPerSec: number; label: string }[] = [
  { hrsPerSec: 1, label: '1 hr/s' },
  { hrsPerSec: 6, label: '6 hr/s' },
  { hrsPerSec: 24, label: '1 d/s' },
  { hrsPerSec: 72, label: '3 d/s' },
  { hrsPerSec: 180, label: 'Max' },
];

export class WeatherHudController {
  private root: HTMLElement;
  private params: PlanetParams;
  private renderOpts: GlobeRenderOptions;
  private resolution: GridResolution;
  private speedHrsPerSec: number;

  private clockBannerEl!: HTMLElement;
  private telemetryEl!: HTMLElement;
  private probeEl!: HTMLElement;
  private legendEl!: HTMLElement;
  private zonalCanvas!: HTMLCanvasElement;
  private parityOutEl!: HTMLElement;
  private pauseBtn!: HTMLButtonElement;
  private jumpStatusEl!: HTMLElement;

  // Planet input refs for syncing on Randomize
  private seedInput!: HTMLInputElement;
  private tiltSlider!: HTMLInputElement;
  private tiltValEl!: HTMLElement;
  private yearSlider!: HTMLInputElement;
  private yearValEl!: HTMLElement;
  private depthSlider!: HTMLInputElement;
  private depthValEl!: HTMLElement;
  private autoDepthCheck!: HTMLInputElement;
  private oceanSlider!: HTMLInputElement;
  private oceanValEl!: HTMLElement;
  private diurnalCheck!: HTMLInputElement;

  constructor(
    root: HTMLElement,
    initialParams: PlanetParams,
    initialRes: GridResolution,
    initialRenderOpts: GlobeRenderOptions,
    initialSpeedHrs: number,
    private cb: WeatherHudCallbacks,
  ) {
    this.root = root;
    this.params = { ...initialParams };
    this.resolution = initialRes;
    this.renderOpts = { ...initialRenderOpts };
    this.speedHrsPerSec = initialSpeedHrs;
    this.buildDom();
  }

  public syncPlanetParams(params: PlanetParams): void {
    this.params = { ...params };
    this.seedInput.value = String(params.seed);
    this.tiltSlider.value = String(params.axialTiltDeg);
    this.tiltValEl.textContent = `${params.axialTiltDeg.toFixed(1)}°`;
    this.yearSlider.value = String(params.yearDays);
    this.yearValEl.textContent = `${params.yearDays} d`;
    this.depthSlider.value = params.oceanMixedLayerM.toFixed(1);
    this.depthValEl.textContent = `${params.oceanMixedLayerM.toFixed(1)} m`;
    this.depthSlider.disabled = params.autoScaleOceanDepth;
    this.autoDepthCheck.checked = params.autoScaleOceanDepth;
    this.oceanSlider.value = String(Math.round(params.oceanFraction * 100));
    this.oceanValEl.textContent = `${Math.round(params.oceanFraction * 100)}%`;
    this.diurnalCheck.checked = params.diurnalCycle;
  }

  public setJumpStatus(text: string): void {
    this.jumpStatusEl.textContent = text;
    this.jumpStatusEl.style.display = text ? 'block' : 'none';
  }

  public updateTelemetry(
    summary: GlobalDiagnosticsSummary,
    massDriftRel: number,
    fps: number,
    stepsPerSec: number,
    gridN: number,
  ): void {
    const yearFrac = summary.dayOfYear / this.params.yearDays;
    let season = 'NH Spring';
    if (yearFrac >= 0.125 && yearFrac < 0.375) season = 'NH Summer / SH Winter';
    else if (yearFrac >= 0.375 && yearFrac < 0.625) season = 'NH Autumn / SH Spring';
    else if (yearFrac >= 0.625 && yearFrac < 0.875) season = 'NH Winter / SH Summer';

    const hh = Math.floor(summary.hourOfDay).toString().padStart(2, '0');
    const mm = Math.floor((summary.hourOfDay % 1) * 60)
      .toString()
      .padStart(2, '0');
    const declSign = summary.declDeg >= 0 ? '+' : '';
    const itczSign = summary.itczLatDeg >= 0 ? 'N' : 'S';

    this.clockBannerEl.innerHTML = `
      <div class="clock-main">Day <strong>${summary.dayOfYear.toFixed(1)}</strong> / ${this.params.yearDays} &nbsp;·&nbsp; ${hh}:${mm} UTC</div>
      <div class="clock-sub">${season} &nbsp;|&nbsp; Sun Decl: <strong>${declSign}${summary.declDeg.toFixed(1)}°</strong> &nbsp;|&nbsp; ITCZ: <strong>${Math.abs(summary.itczLatDeg).toFixed(1)}°${itczSign}</strong></div>
    `;

    this.telemetryEl.innerHTML = `
      <div class="stat"><span>Min / Max MSLP</span><strong>${summary.minMslpHpa.toFixed(0)} / ${summary.maxMslpHpa.toFixed(0)} hPa</strong></div>
      <div class="stat"><span>Peak 10m Wind</span><strong>${summary.maxWind10Kt.toFixed(1)} kn</strong></div>
      <div class="stat"><span>Global Mean T2m</span><strong>${summary.meanTemp2mC.toFixed(1)} °C</strong></div>
      <div class="stat"><span>Peak CAPE</span><strong>${summary.maxCape.toFixed(0)} J/kg</strong></div>
      <div class="stat"><span>Trades (6–26°)</span><strong class="${summary.meanTradeU10Ms < 0 ? 'good' : 'warn'}">${summary.meanTradeU10Ms.toFixed(1)} m/s</strong></div>
      <div class="stat"><span>Westerlies (36–58°)</span><strong class="${summary.meanMidLatU10Ms > 0 ? 'good' : 'warn'}">${summary.meanMidLatU10Ms >= 0 ? '+' : ''}${summary.meanMidLatU10Ms.toFixed(1)} m/s</strong></div>
      <div class="stat"><span>Mass Drift</span><strong>${massDriftRel.toExponential(1)}</strong></div>
      <div class="stat"><span>GPU Perf (C${gridN}×8)</span><strong>${fps.toFixed(0)} FPS · ${stepsPerSec.toFixed(0)} st/s</strong></div>
    `;
  }

  public updateProbe(probe: WeatherProbeData | null): void {
    if (!probe) {
      this.probeEl.innerHTML =
        '<div class="probe-hint">Click anywhere on the 3D planet to drop a live weather station probe.</div>';
      return;
    }
    const latStr = `${Math.abs(probe.latDeg).toFixed(1)}°${probe.latDeg >= 0 ? 'N' : 'S'}`;
    const lonStr = `${Math.abs(probe.lonDeg).toFixed(1)}°${probe.lonDeg >= 0 ? 'E' : 'W'}`;
    const surfLabel = probe.isLand ? `Land (${probe.elevM.toFixed(0)} m)` : 'Open Ocean';
    const baroSign = probe.baroHpaHr >= 0 ? '+' : '';
    const lstH = Math.floor(probe.localSolarHr).toString().padStart(2, '0');
    const lstM = Math.floor((probe.localSolarHr % 1) * 60)
      .toString()
      .padStart(2, '0');

    this.probeEl.innerHTML = `
      <div class="probe-hdr"><strong>${latStr}, ${lonStr}</strong> <span>${surfLabel} · LST ${lstH}:${lstM}</span></div>
      <div class="stat-grid">
        <div class="stat"><span>10m Wind</span><strong>${probe.wind10Kt.toFixed(1)} kn ${probe.windCompass} (${probe.windFromDeg.toFixed(0)}°)</strong></div>
        <div class="stat"><span>Squall Gusts</span><strong>+${probe.gustBoostKt.toFixed(0)} kn</strong></div>
        <div class="stat"><span>MSLP / Trend</span><strong>${probe.mslpHpa.toFixed(1)} hPa (${baroSign}${probe.baroHpaHr.toFixed(1)}/hr)</strong></div>
        <div class="stat"><span>T2m / Surface</span><strong>${probe.t2mC.toFixed(1)}° / ${probe.tSfcC.toFixed(1)}°C</strong></div>
        <div class="stat"><span>CAPE / CIN</span><strong>${probe.cape.toFixed(0)} / ${probe.cin.toFixed(0)} J/kg</strong></div>
        <div class="stat"><span>T-Storm Index</span><strong class="${probe.stormProbPct > 35 ? 'alert' : ''}">${probe.stormProbPct.toFixed(0)}%</strong></div>
        <div class="stat"><span>Precip / Cloud</span><strong>${probe.precipMmDay.toFixed(1)} mm/d · ${probe.cloudPct.toFixed(0)}%</strong></div>
        <div class="stat"><span>Soil Wetness</span><strong>${probe.isLand ? probe.soilWetPct.toFixed(0) + '%' : 'Ocean'}</strong></div>
      </div>
    `;
  }

  public drawZonalChart(profile: ZonalProfileData): void {
    const canvas = this.zonalCanvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const W = canvas.width;
    const H = canvas.height;
    ctx.clearRect(0, 0, W, H);

    // Background
    ctx.fillStyle = 'rgba(7, 13, 28, 0.78)';
    ctx.fillRect(0, 0, W, H);

    const padL = 28;
    const padR = 10;
    const padT = 16;
    const padB = 18;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    const latToX = (lat: number) => padL + ((lat + 90) / 180) * plotW;
    const uToY = (u: number) => padT + (0.5 - Math.max(-14, Math.min(14, u)) / 28) * plotH;

    // Zero wind horizontal midline & Equator vertical line
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padL, uToY(0));
    ctx.lineTo(W - padR, uToY(0));
    for (const lat of [-60, -30, 0, 30, 60]) {
      const x = latToX(lat);
      ctx.moveTo(x, padT);
      ctx.lineTo(x, H - padB);
    }
    ctx.stroke();

    // Solar declination vertical dashed gold line
    const xSun = latToX(profile.declDeg);
    ctx.save();
    ctx.setLineDash([3, 3]);
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(xSun, padT);
    ctx.lineTo(xSun, H - padB);
    ctx.stroke();
    ctx.restore();

    // ITCZ centroid vertical solid emerald line
    const xItcz = latToX(profile.itczLatDeg);
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(xItcz, padT);
    ctx.lineTo(xItcz, H - padB);
    ctx.stroke();

    // Filled precipitation curve (bottom-anchored, showing ITCZ peak!)
    ctx.beginPath();
    const maxP = Math.max(8.0, ...Array.from(profile.precipMmDay));
    ctx.moveTo(latToX(profile.latDegs[0]), H - padB);
    for (let i = 0; i < profile.latDegs.length; i++) {
      const x = latToX(profile.latDegs[i]);
      const y = H - padB - (Math.min(maxP, profile.precipMmDay[i]) / maxP) * (plotH * 0.62);
      ctx.lineTo(x, y);
    }
    ctx.lineTo(latToX(profile.latDegs[profile.latDegs.length - 1]), H - padB);
    ctx.closePath();
    ctx.fillStyle = 'rgba(52, 211, 153, 0.24)';
    ctx.fill();

    // Zonal mean 10m wind curve u(lat) (cyan < 0 easterlies, amber > 0 westerlies)
    ctx.lineWidth = 2.0;
    for (let i = 1; i < profile.latDegs.length; i++) {
      const x0 = latToX(profile.latDegs[i - 1]);
      const y0 = uToY(profile.u10Ms[i - 1]);
      const x1 = latToX(profile.latDegs[i]);
      const y1 = uToY(profile.u10Ms[i]);
      const uAvg = 0.5 * (profile.u10Ms[i - 1] + profile.u10Ms[i]);
      ctx.strokeStyle = uAvg < 0 ? '#38bdf8' : '#fb923c';
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
    }

    // Labels
    ctx.fillStyle = '#94a3b8';
    ctx.font = '10px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText('+W', 4, padT + 8);
    ctx.fillText('0', 10, uToY(0) + 3);
    ctx.fillText('-E', 4, H - padB - 2);
    ctx.fillText('90S', padL - 4, H - 5);
    ctx.fillText('EQ', latToX(0) - 6, H - 5);
    ctx.fillText('90N', W - padR - 18, H - 5);

    ctx.fillStyle = '#cbd5e1';
    ctx.fillText('Zonal u10 (Cyan=Trades, Org=West) · Green=ITCZ Rain · Gold=Sun', padL, 11);
  }

  private buildDom(): void {
    this.root.innerHTML = `
      <style>
        * { box-sizing: border-box; }
        body {
          margin: 0; overflow: hidden; background: #040814;
          font-family: Inter, system-ui, -apple-system, Segoe UI, Roboto, sans-serif;
          color: #e2e8f0; user-select: none;
        }
        #gpu-canvas { position: fixed; inset: 0; width: 100vw; height: 100vh; display: block; cursor: grab; }
        #gpu-canvas:active { cursor: grabbing; }
        .hud-col {
          position: fixed; top: 10px; bottom: 10px; width: 316px;
          display: flex; flex-direction: column; gap: 8px;
          pointer-events: none; overflow-y: auto; scrollbar-width: thin;
        }
        .hud-left { left: 10px; }
        .hud-right { right: 10px; width: 340px; }
        .card {
          pointer-events: auto;
          background: rgba(9, 15, 31, 0.78);
          backdrop-filter: blur(12px);
          border: 1px solid rgba(148, 163, 184, 0.22);
          border-radius: 11px;
          padding: 9px 11px;
          box-shadow: 0 10px 28px rgba(0, 0, 0, 0.45);
        }
        .title-row { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
        h1 { margin: 0; font-size: 15px; font-weight: 700; letter-spacing: 0.02em; color: #f8fafc; }
        .sub { font-size: 11px; color: #94a3b8; margin-top: 2px; }
        .nav-link {
          font-size: 11px; color: #38bdf8; text-decoration: none;
          border: 1px solid rgba(56, 189, 248, 0.35); border-radius: 6px; padding: 3px 7px;
        }
        .nav-link:hover { background: rgba(56, 189, 248, 0.15); }
        h2 {
          margin: 0 0 8px 0; font-size: 11px; text-transform: uppercase;
          letter-spacing: 0.08em; color: #94a3b8; font-weight: 600;
        }
        .clock-banner {
          background: rgba(15, 23, 42, 0.72); border: 1px solid rgba(56, 189, 248, 0.25);
          border-radius: 8px; padding: 7px 9px; margin-bottom: 8px;
        }
        .clock-main { font-size: 13px; color: #f1f5f9; }
        .clock-sub { font-size: 11px; color: #94a3b8; margin-top: 2px; }
        .btn-row { display: flex; gap: 5px; flex-wrap: wrap; }
        button {
          background: rgba(30, 41, 59, 0.85); color: #e2e8f0;
          border: 1px solid rgba(148, 163, 184, 0.28); border-radius: 7px;
          padding: 5px 8px; font-size: 11.5px; cursor: pointer; font-weight: 500;
          transition: background 0.12s, border-color 0.12s;
        }
        button:hover { background: rgba(51, 65, 85, 0.95); border-color: rgba(148, 163, 184, 0.55); }
        button.active {
          background: rgba(14, 116, 144, 0.78); border-color: #38bdf8; color: #f8fafc;
        }
        button.primary {
          background: rgba(2, 132, 199, 0.78); border-color: #38bdf8; color: #fff; font-weight: 600;
        }
        button.primary:hover { background: rgba(14, 165, 233, 0.9); }
        .ctrl { margin-bottom: 7px; }
        .ctrl-lbl { display: flex; justify-content: space-between; font-size: 11.5px; color: #cbd5e1; margin-bottom: 2px; }
        .ctrl-lbl strong { color: #f8fafc; font-family: ui-monospace, monospace; }
        input[type="range"] { width: 100%; accent-color: #38bdf8; cursor: pointer; }
        input[type="number"] {
          width: 82px; background: rgba(15, 23, 42, 0.9); color: #f8fafc;
          border: 1px solid rgba(148, 163, 184, 0.35); border-radius: 6px; padding: 3px 6px; font-size: 12px;
        }
        .chk-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 5px 8px; margin-top: 6px; }
        .chk { display: flex; align-items: center; gap: 6px; font-size: 11.5px; color: #cbd5e1; cursor: pointer; }
        .chk input { accent-color: #38bdf8; cursor: pointer; }
        .stat-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
        .stat {
          background: rgba(15, 23, 42, 0.62); border: 1px solid rgba(148, 163, 184, 0.14);
          border-radius: 7px; padding: 5px 7px;
        }
        .stat span { display: block; font-size: 10px; color: #94a3b8; }
        .stat strong { font-size: 12px; color: #f1f5f9; font-family: ui-monospace, monospace; }
        .stat strong.good { color: #34d399; }
        .stat strong.warn { color: #fbbf24; }
        .stat strong.alert { color: #f472b6; }
        .legend { font-size: 10.5px; color: #94a3b8; margin-top: 6px; line-height: 1.35; }
        .zonal-canvas { width: 100%; height: 118px; border-radius: 8px; border: 1px solid rgba(148, 163, 184, 0.2); display: block; margin-top: 6px; }
        .probe-hdr { display: flex; justify-content: space-between; font-size: 11.5px; margin-bottom: 6px; color: #38bdf8; }
        .probe-hdr span { color: #94a3b8; font-size: 11px; }
        .probe-hint { font-size: 11.5px; color: #94a3b8; }
        .parity-out { font-size: 10.5px; font-family: ui-monospace, monospace; color: #cbd5e1; margin-top: 6px; white-space: pre-wrap; line-height: 1.35; }
        .jump-status {
          display: none; margin-top: 6px; font-size: 11px; color: #38bdf8;
          background: rgba(14, 116, 144, 0.22); border: 1px solid rgba(56, 189, 248, 0.35);
          border-radius: 6px; padding: 4px 7px;
        }
      </style>

      <div class="hud-col hud-left">
        <div class="card">
          <div class="title-row">
            <div>
              <h1>WindSim Global NWP</h1>
              <div class="sub">8-Level Cubed-Sphere HPE · WebGPU Compute</div>
            </div>
            <a class="nav-link" href="./index.html">Sail Sim →</a>
          </div>
        </div>

        <div class="card">
          <h2>Time &amp; Seasonal Controls</h2>
          <div id="clock-banner" class="clock-banner"></div>
          <div class="btn-row" style="margin-bottom:6px">
            <button id="btn-pause" class="primary">Pause</button>
            <span id="speed-btns" class="btn-row"></span>
          </div>
          <div class="btn-row">
            <button id="btn-spin10">Spin Up +10d</button>
            <button id="btn-flip45">Flip Season +45d</button>
            <button id="btn-parity">CPU vs GPU Parity</button>
          </div>
          <div id="jump-status" class="jump-status"></div>
          <div id="parity-out" class="parity-out"></div>
        </div>

        <div class="card">
          <h2>Procedural Planet Parameters</h2>
          <div class="btn-row" style="align-items:center; margin-bottom:8px">
            <label style="font-size:11.5px; color:#cbd5e1">Seed:</label>
            <input id="inp-seed" type="number" value="${this.params.seed}" />
            <button id="btn-rand" class="primary">Randomize Planet</button>
            <button id="btn-rebuild">Rebuild</button>
          </div>

          <div class="ctrl">
            <div class="ctrl-lbl"><span>Cubed-Sphere Grid</span><strong id="res-lbl">C${this.resolution}</strong></div>
            <div id="res-btns" class="btn-row"></div>
          </div>

          <div class="ctrl">
            <div class="ctrl-lbl"><span>Axial Tilt (Obliquity)</span><strong id="val-tilt">${this.params.axialTiltDeg.toFixed(1)}°</strong></div>
            <input id="sld-tilt" type="range" min="0" max="35" step="0.5" value="${this.params.axialTiltDeg}" />
          </div>

          <div class="ctrl">
            <div class="ctrl-lbl"><span>Orbital Year Length</span><strong id="val-year">${this.params.yearDays} d</strong></div>
            <input id="sld-year" type="range" min="30" max="365" step="5" value="${this.params.yearDays}" />
          </div>

          <div class="ctrl">
            <div class="ctrl-lbl"><span>Ocean Mixed-Layer Depth</span><strong id="val-depth">${this.params.oceanMixedLayerM.toFixed(1)} m</strong></div>
            <input id="sld-depth" type="range" min="3" max="60" step="0.5" value="${this.params.oceanMixedLayerM.toFixed(1)}" ${this.params.autoScaleOceanDepth ? 'disabled' : ''} />
            <label class="chk" style="margin-top:3px">
              <input id="chk-autodepth" type="checkbox" ${this.params.autoScaleOceanDepth ? 'checked' : ''} />
              Auto-scale ocean depth for Earth-like ITCZ swing
            </label>
          </div>

          <div class="ctrl">
            <div class="ctrl-lbl"><span>Ocean Coverage (on Rebuild)</span><strong id="val-ocean">${Math.round(this.params.oceanFraction * 100)}%</strong></div>
            <input id="sld-ocean" type="range" min="0" max="100" step="2" value="${Math.round(this.params.oceanFraction * 100)}" />
            <div class="btn-row" style="margin-top:4px">
              <button id="btn-aqua">100% Aquaplanet</button>
              <button id="btn-earthlike">68% Earth-like</button>
              <button id="btn-pangaea">20% Dry World</button>
            </div>
          </div>

          <label class="chk">
            <input id="chk-diurnal" type="checkbox" ${this.params.diurnalCycle ? 'checked' : ''} />
            24-Hour Rotating Sun (Diurnal Land/Sea Cycle)
          </label>
        </div>
      </div>

      <div class="hud-col hud-right">
        <div class="card">
          <h2>Weather Visualization</h2>
          <div id="viz-btns" class="btn-row"></div>
          <div id="viz-legend" class="legend"></div>
          <div class="chk-grid">
            <label class="chk"><input id="chk-stream" type="checkbox" ${this.renderOpts.showStreamlines ? 'checked' : ''} />Wind Streamlines</label>
            <label class="chk"><input id="chk-clouds" type="checkbox" ${this.renderOpts.showClouds ? 'checked' : ''} />Clouds</label>
            <label class="chk"><input id="chk-iso" type="checkbox" ${this.renderOpts.showIsobars ? 'checked' : ''} />Isobars (4 hPa)</label>
            <label class="chk"><input id="chk-daynight" type="checkbox" ${this.renderOpts.showDayNight ? 'checked' : ''} />24h Day / Night</label>
            <label class="chk"><input id="chk-storms" type="checkbox" ${this.renderOpts.showStormGlow ? 'checked' : ''} />Storm / CAPE Glow</label>
            <label class="chk"><input id="chk-grid" type="checkbox" ${this.renderOpts.showGraticule ? 'checked' : ''} />Lat / Tropics Grid</label>
          </div>
        </div>

        <div class="card">
          <h2>Global Atmospheric Telemetry</h2>
          <div id="telemetry-grid" class="stat-grid"></div>
          <canvas id="zonal-canvas" class="zonal-canvas" width="316" height="118"></canvas>
        </div>

        <div class="card">
          <h2>Weather Station Probe (Click Globe)</h2>
          <div id="probe-box"></div>
        </div>
      </div>
    `;

    this.clockBannerEl = this.root.querySelector('#clock-banner')!;
    this.telemetryEl = this.root.querySelector('#telemetry-grid')!;
    this.probeEl = this.root.querySelector('#probe-box')!;
    this.legendEl = this.root.querySelector('#viz-legend')!;
    this.zonalCanvas = this.root.querySelector('#zonal-canvas') as HTMLCanvasElement;
    this.parityOutEl = this.root.querySelector('#parity-out')!;
    this.pauseBtn = this.root.querySelector('#btn-pause') as HTMLButtonElement;
    this.jumpStatusEl = this.root.querySelector('#jump-status')!;

    this.seedInput = this.root.querySelector('#inp-seed') as HTMLInputElement;
    this.tiltSlider = this.root.querySelector('#sld-tilt') as HTMLInputElement;
    this.tiltValEl = this.root.querySelector('#val-tilt')!;
    this.yearSlider = this.root.querySelector('#sld-year') as HTMLInputElement;
    this.yearValEl = this.root.querySelector('#val-year')!;
    this.depthSlider = this.root.querySelector('#sld-depth') as HTMLInputElement;
    this.depthValEl = this.root.querySelector('#val-depth')!;
    this.autoDepthCheck = this.root.querySelector('#chk-autodepth') as HTMLInputElement;
    this.oceanSlider = this.root.querySelector('#sld-ocean') as HTMLInputElement;
    this.oceanValEl = this.root.querySelector('#val-ocean')!;
    this.diurnalCheck = this.root.querySelector('#chk-diurnal') as HTMLInputElement;

    this.updateProbe(null);

    // Speed buttons
    const speedWrap = this.root.querySelector('#speed-btns')!;
    const speedButtons: HTMLButtonElement[] = [];
    for (const sp of SPEED_PRESETS) {
      const b = document.createElement('button');
      b.textContent = sp.label;
      if (sp.hrsPerSec === this.speedHrsPerSec) b.classList.add('active');
      b.onclick = () => {
        this.speedHrsPerSec = sp.hrsPerSec;
        speedButtons.forEach((x) => x.classList.remove('active'));
        b.classList.add('active');
        this.cb.onSpeedChange(sp.hrsPerSec);
      };
      speedButtons.push(b);
      speedWrap.appendChild(b);
    }

    // Resolution buttons
    const resWrap = this.root.querySelector('#res-btns')!;
    const resLbl = this.root.querySelector('#res-lbl')!;
    const resChoices: { n: GridResolution; lbl: string }[] = [
      { n: 48, lbl: 'C48 (~190km)' },
      { n: 64, lbl: 'C64 (~144km)' },
      { n: 96, lbl: 'C96 (~96km)' },
    ];
    const resButtons: HTMLButtonElement[] = [];
    for (const rc of resChoices) {
      const b = document.createElement('button');
      b.textContent = rc.lbl;
      if (rc.n === this.resolution) b.classList.add('active');
      b.onclick = () => {
        this.resolution = rc.n;
        resLbl.textContent = `C${rc.n}`;
        resButtons.forEach((x) => x.classList.remove('active'));
        b.classList.add('active');
        this.cb.onResolutionChange(rc.n);
      };
      resButtons.push(b);
      resWrap.appendChild(b);
    }

    // Visualization mode buttons
    const vizWrap = this.root.querySelector('#viz-btns')!;
    const vizButtons: HTMLButtonElement[] = [];
    const setLegend = (id: WeatherVizMode) => {
      const m = VIZ_MODES.find((v) => v.id === id);
      this.legendEl.textContent = m ? m.legend : '';
    };
    setLegend(this.renderOpts.vizMode);
    for (const vm of VIZ_MODES) {
      const b = document.createElement('button');
      b.textContent = vm.label;
      if (vm.id === this.renderOpts.vizMode) b.classList.add('active');
      b.onclick = () => {
        this.renderOpts.vizMode = vm.id;
        vizButtons.forEach((x) => x.classList.remove('active'));
        b.classList.add('active');
        setLegend(vm.id);
        this.cb.onRenderOptionsChange({ ...this.renderOpts });
      };
      vizButtons.push(b);
      vizWrap.appendChild(b);
    }

    // Layer checkboxes
    const bindChk = (id: string, key: keyof GlobeRenderOptions) => {
      const el = this.root.querySelector(id) as HTMLInputElement;
      el.onchange = () => {
        (this.renderOpts[key] as boolean) = el.checked;
        this.cb.onRenderOptionsChange({ ...this.renderOpts });
      };
    };
    bindChk('#chk-stream', 'showStreamlines');
    bindChk('#chk-clouds', 'showClouds');
    bindChk('#chk-iso', 'showIsobars');
    bindChk('#chk-daynight', 'showDayNight');
    bindChk('#chk-storms', 'showStormGlow');
    bindChk('#chk-grid', 'showGraticule');

    // Time & action buttons
    this.pauseBtn.onclick = () => {
      const paused = this.cb.onTogglePause();
      this.pauseBtn.textContent = paused ? 'Resume' : 'Pause';
    };
    (this.root.querySelector('#btn-spin10') as HTMLButtonElement).onclick = () =>
      this.cb.onJumpDays(10);
    (this.root.querySelector('#btn-flip45') as HTMLButtonElement).onclick = () =>
      this.cb.onJumpDays(Math.round(this.params.yearDays * 0.5));
    (this.root.querySelector('#btn-parity') as HTMLButtonElement).onclick = async () => {
      this.parityOutEl.textContent = 'Running C16 CPU vs GPU parity benchmark...';
      try {
        const res = await this.cb.onRunParityCheck();
        this.parityOutEl.textContent = res;
      } catch (err) {
        this.parityOutEl.textContent = `Parity error: ${String(err)}`;
      }
    };

    // Planet parameter controls
    (this.root.querySelector('#btn-rand') as HTMLButtonElement).onclick = () =>
      this.cb.onRandomizePlanet();
    (this.root.querySelector('#btn-rebuild') as HTMLButtonElement).onclick = () => {
      this.params.seed = Math.max(1, parseInt(this.seedInput.value, 10) || 1);
      this.cb.onRebuildPlanet({ ...this.params });
    };

    this.tiltSlider.oninput = () => {
      this.params.axialTiltDeg = parseFloat(this.tiltSlider.value);
      this.tiltValEl.textContent = `${this.params.axialTiltDeg.toFixed(1)}°`;
      this.cb.onParamsLiveUpdate({ ...this.params });
    };
    this.yearSlider.oninput = () => {
      this.params.yearDays = parseInt(this.yearSlider.value, 10);
      this.yearValEl.textContent = `${this.params.yearDays} d`;
      if (this.params.autoScaleOceanDepth) {
        this.params.oceanMixedLayerM = computeScaledOceanDepth(this.params.yearDays);
        this.depthSlider.value = this.params.oceanMixedLayerM.toFixed(1);
        this.depthValEl.textContent = `${this.params.oceanMixedLayerM.toFixed(1)} m`;
      }
      this.cb.onParamsLiveUpdate({ ...this.params });
    };
    this.depthSlider.oninput = () => {
      this.params.oceanMixedLayerM = parseFloat(this.depthSlider.value);
      this.depthValEl.textContent = `${this.params.oceanMixedLayerM.toFixed(1)} m`;
      this.cb.onParamsLiveUpdate({ ...this.params });
    };
    this.autoDepthCheck.onchange = () => {
      this.params.autoScaleOceanDepth = this.autoDepthCheck.checked;
      this.depthSlider.disabled = this.params.autoScaleOceanDepth;
      if (this.params.autoScaleOceanDepth) {
        this.params.oceanMixedLayerM = computeScaledOceanDepth(this.params.yearDays);
        this.depthSlider.value = this.params.oceanMixedLayerM.toFixed(1);
        this.depthValEl.textContent = `${this.params.oceanMixedLayerM.toFixed(1)} m`;
      }
      this.cb.onParamsLiveUpdate({ ...this.params });
    };
    this.oceanSlider.oninput = () => {
      const pct = parseInt(this.oceanSlider.value, 10);
      this.params.oceanFraction = pct / 100.0;
      this.oceanValEl.textContent = `${pct}%`;
    };
    const setOceanPreset = (pct: number) => {
      this.params.oceanFraction = pct / 100.0;
      this.oceanSlider.value = String(pct);
      this.oceanValEl.textContent = `${pct}%`;
      this.params.seed = Math.max(1, parseInt(this.seedInput.value, 10) || 1);
      this.cb.onRebuildPlanet({ ...this.params });
    };
    (this.root.querySelector('#btn-aqua') as HTMLButtonElement).onclick = () => setOceanPreset(100);
    (this.root.querySelector('#btn-earthlike') as HTMLButtonElement).onclick = () => setOceanPreset(68);
    (this.root.querySelector('#btn-pangaea') as HTMLButtonElement).onclick = () => setOceanPreset(20);
    this.diurnalCheck.onchange = () => {
      this.params.diurnalCycle = this.diurnalCheck.checked;
      this.cb.onParamsLiveUpdate({ ...this.params });
    };
  }
}
