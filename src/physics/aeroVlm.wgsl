// GPU Two-Way Coupled 3D Unsteady Vortex-Ring Lattice (UVLM) + Free Vortex Wake
// + Post-Stall/Downwind Bluff-Body Separation + Wind Shadow + Per-Panel Cloth FSI Forces.
// Strictly uses 8 storage buffers (<= WebGPU universal 8-buffer per-stage limit).

const INV_4PI: f32 = 0.07957747154594767;
const PI: f32 = 3.14159265358979323846;
const INTER_SAIL_VATISTAS_CORE_M: f32 = 0.14;
const COINCIDENT_PANEL_DIST_M: f32 = 0.12;

const V_STRIDE: u32 = 256u;
const S_GAMMA: u32 = 0u * V_STRIDE;
const S_RHS: u32 = 1u * V_STRIDE;
const S_INVD: u32 = 2u * V_STRIDE;
const S_R: u32 = 3u * V_STRIDE;
const S_RHAT: u32 = 4u * V_STRIDE;
const S_P: u32 = 5u * V_STRIDE;
const S_V: u32 = 6u * V_STRIDE;
const S_S: u32 = 7u * V_STRIDE;
const S_T: u32 = 8u * V_STRIDE;
const S_SHADOW: u32 = 9u * V_STRIDE;

struct AeroUniforms {
  // x = panelCount, y = freeSurfaceMirror (0/1), z = enableStall (0/1), w = enableWindShadow (0/1)
  flags: vec4<f32>,
  // xyz = posCG, w = rhoAir
  cgRho: vec4<f32>,
  // x = qRef, y = wakeRingCount, z = 0, w = 0
  misc: vec4<f32>,
};

// Packed sail panel geometry (176 bytes = 11 vec4)
struct SailPanelGPU {
  colloc_area: vec4<f32>,     // xyz = 3/4-chord collocation point, w = area
  boundMid_sail: vec4<f32>,   // xyz = 1/4-chord bound midpoint, w = sailIndex (f32)
  boundVec_up: vec4<f32>,     // xyz = r0 - r3 bound filament, w = upstreamPanel (f32, -1 if none)
  r0_pad: vec4<f32>,
  r1_pad: vec4<f32>,
  r2_pad: vec4<f32>,
  r3_pad: vec4<f32>,
  normal_pad: vec4<f32>,      // xyz = unit panel normal
  chordDir_pad: vec4<f32>,    // xyz = unit chord vector (luff -> leech)
  vAppColloc_pad: vec4<f32>,  // xyz = apparent wind at collocation point (includes cloth velocity!)
  vAppBound_pad: vec4<f32>,   // xyz = apparent wind at bound midpoint (includes cloth velocity!)
};

