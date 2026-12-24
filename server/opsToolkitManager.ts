import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { resolveSafeSubpath } from './configManager.ts';
import {
  canonicalizeGroupParticipantId,
  isSameChatTarget,
  resolveBaileysTargetJid,
} from './groupIdentity.ts';
import type { StructuredBotLogger } from './logger.ts';
import type {
  AndroidThermalStatus,
  CashEntry,
  CashEntryType,
  CashSummary,
  DeviceHealthAlertResult,
  DeviceHealthSettings,
  DeviceHealthSnapshot,
  InteractiveReminderConfirmation,
  InteractiveReminderItem,
  InteractiveReminderKind,
  InteractiveReminderRepeat,
  OpsToolkitSnapshot,
  ThermalState,
} from './types.ts';

export function sanitizeAndroidThermalStatus(raw: unknown): AndroidThermalStatus {
  const upper = String(raw ?? '')
    .trim()
    .toUpperCase();
  if (
    upper === 'NONE' ||
    upper === 'LIGHT' ||
    upper === 'MODERATE' ||
    upper === 'SEVERE' ||
    upper === 'CRITICAL' ||
    upper === 'EMERGENCY' ||
    upper === 'SHUTDOWN'
  ) {
    return upper;
  }
  return 'UNKNOWN';
}

function androidThermalSeverityRank(status: AndroidThermalStatus): number {
  switch (status) {
    case 'CRITICAL':
    case 'EMERGENCY':
    case 'SHUTDOWN':
      return 3;
    case 'SEVERE':
      return 2;
    case 'MODERATE':
      return 1;
    default:
      return 0;
  }
}

export function computeNextThermalState(
  prevState: ThermalState,
  temperatureC: number,
  androidStatus: AndroidThermalStatus = 'UNKNOWN'
): ThermalState {
  const rank = androidThermalSeverityRank(androidStatus);
  const temp = Number.isFinite(temperatureC) ? temperatureC : 32;

  if (rank >= 3 || temp >= 47.0 || (prevState === 'CRITICAL' && temp >= 45.5)) {
    return 'CRITICAL';
  }
  if (
    rank >= 2 ||
    temp >= 44.0 ||
    ((prevState === 'HIGH' || prevState === 'CRITICAL') && temp >= 42.5)
  ) {
    return 'HIGH';
  }
  if (rank >= 1 || temp >= 41.0 || (prevState !== 'NORMAL' && temp >= 39.5)) {
    return 'MODERATE';
  }
  return 'NORMAL';
}

interface PersistedOpsState {
  cashEntries: CashEntry[];
  deviceHealthSettings: DeviceHealthSettings;
  lastDeviceHealth: DeviceHealthSnapshot | null;
  reminders: InteractiveReminderItem[];
}

const DEFAULT_DEVICE_HEALTH_SETTINGS: DeviceHealthSettings = {
  enabled: false,
  minBatteryPercent: 20,
  maxTemperatureC: 42,
  notifyOnDisconnectSpike: true,
  disconnectSpikeCount: 3,
  disconnectWindowMinutes: 15,
  cooldownMinutes: 30,
  lastLowBatteryAlertMs: null,
  lastHighTempAlertMs: null,
  lastDisconnectSpikeAlertMs: null,
};

