# WA-AGENT Phase 6 — Final Privacy Hardening & Preview Readiness

## Acceptance summary

| Area | Status | Evidence |
|---|---|---|
| A. Implementation | **PASS (source changes)** | Raw caption emission and its setting were removed. View Once wrapper and flag validation was tightened; payload availability remains a separate result. |
| B. Privacy | **PASS (source review)** | Incoming diagnostics contain metadata booleans/types and process-scoped hashes only. No caption value, media key, URL, token, credential, or raw message identifier is added by this instrumentation. |
| C. Automated tests | **PARTIAL** | Dependency-free diagnostic tests passed 3/3. RVO service tests are blocked on missing `pino`. Syntax and whitespace checks passed. |
| D. Runtime integration | **NOT VERIFIED** | The paired WA-AGENT runtime was not started or exercised. Existing event flow was reviewed in source. |
| E. Preview readiness | **READY FOR MANUAL VALIDATION; NOT VERIFIED** | Procedure below requires an authorized Preview using its existing storage and pairing. No live validation is claimed. |

## Changes and source findings

### Caption privacy

Phase 5's caption sanitizer only masked phone-shaped text. It could not guarantee removal of arbitrary personal identifiers or every secret-bearing URL. Phase 6 therefore removes raw caption logging completely, together with the caption opt-in UI/config field and the transient logger path that existed only for captions. Incoming View Once diagnostics retain `captionPresent=true|false` and `mediaType`; caption data is not formatted into a log message, retained, or sent to a listener. There is no caption diagnostic mode to expire when a session ends. Old persisted values for the removed config key are ignored by the current config allowlist.

The regular logger's existing secret redaction is still applied to ordinary diagnostic text. This is defense in depth, not a reason to pass caption content to it.

### View Once classification

`server/rvoService.ts` classifies a message as detected from a supported `viewOnceMessage`, `viewOnceMessageV2`, or `viewOnceMessageV2Extension` wrapper that contains an object-valued nested `message`, or from a literal boolean `viewOnce === true` on supported image/video/audio metadata. MIME type and ordinary media type are not evidence of View Once. Nested containers are traversed using the existing wrapper traversal. A malformed wrapper, absent content, or traversal that reaches the depth limit without a positive marker produces `VIEW_ONCE_CLASSIFICATION_UNKNOWN` rather than a negative claim. Completed recognized content without a marker produces `VIEW_ONCE_NOT_DETECTED`.

`mediaPayloadAvailability` is independent: it reflects whether the recognized media object has a nonempty supported retrieval field (`mediaKey`, `directPath`, or `url`). That boolean does not claim that download will work. Existing validation and chat checks remain in place; no restricted retrieval was added.

### Diagnostic lifecycle

The accepted incoming path remains: upsert → existing normalization/filters → duplicate gate → cache insertion → metadata classification/diagnostic → ordinary dispatch. Diagnostics are after the existing dedup gate, so duplicate-suppressed events do not produce a second accepted insertion record. Private/group is derived from the existing transport-JID classifier. Message, chat, and sender identifiers use process-scoped HMAC correlation hashes. Cache insertion reports outcome and capacity evictions; the existing lookup path reports lookup reason and available age. Reconnect within the same process retains existing in-memory cache state; process restart rotates the correlation key and does not restore raw message payload from metadata-only persistence.

The diagnostic call remains after cache insertion and before command dispatch. It does not change cache, queue, dedup, authorization, or media-fetch decisions. Listener error handling and existing payload guards were not modified in this phase.

## Exact files changed in Phase 6

- `server/logger.ts` — removed caption sanitizer and transient log option.
- `server/whatsappRuntime.ts` — removed caption content construction and config lookup; retained caption-presence boolean.
- `server/configManager.ts`, `server/types.ts`, `src/core/autoReadStoryTypes.ts`, `src/core/botBridge.ts`, `src/components/BotFeaturesView.tsx` — removed the caption diagnostic setting and UI.
- `server/rvoService.ts` — require valid nested wrapper metadata and literal-true media flags for positive classification.
- `server/rvoService.test.ts` — generic image/video/audio, nested wrapper, malformed wrapper and depth-limit cases.
- `server/rvoDiagnostics.test.ts` — no-caption diagnostic and sensitive log redaction assertions.
- `server/phase5.test.ts` — asserts the removed caption-mode setting is absent.
- `project-docs/WA_AGENT_CODEX_CONTINUATION_CHECKPOINT.md` — Phase 6 checkpoint.
- `project-docs/WA_AGENT_PHASE6_FINAL_READINESS_REPORT.md` — this report.

