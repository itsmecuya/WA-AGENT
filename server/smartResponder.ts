import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { resolveSafeSubpath } from './configManager.ts';
import type { StructuredBotLogger } from './logger.ts';

export type AutoReplyMatchMode = 'contains' | 'exact' | 'startsWith';
export type AutoReplyScope = 'all' | 'private' | 'group';

export interface KeywordAutoReplyRule {
  id: string;
  name: string;
  enabled: boolean;
  keywords: string[];
  matchMode: AutoReplyMatchMode;
  scope: AutoReplyScope;
  replyText: string;
  cooldownSec: number;
  hitCount: number;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface AfkSettings {
  enabled: boolean;
  reason: string;
  sinceMs: number | null;
  cooldownSec: number;
  autoDisableOnOwnerMessage: boolean;
  replyTemplate: string;
}

export interface BusinessHoursSettings {
  enabled: boolean;
  timezoneOffsetMinutes: number;
  openTime: string;
  closeTime: string;
  activeDays: number[]; // 0=Min .. 6=Sab
  scope: 'private' | 'all';
  cooldownSec: number;
  afterHoursReply: string;
}

export interface SmartResponderSnapshot {
  rules: KeywordAutoReplyRule[];
  afk: AfkSettings;
  businessHours: BusinessHoursSettings;
}

export interface SmartReplyEvaluation {
  kind: 'KEYWORD' | 'AFK' | 'AFTER_HOURS';
  ruleId?: string;
  ruleName?: string;
  replyText: string;
}

export interface EncryptedBackupEnvelope {
  format: 'CUYARA_ENC_BACKUP_V1';
  algorithm: 'aes-256-gcm';
  kdf: 'scrypt';
  createdAtIso: string;
  excludesAuthSession: true;
  saltB64: string;
  ivB64: string;
  authTagB64: string;
  ciphertextB64: string;
}

const DAY_NAMES_ID = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

const DEFAULT_AFK_SETTINGS: AfkSettings = {
  enabled: false,
  reason: 'Sedang sibuk / istirahat sementara',
  sinceMs: null,
  cooldownSec: 300,
  autoDisableOnOwnerMessage: true,
  replyTemplate:
    'Halo {pengirim}, saat ini Owner sedang *AFK* ({alasan}) sejak {durasi} lalu. Pesan Anda sudah diterima dan akan dibalas setelah aktif kembali.',
};

const DEFAULT_BUSINESS_HOURS: BusinessHoursSettings = {
  enabled: false,
  timezoneOffsetMinutes: 420, // WIB (UTC+7)
  openTime: '08:00',
  closeTime: '21:00',
  activeDays: [1, 2, 3, 4, 5, 6],
  scope: 'private',
  cooldownSec: 600,
  afterHoursReply:
    'Halo {pengirim}, terima kasih telah menghubungi kami. Saat ini di luar jam operasional ({buka}–{tutup}). Pesan Anda akan diproses saat kami buka kembali.',
};

const MAX_RULES = 100;
const MAX_COOLDOWN_ENTRIES = 1500;
const MIN_PASSPHRASE_LENGTH = 8;
const MAX_PASSPHRASE_LENGTH = 128;

function sanitizeHhMm(raw: unknown, fallback: string): string {
  const s = String(raw ?? '').trim();
  const m = /^(\d{1,2}):(\d{2})$/.exec(s);
  if (!m) return fallback;
  const hh = Number(m[1]);
  const mm = Number(m[2]);
  if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return fallback;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return (Number.isFinite(h) ? h : 0) * 60 + (Number.isFinite(m) ? m : 0);
}

function formatDurationId(elapsedMs: number): string {
  const totalSec = Math.max(0, Math.floor(elapsedMs / 1000));
  if (totalSec < 60) return `${totalSec} detik`;
  const totalMin = Math.floor(totalSec / 60);
  if (totalMin < 60) return `${totalMin} menit`;
  const hours = Math.floor(totalMin / 60);
  const mins = totalMin % 60;
  return mins > 0 ? `${hours} jam ${mins} menit` : `${hours} jam`;
}

function getLocalClock(nowMs: number, offsetMinutes: number): {
  day: number;
  minutes: number;
  hhmm: string;
  dayName: string;
} {
  const shifted = new Date(nowMs + offsetMinutes * 60_000);
  const hh = shifted.getUTCHours();
  const mm = shifted.getUTCMinutes();
  const day = shifted.getUTCDay();
  return {
    day,
    minutes: hh * 60 + mm,
    hhmm: `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`,
    dayName: DAY_NAMES_ID[day] ?? 'Hari ini',
  };
}

export function isWithinBusinessHours(
  settings: BusinessHoursSettings,
  nowMs: number = Date.now()
): boolean {
  const clock = getLocalClock(nowMs, settings.timezoneOffsetMinutes);
  const activeDays = Array.isArray(settings.activeDays) ? settings.activeDays : [];
  if (!activeDays.includes(clock.day)) {
    return false;
  }
  const start = toMinutes(settings.openTime);
  const end = toMinutes(settings.closeTime);
  if (start === end) return true;
  if (start < end) {
    return clock.minutes >= start && clock.minutes < end;
  }
  // Overnight shift (e.g., 21:00 - 06:00)
  return clock.minutes >= start || clock.minutes < end;
}

export class SmartResponderManager {
  private readonly filePath: string;
  private readonly logger: StructuredBotLogger;
  private rules: KeywordAutoReplyRule[] = [];
  private afk: AfkSettings = { ...DEFAULT_AFK_SETTINGS };
  private businessHours: BusinessHoursSettings = { ...DEFAULT_BUSINESS_HOURS };
  private readonly cooldowns = new Map<string, number>();

