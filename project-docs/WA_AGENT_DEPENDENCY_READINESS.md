# WA-AGENT Dependency Readiness

**Status: BLOCKED — BUN NOT AVAILABLE**

## Package manager and lockfile evidence

- `package.json` now declares `"packageManager": "bun@1.4.5"`; it has no `engines` declaration. Scripts include `lint: tsc --noEmit`; there is no test script. It declares `pino`, `@whiskeysockets/baileys`, `typescript`, and `tsx` among other dependencies.
- README and CONTRIBUTING now identify Bun 1.4.5 and use Bun commands. The release-readiness package-manager row now records the Bun decision and pending lockfile.
- Both `.github/workflows/ci-build.yml` and `.github/workflows/release-build.yml` instead install Bun `1.4.5` and run `bun install --frozen-lockfile`.
- `.gitignore` explicitly allows `bun.lock` (`!bun.lock`), but there is no `bun.lock` in the working tree or at `HEAD`. Local `git log --all -- bun.lock` returned no history. The manifest/lock history inspection found no tracked lockfile history.
- None of `package-lock.json`, `npm-shrinkwrap.json`, `pnpm-lock.yaml`, `yarn.lock`, `bun.lock`, or `bun.lockb` exists. No lockfile can be used for a frozen install.
- Node `v22.24.0` and npm `10.9.9` are available. Bun and local `tsc` are not available. There is no `node_modules` directory.

The package-manager decision is now established by both CI workflows: Bun 1.4.5. The repository still does **not** have a reproducible dependency install until the authoritative `bun.lock` is generated and reviewed. No dependency install or lockfile generation was attempted.

## Dependency blockers

- `pino` is declared as a runtime dependency but is missing. The focused RVO service test fails during import from `server/messageMonitor.ts` with `ERR_MODULE_NOT_FOUND: Cannot find package 'pino'`.
- `server/rvoService.ts` also imports `@whiskeysockets/baileys` at runtime. Since the entire `node_modules` tree is absent, pino is the first observed blocker, not proof that it is the only missing package in the service import graph.
- `typescript` is a declared dev dependency but is missing; `npm run lint` fails because `tsc` is not recognized.
- `tsx` is a declared dev dependency and is used by both CI workflows to run the full test suite. It is absent locally. The dependency-free Phase 8 tests can run using Node’s built-in test runner and type stripping.
- RVO classifier/diagnostic tests do not require external packages. The broader RVO service/cache and full regression tests do.

## Checks run

- **PASS — 6/6:** `node --experimental-strip-types --test server/rvoClassification.test.ts server/rvoDiagnostics.test.ts`
- **PASS — syntax only:** `node --experimental-strip-types --check server/rvoClassification.ts`
- **PASS — syntax only:** `node --experimental-strip-types --check server/rvoClassification.test.ts`
- **PASS — syntax only:** `node --experimental-strip-types --check server/rvoService.ts`
- **PASS — syntax only:** `node --experimental-strip-types --check server/whatsappRuntime.ts`
- **PASS:** `git diff --check`
- **BLOCKED:** `npm run lint` — `tsc --noEmit` cannot start because `tsc` is not installed.
- **BLOCKED before assertions:** `node --experimental-strip-types --test server/rvoService.test.ts server/rvoCompatibility.test.ts` — both files fail at module load with `ERR_MODULE_NOT_FOUND` for `pino` via `server/messageMonitor.ts`; no test assertions ran.
- **NOT RUN:** broader regression suite; dependency installation; Bun frozen-lockfile install; Preview/runtime/live WhatsApp validation.

Workspace status was inspected with `git status --short --branch`; `git diff --check` is clean. Existing Phase 4–8 local modifications remain, and this report is the only file added by this dependency-readiness investigation. No source, manifest, lockfile, CI workflow, or configuration was changed. No Dino_MD_V2, credentials, session, archive, browser profile, terminal, or running process was accessed or changed.

## Safest reproducible path

1. Bun 1.4.5 is the confirmed package manager because both CI workflows pin it and use a frozen install. The local environment does not have Bun, and no lockfile exists.
2. With Bun 1.4.5 available, generate the first authoritative lockfile using `bun install`, review `bun.lock`, and confirm dependency versions were resolved from the existing manifest. Keep the CI `bun install --frozen-lockfile` commands unchanged.
3. After reviewing the lockfile, install reproducibly with `bun install --frozen-lockfile`, then run `bun run lint`, focused RVO service/compatibility tests, and the CI test command `bunx tsx --test --test-concurrency=1 src/core/*.test.ts server/*.test.ts`. Record actual results.
4. After the dependency-backed checks pass, proceed to the authorized Google AI Studio Preview workflow. Treat Preview/runtime validation separately from unit and regression results; do not reset or re-pair WhatsApp to make Preview available.

The Bun package-manager decision is now confirmed and the manifest/docs are aligned. Lockfile generation and dependency installation remain blocked until Bun 1.4.5 is available. No commit, push, or remote GitHub operation was performed.
