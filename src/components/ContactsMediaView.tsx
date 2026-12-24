import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  AutoReadStoryConfig,
  CapturedStatusMedia,
  ContactFilterGroup,
  ContactLetterCount,
  MediaFilterKind,
  MediaFilterSource,
  PaginatedContactsQuery,
  PaginatedContactsResponse,
  PaginatedMediaQuery,
  PaginatedMediaResponse,
  SyncedContact,
} from '../core/autoReadStoryTypes';
import { formatPhoneWithSensor } from '../core/botBridge';
import { backendReliability } from '../core/backendReliability';
import {
  DEFAULT_CONTACTS_PAGE_SIZE,
  DEFAULT_MEDIA_PAGE_SIZE,
  PagedLoaderController,
  SEARCH_DEBOUNCE_MS,
  formatFriendlyFetchError,
  getContactAvatarInitials,
  getMediaKindLabel,
  getPersistedContactsMediaState,
  groupContactsByMode,
  groupMediaByDate,
  groupMediaByKind,
  isSafeMediaUrl,
  normalizeContactRecord,
  normalizeMediaRecord,
  paginateAndFilterContacts,
  paginateAndFilterMedia,
  savePersistedContactsMediaState,
  type ContactGroupingMode,
  type ContactsMediaTab,
  type MediaGroupingMode,
  type NormalizedMediaItem,
  type PagedLoaderState,
} from '../core/contactsMediaState';
import { formatIndonesianDateTime } from '../core/timeFormat';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Download,
  FileText,
  FolderOpen,
  Image as ImageIcon,
  ImageOff,
  LayoutGrid,
  Loader2,
  Music,
  Play,
  RefreshCw,
  RotateCcw,
  ScanEye,
  Search,
  ShieldBan,
  ShieldCheck,
  Star,
  Users,
  Video,
  X,
} from 'lucide-react';

export interface ContactsMediaViewProps {
  botId?: string;
  config: AutoReadStoryConfig;
  contacts: SyncedContact[];
  capturedMedia: CapturedStatusMedia[];
  busy: boolean;
  onSyncContacts: () => Promise<void>;
  onUpdateConfig: (patch: Partial<AutoReadStoryConfig>) => Promise<void>;
  getMediaFileUrl?: (mediaId: string, download?: boolean) => string;
  getMediaThumbnailUrl?: (mediaId: string, width?: number) => string;
  fetchContactsPage?: (
    query: PaginatedContactsQuery,
    signal?: AbortSignal
  ) => Promise<PaginatedContactsResponse>;
  fetchMediaPage?: (
    query: PaginatedMediaQuery,
    signal?: AbortSignal
  ) => Promise<PaginatedMediaResponse>;
  initialTab?: ContactsMediaTab;
}

interface MediaMeta {
  total: number;
  filteredTotal: number;
  kindCounts: Record<string, number>;
  availableKinds: string[];
  sourceCounts: Record<string, number>;
}

interface ContactsMeta {
  total: number;
  filteredTotal: number;
  counts: {
    all: number;
    named: number;
    unnamed: number;
    priority: number;
    whitelist: number;
    blacklist: number;
  };
  letters: ContactLetterCount[];
}

function safeCallUrlBuilder(
  fn: ((id: string, arg?: boolean | number) => string) | undefined,
  id: string,
  arg?: boolean | number
): string | null {
  if (typeof fn !== 'function' || !id) return null;
  try {
    const url = fn(id, arg);
    return isSafeMediaUrl(url) ? url : null;
  } catch {
    return null;
  }
}

function formatCompactDate(tsMs: number, lang: 'id' | 'en'): string {
  if (!Number.isFinite(tsMs) || tsMs <= 0) {
    return lang === 'id' ? 'Tanpa tanggal' : 'Undated';
  }
  try {
    return new Intl.DateTimeFormat(lang === 'id' ? 'id-ID' : 'en-US', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(tsMs));
  } catch {
    return formatIndonesianDateTime(tsMs);
  }
}

function getCurrentScrollY(): number {
  if (typeof window === 'undefined') return 0;
  return window.scrollY || document.documentElement?.scrollTop || 0;
}

function restoreScrollY(y: number): void {
  if (typeof window === 'undefined') return;
  const safeY = Number.isFinite(y) && y >= 0 ? y : 0;
  window.requestAnimationFrame(() => {
    window.scrollTo({ top: safeY, behavior: 'auto' });
  });
}

function useDebouncedValue<T>(value: T, delayMs: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);
  return debounced;
}

interface MediaThumbCardProps {
  item: NormalizedMediaItem;
  lang: 'id' | 'en';
  thumbUrl: string | null;
  inlineUrl: string | null;
  downloadUrl: string | null;
  onOpenPreview: (item: NormalizedMediaItem) => void;
}

const MediaThumbCard: React.FC<MediaThumbCardProps> = memo(
  ({ item, lang, thumbUrl, inlineUrl, downloadUrl, onOpenPreview }) => {
    const cardRef = useRef<HTMLDivElement | null>(null);
    const [inView, setInView] = useState<boolean>(
      () => typeof IntersectionObserver === 'undefined'
    );
    const [imgStage, setImgStage] = useState<'thumb' | 'fallback' | 'broken'>('thumb');
    const [retryTick, setRetryTick] = useState(0);

    useEffect(() => {
      setImgStage('thumb');
    }, [item.id, thumbUrl, inlineUrl]);

    useEffect(() => {
      if (inView || typeof IntersectionObserver === 'undefined') return;
      const el = cardRef.current;
      if (!el) return;
      const observer = new IntersectionObserver(
        (entries) => {
          if (entries.some((e) => e.isIntersecting)) {
            setInView(true);
            observer.disconnect();
          }
        },
        { rootMargin: '240px 0px' }
      );
      observer.observe(el);
      return () => observer.disconnect();
    }, [inView]);

    const activeImageSrc = useMemo(() => {
      if (!inView || imgStage === 'broken') return null;
      if (item.kind === 'IMAGE') {
        const candidate =
          imgStage === 'thumb'
            ? thumbUrl || inlineUrl
            : inlineUrl && inlineUrl !== thumbUrl
              ? inlineUrl
              : null;
        if (!candidate) return null;
        return retryTick > 0
          ? `${candidate}${candidate.includes('?') ? '&' : '?'}r=${retryTick}`
          : candidate;
      }
      if (item.kind === 'VIDEO') {
        if (imgStage !== 'thumb' || !thumbUrl) return null;
        return retryTick > 0
          ? `${thumbUrl}${thumbUrl.includes('?') ? '&' : '?'}r=${retryTick}`
          : thumbUrl;
      }
      return null;
    }, [inView, imgStage, item.kind, thumbUrl, inlineUrl, retryTick]);

    const handleImageError = () => {
      if (item.kind === 'IMAGE' && imgStage === 'thumb' && inlineUrl && inlineUrl !== thumbUrl) {
        setImgStage('fallback');
        return;
      }
      setImgStage('broken');
    };

    const handleRetryThumb = (e: React.MouseEvent) => {
      e.stopPropagation();
      setImgStage('thumb');
      setRetryTick((t) => t + 1);
    };

    const kindBadgeText =
      item.kind === 'IMAGE'
        ? lang === 'id'
          ? 'FOTO'
          : 'IMG'
        : item.kind === 'VIDEO'
          ? 'VID'
          : item.kind === 'AUDIO'
            ? 'AUD'
            : item.kind === 'DOCUMENT'
              ? 'DOC'
              : 'FILE';

    const titleText = item.caption || item.fileName;
    const timestamp = item.capturedAtMs || item.originalTimestampMs || 0;

    return (
      <article
        ref={cardRef}
        data-media-card={item.id}
        className="group flex flex-col overflow-hidden rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] transition-colors hover:border-[var(--md-primary)]/60"
      >
        <button
          type="button"
          onClick={() => onOpenPreview(item)}
          aria-label={
            lang === 'id' ? `Lihat media ${titleText}` : `Preview media ${titleText}`
          }
          className="relative aspect-square w-full overflow-hidden bg-[var(--md-surface-container)] text-left focus:outline-none focus:ring-2 focus:ring-inset focus:ring-[var(--md-primary)]"
        >
          {item.kind === 'IMAGE' && activeImageSrc ? (
            <img
              src={activeImageSrc}
              alt={item.fileName}
              loading="lazy"
              decoding="async"
              onError={handleImageError}
              className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
            />
          ) : item.kind === 'IMAGE' && imgStage === 'broken' ? (
            <div className="flex h-full w-full flex-col items-center justify-center gap-2 p-3 text-center">
              <ImageOff className="h-6 w-6 text-[var(--md-on-surface-variant)]" aria-hidden="true" />
              <span className="text-[11px] leading-tight text-[var(--md-on-surface-variant)]">
                {lang === 'id' ? 'Thumbnail tidak tersedia' : 'Thumbnail unavailable'}
              </span>
              {(thumbUrl || inlineUrl) && (
                <span
                  role="button"
                  tabIndex={0}
                  onClick={handleRetryThumb}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setImgStage('thumb');
                      setRetryTick((t) => t + 1);
                    }
                  }}
                  className="inline-flex items-center gap-1 rounded-md border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2 py-0.5 text-[11px] font-medium text-[var(--md-on-surface)] hover:border-[var(--md-primary)]"
                >
                  <RotateCcw className="h-2.5 w-2.5" aria-hidden="true" />
                  {lang === 'id' ? 'Coba lagi' : 'Retry'}
                </span>
              )}
            </div>
          ) : item.kind === 'IMAGE' ? (
            <div className="flex h-full w-full items-center justify-center bg-[var(--md-surface-container)]">
              <ImageIcon className="h-6 w-6 text-black/[0.14] dark:text-white/[0.14]" aria-hidden="true" />
            </div>
          ) : item.kind === 'VIDEO' ? (
            <div className="relative flex h-full w-full items-center justify-center bg-[var(--md-surface-container)]">
              {activeImageSrc ? (
                <img
                  src={activeImageSrc}
                  alt={item.fileName}
                  loading="lazy"
                  decoding="async"
                  onError={handleImageError}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex flex-col items-center gap-1.5 text-[var(--md-on-surface-variant)]">
                  <Video className="h-7 w-7 text-[var(--md-primary)]/80" aria-hidden="true" />
                  <span className="text-[11px] font-medium uppercase tracking-wider text-[var(--md-on-surface-variant)]">
                    {lang === 'id' ? 'Ketuk untuk putar' : 'Tap to play'}
                  </span>
                </div>
              )}
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/25 transition-colors group-hover:bg-black/35">
                <span className="flex h-10 w-10 items-center justify-center rounded-full border border-[#F8FAFC]/30 bg-[var(--md-surface-dim)]/80 text-[var(--md-on-surface)]">
                  <Play className="ml-0.5 h-4 w-4 fill-current" aria-hidden="true" />
                </span>
              </div>
            </div>
          ) : item.kind === 'AUDIO' ? (
            <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-[var(--md-surface-container)] p-3 text-center">
              <div className="flex h-11 w-11 items-center justify-center rounded-full border border-[var(--md-primary)]/40 bg-[var(--md-primary-container)]/15 text-[var(--md-primary)]">
                <Music className="h-5 w-5" aria-hidden="true" />
              </div>
              <span className="line-clamp-2 text-[11px] font-medium text-[var(--md-on-surface)]">
                {item.fileName}
              </span>
            </div>
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-[var(--md-surface-container)] p-3 text-center">
              <div className="flex h-11 w-11 items-center justify-center rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] text-[var(--md-on-surface-variant)]">
                <FileText className="h-5 w-5" aria-hidden="true" />
              </div>
              <span className="line-clamp-2 text-[11px] font-medium text-[var(--md-on-surface)]">
                {item.fileName}
              </span>
            </div>
          )}

          {/* Top-left kind badge */}
          <span className="absolute left-2 top-2 rounded-md border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)]/85 px-1.5 py-0.5 font-mono text-[11px] font-semibold tracking-wide text-[var(--md-on-surface)]">
            {kindBadgeText}
          </span>

          {/* Top-right source indicator (only for View Once to keep cards crisp) */}
          {item.source === 'VIEW_ONCE' && (
            <span
              title="View Once"
              className="absolute right-2 top-2 inline-flex items-center gap-1 rounded-md border border-[var(--md-primary)]/50 bg-[var(--md-surface-dim)]/85 px-1.5 py-0.5 text-[11px] font-semibold text-[var(--md-primary)]"
            >
              <ScanEye className="h-3 w-3" aria-hidden="true" />
              <span>1x</span>
            </span>
          )}
        </button>

        <div className="flex items-start justify-between gap-2 border-t border-black/[0.08] dark:border-white/[0.08] px-2.5 py-2">
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-medium text-[var(--md-on-surface)]" title={titleText}>
              {titleText}
            </p>
            <p className="mt-0.5 truncate text-[11px] text-[var(--md-on-surface-variant)]">
              {item.senderName} · {formatCompactDate(timestamp, lang)}
            </p>
          </div>
          {downloadUrl && (
            <a
              href={downloadUrl}
              download={item.fileName}
              aria-label={lang === 'id' ? `Unduh ${item.fileName}` : `Download ${item.fileName}`}
              title={lang === 'id' ? 'Unduh' : 'Download'}
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] text-[var(--md-on-surface-variant)] transition-colors hover:border-[var(--md-primary)] hover:text-[var(--md-on-surface)]"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          )}
        </div>
      </article>
    );
  }
);
MediaThumbCard.displayName = 'MediaThumbCard';

