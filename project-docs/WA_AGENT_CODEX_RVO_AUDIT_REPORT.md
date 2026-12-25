# WA-AGENT RVO Deep Audit Report

## 1. Executive summary

**Result: PARTIAL.** The current RVO failure is accurately reported as an incomplete payload. The command finds reply metadata but neither a usable media payload in that quote nor an available matching message in the local message cache/media index. Quote metadata establishes a reply target; it does not establish that WhatsApp supplied downloadable media fields. The inspected implementation checks for `mediaKey`, `directPath`, or `url` and refuses to download when none are present.

No code remediation was justified by the available evidence. The diagnostic cannot identify why the cache missed (for example, eviction, expiry, restart, a message that did not pass through this runtime, or a message ID/chat identity mismatch). Changing cache identity or relaxing payload validation without that evidence could cause cross-message resolution or false success. Live WhatsApp remains **NOT RUN**.

## 2. Exact root cause(s)

### Proven for the supplied diagnostic

- `quotedHasMedia=false` means the quoted image object did not contain any non-empty `mediaKey`, `directPath`, or `url` according to `isMediaPayloadPresent()` in `server/rvoService.ts`.
- `cacheHit=false` and `cacheReason=NOT_IN_CACHE` mean `inspectCacheLookup()` did not find the quoted stanza ID in this process's message cache. The lookup is by stanza ID and then validates chat identity and age.
- The command selected `QUOTED_PAYLOAD` because `extractQuotedReplyRef()` found reply context and there was no usable cached message/media-index buffer. `QUOTED_PAYLOAD` describes the selected source; it is not a claim that that source contains media.
- `executeRvoCommandCore()` checks `info.hasMediaPayload` before calling the permitted download pipeline and returns `INCOMPLETE_PAYLOAD`. It does not send a success response or reconstruct media fields.

### Not proven by the supplied diagnostic

The precise reason the cache did not contain the quoted message is **unknown**. Possible causes include restart, 600-entry eviction, TTL expiry, an original message not handled by this runtime, or an identity/ID mismatch. The live diagnostic lacks the source message event and cache lifecycle trace needed to choose among these. `NOT_IN_CACHE` does not distinguish these causes.

The persistence behavior is clear in source: `MessageMonitor` saves only message key and summary metadata. On restart it reconstructs a text summary stub, not the original raw media payload. This intentionally cannot restore media keys or bytes and is reported as `RESTART_NO_MEDIA_PAYLOAD` when detected.

## 3. Evidence and affected source files

- `server/rvoService.ts`: six aliases; quoted reply extraction; payload presence validation; strict cache/chat/TTL lookup; resolution order; incomplete-payload rejection; download and send outcomes.
- `server/messageMonitor.ts`: incoming message cache insertion, 600-entry bound, TTL and chat identity checks, and metadata-only persisted cache restoration.
- `server/whatsappRuntime.ts`: ordinary incoming messages are cached before command parsing/dispatch; passive View Once handling is queued for non-self incoming messages. This establishes the normal live ordering but does not show that the failed original event reached this handler or remained cached.
- `server/commandHandler.ts`: RVO is registered as one canonical command with all six aliases; runtime execution is routed through the shared RVO handler and normal command access checks.
- `server/rvoService.test.ts`, `server/rvoCompatibility.test.ts`: alias normalization/registration, no-reply, cache resolution, quoted payload, cache misses, restart stubs, incomplete payload response, and secret-redaction cases are covered. These tests prove local behavior only.

## 4. WA-AGENT vs Dino_MD_V2 architecture comparison

