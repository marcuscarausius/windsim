# Native C++ 3D Hull BEM Prototypes & Benchmarks

This directory houses the native C++ SIMD prototypes for WindSim's 3D Morino Source–Doublet Panel Method (BEM), validating single-core and multi-core CPU performance against the TypeScript reference solver (`src/physics/panelHydroCpu.ts`).

## 1. Export Exact Vessel BEM Datasets

From the repository root:

```powershell
npm run bench:export-bem
```

This writes `native/bem/data/bem_{cutter,frigate,sloop,catamaran}.bin` (gitignored) containing exact active submerged panels, Kutta trailing edges, warm-start potentials, and TypeScript reference `phi` solutions.

## 2. Build & Run Hardcoded AVX2 / AVX-512 Baseline (`bench_bem_avx.cpp`)

Using Visual Studio 2022 (`cl.exe` x64):

```powershell
cmd /c "call `"C:\Program Files\Microsoft Visual Studio\2022\Community\VC\Auxiliary\Build\vcvars64.bat`" >nul && cl.exe /nologo /O2 /arch:AVX2 /openmp /EHsc native\bem\bench_bem_avx.cpp /Fe:native\bem\build\bench_bem_avx2.exe /Fo:native\bem\build\bench_bem_avx2.obj && native\bem\build\bench_bem_avx2.exe"
```

Replace `/arch:AVX2` with `/arch:AVX512` to also run the 16-wide AVX-512 kernels.
