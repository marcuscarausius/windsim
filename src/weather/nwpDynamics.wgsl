// WindSim Global NWP Dynamical Core (WGSL Compute)
// 12-Level Hybrid Sigma-P Hydrostatic Primitive Equations on Equiangular Cubed Sphere
// Strictly 6 storage buffers (<= 8 WebGPU limit), zero WGSL reserved keywords.

const NUM_LEVELS: u32 = 12u;
const K_SFC: u32 = 11u;
const K_SHEAR_TOP: u32 = 3u;
const K_500: u32 = 5u;
const K_700: u32 = 6u;
const R_DRY: f32 = 287.05;
const CP_DRY: f32 = 1004.5;
const KAPPA: f32 = 0.28576406;
const GRAVITY: f32 = 9.80665;
const P_REF: f32 = 100000.0;
const T_REF: f32 = 288.0;

struct DynUniforms {
  numCells: u32,
  baseSlot: u32,
  inSlot: u32,
  outSlot: u32,
  stage: u32,
  pad0: u32,
  pad1: u32,
  pad2: u32,
  dt: f32,
  omegaRot: f32,
  radiusM: f32,
  nu4: f32,
  sunX: f32,
  sunY: f32,
  sunZ: f32,
  solarConst: f32,
};

@group(0) @binding(0) var<uniform> u: DynUniforms;
// cellGeom: 8 vec4 per cell
@group(0) @binding(1) var<storage, read> cellGeom: array<vec4<f32>>;
// edgeGeom: 16 vec4 per cell (4 edges x 4 vec4)
@group(0) @binding(2) var<storage, read> edgeGeom: array<vec4<f32>>;
// statePool: 4 slots x (numCells * 12 * 2) vec4
@group(0) @binding(3) var<storage, read_write> statePool: array<vec4<f32>>;
// surfPool: 4 slots x numCells vec4
@group(0) @binding(4) var<storage, read_write> surfPool: array<vec4<f32>>;
// gradBuf: numCells * 12 * 6 vec4
@group(0) @binding(5) var<storage, read_write> gradBuf: array<vec4<f32>>;
// diag2d: numCells * 4 vec4
@group(0) @binding(6) var<storage, read_write> diag2d: array<vec4<f32>>;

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

// Returns vec4(pTop, pBot, dp, pMid) and alpha in separate helper
fn levelPressures(ps: f32, k: u32) -> vec4<f32> {
  let pTop = hybridA(k) * P_REF + hybridB(k) * ps;
  let pBot = hybridA(k + 1u) * P_REF + hybridB(k + 1u) * ps;
  let dp = max(10.0, pBot - pTop);
  let lnRatio = log(pBot / max(1.0, pTop));
  let alpha = clamp(1.0 - (pTop / dp) * lnRatio, 1e-4, 0.99);
  let pMid = pBot * exp(-alpha);
  return vec4<f32>(pTop, pBot, dp, pMid);
}

fn levelAlpha(pTop: f32, pBot: f32, dp: f32) -> f32 {
  let lnRatio = log(pBot / max(1.0, pTop));
  return clamp(1.0 - (pTop / dp) * lnRatio, 1e-4, 0.99);
}

fn parallelTransport(v: vec3<f32>, rFrom: vec3<f32>, rTo: vec3<f32>) -> vec3<f32> {
  let denom = 1.0 + dot(rFrom, rTo);
  if (denom > 1e-12) {
    let fac = dot(v, rTo) / denom;
    return v - fac * (rFrom + rTo);
  }
  return v;
}

fn venkatLimiter(dMax: f32, dMin: f32, dFace: f32, epsSq: f32) -> f32 {
  if (dFace > 1e-12) {
    let a = max(0.0, dMax);
    let b = dFace;
    let num = a * a + 2.0 * a * b + epsSq;
    let den = a * a + 2.0 * b * b + a * b + epsSq;
    return clamp(num / den, 0.0, 1.0);
  }
  if (dFace < -1e-12) {
    let a = max(0.0, -dMin);
    let b = -dFace;
    let num = a * a + 2.0 * a * b + epsSq;
    let den = a * a + 2.0 * b * b + a * b + epsSq;
    return clamp(num / den, 0.0, 1.0);
  }
  return 1.0;
}

