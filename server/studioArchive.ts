import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { jidNormalizedUser, type WAMessage, type proto } from '@whiskeysockets/baileys';
import { resolveSafeSubpath, type ConfigManager } from './configManager.ts';
import type { ContactManager } from './contactManager.ts';
import { isGroupTransportJid } from './groupIdentity.ts';
import {
  maskPhoneNumber,
  normalizePhoneDigits,
  sanitizeLogText,
  type StructuredBotLogger,
} from './logger.ts';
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
  StudioGroupParticipant,
  StudioHistorySyncStatus,
  StudioLocationPayload,
  StudioMediaArchiveSettings,
  StudioMediaAvailability,
  StudioMediaCleanupApprovalResponse,
  StudioMediaDownloadStatus,
  StudioMediaStorageKindUsage,
  StudioMediaStorageStats,
  StudioMessageKind,
  StudioMessageRecord,
  StudioMessagesResponse,
  StudioQuotedRef,
  StudioReaction,
  StudioReadReceiptPolicy,
  StudioRetentionPolicy,
  StudioStorageCleanupCandidate,
  StudioStorageCleanupPreview,
  StudioStorageWarningState,
} from './types.ts';

export const STUDIO_ARCHIVE_SCHEMA_VERSION = 2;

export const DEFAULT_STUDIO_RETENTION: StudioRetentionPolicy = {
  maxMessagesPerChat: 250,
  maxConversations: 200,
  maxAgeDays: 90,
};

export const ALL_ARCHIVABLE_MEDIA_KINDS: StudioMessageKind[] = [
  'IMAGE',
  'VIDEO',
  'GIF',
  'AUDIO',
  'VOICE_NOTE',
  'DOCUMENT',
  'STICKER',
];

export const DEFAULT_STUDIO_MEDIA_SETTINGS: StudioMediaArchiveSettings = {
  autoDownloadMedia: true,
  maxMediaFileSizeMb: 15,
  maxMediaStorageMb: 150,
  allowedMediaKinds: [...ALL_ARCHIVABLE_MEDIA_KINDS],
};

interface PersistedConversationMeta {
  chatId: string;
  chatType: StudioChatType;
  displayName: string;
  identityLabel: string;
  avatarUrl?: string;
  groupSize?: number;
  groupDescription?: string;
  groupParticipants?: StudioGroupParticipant[];
  groupMetadataStatus?: 'RESOLVED' | 'MISSING_METADATA' | 'UNAVAILABLE';
  archived: boolean;
  archivedAtMs?: number;
  updatedAtMs: number;
}

interface PersistedStudioArchive {
  schemaVersion: number;
  botId: string;
  retention: StudioRetentionPolicy;
  mediaSettings?: StudioMediaArchiveSettings;
  storageWarning?: StudioStorageWarningState;
  historySync?: {
    lastSyncedAtMs?: number;
    syncedMessageCount?: number;
  };
  conversations: Record<string, PersistedConversationMeta>;
  messages: StudioMessageRecord[];
  updatedAtMs: number;
}

export interface StudioArchiveCallbacks {
  botId: string;
  getCapturedMediaById?: (id: string) => CapturedStatusMedia | null;
  getAutoReadChatEnabled?: () => boolean;
  getGroupSubject?: (groupJid: string) => string | undefined;
  /** Optional download tuning for deterministic automated tests. */
  mediaDownloadTimeoutMs?: number;
  mediaDownloadMaxAttempts?: number;
  mediaDownloadRetryDelayMs?: number;
  mediaDownloadConcurrency?: number;
  mediaStorageBudgetBytesOverride?: number;
  fullHistorySyncEnabled?: boolean;
}

export type StudioMediaDownloadFn = (msg: WAMessage) => Promise<Buffer>;

const ALLOWED_MEDIA_MIME_RE =
  /^(image\/(jpeg|jpg|png|webp|gif)|video\/(mp4|webm|3gpp|quicktime)|audio\/(ogg|mpeg|mp4|aac|wav|webm|opus)|application\/(pdf|vnd\.openxmlformats-officedocument\.[a-z0-9.+-]+|vnd\.ms-[a-z0-9.+-]+|msword|zip|x-zip-compressed|json|octet-stream)|text\/plain)$/i;

const DANGEROUS_TEXT_SNIFF_RE =
  /^\s*(?:<!doctype\s+html|<html\b|<head\b|<body\b|<script\b|<svg\b|<\?xml\b)/i;

const MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
  'video/mp4': '.mp4',
  'video/webm': '.webm',
  'video/3gpp': '.3gp',
  'video/quicktime': '.mov',
  'audio/ogg': '.ogg',
  'audio/opus': '.opus',
  'audio/mpeg': '.mp3',
  'audio/mp4': '.m4a',
  'audio/aac': '.aac',
  'audio/wav': '.wav',
  'audio/webm': '.weba',
  'application/pdf': '.pdf',
  'application/zip': '.zip',
  'application/x-zip-compressed': '.zip',
  'application/json': '.json',
  'text/plain': '.txt',
};

const MAX_RECENT_DOWNLOADABLE_CACHE = 120;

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

function normalizeBaseMime(raw: string | null | undefined): string {
  const cleaned = String(raw ?? '')
    .split(';')[0]
    .trim()
    .toLowerCase();
  return cleaned === 'image/jpg' ? 'image/jpeg' : cleaned;
}

/**
 * Inspects file magic bytes to detect real media type and reject spoofed HTML/SVG/XML payloads.
 */
export function detectMimeFromMagicBytes(buffer: Buffer): string | null {
  if (!Buffer.isBuffer(buffer) || buffer.length < 4) return null;

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg';
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'image/png';
  }
  // GIF: GIF87a / GIF89a
  if (buffer.length >= 6) {
    const ascii6 = buffer.subarray(0, 6).toString('ascii');
    if (ascii6 === 'GIF87a' || ascii6 === 'GIF89a') return 'image/gif';
  }
  // RIFF container: WEBP / WAV
  if (buffer.length >= 12 && buffer.subarray(0, 4).toString('ascii') === 'RIFF') {
    const form = buffer.subarray(8, 12).toString('ascii');
    if (form === 'WEBP') return 'image/webp';
    if (form === 'WAVE') return 'audio/wav';
  }
  // ISO BMFF (ftyp): MP4 / M4A / MOV / 3GP
  if (buffer.length >= 12 && buffer.subarray(4, 8).toString('ascii') === 'ftyp') {
    const brand = buffer.subarray(8, 12).toString('ascii').toLowerCase();
    if (brand.startsWith('qt')) return 'video/quicktime';
    if (brand.startsWith('3gp')) return 'video/3gpp';
    if (brand.startsWith('m4a') || brand.startsWith('m4b')) return 'audio/mp4';
    return 'video/mp4';
  }
  // EBML (WebM)
  if (buffer[0] === 0x1a && buffer[1] === 0x45 && buffer[2] === 0xdf && buffer[3] === 0xa3) {
    return 'video/webm';
  }
  // OGG
  if (buffer.subarray(0, 4).toString('ascii') === 'OggS') {
    return 'audio/ogg';
  }
  // MP3 (ID3 tag or MPEG sync)
  if (
    buffer.subarray(0, 3).toString('ascii') === 'ID3' ||
    (buffer[0] === 0xff && (buffer[1] & 0xe0) === 0xe0)
  ) {
    return 'audio/mpeg';
  }
  // PDF: %PDF-
  if (buffer.length >= 5 && buffer.subarray(0, 5).toString('ascii') === '%PDF-') {
    return 'application/pdf';
  }
  // ZIP / OOXML: PK\x03\x04 or PK\x05\x06 or PK\x07\x08
  if (
    buffer[0] === 0x50 &&
    buffer[1] === 0x4b &&
    ((buffer[2] === 0x03 && buffer[3] === 0x04) ||
      (buffer[2] === 0x05 && buffer[3] === 0x06) ||
      (buffer[2] === 0x07 && buffer[3] === 0x08))
  ) {
    return 'application/zip';
  }
  return null;
}

export function detectAndValidateStudioMediaMime(
  buffer: Buffer,
  declaredMime?: string | null,
  kind?: StudioMessageKind
): { ok: true; mimeType: string; extension: string } | { ok: false; code: string; reason: string } {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    return { ok: false, code: 'EMPTY_BUFFER', reason: 'Buffer media kosong.' };
  }

  const normalizedDeclared = normalizeBaseMime(declaredMime) || 'application/octet-stream';
  const headText = buffer.subarray(0, Math.min(256, buffer.length)).toString('utf8');
  const looksLikeActiveMarkup = DANGEROUS_TEXT_SNIFF_RE.test(headText);
  const detected = detectMimeFromMagicBytes(buffer);

  // Never allow HTML/SVG/XML/script markup disguised as image/video/audio
  if (
    looksLikeActiveMarkup &&
    (normalizedDeclared.startsWith('image/') ||
      normalizedDeclared.startsWith('video/') ||
      normalizedDeclared.startsWith('audio/') ||
      kind === 'IMAGE' ||
      kind === 'VIDEO' ||
      kind === 'GIF' ||
      kind === 'AUDIO' ||
      kind === 'VOICE_NOTE' ||
      kind === 'STICKER')
  ) {
    return {
      ok: false,
      code: 'MIME_MISMATCH',
      reason: 'Isi file tidak cocok dengan tipe media yang diklaim (indikasi markup/SVG/HTML).',
    };
  }

  // Reject HTML/SVG even for documents unless explicitly saved as text/plain
  if (
    /^(image\/svg\+xml|text\/html|application\/xhtml\+xml|application\/javascript|text\/javascript)$/i.test(
      normalizedDeclared
    )
  ) {
    return {
      ok: false,
      code: 'UNSUPPORTED_MIME',
      reason: 'Tipe file tidak diizinkan untuk pratinjau lokal Studio.',
    };
  }

  let effectiveMime = normalizedDeclared;
  if (detected) {
    if (normalizedDeclared === 'application/octet-stream' || !normalizedDeclared) {
      effectiveMime = detected;
    } else if (normalizedDeclared.startsWith('image/') && !detected.startsWith('image/')) {
      return {
        ok: false,
        code: 'MIME_MISMATCH',
        reason: 'Signature file tidak cocok dengan format gambar.',
      };
    } else if (
      normalizedDeclared.startsWith('video/') &&
      !detected.startsWith('video/') &&
      !detected.startsWith('audio/')
    ) {
      return {
        ok: false,
        code: 'MIME_MISMATCH',
        reason: 'Signature file tidak cocok dengan format video.',
      };
    } else if (
      normalizedDeclared.startsWith('audio/') &&
      !detected.startsWith('audio/') &&
      detected !== 'video/mp4' &&
      detected !== 'video/webm'
    ) {
      return {
        ok: false,
        code: 'MIME_MISMATCH',
        reason: 'Signature file tidak cocok dengan format audio.',
      };
    } else if (normalizedDeclared.startsWith('application/vnd.openxmlformats-officedocument.') && detected === 'application/zip') {
      // OOXML documents (.docx/.xlsx/.pptx) are valid ZIP containers; preserve declared MIME.
      effectiveMime = normalizedDeclared;
    } else if (
      normalizedDeclared === 'image/jpeg' ||
      normalizedDeclared === 'image/png' ||
      normalizedDeclared === 'image/webp' ||
      normalizedDeclared === 'image/gif'
    ) {
      effectiveMime = detected;
    } else if (normalizedDeclared === 'video/mp4' || normalizedDeclared === 'audio/ogg' || normalizedDeclared === 'audio/mpeg') {
      effectiveMime = normalizedDeclared;
    }
  } else if (
    kind === 'IMAGE' ||
    kind === 'STICKER' ||
    normalizedDeclared.startsWith('image/')
  ) {
    // Require recognized magic bytes for images/stickers to avoid serving invalid/spoofed files inline.
    return {
      ok: false,
      code: 'INVALID_MEDIA_BYTES',
      reason: 'Format gambar tidak dapat diverifikasi dari byte file.',
    };
  }

  if (!ALLOWED_MEDIA_MIME_RE.test(effectiveMime)) {
    return {
      ok: false,
      code: 'UNSUPPORTED_MIME',
      reason: `Tipe MIME tidak didukung (${effectiveMime}).`,
    };
  }

  const ext =
    MIME_TO_EXT[effectiveMime] ||
    (effectiveMime.startsWith('application/vnd.openxmlformats-officedocument.wordprocessingml')
      ? '.docx'
      : effectiveMime.startsWith('application/vnd.openxmlformats-officedocument.spreadsheetml')
        ? '.xlsx'
        : effectiveMime.startsWith('application/vnd.openxmlformats-officedocument.presentationml')
          ? '.pptx'
          : '.bin');

  return { ok: true, mimeType: effectiveMime, extension: ext };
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
    'locationMessage',
    'contactMessage',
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
        text: qSummary.text ? qSummary.text.slice(0, 400) : undefined,
        messageKind: qKind,
      };
    }
    return { stanzaId, participant };
  }
  return undefined;
}

