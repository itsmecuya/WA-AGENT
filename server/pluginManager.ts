import fs from 'node:fs';
import path from 'node:path';
import type { AnyMessageContent, WAMessage, WASocket } from '@whiskeysockets/baileys';
import { resolveSafeSubpath, sanitizeForwardTargetJid } from './configManager.ts';
import { isGroupTransportJid, resolveBaileysTargetJid } from './groupIdentity.ts';
import type { StructuredBotLogger } from './logger.ts';
import { withScopedBaileysTempWorkspace } from './tempDirectoryManager.ts';
import { formatIndonesianDateTimeWithZone } from './timeFormat.ts';
import type {
  BotActivityStats,
  PostStoryPayload,
  PostStoryResult,
  ScheduledDeliveryHistoryEntry,
  ScheduleRecurrence,
  ServerAutoResponderMatchMode,
  ServerAutoResponderRule,
  ServerPluginSnapshot,
  ServerScheduledTask,
} from './types.ts';

const INDONESIAN_DAYS = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function parseMinutesOfDay(hhmm: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h < 0 || h > 23 || min < 0 || min > 59) return null;
  return h * 60 + min;
}

function isWithinQuietHours(
  nowMs: number,
  startHHMM: string,
  endHHMM: string,
  timeZone = 'Asia/Jakarta'
): boolean {
  const start = parseMinutesOfDay(startHHMM);
  const end = parseMinutesOfDay(endHHMM);
  if (start === null || end === null || start === end) return false;
  const parts = getZonedParts(nowMs, timeZone);
  const nowMin = parts.hour * 60 + parts.minute;
  return start < end ? nowMin >= start && nowMin < end : nowMin >= start || nowMin < end;
}

function formatTemplateText(
  template: string,
  senderName: string,
  nowMs: number,
  timeZone = 'Asia/Jakarta'
): string {
  const parts = getZonedParts(nowMs, timeZone);
  const tanggal = `${pad2(parts.day)}/${pad2(parts.month)}/${parts.year}`;
  const hari = INDONESIAN_DAYS[parts.weekday] ?? 'Senin';
  const jam = `${pad2(parts.hour)}:${pad2(parts.minute)}`;
  return template
    .replace(/\{pengirim\}/gi, senderName || 'Kak')
    .replace(/\{tanggal\}/gi, tanggal)
    .replace(/\{hari\}/gi, hari)
    .replace(/\{jam\}/gi, jam)
    .replace(/\{akun\}/gi, 'WA AGENT');
}

function matchesRule(rule: ServerAutoResponderRule, incomingText: string): boolean {
  const text = incomingText.trim();
  if (!text) return false;
  const haystack = rule.caseSensitive ? text : text.toLowerCase();
  const needle = rule.caseSensitive ? rule.pattern.trim() : rule.pattern.trim().toLowerCase();
  if (!needle) return false;

  switch (rule.matchMode) {
    case 'EXACT':
      return haystack === needle;
    case 'STARTS_WITH':
      return haystack.startsWith(needle);
    case 'CONTAINS':
      return haystack.includes(needle);
    case 'REGEX':
      try {
        const rx = new RegExp(rule.pattern.trim(), rule.caseSensitive ? '' : 'i');
        return rx.test(text);
      } catch {
        return false;
      }
    default:
      return false;
  }
}

export function getZonedParts(epochMs: number, timeZone = 'Asia/Jakarta'): {
  year: number;
  month: number;
  day: number;
  weekday: number;
  hour: number;
  minute: number;
} {
  const date = new Date(epochMs);
  const shortDayMap: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  try {
    const dtf = new Intl.DateTimeFormat('en-US', {
      timeZone: timeZone || 'Asia/Jakarta',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      weekday: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    });
    const map = new Map<string, string>();
    for (const p of dtf.formatToParts(date)) {
      if (p.type !== 'literal') map.set(p.type, p.value);
    }
    const hourRaw = Number(map.get('hour'));
    return {
      year: Number(map.get('year')) || date.getUTCFullYear(),
      month: Number(map.get('month')) || date.getUTCMonth() + 1,
      day: Number(map.get('day')) || date.getUTCDate(),
      weekday: shortDayMap[map.get('weekday') || ''] ?? date.getUTCDay(),
      hour: hourRaw === 24 ? 0 : Number.isFinite(hourRaw) ? hourRaw : date.getUTCHours(),
      minute: Number(map.get('minute')) || 0,
    };
  } catch {
    return {
      year: date.getFullYear(),
      month: date.getMonth() + 1,
      day: date.getDate(),
      weekday: date.getDay(),
      hour: date.getHours(),
      minute: date.getMinutes(),
    };
  }
}