  constructor(storageRootDir: string, logger: StructuredBotLogger) {
    const resolvedRoot = path.resolve(storageRootDir);
    fs.mkdirSync(resolvedRoot, { recursive: true });
    this.filePath = resolveSafeSubpath(resolvedRoot, 'smart-responder.json');
    this.logger = logger;
    this.load();
  }

  private load(): void {
    if (!fs.existsSync(this.filePath)) {
      this.save();
      return;
    }
    try {
      const parsed = JSON.parse(fs.readFileSync(this.filePath, 'utf8')) as Partial<SmartResponderSnapshot>;
      this.rules = Array.isArray(parsed.rules) ? parsed.rules.slice(0, MAX_RULES) : [];
      this.afk = { ...DEFAULT_AFK_SETTINGS, ...(parsed.afk ?? {}) };
      this.businessHours = {
        ...DEFAULT_BUSINESS_HOURS,
        ...(parsed.businessHours ?? {}),
        activeDays: Array.isArray(parsed.businessHours?.activeDays)
          ? parsed.businessHours.activeDays.filter((d) => Number.isInteger(d) && d >= 0 && d <= 6)
          : [...DEFAULT_BUSINESS_HOURS.activeDays],
      };
    } catch {
      this.rules = [];
      this.afk = { ...DEFAULT_AFK_SETTINGS };
      this.businessHours = { ...DEFAULT_BUSINESS_HOURS };
    }
  }

  private save(): void {
    const tmp = `${this.filePath}.tmp`;
    const payload: SmartResponderSnapshot = {
      rules: this.rules.slice(0, MAX_RULES),
      afk: this.afk,
      businessHours: this.businessHours,
    };
    fs.writeFileSync(tmp, JSON.stringify(payload, null, 2), 'utf8');
    fs.renameSync(tmp, this.filePath);
  }

  private checkAndTouchCooldown(key: string, cooldownSec: number, nowMs: number): boolean {
    if (cooldownSec <= 0) return true;
    const prev = this.cooldowns.get(key);
    if (prev && nowMs - prev < cooldownSec * 1000) {
      return false;
    }
    if (this.cooldowns.size >= MAX_COOLDOWN_ENTRIES) {
      const cutoff = nowMs - 3600_000;
      for (const [k, ts] of this.cooldowns.entries()) {
        if (ts < cutoff) this.cooldowns.delete(k);
      }
      if (this.cooldowns.size >= MAX_COOLDOWN_ENTRIES) {
        const firstKey = this.cooldowns.keys().next().value;
        if (firstKey) this.cooldowns.delete(firstKey);
      }
    }
    this.cooldowns.set(key, nowMs);
    return true;
  }