| Area | WA-AGENT | Dino_MD_V2 | Finding |
|------|----------|------------|---------|
| Event listener registration and lifecycle | Central Baileys runtime handles incoming messages; raw messages enter the bounded `MessageMonitor` cache before command dispatch. View Once passive work is queued separately. | `index.js` forwards `messages.upsert` into the handler; the legacy RVO module attaches socket listeners for upsert/update. | WA-AGENT has a clearer central runtime and bounded lifecycle. Dino demonstrates early listener registration only; it is not proof of safe or permitted media access. |
| Message normalization | Uses Baileys wrapper extraction and `unwrapViewOnceMessage()` plus normalized JID comparisons. | Legacy handler normalizes messages via its helper; RVO module separately unwraps candidate payloads. | WA-AGENT keeps routing and media checks in the service path. |
| Command routing | Six aliases map to canonical `rvo`; common command dispatch and access checks precede RVO execution. | Plugin registry and legacy handler route command aliases. | No evidence of alias dispatch defect in WA-AGENT source. |
| Cache architecture | Bounded in-memory raw messages; persisted key/summary metadata only; TTL and chat checks. View Once media index is consulted when available. | Legacy RVO has in-memory raw-message stores and disk persistence. | WA-AGENT deliberately does not persist raw media payloads across restart. That explains restart limitations, not this specific `NOT_IN_CACHE` cause. |
| Queue management | Message handling plus background task queue; RVO command uses a job key and in-flight deduplication. | Handler dispatches plugins; the legacy RVO module also registers upsert/update callbacks. | WA-AGENT has explicit queue/dedup controls. |
| Reconnect and restart | Cache is reconstructed from metadata; media payload availability is not restored. | Legacy RVO code includes reconnect hooks and disk-backed raw-message persistence. | Dino's techniques are not adopted: broader raw payload retention and reconnect manipulation create privacy and lifecycle concerns. |
| Media availability checks | Requires actual media fields and validates source/chat before download; reports incomplete payload when absent. | Legacy RVO explores raw buffers and heuristic stores beyond quote data. | No Dino mechanism was copied. WA-AGENT's conservative payload check is retained. |
| Diagnostic classification | Distinguishes `NOT_IN_CACHE`, `RESTART_NO_MEDIA_PAYLOAD`, `PAYLOAD_INCOMPLETE`, download failure, and other outcomes. | Legacy flow primarily returns user-facing success/failure and internal errors. | WA-AGENT diagnostics are more precise, though `NOT_IN_CACHE` cannot alone explain why a cache miss occurred. |
| Test coverage | Dedicated RVO and compatibility suites test aliases, cache cases, payload guards, and redaction. | No equivalent relevant automated RVO suite was inspected. | WA-AGENT has explicit regression coverage; this does not establish live availability. |

Dino comparison was limited to source architecture. Its live state, credentials, session, and runtime were not accessed or manipulated. The legacy RVO implementation includes techniques outside the permitted privacy boundary and was not used as a remediation source.

## 5. Six command aliases

| Alias | Normalization/dispatch source | Message resolution and media availability | Live validation |
|---|---|---|---|
| `.rvo` | Registered canonical RVO command | Separate runtime checks; depends on quote/cache/media index and available payload | NOT RUN |
| `.vv` | Same | Same | NOT RUN |
| `.vo` | Same | Same | NOT RUN |
| `.viewonce` | Same | Same | NOT RUN |
| `.readviewonce` | Same | Same | NOT RUN |
| `.rvv` | Same | Same | NOT RUN |

Routing coverage is distinct from target-message resolution, authorized media availability, processing, and live WhatsApp validation. Existing tests cover routing and selected resolution/processing paths but cannot prove a live alias succeeds. No alias was changed.

## 6. Changes implemented

- Added this audit report and the continuation checkpoint.
- **No WA-AGENT source or test code changed.** No confirmed source defect was established, and relaxing the media guard would be unsafe and would not recover unavailable media.
- Dino_MD_V2 was not modified. No Git history or remote operation was performed.

## 7. Tests executed and exact results

- Focused RVO tests: **BLOCKED / NOT RUN**. The WA-AGENT checkout has no `node_modules` and no local `tsx` or TypeScript executable. The attempted initial invocation from the workspace parent did not produce a test result and was stopped; it is not counted as a test run.
- TypeScript check: **NOT RUN** (local TypeScript dependency absent).
- Full regression suite: **NOT RUN** (local `tsx` dependency absent).
- Existing `WA_AGENT_CONTINUATION_CHECKPOINT.md` records historical results of 495/495 tests, 86/86 files, TypeScript, Vite, and asset bundling. Those historical results were not rerun or represented as this audit's results.
- Static source review: **PASS** for the observed control flow and guard behavior; static review is not a test run.

## 8. Security and privacy review

- No attempt was made to bypass View Once restrictions, infer/reconstruct media keys, fetch protected media, or claim a successful extraction.
- Missing media fields are rejected before download. Cache resolution validates chat identity; the media index path checks source and sender compatibility.
- Logs in the inspected RVO path report booleans, type, source, cache status, and timing; they do not log media keys or payload bytes.
- No credentials or live session were used. Dino_MD_V2 remained read-only.

