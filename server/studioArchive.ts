import fs from 'node:fs';
import path from 'node:path';
import { jidNormalizedUser, type WAMessage, type proto } from '@whiskeysockets/baileys';
import { resolveSafeSubpath, type ConfigManager } from './configManager.ts';
import type { ContactManager } from './contactManager.ts';
import { isGroupTransportJid } from './groupIdentity.ts';
import { maskPhoneNumber, normalizePhoneDigits, type StructuredBotLogger } from './logger.ts';
import {
  extractMessageSummary,
  isNonPersonJid,
  isPhoneNumberJid,
  unwrapMessageContainers,
  type ExtractedMessageSummary,
} from './messageMonitor.ts';
import { hasViewOnceContainerOrFlag } from './storyHandler.ts';
import { extractEventTimestampMs } from './timeFormat.ts';
import type {
  CapturedStatusMedia,
  StudioChatType,
  StudioContactPayload,
  StudioConversationSummary,
  StudioConversationsResponse,
  StudioFilterCategory,
  StudioLocationPayload,
  StudioMediaAvailability,
  StudioMessageKind,
  StudioMessageRecord,
  StudioMessagesResponse,
  StudioQuotedRef,
  StudioReadReceiptPolicy,
  StudioRetentionPolicy,
} from './types.ts';

export const STUDIO_ARCHIVE_SCHEMA_VERSION = 1;

export const DEFAULT_STUDIO_RETENTION: StudioRetentionPolicy = {
  maxMessagesPerChat: 250,
  maxConversations: 200,
  maxAgeDays: 90,
};

interface PersistedConversationMeta {
  chatId: string;
  chatType: StudioChatType;
  displayName: string;
  identityLabel: string;
  archived: boolean;
  archivedAtMs?: number;
  updatedAtMs: number;
}

interface PersistedStudioArchive {
  schemaVersion: number;
  botId: string;
  retention: StudioRetentionPolicy;
  conversations: Record<string, PersistedConversationMeta>;
  messages: StudioMessageRecord[];
  updatedAtMs: number;
}

export interface StudioArchiveCallbacks {
  botId: string;
  getCapturedMediaById?: (id: string) => CapturedStatusMedia | null;
  getAutoReadChatEnabled?: () => boolean;
  getGroupSubject?: (groupJid: string) => string | undefined;
}

const ALLOWED_MEDIA_MIME_RE =
  /^(image\/(jpeg|jpg|png|webp|gif)|video\/(mp4|webm|3gpp|quicktime)|audio\/(ogg|mpeg|mp4|aac|wav|webm)|application\/(pdf|vnd\.openxmlformats-officedocument\.[a-z0-9.+-]+|vnd\.ms-[a-z0-9.+-]+|msword|zip|x-zip-compressed|json|text\/plain)|text\/plain)/i;

function safeIdToken(raw: string): string {
  return String(raw ?? '')
    .trim()
    .replace(/[^a-zA-Z0-9._:@-]/g, '_')
    .slice(0, 160);
}

export function sanitizeStudioChatId(raw: string | null | undefined): string {
  const trimmed = String(raw ?? '').trim();
  if (!trimmed || !trimmed.includes('@')) return '';
  if (trimmed === 'status@broadcast' || trimmed.endsWith('@newsletter')) return '';
  if (isGroupTransportJid(trimmed)) {
    return trimmed;
  }
  try {
    return jidNormalizedUser(trimmed);
  } catch {
    return trimmed;
  }
}

export function makeStudioMessageRecordId(chatId: string, messageId: string): string {
  return `${safeIdToken(chatId)}::${safeIdToken(messageId)}`;
}

export function sanitizeStudioFilename(raw: string | null | undefined, fallback = 'media.bin'): string {
  const base = path.basename(String(raw ?? '').replace(/\\/g, '/')).trim();
  const cleaned = base.replace(/[^\w.\-() ]+/g, '_').replace(/^\.+/, '');
  return (cleaned || fallback).slice(0, 120);
}

function sanitizeDisplayName(raw: string | null | undefined, fallback: string): string {
  const clean = String(raw ?? '').trim();
  if (!clean) return fallback;
  if (/@(lid|s\.whatsapp\.net|g\.us|broadcast|newsletter)$/i.test(clean)) return fallback;
  return clean.slice(0, 80);
}

function parseVcardPhone(vcard: string | undefined): string | undefined {
  if (!vcard) return undefined;
  const m = /TEL[^:]*:([+\d\s()-]{6,24})/i.exec(vcard);
  if (!m) return undefined;
  const digits = normalizePhoneDigits(m[1]);
  return digits.length >= 6 ? `+${digits}` : undefined;
}

function extractLocationPayload(raw: proto.IMessage | null | undefined): StudioLocationPayload | undefined {
  const loc = raw?.locationMessage;
  if (loc && typeof loc.degreesLatitude === 'number' && typeof loc.degreesLongitude === 'number') {
    return {
      latitude: loc.degreesLatitude,
      longitude: loc.degreesLongitude,
      name: typeof loc.name === 'string' && loc.name.trim() ? loc.name.trim().slice(0, 120) : undefined,
      address:
        typeof loc.address === 'string' && loc.address.trim()
          ? loc.address.trim().slice(0, 200)
          : undefined,
    };
  }
  const live = raw?.liveLocationMessage;
  if (live && typeof live.degreesLatitude === 'number' && typeof live.degreesLongitude === 'number') {
    return {
      latitude: live.degreesLatitude,
      longitude: live.degreesLongitude,
      name: typeof live.caption === 'string' && live.caption.trim() ? live.caption.trim().slice(0, 120) : 'Live Location',
    };
  }
  return undefined;
}

