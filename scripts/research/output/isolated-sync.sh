#!/usr/bin/env bash
# Linux only. One private FIFO and no physical sink.
set -euo pipefail
where="$(cd "$(dirname "$0")" && pwd)"
root="$(mktemp -d "${TMPDIR:-/tmp}/sundrift-indicators.XXXXXXXX")"
export XDG_RUNTIME_DIR="$root"
export PULSE_RUNTIME_PATH="$root"
export PULSE_STATE_PATH="$root"
export PULSE_COOKIE="$root/cookie"
export PULSE_SERVER="unix:$root/stream"
export PULSE_SINK=sundrift_test
export SUN_DEVICE="$root/markers"
export PULSE_PROP='application.name=SundriftTiming'
cc -std=c11 -O2 -Wall -Wextra -Werror "$where/device.c" -o "$root/virtual"
mkfifo -m 600 "$root/output"
(cd "$root"; exec ./virtual >markers) &
reader=$!
args=()
if test -n "${PULSE_PLUGIN_DIR:-}" ; then args+=(-p "$PULSE_PLUGIN_DIR"); fi
cleanup(){
  pactl -s "$PULSE_SERVER" exit >/dev/null 2>&1 || true
  kill "$reader" >/dev/null 2>&1 || true
  wait "$reader" >/dev/null 2>&1 || true
  # Only private test artifacts created in this process's mktemp directory.
  if [[ "$root" = */sundrift-indicators.???????? ]]; then
    find "$root" -ignore_readdir_race -mindepth 1 -maxdepth 1 -type f -delete
    if [[ -p "$root/output" ]]; then unlink "$root/output"; fi
    rmdir "$root" 2>/dev/null || true
  fi
}
trap cleanup EXIT
for n in {1..100}; do if grep -qs '^READY ' "$SUN_DEVICE"; then break; fi; sleep .01; done
grep '^READY ' "$SUN_DEVICE"
pulseaudio --daemonize=yes --log-target="file:$root/session.log" --no-cpu-limit=yes --realtime=no --high-priority=no --exit-idle-time=3600 "${args[@]}" -n -L "module-native-protocol-unix socket=$root/stream auth-cookie=$root/cookie" -L "module-pipe-sink sink_name=sundrift_test file=$root/output format=s16le channels=2 rate=48000 use_system_clock_for_timing=no" || { tail -c 360 "$root/session.log"; exit 1; }
actual="$(pactl -s "$PULSE_SERVER" list short sinks | cut -f2,3)"
[[ "$actual" == $'sundrift_test\tmodule-pipe-sink.c' ]] || { printf 'Wrong output %s\n' "$actual"; exit 1; }
node "$where/sync/measure.mjs" "$@"