fn barthLimiter(dMax: f32, dMin: f32, dFace: f32) -> f32 {
  if (dFace > 1e-12) {
    return clamp(dMax / dFace, 0.0, 1.0);
  }
  if (dFace < -1e-12) {
    return clamp(dMin / dFace, 0.0, 1.0);
  }
  return 1.0;
}

fn state3dOffset(slot: u32, c: u32, k: u32) -> u32 {
  return (slot * u.numCells * NUM_LEVELS + c * NUM_LEVELS + k) * 2u;
}

fn surfOffset(slot: u32, c: u32) -> u32 {
  return slot * u.numCells + c;
}

// =========================================================================
// Pass A1: Simmons-Burridge hydrostatic integration with reference split
// =========================================================================
@compute @workgroup_size(64)
fn computeHydrostatic(@builtin(global_invocation_id) gid: vec3<u32>) {
  let c = gid.x;
  if (c >= u.numCells) {
    return;
  }
  let ps = surfPool[surfOffset(u.inSlot, c)].x;
  let elev = cellGeom[c * 8u + 3u].x;
  var phiBot = GRAVITY * elev + R_DRY * T_REF * log(ps / P_REF);

  for (var ki: i32 = 11; ki >= 0; ki = ki - 1) {
    let k = u32(ki);
    let sIdx = state3dOffset(u.inSlot, c, k);
    let vTh = statePool[sIdx];
    var qD = statePool[sIdx + 1u];

    let lp = levelPressures(ps, k);
    let pTop = lp.x;
    let pBot = lp.y;
    let dp = lp.z;
    let pMid = lp.w;
    let alpha = levelAlpha(pTop, pBot, dp);

    let tAir = vTh.w * pow(max(1e-6, pMid / P_REF), KAPPA);
    let tvPrime = tAir * (1.0 + 0.608 * max(0.0, qD.x)) - T_REF;
    let phiFull = phiBot + alpha * R_DRY * tvPrime;

    qD.y = phiFull;
    statePool[sIdx + 1u] = qD;
    phiBot = phiBot + R_DRY * tvPrime * log(pBot / max(1.0, pTop));
  }
}

