import fs from 'node:fs';
import pino from 'pino';
import {
  areJidsSameUser,
  downloadMediaMessage,
  extractMessageContent,
  getContentType,
  isHostedLidUser,
  isHostedPnUser,
  isJidBroadcast,
  isJidGroup,
  isJidNewsletter,
  isJidStatusBroadcast,
  isLidUser,
  isPnUser,
  jidDecode,
  jidNormalizedUser,
  proto,
  WAMessageStubType,
  type AnyMessageContent,
  type WAMessage,
  type WAMessageKey,
  type WAMessageUpdate,
  type WASocket,
} from '@whiskeysockets/baileys';
import { resolveSafeSubpath, type ConfigManager } from './configManager.ts';
import type { ContactManager } from './contactManager.ts';
import { extractInteractiveSelection } from './whatsappInteractiveUi.ts';
import {
  canonicalizeGroupId,
  isGroupTransportJid,
  resolveBaileysTargetJid,
  resolveGroupMetadataSafe,
} from './groupIdentity.ts';
import { maskPhoneNumber, normalizePhoneDigits, sanitizeLogText, type StructuredBotLogger } from './logger.ts';
import {
  isBaileysMediaPayload,
  withScopedBaileysTempWorkspace,
} from './tempDirectoryManager.ts';
import { extractEventTimestampMs, formatIndonesianDateTime } from './timeFormat.ts';
import type { AutoReadStoryConfig, BotActivityStats } from './types.ts';

export function resolveOwnerPrivateChatJid(sock: WASocket | null | undefined): string | null {
  const rawUserId =
    (typeof sock?.user?.id === 'string' && sock.user.id.trim()) ||
    (typeof sock?.user?.lid === 'string' && sock.user.lid.trim()) ||
    '';
  if (!rawUserId) return null;
  const normalized = jidNormalizedUser(rawUserId);
  if (
    !normalized ||
    normalized === 'status@broadcast' ||
    isJidStatusBroadcast(normalized) ||
    isJidGroup(normalized) ||
    normalized.endsWith('@g.us') ||
    normalized.endsWith('@newsletter')
  ) {
    return null;
  }
  if (!normalized.includes('@')) return null;
  return normalized;
}

export function resolveForwardDestinationJid(
  sock: WASocket | null | undefined,
  config: AutoReadStoryConfig
): string | null {
  if (config.forwardTargetMode !== 'OWNER' && config.forwardTargetJid) {
    const resolved = resolveBaileysTargetJid(config.forwardTargetJid);
    if (resolved) return resolved;
  }
  return resolveOwnerPrivateChatJid(sock);
}

export function isNonPersonJid(jid: string | null | undefined): boolean {
  if (!jid || typeof jid !== 'string') return true;
  const trimmed = jid.trim();
  if (!trimmed || trimmed === 'status@broadcast') return true;
  if (
    isJidStatusBroadcast(trimmed) ||
    isJidGroup(trimmed) ||
    isGroupTransportJid(trimmed) ||
    isJidBroadcast(trimmed) ||
    trimmed.endsWith('@broadcast') ||
    isJidNewsletter(trimmed) ||
    trimmed.endsWith('@newsletter')
  ) {
    return true;
  }
  const server = jidDecode(trimmed)?.server;
  return server === 'bot' || server === 'call';
}

export function isLidJid(jid: string | null | undefined): boolean {
  if (!jid || typeof jid !== 'string') return false;
  const trimmed = jid.trim();
  if (!trimmed.includes('@') || isNonPersonJid(trimmed)) return false;
  const decoded = jidDecode(trimmed);
  if (!decoded?.user) return false;
  return Boolean(
    isLidUser(trimmed) ||
      isHostedLidUser(trimmed) ||
      decoded.server === 'lid' ||
      decoded.server === 'hosted.lid'
  );
}

export function isPhoneNumberJid(jid: string | null | undefined): boolean {
  if (!jid || typeof jid !== 'string') return false;
  const trimmed = jid.trim();
  if (!trimmed.includes('@') || isNonPersonJid(trimmed) || isLidJid(trimmed)) {
    return false;
  }
  const decoded = jidDecode(trimmed);
  if (!decoded?.user) return false;
  const isPnServer =
    Boolean(isPnUser(trimmed)) ||
    Boolean(isHostedPnUser(trimmed)) ||
    decoded.server === 's.whatsapp.net' ||
    decoded.server === 'hosted' ||
    decoded.server === 'c.us';
  if (!isPnServer) return false;
  return /^\d{6,16}$/.test(decoded.user);
}

export function extractJidDigits(jid: string | null | undefined): string {
  if (!jid || typeof jid !== 'string') return '';
  const trimmed = jid.trim();
  if (!trimmed) return '';
  if (trimmed.includes('@')) {
    if (!isPhoneNumberJid(trimmed)) return '';
    const decoded = jidDecode(trimmed);
    return normalizePhoneDigits(decoded?.user ?? '');
  }
  if (!/^\+?[\d\s()-]{6,22}$/.test(trimmed)) return '';
  const digits = normalizePhoneDigits(trimmed);
  return digits.length >= 6 && digits.length <= 16 ? digits : '';
}

function orderedKeyJids(key: WAMessageKey | undefined, extraParticipant?: string | null): string[] {
  if (!key && !extraParticipant) return [];
  return [
    key?.participantAlt,
    key?.remoteJidAlt,
    key?.participant,
    extraParticipant,
    key?.remoteJid,
  ].filter(
    (j): j is string => typeof j === 'string' && j.trim().length > 0 && !isNonPersonJid(j)
  );
}

export function extractCandidateDigits(
  key: WAMessageKey | undefined,
  extraParticipant?: string | null
): string[] {
  if (!key && !extraParticipant) return [];
  const rawList = orderedKeyJids(key, extraParticipant).filter((j) => isPhoneNumberJid(j));
  return Array.from(
    new Set(rawList.map((j) => extractJidDigits(j)).filter((d) => d.length >= 6))
  );
}

export interface ResolvedKeyIdentity {
  pnJids: string[];
  digits: string[];
  lidJids: string[];
  primaryPnJid: string | null;
}

interface LidCacheEntry {
  pn: string | null;
  expiresAtMs: number;
}

const LID_PN_CACHE_HIT_TTL_MS = 60_000;
const LID_PN_CACHE_MISS_TTL_MS = 15_000;
const LID_PN_CACHE_MAX_ENTRIES = 1000;
const lidLookupCacheBySocket = new WeakMap<object, Map<string, LidCacheEntry>>();
const lidInFlightBySocket = new WeakMap<object, Map<string, Promise<string | null>>>();

async function cachedGetPnForLid(sock: WASocket, lid: string): Promise<string | null> {
  const lidMapping = sock?.signalRepository?.lidMapping;
  if (!lidMapping || typeof lidMapping.getPNForLID !== 'function') {
    return null;
  }
  const cacheKeyObj = lidMapping as object;
  let cache = lidLookupCacheBySocket.get(cacheKeyObj);
  if (!cache) {
    cache = new Map();
    lidLookupCacheBySocket.set(cacheKeyObj, cache);
  }
  const now = Date.now();
  const hit = cache.get(lid);
  if (hit && hit.expiresAtMs > now) {
    return hit.pn;
  }

  let inFlight = lidInFlightBySocket.get(cacheKeyObj);
  if (!inFlight) {
    inFlight = new Map();
    lidInFlightBySocket.set(cacheKeyObj, inFlight);
  }
  const pending = inFlight.get(lid);
  if (pending) {
    return pending;
  }

  const reqPromise = (async () => {
    try {
      const mapped = await lidMapping.getPNForLID(lid);
      const validPn = mapped && isPhoneNumberJid(mapped) ? jidNormalizedUser(mapped) : null;
      cache!.set(lid, {
        pn: validPn,
        expiresAtMs: Date.now() + (validPn ? LID_PN_CACHE_HIT_TTL_MS : LID_PN_CACHE_MISS_TTL_MS),
      });
      if (cache!.size > LID_PN_CACHE_MAX_ENTRIES) {
        const oldest = cache!.keys().next().value;
        if (oldest) cache!.delete(oldest);
      }
      return validPn;
    } catch {
      cache!.set(lid, { pn: null, expiresAtMs: Date.now() + 5_000 });
      return null;
    } finally {
      inFlight!.delete(lid);
    }
  })();

  inFlight.set(lid, reqPromise);
  return reqPromise;
}

export async function resolveKeyIdentity(
  sock: WASocket | null | undefined,
  key: WAMessageKey | undefined,
  extraParticipant?: string | null
): Promise<ResolvedKeyIdentity> {
  if (!key && !extraParticipant) {
    return { pnJids: [], digits: [], lidJids: [], primaryPnJid: null };
  }

  const candidateJids = orderedKeyJids(key, extraParticipant);
  const pnJids: string[] = [];
  const lidJids: string[] = [];

  for (const jid of candidateJids) {
    if (isPhoneNumberJid(jid)) {
      pnJids.push(jidNormalizedUser(jid));
    } else if (isLidJid(jid)) {
      lidJids.push(jid);
    }
  }

  const lidMapping = sock?.signalRepository?.lidMapping;
  if (sock && lidMapping && typeof lidMapping.getPNForLID === 'function' && lidJids.length > 0) {
    const uniqueLids = Array.from(new Set(lidJids));
    const resolvedList = await Promise.all(uniqueLids.map((lid) => cachedGetPnForLid(sock, lid)));
    for (const mappedPn of resolvedList) {
      if (mappedPn) {
        pnJids.push(mappedPn);
      }
    }
  }

  const uniquePnJids = Array.from(new Set(pnJids));
  const digits = Array.from(
    new Set(uniquePnJids.map((j) => extractJidDigits(j)).filter((d) => d.length >= 6))
  );

  return {
    pnJids: uniquePnJids,
    digits,
    lidJids: Array.from(new Set(lidJids)),
    primaryPnJid: uniquePnJids[0] ?? null,
  };
}

export function isPrioritySender(
  config: AutoReadStoryConfig,
  key: WAMessageKey | undefined,
  extraParticipant?: string | null
): { isPriority: boolean; matchedDigits: string } {
  const priorityList = (config.priorityNumbers ?? [])
    .map((n) => normalizePhoneDigits(n))
    .filter((d) => d.length >= 6);
  if (priorityList.length === 0) {
    return { isPriority: false, matchedDigits: '' };
  }
  const candidates = extractCandidateDigits(key, extraParticipant);
  const matched = candidates.find((d) => priorityList.includes(d)) ?? '';
  return { isPriority: Boolean(matched), matchedDigits: matched };
}

