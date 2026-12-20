cmake_minimum_required(VERSION 3.16)
project(windsim_native LANGUAGES CXX)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_CXX_EXTENSIONS OFF)

set(HWY_ROOT "${CMAKE_CURRENT_SOURCE_DIR}/../third_party/highway" CACHE PATH "Path to Google Highway")

set(WINDSIM_SOLVER_SOURCES
    solvers/panel_hydro.cpp
    solvers/aero_vlm.cpp
    solvers/sail_cloth.cpp
    solvers/kelvin_wake.cpp
    solvers/hydrostatics.cpp
    bindings/wasm_api.cpp
)

set(HWY_SOURCES
    "${HWY_ROOT}/hwy/abort.cc"
)
if (NOT EMSCRIPTEN)
    list(APPEND HWY_SOURCES
        "${HWY_ROOT}/hwy/per_target.cc"
        "${HWY_ROOT}/hwy/targets.cc"
    )
endif()

add_library(windsim_physics STATIC ${WINDSIM_SOLVER_SOURCES} ${HWY_SOURCES})
target_include_directories(windsim_physics PUBLIC
    "${CMAKE_CURRENT_SOURCE_DIR}"
    "${HWY_ROOT}"
)

if (EMSCRIPTEN)
    option(WINDSIM_WASM_PTHREADS "Enable Emscripten pthreads worker pool" OFF)
    target_compile_definitions(windsim_physics PUBLIC HWY_COMPILE_ONLY_STATIC)
    target_compile_options(windsim_physics PUBLIC -O3 -msimd128)
    if (WINDSIM_WASM_PTHREADS)
        target_compile_options(windsim_physics PUBLIC -pthread)
    else()
        target_compile_definitions(windsim_physics PUBLIC WINDSIM_SINGLE_THREAD)
    endif()
else()
    find_package(OpenMP)
    if (OpenMP_CXX_FOUND)
        target_link_libraries(windsim_physics PUBLIC OpenMP::OpenMP_CXX)
    endif()
    if (MSVC)
        target_compile_options(windsim_physics PUBLIC /O2 /EHsc /W3 /DHWY_BROKEN_TARGETS=0)
    else()
        target_compile_options(windsim_physics PUBLIC -O3 -Wall -Wextra)
    endif()
endif()
