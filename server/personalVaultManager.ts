import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import pino from 'pino';
import {
  downloadMediaMessage,
  type WAMessage,
  type WASocket,
} from '@whiskeysockets/baileys';
import { resolveSafeSubpath } from './configManager.ts';
import { isGroupTransportJid } from './groupIdentity.ts';
import { sanitizeLogText, type StructuredBotLogger } from './logger.ts';
import {
  extractCandidateDigits,
  extractMessageSummary,
  unwrapMessageContainers,
} from './messageMonitor.ts';
import { withScopedBaileysTempWorkspace } from './tempDirectoryManager.ts';
import { extractEventTimestampMs, formatIndonesianDateTimeWithZone } from './timeFormat.ts';
import type {
  PersonalVaultContactInfo,
  PersonalVaultItem,
  PersonalVaultItemType,
  PersonalVaultMediaInfo,
  PersonalVaultSnapshot,
  PersonalVaultStats,
} from './types.ts';

interface PersistedVaultState {
  items: PersonalVaultItem[];
  updatedAtMs: number;
}

const MAX_VAULT_ITEMS = 2000;
const DEFAULT_QUOTA_BYTES = 512 * 1024 * 1024; // 512 MB local storage budget indicator
const MAX_SINGLE_MEDIA_BYTES = 64 * 1024 * 1024; // 64 MB per item guard