function extractContactPayload(raw: proto.IMessage | null | undefined): StudioContactPayload | undefined {
  if (raw?.contactMessage) {
    const c = raw.contactMessage;
    return {
      displayName: sanitizeDisplayName(c.displayName, 'Kontak WhatsApp'),
      phone: parseVcardPhone(c.vcard ?? undefined),
      vcard: typeof c.vcard === 'string' ? c.vcard.slice(0, 600) : undefined,
    };
  }
  const firstArray = raw?.contactsArrayMessage?.contacts?.[0];
  if (firstArray) {
    return {
      displayName: sanitizeDisplayName(firstArray.displayName, 'Kontak WhatsApp'),
      phone: parseVcardPhone(firstArray.vcard ?? undefined),
      vcard: typeof firstArray.vcard === 'string' ? firstArray.vcard.slice(0, 600) : undefined,
    };
  }
  return undefined;
}

function classifyStudioMessageKind(
  summary: ExtractedMessageSummary,
  unwrapped: proto.IMessage | null | undefined,
  isViewOnce: boolean
): StudioMessageKind {
  if (summary.mediaKind === 'IMAGE') return 'IMAGE';
  if (summary.mediaKind === 'VIDEO') return summary.gifPlayback ? 'GIF' : 'VIDEO';
  if (summary.mediaKind === 'AUDIO') return summary.ptt ? 'VOICE_NOTE' : 'AUDIO';
  if (summary.mediaKind === 'STICKER') return 'STICKER';
  if (summary.mediaKind === 'DOCUMENT') return 'DOCUMENT';
  if (unwrapped?.locationMessage || unwrapped?.liveLocationMessage) return 'LOCATION';
  if (unwrapped?.contactMessage || unwrapped?.contactsArrayMessage) return 'CONTACT';
  if (isViewOnce) return 'VIEW_ONCE';
  if (
    summary.contentType === 'conversation' ||
    summary.contentType === 'extendedTextMessage' ||
    summary.text
  ) {
    return 'TEXT';
  }
  return 'OTHER';
}

function extractQuotedRef(rawMessage: proto.IMessage | null | undefined): StudioQuotedRef | undefined {
  if (!rawMessage || typeof rawMessage !== 'object') return undefined;
  const unwrapped = unwrapMessageContainers(rawMessage) ?? rawMessage;
  const rec = unwrapped as Record<string, unknown>;
  const keys = [
    'extendedTextMessage',
    'imageMessage',
    'videoMessage',
    'ptvMessage',
    'documentMessage',
    'stickerMessage',
    'audioMessage',
  ];
  for (const key of keys) {
    const node = rec[key] as { contextInfo?: Record<string, unknown> } | undefined;
    const ctx = node?.contextInfo;
    if (!ctx || typeof ctx !== 'object') continue;
    const quotedMsg = ctx.quotedMessage as proto.IMessage | undefined;
    const stanzaId = typeof ctx.stanzaId === 'string' ? ctx.stanzaId.trim() : undefined;
    const participant = typeof ctx.participant === 'string' ? ctx.participant.trim() : undefined;
    if (!quotedMsg && !stanzaId) continue;

    if (quotedMsg) {
      const qUnwrapped = unwrapMessageContainers(quotedMsg) ?? quotedMsg;
      const qSummary = extractMessageSummary(quotedMsg);
      const qIsVo = hasViewOnceContainerOrFlag(quotedMsg);
      const qKind = classifyStudioMessageKind(qSummary, qUnwrapped, qIsVo);
      return {
        stanzaId,
        participant,
        text: qSummary.text ? qSummary.text.slice(0, 240) : undefined,
        messageKind: qKind,
      };
    }
    return { stanzaId, participant };
  }
  return undefined;
}

function formatPreviewText(record: StudioMessageRecord): string {
  const cap = (record.caption || '').trim();
  const txt = (record.textContent || '').trim();
  switch (record.messageKind) {
    case 'IMAGE':
      return cap || 'Foto';
    case 'VIDEO':
      return cap || 'Video';
    case 'GIF':
      return cap || 'GIF';
    case 'AUDIO':
      return 'Audio';
    case 'VOICE_NOTE':
      return 'Pesan suara';
    case 'STICKER':
      return 'Stiker';
    case 'DOCUMENT':
      return record.mediaFileName || cap || 'Dokumen';
    case 'LOCATION':
      return record.location?.name || 'Lokasi';
    case 'CONTACT':
      return record.contact?.displayName || 'Kontak';
    case 'VIEW_ONCE':
      return cap || 'Media View Once';
    default:
      return txt || 'Pesan';
  }
}

function isMediaKind(kind: StudioMessageKind): boolean {
  return (
    kind === 'IMAGE' ||
    kind === 'VIDEO' ||
    kind === 'GIF' ||
    kind === 'AUDIO' ||
    kind === 'VOICE_NOTE' ||
    kind === 'STICKER' ||
    kind === 'DOCUMENT' ||
    kind === 'VIEW_ONCE'
  );
}

