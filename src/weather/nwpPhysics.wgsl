// WindSim Global NWP Column Physics (WGSL Compute)
// - Orbital + 24h rotating-sun (or diurnal-mean) insolation
// - Frierson (2006) 2-stream gray SW/LW radiation with cloud & water-vapor greenhouse
// - Stability-dependent bulk aerodynamic surface fluxes + implicit Thomas PBL
// - Large-scale saturation condensation + Simplified Betts-Miller (SBM) convection
// - Native parcel CAPE, CIN, shear & subgrid thunderstorm / squall intensity
// - Slab ocean (with ocean-only horizontal heat diffusion) + land soil moisture bucket
// Strictly 5 storage buffers (<= 8 WebGPU limit).

const NUM_LEVELS: u32 = 8u;
const R_DRY: f32 = 287.05;
const R_VAPOR: f32 = 461.5;
const EPS_VAPOR: f32 = 0.6219935;
const CP_DRY: f32 = 1004.5;
const KAPPA: f32 = 0.28576406;
const L_VAPOR: f32 = 2501000.0;
const GRAVITY: f32 = 9.80665;
const STEFAN_BOLTZMANN: f32 = 5.670374e-8;
const P_REF: f32 = 100000.0;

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
  cOcean: f32,
  cLand: f32,
  kOceanDiff: f32,
  baroDtHr: f32,
  pad2: f32,
};

@group(0) @binding(0) var<uniform> u: PhysUniforms;
@group(0) @binding(1) var<storage, read> cellGeom: array<vec4<f32>>;
@group(0) @binding(2) var<storage, read> edgeGeom: array<vec4<f32>>;
@group(0) @binding(3) var<storage, read_write> statePool: array<vec4<f32>>;
@group(0) @binding(4) var<storage, read_write> surfPool: array<vec4<f32>>;
@group(0) @binding(5) var<storage, read_write> diag2d: array<vec4<f32>>;

fn hybridA(k: u32) -> f32 {
  switch (k) {
    case 0u: { return 0.02; }
    case 1u: { return 0.10; }
    case 2u: { return 0.22; }
    case 3u: { return 0.28; }
    case 4u: { return 0.24; }
    case 5u: { return 0.15; }
    case 6u: { return 0.06; }
    case 7u: { return 0.01; }
    default: { return 0.00; }
  }
}

