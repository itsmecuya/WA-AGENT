import fs from 'node:fs';
import path from 'node:path';
import pino from 'pino';
import {
  areJidsSameUser,
  downloadMediaMessage,
  extractMessageContent,
  jidNormalizedUser,
  type AnyMessageContent,
  type WAMessage,
  type WASocket,
} from '@whiskeysockets/baileys';
import {
  resolveSafeSubpath,
  sanitizeForwardTargetJid,
  type ConfigManager,
} from './configManager.ts';
import {
  canonicalizeGroupId,
  isGroupTransportJid,
  parseGroupIdentity,
  resolveBaileysTargetJid,
  resolveGroupMetadataSafe,
} from './groupIdentity.ts';
import {
  maskPhoneNumber,
  normalizePhoneDigits,
  sanitizeLogText,
  type StructuredBotLogger,
} from './logger.ts';
import {
  extractCandidateDigits,
  extractJidDigits,
  extractMessageSummary,
  inspectProtocolOrEdit,
  isNonPersonJid,
  isPhoneNumberJid,
  resolveForwardDestinationJid,
  resolveKeyIdentity,
  resolveOwnerPrivateChatJid,
  type ExtractedMessageSummary,
} from './messageMonitor.ts';
import {
  collectOwnBotJids,
  isForwardLoopTarget,
  normalizeForwardEndpoint,
  resolveEndpointJid,
  resolveExplicitForwardTargetArg,
  ScopedForwardDedupRegistry,
  areSameForwardTargetJid,
} from './forwardingCore.ts';
import {
  isBaileysMediaPayload,
  withScopedBaileysTempWorkspace,
} from './tempDirectoryManager.ts';
import { extractEventTimestampMs, formatIndonesianDateTimeWithZone } from './timeFormat.ts';
import type {
  BotActivityStats,
  ForwardTargetMode,
  PrivateForwardContactRule,
  PrivateForwardContactRuleMode,
  PrivateForwardDestination,
  PrivateForwarderSnapshot,
  PrivateForwardLogEntry,
  PrivateForwardMediaFilter,
} from './types.ts';

interface PersistedPrivateForwarderState {
  enabled: boolean;
  includeAllContacts: boolean;
  includeCaption: boolean;
  includeMetadata: boolean;
  destinations: PrivateForwardDestination[];
  contactRules: PrivateForwardContactRule[];
  mediaFilter: PrivateForwardMediaFilter;
  excludedDigits: string[];
  logs: PrivateForwardLogEntry[];
  recentDedupIds: string[];
  updatedAtMs: number;
}

const DEFAULT_MEDIA_FILTER: PrivateForwardMediaFilter = {
  text: true,
  image: true,
  video: true,
  document: true,
  audio: true,
  voiceNote: true,
  sticker: true,
  location: true,
  contact: true,
  other: true,
};

const MAX_LOG_ENTRIES = 200;
const MAX_DEDUP_IDS = 1200;

export interface PrivateChatForwarderCallbacks {
  botId: string;
  botLabel: string;
  rememberSentId: (id: string | undefined | null) => void;
  isBotOwnMessageId: (id: string | undefined | null) => boolean;
  patchStats: (updater: (prev: BotActivityStats) => BotActivityStats) => void;
  downloadMediaFn?: (msg: WAMessage, sock: WASocket) => Promise<Buffer>;
  resolveFallbackDestination?: (sock: WASocket) => string | null;
  maxDeliveryAttempts?: number;
  deliveryRetryDelayMs?: number;
}

function formatForwardErrorDetails(err: unknown): { code: string; cause: string } {
  const rec = (err && typeof err === 'object' ? err : {}) as {
    code?: unknown;
    statusCode?: unknown;
    errno?: unknown;
    output?: { statusCode?: unknown };
  };
  const rawCode =
    rec.code ??
    rec.output?.statusCode ??
    rec.statusCode ??
    rec.errno ??
    (err instanceof Error && err.name && err.name !== 'Error' ? err.name : undefined) ??
    'UNKNOWN_ERROR';
  const code = sanitizeLogText(String(rawCode).trim() || 'UNKNOWN_ERROR');
  const rawCause = err instanceof Error ? err.message : String(err ?? 'Gagal mengirim ke tujuan');
  const cause = sanitizeLogText(rawCause || 'Gagal mengirim ke tujuan');
  return { code, cause };
}

function isTransientForwardDeliveryError(err: unknown): boolean {
  const { code, cause } = formatForwardErrorDetails(err);
  const combined = `${code} ${cause}`.toLowerCase();
  if (
    combined.includes('401') ||
    combined.includes('403') ||
    combined.includes('404') ||
    combined.includes('410') ||
    combined.includes('400') ||
    combined.includes('not registered') ||
    combined.includes('tidak terdaftar') ||
    combined.includes('invalid jid') ||
    combined.includes('forbidden') ||
    combined.includes('blocked') ||
    combined.includes('gone') ||
    combined.includes('unauthorized')
  ) {
    return false;
  }
  return true;
}

export const UNAVAILABLE_NUMBER_LABEL = 'Tidak tersedia';

function sanitizeDisplayCandidate(raw: string | null | undefined): string {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return '';
  if (/@(lid|s\.whatsapp\.net|g\.us|broadcast|newsletter|hosted(?:\.lid)?)$/i.test(trimmed)) {
    return '';
  }
  return trimmed;
}

export function formatNormalizedPhoneDisplay(
  raw: string | null | undefined,
  sensorNomor: boolean,
  unavailableLabel = UNAVAILABLE_NUMBER_LABEL
): string {
  const trimmed = String(raw ?? '').trim();
  if (!trimmed) return unavailableLabel;

  let digits = '';
  if (trimmed.includes('@')) {
    if (!isPhoneNumberJid(trimmed)) {
      return unavailableLabel;
    }
    digits = extractJidDigits(trimmed);
  } else if (/^\+?[\d\s().-]{6,22}$/.test(trimmed)) {
    digits = normalizePhoneDigits(trimmed);
  } else {
    return unavailableLabel;
  }

  if (!digits || digits.length < 6 || digits.length > 16) {
    return unavailableLabel;
  }

  if (sensorNomor) {
    const masked = maskPhoneNumber(digits, true);
    return masked.startsWith('+') ? masked : `+${masked}`;
  }
  return `+${digits}`;
}

function mapSummaryKind(summary: ExtractedMessageSummary): PrivateForwardLogEntry['messageKind'] {
  if (summary.mediaKind === 'IMAGE') return 'IMAGE';
  if (summary.mediaKind === 'VIDEO') return 'VIDEO';
  if (summary.mediaKind === 'DOCUMENT') return 'DOCUMENT';
  if (summary.mediaKind === 'STICKER') return 'STICKER';
  if (summary.mediaKind === 'AUDIO') return summary.ptt ? 'VOICE_NOTE' : 'AUDIO';
  if (summary.contentType === 'locationMessage' || summary.contentType === 'liveLocationMessage') {
    return 'LOCATION';
  }
  if (summary.contentType === 'contactMessage' || summary.contentType === 'contactsArrayMessage') {
    return 'CONTACT';
  }
  if (summary.contentType === 'conversation' || summary.contentType === 'extendedTextMessage') {
    return 'TEXT';
  }
  return summary.text ? 'TEXT' : 'OTHER';
}

function formatReadableMediaType(
  kind: PrivateForwardLogEntry['messageKind'],
  summary: ExtractedMessageSummary
): string {
  switch (kind) {
    case 'IMAGE':
      return 'Image';
    case 'VIDEO':
      return summary.gifPlayback ? 'GIF / Video' : 'Video';
    case 'DOCUMENT':
      return 'Document';
    case 'VOICE_NOTE':
      return 'Voice Note';
    case 'AUDIO':
      return 'Audio';
    case 'STICKER':
      return 'Sticker';
    case 'LOCATION':
      return 'Location';
    case 'CONTACT':
      return 'Contact';
    case 'TEXT':
      return 'Text';
    default:
      return summary.contentType || 'Other';
  }
}

function extractFirstUrl(rawText: string): string {
  const m = /https?:\/\/[^\s<>()]+/i.exec(String(rawText || ''));
  return m ? m[0] : '';
}