function clampRetention(raw?: Partial<StudioRetentionPolicy>): StudioRetentionPolicy {
  const maxMessagesPerChat = Number(raw?.maxMessagesPerChat);
  const maxConversations = Number(raw?.maxConversations);
  const maxAgeDays = Number(raw?.maxAgeDays);
  return {
    maxMessagesPerChat:
      Number.isFinite(maxMessagesPerChat) && maxMessagesPerChat >= 20
        ? Math.min(2000, Math.floor(maxMessagesPerChat))
        : DEFAULT_STUDIO_RETENTION.maxMessagesPerChat,
    maxConversations:
      Number.isFinite(maxConversations) && maxConversations >= 10
        ? Math.min(1000, Math.floor(maxConversations))
        : DEFAULT_STUDIO_RETENTION.maxConversations,
    maxAgeDays:
      Number.isFinite(maxAgeDays) && maxAgeDays >= 1
        ? Math.min(3650, Math.floor(maxAgeDays))
        : DEFAULT_STUDIO_RETENTION.maxAgeDays,
  };
}

/**
 * Local read-only conversation mirror/archive for WA AGENT Studio / Inbox.
 *
 * CRITICAL GUARANTEE:
 * StudioArchiveStore holds NO reference to WASocket and NEVER invokes readMessages()
 * or any WhatsApp read receipt API. Opening conversations only updates local
 * `openedInStudio` state.
 */
export class StudioArchiveStore {
  private readonly archivePath: string;
  private readonly studioMediaDir: string;
  private readonly configManager: ConfigManager;
  private readonly contactManager: ContactManager;
  private readonly logger: StructuredBotLogger;
  private readonly callbacks: StudioArchiveCallbacks;

  private retention: StudioRetentionPolicy = { ...DEFAULT_STUDIO_RETENTION };
  private conversations = new Map<string, PersistedConversationMeta>();
  private messagesById = new Map<string, StudioMessageRecord>();
  private updatedAtMs = Date.now();
  private persistTimer: ReturnType<typeof setTimeout> | null = null;
  private dirty = false;

  constructor(
    storageRootDir: string,
    configManager: ConfigManager,
    contactManager: ContactManager,
    logger: StructuredBotLogger,
    callbacks: StudioArchiveCallbacks
  ) {
    const resolvedRoot = path.resolve(storageRootDir);
    fs.mkdirSync(resolvedRoot, { recursive: true });
    this.archivePath = resolveSafeSubpath(resolvedRoot, 'studio_archive.json');
    this.studioMediaDir = resolveSafeSubpath(configManager.getDownloadsBaseDir(), 'studio');
    this.configManager = configManager;
    this.contactManager = contactManager;
    this.logger = logger;
    this.callbacks = callbacks;
    this.loadFromDisk();
  }

  private loadFromDisk(): void {
    if (!fs.existsSync(this.archivePath)) return;
    try {
      const raw = JSON.parse(fs.readFileSync(this.archivePath, 'utf8')) as Partial<PersistedStudioArchive>;
      // Safe additive migration across schema versions without deleting user archive
      this.retention = clampRetention(raw.retention);
      this.conversations.clear();
      this.messagesById.clear();

      if (raw.conversations && typeof raw.conversations === 'object') {
        for (const [key, val] of Object.entries(raw.conversations)) {
          if (!val || typeof val !== 'object') continue;
          const chatId = sanitizeStudioChatId(val.chatId || key);
          if (!chatId) continue;
          this.conversations.set(chatId, {
            chatId,
            chatType: val.chatType === 'GROUP' || isGroupTransportJid(chatId) ? 'GROUP' : 'PERSONAL',
            displayName: sanitizeDisplayName(val.displayName, chatId.split('@')[0] || 'Kontak'),
            identityLabel: String(val.identityLabel || '').slice(0, 64),
            archived: val.archived === true,
            archivedAtMs: typeof val.archivedAtMs === 'number' ? val.archivedAtMs : undefined,
            updatedAtMs: typeof val.updatedAtMs === 'number' ? val.updatedAtMs : Date.now(),
          });
        }
      }

      if (Array.isArray(raw.messages)) {
        for (const rec of raw.messages) {
          if (!rec || typeof rec !== 'object') continue;
          const chatId = sanitizeStudioChatId(rec.chatId);
          const messageId = String(rec.messageId ?? '').trim();
          if (!chatId || !messageId) continue;
          const id = makeStudioMessageRecordId(chatId, messageId);
          if (this.messagesById.has(id)) continue;
          this.messagesById.set(id, {
            ...rec,
            id,
            chatId,
            messageId,
            openedInStudio: rec.openedInStudio === true,
            archivedAtMs: typeof rec.archivedAtMs === 'number' ? rec.archivedAtMs : Date.now(),
            timestampMs: typeof rec.timestampMs === 'number' ? rec.timestampMs : Date.now(),
            direction: rec.direction === 'OUTGOING' ? 'OUTGOING' : 'INCOMING',
            mediaAvailability: rec.mediaAvailability || 'NONE',
          });
        }
      }

      this.updatedAtMs = typeof raw.updatedAtMs === 'number' ? raw.updatedAtMs : Date.now();
      this.applyRetentionLimits();
    } catch {
      this.logger.push('WARN', 'SYSTEM', 'Arsip Studio tidak dapat dibaca; memulai state baru di memori tanpa menghapus file.');
    }
  }

