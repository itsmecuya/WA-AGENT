# WA-AGENT Regression Environment and Plugin Pilot

**Current status: Linux canonical full regression PASS (507/507); historical Windows failures resolved as environment-specific or contradicted by Linux evidence. Runtime/Preview remain NOT VERIFIED.**

## 1. Regression environment

The latest full Windows run was:

`& $env:USERPROFILE\\.bun\\bin\\bun.exe x tsx --test --test-concurrency=1 --test-reporter=tap src/core/*.test.ts server/*.test.ts`

Result: **503 total, 487 passed, 16 failed, 0 skipped** (375.5 seconds). The exact 16 failures in this run were:

| TAP # | Test / source | Observed failure | Classification |
|---|---|---|---|
| 4 | Android CI Readiness / `server/androidIntegrationReleaseBlockers.test.ts` | Windows reports no executable permission bits for `android/gradlew`; Git records mode 100755. | Environment: POSIX mode on Windows |
| 25 | StickerPlugin / `server/stickerPipeline.test.ts` | `convert` unavailable for Brat text rendering. | Environment: external ImageMagick tool |
| 38 | AuthSessionManager / `server/connectionResilience.test.ts` | Expected mode 0600 (384); Windows returned 0666 (438). | Environment: POSIX mode on Windows |
| 147 | Real FS 1 / `server/mediaPermissionRecovery01.test.ts` | Expected `\\tmp\\...`; actual `C:\\tmp\\...`. | Environment: POSIX path assumption |
| 148 | Real FS 2 / same file | Expected root-relative `\\tmp\\...`; actual drive-qualified `C:\\tmp\\...`. | Environment: POSIX path assumption |
| 149 | Real FS 3 / same file | Send-callback assertion expected true, got false; the test did not print the compared path. | Unresolved detail; likely same path contract, needs Linux evidence |
| 151 | Real FS 5 / same file | Expected mode 0700 (448); Windows returned 0666 (438). | Environment: POSIX mode on Windows |
| 152 | Real FS 6 / same file | Expected a write failure after POSIX chmod; no exception occurred under Windows ACL behavior. | Environment: POSIX permission assumption |
| 156 | REG 9 & 10 / `server/mediaReliability02.test.ts` | Expected `os.tmpdir()` below root-relative `\\tmp\\...`; actual path begins `C:\\tmp\\...`. | Environment: POSIX path assumption |
| 373 | Sticker pipeline / `server/stickerPipeline.test.ts` | `convert` unavailable for Brat text rendering. | Environment: external ImageMagick tool |
| 413 | Temp dir test 1 / `server/tempDirectoryManager.test.ts` | Expected `\\tmp\\...`; actual `C:\\tmp\\...`. | Environment: POSIX path assumption |
| 414 | Temp dir test 2 / same file | Expected `\\tmp\\...`; actual `C:\\tmp\\...`. | Environment: POSIX path assumption |
| 417 | Temp dir test 6 / same file | Expected a permission exception after chmod; no exception occurred. | Environment: POSIX permission assumption |
| 418 | Temp dir tests 7 & 8 / same file | Brat rendering failed because `convert` is unavailable. | Environment: external ImageMagick tool |
| 420 | Temp dir test 10 / same file | Expected root-relative Android temp path; actual `C:\\tmp\\...`. | Environment: POSIX path assumption |
| 421 | WhatsApp Baileys pipeline / same file | Expected root-relative `\\tmp\\...`; actual `C:\\tmp\\...`. | Environment: POSIX path assumption |

