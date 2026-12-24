export const INDONESIAN_DAYS = [
  'Minggu',
  'Senin',
  'Selasa',
  'Rabu',
  'Kamis',
  'Jumat',
  'Sabtu',
] as const;

export const INDONESIAN_MONTHS = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
] as const;

const SHORT_WEEKDAY_TO_INDEX: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

const PAD2 = (n: number): string => String(Math.trunc(Math.abs(n))).padStart(2, '0');

/**
 * Parses a timestamp value (epoch ms, epoch seconds, Date, ISO string, or protobuf/Baileys Long)
 * into finite epoch milliseconds. Returns `null` for empty or invalid values.
 */
export function parseTimestampMs(input: unknown): number | null {
  if (input === null || input === undefined || input === '') {
    return null;
  }

  if (input instanceof Date) {
    const ms = input.getTime();
    return Number.isFinite(ms) ? Math.trunc(ms) : null;
  }

  if (typeof input === 'number') {
    if (!Number.isFinite(input) || input <= 0) return null;
    return input < 1e12 ? Math.round(input * 1000) : Math.round(input);
  }

  if (typeof input === 'bigint') {
    const num = Number(input);
    if (!Number.isFinite(num) || num <= 0) return null;
    return num < 1e12 ? Math.round(num * 1000) : Math.round(num);
  }

  if (typeof input === 'object') {
    const obj = input as {
      low?: unknown;
      high?: unknown;
      toNumber?: () => unknown;
    };
    if (typeof obj.toNumber === 'function') {
      try {
        return parseTimestampMs(obj.toNumber());
      } catch {
        return null;
      }
    }
    if (typeof obj.low === 'number' && typeof obj.high === 'number') {
      const combined = (obj.high >>> 0) * 4294967296 + (obj.low >>> 0);
      return parseTimestampMs(combined);
    }
    return null;
  }

  if (typeof input === 'string') {
    const trimmed = input.trim();
    if (!trimmed) return null;
    if (/^\d+(?:\.\d+)?$/.test(trimmed)) {
      const num = Number(trimmed);
      return parseTimestampMs(num);
    }
    const parsed = Date.parse(trimmed);
    return Number.isFinite(parsed) && parsed > 0 ? Math.trunc(parsed) : null;
  }

  return null;
}

/**
 * Extracts original event timestamp from a WhatsApp message/event without replacing
 * missing timestamps with Date.now().
 */
export function extractEventTimestampMs(rawTimestamp: unknown): number | null {
  return parseTimestampMs(rawTimestamp);
}

interface LocalDateParts {
  year: number;
  monthIndex: number; // 0-11
  day: number; // 1-31
  weekdayIndex: number; // 0-6
  hour: number;
  minute: number;
  second: number;
}

function getLocalDateParts(date: Date, timeZone?: string): LocalDateParts {
  if (timeZone && timeZone.trim()) {
    try {
      const dtf = new Intl.DateTimeFormat('en-US', {
        timeZone: timeZone.trim(),
        year: 'numeric',
        month: 'numeric',
        day: 'numeric',
        weekday: 'short',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hourCycle: 'h23',
      });
      const parts = dtf.formatToParts(date);
      const map = new Map<string, string>();
      for (const p of parts) {
        if (p.type !== 'literal') {
          map.set(p.type, p.value);
        }
      }
      const year = Number(map.get('year'));
      const month = Number(map.get('month'));
      const day = Number(map.get('day'));
      const hourRaw = Number(map.get('hour'));
      const hour = hourRaw === 24 ? 0 : hourRaw;
      const minute = Number(map.get('minute'));
      const second = Number(map.get('second'));
      const weekdayStr = map.get('weekday') ?? '';
      const weekdayIndex = SHORT_WEEKDAY_TO_INDEX[weekdayStr];
      if (
        Number.isFinite(year) &&
        Number.isFinite(month) &&
        month >= 1 &&
        month <= 12 &&
        Number.isFinite(day) &&
        Number.isFinite(hour) &&
        Number.isFinite(minute) &&
        Number.isFinite(second) &&
        typeof weekdayIndex === 'number'
      ) {
        return {
          year,
          monthIndex: month - 1,
          day,
          weekdayIndex,
          hour,
          minute,
          second,
        };
      }
    } catch {
      // Fall back to device local Date getters cleanly when Intl tz fails
    }
  }

  return {
    year: date.getFullYear(),
    monthIndex: date.getMonth(),
    day: date.getDate(),
    weekdayIndex: date.getDay(),
    hour: date.getHours(),
    minute: date.getMinutes(),
    second: date.getSeconds(),
  };
}

