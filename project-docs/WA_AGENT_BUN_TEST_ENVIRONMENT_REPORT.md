# WA-AGENT Bun Test Environment Report

**Status: PARTIAL — TEST FAILURES**

## Dependency environment

- Bun: **1.4.5**, verified with the repository’s user-profile executable (`%USERPROFILE%\\.bun\\bin\\bun.exe`). The executable was not on this PowerShell process’s PATH; no tool was installed or downloaded.
- `bun install` completed successfully and generated the 126,760-byte `bun.lock` from the current manifest. Bun reported 405 packages installed. The manifest was not changed by installation; its `packageManager: bun@1.4.5` entry predates this run.
- `bun install --frozen-lockfile` passed: 417 installs checked across 518 packages, no changes.
- `.gitignore` explicitly permits `bun.lock` (`!bun.lock`). No other lockfile was used.
- Bun reported newer available versions but no security advisory in the install output. No audit command was run.
- Bun blocked two lifecycle scripts. `bun pm untrusted` identified `@whiskeysockets/baileys@7.0.2` preinstall (`node ./engine-requirements.js`) and `protobufjs@7.6.6` postinstall (`node scripts/postinstall`). They remain blocked; no trust exception was added. Any behavior that depends on those scripts remains unverified.

## Checks and tests

| Check | Command | Result |
| --- | --- | --- |
| Bun version | `& $bunExe --version` | PASS — `1.4.5` |
| Dependency bootstrap | `& $bunExe install` | PASS — lockfile generated |
| Frozen lockfile | `& $bunExe install --frozen-lockfile` | PASS — 417 installs checked, 518 packages |
| TypeScript | `& $bunExe run lint` (`tsc --noEmit`) | PASS after a type-safe optional timestamp guard in `server/messageMonitor.ts` |
| Classifier and diagnostics | `& $bunExe test server/rvoClassification.test.ts server/rvoDiagnostics.test.ts` | PASS — 6 passed, 0 failed |
| RVO service | `& $bunExe test server/rvoService.test.ts` | PASS — 7 passed, 0 failed |
| RVO compatibility | `& $bunExe test server/rvoCompatibility.test.ts` | PASS — 4 passed, 0 failed |
| Full unit/regression suite | `& $bunExe x tsx --test --test-concurrency=1 src/core/*.test.ts server/*.test.ts` | FAIL — 501 total, 482 passed, 19 failed, 0 skipped |
| Production build | `& $bunExe run build` (`vite build`) | PASS; Vite reports a >500 kB chunk warning |
| Diff whitespace | `git diff --check` | PASS (exit 0) |

The TypeScript command first exposed optional `cachedAtMs`/fallback timestamp narrowing errors in cache lookup. The existing cache timestamp fallback is now guarded with a `typeof` check in `server/messageMonitor.ts`; lint and focused RVO tests were rerun successfully. No tests were weakened.

## Regression failures

The 19 failures fall into these groups:

- **Windows/POSIX assumptions:** Android wrapper executable-bit assertion, POSIX permission-mode/denied-write assertions, and Unix `/tmp` path expectations. Windows PowerShell does not provide the POSIX mode/path behavior those tests assert.
- **External tool absent:** sticker/ImageMagick tests fail because the `convert` binary is unavailable. It was not installed as part of this task.
- **Unresolved assertions:** the slow plugin-registry test expected `READY` but observed `DEGRADED`; `fix004.test.ts` failed its case-6 assertion; and the example-greeter security regression test found a plugin hash mismatch (expected `52b7…`, actual `a007…`). These were not changed or treated as environment-only without proof.

No blanket rerun of the full suite was done after the timestamp guard because the remaining focused suites and type check passed, and the full failures are in the categories above. The full suite result is therefore the actual recorded run, not a post-fix full-suite claim.

## Changes and safety

- New: `bun.lock` and this report.
- Source adjustment: `server/messageMonitor.ts` optional cache timestamp guard, which keeps the existing timestamp fallback behavior and resolves the TypeScript error.
- The workspace already had prior Phase changes before this task. `git status` also lists five plugin files as modified; their `git diff` shows no text hunks, while Git reports LF/CRLF conversion warnings. They were not intentionally edited during this dependency/test task and were left untouched. No existing changes were reverted.
- No RVO feature behavior, View Once boundary, browser setting, WhatsApp session, archive, credential, or remote Git state was intentionally changed or accessed. No live WhatsApp/runtime validation was performed.

## Readiness

Dependencies are reproducible with Bun 1.4.5 and the frozen lockfile check passes. Focused RVO tests, TypeScript, and build pass. The project is **not yet ready to call Preview-validated** because 19 regression tests fail on this Windows run, including unresolved assertions. Next, run the same frozen install and test commands in the project’s supported Linux CI environment (with its expected ImageMagick/tooling), then resolve or explicitly classify the remaining assertion failures before Google AI Studio Preview.

No commit, push, pull, merge, PR, branch change, or remote operation was performed.
