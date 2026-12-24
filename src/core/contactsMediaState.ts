import type {
  CapturedStatusMedia,
  ContactFilterGroup,
  ContactLetterCount,
  MediaFilterKind,
  MediaFilterSource,
  PaginatedContactsQuery,
  PaginatedContactsResponse,
  PaginatedMediaQuery,
  PaginatedMediaResponse,
  SyncedContact,
} from './autoReadStoryTypes';
import { containsUnicodeLetter } from './unicodeText';

export type ContactsMediaTab = 'media' | 'contacts';
export type MediaGroupingMode = 'DATE' | 'KIND' | 'FLAT';
export type ContactGroupingMode = 'LETTER' | 'SAVED_STATUS' | 'FLAT';

export const DEFAULT_MEDIA_PAGE_SIZE = 30;
export const DEFAULT_CONTACTS_PAGE_SIZE = 40;
export const SEARCH_DEBOUNCE_MS = 280;
export const REQUEST_TIMEOUT_MS = 15_000;

export const KIND_DISPLAY_ORDER = ['IMAGE', 'VIDEO', 'AUDIO', 'DOCUMENT', 'OTHER'] as const;

export interface NormalizedMediaItem extends Omit<CapturedStatusMedia, 'kind' | 'source'> {
  kind: 'IMAGE' | 'VIDEO' | 'AUDIO' | 'DOCUMENT' | 'OTHER';
  source: 'STATUS_STORY' | 'VIEW_ONCE';
}

export interface PersistedContactsMediaUiState {
  activeTab: ContactsMediaTab;
  mediaSearch: string;
  mediaKind: MediaFilterKind;
  mediaSource: MediaFilterSource;
  mediaGroupMode: MediaGroupingMode;
  mediaScrollTop: number;
  contactsSearch: string;
  contactsGroup: ContactFilterGroup;
  contactsLetter: string;
  contactsGroupMode: ContactGroupingMode;
  contactsScrollTop: number;
}

export function createDefaultContactsMediaUiState(): PersistedContactsMediaUiState {
  return {
    activeTab: 'media',
    mediaSearch: '',
    mediaKind: 'ALL',
    mediaSource: 'ALL',
    mediaGroupMode: 'DATE',
    mediaScrollTop: 0,
    contactsSearch: '',
    contactsGroup: 'ALL',
    contactsLetter: '',
    contactsGroupMode: 'LETTER',
    contactsScrollTop: 0,
  };
}

const persistedUiByBot = new Map<string, PersistedContactsMediaUiState>();

export function getPersistedContactsMediaState(botId: string): PersistedContactsMediaUiState {
  const key = (botId || 'default').trim() || 'default';
  const existing = persistedUiByBot.get(key);
  if (existing) {
    return { ...existing };
  }
  return createDefaultContactsMediaUiState();
}

export function savePersistedContactsMediaState(
  botId: string,
  patch: Partial<PersistedContactsMediaUiState>
): PersistedContactsMediaUiState {
  const key = (botId || 'default').trim() || 'default';
  const next: PersistedContactsMediaUiState = {
    ...getPersistedContactsMediaState(key),
    ...patch,
  };
  persistedUiByBot.set(key, next);
  return next;
}

export function clearPersistedContactsMediaState(botId?: string): void {
  if (typeof botId === 'string') {
    const key = (botId || 'default').trim() || 'default';
    persistedUiByBot.delete(key);
    return;
  }
  persistedUiByBot.clear();
}

