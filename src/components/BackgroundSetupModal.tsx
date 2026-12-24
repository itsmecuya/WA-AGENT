import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import type { BotLanguage } from '../core/autoReadStoryTypes';
import type {
  BackgroundReliabilityStatus,
  ReliabilityCheckVerification,
  SystemReliabilityAdapter,
} from '../core/reliabilityBridge';
import { AppMark } from './AppMark';
import {
  BatteryCharging,
  Bell,
  CheckCircle2,
  ExternalLink,
  Info,
  Lock,
  Power,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  X,
} from 'lucide-react';

interface BackgroundSetupModalProps {
  open: boolean;
  language: BotLanguage;
  status: BackgroundReliabilityStatus;
  adapter: SystemReliabilityAdapter;
  onClosePreviewOrCompleted: () => void;
}

interface ActionNotice {
  tone: 'info' | 'warning' | 'success';
  title: string;
  detail: string;
}

const PREVIEW_OEM_PROFILES: Array<{ label: string; value: string; key: string }> = [
  { label: 'Preview Generic', value: 'Browser Preview', key: 'generic' },
  { label: 'Xiaomi / MIUI', value: 'Xiaomi Redmi', key: 'xiaomi' },
  { label: 'OPPO / ColorOS', value: 'OPPO', key: 'oppo' },
  { label: 'Vivo / iQOO', value: 'Vivo', key: 'vivo' },
  { label: 'Samsung', value: 'Samsung', key: 'samsung' },
];

function getCheckBadgeMeta(
  state: ReliabilityCheckVerification,
  isId: boolean
): { label: string; className: string } {
  if (state === 'ACTIVE') {
    return {
      label: isId ? 'Aktif' : 'Active',
      className: 'text-[#065F46] dark:text-[#34D399]',
    };
  }
  if (state === 'INACTIVE') {
    return {
      label: isId ? 'Belum aktif' : 'Inactive',
      className: 'text-[#9F1239] dark:text-[#FB7185]',
    };
  }
  return {
    label: isId ? 'Perlu dicek' : 'Cannot verify',
    className: 'text-[#92400E] dark:text-[#FBBF24]',
  };
}

function getOemBatteryButtonLabel(
  status: BackgroundReliabilityStatus,
  isId: boolean
): string {
  switch (status.oemProfileKey) {
    case 'xiaomi':
      return isId
        ? 'Buka Pengaturan Baterai Xiaomi (MIUI/HyperOS)'
        : 'Open Xiaomi (MIUI/HyperOS) Battery Settings';
    case 'oppo':
      return isId
        ? 'Buka Pengaturan Baterai OPPO (ColorOS)'
        : 'Open OPPO (ColorOS) Battery Settings';
    case 'vivo':
      return isId
        ? 'Buka Pengaturan Baterai Vivo / iQOO'
        : 'Open Vivo / iQOO Battery Settings';
    case 'samsung':
      return isId
        ? 'Buka Pengaturan Baterai Samsung'
        : 'Open Samsung Battery Settings';
    case 'huawei':
      return isId
        ? 'Buka Pengaturan Baterai Huawei'
        : 'Open Huawei Battery Settings';
    default:
      return isId ? 'Buka Pengaturan Baterai OEM' : 'Open OEM Battery Settings';
  }
}