  getSnapshot(): SmartResponderSnapshot {
    return {
      rules: this.rules.map((r) => ({ ...r, keywords: [...r.keywords] })),
      afk: { ...this.afk },
      businessHours: {
        ...this.businessHours,
        activeDays: [...this.businessHours.activeDays],
      },
    };
  }

  replaceAll(snapshot: Partial<SmartResponderSnapshot>): SmartResponderSnapshot {
    if (Array.isArray(snapshot.rules)) {
      this.rules = snapshot.rules.slice(0, MAX_RULES).map((r) => ({
        id: String(r.id || `ar_${crypto.randomBytes(4).toString('hex')}`),
        name: String(r.name || 'Aturan Auto-Reply').trim().slice(0, 80),
        enabled: r.enabled !== false,
        keywords: (Array.isArray(r.keywords) ? r.keywords : [])
          .map((k) => String(k).trim().toLowerCase())
          .filter(Boolean)
          .slice(0, 30),
        matchMode: (r.matchMode === 'exact' || r.matchMode === 'startsWith'
          ? r.matchMode
          : 'contains') as AutoReplyMatchMode,
        scope: (r.scope === 'private' || r.scope === 'group'
          ? r.scope
          : 'all') as AutoReplyScope,
        replyText: String(r.replyText || '').trim().slice(0, 2000),
        cooldownSec: Math.max(0, Math.min(86_400, Math.floor(Number(r.cooldownSec ?? 30)))),
        hitCount: Math.max(0, Math.floor(Number(r.hitCount ?? 0))),
        createdAtMs: Number(r.createdAtMs) || Date.now(),
        updatedAtMs: Date.now(),
      })).filter((r) => r.keywords.length > 0 && r.replyText.length > 0);
    }
    if (snapshot.afk && typeof snapshot.afk === 'object') {
      this.updateAfk(snapshot.afk);
    }
    if (snapshot.businessHours && typeof snapshot.businessHours === 'object') {
      this.updateBusinessHours(snapshot.businessHours);
    }
    this.save();
    return this.getSnapshot();
  }

  upsertRule(input: {
    id?: string;
    name: string;
    enabled?: boolean;
    keywords: string[];
    matchMode?: AutoReplyMatchMode;
    scope?: AutoReplyScope;
    replyText: string;
    cooldownSec?: number;
  }): KeywordAutoReplyRule {
    const name = String(input.name ?? '').trim().slice(0, 80);
    const replyText = String(input.replyText ?? '').trim().slice(0, 2000);
    const keywords = Array.from(
      new Set(
        (Array.isArray(input.keywords) ? input.keywords : [])
          .map((k) => String(k).trim().toLowerCase())
          .filter((k) => k.length > 0 && k.length <= 64)
      )
    ).slice(0, 30);

    if (!name) throw new Error('Nama aturan auto-reply wajib diisi.');
    if (keywords.length === 0) throw new Error('Minimal 1 kata kunci wajib diisi.');
    if (!replyText) throw new Error('Teks balasan otomatis wajib diisi.');

    const matchMode: AutoReplyMatchMode =
      input.matchMode === 'exact' || input.matchMode === 'startsWith'
        ? input.matchMode
        : 'contains';
    const scope: AutoReplyScope =
      input.scope === 'private' || input.scope === 'group' ? input.scope : 'all';
    const cooldownSec = Math.max(0, Math.min(86_400, Math.floor(Number(input.cooldownSec ?? 30))));
    const now = Date.now();

    if (input.id) {
      const idx = this.rules.findIndex((r) => r.id === input.id);
      if (idx >= 0) {
        const updated: KeywordAutoReplyRule = {
          ...this.rules[idx],
          name,
          enabled: input.enabled !== undefined ? Boolean(input.enabled) : this.rules[idx].enabled,
          keywords,
          matchMode,
          scope,
          replyText,
          cooldownSec,
          updatedAtMs: now,
        };
        this.rules[idx] = updated;
        this.save();
        this.logger.push('INFO', 'SYSTEM', `Aturan Auto-Reply diperbarui: "${name}".`);
        return { ...updated, keywords: [...updated.keywords] };
      }
    }

    if (this.rules.length >= MAX_RULES) {
      throw new Error(`Maksimal ${MAX_RULES} aturan auto-reply tercapai.`);
    }

    const created: KeywordAutoReplyRule = {
      id: `ar_${crypto.randomBytes(5).toString('hex')}`,
      name,
      enabled: input.enabled !== false,
      keywords,
      matchMode,
      scope,
      replyText,
      cooldownSec,
      hitCount: 0,
      createdAtMs: now,
      updatedAtMs: now,
    };
    this.rules = [created, ...this.rules];
    this.save();
    this.logger.push('SUCCESS', 'SYSTEM', `Aturan Auto-Reply ditambahkan: "${name}".`);
    return { ...created, keywords: [...created.keywords] };
  }