export function isSafeMediaUrl(url: string | null | undefined): boolean {
  if (typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return true;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function normalizeDigitsOnly(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/\D+/g, '');
}

export function normalizeContactRecord(raw: unknown, fallbackIndex = 0): SyncedContact | null {
  if (!raw || typeof raw !== 'object') return null;
  const rec = raw as Record<string, unknown>;
  const rawJid = typeof rec.jid === 'string' ? rec.jid.trim() : '';
  const jidDigits = normalizeDigitsOnly((rawJid.split('@')[0] ?? '').split(':')[0] ?? '');
  const phoneNumber = normalizeDigitsOnly(rec.phoneNumber) || jidDigits;
  const jid = rawJid || (phoneNumber ? `${phoneNumber}@s.whatsapp.net` : `unknown-${fallbackIndex}`);
  if (!jid || (!phoneNumber && !rawJid)) return null;

  const notify =
    typeof rec.notify === 'string' && rec.notify.trim() ? rec.notify.trim() : undefined;
  const rawName = typeof rec.name === 'string' ? rec.name.trim() : '';
  const name = rawName || notify || phoneNumber || jid;
  const lastSyncedAtMs =
    typeof rec.lastSyncedAtMs === 'number' && Number.isFinite(rec.lastSyncedAtMs)
      ? rec.lastSyncedAtMs
      : 0;

  return {
    jid,
    phoneNumber: phoneNumber || rawJid,
    name,
    notify,
    lastSyncedAtMs,
  };
}

export function normalizeMediaKindValue(
  rawKind: unknown,
  rawMime?: unknown
): NormalizedMediaItem['kind'] {
  const k = typeof rawKind === 'string' ? rawKind.trim().toUpperCase() : '';
  if (k === 'IMAGE' || k === 'VIDEO' || k === 'AUDIO' || k === 'DOCUMENT' || k === 'OTHER') {
    return k;
  }
  const mime = typeof rawMime === 'string' ? rawMime.trim().toLowerCase() : '';
  if (mime.startsWith('image/')) return 'IMAGE';
  if (mime.startsWith('video/')) return 'VIDEO';
  if (mime.startsWith('audio/')) return 'AUDIO';
  if (
    mime.startsWith('application/pdf') ||
    mime.startsWith('application/msword') ||
    mime.startsWith('application/vnd.') ||
    mime.startsWith('text/')
  ) {
    return 'DOCUMENT';
  }
  return 'OTHER';
}

export function normalizeMediaRecord(raw: unknown): NormalizedMediaItem | null {
  if (!raw || typeof raw !== 'object') return null;
  const rec = raw as Record<string, unknown>;
  const id = typeof rec.id === 'string' ? rec.id.trim() : '';
  if (!id) return null;

  const mimeType =
    typeof rec.mimeType === 'string' && rec.mimeType.trim()
      ? rec.mimeType.trim()
      : 'application/octet-stream';
  const kind = normalizeMediaKindValue(rec.kind, mimeType);
  const rawSource = typeof rec.source === 'string' ? rec.source.trim().toUpperCase() : '';
  const source: NormalizedMediaItem['source'] =
    rawSource === 'VIEW_ONCE' ? 'VIEW_ONCE' : 'STATUS_STORY';

  const senderJid = typeof rec.senderJid === 'string' ? rec.senderJid.trim() : '';
  const senderName =
    typeof rec.senderName === 'string' && rec.senderName.trim()
      ? rec.senderName.trim()
      : normalizeDigitsOnly(senderJid.split('@')[0] ?? '') || 'Unknown';
  const fileName =
    typeof rec.fileName === 'string' && rec.fileName.trim() ? rec.fileName.trim() : `${id}.bin`;
  const sizeLabel =
    typeof rec.sizeLabel === 'string' && rec.sizeLabel.trim() ? rec.sizeLabel.trim() : '—';
  const caption =
    typeof rec.caption === 'string' && rec.caption.trim() ? rec.caption.trim() : undefined;
  const capturedAtMs =
    typeof rec.capturedAtMs === 'number' && Number.isFinite(rec.capturedAtMs) && rec.capturedAtMs > 0
      ? rec.capturedAtMs
      : 0;
  const originalTimestampMs =
    typeof rec.originalTimestampMs === 'number' &&
    Number.isFinite(rec.originalTimestampMs) &&
    rec.originalTimestampMs > 0
      ? rec.originalTimestampMs
      : null;
  const localRelativePath =
    typeof rec.localRelativePath === 'string' ? rec.localRelativePath : '';

  return {
    id,
    senderJid,
    senderName,
    kind,
    source,
    fileName,
    mimeType,
    sizeLabel,
    caption,
    capturedAtMs,
    originalTimestampMs,
    localRelativePath,
    forwardedToOwner: Boolean(rec.forwardedToOwner),
  };
}

export function isNamedContact(contact: Pick<SyncedContact, 'name' | 'phoneNumber'>): boolean {
  const name = typeof contact.name === 'string' ? contact.name.trim() : '';
  if (!name) return false;
  const digitsName = name.replace(/\D+/g, '');
  const phoneDigits = (contact.phoneNumber ?? '').replace(/\D+/g, '');
  const hasLetter = containsUnicodeLetter(name);
  if (digitsName && phoneDigits && digitsName === phoneDigits && !hasLetter) {
    return false;
  }
  return hasLetter || name !== phoneDigits;
}

export function getContactInitialLetter(contact: Pick<SyncedContact, 'name'>): string {
  const raw = typeof contact.name === 'string' ? contact.name.trim() : '';
  if (!raw) return '#';
  const normalized = raw
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
  const first = normalized.charAt(0).toUpperCase();
  return first >= 'A' && first <= 'Z' ? first : '#';
}

export function getContactAvatarInitials(contact: Pick<SyncedContact, 'name' | 'phoneNumber'>): string {
  const name = typeof contact.name === 'string' ? contact.name.trim() : '';
  if (name && containsUnicodeLetter(name)) {
    const parts = name.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return `${parts[0].charAt(0)}${parts[1].charAt(0)}`.toUpperCase();
    }
    return name.slice(0, 2).toUpperCase();
  }
  const digits = normalizeDigitsOnly(contact.phoneNumber);
  return digits ? digits.slice(-2) : '??';
}

