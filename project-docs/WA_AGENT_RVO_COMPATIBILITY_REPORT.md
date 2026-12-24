# WA AGENT — RVO Compatibility Report

**Date**: 2026-12-24  
**Scope**: Safe, non-bypassing compatibility & diagnostic improvements (`server/messageMonitor.ts`, `server/rvoService.ts`)

## 1. Security & Policy Boundaries Enforced
- **NO View Once bypass**: Does not reconstruct missing `mediaKey`, unpack protections, extract hidden payloads, or forward sender-restricted media.
- **NO secret persistence/logging**: Raw `mediaKey`, `directPath`, and download tokens are never persisted in `studio_archive.json` or `message_audit_cache.json`, and never emitted in logs.
- **Single execution path**: All 6 aliases (`.rvo`, `.vv`, `.vo`, `.viewonce`, `.readviewonce`, `.rvv`) route through `executeRvoCommand()`.

## 2. Safe Fixes Applied

### A. Same-Chat LID ↔ PN `remoteJidAlt` Resolution (`server/messageMonitor.ts`, `server/rvoService.ts`)
- Added `inspectCacheLookup(messageId, { expectedRemoteJid, expectedRemoteJidAlt, maxAgeMs })` returning `{ entry, missReason }` where `missReason` is one of `'HIT' | 'NOT_IN_CACHE' | 'EXPIRED' | 'NO_MEDIA_PAYLOAD' | 'JID_MISMATCH'`.
- `getCachedMessage()` delegates to `inspectCacheLookup()`, comparing normalized primary and `remoteJidAlt` values belonging **strictly to the same message**. Cross-chat JIDs remain strictly rejected (`JID_MISMATCH`).
- `executeRvoCommand()` applies `jidsMatchChatWithAlt()` for `quotedRef.remoteJid` and `MEDIA_INDEX` cross-chat validation.

### B. Canonical Outcome Codes & Honest Diagnostics (`server/rvoService.ts`)
- Added additive `outcomeCode` field on `RvoExecutionResult` (existing `status` values preserved for backward compatibility):
  - `SENT` → `outcomeCode: 'SUCCESS'`
  - `INCOMPLETE_PAYLOAD` → `outcomeCode: 'INCOMPLETE_PAYLOAD'`
  - `NOT_FOUND` → `outcomeCode: 'MEDIA_UNAVAILABLE'`
  - `NOT_VIEW_ONCE` / `UNSUPPORTED_MEDIA` → `outcomeCode: 'UNSUPPORTED'`
  - `NO_REPLY` / `INVALID_CONTEXT` / `DUPLICATE_IN_FLIGHT` → `outcomeCode: 'INVALID_REPLY_CONTEXT'`
  - `DOWNLOAD_FAILED` / `SEND_FAILED` → `outcomeCode: 'DOWNLOAD_FAILED'`
  - `DISABLED` → `outcomeCode: 'PRIVACY_RESTRICTED'`
- Added `cacheMissReason` to `RvoExecutionResult` and non-secret `cacheReason=...` diagnostic tag to `VIEW_ONCE` WARN/INFO logs.
- Updated `INCOMPLETE_PAYLOAD` user reply copy to honestly explain that WhatsApp did not provide a complete media payload on the reply (or the original message is no longer cached locally).

### C. Noted Limitation (Left Unchanged for Compatibility)
- `isMediaPayloadPresent()` checks `hasKey || hasDirectPath || hasUrl` (preserved because an existing unit test exercises the `directPath`-only download failure & secret-redaction path in `server/rvoService.test.ts`).

## 3. Verification Status
| Check | Status |
| :--- | :--- |
| Unified 6 aliases (`rvo`, `vv`, `vo`, `viewonce`, `readviewonce`, `rvv`) | PASS (automated) |
| Same-chat LID ↔ PN `remoteJidAlt` recovery | PASS (automated) |
| Cross-chat mismatch rejection (`JID_MISMATCH`) | PASS (automated) |
| Honest `INCOMPLETE_PAYLOAD` + `cacheReason=NOT_IN_CACHE` log | PASS (automated) |
| Canonical `outcomeCode` mappings (`PRIVACY_RESTRICTED`, `INVALID_REPLY_CONTEXT`, etc.) | PASS (automated) |
| Zero `mediaKey=` leakage in logs | PASS (automated + grep) |
| `SC-DINO-MD` direct file inspection | UNAVAILABLE (repo not publicly accessible) |
| **LIVE WHATSAPP QA** | **NOT RUN** (no live WhatsApp account/messages used) |
| **APK BUILD** | **NOT RUN** (Android toolchain not installed) |