  deleteRule(id: string): { deleted: boolean } {
    const before = this.rules.length;
    this.rules = this.rules.filter((r) => r.id !== id);
    if (this.rules.length !== before) {
      this.save();
      this.logger.push('INFO', 'SYSTEM', `Aturan Auto-Reply dihapus (${id}).`);
      return { deleted: true };
    }
    return { deleted: false };
  }

  updateAfk(patch: Partial<AfkSettings>): AfkSettings {
    const nextEnabled =
      patch.enabled !== undefined ? Boolean(patch.enabled) : this.afk.enabled;
    const reason =
      patch.reason !== undefined
        ? String(patch.reason).trim().slice(0, 240) || DEFAULT_AFK_SETTINGS.reason
        : this.afk.reason;
    const replyTemplate =
      patch.replyTemplate !== undefined
        ? String(patch.replyTemplate).trim().slice(0, 1500) || DEFAULT_AFK_SETTINGS.replyTemplate
        : this.afk.replyTemplate;
    const cooldownSec = Math.max(
      10,
      Math.min(86_400, Math.floor(Number(patch.cooldownSec ?? this.afk.cooldownSec)))
    );

    let sinceMs = this.afk.sinceMs;
    if (nextEnabled && !this.afk.enabled) {
      sinceMs = Date.now();
    } else if (!nextEnabled) {
      sinceMs = null;
    }

    this.afk = {
      enabled: nextEnabled,
      reason,
      sinceMs,
      cooldownSec,
      autoDisableOnOwnerMessage:
        patch.autoDisableOnOwnerMessage !== undefined
          ? Boolean(patch.autoDisableOnOwnerMessage)
          : this.afk.autoDisableOnOwnerMessage,
      replyTemplate,
    };
    this.save();
    this.logger.push(
      'INFO',
      'SYSTEM',
      `Mode AFK ${this.afk.enabled ? `AKTIF (${this.afk.reason})` : 'NONAKTIF'}.`
    );
    return { ...this.afk };
  }

