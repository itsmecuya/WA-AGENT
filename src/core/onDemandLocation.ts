import { controlApiClient } from './controlApiClient';
import {
  openNativeLocationSourceSettings,
  readAppPermissionsStatus,
  requestNativeLocationPermission,
  requestNativeOnDemandLocationResult,
  setNativeLocationOptIn,
  type AppPermissionsSnapshot,
} from './reliabilityBridge';

export type OnDemandLocationPrecision = 'PRECISE' | 'APPROXIMATE' | 'NONE';

export type OnDemandLocationErrorCode =
  | 'PERMISSION_DENIED'
  | 'PERMANENTLY_DENIED'
  | 'GPS_DISABLED'
  | 'TIMEOUT'
  | 'UNAVAILABLE'
  | 'STALE_LOCATION'
  | 'INVALID_COORDINATES'
  | 'UNSUPPORTED';

export interface OnDemandLocationFix {
  ok: true;
  source: 'ANDROID_GPS' | 'BROWSER_GEOLOCATION';
  provider: string;
  precisionLevel: OnDemandLocationPrecision;
  latitude: number;
  longitude: number;
  accuracyMeters: number;
  timestampMs: number;
  ageMs: number;
  cityRegionLabel: string | null;
}

export interface OnDemandLocationFailure {
  ok: false;
  source: 'NONE';
  precisionLevel: OnDemandLocationPrecision;
  errorCode: OnDemandLocationErrorCode;
  errorMessage: string;
  timestampMs: number;
}

export type OnDemandLocationResult = OnDemandLocationFix | OnDemandLocationFailure;

export const MAX_FRESH_LOCATION_AGE_MS = 60_000;
export const MAX_ACCEPTABLE_ACCURACY_METERS = 2_000;

const RAW_COORD_PAIR_REGEX = /-?\d{1,3}\.\d{3,}\s*,\s*-?\d{1,3}\.\d{3,}/;

export function sanitizeCityRegionLabel(rawLabel: unknown): string | null {
  const clean = String(rawLabel ?? '')
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 100);
  if (!clean || clean === 'null' || RAW_COORD_PAIR_REGEX.test(clean)) {
    return null;
  }
  return clean;
}

export function validateLocationFix(input: {
  latitude?: unknown;
  longitude?: unknown;
  accuracyMeters?: unknown;
  timestampMs?: unknown;
  precisionLevel?: OnDemandLocationPrecision;
  source?: 'ANDROID_GPS' | 'BROWSER_GEOLOCATION';
  provider?: string;
  cityRegionLabel?: unknown;
  nowMs?: number;
}): OnDemandLocationResult {
  const nowMs = typeof input.nowMs === 'number' && Number.isFinite(input.nowMs) ? input.nowMs : Date.now();
  const precisionLevel: OnDemandLocationPrecision =
    input.precisionLevel === 'PRECISE' || input.precisionLevel === 'APPROXIMATE'
      ? input.precisionLevel
      : 'NONE';

  const lat = Number(input.latitude);
  const lon = Number(input.longitude);
  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lon) ||
    lat < -90 ||
    lat > 90 ||
    lon < -180 ||
    lon > 180 ||
    (Math.abs(lat) < 0.0001 && Math.abs(lon) < 0.0001)
  ) {
    return {
      ok: false,
      source: 'NONE',
      precisionLevel,
      errorCode: 'INVALID_COORDINATES',
      errorMessage: 'Koordinat lokasi dari perangkat tidak valid atau bernilai nol (0,0).',
      timestampMs: nowMs,
    };
  }

  const accuracyMeters = Number(input.accuracyMeters);
  if (!Number.isFinite(accuracyMeters) || accuracyMeters <= 0) {
    return {
      ok: false,
      source: 'NONE',
      precisionLevel,
      errorCode: 'INVALID_COORDINATES',
      errorMessage: 'Nilai akurasi lokasi tidak tersedia atau tidak valid.',
      timestampMs: nowMs,
    };
  }

  if (accuracyMeters > MAX_ACCEPTABLE_ACCURACY_METERS) {
    return {
      ok: false,
      source: 'NONE',
      precisionLevel,
      errorCode: 'UNAVAILABLE',
      errorMessage: `Akurasi sinyal terlalu rendah (${Math.round(accuracyMeters)} m > batas 2000 m).`,
      timestampMs: nowMs,
    };
  }

  const ts = Number(input.timestampMs);
  const ageMs = Number.isFinite(ts) && ts > 0 ? Math.max(0, nowMs - ts) : Number.POSITIVE_INFINITY;
  if (!Number.isFinite(ageMs) || ageMs > MAX_FRESH_LOCATION_AGE_MS) {
    return {
      ok: false,
      source: 'NONE',
      precisionLevel,
      errorCode: 'STALE_LOCATION',
      errorMessage: 'Lokasi yang dikembalikan merupakan cache lama (> 60 detik) dan ditolak.',
      timestampMs: nowMs,
    };
  }

  return {
    ok: true,
    source: input.source === 'ANDROID_GPS' ? 'ANDROID_GPS' : 'BROWSER_GEOLOCATION',
    provider: String(input.provider || 'gps'),
    precisionLevel,
    latitude: Number(lat.toFixed(6)),
    longitude: Number(lon.toFixed(6)),
    accuracyMeters: Math.round(accuracyMeters * 10) / 10,
    timestampMs: ts,
    ageMs,
    cityRegionLabel: sanitizeCityRegionLabel(input.cityRegionLabel),
  };
}

