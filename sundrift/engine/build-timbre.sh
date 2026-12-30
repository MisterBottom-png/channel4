#!/usr/bin/env bash
# Run in the project root using the ziglang 0.14.1 wheel.
set -eu
python -m ziglang cc -target wasm32-freestanding -O3 -msimd128 -fno-strict-aliasing -nostdlib -Wl,--no-entry -Wl,--export-memory -Wl,--strip-all engine/timbre.c -o "${1:-engine/timbre.wasm}"