// =========================================================================
// Pass A2: Exact 2nd-order WLS tangent gradients, PGF, and TVD limiters
// =========================================================================
@compute @workgroup_size(64)
fn computeGradients(@builtin(global_invocation_id) gid: vec3<u32>) {
  let idx3d = gid.x;
  let total3d = u.numCells * NUM_LEVELS;
  if (idx3d >= total3d) {
    return;
  }
  let c = idx3d / NUM_LEVELS;
  let k = idx3d % NUM_LEVELS;

  let cBase = c * 8u;
  let rC = cellGeom[cBase].xyz;
  let psC = surfPool[surfOffset(u.inSlot, c)].x;

  let sIdx = state3dOffset(u.inSlot, c, k);
  let vThC = statePool[sIdx];
  let qDC = statePool[sIdx + 1u];
  let vC = vThC.xyz;
  let thC = vThC.w;
  let qC = qDC.x;
  let phiC = qDC.y;

  let lpC = levelPressures(psC, k);
  let dpC = lpC.z;
  let pMidC = lpC.w;
  let lnPC = log(pMidC);
  let tC = thC * pow(max(1e-6, pMidC / P_REF), KAPPA);
  let tvPrime = tC * (1.0 + 0.608 * max(0.0, qC)) - T_REF;

  var gPhi = vec3<f32>(0.0);
  var gLnP = vec3<f32>(0.0);
  var gTh = vec3<f32>(0.0);
  var gQ = vec3<f32>(0.0);
  var gVx = vec3<f32>(0.0);
  var gVy = vec3<f32>(0.0);
  var gVz = vec3<f32>(0.0);

  var thMax: f32 = 0.0;
  var thMin: f32 = 0.0;
  var qMax: f32 = 0.0;
  var qMin: f32 = 0.0;
  var vxMax: f32 = 0.0;
  var vxMin: f32 = 0.0;
  var vyMax: f32 = 0.0;
  var vyMin: f32 = 0.0;
  var vzMax: f32 = 0.0;
  var vzMin: f32 = 0.0;

  for (var d: u32 = 0u; d < 4u; d = d + 1u) {
    let eBase = (c * 4u + d) * 4u;
    let nb = u32(edgeGeom[eBase + 2u].w + 0.5);
    let wVec = cellGeom[cBase + 4u + d].xyz;

    let nbSIdx = state3dOffset(u.inSlot, nb, k);
    let nbVTh = statePool[nbSIdx];
    let nbQD = statePool[nbSIdx + 1u];
    let rN = cellGeom[nb * 8u].xyz;
    let psN = surfPool[surfOffset(u.inSlot, nb)].x;
    let pMidN = levelPressures(psN, k).w;

    let dPhi = nbQD.y - phiC;
    let dLnP = log(pMidN) - lnPC;
    let dTh = nbVTh.w - thC;
    let dQ = nbQD.x - qC;
    let ptV = parallelTransport(nbVTh.xyz, rN, rC);
    let dV = ptV - vC;

    gPhi = gPhi + wVec * dPhi;
    gLnP = gLnP + wVec * dLnP;
    gTh = gTh + wVec * dTh;
    gQ = gQ + wVec * dQ;
    gVx = gVx + wVec * dV.x;
    gVy = gVy + wVec * dV.y;
    gVz = gVz + wVec * dV.z;

    thMax = max(thMax, dTh);
    thMin = min(thMin, dTh);
    qMax = max(qMax, dQ);
    qMin = min(qMin, dQ);
    vxMax = max(vxMax, dV.x);
    vxMin = min(vxMin, dV.x);
    vyMax = max(vyMax, dV.y);
    vyMin = min(vyMin, dV.y);
    vzMax = max(vzMax, dV.z);
    vzMin = min(vzMin, dV.z);
  }

  var psiTh: f32 = 1.0;
  var psiQ: f32 = 1.0;
  var psiVx: f32 = 1.0;
  var psiVy: f32 = 1.0;
  var psiVz: f32 = 1.0;

  for (var d: u32 = 0u; d < 4u; d = d + 1u) {
    let eBase = (c * 4u + d) * 4u;
    let drm = edgeGeom[eBase + 3u].xyz;

    psiTh = min(psiTh, venkatLimiter(thMax, thMin, dot(gTh, drm), 0.25));
    psiQ = min(psiQ, barthLimiter(qMax, qMin, dot(gQ, drm)));
    psiVx = min(psiVx, venkatLimiter(vxMax, vxMin, dot(gVx, drm), 0.25));
    psiVy = min(psiVy, venkatLimiter(vyMax, vyMin, dot(gVy, drm), 0.25));
    psiVz = min(psiVz, venkatLimiter(vzMax, vzMin, dot(gVz, drm), 0.25));
  }

  var pgf = -(gPhi + R_DRY * tvPrime * gLnP);
  pgf = pgf - dot(pgf, rC) * rC;

  let gBase = idx3d * 6u;
  gradBuf[gBase + 0u] = vec4<f32>(pgf, tvPrime);
  gradBuf[gBase + 1u] = vec4<f32>(gTh * psiTh, pMidC);
  gradBuf[gBase + 2u] = vec4<f32>(gQ * psiQ, dpC);
  gradBuf[gBase + 3u] = vec4<f32>(gVx * psiVx, 0.0);
  gradBuf[gBase + 4u] = vec4<f32>(gVy * psiVy, 0.0);
  gradBuf[gBase + 5u] = vec4<f32>(gVz * psiVz, 0.0);
}

// =========================================================================
// Pass B: Flux divergence, vertical advection, Coriolis, sponge & SSP-RK3
// Coalesced 2D workgroup (k = 0..11 contiguous along X, 8 columns along Y):
//  - Eliminates stride-12 uncoalesced statePool/gradBuf warp loads
//  - Eliminates 157-float per-thread local array register spilling
//  - Loads 2D edgeGeom/rN and computes upwind acos(dotNM) once per column
// =========================================================================
const FLUX_COLS_PER_WG: u32 = 8u;

