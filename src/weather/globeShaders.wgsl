// WindSim Global NWP 3D Globe Visualizer & GPU Wind Streamlines (WGSL)
// Zero-copy reads from NWP compute buffers (cellGeom, surfPool, diag2d, statePool).
// Strictly <= 5 storage buffers per stage (<= 8 WebGPU limit).

struct GlobeUniforms {
  viewProj: mat4x4<f32>,
  eyePos: vec4<f32>,        // xyz = camera eye, w = planet radius (render units = 1.0)
  sunDir: vec4<f32>,        // xyz = subsolar unit vec, w = declRad
  probeDir: vec4<f32>,      // xyz = clicked probe unit vec, w = probeActive (0 or 1)
  flags: vec4<u32>,         // x = N (grid res), y = vizMode (0..4), z = bitmask, w = windLevel (0=10m, 1..12=k=12-lvl)
  animParams: vec4<f32>,    // x = dtFrame, y = timeSec, z = axialTiltRad, w = windRampScale (52 / maxKt)
};

// Bitmask flags.z:
//   bit 0 (1u):  showClouds
//   bit 1 (2u):  showIsobars
//   bit 2 (4u):  showDayNight
//   bit 3 (8u):  showGraticule
//   bit 4 (16u): showPrecip (precipitation radar overlay in Composite mode)
//   bit 6 (64u): isPreviewMode (landmass preview before atmosphere is built)

@group(0) @binding(0) var<uniform> gu: GlobeUniforms;
@group(0) @binding(1) var<storage, read> cellGeom: array<vec4<f32>>;
@group(0) @binding(2) var<storage, read> visualElev: array<f32>;
@group(0) @binding(3) var<storage, read> surfPool: array<vec4<f32>>;
@group(0) @binding(4) var<storage, read> diag2d: array<vec4<f32>>;
@group(0) @binding(5) var<storage, read> statePool: array<vec4<f32>>;

// Inverse cubed-sphere projection: unit dir -> (face, fi, fj) in [0, N]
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

  let alpha = atan(uCoord);
  let beta = atan(vCoord);
  let fi = ((alpha / 0.78539816) * 0.5 + 0.5) * nF;
  let fj = ((beta / 0.78539816) * 0.5 + 0.5) * nF;
  return FaceSample(face, fi, fj);
}

struct BilinearCells {
  c00: u32,
  c10: u32,
  c01: u32,
  c11: u32,
  wx: f32,
  wy: f32,
};

fn faceAlphaBetaToDir(face: u32, alpha: f32, beta: f32) -> vec3<f32> {
  let u = tan(alpha);
  let v = tan(beta);
  var p = vec3<f32>(1.0, u, v);
  if (face == 1u) {
    p = vec3<f32>(-u, 1.0, v);
  } else if (face == 2u) {
    p = vec3<f32>(-1.0, -u, v);
  } else if (face == 3u) {
    p = vec3<f32>(u, -1.0, v);
  } else if (face == 4u) {
    p = vec3<f32>(-v, u, 1.0);
  } else if (face == 5u) {
    p = vec3<f32>(v, u, -1.0);
  }
  return normalize(p);
}

fn resolveFaceTap(face: u32, ix: i32, jy: i32, nU: u32) -> u32 {
  let nI = i32(nU);
  if (ix >= 0 && ix < nI && jy >= 0 && jy < nI) {
    return face * nU * nU + u32(jy) * nU + u32(ix);
  }
  // Exact cross-face lookup for seamless C0 bilinear filtering across all 12 cube edges & 8 corners
  let nF = f32(nU);
  let alpha = (((f32(ix) + 0.5) / nF) * 2.0 - 1.0) * 0.78539816;
  let beta = (((f32(jy) + 0.5) / nF) * 2.0 - 1.0) * 0.78539816;
  let dir = faceAlphaBetaToDir(face, alpha, beta);
  let nb = unitDirToFace(dir, nF);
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
  let i1 = i0 + 1;
  let j1 = j0 + 1;
  let wx = clamp(sx - f32(i0), 0.0, 1.0);
  let wy = clamp(sy - f32(j0), 0.0, 1.0);

  let c00 = resolveFaceTap(fs.face, i0, j0, nU);
  let c10 = resolveFaceTap(fs.face, i1, j0, nU);
  let c01 = resolveFaceTap(fs.face, i0, j1, nU);
  let c11 = resolveFaceTap(fs.face, i1, j1, nU);
  return BilinearCells(c00, c10, c01, c11, wx, wy);
}

