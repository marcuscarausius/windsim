// WindSim Global NWP Column Physics (WGSL Compute) — 12-Level Hybrid Sigma-P
// - Orbital + 24h rotating-sun (or diurnal-mean) insolation
// - Interactive 2-stream gray SW/LW radiation (layer-by-layer water vapor + high/mid/low clouds)
// - Realistic Charnock marine drag & WISHE-ready surface fluxes + 12-level implicit Thomas PBL
// - Large-scale saturation condensation + exact-LCL entraining-plume deep & shallow convection
//   (free-tropospheric deep heating, trade-inversion-capped shallow cumulus at k=8..11)
// - Native parcel CAPE, CIN, shear & subgrid thunderstorm / squall intensity
// - Slab ocean (with ocean-only horizontal heat diffusion) + land soil moisture bucket
// Strictly 5 storage buffers (<= 8 WebGPU limit).

const NUM_LEVELS: u32 = 12u;
const K_SFC: u32 = 11u;
const K_SHALLOW_TOP: u32 = 8u;
const K_700: u32 = 6u;
const K_500: u32 = 5u;
const K_SHEAR_TOP: u32 = 3u;

const R_DRY: f32 = 287.05;
const R_VAPOR: f32 = 461.5;
const EPS_VAPOR: f32 = 0.6219935;
const CP_DRY: f32 = 1004.5;
const KAPPA: f32 = 0.28576406;
const L_VAPOR: f32 = 2501000.0;
const GRAVITY: f32 = 9.80665;
const STEFAN_BOLTZMANN: f32 = 5.670374e-8;
const P_REF: f32 = 100000.0;
const RHO_WATER: f32 = 1025.0;
const CP_WATER: f32 = 3990.0;

struct PhysUniforms {
  numCells: u32,
  diurnalCycle: u32,
  pad0: u32,
  pad1: u32,
  dtPhys: f32,
  solarConst: f32,
  sunX: f32,
  sunY: f32,
  sunZ: f32,
  sinDecl: f32,
  cosDecl: f32,
  hOceanBase: f32,
  cLand: f32,
  kOceanDiff: f32,
  baroDtHr: f32,
  hOceanStorm: f32,
};

@group(0) @binding(0) var<uniform> u: PhysUniforms;
@group(0) @binding(1) var<storage, read> cellGeom: array<vec4<f32>>;
@group(0) @binding(2) var<storage, read> edgeGeom: array<vec4<f32>>;
@group(0) @binding(3) var<storage, read_write> statePool: array<vec4<f32>>;
@group(0) @binding(4) var<storage, read_write> surfPool: array<vec4<f32>>;
@group(0) @binding(5) var<storage, read_write> diag2d: array<vec4<f32>>;

fn hybridA(k: u32) -> f32 {
  switch (k) {
    case 0u: { return 0.020; }
    case 1u: { return 0.075; }
    case 2u: { return 0.145; }
    case 3u: { return 0.215; }
    case 4u: { return 0.260; }
    case 5u: { return 0.265; }
    case 6u: { return 0.235; }
    case 7u: { return 0.180; }
    case 8u: { return 0.125; }
    case 9u: { return 0.075; }
    case 10u: { return 0.035; }
    case 11u: { return 0.010; }
    default: { return 0.000; }
  }
}

fn hybridB(k: u32) -> f32 {
  switch (k) {
    case 0u: { return 0.000; }
    case 1u: { return 0.000; }
    case 2u: { return 0.005; }
    case 3u: { return 0.030; }
    case 4u: { return 0.095; }
    case 5u: { return 0.205; }
    case 6u: { return 0.355; }
    case 7u: { return 0.515; }
    case 8u: { return 0.660; }
    case 9u: { return 0.785; }
    case 10u: { return 0.885; }
    case 11u: { return 0.955; }
    default: { return 1.000; }
  }
}

fn levelPressures(ps: f32, k: u32) -> vec4<f32> {
  let pTop = hybridA(k) * P_REF + hybridB(k) * ps;
  let pBot = hybridA(k + 1u) * P_REF + hybridB(k + 1u) * ps;
  let dp = max(10.0, pBot - pTop);
  let lnRatio = log(pBot / max(1.0, pTop));
  let alpha = clamp(1.0 - (pTop / dp) * lnRatio, 1e-4, 0.99);
  let pMid = pBot * exp(-alpha);
  return vec4<f32>(pTop, pBot, dp, pMid);
}

fn satVaporPressure(tK: f32) -> f32 {
  let tC = clamp(tK - 273.15, -80.0, 60.0);
  return 611.2 * exp((17.67 * tC) / (tC + 243.5));
}

fn satSpecHumidity(tK: f32, pPa: f32) -> f32 {
  let es = min(0.5 * pPa, satVaporPressure(tK));
  return (EPS_VAPOR * es) / max(1.0, pPa - (1.0 - EPS_VAPOR) * es);
}

// Exact-LCL dry-to-moist adiabatic parcel lifting step from pPrev -> pCur
fn liftParcelStep(tPrev: f32, qPrev: f32, pPrev: f32, pCur: f32) -> vec2<f32> {
  let tDry = tPrev * pow(max(1e-6, pCur / pPrev), KAPPA);
  let qsDry = satSpecHumidity(tDry, pCur);
  if (qPrev <= qsDry) {
    return vec2<f32>(tDry, qPrev);
  }

  let qsPrev = satSpecHumidity(tPrev, pPrev);
  var pStart = pPrev;
  var tStart = tPrev;
  if (qPrev < qsPrev && qsPrev > qsDry * 1.0001) {
    let den = max(1e-6, log(qsPrev / max(1e-8, qsDry)));
    let fDry = clamp(log(qsPrev / max(1e-8, qPrev)) / den, 0.0, 1.0);
    pStart = pPrev * pow(max(1e-6, pCur / pPrev), fDry);
    tStart = tPrev * pow(max(1e-6, pStart / pPrev), KAPPA);
  }

  var tp = tStart;
  var pp = pStart;
  let dLnP = log(max(1e-6, pCur / pp)) * 0.5;
  for (var sub: u32 = 0u; sub < 2u; sub = sub + 1u) {
    let pMidSub = pp * exp(0.5 * dLnP);
    let qs1 = satSpecHumidity(tp, pp);
    let slope1 = (R_DRY * tp + L_VAPOR * qs1) / (CP_DRY + (L_VAPOR * L_VAPOR * qs1) / (R_VAPOR * tp * tp));
    let tSub = max(170.0, tp + 0.5 * dLnP * slope1);
    let qs2 = satSpecHumidity(tSub, pMidSub);
    let slope2 = (R_DRY * tSub + L_VAPOR * qs2) / (CP_DRY + (L_VAPOR * L_VAPOR * qs2) / (R_VAPOR * tSub * tSub));
    tp = max(170.0, tp + dLnP * slope2);
    pp = pp * exp(dLnP);
  }
  return vec2<f32>(tp, satSpecHumidity(tp, pCur));
}