export function mergeUniqueByKey<T>(
  existing: readonly T[],
  incoming: readonly T[],
  keyFn: (item: T) => string
): T[] {
  const result: T[] = [];
  const seen = new Map<string, number>();

  for (const item of existing) {
    const key = keyFn(item);
    if (!key) continue;
    if (!seen.has(key)) {
      seen.set(key, result.length);
      result.push(item);
    }
  }

  for (const item of incoming) {
    const key = keyFn(item);
    if (!key) continue;
    const idx = seen.get(key);
    if (idx === undefined) {
      seen.set(key, result.length);
      result.push(item);
    } else {
      result[idx] = item;
    }
  }

  return result;
}

export interface GroupedSection<T> {
  key: string;
  label: string;
  items: T[];
}

export function getMediaKindLabel(kind: string, lang: 'id' | 'en'): string {
  const upper = String(kind ?? '').toUpperCase();
  if (upper === 'IMAGE') return lang === 'id' ? 'Gambar' : 'Images';
  if (upper === 'VIDEO') return lang === 'id' ? 'Video' : 'Videos';
  if (upper === 'AUDIO') return lang === 'id' ? 'Audio' : 'Audio';
  if (upper === 'DOCUMENT') return lang === 'id' ? 'Dokumen' : 'Documents';
  if (upper === 'ALL') return lang === 'id' ? 'Semua' : 'All';
  return lang === 'id' ? 'Lainnya' : 'Other';
}

export function groupMediaByDate(
  items: readonly NormalizedMediaItem[],
  lang: 'id' | 'en',
  nowMs: number = Date.now()
): GroupedSection<NormalizedMediaItem>[] {
  const now = new Date(nowMs);
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfYesterday = startOfToday - 24 * 60 * 60 * 1000;
  const startOfWeek = startOfToday - 6 * 24 * 60 * 60 * 1000;

  const locale = lang === 'id' ? 'id-ID' : 'en-US';
  const buckets = new Map<string, GroupedSection<NormalizedMediaItem>>();

  for (const item of items) {
    const ts = item.capturedAtMs || item.originalTimestampMs || 0;
    let key: string;
    let label: string;
    if (!Number.isFinite(ts) || ts <= 0) {
      key = 'unknown-date';
      label = lang === 'id' ? 'Tanpa Tanggal' : 'Undated';
    } else if (ts >= startOfToday) {
      key = 'today';
      label = lang === 'id' ? 'Hari Ini' : 'Today';
    } else if (ts >= startOfYesterday) {
      key = 'yesterday';
      label = lang === 'id' ? 'Kemarin' : 'Yesterday';
    } else if (ts >= startOfWeek) {
      key = 'this-week';
      label = lang === 'id' ? '7 Hari Terakhir' : 'Last 7 Days';
    } else {
      const d = new Date(ts);
      key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      try {
        label = new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }).format(d);
      } catch {
        label = key;
      }
    }

    const existing = buckets.get(key);
    if (existing) {
      existing.items.push(item);
    } else {
      buckets.set(key, { key, label, items: [item] });
    }
  }

  return Array.from(buckets.values());
}

export function groupMediaByKind(
  items: readonly NormalizedMediaItem[],
  lang: 'id' | 'en'
): GroupedSection<NormalizedMediaItem>[] {
  const buckets = new Map<string, NormalizedMediaItem[]>();
  for (const item of items) {
    const k = item.kind;
    const arr = buckets.get(k);
    if (arr) arr.push(item);
    else buckets.set(k, [item]);
  }
  const sections: GroupedSection<NormalizedMediaItem>[] = [];
  for (const k of KIND_DISPLAY_ORDER) {
    const arr = buckets.get(k);
    if (arr && arr.length > 0) {
      sections.push({ key: k, label: getMediaKindLabel(k, lang), items: arr });
    }
  }
  return sections;
}

