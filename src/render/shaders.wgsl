// Minimal raw WebGPU render shaders (Z-up right-handed coordinates):
// 1. Hull shader (zero-copy triMetricsBuffer for hydrostatic + wake pressure / submergence / wireframe)
// 2. Rig (masts & spars) shader
// 3. Ocean wave surface shader (ambient 4-wave swell + zero-copy 128x128 GPU Kelvin wake!)
// 4. Debug 3D line-list shader (CG/CB markers, force vectors, mass boxes, sharp edges)

const WAKE_N: u32 = 128u;
const WAKE_MASK: u32 = 127u;

struct WaveUniform {
  params0: vec4<f32>, // (dirX, dirY, ampScaled, k)
  params1: vec4<f32>, // (omega, phase, 0, 0)
};

struct SceneUniforms {
  viewProj: mat4x4<f32>,
  hullModel: mat4x4<f32>,
  cameraPos: vec4<f32>,   // xyz = eye, w = time
  sunDir: vec4<f32>,      // xyz = normalized sun dir, w = vizMode (0=natural, 1=pressure, 2=submergence+wire)
  waterParams: vec4<f32>, // x = waterAlpha, y = maxPressureScalePa, z = gridOriginX, w = gridOriginY
  wakeRender: vec4<f32>,  // x = wakeDomainSize, y = wakeDx, z = wakeHeatmap (0/1), w = wakeEnabled (0/1)
  shipPos: vec4<f32>,     // x = shipWorldX, y = shipWorldY, z = wakeColorScaleM, w = 0
  waves: array<WaveUniform, 4>,
};

@group(0) @binding(0) var<uniform> scene: SceneUniforms;
@group(0) @binding(1) var<storage, read> triMetrics: array<vec4<f32>>;
@group(0) @binding(2) var<storage, read> wakeEtaBands: array<vec4<f32>>;
@group(0) @binding(3) var<storage, read> triCp: array<f32>;
@group(0) @binding(4) var<storage, read> sailPanelCp: array<f32>;

// ============================================================================
// 1. Hull Shader
// ============================================================================
struct HullVertIn {
  @location(0) pos: vec3<f32>,
  @location(1) normal: vec3<f32>,
  @location(2) bary: vec3<f32>,
};

struct HullVertOut {
  @builtin(position) clipPos: vec4<f32>,
  @location(0) worldPos: vec3<f32>,
  @location(1) worldNormal: vec3<f32>,
  @location(2) bary: vec3<f32>,
  @location(3) @interpolate(flat) triIdx: u32,
};

@vertex
fn vsHull(in: HullVertIn, @builtin(vertex_index) vIdx: u32) -> HullVertOut {
  var out: HullVertOut;
  let wp = scene.hullModel * vec4<f32>(in.pos, 1.0);
  out.clipPos = scene.viewProj * wp;
  out.worldPos = wp.xyz;
  out.worldNormal = normalize((scene.hullModel * vec4<f32>(in.normal, 0.0)).xyz);
  out.bary = in.bary;
  out.triIdx = vIdx / 3u;
  return out;
}

fn pressureHeatmap(tIn: f32) -> vec3<f32> {
  let t = clamp(tIn, 0.0, 1.0);
  let c0 = vec3<f32>(0.08, 0.28, 0.65);
  let c1 = vec3<f32>(0.06, 0.72, 0.78);
  let c2 = vec3<f32>(0.96, 0.85, 0.22);
  let c3 = vec3<f32>(0.92, 0.20, 0.16);
  if (t < 0.33) {
    return mix(c0, c1, t / 0.33);
  } else if (t < 0.66) {
    return mix(c1, c2, (t - 0.33) / 0.33);
  }
  return mix(c2, c3, (t - 0.66) / 0.34);
}