fn solveTridiag12(
  arr: ptr<function, array<f32, 12>>,
  dp: ptr<function, array<f32, 12>>,
  kDiff: ptr<function, array<f32, 11>>,
  dtPhys: f32,
  sfcRate: f32,
  sfcTarget: f32,
) {
  var triA: array<f32, 12>;
  var triB: array<f32, 12>;
  var triC: array<f32, 12>;
  var triD: array<f32, 12>;

  for (var k: u32 = 0u; k < NUM_LEVELS; k = k + 1u) {
    let mK = (*dp)[k] / GRAVITY;
    var upC: f32 = 0.0;
    if (k > 0u) {
      upC = (dtPhys * (*kDiff)[k - 1u]) / mK;
    }
    var dnC: f32 = 0.0;
    if (k < K_SFC) {
      dnC = (dtPhys * (*kDiff)[k]) / mK;
    }
    var sfcC: f32 = 0.0;
    if (k == K_SFC) {
      sfcC = dtPhys * sfcRate;
    }
    triA[k] = -upC;
    triB[k] = 1.0 + upC + dnC + sfcC;
    triC[k] = -dnC;
    triD[k] = (*arr)[k] + sfcC * sfcTarget;
  }

  for (var k: u32 = 1u; k < NUM_LEVELS; k = k + 1u) {
    let w = triA[k] / triB[k - 1u];
    triB[k] = triB[k] - w * triC[k - 1u];
    triD[k] = triD[k] - w * triD[k - 1u];
  }

  (*arr)[K_SFC] = triD[K_SFC] / triB[K_SFC];
  for (var ki: i32 = 10; ki >= 0; ki = ki - 1) {
    let k = u32(ki);
    (*arr)[k] = (triD[k] - triC[k] * (*arr)[k + 1u]) / triB[k];
  }
}

// =========================================================================
// Pass P1: Ocean-only horizontal heat diffusion tendency into surfPool slot 3 .x
// =========================================================================
@compute @workgroup_size(64)
fn computeOceanHeatDiff(@builtin(global_invocation_id) gid: vec3<u32>) {
  let c = gid.x;
  if (c >= u.numCells) {
    return;
  }
  let cBase = c * 8u;
  let landFrac = cellGeom[cBase + 3u].y;
  let scratchIdx = 3u * u.numCells + c;
  var sc = surfPool[scratchIdx];

  if (landFrac > 0.5) {
    sc.x = 0.0;
    surfPool[scratchIdx] = sc;
    return;
  }

  let tsC = surfPool[c].y;
  let invArea = cellGeom[cBase + 2u].w;
  var lapT: f32 = 0.0;
  for (var d: u32 = 0u; d < 4u; d = d + 1u) {
    let eBase = (c * 4u + d) * 4u;
    let nb = u32(edgeGeom[eBase + 2u].w + 0.5);
    if (cellGeom[nb * 8u + 3u].y <= 0.5) {
      let wLap = cellGeom[cBase + 4u + d].w;
      lapT = lapT + wLap * (surfPool[nb].y - tsC);
    }
  }
  sc.x = u.kOceanDiff * lapT * invArea;
  surfPool[scratchIdx] = sc;
}

