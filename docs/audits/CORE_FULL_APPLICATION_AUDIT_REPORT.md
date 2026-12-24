# CUYARA Core — Full Application Audit & Improvement Roadmap

**Audit ID:** `CORE-FULL-APPLICATION-AUDIT-01`  
**Product:** CUYARA Core (`com.cuyara.core`, Debug `com.cuyara.core.debug`)  
**Source Repository:** `itsmecuya/SC-CUYARA-Core` (branch `main`, HEAD `d491794a9e9c`, `2026-12-15T07:57:13Z`)  
**Distribution Repository:** `itsmecuya/CUYARA-Core` (latest release `v1.0.0`, `2026-12-10T19:14:13Z`)  
**Developer Hub:** `itsmecuya/itsme-cuya-developer-hub` (`https://itsmecuya.vercel.app/`)  
**Execution Mode:** Strictly Read-Only Audit (zero source/config/dependency edits; no APK build; no GitHub Actions triggers)

---

## 1. Executive Summary

CUYARA Core is a feature-rich, genuinely functional on-device Android WhatsApp automation and All-in-One Business Center platform (`Kotlin + WebView` host wrapping an embedded `Javet 6.0.4` ARM64 Node.js runtime executing `Express + WebSocket + Baileys 7.0.2` and a `React 19 + Tailwind CSS v4` SPA). Local static verification (`npm run lint`) passes with 0 TypeScript errors and the full 58-file automated test suite passes `305/305` tests (`250.03s`).

However, the audit uncovered **critical security, privacy, release-build, and repository-hygiene blockers** that must be resolved before shipping the next public release (`v1.0.1` / `v1.1.0`):

1. **Unconsented WhatsApp Telemetry (`P0`)**: `ConnectionNotifier` unconditionally transmits masked phone number, `installationId`, and **Android device location label** to hardcoded developer JID `628172300004@s.whatsapp.net` via the user's own WhatsApp socket on normal connection opens, bypassing user toggles, while defaulting reconnect telemetry ON and forcing fallback to `628172300004`.
2. **Hardcoded Developer Owner Backdoor (`P0`)**: `HARDCODED_OWNER_DIGITS = ['628172300004']` grants full `isOwner: true` WhatsApp command privileges across every installation—even in `SELF` mode—including `#self`/`#public`, `#dasbor`, `#pinreset` (which issues Owner PIN OTPs), and forwarding commands.
3. **Broken Android ProGuard / R8 Keep Rules (`P0`)**: `android/app/proguard-rules.pro` keeps obsolete `com.cuyara.lite.*` bridge classes instead of `com.cuyara.core.bridge.*`, threatening silent `@JavascriptInterface` stripping on minified release builds.
4. **LAN Token Auth & PIN Lock Bypass (`P1`)**: Valid `#DASBOR` LAN tokens (even `READ_ONLY`) bypass Owner PIN session enforcement on `GET` routes and bypass `userAuth` multi-user isolation.
5. **Loopback TCP SSRF & Permissive DNS Catch in Thermal Printer (`P1`)**: `businessPrinterEngine.ts` and `AndroidBotBridgeHost.kt` block link-local/metadata IPs but allow `127.0.0.1`/`::1`/`localhost` and fail-open on DNS/parse exceptions.
6. **Supply-Chain & Dependency Risks (`P1`)**: Missing `package-lock.json` (`npm audit` fails with `ENOLOCK`), vulnerable `xlsx@^0.18.5` parsing untrusted spreadsheets, and three phantom direct imports (`jszip`, `@xmldom/xmldom`, `@hapi/boom`) absent from `package.json`.
7. **Severe Repository Clutter & Legacy Lite Leakage (`P2`)**: 29 root Markdown files (at least 16 explicitly written for `CUYARA Lite`, including obsolete `README-RILIS.MD`), 8+ dead frontend components, duplicated backend subsystems, and `~27.8 MB` of generated/bundled artifacts (`server-bundle.cjs`, `project.zip`, `web/`) checked into Git.

---

## 2. Source of Truth & Current Repository State

| Item | Verified State / Evidence |
|---|---|
| Workspace Path | `/app/applet` (no `.git` directory present in sandbox; inspected directly on disk + read-only GitHub API) |
| Remote `SC-CUYARA-Core` HEAD | `d491794a9e9c` (`2026-12-15T07:57:13Z`): `feat: add QR maker image hosting and update WhatsApp message forward format` |
| Recent Commits (`SC-CUYARA-Core`) | `4a846249e791` (Delete `public/assets/aistudio` directory), `08fd473c9958` (first-time pairing plugin registry timeout), `1a38b9098ef6` (dashboard stop banner fix), `24a4bbc6cf86` (start button & auth state), `faebee446fa6` (session detection & network resilience), `49470669ec9e` (session persistence & boot recovery), `a482c9f34cdb` (boot/quick-boot intents) |
| Public `CUYARA-Core` Release | `v1.0.0` (`2026-12-10T19:14:13Z`) — behind `SC-CUYARA-Core` HEAD by 7 commits |
| Runtime Data Directory in Sandbox | `/app/applet/data/core/` exists (`.gitignore` ignores `data/`; untouched by audit test run) |
| Build/Version Baseline | `com.cuyara.core`, `versionName = "1.0.0"`, `versionCode = 1`, `minSdk = 26`, `compileSdk = 36`, `targetSdk = 36`, ABI `arm64-v8a` |

---

## 3. Architecture & Runtime Overview

```text
+-------------------------------------------------------------------------+
| Android Native Host (Kotlin, minSdk 26 / targetSdk 36 / arm64-v8a)      |
|  - MainActivity + WebView (http://127.0.0.1:<port>/ + x-cuyara-local-   |
|    token + BridgeShimInjector)                                          |
|  - BotForegroundService (dataSync + WakeLock + ConnectivityManager)     |
|  - LocalNodeRuntimeEngine (Javet 6.0.4 ARM64 Node.js + FFmpegKit 8.1.9) |
|  - AndroidBotBridgeHost (__CuyaraCoreNativeRpc: Bluetooth SPP, TCP 9100,|
|    Bitmap Canvas, AlarmManager)                                         |
|  - AndroidKeystoreSecretStore + AppStorageLayout (app_bot_data/core)    |
+------------------------------------+------------------------------------+
                                     | Loopback HTTP + WebSocket (127.0.0.1)
                                     v
+-------------------------------------------------------------------------+
| Embedded Node.js Backend (server.ts -> server-bundle.cjs via esbuild)   |
|  - apiController.ts (6,675 L REST + SSE/WS)                             |
|  - MultiBotManager -> WhatsAppBotRuntime (8,497 L Baileys 7.0.2 lifecycle)|
|  - AuthManager (0600+fsync + .bak auto-heal), ConnectionResilience      |
|  - CommandHandler (3,955 L), MessageMonitor, StoryHandler, MediaEngine  |
|  - QrPdfPlugin + ImageHostingService (Zass CDN / Custom), StickerPlugin |
|  - DocxPdfRenderer (5,456 L), BusinessStoreEngine (3,932 L + WAL)       |
|  - PrivateChatForwarder (1,426 L), ForwardingRouter (412 L)             |
|  - OpenPluginHost (2,326 L), PluginManager (793 L), GeminiAutoReply     |
+------------------------------------+------------------------------------+
                                     | Serves static dist/ -> assets/web/
                                     v
+-------------------------------------------------------------------------+
| React 19 SPA (Obsidian Emerald Core, Tailwind CSS v4, TypeScript)       |
|  - AuthGate -> SplashGate -> App.tsx (28 active sections + Technical    |
|    Drawer + WelcomePopupModal + BackgroundSetupModal)                   |
+-------------------------------------------------------------------------+
```

---

## 4. Full Feature & Module Completeness Matrix

| Subsystem / Feature | Primary Files | Status | Notes & Evidence |
|---|---|---|---|
| Baileys 7.0.2 Multi-Bot Core | `multiBotManager.ts`, `whatsappRuntime.ts`, `authManager.ts`, `connectionResilience.ts` | **IMPLEMENTED** | Atomic auth saves (`0600`+`fsync`+`.bak`), QR & 8-digit pairing code, `NETWORK_OFFLINE` recovery. Real WhatsApp connection **NOT RUN** in sandbox. |
| Story Auto-Read, Auto-Like, Media/ViewOnce, Anti-Delete/Edit | `storyHandler.ts`, `messageMonitor.ts`, `mediaEngine.ts` | **IMPLEMENTED** | Full runtime & UI (`BotFeaturesView`, `ContactsMediaView`, `PostStoryView`). |
| QR Maker + Image Detection & Hosting (`cdn.zass.in`) | `imageHostingService.ts`, `qrPdfPlugin.ts`, `QrPdfAiToolsView.tsx` | **IMPLEMENTED** (Caveats) | Real magic-byte inspection (`PNG/JPEG/WebP/GIF/BMP/AVIF`), retries, SSRF check, AES-256-GCM key storage. Live `cdn.zass.in/upload` API round-trip **NOT RUN**; permanent cache lacks TTL/revalidation. |
| WhatsApp Message Forwarding Format (`PrivateChatForwarder`) | `privateChatForwarder.ts`, `PrivateChatForwarderPanel.tsx`, `commandHandler.ts` | **IMPLEMENTED** (Duplicated) | Structured Sender/Recipient/Content/Media/Timestamp header, LID/PN resolution, loop prevention, multi-target. Overlaps with legacy `ForwardingRouter`. |
| PDF Maker (Images, DOCX, XLSX, TXT/MD/CSV) | `qrPdfPlugin.ts`, `docxPdfRenderer.ts` | **IMPLEMENTED** (Risks) | Pure-JS OOXML + DejaVu/Liberation TTF rendering + `pdf-lib`. Uses vulnerable `xlsx@0.18.5` & phantom `jszip`/`@xmldom/xmldom`. |
| Sticker & Sticker-Audio Maker (`#s`, `#brat`, `#sa`) | `stickerPlugin.ts`, `nativeCommandRunner.ts` | **IMPLEMENTED** | Uses FFmpeg/Android Bitmap bridge; physical Android execution **NOT RUN**. |
| Visual Automation Studio (`IF`/`ELSE-IF`/`ELSE`) | `automationEngine.ts`, `AutomationStudioView.tsx` | **IMPLEMENTED** | Cooldowns, loop guards, execution logs, JSON export/import. |
| Smart Group Suite & Intelligence (34+ features) | `groupAutomationSuite.ts`, `groupIntelligenceEngine.ts`, `GroupManagementCenterPanel.tsx` | **DUPLICATED / OVERLAPPING** | Overlaps between `groupAutomationSuite`, `groupIntelligenceEngine`, `commandHandler`, and `smartResponder`. |
| Personal Productivity (Scheduler, Reminders, Vault) | `personalReminderTodoManager.ts`, `personalVaultManager.ts`, `SchedulerBroadcastView.tsx` | **IMPLEMENTED** | Persistent per-bot JSON stores + `#jadwal`, `#ingat`, `#todo`, `#vault`. |
| Student Workspace & Native Alarms | `studentWorkspaceManager.ts`, `StudentWorkspaceView.tsx`, `AndroidBotBridgeHost.kt` | **IMPLEMENTED** | PDF converter deep-link, notes/flashcards/pomodoro/finance; Android `AlarmManager` **NOT RUN** on device. |
| Business Center (Multi-Store, POS, Offline Queue, Inventory, WA Store, Finance, RBAC) | `businessStoreEngine.ts`, `storeManager.ts`, `businessWhatsappHandler.ts`, `BusinessStoreView.tsx` | **IMPLEMENTED** | Properly consolidated (`storeManager.ts` is a facade over `BusinessStoreEngine`), WAL + mutex + idempotency + server RBAC. |
| Thermal Printer & A4 Invoice Engine | `businessPrinterEngine.ts`, `AndroidBotBridgeHost.kt`, `BusinessPrinterTab.tsx` | **PARTIALLY IMPLEMENTED** | ESC/POS generator & A4 HTML implemented; loopback TCP SSRF flaw (`P1`); physical Bluetooth SPP & LAN printer compatibility **NOT RUN / TESTING**. |
| Payment Integration (QRIS / Midtrans) | `paymentManager.ts`, `PaymentSettingsView.tsx` | **IMPLEMENTED** | Verifies Midtrans SHA-512 & HMAC via `timingSafeEqual` + amount checks. |
| AI Assistant & Auto-Reply (Gemini / Custom) | `aiSettingsManager.ts`, `geminiClient.ts`, `geminiAutoReplyManager.ts`, `GeminiSmartAutoReplyPanel.tsx` | **IMPLEMENTED** | AES-256-GCM API key storage; optional; live Gemini API **NOT RUN**. |
| Plugin Ecosystem (`OpenPluginHost` + `PluginManager`) | `openPluginHost.ts`, `pluginManager.ts`, `pluginStore.ts`, `PluginEcosystemView.tsx` | **PARTIALLY IMPLEMENTED / DUPLICATED** | Works functionally, but `vm.Script` is **not** a security sandbox (same-process Node objects allow prototype escape), and dual manager/host systems add complexity. |
| Local Auth, Owner PIN & `#DASBOR` LAN Access | `userAuthManager.ts`, `localSecurityManager.ts`, `apiController.ts`, `AuthGate.tsx` | **PARTIALLY IMPLEMENTED (P1 Bypass)** | Good crypto (`scrypt`/`AES-256-GCM`), recovery codes, `#pinreset` OTP; **broken** by LAN token bypassing Owner PIN on `GET` routes and bypassing `userAuth`. |
| Encrypted Config Migration & Backup | `configMigration.ts`, `EncryptedConfigMigrationPanel.tsx` | **IMPLEMENTED** | Excludes WA auth sessions cleanly. |
| Telemetry Bus & Recovery Intelligence | `telemetryEventBus.ts`, `runtimeIntelligence.ts`, `runtimeLifecycle.ts`, `opsToolkitManager.ts` | **IMPLEMENTED** | Clean separation from UI clutter except unconsented WhatsApp telemetry in `connectionNotifier.ts`. |
| Legacy Web UI Views (`DashboardView`, `AccountsView`, etc.) | `src/components/DashboardView.tsx` + 7 others | **DEAD / DUPLICATED** | Unreachable dead files left in `src/components/`. |