export async function resolvePrioritySender(
  config: AutoReadStoryConfig,
  key: WAMessageKey | undefined,
  sock?: WASocket | null,
  extraParticipant?: string | null
): Promise<{
  isPriority: boolean;
  matchedDigits: string;
  candidateDigits: string[];
  resolvedPnJids: string[];
}> {
  const priorityList = (config.priorityNumbers ?? [])
    .map((n) => normalizePhoneDigits(n))
    .filter((d) => d.length >= 6);
  const directDigits = extractCandidateDigits(key, extraParticipant);
  if (priorityList.length === 0) {
    const directPnJids = orderedKeyJids(key, extraParticipant)
      .filter((j) => isPhoneNumberJid(j))
      .map((j) => jidNormalizedUser(j));
    return {
      isPriority: false,
      matchedDigits: '',
      candidateDigits: directDigits,
      resolvedPnJids: Array.from(new Set(directPnJids)),
    };
  }

  const directMatched = directDigits.find((d) => priorityList.includes(d)) ?? '';

  if (directMatched) {
    const directPnJids = orderedKeyJids(key, extraParticipant)
      .filter((j) => isPhoneNumberJid(j))
      .map((j) => jidNormalizedUser(j));
    return {
      isPriority: true,
      matchedDigits: directMatched,
      candidateDigits: directDigits,
      resolvedPnJids: Array.from(new Set(directPnJids)),
    };
  }

  const resolved = await resolveKeyIdentity(sock, key, extraParticipant);
  const matched = resolved.digits.find((d) => priorityList.includes(d)) ?? '';

  return {
    isPriority: Boolean(matched),
    matchedDigits: matched,
    candidateDigits: resolved.digits,
    resolvedPnJids: resolved.pnJids,
  };
}

function formatReadableTime(timestampMs: number | null | undefined): string {
  return formatIndonesianDateTime(timestampMs, { fallback: 'Waktu tidak tersedia' });
}

export type ExtractedMediaKind = 'IMAGE' | 'VIDEO' | 'AUDIO' | 'STICKER' | 'DOCUMENT' | null;

export interface ExtractedMessageSummary {
  contentType: string;
  text: string;
  mediaKind: ExtractedMediaKind;
  mimeType: string;
  fileName?: string;
  ptt?: boolean;
  gifPlayback?: boolean;
}

const OUTER_CONTAINER_KEYS = [
  'ephemeralMessage',
  'viewOnceMessage',
  'viewOnceMessageV2',
  'viewOnceMessageV2Extension',
  'documentWithCaptionMessage',
  'associatedChildMessage',
  'groupStatusMessage',
  'groupStatusMessageV2',
  'statusMentionMessage',
  'deviceSentMessage',
] as const;

export function unwrapMessageContainers(
  rawMessage: proto.IMessage | null | undefined
): proto.IMessage | null | undefined {
  let current = rawMessage;
  for (let i = 0; i < 8 && current; i++) {
    let next: proto.IMessage | null | undefined;
    for (const containerKey of OUTER_CONTAINER_KEYS) {
      const container = current[containerKey] as
        | { message?: proto.IMessage | null }
        | null
        | undefined;
      if (container?.message) {
        next = container.message;
        break;
      }
    }
    if (!next) break;
    current = next;
  }
  return current;
}

export type InspectedControlMessage =
  | { kind: 'REVOKE'; targetKey: WAMessageKey }
  | { kind: 'EDIT'; targetKey: WAMessageKey; editedContent: proto.IMessage }
  | { kind: 'OTHER_PROTOCOL' };

function mergeTargetKey(
  outerKey: WAMessageKey | undefined,
  innerKey: proto.IMessageKey | null | undefined
): WAMessageKey {
  if (!innerKey) return { ...(outerKey ?? {}) };
  return {
    ...(outerKey ?? {}),
    ...innerKey,
    remoteJid: innerKey.remoteJid || outerKey?.remoteJid,
    id: innerKey.id || outerKey?.id,
    fromMe: typeof innerKey.fromMe === 'boolean' ? innerKey.fromMe : outerKey?.fromMe,
    participant: innerKey.participant || outerKey?.participant,
    remoteJidAlt: outerKey?.remoteJidAlt,
    participantAlt: outerKey?.participantAlt,
  };
}

function unwrapEditedPayloadContent(raw: proto.IMessage): proto.IMessage {
  let current = raw;
  for (let i = 0; i < 4; i++) {
    const unwrapped = unwrapMessageContainers(current) ?? current;
    if (unwrapped.editedMessage?.message) {
      current = unwrapped.editedMessage.message;
      continue;
    }
    return unwrapped;
  }
  return current;
}

export function inspectProtocolOrEdit(
  rawMessage: proto.IMessage | null | undefined,
  outerKey: WAMessageKey | undefined
): InspectedControlMessage | null {
  let current: proto.IMessage | null | undefined = rawMessage;
  let effectiveKey: WAMessageKey = { ...(outerKey ?? {}) };

  for (let depth = 0; depth < 6 && current; depth++) {
    const unwrapped = unwrapMessageContainers(current);
    if (!unwrapped) return null;

    if (unwrapped.protocolMessage) {
      const protoMsg = unwrapped.protocolMessage;
      const type = protoMsg.type;
      const isRevoke =
        type === proto.Message.ProtocolMessage.Type.REVOKE || Number(type) === 0;
      const isEdit =
        type === proto.Message.ProtocolMessage.Type.MESSAGE_EDIT ||
        Number(type) === 14 ||
        (type == null && Boolean(protoMsg.editedMessage));

      if (isRevoke) {
        const targetKey = mergeTargetKey(effectiveKey, protoMsg.key);
        return targetKey.id ? { kind: 'REVOKE', targetKey } : { kind: 'OTHER_PROTOCOL' };
      }

      if (isEdit && protoMsg.editedMessage) {
        const targetKey = mergeTargetKey(effectiveKey, protoMsg.key);
        if (!targetKey.id) return { kind: 'OTHER_PROTOCOL' };

        const innerCandidate = unwrapMessageContainers(protoMsg.editedMessage);
        if (innerCandidate?.protocolMessage) {
          current = innerCandidate;
          effectiveKey = targetKey;
          continue;
        }

        return {
          kind: 'EDIT',
          targetKey,
          editedContent: unwrapEditedPayloadContent(protoMsg.editedMessage),
        };
      }

      return { kind: 'OTHER_PROTOCOL' };
    }

    if (unwrapped.editedMessage?.message) {
      const innerCandidate = unwrapMessageContainers(unwrapped.editedMessage.message);
      if (innerCandidate?.protocolMessage || innerCandidate?.editedMessage?.message) {
        current = innerCandidate;
        continue;
      }
      if (!effectiveKey.id) return null;
      return {
        kind: 'EDIT',
        targetKey: effectiveKey,
        editedContent: unwrapEditedPayloadContent(unwrapped.editedMessage.message),
      };
    }

    return null;
  }

  return null;
}

export function extractMessageSummary(rawMessage: proto.IMessage | null | undefined): ExtractedMessageSummary {
  const unwrapped = extractMessageContent(rawMessage);
  if (!unwrapped) {
    return { contentType: 'unknown', text: '', mediaKind: null, mimeType: '' };
  }
  const contentType = getContentType(unwrapped) ?? 'unknown';

  if (contentType === 'conversation' && typeof unwrapped.conversation === 'string') {
    return { contentType, text: unwrapped.conversation, mediaKind: null, mimeType: '' };
  }
  if (contentType === 'extendedTextMessage' && unwrapped.extendedTextMessage) {
    return {
      contentType,
      text: unwrapped.extendedTextMessage.text ?? '',
      mediaKind: null,
      mimeType: '',
    };
  }
  if (contentType === 'imageMessage' && unwrapped.imageMessage) {
    return {
      contentType,
      text: unwrapped.imageMessage.caption ?? '',
      mediaKind: 'IMAGE',
      mimeType: unwrapped.imageMessage.mimetype || 'image/jpeg',
    };
  }
  if (
    (contentType === 'videoMessage' && unwrapped.videoMessage) ||
    (contentType === 'ptvMessage' && unwrapped.ptvMessage)
  ) {
    const vidObj = unwrapped.videoMessage ?? unwrapped.ptvMessage!;
    return {
      contentType,
      text: vidObj.caption ?? '',
      mediaKind: 'VIDEO',
      mimeType: vidObj.mimetype || 'video/mp4',
      gifPlayback: Boolean(vidObj.gifPlayback),
    };
  }
  if (contentType === 'audioMessage' && unwrapped.audioMessage) {
    return {
      contentType,
      text: '',
      mediaKind: 'AUDIO',
      mimeType: unwrapped.audioMessage.mimetype || 'audio/ogg; codecs=opus',
      ptt: Boolean(unwrapped.audioMessage.ptt),
    };
  }
  if (contentType === 'stickerMessage' && unwrapped.stickerMessage) {
    return {
      contentType,
      text: '',
      mediaKind: 'STICKER',
      mimeType: unwrapped.stickerMessage.mimetype || 'image/webp',
    };
  }
  if (contentType === 'documentMessage' && unwrapped.documentMessage) {
    return {
      contentType,
      text: unwrapped.documentMessage.caption ?? '',
      mediaKind: 'DOCUMENT',
      mimeType: unwrapped.documentMessage.mimetype || 'application/octet-stream',
      fileName: unwrapped.documentMessage.fileName || 'dokumen',
    };
  }
  if (contentType === 'locationMessage' && unwrapped.locationMessage) {
    const loc = unwrapped.locationMessage;
    const coords =
      typeof loc.degreesLatitude === 'number' && typeof loc.degreesLongitude === 'number'
        ? `${loc.degreesLatitude}, ${loc.degreesLongitude}`
        : '';
    return {
      contentType,
      text: [loc.name, loc.address, coords ? `Lokasi: ${coords}` : ''].filter(Boolean).join(' · '),
      mediaKind: null,
      mimeType: '',
    };
  }
  if (contentType === 'contactMessage' && unwrapped.contactMessage) {
    return {
      contentType,
      text: `Kontak: ${unwrapped.contactMessage.displayName || 'Tanpa Nama'}`,
      mediaKind: null,
      mimeType: '',
    };
  }
  const interactive = extractInteractiveSelection(rawMessage);
  if (interactive) {
    return {
      contentType: interactive.sourceType,
      text: interactive.selectedId || interactive.displayText,
      mediaKind: null,
      mimeType: '',
    };
  }
  return { contentType, text: '', mediaKind: null, mimeType: '' };
}

export interface CachedAuditMessage {
  id: string;
  remoteJid: string;
  senderJid: string;
  senderDigits: string;
  senderName: string;
  timestampMs: number | null;
  cachedAtMs?: number;
  summary: ExtractedMessageSummary;
  rawMessage: WAMessage;
}

interface PersistedAuditEntry {
  id: string;
  remoteJid: string;
  senderJid: string;
  senderDigits: string;
  senderName: string;
  timestampMs: number | null;
  summary: ExtractedMessageSummary;
  key: WAMessageKey;
  pushName?: string | null;
}

