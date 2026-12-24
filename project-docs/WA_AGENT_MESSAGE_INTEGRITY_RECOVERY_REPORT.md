# WA AGENT — Message Integrity Recovery Report

**App:** WA AGENT (`wa.agent.cuya`, v1.0.0 Build 1)  
**Scope:** End-to-end message pipeline audit & recovery (`WhatsApp Event → Runtime Listener → Normalization → Persistence → Local Archive → API → Pagination → Studio Renderer`)  
**Status Summary:** **PASS (automated tests, static checks, local runtime smoke checks)** · **APK BUILD: NOT RUN** · **LIVE WHATSAPP QA: NOT RUN**

---

## 1. Initial Problems Identified

1. **Bot-sent outgoing messages were dropped before Studio archiving.** `server/whatsappRuntime.ts` returned early on `commandHandler.isBotOwnMessageId(msg.key.id)` before calling `studioArchive.archiveMessage()`.
2. **Edits, revokes, and reactions were not mirrored to Studio.**
   - `handlePossibleProtocolOrEdit()` ran before `studioArchive.archiveMessage()` and filtered non-priority chats out inside `MessageMonitor`.
   - `messages.update` never forwarded `EDIT` or `REVOKE` events to `StudioArchiveStore`.
   - No `sock.ev.on('messages.reaction', ...)` listener existed.
3. **Pagination timestamp-tie data loss bug.** `StudioArchiveStore.getMessages()` filtered with `rec.timestampMs >= beforeTs`. Because WhatsApp `messageTimestamp` has 1-second resolution, sibling messages sharing the exact same second were silently skipped when loading older pages.
4. **Late-arriving metadata was ignored on re-upsert.** `archiveMessage()` returned immediately if `recordId` already existed, leaving empty captions, quoted context, filenames, or durations unpopulated.
5. **No `messaging-history.set` listener existed.** Pre-pairing history was not ingested even when WhatsApp/Baileys delivered sync batches.

---

## 2. Root Causes

- `StudioArchiveStore` was originally hooked only at a single live-upsert call site after protocol/edit/bot-own early returns.
- Cursor pagination relied on a scalar `timestampMs` instead of a composite `(timestampMs, messageId)` tuple.
- Re-upsert deduplication skipped non-destructive field merging.

---

## 3. Modified Files

- `/server/types.ts` — Added additive fields on `StudioMessageRecord` (`participantJid`, `pushName`, `editedAtMs`, `revokedAtMs`, `isSystem`, `reactions`, `sourceMeta.sourceType: 'HISTORY_SYNC'`), `StudioMessageCursor`, `StudioHistorySyncStatus`, and `nextCursor` on `StudioMessagesResponse`.
- `/src/core/autoReadStoryTypes.ts` — Mirrored the updated Studio interfaces for frontend TypeScript parity.
- `/server/studioArchive.ts` — Upgraded to schema v2 (additive migration preserving existing archives), implemented late-metadata merge, `applyEditedMessage()`, `applyRevokedMessage()`, `applyReaction()`, composite tuple cursor pagination (`beforeTimestampMs`, `beforeMessageId`), and honest `historySyncStatus`.
- `/server/whatsappRuntime.ts` — Wired bot-own outgoing archive (without command-loop risk), protocol edit/revoke/reaction mirroring for **all** chats across `messages.upsert` and `messages.update`, `messages.reaction` listener, bounded `messaging-history.set` ingestion (preserving `syncFullHistory: false`), and listener disposal on socket close.
- `/server/apiController.ts` — Extended `GET /api/bot/studio/conversations/:chatId/messages` to accept `beforeMessageId`.
- `/src/core/controlApiClient.ts` — Added `beforeMessageId` parameter to `getStudioMessages()`.
- `/src/components/StudioInboxView.tsx` — Switched to `(beforeTimestampMs, beforeMessageId)` cursor pagination with scroll-position preservation (`scrollHeight` delta), displayed `diedit`/`edited`, `Dihapus di WhatsApp` (retaining local copy), reaction chips, and honest history sync note.

---

## 4. Read-Only & Session Safety Guarantees

- `StudioArchiveStore` holds **no** `WASocket` reference and contains **0** calls to `.readMessages()` (verified by grep and unit tests).
- `StudioInboxView.tsx` contains **0** calls to `readMessages()` and provides **no** message composer.
- `openedInStudio` remains strictly local.
- `syncFullHistory` remains `false` so existing pairing/session behavior and Android memory usage are not altered. Any history batches WhatsApp delivers naturally via `messaging-history.set` are ingested in bounded, deduplicated slices (`slice(-200)`).

---

## 5. Verification Results

| Check | Result | Notes |
| --- | --- | --- |
| `npx tsx --test server/studioArchive.test.ts` | **PASS** (3/3) | Dedup, filters, `openedInStudio`, traversal defense, demo isolation |
| `npx tsx --test server/studioMediaArchive.test.ts` | **PASS** (5/5) | Timestamp-tie cursor pagination (5 identical-second msgs, zero drops/dups), late merge, edit/revoke/reaction, reload |
| `tsc --noEmit` (`lint_applet`) | **PASS** | 0 errors |
| `compile_applet` / `npm run build` | **PASS** | Vite production bundle built cleanly |
| `npm run bundle:android-assets` | **PASS** | `server-bundle.cjs` 16.12 MB (`sha=3b2b467dea6cd48f`), 213 zip entries |
| Live local API `/api/bot/studio/conversations` | **PASS** | `schema=2`, `hasHistorySync=true`, `neverReadReceipts=true` |
| Android APK build | **NOT RUN** | `java`, `gradle`, `adb`, Android SDK not installed in workspace |
| Live WhatsApp device QA | **NOT RUN** | No real WhatsApp account/messages used during automated audit |

---

## 6. Honest Limitations & Remaining Risks

- **Pre-pairing history:** Because `syncFullHistory: false` is preserved for Android stability and session safety, Studio reliably mirrors messages from active runtime connection onward plus any batches delivered by WhatsApp. Complete pre-pairing history is not guaranteed and is never fabricated.
- **Live WhatsApp verification:** Real-device `messages.upsert`, `messages.update`, `messages.reaction`, and `messaging-history.set` payload variations must be validated manually with a paired test account on Android.