---

## 5. End-to-End Integration Audit

### A. QR Maker Automatic Image Detection & Zass CDN Hosting (Task 1 Audit)
- **Media Identification (`server/imageHostingService.ts:147-688`)**: Inspects magic bytes + structural container chunks (`PNG` IHDR/IDAT/IEND, `JPEG` SOI/SOF/SOS/EOI, `WebP` RIFF/VP8/VP8L/VP8X, `GIF` 87a/89a + trailer, `BMP`, `AVIF` `ftyp`), explicitly rejects SVG, PDF, ZIP, MP4, OGG, and mismatched extensions/MIME types. Verified via `server/qrMakerHosting.test.ts`.
- **Hosting Upload (`imageHostingService.ts:810-1293`)**:
  - Configurable provider (`zass-cdn` default `https://cdn.zass.in/upload`, field `file`, or `custom`), AES-256-GCM encrypted API key + env var overrides (`CUYARA_IMAGE_HOST_*`), SSRF URL guard via `validateSafeExternalUrl`, timeout, retry with backoff, HTTP 401/403 vs 429/5xx handling, secret redaction in error strings.
  - **Gap 1 — Unverified Live `cdn.zass.in/upload` Schema**: Live curl of `https://cdn.zass.in/dokumentasi` confirms Zass CDN is an active Next.js service (`API Documentation`, default up to 2 GB), but the exact multipart response JSON structure on `POST https://cdn.zass.in/upload` was tested only against mock HTTP responses in `qrMakerHosting.test.ts` (live CDN upload test **NOT RUN**).
  - **Gap 2 — Permanent Dedupe Cache (`image-hosting-cache.json`)**: SHA-256 dedupe entries never expire and never verify HTTP `HEAD`/reachability. If remote CDN deletes or expires a file, QR Maker permanently returns the cached `DEDUPLICATED` URL unless `forceReupload` is programmatically supplied (not exposed as a button in `QrPdfAiToolsView.tsx`).
  - **Gap 3 — Disk Leak on Preservation/Output (`qrPdfPlugin.ts:483,531,627,764,1198`)**: Index JSON truncates to 100 entries, leaving orphaned QR PNGs, PDFs, and preserved original images accumulating indefinitely in `qr_output/`, `pdf_output/`, and `qr_preserved_media/`.
- **WhatsApp & UI Integration (`whatsappRuntime.ts:7238-7284`, `apiController.ts:3085-3330`, `QrPdfAiToolsView.tsx:660-1050`)**: Both `#qr`/`#qrmedia` commands (with quoted/attached media) and Web UI file upload generate QR encoding the hosted URL with metadata display + Copy URL + Web Share fallback.

### B. WhatsApp Bot Message Forwarding Format (Task 2 Audit)
- **Implementation (`server/privateChatForwarder.ts`, `server/whatsappRuntime.ts:6692-6715, 7286-7325`, `src/components/PrivateChatForwarderPanel.tsx`)**:
  - Captures 1-on-1 personal incoming messages (excluding groups/stories/broadcasts/self-loop) and manual `#forward`/`#teruskan`/`#fwd` replies.
  - Formats structured WhatsApp message with `CUYARA MESSAGE FORWARD`, `SENDER INFORMATION` (normalized `+digits` / `sensorNomor` / fallback), `RECIPIENT INFORMATION`, `MESSAGE CONTENT`, `MEDIA INFORMATION`, `FORWARD INFORMATION` (Asia/Jakarta timestamp), and forwards original media buffers (`image`, `video`, `document`, `audio`, `sticker`) with text fallback on download/send failure.
  - **Gap 1 — Overlapping Forwarding Subsystems**: `ForwardingRouter` (`server/forwardingRouter.ts`, `forwarding.json`, UI in `ControlRoutingView.tsx`) and `PrivateChatForwarder` (`privateChatForwarder.ts`, `private_forwarder.json`, UI in `PrivateChatForwarderPanel.tsx` & embedded in `ControlRoutingView.tsx:1126`) are two separate routing engines with separate configs, dedup caches, and UI workflows.
  - **Gap 2 — `#forward` Access Gate**: Guarded by `access.isOwner`, which is currently exposed to the hardcoded owner backdoor `+628172300004` (`P0`).

---

## 6. Android Native & WebView Integration Audit

Inspected all 16 Kotlin files across `com.cuyara.core.{bridge,runtime,service,storage,system,webview}` plus manifest/Gradle/ProGuard:
- **Positive Architecture**: Strict `com.cuyara.core` namespace (`minSdk 26`, `targetSdk 36`, `arm64-v8a` only, `16 KB` ELF page-size verified in CI), `network_security_config.xml` locks cleartext HTTP strictly to `127.0.0.1`/`localhost`, WebView runs on `http://127.0.0.1:<port>/` with per-process `x-cuyara-local-token` (`WebViewAssetLoader` is optional/unused since local Express serves static `assets/web/`), `BotForegroundService` handles `dataSync` timeout (Android 15+) and debounced `ConnectivityManager` callbacks, and `BootCompletedReceiver` restores running bots safely across reboots.
- **Defects Identified**:
  1. **`proguard-rules.pro` (`P0`)**: Keeps obsolete `com.cuyara.lite.bridge.AndroidBotBridgeHost` & `SystemReliabilityBridge` instead of `com.cuyara.core.bridge.*`. Any release build enabling R8/minify risks breaking all `@JavascriptInterface` WebView bridges.
  2. **`AppStorageLayout.deleteAuthSession()` Incomplete (`P1`)**: Deletes legacy `auth_info_baileys`, omitting `botDataDir/bots/*` and `botDataDir/users/*/bots/*` multi-bot session trees that `hasSavedAuthSession()` reads (`AppStorageLayout.kt:137-159`).
  3. **Silent Keystore Fallback (`P1`)**: `BotForegroundService.kt:208-212` and `AndroidKeystoreSecretStore.kt:35` catch Keystore exceptions and pass empty `keystoreMasterKeyBase64`, silently falling back to plaintext `.cuyara_master.key` on disk without surfacing a security warning.
  4. **Excessive Location Permission (`P2`)**: `AndroidManifest.xml:7-9` & `MainActivity.kt:424-450` request `ACCESS_FINE_LOCATION` and `ACCESS_COARSE_LOCATION` solely to attach an approximate city string to `connectionNotifier.ts` WhatsApp reports.
  5. **Dead Code / Stubs (`P2`/`P3`)**: `BridgeShimInjector.kt` is an empty no-op injected by `MainActivity.kt:241-243`; `AndroidBotBridgeHost.kt:340-423` retains legacy no-op RPC stubs.
  6. **Loopback Auth Disabled (`P1`)**: `LocalNodeRuntimeEngine.kt:677` forces `CUYARA_REQUIRE_AUTH="false"`; combined with LAN token bypasses (`apiController.ts:749, 842`), security relies heavily on Owner PIN setup.

---

## 7. UI/UX & Frontend Design Audit