  private scheduleSave(): void {
    this.dirty = true;
    if (this.persistTimer) return;
    this.persistTimer = setTimeout(() => {
      this.persistTimer = null;
      this.flush();
    }, 250);
    this.persistTimer.unref?.();
  }

  flush(): void {
    if (this.persistTimer) {
      clearTimeout(this.persistTimer);
      this.persistTimer = null;
    }
    if (!this.dirty && fs.existsSync(this.archivePath)) return;
    try {
      const convObj: Record<string, PersistedConversationMeta> = {};
      for (const [k, v] of this.conversations.entries()) {
        convObj[k] = v;
      }
      const payload: PersistedStudioArchive = {
        schemaVersion: STUDIO_ARCHIVE_SCHEMA_VERSION,
        botId: this.callbacks.botId,
        retention: this.retention,
        conversations: convObj,
        messages: Array.from(this.messagesById.values()),
        updatedAtMs: this.updatedAtMs,
      };
      const tmpPath = `${this.archivePath}.${process.pid}.${Date.now()}.tmp`;
      fs.writeFileSync(tmpPath, JSON.stringify(payload), 'utf8');
      fs.renameSync(tmpPath, this.archivePath);
      this.dirty = false;
    } catch {
      this.logger.push('WARN', 'SYSTEM', 'Gagal menyimpan arsip lokal Studio.');
    }
  }

  dispose(): void {
    this.flush();
  }

  private getReadReceiptPolicy(): StudioReadReceiptPolicy {
    const cfg = this.configManager.get();
    return {
      studioNeverSendsReadReceipts: true,
      autoReadChatEnabled: Boolean(this.callbacks.getAutoReadChatEnabled?.()),
      autoReadStatusEnabled: Boolean(cfg.autoReadStatus),
    };
  }

  private resolveMediaAvailability(record: StudioMessageRecord): StudioMediaAvailability {
    if (!isMediaKind(record.messageKind)) {
      return 'NONE';
    }
    if (record.mediaLocalPath) {
      try {
        const abs = resolveSafeSubpath(this.configManager.getDownloadsBaseDir(), record.mediaLocalPath);
        if (fs.existsSync(abs) && fs.statSync(abs).size > 0) {
          return 'AVAILABLE';
        }
        return 'UNAVAILABLE';
      } catch {
        return 'UNAVAILABLE';
      }
    }
    const lookupId = record.rvoLinkedMediaId || record.mediaId || record.messageId;
    if (lookupId && this.callbacks.getCapturedMediaById) {
      const item = this.callbacks.getCapturedMediaById(lookupId);
      if (item?.localRelativePath) {
        try {
          const abs = resolveSafeSubpath(this.configManager.getDownloadsBaseDir(), item.localRelativePath);
          if (fs.existsSync(abs) && fs.statSync(abs).size > 0) {
            return 'AVAILABLE';
          }
          return 'UNAVAILABLE';
        } catch {
          return 'UNAVAILABLE';
        }
      }
    }
    return record.mediaAvailability === 'PENDING'
      ? 'PENDING'
      : record.mediaAvailability === 'EXPIRED'
        ? 'EXPIRED'
        : 'UNAVAILABLE';
  }

  private hydrateRecord(record: StudioMessageRecord): StudioMessageRecord {
    if (!isMediaKind(record.messageKind)) {
      return record;
    }
    const liveAvailability = this.resolveMediaAvailability(record);
    if (liveAvailability === record.mediaAvailability) {
      return record;
    }
    return {
      ...record,
      mediaAvailability: liveAvailability,
      mediaUnavailableReason:
        liveAvailability === 'UNAVAILABLE'
          ? record.mediaUnavailableReason || 'File media tidak tersimpan atau sudah dihapus.'
          : undefined,
    };
  }

  private resolveContactDisplayName(chatId: string, pushName?: string | null): { displayName: string; identityLabel: string } {
    const cfg = this.configManager.get();
    if (isGroupTransportJid(chatId)) {
      const subject = this.callbacks.getGroupSubject?.(chatId);
      return {
        displayName: sanitizeDisplayName(subject, `Grup ${chatId.split('@')[0]?.slice(-6) || ''}`.trim()),
        identityLabel: chatId,
      };
    }
    const contact = this.contactManager.getAll().find((c) => {
      const norm = sanitizeStudioChatId(c.jid);
      return norm === chatId;
    });
    const cleanPush = sanitizeDisplayName(pushName, '');
    const digits = isPhoneNumberJid(chatId) ? chatId.split('@')[0] || '' : '';
    const identityLabel = digits ? `+${maskPhoneNumber(digits, cfg.sensorNomor)}` : 'Kontak WhatsApp';
    const displayName = sanitizeDisplayName(contact?.name, cleanPush || identityLabel);
    return { displayName, identityLabel };
  }