export interface MessageMonitorCallbacks {
  storageRootDir?: string;
  botId?: string;
  botLabel?: string;
  sharedForwardedDedup?: Set<string>;
  patchStats: (updater: (prev: BotActivityStats) => BotActivityStats) => void;
  rememberSentId: (id: string | undefined | null) => void;
  downloadMediaFn?: (msg: WAMessage, sock: WASocket) => Promise<Buffer>;
  resolveDestination?: (
    sock: WASocket,
    ctx: { pluginId: string; contactDigits?: string; category: string; fallbackCategory?: string }
  ) => string | null;
  getPriorityFlags?: (digits: string) =>
    | {
        enabled: boolean;
        forwardPersonalChat: boolean;
        forwardStory: boolean;
        forwardAntiDelete: boolean;
        forwardAntiEdit: boolean;
        mediaOnly: boolean;
      }
    | undefined;
  isGroupAntiDeleteEnabled?: (groupJid: string) => boolean;
  onAntiDeleteCaptured?: (entry: {
    groupJid: string;
    groupSubject: string;
    messageId: string;
    senderJid: string;
    senderName: string;
    messageType: string;
    contentType: string;
    contentPreview: string;
    hasMedia: boolean;
    deletedAtMs: number;
  }) => void;
  isStoryDestAlreadyHandledOrLocked?: (
    msgId: string,
    destJid: string
  ) => { blocked: boolean; reason?: string; state?: string };
  recordStoryForwardOutcome?: (params: {
    msgId: string;
    destJid?: string;
    state: 'SENDING' | 'SENT' | 'RETRYABLE_FAILURE' | 'PERMANENT_FAILURE';
    reason?: string;
    ambiguous?: boolean;
  }) => void;
}

function sanitizeDisplayCandidate(raw: string | null | undefined): string {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return '';
  if (/@(lid|s\.whatsapp\.net|g\.us|broadcast|newsletter|hosted(?:\.lid)?)$/i.test(trimmed)) {
    return '';
  }
  return trimmed;
}

export class MessageMonitor {
  private readonly configManager: ConfigManager;
  private readonly contactManager: ContactManager;
  private readonly logger: StructuredBotLogger;
  private readonly callbacks: MessageMonitorCallbacks;
  private readonly cacheFilePath: string | null;
  private readonly baileysSilentLogger = pino({ level: 'silent' });
  private readonly messageCache = new Map<string, CachedAuditMessage>();
  private readonly groupSubjectCache = new Map<string, string>();
  private readonly handledRevokeIds = new Set<string>();
  private readonly handledEditKeys = new Set<string>();
  private readonly forwardedPriorityIds = new Set<string>();
  private readonly inFlightPriorityStoryLocks = new Set<string>();
  private persistDirty = false;
  private persistTimer: ReturnType<typeof setTimeout> | null = null;
  private firstDirtyAtMs = 0;

  constructor(
    configManager: ConfigManager,
    contactManager: ContactManager,
    logger: StructuredBotLogger,
    callbacks: MessageMonitorCallbacks
  ) {
    this.configManager = configManager;
    this.contactManager = contactManager;
    this.logger = logger;
    this.callbacks = callbacks;
    this.cacheFilePath = callbacks.storageRootDir
      ? resolveSafeSubpath(callbacks.storageRootDir, 'message_audit_cache.json')
      : null;
    this.loadPersistedCache();
  }

  private loadPersistedCache(): void {
    if (!this.cacheFilePath || !fs.existsSync(this.cacheFilePath)) return;
    try {
      const raw = fs.readFileSync(this.cacheFilePath, 'utf8');
      const parsed = JSON.parse(raw) as unknown;
      if (!Array.isArray(parsed)) return;
      for (const item of parsed.slice(-600)) {
        if (!item || typeof item !== 'object') continue;
        const rec = item as Partial<PersistedAuditEntry>;
        if (!rec.id || !rec.remoteJid || !rec.summary || !rec.key) continue;
        const fallbackMessage: proto.IMessage | undefined = rec.summary.text
          ? { conversation: rec.summary.text }
          : undefined;
        const restoredTs =
          typeof rec.timestampMs === 'number' && Number.isFinite(rec.timestampMs) && rec.timestampMs > 0
            ? rec.timestampMs
            : null;
        this.messageCache.set(rec.id, {
          id: rec.id,
          remoteJid: rec.remoteJid,
          senderJid: rec.senderJid || rec.remoteJid,
          senderDigits: rec.senderDigits || '',
          senderName: rec.senderName || 'Kontak WhatsApp',
          timestampMs: restoredTs,
          cachedAtMs: restoredTs ?? 0,
          summary: rec.summary,
          rawMessage: {
            key: rec.key,
            pushName: rec.pushName ?? undefined,
            messageTimestamp: restoredTs ? Math.floor(restoredTs / 1000) : undefined,
            message: fallbackMessage,
          },
        });
      }
    } catch {
      // Non-fatal: corrupt or partial cache file must never block runtime startup
    }
  }

  private savePersistedCache(): void {
    if (!this.cacheFilePath) return;
    try {
      const dir = resolveSafeSubpath(this.callbacks.storageRootDir || '.', '.');
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      const serializable: PersistedAuditEntry[] = [];
      for (const entry of this.messageCache.values()) {
        serializable.push({
          id: entry.id,
          remoteJid: entry.remoteJid,
          senderJid: entry.senderJid,
          senderDigits: entry.senderDigits,
          senderName: entry.senderName,
          timestampMs: entry.timestampMs,
          summary: {
            contentType: entry.summary.contentType,
            text: entry.summary.text.slice(0, 4000),
            mediaKind: entry.summary.mediaKind,
            mimeType: entry.summary.mimeType,
            fileName: entry.summary.fileName,
            ptt: entry.summary.ptt,
            gifPlayback: entry.summary.gifPlayback,
          },
          key: entry.rawMessage.key,
          pushName: entry.rawMessage.pushName ?? null,
        });
      }
      const tmpPath = `${this.cacheFilePath}.tmp`;
      fs.writeFileSync(tmpPath, JSON.stringify(serializable.slice(-600)), 'utf8');
      fs.renameSync(tmpPath, this.cacheFilePath);
      this.persistDirty = false;
      this.firstDirtyAtMs = 0;
    } catch {
      // Non-fatal persistence safeguard
    }
  }

  private schedulePersistedCacheSave(): void {
    if (!this.cacheFilePath) return;
    const now = Date.now();
    if (!this.persistDirty) {
      this.firstDirtyAtMs = now;
    }
    this.persistDirty = true;

    // Max-wait guard so high-volume message streams still flush periodically
    if (this.firstDirtyAtMs > 0 && now - this.firstDirtyAtMs >= 2500) {
      this.flushPersistedCache();
      return;
    }

    if (this.persistTimer) return;
    this.persistTimer = setTimeout(() => {
      this.persistTimer = null;
      if (this.persistDirty) {
        this.savePersistedCache();
      }
    }, 500);
    this.persistTimer.unref?.();
  }

  flushPersistedCache(): void {
    if (this.persistTimer) {
      clearTimeout(this.persistTimer);
      this.persistTimer = null;
    }
    if (this.persistDirty) {
      this.savePersistedCache();
    }
  }

  setBotLabel(botLabel: string | undefined): void {
    this.callbacks.botLabel = botLabel;
  }

  private setBoundedMapEntry<K, V>(map: Map<K, V>, key: K, value: V, maxSize = 500): void {
    if (map.has(key)) {
      map.delete(key);
    }
    map.set(key, value);
    while (map.size > maxSize) {
      const oldest = map.keys().next().value;
      if (oldest === undefined) break;
      map.delete(oldest);
    }
  }

  private addBoundedSetEntry(set: Set<string>, value: string, maxSize = 2000): void {
    if (set.has(value)) return;
    set.add(value);
    while (set.size > maxSize) {
      const oldest = set.values().next().value;
      if (oldest === undefined) break;
      set.delete(oldest);
    }
  }

  private async resolveGroupSubject(sock: WASocket, groupJid: string): Promise<string> {
    const cacheKey = canonicalizeGroupId(groupJid) || groupJid;
    if (this.groupSubjectCache.has(cacheKey)) {
      return this.groupSubjectCache.get(cacheKey)!;
    }
    const meta = await resolveGroupMetadataSafe(sock, groupJid);
    if (meta.metadataStatus === 'RESOLVED' && meta.subject) {
      this.setBoundedMapEntry(this.groupSubjectCache, cacheKey, meta.subject, 500);
      return meta.subject;
    }
    return meta.subject || 'Grup WhatsApp';
  }

  private formatPriorityForwardText(params: {
    displayName: string;
    chatLabel: string;
    timestampLabel: string;
    numberLabel?: string;
    recipientNumberLabel?: string;
    activityTag?: string;
    bodyText?: string;
  }): string {
    const lines = [
      `⭐ PRIORITAS - ${params.displayName}`,
      '',
      `Chat: ${params.chatLabel}`,
      `Jam: ${params.timestampLabel}`,
    ];
    if (params.numberLabel && params.numberLabel !== '-') {
      lines.push(`Sender Number: ${params.numberLabel}`);
    }
    if (params.recipientNumberLabel) {
      lines.push(`Recipient Number: ${params.recipientNumberLabel}`);
    }
    if (this.callbacks.botLabel) {
      lines.push(`Bot: ${this.callbacks.botLabel}`);
    }
    if (params.activityTag) {
      lines.push(`Status: ${params.activityTag}`);
    }
    if (params.bodyText && params.bodyText.length > 0) {
      lines.push('');
      lines.push(params.bodyText);
    }
    lines.push('');
    lines.push('CUYARA Assistant - @ITSME.CUYA');
    return lines.join('\n');
  }

  private isCrossBotDeduped(scopeKey: string): boolean {
    if (this.forwardedPriorityIds.has(scopeKey)) return true;
    if (this.callbacks.sharedForwardedDedup?.has(scopeKey)) return true;
    return false;
  }

  private markCrossBotDeduped(scopeKey: string): void {
    this.addBoundedSetEntry(this.forwardedPriorityIds, scopeKey, 2000);
    if (this.callbacks.sharedForwardedDedup) {
      this.callbacks.sharedForwardedDedup.add(scopeKey);
      if (this.callbacks.sharedForwardedDedup.size > 4000) {
        const first = this.callbacks.sharedForwardedDedup.values().next().value;
        if (first) this.callbacks.sharedForwardedDedup.delete(first);
      }
    }
  }

  private resolveSenderDisplay(
    msg: WAMessage,
    resolvedPnJids: string[] = []
  ): {
    senderJid: string;
    senderDigits: string;
    senderName: string;
  } {
    const keyCandidates = orderedKeyJids(msg.key);
    const pnCandidate =
      keyCandidates.find((j) => isPhoneNumberJid(j)) || resolvedPnJids[0] || '';
    const senderJid =
      pnCandidate ||
      msg.key.participantAlt ||
      msg.key.remoteJidAlt ||
      msg.key.participant ||
      msg.key.remoteJid ||
      'unknown';
    const senderDigits =
      extractJidDigits(pnCandidate) || extractCandidateDigits(msg.key)[0] || '';
    const knownContact = this.contactManager.getAll().find(
      (c) =>
        (senderDigits && c.phoneNumber === senderDigits) ||
        (senderJid !== 'unknown' && (c.jid === senderJid || areJidsSameUser(c.jid, senderJid))) ||
        (msg.key.remoteJid && c.jid === msg.key.remoteJid)
    );
    const safeContactName = sanitizeDisplayCandidate(knownContact?.name);
    const safePush = sanitizeDisplayCandidate(msg.pushName);
    const senderName =
      safeContactName ||
      safePush ||
      (senderDigits ? `+${senderDigits}` : 'Kontak WhatsApp');
    return { senderJid, senderDigits, senderName };
  }