## 9. Remaining limitations

- The cause of the specific cache miss is not knowable from the supplied diagnostic alone.
- A quoted View Once message with no accessible media payload cannot be processed by this code; there is no safe local fix for a payload WhatsApp did not provide and the cache did not retain.
- This checkout lacks installed dependencies, so automated checks could not be run.
- Private/group live behavior, reconnect behavior on an active paired session, and the actual incident are not independently verified.

## 10. Live validation status

**NOT RUN.** No paired WhatsApp session was accessed. The user-reported Preview failure remains evidence of a failed live attempt, not a successful validation. Local source review and prior automated test results do not prove live RVO functionality.

## 11. Recommended next steps

1. On the authorized paired runtime, capture a privacy-safe trace for one fresh incoming View Once message and its reply: whether the original ID entered the cache, its normalized chat identity, cache entry age/eviction state, and whether a permitted media-index buffer became available. Do not log media keys, URLs, payloads, or credentials.
2. If dependencies are to be installed, do so in the project environment using the existing lockfile, then run the focused RVO suites and full regression suite.
3. Test all six aliases with a legitimate payload available through normal WhatsApp access, separately recording routing, resolution, availability, processing, and live results.
4. Keep the current honest incomplete-payload result when the message is genuinely unavailable.

# Phase 2 update — environment and diagnostic conclusion

## Environment and install decision

- `package.json` identifies an npm-compatible project (`npm` available) but does not declare `engines` or a package-manager field.
- Runtime available here: Node `v22.24.0`; npm `10.9.9`. Node 22 is a compatible modern runtime for this project’s toolchain, but the repository does not declare a required Node version.
- The WA-AGENT directory contains no `package-lock.json`, `npm-shrinkwrap.json`, `pnpm-lock.yaml`, `yarn.lock`, or Bun lockfile. It also has no `node_modules`.
- Root `package.json` defines no `preinstall`, `install`, `postinstall`, or `prepare` scripts. Dependency lifecycle metadata could not be inspected because there is no lockfile.
- **Install not run.** There is no existing lockfile from which to install strictly and reproducibly. Running `npm install` would resolve ranges and create/update lock state, contrary to the task constraints.

## Test commands and results

- `npx tsx --test server/rvoService.test.ts server/rvoCompatibility.test.ts` — **NOT RUN**; an initial invocation from the workspace parent had no local dependency context and was stopped without test output.
- `node_modules/.bin/tsx.cmd --test server/rvoService.test.ts server/rvoCompatibility.test.ts` — **BLOCKED**; executable absent (no `node_modules`).
- `npx tsc --noEmit` — **NOT RUN**; local TypeScript absent and install blocked.
- `npx tsx --test server/*.test.ts src/core/*.test.ts` — **NOT RUN**; local `tsx` absent and install blocked.
- Message normalization, cache lifecycle, quoted-resolution, and reconnect-specific test groups therefore remain **NOT RUN**. No tests were weakened or fabricated.

## Cache-miss cause and instrumentation decision

- Local code proves normal incoming messages that reach `handleIncomingMessage()` are cached before command parsing. Passive View Once handling runs in a background queue. This makes a simple command-before-cache race unlikely on the normal handled path, but does not prove the original event reached this runtime or that its stanza/chat IDs match the reply.
- `cacheMessage()` can decline messages without ID, body, or chat ID and ignores protocol/edit/reaction traffic. It bounds in-memory entries to 600. The RVO lookup enforces a six-hour age limit and same-chat identity. Restart loading restores summaries, not payloads.
- **Exact cause for the reported fresh live message remains unproven.** No paired WA-AGENT session, event trace, runtime logs for the source event, or test environment is available. Existing diagnostic `NOT_IN_CACHE` does not distinguish never inserted, eviction, expiry, restart, or mismatch. The separate `quotedHasMedia=false` proves the reply quote omitted recognized retrieval fields, but not why the original message lacked an available local buffer.
- No production instrumentation was added. A trustworthy cause requires correlating the original upsert, cache insertion, cache removals, runtime epoch, and reply lookup. Logging only at lookup cannot distinguish “never inserted” from prior eviction/restart. Adding that instrumentation without a runnable test harness or paired runtime would expand production behavior without evidence that a particular cause needs fixing. Existing privacy validation remains unchanged.

## Changes and worktree