// Convecting UVLM Free Vortex Wake Ring (64 bytes = 4 vec4)
struct WakeRingGPU {
  r0_gamma: vec4<f32>, // xyz = r0, w = gamma
  r1_core: vec4<f32>,  // xyz = r1, w = core radius
  r2_sail: vec4<f32>,  // xyz = r2, w = sailIndex
  r3_pad: vec4<f32>,   // xyz = r3, w = 0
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

struct AeroWGReduce {
  force_attArea: vec4<f32>,   // xyz = sailForceWorld (N), w = attachedAreaSum
  torque_totArea: vec4<f32>,  // xyz = sailTorqueWorld (N*m), w = totalAreaSum
};

@group(0) @binding(0) var<uniform> u: AeroUniforms;
@group(0) @binding(1) var<storage, read> panels: array<SailPanelGPU>;
@group(0) @binding(2) var<storage, read_write> matA: array<f32>;
@group(0) @binding(3) var<storage, read_write> workVecs: array<f32>;
@group(0) @binding(4) var<storage, read_write> scalars: BiCGScalars;
@group(0) @binding(5) var<storage, read_write> panelCp: array<f32>;
@group(0) @binding(6) var<storage, read_write> wgOut: array<AeroWGReduce>;
@group(0) @binding(7) var<storage, read_write> panelForces: array<vec4<f32>>;
@group(0) @binding(8) var<storage, read> wakeRings: array<WakeRingGPU>;

fn biotSavartSegmentFull(obs: vec3<f32>, p1: vec3<f32>, p2: vec3<f32>, minCore: f32, physCoreM: f32) -> vec3<f32> {
  let r0 = p2 - p1;
  let l0Sq = dot(r0, r0);
  if (l0Sq < 1e-10) { return vec3<f32>(0.0); }

  let r1 = obs - p1;
  let r2 = obs - p2;
  let l1 = length(r1);
  let l2 = length(r2);
  if (l1 < 1e-7 || l2 < 1e-7) { return vec3<f32>(0.0); }

  let c = cross(r1, r2);
  let cSq = dot(c, c);
  let coreSq = (0.04 * 0.04 + minCore * minCore) * l0Sq + 1e-5;
  var denom = cSq + coreSq;
  if (physCoreM > 0.0) {
    let dSq = cSq / l0Sq;
    let rc2 = physCoreM * physCoreM;
    denom = sqrt(dSq * dSq + rc2 * rc2) * l0Sq + coreSq;
  }
  let dotTerm = dot(r0, r1) / l1 - dot(r0, r2) / l2;
  let sc = (INV_4PI * dotTerm) / denom;
  return c * sc;
}

fn biotSavartSegmentCore(obs: vec3<f32>, p1: vec3<f32>, p2: vec3<f32>, minCore: f32) -> vec3<f32> {
  return biotSavartSegmentFull(obs, p1, p2, minCore, 0.0);
}

fn biotSavartSegment(obs: vec3<f32>, p1: vec3<f32>, p2: vec3<f32>) -> vec3<f32> {
  return biotSavartSegmentFull(obs, p1, p2, 0.0, 0.0);
}

fn biotSavartRingCore(obs: vec3<f32>, r0: vec3<f32>, r1: vec3<f32>, r2: vec3<f32>, r3: vec3<f32>, minCore: f32) -> vec3<f32> {
  return biotSavartSegmentFull(obs, r0, r1, minCore, 0.0)
       + biotSavartSegmentFull(obs, r1, r2, minCore, 0.0)
       + biotSavartSegmentFull(obs, r2, r3, minCore, 0.0)
       + biotSavartSegmentFull(obs, r3, r0, minCore, 0.0);
}

fn biotSavartRingPhys(obs: vec3<f32>, r0: vec3<f32>, r1: vec3<f32>, r2: vec3<f32>, r3: vec3<f32>, physCoreM: f32) -> vec3<f32> {
  return biotSavartSegmentFull(obs, r0, r1, 0.0, physCoreM)
       + biotSavartSegmentFull(obs, r1, r2, 0.0, physCoreM)
       + biotSavartSegmentFull(obs, r2, r3, 0.0, physCoreM)
       + biotSavartSegmentFull(obs, r3, r0, 0.0, physCoreM);
}

fn biotSavartRing(obs: vec3<f32>, r0: vec3<f32>, r1: vec3<f32>, r2: vec3<f32>, r3: vec3<f32>) -> vec3<f32> {
  return biotSavartSegmentFull(obs, r0, r1, 0.0, 0.0)
       + biotSavartSegmentFull(obs, r1, r2, 0.0, 0.0)
       + biotSavartSegmentFull(obs, r2, r3, 0.0, 0.0)
       + biotSavartSegmentFull(obs, r3, r0, 0.0, 0.0);
}

fn mirrorZ(v: vec3<f32>) -> vec3<f32> {
  return vec3<f32>(v.x, v.y, -v.z);
}

fn evalWakeInduced(obs: vec3<f32>, maxMag: f32) -> vec3<f32> {
  let wakeCount = u32(u.misc.y + 0.5);
  if (wakeCount == 0u) { return vec3<f32>(0.0); }
  let useMir = u.flags.y > 0.5;
  var acc = vec3<f32>(0.0);
  for (var w: u32 = 0u; w < wakeCount; w = w + 1u) {
    let wr = wakeRings[w];
    let gam = wr.r0_gamma.w;
    let core = wr.r1_core.w;
    acc = acc + biotSavartRingCore(obs, wr.r0_gamma.xyz, wr.r1_core.xyz, wr.r2_sail.xyz, wr.r3_pad.xyz, core) * gam;
    if (useMir) {
      acc = acc + biotSavartRingCore(
        obs,
        mirrorZ(wr.r3_pad.xyz),
        mirrorZ(wr.r2_sail.xyz),
        mirrorZ(wr.r1_core.xyz),
        mirrorZ(wr.r0_gamma.xyz),
        core,
      ) * gam;
    }
  }
  let mag = length(acc);
  if (mag > maxMag && mag > 1e-6) {
    acc = acc * (maxMag / mag);
  }
  return acc;
}

fn computeAttachedFrac(sinAbsAlpha: f32, cosAlpha: f32) -> f32 {
  let ang = atan2(sinAbsAlpha, max(0.0, cosAlpha));
  let aStart = 15.0 * PI / 180.0;
  let aEnd = 36.0 * PI / 180.0;
  if (ang <= aStart) { return 1.0; }
  if (ang >= aEnd) { return 0.0; }
  let t = (ang - aStart) / (aEnd - aStart);
  return 0.5 * (1.0 + cos(PI * t));
}

// ============================================================================
// Pass 1: Multi-mast wind-shadow + UVLM free-wake induced RHS b_i = -dot(vApp*sf + vWake, n)
// ============================================================================
@compute @workgroup_size(64)
fn computeShadowAndRhs(@builtin(global_invocation_id) gid: vec3<u32>) {
  let activeN = u32(u.flags.x + 0.5);
  let i = gid.x;
  if (i >= activeN) { return; }

  let pi = panels[i];
  var sf: f32 = 1.0;

  if (u.flags.w > 0.5 && activeN > 1u) {
    let vApp = pi.vAppColloc_pad.xyz;
    let vLen = length(vApp);
    if (vLen > 0.1) {
      let wDir = vApp / vLen;
      let mySail = i32(pi.boundMid_sail.w + 0.5);
      let myPos = pi.colloc_area.xyz;
      var deficit: f32 = 0.0;

      for (var j: u32 = 0u; j < activeN; j = j + 1u) {
        let pj = panels[j];
        let otherSail = i32(pj.boundMid_sail.w + 0.5);
        if (otherSail == mySail) { continue; }
        let d = myPos - pj.colloc_area.xyz;
        let distDown = dot(d, wDir);
        if (distDown <= 0.4 || distDown > 38.0) { continue; }
        let perp = d - wDir * distDown;
        let perpSq = dot(perp, perp);
        let rad = sqrt(pj.colloc_area.w) * 1.15 + 0.14 * distDown;
        if (perpSq < rad * rad) {
          let align = abs(dot(pj.normal_pad.xyz, wDir));
          let spread = 1.0 - perpSq / (rad * rad);
          let decay = 1.0 / (1.0 + 0.08 * distDown);
          deficit = deficit + 0.22 * align * spread * decay;
        }
      }
      sf = 1.0 - min(0.52, deficit);
    }
  }

  let airFrac = select(1.0, clamp((pi.colloc_area.z - 0.05) / 0.35, 0.0, 1.0), u.flags.y > 0.5);
  workVecs[S_SHADOW + i] = sf * airFrac;
  let effV = pi.vAppColloc_pad.xyz * (sf * airFrac);
  let vWakeC = evalWakeInduced(pi.colloc_area.xyz, length(effV) * 0.75);
  workVecs[S_RHS + i] = -dot(effV + vWakeC, pi.normal_pad.xyz);
}

// ============================================================================
// Pass 2: 2D parallel Biot-Savart VLM matrix assembly (with sea-surface mirror)
// ============================================================================
@compute @workgroup_size(8, 8)
fn assembleVlmMatrix(@builtin(global_invocation_id) gid: vec3<u32>) {
  let activeN = u32(u.flags.x + 0.5);
  let j = gid.x;
  let i = gid.y;
  if (i >= activeN || j >= activeN) { return; }

  let pi = panels[i];
  let colloc = pi.colloc_area.xyz;
  let ni = pi.normal_pad.xyz;
  let pj = panels[j];
  let sameSail = i32(pi.boundMid_sail.w + 0.5) == i32(pj.boundMid_sail.w + 0.5);
  let physCore = select(INTER_SAIL_VATISTAS_CORE_M, 0.0, sameSail);

  var vInd = biotSavartRingPhys(colloc, pj.r0_pad.xyz, pj.r1_pad.xyz, pj.r2_pad.xyz, pj.r3_pad.xyz, physCore);
  if (u.flags.y > 0.5) {
    vInd = vInd + biotSavartRing(
      colloc,
      mirrorZ(pj.r3_pad.xyz),
      mirrorZ(pj.r2_pad.xyz),
      mirrorZ(pj.r1_pad.xyz),
      mirrorZ(pj.r0_pad.xyz),
    );
  }

  var aij = dot(vInd, ni);
  if (i == j) {
    // Strictly short-range (< 12 cm) diagonal Tikhonov shift when another sail overlaps this panel:
    // regularizes the singular antisymmetric (+/- gamma) mode without distorting the symmetric mode!
    let mySail = i32(pi.boundMid_sail.w + 0.5);
    var maxProx: f32 = 0.0;
    for (var k: u32 = 0u; k < activeN; k = k + 1u) {
      let pk = panels[k];
      if (i32(pk.boundMid_sail.w + 0.5) == mySail) { continue; }
      let dColloc = length(colloc - pk.colloc_area.xyz);
      if (dColloc < COINCIDENT_PANEL_DIST_M) {
        let p = 1.0 - dColloc / COINCIDENT_PANEL_DIST_M;
        if (p > maxProx) { maxProx = p; }
      }
    }
    if (maxProx > 0.0) {
      aij = aij * (1.0 + 0.18 * maxProx * maxProx);
    }
  }
  matA[i * activeN + j] = aij;
  if (i == j) {
    if (abs(aij) > 1e-5) {
      workVecs[S_INVD + i] = 1.0 / aij;
    } else {
      workVecs[S_INVD + i] = 0.0;
    }
  }
}

// ============================================================================
// Pass 3: GPU Diagonal-Preconditioned BiCGSTAB (with convergence/breakdown freeze!)
// ============================================================================
@compute @workgroup_size(64)
fn bicgInit(@builtin(global_invocation_id) gid: vec3<u32>) {
  let activeN = u32(u.flags.x + 0.5);
  let i = gid.x;
  if (i >= activeN) { return; }
  let rowOff = i * activeN;
  var ax: f32 = 0.0;
  for (var j: u32 = 0u; j < activeN; j = j + 1u) {
    ax = ax + matA[rowOff + j] * workVecs[S_GAMMA + j];
  }
  let ri = workVecs[S_RHS + i] - ax;
  workVecs[S_R + i] = ri;
  workVecs[S_RHAT + i] = ri;
  workVecs[S_P + i] = ri;
  workVecs[S_V + i] = 0.0;
}

var<workgroup> smemD0: array<f32, 64>;
var<workgroup> smemD1: array<f32, 64>;

@compute @workgroup_size(64)
fn bicgInitScalars(@builtin(local_invocation_id) lid: vec3<u32>) {
  let activeN = u32(u.flags.x + 0.5);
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
  smemD0[l] = accR;
  smemD1[l] = accB;
  workgroupBarrier();
  for (var stride: u32 = 32u; stride > 0u; stride = stride >> 1u) {
    if (l < stride) {
      smemD0[l] = smemD0[l] + smemD0[l + stride];
      smemD1[l] = smemD1[l] + smemD1[l + stride];
    }
    workgroupBarrier();
  }
  if (l == 0u) {
    let rNormSq = smemD0[0];
    let bNormSq = smemD1[0];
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
  let activeN = u32(u.flags.x + 0.5);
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
  let activeN = u32(u.flags.x + 0.5);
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
  let activeN = u32(u.flags.x + 0.5);
  let l = lid.x;
  var acc: f32 = 0.0;
  if (scalars.iterFlag >= -0.5) {
    var idx = l;
    while (idx < activeN) {
      acc = acc + workVecs[S_RHAT + idx] * workVecs[S_V + idx];
      idx = idx + 64u;
    }
  }
  smemD0[l] = acc;
  workgroupBarrier();
  for (var stride: u32 = 32u; stride > 0u; stride = stride >> 1u) {
    if (l < stride) { smemD0[l] = smemD0[l] + smemD0[l + stride]; }
    workgroupBarrier();
  }
  if (l == 0u && scalars.iterFlag >= -0.5) {
    let rv = smemD0[0];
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
  let activeN = u32(u.flags.x + 0.5);
  let i = gid.x;
  if (i >= activeN) { return; }
  workVecs[S_S + i] = workVecs[S_R + i] - scalars.alpha * workVecs[S_V + i];
}

@compute @workgroup_size(64)
fn bicgMatvecT(@builtin(global_invocation_id) gid: vec3<u32>) {
  if (scalars.iterFlag < -0.5) { return; }
  let activeN = u32(u.flags.x + 0.5);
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
  let activeN = u32(u.flags.x + 0.5);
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
  smemD0[l] = accTS;
  smemD1[l] = accTT;
  workgroupBarrier();
  for (var stride: u32 = 32u; stride > 0u; stride = stride >> 1u) {
    if (l < stride) {
      smemD0[l] = smemD0[l] + smemD0[l + stride];
      smemD1[l] = smemD1[l] + smemD1[l + stride];
    }
    workgroupBarrier();
  }
  if (l == 0u && scalars.iterFlag >= -0.5) {
    let ts = smemD0[0];
    let tt = smemD1[0];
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
  let activeN = u32(u.flags.x + 0.5);
  let i = gid.x;
  if (i >= activeN) { return; }
  let invD = workVecs[S_INVD + i];
  workVecs[S_GAMMA + i] = workVecs[S_GAMMA + i]
    + scalars.alpha * (invD * workVecs[S_P + i])
    + scalars.omega * (invD * workVecs[S_S + i]);
  workVecs[S_R + i] = workVecs[S_S + i] - scalars.omega * workVecs[S_T + i];
}

@compute @workgroup_size(64)
fn bicgReduceRho(@builtin(local_invocation_id) lid: vec3<u32>) {
  let activeN = u32(u.flags.x + 0.5);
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
  smemD0[l] = accRho;
  smemD1[l] = accRNorm;
  workgroupBarrier();
  for (var stride: u32 = 32u; stride > 0u; stride = stride >> 1u) {
    if (l < stride) {
      smemD0[l] = smemD0[l] + smemD0[l + stride];
      smemD1[l] = smemD1[l] + smemD1[l + stride];
    }
    workgroupBarrier();
  }
  if (l == 0u && scalars.iterFlag >= -0.5) {
    let rhoNew = smemD0[0];
    let rNormSq = smemD1[0];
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

// ============================================================================
// Pass 4: Kutta-Joukowski (with UVLM free-wake downwash) + Kirchhoff Stall + panelCp + panelForces
// ============================================================================
var<workgroup> smemForceAtt: array<vec4<f32>, 64>;
var<workgroup> smemTorqueTot: array<vec4<f32>, 64>;

@compute @workgroup_size(64)
fn computeSailForces(
  @builtin(global_invocation_id) gid: vec3<u32>,
  @builtin(local_invocation_id) lid: vec3<u32>,
  @builtin(workgroup_id) wid: vec3<u32>,
) {
  let activeN = u32(u.flags.x + 0.5);
  let i = gid.x;

  var fPanel = vec3<f32>(0.0);
  var tPanel = vec3<f32>(0.0);
  var attArea: f32 = 0.0;
  var totArea: f32 = 0.0;

  if (i < activeN) {
    let pi = panels[i];
    let sf = workVecs[S_SHADOW + i];
    let vApp = pi.vAppBound_pad.xyz * sf;
    let vAppMag = length(vApp);
    let bMid = pi.boundMid_sail.xyz;
    let bVec = pi.boundVec_up.xyz;
    let n = pi.normal_pad.xyz;
    let area = pi.colloc_area.w;

    let upIdx = i32(round(pi.boundVec_up.w));
    let gCurRaw = workVecs[S_GAMMA + i];
    let gUpRaw = select(0.0, workVecs[S_GAMMA + u32(max(0, upIdx))], upIdx >= 0);
    let gCur = select(0.0, gCurRaw, gCurRaw == gCurRaw);
    let gUp = select(0.0, gUpRaw, gUpRaw == gUpRaw);
    let maxDGamma = 6.0 * vAppMag * sqrt(max(1e-4, area));
    let dGamma = clamp(gCur - gUp, -maxDGamma, maxDGamma);

    var vInd = vec3<f32>(0.0);
    let useMir = u.flags.y > 0.5;
    for (var j: u32 = 0u; j < activeN; j = j + 1u) {
      let gJ = workVecs[S_GAMMA + j];
      if (abs(gJ) < 1e-9) { continue; }
      let pj = panels[j];
      if (j == i) {
        let s0 = biotSavartSegment(bMid, pj.r0_pad.xyz, pj.r1_pad.xyz);
        let s1 = biotSavartSegment(bMid, pj.r1_pad.xyz, pj.r2_pad.xyz);
        let s2 = biotSavartSegment(bMid, pj.r2_pad.xyz, pj.r3_pad.xyz);
        vInd = vInd + (s0 + s1 + s2) * gJ;
      } else {
        let sameSail = i32(pi.boundMid_sail.w + 0.5) == i32(pj.boundMid_sail.w + 0.5);
        let physCore = select(INTER_SAIL_VATISTAS_CORE_M, 0.0, sameSail);
        vInd = vInd + biotSavartRingPhys(bMid, pj.r0_pad.xyz, pj.r1_pad.xyz, pj.r2_pad.xyz, pj.r3_pad.xyz, physCore) * gJ;
      }
      if (useMir) {
        vInd = vInd + biotSavartRing(
          bMid,
          mirrorZ(pj.r3_pad.xyz),
          mirrorZ(pj.r2_pad.xyz),
          mirrorZ(pj.r1_pad.xyz),
          mirrorZ(pj.r0_pad.xyz),
        ) * gJ;
      }
    }

    // Add induced velocity from convecting UVLM free wake rings!
    vInd = vInd + evalWakeInduced(bMid, vAppMag * 0.75);

    let vIndMag = length(vInd);
    let maxInd = vAppMag * 0.9;
    if (vIndMag > maxInd && vIndMag > 1e-6) {
      vInd = vInd * (maxInd / vIndMag);
    }

    let rhoAir = u.cgRho.w;
    let vLoc = vApp + vInd;
    let fKj = cross(vLoc, bVec) * (rhoAir * dGamma);

    var fAtt: f32 = 1.0;
    var fSep = vec3<f32>(0.0);
    if (u.flags.z > 0.5 && vAppMag > 0.05) {
      let vn = dot(vApp, n);
      let vc = dot(vApp, pi.chordDir_pad.xyz);
      fAtt = computeAttachedFrac(abs(vn) / vAppMag, vc / vAppMag);
      fSep = n * (0.5 * rhoAir * 1.38 * vAppMag * vn * area);
    }

    let vnApp = dot(vApp, n);
    let vtApp = vApp - n * vnApp;
    let fFric = vtApp * (0.5 * rhoAir * 0.014 * length(vtApp) * area);

    fPanel = fKj * fAtt + fSep * (1.0 - fAtt) + fFric;
    tPanel = cross(bMid - u.cgRho.xyz, fPanel);

    let qRef = u.misc.x;
    if (qRef > 1e-4 && area > 1e-6) {
      panelCp[i] = clamp(dot(fPanel, n) / (qRef * area), -3.0, 3.0);
    } else {
      panelCp[i] = 0.0;
    }

    panelForces[i] = vec4<f32>(fPanel, vAppMag);

    attArea = fAtt * area;
    totArea = area;
  }

  let l = lid.x;
  smemForceAtt[l] = vec4<f32>(fPanel, attArea);
  smemTorqueTot[l] = vec4<f32>(tPanel, totArea);
  workgroupBarrier();

  for (var stride: u32 = 32u; stride > 0u; stride = stride >> 1u) {
    if (l < stride) {
      smemForceAtt[l] = smemForceAtt[l] + smemForceAtt[l + stride];
      smemTorqueTot[l] = smemTorqueTot[l] + smemTorqueTot[l + stride];
    }
    workgroupBarrier();
  }

  if (l == 0u) {
    wgOut[wid.x].force_attArea = smemForceAtt[0];
    wgOut[wid.x].torque_totArea = smemTorqueTot[0];
  }
}
