import React, { useCallback, useEffect, useState } from 'react';
import type {
  BotLanguage,
  PersonalVaultItem,
  PersonalVaultItemType,
  PersonalVaultSnapshot,
} from '../core/autoReadStoryTypes';
import { formatPhoneWithSensor } from '../core/botBridge';
import { controlApiClient } from '../core/controlApiClient';
import { formatIndonesianDateTimeWithZone } from '../core/timeFormat';
import { ConfirmActionModal } from './ConfirmActionModal';
import {
  Archive,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  FileText,
  FolderArchive,
  HardDrive,
  Image as ImageIcon,
  Link2,
  Loader2,
  Mic,
  Music,
  Pencil,
  Plus,
  RotateCw,
  Search,
  Star,
  StickyNote,
  Trash2,
  Upload,
  UserCheck,
  Video,
  X,
  XCircle,
} from 'lucide-react';

interface PersonalVaultViewProps {
  language: BotLanguage;
  isMock: boolean;
  botId?: string;
  sensorNomor: boolean;
}

type PendingVaultConfirm =
  | { kind: 'deleteItem'; id: string; label: string }
  | { kind: 'clearAll'; count: number };

const ITEM_TYPE_OPTIONS: Array<{ value: PersonalVaultItemType | 'ALL'; label: string }> = [
  { value: 'ALL', label: 'Semua Tipe' },
  { value: 'TEXT', label: 'Teks' },
  { value: 'LINK', label: 'Link' },
  { value: 'IMAGE', label: 'Gambar' },
  { value: 'VIDEO', label: 'Video' },
  { value: 'DOCUMENT', label: 'Dokumen' },
  { value: 'AUDIO', label: 'Audio' },
  { value: 'VOICE_NOTE', label: 'Voice Note' },
  { value: 'STICKER', label: 'Stiker' },
  { value: 'CONTACT', label: 'Kontak' },
];

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const comma = result.indexOf(',');
      resolve(comma >= 0 ? result.slice(comma + 1) : result);
    };
    reader.onerror = () => reject(new Error('Gagal membaca file yang dipilih.'));
    reader.readAsDataURL(file);
  });
}

function inferTypeFromMime(mimeType: string): PersonalVaultItemType {
  const m = mimeType.toLowerCase();
  if (m.startsWith('image/webp')) return 'STICKER';
  if (m.startsWith('image/')) return 'IMAGE';
  if (m.startsWith('video/')) return 'VIDEO';
  if (m.startsWith('audio/ogg') || m.includes('opus')) return 'VOICE_NOTE';
  if (m.startsWith('audio/')) return 'AUDIO';
  return 'DOCUMENT';
}

function renderItemTypeIcon(itemType: PersonalVaultItemType): React.ReactNode {
  switch (itemType) {
    case 'IMAGE':
      return <ImageIcon className="h-3.5 w-3.5 text-[var(--md-primary)]" />;
    case 'VIDEO':
      return <Video className="h-3.5 w-3.5 text-[var(--md-primary)]" />;
    case 'DOCUMENT':
      return <FileText className="h-3.5 w-3.5 text-[#38BDF8]" />;
    case 'AUDIO':
      return <Music className="h-3.5 w-3.5 text-[#92400E] dark:text-[#FBBF24]" />;
    case 'VOICE_NOTE':
      return <Mic className="h-3.5 w-3.5 text-[var(--md-primary)]" />;
    case 'STICKER':
      return <StickyNote className="h-3.5 w-3.5 text-[var(--md-primary)]" />;
    case 'LINK':
      return <Link2 className="h-3.5 w-3.5 text-[#38BDF8]" />;
    case 'CONTACT':
      return <UserCheck className="h-3.5 w-3.5 text-[var(--md-primary)]" />;
    default:
      return <Archive className="h-3.5 w-3.5 text-[var(--md-on-surface-variant)]" />;
  }
}

