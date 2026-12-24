import type {
  AccessControlRule,
  AccessRole,
  AccountConfig,
  V2PluginDeclaration,
} from './types';

export interface RawBaileysMessageStub {
  key: {
    id: string;
    remoteJid: string;
    fromMe?: boolean;
  };
  pushName?: string;
  text?: string;
}

export interface ResolvedCommandAlias {
  alias: string;
  targetCommand: string;
  rewrittenText: string;
}

export interface DispatchOutcome {
  dispatched: boolean;
  blockedAsDuplicate: boolean;
  blockedAsCompetingHostPath: boolean;
  blockedBySelfMode: boolean;
  blockedByMaintenance: boolean;
  maintenanceReply?: string;
  blockedByFilter: boolean;
  blockedByCooldown: boolean;
  isPendingV2Source: boolean;
  resolvedAlias?: ResolvedCommandAlias | null;
  preservedMetadata: {
    accessLevel: AccessRole;
    isOwner: boolean;
    isPartner: boolean;
  };
  reason: string;
}

export function resolveCommandAlias(
  rawText: string | undefined,
  accountConfig?: AccountConfig
): ResolvedCommandAlias | null {
  if (!rawText || !accountConfig || !Array.isArray(accountConfig.commandAliases)) {
    return null;
  }
  const trimmed = rawText.trim();
  if (!trimmed) return null;
  const prefix = accountConfig.prefix || '.';
  if (!trimmed.toLowerCase().startsWith(prefix.toLowerCase())) {
    return null;
  }
  const withoutPrefix = trimmed.slice(prefix.length).trimStart();
  const spaceIdx = withoutPrefix.search(/\s/);
  const head = (spaceIdx === -1 ? withoutPrefix : withoutPrefix.slice(0, spaceIdx)).trim();
  const tail = spaceIdx === -1 ? '' : withoutPrefix.slice(spaceIdx);
  if (!head) return null;

  const matched = accountConfig.commandAliases.find(
    (item) => item.enabled && item.alias.trim().toLowerCase() === head.toLowerCase()
  );
  if (!matched) return null;

  const targetClean = matched.targetCommand.trim().replace(/^[^\w]+/, '');
  const targetToken = (targetClean || matched.targetCommand.trim()).toLowerCase();
  return {
    alias: matched.alias.trim(),
    targetCommand: targetToken,
    rewrittenText: `${prefix}${targetToken}${tail}`,
  };
}

export class V2BoundaryEngine {
  readonly isPendingV2Source: boolean;
  private readonly dispatchedKeysByAccount = new Map<string, Set<string>>();
  private readonly authoritativeSocketIds = new Map<string, string>();
  private readonly lastDispatchBySender = new Map<string, number>();

  constructor(options: { v2SourceAvailable?: boolean } = {}) {
    this.isPendingV2Source = !options.v2SourceAvailable;
  }

  registerAuthoritativeSocket(accountId: string, socketId: string): boolean {
    if (this.authoritativeSocketIds.has(accountId)) {
      return false; // Prevent second socket on same account
    }
    this.authoritativeSocketIds.set(accountId, socketId);
    return true;
  }

  releaseAccountSocket(accountId: string): void {
    this.authoritativeSocketIds.delete(accountId);
    this.dispatchedKeysByAccount.delete(accountId);
    for (const key of this.lastDispatchBySender.keys()) {
      if (key.startsWith(`${accountId}::`)) {
        this.lastDispatchBySender.delete(key);
      }
    }
  }

  hasAuthoritativeSocket(accountId: string): boolean {
    return this.authoritativeSocketIds.has(accountId);
  }

  resolveSenderAccess(
    senderJid: string,
    rules: AccessControlRule[]
  ): { accessLevel: AccessRole; isOwner: boolean; isPartner: boolean } {
    const matched = rules.find((r) => r.jid === senderJid);
    if (!matched) {
      return { accessLevel: 'USER', isOwner: false, isPartner: false };
    }
    return {
      accessLevel: matched.accessLevel,
      isOwner: matched.accessLevel === 'OWNER' || matched.isOwner,
      isPartner: matched.accessLevel === 'PARTNER' || matched.isPartner,
    };
  }