export function zonedWallTimeToEpochMs(
  year: number,
  month1To12: number,
  day: number,
  hour: number,
  minute: number,
  timeZone = 'Asia/Jakarta'
): number {
  const guessUtc = Date.UTC(year, month1To12 - 1, day, hour, minute, 0, 0);
  const zoned = getZonedParts(guessUtc, timeZone);
  const zonedAsUtc = Date.UTC(zoned.year, zoned.month - 1, zoned.day, zoned.hour, zoned.minute, 0, 0);
  const adjusted = guessUtc - (zonedAsUtc - guessUtc);
  const check = getZonedParts(adjusted, timeZone);
  const checkAsUtc = Date.UTC(check.year, check.month - 1, check.day, check.hour, check.minute, 0, 0);
  return adjusted - (checkAsUtc - guessUtc);
}

export function computeNextRecurrenceTimestampMs(params: {
  recurrence: ScheduleRecurrence;
  timeZone?: string;
  hour: number;
  minute: number;
  daysOfWeek?: number[];
  afterMs?: number;
}): number {
  const tz = params.timeZone || 'Asia/Jakarta';
  const afterMs = params.afterMs ?? Date.now();
  const base = getZonedParts(afterMs, tz);
  const allowed =
    params.recurrence === 'WEEKLY' && params.daysOfWeek && params.daysOfWeek.length > 0
      ? params.daysOfWeek
      : null;

  for (let offset = 0; offset <= 8; offset += 1) {
    const probe = new Date(Date.UTC(base.year, base.month - 1, base.day + offset, 12, 0, 0));
    const candidateMs = zonedWallTimeToEpochMs(
      probe.getUTCFullYear(),
      probe.getUTCMonth() + 1,
      probe.getUTCDate(),
      params.hour,
      params.minute,
      tz
    );
    if (candidateMs <= afterMs) continue;
    if (allowed) {
      const dow = getZonedParts(candidateMs, tz).weekday;
      if (!allowed.includes(dow)) continue;
    } else if (params.recurrence === 'WEEKLY' && offset > 0) {
      // Single weekly cadence from anchor: check weekday match
      const targetDow = base.weekday;
      if (getZonedParts(candidateMs, tz).weekday !== targetDow) continue;
    }
    return candidateMs;
  }
  return afterMs + (params.recurrence === 'WEEKLY' ? 7 : 1) * 24 * 60 * 60 * 1000;
}

export function parseScheduleTimestampInput(
  raw: string,
  timeZone = 'Asia/Jakarta',
  nowMs = Date.now()
): number | null {
  const clean = raw.trim();
  if (!clean) return null;
  const tz = timeZone || 'Asia/Jakarta';

  // Format: YYYY-MM-DD_HH:mm or YYYY-MM-DDTHH:mm or YYYY-MM-DD HH:mm
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})[T_\s](\d{1,2}):(\d{2})$/.exec(clean);
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const month = Number(isoMatch[2]);
    const day = Number(isoMatch[3]);
    const hour = Number(isoMatch[4]);
    const minute = Number(isoMatch[5]);
    if (month < 1 || month > 12 || day < 1 || day > 31 || hour > 23 || minute > 59) return null;
    const ms = zonedWallTimeToEpochMs(year, month, day, hour, minute, tz);
    return Number.isFinite(ms) ? ms : null;
  }

  // Format: +10m / +2h / +30s
  const relMatch = /^\+(\d+)(m|h|s)$/i.exec(clean);
  if (relMatch) {
    const qty = Number(relMatch[1]);
    const unit = relMatch[2].toLowerCase();
    const mult = unit === 'h' ? 3_600_000 : unit === 'm' ? 60_000 : 1_000;
    return nowMs + qty * mult;
  }

  // Format: HH:mm (today or tomorrow if already passed in target timezone)
  const hmMatch = /^(\d{1,2}):(\d{2})$/.exec(clean);
  if (hmMatch) {
    const h = Number(hmMatch[1]);
    const min = Number(hmMatch[2]);
    if (h < 0 || h > 23 || min < 0 || min > 59) return null;
    const nowParts = getZonedParts(nowMs, tz);
    let candidate = zonedWallTimeToEpochMs(nowParts.year, nowParts.month, nowParts.day, h, min, tz);
    if (candidate <= nowMs) {
      const nextDay = new Date(Date.UTC(nowParts.year, nowParts.month - 1, nowParts.day + 1, 12, 0, 0));
      candidate = zonedWallTimeToEpochMs(
        nextDay.getUTCFullYear(),
        nextDay.getUTCMonth() + 1,
        nextDay.getUTCDate(),
        h,
        min,
        tz
      );
    }
    return candidate;
  }

  return null;
}