var<workgroup> shEdge0: array<array<vec4<f32>, 4>, 8>;
var<workgroup> shEdge1: array<array<vec4<f32>, 4>, 8>;
var<workgroup> shEdge2: array<array<vec4<f32>, 4>, 8>;
var<workgroup> shEdge3: array<array<vec4<f32>, 4>, 8>;
var<workgroup> shRn: array<array<vec4<f32>, 4>, 8>;
var<workgroup> shNrm: array<array<vec4<f32>, 4>, 8>;
var<workgroup> shDivM: array<array<f32, 12>, 8>;
var<workgroup> shVThIn: array<array<vec4<f32>, 12>, 8>;
var<workgroup> shQIn: array<array<f32, 12>, 8>;

@compute @workgroup_size(12, 8, 1)
fn computeFluxAndStage(
  @builtin(local_invocation_id) lid: vec3<u32>,
  @builtin(workgroup_id) wgid: vec3<u32>,
) {
  let k = lid.x;
  let localCol = lid.y;
  let c = wgid.x * FLUX_COLS_PER_WG + localCol;
  let valid = c < u.numCells;

  var rC = vec3<f32>(0.0);
  var invArea: f32 = 0.0;
  var s2Base = vec4<f32>(0.0);
  var ps0: f32 = 0.0;
  var psIn: f32 = 0.0;

  var idx3d: u32 = 0u;
  var vC = vec3<f32>(0.0);
  var thC: f32 = 0.0;
  var qC: f32 = 0.0;
  var phiC: f32 = 0.0;

  // Phase 0: Cache 2D edge geometry (threads k=0..3) and 12-level inSlot column state
  if (valid) {
    let cBase = c * 8u;
    rC = cellGeom[cBase].xyz;
    invArea = cellGeom[cBase + 2u].w;

    s2Base = surfPool[surfOffset(u.baseSlot, c)];
    let s2In = surfPool[surfOffset(u.inSlot, c)];
    ps0 = s2Base.x;
    psIn = s2In.x;

    idx3d = c * NUM_LEVELS + k;
    let inSIdx = state3dOffset(u.inSlot, c, k);
    let vThC = statePool[inSIdx];
    let qDC = statePool[inSIdx + 1u];
    vC = vThC.xyz;
    thC = vThC.w;
    qC = qDC.x;
    phiC = qDC.y;
    shVThIn[localCol][k] = vThC;
    shQIn[localCol][k] = qC;

    if (k < 4u) {
      let eBase = (c * 4u + k) * 4u;
      let e0 = edgeGeom[eBase + 0u];
      let e1 = edgeGeom[eBase + 1u];
      let e2 = edgeGeom[eBase + 2u];
      let e3 = edgeGeom[eBase + 3u];
      shEdge0[localCol][k] = e0;
      shEdge1[localCol][k] = e1;
      shEdge2[localCol][k] = e2;
      shEdge3[localCol][k] = e3;

      let nb = u32(e2.w + 0.5);
      let rN = cellGeom[nb * 8u].xyz;
      shRn[localCol][k] = vec4<f32>(rN, 0.0);

      let mVec = e1.xyz;
      let dotNM = clamp(dot(rN, mVec), -1.0, 1.0);
      let distNM = u.radiusM * acos(dotNM);
      var nrm = mVec - dotNM * rN;
      let nrmLen = length(nrm);
      if (nrmLen > 1e-12) {
        nrm = nrm * (distNM / nrmLen);
      } else {
        nrm = vec3<f32>(0.0);
      }
      shNrm[localCol][k] = vec4<f32>(nrm, 0.0);
    }
  }

  workgroupBarrier();

  let dt = u.dt;
  let tauRC = 0.28 * dt;
  let spongeRate = 1.0 / (2.5 * 86400.0);

  var pgfC = vec3<f32>(0.0);
  var dpC: f32 = 0.0;
  var divTh_k: f32 = 0.0;
  var divQ_k: f32 = 0.0;
  var divV_k = vec3<f32>(0.0);

  // Phase 1: Horizontal flux divergence (coalesced across k = 0..11)
  if (valid) {
    let gBase = idx3d * 6u;
    let g0 = gradBuf[gBase + 0u];
    let g1 = gradBuf[gBase + 1u];
    let g2 = gradBuf[gBase + 2u];
    let g3 = gradBuf[gBase + 3u].xyz;
    let g4 = gradBuf[gBase + 4u].xyz;
    let g5 = gradBuf[gBase + 5u].xyz;

    pgfC = g0.xyz;
    let tvPC = g0.w;
    let gThC = g1.xyz;
    let pMidC = g1.w;
    let gQC = g2.xyz;
    dpC = g2.w;
    let lnPC = log(pMidC);

    var fM: f32 = 0.0;
    var fTh: f32 = 0.0;
    var fQ: f32 = 0.0;
    var fV = vec3<f32>(0.0);

    for (var d: u32 = 0u; d < 4u; d = d + 1u) {
      let e0 = shEdge0[localCol][d];
      let e1 = shEdge1[localCol][d];
      let e2 = shEdge2[localCol][d];
      let e3 = shEdge3[localCol][d];

      let nVec = e0.xyz;
      let edgeLen = e0.w;
      let mVec = e1.xyz;
      let distCenter = e1.w;
      let eDir = e2.xyz;
      let nb = u32(e2.w + 0.5);
      let drm = e3.xyz;
      let cosNO = e3.w;
      let rN = shRn[localCol][d].xyz;

      let nbIdx3d = nb * NUM_LEVELS + k;
      let nbSIdx = state3dOffset(u.inSlot, nb, k);
      let nbGBase = nbIdx3d * 6u;

      let nbVTh = statePool[nbSIdx];
      let nbQD = statePool[nbSIdx + 1u];
      let vN = nbVTh.xyz;
      let phiN = nbQD.y;

      let nbG0 = gradBuf[nbGBase + 0u];
      let nbG1 = gradBuf[nbGBase + 1u];
      let nbG2 = gradBuf[nbGBase + 2u];
      let pgfN = nbG0.xyz;
      let tvPN = nbG0.w;
      let pMidN = nbG1.w;
      let dpN = nbG2.w;

      let vCm = parallelTransport(vC, rC, mVec);
      let vNm = parallelTransport(vN, rN, mVec);
      let pCm = parallelTransport(pgfC, rC, mVec);
      let pNm = parallelTransport(pgfN, rN, mVec);

      let unBar = 0.5 * dot(vCm + vNm, nVec);
      let pgfFace = -(phiN - phiC) / distCenter - R_DRY * 0.5 * (tvPC + tvPN) * ((log(pMidN) - lnPC) / distCenter);
      let pgfAvg = 0.5 * dot(pCm + pNm, eDir);
      let un = unBar + tauRC * (pgfFace - pgfAvg) * cosNO;

      let dpFace = 0.5 * (dpC + dpN);
      let fluxM = dpFace * un * edgeLen;

      var thU: f32;
      var qU: f32;
      var vUm: vec3<f32>;

      if (un >= 0.0) {
        thU = thC + dot(gThC, drm);
        qU = qC + dot(gQC, drm);
        let rV = vec3<f32>(
          vC.x + dot(g3, drm),
          vC.y + dot(g4, drm),
          vC.z + dot(g5, drm),
        );
        vUm = parallelTransport(rV, rC, mVec);
      } else {
        let nrm = shNrm[localCol][d].xyz;
        let nbG3 = gradBuf[nbGBase + 3u].xyz;
        let nbG4 = gradBuf[nbGBase + 4u].xyz;
        let nbG5 = gradBuf[nbGBase + 5u].xyz;

        thU = nbVTh.w + dot(nbG1.xyz, nrm);
        qU = nbQD.x + dot(nbG2.xyz, nrm);
        let rV = vec3<f32>(
          vN.x + dot(nbG3, nrm),
          vN.y + dot(nbG4, nrm),
          vN.z + dot(nbG5, nrm),
        );
        vUm = parallelTransport(rV, rN, mVec);
      }

      let vUc = parallelTransport(vUm, mVec, rC);
      fM = fM + fluxM;
      fTh = fTh + fluxM * thU;
      fQ = fQ + fluxM * max(0.0, qU);
      fV = fV + fluxM * vUc;
    }

    shDivM[localCol][k] = fM * invArea;
    divTh_k = fTh * invArea;
    divQ_k = fQ * invArea;
    divV_k = fV * invArea;
  }

  workgroupBarrier();

  // Phase 2: Exact vertical continuity prefix sum, upwind vertical advection & SSP-RK3 update
  if (valid) {
    var sumDivM: f32 = 0.0;
    var cumTop: f32 = 0.0;
    var cumBot: f32 = 0.0;
    for (var j: u32 = 0u; j < NUM_LEVELS; j = j + 1u) {
      let dm = shDivM[localCol][j];
      sumDivM = sumDivM + dm;
      if (j < k) {
        cumTop = cumTop + dm;
      }
      if (j <= k) {
        cumBot = cumBot + dm;
      }
    }

    let dPsDt = -sumDivM;
    let mTop = select(0.0, -hybridB(k) * dPsDt - cumTop, k > 0u);
    let mBot = select(0.0, -hybridB(k + 1u) * dPsDt - cumBot, k < K_SFC);

    let psEuler = psIn + dt * dPsDt;
    var psNew: f32;
    if (u.stage == 0u) {
      psNew = psEuler;
    } else if (u.stage == 1u) {
      psNew = ps0 + 0.25 * (psEuler - ps0);
    } else {
      psNew = ps0 + (2.0 / 3.0) * (psEuler - ps0);
    }
    psNew = clamp(psNew, 40000.0, 115000.0);

    if (k == 0u) {
      surfPool[surfOffset(u.outSlot, c)] = vec4<f32>(psNew, s2Base.y, s2Base.z, s2Base.w);
    }

    let dA = hybridA(k + 1u) - hybridA(k);
    let dB = hybridB(k + 1u) - hybridB(k);
    let dp0 = dA * P_REF + dB * ps0;
    let dpIn = dpC;
    let dpNew = dA * P_REF + dB * psNew;

    var vFluxTh: f32 = 0.0;
    var vFluxQ: f32 = 0.0;
    var vFluxV = vec3<f32>(0.0);

    if (k > 0u) {
      let upK = select(k, k - 1u, mTop >= 0.0);
      let upVt = shVThIn[localCol][upK];
      vFluxTh = vFluxTh - mTop * upVt.w;
      vFluxQ = vFluxQ - mTop * shQIn[localCol][upK];
      vFluxV = vFluxV - mTop * upVt.xyz;
    }
    if (k < K_SFC) {
      let upK = select(k + 1u, k, mBot >= 0.0);
      let upVt = shVThIn[localCol][upK];
      vFluxTh = vFluxTh + mBot * upVt.w;
      vFluxQ = vFluxQ + mBot * shQIn[localCol][upK];
      vFluxV = vFluxV + mBot * upVt.xyz;
    }

    var acc = pgfC + vec3<f32>(2.0 * u.omegaRot * vC.y, -2.0 * u.omegaRot * vC.x, 0.0);
    if (k == 0u) {
      acc = acc - spongeRate * vC;
    }

    let eulMv = dpIn * vC + dt * (-divV_k - vFluxV + dpIn * acc);
    let eulMth = dpIn * thC + dt * (-divTh_k - vFluxTh);
    let eulMq = dpIn * qC + dt * (-divQ_k - vFluxQ);

    let baseSIdx = state3dOffset(u.baseSlot, c, k);
    let outSIdx = state3dOffset(u.outSlot, c, k);
    let baseVTh = statePool[baseSIdx];
    let baseQD = statePool[baseSIdx + 1u];

    let m0v = dp0 * baseVTh.xyz;
    let m0th = dp0 * baseVTh.w;
    let m0q = dp0 * baseQD.x;
    var newMv: vec3<f32>;
    var newMth: f32;
    var newMq: f32;
    if (u.stage == 0u) {
      newMv = eulMv;
      newMth = eulMth;
      newMq = eulMq;
    } else if (u.stage == 1u) {
      newMv = m0v + 0.25 * (eulMv - m0v);
      newMth = m0th + 0.25 * (eulMth - m0th);
      newMq = m0q + 0.25 * (eulMq - m0q);
    } else {
      newMv = m0v + (2.0 / 3.0) * (eulMv - m0v);
      newMth = m0th + (2.0 / 3.0) * (eulMth - m0th);
      newMq = m0q + (2.0 / 3.0) * (eulMq - m0q);
    }

    let invDp = 1.0 / max(10.0, dpNew);
    var vNew = newMv * invDp;
    vNew = vNew - dot(vNew, rC) * rC;
    let vMag = length(vNew);
    if (vMag > 140.0) {
      vNew = vNew * (140.0 / vMag);
    }

    let bMid = 0.5 * (hybridB(k) + hybridB(k + 1u));
    let omega = 0.5 * (mTop + mBot) + bMid * dPsDt;

    statePool[outSIdx] = vec4<f32>(vNew, clamp(newMth * invDp, 160.0, 750.0));
    statePool[outSIdx + 1u] = vec4<f32>(clamp(newMq * invDp, 0.0, 0.06), phiC, omega, baseQD.w);
  }
}

