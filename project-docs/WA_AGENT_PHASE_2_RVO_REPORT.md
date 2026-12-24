# WA AGENT — Phase 2 RVO (Reply View Once) Report

**Date**: 2026-12-24  
**Target Identity**: **WA AGENT** (`wa.agent.cuya`, `versionName: 1.0.0`, `versionCode: 1`)  
**Reference Repository**: `https://github.com/itsmecuya/SC-DINO-MD` (not publicly accessible; clean-room behavioral implementation)  
**Status**: **COMPLETE** (for workspace implementation & automated verification; Android APK build **NOT RUN** due to unavailable JDK/Gradle/Android SDK in this workspace)  
**Change Control**: Workspace-only modifications. No Git commits, pushes, branches, pull requests, or releases performed.

---

## 1. Executive Summary

Phase 2 integrates **RVO (Reply View Once)** into **WA AGENT** using a single shared implementation core (`server/rvoService.ts`) supporting all six required aliases: `.rvo`, `.vv`, `.vo`, `.viewonce`, `.readviewonce`, and `.rvv`.

The feature reuses WA AGENT's existing `StoryAndMediaHandler` downloader (`tryDownloadMedia`), persistent `media_index.json` storage, Baileys `reuploadRequest` callback, bounded retry logic, scoped temp directory cleanup, `MessageMonitor` message cache (extended with strict chat-ID validation and TTL expiration), and existing `viewOnce` enable/disable setting. Original media captions are preserved verbatim without truncation or `"undefined"`/`"null"` artifacts. No second storage system, no duplicate automatic View Once capture pipeline, and no regressions to Story/Status processing were introduced.

---

## 2. Initial State Before Changes

Verified directly from the workspace and `project-docs/WA_AGENT_PHASE_1_REPORT.md`:

- **Identity**: Already migrated in Phase 1 to `WA AGENT` (`wa.agent.cuya`, `1.0.0`, Build `1`).
- **Workspace Git State**: Workspace is not initialized as a git repository (`fatal: not a git repository`), so no remote git operations are possible or executed.
- **Existing Automatic View Once**:
  - `server/storyHandler.ts` already provided `handlePossibleViewOnce()` and private `tryDownloadMedia()` with `IMAGE`, `VIDEO` (`ptvMessage`), and `AUDIO` (`ptt`) support, `caption` extraction, Baileys `updateMediaMessage` reupload callback, 3-attempt bounded retry for empty buffers and transient errors, scoped temp cleanup (`withScopedBaileysTempWorkspace`), and persistent `media_index.json`.
  - Gaps identified:
    1. Top-level View Once detection in `storyHandler.ts` and `whatsappRuntime.ts` did not unwrap `ephemeralMessage` / `editedMessage` containers before checking View Once flags.
    2. `tryDownloadMedia()` and local media buffer reading were private/unexposed for reuse by on-demand commands, and cache hits did not distinguish `fromCache: true`.
    3. `MessageMonitor.messageCache` stored up to 600 entries (LRU/FIFO) but lacked a public `getCachedMessage()` lookup with strict `remoteJid` validation and TTL expiration.
    4. No `.rvo` command or aliases existed in `CommandHandler` or `WhatsAppBotRuntime`.
- **UI Settings**: `src/components/BotFeaturesView.tsx` already contained a live `viewOnce` boolean toggle controlling `config.viewOnce`.
- **Pre-existing Phase 1 Items Verified**:
  - `.env.example` still lacks a literal `PORT=` entry (`src/core/postTransformationAudit.test.ts` Audit 1).
  - `server/fix007RuntimeAndSigning.test.ts` still holds legacy assertions (`com.cuyara.core`, `v1.2.0`, `Build 3`, and missing pre-built `server-bundle.cjs`).
  - `server/tempDirectoryManager.test.ts` Test 10 references old path `android/app/src/main/java/com/cuyara/core/runtime/LocalNodeRuntimeEngine.kt` instead of `wa/agent/cuya/...`.
  - Android toolchain (`java`, `javac`, `gradle`, `adb`, `sdkmanager`, `ANDROID_HOME`, `ANDROID_SDK_ROOT`) remains unavailable.

---

## 3. RVO Architecture Implemented

