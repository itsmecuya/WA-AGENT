# WA AGENT — Storage Consent & RVO Regression Test Report

**Date**: 2026-12-24  
**Test Runner**: `npx tsx --test` (Node.js native test runner via `tsx`)

## 1. Automated Test Suite Results
Command executed:
```bash
npx tsx --test server/studioStorageConsent.test.ts server/studioMediaArchive.test.ts server/studioArchive.test.ts server/rvoCompatibility.test.ts server/rvoService.test.ts server/privateChatForwarder.test.ts server/phase3Integration.test.ts server/p0SecurityPrivacy.test.ts server/p1SecurityAccessControl.test.ts server/securityAuditRegression.test.ts server/nonIcuRegexCompat.test.ts server/tempDirectoryManager.test.ts
```
**Result**: **56/56 PASS** (0 failed, 0 skipped, ~27.6s)

### New Storage Consent Tests (`server/studioStorageConsent.test.ts` — 3/3 PASS)
1. `NEAR_LIMIT` (at 90%) and `FULL` (on overflow) warnings trigger without deleting ANY existing file; `dismissStorageWarning()` preserves all files and persists `FULL` + `dismissedAtMs` across reload.
2. `approveMediaCleanup()` rejects path traversal (`../../etc/passwd`), deletes ONLY selected oldest-first Studio-owned files, frees exact bytes, preserves FULL message record & metadata (`caption` after edit, `timestampMs`, `senderName`, `quoted`, `editedAtMs`, `revokedAtMs`, `reactions`, `mediaMimeType`, `mediaSizeBytes`, `mediaSha256`), marks `RETENTION_REMOVED` / `EXPIRED`, is idempotent on repeat calls, and persists across reload.
3. Tightening `updateRetention({ maxAgeDays: 7, maxMessagesPerChat: 1, maxConversations: 1 })` preserves all 4 old (200-day) conversations, messages, and media files across reload; items appear flagged `olderThanRetention: true` inside `cleanupPreview`.

### New RVO Compatibility Tests (`server/rvoCompatibility.test.ts` — 3/3 PASS)
1. All 6 aliases (`.rvo`, `.vv`, `.vo`, `.viewonce`, `.readviewonce`, `.rvv`) route via single handler.
2. Same-chat LID ↔ PN `remoteJidAlt` cache hit recovers full View Once image + caption while cross-chat lookup stays blocked (`JID_MISMATCH`).
3. Honest canonical `outcomeCode` (`INCOMPLETE_PAYLOAD`, `PRIVACY_RESTRICTED`, `INVALID_REPLY_CONTEXT`) and `cacheReason=NOT_IN_CACHE` logging with zero raw `mediaKey=` leakage.

### Android Packaging & Signing Regression (`server/fix007RuntimeAndSigning.test.ts`)
- Run **sequentially** after `npm run build && npm run bundle:android-assets`:
- **Result**: **9/9 PASS**

## 2. Build, Typecheck & Asset Bundling
- `compile_applet` (Vite build): **PASS**
- `lint_applet` (`tsc --noEmit`): **PASS (0 errors)**
- `npm run build && npm run bundle:android-assets`: **PASS**
  - `server-bundle.cjs`: **16.14 MB**, `sha=3de9a42ee3137288`, `app=1.0.0#1`
  - `project.zip`: **214 entries** (10192.2 KB)

## 3. Live Local HTTP Smoke Tests (`http://127.0.0.1:3000`)
| Request | Status | Notes |
| :--- | :--- | :--- |
| `GET /` | `200` | Web app served |
| `GET /api/health` | `200` | Runtime healthy |
| `GET /api/bot/studio/conversations` | `200` | `schema=2`, `hasWarning=true`, `hasPreview=true`, `neverReadReceipts=true` |
| `GET /api/bot/studio/storage/cleanup-preview` | `200` | `level=NONE`, `maxBytes=157286400`, `candidates=1` |
| `POST /api/bot/studio/storage/warning/dismiss` | `200` | Preserves all files |
| `POST /api/bot/studio/storage/cleanup/approve` (`confirmed: false`) | `400` | Enforces explicit consent |
| `POST /api/bot/studio/storage/cleanup/approve` (`recordIds: ["../../etc/passwd"]`) | `400` | Blocks traversal |
| `GET /api/bot/studio/media/..%2F..%2Fetc%2Fpasswd/file` | `400` | Blocks traversal |
| `GET /api/bot/private-forwarder` | `200` | Forwarder endpoint healthy |
| `GET /api/bot/store` | `404` | Legacy store route absent |

## 4. Security & Integrity Scans
- `.readMessages(` in `server/studioArchive.ts` / `src/components/StudioInboxView.tsx`: **0 code calls** (comments only).
- `enforceMediaStorageBudget` / `STORAGE_LIMIT_EVICTED`: **0 matches**.
- `messagesById.delete(` in `server/studioArchive.ts`: **1 match** (strictly inside manual `deleteConversation()`).
- Raw `mediaKey` logging in `server/rvoService.ts` / `server/studioArchive.ts`: **0 matches**.
- Local `SC-DINO-MD` / `rvoStore` copies: **0 matches**.

## 5. Explicitly Not Run
- **APK BUILD**: NOT RUN (no `java`/`gradle`/`adb`/Android SDK in container).
- **LIVE WHATSAPP QA**: NOT RUN (no live WhatsApp pairing/session/messages used).
- **SC-DINO-MD direct source comparison**: NOT RUN (comparison repository unavailable publicly).