// =========================================================================
// Pass P2: Full 12-Level Column Physics & Sailing / Tropical Storm Diagnostics
// =========================================================================
@compute @workgroup_size(64)
fn stepColumnPhysics(@builtin(global_invocation_id) gid: vec3<u32>) {
  let c = gid.x;
  if (c >= u.numCells) {
    return;
  }

  let dtPhys = u.dtPhys;
  let cBase = c * 8u;
  let rC = cellGeom[cBase].xyz;
  let sinLat = cellGeom[cBase + 1u].w;
  let cosLat = sqrt(max(1e-8, 1.0 - sinLat * sinLat));
  let sProps = cellGeom[cBase + 3u];
  let elev = sProps.x;
  let landFrac = sProps.y;
  let baseAlbedo = sProps.z;
  let baseZ0 = sProps.w;

  let s2 = surfPool[c];
  let ps = s2.x;
  var tSfc = s2.y;
  var wSoil = s2.z;
  let scratchIdx = 3u * u.numCells + c;
  var sc3 = surfPool[scratchIdx];
  let ocnDiffRate = sc3.x;
  let wMaxSoil: f32 = 150.0;

  var pEdge: array<f32, 13>;
  var pMid: array<f32, 12>;
  var dp: array<f32, 12>;
  var exner: array<f32, 12>;
  var tAir: array<f32, 12>;
  var qAir: array<f32, 12>;
  var vx: array<f32, 12>;
  var vy: array<f32, 12>;
  var vz: array<f32, 12>;
  var zMid: array<f32, 12>;
  var cloudLvl: array<f32, 12>;
  var prevCloud: array<f32, 12>;

  for (var k: u32 = 0u; k < NUM_LEVELS; k = k + 1u) {
    let sIdx = (c * NUM_LEVELS + k) * 2u;
    let vt = statePool[sIdx];
    let qd = statePool[sIdx + 1u];

    let lp = levelPressures(ps, k);
    pEdge[k] = lp.x;
    dp[k] = lp.z;
    pMid[k] = lp.w;
    exner[k] = pow(max(1e-6, lp.w / P_REF), KAPPA);

    vx[k] = vt.x;
    vy[k] = vt.y;
    vz[k] = vt.z;
    tAir[k] = clamp(vt.w * exner[k], 160.0, 360.0);
    qAir[k] = max(0.0, qd.x);
    prevCloud[k] = clamp(qd.w, 0.0, 1.0);
  }
  pEdge[12u] = ps;

  // Hydrostatic layer heights AGL
  var zBot: f32 = 0.0;
  for (var ki: i32 = 11; ki >= 0; ki = ki - 1) {
    let k = u32(ki);
    let tv = tAir[k] * (1.0 + 0.608 * qAir[k]);
    let dz = ((R_DRY * tv) / GRAVITY) * log(pEdge[k + 1u] / max(1.0, pEdge[k]));
    zMid[k] = zBot + 0.5 * dz;
    zBot = zBot + dz;
  }

  // Diagnostic layer clouds (smooth subgrid RH curve + synoptic ascent/subsidence modulation
  // + decaying convective anvil memory)
  for (var k: u32 = 0u; k < NUM_LEVELS; k = k + 1u) {
    var cf: f32 = 0.0;
    if (k >= 2u) {
      let qs = satSpecHumidity(tAir[k], pMid[k]);
      let rh = qAir[k] / max(1e-6, qs);
      let omegaK = statePool[(c * NUM_LEVELS + k) * 2u + 1u].z;

      var rhCrit: f32 = 0.70;
      if (k >= 5u && k <= 8u) {
        rhCrit = 0.76;
      } else if (k >= 9u && k <= 10u) {
        rhCrit = 0.82;
      } else if (k == 11u) {
        rhCrit = 0.94;
      }

      let rhCloud = clamp((rh - rhCrit) / (1.0 - rhCrit), 0.0, 1.0);
      let baseCf = rhCloud * sqrt(rhCloud);

      if (k <= 4u) {
        // Upper-tropospheric cirrus: gentler omega scaling + decaying deep convective anvil memory
        let liftH = clamp((-omegaK + 0.015) / 0.045, 0.0, 1.0);
        let sLiftH = liftH * liftH * (3.0 - 2.0 * liftH);
        let dynH = 0.28 + 0.72 * sLiftH;
        cf = min(1.0, baseCf * dynH);
        cf = max(cf, 0.60 * prevCloud[k]);
      } else {
        // Mid/low stratiform & shallow cumulus: smooth ascent/subsidence modulation so
        // subsiding highs clear cleanly (0-10%), fair-weather trades stay partly cloudy (15-45%),
        // and frontal ascent & convergence zones build smoothly to full overcast (80-100%).
        let liftM = clamp((-omegaK + 0.035) / 0.095, 0.0, 1.0);
        let sLiftM = liftM * liftM * (3.0 - 2.0 * liftM);
        let dynFloor = select(0.03, 0.07, k >= 9u);
        let dynM = dynFloor + (1.0 - dynFloor) * sLiftM;
        cf = min(1.0, baseCf * dynM);
      }
    }
    cloudLvl[k] = cf;
  }

  // 3-deck maximum-random cloud overlap (High: k=2..4, Mid: k=5..8, Low: k=9..11)
  var cloudHigh = max(cloudLvl[2u], max(cloudLvl[3u], cloudLvl[4u]));
  var cloudMid = max(max(cloudLvl[5u], cloudLvl[6u]), max(cloudLvl[7u], cloudLvl[8u]));
  var cloudLow = max(cloudLvl[9u], max(cloudLvl[10u], cloudLvl[11u]));
  var colCloud = 1.0 - (1.0 - cloudLow) * (1.0 - cloudMid) * (1.0 - cloudHigh);

  // 1. Insolation (24h rotating sun or diurnal-mean)
  var cosZ: f32 = 0.0;
  if (u.diurnalCycle != 0u) {
    cosZ = max(0.0, dot(rC, vec3<f32>(u.sunX, u.sunY, u.sunZ)));
  } else {
    let tanProd = -(sinLat / cosLat) * (u.sinDecl / max(1e-6, u.cosDecl));
    let cosH0 = clamp(tanProd, -1.0, 1.0);
    let h0 = acos(cosH0);
    cosZ = max(0.0, (h0 * sinLat * u.sinDecl + cosLat * u.cosDecl * sin(h0)) / 3.14159265);
  }
  let sToa = u.solarConst * cosZ;

  // Surface albedo with sea-ice & alpine/winter snow transition
  var albedoSfc = baseAlbedo;
  if (landFrac < 0.5 && tSfc < 271.5) {
    let iceFrac = clamp((271.5 - tSfc) / 4.5, 0.0, 1.0);
    albedoSfc = baseAlbedo + iceFrac * (0.50 - baseAlbedo);
  } else if (landFrac >= 0.5 && tSfc < 271.0) {
    let snowFrac = clamp((271.0 - tSfc) / 6.0, 0.0, 1.0);
    albedoSfc = max(albedoSfc, baseAlbedo + snowFrac * (0.55 - baseAlbedo));
  }

  // 2. Interactive 2-Stream Gray SW & Layer-by-Layer Water-Vapor + Cloud LW Radiation
  let cloudSwEff = 1.0 - (1.0 - 0.90 * cloudLow) * (1.0 - 0.78 * cloudMid) * (1.0 - 0.52 * cloudHigh);
  let atmReflect = 0.08 + 0.37 * cloudSwEff;
  let swTop = sToa * (1.0 - atmReflect);
  var swPrev = swTop;
  for (var k: u32 = 0u; k < NUM_LEVELS; k = k + 1u) {
    let sigBot = pEdge[k + 1u] / ps;
    let swBot = swTop * exp(-0.22 * sigBot * sigBot);
    tAir[k] = tAir[k] + dtPhys * (GRAVITY / (CP_DRY * dp[k])) * (swPrev - swBot);
    swPrev = swBot;
  }
  let swSfcAbs = (1.0 - albedoSfc) * swPrev;

  var dTauLayer: array<f32, 12>;
  for (var k: u32 = 0u; k < NUM_LEVELS; k = k + 1u) {
    let sigMid = pMid[k] / ps;
    let dSig = dp[k] / ps;
    let dTauDry = (0.76 + 1.00 * sigMid * sigMid * sigMid) * dSig;
    let wLayer = (qAir[k] * dp[k]) / GRAVITY;
    let dTauWv = 0.072 * wLayer * (0.55 + 1.45 * sigMid);
    var dTauCld: f32 = 0.0;
    if (k >= 2u && k <= 10u) {
      dTauCld = 1.25 * cloudLvl[k];
    }
    dTauLayer[k] = clamp(dTauDry + dTauWv + dTauCld, 0.0, 6.0);
  }

  var downLw: array<f32, 13>;
  var upLw: array<f32, 13>;
  downLw[0u] = 0.0;
  for (var k: u32 = 0u; k < NUM_LEVELS; k = k + 1u) {
    let trans = exp(-dTauLayer[k]);
    let tk2 = tAir[k] * tAir[k];
    let bEmit = STEFAN_BOLTZMANN * tk2 * tk2;
    downLw[k + 1u] = downLw[k] * trans + bEmit * (1.0 - trans);
  }
  let ts2 = tSfc * tSfc;
  upLw[12u] = STEFAN_BOLTZMANN * ts2 * ts2;
  for (var ki: i32 = 11; ki >= 0; ki = ki - 1) {
    let k = u32(ki);
    let trans = exp(-dTauLayer[k]);
    let tk2 = tAir[k] * tAir[k];
    let bEmit = STEFAN_BOLTZMANN * tk2 * tk2;
    upLw[k] = upLw[k + 1u] * trans + bEmit * (1.0 - trans);
  }
  for (var k: u32 = 0u; k < NUM_LEVELS; k = k + 1u) {
    let netRad = (upLw[k + 1u] - upLw[k]) + (downLw[k] - downLw[k + 1u]);
    tAir[k] = clamp(tAir[k] + dtPhys * (GRAVITY / (CP_DRY * dp[k])) * netRad, 160.0, 360.0);
  }

  // 3. Realistic Charnock Marine Fluxes (WISHE-ready Ck/Cd) & 12-Level Implicit PBL
  let zSfc = max(35.0, zMid[K_SFC]);
  let vSfcMag = length(vec3<f32>(vx[K_SFC], vy[K_SFC], vz[K_SFC]));
  let vEff = sqrt(vSfcMag * vSfcMag + 1.5 * 1.5);

  var z0 = baseZ0;
  if (landFrac < 0.5) {
    // True Charnock ocean roughness with Powell/Donelan gale-force saturation cap
    z0 = clamp(0.00012 + 2.4e-6 * vSfcMag * vSfcMag, 0.00012, 0.0016);
  }
  let lnZ = log(zSfc / z0);
  let cdNeutral = (0.4 / lnZ) * (0.4 / lnZ);

  let exnerSfc = pow(max(1e-6, ps / P_REF), KAPPA);
  let thSfcAir = tAir[K_SFC] / exner[K_SFC];
  let thGround = tSfc / exnerSfc;
  let qSatSfc = satSpecHumidity(tSfc, ps);
  let thvAir = thSfcAir * (1.0 + 0.608 * qAir[K_SFC]);
  let thvGround = thGround * (1.0 + 0.608 * qSatSfc);
  let riBulk = ((GRAVITY * zSfc) / max(200.0, thvAir)) * ((thvAir - thvGround) / (vEff * vEff));

  var stabDrag: f32 = 1.0;
  var stabHeat: f32 = 1.0;
  if (riBulk < 0.0) {
    let absRi = -riBulk;
    stabDrag = min(1.55, 1.0 + (3.2 * absRi) / (1.0 + 3.0 * sqrt(absRi)));
    stabHeat = min(2.10, 1.0 + (4.8 * absRi) / (1.0 + 3.0 * sqrt(absRi)));
  } else {
    let dStab = 1.0 + 5.0 * riBulk;
    let sFac = max(0.15, 1.0 / (dStab * dStab));
    stabDrag = sFac;
    stabHeat = sFac;
  }

  let cDrag = cdNeutral * stabDrag;
  // Over land, aerodynamic roughness for heat/moisture is ~0.1 * z0m (Garratt 1992 / ECMWF);
  // over ocean, keep WISHE-ready Ck/Cd = 1.12 in trades rising smoothly to ~1.34 in gales/TCs
  // via sea-spray enthalpy transfer as momentum drag saturates.
  var cHeat: f32;
  if (landFrac >= 0.5) {
    let lnZh = lnZ + 2.302585;
    let cdHeatNeutral = (0.4 / lnZh) * (0.4 / lnZh);
    cHeat = min(0.025, cdHeatNeutral * stabHeat);
  } else {
    let spT = clamp((vSfcMag - 12.0) / 14.0, 0.0, 1.0);
    let sprayBoost = spT * spT * (3.0 - 2.0 * spT);
    let ckRatio = 1.12 + 0.22 * sprayBoost;
    cHeat = min(0.025, ckRatio * cdNeutral * stabHeat);
  }
  let rhoSfc = ps / (R_DRY * max(200.0, tAir[K_SFC] * (1.0 + 0.608 * qAir[K_SFC])));
  var evapBeta: f32 = 1.0;
  if (landFrac >= 0.5) {
    evapBeta = clamp(wSoil / (0.45 * wMaxSoil), 0.05, 1.0);
  }

  let massSfc = dp[K_SFC] / GRAVITY;
  let dragRate = (rhoSfc * cDrag * vEff) / massSfc;
  let heatRate = (rhoSfc * cHeat * vEff) / massSfc;
  let evapRate = (rhoSfc * cHeat * evapBeta * vEff) / massSfc;

  var kDiff: array<f32, 11>;
  for (var k: u32 = 0u; k < K_SFC; k = k + 1u) {
    let dz = max(80.0, zMid[k] - zMid[k + 1u]);
    let zInt = 0.5 * (zMid[k] + zMid[k + 1u]);
    let dv = vec3<f32>(vx[k] - vx[k + 1u], vy[k] - vy[k + 1u], vz[k] - vz[k + 1u]);
    let shearSq = dot(dv, dv) / (dz * dz);

    let thvUp = (tAir[k] / exner[k]) * (1.0 + 0.608 * qAir[k]);
    let thvDn = (tAir[k + 1u] / exner[k + 1u]) * (1.0 + 0.608 * qAir[k + 1u]);
    let nSq = ((GRAVITY / max(200.0, 0.5 * (thvUp + thvDn))) * (thvUp - thvDn)) / dz;
    let ri = nSq / max(1e-6, shearSq);

    let lMax = 150.0 * exp(-zInt / 2000.0);
    let lMix = (0.4 * zInt) / (1.0 + (0.4 * zInt) / max(5.0, lMax));
    var fRi: f32 = 0.0;
    if (ri < 0.0) {
      fRi = min(4.0, 1.0 - 12.0 * ri);
    } else if (ri < 0.25) {
      let tmp = 1.0 - 4.0 * ri;
      fRi = tmp * tmp;
    }
    let kzBg = 0.06 + 0.24 * exp(-zInt / 1800.0);
    let kz = min(120.0, lMix * lMix * sqrt(shearSq + 1e-6) * fRi + kzBg);
    let rhoInt = pEdge[k + 1u] / (R_DRY * max(200.0, 0.5 * (tAir[k] + tAir[k + 1u])));
    kDiff[k] = (rhoInt * kz) / dz;
  }

  solveTridiag12(&vx, &dp, &kDiff, dtPhys, dragRate, 0.0);
  solveTridiag12(&vy, &dp, &kDiff, dtPhys, dragRate, 0.0);
  solveTridiag12(&vz, &dp, &kDiff, dtPhys, dragRate, 0.0);
  for (var k: u32 = 0u; k < NUM_LEVELS; k = k + 1u) {
    let vr = vx[k] * rC.x + vy[k] * rC.y + vz[k] * rC.z;
    vx[k] = vx[k] - vr * rC.x;
    vy[k] = vy[k] - vr * rC.y;
    vz[k] = vz[k] - vr * rC.z;
  }

  var thArr: array<f32, 12>;
  for (var k: u32 = 0u; k < NUM_LEVELS; k = k + 1u) {
    thArr[k] = tAir[k] / exner[k];
  }
  solveTridiag12(&thArr, &dp, &kDiff, dtPhys, heatRate, thGround);
  for (var k: u32 = 0u; k < NUM_LEVELS; k = k + 1u) {
    tAir[k] = clamp(thArr[k] * exner[k], 160.0, 360.0);
  }
  let shFlux = CP_DRY * massSfc * heatRate * (thGround - thArr[K_SFC]) * exnerSfc;

  solveTridiag12(&qAir, &dp, &kDiff, dtPhys, evapRate, qSatSfc);
  for (var k: u32 = 0u; k < NUM_LEVELS; k = k + 1u) {
    qAir[k] = max(0.0, qAir[k]);
  }
  let evapMassFlux = massSfc * evapRate * (qSatSfc - qAir[K_SFC]);
  let lhFlux = L_VAPOR * evapMassFlux;

  // 4. Large-Scale Grid Condensation (2-step Newton saturation adjustment)
  var precipLs: f32 = 0.0;
  for (var k: u32 = 0u; k < NUM_LEVELS; k = k + 1u) {
    var qs = satSpecHumidity(tAir[k], pMid[k]);
    if (qAir[k] > qs) {
      for (var it: u32 = 0u; it < 2u; it = it + 1u) {
        qs = satSpecHumidity(tAir[k], pMid[k]);
        if (qAir[k] > qs) {
          let dqsDT = (L_VAPOR * qs) / (R_VAPOR * tAir[k] * tAir[k]);
          let dq = (qAir[k] - qs) / (1.0 + (L_VAPOR / CP_DRY) * dqsDT);
          qAir[k] = qAir[k] - dq;
          tAir[k] = tAir[k] + (L_VAPOR / CP_DRY) * dq;
          precipLs = precipLs + (dq * dp[k]) / (GRAVITY * dtPhys);
        }
      }
    }
  }

  // 5a. Undiluted Exact-LCL Parcel Lift (Diagnostic CAPE / CIN)
  var tUndil = tAir[K_SFC];
  var qUndil = qAir[K_SFC];
  var cape: f32 = 0.0;
  var cinRaw: f32 = 0.0;
  var hasPosBuoy: bool = false;

  for (var ki: i32 = 10; ki >= 1; ki = ki - 1) {
    let k = u32(ki);
    let lifted = liftParcelStep(tUndil, qUndil, pMid[k + 1u], pMid[k]);
    tUndil = lifted.x;
    qUndil = lifted.y;

    let tvP = tUndil * (1.0 + 0.608 * qUndil);
    let tvE = tAir[k] * (1.0 + 0.608 * qAir[k]);
    let dLnLayer = log(pEdge[k + 1u] / max(1.0, pEdge[k]));
    let buoy = R_DRY * (tvP - tvE) * dLnLayer;

    if (buoy > 0.0) {
      cape = cape + buoy;
      hasPosBuoy = true;
    } else if (!hasPosBuoy) {
      cinRaw = cinRaw - buoy;
    }
  }
  let cin = select(0.0, cinRaw, hasPosBuoy);

  // 5b. Entraining Plume Lift (baseline 0.18 km^-1 keeps subtropics dry; mild
  //     mesoscale shielding down to 0.11 km^-1 inside humid ascending tropical vortices)
  let omega500 = statePool[(c * NUM_LEVELS + K_500) * 2u + 1u].z;
  let omega700Cur = statePool[(c * NUM_LEVELS + K_700) * 2u + 1u].z;
  let omegaMid = 0.5 * (omega500 + omega700Cur);
  let rh500 = qAir[K_500] / max(1e-6, satSpecHumidity(tAir[K_500], pMid[K_500]));
  let rh700 = qAir[K_700] / max(1e-6, satSpecHumidity(tAir[K_700], pMid[K_700]));
  let rhMid = 0.5 * (rh500 + rh700);
  let shHum = clamp((rhMid - 0.58) / 0.28, 0.0, 1.0);
  let shLift = clamp((-omegaMid - 0.005) / 0.075, 0.0, 1.0);
  let epsEnt: f32 = 0.18e-3 - 0.07e-3 * shHum * shLift;

  var tEnt: array<f32, 12>;
  var qEnt: array<f32, 12>;
  tEnt[K_SFC] = tAir[K_SFC];
  qEnt[K_SFC] = qAir[K_SFC];

  var capeEnt: f32 = 0.0;
  var cinEntRaw: f32 = 0.0;
  var hasEntPos: bool = false;
  var lnbEnt: u32 = K_SFC;

  for (var ki: i32 = 10; ki >= 1; ki = ki - 1) {
    let k = u32(ki);
    let lifted = liftParcelStep(tEnt[k + 1u], qEnt[k + 1u], pMid[k + 1u], pMid[k]);
    let dz = max(80.0, zMid[k] - zMid[k + 1u]);
    let lam = 1.0 - exp(-epsEnt * dz);
    var tMix = (1.0 - lam) * lifted.x + lam * tAir[k];
    var qMix = (1.0 - lam) * lifted.y + lam * qAir[k];
    let qsMix = satSpecHumidity(tMix, pMid[k]);
    if (qMix > qsMix) {
      let dqsDT = (L_VAPOR * qsMix) / (R_VAPOR * tMix * tMix);
      let dq = (qMix - qsMix) / (1.0 + (L_VAPOR / CP_DRY) * dqsDT);
      qMix = qMix - dq;
      tMix = tMix + (L_VAPOR / CP_DRY) * dq;
    }
    tEnt[k] = tMix;
    qEnt[k] = qMix;

    let tvP = tMix * (1.0 + 0.608 * qMix);
    let tvE = tAir[k] * (1.0 + 0.608 * qAir[k]);
    let dLnLayer = log(pEdge[k + 1u] / max(1.0, pEdge[k]));
    let buoy = R_DRY * (tvP - tvE) * dLnLayer;

    if (buoy > 0.0) {
      capeEnt = capeEnt + buoy;
      hasEntPos = true;
      lnbEnt = k;
    } else if (!hasEntPos) {
      cinEntRaw = cinEntRaw - buoy;
    } else if (buoy < -15.0) {
      // Stopped by trade-wind inversion or tropopause cap
      break;
    }
  }
  let cinEnt = select(9999.0, cinEntRaw, hasEntPos);

  // 5c. Deep Precipitating Convection with Detrainment Pre-Conditioning, Top-Heavy
  //     Warm-Core Heating & Scale-Aware Core Saturation Preservation vs. Shallow Cumulus
  var precipConv: f32 = 0.0;
  var didDeep: bool = false;

  if (capeEnt > 35.0 && lnbEnt <= 5u && cinEnt < 110.0) {
    let cinGate = exp(-cinEnt / 45.0);
    // Smooth ascent factor [0..1] across -omegaMid = 0.01 -> 0.12 Pa/s:
    //  - Ambient air: tau = 3.0 hr, rhTarget ~ 0.80, qTgtSfc = 0.84 (Earth-like T2m & CAPE cap)
    //  - Ascending vortex core: tau -> 75 min, rhTarget -> 0.92, qTgtSfc -> 0.92 (preserves high
    //    WISHE boundary-layer theta_e and near-saturated moist-adiabatic eyewall ascent!)
    let coreT = clamp((-omegaMid - 0.01) / 0.11, 0.0, 1.0);
    let coreFrac = coreT * coreT * (3.0 - 2.0 * coreT);
    let tauDeep = 10800.0 - 6300.0 * coreFrac;
    let alphaDeep = (1.0 - exp(-dtPhys / tauDeep)) * cinGate;

    var posQ: f32 = 0.0;
    var negQ: f32 = 0.0;
    var sumCpMw: f32 = 0.0;
    for (var k: u32 = lnbEnt; k < K_SFC; k = k + 1u) {
      let mK = dp[k] / GRAVITY;
      var rhAmb: f32 = 0.80;
      if (k <= 4u) {
        rhAmb = 0.78;
      } else if (k >= 9u) {
        rhAmb = 0.83;
      }
      let rhTarget = rhAmb + (0.92 - rhAmb) * coreFrac;
      let qTgt = rhTarget * satSpecHumidity(tAir[k], pMid[k]);
      let eDiff = L_VAPOR * (qAir[k] - qTgt) * mK;
      if (eDiff >= 0.0) {
        posQ = posQ + eDiff;
      } else {
        negQ = negQ - eDiff;
      }

      // Top-heavy buoyancy-weighted vertical heating (peaks in 250-450 hPa upper trop where
      // hydrostatic pressure falls and k=2 outflow gain maximum leverage per Joule)
      let dTBuoy = max(0.0, tEnt[k] - tAir[k]);
      let topBoost = 1.0 + 0.65 * max(0.0, 1.0 - pMid[k] / ps);
      let wk = dTBuoy * topBoost + select(0.05, 0.15, k <= 7u);
      sumCpMw = sumCpMw + CP_DRY * mK * wk;
    }

    // Export excess subcloud moisture upward into free-tropospheric latent heating without
    // heating k=11; inside ascending cores rhSfcTgt -> 0.92 preserves high eyewall theta_e
    let mSfcC = dp[K_SFC] / GRAVITY;
    let rhSfcTgt = 0.84 + 0.08 * coreFrac;
    let qTgtSfc = rhSfcTgt * satSpecHumidity(tAir[K_SFC], pMid[K_SFC]);
    let dqSfcEx = max(0.0, qAir[K_SFC] - qTgtSfc);
    let sfcExportFrac: f32 = 0.60;
    let dESfcRate = sfcExportFrac * L_VAPOR * dqSfcEx * mSfcC;
    let posQTot = posQ + dESfcRate;

    // Capped mid-level detrainment moistening: dry mid-tropospheric layers are moistened
    // using at most 40% of available excess moisture so developing tropical waves precipitate,
    // pre-condition the 300-400 km vortex envelope, and strictly conserve column MSE & water!
    var detrainScale: f32 = 0.0;
    if (negQ > 1e-6) {
      detrainScale = min(1.0, (0.40 * posQTot) / negQ);
    }
    let deltaQTot = posQTot - detrainScale * negQ;

    if (deltaQTot > 0.0 && sumCpMw > 0.0) {
      let rawScale = deltaQTot / sumCpMw;
      let effScale = min(rawScale, 1.8);
      let alphaQ = alphaDeep * (effScale / rawScale);
      for (var k: u32 = lnbEnt; k < K_SFC; k = k + 1u) {
        var rhAmb: f32 = 0.80;
        if (k <= 4u) {
          rhAmb = 0.78;
        } else if (k >= 9u) {
          rhAmb = 0.83;
        }
        let rhTarget = rhAmb + (0.92 - rhAmb) * coreFrac;
        let qTgt = rhTarget * satSpecHumidity(tAir[k], pMid[k]);
        let dTBuoy = max(0.0, tEnt[k] - tAir[k]);
        let topBoost = 1.0 + 0.65 * max(0.0, 1.0 - pMid[k] / ps);
        let wk = dTBuoy * topBoost + select(0.05, 0.15, k <= 7u);
        tAir[k] = clamp(tAir[k] + alphaDeep * effScale * wk, 160.0, 360.0);
        let dqK = qTgt - qAir[k];
        let qStep = select(alphaQ * detrainScale * dqK, alphaQ * dqK, dqK <= 0.0);
        qAir[k] = max(0.0, qAir[k] + qStep);
      }
      qAir[K_SFC] = max(0.0, qAir[K_SFC] - sfcExportFrac * alphaQ * dqSfcEx);
      precipConv = (alphaQ * deltaQTot) / (L_VAPOR * dtPhys);
      didDeep = true;
    }
  }

  if (!didDeep && hasEntPos && lnbEnt < K_SFC) {
    let kTopSh = max(lnbEnt, K_SHALLOW_TOP);
    let rhSh: f32 = 0.78;
    let alphaSh = 0.45 * (1.0 - exp(-dtPhys / 10800.0));

    var deltaH: f32 = 0.0;
    var sumCpM: f32 = 0.0;
    var sumM: f32 = 0.0;
    var sumQdiff: f32 = 0.0;
    for (var k: u32 = kTopSh; k <= K_SFC; k = k + 1u) {
      let mK = dp[k] / GRAVITY;
      let qTgt = rhSh * satSpecHumidity(tEnt[k], pMid[k]);
      deltaH = deltaH + CP_DRY * (tEnt[k] - tAir[k]) * mK;
      sumCpM = sumCpM + CP_DRY * mK;
      sumQdiff = sumQdiff + (qTgt - qAir[k]) * mK;
      sumM = sumM + mK;
    }
    if (deltaH > 0.0 && sumCpM > 0.0) {
      let shiftQ = sumQdiff / max(1.0, sumM);
      let shiftT = -deltaH / sumCpM;
      for (var k: u32 = kTopSh; k <= K_SFC; k = k + 1u) {
        let qTgt = rhSh * satSpecHumidity(tEnt[k], pMid[k]) - shiftQ;
        tAir[k] = tAir[k] + alphaSh * (tEnt[k] + shiftT - tAir[k]);
        qAir[k] = max(0.0, qAir[k] + alphaSh * (qTgt - qAir[k]));
      }
      // Cloud-top entrainment drying across trade inversion (kTopSh - 1 <-> kTopSh),
      // gated to humid cumulus tops (rhTop > 0.78) so dry continents stay cloud-free aloft
      if (kTopSh > 1u) {
        let kAbv = kTopSh - 1u;
        let rhTop = qAir[kTopSh] / max(1e-6, satSpecHumidity(tAir[kTopSh], pMid[kTopSh]));
        let rhAbv = qAir[kAbv] / max(1e-6, satSpecHumidity(tAir[kAbv], pMid[kAbv]));
        if (rhTop > 0.78 && rhAbv < 0.72) {
          let entGate = clamp((rhTop - 0.78) / 0.22, 0.0, 1.0);
          let mAbv = dp[kAbv] / GRAVITY;
          let mTop = dp[kTopSh] / GRAVITY;
          let dM = 0.10 * entGate * alphaSh * min(mAbv, mTop);
          let thAbv = tAir[kAbv] / exner[kAbv];
          let thTop = tAir[kTopSh] / exner[kTopSh];
          let dTh = thAbv - thTop;
          let dQ = qAir[kAbv] - qAir[kTopSh];
          tAir[kAbv] = clamp((thAbv - (dM / mAbv) * dTh) * exner[kAbv], 160.0, 360.0);
          tAir[kTopSh] = clamp((thTop + (dM / mTop) * dTh) * exner[kTopSh], 160.0, 360.0);
          qAir[kAbv] = max(0.0, qAir[kAbv] - (dM / mAbv) * dQ);
          qAir[kTopSh] = max(0.0, qAir[kTopSh] + (dM / mTop) * dQ);
        }
      }
    }
  }

  // 6. Prognostic Mixed-Layer Ocean / Land Surface Temperature & Soil Moisture Update
  let totalPrecip = max(0.0, precipLs + precipConv);
  let netSfcFlux = swSfcAbs + downLw[12u] - upLw[12u] - shFlux - lhFlux;
  var cSfc: f32 = u.cLand;
  if (landFrac < 0.5) {
    // Pure wind-stress mixed-layer deepening (Kraus-Turner, asymmetric 8h deepen / 36h shoal):
    // Keeps short-year seasonal depth in calm trades & light-wind ITCZ (exact seasonal ITCZ lag),
    // while deepening smoothly to ~42 m under spinning tropical storms & gales (vSfc > 9.5 m/s)
    // so storms do not rapidly chill their own warm pool, with zero diurnal bias.
    let wWindT = clamp((vSfcMag - 9.5) / 10.5, 0.0, 1.0);
    let wWind = wWindT * wWindT * (3.0 - 2.0 * wWindT);
    let hTarget = u.hOceanBase + (u.hOceanStorm - u.hOceanBase) * wWind;
    var hMix = sc3.z;
    if (hMix < 1.0) {
      hMix = u.hOceanBase;
    }
    let tauMix = select(129600.0, 28800.0, hTarget >= hMix);
    hMix = hMix + (1.0 - exp(-dtPhys / tauMix)) * (hTarget - hMix);
    hMix = clamp(hMix, u.hOceanBase, u.hOceanStorm);
    sc3.z = hMix;
    surfPool[scratchIdx] = sc3;
    cSfc = RHO_WATER * CP_WATER * hMix;
  }
  var dTsDt = netSfcFlux / cSfc;
  if (landFrac < 0.5) {
    dTsDt = dTsDt + ocnDiffRate;
  }
  tSfc = clamp(tSfc + dtPhys * dTsDt, 225.0, 335.0);

  if (landFrac >= 0.5) {
    wSoil = clamp(wSoil + dtPhys * (totalPrecip - evapMassFlux), 0.0, wMaxSoil);
  } else {
    wSoil = wMaxSoil;
  }

  // Update layer clouds with active deep convective tower / anvil cloud
  // (including resolved saturated convective eyewalls where cape > 250 J/kg)
  let tropPrecip = precipConv + select(0.0, precipLs, cape > 250.0);
  let convCloud = clamp((tropPrecip * 86400.0 - 1.5) / 22.0, 0.0, 0.95);
  if ((didDeep || (cape > 250.0 && precipLs > 0.0)) && convCloud > 0.0) {
    let kCloudTop = select(min(lnbEnt, 3u), lnbEnt, didDeep);
    let kAnvilBot = min(5u, kCloudTop + 2u);
    for (var k: u32 = kCloudTop; k <= 9u; k = k + 1u) {
      if (k >= 2u) {
        let wC = select(0.65, 1.0, k <= kAnvilBot);
        cloudLvl[k] = max(cloudLvl[k], convCloud * wC);
      }
    }
  }
  cloudHigh = max(cloudLvl[2u], max(cloudLvl[3u], cloudLvl[4u]));
  cloudMid = max(max(cloudLvl[5u], cloudLvl[6u]), max(cloudLvl[7u], cloudLvl[8u]));
  cloudLow = max(cloudLvl[9u], max(cloudLvl[10u], cloudLvl[11u]));
  colCloud = 1.0 - (1.0 - cloudLow) * (1.0 - cloudMid) * (1.0 - cloudHigh);

  surfPool[c] = vec4<f32>(ps, tSfc, wSoil, totalPrecip);

  for (var k: u32 = 0u; k < NUM_LEVELS; k = k + 1u) {
    let sIdx = (c * NUM_LEVELS + k) * 2u;
    var qd = statePool[sIdx + 1u];
    statePool[sIdx] = vec4<f32>(vx[k], vy[k], vz[k], clamp(tAir[k] / exner[k], 160.0, 750.0));
    qd.x = clamp(qAir[k], 0.0, 0.06);
    qd.w = cloudLvl[k];
    statePool[sIdx + 1u] = qd;
  }

  // 7. Sailing & Subgrid Thunderstorm Diagnostics
  let r10 = clamp(log(10.0 / z0) / log(zSfc / z0), 0.42, 0.90);
  let v10 = vec3<f32>(vx[K_SFC], vy[K_SFC], vz[K_SFC]) * r10;

  let t2m = 0.65 * tAir[K_SFC] + 0.35 * tSfc;
  let tMeanCol = max(255.0, t2m + 0.00325 * elev);
  let mslp = ps * exp((GRAVITY * elev) / (R_DRY * tMeanCol));

  let deepShear = length(vec3<f32>(
    vx[K_SHEAR_TOP] - vx[K_SFC],
    vy[K_SHEAR_TOP] - vy[K_SFC],
    vz[K_SHEAR_TOP] - vz[K_SFC],
  ));
  let v500Mag = length(vec3<f32>(vx[K_500], vy[K_500], vz[K_500]));
  let omega700 = statePool[(c * NUM_LEVELS + K_700) * 2u + 1u].z;

  let precipMmDay = totalPrecip * 86400.0;
  let fCape = clamp((cape - 180.0) / 1600.0, 0.0, 1.4);
  let fCin = exp(-cin / 120.0);
  let fLift = clamp(0.10 + max(0.0, -omega700) / 0.09 + (tropPrecip * 86400.0) / 22.0, 0.0, 1.5);
  let fShear = 0.78 + 0.018 * min(35.0, deepShear);
  let stormIdx = clamp(fCape * fCin * fLift * fShear, 0.0, 1.0);
  let gustBoost = stormIdx * min(20.0, 0.34 * sqrt(2.0 * max(0.0, cape)));

  let dBase = c * 4u;
  diag2d[dBase + 0u] = vec4<f32>(v10, mslp);
  diag2d[dBase + 1u] = vec4<f32>(cape, cin, stormIdx, precipMmDay);
  diag2d[dBase + 2u] = vec4<f32>(colCloud, deepShear, v500Mag, omega700);
  var d3 = diag2d[dBase + 3u];
  d3.x = t2m;
  d3.y = sToa;
  d3.z = gustBoost;
  diag2d[dBase + 3u] = d3;
}

// =========================================================================
// Pass P3: Hourly Barometer Pressure Tendency Snapshot (Pa/hr)
// =========================================================================
@compute @workgroup_size(64)
fn snapshotBarometer(@builtin(global_invocation_id) gid: vec3<u32>) {
  let c = gid.x;
  if (c >= u.numCells) {
    return;
  }
  let ps = surfPool[c].x;
  let scratchIdx = 3u * u.numCells + c;
  var sc = surfPool[scratchIdx];
  let prevPs = sc.y;
  if (prevPs > 10000.0 && u.baroDtHr > 1e-4) {
    var d3 = diag2d[c * 4u + 3u];
    d3.w = (ps - prevPs) / u.baroDtHr;
    diag2d[c * 4u + 3u] = d3;
  }
  sc.y = ps;
  surfPool[scratchIdx] = sc;
}
