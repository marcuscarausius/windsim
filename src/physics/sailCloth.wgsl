// GPU Substepped XPBD Sail Cloth Solver (Unilateral CST Membrane + Boltrope/Battens + Rigging Cables + Capsules)
// Strictly uses 7 storage buffers (<= WebGPU universal 8-buffer per-stage limit).

struct ClothUniforms {
  // x = vertCount, y = substeps, z = dtSub, w = rayleighDamp
  simParams: vec4<f32>,
  // xyz = gravity in hull-local space, w = enableCollisions (0/1)
  gravLocal: vec4<f32>,
  // xyz = hull omega in hull-local space, w = invDtSubSq
  omegaLocal: vec4<f32>,
  // Section base offsets (in vec4 units inside packedData):
  // x = cstOffset, y = distOffset, z = cableOffset, w = trackOffset
  secOffsets0: vec4<u32>,
  // x = capsuleOffset, y = nbOffset, z = cableCount, w = trackCount
  secOffsets1: vec4<u32>,
  // x = capsuleCount, y = 0, z = 0, w = 0
  secCounts: vec4<u32>,
  // 8-color CST triangle offsets [0..8] packed into 3 vec4<u32>
  cstOff0: vec4<u32>,   // c0, c1, c2, c3
  cstOff1: vec4<u32>,   // c4, c5, c6, c7
  cstOff2: vec4<u32>,   // c8, 0, 0, 0
  // 6-color distance constraint offsets [0..6] packed into 2 vec4<u32>
  distOff0: vec4<u32>,  // d0, d1, d2, d3
  distOff1: vec4<u32>,  // d4, d5, d6, 0
};

@group(0) @binding(0) var<uniform> u: ClothUniforms;
@group(0) @binding(1) var<storage, read_write> vertsPos: array<vec4<f32>>;    // xyz = pos, w = invMass
@group(0) @binding(2) var<storage, read_write> vertsPrev: array<vec4<f32>>;   // xyz = prevPos, w = area
@group(0) @binding(3) var<storage, read_write> vertsVel: array<vec4<f32>>;    // xyz = vel, w = addedMass
@group(0) @binding(4) var<storage, read> vertsExt: array<vec4<f32>>;          // xyz = aeroForceLocal, w = normalDamp
@group(0) @binding(5) var<storage, read> pinTargets: array<vec4<f32>>;        // xyz = pinTarget, w = isPinned
@group(0) @binding(6) var<storage, read> packedData: array<vec4<f32>>;        // CST + Dist + Cables + Tracks + Capsules + GridNbs
@group(0) @binding(7) var<storage, read_write> vertsNormal: array<vec4<f32>>; // xyz = smooth normal, w = aux (slot 0 = sheetTension)

// ============================================================================
// Pass 0: Compute per-substep linear slew step for pinned vertices
// ============================================================================
@compute @workgroup_size(64)
fn initPinnedSteps(@builtin(global_invocation_id) gid: vec3<u32>) {
  let vertCount = u32(u.simParams.x + 0.5);
  let i = gid.x;
  if (i >= vertCount) { return; }

  let pt = pinTargets[i];
  if (i == 0u) {
    vertsNormal[0] = vec4<f32>(vertsNormal[0].xyz, 0.0);
  }
  if (i == 1u) {
    vertsNormal[1] = vec4<f32>(vertsNormal[1].xyz, 0.0);
  }
  if (pt.w > 0.5) {
    let subF = max(1.0, u.simParams.y);
    let stepDelta = (pt.xyz - vertsPos[i].xyz) / subF;
    vertsVel[i] = vec4<f32>(stepDelta, vertsVel[i].w);
  }
}