function makeId(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(5).toString('hex')}`;
}

function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  const n = Math.floor(Number(value));
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function sanitizeTimeHhMm(raw: unknown, fallback: string): string {
  const s = String(raw ?? '').trim();
  const m = /^(\d{1,2}):(\d{2})$/.exec(s);
  if (!m) return fallback;
  const hh = Number(m[1]);
  const mm = Number(m[2]);
  if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return fallback;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

function sanitizeDateYmd(raw: unknown, fallback: string): string {
  const s = String(raw ?? '').trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  return fallback;
}

function sanitizeTargetJid(raw: string): string {
  return resolveBaileysTargetJid(raw).slice(0, 120);
}

/**
 * Formula-injection safe CSV cell formatter (OWASP recommendation).
 * Prefixes a single quote before cells starting with =, +, -, @, tab, or CR.
 */
export function escapeCsvCellSafe(raw: unknown): string {
  let text = String(raw ?? '');
  if (/^[=+\-@\t\r]/.test(text)) {
    text = `'${text}`;
  }
  text = text.replace(/\r?\n/g, ' ');
  if (/[",]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

function getLocalParts(nowMs: number, offsetMinutes: number): {
  ymd: string;
  ym: string;
  md: string;
  dayOfMonth: number;
  hhmm: string;
} {
  const d = new Date(nowMs + offsetMinutes * 60_000);
  const yyyy = d.getUTCFullYear();
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(d.getUTCDate()).padStart(2, '0');
  const hh = String(d.getUTCHours()).padStart(2, '0');
  const min = String(d.getUTCMinutes()).padStart(2, '0');
  return {
    ymd: `${yyyy}-${mm}-${dd}`,
    ym: `${yyyy}-${mm}`,
    md: `${mm}-${dd}`,
    dayOfMonth: d.getUTCDate(),
    hhmm: `${hh}:${min}`,
  };
}

export function formatRupiah(amount: number): string {
  const rounded = Math.round(Number(amount) || 0);
  const sign = rounded < 0 ? '-' : '';
  const abs = Math.abs(rounded).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${sign}Rp${abs}`;
}

export class OpsToolkitManager {
  private readonly filePath: string;
  private readonly logger: StructuredBotLogger;
  private cashEntries: CashEntry[] = [];
  private deviceHealthSettings: DeviceHealthSettings = { ...DEFAULT_DEVICE_HEALTH_SETTINGS };
  private lastDeviceHealth: DeviceHealthSnapshot | null = null;
  private reminders: InteractiveReminderItem[] = [];
  private disconnectTimestamps: number[] = [];

  constructor(storageRootDir: string, logger: StructuredBotLogger) {
    const resolvedRoot = path.resolve(storageRootDir);
    fs.mkdirSync(resolvedRoot, { recursive: true });
    this.filePath = resolveSafeSubpath(resolvedRoot, 'ops-toolkit.json');
    this.logger = logger;
    this.load();
  }

  private load(): void {
    if (!fs.existsSync(this.filePath)) {
      this.save();
      return;
    }
    try {
      const parsed = JSON.parse(fs.readFileSync(this.filePath, 'utf8')) as Partial<PersistedOpsState>;
      this.cashEntries = Array.isArray(parsed.cashEntries)
        ? parsed.cashEntries.slice(0, 2000)
        : [];
      this.deviceHealthSettings = {
        ...DEFAULT_DEVICE_HEALTH_SETTINGS,
        ...(parsed.deviceHealthSettings ?? {}),
      };
      this.lastDeviceHealth = parsed.lastDeviceHealth ?? null;
      this.reminders = Array.isArray(parsed.reminders)
        ? parsed.reminders.slice(0, 300)
        : [];
    } catch {
      this.cashEntries = [];
      this.deviceHealthSettings = { ...DEFAULT_DEVICE_HEALTH_SETTINGS };
      this.lastDeviceHealth = null;
      this.reminders = [];
    }
  }

  private save(): void {
    const payload: PersistedOpsState = {
      cashEntries: this.cashEntries.slice(0, 2000),
      deviceHealthSettings: this.deviceHealthSettings,
      lastDeviceHealth: this.lastDeviceHealth,
      reminders: this.reminders.slice(0, 300),
    };
    const tmp = `${this.filePath}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(payload, null, 2), 'utf8');
    fs.renameSync(tmp, this.filePath);
  }

  // ── Cashbook & Order Tracker ────────────────────────────────────────────────

  addCashEntry(input: {
    type: CashEntryType;
    amount: number;
    category?: string;
    note?: string;
    source?: 'WA' | 'DASHBOARD';
    createdAtMs?: number;
  }): CashEntry {
    const type: CashEntryType = input.type === 'OUT' ? 'OUT' : 'IN';
    const amount = Math.round(Number(input.amount));
    if (!Number.isFinite(amount) || amount <= 0 || amount > 1_000_000_000_000) {
      throw new Error('Nominal kas harus berupa angka positif yang valid.');
    }
    const category = String(input.category ?? (type === 'IN' ? 'Order' : 'Operasional'))
      .trim()
      .slice(0, 48) || (type === 'IN' ? 'Order' : 'Operasional');
    const note = String(input.note ?? '').trim().slice(0, 240);
    const entry: CashEntry = {
      id: makeId('kas'),
      type,
      amount,
      category,
      note,
      source: input.source === 'WA' ? 'WA' : 'DASHBOARD',
      createdAtMs: Number.isFinite(input.createdAtMs) ? Number(input.createdAtMs) : Date.now(),
    };
    this.cashEntries = [entry, ...this.cashEntries].slice(0, 2000);
    this.save();
    this.logger.push(
      'INFO',
      'SYSTEM',
      `Kas dicatat (${entry.type} ${formatRupiah(entry.amount)} — ${entry.category}).`
    );
    return { ...entry };
  }

  deleteCashEntry(id: string): boolean {
    const before = this.cashEntries.length;
    this.cashEntries = this.cashEntries.filter((e) => e.id !== id);
    if (this.cashEntries.length !== before) {
      this.save();
      return true;
    }
    return false;
  }

  listCashEntries(limit = 200): CashEntry[] {
    return this.cashEntries.slice(0, clampInt(limit, 1, 2000, 200)).map((e) => ({ ...e }));
  }

  getCashSummary(
    period: 'today' | 'month' | 'all' = 'today',
    timezoneOffsetMinutes = 420,
    nowMs = Date.now()
  ): CashSummary {
    const nowParts = getLocalParts(nowMs, timezoneOffsetMinutes);
    const filtered = this.cashEntries.filter((entry) => {
      if (period === 'all') return true;
      const parts = getLocalParts(entry.createdAtMs, timezoneOffsetMinutes);
      if (period === 'today') return parts.ymd === nowParts.ymd;
      return parts.ym === nowParts.ym;
    });

    let totalIn = 0;
    let totalOut = 0;
    for (const item of filtered) {
      if (item.type === 'IN') totalIn += item.amount;
      else totalOut += item.amount;
    }

    return {
      period,
      totalIn,
      totalOut,
      balance: totalIn - totalOut,
      count: filtered.length,
    };
  }

  exportCashCsv(timezoneOffsetMinutes = 420): string {
    const header = ['ID', 'Tanggal', 'Jam', 'Tipe', 'Nominal', 'Kategori', 'Catatan', 'Sumber'].join(',');
    const rows = this.cashEntries.map((entry) => {
      const parts = getLocalParts(entry.createdAtMs, timezoneOffsetMinutes);
      return [
        escapeCsvCellSafe(entry.id),
        escapeCsvCellSafe(parts.ymd),
        escapeCsvCellSafe(parts.hhmm),
        escapeCsvCellSafe(entry.type === 'IN' ? 'MASUK' : 'KELUAR'),
        escapeCsvCellSafe(entry.amount),
        escapeCsvCellSafe(entry.category),
        escapeCsvCellSafe(entry.note),
        escapeCsvCellSafe(entry.source),
      ].join(',');
    });
    return [header, ...rows].join('\n');
  }

  // ── Device Health Monitor (Battery, Temp, Disconnect Spike) ─────────────────

  getHealthSettings(): DeviceHealthSettings {
    return { ...this.deviceHealthSettings };
  }

  updateHealthSettings(patch: Partial<DeviceHealthSettings>): DeviceHealthSettings {
    this.deviceHealthSettings = {
      ...this.deviceHealthSettings,
      enabled: patch.enabled !== undefined ? Boolean(patch.enabled) : this.deviceHealthSettings.enabled,
      minBatteryPercent: clampInt(
        patch.minBatteryPercent,
        5,
        80,
        this.deviceHealthSettings.minBatteryPercent
      ),
      maxTemperatureC: clampInt(
        patch.maxTemperatureC,
        30,
        65,
        this.deviceHealthSettings.maxTemperatureC
      ),
      notifyOnDisconnectSpike:
        patch.notifyOnDisconnectSpike !== undefined
          ? Boolean(patch.notifyOnDisconnectSpike)
          : this.deviceHealthSettings.notifyOnDisconnectSpike,
      disconnectSpikeCount: clampInt(
        patch.disconnectSpikeCount,
        2,
        20,
        this.deviceHealthSettings.disconnectSpikeCount
      ),
      disconnectWindowMinutes: clampInt(
        patch.disconnectWindowMinutes,
        5,
        120,
        this.deviceHealthSettings.disconnectWindowMinutes
      ),
      cooldownMinutes: clampInt(
        patch.cooldownMinutes,
        5,
        360,
        this.deviceHealthSettings.cooldownMinutes
      ),
    };
    this.save();
    return this.getHealthSettings();
  }

  evaluateDeviceHealth(input: {
    batteryPercent: number;
    isCharging: boolean;
    temperatureC: number;
    thermalStatus?: unknown;
    thermalStatusCode?: number;
    source?: 'ANDROID' | 'MANUAL_TEST';
    nowMs?: number;
  }): DeviceHealthAlertResult {
    const now = Number.isFinite(input.nowMs) ? Number(input.nowMs) : Date.now();
    const batteryPercent = Math.max(0, Math.min(100, Math.round(Number(input.batteryPercent) || 0)));
    const temperatureC = Math.max(-10, Math.min(99, Number((Number(input.temperatureC) || 0).toFixed(1))));
    const isCharging = Boolean(input.isCharging);
    const androidThermalStatus = sanitizeAndroidThermalStatus(input.thermalStatus);
    const prevThermalState: ThermalState = this.lastDeviceHealth?.thermalState ?? 'NORMAL';
    const nextThermalState = computeNextThermalState(prevThermalState, temperatureC, androidThermalStatus);

    this.lastDeviceHealth = {
      batteryPercent,
      isCharging,
      temperatureC,
      source: input.source === 'MANUAL_TEST' ? 'MANUAL_TEST' : 'ANDROID',
      thermalStatus: androidThermalStatus,
      thermalStatusCode:
        typeof input.thermalStatusCode === 'number' && Number.isFinite(input.thermalStatusCode)
          ? Math.floor(input.thermalStatusCode)
          : undefined,
      thermalState: nextThermalState,
      updatedAtMs: now,
    };

    const alerts: string[] = [];
    const s = this.deviceHealthSettings;
    const cooldownMs = s.cooldownMinutes * 60_000;
    const isManualTest = input.source === 'MANUAL_TEST';

    if (s.enabled || isManualTest) {
      if (!isCharging && batteryPercent <= s.minBatteryPercent) {
        const last = s.lastLowBatteryAlertMs ?? 0;
        if (isManualTest || now - last >= cooldownMs) {
          alerts.push(
            `🔋 *Baterai HP Rendah:* ${batteryPercent}% (tidak sedang dicas, batas ${s.minBatteryPercent}%). Segera hubungkan charger agar bot CUYARA tetap aktif.`
          );
          if (!isManualTest) s.lastLowBatteryAlertMs = now;
        }
      }

      if (temperatureC >= s.maxTemperatureC) {
        const last = s.lastHighTempAlertMs ?? 0;
        if (isManualTest || now - last >= cooldownMs) {
          alerts.push(
            `🌡️ *Suhu HP Tinggi:* ${temperatureC}°C (batas ${s.maxTemperatureC}°C). Pastikan ventilasi aman / hindari panas berlebih.`
          );
          if (!isManualTest) s.lastHighTempAlertMs = now;
        }
      }
    }

    this.save();
    return {
      snapshot: { ...this.lastDeviceHealth },
      alerts,
    };
  }

  recordDisconnect(nowMs = Date.now()): void {
    const windowMs = this.deviceHealthSettings.disconnectWindowMinutes * 60_000;
    this.disconnectTimestamps = this.disconnectTimestamps.filter((ts) => nowMs - ts <= windowMs);
    this.disconnectTimestamps.push(nowMs);
  }

  checkDisconnectSpike(nowMs = Date.now()): string | null {
    const s = this.deviceHealthSettings;
    if (!s.enabled || !s.notifyOnDisconnectSpike) return null;
    const windowMs = s.disconnectWindowMinutes * 60_000;
    this.disconnectTimestamps = this.disconnectTimestamps.filter((ts) => nowMs - ts <= windowMs);
    if (this.disconnectTimestamps.length < s.disconnectSpikeCount) return null;
    const cooldownMs = s.cooldownMinutes * 60_000;
    if (s.lastDisconnectSpikeAlertMs && nowMs - s.lastDisconnectSpikeAlertMs < cooldownMs) {
      return null;
    }
    s.lastDisconnectSpikeAlertMs = nowMs;
    this.save();
    return `📡 *Peringatan Koneksi Tidak Stabil:* Bot terputus ${this.disconnectTimestamps.length}x dalam ${s.disconnectWindowMinutes} menit terakhir dan baru saja berhasil tersambung ulang otomatis.`;
  }

  // ── Interactive Reminders (Bill, Birthday, Group Attendance) ────────────────

  listReminders(): InteractiveReminderItem[] {
    return this.reminders.map((r) => ({
      ...r,
      confirmKeywords: [...r.confirmKeywords],
      confirmations: r.confirmations.map((c) => ({ ...c })),
    }));
  }

  upsertReminder(input: {
    id?: string;
    title: string;
    kind: InteractiveReminderKind;
    targetJid: string;
    messageText: string;
    scheduleDate: string;
    scheduleTime: string;
    repeat: InteractiveReminderRepeat;
    timezoneOffsetMinutes?: number;
    confirmKeywords?: string[];
    enabled?: boolean;
  }): InteractiveReminderItem {
    const title = String(input.title ?? '').trim().slice(0, 80);
    if (!title) throw new Error('Judul reminder wajib diisi.');
    const targetJid = sanitizeTargetJid(input.targetJid);
    if (!targetJid) throw new Error('Nomor/JID tujuan reminder wajib valid.');
    const messageText = String(input.messageText ?? '').trim().slice(0, 1000);
    if (!messageText) throw new Error('Isi pesan reminder wajib diisi.');

    const kind: InteractiveReminderKind =
      input.kind === 'BILL' || input.kind === 'BIRTHDAY' || input.kind === 'ATTENDANCE'
        ? input.kind
        : 'ATTENDANCE';
    const repeat: InteractiveReminderRepeat =
      input.repeat === 'DAILY' ||
      input.repeat === 'MONTHLY' ||
      input.repeat === 'YEARLY' ||
      input.repeat === 'ONCE'
        ? input.repeat
        : 'ONCE';

    const defaultKeywords =
      kind === 'BILL' ? ['lunas', 'sudah bayar'] : kind === 'ATTENDANCE' ? ['hadir'] : [];
    const confirmKeywords = Array.isArray(input.confirmKeywords)
      ? Array.from(
          new Set(
            input.confirmKeywords
              .map((k) => String(k ?? '').trim().toLowerCase())
              .filter((k) => k.length > 0 && k.length <= 32)
          )
        ).slice(0, 10)
      : defaultKeywords;

    const now = Date.now();
    const todayYmd = getLocalParts(now, input.timezoneOffsetMinutes ?? 420).ymd;
    const existingIdx = input.id ? this.reminders.findIndex((r) => r.id === input.id) : -1;
    const prev = existingIdx >= 0 ? this.reminders[existingIdx] : null;

    const item: InteractiveReminderItem = {
      id: prev?.id ?? makeId('rem'),
      title,
      kind,
      targetJid,
      messageText,
      scheduleDate: sanitizeDateYmd(input.scheduleDate, prev?.scheduleDate ?? todayYmd),
      scheduleTime: sanitizeTimeHhMm(input.scheduleTime, prev?.scheduleTime ?? '08:00'),
      repeat,
      timezoneOffsetMinutes: clampInt(input.timezoneOffsetMinutes, -720, 840, prev?.timezoneOffsetMinutes ?? 420),
      confirmKeywords,
      enabled: input.enabled !== undefined ? Boolean(input.enabled) : prev?.enabled ?? true,
      lastSentKey: prev?.lastSentKey ?? null,
      lastSentAtMs: prev?.lastSentAtMs ?? null,
      confirmations: prev?.confirmations ?? [],
      createdAtMs: prev?.createdAtMs ?? now,
      updatedAtMs: now,
    };

    if (existingIdx >= 0) {
      this.reminders[existingIdx] = item;
    } else {
      this.reminders = [item, ...this.reminders].slice(0, 300);
    }
    this.save();
    return {
      ...item,
      confirmKeywords: [...item.confirmKeywords],
      confirmations: item.confirmations.map((c) => ({ ...c })),
    };
  }

  createQuickAttendance(groupJid: string, title: string, nowMs = Date.now()): InteractiveReminderItem {
    const parts = getLocalParts(nowMs, 420);
    const cleanTitle = title.trim().slice(0, 80) || `Absen ${parts.ymd}`;
    const item = this.upsertReminder({
      title: cleanTitle,
      kind: 'ATTENDANCE',
      targetJid: groupJid,
      messageText: `📋 *${cleanTitle}*\nSilakan balas pesan ini dengan ketik *Hadir* untuk mencatat kehadiran Anda.`,
      scheduleDate: parts.ymd,
      scheduleTime: parts.hhmm,
      repeat: 'ONCE',
      confirmKeywords: ['hadir'],
      enabled: true,
    });
    // Mark immediately as sent so scheduler doesn't resend duplicate in the same minute
    const stored = this.reminders.find((r) => r.id === item.id);
    if (stored) {
      stored.lastSentKey = `${parts.ymd}:${parts.hhmm}`;
      stored.lastSentAtMs = nowMs;
      stored.confirmations = [];
      this.save();
    }
    return this.listReminders().find((r) => r.id === item.id) ?? item;
  }

  deleteReminder(id: string): boolean {
    const before = this.reminders.length;
    this.reminders = this.reminders.filter((r) => r.id !== id);
    if (this.reminders.length !== before) {
      this.save();
      return true;
    }
    return false;
  }

  clearConfirmations(id: string): boolean {
    const item = this.reminders.find((r) => r.id === id);
    if (!item) return false;
    item.confirmations = [];
    item.updatedAtMs = Date.now();
    this.save();
    return true;
  }

  evaluateDueReminders(nowMs = Date.now()): InteractiveReminderItem[] {
    const due: InteractiveReminderItem[] = [];
    let dirty = false;

    for (const item of this.reminders) {
      if (!item.enabled) continue;
      const parts = getLocalParts(nowMs, item.timezoneOffsetMinutes);
      if (parts.hhmm !== item.scheduleTime) continue;

      let matchesDate = false;
      if (item.repeat === 'DAILY') {
        matchesDate = true;
      } else if (item.repeat === 'ONCE') {
        matchesDate = parts.ymd === item.scheduleDate;
      } else if (item.repeat === 'MONTHLY') {
        const targetDay = Number(item.scheduleDate.slice(8, 10));
        matchesDate = parts.dayOfMonth === targetDay;
      } else if (item.repeat === 'YEARLY') {
        matchesDate = parts.md === item.scheduleDate.slice(5, 10);
      }
      if (!matchesDate) continue;

      const sentKey = `${parts.ymd}:${parts.hhmm}`;
      if (item.lastSentKey === sentKey) continue;

      item.lastSentKey = sentKey;
      item.lastSentAtMs = nowMs;
      // Reset confirmations on each new recurring cycle
      item.confirmations = [];
      if (item.repeat === 'ONCE') {
        // Keep enabled=true so replies like "Hadir" / "Lunas" still get logged after sending!
      }
      dirty = true;
      due.push({
        ...item,
        confirmKeywords: [...item.confirmKeywords],
        confirmations: [],
      });
    }

    if (dirty) this.save();
    return due;
  }

  evaluateIncomingConfirmation(input: {
    remoteJid: string;
    senderJid: string;
    senderName?: string;
    text: string;
    nowMs?: number;
  }): { reminder: InteractiveReminderItem; replyText: string; confirmation: InteractiveReminderConfirmation } | null {
    const trimmed = String(input.text ?? '').trim().toLowerCase();
    if (!trimmed || trimmed.length > 64) return null;
    const now = Number.isFinite(input.nowMs) ? Number(input.nowMs) : Date.now();

    const senderCanon = canonicalizeGroupParticipantId(input.senderJid);

    // Match most recently sent reminder for this remoteJid that accepts interactive confirmation
    const candidates = this.reminders
      .filter(
        (r) =>
          r.enabled &&
          isSameChatTarget(r.targetJid, input.remoteJid) &&
          r.confirmKeywords.length > 0 &&
          r.lastSentAtMs !== null
      )
      .sort((a, b) => (b.lastSentAtMs ?? 0) - (a.lastSentAtMs ?? 0));

    for (const rem of candidates) {
      const matchedKeyword = rem.confirmKeywords.find(
        (kw) => trimmed === kw || trimmed.startsWith(`${kw} `) || trimmed.startsWith(`${kw}!`)
      );
      if (!matchedKeyword) continue;

      const already = rem.confirmations.some(
        (c) =>
          canonicalizeGroupParticipantId(c.senderJid) === senderCanon ||
          c.senderJid === input.senderJid
      );
      if (already) return null;

      const cleanName =
        String(input.senderName ?? '').trim().slice(0, 60) ||
        input.senderJid.replace(/@.+$/, '');
      const confirmation: InteractiveReminderConfirmation = {
        senderJid: senderCanon || input.senderJid,
        senderName: cleanName,
        keyword: matchedKeyword,
        confirmedAtMs: now,
      };
      rem.confirmations = [...rem.confirmations, confirmation].slice(0, 200);
      rem.updatedAtMs = now;
      this.save();

      const badge = rem.kind === 'BILL' ? '💰 *Lunas Tercatat*' : '✅ *Kehadiran Tercatat*';
      const replyText = `${badge}\n• *Agenda:* ${rem.title}\n• *Nama:* ${cleanName}\n• *Total tercatat:* ${rem.confirmations.length}`;
      return {
        reminder: {
          ...rem,
          confirmKeywords: [...rem.confirmKeywords],
          confirmations: rem.confirmations.map((c) => ({ ...c })),
        },
        replyText,
        confirmation,
      };
    }

    return null;
  }

  getLatestAttendanceForChat(remoteJid: string): InteractiveReminderItem | null {
    const match = this.reminders
      .filter((r) => isSameChatTarget(r.targetJid, remoteJid) && r.lastSentAtMs !== null)
      .sort((a, b) => (b.lastSentAtMs ?? 0) - (a.lastSentAtMs ?? 0))[0];
    if (!match) return null;
    return {
      ...match,
      confirmKeywords: [...match.confirmKeywords],
      confirmations: match.confirmations.map((c) => ({ ...c })),
    };
  }

  // ── Snapshot & Backup Restore ───────────────────────────────────────────────

  getSnapshot(timezoneOffsetMinutes = 420): OpsToolkitSnapshot {
    return {
      cashEntries: this.listCashEntries(200),
      cashSummaryToday: this.getCashSummary('today', timezoneOffsetMinutes),
      cashSummaryMonth: this.getCashSummary('month', timezoneOffsetMinutes),
      cashSummaryAll: this.getCashSummary('all', timezoneOffsetMinutes),
      deviceHealthSettings: this.getHealthSettings(),
      lastDeviceHealth: this.lastDeviceHealth ? { ...this.lastDeviceHealth } : null,
      recentDisconnectCount: this.disconnectTimestamps.length,
      reminders: this.listReminders(),
    };
  }

  replaceAll(raw: unknown): void {
    if (!raw || typeof raw !== 'object') return;
    const data = raw as Partial<PersistedOpsState>;
    if (Array.isArray(data.cashEntries)) {
      this.cashEntries = data.cashEntries.slice(0, 2000);
    }
    if (data.deviceHealthSettings && typeof data.deviceHealthSettings === 'object') {
      this.deviceHealthSettings = {
        ...DEFAULT_DEVICE_HEALTH_SETTINGS,
        ...data.deviceHealthSettings,
      };
    }
    if (Array.isArray(data.reminders)) {
      this.reminders = data.reminders.slice(0, 300);
    }
    this.save();
  }
}
