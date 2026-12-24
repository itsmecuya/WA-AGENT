# Security Policy — CUYARA Core (`com.cuyara.core`)

**Maintainer / Developer:** SURYA ALFARIZKY (`@ITSME.CUYA`)  
**Developer Hub:** https://itsmecuya.vercel.app/  
**Official Release Repository:** https://github.com/itsmecuya/CUYARA-Core

---

## 1. Security Architecture Highlights

CUYARA Core enforces defense-in-depth across its Android Kotlin host, embedded Node.js runtime, Business Center, and Remote Control tunnel:

- **Fail-Closed Authentication & Storage:**
  - `UserAuthManager` (`server/userAuthManager.ts`) fails closed when `users.json` exists or fails to parse, enforces scrypt password hashing + HMAC-SHA256 tokens (`cuy1` / `tkt1`), and persists session revocations (`revoked-sessions.json`).
  - `LocalOwnerSecurityManager` (`server/localSecurityManager.ts`) stores Owner PINs encrypted via Android Hardware Keystore / `SecretCrypto` (`owner-lock.enc`) and fails closed on unreadable lock files.
  - `SecretCrypto` runs in strict Android Keystore mode (`CUYARA_STRICT_KEYSTORE=1`) without silently downgrading to plaintext `.cuyara_master.key` when Keystore is configured and fails.
- **Host Isolation & Cookie/CSRF Hardening:**
  - Multi-host session tokens, Owner PIN tokens, and cookies (`cuyara_rctx_<hostId>` / `cuyara_ctx`) are strictly bound to `hostId` and AES-GCM encrypted (`cs1.*`, `HttpOnly`, `SameSite=Lax`, `Path=/remote/<hostId>`).
  - State-changing requests and WebSocket `/ws/bot` upgrades enforce `Origin` allowlists, `Sec-Fetch-Site` checks, and `x-cuyara-host-id` validation.
  - Reverse-proxy forward headers (`X-Forwarded-For`, etc.) cannot spoof localhost loopback identity.
- **Granular RBAC & Device Revocation:**
  - Remote devices (`VIEW_ONLY`, `OPERATOR`, `REMOTE_ADMIN`) and LAN tokens (`READ_ONLY`, `OPERATOR`, `ADMIN_LAN`) enforce server-side least privilege (`403 REMOTE_SCOPE_FORBIDDEN` / `LAN_SCOPE_FORBIDDEN`).
  - Token rotation increments `tokenVersion` (`rVer`), updates encrypted cookies, invalidates previous credentials, and closes stale WebSockets (`4001`).
  - Sensitive routes (raw AI API keys, Owner PIN mutations, WhatsApp `creds.json`, custom ZIP plugins) are restricted to the physical Host (`HOST_ONLY`).
- **Network & Media SSRF Protections:**
  - Outbound HTTP integrations (Webhooks, Image Hosting, AI providers, Dynamic QRIS) disable automatic `30x` redirects (`redirect: 'manual'`) and reject private/loopback/metadata IPs.
  - LAN TCP `9100` printer dispatch enforces byte-level RFC1918 / IPv6 ULA allowlisting with all-record DNS resolution and canonical IP pinning.
- **Android Native Host & Signing Verification:**
  - `BotWebViewClient` and `MainActivity` disable `allowFileAccess`, `allowContentAccess`, `domStorageEnabled`, multiple windows, and mixed content; non-local `https://` links open externally without WebView bridges.
  - `AppUpdateManager` requires official `itsmecuya/CUYARA-Core` HTTPS URLs, a valid 64-character SHA-256 checksum, `com.cuyara.core` package match, anti-downgrade check, and release certificate check.
  - Official Release APKs use APK Signature Scheme v2 & v3 with pinned certificate SHA-256:  
    `5C:60:50:9C:4D:B3:A5:2F:54:55:2B:06:E0:97:96:18:03:3A:05:DE:04:7D:6E:D2:E3:F4:16:37:7F:8C:52:DE`

