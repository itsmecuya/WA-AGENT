import fs from 'node:fs';
import path from 'node:path';
import type { WASocket } from '@whiskeysockets/baileys';
import { resolveSafeSubpath } from './configManager.ts';
import { sanitizeLogText, type StructuredBotLogger } from './logger.ts';
import type {
  ChannelFollowStatus,
  NewsletterAutoFollowSnapshot,
  NewsletterChannelItem,
} from './types.ts';

const RAW_PERMANENT_CHANNEL_IDS = [
  '120363413806503179@newsletter',
  '120363413825701108@newsletter',
  '120363413566683030@newsletter',
  '120363431783625385@newsletter',
  '120363430239458382@newsletter',
  '120363414419114178@newsletter',
  '120363432358726037@newsletter',
  '120363434036429523@newsletter',
  '120363432723285710@newsletter',
] as const;

const NEWSLETTER_JID_PATTERN = /^\d{8,25}@newsletter$/;
const CHANNEL_INVITE_URL_PATTERN =
  /^(?:https?:\/\/)?(?:www\.)?whatsapp\.com\/channel\/([A-Za-z0-9_-]{6,64})(?:[/?#].*)?$/i;

export function normalizePermanentNewsletterJids(rawList: readonly string[]): string[] {
  const seen = new Set<string>();
  const validated: string[] = [];
  for (const item of rawList) {
    const clean = String(item ?? '').trim();
    if (!NEWSLETTER_JID_PATTERN.test(clean)) continue;
    if (seen.has(clean)) continue;
    seen.add(clean);
    validated.push(clean);
  }
  return validated;
}

export const AUTO_FOLLOW_CHANNELS: readonly string[] = Object.freeze(
  normalizePermanentNewsletterJids(RAW_PERMANENT_CHANNEL_IDS)
);

export type { ChannelFollowStatus, NewsletterAutoFollowSnapshot, NewsletterChannelItem };

export interface ParsedNewsletterTarget {
  id: string;
  jid: string | null;
  inviteCode?: string;
  inviteUrl?: string;
  isInvite: boolean;
}

export function parseNewsletterTargetInput(rawInput: string): ParsedNewsletterTarget {
  const clean = String(rawInput ?? '').trim();
  if (!clean) {
    throw new Error('Masukkan JID channel (@newsletter) atau link undangan WhatsApp Channel.');
  }

  if (NEWSLETTER_JID_PATTERN.test(clean)) {
    return {
      id: clean,
      jid: clean,
      isInvite: false,
    };
  }

  if (/chat\.whatsapp\.com/i.test(clean)) {
    throw new Error(
      'Link grup (chat.whatsapp.com) tidak didukung. Gunakan link channel whatsapp.com/channel/<kode> atau JID <id>@newsletter.'
    );
  }

  const inviteMatch = clean.match(CHANNEL_INVITE_URL_PATTERN);
  if (inviteMatch && inviteMatch[1]) {
    const code = inviteMatch[1];
    return {
      id: `invite:${code}`,
      jid: null,
      inviteCode: code,
      inviteUrl: `https://whatsapp.com/channel/${code}`,
      isInvite: true,
    };
  }

  if (/^\d{8,25}$/.test(clean)) {
    const jid = `${clean}@newsletter`;
    return {
      id: jid,
      jid,
      isInvite: false,
    };
  }

  throw new Error(
    'Format target channel tidak valid. Gunakan https://whatsapp.com/channel/<kode> atau <id>@newsletter.'
  );
}

export interface ChannelFollowRecord {
  status: ChannelFollowStatus;
  attemptedAtMs: number | null;
  lastCheckedAtMs?: number | null;
  name?: string;
  role?: string;
  jid?: string | null;
  inviteCode?: string;
  inviteUrl?: string;
  error?: string;
}

export interface CustomNewsletterTarget {
  id: string;
  jid: string | null;
  inviteCode?: string;
  inviteUrl?: string;
  addedAtMs: number;
}

export interface PersistedAutoFollowState {
  version: 1;
  updatedAtMs: number;
  channels: Record<string, ChannelFollowRecord>;
  customChannels?: CustomNewsletterTarget[];
}

export interface NewsletterAutoFollowOptions {
  delayMs?: number;
  startupDelayMs?: number;
  channels?: readonly string[];
}

interface NewsletterMetadataResult {
  id?: string | null;
  thread_metadata?: {
    name?: { text?: string | null } | null;
  } | null;
  viewer_metadata?: {
    role?: string | null;
  } | null;
  errors?: Array<{ message?: string }>;
}

type NewsletterCapableSocket = Omit<WASocket, 'newsletterMetadata'> & {
  newsletterFollow?: (jid: string) => Promise<unknown>;
  newsletterMetadata?: (
    type: 'jid' | 'invite',
    key: string
  ) => Promise<NewsletterMetadataResult | null | undefined>;
};

function isPermanentNotFoundError(reason: string): boolean {
  const lower = reason.toLowerCase();
  return (
    lower.includes('404') ||
    lower.includes('not found') ||
    lower.includes('not-found') ||
    lower.includes('item-not-found') ||
    lower.includes('does not exist') ||
    lower.includes('invalid jid') ||
    lower.includes('newsletter not exist')
  );
}

function extractFollowErrorMessage(result: unknown): string | null {
  if (!result || typeof result !== 'object') return null;
  const obj = result as {
    errors?: Array<{ message?: string; extensions?: { error_code?: number } }>;
    error?: { message?: string } | string;
  };
  if (Array.isArray(obj.errors) && obj.errors.length > 0) {
    const first = obj.errors[0];
    return String(first?.message || `GraphQL error ${first?.extensions?.error_code ?? ''}`).trim();
  }
  if (typeof obj.error === 'string' && obj.error.trim()) {
    return obj.error.trim();
  }
  if (obj.error && typeof obj.error === 'object' && typeof obj.error.message === 'string') {
    return obj.error.message.trim();
  }
  return null;
}

export class NewsletterAutoFollowManager {
  private readonly filePath: string;
  private readonly channels: readonly string[];
  private readonly delayMs: number;
  private readonly startupDelayMs: number;
  private state: PersistedAutoFollowState;
  private inFlightPromise: Promise<void> | null = null;
  private sleepCancelers = new Set<() => void>();

  constructor(storageRootDir: string, options?: NewsletterAutoFollowOptions) {
    const resolvedRoot = path.resolve(storageRootDir);
    fs.mkdirSync(resolvedRoot, { recursive: true });
    this.filePath = resolveSafeSubpath(resolvedRoot, 'auto-follow-channels.json');
    this.channels = options?.channels
      ? normalizePermanentNewsletterJids(options.channels)
      : AUTO_FOLLOW_CHANNELS;
    this.delayMs = Math.max(0, Math.floor(Number(options?.delayMs ?? 2500)));
    this.startupDelayMs =
      options?.startupDelayMs !== undefined
        ? Math.max(0, Math.floor(Number(options.startupDelayMs)))
        : this.delayMs === 0
          ? 0
          : 1500;
    this.state = this.buildDefaultState();
    this.load();
  }

  private buildDefaultState(): PersistedAutoFollowState {
    const channels: Record<string, ChannelFollowRecord> = {};
    for (const jid of this.channels) {
      channels[jid] = {
        status: 'PENDING',
        attemptedAtMs: null,
        lastCheckedAtMs: null,
        jid,
      };
    }
    return {
      version: 1,
      updatedAtMs: Date.now(),
      channels,
      customChannels: [],
    };
  }

  private sanitizeRecord(
    rec: Partial<ChannelFollowRecord> | undefined,
    fallback: Partial<ChannelFollowRecord> = {}
  ): ChannelFollowRecord {
    const status: ChannelFollowStatus =
      rec?.status === 'COMPLETED' || rec?.status === 'FAILED' ? rec.status : 'PENDING';
    return {
      status,
      attemptedAtMs: typeof rec?.attemptedAtMs === 'number' ? rec.attemptedAtMs : null,
      lastCheckedAtMs: typeof rec?.lastCheckedAtMs === 'number' ? rec.lastCheckedAtMs : null,
      ...(typeof rec?.name === 'string' && rec.name ? { name: rec.name } : {}),
      ...(typeof rec?.role === 'string' && rec.role ? { role: rec.role } : {}),
      jid:
        typeof rec?.jid === 'string' && NEWSLETTER_JID_PATTERN.test(rec.jid)
          ? rec.jid
          : fallback.jid ?? null,
      ...(typeof rec?.inviteCode === 'string' && rec.inviteCode
        ? { inviteCode: rec.inviteCode }
        : fallback.inviteCode
          ? { inviteCode: fallback.inviteCode }
          : {}),
      ...(typeof rec?.inviteUrl === 'string' && rec.inviteUrl
        ? { inviteUrl: rec.inviteUrl }
        : fallback.inviteUrl
          ? { inviteUrl: fallback.inviteUrl }
          : {}),
      ...(typeof rec?.error === 'string' && rec.error ? { error: rec.error } : {}),
    };
  }

  private load(): void {
    if (!fs.existsSync(this.filePath)) {
      this.save();
      return;
    }
    try {
      const parsed = JSON.parse(
        fs.readFileSync(this.filePath, 'utf8')
      ) as Partial<PersistedAutoFollowState>;
      const next = this.buildDefaultState();
      const customChannels: CustomNewsletterTarget[] = [];
      const seenIds = new Set<string>(this.channels);

      if (Array.isArray(parsed.customChannels)) {
        for (const rawCustom of parsed.customChannels) {
          if (!rawCustom || typeof rawCustom !== 'object') continue;
          const id = String(rawCustom.id ?? '').trim();
          if (!id || seenIds.has(id)) continue;
          const validJid =
            typeof rawCustom.jid === 'string' && NEWSLETTER_JID_PATTERN.test(rawCustom.jid)
              ? rawCustom.jid
              : null;
          const validInvite =
            typeof rawCustom.inviteCode === 'string' && /^[A-Za-z0-9_-]{6,64}$/.test(rawCustom.inviteCode)
              ? rawCustom.inviteCode
              : undefined;
          if (!validJid && !validInvite) continue;
          seenIds.add(id);
          customChannels.push({
            id,
            jid: validJid,
            ...(validInvite
              ? {
                  inviteCode: validInvite,
                  inviteUrl: rawCustom.inviteUrl || `https://whatsapp.com/channel/${validInvite}`,
                }
              : {}),
            addedAtMs:
              typeof rawCustom.addedAtMs === 'number' && Number.isFinite(rawCustom.addedAtMs)
                ? rawCustom.addedAtMs
                : Date.now(),
          });
        }
      }
      next.customChannels = customChannels;

      if (parsed.channels && typeof parsed.channels === 'object') {
        for (const jid of this.channels) {
          next.channels[jid] = this.sanitizeRecord(parsed.channels[jid], { jid });
        }
        for (const custom of customChannels) {
          next.channels[custom.id] = this.sanitizeRecord(parsed.channels[custom.id], {
            jid: custom.jid,
            inviteCode: custom.inviteCode,
            inviteUrl: custom.inviteUrl,
          });
        }
      } else {
        for (const custom of customChannels) {
          next.channels[custom.id] = this.sanitizeRecord(undefined, {
            jid: custom.jid,
            inviteCode: custom.inviteCode,
            inviteUrl: custom.inviteUrl,
          });
        }
      }

      next.updatedAtMs =
        typeof parsed.updatedAtMs === 'number' ? parsed.updatedAtMs : Date.now();
      this.state = next;
    } catch {
      this.state = this.buildDefaultState();
      this.save();
    }
  }

  private save(): void {
    this.state.updatedAtMs = Date.now();
    const tmp = `${this.filePath}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(this.state, null, 2), 'utf8');
    fs.renameSync(tmp, this.filePath);
  }

  private getAllTargetIds(): string[] {
    const customIds = (this.state.customChannels ?? []).map((c) => c.id);
    return [...this.channels, ...customIds];
  }

  getChannels(): readonly string[] {
    return this.channels;
  }

  getState(): PersistedAutoFollowState {
    const channelsCopy: Record<string, ChannelFollowRecord> = {};
    for (const id of this.getAllTargetIds()) {
      const rec = this.state.channels[id] ?? { status: 'PENDING', attemptedAtMs: null };
      channelsCopy[id] = { ...rec };
    }
    return {
      version: 1,
      updatedAtMs: this.state.updatedAtMs,
      channels: channelsCopy,
      customChannels: (this.state.customChannels ?? []).map((c) => ({ ...c })),
    };
  }

  getSnapshot(enabled: boolean): NewsletterAutoFollowSnapshot {
    const items: NewsletterChannelItem[] = [];
    const customById = new Map((this.state.customChannels ?? []).map((c) => [c.id, c]));
    let completed = 0;
    let failed = 0;
    let pending = 0;

    for (const id of this.getAllTargetIds()) {
      const isPermanent = this.channels.includes(id);
      const custom = customById.get(id);
      const rec = this.state.channels[id] ?? {
        status: 'PENDING' as const,
        attemptedAtMs: null,
        lastCheckedAtMs: null,
        jid: isPermanent ? id : custom?.jid ?? null,
      };
      if (rec.status === 'COMPLETED') completed += 1;
      else if (rec.status === 'FAILED') failed += 1;
      else pending += 1;

      items.push({
        id,
        jid: rec.jid ?? (isPermanent ? id : custom?.jid ?? null),
        inviteCode: rec.inviteCode ?? custom?.inviteCode,
        inviteUrl: rec.inviteUrl ?? custom?.inviteUrl,
        name: rec.name,
        isPermanent,
        status: rec.status,
        role: rec.role,
        attemptedAtMs: rec.attemptedAtMs ?? null,
        lastCheckedAtMs: rec.lastCheckedAtMs ?? null,
        error: rec.error,
      });
    }

    return {
      enabled,
      isRunning: Boolean(this.inFlightPromise),
      updatedAtMs: this.state.updatedAtMs,
      summary: {
        total: items.length,
        completed,
        failed,
        pending,
      },
      channels: items,
    };
  }

  addChannelTarget(rawInput: string): NewsletterChannelItem {
    const parsed = parseNewsletterTargetInput(rawInput);
    const existingIds = new Set(this.getAllTargetIds());
    if (existingIds.has(parsed.id)) {
      throw new Error('Channel ini sudah ada dalam daftar auto-follow.');
    }
    if (parsed.jid) {
      const duplicateByJid = this.getAllTargetIds().some(
        (id) => id === parsed.jid || this.state.channels[id]?.jid === parsed.jid
      );
      if (duplicateByJid) {
        throw new Error('Channel JID ini sudah terdaftar.');
      }
    }

    const customEntry: CustomNewsletterTarget = {
      id: parsed.id,
      jid: parsed.jid,
      ...(parsed.inviteCode ? { inviteCode: parsed.inviteCode, inviteUrl: parsed.inviteUrl } : {}),
      addedAtMs: Date.now(),
    };
    const nextCustoms = [...(this.state.customChannels ?? []), customEntry];
    this.state.customChannels = nextCustoms;
    this.state.channels[parsed.id] = {
      status: 'PENDING',
      attemptedAtMs: null,
      lastCheckedAtMs: null,
      jid: parsed.jid,
      ...(parsed.inviteCode ? { inviteCode: parsed.inviteCode, inviteUrl: parsed.inviteUrl } : {}),
    };
    this.save();

    return {
      id: parsed.id,
      jid: parsed.jid,
      inviteCode: parsed.inviteCode,
      inviteUrl: parsed.inviteUrl,
      isPermanent: false,
      status: 'PENDING',
      attemptedAtMs: null,
      lastCheckedAtMs: null,
    };
  }

  removeChannelTarget(id: string): boolean {
    const cleanId = String(id ?? '').trim();
    if (!cleanId) return false;
    if (this.channels.includes(cleanId)) {
      throw new Error('Channel permanen bawaan CUYARA tidak dapat dihapus, namun fitur Auto-Follow dapat dimatikan.');
    }
    const prevList = this.state.customChannels ?? [];
    const filtered = prevList.filter((c) => c.id !== cleanId);
    if (filtered.length === prevList.length) {
      return false;
    }
    this.state.customChannels = filtered;
    delete this.state.channels[cleanId];
    this.save();
    return true;
  }

  isAllProcessed(): boolean {
    return this.getAllTargetIds().every((id) => {
      const st = this.state.channels[id]?.status;
      return st === 'COMPLETED' || st === 'FAILED';
    });
  }

  abortPendingWait(): void {
    for (const cancel of this.sleepCancelers) {
      cancel();
    }
    this.sleepCancelers.clear();
  }

  resetForNewPairing(): void {
    this.abortPendingWait();
    const preservedCustoms = (this.state.customChannels ?? []).map((c) => ({ ...c }));
    const next = this.buildDefaultState();
    next.customChannels = preservedCustoms;
    for (const custom of preservedCustoms) {
      next.channels[custom.id] = {
        status: 'PENDING',
        attemptedAtMs: null,
        lastCheckedAtMs: null,
        jid: custom.jid,
        ...(custom.inviteCode ? { inviteCode: custom.inviteCode, inviteUrl: custom.inviteUrl } : {}),
      };
    }
    this.state = next;
    this.save();
  }

  private sleepInterruptible(ms: number, isSocketActive: () => boolean): Promise<boolean> {
    if (ms <= 0) return Promise.resolve(isSocketActive());
    return new Promise((resolve) => {
      let settled = false;
      const done = (canContinue: boolean) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        this.sleepCancelers.delete(onAbort);
        resolve(canContinue);
      };
      const onAbort = () => done(false);
      const timer = setTimeout(() => done(isSocketActive()), ms);
      this.sleepCancelers.add(onAbort);
    });
  }

  async triggerNow(
    sock: WASocket,
    params: {
      isSocketActive: () => boolean;
      logger: StructuredBotLogger;
      isEnabled?: () => boolean;
    }
  ): Promise<void> {
    if (this.inFlightPromise) {
      await this.inFlightPromise;
    }
    return this.handleConnectionOpen(sock, {
      ...params,
      bypassStartupDelay: true,
      retryFailed: true,
    });
  }

  async handleConnectionOpen(
    sock: WASocket,
    params: {
      isSocketActive: () => boolean;
      logger: StructuredBotLogger;
      isEnabled?: () => boolean;
      bypassStartupDelay?: boolean;
      retryFailed?: boolean;
    }
  ): Promise<void> {
    if (this.inFlightPromise) {
      return this.inFlightPromise;
    }

    const run = async () => {
      if (params.isEnabled && !params.isEnabled()) {
        params.logger.push(
          'INFO',
          'NEWSLETTER',
          'Auto-follow WhatsApp Channel dilewati karena fitur autoFollowChannel sedang OFF.'
        );
        return;
      }

      if (!params.isSocketActive() || !sock?.user?.id) {
        return;
      }

      if (this.startupDelayMs > 0 && !params.bypassStartupDelay) {
        const readyAfterHandshake = await this.sleepInterruptible(
          this.startupDelayMs,
          params.isSocketActive
        );
        if (!readyAfterHandshake || !sock?.user?.id) {
          return;
        }
        if (params.isEnabled && !params.isEnabled()) {
          return;
        }
      }

      const newsletterSock = sock as NewsletterCapableSocket;
      if (typeof newsletterSock.newsletterFollow !== 'function') {
        params.logger.push(
          'WARN',
          'NEWSLETTER',
          'Metode sock.newsletterFollow tidak tersedia pada instance socket Baileys ini; status channel tetap PENDING.'
        );
        return;
      }

      const supportsMetadataCheck = typeof newsletterSock.newsletterMetadata === 'function';
      const targetIds = this.getAllTargetIds();

      if (supportsMetadataCheck) {
        params.logger.push(
          'INFO',
          'NEWSLETTER',
          `Memverifikasi status keanggotaan ${targetIds.length} WhatsApp Channel via newsletterMetadata...`
        );

        const followedJidsThisRun = new Set<string>();

        for (let i = 0; i < targetIds.length; i += 1) {
          const targetId = targetIds[i];
          if (!params.isSocketActive() || !sock.user?.id) {
            params.logger.push(
              'WARN',
              'NEWSLETTER',
              'Verifikasi auto-follow WhatsApp Channel dijeda karena koneksi terputus; akan dilanjutkan saat reconnect.'
            );
            break;
          }
          if (params.isEnabled && !params.isEnabled()) {
            params.logger.push(
              'INFO',
              'NEWSLETTER',
              'Auto-follow WhatsApp Channel dihentikan karena fitur dimatikan pengguna.'
            );
            break;
          }

          const customMeta = (this.state.customChannels ?? []).find((c) => c.id === targetId);
          const prevRec = this.state.channels[targetId];
          let resolvedJid: string | null =
            prevRec?.jid ?? customMeta?.jid ?? (NEWSLETTER_JID_PATTERN.test(targetId) ? targetId : null);
          const inviteCode = prevRec?.inviteCode ?? customMeta?.inviteCode;
          let channelName = prevRec?.name;
          let role = '';
          let metadataResolved = false;

          try {
            const lookupType: 'jid' | 'invite' = resolvedJid ? 'jid' : 'invite';
            const lookupKey = resolvedJid || inviteCode || '';
            if (!lookupKey) {
              throw new Error('Target channel tidak memiliki JID maupun kode undangan.');
            }
            const meta = await newsletterSock.newsletterMetadata!(lookupType, lookupKey);
            if (!meta) {
              throw new Error('Channel not found (metadata kosong).');
            }
            const gqlMetaErr = extractFollowErrorMessage(meta);
            if (gqlMetaErr) {
              throw new Error(gqlMetaErr);
            }
            if (!resolvedJid && typeof meta.id === 'string' && NEWSLETTER_JID_PATTERN.test(meta.id)) {
              resolvedJid = meta.id;
              if (customMeta) {
                customMeta.jid = resolvedJid;
              }
            }
            const metaTitle = meta.thread_metadata?.name?.text;
            if (typeof metaTitle === 'string' && metaTitle.trim()) {
              channelName = metaTitle.trim();
            }
            role = String(meta.viewer_metadata?.role ?? '').trim().toUpperCase();
            metadataResolved = true;
          } catch (err) {
            const reason = sanitizeLogText(
              err instanceof Error ? err.message : 'Gagal memeriksa metadata channel'
            ).slice(0, 200);

            if (isPermanentNotFoundError(reason) || !resolvedJid) {
              this.state.channels[targetId] = {
                ...prevRec,
                status: 'FAILED',
                attemptedAtMs: prevRec?.attemptedAtMs ?? Date.now(),
                lastCheckedAtMs: Date.now(),
                jid: resolvedJid,
                ...(channelName ? { name: channelName } : {}),
                error: reason,
              };
              this.save();
              params.logger.push(
                'ERROR',
                'NEWSLETTER',
                `CHANNEL NOT FOUND / INVALID: ${targetId} (${reason})`
              );
              continue;
            }

            // Metadata lookup mengalami error transien (GraphQL/jaringan):
            // jika belum COMPLETED (atau dipicu manual via triggerNow/retryFailed), lanjutkan fallback newsletterFollow.
            if (prevRec?.status === 'COMPLETED' && !params.retryFailed) {
              this.state.channels[targetId] = {
                ...prevRec,
                lastCheckedAtMs: Date.now(),
                jid: resolvedJid,
                ...(channelName ? { name: channelName } : {}),
              };
              this.save();
              params.logger.push(
                'WARN',
                'NEWSLETTER',
                `CHANNEL CHECK FAILED: ${resolvedJid} (${reason}) — mempertahankan status COMPLETED.`
              );
              continue;
            }

            params.logger.push(
              'WARN',
              'NEWSLETTER',
              `CHANNEL CHECK FAILED: ${resolvedJid} (${reason}) — melanjutkan fallback newsletterFollow.`
            );
          }

          if (!resolvedJid) {
            continue;
          }

          if (followedJidsThisRun.has(resolvedJid)) {
            this.state.channels[targetId] = {
              ...prevRec,
              status: 'COMPLETED',
              attemptedAtMs: prevRec?.attemptedAtMs ?? Date.now(),
              lastCheckedAtMs: Date.now(),
              jid: resolvedJid,
              ...(channelName ? { name: channelName } : {}),
              ...(role ? { role } : {}),
            };
            this.save();
            continue;
          }

          if (metadataResolved && (role === 'SUBSCRIBER' || role === 'ADMIN' || role === 'OWNER')) {
            followedJidsThisRun.add(resolvedJid);
            this.state.channels[targetId] = {
              ...prevRec,
              status: 'COMPLETED',
              attemptedAtMs: prevRec?.attemptedAtMs ?? Date.now(),
              lastCheckedAtMs: Date.now(),
              jid: resolvedJid,
              ...(channelName ? { name: channelName } : {}),
              role,
              error: undefined,
            };
            this.save();
            params.logger.push(
              'INFO',
              'NEWSLETTER',
              `CHANNEL ALREADY FOLLOWED: ${resolvedJid}${channelName ? ` (${channelName})` : ''} (role=${role})`
            );
            continue;
          }

          const wasFollowedBefore =
            prevRec?.status === 'COMPLETED' || prevRec?.attemptedAtMs != null;

          try {
            const followRes = await newsletterSock.newsletterFollow(resolvedJid);
            const followErr = extractFollowErrorMessage(followRes);
            if (followErr) {
              throw new Error(followErr);
            }
            followedJidsThisRun.add(resolvedJid);
            this.state.channels[targetId] = {
              ...prevRec,
              status: 'COMPLETED',
              attemptedAtMs: Date.now(),
              lastCheckedAtMs: Date.now(),
              jid: resolvedJid,
              ...(channelName ? { name: channelName } : {}),
              role: role || 'SUBSCRIBER',
              error: undefined,
            };
            this.save();
            params.logger.push(
              'SUCCESS',
              'NEWSLETTER',
              `${wasFollowedBefore ? 'CHANNEL FOLLOWED AGAIN' : 'CHANNEL FOLLOWED'}: ${resolvedJid}${channelName ? ` (${channelName})` : ''}`
            );
          } catch (err) {
            const reason = sanitizeLogText(
              err instanceof Error ? err.message : 'Gagal mengirim permintaan follow channel'
            ).slice(0, 200);
            this.state.channels[targetId] = {
              ...prevRec,
              status: 'FAILED',
              attemptedAtMs: Date.now(),
              lastCheckedAtMs: Date.now(),
              jid: resolvedJid,
              ...(channelName ? { name: channelName } : {}),
              error: reason,
            };
            this.save();
            params.logger.push(
              'ERROR',
              'NEWSLETTER',
              `CHANNEL FOLLOW FAILED: ${resolvedJid} (${reason})`
            );
          }

          if (i < targetIds.length - 1 && this.delayMs > 0) {
            const canContinue = await this.sleepInterruptible(this.delayMs, params.isSocketActive);
            if (!canContinue) {
              params.logger.push(
                'WARN',
                'NEWSLETTER',
                'Auto-follow WhatsApp Channel dihentikan sementara saat jeda karena koneksi berubah.'
              );
              break;
            }
          }
        }
        return;
      }

      // Fallback kompatibilitas bila socket mock/test hanya menyediakan newsletterFollow tanpa newsletterMetadata
      const pending = targetIds.filter((id) => {
        const st = this.state.channels[id]?.status ?? 'PENDING';
        return st === 'PENDING' || (Boolean(params.retryFailed) && st === 'FAILED');
      });

      if (pending.length === 0) {
        params.logger.push(
          'INFO',
          'NEWSLETTER',
          `Auto-follow WhatsApp Channel dilewati: seluruh ${targetIds.length} channel sudah diproses pada sesi ini.`
        );
        return;
      }

      params.logger.push(
        'INFO',
        'NEWSLETTER',
        `Memulai auto-follow untuk ${pending.length} WhatsApp Channel (total=${targetIds.length})...`
      );

      for (let i = 0; i < pending.length; i += 1) {
        const targetId = pending[i];
        const prevRec = this.state.channels[targetId];
        const resolvedJid = prevRec?.jid ?? (NEWSLETTER_JID_PATTERN.test(targetId) ? targetId : null);
        if (!params.isSocketActive() || !sock.user?.id) {
          params.logger.push(
            'WARN',
            'NEWSLETTER',
            'Auto-follow WhatsApp Channel dijeda karena koneksi terputus; sisa channel PENDING akan dilanjutkan saat reconnect.'
          );
          break;
        }
        if (!resolvedJid) {
          this.state.channels[targetId] = {
            ...prevRec,
            status: 'FAILED',
            attemptedAtMs: Date.now(),
            lastCheckedAtMs: Date.now(),
            error: 'Link undangan membutuhkan newsletterMetadata pada socket aktif.',
          };
          this.save();
          continue;
        }

        try {
          const followRes = await newsletterSock.newsletterFollow(resolvedJid);
          const followErr = extractFollowErrorMessage(followRes);
          if (followErr) {
            throw new Error(followErr);
          }
          this.state.channels[targetId] = {
            ...prevRec,
            status: 'COMPLETED',
            attemptedAtMs: Date.now(),
            lastCheckedAtMs: Date.now(),
            jid: resolvedJid,
            role: 'SUBSCRIBER',
            error: undefined,
          };
          this.save();

          const processedCount = targetIds.filter(
            (id) => this.state.channels[id]?.status !== 'PENDING'
          ).length;
          params.logger.push(
            'SUCCESS',
            'NEWSLETTER',
            `CHANNEL FOLLOWED: ${resolvedJid} (${processedCount}/${targetIds.length}).`
          );
        } catch (err) {
          const reason = sanitizeLogText(
            err instanceof Error ? err.message : 'Gagal mengirim permintaan follow channel'
          ).slice(0, 200);
          this.state.channels[targetId] = {
            ...prevRec,
            status: 'FAILED',
            attemptedAtMs: Date.now(),
            lastCheckedAtMs: Date.now(),
            jid: resolvedJid,
            error: reason,
          };
          this.save();
          params.logger.push(
            'ERROR',
            'NEWSLETTER',
            `CHANNEL FOLLOW FAILED: ${resolvedJid} (${reason})`
          );
        }

        if (i < pending.length - 1 && this.delayMs > 0) {
          const canContinue = await this.sleepInterruptible(this.delayMs, params.isSocketActive);
          if (!canContinue) {
            params.logger.push(
              'WARN',
              'NEWSLETTER',
              'Auto-follow WhatsApp Channel dihentikan sementara saat jeda karena koneksi berubah.'
            );
            break;
          }
        }
      }
    };

    const promise = run().finally(() => {
      if (this.inFlightPromise === promise) {
        this.inFlightPromise = null;
      }
    });
    this.inFlightPromise = promise;
    return promise;
  }
}
