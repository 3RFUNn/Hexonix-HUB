#!/usr/bin/env bash
# Packs the built game into out/Combfall.apk.
# Usage: scripts/build-android.sh [page.html]   (default: dist/index.html)
# Release signing: set COMBFALL_KEYSTORE and COMBFALL_KEYSTORE_PASSWORD (key alias "combfall").
set -euo pipefail

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
page="${1:-$root/dist/index.html}"

fail() {
  echo "build-android: $*" >&2
  exit 1
}

[[ -f "$page" ]] || fail "$page not found. Build the game first: npm run build"
[[ -n "${ANDROID_HOME:-}" ]] || fail "ANDROID_HOME is not set. Point it at an Android SDK with platform 37 and build-tools."
[[ -d "$ANDROID_HOME" ]] || fail "ANDROID_HOME is not a folder: $ANDROID_HOME"

if [[ -n "${COMBFALL_KEYSTORE:-}" && -n "${COMBFALL_KEYSTORE_PASSWORD:-}" ]]; then
  [[ -f "$COMBFALL_KEYSTORE" ]] || fail "COMBFALL_KEYSTORE does not exist: $COMBFALL_KEYSTORE"
  # Gradle would read a relative path from android/app.
  COMBFALL_KEYSTORE="$(realpath "$COMBFALL_KEYSTORE")"
  export COMBFALL_KEYSTORE
  echo "build-android: signing with the release key"
else
  echo "build-android: no release key in the environment, signing with the DEBUG key" >&2
fi

assets="$root/android/app/src/main/assets"
rm -rf "$assets"
mkdir -p "$assets"
cp "$page" "$assets/index.html"

"$root/android/gradlew" --project-dir "$root/android" --no-daemon --console=plain :app:assembleRelease

mkdir -p "$root/out"
cp "$root/android/app/build/outputs/apk/release/app-release.apk" "$root/out/Combfall.apk"
echo "build-android: wrote out/Combfall.apk"