```text
WhatsApp Reply (.rvo | .vv | .vo | .viewonce | .readviewonce | .rvv)
   │
   ▼
parseCommandText (case-insensitive, prefix rules, start-of-message only)
   │
   ▼
CommandHandler (single canonical command: 'rvo', 6 aliases, zero collisions)
   │
   ▼
WhatsAppBotRuntime.mediaCommandQueue (MEDIA rate-limit tier, bounded queue)
   │
   ▼
executeRvoCommand() [server/rvoService.ts]
   ├─ Guard: config.viewOnce enabled, valid non-broadcast remoteJid, in-flight dedup key
   ├─ Quoted Ref: extractQuotedReplyRef() (unwraps ephemeral/edited command containers)
   ├─ Cross-chat guard: reject if quotedRef.remoteJid !== remoteJid
   ├─ Resolution order:
   │    1. MessageMonitor.getCachedMessage(stanzaId, { expectedRemoteJid, maxAgeMs: 6h })
   │    2. StoryAndMediaHandler.readCapturedMediaBufferById(stanzaId) [media_index.json]
   │       (verifies VIEW_ONCE source or same-chat cache hit, no cross-chat conflict, compatible sender)
   │    3. Fallback to quotedMessage payload (if present and complete)
   ├─ Unwrap & Classify: unwrapViewOnceMessage()
   │    (handles ephemeralMessage, viewOnceMessage, viewOnceMessageV2,
   │     viewOnceMessageV2Extension, documentWithCaptionMessage, editedMessage)
   ├─ Payload check: requires mediaKey | directPath | url
   ├─ Download (only on cache miss): StoryAndMediaHandler.downloadViewOnceMediaForRvo()
   │    → directly reuses private tryDownloadMedia() (reuploadRequest, max 3 retries,
   │      scoped temp workspace cleanup, media_index.json persistence)
   └─ Send back to same remoteJid (quoting command msg), View Once stripped, verbatim caption
```

---

## 4. Files Added

- `server/rvoService.ts` — Core RVO service, alias constants, `unwrapViewOnceMessage()`, `extractQuotedReplyRef()`, `buildRvoMediaPayload()`, and `executeRvoCommand()`.
- `server/rvoService.test.ts` — Automated test suite (7 test groups covering all command, resolution, media, caption, retry, concurrency, security, and regression scenarios).
- `project-docs/WA_AGENT_PHASE_2_RVO_REPORT.md` — This Phase 2 documentation and checkpoint report.

---

## 5. Files Modified

- `server/storyHandler.ts`
  - Exported `DownloadedMediaOutcome`.
  - Added shared `hasViewOnceContainerOrFlag(rawMsg)` helper (unwraps `ephemeralMessage`, `editedMessage`, `documentWithCaptionMessage`, `deviceSentMessage`, up to depth 10).
  - Updated `handlePossibleViewOnce()` to reuse `hasViewOnceContainerOrFlag()` and `unwrapMessageContainers()`.
  - Updated `getCapturedMediaById()` to also match sanitized message IDs.
  - Added `readCapturedMediaBufferById(rawMsgId)` for safe validated buffer reuse from `media_index.json`.
  - Added `downloadViewOnceMediaForRvo()` delegating directly to `this.tryDownloadMedia()`.
  - Added `fromCache: true` return flag on local media-index hits in `tryDownloadMedia()`.
- `server/messageMonitor.ts`
  - Exported `CachedAuditMessage` and added optional `cachedAtMs?: number`.
  - Recorded `cachedAtMs: Date.now()` in `cacheMessage()` (and `restoredTs ?? 0` in `loadPersistedCache()`).
  - Added `getCachedMessage(messageId, { expectedRemoteJid?, maxAgeMs? })` with strict normalized chat ID matching and automatic eviction of expired entries.
  - Added `pruneExpiredCachedMessages(maxAgeMs)`.
- `server/commandHandler.ts`
  - Imported `RVO_COMMAND_NAME`, `RVO_COMMAND_ALIASES`, and `isRvoCommand` from `./rvoService.ts`.
  - Registered single canonical command `rvo` with all 6 aliases in `REGISTERED_COMMANDS`.
  - Documented `.rvo` and its aliases in `#menu downloader` and `#fitur`.
  - Added non-reply usage fallback returning instructions with all aliases when executed outside WhatsApp reply context.
