import { formatIndonesianDateTimeWithZone } from './timeFormat.ts';
import type { DeviceLocationStatus } from './types.ts';

export const CUYARA_ASSISTANT_FOOTER = '✨ WA AGENT — @ITSME.CUYA';
export const CUYARA_BUILD_VERSION = '1.2.0';
export const PERMANENT_DEVELOPER_WHATSAPP = '628172300004';

export type NotificationTone = 'SUCCESS' | 'WARNING' | 'ERROR' | 'INFORMATION';

const TONE_BADGE: Record<NotificationTone, string> = {
  SUCCESS: '🟢 SUCCESS',
  WARNING: '🟡 WARNING',
  ERROR: '🔴 ERROR',
  INFORMATION: '🔵 INFORMATION',
};

export interface BrandedNoticeInput {
  tone: NotificationTone;
  title: string;
  subtitle?: string;
  fields?: Array<{ label: string; value: string }>;
  bodyLines?: string[];
  footer?: string;
}

export function formatBrandedWhatsAppNotice(input: BrandedNoticeInput): string {
  const badge = TONE_BADGE[input.tone] ?? TONE_BADGE.INFORMATION;
  const cleanTitle = input.title.trim() || 'CUYARA CORE';
  const lines: string[] = [
    `╭━━━〔 🤖 ${cleanTitle} 〕━━━╮`,
    `┃ Status     : *${badge}*`,
  ];

  if (input.subtitle && input.subtitle.trim()) {
    lines.push(`┃ Info       : ${input.subtitle.trim()}`);
  }

  if (Array.isArray(input.fields) && input.fields.length > 0) {
    lines.push('┃');
    for (const item of input.fields) {
      const lbl = item.label.trim();
      const val = item.value.trim();
      if (!lbl || !val) continue;
      lines.push(`┃ • ${lbl}: ${val}`);
    }
  }

  if (Array.isArray(input.bodyLines) && input.bodyLines.length > 0) {
    lines.push('┃');
    for (const line of input.bodyLines) {
      lines.push(`┃ ${line}`);
    }
  }

  lines.push('┃');
  lines.push(`┃ ${input.footer?.trim() || CUYARA_ASSISTANT_FOOTER}`);
  lines.push('╰━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━╯');
  return lines.join('\n');
}

export interface ActivationNotificationTemplateParams {
  installationId: string;
  botNumberLabel: string;
  version?: string;
  timestampMs: number;
  eventLabel?: string;
  offlineDurationLabel?: string | null;
  isReconnect?: boolean;
  locationPermissionGranted: boolean;
  locationOptInEnabled: boolean;
  locationLabel?: string | null;
  locationCoordinates?: string | null;
  locationStatus?: DeviceLocationStatus | null;
  locationStatusDetail?: string | null;
}

const RAW_COORDS_IN_LABEL_REGEX = /-?\d{1,3}\.\d{3,}\s*,\s*-?\d{1,3}\.\d{3,}/;
const PLACEHOLDER_LOCATION_LABELS = new Set([
  'lokasi tidak tersedia',
  'lokasi tidak diizinkan',
  'terdeteksi saat aktivasi (opt-in)',
  'lokasi perangkat aktif (nama kota offline)',
  'wilayah/alamat tidak tersedia (geocoding gagal)',
]);

function normalizeCleanLocationLabel(rawLabel: string | null | undefined): string {
  const trimmed = String(rawLabel ?? '')
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 120);
  if (!trimmed) return '';
  if (RAW_COORDS_IN_LABEL_REGEX.test(trimmed)) return '';
  if (PLACEHOLDER_LOCATION_LABELS.has(trimmed.toLowerCase())) return '';
  return trimmed;
}

function normalizeValidCoordinates(rawCoords: string | null | undefined): string | null {
  const raw = String(rawCoords ?? '').trim();
  if (!raw) return null;
  const match = /^(-?\d{1,3}(?:\.\d{1,7})?)\s*,\s*(-?\d{1,3}(?:\.\d{1,7})?)$/.exec(raw);
  if (!match) return null;
  const lat = Number(match[1]);
  const lon = Number(match[2]);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  if (lat < -90 || lat > 90 || lon < -180 || lon > 180) return null;
  if (Math.abs(lat) < 0.0001 && Math.abs(lon) < 0.0001) return null;
  return `${lat.toFixed(6)}, ${lon.toFixed(6)}`;
}

