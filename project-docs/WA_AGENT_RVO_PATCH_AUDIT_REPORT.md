# WA AGENT — Claude Patch Audit Report (`Browsers.android('13')`)

**Date**: 2026-12-24  
**Decision**: **REJECTED — NOT APPLIED**

## 1. Proposed Patch Audited
```diff
- browser: Browsers.ubuntu('Chrome'),
+ browser:
+   state.creds.account && process.env.WA_COMPANION !== 'web'
+     ? Browsers.android('13')
+     : Browsers.ubuntu('Chrome'),
```

## 2. Files Inspected
- `package.json` (`@whiskeysockets/baileys: "7.0.2"`)
- `server/whatsappRuntime.ts:6533-6548` (`makeWASocket` config)
- `node_modules/@whiskeysockets/baileys/lib/Utils/browser-utils.js:17-26`
- `node_modules/@whiskeysockets/baileys/lib/Utils/validate-connection.js:16-86`
- `node_modules/@whiskeysockets/baileys/lib/Utils/companion-reg-client-utils.js:14-34`

## 3. Verified Technical Findings
| Question | Verified Finding |
| :--- | :--- |
| Baileys version | `@whiskeysockets/baileys` **`7.0.2`** |
| Does `Browsers.android('13')` exist? | **Yes** (`browser-utils.js:21`), returns `['13', 'Android', '']`. (`Browsers.ubuntu('Chrome')` returns `['Ubuntu', 'Chrome', '22.04.4']`.) |
| What does `validate-connection.js` change? | (1) Line 16: `platform` flips from `UserAgent.Platform.WEB` → **`UserAgent.Platform.ANDROID`**. (2) Line 48: **`payload.webInfo` is completely omitted** when `browser[1]` contains `'android'`. (3) Line 71: `DeviceProps.PlatformType` flips from `CHROME` → **`ANDROID_PHONE`**. |
| What does `companion-reg-client-utils.js` do? | `getCompanionWebClientType(['13', 'Android', ''])` falls through to `CompanionWebClientType.OTHER_WEB_CLIENT` (`9`) instead of `CHROME` (`1`). |
| When is `browser` evaluated? | On **every socket creation** (initial pairing **and every reconnect** in `whatsappRuntime.ts:6540`). |
| Lifecycle risk with `state.creds.account` | Switching `browser` once `state.creds.account` exists changes the login client identity (`WEB` → `ANDROID`, omitting `webInfo`) relative to the companion registration created under `CHROME`. This risks session rejection, unexpected disconnect, or forced re-pairing. |
| Evidence that browser profile causes missing RVO media payload? | **NONE.** The live paired Preview session on `Browsers.ubuntu('Chrome')` is `CONNECTED` (`VALID`), receives normal 215,093-byte JPEG images, downloads them, validates MIME, hashes with SHA-256, and serves them in Studio. Missing View Once payloads stem from cache miss (`NOT_IN_CACHE`), restart payload stripping, and WhatsApp View Once privacy restrictions. |

## 4. Decision & Rationale
- **Do NOT apply** the `Browsers.android('13')` patch.
- Keeping `browser: Browsers.ubuntu('Chrome')` preserves the active paired session identity and avoids speculative protocol changes unsupported by evidence.
- **Session safety verified**: After restarting the local dev server with non-socket fixes, the existing paired session reconnected immediately on probe 1 (`connectionState: "CONNECTED"`, `sessionState: "VALID"`).

## 5. Changed Files
- **None** for socket identity (`server/whatsappRuntime.ts:6540` intentionally left unchanged).
