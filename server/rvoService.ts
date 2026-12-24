import {
  extractMessageContent,
  getContentType,
  jidNormalizedUser,
  type WAMessage,
  type WASocket,
  type proto,
} from '@whiskeysockets/baileys';
import type { ConfigManager } from './configManager.ts';
import { isGroupTransportJid } from './groupIdentity.ts';
import { sanitizeLogText, type StructuredBotLogger } from './logger.ts';
import {
  isPhoneNumberJid,
  unwrapMessageContainers,
  type CachedAuditMessage,
  type MessageMonitor,
} from './messageMonitor.ts';
import type {
  DownloadedMediaOutcome,
  StoryAndMediaHandler,
} from './storyHandler.ts';
import type { BotActivityStats, BotLanguage, CapturedStatusMedia } from './types.ts';

export const RVO_COMMAND_NAME = 'rvo';

export const RVO_COMMAND_ALIASES = [
  'rvo',
  'vv',
  'vo',
  'viewonce',
  'readviewonce',
  'rvv',
] as const;

const RVO_COMMAND_ALIAS_SET = new Set<string>(RVO_COMMAND_ALIASES);

/** Default cache TTL for on-demand RVO lookup (6 hours). */
export const RVO_CACHE_MAX_AGE_MS = 6 * 60 * 60 * 1000;

export function isRvoCommand(commandName: string): boolean {
  return RVO_COMMAND_ALIAS_SET.has(String(commandName ?? '').trim().toLowerCase());
}

export type RvoSupportedMediaKind = 'IMAGE' | 'VIDEO' | 'AUDIO';

export interface RvoUnwrapResult {
  unwrapped: proto.IMessage | null;
  isViewOnce: boolean;
  contentType: string;
  kind: RvoSupportedMediaKind | null;
  mimeType: string;
  caption?: string;
  ptt?: boolean;
  gifPlayback?: boolean;
  hasMediaPayload: boolean;
}

export interface QuotedReplyReference {
  stanzaId: string;
  remoteJid: string;
  participant?: string;
  quotedMessage?: proto.IMessage | null;
}

export type RvoCanonicalOutcomeCode =
  | 'SUCCESS'
  | 'INCOMPLETE_PAYLOAD'
  | 'MEDIA_UNAVAILABLE'
  | 'UNSUPPORTED'
  | 'INVALID_REPLY_CONTEXT'
  | 'DOWNLOAD_FAILED'
  | 'PRIVACY_RESTRICTED';

export type RvoDiagnosticStatus =
  | 'SUCCESS'
  | 'MESSAGE_NOT_FOUND'
  | 'CACHE_MISS'
  | 'PAYLOAD_INCOMPLETE'
  | 'RESTART_NO_MEDIA_PAYLOAD'
  | 'MEDIA_UNAVAILABLE'
  | 'DOWNLOAD_FAILED'
  | 'UNSUPPORTED_MEDIA'
  | 'PRIVACY_RESTRICTED';

export interface RvoExecutionResult {
  ok: boolean;
  status:
    | 'SENT'
    | 'DISABLED'
    | 'NO_REPLY'
    | 'NOT_FOUND'
    | 'NOT_VIEW_ONCE'
    | 'UNSUPPORTED_MEDIA'
    | 'INCOMPLETE_PAYLOAD'
    | 'DOWNLOAD_FAILED'
    | 'SEND_FAILED'
    | 'DUPLICATE_IN_FLIGHT'
    | 'INVALID_CONTEXT';
  outcomeCode?: RvoCanonicalOutcomeCode;
  diagnosticStatus?: RvoDiagnosticStatus;
  cacheMissReason?: 'HIT' | 'NOT_IN_CACHE' | 'EXPIRED' | 'NO_MEDIA_PAYLOAD' | 'JID_MISMATCH' | 'RESTART_NO_MEDIA_PAYLOAD';
  fromCache?: boolean;
  resolvedFrom?: 'MEDIA_INDEX' | 'MESSAGE_CACHE' | 'QUOTED_PAYLOAD';
  mediaKind?: RvoSupportedMediaKind;
  hasCaption?: boolean;
  sentMessageId?: string;
  replyText?: string;
}

