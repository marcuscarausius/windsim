// GPU 3D Morino Source-Doublet Boundary Element Method (Panel Hydrodynamics)
// Uses 6 storage buffers total (strictly <= WebGPU's universal 8-buffer per-stage limit)
// by packing all 9 length-N solver vectors into one contiguous `workVecs` storage buffer.

const INV_4PI: f32 = 0.07957747154594767;
const INV_2SQRTPI: f32 = 0.28209479177387814;

// Vector slot offsets inside workVecs (stride = MAX_PANELS = 1600)
const V_STRIDE: u32 = 1600u;
const S_PHI: u32 = 0u * V_STRIDE;
const S_RHS: u32 = 1u * V_STRIDE;
const S_INVD: u32 = 2u * V_STRIDE;
const S_R: u32 = 3u * V_STRIDE;
const S_RHAT: u32 = 4u * V_STRIDE;
const S_P: u32 = 5u * V_STRIDE;
const S_V: u32 = 6u * V_STRIDE;
const S_S: u32 = 7u * V_STRIDE;
const S_T: u32 = 8u * V_STRIDE;

struct PanelUniforms {
  counts: vec4<f32>,      // x = activeN, y = kuttaCount, z = freeSurfaceMirror (0/1), w = waterLevelZ
  cgRho: vec4<f32>,       // xyz = posCG, w = rho
  originWake: vec4<f32>,  // xyz = hullOrigin, w = wakeLen
  fwdQRef: vec4<f32>,     // xyz = fwdWorld, w = qRef
  portMisc: vec4<f32>,    // xyz = portWorld, w = totalMeshTris
};

struct ActivePanelGPU {
  v0_area: vec4<f32>,     // xyz = v0, w = area
  v1_sigma: vec4<f32>,    // xyz = v1, w = sigma
  v2_meshTri: vec4<f32>,  // xyz = v2, w = meshTri
  cen_pad: vec4<f32>,     // xyz = centroid, w = 0
  norm_pad: vec4<f32>,    // xyz = outward unit normal, w = 0
  vRel_pad: vec4<f32>,    // xyz = local body velocity relative to water, w = 0
  nb0: vec4<i32>,         // 3 one-ring neighbors + 1st two-ring neighbor
  nb1: vec4<i32>,         // 4 more two-ring neighbors
};

struct KuttaEdgeGPU {
  pA_core: vec4<f32>,     // xyz = pA, w = wakeCore
  pB_pad: vec4<f32>,      // xyz = pB, w = 0
  wakeDir_pad: vec4<f32>, // xyz = wakeDir, w = 0
  panels_pad: vec4<u32>,  // x = panelL, y = panelR
};

struct BiCGScalars {
  rhoPrev: f32,
  alpha: f32,
  omega: f32,
  rho: f32,
  tolSq: f32,
  tDotS: f32,
  tDotT: f32,
  iterFlag: f32, // 0 = first iter, 1 = running, -1 = converged/frozen
};

@group(0) @binding(0) var<uniform> u: PanelUniforms;
@group(0) @binding(1) var<storage, read> panels: array<ActivePanelGPU>;
@group(0) @binding(2) var<storage, read> kuttaEdges: array<KuttaEdgeGPU>;
@group(0) @binding(3) var<storage, read_write> matA: array<f32>;
@group(0) @binding(4) var<storage, read_write> matBSigma: array<f32>;
@group(0) @binding(5) var<storage, read_write> workVecs: array<f32>;
@group(0) @binding(6) var<storage, read_write> scalars: BiCGScalars;

fn triSolidAngleOver4Pi(p: vec3<f32>, v0: vec3<f32>, v1: vec3<f32>, v2: vec3<f32>) -> f32 {
  let a = v0 - p;
  let b = v1 - p;
  let c = v2 - p;
  let la = length(a);
  let lb = length(b);
  let lc = length(c);
  if (la < 1e-8 || lb < 1e-8 || lc < 1e-8) { return 0.0; }
  let num = dot(a, cross(b, c));
  let den = la * lb * lc + dot(a, b) * lc + dot(b, c) * la + dot(c, a) * lb;
  return 2.0 * atan2(num, den) * INV_4PI;
}