fn hybridB(k: u32) -> f32 {
  switch (k) {
    case 0u: { return 0.00; }
    case 1u: { return 0.00; }
    case 2u: { return 0.03; }
    case 3u: { return 0.12; }
    case 4u: { return 0.34; }
    case 5u: { return 0.60; }
    case 6u: { return 0.82; }
    case 7u: { return 0.94; }
    default: { return 1.00; }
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

fn solveTridiag8(
  arr: ptr<function, array<f32, 8>>,
  dp: ptr<function, array<f32, 8>>,
  kDiff: ptr<function, array<f32, 7>>,
  dtPhys: f32,
  sfcRate: f32,
  sfcTarget: f32,
) {
  var triA: array<f32, 8>;
  var triB: array<f32, 8>;
  var triC: array<f32, 8>;
  var triD: array<f32, 8>;

  for (var k: u32 = 0u; k < NUM_LEVELS; k = k + 1u) {
    let mK = (*dp)[k] / GRAVITY;
    var upC: f32 = 0.0;
    if (k > 0u) {
      upC = (dtPhys * (*kDiff)[k - 1u]) / mK;
    }
    var dnC: f32 = 0.0;
    if (k < 7u) {
      dnC = (dtPhys * (*kDiff)[k]) / mK;
    }
    var sfcC: f32 = 0.0;
    if (k == 7u) {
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

  (*arr)[7u] = triD[7u] / triB[7u];
  for (var ki: i32 = 6; ki >= 0; ki = ki - 1) {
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
// Pass P2: Full Column Physics & Sailing / Thunderstorm Diagnostics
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
  let ocnDiffRate = surfPool[3u * u.numCells + c].x;
  let wMaxSoil: f32 = 150.0;

  var pEdge: array<f32, 9>;
  var pMid: array<f32, 8>;
  var dp: array<f32, 8>;
  var exner: array<f32, 8>;
  var tAir: array<f32, 8>;
  var qAir: array<f32, 8>;
  var vx: array<f32, 8>;
  var vy: array<f32, 8>;
  var vz: array<f32, 8>;
  var zMid: array<f32, 8>;
  var cloudLvl: array<f32, 8>;

  var pwv: f32 = 0.0;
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
    pwv = pwv + (qAir[k] * dp[k]) / GRAVITY;
  }
  pEdge[8u] = ps;

  // Hydrostatic layer heights AGL
  var zBot: f32 = 0.0;
  for (var ki: i32 = 7; ki >= 0; ki = ki - 1) {
    let k = u32(ki);
    let tv = tAir[k] * (1.0 + 0.608 * qAir[k]);
    let dz = ((R_DRY * tv) / GRAVITY) * log(pEdge[k + 1u] / max(1.0, pEdge[k]));
    zMid[k] = zBot + 0.5 * dz;
    zBot = zBot + dz;
  }

  // Diagnostic layer clouds from RH + large-scale ascent
  var clearProb: f32 = 1.0;
  for (var k: u32 = 0u; k < NUM_LEVELS; k = k + 1u) {
    let qs = satSpecHumidity(tAir[k], pMid[k]);
    let rh = qAir[k] / max(1e-6, qs);
    let omegaK = statePool[(c * NUM_LEVELS + k) * 2u + 1u].z;
    let rhCrit = select(0.72, 0.80, k >= 6u);
    let rhCloud = clamp((rh - rhCrit) / (1.0 - rhCrit), 0.0, 1.0);
    var liftBoost: f32 = 0.0;
    if (omegaK < -0.02) {
      liftBoost = min(0.35, (-omegaK - 0.02) * 2.5);
    }
    var cf: f32 = 0.0;
    if (k > 0u) {
      cf = min(1.0, rhCloud * rhCloud + liftBoost * rhCloud);
    }
    cloudLvl[k] = cf;
    clearProb = clearProb * (1.0 - cf);
  }
  var colCloud = 1.0 - clearProb;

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

  // 2. Frierson (2006) 2-Stream Gray SW & LW Radiation
  let atmReflect = 0.08 + 0.28 * colCloud;
  let swTop = sToa * (1.0 - atmReflect);
  var swPrev = swTop;
  for (var k: u32 = 0u; k < NUM_LEVELS; k = k + 1u) {
    let sigBot = pEdge[k + 1u] / ps;
    let swBot = swTop * exp(-0.22 * sigBot * sigBot);
    tAir[k] = tAir[k] + dtPhys * (GRAVITY / (CP_DRY * dp[k])) * (swPrev - swBot);
    swPrev = swBot;
  }
  let swSfcAbs = (1.0 - albedoSfc) * swPrev;

  let tau0 = 1.15 + 4.85 * (cosLat * cosLat) + 1.0 * min(1.0, pwv / 45.0) + 0.55 * colCloud;
  var tauLw: array<f32, 9>;
  for (var k: u32 = 0u; k <= NUM_LEVELS; k = k + 1u) {
    let sig = pEdge[k] / ps;
    let sig2 = sig * sig;
    tauLw[k] = tau0 * (0.2 * sig + 0.8 * sig2 * sig2);
  }

  var downLw: array<f32, 9>;
  var upLw: array<f32, 9>;
  downLw[0u] = 0.0;
  for (var k: u32 = 0u; k < NUM_LEVELS; k = k + 1u) {
    let dTau = max(0.0, tauLw[k + 1u] - tauLw[k]);
    let trans = exp(-dTau);
    let tk2 = tAir[k] * tAir[k];
    let bEmit = STEFAN_BOLTZMANN * tk2 * tk2;
    downLw[k + 1u] = downLw[k] * trans + bEmit * (1.0 - trans);
  }
  let ts2 = tSfc * tSfc;
  upLw[8u] = STEFAN_BOLTZMANN * ts2 * ts2;
  for (var ki: i32 = 7; ki >= 0; ki = ki - 1) {
    let k = u32(ki);
    let dTau = max(0.0, tauLw[k + 1u] - tauLw[k]);
    let trans = exp(-dTau);
    let tk2 = tAir[k] * tAir[k];
    let bEmit = STEFAN_BOLTZMANN * tk2 * tk2;
    upLw[k] = upLw[k + 1u] * trans + bEmit * (1.0 - trans);
  }
  for (var k: u32 = 0u; k < NUM_LEVELS; k = k + 1u) {
    let netRad = (upLw[k + 1u] - upLw[k]) + (downLw[k] - downLw[k + 1u]);
    tAir[k] = clamp(tAir[k] + dtPhys * (GRAVITY / (CP_DRY * dp[k])) * netRad, 160.0, 360.0);
  }

  // 3. Bulk Aerodynamic Surface Fluxes & Implicit Vertical PBL
  let zSfc = max(40.0, zMid[7u]);
  let vSfcMag = length(vec3<f32>(vx[7u], vy[7u], vz[7u]));
  let vEff = sqrt(vSfcMag * vSfcMag + 1.8 * 1.8);

  var z0 = baseZ0;
  if (landFrac < 0.5) {
    z0 = clamp(0.0002 + 0.00008 * vSfcMag * vSfcMag, 0.0002, 0.015);
  }
  let lnZ = log(zSfc / z0);
  let cdNeutral = (0.4 / lnZ) * (0.4 / lnZ);

  let exnerSfc = pow(max(1e-6, ps / P_REF), KAPPA);
  let thSfcAir = tAir[7u] / exner[7u];
  let thGround = tSfc / exnerSfc;
  let qSatSfc = satSpecHumidity(tSfc, ps);
  let thvAir = thSfcAir * (1.0 + 0.608 * qAir[7u]);
  let thvGround = thGround * (1.0 + 0.608 * qSatSfc);
  let riBulk = ((GRAVITY * zSfc) / max(200.0, thvAir)) * ((thvAir - thvGround) / (vEff * vEff));

  var stabFactor: f32 = 1.0;
  if (riBulk < 0.0) {
    let absRi = -riBulk;
    stabFactor = min(2.4, 1.0 + (6.0 * absRi) / (1.0 + 3.0 * sqrt(absRi)));
  } else {
    let dStab = 1.0 + 5.0 * riBulk;
    stabFactor = max(0.15, 1.0 / (dStab * dStab));
  }

  let cDrag = cdNeutral * stabFactor;
  let cHeat = min(0.025, 0.85 * cDrag);
  let rhoSfc = ps / (R_DRY * max(200.0, tAir[7u] * (1.0 + 0.608 * qAir[7u])));
  var evapBeta: f32 = 1.0;
  if (landFrac >= 0.5) {
    evapBeta = clamp(wSoil / (0.45 * wMaxSoil), 0.05, 1.0);
  }

  let massSfc = dp[7u] / GRAVITY;
  let dragRate = (rhoSfc * cDrag * vEff) / massSfc;
  let heatRate = (rhoSfc * cHeat * vEff) / massSfc;
  let evapRate = (rhoSfc * cHeat * evapBeta * vEff) / massSfc;

  var kDiff: array<f32, 7>;
  for (var k: u32 = 0u; k < 7u; k = k + 1u) {
    let dz = max(100.0, zMid[k] - zMid[k + 1u]);
    let zInt = 0.5 * (zMid[k] + zMid[k + 1u]);
    let dv = vec3<f32>(vx[k] - vx[k + 1u], vy[k] - vy[k + 1u], vz[k] - vz[k + 1u]);
    let shearSq = dot(dv, dv) / (dz * dz);

    let thvUp = (tAir[k] / exner[k]) * (1.0 + 0.608 * qAir[k]);
    let thvDn = (tAir[k + 1u] / exner[k + 1u]) * (1.0 + 0.608 * qAir[k + 1u]);
    let nSq = ((GRAVITY / max(200.0, 0.5 * (thvUp + thvDn))) * (thvUp - thvDn)) / dz;
    let ri = nSq / max(1e-6, shearSq);

    let lMax = 160.0 * exp(-zInt / 2200.0);
    let lMix = (0.4 * zInt) / (1.0 + (0.4 * zInt) / max(5.0, lMax));
    var fRi: f32 = 0.0;
    if (ri < 0.0) {
      fRi = min(4.0, 1.0 - 12.0 * ri);
    } else if (ri < 0.25) {
      let tmp = 1.0 - 4.0 * ri;
      fRi = tmp * tmp;
    }
    let kz = min(120.0, lMix * lMix * sqrt(shearSq + 1e-6) * fRi + 0.3);
    let rhoInt = pEdge[k + 1u] / (R_DRY * max(200.0, 0.5 * (tAir[k] + tAir[k + 1u])));
    kDiff[k] = (rhoInt * kz) / dz;
  }

  solveTridiag8(&vx, &dp, &kDiff, dtPhys, dragRate, 0.0);
  solveTridiag8(&vy, &dp, &kDiff, dtPhys, dragRate, 0.0);
  solveTridiag8(&vz, &dp, &kDiff, dtPhys, dragRate, 0.0);
  for (var k: u32 = 0u; k < NUM_LEVELS; k = k + 1u) {
    let vr = vx[k] * rC.x + vy[k] * rC.y + vz[k] * rC.z;
    vx[k] = vx[k] - vr * rC.x;
    vy[k] = vy[k] - vr * rC.y;
    vz[k] = vz[k] - vr * rC.z;
  }

  var thArr: array<f32, 8>;
  for (var k: u32 = 0u; k < NUM_LEVELS; k = k + 1u) {
    thArr[k] = tAir[k] / exner[k];
  }
  solveTridiag8(&thArr, &dp, &kDiff, dtPhys, heatRate, thGround);
  for (var k: u32 = 0u; k < NUM_LEVELS; k = k + 1u) {
    tAir[k] = clamp(thArr[k] * exner[k], 160.0, 360.0);
  }
  let shFlux = CP_DRY * massSfc * heatRate * (thGround - thArr[7u]) * exnerSfc;

  solveTridiag8(&qAir, &dp, &kDiff, dtPhys, evapRate, qSatSfc);
  for (var k: u32 = 0u; k < NUM_LEVELS; k = k + 1u) {
    qAir[k] = max(0.0, qAir[k]);
  }
  let evapMassFlux = massSfc * evapRate * (qSatSfc - qAir[7u]);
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

  // 5. Parcel Lifting (CAPE / CIN) & Simplified Betts-Miller Convection
  var tParcel: array<f32, 8>;
  var qParcel: array<f32, 8>;
  tParcel[7u] = tAir[7u];
  qParcel[7u] = qAir[7u];

  var cape: f32 = 0.0;
  var cin: f32 = 0.0;
  var hasPosBuoy: bool = false;
  var lnb: u32 = 7u;

  for (var ki: i32 = 6; ki >= 1; ki = ki - 1) {
    let k = u32(ki);
    let tPrev = tParcel[k + 1u];
    let qPrev = qParcel[k + 1u];
    let pPrev = pMid[k + 1u];
    let pCur = pMid[k];

    let tDry = tPrev * pow(max(1e-6, pCur / pPrev), KAPPA);
    let qsDry = satSpecHumidity(tDry, pCur);

    if (qPrev <= qsDry) {
      tParcel[k] = tDry;
      qParcel[k] = qPrev;
    } else {
      var tp = tPrev;
      let dLnP = log(pCur / pPrev) * 0.5;
      var pp = pPrev;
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
      tParcel[k] = tp;
      qParcel[k] = satSpecHumidity(tp, pCur);
    }

    let tvP = tParcel[k] * (1.0 + 0.608 * qParcel[k]);
    let tvE = tAir[k] * (1.0 + 0.608 * qAir[k]);
    let dLnLayer = log(pEdge[k + 1u] / max(1.0, pEdge[k]));
    let buoy = R_DRY * (tvP - tvE) * dLnLayer;

    if (buoy > 0.0) {
      cape = cape + buoy;
      hasPosBuoy = true;
      lnb = k;
    } else if (!hasPosBuoy) {
      cin = cin - buoy;
    }
  }

  var precipConv: f32 = 0.0;
  if (cape > 15.0 && lnb < 7u) {
    let rhTarget: f32 = 0.72;
    let alphaConv = 1.0 - exp(-dtPhys / 7200.0);

    var deltaH: f32 = 0.0;
    var deltaQ: f32 = 0.0;
    var sumCpM: f32 = 0.0;
    for (var k: u32 = lnb; k <= 7u; k = k + 1u) {
      let mK = dp[k] / GRAVITY;
      let qTgt = rhTarget * satSpecHumidity(tParcel[k], pMid[k]);
      deltaH = deltaH + CP_DRY * (tParcel[k] - tAir[k]) * mK;
      deltaQ = deltaQ + L_VAPOR * (qAir[k] - qTgt) * mK;
      sumCpM = sumCpM + CP_DRY * mK;
    }

    if (deltaQ > 0.0 && deltaH > 0.0 && sumCpM > 0.0) {
      let shiftT = (deltaQ - deltaH) / sumCpM;
      for (var k: u32 = lnb; k <= 7u; k = k + 1u) {
        let qTgt = rhTarget * satSpecHumidity(tParcel[k], pMid[k]);
        tAir[k] = tAir[k] + alphaConv * (tParcel[k] + shiftT - tAir[k]);
        qAir[k] = max(0.0, qAir[k] + alphaConv * (qTgt - qAir[k]));
      }
      precipConv = (alphaConv * deltaQ) / (L_VAPOR * dtPhys);
    } else if (deltaH > 0.0 && sumCpM > 0.0) {
      var sumM: f32 = 0.0;
      var sumQdiff: f32 = 0.0;
      for (var k: u32 = lnb; k <= 7u; k = k + 1u) {
        let mK = dp[k] / GRAVITY;
        let qTgt = rhTarget * satSpecHumidity(tParcel[k], pMid[k]);
        sumQdiff = sumQdiff + (qTgt - qAir[k]) * mK;
        sumM = sumM + mK;
      }
      let shiftQ = sumQdiff / max(1.0, sumM);
      let shiftT = -deltaH / sumCpM;
      for (var k: u32 = lnb; k <= 7u; k = k + 1u) {
        let qTgt = rhTarget * satSpecHumidity(tParcel[k], pMid[k]) - shiftQ;
        tAir[k] = tAir[k] + 0.5 * alphaConv * (tParcel[k] + shiftT - tAir[k]);
        qAir[k] = max(0.0, qAir[k] + 0.5 * alphaConv * (qTgt - qAir[k]));
      }
    }
  }

  // 6. Slab Ocean / Land Surface Temperature & Soil Moisture Update
  let netSfcFlux = swSfcAbs + downLw[8u] - upLw[8u] - shFlux - lhFlux;
  let cSfc = select(u.cOcean, u.cLand, landFrac >= 0.5);
  var dTsDt = netSfcFlux / cSfc;
  if (landFrac < 0.5) {
    dTsDt = dTsDt + ocnDiffRate;
  }
  tSfc = clamp(tSfc + dtPhys * dTsDt, 225.0, 335.0);

  let totalPrecip = max(0.0, precipLs + precipConv);
  if (landFrac >= 0.5) {
    wSoil = clamp(wSoil + dtPhys * (totalPrecip - evapMassFlux), 0.0, wMaxSoil);
  } else {
    wSoil = wMaxSoil;
  }

  let convCloud = min(0.95, (precipConv * 86400.0) / 18.0);
  colCloud = min(1.0, max(colCloud, convCloud));

  surfPool[c] = vec4<f32>(ps, tSfc, wSoil, totalPrecip);

  for (var k: u32 = 0u; k < NUM_LEVELS; k = k + 1u) {
    let sIdx = (c * NUM_LEVELS + k) * 2u;
    var qd = statePool[sIdx + 1u];
    statePool[sIdx] = vec4<f32>(vx[k], vy[k], vz[k], clamp(tAir[k] / exner[k], 160.0, 750.0));
    qd.x = clamp(qAir[k], 0.0, 0.06);
    var cLvl = cloudLvl[k];
    if (k >= 2u && k <= 6u) {
      cLvl = max(cLvl, convCloud);
    }
    qd.w = cLvl;
    statePool[sIdx + 1u] = qd;
  }

  // 7. Sailing & Subgrid Thunderstorm Diagnostics
  let r10 = clamp(log(10.0 / z0) / log(zSfc / z0), 0.38, 0.88);
  let v10 = vec3<f32>(vx[7u], vy[7u], vz[7u]) * r10;

  let t2m = 0.65 * tAir[7u] + 0.35 * tSfc;
  let tMeanCol = max(255.0, t2m + 0.00325 * elev);
  let mslp = ps * exp((GRAVITY * elev) / (R_DRY * tMeanCol));

  let deepShear = length(vec3<f32>(vx[2u] - vx[7u], vy[2u] - vy[7u], vz[2u] - vz[7u]));
  let v500Mag = length(vec3<f32>(vx[3u], vy[3u], vz[3u]));
  let omega700 = statePool[(c * NUM_LEVELS + 4u) * 2u + 1u].z;

  let precipMmDay = totalPrecip * 86400.0;
  let fCape = clamp((cape - 80.0) / 1100.0, 0.0, 1.5);
  let fCin = exp(-cin / 120.0);
  let fLift = clamp(0.30 + max(0.0, -omega700) / 0.08 + (precipConv * 86400.0) / 14.0, 0.0, 1.5);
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