export function deriveRvoDiagnosticStatus(result: RvoExecutionResult): RvoDiagnosticStatus {
  if (result.ok && result.status === 'SENT') return 'SUCCESS';
  switch (result.status) {
    case 'DISABLED':
      return 'PRIVACY_RESTRICTED';
    case 'NO_REPLY':
      return 'MESSAGE_NOT_FOUND';
    case 'INCOMPLETE_PAYLOAD':
      return 'PAYLOAD_INCOMPLETE';
    case 'NOT_FOUND':
      if (result.cacheMissReason === 'RESTART_NO_MEDIA_PAYLOAD') {
        return 'RESTART_NO_MEDIA_PAYLOAD';
      }
      return result.cacheMissReason === 'NOT_IN_CACHE' || result.cacheMissReason === 'EXPIRED'
        ? 'CACHE_MISS'
        : 'MEDIA_UNAVAILABLE';
    case 'NOT_VIEW_ONCE':
    case 'UNSUPPORTED_MEDIA':
      return 'UNSUPPORTED_MEDIA';
    case 'DOWNLOAD_FAILED':
    case 'SEND_FAILED':
      return 'DOWNLOAD_FAILED';
    default:
      return 'MEDIA_UNAVAILABLE';
  }
}

export interface RvoExecutionDeps {
  botId: string;
  sock: WASocket;
  msg: WAMessage;
  prefix?: string;
  configManager: ConfigManager;
  storyHandler: Pick<
    StoryAndMediaHandler,
    'readCapturedMediaBufferById' | 'downloadViewOnceMediaForRvo'
  >;
  messageMonitor: Pick<MessageMonitor, 'getCachedMessage'> &
    Partial<Pick<MessageMonitor, 'inspectCacheLookup'>>;
  logger: StructuredBotLogger;
  patchStats: (updater: (prev: BotActivityStats) => BotActivityStats) => void;
  rememberSentId: (id: string | undefined | null) => void;
  inFlightKeys?: Set<string>;
  cacheMaxAgeMs?: number;
  onMediaLinked?: (item: CapturedStatusMedia, sourceChatId: string, sourceMessageId: string) => void;
}

const VIEW_ONCE_WRAPPER_KEYS = [
  'viewOnceMessage',
  'viewOnceMessageV2',
  'viewOnceMessageV2Extension',
] as const;

const RECURSIVE_WRAPPER_KEYS = [
  'ephemeralMessage',
  'viewOnceMessage',
  'viewOnceMessageV2',
  'viewOnceMessageV2Extension',
  'documentWithCaptionMessage',
  'editedMessage',
  'associatedChildMessage',
  'groupStatusMessage',
  'groupStatusMessageV2',
  'statusMentionMessage',
  'deviceSentMessage',
] as const;

const CONTEXT_INFO_KEYS = [
  'extendedTextMessage',
  'imageMessage',
  'videoMessage',
  'ptvMessage',
  'documentMessage',
  'stickerMessage',
  'audioMessage',
  'buttonsResponseMessage',
  'listResponseMessage',
  'templateButtonReplyMessage',
  'interactiveResponseMessage',
] as const;

const defaultInFlightRvoKeys = new Set<string>();

function normalizeComparableJid(jid: string | null | undefined): string {
  const trimmed = String(jid ?? '').trim();
  if (!trimmed) return '';
  if (isGroupTransportJid(trimmed)) return trimmed.toLowerCase();
  try {
    return jidNormalizedUser(trimmed).toLowerCase();
  } catch {
    return trimmed.toLowerCase();
  }
}

function jidsMatchChat(a: string | null | undefined, b: string | null | undefined): boolean {
  const normA = normalizeComparableJid(a);
  const normB = normalizeComparableJid(b);
  if (!normA || !normB) return false;
  return normA === normB;
}

function jidsMatchChatWithAlt(
  target: string | null | undefined,
  primary: string | null | undefined,
  alt: string | null | undefined
): boolean {
  return jidsMatchChat(target, primary) || (Boolean(alt) && jidsMatchChat(target, alt));
}

function extractUserDigits(jid: string | null | undefined): string {
  const trimmed = String(jid ?? '').trim();
  if (!trimmed) return '';
  return (trimmed.split('@')[0] ?? '').split(':')[0]?.replace(/\D/g, '') ?? '';
}

function safeSenderLabel(rawName: string | null | undefined): string {
  const clean = String(rawName ?? '')
    .trim()
    .replace(/\d{6,}/g, '[redacted]');
  return clean || 'Kontak';
}

function isMediaPayloadPresent(mediaObj: Record<string, unknown> | null | undefined): boolean {
  if (!mediaObj || typeof mediaObj !== 'object') return false;
  const mediaKey = mediaObj.mediaKey;
  const hasKey =
    (mediaKey instanceof Uint8Array && mediaKey.byteLength > 0) ||
    (Array.isArray(mediaKey) && mediaKey.length > 0) ||
    (typeof mediaKey === 'string' && mediaKey.trim().length > 0);
  const hasDirectPath = typeof mediaObj.directPath === 'string' && mediaObj.directPath.trim().length > 0;
  const hasUrl = typeof mediaObj.url === 'string' && mediaObj.url.trim().length > 0;
  return hasKey || hasDirectPath || hasUrl;
}