  deliverRawBaileysMessage(params: {
    accountId: string;
    rawMessage: RawBaileysMessageStub;
    accessRules: AccessControlRule[];
    fromHostJsLoader?: boolean;
    accountConfig?: AccountConfig;
    nowMs?: number;
  }): DispatchOutcome {
    const {
      accountId,
      rawMessage,
      accessRules,
      fromHostJsLoader = false,
      accountConfig,
      nowMs = Date.now(),
    } = params;
    const remoteJid = rawMessage.key.remoteJid.trim();
    const access = this.resolveSenderAccess(remoteJid, accessRules);
    const resolvedAlias = resolveCommandAlias(rawMessage.text, accountConfig);

    if (fromHostJsLoader) {
      return {
        dispatched: false,
        blockedAsDuplicate: false,
        blockedAsCompetingHostPath: true,
        blockedBySelfMode: false,
        blockedByMaintenance: false,
        blockedByFilter: false,
        blockedByCooldown: false,
        isPendingV2Source: this.isPendingV2Source,
        resolvedAlias,
        preservedMetadata: access,
        reason: 'Blocked competing dispatch from plugins/utama/lib/host.js.',
      };
    }

    let seen = this.dispatchedKeysByAccount.get(accountId);
    if (!seen) {
      seen = new Set<string>();
      this.dispatchedKeysByAccount.set(accountId, seen);
    }

    if (seen.has(rawMessage.key.id)) {
      return {
        dispatched: false,
        blockedAsDuplicate: true,
        blockedAsCompetingHostPath: false,
        blockedBySelfMode: false,
        blockedByMaintenance: false,
        blockedByFilter: false,
        blockedByCooldown: false,
        isPendingV2Source: this.isPendingV2Source,
        resolvedAlias,
        preservedMetadata: access,
        reason: `Duplicate dispatch prevented for message ${rawMessage.key.id} on ${accountId}.`,
      };
    }

    if (accountConfig) {
      if (accountConfig.maintenanceMode && !access.isOwner && !rawMessage.key.fromMe) {
        return {
          dispatched: false,
          blockedAsDuplicate: false,
          blockedAsCompetingHostPath: false,
          blockedBySelfMode: false,
          blockedByMaintenance: true,
          maintenanceReply: accountConfig.maintenanceMessage,
          blockedByFilter: false,
          blockedByCooldown: false,
          isPendingV2Source: this.isPendingV2Source,
          resolvedAlias,
          preservedMetadata: access,
          reason: `Blocked by Maintenance Mode on ${accountId}: ${remoteJid} is not OWNER (auto-reply: "${accountConfig.maintenanceMessage}").`,
        };
      }

      if (accountConfig.selfMode && !access.isOwner && !rawMessage.key.fromMe) {
        return {
          dispatched: false,
          blockedAsDuplicate: false,
          blockedAsCompetingHostPath: false,
          blockedBySelfMode: true,
          blockedByMaintenance: false,
          blockedByFilter: false,
          blockedByCooldown: false,
          isPendingV2Source: this.isPendingV2Source,
          resolvedAlias,
          preservedMetadata: access,
          reason: `Blocked by Self-Only mode: ${remoteJid} is not OWNER on ${accountId}.`,
        };
      }

      if (accountConfig.chatFilterMode === 'WHITELIST') {
        const allowed = accountConfig.allowedJids.some((j) => j.trim() === remoteJid);
        if (!allowed) {
          return {
            dispatched: false,
            blockedAsDuplicate: false,
            blockedAsCompetingHostPath: false,
            blockedBySelfMode: false,
            blockedByMaintenance: false,
            blockedByFilter: true,
            blockedByCooldown: false,
            isPendingV2Source: this.isPendingV2Source,
            resolvedAlias,
            preservedMetadata: access,
            reason: `Blocked by Chat Whitelist filter: ${remoteJid} is not in allowedJids.`,
          };
        }
      } else if (accountConfig.chatFilterMode === 'BLACKLIST') {
        const blocked = accountConfig.blockedJids.some((j) => j.trim() === remoteJid);
        if (blocked) {
          return {
            dispatched: false,
            blockedAsDuplicate: false,
            blockedAsCompetingHostPath: false,
            blockedBySelfMode: false,
            blockedByMaintenance: false,
            blockedByFilter: true,
            blockedByCooldown: false,
            isPendingV2Source: this.isPendingV2Source,
            resolvedAlias,
            preservedMetadata: access,
            reason: `Blocked by Chat Blacklist filter: ${remoteJid} is listed in blockedJids.`,
          };
        }
      }

      if (accountConfig.cooldownSeconds > 0 && !rawMessage.key.fromMe) {
        const cooldownKey = `${accountId}::${remoteJid}`;
        const lastTs = this.lastDispatchBySender.get(cooldownKey);
        const cooldownMs = accountConfig.cooldownSeconds * 1000;
        if (lastTs !== undefined && nowMs - lastTs < cooldownMs) {
          const remainingSec = Math.ceil((cooldownMs - (nowMs - lastTs)) / 1000);
          return {
            dispatched: false,
            blockedAsDuplicate: false,
            blockedAsCompetingHostPath: false,
            blockedBySelfMode: false,
            blockedByMaintenance: false,
            blockedByFilter: false,
            blockedByCooldown: true,
            isPendingV2Source: this.isPendingV2Source,
            resolvedAlias,
            preservedMetadata: access,
            reason: `Rate-limited by cooldown (${accountConfig.cooldownSeconds}s): retry ${remoteJid} in ${remainingSec}s.`,
          };
        }
        this.lastDispatchBySender.set(cooldownKey, nowMs);
      }
    }

    seen.add(rawMessage.key.id);
    if (seen.size > 1000) {
      const oldest = seen.values().next().value;
      if (oldest !== undefined) seen.delete(oldest);
    }

    const aliasNote = resolvedAlias
      ? ` (alias "${resolvedAlias.alias}" → "${resolvedAlias.rewrittenText}")`
      : '';

    return {
      dispatched: !this.isPendingV2Source,
      blockedAsDuplicate: false,
      blockedAsCompetingHostPath: false,
      blockedBySelfMode: false,
      blockedByMaintenance: false,
      blockedByFilter: false,
      blockedByCooldown: false,
      isPendingV2Source: this.isPendingV2Source,
      resolvedAlias,
      preservedMetadata: access,
      reason: this.isPendingV2Source
        ? `Raw message ${rawMessage.key.id} validated by V2 boundary test double${aliasNote} (actual V2 source pending).`
        : `Raw message ${rawMessage.key.id} delivered to src/handler.js messageHandler${aliasNote}.`,
    };
  }
}

export const PENDING_V2_CONTRACT_PLUGINS: V2PluginDeclaration[] = [
  {
    name: 'menu',
    category: 'core',
    accessLevel: 'USER',
    isOwner: false,
    isPartner: false,
    enabled: true,
  },
  {
    name: 'ping',
    category: 'core',
    accessLevel: 'USER',
    isOwner: false,
    isPartner: false,
    enabled: true,
  },
  {
    name: 'runtime-status',
    category: 'system',
    accessLevel: 'PARTNER',
    isOwner: false,
    isPartner: true,
    enabled: true,
  },
  {
    name: 'group-guard',
    category: 'system',
    accessLevel: 'PARTNER',
    isOwner: false,
    isPartner: true,
    enabled: true,
  },
  {
    name: 'owner-eval-guard',
    category: 'owner',
    accessLevel: 'OWNER',
    isOwner: true,
    isPartner: false,
    enabled: true,
  },
];
