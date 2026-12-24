import React from 'react';
import {
  ExternalLink,
  Loader2,
  LocateFixed,
  Lock,
  MapPin,
  RefreshCw,
  ShieldAlert,
} from 'lucide-react';
import type { BotLanguage } from '../core/autoReadStoryTypes';
import type { MandatoryLocationGateEvaluation } from '../core/onDemandLocation';
import type { AppPermissionsSnapshot } from '../core/reliabilityBridge';
import { AppMark } from './AppMark';

interface MandatoryLocationPermissionPageProps {
  language: BotLanguage;
  permissions: AppPermissionsSnapshot;
  evaluation: MandatoryLocationGateEvaluation;
  verifying: boolean;
  onRequestLocationPermission: () => void;
  onOpenAppSettings: () => void;
  onOpenLocationSettings: () => void;
  onReverify: () => void;
  onContinueWithRecordedHardwareStatus?: () => void;
}

export const MandatoryLocationPermissionPage: React.FC<MandatoryLocationPermissionPageProps> = ({
  language,
  permissions,
  evaluation,
  verifying,
  onRequestLocationPermission,
  onOpenAppSettings,
  onOpenLocationSettings,
  onReverify,
  onContinueWithRecordedHardwareStatus,
}) => {
  const isId = language === 'id';
  const loc = permissions.location;

  const badgeText =
    evaluation.phase === 'VERIFYING'
      ? isId
        ? 'MEMVERIFIKASI LOKASI'
        : 'VERIFYING LOCATION'
      : evaluation.phase === 'GPS_ATTENTION_REQUIRED'
        ? isId
          ? 'GPS PERLU PERHATIAN'
          : 'GPS ATTENTION REQUIRED'
        : evaluation.isPermanentlyDenied
          ? isId
            ? 'DITOLAK PERMANEN'
            : 'PERMANENTLY DENIED'
          : loc.state === 'DENIED'
            ? isId
              ? 'IZIN DITOLAK'
              : 'PERMISSION DENIED'
            : isId
              ? 'WAJIB DIIZINKAN'
              : 'PERMISSION REQUIRED';

  return (
    <div
      role="region"
      aria-label={isId ? 'Gerbang Wajib Izin Lokasi' : 'Mandatory Location Permission Gate'}
      className="min-h-screen w-full bg-[var(--md-surface-dim)] text-[var(--md-on-surface)] flex items-center justify-center p-4 sm:p-6"
    >
      <div className="w-full max-w-xl rounded-[28px] lg-modal-glass overflow-hidden">
        <div className="border-b border-black/[0.07] dark:border-white/[0.08] px-5 py-4 sm:px-6 sm:py-5">
          <div className="flex items-start gap-3">
            <AppMark size={40} />
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-1.5 text-xs text-[var(--md-on-surface-muted)]">
                <Lock className="h-3.5 w-3.5 text-[#92400E] dark:text-[#FBBF24]" aria-hidden="true" />
                <span className="font-medium text-[var(--md-on-surface-variant)]">
                  {isId ? 'Kebijakan wajib' : 'Mandatory policy'}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-medium text-[#9F1239] dark:text-[#FB7185]">
                  {badgeText.charAt(0) + badgeText.slice(1).toLowerCase()}
                </span>
              </div>
              <h1 className="font-display text-lg sm:text-xl font-bold tracking-tight text-[var(--md-on-surface)] [text-wrap:balance]">
                {isId ? evaluation.titleId : evaluation.titleEn}
              </h1>
            </div>
          </div>
        </div>

        <div className="space-y-4 px-5 py-5 sm:px-6">
          <div className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-4 space-y-2">
            <div className="flex items-start gap-3">
              <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-cyan-500/40 bg-cyan-500/10 text-cyan-700 dark:text-cyan-300">
                {evaluation.phase === 'VERIFYING' ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : evaluation.phase === 'GPS_ATTENTION_REQUIRED' ? (
                  <ShieldAlert className="h-4 w-4 text-amber-700 dark:text-amber-300" aria-hidden="true" />
                ) : (
                  <MapPin className="h-4 w-4" aria-hidden="true" />
                )}
              </span>
              <div className="space-y-1.5 text-xs leading-relaxed text-[var(--md-on-surface)]">
                <p>{isId ? evaluation.messageId : evaluation.messageEn}</p>
                <p className="text-[11px] text-[var(--md-on-surface-variant)]">
                  {isId
                    ? 'Mengapa izin ini wajib: WA AGENT menyertakan wilayah dan koordinat perangkat pada notifikasi teknis koneksi/aktivasi developer agar identitas runtime terverifikasi. Lokasi diambil secara on-demand tanpa pelacakan latar belakang.'
                    : 'Why this is required: WA AGENT includes verified region and device coordinates in developer connection/activation notifications. Location is queried strictly on-demand with no background tracking.'}
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
            <div className="rounded-xl bg-black/[0.035] dark:bg-white/[0.04] px-3.5 py-2.5 flex items-center justify-between">
              <span className="text-[var(--md-on-surface-variant)]">{isId ? 'Izin Android' : 'Android Permission'}</span>
              <span className={loc.granted ? 'text-[#065F46] dark:text-[#34D399] font-semibold' : 'text-[#9F1239] dark:text-[#FB7185] font-semibold'}>
                {loc.granted ? (isId ? 'Diizinkan' : 'Granted') : loc.state}
              </span>
            </div>
            <div className="rounded-xl bg-black/[0.035] dark:bg-white/[0.04] px-3.5 py-2.5 flex items-center justify-between">
              <span className="text-[var(--md-on-surface-variant)]">{isId ? 'Dashboard Utama' : 'Main Dashboard'}</span>
              <span className="text-[#92400E] dark:text-[#FBBF24] font-semibold">
                {isId ? 'Terkunci' : 'Locked'}
              </span>
            </div>
          </div>

          <div className="flex flex-col gap-2.5 pt-1">
            {evaluation.phase === 'PERMISSION_REQUIRED' && (
              <>
                <button
                  type="button"
                  disabled={verifying}
                  onClick={
                    evaluation.isPermanentlyDenied ? onOpenAppSettings : onRequestLocationPermission
                  }
                  className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-full bg-[var(--md-primary)] px-4 py-2.5 text-xs font-semibold text-[var(--md-on-primary)] hover:brightness-105 disabled:opacity-50"
                >
                  <LocateFixed className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {evaluation.isPermanentlyDenied
                      ? isId
                        ? 'Buka Pengaturan Aplikasi (Izin Lokasi)'
                        : 'Open App Settings (Location Permission)'
                      : isId
                        ? 'Izinkan Lokasi'
                        : 'Allow Location'}
                  </span>
                </button>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={onOpenAppSettings}
                    className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-black/[0.14] dark:border-white/[0.14] bg-[var(--md-surface-container-high)] px-3.5 py-2 text-xs font-semibold text-[var(--md-on-surface)] hover:border-[var(--md-primary)]/60"
                  >
                    <ExternalLink className="h-3.5 w-3.5 text-[var(--md-primary)]" aria-hidden="true" />
                    <span>
                      {isId ? 'Buka Pengaturan Aplikasi' : 'Open App Settings'}
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={verifying}
                    onClick={onReverify}
                    className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-3.5 py-2 text-xs font-semibold text-[var(--md-primary)] hover:border-[var(--md-primary)] disabled:opacity-50"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 ${verifying ? 'animate-spin' : ''}`}
                      aria-hidden="true"
                    />
                    <span>{isId ? 'Periksa Ulang Izin' : 'Re-check Permission'}</span>
                  </button>
                </div>
              </>
            )}

            {evaluation.phase === 'VERIFYING' && (
              <button
                type="button"
                disabled
                className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-cyan-500/40 bg-cyan-500/15 px-4 py-2.5 text-xs font-semibold text-cyan-800 dark:text-cyan-200 opacity-85"
              >
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>
                  {isId ? 'Memverifikasi status lokasi perangkat...' : 'Verifying device location...'}
                </span>
              </button>
            )}

            {evaluation.phase === 'GPS_ATTENTION_REQUIRED' && (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={onOpenLocationSettings}
                    className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-full bg-amber-500 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-600"
                  >
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{isId ? 'Buka Pengaturan GPS' : 'Open GPS Settings'}</span>
                  </button>

                  <button
                    type="button"
                    disabled={verifying}
                    onClick={onReverify}
                    className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-cyan-500/40 bg-cyan-500/15 px-4 py-2 text-xs font-semibold text-cyan-800 dark:text-cyan-200 hover:bg-cyan-500/25 disabled:opacity-50"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 ${verifying ? 'animate-spin' : ''}`}
                      aria-hidden="true"
                    />
                    <span>{isId ? 'Verifikasi Ulang Lokasi' : 'Re-verify Location'}</span>
                  </button>
                </div>

                {evaluation.canAcknowledgeHardwareError &&
                  loc.granted &&
                  onContinueWithRecordedHardwareStatus && (
                    <button
                      type="button"
                      onClick={onContinueWithRecordedHardwareStatus}
                      className="inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-xl border border-black/[0.14] dark:border-white/[0.14] bg-[var(--md-surface-container)] px-3.5 py-2 text-xs font-medium text-[var(--md-on-surface)] hover:border-[var(--md-primary)]/50"
                    >
                      <span>
                        {isId
                          ? 'Masuk Dashboard (Status GPS Tercatat Jujur)'
                          : 'Enter Dashboard (Honest GPS Status Recorded)'}
                      </span>
                    </button>
                  )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