@fragment
fn fsHull(in: HullVertOut) -> @location(0) vec4<f32> {
  let n = normalize(in.worldNormal);
  let sun = normalize(scene.sunDir.xyz);
  let viewDir = normalize(scene.cameraPos.xyz - in.worldPos);

  let ndl = max(dot(n, sun), 0.0);
  let hemi = 0.5 + 0.5 * n.z;
  let lighting = 0.28 + 0.22 * hemi + 0.65 * ndl;
  let halfVec = normalize(sun + viewDir);
  let spec = pow(max(dot(n, halfVec), 0.0), 32.0) * 0.18;

  let metric = triMetrics[in.triIdx];
  let subFrac = metric.x;
  let meanP = metric.y;
  let vizMode = u32(scene.sunDir.w + 0.5);

  var baseColor = vec3<f32>(0.62, 0.45, 0.29);

  if (vizMode == 0u) {
    let dryCol = vec3<f32>(0.68, 0.52, 0.34);
    let wetCol = vec3<f32>(0.45, 0.19, 0.15);
    baseColor = mix(dryCol, wetCol, smoothstep(0.05, 0.65, subFrac));
    let deckMask = smoothstep(0.72, 0.92, n.z);
    baseColor = mix(baseColor, vec3<f32>(0.76, 0.67, 0.52), deckMask * (1.0 - subFrac));
  } else if (vizMode == 1u) {
    let pNorm = meanP / max(1000.0, scene.waterParams.y);
    let pCol = pressureHeatmap(pNorm);
    let dryCol = vec3<f32>(0.24, 0.27, 0.32);
    baseColor = mix(dryCol, pCol, smoothstep(0.0, 0.08, subFrac));
  } else if (vizMode == 2u) {
    let dryCol = vec3<f32>(0.24, 0.27, 0.32);
    let fullWetCol = vec3<f32>(0.10, 0.48, 0.72);
    let partialCol = vec3<f32>(0.15, 0.92, 0.85);
    if (subFrac <= 0.001) {
      baseColor = dryCol;
    } else if (subFrac < 0.995) {
      baseColor = partialCol;
    } else {
      baseColor = fullWetCol;
    }
  } else {
    // vizMode == 3: 3D Panel BEM Dynamic Pressure Coefficient Cp (blue suction <-> slate 0 <-> red stagnation)
    let cp = clamp(triCp[in.triIdx], -1.6, 1.0);
    let dryCol = vec3<f32>(0.20, 0.23, 0.28);
    let neutralCol = vec3<f32>(0.42, 0.47, 0.54);
    let suctionCol = vec3<f32>(0.04, 0.62, 0.98);
    let deepSuctionCol = vec3<f32>(0.10, 0.22, 0.96);
    let highPCol = vec3<f32>(0.98, 0.58, 0.12);
    let stagCol = vec3<f32>(0.95, 0.16, 0.14);
    var cpCol = neutralCol;
    if (cp >= 0.0) {
      cpCol = select(mix(neutralCol, highPCol, cp * 2.0), mix(highPCol, stagCol, (cp - 0.5) * 2.0), cp > 0.5);
    } else {
      let mag = min(1.0, -cp / 1.4);
      cpCol = select(mix(neutralCol, suctionCol, mag * 2.0), mix(suctionCol, deepSuctionCol, (mag - 0.5) * 2.0), mag > 0.5);
    }
    baseColor = mix(dryCol, cpCol, smoothstep(0.0, 0.08, subFrac));
  }

  var color = baseColor * lighting + vec3<f32>(spec);

  if (vizMode >= 1u) {
    let minBary = min(in.bary.x, min(in.bary.y, in.bary.z));
    let fw = fwidth(minBary);
    let edge = 1.0 - smoothstep(0.0, fw * 1.45, minBary);
    let wireCol = select(vec3<f32>(0.05, 0.08, 0.12), vec3<f32>(0.92, 0.96, 1.0), vizMode == 2u);
    let wireAlpha = select(0.24, 0.45, vizMode == 2u);
    color = mix(color, wireCol, edge * wireAlpha);
  }

  return vec4<f32>(color, 1.0);
}

// ============================================================================
// 2. Rig (Masts & Spars) Shader
// ============================================================================
struct RigVertIn {
  @location(0) pos: vec3<f32>,
  @location(1) normal: vec3<f32>,
};

struct RigVertOut {
  @builtin(position) clipPos: vec4<f32>,
  @location(0) worldNormal: vec3<f32>,
};

@vertex
fn vsRig(in: RigVertIn) -> RigVertOut {
  var out: RigVertOut;
  let wp = scene.hullModel * vec4<f32>(in.pos, 1.0);
  out.clipPos = scene.viewProj * wp;
  out.worldNormal = normalize((scene.hullModel * vec4<f32>(in.normal, 0.0)).xyz);
  return out;
}

@fragment
fn fsRig(in: RigVertOut) -> @location(0) vec4<f32> {
  let n = normalize(in.worldNormal);
  let sun = normalize(scene.sunDir.xyz);
  let lit = 0.35 + 0.65 * max(dot(n, sun), 0.0);
  return vec4<f32>(vec3<f32>(0.74, 0.60, 0.40) * lit, 1.0);
}

// ============================================================================
// 2a. 3D Payload (Deck Cannons & Cargo Crates) Shader
// ============================================================================
struct PayloadVertIn {
  @location(0) pos: vec3<f32>,
  @location(1) normal: vec3<f32>,
  @location(2) color: vec3<f32>,
};

