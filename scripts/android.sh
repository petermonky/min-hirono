#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../apps/mobile"
export ANDROID_HOME="${ANDROID_HOME:-$HOME/Library/Android/sdk}"
if [[ "$(uname -s)" == Darwin ]]; then
  export JAVA_HOME="$(/usr/libexec/java_home -v 17)"
fi
export PATH="$ANDROID_HOME/platform-tools:$PATH"
if [[ "${1:-}" == apk ]]; then
  export NODE_ENV=production
  # Only an explicit production setting may select the server for a release.
  api_origin="$(node --input-type=module - <<'JS'
import { existsSync } from "node:fs";
if (existsSync(".env.production.local")) process.loadEnvFile(".env.production.local");
const value = process.env.EXPO_PUBLIC_API_URL;
const origin = value && URL.canParse(value) ? new URL(value).origin : "";
if (!origin.startsWith("https://") || origin !== value.replace(/\/$/, "")) {
  console.error("Set EXPO_PUBLIC_API_URL to the production HTTPS web origin in apps/mobile/.env.production.local or the build environment.");
  process.exit(1);
}
console.log(origin);
JS
)"
  export EXPO_PUBLIC_API_URL="$api_origin"
  npx expo prebuild --platform android --no-install
  cd android
  # Gradle does not track Expo's inlined environment variables as bundle inputs.
  ./gradlew :app:createBundleReleaseJsAndAssets --rerun :app:assembleRelease
  echo "APK: $PWD/app/build/outputs/apk/release/app-release.apk"
  exit 0
fi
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