Previous Phase 4/5 modifications remain in the worktree; the list above identifies Phase 6 edits only.

## Tests and checks

- **PASS:** `node --experimental-strip-types --test server/rvoDiagnostics.test.ts` — 3/3. Covers process-scoped correlation hash behavior, credential and URL query redaction, and a diagnostic containing caption availability without caption content.
- **BLOCKED:** `node --experimental-strip-types --test server/rvoService.test.ts server/rvoCompatibility.test.ts` — both test files fail during module loading because package `pino` is absent (`ERR_MODULE_NOT_FOUND` from `server/messageMonitor.ts`). The added classification assertions did not execute.
- **PASS:** `node --experimental-strip-types --check server/rvoService.ts`, `server/whatsappRuntime.ts`, `server/logger.ts`, and `server/configManager.ts` — syntax checks only, not TypeScript typechecking.
- **PASS:** `git diff --check` — no whitespace errors.
- **NOT RUN:** TypeScript/lint, other dependency-backed tests/full regression, runtime integration, Preview, and live WhatsApp checks. No dependencies were installed; this checkout has no lockfile or `node_modules` directory and no reproducible install strategy.

## Security review

- Caption values are no longer logged by the incoming diagnostic under any config state; there is no local opt-in switch.
- Existing safe diagnostics retain correlation hashes, chat type, media type, caption-presence boolean, payload-availability boolean, lifecycle and cache outcome. Raw identifiers and payload material remain excluded.
- No session/authentication paths, Chrome profile, archives, or media were read or changed for this phase. WA-AGENT pairing was not reset, logged out, or re-paired.
- Dino_MD_V2 remains strictly read-only and was not accessed during this phase.
- No restricted View Once retrieval, forwarding, key reconstruction, or access workaround was implemented.

## Preview manual validation (not yet performed)

Use only the authorized WA-AGENT Preview/runtime and its existing storage root and session namespace. Confirm the Preview points to the same WA-AGENT storage location before start; do not inspect credential contents. Do not reset, log out, or re-pair. If the existing runtime cannot be made available without changing pairing state, stop and report it as blocked.

1. **Private incoming:** send a fresh, ordinary permitted test message from an authorized private test chat. Confirm it is accepted once and normal bot behavior remains unchanged. For safe View Once classification validation, use a test fixture or a message whose metadata can be observed without opening, downloading, or forwarding restricted media.
2. **Group incoming:** repeat in an authorized test group. Confirm `chatType=GROUP`, hashed chat/sender/message references only, and normal access checks still apply.
3. **View Once metadata:** inspect only the safe `detection` classification field. Confirm a supported View Once marker reports `VIEW_ONCE_DETECTED`; do not attempt `.rvo`, download, open, or forward restricted media. Confirm ordinary media without a marker reports `VIEW_ONCE_NOT_DETECTED`; malformed/unsupported metadata should report `VIEW_ONCE_CLASSIFICATION_UNKNOWN`.
4. **Media type and payload state:** with permitted ordinary fixtures/messages, compare `mediaType=IMAGE|VIDEO|AUDIO|UNKNOWN` with `payloadAvailability`. Treat `MEDIA_PAYLOAD_AVAILABLE` as field presence only, not successful download authorization or availability.
5. **Cache insertion and lookup:** for a safe authorized fixture, observe the accepted ingress `cache=INSERTED` record and then an exact same-chat quoted lookup. Confirm message/chat hashes match within that process and lookup reports `HIT` or the honest miss reason. Do not infer a hit from similar text or a different chat.
6. **Caption diagnostic behavior:** leave settings untouched. Send a fixture with a distinctive caption and confirm logs show only `captionPresent=true`; search the live and retained application logs for none of the caption words. There is no caption opt-in control in Phase 6.
7. **Reconnect behavior:** use the normal operator reconnect path only if a planned reconnect is already authorized. Confirm the runtime returns to connected state and safe hashes/caches behave as documented. Do not force logout, clear storage, reset, or re-pair. A process restart is a separate test and must not be used to validate restricted media.

Record source inspection, automated results, runtime integration, and live observations as separate categories. A failure or unavailable paired runtime is a blocker, not a passing Preview result.

## Remaining blockers

- The classifier test file cannot execute until project dependencies are available by a reproducible local strategy.
- TypeScript and full regression checks have not run.
- Runtime, Preview, reconnect, and WhatsApp behavior are NOT VERIFIED.
- Historical cache-miss cause remains UNKNOWN; Phase 6 does not claim a fix to that incident.
