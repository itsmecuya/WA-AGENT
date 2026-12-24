import { jidNormalizedUser, type WASocket } from '@whiskeysockets/baileys';
import {
  areSameGroupIdentity,
  canonicalizeGroupId,
  canonicalizeGroupParticipantId,
  deduplicateGroupIdentities,
  formatGroupDisplayLabel,
  isGroupTransportJid,
  isValidGroupIdentifier,
  normalizeIncomingGroupEventKey,
  parseGroupIdentity,
  toBaileysGroupJid,
  type GroupDirectoryEntry,
  type ParsedGroupIdentity,
} from '../src/core/groupIdentity.ts';
import { normalizePhoneDigits } from './logger.ts';

function extractJidDigits(raw: string | null | undefined): string {
  const s = String(raw ?? '').trim();
  if (!s) return '';
  const localPart = s.split('@')[0]?.split(':')[0] ?? '';
  return localPart.replace(/\D/g, '');
}

export {
  areSameGroupIdentity,
  canonicalizeGroupId,
  canonicalizeGroupParticipantId,
  deduplicateGroupIdentities,
  formatGroupDisplayLabel,
  isGroupTransportJid,
  isValidGroupIdentifier,
  normalizeIncomingGroupEventKey,
  parseGroupIdentity,
  toBaileysGroupJid,
  type GroupDirectoryEntry,
  type ParsedGroupIdentity,
};

export interface SafeGroupMetadataResult {
  groupId: string;
  transportJid: string;
  subject: string;
  participants: Array<{ id: string; phoneNumber?: string; admin?: string | null }>;
  metadataStatus: 'RESOLVED' | 'MISSING_METADATA' | 'UNAVAILABLE';
}

/**
 * Baileys communication boundary adapter for any outgoing chat/group target.
 * Accepts canonical `group:<id>`, bare modern/legacy group keys, `@g.us`,
 * `@lid`, or personal WA numbers and resolves to a protocol-ready JID.
 */
export function resolveBaileysTargetJid(raw: string | null | undefined): string {
  const trimmed = String(raw ?? '').trim();
  if (!trimmed) return '';
  if (trimmed.toLowerCase() === 'status@broadcast') return '';
  if (trimmed.toLowerCase().endsWith('@newsletter')) return '';

  const groupIdentity = parseGroupIdentity(trimmed);
  if (groupIdentity) {
    return toBaileysGroupJid(groupIdentity) ?? '';
  }

  const lower = trimmed.toLowerCase();
  if (lower.endsWith('@lid')) {
    const lidPart = trimmed.split('@')[0]?.split(':')[0]?.replace(/\D/g, '') ?? '';
    return lidPart.length >= 6 ? `${lidPart}@lid` : '';
  }

  if (lower.endsWith('@g.us')) {
    return '';
  }

  const digits = normalizePhoneDigits(trimmed.split('@')[0]?.split(':')[0] ?? trimmed);
  return digits.length >= 6 ? `${digits}@s.whatsapp.net` : '';
}

export function isSameChatTarget(
  a: string | null | undefined,
  b: string | null | undefined
): boolean {
  const ta = resolveBaileysTargetJid(a);
  const tb = resolveBaileysTargetJid(b);
  if (ta && tb) return ta === tb;
  return areSameGroupIdentity(a, b);
}

function collectBotOwnIdentifiers(sock: WASocket | null | undefined): Set<string> {
  const ids = new Set<string>();
  const addId = (raw?: string | null) => {
    if (!raw) return;
    const norm = jidNormalizedUser(raw);
    if (norm) ids.add(norm);
    const canon = canonicalizeGroupParticipantId(raw);
    if (canon) ids.add(canon);
    const digits = extractJidDigits(raw);
    if (digits) ids.add(digits);
  };
  addId(sock?.user?.id);
  addId((sock?.user as { lid?: string } | undefined)?.lid);
  return ids;
}

/**
 * Fetches joined WhatsApp groups from Baileys, separating canonical internal
 * `groupId` from Baileys `transportJid`, deduplicating identical groups, and
 * treating group names strictly as non-unique display labels.
 */
