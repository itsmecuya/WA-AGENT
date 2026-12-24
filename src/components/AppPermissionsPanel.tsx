import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BatteryCharging,
  Bell,
  CheckCircle2,
  ExternalLink,
  LocateFixed,
  Lock,
  MapPin,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import type { DeviceContextState } from '../core/autoReadStoryTypes';
import { controlApiClient } from '../core/controlApiClient';
import {
  captureOnDemandDeviceLocation,
  formatLocationCoordinates,
  openDeviceLocationSettings,
  syncMandatoryDeviceLocationToBackend,
  type OnDemandLocationResult,
} from '../core/onDemandLocation';
import {
  createSystemReliabilityBridge,
  readAppPermissionsStatus,
  requestNativeLocationPermission,
  subscribeAppPermissions,
  type AppPermissionItemStatus,
  type AppPermissionsSnapshot,
} from '../core/reliabilityBridge';

interface AppPermissionsPanelProps {
  isId: boolean;
}

function getStatusBadge(item: AppPermissionItemStatus, isId: boolean) {
  if (item.granted || item.state === 'GRANTED') {
    return {
      label: isId ? 'DIIZINKAN' : 'GRANTED',
      className: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
    };
  }
  if (item.state === 'PERMANENTLY_DENIED') {
    return {
      label: isId ? 'DITOLAK PERMANEN' : 'BLOCKED',
      className: 'border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300',
    };
  }
  if (item.state === 'DENIED') {
    return {
      label: isId ? 'DITOLAK' : 'DENIED',
      className: 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300',
    };
  }
  if (item.state === 'UNAVAILABLE') {
    return {
      label: isId ? 'MODE WEB' : 'WEB PREVIEW',
      className: 'border-black/[0.1] bg-black/[0.04] dark:border-slate-600/50 dark:bg-slate-800/60 text-[var(--md-on-surface-variant)]',
    };
  }
  return {
    label: isId ? 'BELUM DIMINTA' : 'NOT REQUESTED',
    className: 'border-sky-500/40 bg-sky-500/10 text-sky-700 dark:text-sky-300',
  };
}

