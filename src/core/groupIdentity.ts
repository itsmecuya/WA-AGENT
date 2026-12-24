export interface ParsedGroupIdentity {
  /** Canonical internal identifier independent of Baileys JID transport suffix. */
  groupId: string;
  /** Canonical WhatsApp group key (numeric ID or legacy creator-timestamp key, without :device). */
  groupKey: string;
  /** True when the group key uses WhatsApp's legacy "<digits>-<timestamp>" format. */
  isLegacyFormat: boolean;
}

export interface GroupDirectoryEntry {
  groupId: string;
  groupKey: string;
  transportJid: string;
  subject: string;
  size: number;
  isAdmin: boolean;
  metadataStatus: 'RESOLVED' | 'MISSING_METADATA' | 'UNAVAILABLE';
}

const MODERN_GROUP_KEY_WITH_DOMAIN_RE = /^\d{3,24}$/;
const LEGACY_GROUP_KEY_RE = /^\d{5,20}-\d{6,16}$/;
const BARE_MODERN_GROUP_KEY_RE = /^120363\d{6,20}$/;

function stripDeviceSuffix(localPart: string): string {
  const colonIdx = localPart.indexOf(':');
  return (colonIdx >= 0 ? localPart.slice(0, colonIdx) : localPart).trim();
}

function validateExplicitGroupKey(rawKey: string): ParsedGroupIdentity | null {
  const cleanKey = stripDeviceSuffix(rawKey).replace(/\s+/g, '');
  if (!cleanKey) return null;

  if (LEGACY_GROUP_KEY_RE.test(cleanKey)) {
    return {
      groupId: `group:${cleanKey}`,
      groupKey: cleanKey,
      isLegacyFormat: true,
    };
  }

  if (MODERN_GROUP_KEY_WITH_DOMAIN_RE.test(cleanKey)) {
    return {
      groupId: `group:${cleanKey}`,
      groupKey: cleanKey,
      isLegacyFormat: false,
    };
  }

  return null;
}

/**
 * Strictly parses a WhatsApp group reference into WA AGENT's canonical
 * internal group identity (`group:<groupKey>`).
 *
 * Accepted forms:
 * - Canonical internal ID: `group:120363042123456789` (or `group:628123-1612345678`)
 * - Baileys transport JID: `120363042123456789@g.us`, `120363042123456789:2@G.US`
 * - Bare modern group key: `120363042123456789`
 * - Bare legacy hyphenated group key: `628123456789-1612345678`
 *
 * Explicitly rejects personal numbers, arbitrary labels, `@s.whatsapp.net`,
 * `@lid`, `@newsletter`, and `status@broadcast`.
 */
export function parseGroupIdentity(raw: string | null | undefined): ParsedGroupIdentity | null {
  const trimmed = String(raw ?? '').trim();
  if (!trimmed) return null;

  const lower = trimmed.toLowerCase();
  if (
    lower === 'status@broadcast' ||
    lower.endsWith('@broadcast') ||
    lower.endsWith('@newsletter') ||
    lower.endsWith('@s.whatsapp.net') ||
    lower.endsWith('@c.us') ||
    lower.endsWith('@lid')
  ) {
    return null;
  }

  if (lower.startsWith('group:')) {
    const afterPrefix = trimmed.slice(6).trim();
    const withoutAt = afterPrefix.toLowerCase().endsWith('@g.us')
      ? afterPrefix.slice(0, afterPrefix.length - 5)
      : afterPrefix;
    return validateExplicitGroupKey(withoutAt);
  }

  const atIdx = trimmed.indexOf('@');
  if (atIdx >= 0) {
    const domain = trimmed.slice(atIdx + 1).toLowerCase();
    if (domain !== 'g.us') {
      return null;
    }
    const localPart = trimmed.slice(0, atIdx);
    return validateExplicitGroupKey(localPart);
  }

  const bareNoDevice = stripDeviceSuffix(trimmed);
  if (LEGACY_GROUP_KEY_RE.test(bareNoDevice)) {
    return {
      groupId: `group:${bareNoDevice}`,
      groupKey: bareNoDevice,
      isLegacyFormat: true,
    };
  }
  if (BARE_MODERN_GROUP_KEY_RE.test(bareNoDevice)) {
    return {
      groupId: `group:${bareNoDevice}`,
      groupKey: bareNoDevice,
      isLegacyFormat: false,
    };
  }

  return null;
}

