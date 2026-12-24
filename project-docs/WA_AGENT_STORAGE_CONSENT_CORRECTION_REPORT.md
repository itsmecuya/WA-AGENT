# WA AGENT — Storage Consent Correction Report

**Date**: 2026-12-24  
**Scope**: Local workspace only (no remote GitHub changes, no WhatsApp session changes)

## 1. Root Causes Found (Before Correction)
1. **Silent media eviction (`server/studioArchive.ts`)**: `enforceMediaStorageBudget()` automatically unlinked oldest Studio-owned media files whenever `used + incomingBytes > maxMediaStorageMb`, marking them `mediaDownloadStatus: 'SKIPPED'` / `mediaErrorCode: 'STORAGE_LIMIT_EVICTED'` with zero user consent.
2. **Automatic message-record deletion (`server/studioArchive.ts`)**: `applyRetentionLimits()` automatically deleted entire message records (and unlinked their media) and pruned conversations when exceeding `maxAgeDays`, `maxMessagesPerChat`, or `maxConversations`.

## 2. Changes Implemented

### A. Shared Types (`server/types.ts`, `src/core/autoReadStoryTypes.ts`)
- Added `'RETENTION_REMOVED'` to `StudioMediaDownloadStatus`.
- Added `StudioStorageWarningLevel`, `StudioStorageWarningState`, `StudioMediaStorageKindUsage`, `StudioStorageCleanupCandidate`, `StudioStorageCleanupPreview`, and `StudioMediaCleanupApprovalResponse`.
- Extended `StudioMediaStorageStats` with `maxBytes`, `usageRatio`, `retentionRemovedCount`, `unavailableCount`, `oldestMediaAtMs`, `breakdownByKind`, `warning`, and `cleanupPreview`.

### B. Backend Consent Engine (`server/studioArchive.ts`)
- **Removed** `enforceMediaStorageBudget()` and replaced it with non-destructive `evaluateStorageBudgetForIncoming()`:
  - Warns `NEAR_LIMIT` at `>= 85%` of storage capacity.
  - Warns `FULL` when incoming media would exceed capacity, halts auto-saving that new blob with `STORAGE_LIMIT_APPROVAL_REQUIRED`, and **never deletes any existing file**.
  - Persists `storageWarning` (including `dismissedAtMs`) in `studio_archive.json`.
  - Bug caught & fixed during testing: passive `refreshStorageWarningFromUsage()` after reload previously downgraded a persisted `FULL` warning (at 90% disk usage) down to `NEAR_LIMIT` and cleared `dismissedAtMs`. Now `FULL` and its dismissal remain preserved until usage drops below 85%, user approves cleanup, or user raises the storage limit.
- **Separated message retention from media retention**:
  - `applyRetentionLimits()` no longer deletes message records, conversations, or media files. It only refreshes capacity warnings so eligible media appear in the reviewable cleanup preview.
  - Manual `deleteConversation()` and `clearArchive()` remain strictly user-initiated.
- **Added explicit consent methods**:
  - `getStorageCleanupPreview()` — oldest-first list of Studio-owned files, per-kind breakdown, and ref-count-aware `estimatedBytesFreed`.
  - `dismissStorageWarning()` — persists dismissal, keeps ALL files intact, halts eviction.
  - `approveMediaCleanup({ recordIds })` — concurrency-guarded (`cleanupInProgress` mutex), idempotent, rejects path traversal, ref-counted blob unlinking, strictly scoped to `studioMediaDir`.
- **Full message & metadata preservation**:
  - Cleanup detaches only `mediaLocalPath` and marks `mediaDownloadStatus: 'RETENTION_REMOVED'`, `mediaAvailability: 'EXPIRED'`, `mediaErrorCode: 'RETENTION_REMOVED'`, `mediaUnavailableReason: 'Media telah dibersihkan sesuai kebijakan retensi.'`.
  - Preserves `textContent`, `caption`, `timestampMs`, `senderId`, `senderName`, `participantJid`, `messageId`, `quoted`, `editedAtMs`, `revokedAtMs`, `reactions`, `mediaFileName`, `mediaMimeType`, `mediaSizeBytes`, `mediaDurationSec`, and `mediaSha256`.
  - `resolveMediaAvailability()` and `hydrateRecord()` preserve `RETENTION_REMOVED` across reloads without overwriting the reason with a generic failure message.

### C. Runtime & API (`server/whatsappRuntime.ts`, `server/apiController.ts`, `src/core/controlApiClient.ts`)
- `GET /api/bot/studio/storage/cleanup-preview`
- `POST /api/bot/studio/storage/warning/dismiss`
- `POST /api/bot/studio/storage/cleanup/approve` — requires `{ confirmed: true }` (`400` otherwise), validates `recordIds` against path traversal (`400`), returns `409` on concurrent cleanup run.
- `PUT /api/bot/studio/media-settings` now returns updated `mediaStats` alongside `mediaSettings`.

### D. Studio UI (`src/components/StudioInboxView.tsx`)
- Added capacity warning banner (`NEAR_LIMIT` / `FULL`) with **`Tinjau Media` / `Review Media`** and **`Batalkan` / `Cancel`** actions (no ambiguous "OK").
- Added Storage Review & Consent modal displaying used/max capacity bar, total saved count, per-kind breakdown, oldest media date, retention policy, estimated bytes freed, oldest-first selectable candidate list, explicit preservation notice, **`Batalkan` / `Cancel`**, and **`Setujui Penghapusan` / `Approve Deletion`**.
- Updated Settings modal with capacity bar, retention count, and **`Tinjau Media`** button.
- Updated message bubble fallback to clearly distinguish **`RETENTION_REMOVED`** (no retry button) from **`FAILED`** (retry button shown) and **`UNAVAILABLE`**.

## 3. Verification
- Static checks: `grep` confirmed zero `enforceMediaStorageBudget`, zero `STORAGE_LIMIT_EVICTED`, zero automatic `messagesById.delete(...)` outside manual `deleteConversation()`, and zero `.readMessages(...)` calls in Studio modules.
- Automated tests: `server/studioStorageConsent.test.ts` (3/3 PASS) plus full 12-file suite (`56/56 PASS`).
- Live HTTP smoke tests confirmed `GET /api/bot/studio/storage/cleanup-preview` (`200`), `POST /api/bot/studio/storage/warning/dismiss` (`200`), unconfirmed approval rejected (`400`), traversal approval rejected (`400`).
- **APK BUILD**: NOT RUN (Android toolchain absent in environment).
- **LIVE WHATSAPP QA**: NOT RUN (no real WhatsApp session used).