struct PayloadVertOut {
  @builtin(position) clipPos: vec4<f32>,
  @location(0) worldPos: vec3<f32>,
  @location(1) worldNormal: vec3<f32>,
  @location(2) color: vec3<f32>,
};

@vertex
fn vsPayload(in: PayloadVertIn) -> PayloadVertOut {
  var out: PayloadVertOut;
  let wp = scene.hullModel * vec4<f32>(in.pos, 1.0);
  out.clipPos = scene.viewProj * wp;
  out.worldPos = wp.xyz;
  out.worldNormal = normalize((scene.hullModel * vec4<f32>(in.normal, 0.0)).xyz);
  out.color = in.color;
  return out;
}

@fragment
fn fsPayload(in: PayloadVertOut) -> @location(0) vec4<f32> {
  let n = normalize(in.worldNormal);
  let sun = normalize(scene.sunDir.xyz);
  let viewDir = normalize(scene.cameraPos.xyz - in.worldPos);
  let ndl = max(dot(n, sun), 0.0);
  let hemi = 0.5 + 0.5 * n.z;
  let lit = 0.28 + 0.24 * hemi + 0.65 * ndl;
  let specDir = normalize(sun + viewDir);
  let isDarkMetal = step(in.color.r + in.color.g + in.color.b, 0.95);
  let shininess = mix(18.0, 48.0, isDarkMetal);
  let specAmp = mix(0.10, 0.36, isDarkMetal);
  let spec = pow(max(dot(n, specDir), 0.0), shininess) * specAmp;
  return vec4<f32>(in.color * lit + vec3<f32>(spec), 1.0);
}

// ============================================================================
// 2b. 3D Sail Cloth Shader (Double-Sided Canvas + Zero-Copy Aero deltaCp Heatmap)
// ============================================================================
struct SailVertIn {
  @location(0) pos: vec3<f32>,
  @location(1) normal: vec3<f32>,
  @location(2) panelAndUv: vec3<f32>, // x = panelIdx (f32), yz = local quad uv for subtle cloth seams
};

struct SailVertOut {
  @builtin(position) clipPos: vec4<f32>,
  @location(0) worldNormal: vec3<f32>,
  @location(1) @interpolate(flat) panelIdx: u32,
  @location(2) quadUv: vec2<f32>,
};

@vertex
fn vsSail(in: SailVertIn) -> SailVertOut {
  var out: SailVertOut;
  let wp = scene.hullModel * vec4<f32>(in.pos, 1.0);
  out.clipPos = scene.viewProj * wp;
  out.worldNormal = normalize((scene.hullModel * vec4<f32>(in.normal, 0.0)).xyz);
  out.panelIdx = u32(in.panelAndUv.x + 0.5);
  out.quadUv = in.panelAndUv.yz;
  return out;
}

@fragment
fn fsSail(in: SailVertOut, @builtin(front_facing) isFront: bool) -> @location(0) vec4<f32> {
  let nRaw = normalize(in.worldNormal);
  let n = select(-nRaw, nRaw, isFront);
  let sun = normalize(scene.sunDir.xyz);
  // Translucent backlit cloth illumination (sun transmits warmly through thin canvas)
  let ndlFront = max(dot(n, sun), 0.0);
  let ndlBack = max(dot(-n, sun), 0.0) * 0.45;
  let lighting = 0.40 + 0.58 * ndlFront + ndlBack;

  let vizMode = u32(scene.sunDir.w + 0.5);
  var baseCol = vec3<f32>(0.93, 0.89, 0.79);

  if (vizMode == 3u) {
    // Coupled Aero + Hydro Cp visualization: color each sail panel by |deltaCp| load intensity!
    let cp = sailPanelCp[in.panelIdx];
    let mag = clamp(abs(cp) / 1.8, 0.0, 1.0);
    let lowCol = vec3<f32>(0.34, 0.40, 0.48);
    let midCol = vec3<f32>(0.10, 0.76, 0.86);
    let hiCol = vec3<f32>(0.98, 0.62, 0.14);
    let maxCol = vec3<f32>(0.95, 0.18, 0.18);
    if (mag < 0.35) {
      baseCol = mix(lowCol, midCol, mag / 0.35);
    } else if (mag < 0.70) {
      baseCol = mix(midCol, hiCol, (mag - 0.35) / 0.35);
    } else {
      baseCol = mix(hiCol, maxCol, (mag - 0.70) / 0.30);
    }
  } else {
    // Authentic stitched broadseam sailcloth panels + reinforced perimeter boltrope hem
    let uPanel = fract(in.quadUv.x * 4.0);
    let vPanel = fract(in.quadUv.y * 6.0);
    let seamX = min(uPanel, 1.0 - uPanel);
    let seamY = min(vPanel, 1.0 - vPanel);
    let seam = 1.0 - smoothstep(0.0, 0.032, min(seamX, seamY));
    let hemDist = min(min(in.quadUv.x, 1.0 - in.quadUv.x), min(in.quadUv.y, 1.0 - in.quadUv.y));
    let hem = 1.0 - smoothstep(0.0, 0.028, hemDist);
    baseCol = mix(baseCol, vec3<f32>(0.77, 0.72, 0.63), seam * 0.24);
    baseCol = mix(baseCol, vec3<f32>(0.68, 0.61, 0.50), hem * 0.38);
  }

  return vec4<f32>(baseCol * lighting, 1.0);
}

