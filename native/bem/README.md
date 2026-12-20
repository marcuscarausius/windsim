# Native C++ 3D Hull BEM Prototypes & Benchmarks

> **Note:** The full production 5-solver C++17 + Google Highway (`hwy`) library now lives in `native/core/`, `native/solvers/`, `native/bindings/wasm_api.cpp`, and `native/CMakeLists.txt` (built to dual ST + 4T Pthreads WASM SIMD128 via `npm run build:wasm` and benchmarked via `npm run bench:wasm`; see [NATIVE_PHYSICS_PLAN.md](../../NATIVE_PHYSICS_PLAN.md)).

This directory houses the original standalone native C++ SIMD prototypes for WindSim's 3D Morino Source–Doublet Panel Method (BEM), validating single-core and multi-core CPU performance against the TypeScript reference solver (`src/physics/panelHydroCpu.ts`).

## 1. Export Exact Vessel BEM Datasets

From the repository root:

```powershell
npm run bench:export-bem
```

This writes `native/bem/data/bem_{cutter,frigate,sloop,catamaran}.bin` (gitignored) containing exact active submerged panels, Kutta trailing edges, warm-start potentials, and TypeScript reference `phi` solutions.

## 2. Hardcoded AVX2 / AVX-512 Baseline (`bench_bem_avx.cpp`)

Using Visual Studio 2022 (`cl.exe` x64):

```powershell
New-Item -ItemType Directory -Force native\bem\build | Out-Null
cmd /c "call `"C:\Program Files\Microsoft Visual Studio\2022\Community\VC\Auxiliary\Build\vcvars64.bat`" >nul && cl.exe /nologo /O2 /arch:AVX2 /openmp /EHsc native\bem\bench_bem_avx.cpp /Fe:native\bem\build\bench_bem_avx2.exe /Fo:native\bem\build\ && native\bem\build\bench_bem_avx2.exe"
```

Replace `/arch:AVX2` with `/arch:AVX512` to also run the 16-wide AVX-512 kernels.

## 3. Portable Google Highway SIMD (`bench_bem_hwy.cpp`)

`bench_bem_hwy.cpp` contains **zero x86-specific intrinsics** and compiles the same source across x86 AVX2 (`8-wide`), x86 AVX-512 (`16-wide`), ARM64 NEON (`4-wide`), and WebAssembly SIMD128 (`4-wide`).

First fetch Google Highway v1.2.0 into the gitignored `third_party/highway` folder:

```powershell
git clone --depth 1 --branch 1.2.0 https://github.com/google/highway.git third_party/highway
```

### Build & Run on Windows MSVC (AVX2 and AVX-512)

```powershell
# AVX2 (8-wide)
cmd /c "call `"C:\Program Files\Microsoft Visual Studio\2022\Community\VC\Auxiliary\Build\vcvars64.bat`" >nul && cl.exe /nologo /O2 /std:c++17 /arch:AVX2 /openmp /EHsc /Ithird_party\highway /DHWY_COMPILE_ONLY_STATIC native\bem\bench_bem_hwy.cpp third_party\highway\hwy\abort.cc /Fe:native\bem\build\bench_bem_hwy_avx2.exe /Fo:native\bem\build\ && native\bem\build\bench_bem_hwy_avx2.exe"

# AVX-512 / AVX3 (16-wide; /DHWY_BROKEN_TARGETS=0 overrides Highway's legacy MSVC 2019 AVX3 guard)
cmd /c "call `"C:\Program Files\Microsoft Visual Studio\2022\Community\VC\Auxiliary\Build\vcvars64.bat`" >nul && cl.exe /nologo /O2 /std:c++17 /arch:AVX512 /openmp /EHsc /Ithird_party\highway /DHWY_COMPILE_ONLY_STATIC /DHWY_BROKEN_TARGETS=0 native\bem\bench_bem_hwy.cpp third_party\highway\hwy\abort.cc /Fe:native\bem\build\bench_bem_hwy_avx3.exe /Fo:native\bem\build\ && native\bem\build\bench_bem_hwy_avx3.exe"
```

### Build on Linux (Clang/GCC) or WebAssembly (Emscripten)

```bash
# Linux x86-64 (AVX2 or native AVX-512)
clang++ -O3 -std=c++17 -march=native -fopenmp -Ithird_party/highway -DHWY_COMPILE_ONLY_STATIC \
  native/bem/bench_bem_hwy.cpp third_party/highway/hwy/abort.cc -o native/bem/build/bench_bem_hwy

# Browser / Node WebAssembly SIMD128 (4-wide)
em++ -O3 -std=c++17 -msimd128 -Ithird_party/highway -DHWY_COMPILE_ONLY_STATIC \
  native/bem/bench_bem_hwy.cpp third_party/highway/hwy/abort.cc -o native/bem/build/bench_bem_hwy.mjs
```
