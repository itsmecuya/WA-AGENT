# WA-AGENT Bun Migration Readiness

**Status: BLOCKED — BUN NOT AVAILABLE**

## Decision and evidence

Bun `1.4.5` is the official WA-AGENT package manager. Both `.github/workflows/ci-build.yml` and `.github/workflows/release-build.yml` pin `bun-version: '1.4.5'` and run `bun install --frozen-lockfile`. `package.json` now declares `"packageManager": "bun@1.4.5"`.

The Windows environment check (`Get-Command bun`) returned `BUN_NOT_FOUND`; no Bun version could be verified. No supported lockfile (`bun.lock`, `bun.lockb`, `package-lock.json`, `npm-shrinkwrap.json`, `pnpm-lock.yaml`, or `yarn.lock`) exists at the WA-AGENT root. Lockfile creation and dependency installation were not attempted.

## Files changed

- `package.json` — declared Bun `1.4.5` as the package manager; dependency versions and scripts were not changed.
- `README.md` — switched setup and script examples to Bun; documents the first lockfile bootstrap and frozen installs afterward.
- `CONTRIBUTING.md` — switched contributor verification commands to Bun.
- `project-docs/WA_AGENT_DEPENDENCY_READINESS.md` — updated the prior dependency assessment to reflect the now-confirmed manager and outstanding lockfile.
- `project-docs/WA_AGENT_RELEASE_READINESS_REPORT.md` — corrected the package-manager row that still stated npm was standardized.
- `project-docs/WA_AGENT_BUN_MIGRATION_READINESS.md` — this report.

No source code, RVO behavior, CI workflow, dependency version, or lockfile was changed. Existing unrelated Phase 4–8 changes in the worktree were not altered by this task.

## Checks performed

- **PASS:** Parsed `package.json` with Node and verified `packageManager` equals `bun@1.4.5`.
- **PASS:** Inspected both CI workflows; each has exactly one Bun version declaration (`1.4.5`) and a `bun install --frozen-lockfile` step. Workflows were not modified.
- **PASS — 6/6:** `node --experimental-strip-types --test server/rvoClassification.test.ts server/rvoDiagnostics.test.ts`.
- **PASS — syntax only:** `node --experimental-strip-types --check server/rvoClassification.ts`.
- **PASS — syntax only:** `node --experimental-strip-types --check server/rvoClassification.test.ts`.
- **PASS — syntax only:** `node --experimental-strip-types --check server/rvoService.ts`.
- **PASS — syntax only:** `node --experimental-strip-types --check server/whatsappRuntime.ts`.
- **PASS:** `git diff --check`.
- **BLOCKED / NOT RUN:** Bun version verification, lockfile generation, dependency installation, TypeScript check, RVO service tests, and regression tests. Bun and installed project dependencies are unavailable; no dependency command was run.

The passing tests use Node's built-in test runner and the production classifier/diagnostic modules; they do not establish that dependency-backed tests pass.

## Lockfile and dependency plan

Install Bun `1.4.5` through the official Windows instructions at [bun.sh/docs/installation](https://bun.sh/docs/installation), then verify in a new PowerShell session with:

```powershell
bun --version
```

Proceed only if the output is exactly `1.4.5`. The first authorized lockfile bootstrap command is:

```powershell
bun install
```

Expected result: Bun creates the authoritative root `bun.lock` from the current `package.json` dependency ranges. Review that file and its resolved versions; this initial command is not frozen and may resolve versions allowed by existing ranges. No manifest dependency versions should be changed as part of that review. Do not maintain a competing npm or other manager lockfile.

After `bun.lock` has been reviewed and retained, use the reproducible install command already configured in CI:

```powershell
bun install --frozen-lockfile
```

Then run the dependency-backed checks, including:

```powershell
bun run lint
bun run build
bunx tsx --test --test-concurrency=1 src/core/*.test.ts server/*.test.ts
node --experimental-strip-types --test server/rvoService.test.ts server/rvoCompatibility.test.ts
```

Record exact results; do not claim TypeScript, RVO service, or regression readiness before these commands actually run.

## Remaining blockers and Preview next step

The immediate blocker is Bun `1.4.5` not being available locally. Once installed and version-verified by the user, generate and review `bun.lock`, then install from it with `bun install --frozen-lockfile`. Run the TypeScript, focused RVO service, and CI regression checks before moving to Google AI Studio Preview. Preview validation remains separate from local unit and regression tests; this report makes no runtime or Preview success claim.

No dependency installation, commit, push, pull, merge, or remote GitHub operation was performed.
