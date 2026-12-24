# WA AGENT vs SC-DINO-MD — Deep RVO Comparative Audit

**Date**: 2026-12-24  
**Main Repository**: `https://github.com/itsmecuya/WA-AGENT` (local workspace inspected directly)  
**Comparison Repository**: `https://github.com/itsmecuya/SC-DINO-MD`

## 1. Repository Access Status (Honest Disclosure)
Direct inspection of `https://github.com/itsmecuya/SC-DINO-MD` was **not possible** in this environment:
- Public web/GitHub search returned **zero indexed results** for `itsmecuya/SC-DINO-MD` and `"SC-DINO-MD" "rvoStore"`.
- No copy of `SC-DINO-MD` or `rvoStore` exists anywhere in the local workspace (`grep` returned zero matches).
- The repository appears to be **private, renamed, deleted, or unindexed**.

### Requested Files That Could Not Be Inspected
- `legacy/library/rvoStore.js` — **UNAVAILABLE** (cannot be fetched)
- `handler.js` — **UNAVAILABLE** (cannot be fetched)
- `index.js` — **UNAVAILABLE** (cannot be fetched)
- `package.json` — **UNAVAILABLE** (cannot be fetched)

In strict compliance with audit rules, **no source code, line numbers, dependency versions, or behaviors from `SC-DINO-MD` have been fabricated or assumed**, and no code from `SC-DINO-MD` was copied.

## 2. Verified WA AGENT Architecture Facts
| Aspect | Verified WA AGENT State |
| :--- | :--- |
| WhatsApp Library | `@whiskeysockets/baileys` `7.0.2` (`package.json`) |
| Runtime | TypeScript (`^7.0.2`), Express (`^4.21.2`), Vite (`^8.3.0`) |
| RVO Module | `server/rvoService.ts` (single handler `executeRvoCommand`) |
| Aliases | `.rvo`, `.vv`, `.vo`, `.viewonce`, `.readviewonce`, `.rvv` |
| Event Cache | `server/messageMonitor.ts` (`messageCache`, max 600 FIFO entries, 6-hour RVO TTL) |
| Persisted Cache | `message_audit_cache.json` intentionally strips raw media payloads (`mediaKey`, `directPath`, `url`) for secret hygiene |
| Media Download | `server/storyHandler.ts` (`downloadViewOnceMediaForRvo`) reusing retry/reupload/temp-cleanup/index |
| Security Guarantee | No `mediaKey` reconstruction, no View Once bypass, no raw `mediaKey` persisted or logged |

## 3. Verified Root Causes of Incomplete RVO Payloads in WA AGENT
From direct source inspection of WA AGENT, the exact sequence producing:
```
VIEW_ONCE WARN:
RVO payload media tidak lengkap atau media key hilang.
source=QUOTED_PAYLOAD
cacheHit=false
```
occurs through five verified mechanisms:

1. **LID ↔ PN `remoteJidAlt` mismatch (`server/messageMonitor.ts`, `server/rvoService.ts`) — FIXED**:
   - `getCachedMessage()` previously compared only `entry.remoteJid` against `expectedRemoteJid`, ignoring `entry.rawMessage.key.remoteJidAlt` (and `msg.key.remoteJidAlt`).
   - When the original View Once arrived under `@lid` (with `remoteJidAlt: @s.whatsapp.net`) and the `.rvo` reply arrived under `@s.whatsapp.net` (or vice versa), WA AGENT falsely reported `cacheHit=false` even when the complete message was still in memory.
2. **Restart/reconnect payload stripping (`server/messageMonitor.ts:712-745`) — Intentional Security Trade-off**:
   - `loadPersistedCache()` intentionally restores only text summary (`{ conversation: rec.summary.text }`), never persisting `mediaKey`/`directPath`/`url`. After a restart, cached entries no longer hold downloadable View Once media.
3. **In-memory cache cap & TTL (`server/messageMonitor.ts:1113-1117`, `server/rvoService.ts:38`)**:
   - `messageCache` holds at most **600 messages** (FIFO) and RVO enforces a **6-hour TTL** (`RVO_CACHE_MAX_AGE_MS`). Older or evicted messages return `NOT_IN_CACHE` / `EXPIRED`.
4. **WhatsApp multi-device View Once privacy restriction (`@whiskeysockets/baileys@7.0.2`)**:
   - Clients routinely strip `mediaKey`, `directPath`, and `url` from `contextInfo.quotedMessage` on replies to View Once messages. Without a valid in-memory cache hit or media-index entry, `QUOTED_PAYLOAD` has `isViewOnce: true`, `hasMediaPayload: false`, and WA AGENT properly refuses to bypass or fabricate keys.
5. **Bot-own message early return (`server/whatsappRuntime.ts:7768`)**:
   - Messages matching `isBotOwnMessageId(msg.key.id)` return before `messageMonitor.cacheMessage(msg)`.

## 4. Next Step for True SC-DINO-MD Comparison
If the repository owner provides read access or uploads the four `SC-DINO-MD` files (`legacy/library/rvoStore.js`, `handler.js`, `index.js`, `package.json`), a line-by-line comparison of Baileys versions, event listeners, and quoted normalization can be appended without changing WA AGENT's no-bypass security posture.
