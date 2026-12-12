// Exact clipped-triangle 3D hydrostatics + ITTC-57 viscous friction + zero-copy
// 3-depth-band Kelvin-wake pressure feedback compute shader.

const WAKE_N: u32 = 128u;
const WAKE_MASK: u32 = 127u;

struct WaveUniform {
  params0: vec4<f32>, // (dirX, dirY, ampScaled, k)
  params1: vec4<f32>, // (omega, phase, 0, 0)
};

struct HydroUniforms {
  hullOrigin: vec4<f32>,    // xyz = hull origin world (m), w = time (s)
  bodyQuat: vec4<f32>,      // (x, y, z, w)
  posCG: vec4<f32>,         // xyz = CG world (m), w = rho (kg/m^3)
  velCG: vec4<f32>,         // xyz = CG vel world (m/s), w = gravity (m/s^2)
  omega: vec4<f32>,         // xyz = omega world (rad/s), w = triangleCount (as f32)
  damp0: vec4<f32>,         // (enableDamp, cnPush, cnPull, cLinNormal)
  damp1: vec4<f32>,         // (cfTangent, cLinTangent, wakeEnabled, longitudinalFormScale)
  wakeParams: vec4<f32>,    // (d0, d1, d2, wakeDx)
  waves: array<WaveUniform, 4>,
};

// 16 f32 scalars per workgroup partial sum (aligned to 64 bytes = 4 vec4)
struct WorkgroupSum {
  force_vol: vec4<f32>,       // xyz = total force (N), w = submerged volume (m^3)
  torque_area: vec4<f32>,     // xyz = total torque (N*m), w = wetted area (m^2)
  buoyM_bfz: vec4<f32>,       // xyz = buoyancy centroid moment (m^4), w = buoyancy Fz (N)
  waveF_viscDrag: vec4<f32>,  // xyz = pure Kelvin-wake force (N), w = forward viscous/form drag (N)
};

@group(0) @binding(0) var<uniform> u: HydroUniforms;
@group(0) @binding(1) var<storage, read> vertices: array<vec4<f32>>;
@group(0) @binding(2) var<storage, read> triangles: array<vec4<u32>>;
@group(0) @binding(3) var<storage, read_write> wgSums: array<WorkgroupSum>;
@group(0) @binding(4) var<storage, read_write> triMetrics: array<vec4<f32>>;
// Zero-copy read from KelvinWakeGPU: vec4(etaBand0, etaBand1, etaBand2, etaSurface)
@group(0) @binding(5) var<storage, read> wakeEtaBands: array<vec4<f32>>;

var<workgroup> sharedForceVol: array<vec4<f32>, 64>;
var<workgroup> sharedTorqueArea: array<vec4<f32>, 64>;
var<workgroup> sharedBuoyBfz: array<vec4<f32>, 64>;
var<workgroup> sharedWaveVisc: array<vec4<f32>, 64>;

fn quatRotate(q: vec4<f32>, v: vec3<f32>) -> vec3<f32> {
  let t = 2.0 * cross(q.xyz, v);
  return v + q.w * t + cross(q.xyz, t);
}

fn evalWaterHeight(x: f32, y: f32, time: f32) -> f32 {
  var eta: f32 = 0.0;
  for (var i: u32 = 0u; i < 4u; i = i + 1u) {
    let p0 = u.waves[i].params0;
    let p1 = u.waves[i].params1;
    let amp = p0.z;
    if (amp > 1e-6) {
      let theta = p0.w * (p0.x * x + p0.y * y) - p1.x * time + p1.y;
      eta = eta + amp * cos(theta);
    }
  }
  return eta;
}

fn evalWaterVelocity(x: f32, y: f32, time: f32) -> vec3<f32> {
  var vel = vec3<f32>(0.0, 0.0, 0.0);
  for (var i: u32 = 0u; i < 4u; i = i + 1u) {
    let p0 = u.waves[i].params0;
    let p1 = u.waves[i].params1;
    let amp = p0.z;
    if (amp > 1e-6) {
      let omega = p1.x;
      let theta = p0.w * (p0.x * x + p0.y * y) - omega * time + p1.y;
      let c = cos(theta);
      let s = sin(theta);
      let aw = amp * omega;
      vel.x = vel.x + aw * p0.x * c;
      vel.y = vel.y + aw * p0.y * c;
      vel.z = vel.z + aw * s;
    }
  }
  return vel;
}