// =========================================================================
// Pass C1: Prepare terrain-referenced theta' in slot 3 (.y of vec1)
// =========================================================================
@compute @workgroup_size(64)
fn hyperdiffPrep(@builtin(global_invocation_id) gid: vec3<u32>) {
  let idx3d = gid.x;
  if (idx3d >= u.numCells * NUM_LEVELS) {
    return;
  }
  let c = idx3d / NUM_LEVELS;
  let k = idx3d % NUM_LEVELS;
  let ps = surfPool[surfOffset(0u, c)].x;
  let pMid = levelPressures(ps, k).w;
  let thRef = T_REF * pow(max(1e-6, P_REF / pMid), KAPPA);
  let sIdx0 = state3dOffset(0u, c, k);
  let sIdx3 = state3dOffset(3u, c, k);
  var qd3 = statePool[sIdx3 + 1u];
  qd3.y = statePool[sIdx0].w - thRef;
  statePool[sIdx3 + 1u] = qd3;
}

// =========================================================================
// Pass C2: Compute conservative spherical Laplacian into slot 3
// =========================================================================
@compute @workgroup_size(64)
fn hyperdiffLap(@builtin(global_invocation_id) gid: vec3<u32>) {
  let idx3d = gid.x;
  if (idx3d >= u.numCells * NUM_LEVELS) {
    return;
  }
  let c = idx3d / NUM_LEVELS;
  let k = idx3d % NUM_LEVELS;
  let cBase = c * 8u;
  let rC = cellGeom[cBase].xyz;
  let invArea = cellGeom[cBase + 2u].w;

  let sIdx0 = state3dOffset(0u, c, k);
  let sIdx3 = state3dOffset(3u, c, k);
  let vC = statePool[sIdx0].xyz;
  let qC = statePool[sIdx0 + 1u].x;
  let thPC = statePool[sIdx3 + 1u].y;

  var lV = vec3<f32>(0.0);
  var lTh: f32 = 0.0;
  var lQ: f32 = 0.0;

  for (var d: u32 = 0u; d < 4u; d = d + 1u) {
    let eBase = (c * 4u + d) * 4u;
    let nb = u32(edgeGeom[eBase + 2u].w + 0.5);
    let wLap = cellGeom[cBase + 4u + d].w;
    let rN = cellGeom[nb * 8u].xyz;
    let nb0 = state3dOffset(0u, nb, k);
    let nb3 = state3dOffset(3u, nb, k);

    let ptV = parallelTransport(statePool[nb0].xyz, rN, rC);
    lV = lV + wLap * (ptV - vC);
    lTh = lTh + wLap * (statePool[nb3 + 1u].y - thPC);
    lQ = lQ + wLap * (statePool[nb0 + 1u].x - qC);
  }

  statePool[sIdx3] = vec4<f32>(lV * invArea, lTh * invArea);
  var qd3 = statePool[sIdx3 + 1u];
  qd3.x = lQ * invArea;
  statePool[sIdx3 + 1u] = qd3;
}