fn bilerpF32(v00: f32, v10: f32, v01: f32, v11: f32, wx: f32, wy: f32) -> f32 {
  let a = mix(v00, v10, wx);
  let b = mix(v01, v11, wx);
  return mix(a, b, wy);
}

fn bilerpVec4(v00: vec4<f32>, v10: vec4<f32>, v01: vec4<f32>, v11: vec4<f32>, wx: f32, wy: f32) -> vec4<f32> {
  let a = mix(v00, v10, wx);
  let b = mix(v01, v11, wx);
  return mix(a, b, wy);
}

// =========================================================================
// Color Ramps
// =========================================================================
fn windColor(kt: f32) -> vec3<f32> {
  let t = clamp(kt / 52.0, 0.0, 1.0);
  let c0 = vec3<f32>(0.05, 0.11, 0.24); // calm 0 kt
  let c1 = vec3<f32>(0.07, 0.42, 0.62); // 10 kt
  let c2 = vec3<f32>(0.15, 0.72, 0.56); // 20 kt trades
  let c3 = vec3<f32>(0.92, 0.78, 0.18); // 32 kt strong
  let c4 = vec3<f32>(0.95, 0.30, 0.14); // 42 kt gale
  let c5 = vec3<f32>(0.88, 0.18, 0.76); // 52+ kt storm
  if (t < 0.20) { return mix(c0, c1, t / 0.20); }
  if (t < 0.42) { return mix(c1, c2, (t - 0.20) / 0.22); }
  if (t < 0.65) { return mix(c2, c3, (t - 0.42) / 0.23); }
  if (t < 0.84) { return mix(c3, c4, (t - 0.65) / 0.19); }
  return mix(c4, c5, (t - 0.84) / 0.16);
}

fn pressureColor(hpa: f32) -> vec3<f32> {
  // Diverging thermal-pressure scale:
  //   968 hPa (vivid red warm low) -> 1013 hPa (dark slate neutral) -> 1040 hPa (silver/frost-white cold high)
  let t = clamp((hpa - 968.0) / 72.0, 0.0, 1.0);
  let cDeepLow = vec3<f32>(1.00, 0.30, 0.20); //  968 hPa (deep cyclone low)
  let cLow     = vec3<f32>(0.80, 0.17, 0.16); //  986 hPa (strong low)
  let cTro     = vec3<f32>(0.48, 0.18, 0.19); // 1002 hPa (trough)
  let cMid     = vec3<f32>(0.17, 0.20, 0.25); // 1013 hPa (neutral sea level)
  let cRidge   = vec3<f32>(0.50, 0.58, 0.65); // 1022 hPa (cool silver ridge)
  let cHi      = vec3<f32>(0.77, 0.84, 0.89); // 1031 hPa (frost silver high)
  let cMax     = vec3<f32>(0.94, 0.97, 1.00); // 1040+ hPa (glacial white cold high)
  if (t < 0.250) { return mix(cDeepLow, cLow, t / 0.250); }
  if (t < 0.472) { return mix(cLow, cTro, (t - 0.250) / 0.222); }
  if (t < 0.625) { return mix(cTro, cMid, (t - 0.472) / 0.153); }
  if (t < 0.750) { return mix(cMid, cRidge, (t - 0.625) / 0.125); }
  if (t < 0.875) { return mix(cRidge, cHi, (t - 0.750) / 0.125); }
  return mix(cHi, cMax, (t - 0.875) / 0.125);
}

