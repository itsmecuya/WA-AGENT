# WA AGENT — RVO Root Cause Report

**Date**: 2026-12-24  
**Scope**: Existing paired Preview session (`botId=default`, Baileys `7.0.2`)

## 1. Initial State (Live Preview Evidence)
Observed in live Preview logs (`GET /api/bot/logs?limit=120`) before this fix:
- `[2026-12-24T17:38:46.063Z][WARN][VIEW_ONCE] RVO payload media tidak lengkap atau media key hilang (tipe=IMAGE, source=QUOTED_PAYLOAD, cacheHit=false, cacheReason=NOT_IN_CACHE).`
- `[2026-12-24T17:38:46.361Z][INFO][COMMAND] Perintah RVO .rvo selesai [queue=1ms, exec=299ms, total=311ms].`

## 2. Files Inspected
- `server/rvoService.ts`
- `server/whatsappRuntime.ts` (`executeRvoCommand` call site, `messages.upsert`, `isBotOwnMessageId`)
- `server/messageMonitor.ts` (`messageCache`, `inspectCacheLookup`, `loadPersistedCache`)
- `server/storyHandler.ts` (`downloadViewOnceMediaForRvo`)
- `server/rvoCompatibility.test.ts` & `server/rvoService.test.ts`

## 3. Verified Root Causes Found
1. **Misleading completion log (`server/whatsappRuntime.ts:8764-8795`) — FIXED**:
   - The command queue discarded the return value of `executeRvoCommand()` and always emitted `INFO [COMMAND] Perintah RVO .rvo selesai`, even when RVO failed with `INCOMPLETE_PAYLOAD`, `NOT_FOUND`, `DOWNLOAD_FAILED`, or `DISABLED`.
2. **Cache miss / unavailable original View Once message (`cacheReason=NOT_IN_CACHE`)**:
   - Live Preview `.rvo` at `17:38:46Z` replied to a View Once image whose original message was not in `messageCache` (e.g., sent before runtime restart, evicted past 600-entry FIFO cap, or expired past 6-hour TTL).
   - `message_audit_cache.json` intentionally strips raw media payloads (`mediaKey`, `directPath`, `url`) on persistence for secret hygiene.
3. **WhatsApp multi-device View Once privacy restriction**:
   - Quoted replies to View Once messages routinely omit `mediaKey`, `directPath`, and `url` in `contextInfo.quotedMessage`. Without a valid cached original message or media-index entry, `QUOTED_PAYLOAD` has `hasMediaPayload: false`, and WA AGENT properly refuses to bypass or reconstruct keys.
4. **Same-chat LID ↔ PN `remoteJidAlt` mismatch (fixed in prior pass, verified now)**:
   - Live Studio shows all active personal conversations arrive under `@lid` (`130533099106493@lid`, `103337399738584@lid`, `97406284726375@lid`). `inspectCacheLookup` and `jidsMatchChatWithAlt` now match primary and `remoteJidAlt` belonging strictly to the same message while keeping cross-chat mismatch blocked.
5. **All 6 aliases verified on single path**: `.rvo`, `.vv`, `.vo`, `.viewonce`, `.readviewonce`, `.rvv` all route through `executeRvoCommand()`.

## 4. Changes Made
- Added `RvoDiagnosticStatus` (`SUCCESS`, `MESSAGE_NOT_FOUND`, `CACHE_MISS`, `PAYLOAD_INCOMPLETE`, `MEDIA_UNAVAILABLE`, `DOWNLOAD_FAILED`, `UNSUPPORTED_MEDIA`, `PRIVACY_RESTRICTED`) and `deriveRvoDiagnosticStatus()` in `server/rvoService.ts`.
- Updated `server/whatsappRuntime.ts:8763-8801` to capture `rvoResult` and log honest severity (`INFO` only on `SUCCESS`, `ERROR` on `DOWNLOAD_FAILED`, `WARN` otherwise) with `diagnostic=`, `status=`, `source=`, and `cacheReason=` — never logging `"selesai"` on failure and never logging `mediaKey`/secrets.
- Added assertions in `server/rvoCompatibility.test.ts` covering `diagnosticStatus`.

## 5. Changes Intentionally NOT Made
- Did **NOT** reconstruct missing `mediaKey`, bypass View Once restrictions, or persist raw `mediaKey` in disk caches.
- Did **NOT** apply `Browsers.android('13')` (see `WA_AGENT_RVO_PATCH_AUDIT_REPORT.md`).
- Did **NOT** alter `isMediaPayloadPresent()` compatibility check (existing `rvoService.test.ts` asserts `directPath`-only download failure + secret redaction).

## 6. Testing & Live Preview QA
- **Automated tests**: `rvoCompatibility.test.ts` + `rvoService.test.ts` passed inside the 57/57 suite.
- **Live Preview QA (read-only)**: Confirmed prior live `.rvo` failure log (`INCOMPLETE_PAYLOAD`, `NOT_IN_CACHE`) and misleading `INFO selesai` bug. Live re-test of `.rvo` against a fresh View Once message **requires manual user action** (no real WhatsApp messages sent by agent).
- **Limitations / Residual Risks**: When WhatsApp omits View Once payloads from quoted replies and the message is not in the 600-entry / 6-hour in-memory cache, RVO will honestly return `PAYLOAD_INCOMPLETE` / `CACHE_MISS`.

## 7. Changed Files
- `server/rvoService.ts`
- `server/whatsappRuntime.ts`
- `server/rvoCompatibility.test.ts`