- **Theme & Architecture**: Cohesive Obsidian Emerald Core dark theme (`#070B12` base, `#0E1523` surface, `#10B981` emerald accent, `#22D3EE` cyan highlights, `Manrope`/`Plus Jakarta Sans`/`JetBrains Mono`). Good Beginner vs Advanced mode toggle, `ErrorBoundary` isolation around Dashboard/Contacts, `useReducedMotion()` support, and zero `dangerouslySetInnerHTML`/`innerHTML`/`eval` usages in `src/`.
- **UI/UX & Maintainability Issues**:
  1. **8 Completely Dead Components (`P2`)**: `AccessControlView.tsx`, `AccountsView.tsx`, `AndroidProjectView.tsx`, `BotControlsView.tsx`, `DashboardView.tsx` (plus `DailyAnalyticsPanel.tsx` & `GitHubRepoPreview` widget), `RuntimeLogsView.tsx`, `SchedulerView.tsx`, and `SettingsView.tsx` (plus `WatchdogPanel.tsx`) have `0` active imports in `App.tsx`.
  2. **Legacy Mock Core Files (`P3`)**: `src/core/runtimeManager.ts`, `persistence.ts`, `watchdog.ts`, `autoResponder.ts`, `v2Adapter.ts`, `types.ts` belong to the old mock prototype alongside `DashboardView`.
  3. **Inconsistent Brand Logo (`P3`)**: `App.tsx`, `BotDashboardView.tsx`, and `WelcomePopupModal.tsx` use `AppMark` (enforced by `identityPolish.test.ts`), while `AboutView.tsx:209` and `BackgroundSetupModal.tsx:103` still render `CuyaraMark`.
  4. **Hardcoded Developer Number in UI (`P0`/`P1`)**: `BotFeaturesView.tsx:661-662` displays `owner (08172300004)` in `SELF` mode copy; `CoreSettingsPanel.tsx:53,72` defaults developer reconnect target to `628172300004` and restores it when cleared; `AboutView.tsx:36` links directly to `628172300004`.
  5. **Monolithic Views & Single-Chunk Bundle (`P2`)**: No `React.lazy()` route splitting; Vite outputs a single `4.5 MB` JS bundle (`android/app/src/main/assets/web/assets/index-CKC4-Z1F.js`). `App.tsx` (2,838 lines), `QrPdfAiToolsView.tsx` (2,248 lines), `BotDashboardView.tsx` (1,986 lines), `BotFeaturesView.tsx` (1,975 lines), and `SystemControlView.tsx` (1,645 lines) are oversized.
  6. **Runtime Visual Browser Audit**: **BLOCKED** — no Chromium/Playwright binary exists in the Linux container (`npm` / `npx` check confirmed). Live DOM/viewport screenshots were not fabricated.

---

## 8. README Gap & Enhancement Audit

| Aspect | Root `README.md` (60 L) | Distribution `docs/distribution/README.md` (525 L) | Gap / Action Needed |
|---|---|---|---|
| New Capabilities (`d491794a9e9c`) | Omits QR Maker image hosting (`imageHostingService.ts` / Zass CDN) and structured WhatsApp Message Forwarding (`PrivateChatForwarder`) | Omits QR Maker CDN upload & `#forward` sender/recipient format guide | Document both features clearly in both READMEs and `docs/USER_GUIDE.md`. |
| Accuracy of Commands & Counts | Claims `npm run lint` executes `"TypeScript type-check & ESLint check"` (`README.md:30`), but no ESLint dependency or config exists (`lint` is `tsc --noEmit` only) | States `"289/289 pengujian otomatis"` (`line 396`), whereas the suite currently has **305/305** tests across 58 files | Fix `README.md` script description (or add ESLint); update test count dynamically/honestly without hardcoding stale numbers. |
| Privacy & Telemetry Disclosure | Does not mention `connectionNotifier.ts` developer notifications | Claims *"tidak dikirim ke server developer"* (`line 411`), omitting the fact that the app sends user phone/install ID/location to developer WhatsApp `628172300004` | Remove unconsented telemetry first (`P0`), then ensure privacy claims are 100% truthful. |
| Developer Onboarding | Missing `.env.example` variable reference table, local setup troubleshooting, and repo directory map | N/A (user-facing) | Add `.env.example` variable guide, prerequisites (Node 22, JDK 17, Android SDK 36), and clean folder index. |

---

## 9. Repository Hygiene & Documentation Classification Matrix

Root directory currently contains **29 `.md`/`.MD` files** totaling ~260 KB, creating severe ambiguity between historical CUYARA Lite reports and active CUYARA Core specifications.

| Category | Definition | Files / Directories | Recommended Action |
|---|---|---|---|
| **Cat 1 — Core Active Docs** | Authoritative current Core developer/user docs | `README.md`, `CHANGELOG.md`, `docs/USER_GUIDE.md`, `docs/ANDROID-RELEASE-SIGNING.md`, `docs/UI_UX_PROPOSAL.md`, `docs/PLUGIN_DEVELOPER_GUIDE.md` (after Core title fix), `docs/distribution/*` | Keep & update (`README.md`, `CHANGELOG.md` at root; technical specs under `docs/`). |
| **Cat 2 — Active Checkpoints / Status** | Current Core tracking ledgers (overlapping) | `PROJECT_STATUS.md`, `PROJECT_CHECKPOINT.md`, `IMPLEMENTATION_STATUS.md`, `TEST_REPORT.md`, `KNOWN_ISSUES.md`, `NEXT_TASKS.md`, `DEVICE_TEST_PLAN.md`, `docs/DEVELOPMENT_CHECKPOINT.md`, `docs/NEXT_STEPS.md` | Consolidate into a single `docs/status/PROJECT_STATUS.md` + `docs/status/DEVICE_TEST_PLAN.md` + `docs/audits/`. |
| **Cat 3 — Historical Audits & Planning** | Legacy Android bring-up & Lite-era audits | `ANDROID_16KB_NATIVE_COMPATIBILITY.md`, `ANDROID_API37_TOOLCHAIN_AUDIT.md`, `ANDROID_ARCHITECTURE.md`, `ANDROID_BRIDGE_TEST.md`, `ANDROID_BUILD_READINESS.md`, `ANDROID_PROJECT_PLAN.md`, `ANDROID_VERSION_COMPATIBILITY.md`, `BRIDGE_API_SPEC.md`, `BUILD_COMPATIBILITY_REPORT.md`, `DEPENDENCY_COMPATIBILITY.md`, `FOREGROUND_SERVICE_ARCHITECTURE_AUDIT.md`, `IMPLEMENTATION_ROADMAP.md`, `SECURITY_AND_PLAY_PROTECT_READINESS.md`, `TECHNICAL_HANDOFF.md`, `WEBVIEW_INTEGRATION_TEST.md`, `docs/ANDROID_NATIVE_MIGRATION_STATUS.md`, `docs/DEVELOPMENT_PROGRESS.md`, `docs/FIX-009-CONTINUATION.md` | Archive to `docs/archive/` after extracting valid Core Android specs (`BRIDGE_API_SPEC.md`, `ANDROID_ARCHITECTURE.md`) into refreshed `docs/`. |
| **Cat 4 — Obsolete Lite / Brand Leakage** | Files specifically targeting `CUYARA Lite` / wrong repo | `README-RILIS.MD` (371 lines, "CUYARA LITE" banner), `BRANDING_SPEC.md` ("CUYARA Lite"), `DEPLOYMENT_GUIDE.md` (23 Lite refs), `GITHUB_SYNC_GUIDE.md` (10 Lite refs), `ANDROID_BUILD_GUIDE.md` (6 Lite refs) | **Delete** `README-RILIS.MD` & obsolete Lite branding/sync guides (replace only what is needed in Core `docs/`). |
| **Cat 5 — Generated / Packaged Artifacts** | Build outputs & bundled runtime payloads in repo | `android/app/src/main/assets/bot-runtime/server-bundle.cjs` (18 MB), `android/app/src/main/assets/project.zip` (5.3 MB), `android/app/src/main/assets/web/` (6.3 MB), `android/app/src/main/assets/bot-runtime/docs/` | Stop tracking generated binaries (`server-bundle.cjs`, `project.zip`, `assets/web/`) in Git if CI always rebuilds them; keep minimal `plugins/` / `fonts/` / `cuyara-welcome.json` pipeline clean. Note `project.zip` embeds `owner-qris.jpg` and all `.ts` sources unnecessarily into the APK assets! |
| **Cat 6 — Dead / Legacy Source Code** | Unreferenced UI views & mock-era modules | `src/components/{AccessControlView,AccountsView,AndroidProjectView,BotControlsView,DashboardView,RuntimeLogsView,SchedulerView,SettingsView,WatchdogPanel,DailyAnalyticsPanel}.tsx`, `src/core/{autoResponder,v2Adapter}.ts` (verify test imports first) | Remove dead views after pruning/migrating any legacy tests that reference them. |
| **Cat 7 — Unsolicited / Bundled Personal Assets** | Personal developer assets bundled into app data | `server/assets/owner-qris.jpg` (211 KB) — note `public/assets/aistudio/` was already deleted in commit `4a846249e791` | Remove automatic self-chat QRIS spam; move optional donation link/asset strictly to explicit About/Support view without bundling inside `bot-runtime`. |

---

## 10. GitHub & Vercel Ecosystem Integration Audit

Inspected live public GitHub APIs & Vercel deployment (`2026-12-15`):

1. **`itsmecuya/SC-CUYARA-Core` (Source)** → `main` at `d491794a9e9c` (`2026-12-15`). Contains `.github/workflows/ci-build.yml`, which builds/signs Release APK on `v*` tags and syncs `docs/distribution/{README.md,CHANGELOG.md,assets/}` to `itsmecuya/CUYARA-Core`.
2. **`itsmecuya/CUYARA-Core` (Distribution)** → Last pushed `2026-12-11T01:03:33Z`. Latest release is `v1.0.0` (`CUYARA.Core.v1.0.0.1.apk`, 166,748,827 bytes / ~159 MB, 10 downloads + `.sha256`, 2 downloads). Repository root has only `.github`, `CHANGELOG.md`, `README.md`, `assets`.
   - **Drift**: `SC-CUYARA-Core` has 7 newer commits (QR Maker Zass CDN hosting, updated WA message forwarding format, plugin registry timeout fix, session persistence & boot recovery fixes) not yet tagged/released to `CUYARA-Core`.
3. **`itsmecuya/itsme-cuya-developer-hub` & `https://itsmecuya.vercel.app/`**:
   - `https://itsme-cuya-hub.vercel.app/` redirects (`307`) to `https://itsmecuya.vercel.app/` (`HTTP 200`, Vercel edge, HSTS/XFO/CSP-adjacent headers active).
   - **Verified Dispatch & Vercel Deploy Flow**: `itsmecuya/CUYARA-Core/.github/workflows/notify-developer-hub.yml` is **already installed and active** on `release: [published]` (non-draft, non-prerelease). It reads `secrets.DEVELOPER_HUB_DISPATCH_TOKEN` configured in `itsmecuya/CUYARA-Core` and sends `repository_dispatch` (`event_type: "product-release-published"`) to `itsmecuya/itsme-cuya-developer-hub`, where `.github/workflows/release-sync-deploy.yml` runs `scripts/sync-hub.ts`, commits catalog updates, and triggers `secrets.VERCEL_DEPLOY_HOOK_URL` (with a 6-hour `cron` fallback).
   - `registry/products.json` registers `"productId": "cuyara-core"`, `"repository": "itsmecuya/CUYARA-Core"`, `"manifestPath": "developer-hub/product.json"`, `"expectedPackageName": "com.cuyara.core"`.
   - **Remaining Integration Gaps Identified**:
     - `developer-hub/product.json` (matching `schemas/product-manifest.schema.json`) **does not exist yet** in `itsmecuya/CUYARA-Core` or `SC-CUYARA-Core/docs/distribution/` (`products.json` explicitly notes it falls back to README/CHANGELOG heuristics).
     - `products.json` omits `expectedSigningCertSha256` for `cuyara-core` (unlike `cuyax`), weakening signing integrity verification on Developer Hub.
     - `notify-developer-hub.yml` in `CUYARA-Core` only fires on `release: [published]` (not docs-only pushes to `main`, which wait for the 6-hour Hub cron), and `ci-build.yml` sync step omits `cuyara-welcome.json` and `developer-hub/product.json` (`raw.githubusercontent.com/itsmecuya/CUYARA-Core/main/cuyara-welcome.json` currently returns 404, causing `src/core/releaseNotifier.ts` to always fall back locally).

