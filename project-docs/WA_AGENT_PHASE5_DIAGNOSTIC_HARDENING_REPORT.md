# WA-AGENT Phase 5 — Diagnostic Hardening & Preview Readiness

## A. Source implementation status

**Implemented locally; runtime integration not exercised.** The incoming diagnostic remains connected to the ordinary accepted-message path. The source event comes from `messages.upsert` in `server/whatsappRuntime.ts`; after normalization and protocol/edit filtering, `handleIncomingMessage()` applies the existing duplicate gate, inserts the message through `MessageMonitor.cacheMessage()`, and then calls `unwrapViewOnceMessage()`. Command parsing and dispatch happen after cache insertion. An RVO command is routed through the media queue and `executeRvoCommand()`, which extracts the exact quoted stanza/chat reference, inspects the cache, and keeps its existing chat, TTL, and actual-payload checks.

The diagnostic reports `stage=AFTER_DEDUP_CACHE_BEFORE_DISPATCH`. It carries process-scoped HMAC hashes for message/chat/sender where applicable, private/group type, media type, classification, payload availability, receive/queue timing, connection state, cache insertion/skip result, and capacity eviction count/reason. RVO lookup diagnostics use the same process key for quote-message/chat correlation and report cache disposition, age when available, and retrieval-field presence. Hashes intentionally rotate on process restart.

### Classification

`unwrapViewOnceMessage()` now returns explicit `viewOnceClassification` and `mediaPayloadAvailability` values while retaining the existing `isViewOnce` and `hasMediaPayload` fields for callers.

| Result | Source evidence |
|---|---|
| `VIEW_ONCE_DETECTED` | A supported View Once wrapper or supported image/video/audio `viewOnce` flag was present. |
| `VIEW_ONCE_NOT_DETECTED` | Wrapper traversal completed and Baileys identified a content type, with no View Once marker. |
| `VIEW_ONCE_CLASSIFICATION_UNKNOWN` | Missing/malformed message content or wrapper traversal reached its depth limit before classification. |
| `MEDIA_PAYLOAD_AVAILABLE` | A supported media object actually contains a non-empty `mediaKey`, `directPath`, or `url`. This means a retrieval field exists; it does not guarantee download success. |
| `MEDIA_PAYLOAD_UNAVAILABLE` | No supported media retrieval field was present. |

MIME type alone never establishes View Once detection. Existing payload guards and RVO success conditions remain unchanged.

### Caption mode

`viewOnceDiagnosticCaptionEnabled` is a local configuration setting, defaults to `false`, is available under the Privacy feature settings, and is sanitized as a strict boolean. When enabled, a caption is emitted only for a positively detected View Once message and only if a caption exists. The emitted caption is single-line, phone-number-masked, and capped at 500 characters. The diagnostic entry is sent to current local log listeners but is not added to `StructuredBotLogger` history or printed to process console. Turning the setting off immediately suppresses future caption emissions. No diagnostic-caption network sender was added.

The mode exposes user-provided caption text to whoever can view the local live log stream while enabled; keep it off outside a short diagnostic window. Phone masking is pattern-based and cannot identify every possible personal identifier in arbitrary caption text.

### Files changed

- Phase 5 implementation: `server/rvoService.ts`, `server/whatsappRuntime.ts`, `server/logger.ts`, `server/configManager.ts`, `server/types.ts`, `src/core/autoReadStoryTypes.ts`, `src/core/botBridge.ts`, and `src/components/BotFeaturesView.tsx`.
- Phase 5 assertions: `server/rvoService.test.ts`, `server/phase5.test.ts`, and `server/rvoDiagnostics.test.ts`.
- Phase 4 changes remain in the local worktree and were reviewed, not replaced: `server/messageMonitor.ts`, `server/phase3.test.ts`, and `server/rvoDiagnostics.ts`.
- Documentation: `project-docs/WA_AGENT_PHASE5_DIAGNOSTIC_HARDENING_REPORT.md` and `project-docs/WA_AGENT_CODEX_CONTINUATION_CHECKPOINT.md`.

## Execution-path checks

- **Private/group:** the existing `remoteJid` classifier supplies `PRIVATE` or `GROUP`; correlation hashes are computed on either chat JID without logging the raw JID.
- **Duplicate events:** the current dedup gate runs before cache insertion and the diagnostic. Rejected duplicates emit no accepted-message diagnostic and do not refresh cache state. This avoids implying a duplicate insertion occurred.
- **Reconnect/restart:** reconnect inside the same runtime retains the `MessageMonitor` instance and its in-memory cache. Process restart rotates the diagnostic HMAC key and raw cached WAMessages are not restored from metadata-only persistence. No session or credential path was changed.
- **Cache eviction/expiry:** insertion reports capacity evictions (`CAPACITY_600`); lookup reports `EXPIRED` with age where available. An item evicted before a later lookup can only be reported as `NOT_IN_CACHE`; the cache does not persist an eviction tombstone.
- **Errors:** the upsert wrapper catches and logs listener failures as `SYSTEM` errors. The RVO command and media download retain their existing explicit failure statuses and guards. Some surrounding non-critical event handlers intentionally catch isolated side-effect errors; this change does not alter them.
- **Incident cause:** the previous `NOT_IN_CACHE` incident still has no proven exact cause. New code can observe future accepted source events and later lookups but does not retroactively distinguish never-seen events from old evictions or prior-process loss.

## B. Tests and exact results

