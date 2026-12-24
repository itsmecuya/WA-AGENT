# WA AGENT — Studio Synchronization Recovery Report

**Date**: 2026-12-24  
**Scope**: `WhatsApp Events → Normalizer → Archive Queue → Persistence → API → Studio UI`

## 1. Initial State (Live Preview Read-Only Snapshot)
Verified via `GET /api/bot/studio/conversations` and `GET /api/bot/studio/conversations/130533099106493%40lid/messages?limit=50`:
- `totalConversations`: `3` (all `@lid`: `130533099106493@lid`, `103337399738584@lid`, `97406284726375@lid`)
- `totalMessages`: `13` (11 in `130533099106493@lid` including incoming & outgoing texts, `.rvo`, `.menu`, replies, and 4 images)
- `historySyncStatus`: `{ supported: true, fullHistoryEnabled: false, syncedMessageCount: 0 }`
- After dev-server restart (preserving auth/data), all `3` conversations and `13` messages persisted identically and the live socket reconnected on probe 1 (`CONNECTED` / `VALID`).

## 2. Files Inspected
- `server/whatsappRuntime.ts` (`messages.upsert`, `messages.update`, `messages.reaction`, `messaging-history.set`, `connection.update`, `setDefaultMediaDownloader`)
- `server/studioArchive.ts` (`archiveMessage`, `setDefaultMediaDownloader`, `pumpDownloadQueue`, `applyRetentionLimits`, `getConversations`, `getMessages`)
- `server/apiController.ts`
- `src/components/StudioInboxView.tsx`

## 3. Pipeline Verification
- **Incoming & outgoing messages**: Both `messages.upsert` (`notify` and `append`) and bot-own outgoing messages (`whatsappRuntime.ts:7924-7936`) are archived and enqueued if media is `QUEUED`.
- **Deduplication & late metadata merge**: Keyed strictly on `(chatId, messageId)` (`studioArchive.ts:1288-1383`); late captions, quoted context, `pushName`, `participantJid`, file size, and duration merge without overwriting existing data or resetting `openedInStudio`.
- **Rapid burst ordering & pagination**: Tuple cursor `(beforeTimestampMs, beforeMessageId)` prevents dropped/duplicated messages on 1-second timestamp ties (verified by automated test).
- **Edit / revoke / reaction**: Mirrored via `messages.upsert` protocol handling, `messages.update` (`REVOKE` / `EDIT` / `message === null`), and `messages.reaction`. Revoked messages stay preserved locally with `revokedAtMs`.
- **Reconnect queue recovery — FIXED**: `StudioArchiveStore.setDefaultMediaDownloader(fn)` (`server/studioArchive.ts:896-921`) previously stored `fn` without re-binding waiting jobs in `pendingQueue` or resuming in-memory `QUEUED` records after a reconnect. It now re-binds waiting jobs to the fresh socket downloader, re-queues any in-memory `QUEUED` normal-media records (deduplicated against `inFlightDownloads` & `pendingQueue`), and pumps the queue automatically.
- **History sync honesty**: `syncFullHistory: false` is kept intentionally to avoid large initial sync bursts on Android/Preview; `messaging-history.set` ingests up to 200 messages per batch (`sourceType: 'HISTORY_SYNC'`). Full pre-pairing history is **not** claimed.
- **Storage consent preserved**: `applyRetentionLimits()` never deletes messages or media automatically; `updateRetention()` flags retention-aged media in `cleanupPreview` awaiting explicit user approval.

## 4. Testing & Live Preview QA
- **Automated tests**: `studioArchive.test.ts`, `studioMediaArchive.test.ts`, `studioStorageConsent.test.ts` (including new reconnect resume test) passed inside 57/57.
- **Live Preview QA (read-only)**: Confirmed 3 conversations, 13 messages, incoming/outgoing mirroring, and 100% persistence across restart.
- **Manual verification still needed (no real messages sent by agent)**: Send fresh test text (short + long), video, voice note, audio, document, sticker, edit, and revoke to confirm live end-to-end rendering for every non-image type.

## 5. Changed Files
- `server/studioArchive.ts`
- `server/studioStorageConsent.test.ts`