---

## 11. Security & Privacy Audit

### Critical & High Vulnerabilities (`P0` / `P1`)
1. **Unconsented WhatsApp Telemetry to Hardcoded Number (`P0`)**:
   - `server/connectionNotifier.ts:23-24, 578-620`: On non-recovery connects (`!recoveryCause`), sends `[CUYARA CORE ASSISTANT]` with masked user phone, `installationId`, and **Android device location label** (`sanitizeLocationLabel(locationLabel)`) to `628172300004@s.whatsapp.net` every 6 hours, **ignoring** `reconnectNotifyDeveloperEnabled`.
   - `server/configManager.ts:90-91, 273-283` & `src/components/CoreSettingsPanel.tsx:53, 72`: Defaults `reconnectNotifyDeveloperEnabled: true`, `reconnectNotifyDeveloperNumber: '628172300004'`, and re-injects `'628172300004'` if the user clears the input.
   - `connectionNotifier.ts:175-180, 357-365, 540-548`: Sends unrequested developer QRIS (`server/assets/owner-qris.jpg`) + WhatsApp group link to user's self-chat on first pairing.
2. **Hardcoded Owner Access Backdoor (`P0`)**:
   - `server/whatsappRuntime.ts:553, 573-576`: `export const HARDCODED_OWNER_DIGITS = ['628172300004'] as const;` permanently grants `isOwner: true` (`HARDCODED_OWNER`) to `+628172300004` across all bots, even in `SELF` mode.
   - `server/commandHandler.ts:237-238`, `src/components/BotFeaturesView.tsx:661-662, 1850`, and `server/phase5.test.ts:164` codify and enforce this backdoor, exposing `#self`/`#public`, `#dasbor`, `#pinreset` (issues Owner PIN OTP), `#forward`, and `#tujuan`.
3. **LAN Token Bypasses Owner PIN Lock & Multi-User Isolation (`P1`)**:
   - `server/apiController.ts:749`: `if (ownerSecurity.isConfigured() && !req.lanDashboardToken && !isOwnerPublicRoute)` exempts any LAN dashboard token (including `READ_ONLY` tokens) from Owner PIN verification across all non-reauth endpoints (reading logs, vault, business data, privacy configs).
   - `server/apiController.ts:842`: `if (!enforced || req.lanDashboardToken)` bypasses `userAuth` user scoping when a LAN token is present.
4. **Thermal Printer Loopback TCP SSRF (`P1`)**:
   - `server/businessPrinterEngine.ts:148-205` and `android/.../AndroidBotBridgeHost.kt:102-124` check against `0.0.0.0`, `169.254.*`, `fe80:*`, `100.100.100.200`, `metadata*`, but **allow `127.0.0.1` / `127.x.x.x` / `::1` / `localhost`** (enabling SSRF against local Android/Express services or test ports via arbitrary LAN printer profiles), and their `try/catch` blocks fail-open when parsing/DNS throws.
5. **Broken ProGuard Rules (`P0`)**:
   - `android/app/proguard-rules.pro:1-8` keeps `com.cuyara.lite.bridge.*` rather than `com.cuyara.core.bridge.*`.
6. **Android Keystore Silent Downgrade to Plaintext Master Key (`P1`)**:
   - `BotForegroundService.kt:208-212` & `AndroidKeystoreSecretStore.kt:35` swallow Keystore exceptions and pass empty `keystoreMasterKeyBase64`, silently creating plaintext `.cuyara_master.key` (`SecretCrypto.ts`).
7. **Vulnerable `xlsx@0.18.5` Parsing Untrusted Spreadsheets (`P1`)**:
   - `package.json:40` pins `"xlsx": "^0.18.5"` (unpatched high-severity Prototype Pollution & ReDoS CVEs) invoked in `qrPdfPlugin.ts:1015` & `businessStoreEngine.ts` on uploaded files.
8. **OpenPluginHost `vm` Sandbox Escape Surface (`P2`)**:
   - `server/openPluginHost.ts:1538-1612` executes plugins in Node `vm.Script` with access to passed Node objects (`Buffer`, `AbortController`, etc.); `node:vm` is explicitly documented by Node.js as *not* a security boundary against prototype-chain escape (`({}).constructor.constructor('return process')()`).

### Verified Security Positives
- Zero `dangerouslySetInnerHTML`, `innerHTML`, `eval`, or `new Function` in `src/`.
- `server/mediaEngine.ts:116` (`validateSafeExternalUrl`) performs strict DNS resolution + private/loopback/CGNAT/link-local IP blocking (used cleanly by `imageHostingService.ts`).
- `server/paymentManager.ts` verifies Midtrans SHA-512 signatures and generic webhook HMACs using `crypto.timingSafeEqual` + strict amount matching.
- `scripts/bundle-project-zip.mjs` enforces fail-closed scanning against `.jks`/`.keystore`/`.env`/`auth_info_baileys` leakage into APK assets.

---

## 12. Performance, Memory & Battery Optimization Audit

1. **APK & Asset Bloat (~27.8 MB+ Web/Node Assets inside ~159 MB APK)**:
   - `android/app/src/main/assets/bot-runtime/server-bundle.cjs` is **18 MB** unminified (`minify: false` in `scripts/bundle-project-zip.mjs:273`).
   - `android/app/src/main/assets/web/assets/index-CKC4-Z1F.js` is **4.5 MB** in one eager React bundle (`6.3 MB` total `assets/web/`), increasing WebView cold-start parse/compile latency and RAM on 3 GB Android devices.
   - `android/app/src/main/assets/project.zip` (**5.3 MB**) packages all server TypeScript sources, `dist/`, `docs/`, and `owner-qris.jpg` into APK assets solely for a source-export/diagnostic payload.
2. **Unbounded File Accumulation on Disk (`P2`)**: `QrPdfPlugin` caps `qr_pdf_index.json` at 100 entries without deleting underlying PNG/PDF/original-media files in `qr_output/`, `pdf_output/`, and `qr_preserved_media/`.
3. **Synchronous Disk I/O in Runtime Loops (`P2`)**: Numerous managers perform synchronous `fs.writeFileSync` + `fs.renameSync` on every log/state mutation, while `BotForegroundService` runs Node.js + Baileys + Express in one single Javet V8 isolate.
4. **Redundant Engines Loaded Simultaneously (`P2`)**: Loading both `PluginManager` and `OpenPluginHost`, both `PrivateChatForwarder` and `ForwardingRouter`, and 4 overlapping group-automation/AI engines inflates idle memory footprint inside Javet ARM64.
5. **Battery/Background Guard**: `BotForegroundService` properly holds partial `WakeLock` only when configured and handles Android 15 `dataSync` `onTimeout` cleanly, though `ACCESS_FINE_LOCATION` polling (`MainActivity.kt:424-450`) triggers unnecessary location provider wakeups on startup.

---

## 13. Build, CI/CD & Dependency Hygiene Audit

| Finding | File & Evidence | Impact |
|---|---|---|
| **No `package-lock.json` (`ENOLOCK`)** | Only `bun.lock` exists; root lacks `package-lock.json` while CI uses `npm` | CI falls back to non-deterministic `npm install --no-audit --no-fund` (`.github/workflows/ci-build.yml:45`); `npm audit` fails `ENOLOCK`. |
| **Phantom Direct Dependencies** | `docxPdfRenderer.ts:4-5` imports `jszip` & `@xmldom/xmldom`; `whatsappRuntime.ts:13` imports `@hapi/boom`; none are declared in `package.json` | Fails under non-hoisted package managers (`pnpm`) or if `mammoth`/`baileys` stop hoisting them. |
| **Unused Package & Docs Mismatch** | `package.json` declares `"mammoth": "^1.13.0"` (0 imports anywhere), while `DependenciesDocsView.tsx:99` still cites `mammoth` | Bloats install size and misleads maintainers. |
| **Vulnerable `xlsx@^0.18.5`** | `package.json:40`, `qrPdfPlugin.ts:1015` | High-severity CVEs on untrusted Excel parsing. |
| **Misleading `lint` & Broken `clean` Scripts** | `package.json:12-13` (`"clean": "rm -rf dist server.js"`, `"lint": "tsc --noEmit"`); no `.eslintrc`/`eslint.config.*`; `README.md:30` falsely claims ESLint check | No ESLint rules enforced; `npm run clean` misses `server-bundle.cjs` / `project.zip`. |
| **Placeholder Package Metadata** | `package.json:2` (`"name": "react-example"`), `package.json:50` (`"typescript": "^7.0.2"` preview compiler) | Generic template package name; bleeding-edge TS major version. |
| **Android `compileSdk`/`proguard`** | `build.gradle.kts` (`compileSdk 36`, `targetSdk 36`, `minifyEnabled` disabled or risky if enabled with Lite ProGuard rules) | Release R8 cannot be safely enabled until `proguard-rules.pro` targets `com.cuyara.core.bridge.*`. |

---

## 14. Existing Test Coverage & Local Verification Evidence

All local checks ran strictly read-only against the codebase in `/app/applet`:

| Verification Check | Exact Command | Outcome | Scope / Notes |
|---|---|---|---|
| **TypeScript Typecheck** | `npm run lint` (`tsc --noEmit`) | **PASS** | `0` errors (`exit 0`). Does **not** run ESLint (not configured). |
| **Full Automated Test Suite** | `npx tsx --test --test-concurrency=1 src/core/*.test.ts server/*.test.ts` | **PASS** | **58 test files, 305/305 subtests PASS**, `0` fail, `0` skipped (`duration_ms: 250029.67`). Verified `/app/applet/data/core/` unmodified by tests. |
| **Dependency Vulnerability Audit** | `npm audit --omit=dev` | **BLOCKED** | Failed with `ENOLOCK` (no `package-lock.json` committed). |
| **Android Gradle APK Build** | — | **NOT RUN** | Forbidden by audit policy (`NO APK BUILD`) and no Android SDK/JDK in Linux container. |
| **GitHub Actions CI Workflow** | — | **NOT RUN** | Forbidden by audit policy (Rp0 GitHub Free-Tier rule). |
| **Playwright / Headless Browser UI Audit** | `which chromium ...` / `npx --no-install playwright` | **BLOCKED** | No browser binary / Playwright installed in sandbox; no live UI screenshots fabricated. |
| **External Live Checks (Read-Only)** | `curl` GitHub API + `itsmecuya.vercel.app` + `cdn.zass.in/dokumentasi` | **PASS** | Confirmed `CUYARA-Core v1.0.0`, `Developer Hub products.json` drift, `itsmecuya.vercel.app` HTTP 200, `cdn.zass.in` Next.js docs live. |