interface ContactGridCardProps {
  contact: SyncedContact;
  lang: 'id' | 'en';
  sensorNomor: boolean;
  isBlack: boolean;
  isWhite: boolean;
  isPriority: boolean;
  onToggleList: (
    target: 'blackList' | 'whiteList' | 'priorityNumbers',
    phoneNumber: string
  ) => void;
}

const ContactGridCard: React.FC<ContactGridCardProps> = memo(
  ({ contact, lang, sensorNomor, isBlack, isWhite, isPriority, onToggleList }) => {
    const initials = getContactAvatarInitials(contact);
    const formattedPhone = formatPhoneWithSensor(contact.phoneNumber, sensorNomor);
    const showNotify =
      typeof contact.notify === 'string' &&
      contact.notify.trim().length > 0 &&
      contact.notify.trim() !== contact.name.trim();

    return (
      <article
        data-contact-card={contact.jid}
        className="flex flex-col justify-between gap-3 rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-3.5 transition-colors hover:border-[var(--md-primary)]/45"
      >
        <div className="flex items-start gap-3">
          <div
            aria-hidden="true"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] font-display text-xs font-semibold text-[var(--md-primary)]"
          >
            {initials}
          </div>
          <div className="min-w-0 flex-1">
            <h4 className="truncate text-sm font-semibold text-[var(--md-on-surface)]" title={contact.name}>
              {contact.name}
            </h4>
            {showNotify && (
              <p className="truncate text-[11px] text-[var(--md-on-surface-variant)]" title={contact.notify}>
                ~{contact.notify}
              </p>
            )}
            <p className="mt-0.5 truncate font-mono text-[11px] text-[var(--md-on-surface-variant)]">
              {formattedPhone}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 border-t border-black/[0.07] dark:border-white/[0.064] pt-2.5">
          <button
            type="button"
            onClick={() => onToggleList('blackList', contact.phoneNumber)}
            aria-pressed={isBlack}
            className={`inline-flex min-h-[30px] flex-1 items-center justify-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium transition-colors ${
              isBlack
                ? 'border-[var(--md-primary)] bg-[var(--md-primary-container)]/15 text-[var(--md-primary)]'
                : 'border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] text-[var(--md-on-surface-variant)] hover:border-[var(--md-primary)]/50 hover:text-[var(--md-on-surface)]'
            }`}
          >
            <ShieldBan className="h-3 w-3 shrink-0" aria-hidden="true" />
            <span>Blacklist</span>
          </button>

          <button
            type="button"
            onClick={() => onToggleList('whiteList', contact.phoneNumber)}
            aria-pressed={isWhite}
            className={`inline-flex min-h-[30px] flex-1 items-center justify-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium transition-colors ${
              isWhite
                ? 'border-[var(--md-primary)] bg-[var(--md-primary-container)]/15 text-[var(--md-primary)]'
                : 'border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] text-[var(--md-on-surface-variant)] hover:border-[var(--md-primary)]/50 hover:text-[var(--md-on-surface)]'
            }`}
          >
            <ShieldCheck className="h-3 w-3 shrink-0" aria-hidden="true" />
            <span>Whitelist</span>
          </button>

          <button
            type="button"
            onClick={() => onToggleList('priorityNumbers', contact.phoneNumber)}
            aria-pressed={isPriority}
            className={`inline-flex min-h-[30px] flex-1 items-center justify-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium transition-colors ${
              isPriority
                ? 'border-amber-400/80 bg-amber-400/15 text-amber-700 dark:text-amber-300'
                : 'border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] text-[var(--md-on-surface-variant)] hover:border-amber-400/50 hover:text-[var(--md-on-surface)]'
            }`}
          >
            <Star className="h-3 w-3 shrink-0" aria-hidden="true" />
            <span>{lang === 'id' ? 'Prioritas' : 'Priority'}</span>
          </button>
        </div>
      </article>
    );
  }
);
ContactGridCard.displayName = 'ContactGridCard';

interface MediaPreviewModalProps {
  item: NormalizedMediaItem;
  lang: 'id' | 'en';
  inlineUrl: string | null;
  downloadUrl: string | null;
  onClose: () => void;
}