function extractQuotedInfoFromMessage(
  rawMessage: WAMessage['message'] | null | undefined
): {
  quotedMessage: WAMessage['message'];
  stanzaId?: string;
  participant?: string;
} | null {
  if (!rawMessage || typeof rawMessage !== 'object') return null;

  const findCtx = (node: unknown, depth = 0): {
    quotedMessage?: WAMessage['message'];
    stanzaId?: string;
    participant?: string;
  } | null => {
    if (!node || typeof node !== 'object' || depth > 8) return null;
    const rec = node as Record<string, unknown>;
    if (rec.contextInfo && typeof rec.contextInfo === 'object') {
      const ctx = rec.contextInfo as {
        quotedMessage?: WAMessage['message'];
        stanzaId?: string;
        participant?: string;
      };
      if (ctx.quotedMessage && typeof ctx.quotedMessage === 'object') {
        return ctx;
      }
    }
    for (const [k, v] of Object.entries(rec)) {
      if (k === 'quotedMessage' || k === 'contextInfo') continue;
      if (v && typeof v === 'object') {
        const found = findCtx(v, depth + 1);
        if (found) return found;
      }
    }
    return null;
  };

  const unwrapped = extractMessageContent(rawMessage) ?? rawMessage;
  const ctx = findCtx(unwrapped) ?? findCtx(rawMessage);
  if (!ctx?.quotedMessage) return null;
  return {
    quotedMessage: ctx.quotedMessage,
    stanzaId: ctx.stanzaId,
    participant: ctx.participant,
  };
}

export interface ForwardParticipantsInfo {
  senderNumber: string;
  senderDigits: string;
  senderPnJids: string[];
  senderName?: string;
  recipientNumber: string;
  recipientDigits: string;
  isGroup: boolean;
  groupOrigin?: string;
  botOriginated: boolean;
}

export async function resolveForwardParticipants(
  sock: WASocket | null | undefined,
  msg: WAMessage,
  sensorNomor: boolean
): Promise<ForwardParticipantsInfo> {
  const remoteJid = msg.key.remoteJid || '';
  const isGroup = isGroupTransportJid(remoteJid);
  const botOriginated = Boolean(msg.key.fromMe);

  // Resolve paired bot account number strictly from sock.user metadata (never invent/guess)
  const botUserIdRaw =
    (typeof sock?.user?.id === 'string' && sock.user.id.trim()) || '';
  let botDigits = '';
  if (botUserIdRaw) {
    if (isPhoneNumberJid(botUserIdRaw)) {
      botDigits = extractJidDigits(botUserIdRaw);
    } else if (sock) {
      const botIdentity = await resolveKeyIdentity(sock, {
        remoteJid: botUserIdRaw,
      });
      botDigits = botIdentity.digits[0] || '';
    }
  }
  const botNumberDisplay = formatNormalizedPhoneDisplay(botDigits, sensorNomor);

  // Resolve remote/participant identity strictly from JID / LID mapping metadata
  const extraParticipant = (msg as { participant?: string }).participant;
  const targetLookupKey =
    botOriginated && !isGroup
      ? {
          remoteJid: msg.key.remoteJid,
          remoteJidAlt: msg.key.remoteJidAlt,
        }
      : msg.key;
  const targetExtraParticipant = botOriginated && !isGroup ? undefined : extraParticipant;
  const keyDigits = extractCandidateDigits(targetLookupKey, targetExtraParticipant);
  const resolved = await resolveKeyIdentity(sock, targetLookupKey, targetExtraParticipant);
  const remoteDigits = keyDigits[0] || resolved.digits[0] || '';
  const remotePnJids =
    resolved.pnJids.length > 0
      ? resolved.pnJids
      : keyDigits[0]
        ? [`${keyDigits[0]}@s.whatsapp.net`]
        : [];
  const remoteNumberDisplay = formatNormalizedPhoneDisplay(remoteDigits, sensorNomor);

  let groupOrigin: string | undefined;
  if (isGroup && remoteJid) {
    if (sock && typeof sock.groupMetadata === 'function') {
      const meta = await resolveGroupMetadataSafe(sock, remoteJid);
      const gid = canonicalizeGroupId(remoteJid) || remoteJid;
      groupOrigin = meta.subject ? `${meta.subject} (${gid})` : gid;
    } else {
      groupOrigin = canonicalizeGroupId(remoteJid) || remoteJid;
    }
  }

  const safePushName = sanitizeDisplayCandidate(msg.pushName);

  if (botOriginated) {
    const recipientNumber = isGroup
      ? groupOrigin || UNAVAILABLE_NUMBER_LABEL
      : remoteNumberDisplay;
    return {
      senderNumber: botNumberDisplay,
      senderDigits: botDigits,
      senderPnJids: botDigits ? [`${botDigits}@s.whatsapp.net`] : [],
      senderName:
        sanitizeDisplayCandidate(sock?.user?.name) || 'Akun Bot / Personal',
      recipientNumber,
      recipientDigits: isGroup ? '' : remoteDigits,
      isGroup,
      groupOrigin,
      botOriginated: true,
    };
  }

  return {
    senderNumber: remoteNumberDisplay,
    senderDigits: remoteDigits,
    senderPnJids: remotePnJids,
    senderName: safePushName || undefined,
    recipientNumber: botNumberDisplay,
    recipientDigits: botDigits,
    isGroup,
    groupOrigin,
    botOriginated: false,
  };
}

export function formatPrivateForwardCaption(params: {
  senderNumber: string;
  recipientNumber: string;
  senderName?: string;
  groupOrigin?: string;
  botOriginated?: boolean;
  originalTimestampMs: number | null | undefined;
  bodyText: string;
  mediaType?: string;
  mediaMimeType?: string;
  mediaFileName?: string;
  mediaUrl?: string;
  quotedSenderNumber?: string;
  quotedText?: string;
  forwardModeLabel?: string;
  includeMetadata?: boolean;
}): string {
  if (params.includeMetadata === false) {
    return (params.bodyText || '').trim();
  }

  const waktu = formatIndonesianDateTimeWithZone(params.originalTimestampMs, {
    timeZone: 'Asia/Jakarta',
    fallback: 'Waktu tidak tersedia',
  });

  const senderNum = (params.senderNumber || '').trim() || UNAVAILABLE_NUMBER_LABEL;
  const recipientNum = (params.recipientNumber || '').trim() || UNAVAILABLE_NUMBER_LABEL;
  const body = (params.bodyText || '').trim() || '[Pesan kosong]';

  const lines: string[] = [
    '━━━━━━━━━━━━━━━━━━━━',
    '📨 *WA AGENT MESSAGE FORWARD*',
    '━━━━━━━━━━━━━━━━━━━━',
    '',
    '👤 *SENDER INFORMATION*',
    `📱 Sender Number: \`${senderNum}\``,
  ];

  if (params.senderName && params.senderName.trim()) {
    lines.push(`🏷️ Sender Name: ${params.senderName.trim()}`);
  }
  if (params.groupOrigin && params.groupOrigin.trim()) {
    lines.push(`👥 Group Origin: ${params.groupOrigin.trim()}`);
  }

  lines.push('');
  lines.push('🎯 *RECIPIENT INFORMATION*');
  lines.push(`📱 Recipient Number: \`${recipientNum}\``);

  lines.push('');
  lines.push('━━━━━━━━━━━━━━━━━━━━');
  lines.push('💬 *MESSAGE CONTENT*');
  lines.push(body);

  if (params.quotedText !== undefined || params.quotedSenderNumber) {
    lines.push('');
    lines.push('↩️ *Quoted Message*');
    lines.push(`From: \`${params.quotedSenderNumber || UNAVAILABLE_NUMBER_LABEL}\``);
    lines.push(`Content: ${(params.quotedText || '').trim() || '[Media / Pesan Balasan]'}`);
  }

  lines.push('');
  lines.push('━━━━━━━━━━━━━━━━━━━━');
  lines.push('📎 *MEDIA INFORMATION*');
  const hasRealMedia = Boolean(params.mediaType && params.mediaType !== 'Text');
  if (hasRealMedia) {
    lines.push(`• Type: ${params.mediaType}`);
    if (params.mediaMimeType) {
      lines.push(`• MIME: ${params.mediaMimeType}`);
    }
    if (params.mediaFileName) {
      lines.push(`• Filename: ${params.mediaFileName}`);
    }
    if (params.mediaUrl) {
      lines.push(`• URL: ${params.mediaUrl}`);
    }
  } else {
    lines.push(
      params.mediaUrl
        ? `Tidak ada lampiran media · URL: ${params.mediaUrl}`
        : 'Tidak ada lampiran media'
    );
  }

  lines.push('');
  lines.push('🕒 *FORWARD INFORMATION*');
  lines.push(`🕒 Timestamp: ${waktu}`);
  if (params.botOriginated) {
    lines.push('🤖 Direction: Bot-Originated Message');
  }
  if (params.forwardModeLabel) {
    lines.push(`📌 Mode: ${params.forwardModeLabel}`);
  }

  lines.push('');
  lines.push('━━━━━━━━━━━━━━━━━━━━');
  lines.push('⚡ *WA AGENT*');
  return lines.join('\n');
}

