# WA-AGENT Regression Triage Report

**Status: BLOCKED — UNRESOLVED REGRESSION FAILURES**

## Summary

The initial regression run had 19 failures. One confirmed stale bundled-plugin digest caused three of them. Updating the source trust pin fixed the `fix004` and `securityAuditRegression` failures and the slow-registry Scenario 2 failure. A complete post-fix regression run recorded **501 tests: 485 passed, 16 failed, 0 skipped**.

Most remaining failures assert POSIX paths, executable bits, or filesystem permission behavior that Windows does not provide through the tested Node APIs. Two require ImageMagick’s `convert` command and fail when it is unavailable. One restart test failed during the full run but passed in the later isolated run; its full-run error details were not retained, so it remains unresolved.

## Initial 19 failures and classification

| # | Test and file | Initial failure evidence | Classification / reproduction |
|---|---|---|---|
| 1 | `Android CI Readiness: complete Gradle 9.3.1 Wrapper...` — `server/androidIntegrationReleaseBlockers.test.ts:355` | `android/gradlew must have executable permission bits`; Windows `stat.mode & 0111` is zero although Git records the script as mode `100755`. | **B — Windows/POSIX.** Reproduced in targeted rerun. |
| 2 | `AuthSessionManager writes atomically (0600)...` — `server/connectionResilience.test.ts:183` | POSIX mode assertion; Windows reports mode `438` (`0666`) instead of `384` (`0600`). | **B — Windows/POSIX.** Reproduced in targeted rerun. |
| 3 | `Real FS 1: Least-privilege 0700 permissions...` — `server/mediaPermissionRecovery01.test.ts:73` | Expected `\tmp\...`, got drive-qualified `C:\tmp\...`. | **B — Windows path semantics.** Reproduced. |
| 4 | `Real FS 2: Real Baileys encryptedStream...` — same file, line 107 | Expected a root-relative `\tmp\...`; got `C:\tmp\...`. | **B — Windows path semantics.** Reproduced. |
| 5 | `Real FS 3: End-to-end #qrmedia...` — same file, line 221 | Assertion in the test send callback was false while validating the media workspace path. | **B — likely path contract mismatch.** Exact failing value was not printed; avoid asserting a more specific cause. Reproduced. |
| 6 | `Real FS 5: Permission denied (EACCES)...` — same file, line 559 | Mode assertion expected `448` (`0700`), got `438` (`0666`). | **B — Windows/POSIX permissions.** Reproduced. |
| 7 | `Real FS 6: Read-only 0555 directory...` — same file, line 615 | `Missing expected exception` after POSIX `chmod`; Windows ACL behavior does not become read-only from this mode change. | **B — Windows/POSIX permissions.** Reproduced. |
| 8 | `REG 9 & 10: Sticker, photo, video...` — `server/mediaReliability02.test.ts:349` | Baileys upload path containment assertion compared Windows `C:\...` paths against a root-relative `\tmp\...` expectation. | **B — Windows path semantics.** Reproduced. |
| 9 | `Scenario 2: Slow /api/bot/plugins/registry...` — `server/firstPairingPluginRegistryTimeout.test.ts:169` | Expected READY but got DEGRADED because the bundled `example-greeter` digest pin was stale. | **A — confirmed trust-manifest defect.** Fixed; targeted rerun passed. |
| 10 | `Scenario 7: App restart with saved session...` — same file, line 615 | Failed in the full suite; no failure detail was retained in the full-run output. It passed in the later isolated run (1.07 s). | **E — unresolved/intermittent.** Failure occurred in the full suite; not reproduced in the later targeted run. |
| 11 | `FIX-004 parser: case 6 external plugin commands...` — `server/fix004.test.ts:210` | `halo` command absent because `example-greeter` failed its stale bundled digest check. | **A — confirmed trust-manifest defect.** Fixed; targeted rerun passed. |
| 12 | `AUDIT-REG-08: Plugin trust covers nested/sibling helper scripts...` — `server/securityAuditRegression.test.ts:456` | Pinned digest `52b7…` differed from digest `a007…` computed from the current plugin package contents. | **A — confirmed stale trust pin.** Fixed; targeted rerun passed. |
| 13 | `Sticker pipeline (#s image, #s video, #brat...)` — `server/stickerPipeline.test.ts` | `Binary "convert" tidak tersedia untuk render teks stiker Brat.` | **C — external tool missing.** Reproduced. ImageMagick was not installed. |
| 14 | `1. Missing temporary parent directory...` — `server/tempDirectoryManager.test.ts:157` | Expected root-relative `\tmp\...`, got drive-qualified `C:\tmp\...`. | **B — Windows path semantics.** Reproduced. |
| 15 | `2. Changing process.cwd() keeps temp workspaces...` — same file, line 185 | Same root-relative versus drive-qualified path mismatch. | **B — Windows path semantics.** Reproduced. |
| 16 | `6. Non-writable / invalid / public-storage directories...` — same file, line 330 | `Missing expected exception` after the test uses POSIX `chmod` to simulate a non-writable directory. | **B — Windows/POSIX permissions.** Reproduced. |
| 17 | `7 & 8. QR media, sticker, video, audio, and PDF...` — same file, line 420 | Brat text rendering failed because `convert` was unavailable. | **C — external tool missing.** Reproduced. |
| 18 | `10. Android runtime resolves valid app-private temp root...` — same file, line 565 | Expected root-relative `\tmp\...`, got drive-qualified `C:\tmp\...`. | **B — Windows path semantics.** Reproduced. |
| 19 | `WhatsApp Baileys pipeline regressions...` — same file, line 632 | Expected `\tmp\...`, got `C:\tmp\...` for the configured temporary root. | **B — Windows path semantics.** Reproduced. |