fn tempColor(tC: f32) -> vec3<f32> {
  let t = clamp((tC + 25.0) / 65.0, 0.0, 1.0);
  let c0 = vec3<f32>(0.16, 0.14, 0.58); // -25 C
  let c1 = vec3<f32>(0.18, 0.56, 0.90); // -8 C
  let c2 = vec3<f32>(0.76, 0.90, 0.96); // 0 C
  let c3 = vec3<f32>(0.20, 0.70, 0.40); // +14 C
  let c4 = vec3<f32>(0.96, 0.72, 0.16); // +26 C
  let c5 = vec3<f32>(0.86, 0.16, 0.14); // +40 C
  if (t < 0.24) { return mix(c0, c1, t / 0.24); }
  if (t < 0.40) { return mix(c1, c2, (t - 0.24) / 0.16); }
  if (t < 0.62) { return mix(c2, c3, (t - 0.40) / 0.22); }
  if (t < 0.82) { return mix(c3, c4, (t - 0.62) / 0.20); }
  return mix(c4, c5, (t - 0.82) / 0.18);
}

fn capeColor(cape: f32) -> vec3<f32> {
  // Perceptually monotonic thermal/Inferno-inspired scale (0 -> 4000+ J/kg)
  // Avoids clipping at 2200 J/kg and keeps luminance increasing cleanly with CAPE.
  let t = clamp(cape / 4000.0, 0.0, 1.0);
  let c0 = vec3<f32>(0.08, 0.11, 0.17); //    0 J/kg (stable)
  let c1 = vec3<f32>(0.13, 0.14, 0.38); //  200 J/kg (weak)
  let c2 = vec3<f32>(0.44, 0.13, 0.46); //  600 J/kg (marginal)
  let c3 = vec3<f32>(0.78, 0.20, 0.23); // 1200 J/kg (moderate)
  let c4 = vec3<f32>(0.96, 0.46, 0.10); // 2000 J/kg (strong)
  let c5 = vec3<f32>(1.00, 0.78, 0.18); // 3000 J/kg (very strong)
  let c6 = vec3<f32>(1.00, 0.96, 0.78); // 4000+ J/kg (extreme)
  if (t < 0.05) { return mix(c0, c1, t / 0.05); }
  if (t < 0.15) { return mix(c1, c2, (t - 0.05) / 0.10); }
  if (t < 0.30) { return mix(c2, c3, (t - 0.15) / 0.15); }
  if (t < 0.50) { return mix(c3, c4, (t - 0.30) / 0.20); }
  if (t < 0.75) { return mix(c4, c5, (t - 0.50) / 0.25); }
  return mix(c5, c6, (t - 0.75) / 0.25);
}

fn precipColor(mmDay: f32) -> vec3<f32> {
  let t = clamp(log(1.0 + mmDay) / log(46.0), 0.0, 1.0);
  let c0 = vec3<f32>(0.05, 0.10, 0.18);
  let c1 = vec3<f32>(0.08, 0.48, 0.78);
  let c2 = vec3<f32>(0.16, 0.82, 0.50);
  let c3 = vec3<f32>(0.96, 0.84, 0.16);
  let c4 = vec3<f32>(0.94, 0.20, 0.24);
  if (t < 0.25) { return mix(c0, c1, t / 0.25); }
  if (t < 0.52) { return mix(c1, c2, (t - 0.25) / 0.27); }
  if (t < 0.78) { return mix(c2, c3, (t - 0.52) / 0.26); }
  return mix(c3, c4, (t - 0.78) / 0.22);
}

// =========================================================================
// Planet Surface Vertex & Fragment Shaders
// =========================================================================
struct PlanetVSOut {
  @builtin(position) clipPos: vec4<f32>,
  @location(0) rHat: vec3<f32>,
};

@vertex
fn vsPlanet(@location(0) pos: vec3<f32>) -> PlanetVSOut {
  var out: PlanetVSOut;
  let rHat = normalize(pos);
  // Subtle visual terrain relief on continents
  let bc = lookupBilinear(rHat, gu.flags.x);
  let elev = bilerpF32(
    visualElev[bc.c00], visualElev[bc.c10], visualElev[bc.c01], visualElev[bc.c11],
    bc.wx, bc.wy,
  );
  let disp = 1.0 + max(0.0, elev) * 0.0000045;
  out.clipPos = gu.viewProj * vec4<f32>(rHat * disp, 1.0);
  out.rHat = rHat;
  return out;
}

