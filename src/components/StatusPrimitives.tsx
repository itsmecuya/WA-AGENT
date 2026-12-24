import React, { useMemo } from 'react';
import QRCode from 'qrcode';
import type { AccountConnectionState } from '../core/types';
import type {
  AuthSessionStatus,
  BotConnectionState,
  BotLanguage,
  UnifiedConnectionState,
} from '../core/autoReadStoryTypes';
import {
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Loader2,
  QrCode,
  Square,
  WifiOff,
} from 'lucide-react';

export type PulseStatusTone = 'success' | 'warning' | 'cyan' | 'error' | 'muted';

const TONE_DOT_CLASSES: Record<PulseStatusTone, { dot: string; ring: string }> = {
  success: { dot: 'bg-[#10B981]', ring: 'bg-[#10B981]/65' },
  warning: { dot: 'bg-[#F59E0B]', ring: 'bg-[#F59E0B]/65' },
  cyan: { dot: 'bg-[var(--md-primary-container)]', ring: 'bg-[var(--md-primary)]/70' },
  error: { dot: 'bg-[#F43F5E]', ring: 'bg-[#F43F5E]/60' },
  muted: { dot: 'bg-[#71717A]/80', ring: 'bg-[#71717A]/40' },
};

export const PulseStatusDot: React.FC<{
  active?: boolean;
  tone?: PulseStatusTone;
  size?: 'sm' | 'md';
  label?: string;
  className?: string;
}> = ({ active = false, tone = 'muted', size = 'sm', label, className = '' }) => {
  const palette = TONE_DOT_CLASSES[tone];
  const dim = size === 'md' ? 'h-2.5 w-2.5' : 'h-2 w-2';
  return (
    <span
      className={`relative inline-flex shrink-0 items-center justify-center ${dim} ${className}`}
      role={label ? 'status' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      data-status-active={active ? 'true' : 'false'}
    >
      {active && (
        <span
          aria-hidden="true"
          className={`cuyara-pulse-ring absolute inset-0 rounded-full ${palette.ring}`}
        />
      )}
      <span className={`relative inline-flex rounded-full ${dim} ${palette.dot}`} />
    </span>
  );
};

interface StateBadgeProps {
  state: AccountConnectionState;
  isConfirmedOnline: boolean;
}

export const AccountStateText: React.FC<StateBadgeProps> = ({ state, isConfirmedOnline }) => {
  if (isConfirmedOnline) {
    return (
      <span className="inline-flex items-center gap-2 text-xs font-medium text-[#065F46] dark:text-[#34D399]">
        <PulseStatusDot active tone="success" />
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>Connected</span>
      </span>
    );
  }

  switch (state) {
    case 'V2_SOURCE_PENDING':
      return (
        <span className="inline-flex items-center gap-2 text-xs font-medium text-[#92400E] dark:text-[#FBBF24]">
          <PulseStatusDot active tone="warning" />
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>V2 Source Pending</span>
        </span>
      );
    case 'QR_REQUIRED':
    case 'LOGGED_OUT':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#92400E] dark:text-[#FBBF24]">
          <QrCode className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{state === 'LOGGED_OUT' ? 'Logged Out (QR Required)' : 'QR Pairing Required'}</span>
        </span>
      );
    case 'INITIALIZING':
    case 'CONNECTING':
    case 'RECONNECTING':
      return (
        <span className="inline-flex items-center gap-2 text-xs font-medium text-[var(--md-primary)]">
          <PulseStatusDot active tone="cyan" />
          <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" aria-hidden="true" />
          <span>{state === 'RECONNECTING' ? 'Reconnecting' : 'Connecting'}</span>
        </span>
      );
    case 'ERROR':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#9F1239] dark:text-[#FB7185]">
          <PulseStatusDot tone="error" />
          <XCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Error</span>
        </span>
      );
    case 'STOPPED':
    default:
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--md-on-surface-variant)]">
          <PulseStatusDot tone="muted" />
          <Square className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Stopped</span>
        </span>
      );
  }
};

