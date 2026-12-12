#!/usr/bin/env bash
# Use a dedicated fresh test device. Never clear, replace or uninstall an existing save.
set -euo pipefail
cd "$(dirname "$0")/.."
serial=${1:?Usage: scripts/device-check.sh SERIAL}
package=dev.bellwick.channel4
device() { adb -s "$serial" "$@"; }
[[ "$(device get-state)" == device ]] || exit 1
echo "Device: $(device shell getprop ro.product.model), SDK $(device shell getprop ro.build.version.sdk)"
installed=$(device shell pm list packages | tr -d '\r')
for target in "$package" "$package.test"; do
    if grep -Fqx "package:$target" <<<"$installed"; then
        echo "Existing $target found. Choose a fresh test device." >&2
        exit 1
    fi
done
./gradlew :app:assembleDebug :app:assembleDebugAndroidTest
device install app/build/outputs/apk/debug/app-debug.apk
device install app/build/outputs/apk/androidTest/debug/app-debug-androidTest.apk
phase() {
    local output
    output=$(device shell am instrument -w -e class bellwick.acceptance.ReceiverTest \
        -e phase "$1" "$package.test/androidx.test.runner.AndroidJUnitRunner")
    printf '%s\n' "$output"
    grep -Eq '^OK \(1 test\)' <<<"$output"
}
phase before
device shell am force-stop "$package"
phase after
echo "Passed English agreement, force-stop, Russian relaunch and undo"
