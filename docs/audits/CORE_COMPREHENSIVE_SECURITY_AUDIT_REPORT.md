# CUYARA Core — Comprehensive Adversarial Security Audit Report

**Audit ID:** `CORE-COMPREHENSIVE-SECURITY-AUDIT-01`  
**Product:** CUYARA Core (`com.cuyara.core`, Debug `com.cuyara.core.debug`)  
**Source Repository:** `itsmecuya/SC-CUYARA-Core` (Branch `main`)  
**Assessment Post:** Source-Side Workstreams WS1–WS6, P0/P1 Hardening & WS8  
**Methodology:** Evidence-Based, Adversarial Inspection + Isolated Regression PoCs  
**Overall Release Verdict:** **`NOT RELEASE READY`**

---

## 1. Executive Summary & Overall Release Verdict

CUYARA Core is a hybrid Android (`Kotlin` + `WebView` + embedded `Javet` ARM64 Node.js) and Node.js (`Express` + `WebSocket` + `Baileys 7.0.2` + `React 19`) WhatsApp automation and Multi-Store Business Center platform. Following source workstreams WS1–WS6 and WS8, foundational controls—removal of the legacy `628172300004` telemetry/owner backdoor, fail-closed `PluginTrust` signing/reauthentication, consolidated `forwardingCore.ts` anti-loop routing, LAN `#DASBOR` token scoping, business concurrency mutex + SHA-256 WAL, and SSRF validation on thermal printers—are present in source.

This comprehensive adversarial audit independently verified those guarantees across all 10 security domains (`A`–`J`) and **uncovered 8 confirmed exploitable P0/High/Medium vulnerabilities** in the Express/WebSocket/auth/outbound/plugin/WhatsApp layers, alongside **1 critical Android source compilation defect** and several high/medium architectural risks. All **8 server-side confirmed vulnerabilities (`F-01` through `F-08`)** have now been remediated in source and verified against an 8-case adversarial regression suite (`server/securityAuditRegression.test.ts`: `8/8 PASS`).

### Verdict: **`NOT RELEASE READY`**

CUYARA Core **must not** be released as a production APK or deployed until the remaining release blockers outside the server TypeScript layer are closed and verified:

1. **Confirmed CRITICAL Android Compilation Defect (`F-09`)**: `android/app/src/main/java/com/cuyara/core/MainActivity.kt` (lines 37, 233) and `android/app/src/main/java/com/cuyara/core/webview/BotWebViewClient.kt` (line 18) import and instantiate `com.cuyara.core.webview.BridgeShimInjector`, which **does not exist** anywhere under `android/`. Kotlin/Gradle APK compilation will fail until restored or removed.
2. **Absent Frozen Runtime Asset Bundle (`F-10`)**: `android/app/src/main/assets/bot-runtime/server-bundle.cjs` is absent in the workspace, causing `6/13` assertions in `server/embeddedRuntime.test.ts` and `server/fix007RuntimeAndSigning.test.ts` to fail (`302/308` total runnable tests pass; `0` failures in the `302` active tests). Running `npm run bundle:android-assets` and Android CI Gradle/R8 builds was excluded per sandbox rules.
3. **Unminified Release APK & Incomplete Supply-Chain Lockfile (`F-11`, `F-17`, `F-18`)**: `android/app/build.gradle.kts:193` still sets `isMinifyEnabled = false` on release builds, `.github/workflows/ci-build.yml:41–46` falls back to unpinned `npm install --no-audit --no-fund` because `package-lock.json` is absent alongside `bun.lock`, and physical device / live WhatsApp / live hardware QA remains **NOT RUN**.

---

## 2. Scope, Repository State, and Verification Boundaries

| Verification Dimension | Observed State & Exact Metrics |
|---|---|
| Workspace Path | `/app/applet` (`.git` absent in imported workspace) |
| Live Local Server (`:3000`) | `GET http://127.0.0.1:3000/api/health` -> `HTTP/1.1 200 OK` (`ready: true`, `authEnforced: false`, `storageMode: "LOCAL_KEY_FILE"`) |
| TypeScript Check | `npm run lint` (`tsc --noEmit`) -> **`0` errors** |
| Vite Production Build | `npm run build` (`vite build`) -> **PASS (`1.70s`, `2,484` modules, entry `457.01 kB`)** |
| Dependency Audit | `bun audit` (`v1.4.5`, `498` packages via `bun.lock`) -> **`0` vulnerabilities**; `npm audit` -> fails (`ENOLOCK`, no `package-lock.json`) |
| Security Audit Regression Suite | `npx tsx --test server/securityAuditRegression.test.ts` -> **`8/8 PASS` (`5.49s`)** |
| Full Automated Test Suite | `npx tsx --test --test-concurrency=1 server/*.test.ts src/core/*.test.ts` -> **`302/308 PASS` (`168.15s`)**; `0` failures in active tests; `6` failures strictly due to missing `server-bundle.cjs` in `embeddedRuntime.test.ts` (3) and `fix007RuntimeAndSigning.test.ts` (3) |
| Excluded / Non-Verifiable in Sandbox | Android Gradle/R8 APK build, `npm run bundle:android-assets`, GitHub Actions, Vercel Developer Hub, physical `arm64-v8a` phone, live WhatsApp multi-device pairing, Bluetooth/LAN thermal printer, encrypted remote tunnel |

---

## 3. System Architecture & Trust Boundaries

```text
+-------------------------------------------------------------------------+
| Android Host (com.cuyara.core, minSdk 26 / targetSdk 36 / arm64-v8a)    |
|  - MainActivity + WebView (http://127.0.0.1:<port>/ + appassets)        |
|  - BotWebViewClient + @JavascriptInterface bridges                      |
|    (__CuyaraCoreNativeRpc, __CuyaraCoreSystemBridge)                    |
|  - AndroidKeystoreSecretStore + AppUpdateManager + BotForegroundService |
+------------------------------------+------------------------------------+
                                     | Loopback HTTP/WS (x-cuyara-local-token)
                                     v
+-------------------------------------------------------------------------+
| Node.js Runtime (server.ts, Dual HTTP/WS Listeners: Primary + LAN)      |
|  - Primary Server (:3000): Local WebView + Optional Multi-User Auth     |
|  - LAN Server (optional #DASBOR): Private RFC1918/ULA HTTP + WS         |
|  - Express API (server/apiController.ts, ~7,112 lines)                  |
|  - MultiBotManager + TenantScope + UserAuthManager + LocalOwnerSecurity |
|  - WhatsAppBotRuntime (Baileys 7.0.2) + ForwardingCore + CommandHandler |
|  - BusinessStoreEngine (WAL + Mutex) + BusinessPrinterEngine            |
|  - OpenPluginHost (vm.Script same-process) + PluginTrust (fail-closed)  |
|  - Outbound Fetch Clients (Webhook, ImageHosting, AI, Dynamic QRIS)     |
+-------------------------------------------------------------------------+
```