  private applyRetentionLimits(): void {
    const now = Date.now();
    const maxAgeMs = this.retention.maxAgeDays * 24 * 60 * 60 * 1000;
    const byChat = new Map<string, StudioMessageRecord[]>();

    for (const [id, rec] of this.messagesById.entries()) {
      if (now - rec.timestampMs > maxAgeMs) {
        this.messagesById.delete(id);
        continue;
      }
      const list = byChat.get(rec.chatId) ?? [];
      list.push(rec);
      byChat.set(rec.chatId, list);
    }

    for (const [chatId, list] of byChat.entries()) {
      if (list.length > this.retention.maxMessagesPerChat) {
        list.sort((a, b) => b.timestampMs - a.timestampMs);
        const drop = list.slice(this.retention.maxMessagesPerChat);
        for (const old of drop) {
          this.messagesById.delete(old.id);
        }
        byChat.set(chatId, list.slice(0, this.retention.maxMessagesPerChat));
      }
    }

    // Remove empty conversations not manually kept
    for (const chatId of Array.from(this.conversations.keys())) {
      if (!byChat.has(chatId)) {
        this.conversations.delete(chatId);
      }
    }

    // Enforce max conversations
    if (this.conversations.size > this.retention.maxConversations) {
      const ordered = Array.from(this.conversations.values()).sort(
        (a, b) => a.updatedAtMs - b.updatedAtMs
      );
      const excess = ordered.length - this.retention.maxConversations;
      for (let i = 0; i < excess; i += 1) {
        const dropChat = ordered[i].chatId;
        this.conversations.delete(dropChat);
        for (const [id, rec] of this.messagesById.entries()) {
          if (rec.chatId === dropChat) this.messagesById.delete(id);
        }
      }
    }
  }

  /**
   * Archives a WhatsApp message into the local read-only Studio inbox.
   * Deduplicates strictly on (chatId, messageId). Never invokes readMessages().
   */
  archiveMessage(
    msg: WAMessage,
    preExtractedSummary?: ExtractedMessageSummary
  ): StudioMessageRecord | null {
    if (!msg?.key?.id || !msg.message) return null;
    const rawRemote = msg.key.remoteJid || '';
    if (!rawRemote || isNonPersonJid(rawRemote) && !isGroupTransportJid(rawRemote)) {
      return null;
    }
    const chatId = sanitizeStudioChatId(rawRemote);
    if (!chatId) return null;

    const messageId = String(msg.key.id).trim();
    const recordId = makeStudioMessageRecordId(chatId, messageId);
    if (this.messagesById.has(recordId)) {
      return this.hydrateRecord(this.messagesById.get(recordId)!);
    }

    const summary = preExtractedSummary ?? extractMessageSummary(msg.message);
    if (
      summary.contentType === 'protocolMessage' ||
      summary.contentType === 'senderKeyDistributionMessage' ||
      summary.contentType === 'reactionMessage'
    ) {
      return null;
    }

    const unwrapped = unwrapMessageContainers(msg.message) ?? msg.message;
    const isViewOnce = hasViewOnceContainerOrFlag(msg.message);
    const kind = classifyStudioMessageKind(summary, unwrapped, isViewOnce);
    const direction = msg.key.fromMe ? 'OUTGOING' : 'INCOMING';
    const timestampMs = extractEventTimestampMs(msg.messageTimestamp) ?? Date.now();
    const senderId = msg.key.fromMe
      ? 'self'
      : msg.key.participantAlt || msg.key.participant || chatId;

    const isGroup = isGroupTransportJid(chatId);
    const { displayName, identityLabel } = this.resolveContactDisplayName(
      chatId,
      msg.key.fromMe ? undefined : msg.pushName
    );
    const senderName = msg.key.fromMe
      ? 'Anda'
      : sanitizeDisplayName(msg.pushName, isGroup ? 'Anggota' : displayName);

    const captionRaw =
      unwrapped?.imageMessage?.caption ??
      unwrapped?.videoMessage?.caption ??
      unwrapped?.ptvMessage?.caption ??
      unwrapped?.documentMessage?.caption ??
      undefined;
    const caption = typeof captionRaw === 'string' && captionRaw.length > 0 ? captionRaw : undefined;
    const textContent = isMediaKind(kind) ? '' : summary.text || '';

    const linkedMedia = this.callbacks.getCapturedMediaById?.(messageId) ?? null;
    const mediaAvailability: StudioMediaAvailability = !isMediaKind(kind)
      ? 'NONE'
      : linkedMedia?.localRelativePath
        ? 'AVAILABLE'
        : isViewOnce
          ? 'PENDING'
          : 'UNAVAILABLE';

    const mediaObj =
      unwrapped?.imageMessage ??
      unwrapped?.videoMessage ??
      unwrapped?.ptvMessage ??
      unwrapped?.audioMessage ??
      unwrapped?.stickerMessage ??
      unwrapped?.documentMessage;
    const rawFileLength = (mediaObj as { fileLength?: number | LongLike | null } | undefined)?.fileLength;
    const parsedBytes =
      typeof rawFileLength === 'number'
        ? rawFileLength
        : rawFileLength && typeof (rawFileLength as LongLike).toNumber === 'function'
          ? (rawFileLength as LongLike).toNumber()
          : undefined;
    const rawSeconds = (mediaObj as { seconds?: number | null } | undefined)?.seconds;

    const record: StudioMessageRecord = {
      id: recordId,
      chatId,
      messageId,
      senderId,
      senderName,
      timestampMs,
      direction,
      messageKind: kind,
      textContent,
      caption,
      quoted: extractQuotedRef(msg.message),
      mediaId: linkedMedia?.id,
      mediaLocalPath: linkedMedia?.localRelativePath,
      mediaMimeType: linkedMedia?.mimeType || summary.mimeType || undefined,
      mediaFileName: sanitizeStudioFilename(linkedMedia?.fileName || summary.fileName, '') || undefined,
      mediaSizeBytes:
        typeof parsedBytes === 'number' && Number.isFinite(parsedBytes) && parsedBytes > 0
          ? Math.floor(parsedBytes)
          : undefined,
      mediaDurationSec:
        typeof rawSeconds === 'number' && Number.isFinite(rawSeconds) && rawSeconds > 0
          ? Math.floor(rawSeconds)
          : undefined,
      mediaAvailability,
      mediaUnavailableReason:
        mediaAvailability === 'UNAVAILABLE'
          ? 'Media belum tersimpan di arsip lokal.'
          : mediaAvailability === 'PENDING'
            ? 'Menunggu ekstraksi View Once / perintah .rvo.'
            : undefined,
      isViewOnce: isViewOnce || undefined,
      rvoLinkedMediaId: linkedMedia?.source === 'VIEW_ONCE' ? linkedMedia.id : undefined,
      location: kind === 'LOCATION' ? extractLocationPayload(unwrapped) : undefined,
      contact: kind === 'CONTACT' ? extractContactPayload(unwrapped) : undefined,
      sourceMeta: {
        sourceType: linkedMedia ? 'MEDIA_INDEX' : 'LIVE',
        contentType: summary.contentType || undefined,
      },
      openedInStudio: direction === 'OUTGOING',
      openedInStudioAtMs: direction === 'OUTGOING' ? timestampMs : undefined,
      archivedAtMs: Date.now(),
    };

    this.messagesById.set(recordId, record);

    const existingConv = this.conversations.get(chatId);
    this.conversations.set(chatId, {
      chatId,
      chatType: isGroup ? 'GROUP' : 'PERSONAL',
      displayName: existingConv?.displayName && !isGroup && msg.key.fromMe
        ? existingConv.displayName
        : displayName,
      identityLabel: existingConv?.identityLabel || identityLabel,
      archived: existingConv?.archived ?? false,
      archivedAtMs: existingConv?.archivedAtMs,
      updatedAtMs: Math.max(existingConv?.updatedAtMs ?? 0, timestampMs),
    });

    this.updatedAtMs = Date.now();
    this.applyRetentionLimits();
    this.scheduleSave();
    return this.hydrateRecord(record);
  }