  updateBusinessHours(patch: Partial<BusinessHoursSettings>): BusinessHoursSettings {
    const activeDays = Array.isArray(patch.activeDays)
      ? Array.from(
          new Set(
            patch.activeDays
              .map((d) => Math.floor(Number(d)))
              .filter((d) => Number.isInteger(d) && d >= 0 && d <= 6)
          )
        ).sort((a, b) => a - b)
      : this.businessHours.activeDays;

    this.businessHours = {
      enabled:
        patch.enabled !== undefined ? Boolean(patch.enabled) : this.businessHours.enabled,
      timezoneOffsetMinutes: Math.max(
        -720,
        Math.min(840, Math.floor(Number(patch.timezoneOffsetMinutes ?? this.businessHours.timezoneOffsetMinutes)))
      ),
      openTime: sanitizeHhMm(patch.openTime, this.businessHours.openTime),
      closeTime: sanitizeHhMm(patch.closeTime, this.businessHours.closeTime),
      activeDays: activeDays.length > 0 ? activeDays : [1, 2, 3, 4, 5, 6],
      scope: patch.scope === 'all' ? 'all' : patch.scope === 'private' ? 'private' : this.businessHours.scope,
      cooldownSec: Math.max(
        30,
        Math.min(86_400, Math.floor(Number(patch.cooldownSec ?? this.businessHours.cooldownSec)))
      ),
      afterHoursReply:
        patch.afterHoursReply !== undefined
          ? String(patch.afterHoursReply).trim().slice(0, 1500) ||
            DEFAULT_BUSINESS_HOURS.afterHoursReply
          : this.businessHours.afterHoursReply,
    };
    this.save();
    this.logger.push(
      'INFO',
      'SYSTEM',
      `Jam Operasional ${this.businessHours.enabled ? `AKTIF (${this.businessHours.openTime}-${this.businessHours.closeTime})` : 'NONAKTIF'}.`
    );
    return {
      ...this.businessHours,
      activeDays: [...this.businessHours.activeDays],
    };
  }

  handleOwnerActivity(isAfkCommand: boolean): { disabledAfk: boolean; durationLabel?: string } {
    if (isAfkCommand || !this.afk.enabled || !this.afk.autoDisableOnOwnerMessage) {
      return { disabledAfk: false };
    }
    const elapsed = this.afk.sinceMs ? Date.now() - this.afk.sinceMs : 0;
    const durationLabel = formatDurationId(elapsed);
    this.afk = { ...this.afk, enabled: false, sinceMs: null };
    this.save();
    this.logger.push('INFO', 'SYSTEM', `Mode AFK otomatis dinonaktifkan (durasi ${durationLabel}).`);
    return { disabledAfk: true, durationLabel };
  }

