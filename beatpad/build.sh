#!/bin/sh
# Check, test and build the beat pad. The finished page is the web/ folder.
set -eu
cd "$(dirname "$0")"
blood check
blood test
blood build beatpad.root --emit cdylib --target wasm32-unknown-unknown --opt 3 -o web/pad.wasm
