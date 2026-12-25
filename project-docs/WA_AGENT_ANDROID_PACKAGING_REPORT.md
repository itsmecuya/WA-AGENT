# WA AGENT — Android Packaging & Runtime Integration Report

**Date:** 2026-12-24  
**App Name:** `WA AGENT`  
**Application ID / Namespace:** `wa.agent.cuya` (Debug: `wa.agent.cuya.debug`)  
**Version:** `1.0.0` (`versionCode: 1`)  
**Target ABI / SDK:** `arm64-v8a` · `minSdk 26` · `compileSdk 36` · `targetSdk 36`  
**Overall Packaging Status:** **PASS (assets & validation)** · **Debug APK Build: `NOT RUN`** (JDK/Gradle/Android SDK unavailable)

> Historical snapshot from 2026-12-24. The debug APK was subsequently built successfully with the local Android SDK. Current bundle and packaging verification is recorded in `project-docs/WA_AGENT_FINAL_PRERELEASE_REVIEW.md`.

---

## 1. Fixes Applied

| File | Previous State | Updated State |
| --- | --- | --- |
| `android/app/src/main/assets/bot-runtime/server-bundle.cjs` | **MISSING** | Generated via `npm run bundle:android-assets` (`esbuild`, non-ICU safe, `16.08 MB`, `16,864,201 bytes`) |
| `android/app/src/main/assets/bot-runtime/build-stamp.json` | Stale (`com.cuyara.core`, `1.2.0`, `versionCode: 3`) | Synced (`wa.agent.cuya`, `1.0.0`, `versionCode: 1`, `bundleSha256: d6af769a5c7842b4`) |
| `android/app/src/main/assets/web/index.html` | Stale (`<title>CUYARA Core — Android WhatsApp Bot</title>`) | Synced from `dist/` (`<title>WA AGENT — Android WhatsApp Bot</title>`) |
| `android/app/src/main/assets/project.zip` | Stale | Rebuilt (`213` entries, `10,171.5 KB`) |
| `android/app/src/main/java/wa/agent/cuya/MainActivity.kt` | Boot splash badge `CUYARA CORE · NATIVE ANDROID` | Updated to `WA AGENT · NATIVE ANDROID` |
| `android/app/src/main/java/wa/agent/cuya/system/AppUpdateManager.kt` | Fallback `1.2.0` / `3L`, UA `CUYARA-Core-Updater/1.0`, filename `cuyara-core-update.apk` | Fallback `1.0.0` / `1L`, UA `WA-AGENT-Updater/1.0`, filename `wa-agent-update.apk` |
| `src/core/releaseNotifier.ts` | `buildDefaultWelcomeConfig().version = '1.2.0'` | Updated to `'1.0.0'` |
| `docs/distribution/cuyara-welcome.json` | Stale `CUYARA Core`, `1.2.0`, `3` | Synced to `WA AGENT`, `1.0.0`, `1` |
| `docs/distribution/developer-hub/product.json` | Stale `com.cuyara.core`, `1.2.0`, `3`, `CUYARA Core` | Updated to `wa.agent.cuya`, `1.0.0`, `1`, `WA AGENT` (upstream attribution preserved) |
| `.github/workflows/ci-build.yml` | Checked `com.cuyara.core.debug` | Updated to `wa.agent.cuya.debug` |
| `.github/workflows/release-build.yml` | Checked `com.cuyara.core` | Updated to `wa.agent.cuya` |
| `scripts/bundle-project-zip.mjs` | Security + existence checks only | Added `validateBundledAssetIdentity()` verifying `build-stamp.json` package/version/SHA-256/size and `web/index.html` WA AGENT title |
| `server/fix007RuntimeAndSigning.test.ts` | Legacy `com.cuyara.core` / `1.2.0` / `3` assertions | Updated to `wa.agent.cuya` / `1.0.0` / `1`, plus added checks on `build-stamp.json`, `web/index.html`, and CI package ID checks; all runtime, non-ICU, signing, and secret-blocking assertions retained |
| `server/privateChatForwarder.test.ts` | Legacy footer regex `/⚡ \*CUYARA CORE\*$/` | Updated to `/⚡ \*WA AGENT\*$/` |

---

## 2. Generated Android Asset Verification

| Artifact | Size | SHA-256 | Status |
| --- | --- | --- | --- |
| `android/app/src/main/assets/bot-runtime/server-bundle.cjs` | `16,864,201 bytes` (`16.08 MB`) | `d6af769a5c7842b42224518f145547deb69530eed8cd25af5e0647e159aa1714` | **PASS** |
| `android/app/src/main/assets/bot-runtime/build-stamp.json` | `296 bytes` | Verified match (`d6af769a5c7842b4`) | **PASS** |
| `android/app/src/main/assets/web/index.html` | `3,097 bytes` | Title `WA AGENT — Android WhatsApp Bot` | **PASS** |
| `android/app/src/main/assets/project.zip` | `10,171.5 KB` (`213` entries) | `d8c5df45d96636488621d708245305eb1617486e34fd13692ec2db083bc02f8f` | **PASS** |