/**
 * Formats a timestamp in device local timezone using readable Indonesian 24h style:
 * `15:15:31, Minggu, 6 Desember 2026`.
 * Never uses hardcoded Asia/Jakarta or UTC+7 unless explicitly passed via `options.timeZone`.
 */
export function formatIndonesianDateTime(
  input: unknown,
  options?: {
    timeZone?: string;
    fallback?: string;
    includeSeconds?: boolean;
  }
): string {
  const fallback = options?.fallback ?? 'Waktu tidak tersedia';
  const ms = parseTimestampMs(input);
  if (ms === null) return fallback;

  const date = new Date(ms);
  if (Number.isNaN(date.getTime())) return fallback;

  const parts = getLocalDateParts(date, options?.timeZone);
  const dayName = INDONESIAN_DAYS[parts.weekdayIndex] ?? 'Minggu';
  const monthName = INDONESIAN_MONTHS[parts.monthIndex] ?? 'Januari';
  const includeSeconds = options?.includeSeconds !== false;

  const timePart = includeSeconds
    ? `${PAD2(parts.hour)}:${PAD2(parts.minute)}:${PAD2(parts.second)}`
    : `${PAD2(parts.hour)}:${PAD2(parts.minute)}`;

  return `${timePart}, ${dayName}, ${parts.day} ${monthName} ${parts.year}`;
}

export function formatIndonesianTimeOnly(
  input: unknown,
  options?: { timeZone?: string; fallback?: string; includeSeconds?: boolean }
): string {
  const fallback = options?.fallback ?? '--:--:--';
  const ms = parseTimestampMs(input);
  if (ms === null) return fallback;
  const date = new Date(ms);
  if (Number.isNaN(date.getTime())) return fallback;
  const parts = getLocalDateParts(date, options?.timeZone);
  if (options?.includeSeconds === false) {
    return `${PAD2(parts.hour)}:${PAD2(parts.minute)}`;
  }
  return `${PAD2(parts.hour)}:${PAD2(parts.minute)}:${PAD2(parts.second)}`;
}

export function getLocalTimezoneLabel(input?: unknown, timeZone?: string): string {
  const ms = parseTimestampMs(input) ?? Date.now();
  const date = new Date(ms);
  if (Number.isNaN(date.getTime())) return 'Lokal';

  try {
    const dtf = new Intl.DateTimeFormat('en-US', {
      ...(timeZone ? { timeZone } : {}),
      timeZoneName: 'short',
    });
    const tzPart = dtf.formatToParts(date).find((p) => p.type === 'timeZoneName')?.value;
    if (tzPart && tzPart.trim()) {
      const clean = tzPart.trim();
      if (clean === 'GMT+7') return 'WIB';
      if (clean === 'GMT+8') return 'WITA';
      if (clean === 'GMT+9') return 'WIT';
      return clean;
    }
  } catch {
    // Fallback to OS Date offset below
  }

  const offsetMin = -date.getTimezoneOffset();
  if (offsetMin === 420) return 'WIB';
  if (offsetMin === 480) return 'WITA';
  if (offsetMin === 540) return 'WIT';
  if (offsetMin === 0) return 'UTC';
  const sign = offsetMin >= 0 ? '+' : '-';
  const absMin = Math.abs(offsetMin);
  const hh = Math.floor(absMin / 60);
  const mm = absMin % 60;
  return mm > 0 ? `UTC${sign}${hh}:${PAD2(mm)}` : `UTC${sign}${hh}`;
}

export function formatIndonesianDateTimeWithZone(
  input: unknown,
  options?: { timeZone?: string; fallback?: string }
): string {
  const base = formatIndonesianDateTime(input, options);
  const fallback = options?.fallback ?? 'Waktu tidak tersedia';
  if (base === fallback) return base;
  const zone = getLocalTimezoneLabel(input, options?.timeZone);
  return zone ? `${base} (${zone})` : base;
}

export function formatLocalIsoDateSlug(input: unknown = Date.now()): string {
  const ms = parseTimestampMs(input) ?? Date.now();
  const d = new Date(ms);
  return `${d.getFullYear()}-${PAD2(d.getMonth() + 1)}-${PAD2(d.getDate())}`;
}
