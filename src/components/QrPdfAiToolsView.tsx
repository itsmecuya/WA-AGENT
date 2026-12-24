import React, { useCallback, useEffect, useState } from 'react';
import type {
  AiAssistMode,
  AiProviderId,
  AiProviderPublicSettings,
  AiProviderTestResult,
  BotLanguage,
  GroupProtectionSettings,
  ImageHostingProviderId,
  ImageHostingPublicSettings,
  PdfGenerationRecord,
  QrGenerationRecord,
  StickerAudioAspectRatio,
  StickerAudioMode,
  StickerAudioQuality,
  StickerAudioRecord,
} from '../core/autoReadStoryTypes';
import { buildAuthenticatedMediaUrl } from '../core/apiBase';
import { controlApiClient } from '../core/controlApiClient';
import { areSameGroupIdentity, type GroupDirectoryEntry } from '../core/groupIdentity';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  FilePlus2,
  Film,
  Globe,
  KeyRound,
  QrCode,
  RotateCcw,
  Send,
  Share2,
  Shield,
  Sparkles,
  Trash2,
  Upload,
  Volume2,
  XCircle,
} from 'lucide-react';

interface QrPdfAiToolsViewProps {
  language: BotLanguage;
  isMock: boolean;
  initialTab?: ToolsTab;
}

export type ToolsTab = 'qr' | 'pdf' | 'sticker-audio' | 'group' | 'ai';

interface SelectedPdfImage {
  fileName: string;
  mimeType: string;
  dataBase64: string;
  previewUrl: string;
}

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const comma = result.indexOf(',');
      resolve(comma >= 0 ? result.slice(comma + 1) : result);
    };
    reader.onerror = () => reject(new Error('Gagal membaca file.'));
    reader.readAsDataURL(file);
  });
}