fn wakeTriSolidAngleOver4Pi(p: vec3<f32>, v0: vec3<f32>, v1: vec3<f32>, v2: vec3<f32>, core: f32) -> f32 {
  let a = v0 - p;
  let b = v1 - p;
  let c = v2 - p;
  let c2 = core * core;
  let la = sqrt(dot(a, a) + c2);
  let lb = sqrt(dot(b, b) + c2);
  let lc = sqrt(dot(c, c) + c2);
  let num = dot(a, cross(b, c));
  let den = la * lb * lc + dot(a, b) * lc + dot(b, c) * la + dot(c, a) * lb + c2 * core * 0.5;
  return 2.0 * atan2(num, den) * INV_4PI;
}

fn wakeQuadSolidAngleOver4Pi(
  obs: vec3<f32>,
  pA: vec3<f32>,
  pB: vec3<f32>,
  pBFar: vec3<f32>,
  pAFar: vec3<f32>,
  core: f32,
) -> f32 {
  return wakeTriSolidAngleOver4Pi(obs, pA, pB, pBFar, core)
       + wakeTriSolidAngleOver4Pi(obs, pA, pBFar, pAFar, core);
}

fn triSourcePotential(
  p: vec3<f32>,
  v0: vec3<f32>,
  v1: vec3<f32>,
  v2: vec3<f32>,
  cen: vec3<f32>,
  area: f32,
  isSelf: bool,
) -> f32 {
  if (isSelf) {
    return sqrt(max(0.0, area)) * INV_2SQRTPI;
  }
  let d = p - cen;
  let d2 = dot(d, d);
  if (d2 > 4.8 * area) {
    return (area * INV_4PI) / sqrt(d2);
  }
  let m0 = 0.5 * (v0 + v1);
  let m1 = 0.5 * (v1 + v2);
  let m2 = 0.5 * (v2 + v0);
  let eps = 1e-4 * sqrt(area) + 1e-6;
  let r0 = length(p - m0) + eps;
  let r1 = length(p - m1) + eps;
  let r2 = length(p - m2) + eps;
  return (area * INV_4PI / 3.0) * (1.0 / r0 + 1.0 / r1 + 1.0 / r2);
}

fn mirrorPt(p: vec3<f32>, waterZ: f32) -> vec3<f32> {
  return vec3<f32>(p.x, p.y, 2.0 * waterZ - p.z);
}

@compute @workgroup_size(8, 8)
fn assembleMatrix(@builtin(global_invocation_id) gid: vec3<u32>) {
  let activeN = u32(u.counts.x + 0.5);
  let j = gid.x;
  let i = gid.y;
  if (i >= activeN || j >= activeN) { return; }

  let pi = panels[i].cen_pad.xyz;
  let pj = panels[j];
  let v0 = pj.v0_area.xyz;
  let v1 = pj.v1_sigma.xyz;
  let v2 = pj.v2_meshTri.xyz;
  let area = pj.v0_area.w;
  let sigma = pj.v1_sigma.w;
  let cenj = pj.cen_pad.xyz;

  let isSelf = (i == j);
  var cij: f32 = select(triSolidAngleOver4Pi(pi, v0, v1, v2), 0.5, isSelf);
  var bij: f32 = triSourcePotential(pi, v0, v1, v2, cenj, area, isSelf);

  if (u.counts.z > 0.5) {
    let wz = u.counts.w;
    let mv0 = mirrorPt(v0, wz);
    let mv1 = mirrorPt(v2, wz);
    let mv2 = mirrorPt(v1, wz);
    let mcen = mirrorPt(cenj, wz);
    cij = cij + triSolidAngleOver4Pi(pi, mv0, mv1, mv2);
    bij = bij + triSourcePotential(pi, mv0, mv1, mv2, mcen, area, false);
  }

  let flatIdx = i * activeN + j;
  matA[flatIdx] = cij;
  matBSigma[flatIdx] = -bij * sigma;
}