Thus the 16 consist of **13 Windows/POSIX compatibility failures, 2 ImageMagick-dependent failures, and 1 unresolved assertion detail (#149)**. The log does not establish #149 as an application defect; verify it in Linux before changing application behavior or its assertion. The earlier three failures caused by the stale example-greeter trust pin were fixed in the prior triage and did not recur.

### Linux availability and restart case

WSL2 Ubuntu 26.04 is installed and starts. It has Node 24.22.3 and npm 11.19.1, but no Bun, no ImageMagick `convert`, and no Linux `tsx`/`tsc` in the mounted project. The mounted `node_modules` is a Windows Bun install, not a reproducible Linux dependency environment. No package install, Bun download, ImageMagick install, or cross-OS mutation was attempted. Therefore Linux regression execution is **BLOCKED**, not passed.

The prior intermittent “Scenario 7: App restart with saved session” was rerun with:

`& $env:USERPROFILE\\.bun\\bin\\bun.exe x tsx --test --test-concurrency=1 --test-reporter=spec server/firstPairingPluginRegistryTimeout.test.ts`

Result: **8/8 passed**, including Scenario 7 (about 1.18 seconds). It also did not appear among the 16 failures in the latest full run. The earlier flake is not reproduced; keep it monitored rather than changing its timeout or runtime code without a failing trace.

## 2. Dependency lifecycle scripts

The dependency versions and lockfile were not changed. `bun install --frozen-lockfile` with Bun 1.4.5 passed after the narrow trust change: 417 installs checked across 518 packages, no changes.

- `@whiskeysockets/baileys@7.0.2` runs `node ./engine-requirements.js`. Source inspection shows it only rejects Node major versions below 20. The actual Windows runtime is Node 22. The targeted Bun command `bun pm trust @whiskeysockets/baileys` ran this exact guard and added only `@whiskeysockets/baileys` to `trustedDependencies` in `package.json`. It did not change dependency versions or `bun.lock`.
- `protobufjs@7.6.6` runs `node scripts/postinstall`. The installed script is `scripts/postinstall.js`; it only warns if a direct dependent does not use the package's configured `versionScheme`. WA-AGENT does not directly declare protobufjs. It does not generate runtime files or appear required for the successful current build/tests. It remains blocked.
- `esbuild@0.28.2` is also reported by `bun pm untrusted` after the explicit allowlist. Its install script checks the platform binary and has a fallback path that may retrieve a binary. The checked Windows install already has a working binary: TypeScript and production build passed. It was not trusted or run; Linux binary provisioning remains unverified.

The runtime/test behavior required by the current Windows checks works without protobufjs or esbuild lifecycle execution. The Baileys version guard is now preserved narrowly for future supported installs. No broad `--all` trust was used.

## 3. Android bundle

`android/app/src/main/assets/bot-runtime/server-bundle.cjs` still contains the earlier `example-greeter` trust digest `52b7…`, while current source `server/pluginTrust.ts` pins `a007…`. This is not merely an unused source snapshot: Android `RuntimeAssetExtractor.kt` requires and extracts `bot-runtime/server-bundle.cjs`; embedded-runtime tests also load that asset. The generated Android runtime artifact is therefore active for Android packaging/runtime, though it is not used by this Windows test process.

The bundled CJS artifact was not edited or regenerated. The packaging command `bun run bundle:android-assets` regenerates and synchronizes assets and `project.zip`; it is a material generated-artifact change. Run it only as a deliberate Android packaging step, then verify the bundle's embedded trust pin and build stamp against its included plugin package. Until then, the Android artifact can retain old trust behavior and is a delivery blocker if that artifact is targeted.

## 4. Internal pilot recommendation

Do not import or enable a third-party plugin. Use the existing internal `plugins/example-greeter` command handler as the behavior reference for a new isolated test candidate. It has no external dependency and only registers a greeting command, but keep the current trusted plugin untouched.

Plan for `pilot-greeter-v1`:

1. Create a separate local candidate with manifest v1, `activation: "disabled"`, no dependencies, and only `commands:register` permission.
2. Keep the entry command-only: return a fixed/configured greeting; no message event listener, media, network, credentials, archive access, or plugin storage.
3. Add a host test that creates the candidate in a temporary plugin directory and explicitly tests manifest validation, disabled-by-default behavior, and command registration only under the test's controlled activation override.
4. Review digest and trust classification through the existing host flow. Do not add it to the live plugin directory or enable it until these tests pass and Owner review is complete.

This report is a plan only: no new plugin was created, installed, trusted, or activated.

## 5. Validation and readiness

| Check | Command | Result |
|---|---|---|
| Bun | `& $env:USERPROFILE\\.bun\\bin\\bun.exe --version` | PASS — 1.4.5 |
| Frozen lockfile | `& $env:USERPROFILE\\.bun\\bin\\bun.exe install --frozen-lockfile` | PASS — 417 checked / 518 packages |
| TypeScript | `& $env:USERPROFILE\\.bun\\bin\\bun.exe run lint` | PASS |
| Plugin manifest/host group | `& $env:USERPROFILE\\.bun\\bin\\bun.exe x tsx --test --test-concurrency=1 server/pluginManifest.test.ts server/phase2.test.ts server/masterRoadmapModules.test.ts` | PASS — 11 tests |
| RVO classifier, diagnostics, service, compatibility | `& $env:USERPROFILE\\.bun\\bin\\bun.exe test server/rvoClassification.test.ts server/rvoDiagnostics.test.ts server/rvoService.test.ts server/rvoCompatibility.test.ts` | PASS — 17 tests |
| Restart/first-pairing regression | `& $env:USERPROFILE\\.bun\\bin\\bun.exe x tsx --test --test-concurrency=1 --test-reporter=spec server/firstPairingPluginRegistryTimeout.test.ts` | PASS — 8 tests |
| Full regression, Windows | `& $env:USERPROFILE\\.bun\\bin\\bun.exe x tsx --test --test-concurrency=1 --test-reporter=tap src/core/*.test.ts server/*.test.ts` | FAIL — 503 total, 487 pass, 16 fail, 0 skipped |
| Production build | `& $env:USERPROFILE\\.bun\\bin\\bun.exe run build` | PASS; existing >500 kB chunk advisory |
| Whitespace | `git diff --check` | PASS; existing LF/CRLF warnings on five plugin files |
| Linux regression | WSL2 Ubuntu 26.04 | BLOCKED — Bun 1.4.5, Linux `tsx`/`tsc`, and `convert` unavailable; no installs attempted |

No runtime WhatsApp session, Android device runtime, or Google AI Studio Preview was used. No credentials, session state, browser profile, archives, media, or Dino_MD_V2 files were accessed or changed.

**Preview readiness: NOT READY.** Windows test failures remain, #149 needs Linux evidence, the Android bundle remains on an older trust pin, and no live/Preview integration has been validated.

## Superseding continuation — Linux environment and pilot completion

This section supersedes the earlier Linux-blocked, Android-stale, and pilot-plan-only statements above. Historical Windows results remain recorded as evidence; the canonical Linux run below is authoritative for those cross-platform tests.

### Environment and regression

- WSL Ubuntu 26.04 used an isolated project copy at `/home/surya_alfarizky/wa-agent-linux-phase`; no files from Dino_MD_V2, credentials, WhatsApp state, archives, or browser profile were accessed. Node `24.22.3` and Bun `1.4.5` were verified in WSL; Windows Bun `1.4.5` was also verified at `%USERPROFILE%\.bun\bin\bun.exe`.
- ImageMagick `7.1.2-18 Q16`, FFmpeg/FFprobe `8.0.1-3ubuntu2`, and `dwebp 1.5.0` were provisioned rootlessly in `/home/surya_alfarizky/wa-tools/root`: Debian package metadata and package files were downloaded into user-owned directories and extracted with `dpkg-deb -x`. No `sudo`, system package installation, or permission escalation was used. Executable paths and library/module paths were set only in the test shell. `convert`, FFmpeg, FFprobe, `dwebp`, and WebP-to-PNG delegate smoke checks passed.
- Canonical Linux full regression command: `bun x tsx --test --test-concurrency=1 --test-reporter=spec src/core/*.test.ts server/*.test.ts` (run from the isolated WSL project copy with the rootless tool environment above). **PASS — 507 tests, 507 passed, 0 failed, 0 skipped; 248,957 ms.** This resolves Windows findings: POSIX path/mode cases pass under Linux, ImageMagick cases pass with the extracted tool, and Real FS 3 (#149) passes. No application change was made for those environment findings.
- A run through Bun's native `bun test` runner showed 499 pass / 8 fail due to runner-specific module resolution, ESM relative import, bundled diagnostic source location, and permission simulation behavior. This is diagnostic only; the project's canonical `tsx --test` runner passed. No source or assertions were changed to hide those differences.
- The focused restart/reconnect suite passed **8/8** on Windows with Bun's 30-second runner allowance; Scenario 7 passed. The final focused set covering pairing/restart, manifest/host, pilot, RVO classification/diagnostics/service/compatibility passed with process exit 0. A previous exact run of that set reported 31/31.
- The current workspace Android `server-bundle.cjs` was copied by itself into the isolated Linux test copy. SHA-256 matched on both sides: `2c376b6a82a70124ba2fcc603788e23cd553efdacdcc0c2a8eaaf20d5043f9ed` (case-insensitive hex). With that current artifact, `bun x tsx --test --test-concurrency=1 --test-reporter=spec server/embeddedRuntime.test.ts` passed **4/4**.
- On Windows after setup: `bun --version` **PASS 1.4.5**; `bun install --frozen-lockfile` **PASS, 417 installs checked across 518 packages, no changes**; `bun run lint` (**tsc --noEmit**) **PASS**; focused test set **PASS**; `git diff --check` **PASS** (Git emitted existing LF/CRLF conversion warnings only).
- Production build **PASS** in the previous current-workspace validation (`bun run build`); it reports the existing Vite large-chunk advisory. No dependency or lockfile change was made for this continuation.

### Lifecycle and Android artifact

- Dependency lifecycle configuration is unchanged. The only narrow `trustedDependencies` entry remains `@whiskeysockets/baileys`, whose script is the Node >=20 guard. `protobufjs`'s postinstall is a warning/version-scheme check and remains untrusted; `esbuild` remains untrusted because the fallback can retrieve a platform binary. Linux install and the successful build/tests did not provide evidence to broaden trust. No dependency versions or `bun.lock` were changed.
- `android/app/src/main/assets/bot-runtime/server-bundle.cjs` is an active packaged/extracted Android runtime asset. The workspace artifact had already been regenerated through the project packaging flow and matches the current `server/pluginTrust.ts` pin; its build stamp is app `1.0.0#1`, server bundle size `16,949,133` bytes. The fresh embedded-runtime tests pass against this exact artifact. No Android device/runtime session was exercised.

### Pilot and readiness

- The internal candidate `plugins/pilot-greeter-v1/` now exists with manifest v1, no dependencies, only `commands:register`, fixed greeting behavior, and `activation: disabled`. It is tested through `server/pluginPilot.test.ts` in an isolated temporary plugin directory. It remains untrusted/fail-closed in the runtime logs and was not activated. It has no WhatsApp credential, media, archive, network, or message-listener access.
- Regression/environment blockers from the prior Windows run are resolved by testing in the matching Linux environment. The current isolated Windows Scenario 2 fixture also avoids scanning project plugins by passing an explicit temporary plugin directory; this is a test-only change in `server/firstPairingPluginRegistryTimeout.test.ts`, not a product behavior change.
- Google AI Studio Preview, live WhatsApp, physical Android runtime, and live plugin approval/activation remain **NOT VERIFIED**. Do not infer them from unit/integration tests. Preview readiness remains **NOT READY** pending authorized Preview/device integration and operator validation. Do not attempt restricted View Once retrieval.
- No GitHub operation, commit, push, branch change, or remote action was performed.