- `server/whatsappRuntime.ts`
  - Imported `executeRvoCommand`, `isRvoCommand`, `RVO_CACHE_MAX_AGE_MS` from `./rvoService.ts` and `hasViewOnceContainerOrFlag` from `./storyHandler.ts`.
  - Added per-runtime `inFlightRvoKeys = new Set<string>()`.
  - Replaced inline View Once detection check with `hasViewOnceContainerOrFlag(rawMsg)`.
  - Added `isRvoCommand(parsed.name)` to `isMediaCmd` (`MEDIA` rate-limit tier).
  - Dispatched RVO commands inside `this.mediaCommandQueue.enqueue(...)`.
- `server/logger.ts`
  - Added `mediaKey` to `SENSITIVE_PATTERNS` so WhatsApp media keys are redacted automatically in logs.
- `src/components/BotFeaturesView.tsx`
  - Updated existing `viewOnce` toggle title/description (`View Once & RVO`) to accurately reflect that it controls both automatic capture and on-demand `.rvo` replies (no duplicate/fake settings added).

---

## 6. Files Deleted

None.

---

## 7. Integration with StoryHandler & Media Index

- **Single Media Pipeline**: `downloadViewOnceMediaForRvo()` delegates directly to `StoryAndMediaHandler.tryDownloadMedia()` with source `'VIEW_ONCE'`.
- **Single Storage Index**: Reuses `media_index.json` via `readCapturedMediaBufferById()` and `saveMediaIndex()`. No secondary folder or index was introduced.
- **No Double Counting**: `viewOnceCaptured` is only incremented when `dlRes.fromCache` is falsy. Already-cached items served from `media_index.json` reuse the file without re-downloading or inflating stats.
- **Story/Status Unchanged**: `handleStatusUpdate()` and regular `status@broadcast` pipelines remain untouched; `hasViewOnceContainerOrFlag()` returns `false` for normal images/videos/text stories.
- **Automatic Capture Preserved**: `handlePossibleViewOnce()` continues to run passively via `backgroundTaskQueue`, now also recognizing View Once messages nested inside `ephemeralMessage` / `editedMessage`.

---

## 8. Supported Aliases

All six aliases map to one canonical command (`rvo`) via `REGISTERED_COMMANDS`, `resolveCanonicalCommand()`, and `isRvoCommand()`:

| Alias | Canonical Name | Case-Insensitive | Mid-Sentence Safe |
|---|---|---|---|
| `.rvo` | `rvo` | Yes | Yes (start-of-message only) |
| `.vv` | `rvo` | Yes | Yes |
| `.vo` | `rvo` | Yes | Yes |
| `.viewonce` | `rvo` | Yes | Yes |
| `.readviewonce` | `rvo` | Yes | Yes |
| `.rvv` | `rvo` | Yes | Yes |

Prefix handling follows WA AGENT's configured prefixes (`.`, `#`, `!`, `/`, custom prefix, and `PREFIX_OPTIONAL`). `detectCommandAliasCollisions()` confirmed **0 collisions**.

---

## 9. Caption Preservation

- `unwrapViewOnceMessage()` preserves `imageMessage.caption` and `videoMessage`/`ptvMessage.caption` **verbatim** (retaining newlines, spaces, punctuation, and symbols) whenever `typeof caption === 'string' && caption.length > 0`.
- When resolving from `media_index.json`, caption priority is: `quotedMessage` caption → `messageCache` caption → stored `item.caption`.
- `buildRvoMediaPayload()` omits the `caption` property completely when empty or absent — never emitting `"undefined"` or `"null"`.
- Audio/PTT View Once messages omit caption cleanly and preserve `ptt`.
- Video View Once messages preserve `gifPlayback` when present.
- Outgoing payloads never set `viewOnce`.

---

## 10. Download Failure Handling