// ============================================================================
// Pass 1: XPBD Prediction with Anisotropic Robin Air Added-Mass & Implicit Aero Damping
// ============================================================================
@compute @workgroup_size(64)
fn predictPass(@builtin(global_invocation_id) gid: vec3<u32>) {
  let vertCount = u32(u.simParams.x + 0.5);
  let i = gid.x;
  if (i >= vertCount) { return; }

  let p4 = vertsPos[i];
  let px = p4.xyz;
  let w = p4.w;
  vertsPrev[i] = vec4<f32>(px, vertsPrev[i].w);

  if (pinTargets[i].w > 0.5) {
    vertsPos[i] = vec4<f32>(px + vertsVel[i].xyz, w);
    return;
  }
  if (w <= 0.0) { return; }

  let dtSub = u.simParams.z;
  let mCloth = 1.0 / w;
  let v4 = vertsVel[i];
  let mNorm = mCloth + v4.w;
  let n = vertsNormal[i].xyz;

  // Centrifugal inertial acceleration in rotating hull frame (clamped for extreme knockdown safety)
  let om = u.omegaLocal.xyz;
  var aInert = -cross(om, cross(om, px));
  let aMag = length(aInert);
  if (aMag > 18.0) {
    aInert = aInert * (18.0 / aMag);
  }

  let ext = vertsExt[i];
  let fTot = mCloth * (u.gravLocal.xyz + aInert) + ext.xyz;
  let dN = ext.w;

  let vel = v4.xyz;
  let vn = dot(vel, n);
  let fnVal = dot(fTot, n);
  let vt = vel - vn * n;
  let ft = fTot - fnVal * n;

  // Implicit Robin normal & tangential velocity updates
  let dtOverMN = dtSub / mNorm;
  let vnNew = (vn + dtOverMN * fnVal) / (1.0 + dtOverMN * dN);
  let dtOverMC = dtSub / mCloth;
  let vtNew = (vt + dtOverMC * ft) / (1.0 + dtOverMC * (0.08 * dN));

  var vNew = vnNew * n + vtNew;
  let spd = length(vNew);
  if (spd > 32.0) {
    vNew = vNew * (32.0 / spd);
  }

  vertsPos[i] = vec4<f32>(px + vNew * dtSub, w);
}

