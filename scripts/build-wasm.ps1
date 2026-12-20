# Build WindSim C++17 + Google Highway physics engine to WebAssembly SIMD128:
#   1. public/wasm/windsim_physics_st.{mjs,wasm}  (universal single-threaded WASM SIMD128)
#   2. public/wasm/windsim_physics_mt.{mjs,wasm}  (multi-threaded 4-worker pthreads WASM SIMD128)
#
# Usage (from repository root in Windows PowerShell 5.1):
#   powershell -ExecutionPolicy Bypass -File scripts\build-wasm.ps1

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
    "native/solvers/panel_hydro.cpp",
    "native/solvers/aero_vlm.cpp",
    "native/solvers/sail_cloth.cpp",
    "native/solvers/kelvin_wake.cpp",
    "native/solvers/hydrostatics.cpp",
    "native/bindings/wasm_api.cpp",
    "third_party/highway/hwy/abort.cc"
)

$ExportedFuncs = @(
    "_ws_alloc",
    "_ws_free",
    "_ws_set_num_threads",
    "_ws_get_num_threads",
    "_ws_get_ready_workers",
    "_ws_get_target_name",
    "_ws_is_multithreaded",
    "_ws_create_vessel",
    "_ws_destroy_vessel",
    "_ws_reset_vessel",
    "_ws_reset_panel",
    "_ws_reset_aero",
    "_ws_reset_free_wake",
    "_ws_reset_wake",
    "_ws_get_state_buf",
    "_ws_get_sea_buf",
    "_ws_get_result_buf",
    "_ws_set_hull_mesh",
    "_ws_update_hull_positions",
    "_ws_set_wake_config",
    "_ws_set_sail_vlm_topology",
    "_ws_update_sail_positions",
    "_ws_set_cloth_topology",
    "_ws_sync_cloth_state",
    "_ws_solve_panel_hydro",
    "_ws_get_panel_tri_cp_ptr",
    "_ws_get_kutta_edges_ptr",
    "_ws_solve_aero_vlm",
    "_ws_get_aero_panel_cp_ptr",
    "_ws_get_aero_panel_forces_ptr",
    "_ws_get_aero_gammas_ptr",
    "_ws_get_wake_ribbons_ptr",
    "_ws_get_wake_ribbons_floats_len",
    "_ws_step_sail_cloth",
    "_ws_get_cloth_pos_ptr",
    "_ws_get_cloth_norm_ptr",
    "_ws_get_cloth_vel_ptr",
    "_ws_step_kelvin_wake",
    "_ws_get_wake_eta_packed_ptr",
    "_ws_get_wake_eta_surface_ptr",
    "_ws_get_wake_eta_band_ptr",
    "_ws_compute_hydrostatics",
    "_ws_get_hydro_tri_metrics_ptr",
    "_ws_step_rigid_body_stabilized"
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
    "-sENVIRONMENT=web,worker,node"
)

Push-Location $RepoRoot
try {
    Write-Host "[1/2] Building Single-Threaded WASM SIMD128 (public/wasm/windsim_physics_st.mjs)..."
    & $Empp @CommonFlags "-DWINDSIM_SINGLE_THREAD" "-sALLOW_MEMORY_GROWTH=1" "-sINITIAL_MEMORY=33554432" "-sMAXIMUM_MEMORY=536870912" @Sources "-o" "public/wasm/windsim_physics_st.mjs"
    if ($LASTEXITCODE -ne 0) { throw "ST WASM build failed with exit code $LASTEXITCODE" }

    Write-Host "[2/2] Building Multi-Threaded Pthreads WASM SIMD128 (public/wasm/windsim_physics_mt.mjs)..."
    & $Empp @CommonFlags "-pthread" "-sALLOW_MEMORY_GROWTH=0" "-sINITIAL_MEMORY=134217728" "-sPTHREAD_POOL_SIZE=3" "-sPTHREAD_POOL_SIZE_STRICT=0" @Sources "-o" "public/wasm/windsim_physics_mt.mjs"
    if ($LASTEXITCODE -ne 0) { throw "MT WASM build failed with exit code $LASTEXITCODE" }

    Write-Host ""
    Get-ChildItem $OutDir | Format-Table Name, Length -AutoSize
    Write-Host "WASM builds completed successfully!"
} finally {
    Pop-Location
}