/**
 * Unwraps WhatsApp message container wrappers (including ephemeralMessage,
 * viewOnceMessage*, documentWithCaptionMessage, and editedMessage) and
 * detects whether the message is View Once along with verbatim caption metadata.
 */
export function unwrapViewOnceMessage(
  rawMsg: proto.IMessage | null | undefined
): RvoUnwrapResult {
  if (!rawMsg || typeof rawMsg !== 'object') {
    return {
      unwrapped: null,
      isViewOnce: false,
      contentType: '',
      kind: null,
      mimeType: '',
      hasMediaPayload: false,
    };
  }

  let isViewOnce = false;
  let current: proto.IMessage | null | undefined = rawMsg;

  for (let depth = 0; depth < 12 && current && typeof current === 'object'; depth += 1) {
    const record = current as Record<string, unknown>;

    for (const voKey of VIEW_ONCE_WRAPPER_KEYS) {
      if (record[voKey]) {
        isViewOnce = true;
      }
    }

    let next: proto.IMessage | null | undefined;
    for (const key of RECURSIVE_WRAPPER_KEYS) {
      const container = record[key] as { message?: proto.IMessage | null } | null | undefined;
      if (container && typeof container === 'object' && container.message) {
        next = container.message;
        break;
      }
    }

    if (next) {
      current = next;
      continue;
    }

    const innerUnwrapped = unwrapMessageContainers(current);
    if (innerUnwrapped && innerUnwrapped !== current) {
      current = innerUnwrapped;
      continue;
    }

    const extracted = extractMessageContent(current);
    if (extracted && extracted !== current) {
      current = extracted;
      continue;
    }

    break;
  }

  if (!current || typeof current !== 'object') {
    return {
      unwrapped: null,
      isViewOnce,
      contentType: '',
      kind: null,
      mimeType: '',
      hasMediaPayload: false,
    };
  }

  const contentType = getContentType(current) ?? '';
  let kind: RvoSupportedMediaKind | null = null;
  let mimeType = '';
  let caption: string | undefined;
  let ptt: boolean | undefined;
  let gifPlayback: boolean | undefined;
  let hasMediaPayload = false;

  if (current.imageMessage) {
    const img = current.imageMessage;
    if (img.viewOnce) isViewOnce = true;
    kind = 'IMAGE';
    mimeType = img.mimetype || 'image/jpeg';
    if (typeof img.caption === 'string' && img.caption.length > 0) {
      caption = img.caption;
    }
    hasMediaPayload = isMediaPayloadPresent(img as unknown as Record<string, unknown>);
  } else if (current.videoMessage || current.ptvMessage) {
    const vid = current.videoMessage ?? current.ptvMessage!;
    if ((vid as { viewOnce?: boolean | null }).viewOnce) isViewOnce = true;
    kind = 'VIDEO';
    mimeType = vid.mimetype || 'video/mp4';
    if (typeof vid.caption === 'string' && vid.caption.length > 0) {
      caption = vid.caption;
    }
    gifPlayback = Boolean((vid as { gifPlayback?: boolean | null }).gifPlayback);
    hasMediaPayload = isMediaPayloadPresent(vid as unknown as Record<string, unknown>);
  } else if (current.audioMessage) {
    const aud = current.audioMessage;
    if (aud.viewOnce) isViewOnce = true;
    kind = 'AUDIO';
    mimeType = aud.mimetype || 'audio/ogg; codecs=opus';
    ptt = Boolean(aud.ptt);
    hasMediaPayload = isMediaPayloadPresent(aud as unknown as Record<string, unknown>);
  }

  return {
    unwrapped: current,
    isViewOnce,
    contentType:
      contentType ||
      (current.imageMessage
        ? 'imageMessage'
        : current.videoMessage
          ? 'videoMessage'
          : current.ptvMessage
            ? 'ptvMessage'
            : current.audioMessage
              ? 'audioMessage'
              : ''),
    kind,
    mimeType,
    caption,
    ptt,
    gifPlayback,
    hasMediaPayload,
  };
}

/**
 * Extracts quoted reply metadata from an incoming command message, unwrapping
 * ephemeral/edited outer containers so replies in disappearing chats resolve properly.
 */