### Primary Trust Boundaries Evaluated
1. **Unauthenticated Network -> Primary Server vs. LAN `#DASBOR` Server**: Proxy-header spoofing, WS `Origin` validation (CSWSH), and loopback exemptions.
2. **Multi-Account / Multi-Bot API Consumers**: Tenant isolation (`TenantScope`), `botId`/`userId` scoping, session/ticket revocation (`sid`), and business RBAC per store.
3. **Host Process -> Plugin Runtime (`OpenPluginHost`)**: Trust classification (`BUNDLED_VERIFIED`, `OWNER_APPROVED`, `UNTRUSTED`), SHA-256 package integrity, and static pattern checks vs. same-process `node:vm`.
4. **WhatsApp Remote Senders (`PUBLIC` / `SELF`) -> Local Runtime**: Command authorization (`isOwner`, `#save`, `#forward`, `#qrmedia`), LID/PN canonicalization, and loop prevention.
5. **Server Outbound Network -> External URLs**: Redirect-based SSRF (`301`/`302`/`307`/`308`), DNS rebinding TOCTOU, and TCP thermal printer LAN constraints.
6. **WebView Content <-> Android Native Host**: `@JavascriptInterface` token access, URL navigation boundaries, APK self-update verification, and `Keystore` fallback.

---

## 4. Domain A: Identity, Authentication & Session Security

### Controls Verified
- `LocalOwnerSecurityManager` hashes Owner PIN and recovery codes using `scrypt` with timing-safe comparisons and lockout counters; `UserAuthManager` derives `AES-256-GCM` keys cleanly and invalidates session tokens on password change (`passwordChangedAtMs`).
- **No legacy `628172300004` hardcoded owner identity or bypass** remains in `whatsappRuntime.ts` or `connectionNotifier.ts`.

### Findings in Domain A

#### `F-01` — Reverse-Proxy Header Loopback Spoofing & Unauthenticated LAN Network-State Toggle
- **Classification:** Confirmed vulnerability (**Remediated & Regression Tested**)
- **Severity / Confidence:** `HIGH` / High
- **Affected Files & Exact Locations:** `server/apiController.ts:86–164, 343–354, 697–702, 780–830, 985–997, 1323, 1496, 1709`; `server.ts:137–152, 693–698`
- **Vulnerable Behavior & Root Cause:** Multiple loopback trust checks inspected raw `req.socket?.remoteAddress` without rejecting requests carrying proxy-forwarding headers (`x-forwarded-for`, `forwarded`, `x-real-ip`, `x-forwarded-host`), and `/bots/network-recovered`, `/bots/network-state`, and `/bot/ops/device-health/report` were exempted from Owner PIN checks on loopback without proxy-header hygiene; additionally, `resolveBusinessContext` could credit `isLoopbackIp` even if routed through a local reverse proxy on `127.0.0.1`, and `/dashboard/lan/pairings/claim` on the LAN server lacked proxy-header rejection.
- **Attack Scenario:** If an operator runs an optional loopback-terminated reverse proxy (such as Tailscale Serve or nginx) on `127.0.0.1` forwarding untrusted clients, raw socket checks saw `127.0.0.1`, enabling attackers to satisfy `isLoopbackIp` on business/recovery routes (`OWNER` context or OTP recovery paths), claim LAN pairings via spoofed LAN routes, or flip `/api/bots/network-state` (`online: false`) to disrupt bot connectivity even when Owner PIN lock was configured.
- **Preconditions & Attacker Capabilities:** Local reverse proxy terminating on `127.0.0.1` forwarding remote traffic, or forged proxy headers targeting LAN listener.
- **Potential Impact:** Privilege escalation to local `OWNER` business role, exposure of loopback-restricted recovery/LAN pairing flows, and remote denial-of-service by forcing bots offline.
- **Evidence:** Direct inspection of `server/apiController.ts` and live server attack simulation in `server/securityAuditRegression.test.ts` (`AUDIT-REG-01`).
- **Remediation Implemented:** Added `hasUntrustedProxyForwardHeaders(req)` and `isDirectHostLoopback(req)` in `server/apiController.ts`, enforcing `!hasUntrustedProxyForwardHeaders(req)` on `resolveBusinessContext`, `verifyLocalLoopback`, `/security/owner/recover`, `/auth/recover-password`, `isOwnerPublicRoute` exemptions, and all 3 `/dashboard/lan/pairings/claim` gates; added `hasProxyForwardHeaders` enforcement on LAN HTTP & WS upgrades in `server.ts`.
- **Regression Tests Required:** `AUDIT-REG-01` in `server/securityAuditRegression.test.ts`.
- **Safe to Implement Immediately:** Yes (Implemented & Verified).

#### `F-03` — Session Revocation Lost Across Restart & Scoped WS/Media Tickets Ignored Revocation/Password Change
- **Classification:** Confirmed vulnerability (**Remediated & Regression Tested**)
- **Severity / Confidence:** `HIGH` / High
- **Affected Files & Exact Locations:** `server/userAuthManager.ts:200–236, 592–655`; `server/apiController.ts:960, 1847, 1875`
- **Vulnerable Behavior & Root Cause:** `UserAuthManager.revokedSids` was stored solely in process memory (discarded across server restarts), and `createScopedTicket`/`verifyScopedTicket` issued and validated `'ws'` and `'media'` tickets (`5m` TTL) without binding them to the parent session's `sid` or checking `revokedSids` and `user.passwordChangedAtMs`.
- **Attack Scenario:** An attacker holding a stolen session token logged out by the victim (`POST /api/auth/logout`) could replay the same token after an Android service or Node server restart; similarly, an attacker who obtained a `ws` or `media` ticket prior to logout or password rotation retained valid WebSocket/media access until ticket expiry.
- **Preconditions & Attacker Capabilities:** Capture of short-lived scoped ticket (`?ticket=`) or revoked `Authorization` bearer token before server restart / password change.
- **Potential Impact:** Unauthorized post-logout and post-password-reset session persistence across REST, WebSocket, and media routes.
- **Evidence:** Source inspection of `UserAuthManager` and isolated restart + ticket replay verification in `server/securityAuditRegression.test.ts` (`AUDIT-REG-03`).
- **Remediation Implemented:** Persisted non-expired `revokedSids` atomically to `revoked-sessions.json` (`loadRevokedSids()` / `saveRevokedSids()`), propagated `req.authSessionSid` from `verifySessionTokenWithMeta()` into `/auth/ws-ticket` and `/auth/media-ticket`, and enforced both `revokedSids` and `claims.iat >= user.passwordChangedAtMs - 1000` inside `verifyScopedTicket()`.
- **Regression Tests Required:** `AUDIT-REG-03` in `server/securityAuditRegression.test.ts`.
- **Safe to Implement Immediately:** Yes (Implemented & Verified).

