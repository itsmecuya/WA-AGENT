import React, { useCallback, useEffect, useState } from 'react';
import {
  CUYARA_README_BLOB_URL,
  CUYARA_REPO_URL,
  loadCuyaraReadme,
  type ReadmeLoadResult,
} from '../core/githubReadme';
import {
  COMMUNITY_WHATSAPP_URL,
  getInstalledAppVersionInfo,
  getReleaseChannelLabel,
  GITHUB_RELEASES_PAGE_URL,
  isPreReleaseVersion,
  type GitHubWelcomeConfig,
  type ReleaseCheckResult,
} from '../core/releaseNotifier';
import { GitHubGlyph } from './GitHubRepoPreview';
import { formatIndonesianDateTime } from '../core/timeFormat';
import { MarkdownRenderer } from './MarkdownRenderer';
import {
  AlertTriangle,
  ExternalLink,
  RefreshCw,
  WifiOff,
  FileWarning,
  Database,
  BellRing,
  MessageCircle,
} from 'lucide-react';

interface GitHubPageProps {
  releaseStatus?: ReleaseCheckResult | null;
  checkingUpdate?: boolean;
  welcomeConfig?: GitHubWelcomeConfig | null;
  onRefreshUpdateCheck?: () => void;
  onOpenUpdateModal?: () => void;
  onPreviewWelcome?: () => void;
}

