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

set(WINDSIM_WEATHER_SOURCES
    weather/cubed_sphere.cpp
    weather/nwp_dynamics.cpp
    weather/nwp_physics.cpp
    weather/planet_generator.cpp
    weather/nwp_solver.cpp
    weather/nwp_io.cpp
    weather/weather_feed.cpp
)

add_library(windsim_weather STATIC ${WINDSIM_WEATHER_SOURCES} ${HWY_SOURCES})
target_include_directories(windsim_weather PUBLIC
    "${CMAKE_CURRENT_SOURCE_DIR}"
    "${HWY_ROOT}"
)

if (EMSCRIPTEN)
    option(WINDSIM_WASM_PTHREADS "Enable Emscripten pthreads worker pool" OFF)
    target_compile_definitions(windsim_physics PUBLIC HWY_COMPILE_ONLY_STATIC)
    target_compile_options(windsim_physics PUBLIC -O3 -msimd128)
    target_compile_definitions(windsim_weather PUBLIC HWY_COMPILE_ONLY_STATIC)
    target_compile_options(windsim_weather PUBLIC -O3 -msimd128)
    if (WINDSIM_WASM_PTHREADS)
        target_compile_options(windsim_physics PUBLIC -pthread)
        target_compile_options(windsim_weather PUBLIC -pthread)
    else()
        target_compile_definitions(windsim_physics PUBLIC WINDSIM_SINGLE_THREAD)
        target_compile_definitions(windsim_weather PUBLIC WINDSIM_SINGLE_THREAD)
    endif()
else()
    find_package(OpenMP)
    if (OpenMP_CXX_FOUND)
        target_link_libraries(windsim_physics PUBLIC OpenMP::OpenMP_CXX)
        target_link_libraries(windsim_weather PUBLIC OpenMP::OpenMP_CXX)
    endif()
    if (MSVC)
        target_compile_options(windsim_physics PUBLIC /O2 /EHsc /W3 /DHWY_BROKEN_TARGETS=0)
        target_compile_options(windsim_weather PUBLIC /O2 /EHsc /W3 /DHWY_BROKEN_TARGETS=0)
    else()
        target_compile_options(windsim_physics PUBLIC -O3 -Wall -Wextra)
        target_compile_options(windsim_weather PUBLIC -O3 -Wall -Wextra)
    endif()

    find_package(Threads REQUIRED)

    add_executable(bench_nwp_hwy weather/bench_nwp_hwy.cpp)
    target_link_libraries(bench_nwp_hwy PRIVATE windsim_weather)

    add_executable(bench_realms_server weather/bench_realms_server.cpp)
    target_link_libraries(bench_realms_server PRIVATE windsim_weather)

    add_executable(windsim_weather_server weather/weather_server.cpp)
    target_link_libraries(windsim_weather_server PRIVATE windsim_weather Threads::Threads)
    if (WIN32)
        target_link_libraries(windsim_weather_server PRIVATE ws2_32)
    endif()
endif()