export async function resolveJoinedGroupsDirectory(
  sock: WASocket | null | undefined
): Promise<GroupDirectoryEntry[]> {
  if (!sock || !sock.user || typeof sock.groupFetchAllParticipating !== 'function') {
    return [];
  }

  let participating: Record<string, { id?: string; subject?: string; participants?: Array<{ id?: string; phoneNumber?: string; admin?: string | null }> }>;
  try {
    participating = await sock.groupFetchAllParticipating();
  } catch {
    return [];
  }

  const ownIds = collectBotOwnIdentifiers(sock);
  const byGroupId = new Map<string, GroupDirectoryEntry>();

  for (const [mapKey, rawGroup] of Object.entries(participating ?? {})) {
    const candidateJid = rawGroup?.id || mapKey;
    const parsed = parseGroupIdentity(candidateJid);
    if (!parsed) continue;
    const transportJid = toBaileysGroupJid(parsed);
    if (!transportJid) continue;

    const rawSubject = typeof rawGroup?.subject === 'string' ? rawGroup.subject.trim() : '';
    const participants = Array.isArray(rawGroup?.participants) ? rawGroup.participants : [];
    const metadataStatus: GroupDirectoryEntry['metadataStatus'] =
      rawSubject && participants.length > 0
        ? 'RESOLVED'
        : rawSubject || participants.length > 0
          ? 'RESOLVED'
          : 'MISSING_METADATA';

    const isAdmin = participants.some((p) => {
      if (p.admin !== 'admin' && p.admin !== 'superadmin') return false;
      const pidNorm = p.id ? jidNormalizedUser(p.id) : '';
      const pidCanon = p.id ? canonicalizeGroupParticipantId(p.id) : '';
      const pDigits = p.id ? extractJidDigits(p.id) : '';
      const pPhoneDigits = p.phoneNumber ? extractJidDigits(p.phoneNumber) : '';
      return (
        (pidNorm && ownIds.has(pidNorm)) ||
        (pidCanon && ownIds.has(pidCanon)) ||
        (pDigits && ownIds.has(pDigits)) ||
        (pPhoneDigits && ownIds.has(pPhoneDigits))
      );
    });

    const entry: GroupDirectoryEntry = {
      groupId: parsed.groupId,
      groupKey: parsed.groupKey,
      transportJid,
      subject: formatGroupDisplayLabel({ subject: rawSubject, groupId: parsed.groupId }),
      size: participants.length,
      isAdmin,
      metadataStatus,
    };

    const existing = byGroupId.get(parsed.groupId);
    if (!existing || (existing.metadataStatus !== 'RESOLVED' && entry.metadataStatus === 'RESOLVED')) {
      byGroupId.set(parsed.groupId, entry);
    }
  }

  return Array.from(byGroupId.values()).sort((a, b) => a.subject.localeCompare(b.subject));
}

/**
 * Resolves group metadata at the Baileys boundary with safe fallback for
 * deleted groups, kicked bot states, or missing participant lists.
 */
export async function resolveGroupMetadataSafe(
  sock: WASocket | null | undefined,
  groupIdOrJid: string
): Promise<SafeGroupMetadataResult> {
  const parsed = parseGroupIdentity(groupIdOrJid);
  const groupId = parsed?.groupId ?? normalizeIncomingGroupEventKey(groupIdOrJid);
  const transportJid = toBaileysGroupJid(parsed) ?? (isGroupTransportJid(groupIdOrJid) ? String(groupIdOrJid).trim() : '');

  if (!sock || !transportJid || typeof sock.groupMetadata !== 'function') {
    return {
      groupId,
      transportJid,
      subject: formatGroupDisplayLabel({ groupId, fallbackJid: transportJid }),
      participants: [],
      metadataStatus: 'UNAVAILABLE',
    };
  }

  try {
    const meta = await sock.groupMetadata(transportJid);
    const subjectRaw = typeof meta?.subject === 'string' ? meta.subject.trim() : '';
    const participants = Array.isArray(meta?.participants)
      ? meta.participants.map((p) => ({
          id: p.id,
          phoneNumber: (p as { phoneNumber?: string }).phoneNumber,
          admin: p.admin ?? null,
        }))
      : [];
    return {
      groupId,
      transportJid,
      subject: formatGroupDisplayLabel({ subject: subjectRaw, groupId, fallbackJid: transportJid }),
      participants,
      metadataStatus: subjectRaw || participants.length > 0 ? 'RESOLVED' : 'MISSING_METADATA',
    };
  } catch {
    return {
      groupId,
      transportJid,
      subject: formatGroupDisplayLabel({ groupId, fallbackJid: transportJid }),
      participants: [],
      metadataStatus: 'UNAVAILABLE',
    };
  }
}