function makeId(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(5).toString('hex')}`;
}

function sanitizeFileSegment(raw: string, fallback = 'file'): string {
  const clean = raw
    .replace(/[^a-zA-Z0-9._-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 80);
  return clean || fallback;
}

function extensionFromMime(mimeType: string, itemType: PersonalVaultItemType): string {
  const lower = mimeType.toLowerCase();
  if (lower.includes('jpeg') || lower.includes('jpg')) return '.jpg';
  if (lower.includes('png')) return '.png';
  if (lower.includes('webp')) return '.webp';
  if (lower.includes('gif')) return '.gif';
  if (lower.includes('mp4')) return '.mp4';
  if (lower.includes('ogg') || lower.includes('opus')) return '.ogg';
  if (lower.includes('mpeg') || lower.includes('mp3')) return '.mp3';
  if (lower.includes('aac') || lower.includes('m4a')) return '.m4a';
  if (lower.includes('pdf')) return '.pdf';
  if (lower.includes('wordprocessingml')) return '.docx';
  if (lower.includes('spreadsheetml')) return '.xlsx';
  if (lower.includes('plain')) return '.txt';
  switch (itemType) {
    case 'IMAGE':
      return '.jpg';
    case 'VIDEO':
      return '.mp4';
    case 'STICKER':
      return '.webp';
    case 'VOICE_NOTE':
      return '.ogg';
    case 'AUDIO':
      return '.mp3';
    default:
      return '.bin';
  }
}

export function extractUrlsFromText(text: string): string[] {
  if (!text) return [];
  const matches = text.match(/https?:\/\/[^\s<>()]+/gi) ?? [];
  return Array.from(
    new Set(
      matches
        .map((u) => u.replace(/[.,!?;:'")\]}]+$/, '').trim())
        .filter((u) => u.length >= 10 && u.length <= 1024)
    )
  ).slice(0, 20);
}

function extractContactInfo(rawMsg: WAMessage['message']): PersonalVaultContactInfo | null {
  const unwrapped = unwrapMessageContainers(rawMsg);
  if (!unwrapped) return null;

  const single = unwrapped.contactMessage;
  if (single) {
    const vcard = String(single.vcard ?? '').trim();
    const phones = Array.from(
      new Set(
        (vcard.match(/(?:TEL[^:]*:)([+\d\s-]+)/gi) ?? [])
          .map((line) => line.split(':').slice(1).join(':').replace(/[^\d+]/g, ''))
          .filter(Boolean)
      )
    );
    return {
      displayName: String(single.displayName ?? '').trim() || 'Kontak WhatsApp',
      phoneNumbers: phones,
      vcard: vcard.slice(0, 4000) || undefined,
    };
  }

  const multi = unwrapped.contactsArrayMessage;
  if (multi && Array.isArray(multi.contacts) && multi.contacts.length > 0) {
    const names = multi.contacts
      .map((c: { displayName?: string | null }) => String(c.displayName ?? '').trim())
      .filter(Boolean);
    const phones = new Set<string>();
    const vcards: string[] = [];
    for (const c of multi.contacts) {
      const vc = String(c.vcard ?? '').trim();
      if (vc) vcards.push(vc);
      for (const line of vc.match(/(?:TEL[^:]*:)([+\d\s-]+)/gi) ?? []) {
        const num = line.split(':').slice(1).join(':').replace(/[^\d+]/g, '');
        if (num) phones.add(num);
      }
    }
    return {
      displayName:
        String(multi.displayName ?? '').trim() || names.join(', ') || `${multi.contacts.length} Kontak`,
      phoneNumbers: Array.from(phones),
      vcard: vcards.join('\n').slice(0, 4000) || undefined,
    };
  }

  return null;
}

function extractQuotedContextFromMsg(msg: WAMessage): {
  quotedMessage: WAMessage['message'] | null;
  stanzaId: string;
  participant: string;
} {
  const root = unwrapMessageContainers(msg.message);
  if (!root || typeof root !== 'object') {
    return { quotedMessage: null, stanzaId: '', participant: '' };
  }
  const visited = new Set<object>();
  const stack: unknown[] = [root];
  while (stack.length > 0) {
    const cur = stack.pop();
    if (!cur || typeof cur !== 'object' || visited.has(cur)) continue;
    visited.add(cur);
    const rec = cur as Record<string, unknown>;
    const ctx = rec.contextInfo as
      | { quotedMessage?: WAMessage['message']; stanzaId?: string; participant?: string }
      | undefined;
    if (ctx?.quotedMessage && typeof ctx.quotedMessage === 'object') {
      return {
        quotedMessage: ctx.quotedMessage,
        stanzaId: String(ctx.stanzaId ?? ''),
        participant: String(ctx.participant ?? ''),
      };
    }
    for (const [k, v] of Object.entries(rec)) {
      if (k === 'quotedMessage' || k === 'contextInfo') continue;
      if (v && typeof v === 'object') stack.push(v);
    }
  }
  return { quotedMessage: null, stanzaId: '', participant: '' };
}

function parseSaveNoteMetadata(rawArgs: string): {
  category: string;
  tags: string[];
  note: string;
} {
  const trimmed = String(rawArgs ?? '').trim();
  if (!trimmed) {
    return { category: 'Umum', tags: [], note: '' };
  }
  const tags = Array.from(
    new Set(
      (trimmed.match(/#([a-zA-Z0-9_-]{2,32})/g) ?? []).map((t) => t.slice(1).toLowerCase())
    )
  ).slice(0, 12);
  const withoutTags = trimmed.replace(/#[a-zA-Z0-9_-]{2,32}/g, '').trim();
  let category = 'Umum';
  let note = withoutTags;
  if (withoutTags.includes('|')) {
    const [catPart, ...rest] = withoutTags.split('|');
    const cleanCat = catPart.trim().slice(0, 40);
    if (cleanCat) category = cleanCat;
    note = rest.join('|').trim();
  }
  return {
    category,
    tags,
    note: note.slice(0, 1000),
  };
}

export class PersonalVaultManager {
  private readonly indexPath: string;
  private readonly mediaDir: string;
  private readonly botId: string;
  private readonly logger: StructuredBotLogger;
  private readonly baileysSilentLogger = pino({ level: 'silent' });
  private readonly quotaBytes: number;
  private state: PersistedVaultState = {
    items: [],
    updatedAtMs: Date.now(),
  };

  constructor(
    storageRootDir: string,
    botId: string,
    logger: StructuredBotLogger,
    quotaBytes = DEFAULT_QUOTA_BYTES
  ) {
    const resolvedRoot = path.resolve(storageRootDir);
    fs.mkdirSync(resolvedRoot, { recursive: true });
    this.indexPath = resolveSafeSubpath(resolvedRoot, 'personal_vault_index.json');
    this.mediaDir = resolveSafeSubpath(resolvedRoot, 'vault-media');
    fs.mkdirSync(this.mediaDir, { recursive: true });
    this.botId = botId;
    this.logger = logger;
    this.quotaBytes = quotaBytes;
    this.loadFromDisk();
  }

  private loadFromDisk(): void {
    if (!fs.existsSync(this.indexPath)) {
      this.saveToDisk();
      return;
    }
    try {
      const parsed = JSON.parse(
        fs.readFileSync(this.indexPath, 'utf8')
      ) as Partial<PersistedVaultState>;
      this.state = {
        items: Array.isArray(parsed.items) ? parsed.items.slice(0, MAX_VAULT_ITEMS) : [],
        updatedAtMs: typeof parsed.updatedAtMs === 'number' ? parsed.updatedAtMs : Date.now(),
      };
    } catch {
      this.state = { items: [], updatedAtMs: Date.now() };
    }
  }

  private saveToDisk(): void {
    const tmp = `${this.indexPath}.tmp`;
    const payload: PersistedVaultState = {
      items: this.state.items.slice(0, MAX_VAULT_ITEMS),
      updatedAtMs: this.state.updatedAtMs,
    };
    fs.writeFileSync(tmp, JSON.stringify(payload, null, 2), 'utf8');
    fs.renameSync(tmp, this.indexPath);
  }

  private buildStats(): PersonalVaultStats {
    const byType: Record<PersonalVaultItemType, number> = {
      TEXT: 0,
      IMAGE: 0,
      VIDEO: 0,
      DOCUMENT: 0,
      AUDIO: 0,
      VOICE_NOTE: 0,
      STICKER: 0,
      LINK: 0,
      CONTACT: 0,
    };
    let totalBytes = 0;
    let favoritesCount = 0;
    for (const item of this.state.items) {
      byType[item.itemType] = (byType[item.itemType] ?? 0) + 1;
      if (item.favorite) favoritesCount += 1;
      if (item.media?.sizeBytes) totalBytes += item.media.sizeBytes;
    }
    return {
      totalItems: this.state.items.length,
      favoritesCount,
      totalBytes,
      quotaBytes: this.quotaBytes,
      byType,
    };
  }

  getSnapshot(filter?: {
    q?: string;
    itemType?: PersonalVaultItemType | 'ALL';
    category?: string;
    tag?: string;
    sender?: string;
    favoriteOnly?: boolean;
    dateFromYmd?: string;
    dateToYmd?: string;
  }): PersonalVaultSnapshot {
    const allItems = this.state.items;
    const categories = Array.from(
      new Set(allItems.map((i) => i.category).filter(Boolean))
    ).sort();
    const tags = Array.from(new Set(allItems.flatMap((i) => i.tags))).sort();

    let filtered = allItems;
    if (filter) {
      const q = String(filter.q ?? '').trim().toLowerCase();
      const itemType = filter.itemType && filter.itemType !== 'ALL' ? filter.itemType : null;
      const category = String(filter.category ?? '').trim();
      const tag = String(filter.tag ?? '').trim().toLowerCase();
      const sender = String(filter.sender ?? '').trim().toLowerCase();
      const favoriteOnly = Boolean(filter.favoriteOnly);
      const fromMs = filter.dateFromYmd
        ? Date.parse(`${filter.dateFromYmd}T00:00:00+07:00`)
        : Number.NaN;
      const toMs = filter.dateToYmd
        ? Date.parse(`${filter.dateToYmd}T23:59:59.999+07:00`)
        : Number.NaN;

      filtered = allItems.filter((item) => {
        if (itemType && item.itemType !== itemType) return false;
        if (category && category !== 'ALL' && item.category !== category) return false;
        if (tag && !item.tags.includes(tag)) return false;
        if (favoriteOnly && !item.favorite) return false;
        if (sender) {
          const senderHay = `${item.senderName} ${item.senderNumber} ${item.sourceChatJid}`.toLowerCase();
          if (!senderHay.includes(sender)) return false;
        }
        if (Number.isFinite(fromMs) && item.savedAtMs < fromMs) return false;
        if (Number.isFinite(toMs) && item.savedAtMs > toMs) return false;
        if (q) {
          const hay = [
            item.title,
            item.textContent,
            item.note,
            item.category,
            item.tags.join(' '),
            item.senderName,
            item.senderNumber,
            item.media?.fileName ?? '',
            item.links.join(' '),
            item.contactInfo?.displayName ?? '',
            ...(item.contactInfo?.phoneNumbers ?? []),
          ]
            .join(' ')
            .toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });
    }

    return {
      botId: this.botId,
      items: filtered.map((i) => ({
        ...i,
        tags: [...i.tags],
        links: [...i.links],
        contactInfo: i.contactInfo
          ? { ...i.contactInfo, phoneNumbers: [...i.contactInfo.phoneNumbers] }
          : null,
        media: i.media ? { ...i.media } : null,
      })),
      categories,
      tags,
      stats: this.buildStats(),
      updatedAtMs: this.state.updatedAtMs,
    };
  }

  private persistMediaBuffer(
    itemId: string,
    itemType: PersonalVaultItemType,
    buffer: Buffer,
    mimeType: string,
    originalFileName?: string,
    ptt?: boolean
  ): PersonalVaultMediaInfo {
    if (buffer.length > MAX_SINGLE_MEDIA_BYTES) {
      throw new Error('Ukuran media melebihi batas maksimum 64 MB per item Vault.');
    }
    const sha256 = crypto.createHash('sha256').update(buffer).digest('hex');
    const safeOrig = sanitizeFileSegment(originalFileName || '', '');
    const ext =
      safeOrig && path.extname(safeOrig)
        ? path.extname(safeOrig).slice(0, 12)
        : extensionFromMime(mimeType, itemType);
    const storedName = safeOrig
      ? `${itemId}_${safeOrig}`
      : `${itemId}${ext}`;
    const targetPath = resolveSafeSubpath(this.mediaDir, storedName);
    fs.writeFileSync(targetPath, buffer);
    return {
      fileName: originalFileName?.trim() || storedName,
      relativePath: storedName,
      mimeType: mimeType || 'application/octet-stream',
      sizeBytes: buffer.length,
      sha256,
      ptt: Boolean(ptt),
    };
  }

  saveManualItem(input: {
    itemType?: PersonalVaultItemType;
    title?: string;
    textContent?: string;
    note?: string;
    category?: string;
    tags?: string[];
    favorite?: boolean;
    senderName?: string;
    senderNumber?: string;
    mediaBuffer?: Buffer;
    mimeType?: string;
    fileName?: string;
    ptt?: boolean;
  }): PersonalVaultItem {
    const now = Date.now();
    const id = makeId('vault');
    const textContent = String(input.textContent ?? '').trim().slice(0, 10_000);
    const links = extractUrlsFromText(textContent);

    let itemType: PersonalVaultItemType = input.itemType ?? 'TEXT';
    if (!input.itemType && !input.mediaBuffer && links.length > 0) {
      itemType = 'LINK';
    }

    let media: PersonalVaultMediaInfo | null = null;
    if (input.mediaBuffer && input.mediaBuffer.length > 0) {
      media = this.persistMediaBuffer(
        id,
        itemType,
        input.mediaBuffer,
        input.mimeType || 'application/octet-stream',
        input.fileName,
        input.ptt
      );
    }

    const tags = Array.isArray(input.tags)
      ? Array.from(
          new Set(
            input.tags
              .map((t) => String(t ?? '').trim().replace(/^#/, '').toLowerCase())
              .filter((t) => t.length > 0 && t.length <= 32)
          )
        ).slice(0, 12)
      : [];

    const title =
      String(input.title ?? '').trim().slice(0, 120) ||
      media?.fileName ||
      (links[0] ? links[0].slice(0, 80) : '') ||
      (textContent ? textContent.split(/\r?\n/)[0].slice(0, 80) : `Item ${itemType}`);

    const item: PersonalVaultItem = {
      id,
      itemType,
      title,
      textContent,
      note: String(input.note ?? '').trim().slice(0, 1000),
      category: String(input.category ?? '').trim().slice(0, 40) || 'Umum',
      tags,
      favorite: Boolean(input.favorite),
      links,
      contactInfo: null,
      senderName: String(input.senderName ?? '').trim().slice(0, 80) || 'Pemilik Bot',
      senderNumber: String(input.senderNumber ?? '').trim().slice(0, 32),
      sourceChatJid: 'dashboard',
      sourceChatType: 'DASHBOARD',
      originalTimestampMs: now,
      savedAtMs: now,
      updatedAtMs: now,
      media,
    };

    this.state.items = [item, ...this.state.items].slice(0, MAX_VAULT_ITEMS);
    this.state.updatedAtMs = now;
    this.saveToDisk();
    this.logger.push('SUCCESS', 'BACKUP', `Item disimpan ke Personal Vault (${item.itemType}: ${item.title}).`);
    return { ...item };
  }

  async saveFromWhatsAppMessage(params: {
    sock: WASocket | null;
    msg: WAMessage;
    argsText: string;
    downloadMediaFn?: (targetMsg: WAMessage, sock: WASocket | null) => Promise<Buffer>;
  }): Promise<{ item: PersonalVaultItem; summaryText: string }> {
    const { sock, msg, argsText } = params;
    const remoteJid = msg.key.remoteJid || '';
    const isStory = remoteJid === 'status@broadcast';
    const isGroup = isGroupTransportJid(remoteJid);
    const sourceChatType: PersonalVaultItem['sourceChatType'] = isStory
      ? 'STORY'
      : isGroup
        ? 'GROUP'
        : 'PRIVATE';

    const quotedCtx = extractQuotedContextFromMsg(msg);
    const targetMessageContent = quotedCtx.quotedMessage ?? msg.message;
    if (!targetMessageContent) {
      throw new Error('Balas pesan yang ingin disimpan dengan #save, atau tulis #save <teks/link>.');
    }

    const meta = parseSaveNoteMetadata(argsText);
    const summary = extractMessageSummary(targetMessageContent);
    const contactInfo = extractContactInfo(targetMessageContent);

    // If user typed `#save catatan` WITHOUT replying to anything and message itself has no media, save the text after #save
    const hasQuoted = Boolean(quotedCtx.quotedMessage);
    const effectiveText = hasQuoted
      ? summary.text.trim()
      : !summary.mediaKind && !contactInfo
        ? argsText.trim()
        : summary.text.trim();

    if (!hasQuoted && !summary.mediaKind && !contactInfo && !effectiveText) {
      throw new Error(
        'Balas (reply) pesan/media dengan #save atau ketik #save <teks/link> untuk menyimpannya ke Personal Vault.'
      );
    }

    const links = extractUrlsFromText(effectiveText);
    let itemType: PersonalVaultItemType = 'TEXT';
    if (contactInfo) {
      itemType = 'CONTACT';
    } else if (summary.mediaKind === 'IMAGE') {
      itemType = 'IMAGE';
    } else if (summary.mediaKind === 'VIDEO') {
      itemType = 'VIDEO';
    } else if (summary.mediaKind === 'DOCUMENT') {
      itemType = 'DOCUMENT';
    } else if (summary.mediaKind === 'STICKER') {
      itemType = 'STICKER';
    } else if (summary.mediaKind === 'AUDIO') {
      itemType = summary.ptt ? 'VOICE_NOTE' : 'AUDIO';
    } else if (links.length > 0) {
      itemType = 'LINK';
    }

    const id = makeId('vault');
    let media: PersonalVaultMediaInfo | null = null;
    let mediaNoteFallback = '';

    if (summary.mediaKind) {
      const syntheticMsg: WAMessage = {
        key: {
          remoteJid,
          id: quotedCtx.stanzaId || msg.key.id || id,
          participant: quotedCtx.participant || msg.key.participant,
          fromMe: false,
        },
        message: targetMessageContent,
      };
      try {
        const buf = await withScopedBaileysTempWorkspace(
          { feature: 'vault-media-download', botId: this.botId },
          async () =>
            params.downloadMediaFn
              ? await params.downloadMediaFn(syntheticMsg, sock)
              : await downloadMediaMessage(
                  syntheticMsg,
                  'buffer',
                  {},
                  sock && typeof sock.updateMediaMessage === 'function'
                    ? {
                        logger: this.baileysSilentLogger,
                        reuploadRequest: (m) => sock.updateMediaMessage(m),
                      }
                    : undefined
                )
        );
        if (Buffer.isBuffer(buf) && buf.length > 0) {
          media = this.persistMediaBuffer(
            id,
            itemType,
            buf,
            summary.mimeType || 'application/octet-stream',
            summary.fileName || undefined,
            summary.ptt
          );
        } else {
          mediaNoteFallback = '[Media tidak memiliki payload biner; metadata tetap tersimpan]';
        }
      } catch (err) {
        const reason = sanitizeLogText(err instanceof Error ? err.message : 'Download media gagal');
        mediaNoteFallback = `[Media gagal diunduh: ${reason}]`;
      }
    }

    const senderDigits = quotedCtx.participant
      ? quotedCtx.participant.replace(/@.+$/, '').replace(/:\d+$/, '')
      : extractCandidateDigits(msg.key)[0] || '';
    const senderName = hasQuoted
      ? senderDigits
        ? `+${senderDigits}`
        : 'Kontak WhatsApp'
      : String(msg.pushName ?? '').trim() || (senderDigits ? `+${senderDigits}` : 'Pemilik Bot');

    const now = Date.now();
    const originalTimestampMs = extractEventTimestampMs(msg.messageTimestamp) ?? now;
    const finalNote = [hasQuoted ? meta.note : '', mediaNoteFallback].filter(Boolean).join('\n').trim();
    const title =
      media?.fileName ||
      contactInfo?.displayName ||
      (links[0] ? links[0].slice(0, 80) : '') ||
      (effectiveText ? effectiveText.split(/\r?\n/)[0].slice(0, 80) : `Simpanan ${itemType}`);

    const item: PersonalVaultItem = {
      id,
      itemType,
      title,
      textContent: effectiveText.slice(0, 10_000),
      note: finalNote.slice(0, 1000),
      category: meta.category,
      tags: meta.tags,
      favorite: false,
      links,
      contactInfo,
      senderName,
      senderNumber: senderDigits,
      sourceChatJid: remoteJid,
      sourceChatType,
      originalTimestampMs,
      savedAtMs: now,
      updatedAtMs: now,
      media,
    };

    this.state.items = [item, ...this.state.items].slice(0, MAX_VAULT_ITEMS);
    this.state.updatedAtMs = now;
    this.saveToDisk();
    this.logger.push('SUCCESS', 'BACKUP', `Disimpan ke Personal Vault (${item.itemType}: ${item.title}).`);

    const savedTime = formatIndonesianDateTimeWithZone(now, { timeZone: 'Asia/Jakarta' });
    const sizeInfo = item.media ? ` (${Math.max(1, Math.round(item.media.sizeBytes / 1024))} KB)` : '';
    const summaryText = [
      `🗄️ *Tersimpan ke Personal Vault*`,
      `• *Tipe:* ${item.itemType}${sizeInfo}`,
      `• *Judul:* ${item.title}`,
      `• *Kategori:* ${item.category}${item.tags.length > 0 ? ` · Tag: ${item.tags.map((t) => `#${t}`).join(' ')}` : ''}`,
      `• *Waktu:* ${savedTime}`,
      `• *ID:* \`${item.id}\``,
    ].join('\n');

    return { item: { ...item }, summaryText };
  }

  updateItem(
    id: string,
    patch: {
      title?: string;
      note?: string;
      category?: string;
      tags?: string[];
      favorite?: boolean;
    }
  ): PersonalVaultItem {
    const idx = this.state.items.findIndex((i) => i.id === id);
    if (idx < 0) {
      throw new Error('Item Personal Vault tidak ditemukan.');
    }
    const prev = this.state.items[idx];
    const next: PersonalVaultItem = {
      ...prev,
      title:
        typeof patch.title === 'string' && patch.title.trim()
          ? patch.title.trim().slice(0, 120)
          : prev.title,
      note: typeof patch.note === 'string' ? patch.note.trim().slice(0, 1000) : prev.note,
      category:
        typeof patch.category === 'string' && patch.category.trim()
          ? patch.category.trim().slice(0, 40)
          : prev.category,
      tags: Array.isArray(patch.tags)
        ? Array.from(
            new Set(
              patch.tags
                .map((t) => String(t ?? '').trim().replace(/^#/, '').toLowerCase())
                .filter((t) => t.length > 0 && t.length <= 32)
            )
          ).slice(0, 12)
        : prev.tags,
      favorite: typeof patch.favorite === 'boolean' ? patch.favorite : prev.favorite,
      updatedAtMs: Date.now(),
    };
    this.state.items[idx] = next;
    this.state.updatedAtMs = Date.now();
    this.saveToDisk();
    return { ...next };
  }

  resolveMediaFilePath(id: string): { filePath: string; item: PersonalVaultItem } | null {
    const item = this.state.items.find((i) => i.id === id);
    if (!item || !item.media?.relativePath) return null;
    const filePath = resolveSafeSubpath(this.mediaDir, item.media.relativePath);
    if (!fs.existsSync(filePath)) return null;
    return { filePath, item };
  }

  deleteItem(id: string): boolean {
    const idx = this.state.items.findIndex((i) => i.id === id);
    if (idx < 0) return false;
    const [removed] = this.state.items.splice(idx, 1);
    if (removed?.media?.relativePath) {
      try {
        const mediaPath = resolveSafeSubpath(this.mediaDir, removed.media.relativePath);
        if (fs.existsSync(mediaPath)) fs.unlinkSync(mediaPath);
      } catch {
        // Non-fatal
      }
    }
    this.state.updatedAtMs = Date.now();
    this.saveToDisk();
    return true;
  }

  clearAll(): { cleared: number } {
    const cleared = this.state.items.length;
    for (const item of this.state.items) {
      if (item.media?.relativePath) {
        try {
          const mediaPath = resolveSafeSubpath(this.mediaDir, item.media.relativePath);
          if (fs.existsSync(mediaPath)) fs.unlinkSync(mediaPath);
        } catch {
          // Non-fatal
        }
      }
    }
    this.state.items = [];
    this.state.updatedAtMs = Date.now();
    this.saveToDisk();
    return { cleared };
  }

  exportArchive(): {
    exportedAtMs: number;
    botId: string;
    stats: PersonalVaultStats;
    items: PersonalVaultItem[];
  } {
    const snap = this.getSnapshot();
    return {
      exportedAtMs: Date.now(),
      botId: this.botId,
      stats: snap.stats,
      items: snap.items,
    };
  }
}