export function groupContactsByMode(
  items: readonly SyncedContact[],
  mode: ContactGroupingMode,
  lang: 'id' | 'en'
): GroupedSection<SyncedContact>[] {
  if (items.length === 0) return [];
  if (mode === 'FLAT') {
    return [
      {
        key: 'all',
        label: lang === 'id' ? 'Semua Kontak' : 'All Contacts',
        items: [...items],
      },
    ];
  }
  if (mode === 'SAVED_STATUS') {
    const named: SyncedContact[] = [];
    const unnamed: SyncedContact[] = [];
    for (const c of items) {
      if (isNamedContact(c)) named.push(c);
      else unnamed.push(c);
    }
    const sections: GroupedSection<SyncedContact>[] = [];
    if (named.length > 0) {
      sections.push({
        key: 'NAMED',
        label: lang === 'id' ? 'Tersimpan (Bernama)' : 'Saved (Named)',
        items: named,
      });
    }
    if (unnamed.length > 0) {
      sections.push({
        key: 'UNNAMED',
        label: lang === 'id' ? 'Tanpa Nama (Nomor)' : 'Unnamed (Number Only)',
        items: unnamed,
      });
    }
    return sections;
  }

  const buckets = new Map<string, SyncedContact[]>();
  for (const c of items) {
    const letter = getContactInitialLetter(c);
    const arr = buckets.get(letter);
    if (arr) arr.push(c);
    else buckets.set(letter, [c]);
  }
  return Array.from(buckets.entries())
    .sort(([a], [b]) => {
      if (a === '#') return 1;
      if (b === '#') return -1;
      return a.localeCompare(b);
    })
    .map(([letter, groupItems]) => ({
      key: `letter-${letter}`,
      label: letter,
      items: groupItems,
    }));
}

export function paginateAndFilterContacts(
  rawContacts: readonly unknown[],
  query: PaginatedContactsQuery = {},
  lists?: { blackList?: string[]; whiteList?: string[]; priorityNumbers?: string[] }
): PaginatedContactsResponse {
  const normalized: SyncedContact[] = [];
  const seenJids = new Set<string>();
  for (let i = 0; i < rawContacts.length; i += 1) {
    const clean = normalizeContactRecord(rawContacts[i], i);
    if (clean && !seenJids.has(clean.jid)) {
      seenJids.add(clean.jid);
      normalized.push(clean);
    }
  }

  normalized.sort((a, b) => {
    const cmp = a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
    if (cmp !== 0) return cmp;
    const exact = a.name.localeCompare(b.name);
    if (exact !== 0) return exact;
    return a.jid.localeCompare(b.jid);
  });

  const blackSet = new Set((lists?.blackList ?? []).map(normalizeDigitsOnly).filter(Boolean));
  const whiteSet = new Set((lists?.whiteList ?? []).map(normalizeDigitsOnly).filter(Boolean));
  const prioritySet = new Set(
    (lists?.priorityNumbers ?? []).map(normalizeDigitsOnly).filter(Boolean)
  );

  let namedCount = 0;
  let unnamedCount = 0;
  let priorityCount = 0;
  let whitelistCount = 0;
  let blacklistCount = 0;
  const letterMap = new Map<string, number>();

  for (const c of normalized) {
    if (isNamedContact(c)) namedCount += 1;
    else unnamedCount += 1;
    if (prioritySet.has(c.phoneNumber)) priorityCount += 1;
    if (whiteSet.has(c.phoneNumber)) whitelistCount += 1;
    if (blackSet.has(c.phoneNumber)) blacklistCount += 1;
    const l = getContactInitialLetter(c);
    letterMap.set(l, (letterMap.get(l) ?? 0) + 1);
  }

  const letters: ContactLetterCount[] = Array.from(letterMap.entries())
    .sort(([a], [b]) => {
      if (a === '#') return 1;
      if (b === '#') return -1;
      return a.localeCompare(b);
    })
    .map(([letter, count]) => ({ letter, count }));

  const rawLimit = Number(query.limit);
  const limit = Number.isFinite(rawLimit)
    ? Math.min(100, Math.max(1, Math.floor(rawLimit)))
    : DEFAULT_CONTACTS_PAGE_SIZE;
  const rawOffset = Number(query.offset);
  const offset = Number.isFinite(rawOffset) ? Math.max(0, Math.floor(rawOffset)) : 0;
  const q = String(query.q ?? '').trim().toLowerCase().slice(0, 120);
  const group = (query.group ?? 'ALL') as ContactFilterGroup;
  const letter = String(query.letter ?? '').trim().toUpperCase();

  const filtered = normalized.filter((c) => {
    if (group === 'NAMED' && !isNamedContact(c)) return false;
    if (group === 'UNNAMED' && isNamedContact(c)) return false;
    if (group === 'PRIORITY' && !prioritySet.has(c.phoneNumber)) return false;
    if (group === 'WHITELIST' && !whiteSet.has(c.phoneNumber)) return false;
    if (group === 'BLACKLIST' && !blackSet.has(c.phoneNumber)) return false;
    if (letter && getContactInitialLetter(c) !== letter) return false;
    if (q) {
      const hit =
        c.name.toLowerCase().includes(q) ||
        c.phoneNumber.toLowerCase().includes(q) ||
        c.jid.toLowerCase().includes(q) ||
        (typeof c.notify === 'string' && c.notify.toLowerCase().includes(q));
      if (!hit) return false;
    }
    return true;
  });

  const items = filtered.slice(offset, offset + limit);
  const nextOffset = offset + items.length < filtered.length ? offset + items.length : null;

  return {
    items,
    total: normalized.length,
    filteredTotal: filtered.length,
    limit,
    offset,
    hasMore: nextOffset !== null,
    nextOffset,
    counts: {
      all: normalized.length,
      named: namedCount,
      unnamed: unnamedCount,
      priority: priorityCount,
      whitelist: whitelistCount,
      blacklist: blacklistCount,
    },
    letters,
  };
}

