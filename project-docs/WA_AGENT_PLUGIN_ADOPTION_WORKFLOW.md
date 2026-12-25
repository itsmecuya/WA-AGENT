# WA-AGENT Plugin Adoption Workflow

Use this checklist for one plugin at a time. Nothing in this workflow downloads or installs a plugin automatically.

1. **Discover source:** record the exact repository/release and candidate version.
2. **Verify provenance:** inspect publisher, tags/releases, source history, and available checksums/signatures. Treat manifest claims and public hosting as unverified until checked.
3. **Review license:** confirm the license permits the intended local use and modification; record attribution obligations.
4. **Review security:** inspect all entry and helper files, lifecycle hooks, network/process/file access, generated code, and sensitive data paths. JavaScript loader isolation is not a security boundary.
5. **Review dependencies:** identify runtime/dev dependencies and license/security posture. Do not auto-install plugin dependencies or change WA-AGENT's global dependency graph.
6. **Map API and permissions:** map each operation to the existing host API and request only the exact permissions needed. Do not reach into runtime internals or open a second WhatsApp session.
7. **Adapt in isolation:** put the plugin in its own directory with a v1 manifest, safe relative entry, provenance claims, and a disabled activation default for a new external candidate.
8. **Test the module:** validate the manifest, dependency behavior, lifecycle cleanup, command/event behavior, and failure isolation with safe fixtures.
9. **Test integration:** run focused plugin tests and required regression checks. Keep archive/session/browser state out of fixtures.
10. **Review digest and approve:** inspect the host-computed digest and trust classification. Obtain the existing explicit Owner approval before activation of untrusted code.
11. **Monitor and rollback:** use registry status/history and disable the plugin through the host if behavior fails. Preserve its data until a separately authorized retention decision.

For the first pilot, use a local command-only plugin based on `plugins/_template-plugin`; do not adopt SC Bot plugins in bulk. The template itself still requests storage and logging permissions for its example behavior, so a pilot should reduce permissions if it does not use those capabilities.

