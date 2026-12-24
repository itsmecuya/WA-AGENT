import { areJidsSameUser, jidNormalizedUser, type WASocket } from '@whiskeysockets/baileys';
import { sanitizeForwardTargetJid } from './configManager.ts';
import {
  canonicalizeGroupId,
  isGroupTransportJid,
  parseGroupIdentity,
  resolveBaileysTargetJid,
} from './groupIdentity.ts';
import { resolveOwnerPrivateChatJid } from './messageMonitor.ts';
import type { ForwardTargetMode } from './types.ts';

export interface NormalizedForwardEndpoint {
  mode: ForwardTargetMode;
  targetJid: string;
}

export interface ResolvedExplicitForwardTarget {
  mode: ForwardTargetMode;
  jid: string;
  label: string;
}

function isDisallowedBroadcastOrChannel(jid: string): boolean {
  const lower = jid.trim().toLowerCase();
  return !lower || lower === 'status@broadcast' || lower.endsWith('@newsletter') || lower.endsWith('@broadcast');
}

/**
 * Single source of truth for validating and normalizing any forwarding endpoint
 * (`OWNER`, `NUMBER`, or `GROUP`) across ForwardingRouter, PrivateChatForwarder,
 * AutomationEngine, and `#tujuan`.
 */
export function normalizeForwardEndpoint(
  rawMode: string | ForwardTargetMode,
  rawTarget?: string | null
): NormalizedForwardEndpoint {
  const mode = String(rawMode ?? '').trim().toUpperCase() as ForwardTargetMode;
  if (mode !== 'OWNER' && mode !== 'NUMBER' && mode !== 'GROUP') {
    throw new Error('Mode tujuan tidak valid (gunakan OWNER, NUMBER, atau GROUP).');
  }
  if (mode === 'OWNER') {
    return { mode: 'OWNER', targetJid: '' };
  }

  const targetInput = String(rawTarget ?? '').trim();
  if (!targetInput) {
    throw new Error(
      mode === 'GROUP'
        ? 'ID grup tidak valid. Pilih grup aktif atau masukkan ID grup / JID @g.us yang valid.'
        : 'Target penerusan tidak valid. Masukkan nomor WA atau ID grup yang valid.'
    );
  }

  if (isDisallowedBroadcastOrChannel(targetInput)) {
    throw new Error('Target penerusan tidak boleh berupa status/broadcast atau newsletter.');
  }

  if (mode === 'GROUP' && !parseGroupIdentity(targetInput)) {
    throw new Error(
      'ID grup tidak valid. Pilih grup yang terhubung atau masukkan ID grup / JID @g.us yang valid.'
    );
  }

  const resolved = resolveBaileysTargetJid(targetInput) || sanitizeForwardTargetJid(targetInput);
  if (!resolved || isDisallowedBroadcastOrChannel(resolved)) {
    throw new Error('Target penerusan tidak valid. Masukkan nomor WA atau ID grup yang valid.');
  }

  const canonicalMode: ForwardTargetMode = isGroupTransportJid(resolved) ? 'GROUP' : 'NUMBER';
  if (mode === 'GROUP' && canonicalMode !== 'GROUP') {
    throw new Error('ID grup tidak valid. Pilih grup aktif atau masukkan ID @g.us yang benar.');
  }
  return {
    mode: canonicalMode,
    targetJid: resolved,
  };
}

/**
 * Resolves a stored endpoint into a transport-ready Baileys JID for the given active socket.
 */
export function resolveEndpointJid(
  sock: WASocket | null | undefined,
  endpoint: { mode: ForwardTargetMode; targetJid?: string | null }
): string | null {
  if (endpoint.mode === 'OWNER') {
    const ownerJid = resolveOwnerPrivateChatJid(sock);
    return ownerJid && !isDisallowedBroadcastOrChannel(ownerJid) ? ownerJid : null;
  }
  const raw = String(endpoint.targetJid ?? '').trim();
  if (!raw || isDisallowedBroadcastOrChannel(raw)) return null;
  const resolved = resolveBaileysTargetJid(raw) || sanitizeForwardTargetJid(raw);
  if (!resolved || isDisallowedBroadcastOrChannel(resolved)) return null;
  return resolved;
}

/**
 * Parses an explicit command target token (`owner` / `self` / `pribadi`, WA number, `@lid`, `group:...`, `@g.us`).
 */
export function resolveExplicitForwardTargetArg(
  sock: WASocket | null | undefined,
  rawArg: string | null | undefined
): ResolvedExplicitForwardTarget | null {
  const token = String(rawArg ?? '').trim().split(/\s+/)[0] ?? '';
  if (!token || isDisallowedBroadcastOrChannel(token)) return null;

  if (/^(owner|self|pribadi)$/i.test(token)) {
    const ownerJid = resolveOwnerPrivateChatJid(sock);
    if (!ownerJid || isDisallowedBroadcastOrChannel(ownerJid)) return null;
    return {
      mode: 'OWNER',
      jid: ownerJid,
      label: 'Pemilik Bot (OWNER)',
    };
  }

  const explicitJid = resolveBaileysTargetJid(token) || sanitizeForwardTargetJid(token);
  if (!explicitJid || isDisallowedBroadcastOrChannel(explicitJid)) {
    return null;
  }
  const isGroup = isGroupTransportJid(explicitJid);
  return {
    mode: isGroup ? 'GROUP' : 'NUMBER',
    jid: explicitJid,
    label: isGroup ? canonicalizeGroupId(explicitJid) || explicitJid : `+${explicitJid.split('@')[0]}`,
  };
}