@fragment
fn fsPlanet(in: PlanetVSOut) -> @location(0) vec4<f32> {
  let rHat = normalize(in.rHat);
  let nU = gu.flags.x;
  let vizMode = gu.flags.y;
  let mask = gu.flags.z;
  let showClouds = (mask & 1u) != 0u;
  let showIsobars = (mask & 2u) != 0u;
  let showDayNight = (mask & 4u) != 0u;
  let showGraticule = (mask & 8u) != 0u;
  let showPrecip = (mask & 16u) != 0u;
  let isPreview = (mask & 64u) != 0u;
  let windLevel = gu.flags.w;
  let windRampScale = gu.animParams.w;

  let bc = lookupBilinear(rHat, nU);
  let elev = bilerpF32(
    visualElev[bc.c00], visualElev[bc.c10], visualElev[bc.c01], visualElev[bc.c11],
    bc.wx, bc.wy,
  );
  let s2 = bilerpVec4(
    surfPool[bc.c00], surfPool[bc.c10], surfPool[bc.c01], surfPool[bc.c11],
    bc.wx, bc.wy,
  );
  let d0 = bilerpVec4(
    diag2d[bc.c00 * 4u + 0u], diag2d[bc.c10 * 4u + 0u],
    diag2d[bc.c01 * 4u + 0u], diag2d[bc.c11 * 4u + 0u],
    bc.wx, bc.wy,
  );
  let d1 = bilerpVec4(
    diag2d[bc.c00 * 4u + 1u], diag2d[bc.c10 * 4u + 1u],
    diag2d[bc.c01 * 4u + 1u], diag2d[bc.c11 * 4u + 1u],
    bc.wx, bc.wy,
  );
  let d2 = bilerpVec4(
    diag2d[bc.c00 * 4u + 2u], diag2d[bc.c10 * 4u + 2u],
    diag2d[bc.c01 * 4u + 2u], diag2d[bc.c11 * 4u + 2u],
    bc.wx, bc.wy,
  );

  let wind10Kt = length(d0.xyz) * 1.943844;
  let mslpHpa = d0.w * 0.01;
  let cape = d1.x;
  let stormIdx = d1.z;
  let precipMmDay = d1.w;
  let cloudFrac = d2.x;
  let tSfcC = s2.y - 273.15;
  let soilWet = clamp(s2.z / 120.0, 0.0, 1.0);

  let isLand = smoothstep(-20.0, 28.0, elev);
  let absLat = abs(asin(clamp(rHat.z, -1.0, 1.0)));

  // High-contrast deep cobalt ocean + coastal shelf bathymetry
  let depthT = clamp(-elev / 4200.0, 0.0, 1.0);
  var oceanCol = mix(vec3<f32>(0.05, 0.27, 0.56), vec3<f32>(0.015, 0.095, 0.29), depthT);
  let shelf = smoothstep(-950.0, -15.0, elev) * (1.0 - isLand);
  oceanCol = mix(oceanCol, vec3<f32>(0.09, 0.44, 0.66), shelf * 0.52);
  // Polar sea ice
  let iceMix = smoothstep(271.5, 267.5, s2.y) * (1.0 - isLand);
  oceanCol = mix(oceanCol, vec3<f32>(0.84, 0.91, 0.97), iceMix * 0.90);

  // Vivid high-contrast land biomes driven live by NWP soil moisture, temperature & relief
  let lushCol = vec3<f32>(0.24, 0.50, 0.22);
  let desertCol = vec3<f32>(0.78, 0.66, 0.44);
  let alpineCol = vec3<f32>(0.56, 0.50, 0.44);
  let snowCol = vec3<f32>(0.95, 0.97, 1.0);
  var landCol = mix(desertCol, lushCol, smoothstep(0.14, 0.70, soilWet));
  landCol = mix(landCol, alpineCol, smoothstep(1050.0, 2550.0, elev));
  let snowMix = clamp(smoothstep(271.5, 264.5, s2.y) + smoothstep(2750.0, 3450.0, elev) * 0.85, 0.0, 1.0);
  landCol = mix(landCol, snowCol, snowMix);
  // Subtle topographic relief hillshading on continents
  let reliefShade = clamp(1.0 + (dpdx(elev) - dpdy(elev)) * 0.00045, 0.80, 1.22);
  landCol = landCol * reliefShade;

  let naturalCol = mix(oceanCol, landCol, isLand);

  // Select overlay color
  var baseCol = naturalCol;
  if (vizMode == 1u) {
    // Wind Speed at selected altitude level (0 = 10 m surface, 1..12 = model layer k = 12 - windLevel)
    var windKt = wind10Kt;
    if (windLevel > 0u && !isPreview) {
      let k = min(11u, 12u - windLevel);
      let v00 = statePool[(bc.c00 * 12u + k) * 2u].xyz;
      let v10 = statePool[(bc.c10 * 12u + k) * 2u].xyz;
      let v01 = statePool[(bc.c01 * 12u + k) * 2u].xyz;
      let v11 = statePool[(bc.c11 * 12u + k) * 2u].xyz;
      let vLvl = mix(mix(v00, v10, bc.wx), mix(v01, v11, bc.wx), bc.wy);
      windKt = length(vLvl) * 1.943844;
    }
    let wc = windColor(windKt * windRampScale);
    baseCol = mix(wc * 0.94, mix(landCol, wc, 0.62) * 1.08, isLand);
  } else if (vizMode == 2u) {
    // MSLP & Pressure Systems (subtle terrain relief tint on land without washing out red lows / silver highs)
    let pc = pressureColor(mslpHpa);
    let landPc = pc * (0.90 + 0.12 * reliefShade);
    baseCol = mix(pc * 0.94, mix(landCol * 0.85, landPc, 0.82), isLand);
  } else if (vizMode == 3u) {
    // CAPE & Thunderstorms — continuous CAPE shading (0..4000+ J/kg) + subtle 1000 J/kg contours.
    // Active storm contours (stormIdx) are rendered cleanly after lighting so they never
    // desaturate the CAPE ramp into grey or darken at night.
    let luma = dot(naturalCol, vec3<f32>(0.299, 0.587, 0.114));
    let mapBase = mix(vec3<f32>(luma), naturalCol, 0.38) * mix(0.42, 0.56, isLand);
    let cc = capeColor(cape);
    let capeAlpha = smoothstep(40.0, 280.0, cape) * 0.92;
    baseCol = mix(mapBase, cc, capeAlpha);

    // Subtle quantitative 1000 J/kg CAPE iso-contours (1000, 2000, 3000, 4000+ J/kg)
    let scaledCape = cape / 1000.0;
    let distCape = abs(fract(scaledCape + 0.5) - 0.5);
    let fwCape = max(0.002, fwidth(scaledCape));
    let capeLine = (1.0 - smoothstep(fwCape * 0.55, fwCape * 1.45, distCape)) * smoothstep(820.0, 960.0, cape);
    baseCol = mix(baseCol, vec3<f32>(0.05, 0.03, 0.09), capeLine * 0.34);
  } else if (vizMode == 4u) {
    // Surface Temperature (SST & Land Diurnal Wave)
    baseCol = mix(tempColor(tSfcC) * 0.94, tempColor(tSfcC) * 1.06, isLand);
  }

  // Crisp coastline delineation (both in Composite and on data overlays)
  let fwElev = max(14.0, fwidth(elev));
  let coastLine = 1.0 - smoothstep(0.0, fwElev * 1.45, abs(elev));
  let coastHalo = 1.0 - smoothstep(fwElev * 1.1, fwElev * 2.8, abs(elev));
  if (vizMode == 0u) {
    baseCol = mix(baseCol, vec3<f32>(0.90, 0.86, 0.72), coastLine * 0.45);
  } else {
    baseCol = mix(baseCol, vec3<f32>(0.02, 0.04, 0.08), coastHalo * 0.55);
    baseCol = mix(baseCol, vec3<f32>(0.98, 0.99, 1.0), coastLine * 0.85);
  }

  // Day/night solar lighting & subtle twilight terminator
  let sunDot = dot(rHat, gu.sunDir.xyz);
  let viewDir = normalize(gu.eyePos.xyz - rHat);
  if (showDayNight) {
    let dayFactor = smoothstep(-0.14, 0.22, sunDot);
    // Keep water vs. land clearly readable even on the night hemisphere
    let nightAmbient = mix(0.28, 0.42, isLand);
    let shade = mix(nightAmbient, 1.10, dayFactor);
    baseCol = baseCol * shade;
    // Warm twilight glow right along terminator
    let twilight = exp(-pow((sunDot + 0.02) / 0.09, 2.0));
    baseCol = baseCol + vec3<f32>(0.14, 0.06, 0.03) * twilight * (1.0 - 0.5 * isLand);
    // Ocean specular glint on sunlit water in Composite mode
    if (vizMode == 0u && isLand < 0.5 && sunDot > 0.0) {
      let halfV = normalize(gu.sunDir.xyz + viewDir);
      let spec = pow(max(0.0, dot(rHat, halfV)), 42.0) * (1.0 - iceMix) * (1.0 - cloudFrac * 0.8);
      baseCol = baseCol + vec3<f32>(0.55, 0.62, 0.72) * spec * 0.45;
    }
  } else {
    // Gentle camera headlight shading so 3D sphere depth reads cleanly
    let headLight = 0.72 + 0.34 * max(0.0, dot(rHat, viewDir));
    baseCol = baseCol * headLight;
  }

  // Cloud layer — perceptually graded from faint translucent wisps (10-35% partly cloudy)
  // through broken decks (40-70% mostly cloudy) to dense bright storm overcast (75-100%).
  if (showClouds && (vizMode == 0u || vizMode == 1u)) {
    let cNorm = clamp((cloudFrac - 0.03) / 0.97, 0.0, 1.0);
    let cCurve = 0.50 * cNorm + 0.50 * cNorm * cNorm;
    let thickBoost = smoothstep(1.0, 18.0, precipMmDay);

    let cloudShade = select(0.95, mix(0.30, 1.00, smoothstep(-0.15, 0.28, sunDot)), showDayNight);
    // Thin partly-cloudy veils read as cool translucent sky-mist; thick overcast & rain shields read bright white
    let thinCol = vec3<f32>(0.78, 0.88, 0.98);
    let thickCol = vec3<f32>(0.98, 0.99, 1.00);
    let cTint = mix(thinCol, thickCol, clamp(cNorm * 0.78 + thickBoost * 0.35, 0.0, 1.0));
    let cCol = cTint * cloudShade;

    let alphaFull = clamp(cCurve * 0.85 + thickBoost * cNorm * 0.10, 0.0, 0.94);
    let alpha = select(alphaFull * 0.46, alphaFull, vizMode == 0u);
    baseCol = mix(baseCol, cCol, alpha);
  }

  // Active thunderstorm boundaries in CAPE & Storms mode (strictly physical stormIdx, no synthetic wave)
  if (vizMode == 3u) {
    let fwS = max(0.006, fwidth(stormIdx));

    // Tier 1: Active Thunderstorm Zone (stormIdx >= 35%) — electric cyan contour + subtle inward rim
    let px35 = (stormIdx - 0.35) / fwS;
    let casing35 = smoothstep(-2.6, -1.0, px35) * (1.0 - smoothstep(-0.2, 0.7, px35));
    let line35 = 1.0 - smoothstep(0.45, 1.35, abs(px35));
    let rim35 = smoothstep(0.0, 0.8, px35) * (1.0 - smoothstep(0.8, 5.2, px35));
    baseCol = mix(baseCol, vec3<f32>(0.02, 0.05, 0.10), casing35 * 0.55);
    baseCol = mix(baseCol, vec3<f32>(0.08, 0.84, 0.98), rim35 * 0.22);
    baseCol = mix(baseCol, vec3<f32>(0.10, 0.88, 1.00), line35 * 0.92);

    // Tier 2: Severe Thunderstorm Core (stormIdx >= 65%) — bold bright cyan contour + dark halo
    let px65 = (stormIdx - 0.65) / fwS;
    let casing65 = 1.0 - smoothstep(1.0, 2.5, abs(px65));
    let line65 = 1.0 - smoothstep(0.55, 1.45, abs(px65));
    let rim65 = smoothstep(0.0, 0.9, px65) * (1.0 - smoothstep(0.9, 4.2, px65));
    baseCol = mix(baseCol, vec3<f32>(0.02, 0.06, 0.12), casing65 * 0.62);
    baseCol = mix(baseCol, vec3<f32>(0.42, 0.98, 1.00), rim65 * 0.26);
    baseCol = mix(baseCol, vec3<f32>(0.50, 0.99, 1.00), line65 * 0.96);
  }

  // Radar-style Precipitation overlay in Composite mode (Blue -> Green -> Yellow -> Red rain rates)
  if (showPrecip && vizMode == 0u && precipMmDay > 0.35) {
    let pc = precipColor(precipMmDay);
    let pAlpha = smoothstep(0.35, 4.5, precipMmDay) * 0.80;
    baseCol = mix(baseCol, pc, pAlpha);
  }

  // Screen-space anti-aliased 4 hPa MSLP isobar contours
  if (showIsobars || vizMode == 2u) {
    let spacing = 4.0;
    let scaled = mslpHpa / spacing;
    let distLine = abs(fract(scaled + 0.5) - 0.5);
    let fwP = max(0.002, fwidth(scaled));
    let lineMask = 1.0 - smoothstep(fwP * 0.55, fwP * 1.45, distLine);
    // Highlight 1000 hPa and 1012 hPa slightly brighter
    let isMajor = 1.0 - smoothstep(0.0, 0.15, abs(fract(mslpHpa / 12.0 + 0.5) - 0.5));
    let isoAlpha = select(0.38, 0.80, vizMode == 2u) * (0.75 + 0.25 * isMajor);
    let lightIso = select(vec3<f32>(0.90, 0.95, 1.0), vec3<f32>(1.0, 0.98, 0.82), isMajor > 0.5);
    var isoCol = lightIso;
    if (vizMode == 2u) {
      // Switch to crisp dark charcoal-navy ink over bright silver/white high-pressure ridges (>= 1020 hPa)
      // Midpoint at 1018 hPa sits cleanly between the 1016 and 1020 hPa contour lines.
      let darkIso = select(vec3<f32>(0.10, 0.15, 0.24), vec3<f32>(0.03, 0.06, 0.12), isMajor > 0.5);
      isoCol = mix(lightIso, darkIso, smoothstep(1017.0, 1019.0, mslpHpa));
    }
    baseCol = mix(baseCol, isoCol, lineMask * isoAlpha);
  }

  // Latitude / Longitude graticule + Equator + Tropics (+-axial tilt)
  if (showGraticule) {
    let latDeg = asin(clamp(rHat.z, -1.0, 1.0)) * 57.29578;
    let lonDeg = atan2(rHat.y, rHat.x) * 57.29578;
    let tiltDeg = gu.animParams.z * 57.29578;

    let fwLat = max(0.08, fwidth(latDeg));
    let fwLon = max(0.08, fwidth(lonDeg));

    // Equator (gold-tinted crisp line)
    let eqLine = 1.0 - smoothstep(fwLat * 0.6, fwLat * 1.6, abs(latDeg));
    baseCol = mix(baseCol, vec3<f32>(1.0, 0.82, 0.35), eqLine * 0.55);

    // Tropics (+-axialTiltDeg, dashed amber)
    let dash = step(0.45, fract(lonDeg / 10.0));
    let tropLine = (1.0 - smoothstep(fwLat * 0.5, fwLat * 1.4, abs(abs(latDeg) - tiltDeg))) * dash;
    baseCol = mix(baseCol, vec3<f32>(1.0, 0.62, 0.28), tropLine * 0.48);

    // 30 deg / 60 deg parallels & 30 deg meridians
    let latGrid = 1.0 - smoothstep(fwLat * 0.5, fwLat * 1.3, abs(fract(latDeg / 30.0 + 0.5) - 0.5) * 30.0);
    let lonGrid = 1.0 - smoothstep(fwLon * 0.5, fwLon * 1.3, abs(fract(lonDeg / 30.0 + 0.5) - 0.5) * 30.0);
    let poleFade = smoothstep(82.0, 68.0, abs(latDeg));
    let gridAlpha = max(latGrid, lonGrid * poleFade) * 0.22;
    baseCol = mix(baseCol, vec3<f32>(0.75, 0.86, 0.96), gridAlpha);
  }

  // Subsolar point golden ring marker (tracks season & 24h rotation; hidden in landmass preview)
  if (!isPreview) {
    let sunAng = acos(clamp(sunDot, -1.0, 1.0));
    let sunRing = exp(-pow((sunAng - 0.028) / 0.006, 2.0)) + 0.6 * exp(-pow(sunAng / 0.011, 2.0));
    baseCol = mix(baseCol, vec3<f32>(1.0, 0.90, 0.35), clamp(sunRing * 0.85, 0.0, 0.9));
  }

  // Clicked Weather Probe cyan target ring
  if (gu.probeDir.w > 0.5) {
    let pAng = acos(clamp(dot(rHat, normalize(gu.probeDir.xyz)), -1.0, 1.0));
    let pRing = exp(-pow((pAng - 0.026) / 0.005, 2.0)) + exp(-pow(pAng / 0.009, 2.0));
    baseCol = mix(baseCol, vec3<f32>(0.22, 0.96, 1.0), clamp(pRing * 0.95, 0.0, 0.98));
  }

  // Atmospheric Rayleigh limb Fresnel halo
  let fresnel = pow(1.0 - max(0.0, dot(rHat, viewDir)), 3.5);
  let atmoCol = vec3<f32>(0.30, 0.62, 1.0);
  let atmoDay = select(1.0, smoothstep(-0.35, 0.45, sunDot) * 0.85 + 0.15, showDayNight);
  baseCol = baseCol + atmoCol * fresnel * 0.48 * atmoDay;

  // Suppress unused variable warning for absLat if optimized out
  let _keep = absLat * 0.0;
  return vec4<f32>(baseCol + vec3<f32>(_keep), 1.0);
}