#### `F-12` — Unauthenticated Default Non-Android Boot Mode When No Users & `CUYARA_REQUIRE_AUTH` Unset
- **Classification:** Architectural risk
- **Severity / Confidence:** `HIGH` / High
- **Affected Files & Exact Locations:** `server/userAuthManager.ts:259–272`; `server.ts` HTTP listener (`host: 0.0.0.0:3000` default)
- **Vulnerable Behavior & Root Cause:** Outside Android local runtime (`CUYARA_ANDROID_LOCAL_RUNTIME !== '1'`), if zero user accounts exist and neither `CUYARA_REQUIRE_AUTH=true` nor `CUYARA_ADMIN_PASSWORD` is configured, `UserAuthManager.isAuthEnforced()` returns `false`. Live inspection of `GET http://127.0.0.1:3000/api/health` in this sandbox confirmed `authEnforced: false, ownerLockConfigured: false`.
- **Attack Scenario:** A self-hosted desktop/VPS operator starts CUYARA Core with default settings on a reachable interface before registering the first user or setting `CUYARA_REQUIRE_AUTH=true`; any network peer reaching port `3000` has full unauthenticated dashboard control until bootstrap completes.
- **Preconditions & Attacker Capabilities:** Non-Android deployment lacking `CUYARA_REQUIRE_AUTH=true` and `CUYARA_ADMIN_PASSWORD` with an open network path to port `3000`.
- **Potential Impact:** Full administrative compromise prior to first-user registration.
- **Evidence:** Observed live `/api/health` response (`"authEnforced":false`) and `UserAuthManager.isAuthEnforced()` lines `259–272`.
- **Remediation Recommended:** Bind non-Android unauthenticated deployments to `127.0.0.1` by default unless `CUYARA_REQUIRE_AUTH=true` or `users.json` is initialized (deferred in this pass to preserve compatibility with existing local multi-module HTTP test suites that start `startCuyaraServer` without auth). Document clearly in deployment docs as mandatory `P1`.
- **Regression Tests Required:** Integration check asserting fail-closed non-loopback bind or enforced bootstrap setup when `CUYARA_ANDROID_LOCAL_RUNTIME !== '1'`.
- **Safe to Implement Immediately:** Partially (requires adjusting test helpers across non-auth suites first).

---

## 5. Domain B: Authorization, RBAC & Multi-Account Isolation

### Controls Verified
- `MultiBotManager.assertBotAccess` enforces per-user ownership on `USER` accounts while restricting cross-tenant bot listing, `pairingCode`, and admin routes (`requireAdmin`) on both REST and WebSocket upgrade handlers (`server.ts:725–850`), including immediate `4001` eviction when LAN tokens are revoked (`ws3`/`p1SecurityAccessControl.test.ts`).
- `X-Business-Role` cannot escalate above `serverMaxRole` (`RBAC_ESCALATION_BLOCKED` 403).

### Findings in Domain B

#### `F-04` — Unauthenticated Payment Webhook Tenant Directory Creation DoS & Silent `default` Bot Fallback
- **Classification:** Confirmed vulnerability (**Remediated & Regression Tested**)
- **Severity / Confidence:** `HIGH` / High
- **Affected Files & Exact Locations:** `server/apiController.ts:6367–6390`; `server/multiBotManager.ts:625–644`
- **Vulnerable Behavior & Root Cause:** `POST /api/bot/payments/webhook` intentionally bypasses session/PIN auth to receive gateway callbacks. Previously, supplying an arbitrary `?userId=attacker-xyz` triggered `manager.getTenantScope(userId)`, which eagerly created `data/users/<id>/` directories and per-tenant keystore master keys on disk prior to signature verification; supplying an unknown `?botId=nonexistent` fell back silently or auto-created runtime state depending on caller state instead of failing with `404`.
- **Attack Scenario:** An unauthenticated attacker sends thousands of `POST /api/bot/payments/webhook?userId=rand-<n>` requests, exhausting disk inodes and creating unbounded tenant configuration trees (`mkdirSync` + `.cuyara_master.key`), or probes unknown `botId` values against the `default` bot webhook verifier.
- **Preconditions & Attacker Capabilities:** HTTP reachability to `/api/bot/payments/webhook` without credentials.
- **Potential Impact:** Unauthenticated disk/inode exhaustion DoS and unintended routing to the `default` bot's webhook handler.
- **Evidence:** Direct code review and verified fix in `server/securityAuditRegression.test.ts` (`AUDIT-REG-04`).
- **Remediation Implemented:** Added non-creating `manager.hasRuntime(botId)` and `manager.hasExistingTenant(userId)` helpers in `server/multiBotManager.ts` and rejected unknown `botId` or unknown `userId` with `HTTP 404` before touching `getRuntime()` or `getTenantScope()`.
- **Regression Tests Required:** `AUDIT-REG-04` in `server/securityAuditRegression.test.ts`.
- **Safe to Implement Immediately:** Yes (Implemented & Verified).

#### `F-07` — Cross-Store Business Staff Role Fallback (`anyStore`) in `BusinessStoreEngine`
- **Classification:** Confirmed vulnerability (**Remediated & Regression Tested**)
- **Severity / Confidence:** `MEDIUM` / High
- **Affected Files & Exact Locations:** `server/businessStoreEngine.ts:744–760`; `server/apiController.ts:307`
- **Vulnerable Behavior & Root Cause:** When `getStaffMemberByUsername(username, storeId)` was called with an explicit `storeId` where that username was absent, lines `756–759` fell back to searching `this.state.staff` across *any* other store (`anyStore`), inheriting another store's role (`MANAGER`/`ADMIN`/`OWNER`) inside the queried store.
- **Attack Scenario:** A `CASHIER` in Store B (or `ADMIN` of Store B) shares a username with a staff record or submits an explicit `?storeId=store-A` query where they are not assigned; `resolveBusinessContext` receives a role from Store B's record and authorizes Store A operations instead of denying/ignoring cross-store membership.
- **Preconditions & Attacker Capabilities:** Multi-store business setup sharing a single runtime (`TenantScope`), authenticated non-`ADMIN` `USER` passing `?storeId=`.
- **Potential Impact:** Cross-store RBAC confusion / unintended staff role inheritance across distinct Business Center stores.
- **Evidence:** Direct source inspection and multi-store regression check in `server/securityAuditRegression.test.ts` (`AUDIT-REG-07`).
- **Remediation Implemented:** Updated `BusinessStoreEngine.getStaffMemberByUsername` lines `753–755` to return `null` immediately whenever `explicitStoreId` is non-empty and no staff record exists in `targetStoreId`, reserving cross-store lookup only when `storeId` is omitted.
- **Regression Tests Required:** `AUDIT-REG-07` in `server/securityAuditRegression.test.ts`.
- **Safe to Implement Immediately:** Yes (Implemented & Verified).

