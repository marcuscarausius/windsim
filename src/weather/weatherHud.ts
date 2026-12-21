/**
 * Two-Mode Interactive Glassmorphic HUD for WindSim's Global NWP Planet Simulator.
 *
 * Modeled after WindSim Shipyard's Design ↔ Sea Trials workbench:
 *   1. Planet Builder Mode (initial mode) — full landmass & tectonic workbench
 *      (world presets, seed, ocean coverage, tectonic plates, continent count,
 *      global spread uniformity, coastline roughness, mountain relief, ocean
 *      island density, volcanic island arcs, island scale) plus live Planet
 *      Geography Inspector (continents/islands counts, spread score, hemisphere
 *      balance, latitude land profile) and click-to-probe elevation.
 *   2. Simulation Mode — clean, focused live 12-level WebGPU weather workbench
 *      showing Time & Seasonal controls, essential planet/climate config
 *      (grid size, axial tilt, year length, ocean depth, diurnal cycle), 7 data
 *      overlays + customizable wind streamlines, live global telemetry & zonal
 *      ITCZ/wind chart, diagnostics, and click-to-probe weather stations.
 */

import {
  GlobeRenderOptions,
  MAX_STREAMLINES,
  MIN_STREAMLINES,
  WIND_LEVEL_DEFS,
  WeatherVizMode,
} from './globeRenderer';
import { GlobalDiagnosticsSummary } from './nwpCpu';
import {
  GridResolution,
  PLANET_LANDMASS_PRESETS,
  PlanetParams,
  computeScaledOceanDepth,
} from './planetConfig';
import { RemoteControlCommand, RemoteServerRole, RemoteServerStatus } from './remoteWeatherClient';

export type WeatherAppMode = 'builder' | 'simulation';
export type SetupSourceTab = 'new' | 'checkpoint' | 'server';
export type WeatherBackend = 'gpu' | 'wasm' | 'cpu';

export interface CheckpointPreviewInfo {
  filename: string;
  byteLength: number;
  gridN: number;
  seed: number;
  simTimeSec: number;
  stepCount: number;
  oceanFraction: number;
  axialTiltDeg: number;
  yearDays: number;
  diurnalCycle: boolean;
  enablePhysics: boolean;
}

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
  /** False when probing landmasses in Planet Builder mode */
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
  meanDxKm: number;
  continentCountActual: number;
  islandCountActual: number;
  landmassCount: number;
  landSpreadScore: number;
  northLandFraction: number;
  latLandBins: Float32Array;
}

export interface WeatherHudCallbacks {
  /** Called whenever landmass/seed/grid config changes in Planet Builder — updates live preview */
  onPreviewConfigChange: (params: PlanetParams, res: GridResolution) => void;
  /** Called for live climate parameter tweaks (Axial Tilt, Year Length, Ocean Depth, Diurnal) */
  onParamsLiveUpdate: (params: PlanetParams) => void;
  /** Called when launching Simulation Mode or rebuilding atmosphere on a new grid resolution */
  onBuildAtmosphere: (params: PlanetParams, res: GridResolution) => void;
  /** Called when switching from Simulation Mode back to Planet Builder Mode */
  onReturnToPreview: () => void;
  onRenderOptionsChange: (opts: GlobeRenderOptions) => void;
  onSpeedChange: (simHoursPerSec: number) => void;
  onTogglePause: () => boolean;
  onJumpDays: (days: number) => void;
  onBackendChange: (backend: WeatherBackend) => void;
  onRunParityCheck: () => Promise<string>;
  onRunGpuProfile: () => Promise<string>;
  onExportCheckpoint: () => Promise<string>;
  onImportCheckpoint: (bytes: Uint8Array, filename: string) => Promise<string>;
  onPreviewCheckpoint: (bytes: Uint8Array, filename: string) => CheckpointPreviewInfo;
  onClearCheckpointPreview: () => void;
  onResumeCheckpoint: (bytes: Uint8Array, backend: WeatherBackend) => Promise<string>;
  onProbeServer: (url: string, token: string) => Promise<{ status: RemoteServerStatus; latencyMs: number }>;
  onServerConnectToggle: (url: string, token: string) => Promise<boolean>;
  onServerPushLocal: (url: string, token: string) => Promise<string>;
  onServerPullToLocal: (url: string, token: string) => Promise<string>;
  onServerControl: (cmd: RemoteControlCommand) => Promise<void>;
}

interface VizModeDef {
  id: WeatherVizMode;
  label: string;
  legend: string;
  colorbar?: { gradient: string; ticks: string[] };
}

const VIZ_MODES: VizModeDef[] = [
  {
    id: 0,
    label: 'Composite',
    legend: 'Terrain + Clouds + Precipitation (0.4→45+ mm/d: Blue→Green→Yellow→Red) + Isobars',
  },
  {
    id: 1,
    label: 'Wind',
    legend: 'Wind Speed & Streamlines at selected vertical layer',
  },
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
  { id: 4, label: 'Surface Temp', legend: '-25°C (Indigo) → 0°C (Ice) → 15°C (Green) → 40°C (Red)' },
];

const SPEED_PRESETS: { hrsPerSec: number; label: string }[] = [
  { hrsPerSec: 1, label: '1 hr/s' },
  { hrsPerSec: 6, label: '6 hr/s' },
  { hrsPerSec: 24, label: '1 d/s' },
  { hrsPerSec: 72, label: '3 d/s' },
  { hrsPerSec: 180, label: 'Max' },
];

const GRID_CHOICES: { n: GridResolution; shortLbl: string; fullLbl: string }[] = [
  { n: 48, shortLbl: 'C48', fullLbl: 'C48 (~190km)' },
  { n: 64, shortLbl: 'C64', fullLbl: 'C64 (~144km)' },
  { n: 96, shortLbl: 'C96', fullLbl: 'C96 (~96km)' },
];

function spreadQualitativeLabel(spread: number): string {
  if (spread <= 0.18) return 'Pangaea';
  if (spread <= 0.42) return 'Clustered';
  if (spread <= 0.65) return 'Moderate';
  if (spread <= 0.86) return 'Balanced';
  return 'Uniform';
}

export class WeatherHudController {
  private root: HTMLElement;
  private params: PlanetParams;
  private renderOpts: GlobeRenderOptions;
  private resolution: GridResolution;
  private speedHrsPerSec: number;
  private mode: WeatherAppMode = 'builder';
  private setupTab: SetupSourceTab = 'new';
  private stagedCheckpointBytes: Uint8Array | null = null;
  private stagedCheckpointInfo: CheckpointPreviewInfo | null = null;
  private activeBackend: WeatherBackend = 'gpu';
  private activeBackendLabel = 'GPU (WGSL)';
  private activePresetId: string | null = 'ocean95';
  private lastPreviewSummary: LandmassPreviewSummary | null = null;

  // Top bar elements
  private topSeedChipEl!: HTMLElement;
  private topModePillEl!: HTMLElement;
  private topSwitchBtn!: HTMLButtonElement;
  private hintBarEl!: HTMLElement;

  // Mode view containers
  private builderViewEl!: HTMLElement;
  private simViewEl!: HTMLElement;

  // Planet Builder refs
  private presetButtons = new Map<string, HTMLButtonElement>();
  private presetHintEl!: HTMLElement;
  private seedInput!: HTMLInputElement;
  private oceanSlider!: HTMLInputElement;
  private oceanValEl!: HTMLElement;
  private platesSlider!: HTMLInputElement;
  private platesValEl!: HTMLElement;
  private continentsSlider!: HTMLInputElement;
  private continentsValEl!: HTMLElement;
  private spreadSlider!: HTMLInputElement;
  private spreadValEl!: HTMLElement;
  private roughSlider!: HTMLInputElement;
  private roughValEl!: HTMLElement;
  private mountainSlider!: HTMLInputElement;
  private mountainValEl!: HTMLElement;
  private islandDensitySlider!: HTMLInputElement;
  private islandDensityValEl!: HTMLElement;
  private islandArcSlider!: HTMLInputElement;
  private islandArcValEl!: HTMLElement;
  private islandScaleSlider!: HTMLInputElement;
  private islandScaleValEl!: HTMLElement;

  private builderResLblEl!: HTMLElement;
  private builderResButtons: { n: GridResolution; el: HTMLButtonElement }[] = [];
  private builderGeoGridEl!: HTMLElement;
  private latLandCanvas!: HTMLCanvasElement;
  private builderTiltSlider!: HTMLInputElement;
  private builderTiltValEl!: HTMLElement;
  private builderYearSlider!: HTMLInputElement;
  private builderYearValEl!: HTMLElement;
  private builderDepthSlider!: HTMLInputElement;
  private builderDepthValEl!: HTMLElement;
  private builderAutoDepthCheck!: HTMLInputElement;
  private builderDiurnalCheck!: HTMLInputElement;
  private builderGridCheck!: HTMLInputElement;
  private builderProbeEl!: HTMLElement;

  // Simulation Mode refs
  private clockBannerEl!: HTMLElement;
  private pauseBtn!: HTMLButtonElement;
  private speedButtons: HTMLButtonElement[] = [];
  private jumpStatusEl!: HTMLElement;
  private simPlanetBadgeEl!: HTMLElement;
  private simBackendLblEl!: HTMLElement;
  private simBackendButtons: { id: WeatherBackend; el: HTMLButtonElement }[] = [];
  private simResLblEl!: HTMLElement;
  private simResButtons: { n: GridResolution; el: HTMLButtonElement }[] = [];
  private simTiltSlider!: HTMLInputElement;
  private simTiltValEl!: HTMLElement;
  private simYearSlider!: HTMLInputElement;
  private simYearValEl!: HTMLElement;
  private simDepthSlider!: HTMLInputElement;
  private simDepthValEl!: HTMLElement;
  private simAutoDepthCheck!: HTMLInputElement;
  private simDiurnalCheck!: HTMLInputElement;
  private parityOutEl!: HTMLElement;
  private profileBtn!: HTMLButtonElement;
  private ckptFileInput!: HTMLInputElement;
  private ckptStatusEl!: HTMLElement;
  private exportCkptBtn!: HTMLButtonElement;
  private importCkptBtn!: HTMLButtonElement;
  // 3-tab Setup workbench refs
  private setupTabBtns: { id: SetupSourceTab; el: HTMLButtonElement }[] = [];
  private setupLeftNewEl!: HTMLElement;
  private setupLeftCkptEl!: HTMLElement;
  private setupLeftServerEl!: HTMLElement;
  private setupRightGeoEl!: HTMLElement;
  private setupRightClimateEl!: HTMLElement;
  private setupRightCkptEl!: HTMLElement;
  private setupRightServerEl!: HTMLElement;
  private setupRightProbeEl!: HTMLElement;
  private ckptDropzoneEl!: HTMLElement;
  private setupCkptFileInput!: HTMLInputElement;
  private setupCkptBackendBtns: { id: WeatherBackend; el: HTMLButtonElement }[] = [];
  private setupResumeCkptBtn!: HTMLButtonElement;
  private setupCkptStatusEl!: HTMLElement;
  private setupCkptSummaryEl!: HTMLElement;
  private setupServerUrlInput!: HTMLInputElement;
  private setupServerTokenInput!: HTMLInputElement;
  private setupProbeServerBtn!: HTMLButtonElement;
  private setupConnectServerBtn!: HTMLButtonElement;
  private setupServerStatusEl!: HTMLElement;
  private setupServerPreviewEl!: HTMLElement;
  // Simulation-mode server monitor refs
  private serverUrlInput!: HTMLInputElement;
  private serverTokenInput!: HTMLInputElement;
  private serverConnectBtn!: HTMLButtonElement;
  private serverPushBtn!: HTMLButtonElement;
  private serverPullBtn!: HTMLButtonElement;
  private serverControlsRowEl!: HTMLElement;
  private serverPauseBtn!: HTMLButtonElement;
  private serverStepBtn!: HTMLButtonElement;
  private serverSpeedBtns: { rt: number; el: HTMLButtonElement }[] = [];
  private serverConnected = false;
  private serverPaused = false;
  private serverRole: RemoteServerRole = 'admin';