Environment observed for this checkout: Node `v22.24.0`, npm `10.9.9`; no `node_modules`, no project lockfile, no local `tsc`, and no `test` script. No dependency was installed and no lockfile was created.

- `node --experimental-strip-types --test server/rvoDiagnostics.test.ts` — **PASS, 3/3**. Covers process-scoped correlation hashes, caption line/phone/length sanitization, and transient log delivery without retained history.
- `node --experimental-strip-types --check server/rvoService.ts`, `server/whatsappRuntime.ts`, `server/logger.ts`, and `server/configManager.ts` — **PASS** (Node syntax checks; not a TypeScript typecheck).
- `node --experimental-strip-types --test server/rvoService.test.ts server/rvoCompatibility.test.ts` — **BLOCKED at module load**. Both test files fail because `server/messageMonitor.ts` imports package `pino`, which is absent locally (`ERR_MODULE_NOT_FOUND`). Classification/wrapper regression assertions were added to `server/rvoService.test.ts` but could not execute in this environment.
- `git diff --check` — **PASS**, no whitespace errors.
- TypeScript/lint, full regression, runtime/integration, and live WhatsApp tests — **NOT RUN**. `npm run lint` maps to `tsc --noEmit`, but TypeScript is not installed. The full suite also cannot load its missing dependencies.

No test result is inferred from prior reports.

## C. Runtime integration status

**Source connected; runtime not started or exercised.** This task did not send WhatsApp messages, alter the paired session, or inspect credentials. The logger uses its existing local listener mechanism; transient caption content is not stored in logger history and is not printed to server console. Normal no-caption diagnostics remain in the existing bounded 300-entry logger history.

## D. Preview readiness and manual validation

The repository has `npm run dev`, `npm start`, `npm run build`, and `npm run preview`; it has no test script or declared Node engine. Server source has defaults for `PORT` (3000) and `HOST` (`0.0.0.0`); neither is mandatory. `BOT_STORAGE_DIR` is optional and defaults to `<project>/data/core`, while `SESSION_NAMESPACE` is optional and defaults to `default` for the default bot. To preserve an existing pairing, Preview must use the same authorized WA-AGENT storage root and namespace; this task did not inspect that directory. `APP_URL`/`ALLOWED_ORIGINS` are deployment-specific origin settings, `GEMINI_API_KEY` is only needed for Gemini features, and `CUYARA_SESSION_SECRET` configures dashboard cookie sessions rather than WhatsApp pairing. `.env.example` also documents optional auth and integration settings. No connected paired WA-AGENT runtime was available to validate here.

Manual validation on the authorized WA-AGENT Preview/runtime:

1. Start the existing WA-AGENT Preview with its normal storage path and pairing state. Do not reset or re-pair. Confirm the runtime reaches its usual connected state.
2. Leave **View Once Caption Diagnostics OFF**. In a private chat and then a group, receive a fresh supported View Once item. Expected safe diagnostic shape (hashes and timing vary):

   ```text
   [INCOMING MESSAGE] detection=VIEW_ONCE_DETECTED chatType=PRIVATE chatHash=<16-hex> senderHash=<16-hex> messageHash=<16-hex> mediaType=IMAGE captionPresent=true payloadAvailability=MEDIA_PAYLOAD_UNAVAILABLE ... stage=AFTER_DEDUP_CACHE_BEFORE_DISPATCH cache=INSERTED ...
   ```

   For the group case, expect `chatType=GROUP`. The normal log must not contain caption text, raw identifiers, URLs, media keys, tokens, credentials, or payload bytes.
3. Reply to the exact source item with `.rvo`. Compare the hashed quote reference with the source diagnostic in the same process. Expected lookup form:

   ```text
   [RVO CACHE LOOKUP] messageHash=<16-hex> chatHash=<16-hex> result=HIT ageMs=<number> payloadFieldsPresent=<true|false>
   ```

   A hit does not establish payload availability; existing payload validation and download outcome remain authoritative.
4. If caption diagnostics are needed, enable **View Once Caption Diagnostics** in Privacy settings, receive a fresh item with an ordinary caption, verify the caption appears only in the live local stream with phone patterns masked, then turn the setting OFF. Verify it is absent from `getAll()`/history and future live entries.
5. Repeat a duplicate event if the runtime exposes one: only the accepted original should generate the ingress record. Repeat the private/group check after a planned WA-AGENT process restart to confirm the new process uses a new hash correlation domain and cannot claim metadata-only restored entries contain raw payload.
6. Test an ordinary non-View-Once image with retrieval metadata: it must classify `VIEW_ONCE_NOT_DETECTED`; media metadata alone must not produce a View Once detection. If no permitted payload fields or exact cached buffer exist, the RVO command must continue to report unavailable/incomplete honestly.

This report does **not** claim Preview validation, live RVO success, or successful retrieval of restricted View Once media.

## E. Privacy and remaining limitations

- No view-once bypass, profile switch, Baileys payload patch, missing-key recovery, broad hash matching, recent-message guessing, raw payload persistence, credential access, or Dino_MD_V2 change was made.
- Caption content is opt-in, local-live only, phone-pattern-masked, capped, and excluded from retained server log history. Arbitrary names/identifiers in captions cannot be reliably redacted without changing the caption itself.
- The HMAC correlation key is process-local, so source/lookup hashes cannot be compared across a restart.
- Exact cache-miss cause remains **UNKNOWN** pending a paired-runtime trace. `NOT_IN_CACHE` after eviction/restart is not distinguishable from an original event that never entered this process.
- Missing project dependencies prevent execution of classification/RVO, config, and full regression tests here.