#### `F-13` — `resolveBusinessContext` Grants `MANAGER` Fallback to Unmapped Non-`ADMIN` Users
- **Classification:** Architectural risk
- **Severity / Confidence:** `MEDIUM` / High
- **Affected Files & Exact Locations:** `server/apiController.ts:303–320`
- **Vulnerable Behavior & Root Cause:** When an authenticated `USER` (non-`ADMIN`) is not matched in `engine.getStaffMemberByUsername(req.authUser.username, storeIdHint)`, line `316` assigns `userMaxRole = 'MANAGER'` rather than `'CASHIER'` or `'AUDITOR'`. In `MultiBotManager`, each user gets an isolated `TenantScope` (their own stores), so `MANAGER` applies to their own store; however, in shared single-engine setups or if future routes allow shared store IDs across users, unmapped users gain `MANAGER` permissions automatically.
- **Attack Scenario:** If two platform `USER` accounts ever share a single `BusinessStoreEngine` instance without per-user `TenantScope` separation, a newly added user not listed in `staff` defaults to `MANAGER` privileges on every store.
- **Preconditions & Attacker Capabilities:** Shared `BusinessStoreEngine` across distinct `USER` accounts without strict `TenantScope` separation.
- **Potential Impact:** Excess business privileges (`MANAGER` vs least-privilege `AUDITOR`/deny) in shared-store deployments.
- **Evidence:** Source inspection of `server/apiController.ts:306–320`.
- **Remediation Recommended:** Keep strict `TenantScope` isolation per `userId` and consider gating unmapped multi-user business access to `AUDITOR` or explicit staff assignment if shared-store collaboration is ever introduced.
- **Regression Tests Required:** Assert explicit staff assignment requirement before granting `MANAGER` on non-owner stores.
- **Safe to Implement Immediately:** Requires product confirmation if default `USER` accounts expect `MANAGER` on first single-tenant store setup.

---

## 6. Domain C & F: Plugin Trust, Runtime Isolation & Routing Security

### Controls Verified
- `server/pluginTrust.ts` and `server/openPluginHost.ts` enforce fail-closed trust levels (`UNTRUSTED` default blocks activation; `BUNDLED_VERIFIED` matches pinned SHA-256 digests in `OFFICIAL_BUNDLED_PLUGIN_HASHES`; `OWNER_APPROVED` requires Owner PIN reauthentication + explicit `acceptUntrustedRisk` confirmation + tamper digest invalidation).
- `server/forwardingCore.ts` consolidates endpoint normalization, `:device` canonical deduplication, `@broadcast`/`@newsletter` rejection, `@lid`/PN cross-mapping, and loop markers across `ForwardingRouter`, `PrivateChatForwarder`, `CommandHandler` (`#tujuan`), `AutomationEngine`, and `WhatsAppBotRuntime`.

### Findings in Domains C & F

#### `F-08` — Directory Plugin Helper Scripts Outside `index.js` & Top-Level `lib/` Bypassed Digest & Static Pattern Scans
- **Classification:** Confirmed vulnerability (**Remediated & Regression Tested**)
- **Severity / Confidence:** `MEDIUM` / High
- **Affected Files & Exact Locations:** `server/pluginTrust.ts:62–122`; `server/openPluginHost.ts:1499–1585`
- **Vulnerable Behavior & Root Cause:** `computePluginPackageDigest` previously hashed `manifest.json`, `entryFileName`, and only top-level `.js` files inside `lib/` (ignoring nested directories like `utils/`, `src/`, `helpers/`, or `.mjs`/`.cjs` files), while `OpenPluginHost.activateExternalPlugin` only scanned the main entry file against `DISALLOWED_PLUGIN_PATTERNS`.
- **Attack Scenario:** After an Owner reviews an apparently benign `index.js` (or after approval of a plugin containing dynamic subdirectory `require()`), malicious payloads placed in `helpers/evil.js` (e.g., `child_process` or obfuscated `process.env` access) were neither covered by static pattern detection nor detected by package-digest drift checks on subdirectory helper changes.
- **Preconditions & Attacker Capabilities:** Ability to place/modify files inside a plugin directory (e.g., crafted community ZIP/directory plugin prior to Owner approval or filesystem modification between approvals).
- **Potential Impact:** Silent integrity bypass on subdirectory `.js/.mjs/.cjs` helpers and evasion of static danger warnings.
- **Evidence:** Direct inspection and verification in `server/securityAuditRegression.test.ts` (`AUDIT-REG-08`), confirming `OFFICIAL_BUNDLED_PLUGIN_HASHES` (`example-greeter`, `store-price-calc`) remain intact while nested helper modifications change the digest and trigger `DISALLOWED_PLUGIN_PATTERNS` rejection.
- **Remediation Implemented:** Added recursive `listPluginHelperCodeFiles(pluginDir, excludeRelPaths)` in `server/pluginTrust.ts` covering all `.js/.mjs/.cjs` files (excluding `node_modules`, `data`, dotfiles), integrated it into `computePluginPackageDigest`, and scanned every helper file in `OpenPluginHost.activateExternalPlugin`.
- **Regression Tests Required:** `AUDIT-REG-08` in `server/securityAuditRegression.test.ts`.
- **Safe to Implement Immediately:** Yes (Implemented & Verified).

#### `F-06` — Non-Owner WhatsApp `#save` / `#simpan` Command Allowed Public Injection into Owner Personal Vault
- **Classification:** Confirmed vulnerability (**Remediated & Regression Tested**)
- **Severity / Confidence:** `HIGH` / High
- **Affected Files & Exact Locations:** `server/whatsappRuntime.ts:7238–7284`
- **Vulnerable Behavior & Root Cause:** In `PUBLIC` bot access mode, the `#save` / `#simpan` handler in `WhatsAppBotRuntime` passed incoming quoted text/media straight to `this.personalVault.saveFromWhatsAppMessage(...)` without checking `access.isOwner`.
- **Attack Scenario:** While the bot is set to `PUBLIC` mode, any external WhatsApp sender (including group members or unknown DMs) sends `#save ...` or replies `#simpan` to media/links, writing arbitrary entries and files into the Owner's private Personal Vault and receiving confirmation.
- **Preconditions & Attacker Capabilities:** Bot configured in `PUBLIC` access mode; attacker can message the bot on WhatsApp.
- **Potential Impact:** Unauthorized pollution/overwriting of Owner's Personal Vault, local disk consumption, and information exposure via confirmation replies.
- **Evidence:** Source inspection (`whatsappRuntime.ts:7238`) and reproducible test in `server/securityAuditRegression.test.ts` (`AUDIT-REG-06`).
- **Remediation Implemented:** Added strict `if (!access.isOwner)` guard on lines `7239–7249` returning `⚠️ Perintah #save/#simpan hanya diizinkan untuk Owner bot.` before touching `this.personalVault`.
- **Regression Tests Required:** `AUDIT-REG-06` in `server/securityAuditRegression.test.ts`.
- **Safe to Implement Immediately:** Yes (Implemented & Verified).

