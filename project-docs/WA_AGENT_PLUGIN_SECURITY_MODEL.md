# WA-AGENT Plugin Security Model

## Trust boundary

Plugin source is third-party code unless it is built in or matches an established verified catalog/trust decision. Public repository presence and manifest provenance strings do not establish trust. `server/pluginTrust.ts` computes digests; `server/pluginStore.ts` holds the official catalog integrity data; the existing Owner approval path remains explicit.

The host performs manifest checks, dependency checks, safe entry resolution, source-policy checks, digest/trust evaluation, and permission checks. Trust is evaluated before plugin source parsing/execution. Manifest v1 validation runs earlier and fails closed. Plugin startup failures are isolated and registered resources are disposed.

## Permissions

Permissions are declared in the manifest and checked at the host API that performs the operation. They are not transitive: declaring one permission does not imply another. Keep requests minimal. Legacy permission names remain accepted for compatibility; this phase does not rename them. The host's actual permission check is authoritative, so a manifest string alone cannot enable a capability.

## Runtime limitations

The plugin source loader/VM and JavaScript checks are not an OS process boundary or a hardened V8 sandbox. Do not run unreviewed third-party code under the assumption that module isolation contains it. There is no automatic package installation. Plugins should avoid global dependency changes and use host APIs rather than importing WA-AGENT internals.

## Data handling

Plugins receive only data passed to their host callbacks or APIs. Do not log message text, media, credentials, tokens, or session state. The current foundation does not implement a separate comprehensive audit ledger for every permission decision, nor a signed provenance/import history. Those remain gaps; the host package digest and existing registry history are not equivalent to a full provenance chain.

View Once and other WhatsApp access restrictions remain unchanged. The plugin API must not reconstruct missing keys, bypass sender restrictions, or retrieve restricted media. The plugin host reuses the existing WhatsApp runtime and must not create a second connection.