  evaluateIncomingMessage(params: {
    remoteJid: string;
    senderName: string;
    text: string;
    isGroup: boolean;
    ownerMentionedInGroup?: boolean;
    nowMs?: number;
  }): SmartReplyEvaluation | null {
    const nowMs = params.nowMs ?? Date.now();
    const cleaned = params.text.trim();
    if (!cleaned) return null;
    const lower = cleaned.toLowerCase();
    const clock = getLocalClock(nowMs, this.businessHours.timezoneOffsetMinutes);

    const renderVars = (tpl: string) =>
      tpl
        .replace(/\{pengirim\}/gi, params.senderName || 'Kak')
        .replace(/\{jam\}/gi, clock.hhmm)
        .replace(/\{hari\}/gi, clock.dayName)
        .replace(/\{alasan\}/gi, this.afk.reason)
        .replace(
          /\{durasi\}/gi,
          this.afk.sinceMs ? formatDurationId(nowMs - this.afk.sinceMs) : 'beberapa saat'
        )
        .replace(/\{buka\}/gi, this.businessHours.openTime)
        .replace(/\{tutup\}/gi, this.businessHours.closeTime);

    // 1. Keyword Auto-Reply rules (highest priority)
    for (const rule of this.rules) {
      if (!rule.enabled) continue;
      if (rule.scope === 'private' && params.isGroup) continue;
      if (rule.scope === 'group' && !params.isGroup) continue;

      const matched = rule.keywords.some((kw) => {
        if (!kw) return false;
        if (rule.matchMode === 'exact') return lower === kw;
        if (rule.matchMode === 'startsWith') return lower.startsWith(kw);
        return lower.includes(kw);
      });

      if (matched) {
        const cdKey = `kw:${rule.id}:${params.remoteJid}`;
        if (!this.checkAndTouchCooldown(cdKey, rule.cooldownSec, nowMs)) {
          return null;
        }
        rule.hitCount += 1;
        this.save();
        return {
          kind: 'KEYWORD',
          ruleId: rule.id,
          ruleName: rule.name,
          replyText: renderVars(rule.replyText),
        };
      }
    }

    // 2. Owner AFK Mode (private chats, or group chats when owner is explicitly mentioned/replied-to)
    if (this.afk.enabled && (!params.isGroup || Boolean(params.ownerMentionedInGroup))) {
      const cdKey = `afk:${params.remoteJid}`;
      if (this.checkAndTouchCooldown(cdKey, this.afk.cooldownSec, nowMs)) {
        return {
          kind: 'AFK',
          replyText: renderVars(this.afk.replyTemplate),
        };
      }
      return null;
    }

    // 3. Business Hours After-Hours Auto-Reply
    if (this.businessHours.enabled) {
      if (this.businessHours.scope === 'private' && params.isGroup) {
        return null;
      }
      if (!isWithinBusinessHours(this.businessHours, nowMs)) {
        const cdKey = `bh:${params.remoteJid}`;
        if (this.checkAndTouchCooldown(cdKey, this.businessHours.cooldownSec, nowMs)) {
          return {
            kind: 'AFTER_HOURS',
            replyText: renderVars(this.businessHours.afterHoursReply),
          };
        }
      }
    }

    return null;
  }
}

export function encryptBackupBundle(
  bundle: unknown,
  passphrase: string
): EncryptedBackupEnvelope {
  const secret = String(passphrase ?? '');
  if (secret.length < MIN_PASSPHRASE_LENGTH) {
    throw new Error(`Password backup minimal ${MIN_PASSPHRASE_LENGTH} karakter.`);
  }
  if (secret.length > MAX_PASSPHRASE_LENGTH) {
    throw new Error(`Password backup maksimal ${MAX_PASSPHRASE_LENGTH} karakter.`);
  }

  const salt = crypto.randomBytes(16);
  const iv = crypto.randomBytes(12);
  const key = crypto.scryptSync(secret, salt, 32, { N: 16384, r: 8, p: 1 });
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const plaintext = Buffer.from(JSON.stringify(bundle), 'utf8');
  const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return {
    format: 'CUYARA_ENC_BACKUP_V1',
    algorithm: 'aes-256-gcm',
    kdf: 'scrypt',
    createdAtIso: new Date().toISOString(),
    excludesAuthSession: true,
    saltB64: salt.toString('base64'),
    ivB64: iv.toString('base64'),
    authTagB64: authTag.toString('base64'),
    ciphertextB64: encrypted.toString('base64'),
  };
}

export function decryptBackupBundle(
  envelope: unknown,
  passphrase: string
): Record<string, unknown> {
  const secret = String(passphrase ?? '');
  if (secret.length < MIN_PASSPHRASE_LENGTH || secret.length > MAX_PASSPHRASE_LENGTH) {
    throw new Error('Password backup tidak valid.');
  }
  if (!envelope || typeof envelope !== 'object' || Array.isArray(envelope)) {
    throw new Error('Format file backup terenkripsi tidak valid.');
  }
  const env = envelope as Partial<EncryptedBackupEnvelope>;
  if (
    env.format !== 'CUYARA_ENC_BACKUP_V1' ||
    env.algorithm !== 'aes-256-gcm' ||
    env.kdf !== 'scrypt' ||
    !env.saltB64 ||
    !env.ivB64 ||
    !env.authTagB64 ||
    !env.ciphertextB64
  ) {
    throw new Error('Header file backup terenkripsi tidak dikenali.');
  }

  const salt = Buffer.from(env.saltB64, 'base64');
  const iv = Buffer.from(env.ivB64, 'base64');
  const authTag = Buffer.from(env.authTagB64, 'base64');
  const ciphertext = Buffer.from(env.ciphertextB64, 'base64');

  if (salt.length !== 16 || iv.length !== 12 || authTag.length !== 16) {
    throw new Error('Struktur kriptografi backup rusak atau korup.');
  }

  try {
    const key = crypto.scryptSync(secret, salt, 32, { N: 16384, r: 8, p: 1 });
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(authTag);
    const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
    const parsed = JSON.parse(decrypted.toString('utf8'));
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('Isi backup bukan objek konfigurasi valid.');
    }
    return parsed as Record<string, unknown>;
  } catch {
    throw new Error('Gagal mendekripsi backup. Password salah atau file telah berubah.');
  }
}