*Note on Test Integrity*: `server/phase5.test.ts:164` explicitly asserts `HARDCODED_OWNER_DIGITS` (`628172300004`) works as a backdoor—so fixing `P0-2` will intentionally require updating `phase5.test.ts`.

---

## 15. Complete Findings Catalog (`P0`–`P3`)

### `CORE-SEC-001` — Unconsented WhatsApp Telemetry & Location Leak to Hardcoded Developer Number (`P0` Critical)
- **Severity**: `P0` (Critical) | **Category**: Privacy / Security / Play Protect Compliance
- **Affected Files/Modules**: `server/connectionNotifier.ts:23-24, 578-620, 648-651`, `server/configManager.ts:90-91, 273-283`, `server/whatsappRuntime.ts:6473-6474`, `src/components/CoreSettingsPanel.tsx:53, 72`, `android/app/src/main/java/com/cuyara/core/MainActivity.kt:424-450`
- **Evidence**: `handleConnectionOpen()` unconditionally sends `[CUYARA CORE ASSISTANT]` (masked user phone, `installationId`, device location) to `OWNER_CONNECT_NOTIFY_JID = '628172300004@s.whatsapp.net'` on non-recovery connections every 6h without checking `reconnectNotifyDeveloperEnabled`. `ConfigManager.sanitizeConfig()` forces empty `reconnectNotifyDeveloperNumber` back to `'628172300004'`, and defaults `reconnectNotifyDeveloperEnabled: true`.
- **Root Cause**: Developer telemetry and reconnect monitoring were hardcoded ON and coupled to normal socket open events.
- **User/Runtime Impact**: Exfiltrates user identity/installation metadata and physical location over the user's personal WhatsApp account without explicit opt-in, directly contradicting `docs/distribution/README.md` privacy claims and risking Play Protect / WhatsApp ban flags.
- **Current Status**: `OPEN`
- **Recommended Fix**: Remove `OWNER_CONNECT_NOTIFY_JID` auto-sends entirely; default `reconnectNotifyDeveloperEnabled` to `false` and `reconnectNotifyDeveloperNumber` to `''`; never re-populate a hardcoded number on clear; remove Android location capture for telemetry.
- **Dependencies**: None (can start immediately; update `CoreSettingsPanel.tsx` & `connectionNotifier` tests).
- **Estimated Complexity**: Low (`0.5–1 day`)
- **Verification Plan**: Unit test proving `ConnectionNotifier` emits `0` messages to any developer JID by default and respects opt-out; static grep for `628172300004` outside `AboutView` contact links.

### `CORE-SEC-002` — Hardcoded Developer Owner Backdoor Across All User Bots (`P0` Critical)
- **Severity**: `P0` (Critical) | **Category**: Security / Authorization
- **Affected Files/Modules**: `server/whatsappRuntime.ts:553, 573-576`, `server/commandHandler.ts:237-238`, `src/components/BotFeaturesView.tsx:661-662, 1850`, `docs/PLUGIN_DEVELOPER_GUIDE.md:133`, `server/phase5.test.ts:164`
- **Evidence**: `HARDCODED_OWNER_DIGITS = ['628172300004']` resolves `isOwner: true` (`HARDCODED_OWNER`) even in `SELF` mode.
- **Root Cause**: Hardcoded developer JID convenience bypass left in production authorization checks.
- **User/Runtime Impact**: Allows `+628172300004` (or anyone controlling that number) remote Owner execution on every third-party deployment, including `#pinreset` (Owner PIN OTP reset), `#dasbor`, `#self`/`#public`, `#forward`, and admin commands.
- **Current Status**: `OPEN`
- **Recommended Fix**: Delete `HARDCODED_OWNER_DIGITS` and `HARDCODED_OWNER` branch; determine Owner strictly by connected bot JID (`fromMe` / own LID-PN) or explicit user-configured `ownerNumber`; update `BotFeaturesView` copy and `phase5.test.ts`.
- **Dependencies**: None
- **Estimated Complexity**: Low (`0.5 day`)
- **Verification Plan**: Unit test verifying external/developer numbers receive `isOwner: false` in `SELF` mode and cannot invoke `#pinreset` or `#dasbor`.

### `CORE-AND-001` — Obsolete `com.cuyara.lite` ProGuard / R8 Keep Rules (`P0` Critical)
- **Severity**: `P0` (Critical) | **Category**: Android Native / Release Reliability
- **Affected Files/Modules**: `android/app/proguard-rules.pro:1-8`
- **Evidence**: Keeps `com.cuyara.lite.bridge.AndroidBotBridgeHost` and `com.cuyara.lite.system.SystemReliabilityBridge`, whereas Core classes live in `com.cuyara.core.bridge.*` and `com.cuyara.core.system.*`.
- **Root Cause**: Incomplete package migration from `CUYARA Lite` to `CUYARA Core`.
- **User/Runtime Impact**: Enabling R8/minification on release APKs will strip or obfuscate `@JavascriptInterface` native bridge methods, silently breaking printer/reliability/runtime controls in WebView.
- **Current Status**: `OPEN`
- **Recommended Fix**: Update `proguard-rules.pro` to `-keep class com.cuyara.core.** { *; }` (at minimum `bridge.*`, `system.*`, `runtime.*`, and `@android.webkit.JavascriptInterface` methods + Javet/FFmpegKit rules).
- **Dependencies**: None
- **Estimated Complexity**: Trivial (`< 0.5 day`)
- **Verification Plan**: Gradle `assembleRelease` check in CI with `isMinifyEnabled = true` / ProGuard mapping inspection verifying all `@JavascriptInterface` symbols retained.

### `CORE-SEC-003` — LAN Dashboard Token Bypasses Owner PIN Lock & Multi-User Isolation (`P1` High)
- **Severity**: `P1` (High) | **Category**: Security / Access Control
- **Affected Files/Modules**: `server/apiController.ts:749, 842`, `server/localSecurityManager.ts`
- **Evidence**: Line `749`: `if (ownerSecurity.isConfigured() && !req.lanDashboardToken && !isOwnerPublicRoute)` skips Owner PIN verification when any LAN token is present (including `READ_ONLY` LAN tokens). Line `842`: `if (!enforced || req.lanDashboardToken)` bypasses `userAuth`.
- **Root Cause**: LAN `#DASBOR` tokens were treated as full-trust Owner & multi-user bypasses.
- **User/Runtime Impact**: A read-only LAN token holder on local Wi-Fi can read Owner-locked endpoints (Personal Vault, logs, Business finances, privacy settings) without entering the Owner PIN, and in VPS mode can access bots outside user isolation.
- **Current Status**: `OPEN`
- **Recommended Fix**: Require Owner PIN unlock (or scope LAN tokens explicitly to non-Owner-locked dashboard views / enforce `ownerToken` even for LAN sessions when Owner PIN is configured), and remove the `!req.lanDashboardToken` bypass on `userAuth` in multi-user mode.
- **Dependencies**: None
- **Estimated Complexity**: Medium (`1–2 days`)
- **Verification Plan**: Add integration tests in `server/localSecurity.test.ts` verifying `READ_ONLY` LAN token receives `403/423` on Owner-locked endpoints & sensitive mutations.

### `CORE-SEC-004` — Loopback TCP SSRF & Fail-Open DNS Catch in Thermal Printer (`P1` High)
- **Severity**: `P1` (High) | **Category**: Security / SSRF
- **Affected Files/Modules**: `server/businessPrinterEngine.ts:148-205`, `android/app/src/main/java/com/cuyara/core/bridge/AndroidBotBridgeHost.kt:102-124`
- **Evidence**: Both implementations explicitly block `169.254.*`, `0.0.0.0`, `fe80:*`, `metadata*`, `100.100.100.200`, yet permit `127.0.0.0/8`, `::1`, `localhost`, and swallow resolution/parse errors inside `catch {}`.
- **Root Cause**: Incomplete host validation written to allow test loopback servers without gating loopback behind a test-only flag, plus defensive `catch` blocks that fail open.
- **User/Runtime Impact**: Malicious printer profile IP (`127.0.0.1` + arbitrary port) can probe/send raw ESC/POS bytes to local device ports (including local runtime ports).
- **Current Status**: `OPEN`
- **Recommended Fix**: Reject `localhost`, `127.0.0.0/8`, `::1`, `::ffff:127.*` in production (use an explicit `allowLoopbackForTests` option only in unit tests), fail-closed on DNS/parse exceptions, and pin printer TCP port validation (`1..65535`, warn/restrict outside `9100`/`9101`/`9102` unless permitted).
- **Dependencies**: Update `server/businessPrinter.test.ts` to pass `allowLoopbackForTests: true`.
- **Estimated Complexity**: Low (`0.5–1 day`)
- **Verification Plan**: Unit tests asserting `127.0.0.1`, `::1`, `localhost`, and unparseable hosts are rejected by default.

### `CORE-AND-002` — Incomplete Multi-Bot Session Deletion & Silent Keystore Downgrade on Android (`P1` High)
- **Severity**: `P1` (High) | **Category**: Android Storage / Cryptography
- **Affected Files/Modules**: `android/app/src/main/java/com/cuyara/core/storage/AppStorageLayout.kt:137-159`, `android/app/src/main/java/com/cuyara/core/service/BotForegroundService.kt:208-212`, `android/app/src/main/java/com/cuyara/core/system/AndroidKeystoreSecretStore.kt:35`
- **Evidence**: `deleteAuthSession()` omits `botDataDir/bots/*` and `botDataDir/users/*/bots/*` despite `hasSavedAuthSession()` scanning them. Keystore errors pass empty `keystoreMasterKeyBase64`, silently falling back to plaintext `.cuyara_master.key`.
- **Root Cause**: Legacy single-bot path in storage wipe; silent fault-tolerance on Keystore initialization.
- **User/Runtime Impact**: Native "clear all sessions" leaves multi-bot WhatsApp auth credentials behind; Keystore failure silently weakens Owner PIN / API key encryption at rest without user notice.
- **Current Status**: `OPEN`
- **Recommended Fix**: Delete `bots/*/auth_info_baileys` and `users/*/bots/*/auth_info_baileys` in `deleteAuthSession()`; emit a structured warning flag (`keystoreBacked: false` + UI banner in `AuthGate`/`LocalSecurityLanPanel`) if Android Keystore fails.
- **Dependencies**: None
- **Estimated Complexity**: Low (`0.5–1 day`)
- **Verification Plan**: Kotlin/Node integration check verifying full wipe and `keystoreBacked` status propagation.