#### `F-14` — Same-Process `node:vm` Execution for `OWNER_APPROVED` / `BUNDLED_VERIFIED` Plugins
- **Classification:** Architectural risk
- **Severity / Confidence:** `HIGH` / High
- **Affected Files & Exact Locations:** `server/openPluginHost.ts:514–535, 1480–1710`
- **Vulnerable Behavior & Root Cause:** `vm.Script` runs inside the main Node.js V8 isolate where prototype-chain traversal (`this.constructor.constructor('return process')()`), host callback arguments, and process memory are shared. Embedded Android Javet requires single-process Node compatibility (`ALLOW_EVAL` for dependencies), so `node:vm` is **not** a security sandbox.
- **Attack Scenario:** If the Owner explicitly bypasses risk warnings (`OWNER_APPROVED`) for a malicious third-party plugin, obfuscated JavaScript that evades `DISALLOWED_PLUGIN_PATTERNS` can escape `vm` context and read process memory (`process.env`, Baileys creds, AES master keys).
- **Preconditions & Attacker Capabilities:** Owner explicitly approves a malicious plugin using Owner PIN reauthentication + `acceptUntrustedRisk: true`.
- **Potential Impact:** Full in-process compromise upon malicious plugin approval.
- **Evidence:** Architectural design review of `server/openPluginHost.ts` and `KNOWN_ISSUES.md`.
- **Remediation Recommended:** Preserved fail-closed `UNTRUSTED` blocking + PIN reauth + digest pinning; long-term hardening requires out-of-process worker / OS sandbox with capability-only IPC when non-Android server runtimes are used.
- **Regression Tests Required:** Existing `ws3TrustAndRouting.test.ts` + `AUDIT-REG-08`.
- **Safe to Implement Immediately:** Partially (UI/runtime warnings present; process isolation requires architectural worker split incompatible with Android Javet single-binary constraints).

#### `F-15` — Public-Mode WhatsApp `#qrmedia` / `#qr` / `#pdf` Cost & Quota Abuse
- **Classification:** Architectural risk
- **Severity / Confidence:** `MEDIUM` / High
- **Affected Files & Exact Locations:** `server/whatsappRuntime.ts:7286–7330`
- **Vulnerable Behavior & Root Cause:** In `PUBLIC` WhatsApp access mode, `#qr`, `#qrmedia`, `#pdf`, and `#topdf` remain callable by any public sender (subject to `mediaCommandQueue` `dropWhenFull: true` and `QrPdfPlugin` WS2 bounded 100-entry / size-capped eviction). External senders triggering `#qrmedia` upload images using the Owner's configured Zass CDN / custom image hosting API quota/key.
- **Attack Scenario:** A remote sender spams `#qrmedia` with valid PNG/JPEG attachments while the bot is in `PUBLIC` mode, consuming Owner's CDN bandwidth/storage or filling the 100-entry rolling local artifact budget.
- **Preconditions & Attacker Capabilities:** Bot configured in `PUBLIC` mode with active image hosting / QR-PDF commands.
- **Potential Impact:** External CDN quota exhaustion and churn in Owner's preserved QR/PDF media history.
- **Evidence:** Source inspection of `server/whatsappRuntime.ts:7286–7330`.
- **Remediation Recommended:** Add an optional Owner toggle (`publicQrMediaAllowed`, default off or rate-limited per JID) if `#qrmedia` is not intended for untrusted public callers.
- **Regression Tests Required:** Unit test verifying public-mode JID rate limits or Owner-only toggle for `#qrmedia`.
- **Safe to Implement Immediately:** Yes (low-risk config flag in a follow-up patch).

---

## 7. Domain D: Network, LAN Dashboard, SSRF, WebSocket & Origin Hardening

### Controls Verified
- `businessPrinterEngine.ts` and `AndroidBotBridgeHost.kt` enforce strict RFC1918/ULA + DNS-pinned TCP socket connections for thermal printers (verified in `p1SecurityAccessControl.test.ts`).
- `server.ts` enforces private subnet filtering (`isPrivateLanIp()` blocking CGNAT `100.64.0.0/10`, link-local/IMDS `169.254.0.0/16`, IPv6 ULA/link-local traps) on the `#DASBOR` LAN server.

### Findings in Domain D

#### `F-02` — Cross-Site WebSocket Hijacking (CSWSH) via Missing `Origin` Validation on `/ws/bot`
- **Classification:** Confirmed vulnerability (**Remediated & Regression Tested**)
- **Severity / Confidence:** `HIGH` / High
- **Affected Files & Exact Locations:** `server.ts:125–136, 700–706`
- **Vulnerable Behavior & Root Cause:** While HTTP CORS rejected untrusted `Origin` values, `handleWsUpgrade` in `server.ts` never checked `request.headers.origin` prior to upgrading `/ws/bot`, permitting any malicious webpage opened in the same browser/network as a paired device (or local loopback during non-auth/cookie/ticket scenarios) to establish a live WebSocket stream if auth tokens/tickets or loopback mode permitted connection.
- **Attack Scenario:** A user opens `https://evil.example` on the phone/PC while CUYARA Core runs on `127.0.0.1:3000` (with local auth disabled or LAN/local token accessible); the script opens `new WebSocket('ws://127.0.0.1:3000/ws/bot')` and receives live WhatsApp messages, telemetry, and status frames cross-origin.
- **Preconditions & Attacker Capabilities:** Victim visits attacker-controlled web origin while CUYARA WebSocket listener accepts the client's credentials or unauthenticated loopback mode.
- **Potential Impact:** Cross-origin live bot telemetry and WhatsApp event stream eavesdropping.
- **Evidence:** Direct code inspection and reproducible cross-origin WS upgrade test in `server/securityAuditRegression.test.ts` (`AUDIT-REG-02`).
- **Remediation Implemented:** Extracted `isOriginAllowed(origin, hostHeader)` in `server.ts` and rejected WebSocket upgrades carrying a non-empty untrusted `Origin` header with `HTTP/1.1 403 Forbidden`, while keeping non-browser CLI/Node WebSocket clients (`Origin` omitted) and `appassets.androidplatform.net` / same-host / configured `ALLOWED_ORIGINS` functional.
- **Regression Tests Required:** `AUDIT-REG-02` in `server/securityAuditRegression.test.ts`.
- **Safe to Implement Immediately:** Yes (Implemented & Verified).