export function paginateAndFilterMedia(
  rawMedia: readonly unknown[],
  query: PaginatedMediaQuery = {}
): PaginatedMediaResponse {
  const normalized: NormalizedMediaItem[] = [];
  const seenIds = new Set<string>();
  for (const raw of rawMedia) {
    const clean = normalizeMediaRecord(raw);
    if (clean && !seenIds.has(clean.id)) {
      seenIds.add(clean.id);
      normalized.push(clean);
    }
  }

  normalized.sort((a, b) => {
    if (b.capturedAtMs !== a.capturedAtMs) return b.capturedAtMs - a.capturedAtMs;
    return a.id.localeCompare(b.id);
  });

  const kindCounts: Record<string, number> = {};
  const sourceCounts: Record<string, number> = {};
  for (const m of normalized) {
    kindCounts[m.kind] = (kindCounts[m.kind] ?? 0) + 1;
    sourceCounts[m.source] = (sourceCounts[m.source] ?? 0) + 1;
  }
  const availableKinds = KIND_DISPLAY_ORDER.filter((k) => (kindCounts[k] ?? 0) > 0);

  const rawLimit = Number(query.limit);
  const limit = Number.isFinite(rawLimit)
    ? Math.min(100, Math.max(1, Math.floor(rawLimit)))
    : DEFAULT_MEDIA_PAGE_SIZE;
  const rawOffset = Number(query.offset);
  const offset = Number.isFinite(rawOffset) ? Math.max(0, Math.floor(rawOffset)) : 0;
  const q = String(query.q ?? '').trim().toLowerCase().slice(0, 120);
  const kind = String(query.kind ?? 'ALL').trim().toUpperCase();
  const source = String(query.source ?? 'ALL').trim().toUpperCase();

  const filtered = normalized.filter((m) => {
    if (kind !== 'ALL' && m.kind !== kind) return false;
    if (source !== 'ALL' && m.source !== source) return false;
    if (q) {
      const hit =
        m.fileName.toLowerCase().includes(q) ||
        m.senderName.toLowerCase().includes(q) ||
        m.senderJid.toLowerCase().includes(q) ||
        m.mimeType.toLowerCase().includes(q) ||
        m.kind.toLowerCase().includes(q) ||
        m.source.toLowerCase().includes(q) ||
        (typeof m.caption === 'string' && m.caption.toLowerCase().includes(q));
      if (!hit) return false;
    }
    return true;
  });

  const items = filtered.slice(offset, offset + limit) as unknown as CapturedStatusMedia[];
  const nextOffset = offset + items.length < filtered.length ? offset + items.length : null;

  return {
    items,
    total: normalized.length,
    filteredTotal: filtered.length,
    limit,
    offset,
    hasMore: nextOffset !== null,
    nextOffset,
    kindCounts,
    availableKinds,
    sourceCounts,
  };
}