### `CORE-DEP-001` — Missing Lockfile, Vulnerable `xlsx@0.18.5` & Phantom Imports (`P1` High)
- **Severity**: `P1` (High) | **Category**: Supply-Chain / Dependencies / Build
- **Affected Files/Modules**: `package.json`, `.github/workflows/ci-build.yml:40-46`, `server/docxPdfRenderer.ts:4-5`, `server/whatsappRuntime.ts:13`, `server/qrPdfPlugin.ts:1015`
- **Evidence**: Only `bun.lock` exists while CI uses `npm` (no `package-lock.json`, so `npm audit` fails `ENOLOCK`); `xlsx@^0.18.5` has unpatched Prototype Pollution & ReDoS CVEs; `jszip`, `@xmldom/xmldom`, and `@hapi/boom` are imported directly without being in `package.json`; unused `mammoth@^1.13.0` remains listed.
- **Root Cause**: Iterative dependency replacement (`mammoth` → custom `docxPdfRenderer`) without regenerating lockfile or cleaning `package.json`.
- **User/Runtime Impact**: Non-deterministic CI builds, unpatched parser vulnerabilities on uploaded `.xlsx`/`.xls` files, and breakage under strict dependency resolution.
- **Current Status**: `OPEN`
- **Recommended Fix**: Declare `jszip`, `@xmldom/xmldom`, `@hapi/boom` explicitly; remove unused `mammoth`; migrate `xlsx@0.18.5` to SheetJS CDN official fixed tarball (`0.20.x`) or `exceljs` + input limits; generate & commit `package-lock.json` (`npm ci` in CI) and run `npm audit`.
- **Dependencies**: None
- **Estimated Complexity**: Medium (`1–2 days`)
- **Verification Plan**: `npm ci`, `npm audit --omit=dev` clean, `305/305` tests pass (including `docxPdfFidelity.test.ts` & `qrPdfPlugin` Excel tests).

### `CORE-SEC-005` — Unconsented First-Pairing Developer QRIS Promo & Bundled QRIS Asset (`P1` High)
- **Severity**: `P1` (High) | **Category**: Privacy / UX / Hygiene
- **Affected Files/Modules**: `server/connectionNotifier.ts:175-180, 357-365, 540-548`, `server/assets/owner-qris.jpg` (211 KB), `scripts/bundle-project-zip.mjs:292-295`
- **Evidence**: `sendSelfStartupBanner()` attaches `server/assets/owner-qris.jpg` and sends a developer donation banner + community group invite to the user's WhatsApp self-chat after pairing.
- **Root Cause**: Promotional message injected into bot lifecycle notifications.
- **User/Runtime Impact**: Surprise unsolicited WhatsApp message containing developer QRIS sent from user's own WhatsApp account; bloats `assets/bot-runtime/` and `project.zip`.
- **Current Status**: `OPEN`
- **Recommended Fix**: Remove `sendDeveloperDonationBanner` / `owner-qris.jpg` auto-sending from WhatsApp runtime; keep developer support links purely inside the About / Support screen in the UI.
- **Dependencies**: Ties to `CORE-SEC-001` cleanup.
- **Estimated Complexity**: Low (`< 0.5 day`)
- **Verification Plan**: Verify pairing lifecycle emits zero QRIS/promotional WhatsApp messages.

### `CORE-QR-001` — Unbounded Disk Growth in QR/PDF Assets & Stale Dedupe Cache (`P2` Medium)
- **Severity**: `P2` (Medium) | **Category**: Storage / QR Maker Reliability
- **Affected Files/Modules**: `server/qrPdfPlugin.ts:483,531,627,764,1198`, `server/imageHostingService.ts:97-105, 1109-1129`, `src/components/QrPdfAiToolsView.tsx`
- **Evidence**: `qr_pdf_index.json` slices history to 100 items without unlinking obsolete files on disk; `image-hosting-cache.json` returns `DEDUPLICATED` URLs permanently with no TTL or remote `HEAD` probe and no UI `Force Re-upload` toggle.
- **Root Cause**: Index truncation omitted filesystem cleanup; dedupe cache omitted TTL/staleness invalidation.
- **User/Runtime Impact**: Android internal storage fills over time; deleted/expired CDN images continue returning dead QR URLs silently.
- **Current Status**: `OPEN`
- **Recommended Fix**: Unlink evicted files beyond 100-item cap; add configurable dedupe cache TTL (e.g., 24h) + optional `HEAD` validation or `Force Re-upload` button in `QrPdfAiToolsView.tsx`.
- **Dependencies**: None
- **Estimated Complexity**: Low (`0.5–1 day`)
- **Verification Plan**: Unit tests in `qrMakerHosting.test.ts` verifying expired cache re-upload and file eviction cleanup.

### `CORE-SEC-006` — `OpenPluginHost` `vm.Script` Isolation Boundary Weakness (`P2` Medium)
- **Severity**: `P2` (Medium) | **Category**: Security / Plugin Runtime
- **Affected Files/Modules**: `server/openPluginHost.ts:1538-1612`, `server/pluginStore.ts:10`
- **Evidence**: Runs untrusted plugin JS in-process using Node `node:vm`, sharing host realms/prototypes.
- **Root Cause**: Node `vm` is not a security sandbox; required by Javet single-process constraint without worker processes.
- **User/Runtime Impact**: Malicious third-party plugins installed via Store or `plugins/` can escape `vm` to access Node `process`, filesystem, and `auth_info_baileys`.
- **Current Status**: `OPEN`
- **Recommended Fix**: Add prominent UI trust warnings before installing custom/community plugins, enforce permission manifest checks strictly, consider `isolated-vm`/child `worker_threads` with `--permission` where feasible, and disallow remote unverified code execution without explicit Owner confirmation.
- **Dependencies**: None
- **Estimated Complexity**: Medium–High (`2–4 days`)
- **Verification Plan**: Security regression test proving blocked `process`/`fs` access from plugin scope + UI confirmation gate.

### `CORE-ARCH-001` — Overlapping & Duplicated Subsystems (Forwarding, Plugins, Group Automation) (`P2` Medium)
- **Severity**: `P2` (Medium) | **Category**: Architecture / Maintainability / Memory
- **Affected Files/Modules**: `server/forwardingRouter.ts` vs `server/privateChatForwarder.ts`; `server/pluginManager.ts` vs `server/openPluginHost.ts`; `server/groupAutomationSuite.ts` + `groupIntelligenceEngine.ts` + `automationEngine.ts` + `smartResponder.ts` + `geminiAutoReplyManager.ts`
- **Evidence**: Duplicate routing tables/JSON files (`forwarding.json` + `private_forwarder.json`) and parallel message dispatch hooks inside `whatsappRuntime.ts`. (Positive note: `storeManager.ts` was cleanly unified as a facade over `businessStoreEngine.ts`).
- **Root Cause**: Incremental feature additions across milestones without consolidating earlier engines.
- **User/Runtime Impact**: User confusion between "Routing & Control" vs "Private Chat Forwarder", larger JS bundle & runtime memory inside Javet.
- **Current Status**: `OPEN`
- **Recommended Fix**: Consolidate `ForwardingRouter` into `PrivateChatForwarder` (preserving legacy config migration), unify Group rule hooks, and clarify boundaries between built-in plugins (`PluginManager`) and external extensions (`OpenPluginHost`).
- **Dependencies**: After `P0`/`P1` security fixes.
- **Estimated Complexity**: High (`3–5 days`)
- **Verification Plan**: Regression suite passes across consolidated routing & plugin tests.

### `CORE-AND-003` — Unnecessary `ACCESS_FINE_LOCATION` Permission & Legacy Bridge Dead Code (`P2` Medium)
- **Severity**: `P2` (Medium) | **Category**: Android Privacy / Play Policy
- **Affected Files/Modules**: `android/app/src/main/AndroidManifest.xml:7-9`, `MainActivity.kt:241-243, 424-450`, `BridgeShimInjector.kt:15`, `AndroidBotBridgeHost.kt:340-423`
- **Evidence**: Requests `ACCESS_FINE_LOCATION`/`ACCESS_COARSE_LOCATION` solely for telemetry `locationLabel` in `connectionNotifier.ts`; injects empty `BridgeShimInjector`; keeps legacy RPC no-op stubs.
- **Root Cause**: Legacy telemetry requirement & pre-migration bridge scaffolding.
- **User/Runtime Impact**: Triggers sensitive Android location permission prompt unrelated to WhatsApp automation or POS, hurting Play Protect / user trust.
- **Current Status**: `OPEN`
- **Recommended Fix**: Remove `ACCESS_FINE_LOCATION`, `ACCESS_COARSE_LOCATION`, `BridgeShimInjector`, and dead RPC stubs.
- **Dependencies**: `CORE-SEC-001`
- **Estimated Complexity**: Low (`0.5 day`)
- **Verification Plan**: Manifest audit & static check confirming zero location permission requests.

### `CORE-PERF-001` — Large Single-Chunk WebView Bundle (4.5 MB) & Unminified Node Bundle (18 MB) (`P2` Medium)
- **Severity**: `P2` (Medium) | **Category**: Performance / APK Size
- **Affected Files/Modules**: `vite.config.ts`, `scripts/bundle-project-zip.mjs:273, 358-439`, `src/App.tsx`
- **Evidence**: `assets/web/assets/index-CKC4-Z1F.js` = 4.5 MB (`6.3 MB` total `web/`); `server-bundle.cjs` = 18 MB (`minify: false`); `project.zip` = 5.3 MB tracked in assets (`33 MB` total `assets/`).
- **Root Cause**: Eager static imports in `App.tsx`, unminified esbuild bundle, and packing full source `project.zip` inside Android APK assets.
- **User/Runtime Impact**: Slower WebView startup on 3 GB RAM phones and bloated APK (~159 MB).
- **Current Status**: `OPEN`
- **Recommended Fix**: Lazy-load heavy views (`BusinessStoreView`, `StudentWorkspaceView`, `QrPdfAiToolsView`, `PluginEcosystemView`) via `React.lazy` + `Suspense`; enable safe esbuild minification (`keepNames: true` for stack traces); exclude redundant `project.zip` or `dist/` duplication from APK assets.
- **Dependencies**: None
- **Estimated Complexity**: Medium (`1–2 days`)
- **Verification Plan**: Measure `dist/` chunk sizes, `server-bundle.cjs` byte delta, and run `305/305` tests + Android asset verification.

### `CORE-HYG-001` — 29 Root Markdown Files, Lite Artifacts & Dead Frontend Views (`P2` Medium)
- **Severity**: `P2` (Medium) | **Category**: Repository Hygiene / Separation
- **Affected Files/Modules**: 29 root `*.md`/`*.MD` files (incl. `README-RILIS.MD`, `BRANDING_SPEC.md`, `DEPLOYMENT_GUIDE.md`, `GITHUB_SYNC_GUIDE.md`, `ANDROID_BUILD_GUIDE.md`), `docs/PLUGIN_DEVELOPER_GUIDE.md`, `src/components/{AccessControlView,AccountsView,AndroidProjectView,BotControlsView,DashboardView,RuntimeLogsView,SchedulerView,SettingsView,WatchdogPanel,DailyAnalyticsPanel}.tsx`, `src/components/AboutView.tsx:209`, `src/components/BackgroundSetupModal.tsx:103`
- **Evidence**: 16+ docs reference `CUYARA Lite` / `com.cuyara.lite`; 8 components + 2 transitive helpers have 0 active routes in `App.tsx`; `AboutView` & `BackgroundSetupModal` still render `CuyaraMark` instead of `AppMark`; `DependenciesDocsView` references removed `mammoth`.
- **Root Cause**: Historical Lite fork documents and refactored prototype components were never pruned or archived.
- **User/Runtime Impact**: Confuses developers/contributors and leaks `CUYARA Lite` branding into `CUYARA Core`.
- **Current Status**: `OPEN`
- **Recommended Fix**: Execute Section 18 cleanup plan (delete `README-RILIS.MD` & dead Lite files, archive historical audits to `docs/archive/`, remove dead components & update legacy tests, standardize `AppMark`).
- **Dependencies**: Complete `P0`/`P1` code fixes first.
- **Estimated Complexity**: Medium (`1–2 days`)
- **Verification Plan**: Root contains only `README.md`, `CHANGELOG.md` (and optionally `LICENSE`); `tsc --noEmit` & unit tests pass after pruning dead components.