// =========================================================================
// Pass C3: Apply biharmonic hyperdiffusion (-dt * nu4 * nabla^2(lap)) to slot 0
// =========================================================================
@compute @workgroup_size(64)
fn hyperdiffApply(@builtin(global_invocation_id) gid: vec3<u32>) {
  let idx3d = gid.x;
  if (idx3d >= u.numCells * NUM_LEVELS) {
    return;
  }
  let c = idx3d / NUM_LEVELS;
  let k = idx3d % NUM_LEVELS;
  let cBase = c * 8u;
  let rC = cellGeom[cBase].xyz;
  let invArea = cellGeom[cBase + 2u].w;

  let sIdx0 = state3dOffset(0u, c, k);
  let sIdx3 = state3dOffset(3u, c, k);
  let lapC = statePool[sIdx3];
  let lQC = statePool[sIdx3 + 1u].x;

  var bV = vec3<f32>(0.0);
  var bTh: f32 = 0.0;
  var bQ: f32 = 0.0;

  for (var d: u32 = 0u; d < 4u; d = d + 1u) {
    let eBase = (c * 4u + d) * 4u;
    let nb = u32(edgeGeom[eBase + 2u].w + 0.5);
    let wLap = cellGeom[cBase + 4u + d].w;
    let rN = cellGeom[nb * 8u].xyz;
    let nb3 = state3dOffset(3u, nb, k);
    let nbLap = statePool[nb3];
    let ptV = parallelTransport(nbLap.xyz, rN, rC);
    bV = bV + wLap * (ptV - lapC.xyz);
    bTh = bTh + wLap * (nbLap.w - lapC.w);
    bQ = bQ + wLap * (statePool[nb3 + 1u].x - lQC);
  }

  let coeff = u.dt * u.nu4;
  let curVTh = statePool[sIdx0];
  var curQD = statePool[sIdx0 + 1u];

  var vNew = curVTh.xyz - coeff * (bV * invArea);
  vNew = vNew - dot(vNew, rC) * rC;
  let thNew = clamp(curVTh.w - coeff * (bTh * invArea), 160.0, 750.0);
  let qNew = max(0.0, curQD.x - 0.5 * coeff * (bQ * invArea));

  statePool[sIdx0] = vec4<f32>(vNew, thNew);
  curQD.x = qNew;
  statePool[sIdx0 + 1u] = curQD;
}