export const BotConnectionStateBadge: React.FC<{
  state: BotConnectionState;
  isMock: boolean;
  language?: BotLanguage;
  sessionExists?: boolean;
  authSessionStatus?: AuthSessionStatus;
  runtimeState?: string;
  unifiedConnectionState?: UnifiedConnectionState;
  stoppedByUser?: boolean;
  desiredState?: string;
}> = ({
  state,
  isMock,
  language = 'id',
  sessionExists,
  authSessionStatus,
  runtimeState,
  unifiedConnectionState,
  stoppedByUser,
  desiredState,
}) => {
  const mockSuffix = isMock ? ' (Mock)' : '';

  if (
    unifiedConnectionState === 'SESSION_RESTORING' &&
    state !== 'CONNECTED' &&
    state !== 'NETWORK_OFFLINE' &&
    state !== 'LOGGED_OUT'
  ) {
    return (
      <span className="inline-flex items-center gap-2 text-xs font-medium text-[var(--md-primary)]">
        <PulseStatusDot active tone="cyan" />
        <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" aria-hidden="true" />
        <span>
          {language === 'id' ? 'Memulihkan sesi tersimpan' : 'Restoring saved session'}
          {mockSuffix}
        </span>
      </span>
    );
  }

  if (unifiedConnectionState === 'RECOVERY_FAILED' && state !== 'CONNECTED') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#9F1239] dark:text-[#FB7185]">
        <PulseStatusDot tone="error" />
        <XCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{language === 'id' ? 'Pemulihan terhambat' : 'Recovery failed'}</span>
      </span>
    );
  }

  switch (state) {
    case 'CONNECTED': {
      const isBotRunning = !runtimeState || runtimeState === 'RUNNING';
      return (
        <span className="inline-flex items-center gap-2 text-xs font-medium text-[#065F46] dark:text-[#34D399]">
          <PulseStatusDot active tone={isMock ? 'warning' : 'success'} />
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>
            {language === 'id'
              ? isBotRunning
                ? 'Terhubung · Bot sedang berjalan'
                : 'Terhubung'
              : isBotRunning
              ? 'Connected · Bot running'
              : 'Connected'}
            {mockSuffix}
          </span>
        </span>
      );
    }
    case 'QR_REQUIRED':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#92400E] dark:text-[#FBBF24]">
          <PulseStatusDot active tone="warning" />
          <QrCode className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>
            {language === 'id' ? 'Menunggu pairing (Scan QR)' : 'Waiting for pairing (Scan QR)'}
            {mockSuffix}
          </span>
        </span>
      );
    case 'PAIRING_CODE_REQUIRED':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#92400E] dark:text-[#FBBF24]">
          <PulseStatusDot active tone="warning" />
          <QrCode className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>
            {language === 'id' ? 'Menunggu pairing (Kode)' : 'Waiting for pairing (Code)'}
            {mockSuffix}
          </span>
        </span>
      );
    case 'CONNECTING':
    case 'RECONNECTING':
      return (
        <span className="inline-flex items-center gap-2 text-xs font-medium text-[var(--md-primary)]">
          <PulseStatusDot active tone="cyan" />
          <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" aria-hidden="true" />
          <span>
            {state === 'RECONNECTING'
              ? language === 'id'
                ? 'Menghubungkan ulang otomatis'
                : 'Auto-reconnecting'
              : language === 'id'
              ? 'Sedang menghubungkan'
              : 'Connecting'}
            {mockSuffix}
          </span>
        </span>
      );
    case 'NETWORK_OFFLINE':
      return (
        <span className="inline-flex items-center gap-2 text-xs font-medium text-[#92400E] dark:text-[#FBBF24]">
          <PulseStatusDot active tone="warning" />
          <WifiOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>
            {language === 'id'
              ? 'Menunggu jaringan · Sesi aman'
              : 'Waiting for network · Session saved'}
            {mockSuffix}
          </span>
        </span>
      );
    case 'LOGGED_OUT':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#92400E] dark:text-[#FBBF24]">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>
            {language === 'id' ? 'Belum terhubung (Sesi keluar)' : 'Not connected (Logged out)'}
          </span>
        </span>
      );
    case 'ERROR':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#9F1239] dark:text-[#FB7185]">
          <PulseStatusDot tone="error" />
          <XCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{language === 'id' ? 'Gagal menghubungkan' : 'Connection failed'}</span>
        </span>
      );
    case 'DISCONNECTED':
    default: {
      const hasSavedSession = Boolean(
        sessionExists === true ||
          authSessionStatus === 'AUTH_SESSION_VALID' ||
          authSessionStatus === 'AUTH_SESSION_PRESENT' ||
          authSessionStatus === 'AUTH_SESSION_RESTORING'
      );
      const isPausedByOperator = Boolean(
        stoppedByUser === true ||
          desiredState === 'STOPPED' ||
          (unifiedConnectionState === 'STOPPED' && desiredState !== 'STARTED')
      );
      if (hasSavedSession && isPausedByOperator) {
        return (
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--md-on-surface-variant)]">
            <PulseStatusDot tone="muted" />
            <Square className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>
              {language === 'id'
                ? 'Bot dihentikan · Sesi tersimpan'
                : 'Bot stopped · Session saved'}
            </span>
          </span>
        );
      }
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--md-on-surface-variant)]">
          <PulseStatusDot tone={hasSavedSession ? 'warning' : 'muted'} />
          <Square className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>
            {language === 'id'
              ? hasSavedSession
                ? 'Koneksi terputus · Sesi tersimpan'
                : 'Belum terhubung'
              : hasSavedSession
              ? 'Disconnected · Session saved'
              : 'Not connected'}
          </span>
        </span>
      );
    }
  }
};