#### `F-05` — Outbound SSRF via Unchecked HTTP Redirects (`301`/`302`/`307`/`308`) Across 4 Outbound Fetch Services
- **Classification:** Confirmed vulnerability (**Remediated & Regression Tested**)
- **Severity / Confidence:** `HIGH` / High
- **Affected Files & Exact Locations:** `server/ecosystemServices.ts:1066–1073`; `server/imageHostingService.ts:1289–1301`; `server/aiSettingsManager.ts:621–633`; `server/paymentManager.ts:715–733, 764–780`
- **Vulnerable Behavior & Root Cause:** Each outbound caller validated the initial URL via `validateSafeWebhookUrl` / `validateSafeExternalUrl` and then called `fetch(safeUrl, ...)` with Node `fetch`'s default `redirect: 'follow'`. An attacker-controlled external URL (e.g., webhook target, custom image host, custom AI endpoint, or custom QRIS server) could respond with `302 Found -> http://127.0.0.1:3000/api/...` or `http://169.254.169.254/latest/meta-data/`, causing Node `fetch` to silently follow the redirect to loopback/private/cloud-metadata endpoints (and even leak `Authorization` / `X-Cuyara-Secret` headers).
- **Attack Scenario:** An admin/operator adds a custom webhook, image host, AI provider, or QRIS `qrImageUrl` returning `HTTP 302 Location: http://127.0.0.1:3000/api/bot/status` or `169.254.169.254`; the server bypasses the initial SSRF check and hits internal loopback/metadata endpoints.
- **Preconditions & Attacker Capabilities:** Attacker controls the response of a configured external webhook/CDN/AI/QRIS endpoint or compromises the endpoint's server.
- **Potential Impact:** SSRF into internal loopback management endpoints, private LAN services, or cloud metadata APIs.
- **Evidence:** Direct code inspection and reproducible local HTTP 302 redirect trap test in `server/securityAuditRegression.test.ts` (`AUDIT-REG-05`).
- **Remediation Implemented:** Enforced `redirect: 'manual'` and explicit `300..399` rejection in `WebhookManager.dispatchEvent`, `ImageHostingService.uploadImage`, `AiSettingsManager.callProvider`, and `PaymentManager.createDynamicQrisTransaction` (POST), plus a bounded 3-hop `redirect: 'manual'` loop re-validating every `Location` target via `validateSafeWebhookUrl` and capping image size at 10 MB on `qrImageUrl` GET.
- **Regression Tests Required:** `AUDIT-REG-05` in `server/securityAuditRegression.test.ts`.
- **Safe to Implement Immediately:** Yes (Implemented & Verified).

#### `F-16` — DNS Rebinding TOCTOU on `validateSafeExternalUrl` Fetch Clients & Plaintext `#DASBOR` LAN Transport
- **Classification:** Architectural risk
- **Severity / Confidence:** `MEDIUM` / Medium
- **Affected Files & Exact Locations:** `server/mediaEngine.ts:116`; `server/ecosystemServices.ts:1056`; `server/imageHostingService.ts:1043`; `server/aiSettingsManager.ts:607`; `server/paymentManager.ts:712`; `server.ts` LAN HTTP listener
- **Vulnerable Behavior & Root Cause:** Unlike `BusinessPrinterEngine` (which pins the validated resolved IP at the `net.connect` layer), `fetch()` calls using `validateSafeExternalUrl` resolve DNS before `fetch()` without a custom Undici lookup/dispatcher pinned to the validated public IP—leaving a theoretical TTL-0 DNS rebinding window between validation and TCP connect. Separately, `#DASBOR` serves local Wi-Fi peers over plaintext `http://` and `ws://`, exposing bearer/session/dashboard traffic to passive local Wi-Fi sniffing on untrusted LANs.
- **Attack Scenario:** An authoritative DNS server returns a public IP during `validateSafeWebhookUrl()` and `127.0.0.1` microseconds later during Node `fetch()`'s internal `dns.lookup`; or a malicious peer on shared public Wi-Fi sniffs `#DASBOR` tokens in transit.
- **Preconditions & Attacker Capabilities:** Attacker controls an authoritative DNS domain used as an outbound target or sits on the same Wi-Fi broadcast domain during `#DASBOR` usage.
- **Potential Impact:** Theoretical internal loopback SSRF via DNS rebinding; LAN credential interception on untrusted Wi-Fi.
- **Evidence:** Source comparison of `businessPrinterEngine.ts` vs `mediaEngine.ts` and `server.ts` LAN listener.
- **Remediation Recommended:** Implement an Undici custom DNS `lookup` dispatcher pinning validated non-private A/AAAA answers for outbound `fetch` calls, and clearly warn users not to enable `#DASBOR` on untrusted public Wi-Fi.
- **Regression Tests Required:** Custom DNS-rebinding mock test verifying pinned-IP fetch dispatch.
- **Safe to Implement Immediately:** Yes (requires isolated Undici dispatcher test coverage).

---

## 8. Domains E & I: Data Protection, Secrets, Keystore & Android Host Security

### Controls Verified
- `SecretCrypto` encrypts secrets (`AES-256-GCM`) with zero secret plaintext written into logs (`sanitizeLogText` / `sanitizeGeminiSecretText`) or `.json` backups (`configMigration.ts` excludes Baileys WA auth sessions).
- `AndroidManifest.xml` disables backups (`android:allowBackup="false"`), rejects clear-text remote traffic via `network_security_config.xml` (permitting cleartext only to `127.0.0.1` / `localhost` / private LAN as needed), and sets `exported="false"` cleanly on internal components.

### Findings in Domains E & I

#### `F-09` — Missing `BridgeShimInjector` Class Breaks Android Kotlin Compilation
- **Classification:** Confirmed defect (**Security/Availability Blocker — NOT Fixed per Android Build Freeze**)
- **Severity / Confidence:** `CRITICAL` / High
- **Affected Files & Exact Locations:** `android/app/src/main/java/com/cuyara/core/MainActivity.kt:37, 233`; `android/app/src/main/java/com/cuyara/core/webview/BotWebViewClient.kt:18, 39`
- **Vulnerable Behavior & Root Cause:** Both `MainActivity.kt` and `BotWebViewClient.kt` reference `com.cuyara.core.webview.BridgeShimInjector`, which does not exist anywhere under `android/app/src/main/java/`.
- **Attack Scenario / Impact:** Prevents compiling both Debug and Release Android APKs in CI (`gradle assembleDebug` / `assembleRelease` fails with unresolved reference `BridgeShimInjector`).
- **Preconditions & Attacker Capabilities:** N/A (build-breaking source defect).
- **Evidence:** `find android/app/src/main/java -type f` lists only `BotWebViewClient.kt` inside `webview/`, confirmed via `grep -rnE "BridgeShimInjector"`.
- **Remediation Required:** Restore `com.cuyara.core.webview.BridgeShimInjector` cleanly (or remove stale shim references if the native bridges are directly bound via `addJavascriptInterface`) and verify full Gradle Debug + Release build in Android CI.
- **Regression Tests Required:** CI `gradle assembleDebug` + `gradle assembleRelease` compilation gate.
- **Safe to Implement Immediately:** Outside Node/web scope (`Android build toolchain required outside sandbox`).

#### `F-17` — WebView Lacks `shouldOverrideUrlLoading` Allowlist, `setBackendUrl` Permits Plaintext `http://`, & APK Checksum Optional When `<64` Hex Chars
- **Classification:** Confirmed hardening gap / Architectural risk
- **Severity / Confidence:** `MEDIUM` / High
- **Affected Files & Exact Locations:** `android/app/src/main/java/com/cuyara/core/webview/BotWebViewClient.kt:16–45`; `android/app/src/main/java/com/cuyara/core/system/BackgroundReliabilityManager.kt:206–219`; `android/app/src/main/java/com/cuyara/core/system/AppUpdateManager.kt:319`
- **Vulnerable Behavior & Root Cause:**
  1. `BotWebViewClient` implements `shouldInterceptRequest` and `onPageStarted` but omits `shouldOverrideUrlLoading`. If any WebView navigation ever triggers an external URL inside the same WebView holding `@JavascriptInterface` (`__CuyaraCoreNativeRpc`, `__CuyaraCoreSystemBridge`), injected JS interfaces—including `getLocalAuthToken()`—could be exposed to that origin.
  2. `BackgroundReliabilityManager.setBackendUrl()` allows storing any `http://` remote URL (`!clean.startsWith("https://") && !clean.startsWith("http://")`).
  3. `AppUpdateManager.kt:319` skips SHA-256 checksum comparison whenever `expectedSha256.length != 64` (still verifying signing cert match with installed package + `OFFICIAL_PACKAGE_ID` + downgrade protection, but weakening pre-install integrity verification if an empty checksum is passed).
  4. On non-Android/emulated runtimes, `/api/health` confirms `storageMode: "LOCAL_KEY_FILE"` (`.cuyara_master.key` plaintext keyfile fallback without hardware StrongBox/TEE backing).