export function isValidGroupIdentifier(raw: string | null | undefined): boolean {
  return parseGroupIdentity(raw) !== null;
}

export function canonicalizeGroupId(raw: string | null | undefined): string | null {
  return parseGroupIdentity(raw)?.groupId ?? null;
}

/**
 * Dedicated Baileys transport boundary conversion (`<groupKey>@g.us`).
 * Keep protocol-required JID formatting isolated through this helper.
 */
export function toBaileysGroupJid(
  rawOrIdentity: string | ParsedGroupIdentity | null | undefined
): string | null {
  if (!rawOrIdentity) return null;
  const parsed =
    typeof rawOrIdentity === 'string' ? parseGroupIdentity(rawOrIdentity) : rawOrIdentity;
  if (!parsed || !parsed.groupKey) return null;
  return `${parsed.groupKey}@g.us`;
}

export function areSameGroupIdentity(
  a: string | null | undefined,
  b: string | null | undefined
): boolean {
  const pa = parseGroupIdentity(a);
  const pb = parseGroupIdentity(b);
  if (pa && pb) {
    return pa.groupId === pb.groupId;
  }
  const na = normalizeIncomingGroupEventKey(a);
  const nb = normalizeIncomingGroupEventKey(b);
  return Boolean(na) && na === nb;
}

export function deduplicateGroupIdentities(values: readonly string[]): ParsedGroupIdentity[] {
  const seen = new Set<string>();
  const out: ParsedGroupIdentity[] = [];
  for (const val of values) {
    const parsed = parseGroupIdentity(val);
    if (!parsed) continue;
    if (seen.has(parsed.groupId)) continue;
    seen.add(parsed.groupId);
    out.push(parsed);
  }
  return out;
}

/**
 * Normalizes an incoming runtime group JID into a stable internal map key.
 * For valid WhatsApp group IDs, returns canonical `group:<groupKey>`.
 * Also preserves safe normalization for synthetic unit-test mocks like `g@g.us`.
 */
export function normalizeIncomingGroupEventKey(rawGroupJid: string | null | undefined): string {
  const parsed = parseGroupIdentity(rawGroupJid);
  if (parsed) return parsed.groupId;

  const trimmed = String(rawGroupJid ?? '').trim();
  const atIdx = trimmed.indexOf('@');
  if (atIdx > 0 && trimmed.slice(atIdx + 1).toLowerCase() === 'g.us') {
    const localPart = stripDeviceSuffix(trimmed.slice(0, atIdx)).toLowerCase();
    return localPart ? `group:${localPart}` : '';
  }
  return '';
}

export function isGroupTransportJid(raw: string | null | undefined): boolean {
  const trimmed = String(raw ?? '').trim().toLowerCase();
  if (!trimmed || trimmed === 'status@broadcast') return false;
  return trimmed.endsWith('@g.us');
}

/**
 * Canonicalizes participant JIDs inside group events so `62812:1@s.whatsapp.net`
 * and `62812@S.WHATSAPP.NET` resolve to the same warning/admin key.
 */
export function canonicalizeGroupParticipantId(raw: string | null | undefined): string {
  const trimmed = String(raw ?? '').trim();
  if (!trimmed) return '';
  const atIdx = trimmed.indexOf('@');
  if (atIdx < 0) {
    const clean = stripDeviceSuffix(trimmed);
    return clean;
  }
  const localPart = stripDeviceSuffix(trimmed.slice(0, atIdx));
  const domain = trimmed.slice(atIdx + 1).toLowerCase();
  return localPart && domain ? `${localPart}@${domain}` : trimmed.toLowerCase();
}

export function formatGroupDisplayLabel(entry: {
  subject?: string | null;
  groupId?: string | null;
  fallbackJid?: string | null;
}): string {
  const cleanSubject = String(entry.subject ?? '').trim();
  if (cleanSubject) return cleanSubject;
  const parsed =
    parseGroupIdentity(entry.groupId) ?? parseGroupIdentity(entry.fallbackJid);
  if (parsed) {
    const tail = parsed.groupKey.slice(-6);
    return `Grup WhatsApp (${tail})`;
  }
  return 'Grup WhatsApp';
}