export interface PluginManagerCallbacks {
  botId?: string;
  patchStats: (updater: (prev: BotActivityStats) => BotActivityStats) => void;
  rememberSentId: (id: string | undefined | null) => void;
  postStory: (payload: PostStoryPayload) => Promise<PostStoryResult>;
}

export type ScheduledTaskInput = Omit<
  ServerScheduledTask,
  'id' | 'lastExecutedAtMs' | 'lastResultNote'
> & {
  id?: string;
  mediaBase64?: string;
};

const ONE_TIME_EXPIRY_GRACE_MS = 24 * 60 * 60 * 1000;

export class PluginManager {
  private readonly pluginsPath: string;
  private readonly scheduledMediaDir: string;
  private readonly logger: StructuredBotLogger;
  private readonly callbacks: PluginManagerCallbacks;
  private readonly cooldownTracker = new Map<string, number>();

  private autoResponders: ServerAutoResponderRule[] = [];
  private scheduledTasks: ServerScheduledTask[] = [];
  private scheduleHistory: ScheduledDeliveryHistoryEntry[] = [];
  private executedOccurrences = new Set<string>();
  private readonly inFlightTaskIds = new Set<string>();
  private tickInProgress = false;

  constructor(
    storageRootDir: string,
    logger: StructuredBotLogger,
    callbacks: PluginManagerCallbacks
  ) {
    const resolvedRoot = path.resolve(storageRootDir);
    fs.mkdirSync(resolvedRoot, { recursive: true });
    this.pluginsPath = resolveSafeSubpath(resolvedRoot, 'plugins.json');
    this.scheduledMediaDir = resolveSafeSubpath(resolvedRoot, 'scheduled_media');
    fs.mkdirSync(this.scheduledMediaDir, { recursive: true });
    this.logger = logger;
    this.callbacks = callbacks;
    this.loadFromDisk();
  }

  private loadFromDisk(): void {
    if (!fs.existsSync(this.pluginsPath)) {
      this.saveToDisk();
      return;
    }
    try {
      const raw = JSON.parse(fs.readFileSync(this.pluginsPath, 'utf8')) as Partial<
        ServerPluginSnapshot & { executedOccurrences?: string[] }
      >;
      this.autoResponders = Array.isArray(raw.autoResponders) ? raw.autoResponders : [];
      this.scheduledTasks = Array.isArray(raw.scheduledTasks) ? raw.scheduledTasks : [];
      this.scheduleHistory = Array.isArray(raw.scheduleHistory)
        ? raw.scheduleHistory.slice(0, 200)
        : [];
      const keys = Array.isArray(raw.executedOccurrences) ? raw.executedOccurrences.slice(-500) : [];
      this.executedOccurrences = new Set(keys);
    } catch {
      this.autoResponders = [];
      this.scheduledTasks = [];
      this.scheduleHistory = [];
      this.executedOccurrences = new Set();
    }
  }

  private saveToDisk(): void {
    const tmp = `${this.pluginsPath}.tmp`;
    const payload: ServerPluginSnapshot & { executedOccurrences: string[] } = {
      autoResponders: this.autoResponders,
      scheduledTasks: this.scheduledTasks,
      scheduleHistory: this.scheduleHistory.slice(0, 200),
      executedOccurrences: Array.from(this.executedOccurrences).slice(-500),
    };
    fs.writeFileSync(tmp, JSON.stringify(payload, null, 2), 'utf8');
    fs.renameSync(tmp, this.pluginsPath);
  }

