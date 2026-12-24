import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Image as ImageIcon,
  RefreshCw,
  RotateCcw,
  Save,
  ShieldAlert,
  Upload,
  XCircle,
} from 'lucide-react';
import {
  buildAuthenticatedMediaUrl,
  ensureMediaTicket,
  getApiUrl,
  getAuthHeaders,
  onMediaTicketChange,
} from '../core/apiBase';

interface AssetConfigItem {
  key: string;
  label: string;
  description: string;
  category: 'MENU';
  url: string;
  defaultUrl: string;
  source: 'CUSTOM' | 'ENV' | 'LOCAL_FALLBACK' | 'UNCONFIGURED';
  hasLocalFallback: boolean;
  localPreviewPath: string | null;
  lastCheckStatus: 'UNCONFIGURED' | 'UNKNOWN' | 'REACHABLE' | 'UNREACHABLE';
  lastCheckedAtMs: number | null;
  lastCheckError: string | null;
  contentType: string | null;
}

interface AssetConfigSnapshot {
  updatedAtMs: number | null;
  items: AssetConfigItem[];
}

function isSafeHttpsPreviewUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function AssetImageSettingsPanel({ isId }: { isId: boolean }) {
  const [snapshot, setSnapshot] = useState<AssetConfigSnapshot | null>(null);
  const [draftUrls, setDraftUrls] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);
  const [brokenPreviewKeys, setBrokenPreviewKeys] = useState<Record<string, boolean>>({});
  const [, setMediaTicketVersion] = useState(0);
  const fileInputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  useEffect(() => {
    const unsub = onMediaTicketChange(() => {
      setMediaTicketVersion((v) => v + 1);
      setBrokenPreviewKeys({});
    });
    return unsub;
  }, []);

  const loadSnapshot = useCallback(async () => {
    setLoading(true);
    try {
      await ensureMediaTicket(undefined, { allowCookieSession: true }).catch(() => '');
      const resp = await fetch(getApiUrl('/api/bot/assets'), {
        credentials: 'include',
        headers: getAuthHeaders(),
      });
      if (!resp.ok) {
        const body = (await resp.json().catch(() => null)) as { error?: string } | null;
        throw new Error(body?.error || `HTTP ${resp.status}`);
      }
      const data = (await resp.json()) as AssetConfigSnapshot;
      setSnapshot(data);
      const nextDrafts: Record<string, string> = {};
      for (const item of data.items) {
        nextDrafts[item.key] = item.url;
      }
      setDraftUrls(nextDrafts);
      setBrokenPreviewKeys({});
    } catch (err) {
      setFeedback({
        tone: 'err',
        text: err instanceof Error ? err.message : isId ? 'Gagal memuat konfigurasi aset gambar.' : 'Failed to load image assets.',
      });
    } finally {
      setLoading(false);
    }
  }, [isId]);

  useEffect(() => {
    void loadSnapshot();
  }, [loadSnapshot]);

  const handleSave = async (key: string) => {
    setBusyKey(key);
    setFeedback(null);
    try {
      const url = (draftUrls[key] ?? '').trim();
      const resp = await fetch(getApiUrl(`/api/bot/assets/${encodeURIComponent(key)}`), {
        method: 'PUT',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
        body: JSON.stringify({ url }),
      });
      const body = (await resp.json().catch(() => null)) as AssetConfigSnapshot & { error?: string };
      if (!resp.ok) {
        throw new Error(body?.error || `HTTP ${resp.status}`);
      }
      setSnapshot(body);
      setBrokenPreviewKeys((prev) => ({ ...prev, [key]: false }));
      setFeedback({
        tone: 'ok',
        text: isId ? `URL ${key} berhasil disimpan.` : `${key} URL saved.`,
      });
    } catch (err) {
      setFeedback({
        tone: 'err',
        text: err instanceof Error ? err.message : isId ? 'Gagal menyimpan URL.' : 'Failed to save URL.',
      });
    } finally {
      setBusyKey(null);
    }
  };

  const handleTest = async (key: string) => {
    setBusyKey(key);
    setFeedback(null);
    try {
      const url = (draftUrls[key] ?? '').trim();
      const resp = await fetch(getApiUrl(`/api/bot/assets/${encodeURIComponent(key)}/test`), {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
        body: JSON.stringify(url ? { url } : {}),
      });
      const body = (await resp.json().catch(() => null)) as {
        result?: { reachable: boolean; httpStatus: number | null; contentType: string | null; error: string | null };
        snapshot?: AssetConfigSnapshot;
        error?: string;
      };
      if (!resp.ok) {
        throw new Error(body?.error || `HTTP ${resp.status}`);
      }
      if (body.snapshot) setSnapshot(body.snapshot);
      if (body.result?.reachable) {
        setFeedback({
          tone: 'ok',
          text: isId
            ? `${key} dapat diakses (${body.result.httpStatus ?? 'OK'} · ${body.result.contentType ?? 'image'}).`
            : `${key} is reachable (${body.result.httpStatus ?? 'OK'}).`,
        });
      } else {
        setFeedback({
          tone: 'err',
          text: isId
            ? `${key} gagal diakses: ${body.result?.error ?? 'tidak dapat dijangkau'}.`
            : `${key} unreachable: ${body.result?.error ?? 'error'}.`,
        });
      }
    } catch (err) {
      setFeedback({
        tone: 'err',
        text: err instanceof Error ? err.message : isId ? 'Gagal menguji URL.' : 'Failed to test URL.',
      });
    } finally {
      setBusyKey(null);
    }
  };

  const handleReset = async (key: string) => {
    setBusyKey(key);
    setFeedback(null);
    try {
      const resp = await fetch(getApiUrl(`/api/bot/assets/${encodeURIComponent(key)}`), {
        method: 'DELETE',
        credentials: 'include',
        headers: getAuthHeaders(),
      });
      const body = (await resp.json().catch(() => null)) as AssetConfigSnapshot & { error?: string };
      if (!resp.ok) {
        throw new Error(body?.error || `HTTP ${resp.status}`);
      }
      setSnapshot(body);
      setDraftUrls((prev) => ({ ...prev, [key]: '' }));
      setBrokenPreviewKeys((prev) => ({ ...prev, [key]: false }));
      setFeedback({
        tone: 'ok',
        text: isId ? `${key} dikembalikan ke default.` : `${key} reset to default.`,
      });
    } catch (err) {
      setFeedback({
        tone: 'err',
        text: err instanceof Error ? err.message : isId ? 'Gagal mereset URL.' : 'Failed to reset URL.',
      });
    } finally {
      setBusyKey(null);
    }
  };

  const handleFileUpload = async (key: string, file: File) => {
    if (!file.type.startsWith('image/')) {
      setFeedback({
        tone: 'err',
        text: isId ? 'File harus berupa gambar (JPG/PNG/WebP).' : 'File must be an image.',
      });
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setFeedback({
        tone: 'err',
        text: isId ? 'Ukuran gambar maksimal 5 MB.' : 'Maximum image size is 5 MB.',
      });
      return;
    }
    setBusyKey(key);
    setFeedback(null);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result ?? ''));
        reader.onerror = () => reject(new Error(isId ? 'Gagal membaca file gambar.' : 'Failed to read file.'));
        reader.readAsDataURL(file);
      });
      const resp = await fetch(getApiUrl(`/api/bot/assets/${encodeURIComponent(key)}/upload`), {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
        body: JSON.stringify({
          imageBase64: dataUrl,
          fileName: file.name,
          mimeType: file.type,
        }),
      });
      const body = (await resp.json().catch(() => null)) as {
        upload?: { hostedUrl: string; providerLabel: string };
        snapshot?: AssetConfigSnapshot;
        error?: string;
      };
      if (!resp.ok) {
        throw new Error(body?.error || `HTTP ${resp.status}`);
      }
      if (body.snapshot) setSnapshot(body.snapshot);
      if (body.upload?.hostedUrl) {
        setDraftUrls((prev) => ({ ...prev, [key]: body.upload!.hostedUrl }));
      }
      setBrokenPreviewKeys((prev) => ({ ...prev, [key]: false }));
      setFeedback({
        tone: 'ok',
        text: isId
          ? `${key} berhasil diunggah ke ${body.upload?.providerLabel ?? 'cdn.zass.in'} dan disimpan.`
          : `${key} uploaded and saved.`,
      });
    } catch (err) {
      setFeedback({
        tone: 'err',
        text: err instanceof Error ? err.message : isId ? 'Gagal mengunggah gambar.' : 'Upload failed.',
      });
    } finally {
      setBusyKey(null);
    }
  };

  const handleRestoreAllMenuDefaults = async () => {
    setBusyKey('__restore_all__');
    setFeedback(null);
    try {
      const resp = await fetch(getApiUrl('/api/bot/assets/restore-defaults'), {
        method: 'POST',
        credentials: 'include',
        headers: getAuthHeaders(),
      });
      const body = (await resp.json().catch(() => null)) as AssetConfigSnapshot & { error?: string };
      if (!resp.ok) {
        throw new Error(body?.error || `HTTP ${resp.status}`);
      }
      setSnapshot(body);
      const nextDrafts: Record<string, string> = {};
      for (const item of body.items) {
        nextDrafts[item.key] = item.url;
      }
      setDraftUrls(nextDrafts);
      setBrokenPreviewKeys({});
      setFeedback({
        tone: 'ok',
        text: isId
          ? 'Seluruh aset menu berhasil dipulihkan ke default lokal.'
          : 'All menu assets restored to local defaults.',
      });
    } catch (err) {
      setFeedback({
        tone: 'err',
        text:
          err instanceof Error
            ? err.message
            : isId
              ? 'Gagal memulihkan default aset.'
              : 'Failed to restore defaults.',
      });
    } finally {
      setBusyKey(null);
    }
  };

  const handleUploadDefaultToCdn = async (key: string) => {
    setBusyKey(key);
    setFeedback(null);
    try {
      const resp = await fetch(getApiUrl(`/api/bot/assets/${encodeURIComponent(key)}/upload-default`), {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
        body: JSON.stringify({ force: false }),
      });
      const body = (await resp.json().catch(() => null)) as {
        skipped?: boolean;
        reason?: string;
        upload?: { hostedUrl: string; providerLabel: string };
        snapshot?: AssetConfigSnapshot;
        error?: string;
      };
      if (!resp.ok) {
        throw new Error(body?.error || `HTTP ${resp.status}`);
      }
      if (body.snapshot) setSnapshot(body.snapshot);
      if (body.upload?.hostedUrl) {
        setDraftUrls((prev) => ({ ...prev, [key]: body.upload!.hostedUrl }));
      }
      setFeedback({
        tone: 'ok',
        text: body.skipped
          ? body.reason || (isId ? 'URL CDN sudah valid.' : 'CDN URL already valid.')
          : isId
            ? `${key} diunggah ke ${body.upload?.providerLabel ?? 'cdn.zass.in'} dan disimpan.`
            : `${key} uploaded to CDN and saved.`,
      });
    } catch (err) {
      setFeedback({
        tone: 'err',
        text:
          err instanceof Error
            ? err.message
            : isId
              ? 'Upload CDN gagal; aset lokal tetap aktif otomatis.'
              : 'CDN upload failed; local fallback remains active.',
      });
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5">
        <div className="space-y-1">
          <h3 className="flex items-center gap-2 font-display text-base font-bold text-[var(--md-on-surface)]">
            <ImageIcon className="h-4 w-4 text-[var(--md-primary)]" />
            {isId ? 'Aset Gambar & Thumbnail Menu' : 'Menu Image Assets & Thumbnails'}
          </h3>
          <p className="text-xs text-[var(--md-on-surface-variant)]">
            {isId
              ? 'Kelola URL HTTPS terpusat untuk banner #menu dan thumbnail kategori melalui hosting cdn.zass.in.'
              : 'Manage centralized HTTPS URLs for menu banners and category thumbnails.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleRestoreAllMenuDefaults()}
            disabled={loading || busyKey === '__restore_all__'}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--md-primary)]/40 bg-[var(--md-primary-container)]/10 px-3 py-1.5 text-xs font-semibold text-[var(--md-primary)] hover:bg-[var(--md-primary-container)]/20 disabled:opacity-50"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            {isId ? 'Pulihkan Semua Default Aset' : 'Restore All Menu Defaults'}
          </button>
          <button
            type="button"
            onClick={() => void loadSnapshot()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-black/[0.14] dark:border-white/[0.14] bg-[var(--md-surface-container-high)] px-3 py-1.5 text-xs font-medium text-[var(--md-on-surface)] hover:border-[var(--md-primary)]/50 disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            {isId ? 'Muat Ulang' : 'Reload'}
          </button>
        </div>
      </div>

      {feedback && (
        <div
          className={`flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs ${
            feedback.tone === 'ok'
              ? 'border-[var(--md-primary)]/40 bg-[var(--md-primary-container)]/10 text-[var(--md-primary)]'
              : 'border-[#F43F5E]/40 bg-[#F43F5E]/10 text-[#9F1239] dark:text-[#FDA4AF]'
          }`}
        >
          {feedback.tone === 'ok' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <XCircle className="h-4 w-4 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {loading && !snapshot ? (
        <div className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-6 text-xs text-[var(--md-on-surface-variant)]">
          {isId ? 'Memuat daftar aset gambar...' : 'Loading asset list...'}
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {(snapshot?.items ?? []).map((item) => {
            const draft = draftUrls[item.key] ?? '';
            const busy = busyKey === item.key;
            const previewSrc = isSafeHttpsPreviewUrl(item.url)
              ? item.url
              : item.hasLocalFallback
                ? buildAuthenticatedMediaUrl(
                    `/api/bot/assets/${encodeURIComponent(item.key)}/local`
                  )
                : '';
            const showPreview = Boolean(previewSrc) && !brokenPreviewKeys[item.key];
            const statusTone =
              item.lastCheckStatus === 'REACHABLE'
                ? 'border-[var(--md-primary)]/40 bg-[var(--md-primary-container)]/10 text-[var(--md-primary)]'
                : item.lastCheckStatus === 'UNREACHABLE'
                  ? 'border-[#F43F5E]/40 bg-[#F43F5E]/10 text-[#9F1239] dark:text-[#FDA4AF]'
                  : item.hasLocalFallback
                    ? 'border-[var(--md-primary)]/40 bg-[var(--md-primary-container)]/10 text-[var(--md-primary)]'
                    : 'border-black/[0.14] dark:border-white/[0.14] bg-[var(--md-surface-container-high)] text-[var(--md-on-surface-variant)]';

            return (
              <article
                key={item.key}
                className="flex flex-col justify-between gap-3 rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-4"
              >
                <div className="flex items-start gap-3">
                  <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)]">
                    {showPreview ? (
                      <img
                        src={previewSrc}
                        alt={item.label}
                        className="h-full w-full object-cover"
                        onError={() => setBrokenPreviewKeys((prev) => ({ ...prev, [item.key]: true }))}
                      />
                    ) : (
                      <ImageIcon className="h-5 w-5 text-[var(--md-on-surface-muted)]" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="truncate text-sm font-semibold text-[var(--md-on-surface)]">{item.label}</h4>
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`rounded-md border px-1.5 py-0.5 font-mono text-[11px] ${
                            item.source === 'CUSTOM' || item.source === 'ENV'
                              ? 'border-[var(--md-primary)]/40 bg-[var(--md-primary-container)]/10 text-[var(--md-primary)]'
                              : item.source === 'LOCAL_FALLBACK'
                                ? 'border-[var(--md-primary)]/40 bg-[var(--md-primary-container)]/10 text-[var(--md-primary)]'
                                : 'border-[#F43F5E]/40 bg-[#F43F5E]/10 text-[#9F1239] dark:text-[#FDA4AF]'
                          }`}
                        >
                          {item.source === 'CUSTOM' || item.source === 'ENV'
                            ? 'CDN'
                            : item.source === 'LOCAL_FALLBACK'
                              ? 'DEFAULT LOCAL'
                              : 'NOT CONFIGURED'}
                        </span>
                        <span className={`rounded-md border px-1.5 py-0.5 font-mono text-[11px] ${statusTone}`}>
                          {item.lastCheckStatus}
                        </span>
                      </div>
                    </div>
                    <p className="font-mono text-[11px] text-[var(--md-primary)]">{item.key}</p>
                    <p className="text-[11px] text-[var(--md-on-surface-variant)]">{item.description}</p>
                    {item.hasLocalFallback && !item.url && item.defaultUrl && (
                      <p className="font-mono text-[11px] text-[var(--md-on-surface-muted)]">
                        {isId ? 'Default lokal aktif:' : 'Active local default:'} {item.defaultUrl}
                      </p>
                    )}
                  </div>
                </div>

                <div className="space-y-2">
                  <input
                    type="url"
                    value={draft}
                    onChange={(e) => setDraftUrls((prev) => ({ ...prev, [item.key]: e.target.value }))}
                    placeholder={
                      item.hasLocalFallback && item.defaultUrl
                        ? `Default lokal (${item.defaultUrl}) · atau https://cdn.zass.in/...`
                        : 'https://cdn.zass.in/...'
                    }
                    className="w-full rounded-lg border border-black/[0.14] dark:border-white/[0.14] bg-[var(--md-surface-dim)] px-3 py-2 font-mono text-xs text-[var(--md-on-surface)] placeholder:text-[var(--md-on-surface-muted)] focus:border-[var(--md-primary)] focus:outline-none"
                  />
                  {item.lastCheckError && (
                    <p className="flex items-center gap-1 text-[11px] text-[#9F1239] dark:text-[#FDA4AF]">
                      <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
                      {item.lastCheckError}
                    </p>
                  )}
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleSave(item.key)}
                      className="inline-flex items-center gap-1 rounded-lg bg-[var(--md-primary-container)] px-2.5 py-1.5 text-[11px] font-semibold text-[var(--md-surface-dim)] hover:brightness-110 disabled:opacity-50"
                    >
                      <Save className="h-3 w-3" />
                      {isId ? 'Simpan' : 'Save'}
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleTest(item.key)}
                      className="inline-flex items-center gap-1 rounded-lg border border-black/[0.14] dark:border-white/[0.14] bg-[var(--md-surface-container-high)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--md-on-surface)] hover:border-[var(--md-primary)]/50 disabled:opacity-50"
                    >
                      <CheckCircle2 className="h-3 w-3" />
                      {isId ? 'Test URL' : 'Test URL'}
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => fileInputRefs.current[item.key]?.click()}
                      className="inline-flex items-center gap-1 rounded-lg border border-black/[0.14] dark:border-white/[0.14] bg-[var(--md-surface-container-high)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--md-on-surface)] hover:border-[var(--md-primary)]/50 disabled:opacity-50"
                    >
                      <Upload className="h-3 w-3" />
                      {isId ? 'Upload' : 'Upload'}
                    </button>
                    {item.hasLocalFallback && item.category === 'MENU' && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleUploadDefaultToCdn(item.key)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[var(--md-primary)]/40 bg-[var(--md-primary-container)]/10 px-2.5 py-1.5 text-[11px] font-medium text-[var(--md-primary)] hover:bg-[var(--md-primary-container)]/20 disabled:opacity-50"
                      >
                        <Upload className="h-3 w-3" />
                        {isId ? 'Upload ke CDN' : 'Upload Default'}
                      </button>
                    )}
                    <input
                      ref={(el) => {
                        fileInputRefs.current[item.key] = el;
                      }}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        e.target.value = '';
                        if (f) void handleFileUpload(item.key, f);
                      }}
                    />
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleReset(item.key)}
                      className="inline-flex items-center gap-1 rounded-lg border border-black/[0.14] dark:border-white/[0.14] bg-[var(--md-surface-container-high)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)] disabled:opacity-50"
                    >
                      <RotateCcw className="h-3 w-3" />
                      {isId ? 'Reset' : 'Reset'}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
