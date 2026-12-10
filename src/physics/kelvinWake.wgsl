// GPU 2D Spectral Deep-Water Kelvin Wake Compute Shaders (N = 128 x 128).
// Implements:
//  1. Clear atomic fixed-point source grids (3 depth bands)
//  2. Scatter submerged hull triangle normal volume fluxes into 3 depth bands
//  3. Pack fixed-point sources into 2 complex FFT buffers
//  4. In-workgroup 128-point radix-2 FFT (rows & columns, forward & inverse)
//  5. Spectral deep-water dispersion step (omega = sqrt(g * |k|)) + depth-band source injection
//  6. Ship-centered toroidal absorbing sponge layer
//  7. Spectral depth-band attenuation & unpack into unified etaBands (band0, band1, band2, surface)

const N: u32 = 128u;
const N_MASK: u32 = 127u;
const LOG2_N: u32 = 7u;
const PI: f32 = 3.14159265358979323846;
const FIXED_SCALE: f32 = 16384.0;
const INV_FIXED_SCALE: f32 = 1.0 / 16384.0;

struct WaveUniform {
  params0: vec4<f32>, // (dirX, dirY, ampScaled, k)
  params1: vec4<f32>, // (omega, phase, 0, 0)
};

struct WakeUniforms {
  hullOrigin: vec4<f32>,  // xyz = hull origin world, w = time
  bodyQuat: vec4<f32>,    // (x, y, z, w)
  posCG: vec4<f32>,       // xyz = CG world, w = dt
  velCG: vec4<f32>,       // xyz = CG vel world, w = gravity
  omega: vec4<f32>,       // xyz = omega world, w = triangleCount
  domain: vec4<f32>,      // x = domainSize, y = dx, z = viscosity, w = kCutoffFrac
  depthBands: vec4<f32>,  // x = d0, y = d1, z = d2, w = spongeStrength
  spongeShip: vec4<f32>,  // x = shipWorldX, y = shipWorldY, z = spongeStartFrac, w = 0
  waves: array<WaveUniform, 4>,
};

struct FFTParams {
  axis: u32,      // 0 = horizontal (rows), 1 = vertical (cols)
  inverse: u32,   // 0 = forward (-1), 1 = inverse (+1, /N)
  pad0: u32,
  pad1: u32,
};

@group(0) @binding(0) var<uniform> u: WakeUniforms;
@group(0) @binding(1) var<storage, read> vertices: array<vec4<f32>>;
@group(0) @binding(2) var<storage, read> triangles: array<vec4<u32>>;
// 3 * N * N atomic i32 accumulators (band * N * N + iy * N + ix)
@group(0) @binding(3) var<storage, read_write> sourceAtomic: array<atomic<i32>>;
@group(0) @binding(4) var<storage, read_write> etaHat: array<vec2<f32>>;
@group(0) @binding(5) var<storage, read_write> phiHat: array<vec2<f32>>;
@group(0) @binding(6) var<storage, read_write> fftBuf0: array<vec2<f32>>;
@group(0) @binding(7) var<storage, read_write> fftBuf1: array<vec2<f32>>;
// Unified physical wake output: vec4(etaBand0, etaBand1, etaBand2, etaSurface)
@group(0) @binding(8) var<storage, read_write> etaBands: array<vec4<f32>>;

fn quatRotate(q: vec4<f32>, v: vec3<f32>) -> vec3<f32> {
  let t = 2.0 * cross(q.xyz, v);
  return v + q.w * t + cross(q.xyz, t);
}