function hasDownloadableMediaPayload(unwrapped: proto.IMessage | null | undefined): boolean {
  if (!unwrapped || typeof unwrapped !== 'object') return false;
  const mediaObj =
    unwrapped.imageMessage ??
    unwrapped.videoMessage ??
    unwrapped.ptvMessage ??
    unwrapped.audioMessage ??
    unwrapped.stickerMessage ??
    unwrapped.documentMessage;
  if (!mediaObj) return false;
  const m = mediaObj as { mediaKey?: Uint8Array | string | null; directPath?: string | null; url?: string | null };
  const hasKey =
    (m.mediaKey instanceof Uint8Array && m.mediaKey.byteLength > 0) ||
    (typeof m.mediaKey === 'string' && m.mediaKey.trim().length > 0);
  const hasPath = typeof m.directPath === 'string' && m.directPath.trim().length > 0;
  const hasUrl = typeof m.url === 'string' && m.url.trim().length > 0;
  return hasKey || hasPath || hasUrl;
}

function formatPreviewText(record: StudioMessageRecord): string {
  if (record.revokedAtMs) return 'Pesan telah dihapus di WhatsApp';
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

export function isStudioMediaKind(kind: StudioMessageKind): boolean {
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

function clampMediaSettings(raw?: Partial<StudioMediaArchiveSettings>): StudioMediaArchiveSettings {
  const autoDownloadMedia =
    typeof raw?.autoDownloadMedia === 'boolean'
      ? raw.autoDownloadMedia
      : DEFAULT_STUDIO_MEDIA_SETTINGS.autoDownloadMedia;
  const maxFileMb = Number(raw?.maxMediaFileSizeMb);
  const maxStorageMb = Number(raw?.maxMediaStorageMb);
  const allowedSet = new Set<StudioMessageKind>(ALL_ARCHIVABLE_MEDIA_KINDS);
  const rawKinds = Array.isArray(raw?.allowedMediaKinds) ? raw.allowedMediaKinds : null;
  const filteredKinds = rawKinds
    ? Array.from(new Set(rawKinds.filter((k): k is StudioMessageKind => allowedSet.has(k))))
    : [...DEFAULT_STUDIO_MEDIA_SETTINGS.allowedMediaKinds];

  return {
    autoDownloadMedia,
    maxMediaFileSizeMb:
      Number.isFinite(maxFileMb) && maxFileMb >= 1
        ? Math.min(100, Math.floor(maxFileMb))
        : DEFAULT_STUDIO_MEDIA_SETTINGS.maxMediaFileSizeMb,
    maxMediaStorageMb:
      Number.isFinite(maxStorageMb) && maxStorageMb >= 10
        ? Math.min(2048, Math.floor(maxStorageMb))
        : DEFAULT_STUDIO_MEDIA_SETTINGS.maxMediaStorageMb,
    allowedMediaKinds: filteredKinds,
  };
}

function classifyDownloadError(err: unknown): { code: string; permanent: boolean; message: string } {
  const raw = sanitizeLogText(err instanceof Error ? err.message : String(err || 'Download failed'));
  const lower = raw.toLowerCase();
  if (lower.includes('timeout')) {
    return { code: 'DOWNLOAD_TIMEOUT', permanent: false, message: 'Batas waktu unduhan media habis.' };
  }
  if (lower.includes('401') || lower.includes('unauthorized')) {
    return { code: 'HTTP_401', permanent: true, message: 'Media tidak dapat diakses (401).' };
  }
  if (lower.includes('403') || lower.includes('forbidden')) {
    return { code: 'HTTP_403', permanent: true, message: 'Akses media ditolak oleh server (403).' };
  }
  if (lower.includes('404') || lower.includes('not found')) {
    return { code: 'HTTP_404', permanent: true, message: 'Media tidak ditemukan di server WhatsApp (404).' };
  }
  if (lower.includes('410') || lower.includes('gone') || lower.includes('expired')) {
    return { code: 'MEDIA_EXPIRED', permanent: true, message: 'Media sudah kedaluwarsa di server WhatsApp.' };
  }
  if (lower.includes('empty')) {
    return { code: 'EMPTY_MEDIA', permanent: true, message: 'File media yang diterima kosong.' };
  }
  return { code: 'DOWNLOAD_FAILED', permanent: false, message: 'Gagal mengunduh media ke arsip lokal.' };
}

function runWithTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`Media download timeout after ${timeoutMs}ms`));
    }, timeoutMs);
    timer.unref?.();
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

function defaultExtensionForKind(kind: StudioMessageKind, mimeType?: string): string {
  const base = normalizeBaseMime(mimeType);
  if (base && MIME_TO_EXT[base]) return MIME_TO_EXT[base];
  switch (kind) {
    case 'IMAGE':
      return '.jpg';
    case 'VIDEO':
    case 'GIF':
      return '.mp4';
    case 'AUDIO':
    case 'VOICE_NOTE':
      return '.ogg';
    case 'STICKER':
      return '.webp';
    default:
      return '.bin';
  }
}

interface MediaDownloadJob {
  recordId: string;
  chatId: string;
  messageId: string;
  msg: WAMessage;
  downloader: StudioMediaDownloadFn;
  declaredMime: string;
  fileName?: string;
  kind: StudioMessageKind;
  force?: boolean;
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
  private readonly studioBlobsDir: string;
  private readonly configManager: ConfigManager;
  private readonly contactManager: ContactManager;
  private readonly logger: StructuredBotLogger;
  private readonly callbacks: StudioArchiveCallbacks;

  private retention: StudioRetentionPolicy = { ...DEFAULT_STUDIO_RETENTION };
  private mediaSettings: StudioMediaArchiveSettings = { ...DEFAULT_STUDIO_MEDIA_SETTINGS };
  private storageWarning: StudioStorageWarningState = { level: 'NONE' };
  private cleanupInProgress = false;
  private conversations = new Map<string, PersistedConversationMeta>();
  private messagesById = new Map<string, StudioMessageRecord>();
  private updatedAtMs = Date.now();
  private lastSyncedAtMs: number | undefined;
  private syncedMessageCount = 0;
  private persistTimer: ReturnType<typeof setTimeout> | null = null;
  private dirty = false;
  private disposed = false;

