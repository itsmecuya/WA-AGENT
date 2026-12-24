import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { resolveSafeSubpath } from './configManager.ts';
import { resolveBaileysTargetJid } from './groupIdentity.ts';
import type { StructuredBotLogger } from './logger.ts';
import {
  computeNextRecurrenceTimestampMs,
  getZonedParts,
  parseScheduleTimestampInput,
  zonedWallTimeToEpochMs,
} from './pluginManager.ts';
import type {
  PersonalReminderChannel,
  PersonalReminderDeliveryLog,
  PersonalReminderItem,
  PersonalReminderRepeat,
  PersonalReminderTodoSnapshot,
  PersonalTodoItem,
  PersonalTodoPriority,
} from './types.ts';

interface PersistedPersonalState {
  ownerNotificationJid: string;
  defaultChannel: PersonalReminderChannel;
  timeZone: string;
  reminders: PersonalReminderItem[];
  todos: PersonalTodoItem[];
  logs: PersonalReminderDeliveryLog[];
  updatedAtMs: number;
}

const MAX_REMINDERS = 300;
const MAX_TODOS = 500;
const MAX_LOGS = 200;
const DEFAULT_TIMEZONE = 'Asia/Jakarta';

function makeId(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(5).toString('hex')}`;
}

function sanitizeTimeZone(raw: unknown): string {
  const tz = String(raw ?? '').trim() || DEFAULT_TIMEZONE;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz }).format(new Date());
    return tz;
  } catch {
    return DEFAULT_TIMEZONE;
  }
}

function sanitizeDateYmd(raw: unknown, fallback: string): string {
  const clean = String(raw ?? '').trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(clean) ? clean : fallback;
}

function sanitizeTimeHhMm(raw: unknown, fallback: string): string {
  const clean = String(raw ?? '').trim();
  const m = /^(\d{1,2}):(\d{2})$/.exec(clean);
  if (!m) return fallback;
  const hh = Number(m[1]);
  const mm = Number(m[2]);
  if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return fallback;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

function computeReminderEpochMs(
  dateYmd: string,
  timeHhMm: string,
  repeat: PersonalReminderRepeat,
  timeZone: string,
  nowMs: number
): number {
  const [yStr, mStr, dStr] = dateYmd.split('-');
  const [hStr, minStr] = timeHhMm.split(':');
  const year = Number(yStr);
  const month = Number(mStr);
  const day = Number(dStr);
  const hour = Number(hStr);
  const minute = Number(minStr);
  let target = zonedWallTimeToEpochMs(year, month, day, hour, minute, timeZone);

  if (repeat === 'DAILY' && target <= nowMs) {
    while (target <= nowMs) {
      const next = new Date(target + 24 * 3600_000);
      const p = getZonedParts(next.getTime(), timeZone);
      target = zonedWallTimeToEpochMs(p.year, p.month, p.day, hour, minute, timeZone);
    }
  } else if (repeat === 'WEEKLY' && target <= nowMs) {
    while (target <= nowMs) {
      const next = new Date(target + 7 * 24 * 3600_000);
      const p = getZonedParts(next.getTime(), timeZone);
      target = zonedWallTimeToEpochMs(p.year, p.month, p.day, hour, minute, timeZone);
    }
  } else if (repeat === 'MONTHLY' && target <= nowMs) {
    let curMonth = month;
    let curYear = year;
    for (let i = 0; i < 24 && target <= nowMs; i += 1) {
      curMonth += 1;
      if (curMonth > 12) {
        curMonth = 1;
        curYear += 1;
      }
      const maxDay = new Date(Date.UTC(curYear, curMonth, 0)).getUTCDate();
      target = zonedWallTimeToEpochMs(
        curYear,
        curMonth,
        Math.min(day, maxDay),
        hour,
        minute,
        timeZone
      );
    }
  }

  return target;
}

function advanceRecurringReminderMs(
  currentTriggerMs: number,
  repeat: PersonalReminderRepeat,
  timeZone: string,
  nowMs: number
): number {
  if (repeat === 'DAILY' || repeat === 'WEEKLY') {
    const baseParts = getZonedParts(currentTriggerMs, timeZone);
    return computeNextRecurrenceTimestampMs({
      recurrence: repeat,
      timeZone,
      hour: baseParts.hour,
      minute: baseParts.minute,
      afterMs: Math.max(currentTriggerMs, nowMs),
    });
  }
  if (repeat === 'MONTHLY') {
    const baseParts = getZonedParts(currentTriggerMs, timeZone);
    let curYear = baseParts.year;
    let curMonth = baseParts.month;
    let next = currentTriggerMs;
    for (let i = 0; i < 36 && next <= nowMs; i += 1) {
      curMonth += 1;
      if (curMonth > 12) {
        curMonth = 1;
        curYear += 1;
      }
      const maxDay = new Date(Date.UTC(curYear, curMonth, 0)).getUTCDate();
      next = zonedWallTimeToEpochMs(
        curYear,
        curMonth,
        Math.min(baseParts.day, maxDay),
        baseParts.hour,
        baseParts.minute,
        timeZone
      );
    }
    return next;
  }
  return currentTriggerMs;
}

export function parseIngatScheduleArgs(
  rawArgs: string,
  timeZone = DEFAULT_TIMEZONE,
  nowMs = Date.now()
): {
  ok: true;
  repeat: PersonalReminderRepeat;
  triggerAtMs: number;
  dateYmd: string;
  timeHhMm: string;
  message: string;
} | {
  ok: false;
  error: string;
} {
  const clean = String(rawArgs ?? '').trim();
  if (!clean) {
    return { ok: false, error: 'Masukkan waktu dan isi pengingat.' };
  }
  const tokens = clean.split(/\s+/);
  let cursor = 0;
  let repeat: PersonalReminderRepeat = 'ONCE';

  const firstLower = (tokens[0] ?? '').toLowerCase();
  if (firstLower === 'daily' || firstLower === 'harian') {
    repeat = 'DAILY';
    cursor = 1;
  } else if (firstLower === 'weekly' || firstLower === 'mingguan') {
    repeat = 'WEEKLY';
    cursor = 1;
  } else if (firstLower === 'monthly' || firstLower === 'bulanan') {
    repeat = 'MONTHLY';
    cursor = 1;
  }

  const timeToken = tokens[cursor];
  if (!timeToken) {
    return { ok: false, error: 'Format waktu pengingat belum diisi (contoh: 15:00 atau +15m).' };
  }

  let triggerAtMs = parseScheduleTimestampInput(timeToken, timeZone, nowMs);
  if (triggerAtMs === null && cursor + 1 < tokens.length && /^\d{4}-\d{2}-\d{2}$/.test(timeToken)) {
    const combined = `${timeToken}_${tokens[cursor + 1]}`;
    const combinedParsed = parseScheduleTimestampInput(combined, timeZone, nowMs);
    if (combinedParsed !== null) {
      triggerAtMs = combinedParsed;
      cursor += 1;
    }
  }

  if (triggerAtMs === null) {
    return {
      ok: false,
      error: `Waktu "${timeToken}" tidak valid. Gunakan HH:mm (misal 15:00), YYYY-MM-DD_HH:mm, atau +15m.`,
    };
  }

  const message = tokens.slice(cursor + 1).join(' ').trim();
  if (!message) {
    return { ok: false, error: 'Isi pesan pengingat tidak boleh kosong.' };
  }

  const zp = getZonedParts(triggerAtMs, timeZone);
  const dateYmd = `${zp.year}-${String(zp.month).padStart(2, '0')}-${String(zp.day).padStart(2, '0')}`;
  const timeHhMm = `${String(zp.hour).padStart(2, '0')}:${String(zp.minute).padStart(2, '0')}`;

  return {
    ok: true,
    repeat,
    triggerAtMs,
    dateYmd,
    timeHhMm,
    message,
  };
}

export class PersonalReminderTodoManager {
  private readonly filePath: string;
  private readonly botId: string;
  private readonly logger: StructuredBotLogger;
  private state: PersistedPersonalState = {
    ownerNotificationJid: '',
    defaultChannel: 'BOTH',
    timeZone: DEFAULT_TIMEZONE,
    reminders: [],
    todos: [],
    logs: [],
    updatedAtMs: Date.now(),
  };

  constructor(storageRootDir: string, botId: string, logger: StructuredBotLogger) {
    const resolvedRoot = path.resolve(storageRootDir);
    fs.mkdirSync(resolvedRoot, { recursive: true });
    this.filePath = resolveSafeSubpath(resolvedRoot, 'personal_reminders_todos.json');
    this.botId = botId;
    this.logger = logger;
    this.loadFromDisk();
  }

  private loadFromDisk(): void {
    if (!fs.existsSync(this.filePath)) {
      this.saveToDisk();
      return;
    }
    try {
      const parsed = JSON.parse(
        fs.readFileSync(this.filePath, 'utf8')
      ) as Partial<PersistedPersonalState>;
      this.state = {
        ownerNotificationJid:
          typeof parsed.ownerNotificationJid === 'string'
            ? resolveBaileysTargetJid(parsed.ownerNotificationJid)
            : '',
        defaultChannel:
          parsed.defaultChannel === 'WHATSAPP_OWNER' ||
          parsed.defaultChannel === 'ANDROID_LOCAL' ||
          parsed.defaultChannel === 'BOTH'
            ? parsed.defaultChannel
            : 'BOTH',
        timeZone: sanitizeTimeZone(parsed.timeZone),
        reminders: Array.isArray(parsed.reminders) ? parsed.reminders.slice(0, MAX_REMINDERS) : [],
        todos: Array.isArray(parsed.todos) ? parsed.todos.slice(0, MAX_TODOS) : [],
        logs: Array.isArray(parsed.logs) ? parsed.logs.slice(0, MAX_LOGS) : [],
        updatedAtMs: typeof parsed.updatedAtMs === 'number' ? parsed.updatedAtMs : Date.now(),
      };
    } catch {
      this.state = {
        ownerNotificationJid: '',
        defaultChannel: 'BOTH',
        timeZone: DEFAULT_TIMEZONE,
        reminders: [],
        todos: [],
        logs: [],
        updatedAtMs: Date.now(),
      };
    }
  }

  private saveToDisk(): void {
    const tmp = `${this.filePath}.tmp`;
    const payload: PersistedPersonalState = {
      ...this.state,
      reminders: this.state.reminders.slice(0, MAX_REMINDERS),
      todos: this.state.todos.slice(0, MAX_TODOS),
      logs: this.state.logs.slice(0, MAX_LOGS),
    };
    fs.writeFileSync(tmp, JSON.stringify(payload, null, 2), 'utf8');
    fs.renameSync(tmp, this.filePath);
  }

  getSnapshot(): PersonalReminderTodoSnapshot {
    return {
      botId: this.botId,
      ownerNotificationJid: this.state.ownerNotificationJid,
      defaultChannel: this.state.defaultChannel,
      timeZone: this.state.timeZone,
      reminders: this.state.reminders.map((r) => ({ ...r })),
      todos: this.state.todos.map((t) => ({ ...t })),
      logs: this.state.logs.map((l) => ({ ...l })),
      updatedAtMs: this.state.updatedAtMs,
    };
  }

  replaceAll(raw: unknown): PersonalReminderTodoSnapshot {
    if (!raw || typeof raw !== 'object') return this.getSnapshot();
    const data = raw as Partial<PersistedPersonalState>;
    this.state = {
      ownerNotificationJid:
        typeof data.ownerNotificationJid === 'string'
          ? resolveBaileysTargetJid(data.ownerNotificationJid)
          : this.state.ownerNotificationJid,
      defaultChannel:
        data.defaultChannel === 'WHATSAPP_OWNER' ||
        data.defaultChannel === 'ANDROID_LOCAL' ||
        data.defaultChannel === 'BOTH'
          ? data.defaultChannel
          : this.state.defaultChannel,
      timeZone: sanitizeTimeZone(data.timeZone ?? this.state.timeZone),
      reminders: Array.isArray(data.reminders)
        ? data.reminders.slice(0, MAX_REMINDERS)
        : this.state.reminders,
      todos: Array.isArray(data.todos) ? data.todos.slice(0, MAX_TODOS) : this.state.todos,
      logs: Array.isArray(data.logs) ? data.logs.slice(0, MAX_LOGS) : this.state.logs,
      updatedAtMs: Date.now(),
    };
    this.saveToDisk();
    return this.getSnapshot();
  }

  updateSettings(patch: {
    ownerNotificationJid?: string;
    defaultChannel?: PersonalReminderChannel;
    timeZone?: string;
  }): PersonalReminderTodoSnapshot {
    if (typeof patch.ownerNotificationJid === 'string') {
      const trimmed = patch.ownerNotificationJid.trim();
      this.state.ownerNotificationJid = trimmed ? resolveBaileysTargetJid(trimmed) : '';
    }
    if (
      patch.defaultChannel === 'WHATSAPP_OWNER' ||
      patch.defaultChannel === 'ANDROID_LOCAL' ||
      patch.defaultChannel === 'BOTH'
    ) {
      this.state.defaultChannel = patch.defaultChannel;
    }
    if (typeof patch.timeZone === 'string' && patch.timeZone.trim()) {
      this.state.timeZone = sanitizeTimeZone(patch.timeZone);
    }
    this.state.updatedAtMs = Date.now();
    this.saveToDisk();
    this.logger.push('INFO', 'SCHEDULER', 'Pengaturan Personal Reminder & To-Do diperbarui.');
    return this.getSnapshot();
  }

  upsertReminder(
    input: {
      id?: string;
      title?: string;
      message: string;
      scheduleDateYmd?: string;
      scheduleTimeHhMm?: string;
      nextTriggerAtMs?: number;
      repeat?: PersonalReminderRepeat;
      timeZone?: string;
      channel?: PersonalReminderChannel;
      targetJid?: string;
      snoozeMinutesDefault?: number;
      source?: 'DASHBOARD' | 'WHATSAPP';
    },
    nowMs = Date.now()
  ): PersonalReminderItem {
    const rawMsg = String(input.message ?? '').trim();
    const rawTitle = String(input.title ?? '').trim();
    const cleanMessage = (rawMsg || rawTitle).slice(0, 1000);
    if (!cleanMessage) {
      throw new Error('Judul atau isi pengingat wajib diisi.');
    }
    const cleanTitle =
      rawTitle.slice(0, 100) ||
      cleanMessage.split(/\r?\n/)[0].slice(0, 64);

    const existingIdx = input.id ? this.state.reminders.findIndex((r) => r.id === input.id) : -1;
    const prev = existingIdx >= 0 ? this.state.reminders[existingIdx] : null;
    const tz = sanitizeTimeZone(input.timeZone ?? prev?.timeZone ?? this.state.timeZone);
    const repeat: PersonalReminderRepeat =
      input.repeat === 'DAILY' ||
      input.repeat === 'WEEKLY' ||
      input.repeat === 'MONTHLY' ||
      input.repeat === 'ONCE'
        ? input.repeat
        : prev?.repeat ?? 'ONCE';

    const nowParts = getZonedParts(nowMs, tz);
    const todayYmd = `${nowParts.year}-${String(nowParts.month).padStart(2, '0')}-${String(nowParts.day).padStart(2, '0')}`;
    const defaultHhMm = `${String(nowParts.hour).padStart(2, '0')}:${String(nowParts.minute).padStart(2, '0')}`;

    let dateYmd = sanitizeDateYmd(input.scheduleDateYmd, prev?.scheduleDateYmd ?? todayYmd);
    let timeHhMm = sanitizeTimeHhMm(input.scheduleTimeHhMm, prev?.scheduleTimeHhMm ?? defaultHhMm);
    let nextTriggerAtMs: number;

    if (typeof input.nextTriggerAtMs === 'number' && Number.isFinite(input.nextTriggerAtMs) && input.nextTriggerAtMs > 0) {
      nextTriggerAtMs = Math.floor(input.nextTriggerAtMs);
      const p = getZonedParts(nextTriggerAtMs, tz);
      dateYmd = `${p.year}-${String(p.month).padStart(2, '0')}-${String(p.day).padStart(2, '0')}`;
      timeHhMm = `${String(p.hour).padStart(2, '0')}:${String(p.minute).padStart(2, '0')}`;
    } else {
      nextTriggerAtMs = computeReminderEpochMs(dateYmd, timeHhMm, repeat, tz, nowMs);
    }

    const channel: PersonalReminderChannel =
      input.channel === 'WHATSAPP_OWNER' ||
      input.channel === 'ANDROID_LOCAL' ||
      input.channel === 'BOTH'
        ? input.channel
        : prev?.channel ?? this.state.defaultChannel;

    const rawTarget =
      typeof input.targetJid === 'string'
        ? input.targetJid.trim()
        : prev?.targetJid ?? '';
    const targetJid = rawTarget ? resolveBaileysTargetJid(rawTarget) : '';
    const snoozeMinutesDefault = Math.max(
      1,
      Math.min(1440, Math.floor(Number(input.snoozeMinutesDefault ?? prev?.snoozeMinutesDefault) || 10))
    );

    const item: PersonalReminderItem = {
      id: prev?.id ?? makeId('prem'),
      title: cleanTitle,
      message: cleanMessage,
      scheduleDateYmd: dateYmd,
      scheduleTimeHhMm: timeHhMm,
      nextTriggerAtMs,
      repeat,
      timeZone: tz,
      channel,
      targetJid,
      status: 'ACTIVE',
      snoozedUntilMs: null,
      snoozeMinutesDefault,
      lastTriggeredKey: prev?.lastTriggeredKey ?? null,
      lastTriggeredAtMs: prev?.lastTriggeredAtMs ?? null,
      triggerCount: prev?.triggerCount ?? 0,
      source: input.source ?? prev?.source ?? 'DASHBOARD',
      createdAtMs: prev?.createdAtMs ?? nowMs,
      updatedAtMs: nowMs,
    };

    if (existingIdx >= 0) {
      this.state.reminders[existingIdx] = item;
    } else {
      this.state.reminders = [item, ...this.state.reminders].slice(0, MAX_REMINDERS);
    }
    this.state.updatedAtMs = nowMs;
    this.saveToDisk();
    this.logger.push(
      'INFO',
      'SCHEDULER',
      `Pengingat pribadi "${item.title}" disimpan (${item.scheduleDateYmd} ${item.scheduleTimeHhMm} ${item.timeZone}, ${item.repeat}).`
    );
    return { ...item };
  }

  private findReminderIndex(idOrIndex: string): number {
    const clean = idOrIndex.trim();
    const byId = this.state.reminders.findIndex((r) => r.id === clean);
    if (byId >= 0) return byId;
    if (/^\d+$/.test(clean)) {
      const idx = Number(clean) - 1;
      const activeList = this.state.reminders.filter((r) => r.status !== 'COMPLETED');
      if (idx >= 0 && idx < activeList.length) {
        return this.state.reminders.findIndex((r) => r.id === activeList[idx].id);
      }
    }
    return -1;
  }

  snoozeReminder(
    idOrIndex: string,
    minutes?: number,
    nowMs = Date.now()
  ): PersonalReminderItem {
    const idx = this.findReminderIndex(idOrIndex);
    if (idx < 0) {
      throw new Error(`Pengingat "${idOrIndex}" tidak ditemukan.`);
    }
    const prev = this.state.reminders[idx];
    const snoozeMins = Math.max(
      1,
      Math.min(1440, Math.floor(Number(minutes ?? prev.snoozeMinutesDefault) || 10))
    );
    const snoozedUntilMs = nowMs + snoozeMins * 60_000;
    const p = getZonedParts(snoozedUntilMs, prev.timeZone);
    const updated: PersonalReminderItem = {
      ...prev,
      status: 'SNOOZED',
      snoozedUntilMs,
      nextTriggerAtMs: snoozedUntilMs,
      scheduleDateYmd: `${p.year}-${String(p.month).padStart(2, '0')}-${String(p.day).padStart(2, '0')}`,
      scheduleTimeHhMm: `${String(p.hour).padStart(2, '0')}:${String(p.minute).padStart(2, '0')}`,
      updatedAtMs: nowMs,
    };
    this.state.reminders[idx] = updated;
    this.state.updatedAtMs = nowMs;
    this.saveToDisk();
    this.logger.push(
      'INFO',
      'SCHEDULER',
      `Pengingat "${updated.title}" ditunda (snooze) ${snoozeMins} menit.`
    );
    return { ...updated };
  }

  completeReminder(idOrIndex: string, nowMs = Date.now()): PersonalReminderItem {
    const idx = this.findReminderIndex(idOrIndex);
    if (idx < 0) {
      throw new Error(`Pengingat "${idOrIndex}" tidak ditemukan.`);
    }
    const updated: PersonalReminderItem = {
      ...this.state.reminders[idx],
      status: 'COMPLETED',
      snoozedUntilMs: null,
      updatedAtMs: nowMs,
    };
    this.state.reminders[idx] = updated;
    this.state.updatedAtMs = nowMs;
    this.saveToDisk();
    return { ...updated };
  }

  reactivateReminder(idOrIndex: string, nowMs = Date.now()): PersonalReminderItem {
    const idx = this.findReminderIndex(idOrIndex);
    if (idx < 0) {
      throw new Error(`Pengingat "${idOrIndex}" tidak ditemukan.`);
    }
    const prev = this.state.reminders[idx];
    const nextMs = computeReminderEpochMs(
      prev.scheduleDateYmd,
      prev.scheduleTimeHhMm,
      prev.repeat,
      prev.timeZone,
      nowMs
    );
    const updated: PersonalReminderItem = {
      ...prev,
      status: 'ACTIVE',
      snoozedUntilMs: null,
      nextTriggerAtMs: nextMs,
      updatedAtMs: nowMs,
    };
    this.state.reminders[idx] = updated;
    this.state.updatedAtMs = nowMs;
    this.saveToDisk();
    return { ...updated };
  }

  deleteReminder(idOrIndex: string): boolean {
    const idx = this.findReminderIndex(idOrIndex);
    if (idx < 0) return false;
    this.state.reminders.splice(idx, 1);
    this.state.updatedAtMs = Date.now();
    this.saveToDisk();
    return true;
  }

  evaluateDueReminders(nowMs = Date.now()): PersonalReminderItem[] {
    const due: PersonalReminderItem[] = [];
    let dirty = false;

    for (let i = 0; i < this.state.reminders.length; i += 1) {
      const rem = this.state.reminders[i];
      if (rem.status === 'COMPLETED') continue;
      if (!Number.isFinite(rem.nextTriggerAtMs) || rem.nextTriggerAtMs <= 0) continue;
      if (nowMs < rem.nextTriggerAtMs) continue;

      const slotKey = `${rem.id}:${rem.nextTriggerAtMs}`;
      if (rem.lastTriggeredKey === slotKey) {
        continue;
      }

      const snapshotBeforeAdvance: PersonalReminderItem = { ...rem };
      const isRecurring =
        rem.repeat === 'DAILY' || rem.repeat === 'WEEKLY' || rem.repeat === 'MONTHLY';

      if (isRecurring) {
        const nextMs = advanceRecurringReminderMs(
          rem.nextTriggerAtMs,
          rem.repeat,
          rem.timeZone,
          nowMs
        );
        const p = getZonedParts(nextMs, rem.timeZone);
        this.state.reminders[i] = {
          ...rem,
          status: 'ACTIVE',
          snoozedUntilMs: null,
          nextTriggerAtMs: nextMs,
          scheduleDateYmd: `${p.year}-${String(p.month).padStart(2, '0')}-${String(p.day).padStart(2, '0')}`,
          scheduleTimeHhMm: `${String(p.hour).padStart(2, '0')}:${String(p.minute).padStart(2, '0')}`,
          lastTriggeredKey: slotKey,
          lastTriggeredAtMs: nowMs,
          triggerCount: (rem.triggerCount ?? 0) + 1,
          updatedAtMs: nowMs,
        };
      } else {
        this.state.reminders[i] = {
          ...rem,
          status: 'COMPLETED',
          snoozedUntilMs: null,
          lastTriggeredKey: slotKey,
          lastTriggeredAtMs: nowMs,
          triggerCount: (rem.triggerCount ?? 0) + 1,
          updatedAtMs: nowMs,
        };
      }

      due.push(snapshotBeforeAdvance);
      dirty = true;
    }

    if (dirty) {
      this.state.updatedAtMs = nowMs;
      this.saveToDisk();
    }
    return due;
  }

  recordDeliveryLog(entry: Omit<PersonalReminderDeliveryLog, 'id'>): void {
    const rec: PersonalReminderDeliveryLog = {
      id: makeId('plog'),
      ...entry,
    };
    this.state.logs = [rec, ...this.state.logs].slice(0, MAX_LOGS);
    this.state.updatedAtMs = Date.now();
    this.saveToDisk();
  }

  clearLogs(): PersonalReminderTodoSnapshot {
    this.state.logs = [];
    this.state.updatedAtMs = Date.now();
    this.saveToDisk();
    return this.getSnapshot();
  }

  listActiveAlarmDescriptors(nowMs = Date.now()): Array<{
    alarmId: string;
    reminderId: string;
    title: string;
    message: string;
    triggerAtMs: number;
    repeat: PersonalReminderRepeat;
  }> {
    return this.state.reminders
      .filter(
        (r) =>
          r.status !== 'COMPLETED' &&
          (r.channel === 'ANDROID_LOCAL' || r.channel === 'BOTH') &&
          r.nextTriggerAtMs > nowMs - 60_000
      )
      .map((r) => ({
        alarmId: `personal_rem_${r.id}`,
        reminderId: r.id,
        title: r.title,
        message: r.message,
        triggerAtMs: Math.max(nowMs + 1000, r.nextTriggerAtMs),
        repeat: r.repeat,
      }));
  }

  // ── Personal To-Do ───────────────────────────────────────────────────────────

  upsertTodo(
    input: {
      id?: string;
      title: string;
      notes?: string;
      priority?: PersonalTodoPriority;
      dueDateYmd?: string;
      dueTimeHhMm?: string;
      completed?: boolean;
      source?: 'DASHBOARD' | 'WHATSAPP';
    },
    nowMs = Date.now()
  ): PersonalTodoItem {
    const cleanTitle = String(input.title ?? '').trim().slice(0, 160);
    if (!cleanTitle) {
      throw new Error('Judul tugas to-do wajib diisi.');
    }

    const existingIdx = input.id ? this.state.todos.findIndex((t) => t.id === input.id) : -1;
    const prev = existingIdx >= 0 ? this.state.todos[existingIdx] : null;
    const priority: PersonalTodoPriority =
      input.priority === 'LOW' || input.priority === 'HIGH' || input.priority === 'NORMAL'
        ? input.priority
        : prev?.priority ?? 'NORMAL';
    const completed =
      typeof input.completed === 'boolean' ? input.completed : prev?.completed ?? false;

    const item: PersonalTodoItem = {
      id: prev?.id ?? makeId('ptodo'),
      title: cleanTitle,
      notes:
        typeof input.notes === 'string'
          ? input.notes.trim().slice(0, 800)
          : prev?.notes ?? '',
      priority,
      dueDateYmd:
        input.dueDateYmd !== undefined
          ? sanitizeDateYmd(input.dueDateYmd, '')
          : prev?.dueDateYmd ?? '',
      dueTimeHhMm:
        input.dueTimeHhMm !== undefined
          ? sanitizeTimeHhMm(input.dueTimeHhMm, '')
          : prev?.dueTimeHhMm ?? '',
      completed,
      completedAtMs: completed ? prev?.completedAtMs ?? nowMs : null,
      source: input.source ?? prev?.source ?? 'DASHBOARD',
      createdAtMs: prev?.createdAtMs ?? nowMs,
      updatedAtMs: nowMs,
    };

    if (existingIdx >= 0) {
      this.state.todos[existingIdx] = item;
    } else {
      this.state.todos = [item, ...this.state.todos].slice(0, MAX_TODOS);
    }
    this.state.updatedAtMs = nowMs;
    this.saveToDisk();
    this.logger.push('INFO', 'SYSTEM', `To-Do pribadi disimpan: "${item.title}".`);
    return { ...item };
  }

  private findTodoIndex(idOrIndex: string): number {
    const clean = idOrIndex.trim();
    const byId = this.state.todos.findIndex((t) => t.id === clean);
    if (byId >= 0) return byId;
    if (/^\d+$/.test(clean)) {
      const idx = Number(clean) - 1;
      const activeList = this.state.todos.filter((t) => !t.completed);
      if (idx >= 0 && idx < activeList.length) {
        return this.state.todos.findIndex((t) => t.id === activeList[idx].id);
      }
    }
    return -1;
  }

  toggleTodo(idOrIndex: string, forceCompleted?: boolean, nowMs = Date.now()): PersonalTodoItem {
    const idx = this.findTodoIndex(idOrIndex);
    if (idx < 0) {
      throw new Error(`To-Do "${idOrIndex}" tidak ditemukan.`);
    }
    const prev = this.state.todos[idx];
    const completed = typeof forceCompleted === 'boolean' ? forceCompleted : !prev.completed;
    const updated: PersonalTodoItem = {
      ...prev,
      completed,
      completedAtMs: completed ? nowMs : null,
      updatedAtMs: nowMs,
    };
    this.state.todos[idx] = updated;
    this.state.updatedAtMs = nowMs;
    this.saveToDisk();
    return { ...updated };
  }

  deleteTodo(idOrIndex: string): boolean {
    const idx = this.findTodoIndex(idOrIndex);
    if (idx < 0) return false;
    this.state.todos.splice(idx, 1);
    this.state.updatedAtMs = Date.now();
    this.saveToDisk();
    return true;
  }

  clearCompletedTodos(): number {
    const before = this.state.todos.length;
    this.state.todos = this.state.todos.filter((t) => !t.completed);
    const removed = before - this.state.todos.length;
    if (removed > 0) {
      this.state.updatedAtMs = Date.now();
      this.saveToDisk();
    }
    return removed;
  }
}