@compute @workgroup_size(64)
fn finalizeRows(@builtin(global_invocation_id) gid: vec3<u32>) {
  let activeN = u32(u.counts.x + 0.5);
  let i = gid.x;
  if (i >= activeN) { return; }

  let rowOff = i * activeN;
  var bi: f32 = 0.0;
  for (var j: u32 = 0u; j < activeN; j = j + 1u) {
    bi = bi + matBSigma[rowOff + j];
  }
  workVecs[S_RHS + i] = bi;

  let kuttaCount = u32(u.counts.y + 0.5);
  let pi = panels[i].cen_pad.xyz;
  let wakeLen = u.originWake.w;
  let useMirror = u.counts.z > 0.5;
  let wz = u.counts.w;

  for (var w: u32 = 0u; w < kuttaCount; w = w + 1u) {
    let ke = kuttaEdges[w];
    let pA = ke.pA_core.xyz;
    let core = ke.pA_core.w;
    let pB = ke.pB_pad.xyz;
    let wDir = ke.wakeDir_pad.xyz;
    let pAFar = pA + wDir * wakeLen;
    let pBFar = pB + wDir * wakeLen;

    var ciw = wakeQuadSolidAngleOver4Pi(pi, pA, pB, pBFar, pAFar, core);
    if (useMirror) {
      let mPA = mirrorPt(pA, wz);
      let mPB = mirrorPt(pB, wz);
      let mPAFar = mirrorPt(pAFar, wz);
      let mPBFar = mirrorPt(pBFar, wz);
      ciw = ciw + wakeQuadSolidAngleOver4Pi(pi, mPB, mPA, mPAFar, mPBFar, core);
    }

    let pL = ke.panels_pad.x;
    let pR = ke.panels_pad.y;
    matA[rowOff + pL] = matA[rowOff + pL] + ciw;
    matA[rowOff + pR] = matA[rowOff + pR] - ciw;
  }

  let diag = matA[rowOff + i];
  if (abs(diag) > 1e-5) {
    workVecs[S_INVD + i] = 1.0 / diag;
  } else {
    workVecs[S_INVD + i] = 0.0;
  }
}

@compute @workgroup_size(64)
fn bicgInit(@builtin(global_invocation_id) gid: vec3<u32>) {
  let activeN = u32(u.counts.x + 0.5);
  let i = gid.x;
  if (i >= activeN) { return; }

  let rowOff = i * activeN;
  var ax: f32 = 0.0;
  for (var j: u32 = 0u; j < activeN; j = j + 1u) {
    ax = ax + matA[rowOff + j] * workVecs[S_PHI + j];
  }
  let ri = workVecs[S_RHS + i] - ax;
  workVecs[S_R + i] = ri;
  workVecs[S_RHAT + i] = ri;
  workVecs[S_P + i] = ri;
  workVecs[S_V + i] = 0.0;
}

var<workgroup> smemDot0: array<f32, 64>;
var<workgroup> smemDot1: array<f32, 64>;

@compute @workgroup_size(64)
fn bicgInitScalars(@builtin(local_invocation_id) lid: vec3<u32>) {
  let activeN = u32(u.counts.x + 0.5);
  let l = lid.x;
  var accR: f32 = 0.0;
  var accB: f32 = 0.0;
  var idx = l;
  while (idx < activeN) {
    let r = workVecs[S_R + idx];
    let b = workVecs[S_RHS + idx];
    accR = accR + r * r;
    accB = accB + b * b;
    idx = idx + 64u;
  }
  smemDot0[l] = accR;
  smemDot1[l] = accB;
  workgroupBarrier();
  for (var stride: u32 = 32u; stride > 0u; stride = stride >> 1u) {
    if (l < stride) {
      smemDot0[l] = smemDot0[l] + smemDot0[l + stride];
      smemDot1[l] = smemDot1[l] + smemDot1[l + stride];
    }
    workgroupBarrier();
  }
  if (l == 0u) {
    let rNormSq = smemDot0[0];
    let bNormSq = smemDot1[0];
    let tolSq = max(1e-8, 1e-7 * bNormSq);
    scalars.rho = rNormSq;
    scalars.rhoPrev = 1.0;
    scalars.alpha = 1.0;
    scalars.omega = 1.0;
    scalars.tolSq = tolSq;
    if (!(rNormSq < 1e24) || rNormSq <= tolSq) {
      scalars.iterFlag = -1.0;
    } else {
      scalars.iterFlag = 0.0;
    }
  }
}