export function isAbortError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const name = (err as { name?: unknown }).name;
  return name === 'AbortError';
}

export function formatFriendlyFetchError(err: unknown, lang: 'id' | 'en'): string {
  if (err instanceof Error) {
    const msg = err.message.trim();
    if (/timeout|timed out|waktu habis/i.test(msg)) {
      return lang === 'id'
        ? 'Permintaan ke server melebihi batas waktu. Periksa koneksi lalu coba lagi.'
        : 'Server request timed out. Check connection and retry.';
    }
    if (/failed to fetch|networkerror|load failed/i.test(msg)) {
      return lang === 'id'
        ? 'Tidak dapat terhubung ke runtime bot. Pastikan layanan aktif lalu coba lagi.'
        : 'Unable to reach bot runtime. Ensure the service is running and retry.';
    }
    if (msg) return msg.slice(0, 200);
  }
  return lang === 'id'
    ? 'Gagal memuat data. Silakan coba lagi.'
    : 'Failed to load data. Please try again.';
}

export interface PagedLoaderState<T, M> {
  items: T[];
  meta: M | null;
  loadingInitial: boolean;
  loadingMore: boolean;
  error: string | null;
  hasMore: boolean;
  nextOffset: number | null;
  loadedOffsets: number[];
  requestKey: string;
}

export interface PagedLoaderResult<T, M> {
  items: T[];
  meta: M;
  hasMore: boolean;
  nextOffset: number | null;
}

/**
 * Race-safe paged request coordinator:
 * - Cancels superseded in-flight requests via AbortController
 * - Ignores stale late responses when query/tab switches mid-flight
 * - Prevents duplicate fetches of already-loaded offsets for the same query key
 * - Deduplicates appended items using keyFn
 */
export class PagedLoaderController<T, M> {
  private seq = 0;
  private activeAbort: AbortController | null = null;
  private activeKey = '';
  private inFlightOffsets = new Set<number>();
  private loadedOffsets = new Set<number>();
  private state: PagedLoaderState<T, M>;
  private readonly keyFn: (item: T) => string;
  private readonly onStateChange: (next: PagedLoaderState<T, M>) => void;

  constructor(keyFn: (item: T) => string, onStateChange: (next: PagedLoaderState<T, M>) => void) {
    this.keyFn = keyFn;
    this.onStateChange = onStateChange;
    this.state = {
      items: [],
      meta: null,
      loadingInitial: false,
      loadingMore: false,
      error: null,
      hasMore: false,
      nextOffset: null,
      loadedOffsets: [],
      requestKey: '',
    };
  }

  getState(): PagedLoaderState<T, M> {
    return this.state;
  }

  private emit(patch: Partial<PagedLoaderState<T, M>>): void {
    this.state = { ...this.state, ...patch };
    this.onStateChange(this.state);
  }

  cancel(): void {
    this.seq += 1;
    if (this.activeAbort) {
      const cancelErr = new Error('Permintaan halaman kontak/media dibatalkan oleh pengguna atau perubahan filter.');
      cancelErr.name = 'AbortError';
      this.activeAbort.abort(cancelErr);
      this.activeAbort = null;
    }
    this.inFlightOffsets.clear();
  }

