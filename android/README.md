# LeasePath Android App

Trusted Web Activity (TWA) wrapper for the LeasePath PWA at https://leasepath.app.

## Quick Start

### Prerequisites
- JDK 17+
- Android SDK (API 34)
- Gradle 8.5+ (wrapper included)

### Build Debug APK
```bash
cd android
./gradlew assembleDebug
```
Output: `app/build/outputs/apk/debug/app-debug.apk`

### Install on Device
```bash
# Via adb
adb install app/build/outputs/apk/debug/app-debug.apk

# Or drag-and-drop the APK to your device/emulator
```

## Release Build (Signed)

### Environment Variables Required
```bash
export KEYSTORE_PATH=/path/to/keystore.jks
export KEYSTORE_PASSWORD=your_keystore_password
export KEY_ALIAS=your_key_alias
export KEY_PASSWORD=your_key_password
```

### Run Build Script
```bash
./build-release.sh
```
Outputs:
- `release/leasepath-release.aab` (for Play Console)
- `release/leasepath-release.apk` (for direct distribution)

**Never commit the keystore or passwords to git.**

## Digital Asset Links (Assetlinks)

The app requires `/.well-known/assetlinks.json` served from https://leasepath.app for verified app links (no browser address bar).

### Current Status
The Cloudflare Worker serves a **placeholder** at:
```
https://leasepath.app/.well-known/assetlinks.json
```

### To Configure for Production
1. Build a signed release APK/AAB
2. Upload to Play Console (internal testing track)
3. Go to **Play Console → Setup → App signing**
4. Copy the **SHA-256 certificate fingerprint** (Play App Signing cert)
5. Update `worker/index.js` → `assetlinks.json` route:
   ```javascript
   sha256_cert_fingerprints: [
     'YOUR_REAL_PLAY_APP_SIGNING_SHA256_HERE'
   ]
   ```
6. Deploy the Worker (`wrangler deploy`)
7. Verify: `https://leasepath.app/.well-known/assetlinks.json` shows your fingerprint
8. Test: Install from Play, open `https://leasepath.app` — should open in app without address bar

### Local Testing (Without Play)
For local testing without Play App Signing:
1. Generate your upload key SHA-256:
   ```bash
   keytool -list -v -keystore your-keystore.jks -alias your-alias
   ```
2. Use that fingerprint in `assetlinks.json`
3. Install debug APK (signed with debug key) — assetlinks won't verify, but TWA still works
4. For full verification, you need Play App Signing cert

## Project Structure
```
android/
├── app/
│   ├── src/main/
│   │   ├── AndroidManifest.xml
│   │   ├── java/app/leasepath/
│   │   │   ├── LeasePathApplication.kt
│   │   │   └── LauncherActivity.kt
│   │   ├── res/
│   │   │   ├── values/strings.xml, colors.xml, themes.xml
│   │   │   ├── layout/offline_screen.xml
│   │   │   ├── drawable/ic_wifi_off.xml, splash_icon.xml
│   │   │   ├── mipmap-*/ic_launcher*.png
│   │   │   └── mipmap-anydpi-v26/ic_launcher*.xml
│   │   └── assets/ (empty, reserved for future)
│   ├── build.gradle.kts
│   └── proguard-rules.pro
├── build.gradle.kts
├── settings.gradle.kts
├── build-release.sh
└── store/
    ├── descriptions.md
    ├── data-safety.md
    └── screenshots.md
```

## Key Features Implemented

### TWA Configuration
- Package: `app.leasepath`
- Host: `leasepath.app`
- Display: `standalone`
- Min SDK: 24, Target/Compile SDK: 34
- Kotlin + Android Browser Helper 2.5.0

### Splash Screen & Adaptive Icon
- Splash: `Theme.SplashScreen` with brand color `#1C2D42` and foreground icon
- Adaptive icon: Foreground from maskable icon, background `#1C2D42`

### Deep Links
- `https://leasepath.app/*` opens in app (verified via assetlinks)
- Hash routes (`#/steps`, `#/plan`, etc.) preserved

### Offline Screen
- Shows when network unavailable
- "Try again" button re-checks connection
- "Need help now?" button opens Resources page (cached)

### Fallback: Custom Tab
- If no Chrome/TWA-capable browser: launches in Custom Tab
- Toolbar color matches brand

### Permissions
- `INTERNET` only
- No location, camera, microphone, contacts, storage

### Privacy
- No Firebase, no Analytics SDK, no Ad SDK
- No data collection in Android layer
- Follows web app's consent-gated GTM

## Gradle Commands
```bash
# Debug build
./gradlew assembleDebug

# Release build (unsigned)
./gradlew assembleRelease

# Lint
./gradlew lintDebug

# Clean
./gradlew clean

# Dependencies
./gradlew app:dependencies
```

## CI (GitHub Actions)
Workflow: `.github/workflows/android-build.yml`
- Runs on PRs touching `android/**`
- Builds debug APK, uploads as artifact
- Runs lint

## Troubleshooting

### "App opens in browser with address bar"
- Assetlinks not verified. Check:
  1. `https://leasepath.app/.well-known/assetlinks.json` returns valid JSON with correct package + SHA-256
  2. SHA-256 matches **Play App Signing** cert (not upload key)
  3. App installed from Play (internal/test/production), not sideloaded debug APK

### "Custom Tab fallback shows"
- No Chrome or TWA-capable browser installed
- Install Chrome or enable "WebView implementation" in Developer Options

### "Offline screen doesn't appear"
- Check `LauncherActivity.setupOfflineView()` is called
- WebView connection check may need adjustment for emulator

### Build fails with "SDK location not found"
- Set `ANDROID_HOME` or create `local.properties`:
  ```properties
  sdk.dir=/path/to/android/sdk
  ```

## Publishing Checklist (When Ready)
- [ ] Update versionCode/versionName in `app/build.gradle.kts`
- [ ] Run `./build-release.sh` with production keystore
- [ ] Test AAB on internal testing track
- [ ] Verify assetlinks with Play App Signing cert
- [ ] Fill Play Console store listing (descriptions from `store/descriptions.md`)
- [ ] Complete Data Safety form (reference `store/data-safety.md`)
- [ ] Upload screenshots (per `store/screenshots.md`)
- [ ] Submit for review

## License
Same as LeasePath web app. See root `LICENSE` or `README.md`.