No source changes. Only the two requested audit documents are modified/added in this task (both untracked local documentation files). No Git writes or remote operations were performed.

## Exact manual validation required

On the authorized WA-AGENT paired runtime, send a fresh View Once item from another account into a supported private chat and, separately, a supported group chat. Immediately reply to the original with `.rvo`; record timestamps and whether the runtime logged the source event, while collecting only correlation hashes, cache insertion/lookup disposition and age, runtime epoch/state, queue order, and a boolean payload-availability result. Repeat after a controlled runtime restart to distinguish restart behavior. Never record message text, media keys, URLs, payload bytes, credentials, or session files. If a source event was inserted but the reply ID/chat identity differs, capture only the normalized-ID match outcome. Then repeat all six aliases with a legitimately available payload. This is the evidence needed to identify a specific cause; do not interpret an unavailable payload as a software defect.

# Phase 3 — source-level architecture comparison

## Executive summary

The strongest source-supported reason the implementations can behave differently is upstream media availability: Dino_MD_V2 selects an Android companion profile after registration and patches Baileys' `ClientPayload` platform. Its comment explicitly says this makes WhatsApp send View Once media. WA-AGENT configures `Browsers.ubuntu('Chrome')` and has no equivalent override in the inspected socket/RVO path. This is a privacy-sensitive access behavior and is not safe to port. Source proves the implementation difference, but not what WhatsApp sent in this incident; exact live cause remains **UNKNOWN**.

Dino also persists raw View Once messages, intercepts protobuf encode/decode, and tries hash/metadata/recent-message candidate matching. These can explain apparent reliability differences but cross the stated privacy boundary or cannot prove exact-message identity. WA-AGENT's same-chat checks and incomplete-payload rejection remain intact. No runtime/test source was changed.

## Side-by-side architecture trace