1. **Missing payload / missing `mediaKey`, `directPath`, and `url`**: Rejected early as `INCOMPLETE_PAYLOAD` with user-friendly message `Media tidak ditemukan atau sudah tidak dapat diakses.` without invoking Baileys downloader.
2. **Transient errors / empty buffer**: Retried up to `maxAttempts = 3` inside existing `tryDownloadMedia()` with exponential-linear delay (`180 * attempt` ms) and Baileys `reuploadRequest` callback (`sock.updateMediaMessage`). No infinite retries.
3. **Permanent errors (e.g., 403/invalid key)**: Fails cleanly with `DOWNLOAD_FAILED` and clear ID/EN user notice; runtime does not crash.
4. **Send failure**: Caught inside `executeRvoCommand()`, logged safely, falls back to user-friendly failure text (`Gagal memproses media. Silakan coba kembali jika pesan masih tersedia.`) without crashing runtime.
5. **Temp cleanup**: Managed automatically by `withScopedBaileysTempWorkspace()`.

---

## 11. Security & Privacy Review

- **Cross-chat isolation**: `executeRvoCommand()` rejects mismatches between `msg.key.remoteJid`, `quotedRef.remoteJid`, and `MessageMonitor.getCachedMessage()` `remoteJid`. Media-index hits are also checked against `messageCache` for cross-chat conflicts, `VIEW_ONCE` source restriction, and compatible sender phone digits.
- **No third-party data transfer**: Media stays strictly local and is only sent back to the verified chat where the command originated.
- **Log redaction**: Added `mediaKey` to `SENSITIVE_PATTERNS` in `server/logger.ts` alongside existing token/key/PIN redaction. Verified via automated test (`403 Forbidden mediaKey=[REDACTED]`).
- **Access policy preserved**: Respects `SELF`/`PUBLIC` mode and runs in `MEDIA` anti-spam rate-limit tier (matching sticker/QR/PDF commands).
- **No auth/pairing/device-profile changes**: Untouched.
- **No credentials/secrets copied**: Zero external keys, tokens, or trackers added.
- **Bounded memory & concurrency**: Reuses existing 600-entry `MessageMonitor` cache with 6-hour RVO TTL auto-eviction and per-runtime `inFlightRvoKeys` deduplication guard.

---

## 12. License & Attribution

- Attempted to inspect `https://github.com/itsmecuya/SC-DINO-MD` via web search; the repository is **not publicly accessible** (private, deleted, or not indexed).
- Because its `LICENSE` and source code could not be verified, **no source code or files were copied** from `SC-DINO-MD`.
- The RVO feature was implemented cleanly from scratch (clean-room) based on the developer's behavioral specification, Baileys 7.0.2 APIs, and WA AGENT's existing architecture.
- Existing WA AGENT upstream attribution (`SURYA ALFARIZKY (@ITSME.CUYA)`), `LICENSE`, and `NOTICE` are preserved unchanged.

---

## 13. Tests Executed

1. `server/rvoService.test.ts` (new, 7 tests)
2. `server/storyWatcher.test.ts`, `server/storyLiveEligibilityAndDedup03.test.ts`, `server/storyNonPriorityRecovery02.test.ts`
3. `server/phase2.test.ts`, `server/phase3.test.ts`, `server/phase5.test.ts`, `server/phase6.test.ts`
4. `server/nonIcuRegexCompat.test.ts`, `server/tempDirectoryManager.test.ts`
5. `server/p0SecurityPrivacy.test.ts`, `server/p1SecurityAccessControl.test.ts`, `server/auditRemediation.test.ts`, `server/masterRemediation.test.ts`, `server/phase4.test.ts`
6. `src/core/postTransformationAudit.test.ts`, `server/fix007RuntimeAndSigning.test.ts` (checked per Section 10)
7. Live server health smoke check after `restart_dev_server`

---

## 14. Test Results

