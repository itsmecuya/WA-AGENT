import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import defaultBannerUrl from '../assets/images/cuyara_welcome_banner_1796400954989.jpg';
import {
  COMMUNITY_WHATSAPP_URL,
  formatInstalledVersionLabel,
  getInstalledAppVersionInfo,
  getReleaseChannelLabel,
  getWelcomeAppDismissalId,
  GITHUB_RELEASES_PAGE_URL,
  isPreReleaseVersion,
  type GitHubWelcomeConfig,
} from '../core/releaseNotifier';
import { AppMark } from './AppMark';
import {
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  EyeOff,
  MessageCircle,
  Sparkles,
  User,
  X,
} from 'lucide-react';

interface WelcomePopupModalProps {
  open: boolean;
  config: GitHubWelcomeConfig;
  hasAppUpdate?: boolean;
  latestAppVersion?: string | null;
  releaseUrl?: string | null;
  onClose: () => void;
  onDismissForever: (version: string) => void;
}

export const WelcomePopupModal: React.FC<WelcomePopupModalProps> = ({
  open,
  config,
  hasAppUpdate = false,
  latestAppVersion = null,
  releaseUrl = null,
  onClose,
  onDismissForever,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const installedInfo = getInstalledAppVersionInfo();
  const isPrerelease = isPreReleaseVersion(installedInfo.versionName);
  const releaseChannel = getReleaseChannelLabel(installedInfo.versionName);
  const dismissalId = getWelcomeAppDismissalId(installedInfo);
  const [imgStage, setImgStage] = useState<'remote' | 'bundled' | 'gradient'>(
    config.imagePath ? 'remote' : 'bundled'
  );

  useEffect(() => {
    setImgStage(config.imagePath ? 'remote' : 'bundled');
  }, [config.imagePath, open]);

  useEffect(() => {
    if (!open || typeof window === 'undefined') return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  const activeImageSrc =
    imgStage === 'remote' && config.imagePath
      ? config.imagePath
      : imgStage === 'bundled'
      ? defaultBannerUrl
      : null;

  const targetReleasesUrl = releaseUrl || GITHUB_RELEASES_PAGE_URL;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-labelledby="cuyara-welcome-title"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: prefersReducedMotion ? 0.05 : 0.22 }}
          className="fixed inset-0 z-50 flex items-start sm:items-center justify-center overflow-y-auto bg-black/45 dark:bg-black/65 p-3 sm:p-4 backdrop-blur-[6px]"
          onClick={onClose}
        >
          <motion.div
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.94, y: 14 }}
            animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 8 }}
            transition={{
              duration: prefersReducedMotion ? 0.05 : 0.3,
              ease: [0.16, 1, 0.3, 1],
            }}
            onClick={(e) => e.stopPropagation()}
            className="relative my-auto max-h-[92dvh] w-full max-w-xl overflow-y-auto overscroll-contain rounded-[28px] lg-modal-glass"
          >
            {/* Hero Visual Banner (16:9) */}
            <div className="relative aspect-[16/9] w-full overflow-hidden bg-[var(--md-surface-dim)]">
              {activeImageSrc && imgStage !== 'bundled' ? (
                <img
                  src={activeImageSrc}
                  alt={config.title}
                  referrerPolicy="no-referrer"
                  onError={() => setImgStage('gradient')}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div
                  aria-hidden="true"
                  className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[var(--md-surface-dim)] via-[#0B1926] to-[#064E3B]"
                >
                  <AppMark size={72} glow />
                </div>
              )}

              {/* Contrast Scrim */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[var(--md-surface-container)] via-[var(--md-surface-container)]/40 to-[var(--md-surface-dim)]/50"
              />

              {/* Top Overlay Controls */}
              <div className="absolute inset-x-4 top-4 flex items-center justify-between gap-3">
                <span className="inline-flex items-center gap-1.5 rounded-md border border-[var(--md-primary)]/40 bg-[var(--md-surface-dim)]/85 px-2.5 py-1 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--md-primary)] backdrop-blur-sm">
                  <Sparkles className="h-3 w-3" aria-hidden="true" />
                  <span>{config.badge}</span>
                </span>

                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Tutup jendela sambutan"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-black/[0.14] dark:border-white/[0.14] bg-[var(--md-surface-dim)]/85 text-[var(--md-on-surface)] backdrop-blur-sm transition-colors hover:border-[var(--md-primary)] hover:text-[var(--md-primary)]"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              {/* Bottom Emblem Overlap */}
              <div className="absolute bottom-3 left-5 right-5 flex items-center gap-3">
                <AppMark size={42} glow />
                <div className="min-w-0 text-[11px] font-mono text-[var(--md-on-surface)]">
                  <p className="font-display text-xs font-bold tracking-wide text-[var(--md-on-surface)]">
                    WA <span className="text-[var(--md-primary)]">AGENT</span>
                  </p>
                  <p className="truncate text-[var(--md-on-surface-variant)]">
                    {formatInstalledVersionLabel(installedInfo)}
                    {isPrerelease ? ` · ${releaseChannel}` : ''} · {installedInfo.packageName}
                  </p>
                </div>
              </div>
            </div>

            {/* Body Content */}
            <div className="space-y-4 px-5 pb-6 pt-5 sm:px-6 sm:pb-6">
              <div className="space-y-2.5">
                <h2
                  id="cuyara-welcome-title"
                  className="font-display text-xl sm:text-2xl font-extrabold tracking-tight text-[var(--md-on-surface)]"
                >
                  {config.title}
                </h2>
                <p className="text-sm leading-relaxed text-[var(--md-on-surface)]">{config.message}</p>
                <p className="text-xs leading-relaxed text-[var(--md-on-surface-variant)]">
                  Jalankan bot WhatsApp langsung dari HP Android tanpa Termux atau VPS: tautkan via QR atau Pairing Code, gunakan command fleksibel (dengan atau tanpa prefix), Private Chat Forwarder, Personal Tools, migrasi konfigurasi terenkripsi, hingga kendali LAN lewat #DASBOR.
                </p>
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-[11px] text-[var(--md-on-surface)]">
                  <span className="inline-flex items-center gap-1.5 font-medium text-[var(--md-on-surface)]">
                    <User className="h-3.5 w-3.5 text-[var(--md-primary)]" aria-hidden="true" />
                    <span>Developer: SURYA ALFARIZKY · @ITSME.CUYA</span>
                  </span>
                  <span className="font-mono text-[11px] text-[var(--md-on-surface-variant)]">
                    Android 8–16 · arm64-v8a
                  </span>
                </div>
              </div>

              {hasAppUpdate && latestAppVersion && (
                <div className="flex items-center justify-between gap-3 rounded-xl border border-[#F59E0B]/45 bg-[#F59E0B]/10 px-4 py-3 text-xs">
                  <div className="flex items-center gap-2.5 text-[var(--md-on-surface)]">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#92400E] dark:text-[#FBBF24]" aria-hidden="true" />
                    <span>
                      Versi terbaru <strong className="text-[#92400E] dark:text-[#FBBF24]">{latestAppVersion}</strong>{' '}
                      telah tersedia. Segera perbarui aplikasi untuk fitur &amp; stabilitas optimal.
                    </span>
                  </div>
                </div>
              )}

              <div className="flex flex-col gap-3 border-t border-black/[0.08] dark:border-white/[0.08] pt-4">
                <button
                  type="button"
                  onClick={onClose}
                  className="cuyara-btn-interactive inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[var(--md-primary-container)] px-4 py-2.5 text-xs font-semibold text-[var(--md-on-surface)] shadow-[0_0_24px_rgba(147,51,234,0.28)] hover:brightness-110"
                >
                  <span>Lanjutkan ke Control Center</span>
                  <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                </button>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <a
                    href={COMMUNITY_WHATSAPP_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl border border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/12 px-4 py-2 text-xs font-semibold text-[var(--md-primary)] transition-colors hover:bg-[var(--md-primary-container)]/20"
                  >
                    <MessageCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Gabung Komunitas</span>
                    <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  </a>

                  <a
                    href={targetReleasesUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={onClose}
                    className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container-high)] px-4 py-2 text-xs font-semibold text-[var(--md-on-surface)] transition-colors hover:border-[var(--md-primary)]/60"
                  >
                    <span>
                      {hasAppUpdate && latestAppVersion
                        ? `Cek Update (${latestAppVersion})`
                        : 'Cek Update'}
                    </span>
                    <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  </a>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2.5 pt-0.5">
                  <button
                    type="button"
                    onClick={() => onDismissForever(dismissalId)}
                    className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3.5 py-2 text-xs font-medium text-[var(--md-on-surface-variant)] transition-colors hover:border-[var(--md-primary)]/40 hover:text-[var(--md-on-surface)]"
                  >
                    <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Jangan tampilkan lagi</span>
                  </button>

                  <button
                    type="button"
                    onClick={onClose}
                    className="inline-flex min-h-[38px] items-center justify-center rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container-high)] px-4 py-2 text-xs font-medium text-[var(--md-on-surface)] transition-colors hover:border-[var(--md-primary)]/50"
                  >
                    Tutup
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
