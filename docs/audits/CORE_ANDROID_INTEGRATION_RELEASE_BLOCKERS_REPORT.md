# CUYARA Core — Android Integration & Release Blocker Remediation Report

**Report ID:** `CORE-ANDROID-INTEGRATION-RELEASE-BLOCKERS-01`  
**Product:** CUYARA Core (`com.cuyara.core`, Debug `com.cuyara.core.debug`)  
**Source Repository:** `itsmecuya/SC-CUYARA-Core` (`main`)  
**Assessment Post:** WS1–WS6 + `CORE-COMPREHENSIVE-SECURITY-AUDIT-01`  
**Overall Release Verdict:** **`NOT RELEASE READY`**

---

## 1. Executive Summary & Overall Release Verdict

Following completion of server/web security remediations (`F-01`–`F-08` under `CORE-COMPREHENSIVE-SECURITY-AUDIT-01`), six Android integration and release-readiness blockers remained open:

1. **Missing `BridgeShimInjector` Kotlin class (`F-09`)** — **REMEDIATED IN SOURCE** (Kotlin compilation still requires external Gradle/Android SDK).
2. **Missing/unbundled `server-bundle.cjs` in checked-in assets (`F-10`)** — **PIPELINE & FAIL-FAST GRADLE GUARD VERIFIED; FROZEN WORKSPACE ASSETS UNTOUCHED** (`6/6` frozen-asset assertions still fail locally until `npm run bundle:android-assets` is run during CI/local APK packaging).
3. **Android WebView, backend URL & APK updater hardening gaps (`F-17`)** — **REMEDIATED IN SOURCE & UNIT-TESTED**.
4. **Disabled Release R8 Minification (`F-11`)** — **AUDIT & DEFENSIVE `proguard-rules.pro` HARDENING COMPLETED; `isMinifyEnabled = false` RETAINED AS EXPLICIT RELEASE BLOCKER** until R8 JNI shrinking against `javet-node-android:6.0.4` and `ffmpeg-kit-full:8.1.9` can be verified with an Android SDK build and device test.
5. **CI lockfile mismatch (`F-18`)** — **REMEDIATED IN `.github/workflows/ci-build.yml`** using single authoritative `bun.lock` (`oven-sh/setup-bun@v2` + `bun install --frozen-lockfile`) while retaining Node 22 for Vite/esbuild/test parity.
6. **Physical Android device & live WhatsApp QA** — **NOT RUN / RELEASE BLOCKER**.

### Verdict: **`NOT RELEASE READY`**
CUYARA Core **must not** be tagged or distributed as a production APK yet. Although all source-level Android compilation blockers, WebView/updater hardening controls, Gradle asset checks, ProGuard defensive rules, and CI frozen-lockfile alignment changes are now implemented and verified against `npm run lint`, `npm run build`, `bun audit`, and `305/311` runnable tests, this container lacks JDK, Android SDK, `gradle`, `apksigner`, release keystore credentials, a packaged `server-bundle.cjs` inside the frozen asset tree, and physical `arm64-v8a` / WhatsApp QA execution.

---

## 2. Phase A — Preflight & Baseline Audit

- **Toolchain Inventory (`run_command`)**:
  - `node`: `/usr/local/bin/node` (`v22.24.0`) — available.
  - `npm`: `/usr/local/bin/npm` — available.
  - `bun`: `/usr/local/bin/bun` (`1.4.5`, matching `bun.lock` with `498` resolved packages) — available.
  - `java`, `javac`, `gradle`, `adb`, `apksigner`: **NOT INSTALLED** in container.