export function extractQuotedReplyRef(msg: WAMessage | null | undefined): QuotedReplyReference | null {
  if (!msg?.message || typeof msg.message !== 'object') return null;

  const unwrapRes = unwrapViewOnceMessage(msg.message);
  const candidates: Array<proto.IMessage | null | undefined> = [
    unwrapRes.unwrapped,
    unwrapMessageContainers(msg.message),
    msg.message,
  ];

  for (const candidate of candidates) {
    if (!candidate || typeof candidate !== 'object') continue;
    const record = candidate as Record<string, unknown>;
    for (const key of CONTEXT_INFO_KEYS) {
      const node = record[key] as { contextInfo?: Record<string, unknown> } | null | undefined;
      const ctx = node?.contextInfo;
      if (!ctx || typeof ctx !== 'object') continue;
      const stanzaId = typeof ctx.stanzaId === 'string' ? ctx.stanzaId.trim() : '';
      const quotedMessage =
        ctx.quotedMessage && typeof ctx.quotedMessage === 'object'
          ? (ctx.quotedMessage as proto.IMessage)
          : null;
      if (!stanzaId && !quotedMessage) continue;
      const remoteJid =
        typeof ctx.remoteJid === 'string' && ctx.remoteJid.trim()
          ? ctx.remoteJid.trim()
          : msg.key?.remoteJid || '';
      const participant =
        typeof ctx.participant === 'string' && ctx.participant.trim()
          ? ctx.participant.trim()
          : undefined;
      return {
        stanzaId,
        remoteJid,
        participant,
        quotedMessage,
      };
    }
  }

  return null;
}

/**
 * Builds the outgoing Baileys media payload with View Once stripped and
 * original caption preserved verbatim (omitted when absent — never "undefined"/"null").
 */
export function buildRvoMediaPayload(params: {
  kind: RvoSupportedMediaKind;
  buffer: Buffer;
  mimeType: string;
  caption?: string;
  ptt?: boolean;
  gifPlayback?: boolean;
}):
  | { image: Buffer; mimetype: string; caption?: string }
  | { video: Buffer; mimetype: string; gifPlayback?: boolean; caption?: string }
  | { audio: Buffer; mimetype: string; ptt: boolean } {
  const safeCaption =
    typeof params.caption === 'string' && params.caption.length > 0
      ? params.caption
      : undefined;

  if (params.kind === 'IMAGE') {
    const payload: { image: Buffer; mimetype: string; caption?: string } = {
      image: params.buffer,
      mimetype: params.mimeType || 'image/jpeg',
    };
    if (safeCaption !== undefined) payload.caption = safeCaption;
    return payload;
  }

  if (params.kind === 'VIDEO') {
    const payload: { video: Buffer; mimetype: string; gifPlayback?: boolean; caption?: string } = {
      video: params.buffer,
      mimetype: params.mimeType || 'video/mp4',
    };
    if (params.gifPlayback) payload.gifPlayback = true;
    if (safeCaption !== undefined) payload.caption = safeCaption;
    return payload;
  }

  return {
    audio: params.buffer,
    mimetype: params.mimeType || 'audio/ogg; codecs=opus',
    ptt: Boolean(params.ptt),
  };
}

function getRvoMessages(lang: BotLanguage, prefix: string) {
  const displayPrefix = prefix || '.';
  if (lang === 'en') {
    return {
      disabled: 'View Once feature is currently disabled. Enable it in Bot Features or via #set viewonce on.',
      noReply: `Reply to a View Once message with ${displayPrefix}rvo to process its media.`,
      notFound: 'Media was not found or is no longer accessible.',
      incomplete:
        'WhatsApp did not provide a complete media payload for this View Once reply (or the original message is no longer cached).',
      notViewOnce: 'The replied message is not a View Once media message.',
      unsupported: 'This media format is not supported yet.',
      failed: 'Failed to process media. Please try again while the message is still available.',
    };
  }
  return {
    disabled: 'Fitur View Once sedang nonaktif. Aktifkan di Fitur Bot atau lewat #set viewonce on.',
    noReply: `Balas pesan View Once dengan ${displayPrefix}rvo untuk memproses medianya.`,
    notFound: 'Media tidak ditemukan atau sudah tidak dapat diakses.',
    incomplete:
      'WhatsApp tidak menyertakan payload media lengkap pada reply View Once ini (atau pesan asli sudah tidak ada di cache lokal).',
    notViewOnce: 'Pesan yang dibalas bukan media View Once.',
    unsupported: 'Format media ini belum didukung.',
    failed: 'Gagal memproses media. Silakan coba kembali jika pesan masih tersedia.',
  };
}