fn evalAmbientHeight(x: f32, y: f32, time: f32) -> f32 {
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

fn evalAmbientVelocity(x: f32, y: f32, time: f32) -> vec3<f32> {
  var vel = vec3<f32>(0.0);
  for (var i: u32 = 0u; i < 4u; i = i + 1u) {
    let p0 = u.waves[i].params0;
    let p1 = u.waves[i].params1;
    let amp = p0.z;
    if (amp > 1e-6) {
      let omega = p1.x;
      let theta = p0.w * (p0.x * x + p0.y * y) - omega * time + p1.y;
      let aw = amp * omega;
      let c = cos(theta);
      vel.x = vel.x + aw * p0.x * c;
      vel.y = vel.y + aw * p0.y * c;
      vel.z = vel.z + aw * sin(theta);
    }
  }
  return vel;
}

fn computeDepthWeights(depth: f32) -> vec3<f32> {
  let d0 = u.depthBands.x;
  let d1 = u.depthBands.y;
  let d2 = u.depthBands.z;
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

fn splatBand(band: u32, wx: f32, wy: f32, fluxM3s: f32) {
  let invDx = 1.0 / u.domain.y;
  let densityRaw = fluxM3s * invDx * invDx;
  if (!(densityRaw == densityRaw)) { return; }
  let density = clamp(densityRaw, -30.0, 30.0);
  let nF = f32(N);
  // Periodic wrap into [0, N)
  var gx = (wx * invDx) % nF;
  var gy = (wy * invDx) % nF;
  if (gx < 0.0) { gx = gx + nF; }
  if (gy < 0.0) { gy = gy + nF; }

  let fxFloor = floor(gx);
  let fyFloor = floor(gy);
  let ix0 = u32(fxFloor) & N_MASK;
  let iy0 = u32(fyFloor) & N_MASK;
  let ix1 = (ix0 + 1u) & N_MASK;
  let iy1 = (iy0 + 1u) & N_MASK;
  let fx = gx - fxFloor;
  let fy = gy - fyFloor;

  let base = band * (N * N);
  let d00 = i32(round(density * (1.0 - fx) * (1.0 - fy) * FIXED_SCALE));
  let d10 = i32(round(density * fx * (1.0 - fy) * FIXED_SCALE));
  let d01 = i32(round(density * (1.0 - fx) * fy * FIXED_SCALE));
  let d11 = i32(round(density * fx * fy * FIXED_SCALE));

  if (d00 != 0) { atomicAdd(&sourceAtomic[base + iy0 * N + ix0], d00); }
  if (d10 != 0) { atomicAdd(&sourceAtomic[base + iy0 * N + ix1], d10); }
  if (d01 != 0) { atomicAdd(&sourceAtomic[base + iy1 * N + ix0], d01); }
  if (d11 != 0) { atomicAdd(&sourceAtomic[base + iy1 * N + ix1], d11); }
}

// ============================================================================
// Pass 1: Clear 3*N*N source atomic accumulators
// ============================================================================
@compute @workgroup_size(64)
fn clearSources(@builtin(global_invocation_id) gid: vec3<u32>) {
  let idx = gid.x;
  let total = 3u * N * N;
  if (idx < total) {
    atomicStore(&sourceAtomic[idx], 0);
  }
}

// ============================================================================
// Pass 2: Scatter hull triangle normal volume fluxes into 3 depth bands
// ============================================================================
@compute @workgroup_size(64)
fn scatterHullSources(@builtin(global_invocation_id) gid: vec3<u32>) {
  let triIdx = gid.x;
  let triCount = u32(u.omega.w + 0.5);
  if (triIdx >= triCount) { return; }

  let idx = triangles[triIdx];
  let hullOrigin = u.hullOrigin.xyz;
  let time = u.hullOrigin.w;

  let w0 = hullOrigin + quatRotate(u.bodyQuat, vertices[idx.x].xyz);
  let w1 = hullOrigin + quatRotate(u.bodyQuat, vertices[idx.y].xyz);
  let w2 = hullOrigin + quatRotate(u.bodyQuat, vertices[idx.z].xyz);

  let e0 = evalAmbientHeight(w0.x, w0.y, time);
  let e1 = evalAmbientHeight(w1.x, w1.y, time);
  let e2 = evalAmbientHeight(w2.x, w2.y, time);

  let h0 = e0 - w0.z;
  let h1 = e1 - w1.z;
  let h2 = e2 - w2.z;
  if (h0 <= 0.0 && h1 <= 0.0 && h2 <= 0.0) { return; }

  var subFrac: f32 = 1.0;
  if (!(h0 > 0.0 && h1 > 0.0 && h2 > 0.0)) {
    let posSum = max(0.0, h0) + max(0.0, h1) + max(0.0, h2);
    let absSum = abs(h0) + abs(h1) + abs(h2) + 1e-9;
    subFrac = clamp(posSum / absSum, 0.0, 1.0);
  }

  let crossVec = cross(w1 - w0, w2 - w0);
  let area2 = length(crossVec);
  if (area2 < 1e-10) { return; }
  let wetArea = 0.5 * area2 * subFrac;
  let n = crossVec / area2;

  let cen = (w0 + w1 + w2) / 3.0;
  let etaC = (e0 + e1 + e2) / 3.0;
  let depth = max(0.0, etaC - cen.z);

  let r = cen - u.posCG.xyz;
  let vWater = evalAmbientVelocity(cen.x, cen.y, time);
  let vRel = u.velCG.xyz + cross(u.omega.xyz, r) - vWater;
  let vn = dot(vRel, n);
  let flux = vn * wetArea;

  let bw = computeDepthWeights(depth);
  if (bw.x > 1e-6) { splatBand(0u, cen.x, cen.y, flux * bw.x); }
  if (bw.y > 1e-6) { splatBand(1u, cen.x, cen.y, flux * bw.y); }
  if (bw.z > 1e-6) { splatBand(2u, cen.x, cen.y, flux * bw.z); }
}

// ============================================================================
// Pass 3: Pack fixed-point source bands into fftBuf0 (b0 + i*b1) & fftBuf1 (b2)
// ============================================================================
@compute @workgroup_size(64)
fn packSourcesToFFT(@builtin(global_invocation_id) gid: vec3<u32>) {
  let idx = gid.x;
  let cells = N * N;
  if (idx >= cells) { return; }

  let s0 = f32(atomicLoad(&sourceAtomic[idx])) * INV_FIXED_SCALE;
  let s1 = f32(atomicLoad(&sourceAtomic[cells + idx])) * INV_FIXED_SCALE;
  let s2 = f32(atomicLoad(&sourceAtomic[2u * cells + idx])) * INV_FIXED_SCALE;

  fftBuf0[idx] = vec2<f32>(s0, s1);
  fftBuf1[idx] = vec2<f32>(s2, 0.0);
}

// ============================================================================
// Pass 5a: Exact deep-water spectral step (reads fftBuf0/fftBuf1, writes etaHat/phiHat)
// ============================================================================
@compute @workgroup_size(64)
fn spectralStep(@builtin(global_invocation_id) gid: vec3<u32>) {
  let idx = gid.x;
  let cells = N * N;
  if (idx >= cells) { return; }

  let kxIdx = idx & N_MASK;
  let kyIdx = idx >> LOG2_N;
  let halfN = N >> 1u;

  if (kxIdx == 0u && kyIdx == 0u) {
    etaHat[0] = vec2<f32>(0.0);
    phiHat[0] = vec2<f32>(0.0);
    return;
  }

  let negKxIdx = (N - kxIdx) & N_MASK;
  let negKyIdx = (N - kyIdx) & N_MASK;
  let negIdx = negKyIdx * N + negKxIdx;

  let kxInt = select(i32(kxIdx) - i32(N), i32(kxIdx), kxIdx <= halfN);
  let kyInt = select(i32(kyIdx) - i32(N), i32(kyIdx), kyIdx <= halfN);
  let dk = 2.0 * PI / u.domain.x;
  let kx = f32(kxInt) * dk;
  let ky = f32(kyInt) * dk;
  let k = sqrt(kx * kx + ky * ky);

  let g = u.velCG.w;
  let dt = u.posCG.w;
  let omega = sqrt(g * k);

  let z = fftBuf0[idx];
  let zn = fftBuf0[negIdx];
  let s0 = vec2<f32>(0.5 * (z.x + zn.x), 0.5 * (z.y - zn.y));
  let s1 = vec2<f32>(0.5 * (z.y + zn.y), 0.5 * (zn.x - z.x));
  let s2 = fftBuf1[idx];

  let kNyq = PI / u.domain.y;
  let kCut = kNyq * u.domain.w;
  var kFilter: f32 = 1.0;
  if (k > kCut) {
    let t = min(1.0, (k - kCut) / max(1e-5, kNyq - kCut));
    kFilter = 0.5 * (1.0 + cos(PI * t));
  }

  let att0 = exp(-k * u.depthBands.x) * kFilter;
  let att1 = exp(-k * u.depthBands.y) * kFilter;
  let att2 = exp(-k * u.depthBands.z) * kFilter;
  let src = s0 * att0 + s1 * att1 + s2 * att2;

  let c = cos(omega * dt);
  let s = sin(omega * dt);
  let damp = exp(-2.0 * u.domain.z * k * k * dt);

  let e0 = etaHat[idx];
  let p0 = phiHat[idx];

  let kOverW = k / omega;
  let gOverW = g / omega;
  let sEtaC = s / omega;
  let sPhiC = g * (1.0 - c) / (omega * omega);

  etaHat[idx] = (e0 * c + p0 * (kOverW * s) + src * sEtaC) * damp;
  phiHat[idx] = (p0 * c - e0 * (gOverW * s) - src * sPhiC) * damp;
}

// ============================================================================
// Pass 5b: Pack Z_hat = etaHat + i * phiHat into fftBuf0 (race-free)
// ============================================================================
@compute @workgroup_size(64)
fn packEtaPhi(@builtin(global_invocation_id) gid: vec3<u32>) {
  let idx = gid.x;
  let cells = N * N;
  if (idx >= cells) { return; }
  let e1 = etaHat[idx];
  let p1 = phiHat[idx];
  fftBuf0[idx] = vec2<f32>(e1.x - p1.y, e1.y + p1.x);
}

// ============================================================================
// Pass 6: Apply ship-centered toroidal absorbing sponge layer in physical space
// ============================================================================
@compute @workgroup_size(64)
fn applySponge(@builtin(global_invocation_id) gid: vec3<u32>) {
  let idx = gid.x;
  let cells = N * N;
  if (idx >= cells) { return; }

  let ix = idx & N_MASK;
  let iy = idx >> LOG2_N;
  let L = u.domain.x;
  let dxCell = u.domain.y;
  let halfL = L * 0.5;

  let wx = f32(ix) * dxCell;
  let wy = f32(iy) * dxCell;

  var dxRel = (wx - u.spongeShip.x) % L;
  if (dxRel > halfL) { dxRel = dxRel - L; }
  if (dxRel < -halfL) { dxRel = dxRel + L; }

  var dyRel = (wy - u.spongeShip.y) % L;
  if (dyRel > halfL) { dyRel = dyRel - L; }
  if (dyRel < -halfL) { dyRel = dyRel + L; }

  let dist = max(abs(dxRel), abs(dyRel));
  let rStart = halfL * u.spongeShip.z;
  let invSpan = 1.0 / max(1e-5, halfL - rStart);

  var ep = fftBuf0[idx];
  // Sanitize & bound physical wake elevation/potential against extreme impacts
  let ex = select(0.0, clamp(ep.x, -8.0, 8.0), ep.x == ep.x);
  let ey = select(0.0, clamp(ep.y, -40.0, 40.0), ep.y == ep.y);
  ep = vec2<f32>(ex, ey);
  if (dist > rStart) {
    let uu = min(1.0, (dist - rStart) * invSpan);
    let gamma = u.depthBands.w * uu * uu;
    let decay = exp(-gamma * u.posCG.w);
    ep = ep * decay;
  }
  fftBuf0[idx] = ep;

  // Save physical free-surface Kelvin wake elevation into etaBands.w
  etaBands[idx].w = ep.x;
}

// ============================================================================
// Pass 7: Unpack sponge-damped (etaHat, phiHat) and pack 3 depth-attenuated bands
// ============================================================================
@compute @workgroup_size(64)
fn unpackSponge(@builtin(global_invocation_id) gid: vec3<u32>) {
  let idx = gid.x;
  let cells = N * N;
  if (idx >= cells) { return; }

  let kxIdx = idx & N_MASK;
  let kyIdx = idx >> LOG2_N;
  let negKxIdx = (N - kxIdx) & N_MASK;
  let negKyIdx = (N - kyIdx) & N_MASK;
  let negIdx = negKyIdx * N + negKxIdx;

  let z = fftBuf0[idx];
  let zn = fftBuf0[negIdx];
  etaHat[idx] = vec2<f32>(0.5 * (z.x + zn.x), 0.5 * (z.y - zn.y));
  phiHat[idx] = vec2<f32>(0.5 * (z.y + zn.y), 0.5 * (zn.x - z.x));
}

@compute @workgroup_size(64)
fn packDepthBands(@builtin(global_invocation_id) gid: vec3<u32>) {
  let idx = gid.x;
  let cells = N * N;
  if (idx >= cells) { return; }

  let kxIdx = idx & N_MASK;
  let kyIdx = idx >> LOG2_N;
  let halfN = N >> 1u;

  let kxInt = select(i32(kxIdx) - i32(N), i32(kxIdx), kxIdx <= halfN);
  let kyInt = select(i32(kyIdx) - i32(N), i32(kyIdx), kyIdx <= halfN);
  let dk = 2.0 * PI / u.domain.x;
  let k = sqrt(f32(kxInt * kxInt + kyInt * kyInt)) * dk;

  let kNyq = PI / u.domain.y;
  let kCut = kNyq * u.domain.w;
  var kFilter: f32 = 1.0;
  if (k > kCut) {
    let t = min(1.0, (k - kCut) / max(1e-5, kNyq - kCut));
    kFilter = 0.5 * (1.0 + cos(PI * t));
  }

  let a0 = exp(-k * u.depthBands.x) * kFilter;
  let a1 = exp(-k * u.depthBands.y) * kFilter;
  let a2 = exp(-k * u.depthBands.z) * kFilter;

  let e = etaHat[idx];
  fftBuf0[idx] = vec2<f32>(a0 * e.x - a1 * e.y, a0 * e.y + a1 * e.x);
  fftBuf1[idx] = vec2<f32>(a2 * e.x, a2 * e.y);
}

// ============================================================================
// Pass 8: Store physical depth-attenuated bands into etaBands.xyz
// ============================================================================
@compute @workgroup_size(64)
fn storeDepthBands(@builtin(global_invocation_id) gid: vec3<u32>) {
  let idx = gid.x;
  let cells = N * N;
  if (idx >= cells) { return; }

  let b01 = fftBuf0[idx];
  let b2 = fftBuf1[idx];
  let surf = etaBands[idx].w;
  etaBands[idx] = vec4<f32>(b01.x, b01.y, b2.x, surf);
}