export const GitHubPage: React.FC<GitHubPageProps> = ({
  releaseStatus = null,
  checkingUpdate = false,
  onRefreshUpdateCheck,
  onOpenUpdateModal,
  onPreviewWelcome,
}) => {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [state, setState] = useState<ReadmeLoadResult | null>(null);

  const fetchReadme = useCallback(async (isManualRefresh = false) => {
    if (isManualRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    const result = await loadCuyaraReadme();
    setState(result);
    setLoading(false);
    setRefreshing(false);
  }, []);

  useEffect(() => {
    void fetchReadme(false);
  }, [fetchReadme]);

  const formattedTimestamp =
    state?.fetchedAtMs != null
      ? formatIndonesianDateTime(state.fetchedAtMs)
      : null;

  const installedInfo = getInstalledAppVersionInfo();
  const installedVersionLabel = releaseStatus?.currentVersion ?? installedInfo.versionName;
  const installedVersionCode = releaseStatus?.currentVersionCode ?? installedInfo.versionCode;
  const installedCodeSuffix = installedVersionCode ? ` (Build ${installedVersionCode})` : '';
  const installedPrerelease = isPreReleaseVersion(installedVersionLabel);

  return (
    <div className="min-w-0 w-full space-y-4">
      {/* Release Auto-Check & GitHub Welcome Config Guide */}
      <section className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/[0.08] dark:border-white/[0.08] pb-3.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <BellRing
              className={`h-4 w-4 shrink-0 ${
                releaseStatus?.hasUpdate ? 'text-[#92400E] dark:text-[#FBBF24]' : 'text-[var(--md-primary)]'
              }`}
              aria-hidden="true"
            />
            <div className="min-w-0">
              <h2 className="font-display text-sm font-bold text-[var(--md-on-surface)]">
                Pembaruan Aplikasi &amp; Rilis Publik
              </h2>
              <p className="text-xs text-[var(--md-on-surface-variant)]">
                Versi terpasang:{' '}
                <span className="font-mono font-semibold text-[var(--md-on-surface)]">
                  v{installedVersionLabel}
                  {installedCodeSuffix}
                </span>
                {installedPrerelease ? ` (${getReleaseChannelLabel(installedVersionLabel)})` : ''}{' '}
                · Rilis terbaru:{' '}
                <span
                  className={`font-mono font-semibold ${
                    releaseStatus?.hasUpdate ? 'text-[#92400E] dark:text-[#FBBF24]' : 'text-[var(--md-primary)]'
                  }`}
                >
                  {releaseStatus?.latestVersion
                    ? `${releaseStatus.latestVersion}${releaseStatus.latestVersionCode ? ` (Build ${releaseStatus.latestVersionCode})` : ''}`
                    : releaseStatus?.status === 'no-release'
                      ? 'Belum ada release/tag'
                      : releaseStatus?.status === 'offline'
                        ? 'Offline (cek tertunda)'
                        : 'Memeriksa…'}
                </span>
                {releaseStatus?.hasUpdate ? ' (Update Tersedia!)' : ''}
              </p>
            </div>
          </div>

          <div className="grid w-full grid-cols-1 gap-2.5 sm:flex sm:w-auto sm:flex-wrap sm:items-center">
            {onRefreshUpdateCheck && (
              <button
                type="button"
                onClick={onRefreshUpdateCheck}
                disabled={checkingUpdate}
                className="inline-flex min-h-[40px] sm:min-h-[36px] items-center justify-center gap-1.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container-high)] px-3.5 py-2 sm:px-3 sm:py-1.5 text-xs font-medium text-[var(--md-on-surface)] transition-all hover:border-[var(--md-primary)]/60 disabled:opacity-60"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 text-[var(--md-primary)] ${checkingUpdate ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span>{checkingUpdate ? 'Mengecek…' : 'Cek Versi Rilis'}</span>
              </button>
            )}

            {releaseStatus?.hasUpdate && onOpenUpdateModal ? (
              <button
                type="button"
                onClick={onOpenUpdateModal}
                className="inline-flex min-h-[40px] sm:min-h-[36px] items-center justify-center gap-1.5 rounded-lg border border-[#FBBF24]/60 bg-[#FBBF24]/15 px-3.5 py-2 sm:px-3 sm:py-1.5 text-xs font-semibold text-[#92400E] dark:text-[#FBBF24] transition-all hover:bg-[#FBBF24]/25"
              >
                <span>Download Update ({releaseStatus.latestVersion})</span>
              </button>
            ) : (
              <a
                href={
                  releaseStatus?.hasUpdate
                    ? releaseStatus.releaseUrl || GITHUB_RELEASES_PAGE_URL
                    : CUYARA_REPO_URL
                }
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[40px] sm:min-h-[36px] items-center justify-center gap-1.5 rounded-lg bg-[var(--md-primary-container)] px-3.5 py-2 sm:px-3 sm:py-1.5 text-xs font-semibold text-[var(--md-on-surface)] transition-all hover:brightness-110"
              >
                <span>Buka CUYARA-Core</span>
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            )}

            <a
              href={COMMUNITY_WHATSAPP_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[40px] sm:min-h-[36px] items-center justify-center gap-1.5 rounded-lg border border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/10 px-3.5 py-2 sm:px-3 sm:py-1.5 text-xs font-semibold text-[var(--md-primary)] transition-all hover:bg-[var(--md-primary-container)]/20"
            >
              <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Gabung Komunitas</span>
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>

            {onPreviewWelcome && (
              <button
                type="button"
                onClick={onPreviewWelcome}
                className="inline-flex min-h-[40px] sm:min-h-[36px] items-center justify-center gap-1.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container-high)] px-3.5 py-2 sm:px-3 sm:py-1.5 text-xs font-medium text-[var(--md-on-surface-variant)] transition-all hover:border-[var(--md-primary)]/60 hover:text-[var(--md-on-surface)]"
              >
                <span>Info &amp; Sambutan</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Secondary compact action bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-4 py-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <GitHubGlyph className="h-4 w-4 shrink-0 text-[var(--md-primary)]" />
          <div className="min-w-0">
            <p className="truncate font-mono text-xs font-semibold text-[var(--md-on-surface)]">
              itsmecuya/CUYARA-Core · README.md
            </p>
            <p className="truncate text-[11px] text-[var(--md-on-surface-variant)]">
              {state?.source === 'network' && formattedTimestamp
                ? `Dimuat langsung dari GitHub (${formattedTimestamp})`
                : state?.source === 'cache-validated' && formattedTimestamp
                ? `Tervalidasi dari cache (${formattedTimestamp})`
                : state?.source === 'cache-fallback' && formattedTimestamp
                ? `Menampilkan cache terakhir (${formattedTimestamp})`
                : 'Mengambil dokumen dari raw.githubusercontent.com'}
            </p>
          </div>
        </div>

        <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void fetchReadme(true)}
            disabled={loading || refreshing}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container-high)] px-3 py-1.5 text-xs font-medium text-[var(--md-on-surface)] transition-all duration-150 hover:border-[var(--md-primary)]/60 active:scale-[0.97] disabled:opacity-60"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 text-[var(--md-primary)] ${refreshing ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>{refreshing ? 'Memuat…' : 'Refresh'}</span>
          </button>

          <a
            href={CUYARA_README_BLOB_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container-high)] px-3 py-1.5 text-xs font-medium text-[var(--md-on-surface)] transition-all duration-150 hover:border-[var(--md-primary)]/60 active:scale-[0.97]"
          >
            <span>README Asli</span>
            <ExternalLink className="h-3.5 w-3.5 text-[var(--md-on-surface-variant)]" aria-hidden="true" />
          </a>

          <a
            href={CUYARA_REPO_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container-high)] px-3 py-1.5 text-xs font-medium text-[var(--md-on-surface)] transition-all duration-150 hover:border-[var(--md-primary)]/60 active:scale-[0.97]"
          >
            <span>Repository</span>
            <ExternalLink className="h-3.5 w-3.5 text-[var(--md-on-surface-variant)]" aria-hidden="true" />
          </a>
        </div>
      </div>

      {/* Cache Fallback Warning Banner */}
      {state?.source === 'cache-fallback' && state.errorMessage && (
        <div
          role="status"
          className="flex flex-col gap-3 rounded-xl border border-[#FBBF24]/40 bg-[#FBBF24]/10 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-2.5 text-xs text-[var(--md-on-surface)]">
            <Database className="mt-0.5 h-4 w-4 shrink-0 text-[#92400E] dark:text-[#FBBF24]" aria-hidden="true" />
            <div>
              <p className="font-semibold text-[#92400E] dark:text-[#FBBF24]">
                Menampilkan Konten Cache Terakhir
              </p>
              <p className="mt-0.5 text-[var(--md-on-surface-variant)]">{state.errorMessage}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void fetchReadme(true)}
            className="inline-flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-lg border border-[#FBBF24]/50 bg-[var(--md-surface-container)] px-3 py-1 text-xs font-semibold text-[var(--md-on-surface)] hover:border-[#FBBF24]"
          >
            <RefreshCw className="h-3 w-3" aria-hidden="true" />
            <span>Coba Lagi</span>
          </button>
        </div>
      )}

      {/* Primary Content Area: Actual Rendered README.md */}
      {loading && !state?.markdown ? (
        <section
          aria-busy="true"
          aria-label="Memuat README.md"
          className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-6 sm:p-8 space-y-5"
        >
          <div className="flex items-center gap-3 text-sm text-[var(--md-on-surface-variant)]">
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-black/[0.08] dark:border-white/[0.08] border-t-[var(--md-primary)]" />
            <span>Mengambil README.md terbaru dari itsmecuya/CUYARA-Core…</span>
          </div>
          <div className="space-y-3 animate-pulse">
            <div className="h-8 w-2/3 rounded-lg bg-[var(--md-surface-container-high)]" />
            <div className="h-4 w-full rounded bg-[var(--md-surface-container-high)]" />
            <div className="h-4 w-5/6 rounded bg-[var(--md-surface-container-high)]" />
            <div className="h-32 w-full rounded-xl bg-[var(--md-surface-container-high)]" />
            <div className="h-4 w-3/4 rounded bg-[var(--md-surface-container-high)]" />
          </div>
        </section>
      ) : state?.markdown ? (
        <article
          aria-label="WA AGENT README"
          className="min-w-0 w-full overflow-hidden rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-4 sm:p-8"
        >
          <MarkdownRenderer markdown={state.markdown} />
        </article>
      ) : (
        <section
          role="alert"
          className="rounded-xl border border-[#FB7185]/40 bg-[var(--md-surface-container)] p-6 sm:p-8 space-y-4"
        >
          <div className="flex items-start gap-3">
            {state?.errorKind === 'offline' ? (
              <WifiOff className="mt-0.5 h-5 w-5 shrink-0 text-[#9F1239] dark:text-[#FB7185]" aria-hidden="true" />
            ) : state?.errorKind === 'empty' ? (
              <FileWarning className="mt-0.5 h-5 w-5 shrink-0 text-[#92400E] dark:text-[#FBBF24]" aria-hidden="true" />
            ) : (
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#9F1239] dark:text-[#FB7185]" aria-hidden="true" />
            )}
            <div className="space-y-1">
              <h2 className="font-display text-base font-bold text-[var(--md-on-surface)]">
                {state?.errorKind === 'offline'
                  ? 'Tidak Ada Koneksi Internet'
                  : state?.errorKind === 'rate-limit'
                  ? 'Batas Permintaan GitHub Tercapai'
                  : state?.errorKind === 'empty'
                  ? 'README Kosong'
                  : 'Gagal Memuat README.md'}
              </h2>
              <p className="text-sm text-[var(--md-on-surface-variant)]">
                {state?.errorMessage ??
                  'Tidak dapat mengambil file README.md dari repository resmi WA AGENT dan belum ada cache tersimpan.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => void fetchReadme(true)}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[var(--md-primary-container)] px-4 py-2 text-xs font-semibold text-[var(--md-on-surface)] hover:brightness-110 active:scale-[0.97]"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Coba Lagi</span>
            </button>
            <a
              href={CUYARA_README_BLOB_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container-high)] px-4 py-2 text-xs font-medium text-[var(--md-on-surface)] hover:border-[var(--md-primary)]/60"
            >
              <span>Buka README di GitHub</span>
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          </div>
        </section>
      )}
    </div>
  );
};
