import React, { useEffect, useState } from 'react';
import { AlertTriangle, Home, RotateCcw } from 'lucide-react';

export interface RouteSuspenseGuardProps {
  language: 'id' | 'en';
  timeoutMs?: number;
  onRetry?: () => void;
  onBackToDashboard?: () => void;
}

export function RouteSuspenseGuard({
  language,
  timeoutMs = 8_000,
  onRetry,
  onBackToDashboard,
}: RouteSuspenseGuardProps) {
  const [stalled, setStalled] = useState(false);

  useEffect(() => {
    setStalled(false);
    const delay = Math.max(500, Math.floor(timeoutMs));
    const timer = setTimeout(() => {
      setStalled(true);
    }, delay);
    return () => clearTimeout(timer);
  }, [timeoutMs]);

  if (stalled) {
    return (
      <div
        role="alert"
        className="flex min-h-[260px] flex-col items-center justify-center gap-4 rounded-2xl border border-[#F59E0B]/35 bg-[var(--md-surface-container)]/92 p-8 text-center shadow-[0_12px_40px_rgba(0,0,0,0.65)]"
      >
        <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#F59E0B]/40 bg-[#F59E0B]/15 text-[#92400E] dark:text-[#FBBF24]">
          <AlertTriangle className="h-5 w-5" aria-hidden="true" />
        </div>
        <div className="max-w-md space-y-1.5">
          <p className="font-display text-sm font-semibold text-[var(--md-on-surface)]">
            {language === 'id'
              ? 'Pemuatan modul halaman terlalu lama'
              : 'Page module is taking longer than expected'}
          </p>
          <p className="text-xs leading-relaxed text-[var(--md-on-surface-variant)]">
            {language === 'id'
              ? 'Anda dapat mencoba memuat ulang modul ini atau kembali ke Dashboard tanpa kehilangan sesi.'
              : 'You can retry loading this module or return to the Dashboard safely.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2.5">
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-[var(--md-primary)]/50 bg-[var(--md-primary-container)] px-4 py-2 text-xs font-semibold text-[var(--md-on-surface)] transition-colors hover:brightness-110"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{language === 'id' ? 'Coba Muat Ulang' : 'Retry Module'}</span>
            </button>
          )}
          {onBackToDashboard && (
            <button
              type="button"
              onClick={onBackToDashboard}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container-high)] px-4 py-2 text-xs font-semibold text-[var(--md-on-surface)] transition-colors hover:border-[var(--md-primary)]/50"
            >
              <Home className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{language === 'id' ? 'Kembali ke Dashboard' : 'Back to Dashboard'}</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-[260px] flex-col items-center justify-center gap-4 rounded-2xl lg-surface p-8 text-center"
    >
      <div className="h-8 w-8 animate-spin rounded-full border-2 border-[var(--md-primary)]/25 border-t-[var(--md-primary)]" />
      <p className="font-mono text-xs text-[var(--md-on-surface-variant)]">
        {language === 'id' ? 'Memuat modul halaman...' : 'Loading workspace module...'}
      </p>
    </div>
  );
}