| Stage | WA-AGENT | Dino_MD_V2 | Difference and classification |
|---|---|---|---|
| Socket profile and upstream payload | `server/whatsappRuntime.ts:6565-6594` creates the Baileys socket with `browser: Browsers.ubuntu('Chrome')`; no RVO platform override is in this path. | `index.js:185-203` selects web before registration and Android after; comment `index.js:185-187` explicitly links Android to WhatsApp sending View Once media. `legacy/library/rvoStore.js:315-398` patches `ClientPayload.encode` and proto decode. | Confirmed source difference. Android/client-payload override is **C: privacy-sensitive View Once behavior**. Its incident effect is **D: unverifiable** without a live trace. Do not adopt. |
| Incoming listener and ordering | `server/whatsappRuntime.ts:6730-6735` accepts `notify`/`append`; non-status messages dispatch at `:6958-6979`. `handleIncomingMessage` runs dedup at `:8172-8174`, cache insertion at `:8176`, then command processing. | `index.js:297-309` calls `rememberIncoming` for each upsert before event-type filtering and before `handler`. `rvoStore.js:400-419` adds upsert/update listeners, using `prependListener` where available. | Both retain messages before RVO command execution. WA's normal path caches before command parse/dispatch. No source evidence of a normal-path command-before-cache race. Dino's extra raw hooks are not a safe pattern. |
| Normalization and quote metadata | `rvoService.ts:249-371` unwraps wrappers to depth 12, extracts media kind/caption, and checks retrieval fields. `:378-419` extracts `stanzaId`, quoted message, remote JID and participant from contextInfo. The runtime passes the original WAMessage into this path. | `handler.js` uses `smsg` normalization; `plugins/tools.js:80-99` separately peels raw message and finds quote context, then unwraps a narrower set of wrappers. `rvoStore.js:439-473` recursively searches context and accepts multiple stanza-ID forms. | Different normalization implementations, but no evidence WA loses fields that were present in the original. Quote type/View Once metadata does not imply media retrieval fields exist. |
| Message ID and chat identity | `rvoService.ts:617-650` uses quoted stanza ID and current command JID/attached `remoteJidAlt`; `:600-615` rejects a quoted chat mismatch. `messageMonitor.ts:1080-1119` keys by `msg.key.id`; `:1121-1173` checks normalized chat and age. | `lib/myfunc.js:125-137` keys by ID and checks stored JID variants. `plugins/tools.js:101-107` creates the lookup key from chat and quoted stanza ID. `rvoStore.js:472-483` generates JID variants; later searches include looser candidates. | Both use ID first and validate chat in the primary cache path. WA additionally supports attached LID/PN alternative. No mismatch is proven for the incident. Dino's fallback search is broader and not equivalent to exact target resolution. |
| Cache lifecycle and restart | `messageMonitor.ts:1080-1119` excludes missing ID/body/chat and protocol/edit messages, stores raw WAMessage in memory, evicts oldest above 600, and persists summary metadata. `:1132-1173` classifies `NOT_IN_CACHE`, `EXPIRED`, `JID_MISMATCH`, or `HIT`. | `lib/myfunc.js:123-137` keeps a 1500-item in-memory map. `rvoStore.js:227-313` keeps raw records (limit 3000), indexes hashes/thumbs/recent items, writes raw View Once proto messages to disk, and preloads them after restart. | WA intentionally cannot restore media payload from summary persistence. Dino's raw disk retention is **C: privacy-sensitive**. Fingerprint/recent fallback may select the wrong message and is **D: unsupported/unverifiable** for exact identity. |
| Source selection and media availability | `rvoService.ts:654-745` checks cache and authorized captured-media index; `:747-788` selects cached full message or quote; `:817-832` rejects if mediaKey/directPath/url is absent; `:835+` uses the media pipeline. | `plugins/tools.js:107-130` checks stored original and quote and downloads when URL/directPath are present. `rvoStore.js:604-721` searches multiple stores and heuristic hash/thumb/recent candidates; `:530-569` tries low-level decrypt/download paths. | Exact cached/quoted media with normal fields is **B: ordinary authorized handling**. Dino's heuristic matching and low-level recovery are **C/D** and not adopted. |
| Command parsing and dispatch | `commandHandler.ts:280-287,951-981` registers six aliases and canonicalizes them. `whatsappRuntime.ts:8865-8897` routes to `mediaCommandQueue` and passes message, cache, media index, TTL and in-flight dedup to `executeRvoCommand`. | `handler.js:32-50,145-195` parses prefix, permissions, cooldown and plugin context. `plugins/tools.js:74-80` registers the same aliases. | Alias coverage is equivalent. WA has dedicated media queue and in-flight dedup. No dispatch defect found. |
| Reconnect and errors | Socket listeners are disposed/rebound at `whatsappRuntime.ts:5487-5506`; reconnect creates a new socket at `:6565-6594`. Missing source and incomplete payload are distinct outcomes in `rvoService.ts:778-832`. | `index.js:249-294` reconnects on close; `rvoStore.js:421-433` forces one reconnect after hooks attach and preloads persisted raw messages. | WA restart loses raw media by design; this is a possible restart limitation, not proof of the current miss. Dino's forced reconnect/raw restore are not adopted. WA's incomplete error is accurate and avoids false success. |

## Investigation of the observed failure

For `source=QUOTED_PAYLOAD`, `quotedHasMedia=false`, `cacheHit=false`, `cacheReason=NOT_IN_CACHE`, `diagnostic=PAYLOAD_INCOMPLETE`:

- Wrong reference, ID mismatch, and chat mismatch are **not proven**. WA uses contextInfo stanza ID and same-chat validation. A present cache entry with a chat mismatch would return `JID_MISMATCH`, unlike the reported `NOT_IN_CACHE`.
- Normalization loss is **not proven**. The original raw message is cached if it reaches the handler and passes dedup/cache eligibility. The quoted copy may omit retrieval fields by design.
- Restart, eviction, expiry, or a message never handled by this runtime remain possible. Because the ID was absent at lookup, this event's `NOT_IN_CACHE` cannot distinguish them.
- A normal-path asynchronous race is not supported by source: cache insertion occurs before command parsing and RVO dispatch. The dedup guard precedes insertion, but no evidence shows it skipped this original message.
- WA already consults its captured media index and exact cache before falling back to quote. No inappropriate data-source selection is established.
- Dino's Android profile and raw-payload retention explain plausible behavioral differences, but actual WhatsApp availability during this incident is unverified.

**Exact incident cause: UNKNOWN.** Source proves Dino's privacy-sensitive platform override and broader raw retention, not that they caused this incident or that copying them would be authorized.

## Reference behavior classification