// ============================================================================
// 3. Ocean Surface Shader (Ambient Swell + Zero-Copy 128x128 GPU Kelvin Wake)
// ============================================================================
fn sampleWakeSurface(wx: f32, wy: f32) -> f32 {
  if (scene.wakeRender.w < 0.5) { return 0.0; }
  let L = scene.wakeRender.x;
  let halfL = L * 0.5;
  let dxRel = abs(wx - scene.shipPos.x);
  let dyRel = abs(wy - scene.shipPos.y);
  let boxDist = max(dxRel, dyRel);
  if (boxDist >= halfL) { return 0.0; }

  // Smooth fade near outer edge of the Kelvin wake box
  let fade = 1.0 - smoothstep(halfL * 0.78, halfL * 0.98, boxDist);

  let invDx = 1.0 / max(1e-4, scene.wakeRender.y);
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

  let v00 = wakeEtaBands[iy0 * WAKE_N + ix0].w;
  let v10 = wakeEtaBands[iy0 * WAKE_N + ix1].w;
  let v01 = wakeEtaBands[iy1 * WAKE_N + ix0].w;
  let v11 = wakeEtaBands[iy1 * WAKE_N + ix1].w;
  let h = mix(mix(v00, v10, fx), mix(v01, v11, fx), fy);
  return h * fade;
}

struct WaterVertIn {
  @location(0) localXY: vec2<f32>,
};

struct WaterVertOut {
  @builtin(position) clipPos: vec4<f32>,
  @location(0) worldPos: vec3<f32>,
  @location(1) worldNormal: vec3<f32>,
  @location(2) distFromCenter: f32,
  @location(3) wakeEta: f32,
};

@vertex
fn vsWater(in: WaterVertIn) -> WaterVertOut {
  var out: WaterVertOut;
  let wx = in.localXY.x + scene.waterParams.z;
  let wy = in.localXY.y + scene.waterParams.w;
  let time = scene.cameraPos.w;

  var eta: f32 = 0.0;
  var dEtaDx: f32 = 0.0;
  var dEtaDy: f32 = 0.0;
  for (var i: u32 = 0u; i < 4u; i = i + 1u) {
    let p0 = scene.waves[i].params0;
    let p1 = scene.waves[i].params1;
    let amp = p0.z;
    if (amp > 1e-6) {
      let k = p0.w;
      let theta = k * (p0.x * wx + p0.y * wy) - p1.x * time + p1.y;
      eta = eta + amp * cos(theta);
      let ds = -amp * k * sin(theta);
      dEtaDx = dEtaDx + ds * p0.x;
      dEtaDy = dEtaDy + ds * p0.y;
    }
  }

  let wakeH = sampleWakeSurface(wx, wy);
  let eps = max(0.25, scene.wakeRender.y * 0.8);
  if (scene.wakeRender.w > 0.5) {
    let wPx = sampleWakeSurface(wx + eps, wy);
    let wMx = sampleWakeSurface(wx - eps, wy);
    let wPy = sampleWakeSurface(wx, wy + eps);
    let wMy = sampleWakeSurface(wx, wy - eps);
    dEtaDx = dEtaDx + (wPx - wMx) / (2.0 * eps);
    dEtaDy = dEtaDy + (wPy - wMy) / (2.0 * eps);
  }

  let wp = vec3<f32>(wx, wy, eta + wakeH);
  out.clipPos = scene.viewProj * vec4<f32>(wp, 1.0);
  out.worldPos = wp;
  out.worldNormal = normalize(vec3<f32>(-dEtaDx, -dEtaDy, 1.0));
  out.distFromCenter = length(in.localXY);
  out.wakeEta = wakeH;
  return out;
}