export const AppPermissionsPanel: React.FC<AppPermissionsPanelProps> = ({ isId }) => {
  const bridge = useMemo(() => createSystemReliabilityBridge(), []);
  const [snapshot, setSnapshot] = useState<AppPermissionsSnapshot>(() =>
    readAppPermissionsStatus()
  );
  const [deviceContext, setDeviceContext] = useState<DeviceContextState | null>(null);
  const [capturingLocation, setCapturingLocation] = useState(false);
  const [locationResult, setLocationResult] = useState<OnDemandLocationResult | null>(null);

  const loadDeviceContext = useCallback(async () => {
    try {
      const ctx = await controlApiClient.getDeviceContext();
      const latestPerms = readAppPermissionsStatus();
      if (
        latestPerms.isNativeAndroid &&
        !latestPerms.location.granted &&
        (ctx.locationPermissionGranted ||
          (ctx.locationStatus !== 'PERMISSION_DENIED' &&
            ctx.locationStatus !== 'PERMANENTLY_DENIED'))
      ) {
        const deniedStatus =
          latestPerms.location.state === 'PERMANENTLY_DENIED'
            ? 'PERMANENTLY_DENIED'
            : 'PERMISSION_DENIED';
        const synced = await controlApiClient.updateDeviceContext({
          locationOptInEnabled: true,
          locationPermissionGranted: false,
          locationLabel: 'Lokasi tidak tersedia',
          locationCoordinates: null,
          locationStatus: deniedStatus,
          locationStatusDetail: 'Izin lokasi Android ditolak atau dicabut.',
          source: 'NONE',
        });
        setDeviceContext(synced);
        return;
      }
      if (
        latestPerms.isNativeAndroid &&
        latestPerms.location.granted &&
        (!ctx.locationPermissionGranted ||
          ctx.locationStatus === 'PERMISSION_DENIED' ||
          ctx.locationStatus === 'PERMANENTLY_DENIED')
      ) {
        const res = await captureOnDemandDeviceLocation(15_000);
        setLocationResult(res);
        await syncMandatoryDeviceLocationToBackend(res, {
          permissionGranted: true,
        });
        const repaired = await controlApiClient.getDeviceContext();
        setDeviceContext(repaired);
        return;
      }
      setDeviceContext(ctx);
    } catch {
      // Non-fatal in preview or pre-auth state
    }
  }, []);

  const refresh = useCallback(() => {
    setSnapshot(readAppPermissionsStatus());
    void loadDeviceContext();
  }, [loadDeviceContext]);

  useEffect(() => {
    refresh();
    const unsubPerms = subscribeAppPermissions((next) => {
      setSnapshot(next);
    });
    const unsubRel = bridge.subscribe(() => {
      setSnapshot(readAppPermissionsStatus());
    });
    const onFocus = () => refresh();
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onFocus);
    return () => {
      unsubPerms();
      unsubRel();
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onFocus);
    };
  }, [bridge, refresh]);

  const handleCaptureLocationNow = async () => {
    setCapturingLocation(true);
    try {
      const res = await captureOnDemandDeviceLocation(15_000);
      setLocationResult(res);
      const latestSnapshot = readAppPermissionsStatus();
      setSnapshot(latestSnapshot);
      await syncMandatoryDeviceLocationToBackend(res, {
        permissionGranted: latestSnapshot.isNativeAndroid
          ? latestSnapshot.location.granted
          : res.ok || res.errorCode !== 'PERMISSION_DENIED',
      });
      await loadDeviceContext();
    } finally {
      setCapturingLocation(false);
    }
  };

  const items = [
    {
      key: 'notifications',
      title: isId ? 'Notifikasi Foreground Service' : 'Foreground Service Notifications',
      status: snapshot.notifications,
      icon: Bell,
      purpose: isId
        ? 'Wajib agar Android menampilkan status runtime aktif dan mencegah bot dihentikan di latar belakang.'
        : 'Required so Android keeps the active runtime notification visible in the background.',
      actionLabel: isId ? 'Minta Izin Notifikasi' : 'Request Notifications',
      onRequest: () => {
        bridge.requestNotifications();
        setTimeout(refresh, 300);
      },
    },
    {
      key: 'batteryOptimization',
      title: isId ? 'Pengecualian Optimasi Baterai' : 'Battery Optimization Exemption',
      status: snapshot.batteryOptimization,
      icon: BatteryCharging,
      purpose: isId
        ? 'Wajib agar koneksi WhatsApp WebSocket tidak diputus oleh Doze Mode saat layar mati.'
        : 'Required so Android Doze Mode does not suspend the WhatsApp WebSocket connection.',
      actionLabel: isId ? 'Atur Baterai' : 'Configure Battery',
      onRequest: () => {
        bridge.requestDisableBatteryOptimization();
        setTimeout(refresh, 300);
      },
    },
    {
      key: 'location',
      title: isId ? 'Lokasi / GPS Perangkat (Wajib)' : 'Device Location / GPS (Required)',
      status: { ...snapshot.location, required: snapshot.isNativeAndroid },
      icon: MapPin,
      purpose: isId
        ? 'Wajib untuk verifikasi perangkat dan metadata lokasi pada notifikasi developer (on-demand tanpa background tracking).'
        : 'Required for device verification and developer notifications (on-demand, no background tracking).',
      actionLabel: isId ? 'Minta Izin Lokasi / GPS' : 'Request Location / GPS',
      onRequest: () => {
        requestNativeLocationPermission();
        setTimeout(refresh, 300);
      },
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-emerald-400" />
            <h3 className="font-display text-base font-bold text-[var(--md-on-surface)]">
              {isId ? 'Pusat Izin Aplikasi Android' : 'Android App Permissions Center'}
            </h3>
          </div>
          <p className="text-xs text-[var(--md-on-surface-variant)]">
            {snapshot.isNativeAndroid
              ? isId
                ? `Terhubung langsung ke native Android SDK ${snapshot.androidSdk}. Status otomatis disinkronkan saat kembali ke aplikasi.`
                : `Connected to native Android SDK ${snapshot.androidSdk}. Status syncs automatically when returning to the app.`
              : isId
                ? 'Mode pratinjau browser: izin native Android hanya aktif di dalam APK WA AGENT.'
                : 'Browser preview mode: native Android permissions are active inside the WA AGENT APK.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={refresh}
            className="inline-flex items-center gap-1.5 rounded-lg border border-black/[0.1] dark:border-white/[0.14] bg-[var(--md-surface-container-high)] px-3 py-2 text-xs font-semibold text-[var(--md-on-surface)] transition hover:border-emerald-500/40"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            {isId ? 'Segarkan' : 'Refresh'}
          </button>
          <button
            type="button"
            onClick={() => bridge.openAppPermissionsSettings()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300 transition hover:bg-emerald-500/20"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            {isId ? 'Buka Pengaturan Android' : 'Open Android Settings'}
          </button>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {items.map((item) => {
          const Icon = item.icon;
          const badge = getStatusBadge(item.status, isId);
          const isGranted = item.status.granted || item.status.state === 'GRANTED';
          const isBlocked = item.status.state === 'PERMANENTLY_DENIED';
          return (
            <div
              key={item.key}
              className="flex flex-col justify-between gap-4 rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5"
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#10B981]/12 text-[#065F46] dark:text-[#34D399]">
                      <Icon className="h-4 w-4" />
                    </div>
                    <div>
                      <h4 className="text-sm font-semibold text-[var(--md-on-surface)]">{item.title}</h4>
                      <span className="text-[11px] font-medium text-[var(--md-on-surface-muted)]">
                        {item.status.required
                          ? isId
                            ? 'Wajib untuk stabilitas 24/7'
                            : 'Required for 24/7 stability'
                          : isId
                            ? 'Opsional · Tidak diminta otomatis'
                            : 'Optional · Never auto-requested'}
                      </span>
                    </div>
                  </div>
                  <span
                    className={`shrink-0 rounded-md border px-2 py-0.5 text-[11px] font-bold tracking-wide ${badge.className}`}
                  >
                    {badge.label}
                  </span>
                </div>
                <p className="text-xs leading-relaxed text-[var(--md-on-surface-variant)]">{item.purpose}</p>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                {isGranted ? (
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#065F46] dark:text-[#34D399]">
                    <CheckCircle2 className="h-4 w-4" />
                    {item.key === 'location' && snapshot.isNativeAndroid
                      ? isId
                        ? `Aktif (${item.status.fineGranted ? 'GPS Presisi' : 'Lokasi Perkiraan'})`
                        : `Active (${item.status.fineGranted ? 'Precise GPS' : 'Approximate'})`
                      : isId
                        ? 'Aktif & siap digunakan'
                        : 'Active and ready'}
                  </span>
                ) : isBlocked ? (
                  <button
                    type="button"
                    onClick={() => bridge.openAppPermissionsSettings()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-1.5 text-xs font-semibold text-rose-700 dark:text-rose-300 hover:bg-rose-500/20"
                  >
                    <ShieldAlert className="h-3.5 w-3.5" />
                    {isId ? 'Izinkan di Pengaturan Android' : 'Allow in Android Settings'}
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      disabled={!snapshot.isNativeAndroid}
                      onClick={item.onRequest}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-800 dark:text-emerald-200 transition hover:bg-emerald-500/25 disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      {item.actionLabel}
                    </button>
                    {snapshot.isNativeAndroid && item.status.state === 'DENIED' && (
                      <button
                        type="button"
                        onClick={() => bridge.openAppPermissionsSettings()}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-black/[0.1] dark:border-white/[0.14] bg-[var(--md-surface-container-high)] px-3 py-1.5 text-xs font-semibold text-[var(--md-on-surface)] transition hover:border-emerald-500/40"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        {isId ? 'Pengaturan' : 'Settings'}
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Mandatory On-Demand GPS Diagnostic */}
      <div className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-black/[0.08] dark:border-white/[0.08] pb-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <LocateFixed className="h-4 w-4 text-cyan-700 dark:text-cyan-400" />
              <h4 className="text-sm font-semibold text-[var(--md-on-surface)]">
                {isId
                  ? 'GPS Perangkat On-Demand & Kebijakan Lokasi Wajib'
                  : 'On-Demand Device GPS & Mandatory Location Policy'}
              </h4>
            </div>
            <p className="text-xs text-[var(--md-on-surface-variant)]">
              {isId
                ? 'Lokasi wajib aktif secara default namun hanya diambil on-demand saat verifikasi/koneksi, tanpa polling latar belakang dan tanpa fallback IP.'
                : 'Location policy is mandatory by default and queried on-demand during verification/connect only, with no background polling or IP fallback.'}
            </p>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-[11px] font-semibold ${
              snapshot.location.granted || !snapshot.isNativeAndroid
                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                : 'border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300'
            }`}
          >
            <Lock className="h-3 w-3" />
            {snapshot.isNativeAndroid
              ? snapshot.location.granted
                ? isId
                  ? 'Kebijakan Wajib · Izin AKTIF'
                  : 'Mandatory · Permission GRANTED'
                : isId
                  ? 'Kebijakan Wajib · Izin DIPERLUKAN'
                  : 'Mandatory · Permission REQUIRED'
              : isId
                ? 'Kebijakan Lokasi: WAJIB'
                : 'Location Policy: MANDATORY'}
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5 text-xs text-[var(--md-on-surface-variant)]">
            <div>
              {isId ? 'Status konteks saat ini: ' : 'Current context status: '}
              <span className="font-mono text-[var(--md-on-surface)]">
                {deviceContext?.locationStatus === 'GEOCODING_FAILED'
                  ? isId
                    ? `Geocoding gagal (${deviceContext.locationCoordinates || 'koordinat tidak tersedia'})`
                    : `Geocoding failed (${deviceContext.locationCoordinates || 'coordinates unavailable'})`
                  : deviceContext?.locationStatus &&
                      deviceContext.locationStatus !== 'AVAILABLE'
                    ? `${deviceContext.locationStatus}: ${deviceContext.locationStatusDetail || deviceContext.locationLabel || 'Lokasi tidak tersedia'}`
                    : deviceContext?.locationLabel || 'Lokasi tidak tersedia'}
              </span>
            </div>
            {deviceContext?.locationCoordinates ? (
              <div>
                {isId ? 'Koordinat tersimpan: ' : 'Saved coordinates: '}
                <span className="font-mono text-[var(--md-primary)]">{deviceContext.locationCoordinates}</span>
              </div>
            ) : null}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {snapshot.isNativeAndroid && (
              <button
                type="button"
                onClick={() => openDeviceLocationSettings()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-black/[0.1] dark:border-white/[0.14] bg-[var(--md-surface-container-high)] px-3 py-2 text-xs font-semibold text-[var(--md-on-surface)] transition hover:border-cyan-500/40"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                <span>{isId ? 'Setelan GPS' : 'GPS Settings'}</span>
              </button>
            )}
            <button
              type="button"
              disabled={capturingLocation}
              onClick={() => void handleCaptureLocationNow()}
              className="inline-flex items-center gap-2 rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-3.5 py-2 text-xs font-semibold text-cyan-800 dark:text-cyan-200 transition hover:bg-cyan-500/25 disabled:opacity-50"
            >
              <LocateFixed className="h-3.5 w-3.5" />
              <span>
                {capturingLocation
                  ? isId
                    ? 'Mengambil Sinyal GPS...'
                    : 'Acquiring GPS Fix...'
                  : isId
                    ? 'Ambil Lokasi GPS Sekarang'
                    : 'Capture GPS Location Now'}
              </span>
            </button>
          </div>
        </div>

        {locationResult ? (
          locationResult.ok ? (
            <div className="rounded-lg border border-emerald-500/35 bg-emerald-500/10 p-3.5 text-xs space-y-1.5">
              <p className="font-semibold text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>
                  {isId ? 'Lokasi Perangkat Segar Terverifikasi' : 'Fresh Device Location Verified'}
                </span>
              </p>
              <div className="grid grid-cols-1 gap-1 sm:grid-cols-2 text-[var(--md-on-surface)]">
                <p>
                  {isId ? 'Wilayah/Alamat: ' : 'Region/Address: '}
                  <span className="font-semibold text-[var(--md-on-surface)]">
                    {locationResult.cityRegionLabel ||
                      (isId ? 'Geocoding gagal (nama wilayah/alamat tidak tersedia)' : 'Geocoding failed (address unavailable)')}
                  </span>
                </p>
                <p>
                  {isId ? 'Koordinat GPS: ' : 'GPS Coordinates: '}
                  <span className="font-mono text-[var(--md-primary)]">
                    {formatLocationCoordinates(locationResult.latitude, locationResult.longitude) ||
                      (isId ? 'Tidak valid' : 'Invalid')}
                  </span>
                </p>
                <p>
                  {isId ? 'Presisi & Provider: ' : 'Precision & Provider: '}
                  <span className="font-mono text-[var(--md-primary)]">
                    {locationResult.precisionLevel} ({locationResult.provider})
                  </span>
                </p>
                <p>
                  {isId ? 'Akurasi: ' : 'Accuracy: '}
                  <span className="font-mono">±{locationResult.accuracyMeters} m</span>
                </p>
                <p>
                  {isId ? 'Umur sinyal: ' : 'Fix age: '}
                  <span className="font-mono">{Math.round(locationResult.ageMs / 1000)} dtk</span>
                </p>
              </div>
            </div>
          ) : (
            <div className="rounded-lg border border-amber-500/35 bg-amber-500/10 p-3.5 text-xs space-y-2">
              <p className="font-semibold text-amber-700 dark:text-amber-300 flex items-center gap-1.5">
                <ShieldAlert className="h-4 w-4 shrink-0" />
                <span>
                  {isId ? 'Lokasi Gagal Diambil' : 'Location Capture Failed'} ({locationResult.errorCode})
                </span>
              </p>
              <p className="text-[var(--md-on-surface)]">{locationResult.errorMessage}</p>
              {snapshot.isNativeAndroid && locationResult.errorCode === 'PERMANENTLY_DENIED' ? (
                <button
                  type="button"
                  onClick={() => bridge.openAppPermissionsSettings()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/15 px-3 py-1.5 text-xs font-semibold text-rose-800 dark:text-rose-200 hover:bg-rose-500/25"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  {isId ? 'Buka Pengaturan Izin Android' : 'Open Android Permission Settings'}
                </button>
              ) : null}
            </div>
          )
        ) : null}
      </div>
    </div>
  );
};