- **Attack Scenario:** Navigating the main WebView via an unvalidated link/redirect exposes `window.__CuyaraCoreNativeRpc` to non-loopback content; configuring a remote `http://` backend transmits tokens/traffic unencrypted.
- **Preconditions & Attacker Capabilities:** Attacker tricks user/WebView into navigating to a malicious remote page or configuring an insecure remote `http://` backend URL.
- **Potential Impact:** Local RPC token theft inside WebView or cleartext remote backend interception.
- **Evidence:** Direct inspection of `BotWebViewClient.kt`, `BackgroundReliabilityManager.kt:208`, and `AppUpdateManager.kt:319`.
- **Remediation Recommended:** Override `shouldOverrideUrlLoading` in `BotWebViewClient` to strictly allow only `http://127.0.0.1:*`, `http://localhost:*`, and `https://appassets.androidplatform.net/*` (routing external links safely to system browser); restrict `setBackendUrl` `http://` to loopback/private LAN only; require mandatory 64-char `expectedSha256` in `AppUpdateManager`.
- **Regression Tests Required:** Android instrumentation / Robolectric tests for `shouldOverrideUrlLoading`, `setBackendUrl`, and `AppUpdateManager`.
- **Safe to Implement Immediately:** Recommend fixing together with `F-09` in the Android verification cycle.

---

## 9. Domains G & H: Business Center, Thermal Printer & API Abuse

- **Business Center (`server/businessStoreEngine.ts`, `server/apiController.ts`)**: Verified exclusive `runExclusiveTransaction` mutex preventing double-checkout stock corruption, SHA-256 WAL + `.bak` recovery + quarantine handling, `stockRestocked` double-restock guard, and server-side RBAC rank validation blocking `X-Business-Role` tampering (`403 RBAC_ESCALATION_BLOCKED`), plus cross-store fallback fixed (`F-07`).
- **Thermal Printer (`server/businessPrinterEngine.ts`, `AndroidBotBridgeHost.kt`)**: Verified strict RFC1918/ULA + DNS-pinned TCP 9100 socket dispatch blocking `127.0.0.1`, `::1`, `localhost`, link-local/IMDS, and CGNAT (`p1SecurityAccessControl.test.ts` `P1-WS-B`).
- **QR/PDF Maker (`server/qrPdfPlugin.ts`, `server/imageHostingService.ts`)**: Verified strict magic-byte validation rejecting SVG/PDF/ZIP polyglots, secret redaction in error strings, bounded rolling eviction (`max=100`, disk budget cap), and SSRF redirect rejection (`F-05`). Note `ImageHostingService` dedupe cache lacks automated TTL/HEAD revalidation (documented limitation).

---

## 10. Domain J: CI/CD, Supply Chain & Release Hygiene

### Controls Verified
- `bun audit` (`v1.4.5`, `498` packages against `bun.lock`) reports **`0` vulnerabilities**.
- `.github/workflows/ci-build.yml:62–73, 104–115` includes explicit pre-upload & pre-build scanners failing the workflow if `.jks`, `.keystore`, `.p12`, `.pem`, `.key`, `keystore.properties`, or `.env` leak into `android/app/src/main/assets/`.

### Findings in Domain J

#### `F-10` — Missing Frozen `server-bundle.cjs` Snapshot Causes 6 Bundle Verification Failures
- **Classification:** Confirmed build/verification blocker
- **Severity / Confidence:** `HIGH` / High
- **Affected Files & Exact Locations:** `android/app/src/main/assets/bot-runtime/` (`server-bundle.cjs` absent); `server/embeddedRuntime.test.ts`; `server/fix007RuntimeAndSigning.test.ts`
- **Impact:** Runtime parity between edited TypeScript backend (`server.ts`, `server/*.ts`) and Android APK assets cannot be confirmed locally or shipped until `npm run bundle:android-assets` regenerates `server-bundle.cjs` and passes `13/13` checks across both suites.

#### `F-11` — Release APK Built with `isMinifyEnabled = false`
- **Classification:** Confirmed hardening gap
- **Severity / Confidence:** `MEDIUM` / High
- **Affected Files & Exact Locations:** `android/app/build.gradle.kts:193`
- **Impact:** Disabling R8/ProGuard exposes unobfuscated Kotlin symbols/classes in distributed APKs despite `proguard-rules.pro` rules having already been updated for `com.cuyara.core.bridge.*`.

#### `F-18` — Missing `package-lock.json` Causes Unpinned `npm install` Fallback in CI & Breaks `npm audit`
- **Classification:** Confirmed supply-chain weakness
- **Severity / Confidence:** `LOW` / High
- **Affected Files & Exact Locations:** `.github/workflows/ci-build.yml:40–46`; workspace root (only `bun.lock` exists)
- **Vulnerable Behavior & Root Cause:** `ci-build.yml` sets up Node.js 22 and checks `if [ -f package-lock.json ]; then npm ci; else npm install --no-audit --no-fund; fi`. Because only `bun.lock` exists, CI resolves unpinned transitive semver dependencies dynamically and `npm audit` fails with `ENOLOCK`.
- **Remediation Recommended:** Either commit a verified `package-lock.json` or use `oven-sh/setup-bun` + `bun install --frozen-lockfile` in `.github/workflows/ci-build.yml`.

---

## 11. Adversarial Scenario Matrix (All 18 Scenarios)