  async loadInitial(
    requestKey: string,
    fetcher: (offset: number, signal: AbortSignal) => Promise<PagedLoaderResult<T, M>>,
    options?: { force?: boolean; timeoutMs?: number; lang?: 'id' | 'en' }
  ): Promise<boolean> {
    if (
      !options?.force &&
      this.activeKey === requestKey &&
      this.loadedOffsets.has(0) &&
      !this.state.error
    ) {
      return false;
    }

    this.cancel();
    const mySeq = this.seq;
    this.activeKey = requestKey;
    this.loadedOffsets.clear();
    this.inFlightOffsets.add(0);

    const controller = new AbortController();
    this.activeAbort = controller;

    let timedOut = false;
    const timeoutMs = options?.timeoutMs ?? REQUEST_TIMEOUT_MS;
    const timer =
      timeoutMs > 0
        ? setTimeout(() => {
            timedOut = true;
            const timeoutErr = new Error(`Permintaan halaman awal melebihi batas waktu (${timeoutMs}ms).`);
            timeoutErr.name = 'TimeoutError';
            controller.abort(timeoutErr);
          }, timeoutMs)
        : null;

    this.emit({
      requestKey,
      loadingInitial: true,
      loadingMore: false,
      error: null,
    });

    try {
      const res = await fetcher(0, controller.signal);
      if (mySeq !== this.seq || this.activeKey !== requestKey) {
        return false;
      }
      const deduped = mergeUniqueByKey([], res.items, this.keyFn);
      this.loadedOffsets.add(0);
      this.inFlightOffsets.delete(0);
      this.emit({
        items: deduped,
        meta: res.meta,
        loadingInitial: false,
        loadingMore: false,
        error: null,
        hasMore: res.hasMore,
        nextOffset: res.nextOffset,
        loadedOffsets: Array.from(this.loadedOffsets),
      });
      return true;
    } catch (err) {
      if (mySeq !== this.seq || this.activeKey !== requestKey) {
        return false;
      }
      this.inFlightOffsets.delete(0);
      if (!timedOut && isAbortError(err)) {
        this.emit({ loadingInitial: false, loadingMore: false });
        return false;
      }
      const friendly = timedOut
        ? formatFriendlyFetchError(new Error('timeout'), options?.lang ?? 'id')
        : formatFriendlyFetchError(err, options?.lang ?? 'id');
      this.emit({
        loadingInitial: false,
        loadingMore: false,
        error: friendly,
      });
      return false;
    } finally {
      if (timer) clearTimeout(timer);
      if (this.activeAbort === controller) {
        this.activeAbort = null;
      }
    }
  }

  async loadNextPage(
    requestKey: string,
    fetcher: (offset: number, signal: AbortSignal) => Promise<PagedLoaderResult<T, M>>,
    options?: { timeoutMs?: number; lang?: 'id' | 'en' }
  ): Promise<boolean> {
    if (this.activeKey !== requestKey) return false;
    if (this.state.loadingInitial || this.state.loadingMore) return false;
    if (!this.state.hasMore || this.state.nextOffset === null) return false;

    const targetOffset = this.state.nextOffset;
    if (this.loadedOffsets.has(targetOffset) || this.inFlightOffsets.has(targetOffset)) {
      return false;
    }

    const mySeq = this.seq;
    this.inFlightOffsets.add(targetOffset);
    const controller = new AbortController();
    this.activeAbort = controller;

    let timedOut = false;
    const timeoutMs = options?.timeoutMs ?? REQUEST_TIMEOUT_MS;
    const timer =
      timeoutMs > 0
        ? setTimeout(() => {
            timedOut = true;
            const timeoutErr = new Error(`Permintaan halaman lanjutan melebihi batas waktu (${timeoutMs}ms).`);
            timeoutErr.name = 'TimeoutError';
            controller.abort(timeoutErr);
          }, timeoutMs)
        : null;

    this.emit({ loadingMore: true, error: null });

    try {
      const res = await fetcher(targetOffset, controller.signal);
      if (mySeq !== this.seq || this.activeKey !== requestKey) {
        return false;
      }
      this.loadedOffsets.add(targetOffset);
      this.inFlightOffsets.delete(targetOffset);
      const merged = mergeUniqueByKey(this.state.items, res.items, this.keyFn);
      this.emit({
        items: merged,
        meta: res.meta,
        loadingMore: false,
        error: null,
        hasMore: res.hasMore,
        nextOffset: res.nextOffset,
        loadedOffsets: Array.from(this.loadedOffsets),
      });
      return true;
    } catch (err) {
      if (mySeq !== this.seq || this.activeKey !== requestKey) {
        return false;
      }
      this.inFlightOffsets.delete(targetOffset);
      if (!timedOut && isAbortError(err)) {
        this.emit({ loadingMore: false });
        return false;
      }
      const friendly = timedOut
        ? formatFriendlyFetchError(new Error('timeout'), options?.lang ?? 'id')
        : formatFriendlyFetchError(err, options?.lang ?? 'id');
      this.emit({
        loadingMore: false,
        error: friendly,
      });
      return false;
    } finally {
      if (timer) clearTimeout(timer);
      if (this.activeAbort === controller) {
        this.activeAbort = null;
      }
    }
  }
}