fn computeDepthWeights(depth: f32) -> vec3<f32> {
  let d0 = u.wakeParams.x;
  let d1 = u.wakeParams.y;
  let d2 = u.wakeParams.z;
  if (depth <= d0) {
    return vec3<f32>(1.0, 0.0, 0.0);
  } else if (depth < d1) {
    let t = (depth - d0) / max(1e-5, d1 - d0);
    return vec3<f32>(1.0 - t, t, 0.0);
  } else if (depth < d2) {
    let t = (depth - d1) / max(1e-5, d2 - d1);
    return vec3<f32>(0.0, 1.0 - t, t);
  }
  let tail = exp(-(depth - d2) / max(0.5, d2));
  return vec3<f32>(0.0, 0.0, tail);
}

fn sampleWakeAtDepth(wx: f32, wy: f32, depth: f32) -> f32 {
  let invDx = 1.0 / max(1e-4, u.wakeParams.w);
  let nF = f32(WAKE_N);
  var gx = (wx * invDx) % nF;
  var gy = (wy * invDx) % nF;
  if (gx < 0.0) { gx = gx + nF; }
  if (gy < 0.0) { gy = gy + nF; }

  let fxFloor = floor(gx);
  let fyFloor = floor(gy);
  let ix0 = u32(fxFloor) & WAKE_MASK;
  let iy0 = u32(fyFloor) & WAKE_MASK;
  let ix1 = (ix0 + 1u) & WAKE_MASK;
  let iy1 = (iy0 + 1u) & WAKE_MASK;
  let fx = gx - fxFloor;
  let fy = gy - fyFloor;

  let v00 = wakeEtaBands[iy0 * WAKE_N + ix0].xyz;
  let v10 = wakeEtaBands[iy0 * WAKE_N + ix1].xyz;
  let v01 = wakeEtaBands[iy1 * WAKE_N + ix0].xyz;
  let v11 = wakeEtaBands[iy1 * WAKE_N + ix1].xyz;
  let bands = mix(mix(v00, v10, fx), mix(v01, v11, fx), fy);

  let bw = computeDepthWeights(depth);
  return dot(bands, bw);
}

struct SubTriAccum {
  force: vec3<f32>,
  torque: vec3<f32>,
  buoyM: vec3<f32>,
  vol: f32,
  area: f32,
  buoyFz: f32,
  pressureArea: f32,
  dragMag: f32,
  viscDrag: f32,
};

fn evalSubTri(
  a: vec3<f32>, b: vec3<f32>, c: vec3<f32>,
  ha: f32, hb: f32, hc: f32,
  ea: f32, eb: f32, ec: f32,
  fwdWorld: vec3<f32>,
) -> SubTriAccum {
  var res: SubTriAccum;
  let crossVec = cross(b - a, c - a);
  let area2 = length(crossVec);
  if (area2 < 1e-10) {
    return res;
  }

  let area = 0.5 * area2;
  let n = crossVec / area2;
  let rho = u.posCG.w;
  let rhoG = rho * u.velCG.w;

  let hSum = ha + hb + hc;
  let hMean = hSum / 3.0;
  let meanP = rhoG * hMean;

  let fh = (-meanP * area) * n;

  var cp: vec3<f32>;
  if (hSum > 1e-9) {
    let wa = 2.0 * ha + hb + hc;
    let wb = ha + 2.0 * hb + hc;
    let wc = ha + hb + 2.0 * hc;
    cp = (wa * a + wb * b + wc * c) / (4.0 * hSum);
  } else {
    cp = (a + b + c) / 3.0;
  }

  let rHydro = cp - u.posCG.xyz;
  let th = cross(rHydro, fh);

  let dV = -area * hMean * n.z;
  let h2Mean = (ha * ha + hb * hb + hc * hc + ha * hb + hb * hc + hc * ha) / 6.0;
  let etaMean = (ea + eb + ec) / 3.0;
  let dMz = area * n.z * (-etaMean * hMean + 0.5 * h2Mean);

  res.force = fh;
  res.torque = th;
  res.vol = dV;
  res.area = area;
  res.buoyFz = fh.z;
  res.buoyM = vec3<f32>(cp.x * dV, cp.y * dV, dMz);
  res.pressureArea = meanP * area;
  res.dragMag = 0.0;
  res.viscDrag = 0.0;

  if (u.damp0.x > 0.5) {
    let cen = (a + b + c) / 3.0;
    let rDamp = cen - u.posCG.xyz;
    let vWater = evalWaterVelocity(cen.x, cen.y, u.hullOrigin.w);
    let vRel = u.velCG.xyz + cross(u.omega.xyz, rDamp) - vWater;

    let vn = dot(vRel, n);
    let vFwdScalar = dot(vRel, fwdWorld);
    let nDotFwd = dot(n, fwdWorld);
    let vnFwd = vFwdScalar * nDotFwd;
    let vnCross = vn - vnFwd;
    let vnEff = vnCross + u.damp1.w * vnFwd;

    let cn = select(u.damp0.z, u.damp0.y, vnEff >= 0.0);
    let fnMag = -(0.5 * rho * cn * abs(vnEff) * vnEff + u.damp0.w * vnEff) * area;

    let vt = vRel - vn * n;
    let vtSpeed = length(vt);
    let vtFwd = dot(vt, fwdWorld) * fwdWorld;
    let vtCross = vt - vtFwd;
    let skinCoeff = -(0.5 * rho * u.damp1.x * vtSpeed) * area;
    let linFwdCoeff = -(u.damp1.y * 0.03) * area;
    let linCrossCoeff = -u.damp1.y * area;

    let fd = fnMag * n + skinCoeff * vt + linFwdCoeff * vtFwd + linCrossCoeff * vtCross;
    res.force = res.force + fd;
    res.torque = res.torque + cross(rDamp, fd);
    res.dragMag = length(fd);
    res.viscDrag = -dot(fd, fwdWorld);
  }

  return res;
}

