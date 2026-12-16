/**
 * Interactive Glassmorphic HUD for WindSim's Global NWP Planet Demo.
 *
 * Supports a two-stage workflow:
 *   1. Planet Setup & Landmass Preview — pick Seed, Axial Tilt, Grid (C48/C64/C96),
 *      and Ocean Coverage (default 95% water) while inspecting the live 3D globe
 *      with zero atmosphere computation running.
 *   2. Atmosphere Simulation — click "Build Atmosphere & Start Simulation" to
 *      construct the 12-level WebGPU NWP solver, spin up weather systems, and explore
 *      7 overlays, customizable curved wind streamlines (density & length sliders),
 *      live zonal Trades/Westerlies/ITCZ profiling, and click-to-probe stations.
 */

import {
  GlobeRenderOptions,
  MAX_STREAMLINES,
  MIN_STREAMLINES,
  WeatherVizMode,
} from './globeRenderer';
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
  /** False when probing landmasses before the atmosphere has been built */
  hasAtmosphere: boolean;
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

export interface LandmassPreviewSummary {
  actualOceanFraction: number;
  maxVisualElevM: number;
  gridN: GridResolution;
  numCells: number;
}

export interface WeatherHudCallbacks {
  /** Called whenever Seed, Grid, or Ocean Coverage changes — updates live landmass preview */
  onPreviewConfigChange: (params: PlanetParams, res: GridResolution) => void;
  /** Called for live climate parameter tweaks (Axial Tilt, Year Length, Ocean Depth, Diurnal) */
  onParamsLiveUpdate: (params: PlanetParams) => void;
  /** Called when the user explicitly clicks "Build Atmosphere & Start Simulation" (or Rebuild) */
  onBuildAtmosphere: (params: PlanetParams, res: GridResolution) => void;
  /** Called when the user stops the simulation to return to unobstructed landmass preview */
  onReturnToPreview: () => void;
  onRenderOptionsChange: (opts: GlobeRenderOptions) => void;
  onSpeedChange: (simHoursPerSec: number) => void;
  onTogglePause: () => boolean;
  onJumpDays: (days: number) => void;
  onRunParityCheck: () => Promise<string>;
  onRunGpuProfile: () => Promise<string>;
}

interface VizModeDef {
  id: WeatherVizMode;
  label: string;
  legend: string;
  colorbar?: { gradient: string; ticks: string[] };
}