@fragment
fn fsWater(in: WaterVertOut) -> @location(0) vec4<f32> {
  // Sample high-res per-pixel wake height & gradient for razor-sharp Kelvin V-crests!
  let wx = in.worldPos.x;
  let wy = in.worldPos.y;
  var wakeH = in.wakeEta;
  var n = normalize(in.worldNormal);

  if (scene.wakeRender.w > 0.5) {
    wakeH = sampleWakeSurface(wx, wy);
    let eps = max(0.18, scene.wakeRender.y * 0.65);
    let wPx = sampleWakeSurface(wx + eps, wy);
    let wMx = sampleWakeSurface(wx - eps, wy);
    let wPy = sampleWakeSurface(wx, wy + eps);
    let wMy = sampleWakeSurface(wx, wy - eps);
    let gWake = vec2<f32>((wPx - wMx) / (2.0 * eps), (wPy - wMy) / (2.0 * eps));
    n = normalize(vec3<f32>(in.worldNormal.x - gWake.x * 0.9, in.worldNormal.y - gWake.y * 0.9, in.worldNormal.z));
  }

  let sun = normalize(scene.sunDir.xyz);
  let viewDir = normalize(scene.cameraPos.xyz - in.worldPos);

  let fresnel = pow(1.0 - max(dot(n, viewDir), 0.0), 3.0);
  let deepCol = vec3<f32>(0.03, 0.14, 0.25);
  let skyCol = vec3<f32>(0.36, 0.56, 0.74);

  let halfVec = normalize(sun + viewDir);
  let sunSpec = pow(max(dot(n, halfVec), 0.0), 80.0) * 0.85;

  // Subtle metric grid lines on the waterplane (every 5 meters)
  let gx = abs(fract(wx * 0.2 + 0.5) - 0.5);
  let gy = abs(fract(wy * 0.2 + 0.5) - 0.5);
  let gridLine = 1.0 - smoothstep(0.0, 0.018, min(gx, gy));
  let gridFade = 1.0 - smoothstep(35.0, 125.0, in.distFromCenter);

  var col = mix(deepCol, skyCol, 0.18 + 0.65 * fresnel) + vec3<f32>(sunSpec);
  col = mix(col, vec3<f32>(0.45, 0.75, 0.90), gridLine * gridFade * 0.14);

  let scaleM = max(0.08, scene.shipPos.z);
  let normWake = clamp(wakeH / scaleM, -1.0, 1.0);

  if (scene.wakeRender.z > 0.5) {
    // High-contrast Kelvin wake elevation overlay: deep cyan/blue troughs, bright amber/red crests
    let troughCol = vec3<f32>(0.05, 0.35, 0.95);
    let crestCol = vec3<f32>(0.98, 0.55, 0.14);
    let tint = select(troughCol, crestCol, normWake >= 0.0);
    let mag = smoothstep(0.04, 0.85, abs(normWake));
    col = mix(col, tint, mag * 0.82);
  } else if (scene.wakeRender.w > 0.5) {
    // Natural crest foam / bright cyan-white Kelvin wake glint
    let crestFoam = smoothstep(0.18, 0.95, normWake);
    let troughShade = smoothstep(0.18, 0.95, -normWake);
    col = mix(col, vec3<f32>(0.82, 0.93, 0.98), crestFoam * 0.58);
    col = mix(col, vec3<f32>(0.01, 0.08, 0.18), troughShade * 0.38);
  }

  let edgeFade = 1.0 - smoothstep(105.0, 160.0, in.distFromCenter);
  let alpha = clamp(scene.waterParams.x * (0.74 + 0.26 * fresnel) + abs(normWake) * 0.15, 0.10, 0.97) * edgeFade;
  return vec4<f32>(col, alpha);
}

// ============================================================================
// 4. Debug 3D Line-List Shader
// ============================================================================
struct LineVertIn {
  @location(0) pos: vec3<f32>,
  @location(1) color: vec3<f32>,
};

struct LineVertOut {
  @builtin(position) clipPos: vec4<f32>,
  @location(0) color: vec3<f32>,
};

@vertex
fn vsLines(in: LineVertIn) -> LineVertOut {
  var out: LineVertOut;
  out.clipPos = scene.viewProj * vec4<f32>(in.pos, 1.0);
  out.color = in.color;
  return out;
}

@fragment
fn fsLines(in: LineVertOut) -> @location(0) vec4<f32> {
  return vec4<f32>(in.color, 1.0);
}

@fragment
fn fsXrayLines(in: LineVertOut) -> @location(0) vec4<f32> {
  return vec4<f32>(in.color, 0.78);
}