@compute @workgroup_size(64)
fn bicgUpdateP(@builtin(global_invocation_id) gid: vec3<u32>) {
  if (scalars.iterFlag < -0.5) { return; }
  let activeN = u32(u.counts.x + 0.5);
  let i = gid.x;
  if (i >= activeN) { return; }
  if (scalars.iterFlag > 0.5) {
    let denom = scalars.rhoPrev * scalars.omega;
    let numer = scalars.rho * scalars.alpha;
    var beta: f32 = 0.0;
    if (abs(denom) > 1e-12 * max(1.0, abs(numer))) {
      beta = clamp(numer / denom, -1e4, 1e4);
    }
    workVecs[S_P + i] = workVecs[S_R + i] + beta * (workVecs[S_P + i] - scalars.omega * workVecs[S_V + i]);
  }
}

@compute @workgroup_size(64)
fn bicgMatvecV(@builtin(global_invocation_id) gid: vec3<u32>) {
  if (scalars.iterFlag < -0.5) { return; }
  let activeN = u32(u.counts.x + 0.5);
  let i = gid.x;
  if (i >= activeN) { return; }
  let rowOff = i * activeN;
  var sum: f32 = 0.0;
  for (var j: u32 = 0u; j < activeN; j = j + 1u) {
    sum = sum + matA[rowOff + j] * (workVecs[S_INVD + j] * workVecs[S_P + j]);
  }
  workVecs[S_V + i] = sum;
}

@compute @workgroup_size(64)
fn bicgReduceAlpha(@builtin(local_invocation_id) lid: vec3<u32>) {
  let activeN = u32(u.counts.x + 0.5);
  let l = lid.x;
  var acc: f32 = 0.0;
  if (scalars.iterFlag >= -0.5) {
    var idx = l;
    while (idx < activeN) {
      acc = acc + workVecs[S_RHAT + idx] * workVecs[S_V + idx];
      idx = idx + 64u;
    }
  }
  smemDot0[l] = acc;
  workgroupBarrier();
  for (var stride: u32 = 32u; stride > 0u; stride = stride >> 1u) {
    if (l < stride) { smemDot0[l] = smemDot0[l] + smemDot0[l + stride]; }
    workgroupBarrier();
  }
  if (l == 0u && scalars.iterFlag >= -0.5) {
    let rv = smemDot0[0];
    let rho = scalars.rho;
    if (!(rv == rv) || abs(rv) <= 1e-12 * max(1.0, abs(rho))) {
      scalars.alpha = 0.0;
      scalars.iterFlag = -1.0;
    } else {
      let a = rho / rv;
      if (!(a == a) || abs(a) > 1e5) {
        scalars.alpha = 0.0;
        scalars.iterFlag = -1.0;
      } else {
        scalars.alpha = a;
      }
    }
  }
}

@compute @workgroup_size(64)
fn bicgUpdateS(@builtin(global_invocation_id) gid: vec3<u32>) {
  if (scalars.iterFlag < -0.5) { return; }
  let activeN = u32(u.counts.x + 0.5);
  let i = gid.x;
  if (i >= activeN) { return; }
  workVecs[S_S + i] = workVecs[S_R + i] - scalars.alpha * workVecs[S_V + i];
}

@compute @workgroup_size(64)
fn bicgMatvecT(@builtin(global_invocation_id) gid: vec3<u32>) {
  if (scalars.iterFlag < -0.5) { return; }
  let activeN = u32(u.counts.x + 0.5);
  let i = gid.x;
  if (i >= activeN) { return; }
  let rowOff = i * activeN;
  var sum: f32 = 0.0;
  for (var j: u32 = 0u; j < activeN; j = j + 1u) {
    sum = sum + matA[rowOff + j] * (workVecs[S_INVD + j] * workVecs[S_S + j]);
  }
  workVecs[S_T + i] = sum;
}

