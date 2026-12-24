# WA AGENT — Studio Media Archive Report

**App:** WA AGENT (`wa.agent.cuya`, v1.0.0 Build 1)  
**Target Regression:** Normal incoming/outgoing images displaying `IMAGE · 210.1 KB — Media belum tersimpan di arsip lokal.`  
**Status Summary:** **PASS (automated real-byte regression & local API checks)** · **APK BUILD: NOT RUN** · **LIVE WHATSAPP QA: NOT RUN**

---

## 1. Initial Problem & Root Cause

**Symptom:** Sending a normal (non-View Once) image displayed `IMAGE · 210.1 KB — Media belum tersimpan di arsip lokal.`

**Exact Root Cause:**  
`StudioArchiveStore` (`server/studioArchive.ts`) previously had **no** media downloader, **no** download queue, and **no** auto-archive settings for normal media. Across the entire codebase, `studioArchive.linkCapturedMedia()` was called in only two View Once paths (`whatsappRuntime.ts` inside `if (isViewOnce)` and inside `executeRvoCommand`). Every normal `IMAGE`, `VIDEO`, `GIF`, `AUDIO`, `VOICE_NOTE`, `DOCUMENT`, and `STICKER` received `getCapturedMediaById(messageId) === null` and immediately persisted `mediaAvailability = 'UNAVAILABLE'` with `"Media belum tersimpan di arsip lokal."`.

---

## 2. Architecture Implemented

```
Incoming / Outgoing / Bot-Sent Message
  → StudioArchiveStore.archiveMessage()
  → Media Policy Check (autoDownloadMedia, allowedMediaKinds, maxMediaFileSizeMb)
  → Bounded Download Queue (concurrency=2, timeout=20s, up to 3 attempts with backoff)
  → Baileys downloadMediaMessage + reuploadRequest inside scoped temp workspace
  → Magic-Byte MIME Validation (blocks disguised HTML/SVG/XML/script payloads)
  → SHA-256 Content-Addressable Blob Storage (downloads/studio/blobs/<sha256>.<ext>)
  → Storage Budget Enforcement (maxMediaStorageMb, evicts oldest Studio-owned blobs only)
  → Hardened Authenticated Media API (GET /api/bot/studio/media/:recordId/file)
  → Studio UI Preview (image/sticker/video/GIF/audio/voice-note/document + onError fallback + Retry button)
```

---

## 3. Key Features & Security Hardening

- **Real normal-media auto-archive** for `IMAGE`, `VIDEO`, `GIF`, `AUDIO`, `VOICE_NOTE`, `DOCUMENT`, and `STICKER` (incoming, user outgoing, and bot outgoing).
- **SHA-256 deduplication:** Identical bytes share a single blob on disk. Deleting a conversation unlinks a blob **only** when zero remaining messages reference it.
- **Magic-byte MIME validation (`detectAndValidateStudioMediaMime`):**
  - Fixed legacy MIME regex typo (`application/text/plain`).
  - Promotes real JPEG/PNG/WEBP/GIF/MP4/MOV/3GP/WEBM/OGG/MP3/WAV/PDF/ZIP signatures from `application/octet-stream`.
  - Preserves OOXML declared MIME types on valid ZIP headers.
  - Rejects HTML/SVG/XML/script payloads disguised as images, videos, or audio (`MIME_MISMATCH`).
  - Re-checks magic bytes on serve in `resolveMediaFile()` and emits `X-Content-Type-Options: nosniff`, `ETag`, and forced `attachment` for `json`/`zip`/`text/plain`/`octet-stream`.
- **No secret persistence:** Downloadable `WAMessage` objects are cached strictly in a bounded in-memory LRU (`MAX_RECENT_DOWNLOADABLE_CACHE = 120`) for manual Retry and cleared on `dispose()`. Raw `mediaKey` and `directPath` are **never** written to `studio_archive.json`.
- **Per-bot isolation:** Separate `StudioArchiveStore` instances keep separate directories and archive indices; Bot B cannot resolve Bot A's media record IDs.
- **Settings & controls (UI + API):**
  - `PUT /api/bot/studio/media-settings`: `autoDownloadMedia`, `maxMediaFileSizeMb` (1–100 MB), `maxMediaStorageMb` (10–2048 MB), `allowedMediaKinds`.
  - `POST /api/bot/studio/media/:recordId/retry`: manual retry for failed/skipped normal media (rejects View Once bypass; View Once stays on the legitimate `.rvo` path).
  - Storage usage readout (`usedBytes`, `savedCount`, `queuedCount`, `failedCount`) in Studio settings modal.
- **Fault isolation:** Download failures, timeouts, permanent `401`/`403`/`404`/`410`, oversized files, or storage limits never break text/metadata message archiving or bot command handling.

---

## 4. Modified Files

- `/server/types.ts` & `/src/core/autoReadStoryTypes.ts`
- `/server/studioArchive.ts`
- `/server/whatsappRuntime.ts`
- `/server/apiController.ts`
- `/src/core/controlApiClient.ts`
- `/src/components/StudioInboxView.tsx`
- `/server/studioMediaArchive.test.ts` (new comprehensive regression suite)

---

## 5. Verification Results

- **Real 210.1 KB (`215,142` bytes) PNG regression test (`server/studioMediaArchive.test.ts`):** **PASS**
  - Built structurally valid PNG (signature, `IHDR`, padding `tEXt`, zlib-compressed `IDAT`, CRC32, `IEND`) at exact `215,142` bytes.
  - Verified queue → download → validation → disk blob → `resolveMediaFile()` → exact byte equality → exact size → `image/png` MIME → matching SHA-256 → zero `mediaKey`/`directPath` on disk → reload persistence → cross-bot isolation (`null`).
- **All media kinds (`IMAGE`, `VIDEO`, `GIF`, `AUDIO`, `VOICE_NOTE`, `DOCUMENT` with traversal filename `../../evil/../laporan.pdf`, `STICKER`) + SHA-256 dedupe + ref-counted delete:** **PASS**
- **MIME spoofing rejection (HTML & SVG disguised as JPEG/PNG):** **PASS**
- **Retry backoff, permanent 404 stop-at-1, manual retry recovery, `autoDownloadMedia: false`, `maxMediaFileSizeMb` skip:** **PASS**
- **Live HTTP API checks:**
  - `GET /api/bot/studio/conversations` → `200`, `schema=2`, `hasMediaSettings=true`, `hasMediaStats=true`
  - `GET /api/bot/studio/media/..%2F..%2Fetc%2Fpasswd/file` → `400`
  - `GET /api/bot/studio/media/non-existent-id/file` → `404`
- **APK build & live WhatsApp device QA:** **NOT RUN** (JDK/Gradle/SDK unavailable; no live WhatsApp session used).

---

## 6. Remaining Risks & Untested Items

- Real Baileys CDN download / `updateMediaMessage` re-upload behavior against live WhatsApp servers was **not** executed against a paired account (`NOT RUN`).
- Video/audio codec playback inside Android WebView requires on-device QA (`NOT RUN`).
- In-memory retry cache holds the last 120 downloadable messages; if the app restarts before retrying an older failed media message, the user will see `"Payload media tidak lagi tersedia di cache runtime."` instead of a fake success.