const VIZ_MODES: VizModeDef[] = [
  { id: 0, label: 'Composite', legend: 'Terrain + Clouds + Storms + Isobars' },
  { id: 1, label: '10m Wind', legend: '0 kt (Navy) → 20 kt (Teal) → 40+ kt (Orange/Magenta)' },
  {
    id: 2,
    label: 'MSLP Isobars',
    legend: 'Red: Low Pressure · Slate: 1013 hPa · Silver/White: Cold High Pressure · 4 hPa lines',
    colorbar: {
      gradient:
        'linear-gradient(90deg, #ff4d33 0%, #cc2b29 25%, #7a2e30 47.2%, #2b3340 62.5%, #8094a6 75%, #c4d6e3 87.5%, #f0f7ff 100%)',
      ticks: ['≤968', '986', '1004', '1022', '1040+ hPa'],
    },
  },
  {
    id: 3,
    label: 'CAPE & Storms',
    legend: 'CAPE (1000 J/kg lines) · Cyan ring: ≥35% Active Storm · Bright cyan: ≥65% Severe Core',
    colorbar: {
      gradient:
        'linear-gradient(90deg, #141b2c 0%, #212461 5%, #702175 15%, #c7333b 30%, #f5751a 50%, #ffc72e 75%, #fff5c7 100%)',
      ticks: ['0', '1000', '2000', '3000', '4000+ J/kg'],
    },
  },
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
  private atmosphereActive = false;

  private modeBadgeEl!: HTMLElement;
  private previewSummaryEl!: HTMLElement;
  private buildBtn!: HTMLButtonElement;
  private editLandBtn!: HTMLButtonElement;
  private clockBannerEl!: HTMLElement;
  private telemetryEl!: HTMLElement;
  private probeEl!: HTMLElement;
  private legendEl!: HTMLElement;
  private vizPreviewHintEl!: HTMLElement;
  private zonalCanvas!: HTMLCanvasElement;
  private parityOutEl!: HTMLElement;
  private pauseBtn!: HTMLButtonElement;
  private spin10Btn!: HTMLButtonElement;
  private flip45Btn!: HTMLButtonElement;
  private profileBtn!: HTMLButtonElement;
  private speedButtons: HTMLButtonElement[] = [];
  private vizButtons: HTMLButtonElement[] = [];
  private atmoLayerChecks: HTMLInputElement[] = [];
  private jumpStatusEl!: HTMLElement;

  // Planet input refs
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

  // Streamline control refs
  private streamDensitySlider!: HTMLInputElement;
  private streamDensityValEl!: HTMLElement;
  private streamLengthSlider!: HTMLInputElement;
  private streamLengthValEl!: HTMLElement;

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
    this.setAtmosphereActive(false);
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
    const oceanPct = Math.round(params.oceanFraction * 100);
    this.oceanSlider.value = String(oceanPct);
    this.oceanValEl.textContent = `${oceanPct}%`;
    this.diurnalCheck.checked = params.diurnalCycle;
  }

  public updatePreviewSummary(info: LandmassPreviewSummary): void {
    const oceanPct = (info.actualOceanFraction * 100).toFixed(1);
    const landPct = ((1 - info.actualOceanFraction) * 100).toFixed(1);
    const peakStr = info.maxVisualElevM > 1 ? `${Math.round(info.maxVisualElevM).toLocaleString()} m` : '0 m (Aquaplanet)';
    this.previewSummaryEl.innerHTML =
      `Ocean <strong>${oceanPct}%</strong> · Land <strong>${landPct}%</strong> · Peak <strong>${peakStr}</strong> · C${info.gridN} (${info.numCells.toLocaleString()} cols)`;
  }

  public setAtmosphereActive(active: boolean, paused = false): void {
    this.atmosphereActive = active;

    if (active) {
      this.modeBadgeEl.textContent = 'ATMOSPHERE LIVE';
      this.modeBadgeEl.className = 'mode-badge live';
      this.buildBtn.textContent = 'Rebuild Atmosphere';
      this.buildBtn.classList.remove('cta-glow');
      this.editLandBtn.style.display = 'inline-block';
      this.vizPreviewHintEl.style.display = 'none';
    } else {
      this.modeBadgeEl.textContent = 'LANDMASS PREVIEW';
      this.modeBadgeEl.className = 'mode-badge preview';
      this.buildBtn.textContent = 'Build Atmosphere & Start Simulation';
      this.buildBtn.classList.add('cta-glow');
      this.editLandBtn.style.display = 'none';
      this.vizPreviewHintEl.style.display = 'block';
      this.setJumpStatus('');
      this.clockBannerEl.innerHTML = `
        <div class="clock-main">Atmosphere Standby · <strong>Previewing Landmasses</strong></div>
        <div class="clock-sub">Rotate/zoom the globe, adjust Seed, Tilt, Grid &amp; Ocean Coverage, then press <strong>Build Atmosphere &amp; Start Simulation</strong>.</div>
      `;
      this.telemetryEl.innerHTML = `
        <div class="standby-note">Build the atmosphere to begin 12-level WebGPU NWP integration and live global telemetry.</div>
      `;
      this.clearZonalChart();
    }

    this.pauseBtn.disabled = !active;
    this.pauseBtn.textContent = paused ? 'Resume' : 'Pause';
    this.spin10Btn.disabled = !active;
    this.flip45Btn.disabled = !active;
    this.profileBtn.disabled = !active;
    for (const b of this.speedButtons) b.disabled = !active;
    for (const b of this.vizButtons) b.disabled = !active;
    for (const chk of this.atmoLayerChecks) chk.disabled = !active;
    this.updateStreamlineSliderState();
  }

  private updateStreamlineSliderState(): void {
    const disabled = !this.renderOpts.showStreamlines;
    this.streamDensitySlider.disabled = disabled;
    this.streamLengthSlider.disabled = disabled;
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
    if (!this.atmosphereActive) return;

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
      <div class="stat"><span>Tropics MSLP (≤30°)</span><strong>${summary.tropicsMinMslpHpa.toFixed(0)} / ${summary.tropicsMaxMslpHpa.toFixed(0)} hPa</strong></div>
      <div class="stat"><span>Tropics Peak Wind</span><strong>${summary.tropicsMaxWind10Kt.toFixed(1)} kn</strong></div>
      <div class="stat"><span>High-Lat MSLP (>30°)</span><strong>${summary.highLatMinMslpHpa.toFixed(0)} / ${summary.highLatMaxMslpHpa.toFixed(0)} hPa</strong></div>
      <div class="stat"><span>High-Lat Peak Wind</span><strong>${summary.highLatMaxWind10Kt.toFixed(1)} kn</strong></div>
      <div class="stat"><span>Global Mean T2m</span><strong>${summary.meanTemp2mC.toFixed(1)} °C</strong></div>
      <div class="stat"><span>Peak CAPE</span><strong>${summary.maxCape.toFixed(0)} J/kg</strong></div>
      <div class="stat"><span>Trades (6–26°)</span><strong class="${summary.meanTradeU10Ms < 0 ? 'good' : 'warn'}">${summary.meanTradeU10Ms.toFixed(1)} m/s</strong></div>
      <div class="stat"><span>Westerlies (36–58°)</span><strong class="${summary.meanMidLatU10Ms > 0 ? 'good' : 'warn'}">${summary.meanMidLatU10Ms >= 0 ? '+' : ''}${summary.meanMidLatU10Ms.toFixed(1)} m/s</strong></div>
      <div class="stat"><span>Mass Drift</span><strong>${massDriftRel.toExponential(1)}</strong></div>
      <div class="stat"><span>GPU Perf (C${gridN}×12)</span><strong>${fps.toFixed(0)} FPS · ${stepsPerSec.toFixed(0)} st/s</strong></div>
    `;
  }

  public updateProbe(probe: WeatherProbeData | null): void {
    if (!probe) {
      this.probeEl.innerHTML =
        '<div class="probe-hint">Click anywhere on the 3D planet to inspect elevation or drop a live weather station probe.</div>';
      return;
    }
    const latStr = `${Math.abs(probe.latDeg).toFixed(1)}°${probe.latDeg >= 0 ? 'N' : 'S'}`;
    const lonStr = `${Math.abs(probe.lonDeg).toFixed(1)}°${probe.lonDeg >= 0 ? 'E' : 'W'}`;

    if (!probe.hasAtmosphere) {
      const surfLabel = probe.isLand
        ? `Land (+${Math.max(0, probe.elevM).toFixed(0)} m)`
        : `Ocean (${Math.abs(probe.elevM).toFixed(0)} m depth)`;
      this.probeEl.innerHTML = `
        <div class="probe-hdr"><strong>${latStr}, ${lonStr}</strong> <span>${surfLabel}</span></div>
        <div class="probe-hint">Landmass preview pin. Press <strong>Build Atmosphere &amp; Start Simulation</strong> for live wind, pressure, and storm telemetry.</div>
      `;
      return;
    }

    const surfLabel = probe.isLand ? `Land (${Math.max(0, probe.elevM).toFixed(0)} m)` : 'Open Ocean';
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

  public clearZonalChart(): void {
    const canvas = this.zonalCanvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const W = canvas.width;
    const H = canvas.height;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(7, 13, 28, 0.78)';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#64748b';
    ctx.font = '11px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Zonal Trades / Westerlies / ITCZ profile awaits atmosphere', W * 0.5, H * 0.52);
    ctx.textAlign = 'start';
  }

  public drawZonalChart(profile: ZonalProfileData): void {
    if (!this.atmosphereActive) return;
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
    const initOceanPct = Math.round(this.params.oceanFraction * 100);
    const initDensityK = Math.round(this.renderOpts.streamlineCount / 1000);
    const initLength = this.renderOpts.streamlineLength.toFixed(1);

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
          position: fixed; top: 10px; bottom: 10px; width: 322px;
          display: flex; flex-direction: column; gap: 8px;
          pointer-events: none; overflow-y: auto; scrollbar-width: thin;
        }
        .hud-left { left: 10px; }
        .hud-right { right: 10px; width: 344px; }
        .card {
          pointer-events: auto;
          background: rgba(9, 15, 31, 0.80);
          backdrop-filter: blur(12px);
          border: 1px solid rgba(148, 163, 184, 0.22);
          border-radius: 11px;
          padding: 9px 11px;
          box-shadow: 0 10px 28px rgba(0, 0, 0, 0.45);
        }
        .title-row { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
        .card-hdr { display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; gap: 6px; }
        .card-hdr h2 { margin: 0; }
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
        .mode-badge {
          font-size: 9.5px; font-weight: 700; letter-spacing: 0.06em;
          padding: 2px 6px; border-radius: 999px; white-space: nowrap;
        }
        .mode-badge.preview {
          background: rgba(245, 158, 11, 0.18); color: #fbbf24;
          border: 1px solid rgba(251, 191, 36, 0.45);
        }
        .mode-badge.live {
          background: rgba(16, 185, 129, 0.18); color: #34d399;
          border: 1px solid rgba(52, 211, 153, 0.45);
        }
        .preview-summary {
          font-size: 10.5px; color: #cbd5e1;
          background: rgba(15, 23, 42, 0.65); border: 1px solid rgba(148, 163, 184, 0.18);
          border-radius: 7px; padding: 5px 8px; margin: 7px 0 8px 0;
          font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
        }
        .preview-summary strong { color: #f8fafc; }
        .clock-banner {
          background: rgba(15, 23, 42, 0.72); border: 1px solid rgba(56, 189, 248, 0.25);
          border-radius: 8px; padding: 7px 9px; margin-bottom: 8px;
        }
        .clock-main { font-size: 13px; color: #f1f5f9; }
        .clock-sub { font-size: 11px; color: #94a3b8; margin-top: 2px; line-height: 1.35; }
        .btn-row { display: flex; gap: 5px; flex-wrap: wrap; }
        button {
          background: rgba(30, 41, 59, 0.85); color: #e2e8f0;
          border: 1px solid rgba(148, 163, 184, 0.28); border-radius: 7px;
          padding: 5px 8px; font-size: 11.5px; cursor: pointer; font-weight: 500;
          transition: background 0.12s, border-color 0.12s, opacity 0.12s, transform 0.08s;
        }
        button:hover:not(:disabled) { background: rgba(51, 65, 85, 0.95); border-color: rgba(148, 163, 184, 0.55); }
        button:disabled { opacity: 0.42; cursor: not-allowed; }
        button.active {
          background: rgba(14, 116, 144, 0.78); border-color: #38bdf8; color: #f8fafc;
        }
        button.primary {
          background: rgba(2, 132, 199, 0.78); border-color: #38bdf8; color: #fff; font-weight: 600;
        }
        button.primary:hover:not(:disabled) { background: rgba(14, 165, 233, 0.9); }
        button.build-cta {
          width: 100%; padding: 8px 10px; font-size: 12.5px; font-weight: 700;
          background: linear-gradient(135deg, rgba(16, 185, 129, 0.92), rgba(2, 132, 199, 0.94));
          border: 1px solid #34d399; color: #ffffff; letter-spacing: 0.01em;
        }
        button.build-cta:hover:not(:disabled) {
          background: linear-gradient(135deg, rgba(16, 185, 129, 1.0), rgba(14, 165, 233, 1.0));
          border-color: #6ee7b7;
        }
        button.build-cta.cta-glow {
          box-shadow: 0 0 18px rgba(16, 185, 129, 0.38);
        }
        .action-stack { display: flex; gap: 6px; margin-bottom: 8px; }
        .action-stack button { flex: 1; }
        .ctrl { margin-bottom: 7px; }
        .ctrl-lbl { display: flex; justify-content: space-between; font-size: 11.5px; color: #cbd5e1; margin-bottom: 2px; }
        .ctrl-lbl strong { color: #f8fafc; font-family: ui-monospace, monospace; }
        input[type="range"] { width: 100%; accent-color: #38bdf8; cursor: pointer; }
        input[type="range"]:disabled { opacity: 0.45; cursor: not-allowed; }
        input[type="number"] {
          width: 88px; background: rgba(15, 23, 42, 0.9); color: #f8fafc;
          border: 1px solid rgba(148, 163, 184, 0.35); border-radius: 6px; padding: 3px 6px; font-size: 12px;
        }
        .divider {
          border-top: 1px solid rgba(148, 163, 184, 0.16);
          margin: 8px 0 7px 0; padding-top: 7px;
        }
        .stream-box {
          background: rgba(15, 23, 42, 0.56); border: 1px solid rgba(56, 189, 248, 0.18);
          border-radius: 8px; padding: 7px 8px 2px 8px; margin-top: 8px;
        }
        .chk-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 5px 8px; margin-top: 6px; }
        .chk { display: flex; align-items: center; gap: 6px; font-size: 11.5px; color: #cbd5e1; cursor: pointer; }
        .chk input { accent-color: #38bdf8; cursor: pointer; }
        .chk input:disabled { cursor: not-allowed; }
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
        .standby-note {
          grid-column: 1 / -1; font-size: 11.5px; color: #94a3b8;
          background: rgba(15, 23, 42, 0.55); border: 1px dashed rgba(148, 163, 184, 0.25);
          border-radius: 7px; padding: 8px 9px; line-height: 1.4;
        }
        .viz-preview-hint {
          font-size: 10.5px; color: #fbbf24; margin-bottom: 6px;
          background: rgba(245, 158, 11, 0.10); border: 1px solid rgba(251, 191, 36, 0.28);
          border-radius: 6px; padding: 4px 7px;
        }
        .legend { font-size: 10.5px; color: #94a3b8; margin-top: 6px; line-height: 1.35; }
        .legend-bar {
          height: 8px; border-radius: 4px; margin-bottom: 3px;
          border: 1px solid rgba(148, 163, 184, 0.28);
        }
        .legend-ticks {
          display: flex; justify-content: space-between;
          font-size: 9.5px; color: #cbd5e1; margin-bottom: 4px;
          font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
        }
        .zonal-canvas { width: 100%; height: 118px; border-radius: 8px; border: 1px solid rgba(148, 163, 184, 0.2); display: block; margin-top: 6px; }
        .probe-hdr { display: flex; justify-content: space-between; font-size: 11.5px; margin-bottom: 6px; color: #38bdf8; }
        .probe-hdr span { color: #94a3b8; font-size: 11px; }
        .probe-hint { font-size: 11.5px; color: #94a3b8; line-height: 1.38; }
        .parity-out {
          font-size: 10px; font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
          color: #cbd5e1; margin-top: 6px; white-space: pre; overflow-x: auto;
          line-height: 1.38; user-select: text;
        }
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
              <div class="sub">12-Level Cubed-Sphere HPE · WebGPU Compute</div>
            </div>
            <a class="nav-link" href="./index.html">Sail Sim →</a>
          </div>
        </div>

        <div class="card">
          <div class="card-hdr">
            <h2>Planet Setup &amp; Landmasses</h2>
            <span id="mode-badge" class="mode-badge preview">LANDMASS PREVIEW</span>
          </div>

          <div class="btn-row" style="align-items:center; margin-bottom:8px">
            <label style="font-size:11.5px; color:#cbd5e1">Seed:</label>
            <input id="inp-seed" type="number" value="${this.params.seed}" />
            <button id="btn-rand">Random Seed</button>
          </div>

          <div class="ctrl">
            <div class="ctrl-lbl"><span>Axial Tilt (Obliquity)</span><strong id="val-tilt">${this.params.axialTiltDeg.toFixed(1)}°</strong></div>
            <input id="sld-tilt" type="range" min="0" max="35" step="0.5" value="${this.params.axialTiltDeg}" />
          </div>

          <div class="ctrl">
            <div class="ctrl-lbl"><span>Cubed-Sphere Grid</span><strong id="res-lbl">C${this.resolution}</strong></div>
            <div id="res-btns" class="btn-row"></div>
          </div>

          <div class="ctrl">
            <div class="ctrl-lbl"><span>Ocean Coverage (Live Preview)</span><strong id="val-ocean">${initOceanPct}%</strong></div>
            <input id="sld-ocean" type="range" min="0" max="100" step="1" value="${initOceanPct}" />
            <div class="btn-row" style="margin-top:4px">
              <button id="btn-water95">95% Water</button>
              <button id="btn-aqua">100% Aqua</button>
              <button id="btn-earthlike">68% Earth</button>
              <button id="btn-pangaea">20% Dry</button>
            </div>
          </div>

          <div id="preview-summary" class="preview-summary">Generating landmass preview...</div>

          <div class="action-stack">
            <button id="btn-build-atmo" class="build-cta cta-glow">Build Atmosphere &amp; Start Simulation</button>
          </div>
          <div class="btn-row" style="margin-bottom:4px">
            <button id="btn-edit-land" style="display:none; width:100%">Stop Sim &amp; Preview Landmasses</button>
          </div>

          <div class="divider">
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

            <label class="chk">
              <input id="chk-diurnal" type="checkbox" ${this.params.diurnalCycle ? 'checked' : ''} />
              24-Hour Rotating Sun (Diurnal Land/Sea Cycle)
            </label>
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
            <button id="btn-profile">GPU Profile</button>
          </div>
          <div id="jump-status" class="jump-status"></div>
          <div id="parity-out" class="parity-out"></div>
        </div>
      </div>

      <div class="hud-col hud-right">
        <div class="card">
          <h2>Weather Visualization</h2>
          <div id="viz-preview-hint" class="viz-preview-hint">Showing unobstructed landmass preview. Build the atmosphere to enable weather overlays &amp; streamlines.</div>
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
          <div class="stream-box">
            <div class="ctrl">
              <div class="ctrl-lbl"><span>Streamline Density</span><strong id="val-stream-density">${initDensityK}k</strong></div>
              <input id="sld-stream-density" type="range" min="${MIN_STREAMLINES}" max="${MAX_STREAMLINES}" step="5000" value="${this.renderOpts.streamlineCount}" />
            </div>
            <div class="ctrl" style="margin-bottom:4px">
              <div class="ctrl-lbl"><span>Streamline Length</span><strong id="val-stream-length">${initLength}×</strong></div>
              <input id="sld-stream-length" type="range" min="0.5" max="4.0" step="0.1" value="${initLength}" />
            </div>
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

    this.modeBadgeEl = this.root.querySelector('#mode-badge')!;
    this.previewSummaryEl = this.root.querySelector('#preview-summary')!;
    this.buildBtn = this.root.querySelector('#btn-build-atmo') as HTMLButtonElement;
    this.editLandBtn = this.root.querySelector('#btn-edit-land') as HTMLButtonElement;
    this.clockBannerEl = this.root.querySelector('#clock-banner')!;
    this.telemetryEl = this.root.querySelector('#telemetry-grid')!;
    this.probeEl = this.root.querySelector('#probe-box')!;
    this.legendEl = this.root.querySelector('#viz-legend')!;
    this.vizPreviewHintEl = this.root.querySelector('#viz-preview-hint')!;
    this.zonalCanvas = this.root.querySelector('#zonal-canvas') as HTMLCanvasElement;
    this.parityOutEl = this.root.querySelector('#parity-out')!;
    this.pauseBtn = this.root.querySelector('#btn-pause') as HTMLButtonElement;
    this.spin10Btn = this.root.querySelector('#btn-spin10') as HTMLButtonElement;
    this.flip45Btn = this.root.querySelector('#btn-flip45') as HTMLButtonElement;
    this.profileBtn = this.root.querySelector('#btn-profile') as HTMLButtonElement;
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

    this.streamDensitySlider = this.root.querySelector('#sld-stream-density') as HTMLInputElement;
    this.streamDensityValEl = this.root.querySelector('#val-stream-density')!;
    this.streamLengthSlider = this.root.querySelector('#sld-stream-length') as HTMLInputElement;
    this.streamLengthValEl = this.root.querySelector('#val-stream-length')!;

    this.updateProbe(null);

    // Speed buttons
    const speedWrap = this.root.querySelector('#speed-btns')!;
    this.speedButtons = [];
    for (const sp of SPEED_PRESETS) {
      const b = document.createElement('button');
      b.textContent = sp.label;
      if (sp.hrsPerSec === this.speedHrsPerSec) b.classList.add('active');
      b.onclick = () => {
        this.speedHrsPerSec = sp.hrsPerSec;
        this.speedButtons.forEach((x) => x.classList.remove('active'));
        b.classList.add('active');
        this.cb.onSpeedChange(sp.hrsPerSec);
      };
      this.speedButtons.push(b);
      speedWrap.appendChild(b);
    }

    // Resolution buttons (immediately update landmass preview)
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
        this.cb.onPreviewConfigChange({ ...this.params }, this.resolution);
      };
      resButtons.push(b);
      resWrap.appendChild(b);
    }

    // Visualization mode buttons
    const vizWrap = this.root.querySelector('#viz-btns')!;
    this.vizButtons = [];
    const setLegend = (id: WeatherVizMode) => {
      const m = VIZ_MODES.find((v) => v.id === id);
      if (!m) {
        this.legendEl.textContent = '';
        return;
      }
      if (m.colorbar) {
        const ticksHtml = m.colorbar.ticks.map((t) => `<span>${t}</span>`).join('');
        this.legendEl.innerHTML = `
          <div class="legend-bar" style="background:${m.colorbar.gradient}"></div>
          <div class="legend-ticks">${ticksHtml}</div>
          <div>${m.legend}</div>
        `;
      } else {
        this.legendEl.textContent = m.legend;
      }
    };
    setLegend(this.renderOpts.vizMode);
    for (const vm of VIZ_MODES) {
      const b = document.createElement('button');
      b.textContent = vm.label;
      if (vm.id === this.renderOpts.vizMode) b.classList.add('active');
      b.onclick = () => {
        this.renderOpts.vizMode = vm.id;
        this.vizButtons.forEach((x) => x.classList.remove('active'));
        b.classList.add('active');
        setLegend(vm.id);
        this.cb.onRenderOptionsChange({ ...this.renderOpts });
      };
      this.vizButtons.push(b);
      vizWrap.appendChild(b);
    }

    // Layer checkboxes
    this.atmoLayerChecks = [];
    const bindChk = (id: string, key: keyof GlobeRenderOptions, atmoOnly: boolean) => {
      const el = this.root.querySelector(id) as HTMLInputElement;
      if (atmoOnly) this.atmoLayerChecks.push(el);
      el.onchange = () => {
        (this.renderOpts[key] as boolean) = el.checked;
        if (key === 'showStreamlines') {
          this.updateStreamlineSliderState();
        }
        this.cb.onRenderOptionsChange({ ...this.renderOpts });
      };
    };
    bindChk('#chk-stream', 'showStreamlines', true);
    bindChk('#chk-clouds', 'showClouds', true);
    bindChk('#chk-iso', 'showIsobars', true);
    bindChk('#chk-daynight', 'showDayNight', true);
    bindChk('#chk-storms', 'showStormGlow', true);
    bindChk('#chk-grid', 'showGraticule', false);

    // Streamline density & length sliders
    this.streamDensitySlider.oninput = () => {
      const count = parseInt(this.streamDensitySlider.value, 10);
      this.renderOpts.streamlineCount = count;
      this.streamDensityValEl.textContent = `${Math.round(count / 1000)}k`;
      this.cb.onRenderOptionsChange({ ...this.renderOpts });
    };
    this.streamLengthSlider.oninput = () => {
      const len = parseFloat(this.streamLengthSlider.value);
      this.renderOpts.streamlineLength = len;
      this.streamLengthValEl.textContent = `${len.toFixed(1)}×`;
      this.cb.onRenderOptionsChange({ ...this.renderOpts });
    };

    // Time & action buttons
    this.pauseBtn.onclick = () => {
      const paused = this.cb.onTogglePause();
      this.pauseBtn.textContent = paused ? 'Resume' : 'Pause';
    };
    this.spin10Btn.onclick = () => this.cb.onJumpDays(10);
    this.flip45Btn.onclick = () => this.cb.onJumpDays(Math.round(this.params.yearDays * 0.5));
    (this.root.querySelector('#btn-parity') as HTMLButtonElement).onclick = async () => {
      this.parityOutEl.textContent = 'Running C16 CPU vs GPU parity benchmark...';
      try {
        const res = await this.cb.onRunParityCheck();
        this.parityOutEl.textContent = res;
      } catch (err) {
        this.parityOutEl.textContent = `Parity error: ${String(err)}`;
      }
    };
    this.profileBtn.onclick = async () => {
      this.profileBtn.disabled = true;
      this.parityOutEl.textContent = `Profiling active C${this.resolution}×12 GPU passes...`;
      try {
        const res = await this.cb.onRunGpuProfile();
        this.parityOutEl.textContent = res;
      } catch (err) {
        this.parityOutEl.textContent = `Profile error: ${String(err)}`;
      } finally {
        this.profileBtn.disabled = !this.atmosphereActive;
      }
    };

    // Planet setup controls -> immediately update landmass preview
    const triggerPreviewFromSeed = () => {
      const parsed = parseInt(this.seedInput.value, 10);
      if (!Number.isFinite(parsed) || parsed < 1) return;
      this.params.seed = parsed;
      this.cb.onPreviewConfigChange({ ...this.params }, this.resolution);
    };
    this.seedInput.onchange = triggerPreviewFromSeed;
    this.seedInput.oninput = triggerPreviewFromSeed;

    (this.root.querySelector('#btn-rand') as HTMLButtonElement).onclick = () => {
      const nextSeed = Math.floor(Math.random() * 999999) + 1;
      this.params.seed = nextSeed;
      this.seedInput.value = String(nextSeed);
      this.cb.onPreviewConfigChange({ ...this.params }, this.resolution);
    };

    this.buildBtn.onclick = () => {
      const parsed = parseInt(this.seedInput.value, 10);
      this.params.seed = Number.isFinite(parsed) && parsed >= 1 ? parsed : this.params.seed;
      this.seedInput.value = String(this.params.seed);
      this.cb.onBuildAtmosphere({ ...this.params }, this.resolution);
    };

    this.editLandBtn.onclick = () => {
      this.cb.onReturnToPreview();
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
      this.cb.onPreviewConfigChange({ ...this.params }, this.resolution);
    };
    const setOceanPreset = (pct: number) => {
      this.params.oceanFraction = pct / 100.0;
      this.oceanSlider.value = String(pct);
      this.oceanValEl.textContent = `${pct}%`;
      this.cb.onPreviewConfigChange({ ...this.params }, this.resolution);
    };
    (this.root.querySelector('#btn-water95') as HTMLButtonElement).onclick = () => setOceanPreset(95);
    (this.root.querySelector('#btn-aqua') as HTMLButtonElement).onclick = () => setOceanPreset(100);
    (this.root.querySelector('#btn-earthlike') as HTMLButtonElement).onclick = () => setOceanPreset(68);
    (this.root.querySelector('#btn-pangaea') as HTMLButtonElement).onclick = () => setOceanPreset(20);

    this.diurnalCheck.onchange = () => {
      this.params.diurnalCycle = this.diurnalCheck.checked;
      this.cb.onParamsLiveUpdate({ ...this.params });
    };
  }
}