// =========================================================================
// Lightweight Diagnostics Update (for dry runs / initial state)
// =========================================================================
@compute @workgroup_size(64)
fn updateDiagnostics(@builtin(global_invocation_id) gid: vec3<u32>) {
  let c = gid.x;
  if (c >= u.numCells) {
    return;
  }
  let cBase = c * 8u;
  let rC = cellGeom[cBase].xyz;
  let elev = cellGeom[cBase + 3u].x;
  let landFrac = cellGeom[cBase + 3u].y;
  let s2 = surfPool[surfOffset(0u, c)];
  let ps = s2.x;
  let tSfc = s2.y;

  let vSfc = statePool[state3dOffset(0u, c, K_SFC)].xyz;
  let thSfc = statePool[state3dOffset(0u, c, K_SFC)].w;
  let vMid = statePool[state3dOffset(0u, c, K_500)].xyz;
  let vUp = statePool[state3dOffset(0u, c, K_SHEAR_TOP)].xyz;
  let omega700 = statePool[state3dOffset(0u, c, K_700) + 1u].z;

  let r10 = select(0.80, 0.62, landFrac >= 0.5);
  let pMidSfc = levelPressures(ps, K_SFC).w;
  let tAirSfc = thSfc * pow(max(1e-6, pMidSfc / P_REF), KAPPA);
  let t2m = 0.65 * tAirSfc + 0.35 * tSfc;
  let mslp = ps * exp((GRAVITY * elev) / (R_DRY * max(255.0, t2m + 0.00325 * elev)));
  let cosZ = max(0.0, dot(rC, vec3<f32>(u.sunX, u.sunY, u.sunZ)));

  let dBase = c * 4u;
  diag2d[dBase + 0u] = vec4<f32>(vSfc * r10, mslp);
  var d2 = diag2d[dBase + 2u];
  d2.y = length(vUp - vSfc);
  d2.z = length(vMid);
  d2.w = omega700;
  diag2d[dBase + 2u] = d2;
  var d3 = diag2d[dBase + 3u];
  d3.x = t2m;
  d3.y = u.solarConst * cosZ;
  diag2d[dBase + 3u] = d3;
}