@compute @workgroup_size(64)
fn main(
  @builtin(global_invocation_id) gid: vec3<u32>,
  @builtin(local_invocation_id) lid: vec3<u32>,
  @builtin(workgroup_id) wid: vec3<u32>,
) {
  let triIdx = gid.x;
  let triCount = u32(u.omega.w + 0.5);
  let fwdWorld = quatRotate(u.bodyQuat, vec3<f32>(1.0, 0.0, 0.0));

  var accForce = vec3<f32>(0.0);
  var accTorque = vec3<f32>(0.0);
  var accBuoyM = vec3<f32>(0.0);
  var accWaveF = vec3<f32>(0.0);
  var accVol: f32 = 0.0;
  var accArea: f32 = 0.0;
  var accBuoyFz: f32 = 0.0;
  var accViscDrag: f32 = 0.0;

  if (triIdx < triCount) {
    let idx = triangles[triIdx];
    let hullOrigin = u.hullOrigin.xyz;
    let time = u.hullOrigin.w;

    let w0 = hullOrigin + quatRotate(u.bodyQuat, vertices[idx.x].xyz);
    let w1 = hullOrigin + quatRotate(u.bodyQuat, vertices[idx.y].xyz);
    let w2 = hullOrigin + quatRotate(u.bodyQuat, vertices[idx.z].xyz);

    let e0 = evalWaterHeight(w0.x, w0.y, time);
    let e1 = evalWaterHeight(w1.x, w1.y, time);
    let e2 = evalWaterHeight(w2.x, w2.y, time);

    let h0 = e0 - w0.z;
    let h1 = e1 - w1.z;
    let h2 = e2 - w2.z;

    let s0 = select(0u, 1u, h0 > 0.0);
    let s1 = select(0u, 1u, h1 > 0.0);
    let s2 = select(0u, 1u, h2 > 0.0);
    let subCount = s0 + s1 + s2;

    var metric = vec4<f32>(0.0, 0.0, 0.0, 0.0);

    if (subCount > 0u) {
      let fullCross = cross(w1 - w0, w2 - w0);
      let fullArea2 = length(fullCross);
      let fullArea = 0.5 * fullArea2;
      var triP: f32 = 0.0;
      var triDrag: f32 = 0.0;

      if (subCount == 3u) {
        let r = evalSubTri(w0, w1, w2, h0, h1, h2, e0, e1, e2, fwdWorld);
        accForce = r.force;
        accTorque = r.torque;
        accBuoyM = r.buoyM;
        accVol = r.vol;
        accArea = r.area;
        accBuoyFz = r.buoyFz;
        accViscDrag = r.viscDrag;
        triP = r.pressureArea;
        triDrag = r.dragMag;
      } else if (subCount == 1u) {
        var a = w0; var b = w1; var c = w2;
        var ha = h0; var hb = h1; var hc = h2;
        var ea = e0; var eb = e1; var ec = e2;
        if (s1 == 1u) {
          a = w1; b = w2; c = w0;
          ha = h1; hb = h2; hc = h0;
          ea = e1; eb = e2; ec = e0;
        } else if (s2 == 1u) {
          a = w2; b = w0; c = w1;
          ha = h2; hb = h0; hc = h1;
          ea = e2; eb = e0; ec = e1;
        }
        let tab = ha / (ha - hb);
        let tac = ha / (ha - hc);
        let pab = mix(a, b, tab);
        let pac = mix(a, c, tac);
        let eab = mix(ea, eb, tab);
        let eac = mix(ea, ec, tac);
        let r = evalSubTri(a, pab, pac, ha, 0.0, 0.0, ea, eab, eac, fwdWorld);
        accForce = r.force;
        accTorque = r.torque;
        accBuoyM = r.buoyM;
        accVol = r.vol;
        accArea = r.area;
        accBuoyFz = r.buoyFz;
        accViscDrag = r.viscDrag;
        triP = r.pressureArea;
        triDrag = r.dragMag;
      } else {
        var a = w0; var b = w1; var c = w2;
        var ha = h0; var hb = h1; var hc = h2;
        var ea = e0; var eb = e1; var ec = e2;
        if (s1 == 0u) {
          a = w1; b = w2; c = w0;
          ha = h1; hb = h2; hc = h0;
          ea = e1; eb = e2; ec = e0;
        } else if (s2 == 0u) {
          a = w2; b = w0; c = w1;
          ha = h2; hb = h0; hc = h1;
          ea = e2; eb = e0; ec = e1;
        }
        let tab = ha / (ha - hb);
        let tac = ha / (ha - hc);
        let pab = mix(a, b, tab);
        let pac = mix(a, c, tac);
        let eab = mix(ea, eb, tab);
        let eac = mix(ea, ec, tac);
        let r1 = evalSubTri(pab, b, c, 0.0, hb, hc, eab, eb, ec, fwdWorld);
        let r2 = evalSubTri(pab, c, pac, 0.0, hc, 0.0, eab, ec, eac, fwdWorld);
        accForce = r1.force + r2.force;
        accTorque = r1.torque + r2.torque;
        accBuoyM = r1.buoyM + r2.buoyM;
        accVol = r1.vol + r2.vol;
        accArea = r1.area + r2.area;
        accBuoyFz = r1.buoyFz + r2.buoyFz;
        accViscDrag = r1.viscDrag + r2.viscDrag;
        triP = r1.pressureArea + r2.pressureArea;
        triDrag = r1.dragMag + r2.dragMag;
      }

      // Zero-copy 3-band Kelvin-wake dynamic pressure feedback
      if (u.damp1.z > 0.5 && fullArea2 > 1e-10) {
        let n = fullCross / fullArea2;
        let cen = (w0 + w1 + w2) / 3.0;
        let etaC = (e0 + e1 + e2) / 3.0;
        let depth = max(0.0, etaC - cen.z);
        let etaAtt = sampleWakeAtDepth(cen.x, cen.y, depth);
        let rhoG = u.posCG.w * u.velCG.w;
        let fw = (-rhoG * etaAtt * accArea) * n;
        accWaveF = fw;
        accForce = accForce + fw;
        accTorque = accTorque + cross(cen - u.posCG.xyz, fw);
        // Include wake pressure perturbation in visual pressure heatmap!
        triP = triP + (rhoG * etaAtt) * accArea;
      }

      let subFrac = select(0.0, min(1.0, accArea / fullArea), fullArea > 1e-10);
      let meanP = select(0.0, triP / accArea, accArea > 1e-10);
      metric = vec4<f32>(subFrac, meanP, accArea, triDrag);
    }

    triMetrics[triIdx] = metric;
  }

  let l = lid.x;
  sharedForceVol[l] = vec4<f32>(accForce, accVol);
  sharedTorqueArea[l] = vec4<f32>(accTorque, accArea);
  sharedBuoyBfz[l] = vec4<f32>(accBuoyM, accBuoyFz);
  sharedWaveVisc[l] = vec4<f32>(accWaveF, accViscDrag);
  workgroupBarrier();

  for (var stride: u32 = 32u; stride > 0u; stride = stride >> 1u) {
    if (l < stride) {
      sharedForceVol[l] = sharedForceVol[l] + sharedForceVol[l + stride];
      sharedTorqueArea[l] = sharedTorqueArea[l] + sharedTorqueArea[l + stride];
      sharedBuoyBfz[l] = sharedBuoyBfz[l] + sharedBuoyBfz[l + stride];
      sharedWaveVisc[l] = sharedWaveVisc[l] + sharedWaveVisc[l + stride];
    }
    workgroupBarrier();
  }

  if (l == 0u) {
    wgSums[wid.x].force_vol = sharedForceVol[0];
    wgSums[wid.x].torque_area = sharedTorqueArea[0];
    wgSums[wid.x].buoyM_bfz = sharedBuoyBfz[0];
    wgSums[wid.x].waveF_viscDrag = sharedWaveVisc[0];
  }
}