/**
 * Collects all JIDs belonging to the currently connected WhatsApp account on a socket
 * (`sock.user.id` and optional `sock.user.lid`).
 */
export function collectOwnBotJids(sock: WASocket | null | undefined): string[] {
  const out: string[] = [];
  const rawId = typeof sock?.user?.id === 'string' ? sock.user.id.trim() : '';
  const rawLid =
    typeof (sock?.user as { lid?: string } | undefined)?.lid === 'string'
      ? String((sock?.user as { lid?: string }).lid).trim()
      : '';
  for (const candidate of [rawId, rawLid]) {
    if (!candidate) continue;
    const norm = jidNormalizedUser(candidate);
    if (norm && !out.includes(norm)) out.push(norm);
    if (!out.includes(candidate)) out.push(candidate);
  }
  return out;
}

export function areSameForwardTargetJid(
  a: string | null | undefined,
  b: string | null | undefined
): boolean {
  const ca = String(a ?? '').trim();
  const cb = String(b ?? '').trim();
  if (!ca || !cb) return false;
  if (ca === cb) return true;
  return Boolean(areJidsSameUser(ca, cb));
}

/**
 * Loop prevention across raw incoming JID (`remoteJid`), resolved PN JIDs (when incoming
 * chat used `@lid`), and optional own-bot JIDs, preserving PN/LID user equivalence.
 */
export function isForwardLoopTarget(params: {
  targetJid: string | null | undefined;
  remoteJid?: string | null;
  senderPnJids?: string[];
  ownBotJids?: string[];
  blockOwnSelfChat?: boolean;
}): boolean {
  const target = String(params.targetJid ?? '').trim();
  if (!target || isDisallowedBroadcastOrChannel(target)) return true;

  if (params.remoteJid && areSameForwardTargetJid(target, params.remoteJid)) {
    return true;
  }
  if (Array.isArray(params.senderPnJids)) {
    for (const pn of params.senderPnJids) {
      if (pn && areSameForwardTargetJid(target, pn)) {
        return true;
      }
    }
  }
  if (params.blockOwnSelfChat && Array.isArray(params.ownBotJids)) {
    for (const ownJid of params.ownBotJids) {
      if (ownJid && areSameForwardTargetJid(target, ownJid)) {
        return true;
      }
    }
  }
  return false;
}

export function deduplicateResolvedDestinations<
  T extends { jid: string; mode: ForwardTargetMode }
>(items: T[]): T[] {
  const out: T[] = [];
  for (const item of items) {
    if (!item.jid || isDisallowedBroadcastOrChannel(item.jid)) continue;
    if (out.some((existing) => areSameForwardTargetJid(existing.jid, item.jid))) {
      continue;
    }
    out.push(item);
  }
  return out;
}

/**
 * Bot/account-scoped bounded LRU deduplication set so multi-bot forwarding
 * contexts remain strictly isolated even if identical WhatsApp message IDs appear.
 */
export class ScopedForwardDedupRegistry {
  private readonly botScopePrefix: string;
  private readonly maxEntries: number;
  private readonly keys = new Set<string>();

  constructor(botId = 'default', maxEntries = 1500, initialKeys: string[] = []) {
    const cleanBot = String(botId || 'default').trim() || 'default';
    this.botScopePrefix = `${cleanBot}::`;
    this.maxEntries = Math.max(100, maxEntries);
    for (const raw of initialKeys) {
      if (typeof raw === 'string' && raw.trim()) {
        this.addRaw(raw.trim());
      }
    }
  }

  private toScopedKey(rawKey: string): string {
    const clean = String(rawKey ?? '').trim();
    if (!clean) return '';
    return clean.startsWith(this.botScopePrefix) ? clean : `${this.botScopePrefix}${clean}`;
  }

  private addRaw(key: string): void {
    this.keys.add(key);
    while (this.keys.size > this.maxEntries) {
      const oldest = this.keys.values().next().value;
      if (oldest) this.keys.delete(oldest);
      else break;
    }
  }

  has(rawKey: string): boolean {
    const clean = String(rawKey ?? '').trim();
    if (!clean) return false;
    return this.keys.has(this.toScopedKey(clean)) || this.keys.has(clean);
  }

  mark(rawKey: string): boolean {
    const scoped = this.toScopedKey(rawKey);
    if (!scoped) return true;
    if (this.has(rawKey)) return false;
    this.addRaw(scoped);
    return true;
  }

  exportRecent(limit = this.maxEntries): string[] {
    return Array.from(this.keys).slice(-Math.max(1, limit));
  }
}
