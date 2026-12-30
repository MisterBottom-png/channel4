#!/usr/bin/env bash
# Build from game/ with the Zig 0.14.1 compiler distributed by the ziglang wheel.
set -eu
python -m ziglang cc -target wasm32-freestanding -O3 -ffast-math -msimd128 -fno-strict-aliasing -nostdlib -Wl,--no-entry -Wl,--export-memory -Wl,--strip-all engine/beat.c -o engine/beat.wasm