  /**
   * Links a captured media item (from StoryHandler View Once / RVO) to an existing
   * archived message without duplicating files on disk.
   */
  linkCapturedMedia(chatIdRaw: string, messageId: string, mediaItem: CapturedStatusMedia, sourceType: 'RVO' | 'MEDIA_INDEX' = 'RVO'): boolean {
    const chatId = sanitizeStudioChatId(chatIdRaw);
    if (!chatId || !messageId) return false;
    const recordId = makeStudioMessageRecordId(chatId, messageId);
    const existing = this.messagesById.get(recordId);
    if (!existing) return false;

    const updated: StudioMessageRecord = {
      ...existing,
      mediaId: mediaItem.id,
      mediaLocalPath: mediaItem.localRelativePath,
      mediaMimeType: mediaItem.mimeType || existing.mediaMimeType,
      mediaFileName: sanitizeStudioFilename(mediaItem.fileName, '') || existing.mediaFileName,
      caption:
        existing.caption !== undefined
          ? existing.caption
          : typeof mediaItem.caption === 'string' && mediaItem.caption.length > 0
            ? mediaItem.caption
            : undefined,
      mediaAvailability: 'AVAILABLE',
      mediaUnavailableReason: undefined,
      rvoLinkedMediaId: sourceType === 'RVO' ? mediaItem.id : existing.rvoLinkedMediaId,
      sourceMeta: {
        ...existing.sourceMeta,
        sourceType,
      },
    };
    this.messagesById.set(recordId, updated);
    this.updatedAtMs = Date.now();
    this.scheduleSave();
    return true;
  }

  /**
   * Saves a small media buffer safely under downloads/studio/<chatHash>/ and links it.
   * Rejects path traversal and unsupported MIME types.
   */
  attachLocalMediaBuffer(
    chatIdRaw: string,
    messageId: string,
    buffer: Buffer,
    mimeType: string,
    fileName?: string
  ): boolean {
    if (!Buffer.isBuffer(buffer) || buffer.length === 0) return false;
    const chatId = sanitizeStudioChatId(chatIdRaw);
    if (!chatId || !messageId) return false;
    const recordId = makeStudioMessageRecordId(chatId, messageId);
    const existing = this.messagesById.get(recordId);
    if (!existing) return false;

    const safeMime = (mimeType || 'application/octet-stream').split(';')[0].trim();
    if (!ALLOWED_MEDIA_MIME_RE.test(safeMime)) return false;

    const chatFolder = safeIdToken(chatId).replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 48) || 'chat';
    const safeFile = sanitizeStudioFilename(fileName || `${safeIdToken(messageId)}.bin`, 'media.bin');
    const dir = resolveSafeSubpath(this.studioMediaDir, chatFolder);
    fs.mkdirSync(dir, { recursive: true });
    const absPath = resolveSafeSubpath(dir, safeFile);
    if (!fs.existsSync(absPath)) {
      fs.writeFileSync(absPath, buffer);
    }
    const relPath = path.relative(this.configManager.getDownloadsBaseDir(), absPath);