export const PersonalVaultView: React.FC<PersonalVaultViewProps> = ({
  language,
  isMock,
  botId = 'default',
  sensorNomor,
}) => {
  const [snapshot, setSnapshot] = useState<PersonalVaultSnapshot | null>(null);
  const [loading, setLoading] = useState<boolean>(() => !isMock);
  const [mutating, setMutating] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<PendingVaultConfirm | null>(null);

  // Filters
  const [searchQ, setSearchQ] = useState('');
  const [filterType, setFilterType] = useState<PersonalVaultItemType | 'ALL'>('ALL');
  const [filterCategory, setFilterCategory] = useState('ALL');
  const [filterTag, setFilterTag] = useState('');
  const [filterSender, setFilterSender] = useState('');
  const [dateFromYmd, setDateFromYmd] = useState('');
  const [dateToYmd, setDateToYmd] = useState('');
  const [favoriteOnly, setFavoriteOnly] = useState(false);

  // Manual save panel
  const [showAddForm, setShowAddForm] = useState(false);
  const [manualTitle, setManualTitle] = useState('');
  const [manualText, setManualText] = useState('');
  const [manualCategory, setManualCategory] = useState('Umum');
  const [manualTags, setManualTags] = useState('');
  const [manualNote, setManualNote] = useState('');
  const [manualFavorite, setManualFavorite] = useState(false);
  const [manualFile, setManualFile] = useState<{
    fileName: string;
    mimeType: string;
    sizeBytes: number;
    mediaBase64: string;
    inferredType: PersonalVaultItemType;
  } | null>(null);

  // Edit item metadata inline
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editCategory, setEditCategory] = useState('Umum');
  const [editTags, setEditTags] = useState('');
  const [editNote, setEditNote] = useState('');

  const loadData = useCallback(async () => {
    if (isMock) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    try {
      const snap = await controlApiClient.getPersonalVault({
        q: searchQ.trim() || undefined,
        itemType: filterType,
        category: filterCategory,
        tag: filterTag.trim() || undefined,
        sender: filterSender.trim() || undefined,
        favoriteOnly,
        dateFromYmd: dateFromYmd || undefined,
        dateToYmd: dateToYmd || undefined,
      });
      setSnapshot(snap);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memuat data Personal Vault.');
    } finally {
      setLoading(false);
    }
  }, [
    dateFromYmd,
    dateToYmd,
    favoriteOnly,
    filterCategory,
    filterSender,
    filterTag,
    filterType,
    isMock,
    searchQ,
  ]);

  useEffect(() => {
    void loadData();
  }, [loadData, botId]);

  const handleFileSelected = async (file: File | null) => {
    if (!file) {
      setManualFile(null);
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      setErrorMsg('Ukuran unggahan manual dibatasi maksimal 15 MB per file dari dashboard.');
      return;
    }
    setErrorMsg(null);
    try {
      const base64 = await readFileAsBase64(file);
      const mime = file.type || 'application/octet-stream';
      setManualFile({
        fileName: file.name,
        mimeType: mime,
        sizeBytes: file.size,
        mediaBase64: base64,
        inferredType: inferTypeFromMime(mime),
      });
      if (!manualTitle.trim()) {
        setManualTitle(file.name);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal membaca file.');
    }
  };

  const handleSaveManualItem = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setNoticeMsg(null);
    if (!manualText.trim() && !manualFile) {
      setErrorMsg('Isi teks/tautan atau pilih file media/dokumen untuk disimpan.');
      return;
    }
    setMutating(true);
    try {
      const tags = manualTags
        .split(',')
        .map((t) => t.trim().replace(/^#/, ''))
        .filter(Boolean);
      const isUrlOnly =
        !manualFile && /^https?:\/\/\S+$/i.test(manualText.trim());
      const res = await controlApiClient.saveManualVaultItem({
        itemType: manualFile ? manualFile.inferredType : isUrlOnly ? 'LINK' : 'TEXT',
        title: manualTitle.trim() || undefined,
        textContent: manualText.trim(),
        note: manualNote.trim(),
        category: manualCategory.trim() || 'Umum',
        tags,
        favorite: manualFavorite,
        mediaBase64: manualFile?.mediaBase64,
        mimeType: manualFile?.mimeType,
        fileName: manualFile?.fileName,
      });
      setSnapshot(res.snapshot);
      setManualTitle('');
      setManualText('');
      setManualTags('');
      setManualNote('');
      setManualFavorite(false);
      setManualFile(null);
      setShowAddForm(false);
      setNoticeMsg(`Item "${res.item.title}" disimpan secara lokal ke Personal Vault.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan item ke Personal Vault.');
    } finally {
      setMutating(false);
    }
  };

  const handleToggleFavorite = async (item: PersonalVaultItem) => {
    setMutating(true);
    setErrorMsg(null);
    try {
      await controlApiClient.updateVaultItem(item.id, { favorite: !item.favorite });
      await loadData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memperbarui favorit.');
    } finally {
      setMutating(false);
    }
  };

  const startEditItem = (item: PersonalVaultItem) => {
    setEditingItemId(item.id);
    setEditTitle(item.title);
    setEditCategory(item.category || 'Umum');
    setEditTags(item.tags.join(', '));
    setEditNote(item.note);
  };

  const handleSaveEditItem = async (itemId: string) => {
    setMutating(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const tags = editTags
        .split(',')
        .map((t) => t.trim().replace(/^#/, ''))
        .filter(Boolean);
      await controlApiClient.updateVaultItem(itemId, {
        title: editTitle.trim(),
        category: editCategory.trim() || 'Umum',
        tags,
        note: editNote.trim(),
      });
      setEditingItemId(null);
      setNoticeMsg('Metadata item Vault diperbarui.');
      await loadData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memperbarui item Vault.');
    } finally {
      setMutating(false);
    }
  };

  const handleExportJson = async () => {
    setMutating(true);
    setErrorMsg(null);
    try {
      const jsonText = await controlApiClient.exportPersonalVaultJson();
      const blob = new Blob([jsonText], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `cuyara-personal-vault-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setNoticeMsg('Ekspor JSON Personal Vault berhasil diunduh.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengekspor JSON.');
    } finally {
      setMutating(false);
    }
  };

  const handleCopyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setNoticeMsg(`${label} disalin ke clipboard.`);
    } catch {
      setErrorMsg('Clipboard tidak tersedia di konteks browser ini.');
    }
  };

  const executeConfirmedDelete = async () => {
    if (!pendingConfirm) return;
    const act = pendingConfirm;
    setPendingConfirm(null);
    setMutating(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      if (act.kind === 'deleteItem') {
        const res = await controlApiClient.deleteVaultItem(act.id);
        setSnapshot(res.snapshot);
        setNoticeMsg(`Item "${act.label}" dihapus permanen dari penyimpanan lokal.`);
      } else {
        const res = await controlApiClient.clearPersonalVault();
        setSnapshot(res.snapshot);
        setNoticeMsg(`${res.cleared} item Personal Vault dibersihkan permanen.`);
      }
      await loadData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Penghapusan gagal.');
    } finally {
      setMutating(false);
    }
  };

  const resetFilters = () => {
    setSearchQ('');
    setFilterType('ALL');
    setFilterCategory('ALL');
    setFilterTag('');
    setFilterSender('');
    setDateFromYmd('');
    setDateToYmd('');
    setFavoriteOnly(false);
  };

  const totalBytes = snapshot?.stats.totalBytes ?? 0;
  const quotaBytes = snapshot?.stats.quotaBytes ?? 512 * 1024 * 1024;
  const usagePercent = Math.min(100, Math.round((totalBytes / Math.max(1, quotaBytes)) * 100));

  if (isMock) {
    return (
      <section className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-6 space-y-2">
        <h2 className="font-display text-lg font-bold text-[var(--md-on-surface)]">
          Personal Vault / Save Anything
        </h2>
        <p className="text-sm text-[var(--md-on-surface-variant)]">
          {language === 'id'
            ? 'Jalankan runtime Node.js lokal untuk menyimpan teks, media asli WhatsApp (#save), link, kontak, dan dokumen secara lokal.'
            : 'Start the local Node.js runtime to store text, original WhatsApp media (#save), links, contacts, and documents locally.'}
        </p>
      </section>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header & Storage Stats */}
      <section className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-black/[0.08] dark:border-white/[0.08] pb-4">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <FolderArchive className="h-4 w-4 text-[var(--md-primary)]" />
              <h2 className="font-display text-lg font-bold text-[var(--md-on-surface)]">
                Personal Vault / Save Anything
              </h2>
              <span className="rounded border border-[var(--md-primary)]/40 bg-[var(--md-primary-container)]/10 px-2 py-0.5 font-mono text-[11px] text-[var(--md-primary)]">
                Penyimpanan Lokal Perangkat · Tanpa Gemini Key
              </span>
            </div>
            <p className="text-xs text-[var(--md-on-surface-variant)]">
              {language === 'id'
                ? 'Reply pesan atau media di WhatsApp lalu ketik #save untuk mengarsipkan teks, foto, video, dokumen, audio, voice note, stiker, link, dan kontak secara lokal.'
                : 'Reply to any WhatsApp message or media with #save to archive text, images, videos, documents, audio, voice notes, stickers, links, and contacts locally.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowAddForm((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--md-primary-container)] px-3.5 py-2 text-xs font-semibold text-[var(--md-on-surface)] hover:brightness-110"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{showAddForm ? 'Tutup Form' : 'Simpan Manual'}</span>
            </button>
            <button
              type="button"
              disabled={mutating || (snapshot?.stats.totalItems ?? 0) === 0}
              onClick={() => void handleExportJson()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-xs font-medium text-[var(--md-on-surface)] hover:border-[var(--md-primary)]/60 disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5 text-[var(--md-primary)]" />
              <span>Export JSON</span>
            </button>
            <button
              type="button"
              disabled={loading || mutating}
              onClick={() => void loadData()}
              className="inline-flex items-center gap-1 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-2 text-xs text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]"
            >
              <RotateCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Muat Ulang</span>
            </button>
          </div>
        </div>

        {/* Storage Quota & Summary Bar */}
        <div className="grid gap-3 md:grid-cols-12 items-center rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-3.5 text-xs">
          <div className="md:col-span-5 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-medium text-[var(--md-on-surface)]">
                <HardDrive className="h-3.5 w-3.5 text-[var(--md-primary)]" />
                Kapasitas Media Vault Lokal
              </span>
              <span className="font-mono text-[11px] text-[var(--md-on-surface-variant)]">
                {formatBytes(totalBytes)} / {formatBytes(quotaBytes)} ({usagePercent}%)
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--md-surface-container-high)]">
              <div
                className="h-full bg-[var(--md-primary-container)] transition-all"
                style={{ width: `${Math.max(usagePercent, totalBytes > 0 ? 2 : 0)}%` }}
              />
            </div>
          </div>
          <div className="md:col-span-5 flex flex-wrap items-center gap-2 text-[11px] text-[var(--md-on-surface-variant)]">
            <span className="rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2 py-1 font-mono text-[var(--md-on-surface)]">
              Total: {snapshot?.stats.totalItems ?? 0} item
            </span>
            <span className="rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2 py-1 font-mono text-[#92400E] dark:text-[#FBBF24]">
              Favorit: {snapshot?.stats.favoritesCount ?? 0}
            </span>
            <span className="rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2 py-1 font-mono">
              Kategori: {snapshot?.categories.length ?? 0}
            </span>
          </div>
          <div className="md:col-span-2 flex justify-end">
            {(snapshot?.stats.totalItems ?? 0) > 0 && (
              <button
                type="button"
                disabled={mutating}
                onClick={() =>
                  setPendingConfirm({
                    kind: 'clearAll',
                    count: snapshot?.stats.totalItems ?? 0,
                  })
                }
                className="text-[11px] font-medium text-[#9F1239] dark:text-[#FB7185] hover:underline"
              >
                Kosongkan Vault
              </button>
            )}
          </div>
        </div>

        {(errorMsg || noticeMsg) && (
          <div
            className={`flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs ${
              errorMsg
                ? 'border-[#FB7185]/45 bg-[#FB7185]/10 text-[#9F1239] dark:text-[#FB7185]'
                : 'border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/10 text-[var(--md-primary)]'
            }`}
          >
            {errorMsg ? (
              <XCircle className="h-4 w-4 shrink-0" />
            ) : (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            )}
            <span className="break-words">{errorMsg || noticeMsg}</span>
          </div>
        )}

        {/* WhatsApp Save Usage Bar */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3.5 py-2.5 text-[11px] text-[var(--md-on-surface-variant)]">
          <span>Perintah WhatsApp:</span>
          <code className="rounded bg-[var(--md-surface-container)] px-1.5 py-0.5 font-mono text-[var(--md-primary)]">
            Reply pesan + #save
          </code>
          <code className="rounded bg-[var(--md-surface-container)] px-1.5 py-0.5 font-mono text-[var(--md-primary)]">
            #save #tag catatan penting
          </code>
          <code className="rounded bg-[var(--md-surface-container)] px-1.5 py-0.5 font-mono text-[var(--md-primary)]">
            #vault cari kata
          </code>
          <code className="rounded bg-[var(--md-surface-container)] px-1.5 py-0.5 font-mono text-[var(--md-primary)]">
            #vault fav
          </code>
        </div>
      </section>

      {/* Manual Save Form */}
      {showAddForm && (
        <section className="rounded-xl border border-[var(--md-primary)]/40 bg-[var(--md-surface-container)] p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-sm font-bold text-[var(--md-on-surface)]">
              Simpan Item Baru ke Personal Vault
            </h3>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <form onSubmit={(e) => void handleSaveManualItem(e)} className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs text-[var(--md-on-surface-variant)]">Judul (Opsional)</label>
              <input
                type="text"
                value={manualTitle}
                onChange={(e) => setManualTitle(e.target.value)}
                placeholder="Judul singkat item..."
                className="mt-1 w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-xs text-[var(--md-on-surface)]"
              />
            </div>
            <div>
              <label className="block text-xs text-[var(--md-on-surface-variant)]">Kategori</label>
              <input
                type="text"
                value={manualCategory}
                onChange={(e) => setManualCategory(e.target.value)}
                placeholder="Umum / Kerja / Referensi / Pribadi"
                className="mt-1 w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-xs text-[var(--md-on-surface)]"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs text-[var(--md-on-surface-variant)]">Isi Teks atau Tautan (URL)</label>
              <textarea
                rows={3}
                value={manualText}
                onChange={(e) => setManualText(e.target.value)}
                placeholder="Tempel catatan, alamat web, nomor rekening, atau keterangan file..."
                className="mt-1 w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-xs text-[var(--md-on-surface)]"
              />
            </div>
            <div>
              <label className="block text-xs text-[var(--md-on-surface-variant)]">Tag (pisahkan dengan koma)</label>
              <input
                type="text"
                value={manualTags}
                onChange={(e) => setManualTags(e.target.value)}
                placeholder="penting, invoice, referensi"
                className="mt-1 w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-xs text-[var(--md-on-surface)]"
              />
            </div>
            <div>
              <label className="block text-xs text-[var(--md-on-surface-variant)]">Catatan Pribadi (Opsional)</label>
              <input
                type="text"
                value={manualNote}
                onChange={(e) => setManualNote(e.target.value)}
                placeholder="Keterangan tambahan untuk pencarian..."
                className="mt-1 w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-xs text-[var(--md-on-surface)]"
              />
            </div>
            <div className="sm:col-span-2 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between rounded-lg border border-dashed border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-3">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-3 py-1.5 font-medium text-[var(--md-on-surface)] hover:border-[var(--md-primary)]/60">
                  <Upload className="h-3.5 w-3.5 text-[var(--md-primary)]" />
                  <span>{manualFile ? 'Ganti File' : 'Pilih Media / Dokumen (Maks 15 MB)'}</span>
                  <input
                    type="file"
                    className="hidden"
                    onChange={(e) => void handleFileSelected(e.target.files?.[0] ?? null)}
                  />
                </label>
                {manualFile && (
                  <span className="font-mono text-[11px] text-[var(--md-primary)]">
                    {manualFile.fileName} ({formatBytes(manualFile.sizeBytes)})
                  </span>
                )}
              </div>
              <label className="inline-flex items-center gap-2 text-xs text-[var(--md-on-surface)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={manualFavorite}
                  onChange={(e) => setManualFavorite(e.target.checked)}
                  className="accent-[var(--md-primary)]"
                />
                <span>Tandai sebagai Favorit</span>
              </label>
            </div>
            <div className="sm:col-span-2 flex justify-end gap-2">
              <button
                type="submit"
                disabled={mutating}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--md-primary-container)] px-4 py-2 text-xs font-semibold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-50"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Simpan ke Vault Lokal</span>
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Search & Filters */}
      <section className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-4 space-y-3">
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-12">
          <div className="relative lg:col-span-4">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-[var(--md-on-surface-variant)]" />
            <input
              type="text"
              value={searchQ}
              onChange={(e) => setSearchQ(e.target.value)}
              placeholder="Cari teks, catatan, link, nama file, pengirim..."
              className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] pl-8 pr-3 py-2 text-xs text-[var(--md-on-surface)]"
            />
          </div>
          <div className="lg:col-span-2">
            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value as PersonalVaultItemType | 'ALL')}
              className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-2 text-xs text-[var(--md-on-surface)]"
            >
              {ITEM_TYPE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
          <div className="lg:col-span-2">
            <select
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value)}
              className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-2 text-xs text-[var(--md-on-surface)]"
            >
              <option value="ALL">Semua Kategori</option>
              {(snapshot?.categories ?? []).map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>
          <div className="lg:col-span-2">
            <input
              type="text"
              value={filterTag}
              onChange={(e) => setFilterTag(e.target.value)}
              placeholder="Filter tag..."
              className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-2 text-xs text-[var(--md-on-surface)]"
            />
          </div>
          <div className="lg:col-span-2 flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setFavoriteOnly((v) => !v)}
              className={`inline-flex flex-1 items-center justify-center gap-1 rounded-lg border px-2.5 py-2 text-xs font-medium ${
                favoriteOnly
                  ? 'border-[#FBBF24]/60 bg-[#FBBF24]/15 text-[#92400E] dark:text-[#FBBF24]'
                  : 'border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] text-[var(--md-on-surface-variant)]'
              }`}
            >
              <Star className={`h-3.5 w-3.5 ${favoriteOnly ? 'fill-[#FBBF24]' : ''}`} />
              <span>Favorit</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          <input
            type="text"
            value={filterSender}
            onChange={(e) => setFilterSender(e.target.value)}
            placeholder="Filter pengirim / nomor..."
            className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-1.5 text-xs text-[var(--md-on-surface)]"
          />
          <div className="flex items-center gap-1.5 text-[11px] text-[var(--md-on-surface-variant)]">
            <span>Dari:</span>
            <input
              type="date"
              value={dateFromYmd}
              onChange={(e) => setDateFromYmd(e.target.value)}
              className="rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2 py-1 font-mono text-[11px] text-[var(--md-on-surface)]"
            />
            <span>s/d</span>
            <input
              type="date"
              value={dateToYmd}
              onChange={(e) => setDateToYmd(e.target.value)}
              className="rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2 py-1 font-mono text-[11px] text-[var(--md-on-surface)]"
            />
          </div>
          {(searchQ ||
            filterType !== 'ALL' ||
            filterCategory !== 'ALL' ||
            filterTag ||
            filterSender ||
            dateFromYmd ||
            dateToYmd ||
            favoriteOnly) && (
            <button
              type="button"
              onClick={resetFilters}
              className="text-[11px] text-[var(--md-primary)] hover:underline"
            >
              Reset Filter
            </button>
          )}
        </div>
      </section>

      {/* Vault Items List */}
      {loading ? (
        <div className="flex items-center gap-2 rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5 text-xs text-[var(--md-on-surface-variant)]">
          <Loader2 className="h-4 w-4 animate-spin text-[var(--md-primary)]" />
          <span>Memuat item Personal Vault...</span>
        </div>
      ) : (snapshot?.items ?? []).length === 0 ? (
        <section className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-8 text-center space-y-2">
          <FolderArchive className="mx-auto h-7 w-7 text-[var(--md-on-surface-variant)]" />
          <p className="text-sm font-semibold text-[var(--md-on-surface)]">
            Belum ada item tersimpan yang cocok
          </p>
          <p className="text-xs text-[var(--md-on-surface-variant)]">
            Reply pesan/media apa pun di WhatsApp lalu ketik{' '}
            <code className="font-mono text-[var(--md-primary)]">#save</code>, atau tekan tombol{' '}
            <strong>Simpan Manual</strong> di atas.
          </p>
        </section>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {snapshot!.items.map((item) => {
            const mediaUrl = item.media ? controlApiClient.getVaultItemFileUrl(item.id, false) : '';
            const downloadUrl = item.media
              ? controlApiClient.getVaultItemFileUrl(item.id, true)
              : '';
            const isEditing = editingItemId === item.id;

            return (
              <article
                key={item.id}
                className="flex flex-col justify-between gap-3 rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-4"
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {renderItemTypeIcon(item.itemType)}
                        <span className="rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--md-primary)]">
                          {item.itemType}
                        </span>
                        <span className="rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-1.5 py-0.5 text-[11px] text-[var(--md-on-surface-variant)]">
                          {item.category}
                        </span>
                        {item.tags.map((tag) => (
                          <button
                            key={tag}
                            type="button"
                            onClick={() => setFilterTag(tag)}
                            className="rounded bg-[var(--md-primary-container)]/15 px-1.5 py-0.5 font-mono text-[11px] text-[var(--md-primary)] hover:bg-[var(--md-primary-container)]/25"
                          >
                            #{tag}
                          </button>
                        ))}
                      </div>
                      <h4 className="font-display text-sm font-bold text-[var(--md-on-surface)] break-words">
                        {item.title}
                      </h4>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        disabled={mutating}
                        onClick={() => void handleToggleFavorite(item)}
                        aria-label="Toggle favorit"
                        className="p-1 text-[var(--md-on-surface-variant)] hover:text-[#92400E] dark:hover:text-[#FBBF24]"
                      >
                        <Star
                          className={`h-4 w-4 ${
                            item.favorite ? 'fill-[#FBBF24] text-[#92400E] dark:text-[#FBBF24]' : ''
                          }`}
                        />
                      </button>
                      <button
                        type="button"
                        disabled={mutating}
                        onClick={() => (isEditing ? setEditingItemId(null) : startEditItem(item))}
                        aria-label="Edit item"
                        className="p-1 text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={mutating}
                        onClick={() =>
                          setPendingConfirm({
                            kind: 'deleteItem',
                            id: item.id,
                            label: item.title,
                          })
                        }
                        aria-label="Hapus item"
                        className="p-1 text-[#9F1239] dark:text-[#FB7185] hover:text-[#881337] dark:hover:text-[#FB7185]/80"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {isEditing ? (
                    <div className="space-y-2 rounded-lg border border-[var(--md-primary)]/40 bg-[var(--md-surface-dim)] p-3 text-xs">
                      <input
                        type="text"
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        placeholder="Judul"
                        className="w-full rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-1.5 text-xs text-[var(--md-on-surface)]"
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          value={editCategory}
                          onChange={(e) => setEditCategory(e.target.value)}
                          placeholder="Kategori"
                          className="rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-1.5 text-xs text-[var(--md-on-surface)]"
                        />
                        <input
                          type="text"
                          value={editTags}
                          onChange={(e) => setEditTags(e.target.value)}
                          placeholder="Tag (koma)"
                          className="rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-1.5 text-xs text-[var(--md-on-surface)]"
                        />
                      </div>
                      <input
                        type="text"
                        value={editNote}
                        onChange={(e) => setEditNote(e.target.value)}
                        placeholder="Catatan pribadi..."
                        className="w-full rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-1.5 text-xs text-[var(--md-on-surface)]"
                      />
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingItemId(null)}
                          className="rounded border border-black/[0.08] dark:border-white/[0.08] px-2.5 py-1 text-[11px] text-[var(--md-on-surface-variant)]"
                        >
                          Batal
                        </button>
                        <button
                          type="button"
                          disabled={mutating}
                          onClick={() => void handleSaveEditItem(item.id)}
                          className="rounded bg-[var(--md-primary-container)] px-3 py-1 text-[11px] font-semibold text-[var(--md-on-surface)] hover:brightness-110"
                        >
                          Simpan
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      {item.textContent && (
                        <div className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-3 text-xs text-[var(--md-on-surface)] whitespace-pre-wrap break-words max-h-40 overflow-y-auto">
                          {item.textContent}
                        </div>
                      )}
                      {item.note && (
                        <p className="rounded bg-[var(--md-surface-dim)] px-2.5 py-1.5 text-[11px] text-[#92400E] dark:text-[#FBBF24]">
                          Catatan: {item.note}
                        </p>
                      )}
                    </>
                  )}

                  {item.links.length > 0 && (
                    <div className="space-y-1">
                      {item.links.map((url) => (
                        <div
                          key={url}
                          className="flex items-center justify-between gap-2 rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-1.5 text-[11px]"
                        >
                          <a
                            href={url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex min-w-0 items-center gap-1.5 text-[#38BDF8] hover:underline truncate"
                          >
                            <ExternalLink className="h-3 w-3 shrink-0" />
                            <span className="truncate">{url}</span>
                          </a>
                          <button
                            type="button"
                            onClick={() => void handleCopyText(url, 'Link')}
                            className="shrink-0 text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]"
                            aria-label="Salin URL"
                          >
                            <Copy className="h-3 w-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  {item.contactInfo && (
                    <div className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-2.5 text-xs space-y-1">
                      <p className="font-semibold text-[var(--md-primary)]">
                        Kontak: {item.contactInfo.displayName}
                      </p>
                      <p className="font-mono text-[11px] text-[var(--md-on-surface-variant)]">
                        {item.contactInfo.phoneNumbers.length > 0
                          ? item.contactInfo.phoneNumbers
                              .map((p) => formatPhoneWithSensor(p, sensorNomor))
                              .join(', ')
                          : 'Tidak ada nomor tercantum'}
                      </p>
                    </div>
                  )}

                  {item.media && (
                    <div className="space-y-2 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-2.5">
                      {(item.itemType === 'IMAGE' || item.itemType === 'STICKER') && (
                        <img
                          src={mediaUrl}
                          alt={item.media.fileName}
                          loading="lazy"
                          className="max-h-56 w-auto rounded object-contain mx-auto"
                        />
                      )}
                      {item.itemType === 'VIDEO' && (
                        <video
                          src={mediaUrl}
                          controls
                          preload="metadata"
                          className="max-h-56 w-full rounded"
                        />
                      )}
                      {(item.itemType === 'AUDIO' || item.itemType === 'VOICE_NOTE') && (
                        <audio src={mediaUrl} controls className="w-full" />
                      )}
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                        <div className="min-w-0">
                          <p className="truncate font-mono text-[var(--md-on-surface)]">{item.media.fileName}</p>
                          <p className="font-mono text-[11px] text-[var(--md-on-surface-variant)]">
                            {item.media.mimeType} · {formatBytes(item.media.sizeBytes)}
                          </p>
                        </div>
                        <a
                          href={downloadUrl}
                          download={item.media.fileName}
                          className="inline-flex items-center gap-1 rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-1 font-medium text-[var(--md-primary)] hover:border-[var(--md-primary)]/60"
                        >
                          <Download className="h-3 w-3" />
                          <span>Unduh Asli</span>
                        </a>
                      </div>
                    </div>
                  )}
                </div>

                <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-black/[0.08] dark:border-white/[0.08] pt-2.5 text-[11px] text-[var(--md-on-surface-variant)]">
                  <span>
                    Dari: <strong className="text-[var(--md-on-surface)]">{item.senderName}</strong>
                    {item.senderNumber
                      ? ` (${formatPhoneWithSensor(item.senderNumber, sensorNomor)})`
                      : ''}
                    {' · '}
                    {item.sourceChatType}
                  </span>
                  <span className="font-mono">
                    {formatIndonesianDateTimeWithZone(item.originalTimestampMs || item.savedAtMs, {
                      timeZone: 'Asia/Jakarta',
                    })}
                  </span>
                </footer>
              </article>
            );
          })}
        </div>
      )}

      <ConfirmActionModal
        open={Boolean(pendingConfirm)}
        title={
          pendingConfirm?.kind === 'clearAll'
            ? 'Kosongkan Seluruh Personal Vault?'
            : 'Hapus Item Personal Vault?'
        }
        description={
          pendingConfirm?.kind === 'clearAll'
            ? `Semua ${pendingConfirm.count} item dan file media lokal di Personal Vault akan dihapus permanen.`
            : pendingConfirm
            ? `Item "${pendingConfirm.label}" beserta file media lokalnya (jika ada) akan dihapus permanen.`
            : ''
        }
        confirmLabel="Ya, Hapus Permanen"
        cancelLabel="Batal"
        busy={mutating}
        onConfirm={() => void executeConfirmedDelete()}
        onCancel={() => setPendingConfirm(null)}
      />
    </div>
  );
};