const MediaPreviewModal: React.FC<MediaPreviewModalProps> = ({
  item,
  lang,
  inlineUrl,
  downloadUrl,
  onClose,
}) => {
  const [mediaFailed, setMediaFailed] = useState(false);

  useEffect(() => {
    setMediaFailed(false);
  }, [item.id]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const timestamp = item.capturedAtMs || item.originalTimestampMs || 0;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={item.fileName}
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] shadow-2xl"
      >
        <div className="flex items-center justify-between gap-3 border-b border-black/[0.08] dark:border-white/[0.08] px-4 py-3">
          <div className="min-w-0 flex-1">
            <h3 className="truncate font-display text-sm font-semibold text-[var(--md-on-surface)]">
              {item.fileName}
            </h3>
            <p className="truncate text-[11px] text-[var(--md-on-surface-variant)]">
              {item.senderName} · {item.sizeLabel} · {item.mimeType}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={lang === 'id' ? 'Tutup pratinjau' : 'Close preview'}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] text-[var(--md-on-surface-variant)] hover:border-[var(--md-primary)] hover:text-[var(--md-on-surface)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex min-h-[220px] max-h-[62vh] items-center justify-center overflow-auto bg-[var(--md-surface-dim)] p-4">
          {!inlineUrl || mediaFailed ? (
            <div className="flex flex-col items-center gap-2 py-8 text-center text-[var(--md-on-surface-variant)]">
              <ImageOff className="h-8 w-8" aria-hidden="true" />
              <p className="text-xs font-medium text-[var(--md-on-surface)]">
                {lang === 'id'
                  ? 'Pratinjau media tidak dapat dimuat.'
                  : 'Media preview could not be loaded.'}
              </p>
              <p className="text-[11px] text-[var(--md-on-surface-variant)]">
                {lang === 'id'
                  ? 'File mungkin sudah dihapus dari penyimpanan atau mode preview tidak menyediakan biner asli.'
                  : 'The file may have been removed from storage or preview mode has no local binary.'}
              </p>
            </div>
          ) : item.kind === 'IMAGE' ? (
            <img
              src={inlineUrl}
              alt={item.fileName}
              onError={() => setMediaFailed(true)}
              className="max-h-[56vh] max-w-full rounded-lg object-contain"
            />
          ) : item.kind === 'VIDEO' ? (
            <video
              src={inlineUrl}
              controls
              playsInline
              preload="metadata"
              onError={() => setMediaFailed(true)}
              className="max-h-[56vh] w-full rounded-lg bg-black"
            />
          ) : item.kind === 'AUDIO' ? (
            <div className="flex w-full max-w-md flex-col items-center gap-4 py-6">
              <div className="flex h-14 w-14 items-center justify-center rounded-full border border-[var(--md-primary)]/40 bg-[var(--md-primary-container)]/15 text-[var(--md-primary)]">
                <Music className="h-7 w-7" aria-hidden="true" />
              </div>
              <audio
                src={inlineUrl}
                controls
                onError={() => setMediaFailed(true)}
                className="w-full"
              />
            </div>
          ) : (
            <div className="flex flex-col items-center gap-3 py-8 text-center">
              <FileText className="h-10 w-10 text-[var(--md-on-surface-variant)]" aria-hidden="true" />
              <p className="text-xs text-[var(--md-on-surface)]">{item.fileName}</p>
            </div>
          )}
        </div>

        <div className="flex flex-col gap-3 border-t border-black/[0.08] dark:border-white/[0.08] px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 space-y-1 text-xs">
            {item.caption && (
              <p className="line-clamp-2 text-[var(--md-on-surface)]">{item.caption}</p>
            )}
            <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--md-on-surface-variant)]">
              <span>
                {timestamp > 0
                  ? formatIndonesianDateTime(timestamp)
                  : lang === 'id'
                    ? 'Tanpa tanggal'
                    : 'Undated'}
              </span>
              <span>·</span>
              <span>{item.source === 'VIEW_ONCE' ? 'View Once' : 'Status Story'}</span>
              {item.forwardedToOwner && (
                <span className="inline-flex items-center gap-1 text-[var(--md-primary)]">
                  <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                  {lang === 'id' ? 'Diteruskan ke owner' : 'Forwarded to owner'}
                </span>
              )}
            </div>
          </div>

          {downloadUrl && (
            <a
              href={downloadUrl}
              download={item.fileName}
              className="inline-flex min-h-[36px] shrink-0 items-center justify-center gap-2 rounded-lg bg-[var(--md-primary-container)] px-3.5 py-1.5 text-xs font-semibold text-[var(--md-on-surface)] hover:brightness-110"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{lang === 'id' ? 'Unduh Media' : 'Download'}</span>
            </a>
          )}
        </div>
      </div>
    </div>
  );
};

