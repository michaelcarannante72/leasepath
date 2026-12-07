#!/usr/bin/env bash
# Signed Release Build Script for LeasePath Android App
# Reads keystore from environment variables. Never commit keystore or passwords.

set -euo pipefail

# Required environment variables:
# KEYSTORE_PATH - Path to the .jks or .keystore file
# KEYSTORE_PASSWORD - Keystore password
# KEY_ALIAS - Key alias
# KEY_PASSWORD - Key password (can be same as keystore password)

# Optional:
# BUILD_DIR - Output directory (default: ./release)
# VERSION_CODE - Version code (default: from build.gradle.kts)
# VERSION_NAME - Version name (default: from build.gradle.kts)

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(dirname "$SCRIPT_DIR")"
ANDROID_DIR="$PROJECT_DIR/android"
BUILD_DIR="${BUILD_DIR:-$ANDROID_DIR/release}"

echo "=== LeasePath Android Release Build ==="
echo "Project: $PROJECT_DIR"
echo "Android: $ANDROID_DIR"
echo "Output:  $BUILD_DIR"

# Validate required environment variables
for var in KEYSTORE_PATH KEYSTORE_PASSWORD KEY_ALIAS KEY_PASSWORD; do
  if [[ -z "${!var:-}" ]]; then
    echo "ERROR: Required environment variable $var is not set"
    exit 1
  fi
done

if [[ ! -f "$KEYSTORE_PATH" ]]; then
  echo "ERROR: Keystore not found at $KEYSTORE_PATH"
  exit 1
fi

echo "Keystore: $KEYSTORE_PATH"
echo "Alias:    $KEY_ALIAS"

# Create output directory
mkdir -p "$BUILD_DIR"

# Build release bundle (AAB) and APK
cd "$ANDROID_DIR"

echo "Building release AAB and APK..."
./gradlew bundleRelease assembleRelease \
  -Pandroid.injected.signing.store.file="$KEYSTORE_PATH" \
  -Pandroid.injected.signing.store.password="$KEYSTORE_PASSWORD" \
  -Pandroid.injected.signing.key.alias="$KEY_ALIAS" \
  -Pandroid.injected.signing.key.password="$KEY_PASSWORD" \
  --no-daemon

# Copy outputs
AAB_PATH="$ANDROID_DIR/app/build/outputs/bundle/release/app-release.aab"
APK_PATH="$ANDROID_DIR/app/build/outputs/apk/release/app-release.apk"

if [[ -f "$AAB_PATH" ]]; then
  cp "$AAB_PATH" "$BUILD_DIR/leasepath-release.aab"
  echo "AAB copied to $BUILD_DIR/leasepath-release.aab"
else
  echo "WARNING: AAB not found at $AAB_PATH"
fi

if [[ -f "$APK_PATH" ]]; then
  cp "$APK_PATH" "$BUILD_DIR/leasepath-release.apk"
  echo "APK copied to $BUILD_DIR/leasepath-release.apk"
else
  echo "WARNING: APK not found at $APK_PATH"
fi

# Verify signing
if [[ -f "$BUILD_DIR/leasepath-release.apk" ]]; then
  echo "Verifying APK signature..."
  apksigner verify --print-certs "$BUILD_DIR/leasepath-release.apk"
fi

echo "=== Build Complete ==="
echo "Artifacts in $BUILD_DIR:"
ls -la "$BUILD_DIR"