function normalizeNativeErrorCode(rawCode: unknown): OnDemandLocationErrorCode {
  switch (String(rawCode ?? '').toUpperCase()) {
    case 'PERMISSION_DENIED':
      return 'PERMISSION_DENIED';
    case 'PERMANENTLY_DENIED':
      return 'PERMANENTLY_DENIED';
    case 'GPS_DISABLED':
      return 'GPS_DISABLED';
    case 'TIMEOUT':
      return 'TIMEOUT';
    case 'STALE_LOCATION':
      return 'STALE_LOCATION';
    case 'INVALID_COORDINATES':
      return 'INVALID_COORDINATES';
    case 'UNSUPPORTED':
      return 'UNSUPPORTED';
    default:
      return 'UNAVAILABLE';
  }
}

export async function captureOnDemandDeviceLocation(
  timeoutMs = 15_000
): Promise<OnDemandLocationResult> {
  const hasNativeBridge =
    typeof window !== 'undefined' &&
    typeof window.__CuyaraCoreSystemBridge?.requestOnDemandLocation === 'function';

  if (hasNativeBridge) {
    const raw = await requestNativeOnDemandLocationResult(timeoutMs);
    if (raw.ok !== true) {
      return {
        ok: false,
        source: 'NONE',
        precisionLevel:
          raw.precisionLevel === 'PRECISE' || raw.precisionLevel === 'APPROXIMATE'
            ? raw.precisionLevel
            : 'NONE',
        errorCode: normalizeNativeErrorCode(raw.errorCode),
        errorMessage:
          typeof raw.errorMessage === 'string' && raw.errorMessage.trim()
            ? raw.errorMessage
            : 'Gagal mengambil lokasi perangkat Android.',
        timestampMs: typeof raw.timestampMs === 'number' ? raw.timestampMs : Date.now(),
      };
    }
    return validateLocationFix({
      latitude: raw.latitude,
      longitude: raw.longitude,
      accuracyMeters: raw.accuracyMeters,
      timestampMs: raw.timestampMs,
      precisionLevel:
        raw.precisionLevel === 'PRECISE' || raw.precisionLevel === 'APPROXIMATE'
          ? raw.precisionLevel
          : 'APPROXIMATE',
      source: 'ANDROID_GPS',
      provider: typeof raw.provider === 'string' ? raw.provider : 'android_gps',
      cityRegionLabel: raw.cityRegionLabel,
    });
  }

  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    return {
      ok: false,
      source: 'NONE',
      precisionLevel: 'NONE',
      errorCode: 'UNSUPPORTED',
      errorMessage: 'Geolocation perangkat tidak didukung oleh browser/lingkungan ini.',
      timestampMs: Date.now(),
    };
  }

  const bounded = Math.max(5_000, Math.min(30_000, timeoutMs));
  return new Promise<OnDemandLocationResult>((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        resolve(
          validateLocationFix({
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
            accuracyMeters: pos.coords.accuracy,
            timestampMs: pos.timestamp || Date.now(),
            precisionLevel: pos.coords.accuracy <= 100 ? 'PRECISE' : 'APPROXIMATE',
            source: 'BROWSER_GEOLOCATION',
            provider: 'browser_geolocation',
            cityRegionLabel: null,
          })
        );
      },
      (err) => {
        const errorCode: OnDemandLocationErrorCode =
          err.code === 1
            ? 'PERMISSION_DENIED'
            : err.code === 3
              ? 'TIMEOUT'
              : 'UNAVAILABLE';
        const errorMessage =
          err.code === 1
            ? 'Izin lokasi ditolak di browser/perangkat.'
            : err.code === 3
              ? 'Waktu pencarian sinyal lokasi perangkat habis (timeout).'
              : 'Posisi perangkat tidak tersedia saat ini (GPS mati atau tidak ada sinyal).';
        resolve({
          ok: false,
          source: 'NONE',
          precisionLevel: 'NONE',
          errorCode,
          errorMessage,
          timestampMs: Date.now(),
        });
      },
      {
        enableHighAccuracy: true,
        maximumAge: 0,
        timeout: bounded,
      }
    );
  });
}

