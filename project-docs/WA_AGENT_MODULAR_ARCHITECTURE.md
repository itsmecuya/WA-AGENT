# WA-AGENT Modular Plugin Architecture

## Current architecture

WA-AGENT already has one plugin host in `server/openPluginHost.ts`. This foundation extends that host; it does not add a second registry or WhatsApp connection.

| Area | Existing implementation | Responsibility |
| --- | --- | --- |
| Discovery and registry | `OpenPluginHost.initializeAllInternal` | Discovers built-in, directory, and legacy single-file plugins; registers metadata and resolves dependency order. |
| Manifest contract | `server/pluginManifest.ts` and `discoverExternalPluginManifest` | Validates opted-in manifest v1 before activation; old manifests retain legacy parsing. |
| Trust and provenance | `server/pluginTrust.ts`, `server/pluginStore.ts` | Computes package digests and applies catalog/Owner trust decisions. A manifest's claimed source is not proof of trust. |
| Lifecycle and failure isolation | `OpenPluginHost.activateExternalPlugin`, `isolatePluginLoadFailure`, `disposePluginResources` | Checks compatibility, dependencies, safe entry paths, source policy, and trust; isolates failed plugins and disposes registered resources. |
| Plugin API boundary | `OpenPluginHost.buildPluginSandboxApi` | Exposes approved host operations through permission-checked API methods. This is an application boundary, not OS or V8 isolation. |
| Runtime integration | `server/whatsappRuntime.ts` | Connects the existing WhatsApp runtime and plugin registry callbacks; plugins do not create another session. |
| Persistent state | Plugin registry overrides and per-plugin storage in `OpenPluginHost` | Preserves enablement/configuration and separates plugin storage by ID. |

## Lifecycle as implemented

Discovery and validation are internal steps, not persisted statuses. The public runtime status model is `ACTIVE`, `DISABLED`, `ERROR`, and `INCOMPATIBLE`. A v1 manifest validation failure is retained as `ERROR`, disabled, and never reaches source loading. Dependencies are registered before activation and checked for presence, status, and enablement. Runtime errors are isolated to the affected plugin. Existing trust and Owner approval gates remain in force.

Manifest `activation` is the install-time default only. A persisted Owner enable/disable override takes precedence. Activation and trust are separate: `activation: enabled` does not approve or trust code. The starter template defaults to `disabled` so a newly copied candidate requires an explicit Owner decision before it starts.

## Service contracts and limits

The plugin sandbox API currently exposes the host operations implemented in `buildPluginSandboxApi`, including command registration, logging, plugin storage, event hooks, and permission-gated message sending. These methods route through existing runtime callbacks. A complete typed contract for archive, group management, media, notifications, scheduler, AI, settings, and network services is not implemented. Plugins must not import runtime internals or open a separate WhatsApp connection.

The JavaScript loader and source checks do not provide a security sandbox. Treat third-party code as untrusted, review it, and require the existing explicit trust decision. No automatic package installation is part of plugin adoption.

## Adoption direction

Use the v1 manifest for new plugins and keep legacy manifests working during migration. Start with a small, local command-only plugin based on `plugins/_template-plugin`, with no external dependencies and the minimum permissions. Run its manifest and host tests, inspect its digest/trust decision, then request Owner approval through the existing flow. Do not bulk-import SC Bot or repository plugins.