Initial classification: **A: 3 failures from one defect; B: 13; C: 2; D: 0; E: 1.** No evidence supports changing product behavior to satisfy Windows-only POSIX assertions. The ImageMagick cases are specific test prerequisites: the normal application has fallback paths for supported sticker operations, but these tests explicitly exercise Brat text rendering through `convert`. ImageMagick is not installed or declared as a Bun dependency here.

## Changes

- Updated the `example-greeter` bundled trust digest in `server/pluginTrust.ts` from `52b7e518…` to `a0078406…`, matching the current package digest produced by the existing production digest routine. The change restored the expected plugin registration and READY behavior in the focused tests; no assertion was changed.
- No RVO feature code or test was changed in this triage.
- Preserved the previous `server/messageMonitor.ts` timestamp guard. It uses `cachedAtMs` only when it is a positive number, then falls back to `timestampMs`; the same fallback shape is used in cache expiration. No additional timestamp edit was needed.

### Generated Android bundle limitation

`android/app/src/main/assets/bot-runtime/server-bundle.cjs` still embeds the old `52b7…` trust digest while `server/pluginTrust.ts` now contains `a007…`. The Android generated bundle was not edited or regenerated during this focused triage. The Android asset test passed, but that does not prove that a regenerated Android runtime bundle contains the updated digest. Regenerate it through the project’s normal packaging workflow before shipping an Android bundle that relies on this pin.

## Verification

Commands used with Bun 1.4.5:

| Check | Command | Result |
|---|---|---|
| Full regression, post-fix | `bun x tsx --test --test-concurrency=1 src/core/*.test.ts server/*.test.ts` | **FAIL:** 501 total; 485 pass; 16 fail; 0 skipped. This was run once after the digest fix. |
| Focused failure files | `bun x tsx --test --test-concurrency=1 --test-reporter=spec server/androidIntegrationReleaseBlockers.test.ts server/connectionResilience.test.ts server/firstPairingPluginRegistryTimeout.test.ts server/fix004.test.ts server/mediaPermissionRecovery01.test.ts server/mediaReliability02.test.ts server/securityAuditRegression.test.ts server/stickerPipeline.test.ts server/tempDirectoryManager.test.ts` | **FAIL:** 53 total; 38 pass; 15 fail. Digest-related tests and Scenario 7 passed in this targeted run. |
| Permission/path diagnostics | `bun x tsx --test --test-concurrency=1 --test-reporter=spec server/mediaPermissionRecovery01.test.ts server/mediaReliability02.test.ts server/tempDirectoryManager.test.ts` | **FAIL:** 19 total; 7 pass; 12 fail, with actual Windows path/mode details listed above. |
| Trust/registry/parser focused tests | `bun x tsx --test --test-concurrency=1 server/firstPairingPluginRegistryTimeout.test.ts server/fix004.test.ts server/securityAuditRegression.test.ts` | **PARTIAL:** the post-fix run passed `fix004` 8/8 and security audit 6/6; Scenario 7 timed out at 5 seconds in that run. A later run of all first-pairing scenarios passed 8/8 (Scenario 7: 1.07 s). |
| Additional ImageMagick regression | `bun x tsx --test --test-concurrency=1 --test-reporter=spec server/masterRemediation.test.ts` | **PASS:** 6/6. The test’s ImageMagick operation succeeded in this run; the two failures above still report `convert` unavailable in their own execution context. |
| TypeScript | `bun run lint` | **PASS** (`tsc --noEmit`). |
| RVO classifier/diagnostics | `bun test server/rvoClassification.test.ts server/rvoDiagnostics.test.ts` | **PASS:** 6/6. |
| RVO service | `bun test server/rvoService.test.ts` | **PASS:** 7/7. |
| RVO compatibility | `bun test server/rvoCompatibility.test.ts` | **PASS:** 4/4. |
| Production build | `bun run build` | **PASS**; Vite emitted its existing large-chunk advisory. |
| Whitespace | `git diff --check` | **PASS** (exit 0). Git printed existing LF-to-CRLF warnings for five plugin files. |

## Plugin working-tree review

Git status lists these five plugin files as modified: `plugins/example-greeter/config.json`, `plugins/store-vip-greeter/README.md`, `plugins/store-vip-greeter/config.json`, `plugins/store-vip-greeter/index.js`, and `plugins/store-vip-greeter/manifest.json`. For each, `git hash-object` equals the index blob hash; `git ls-files --eol` reports LF in both index and worktree. No text diff is present. Git’s `core.autocrlf` warning remains, but no mass normalization or revert was performed.

## Remaining blockers and readiness

- 13 Windows portability failures remain for POSIX paths, executable permission bits, and chmod-based permission simulation. Confirm these on the supported Linux CI environment; do not weaken their security assertions for Windows.
- Two tests require `convert` for Brat text rendering. Install/provision ImageMagick only in the test environment through the supported environment setup, then rerun those tests.
- Scenario 7 is load-sensitive or otherwise unresolved: it timed out once at 5 seconds during a focused run, failed in the full run without retained details, and passed in a later isolated run. Capture its raw failure details on the next failing run before changing timeout or runtime behavior.
- Regenerate and verify the Android server bundle so its embedded trust digest matches source.
- The already passing RVO, TypeScript, compatibility, and build checks remain green; this does not constitute live WhatsApp or Google AI Studio Preview validation.

**Recommendation: NOT READY for Google AI Studio Preview sign-off** until the unresolved Scenario 7 behavior is understood, supported Linux/tool-dependent regressions are checked, and the Android generated bundle is synchronized if it is part of the target preview artifact.

No dependencies, lockfiles, assertions, or regression tests were changed. No commit, push, pull, merge, PR, remote operation, WhatsApp pairing/session, or browser configuration was touched.