// =========================================================================
// Wind Streamline Line-List Render Shaders (read-only storage in vertex stage!)
// Renders 4 curved tangent segments (5 trail points) per wind particle.
// =========================================================================
const STREAM_SEGS: u32 = 4u;
const STREAM_PTS: u32 = 5u;

@group(1) @binding(0) var<storage, read> particleCurr: array<vec4<f32>>;
@group(1) @binding(1) var<storage, read> particleTrail: array<vec4<f32>>;

struct StreamVSOut {
  @builtin(position) clipPos: vec4<f32>,
  @location(0) color: vec4<f32>,
};

@vertex
fn vsWindStream(@builtin(vertex_index) vIdx: u32) -> StreamVSOut {
  let vertsPerParticle = STREAM_SEGS * 2u;
  let pIdx = vIdx / vertsPerParticle;
  let rem = vIdx - pIdx * vertsPerParticle;
  let seg = rem / 2u;
  let isFront = (rem & 1u) == 1u;
  let ptIdx = seg + select(1u, 0u, isFront);

  let curr = particleCurr[pIdx];
  let pt = particleTrail[pIdx * STREAM_PTS + ptIdx];
  let dir = pt.xyz;
  let age = curr.w;
  let speedKt = pt.w;

  // Lift streamlines slightly above planet relief
  let worldPos = normalize(dir) * 1.012;
  let lifeFade = sin(clamp(age, 0.0, 1.0) * 3.14159265);
  let speedFade = smoothstep(0.5, 4.5, speedKt);
  let fracHead = 1.0 - f32(ptIdx) / f32(STREAM_SEGS);
  let tailFade = 0.08 + 0.92 * fracHead * fracHead;

  // Crisp luminous streamline colors (white-cyan trades -> bright gold/magenta gales & jet cores)
  let scaledKt = speedKt * gu.animParams.w;
  var col = mix(vec3<f32>(0.76, 0.94, 1.0), vec3<f32>(1.0, 0.96, 0.52), smoothstep(12.0, 26.0, scaledKt));
  col = mix(col, vec3<f32>(1.0, 0.38, 0.78), smoothstep(26.0, 42.0, scaledKt));

  var out: StreamVSOut;
  out.clipPos = gu.viewProj * vec4<f32>(worldPos, 1.0);
  out.color = vec4<f32>(col, lifeFade * speedFade * tailFade * 0.95);
  return out;
}

@fragment
fn fsWindStream(in: StreamVSOut) -> @location(0) vec4<f32> {
  if (in.color.a < 0.02) {
    discard;
  }
  return in.color;
}