async function sendSafeTextReply(
  sock: WASocket,
  remoteJid: string,
  text: string,
  quotedMsg: WAMessage,
  rememberSentId: (id: string | undefined | null) => void,
  patchStats: (updater: (prev: BotActivityStats) => BotActivityStats) => void
): Promise<void> {
  try {
    const sent = await sock.sendMessage(remoteJid, { text }, { quoted: quotedMsg });
    rememberSentId(sent?.key?.id);
    patchStats((prev) => ({
      ...prev,
      messagesOut: (prev.messagesOut ?? 0) + 1,
    }));
  } catch {
    // Non-fatal: avoid crashing runtime when replying fails
  }
}

function isFromSelfParticipant(sock: WASocket, participant: string | undefined): boolean {
  if (!participant) return false;
  const partDigits = extractUserDigits(participant);
  if (!partDigits) return false;
  const selfDigits = extractUserDigits(sock.user?.id);
  const selfLidDigits = extractUserDigits(sock.user?.lid);
  return Boolean(
    (selfDigits && selfDigits === partDigits) ||
      (selfLidDigits && selfLidDigits === partDigits)
  );
}

function normalizeCaption(raw: string | null | undefined): string | undefined {
  return typeof raw === 'string' && raw.length > 0 ? raw : undefined;
}

function isSenderCompatible(
  indexedSenderJid: string | undefined,
  replyParticipant: string | undefined
): boolean {
  if (!indexedSenderJid || !replyParticipant) return true;
  if (!isPhoneNumberJid(indexedSenderJid) || !isPhoneNumberJid(replyParticipant)) return true;
  const a = extractUserDigits(indexedSenderJid);
  const b = extractUserDigits(replyParticipant);
  if (!a || !b) return true;
  return a === b;
}

/**
 * Single core execution path for all RVO aliases:
 * .rvo, .vv, .vo, .viewonce, .readviewonce, .rvv
 */
export async function executeRvoCommand(deps: RvoExecutionDeps): Promise<RvoExecutionResult> {
  const result = await executeRvoCommandCore(deps);
  return {
    ...result,
    diagnosticStatus: result.diagnosticStatus ?? deriveRvoDiagnosticStatus(result),
  };
}