// ============================================================================
// Pass 2: Graph-Colored Continuum CST Membrane Constraints (8 colors, race-free!)
// ============================================================================
fn solveCstTriRange(startIdx: u32, endIdx: u32, localId: u32) {
  let k = startIdx + localId;
  if (k >= endIdx) { return; }

  let base = u.secOffsets0.x + k * 3u;
  let w0 = packedData[base + 0u];
  let w1 = packedData[base + 1u];
  let w2 = packedData[base + 2u];

  let i0 = u32(w0.x + 0.5);
  let i1 = u32(w0.y + 0.5);
  let i2 = u32(w0.z + 0.5);
  let restArea = max(1e-5, w0.w);

  let p0 = vertsPos[i0];
  let p1 = vertsPos[i1];
  let p2 = vertsPos[i2];
  let m0 = p0.w;
  let m1 = p1.w;
  let m2 = p2.w;
  if (m0 + m1 + m2 <= 0.0) { return; }

  var x0 = p0.xyz;
  var x1 = p1.xyz;
  var x2 = p2.xyz;

  let a1 = w1.x;
  let b1 = w1.y;
  let a2 = w1.z;
  let b2 = w1.w;
  let a0 = -(a1 + a2);
  let b0 = -(b1 + b2);

  let stretchComp = w2.x;
  let shearComp = w2.y;
  let invAreaDt2 = u.omegaLocal.w / restArea;

  // 2a. Tension-only Warp stretch: C_u = ||f1|| - 1 > 0
  var d1 = x1 - x0;
  var d2 = x2 - x0;
  var f1 = a1 * d1 + a2 * d2;
  var l1 = length(f1);
  if (l1 > 1.0) {
    let alphaTilde = stretchComp * invAreaDt2;
    let denom = m0 * a0 * a0 + m1 * a1 * a1 + m2 * a2 * a2 + alphaTilde;
    let dLam = -(l1 - 1.0) / denom;
    let uDir = f1 / l1;
    x0 = x0 + (m0 * a0 * dLam) * uDir;
    x1 = x1 + (m1 * a1 * dLam) * uDir;
    x2 = x2 + (m2 * a2 * dLam) * uDir;
  }

  // 2b. Tension-only Weft stretch: C_v = ||f2|| - 1 > 0
  d1 = x1 - x0;
  d2 = x2 - x0;
  var f2 = b1 * d1 + b2 * d2;
  var l2 = length(f2);
  if (l2 > 1.0) {
    let alphaTilde = stretchComp * invAreaDt2;
    let denom = m0 * b0 * b0 + m1 * b1 * b1 + m2 * b2 * b2 + alphaTilde;
    let dLam = -(l2 - 1.0) / denom;
    let vDir = f2 / l2;
    x0 = x0 + (m0 * b0 * dLam) * vDir;
    x1 = x1 + (m1 * b1 * dLam) * vDir;
    x2 = x2 + (m2 * b2 * dLam) * vDir;
  }

  // 2c. Woven bias shear: C_s = f1 . f2 (only when triangle isn't collapsed)
  d1 = x1 - x0;
  d2 = x2 - x0;
  f1 = a1 * d1 + a2 * d2;
  f2 = b1 * d1 + b2 * d2;
  l1 = length(f1);
  l2 = length(f2);
  if (l1 > 0.65 && l2 > 0.65) {
    let cs = dot(f1, f2);
    let g0 = a0 * f2 + b0 * f1;
    let g1 = a1 * f2 + b1 * f1;
    let g2 = a2 * f2 + b2 * f1;
    let alphaShear = shearComp * invAreaDt2;
    let denom = m0 * dot(g0, g0) + m1 * dot(g1, g1) + m2 * dot(g2, g2) + alphaShear;
    if (denom > 1e-10) {
      let dLam = -cs / denom;
      x0 = x0 + (m0 * dLam) * g0;
      x1 = x1 + (m1 * dLam) * g1;
      x2 = x2 + (m2 * dLam) * g2;
    }
  }

  vertsPos[i0] = vec4<f32>(x0, m0);
  vertsPos[i1] = vec4<f32>(x1, m1);
  vertsPos[i2] = vec4<f32>(x2, m2);
}

@compute @workgroup_size(64) fn solveCst0(@builtin(global_invocation_id) gid: vec3<u32>) { solveCstTriRange(u.cstOff0.x, u.cstOff0.y, gid.x); }
@compute @workgroup_size(64) fn solveCst1(@builtin(global_invocation_id) gid: vec3<u32>) { solveCstTriRange(u.cstOff0.y, u.cstOff0.z, gid.x); }
@compute @workgroup_size(64) fn solveCst2(@builtin(global_invocation_id) gid: vec3<u32>) { solveCstTriRange(u.cstOff0.z, u.cstOff0.w, gid.x); }
@compute @workgroup_size(64) fn solveCst3(@builtin(global_invocation_id) gid: vec3<u32>) { solveCstTriRange(u.cstOff0.w, u.cstOff1.x, gid.x); }
@compute @workgroup_size(64) fn solveCst4(@builtin(global_invocation_id) gid: vec3<u32>) { solveCstTriRange(u.cstOff1.x, u.cstOff1.y, gid.x); }
@compute @workgroup_size(64) fn solveCst5(@builtin(global_invocation_id) gid: vec3<u32>) { solveCstTriRange(u.cstOff1.y, u.cstOff1.z, gid.x); }
@compute @workgroup_size(64) fn solveCst6(@builtin(global_invocation_id) gid: vec3<u32>) { solveCstTriRange(u.cstOff1.z, u.cstOff1.w, gid.x); }
@compute @workgroup_size(64) fn solveCst7(@builtin(global_invocation_id) gid: vec3<u32>) { solveCstTriRange(u.cstOff1.w, u.cstOff2.x, gid.x); }