export const QrPdfAiToolsView: React.FC<QrPdfAiToolsViewProps> = ({
  language,
  isMock,
  initialTab,
}) => {
  const [tab, setTab] = useState<ToolsTab>(initialTab ?? 'qr');
  useEffect(() => {
    if (initialTab) setTab(initialTab);
  }, [initialTab]);
  const [qrRecords, setQrRecords] = useState<QrGenerationRecord[]>([]);
  const [pdfRecords, setPdfRecords] = useState<PdfGenerationRecord[]>([]);
  const [groupSettings, setGroupSettings] = useState<GroupProtectionSettings | null>(null);
  const [joinedGroups, setJoinedGroups] = useState<GroupDirectoryEntry[]>([]);

  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);

  // QR state
  const [qrMode, setQrMode] = useState<'TEXT' | 'MEDIA'>('TEXT');
  const [qrText, setQrText] = useState('https://github.com/itsmecuya/CUYARA-Core');
  const [qrWidth, setQrWidth] = useState(512);
  const [qrFg, setQrFg] = useState('#030303');
  const [qrBg, setQrBg] = useState('#FFFFFF');
  const [qrFormat, setQrFormat] = useState<'png' | 'jpeg'>('png');
  const [qrMediaFile, setQrMediaFile] = useState<{
    fileName: string;
    mimeType: string;
    mediaBase64: string;
    sizeBytes?: number;
  } | null>(null);
  const [latestQr, setLatestQr] = useState<QrGenerationRecord | null>(null);
  const [hostingSettings, setHostingSettings] = useState<ImageHostingPublicSettings | null>(null);
  const [hostingProvider, setHostingProvider] = useState<ImageHostingProviderId>('zass-cdn');
  const [hostingUploadUrl, setHostingUploadUrl] = useState('https://cdn.zass.in/upload');
  const [hostingFieldName, setHostingFieldName] = useState('file');
  const [hostingAuthHeader, setHostingAuthHeader] = useState('Authorization');
  const [hostingApiKey, setHostingApiKey] = useState('');
  const [hostingTimeoutMs, setHostingTimeoutMs] = useState(15000);
  const [hostingMaxRetries, setHostingMaxRetries] = useState(2);
  const [hostingDedupTtlMinutes, setHostingDedupTtlMinutes] = useState(1440);
  const [qrForceReupload, setQrForceReupload] = useState(false);
  const [showHostingConfig, setShowHostingConfig] = useState(false);

  // PDF state
  const [pdfSourceMode, setPdfSourceMode] = useState<'IMAGES' | 'DOCUMENT'>('IMAGES');
  const [pdfTitle, setPdfTitle] = useState('CUYARA Scan Document');
  const [pdfPageSize, setPdfPageSize] = useState<'A4' | 'LETTER'>('A4');
  const [pdfOrientation, setPdfOrientation] = useState<'PORTRAIT' | 'LANDSCAPE'>('PORTRAIT');
  const [pdfMargin, setPdfMargin] = useState(24);
  const [pdfImages, setPdfImages] = useState<SelectedPdfImage[]>([]);
  const [pdfDocumentFile, setPdfDocumentFile] = useState<{
    fileName: string;
    mimeType: string;
    dataBase64: string;
    sizeBytes: number;
  } | null>(null);

  // AI Provider Encrypted Settings + Assistant state
  const [aiSettings, setAiSettings] = useState<AiProviderPublicSettings | null>(null);
  const [aiProviderTab, setAiProviderTab] = useState<AiProviderId>('gemini');
  const [aiEnabled, setAiEnabled] = useState(false);
  const [aiSystemPrompt, setAiSystemPrompt] = useState('');
  const [aiModelInput, setAiModelInput] = useState('gemini-4-hydrogen');
  const [aiBaseUrlInput, setAiBaseUrlInput] = useState('');
  const [aiApiKeyInput, setAiApiKeyInput] = useState('');
  const [aiTestResult, setAiTestResult] = useState<AiProviderTestResult | null>(null);
  const [confirmDeleteKey, setConfirmDeleteKey] = useState(false);
  const [confirmResetAi, setConfirmResetAi] = useState(false);

  const [aiMode, setAiMode] = useState<AiAssistMode>('DRAFT_REPLY');
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiResponse, setAiResponse] = useState<{
    configured: boolean;
    provider?: AiProviderId;
    model: string;
    output: string;
  } | null>(null);

  // Sticker Audio Maker (MP4) state
  const [saRecords, setSaRecords] = useState<StickerAudioRecord[]>([]);
  const [latestSa, setLatestSa] = useState<StickerAudioRecord | null>(null);
  const [saTitle, setSaTitle] = useState('CUYARA Sticker Audio');
  const [saVisual, setSaVisual] = useState<{
    fileName: string;
    mimeType: string;
    base64: string;
    sizeBytes: number;
    isVideo: boolean;
  } | null>(null);
  const [saAudioSource, setSaAudioSource] = useState<'FILE' | 'URL' | 'KEEP'>('FILE');
  const [saAudioFile, setSaAudioFile] = useState<{
    fileName: string;
    mimeType: string;
    base64: string;
    sizeBytes: number;
  } | null>(null);
  const [saAudioUrl, setSaAudioUrl] = useState('');
  const [saAspectRatio, setSaAspectRatio] = useState<StickerAudioAspectRatio>('1:1');
  const [saQuality, setSaQuality] = useState<StickerAudioQuality>('STANDARD');
  const [saDurationSec, setSaDurationSec] = useState(15);
  const [saSendTarget, setSaSendTarget] = useState('');
  const [saProgressNote, setSaProgressNote] = useState<string | null>(null);

  const hydrateAi = useCallback((next: AiProviderPublicSettings, selectProvider?: AiProviderId) => {
    setAiSettings(next);
    const chosen = selectProvider ?? next.activeProvider;
    setAiProviderTab(chosen);
    setAiEnabled(next.enabled);
    setAiSystemPrompt(next.systemPrompt);
    const prov = next.providers[chosen];
    setAiModelInput(prov?.model ?? 'gemini-4-hydrogen');
    setAiBaseUrlInput(prov?.baseUrl ?? '');
  }, []);

  const hydrateHosting = useCallback((next: ImageHostingPublicSettings) => {
    setHostingSettings(next);
    setHostingProvider(next.providerId);
    setHostingUploadUrl(next.uploadUrl);
    setHostingFieldName(next.fieldName);
    setHostingAuthHeader(next.authHeaderName);
    setHostingTimeoutMs(next.timeoutMs);
    setHostingMaxRetries(next.maxRetries);
    setHostingDedupTtlMinutes(
      typeof next.dedupTtlMs === 'number' && Number.isFinite(next.dedupTtlMs)
        ? Math.max(0, Math.round(next.dedupTtlMs / 60_000))
        : 1440
    );
  }, []);

  const loadAll = useCallback(async () => {
    if (isMock) return;
    try {
      const [qrs, pdfs, grp, sas, ai, groups, hosting] = await Promise.all([
        controlApiClient.listQrRecords(),
        controlApiClient.listPdfRecords(),
        controlApiClient.getGroupSettings(),
        controlApiClient.listStickerAudioRecords().catch(() => []),
        controlApiClient.getAiSettings().catch(() => null),
        controlApiClient.listJoinedGroups().catch(() => []),
        controlApiClient.getQrHostingSettings().catch(() => null),
      ]);
      setQrRecords(qrs);
      setPdfRecords(pdfs);
      setGroupSettings(grp);
      setSaRecords(sas);
      setJoinedGroups(Array.isArray(groups) ? groups : []);
      if (qrs[0]) setLatestQr(qrs[0]);
      if (sas[0]) setLatestSa(sas[0]);
      if (ai) hydrateAi(ai);
      if (hosting) hydrateHosting(hosting);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memuat alat QR/PDF/Media.');
    }
  }, [isMock, hydrateAi, hydrateHosting]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleGenerateQr = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      if (qrMode === 'TEXT') {
        const rec = await controlApiClient.generateQrFromText({
          content: qrText,
          widthPx: qrWidth,
          fgColor: qrFg,
          bgColor: qrBg,
          format: qrFormat,
        });
        setLatestQr(rec);
        setQrRecords((prev) => [rec, ...prev]);
        setNoticeMsg('QR Code berhasil dibuat.');
      } else {
        if (!qrMediaFile) throw new Error('Pilih file gambar (JPG, PNG, WebP, GIF, BMP, AVIF) terlebih dahulu.');
        const res = await controlApiClient.generateQrForMedia({
          fileName: qrMediaFile.fileName,
          mimeType: qrMediaFile.mimeType,
          mediaBase64: qrMediaFile.mediaBase64,
          widthPx: qrWidth,
          fgColor: qrFg,
          bgColor: qrBg,
          format: qrFormat,
          forceReupload: qrForceReupload,
        });
        setLatestQr(res.record);
        setQrRecords((prev) => [res.record, ...prev]);
        setNoticeMsg(
          res.record.deduplicated
            ? `URL gambar tersedia dari cache (deduplicated) & QR siap: ${res.mediaUrl}`
            : `Gambar diunggah (${res.record.detectedFormat || 'IMAGE'}) & QR Code dibuat: ${res.mediaUrl}`
        );
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal membuat QR Code.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveHostingSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const updated = await controlApiClient.updateQrHostingSettings({
        provider: hostingProvider,
        uploadUrl: hostingUploadUrl.trim(),
        fieldName: hostingFieldName.trim(),
        authHeaderName: hostingAuthHeader.trim(),
        apiKey: hostingApiKey.trim() || undefined,
        timeoutMs: hostingTimeoutMs,
        maxRetries: hostingMaxRetries,
        dedupTtlMs: Math.max(0, Math.round(hostingDedupTtlMinutes)) * 60_000,
      });
      setHostingApiKey('');
      hydrateHosting(updated);
      setNoticeMsg('Konfigurasi provider image hosting tersimpan aman.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan konfigurasi image hosting.');
    } finally {
      setBusy(false);
    }
  };

  const handleCopyHostedUrl = async (urlToCopy: string) => {
    try {
      await navigator.clipboard.writeText(urlToCopy);
      setNoticeMsg('URL gambar hosting disalin ke clipboard.');
    } catch {
      setErrorMsg('Clipboard tidak tersedia pada browser ini.');
    }
  };

  const handleShareQrResult = async (record: QrGenerationRecord) => {
    const shareUrl = record.hostedUrl || record.targetUrl || record.contentPreview;
    const shareText = record.hostedUrl
      ? `CUYARA QR Image Hosting\nFile: ${record.originalFileName || record.fileName}\nURL: ${record.hostedUrl}`
      : `CUYARA QR Code: ${shareUrl}`;
    try {
      if (typeof navigator.share === 'function') {
        await navigator.share({
          title: record.originalFileName || record.fileName,
          text: shareText,
          url: /^https?:\/\//i.test(shareUrl) ? shareUrl : undefined,
        });
        setNoticeMsg('Hasil QR berhasil dibagikan.');
        return;
      }
      await navigator.clipboard.writeText(shareText);
      setNoticeMsg('Info hasil QR & URL disalin ke clipboard untuk dibagikan.');
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') return;
      setErrorMsg('Gagal membagikan hasil QR.');
    }
  };

  const handlePickPdfImages = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;
    const loaded: SelectedPdfImage[] = [];
    for (const file of files) {
      const b64 = await readFileAsBase64(file);
      loaded.push({
        fileName: file.name,
        mimeType: file.type || 'image/png',
        dataBase64: b64,
        previewUrl: URL.createObjectURL(file),
      });
    }
    setPdfImages((prev) => [...prev, ...loaded].slice(0, 30));
  };

  const movePdfImage = (index: number, delta: -1 | 1) => {
    setPdfImages((prev) => {
      const nextIndex = index + delta;
      if (nextIndex < 0 || nextIndex >= prev.length) return prev;
      const copy = [...prev];
      const [item] = copy.splice(index, 1);
      copy.splice(nextIndex, 0, item);
      return copy;
    });
  };

  const handleGeneratePdf = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      if (pdfSourceMode === 'DOCUMENT') {
        if (!pdfDocumentFile) {
          throw new Error('Pilih file dokumen (.docx, .xlsx, .xls, .txt, .csv, atau .md) terlebih dahulu.');
        }
        const record = await controlApiClient.generatePdfFromDocument({
          fileName: pdfDocumentFile.fileName,
          mimeType: pdfDocumentFile.mimeType,
          dataBase64: pdfDocumentFile.dataBase64,
          title: pdfTitle,
          pageSize: pdfPageSize,
          orientation: pdfOrientation,
          marginPt: pdfMargin,
        });
        setPdfRecords((prev) => [record, ...prev]);
        setNoticeMsg(`Dokumen dikonversi ke PDF: ${record.fileName} (${record.pageCount} halaman).`);
      } else {
        const record = await controlApiClient.generatePdfFromImages({
          title: pdfTitle,
          pageSize: pdfPageSize,
          orientation: pdfOrientation,
          marginPt: pdfMargin,
          images: pdfImages.map((img) => ({
            fileName: img.fileName,
            mimeType: img.mimeType,
            dataBase64: img.dataBase64,
          })),
        });
        setPdfRecords((prev) => [record, ...prev]);
        setNoticeMsg(`PDF dibuat: ${record.fileName} (${record.pageCount} halaman).`);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal membuat PDF.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!groupSettings) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const updated = await controlApiClient.updateGroupSettings(groupSettings);
      setGroupSettings(updated);
      setNoticeMsg('Pengaturan Group Protection tersimpan & sinkron dengan #antispam/#antilink/#welcome/#goodbye.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan pengaturan grup.');
    } finally {
      setBusy(false);
    }
  };

  const handleSwitchAiProviderTab = (provider: AiProviderId) => {
    setAiProviderTab(provider);
    setAiApiKeyInput('');
    setAiTestResult(null);
    setConfirmDeleteKey(false);
    setConfirmResetAi(false);
    if (aiSettings) {
      const prov = aiSettings.providers[provider];
      setAiModelInput(prov?.model ?? '');
      setAiBaseUrlInput(prov?.baseUrl ?? '');
    }
  };

  const handleSaveAiProvider = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const updated = await controlApiClient.updateAiSettings({
        activeProvider: aiProviderTab,
        enabled: aiEnabled,
        systemPrompt: aiSystemPrompt,
        provider: aiProviderTab,
        model: aiModelInput.trim() || undefined,
        baseUrl: aiProviderTab === 'custom' ? aiBaseUrlInput.trim() : undefined,
        apiKey: aiApiKeyInput.trim() || undefined,
      });
      setAiApiKeyInput('');
      hydrateAi(updated, aiProviderTab);
      setNoticeMsg(
        `Pengaturan AI Provider (${aiProviderTab}) tersimpan terenkripsi AES-256-GCM.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan pengaturan AI Provider.');
    } finally {
      setBusy(false);
    }
  };

  const handleTestAiProvider = async () => {
    setBusy(true);
    setErrorMsg(null);
    setAiTestResult(null);
    try {
      const res = await controlApiClient.testAiConnection(aiProviderTab);
      setAiTestResult(res);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menguji koneksi AI.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteAiKey = async () => {
    if (!confirmDeleteKey) {
      setConfirmDeleteKey(true);
      setConfirmResetAi(false);
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    try {
      const updated = await controlApiClient.deleteAiProviderKey(aiProviderTab);
      setAiApiKeyInput('');
      setAiTestResult(null);
      setConfirmDeleteKey(false);
      hydrateAi(updated, aiProviderTab);
      setNoticeMsg(`API key untuk provider ${aiProviderTab} dihapus.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menghapus API key.');
    } finally {
      setBusy(false);
    }
  };

  const handleResetAi = async () => {
    if (!confirmResetAi) {
      setConfirmResetAi(true);
      setConfirmDeleteKey(false);
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    try {
      const updated = await controlApiClient.resetAiSettings();
      setAiApiKeyInput('');
      setAiTestResult(null);
      setConfirmResetAi(false);
      hydrateAi(updated);
      setNoticeMsg('Seluruh pengaturan AI direset ke default.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mereset pengaturan AI.');
    } finally {
      setBusy(false);
    }
  };

  const handleRunAi = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await controlApiClient.runAiAssist({
        mode: aiMode,
        promptText: aiPrompt,
        language,
      });
      setAiResponse(res);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memproses AI Assistant.');
    } finally {
      setBusy(false);
    }
  };

  const handleComposeStickerAudio = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    setSaProgressNote('Memvalidasi file visual/audio & menggabungkan MP4 via FFmpeg...');
    try {
      if (!saVisual) {
        throw new Error('Pilih gambar, stiker WebP, atau video visual terlebih dahulu.');
      }
      const audioMode: StickerAudioMode = saAudioSource === 'KEEP' ? 'KEEP' : 'REPLACE';
      if (audioMode === 'REPLACE' && saAudioSource === 'FILE' && !saAudioFile) {
        throw new Error('Pilih file audio (MP3/OGG/WAV/M4A) atau beralih ke URL Audio.');
      }
      if (audioMode === 'REPLACE' && saAudioSource === 'URL' && !saAudioUrl.trim()) {
        throw new Error('Masukkan URL audio HTTP/HTTPS yang legal & dapat diunduh.');
      }

      const res = await controlApiClient.composeStickerAudio({
        visualBase64: saVisual.base64,
        visualMimeType: saVisual.mimeType,
        visualFileName: saVisual.fileName,
        audioBase64: saAudioSource === 'FILE' ? saAudioFile?.base64 : undefined,
        audioMimeType: saAudioSource === 'FILE' ? saAudioFile?.mimeType : undefined,
        audioFileName: saAudioSource === 'FILE' ? saAudioFile?.fileName : undefined,
        audioUrl: saAudioSource === 'URL' ? saAudioUrl.trim() : undefined,
        audioMode,
        aspectRatio: saAspectRatio,
        durationSeconds: saDurationSec,
        quality: saQuality,
        title: saTitle.trim() || 'CUYARA Sticker Audio',
        sendToJid: saSendTarget.trim() || undefined,
      });

      setLatestSa(res.record);
      setSaRecords((prev) => [res.record, ...prev]);
      setNoticeMsg(
        res.sentToWhatsApp && res.deliveryNote
          ? `MP4 dibuat (${res.record.durationSec}s · ${res.record.sizeLabel}) & ${res.deliveryNote}`
          : `Video MP4 Sticker Audio siap (${res.record.durationSec}s · ${res.record.videoCodec}+${res.record.audioCodec} · ${res.record.sizeLabel}).`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal membuat Sticker Audio MP4.');
    } finally {
      setSaProgressNote(null);
      setBusy(false);
    }
  };

  const handleSendStickerAudio = async (recordId: string) => {
    const target = saSendTarget.trim();
    if (!target) {
      setErrorMsg('Isi nomor WhatsApp atau JID tujuan terlebih dahulu.');
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const res = await controlApiClient.sendStickerAudioToWhatsApp(recordId, target);
      setNoticeMsg(res.note);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengirim MP4 ke WhatsApp.');
    } finally {
      setBusy(false);
    }
  };

  if (isMock) {
    return (
      <section className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-6">
        <h2 className="font-display text-lg font-bold text-[var(--md-on-surface)]">
          QR Maker, PDF Maker, Sticker Audio (MP4), Group Guard & AI
        </h2>
        <p className="mt-2 text-sm text-[var(--md-on-surface-variant)]">
          Generator QR/PDF nyata, Sticker Audio Maker MP4 (FFmpeg), dan Group Protection memerlukan backend Node.js aktif.
        </p>
      </section>
    );
  }

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-black/[0.08] dark:border-white/[0.08] pb-4">
          <div>
            <h2 className="font-display text-xl font-extrabold text-[var(--md-on-surface)]">
              QR Maker, PDF Maker, Sticker Audio (MP4), Group & AI
            </h2>
            <p className="mt-1 text-xs text-[var(--md-on-surface-variant)]">
              Gunakan `#qr`, `#qrmedia`, `#pdf`, `#sa`, `#antispam`, `#antilink`, `#welcome`, `#goodbye` langsung dari WhatsApp atau via panel ini.
            </p>
          </div>
          <div className="inline-flex flex-wrap rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-1">
            {[
              { id: 'qr' as const, label: 'QR Maker', icon: QrCode },
              { id: 'pdf' as const, label: 'PDF Maker', icon: FilePlus2 },
              { id: 'sticker-audio' as const, label: 'Sticker Audio (#sa)', icon: Film },
              { id: 'group' as const, label: 'Group Guard', icon: Shield },
              { id: 'ai' as const, label: 'AI Assistant', icon: Sparkles },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold ${
                    tab === item.id ? 'bg-[var(--md-primary-container)] text-[var(--md-on-surface)]' : 'text-[var(--md-on-surface-variant)]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {(errorMsg || noticeMsg) && (
          <div
            className={`mt-4 flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs ${
              errorMsg
                ? 'border-[#FB7185]/45 bg-[#FB7185]/10 text-[#9F1239] dark:text-[#FB7185]'
                : 'border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/10 text-[var(--md-primary)]'
            }`}
          >
            {errorMsg ? <XCircle className="h-4 w-4 shrink-0" /> : <CheckCircle2 className="h-4 w-4 shrink-0" />}
            <span>{errorMsg || noticeMsg}</span>
          </div>
        )}
      </section>

      {tab === 'qr' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <section className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5 lg:col-span-6">
            <div className="flex items-center justify-between pb-3 border-b border-black/[0.08] dark:border-white/[0.08]">
              <h3 className="font-display text-base font-bold text-[var(--md-on-surface)]">Generator QR Code</h3>
              <div className="inline-flex rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setQrMode('TEXT')}
                  className={`rounded px-2.5 py-1 ${qrMode === 'TEXT' ? 'bg-[var(--md-primary-container)] text-[var(--md-on-surface)]' : 'text-[var(--md-on-surface-variant)]'}`}
                >
                  Teks / URL / WA
                </button>
                <button
                  type="button"
                  onClick={() => setQrMode('MEDIA')}
                  className={`rounded px-2.5 py-1 ${qrMode === 'MEDIA' ? 'bg-[var(--md-primary-container)] text-[var(--md-on-surface)]' : 'text-[var(--md-on-surface-variant)]'}`}
                >
                  Media -&gt; QR URL
                </button>
              </div>
            </div>

            <form onSubmit={(e) => void handleGenerateQr(e)} className="mt-4 space-y-3">
              {qrMode === 'TEXT' ? (
                <textarea
                  rows={3}
                  required
                  value={qrText}
                  onChange={(e) => setQrText(e.target.value)}
                  placeholder="Teks, URL, atau nomor https://wa.me/628xxx"
                  className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-3 font-mono text-xs text-[var(--md-on-surface)]"
                />
              ) : (
                <div className="space-y-2">
                  <label className="flex cursor-pointer items-center justify-between rounded-lg border border-dashed border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-3 text-xs text-[var(--md-on-surface-variant)] hover:border-[var(--md-primary)]">
                    <span className="inline-flex items-center gap-2 min-w-0">
                      <Upload className="h-4 w-4 shrink-0 text-[var(--md-primary)]" />
                      <span className="truncate">
                        {qrMediaFile
                          ? `${qrMediaFile.fileName} (${qrMediaFile.sizeBytes ? `${(qrMediaFile.sizeBytes / 1024).toFixed(1)} KB` : 'siap'})`
                          : 'Pilih file gambar (JPG, PNG, WebP, GIF, BMP, AVIF — maks 15 MB)'}
                      </span>
                    </span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/gif,image/bmp,image/avif"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        setErrorMsg(null);
                        const maxBytes = hostingSettings?.maxFileSizeBytes ?? 15 * 1024 * 1024;
                        if (f.size > maxBytes) {
                          setErrorMsg(
                            `File terlalu besar (${(f.size / (1024 * 1024)).toFixed(2)} MB). Maksimal ${(maxBytes / (1024 * 1024)).toFixed(1)} MB.`
                          );
                          return;
                        }
                        const b64 = await readFileAsBase64(f);
                        setQrMediaFile({
                          fileName: f.name,
                          mimeType: f.type || 'application/octet-stream',
                          mediaBase64: b64,
                          sizeBytes: f.size,
                        });
                      }}
                      className="hidden"
                    />
                  </label>
                  <p className="text-[11px] text-[var(--md-on-surface-variant)]">
                    Tipe file diverifikasi melalui signature biner asli sebelum diunggah otomatis ke{' '}
                    <span className="font-mono text-[var(--md-primary)]">
                      {hostingSettings?.uploadUrl || 'https://cdn.zass.in/upload'}
                    </span>
                    .
                  </p>
                  <label className="flex items-center gap-2 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-xs text-[var(--md-on-surface)] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={qrForceReupload}
                      onChange={(e) => setQrForceReupload(e.target.checked)}
                      className="accent-[var(--md-primary)]"
                    />
                    <span>Paksa unggah ulang ke hosting (abaikan cache dedup)</span>
                  </label>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div>
                  <label className="block text-[11px] text-[var(--md-on-surface-variant)]">Lebar (px)</label>
                  <input
                    type="number"
                    min={160}
                    max={1024}
                    value={qrWidth}
                    onChange={(e) => setQrWidth(Number(e.target.value))}
                    className="mt-1 w-full rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2 py-1.5 font-mono text-xs text-[var(--md-on-surface)]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[var(--md-on-surface-variant)]">Warna QR</label>
                  <input
                    type="color"
                    value={qrFg}
                    onChange={(e) => setQrFg(e.target.value)}
                    className="mt-1 h-8 w-full rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-0.5"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[var(--md-on-surface-variant)]">Latar</label>
                  <input
                    type="color"
                    value={qrBg}
                    onChange={(e) => setQrBg(e.target.value)}
                    className="mt-1 h-8 w-full rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-0.5"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[var(--md-on-surface-variant)]">Format</label>
                  <select
                    value={qrFormat}
                    onChange={(e) => setQrFormat(e.target.value as 'png' | 'jpeg')}
                    className="mt-1 w-full rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2 py-1.5 font-mono text-xs text-[var(--md-on-surface)]"
                  >
                    <option value="png">PNG</option>
                    <option value="jpeg">JPEG</option>
                  </select>
                </div>
              </div>

              <button
                type="submit"
                disabled={busy}
                className="w-full rounded-lg bg-[var(--md-primary-container)] px-4 py-2 text-xs font-semibold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-50"
              >
                {busy
                  ? qrMode === 'MEDIA'
                    ? 'Memverifikasi & Mengunggah ke Hosting...'
                    : 'Membuat QR Code...'
                  : qrMode === 'MEDIA'
                    ? 'Upload Gambar & Generate QR URL'
                    : 'Generate QR Code'}
              </button>
            </form>

            <div className="mt-4 border-t border-black/[0.08] dark:border-white/[0.08] pt-3">
              <button
                type="button"
                onClick={() => setShowHostingConfig((v) => !v)}
                className="flex w-full items-center justify-between text-xs font-semibold text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]"
              >
                <span className="inline-flex items-center gap-1.5">
                  <Globe className="h-3.5 w-3.5 text-[var(--md-primary)]" />
                  <span>Konfigurasi Provider Image Hosting ({hostingProvider === 'zass-cdn' ? 'Zass CDN' : 'Custom'})</span>
                </span>
                <span className="font-mono text-[11px] text-[var(--md-primary)]">
                  {showHostingConfig ? 'Tutup' : 'Atur'}
                </span>
              </button>

              {showHostingConfig && (
                <form onSubmit={(e) => void handleSaveHostingSettings(e)} className="mt-3 space-y-2.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-3">
                  <div className="grid gap-2 sm:grid-cols-2">
                    <div>
                      <label className="block text-[11px] text-[var(--md-on-surface-variant)]">Provider</label>
                      <select
                        value={hostingProvider}
                        onChange={(e) => {
                          const p = e.target.value as ImageHostingProviderId;
                          setHostingProvider(p);
                          if (p === 'zass-cdn') {
                            setHostingUploadUrl('https://cdn.zass.in/upload');
                            setHostingFieldName('file');
                          }
                        }}
                        className="mt-1 w-full rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2 py-1.5 text-xs text-[var(--md-on-surface)]"
                      >
                        <option value="zass-cdn">Zass CDN (https://cdn.zass.in)</option>
                        <option value="custom">Custom HTTP Endpoint</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] text-[var(--md-on-surface-variant)]">Field Multipart</label>
                      <input
                        type="text"
                        value={hostingFieldName}
                        onChange={(e) => setHostingFieldName(e.target.value)}
                        className="mt-1 w-full rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2 py-1.5 font-mono text-xs text-[var(--md-on-surface)]"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] text-[var(--md-on-surface-variant)]">URL Endpoint Upload</label>
                    <input
                      type="url"
                      required
                      value={hostingUploadUrl}
                      onChange={(e) => setHostingUploadUrl(e.target.value)}
                      placeholder="https://cdn.zass.in/upload"
                      className="mt-1 w-full rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2 py-1.5 font-mono text-xs text-[var(--md-on-surface)]"
                    />
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <div>
                      <label className="block text-[11px] text-[var(--md-on-surface-variant)]">Header Auth (Opsional)</label>
                      <input
                        type="text"
                        value={hostingAuthHeader}
                        onChange={(e) => setHostingAuthHeader(e.target.value)}
                        placeholder="Authorization"
                        className="mt-1 w-full rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2 py-1.5 font-mono text-xs text-[var(--md-on-surface)]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-[var(--md-on-surface-variant)]">
                        API Key / Token {hostingSettings?.hasApiKey ? `(${hostingSettings.maskedApiKey})` : '(Opsional)'}
                      </label>
                      <input
                        type="password"
                        value={hostingApiKey}
                        onChange={(e) => setHostingApiKey(e.target.value)}
                        placeholder={hostingSettings?.hasApiKey ? 'Isi untuk ganti key' : 'Kosongkan jika publik'}
                        className="mt-1 w-full rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2 py-1.5 font-mono text-xs text-[var(--md-on-surface)]"
                      />
                    </div>
                  </div>
                  <div className="grid gap-2 sm:grid-cols-3">
                    <div>
                      <label className="block text-[11px] text-[var(--md-on-surface-variant)]">Timeout (ms)</label>
                      <input
                        type="number"
                        min={2000}
                        max={60000}
                        value={hostingTimeoutMs}
                        onChange={(e) => setHostingTimeoutMs(Number(e.target.value))}
                        className="mt-1 w-full rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2 py-1.5 font-mono text-xs text-[var(--md-on-surface)]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-[var(--md-on-surface-variant)]">Max Retry</label>
                      <input
                        type="number"
                        min={0}
                        max={5}
                        value={hostingMaxRetries}
                        onChange={(e) => setHostingMaxRetries(Number(e.target.value))}
                        className="mt-1 w-full rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2 py-1.5 font-mono text-xs text-[var(--md-on-surface)]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-[var(--md-on-surface-variant)]">TTL Cache Dedup (menit)</label>
                      <input
                        type="number"
                        min={0}
                        max={43200}
                        value={hostingDedupTtlMinutes}
                        onChange={(e) => setHostingDedupTtlMinutes(Number(e.target.value))}
                        title="0 menonaktifkan cache dedup; default 1440 menit (24 jam)"
                        className="mt-1 w-full rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2 py-1.5 font-mono text-xs text-[var(--md-on-surface)]"
                      />
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="submit"
                      disabled={busy}
                      className="rounded bg-[var(--md-primary-container)] px-3 py-1.5 text-xs font-semibold text-[var(--md-on-surface)] hover:brightness-110"
                    >
                      Simpan Hosting
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={async () => {
                        setBusy(true);
                        setErrorMsg(null);
                        try {
                          const res = await controlApiClient.clearQrHostingCache();
                          hydrateHosting(res.settings);
                          setNoticeMsg(`Cache dedup image hosting dibersihkan (${res.cleared} entri).`);
                        } catch (err) {
                          setErrorMsg(err instanceof Error ? err.message : 'Gagal membersihkan cache dedup.');
                        } finally {
                          setBusy(false);
                        }
                      }}
                      className="rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-3 py-1.5 text-xs text-[var(--md-on-surface-variant)] hover:border-[var(--md-primary)] hover:text-[var(--md-on-surface)]"
                    >
                      Bersihkan Cache ({hostingSettings?.cacheEntriesCount ?? 0})
                    </button>
                    {hostingSettings?.hasApiKey && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={async () => {
                          setBusy(true);
                          try {
                            const updated = await controlApiClient.deleteQrHostingKey();
                            hydrateHosting(updated);
                            setNoticeMsg('API key image hosting dihapus.');
                          } finally {
                            setBusy(false);
                          }
                        }}
                        className="rounded border border-[#FB7185]/45 px-3 py-1.5 text-xs text-[#9F1239] dark:text-[#FB7185] hover:bg-[#FB7185]/10"
                      >
                        Hapus API Key
                      </button>
                    )}
                  </div>
                </form>
              )}
            </div>
          </section>

          <section className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5 lg:col-span-6 space-y-4">
            <h3 className="font-display text-base font-bold text-[var(--md-on-surface)]">Preview & Riwayat QR</h3>
            {latestQr && (
              <div className="space-y-3 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-4">
                <div className="flex flex-wrap items-start gap-4">
                  <img
                    src={buildAuthenticatedMediaUrl(latestQr.downloadUrl)}
                    alt="Generated QR"
                    className="h-36 w-36 shrink-0 rounded bg-white p-1.5 object-contain"
                  />
                  <div className="min-w-0 flex-1 space-y-1.5 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[var(--md-primary)]">{latestQr.kind}</span>
                      {latestQr.uploadStatus && latestQr.uploadStatus !== 'NOT_APPLICABLE' && (
                        <span className="rounded bg-[var(--md-primary-container)]/15 px-1.5 py-0.5 font-mono text-[11px] text-[var(--md-primary)]">
                          {latestQr.uploadStatus}
                        </span>
                      )}
                      {latestQr.qrGenerationStatus && (
                        <span className="rounded bg-[var(--md-primary-container)]/15 px-1.5 py-0.5 font-mono text-[11px] text-[var(--md-primary)]">
                          QR: {latestQr.qrGenerationStatus}
                        </span>
                      )}
                    </div>
                    {latestQr.originalFileName && (
                      <p className="text-[var(--md-on-surface)]">
                        <span className="text-[var(--md-on-surface-variant)]">File Asli:</span>{' '}
                        <span className="font-mono">{latestQr.originalFileName}</span>
                      </p>
                    )}
                    {latestQr.detectedFormat && (
                      <p className="text-[var(--md-on-surface)]">
                        <span className="text-[var(--md-on-surface-variant)]">Format:</span>{' '}
                        <span className="font-mono">
                          {latestQr.detectedFormat} ({latestQr.detectedMimeType || '-'}) ·{' '}
                          {latestQr.mediaSizeLabel || latestQr.sizeLabel}
                        </span>
                      </p>
                    )}
                    {latestQr.hostingProvider && (
                      <p className="text-[var(--md-on-surface)]">
                        <span className="text-[var(--md-on-surface-variant)]">Hosting:</span>{' '}
                        <span className="font-mono text-[var(--md-primary)]">{latestQr.hostingProvider}</span>
                      </p>
                    )}
                    {latestQr.hostedUrl ? (
                      <p className="break-all text-[var(--md-primary)]">
                        <span className="text-[var(--md-on-surface-variant)]">URL:</span>{' '}
                        <a
                          href={latestQr.hostedUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 underline hover:text-[var(--md-on-primary-container)]"
                        >
                          <span>{latestQr.hostedUrl}</span>
                          <ExternalLink className="h-3 w-3 shrink-0" />
                        </a>
                      </p>
                    ) : (
                      <p className="break-all text-[var(--md-on-surface)]">{latestQr.contentPreview}</p>
                    )}
                    <p className="font-mono text-[11px] text-[var(--md-on-surface-variant)]">QR File: {latestQr.sizeLabel}</p>
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <a
                        href={buildAuthenticatedMediaUrl(latestQr.downloadUrl, { download: true })}
                        className="inline-flex items-center gap-1.5 rounded bg-[var(--md-primary-container)] px-3 py-1.5 text-xs font-semibold text-[var(--md-on-surface)] hover:brightness-110"
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>Download QR</span>
                      </a>
                      {(latestQr.hostedUrl || latestQr.targetUrl) && (
                        <button
                          type="button"
                          onClick={() => void handleCopyHostedUrl(latestQr.hostedUrl || latestQr.targetUrl || '')}
                          className="inline-flex items-center gap-1.5 rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-1.5 text-xs text-[var(--md-on-surface)] hover:border-[var(--md-primary)]"
                        >
                          <Copy className="h-3.5 w-3.5 text-[var(--md-primary)]" />
                          <span>Salin URL</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void handleShareQrResult(latestQr)}
                        className="inline-flex items-center gap-1.5 rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-1.5 text-xs text-[var(--md-on-surface)] hover:border-[var(--md-primary)]"
                      >
                        <Share2 className="h-3.5 w-3.5 text-[var(--md-primary)]" />
                        <span>Bagikan</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            <div className="max-h-48 overflow-y-auto divide-y divide-black/[0.08] dark:divide-white/[0.08] rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)]">
              {qrRecords.map((r) => (
                <div key={r.id} className="flex items-center justify-between gap-2 p-2.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setLatestQr(r)}
                    className="min-w-0 flex-1 text-left truncate text-[var(--md-on-surface)] hover:text-[var(--md-primary)]"
                  >
                    {r.originalFileName ? `${r.originalFileName} -> ${r.hostedUrl || r.contentPreview}` : r.contentPreview}
                  </button>
                  <a
                    href={buildAuthenticatedMediaUrl(r.downloadUrl, { download: true })}
                    className="font-mono text-[11px] text-[var(--md-primary)]"
                  >
                    {r.sizeLabel}
                  </a>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {tab === 'pdf' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <section className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5 lg:col-span-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-black/[0.08] dark:border-white/[0.08]">
              <h3 className="font-display text-base font-bold text-[var(--md-on-surface)]">
                PDF Maker (Gambar &amp; Dokumen Word/Excel)
              </h3>
              <div className="inline-flex rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setPdfSourceMode('IMAGES')}
                  className={`rounded px-2.5 py-1 ${
                    pdfSourceMode === 'IMAGES' ? 'bg-[var(--md-primary-container)] text-[var(--md-on-surface)]' : 'text-[var(--md-on-surface-variant)]'
                  }`}
                >
                  Multi-Gambar
                </button>
                <button
                  type="button"
                  onClick={() => setPdfSourceMode('DOCUMENT')}
                  className={`rounded px-2.5 py-1 ${
                    pdfSourceMode === 'DOCUMENT' ? 'bg-[var(--md-primary-container)] text-[var(--md-on-surface)]' : 'text-[var(--md-on-surface-variant)]'
                  }`}
                >
                  DOCX / XLSX / TXT
                </button>
              </div>
            </div>

            <p className="rounded-lg border border-[var(--md-primary)]/35 bg-[var(--md-primary-container)]/10 px-3 py-2 text-[11px] text-[var(--md-primary)]">
              Mendukung PNG/JPEG/WebP hingga 30 halaman serta dokumen <strong>.docx</strong>, <strong>.xlsx/.xls</strong>, dan <strong>.txt/.csv/.md</strong> langsung di Node.js (otomatis memakai LibreOffice <code className="font-mono">soffice</code> jika terpasang). Perintah WA: <code className="font-mono">#pdf</code> / <code className="font-mono">#topdf</code>.
            </p>

            <form onSubmit={(e) => void handleGeneratePdf(e)} className="space-y-3">
              <input
                type="text"
                value={pdfTitle}
                onChange={(e) => setPdfTitle(e.target.value)}
                placeholder="Nama Dokumen PDF"
                className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-xs text-[var(--md-on-surface)]"
              />
              <div className="grid grid-cols-3 gap-2">
                <select
                  value={pdfPageSize}
                  onChange={(e) => setPdfPageSize(e.target.value as 'A4' | 'LETTER')}
                  className="rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-2 text-xs text-[var(--md-on-surface)]"
                >
                  <option value="A4">A4</option>
                  <option value="LETTER">Letter</option>
                </select>
                <select
                  value={pdfOrientation}
                  onChange={(e) => setPdfOrientation(e.target.value as 'PORTRAIT' | 'LANDSCAPE')}
                  className="rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-2 text-xs text-[var(--md-on-surface)]"
                >
                  <option value="PORTRAIT">Portrait</option>
                  <option value="LANDSCAPE">Landscape</option>
                </select>
                <input
                  type="number"
                  min={0}
                  max={72}
                  value={pdfMargin}
                  onChange={(e) => setPdfMargin(Number(e.target.value))}
                  placeholder="Margin pt"
                  className="rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-2 font-mono text-xs text-[var(--md-on-surface)]"
                />
              </div>

              {pdfSourceMode === 'IMAGES' ? (
                <>
                  <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-4 text-xs text-[var(--md-on-surface-variant)] hover:border-[var(--md-primary)]">
                    <Upload className="h-4 w-4 text-[var(--md-primary)]" />
                    <span>Pilih 1 atau banyak gambar ({pdfImages.length} dipilih)</span>
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={(e) => void handlePickPdfImages(e)}
                      className="hidden"
                    />
                  </label>

                  {pdfImages.length > 0 && (
                    <div className="max-h-48 overflow-y-auto divide-y divide-black/[0.08] dark:divide-white/[0.08] rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)]">
                      {pdfImages.map((img, idx) => (
                        <div key={`${img.fileName}-${idx}`} className="flex items-center justify-between gap-2 p-2 text-xs">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="font-mono text-[11px] text-[var(--md-on-surface-variant)]">{idx + 1}.</span>
                            <img src={img.previewUrl} alt="" className="h-8 w-8 rounded object-cover" />
                            <span className="truncate text-[var(--md-on-surface)]">{img.fileName}</span>
                          </div>
                          <div className="flex items-center gap-1">
                            <button type="button" onClick={() => movePdfImage(idx, -1)} className="p-1 text-[var(--md-on-surface-variant)]">
                              <ArrowUp className="h-3.5 w-3.5" />
                            </button>
                            <button type="button" onClick={() => movePdfImage(idx, 1)} className="p-1 text-[var(--md-on-surface-variant)]">
                              <ArrowDown className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setPdfImages((prev) => prev.filter((_, i) => i !== idx))}
                              className="p-1 text-[#9F1239] dark:text-[#FB7185]"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              ) : (
                <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-4 text-xs text-[var(--md-on-surface-variant)] hover:border-[var(--md-primary)]">
                  <Upload className="h-4 w-4 text-[var(--md-primary)]" />
                  <span>
                    {pdfDocumentFile
                      ? `${pdfDocumentFile.fileName} (${(pdfDocumentFile.sizeBytes / 1024).toFixed(1)} KB)`
                      : 'Pilih file .docx, .xlsx, .xls, .txt, .csv, atau .md (maks 15 MB)'}
                  </span>
                  <input
                    type="file"
                    accept=".docx,.xlsx,.xls,.doc,.txt,.csv,.md,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,application/msword,text/plain,text/csv,text/markdown"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      if (f.size > 15 * 1024 * 1024) {
                        setErrorMsg('Ukuran dokumen melebihi batas 15 MB.');
                        return;
                      }
                      const ext = f.name.split('.').pop()?.toLowerCase() || '';
                      const inferredMime =
                        f.type ||
                        (ext === 'docx'
                          ? 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
                          : ext === 'xlsx'
                          ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
                          : ext === 'xls'
                          ? 'application/vnd.ms-excel'
                          : ext === 'csv'
                          ? 'text/csv'
                          : ext === 'md'
                          ? 'text/markdown'
                          : ext === 'txt'
                          ? 'text/plain'
                          : 'application/octet-stream');
                      const b64 = await readFileAsBase64(f);
                      setPdfDocumentFile({
                        fileName: f.name,
                        mimeType: inferredMime,
                        dataBase64: b64,
                        sizeBytes: f.size,
                      });
                    }}
                    className="hidden"
                  />
                </label>
              )}

              <button
                type="submit"
                disabled={
                  busy ||
                  (pdfSourceMode === 'IMAGES' ? pdfImages.length === 0 : !pdfDocumentFile)
                }
                className="w-full rounded-lg bg-[var(--md-primary-container)] px-4 py-2 text-xs font-semibold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-50"
              >
                {pdfSourceMode === 'DOCUMENT' ? 'Konversi Dokumen -> PDF' : 'Buat Dokumen PDF'}
              </button>
            </form>
          </section>

          <section className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5 lg:col-span-6">
            <h3 className="font-display text-base font-bold text-[var(--md-on-surface)]">
              File PDF Tersimpan ({pdfRecords.length})
            </h3>
            <div className="mt-3 divide-y divide-black/[0.08] dark:divide-white/[0.08] rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)]">
              {pdfRecords.length === 0 ? (
                <p className="p-4 text-xs text-[var(--md-on-surface-variant)]">Belum ada file PDF dibuat.</p>
              ) : (
                pdfRecords.map((pdf) => (
                  <div key={pdf.id} className="flex items-center justify-between gap-3 p-3 text-xs">
                    <div className="min-w-0">
                      <p className="font-semibold text-[var(--md-on-surface)] truncate">{pdf.fileName}</p>
                      <p className="font-mono text-[11px] text-[var(--md-on-surface-variant)] tabular-nums">
                        {pdf.pageCount} halaman · {pdf.pageSize} {pdf.orientation} · {pdf.sizeLabel}
                        {pdf.sourceFormat ? ` · ${pdf.sourceFormat}` : ''}
                      </p>
                    </div>
                    <a
                      href={buildAuthenticatedMediaUrl(pdf.downloadUrl, { download: true })}
                      className="inline-flex items-center gap-1 rounded bg-[var(--md-primary-container)] px-2.5 py-1.5 text-[11px] font-semibold text-[var(--md-on-surface)] hover:brightness-110"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>Unduh</span>
                    </a>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      )}

      {tab === 'sticker-audio' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-12 rounded-xl border border-[var(--md-primary)]/35 bg-[var(--md-primary-container)]/10 px-4 py-3 text-xs text-[var(--md-primary)]">
            <strong>Sticker Audio (#sa) Aktif:</strong>{' '}
            {language === 'id'
              ? 'Di WhatsApp: reply/kirim video bersuara, voice note, atau foto + URL audio dengan #sa untuk menghasilkan MP4 1:1 H.264+AAC. Tambahkan --webp untuk stiker WebP + voice note PTT terpisah, atau --audio / --mp3 untuk ekstrak suara saja.'
              : 'On WhatsApp: send or reply to a video, voice note, or image + audio URL with #sa to generate a 1:1 H.264+AAC MP4. Add --webp for WebP sticker + separate PTT voice note, or --audio / --mp3 to extract audio.'}
          </div>
          <section className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5 lg:col-span-6 space-y-4">
            <div className="flex items-center justify-between border-b border-black/[0.08] dark:border-white/[0.08] pb-3">
              <div className="flex items-center gap-2">
                <Volume2 className="h-4 w-4 text-[var(--md-primary)]" />
                <h3 className="font-display text-base font-bold text-[var(--md-on-surface)]">
                  Sticker Audio Maker -&gt; Video MP4 (1:1 H.264 + AAC)
                </h3>
              </div>
              <span className="rounded border border-[var(--md-primary)]/40 bg-[var(--md-primary-container)]/10 px-2 py-0.5 font-mono text-[11px] text-[var(--md-primary)]">
                AKTIF · video/mp4
              </span>
            </div>

            <p className="text-xs text-[var(--md-on-surface-variant)]">
              Gabungkan gambar, stiker WebP, atau video dengan audio/voice note/URL audio legal menjadi{' '}
              <strong>1 file MP4 ber-audio yang dapat diputar di WhatsApp</strong> (maks. 25 MB/file &amp; 60 detik).
            </p>

            <form onSubmit={(e) => void handleComposeStickerAudio(e)} className="space-y-3 text-xs">
              <div>
                <label className="block text-[var(--md-on-surface-variant)] mb-1">1. Media Visual (JPG, PNG, GIF, WebP, MP4, WebM)</label>
                <label className="flex cursor-pointer items-center justify-between rounded-lg border border-dashed border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-3 text-[var(--md-on-surface-variant)] hover:border-[var(--md-primary)]/60">
                  <span className="truncate">
                    {saVisual
                      ? `${saVisual.fileName} (${(saVisual.sizeBytes / 1024).toFixed(1)} KB)`
                      : 'Pilih gambar / stiker WebP / video…'}
                  </span>
                  <Upload className="h-4 w-4 text-[var(--md-primary)] shrink-0" />
                  <input
                    type="file"
                    accept="image/*,image/webp,video/*"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      if (f.size > 25 * 1024 * 1024) {
                        setErrorMsg('Ukuran file visual melebihi batas 25 MB.');
                        return;
                      }
                      const b64 = await readFileAsBase64(f);
                      const ext = f.name.split('.').pop()?.toLowerCase() || '';
                      const isVid = f.type.startsWith('video/') || /\.(mp4|mov|webm|gif)$/i.test(f.name);
                      const inferredVisualMime =
                        f.type ||
                        (ext === 'webp'
                          ? 'image/webp'
                          : ext === 'png'
                          ? 'image/png'
                          : ext === 'gif'
                          ? 'image/gif'
                          : isVid
                          ? 'video/mp4'
                          : 'image/jpeg');
                      setSaVisual({
                        fileName: f.name,
                        mimeType: inferredVisualMime,
                        base64: b64,
                        sizeBytes: f.size,
                        isVideo: isVid,
                      });
                      if (!isVid && saAudioSource === 'KEEP') {
                        setSaAudioSource('FILE');
                      }
                    }}
                    className="hidden"
                  />
                </label>
              </div>

              <div>
                <label className="block text-[var(--md-on-surface-variant)] mb-1">2. Sumber & Mode Audio</label>
                <div className="inline-flex flex-wrap rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-1 mb-2">
                  <button
                    type="button"
                    onClick={() => setSaAudioSource('FILE')}
                    className={`rounded px-2.5 py-1 text-xs font-semibold ${
                      saAudioSource === 'FILE' ? 'bg-[var(--md-primary-container)] text-[var(--md-on-surface)]' : 'text-[var(--md-on-surface-variant)]'
                    }`}
                  >
                    Upload Audio (Replace)
                  </button>
                  <button
                    type="button"
                    onClick={() => setSaAudioSource('URL')}
                    className={`rounded px-2.5 py-1 text-xs font-semibold ${
                      saAudioSource === 'URL' ? 'bg-[var(--md-primary-container)] text-[var(--md-on-surface)]' : 'text-[var(--md-on-surface-variant)]'
                    }`}
                  >
                    URL Audio Legal
                  </button>
                  <button
                    type="button"
                    onClick={() => setSaAudioSource('KEEP')}
                    className={`rounded px-2.5 py-1 text-xs font-semibold ${
                      saAudioSource === 'KEEP' ? 'bg-[var(--md-primary-container)] text-[var(--md-on-surface)]' : 'text-[var(--md-on-surface-variant)]'
                    }`}
                  >
                    Pertahankan Audio Video Asli
                  </button>
                </div>

                {saAudioSource === 'FILE' && (
                  <label className="flex cursor-pointer items-center justify-between rounded-lg border border-dashed border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-3 text-[var(--md-on-surface-variant)] hover:border-[var(--md-primary)]/60">
                    <span className="truncate">
                      {saAudioFile
                        ? `${saAudioFile.fileName} (${(saAudioFile.sizeBytes / 1024).toFixed(1)} KB)`
                        : 'Pilih MP3 / OGG / OPUS / WAV / M4A…'}
                    </span>
                    <Upload className="h-4 w-4 text-[var(--md-primary)] shrink-0" />
                    <input
                      type="file"
                      accept="audio/*,.mp3,.ogg,.opus,.wav,.m4a,.aac"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        if (f.size > 25 * 1024 * 1024) {
                          setErrorMsg('Ukuran file audio melebihi batas 25 MB.');
                          return;
                        }
                        const b64 = await readFileAsBase64(f);
                        const ext = f.name.split('.').pop()?.toLowerCase() || '';
                        const inferredAudioMime =
                          f.type ||
                          (ext === 'ogg' || ext === 'opus'
                            ? 'audio/ogg'
                            : ext === 'm4a'
                            ? 'audio/mp4'
                            : ext === 'wav'
                            ? 'audio/wav'
                            : ext === 'aac'
                            ? 'audio/aac'
                            : 'audio/mpeg');
                        setSaAudioFile({
                          fileName: f.name,
                          mimeType: inferredAudioMime,
                          base64: b64,
                          sizeBytes: f.size,
                        });
                      }}
                      className="hidden"
                    />
                  </label>
                )}

                {saAudioSource === 'URL' && (
                  <input
                    type="url"
                    value={saAudioUrl}
                    onChange={(e) => setSaAudioUrl(e.target.value)}
                    placeholder="https://domain-legal.example/audio.mp3"
                    className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 font-mono text-[var(--md-on-surface)]"
                  />
                )}

                {saAudioSource === 'KEEP' && (
                  <p className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-2.5 text-[11px] text-[var(--md-on-surface-variant)]">
                    Audio asli dari video visual akan dipertahankan dan di-encode ulang menjadi AAC dalam kontainer MP4.
                  </p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                <div>
                  <label className="block text-[var(--md-on-surface-variant)] mb-1">Rasio Aspek</label>
                  <select
                    value={saAspectRatio}
                    onChange={(e) => setSaAspectRatio(e.target.value as StickerAudioAspectRatio)}
                    className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-2 text-[var(--md-on-surface)]"
                  >
                    <option value="1:1">1:1 (Square)</option>
                    <option value="9:16">9:16 (Vertikal)</option>
                    <option value="16:9">16:9 (Landscape)</option>
                    <option value="ORIGINAL">Original</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[var(--md-on-surface-variant)] mb-1">Kualitas</label>
                  <select
                    value={saQuality}
                    onChange={(e) => setSaQuality(e.target.value as StickerAudioQuality)}
                    className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-2 text-[var(--md-on-surface)]"
                  >
                    <option value="COMPACT">Compact (512p)</option>
                    <option value="STANDARD">Standard (720p)</option>
                    <option value="HIGH">High (1080p)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[var(--md-on-surface-variant)] mb-1">Maks Durasi (1-60s)</label>
                  <input
                    type="number"
                    min={1}
                    max={60}
                    value={saDurationSec}
                    onChange={(e) => setSaDurationSec(Number(e.target.value) || 15)}
                    className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-2 font-mono text-[var(--md-on-surface)]"
                  />
                </div>
              </div>

              <div className="grid gap-2.5 sm:grid-cols-2">
                <input
                  type="text"
                  value={saTitle}
                  onChange={(e) => setSaTitle(e.target.value)}
                  placeholder="Judul / Caption video"
                  className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-[var(--md-on-surface)]"
                />
                <input
                  type="text"
                  value={saSendTarget}
                  onChange={(e) => setSaSendTarget(e.target.value)}
                  placeholder="Opsional: kirim ke 628xxx / JID"
                  className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 font-mono text-[var(--md-on-surface)]"
                />
              </div>

              {saProgressNote && (
                <div className="rounded-lg border border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/10 px-3 py-2 font-mono text-[11px] text-[var(--md-primary)]">
                  {saProgressNote}
                </div>
              )}

              <button
                type="submit"
                disabled={busy || !saVisual}
                className="w-full rounded-lg bg-[var(--md-primary-container)] px-4 py-2.5 font-semibold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-50"
              >
                Buat Video MP4 Sticker Audio
              </button>
            </form>
          </section>

          <section className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5 lg:col-span-6 space-y-4">
            <h3 className="font-display text-base font-bold text-[var(--md-on-surface)]">
              Preview Video MP4 & Riwayat ({saRecords.length})
            </h3>
            {latestSa && (
              <div className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-4 space-y-3">
                <video
                  key={latestSa.id}
                  controls
                  playsInline
                  src={buildAuthenticatedMediaUrl(latestSa.downloadUrl)}
                  className="max-h-64 w-full rounded border border-black/[0.08] dark:border-white/[0.08] bg-black"
                />
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="space-y-0.5">
                    <p className="font-semibold text-[var(--md-on-surface)]">{latestSa.title}</p>
                    <p className="font-mono text-[11px] text-[var(--md-on-surface-variant)] tabular-nums">
                      {latestSa.mimeType} · {latestSa.videoCodec}+{latestSa.audioCodec} · {latestSa.width}x
                      {latestSa.height} · {latestSa.durationSec}s · {latestSa.sizeLabel}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={busy || !saSendTarget.trim()}
                      onClick={() => void handleSendStickerAudio(latestSa.id)}
                      className="inline-flex items-center gap-1 rounded border border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/10 px-3 py-1.5 text-[11px] font-semibold text-[var(--md-primary)] disabled:opacity-45"
                    >
                      <Send className="h-3.5 w-3.5" />
                      <span>Kirim WA</span>
                    </button>
                    <a
                      href={buildAuthenticatedMediaUrl(latestSa.downloadUrl, { download: true })}
                      className="inline-flex items-center gap-1 rounded bg-[var(--md-primary-container)] px-3 py-1.5 text-[11px] font-semibold text-[var(--md-on-surface)] hover:brightness-110"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>Unduh MP4</span>
                    </a>
                  </div>
                </div>
              </div>
            )}

            <div className="max-h-56 overflow-y-auto divide-y divide-black/[0.08] dark:divide-white/[0.08] rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)]">
              {saRecords.length === 0 ? (
                <p className="p-4 text-xs text-[var(--md-on-surface-variant)]">Belum ada video MP4 Sticker Audio dibuat.</p>
              ) : (
                saRecords.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2 p-2.5 text-xs"
                  >
                    <button
                      type="button"
                      onClick={() => setLatestSa(item)}
                      className="min-w-0 text-left flex-1"
                    >
                      <p className="font-medium text-[var(--md-on-surface)] truncate">{item.title}</p>
                      <p className="font-mono text-[11px] text-[var(--md-on-surface-variant)] tabular-nums">
                        {item.durationSec}s · {item.aspectRatio} · {item.quality} · {item.sizeLabel}
                      </p>
                    </button>
                    <a
                      href={buildAuthenticatedMediaUrl(item.downloadUrl, { download: true })}
                      className="shrink-0 font-mono text-[11px] text-[var(--md-primary)]"
                    >
                      MP4
                    </a>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      )}

      {tab === 'group' && groupSettings && (
        <section className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-4 sm:p-6 max-w-3xl space-y-5">
          <div>
            <h3 className="font-display text-base sm:text-lg font-bold text-[var(--md-on-surface)]">
              Group Protection, Auto-Warn &amp; Jadwal Buka/Tutup Grup
            </h3>
            <p className="mt-1 text-xs text-[var(--md-on-surface-variant)]">
              Mendukung perintah cepat Owner di grup: <code className="font-mono text-[var(--md-primary)]">#bukagrup</code>, <code className="font-mono text-[var(--md-primary)]">#tutupgrup</code>, <code className="font-mono text-[var(--md-primary)]">#resetwarn</code>, <code className="font-mono text-[var(--md-primary)]">#antispam</code>, <code className="font-mono text-[var(--md-primary)]">#antilink</code>.
            </p>
            <div className="mt-3 rounded-lg border border-[var(--md-primary)]/35 bg-[var(--md-primary-container)]/10 px-3.5 py-2.5 text-xs text-[var(--md-on-surface)]">
              Ingin kelola 30 fitur lengkap (TagAll, HideTag, Poll, Pin, AntiToxic, Auto-Reply/React, Statistik Grup &amp; Local ChatBackup terenkripsi)? Buka{' '}
              <span className="font-semibold text-[var(--md-primary)]">Fitur &amp; Kontrol → Tab Grup &amp; Moderasi</span>.
            </div>
          </div>
          <form onSubmit={(e) => void handleSaveGroup(e)} className="space-y-4 text-xs">
            <div className="grid gap-2.5 sm:grid-cols-2">
              {(
                [
                  ['exemptGroupAdmins', 'Whitelist Admin Grup Otomatis'],
                  ['antiSpam', 'Anti-Spam Grup (#antispam)'],
                  ['antiFlood', 'Anti-Flood Protection'],
                  ['antiMediaSpam', 'Anti-Sticker / Media Spam'],
                  ['quietModeEnabled', 'Quiet Mode (Jam Hening Grup)'],
                  ['antiLink', 'Anti-Link Grup (#antilink)'],
                  ['antiVirtex', 'Anti-Virtex & Bug Unicode'],
                  ['antiBadWord', 'Filter Kata Kasar Grup'],
                  ['autoWarnEnabled', 'Auto-Warn Pelanggar Grup'],
                  ['autoKickOnMaxWarn', 'Auto-Kick Saat Batas Warn'],
                  ['welcomeEnabled', 'Welcome Member Baru (#welcome)'],
                  ['goodbyeEnabled', 'Goodbye Member Keluar (#goodbye)'],
                  ['groupScheduleEnabled', 'Jadwal Buka/Tutup Grup Otomatis'],
                ] as const
              ).map(([key, label]) => (
                <label
                  key={key}
                  className="flex items-center justify-between gap-3 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3.5 py-2.5 text-[var(--md-on-surface)]"
                >
                  <span>{label}</span>
                  <input
                    type="checkbox"
                    checked={Boolean(groupSettings[key])}
                    onChange={(e) =>
                      setGroupSettings((prev) => (prev ? { ...prev, [key]: e.target.checked } : prev))
                    }
                    className="accent-[var(--md-primary)]"
                  />
                </label>
              ))}
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <label className="flex items-center justify-between gap-2 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2">
                <span className="text-[var(--md-on-surface-variant)]">Maks pesan / 10 dtk</span>
                <input
                  type="number"
                  min={3}
                  max={30}
                  value={groupSettings.maxMessagesPer10s}
                  onChange={(e) =>
                    setGroupSettings((prev) =>
                      prev ? { ...prev, maxMessagesPer10s: Number(e.target.value) } : prev
                    )
                  }
                  className="w-16 rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2 py-1 text-right font-mono text-[var(--md-on-surface)]"
                />
              </label>
              <label className="flex items-center justify-between gap-2 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2">
                <span className="text-[var(--md-on-surface-variant)]">Maks media / 30 dtk</span>
                <input
                  type="number"
                  min={2}
                  max={20}
                  value={groupSettings.maxMediaPer30s ?? 4}
                  onChange={(e) =>
                    setGroupSettings((prev) =>
                      prev ? { ...prev, maxMediaPer30s: Number(e.target.value) || 4 } : prev
                    )
                  }
                  className="w-16 rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2 py-1 text-right font-mono text-[var(--md-on-surface)]"
                />
              </label>
              {groupSettings.quietModeEnabled && (
                <div className="flex items-center justify-between gap-1.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2">
                  <span className="text-[var(--md-on-surface-variant)] text-[11px]">Hening</span>
                  <div className="flex items-center gap-1">
                    <input
                      type="time"
                      value={groupSettings.quietStartTime ?? '23:00'}
                      onChange={(e) =>
                        setGroupSettings((prev) =>
                          prev ? { ...prev, quietStartTime: e.target.value } : prev
                        )
                      }
                      className="rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--md-on-surface)]"
                    />
                    <span className="text-zinc-500">–</span>
                    <input
                      type="time"
                      value={groupSettings.quietEndTime ?? '05:00'}
                      onChange={(e) =>
                        setGroupSettings((prev) =>
                          prev ? { ...prev, quietEndTime: e.target.value } : prev
                        )
                      }
                      className="rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--md-on-surface)]"
                    />
                  </div>
                </div>
              )}
              <label className="flex items-center justify-between gap-2 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2">
                <span className="text-[var(--md-on-surface-variant)]">Maks karakter virtex</span>
                <input
                  type="number"
                  min={500}
                  max={20000}
                  step={250}
                  value={groupSettings.maxMessageChars ?? 4000}
                  onChange={(e) =>
                    setGroupSettings((prev) =>
                      prev ? { ...prev, maxMessageChars: Number(e.target.value) } : prev
                    )
                  }
                  className="w-20 rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2 py-1 text-right font-mono text-[var(--md-on-surface)]"
                />
              </label>
              <label className="flex items-center justify-between gap-2 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2">
                <span className="text-[var(--md-on-surface-variant)]">Batas warn (auto-kick)</span>
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={groupSettings.maxWarnings ?? 3}
                  onChange={(e) =>
                    setGroupSettings((prev) =>
                      prev ? { ...prev, maxWarnings: Number(e.target.value) } : prev
                    )
                  }
                  className="w-16 rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2 py-1 text-right font-mono text-[var(--md-on-surface)]"
                />
              </label>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block space-y-1 text-[var(--md-on-surface-variant)]">
                <span>Daftar Kata Kasar (pisah koma)</span>
                <textarea
                  rows={2}
                  value={(groupSettings.badWords ?? []).join(', ')}
                  onChange={(e) =>
                    setGroupSettings((prev) =>
                      prev
                        ? {
                            ...prev,
                            badWords: e.target.value
                              .split(',')
                              .map((s) => s.trim())
                              .filter(Boolean),
                          }
                        : prev
                    )
                  }
                  placeholder="contoh: spammer, penipu, judol"
                  className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-2.5 text-[var(--md-on-surface)]"
                />
              </label>
              <label className="block space-y-1 text-[var(--md-on-surface-variant)]">
                <span>Domain / Link Terlarang (pisah koma)</span>
                <textarea
                  rows={2}
                  value={(groupSettings.blockedDomains ?? []).join(', ')}
                  onChange={(e) =>
                    setGroupSettings((prev) =>
                      prev
                        ? {
                            ...prev,
                            blockedDomains: e.target.value
                              .split(',')
                              .map((s) => s.trim())
                              .filter(Boolean),
                          }
                        : prev
                    )
                  }
                  placeholder="contoh: bit.ly, t.me, scam-site.com"
                  className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-2.5 text-[var(--md-on-surface)]"
                />
              </label>
            </div>

            {groupSettings.groupScheduleEnabled && (
              <div className="space-y-3 rounded-xl border border-[var(--md-primary)]/35 bg-[var(--md-surface-dim)] p-3.5">
                <p className="font-semibold text-[var(--md-primary)]">
                  Jadwal Buka / Tutup Grup Otomatis (Bot wajib admin grup)
                </p>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  <label className="space-y-1 text-[var(--md-on-surface-variant)]">
                    <span>Jam Buka Grup</span>
                    <input
                      type="time"
                      value={groupSettings.groupOpenTime ?? '07:00'}
                      onChange={(e) =>
                        setGroupSettings((prev) =>
                          prev ? { ...prev, groupOpenTime: e.target.value } : prev
                        )
                      }
                      className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-2 font-mono text-[var(--md-on-surface)]"
                    />
                  </label>
                  <label className="space-y-1 text-[var(--md-on-surface-variant)]">
                    <span>Jam Tutup Grup</span>
                    <input
                      type="time"
                      value={groupSettings.groupCloseTime ?? '22:00'}
                      onChange={(e) =>
                        setGroupSettings((prev) =>
                          prev ? { ...prev, groupCloseTime: e.target.value } : prev
                        )
                      }
                      className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-2 font-mono text-[var(--md-on-surface)]"
                    />
                  </label>
                  <label className="col-span-2 sm:col-span-1 space-y-1 text-[var(--md-on-surface-variant)]">
                    <span>Zona Waktu</span>
                    <select
                      value={groupSettings.groupScheduleTimezoneOffset ?? 420}
                      onChange={(e) =>
                        setGroupSettings((prev) =>
                          prev
                            ? { ...prev, groupScheduleTimezoneOffset: Number(e.target.value) }
                            : prev
                        )
                      }
                      className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-2 text-[var(--md-on-surface)]"
                    >
                      <option value={420}>WIB (UTC+7)</option>
                      <option value={480}>WITA (UTC+8)</option>
                      <option value={540}>WIT (UTC+9)</option>
                    </select>
                  </label>
                </div>
                <div className="space-y-1.5 text-[var(--md-on-surface-variant)]">
                  <span>ID / JID Grup Terjadwal (pisah koma / baris)</span>
                  {joinedGroups.length > 0 && (
                    <select
                      value=""
                      onChange={(e) => {
                        const chosen = e.target.value;
                        if (!chosen) return;
                        setGroupSettings((prev) => {
                          if (!prev) return prev;
                          const cur = prev.scheduledGroupJids ?? [];
                          if (cur.some((item) => areSameGroupIdentity(item, chosen))) {
                            return prev;
                          }
                          return { ...prev, scheduledGroupJids: [...cur, chosen] };
                        });
                      }}
                      className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-1.5 text-[11px] text-[var(--md-on-surface)]"
                    >
                      <option value="">-- Tambah cepat dari grup WhatsApp terhubung --</option>
                      {joinedGroups.map((g) => (
                        <option key={g.groupId} value={g.groupId}>
                          {g.subject} ({g.size} anggota · {g.groupId})
                        </option>
                      ))}
                    </select>
                  )}
                  <textarea
                    rows={2}
                    value={(groupSettings.scheduledGroupJids ?? []).join('\n')}
                    onChange={(e) =>
                      setGroupSettings((prev) =>
                        prev
                          ? {
                              ...prev,
                              scheduledGroupJids: e.target.value
                                .split(/[\n,]/)
                                .map((s) => s.trim())
                                .filter(Boolean),
                            }
                          : prev
                      )
                    }
                    placeholder="group:120363042123456789 atau 120363042123456789@g.us"
                    className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-2.5 font-mono text-[var(--md-on-surface)]"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-[var(--md-on-surface-variant)]">Template Welcome ({'{user}'}, {'{group}'})</label>
              <input
                type="text"
                value={groupSettings.welcomeTemplate}
                onChange={(e) =>
                  setGroupSettings((prev) =>
                    prev ? { ...prev, welcomeTemplate: e.target.value } : prev
                  )
                }
                className="mt-1 w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-[var(--md-on-surface)]"
              />
            </div>

            <div>
              <label className="block text-[var(--md-on-surface-variant)]">Template Goodbye ({'{user}'}, {'{group}'})</label>
              <input
                type="text"
                value={groupSettings.goodbyeTemplate}
                onChange={(e) =>
                  setGroupSettings((prev) =>
                    prev ? { ...prev, goodbyeTemplate: e.target.value } : prev
                  )
                }
                className="mt-1 w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-[var(--md-on-surface)]"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="submit"
                disabled={busy}
                className="min-h-[40px] rounded-lg bg-[var(--md-primary-container)] px-5 py-2 font-semibold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-50"
              >
                Simpan Pengaturan Grup
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  try {
                    const res = await controlApiClient.resetGroupWarning('');
                    setNoticeMsg(`Semua peringatan grup berhasil direset (${res.cleared} data).`);
                  } catch (err) {
                    setErrorMsg(
                      err instanceof Error ? err.message : 'Gagal mereset peringatan grup.'
                    );
                  }
                }}
                className="min-h-[40px] rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-4 py-2 font-medium text-[var(--md-on-surface-variant)] hover:border-[#FBBF24]/60 hover:text-[#92400E] dark:hover:text-[#FBBF24]"
              >
                Reset Semua Peringatan
              </button>
            </div>
          </form>
        </section>
      )}

      {tab === 'ai' && (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Encrypted AI Provider Settings */}
          <section className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5 lg:col-span-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-black/[0.08] dark:border-white/[0.08] pb-3">
              <div className="flex items-center gap-2">
                <KeyRound className="h-4 w-4 text-[var(--md-primary)]" />
                <h3 className="font-display text-base font-bold text-[var(--md-on-surface)]">
                  Pengaturan AI Global (Terenkripsi AES-256-GCM)
                </h3>
              </div>
              {(() => {
                const st =
                  aiProviderTab === 'gemini'
                    ? aiSettings?.geminiGlobalStatus?.status ?? aiSettings?.providers.gemini?.status
                    : aiSettings?.providers[aiProviderTab]?.status;
                if (!st) return null;
                const badgeMap: Record<string, { label: string; cls: string }> = {
                  ready: {
                    label: 'Siap',
                    cls: 'border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/10 text-[var(--md-primary)]',
                  },
                  missing_key: {
                    label: 'API Key belum tersedia',
                    cls: 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300',
                  },
                  invalid_key: {
                    label: 'API Key invalid',
                    cls: 'border-[#FB7185]/45 bg-[#FB7185]/10 text-[#9F1239] dark:text-[#FB7185]',
                  },
                  quota_exceeded: {
                    label: 'Kuota penuh',
                    cls: 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300',
                  },
                  unavailable: {
                    label: 'Layanan tidak tersedia',
                    cls: 'border-[#FB7185]/45 bg-[#FB7185]/10 text-[#9F1239] dark:text-[#FB7185]',
                  },
                  disabled: {
                    label: 'Dinonaktifkan',
                    cls: 'border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] text-[var(--md-on-surface-variant)]',
                  },
                };
                const badge = badgeMap[st] ?? badgeMap.missing_key;
                return (
                  <span className={`rounded border px-2 py-0.5 font-mono text-[11px] ${badge.cls}`}>
                    {badge.label}
                  </span>
                );
              })()}
            </div>

            <p className="text-[11px] leading-relaxed text-[var(--md-on-surface-variant)]">
              Satu <strong className="text-[var(--md-on-surface)]">Gemini API Key</strong> yang disimpan di sini
              berlaku global dan langsung dipakai oleh <code className="font-mono text-[var(--md-primary)]">#ai</code>,{' '}
              <strong className="text-[var(--md-on-surface)]">Smart Auto-Reply Gemini</strong>, dan{' '}
              <strong className="text-[var(--md-on-surface)]">AI Assistant</strong> tanpa perlu mengatur ulang per fitur atau menyetel environment variable manual.
            </p>

            {aiSettings?.lanRestricted && (
              <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-200">
                Mode Dashboard LAN aktif: pengelolaan, pengujian, tampilan potongan, dan penghapusan API Key hanya dapat dilakukan langsung dari perangkat host Owner.
              </div>
            )}

            <div className="flex flex-wrap gap-1.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-1 text-xs">
              {(['gemini', 'openai', 'openrouter', 'custom'] as const).map((prov) => {
                const isCfg = Boolean(aiSettings?.providers[prov]?.configured);
                return (
                  <button
                    key={prov}
                    type="button"
                    onClick={() => handleSwitchAiProviderTab(prov)}
                    className={`rounded-md px-3 py-1.5 font-mono font-semibold ${
                      aiProviderTab === prov ? 'bg-[var(--md-primary-container)] text-[var(--md-on-surface)]' : 'text-[var(--md-on-surface-variant)]'
                    }`}
                  >
                    {prov.toUpperCase()} {isCfg ? '✓' : ''}
                  </button>
                );
              })}
            </div>

            <form onSubmit={(e) => void handleSaveAiProvider(e)} className="space-y-3 text-xs">
              <label className="flex items-center justify-between rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-[var(--md-on-surface)]">
                <span>Aktifkan AI Provider ({aiProviderTab.toUpperCase()} sebagai provider utama)</span>
                <input
                  type="checkbox"
                  checked={aiEnabled}
                  onChange={(e) => setAiEnabled(e.target.checked)}
                  className="accent-[var(--md-primary)]"
                />
              </label>

              <div className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[var(--md-on-surface-variant)]">Status Key Tersimpan:</span>
                  <span className="font-mono font-semibold text-[var(--md-primary)]">
                    {aiSettings?.lanRestricted
                      ? aiSettings.providers[aiProviderTab]?.configured
                        ? 'Tersimpan (tersembunyi di LAN)'
                        : 'Belum diset'
                      : aiSettings?.providers[aiProviderTab]?.hasKey
                        ? aiSettings.providers[aiProviderTab].maskedKey
                        : aiProviderTab === 'gemini' && aiSettings?.usingEnvFallback
                          ? 'ENV:GEMINI_****'
                          : 'Belum ada key dienkripsi'}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--md-on-surface-variant)]">
                  <span>Sumber Konfigurasi:</span>
                  <span className="font-mono text-[var(--md-on-surface)]">
                    {(() => {
                      const src = aiSettings?.providers[aiProviderTab]?.source;
                      if (src === 'encrypted_store') {
                        return aiSettings?.keystoreBacked
                          ? 'Terenkripsi AES-256-GCM (Keystore)'
                          : 'Terenkripsi AES-256-GCM (Lokal)';
                      }
                      if (src === 'env') return 'Environment Server';
                      return 'Belum diset';
                    })()}
                  </span>
                </div>
                {aiSettings?.providers[aiProviderTab]?.lastError && (
                  <p className="pt-1 text-[11px] text-[#9F1239] dark:text-[#FB7185]">
                    {aiSettings.providers[aiProviderTab].lastError}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-[var(--md-on-surface-variant)] mb-1">
                  API Key Baru (opsional, disandikan sebelum disimpan & tidak pernah diekspos ke backup)
                </label>
                <input
                  type="password"
                  disabled={Boolean(aiSettings?.lanRestricted)}
                  value={aiApiKeyInput}
                  onChange={(e) => setAiApiKeyInput(e.target.value)}
                  placeholder={
                    aiSettings?.lanRestricted
                      ? 'Hanya tersedia di perangkat host Owner'
                      : `Masukkan API Key ${aiProviderTab.toUpperCase()}...`
                  }
                  className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 font-mono text-[var(--md-on-surface)] disabled:opacity-50"
                />
              </div>

              <div>
                <label className="block text-[var(--md-on-surface-variant)] mb-1">Model</label>
                <input
                  type="text"
                  value={aiModelInput}
                  onChange={(e) => setAiModelInput(e.target.value)}
                  placeholder="gemini-4-hydrogen / gpt-4o-mini / ..."
                  className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 font-mono text-[var(--md-on-surface)]"
                />
              </div>

              {aiProviderTab === 'custom' && (
                <div>
                  <label className="block text-[var(--md-on-surface-variant)] mb-1">
                    Custom Base URL (OpenAI-compatible HTTPS)
                  </label>
                  <input
                    type="url"
                    value={aiBaseUrlInput}
                    onChange={(e) => setAiBaseUrlInput(e.target.value)}
                    placeholder="https://api.example.com/v1"
                    className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 font-mono text-[var(--md-on-surface)]"
                  />
                </div>
              )}

              <div>
                <label className="block text-[var(--md-on-surface-variant)] mb-1">System Prompt Default</label>
                <textarea
                  rows={2}
                  value={aiSystemPrompt}
                  onChange={(e) => setAiSystemPrompt(e.target.value)}
                  className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-2.5 text-[var(--md-on-surface)]"
                />
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="submit"
                  disabled={busy || (Boolean(aiSettings?.lanRestricted) && aiApiKeyInput.trim().length > 0)}
                  className="flex-1 rounded-lg bg-[var(--md-primary-container)] px-4 py-2 font-semibold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-50"
                >
                  Simpan & Aktifkan Provider
                </button>
                <button
                  type="button"
                  disabled={busy || Boolean(aiSettings?.lanRestricted)}
                  onClick={() => void handleTestAiProvider()}
                  className="rounded-lg border border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/10 px-3 py-2 font-semibold text-[var(--md-primary)] disabled:opacity-40"
                >
                  Test Koneksi AI
                </button>
                <button
                  type="button"
                  disabled={busy || Boolean(aiSettings?.lanRestricted)}
                  onClick={() => void handleDeleteAiKey()}
                  className={`rounded-lg border px-3 py-2 disabled:opacity-40 ${
                    confirmDeleteKey
                      ? 'border-[#FB7185] bg-[#FB7185] font-semibold text-white'
                      : 'border-[#FB7185]/45 bg-[#FB7185]/10 text-[#9F1239] dark:text-[#FB7185]'
                  }`}
                >
                  {confirmDeleteKey ? 'Konfirmasi Hapus' : 'Hapus Key'}
                </button>
                <button
                  type="button"
                  disabled={busy || Boolean(aiSettings?.lanRestricted)}
                  onClick={() => void handleResetAi()}
                  title="Reset semua pengaturan AI"
                  className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-2 disabled:opacity-40 ${
                    confirmResetAi
                      ? 'border-amber-500 bg-amber-500/20 font-semibold text-amber-800 dark:text-amber-200'
                      : 'border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container-high)] text-[var(--md-on-surface-variant)]'
                  }`}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  {confirmResetAi && <span>Konfirmasi Reset</span>}
                </button>
              </div>
              {(confirmDeleteKey || confirmResetAi) && (
                <div className="flex items-center justify-between rounded-lg border border-amber-500/35 bg-amber-500/10 px-3 py-1.5 text-[11px] text-amber-800 dark:text-amber-200">
                  <span>
                    {confirmDeleteKey
                      ? `Klik "Konfirmasi Hapus" sekali lagi untuk menghapus API key ${aiProviderTab.toUpperCase()}.`
                      : 'Klik "Konfirmasi Reset" sekali lagi untuk menghapus semua API key dan mengembalikan pengaturan AI ke default.'}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmDeleteKey(false);
                      setConfirmResetAi(false);
                    }}
                    className="ml-2 underline text-[var(--md-on-surface)]"
                  >
                    Batal
                  </button>
                </div>
              )}
            </form>

            {aiTestResult && (
              <div
                className={`rounded-lg border px-3 py-2 text-xs ${
                  aiTestResult.ok
                    ? 'border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/10 text-[var(--md-primary)]'
                    : 'border-[#FB7185]/45 bg-[#FB7185]/10 text-[#9F1239] dark:text-[#FB7185]'
                }`}
              >
                <p className="font-mono font-semibold">
                  {aiTestResult.ok ? 'KONEKSI BERHASIL' : 'KONEKSI GAGAL'} · {aiTestResult.provider} (
                  {aiTestResult.model}) · {aiTestResult.latencyMs} ms
                </p>
                <p className="mt-1">{aiTestResult.message}</p>
              </div>
            )}
          </section>

          {/* AI Assistant Playground */}
          <section className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5 lg:col-span-6 space-y-4">
            <div className="flex items-center gap-2 border-b border-black/[0.08] dark:border-white/[0.08] pb-3">
              <Sparkles className="h-4 w-4 text-[var(--md-primary)]" />
              <h3 className="font-display text-base font-bold text-[var(--md-on-surface)]">
                AI Assistant Playground (`#ai` / Auto-Reply Helper)
              </h3>
            </div>
            <p className="text-xs text-[var(--md-on-surface-variant)]">
              Menggunakan provider AI aktif yang telah Anda konfigurasi (atau fallback server <code className="font-mono text-[var(--md-primary)]">GEMINI_API_KEY</code> bila tersedia). Semua fitur WA utama tetap berjalan normal tanpa AI.
            </p>
            <form onSubmit={(e) => void handleRunAi(e)} className="space-y-3 text-xs">
              <select
                value={aiMode}
                onChange={(e) => setAiMode(e.target.value as AiAssistMode)}
                className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-[var(--md-on-surface)]"
              >
                <option value="DRAFT_REPLY">Draft Balasan Chat</option>
                <option value="WHATSAPP_QA">Tanya Jawab WhatsApp (`#ai`)</option>
                <option value="SUMMARIZE">Ringkas Percakapan / Log</option>
                <option value="SUGGEST_WORKFLOW">Saran Aturan Automation Studio</option>
                <option value="TROUBLESHOOT">Troubleshoot Runtime (Konteks Tersanitasi)</option>
                <option value="DIAGNOSE">Diagnosa Kesehatan Sistem (Konteks Tersanitasi)</option>
                <option value="ACTIVITY_ANALYSIS">Analisis Aktivitas & Telemetri</option>
                <option value="PLUGIN_ASSIST">Bantuan Keamanan & Izin Plugin</option>
              </select>
              <textarea
                rows={4}
                required
                value={aiPrompt}
                onChange={(e) => setAiPrompt(e.target.value)}
                placeholder="Tulis konteks pesan, pertanyaan, atau kebutuhan otomasi..."
                className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-3 text-[var(--md-on-surface)]"
              />
              <button
                type="submit"
                disabled={busy}
                className="rounded-lg bg-[var(--md-primary-container)] px-4 py-2 font-semibold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-50"
              >
                Jalankan AI Assistant
              </button>
            </form>

            {aiResponse && (
              <div className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-3.5 text-xs space-y-1.5">
                <p className="font-mono text-[11px] text-[var(--md-on-surface-variant)]">
                  Status:{' '}
                  {aiResponse.configured
                    ? `Aktif (${aiResponse.provider ?? 'gemini'} · ${aiResponse.model})`
                    : 'Belum Dikonfigurasi / Nonaktif'}
                </p>
                <pre className="whitespace-pre-wrap font-sans text-[var(--md-on-surface)] leading-relaxed">
                  {aiResponse.output}
                </pre>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
};