---

## 2. Known Architectural & Operational Boundaries (Honest Disclosure)

- **Plugin Trust Model (`server/pluginTrust.ts`):** Bundled plugins are verified via SHA-256 (`BUNDLED_VERIFIED`). Custom external plugins (`OWNER_APPROVED`) require explicit Owner PIN re-authentication and risk acceptance because JavaScript executes inside the single embedded Node process (`node:vm` is not treated as an OS security sandbox).
- **Token Rotation vs. Historical Reuse Auto-Revoke:** Rotating a remote device token invalidates the previous token/cookie (`401`) and evicts active WebSockets (`4001`); older rotated cookies/tokens are rejected rather than automatically revoking the newly issued device session.
- **Developer Technical Notifications (`server/connectionNotifier.ts`, `server/messageFormatter.ts`):** Retained by project owner decision for early-stage operational monitoring and connection recovery diagnostics. On WhatsApp `PAIRING_ACTIVATION`, `INITIAL_CONNECT`, or `RECONNECT` events, CUYARA Core sends a deduplicated (`recoveryEventKey`), bounded-retry WhatsApp status message to the designated developer contact (`628172300004`, configured as `PERMANENT_DEVELOPER_WHATSAPP`) containing **only minimum technical metadata**: connection state (`AKTIF` / `PULIH / RECONNECT`), random non-hardware `installationId`, bot number label (respecting `sensorNomor` masking when enabled), app build version (`1.0.0`), WIB timestamp, event label, offline duration (on reconnect), and opt-in location permission status (`Status Izin: Lokasi tidak diizinkan (opt-in nonaktif)` by default in `WhatsAppBotRuntime`). **Strictly excluded:** chat contents, contact lists, Business Center/POS databases, API keys, Owner PINs, passwords, WhatsApp `creds.json`, QR/pairing codes, and raw GPS coordinates. Hardcoded WhatsApp owner command privilege from `628172300004` remains strictly blocked (`NON_OWNER`).
- **Android Location Permission Policy (`AndroidManifest.xml`, `MainActivity.kt`, `BackgroundReliabilityManager.kt`, `AppPermissionsPanel.tsx`):**
  - **Manifest:** `ACCESS_COARSE_LOCATION` and `ACCESS_FINE_LOCATION` are retained as optional opt-in permissions; `ACCESS_BACKGROUND_LOCATION` is strictly absent.
  - **Runtime Request:** Never requested automatically in `onCreate()`/`onResume()`. Location permissions are requested **only** when the user explicitly taps the manual opt-in action in Android App Permissions Center (`AppPermissionsPanel.tsx` -> `SystemReliabilityBridge.requestLocationPermission()`).
  - **GPS Coordinate Access:** Currently **not connected** — no `LocationManager`, `FusedLocationProviderClient`, `Geocoder`, or `navigator.geolocation` coordinate reading exists anywhere in the codebase, and `/api/system/device-context` explicitly rejects raw GPS coordinate pairs (`HTTP 400`).
- **Release R8 Flag:** `isMinifyEnabled = false` in `android/app/build.gradle.kts` remains temporarily disabled pending physical `arm64-v8a` device verification of Javet `6.0.4` + FFmpegKit `8.1.9`.

---

## 3. Reporting a Vulnerability

**Do NOT open public GitHub Issues for unpatched security vulnerabilities, credential leaks, or bypass exploits.**

Report vulnerabilities privately to **SURYA ALFARIZKY (`@ITSME.CUYA`)** via official contact channels on **https://itsmecuya.vercel.app/** or GitHub private security advisory (when enabled on `itsmecuya/CUYARA-Core`).

Please include:
1. Affected component/file/endpoint and version/build (`v1.0.0`, `com.cuyara.core`).
2. Step-by-step reproduction steps or minimal proof-of-concept (redact all real tokens/sessions/numbers).
3. Impact assessment (authentication bypass, privilege escalation, SSRF, data exposure, etc.).