export class PrivateChatForwarder {
  private readonly filePath: string;
  private readonly configManager: ConfigManager;
  private readonly logger: StructuredBotLogger;
  private readonly callbacks: PrivateChatForwarderCallbacks;
  private readonly baileysSilentLogger = pino({ level: 'silent' });
  private readonly maxDeliveryAttempts: number;
  private readonly deliveryRetryDelayMs: number;
  private readonly inFlightForwardKeys = new Set<string>();
  private dedupRegistry: ScopedForwardDedupRegistry;
  private state: PersistedPrivateForwarderState = {
    enabled: false,
    includeAllContacts: true,
    includeCaption: true,
    includeMetadata: true,
    destinations: [],
    contactRules: [],
    mediaFilter: { ...DEFAULT_MEDIA_FILTER },
    excludedDigits: [],
    logs: [],
    recentDedupIds: [],
    updatedAtMs: Date.now(),
  };

  constructor(
    storageRootDir: string,
    configManager: ConfigManager,
    logger: StructuredBotLogger,
    callbacks: PrivateChatForwarderCallbacks
  ) {
    const resolvedRoot = path.resolve(storageRootDir);
    fs.mkdirSync(resolvedRoot, { recursive: true });
    this.filePath = resolveSafeSubpath(resolvedRoot, 'private_forwarder.json');
    this.configManager = configManager;
    this.logger = logger;
    this.callbacks = callbacks;
    this.maxDeliveryAttempts = Math.max(1, Math.min(5, callbacks.maxDeliveryAttempts ?? 3));
    this.deliveryRetryDelayMs = Math.max(0, Math.min(5000, callbacks.deliveryRetryDelayMs ?? 150));
    this.dedupRegistry = new ScopedForwardDedupRegistry(callbacks.botId, MAX_DEDUP_IDS);
    this.loadFromDisk();
  }

  private normalizeDestinations(raw: unknown): PrivateForwardDestination[] {
    if (!Array.isArray(raw)) return [];
    const seen = new Set<string>();
    const out: PrivateForwardDestination[] = [];
    for (const item of raw) {
      if (!item || typeof item !== 'object') continue;
      const rec = item as Partial<PrivateForwardDestination>;
      if (typeof rec.id !== 'string' || !rec.id.trim() || seen.has(rec.id)) continue;
      seen.add(rec.id);
      const mode: ForwardTargetMode =
        rec.mode === 'GROUP' ? 'GROUP' : rec.mode === 'NUMBER' ? 'NUMBER' : 'OWNER';
      let targetJid = '';
      if (mode !== 'OWNER') {
        targetJid = resolveBaileysTargetJid(rec.targetJid);
        if (!targetJid) continue;
      }
      const resolvedMode: ForwardTargetMode =
        mode === 'OWNER' ? 'OWNER' : isGroupTransportJid(targetJid) ? 'GROUP' : 'NUMBER';
      out.push({
        id: rec.id.trim(),
        label:
          typeof rec.label === 'string' && rec.label.trim()
            ? rec.label.trim().slice(0, 64)
            : resolvedMode === 'OWNER'
              ? 'Pemilik Bot (OWNER)'
              : targetJid,
        mode: resolvedMode,
        targetJid,
        enabled: rec.enabled !== false,
        createdAtMs: typeof rec.createdAtMs === 'number' ? rec.createdAtMs : Date.now(),
        updatedAtMs: typeof rec.updatedAtMs === 'number' ? rec.updatedAtMs : Date.now(),
      });
    }
    return out;
  }

  private normalizeMediaFilter(raw: unknown): PrivateForwardMediaFilter {
    const src = (raw && typeof raw === 'object' ? raw : {}) as Partial<PrivateForwardMediaFilter>;
    return {
      text: src.text !== false,
      image: src.image !== false,
      video: src.video !== false,
      document: src.document !== false,
      audio: src.audio !== false,
      voiceNote: src.voiceNote !== false,
      sticker: src.sticker !== false,
      location: src.location !== false,
      contact: src.contact !== false,
      other: src.other !== false,
    };
  }

  private normalizeContactRules(raw: unknown): PrivateForwardContactRule[] {
    if (!Array.isArray(raw)) return [];
    const seen = new Set<string>();
    const out: PrivateForwardContactRule[] = [];
    for (const item of raw) {
      if (!item || typeof item !== 'object') continue;
      const rec = item as Partial<PrivateForwardContactRule>;
      if (typeof rec.id !== 'string' || !rec.id.trim() || seen.has(rec.id)) continue;
      const digits = normalizePhoneDigits(String(rec.digits ?? ''));
      if (digits.length < 6 || digits.length > 16) continue;
      const mode: PrivateForwardContactRuleMode = rec.mode === 'EXCLUDE' ? 'EXCLUDE' : 'INCLUDE';
      seen.add(rec.id);
      const destinationIds = Array.isArray(rec.destinationIds)
        ? rec.destinationIds.filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
        : undefined;
      out.push({
        id: rec.id.trim(),
        label:
          typeof rec.label === 'string' && rec.label.trim()
            ? rec.label.trim().slice(0, 64)
            : `+${digits}`,
        groupLabel:
          typeof rec.groupLabel === 'string' && rec.groupLabel.trim()
            ? rec.groupLabel.trim().slice(0, 48)
            : undefined,
        digits,
        mode,
        enabled: rec.enabled !== false,
        destinationIds: destinationIds && destinationIds.length > 0 ? destinationIds : undefined,
        createdAtMs: typeof rec.createdAtMs === 'number' ? rec.createdAtMs : Date.now(),
        updatedAtMs: typeof rec.updatedAtMs === 'number' ? rec.updatedAtMs : Date.now(),
      });
    }
    return out;
  }

  private normalizeExcludedDigits(raw: unknown): string[] {
    if (!Array.isArray(raw)) return [];
    const out = new Set<string>();
    for (const entry of raw) {
      const digits = normalizePhoneDigits(String(entry ?? ''));
      if (digits.length >= 6 && digits.length <= 16) {
        out.add(digits);
      }
    }
    return Array.from(out);
  }

  private loadFromDisk(): void {
    if (!fs.existsSync(this.filePath)) {
      this.saveToDisk();
      return;
    }
    try {
      const parsed = JSON.parse(
        fs.readFileSync(this.filePath, 'utf8')
      ) as Partial<PersistedPrivateForwarderState>;
      const recentDedup = Array.isArray(parsed.recentDedupIds)
        ? parsed.recentDedupIds.filter((s): s is string => typeof s === 'string').slice(-MAX_DEDUP_IDS)
        : [];
      this.dedupRegistry = new ScopedForwardDedupRegistry(
        this.callbacks.botId,
        MAX_DEDUP_IDS,
        recentDedup
      );
      this.state = {
        enabled: parsed.enabled === true,
        includeAllContacts: parsed.includeAllContacts !== false,
        includeCaption: parsed.includeCaption !== false,
        includeMetadata: parsed.includeMetadata !== false,
        destinations: this.normalizeDestinations(parsed.destinations),
        contactRules: this.normalizeContactRules(parsed.contactRules),
        mediaFilter: this.normalizeMediaFilter(parsed.mediaFilter),
        excludedDigits: this.normalizeExcludedDigits(parsed.excludedDigits),
        logs: Array.isArray(parsed.logs) ? parsed.logs.slice(0, MAX_LOG_ENTRIES) : [],
        recentDedupIds: recentDedup,
        updatedAtMs: typeof parsed.updatedAtMs === 'number' ? parsed.updatedAtMs : Date.now(),
      };
    } catch {
      this.dedupRegistry = new ScopedForwardDedupRegistry(this.callbacks.botId, MAX_DEDUP_IDS);
      this.state = {
        enabled: false,
        includeAllContacts: true,
        includeCaption: true,
        includeMetadata: true,
        destinations: [],
        contactRules: [],
        mediaFilter: { ...DEFAULT_MEDIA_FILTER },
        excludedDigits: [],
        logs: [],
        recentDedupIds: [],
        updatedAtMs: Date.now(),
      };
    }
  }