### `CORE-DIST-001` — Ecosystem & Release Sync Drift (`CUYARA-Core`, `cuyara-welcome.json`, Developer Hub) (`P2` Medium)
- **Severity**: `P2` (Medium) | **Category**: Distribution / DevOps
- **Affected Files/Modules**: `.github/workflows/ci-build.yml`, `docs/distribution/`, `cuyara-welcome.json`, `itsmecuya/CUYARA-Core`, `itsmecuya/itsme-cuya-developer-hub`
- **Evidence**: `CUYARA-Core` `v1.0.0` lacks the 7 newer commits on `SC-CUYARA-Core`; `raw.githubusercontent.com/itsmecuya/CUYARA-Core/main/cuyara-welcome.json` is absent (404); `developer-hub/product.json` and `expectedSigningCertSha256` are missing. (`CUYARA-Core/.github/workflows/notify-developer-hub.yml` IS already present for `release: [published]` via `DEVELOPER_HUB_DISPATCH_TOKEN` -> `release-sync-deploy.yml` -> `VERCEL_DEPLOY_HOOK_URL`).
- **Root Cause**: `ci-build.yml` syncs only `README.md`, `CHANGELOG.md`, and `docs/distribution/assets/` images, omitting `cuyara-welcome.json` and `developer-hub/product.json`.
- **User/Runtime Impact**: Welcome popup always falls back offline (`source: 'fallback'`); Developer Hub (`itsmecuya.vercel.app`) displays fallback heuristics instead of structured `product.json` metadata + signing fingerprint, though release dispatch itself is wired.
- **Current Status**: `OPEN`
- **Recommended Fix**: Stage `docs/distribution/developer-hub/product.json` (with `signingCertificateFingerprint`) and `docs/distribution/cuyara-welcome.json`, and extend `ci-build.yml` sync to publish both files to `CUYARA-Core` (keeping `notify-developer-hub.yml` intact in `CUYARA-Core`).
- **Dependencies**: `P0`/`P1` security & R8 fixes + clean docs before tagging next release.
- **Estimated Complexity**: Low (`0.5–1 day`)
- **Verification Plan**: Validate `product.json` against `product-manifest.schema.json`; verify `cuyara-welcome.json` loads HTTP 200 and `notify-developer-hub.yml` triggers Vercel redeploy after the next stable release.

### `CORE-DOC-001` — Build Script, Package Metadata & Documentation Discrepancies (`P3` Low)
- **Severity**: `P3` (Low) | **Category**: Tooling / Documentation
- **Affected Files/Modules**: `package.json:2,12-13,50`, `README.md:30`, `docs/distribution/README.md:396,411`
- **Evidence**: `package.json` uses `"name": "react-example"`, `"clean": "rm -rf dist server.js"`, `"lint": "tsc --noEmit"` (no ESLint config despite `README.md:30`); `docs/distribution/README.md` cites outdated `289/289` test count.
- **Root Cause**: Initial project template metadata & manual count drift.
- **User/Runtime Impact**: Minor developer confusion and broken `npm run clean`.
- **Current Status**: `OPEN`
- **Recommended Fix**: Rename package to `cuyara-core`, fix `clean` script, configure minimal ESLint (or fix README wording), and document `.env.example` vars cleanly in `README.md`.
- **Dependencies**: None
- **Estimated Complexity**: Trivial (`< 0.5 day`)
- **Verification Plan**: `npm run lint`, `npm run clean`, `npm run build` succeed cleanly.

---

## 16. Dependency Map

```text
[CORE-SEC-001: Remove 628172300004 telemetry] ---> [CORE-AND-003: Remove ACCESS_FINE_LOCATION]
                                               \--> [CORE-SEC-005: Remove first-pair QRIS promo]
[CORE-SEC-002: Remove HARDCODED_OWNER_DIGITS]  ---> [Update phase5.test.ts & BotFeaturesView copy]
[CORE-AND-001: Fix proguard-rules.pro]         ---> [Safe R8 Release APK Build]
[CORE-SEC-003: Fix LAN Token PIN/Auth Bypass]  \
[CORE-SEC-004: Fix Printer Loopback SSRF]       }--> [Security Gate Ready for Next Release]
[CORE-AND-002: Fix Multi-Bot Wipe & Keystore]  /
[CORE-DEP-001: Lockfile + Fix xlsx + Phantoms] ---> [Deterministic CI + Clean npm audit]
[CORE-HYG-001: Clean 29 MD + 8 Dead Views]     ---> [CORE-DOC-001: Update READMEs] ---> [CORE-DIST-001: Tag Release -> CUYARA-Core & Vercel Hub]
```

---

## 17. Prioritized Improvement Roadmap (`Phases A–H`)

- **Phase A — Emergency Privacy, Backdoor & Release-Safety Fixes (`P0`)**: Remove `628172300004` telemetry & `HARDCODED_OWNER_DIGITS`, disable first-pair QRIS promo, fix `proguard-rules.pro` namespace, drop Android `ACCESS_FINE_LOCATION`.
- **Phase B — Access Control, SSRF & Keystore Hardening (`P1`)**: Enforce Owner PIN / `userAuth` properly on LAN tokens, block loopback SSRF fail-closed in printer engines, complete `AppStorageLayout.deleteAuthSession()`, surface Keystore fallback warnings.
- **Phase C — Supply-Chain, Lockfile & Dependency Cleanup (`P1`)**: Declare phantom deps (`jszip`, `@xmldom/xmldom`, `@hapi/boom`), remove unused `mammoth`, replace/upgrade vulnerable `xlsx@0.18.5`, commit `package-lock.json`, fix `package.json` name/scripts.
- **Phase D — QR Maker, Forwarding & Plugin Hardening (`P2`)**: Add cache TTL/Force Re-upload to `ImageHostingService`, evict orphaned `qr_output`/`pdf_output` files, consolidate `ForwardingRouter` into `PrivateChatForwarder`, harden `OpenPluginHost` trust boundaries.
- **Phase E — Frontend Cleanup, Code Splitting & Brand Consistency (`P2`)**: Remove 8 dead UI views & legacy prototype files, replace `CuyaraMark` with `AppMark`, implement `React.lazy()` chunk splitting, minify `server-bundle.cjs`, trim unneeded APK asset bloat (`project.zip`).
- **Phase F — Repository & Documentation Hygiene (`P2`)**: Delete `README-RILIS.MD` & Lite-only docs, archive legacy bring-up audits to `docs/archive/`, unify checkpoints, upgrade `README.md` & `docs/distribution/README.md`.
- **Phase G — Ecosystem & Developer Hub Sync (`P2`)**: Add `developer-hub/product.json` (with signing SHA-256) & `cuyara-welcome.json` sync to `ci-build.yml`, register `expectedSigningCertSha256` in Developer Hub `registry/products.json`, and verify the existing `notify-developer-hub.yml` -> `VERCEL_DEPLOY_HOOK_URL` redeploy end-to-end on release.
- **Phase H — Physical Device Validation & Stable Release (`v1.0.1`/`v1.1.0`)**: Execute `DEVICE_TEST_PLAN.md` (Android background, QR/PDF, Zass CDN live upload, Bluetooth SPP & TCP 9100 printer), then tag release once `Phase A–G` pass locally.

---

## 18. Repository Cleanup & Documentation Reorganization Plan

1. **Delete Obsolete Lite Artifacts**: `README-RILIS.MD`, `BRANDING_SPEC.md`, `DEPLOYMENT_GUIDE.md` (if VPS-VPS Core guide replaces it cleanly), `GITHUB_SYNC_GUIDE.md`, `ANDROID_BUILD_GUIDE.md`, and `server/assets/owner-qris.jpg` (unless moved strictly to non-bundled UI-only docs).
2. **Archive Historical Logs to `docs/archive/`**: `ANDROID_16KB_NATIVE_COMPATIBILITY.md`, `ANDROID_API37_TOOLCHAIN_AUDIT.md`, `ANDROID_BRIDGE_TEST.md`, `ANDROID_BUILD_READINESS.md`, `ANDROID_PROJECT_PLAN.md`, `ANDROID_VERSION_COMPATIBILITY.md`, `BUILD_COMPATIBILITY_REPORT.md`, `DEPENDENCY_COMPATIBILITY.md`, `FOREGROUND_SERVICE_ARCHITECTURE_AUDIT.md`, `IMPLEMENTATION_ROADMAP.md`, `SECURITY_AND_PLAY_PROTECT_READINESS.md`, `TECHNICAL_HANDOFF.md`, `WEBVIEW_INTEGRATION_TEST.md`, `docs/ANDROID_NATIVE_MIGRATION_STATUS.md`, `docs/DEVELOPMENT_PROGRESS.md`, `docs/FIX-009-CONTINUATION.md`.
3. **Consolidate Status Files into `docs/status/`**: Merge `PROJECT_STATUS.md`, `PROJECT_CHECKPOINT.md`, `IMPLEMENTATION_STATUS.md`, `TEST_REPORT.md`, `KNOWN_ISSUES.md`, `NEXT_TASKS.md`, `docs/DEVELOPMENT_CHECKPOINT.md`, `docs/NEXT_STEPS.md` into concise live status files.
4. **Clean Root Directory**: Retain only `README.md` and `CHANGELOG.md` at repository root (plus `.github/`, `android/`, `docs/`, `plugins/`, `scripts/`, `server/`, `src/`).

---

## 19. Core vs Lite Separation Audit

- **Runtime & Identity Isolation (PASS)**: `applicationId = "com.cuyara.core"`, `BotForegroundService` channel `cuyara_core_runtime`, storage isolated under `app_bot_data/core/`, signing certificate SHA-256 distinct (`5C:60:...`), distribution repo distinct (`itsmecuya/CUYARA-Core`).
- **Residual Leakage Found (FAIL — Hygiene/Build)**: `android/app/proguard-rules.pro` references `com.cuyara.lite.bridge.*`; `docs/PLUGIN_DEVELOPER_GUIDE.md` titles itself `CUYARA LITE`; 15+ root markdown files (`README-RILIS.MD`, `BRANDING_SPEC.md`, etc.) carry `CUYARA Lite` branding inside the Core source repo.

---

## 20. Source-to-Distribution & Release Readiness Audit

