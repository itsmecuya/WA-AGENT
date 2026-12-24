# WA AGENT — Security, Privacy & Reliability Report

**Date**: 2026-12-24  
**App Identity**: **WA AGENT** (`wa.agent.cuya`, `versionName: 1.0.0`, `versionCode: 1`)  
**Status**: **DONE** (codebase audit, hardening & automated security regression checks; external penetration testing **NOT RUN**)  
**Change Control**: Workspace-only modifications.

---

## 1. Scope Checked

- Credential & secret handling across `src/`, `server/`, `server.ts`, `.env.example`
- File handling, path traversal, and MIME safety (`server/studioArchive.ts`, `server/apiController.ts`, `server/configManager.ts`)
- Cross-chat isolation, read-receipt privacy, and RVO key redaction (`server/rvoService.ts`, `server/logger.ts`)
- XSS/CORS/injection checks across frontend & Express routes
- Authentication & media URL signing (`src/core/controlApiClient.ts`, `src/core/apiBase.ts`)
- User data retention & explicit deletion controls (`StudioArchiveStore`, `ConfirmActionModal`)

---

## 2. Safeguards Verified & Applied

1. **Secrets & Environment**:
   - Pattern scan confirmed zero hardcoded API keys (`AIza...`, `sk-...`, `ghp_...`).
   - `.env.example` documents `APP_URL=`, `GEMINI_API_KEY=`, `PORT=`, and existing runtime variables with empty placeholder values.
2. **Path Traversal & Media Hardening**:
   - `resolveSafeSubpath()` in `server/configManager.ts` normalizes paths with `path.resolve`, strips backslashes and null bytes, and strictly enforces `target === resolvedBase || target.startsWith(resolvedBase + path.sep)`.
   - `ALLOWED_MEDIA_MIME_RE` in `server/studioArchive.ts` excludes `image/svg+xml` and `text/html`.
   - `/api/bot/studio/media/:recordId/file` rejects `..`, `/`, and `\\` in `recordId`, sets `X-Content-Type-Options: nosniff`, and now forces `Content-Disposition: attachment` for `application/json`, `application/zip`, `application/x-zip-compressed`, and `text/plain`.
   - `controlApiClient.getStudioMediaUrl()` now uses `buildAuthenticatedMediaUrl()` so media requests carry valid media tickets / local auth tokens and active `botId` isolation.
3. **XSS & CORS Hygiene**:
   - Codebase scan returned zero occurrences of `dangerouslySetInnerHTML`, `innerHTML =`, or wildcard `Access-Control-Allow-Origin: *`.
4. **Privacy, Read Receipts & Log Redaction**:
   - Zero `readMessages()` or mark-as-read calls exist in `StudioArchiveStore`, `rvoService.ts`, or `StudioInboxView.tsx`.
   - `mediaKey` remains redacted in `server/logger.ts` (`SENSITIVE_PATTERNS`).
   - Cross-chat mismatch checks remain enforced in `executeRvoCommand()`.
   - Explicit confirmation modals (`ConfirmActionModal`) guard single-conversation deletion, full archive clearing, rule/destination deletion, and log clearing.
5. **Reliability & Concurrency**:
   - Added request-sequence guards (`listReqIdRef`, `msgReqIdRef`) in `StudioInboxView.tsx` to eliminate stale async overwrite races.
   - `StudioArchiveStore` persists locally with retention bounds and never blocks WhatsApp message handling if disk write fails.

---

## 3. Security Tests Executed & Results

- `server/studioArchive.test.ts` (path traversal rejection & safe lookup): **PASSED**.
- `server/p0SecurityPrivacy.test.ts`: **PASSED**.
- `server/p1SecurityAccessControl.test.ts`: **PASSED**.
- `server/securityAuditRegression.test.ts`: **PASSED**.
- `server/ws3TrustAndRouting.test.ts` (RBAC, Owner PIN, LAN scope, cross-user isolation, loop blocking): **PASSED**.
- `server/rvoService.test.ts` (`mediaKey=[REDACTED]`, cross-chat rejection, dedup): **PASSED**.

---

## 4. Risks & Not Verified

- No dependency vulnerability scan (`npm audit`) was run because no `package-lock.json` is committed in this workspace.
- Remote proxy / real TLS reverse-proxy deployment headers and Android Keystore hardware-backed encryption require testing in a real staging/device environment (`NOT RUN`).