export function formatLocationCoordinates(latitude: number, longitude: number): string | null {
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;
  if (latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) return null;
  if (Math.abs(latitude) < 0.0001 && Math.abs(longitude) < 0.0001) return null;
  return `${latitude.toFixed(6)}, ${longitude.toFixed(6)}`;
}

export interface MandatoryLocationGateEvaluation {
  shouldBlockDashboard: boolean;
  phase: 'PERMISSION_REQUIRED' | 'VERIFYING' | 'GPS_ATTENTION_REQUIRED' | 'GRANTED_VERIFIED';
  canRequestDialog: boolean;
  isPermanentlyDenied: boolean;
  canAcknowledgeHardwareError: boolean;
  titleId: string;
  titleEn: string;
  messageId: string;
  messageEn: string;
}

export function evaluateMandatoryLocationGate(params: {
  permissions: AppPermissionsSnapshot;
  verifying: boolean;
  verifiedOnce: boolean;
  lastResult: OnDemandLocationResult | null;
  acknowledgedHardwareFailure: boolean;
}): MandatoryLocationGateEvaluation {
  const { permissions, verifying, verifiedOnce, lastResult, acknowledgedHardwareFailure } = params;
  if (!permissions.isNativeAndroid) {
    return {
      shouldBlockDashboard: false,
      phase: 'GRANTED_VERIFIED',
      canRequestDialog: false,
      isPermanentlyDenied: false,
      canAcknowledgeHardwareError: false,
      titleId: 'Lokasi Siap',
      titleEn: 'Location Ready',
      messageId: 'Mode Web/Preview tidak memerlukan izin lokasi Android.',
      messageEn: 'Web/Preview mode does not require Android location permission.',
    };
  }

  const loc = permissions.location;
  if (!loc.granted) {
    const isPermDenied = loc.state === 'PERMANENTLY_DENIED';
    const isDeniedOnce = loc.state === 'DENIED';
    return {
      shouldBlockDashboard: true,
      phase: 'PERMISSION_REQUIRED',
      canRequestDialog: !isPermDenied,
      isPermanentlyDenied: isPermDenied,
      canAcknowledgeHardwareError: false,
      titleId: isPermDenied
        ? 'Izin Lokasi Ditolak Permanen'
        : isDeniedOnce
          ? 'Izin Lokasi Wajib Diaktifkan'
          : 'Izin Lokasi Perangkat Diperlukan',
      titleEn: isPermDenied
        ? 'Location Permission Permanently Denied'
        : isDeniedOnce
          ? 'Location Permission Required'
          : 'Device Location Permission Required',
      messageId: isPermDenied
        ? 'Android memblokir dialog izin aplikasi untuk WA AGENT. Buka Pengaturan Aplikasi Android -> Izin -> Lokasi, lalu pilih "Izinkan saat aplikasi digunakan".'
        : isDeniedOnce
          ? 'WA AGENT mewajibkan izin lokasi Android untuk verifikasi perangkat dan notifikasi teknis developer (on-demand tanpa pelacakan latar belakang). Setujui izin untuk melanjutkan ke dashboard.'
          : 'Untuk membuka dashboard WA AGENT, Anda wajib memberikan izin lokasi perangkat Android. Pengambilan lokasi bersifat on-demand (hanya saat verifikasi/koneksi) tanpa background tracking.',
      messageEn: isPermDenied
        ? 'Android blocked the in-app permission prompt. Open Android App Settings -> Permissions -> Location and allow location access.'
        : isDeniedOnce
          ? 'WA AGENT requires Android location permission for device verification and developer technical notifications (on-demand, no background tracking).'
          : 'Android location permission is required before entering the WA AGENT dashboard. Location is captured on-demand without background tracking.',
    };
  }

  if (verifying || !verifiedOnce) {
    return {
      shouldBlockDashboard: true,
      phase: 'VERIFYING',
      canRequestDialog: false,
      isPermanentlyDenied: false,
      canAcknowledgeHardwareError: false,
      titleId: 'Memverifikasi Status Lokasi Perangkat...',
      titleEn: 'Verifying Device Location Status...',
      messageId: 'Izin lokasi sudah aktif. Sistem sedang memverifikasi status GPS dan wilayah perangkat sebelum membuka dashboard.',
      messageEn: 'Location permission is granted. Verifying GPS availability and region status before opening dashboard.',
    };
  }

  if (lastResult && !lastResult.ok && !acknowledgedHardwareFailure) {
    const code = lastResult.errorCode;
    if (code === 'PERMISSION_DENIED' || code === 'PERMANENTLY_DENIED') {
      return {
        shouldBlockDashboard: true,
        phase: 'PERMISSION_REQUIRED',
        canRequestDialog: code !== 'PERMANENTLY_DENIED',
        isPermanentlyDenied: code === 'PERMANENTLY_DENIED',
        canAcknowledgeHardwareError: false,
        titleId:
          code === 'PERMANENTLY_DENIED'
            ? 'Izin Lokasi Ditolak Permanen'
            : 'Izin Lokasi Belum Aktif',
        titleEn:
          code === 'PERMANENTLY_DENIED'
            ? 'Location Permission Permanently Denied'
            : 'Location Permission Not Active',
        messageId: lastResult.errorMessage,
        messageEn: lastResult.errorMessage,
      };
    }

    const hwTitleId =
      code === 'GPS_DISABLED'
        ? 'GPS / Layanan Lokasi Perangkat Mati'
        : code === 'TIMEOUT'
          ? 'Pengambilan Sinyal GPS Timeout'
          : 'Lokasi Perangkat Tidak Tersedia';
    const hwTitleEn =
      code === 'GPS_DISABLED'
        ? 'Device GPS / Location Service Disabled'
        : code === 'TIMEOUT'
          ? 'GPS Signal Acquisition Timed Out'
          : 'Device Location Unavailable';

    return {
      shouldBlockDashboard: true,
      phase: 'GPS_ATTENTION_REQUIRED',
      canRequestDialog: false,
      isPermanentlyDenied: false,
      canAcknowledgeHardwareError: true,
      titleId: hwTitleId,
      titleEn: hwTitleEn,
      messageId: lastResult.errorMessage,
      messageEn: lastResult.errorMessage,
    };
  }

  return {
    shouldBlockDashboard: false,
    phase: 'GRANTED_VERIFIED',
    canRequestDialog: false,
    isPermanentlyDenied: false,
    canAcknowledgeHardwareError: false,
    titleId: 'Izin & Lokasi Terverifikasi',
    titleEn: 'Permission & Location Verified',
    messageId: 'Izin lokasi aktif dan status lokasi perangkat telah terverifikasi.',
    messageEn: 'Location permission is granted and device location status is verified.',
  };
}

