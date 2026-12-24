# WA AGENT — Runtime Regression Report

**Date**: 2026-12-24  
**Scope**: Full verification after RVO diagnostics fix, Claude patch audit, and Studio reconnect media-queue resume

## 1. Build, Typecheck & Android Asset Bundling
| Check | Result | Evidence |
| :--- | :--- | :--- |
| `compile_applet` (Vite) | **PASS** | Built cleanly |
| `lint_applet` (`tsc --noEmit`) | **PASS** | 0 errors |
| `npm run build && npm run bundle:android-assets` | **PASS** | `server-bundle.cjs` **16.14 MB**, `sha=289492e6a4eff3c9`, `app=1.0.0#1`, **214 zip entries** (10192.8 KB) |
| Android APK Build (`java`/`gradle`/`adb`/`ANDROID_HOME`) | **NOT RUN** | Toolchain absent (`NO_ANDROID_TOOLCHAIN`, `ANDROID_HOME=unset`) |

## 2. Automated Test Suites
1. **Primary 12-file suite** (`npx tsx --test`):
   - `studioStorageConsent.test.ts`, `studioMediaArchive.test.ts`, `studioArchive.test.ts`, `rvoCompatibility.test.ts`, `rvoService.test.ts`, `privateChatForwarder.test.ts`, `phase3Integration.test.ts`, `p0SecurityPrivacy.test.ts`, `p1SecurityAccessControl.test.ts`, `securityAuditRegression.test.ts`, `nonIcuRegexCompat.test.ts`, `tempDirectoryManager.test.ts`
   - **Result**: **57/57 PASS** (0 fail, ~29.2s)
2. **Android packaging & signing** (`server/fix007RuntimeAndSigning.test.ts`):
   - Run sequentially after bundling.
   - **Result**: **9/9 PASS**
3. **Reconnect, resilience, story & media reliability** (6 files):
   - `connectionResilience.test.ts`, `fix009Reconnect.test.ts`, `sessionPersistenceRecovery02.test.ts`, `runtimeLifecycleRecovery.test.ts`, `storyWatcher.test.ts`, `mediaReliability02.test.ts`
   - **Result**: **29/30 PASS, 1 FAIL**
   - **Failing test (pre-existing legacy path, NOT caused by this turn, NOT deleted)**:
     - `server/runtimeLifecycleRecovery.test.ts:514` (`Scenario 10`) attempts to read `/android/app/src/main/java/com/cuyara/core/runtime/LocalNodeRuntimeEngine.kt` (`ENOENT` because package was refactored to `wa/agent/cuya`).

## 3. Live Preview Session & HTTP Smoke Tests
- After `restart_dev_server` (zero auth/session edits):
  - Probe 1 (`1.5s`): `connectionState: "CONNECTED"`, `unifiedConnectionState: "CONNECTED"`, `sessionState: "VALID"`, `runtimeState: "RUNNING"`, `botOperational: true`, `messageListenerAttached: true`
  - Studio archive intact: `totalConversations: 3`, `totalMessages: 13`, `usedBytes: 215093`, `savedCount: 2`, `unavailableCount: 2`, `warning: "NONE"`
- HTTP Smoke Tests (`http://127.0.0.1:3000`):
  - `GET /` → `200`
  - `GET /api/health` → `200`
  - `GET /api/bot/studio/conversations` → `200`
  - `GET /api/bot/studio/storage/cleanup-preview` → `200`
  - `POST /api/bot/studio/storage/cleanup/approve` (`confirmed: false`) → `400`
  - `POST /api/bot/studio/storage/cleanup/approve` (traversal ID) → `400`
  - `GET /api/bot/studio/media/..%2F..%2Fetc%2Fpasswd/file` → `400`
  - `GET /api/bot/private-forwarder` → `200`
  - `GET /api/bot/store` → `404`

## 4. Security & Integrity Guarantees
- Auth/pairing state untouched; active paired session preserved.
- `browser: Browsers.ubuntu('Chrome')` preserved (Claude patch rejected).
- Zero `.readMessages()` calls in Studio archive/UI.
- Zero automatic message or media deletion without explicit user consent.
- Zero `mediaKey` logging or View Once bypass.
- No git commit/push/branch/PR/remote edits made.

## 5. Changed Files in This Recovery Pass
- `server/rvoService.ts`
- `server/whatsappRuntime.ts`
- `server/studioArchive.ts`
- `server/rvoCompatibility.test.ts`
- `server/studioStorageConsent.test.ts`
- `project-docs/WA_AGENT_RVO_ROOT_CAUSE_REPORT.md`
- `project-docs/WA_AGENT_RVO_PATCH_AUDIT_REPORT.md`
- `project-docs/WA_AGENT_STUDIO_SYNC_RECOVERY_REPORT.md`
- `project-docs/WA_AGENT_MEDIA_ARCHIVE_VALIDATION_REPORT.md`
- `project-docs/WA_AGENT_RUNTIME_REGRESSION_REPORT.md`