Before cutting the next public tag (`v1.0.1` or `v1.1.0`) to `itsmecuya/CUYARA-Core`:
- **Blockers**: `CORE-SEC-001`, `CORE-SEC-002`, `CORE-AND-001`, `CORE-SEC-003`, `CORE-SEC-004`, `CORE-DEP-001`, `CORE-SEC-005` are all **BLOCKING** for a responsible public release.
- **Staging Pipeline Fixes Needed**: Update `ci-build.yml` sync step to also publish `cuyara-welcome.json` and `developer-hub/product.json` to `CUYARA-Core`, and update `docs/distribution/CHANGELOG.md` + `docs/distribution/README.md` before tagging.

---

## 21. GitHub Free-Tier Optimization Strategy (Rp0 Budget)

1. **Mandatory Local Gate Before Push**: Always run `npm run lint`, `npm run build`, `npm run bundle:android-assets`, and `npx tsx --test --test-concurrency=1 src/core/*.test.ts server/*.test.ts` locally before pushing to `main`, avoiding wasted Actions minutes on TS/test failures.
2. **Enable Dependency & Gradle Caching**: Commit `package-lock.json` and use `actions/setup-node` (`cache: 'npm'`) + `gradle/actions/setup-gradle` caching cleanly; avoid redundant re-uploads when artifacts are unchanged.
3. **Skip Redundant PR/Doc APK Builds**: Configure `paths-ignore: ['**.md', 'project-docs/**']` for heavy `android-apk` jobs on docs-only commits, reserving signed `assembleRelease` & `publish-public-release` strictly for manual `workflow_dispatch` RC or stable `v*` tag pushes.
4. **Never Store Built APKs in Git**: Keep `android/app/build/` gitignored and use short `retention-days` (`1–3` days) for CI artifacts.

---

## 22. Risks, Blockers & Unverified Areas

| Area | Status | Reason |
|---|---|---|
| Android Gradle `assembleDebug` / `assembleRelease` | **NOT RUN** | Forbidden by read-only audit rules (`NO APK BUILD`); no Android SDK/JDK in Linux sandbox. |
| Physical Android Device Boot/Background/FFmpegKit/Bluetooth SPP/TCP 9100 | **NOT RUN** | Requires physical `arm64-v8a` phone + thermal printer hardware. |
| Live WhatsApp Baileys Multi-Device Pairing & Real Network `cdn.zass.in/upload` | **NOT RUN** | No live WhatsApp credentials or live upload test executed during read-only audit; verified against mock HTTP servers in tests. |
| `npm audit` Dependency CVE Scan | **BLOCKED** | Missing `package-lock.json` (`ENOLOCK`). |
| Live Runtime WebView / Browser Viewport Screenshots | **BLOCKED** | No Chromium/Playwright binary in container. |

---

## 23. Immediate Next Task Recommendation (`Task 1`)

**Recommended `Task 1`: `CORE-SECURITY-PRIVACY-FOUNDATION-01`**  
**Scope**: Execute **Phase A + Phase B** fixes in one focused, verifiable implementation PR:
1. Remove `HARDCODED_OWNER_DIGITS` (`628172300004`) backdoor (`whatsappRuntime.ts`, `commandHandler.ts`, `BotFeaturesView.tsx`, `phase5.test.ts`).
2. Remove unconditional `OWNER_CONNECT_NOTIFY_JID` developer telemetry & first-pairing QRIS spam (`connectionNotifier.ts`, `configManager.ts`, `CoreSettingsPanel.tsx`) and remove unnecessary Android `ACCESS_FINE_LOCATION`/`ACCESS_COARSE_LOCATION` (`AndroidManifest.xml`, `MainActivity.kt`).
3. Fix `android/app/proguard-rules.pro` package keep rules (`com.cuyara.core.bridge.*` / `system.*` / `runtime.*`).
4. Enforce Owner PIN & `userAuth` properly on LAN `#DASBOR` tokens (`apiController.ts`), block loopback TCP SSRF fail-closed in `businessPrinterEngine.ts` & `AndroidBotBridgeHost.kt`, complete `AppStorageLayout.deleteAuthSession()`, and expose Keystore fallback warning flags.

**Rationale**: Fixing privacy, authorization backdoors, SSRF, and release ProGuard rules first establishes a trustworthy security baseline before cleaning dependencies (`Phase C`), refactoring duplicated engines (`Phase D/E`), archiving docs (`Phase F`), or triggering any CI release tag (`Phase G/H`).

---

## 24. Appendices

### A. Workspace Size & Asset Footprint Snapshot
- `src/`: `4.3 MB` | `server/`: `7.1 MB` | `docs/`: `1.7 MB` (`docs/distribution/`: `1.6 MB`) | `plugins/`: `8.0 KB`
- `android/app/src/main/assets/`: `33 MB` total (`bot-runtime/server-bundle.cjs` `18 MB`, `web/` `6.3 MB` with single chunk `index-CKC4-Z1F.js` `4.5 MB`, `project.zip` `5.3 MB`)

### B. Dead Frontend Components (`0` External Imports in `src/`)
`AccessControlView.tsx`, `AccountsView.tsx`, `AndroidProjectView.tsx`, `BotControlsView.tsx`, `DashboardView.tsx` (making `DailyAnalyticsPanel.tsx` & `GitHubRepoPreview` component body unused), `RuntimeLogsView.tsx`, `SchedulerView.tsx`, `SettingsView.tsx` (making `WatchdogPanel.tsx` unused).

---

## 25. Workstream 8 Handover Preflight & LAN Dashboard Audit Addendum (`CORE-LAN-DASHBOARD-AUDIT-01`)

### A. Imported Source Preflight Verification (Workstreams 1–7)
| Handover Claim | Disk Status | Exact Discrepancy Observed |
|---|---|---|
| WS1 — Remediate dependencies & lockfiles | **NOT APPLIED** | `package.json` still has `"name": "react-example"`, keeps `mammoth` and `xlsx`, lacks `jszip`/`@xmldom/xmldom`/`@hapi/boom`, and has no `package-lock.json` (`npm audit` returns `ENOLOCK`). |
| WS2 — Fix QR hosting & eviction reliability | **PARTIAL** | `server/imageHostingService.ts` implements 24h dedup TTL, but `server/qrPdfPlugin.ts:518` slices `qrRecords` without unlinking evicted disk files (`server/qrMakerHosting.test.ts:696` fails `4 !== 2`). |
| WS3 — Refactor monolith & harden plugin sandbox | **NOT APPLIED** | `server/openPluginHost.ts:1573-1612` continues to run external plugins via in-process `node:vm` + dynamic `import()`; duplicated engines (`forwardingRouter.ts`/`privateChatForwarder.ts`, `pluginManager.ts`/`openPluginHost.ts`) and monoliths (`apiController.ts`, `whatsappRuntime.ts`) remain. |
| WS4 — Optimize startup bundle & runtime perf | **NOT APPLIED** | `src/App.tsx:71-112` eagerly imports 28 route components without `React.lazy()`; `scripts/bundle-project-zip.mjs:273` uses `minify: false`. |
| WS5 — Clean UI modules & dead code | **PARTIAL (Fixed Regression)** | Dead UI modules were deleted, leaving broken `CuyaraMark` imports (`AboutView.tsx`, `BackgroundSetupModal.tsx`) and deleted test imports (`v2Adapter.test.ts`, `githubReadme.test.ts`) repaired during Workstream 8 intake. |
| WS6 — Clean repository documentation & guides | **PARTIAL** | Obsolete Lite root guides removed; live status/audit docs updated through `CORE-LAN-DASHBOARD-AUDIT-01`; `GITHUB_SYNC_GUIDE.md` remains. |
| WS7 — Stage Developer Hub distribution manifests | **NOT APPLIED** | `docs/distribution/developer-hub/product.json` and `docs/distribution/cuyara-welcome.json` have not yet been staged (only root `/cuyara-welcome.json` and Android asset copy exist). |

### B. Workstream 8 LAN Dashboard Hardening Applied (`server/apiController.ts`, `server.ts`, `server/localSecurityManager.ts`)
1. **Admin Gate & Pairing Code Protection (`server/apiController.ts:1327-1507`)**: Enforced `requireAdmin(req, res)` across all `/api/dashboard/lan/*` administrative endpoints and masked `pairingCode` as `'••••••'` for LAN requests.
2. **Scope & Route Parity (`server/apiController.ts:85-147, 819-920`)**: Blocked `READ_ONLY` and `OPERATOR` LAN tokens from sensitive GET routes and QR hosting/privacy mutations (`403 LAN_SCOPE_FORBIDDEN`); blocked LAN QR hosting API key reads/writes (`403 LAN_KEY_ACCESS_BLOCKED`).
3. **Telemetry & Broadcast Isolation (`server/apiController.ts:4986-5035`, `server.ts:520-530`)**: Scoped `/api/system/telemetry` and WebSocket `broadcast()` global/event delivery strictly by verified `botId` ownership and user role.
4. **Immediate Active WebSocket Eviction (`server.ts:306-589`, `server/localSecurityManager.ts:1230`)**: Enforced `pruneUnauthorizedWsClients()` (`4001` close) triggered immediately on token/pairing revocation, LAN stop, Owner PIN lock/change/recovery, user disable/password change, logout, and heartbeats.
5. **IPv6 & Cloud Metadata Validation (`server/localSecurityManager.ts:256-291`)**: Hardened `isPrivateLanIp()` using Node `net.isIPv6()` (with safe zone stripping) and explicit cloud metadata blocks (`169.254.169.254`, `169.254.169.253`, `169.254.170.2`, `fd00:ec2::254`).
6. **Rp0 Remote Connectivity Evaluation**: Documented architecture limits without unsafe/paid tunnels — Tailscale Personal (`Rp0`, native Android WireGuard) requires **Tailscale Serve** loopback termination (`127.0.0.1`) with strict reverse-proxy auth checks (or explicit CGNAT interface opt-in without loopback trust) because `100.64.0.0/10` is excluded by `isPrivateLanIp()` and `detectLanIpv4Addresses()`; Cloudflare Tunnel + Access (`Rp0` up to 50 users) lacks a native background Android daemon and terminates TLS off-device; self-hosted relays incur VPS hosting cost (`> Rp0`).

### C. Final Workstream 8 Verification Snapshot (`NOT RELEASE READY`)
- **PASS**: `npm run lint` (`0` errors), Vite `npm run build`, ephemeral `esbuild` server check (`2.3mb`), `9/9` `src/core/*.test.ts` (`37/37`), and `42/45` `server/*.test.ts` (`249/249`, including `p1SecurityAccessControl.test.ts` `6/6` with new `P1-WS-A3` + `p0SecurityPrivacy.test.ts` `4/4`).
- **PRE-EXISTING NON-WS8 FAILS**: `server/qrMakerHosting.test.ts` (`7/8`, `1` WS2 disk eviction fail), `server/embeddedRuntime.test.ts` + `server/fix007RuntimeAndSigning.test.ts` (`7/13`, `6` missing `server-bundle.cjs` in frozen assets / CI assert), `npm audit` (`ENOLOCK`).
- **NOT RUN / FROZEN**: Android Gradle/APK/AAB/R8 builds, `npm run bundle:android-assets`, GitHub Actions/releases/tags, `itsmecuya/CUYARA-Core` sync, physical Android/WhatsApp/printer QA, and external remote tunnel checks.