| # | Adversarial Scenario | Domain | Status / Classification | Verified Result & Evidence |
|---|---|---|---|---|
| 1 | Owner PIN Brute-Force, Lockout & `#pinreset` Recovery Abuse | A | Mitigated (`PASS`) | Scrypt hashes, lockout backoff, `timingSafeEqual`, and scoped recovery codes (`localSecurity.test.ts`). |
| 2 | Legacy `628172300004` Hardcoded Owner Backdoor Resurrection | A | Mitigated (`PASS`) | Removed from `whatsappRuntime.ts` & `connectionNotifier.ts`; verified in `p0SecurityPrivacy.test.ts` & source scan. |
| 3 | Reverse-Proxy Header Loopback Spoofing (`X-Forwarded-For: 127.0.0.1`) | A/B/D | **Confirmed -> Fixed (`F-01`)** | Blocked by `hasUntrustedProxyForwardHeaders` + `isDirectHostLoopback` (`AUDIT-REG-01`). |
| 4 | Cross-Account / Cross-Bot IDOR & Unauthenticated Webhook Tenant Exhaustion | B | **Confirmed -> Fixed (`F-04`)** | Unknown `botId`/`userId` returns `404` without `mkdirSync` or `default` fallback (`AUDIT-REG-04`). |
| 5 | Post-Logout Session Replay Across Restart & Ticket Reuse After Logout/Pwd Change | A/B | **Confirmed -> Fixed (`F-03`)** | Persisted `revoked-sessions.json` + `sid`/`passwordChangedAtMs` ticket enforcement (`AUDIT-REG-03`). |
| 6 | Cross-Store Business Staff Role Fallback & `X-Business-Role` Escalation | B/G | **Confirmed -> Fixed (`F-07`)** | Explicit `storeId` no longer falls back across stores (`AUDIT-REG-07`); client header escalation blocked `403`. |
| 7 | Cross-Site WebSocket Hijacking (CSWSH) via Untrusted Browser `Origin` | D | **Confirmed -> Fixed (`F-02`)** | Untrusted browser `Origin` rejected `403` on `/ws/bot` upgrade (`AUDIT-REG-02`). |
| 8 | `#DASBOR` LAN Token Scope Escalation (`READ_ONLY` -> `ADMIN`) & WS `4001` Eviction | B/D | Mitigated (`PASS`) | `READ_ONLY`/`OPERATOR` restricted; token revocation immediately evicts active WS (`4001`, `p1SecurityAccessControl.test.ts`). |
| 9 | Unauthenticated LAN `/api/bots/network-state` Offline Kill Switch | A/D | **Confirmed -> Fixed (`F-01`)** | Restricted to unproxied `isDirectHostLoopback` (`AUDIT-REG-01`). |
| 10 | Untrusted Plugin Load, Approved Digest Tampering & Nested Helper Smuggling | C | **Confirmed -> Fixed (`F-08`)** | Recursive `.js/.mjs/.cjs` hashing + `DISALLOWED_PLUGIN_PATTERNS` scanning (`AUDIT-REG-08`). |
| 11 | Same-Process `node:vm` Prototype Escape Post-Owner-Approval | C | **Architectural Risk (`F-14`)** | Mitigated via fail-closed `UNTRUSTED` default + PIN reauth + risk confirmation; true isolation requires out-of-process worker. |
| 12 | WhatsApp `@lid`/`:device` Spoofing & `@broadcast`/`@newsletter`/Multi-Hop Loops | F | Mitigated (`PASS`) | Consolidated `forwardingCore.ts` blocks broadcasts/newsletters, canonicalizes `:device`, detects `@lid`/PN loops (`ws3TrustAndRouting.test.ts`). |
| 13 | Non-Owner Public Mode `#save` / `#simpan` Injection into Personal Vault | F | **Confirmed -> Fixed (`F-06`)** | Restricted strictly to `access.isOwner` (`AUDIT-REG-06`). |
| 14 | Public-Mode WhatsApp `#qrmedia` / `#qr` / `#pdf` Quota & Disk Abuse | F/H | **Architectural Risk (`F-15`)** | Bounded by `mediaCommandQueue` (`dropWhenFull`) & WS2 rolling 100-entry/byte eviction (`qrMakerHosting.test.ts`), optional Owner toggle recommended. |
| 15 | Outbound SSRF Redirect Bypass (`302 -> 127.0.0.1` / `169.254.169.254`) & DNS Rebinding | D | **Redirect Fixed (`F-05`) / Rebinding Risk (`F-16`)** | `redirect: 'manual'` + explicit `300..399` block/revalidation across 4 services (`AUDIT-REG-05`); Undici IP pinning recommended for DNS TTL-0 TOCTOU. |
| 16 | Thermal Printer Loopback/Metadata TCP 9100 SSRF & A4 HTML XSS | D/G | Mitigated (`PASS`) | Blocks `127.0.0.1`, `::1`, `localhost`, metadata/CGNAT, pins DNS IP, escapes A4 HTML (`p1SecurityAccessControl.test.ts`). |
| 17 | Encrypted Secret Exposure in Logs/Backups & Non-Keystore Master Key Fallback | E/I | Mitigated / Env Caveat | Secrets AES-256-GCM encrypted & redacted in logs/backups; non-Android falls back to `LOCAL_KEY_FILE` (`.cuyara_master.key`). |
| 18 | Android Build (`BridgeShimInjector`), WebView Navigation, APK Update & Unminified R8 | I/J | **Open Blockers (`F-09`, `F-10`, `F-11`, `F-17`, `F-18`)** | Missing `BridgeShimInjector` breaks Kotlin build; `server-bundle.cjs` unbundled; `isMinifyEnabled = false`; `shouldOverrideUrlLoading` missing. |

---

## 12. Prioritized Remediation Roadmap & P0 Regression Verification

### Implemented P0 Remediations & Verified Test Output
All 8 server-side confirmed vulnerabilities (`F-01`–`F-08`) were patched cleanly with zero regressions across the backend/frontend codebase:
- **Targeted Security Regression Suite**: `npx tsx --test server/securityAuditRegression.test.ts` -> **`8/8 PASS` (`5.49s`)** (`AUDIT-REG-01` through `AUDIT-REG-08`).
- **Full Runnable Suite**: `npx tsx --test --test-concurrency=1 server/*.test.ts src/core/*.test.ts` -> **`302/308 PASS` (`168.15s`)** (`302/302` active tests PASS; `6` failures solely from frozen absent `server-bundle.cjs`).
- **Build & Typecheck**: `npm run lint` (`0` errors) and `npm run build` (`1.70s`, `2,484` modules, `457.01 kB` entry JS).

### Remaining Mandatory Actions Before Any Release Tag
1. **P0 (Android Build Blocker — `F-09`)**: Restore/fix missing `com.cuyara.core.webview.BridgeShimInjector` in `android/app/src/main/java/com/cuyara/core/webview/` and verify `gradle assembleDebug` + `gradle assembleRelease`.
2. **P0 (Runtime Bundle Gate — `F-10`)**: Run `npm run build && npm run bundle:android-assets` outside the frozen-asset sandbox and verify `embeddedRuntime.test.ts` + `fix007RuntimeAndSigning.test.ts` pass `13/13`.
3. **P1 (Android Host Hardening — `F-11`, `F-17`)**: Enable `isMinifyEnabled = true` on release builds, add strict `shouldOverrideUrlLoading` allowlist to `BotWebViewClient`, restrict `BackgroundReliabilityManager.setBackendUrl` `http://` to loopback/LAN, and require 64-char `expectedSha256` in `AppUpdateManager`.
4. **P1 (Deployment & Supply Chain — `F-12`, `F-16`, `F-18`)**: Enforce non-loopback auth bootstrap or `127.0.0.1` default bind on non-Android hosts, pin CI dependencies with `bun.lock` (`oven-sh/setup-bun` + `bun install --frozen-lockfile`) or committed `package-lock.json`, and adopt IP-pinned Undici lookup for outbound `fetch` calls.