/**
 * Generates an ISO/IEC 18004 scannable QR code SVG directly from Baileys' `qr` payload.
 */
export const ScannableQrSvg: React.FC<{
  payload: string;
  label: string;
  expired?: boolean;
}> = ({ payload, label, expired = false }) => {
  const matrix = useMemo(() => {
    if (!payload) return null;
    try {
      const qr = QRCode.create(payload, { errorCorrectionLevel: 'M' });
      return {
        size: qr.modules.size,
        data: qr.modules.data,
      };
    } catch {
      return null;
    }
  }, [payload]);

  if (!matrix) {
    return (
      <div className="flex h-[216px] w-[216px] items-center justify-center rounded-xl border border-dashed border-black/[0.1] dark:border-white/[0.1] bg-[var(--md-surface)] p-4 text-center text-xs text-[var(--md-on-surface-variant)]">
        Invalid QR payload
      </div>
    );
  }

  const { size, data } = matrix;
  const quietZone = 2;
  const totalSize = size + quietZone * 2;
  const filledRects: Array<{ x: number; y: number }> = [];
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      if (data[y * size + x]) {
        filledRects.push({ x: x + quietZone, y: y + quietZone });
      }
    }
  }

  return (
    <div
      className={`relative inline-flex flex-col items-center gap-2 rounded-xl border border-black/[0.12] dark:border-white/[0.12] bg-[#FFFFFF] p-3 transition-opacity ${
        expired ? 'opacity-45' : 'opacity-100'
      }`}
    >
      <svg
        width="196"
        height="196"
        viewBox={`0 0 ${totalSize} ${totalSize}`}
        role="img"
        aria-label={`Scannable WhatsApp QR code for ${label}`}
        shapeRendering="crispEdges"
      >
        <rect width={totalSize} height={totalSize} fill="#FFFFFF" />
        {filledRects.map((cell) => (
          <rect
            key={`${cell.x}-${cell.y}`}
            x={cell.x}
            y={cell.y}
            width={1}
            height={1}
            fill="#030303"
          />
        ))}
      </svg>
    </div>
  );
};

export const DeterministicQrSvg = ScannableQrSvg;