- **Verified Baseline State Prior to Edits**:
  - `MainActivity.kt` (`lines 37, 233–235`) and `BotWebViewClient.kt` (`lines 18, 39`) imported and instantiated `com.cuyara.core.webview.BridgeShimInjector`, while no `BridgeShimInjector.kt` file existed anywhere under `android/`.
  - `android/app/src/main/assets/` contained `bot-runtime/build-stamp.json`, `bot-runtime/plugins/`, `bot-runtime/docs/`, `bot-runtime/server/assets/`, `web/`, and `project.zip`, while `bot-runtime/server-bundle.cjs` was absent (`embeddedRuntime.test.ts` + `fix007RuntimeAndSigning.test.ts` failed `6/13` baseline checks strictly on missing `server-bundle.cjs`).
  - `BotWebViewClient.kt` lacked `shouldOverrideUrlLoading`, lacked `onReceivedSslError`, and allowed falling through `shouldInterceptRequest` on arbitrary external URLs.
  - `BackgroundReliabilityManager.setBackendUrl` permitted arbitrary remote `http://` URLs and unparsed authority strings (`@`, queries, fragments).
  - `AppUpdateManager.kt:319` bypassed SHA-256 checksum comparison whenever `expectedSha256.length != 64`.
  - `.github/workflows/ci-build.yml:40–46` fell back to unpinned `npm install --no-audit --no-fund` because only `bun.lock` existed.

---

## 3. Phase B — `BridgeShimInjector` Reconstruction (`F-09`)

- **Historical Context**: Per `project-docs/audits/CORE_FULL_APPLICATION_AUDIT_REPORT.md` (`lines 133, 409–414`), `BridgeShimInjector` had originally existed as a leftover legacy Lite shim reference when `MainActivity.kt` switched to direct `@JavascriptInterface` objects (`__CuyaraCoreNativeRpc` -> `AndroidBotBridgeHost`, `__CuyaraCoreSystemBridge` -> `SystemReliabilityBridge`). Deleting the class previously left dangling references in `MainActivity.kt` and `BotWebViewClient.kt`.
- **Reconstructed Implementation**: `/android/app/src/main/java/com/cuyara/core/webview/BridgeShimInjector.kt` (`package com.cuyara.core.webview`):
  - Constructor `BridgeShimInjector(context: Context)` stores `applicationContext` cleanly (zero Activity leak).
  - `registerDocumentStartIfEnabled(webView: WebView)`: checks `WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)` safely without injecting wildcard port rules or legacy `window.AndroidBotBridge` globals (preventing interference with `WebBackendBotBridge` HTTP/WS loopback routing in `src/core/botBridge.ts`).
  - `injectFallbackOnPageStarted(view: WebView, url: String? = view.url)`: strictly validates `isTrustedOrigin(targetUrl)` before executing the minimal idempotent readiness script `window.__cuyaraCoreBridgeReady = true` (zero overwrite of native `@JavascriptInterface` bridges, zero new permissions/capabilities).
  - `isTrustedOrigin(rawUrl: String?)`: rejects `null`/blank URIs, userinfo/authority `@` spoofing (`http://127.0.0.1@evil.com`), non-HTTP(S) schemes (`javascript:`, `data:`, `blob:`, `file:`, `content:`, `about:`, `intent:`, `vbscript:`), allowing only `http://127.0.0.1(:port)?`, `http://localhost(:port)?`, and `https://appassets.androidplatform.net(:443)?`.
  - `dispose()`: sets `AtomicBoolean` guard and is wired into `MainActivity.onDestroy()`.

---

## 4. Phase C — `server-bundle.cjs` Pipeline & Packaging Verification (`F-10`)

- **Workspace Freeze Compliance**: Frozen checked-in assets under `android/app/src/main/assets/` were **not modified directly**.
- **Pipeline Verification**: Executed an isolated `esbuild` compilation in `/tmp/cuyara-bundle-verify-*` reproducing `scripts/bundle-project-zip.mjs`'s exact `buildStandaloneBotRuntime()` configuration (`entryPoints: ['server.ts']`, `platform: 'node'`, `target: 'node22'`, `format: 'cjs'`, IIFE banner/footer, `minify: false`):
  - Output: **`16,372,025` bytes (`15.61 MiB`, `352,942` lines, SHA-256 prefix `a2020efe1634d00c`)**.
  - Verified `(function() {` ... `})();` wrapper and clean isolated Node.js child boot (`CUYARA_ANDROID_LOCAL_RUNTIME=1`, `PORT=0`) serving `GET /api/health -> HTTP 200 {"ready":true}` in `56 ms`.
  - Reproduced deterministic `server-bundle.cjs:20` codegen diagnostic when `--disallow-code-generation-from-strings` is enforced (explaining why `minify: false` stays intentional for Javet `6.0.4`).