export const BackgroundSetupModal: React.FC<BackgroundSetupModalProps> = ({
  open,
  language,
  status,
  adapter,
  onClosePreviewOrCompleted,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const isId = language === 'id';
  const [actionNotice, setActionNotice] = useState<ActionNotice | null>(null);

  const canDismissWithoutCompleting =
    !status.isNativeAndroid || (status.allRequiredReady && status.setupCompleted);

  useEffect(() => {
    if (!open || !canDismissWithoutCompleting || typeof window === 'undefined') return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClosePreviewOrCompleted();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, canDismissWithoutCompleting, onClosePreviewOrCompleted]);

  // Re-check status automatically whenever the user returns from OS Settings / tab switch.
  useEffect(() => {
    if (!open || typeof window === 'undefined' || !adapter.refreshStatus) return;

    const syncOnReturn = () => {
      adapter.refreshStatus?.();
    };
    const onVisibility = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        syncOnReturn();
      }
    };

    window.addEventListener('focus', syncOnReturn);
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', onVisibility);
    }

    return () => {
      window.removeEventListener('focus', syncOnReturn);
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', onVisibility);
      }
    };
  }, [open, adapter]);

  const checkStates = status.checkStates;
  const requiredStates: ReliabilityCheckVerification[] = [
    checkStates.autostart,
    checkStates.notifications,
    checkStates.batteryOptimization,
  ];
  const allStates: ReliabilityCheckVerification[] = [
    checkStates.autostart,
    checkStates.notifications,
    checkStates.batteryOptimization,
    checkStates.autoRevoke,
  ];

  const completedRequiredCount = requiredStates.filter((s) => s === 'ACTIVE').length;
  const completedAllCount = allStates.filter((s) => s === 'ACTIVE').length;
  const inactiveCount = allStates.filter((s) => s === 'INACTIVE').length;
  const unverifiableCount = allStates.filter((s) => s === 'UNVERIFIABLE').length;
  const progressPercent = Math.round((completedAllCount / 4) * 100);

  const autostartBadge = getCheckBadgeMeta(checkStates.autostart, isId);
  const notificationsBadge = getCheckBadgeMeta(checkStates.notifications, isId);
  const batteryBadge = getCheckBadgeMeta(checkStates.batteryOptimization, isId);
  const autoRevokeBadge = getCheckBadgeMeta(checkStates.autoRevoke, isId);

  const triggerNativeOrPreviewAction = (
    action: () => BackgroundReliabilityStatus,
    nativeTitleId: string,
    nativeTitleEn: string,
    previewSettingNameId: string,
    previewSettingNameEn: string,
    targetIntent: string
  ) => {
    action();
    if (status.isNativeAndroid) {
      setActionNotice({
        tone: 'info',
        title: isId ? nativeTitleId : nativeTitleEn,
        detail: isId
          ? `Intent ${targetIntent} dibuka. Status izin tidak dianggap aktif hanya dari klik tombol dan akan diperiksa ulang otomatis saat Anda kembali.`
          : `Opened ${targetIntent}. Status is never marked active just by clicking and will re-check automatically on return.`,
      });
    } else {
      setActionNotice({
        tone: 'warning',
        title: isId
          ? `Pengaturan Android Membutuhkan Perangkat Asli (${previewSettingNameId})`
          : `Requires Native Android Device (${previewSettingNameEn})`,
        detail: isId
          ? `Browser Preview tidak dapat membuka Settings sistem (${targetIntent}) atau membaca izin Android nyata. Gunakan panel Simulator Pengujian Preview di atas untuk menguji alur status 0/3 → 3/3.`
          : `Browser Preview cannot launch OS Settings (${targetIntent}) or read real Android permissions. Use the Preview Simulator controls above to test state transitions.`,
      });
    }
  };

  const handleManualRefresh = () => {
    const refreshed = adapter.refreshStatus ? adapter.refreshStatus() : adapter.getStatus();
    setActionNotice({
      tone: 'success',
      title: isId ? 'Status Diperiksa Ulang' : 'Status Re-Checked',
      detail: refreshed.isNativeAndroid
        ? isId
          ? `Status terbaru dibaca dari Android Native API (Izin Wajib: ${
              [
                refreshed.checkStates.autostart,
                refreshed.checkStates.notifications,
                refreshed.checkStates.batteryOptimization,
              ].filter((s) => s === 'ACTIVE').length
            }/3).`
          : 'Refreshed live status from Android Native APIs.'
        : isId
        ? 'Status Browser Preview Web Simulator disegarkan tanpa memalsukan izin Android native.'
        : 'Browser Preview Web Simulator state refreshed without fabricating native permissions.',
    });
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-labelledby="cuyara-bg-setup-title"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: prefersReducedMotion ? 0.05 : 0.2 }}
          onClick={() => {
            if (canDismissWithoutCompleting) {
              onClosePreviewOrCompleted();
            }
          }}
          className="fixed inset-0 z-50 flex items-start sm:items-center justify-center overflow-y-auto overscroll-contain bg-black/45 dark:bg-black/65 p-3 sm:p-5 backdrop-blur-[6px]"
        >
          <motion.div
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.97, y: 10 }}
            animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.98, y: 6 }}
            transition={{ duration: prefersReducedMotion ? 0.05 : 0.2, ease: [0.2, 0, 0, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="my-2 sm:my-auto w-full max-w-2xl max-h-[92dvh] overflow-y-auto overscroll-contain rounded-[28px] lg-modal-glass text-[var(--md-on-surface)]"
          >
            {/* Header */}
            <div className="border-b border-black/[0.07] dark:border-white/[0.08] px-5 py-4 sm:px-6 sm:py-5">
              <div className="flex items-start justify-between gap-3 sm:gap-4">
                <div className="flex items-start gap-3 min-w-0">
                  <AppMark size={40} />
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5 text-xs text-[var(--md-on-surface-muted)]">
                      <span className="font-medium text-[var(--md-primary)]">
                        {isId ? 'Optimasi latar belakang' : 'Background optimization'}
                      </span>
                      {status.isNativeAndroid && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{isId ? 'Setup wajib Android' : 'Android mandatory'}</span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        {status.isNativeAndroid
                          ? `${status.manufacturer}${status.model ? ` ${status.model}` : ''} · API ${status.androidSdk}`
                          : `Simulator preview · API ${status.androidSdk}`}
                      </span>
                    </div>
                    <h2
                      id="cuyara-bg-setup-title"
                      className="font-display text-lg sm:text-xl font-bold tracking-tight text-[var(--md-on-surface)] [text-wrap:balance]"
                    >
                      {isId
                        ? 'Aktifkan izin agar bot tetap berjalan'
                        : 'Enable permissions to keep the bot running'}
                    </h2>
                    <p className="text-xs leading-relaxed text-[var(--md-on-surface-variant)]">
                      {status.isNativeAndroid
                        ? isId
                          ? 'Android sering menutup proses di latar belakang. Lengkapi 3 izin wajib di bawah supaya bot tidak berhenti sendiri.'
                          : 'Android OEMs often stop background processes. Complete the 3 required permissions below.'
                        : isId
                        ? 'Anda membuka mode pratinjau browser. Izin Android asli tidak bisa dibaca dari browser dan hanya bisa diuji lewat simulator.'
                        : 'Running in browser preview. Native Android permissions cannot be read from a browser; use the simulator below to test.'}
                    </p>
                  </div>
                </div>

                {canDismissWithoutCompleting ? (
                  <button
                    type="button"
                    onClick={onClosePreviewOrCompleted}
                    aria-label={isId ? 'Tutup dialog izin latar belakang' : 'Close background setup'}
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-black/[0.05] dark:bg-white/[0.08] text-[var(--md-on-surface-variant)] hover:bg-black/[0.08] dark:hover:bg-white/[0.12] hover:text-[var(--md-on-surface)]"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                ) : (
                  <span
                    title={isId ? 'Lengkapi 3 izin wajib terlebih dahulu' : 'Complete required steps first'}
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#F59E0B]/12 text-[#92400E] dark:text-[#FBBF24]"
                  >
                    <Lock className="h-4 w-4" aria-hidden="true" />
                  </span>
                )}
              </div>

              {/* Progress Strip */}
              <div className="mt-4 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap items-center gap-2 text-[var(--md-on-surface-variant)] tabular-nums">
                    <span className="font-semibold text-[var(--md-on-surface)]">
                      {isId
                        ? `Izin wajib ${completedRequiredCount}/3`
                        : `Required ${completedRequiredCount}/3`}
                    </span>
                    <span aria-hidden="true" className="text-[var(--md-on-surface-muted)]">·</span>
                    <span>
                      {isId
                        ? `${completedAllCount} aktif · ${inactiveCount} belum aktif · ${unverifiableCount} perlu dicek`
                        : `${completedAllCount} active · ${inactiveCount} inactive · ${unverifiableCount} unverifiable`}
                    </span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={handleManualRefresh}
                      className="inline-flex items-center gap-1.5 rounded-full bg-black/[0.045] dark:bg-white/[0.07] px-2.5 py-1 text-xs font-medium text-[var(--md-primary)] hover:bg-black/[0.07] dark:hover:bg-white/[0.11]"
                    >
                      <RefreshCw className="h-3 w-3" aria-hidden="true" />
                      <span>{isId ? 'Periksa ulang' : 'Refresh'}</span>
                    </button>
                    <span
                      className={`text-xs font-semibold tabular-nums ${
                        status.allRequiredReady
                          ? 'text-[#065F46] dark:text-[#34D399]'
                          : 'text-[var(--md-on-surface-variant)]'
                      }`}
                    >
                      {progressPercent}%
                    </span>
                  </div>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/[0.07] dark:bg-white/[0.09]">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      status.allRequiredReady ? 'bg-[#10B981]' : 'bg-[var(--md-primary)]'
                    }`}
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Body Checklist */}
            <div className="max-h-[64vh] space-y-3 overflow-y-auto px-4 py-4 sm:px-6">
              {/* Browser Preview Web Simulator Bar */}
              {!status.isNativeAndroid && (
                <div className="rounded-2xl bg-black/[0.035] dark:bg-white/[0.04] p-3.5 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Smartphone className="h-4 w-4 text-[var(--md-primary)]" aria-hidden="true" />
                      <span className="text-xs font-semibold text-[var(--md-on-surface)]">
                        {isId ? 'Simulator pratinjau browser' : 'Browser preview simulator'}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        adapter.resetPreviewSimulation?.();
                        setActionNotice({
                          tone: 'info',
                          title: isId ? 'Simulator Direset ke 0/3' : 'Simulator Reset to 0/3',
                          detail: isId
                            ? 'Semua status simulasi dikembalikan ke kondisi awal (Autostart belum aktif, status sistem tidak dapat diverifikasi di browser).'
                            : 'Simulated checks returned to initial state.',
                        });
                      }}
                      className="inline-flex items-center gap-1 rounded-full bg-[var(--md-surface)] px-2.5 py-1 text-[11px] font-medium text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)] border border-black/[0.07] dark:border-white/[0.08]"
                    >
                      <RotateCcw className="h-3 w-3" aria-hidden="true" />
                      <span>{isId ? 'Reset' : 'Reset'}</span>
                    </button>
                  </div>

                  <p className="text-[11px] leading-relaxed text-[var(--md-on-surface-variant)]">
                    {isId
                      ? 'Kontrol ini hanya untuk mencoba alur progres 0/3 → 3/3 di browser tanpa perangkat Android.'
                      : 'Use these toggles to test the 0/3 → 3/3 UI progression in browser preview.'}
                  </p>

                  {/* OEM Profile Selector */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] text-[var(--md-on-surface-muted)] mr-1">
                      {isId ? 'Profil:' : 'Profile:'}
                    </span>
                    {PREVIEW_OEM_PROFILES.map((oem) => {
                      const active = status.oemProfileKey === oem.key;
                      return (
                        <button
                          key={oem.key}
                          type="button"
                          onClick={() => adapter.setPreviewManufacturer?.(oem.value)}
                          className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors ${
                            active
                              ? 'bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)]'
                              : 'bg-[var(--md-surface)] text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]'
                          }`}
                        >
                          {oem.label}
                        </button>
                      );
                    })}
                  </div>

                  {/* Simulator State Toggles */}
                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    <button
                      type="button"
                      onClick={() =>
                        adapter.simulatePreviewCheck?.({
                          notificationsEnabled: !status.notificationsEnabled,
                        })
                      }
                      className={`rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                        status.notificationsEnabled
                          ? 'border-[var(--md-primary)]/60 bg-[var(--md-primary-container)]/15 text-[var(--md-primary)]'
                          : 'border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] text-[var(--md-on-surface-variant)] hover:border-[var(--md-primary)]/50 hover:text-[var(--md-on-surface)]'
                      }`}
                    >
                      {status.notificationsEnabled
                        ? isId
                          ? 'Simulasi Notifikasi: AKTIF'
                          : 'Sim Notifications: ACTIVE'
                        : isId
                        ? 'Simulasi Notifikasi: TIDAK TERVERIFIKASI'
                        : 'Sim Notifications: UNVERIFIABLE'}
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        adapter.simulatePreviewCheck?.({
                          batteryOptimizationIgnored: !status.batteryOptimizationIgnored,
                        })
                      }
                      className={`rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                        status.batteryOptimizationIgnored
                          ? 'border-[var(--md-primary)]/60 bg-[var(--md-primary-container)]/15 text-[var(--md-primary)]'
                          : 'border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] text-[var(--md-on-surface-variant)] hover:border-[var(--md-primary)]/50 hover:text-[var(--md-on-surface)]'
                      }`}
                    >
                      {status.batteryOptimizationIgnored
                        ? isId
                          ? 'Simulasi Baterai Bebas: AKTIF'
                          : 'Sim Battery Unrestricted: ACTIVE'
                        : isId
                        ? 'Simulasi Baterai: TIDAK TERVERIFIKASI'
                        : 'Sim Battery: UNVERIFIABLE'}
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        adapter.simulatePreviewCheck?.({
                          autoRevokeWhitelisted: !status.autoRevokeWhitelisted,
                        })
                      }
                      className={`rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                        status.autoRevokeWhitelisted
                          ? 'border-[var(--md-primary)]/60 bg-[var(--md-primary-container)]/15 text-[var(--md-primary)]'
                          : 'border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] text-[var(--md-on-surface-variant)] hover:border-[var(--md-primary)]/50 hover:text-[var(--md-on-surface)]'
                      }`}
                    >
                      {status.autoRevokeWhitelisted
                        ? isId
                          ? 'Simulasi Auto-Revoke: AKTIF'
                          : 'Sim Auto-Revoke: ACTIVE'
                        : isId
                        ? 'Simulasi Auto-Revoke: TIDAK TERVERIFIKASI'
                        : 'Sim Auto-Revoke: UNVERIFIABLE'}
                    </button>
                  </div>
                </div>
              )}

              {/* Live Action Notice */}
              {actionNotice && (
                <div
                  role="status"
                  className={`flex items-start gap-2.5 rounded-2xl p-3.5 text-xs ${
                    actionNotice.tone === 'warning'
                      ? 'bg-[#F59E0B]/12 text-amber-800 dark:text-[#FDE68A]'
                      : actionNotice.tone === 'success'
                      ? 'bg-[#10B981]/12 text-[#065F46] dark:text-[#34D399]'
                      : 'bg-[var(--md-secondary-container)] text-[var(--md-on-secondary-container)]'
                  }`}
                >
                  <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <div className="space-y-0.5">
                    <p className="font-semibold">{actionNotice.title}</p>
                    <p className="text-[11px] opacity-90 leading-relaxed">{actionNotice.detail}</p>
                  </div>
                </div>
              )}

              {/* 1. Autostart / Run Automatically in Background */}
              <div
                className={`rounded-xl border p-4 transition-colors ${
                  checkStates.autostart === 'ACTIVE'
                    ? 'border-[var(--md-primary)]/45 bg-[var(--md-surface-container)]'
                    : 'border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)]'
                }`}
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex items-start gap-3">
                    <span
                      className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${
                        checkStates.autostart === 'ACTIVE'
                          ? 'border-[var(--md-primary)]/50 bg-[var(--md-primary-container)]/15 text-[var(--md-primary)]'
                          : 'border-[var(--md-primary)]/40 bg-[var(--md-primary-container)]/15 text-[var(--md-primary)]'
                      }`}
                    >
                      <Power className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-semibold text-[var(--md-on-surface)]">
                          {isId
                            ? '1. Jalankan Otomatis / Mulai Otomatis (Autostart)'
                            : '1. Enable Autostart / Background Launch'}
                        </h3>
                        <span className="text-[11px] font-medium text-[#9F1239] dark:text-[#FB7185]">
                          {isId ? 'Wajib' : 'Required'}
                        </span>
                        <span aria-hidden="true" className="text-[var(--md-on-surface-muted)]">·</span>
                        <span className={`text-[11px] font-semibold ${autostartBadge.className}`}>
                          {autostartBadge.label}
                        </span>
                      </div>
                      <p className="text-xs leading-relaxed text-[var(--md-on-surface-variant)]">
                        {isId
                          ? 'Arahkan ke pengaturan Autostart pabrikan (Xiaomi/OPPO/Vivo/Huawei/Samsung) lalu aktifkan untuk WA AGENT agar proses latar belakang tidak diblokir.'
                          : 'Open OEM Autostart settings and allow WA AGENT so the OS does not block background startup.'}
                      </p>
                      <p className="text-[11px] text-[var(--md-on-surface-muted)]">
                        {isId
                          ? 'Android tidak menyediakan API universal untuk membaca status Autostart secara langsung; lakukan konfirmasi manual hanya setelah Anda mengaktifkannya di Settings.'
                          : 'Android cannot universally read OEM Autostart toggles; confirm manually only after enabling it in Settings.'}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-2.5 pl-0 sm:pl-12">
                  <button
                    type="button"
                    onClick={() =>
                      triggerNativeOrPreviewAction(
                        () => adapter.openAutostartSettings(),
                        'Membuka Pengaturan Autostart OEM',
                        'Opening OEM Autostart Settings',
                        'Autostart OEM',
                        'OEM Autostart',
                        status.recommendedAutoStartIntent
                      )
                    }
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[var(--md-primary)]/50 bg-[var(--md-surface-container-high)] px-3 py-1.5 text-xs font-semibold text-[var(--md-on-surface)] hover:border-[var(--md-primary)]"
                  >
                    <span>
                      {isId ? 'Buka Pengaturan Mulai Otomatis' : 'Open Autostart Settings'}
                    </span>
                    <ExternalLink className="h-3.5 w-3.5 text-[var(--md-primary)]" aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const next = !status.autostartConfirmedByUser;
                      adapter.confirmAutostartEnabled(next);
                      setActionNotice({
                        tone: next ? 'success' : 'info',
                        title: next
                          ? isId
                            ? 'Konfirmasi Manual Autostart Disimpan'
                            : 'Manual Autostart Confirmation Saved'
                          : isId
                          ? 'Konfirmasi Autostart Dibatalkan'
                          : 'Autostart Confirmation Cleared',
                        detail: next
                          ? isId
                            ? 'Langkah Autostart ditandai aktif berdasarkan konfirmasi manual Anda (Android tidak dapat memverifikasi status ini secara otomatis).'
                            : 'Autostart marked active by manual confirmation.'
                          : isId
                          ? 'Status Autostart dikembalikan ke BELUM AKTIF.'
                          : 'Autostart returned to INACTIVE.',
                      });
                    }}
                    className={`inline-flex min-h-[36px] items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                      checkStates.autostart === 'ACTIVE'
                        ? 'border-[var(--md-primary)]/60 bg-[var(--md-primary-container)]/15 text-[var(--md-primary)]'
                        : 'border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] text-[var(--md-on-surface)] hover:border-[var(--md-primary)]/50'
                    }`}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      {checkStates.autostart === 'ACTIVE'
                        ? isId
                          ? 'Mulai Otomatis Sudah Aktif (Konfirmasi Manual)'
                          : 'Autostart Confirmed'
                        : isId
                        ? 'Saya Sudah Aktifkan Mulai Otomatis'
                        : 'I Have Enabled Autostart'}
                    </span>
                  </button>
                </div>
              </div>

              {/* 2. All Notifications */}
              <div
                className={`rounded-xl border p-4 transition-colors ${
                  checkStates.notifications === 'ACTIVE'
                    ? 'border-[var(--md-primary)]/45 bg-[var(--md-surface-container)]'
                    : 'border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)]'
                }`}
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-start gap-3">
                    <span
                      className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${
                        checkStates.notifications === 'ACTIVE'
                          ? 'border-[var(--md-primary)]/50 bg-[var(--md-primary-container)]/15 text-[var(--md-primary)]'
                          : 'border-[var(--md-primary)]/40 bg-[var(--md-primary-container)]/15 text-[var(--md-primary)]'
                      }`}
                    >
                      <Bell className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-semibold text-[var(--md-on-surface)]">
                          {isId ? '2. Izin Seluruh Notifikasi' : '2. Allow All Notifications'}
                        </h3>
                        <span className="text-[11px] font-medium text-[#9F1239] dark:text-[#FB7185]">
                          {isId ? 'Wajib' : 'Required'}
                        </span>
                        <span aria-hidden="true" className="text-[var(--md-on-surface-muted)]">·</span>
                        <span className={`text-[11px] font-semibold ${notificationsBadge.className}`}>
                          {notificationsBadge.label}
                        </span>
                      </div>
                      <p className="text-xs leading-relaxed text-[var(--md-on-surface-variant)]">
                        {isId
                          ? 'Wajib agar Foreground Service bot WhatsApp tetap terlihat oleh Android 13+ dan tidak dihentikan diam-diam.'
                          : 'Required so Android 13+ keeps the persistent bot Foreground Service alive.'}
                      </p>
                      <p className="text-[11px] text-[var(--md-on-surface-muted)]">
                        {status.isNativeAndroid
                          ? isId
                            ? 'Terverifikasi langsung melalui API POST_NOTIFICATIONS & NotificationManager Android.'
                            : 'Verified directly via Android POST_NOTIFICATIONS & NotificationManager API.'
                          : checkStates.notifications === 'ACTIVE'
                          ? isId
                            ? 'Status aktif disimulasikan di Web Preview (bukan hasil pembacaan sistem Android).'
                            : 'Active state simulated in Web Preview only.'
                          : isId
                          ? 'Di Web Preview, status izin notifikasi Android tidak dapat diverifikasi oleh sistem.'
                          : 'In Web Preview, native Android notification status cannot be verified.'}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      triggerNativeOrPreviewAction(
                        () => adapter.requestNotifications(),
                        'Membuka Pengaturan Notifikasi Android',
                        'Opening Android Notification Settings',
                        'Izin Notifikasi Android',
                        'Android Notifications',
                        'android.settings.APP_NOTIFICATION_SETTINGS'
                      )
                    }
                    className={`inline-flex min-h-[36px] shrink-0 items-center justify-center gap-1.5 rounded-lg border px-3.5 py-1.5 text-xs font-semibold ${
                      checkStates.notifications === 'ACTIVE'
                        ? 'border-[var(--md-primary)]/50 bg-[var(--md-primary-container)]/10 text-[var(--md-primary)]'
                        : 'border-[var(--md-primary)]/60 bg-[var(--md-surface-container-high)] text-[var(--md-on-surface)] hover:border-[var(--md-primary)]'
                    }`}
                  >
                    <span>
                      {isId ? 'Buka Pengaturan Notifikasi' : 'Open Notification Settings'}
                    </span>
                    <ExternalLink className="h-3.5 w-3.5 text-[var(--md-primary)]" aria-hidden="true" />
                  </button>
                </div>
              </div>

              {/* 3. Disable Battery Optimization */}
              <div
                className={`rounded-xl border p-4 transition-colors ${
                  checkStates.batteryOptimization === 'ACTIVE'
                    ? 'border-[var(--md-primary)]/45 bg-[var(--md-surface-container)]'
                    : 'border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)]'
                }`}
              >
                <div className="flex flex-col gap-3">
                  <div className="flex items-start gap-3">
                    <span
                      className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${
                        checkStates.batteryOptimization === 'ACTIVE'
                          ? 'border-[var(--md-primary)]/50 bg-[var(--md-primary-container)]/15 text-[var(--md-primary)]'
                          : 'border-[var(--md-primary)]/40 bg-[var(--md-primary-container)]/15 text-[var(--md-primary)]'
                      }`}
                    >
                      <BatteryCharging className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-semibold text-[var(--md-on-surface)]">
                          {isId
                            ? '3. Matikan Penghematan Baterai (Tidak Dibatasi)'
                            : '3. Disable Battery Optimization (Unrestricted)'}
                        </h3>
                        <span className="text-[11px] font-medium text-[#9F1239] dark:text-[#FB7185]">
                          {isId ? 'Wajib' : 'Required'}
                        </span>
                        <span aria-hidden="true" className="text-[var(--md-on-surface-muted)]">·</span>
                        <span className={`text-[11px] font-semibold ${batteryBadge.className}`}>
                          {batteryBadge.label}
                        </span>
                      </div>
                      <p className="text-xs leading-relaxed text-[var(--md-on-surface-variant)]">
                        {isId
                          ? 'Matikan Penghemat Baterai / pilih "Tidak ada pembatasan" agar Doze Mode Android tidak memutus koneksi bot WhatsApp.'
                          : 'Disable Battery Saver / choose "No restrictions" so Android Doze mode does not drop the WhatsApp socket.'}
                      </p>
                      <p className="text-[11px] text-[var(--md-on-surface-muted)]">
                        {status.isNativeAndroid
                          ? isId
                            ? 'Terverifikasi melalui PowerManager.isIgnoringBatteryOptimizations(). Membuka Settings tidak otomatis menandai aktif hingga sistem mengonfirmasi.'
                            : 'Verified via PowerManager.isIgnoringBatteryOptimizations(). Opening Settings does not mark it active until confirmed by Android.'
                          : isId
                          ? 'Pengecualian optimasi baterai hanya dapat dibaca dari perangkat Android; menekan tombol Setelan tidak mengaktifkan status secara otomatis.'
                          : 'Battery optimization exemption requires an Android device; clicking Settings never auto-enables this status.'}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 pl-0 sm:pl-12">
                    <button
                      type="button"
                      onClick={() =>
                        triggerNativeOrPreviewAction(
                          () => adapter.requestDisableBatteryOptimization(),
                          'Membuka Pengaturan Optimasi Baterai Android',
                          'Opening Battery Optimization Settings',
                          'Optimasi Baterai Android',
                          'Battery Optimization',
                          'android.settings.REQUEST_IGNORE_BATTERY_OPTIMIZATIONS'
                        )
                      }
                      className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-3.5 py-1.5 text-xs font-semibold ${
                        checkStates.batteryOptimization === 'ACTIVE'
                          ? 'border-[var(--md-primary)]/50 bg-[var(--md-primary-container)]/10 text-[var(--md-primary)]'
                          : 'border-[var(--md-primary)]/60 bg-[var(--md-surface-container-high)] text-[var(--md-on-surface)] hover:border-[var(--md-primary)]'
                      }`}
                    >
                      <span>
                        {isId ? 'Buka Optimasi Baterai Android' : 'Open Battery Optimization'}
                      </span>
                      <ExternalLink className="h-3.5 w-3.5 text-[var(--md-primary)]" aria-hidden="true" />
                    </button>

                    {status.hasOemAutostartScreen && (
                      <button
                        type="button"
                        onClick={() =>
                          triggerNativeOrPreviewAction(
                            () => adapter.openOemBatterySettings(),
                            'Membuka Pengaturan Baterai OEM',
                            'Opening OEM Battery Settings',
                            'Baterai OEM',
                            'OEM Battery Saver',
                            status.recommendedBatteryIntent
                          )
                        }
                        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container-high)] px-3 py-1.5 text-xs font-medium text-[var(--md-on-surface)] hover:border-[var(--md-primary)]/60"
                      >
                        <span>{getOemBatteryButtonLabel(status, isId)}</span>
                        <ExternalLink className="h-3.5 w-3.5 text-[var(--md-on-surface-variant)]" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* 4. App Permissions & Auto-Revoke Exemption (Always DISARANKAN) */}
              <div
                className={`rounded-xl border p-4 transition-colors ${
                  checkStates.autoRevoke === 'ACTIVE'
                    ? 'border-[var(--md-primary)]/45 bg-[var(--md-surface-container)]'
                    : 'border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)]'
                }`}
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-start gap-3">
                    <span
                      className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${
                        checkStates.autoRevoke === 'ACTIVE'
                          ? 'border-[var(--md-primary)]/50 bg-[var(--md-primary-container)]/15 text-[var(--md-primary)]'
                          : 'border-[#F59E0B]/40 bg-[#F59E0B]/15 text-[#92400E] dark:text-[#FBBF24]'
                      }`}
                    >
                      {checkStates.autoRevoke === 'ACTIVE' ? (
                        <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <ShieldAlert className="h-4 w-4" aria-hidden="true" />
                      )}
                    </span>
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-semibold text-[var(--md-on-surface)]">
                          {isId
                            ? '4. Semua Izin Aplikasi & Nonaktifkan Auto-Revoke'
                            : '4. App Permissions & Disable Auto-Revoke'}
                        </h3>
                        <span className="text-[11px] font-medium text-[var(--md-on-surface-muted)]">
                          {isId ? 'Disarankan' : 'Recommended'}
                        </span>
                        <span aria-hidden="true" className="text-[var(--md-on-surface-muted)]">·</span>
                        <span className={`text-[11px] font-semibold ${autoRevokeBadge.className}`}>
                          {autoRevokeBadge.label}
                        </span>
                      </div>
                      <p className="text-xs leading-relaxed text-[var(--md-on-surface-variant)]">
                        {isId
                          ? 'Nonaktifkan "Jeda aktivitas aplikasi jika tidak digunakan" agar izin tidak dicabut otomatis oleh Android.'
                          : 'Disable "Pause app activity if unused" so Android does not automatically revoke permissions.'}
                      </p>
                      <p className="text-[11px] text-[var(--md-on-surface-muted)]">
                        {status.isNativeAndroid
                          ? status.autoRevokeSupportedByApi
                            ? isId
                              ? 'Status Auto-Revoke diperiksa melalui PackageManager.isAutoRevokeWhitelisted (Android API 30+).'
                              : 'Auto-Revoke checked via PackageManager.isAutoRevokeWhitelisted (Android API 30+).'
                            : isId
                            ? `Perangkat Anda menggunakan API ${status.androidSdk}; Android baru mendukung pembacaan status Auto-Revoke mulai API 30.`
                            : `Device is API ${status.androidSdk}; Android Auto-Revoke status verification requires API 30+.`
                          : isId
                          ? 'Di Browser Preview, status Auto-Revoke sistem tidak dapat dibaca oleh browser. Item ini tetap berstatus DISARANKAN.'
                          : 'In Browser Preview, OS Auto-Revoke status cannot be read. This item always remains RECOMMENDED.'}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      triggerNativeOrPreviewAction(
                        () => adapter.openAppPermissionsSettings(),
                        'Membuka Pengaturan Izin Aplikasi & Auto-Revoke',
                        'Opening App Permissions & Auto-Revoke Settings',
                        'Izin Aplikasi & Auto-Revoke',
                        'App Permissions & Auto-Revoke',
                        'android.settings.APPLICATION_DETAILS_SETTINGS / ACTION_AUTO_REVOKE_PERMISSIONS'
                      )
                    }
                    className="inline-flex min-h-[36px] shrink-0 items-center justify-center gap-1.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container-high)] px-3.5 py-1.5 text-xs font-semibold text-[var(--md-on-surface)] hover:border-[var(--md-primary)]/60"
                  >
                    <span>{isId ? 'Buka Izin Aplikasi' : 'Open App Permissions'}</span>
                    <ExternalLink className="h-3.5 w-3.5 text-[var(--md-primary)]" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="flex flex-col-reverse gap-2.5 border-t border-black/[0.07] dark:border-white/[0.08] bg-[var(--md-surface-container-low)]/75 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
              <p className="text-xs text-[var(--md-on-surface-variant)]">
                {status.allRequiredReady
                  ? isId
                    ? 'Semua 3 izin wajib sudah aktif.'
                    : 'All 3 required permissions are ready.'
                  : isId
                  ? `Lengkapi 3 izin wajib (${completedRequiredCount}/3) untuk melanjutkan.`
                  : `Complete all 3 required checks (${completedRequiredCount}/3) to continue.`}
              </p>

              <div className="flex flex-wrap items-center justify-end gap-2.5">
                {!status.isNativeAndroid && (
                  <button
                    type="button"
                    onClick={onClosePreviewOrCompleted}
                    className="inline-flex min-h-[38px] items-center justify-center rounded-full border border-black/[0.08] dark:border-white/[0.1] bg-[var(--md-surface)] px-4 py-1.5 text-xs font-medium text-[var(--md-on-surface)] hover:bg-black/[0.04] dark:hover:bg-white/[0.06]"
                  >
                    {isId ? 'Tutup preview' : 'Close preview'}
                  </button>
                )}

                <button
                  type="button"
                  disabled={!status.allRequiredReady}
                  onClick={() => {
                    const updated = adapter.completeSetup();
                    if (updated.setupCompleted) {
                      onClosePreviewOrCompleted();
                    }
                  }}
                  className="cuyara-btn-interactive inline-flex min-h-[38px] items-center justify-center gap-2 rounded-full bg-[var(--md-primary)] px-5 py-1.5 text-xs font-semibold text-[var(--md-on-primary)] hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {isId ? 'Selesai & jalankan' : 'Complete & launch'}
                  </span>
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