export async function syncMandatoryDeviceLocationToBackend(
  resultOrFix: OnDemandLocationResult,
  options?: { permissionGranted?: boolean }
): Promise<void> {
  setNativeLocationOptIn(true);
  if (!resultOrFix.ok) {
    const isPermError =
      resultOrFix.errorCode === 'PERMISSION_DENIED' ||
      resultOrFix.errorCode === 'PERMANENTLY_DENIED';
    await controlApiClient.updateDeviceContext({
      locationOptInEnabled: true,
      locationPermissionGranted: isPermError ? false : Boolean(options?.permissionGranted),
      locationLabel: 'Lokasi tidak tersedia',
      locationCoordinates: null,
      locationStatus: resultOrFix.errorCode,
      locationStatusDetail: resultOrFix.errorMessage,
      source: 'NONE',
    });
    return;
  }

  const coordinates = formatLocationCoordinates(resultOrFix.latitude, resultOrFix.longitude);
  const cleanLabel = sanitizeCityRegionLabel(resultOrFix.cityRegionLabel);
  await controlApiClient.updateDeviceContext({
    locationOptInEnabled: true,
    locationPermissionGranted: true,
    locationLabel: cleanLabel ?? 'Lokasi tidak tersedia',
    locationCoordinates: coordinates,
    locationStatus: cleanLabel ? 'AVAILABLE' : 'GEOCODING_FAILED',
    locationStatusDetail: cleanLabel
      ? null
      : 'Geocoding gagal atau perangkat offline saat menerjemahkan nama wilayah/alamat',
    source: resultOrFix.source === 'ANDROID_GPS' ? 'ANDROID_GEOCODER' : 'WEB_PREVIEW',
  });
}