  getSnapshot(): ServerPluginSnapshot {
    return {
      autoResponders: this.autoResponders.map((r) => ({ ...r })),
      scheduledTasks: this.scheduledTasks.map((t) => ({ ...t })),
      scheduleHistory: this.scheduleHistory.map((h) => ({ ...h })),
    };
  }

  upsertAutoResponder(
    input: Omit<ServerAutoResponderRule, 'id' | 'hitCount' | 'lastTriggeredAtMs'> & { id?: string }
  ): ServerPluginSnapshot {
    const name = String(input.name ?? '').trim();
    const pattern = String(input.pattern ?? '').trim();
    const replyText = String(input.replyText ?? '').trim();
    const matchMode: ServerAutoResponderMatchMode =
      input.matchMode === 'EXACT' ||
      input.matchMode === 'STARTS_WITH' ||
      input.matchMode === 'CONTAINS' ||
      input.matchMode === 'REGEX'
        ? input.matchMode
        : 'CONTAINS';

    if (!name) throw new Error('Nama aturan Auto-Responder wajib diisi.');
    if (!pattern || pattern.length > 200) throw new Error('Pola trigger wajib 1-200 karakter.');
    if (!replyText) throw new Error('Teks balasan Auto-Responder wajib diisi.');
    if (matchMode === 'REGEX') {
      try {
        new RegExp(pattern);
      } catch {
        throw new Error('Pola REGEX tidak valid.');
      }
    }

    const existing = input.id ? this.autoResponders.find((r) => r.id === input.id) : undefined;
    const rule: ServerAutoResponderRule = {
      id: existing?.id ?? `ar_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      name,
      matchMode,
      pattern,
      caseSensitive: Boolean(input.caseSensitive),
      replyText,
      cooldownSeconds: Math.max(0, Math.floor(Number(input.cooldownSeconds ?? 15))),
      ignoreGroups: Boolean(input.ignoreGroups),
      enabled: input.enabled !== false,
      hitCount: existing?.hitCount ?? 0,
      lastTriggeredAtMs: existing?.lastTriggeredAtMs ?? null,
    };

    this.autoResponders = [
      rule,
      ...this.autoResponders.filter((r) => r.id !== rule.id),
    ];
    this.saveToDisk();
    this.logger.push('INFO', 'PLUGIN', `Auto-Responder "${rule.name}" (${rule.matchMode}) disimpan.`);
    return this.getSnapshot();
  }

  deleteAutoResponder(id: string): ServerPluginSnapshot {
    this.autoResponders = this.autoResponders.filter((r) => r.id !== id);
    this.saveToDisk();
    return this.getSnapshot();
  }

  upsertScheduledTask(input: ScheduledTaskInput): ServerPluginSnapshot {
    const title = String(input.title ?? '').trim();
    const rawTarget = String(input.targetJid ?? '').trim();
    const targetJid =
      rawTarget.toLowerCase() === 'status@broadcast'
        ? 'status@broadcast'
        : resolveBaileysTargetJid(rawTarget) || sanitizeForwardTargetJid(rawTarget);
    const messagePayload = String(input.messagePayload ?? '').trim();
    const intervalMinutes = Math.max(1, Math.floor(Number(input.intervalMinutes ?? 60)));

    if (!title) throw new Error('Judul tugas terjadwal wajib diisi.');
    if (!targetJid) throw new Error('Target JID wajib berupa nomor WA, JID grup, atau status@broadcast.');
    if (!messagePayload && !input.mediaBase64 && !input.mediaRelativePath) {
      throw new Error('Isi pesan atau lampiran media jadwal wajib diisi.');
    }

    const existing = input.id ? this.scheduledTasks.find((t) => t.id === input.id) : undefined;
    const taskId = existing?.id ?? `sch_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;

    let mediaRelativePath = input.mediaRelativePath ?? existing?.mediaRelativePath ?? null;
    let mediaMimeType = input.mediaMimeType ?? existing?.mediaMimeType ?? null;
    let mediaFileName = input.mediaFileName ?? existing?.mediaFileName ?? null;
    let mediaKind = input.mediaKind ?? existing?.mediaKind ?? null;

    if (input.mediaBase64) {
      const MAX_SCHEDULED_MEDIA_BYTES = 10 * 1024 * 1024;
      const stripped = String(input.mediaBase64)
        .trim()
        .replace(/^data:[^;]+;base64,/i, '')
        .replace(/\s+/g, '');
      if (!stripped || stripped.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(stripped)) {
        throw new Error('Lampiran media terjadwal bukan Base64 yang valid.');
      }
      const paddingLen = stripped.endsWith('==') ? 2 : stripped.endsWith('=') ? 1 : 0;
      const estimatedBytes = Math.floor((stripped.length * 3) / 4) - paddingLen;
      if (estimatedBytes > MAX_SCHEDULED_MEDIA_BYTES) {
        throw new Error('Ukuran lampiran media terjadwal melebihi batas maksimal 10 MB.');
      }
      const buf = Buffer.from(stripped, 'base64');
      if (buf.length === 0) {
        throw new Error('Lampiran media terjadwal tidak valid atau kosong.');
      }
      if (buf.length > MAX_SCHEDULED_MEDIA_BYTES) {
        throw new Error('Ukuran lampiran media terjadwal melebihi batas maksimal 10 MB.');
      }
      const cleanFile = (mediaFileName || `sched_${taskId}.bin`).replace(/[^a-zA-Z0-9._-]/g, '_');
      const rel = `${taskId}_${cleanFile}`;
      const abs = resolveSafeSubpath(this.scheduledMediaDir, rel);
      fs.writeFileSync(abs, buf);
      mediaRelativePath = rel;
      mediaFileName = cleanFile;
    }

    const scheduleKind =
      input.scheduleKind === 'ONE_TIME' || (input.scheduledAtMs && (!input.recurrence || input.recurrence === 'NONE'))
        ? 'ONE_TIME'
        : 'RECURRING';
    const recurrence: ScheduleRecurrence =
      input.recurrence ?? (scheduleKind === 'ONE_TIME' ? 'NONE' : 'INTERVAL');
    const paused = Boolean(input.paused ?? false);
    const enabled = input.enabled !== false;

    const task: ServerScheduledTask = {
      id: taskId,
      title,
      targetJid,
      messagePayload,
      intervalMinutes,
      quietHoursEnabled: Boolean(input.quietHoursEnabled),
      quietStart: String(input.quietStart || '22:00'),
      quietEnd: String(input.quietEnd || '06:00'),
      enabled,
      lastExecutedAtMs: existing?.lastExecutedAtMs ?? null,
      lastResultNote: existing?.lastResultNote ?? null,
      scheduleKind,
      scheduledAtMs: input.scheduledAtMs ?? existing?.scheduledAtMs ?? null,
      timezone: String(input.timezone || 'Asia/Jakarta'),
      recurrence,
      mediaRelativePath,
      mediaMimeType,
      mediaFileName,
      mediaKind,
      paused,
      status: paused ? 'PAUSED' : !enabled ? 'PAUSED' : scheduleKind === 'ONE_TIME' ? 'PENDING' : 'ACTIVE',
      retryCount: existing?.retryCount ?? 0,
      maxRetries: Math.max(0, Math.min(5, Number(input.maxRetries ?? existing?.maxRetries ?? 2))),
      daysOfWeek: Array.isArray(input.daysOfWeek)
        ? input.daysOfWeek.filter((d) => Number.isInteger(d) && d >= 0 && d <= 6)
        : existing?.daysOfWeek,
    };

    this.scheduledTasks = [
      task,
      ...this.scheduledTasks.filter((t) => t.id !== task.id),
    ];
    this.saveToDisk();
    this.logger.push(
      'INFO',
      'SCHEDULER',
      `Jadwal "${task.title}" (${task.scheduleKind}/${task.recurrence}) disimpan.`
    );
    return this.getSnapshot();
  }

  setScheduledTaskPaused(id: string, paused: boolean): ServerPluginSnapshot {
    const task = this.scheduledTasks.find((t) => t.id === id);
    if (!task) throw new Error(`Jadwal "${id}" tidak ditemukan.`);
    task.paused = paused;
    task.enabled = !paused;
    task.status = paused ? 'PAUSED' : task.scheduleKind === 'ONE_TIME' ? 'PENDING' : 'ACTIVE';
    this.saveToDisk();
    return this.getSnapshot();
  }

  async sendScheduledTaskNow(id: string, sock: WASocket | null): Promise<ServerPluginSnapshot> {
    const task = this.scheduledTasks.find((t) => t.id === id);
    if (!task) throw new Error(`Jadwal "${id}" tidak ditemukan.`);
    if (!sock || !sock.user) {
      throw new Error('WhatsApp belum terhubung untuk mengirim jadwal sekarang.');
    }
    const now = Date.now();
    await this.executeTask(sock, task, now, `${task.id}::manual_${now}`);
    this.saveToDisk();
    return this.getSnapshot();
  }

  deleteScheduledTask(id: string): ServerPluginSnapshot {
    const target = this.scheduledTasks.find((t) => t.id === id);
    if (target?.mediaRelativePath) {
      try {
        const abs = resolveSafeSubpath(this.scheduledMediaDir, target.mediaRelativePath);
        if (fs.existsSync(abs)) fs.unlinkSync(abs);
      } catch {
        // Ignore cleanup error
      }
    }
    this.scheduledTasks = this.scheduledTasks.filter((t) => t.id !== id);
    this.saveToDisk();
    return this.getSnapshot();
  }

  async evaluateIncomingAutoResponder(
    sock: WASocket,
    msg: WAMessage,
    incomingText: string
  ): Promise<boolean> {
    if (!incomingText.trim() || msg.key.fromMe) return false;
    const remoteJid = msg.key.remoteJid || '';
    if (!remoteJid || remoteJid === 'status@broadcast') return false;
    const isGroup = isGroupTransportJid(remoteJid);
    const nowMs = Date.now();

    for (const rule of this.autoResponders) {
      if (!rule.enabled) continue;
      if (rule.ignoreGroups && isGroup) continue;
      if (!matchesRule(rule, incomingText)) continue;

      const senderKey = msg.key.participant || remoteJid;
      const trackerKey = `${rule.id}:${senderKey}`;
      const cooldownMs = Math.max(0, rule.cooldownSeconds) * 1000;
      const lastHit = this.cooldownTracker.get(trackerKey);
      if (cooldownMs > 0 && lastHit !== undefined && nowMs - lastHit < cooldownMs) {
        return false;
      }

      const senderName = (msg.pushName ?? '').trim().replace(/\d{6,}/g, '[redacted]') || 'Kak';
      const reply = formatTemplateText(rule.replyText, senderName, nowMs);

      try {
        const sent = await sock.sendMessage(remoteJid, { text: reply }, { quoted: msg });
        this.callbacks.rememberSentId(sent?.key?.id);
        this.cooldownTracker.set(trackerKey, nowMs);
        rule.hitCount += 1;
        rule.lastTriggeredAtMs = nowMs;
        this.saveToDisk();
        this.callbacks.patchStats((prev) => ({
          ...prev,
          autoRepliesSent: (prev.autoRepliesSent ?? 0) + 1,
          messagesOut: (prev.messagesOut ?? 0) + 1,
        }));
        this.logger.push('SUCCESS', 'PLUGIN', `Auto-Responder "${rule.name}" membalas pesan masuk.`);
        return true;
      } catch (err) {
        const reason = err instanceof Error ? err.message : 'Unknown error';
        this.logger.push('ERROR', 'PLUGIN', `Gagal kirim Auto-Responder "${rule.name}": ${reason}`);
        return false;
      }
    }

    return false;
  }

  private appendHistory(entry: Omit<ScheduledDeliveryHistoryEntry, 'id'>): void {
    const item: ScheduledDeliveryHistoryEntry = {
      id: `sh_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      ...entry,
    };
    this.scheduleHistory = [item, ...this.scheduleHistory].slice(0, 200);
  }

  private markOccurrenceExecuted(key: string): void {
    this.executedOccurrences.add(key);
    while (this.executedOccurrences.size > 500) {
      const oldest = this.executedOccurrences.values().next().value;
      if (oldest) this.executedOccurrences.delete(oldest);
      else break;
    }
  }

  private async executeTask(
    sock: WASocket,
    task: ServerScheduledTask,
    nowMs: number,
    occurrenceKey?: string
  ): Promise<void> {
    const key = occurrenceKey || `${task.id}::${task.scheduledAtMs ?? Math.floor(nowMs / 60_000)}`;
    if (this.inFlightTaskIds.has(task.id) || this.executedOccurrences.has(key)) {
      return;
    }
    this.inFlightTaskIds.add(task.id);
    try {
      const tz = task.timezone || 'Asia/Jakarta';
      const resolvedText = formatTemplateText(task.messagePayload, 'CUYARA', nowMs, tz);
      const dest =
        task.targetJid === 'status@broadcast'
          ? 'status@broadcast'
          : resolveBaileysTargetJid(task.targetJid) || task.targetJid;

      if (dest === 'status@broadcast') {
        let mediaBase64: string | undefined;
        if (task.mediaRelativePath) {
          const abs = resolveSafeSubpath(this.scheduledMediaDir, task.mediaRelativePath);
          if (fs.existsSync(abs)) {
            mediaBase64 = fs.readFileSync(abs).toString('base64');
          }
        }
        const postType =
          mediaBase64 && (task.mediaKind === 'IMAGE' || task.mediaKind === 'VIDEO' || task.mediaKind === 'AUDIO')
            ? task.mediaKind
            : 'TEXT';
        await this.callbacks.postStory({
          type: postType,
          text: resolvedText,
          mediaBase64,
          mediaMimeType: task.mediaMimeType ?? undefined,
          mediaFileName: task.mediaFileName ?? undefined,
          targetNumbers: [],
        });
      } else if (task.mediaRelativePath) {
        const abs = resolveSafeSubpath(this.scheduledMediaDir, task.mediaRelativePath);
        if (!fs.existsSync(abs)) {
          throw new Error('File media lampiran jadwal tidak ditemukan di storage.');
        }
        const buf = fs.readFileSync(abs);
        let payload: AnyMessageContent;
        if (task.mediaKind === 'IMAGE') {
          payload = { image: buf, caption: resolvedText || undefined, mimetype: task.mediaMimeType || 'image/jpeg' };
        } else if (task.mediaKind === 'VIDEO') {
          payload = { video: buf, caption: resolvedText || undefined, mimetype: task.mediaMimeType || 'video/mp4' };
        } else if (task.mediaKind === 'AUDIO') {
          payload = { audio: buf, mimetype: task.mediaMimeType || 'audio/ogg; codecs=opus', ptt: false };
        } else {
          payload = {
            document: buf,
            fileName: task.mediaFileName || 'lampiran.bin',
            mimetype: task.mediaMimeType || 'application/octet-stream',
            caption: resolvedText || undefined,
          };
        }
        const sent = await withScopedBaileysTempWorkspace(
          { feature: 'scheduled-media-upload', botId: this.callbacks.botId },
          async () => await sock.sendMessage(dest, payload)
        );
        this.callbacks.rememberSentId(sent?.key?.id);
        this.callbacks.patchStats((prev) => ({
          ...prev,
          messagesOut: (prev.messagesOut ?? 0) + 1,
        }));
      } else {
        const sent = await sock.sendMessage(dest, { text: resolvedText });
        this.callbacks.rememberSentId(sent?.key?.id);
        this.callbacks.patchStats((prev) => ({
          ...prev,
          messagesOut: (prev.messagesOut ?? 0) + 1,
        }));
      }

      this.markOccurrenceExecuted(key);
      task.lastExecutedAtMs = nowMs;
      task.retryCount = 0;
      const sentTimeStr = formatIndonesianDateTimeWithZone(nowMs, { timeZone: tz });
      task.lastResultNote = `Terkirim (${sentTimeStr})`;

      if (task.scheduleKind === 'ONE_TIME') {
        task.enabled = false;
        task.status = 'SENT';
      } else if ((task.recurrence === 'DAILY' || task.recurrence === 'WEEKLY') && task.scheduledAtMs) {
        const prevWall = getZonedParts(task.scheduledAtMs, tz);
        task.scheduledAtMs = computeNextRecurrenceTimestampMs({
          recurrence: task.recurrence,
          timeZone: tz,
          hour: prevWall.hour,
          minute: prevWall.minute,
          daysOfWeek: task.daysOfWeek,
          afterMs: nowMs,
        });
        task.status = 'ACTIVE';
      } else {
        task.status = 'ACTIVE';
      }

      this.appendHistory({
        taskId: task.id,
        taskTitle: task.title,
        targetJid: dest,
        status: 'SENT',
        detail: task.lastResultNote,
        executedAtMs: nowMs,
      });

      this.callbacks.patchStats((prev) => ({
        ...prev,
        scheduledExecuted: (prev.scheduledExecuted ?? 0) + 1,
      }));
      this.logger.push('SUCCESS', 'SCHEDULER', `Jadwal "${task.title}" dieksekusi.`);
    } finally {
      this.inFlightTaskIds.delete(task.id);
    }
  }

  async tickScheduler(sock: WASocket | null, nowMs = Date.now()): Promise<void> {
    if (this.tickInProgress || !sock || !sock.user) return;
    this.tickInProgress = true;
    let changed = false;

    try {
      for (const task of this.scheduledTasks) {
        if (!task.enabled || task.paused || task.status === 'SENT' || task.status === 'EXPIRED') {
          continue;
        }

        if (task.scheduleKind === 'ONE_TIME' || task.recurrence === 'DAILY' || task.recurrence === 'WEEKLY') {
          const targetAt = task.scheduledAtMs ?? null;
          if (!targetAt || nowMs < targetAt) continue;

          if (task.scheduleKind === 'ONE_TIME' && nowMs - targetAt > ONE_TIME_EXPIRY_GRACE_MS) {
            task.enabled = false;
            task.status = 'EXPIRED';
            task.lastResultNote = 'Kedaluwarsa (>24 jam melewati jadwal tanpa koneksi aktif).';
            this.appendHistory({
              taskId: task.id,
              taskTitle: task.title,
              targetJid: task.targetJid,
              status: 'EXPIRED',
              detail: task.lastResultNote,
              executedAtMs: nowMs,
            });
            changed = true;
            this.logger.push('WARN', 'SCHEDULER', `Jadwal "${task.title}" ditandai EXPIRED.`);
            continue;
          }
        } else {
          const intervalMs = Math.max(1, task.intervalMinutes) * 60_000;
          if (task.lastExecutedAtMs && nowMs - task.lastExecutedAtMs < intervalMs) {
            continue;
          }
        }

        if (
          task.quietHoursEnabled &&
          isWithinQuietHours(nowMs, task.quietStart, task.quietEnd, task.timezone || 'Asia/Jakarta')
        ) {
          task.lastResultNote = `Ditunda: jam tenang (${task.quietStart}-${task.quietEnd}).`;
          changed = true;
          continue;
        }

        const occurrenceKey =
          task.scheduleKind === 'ONE_TIME' || task.recurrence === 'DAILY' || task.recurrence === 'WEEKLY'
            ? `${task.id}::${task.scheduledAtMs}`
            : `${task.id}::${Math.floor(nowMs / Math.max(60_000, task.intervalMinutes * 60_000))}`;
        if (this.executedOccurrences.has(occurrenceKey)) {
          continue;
        }

        try {
          await this.executeTask(sock, task, nowMs, occurrenceKey);
          changed = true;
        } catch (err) {
          const errMsg = err instanceof Error ? err.message : 'Unknown error';
          task.retryCount = (task.retryCount ?? 0) + 1;
          task.lastExecutedAtMs = nowMs;
          task.lastResultNote = `Gagal (${task.retryCount}/${task.maxRetries ?? 2}): ${errMsg}`;
          if (task.retryCount > (task.maxRetries ?? 2)) {
            task.enabled = false;
            task.status = 'FAILED';
            this.appendHistory({
              taskId: task.id,
              taskTitle: task.title,
              targetJid: task.targetJid,
              status: 'FAILED',
              detail: task.lastResultNote,
              executedAtMs: nowMs,
            });
          }
          changed = true;
          this.logger.push('ERROR', 'SCHEDULER', `Jadwal "${task.title}" gagal: ${errMsg}`);
        }
      }

      if (changed) {
        this.saveToDisk();
      }
    } finally {
      this.tickInProgress = false;
    }
  }
}