- **Gradle Fail-Fast Asset Guard (`android/app/build.gradle.kts`)**:
  - Preserved CI artifact separation (`backend-and-frontend` runs `npm run build && npm run bundle:android-assets` and uploads `cuyara-core-web-and-project-zip`; `android-apk` downloads assets without Node/npm installed).
  - Added a `gradle.taskGraph.whenReady` packaging check verifying non-empty `bot-runtime/server-bundle.cjs`, `bot-runtime/build-stamp.json`, and `web/index.html` before any `assemble`/`bundle`/`package` task, preventing silent builds of broken APKs on developer workstations.

---

## 5. Phase D — WebView & Android Host Security Hardening (`F-17`)

- **`android/app/src/main/java/com/cuyara/core/webview/BotWebViewClient.kt`**:
  - Added fail-closed `shouldOverrideUrlLoading(view, request)` enforcing strict in-WebView origin policy (`http://127.0.0.1(:port)?`, `http://localhost(:port)?`, `https://appassets.androidplatform.net(:443)?` with zero userinfo `@`).
  - Blocked all dangerous/untrusted schemes (`javascript:`, `data:`, `blob:`, `file:`, `content:`, `intent:`, `vbscript:`, `about:`, non-loopback plaintext `http://`) and untrusted external subframes.
  - Handed off safe clicked external `https://` URLs (`isSafeExternalHttpsUri`, e.g., GitHub Releases) cleanly to the system browser via `Intent.ACTION_VIEW` (`CATEGORY_BROWSABLE`, `FLAG_ACTIVITY_NEW_TASK`), isolating them from WebView `@JavascriptInterface` bridges.
  - Hardened `shouldInterceptRequest`: loopback HTTP returns `null` (local server), `appassets.androidplatform.net` serves strictly via `WebViewAssetLoader` (returning empty `404` if missing so DNS fallback never fires), main-frame untrusted requests fail-closed with `403`, and non-main-frame subresources allow only `data:`/`blob:` previews and allowlisted GitHub/shields `https://` hosts or user-configured HTTPS `backendUrlProvider` (`403` otherwise).
  - Added `onReceivedSslError` calling `handler.cancel()` unconditionally (fail-closed TLS).
  - Gated `onPageStarted` bridge injection with `isTrustedInWebViewUrl(url)`.
- **`android/app/src/main/java/com/cuyara/core/MainActivity.kt`**:
  - Hardened `WebSettings` with `setSupportMultipleWindows(false)`, `javaScriptCanOpenWindowsAutomatically = false`, `allowFileAccessFromFileURLs = false`, `allowUniversalAccessFromFileURLs = false`, and `safeBrowsingEnabled = true` (API 26+), preserving `domStorageEnabled = false`, `allowFileAccess = false`, `allowContentAccess = false`, and `MIXED_CONTENT_NEVER_ALLOW`.
  - Overrode `WebChromeClient.onCreateWindow` to return `false` and gated `onShowFileChooser` on `BotWebViewClient.isTrustedInWebViewUrl(webView?.url)`.
  - Stored `shimInjector` field cleanly and invoked `shimInjector.dispose()` inside `onDestroy()`.
- **`android/app/src/main/java/com/cuyara/core/system/BackgroundReliabilityManager.kt`**:
  - Hardened `setBackendUrl` via `sanitizeBackendUrlOrNull` + `isLoopbackOrPrivateLanHost`: rejects userinfo (`@`), query/fragment strings, non-HTTP(S) schemes, domain-prefix tricks (`192.168.1.1.evil.com`, `10.evil.com`), and any remote plaintext `http://` URL (allowing `http://` only on exact loopback `127.0.0.1` / `localhost` / `10.0.2.2` / `::1` or validated RFC1918 IPv4 octets).
- **`android/app/src/main/java/com/cuyara/core/system/AppUpdateManager.kt` & `src/components/UpdateAvailableModal.tsx`**:
  - Enforced mandatory 64-character hexadecimal SHA-256 digest verification fail-closed in both `startDownloadAndVerify` and `downloadAndVerifyInternal` (`SHA256_HEX_REGEX`), rejecting userinfo `@` spoofing in `isOfficialReleaseAssetUrl`.
  - Updated `UpdateAvailableModal.tsx` to require valid 64-character SHA-256 before presenting the native in-app APK downloader (falling back cleanly to the official GitHub Releases page otherwise).

