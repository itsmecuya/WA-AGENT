# Security Summary

Targeted security audit and hardening of the Native Quick Reply (`#testbutton`) configuration activation endpoints, hot-reload persistence, WhatsApp owner command controls, and Remote/LAN RBAC integration.

## Reviewed Files

- `/server/configManager.ts`
- `/server/multiBotManager.ts`
- `/server/apiController.ts`
- `/server/commandHandler.ts`
- `/server/whatsappRuntime.ts`
- `/server/messageMonitor.ts`
- `/server/nativeQuickReplyTest.ts`
- `/server/userAuthManager.ts`
- `/server.ts`
- `/server/types.ts`
- `/server/nativeQuickReplyConfig.test.ts`

## Issues Resolved

| Risk Area | File(s) & Function(s) | Fix Applied |
| :--- | :--- | :--- |
| Arbitrary keys & non-boolean flag types accepted on config update APIs; mass assignment & prototype-key injection into `global-config.json` | `/server/configManager.ts` (`validateConfigPatchInput`, `ALLOWED_BOT_CONFIG_KEYS`, `STRICT_BOOLEAN_CONFIG_KEYS`), `/server/multiBotManager.ts` (`updateGlobalConfig`, `loadGlobalConfig`), `/server/apiController.ts` (`PUT /bots/:botId/config`, `PUT /bot/config`, `PUT /bots/global-config`) | Enforced strict key allowlisting against `AutoReadStoryConfig`, prototype-pollution key rejection (`__proto__`, `constructor`, `prototype`), server-side strict boolean/enum/array type validation returning `400`, and separate wrapper validation on `PUT /bots/global-config`. |
| LAN & Remote `OPERATOR` tokens blocked from `PUT /bots/:botId/config` could still mutate config via `PUT /bot/config` | `/server/apiController.ts` (`adminOnlyMutation`, `remoteAdminOnlyMutation`) | Added `req.path === '/bot/config'` to both LAN `OPERATOR` and Remote `OPERATOR` restricted mutation sets (`403`). |
| Bot-scoped `ADMIN_LAN` / `REMOTE_ADMIN` tokens could invoke `PUT /bots/global-config` (`applyToExistingBots=true`) across all bots | `/server/apiController.ts` (`PUT /bots/global-config`) | Blocked requests carrying `req.lanDashboardToken?.botId` or `req.remoteDevice?.botId` with `403 BotAccessDeniedError`. |
| Explicit nonexistent `botId` (`:botId`, `?botId=`, `x-bot-id`) silently fell back to the `default` runtime when multi-user `req.authUser` was absent | `/server/apiController.ts` (`resolveRuntime`, `resolveExplicitBotRuntime`, `/bots/:botId/config*`, `/bot/config*`) | Checked `manager.hasRuntime(botId)` (and `single.getBotId()` in single-runtime mode) and returned `404` instead of falling back to `default`. |
| Disk hot-reload accepted valid non-object JSON (`[]`, `null`), risked TOCTOU/missed same-size renames, and preserved in-memory `true` when disk JSON contained invalid string boolean types | `/server/configManager.ts` (`loadFromDisk`, `syncFromDiskIfChanged`, `reloadFromDisk`, `readConfigFileAtomic`, `writeToDisk`) | Added single-fd `openSync`/`fstatSync`/`readFileSync` reads with `ino` tracking, fsync+temp cleanup atomic writes, object-root checks, and fail-closed sanitization relative to `DEFAULT_SERVER_CONFIG`. |
| Non-owner WhatsApp callers in `PUBLIC` mode received internal flag/diagnostic hints and admin API syntax when `#testbutton` was disabled | `/server/commandHandler.ts` (`#testbutton` disabled branch) | Returned a minimal owner-disabled notice for `WHATSAPP && !isOwner`, restricting diagnostic/activation details to authenticated owners and dashboard callers. |

## Safeguards Verified

| Control | Evidence / Mechanism |
| :--- | :--- |
| Mandatory authentication & Owner lock | `apiController.ts` rejects anonymous requests with `401` when `userAuth.isAuthEnforced()` is true, `401 OWNER_LOCKED` when Owner PIN is configured, and enforces Local RPC, LAN, and Remote tokens (`401`). |
| Bot ownership & scoping | `assertLanBotScope()` and `MultiBotManager.assertBotOwnership()` block cross-bot reads/writes across `:botId`, `?botId=`, and `x-bot-id` headers (`403`), and WebSocket upgrades in `server.ts` validate origin, auth tokens, and `botId` scope. |
| Secret & path non-disclosure | `GET /bot/config`, `GET /bots/:botId/config`, `GET /bot/config/diagnostics`, and `GET /bots/:botId/config/diagnostics` never emit AI keys, PINs, auth/LAN/remote tokens, pairing codes, or host storage directories (`configFileLabel` only includes parent directory basename + `config.json`). |
| WhatsApp sender identity | `resolveMessageAccessContext` (`/server/whatsappRuntime.ts`) and `resolveKeyIdentity` (`/server/messageMonitor.ts`) verify `msg.key` PN/LID mappings against `sock.user.id` / `sock.user.lid`; `OWNER_ONLY_COMMANDS` blocks non-owners from `#set testbutton on/off` and `#testbutton diag/status`. |
| Default configuration invariance | `DEFAULT_SERVER_CONFIG` retains `nativeQuickReplyTestEnabled: false` and `nativeInteractiveEnabled: false`; toggling `nativeQuickReplyTestEnabled` never enables `nativeInteractiveEnabled`. |

## PoC Verification

All findings were verified with automated HTTP, hot-reload, RBAC, and WhatsApp command regression tests in `/server/nativeQuickReplyConfig.test.ts` (`Regression 5`, `Regression 6`, `Regression 7`):

1. **Mass Assignment & Strict Type Validation**:
   - Requests sending `{ unknownKey: true }`, `{ isAdmin: true }`, `{"__proto__":{"polluted":true}}`, or non-boolean flag values (`"true"`, `1`, `null`) to `PUT /api/bot/config`, `PUT /api/bots/:botId/config`, or `PUT /api/bots/global-config` returned `400`, and `global-config.json` remained free of injected keys.
2. **RBAC & Cross-Bot Isolation**:
   - Anonymous requests returned `401`; missing Owner PIN tokens returned `401 OWNER_LOCKED`; cross-user/cross-bot requests returned `403`; nonexistent `botId` returned `404` without touching `default`; LAN and Remote `OPERATOR` tokens returned `403` on `PUT /api/bot/config` and `PUT /api/bots/:botId/config`; bot-scoped `ADMIN_LAN` and `REMOTE_ADMIN` tokens returned `403` on cross-bot endpoints and `PUT /api/bots/global-config`.
3. **Fail-Closed Hot-Reload**:
   - Malformed JSON, `[]`, and `null` failed closed (`syncFromDiskIfChanged() === false`); string `"true"` values for `nativeQuickReplyTestEnabled` / `nativeInteractiveEnabled` on disk failed closed to `false`; newer disk config survived partial `update()` calls.
4. **WhatsApp Owner Command Enforcement**:
   - Non-owner messages (including spoofed `pushName` headers) could not mutate flags via `#set testbutton on/off`, could not run `#testbutton diag/status`, and received no internal flags, admin commands, or API paths when `#testbutton` was disabled in `PUBLIC` mode.
