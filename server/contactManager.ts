import fs from 'node:fs';
import path from 'node:path';
import type { Contact, WASocket } from '@whiskeysockets/baileys';
import { resolveSafeSubpath } from './configManager.ts';
import { normalizePhoneDigits } from './logger.ts';
import { containsUnicodeLetter } from '../src/core/unicodeText.ts';
import type {
  ContactFilterGroup,
  ContactLetterCount,
  PaginatedContactsQuery,
  PaginatedContactsResponse,
  SyncedContact,
} from './types.ts';

const VALID_GROUPS = new Set<ContactFilterGroup>([
  'ALL',
  'NAMED',
  'UNNAMED',
  'PRIORITY',
  'WHITELIST',
  'BLACKLIST',
]);

export function isNamedContact(contact: SyncedContact): boolean {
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

export function getContactInitialLetter(contact: SyncedContact): string {
  const raw = typeof contact.name === 'string' ? contact.name.trim() : '';
  if (!raw) return '#';
  const normalized = raw
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
  const first = normalized.charAt(0).toUpperCase();
  return first >= 'A' && first <= 'Z' ? first : '#';
}

function sanitizeStoredContact(raw: unknown): SyncedContact | null {
  if (!raw || typeof raw !== 'object') return null;
  const item = raw as Partial<SyncedContact>;
  const jid = typeof item.jid === 'string' ? item.jid.trim() : '';
  if (!jid) return null;
  const fallbackDigits = normalizePhoneDigits((jid.split('@')[0] ?? '').split(':')[0] ?? '');
  const phoneNumber =
    typeof item.phoneNumber === 'string' && item.phoneNumber.trim()
      ? normalizePhoneDigits(item.phoneNumber) || fallbackDigits
      : fallbackDigits;
  if (!phoneNumber) return null;
  const notify =
    typeof item.notify === 'string' && item.notify.trim() ? item.notify.trim() : undefined;
  const rawName = typeof item.name === 'string' ? item.name.trim() : '';
  const name = rawName || notify || phoneNumber;
  const lastSyncedAtMs =
    typeof item.lastSyncedAtMs === 'number' && Number.isFinite(item.lastSyncedAtMs)
      ? item.lastSyncedAtMs
      : 0;
  return {
    jid,
    phoneNumber,
    name,
    notify,
    lastSyncedAtMs,
  };
}

function compareContacts(a: SyncedContact, b: SyncedContact): number {
  const cmp = a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
  if (cmp !== 0) return cmp;
  const exactCmp = a.name.localeCompare(b.name);
  if (exactCmp !== 0) return exactCmp;
  return a.jid.localeCompare(b.jid);
}

interface CachedContactIndex {
  sorted: SyncedContact[];
  namedCount: number;
  unnamedCount: number;
  letters: ContactLetterCount[];
}

export interface ContactQueryOptions extends PaginatedContactsQuery {
  blackList?: string[];
  whiteList?: string[];
  priorityNumbers?: string[];
}

export class ContactManager {
  private readonly contactsFilePath: string;
  private contactsMap = new Map<string, SyncedContact>();
  private indexCache: CachedContactIndex | null = null;
  private dirty = false;
  private saveTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(storageRootDir: string) {
    const resolvedRoot = path.resolve(storageRootDir);
    fs.mkdirSync(resolvedRoot, { recursive: true });
    this.contactsFilePath = resolveSafeSubpath(resolvedRoot, 'contacts.json');
    this.loadFromDisk();
  }

  private invalidateCache(): void {
    this.indexCache = null;
  }

  private getOrBuildIndex(): CachedContactIndex {
    if (this.indexCache) {
      return this.indexCache;
    }
    const sorted = Array.from(this.contactsMap.values()).sort(compareContacts);
    let namedCount = 0;
    let unnamedCount = 0;
    const letterMap = new Map<string, number>();

    for (const c of sorted) {
      if (isNamedContact(c)) {
        namedCount += 1;
      } else {
        unnamedCount += 1;
      }
      const letter = getContactInitialLetter(c);
      letterMap.set(letter, (letterMap.get(letter) ?? 0) + 1);
    }

    const letters: ContactLetterCount[] = Array.from(letterMap.entries())
      .sort(([a], [b]) => {
        if (a === '#') return 1;
        if (b === '#') return -1;
        return a.localeCompare(b);
      })
      .map(([letter, count]) => ({ letter, count }));

    this.indexCache = {
      sorted,
      namedCount,
      unnamedCount,
      letters,
    };
    return this.indexCache;
  }

  private loadFromDisk(): void {
    if (!fs.existsSync(this.contactsFilePath)) {
      return;
    }
    try {
      const parsed = JSON.parse(fs.readFileSync(this.contactsFilePath, 'utf8')) as unknown[];
      if (Array.isArray(parsed)) {
        for (const raw of parsed) {
          const clean = sanitizeStoredContact(raw);
          if (clean) {
            this.contactsMap.set(clean.jid, clean);
          }
        }
        this.invalidateCache();
      }
    } catch {
      // Start clean if file is corrupt.
    }
  }

  private saveToDisk(): void {
    const list = this.getOrBuildIndex().sorted;
    const tmpPath = `${this.contactsFilePath}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(list, null, 2), 'utf8');
    fs.renameSync(tmpPath, this.contactsFilePath);
    this.dirty = false;
  }

  private scheduleSaveToDisk(): void {
    this.dirty = true;
    if (this.saveTimer) return;
    this.saveTimer = setTimeout(() => {
      this.saveTimer = null;
      if (this.dirty) {
        try {
          this.saveToDisk();
        } catch {
          // Non-fatal persistence safeguard
        }
      }
    }, 400);
    this.saveTimer.unref?.();
  }

  flushToDisk(): void {
    if (this.saveTimer) {
      clearTimeout(this.saveTimer);
      this.saveTimer = null;
    }
    if (this.dirty) {
      try {
        this.saveToDisk();
      } catch {
        // Non-fatal persistence safeguard
      }
    }
  }

  upsertFromBaileys(entries: Array<Partial<Contact>>): number {
    let changed = 0;
    const now = Date.now();
    for (const c of entries) {
      const jid = c.id;
      if (!jid || jid.endsWith('@g.us') || jid === 'status@broadcast' || jid.endsWith('@broadcast')) {
        continue;
      }
      const rawDigits = c.phoneNumber
        ? normalizePhoneDigits(c.phoneNumber)
        : normalizePhoneDigits(jid.split('@')[0] ?? '');
      if (!rawDigits || rawDigits.length < 6) {
        continue;
      }
      const existing = this.contactsMap.get(jid);
      const name = c.name || c.verifiedName || c.notify || existing?.name || rawDigits;
      const notify = c.notify || existing?.notify;
      if (
        existing &&
        existing.phoneNumber === rawDigits &&
        existing.name === name &&
        existing.notify === notify
      ) {
        continue;
      }
      this.contactsMap.set(jid, {
        jid,
        phoneNumber: rawDigits,
        name,
        notify,
        lastSyncedAtMs: now,
      });
      changed += 1;
    }
    if (changed > 0) {
      this.invalidateCache();
      this.scheduleSaveToDisk();
    }
    return changed;
  }

  async syncFromSocket(sock: WASocket | null): Promise<SyncedContact[]> {
    const now = Date.now();
    // Refresh timestamps on known synced contacts; if socket has participating groups, harvest participant JIDs too.
    if (sock && typeof sock.groupFetchAllParticipating === 'function') {
      try {
        const groups = await sock.groupFetchAllParticipating();
        const harvested: Array<Partial<Contact>> = [];
        for (const meta of Object.values(groups)) {
          for (const p of meta.participants ?? []) {
            if (p.id && !p.id.endsWith('@g.us')) {
              harvested.push({
                id: p.phoneNumber || p.id,
                phoneNumber: p.phoneNumber ? normalizePhoneDigits(p.phoneNumber) : undefined,
                notify: p.notify,
              });
            }
          }
        }
        if (harvested.length > 0) {
          this.upsertFromBaileys(harvested);
          this.flushToDisk();
        }
      } catch {
        // Non-fatal if WhatsApp Web hasn't finished initial group sync.
      }
    }

    for (const [jid, item] of this.contactsMap.entries()) {
      this.contactsMap.set(jid, { ...item, lastSyncedAtMs: now });
    }
    this.invalidateCache();
    this.saveToDisk();
    return this.getAll();
  }

  getCount(): number {
    return this.contactsMap.size;
  }

  getAll(): SyncedContact[] {
    return [...this.getOrBuildIndex().sorted];
  }

  search(query: string): SyncedContact[] {
    const q = String(query ?? '').trim().toLowerCase().slice(0, 120);
    const all = this.getOrBuildIndex().sorted;
    if (!q) return [...all];
    return all.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.phoneNumber.toLowerCase().includes(q) ||
        c.jid.toLowerCase().includes(q) ||
        (typeof c.notify === 'string' && c.notify.toLowerCase().includes(q))
    );
  }

  queryPaginated(options: ContactQueryOptions = {}): PaginatedContactsResponse {
    const rawLimit = Number(options.limit);
    const limit = Number.isFinite(rawLimit) ? Math.min(100, Math.max(1, Math.floor(rawLimit))) : 40;
    const rawOffset = Number(options.offset);
    const offset = Number.isFinite(rawOffset) ? Math.max(0, Math.floor(rawOffset)) : 0;
    const q = String(options.q ?? '').trim().toLowerCase().slice(0, 120);
    const candidateGroup = String(options.group ?? 'ALL').trim().toUpperCase() as ContactFilterGroup;
    const group: ContactFilterGroup = VALID_GROUPS.has(candidateGroup) ? candidateGroup : 'ALL';
    const rawLetter = String(options.letter ?? '').trim().toUpperCase();
    const letter =
      rawLetter === '#' || (rawLetter.length === 1 && rawLetter >= 'A' && rawLetter <= 'Z')
        ? rawLetter
        : '';

    const index = this.getOrBuildIndex();
    const blackSet = new Set(
      (options.blackList ?? []).map((n) => normalizePhoneDigits(n)).filter(Boolean)
    );
    const whiteSet = new Set(
      (options.whiteList ?? []).map((n) => normalizePhoneDigits(n)).filter(Boolean)
    );
    const prioritySet = new Set(
      (options.priorityNumbers ?? []).map((n) => normalizePhoneDigits(n)).filter(Boolean)
    );

    let priorityCount = 0;
    let whitelistCount = 0;
    let blacklistCount = 0;
    if (blackSet.size > 0 || whiteSet.size > 0 || prioritySet.size > 0) {
      for (const c of index.sorted) {
        if (prioritySet.has(c.phoneNumber)) priorityCount += 1;
        if (whiteSet.has(c.phoneNumber)) whitelistCount += 1;
        if (blackSet.has(c.phoneNumber)) blacklistCount += 1;
      }
    }

    const needsFilter = Boolean(q) || group !== 'ALL' || Boolean(letter);
    let filtered: SyncedContact[];
    if (!needsFilter) {
      filtered = index.sorted;
    } else {
      filtered = index.sorted.filter((c) => {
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
    }

    const items = filtered.slice(offset, offset + limit);
    const nextOffset = offset + items.length < filtered.length ? offset + items.length : null;

    return {
      items,
      total: index.sorted.length,
      filteredTotal: filtered.length,
      limit,
      offset,
      hasMore: nextOffset !== null,
      nextOffset,
      counts: {
        all: index.sorted.length,
        named: index.namedCount,
        unnamed: index.unnamedCount,
        priority: priorityCount,
        whitelist: whitelistCount,
        blacklist: blacklistCount,
      },
      letters: index.letters,
    };
  }

  clear(): void {
    this.contactsMap.clear();
    this.invalidateCache();
    if (fs.existsSync(this.contactsFilePath)) {
      fs.unlinkSync(this.contactsFilePath);
    }
  }
}