- **Secret/Keystore Scan:** `PASS` — zero `.jks`, `.keystore`, `.p12`, `.pfx`, `.pem`, `.key`, `.pk8`, `keystore.properties`, `debug-keystore.properties`, or `.env` files inside `android/app/src/main/assets/` or repository tree.
- **Non-ICU Runtime Verification:** `PASS` — `server-bundle.cjs` contains zero unguarded `\p{}` / `\P{}` literals, rewrites `hookified` control-char regex cleanly, and **boots under simulated non-ICU engine (`Intl` disabled + `\p{}` throws) returning `/api/health` `200 READY`**.

---

## 3. Android Runtime Integration Audit

- **Asset Extraction (`RuntimeAssetExtractor.kt`):** Atomic staging extraction (`bot-runtime.staging`, `web.staging`) keyed by `pkgVersion|build-stamp.json`; never clears persistent `core_data/` or `auth_info_baileys/`.
- **Embedded Node.js Host (`LocalNodeRuntimeEngine.kt`):** Single-instance `synchronized(this)` supervisor thread (`Javet 6.0.4`, `allowEval(true)` verified), `instanceSeq` stale-callback rejection (prevents duplicate sessions during restart/reconnect), circuit breaker (`5` rapid crashes), loopback `/api/health` watchdog, per-launch 24-byte `SecureRandom` RPC token, Android Keystore AES master key, and `0700` owner-only temp directory.
- **Foreground Service & Lifecycle (`BotForegroundService.kt`):** `exported="false"`, `foregroundServiceType="dataSync"`, `START_STICKY` with explicit manual-stop flag, connectivity failover callback posting to `/api/bots/network-state`, battery/thermal telemetry to `/api/bot/ops/device-health/report`, and Android 15–17 6-hour `onTimeout()` handling.
- **WebView Security (`MainActivity.kt` & `BotWebViewClient.kt`):** `domStorageEnabled = false`, `allowFileAccess = false`, `allowContentAccess = false`, `MIXED_CONTENT_NEVER_ALLOW`, `safeBrowsingEnabled = true`, fail-closed SSL error handling (`handler.cancel()`), and origin restriction to `http://127.0.0.1:<port>`, `http://localhost:<port>`, and `https://appassets.androidplatform.net/assets/web/index.html`.
- **Network Security Config (`network_security_config.xml`):** Global `cleartextTrafficPermitted="false"` with loopback-only exception (`127.0.0.1`, `localhost`).
- **Manifest & Permissions (`AndroidManifest.xml`):** `allowBackup="false"`, `fullBackupContent="false"`, `usesCleartextTraffic="false"`, `FileProvider` uses `${applicationId}.fileprovider`. Optional location permissions are strictly opt-in from Settings; `REQUEST_INSTALL_PACKAGES` is scoped to verified official APK updates.
- **Signing & Release Config (`android/app/build.gradle.kts`):** `useLegacyPackaging = false` (16 KB ELF alignment), fail-fast `whenReady` guards for missing release signing credentials and missing bundled assets, V2/V3 signing enabled, no embedded secrets. `isMinifyEnabled = false` intentionally retained until R8 is verified on-device against Javet/FFmpegKit JNI reflection (`F-11`).

---

## 4. Build Pipeline

1. **Frontend Build:** `npm run build` — **PASS** (`vite build` succeeded)
2. **Backend/Runtime Bundling & Asset Sync:** `npm run bundle:android-assets` — **PASS** (`server-bundle.cjs`, `build-stamp.json`, `web/`, `project.zip`)
3. **Asset Security & Identity Validation:** Executed automatically in `scripts/bundle-project-zip.mjs` (`verifyBundledAssetsSecurity()` + `validateBundledAssetIdentity()`) — **PASS**
4. **Android Debug APK Build (`./gradlew assembleDebug`):** **`NOT RUN`** (`java`, `javac`, `gradle`, `adb` not installed; `JAVA_HOME`, `ANDROID_HOME`, `ANDROID_SDK_ROOT` unset)
5. **APK Output Verification:** **`NOT RUN`** (no APK built in this environment)

---

## 5. Intentional Upstream / Internal References Preserved

- **Internal IPC & Storage Keys:** `__cuyaraAndroidHost`, `CUYARA_LOCAL_RPC_TOKEN`, `x-cuyara-local-token`, `PREFS_NAME = "cuyara_core_service_lifecycle"`, and `CUYARA_CORE_*` CI secret/artifact names are preserved to prevent breaking native–Node IPC, persisted device preferences, and existing GitHub Actions secrets.
- **Upstream Attribution & Repo Slug:** `@ITSME.CUYA` / `SURYA ALFARIZKY`, `itsmecuya/CUYARA-Core` release URLs, `LICENSE`, `NOTICE`, and historical `CHANGELOG.md` entries (`v1.2.0`, `v1.1.0`, `v1.0.0`) remain intact.
- **Launcher Icon Note:** `ic_launcher_foreground.xml` currently uses the inherited emerald hexagon `C` vector mark; replace with dedicated WA AGENT branding artwork prior to public store release if desired.
