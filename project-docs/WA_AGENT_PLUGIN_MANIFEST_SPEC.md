# WA-AGENT Plugin Manifest v1

New directory plugins may opt into strict validation by setting `manifestVersion` to `1`. The host validates this contract before loading plugin source. Manifests without that field continue through the existing legacy compatibility path.

```json
{
  "manifestVersion": 1,
  "id": "example-plugin",
  "name": "Example Plugin",
  "description": "Short purpose statement.",
  "version": "1.0.0",
  "waAgentApiVersion": "1.0.0",
  "provenance": {
    "source": "local-template",
    "publisher": "WA-AGENT",
    "sourceVersion": "1.0.0"
  },
  "category": "CUSTOM",
  "dependencies": [],
  "permissions": ["commands:register"],
  "entry": "index.js",
  "activation": "disabled"
}
```

## Fields and checks

- `manifestVersion`: must be integer `1`.
- `id`: lowercase letters, digits, `-`, and `_`; must be unique in the registry.
- `name`, `description`, `category`, and `entry`: non-empty strings.
- `version` and `waAgentApiVersion`: `major.minor.patch` with an optional prerelease suffix. API compatibility currently requires the same major as the host. This is not a range resolver.
- `provenance`: non-empty `source`, `publisher`, and `sourceVersion`. These are claims supplied by the manifest, not cryptographic verification. The host separately computes a package digest and applies its trust store.
- `dependencies`: array of unique valid plugin IDs. The current host checks presence, state, and activation; dependency version ranges and conflict resolution are not implemented.
- `permissions`: array of unique non-empty permission strings. Effective access is still enforced by exact host permission checks; an unknown string does not grant a host capability.
- `entry`: a relative entry path resolved by the host's safe-subpath check.
- `activation`: `enabled` or `disabled`, used as the default when no persisted Owner override exists. It does not grant trust.

Unknown optional fields remain available to existing host features such as `commands`, `configSchema`, `icon`, and `requiresRestart`. Validation errors set plugin status `ERROR`, set `enabled` false, and prevent entry loading. Validation has no external schema dependency.

