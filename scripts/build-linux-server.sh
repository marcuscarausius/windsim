#!/usr/bin/env bash
# Native Linux build script for WindSim Authoritative Weather Server (`windsim_weather_server`).
# Builds directly on Ubuntu/Debian GCE VMs (x86-64 AVX-512/AVX2 or ARM64 NEON) with Highway dynamic dispatch.
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BUILD_DIR="${ROOT_DIR}/native/build/linux_release"

CXX_BIN="${CXX:-}"
if [[ -z "${CXX_BIN}" ]]; then
  if command -v clang++ >/dev/null 2>&1; then
    CXX_BIN="clang++"
  elif command -v g++ >/dev/null 2>&1; then
    CXX_BIN="g++"
  else
    echo "Error: neither clang++ nor g++ found. Install via: sudo apt-get install -y clang cmake ninja-build libomp-dev" >&2
    exit 1
  fi
fi

GEN_ARGS=()
if command -v ninja >/dev/null 2>&1; then
  GEN_ARGS=(-G Ninja)
fi

echo "[WindSim] Configuring Linux Release build with ${CXX_BIN}..."
cmake -S "${ROOT_DIR}/native" -B "${BUILD_DIR}" "${GEN_ARGS[@]}" \
  -DCMAKE_BUILD_TYPE=Release \
  -DCMAKE_CXX_COMPILER="${CXX_BIN}"

echo "[WindSim] Building windsim_weather_server, bench_nwp_hwy, bench_realms_server..."
cmake --build "${BUILD_DIR}" --target windsim_weather_server bench_nwp_hwy bench_realms_server -j"$(nproc)"

echo "[WindSim] Built binary: ${BUILD_DIR}/windsim_weather_server"
ls -lh "${BUILD_DIR}/windsim_weather_server"