---

## 6. Phase E — R8 & ProGuard Release Configuration (`F-11`)

- **ProGuard Audit (`android/app/proguard-rules.pro`)**:
  - Preserved all 5 mandatory rules verified by `server/p0SecurityPrivacy.test.ts` (`@JavascriptInterface` on `AndroidBotBridgeHost` & `SystemReliabilityBridge`, `@V8Function`/`@V8Property` on `AndroidNativeMediaBridge`, `com.caoccao.javet.**`, `com.arthenica.ffmpegkit.**`).
  - Added defensive keeps for explicit Manifest entry points (`MainActivity`, `BotForegroundService`, `BootCompletedReceiver`, `StudentAlarmReceiver`), `-dontwarn` suppressions for Javet/FFmpegKit third-party bindings, and `SourceFile`/`LineNumberTable` stack-trace attributes.
- **Deferred Minification Decision (`android/app/build.gradle.kts:194`)**:
  - `isMinifyEnabled = false` is **intentionally retained** on `release` because Gradle/Android SDK are unavailable in this container; enabling R8 without compiling and exercising JNI calls (`javet-node-android:6.0.4`, `ffmpeg-kit-full:8.1.9`) on `arm64-v8a` hardware risks runtime `ClassNotFoundException` / `UnsatisfiedLinkError`.
  - Enabling and validating `isMinifyEnabled = true` on a CI/local signed Release APK remains an explicit **Release Blocker**.

---

## 7. Phase F — CI & Dependency Lockfile Consistency (`F-18`)

- Retained `bun.lock` (`498` packages, `bun audit`: `0` vulnerabilities) as the single authoritative lockfile without creating a redundant, conflicting `package-lock.json`.
- Updated `.github/workflows/ci-build.yml` `backend-and-frontend` job to use `oven-sh/setup-bun@v2` (`bun-version: '1.4.5'`) + `bun install --frozen-lockfile`, removing the unpinned `npm install --no-audit --no-fund` fallback while keeping `actions/setup-node@v4` (`node-version: '22'`) for `tsc`, `vite build`, `esbuild` bundle target parity, and `npx tsx --test`.

---

## 8. Phase G — Verification Results

| Check | Command / Target | Result | Notes |
|---|---|---|---|
| **TypeScript Typecheck** | `npm run lint` (`tsc --noEmit`) | **PASS (`0` errors)** | Full workspace including `server/androidIntegrationReleaseBlockers.test.ts`. |
| **Vite Production Build** | `npm run build` | **PASS (`1.09s`, `0` chunk warnings)** | `2,484` modules; `dist/assets/index-*.js` `457.10 kB` (`101.50 kB` gzip). |
| **Supply-Chain Audit** | `bun audit` (`v1.4.5`) | **PASS (`0` vulnerabilities, `498` packages)** | Authoritative `bun.lock`. |
| **Android Blocker & Hardening Suite** | `npx tsx --test server/androidIntegrationReleaseBlockers.test.ts` | **PASS (`3/3`)** | Verified `BridgeShimInjector` wiring, WebView/URL/updater hardening matrix, ephemeral `server-bundle.cjs` `esbuild` reproduction, ProGuard rules, and `ci-build.yml` frozen `bun.lock`. |
| **Full Automated Test Suite** | `npx tsx --test --test-concurrency=1 src/core/*.test.ts server/*.test.ts` | **`305/311` PASS (`166.91s`), `6` FAIL** | `0` failures in active suites (`55/57` runnable files pass); all `6` failures are unmasked `server-bundle.cjs` missing-asset assertions in `embeddedRuntime.test.ts` (3) and `fix007RuntimeAndSigning.test.ts` (3). |
| **Kotlin / Gradle / R8 APK Compile** | `gradle assembleDebug` / `assembleRelease` | **NOT RUN (`BLOCKED`)** | JDK, Android SDK, Gradle, `apksigner`, and keystore absent in sandbox. |
| **Physical Device & Live WhatsApp QA** | Redmi Note 8 Pro / Android `arm64-v8a` | **NOT RUN (`BLOCKED`)** | Requires built APK, physical device, live WhatsApp account, Bluetooth/LAN printer. |

