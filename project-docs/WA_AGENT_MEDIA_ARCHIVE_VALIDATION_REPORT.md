# WA AGENT — Media Archive Validation Report

**Date**: 2026-12-24  
**Scope**: Normal-media auto-archive pipeline (`Incoming Message → Media Queue → Download → Validate → Local Storage → Media Index → Studio Renderer`)

## 1. Root Cause of Earlier `IMAGE · 210.1 KB / Media belum tersimpan di arsip lokal.`
Direct read-only inspection of the live Studio conversation `130533099106493@lid` revealed the exact timeline:

| Message ID | Timestamp (UTC) | Caption | Size | Status | Root Cause |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `3EB06C33BB25BEFDDBE7E5` | `16:48:25Z` | `Hssja` | `215,093 B` (210.1 KB) | `UNAVAILABLE` (`dlStatus: undefined`) | Received **before** auto-archive media queue existed |
| `A5090F981CC6871F1E10A551C3B953BA` | `16:55:58Z` | `Tes` | `215,093 B` (210.1 KB) | `UNAVAILABLE` (`dlStatus: undefined`) | Received **before** auto-archive media queue existed |
| `3EB04C537AB13E00D9BD13` | `17:19:21Z` | `.hashahaha` | `215,093 B` (210.1 KB) | **`AVAILABLE` (`dlStatus: SAVED`, `hasPath: true`)** | Auto-archived **after** recovery |
| `3EB096AB0D859831F024FE` | `17:38:49Z` | `Tester` | `215,093 B` (210.1 KB) | **`AVAILABLE` (`dlStatus: SAVED`, `hasPath: true`)** | Auto-archived **after** recovery + consent update |

**SHA-256 Deduplication Live Proof**: `savedCount: 2` while `usedBytes: 215093` (only **one** physical blob stored for the two identical 215,093-byte JPEG files).

## 2. Safeguards & Recovery Improvements Verified
- **Auto-enqueue**: `whatsappRuntime.ts:7929` (outgoing bot-own) and `8068` (incoming) call `enqueueStudioNormalMedia()` for non-View Once media whenever `mediaDownloadStatus === 'QUEUED'`.
- **Reconnect resumption (new fix)**: `setDefaultMediaDownloader(fn)` re-binds waiting `pendingQueue` jobs and resumes in-memory `QUEUED` normal-media records after reconnect without duplication.
- **Retention respect (new fix)**: `retryMediaDownload()` refuses to silently re-download media marked `RETENTION_REMOVED`.
- **Security & validation**: Magic-byte MIME validation blocks HTML/SVG spoofing; filenames are sanitized; cross-bot access is isolated via `resolveRuntime(req)`; traversal probes return `400`; `studio_archive.json` never stores raw `mediaKey` or `directPath`.
- **Consent-only retention**: Storage capacity warnings (`NEAR_LIMIT` / `FULL`) never delete any existing blob automatically; explicit approval via `POST /api/bot/studio/storage/cleanup/approve` (`confirmed: true`) is required.

## 3. Verification Status
| Media Type | Automated Test | Live Preview QA |
| :--- | :--- | :--- |
| Normal `IMAGE` (210.1 KB PNG/JPEG) | PASS (`studioMediaArchive.test.ts`) | **PASS** (2 live `SAVED` JPEGs, `usedBytes: 215093` deduped) |
| `VIDEO` | PASS (`studioMediaArchive.test.ts`) | NOT RUN (needs manual test video) |
| `GIF` | PASS (`studioMediaArchive.test.ts`) | NOT RUN |
| `AUDIO` / `VOICE_NOTE` | PASS (`studioMediaArchive.test.ts`) | NOT RUN (needs manual test VN) |
| `DOCUMENT` | PASS (`studioMediaArchive.test.ts`) | NOT RUN (needs manual test doc) |
| `STICKER` | PASS (`studioMediaArchive.test.ts`) | NOT RUN (needs manual test sticker) |
| View Once (`PRIVACY_RESTRICTED` / incomplete) | PASS (`rvoService.test.ts`, `rvoCompatibility.test.ts`) | Honest `WARN PAYLOAD_INCOMPLETE` observed; no bypass |

## 4. Residual Risks
- The 2 pre-recovery images (`16:48:25Z`, `16:55:58Z`) remain honestly marked `UNAVAILABLE` because their live encrypted payload is no longer in memory; they are **not** deleted or faked.

## 5. Changed Files
- `server/studioArchive.ts`
- `server/studioStorageConsent.test.ts`
