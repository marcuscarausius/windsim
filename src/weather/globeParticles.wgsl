// GPU Compute Advection for Curved Multi-Segment Spherical Wind Streamlines (WGSL)
// Reads live 10 m wind (diag2d) or any of the 12 vertical model levels (statePool slot 0, k=0..11) zero-copy.
// Computes 4 smoothly curved tangent segments (5 trail points) per particle.
// Strictly 4 storage buffers (<= 8 WebGPU limit).

const TRAIL_PTS: u32 = 5u;

struct ParticleUniforms {
  gridN: u32,
  numParticles: u32,
  windLevel: u32,  // 0 = 10 m surface (diag2d); 1..12 = simulation level k = 12 - windLevel (statePool)
  frameIndex: u32,
  dtFrame: f32,
  timeSec: f32,
  windScale: f32,
  trailScale: f32,
};

@group(0) @binding(0) var<uniform> pu: ParticleUniforms;
@group(0) @binding(1) var<storage, read> diag2d: array<vec4<f32>>;
@group(0) @binding(2) var<storage, read> statePool: array<vec4<f32>>;
@group(0) @binding(3) var<storage, read_write> particleCurr: array<vec4<f32>>;
@group(0) @binding(4) var<storage, read_write> particleTrail: array<vec4<f32>>;

// Full-avalanche PCG-RXS-M-XS-32 hash (avoids linear high-bit correlation stripes)
fn pcgHash(v: u32) -> u32 {
  let state = v * 747796405u + 2891336453u;
  let shift = (state >> 28u) + 4u;
  let word = ((state >> shift) ^ state) * 277803737u;
  return (word >> 22u) ^ word;
}

fn u32ToUnitFloat(v: u32) -> f32 {
  return f32(v >> 8u) * (1.0 / 16777216.0);
}

struct BilinearCells {
  c00: u32,
  c10: u32,
  c01: u32,
  c11: u32,
  wx: f32,
  wy: f32,
};

struct FaceSample {
  face: u32,
  fi: f32,
  fj: f32,
};

fn unitDirToFace(d: vec3<f32>, nF: f32) -> FaceSample {
  let ax = abs(d.x);
  let ay = abs(d.y);
  let az = abs(d.z);
  var face: u32 = 0u;
  var uCoord: f32 = 0.0;
  var vCoord: f32 = 0.0;

  if (ax >= ay && ax >= az) {
    if (d.x >= 0.0) {
      face = 0u; uCoord = d.y / d.x; vCoord = d.z / d.x;
    } else {
      face = 2u; uCoord = d.y / d.x; vCoord = -d.z / d.x;
    }
  } else if (ay >= ax && ay >= az) {
    if (d.y >= 0.0) {
      face = 1u; uCoord = -d.x / d.y; vCoord = d.z / d.y;
    } else {
      face = 3u; uCoord = -d.x / d.y; vCoord = -d.z / d.y;
    }
  } else {
    if (d.z >= 0.0) {
      face = 4u; uCoord = d.y / d.z; vCoord = -d.x / d.z;
    } else {
      face = 5u; uCoord = -d.y / d.z; vCoord = -d.x / d.z;
    }
  }

  let fi = ((atan(uCoord) / 0.78539816) * 0.5 + 0.5) * nF;
  let fj = ((atan(vCoord) / 0.78539816) * 0.5 + 0.5) * nF;
  return FaceSample(face, fi, fj);
}

fn faceAlphaBetaToDir(face: u32, alpha: f32, beta: f32) -> vec3<f32> {
  let u = tan(alpha);
  let v = tan(beta);
  var p = vec3<f32>(1.0, u, v);
  if (face == 1u) { p = vec3<f32>(-u, 1.0, v); }
  else if (face == 2u) { p = vec3<f32>(-1.0, -u, v); }
  else if (face == 3u) { p = vec3<f32>(u, -1.0, v); }
  else if (face == 4u) { p = vec3<f32>(-v, u, 1.0); }
  else if (face == 5u) { p = vec3<f32>(v, u, -1.0); }
  return normalize(p);
}

fn resolveFaceTap(face: u32, ix: i32, jy: i32, nU: u32) -> u32 {
  let nI = i32(nU);
  if (ix >= 0 && ix < nI && jy >= 0 && jy < nI) {
    return face * nU * nU + u32(jy) * nU + u32(ix);
  }
  let nF = f32(nU);
  let alpha = (((f32(ix) + 0.5) / nF) * 2.0 - 1.0) * 0.78539816;
  let beta = (((f32(jy) + 0.5) / nF) * 2.0 - 1.0) * 0.78539816;
  let nb = unitDirToFace(faceAlphaBetaToDir(face, alpha, beta), nF);
  let ni = clamp(i32(floor(nb.fi)), 0, nI - 1);
  let nj = clamp(i32(floor(nb.fj)), 0, nI - 1);
  return nb.face * nU * nU + u32(nj) * nU + u32(ni);
}

