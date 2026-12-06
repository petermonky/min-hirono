#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../apps/mobile"
export ANDROID_HOME="${ANDROID_HOME:-$HOME/Library/Android/sdk}"
if [[ "$(uname -s)" == Darwin ]]; then
  export JAVA_HOME="$(/usr/libexec/java_home -v 17)"
fi
export PATH="$ANDROID_HOME/platform-tools:$PATH"
connected_devices="$(adb devices | awk 'NR > 1 && $2 == "device" {print $1}')"
device="${ANDROID_SERIAL:-$connected_devices}"
if [[ -z "$device" || "$device" == *$'\n'* ]]; then
  echo 'Connect and authorize one Android device, or select one using ANDROID_SERIAL.' >&2
  adb devices -l
  exit 1
fi
adb -s "$device" reverse tcp:3000 "tcp:${HIRONO_WEB_PORT:-3000}"
adb -s "$device" reverse tcp:8081 tcp:8081
if [[ "${1:-}" == start ]]; then
  exec npx expo start --dev-client --localhost
fi
exec npx expo run:android --device "$device"