// ============================================================================
// Pass 3: Graph-Colored Boltrope, Batten & 2-Hop Bending Constraints (4 colors)
// ============================================================================
fn solveDistRange(startIdx: u32, endIdx: u32, localId: u32) {
  let k = startIdx + localId;
  if (k >= endIdx) { return; }

  let base = u.secOffsets0.y + k * 2u;
  let w0 = packedData[base + 0u];
  let w1 = packedData[base + 1u];

  let i0 = u32(w0.x + 0.5);
  let i1 = u32(w0.y + 0.5);
  let restLen = w0.z;
  let comp = w0.w;
  let unilateral = w1.x;

  let p0 = vertsPos[i0];
  let p1 = vertsPos[i1];
  let m0 = p0.w;
  let m1 = p1.w;
  let wSum = m0 + m1;
  if (wSum <= 0.0) { return; }

  let d = p1.xyz - p0.xyz;
  let len = length(d);
  if (len < 1e-6) { return; }

  let cVal = len - restLen;
  if (unilateral > 0.5 && cVal <= 0.0) { return; }

  let dLam = -cVal / (wSum + comp * u.omegaLocal.w);
  let corr = d * (dLam / len);
  vertsPos[i0] = vec4<f32>(p0.xyz - m0 * corr, m0);
  vertsPos[i1] = vec4<f32>(p1.xyz + m1 * corr, m1);
}

@compute @workgroup_size(64) fn solveDist0(@builtin(global_invocation_id) gid: vec3<u32>) { solveDistRange(u.distOff0.x, u.distOff0.y, gid.x); }
@compute @workgroup_size(64) fn solveDist1(@builtin(global_invocation_id) gid: vec3<u32>) { solveDistRange(u.distOff0.y, u.distOff0.z, gid.x); }
@compute @workgroup_size(64) fn solveDist2(@builtin(global_invocation_id) gid: vec3<u32>) { solveDistRange(u.distOff0.z, u.distOff0.w, gid.x); }
@compute @workgroup_size(64) fn solveDist3(@builtin(global_invocation_id) gid: vec3<u32>) { solveDistRange(u.distOff0.w, u.distOff1.x, gid.x); }
@compute @workgroup_size(64) fn solveDist4(@builtin(global_invocation_id) gid: vec3<u32>) { solveDistRange(u.distOff1.x, u.distOff1.y, gid.x); }
@compute @workgroup_size(64) fn solveDist5(@builtin(global_invocation_id) gid: vec3<u32>) { solveDistRange(u.distOff1.y, u.distOff1.z, gid.x); }