function describeHonestLocationFailure(
  status: DeviceLocationStatus | null | undefined,
  detail: string | null | undefined
): string {
  const cleanDetail = String(detail ?? '')
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 160);
  switch (status) {
    case 'PERMANENTLY_DENIED':
      return cleanDetail || 'Izin lokasi ditolak permanen oleh pengguna';
    case 'PERMISSION_DENIED':
      return cleanDetail || 'Izin lokasi ditolak / belum diberikan';
    case 'GPS_DISABLED':
      return cleanDetail || 'GPS / layanan lokasi perangkat nonaktif';
    case 'TIMEOUT':
      return cleanDetail || 'Waktu pengambilan sinyal GPS habis (timeout)';
    case 'STALE_LOCATION':
      return cleanDetail || 'Data sinyal lokasi sudah kedaluwarsa';
    case 'INVALID_COORDINATES':
      return cleanDetail || 'Koordinat sensor lokasi tidak valid';
    case 'UNSUPPORTED':
      return cleanDetail || 'Sensor geolocation tidak didukung perangkat/lingkungan';
    case 'UNAVAILABLE':
      return cleanDetail || 'Sinyal lokasi tidak tersedia';
    case 'NOT_CAPTURED':
      return cleanDetail || 'Lokasi belum diambil oleh pengguna (on-demand)';
    default:
      return cleanDetail || 'Lokasi belum tersedia / belum diambil oleh pengguna';
  }
}

export function formatConnectionActivationTemplate(
  params: ActivationNotificationTemplateParams
): string {
  const versionLabel = params.version?.trim() || CUYARA_BUILD_VERSION;
  const timeWib = `${formatIndonesianDateTimeWithZone(params.timestampMs)} WIB`
    .replace(/\s*WIB\s*WIB$/i, ' WIB');
  const statusBot = params.isReconnect ? 'PULIH / RECONNECT' : 'AKTIF';

  const lines: string[] = [
    '╭━━━〔 🤖 CUYARA CORE ASSISTANT 〕━━━╮',
    `┃ Status Bot     : *${statusBot}*`,
    `┃ Installation ID: \`${params.installationId}\``,
    `┃ Nomor Bot      : ${params.botNumberLabel}`,
    `┃ Versi Build    : v${versionLabel}`,
    `┃ Waktu Aktif    : ${timeWib}`,
  ];

  if (params.eventLabel && params.eventLabel.trim()) {
    lines.push(`┃ Jenis Event    : ${params.eventLabel.trim()}`);
  }
  if (params.isReconnect && params.offlineDurationLabel && params.offlineDurationLabel !== 'Tidak tercatat') {
    lines.push(`┃ Offline Selama : ${params.offlineDurationLabel}`);
  }

  lines.push('┃');
  lines.push('┃ *Lokasi Perangkat*');
  if (
    !params.locationPermissionGranted ||
    params.locationStatus === 'PERMISSION_DENIED' ||
    params.locationStatus === 'PERMANENTLY_DENIED'
  ) {
    const reason = describeHonestLocationFailure(
      params.locationStatus === 'PERMANENTLY_DENIED' ? 'PERMANENTLY_DENIED' : 'PERMISSION_DENIED',
      params.locationStatusDetail
    );
    lines.push(`┃ • Status Izin  : ${reason}`);
  } else {
    const cleanLabel = normalizeCleanLocationLabel(params.locationLabel);
    const cleanCoords = normalizeValidCoordinates(params.locationCoordinates);
    const status = params.locationStatus;

    if (
      status === 'GPS_DISABLED' ||
      status === 'TIMEOUT' ||
      status === 'UNAVAILABLE' ||
      status === 'STALE_LOCATION' ||
      status === 'INVALID_COORDINATES' ||
      status === 'UNSUPPORTED'
    ) {
      lines.push(`┃ • Status Lokasi: ${describeHonestLocationFailure(status, params.locationStatusDetail)}`);
    } else if (cleanLabel && cleanCoords) {
      lines.push(`┃ • Wilayah/Alamat: ${cleanLabel}`);
      lines.push(`┃ • Koordinat GPS : ${cleanCoords}`);
    } else if (cleanCoords) {
      lines.push(
        `┃ • Wilayah/Alamat: Geocoding gagal (${
          params.locationStatusDetail?.trim() || 'nama wilayah/alamat tidak tersedia'
        })`
      );
      lines.push(`┃ • Koordinat GPS : ${cleanCoords}`);
    } else if (cleanLabel) {
      lines.push(`┃ • Wilayah/Alamat: ${cleanLabel}`);
      lines.push('┃ • Koordinat GPS : Koordinat tidak tersedia');
    } else if (status === 'GEOCODING_FAILED') {
      lines.push(
        `┃ • Status Lokasi: Geocoding gagal (${
          params.locationStatusDetail?.trim() || 'wilayah dan koordinat tidak tersedia'
        })`
      );
    } else {
      lines.push(
        `┃ • Status Lokasi: ${describeHonestLocationFailure(
          status ?? 'NOT_CAPTURED',
          params.locationStatusDetail
        )}`
      );
    }
  }

  lines.push('┃');
  lines.push(`┃ ${CUYARA_ASSISTANT_FOOTER}`);
  lines.push('╰━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━╯');
  return lines.join('\n');
}