  private async resolveSenderDisplayAsync(
    sock: WASocket | null | undefined,
    msg: WAMessage,
    preResolvedPnJids?: string[]
  ): Promise<{
    senderJid: string;
    senderDigits: string;
    senderName: string;
  }> {
    if (preResolvedPnJids && preResolvedPnJids.length > 0) {
      return this.resolveSenderDisplay(msg, preResolvedPnJids);
    }
    const directDigits = extractCandidateDigits(msg.key);
    if (directDigits.length > 0) {
      return this.resolveSenderDisplay(msg);
    }
    const identity = await resolveKeyIdentity(sock, msg.key);
    return this.resolveSenderDisplay(msg, identity.pnJids);
  }

  private formatNumberForForward(digitsOrJid: string): string {
    const cleanDigits = extractJidDigits(digitsOrJid);
    if (!cleanDigits) {
      return '-';
    }
    return this.configManager.get().sensorNomor
      ? maskPhoneNumber(cleanDigits, true)
      : cleanDigits;
  }

  private async downloadBufferedMedia(sock: WASocket, msg: WAMessage): Promise<Buffer | null> {
    const maxAttempts = 2;
    const reuploadFn =
      typeof sock?.updateMediaMessage === 'function'
        ? (m: WAMessage) => sock.updateMediaMessage(m)
        : undefined;

    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      try {
        const buf = await withScopedBaileysTempWorkspace(
          { feature: 'message-monitor-download', botId: this.callbacks.botId },
          async () =>
            this.callbacks.downloadMediaFn
              ? await this.callbacks.downloadMediaFn(msg, sock)
              : await downloadMediaMessage(
                  msg,
                  'buffer',
                  {},
                  reuploadFn
                    ? {
                        logger: this.baileysSilentLogger,
                        reuploadRequest: reuploadFn,
                      }
                    : undefined
                )
        );
        if (Buffer.isBuffer(buf) && buf.length > 0) {
          return buf;
        }
      } catch (err) {
        const reason = err instanceof Error ? err.message : 'Unknown download error';
        const lower = reason.toLowerCase();
        const isPermanent =
          lower.includes('401') ||
          lower.includes('403') ||
          lower.includes('404') ||
          lower.includes('410') ||
          lower.includes('gone');
        if (attempt >= maxAttempts || isPermanent) {
          this.logger.push(
            'WARN',
            'PRIORITY',
            `Gagal mengunduh buffer media (msgId=${msg.key.id || '-'}): ${reason}`
          );
          return null;
        }
        await new Promise((r) => setTimeout(r, 180));
        continue;
      }
      if (attempt < maxAttempts) {
        await new Promise((r) => setTimeout(r, 150));
      }
    }
    return null;
  }

  private async forwardPayload(
    sock: WASocket,
    targetJid: string,
    payload: AnyMessageContent
  ): Promise<string | null> {
    const sent = isBaileysMediaPayload(payload)
      ? await withScopedBaileysTempWorkspace(
          { feature: 'message-monitor-upload', botId: this.callbacks.botId },
          async () => await sock.sendMessage(targetJid, payload)
        )
      : await sock.sendMessage(targetJid, payload);
    const sentId = sent?.key?.id ?? null;
    this.callbacks.rememberSentId(sentId);
    this.callbacks.patchStats((prev) => ({
      ...prev,
      messagesOut: (prev.messagesOut ?? 0) + 1,
    }));
    return sentId;
  }

  async resolvePrioritySender(
    sock: WASocket | null | undefined,
    key: WAMessageKey | undefined,
    extraParticipant?: string | null
  ): Promise<{
    isPriority: boolean;
    matchedDigits: string;
    candidateDigits: string[];
    resolvedPnJids: string[];
  }> {
    return resolvePrioritySender(this.configManager.get(), key, sock, extraParticipant);
  }

  async resolveSenderDigits(
    sock: WASocket | null | undefined,
    key: WAMessageKey | undefined
  ): Promise<string> {
    const direct = extractCandidateDigits(key);
    if (direct[0]) return direct[0];
    const resolved = await resolveKeyIdentity(sock, key);
    return resolved.digits[0] ?? '';
  }

  cacheMessage(msg: WAMessage): { outcome: 'INSERTED' | 'SKIPPED'; reason?: string; evictedCount: number } {
    const id = msg.key.id;
    const remoteJid = msg.key.remoteJid || '';
    if (!id) return { outcome: 'SKIPPED', reason: 'NO_MESSAGE_ID', evictedCount: 0 };
    if (!msg.message) return { outcome: 'SKIPPED', reason: 'NO_MESSAGE_BODY', evictedCount: 0 };
    if (!remoteJid) return { outcome: 'SKIPPED', reason: 'NO_CHAT_ID', evictedCount: 0 };
    if (inspectProtocolOrEdit(msg.message, msg.key) !== null) {
      return { outcome: 'SKIPPED', reason: 'PROTOCOL_OR_EDIT', evictedCount: 0 };
    }

    const summary = extractMessageSummary(msg.message);
    if (
      summary.contentType === 'protocolMessage' ||
      summary.contentType === 'senderKeyDistributionMessage' ||
      summary.contentType === 'reactionMessage'
    ) {
      return { outcome: 'SKIPPED', reason: 'NON_USER_MESSAGE', evictedCount: 0 };
    }

    const { senderJid, senderDigits, senderName } = this.resolveSenderDisplay(msg);
    const timestampMs = extractEventTimestampMs(msg.messageTimestamp);

    if (this.messageCache.has(id)) {
      this.messageCache.delete(id);
    }
    this.messageCache.set(id, {
      id,
      remoteJid,
      senderJid,
      senderDigits,
      senderName,
      timestampMs,
      cachedAtMs: Date.now(),
      summary,
      rawMessage: msg,
    });

    let evictedCount = 0;
    while (this.messageCache.size > 600) {
      const oldestKey = this.messageCache.keys().next().value;
      if (oldestKey) {
        this.messageCache.delete(oldestKey);
        evictedCount += 1;
      } else break;
    }
    this.schedulePersistedCacheSave();
    return { outcome: 'INSERTED', evictedCount };
  }

  private normalizeComparableCacheJid(jid: string | null | undefined): string {
    const raw = String(jid ?? '').trim();
    if (!raw) return '';
    if (isGroupTransportJid(raw)) return raw.toLowerCase();
    try {
      return jidNormalizedUser(raw).toLowerCase();
    } catch {
      return raw.toLowerCase();
    }
  }

  inspectCacheLookup(
    messageId: string | null | undefined,
    options?: { expectedRemoteJid?: string; expectedRemoteJidAlt?: string; maxAgeMs?: number }
  ): {
    entry: CachedAuditMessage | null;
    missReason: 'HIT' | 'NOT_IN_CACHE' | 'EXPIRED' | 'NO_MEDIA_PAYLOAD' | 'JID_MISMATCH';
    ageMs?: number;
  } {
    const cleanId = String(messageId ?? '').trim();
    if (!cleanId) return { entry: null, missReason: 'NOT_IN_CACHE' };
    const entry = this.messageCache.get(cleanId);
    if (!entry) return { entry: null, missReason: 'NOT_IN_CACHE' };

    if (typeof options?.maxAgeMs === 'number' && Number.isFinite(options.maxAgeMs) && options.maxAgeMs > 0) {
      const referenceMs =
        typeof entry.cachedAtMs === 'number' && entry.cachedAtMs > 0
          ? entry.cachedAtMs
          : entry.timestampMs ?? 0;
      if (referenceMs <= 0 || Date.now() - referenceMs > options.maxAgeMs) {
        const ageMs = referenceMs > 0 ? Math.max(0, Date.now() - referenceMs) : undefined;
        this.messageCache.delete(cleanId);
        return { entry: null, missReason: 'EXPIRED', ageMs };
      }
    }

    if (options?.expectedRemoteJid) {
      const expectedCandidates = [
        this.normalizeComparableCacheJid(options.expectedRemoteJid),
        this.normalizeComparableCacheJid(options.expectedRemoteJidAlt),
      ].filter(Boolean);
      const entryCandidates = [
        this.normalizeComparableCacheJid(entry.remoteJid),
        this.normalizeComparableCacheJid(entry.rawMessage?.key?.remoteJidAlt),
      ].filter(Boolean);
      if (expectedCandidates.length === 0 || entryCandidates.length === 0) {
        return { entry: null, missReason: 'JID_MISMATCH' };
      }
      const matched = expectedCandidates.some((e) => entryCandidates.includes(e));
      if (!matched) {
        return { entry: null, missReason: 'JID_MISMATCH' };
      }
    }

    const referenceMs =
      typeof entry.cachedAtMs === 'number' && entry.cachedAtMs > 0
        ? entry.cachedAtMs
        : entry.timestampMs ?? 0;
    return {
      entry,
      missReason: 'HIT',
      ...(referenceMs > 0 ? { ageMs: Math.max(0, Date.now() - referenceMs) } : {}),
    };
  }

  getCachedMessage(
    messageId: string | null | undefined,
    options?: { expectedRemoteJid?: string; expectedRemoteJidAlt?: string; maxAgeMs?: number }
  ): CachedAuditMessage | null {
    return this.inspectCacheLookup(messageId, options).entry;
  }

  pruneExpiredCachedMessages(maxAgeMs: number): number {
    if (!Number.isFinite(maxAgeMs) || maxAgeMs <= 0) return 0;
    const now = Date.now();
    let removed = 0;
    for (const [id, entry] of this.messageCache.entries()) {
      const referenceMs =
        typeof entry.cachedAtMs === 'number' && entry.cachedAtMs > 0
          ? entry.cachedAtMs
          : entry.timestampMs ?? 0;
      if (referenceMs > 0 && now - referenceMs > maxAgeMs) {
        this.messageCache.delete(id);
        removed += 1;
      }
    }
    if (removed > 0) {
      this.schedulePersistedCacheSave();
    }
    return removed;
  }

  async handlePossibleProtocolOrEdit(sock: WASocket, msg: WAMessage): Promise<boolean> {
    if (!msg.message) return false;

    const inspected = inspectProtocolOrEdit(msg.message, msg.key);
    if (!inspected) return false;

    if (inspected.kind === 'REVOKE') {
      await this.processRevokedMessage(sock, inspected.targetKey, msg);
      return true;
    }

    if (inspected.kind === 'EDIT') {
      await this.processEditedMessage(sock, inspected.targetKey, inspected.editedContent, msg);
      return true;
    }

    return true;
  }

  async handleMessagesUpdate(sock: WASocket, updates: WAMessageUpdate[]): Promise<void> {
    for (const item of updates) {
      const key = item.key;
      const upd = item.update;
      if (!key?.id || !upd) continue;

      if (upd.messageStubType === WAMessageStubType.REVOKE || upd.message === null) {
        await this.processRevokedMessage(sock, key);
        continue;
      }

      if (upd.message) {
        const inspected = inspectProtocolOrEdit(upd.message, key);
        if (inspected?.kind === 'EDIT') {
          await this.processEditedMessage(sock, inspected.targetKey, inspected.editedContent);
        } else if (inspected?.kind === 'REVOKE') {
          await this.processRevokedMessage(sock, inspected.targetKey);
        } else if (!inspected) {
          const cached = this.messageCache.get(key.id);
          const candidateSummary = extractMessageSummary(upd.message);
          if (
            cached &&
            candidateSummary.contentType !== 'protocolMessage' &&
            candidateSummary.contentType !== 'reactionMessage' &&
            candidateSummary.text &&
            candidateSummary.text !== cached.summary.text
          ) {
            await this.processEditedMessage(sock, key, upd.message);
          }
        }
      }
    }
  }

  private async resolveKeysPriorityAndDigits(
    sock: WASocket,
    config: AutoReadStoryConfig,
    keys: Array<WAMessageKey | undefined>
  ): Promise<{
    isPriority: boolean;
    matchedDigits: string;
    senderDigits: string;
    resolvedPnJids: string[];
  }> {
    let matchedDigits = '';
    let senderDigits = '';
    const pnJids: string[] = [];

    for (const key of keys) {
      if (!key) continue;
      const res = await resolvePrioritySender(config, key, sock);
      pnJids.push(...res.resolvedPnJids);
      if (!senderDigits && res.candidateDigits[0]) {
        senderDigits = res.candidateDigits[0];
      }
      if (!senderDigits && (config.priorityNumbers?.length ?? 0) === 0) {
        const identity = await resolveKeyIdentity(sock, key);
        pnJids.push(...identity.pnJids);
        if (identity.digits[0]) {
          senderDigits = identity.digits[0];
        }
      }
      if (res.isPriority) {
        matchedDigits = res.matchedDigits;
        break;
      }
    }

    return {
      isPriority: Boolean(matchedDigits),
      matchedDigits,
      senderDigits: matchedDigits || senderDigits,
      resolvedPnJids: Array.from(new Set(pnJids)),
    };
  }

  private async processRevokedMessage(
    sock: WASocket,
    targetKey: WAMessageKey,
    actorMsg?: WAMessage
  ): Promise<void> {
    const targetId = targetKey.id;
    if (!targetId || this.handledRevokeIds.has(targetId)) return;

    const config = this.configManager.get();
    const cached = this.messageCache.get(targetId);
    const resolved = await this.resolveKeysPriorityAndDigits(sock, config, [
      targetKey,
      actorMsg?.key,
      cached?.rawMessage.key,
    ]);
    const isPriority = resolved.isPriority;
    const senderDigitsPre = cached?.senderDigits || resolved.senderDigits;
    const prioFlags =
      isPriority && senderDigitsPre ? this.callbacks.getPriorityFlags?.(senderDigitsPre) : undefined;
    const allowPriorityDelete = Boolean(
      isPriority && (!prioFlags || (prioFlags.enabled && prioFlags.forwardAntiDelete))
    );

    const targetRemoteJid = cached?.remoteJid || targetKey.remoteJid || actorMsg?.key.remoteJid || '';
    const groupAntiDeleteOn =
      targetRemoteJid.endsWith('@g.us') &&
      Boolean(this.callbacks.isGroupAntiDeleteEnabled?.(targetRemoteJid));

    if (!config.antiDeleteMessage && !allowPriorityDelete && !groupAntiDeleteOn) {
      return;
    }

    const destJid = this.callbacks.resolveDestination
      ? this.callbacks.resolveDestination(sock, {
          pluginId: 'anti-delete',
          contactDigits: senderDigitsPre,
          category: isPriority ? 'PRIORITY' : 'SECURITY',
          fallbackCategory: 'SECURITY',
        })
      : resolveForwardDestinationJid(sock, config);
    if (!destJid && !groupAntiDeleteOn) return;

    // Do not intercept revocations inside the forwarding destination chat itself from owner
    if (
      destJid &&
      targetKey.fromMe &&
      (targetKey.remoteJid === destJid ||
        resolved.resolvedPnJids.some((pn) => areJidsSameUser(pn, destJid)))
    ) {
      return;
    }

    this.addBoundedSetEntry(this.handledRevokeIds, targetId, 2000);

    const senderDigits = senderDigitsPre;
    const senderName =
      cached?.senderName ||
      sanitizeDisplayCandidate(actorMsg?.pushName) ||
      (senderDigits ? `+${senderDigits}` : 'Kontak WhatsApp');
    const remoteJid = cached?.remoteJid || targetKey.remoteJid || actorMsg?.key.remoteJid || '';
    const isGroupChat = remoteJid.endsWith('@g.us');
    const groupSubject = isGroupChat ? await this.resolveGroupSubject(sock, remoteJid) : '';
    const chatScope =
      remoteJid === 'status@broadcast'
        ? 'Story WA'
        : isGroupChat
        ? `Grup (${groupSubject})`
        : 'Pribadi';
    const timeLabel = formatReadableTime(
      cached ? cached.timestampMs : extractEventTimestampMs(actorMsg?.messageTimestamp)
    );
    const numberLabel = this.formatNumberForForward(senderDigits || remoteJid);

    const deletedBody = !cached
      ? 'Isi Asli: (Pesan dihapus sebelum sempat ter-cache di sesi runtime ini)'
      : cached.summary.text
      ? cached.summary.text
      : !cached.summary.mediaKind
      ? `Tipe Pesan: ${cached.summary.contentType}`
      : '';

    const caption = isPriority
      ? this.formatPriorityForwardText({
          displayName: senderName,
          chatLabel: chatScope,
          timestampLabel: timeLabel,
          numberLabel,
          activityTag: 'ANTI-DELETE (Pesan Dihapus)',
          bodyText: deletedBody,
        })
      : [
          '🗑️ *[ANTI-DELETE PESAN]*',
          `Nama: ${senderName}`,
          `Nomor: ${numberLabel}`,
          `Sumber: ${chatScope}`,
          `Waktu: ${timeLabel}`,
          ...(deletedBody ? [deletedBody] : []),
        ].join('\n');

    const notifyGroupAntiDeleteCapture = () => {
      if (!this.callbacks.onAntiDeleteCaptured || !remoteJid) return;
      const preview = cached?.summary.text
        ? cached.summary.text.slice(0, 300)
        : cached?.summary.mediaKind
          ? `[Media ${cached.summary.mediaKind}]`
          : '(Pesan dihapus sebelum sempat ter-cache)';
      try {
        this.callbacks.onAntiDeleteCaptured({
          groupJid: remoteJid,
          groupSubject: isGroupChat ? groupSubject : 'Pribadi',
          messageId: targetKey.id || `del_${Date.now().toString(36)}`,
          senderJid: cached?.senderJid || targetKey.participant || senderDigits || remoteJid,
          senderName,
          messageType: cached?.summary.mediaKind || cached?.summary.contentType || 'UNKNOWN',
          contentType: cached?.summary.contentType || cached?.summary.mediaKind || 'UNKNOWN',
          contentPreview: preview,
          hasMedia: Boolean(cached?.summary.mediaKind),
          deletedAtMs: Date.now(),
        });
      } catch {
        // Non-fatal capture hook error
      }
    };

    if (!cached) {
      try {
        if (destJid) {
          await this.forwardPayload(sock, destJid, { text: caption });
        }
        notifyGroupAntiDeleteCapture();
        this.callbacks.patchStats((prev) => ({
          ...prev,
          deletedCaptured: (prev.deletedCaptured ?? 0) + 1,
        }));
        this.logger.push(
          'SUCCESS',
          'ANTI_DELETE',
          `Pesan dihapus terdeteksi (msgId=${targetId}, sumber=${chatScope}) & laporan diteruskan.`
        );
      } catch (err) {
        const reason = err instanceof Error ? err.message : 'Unknown error';
        this.logger.push('ERROR', 'ANTI_DELETE', `Gagal meneruskan laporan Anti-Delete (${chatScope}): ${reason}`);
      }
      return;
    }

    let sentMedia = false;

    try {
      if (destJid && cached.summary.mediaKind) {
        const mediaBuf = await this.downloadBufferedMedia(sock, cached.rawMessage);
        if (mediaBuf) {
          if (cached.summary.mediaKind === 'IMAGE') {
            await this.forwardPayload(sock, destJid, {
              image: mediaBuf,
              caption,
              mimetype: cached.summary.mimeType,
            });
            sentMedia = true;
          } else if (cached.summary.mediaKind === 'VIDEO') {
            await this.forwardPayload(sock, destJid, {
              video: mediaBuf,
              caption,
              mimetype: cached.summary.mimeType,
              gifPlayback: Boolean(cached.summary.gifPlayback),
            });
            sentMedia = true;
          } else if (cached.summary.mediaKind === 'AUDIO') {
            await this.forwardPayload(sock, destJid, { text: caption });
            await this.forwardPayload(sock, destJid, {
              audio: mediaBuf,
              mimetype: cached.summary.mimeType,
              ptt: Boolean(cached.summary.ptt),
            });
            sentMedia = true;
          } else if (cached.summary.mediaKind === 'STICKER') {
            await this.forwardPayload(sock, destJid, { text: caption });
            await this.forwardPayload(sock, destJid, { sticker: mediaBuf });
            sentMedia = true;
          } else if (cached.summary.mediaKind === 'DOCUMENT') {
            await this.forwardPayload(sock, destJid, {
              document: mediaBuf,
              fileName: cached.summary.fileName || 'dokumen',
              mimetype: cached.summary.mimeType,
              caption,
            });
            sentMedia = true;
          }
        }
      }

      if (destJid && !sentMedia) {
        await this.forwardPayload(sock, destJid, { text: caption });
      }
      notifyGroupAntiDeleteCapture();

      this.callbacks.patchStats((prev) => ({
        ...prev,
        deletedCaptured: (prev.deletedCaptured ?? 0) + 1,
      }));
      this.logger.push(
        'SUCCESS',
        'ANTI_DELETE',
        `Pesan terhapus dari ${senderName.replace(/\d{6,}/g, '[redacted]')} berhasil dipulihkan & diteruskan (media=${String(sentMedia)}).`
      );
    } catch (err) {
      const reason = err instanceof Error ? err.message : 'Unknown error';
      this.logger.push(
        'ERROR',
        'ANTI_DELETE',
        `Gagal meneruskan pesan terhapus dari ${senderName.replace(/\d{6,}/g, '[redacted]')}: ${reason}`
      );
    }
  }

  private async processEditedMessage(
    sock: WASocket,
    targetKey: WAMessageKey,
    editedMessage: proto.IMessage,
    actorMsg?: WAMessage
  ): Promise<void> {
    const targetId = targetKey.id;
    if (!targetId) return;

    const newSummary = extractMessageSummary(editedMessage);
    const dedupKey = `${targetId}:${newSummary.contentType}:${newSummary.text}`;
    if (this.handledEditKeys.has(dedupKey)) return;

    const config = this.configManager.get();
    const cached = this.messageCache.get(targetId);
    const resolved = await this.resolveKeysPriorityAndDigits(sock, config, [
      targetKey,
      actorMsg?.key,
      cached?.rawMessage.key,
    ]);
    const isPriority = resolved.isPriority;
    const senderDigitsPre = cached?.senderDigits || resolved.senderDigits;
    const prioFlags =
      isPriority && senderDigitsPre ? this.callbacks.getPriorityFlags?.(senderDigitsPre) : undefined;
    const allowPriorityEdit = Boolean(
      isPriority && (!prioFlags || (prioFlags.enabled && prioFlags.forwardAntiEdit))
    );

    if (!config.antiEditMessage && !allowPriorityEdit) {
      return;
    }

    const destJid = this.callbacks.resolveDestination
      ? this.callbacks.resolveDestination(sock, {
          pluginId: 'anti-edit',
          contactDigits: senderDigitsPre,
          category: isPriority ? 'PRIORITY' : 'SECURITY',
          fallbackCategory: 'SECURITY',
        })
      : resolveForwardDestinationJid(sock, config);
    if (!destJid) return;
    if (
      targetKey.fromMe &&
      (targetKey.remoteJid === destJid ||
        resolved.resolvedPnJids.some((pn) => areJidsSameUser(pn, destJid)))
    ) {
      return;
    }

    this.addBoundedSetEntry(this.handledEditKeys, dedupKey, 2000);

    const oldText = cached?.summary.text || '(Tidak tercatat di cache)';
    const newText = newSummary.text || '(Kosong)';

    if (cached) {
      cached.summary = { ...cached.summary, text: newText };
      this.savePersistedCache();
    }

    const senderDigits = senderDigitsPre;
    const senderName =
      cached?.senderName ||
      sanitizeDisplayCandidate(actorMsg?.pushName) ||
      (senderDigits ? `+${senderDigits}` : 'Kontak WhatsApp');
    const remoteJid = cached?.remoteJid || targetKey.remoteJid || actorMsg?.key.remoteJid || '';
    const isGroupChat = remoteJid.endsWith('@g.us');
    const groupSubject = isGroupChat ? await this.resolveGroupSubject(sock, remoteJid) : '';
    const chatScope = isGroupChat ? `Grup (${groupSubject})` : 'Pribadi';
    const timeLabel = formatReadableTime(Date.now());
    const numberLabel = this.formatNumberForForward(senderDigits || remoteJid);

    const report = isPriority
      ? this.formatPriorityForwardText({
          displayName: senderName,
          chatLabel: chatScope,
          timestampLabel: timeLabel,
          numberLabel,
          activityTag: 'ANTI-EDIT (Pesan Diedit)',
          bodyText: `Sebelum:\n${oldText}\n\nSesudah:\n${newText}`,
        })
      : [
          '✏️ *[ANTI-EDIT PESAN]*',
          `Nama: ${senderName}`,
          `Nomor: ${numberLabel}`,
          `Sumber: ${chatScope}`,
          `Waktu Edit: ${timeLabel}`,
          '',
          `Sebelum:\n${oldText}`,
          '',
          `Sesudah:\n${newText}`,
        ].join('\n');

    try {
      await this.forwardPayload(sock, destJid, { text: report });
      this.callbacks.patchStats((prev) => ({
        ...prev,
        editedCaptured: (prev.editedCaptured ?? 0) + 1,
      }));
      this.logger.push(
        cached ? 'SUCCESS' : 'WARN',
        'ANTI_EDIT',
        `Edit pesan dari ${senderName.replace(/\d{6,}/g, '[redacted]')} terdeteksi & diteruskan (cacheHit=${String(Boolean(cached))}).`
      );
    } catch (err) {
      const reason = err instanceof Error ? err.message : 'Unknown error';
      this.logger.push(
        'ERROR',
        'ANTI_EDIT',
        `Gagal meneruskan laporan edit pesan dari ${senderName.replace(/\d{6,}/g, '[redacted]')}: ${reason}`
      );
    }
  }

  private async forwardPriorityMessageContent(
    sock: WASocket,
    msg: WAMessage,
    destJid: string,
    summary: ExtractedMessageSummary,
    caption: string
  ): Promise<boolean> {
    let forwardedWithMedia = false;
    if (summary.mediaKind) {
      const mediaBuf = await this.downloadBufferedMedia(sock, msg);
      if (mediaBuf) {
        if (summary.mediaKind === 'IMAGE') {
          await this.forwardPayload(sock, destJid, {
            image: mediaBuf,
            caption,
            mimetype: summary.mimeType,
          });
          forwardedWithMedia = true;
        } else if (summary.mediaKind === 'VIDEO') {
          await this.forwardPayload(sock, destJid, {
            video: mediaBuf,
            caption,
            mimetype: summary.mimeType,
            gifPlayback: Boolean(summary.gifPlayback),
          });
          forwardedWithMedia = true;
        } else if (summary.mediaKind === 'AUDIO') {
          await this.forwardPayload(sock, destJid, { text: caption });
          await this.forwardPayload(sock, destJid, {
            audio: mediaBuf,
            mimetype: summary.mimeType,
            ptt: Boolean(summary.ptt),
          });
          forwardedWithMedia = true;
        } else if (summary.mediaKind === 'STICKER') {
          await this.forwardPayload(sock, destJid, { text: caption });
          await this.forwardPayload(sock, destJid, { sticker: mediaBuf });
          forwardedWithMedia = true;
        } else if (summary.mediaKind === 'DOCUMENT') {
          await this.forwardPayload(sock, destJid, {
            document: mediaBuf,
            fileName: summary.fileName || 'dokumen',
            mimetype: summary.mimeType,
            caption,
          });
          forwardedWithMedia = true;
        }
      }
    }

    if (!forwardedWithMedia) {
      await this.forwardPayload(sock, destJid, { text: caption });
    }
    return forwardedWithMedia;
  }

  async handlePriorityPersonalChat(sock: WASocket, msg: WAMessage): Promise<void> {
    if (!msg.message || msg.key.fromMe) return;
    const remoteJid = msg.key.remoteJid || '';
    if (
      !remoteJid ||
      remoteJid === 'status@broadcast' ||
      isJidStatusBroadcast(remoteJid) ||
      isJidGroup(remoteJid) ||
      remoteJid.endsWith('@g.us') ||
      isJidBroadcast(remoteJid) ||
      isJidNewsletter(remoteJid)
    ) {
      return;
    }
    if (inspectProtocolOrEdit(msg.message, msg.key) !== null) {
      return;
    }

    const msgId = msg.key.id || `prio_chat_${Date.now()}`;
    if (this.forwardedPriorityIds.has(msgId)) return;

    const config = this.configManager.get();
    const { isPriority, matchedDigits, resolvedPnJids } = await resolvePrioritySender(
      config,
      msg.key,
      sock
    );
    if (!isPriority) return;

    const prioFlags = this.callbacks.getPriorityFlags?.(matchedDigits);
    if (prioFlags && (!prioFlags.enabled || !prioFlags.forwardPersonalChat)) {
      return;
    }

    const destJid = this.callbacks.resolveDestination
      ? this.callbacks.resolveDestination(sock, {
          pluginId: 'priority-monitor',
          contactDigits: matchedDigits,
          category: 'PRIORITY',
          fallbackCategory: 'SECURITY',
        })
      : resolveForwardDestinationJid(sock, config);
    if (
      !destJid ||
      destJid === remoteJid ||
      areJidsSameUser(destJid, remoteJid) ||
      resolvedPnJids.some((pn) => areJidsSameUser(destJid, pn))
    ) {
      return;
    }

    const crossBotKey = `prio:${destJid}:${msgId}`;
    if (this.isCrossBotDeduped(crossBotKey)) return;

    const summary = extractMessageSummary(msg.message);
    if (prioFlags?.mediaOnly && !summary.mediaKind) {
      return;
    }

    this.addBoundedSetEntry(this.forwardedPriorityIds, msgId, 2000);
    this.markCrossBotDeduped(crossBotKey);

    const { senderName, senderDigits } = await this.resolveSenderDisplayAsync(
      sock,
      msg,
      resolvedPnJids
    );
    const numberLabel = this.formatNumberForForward(matchedDigits || senderDigits || remoteJid);
    const timeLabel = formatReadableTime(extractEventTimestampMs(msg.messageTimestamp));

    const botDigits = sock?.user?.id ? extractJidDigits(sock.user.id) : '';
    const recipientNumberLabel = botDigits
      ? `+${this.formatNumberForForward(botDigits)}`
      : 'Tidak tersedia';

    const caption = this.formatPriorityForwardText({
      displayName: senderName,
      chatLabel: 'Pribadi',
      timestampLabel: timeLabel,
      numberLabel: numberLabel && numberLabel !== '-' ? (numberLabel.startsWith('+') ? numberLabel : `+${numberLabel}`) : 'Tidak tersedia',
      recipientNumberLabel,
      bodyText: summary.text,
    });

    try {
      await this.forwardPriorityMessageContent(sock, msg, destJid, summary, caption);

      this.callbacks.patchStats((prev) => ({
        ...prev,
        priorityForwarded: (prev.priorityForwarded ?? 0) + 1,
      }));
      this.logger.push(
        'SUCCESS',
        'PRIORITY',
        `Chat personal dari kontak prioritas "${senderName.replace(/\d{6,}/g, '[redacted]')}" diteruskan ke tujuan aktif.`
      );
    } catch (err) {
      const reason = err instanceof Error ? err.message : 'Unknown error';
      this.logger.push(
        'ERROR',
        'PRIORITY',
        `Gagal meneruskan chat personal prioritas "${senderName.replace(/\d{6,}/g, '[redacted]')}": ${reason}`
      );
    }
  }

  async handlePriorityGroupChat(sock: WASocket, msg: WAMessage): Promise<void> {
    if (!msg.message || msg.key.fromMe) return;
    const remoteJid = msg.key.remoteJid || '';
    if (!remoteJid || (!isJidGroup(remoteJid) && !remoteJid.endsWith('@g.us'))) {
      return;
    }
    if (inspectProtocolOrEdit(msg.message, msg.key) !== null) {
      return;
    }

    const msgId = msg.key.id || `prio_grp_${Date.now()}`;
    const localKey = `grp:${remoteJid}:${msgId}`;
    if (this.forwardedPriorityIds.has(localKey)) return;

    // Strictly resolve sender from participant / participantAlt / LID mapping — NEVER forward non-priority members
    const config = this.configManager.get();
    const participantKey: WAMessageKey = {
      participant: msg.key.participant,
      participantAlt: msg.key.participantAlt,
      id: msg.key.id,
      fromMe: msg.key.fromMe,
    };
    const { isPriority, matchedDigits, resolvedPnJids } = await resolvePrioritySender(
      config,
      participantKey,
      sock,
      (msg as { participant?: string }).participant
    );
    if (!isPriority) return;

    const prioFlags = this.callbacks.getPriorityFlags?.(matchedDigits);
    if (prioFlags && !prioFlags.enabled) {
      return;
    }

    const destJid = this.callbacks.resolveDestination
      ? this.callbacks.resolveDestination(sock, {
          pluginId: 'priority-monitor',
          contactDigits: matchedDigits,
          category: 'PRIORITY',
          fallbackCategory: 'SECURITY',
        })
      : resolveForwardDestinationJid(sock, config);
    if (
      !destJid ||
      destJid === remoteJid ||
      areJidsSameUser(destJid, remoteJid)
    ) {
      return;
    }

    const crossBotKey = `prio:${destJid}:${remoteJid}:${msgId}`;
    if (this.isCrossBotDeduped(crossBotKey)) return;

    const summary = extractMessageSummary(msg.message);
    if (prioFlags?.mediaOnly && !summary.mediaKind) {
      return;
    }

    this.addBoundedSetEntry(this.forwardedPriorityIds, localKey, 2000);
    this.markCrossBotDeduped(crossBotKey);

    const { senderName, senderDigits } = await this.resolveSenderDisplayAsync(
      sock,
      msg,
      resolvedPnJids
    );
    const groupSubject = await this.resolveGroupSubject(sock, remoteJid);
    const numberLabel = this.formatNumberForForward(matchedDigits || senderDigits);
    const timeLabel = formatReadableTime(extractEventTimestampMs(msg.messageTimestamp));

    const caption = this.formatPriorityForwardText({
      displayName: senderName,
      chatLabel: `Grup (${groupSubject})`,
      timestampLabel: timeLabel,
      numberLabel,
      bodyText: summary.text,
    });

    try {
      await this.forwardPriorityMessageContent(sock, msg, destJid, summary, caption);

      this.callbacks.patchStats((prev) => ({
        ...prev,
        priorityForwarded: (prev.priorityForwarded ?? 0) + 1,
      }));
      this.logger.push(
        'SUCCESS',
        'PRIORITY',
        `Chat grup dari kontak prioritas "${senderName.replace(/\d{6,}/g, '[redacted]')}" di "${groupSubject}" diteruskan.`
      );
    } catch (err) {
      const reason = err instanceof Error ? err.message : 'Unknown error';
      this.logger.push(
        'ERROR',
        'PRIORITY',
        `Gagal meneruskan chat grup prioritas di "${groupSubject}": ${reason}`
      );
    }
  }

  private normalizeMonitorStoryDestJid(destJid: string | null | undefined): string {
    if (!destJid || typeof destJid !== 'string') return '';
    const trimmed = destJid.trim();
    if (!trimmed || !trimmed.includes('@')) return '';
    try {
      return jidNormalizedUser(trimmed).toLowerCase();
    } catch {
      return trimmed.toLowerCase();
    }
  }

  private sanitizeMonitorStoryText(raw: unknown): string {
    return sanitizeLogText(String(raw ?? 'none'))
      .replace(/\d{6,}/g, (m) => maskPhoneNumber(m, true))
      .replace(/[\r\n()]+/g, ' ')
      .trim()
      .slice(0, 180) || 'none';
  }

  private isAmbiguousMonitorSendError(err: unknown): boolean {
    const rec = (err && typeof err === 'object' ? err : {}) as {
      code?: unknown;
      statusCode?: unknown;
      ambiguous?: unknown;
      output?: { statusCode?: unknown };
    };
    const statusNum = Number(rec.output?.statusCode ?? rec.statusCode ?? NaN);
    if (statusNum === 400 || statusNum === 401 || statusNum === 403 || statusNum === 404 || statusNum === 410) {
      return false;
    }
    if (rec.ambiguous === true) return true;
    const codeStr = String(rec.code ?? '').toUpperCase();
    if (
      codeStr === 'ETIMEDOUT' ||
      codeStr === 'ESOCKETTIMEDOUT' ||
      codeStr === 'ERR_ACK_TIMEOUT' ||
      codeStr === 'UND_ERR_BODY_TIMEOUT' ||
      statusNum === 408
    ) {
      return true;
    }
    const msg = (err instanceof Error ? err.message : String(err ?? '')).toLowerCase();
    return (
      msg.includes('etimedout') ||
      msg.includes('timed out') ||
      msg.includes('ack timeout') ||
      msg.includes('ack_timeout') ||
      msg.includes('response lost') ||
      msg.includes('receipt timeout') ||
      msg.includes('ambiguous') ||
      msg.includes('socket closed after write') ||
      msg.includes('stream ended after send')
    );
  }

  private isPermanentMonitorSendError(err: unknown): boolean {
    const rec = (err && typeof err === 'object' ? err : {}) as {
      statusCode?: unknown;
      output?: { statusCode?: unknown };
    };
    const code = Number(rec.output?.statusCode ?? rec.statusCode ?? NaN);
    if (code === 400 || code === 401 || code === 403 || code === 404 || code === 410) {
      return true;
    }
    const msg = (err instanceof Error ? err.message : String(err ?? '')).toLowerCase();
    return (
      msg.includes('400') ||
      msg.includes('401') ||
      msg.includes('403') ||
      msg.includes('404') ||
      msg.includes('forbidden') ||
      msg.includes('unauthorized') ||
      msg.includes('not-acceptable') ||
      msg.includes('not registered') ||
      msg.includes('invalid jid') ||
      msg.includes('blocked')
    );
  }

  private formatPriorityStoryTrace(params: {
    event:
      | 'STORY_FORWARD_LOCK_ACQUIRED'
      | 'STORY_FORWARD_DUPLICATE_BLOCKED'
      | 'STORY_FORWARD_STARTED'
      | 'STORY_FORWARD_SUCCESS'
      | 'STORY_FORWARD_FAILED'
      | 'STORY_FORWARD_AMBIGUOUS';
    detail: string;
    traceId: string;
    storyKey: string;
    msgId: string;
    source: string;
    state: string;
    reason: string;
  }): string {
    const rawBot = String(this.callbacks.botId || 'default').trim() || 'default';
    const safeBot = rawBot.replace(/\d{6,}/g, (m) => maskPhoneNumber(m, true)).replace(/[^a-zA-Z0-9_.*-]/g, '_').slice(0, 48) || 'default';
    const safeMsgId = String(params.msgId || 'unknown').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 96) || 'unknown';
    return `[${params.event}] ${this.sanitizeMonitorStoryText(params.detail)} (traceId=${params.traceId}, botId=${safeBot}, storyKey=${this.sanitizeMonitorStoryText(params.storyKey)}, msgId=${safeMsgId}, source=${this.sanitizeMonitorStoryText(params.source).replace(/\s+/g, '_')}, priority=true, priorityClass=priority, state=${params.state}, reason=${this.sanitizeMonitorStoryText(params.reason)}).`;
  }

  async handlePriorityStory(
    sock: WASocket,
    msg: WAMessage,
    alreadyForwardedMedia: {
      kind: 'IMAGE' | 'VIDEO' | 'AUDIO';
      caption?: string;
      fileName: string;
      buffer?: Buffer;
      mimeType?: string;
      gifPlayback?: boolean;
      ptt?: boolean;
      forwardedDestJids?: string[];
      traceId?: string;
      canonicalStoryKey?: string;
      safeStoryKey?: string;
      outcomeState?: string;
      ambiguous?: boolean;
      downloadMediaEnabled?: boolean;
    } | null,
    dispatchContext?: {
      traceId?: string;
      botId?: string;
      canonicalStoryKey?: string;
      safeStoryKey?: string;
      source?: string;
      downloadMediaEnabled?: boolean;
      forwardedDestJids?: string[];
      outcomeState?: string;
      ambiguous?: boolean;
    }
  ): Promise<{ duplicateBlockedSameDest?: boolean; forwarded?: boolean }> {
    const config = this.configManager.get();
    const { isPriority, matchedDigits, resolvedPnJids } = await resolvePrioritySender(
      config,
      msg.key,
      sock,
      (msg as { participant?: string }).participant
    );
    if (!isPriority) return { duplicateBlockedSameDest: false, forwarded: false };

    const prioFlags = this.callbacks.getPriorityFlags?.(matchedDigits);
    if (prioFlags && (!prioFlags.enabled || !prioFlags.forwardStory)) {
      return { duplicateBlockedSameDest: false, forwarded: false };
    }

    const msgId = msg.key.id || `prio_story_${Date.now()}`;
    const botId = this.callbacks.botId || dispatchContext?.botId || 'default';
    const traceId =
      dispatchContext?.traceId ||
      alreadyForwardedMedia?.traceId ||
      `st_${msgId.replace(/[^a-zA-Z0-9_-]/g, '').slice(-8) || 'prio'}`;
    const safeBot = botId.replace(/\d{6,}/g, (m) => maskPhoneNumber(m, true)).replace(/[^a-zA-Z0-9_.*-]/g, '_');
    const safeMsgId = msgId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 96);
    const storyKey =
      dispatchContext?.safeStoryKey ||
      alreadyForwardedMedia?.safeStoryKey ||
      `stkey:${safeBot}:${safeMsgId}`;
    const source = dispatchContext?.source || 'priority_monitor';

    const destJid = this.callbacks.resolveDestination
      ? this.callbacks.resolveDestination(sock, {
          pluginId: 'priority-monitor',
          contactDigits: matchedDigits,
          category: 'STORY',
          fallbackCategory: 'PRIORITY',
        })
      : resolveForwardDestinationJid(sock, config);
    if (!destJid) {
      return { duplicateBlockedSameDest: false, forwarded: false };
    }

    const normDest = this.normalizeMonitorStoryDestJid(destJid);
    const downloaderForwardedDests = Array.from(
      new Set([
        ...(alreadyForwardedMedia?.forwardedDestJids ?? []),
        ...(dispatchContext?.forwardedDestJids ?? []),
      ])
    );
    const alreadyForwardedSameDest = downloaderForwardedDests.some((d) => {
      if (!d) return false;
      const nd = this.normalizeMonitorStoryDestJid(d);
      return (normDest && nd === normDest) || areJidsSameUser(d, destJid);
    });
    const downloaderAlreadyCompletedToPrimary =
      dispatchContext?.outcomeState === 'SENT' &&
      downloaderForwardedDests.length > 0 &&
      (alreadyForwardedSameDest || downloaderForwardedDests.some((d) => areJidsSameUser(d, sock.user?.id)));
    if (alreadyForwardedSameDest || downloaderAlreadyCompletedToPrimary) {
      this.logger.push(
        'INFO',
        'PRIORITY',
        this.formatPriorityStoryTrace({
          event: 'STORY_FORWARD_DUPLICATE_BLOCKED',
          detail: 'Story prioritas sudah diteruskan oleh story-downloader ke tujuan yang sama — pengiriman kedua diblokir',
          traceId,
          storyKey,
          msgId,
          source: 'priority_monitor',
          state: 'SENT',
          reason: alreadyForwardedSameDest
            ? 'already_forwarded_same_destination'
            : 'already_forwarded_primary_story_sent',
        })
      );
      return { duplicateBlockedSameDest: true, forwarded: false };
    }

    if (dispatchContext?.ambiguous || alreadyForwardedMedia?.ambiguous) {
      this.logger.push(
        'WARN',
        'PRIORITY',
        this.formatPriorityStoryTrace({
          event: 'STORY_FORWARD_DUPLICATE_BLOCKED',
          detail: 'Pengiriman monitor prioritas diblokir karena status pengiriman sebelumnya ambigu',
          traceId,
          storyKey,
          msgId,
          source: 'priority_monitor',
          state: dispatchContext?.outcomeState || alreadyForwardedMedia?.outcomeState || 'RETRYABLE_FAILURE',
          reason: 'ambiguous_previous_send_no_blind_retry',
        })
      );
      return { duplicateBlockedSameDest: false, forwarded: false };
    }

    const lockKey = `${botId}:${safeMsgId}:${normDest || destJid}`;
    if (this.inFlightPriorityStoryLocks.has(lockKey)) {
      this.logger.push(
        'INFO',
        'PRIORITY',
        this.formatPriorityStoryTrace({
          event: 'STORY_FORWARD_DUPLICATE_BLOCKED',
          detail: 'Lock monitor story prioritas sedang dipegang worker lain',
          traceId,
          storyKey,
          msgId,
          source: 'priority_monitor',
          state: 'SENDING',
          reason: 'active_priority_forward_lock_held',
        })
      );
      return { duplicateBlockedSameDest: false, forwarded: false };
    }

    const dedupKey = `story:${safeMsgId}`;
    const destDedupKey = `story:${normDest || destJid}:${safeMsgId}`;
    const crossBotKey = `prio:${normDest || destJid}:story:${safeMsgId}`;
    const crossBotLegacyKey = `prio:${destJid}:story:${safeMsgId}`;
    const crossStoryKey = `story:${destJid}:${safeMsgId}`;
    if (
      this.forwardedPriorityIds.has(dedupKey) ||
      this.forwardedPriorityIds.has(destDedupKey) ||
      this.isCrossBotDeduped(crossBotKey) ||
      this.isCrossBotDeduped(crossBotLegacyKey) ||
      this.isCrossBotDeduped(crossStoryKey)
    ) {
      this.logger.push(
        'INFO',
        'PRIORITY',
        this.formatPriorityStoryTrace({
          event: 'STORY_FORWARD_DUPLICATE_BLOCKED',
          detail: 'Story prioritas sudah pernah diteruskan ke tujuan yang sama (dedup cache)',
          traceId,
          storyKey,
          msgId,
          source: 'priority_monitor',
          state: 'SENT',
          reason: 'priority_dedup_cache_hit',
        })
      );
      return { duplicateBlockedSameDest: false, forwarded: false };
    }

    const externalCheck = this.callbacks.isStoryDestAlreadyHandledOrLocked?.(msgId, destJid);
    if (externalCheck?.blocked) {
      this.logger.push(
        'INFO',
        'PRIORITY',
        this.formatPriorityStoryTrace({
          event: 'STORY_FORWARD_DUPLICATE_BLOCKED',
          detail: 'Story prioritas diblokir lifecycle ledger per-bot',
          traceId,
          storyKey,
          msgId,
          source: 'priority_monitor',
          state: externalCheck.state || 'SENT',
          reason: externalCheck.reason || 'lifecycle_blocked',
        })
      );
      return {
        duplicateBlockedSameDest: externalCheck.state === 'SENT',
        forwarded: false,
      };
    }

    this.inFlightPriorityStoryLocks.add(lockKey);
    this.logger.push(
      'INFO',
      'PRIORITY',
      this.formatPriorityStoryTrace({
        event: 'STORY_FORWARD_LOCK_ACQUIRED',
        detail: 'Lock atomik forwarding story prioritas diperoleh',
        traceId,
        storyKey,
        msgId,
        source: 'priority_monitor',
        state: 'SENDING',
        reason: 'atomic_priority_lock_acquired',
      })
    );

    try {
      const { senderName, senderDigits } = await this.resolveSenderDisplayAsync(
        sock,
        msg,
        resolvedPnJids
      );
      const safeSenderName = senderName.replace(/\d{6,}/g, '[redacted]');
      const numberLabel = this.formatNumberForForward(matchedDigits || senderDigits);
      const timeLabel = formatReadableTime(extractEventTimestampMs(msg.messageTimestamp));
      const summary = extractMessageSummary(msg.message);

      const resolvedMediaKind =
        alreadyForwardedMedia?.kind ??
        (summary.mediaKind === 'IMAGE' ||
        summary.mediaKind === 'VIDEO' ||
        summary.mediaKind === 'AUDIO'
          ? summary.mediaKind
          : null);
      const storyTypeLabel =
        resolvedMediaKind === 'IMAGE'
          ? 'FOTO'
          : resolvedMediaKind === 'VIDEO'
          ? 'VIDEO'
          : resolvedMediaKind === 'AUDIO'
          ? 'SOUND'
          : 'TEKS';

      const caption = this.formatPriorityForwardText({
        displayName: senderName,
        chatLabel: 'Story WA',
        timestampLabel: timeLabel,
        numberLabel,
        activityTag: `Story ${storyTypeLabel}${
          alreadyForwardedMedia?.fileName ? ` · ${alreadyForwardedMedia.fileName}` : ''
        }`,
        bodyText: summary.text || alreadyForwardedMedia?.caption,
      });

      this.callbacks.recordStoryForwardOutcome?.({
        msgId,
        destJid,
        state: 'SENDING',
        reason: 'priority_monitor_sending',
      });
      this.logger.push(
        'INFO',
        'PRIORITY',
        this.formatPriorityStoryTrace({
          event: 'STORY_FORWARD_STARTED',
          detail: `Memulai forwarding story prioritas tipe=${storyTypeLabel}`,
          traceId,
          storyKey,
          msgId,
          source,
          state: 'SENDING',
          reason: 'dispatching_priority_story',
        })
      );

      let forwardedMedia = false;
      if (resolvedMediaKind) {
        const buf =
          alreadyForwardedMedia?.buffer &&
          Buffer.isBuffer(alreadyForwardedMedia.buffer) &&
          alreadyForwardedMedia.buffer.length > 0
            ? alreadyForwardedMedia.buffer
            : await this.downloadBufferedMedia(sock, msg);
        if (buf) {
          const mimeType =
            alreadyForwardedMedia?.mimeType ||
            summary.mimeType ||
            (resolvedMediaKind === 'IMAGE'
              ? 'image/jpeg'
              : resolvedMediaKind === 'VIDEO'
              ? 'video/mp4'
              : 'audio/ogg; codecs=opus');
          if (resolvedMediaKind === 'IMAGE') {
            await this.forwardPayload(sock, destJid, {
              image: buf,
              caption,
              mimetype: mimeType,
            });
            forwardedMedia = true;
          } else if (resolvedMediaKind === 'VIDEO') {
            await this.forwardPayload(sock, destJid, {
              video: buf,
              caption,
              mimetype: mimeType,
              gifPlayback: Boolean(alreadyForwardedMedia?.gifPlayback ?? summary.gifPlayback),
            });
            forwardedMedia = true;
          } else {
            await this.forwardPayload(sock, destJid, { text: caption });
            await this.forwardPayload(sock, destJid, {
              audio: buf,
              mimetype: mimeType,
              ptt: Boolean(alreadyForwardedMedia?.ptt ?? summary.ptt),
            });
            forwardedMedia = true;
          }
        } else {
          this.logger.push(
            'WARN',
            'PRIORITY',
            `Media story prioritas (${storyTypeLabel}) dari "${safeSenderName}" gagal diunduh/kedaluwarsa; meneruskan ringkasan teks.`
          );
          await this.forwardPayload(sock, destJid, {
            text: `${caption}\n\n[Catatan: Media story tidak dapat diunduh atau sudah kedaluwarsa dari server WhatsApp.]`,
          });
        }
      } else {
        await this.forwardPayload(sock, destJid, { text: caption });
      }

      this.addBoundedSetEntry(this.forwardedPriorityIds, dedupKey, 2000);
      this.addBoundedSetEntry(this.forwardedPriorityIds, destDedupKey, 2000);
      this.markCrossBotDeduped(crossBotKey);
      this.markCrossBotDeduped(crossStoryKey);
      this.callbacks.recordStoryForwardOutcome?.({
        msgId,
        destJid,
        state: 'SENT',
        reason: 'priority_monitor_sent',
      });

      this.callbacks.patchStats((prev) => ({
        ...prev,
        priorityForwarded: (prev.priorityForwarded ?? 0) + 1,
      }));
      this.logger.push(
        'INFO',
        'PRIORITY',
        this.formatPriorityStoryTrace({
          event: 'STORY_FORWARD_SUCCESS',
          detail: `Story prioritas tipe=${storyTypeLabel} diteruskan media=${String(forwardedMedia)}`,
          traceId,
          storyKey,
          msgId,
          source,
          state: 'SENT',
          reason: 'priority_story_sent',
        })
      );
      this.logger.push(
        'SUCCESS',
        'PRIORITY',
        `Story ${storyTypeLabel} dari kontak prioritas "${safeSenderName}" diteruskan ke tujuan aktif (media=${String(forwardedMedia)}).`
      );
      return { duplicateBlockedSameDest: false, forwarded: true };
    } catch (err) {
      const reason = sanitizeLogText(err instanceof Error ? err.message : 'Unknown error');
      const ambiguous = this.isAmbiguousMonitorSendError(err);
      const permanent = this.isPermanentMonitorSendError(err);
      const nextState = permanent ? 'PERMANENT_FAILURE' : 'RETRYABLE_FAILURE';
      this.callbacks.recordStoryForwardOutcome?.({
        msgId,
        destJid,
        state: nextState,
        reason: ambiguous ? 'priority_monitor_ambiguous' : reason,
        ambiguous,
      });
      if (ambiguous) {
        this.logger.push(
          'WARN',
          'PRIORITY',
          this.formatPriorityStoryTrace({
            event: 'STORY_FORWARD_AMBIGUOUS',
            detail: 'Pengiriman story prioritas berakhir ambigu tanpa konfirmasi ACK — retry otomatis diblokir',
            traceId,
            storyKey,
            msgId,
            source,
            state: nextState,
            reason: 'ambiguous_send_error',
          })
        );
      }
      this.logger.push(
        'ERROR',
        'PRIORITY',
        this.formatPriorityStoryTrace({
          event: 'STORY_FORWARD_FAILED',
          detail: `Gagal meneruskan story kontak prioritas "${this.sanitizeMonitorStoryText(msg.pushName)}"`,
          traceId,
          storyKey,
          msgId,
          source,
          state: nextState,
          reason,
        })
      );
      return { duplicateBlockedSameDest: false, forwarded: false };
    } finally {
      this.inFlightPriorityStoryLocks.delete(lockKey);
    }
  }
}