    this.messagesById.set(recordId, {
      ...existing,
      mediaLocalPath: relPath,
      mediaMimeType: mimeType || safeMime,
      mediaFileName: safeFile,
      mediaSizeBytes: buffer.length,
      mediaAvailability: 'AVAILABLE',
      mediaUnavailableReason: undefined,
    });
    this.updatedAtMs = Date.now();
    this.scheduleSave();
    return true;
  }

  /**
   * Marks all messages in a conversation as opened strictly inside Studio.
   * NEVER triggers any WhatsApp read receipt.
   */
  markConversationOpenedInStudio(chatIdRaw: string): { updatedCount: number; chatId: string } {
    const chatId = sanitizeStudioChatId(chatIdRaw);
    if (!chatId) return { updatedCount: 0, chatId: '' };
    const now = Date.now();
    let updatedCount = 0;
    for (const [id, rec] of this.messagesById.entries()) {
      if (rec.chatId === chatId && !rec.openedInStudio) {
        this.messagesById.set(id, {
          ...rec,
          openedInStudio: true,
          openedInStudioAtMs: now,
        });
        updatedCount += 1;
      }
    }
    if (updatedCount > 0) {
      this.updatedAtMs = now;
      this.scheduleSave();
    }
    return { updatedCount, chatId };
  }

  setConversationArchived(chatIdRaw: string, archived: boolean): StudioConversationSummary | null {
    const chatId = sanitizeStudioChatId(chatIdRaw);
    const meta = this.conversations.get(chatId);
    if (!meta) return null;
    this.conversations.set(chatId, {
      ...meta,
      archived,
      archivedAtMs: archived ? Date.now() : undefined,
    });
    this.updatedAtMs = Date.now();
    this.scheduleSave();
    return this.buildConversationSummary(chatId);
  }

  updateRetention(policy: Partial<StudioRetentionPolicy>): StudioRetentionPolicy {
    this.retention = clampRetention({ ...this.retention, ...policy });
    this.applyRetentionLimits();
    this.updatedAtMs = Date.now();
    this.scheduleSave();
    return { ...this.retention };
  }

  getRetention(): StudioRetentionPolicy {
    return { ...this.retention };
  }

  private buildConversationSummary(chatId: string): StudioConversationSummary | null {
    const meta = this.conversations.get(chatId);
    if (!meta) return null;
    const msgs: StudioMessageRecord[] = [];
    for (const rec of this.messagesById.values()) {
      if (rec.chatId === chatId) msgs.push(this.hydrateRecord(rec));
    }
    if (msgs.length === 0) return null;
    msgs.sort((a, b) => b.timestampMs - a.timestampMs || b.messageId.localeCompare(a.messageId));
    const latest = msgs[0];
    const unopenedCount = msgs.filter((m) => m.direction === 'INCOMING' && !m.openedInStudio).length;
    return {
      chatId: meta.chatId,
      chatType: meta.chatType,
      displayName: meta.displayName,
      identityLabel: meta.identityLabel,
      lastMessageId: latest.messageId,
      lastMessagePreview: formatPreviewText(latest),
      lastMessageKind: latest.messageKind,
      lastMessageAtMs: latest.timestampMs,
      lastMediaAvailability: latest.mediaAvailability,
      unopenedCount,
      messageCount: msgs.length,
      archived: meta.archived,
      archivedAtMs: meta.archivedAtMs,
    };
  }

  getConversations(options?: {
    category?: StudioFilterCategory;
    search?: string;
    limit?: number;
  }): StudioConversationsResponse {
    const category = (options?.category || 'ALL').toUpperCase() as StudioFilterCategory;
    const query = String(options?.search ?? '').trim().toLowerCase().slice(0, 120);
    const limit = Math.max(1, Math.min(200, Math.floor(Number(options?.limit) || 100)));

    const allSummaries: StudioConversationSummary[] = [];
    const msgsByChat = new Map<string, StudioMessageRecord[]>();
    let totalUnopened = 0;

    for (const rec of this.messagesById.values()) {
      const hydrated = this.hydrateRecord(rec);
      const list = msgsByChat.get(hydrated.chatId) ?? [];
      list.push(hydrated);
      msgsByChat.set(hydrated.chatId, list);
      if (hydrated.direction === 'INCOMING' && !hydrated.openedInStudio) {
        totalUnopened += 1;
      }
    }

    for (const chatId of this.conversations.keys()) {
      const summary = this.buildConversationSummary(chatId);
      if (summary) allSummaries.push(summary);
    }

    allSummaries.sort((a, b) => b.lastMessageAtMs - a.lastMessageAtMs);

    const filtered = allSummaries.filter((conv) => {
      const chatMsgs = msgsByChat.get(conv.chatId) ?? [];

      if (category === 'ARCHIVED') {
        if (!conv.archived) return false;
      } else if (conv.archived && category === 'ALL') {
        return false;
      }

      switch (category) {
        case 'UNOPENED':
          if (conv.unopenedCount <= 0) return false;
          break;
        case 'PERSONAL':
          if (conv.chatType !== 'PERSONAL') return false;
          break;
        case 'GROUP':
          if (conv.chatType !== 'GROUP') return false;
          break;
        case 'MEDIA':
          if (!chatMsgs.some((m) => isMediaKind(m.messageKind))) return false;
          break;
        case 'IMAGE':
          if (!chatMsgs.some((m) => m.messageKind === 'IMAGE' || m.messageKind === 'GIF')) return false;
          break;
        case 'VIDEO':
          if (!chatMsgs.some((m) => m.messageKind === 'VIDEO' || m.messageKind === 'GIF')) return false;
          break;
        case 'AUDIO':
          if (!chatMsgs.some((m) => m.messageKind === 'AUDIO' || m.messageKind === 'VOICE_NOTE')) return false;
          break;
        case 'DOCUMENT':
          if (!chatMsgs.some((m) => m.messageKind === 'DOCUMENT')) return false;
          break;
        default:
          break;
      }

      if (query) {
        const hay = `${conv.displayName} ${conv.identityLabel} ${conv.lastMessagePreview}`.toLowerCase();
        const msgMatch = chatMsgs.some((m) =>
          `${m.textContent} ${m.caption || ''} ${m.mediaFileName || ''}`.toLowerCase().includes(query)
        );
        if (!hay.includes(query) && !msgMatch) return false;
      }

      return true;
    });

    return {
      botId: this.callbacks.botId,
      schemaVersion: STUDIO_ARCHIVE_SCHEMA_VERSION,
      conversations: filtered.slice(0, limit),
      totalConversations: allSummaries.length,
      totalUnopened,
      totalMessages: this.messagesById.size,
      retention: { ...this.retention },
      readReceiptPolicy: this.getReadReceiptPolicy(),
      updatedAtMs: this.updatedAtMs,
    };
  }

  getMessages(
    chatIdRaw: string,
    options?: { limit?: number; beforeTimestampMs?: number }
  ): StudioMessagesResponse {
    const chatId = sanitizeStudioChatId(chatIdRaw);
    const limit = Math.max(1, Math.min(200, Math.floor(Number(options?.limit) || 80)));
    const beforeTs = options?.beforeTimestampMs;

    const all: StudioMessageRecord[] = [];
    for (const rec of this.messagesById.values()) {
      if (rec.chatId !== chatId) continue;
      if (typeof beforeTs === 'number' && Number.isFinite(beforeTs) && rec.timestampMs >= beforeTs) {
        continue;
      }
      all.push(this.hydrateRecord(rec));
    }

    all.sort((a, b) => a.timestampMs - b.timestampMs || a.messageId.localeCompare(b.messageId));
    const hasMore = all.length > limit;
    const sliced = hasMore ? all.slice(all.length - limit) : all;

    return {
      botId: this.callbacks.botId,
      chatId,
      conversation: this.buildConversationSummary(chatId),
      messages: sliced,
      hasMore,
      readReceiptPolicy: this.getReadReceiptPolicy(),
    };
  }

  resolveMediaFile(
    recordId: string
  ): { absPath: string; mimeType: string; fileName: string } | null {
    const rec = this.messagesById.get(recordId);
    if (!rec) return null;
    const relPath =
      rec.mediaLocalPath ||
      this.callbacks.getCapturedMediaById?.(rec.rvoLinkedMediaId || rec.mediaId || rec.messageId)
        ?.localRelativePath;
    if (!relPath) return null;
    try {
      const absPath = resolveSafeSubpath(this.configManager.getDownloadsBaseDir(), relPath);
      if (!fs.existsSync(absPath) || fs.statSync(absPath).size === 0) return null;
      const mimeType = (rec.mediaMimeType || 'application/octet-stream').split(';')[0].trim();
      const safeMime = ALLOWED_MEDIA_MIME_RE.test(mimeType) ? mimeType : 'application/octet-stream';
      const fileName = sanitizeStudioFilename(rec.mediaFileName || path.basename(absPath), 'media.bin');
      return { absPath, mimeType: safeMime, fileName };
    } catch {
      return null;
    }
  }

  deleteConversation(chatIdRaw: string, options?: { deleteMedia?: boolean }): boolean {
    const chatId = sanitizeStudioChatId(chatIdRaw);
    if (!chatId || !this.conversations.has(chatId)) return false;

    for (const [id, rec] of this.messagesById.entries()) {
      if (rec.chatId !== chatId) continue;
      if (options?.deleteMedia && rec.mediaLocalPath) {
        try {
          const abs = resolveSafeSubpath(this.studioMediaDir, path.relative(this.studioMediaDir, resolveSafeSubpath(this.configManager.getDownloadsBaseDir(), rec.mediaLocalPath)));
          if (fs.existsSync(abs)) fs.unlinkSync(abs);
        } catch {
          // Only unlink files scoped inside studioMediaDir
        }
      }
      this.messagesById.delete(id);
    }
    this.conversations.delete(chatId);
    this.updatedAtMs = Date.now();
    this.scheduleSave();
    return true;
  }

  clearArchive(options?: { deleteMedia?: boolean }): { deletedConversations: number; deletedMessages: number } {
    const deletedConversations = this.conversations.size;
    const deletedMessages = this.messagesById.size;
    if (options?.deleteMedia) {
      try {
        if (fs.existsSync(this.studioMediaDir)) {
          fs.rmSync(this.studioMediaDir, { recursive: true, force: true });
        }
      } catch {
        // Non-fatal
      }
    }
    this.conversations.clear();
    this.messagesById.clear();
    this.updatedAtMs = Date.now();
    this.flush();
    return { deletedConversations, deletedMessages };
  }
}

interface LongLike {
  toNumber: () => number;
}