  private vizButtons: HTMLButtonElement[] = [];
  private legendEl!: HTMLElement;
  private windLevelBoxEl!: HTMLElement;
  private windLevelSlider!: HTMLInputElement;
  private windLevelValEl!: HTMLElement;
  private simCloudsCheck!: HTMLInputElement;
  private simIsoCheck!: HTMLInputElement;
  private simPrecipCheck!: HTMLInputElement;
  private simGridCheck!: HTMLInputElement;
  private streamDensitySlider!: HTMLInputElement;
  private streamDensityValEl!: HTMLElement;
  private streamLengthSlider!: HTMLInputElement;
  private streamLengthValEl!: HTMLElement;
  private telemetryEl!: HTMLElement;
  private zonalCanvas!: HTMLCanvasElement;
  private simProbeEl!: HTMLElement;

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
    this.activePresetId = this.detectMatchingPreset(this.params);
    this.buildDom();
    this.syncPlanetParams(this.params);
    this.setAtmosphereActive(false);
  }

  private detectMatchingPreset(p: PlanetParams): string | null {
    for (const preset of PLANET_LANDMASS_PRESETS) {
      const f = preset.fields;
      if (
        Math.abs(p.oceanFraction - f.oceanFraction) < 0.005 &&
        p.numPlates === f.numPlates &&
        p.continentCount === f.continentCount &&
        Math.abs(p.continentSpread - f.continentSpread) < 0.01 &&
        Math.abs(p.coastRoughness - f.coastRoughness) < 0.01 &&
        Math.abs(p.maxMountainM - f.maxMountainM) < 10 &&
        Math.abs(p.islandDensity - f.islandDensity) < 0.01 &&
        Math.abs(p.islandArcStrength - f.islandArcStrength) < 0.01 &&
        Math.abs(p.islandScale - f.islandScale) < 0.02
      ) {
        return preset.id;
      }
    }
    return null;
  }

  private refreshPresetButtons(): void {
    this.activePresetId = this.detectMatchingPreset(this.params);
    let hint = 'Custom landmass configuration';
    for (const preset of PLANET_LANDMASS_PRESETS) {
      const btn = this.presetButtons.get(preset.id);
      if (btn) btn.classList.toggle('active', preset.id === this.activePresetId);
      if (preset.id === this.activePresetId) hint = preset.summary;
    }
    if (this.presetHintEl) this.presetHintEl.textContent = hint;
  }

  private refreshResolutionButtons(): void {
    this.builderResLblEl.textContent = `C${this.resolution}`;
    this.simResLblEl.textContent = `C${this.resolution}`;
    for (const item of this.builderResButtons) {
      item.el.classList.toggle('active', item.n === this.resolution);
    }
    for (const item of this.simResButtons) {
      item.el.classList.toggle('active', item.n === this.resolution);
    }
  }

  public syncPlanetParams(params: PlanetParams): void {
    this.params = { ...params };
    // Clamp continentCount to valid plate limit
    const maxCont = Math.max(1, Math.min(10, this.params.numPlates - 1));
    if (this.params.continentCount > maxCont) {
      this.params.continentCount = maxCont;
    }

    // Builder landmass controls
    this.seedInput.value = String(this.params.seed);
    const oceanPct = Math.round(this.params.oceanFraction * 100);
    this.oceanSlider.value = String(oceanPct);
    this.oceanValEl.textContent = `${oceanPct}%`;

    this.platesSlider.value = String(this.params.numPlates);
    this.platesValEl.textContent = `${this.params.numPlates}`;

    this.continentsSlider.max = String(maxCont);
    this.continentsSlider.value = String(this.params.continentCount);
    this.continentsValEl.textContent = `${this.params.continentCount}`;

    const spreadPct = Math.round(this.params.continentSpread * 100);
    this.spreadSlider.value = String(spreadPct);
    this.spreadValEl.textContent = `${spreadPct}% · ${spreadQualitativeLabel(this.params.continentSpread)}`;

    const roughPct = Math.round(this.params.coastRoughness * 100);
    this.roughSlider.value = String(roughPct);
    this.roughValEl.textContent = `${roughPct}%`;

    this.mountainSlider.value = String(Math.round(this.params.maxMountainM));
    this.mountainValEl.textContent = `${Math.round(this.params.maxMountainM).toLocaleString()} m`;

    const islDenPct = Math.round(this.params.islandDensity * 100);
    this.islandDensitySlider.value = String(islDenPct);
    this.islandDensityValEl.textContent = `${islDenPct}%`;

    const islArcPct = Math.round(this.params.islandArcStrength * 100);
    this.islandArcSlider.value = String(islArcPct);
    this.islandArcValEl.textContent = `${islArcPct}%`;

    this.islandScaleSlider.value = this.params.islandScale.toFixed(2);
    this.islandScaleValEl.textContent = `${this.params.islandScale.toFixed(2)}×`;

    // Shared orbital & climate controls (kept synced across both modes)
    const tiltStr = `${this.params.axialTiltDeg.toFixed(1)}°`;
    this.builderTiltSlider.value = String(this.params.axialTiltDeg);
    this.builderTiltValEl.textContent = tiltStr;
    this.simTiltSlider.value = String(this.params.axialTiltDeg);
    this.simTiltValEl.textContent = tiltStr;

    const yearStr = `${this.params.yearDays} d`;
    this.builderYearSlider.value = String(this.params.yearDays);
    this.builderYearValEl.textContent = yearStr;
    this.simYearSlider.value = String(this.params.yearDays);
    this.simYearValEl.textContent = yearStr;

    const depthStr = `${this.params.oceanMixedLayerM.toFixed(1)} m`;
    this.builderDepthSlider.value = this.params.oceanMixedLayerM.toFixed(1);
    this.builderDepthValEl.textContent = depthStr;
    this.builderDepthSlider.disabled = this.params.autoScaleOceanDepth;
    this.builderAutoDepthCheck.checked = this.params.autoScaleOceanDepth;

    this.simDepthSlider.value = this.params.oceanMixedLayerM.toFixed(1);
    this.simDepthValEl.textContent = depthStr;
    this.simDepthSlider.disabled = this.params.autoScaleOceanDepth;
    this.simAutoDepthCheck.checked = this.params.autoScaleOceanDepth;

    this.builderDiurnalCheck.checked = this.params.diurnalCycle;
    this.simDiurnalCheck.checked = this.params.diurnalCycle;

    this.topSeedChipEl.textContent = `Seed #${this.params.seed} · C${this.resolution}`;
    this.refreshPresetButtons();
    this.refreshResolutionButtons();
    this.updateSimPlanetBadge();
  }

  private updateSimPlanetBadge(): void {
    const info = this.lastPreviewSummary;
    if (!info) {
      this.simPlanetBadgeEl.textContent = `Seed #${this.params.seed} · ${Math.round(this.params.oceanFraction * 100)}% Ocean`;
      return;
    }
    const oceanPct = (info.actualOceanFraction * 100).toFixed(0);
    const landDesc =
      info.landmassCount === 0
        ? 'Pure Aquaplanet'
        : `${info.continentCountActual} cont · ${info.islandCountActual} isl`;
    this.simPlanetBadgeEl.innerHTML = `Seed <strong>#${this.params.seed}</strong> · <strong>${oceanPct}%</strong> Ocean · ${landDesc}`;
  }

  public updatePreviewSummary(info: LandmassPreviewSummary): void {
    this.lastPreviewSummary = info;
    this.resolution = info.gridN;
    this.topSeedChipEl.textContent = `Seed #${this.params.seed} · C${info.gridN}`;
    this.refreshResolutionButtons();
    this.updateSimPlanetBadge();

    const oceanPct = (info.actualOceanFraction * 100).toFixed(1);
    const landPct = ((1 - info.actualOceanFraction) * 100).toFixed(1);
    const spreadPct = Math.round(info.landSpreadScore * 100);
    const spreadClass =
      info.landmassCount === 0 ? '' : spreadPct >= 70 ? 'good' : spreadPct >= 48 ? '' : 'warn';
    const spreadTag =
      info.landmassCount === 0
        ? 'Aquaplanet'
        : spreadPct >= 75
          ? 'Even'
          : spreadPct >= 55
            ? 'Moderate'
            : 'Clustered';
    const nhPct = Math.round(info.northLandFraction * 100);
    const shPct = 100 - nhPct;
    const hemiStr = info.landmassCount === 0 ? '—' : `${nhPct}% N / ${shPct}% S`;
    const landmassStr =
      info.landmassCount === 0
        ? '0 (Aquaplanet)'
        : `${info.continentCountActual} cont · ${info.islandCountActual} isl`;
    const peakStr =
      info.maxVisualElevM > 1 ? `${Math.round(info.maxVisualElevM).toLocaleString()} m` : '0 m';

    this.builderGeoGridEl.innerHTML = `
      <div class="stat"><span>Ocean / Land</span><strong>${oceanPct}% / ${landPct}%</strong></div>
      <div class="stat"><span>Global Spread</span><strong class="${spreadClass}">${info.landmassCount === 0 ? '—' : `${spreadPct}% · ${spreadTag}`}</strong></div>
      <div class="stat"><span>Hemispheres</span><strong>${hemiStr}</strong></div>
      <div class="stat"><span>Separate Land</span><strong>${landmassStr}</strong></div>
      <div class="stat"><span>Peak Relief</span><strong>${peakStr}</strong></div>
      <div class="stat"><span>Grid Columns</span><strong>C${info.gridN} · ${(info.numCells / 1000).toFixed(1)}k (~${Math.round(info.meanDxKm)}km)</strong></div>
    `;

    this.drawLatLandChart(info.latLandBins, info.landmassCount === 0);
  }

  private drawLatLandChart(bins: Float32Array, isAqua: boolean): void {
    const canvas = this.latLandCanvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const W = canvas.width;
    const H = canvas.height;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(7, 13, 28, 0.78)';
    ctx.fillRect(0, 0, W, H);

    const padL = 10;
    const padR = 10;
    const padT = 16;
    const padB = 16;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    // Equator and +/-30, +/-60 grid lines
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (const frac of [1 / 6, 2 / 6, 0.5, 4 / 6, 5 / 6]) {
      const x = padL + frac * plotW;
      ctx.moveTo(x, padT);
      ctx.lineTo(x, H - padB);
    }
    ctx.moveTo(padL, H - padB);
    ctx.lineTo(W - padR, H - padB);
    ctx.stroke();

    if (isAqua) {
      ctx.fillStyle = '#64748b';
      ctx.font = '10.5px Inter, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('100% Ocean (Aquaplanet)', W * 0.5, padT + plotH * 0.55);
      ctx.textAlign = 'start';
    } else {
      let maxBin = 0.25;
      for (let i = 0; i < bins.length; i++) {
        if (bins[i] > maxBin) maxBin = bins[i];
      }
      const barW = plotW / bins.length;
      for (let i = 0; i < bins.length; i++) {
        const val = bins[i];
        const barH = (val / maxBin) * (plotH - 2);
        const x = padL + i * barW + 1.5;
        const y = H - padB - barH;
        const latMid = -85 + i * 10;
        // Subtle tropical vs mid-lat vs polar bar tint
        ctx.fillStyle =
          Math.abs(latMid) < 25
            ? 'rgba(52, 211, 153, 0.80)'
            : Math.abs(latMid) < 60
              ? 'rgba(56, 189, 248, 0.80)'
              : 'rgba(203, 213, 225, 0.72)';
        if (barH > 0.5) {
          ctx.fillRect(x, y, Math.max(2, barW - 3), barH);
        }
      }
    }

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '9.5px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText('Land % by Latitude (10° bands)', padL, 11);
    ctx.fillStyle = '#94a3b8';
    ctx.fillText('90S', padL, H - 4);
    ctx.fillText('EQ', padL + plotW * 0.5 - 6, H - 4);
    ctx.fillText('90N', W - padR - 18, H - 4);
  }

  public syncFromLoadedWorld(
    params: PlanetParams,
    res: GridResolution,
    previewSummary: LandmassPreviewSummary,
  ): void {
    this.resolution = res;
    this.syncPlanetParams(params);
    this.refreshResolutionButtons();
    this.updatePreviewSummary(previewSummary);
  }

  public setCheckpointStatus(msg: string): void {
    if (this.ckptStatusEl) {
      this.ckptStatusEl.textContent = msg;
    }
  }

  public setServerConnectionInputs(url: string, token = ''): void {
    const cleanUrl = url.trim();
    if (this.setupServerUrlInput) this.setupServerUrlInput.value = cleanUrl;
    if (this.serverUrlInput) this.serverUrlInput.value = cleanUrl;
    if (this.setupServerTokenInput) this.setupServerTokenInput.value = token;
    if (this.serverTokenInput) this.serverTokenInput.value = token;
  }

  public setSetupServerStatus(msg: string): void {
    if (this.setupServerStatusEl) {
      this.setupServerStatusEl.textContent = msg;
    }
  }

  public selectSetupTab(tab: SetupSourceTab): void {
    this.setupTab = tab;
    this.applySetupTabView(false);
  }

  public setRemoteServerState(
    connected: boolean,
    infoText: string,
    serverPaused = false,
    serverSpeedRt?: number,
    serverRole: RemoteServerRole = 'admin',
  ): void {
    this.serverConnected = connected;
    this.serverPaused = serverPaused;
    this.serverRole = serverRole;
    const isAdmin = serverRole === 'admin';
    if (this.serverConnectBtn) {
      this.serverConnectBtn.textContent = connected ? 'Disconnect' : 'Connect';
      this.serverConnectBtn.classList.toggle('active', connected);
    }
    if (this.serverControlsRowEl) {
      this.serverControlsRowEl.style.display = connected && isAdmin ? 'flex' : 'none';
    }
    if (this.serverPushBtn) {
      this.serverPushBtn.disabled = connected && !isAdmin;
      this.serverPushBtn.title =
        connected && !isAdmin
          ? 'Admin token (WINDSIM_TOKEN) required to push a .wsck checkpoint'
          : 'Capture current local simulation state (.wsck) and warm-start the remote Native AVX2 server';
    }
    if (this.serverPullBtn) {
      this.serverPullBtn.disabled = connected && !isAdmin;
      this.serverPullBtn.title =
        connected && !isAdmin
          ? 'Admin token (WINDSIM_TOKEN) required to download full .wsck checkpoint'
          : 'Download lossless WSCK checkpoint from server into local solver';
    }
    if (this.serverPauseBtn) {
      this.serverPauseBtn.textContent = serverPaused ? 'Srv Resume' : 'Srv Pause';
    }
    if (serverSpeedRt !== undefined) {
      for (const item of this.serverSpeedBtns) {
        item.el.classList.toggle('active', Math.abs(item.rt - serverSpeedRt) < 0.01);
      }
    }
    if (connected) {
      this.topModePillEl.textContent = isAdmin ? 'Server Monitor' : 'Live Viewer (RO)';
      this.topModePillEl.className = 'mode-pill simulation';
    } else if (this.mode === 'simulation') {
      this.topModePillEl.textContent = 'Simulation';
      this.topModePillEl.className = 'mode-pill simulation';
    }
    if (infoText && this.ckptStatusEl) {
      this.ckptStatusEl.textContent = infoText;
    }
  }

  private applySetupTabView(triggerCallbacks: boolean): void {
    const t = this.setupTab;
    for (const item of this.setupTabBtns) {
      item.el.classList.toggle('active', item.id === t);
    }
    this.setupLeftNewEl.style.display = t === 'new' ? 'flex' : 'none';
    this.setupLeftCkptEl.style.display = t === 'checkpoint' ? 'flex' : 'none';
    this.setupLeftServerEl.style.display = t === 'server' ? 'flex' : 'none';

    this.setupRightGeoEl.style.display = t === 'server' ? 'none' : 'block';
    this.setupRightClimateEl.style.display = t === 'new' ? 'block' : 'none';
    this.setupRightCkptEl.style.display = t === 'checkpoint' ? 'block' : 'none';
    this.setupRightServerEl.style.display = t === 'server' ? 'block' : 'none';
    this.setupRightProbeEl.style.display = t === 'server' ? 'none' : 'block';

    if (this.mode === 'builder') {
      this.updateSetupTopBar();
    }

    if (triggerCallbacks && t === 'new' && this.stagedCheckpointBytes !== null) {
      this.cb.onClearCheckpointPreview();
    }
  }

  private updateSetupTopBar(): void {
    this.topModePillEl.className = 'mode-pill builder';
    this.topSwitchBtn.className = 'cta-launch';
    if (this.setupTab === 'new') {
      this.topModePillEl.textContent = 'New World';
      this.topSwitchBtn.textContent = 'Launch Simulation ▶';
      this.topSwitchBtn.disabled = false;
      this.hintBarEl.textContent =
        'New World Setup · Left-drag: Rotate Globe · Scroll: Zoom · Click Globe: Inspect Elevation · Adjust landmasses then Launch Simulation';
    } else if (this.setupTab === 'checkpoint') {
      this.topModePillEl.textContent = 'Load .wsck';
      this.topSwitchBtn.textContent = 'Resume Simulation ▶';
      this.topSwitchBtn.disabled = this.stagedCheckpointBytes === null;
      this.hintBarEl.textContent =
        'Load Checkpoint · Drop or browse a lossless .wsck file to inspect its terrain & metadata, then Resume Simulation';
    } else {
      this.topModePillEl.textContent = 'Connect Server';
      this.topSwitchBtn.textContent = 'Connect & Monitor ▶';
      this.topSwitchBtn.disabled = false;
      this.hintBarEl.textContent =
        'Native Server · Enter your windsim_weather_server URL (localhost or GCP HTTPS) to stream live Owner God-View weather';
    }
  }

  private renderCheckpointPreviewCard(info: CheckpointPreviewInfo | null): void {
    if (!this.setupCkptSummaryEl) return;
    if (!info) {
      this.setupCkptSummaryEl.innerHTML =
        '<div class="probe-hint">Select or drop a <code>.wsck</code> checkpoint on the left to validate its CRC32 checksum, inspect parameters, and preview its exact terrain on the 3D globe.</div>';
      this.setupResumeCkptBtn.disabled = true;
      if (this.mode === 'builder' && this.setupTab === 'checkpoint') {
        this.topSwitchBtn.disabled = true;
      }
      return;
    }
    const mb = (info.byteLength / (1024 * 1024)).toFixed(2);
    const simDay = (info.simTimeSec / 86400).toFixed(2);
    const hr = ((info.simTimeSec % 86400) / 3600).toFixed(1);
    const oceanPct = (info.oceanFraction * 100).toFixed(0);
    this.setupCkptSummaryEl.innerHTML = `
      <div class="stat-grid">
        <div class="stat"><span>Resolution &amp; Seed</span><strong>C${info.gridN}×12 · #${info.seed}</strong></div>
        <div class="stat"><span>Integrity</span><strong class="good">CRC32 OK · ${mb} MB</strong></div>
        <div class="stat"><span>Sim Clock</span><strong>Day ${simDay} (${hr}h)</strong></div>
        <div class="stat"><span>Dynamics Steps</span><strong>${info.stepCount.toLocaleString()}</strong></div>
        <div class="stat"><span>Ocean / Tilt</span><strong>${oceanPct}% · ${info.axialTiltDeg.toFixed(1)}°</strong></div>
        <div class="stat"><span>Year / Diurnal</span><strong>${info.yearDays}d · ${info.diurnalCycle ? '24h' : 'Mean'}</strong></div>
      </div>
    `;
    this.setupResumeCkptBtn.disabled = false;
    if (this.mode === 'builder' && this.setupTab === 'checkpoint') {
      this.topSwitchBtn.disabled = false;
    }
  }

  private renderServerPreviewCard(status: RemoteServerStatus | null, latencyMs = 0): void {
    if (!this.setupServerPreviewEl) return;
    if (!status) {
      this.setupServerPreviewEl.innerHTML = `
        <div class="probe-hint">
          Connect directly to a running <strong>Native C++17 + Highway</strong> server (<code>windsim_weather_server</code>) without starting a local browser simulation.<br/><br/>
          • Streams compact <strong>384 KB</strong> <code>WSOS</code> Owner God-View slabs straight into the 3D WebGPU globe<br/>
          • Live remote <strong>Pause / Step / Speed</strong> controls<br/>
          • Pull a lossless <code>.wsck</code> snapshot back to local WGSL anytime
        </div>
      `;
      return;
    }
    const srv = status.server;
    const w = status.world;
    const simDay = (w.simTimeSec / 86400).toFixed(2);
    const spdStr = srv.paused
      ? 'PAUSED'
      : srv.targetSpeedRt <= 0
        ? `MAX (${srv.effectiveRt.toFixed(0)}×)`
        : `${srv.targetSpeedRt.toFixed(0)}× RT`;
    const roleLabel = srv.role === 'viewer' ? 'Viewer (Read-Only)' : 'Admin (Full Control)';
    this.setupServerPreviewEl.innerHTML = `
      <div class="stat-grid">
        <div class="stat"><span>Server Engine</span><strong class="good">${srv.target} (${srv.threads}T)</strong></div>
        <div class="stat"><span>Access Role</span><strong>${roleLabel}</strong></div>
        <div class="stat"><span>World &amp; Seed</span><strong>C${w.gridN}×12 · #${w.params.seed}</strong></div>
        <div class="stat"><span>Sim Clock</span><strong>Day ${simDay} · #${w.stepCount}</strong></div>
        <div class="stat"><span>Pace / Step</span><strong>${spdStr} · ${srv.msPerStep.toFixed(1)}ms</strong></div>
        <div class="stat"><span>Probe / RAM</span><strong>${latencyMs.toFixed(0)} ms · ${srv.persistentRamMb.toFixed(1)} MB</strong></div>
      </div>
    `;
  }

  public setAtmosphereActive(active: boolean, paused = false): void {
    this.mode = active ? 'simulation' : 'builder';
    this.builderViewEl.style.display = active ? 'none' : 'block';
    this.simViewEl.style.display = active ? 'block' : 'none';

    if (active) {
      this.topModePillEl.textContent = this.serverConnected
        ? this.serverRole === 'viewer'
          ? 'Live Viewer (RO)'
          : 'Server Monitor'
        : 'Simulation';
      this.topModePillEl.className = 'mode-pill simulation';
      this.topSwitchBtn.textContent = '◀ World Setup';
      this.topSwitchBtn.className = 'cta-return';
      this.topSwitchBtn.disabled = false;
      this.hintBarEl.textContent =
        'Simulation Mode · Left-drag: Rotate Globe · Scroll: Zoom · Click Globe: Live Weather Station Probe';
      this.pauseBtn.textContent = paused ? 'Resume' : 'Pause';
      this.profileBtn.disabled = false;
      this.updateStreamlineSliderState();
      this.updateSimPlanetBadge();
    } else {
      this.updateSetupTopBar();
      this.setJumpStatus('');
      this.clearZonalChart();
    }
  }

  private updateStreamlineSliderState(): void {
    const disabled = !this.renderOpts.showStreamlines;
    this.streamDensitySlider.disabled = disabled;
    this.streamLengthSlider.disabled = disabled;
  }

  /**
   * Synchronize layer checkboxes and Wind Layer slider visibility with the active visualization mode.
   * Unsupported composite options are visually unchecked and non-interactable without losing
   * the user's underlying preferences when returning to a mode that supports them.
   */
  private updateVizModeControls(): void {
    const m = this.renderOpts.vizMode;

    // Wind Layer slider only shown in Wind mode (vizMode === 1)
    this.windLevelBoxEl.style.display = m === 1 ? 'block' : 'none';

    const setChkMode = (
      chk: HTMLInputElement,
      state: 'enabled' | 'unsupported' | 'locked-on',
      prefValue: boolean,
      reason?: string,
    ) => {
      const lbl = chk.closest('label');
      if (state === 'enabled') {
        chk.disabled = false;
        chk.checked = prefValue;
        lbl?.classList.remove('disabled');
        if (lbl) lbl.title = '';
      } else if (state === 'unsupported') {
        chk.disabled = true;
        chk.checked = false;
        lbl?.classList.add('disabled');
        if (lbl) lbl.title = reason ?? 'Not supported in this visualization mode';
      } else {
        chk.disabled = true;
        chk.checked = true;
        lbl?.classList.add('disabled');
        if (lbl) lbl.title = reason ?? 'Always active in this visualization mode';
      }
    };

    // Clouds render in Composite (0) and Wind (1) only
    setChkMode(
      this.simCloudsCheck,
      m === 0 || m === 1 ? 'enabled' : 'unsupported',
      this.renderOpts.showClouds,
      'Clouds overlay is only available in Composite and Wind modes',
    );
    // Precipitation radar overlay renders in Composite (0) only
    setChkMode(
      this.simPrecipCheck,
      m === 0 ? 'enabled' : 'unsupported',
      this.renderOpts.showPrecip,
      'Precipitation overlay is only available in Composite mode',
    );
    // Isobars are always shown in MSLP Isobars (2), toggleable in all other modes
    setChkMode(
      this.simIsoCheck,
      m === 2 ? 'locked-on' : 'enabled',
      this.renderOpts.showIsobars,
      '4 hPa isobars are always shown in MSLP Isobars mode',
    );

    this.updateVizLegend();
  }

  private updateVizLegend(): void {
    const id = this.renderOpts.vizMode;
    if (id === 1) {
      const def = WIND_LEVEL_DEFS[Math.max(0, Math.min(WIND_LEVEL_DEFS.length - 1, this.renderOpts.windLevel))];
      const t1 = Math.round(def.maxKt * 0.25);
      const t2 = Math.round(def.maxKt * 0.50);
      const t3 = Math.round(def.maxKt * 0.75);
      this.legendEl.innerHTML = `
        <div class="legend-bar" style="background:linear-gradient(90deg, #0d1c3d 0%, #126b9e 20%, #26b88f 42%, #ebc72e 65%, #f24d24 84%, #e02ec2 100%)"></div>
        <div class="legend-ticks"><span>0</span><span>${t1}</span><span>${t2}</span><span>${t3}</span><span>${def.maxKt}+ kt</span></div>
        <div>${def.label} · Color &amp; streamlines</div>
      `;
      return;
    }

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
  }

  public setJumpStatus(text: string): void {
    this.jumpStatusEl.textContent = text;
    this.jumpStatusEl.style.display = text ? 'block' : 'none';
  }

  public setBackendState(backend: WeatherBackend, shortLabel: string): void {
    this.activeBackend = backend;
    this.activeBackendLabel = shortLabel;
    if (this.simBackendLblEl) {
      this.simBackendLblEl.textContent = shortLabel;
    }
    for (const item of this.simBackendButtons) {
      item.el.classList.toggle('active', item.id === backend);
      if (item.id === 'wasm' && backend === 'wasm') {
        item.el.textContent = shortLabel;
      }
    }
    for (const item of this.setupCkptBackendBtns) {
      item.el.classList.toggle('active', item.id === backend);
      if (item.id === 'wasm' && backend === 'wasm') {
        item.el.textContent = shortLabel;
      }
    }
    if (this.profileBtn) {
      this.profileBtn.textContent = backend === 'gpu' ? 'GPU Profile' : `${shortLabel} Profile`;
    }
  }

  public updateTelemetry(
    summary: GlobalDiagnosticsSummary,
    massDriftRel: number,
    fps: number,
    stepsPerSec: number,
    gridN: number,
  ): void {
    if (this.mode !== 'simulation') return;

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
      <div class="clock-sub">${season} &nbsp;|&nbsp; Sun: <strong>${declSign}${summary.declDeg.toFixed(1)}°</strong> &nbsp;|&nbsp; ITCZ: <strong>${Math.abs(summary.itczLatDeg).toFixed(1)}°${itczSign}</strong></div>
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
      <div class="stat"><span>${this.activeBackendLabel} (C${gridN}×12)</span><strong>${fps.toFixed(0)} FPS · ${stepsPerSec.toFixed(1)} st/s</strong></div>
    `;
  }

  public updateProbe(probe: WeatherProbeData | null): void {
    if (!probe) {
      this.builderProbeEl.innerHTML =
        '<div class="probe-hint">Click anywhere on the 3D globe to inspect land elevation or ocean depth.</div>';
      this.simProbeEl.innerHTML =
        '<div class="probe-hint">Click anywhere on the 3D globe to drop a live weather station probe.</div>';
      return;
    }

    const latStr = `${Math.abs(probe.latDeg).toFixed(1)}°${probe.latDeg >= 0 ? 'N' : 'S'}`;
    const lonStr = `${Math.abs(probe.lonDeg).toFixed(1)}°${probe.lonDeg >= 0 ? 'E' : 'W'}`;
    const previewLabel = probe.isLand
      ? `Land (+${Math.max(0, probe.elevM).toFixed(0)} m)`
      : `Ocean (${Math.abs(probe.elevM).toFixed(0)} m depth)`;

    this.builderProbeEl.innerHTML = `
      <div class="probe-hdr"><strong>${latStr}, ${lonStr}</strong> <span>${previewLabel}</span></div>
      <div class="probe-hint">Surface inspection pin. Switch to <strong>Simulation</strong> for live wind, pressure, and storm readings.</div>
    `;

    if (!probe.hasAtmosphere) {
      this.simProbeEl.innerHTML = `
        <div class="probe-hdr"><strong>${latStr}, ${lonStr}</strong> <span>${previewLabel}</span></div>
        <div class="probe-hint">Initializing atmospheric telemetry at this station...</div>
      `;
      return;
    }

    const surfLabel = probe.isLand ? `Land (${Math.max(0, probe.elevM).toFixed(0)} m)` : 'Open Ocean';
    const baroSign = probe.baroHpaHr >= 0 ? '+' : '';
    const lstH = Math.floor(probe.localSolarHr).toString().padStart(2, '0');
    const lstM = Math.floor((probe.localSolarHr % 1) * 60)
      .toString()
      .padStart(2, '0');

    this.simProbeEl.innerHTML = `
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
    ctx.fillText('Zonal Trades / Westerlies / ITCZ profile awaits spin-up', W * 0.5, H * 0.52);
    ctx.textAlign = 'start';
  }

  public drawZonalChart(profile: ZonalProfileData): void {
    if (this.mode !== 'simulation') return;
    const canvas = this.zonalCanvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const W = canvas.width;
    const H = canvas.height;
    ctx.clearRect(0, 0, W, H);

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

    const xItcz = latToX(profile.itczLatDeg);
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(xItcz, padT);
    ctx.lineTo(xItcz, H - padB);
    ctx.stroke();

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

  private emitLandmassPreview(): void {
    this.syncPlanetParams(this.params);
    this.cb.onPreviewConfigChange({ ...this.params }, this.resolution);
  }

  private emitClimateUpdate(): void {
    this.syncPlanetParams(this.params);
    this.cb.onParamsLiveUpdate({ ...this.params });
  }

  private buildDom(): void {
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

        /* Shipyard-style floating top-center mode/action bar */
        .top-bar {
          position: fixed;
          top: 10px;
          left: 50%;
          transform: translateX(-50%);
          pointer-events: auto;
          display: flex;
          align-items: center;
          gap: 10px;
          background: rgba(9, 15, 31, 0.88);
          backdrop-filter: blur(12px);
          border: 1px solid rgba(148, 163, 184, 0.24);
          border-radius: 999px;
          padding: 6px 10px 6px 16px;
          box-shadow: 0 8px 28px rgba(0, 0, 0, 0.48);
          z-index: 25;
          max-width: calc(100vw - 24px);
        }
        .brand-title {
          font-size: 12.5px;
          font-weight: 800;
          letter-spacing: 0.05em;
          color: #f8fafc;
          white-space: nowrap;
        }
        .seed-chip {
          font-size: 11px;
          font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
          color: #cbd5e1;
          background: rgba(15, 23, 42, 0.75);
          border: 1px solid rgba(148, 163, 184, 0.22);
          border-radius: 999px;
          padding: 2px 9px;
          white-space: nowrap;
        }
        .mode-pill {
          font-size: 10px;
          font-weight: 700;
          letter-spacing: 0.06em;
          text-transform: uppercase;
          padding: 3px 9px;
          border-radius: 999px;
          white-space: nowrap;
        }
        .mode-pill.builder {
          background: rgba(56, 189, 248, 0.16);
          color: #7dd3fc;
          border: 1px solid rgba(56, 189, 248, 0.42);
        }
        .mode-pill.simulation {
          background: rgba(34, 197, 94, 0.16);
          color: #86efac;
          border: 1px solid rgba(34, 197, 94, 0.45);
        }
        .cta-launch {
          background: linear-gradient(135deg, #059669, #10b981);
          border: 1px solid #34d399;
          color: #ffffff;
          font-weight: 700;
          font-size: 12px;
          padding: 6px 14px;
          border-radius: 999px;
          white-space: nowrap;
          box-shadow: 0 2px 14px rgba(16, 185, 129, 0.35);
        }
        .cta-launch:hover:not(:disabled) {
          background: linear-gradient(135deg, #10b981, #34d399);
          border-color: #6ee7b7;
        }
        .cta-return {
          background: linear-gradient(135deg, #0284c7, #0ea5e9);
          border: 1px solid #38bdf8;
          color: #ffffff;
          font-weight: 700;
          font-size: 12px;
          padding: 6px 14px;
          border-radius: 999px;
          white-space: nowrap;
          box-shadow: 0 2px 14px rgba(14, 165, 233, 0.35);
        }
        .cta-return:hover:not(:disabled) {
          background: linear-gradient(135deg, #0ea5e9, #38bdf8);
          border-color: #7dd3fc;
        }
        .nav-links { display: flex; gap: 5px; align-items: center; }
        .nav-link {
          font-size: 10.5px; color: #94a3b8; text-decoration: none;
          border: 1px solid rgba(148, 163, 184, 0.24); border-radius: 6px; padding: 3px 7px;
          background: rgba(15, 23, 42, 0.55); white-space: nowrap;
          transition: color 0.12s, border-color 0.12s, background 0.12s;
        }
        .nav-link:hover { color: #e0f2fe; border-color: #38bdf8; background: rgba(56, 189, 248, 0.14); }

        .hud-col {
          position: fixed;
          top: 60px;
          bottom: 34px;
          width: 334px;
          display: flex;
          flex-direction: column;
          gap: 8px;
          pointer-events: none;
          overflow-y: auto;
          scrollbar-width: thin;
        }
        .hud-left { left: 10px; }
        .hud-right { right: 10px; width: 344px; }
        .hud-left.sim-left { width: 316px; }

        .hint-bar {
          position: fixed;
          bottom: 8px;
          left: 50%;
          transform: translateX(-50%);
          font-size: 10.5px;
          color: #94a3b8;
          background: rgba(9, 15, 31, 0.72);
          backdrop-filter: blur(8px);
          border: 1px solid rgba(148, 163, 184, 0.16);
          border-radius: 999px;
          padding: 3px 12px;
          white-space: nowrap;
          pointer-events: none;
          z-index: 15;
        }

        @media (max-width: 1180px) {
          .top-bar { gap: 6px; padding: 5px 8px 5px 12px; }
          .seed-chip { display: none; }
          .hud-col { width: 290px; }
          .hud-right { width: 300px; }
          .hint-bar { display: none; }
        }

        .card {
          pointer-events: auto;
          background: rgba(9, 15, 31, 0.82);
          backdrop-filter: blur(12px);
          border: 1px solid rgba(148, 163, 184, 0.22);
          border-radius: 11px;
          padding: 9px 11px;
          box-shadow: 0 10px 28px rgba(0, 0, 0, 0.45);
        }
        .card-hdr { display: flex; justify-content: space-between; align-items: center; margin-bottom: 7px; gap: 6px; }
        .card-hdr h2 { margin: 0; }
        h2 {
          margin: 0 0 7px 0; font-size: 11px; text-transform: uppercase;
          letter-spacing: 0.08em; color: #94a3b8; font-weight: 600;
        }
        .badge-sub {
          font-size: 10px; color: #7dd3fc; background: rgba(56, 189, 248, 0.12);
          border: 1px solid rgba(56, 189, 248, 0.28); border-radius: 999px; padding: 1px 7px;
        }
        .preset-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 5px; margin-bottom: 5px; }
        .preset-btn { text-align: left; padding: 5px 8px; font-size: 11px; }
        .preset-hint { font-size: 10.5px; color: #94a3b8; line-height: 1.32; margin-bottom: 7px; }
        .planet-badge {
          font-size: 10.5px; color: #cbd5e1;
          background: rgba(15, 23, 42, 0.68); border: 1px solid rgba(148, 163, 184, 0.18);
          border-radius: 7px; padding: 5px 8px; margin-bottom: 8px;
          font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
        }
        .planet-badge strong { color: #f8fafc; }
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
          transition: background 0.12s, border-color 0.12s, opacity 0.12s;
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
        .ctrl { margin-bottom: 6px; }
        .ctrl:last-child { margin-bottom: 0; }
        .ctrl-lbl { display: flex; justify-content: space-between; font-size: 11px; color: #cbd5e1; margin-bottom: 1px; gap: 6px; }
        .ctrl-lbl strong { color: #f8fafc; font-family: ui-monospace, monospace; font-size: 11px; }
        input[type="range"] { width: 100%; accent-color: #38bdf8; cursor: pointer; margin: 2px 0; }
        input[type="range"]:disabled { opacity: 0.45; cursor: not-allowed; }
        input[type="number"] {
          width: 82px; background: rgba(15, 23, 42, 0.9); color: #f8fafc;
          border: 1px solid rgba(148, 163, 184, 0.35); border-radius: 6px; padding: 3px 6px; font-size: 12px;
          user-select: text;
        }
        .srv-input {
          width: 100%; box-sizing: border-box;
          background: rgba(15, 23, 42, 0.9); color: #f8fafc;
          border: 1px solid rgba(148, 163, 184, 0.32); border-radius: 6px;
          padding: 4px 7px; font-size: 11px;
          font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
          user-select: text; margin-bottom: 5px;
        }
        .srv-input:focus { outline: none; border-color: #38bdf8; }
        .ckpt-status {
          font-size: 10px; font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
          color: #93c5fd; margin-top: 6px; white-space: pre-wrap; line-height: 1.35;
          user-select: text;
        }
        .setup-tabs {
          display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 4px;
          padding: 4px;
        }
        .setup-tab-btn {
          padding: 6px 4px; font-size: 11px; font-weight: 600;
          text-align: center; border-radius: 7px;
          background: rgba(15, 23, 42, 0.55); color: #94a3b8;
          border: 1px solid rgba(148, 163, 184, 0.18);
        }
        .setup-tab-btn:hover { color: #e2e8f0; border-color: rgba(148, 163, 184, 0.45); }
        .setup-tab-btn.active {
          background: rgba(14, 116, 144, 0.82); color: #f8fafc;
          border-color: #38bdf8; box-shadow: 0 0 12px rgba(56, 189, 248, 0.22);
        }
        .setup-pane { display: flex; flex-direction: column; gap: 8px; pointer-events: none; }
        .dropzone {
          border: 1.5px dashed rgba(56, 189, 248, 0.45);
          background: rgba(15, 23, 42, 0.65);
          border-radius: 9px; padding: 14px 10px; text-align: center;
          cursor: pointer; transition: border-color 0.14s, background 0.14s;
          margin-bottom: 8px;
        }
        .dropzone:hover, .dropzone.dragover {
          border-color: #7dd3fc; background: rgba(14, 116, 144, 0.25);
        }
        .dropzone-title { font-size: 12px; font-weight: 600; color: #f1f5f9; margin-bottom: 3px; }
        .dropzone-sub { font-size: 10.5px; color: #94a3b8; line-height: 1.32; }
        .divider {
          border-top: 1px solid rgba(148, 163, 184, 0.16);
          margin: 7px 0 6px 0; padding-top: 6px;
        }
        .stream-box {
          background: rgba(15, 23, 42, 0.56); border: 1px solid rgba(56, 189, 248, 0.18);
          border-radius: 8px; padding: 7px 8px 3px 8px; margin-top: 8px;
        }
        .chk-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 5px 8px; margin-top: 6px; }
        .chk { display: flex; align-items: center; gap: 6px; font-size: 11px; color: #cbd5e1; cursor: pointer; }
        .chk input { accent-color: #38bdf8; cursor: pointer; }
        .chk.disabled { opacity: 0.42; cursor: not-allowed; }
        .chk.disabled input { cursor: not-allowed; }
        .wind-lvl-ticks {
          display: flex; justify-content: space-between;
          font-size: 9px; color: #94a3b8; margin-top: -1px;
          font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
        }
        .stat-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
        .stat {
          background: rgba(15, 23, 42, 0.62); border: 1px solid rgba(148, 163, 184, 0.14);
          border-radius: 7px; padding: 5px 7px;
        }
        .stat span { display: block; font-size: 9.5px; color: #94a3b8; }
        .stat strong { font-size: 11.5px; color: #f1f5f9; font-family: ui-monospace, monospace; }
        .stat strong.good { color: #34d399; }
        .stat strong.warn { color: #fbbf24; }
        .stat strong.alert { color: #f472b6; }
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
        .zonal-canvas { width: 100%; height: 116px; border-radius: 8px; border: 1px solid rgba(148, 163, 184, 0.2); display: block; margin-top: 6px; }
        .lat-canvas { width: 100%; height: 74px; border-radius: 7px; border: 1px solid rgba(148, 163, 184, 0.2); display: block; margin-top: 7px; }
        .probe-hdr { display: flex; justify-content: space-between; font-size: 11.5px; margin-bottom: 5px; color: #38bdf8; }
        .probe-hdr span { color: #94a3b8; font-size: 10.5px; }
        .probe-hint { font-size: 11px; color: #94a3b8; line-height: 1.36; }
        .parity-out {
          font-size: 10px; font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
          color: #cbd5e1; margin-top: 6px; white-space: pre; overflow-x: auto;
          line-height: 1.36; user-select: text;
        }
        .jump-status {
          display: none; margin-top: 6px; font-size: 11px; color: #38bdf8;
          background: rgba(14, 116, 144, 0.22); border: 1px solid rgba(56, 189, 248, 0.35);
          border-radius: 6px; padding: 4px 7px;
        }
      </style>

      <!-- Floating Top Mode & Navigation Bar -->
      <div class="top-bar">
        <span class="brand-title">WINDSIM WEATHER</span>
        <span id="top-seed-chip" class="seed-chip">Seed #${this.params.seed} · C${this.resolution}</span>
        <span id="top-mode-pill" class="mode-pill builder">Planet Builder</span>
        <button id="top-switch-btn" class="cta-launch">Launch Simulation ▶</button>
        <div class="nav-links">
          <a class="nav-link" href="./index.html">Sail Sim</a>
          <a class="nav-link" href="./designer.html">Shipyard</a>
        </div>
      </div>

      <!-- =============================================================== -->
      <!-- MODE 1: WORLD SETUP (3 MUTUALLY EXCLUSIVE TABS)                 -->
      <!-- =============================================================== -->
      <div id="view-builder">
        <div class="hud-col hud-left">
          <div class="card setup-tabs">
            <button id="tab-setup-new" class="setup-tab-btn active">New World</button>
            <button id="tab-setup-ckpt" class="setup-tab-btn">Load .wsck</button>
            <button id="tab-setup-server" class="setup-tab-btn">Connect Server</button>
          </div>

          <!-- TAB 1: NEW PROCEDURAL WORLD -->
          <div id="setup-left-new" class="setup-pane">
            <div class="card">
              <div class="card-hdr">
                <h2>World Presets &amp; Seed</h2>
                <span class="badge-sub">Live 3D Preview</span>
              </div>
              <div id="preset-grid" class="preset-grid"></div>
              <div id="preset-hint" class="preset-hint"></div>
              <div class="btn-row" style="align-items:center; margin-bottom:7px">
                <label style="font-size:11px; color:#cbd5e1">Seed:</label>
                <input id="inp-seed" type="number" min="1" value="${this.params.seed}" />
                <button id="btn-shuffle-seed" title="Pick a new random seed without changing other sliders">Shuffle</button>
              </div>
              <div class="ctrl">
                <div class="ctrl-lbl"><span>Ocean Coverage</span><strong id="val-ocean">95%</strong></div>
                <input id="sld-ocean" type="range" min="0" max="100" step="1" value="95" />
              </div>
            </div>

            <div class="card">
              <h2>Tectonics &amp; Continents</h2>
              <div class="ctrl">
                <div class="ctrl-lbl"><span>Tectonic Plates</span><strong id="val-plates">12</strong></div>
                <input id="sld-plates" type="range" min="6" max="20" step="1" value="12" />
              </div>
              <div class="ctrl">
                <div class="ctrl-lbl"><span>Continent Nuclei</span><strong id="val-continents">5</strong></div>
                <input id="sld-continents" type="range" min="1" max="10" step="1" value="5" />
              </div>
              <div class="ctrl">
                <div class="ctrl-lbl"><span>Global Spread (Uniformity)</span><strong id="val-spread">78%</strong></div>
                <input id="sld-spread" type="range" min="0" max="100" step="1" value="78" />
              </div>
              <div class="ctrl">
                <div class="ctrl-lbl"><span>Coastline Roughness</span><strong id="val-rough">60%</strong></div>
                <input id="sld-rough" type="range" min="0" max="100" step="1" value="60" />
              </div>
              <div class="ctrl">
                <div class="ctrl-lbl"><span>Peak Mountain Height</span><strong id="val-mountain">3,600 m</strong></div>
                <input id="sld-mountain" type="range" min="1000" max="5500" step="100" value="3600" />
              </div>
            </div>

            <div class="card">
              <h2>Ocean Islands &amp; Archipelagos</h2>
              <div class="ctrl">
                <div class="ctrl-lbl"><span>Ocean Island Density</span><strong id="val-isl-density">60%</strong></div>
                <input id="sld-isl-density" type="range" min="0" max="100" step="1" value="60" />
              </div>
              <div class="ctrl">
                <div class="ctrl-lbl"><span>Volcanic Island Arcs</span><strong id="val-isl-arc">55%</strong></div>
                <input id="sld-isl-arc" type="range" min="0" max="100" step="1" value="55" />
              </div>
              <div class="ctrl">
                <div class="ctrl-lbl"><span>Island Scale</span><strong id="val-isl-scale">1.00×</strong></div>
                <input id="sld-isl-scale" type="range" min="0.60" max="1.80" step="0.05" value="1.00" />
              </div>
            </div>
          </div>

          <!-- TAB 2: LOAD .WSCK CHECKPOINT -->
          <div id="setup-left-ckpt" class="setup-pane" style="display:none">
            <div class="card">
              <div class="card-hdr">
                <h2>Load Saved World (.wsck)</h2>
                <span class="badge-sub">Lossless float32</span>
              </div>
              <input id="inp-setup-ckpt-file" type="file" accept=".wsck,.bin" style="display:none" />
              <div id="ckpt-dropzone" class="dropzone">
                <div class="dropzone-title">Drop .wsck file here or click to browse</div>
                <div class="dropzone-sub">Restores exact planet geography, seed, climate config, clock, and 12-level atmosphere (CRC32 verified).</div>
              </div>
              <div class="ctrl">
                <div class="ctrl-lbl"><span>Resume Backend</span></div>
                <div id="setup-ckpt-backend-btns" class="btn-row"></div>
              </div>
              <div class="btn-row" style="margin-top:8px">
                <button id="btn-setup-resume-ckpt" class="primary" disabled style="flex:1">Resume Simulation ▶</button>
              </div>
              <div id="setup-ckpt-status" class="ckpt-status"></div>
            </div>
          </div>

          <!-- TAB 3: CONNECT TO NATIVE SERVER -->
          <div id="setup-left-server" class="setup-pane" style="display:none">
            <div class="card">
              <div class="card-hdr">
                <h2>Connect to Weather Server</h2>
                <span class="badge-sub">Native AVX2 / AVX-512</span>
              </div>
              <div class="ctrl">
                <div class="ctrl-lbl"><span>Server URL</span></div>
                <input id="setup-server-url" class="srv-input" type="text" value="http://127.0.0.1:8787" placeholder="http://127.0.0.1:8787 or https://weather.example.com" />
              </div>
              <div class="ctrl">
                <div class="ctrl-lbl"><span>Bearer Token (Optional)</span></div>
                <input id="setup-server-token" class="srv-input" type="password" value="" placeholder="Authorization token (not stored)" />
              </div>
              <div class="btn-row" style="margin-top:6px">
                <button id="btn-setup-probe">Probe Server</button>
                <button id="btn-setup-connect" class="primary" style="flex:1">Connect &amp; Monitor ▶</button>
              </div>
              <div id="setup-server-status" class="ckpt-status"></div>
            </div>
          </div>
        </div>

        <div class="hud-col hud-right">
          <div id="setup-right-ckpt" class="card" style="display:none">
            <h2>Checkpoint Inspector</h2>
            <div id="setup-ckpt-summary"></div>
          </div>

          <div id="setup-right-server" class="card" style="display:none">
            <h2>Remote Server Preview</h2>
            <div id="setup-server-preview"></div>
          </div>

          <div id="setup-right-geo" class="card">
            <h2>Planet Geography Inspector</h2>
            <div id="builder-geo-grid" class="stat-grid"></div>
            <canvas id="lat-land-canvas" class="lat-canvas" width="316" height="74"></canvas>
          </div>

          <div id="setup-right-climate" class="card">
            <h2>Grid &amp; Climate Setup</h2>
            <div class="ctrl">
              <div class="ctrl-lbl"><span>Cubed-Sphere Grid</span><strong id="builder-res-lbl">C${this.resolution}</strong></div>
              <div id="builder-res-btns" class="btn-row"></div>
            </div>
            <div class="divider">
              <div class="ctrl">
                <div class="ctrl-lbl"><span>Axial Tilt (Obliquity)</span><strong id="builder-val-tilt">23.4°</strong></div>
                <input id="builder-sld-tilt" type="range" min="0" max="35" step="0.5" value="23.4" />
              </div>
              <div class="ctrl">
                <div class="ctrl-lbl"><span>Orbital Year Length</span><strong id="builder-val-year">90 d</strong></div>
                <input id="builder-sld-year" type="range" min="30" max="365" step="5" value="90" />
              </div>
              <div class="ctrl">
                <div class="ctrl-lbl"><span>Ocean Mixed-Layer Depth</span><strong id="builder-val-depth">6.9 m</strong></div>
                <input id="builder-sld-depth" type="range" min="3" max="60" step="0.5" value="6.9" />
                <label class="chk" style="margin-top:3px">
                  <input id="builder-chk-autodepth" type="checkbox" checked />
                  Auto-scale ocean depth for Earth-like ITCZ swing
                </label>
              </div>
              <label class="chk" style="margin-top:4px">
                <input id="builder-chk-diurnal" type="checkbox" checked />
                24-Hour Rotating Sun (Diurnal Cycle)
              </label>
            </div>
          </div>

          <div id="setup-right-probe" class="card">
            <div class="card-hdr">
              <h2>Surface Probe (Click Globe)</h2>
              <label class="chk"><input id="builder-chk-grid" type="checkbox" ${this.renderOpts.showGraticule ? 'checked' : ''} />Lat Grid</label>
            </div>
            <div id="builder-probe-box"></div>
          </div>
        </div>
      </div>

      <!-- =============================================================== -->
      <!-- MODE 2: CLEAN WEATHER SIMULATION WORKBENCH                      -->
      <!-- =============================================================== -->
      <div id="view-simulation" style="display:none">
        <div class="hud-col hud-left sim-left">
          <div class="card">
            <h2>Time &amp; Seasonal Controls</h2>
            <div id="clock-banner" class="clock-banner">
              <div class="clock-main">Initializing Atmosphere...</div>
              <div class="clock-sub">12-level WebGPU Hydrostatic Primitive Equations</div>
            </div>
            <div class="btn-row" style="margin-bottom:6px">
              <button id="btn-pause" class="primary">Pause</button>
              <span id="speed-btns" class="btn-row"></span>
            </div>
            <div class="btn-row">
              <button id="btn-spin10">Spin Up +10d</button>
              <button id="btn-flip45">Flip Season +45d</button>
            </div>
            <div id="jump-status" class="jump-status"></div>
          </div>

          <div class="card">
            <h2>Simulation Config</h2>
            <div id="sim-planet-badge" class="planet-badge"></div>
            <div class="ctrl">
              <div class="ctrl-lbl"><span>Compute Backend</span><strong id="sim-backend-lbl">GPU (WGSL)</strong></div>
              <div id="sim-backend-btns" class="btn-row"></div>
            </div>
            <div class="ctrl">
              <div class="ctrl-lbl"><span>Grid Size</span><strong id="sim-res-lbl">C${this.resolution}</strong></div>
              <div id="sim-res-btns" class="btn-row"></div>
            </div>
            <div class="divider">
              <div class="ctrl">
                <div class="ctrl-lbl"><span>Axial Tilt (Obliquity)</span><strong id="sim-val-tilt">23.4°</strong></div>
                <input id="sim-sld-tilt" type="range" min="0" max="35" step="0.5" value="23.4" />
              </div>
              <div class="ctrl">
                <div class="ctrl-lbl"><span>Orbital Year Length</span><strong id="sim-val-year">90 d</strong></div>
                <input id="sim-sld-year" type="range" min="30" max="365" step="5" value="90" />
              </div>
              <div class="ctrl">
                <div class="ctrl-lbl"><span>Ocean Mixed-Layer Depth</span><strong id="sim-val-depth">6.9 m</strong></div>
                <input id="sim-sld-depth" type="range" min="3" max="60" step="0.5" value="6.9" />
                <label class="chk" style="margin-top:3px">
                  <input id="sim-chk-autodepth" type="checkbox" checked />
                  Auto-scale ocean depth
                </label>
              </div>
              <label class="chk" style="margin-top:4px">
                <input id="sim-chk-diurnal" type="checkbox" checked />
                24-Hour Rotating Sun (Diurnal Cycle)
              </label>
            </div>
          </div>

          <div class="card">
            <h2>Checkpoint &amp; Native Server</h2>
            <input id="inp-ckpt-file" type="file" accept=".wsck,.bin" style="display:none" />
            <div class="btn-row" style="margin-bottom:7px">
              <button id="btn-export-ckpt" title="Export lossless WSCK v1 float32 checkpoint (compatible across WGSL, WASM &amp; Linux AVX2 server)">Export .wsck</button>
              <button id="btn-import-ckpt" title="Import a WSCK v1 checkpoint into the active backend">Import .wsck</button>
            </div>
            <div class="divider">
              <input id="inp-server-url" class="srv-input" type="text" value="http://127.0.0.1:8787" placeholder="http://&lt;server-host&gt;:8787" />
              <input id="inp-server-token" class="srv-input" type="password" value="" placeholder="Bearer token (optional)" />
              <div class="btn-row" style="margin-bottom:5px">
                <button id="btn-server-connect" title="Connect to live windsim_weather_server Owner God-View stream">Connect</button>
                <button id="btn-server-push" title="Capture current local simulation state (.wsck) and warm-start the remote Native AVX2 server">Push Local → Srv</button>
                <button id="btn-server-pull" title="Download remote server checkpoint (.wsck) and resume locally on WGSL/WASM">Pull Srv → Local</button>
              </div>
              <div id="srv-controls-row" class="btn-row" style="display:none; margin-top:4px">
                <button id="btn-srv-pause">Srv Pause</button>
                <button id="btn-srv-step" title="Advance server by 6 dynamics steps">+6 st</button>
                <button class="srv-spd-btn" data-rt="1">1×</button>
                <button class="srv-spd-btn" data-rt="24">24×</button>
                <button class="srv-spd-btn" data-rt="120">120×</button>
                <button class="srv-spd-btn" data-rt="0">Max</button>
              </div>
              <div id="ckpt-server-status" class="ckpt-status"></div>
            </div>
          </div>

          <div class="card">
            <h2>Solver Verification</h2>
            <div class="btn-row">
              <button id="btn-parity">3-Way Parity</button>
              <button id="btn-profile">GPU Profile</button>
            </div>
            <div id="parity-out" class="parity-out"></div>
          </div>
        </div>

        <div class="hud-col hud-right">
          <div class="card">
            <h2>Weather Visualization</h2>
            <div id="viz-btns" class="btn-row"></div>
            <div id="wind-level-box" class="stream-box" style="display:none; margin-top:6px">
              <div class="ctrl" style="margin-bottom:2px">
                <div class="ctrl-lbl"><span>Wind Altitude Layer</span><strong id="val-wind-level">${WIND_LEVEL_DEFS[this.renderOpts.windLevel]?.label ?? '10 m Surface'}</strong></div>
                <input id="sld-wind-level" type="range" min="0" max="${WIND_LEVEL_DEFS.length - 1}" step="1" value="${this.renderOpts.windLevel}" />
                <div class="wind-lvl-ticks"><span>10m</span><span>830</span><span>530</span><span>200</span><span>45 hPa</span></div>
              </div>
            </div>
            <div id="viz-legend" class="legend"></div>
            <div class="chk-grid">
              <label class="chk"><input id="chk-stream" type="checkbox" ${this.renderOpts.showStreamlines ? 'checked' : ''} />Wind Streamlines</label>
              <label class="chk"><input id="chk-clouds" type="checkbox" ${this.renderOpts.showClouds ? 'checked' : ''} />Clouds</label>
              <label class="chk"><input id="chk-iso" type="checkbox" ${this.renderOpts.showIsobars ? 'checked' : ''} />Isobars (4 hPa)</label>
              <label class="chk"><input id="chk-daynight" type="checkbox" ${this.renderOpts.showDayNight ? 'checked' : ''} />24h Day / Night</label>
              <label class="chk"><input id="chk-precip" type="checkbox" ${this.renderOpts.showPrecip ? 'checked' : ''} />Precipitation</label>
              <label class="chk"><input id="sim-chk-grid" type="checkbox" ${this.renderOpts.showGraticule ? 'checked' : ''} />Lat / Tropics Grid</label>
            </div>
            <div class="stream-box">
              <div class="ctrl">
                <div class="ctrl-lbl"><span>Streamline Density</span><strong id="val-stream-density">${initDensityK}k</strong></div>
                <input id="sld-stream-density" type="range" min="${MIN_STREAMLINES}" max="${MAX_STREAMLINES}" step="5000" value="${this.renderOpts.streamlineCount}" />
              </div>
              <div class="ctrl" style="margin-bottom:3px">
                <div class="ctrl-lbl"><span>Streamline Length</span><strong id="val-stream-length">${initLength}×</strong></div>
                <input id="sld-stream-length" type="range" min="0.5" max="4.0" step="0.1" value="${initLength}" />
              </div>
            </div>
          </div>

          <div class="card">
            <h2>Global Atmospheric Telemetry</h2>
            <div id="telemetry-grid" class="stat-grid"></div>
            <canvas id="zonal-canvas" class="zonal-canvas" width="316" height="116"></canvas>
          </div>

          <div class="card">
            <h2>Weather Station Probe (Click Globe)</h2>
            <div id="sim-probe-box"></div>
          </div>
        </div>
      </div>

      <div id="hint-bar" class="hint-bar"></div>
    `;

    // Bind top bar
    this.topSeedChipEl = this.root.querySelector('#top-seed-chip')!;
    this.topModePillEl = this.root.querySelector('#top-mode-pill')!;
    this.topSwitchBtn = this.root.querySelector('#top-switch-btn') as HTMLButtonElement;
    this.hintBarEl = this.root.querySelector('#hint-bar')!;
    this.builderViewEl = this.root.querySelector('#view-builder')!;
    this.simViewEl = this.root.querySelector('#view-simulation')!;

    this.topSwitchBtn.onclick = () => {
      if (this.mode === 'builder') {
        if (this.setupTab === 'new') {
          const parsed = parseInt(this.seedInput.value, 10);
          if (Number.isFinite(parsed) && parsed >= 1) this.params.seed = parsed;
          this.cb.onBuildAtmosphere({ ...this.params }, this.resolution);
        } else if (this.setupTab === 'checkpoint') {
          this.setupResumeCkptBtn.click();
        } else {
          this.setupConnectServerBtn.click();
        }
      } else {
        this.cb.onReturnToPreview();
      }
    };

    // Bind 3-tab Setup workbench refs
    this.setupLeftNewEl = this.root.querySelector('#setup-left-new')!;
    this.setupLeftCkptEl = this.root.querySelector('#setup-left-ckpt')!;
    this.setupLeftServerEl = this.root.querySelector('#setup-left-server')!;
    this.setupRightGeoEl = this.root.querySelector('#setup-right-geo')!;
    this.setupRightClimateEl = this.root.querySelector('#setup-right-climate')!;
    this.setupRightCkptEl = this.root.querySelector('#setup-right-ckpt')!;
    this.setupRightServerEl = this.root.querySelector('#setup-right-server')!;
    this.setupRightProbeEl = this.root.querySelector('#setup-right-probe')!;
    this.ckptDropzoneEl = this.root.querySelector('#ckpt-dropzone')!;
    this.setupCkptFileInput = this.root.querySelector('#inp-setup-ckpt-file') as HTMLInputElement;
    this.setupResumeCkptBtn = this.root.querySelector('#btn-setup-resume-ckpt') as HTMLButtonElement;
    this.setupCkptStatusEl = this.root.querySelector('#setup-ckpt-status')!;
    this.setupCkptSummaryEl = this.root.querySelector('#setup-ckpt-summary')!;
    this.setupServerUrlInput = this.root.querySelector('#setup-server-url') as HTMLInputElement;
    this.setupServerTokenInput = this.root.querySelector('#setup-server-token') as HTMLInputElement;
    this.setupProbeServerBtn = this.root.querySelector('#btn-setup-probe') as HTMLButtonElement;
    this.setupConnectServerBtn = this.root.querySelector('#btn-setup-connect') as HTMLButtonElement;
    this.setupServerStatusEl = this.root.querySelector('#setup-server-status')!;
    this.setupServerPreviewEl = this.root.querySelector('#setup-server-preview')!;

    this.setupTabBtns = [
      { id: 'new', el: this.root.querySelector('#tab-setup-new') as HTMLButtonElement },
      { id: 'checkpoint', el: this.root.querySelector('#tab-setup-ckpt') as HTMLButtonElement },
      { id: 'server', el: this.root.querySelector('#tab-setup-server') as HTMLButtonElement },
    ];
    for (const tb of this.setupTabBtns) {
      tb.el.onclick = () => {
        if (this.setupTab === tb.id) return;
        this.setupTab = tb.id;
        this.applySetupTabView(true);
      };
    }

    // Bind Planet Builder refs
    const presetGrid = this.root.querySelector('#preset-grid')!;
    this.presetHintEl = this.root.querySelector('#preset-hint')!;
    for (const preset of PLANET_LANDMASS_PRESETS) {
      const btn = document.createElement('button');
      btn.className = 'preset-btn';
      btn.textContent = preset.label;
      btn.title = preset.summary;
      btn.onclick = () => {
        Object.assign(this.params, preset.fields);
        this.emitLandmassPreview();
      };
      this.presetButtons.set(preset.id, btn);
      presetGrid.appendChild(btn);
    }

    this.seedInput = this.root.querySelector('#inp-seed') as HTMLInputElement;
    this.oceanSlider = this.root.querySelector('#sld-ocean') as HTMLInputElement;
    this.oceanValEl = this.root.querySelector('#val-ocean')!;
    this.platesSlider = this.root.querySelector('#sld-plates') as HTMLInputElement;
    this.platesValEl = this.root.querySelector('#val-plates')!;
    this.continentsSlider = this.root.querySelector('#sld-continents') as HTMLInputElement;
    this.continentsValEl = this.root.querySelector('#val-continents')!;
    this.spreadSlider = this.root.querySelector('#sld-spread') as HTMLInputElement;
    this.spreadValEl = this.root.querySelector('#val-spread')!;
    this.roughSlider = this.root.querySelector('#sld-rough') as HTMLInputElement;
    this.roughValEl = this.root.querySelector('#val-rough')!;
    this.mountainSlider = this.root.querySelector('#sld-mountain') as HTMLInputElement;
    this.mountainValEl = this.root.querySelector('#val-mountain')!;
    this.islandDensitySlider = this.root.querySelector('#sld-isl-density') as HTMLInputElement;
    this.islandDensityValEl = this.root.querySelector('#val-isl-density')!;
    this.islandArcSlider = this.root.querySelector('#sld-isl-arc') as HTMLInputElement;
    this.islandArcValEl = this.root.querySelector('#val-isl-arc')!;
    this.islandScaleSlider = this.root.querySelector('#sld-isl-scale') as HTMLInputElement;
    this.islandScaleValEl = this.root.querySelector('#val-isl-scale')!;

    this.builderResLblEl = this.root.querySelector('#builder-res-lbl')!;
    this.builderGeoGridEl = this.root.querySelector('#builder-geo-grid')!;
    this.latLandCanvas = this.root.querySelector('#lat-land-canvas') as HTMLCanvasElement;
    this.builderTiltSlider = this.root.querySelector('#builder-sld-tilt') as HTMLInputElement;
    this.builderTiltValEl = this.root.querySelector('#builder-val-tilt')!;
    this.builderYearSlider = this.root.querySelector('#builder-sld-year') as HTMLInputElement;
    this.builderYearValEl = this.root.querySelector('#builder-val-year')!;
    this.builderDepthSlider = this.root.querySelector('#builder-sld-depth') as HTMLInputElement;
    this.builderDepthValEl = this.root.querySelector('#builder-val-depth')!;
    this.builderAutoDepthCheck = this.root.querySelector('#builder-chk-autodepth') as HTMLInputElement;
    this.builderDiurnalCheck = this.root.querySelector('#builder-chk-diurnal') as HTMLInputElement;
    this.builderGridCheck = this.root.querySelector('#builder-chk-grid') as HTMLInputElement;
    this.builderProbeEl = this.root.querySelector('#builder-probe-box')!;

    // Bind Simulation Mode refs
    this.clockBannerEl = this.root.querySelector('#clock-banner')!;
    this.pauseBtn = this.root.querySelector('#btn-pause') as HTMLButtonElement;
    this.jumpStatusEl = this.root.querySelector('#jump-status')!;
    this.simPlanetBadgeEl = this.root.querySelector('#sim-planet-badge')!;
    this.simBackendLblEl = this.root.querySelector('#sim-backend-lbl')!;
    this.simResLblEl = this.root.querySelector('#sim-res-lbl')!;
    this.simTiltSlider = this.root.querySelector('#sim-sld-tilt') as HTMLInputElement;
    this.simTiltValEl = this.root.querySelector('#sim-val-tilt')!;
    this.simYearSlider = this.root.querySelector('#sim-sld-year') as HTMLInputElement;
    this.simYearValEl = this.root.querySelector('#sim-val-year')!;
    this.simDepthSlider = this.root.querySelector('#sim-sld-depth') as HTMLInputElement;
    this.simDepthValEl = this.root.querySelector('#sim-val-depth')!;
    this.simAutoDepthCheck = this.root.querySelector('#sim-chk-autodepth') as HTMLInputElement;
    this.simDiurnalCheck = this.root.querySelector('#sim-chk-diurnal') as HTMLInputElement;
    this.parityOutEl = this.root.querySelector('#parity-out')!;
    this.profileBtn = this.root.querySelector('#btn-profile') as HTMLButtonElement;
    this.ckptFileInput = this.root.querySelector('#inp-ckpt-file') as HTMLInputElement;
    this.ckptStatusEl = this.root.querySelector('#ckpt-server-status')!;
    this.exportCkptBtn = this.root.querySelector('#btn-export-ckpt') as HTMLButtonElement;
    this.importCkptBtn = this.root.querySelector('#btn-import-ckpt') as HTMLButtonElement;
    this.serverUrlInput = this.root.querySelector('#inp-server-url') as HTMLInputElement;
    this.serverTokenInput = this.root.querySelector('#inp-server-token') as HTMLInputElement;
    this.serverConnectBtn = this.root.querySelector('#btn-server-connect') as HTMLButtonElement;
    this.serverPushBtn = this.root.querySelector('#btn-server-push') as HTMLButtonElement;
    this.serverPullBtn = this.root.querySelector('#btn-server-pull') as HTMLButtonElement;
    this.serverControlsRowEl = this.root.querySelector('#srv-controls-row')!;
    this.serverPauseBtn = this.root.querySelector('#btn-srv-pause') as HTMLButtonElement;
    this.serverStepBtn = this.root.querySelector('#btn-srv-step') as HTMLButtonElement;
    this.serverSpeedBtns = [];
    this.root.querySelectorAll('.srv-spd-btn').forEach((node) => {
      const el = node as HTMLButtonElement;
      const rt = parseFloat(el.dataset.rt ?? '24');
      this.serverSpeedBtns.push({ rt, el });
    });
    this.legendEl = this.root.querySelector('#viz-legend')!;
    this.windLevelBoxEl = this.root.querySelector('#wind-level-box')!;
    this.windLevelSlider = this.root.querySelector('#sld-wind-level') as HTMLInputElement;
    this.windLevelValEl = this.root.querySelector('#val-wind-level')!;
    this.simCloudsCheck = this.root.querySelector('#chk-clouds') as HTMLInputElement;
    this.simIsoCheck = this.root.querySelector('#chk-iso') as HTMLInputElement;
    this.simPrecipCheck = this.root.querySelector('#chk-precip') as HTMLInputElement;
    this.simGridCheck = this.root.querySelector('#sim-chk-grid') as HTMLInputElement;
    this.streamDensitySlider = this.root.querySelector('#sld-stream-density') as HTMLInputElement;
    this.streamDensityValEl = this.root.querySelector('#val-stream-density')!;
    this.streamLengthSlider = this.root.querySelector('#sld-stream-length') as HTMLInputElement;
    this.streamLengthValEl = this.root.querySelector('#val-stream-length')!;
    this.telemetryEl = this.root.querySelector('#telemetry-grid')!;
    this.zonalCanvas = this.root.querySelector('#zonal-canvas') as HTMLCanvasElement;
    this.simProbeEl = this.root.querySelector('#sim-probe-box')!;

    this.updateProbe(null);

    // Resolution buttons in Builder Mode (instant landmass preview)
    const builderResWrap = this.root.querySelector('#builder-res-btns')!;
    for (const rc of GRID_CHOICES) {
      const b = document.createElement('button');
      b.textContent = rc.fullLbl;
      b.onclick = () => {
        this.resolution = rc.n;
        this.emitLandmassPreview();
      };
      this.builderResButtons.push({ n: rc.n, el: b });
      builderResWrap.appendChild(b);
    }

    // Compute Backend selector in Simulation Mode (GPU WGSL · WASM C++ Highway · CPU Ref)
    const backendChoices: { id: WeatherBackend; lbl: string }[] = [
      { id: 'gpu', lbl: 'GPU (WGSL)' },
      { id: 'wasm', lbl: 'WASM (Hwy)' },
      { id: 'cpu', lbl: 'CPU Ref' },
    ];
    const simBackendWrap = this.root.querySelector('#sim-backend-btns')!;
    const setupCkptBackendWrap = this.root.querySelector('#setup-ckpt-backend-btns')!;
    for (const bc of backendChoices) {
      const b = document.createElement('button');
      b.textContent = bc.lbl;
      if (bc.id === this.activeBackend) b.classList.add('active');
      b.onclick = () => {
        if (this.activeBackend === bc.id) return;
        this.cb.onBackendChange(bc.id);
      };
      this.simBackendButtons.push({ id: bc.id, el: b });
      simBackendWrap.appendChild(b);

      const sb = document.createElement('button');
      sb.textContent = bc.lbl;
      if (bc.id === this.activeBackend) sb.classList.add('active');
      sb.onclick = () => {
        this.activeBackend = bc.id;
        for (const item of this.setupCkptBackendBtns) {
          item.el.classList.toggle('active', item.id === bc.id);
        }
        for (const item of this.simBackendButtons) {
          item.el.classList.toggle('active', item.id === bc.id);
        }
      };
      this.setupCkptBackendBtns.push({ id: bc.id, el: sb });
      setupCkptBackendWrap.appendChild(sb);
    }

    // Restore persisted server URL (never persist Bearer token) & sync Setup <-> Simulation inputs
    try {
      const savedUrl = localStorage.getItem('windsim_weather_server_url');
      if (savedUrl && savedUrl.trim()) {
        this.setupServerUrlInput.value = savedUrl;
        this.serverUrlInput.value = savedUrl;
      }
    } catch {
      // ignore storage restrictions
    }
    const syncUrl = (val: string, other: HTMLInputElement) => {
      other.value = val;
      try {
        localStorage.setItem('windsim_weather_server_url', val.trim());
      } catch {
        // ignore
      }
    };
    this.setupServerUrlInput.oninput = () => syncUrl(this.setupServerUrlInput.value, this.serverUrlInput);
    this.serverUrlInput.oninput = () => syncUrl(this.serverUrlInput.value, this.setupServerUrlInput);
    this.setupServerTokenInput.oninput = () => {
      this.serverTokenInput.value = this.setupServerTokenInput.value;
    };
    this.serverTokenInput.oninput = () => {
      this.setupServerTokenInput.value = this.serverTokenInput.value;
    };

    // Setup Tab 2: Load .wsck dropzone, file staging & resume
    const stageCheckpointFile = async (file: File) => {
      this.setupCkptStatusEl.textContent = `Validating ${file.name}...`;
      try {
        const bytes = new Uint8Array(await file.arrayBuffer());
        const info = this.cb.onPreviewCheckpoint(bytes, file.name);
        this.stagedCheckpointBytes = bytes;
        this.stagedCheckpointInfo = info;
        this.renderCheckpointPreviewCard(info);
        this.setupCkptStatusEl.textContent = `Ready: ${file.name} (C${info.gridN} · Day ${(info.simTimeSec / 86400).toFixed(2)} · Step ${info.stepCount})`;
      } catch (err) {
        this.stagedCheckpointBytes = null;
        this.stagedCheckpointInfo = null;
        this.renderCheckpointPreviewCard(null);
        this.setupCkptStatusEl.textContent = `Invalid checkpoint: ${String(err)}`;
      }
    };
    this.ckptDropzoneEl.onclick = () => {
      this.setupCkptFileInput.value = '';
      this.setupCkptFileInput.click();
    };
    this.setupCkptFileInput.onchange = () => {
      const f = this.setupCkptFileInput.files?.[0];
      if (f) void stageCheckpointFile(f);
    };
    this.ckptDropzoneEl.ondragover = (e) => {
      e.preventDefault();
      this.ckptDropzoneEl.classList.add('dragover');
    };
    this.ckptDropzoneEl.ondragleave = () => {
      this.ckptDropzoneEl.classList.remove('dragover');
    };
    this.ckptDropzoneEl.ondrop = (e) => {
      e.preventDefault();
      this.ckptDropzoneEl.classList.remove('dragover');
      const f = e.dataTransfer?.files?.[0];
      if (f) void stageCheckpointFile(f);
    };
    this.setupResumeCkptBtn.onclick = async () => {
      if (!this.stagedCheckpointBytes) return;
      this.setupResumeCkptBtn.disabled = true;
      this.setupCkptStatusEl.textContent = `Resuming checkpoint on ${this.activeBackend.toUpperCase()}...`;
      try {
        const msg = await this.cb.onResumeCheckpoint(this.stagedCheckpointBytes, this.activeBackend);
        this.ckptStatusEl.textContent = msg;
        this.setupCkptStatusEl.textContent = msg;
      } catch (err) {
        this.setupCkptStatusEl.textContent = `Resume failed: ${String(err)}`;
        this.setupResumeCkptBtn.disabled = false;
      }
    };

    // Setup Tab 3: Probe Server & direct Connect without starting local simulation
    this.setupProbeServerBtn.onclick = async () => {
      this.setupProbeServerBtn.disabled = true;
      this.setupServerStatusEl.textContent = 'Probing server /api/status...';
      try {
        const { status, latencyMs } = await this.cb.onProbeServer(
          this.setupServerUrlInput.value,
          this.setupServerTokenInput.value,
        );
        this.renderServerPreviewCard(status, latencyMs);
        this.setupServerStatusEl.textContent = `Online: ${status.server.target} (${status.server.threads}T) · C${status.world.gridN} · Day ${(status.world.simTimeSec / 86400).toFixed(2)} (${latencyMs.toFixed(0)} ms)`;
      } catch (err) {
        this.renderServerPreviewCard(null);
        this.setupServerStatusEl.textContent = `Probe failed: ${String(err)}`;
      } finally {
        this.setupProbeServerBtn.disabled = false;
      }
    };
    this.setupConnectServerBtn.onclick = async () => {
      this.setupConnectServerBtn.disabled = true;
      this.setupServerStatusEl.textContent = 'Connecting to server Owner God-View stream...';
      try {
        await this.cb.onServerConnectToggle(
          this.setupServerUrlInput.value,
          this.setupServerTokenInput.value,
        );
      } catch (err) {
        this.setupServerStatusEl.textContent = `Connect failed: ${String(err)}`;
      } finally {
        this.setupConnectServerBtn.disabled = false;
      }
    };

    this.renderCheckpointPreviewCard(this.stagedCheckpointInfo);
    this.renderServerPreviewCard(null);
    this.applySetupTabView(false);

    // Resolution buttons in Simulation Mode (rebuilds live atmosphere on new grid size)
    const simResWrap = this.root.querySelector('#sim-res-btns')!;
    for (const rc of GRID_CHOICES) {
      const b = document.createElement('button');
      b.textContent = rc.fullLbl;
      b.onclick = () => {
        if (this.resolution === rc.n) return;
        this.resolution = rc.n;
        this.refreshResolutionButtons();
        this.cb.onBuildAtmosphere({ ...this.params }, this.resolution);
      };
      this.simResButtons.push({ n: rc.n, el: b });
      simResWrap.appendChild(b);
    }

    // Builder seed & landmass sliders
    const triggerFromSeed = () => {
      const parsed = parseInt(this.seedInput.value, 10);
      if (!Number.isFinite(parsed) || parsed < 1) return;
      this.params.seed = parsed;
      this.emitLandmassPreview();
    };
    this.seedInput.onchange = triggerFromSeed;
    this.seedInput.oninput = triggerFromSeed;

    (this.root.querySelector('#btn-shuffle-seed') as HTMLButtonElement).onclick = () => {
      this.params.seed = Math.floor(Math.random() * 999999) + 1;
      this.emitLandmassPreview();
    };

    this.oceanSlider.oninput = () => {
      this.params.oceanFraction = parseInt(this.oceanSlider.value, 10) / 100;
      this.emitLandmassPreview();
    };
    this.platesSlider.oninput = () => {
      this.params.numPlates = parseInt(this.platesSlider.value, 10);
      this.emitLandmassPreview();
    };
    this.continentsSlider.oninput = () => {
      this.params.continentCount = parseInt(this.continentsSlider.value, 10);
      this.emitLandmassPreview();
    };
    this.spreadSlider.oninput = () => {
      this.params.continentSpread = parseInt(this.spreadSlider.value, 10) / 100;
      this.emitLandmassPreview();
    };
    this.roughSlider.oninput = () => {
      this.params.coastRoughness = parseInt(this.roughSlider.value, 10) / 100;
      this.emitLandmassPreview();
    };
    this.mountainSlider.oninput = () => {
      this.params.maxMountainM = parseInt(this.mountainSlider.value, 10);
      this.emitLandmassPreview();
    };
    this.islandDensitySlider.oninput = () => {
      this.params.islandDensity = parseInt(this.islandDensitySlider.value, 10) / 100;
      this.emitLandmassPreview();
    };
    this.islandArcSlider.oninput = () => {
      this.params.islandArcStrength = parseInt(this.islandArcSlider.value, 10) / 100;
      this.emitLandmassPreview();
    };
    this.islandScaleSlider.oninput = () => {
      this.params.islandScale = parseFloat(this.islandScaleSlider.value);
      this.emitLandmassPreview();
    };

    // Bind climate controls (mirrored across Builder & Simulation panels)
    const bindClimatePair = (
      tiltSld: HTMLInputElement,
      yearSld: HTMLInputElement,
      depthSld: HTMLInputElement,
      autoChk: HTMLInputElement,
      diurnalChk: HTMLInputElement,
    ) => {
      tiltSld.oninput = () => {
        this.params.axialTiltDeg = parseFloat(tiltSld.value);
        this.emitClimateUpdate();
      };
      yearSld.oninput = () => {
        this.params.yearDays = parseInt(yearSld.value, 10);
        if (this.params.autoScaleOceanDepth) {
          this.params.oceanMixedLayerM = computeScaledOceanDepth(this.params.yearDays);
        }
        this.emitClimateUpdate();
      };
      depthSld.oninput = () => {
        this.params.oceanMixedLayerM = parseFloat(depthSld.value);
        this.emitClimateUpdate();
      };
      autoChk.onchange = () => {
        this.params.autoScaleOceanDepth = autoChk.checked;
        if (this.params.autoScaleOceanDepth) {
          this.params.oceanMixedLayerM = computeScaledOceanDepth(this.params.yearDays);
        }
        this.emitClimateUpdate();
      };
      diurnalChk.onchange = () => {
        this.params.diurnalCycle = diurnalChk.checked;
        this.emitClimateUpdate();
      };
    };

    bindClimatePair(
      this.builderTiltSlider,
      this.builderYearSlider,
      this.builderDepthSlider,
      this.builderAutoDepthCheck,
      this.builderDiurnalCheck,
    );
    bindClimatePair(
      this.simTiltSlider,
      this.simYearSlider,
      this.simDepthSlider,
      this.simAutoDepthCheck,
      this.simDiurnalCheck,
    );

    // Synced graticule toggle across both modes
    const setGraticule = (checked: boolean) => {
      this.renderOpts.showGraticule = checked;
      this.builderGridCheck.checked = checked;
      this.simGridCheck.checked = checked;
      this.cb.onRenderOptionsChange({ ...this.renderOpts });
    };
    this.builderGridCheck.onchange = () => setGraticule(this.builderGridCheck.checked);
    this.simGridCheck.onchange = () => setGraticule(this.simGridCheck.checked);

    // Simulation speed & time buttons
    const speedWrap = this.root.querySelector('#speed-btns')!;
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

    this.pauseBtn.onclick = () => {
      const paused = this.cb.onTogglePause();
      this.pauseBtn.textContent = paused ? 'Resume' : 'Pause';
    };
    (this.root.querySelector('#btn-spin10') as HTMLButtonElement).onclick = () => this.cb.onJumpDays(10);
    (this.root.querySelector('#btn-flip45') as HTMLButtonElement).onclick = () =>
      this.cb.onJumpDays(Math.round(this.params.yearDays * 0.5));

    // Diagnostics
    (this.root.querySelector('#btn-parity') as HTMLButtonElement).onclick = async () => {
      this.parityOutEl.textContent = 'Running C16 3-way CPU · WASM · GPU parity benchmark...';
      try {
        this.parityOutEl.textContent = await this.cb.onRunParityCheck();
      } catch (err) {
        this.parityOutEl.textContent = `Parity error: ${String(err)}`;
      }
    };
    this.profileBtn.onclick = async () => {
      this.profileBtn.disabled = true;
      this.parityOutEl.textContent = `Profiling active C${this.resolution}×12 (${this.activeBackendLabel})...`;
      try {
        this.parityOutEl.textContent = await this.cb.onRunGpuProfile();
      } catch (err) {
        this.parityOutEl.textContent = `Profile error: ${String(err)}`;
      } finally {
        this.profileBtn.disabled = this.mode !== 'simulation';
      }
    };

    // Checkpoint Export & Import (.wsck) inside Simulation Mode
    this.importCkptBtn.onclick = () => {
      this.ckptFileInput.value = '';
      this.ckptFileInput.click();
    };
    this.ckptFileInput.onchange = async () => {
      const file = this.ckptFileInput.files?.[0];
      if (!file) return;
      this.ckptStatusEl.textContent = `Importing ${file.name}...`;
      try {
        const bytes = new Uint8Array(await file.arrayBuffer());
        this.ckptStatusEl.textContent = await this.cb.onImportCheckpoint(bytes, file.name);
      } catch (err) {
        this.ckptStatusEl.textContent = `Import failed: ${String(err)}`;
      }
    };
    this.exportCkptBtn.onclick = async () => {
      this.exportCkptBtn.disabled = true;
      this.ckptStatusEl.textContent = 'Exporting lossless WSCK v1 checkpoint...';
      try {
        this.ckptStatusEl.textContent = await this.cb.onExportCheckpoint();
      } catch (err) {
        this.ckptStatusEl.textContent = `Export failed: ${String(err)}`;
      } finally {
        this.exportCkptBtn.disabled = false;
      }
    };

    // Remote Authoritative Native Server Monitor & Control
    this.serverConnectBtn.onclick = async () => {
      this.serverConnectBtn.disabled = true;
      try {
        await this.cb.onServerConnectToggle(this.serverUrlInput.value, this.serverTokenInput.value);
      } catch (err) {
        this.ckptStatusEl.textContent = `Server error: ${String(err)}`;
      } finally {
        this.serverConnectBtn.disabled = false;
      }
    };
    this.serverPushBtn.onclick = async () => {
      this.serverPushBtn.disabled = true;
      this.ckptStatusEl.textContent = 'Capturing local WSCK & pushing to server...';
      try {
        this.ckptStatusEl.textContent = await this.cb.onServerPushLocal(
          this.serverUrlInput.value,
          this.serverTokenInput.value,
        );
      } catch (err) {
        this.ckptStatusEl.textContent = `Push failed: ${String(err)}`;
      } finally {
        this.serverPushBtn.disabled = false;
      }
    };
    this.serverPullBtn.onclick = async () => {
      this.serverPullBtn.disabled = true;
      this.ckptStatusEl.textContent = 'Downloading server WSCK checkpoint...';
      try {
        this.ckptStatusEl.textContent = await this.cb.onServerPullToLocal(
          this.serverUrlInput.value,
          this.serverTokenInput.value,
        );
      } catch (err) {
        this.ckptStatusEl.textContent = `Pull failed: ${String(err)}`;
      } finally {
        this.serverPullBtn.disabled = false;
      }
    };
    this.serverPauseBtn.onclick = async () => {
      if (!this.serverConnected) return;
      try {
        await this.cb.onServerControl({ paused: !this.serverPaused });
      } catch (err) {
        this.ckptStatusEl.textContent = `Control failed: ${String(err)}`;
      }
    };
    this.serverStepBtn.onclick = async () => {
      if (!this.serverConnected) return;
      try {
        await this.cb.onServerControl({ step: 6 });
      } catch (err) {
        this.ckptStatusEl.textContent = `Step failed: ${String(err)}`;
      }
    };
    for (const item of this.serverSpeedBtns) {
      item.el.onclick = async () => {
        if (!this.serverConnected) return;
        try {
          await this.cb.onServerControl({ speedRt: item.rt });
        } catch (err) {
          this.ckptStatusEl.textContent = `Speed control failed: ${String(err)}`;
        }
      };
    }

    // Visualization modes, Wind Altitude slider & layer toggles
    const vizWrap = this.root.querySelector('#viz-btns')!;
    for (const vm of VIZ_MODES) {
      const b = document.createElement('button');
      b.textContent = vm.label;
      if (vm.id === this.renderOpts.vizMode) b.classList.add('active');
      b.onclick = () => {
        this.renderOpts.vizMode = vm.id;
        this.vizButtons.forEach((x) => x.classList.remove('active'));
        b.classList.add('active');
        this.updateVizModeControls();
        this.cb.onRenderOptionsChange({ ...this.renderOpts });
      };
      this.vizButtons.push(b);
      vizWrap.appendChild(b);
    }

    this.windLevelSlider.oninput = () => {
      const lvl = Math.max(0, Math.min(WIND_LEVEL_DEFS.length - 1, parseInt(this.windLevelSlider.value, 10)));
      this.renderOpts.windLevel = lvl;
      this.windLevelValEl.textContent = WIND_LEVEL_DEFS[lvl].label;
      this.updateVizLegend();
      this.cb.onRenderOptionsChange({ ...this.renderOpts });
    };

    const bindRenderChk = (id: string, key: keyof GlobeRenderOptions) => {
      const el = this.root.querySelector(id) as HTMLInputElement;
      el.onchange = () => {
        if (el.disabled) return;
        (this.renderOpts[key] as boolean) = el.checked;
        if (key === 'showStreamlines') this.updateStreamlineSliderState();
        this.cb.onRenderOptionsChange({ ...this.renderOpts });
      };
    };
    bindRenderChk('#chk-stream', 'showStreamlines');
    bindRenderChk('#chk-clouds', 'showClouds');
    bindRenderChk('#chk-iso', 'showIsobars');
    bindRenderChk('#chk-daynight', 'showDayNight');
    bindRenderChk('#chk-precip', 'showPrecip');

    this.updateVizModeControls();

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
  }
}