// ============================================================================
// Pass 4: Two-Way Spar Tracks & Running-Rigging Cables (tiny sequential pass, 1 thread!)
// ============================================================================
@compute @workgroup_size(1)
fn solveRiggingAndTracks() {
  // 4a. Two-way momentum-conserving spar tracks (Newton's 3rd Law -> transfers foot/head loads to boom & gaff!)
  let trackCount = u.secOffsets1.w;
  let trackBase = u.secOffsets0.w;
  for (var t: u32 = 0u; t < trackCount; t = t + 1u) {
    let w0 = packedData[trackBase + t * 2u + 0u];
    let w1 = packedData[trackBase + t * 2u + 1u];
    let vIdx = u32(w0.x + 0.5);
    let sIdx = u32(w0.y + 0.5);
    let eIdx = u32(w0.z + 0.5);
    let tFrac = w0.w;
    let maxSag = w1.x;

    let pv = vertsPos[vIdx];
    let pS = vertsPos[sIdx];
    let pE = vertsPos[eIdx];
    let wV = pv.w;
    let wS = pS.w;
    let wE = pE.w;
    let omT = 1.0 - tFrac;
    let wEff = wV + omT * omT * wS + tFrac * tFrac * wE;
    if (wEff <= 1e-12) { continue; }

    let trackPt = mix(pS.xyz, pE.xyz, tFrac);
    var dp = vec3<f32>(0.0);
    var isTrackHit = false;
    if (maxSag <= 1e-5) {
      dp = trackPt - pv.xyz;
      isTrackHit = true;
    } else {
      let diff = pv.xyz - trackPt;
      let dist = length(diff);
      if (dist > maxSag) {
        dp = diff * (maxSag / dist - 1.0);
        isTrackHit = true;
      }
    }
    if (isTrackHit) {
      let invW = 1.0 / wEff;
      vertsPos[vIdx] = vec4<f32>(pv.xyz + dp * (wV * invW), wV);
      if (wE > 0.0) {
        vertsPos[eIdx] = vec4<f32>(pE.xyz - dp * (tFrac * wE * invW), wE);
      }
      if (wS > 0.0) {
        vertsPos[sIdx] = vec4<f32>(pS.xyz - dp * (omT * wS * invW), wS);
      }
    }
  }

  // 4b. Running-rigging cables (2 micro-passes per substep, with linear substep interpolation of sheet haul-in!)
  let cableCount = u.secOffsets1.z;
  let cableBase = u.secOffsets0.z;
  let invDtSubSq = u.omegaLocal.w;
  let subF = max(1.0, u.simParams.y);
  let vertCount = u32(u.simParams.x + 0.5);
  var subIdx: f32 = 0.0;
  if (vertCount > 1u) {
    subIdx = vertsNormal[1].w;
  }
  let subFrac = clamp((subIdx + 1.0) / subF, 0.0, 1.0);
  var tensionAcc: f32 = 0.0;

  for (var passIdx: u32 = 0u; passIdx < 2u; passIdx = passIdx + 1u) {
    for (var c: u32 = 0u; c < cableCount; c = c + 1u) {
      let w0 = packedData[cableBase + c * 2u + 0u];
      let w1 = packedData[cableBase + c * 2u + 1u];
      let anchor = w0.xyz;
      let restLen = w0.w;
      let vIdx = u32(w1.x + 0.5);
      let bilateral = w1.y > 0.5;
      let comp = w1.z;
      let startLen = w1.w;

      let pv = vertsPos[vIdx];
      let m = pv.w;
      if (m <= 0.0) { continue; }
      let d = pv.xyz - anchor;
      let len = length(d);
      if (len < 1e-6) { continue; }
      let curRestLen = select(mix(startLen, restLen, subFrac), restLen, bilateral || startLen <= 1e-4);
      let cVal = len - curRestLen;
      if (!bilateral && cVal <= 0.0) { continue; }

      let dLam = -cVal / (m + comp * invDtSubSq);
      let corr = d * ((m * dLam) / len);
      vertsPos[vIdx] = vec4<f32>(pv.xyz + corr, m);
      if (!bilateral) {
        tensionAcc = tensionAcc + abs(dLam) * invDtSubSq;
      }
    }
  }

  // Accumulate mean frame cable tension across substeps into vertsNormal[0].w & advance substep counter
  if (vertCount > 0u) {
    vertsNormal[0] = vec4<f32>(vertsNormal[0].xyz, vertsNormal[0].w + tensionAcc / subF);
  }
  if (vertCount > 1u) {
    vertsNormal[1] = vec4<f32>(vertsNormal[1].xyz, subIdx + 1.0);
  }
}

