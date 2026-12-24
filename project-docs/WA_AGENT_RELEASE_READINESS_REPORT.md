# WA AGENT — Release Readiness Report

**Date**: 2026-12-24  
**App Name**: WA AGENT  
**Application ID / Namespace**: `wa.agent.cuya`  
**Version Name / Code**: `1.0.0` (`versionCode: 1`)  
**Overall Release Status**: **PARTIAL** (Web app ready & verified; Android APK packaging blocked by missing local toolchain and un-regenerated embedded assets)  
**Change Control**: Workspace-only modifications. No Git commits, pushes, tags, signing keys, or releases created.

---

## 1. Android Configuration Audit

| Field | Value / State | Status |
|---|---|---|
| `applicationId` / `namespace` | `wa.agent.cuya` | DONE |
| `versionName` / `versionCode` | `1.0.0` / `1` | DONE |
| `compileSdk` / `targetSdk` / `minSdk` | `36` / `36` / `26` | DONE |
| `app_name` (`strings.xml`) | `WA AGENT` | DONE |
| Notification channel | `wa_agent_runtime` / `WA AGENT Runtime Service` | DONE |
| `allowBackup` / `fullBackupContent` | `false` / `false` | DONE |
| `usesCleartextTraffic` | `false` (loopback exception via `network_security_config`) | DONE |
| Theme | `@style/Theme.WaAgent` | DONE |
| Bluetooth printer permissions | Removed cleanly in Phase 1 | DONE |
| Release signing guard | Fails fast when untracked `keystore.properties` / CI env vars missing | DONE |
| `cuyara-welcome.json` | `version: "1.0.0"`, `latestAppVersionCode: 1`, `WA AGENT` | DONE |
| `android/app/src/main/assets/bot-runtime/server-bundle.cjs` | **MISSING** | BLOCKED / NOT BUILT |
| `android/app/src/main/assets/web/index.html` | **STALE** (still contains old `CUYARA Core` title) | NEEDS REBUILD |
| Android Debug APK (`./gradlew assembleDebug`) | Toolchain unavailable (`java`, `javac`, `gradle`, `adb`, `ANDROID_HOME` unset) | **NOT RUN** |

---

## 2. Web / Node.js Quality Gate

| Check | Result |
|---|---|
| `tsc --noEmit` (`lint_applet`) | **PASSED (0 errors)** |
| `vite build` (`compile_applet`) | **PASSED** |
| Automated unit/integration tests (72+ checks) | **PASSED** (all active Phase 1–3, RVO, Forwarder, Studio, Security, Story, Navigation, Temp tests green) |
| Legacy `server/fix007RuntimeAndSigning.test.ts` | Legacy v1.2.0 / `com.cuyara.core` / `server-bundle.cjs` assertions remain outdated (not deleted) |
| Package manager normalization | `bun.lock` removed; npm standardized |
| Dev server runtime | Running cleanly on port `3000` (`0.0.0.0`) |

---

## 3. Required Steps Before Android Release Build

1. In a workstation or CI runner with **JDK 17+**, **Android SDK (API 36)**, and **Gradle 9.3.1**:
   - Regenerate `android/app/src/main/assets/bot-runtime/server-bundle.cjs`, `build-stamp.json`, and `android/app/src/main/assets/web/` so embedded runtime & WebView UI reflect WA AGENT v1.0.0 Phase 3.
   - Verify no stale `CUYARA Core` title remains in `android/app/src/main/assets/web/index.html`.
   - Run `./gradlew assembleDebug` and verify APK size, install, launcher icon/name, and notification channel.
2. Configure **permanent untracked signing credentials** (`android/keystore.properties` or CI env vars) — never commit signing keys to GitHub.
3. Run **real-device WhatsApp QA**:
   - Pairing (QR & pairing code), reconnect/disconnect, background reliability.
   - Studio Inbox (local archive, search, filters, media previews, read-receipt separation).
   - Private Chat Forwarder (multi-destination, contact rules, loop prevention, error states).
   - RVO (`.rvo`, `.vv`, `.vo`, `.viewonce`, `.readviewonce`, `.rvv`) using a second WhatsApp account for realistic incoming View Once media.
4. Update `cuyara-welcome.json` `ctaUrl` and `.github/workflows/*.yml` when switching to the standalone WA AGENT release channel.

---

## 4. Not Verified

- Android APK compilation, signing, Play/sideload installation, and Android Lint (`NOT RUN`).
- Physical device battery/foreground-service behavior under Android 15–17 6-hour `dataSync` limits (`NOT RUN`).
- Live WhatsApp end-to-end messaging, forwarding, and RVO CDN reupload (`NOT RUN`).