  private saveToDisk(): void {
    const tmp = `${this.filePath}.tmp`;
    const payload: PersistedPrivateForwarderState = {
      ...this.state,
      logs: this.state.logs.slice(0, MAX_LOG_ENTRIES),
      recentDedupIds: this.dedupRegistry.exportRecent(MAX_DEDUP_IDS),
    };
    fs.writeFileSync(tmp, JSON.stringify(payload, null, 2), 'utf8');
    fs.renameSync(tmp, this.filePath);
  }

  isEnabled(): boolean {
    return this.state.enabled;
  }

  hasActiveDestinations(): boolean {
    return this.state.destinations.some((d) => d.enabled);
  }

  setBotLabel(botLabel: string): void {
    this.callbacks.botLabel = botLabel;
  }

  getSnapshot(): PrivateForwarderSnapshot {
    return {
      botId: this.callbacks.botId,
      botLabel: this.callbacks.botLabel,
      enabled: this.state.enabled,
      includeAllContacts: this.state.includeAllContacts,
      includeCaption: this.state.includeCaption,
      includeMetadata: this.state.includeMetadata,
      destinations: this.state.destinations.map((d) => ({ ...d })),
      contactRules: this.state.contactRules.map((r) => ({
        ...r,
        destinationIds: r.destinationIds ? [...r.destinationIds] : undefined,
      })),
      mediaFilter: { ...this.state.mediaFilter },
      excludedDigits: [...this.state.excludedDigits],
      logs: this.state.logs.map((l) => ({ ...l })),
      updatedAtMs: this.state.updatedAtMs,
    };
  }

  replaceAll(raw: Partial<PrivateForwarderSnapshot>): PrivateForwarderSnapshot {
    this.state = {
      ...this.state,
      enabled: typeof raw.enabled === 'boolean' ? raw.enabled : this.state.enabled,
      includeAllContacts:
        typeof raw.includeAllContacts === 'boolean'
          ? raw.includeAllContacts
          : this.state.includeAllContacts,
      includeCaption:
        typeof raw.includeCaption === 'boolean' ? raw.includeCaption : this.state.includeCaption,
      includeMetadata:
        typeof raw.includeMetadata === 'boolean' ? raw.includeMetadata : this.state.includeMetadata,
      destinations:
        raw.destinations !== undefined
          ? this.normalizeDestinations(raw.destinations)
          : this.state.destinations,
      contactRules:
        raw.contactRules !== undefined
          ? this.normalizeContactRules(raw.contactRules)
          : this.state.contactRules,
      mediaFilter:
        raw.mediaFilter !== undefined
          ? this.normalizeMediaFilter(raw.mediaFilter)
          : this.state.mediaFilter,
      excludedDigits:
        raw.excludedDigits !== undefined
          ? this.normalizeExcludedDigits(raw.excludedDigits)
          : this.state.excludedDigits,
      updatedAtMs: Date.now(),
    };
    this.saveToDisk();
    return this.getSnapshot();
  }

  updateSettings(input: {
    enabled?: boolean;
    includeAllContacts?: boolean;
    includeCaption?: boolean;
    includeMetadata?: boolean;
    mediaFilter?: Partial<PrivateForwardMediaFilter>;
    excludedDigits?: string[];
  }): PrivateForwarderSnapshot {
    if (typeof input.enabled === 'boolean') {
      this.state.enabled = input.enabled;
    }
    if (typeof input.includeAllContacts === 'boolean') {
      this.state.includeAllContacts = input.includeAllContacts;
    }
    if (typeof input.includeCaption === 'boolean') {
      this.state.includeCaption = input.includeCaption;
    }
    if (typeof input.includeMetadata === 'boolean') {
      this.state.includeMetadata = input.includeMetadata;
    }
    if (input.mediaFilter && typeof input.mediaFilter === 'object') {
      this.state.mediaFilter = this.normalizeMediaFilter({
        ...this.state.mediaFilter,
        ...input.mediaFilter,
      });
    }
    if (Array.isArray(input.excludedDigits)) {
      this.state.excludedDigits = this.normalizeExcludedDigits(input.excludedDigits);
    }
    this.state.updatedAtMs = Date.now();
    this.saveToDisk();
    this.logger.push(
      'INFO',
      'AUTOMATION',
      `Pengaturan Penerusan Chat Pribadi diperbarui (aktif=${String(this.state.enabled)}, tujuan=${this.state.destinations.filter((d) => d.enabled).length}, aturanKontak=${this.state.contactRules.filter((r) => r.enabled).length}).`
    );
    return this.getSnapshot();
  }