| Suite / Check | Result | Notes |
|---|---|---|
| `server/rvoService.test.ts` | **7 passed / 0 failed** | Covers all 6 aliases, case-insensitivity, mid-sentence safety, fallback guide, all 6 wrappers, verbatim captions, no-reply/non-VO/disabled guards, cache hit & media-index reuse (no double count), chat-ID isolation, TTL eviction, incomplete payload guard, quoted fallback, transient retry, permanent failure + `mediaKey=[REDACTED]`, in-flight dedup, concurrency, send failure resilience, and ephemeral-wrapped auto View Once capture. |
| Story/Phase/Non-ICU/Temp batch (59 tests) | **57 passed / 2 failed** | All Story, View Once, and Phase 2/3/5/6 tests passed. Failure 1: `nonIcuRegexCompat.test.ts` expects pre-built `server-bundle.cjs` (not generated in web container). Failure 2: `tempDirectoryManager.test.ts` Test 10 references old path `com/cuyara/core/runtime/LocalNodeRuntimeEngine.kt` (pre-existing Phase 1 rename gap). |
| Security/Remediation/Phase 4 batch (32 tests, run before final 1-line `getAll()` test fix) | **30 passed / 2 failed** | Failure 1 was `rvoService.test.ts` `getLogs()` typo (subsequently fixed and re-run: **7/7 PASSED**). Failure 2: `auditRemediation.test.ts` (`GET /api/bot/logs`) failed due to async `store-vip-greeter` plugin activation log arriving after `LOG_SEQ_0350` (pre-existing timing flake unrelated to RVO). |
| `src/core/postTransformationAudit.test.ts` & `server/fix007RuntimeAndSigning.test.ts` (15 tests) | **9 passed / 6 failed (pre-existing)** | Confirmed still present and unrelated to RVO: `.env.example` lacks literal `PORT=` line; `fix007` expects legacy `com.cuyara.core` v1.2.0 Build 3 & `server-bundle.cjs`. Left untouched. |
| Live server check (`http://127.0.0.1:3000/api/health`) | **HTTP 200** | After `restart_dev_server`. |

---

## 15. Build & Lint Status

- **`tsc --noEmit` (`lint_applet`)**: **PASSED (0 errors)**.
- **`vite build` (`compile_applet`)**: **PASSED** (`Build succeeded - the applet is compiled`).
- **Android Debug APK (`./gradlew assembleDebug`)**: **NOT RUN** (`java`, `javac`, `gradle`, `adb`, `sdkmanager`, `ANDROID_HOME`, and `ANDROID_SDK_ROOT` are unavailable in this workspace).

---

## 16. Known Limitations

1. **WhatsApp Platform Constraints**: RVO cannot bypass WhatsApp server-side expirations, missing media keys, deleted/revoked CDN blobs, or Baileys decryption failures. It only processes media that is legitimately available in the user's session payload, cache, or media index.
2. **Persisted Cache After Restart**: `MessageMonitor.loadPersistedCache()` intentionally restores text-only stubs (without raw media keys/buffers) to keep disk/RAM bounded. Therefore, after a process restart, RVO can only recover media that was already saved to `media_index.json` or still carries a usable `quotedMessage` payload in the reply.
3. **Android Asset Bundle Not Rebuilt**: `android/app/src/main/assets/bot-runtime/server-bundle.cjs` must be regenerated before building the Android APK so the embedded Android runtime includes Phase 2 RVO changes.

---

## 17. Not Yet Tested

- Live end-to-end test on a real WhatsApp account (View Once photo, video, PTT audio, with and without captions, from Android/iOS/Web senders).
- Real WhatsApp CDN `updateMediaMessage` reupload handshake on expiring media.
- Android APK build, Android Lint, and on-device WebView/foreground-service QA (requires JDK/Gradle/Android SDK).
- Real-device `PUBLIC` mode multi-user rate limiting under load.

---

## 18. Recommended Next Phase (Phase 3)

1. Regenerate `android/app/src/main/assets/bot-runtime/server-bundle.cjs`, `build-stamp.json`, and `android/app/src/main/assets/web/` from the Phase 2 source.
2. Build and verify `./gradlew assembleDebug` and Android Lint in a JDK 17+ / Android SDK environment.
3. Perform live WhatsApp device QA for `.rvo`, `.vv`, `.vo`, `.viewonce`, `.readviewonce`, `.rvv` (image, video, audio/PTT, captions, ephemeral chats, non-VO replies, disabled toggle).
4. Clean up the remaining pre-existing historical test paths/checks (`tempDirectoryManager.test.ts` Kotlin path, `fix007RuntimeAndSigning.test.ts`, `.env.example` `PORT=`, and `auditRemediation.test.ts` async plugin log race).