async function executeRvoCommandCore(deps: RvoExecutionDeps): Promise<RvoExecutionResult> {
  const {
    botId,
    sock,
    msg,
    prefix = '.',
    configManager,
    storyHandler,
    messageMonitor,
    logger,
    patchStats,
    rememberSentId,
    cacheMaxAgeMs = RVO_CACHE_MAX_AGE_MS,
  } = deps;
  const inFlightKeys = deps.inFlightKeys ?? defaultInFlightRvoKeys;
  const config = configManager.get();
  const lang: BotLanguage = config.language === 'en' ? 'en' : 'id';
  const copy = getRvoMessages(lang, prefix);
  const remoteJid = String(msg.key?.remoteJid ?? '').trim();

  const remoteJidAlt = String(msg.key?.remoteJidAlt ?? '').trim() || undefined;

  if (!remoteJid || remoteJid === 'status@broadcast' || !remoteJid.includes('@')) {
    return { ok: false, status: 'INVALID_CONTEXT', outcomeCode: 'INVALID_REPLY_CONTEXT' };
  }

  if (!config.viewOnce) {
    await sendSafeTextReply(sock, remoteJid, copy.disabled, msg, rememberSentId, patchStats);
    return {
      ok: false,
      status: 'DISABLED',
      outcomeCode: 'PRIVACY_RESTRICTED',
      replyText: copy.disabled,
    };
  }

  const quotedRef = extractQuotedReplyRef(msg);
  if (!quotedRef) {
    await sendSafeTextReply(sock, remoteJid, copy.noReply, msg, rememberSentId, patchStats);
    return {
      ok: false,
      status: 'NO_REPLY',
      outcomeCode: 'INVALID_REPLY_CONTEXT',
      replyText: copy.noReply,
    };
  }

  // Strictly prevent cross-chat resolution when quoted context names a different chat
  // (allowing same-chat LID <-> PN remoteJidAlt pairing attached to this exact message).
  if (quotedRef.remoteJid && !jidsMatchChatWithAlt(quotedRef.remoteJid, remoteJid, remoteJidAlt)) {
    logger.push(
      'WARN',
      'VIEW_ONCE',
      'RVO ditolak: chat ID pesan yang dibalas tidak cocok dengan chat perintah.'
    );
    await sendSafeTextReply(sock, remoteJid, copy.notFound, msg, rememberSentId, patchStats);
    return {
      ok: false,
      status: 'NOT_FOUND',
      outcomeCode: 'MEDIA_UNAVAILABLE',
      replyText: copy.notFound,
    };
  }

  const stanzaId = quotedRef.stanzaId;
  const cmdId = String(msg.key?.id ?? '').trim();
  const dedupKey = `${botId}:${remoteJid}:${cmdId || stanzaId || 'anon'}`;
  if (inFlightKeys.has(dedupKey)) {
    return { ok: false, status: 'DUPLICATE_IN_FLIGHT', outcomeCode: 'INVALID_REPLY_CONTEXT' };
  }

  inFlightKeys.add(dedupKey);
  try {
    // 1. Check message cache with strict chat ID (plus same-message remoteJidAlt) & TTL validation
    let cachedEntry: CachedAuditMessage | null = null;
    let cacheMissReason:
      | 'HIT'
      | 'NOT_IN_CACHE'
      | 'EXPIRED'
      | 'NO_MEDIA_PAYLOAD'
      | 'JID_MISMATCH'
      | 'RESTART_NO_MEDIA_PAYLOAD' = 'NOT_IN_CACHE';
    if (stanzaId) {
      if (typeof messageMonitor.inspectCacheLookup === 'function') {
        const lookup = messageMonitor.inspectCacheLookup(stanzaId, {
          expectedRemoteJid: remoteJid,
          expectedRemoteJidAlt: remoteJidAlt,
          maxAgeMs: cacheMaxAgeMs,
        });
        cachedEntry = lookup.entry;
        cacheMissReason = lookup.missReason;
      } else {
        cachedEntry = messageMonitor.getCachedMessage(stanzaId, {
          expectedRemoteJid: remoteJid,
          expectedRemoteJidAlt: remoteJidAlt,
          maxAgeMs: cacheMaxAgeMs,
        });
        cacheMissReason = cachedEntry ? 'HIT' : 'NOT_IN_CACHE';
      }
    }

    // 2. Check existing persistent media index first (reuse stored View Once media when valid)
    const quotedInfo = quotedRef.quotedMessage ? unwrapViewOnceMessage(quotedRef.quotedMessage) : null;
    const cachedInfo = cachedEntry?.rawMessage?.message
      ? unwrapViewOnceMessage(cachedEntry.rawMessage.message)
      : null;

    const isRestartPersistedMediaStub = Boolean(
      cachedEntry &&
        (!cachedEntry.rawMessage?.message ||
          (cachedEntry.summary?.mediaKind && (!cachedInfo || (!cachedInfo.kind && !cachedInfo.hasMediaPayload))))
    );

    if (isRestartPersistedMediaStub) {
      cacheMissReason = 'RESTART_NO_MEDIA_PAYLOAD';
    } else if (cachedEntry && cachedInfo && cachedInfo.kind && !cachedInfo.hasMediaPayload) {
      cacheMissReason = 'NO_MEDIA_PAYLOAD';
    } else if (cachedEntry && cachedInfo && !cachedInfo.unwrapped && !cachedInfo.kind) {
      cacheMissReason = 'RESTART_NO_MEDIA_PAYLOAD';
    }

    if (stanzaId) {
      const indexed = storyHandler.readCapturedMediaBufferById(stanzaId);
      if (indexed && indexed.buffer.length > 0) {
        const { item, buffer } = indexed;
        // Verify we never pull a cross-chat message or unrelated story item
        const crossChatEntry = messageMonitor.getCachedMessage(stanzaId, {
          maxAgeMs: undefined,
        });
        const crossChatConflict = Boolean(
          crossChatEntry &&
            !jidsMatchChatWithAlt(crossChatEntry.remoteJid, remoteJid, remoteJidAlt) &&
            !jidsMatchChatWithAlt(crossChatEntry.rawMessage?.key?.remoteJidAlt, remoteJid, remoteJidAlt)
        );
        const allowedSource = item.source === 'VIEW_ONCE' || Boolean(cachedEntry);
        const senderOk = isSenderCompatible(item.senderJid, quotedRef.participant);

        if (crossChatConflict || !allowedSource || !senderOk) {
          logger.push(
            'WARN',
            'VIEW_ONCE',
            `RVO melewati entri media index (${stanzaId}): validasi chat/sumber tidak cocok.`
          );
        } else if (item.kind === 'IMAGE' || item.kind === 'VIDEO' || item.kind === 'AUDIO') {
          const preservedCaption =
            quotedInfo?.caption ?? cachedInfo?.caption ?? normalizeCaption(item.caption);
          const payload = buildRvoMediaPayload({
            kind: item.kind,
            buffer,
            mimeType: item.mimeType || quotedInfo?.mimeType || cachedInfo?.mimeType || '',
            caption: preservedCaption,
            ptt: quotedInfo?.ptt ?? cachedInfo?.ptt,
            gifPlayback: quotedInfo?.gifPlayback ?? cachedInfo?.gifPlayback,
          });
          try {
            const sent = await sock.sendMessage(remoteJid, payload, { quoted: msg });
            rememberSentId(sent?.key?.id);
            patchStats((prev) => ({
              ...prev,
              messagesOut: (prev.messagesOut ?? 0) + 1,
            }));
            logger.push(
              'INFO',
              'VIEW_ONCE',
              `RVO berhasil mengirim media dari media index (tipe=${item.kind}, caption=${preservedCaption !== undefined ? 'yes' : 'no'}, fromCache=true).`
            );
            deps.onMediaLinked?.(item, remoteJid, stanzaId);
            return {
              ok: true,
              status: 'SENT',
              outcomeCode: 'SUCCESS',
              fromCache: true,
              resolvedFrom: 'MEDIA_INDEX',
              mediaKind: item.kind,
              hasCaption: preservedCaption !== undefined,
              sentMessageId: sent?.key?.id ?? undefined,
            };
          } catch (sendErr) {
            const reason = sanitizeLogText(
              sendErr instanceof Error ? sendErr.message : 'Unknown send error'
            );
            logger.push('ERROR', 'VIEW_ONCE', `RVO gagal mengirim media (cache): ${reason}`);
            await sendSafeTextReply(sock, remoteJid, copy.failed, msg, rememberSentId, patchStats);
            return {
              ok: false,
              status: 'SEND_FAILED',
              outcomeCode: 'DOWNLOAD_FAILED',
              replyText: copy.failed,
            };
          }
        }
      }
    }

    // 3. Resolve target WAMessage from cache (if full media payload) or quoted payload
    let resolvedFrom: 'MESSAGE_CACHE' | 'QUOTED_PAYLOAD' | null = null;
    let targetMsg: WAMessage | null = null;
    let info: RvoUnwrapResult | null = null;

    if (cachedEntry && cachedInfo && cachedInfo.unwrapped && !isRestartPersistedMediaStub) {
      if (cachedInfo.hasMediaPayload || !quotedInfo?.hasMediaPayload) {
        resolvedFrom = 'MESSAGE_CACHE';
        targetMsg = cachedEntry.rawMessage;
        info = cachedInfo;
      }
    }

    if ((!targetMsg || (!info?.hasMediaPayload && quotedInfo?.hasMediaPayload)) && quotedRef.quotedMessage && quotedInfo) {
      resolvedFrom = 'QUOTED_PAYLOAD';
      targetMsg = {
        key: {
          remoteJid,
          id: stanzaId || `rvo_${Date.now()}`,
          participant: quotedRef.participant,
          fromMe: isFromSelfParticipant(sock, quotedRef.participant),
        },
        message: quotedRef.quotedMessage,
      };
      info = quotedInfo;
    }

    if (!targetMsg || !info || !resolvedFrom || !info.unwrapped) {
      logger.push(
        'INFO',
        'VIEW_ONCE',
        `RVO tidak menemukan pesan sumber di cache, media index, maupun payload reply (cacheReason=${cacheMissReason}).`
      );
      await sendSafeTextReply(sock, remoteJid, copy.notFound, msg, rememberSentId, patchStats);
      return {
        ok: false,
        status: 'NOT_FOUND',
        outcomeCode: 'MEDIA_UNAVAILABLE',
        cacheMissReason,
        replyText: copy.notFound,
      };
    }

    // Check View Once flag (either on chosen payload or on companion source)
    const isViewOnce = Boolean(info.isViewOnce || cachedInfo?.isViewOnce || quotedInfo?.isViewOnce);
    if (!isViewOnce) {
      await sendSafeTextReply(sock, remoteJid, copy.notViewOnce, msg, rememberSentId, patchStats);
      return {
        ok: false,
        status: 'NOT_VIEW_ONCE',
        outcomeCode: 'UNSUPPORTED',
        replyText: copy.notViewOnce,
      };
    }

    if (!info.kind) {
      logger.push(
        'INFO',
        'VIEW_ONCE',
        `RVO format media belum didukung (contentType=${info.contentType || 'unknown'}).`
      );
      await sendSafeTextReply(sock, remoteJid, copy.unsupported, msg, rememberSentId, patchStats);
      return {
        ok: false,
        status: 'UNSUPPORTED_MEDIA',
        outcomeCode: 'UNSUPPORTED',
        replyText: copy.unsupported,
      };
    }

    if (!info.hasMediaPayload) {
      logger.push(
        'WARN',
        'VIEW_ONCE',
        `RVO payload media tidak lengkap atau media key hilang (tipe=${info.kind}, source=${resolvedFrom}, cacheHit=${String(Boolean(cachedEntry))}, cacheReason=${cacheMissReason}, quotedHasMedia=${String(Boolean(quotedInfo?.hasMediaPayload))}).`
      );
      await sendSafeTextReply(sock, remoteJid, copy.incomplete, msg, rememberSentId, patchStats);
      return {
        ok: false,
        status: 'INCOMPLETE_PAYLOAD',
        outcomeCode: 'INCOMPLETE_PAYLOAD',
        cacheMissReason,
        resolvedFrom,
        mediaKind: info.kind,
        replyText: copy.incomplete,
      };
    }

    // 4. Download via existing StoryAndMediaHandler pipeline (reuses retry, reuploadRequest, temp cleanup, media index)
    const senderJid =
      targetMsg.key.participantAlt ||
      targetMsg.key.participant ||
      quotedRef.participant ||
      remoteJid;
    const senderLabel = safeSenderLabel(cachedEntry?.senderName || targetMsg.pushName || msg.pushName);

    const dlRes = await storyHandler.downloadViewOnceMediaForRvo(
      sock,
      targetMsg,
      info.unwrapped,
      info.contentType,
      senderJid,
      senderLabel
    );

    if (!dlRes.outcome) {
      logger.push(
        'WARN',
        'VIEW_ONCE',
        `RVO unduhan gagal (tipe=${info.kind}, source=${resolvedFrom}, transient=${String(dlRes.transientFailure)}).`
      );
      const userMsg = dlRes.nonMedia
        ? copy.unsupported
        : dlRes.transientFailure
          ? copy.failed
          : copy.notFound;
      await sendSafeTextReply(sock, remoteJid, userMsg, msg, rememberSentId, patchStats);
      return {
        ok: false,
        status: dlRes.nonMedia ? 'UNSUPPORTED_MEDIA' : 'DOWNLOAD_FAILED',
        outcomeCode: dlRes.nonMedia ? 'UNSUPPORTED' : 'DOWNLOAD_FAILED',
        resolvedFrom,
        mediaKind: info.kind,
        replyText: userMsg,
      };
    }

    const downloaded: DownloadedMediaOutcome = dlRes.outcome;
    if (!dlRes.fromCache) {
      patchStats((prev) => ({
        ...prev,
        viewOnceCaptured: prev.viewOnceCaptured + 1,
      }));
    }

    const preservedCaption =
      info.caption ??
      quotedInfo?.caption ??
      cachedInfo?.caption ??
      normalizeCaption((downloaded.item as CapturedStatusMedia).caption);

    const payload = buildRvoMediaPayload({
      kind: downloaded.item.kind as RvoSupportedMediaKind,
      buffer: downloaded.buffer,
      mimeType: downloaded.item.mimeType || info.mimeType,
      caption: preservedCaption,
      ptt: downloaded.ptt ?? info.ptt,
      gifPlayback: downloaded.gifPlayback ?? info.gifPlayback,
    });

    try {
      const sent = await sock.sendMessage(remoteJid, payload, { quoted: msg });
      rememberSentId(sent?.key?.id);
      patchStats((prev) => ({
        ...prev,
        messagesOut: (prev.messagesOut ?? 0) + 1,
      }));
      logger.push(
        'INFO',
        'VIEW_ONCE',
        `RVO berhasil memproses dan mengirim media (tipe=${downloaded.item.kind}, caption=${preservedCaption !== undefined ? 'yes' : 'no'}, source=${resolvedFrom}, fromCache=${String(Boolean(dlRes.fromCache))}).`
      );
      if (stanzaId) {
        deps.onMediaLinked?.(downloaded.item as CapturedStatusMedia, remoteJid, stanzaId);
      }
      return {
        ok: true,
        status: 'SENT',
        outcomeCode: 'SUCCESS',
        fromCache: Boolean(dlRes.fromCache),
        resolvedFrom,
        mediaKind: downloaded.item.kind as RvoSupportedMediaKind,
        hasCaption: preservedCaption !== undefined,
        sentMessageId: sent?.key?.id ?? undefined,
      };
    } catch (sendErr) {
      const reason = sanitizeLogText(
        sendErr instanceof Error ? sendErr.message : 'Unknown send error'
      );
      logger.push('ERROR', 'VIEW_ONCE', `RVO gagal mengirim media hasil proses: ${reason}`);
      await sendSafeTextReply(sock, remoteJid, copy.failed, msg, rememberSentId, patchStats);
      return {
        ok: false,
        status: 'SEND_FAILED',
        outcomeCode: 'DOWNLOAD_FAILED',
        resolvedFrom,
        mediaKind: downloaded.item.kind as RvoSupportedMediaKind,
        replyText: copy.failed,
      };
    }
  } finally {
    inFlightKeys.delete(dedupKey);
  }
}