- **A — safe reliability pattern:** bounded memory, early cache insertion, exact-ID lookup, same-chat validation, canonical alias dispatch, deduplication, and honest incomplete-payload errors. WA-AGENT already has these.
- **B — ordinary authorized media handling:** download an exact quoted/cached message only when WhatsApp supplied normal retrieval fields. WA-AGENT already uses its existing media pipeline.
- **C — privacy-sensitive View Once behavior:** Android profile/client-payload override intended to change WhatsApp delivery, raw View Once disk storage, protobuf interception, thumbnail fallback, or relaying altered wrappers. Do not adopt.
- **D — unsupported/unverifiable:** recent/hash/file-length/media-timestamp matching across messages, forced reconnect behavior, or claims of live success based on source alone. These do not establish that a candidate is the exact authorized target.

## Phase 3 plan outcome, checks, and changes (historical snapshot)

At the Phase 3 checkpoint, no safe defect was proven, so no runtime source change or regression test was justified. Phase 4 implementation changes are recorded below; Dino_MD_V2 remains read-only.

- Source inspection: **PASS** for the traced source behavior; this is not incident reproduction.
- WA-AGENT automated tests: **BLOCKED / NOT RUN**. `package.json` has no test script; this checkout has no lockfile or local `node_modules`, and prior inspection found no local `tsx`. No install was attempted.
- Runtime tests: **NOT RUN**.
- Live WhatsApp validation: **NOT RUN**. No paired WA-AGENT runtime was accessed. Dino runtime and credentials were not accessed.
- Privacy review: no credentials, session material, media keys, URLs, message contents, or raw payloads were used in this comparison; no source modification changes data handling.

## Remaining blockers and live validation

On the authorized paired WA-AGENT runtime, validate a fresh ordinary incoming View Once message and immediate reply in private and group chats, then repeat after a controlled WA-AGENT restart. Record only event order, cache insertion acceptance, keyed lookup disposition, safe non-reversible message/chat correlation hashes, age/eviction or runtime state, and a boolean for retrieval-field availability. Never record media keys, tokens, credentials, message contents, or payload bytes. If quote fields are absent and no exact-message authorized cached buffer exists, unavailable is the correct result. Do not change companion profile, patch protocol behavior, or use heuristic candidate recovery as a workaround.

## Phase 4 implementation update

- No underlying incident cause was proven. The supplied `NOT_IN_CACHE` does not identify whether the original was not observed, deduplicated, evicted, lost across restart, or mismatched before lookup.
- Added privacy-safe View Once ingress diagnostics in `server/whatsappRuntime.ts`. Confirmed detections record private/group, process-keyed chat/sender/message hashes, normalized media kind, caption-presence only, receive/queue timing and stage, runtime connection state, cache insertion result, eviction count/reason, and whether payload retrieval fields exist. No caption text or media fields are logged.
- `server/messageMonitor.ts` now reports cache insertion skips, successful insertion, and eviction count; lookups include age for hits and expired entries. Existing exact message-ID lookup, TTL policy, 600-entry limit, and strict chat validation remain in place.
- RVO cache lookup diagnostics in `server/rvoService.ts` use the same process-scoped HMAC hashes and report lookup reason, age when known, and whether the quoted/cached object contains retrieval fields. The existing raw stanza ID in a media-index rejection log was removed.
- `server/rvoDiagnostics.ts` creates short HMAC-SHA256 correlation values using a random in-memory process key. Values are stable only for that process and cannot be compared across restarts. No persisted identifier map or stable secret was added.
- `server/phase3.test.ts` asserts insertion and lookup age results. `server/rvoDiagnostics.test.ts` checks correlation-hash stability, distinctness, format, and absence of raw identifier content.
- No change was made to message resolution, queue ordering, persistence, session state, or profile: evidence does not establish a defect there. No restricted-media recovery behavior was added.

### Phase 4 verification

- **PASS:** `node --experimental-strip-types --test server/rvoDiagnostics.test.ts` — 1 test passed.
- **BLOCKED (prerequisite):** `node --experimental-strip-types --test server/rvoService.test.ts server/rvoCompatibility.test.ts` — both test files fail to load because local package `pino` is absent. There is no `node_modules` or package-manager lockfile in this WA-AGENT checkout, so dependencies were not installed or resolved.
- **NOT RUN:** full regression, TypeScript/lint, integration/runtime, and live WhatsApp tests. The project has no `test` script or `engines` field. Environment Node is `v22.24.0`; no package manager can be selected from an existing lockfile here.
- **Source review only:** no live event trace established the historical cache-miss cause. Detection logging is implemented at source level but has not been verified in an authorized paired WhatsApp runtime.