  upsertContactRule(input: {
    id?: string;
    label?: string;
    groupLabel?: string;
    digits: string;
    mode: PrivateForwardContactRuleMode;
    enabled?: boolean;
    destinationIds?: string[];
  }): PrivateForwarderSnapshot {
    const digits = normalizePhoneDigits(String(input.digits ?? ''));
    if (digits.length < 6 || digits.length > 16) {
      throw new Error('Masukkan nomor WhatsApp kontak yang valid (6-16 digit, contoh: 6281234567890).');
    }
    const mode: PrivateForwardContactRuleMode =
      String(input.mode ?? '').toUpperCase() === 'EXCLUDE' ? 'EXCLUDE' : 'INCLUDE';
    const now = Date.now();
    const existing = input.id ? this.state.contactRules.find((r) => r.id === input.id) : undefined;
    const validDestSet = new Set(this.state.destinations.map((d) => d.id));
    const filteredDestIds = Array.isArray(input.destinationIds)
      ? input.destinationIds.filter((id) => typeof id === 'string' && validDestSet.has(id.trim()))
      : existing?.destinationIds;

    const entry: PrivateForwardContactRule = {
      id: existing?.id || input.id?.trim() || `pfrule_${now.toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      label: String(input.label ?? '').trim().slice(0, 64) || existing?.label || `+${digits}`,
      groupLabel: String(input.groupLabel ?? '').trim().slice(0, 48) || undefined,
      digits,
      mode,
      enabled: input.enabled !== undefined ? Boolean(input.enabled) : existing ? existing.enabled : true,
      destinationIds: filteredDestIds && filteredDestIds.length > 0 ? filteredDestIds : undefined,
      createdAtMs: existing?.createdAtMs ?? now,
      updatedAtMs: now,
    };

    this.state.contactRules = [
      entry,
      ...this.state.contactRules.filter((r) => r.id !== entry.id),
    ];
    this.state.updatedAtMs = now;
    this.saveToDisk();
    this.logger.push(
      'INFO',
      'AUTOMATION',
      `Aturan kontak Penerusan Chat Pribadi disimpan: ${entry.label} (${entry.mode}).`
    );
    return this.getSnapshot();
  }

  deleteContactRule(id: string): PrivateForwarderSnapshot {
    const cleanId = id.trim();
    this.state.contactRules = this.state.contactRules.filter((r) => r.id !== cleanId);
    this.state.updatedAtMs = Date.now();
    this.saveToDisk();
    return this.getSnapshot();
  }

  upsertDestination(input: {
    id?: string;
    label?: string;
    mode: ForwardTargetMode;
    targetJid?: string;
    enabled?: boolean;
  }): PrivateForwarderSnapshot {
    const mode = String(input.mode ?? '').toUpperCase() as ForwardTargetMode;
    if (mode !== 'OWNER' && mode !== 'NUMBER' && mode !== 'GROUP') {
      throw new Error('Mode tujuan tidak valid (gunakan OWNER, NUMBER, atau GROUP).');
    }

    let resolvedMode: ForwardTargetMode = mode;
    let normalizedTarget = '';
    if (mode !== 'OWNER') {
      const rawTarget = String(input.targetJid ?? '').trim();
      if (!rawTarget) {
        throw new Error(
          mode === 'GROUP'
            ? 'Masukkan ID grup atau JID @g.us tujuan yang valid.'
            : 'Masukkan nomor WhatsApp tujuan (contoh: 6281234567890).'
        );
      }
      const normalized = normalizeForwardEndpoint(mode, rawTarget);
      resolvedMode = normalized.mode;
      normalizedTarget = normalized.targetJid;
    } else {
      // Avoid duplicate OWNER destination when creating a new one
      const existingOwner = this.state.destinations.find(
        (d) => d.mode === 'OWNER' && (!input.id || d.id !== input.id)
      );
      if (existingOwner && !input.id) {
        throw new Error('Tujuan Pemilik Bot (OWNER) sudah terdaftar di daftar tujuan.');
      }
    }

    const now = Date.now();
    const existing = input.id ? this.state.destinations.find((d) => d.id === input.id) : undefined;
    const cleanLabel = String(input.label ?? '').trim().slice(0, 64);
    const defaultLabel =
      resolvedMode === 'OWNER'
        ? 'Pemilik Bot (OWNER)'
        : resolvedMode === 'GROUP'
          ? `Grup (${normalizedTarget})`
          : `+${normalizedTarget.split('@')[0]}`;

    const entry: PrivateForwardDestination = {
      id: existing?.id || input.id?.trim() || `pfd_${now.toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      label: cleanLabel || existing?.label || defaultLabel,
      mode: resolvedMode,
      targetJid: normalizedTarget,
      enabled: input.enabled !== undefined ? Boolean(input.enabled) : existing ? existing.enabled : true,
      createdAtMs: existing?.createdAtMs ?? now,
      updatedAtMs: now,
    };

    this.state.destinations = [
      entry,
      ...this.state.destinations.filter((d) => d.id !== entry.id),
    ];
    this.state.updatedAtMs = now;
    this.saveToDisk();
    this.logger.push(
      'INFO',
      'AUTOMATION',
      `Tujuan Penerusan Chat Pribadi disimpan: ${entry.label} (${entry.mode}).`
    );
    return this.getSnapshot();
  }

  deleteDestination(id: string): PrivateForwarderSnapshot {
    const cleanId = id.trim();
    this.state.destinations = this.state.destinations.filter((d) => d.id !== cleanId);
    this.state.updatedAtMs = Date.now();
    this.saveToDisk();
    return this.getSnapshot();
  }

  clearLogs(): PrivateForwarderSnapshot {
    this.state.logs = [];
    this.state.updatedAtMs = Date.now();
    this.saveToDisk();
    return this.getSnapshot();
  }

  private resolveDestinationJid(
    sock: WASocket | null | undefined,
    dest: PrivateForwardDestination
  ): string | null {
    return resolveEndpointJid(sock, dest);
  }

  async testDestination(
    sock: WASocket | null | undefined,
    destinationId: string
  ): Promise<{ ok: boolean; targetJid: string; sentId: string | null; testedAtMs: number }> {
    const dest = this.state.destinations.find((d) => d.id === destinationId);
    if (!dest) {
      throw new Error('Tujuan penerusan tidak ditemukan.');
    }
    if (!sock || !sock.user) {
      throw new Error('WhatsApp bot belum terhubung. Hubungkan bot terlebih dahulu sebelum uji koneksi.');
    }
    const targetJid = this.resolveDestinationJid(sock, dest);
    if (!targetJid) {
      throw new Error('JID tujuan tidak dapat di-resolve. Periksa nomor atau status koneksi bot.');
    }

    if (dest.mode === 'GROUP') {
      const meta = await resolveGroupMetadataSafe(sock, targetJid);
      if (meta.metadataStatus === 'UNAVAILABLE') {
        throw new Error(
          `Bot tidak dapat mengakses metadata grup (${targetJid}). Pastikan bot tergabung di grup tersebut.`
        );
      }
    } else if (typeof sock.onWhatsApp === 'function' && isPhoneNumberJid(targetJid)) {
      try {
        const res = await sock.onWhatsApp(targetJid);
        const first = Array.isArray(res) ? res[0] : undefined;
        if (first && first.exists === false) {
          throw new Error(`Nomor tujuan (${targetJid.split('@')[0]}) tidak terdaftar di WhatsApp.`);
        }
      } catch (err) {
        if (err instanceof Error && err.message.includes('tidak terdaftar')) {
          throw err;
        }
        // Non-fatal if onWhatsApp fails transiently; sendMessage will verify delivery
      }
    }

    const testedAtMs = Date.now();
    const waktu = formatIndonesianDateTimeWithZone(testedAtMs, { timeZone: 'Asia/Jakarta' });
    const testMessage = [
      '[ UJI KONEKSI PENERUSAN CHAT PRIBADI ]',
      `Bot : ${this.callbacks.botLabel}`,
      `Tujuan : ${dest.label} (${dest.mode})`,
      `Waktu : ${waktu}`,
      'Status : Koneksi tujuan terverifikasi dan siap menerima penerusan.',
      '',
      'WA AGENT',
      '@ITSME.CUYA',
    ].join('\n');

    const sent = await sock.sendMessage(targetJid, { text: testMessage });
    const sentId = sent?.key?.id ?? null;
    this.callbacks.rememberSentId(sentId);
    this.callbacks.patchStats((prev) => ({
      ...prev,
      messagesOut: (prev.messagesOut ?? 0) + 1,
    }));
    this.appendLog({
      msgId: sentId || `test_${testedAtMs}`,
      senderLabel: 'Uji Koneksi',
      senderNumber: '-',
      messageKind: 'TEXT',
      destinationId: dest.id,
      destinationLabel: dest.label,
      targetJid,
      status: 'DELIVERED',
      detail: 'Pesan uji koneksi berhasil dikirim.',
      timestampMs: testedAtMs,
    });
    this.logger.push(
      'INFO',
      'AUTOMATION',
      `Uji koneksi / simulasi tujuan "${dest.label}" berhasil (target=${targetJid}).`
    );
    return { ok: true, targetJid, sentId, testedAtMs };
  }

  private isMediaKindAllowed(kind: PrivateForwardLogEntry['messageKind']): boolean {
    const f = this.state.mediaFilter;
    switch (kind) {
      case 'TEXT':
        return f.text;
      case 'IMAGE':
        return f.image;
      case 'VIDEO':
        return f.video;
      case 'DOCUMENT':
        return f.document;
      case 'AUDIO':
        return f.audio;
      case 'VOICE_NOTE':
        return f.voiceNote;
      case 'STICKER':
        return f.sticker;
      case 'LOCATION':
        return f.location !== false;
      case 'CONTACT':
        return f.contact !== false;
      default:
        return f.other !== false;
    }
  }

  private appendLog(entry: Omit<PrivateForwardLogEntry, 'id'>): void {
    const record: PrivateForwardLogEntry = {
      id: `pflog_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      ...entry,
    };
    this.state.logs = [record, ...this.state.logs].slice(0, MAX_LOG_ENTRIES);
    this.saveToDisk();
  }

  private hasDedupKey(key: string): boolean {
    return this.dedupRegistry.has(key);
  }

  private markDedupKey(key: string): void {
    this.dedupRegistry.mark(key);
  }

  private async downloadMediaBuffer(sock: WASocket, msg: WAMessage): Promise<Buffer | null> {
    const maxAttempts = 2;
    const reuploadFn =
      typeof sock?.updateMediaMessage === 'function'
        ? (m: WAMessage) => sock.updateMediaMessage(m)
        : undefined;

    const dlMsgId = msg.key.id || '-';
    this.logger.push(
      'INFO',
      'AUTOMATION',
      `Unduhan media chat pribadi dimulai (msgId=${dlMsgId}).`
    );

    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      try {
        const buf = await withScopedBaileysTempWorkspace(
          { feature: 'private-forward-download', botId: this.callbacks.botId },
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
          this.logger.push(
            'INFO',
            'AUTOMATION',
            `Unduhan media chat pribadi selesai (msgId=${dlMsgId}, bytes=${buf.length}).`
          );
          return buf;
        }
      } catch (err) {
        const { code, cause } = formatForwardErrorDetails(err);
        if (attempt >= maxAttempts || !isTransientForwardDeliveryError(err)) {
          this.logger.push(
            'WARN',
            'AUTOMATION',
            `Gagal unduh media chat pribadi (msgId=${dlMsgId}, errorCode=${code}): ${cause}`
          );
          return null;
        }
        await new Promise((r) => setTimeout(r, 180));
      }
    }
    return null;
  }

  private async sendWithRemember(
    sock: WASocket,
    targetJid: string,
    payload: AnyMessageContent
  ): Promise<string | null> {
    const sent = isBaileysMediaPayload(payload)
      ? await withScopedBaileysTempWorkspace(
          { feature: 'private-forward-upload', botId: this.callbacks.botId },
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

  async processIncomingPrivateMessage(
    sock: WASocket,
    msg: WAMessage,
    receivedAtMs: number = Date.now()
  ): Promise<{ forwardedCount: number; skippedReason?: string }> {
    if (!this.state.enabled) {
      return { forwardedCount: 0, skippedReason: 'DISABLED' };
    }

    const remoteJid = msg.key.remoteJid || '';
    if (!remoteJid || isGroupTransportJid(remoteJid) || isNonPersonJid(remoteJid)) {
      return { forwardedCount: 0, skippedReason: 'NOT_PRIVATE_CHAT' };
    }
    if (msg.key.fromMe || this.callbacks.isBotOwnMessageId(msg.key.id)) {
      return { forwardedCount: 0, skippedReason: 'FROM_SELF' };
    }
    if (!msg.message) {
      return { forwardedCount: 0, skippedReason: 'EMPTY_MESSAGE' };
    }
    if (inspectProtocolOrEdit(msg.message, msg.key) !== null) {
      return { forwardedCount: 0, skippedReason: 'PROTOCOL_OR_EDIT' };
    }

    const ownBotJids = collectOwnBotJids(sock);
    if (ownBotJids.some((ownJid) => areSameForwardTargetJid(remoteJid, ownJid))) {
      return { forwardedCount: 0, skippedReason: 'SELF_CHAT_JID' };
    }

    const activeDestinations = this.state.destinations.filter((d) => d.enabled);
    if (activeDestinations.length === 0) {
      this.logger.push(
        'INFO',
        'AUTOMATION',
        `Penerusan chat pribadi dilewati: tidak ada tujuan aktif (msgId=${msg.key.id || '-'}).`
      );
      return { forwardedCount: 0, skippedReason: 'NO_ACTIVE_DESTINATIONS' };
    }

    const summary = extractMessageSummary(msg.message);
    if (
      summary.contentType === 'protocolMessage' ||
      summary.contentType === 'senderKeyDistributionMessage' ||
      summary.contentType === 'reactionMessage'
    ) {
      return { forwardedCount: 0, skippedReason: 'SYSTEM_CONTENT_TYPE' };
    }

    const messageKind = mapSummaryKind(summary);
    if (!this.isMediaKindAllowed(messageKind)) {
      this.logger.push(
        'INFO',
        'AUTOMATION',
        `Penerusan chat pribadi dilewati: filter tipe ${messageKind} nonaktif (msgId=${msg.key.id || '-'}).`
      );
      return { forwardedCount: 0, skippedReason: `FILTERED_${messageKind}` };
    }

    const participants = await resolveForwardParticipants(sock, msg, this.configManager.get().sensorNomor);
    const senderDigits = participants.senderDigits;
    const resolvedPnJids = participants.senderPnJids;
    const allSenderDigits = Array.from(
      new Set([
        ...(senderDigits ? [senderDigits] : []),
        ...extractCandidateDigits(msg.key, (msg as { participant?: string }).participant),
        ...resolvedPnJids.map((j) => extractJidDigits(j)).filter(Boolean),
      ])
    );

    const enabledRules = this.state.contactRules.filter((r) => r.enabled);
    const excludeRule = enabledRules.find(
      (r) => r.mode === 'EXCLUDE' && allSenderDigits.includes(r.digits)
    );
    if (excludeRule || allSenderDigits.some((d) => this.state.excludedDigits.includes(d))) {
      this.logger.push(
        'INFO',
        'AUTOMATION',
        `Penerusan chat pribadi dilewati: pengirim termasuk daftar pengecualian (msgId=${msg.key.id || '-'}).`
      );
      return { forwardedCount: 0, skippedReason: 'EXCLUDED_CONTACT' };
    }

    const includeRule = enabledRules.find(
      (r) => r.mode === 'INCLUDE' && allSenderDigits.includes(r.digits)
    );
    if (!this.state.includeAllContacts && !includeRule) {
      this.logger.push(
        'INFO',
        'AUTOMATION',
        `Penerusan chat pribadi dilewati: kontak tidak termasuk aturan INCLUDE aktif (msgId=${msg.key.id || '-'}).`
      );
      return { forwardedCount: 0, skippedReason: 'NOT_IN_INCLUDE_RULES' };
    }

    const matchedRuleId = includeRule?.id;
    const matchedRuleName = includeRule?.label;
    const targetDestinations =
      includeRule?.destinationIds && includeRule.destinationIds.length > 0
        ? activeDestinations.filter((d) => includeRule.destinationIds!.includes(d.id))
        : activeDestinations;
    if (targetDestinations.length === 0) {
      return { forwardedCount: 0, skippedReason: 'NO_ACTIVE_DESTINATIONS' };
    }

    const cfg = this.configManager.get();
    const senderNameForLog =
      participants.senderName ||
      (participants.senderNumber !== UNAVAILABLE_NUMBER_LABEL
        ? participants.senderNumber
        : 'Kontak WhatsApp');
    const senderNumberDisplay = participants.senderNumber;
    const originalTsMs = extractEventTimestampMs(msg.messageTimestamp) ?? receivedAtMs;

    const quotedInfo = extractQuotedInfoFromMessage(msg.message);
    let quotedSenderNumber: string | undefined;
    let quotedText: string | undefined;
    if (quotedInfo) {
      const qSummary = extractMessageSummary(quotedInfo.quotedMessage);
      quotedText =
        qSummary.text.trim() ||
        (qSummary.mediaKind ? `[${qSummary.mediaKind}]` : `[${qSummary.contentType || 'Pesan'}]`);
      if (quotedInfo.participant) {
        const qIdentity = await resolveKeyIdentity(sock, {
          remoteJid: quotedInfo.participant,
          participant: quotedInfo.participant,
        });
        quotedSenderNumber = formatNormalizedPhoneDisplay(
          qIdentity.digits[0] || quotedInfo.participant,
          cfg.sensorNomor
        );
      } else {
        quotedSenderNumber = UNAVAILABLE_NUMBER_LABEL;
      }
    }

    const mediaTypeLabel = formatReadableMediaType(messageKind, summary);
    const rawCaptionText = this.state.includeCaption ? summary.text.trim() : '';
    const bodyText =
      rawCaptionText ||
      (summary.mediaKind
        ? `[${mediaTypeLabel}]`
        : summary.text.trim() || `[Tipe Pesan: ${summary.contentType || 'Teks Kosong'}]`);
    const detectedUrlInText = extractFirstUrl(summary.text);

    const caption = formatPrivateForwardCaption({
      senderNumber: senderNumberDisplay,
      recipientNumber: participants.recipientNumber,
      senderName: participants.senderName,
      groupOrigin: participants.groupOrigin,
      botOriginated: participants.botOriginated,
      originalTimestampMs: originalTsMs,
      bodyText,
      mediaType: mediaTypeLabel,
      mediaMimeType: summary.mimeType,
      mediaFileName: summary.fileName,
      mediaUrl: detectedUrlInText || undefined,
      quotedSenderNumber,
      quotedText,
      forwardModeLabel: matchedRuleName ? `Rule: ${matchedRuleName}` : 'Auto Private Forward',
      includeMetadata: this.state.includeMetadata,
    });
    const mediaCaption =
      this.state.includeMetadata
        ? caption
        : this.state.includeCaption && rawCaptionText
          ? rawCaptionText
          : undefined;

    const msgId = msg.key.id || `no_id_${originalTsMs}_${remoteJid}`;

    this.logger.push(
      'INFO',
      'AUTOMATION',
      `Forwarding chat pribadi dimulai (msgId=${msgId}, tipe=${messageKind}, tujuanAktif=${targetDestinations.length}).`
    );

    let mediaBuffer: Buffer | null = null;
    if (summary.mediaKind) {
      mediaBuffer = await this.downloadMediaBuffer(sock, msg);
    }

    let forwardedCount = 0;
    const logSenderLabel = senderNameForLog.replace(/\d{6,}/g, '[redacted]');

    for (const dest of targetDestinations) {
      const dedupKey = `${msgId}::${dest.id}`;
      if (this.hasDedupKey(dedupKey) || this.inFlightForwardKeys.has(dedupKey)) {
        continue;
      }

      const targetJid = this.resolveDestinationJid(sock, dest);
      if (!targetJid) {
        this.appendLog({
          msgId,
          senderLabel: logSenderLabel,
          senderNumber: senderNumberDisplay,
          messageKind,
          destinationId: dest.id,
          destinationLabel: dest.label,
          targetJid: dest.targetJid || '-',
          status: 'FAILED',
          detail: '[INVALID_TARGET] Target JID tidak dapat di-resolve.',
          ruleId: matchedRuleId,
          ruleName: matchedRuleName,
          errorMessage: 'Target JID tidak dapat di-resolve.',
          timestampMs: Date.now(),
        });
        this.logger.push(
          'ERROR',
          'AUTOMATION',
          `Penerusan chat pribadi gagal ke "${dest.label}" (msgId=${msgId}, errorCode=INVALID_TARGET): Target JID tidak dapat di-resolve.`
        );
        continue;
      }

      // Loop prevention: never forward back into the exact incoming chat JID or resolved sender PN JID
      const isSameAsSender = isForwardLoopTarget({
        targetJid,
        remoteJid,
        senderPnJids: resolvedPnJids,
      });
      if (isSameAsSender) {
        this.markDedupKey(dedupKey);
        this.appendLog({
          msgId,
          senderLabel: logSenderLabel,
          senderNumber: senderNumberDisplay,
          messageKind,
          destinationId: dest.id,
          destinationLabel: dest.label,
          targetJid,
          status: 'SKIPPED_LOOP',
          detail: 'Dilewati karena tujuan identik dengan pengirim (pencegahan loop).',
          ruleId: matchedRuleId,
          ruleName: matchedRuleName,
          timestampMs: Date.now(),
        });
        continue;
      }

      this.inFlightForwardKeys.add(dedupKey);
      let captionSentForTwoPart = false;
      try {
        for (let attempt = 1; attempt <= this.maxDeliveryAttempts; attempt += 1) {
          try {
            if (summary.mediaKind && mediaBuffer && mediaBuffer.length > 0) {
              if (summary.mediaKind === 'IMAGE') {
                await this.sendWithRemember(sock, targetJid, {
                  image: mediaBuffer,
                  caption: mediaCaption,
                  mimetype: summary.mimeType || 'image/jpeg',
                });
              } else if (summary.mediaKind === 'VIDEO') {
                await this.sendWithRemember(sock, targetJid, {
                  video: mediaBuffer,
                  caption: mediaCaption,
                  mimetype: summary.mimeType || 'video/mp4',
                  gifPlayback: Boolean(summary.gifPlayback),
                });
              } else if (summary.mediaKind === 'DOCUMENT') {
                await this.sendWithRemember(sock, targetJid, {
                  document: mediaBuffer,
                  fileName: summary.fileName || 'dokumen',
                  mimetype: summary.mimeType || 'application/octet-stream',
                  caption: mediaCaption,
                });
              } else if (summary.mediaKind === 'AUDIO') {
                if (!captionSentForTwoPart && mediaCaption) {
                  await this.sendWithRemember(sock, targetJid, { text: mediaCaption });
                  captionSentForTwoPart = true;
                }
                await this.sendWithRemember(sock, targetJid, {
                  audio: mediaBuffer,
                  mimetype: summary.mimeType || 'audio/ogg; codecs=opus',
                  ptt: Boolean(summary.ptt),
                });
              } else if (summary.mediaKind === 'STICKER') {
                if (!captionSentForTwoPart && mediaCaption) {
                  await this.sendWithRemember(sock, targetJid, { text: mediaCaption });
                  captionSentForTwoPart = true;
                }
                await this.sendWithRemember(sock, targetJid, { sticker: mediaBuffer });
              }

              this.markDedupKey(dedupKey);
              forwardedCount += 1;
              this.appendLog({
                msgId,
                senderLabel: logSenderLabel,
                senderNumber: senderNumberDisplay,
                messageKind,
                destinationId: dest.id,
                destinationLabel: dest.label,
                targetJid,
                status: 'DELIVERED',
                detail:
                  attempt > 1
                    ? `Diteruskan dengan media (${messageKind}) pada percobaan #${attempt}.`
                    : `Diteruskan dengan media (${messageKind}).`,
                ruleId: matchedRuleId,
                ruleName: matchedRuleName,
                timestampMs: Date.now(),
              });
              break;
            } else if (summary.mediaKind) {
              // Safe fallback to formatted text when media failed to download
              const fallbackText = `${caption || `[${mediaTypeLabel}]`}\n\n[Media ${messageKind} gagal diunduh — diteruskan sebagai teks]`;
              await this.sendWithRemember(sock, targetJid, { text: fallbackText });
              this.markDedupKey(dedupKey);
              forwardedCount += 1;
              this.appendLog({
                msgId,
                senderLabel: logSenderLabel,
                senderNumber: senderNumberDisplay,
                messageKind,
                destinationId: dest.id,
                destinationLabel: dest.label,
                targetJid,
                status: 'FALLBACK_TEXT',
                detail: 'Buffer media tidak tersedia; fallback teks berhasil dikirim.',
                ruleId: matchedRuleId,
                ruleName: matchedRuleName,
                timestampMs: Date.now(),
              });
              break;
            } else {
              await this.sendWithRemember(sock, targetJid, { text: caption || bodyText });
              this.markDedupKey(dedupKey);
              forwardedCount += 1;
              this.appendLog({
                msgId,
                senderLabel: logSenderLabel,
                senderNumber: senderNumberDisplay,
                messageKind,
                destinationId: dest.id,
                destinationLabel: dest.label,
                targetJid,
                status: 'DELIVERED',
                detail:
                  attempt > 1
                    ? `Pesan berhasil diteruskan pada percobaan #${attempt}.`
                    : 'Pesan berhasil diteruskan.',
                ruleId: matchedRuleId,
                ruleName: matchedRuleName,
                timestampMs: Date.now(),
              });
              break;
            }
          } catch (err) {
            const { code, cause } = formatForwardErrorDetails(err);
            const transient = isTransientForwardDeliveryError(err);
            if (attempt < this.maxDeliveryAttempts && transient) {
              this.logger.push(
                'WARN',
                'AUTOMATION',
                `Penerusan chat pribadi percobaan #${attempt} ke "${dest.label}" gagal sementara (msgId=${msgId}, errorCode=${code}): ${cause} — mencoba ulang...`
              );
              if (this.deliveryRetryDelayMs > 0) {
                await new Promise((r) => setTimeout(r, this.deliveryRetryDelayMs * attempt));
              }
              continue;
            }

            // Attempt text fallback once if media send threw a terminal error
            if (summary.mediaKind && mediaBuffer) {
              try {
                const fallbackText = `${caption || `[${mediaTypeLabel}]`}\n\n[Media gagal dikirim (${cause}) — diteruskan sebagai teks]`;
                await this.sendWithRemember(sock, targetJid, { text: fallbackText });
                this.markDedupKey(dedupKey);
                forwardedCount += 1;
                this.appendLog({
                  msgId,
                  senderLabel: logSenderLabel,
                  senderNumber: senderNumberDisplay,
                  messageKind,
                  destinationId: dest.id,
                  destinationLabel: dest.label,
                  targetJid,
                  status: 'FALLBACK_TEXT',
                  detail: `Kirim media gagal (${cause}); fallback teks terkirim.`,
                  ruleId: matchedRuleId,
                  ruleName: matchedRuleName,
                  errorMessage: cause,
                  timestampMs: Date.now(),
                });
                break;
              } catch {
                // Fall through to FAILED log below
              }
            }

            this.appendLog({
              msgId,
              senderLabel: logSenderLabel,
              senderNumber: senderNumberDisplay,
              messageKind,
              destinationId: dest.id,
              destinationLabel: dest.label,
              targetJid,
              status: 'FAILED',
              detail: `[${code}] ${cause}`,
              ruleId: matchedRuleId,
              ruleName: matchedRuleName,
              errorMessage: cause,
              timestampMs: Date.now(),
            });
            this.logger.push(
              'ERROR',
              'AUTOMATION',
              `Penerusan chat pribadi ke "${dest.label}" gagal (msgId=${msgId}, errorCode=${code}): ${cause}`
            );
            break;
          }
        }
      } finally {
        this.inFlightForwardKeys.delete(dedupKey);
      }
    }

    if (forwardedCount > 0) {
      this.logger.push(
        'SUCCESS',
        'AUTOMATION',
        `Chat pribadi (${messageKind}) dari ${logSenderLabel} berhasil diteruskan ke ${forwardedCount} tujuan (msgId=${msgId}).`
      );
    }

    return { forwardedCount };
  }

  async forwardExplicitMessage(
    sock: WASocket,
    commandMsg: WAMessage,
    options?: {
      targetArg?: string;
      receivedAtMs?: number;
    }
  ): Promise<{ forwardedCount: number; targetLabels: string[]; caption: string }> {
    const receivedAtMs = options?.receivedAtMs ?? Date.now();
    const cfg = this.configManager.get();
    const remoteJid = commandMsg.key.remoteJid || '';

    const quotedInfo = extractQuotedInfoFromMessage(commandMsg.message);
    let sourceMsg: WAMessage = commandMsg;
    let bodyOverride: string | undefined;

    if (quotedInfo) {
      const botOwnId = sock?.user?.id || '';
      const qParticipant = quotedInfo.participant || undefined;
      const qFromMe = Boolean(
        qParticipant && botOwnId && areJidsSameUser(qParticipant, botOwnId)
      );
      sourceMsg = {
        key: {
          remoteJid,
          id: quotedInfo.stanzaId || `quoted_${receivedAtMs}`,
          participant: qParticipant,
          fromMe: qFromMe,
        },
        messageTimestamp: commandMsg.messageTimestamp,
        message: quotedInfo.quotedMessage,
      };
    } else {
      const cmdSummary = extractMessageSummary(commandMsg.message);
      const stripped = cmdSummary.text.replace(/^[.#!/]?(?:forward|teruskan|fwd)\b/i, '').trim();
      if (!cmdSummary.mediaKind && !stripped) {
        throw new Error('Reply pesan atau kirim media/teks dengan perintah #forward [tujuan].');
      }
      if (!cmdSummary.mediaKind) {
        bodyOverride = stripped;
      }
    }

    const summary = extractMessageSummary(sourceMsg.message);
    const messageKind = mapSummaryKind(summary);
    const participants = await resolveForwardParticipants(sock, sourceMsg, cfg.sensorNomor);
    const originalTsMs =
      extractEventTimestampMs(sourceMsg.messageTimestamp) ?? receivedAtMs;

    const nestedQuoted = extractQuotedInfoFromMessage(sourceMsg.message);
    let quotedSenderNumber: string | undefined;
    let quotedText: string | undefined;
    if (nestedQuoted) {
      const nqSummary = extractMessageSummary(nestedQuoted.quotedMessage);
      quotedText =
        nqSummary.text.trim() ||
        (nqSummary.mediaKind ? `[${nqSummary.mediaKind}]` : `[${nqSummary.contentType || 'Pesan'}]`);
      if (nestedQuoted.participant) {
        const nqId = await resolveKeyIdentity(sock, {
          remoteJid: nestedQuoted.participant,
          participant: nestedQuoted.participant,
        });
        quotedSenderNumber = formatNormalizedPhoneDisplay(
          nqId.digits[0] || nestedQuoted.participant,
          cfg.sensorNomor
        );
      } else {
        quotedSenderNumber = UNAVAILABLE_NUMBER_LABEL;
      }
    }

    const mediaTypeLabel = formatReadableMediaType(messageKind, summary);
    const bodyText =
      bodyOverride ??
      (summary.text.trim() ||
        (summary.mediaKind
          ? `[${mediaTypeLabel}]`
          : `[Tipe Pesan: ${summary.contentType || 'Teks Kosong'}]`));
    const detectedUrlInText = extractFirstUrl(bodyText);

    const caption = formatPrivateForwardCaption({
      senderNumber: participants.senderNumber,
      recipientNumber: participants.recipientNumber,
      senderName: participants.senderName,
      groupOrigin: participants.groupOrigin,
      botOriginated: participants.botOriginated,
      originalTimestampMs: originalTsMs,
      bodyText,
      mediaType: mediaTypeLabel,
      mediaMimeType: summary.mimeType,
      mediaFileName: summary.fileName,
      mediaUrl: detectedUrlInText || undefined,
      quotedSenderNumber,
      quotedText,
      forwardModeLabel: 'Manual Command (#forward)',
    });

    const targets: Array<{ id: string; label: string; jid: string }> = [];
    const rawTargetArg = (options?.targetArg || '').trim();
    if (rawTargetArg) {
      const explicit = resolveExplicitForwardTargetArg(sock, rawTargetArg);
      if (explicit) {
        targets.push({
          id: explicit.mode === 'OWNER' ? 'manual_owner' : 'manual_arg',
          label: explicit.label,
          jid: explicit.jid,
        });
      }
    }

    if (targets.length === 0) {
      const activeDestinations = this.state.destinations.filter((d) => d.enabled);
      for (const dest of activeDestinations) {
        const jid = this.resolveDestinationJid(sock, dest);
        if (jid && !targets.some((t) => areSameForwardTargetJid(t.jid, jid))) {
          targets.push({ id: dest.id, label: dest.label, jid });
        }
      }
    }

    if (targets.length === 0) {
      const fallbackJid =
        this.callbacks.resolveFallbackDestination?.(sock) ?? resolveForwardDestinationJid(sock, cfg);
      if (fallbackJid) {
        targets.push({
          id: 'default_tujuan',
          label: 'Tujuan Penerusan Aktif',
          jid: jidNormalizedUser(fallbackJid),
        });
      }
    }

    if (targets.length === 0) {
      throw new Error('Tidak ada tujuan penerusan aktif. Atur tujuan dengan #tujuan atau panel Private Chat Forwarder.');
    }

    let mediaBuffer: Buffer | null = null;
    if (summary.mediaKind) {
      mediaBuffer = await this.downloadMediaBuffer(sock, sourceMsg);
    }

    let forwardedCount = 0;
    const targetLabels: string[] = [];

    for (const target of targets) {
      if (summary.mediaKind && mediaBuffer && mediaBuffer.length > 0) {
        if (summary.mediaKind === 'IMAGE') {
          await this.sendWithRemember(sock, target.jid, {
            image: mediaBuffer,
            caption,
            mimetype: summary.mimeType || 'image/jpeg',
          });
        } else if (summary.mediaKind === 'VIDEO') {
          await this.sendWithRemember(sock, target.jid, {
            video: mediaBuffer,
            caption,
            mimetype: summary.mimeType || 'video/mp4',
            gifPlayback: Boolean(summary.gifPlayback),
          });
        } else if (summary.mediaKind === 'DOCUMENT') {
          await this.sendWithRemember(sock, target.jid, {
            document: mediaBuffer,
            fileName: summary.fileName || 'dokumen',
            mimetype: summary.mimeType || 'application/octet-stream',
            caption,
          });
        } else if (summary.mediaKind === 'AUDIO') {
          await this.sendWithRemember(sock, target.jid, { text: caption });
          await this.sendWithRemember(sock, target.jid, {
            audio: mediaBuffer,
            mimetype: summary.mimeType || 'audio/ogg; codecs=opus',
            ptt: Boolean(summary.ptt),
          });
        } else if (summary.mediaKind === 'STICKER') {
          await this.sendWithRemember(sock, target.jid, { text: caption });
          await this.sendWithRemember(sock, target.jid, { sticker: mediaBuffer });
        }
      } else if (summary.mediaKind) {
        await this.sendWithRemember(sock, target.jid, {
          text: `${caption}\n\n[Media ${messageKind} tidak tersedia — diteruskan sebagai teks]`,
        });
      } else {
        await this.sendWithRemember(sock, target.jid, { text: caption });
      }
      forwardedCount += 1;
      targetLabels.push(target.label);
    }

    this.logger.push(
      'SUCCESS',
      'AUTOMATION',
      `Penerusan manual (#forward) terkirim ke ${forwardedCount} tujuan.`
    );

    return { forwardedCount, targetLabels, caption };
  }
}