// ============================================================================
// Pass 5: Mast / Yard / Bowsprit Capsule Collisions + XPBD Velocity Update
// ============================================================================
@compute @workgroup_size(64)
fn collideAndUpdateVel(@builtin(global_invocation_id) gid: vec3<u32>) {
  let vertCount = u32(u.simParams.x + 0.5);
  let i = gid.x;
  if (i >= vertCount) { return; }
  if (pinTargets[i].w > 0.5) { return; }

  let p4 = vertsPos[i];
  var px = p4.xyz;

  if (u.gravLocal.w > 0.5) {
    let capCount = u.secCounts.x;
    let capBase = u.secOffsets1.x;
    for (var c: u32 = 0u; c < capCount; c = c + 1u) {
      let c0 = packedData[capBase + c * 2u + 0u];
      let c1 = packedData[capBase + c * 2u + 1u];
      let a = c0.xyz;
      let b = c1.xyz;
      let rad = c0.w;
      let ab = b - a;
      let abLenSq = dot(ab, ab);
      if (abLenSq < 1e-8) { continue; }
      let t = clamp(dot(px - a, ab) / abLenSq, 0.0, 1.0);
      let q = a + ab * t;
      let r = px - q;
      let dSq = dot(r, r);
      if (dSq < rad * rad) {
        let d = sqrt(dSq);
        if (d > 1e-6) {
          px = q + r * (rad / d);
        } else {
          px = q + vec3<f32>(rad, 0.0, 0.0);
        }
      }
    }
  }

  vertsPos[i] = vec4<f32>(px, p4.w);
  let invDt = 1.0 / max(1e-6, u.simParams.z);
  let vNew = (px - vertsPrev[i].xyz) * (invDt * u.simParams.w);
  vertsVel[i] = vec4<f32>(vNew, vertsVel[i].w);
}

// ============================================================================
// Pass 6: Finalize Pinned Targets & Compute Smooth Area-Weighted Normals (Zero Atomics!)
// ============================================================================
@compute @workgroup_size(64)
fn finalizePinsPass(@builtin(global_invocation_id) gid: vec3<u32>) {
  let vertCount = u32(u.simParams.x + 0.5);
  let i = gid.x;
  if (i >= vertCount) { return; }

  let pt = pinTargets[i];
  if (pt.w > 0.5) {
    let invDt = 1.0 / max(1e-6, u.simParams.z);
    let vPin = (pt.xyz - vertsPrev[i].xyz) * invDt;
    vertsPos[i] = vec4<f32>(pt.xyz, vertsPos[i].w);
    vertsVel[i] = vec4<f32>(vPin, vertsVel[i].w);
  }
}

@compute @workgroup_size(64)
fn computeNormalsPass(@builtin(global_invocation_id) gid: vec3<u32>) {
  let vertCount = u32(u.simParams.x + 0.5);
  let i = gid.x;
  if (i >= vertCount) { return; }

  let p = vertsPos[i].xyz;
  let nb = packedData[u.secOffsets1.y + i];
  let iL = i32(round(nb.x));
  let iR = i32(round(nb.y));
  let iD = i32(round(nb.z));
  let iU = i32(round(nb.w));

  var nAcc = vec3<f32>(0.0);
  if (iR >= 0 && iU >= 0) {
    nAcc = nAcc + cross(vertsPos[u32(iR)].xyz - p, vertsPos[u32(iU)].xyz - p);
  }
  if (iU >= 0 && iL >= 0) {
    nAcc = nAcc + cross(vertsPos[u32(iU)].xyz - p, vertsPos[u32(iL)].xyz - p);
  }
  if (iL >= 0 && iD >= 0) {
    nAcc = nAcc + cross(vertsPos[u32(iL)].xyz - p, vertsPos[u32(iD)].xyz - p);
  }
  if (iD >= 0 && iR >= 0) {
    nAcc = nAcc + cross(vertsPos[u32(iD)].xyz - p, vertsPos[u32(iR)].xyz - p);
  }

  let l = length(nAcc);
  var nOut = vec3<f32>(0.0, 1.0, 0.0);
  if (l > 1e-8) {
    nOut = nAcc / l;
  }
  let keepW = vertsNormal[i].w;
  vertsNormal[i] = vec4<f32>(nOut, keepW);
}