  // Normal-media download queue (bounded concurrency, retry backoff, in-memory only raw msgs)
  private readonly maxConcurrentDownloads: number;
  private readonly downloadTimeoutMs: number;
  private readonly downloadMaxAttempts: number;
  private readonly downloadRetryDelayMs: number;
  private readonly pendingQueue: MediaDownloadJob[] = [];
  private readonly inFlightDownloads = new Set<string>();
  private activeDownloadWorkers = 0;
  private readonly recentDownloadableMessages = new Map<
    string,
    { msg: WAMessage; declaredMime: string; fileName?: string; kind: StudioMessageKind }
  >();
  private defaultMediaDownloader: StudioMediaDownloadFn | null = null;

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
    this.studioBlobsDir = resolveSafeSubpath(this.studioMediaDir, 'blobs');
    this.configManager = configManager;
    this.contactManager = contactManager;
    this.logger = logger;
    this.callbacks = callbacks;
    this.maxConcurrentDownloads = Math.max(1, Math.min(4, callbacks.mediaDownloadConcurrency ?? 2));
    this.downloadTimeoutMs = Math.max(50, Math.min(60_000, callbacks.mediaDownloadTimeoutMs ?? 20_000));
    this.downloadMaxAttempts = Math.max(1, Math.min(5, callbacks.mediaDownloadMaxAttempts ?? 3));
    this.downloadRetryDelayMs = Math.max(0, Math.min(5_000, callbacks.mediaDownloadRetryDelayMs ?? 300));
    this.loadFromDisk();
  }

  private loadFromDisk(): void {
    if (!fs.existsSync(this.archivePath)) return;
    try {
      const raw = JSON.parse(fs.readFileSync(this.archivePath, 'utf8')) as Partial<PersistedStudioArchive>;
      // Safe additive migration across schema versions without deleting user archive
      this.retention = clampRetention(raw.retention);
      this.mediaSettings = clampMediaSettings(raw.mediaSettings);
      if (raw.storageWarning && typeof raw.storageWarning === 'object') {
        const lvl = raw.storageWarning.level;
        this.storageWarning = {
          level: lvl === 'FULL' || lvl === 'NEAR_LIMIT' ? lvl : 'NONE',
          dismissedAtMs:
            typeof raw.storageWarning.dismissedAtMs === 'number'
              ? raw.storageWarning.dismissedAtMs
              : undefined,
          lastTriggeredAtMs:
            typeof raw.storageWarning.lastTriggeredAtMs === 'number'
              ? raw.storageWarning.lastTriggeredAtMs
              : undefined,
          reason:
            typeof raw.storageWarning.reason === 'string'
              ? raw.storageWarning.reason.slice(0, 240)
              : undefined,
        };
      } else {
        this.storageWarning = { level: 'NONE' };
      }
      this.lastSyncedAtMs =
        typeof raw.historySync?.lastSyncedAtMs === 'number' ? raw.historySync.lastSyncedAtMs : undefined;
      this.syncedMessageCount =
        typeof raw.historySync?.syncedMessageCount === 'number' ? raw.historySync.syncedMessageCount : 0;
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
            avatarUrl: typeof val.avatarUrl === 'string' && /^https?:\/\//i.test(val.avatarUrl) ? val.avatarUrl.slice(0, 500) : undefined,
            groupSize: typeof val.groupSize === 'number' && Number.isFinite(val.groupSize) ? Math.max(0, Math.floor(val.groupSize)) : undefined,
            groupDescription: typeof val.groupDescription === 'string' && val.groupDescription.trim() ? val.groupDescription.trim().slice(0, 1000) : undefined,
            groupParticipants: Array.isArray(val.groupParticipants) ? val.groupParticipants.slice(0, 200) : undefined,
            groupMetadataStatus:
              val.groupMetadataStatus === 'RESOLVED' ||
              val.groupMetadataStatus === 'MISSING_METADATA' ||
              val.groupMetadataStatus === 'UNAVAILABLE'
                ? val.groupMetadataStatus
                : undefined,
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
      this.logger.push(
        'WARN',
        'SYSTEM',
        'Arsip Studio tidak dapat dibaca; memulai state baru di memori tanpa menghapus file.'
      );
    }
  }

  private scheduleSave(): void {
    this.dirty = true;
    if (this.disposed || this.persistTimer) return;
    this.persistTimer = setTimeout(() => {
      this.persistTimer = null;
      this.flush();
    }, 200);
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
        mediaSettings: this.mediaSettings,
        storageWarning: this.storageWarning,
        historySync: {
          lastSyncedAtMs: this.lastSyncedAtMs,
          syncedMessageCount: this.syncedMessageCount,
        },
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
    this.disposed = true;
    this.pendingQueue.length = 0;
    this.recentDownloadableMessages.clear();
    this.flush();
  }

  /** Registers a default media downloader (bound by runtime without exposing WASocket). */
  setDefaultMediaDownloader(fn: StudioMediaDownloadFn | null): void {
    this.defaultMediaDownloader = fn;
    if (!fn || this.disposed) return;
    // Re-bind any waiting jobs to the fresh socket downloader after reconnect.
    for (const job of this.pendingQueue) {
      job.downloader = fn;
    }
    // Resume any normal-media records still marked QUEUED in memory.
    for (const [recordId, cached] of this.recentDownloadableMessages.entries()) {
      const rec = this.messagesById.get(recordId);
      if (!rec || rec.isViewOnce || rec.mediaDownloadStatus !== 'QUEUED') continue;
      if (this.inFlightDownloads.has(recordId)) continue;
      if (this.pendingQueue.some((j) => j.recordId === recordId)) continue;
      this.pendingQueue.push({
        recordId,
        chatId: rec.chatId,
        messageId: rec.messageId,
        msg: cached.msg,
        downloader: fn,
        declaredMime: cached.declaredMime,
        fileName: cached.fileName,
        kind: cached.kind,
      });
    }
    this.pumpDownloadQueue();
  }

  /** Wait until all currently queued/active normal-media downloads finish (useful in tests). */
  async waitForPendingMediaDownloads(timeoutMs = 10_000): Promise<void> {
    const start = Date.now();
    while (
      (this.pendingQueue.length > 0 || this.activeDownloadWorkers > 0) &&
      Date.now() - start < timeoutMs
    ) {
      await new Promise((r) => setTimeout(r, 15));
    }
  }

  private getReadReceiptPolicy(): StudioReadReceiptPolicy {
    const cfg = this.configManager.get();
    return {
      studioNeverSendsReadReceipts: true,
      autoReadChatEnabled: Boolean(this.callbacks.getAutoReadChatEnabled?.()),
      autoReadStatusEnabled: Boolean(cfg.autoReadStatus),
    };
  }

  private getHistorySyncStatus(): StudioHistorySyncStatus {
    const fullHistoryEnabled = Boolean(this.callbacks.fullHistorySyncEnabled);
    return {
      supported: true,
      fullHistoryEnabled,
      note: fullHistoryEnabled
        ? 'Sinkronisasi riwayat aktif; kelengkapan pesan lama bergantung pada data yang dikirim WhatsApp.'
        : 'Arsip merekam pesan sejak runtime terhubung serta batch riwayat yang dikirim otomatis oleh WhatsApp. Riwayat sebelum pairing mungkin tidak tersedia.',
      lastSyncedAtMs: this.lastSyncedAtMs,
      syncedMessageCount: this.syncedMessageCount,
    };
  }

  private rememberDownloadableMessage(
    recordId: string,
    msg: WAMessage,
    declaredMime: string,
    fileName: string | undefined,
    kind: StudioMessageKind
  ): void {
    if (this.recentDownloadableMessages.has(recordId)) {
      this.recentDownloadableMessages.delete(recordId);
    }
    this.recentDownloadableMessages.set(recordId, { msg, declaredMime, fileName, kind });
    if (this.recentDownloadableMessages.size > MAX_RECENT_DOWNLOADABLE_CACHE) {
      const oldestKey = this.recentDownloadableMessages.keys().next().value;
      if (oldestKey) this.recentDownloadableMessages.delete(oldestKey);
    }
  }

  private isStudioOwnedPath(relPath: string): boolean {
    try {
      const abs = resolveSafeSubpath(this.configManager.getDownloadsBaseDir(), relPath);
      const relToStudio = path.relative(this.studioMediaDir, abs);
      return Boolean(relToStudio && !relToStudio.startsWith('..') && !path.isAbsolute(relToStudio));
    } catch {
      return false;
    }
  }

  private unlinkStudioMediaIfUnreferenced(relPath: string | undefined): void {
    if (!relPath || !this.isStudioOwnedPath(relPath)) return;
    for (const rec of this.messagesById.values()) {
      if (rec.mediaLocalPath === relPath) return;
    }
    try {
      const abs = resolveSafeSubpath(this.configManager.getDownloadsBaseDir(), relPath);
      if (fs.existsSync(abs)) fs.unlinkSync(abs);
    } catch {
      // Non-fatal: only delete files inside studioMediaDir
    }
  }

  private getStudioOwnedDiskUsageBytes(): number {
    let total = 0;
    const seen = new Set<string>();
    for (const rec of this.messagesById.values()) {
      if (!rec.mediaLocalPath || seen.has(rec.mediaLocalPath)) continue;
      if (!this.isStudioOwnedPath(rec.mediaLocalPath)) continue;
      seen.add(rec.mediaLocalPath);
      try {
        const abs = resolveSafeSubpath(this.configManager.getDownloadsBaseDir(), rec.mediaLocalPath);
        if (fs.existsSync(abs)) {
          total += fs.statSync(abs).size;
        }
      } catch {
        // Skip unreadable entries
      }
    }
    return total;
  }

  private getStorageBudgetBytes(): number {
    if (
      typeof this.callbacks.mediaStorageBudgetBytesOverride === 'number' &&
      Number.isFinite(this.callbacks.mediaStorageBudgetBytesOverride) &&
      this.callbacks.mediaStorageBudgetBytesOverride > 0
    ) {
      return Math.floor(this.callbacks.mediaStorageBudgetBytesOverride);
    }
    return this.mediaSettings.maxMediaStorageMb * 1024 * 1024;
  }

  private setStorageWarning(
    level: 'NONE' | 'NEAR_LIMIT' | 'FULL',
    reason?: string,
    opts?: { preserveDismissed?: boolean }
  ): void {
    const prev = this.storageWarning;
    const sameLevel = prev.level === level;
    const keepDismissed =
      level !== 'NONE' &&
      Boolean(prev.dismissedAtMs) &&
      (opts?.preserveDismissed === true || sameLevel);
    const next: StudioStorageWarningState =
      level === 'NONE'
        ? { level: 'NONE' }
        : {
            level,
            dismissedAtMs: keepDismissed ? prev.dismissedAtMs : undefined,
            lastTriggeredAtMs: sameLevel ? prev.lastTriggeredAtMs ?? Date.now() : Date.now(),
            reason,
          };
    const changed =
      prev.level !== next.level ||
      prev.dismissedAtMs !== next.dismissedAtMs ||
      prev.reason !== next.reason;
    this.storageWarning = next;
    if (changed) {
      this.scheduleSave();
    }
  }

  private refreshStorageWarningFromUsage(opts?: {
    incomingBytes?: number;
    clearDismissedIfDropped?: boolean;
  }): { usedBytes: number; budgetBytes: number; ratio: number } {
    const budgetBytes = this.getStorageBudgetBytes();
    const usedBytes = this.getStudioOwnedDiskUsageBytes();
    const projectedBytes = usedBytes + Math.max(0, opts?.incomingBytes ?? 0);
    const ratio = budgetBytes > 0 ? usedBytes / budgetBytes : 0;

    if (usedBytes >= budgetBytes || projectedBytes > budgetBytes) {
      const reason =
        projectedBytes > budgetBytes && usedBytes < budgetBytes
          ? 'Penyimpanan media Studio hampir penuh. Tinjau dan setujui pembersihan media untuk memberi ruang bagi media baru.'
          : 'Penyimpanan media Studio telah mencapai batas kapasitas. Tidak ada media yang dihapus otomatis.';
      this.setStorageWarning('FULL', reason, {
        preserveDismissed: !opts?.clearDismissedIfDropped && this.storageWarning.level === 'FULL',
      });
    } else if (usedBytes >= budgetBytes * 0.85) {
      if (!opts?.clearDismissedIfDropped && this.storageWarning.level === 'FULL') {
        return { usedBytes, budgetBytes, ratio };
      }
      this.setStorageWarning(
        'NEAR_LIMIT',
        'Penyimpanan media Studio sudah menggunakan lebih dari 85% kapasitas. Tinjau media jika ingin memberi ruang.',
        {
          preserveDismissed:
            !opts?.clearDismissedIfDropped && this.storageWarning.level === 'NEAR_LIMIT',
        }
      );
    } else if (opts?.clearDismissedIfDropped || this.storageWarning.level !== 'NONE') {
      this.setStorageWarning('NONE');
    }

    return { usedBytes, budgetBytes, ratio };
  }

  /**
   * Non-destructive storage budget check.
   * NEVER deletes any existing media file automatically — requires explicit user consent.
   */
  private evaluateStorageBudgetForIncoming(
    incomingBytes: number
  ): { ok: true } | { ok: false; code: string; reason: string } {
    const { budgetBytes, usedBytes } = this.refreshStorageWarningFromUsage({
      incomingBytes,
    });
    if (incomingBytes > budgetBytes || usedBytes + incomingBytes > budgetBytes) {
      this.setStorageWarning(
        'FULL',
        'Penyimpanan media Studio penuh. Tinjau dan setujui pembersihan media di Studio untuk memberi ruang.',
        { preserveDismissed: this.storageWarning.level === 'FULL' }
      );
      return {
        ok: false,
        code: 'STORAGE_LIMIT_APPROVAL_REQUIRED',
        reason:
          'Penyimpanan media Studio penuh. Tidak ada file yang dihapus otomatis — setujui pembersihan media di Studio untuk memberi ruang.',
      };
    }
    return { ok: true };
  }

  private persistBlobAndAttach(
    recordId: string,
    buffer: Buffer,
    declaredMime: string,
    fileName?: string,
    attemptsUsed?: number
  ): { ok: true; relPath: string; sha256: string; mimeType: string; sizeBytes: number } | { ok: false; code: string; reason: string } {
    const existing = this.messagesById.get(recordId);
    if (!existing) return { ok: false, code: 'RECORD_NOT_FOUND', reason: 'Pesan tidak ditemukan.' };

    const maxFileBytes = this.mediaSettings.maxMediaFileSizeMb * 1024 * 1024;
    if (buffer.length > maxFileBytes) {
      return {
        ok: false,
        code: 'FILE_TOO_LARGE',
        reason: `Ukuran media melebihi batas arsip (${this.mediaSettings.maxMediaFileSizeMb} MB).`,
      };
    }

    const validation = detectAndValidateStudioMediaMime(buffer, declaredMime, existing.messageKind);
    if (!validation.ok) {
      return validation;
    }

    const sha256 = crypto.createHash('sha256').update(buffer).digest('hex');
    const blobFileName = `${sha256}${validation.extension}`;
    fs.mkdirSync(this.studioBlobsDir, { recursive: true });
    const absPath = resolveSafeSubpath(this.studioBlobsDir, blobFileName);
    const relPath = path.relative(this.configManager.getDownloadsBaseDir(), absPath);

    const alreadyExists = fs.existsSync(absPath) && fs.statSync(absPath).size === buffer.length;
    if (!alreadyExists) {
      const budgetCheck = this.evaluateStorageBudgetForIncoming(buffer.length);
      if (!budgetCheck.ok) {
        return budgetCheck;
      }
      const tmpPath = `${absPath}.${process.pid}.${Date.now()}.tmp`;
      fs.writeFileSync(tmpPath, buffer);
      fs.renameSync(tmpPath, absPath);
    }

    const fallbackName = `${safeIdToken(existing.messageId)}${validation.extension}`;
    const safeName = sanitizeStudioFilename(fileName || existing.mediaFileName || fallbackName, fallbackName);

    const updated: StudioMessageRecord = {
      ...existing,
      mediaLocalPath: relPath,
      mediaMimeType: validation.mimeType,
      mediaFileName: safeName,
      mediaSizeBytes: buffer.length,
      mediaSha256: sha256,
      mediaAvailability: 'AVAILABLE',
      mediaDownloadStatus: 'SAVED',
      mediaDownloadAttempts: attemptsUsed ?? existing.mediaDownloadAttempts ?? 1,
      mediaErrorCode: undefined,
      mediaUnavailableReason: undefined,
    };
    this.messagesById.set(recordId, updated);
    this.refreshStorageWarningFromUsage();
    this.updatedAtMs = Date.now();
    this.scheduleSave();
    return {
      ok: true,
      relPath,
      sha256,
      mimeType: validation.mimeType,
      sizeBytes: buffer.length,
    };
  }

  private resolveMediaAvailability(record: StudioMessageRecord): StudioMediaAvailability {
    if (!isStudioMediaKind(record.messageKind)) {
      return 'NONE';
    }
    if (record.mediaDownloadStatus === 'RETENTION_REMOVED' && !record.mediaLocalPath) {
      return 'EXPIRED';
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
    if (!isStudioMediaKind(record.messageKind)) {
      return record;
    }
    if (record.mediaDownloadStatus === 'RETENTION_REMOVED' && !record.mediaLocalPath) {
      return {
        ...record,
        mediaAvailability: 'EXPIRED',
        mediaErrorCode: record.mediaErrorCode || 'RETENTION_REMOVED',
        mediaUnavailableReason:
          record.mediaUnavailableReason || 'Media telah dibersihkan sesuai kebijakan retensi.',
      };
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

  private resolveContactDisplayName(
    chatId: string,
    pushName?: string | null
  ): { displayName: string; identityLabel: string } {
    const cfg = this.configManager.get();
    if (isGroupTransportJid(chatId)) {
      const existingConv = this.conversations.get(chatId);
      const callbackSubject = this.callbacks.getGroupSubject?.(chatId);
      const fallback = `Grup ${chatId.split('@')[0]?.slice(-6) || ''}`.trim();
      const persistedSubject =
        existingConv?.displayName && existingConv.displayName !== fallback
          ? existingConv.displayName
          : undefined;
      return {
        displayName: sanitizeDisplayName(callbackSubject || persistedSubject, fallback),
        identityLabel: chatId,
      };
    }
    const contact = this.contactManager.getAll().find((c) => {
      const norm = sanitizeStudioChatId(c.jid);
      return norm === chatId;
    });
    const cleanPush = sanitizeDisplayName(pushName, '');
    const digits = isPhoneNumberJid(chatId) ? chatId.split('@')[0] || '' : '';
    const identityLabel = digits
      ? `+${maskPhoneNumber(digits, cfg.sensorNomor)}`
      : 'Kontak WhatsApp';
    const displayName = sanitizeDisplayName(contact?.name, cleanPush || identityLabel);
    return { displayName, identityLabel };
  }

  private resolveParticipantDisplay(participantJid?: string, pushName?: string): string {
    const cleanPush = sanitizeDisplayName(pushName, '');
    if (cleanPush) return cleanPush;
    const raw = String(participantJid ?? '').trim();
    if (!raw) return 'Anggota';
    const norm = sanitizeStudioChatId(raw);
    const contact = this.contactManager.getAll().find((c) => {
      const cNorm = sanitizeStudioChatId(c.jid);
      return cNorm && cNorm === norm;
    });
    const contactName = sanitizeDisplayName(contact?.name, '');
    if (contactName) return contactName;
    if (isPhoneNumberJid(norm)) {
      const digits = norm.split('@')[0] || '';
      if (digits) return `+${maskPhoneNumber(digits, this.configManager.get().sensorNomor)}`;
    }
    return 'Anggota';
  }

  /** Returns the known group subject stored in Studio (if resolved). */
  getGroupSubject(groupJidRaw: string): string | undefined {
    const chatId = sanitizeStudioChatId(groupJidRaw);
    if (!chatId || !isGroupTransportJid(chatId)) return undefined;
    const existing = this.conversations.get(chatId);
    if (!existing) return undefined;
    const fallback = `Grup ${chatId.split('@')[0]?.slice(-6) || ''}`.trim();
    return existing.displayName && existing.displayName !== fallback
      ? existing.displayName
      : undefined;
  }

  /**
   * Upserts sanitized group metadata (subject, description, size, participants)
   * without overwriting archived messages or forcing conversation creation if empty.
   */
  upsertGroupMetadata(input: {
    groupJid: string;
    subject?: string;
    description?: string;
    size?: number;
    avatarUrl?: string;
    participants?: Array<{
      id: string;
      phoneNumber?: string;
      admin?: string | null;
      name?: string;
    }>;
    metadataStatus?: 'RESOLVED' | 'MISSING_METADATA' | 'UNAVAILABLE';
  }): boolean {
    const chatId = sanitizeStudioChatId(input.groupJid);
    if (!chatId || !isGroupTransportJid(chatId)) return false;

    const existing = this.conversations.get(chatId);
    const fallback = `Grup ${chatId.split('@')[0]?.slice(-6) || ''}`.trim();
    const subjectClean = sanitizeDisplayName(input.subject, '');
    const nextDisplayName = subjectClean || existing?.displayName || fallback;

    const cfg = this.configManager.get();
    const contacts = this.contactManager.getAll();
    const mappedParticipants: StudioGroupParticipant[] | undefined = Array.isArray(input.participants)
      ? input.participants
          .filter((p) => p && typeof p.id === 'string' && p.id.trim().length > 0)
          .slice(0, 200)
          .map((p) => {
            const jidRaw = p.id.trim();
            const phoneJid = p.phoneNumber && isPhoneNumberJid(p.phoneNumber) ? p.phoneNumber : jidRaw;
            const normPhone = sanitizeStudioChatId(phoneJid);
            const digits = isPhoneNumberJid(normPhone) ? normPhone.split('@')[0] || '' : '';
            const identityLabel = digits ? `+${maskPhoneNumber(digits, cfg.sensorNomor)}` : 'Anggota';
            const contactMatch = contacts.find((c) => {
              const cNorm = sanitizeStudioChatId(c.jid);
              return cNorm === sanitizeStudioChatId(jidRaw) || (normPhone && cNorm === normPhone);
            });
            const role: StudioGroupParticipant['role'] =
              p.admin === 'superadmin' ? 'OWNER' : p.admin === 'admin' ? 'ADMIN' : 'MEMBER';
            return {
              jid: sanitizeStudioChatId(jidRaw) || jidRaw,
              displayName: sanitizeDisplayName(p.name || contactMatch?.name, identityLabel),
              identityLabel,
              role,
            };
          })
      : existing?.groupParticipants;

    const nextSize =
      typeof input.size === 'number' && Number.isFinite(input.size) && input.size >= 0
        ? Math.floor(input.size)
        : mappedParticipants
          ? mappedParticipants.length
          : existing?.groupSize;

    const nextDesc =
      typeof input.description === 'string'
        ? input.description.trim().slice(0, 1000) || undefined
        : existing?.groupDescription;

    const nextAvatar =
      typeof input.avatarUrl === 'string' && /^https?:\/\//i.test(input.avatarUrl)
        ? input.avatarUrl.slice(0, 500)
        : existing?.avatarUrl;

    const nextStatus =
      input.metadataStatus ??
      (subjectClean || (mappedParticipants && mappedParticipants.length > 0)
        ? 'RESOLVED'
        : existing?.groupMetadataStatus ?? 'MISSING_METADATA');

    this.conversations.set(chatId, {
      chatId,
      chatType: 'GROUP',
      displayName: nextDisplayName,
      identityLabel: chatId,
      avatarUrl: nextAvatar,
      groupSize: nextSize,
      groupDescription: nextDesc,
      groupParticipants: mappedParticipants,
      groupMetadataStatus: nextStatus,
      archived: existing?.archived ?? false,
      archivedAtMs: existing?.archivedAtMs,
      updatedAtMs: existing?.updatedAtMs ?? Date.now(),
    });
    this.updatedAtMs = Date.now();
    this.scheduleSave();
    return true;
  }

  /**
   * Archives a deduplicated system/group timeline event (e.g., member join/leave/promote/demote).
   * Strictly local read-only record; never sends anything to WhatsApp.
   */
  archiveSystemMessage(
    chatIdRaw: string,
    text: string,
    eventIdRaw: string,
    timestampMs = Date.now()
  ): StudioMessageRecord | null {
    const chatId = sanitizeStudioChatId(chatIdRaw);
    const cleanText = String(text ?? '').trim().slice(0, 400);
    const eventId = String(eventIdRaw ?? '').trim().slice(0, 140);
    if (!chatId || !cleanText || !eventId) return null;

    const messageId = `sys_${eventId}`;
    const recordId = makeStudioMessageRecordId(chatId, messageId);
    const existing = this.messagesById.get(recordId);
    if (existing) return this.hydrateRecord(existing);

    const isGroup = isGroupTransportJid(chatId);
    const { displayName, identityLabel } = this.resolveContactDisplayName(chatId);
    const record: StudioMessageRecord = {
      id: recordId,
      chatId,
      messageId,
      senderId: 'system',
      senderName: 'Sistem',
      timestampMs: Number.isFinite(timestampMs) && timestampMs > 0 ? timestampMs : Date.now(),
      direction: 'INCOMING',
      messageKind: 'TEXT',
      textContent: cleanText,
      mediaAvailability: 'NONE',
      isSystem: true,
      sourceMeta: { sourceType: 'LIVE', contentType: 'groupSystemEvent' },
      openedInStudio: true,
      openedInStudioAtMs: Date.now(),
      archivedAtMs: Date.now(),
    };
    this.messagesById.set(recordId, record);

    const existingConv = this.conversations.get(chatId);
    this.conversations.set(chatId, {
      ...existingConv,
      chatId,
      chatType: isGroup ? 'GROUP' : 'PERSONAL',
      displayName: existingConv?.displayName || displayName,
      identityLabel: existingConv?.identityLabel || identityLabel,
      archived: existingConv?.archived ?? false,
      updatedAtMs: Math.max(existingConv?.updatedAtMs ?? 0, record.timestampMs),
    });

    this.updatedAtMs = Date.now();
    this.scheduleSave();
    return this.hydrateRecord(record);
  }

  /**
   * Retention evaluation NEVER deletes message records or media files automatically.
   * It only refreshes capacity warning state so eligible media appear in the
   * user-reviewed cleanup preview awaiting explicit approval.
   */
  private applyRetentionLimits(): void {
    this.refreshStorageWarningFromUsage();
  }

  /**
   * Archives a WhatsApp message into the local read-only Studio inbox.
   * Deduplicates strictly on (chatId, messageId) and merges late-arriving metadata.
   * Never invokes readMessages().
   */
  archiveMessage(
    msg: WAMessage,
    preExtractedSummary?: ExtractedMessageSummary,
    options?: { sourceType?: 'LIVE' | 'HISTORY_SYNC' }
  ): StudioMessageRecord | null {
    if (!msg?.key?.id || !msg.message) return null;
    const rawRemote = msg.key.remoteJid || '';
    if (!rawRemote || (isNonPersonJid(rawRemote) && !isGroupTransportJid(rawRemote))) {
      return null;
    }
    const chatId = sanitizeStudioChatId(rawRemote);
    if (!chatId) return null;

    const messageId = String(msg.key.id).trim();
    const recordId = makeStudioMessageRecordId(chatId, messageId);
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
    const captionRaw =
      unwrapped?.imageMessage?.caption ??
      unwrapped?.videoMessage?.caption ??
      unwrapped?.ptvMessage?.caption ??
      unwrapped?.documentMessage?.caption ??
      undefined;
    const caption =
      typeof captionRaw === 'string' && captionRaw.length > 0 ? captionRaw : undefined;
    const quoted = extractQuotedRef(msg.message);
    const topLevelParticipant = (msg as { participant?: string | null }).participant;
    const participantJid =
      msg.key.participantAlt ||
      msg.key.participant ||
      (typeof topLevelParticipant === 'string' && topLevelParticipant.trim()
        ? topLevelParticipant.trim()
        : undefined) ||
      undefined;
    const cleanPushName = sanitizeDisplayName(msg.pushName, '') || undefined;

    // Late-metadata merge when messageId is re-upserted (e.g., richer caption/quoted/media info)
    const existing = this.messagesById.get(recordId);
    if (existing) {
      let merged = false;
      const next: StudioMessageRecord = { ...existing };
      if (!next.caption && caption) {
        next.caption = caption;
        merged = true;
      }
      if (!next.textContent && !isStudioMediaKind(next.messageKind) && summary.text) {
        next.textContent = summary.text;
        merged = true;
      }
      if (!next.quoted && quoted) {
        next.quoted = quoted;
        merged = true;
      }
      if (!next.mediaSizeBytes && typeof parsedBytes === 'number' && Number.isFinite(parsedBytes) && parsedBytes > 0) {
        next.mediaSizeBytes = Math.floor(parsedBytes);
        merged = true;
      }
      if (!next.mediaDurationSec && typeof rawSeconds === 'number' && Number.isFinite(rawSeconds) && rawSeconds > 0) {
        next.mediaDurationSec = Math.floor(rawSeconds);
        merged = true;
      }
      if (!next.mediaFileName && summary.fileName) {
        const sanitized = sanitizeStudioFilename(summary.fileName, '');
        if (sanitized) {
          next.mediaFileName = sanitized;
          merged = true;
        }
      }
      if (!next.pushName && cleanPushName) {
        next.pushName = cleanPushName;
        merged = true;
      }
      if (!next.participantJid && participantJid) {
        next.participantJid = participantJid;
        merged = true;
      }
      if (isStudioMediaKind(kind) && !isViewOnce && hasDownloadableMediaPayload(unwrapped)) {
        this.rememberDownloadableMessage(
          recordId,
          msg,
          summary.mimeType || next.mediaMimeType || 'application/octet-stream',
          summary.fileName || next.mediaFileName,
          kind
        );
      }
      if (merged) {
        this.messagesById.set(recordId, next);
        this.updatedAtMs = Date.now();
        this.scheduleSave();
      }
      return this.hydrateRecord(next);
    }

    const direction = msg.key.fromMe ? 'OUTGOING' : 'INCOMING';
    const timestampMs = extractEventTimestampMs(msg.messageTimestamp) ?? Date.now();
    const senderId = msg.key.fromMe ? 'self' : participantJid || chatId;

    const isGroup = isGroupTransportJid(chatId);
    const { displayName, identityLabel } = this.resolveContactDisplayName(
      chatId,
      msg.key.fromMe ? undefined : msg.pushName
    );
    const senderName = msg.key.fromMe
      ? 'Anda'
      : isGroup
        ? this.resolveParticipantDisplay(participantJid, msg.pushName ?? undefined)
        : sanitizeDisplayName(msg.pushName, displayName);

    const textContent = isStudioMediaKind(kind) ? '' : summary.text || '';
    const linkedMedia = this.callbacks.getCapturedMediaById?.(messageId) ?? null;
    const isMedia = isStudioMediaKind(kind);

    let mediaAvailability: StudioMediaAvailability = 'NONE';
    let mediaDownloadStatus: StudioMediaDownloadStatus | undefined;
    let mediaUnavailableReason: string | undefined;

    if (isMedia) {
      if (linkedMedia?.localRelativePath) {
        mediaAvailability = 'AVAILABLE';
        mediaDownloadStatus = 'SAVED';
      } else if (isViewOnce) {
        mediaAvailability = 'PENDING';
        mediaDownloadStatus = 'SKIPPED';
        mediaUnavailableReason = 'Menunggu ekstraksi View Once / perintah .rvo.';
      } else if (!this.mediaSettings.autoDownloadMedia) {
        mediaAvailability = 'UNAVAILABLE';
        mediaDownloadStatus = 'SKIPPED';
        mediaUnavailableReason = 'Unduhan media otomatis dinonaktifkan di pengaturan Studio.';
      } else if (!this.mediaSettings.allowedMediaKinds.includes(kind)) {
        mediaAvailability = 'UNAVAILABLE';
        mediaDownloadStatus = 'SKIPPED';
        mediaUnavailableReason = `Jenis media ${kind} dinonaktifkan dari arsip otomatis.`;
      } else if (
        typeof parsedBytes === 'number' &&
        parsedBytes > this.mediaSettings.maxMediaFileSizeMb * 1024 * 1024
      ) {
        mediaAvailability = 'UNAVAILABLE';
        mediaDownloadStatus = 'SKIPPED';
        mediaUnavailableReason = `Ukuran media melebihi batas arsip (${this.mediaSettings.maxMediaFileSizeMb} MB).`;
      } else if (hasDownloadableMediaPayload(unwrapped)) {
        mediaAvailability = 'PENDING';
        mediaDownloadStatus = 'QUEUED';
        mediaUnavailableReason = 'Mengunduh media ke arsip lokal...';
      } else {
        mediaAvailability = 'UNAVAILABLE';
        mediaDownloadStatus = 'SKIPPED';
        mediaUnavailableReason = 'Payload unduhan media tidak tersedia dari WhatsApp.';
      }
    }

    const record: StudioMessageRecord = {
      id: recordId,
      chatId,
      messageId,
      senderId,
      senderName,
      participantJid,
      pushName: cleanPushName,
      timestampMs,
      direction,
      messageKind: kind,
      textContent,
      caption,
      quoted,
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
      mediaUnavailableReason,
      mediaDownloadStatus,
      isViewOnce: isViewOnce || undefined,
      rvoLinkedMediaId: linkedMedia?.source === 'VIEW_ONCE' ? linkedMedia.id : undefined,
      location: kind === 'LOCATION' ? extractLocationPayload(unwrapped) : undefined,
      contact: kind === 'CONTACT' ? extractContactPayload(unwrapped) : undefined,
      sourceMeta: {
        sourceType: linkedMedia ? 'MEDIA_INDEX' : options?.sourceType || 'LIVE',
        contentType: summary.contentType || undefined,
      },
      openedInStudio: direction === 'OUTGOING',
      openedInStudioAtMs: direction === 'OUTGOING' ? timestampMs : undefined,
      archivedAtMs: Date.now(),
    };

    this.messagesById.set(recordId, record);

    if (options?.sourceType === 'HISTORY_SYNC') {
      this.syncedMessageCount += 1;
      this.lastSyncedAtMs = Date.now();
    }

    if (isMedia && !isViewOnce && hasDownloadableMediaPayload(unwrapped)) {
      this.rememberDownloadableMessage(
        recordId,
        msg,
        record.mediaMimeType || 'application/octet-stream',
        record.mediaFileName,
        kind
      );
    }

    const existingConv = this.conversations.get(chatId);
    this.conversations.set(chatId, {
      ...existingConv,
      chatId,
      chatType: isGroup ? 'GROUP' : 'PERSONAL',
      displayName:
        existingConv?.displayName && !isGroup && msg.key.fromMe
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
   * Queues a normal (non-View Once) WhatsApp media message for automatic local archival.
   * Deduplicated per message, bounded concurrency, exponential backoff retry, SHA-256 blob storage.
   * Never throws into message ingestion and NEVER invokes readMessages().
   */
  enqueueMediaArchive(
    msg: WAMessage,
    downloader?: StudioMediaDownloadFn,
    options?: { force?: boolean }
  ): boolean {
    if (this.disposed) return false;
    if (!msg?.key?.id || !msg.message) return false;
    if (hasViewOnceContainerOrFlag(msg.message)) return false;

    const chatId = sanitizeStudioChatId(msg.key.remoteJid);
    if (!chatId) return false;
    const messageId = String(msg.key.id).trim();
    const recordId = makeStudioMessageRecordId(chatId, messageId);
    const rec = this.messagesById.get(recordId);
    if (!rec || !isStudioMediaKind(rec.messageKind)) return false;

    if (!options?.force) {
      if (this.resolveMediaAvailability(rec) === 'AVAILABLE') return false;
      if (!this.mediaSettings.autoDownloadMedia) return false;
      if (!this.mediaSettings.allowedMediaKinds.includes(rec.messageKind)) return false;
      if (
        typeof rec.mediaSizeBytes === 'number' &&
        rec.mediaSizeBytes > this.mediaSettings.maxMediaFileSizeMb * 1024 * 1024
      ) {
        return false;
      }
    }

    const unwrapped = unwrapMessageContainers(msg.message) ?? msg.message;
    if (!hasDownloadableMediaPayload(unwrapped)) {
      this.messagesById.set(recordId, {
        ...rec,
        mediaAvailability: 'UNAVAILABLE',
        mediaDownloadStatus: 'SKIPPED',
        mediaErrorCode: 'NO_MEDIA_PAYLOAD',
        mediaUnavailableReason: 'Payload unduhan media tidak tersedia dari WhatsApp.',
      });
      this.scheduleSave();
      return false;
    }

    const resolvedDownloader = downloader ?? this.defaultMediaDownloader;
    if (!resolvedDownloader) {
      this.messagesById.set(recordId, {
        ...rec,
        mediaAvailability: 'UNAVAILABLE',
        mediaDownloadStatus: 'SKIPPED',
        mediaErrorCode: 'DOWNLOADER_UNAVAILABLE',
        mediaUnavailableReason: 'Pengunduh media runtime tidak aktif.',
      });
      this.scheduleSave();
      return false;
    }

    const summary = extractMessageSummary(msg.message);
    this.rememberDownloadableMessage(
      recordId,
      msg,
      summary.mimeType || rec.mediaMimeType || 'application/octet-stream',
      summary.fileName || rec.mediaFileName,
      rec.messageKind
    );

    if (this.inFlightDownloads.has(recordId)) return false;
    if (this.pendingQueue.some((j) => j.recordId === recordId)) return false;

    this.messagesById.set(recordId, {
      ...rec,
      mediaAvailability: 'PENDING',
      mediaDownloadStatus: 'QUEUED',
      mediaErrorCode: undefined,
      mediaUnavailableReason: 'Menunggu antrean unduhan media...',
    });
    this.scheduleSave();

    this.pendingQueue.push({
      recordId,
      chatId,
      messageId,
      msg,
      downloader: resolvedDownloader,
      declaredMime: summary.mimeType || rec.mediaMimeType || 'application/octet-stream',
      fileName: summary.fileName || rec.mediaFileName,
      kind: rec.messageKind,
      force: options?.force,
    });
    this.pumpDownloadQueue();
    return true;
  }

  /** Manually retries downloading a failed/skipped normal media message if still cached in memory. */
  retryMediaDownload(
    recordId: string,
    downloader?: StudioMediaDownloadFn
  ): { ok: boolean; status: 'QUEUED' | 'ALREADY_AVAILABLE' | 'NOT_FOUND' | 'UNAVAILABLE'; reason?: string } {
    const rec = this.messagesById.get(recordId);
    if (!rec) return { ok: false, status: 'NOT_FOUND', reason: 'Pesan tidak ditemukan.' };
    if (!isStudioMediaKind(rec.messageKind)) {
      return { ok: false, status: 'UNAVAILABLE', reason: 'Pesan ini bukan media.' };
    }
    if (this.resolveMediaAvailability(rec) === 'AVAILABLE') {
      return { ok: true, status: 'ALREADY_AVAILABLE' };
    }
    if (rec.mediaDownloadStatus === 'RETENTION_REMOVED') {
      return {
        ok: false,
        status: 'UNAVAILABLE',
        reason: 'Media sudah dibersihkan sesuai kebijakan retensi.',
      };
    }
    if (rec.isViewOnce) {
      return {
        ok: false,
        status: 'UNAVAILABLE',
        reason: 'Media View Once hanya dapat diproses melalui alur .rvo yang sah.',
      };
    }
    const cached = this.recentDownloadableMessages.get(recordId);
    if (!cached) {
      return {
        ok: false,
        status: 'UNAVAILABLE',
        reason: 'Payload media tidak lagi tersedia di cache runtime.',
      };
    }
    const queued = this.enqueueMediaArchive(cached.msg, downloader ?? this.defaultMediaDownloader ?? undefined, {
      force: true,
    });
    return queued
      ? { ok: true, status: 'QUEUED' }
      : { ok: false, status: 'UNAVAILABLE', reason: 'Media sedang diproses atau pengunduh tidak aktif.' };
  }

  private pumpDownloadQueue(): void {
    while (
      !this.disposed &&
      this.activeDownloadWorkers < this.maxConcurrentDownloads &&
      this.pendingQueue.length > 0
    ) {
      const job = this.pendingQueue.shift()!;
      if (this.inFlightDownloads.has(job.recordId)) continue;
      this.inFlightDownloads.add(job.recordId);
      this.activeDownloadWorkers += 1;
      void this.runDownloadJob(job).finally(() => {
        this.inFlightDownloads.delete(job.recordId);
        this.activeDownloadWorkers = Math.max(0, this.activeDownloadWorkers - 1);
        this.pumpDownloadQueue();
      });
    }
  }

  private async runDownloadJob(job: MediaDownloadJob): Promise<void> {
    const existing = this.messagesById.get(job.recordId);
    if (!existing || this.disposed) return;

    let lastErr: { code: string; permanent: boolean; message: string } | null = null;
    for (let attempt = 1; attempt <= this.downloadMaxAttempts; attempt += 1) {
      if (this.disposed) return;
      const latest = this.messagesById.get(job.recordId);
      if (!latest) return;
      this.messagesById.set(job.recordId, {
        ...latest,
        mediaAvailability: 'PENDING',
        mediaDownloadStatus: 'DOWNLOADING',
        mediaDownloadAttempts: attempt,
        mediaUnavailableReason:
          attempt > 1 ? `Mencoba ulang unduhan media (${attempt}/${this.downloadMaxAttempts})...` : 'Mengunduh media ke arsip lokal...',
      });

      try {
        const buffer = await runWithTimeout(job.downloader(job.msg), this.downloadTimeoutMs);
        if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
          throw new Error('Empty media buffer');
        }
        const saved = this.persistBlobAndAttach(
          job.recordId,
          buffer,
          job.declaredMime,
          job.fileName,
          attempt
        );
        if (saved.ok) {
          return;
        }
        const cur = this.messagesById.get(job.recordId);
        if (cur) {
          this.messagesById.set(job.recordId, {
            ...cur,
            mediaAvailability: 'UNAVAILABLE',
            mediaDownloadStatus:
              saved.code === 'FILE_TOO_LARGE' ||
              saved.code === 'STORAGE_LIMIT' ||
              saved.code === 'STORAGE_LIMIT_APPROVAL_REQUIRED'
                ? 'SKIPPED'
                : 'FAILED',
            mediaDownloadAttempts: attempt,
            mediaErrorCode: saved.code,
            mediaUnavailableReason: saved.reason,
          });
          this.updatedAtMs = Date.now();
          this.scheduleSave();
        }
        return;
      } catch (err) {
        lastErr = classifyDownloadError(err);
        if (lastErr.permanent || attempt >= this.downloadMaxAttempts) {
          break;
        }
        const delayMs = this.downloadRetryDelayMs * Math.pow(2, attempt - 1);
        if (delayMs > 0) {
          await new Promise((r) => setTimeout(r, delayMs));
        }
      }
    }

    const cur = this.messagesById.get(job.recordId);
    if (cur && lastErr) {
      this.messagesById.set(job.recordId, {
        ...cur,
        mediaAvailability: lastErr.code === 'MEDIA_EXPIRED' ? 'EXPIRED' : 'UNAVAILABLE',
        mediaDownloadStatus: 'FAILED',
        mediaErrorCode: lastErr.code,
        mediaUnavailableReason: lastErr.message,
      });
      this.updatedAtMs = Date.now();
      this.scheduleSave();
      this.logger.push(
        'WARN',
        'SYSTEM',
        `Arsip media Studio gagal (msgId=${job.messageId}, code=${lastErr.code}).`
      );
    }
  }

  /** Applies an edit event from WhatsApp to an archived message (if present). */
  applyEditedMessage(
    chatIdRaw: string,
    targetMessageId: string,
    editedRawMessage: proto.IMessage,
    editedAtMs = Date.now()
  ): boolean {
    const chatId = sanitizeStudioChatId(chatIdRaw);
    if (!chatId || !targetMessageId) return false;
    const recordId = makeStudioMessageRecordId(chatId, targetMessageId);
    const existing = this.messagesById.get(recordId);
    if (!existing) return false;

    const unwrapped = unwrapMessageContainers(editedRawMessage) ?? editedRawMessage;
    const summary = extractMessageSummary(editedRawMessage);
    const newCaption =
      unwrapped?.imageMessage?.caption ??
      unwrapped?.videoMessage?.caption ??
      unwrapped?.ptvMessage?.caption ??
      unwrapped?.documentMessage?.caption;

    const updated: StudioMessageRecord = {
      ...existing,
      editedAtMs,
    };
    if (isStudioMediaKind(existing.messageKind)) {
      if (typeof newCaption === 'string') {
        updated.caption = newCaption.length > 0 ? newCaption : undefined;
      } else if (summary.text) {
        updated.caption = summary.text;
      }
    } else if (summary.text) {
      updated.textContent = summary.text;
    }

    this.messagesById.set(recordId, updated);
    this.updatedAtMs = Date.now();
    this.scheduleSave();
    return true;
  }

  /** Marks an archived message as revoked/deleted on WhatsApp while retaining the local copy. */
  applyRevokedMessage(
    chatIdRaw: string,
    targetMessageId: string,
    revokedAtMs = Date.now()
  ): boolean {
    const chatId = sanitizeStudioChatId(chatIdRaw);
    if (!chatId || !targetMessageId) return false;
    const recordId = makeStudioMessageRecordId(chatId, targetMessageId);
    const existing = this.messagesById.get(recordId);
    if (!existing) return false;
    if (existing.revokedAtMs) return true;

    this.messagesById.set(recordId, {
      ...existing,
      revokedAtMs,
    });
    this.updatedAtMs = Date.now();
    this.scheduleSave();
    return true;
  }

  /** Applies or removes a reaction emoji on an archived message. */
  applyReaction(
    chatIdRaw: string,
    targetMessageId: string,
    emoji: string,
    senderIdRaw: string,
    senderName?: string,
    timestampMs = Date.now()
  ): boolean {
    const chatId = sanitizeStudioChatId(chatIdRaw);
    if (!chatId || !targetMessageId) return false;
    const recordId = makeStudioMessageRecordId(chatId, targetMessageId);
    const existing = this.messagesById.get(recordId);
    if (!existing) return false;

    const senderId = String(senderIdRaw || 'unknown').trim().slice(0, 120);
    const cleanEmoji = String(emoji || '').trim().slice(0, 16);
    const list: StudioReaction[] = (existing.reactions ?? []).filter((r) => r.senderId !== senderId);
    if (cleanEmoji) {
      list.push({
        emoji: cleanEmoji,
        senderId,
        senderName: sanitizeDisplayName(senderName, '') || undefined,
        timestampMs,
      });
    }

    this.messagesById.set(recordId, {
      ...existing,
      reactions: list.length > 0 ? list.slice(-40) : undefined,
    });
    this.updatedAtMs = Date.now();
    this.scheduleSave();
    return true;
  }

  /**
   * Links a captured media item (from StoryHandler View Once / RVO) to an existing
   * archived message without duplicating files on disk.
   */
  linkCapturedMedia(
    chatIdRaw: string,
    messageId: string,
    mediaItem: CapturedStatusMedia,
    sourceType: 'RVO' | 'MEDIA_INDEX' = 'RVO'
  ): boolean {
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
      mediaDownloadStatus: 'SAVED',
      mediaErrorCode: undefined,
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
   * Saves a media buffer safely under downloads/studio/blobs/<sha256>.<ext> and links it.
   * Rejects path traversal, MIME spoofing, and oversized buffers.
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
    const saved = this.persistBlobAndAttach(recordId, buffer, mimeType, fileName);
    return saved.ok;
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

  updateMediaSettings(settings: Partial<StudioMediaArchiveSettings>): StudioMediaArchiveSettings {
    this.mediaSettings = clampMediaSettings({ ...this.mediaSettings, ...settings });
    this.refreshStorageWarningFromUsage({ clearDismissedIfDropped: true });
    this.updatedAtMs = Date.now();
    this.scheduleSave();
    return {
      ...this.mediaSettings,
      allowedMediaKinds: [...this.mediaSettings.allowedMediaKinds],
    };
  }

  getMediaSettings(): StudioMediaArchiveSettings {
    return {
      ...this.mediaSettings,
      allowedMediaKinds: [...this.mediaSettings.allowedMediaKinds],
    };
  }

  getStorageCleanupPreview(options?: { maxItems?: number }): StudioStorageCleanupPreview {
    const now = Date.now();
    const maxAgeMs = this.retention.maxAgeDays * 24 * 60 * 60 * 1000;
    const maxItems = Math.max(1, Math.min(200, Math.floor(Number(options?.maxItems) || 100)));

    const refCountsByPath = new Map<string, number>();
    const studioRecords: Array<{ rec: StudioMessageRecord; sizeBytes: number; relPath: string }> = [];

    for (const rec of this.messagesById.values()) {
      if (!isStudioMediaKind(rec.messageKind) || !rec.mediaLocalPath) continue;
      if (!this.isStudioOwnedPath(rec.mediaLocalPath)) continue;
      if (rec.mediaDownloadStatus === 'RETENTION_REMOVED') continue;
      try {
        const abs = resolveSafeSubpath(this.configManager.getDownloadsBaseDir(), rec.mediaLocalPath);
        if (!fs.existsSync(abs)) continue;
        const stat = fs.statSync(abs);
        if (!stat.isFile() || stat.size <= 0) continue;
        refCountsByPath.set(rec.mediaLocalPath, (refCountsByPath.get(rec.mediaLocalPath) ?? 0) + 1);
        studioRecords.push({ rec, sizeBytes: stat.size, relPath: rec.mediaLocalPath });
      } catch {
        // Ignore invalid paths
      }
    }

    studioRecords.sort(
      (a, b) =>
        a.rec.timestampMs - b.rec.timestampMs ||
        a.rec.archivedAtMs - b.rec.archivedAtMs ||
        a.rec.messageId.localeCompare(b.rec.messageId)
    );

    const sliced = studioRecords.slice(0, maxItems);
    const selectedCountsByPath = new Map<string, { count: number; sizeBytes: number }>();
    const byKindMap = new Map<StudioMessageKind, { count: number; bytes: number }>();
    const items: StudioStorageCleanupCandidate[] = [];

    for (const entry of sliced) {
      const { rec, sizeBytes, relPath } = entry;
      const sel = selectedCountsByPath.get(relPath);
      if (sel) sel.count += 1;
      else selectedCountsByPath.set(relPath, { count: 1, sizeBytes });

      const k = byKindMap.get(rec.messageKind) ?? { count: 0, bytes: 0 };
      k.count += 1;
      k.bytes += sizeBytes;
      byKindMap.set(rec.messageKind, k);

      const meta = this.conversations.get(rec.chatId);
      items.push({
        recordId: rec.id,
        chatId: rec.chatId,
        chatName: meta?.displayName || rec.senderName || 'Percakapan',
        messageId: rec.messageId,
        messageKind: rec.messageKind,
        fileName: rec.mediaFileName,
        sizeBytes,
        timestampMs: rec.timestampMs,
        olderThanRetention: now - rec.timestampMs > maxAgeMs,
      });
    }

    let estimatedBytesFreed = 0;
    for (const [relPath, sel] of selectedCountsByPath.entries()) {
      if ((refCountsByPath.get(relPath) ?? 0) <= sel.count) {
        estimatedBytesFreed += sel.sizeBytes;
      }
    }

    const byKind: StudioMediaStorageKindUsage[] = ALL_ARCHIVABLE_MEDIA_KINDS.filter((k) =>
      byKindMap.has(k)
    ).map((k) => ({
      kind: k,
      count: byKindMap.get(k)!.count,
      bytes: byKindMap.get(k)!.bytes,
    }));

    return {
      candidateCount: items.length,
      estimatedBytesFreed,
      oldestDateMs: items.length > 0 ? items[0].timestampMs : undefined,
      newestDateMs: items.length > 0 ? items[items.length - 1].timestampMs : undefined,
      byKind,
      items,
    };
  }

  /**
   * Explicitly cancels/dismisses the current storage warning without deleting any file.
   * Preserves all media and stops any eviction.
   */
  dismissStorageWarning(): StudioMediaStorageStats {
    this.storageWarning = {
      ...this.storageWarning,
      dismissedAtMs: Date.now(),
    };
    this.updatedAtMs = Date.now();
    this.scheduleSave();
    return this.getMediaStorageStats();
  }

  /**
   * Removes ONLY explicitly approved Studio-owned media files (oldest-first when recordIds omitted).
   * Concurrency-guarded and idempotent. NEVER deletes message records or media metadata.
   */
  approveMediaCleanup(options?: {
    recordIds?: string[];
  }): ({ ok: true } & StudioMediaCleanupApprovalResponse) | { ok: false; code: 'CLEANUP_IN_PROGRESS' | 'INVALID_INPUT'; error: string } {
    if (this.cleanupInProgress) {
      return {
        ok: false,
        code: 'CLEANUP_IN_PROGRESS',
        error: 'Pembersihan media Studio sedang berjalan. Tunggu hingga selesai.',
      };
    }

    const requestedIds = Array.isArray(options?.recordIds)
      ? Array.from(new Set(options.recordIds.map((id) => String(id ?? '').trim()).filter(Boolean)))
      : null;

    if (requestedIds) {
      for (const id of requestedIds) {
        if (id.includes('..') || id.includes('/') || id.includes('\\')) {
          return {
            ok: false,
            code: 'INVALID_INPUT',
            error: 'Invalid studio media record id.',
          };
        }
      }
    }

    this.cleanupInProgress = true;
    try {
      const targetIds =
        requestedIds ?? this.getStorageCleanupPreview({ maxItems: 100 }).items.map((item) => item.recordId);

      let deletedCount = 0;
      let freedBytes = 0;
      let skippedCount = 0;

      for (const id of targetIds) {
        const rec = this.messagesById.get(id);
        if (!rec || !isStudioMediaKind(rec.messageKind)) {
          skippedCount += 1;
          continue;
        }
        if (rec.mediaDownloadStatus === 'RETENTION_REMOVED' || !rec.mediaLocalPath) {
          skippedCount += 1;
          continue;
        }
        const relPath = rec.mediaLocalPath;
        if (!this.isStudioOwnedPath(relPath)) {
          skippedCount += 1;
          continue;
        }

        let sizeOnDisk = 0;
        try {
          const abs = resolveSafeSubpath(this.configManager.getDownloadsBaseDir(), relPath);
          if (fs.existsSync(abs) && fs.statSync(abs).isFile()) {
            sizeOnDisk = fs.statSync(abs).size;
          }
        } catch {
          sizeOnDisk = 0;
        }

        // Preserve FULL message record & media metadata; only detach local blob reference.
        this.messagesById.set(id, {
          ...rec,
          mediaLocalPath: undefined,
          mediaAvailability: 'EXPIRED',
          mediaDownloadStatus: 'RETENTION_REMOVED',
          mediaErrorCode: 'RETENTION_REMOVED',
          mediaUnavailableReason: 'Media telah dibersihkan sesuai kebijakan retensi.',
        });

        let stillReferenced = false;
        for (const other of this.messagesById.values()) {
          if (other.mediaLocalPath === relPath) {
            stillReferenced = true;
            break;
          }
        }
        if (!stillReferenced) {
          this.unlinkStudioMediaIfUnreferenced(relPath);
          freedBytes += sizeOnDisk;
        }
        deletedCount += 1;
      }

      if (deletedCount > 0) {
        this.updatedAtMs = Date.now();
        this.refreshStorageWarningFromUsage({ clearDismissedIfDropped: true });
        this.scheduleSave();
      }

      return {
        ok: true,
        deletedCount,
        freedBytes,
        skippedCount,
        preservedMessagesCount: deletedCount,
        mediaStats: this.getMediaStorageStats(),
      };
    } finally {
      this.cleanupInProgress = false;
    }
  }

  getMediaStorageStats(): StudioMediaStorageStats {
    let savedCount = 0;
    let queuedCount = 0;
    let failedCount = 0;
    let retentionRemovedCount = 0;
    let unavailableCount = 0;
    let oldestMediaAtMs: number | undefined;
    const byKindMap = new Map<StudioMessageKind, { count: number; bytes: number }>();

    for (const rec of this.messagesById.values()) {
      if (!isStudioMediaKind(rec.messageKind)) continue;
      if (rec.mediaDownloadStatus === 'RETENTION_REMOVED') {
        retentionRemovedCount += 1;
        continue;
      }
      if (this.resolveMediaAvailability(rec) === 'AVAILABLE') {
        savedCount += 1;
        if (oldestMediaAtMs === undefined || rec.timestampMs < oldestMediaAtMs) {
          oldestMediaAtMs = rec.timestampMs;
        }
        let itemSize = rec.mediaSizeBytes ?? 0;
        if (rec.mediaLocalPath && this.isStudioOwnedPath(rec.mediaLocalPath)) {
          try {
            const abs = resolveSafeSubpath(this.configManager.getDownloadsBaseDir(), rec.mediaLocalPath);
            if (fs.existsSync(abs)) itemSize = fs.statSync(abs).size;
          } catch {
            // keep metadata size
          }
        }
        const entry = byKindMap.get(rec.messageKind) ?? { count: 0, bytes: 0 };
        entry.count += 1;
        entry.bytes += itemSize;
        byKindMap.set(rec.messageKind, entry);
      } else if (
        rec.mediaDownloadStatus === 'QUEUED' ||
        rec.mediaDownloadStatus === 'DOWNLOADING'
      ) {
        queuedCount += 1;
      } else if (rec.mediaDownloadStatus === 'FAILED') {
        failedCount += 1;
      } else {
        unavailableCount += 1;
      }
    }

    const usedBytes = this.getStudioOwnedDiskUsageBytes();
    const maxBytes = this.getStorageBudgetBytes();
    const usageRatio = maxBytes > 0 ? Math.min(10, usedBytes / maxBytes) : 0;

    // Derive warning level live while preserving user's persisted dismissal state
    let warning: StudioStorageWarningState = { ...this.storageWarning };
    if (usedBytes >= maxBytes && warning.level !== 'FULL') {
      warning = {
        level: 'FULL',
        lastTriggeredAtMs: Date.now(),
        reason:
          'Penyimpanan media Studio telah mencapai batas kapasitas. Tidak ada media yang dihapus otomatis.',
      };
    } else if (usedBytes >= maxBytes * 0.85 && usedBytes < maxBytes && warning.level === 'NONE') {
      warning = {
        level: 'NEAR_LIMIT',
        lastTriggeredAtMs: Date.now(),
        reason:
          'Penyimpanan media Studio sudah menggunakan lebih dari 85% kapasitas. Tinjau media jika ingin memberi ruang.',
      };
    } else if (usedBytes < maxBytes * 0.85 && warning.level !== 'FULL') {
      warning = { level: 'NONE' };
    }

    const breakdownByKind: StudioMediaStorageKindUsage[] = ALL_ARCHIVABLE_MEDIA_KINDS.filter((k) =>
      byKindMap.has(k)
    ).map((k) => ({
      kind: k,
      count: byKindMap.get(k)!.count,
      bytes: byKindMap.get(k)!.bytes,
    }));

    return {
      usedBytes,
      maxBytes,
      usageRatio,
      savedCount,
      queuedCount,
      failedCount,
      retentionRemovedCount,
      unavailableCount,
      oldestMediaAtMs,
      breakdownByKind,
      warning,
      cleanupPreview: this.getStorageCleanupPreview(),
    };
  }

  private buildConversationSummary(
    chatId: string,
    options?: { includeParticipants?: boolean }
  ): StudioConversationSummary | null {
    const meta = this.conversations.get(chatId);
    if (!meta) return null;
    const msgs: StudioMessageRecord[] = [];
    let archivedMediaCount = 0;
    for (const rec of this.messagesById.values()) {
      if (rec.chatId !== chatId) continue;
      const hydrated = this.hydrateRecord(rec);
      msgs.push(hydrated);
      if (isStudioMediaKind(hydrated.messageKind) && hydrated.mediaAvailability === 'AVAILABLE') {
        archivedMediaCount += 1;
      }
    }
    if (msgs.length === 0) return null;
    msgs.sort((a, b) => {
      if (b.timestampMs !== a.timestampMs) return b.timestampMs - a.timestampMs;
      const bArchived = typeof b.archivedAtMs === 'number' && Number.isFinite(b.archivedAtMs) ? b.archivedAtMs : 0;
      const aArchived = typeof a.archivedAtMs === 'number' && Number.isFinite(a.archivedAtMs) ? a.archivedAtMs : 0;
      if (bArchived !== aArchived) return bArchived - aArchived;
      const byMsgId = b.messageId.localeCompare(a.messageId);
      if (byMsgId !== 0) return byMsgId;
      return String(b.id ?? '').localeCompare(String(a.id ?? ''));
    });
    const latest = msgs[0];
    const unopenedCount = msgs.filter(
      (m) => !m.isSystem && m.direction === 'INCOMING' && !m.openedInStudio
    ).length;
    return {
      chatId: meta.chatId,
      chatType: meta.chatType,
      displayName: meta.displayName,
      identityLabel: meta.identityLabel,
      avatarUrl: meta.avatarUrl,
      lastMessageId: latest.messageId,
      lastMessagePreview: formatPreviewText(latest),
      lastMessageKind: latest.messageKind,
      lastMessageAtMs: latest.timestampMs,
      lastMediaAvailability: latest.mediaAvailability,
      lastMessageDirection: latest.direction,
      unopenedCount,
      messageCount: msgs.length,
      archivedMediaCount,
      groupSize: meta.chatType === 'GROUP' ? meta.groupSize : undefined,
      groupDescription: meta.chatType === 'GROUP' ? meta.groupDescription : undefined,
      groupMetadataStatus: meta.chatType === 'GROUP' ? meta.groupMetadataStatus : undefined,
      groupParticipants:
        meta.chatType === 'GROUP' && options?.includeParticipants
          ? meta.groupParticipants
          : undefined,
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

    allSummaries.sort(
      (a, b) => b.lastMessageAtMs - a.lastMessageAtMs || b.lastMessageId.localeCompare(a.lastMessageId)
    );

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
          if (!chatMsgs.some((m) => isStudioMediaKind(m.messageKind))) return false;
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
        const hay = `${conv.displayName} ${conv.identityLabel} ${conv.chatId} ${conv.groupDescription || ''} ${conv.lastMessagePreview}`.toLowerCase();
        const msgMatch = chatMsgs.some((m) =>
          `${m.textContent} ${m.caption || ''} ${m.mediaFileName || ''} ${m.senderName || ''} ${m.participantJid || ''} ${m.senderId || ''}`
            .toLowerCase()
            .includes(query)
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
      mediaSettings: this.getMediaSettings(),
      mediaStats: this.getMediaStorageStats(),
      historySyncStatus: this.getHistorySyncStatus(),
      readReceiptPolicy: this.getReadReceiptPolicy(),
      updatedAtMs: this.updatedAtMs,
    };
  }

  getMessages(
    chatIdRaw: string,
    options?: {
      limit?: number;
      beforeTimestampMs?: number;
      beforeArchivedAtMs?: number;
      beforeMessageId?: string;
    }
  ): StudioMessagesResponse {
    const chatId = sanitizeStudioChatId(chatIdRaw);
    const limit = Math.max(1, Math.min(200, Math.floor(Number(options?.limit) || 80)));
    const beforeTs = options?.beforeTimestampMs;
    const beforeArchivedRaw = options?.beforeArchivedAtMs;
    const hasBeforeArchived =
      typeof beforeArchivedRaw === 'number' && Number.isFinite(beforeArchivedRaw);
    const beforeArchived = hasBeforeArchived ? beforeArchivedRaw : undefined;
    const beforeMsgId =
      typeof options?.beforeMessageId === 'string' && options.beforeMessageId.trim().length > 0
        ? options.beforeMessageId.trim()
        : undefined;

    const all: StudioMessageRecord[] = [];
    for (const rec of this.messagesById.values()) {
      if (rec.chatId !== chatId) continue;
      if (typeof beforeTs === 'number' && Number.isFinite(beforeTs)) {
        if (beforeMsgId && hasBeforeArchived && beforeArchived !== undefined) {
          // Strict (timestampMs, archivedAtMs, messageId) tuple comparison so same-second replies stay ordered without dropping siblings
          const recArchived =
            typeof rec.archivedAtMs === 'number' && Number.isFinite(rec.archivedAtMs)
              ? rec.archivedAtMs
              : 0;
          if (
            rec.timestampMs > beforeTs ||
            (rec.timestampMs === beforeTs && recArchived > beforeArchived) ||
            (rec.timestampMs === beforeTs &&
              recArchived === beforeArchived &&
              rec.messageId.localeCompare(beforeMsgId) >= 0)
          ) {
            continue;
          }
        } else if (beforeMsgId) {
          // Legacy 2-tuple (timestampMs, messageId) cursor fallback
          if (
            rec.timestampMs > beforeTs ||
            (rec.timestampMs === beforeTs && rec.messageId.localeCompare(beforeMsgId) >= 0)
          ) {
            continue;
          }
        } else if (rec.timestampMs >= beforeTs) {
          continue;
        }
      }
      all.push(this.hydrateRecord(rec));
    }

    all.sort((a, b) => {
      if (a.timestampMs !== b.timestampMs) return a.timestampMs - b.timestampMs;
      const aArchived = typeof a.archivedAtMs === 'number' && Number.isFinite(a.archivedAtMs) ? a.archivedAtMs : 0;
      const bArchived = typeof b.archivedAtMs === 'number' && Number.isFinite(b.archivedAtMs) ? b.archivedAtMs : 0;
      if (aArchived !== bArchived) return aArchived - bArchived;
      const byMsgId = a.messageId.localeCompare(b.messageId);
      if (byMsgId !== 0) return byMsgId;
      return String(a.id ?? '').localeCompare(String(b.id ?? ''));
    });
    const hasMore = all.length > limit;
    const sliced = hasMore ? all.slice(all.length - limit) : all;
    const nextCursor =
      hasMore && sliced.length > 0
        ? {
            beforeTimestampMs: sliced[0].timestampMs,
            beforeArchivedAtMs: sliced[0].archivedAtMs,
            beforeMessageId: sliced[0].messageId,
          }
        : null;

    return {
      botId: this.callbacks.botId,
      chatId,
      conversation: this.buildConversationSummary(chatId, { includeParticipants: true }),
      messages: sliced,
      hasMore,
      nextCursor,
      readReceiptPolicy: this.getReadReceiptPolicy(),
    };
  }

  resolveMediaFile(
    recordId: string
  ): { absPath: string; mimeType: string; fileName: string; sha256?: string; sizeBytes: number } | null {
    const rec = this.messagesById.get(recordId);
    if (!rec) return null;
    const relPath =
      rec.mediaLocalPath ||
      this.callbacks.getCapturedMediaById?.(rec.rvoLinkedMediaId || rec.mediaId || rec.messageId)
        ?.localRelativePath;
    if (!relPath) return null;
    try {
      const absPath = resolveSafeSubpath(this.configManager.getDownloadsBaseDir(), relPath);
      if (!fs.existsSync(absPath)) return null;
      const stat = fs.statSync(absPath);
      if (!stat.isFile() || stat.size === 0) return null;

      // Read a small header slice to verify MIME magic bytes on serve and defeat spoofed files.
      const headerLen = Math.min(256, stat.size);
      const headerBuf = Buffer.alloc(headerLen);
      const fd = fs.openSync(absPath, 'r');
      try {
        fs.readSync(fd, headerBuf, 0, headerLen, 0);
      } finally {
        fs.closeSync(fd);
      }
      const declaredMime = normalizeBaseMime(rec.mediaMimeType) || 'application/octet-stream';
      const headText = headerBuf.toString('utf8');
      const detectedMime = detectMimeFromMagicBytes(headerBuf);
      let safeMime = ALLOWED_MEDIA_MIME_RE.test(declaredMime) ? declaredMime : 'application/octet-stream';
      if (
        DANGEROUS_TEXT_SNIFF_RE.test(headText) &&
        (safeMime.startsWith('image/') || safeMime.startsWith('video/') || safeMime.startsWith('audio/'))
      ) {
        safeMime = 'application/octet-stream';
      } else if (detectedMime && safeMime === 'application/octet-stream') {
        safeMime = detectedMime;
      }

      const fallbackName = `media${defaultExtensionForKind(rec.messageKind, safeMime)}`;
      const fileName = sanitizeStudioFilename(rec.mediaFileName || path.basename(absPath), fallbackName);
      return {
        absPath,
        mimeType: safeMime,
        fileName,
        sha256: rec.mediaSha256,
        sizeBytes: stat.size,
      };
    } catch {
      return null;
    }
  }

  deleteConversation(chatIdRaw: string, options?: { deleteMedia?: boolean }): boolean {
    const chatId = sanitizeStudioChatId(chatIdRaw);
    if (!chatId || !this.conversations.has(chatId)) return false;

    const candidatePaths: string[] = [];
    for (const [id, rec] of this.messagesById.entries()) {
      if (rec.chatId !== chatId) continue;
      if (options?.deleteMedia && rec.mediaLocalPath) {
        candidatePaths.push(rec.mediaLocalPath);
      }
      this.recentDownloadableMessages.delete(id);
      this.messagesById.delete(id);
    }
    if (options?.deleteMedia) {
      for (const relPath of candidatePaths) {
        this.unlinkStudioMediaIfUnreferenced(relPath);
      }
    }
    this.conversations.delete(chatId);
    this.updatedAtMs = Date.now();
    this.scheduleSave();
    return true;
  }

  clearArchive(options?: { deleteMedia?: boolean }): {
    deletedConversations: number;
    deletedMessages: number;
  } {
    const deletedConversations = this.conversations.size;
    const deletedMessages = this.messagesById.size;
    this.pendingQueue.length = 0;
    this.recentDownloadableMessages.clear();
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