export async function syncOptInDeviceLocationToBackend(
  resultOrFix: OnDemandLocationResult,
  _optInEnabled = true,
  options?: { permissionGranted?: boolean }
): Promise<void> {
  await syncMandatoryDeviceLocationToBackend(resultOrFix, options);
}

export async function syncPermissionDeniedToBackend(permanentlyDenied: boolean): Promise<void> {
  setNativeLocationOptIn(true);
  await controlApiClient.updateDeviceContext({
    locationOptInEnabled: true,
    locationPermissionGranted: false,
    locationLabel: 'Lokasi tidak tersedia',
    locationCoordinates: null,
    locationStatus: permanentlyDenied ? 'PERMANENTLY_DENIED' : 'PERMISSION_DENIED',
    locationStatusDetail: permanentlyDenied
      ? 'Izin lokasi Android ditolak permanen oleh pengguna.'
      : 'Izin lokasi Android belum diberikan atau dicabut.',
    source: 'NONE',
  });
}

export function openDeviceLocationSettings(): void {
  openNativeLocationSourceSettings();
}

/**
 * Verifikasi lokasi wajib saat aktivasi / pembukaan dashboard:
 * sinkronkan izin Android real-time tanpa memalsukan izin, lalu ambil lokasi on-demand
 * dan simpan hasil atau alasan kegagalan yang jujur ke backend.
 */
export async function verifyMandatoryLocationAndSync(
  timeoutMs = 15_000
): Promise<OnDemandLocationResult> {
  setNativeLocationOptIn(true);
  const perms = readAppPermissionsStatus();

  if (perms.isNativeAndroid && !perms.location.granted) {
    const isPermDenied = perms.location.state === 'PERMANENTLY_DENIED';
    const fail: OnDemandLocationFailure = {
      ok: false,
      source: 'NONE',
      precisionLevel: 'NONE',
      errorCode: isPermDenied ? 'PERMANENTLY_DENIED' : 'PERMISSION_DENIED',
      errorMessage: isPermDenied
        ? 'Izin lokasi ditolak permanen. Buka Pengaturan Aplikasi Android untuk mengaktifkan Lokasi.'
        : 'Izin lokasi Android belum diberikan atau dicabut.',
      timestampMs: Date.now(),
    };
    await syncMandatoryDeviceLocationToBackend(fail, { permissionGranted: false });
    return fail;
  }

  const result = await captureOnDemandDeviceLocation(timeoutMs);
  const latestPerms = readAppPermissionsStatus();
  try {
    await syncMandatoryDeviceLocationToBackend(result, {
      permissionGranted: latestPerms.isNativeAndroid
        ? latestPerms.location.granted
        : result.ok ||
          (result.errorCode !== 'PERMISSION_DENIED' && result.errorCode !== 'PERMANENTLY_DENIED'),
    });
  } catch {
    // Non-fatal while local runtime is still starting; App effect retries sync once backend is reachable.
  }
  return result;
}

export async function enableLocationOptInAndCapture(
  timeoutMs = 15_000
): Promise<OnDemandLocationResult | null> {
  const perms = readAppPermissionsStatus();
  if (perms.isNativeAndroid && !perms.location.granted) {
    if (perms.location.state !== 'PERMANENTLY_DENIED') {
      requestNativeLocationPermission();
    }
  }
  return verifyMandatoryLocationAndSync(timeoutMs);
}