export const ContactsMediaView: React.FC<ContactsMediaViewProps> = ({
  botId = 'default',
  config,
  contacts,
  capturedMedia,
  busy,
  onSyncContacts,
  onUpdateConfig,
  getMediaFileUrl,
  getMediaThumbnailUrl,
  fetchContactsPage,
  fetchMediaPage,
  initialTab,
}) => {
  const safeConfig = config ?? ({} as AutoReadStoryConfig);
  const lang: 'id' | 'en' = safeConfig.language === 'en' ? 'en' : 'id';
  const sensorNomor = Boolean(safeConfig.sensorNomor);
  const blackList = useMemo(
    () => (Array.isArray(safeConfig.blackList) ? safeConfig.blackList : []),
    [safeConfig.blackList]
  );
  const whiteList = useMemo(
    () => (Array.isArray(safeConfig.whiteList) ? safeConfig.whiteList : []),
    [safeConfig.whiteList]
  );
  const priorityNumbers = useMemo(
    () => (Array.isArray(safeConfig.priorityNumbers) ? safeConfig.priorityNumbers : []),
    [safeConfig.priorityNumbers]
  );

  const blackSet = useMemo(() => new Set(blackList), [blackList]);
  const whiteSet = useMemo(() => new Set(whiteList), [whiteList]);
  const prioritySet = useMemo(() => new Set(priorityNumbers), [priorityNumbers]);

  const safeFallbackContacts = useMemo(
    () => (Array.isArray(contacts) ? contacts : []),
    [contacts]
  );
  const safeFallbackMedia = useMemo(
    () => (Array.isArray(capturedMedia) ? capturedMedia : []),
    [capturedMedia]
  );

  const persistedInit = useMemo(() => {
    const saved = getPersistedContactsMediaState(botId);
    if (initialTab === 'media' || initialTab === 'contacts') {
      return { ...saved, activeTab: initialTab };
    }
    return saved;
  }, [botId, initialTab]);

  // Mandatory default tab: 1. MEDIA, 2. KONTAK
  const [activeTab, setActiveTab] = useState<ContactsMediaTab>(persistedInit.activeTab);

  // Media filter/search/grouping state
  const [mediaSearch, setMediaSearch] = useState(persistedInit.mediaSearch);
  const [mediaKind, setMediaKind] = useState<MediaFilterKind>(persistedInit.mediaKind);
  const [mediaSource, setMediaSource] = useState<MediaFilterSource>(persistedInit.mediaSource);
  const [mediaGroupMode, setMediaGroupMode] = useState<MediaGroupingMode>(
    persistedInit.mediaGroupMode
  );
  const debouncedMediaSearch = useDebouncedValue(mediaSearch, SEARCH_DEBOUNCE_MS);
  const [previewItem, setPreviewItem] = useState<NormalizedMediaItem | null>(null);

  // Contacts filter/search/grouping state
  const [contactsSearch, setContactsSearch] = useState(persistedInit.contactsSearch);
  const [contactsGroup, setContactsGroup] = useState<ContactFilterGroup>(
    persistedInit.contactsGroup
  );
  const [contactsLetter, setContactsLetter] = useState(persistedInit.contactsLetter);
  const [contactsGroupMode, setContactsGroupMode] = useState<ContactGroupingMode>(
    persistedInit.contactsGroupMode
  );
  const debouncedContactsSearch = useDebouncedValue(contactsSearch, SEARCH_DEBOUNCE_MS);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [syncingLocal, setSyncingLocal] = useState(false);

  // Compute safe initial synchronous snapshot when no remote fetcher is passed (or initial SSR render)
  const initialMediaState = useMemo<PagedLoaderState<NormalizedMediaItem, MediaMeta>>(() => {
    if (fetchMediaPage) {
      return {
        items: [],
        meta: null,
        loadingInitial: true,
        loadingMore: false,
        error: null,
        hasMore: false,
        nextOffset: null,
        loadedOffsets: [],
        requestKey: '',
      };
    }
    const page = paginateAndFilterMedia(safeFallbackMedia, {
      limit: DEFAULT_MEDIA_PAGE_SIZE,
      offset: 0,
      q: persistedInit.mediaSearch,
      kind: persistedInit.mediaKind,
      source: persistedInit.mediaSource,
    });
    const cleanItems = page.items
      .map((raw) => normalizeMediaRecord(raw))
      .filter((x): x is NormalizedMediaItem => x !== null);
    return {
      items: cleanItems,
      meta: {
        total: page.total,
        filteredTotal: page.filteredTotal,
        kindCounts: page.kindCounts,
        availableKinds: page.availableKinds,
        sourceCounts: page.sourceCounts,
      },
      loadingInitial: false,
      loadingMore: false,
      error: null,
      hasMore: page.hasMore,
      nextOffset: page.nextOffset,
      loadedOffsets: [0],
      requestKey: 'initial-fallback',
    };
  }, [fetchMediaPage, persistedInit.mediaKind, persistedInit.mediaSearch, persistedInit.mediaSource, safeFallbackMedia]);

  const initialContactsState = useMemo<PagedLoaderState<SyncedContact, ContactsMeta>>(() => {
    if (fetchContactsPage) {
      return {
        items: [],
        meta: null,
        loadingInitial: false,
        loadingMore: false,
        error: null,
        hasMore: false,
        nextOffset: null,
        loadedOffsets: [],
        requestKey: '',
      };
    }
    const page = paginateAndFilterContacts(
      safeFallbackContacts,
      {
        limit: DEFAULT_CONTACTS_PAGE_SIZE,
        offset: 0,
        q: persistedInit.contactsSearch,
        group: persistedInit.contactsGroup,
        letter: persistedInit.contactsLetter,
      },
      { blackList, whiteList, priorityNumbers }
    );
    return {
      items: page.items,
      meta: {
        total: page.total,
        filteredTotal: page.filteredTotal,
        counts: page.counts,
        letters: page.letters,
      },
      loadingInitial: false,
      loadingMore: false,
      error: null,
      hasMore: page.hasMore,
      nextOffset: page.nextOffset,
      loadedOffsets: [0],
      requestKey: 'initial-fallback',
    };
  }, [
    blackList,
    fetchContactsPage,
    persistedInit.contactsGroup,
    persistedInit.contactsLetter,
    persistedInit.contactsSearch,
    priorityNumbers,
    safeFallbackContacts,
    whiteList,
  ]);

  const [mediaState, setMediaState] = useState(initialMediaState);
  const [contactsState, setContactsState] = useState(initialContactsState);

  // Refs for latest fallback props & scroll tracking
  const scrollByTabRef = useRef<{ media: number; contacts: number }>({
    media: persistedInit.mediaScrollTop,
    contacts: persistedInit.contactsScrollTop,
  });
  const activeTabRef = useRef<ContactsMediaTab>(activeTab);
  activeTabRef.current = activeTab;

  const fallbackMediaRef = useRef(safeFallbackMedia);
  fallbackMediaRef.current = safeFallbackMedia;
  const fallbackContactsRef = useRef(safeFallbackContacts);
  fallbackContactsRef.current = safeFallbackContacts;
  const listsRef = useRef({ blackList, whiteList, priorityNumbers });
  listsRef.current = { blackList, whiteList, priorityNumbers };

  const mediaLoaderRef = useRef<PagedLoaderController<NormalizedMediaItem, MediaMeta> | null>(null);
  if (!mediaLoaderRef.current) {
    mediaLoaderRef.current = new PagedLoaderController<NormalizedMediaItem, MediaMeta>(
      (item) => item.id,
      (next) => setMediaState(next)
    );
  }

  const contactsLoaderRef = useRef<PagedLoaderController<SyncedContact, ContactsMeta> | null>(null);
  if (!contactsLoaderRef.current) {
    contactsLoaderRef.current = new PagedLoaderController<SyncedContact, ContactsMeta>(
      (item) => item.jid,
      (next) => setContactsState(next)
    );
  }

  // Persist tab & filter UI state across navigation for the same bot
  useEffect(() => {
    savePersistedContactsMediaState(botId, {
      activeTab,
      mediaSearch,
      mediaKind,
      mediaSource,
      mediaGroupMode,
      contactsSearch,
      contactsGroup,
      contactsLetter,
      contactsGroupMode,
    });
  }, [
    activeTab,
    botId,
    contactsGroup,
    contactsGroupMode,
    contactsLetter,
    contactsSearch,
    mediaGroupMode,
    mediaKind,
    mediaSearch,
    mediaSource,
  ]);

  // Restore scroll on mount and save scroll + cancel in-flight requests on unmount
  useEffect(() => {
    const initialY =
      activeTabRef.current === 'media'
        ? scrollByTabRef.current.media
        : scrollByTabRef.current.contacts;
    if (initialY > 0) {
      restoreScrollY(initialY);
    }
    const mediaLoader = mediaLoaderRef.current;
    const contactsLoader = contactsLoaderRef.current;
    return () => {
      const y = getCurrentScrollY();
      if (activeTabRef.current === 'media') {
        scrollByTabRef.current.media = y;
      } else {
        scrollByTabRef.current.contacts = y;
      }
      savePersistedContactsMediaState(botId, {
        mediaScrollTop: scrollByTabRef.current.media,
        contactsScrollTop: scrollByTabRef.current.contacts,
      });
      mediaLoader?.cancel();
      contactsLoader?.cancel();
    };
  }, [botId]);

  const mediaRequestKey = `${botId}|media|${debouncedMediaSearch.trim().toLowerCase()}|${mediaKind}|${mediaSource}`;
  const contactsRequestKey = `${botId}|contacts|${debouncedContactsSearch.trim().toLowerCase()}|${contactsGroup}|${contactsLetter}`;

  const runMediaFetch = useCallback(
    async (offset: number, signal: AbortSignal) => {
      const query: PaginatedMediaQuery = {
        limit: DEFAULT_MEDIA_PAGE_SIZE,
        offset,
        q: debouncedMediaSearch.trim() || undefined,
        kind: mediaKind,
        source: mediaSource,
      };
      const rawRes = fetchMediaPage
        ? await fetchMediaPage(query, signal)
        : paginateAndFilterMedia(fallbackMediaRef.current, query);

      const safeItems = Array.isArray(rawRes?.items)
        ? rawRes.items
            .map((entry) => normalizeMediaRecord(entry))
            .filter((entry): entry is NormalizedMediaItem => entry !== null)
        : [];
      const total = typeof rawRes?.total === 'number' && Number.isFinite(rawRes.total)
        ? rawRes.total
        : safeItems.length;
      const filteredTotal =
        typeof rawRes?.filteredTotal === 'number' && Number.isFinite(rawRes.filteredTotal)
          ? rawRes.filteredTotal
          : safeItems.length;
      const availableKinds = Array.isArray(rawRes?.availableKinds)
        ? rawRes.availableKinds.filter((k) => typeof k === 'string' && k.trim().length > 0)
        : [];
      const kindCounts =
        rawRes?.kindCounts && typeof rawRes.kindCounts === 'object' ? rawRes.kindCounts : {};
      const sourceCounts =
        rawRes?.sourceCounts && typeof rawRes.sourceCounts === 'object' ? rawRes.sourceCounts : {};
      const hasMore = Boolean(rawRes?.hasMore);
      const nextOffset =
        typeof rawRes?.nextOffset === 'number' && Number.isFinite(rawRes.nextOffset)
          ? rawRes.nextOffset
          : null;

      return {
        items: safeItems,
        meta: {
          total,
          filteredTotal,
          kindCounts,
          availableKinds,
          sourceCounts,
        },
        hasMore,
        nextOffset,
      };
    },
    [debouncedMediaSearch, fetchMediaPage, mediaKind, mediaSource]
  );

  const runContactsFetch = useCallback(
    async (offset: number, signal: AbortSignal) => {
      const query: PaginatedContactsQuery = {
        limit: DEFAULT_CONTACTS_PAGE_SIZE,
        offset,
        q: debouncedContactsSearch.trim() || undefined,
        group: contactsGroup,
        letter: contactsLetter || undefined,
      };
      const rawRes = fetchContactsPage
        ? await fetchContactsPage(query, signal)
        : paginateAndFilterContacts(fallbackContactsRef.current, query, listsRef.current);

      const safeItems = Array.isArray(rawRes?.items)
        ? rawRes.items
            .map((entry, idx) => normalizeContactRecord(entry, offset + idx))
            .filter((entry): entry is SyncedContact => entry !== null)
        : [];
      const total = typeof rawRes?.total === 'number' && Number.isFinite(rawRes.total)
        ? rawRes.total
        : safeItems.length;
      const filteredTotal =
        typeof rawRes?.filteredTotal === 'number' && Number.isFinite(rawRes.filteredTotal)
          ? rawRes.filteredTotal
          : safeItems.length;
      const counts = rawRes?.counts ?? {
        all: total,
        named: 0,
        unnamed: 0,
        priority: 0,
        whitelist: 0,
        blacklist: 0,
      };
      const letters = Array.isArray(rawRes?.letters) ? rawRes.letters : [];
      const hasMore = Boolean(rawRes?.hasMore);
      const nextOffset =
        typeof rawRes?.nextOffset === 'number' && Number.isFinite(rawRes.nextOffset)
          ? rawRes.nextOffset
          : null;

      return {
        items: safeItems,
        meta: {
          total,
          filteredTotal,
          counts,
          letters,
        },
        hasMore,
        nextOffset,
      };
    },
    [contactsGroup, contactsLetter, debouncedContactsSearch, fetchContactsPage]
  );

  // Trigger initial/filtered fetch for active tab only (avoids loading hidden tab needlessly)
  useEffect(() => {
    if (activeTab !== 'media') return;
    void mediaLoaderRef.current?.loadInitial(mediaRequestKey, runMediaFetch, { lang });
  }, [activeTab, lang, mediaRequestKey, runMediaFetch]);

  useEffect(() => {
    if (activeTab !== 'contacts') return;
    void contactsLoaderRef.current?.loadInitial(contactsRequestKey, runContactsFetch, { lang });
  }, [activeTab, contactsRequestKey, lang, runContactsFetch]);

  // Auto-recover failed tab fetch as soon as backend transitions back to READY
  useEffect(() => {
    if (!fetchMediaPage && !fetchContactsPage) return;
    let prevReady = backendReliability.getSnapshot().ready;
    return backendReliability.subscribe((snap) => {
      const becameReady = !prevReady && snap.ready;
      prevReady = snap.ready;
      if (!becameReady) return;
      if (activeTabRef.current === 'media' && mediaLoaderRef.current?.getState().error) {
        void mediaLoaderRef.current.loadInitial(mediaRequestKey, runMediaFetch, {
          force: true,
          lang,
        });
      } else if (
        activeTabRef.current === 'contacts' &&
        contactsLoaderRef.current?.getState().error
      ) {
        void contactsLoaderRef.current.loadInitial(contactsRequestKey, runContactsFetch, {
          force: true,
          lang,
        });
      }
    });
  }, [
    contactsRequestKey,
    fetchContactsPage,
    fetchMediaPage,
    lang,
    mediaRequestKey,
    runContactsFetch,
    runMediaFetch,
  ]);

  // If using local fallback props (no remote fetcher), refresh when parent array length changes
  useEffect(() => {
    if (fetchMediaPage) return;
    void mediaLoaderRef.current?.loadInitial(mediaRequestKey, runMediaFetch, {
      force: true,
      lang,
    });
  }, [fetchMediaPage, lang, mediaRequestKey, runMediaFetch, safeFallbackMedia]);

  useEffect(() => {
    if (fetchContactsPage) return;
    void contactsLoaderRef.current?.loadInitial(contactsRequestKey, runContactsFetch, {
      force: true,
      lang,
    });
  }, [fetchContactsPage, lang, contactsRequestKey, runContactsFetch, safeFallbackContacts]);

  // Infinite scroll sentinels
  const mediaSentinelRef = useRef<HTMLDivElement | null>(null);
  const contactsSentinelRef = useRef<HTMLDivElement | null>(null);

  const handleLoadMoreMedia = useCallback(() => {
    void mediaLoaderRef.current?.loadNextPage(mediaRequestKey, runMediaFetch, { lang });
  }, [lang, mediaRequestKey, runMediaFetch]);

  const handleLoadMoreContacts = useCallback(() => {
    void contactsLoaderRef.current?.loadNextPage(contactsRequestKey, runContactsFetch, { lang });
  }, [contactsRequestKey, lang, runContactsFetch]);

  useEffect(() => {
    if (activeTab !== 'media' || !mediaState.hasMore || mediaState.loadingMore || mediaState.loadingInitial) {
      return;
    }
    if (typeof IntersectionObserver === 'undefined') return;
    const el = mediaSentinelRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          handleLoadMoreMedia();
        }
      },
      { rootMargin: '280px 0px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [
    activeTab,
    handleLoadMoreMedia,
    mediaState.hasMore,
    mediaState.loadingInitial,
    mediaState.loadingMore,
  ]);

  useEffect(() => {
    if (
      activeTab !== 'contacts' ||
      !contactsState.hasMore ||
      contactsState.loadingMore ||
      contactsState.loadingInitial
    ) {
      return;
    }
    if (typeof IntersectionObserver === 'undefined') return;
    const el = contactsSentinelRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          handleLoadMoreContacts();
        }
      },
      { rootMargin: '280px 0px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [
    activeTab,
    contactsState.hasMore,
    contactsState.loadingInitial,
    contactsState.loadingMore,
    handleLoadMoreContacts,
  ]);

  const handleSwitchTab = useCallback(
    (nextTab: ContactsMediaTab) => {
      if (nextTab === activeTab) return;
      const currentY = getCurrentScrollY();
      if (activeTab === 'media') {
        scrollByTabRef.current.media = currentY;
        mediaLoaderRef.current?.cancel();
      } else {
        scrollByTabRef.current.contacts = currentY;
        contactsLoaderRef.current?.cancel();
      }
      savePersistedContactsMediaState(botId, {
        activeTab: nextTab,
        mediaScrollTop: scrollByTabRef.current.media,
        contactsScrollTop: scrollByTabRef.current.contacts,
      });
      setActiveTab(nextTab);
      restoreScrollY(
        nextTab === 'media' ? scrollByTabRef.current.media : scrollByTabRef.current.contacts
      );
    },
    [activeTab, botId]
  );

  const handleRefreshMedia = useCallback(() => {
    void mediaLoaderRef.current?.loadInitial(mediaRequestKey, runMediaFetch, {
      force: true,
      lang,
    });
  }, [lang, mediaRequestKey, runMediaFetch]);

  const handleRefreshContacts = useCallback(() => {
    setSyncError(null);
    void contactsLoaderRef.current?.loadInitial(contactsRequestKey, runContactsFetch, {
      force: true,
      lang,
    });
  }, [contactsRequestKey, lang, runContactsFetch]);

  const handleSyncContactsClick = useCallback(async () => {
    setSyncError(null);
    setSyncingLocal(true);
    try {
      await onSyncContacts();
      await contactsLoaderRef.current?.loadInitial(contactsRequestKey, runContactsFetch, {
        force: true,
        lang,
      });
    } catch (err) {
      setSyncError(formatFriendlyFetchError(err, lang));
    } finally {
      setSyncingLocal(false);
    }
  }, [contactsRequestKey, lang, onSyncContacts, runContactsFetch]);

  const handleToggleList = useCallback(
    (target: 'blackList' | 'whiteList' | 'priorityNumbers', phoneNumber: string) => {
      const current = Array.isArray(safeConfig[target]) ? safeConfig[target] : [];
      const exists = current.includes(phoneNumber);
      const next = exists ? current.filter((n) => n !== phoneNumber) : [...current, phoneNumber];
      void onUpdateConfig({ [target]: next }).catch((err) => {
        setSyncError(formatFriendlyFetchError(err, lang));
      });
    },
    [lang, onUpdateConfig, safeConfig]
  );

  const mediaSections = useMemo(() => {
    if (mediaState.items.length === 0) return [];
    if (mediaGroupMode === 'DATE') return groupMediaByDate(mediaState.items, lang);
    if (mediaGroupMode === 'KIND') return groupMediaByKind(mediaState.items, lang);
    return [
      {
        key: 'all-media',
        label: lang === 'id' ? 'Semua Media' : 'All Media',
        items: mediaState.items,
      },
    ];
  }, [lang, mediaGroupMode, mediaState.items]);

  const contactSections = useMemo(
    () => groupContactsByMode(contactsState.items, contactsGroupMode, lang),
    [contactsGroupMode, contactsState.items, lang]
  );

  const availableKinds = mediaState.meta?.availableKinds ?? [];
  const kindCounts = mediaState.meta?.kindCounts ?? {};
  const sourceCounts = mediaState.meta?.sourceCounts ?? {};
  const showSourceFilter =
    ((sourceCounts.STATUS_STORY ?? 0) > 0 && (sourceCounts.VIEW_ONCE ?? 0) > 0) ||
    mediaSource !== 'ALL';

  const mediaTotalDisplay = mediaState.meta?.total ?? safeFallbackMedia.length;
  const mediaFilteredDisplay = mediaState.meta?.filteredTotal ?? mediaState.items.length;
  const hasActiveMediaFilters =
    mediaSearch.trim().length > 0 || mediaKind !== 'ALL' || mediaSource !== 'ALL';

  const contactsCounts = contactsState.meta?.counts;
  const contactsTotalDisplay = contactsState.meta?.total ?? safeFallbackContacts.length;
  const contactsFilteredDisplay = contactsState.meta?.filteredTotal ?? contactsState.items.length;
  const availableLetters = contactsState.meta?.letters ?? [];
  const hasActiveContactFilters =
    contactsSearch.trim().length > 0 || contactsGroup !== 'ALL' || contactsLetter.length > 0;

  const contactGroupChips = useMemo(() => {
    const chips: Array<{ id: ContactFilterGroup; label: string; count: number }> = [
      {
        id: 'ALL',
        label: lang === 'id' ? 'Semua' : 'All',
        count: contactsCounts?.all ?? contactsTotalDisplay,
      },
    ];
    if ((contactsCounts?.named ?? 0) > 0 || contactsGroup === 'NAMED') {
      chips.push({
        id: 'NAMED',
        label: lang === 'id' ? 'Tersimpan' : 'Saved',
        count: contactsCounts?.named ?? 0,
      });
    }
    if ((contactsCounts?.unnamed ?? 0) > 0 || contactsGroup === 'UNNAMED') {
      chips.push({
        id: 'UNNAMED',
        label: lang === 'id' ? 'Tanpa Nama' : 'Unnamed',
        count: contactsCounts?.unnamed ?? 0,
      });
    }
    if ((contactsCounts?.priority ?? 0) > 0 || contactsGroup === 'PRIORITY') {
      chips.push({
        id: 'PRIORITY',
        label: lang === 'id' ? 'Prioritas' : 'Priority',
        count: contactsCounts?.priority ?? 0,
      });
    }
    if ((contactsCounts?.whitelist ?? 0) > 0 || contactsGroup === 'WHITELIST') {
      chips.push({
        id: 'WHITELIST',
        label: 'Whitelist',
        count: contactsCounts?.whitelist ?? 0,
      });
    }
    if ((contactsCounts?.blacklist ?? 0) > 0 || contactsGroup === 'BLACKLIST') {
      chips.push({
        id: 'BLACKLIST',
        label: 'Blacklist',
        count: contactsCounts?.blacklist ?? 0,
      });
    }
    return chips;
  }, [contactsCounts, contactsGroup, contactsTotalDisplay, lang]);

  return (
    <div className="space-y-5" data-view="contacts-media">
      {/* Segmented Header Navigation — Mandatory order: 1. MEDIA, 2. KONTAK */}
      <div className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-3 sm:p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-lg font-semibold text-[var(--md-on-surface)]">
              {lang === 'id' ? 'Media & Kontak' : 'Media & Contacts'}
            </h2>
            <p className="text-xs text-[var(--md-on-surface-variant)]">
              {lang === 'id'
                ? 'Kelola media tersimpan dan daftar kontak WhatsApp secara bertahap.'
                : 'Browse captured WhatsApp media and synced contacts with incremental loading.'}
            </p>
          </div>

          <div
            role="tablist"
            aria-label={lang === 'id' ? 'Pilih tampilan Media atau Kontak' : 'Select Media or Contacts view'}
            className="grid w-full grid-cols-2 gap-1.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-1 sm:w-auto sm:min-w-[290px]"
          >
            <button
              type="button"
              role="tab"
              id="tab-media"
              data-tab="media"
              aria-selected={activeTab === 'media'}
              aria-controls="panel-media"
              onClick={() => handleSwitchTab('media')}
              className={`inline-flex min-h-[38px] items-center justify-center gap-2 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                activeTab === 'media'
                  ? 'bg-[var(--md-primary-container)] text-[var(--md-on-surface)] shadow-sm'
                  : 'text-[var(--md-on-surface-variant)] hover:bg-[var(--md-surface-container)] hover:text-[var(--md-on-surface)]'
              }`}
            >
              <ImageIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>MEDIA</span>
              <span
                className={`rounded px-1.5 py-0.5 font-mono text-[11px] ${
                  activeTab === 'media'
                    ? 'bg-black/25 text-[var(--md-on-surface)]'
                    : 'bg-[var(--md-surface-container)] text-[var(--md-on-surface-variant)]'
                }`}
              >
                {mediaTotalDisplay.toLocaleString()}
              </span>
            </button>

            <button
              type="button"
              role="tab"
              id="tab-contacts"
              data-tab="contacts"
              aria-selected={activeTab === 'contacts'}
              aria-controls="panel-contacts"
              onClick={() => handleSwitchTab('contacts')}
              className={`inline-flex min-h-[38px] items-center justify-center gap-2 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                activeTab === 'contacts'
                  ? 'bg-[var(--md-primary-container)] text-[var(--md-on-surface)] shadow-sm'
                  : 'text-[var(--md-on-surface-variant)] hover:bg-[var(--md-surface-container)] hover:text-[var(--md-on-surface)]'
              }`}
            >
              <Users className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{lang === 'id' ? 'KONTAK' : 'CONTACTS'}</span>
              <span
                className={`rounded px-1.5 py-0.5 font-mono text-[11px] ${
                  activeTab === 'contacts'
                    ? 'bg-black/25 text-[var(--md-on-surface)]'
                    : 'bg-[var(--md-surface-container)] text-[var(--md-on-surface-variant)]'
                }`}
              >
                {contactsTotalDisplay.toLocaleString()}
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* ================= 1. MEDIA PANEL (DEFAULT) ================= */}
      {activeTab === 'media' && (
        <section
          id="panel-media"
          role="tabpanel"
          aria-labelledby="tab-media"
          className="space-y-4 rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-4 sm:p-5"
        >
          {/* Media Toolbar */}
          <div className="flex flex-col gap-3 border-b border-black/[0.08] dark:border-white/[0.08] pb-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--md-on-surface-variant)]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={mediaSearch}
                onChange={(e) => setMediaSearch(e.target.value)}
                placeholder={
                  lang === 'id'
                    ? 'Cari media (nama file, caption, pengirim, tipe)…'
                    : 'Search media (filename, caption, sender, type)…'
                }
                aria-label={lang === 'id' ? 'Cari media' : 'Search media'}
                className="min-h-[40px] w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] py-2 pl-9 pr-9 text-xs text-[var(--md-on-surface)] placeholder-[#A1A1AA]/70 focus:border-[var(--md-primary)] focus:outline-none"
              />
              {mediaSearch && (
                <button
                  type="button"
                  onClick={() => setMediaSearch('')}
                  aria-label={lang === 'id' ? 'Hapus pencarian media' : 'Clear media search'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div
                className="inline-flex rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-0.5"
                role="group"
                aria-label={lang === 'id' ? 'Kelompokkan media' : 'Group media by'}
              >
                <button
                  type="button"
                  onClick={() => setMediaGroupMode('DATE')}
                  className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-md px-2.5 text-[11px] font-medium transition-colors ${
                    mediaGroupMode === 'DATE'
                      ? 'bg-black/[0.05] dark:bg-white/[0.08] text-[var(--md-on-surface)]'
                      : 'text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]'
                  }`}
                >
                  <Calendar className="h-3 w-3" aria-hidden="true" />
                  <span>{lang === 'id' ? 'Tanggal' : 'Date'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMediaGroupMode('KIND')}
                  className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-md px-2.5 text-[11px] font-medium transition-colors ${
                    mediaGroupMode === 'KIND'
                      ? 'bg-black/[0.05] dark:bg-white/[0.08] text-[var(--md-on-surface)]'
                      : 'text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]'
                  }`}
                >
                  <FolderOpen className="h-3 w-3" aria-hidden="true" />
                  <span>{lang === 'id' ? 'Jenis' : 'Type'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMediaGroupMode('FLAT')}
                  className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-md px-2.5 text-[11px] font-medium transition-colors ${
                    mediaGroupMode === 'FLAT'
                      ? 'bg-black/[0.05] dark:bg-white/[0.08] text-[var(--md-on-surface)]'
                      : 'text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]'
                  }`}
                >
                  <LayoutGrid className="h-3 w-3" aria-hidden="true" />
                  <span>Grid</span>
                </button>
              </div>

              <button
                type="button"
                onClick={handleRefreshMedia}
                disabled={mediaState.loadingInitial}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-1.5 text-xs font-medium text-[var(--md-on-surface)] transition-colors hover:border-[var(--md-primary)] disabled:opacity-50"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${mediaState.loadingInitial ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span>{lang === 'id' ? 'Segarkan' : 'Refresh'}</span>
              </button>
            </div>
          </div>

          {/* Dynamic Category & Source Filters (only real existing categories) */}
          {(availableKinds.length > 0 || showSourceFilter || hasActiveMediaFilters) && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setMediaKind('ALL')}
                  aria-pressed={mediaKind === 'ALL'}
                  className={`inline-flex min-h-[32px] items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                    mediaKind === 'ALL'
                      ? 'border-[var(--md-primary)] bg-[var(--md-primary-container)]/15 text-[var(--md-primary)]'
                      : 'border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]'
                  }`}
                >
                  <span>{lang === 'id' ? 'Semua' : 'All'}</span>
                  <span className="font-mono text-[11px] opacity-80">{mediaTotalDisplay}</span>
                </button>

                {availableKinds.map((kind) => {
                  const active = mediaKind === kind;
                  return (
                    <button
                      key={kind}
                      type="button"
                      onClick={() => setMediaKind(kind as MediaFilterKind)}
                      aria-pressed={active}
                      className={`inline-flex min-h-[32px] items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                        active
                          ? 'border-[var(--md-primary)] bg-[var(--md-primary-container)]/15 text-[var(--md-primary)]'
                          : 'border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]'
                      }`}
                    >
                      <span>{getMediaKindLabel(kind, lang)}</span>
                      <span className="font-mono text-[11px] opacity-80">
                        {kindCounts[kind] ?? 0}
                      </span>
                    </button>
                  );
                })}

                {showSourceFilter && (
                  <select
                    aria-label={lang === 'id' ? 'Filter sumber media' : 'Filter media source'}
                    value={mediaSource}
                    onChange={(e) => setMediaSource(e.target.value as MediaFilterSource)}
                    className="min-h-[32px] rounded-md border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-1 text-xs text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
                  >
                    <option value="ALL">
                      {lang === 'id' ? 'Semua Sumber' : 'All Sources'}
                    </option>
                    <option value="STATUS_STORY">
                      Status Story ({sourceCounts.STATUS_STORY ?? 0})
                    </option>
                    <option value="VIEW_ONCE">
                      View Once ({sourceCounts.VIEW_ONCE ?? 0})
                    </option>
                  </select>
                )}
              </div>

              <p className="font-mono text-[11px] text-[var(--md-on-surface-variant)]">
                {lang === 'id'
                  ? `Menampilkan ${mediaState.items.length} dari ${mediaFilteredDisplay} media`
                  : `Showing ${mediaState.items.length} of ${mediaFilteredDisplay} items`}
              </p>
            </div>
          )}

          {/* Error state with Retry */}
          {mediaState.error && (
            <div
              role="alert"
              className="flex flex-col gap-3 rounded-lg border border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/10 p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex items-start gap-2.5 text-xs">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--md-primary)]" aria-hidden="true" />
                <div>
                  <p className="font-semibold text-[var(--md-on-surface)]">
                    {lang === 'id' ? 'Gagal memuat daftar media' : 'Failed to load media'}
                  </p>
                  <p className="mt-0.5 text-[var(--md-on-surface-variant)]">{mediaState.error}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={
                  mediaState.items.length > 0 ? handleLoadMoreMedia : handleRefreshMedia
                }
                className="inline-flex min-h-[36px] shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[var(--md-primary-container)] px-3.5 py-1.5 text-xs font-semibold text-[var(--md-on-surface)] hover:brightness-110"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{lang === 'id' ? 'Coba Lagi' : 'Retry'}</span>
              </button>
            </div>
          )}

          {/* Initial Loading Skeleton Grid */}
          {mediaState.loadingInitial && mediaState.items.length === 0 ? (
            <div
              aria-busy="true"
              aria-label={lang === 'id' ? 'Memuat media…' : 'Loading media…'}
              className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5"
            >
              {Array.from({ length: 10 }).map((_, idx) => (
                <div
                  key={`media-skel-${idx}`}
                  className="overflow-hidden rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)]"
                >
                  <div className="aspect-square w-full animate-pulse bg-[var(--md-surface-container)]" />
                  <div className="space-y-1.5 border-t border-black/[0.08] dark:border-white/[0.08] p-2.5">
                    <div className="h-3 w-3/4 animate-pulse rounded bg-[var(--md-surface-container)]" />
                    <div className="h-2.5 w-1/2 animate-pulse rounded bg-[var(--md-surface-container)]" />
                  </div>
                </div>
              ))}
            </div>
          ) : !mediaState.error && mediaState.items.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-6 py-12 text-center">
              <ImageIcon className="h-8 w-8 text-[var(--md-on-surface-variant)]/70" aria-hidden="true" />
              <div className="max-w-md space-y-1">
                <p className="text-sm font-semibold text-[var(--md-on-surface)]">
                  {hasActiveMediaFilters
                    ? lang === 'id'
                      ? 'Media tidak ditemukan'
                      : 'No matching media'
                    : lang === 'id'
                      ? 'Belum ada media tersimpan'
                      : 'No captured media yet'}
                </p>
                <p className="text-xs text-[var(--md-on-surface-variant)]">
                  {hasActiveMediaFilters
                    ? lang === 'id'
                      ? 'Coba ubah kata kunci pencarian atau reset filter kategori.'
                      : 'Try adjusting your search query or resetting category filters.'
                    : lang === 'id'
                      ? 'Media dari Status Story dan View Once yang diunduh otomatis oleh bot akan muncul di sini.'
                      : 'Media downloaded from Status Stories and View Once messages will appear here.'}
                </p>
              </div>
              {hasActiveMediaFilters && (
                <button
                  type="button"
                  onClick={() => {
                    setMediaSearch('');
                    setMediaKind('ALL');
                    setMediaSource('ALL');
                  }}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-3.5 py-1.5 text-xs font-medium text-[var(--md-on-surface)] hover:border-[var(--md-primary)]"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{lang === 'id' ? 'Reset Filter' : 'Reset Filters'}</span>
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-5">
              {mediaSections.map((section) => (
                <div key={section.key} className="space-y-2.5">
                  {mediaGroupMode !== 'FLAT' && (
                    <div className="flex items-center justify-between border-b border-black/[0.06] dark:border-white/[0.056] pb-1.5">
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--md-on-surface)]">
                        {section.label}
                      </h3>
                      <span className="font-mono text-[11px] text-[var(--md-on-surface-variant)]">
                        {section.items.length}
                      </span>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
                    {section.items.map((item) => {
                      const thumbUrl = safeCallUrlBuilder(
                        getMediaThumbnailUrl as
                          | ((id: string, arg?: boolean | number) => string)
                          | undefined,
                        item.id,
                        320
                      );
                      const inlineUrl = safeCallUrlBuilder(
                        getMediaFileUrl as
                          | ((id: string, arg?: boolean | number) => string)
                          | undefined,
                        item.id,
                        false
                      );
                      const downloadUrl = safeCallUrlBuilder(
                        getMediaFileUrl as
                          | ((id: string, arg?: boolean | number) => string)
                          | undefined,
                        item.id,
                        true
                      );
                      return (
                        <MediaThumbCard
                          key={item.id}
                          item={item}
                          lang={lang}
                          thumbUrl={thumbUrl}
                          inlineUrl={inlineUrl}
                          downloadUrl={downloadUrl}
                          onOpenPreview={setPreviewItem}
                        />
                      );
                    })}
                  </div>
                </div>
              ))}

              {/* Infinite scroll sentinel & manual Load More fallback */}
              <div ref={mediaSentinelRef} className="flex flex-col items-center gap-2 pt-2">
                {mediaState.loadingMore && (
                  <div className="inline-flex items-center gap-2 text-xs text-[var(--md-on-surface-variant)]">
                    <Loader2 className="h-4 w-4 animate-spin text-[var(--md-primary)]" aria-hidden="true" />
                    <span>{lang === 'id' ? 'Memuat media berikutnya…' : 'Loading more media…'}</span>
                  </div>
                )}
                {mediaState.hasMore && !mediaState.loadingMore && (
                  <button
                    type="button"
                    onClick={handleLoadMoreMedia}
                    className="inline-flex min-h-[38px] items-center gap-2 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-4 py-2 text-xs font-semibold text-[var(--md-on-surface)] transition-colors hover:border-[var(--md-primary)]"
                  >
                    <span>
                      {lang === 'id'
                        ? `Muat Lebih Banyak (${mediaFilteredDisplay - mediaState.items.length} tersisa)`
                        : `Load More (${mediaFilteredDisplay - mediaState.items.length} remaining)`}
                    </span>
                  </button>
                )}
                {!mediaState.hasMore && mediaState.items.length > 0 && (
                  <p className="text-[11px] text-[var(--md-on-surface-variant)]">
                    {lang === 'id'
                      ? `Semua ${mediaState.items.length} media telah ditampilkan.`
                      : `All ${mediaState.items.length} media items loaded.`}
                  </p>
                )}
              </div>
            </div>
          )}
        </section>
      )}

      {/* ================= 2. KONTAK PANEL ================= */}
      {activeTab === 'contacts' && (
        <section
          id="panel-contacts"
          role="tabpanel"
          aria-labelledby="tab-contacts"
          className="space-y-4 rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-4 sm:p-5"
        >
          {/* Contacts Toolbar */}
          <div className="flex flex-col gap-3 border-b border-black/[0.08] dark:border-white/[0.08] pb-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--md-on-surface-variant)]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={contactsSearch}
                onChange={(e) => setContactsSearch(e.target.value)}
                placeholder={
                  lang === 'id'
                    ? 'Cari kontak (nama, notify, atau nomor)…'
                    : 'Search contacts (name, notify, or number)…'
                }
                aria-label={lang === 'id' ? 'Cari kontak' : 'Search contacts'}
                className="min-h-[40px] w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] py-2 pl-9 pr-9 text-xs text-[var(--md-on-surface)] placeholder-[#A1A1AA]/70 focus:border-[var(--md-primary)] focus:outline-none"
              />
              {contactsSearch && (
                <button
                  type="button"
                  onClick={() => setContactsSearch('')}
                  aria-label={lang === 'id' ? 'Hapus pencarian kontak' : 'Clear contact search'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div
                className="inline-flex rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-0.5"
                role="group"
                aria-label={lang === 'id' ? 'Kelompokkan kontak' : 'Group contacts by'}
              >
                <button
                  type="button"
                  onClick={() => setContactsGroupMode('LETTER')}
                  className={`min-h-[34px] rounded-md px-2.5 text-[11px] font-medium transition-colors ${
                    contactsGroupMode === 'LETTER'
                      ? 'bg-black/[0.05] dark:bg-white/[0.08] text-[var(--md-on-surface)]'
                      : 'text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]'
                  }`}
                >
                  A–Z
                </button>
                <button
                  type="button"
                  onClick={() => setContactsGroupMode('SAVED_STATUS')}
                  className={`min-h-[34px] rounded-md px-2.5 text-[11px] font-medium transition-colors ${
                    contactsGroupMode === 'SAVED_STATUS'
                      ? 'bg-black/[0.05] dark:bg-white/[0.08] text-[var(--md-on-surface)]'
                      : 'text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]'
                  }`}
                >
                  {lang === 'id' ? 'Status' : 'Status'}
                </button>
                <button
                  type="button"
                  onClick={() => setContactsGroupMode('FLAT')}
                  className={`min-h-[34px] rounded-md px-2.5 text-[11px] font-medium transition-colors ${
                    contactsGroupMode === 'FLAT'
                      ? 'bg-black/[0.05] dark:bg-white/[0.08] text-[var(--md-on-surface)]'
                      : 'text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]'
                  }`}
                >
                  Grid
                </button>
              </div>

              <button
                type="button"
                onClick={handleRefreshContacts}
                disabled={contactsState.loadingInitial}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-1.5 text-xs font-medium text-[var(--md-on-surface)] transition-colors hover:border-[var(--md-primary)] disabled:opacity-50"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${contactsState.loadingInitial ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span>{lang === 'id' ? 'Segarkan' : 'Refresh'}</span>
              </button>

              <button
                type="button"
                disabled={busy || syncingLocal}
                onClick={() => void handleSyncContactsClick()}
                className="inline-flex min-h-[38px] items-center gap-2 rounded-lg bg-[var(--md-primary-container)] px-3.5 py-1.5 text-xs font-semibold text-[var(--md-on-surface)] transition-colors hover:brightness-110 disabled:opacity-45"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${busy || syncingLocal ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span>{lang === 'id' ? 'Sinkronisasi Kontak' : 'Sync Contacts'}</span>
              </button>
            </div>
          </div>

          {/* Group Filter Bar grounded in real data */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {contactGroupChips.map((chip) => {
                const active = contactsGroup === chip.id;
                return (
                  <button
                    key={chip.id}
                    type="button"
                    onClick={() => setContactsGroup(chip.id)}
                    aria-pressed={active}
                    className={`inline-flex min-h-[32px] items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                      active
                        ? 'border-[var(--md-primary)] bg-[var(--md-primary-container)]/15 text-[var(--md-primary)]'
                        : 'border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]'
                    }`}
                  >
                    <span>{chip.label}</span>
                    <span className="font-mono text-[11px] opacity-80">
                      {chip.count.toLocaleString()}
                    </span>
                  </button>
                );
              })}
            </div>

            <p className="font-mono text-[11px] text-[var(--md-on-surface-variant)]">
              {lang === 'id'
                ? `Menampilkan ${contactsState.items.length} dari ${contactsFilteredDisplay} kontak`
                : `Showing ${contactsState.items.length} of ${contactsFilteredDisplay} contacts`}
            </p>
          </div>

          {/* Compact A–Z Quick Index Strip (only letters actually present in dataset) */}
          {availableLetters.length > 1 && (
            <div
              className="flex flex-wrap items-center gap-1 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-1.5"
              role="group"
              aria-label={lang === 'id' ? 'Filter huruf awal kontak' : 'Filter contacts by initial letter'}
            >
              <button
                type="button"
                onClick={() => setContactsLetter('')}
                aria-pressed={contactsLetter === ''}
                className={`min-h-[26px] rounded px-2 text-[11px] font-semibold transition-colors ${
                  contactsLetter === ''
                    ? 'bg-[var(--md-primary-container)] text-[var(--md-on-surface)]'
                    : 'text-[var(--md-on-surface-variant)] hover:bg-[var(--md-surface-container)] hover:text-[var(--md-on-surface)]'
                }`}
              >
                {lang === 'id' ? 'Semua' : 'All'}
              </button>
              {availableLetters.map(({ letter, count }) => {
                const active = contactsLetter === letter;
                return (
                  <button
                    key={letter}
                    type="button"
                    title={`${letter} (${count})`}
                    onClick={() => setContactsLetter(active ? '' : letter)}
                    aria-pressed={active}
                    className={`min-h-[26px] min-w-[26px] rounded px-1.5 font-mono text-[11px] font-semibold transition-colors ${
                      active
                        ? 'bg-[var(--md-primary-container)] text-[var(--md-on-surface)]'
                        : 'text-[var(--md-on-surface-variant)] hover:bg-[var(--md-surface-container)] hover:text-[var(--md-on-surface)]'
                    }`}
                  >
                    {letter}
                  </button>
                );
              })}
            </div>
          )}

          {/* Error state with Retry */}
          {(contactsState.error || syncError) && (
            <div
              role="alert"
              className="flex flex-col gap-3 rounded-lg border border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/10 p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex items-start gap-2.5 text-xs">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--md-primary)]" aria-hidden="true" />
                <div>
                  <p className="font-semibold text-[var(--md-on-surface)]">
                    {lang === 'id' ? 'Gagal memuat atau menyinkronkan kontak' : 'Failed to load or sync contacts'}
                  </p>
                  <p className="mt-0.5 text-[var(--md-on-surface-variant)]">{contactsState.error || syncError}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={
                  contactsState.error && contactsState.items.length > 0
                    ? handleLoadMoreContacts
                    : handleRefreshContacts
                }
                className="inline-flex min-h-[36px] shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[var(--md-primary-container)] px-3.5 py-1.5 text-xs font-semibold text-[var(--md-on-surface)] hover:brightness-110"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{lang === 'id' ? 'Coba Lagi' : 'Retry'}</span>
              </button>
            </div>
          )}

          {/* Initial Loading Skeleton Grid */}
          {contactsState.loadingInitial && contactsState.items.length === 0 ? (
            <div
              aria-busy="true"
              aria-label={lang === 'id' ? 'Memuat kontak…' : 'Loading contacts…'}
              className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3"
            >
              {Array.from({ length: 9 }).map((_, idx) => (
                <div
                  key={`contact-skel-${idx}`}
                  className="space-y-3 rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-3.5"
                >
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 animate-pulse rounded-lg bg-[var(--md-surface-container)]" />
                    <div className="flex-1 space-y-1.5">
                      <div className="h-3.5 w-2/3 animate-pulse rounded bg-[var(--md-surface-container)]" />
                      <div className="h-2.5 w-1/2 animate-pulse rounded bg-[var(--md-surface-container)]" />
                    </div>
                  </div>
                  <div className="h-7 w-full animate-pulse rounded bg-[var(--md-surface-container)]" />
                </div>
              ))}
            </div>
          ) : !contactsState.error && contactsState.items.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-6 py-12 text-center">
              <Users className="h-8 w-8 text-[var(--md-on-surface-variant)]/70" aria-hidden="true" />
              <div className="max-w-md space-y-1">
                <p className="text-sm font-semibold text-[var(--md-on-surface)]">
                  {hasActiveContactFilters
                    ? lang === 'id'
                      ? 'Kontak tidak ditemukan'
                      : 'No matching contacts'
                    : lang === 'id'
                      ? 'Belum ada kontak tersinkron'
                      : 'No synced contacts yet'}
                </p>
                <p className="text-xs text-[var(--md-on-surface-variant)]">
                  {hasActiveContactFilters
                    ? lang === 'id'
                      ? 'Coba ubah kata kunci pencarian atau reset filter huruf/grup.'
                      : 'Try adjusting your search query or resetting letter/group filters.'
                    : lang === 'id'
                      ? 'Hubungkan WhatsApp lalu tekan Sinkronisasi Kontak untuk menampilkan daftar kontak Anda.'
                      : 'Connect WhatsApp and tap Sync Contacts to populate your contact directory.'}
                </p>
              </div>
              {hasActiveContactFilters && (
                <button
                  type="button"
                  onClick={() => {
                    setContactsSearch('');
                    setContactsGroup('ALL');
                    setContactsLetter('');
                  }}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-3.5 py-1.5 text-xs font-medium text-[var(--md-on-surface)] hover:border-[var(--md-primary)]"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{lang === 'id' ? 'Reset Filter' : 'Reset Filters'}</span>
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-5">
              {contactSections.map((section) => (
                <div key={section.key} className="space-y-2.5">
                  {contactsGroupMode !== 'FLAT' && (
                    <div className="flex items-center justify-between border-b border-black/[0.06] dark:border-white/[0.056] pb-1.5">
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--md-on-surface)]">
                        {section.label}
                      </h3>
                      <span className="font-mono text-[11px] text-[var(--md-on-surface-variant)]">
                        {section.items.length}
                      </span>
                    </div>
                  )}

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {section.items.map((contact) => (
                      <ContactGridCard
                        key={contact.jid}
                        contact={contact}
                        lang={lang}
                        sensorNomor={sensorNomor}
                        isBlack={blackSet.has(contact.phoneNumber)}
                        isWhite={whiteSet.has(contact.phoneNumber)}
                        isPriority={prioritySet.has(contact.phoneNumber)}
                        onToggleList={handleToggleList}
                      />
                    ))}
                  </div>
                </div>
              ))}

              {/* Infinite scroll sentinel & manual Load More fallback */}
              <div ref={contactsSentinelRef} className="flex flex-col items-center gap-2 pt-2">
                {contactsState.loadingMore && (
                  <div className="inline-flex items-center gap-2 text-xs text-[var(--md-on-surface-variant)]">
                    <Loader2 className="h-4 w-4 animate-spin text-[var(--md-primary)]" aria-hidden="true" />
                    <span>
                      {lang === 'id' ? 'Memuat kontak berikutnya…' : 'Loading more contacts…'}
                    </span>
                  </div>
                )}
                {contactsState.hasMore && !contactsState.loadingMore && (
                  <button
                    type="button"
                    onClick={handleLoadMoreContacts}
                    className="inline-flex min-h-[38px] items-center gap-2 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-4 py-2 text-xs font-semibold text-[var(--md-on-surface)] transition-colors hover:border-[var(--md-primary)]"
                  >
                    <span>
                      {lang === 'id'
                        ? `Muat Lebih Banyak (${contactsFilteredDisplay - contactsState.items.length} tersisa)`
                        : `Load More (${contactsFilteredDisplay - contactsState.items.length} remaining)`}
                    </span>
                  </button>
                )}
                {!contactsState.hasMore && contactsState.items.length > 0 && (
                  <p className="text-[11px] text-[var(--md-on-surface-variant)]">
                    {lang === 'id'
                      ? `Semua ${contactsState.items.length} kontak telah ditampilkan.`
                      : `All ${contactsState.items.length} contacts loaded.`}
                  </p>
                )}
              </div>
            </div>
          )}
        </section>
      )}

      {/* On-demand Media Preview Modal (only mounts 1 video/audio decoder when opened) */}
      {previewItem && (
        <MediaPreviewModal
          item={previewItem}
          lang={lang}
          inlineUrl={safeCallUrlBuilder(
            getMediaFileUrl as ((id: string, arg?: boolean | number) => string) | undefined,
            previewItem.id,
            false
          )}
          downloadUrl={safeCallUrlBuilder(
            getMediaFileUrl as ((id: string, arg?: boolean | number) => string) | undefined,
            previewItem.id,
            true
          )}
          onClose={() => setPreviewItem(null)}
        />
      )}
    </div>
  );
};