fn lookupBilinear(d: vec3<f32>, nU: u32) -> BilinearCells {
  let nF = f32(nU);
  let fs = unitDirToFace(d, nF);
  let sx = fs.fi - 0.5;
  let sy = fs.fj - 0.5;
  let i0 = i32(floor(sx));
  let j0 = i32(floor(sy));
  let wx = clamp(sx - f32(i0), 0.0, 1.0);
  let wy = clamp(sy - f32(j0), 0.0, 1.0);
  return BilinearCells(
    resolveFaceTap(fs.face, i0, j0, nU),
    resolveFaceTap(fs.face, i0 + 1, j0, nU),
    resolveFaceTap(fs.face, i0, j0 + 1, nU),
    resolveFaceTap(fs.face, i0 + 1, j0 + 1, nU),
    wx,
    wy,
  );
}

fn sampleWindTangent(pos: vec3<f32>) -> vec3<f32> {
  let bc = lookupBilinear(pos, pu.gridN);
  var w: vec3<f32>;
  if (pu.windLevel > 0u) {
    let k = min(11u, 12u - pu.windLevel);
    let v00 = statePool[(bc.c00 * 12u + k) * 2u].xyz;
    let v10 = statePool[(bc.c10 * 12u + k) * 2u].xyz;
    let v01 = statePool[(bc.c01 * 12u + k) * 2u].xyz;
    let v11 = statePool[(bc.c11 * 12u + k) * 2u].xyz;
    w = mix(mix(v00, v10, bc.wx), mix(v01, v11, bc.wx), bc.wy);
  } else {
    let v00 = diag2d[bc.c00 * 4u].xyz;
    let v10 = diag2d[bc.c10 * 4u].xyz;
    let v01 = diag2d[bc.c01 * 4u].xyz;
    let v11 = diag2d[bc.c11 * 4u].xyz;
    w = mix(mix(v00, v10, bc.wx), mix(v01, v11, bc.wx), bc.wy);
  }
  return w - dot(w, pos) * pos;
}

@compute @workgroup_size(64)
fn stepWindParticles(@builtin(global_invocation_id) gid: vec3<u32>) {
  let idx = gid.x;
  if (idx >= pu.numParticles) {
    return;
  }

  let dtFrame = min(0.05, pu.dtFrame);
  let baseT = idx * TRAIL_PTS;
  var p = particleCurr[idx];
  var pos = p.xyz;
  var age = p.w + dtFrame * 0.34;

  if (age >= 1.0 || length(pos) < 0.5) {
    let h0 = pcgHash(idx ^ pcgHash(pu.frameIndex * 747796405u + 1u));
    let h1 = pcgHash(h0);
    let h2 = pcgHash(h1);
    let h3 = pcgHash(h2);
    let z = u32ToUnitFloat(h1) * 2.0 - 1.0;
    let phi = u32ToUnitFloat(h2) * 6.2831853;
    let r = sqrt(max(0.0, 1.0 - z * z));
    pos = vec3<f32>(r * cos(phi), r * sin(phi), z);
    age = u32ToUnitFloat(h3) * 0.20;
    particleCurr[idx] = vec4<f32>(pos, age);
    for (var s: u32 = 0u; s < TRAIL_PTS; s = s + 1u) {
      particleTrail[baseT + s] = vec4<f32>(pos, 0.0);
    }
    return;
  }
  pos = normalize(pos);

  var wCur = sampleWindTangent(pos);
  let nextPos = normalize(pos + wCur * (dtFrame * pu.windScale));
  let ageGrow = smoothstep(0.0, 0.14, age);
  let subTrail = pu.trailScale * 0.25 * ageGrow;

  var cur = nextPos;
  particleTrail[baseT] = vec4<f32>(cur, length(wCur) * 1.943844);
  for (var s: u32 = 1u; s < TRAIL_PTS; s = s + 1u) {
    cur = normalize(cur - wCur * subTrail);
    if (s < TRAIL_PTS - 1u) {
      wCur = sampleWindTangent(cur);
    }
    particleTrail[baseT + s] = vec4<f32>(cur, length(wCur) * 1.943844);
  }

  particleCurr[idx] = vec4<f32>(nextPos, age);
}