---

## 9. Physical Device & Live WhatsApp QA Plan

All physical device & WhatsApp multi-device QA steps from `DEVICE_TEST_PLAN.md` must be executed against the freshly CI-built signed APK (`arm64-v8a`) before tagging any release:

1. **APK Compilation & Signing Integrity Gate (`ubuntu-latest` CI or local Android SDK)**:
   - Run `npm run lint && npm run build && npm run bundle:android-assets`.
   - Run `npx tsx --test --test-concurrency=1 src/core/*.test.ts server/*.test.ts` and confirm **`311/311 PASS` (`0` failures)**.
   - Run `gradle assembleDebug` and `gradle assembleRelease` (confirming `BridgeShimInjector` compiles cleanly), verify `16 KB` ELF alignment (`readelf -lW`), `arm64-v8a`-only packaging, and `apksigner` SHA-256 fingerprint `5C:60:...52:DE`.
   - Test Release R8 verification in a candidate build (`isMinifyEnabled = true`, `isShrinkResources = true`), confirming Javet Node.js startup, `AndroidNativeMediaBridge` callbacks, FFmpegKit execution, and both WebView `@JavascriptInterface` bridges operate with zero stripped symbols.
2. **Side-by-Side Installation & WebView Hardening QA**:
   - Install `com.cuyara.core` alongside `com.cuyara.lite` on Android 13–16 (`arm64-v8a`) and verify zero provider conflicts or white flash.
   - Verify normal local runtime load (`http://127.0.0.1:<port>/`), offline fallback (`https://appassets.androidplatform.net/assets/web/index.html`), and external `https://github.com/itsmecuya/CUYARA-Core/releases` handoff to system Chrome without leaking `@JavascriptInterface` objects.
   - Confirm file upload (`onShowFileChooser`), OTA updater (`AppUpdateManager` checksum gate), Keystore persistence, and `setBackendUrl` validation work seamlessly.
3. **Live WhatsApp, Business Center & Hardware QA**:
   - Fresh-install pairing via QR & 8-digit pairing code without stalled plugin registry locks.
   - Network loss (`OFF -> ON`), Airplane mode (`20m`), Wi-Fi <-> Cellular handoff, `RUNNING` & `STOPPED` reboot persistence, and `440` vs `401` reconnect semantics.
   - Owner-only `#save`/`#simpan` enforcement in `PUBLIC` mode, `#forward`/`#tujuan` formatting across DM/group/quoted/media, `#qrmedia` Zass CDN upload + QR disk eviction, Business Center POS/stock/RBAC, `#DASBOR` LAN security & `4001` revocation, and Bluetooth SPP + LAN TCP `9100` thermal printer output.

---

## 10. Remaining Blockers Before Production Release

| Blocker ID | Status | Required Action Outside Sandbox |
|---|---|---|
| **`B-01` Kotlin / Gradle Compilation Verification (`F-09`)** | **BLOCKED (toolchain absent)** | Run `gradle assembleDebug` & `gradle assembleRelease` via CI or Android Studio to confirm Kotlin compilation of `BridgeShimInjector.kt`, `BotWebViewClient.kt`, `MainActivity.kt`, `BackgroundReliabilityManager.kt`, and `AppUpdateManager.kt`. |
| **`B-02` Frozen `server-bundle.cjs` Rebuild (`F-10`)** | **BLOCKED (frozen in workspace)** | Execute `npm run build && npm run bundle:android-assets` during local build / CI workflow and verify `embeddedRuntime.test.ts` + `fix007RuntimeAndSigning.test.ts` pass `13/13` (`311/311` total). |
| **`B-03` Release R8 Minification Verification (`F-11`)** | **OPEN (`isMinifyEnabled = false`)** | Enable `isMinifyEnabled = true` on Release once an Android SDK + `arm64-v8a` device test confirms Javet 6.0.4 + FFmpegKit 8.1.9 JNI integrity. |
| **`B-04` Physical Device & Live WhatsApp QA** | **NOT RUN** | Complete all checks in Section 9 and `DEVICE_TEST_PLAN.md` before pushing a release tag to `itsmecuya/CUYARA-Core`. |