@compute @workgroup_size(64)
fn bicgReduceOmega(@builtin(local_invocation_id) lid: vec3<u32>) {
  let activeN = u32(u.counts.x + 0.5);
  let l = lid.x;
  var accTS: f32 = 0.0;
  var accTT: f32 = 0.0;
  if (scalars.iterFlag >= -0.5) {
    var idx = l;
    while (idx < activeN) {
      let t = workVecs[S_T + idx];
      let s = workVecs[S_S + idx];
      accTS = accTS + t * s;
      accTT = accTT + t * t;
      idx = idx + 64u;
    }
  }
  smemDot0[l] = accTS;
  smemDot1[l] = accTT;
  workgroupBarrier();
  for (var stride: u32 = 32u; stride > 0u; stride = stride >> 1u) {
    if (l < stride) {
      smemDot0[l] = smemDot0[l] + smemDot0[l + stride];
      smemDot1[l] = smemDot1[l] + smemDot1[l + stride];
    }
    workgroupBarrier();
  }
  if (l == 0u && scalars.iterFlag >= -0.5) {
    let ts = smemDot0[0];
    let tt = smemDot1[0];
    scalars.tDotS = ts;
    scalars.tDotT = tt;
    if (!(tt == tt) || tt <= 1e-12 * max(1.0, abs(ts))) {
      scalars.omega = 0.0;
    } else {
      let w = ts / tt;
      if (!(w == w) || abs(w) > 1e5) {
        scalars.omega = 0.0;
      } else {
        scalars.omega = w;
      }
    }
  }
}

@compute @workgroup_size(64)
fn bicgStepXR(@builtin(global_invocation_id) gid: vec3<u32>) {
  if (scalars.iterFlag < -0.5) { return; }
  let activeN = u32(u.counts.x + 0.5);
  let i = gid.x;
  if (i >= activeN) { return; }
  let invD = workVecs[S_INVD + i];
  workVecs[S_PHI + i] = workVecs[S_PHI + i]
    + scalars.alpha * (invD * workVecs[S_P + i])
    + scalars.omega * (invD * workVecs[S_S + i]);
  workVecs[S_R + i] = workVecs[S_S + i] - scalars.omega * workVecs[S_T + i];
}

@compute @workgroup_size(64)
fn bicgReduceRho(@builtin(local_invocation_id) lid: vec3<u32>) {
  let activeN = u32(u.counts.x + 0.5);
  let l = lid.x;
  var accRho: f32 = 0.0;
  var accRNorm: f32 = 0.0;
  if (scalars.iterFlag >= -0.5) {
    var idx = l;
    while (idx < activeN) {
      let r = workVecs[S_R + idx];
      accRho = accRho + workVecs[S_RHAT + idx] * r;
      accRNorm = accRNorm + r * r;
      idx = idx + 64u;
    }
  }
  smemDot0[l] = accRho;
  smemDot1[l] = accRNorm;
  workgroupBarrier();
  for (var stride: u32 = 32u; stride > 0u; stride = stride >> 1u) {
    if (l < stride) {
      smemDot0[l] = smemDot0[l] + smemDot0[l + stride];
      smemDot1[l] = smemDot1[l] + smemDot1[l + stride];
    }
    workgroupBarrier();
  }
  if (l == 0u && scalars.iterFlag >= -0.5) {
    let rhoNew = smemDot0[0];
    let rNormSq = smemDot1[0];
    scalars.rhoPrev = scalars.rho;
    scalars.rho = rhoNew;
    if (
      !(rNormSq < 1e24) ||
      rNormSq <= scalars.tolSq ||
      abs(scalars.omega) <= 1e-10 ||
      abs(rhoNew) <= 1e-12 * max(1.0, scalars.tolSq)
    ) {
      scalars.iterFlag = -1.0;
    } else {
      scalars.iterFlag = 1.0;
    }
  }
}
