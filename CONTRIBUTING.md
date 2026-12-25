# Contributing to CUYARA Core

Thank you for your interest in **CUYARA Core** (`com.cuyara.core`), **Created and Founded by SURYA ALFARIZKY (`@ITSME.CUYA`)**.

## Proprietary Licensing Notice
CUYARA Core is **proprietary software** governed by the [CUYARA Core Proprietary License (CCPL v1.0)](LICENSE).  
Although repositories may be publicly viewable for transparency and official distribution, public visibility does **not** grant open-source distribution, rebranding, or commercialization rights.

## How You Can Contribute
- **Bug Reports & Security Issues:** Report reproducible bugs via GitHub Issues (without exposing private WhatsApp sessions, tokens, or PINs). For security vulnerabilities, follow [SECURITY.md](SECURITY.md) privately.
- **Documentation & Translation Fixes:** Pull requests fixing typos or clarifying existing documentation are welcome on the official repository.
- **Code Pull Requests (Prior Approval Recommended):** Before investing time in large code changes, open an Issue describing the problem and scope so we can confirm alignment with CUYARA Core architecture and Android isolation guarantees.

## Contributor Rights & Assignment Terms
By submitting a pull request, patch, documentation edit, or suggestion to CUYARA Core:
1. You confirm that your contribution is your original work and does not infringe any third-party intellectual property or introduce incompatible copyleft dependencies without prior disclosure.
2. You grant **SURYA ALFARIZKY (`@ITSME.CUYA`)** an irrevocable, perpetual, worldwide, royalty-free right to use, modify, integrate, build, and distribute your contribution as part of **CUYARA Core** under the CCPL license.
3. Submitting a contribution does **not** grant you ownership over CUYARA Core or permission to distribute modified builds externally.

## Strict Technical Rules for Pull Requests
1. **No Secrets or Sessions:** Never commit `.env`, `*.jks`, `*.keystore`, `keystore.properties`, `data/`, `auth_info_baileys/`, `creds.json`, tokens, or private API keys.
2. **Core vs. Lite Isolation:** Never merge, reuse, or couple `com.cuyara.core` storage, keys, signing, or runtime bridges with `com.cuyara.lite`.
3. **Preserve Security Controls:** Do not weaken fail-closed auth, Owner PIN/Keystore checks, Origin/CSRF validation, RBAC scope enforcement, or SSRF guards.
4. **Verification Gate:** Run and report exact outcomes for:
   ```bash
   bun run lint
   bun run build
   bunx tsx --test --test-concurrency=1 src/core/*.test.ts server/*.test.ts
   ```
   (And run `bun run bundle:android-assets` when modifying `server/`, `src/`, `plugins/`, or `docs/`.)
