# Build WindSim C++17 + Google Highway 12-Level Global NWP Weather Engine to WebAssembly SIMD128:
#   1. public/wasm/windsim_weather_st.{mjs,wasm}  (universal single-threaded WASM SIMD128, growable heap)
#   2. public/wasm/windsim_weather_mt.{mjs,wasm}  (multi-threaded 4-worker pthreads WASM SIMD128, fixed 256 MB SAB)
#
# Usage (from repository root in Windows PowerShell 5.1):
#   powershell -ExecutionPolicy Bypass -File scripts\build-weather-wasm.ps1

$ErrorActionPreference = "Stop"
$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$Emsdk = Join-Path $RepoRoot "third_party\emsdk"
$Empp = Join-Path $Emsdk "upstream\emscripten\em++.exe"
$Hwy = Join-Path $RepoRoot "third_party\highway"

if (-not (Test-Path $Empp)) {
    throw "Emscripten not found at $Empp. Install emsdk in third_party/emsdk first."
}
if (-not (Test-Path $Hwy)) {
    throw "Google Highway not found at $Hwy. Clone v1.2.0 into third_party/highway first."
}

$env:EMSDK = $Emsdk
$env:PATH = "$Emsdk;$Emsdk\upstream\emscripten;$Emsdk\node\24.19.0_64bit;$Emsdk\python\3.13.3_64bit;$env:PATH"

$OutDir = Join-Path $RepoRoot "public\wasm"
New-Item -ItemType Directory -Force $OutDir | Out-Null

$Sources = @(
    "native/weather/cubed_sphere.cpp",
    "native/weather/nwp_dynamics.cpp",
    "native/weather/nwp_physics.cpp",
    "native/weather/planet_generator.cpp",
    "native/weather/nwp_solver.cpp",
    "native/weather/nwp_io.cpp",
    "native/weather/weather_feed.cpp",
    "native/bindings/wasm_weather_api.cpp",
    "third_party/highway/hwy/abort.cc"
)

$ExportedFuncs = @(
    "_ws_nwp_alloc",
    "_ws_nwp_free",
    "_ws_nwp_set_num_threads",
    "_ws_nwp_get_num_threads",
    "_ws_nwp_get_ready_workers",
    "_ws_nwp_get_target_name",
    "_ws_nwp_is_multithreaded",
    "_ws_nwp_create",
    "_ws_nwp_destroy",
    "_ws_nwp_get_params_buf",
    "_ws_nwp_get_summary_buf",
    "_ws_nwp_get_geo_buf",
    "_ws_nwp_get_sample_buf",
    "_ws_nwp_build_grid",
    "_ws_nwp_update_params",
    "_ws_nwp_generate_planet",
    "_ws_nwp_import_surface",
    "_ws_nwp_init_realistic_climate",
    "_ws_nwp_init_isothermal_rest",
    "_ws_nwp_init_williamson2",
    "_ws_nwp_import_state_aos",
    "_ws_nwp_step_many",
    "_ws_nwp_pack_render_2d",
    "_ws_nwp_pack_render_3d",
    "_ws_nwp_pack_cell_geom",
    "_ws_nwp_get_surf2d_ptr",
    "_ws_nwp_get_diag2d_ptr",
    "_ws_nwp_get_state3d_ptr",
    "_ws_nwp_get_cell_geom_ptr",
    "_ws_nwp_get_visual_elev_ptr",
    "_ws_nwp_get_elev_ptr",
    "_ws_nwp_get_land_frac_ptr",
    "_ws_nwp_get_ocean_mix_ptr",
    "_ws_nwp_compute_summary",
    "_ws_nwp_get_sim_time",
    "_ws_nwp_get_step_count",
    "_ws_nwp_get_dt_dyn",
    "_ws_nwp_get_nu4",
    "_ws_nwp_serialize_checkpoint",
    "_ws_nwp_deserialize_checkpoint",
    "_ws_nwp_extract_local_stencil",
    "_ws_nwp_export_owner_slab",
    "_ws_nwp_get_io_buf_ptr",
    "_ws_nwp_sample_weather"
) -join ","

$CommonFlags = @(
    "-O3",
    "-std=c++17",
    "-msimd128",
    "-fno-exceptions",
    "-fno-rtti",
    "-DHWY_COMPILE_ONLY_STATIC",
    "-Inative",
    "-Ithird_party/highway",
    "-sMODULARIZE=1",
    "-sEXPORT_ES6=1",
    "-sEXPORTED_FUNCTIONS=[$ExportedFuncs]",
    "-sEXPORTED_RUNTIME_METHODS=[UTF8ToString,wasmMemory]",
    "-sENVIRONMENT=web,worker,node",
    "-sSTACK_SIZE=131072"
)

Push-Location $RepoRoot
try {
    Write-Host "[1/2] Building Single-Threaded Weather WASM SIMD128 (public/wasm/windsim_weather_st.mjs)..."
    & $Empp @CommonFlags "-DWINDSIM_SINGLE_THREAD" "-sALLOW_MEMORY_GROWTH=1" "-sINITIAL_MEMORY=67108864" "-sMAXIMUM_MEMORY=536870912" @Sources "-o" "public/wasm/windsim_weather_st.mjs"
    if ($LASTEXITCODE -ne 0) { throw "ST Weather WASM build failed with exit code $LASTEXITCODE" }

    Write-Host "[2/2] Building Multi-Threaded Pthreads Weather WASM SIMD128 (public/wasm/windsim_weather_mt.mjs, fixed 256 MB SAB)..."
    & $Empp @CommonFlags "-pthread" "-sALLOW_MEMORY_GROWTH=0" "-sINITIAL_MEMORY=268435456" "-sPTHREAD_POOL_SIZE=3" "-sPTHREAD_POOL_SIZE_STRICT=0" @Sources "-o" "public/wasm/windsim_weather_mt.mjs"
    if ($LASTEXITCODE -ne 0) { throw "MT Weather WASM build failed with exit code $LASTEXITCODE" }

    Write-Host ""
    Get-ChildItem $OutDir "windsim_weather*" | Format-Table Name, Length -AutoSize
    Write-Host "Weather WASM builds completed successfully!"
} finally {
    Pop-Location
}
