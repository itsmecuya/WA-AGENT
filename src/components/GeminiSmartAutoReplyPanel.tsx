import React, { useEffect, useState } from 'react';
import {
  Sparkles,
  Send,
  RotateCcw,
  Save,
  AlertCircle,
  CheckCircle2,
  MessageSquare,
  SlidersHorizontal,
  Loader2,
  KeyRound,
} from 'lucide-react';
import type {
  BotLanguage,
  GeminiReplyLanguage,
  GeminiReplyScope,
  GeminiReplyTone,
  GeminiSmartAutoReplySnapshot,
} from '../core/autoReadStoryTypes';
import { controlApiClient as controlApi } from '../core/controlApiClient';

interface GeminiSmartAutoReplyPanelProps {
  lang: BotLanguage;
  onOpenAiSettings?: () => void;
}

const TONE_OPTIONS: Array<{
  id: GeminiReplyTone;
  labelId: string;
  labelEn: string;
  descId: string;
  descEn: string;
  sampleId: string;
}> = [
  {
    id: 'RAMAH',
    labelId: 'Ramah & Hangat',
    labelEn: 'Warm & Friendly',
    descId: 'Sopan, empatik, dan menyenangkan',
    descEn: 'Polite, empathetic, and welcoming',
    sampleId: 'Halo kak! Terima kasih sudah menghubungi 😊 Ada yang bisa dibantu?',
  },
  {
    id: 'PROFESIONAL',
    labelId: 'Profesional',
    labelEn: 'Professional',
    descId: 'Formal, rapi, cocok untuk bisnis',
    descEn: 'Formal, polished, business-ready',
    sampleId: 'Selamat siang. Terima kasih atas pesan Anda. Mohon informasikan keperluannya.',
  },
  {
    id: 'SANTAI',
    labelId: 'Santai & Akrab',
    labelEn: 'Casual & Chill',
    descId: 'Natural seperti obrolan teman',
    descEn: 'Natural conversational vibe',
    sampleId: 'Siap, halo! Lagi sibuk bentar nih, nanti langsung dibales ya.',
  },
  {
    id: 'CS_TOKO',
    labelId: 'Admin / CS Toko',
    labelEn: 'Store Support',
    descId: 'Sigap, solutif, bantu order',
    descEn: 'Helpful store customer service',
    sampleId: 'Halo kak, stok masih tersedia. Boleh info mau pesan varian apa?',
  },
  {
    id: 'HUMORIS',
    labelId: 'Humoris Ringan',
    labelEn: 'Light & Playful',
    descId: 'Ceria dan santai tapi tetap sopan',
    descEn: 'Upbeat yet polite & helpful',
    sampleId: 'Halo! Bot penjaga HP lagi piket nih, bosnya sebentar lagi mampir 😄',
  },
  {
    id: 'SINGKAT',
    labelId: 'Singkat & Jelas',
    labelEn: 'Concise & Direct',
    descId: 'Padat, langsung ke inti pesan',
    descEn: 'Short and to the point',
    sampleId: 'Baik, pesan diterima. Akan segera ditindaklanjuti.',
  },
];

export const GeminiSmartAutoReplyPanel: React.FC<GeminiSmartAutoReplyPanelProps> = ({
  lang,
  onOpenAiSettings,
}) => {
  const [snapshot, setSnapshot] = useState<GeminiSmartAutoReplySnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Editable form state
  const [enabled, setEnabled] = useState(false);
  const [tone, setTone] = useState<GeminiReplyTone>('RAMAH');
  const [scope, setScope] = useState<GeminiReplyScope>('private');
  const [replyLang, setReplyLang] = useState<GeminiReplyLanguage>('auto');
  const [cooldownSec, setCooldownSec] = useState(12);
  const [maxSentences, setMaxSentences] = useState(3);
  const [includeSenderName, setIncludeSenderName] = useState(true);
  const [skipOwner, setSkipOwner] = useState(true);
  const [excludedNumbersText, setExcludedNumbersText] = useState('');
  const [customPersona, setCustomPersona] = useState('');
  const [businessContext, setBusinessContext] = useState('');

  // Live simulation box
  const [testSender, setTestSender] = useState('Budi');
  const [testMessage, setTestMessage] = useState('');
  const [testIsGroup, setTestIsGroup] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testError, setTestError] = useState<string | null>(null);
  const [previewTurns, setPreviewTurns] = useState<
    Array<{ role: 'user' | 'bot'; sender: string; text: string; tone?: GeminiReplyTone }>
  >([]);

  const syncForm = (data: GeminiSmartAutoReplySnapshot) => {
    setSnapshot(data);
    setEnabled(data.enabled);
    setTone(data.tone);
    setScope(data.scope);
    setReplyLang(data.language);
    setCooldownSec(data.cooldownSec);
    setMaxSentences(data.maxReplySentences);
    setIncludeSenderName(data.includeSenderName);
    setSkipOwner(data.skipOwner !== false);
    setExcludedNumbersText((data.excludedNumbers ?? []).join(', '));
    setCustomPersona(data.customPersona);
    setBusinessContext(data.businessContext);
  };

  useEffect(() => {
    let active = true;
    controlApi
      .getGeminiAutoReply()
      .then((data) => {
        if (active) syncForm(data);
      })
      .catch((err) => {
        if (active) {
          setFeedback({
            type: 'err',
            text: err instanceof Error ? err.message : 'Gagal memuat pengaturan Smart Auto-Reply AI.',
          });
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleToggleEnabled = async () => {
    const next = !enabled;
    setEnabled(next);
    setSaving(true);
    setFeedback(null);
    try {
      const updated = await controlApi.updateGeminiAutoReply({ enabled: next });
      syncForm(updated);
      setFeedback({
        type: 'ok',
        text: next
          ? lang === 'id'
            ? 'Smart Auto-Reply AI diaktifkan.'
            : 'Smart Auto-Reply AI enabled.'
          : lang === 'id'
            ? 'Smart Auto-Reply AI dinonaktifkan.'
            : 'Smart Auto-Reply AI disabled.',
      });
    } catch (err) {
      setEnabled(!next);
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal menyimpan status AI.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      const parsedExcluded = excludedNumbersText
        .split(/[\s,;]+/)
        .map((s) => s.trim())
        .filter(Boolean);
      const updated = await controlApi.updateGeminiAutoReply({
        enabled,
        tone,
        scope,
        language: replyLang,
        cooldownSec,
        maxReplySentences: maxSentences,
        includeSenderName,
        skipOwner,
        excludedNumbers: parsedExcluded,
        customPersona,
        businessContext,
      });
      syncForm(updated);
      setFeedback({
        type: 'ok',
        text:
          lang === 'id'
            ? 'Pengaturan kepribadian & konteks Smart Auto-Reply AI tersimpan.'
            : 'Smart Auto-Reply AI persona & context saved.',
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal menyimpan pengaturan.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleRunTest = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanMsg = testMessage.trim();
    if (!cleanMsg || testing) return;
    setTesting(true);
    setTestError(null);
    const sender = testSender.trim() || 'Pelanggan';
    try {
      const res = await controlApi.testGeminiAutoReply({
        messageText: cleanMsg,
        senderName: sender,
        isGroup: testIsGroup,
        tone,
        customPersona,
        businessContext,
        maxReplySentences: maxSentences,
        language: replyLang,
        includeSenderName,
      });
      setPreviewTurns((prev) => [
        ...prev.slice(-6),
        { role: 'user', sender, text: cleanMsg },
        { role: 'bot', sender: 'CUYARA AI', text: res.replyText, tone: res.tone },
      ]);
      setTestMessage('');
    } catch (err) {
      setTestError(
        err instanceof Error
          ? err.message
          : 'Gagal mendapatkan balasan dari Gemini API.'
      );
    } finally {
      setTesting(false);
    }
  };

  const handleClearContext = async () => {
    try {
      await controlApi.clearGeminiAutoReplyContext();
      setPreviewTurns([]);
      setTestError(null);
      setFeedback({
        type: 'ok',
        text: lang === 'id' ? 'Riwayat konteks percakapan AI direset.' : 'AI chat context cleared.',
      });
    } catch {
      // Non-fatal
    }
  };

  const activeToneMeta = TONE_OPTIONS.find((t) => t.id === tone) ?? TONE_OPTIONS[0];

  return (
    <div className="bg-[var(--md-surface-container)] border border-[var(--md-primary)]/25 rounded-2xl p-4 sm:p-5 space-y-5">
      {/* Header + Master Toggle */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[var(--md-secondary-container)] flex items-center justify-center shrink-0">
            <Sparkles className="w-5 h-5 text-[var(--md-primary)]" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm sm:text-base font-bold text-[var(--md-on-surface)]">
                Smart Auto-Reply AI (Gemini)
              </h3>
              <span
                className={`text-[11px] font-semibold px-2 py-0.5 rounded-md border ${
                  enabled
                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                    : 'bg-black/[0.05] dark:bg-zinc-800/80 text-[var(--md-on-surface-variant)] border-black/[0.08] dark:border-zinc-700'
                }`}
              >
                {enabled ? (lang === 'id' ? 'AKTIF' : 'ACTIVE') : (lang === 'id' ? 'NONAKTIF' : 'OFF')}
              </span>
            </div>
            <p className="text-xs text-zinc-400 mt-0.5 leading-relaxed">
              {lang === 'id'
                ? 'Balas pesan WhatsApp secara kontekstual dan natural menggunakan Gemini API dengan pilihan gaya bahasa / kepribadian bot.'
                : 'Reply to incoming WhatsApp messages contextually using Gemini API with customizable tone & persona.'}
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={loading || saving}
          onClick={() => void handleToggleEnabled()}
          aria-pressed={enabled}
          className={`self-start sm:self-center inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer border shrink-0 ${
            enabled
              ? 'bg-[var(--md-primary-container)] text-[var(--md-on-surface)] border-[var(--md-primary)] hover:brightness-110'
              : 'bg-[var(--md-surface-container-high)] text-[var(--md-on-surface)] border-black/[0.08] dark:border-white/[0.08] hover:border-[var(--md-primary)]/60'
          } disabled:opacity-50`}
        >
          <span
            className={`w-2 h-2 rounded-full ${enabled ? 'bg-[#F8FAFC] animate-pulse' : 'bg-zinc-500'}`}
          />
          {enabled
            ? lang === 'id'
              ? 'Matikan AI Reply'
              : 'Disable AI Reply'
            : lang === 'id'
              ? 'Aktifkan AI Reply'
              : 'Enable AI Reply'}
        </button>
      </div>

      {/* Feedback banner */}
      {feedback && (
        <div
          className={`flex items-center gap-2 text-xs px-3 py-2 rounded-xl border ${
            feedback.type === 'ok'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
              : 'bg-rose-500/10 border-rose-500/30 text-rose-700 dark:text-rose-300'
          }`}
        >
          {feedback.type === 'ok' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {snapshot && (
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-[11px] px-3 py-2 rounded-xl bg-[var(--md-surface-dim)] border border-zinc-800">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[var(--md-on-surface-variant)]">
            <span
              className={`px-2 py-0.5 rounded border text-[11px] font-semibold ${
                snapshot.apiConfigured && snapshot.apiStatus !== 'invalid_key'
                  ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                  : 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300'
              }`}
            >
              {snapshot.apiStatus === 'invalid_key'
                ? 'API Key Invalid'
                : snapshot.apiStatus === 'quota_exceeded'
                  ? 'Kuota Penuh'
                  : snapshot.apiStatus === 'unavailable'
                    ? 'Layanan Sibuk'
                    : snapshot.apiStatus === 'disabled'
                      ? 'AI Global Nonaktif'
                      : snapshot.apiConfigured
                        ? 'Gemini Global Siap'
                        : 'API Key Belum Diset'}
            </span>
            <span>Model: {snapshot.model}</span>
            <span>
              Sumber:{' '}
              {snapshot.keySource === 'encrypted_store'
                ? 'Pengaturan AI (Terenkripsi)'
                : snapshot.keySource === 'env'
                  ? 'Environment Server'
                  : 'Belum diset'}
            </span>
            {snapshot.maskedKey && <span>Key: {snapshot.maskedKey}</span>}
            {typeof snapshot.lastLatencyMs === 'number' && (
              <span>Latency: {snapshot.lastLatencyMs} ms</span>
            )}
            {snapshot.lastStage && snapshot.lastStage !== 'idle' && (
              <span>Stage: {snapshot.lastStage}</span>
            )}
          </div>
          {onOpenAiSettings && (
            <button
              type="button"
              onClick={onOpenAiSettings}
              className="self-start sm:self-center inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[var(--md-primary)]/45 bg-[var(--md-primary)]/10 text-[var(--md-primary)] hover:bg-[var(--md-primary)]/20 font-semibold cursor-pointer shrink-0"
            >
              <KeyRound className="w-3 h-3" />
              {lang === 'id' ? 'Atur Gemini API Key' : 'Configure Gemini Key'}
            </button>
          )}
        </div>
      )}

      {snapshot && (!snapshot.apiConfigured || snapshot.lastError) && (
        <div
          className={`flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2 text-xs px-3 py-2.5 rounded-xl border ${
            snapshot.apiStatus === 'invalid_key' || snapshot.lastStage === 'failed'
              ? 'bg-rose-500/10 border-rose-500/30 text-rose-800 dark:text-rose-200'
              : 'bg-amber-500/10 border-amber-500/30 text-amber-800 dark:text-amber-200'
          }`}
        >
          <div className="flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              {snapshot.lastError
                ? snapshot.lastError
                : lang === 'id'
                  ? 'Gemini API Key belum dikonfigurasi. Masukkan satu kali di Pengaturan AI WA AGENT (QR/PDF/AI Tools > AI Assistant) agar seluruh fitur AI termasuk Smart Auto-Reply aktif otomatis.'
                  : 'Gemini API key is not configured yet. Add it once in WA AGENT AI Settings (QR/PDF/AI Tools > AI Assistant) to enable all AI features automatically.'}
            </span>
          </div>
        </div>
      )}

      {/* Tone / Personality Selector */}
      <form onSubmit={(e) => void handleSaveSettings(e)} className="space-y-4">
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-xs font-semibold text-[var(--md-on-surface)] flex items-center gap-1.5">
              <SlidersHorizontal className="w-3.5 h-3.5 text-[var(--md-primary)]" />
              {lang === 'id' ? 'Tone / Kepribadian Balasan Bot' : 'Bot Reply Tone / Personality'}
            </label>
            {snapshot && snapshot.replyCount > 0 && (
              <span className="text-[11px] text-zinc-400">
                {snapshot.replyCount} {lang === 'id' ? 'balasan terkirim' : 'replies sent'}
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {TONE_OPTIONS.map((opt) => {
              const selected = tone === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setTone(opt.id)}
                  className={`text-left p-3 rounded-xl border transition-all cursor-pointer ${
                    selected
                      ? 'bg-[var(--md-primary-container)]/15 border-[var(--md-primary)] text-[var(--md-on-surface)] shadow-[0_0_16px_rgba(147,51,234,0.18)]'
                      : 'bg-[var(--md-surface-dim)] border-zinc-800 text-[var(--md-on-surface-variant)] hover:border-zinc-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold">
                      {lang === 'id' ? opt.labelId : opt.labelEn}
                    </span>
                    {selected && (
                      <span className="text-[11px] font-semibold text-[var(--md-primary)]">
                        {lang === 'id' ? 'Dipilih' : 'Active'}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-zinc-400 mt-0.5">
                    {lang === 'id' ? opt.descId : opt.descEn}
                  </p>
                </button>
              );
            })}
          </div>
          <p className="text-[11px] text-zinc-500 italic px-1">
            {lang === 'id' ? 'Contoh gaya:' : 'Style example:'} “{activeToneMeta.sampleId}”
          </p>
        </div>

        {/* Scope, Language, Cooldown, Length */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <label className="space-y-1">
            <span className="text-[11px] font-medium text-zinc-400">
              {lang === 'id' ? 'Cakupan Chat' : 'Chat Scope'}
            </span>
            <select
              value={scope}
              onChange={(e) => setScope(e.target.value as GeminiReplyScope)}
              className="w-full bg-[var(--md-surface-dim)] border border-zinc-800 rounded-xl px-3 py-2 text-xs text-[var(--md-on-surface)] focus:outline-none focus:border-[var(--md-primary)]"
            >
              <option value="private">{lang === 'id' ? 'Chat Pribadi' : 'Private Only'}</option>
              <option value="all">{lang === 'id' ? 'Semua Chat' : 'All Chats'}</option>
              <option value="group">{lang === 'id' ? 'Grup Saja' : 'Groups Only'}</option>
            </select>
          </label>

          <label className="space-y-1">
            <span className="text-[11px] font-medium text-zinc-400">
              {lang === 'id' ? 'Bahasa Balasan' : 'Reply Language'}
            </span>
            <select
              value={replyLang}
              onChange={(e) => setReplyLang(e.target.value as GeminiReplyLanguage)}
              className="w-full bg-[var(--md-surface-dim)] border border-zinc-800 rounded-xl px-3 py-2 text-xs text-[var(--md-on-surface)] focus:outline-none focus:border-[var(--md-primary)]"
            >
              <option value="auto">{lang === 'id' ? 'Otomatis' : 'Auto Detect'}</option>
              <option value="id">Indonesia</option>
              <option value="en">English</option>
            </select>
          </label>

          <label className="space-y-1">
            <span className="text-[11px] font-medium text-zinc-400">
              {lang === 'id' ? 'Cooldown (detik)' : 'Cooldown (sec)'}
            </span>
            <input
              type="number"
              min={0}
              max={3600}
              value={cooldownSec}
              onChange={(e) => setCooldownSec(Math.max(0, Number(e.target.value) || 0))}
              className="w-full bg-[var(--md-surface-dim)] border border-zinc-800 rounded-xl px-3 py-2 text-xs text-[var(--md-on-surface)] focus:outline-none focus:border-[var(--md-primary)]"
            />
          </label>

          <label className="space-y-1">
            <span className="text-[11px] font-medium text-zinc-400">
              {lang === 'id' ? 'Maks. Kalimat' : 'Max Sentences'}
            </span>
            <input
              type="number"
              min={1}
              max={6}
              value={maxSentences}
              onChange={(e) =>
                setMaxSentences(Math.max(1, Math.min(6, Number(e.target.value) || 3)))
              }
              className="w-full bg-[var(--md-surface-dim)] border border-zinc-800 rounded-xl px-3 py-2 text-xs text-[var(--md-on-surface)] focus:outline-none focus:border-[var(--md-primary)]"
            />
          </label>
        </div>

        {/* Custom Persona & Business Context */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          <label className="space-y-1">
            <span className="text-[11px] font-medium text-zinc-400">
              {lang === 'id'
                ? 'Instruksi Kepribadian Khusus (Opsional)'
                : 'Custom Persona Instructions (Optional)'}
            </span>
            <textarea
              rows={2}
              maxLength={600}
              value={customPersona}
              onChange={(e) => setCustomPersona(e.target.value)}
              placeholder={
                lang === 'id'
                  ? 'Contoh: Panggil pengguna dengan "Kak", gunakan sapaan khas toko kami, hindari istilah teknis.'
                  : 'Example: Always greet politely and keep answers easy to understand.'
              }
              className="w-full bg-[var(--md-surface-dim)] border border-zinc-800 rounded-xl px-3 py-2 text-xs text-[var(--md-on-surface)] placeholder:text-zinc-600 focus:outline-none focus:border-[var(--md-primary)] resize-y"
            />
          </label>

          <label className="space-y-1">
            <span className="text-[11px] font-medium text-zinc-400">
              {lang === 'id'
                ? 'Konteks Bisnis / Info Acuan Bot (Opsional)'
                : 'Business / Knowledge Context (Optional)'}
            </span>
            <textarea
              rows={2}
              maxLength={1200}
              value={businessContext}
              onChange={(e) => setBusinessContext(e.target.value)}
              placeholder={
                lang === 'id'
                  ? 'Contoh: Jam buka 08:00–21:00 WIB. Pengiriman via JNE/GoSend. Promo minggu ini gratis ongkir min. Rp100rb.'
                  : 'Example: Open 09:00–18:00. Support inquiries are answered within 1 hour.'
              }
              className="w-full bg-[var(--md-surface-dim)] border border-zinc-800 rounded-xl px-3 py-2 text-xs text-[var(--md-on-surface)] placeholder:text-zinc-600 focus:outline-none focus:border-[var(--md-primary)] resize-y"
            />
          </label>
        </div>

        {/* Pengecualian Nomor */}
        <label className="block space-y-1">
          <span className="text-[11px] font-medium text-zinc-400">
            {lang === 'id'
              ? 'Nomor Dikecualikan (Opsional, pisahkan dengan koma / spasi — mis: 62812xxx, 0813xxx)'
              : 'Excluded Numbers (Optional, comma/space separated)'}
          </span>
          <input
            type="text"
            value={excludedNumbersText}
            onChange={(e) => setExcludedNumbersText(e.target.value)}
            placeholder="6281234567890, 085712345678"
            className="w-full bg-[var(--md-surface-dim)] border border-zinc-800 rounded-xl px-3 py-2 font-mono text-xs text-[var(--md-on-surface)] placeholder:text-zinc-600 focus:outline-none focus:border-[var(--md-primary)]"
          />
        </label>

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-4">
            <label className="inline-flex items-center gap-2 text-xs text-[var(--md-on-surface-variant)] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={includeSenderName}
                onChange={(e) => setIncludeSenderName(e.target.checked)}
                className="accent-[var(--md-primary)] w-4 h-4 rounded"
              />
              {lang === 'id'
                ? 'Izinkan AI menyapa nama pengirim'
                : 'Allow AI to greet sender by name'}
            </label>
            <label className="inline-flex items-center gap-2 text-xs text-[var(--md-on-surface-variant)] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={skipOwner}
                onChange={(e) => setSkipOwner(e.target.checked)}
                className="accent-[var(--md-primary)] w-4 h-4 rounded"
              />
              {lang === 'id' ? 'Abaikan pesan Owner' : 'Skip Owner messages'}
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleClearContext()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium bg-black/[0.04] dark:bg-zinc-900 border border-black/[0.08] dark:border-zinc-800 text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)] hover:border-black/[0.14] dark:hover:border-zinc-700 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {lang === 'id' ? 'Reset Konteks' : 'Clear Context'}
            </button>
            <button
              type="submit"
              disabled={saving || loading}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-[var(--md-primary-container)] text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-50 cursor-pointer"
            >
              {saving ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Save className="w-3.5 h-3.5" />
              )}
              {lang === 'id' ? 'Simpan Pengaturan AI' : 'Save AI Settings'}
            </button>
          </div>
        </div>
      </form>

      {/* Interactive Test / Sandbox */}
      <div className="border-t border-zinc-800/80 pt-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold text-[var(--md-on-surface)] flex items-center gap-1.5">
            <MessageSquare className="w-3.5 h-3.5 text-[var(--md-primary)]" />
            {lang === 'id' ? 'Simulasi Balasan Kontekstual Gemini' : 'Test Gemini Contextual Reply'}
          </span>
          <label className="inline-flex items-center gap-1.5 text-[11px] text-zinc-400 cursor-pointer">
            <input
              type="checkbox"
              checked={testIsGroup}
              onChange={(e) => setTestIsGroup(e.target.checked)}
              className="accent-[var(--md-primary)]"
            />
            {lang === 'id' ? 'Simulasi Grup' : 'Group Chat'}
          </label>
        </div>

        {previewTurns.length > 0 && (
          <div className="bg-[var(--md-surface-dim)] border border-zinc-800/80 rounded-xl p-3 space-y-2 max-h-56 overflow-y-auto">
            {previewTurns.map((turn, idx) => (
              <div
                key={idx}
                className={`flex flex-col ${
                  turn.role === 'bot' ? 'items-end' : 'items-start'
                }`}
              >
                <span className="text-[11px] text-zinc-500 mb-0.5 px-1">
                  {turn.sender}
                  {turn.tone ? ` · ${turn.tone}` : ''}
                </span>
                <div
                  className={`max-w-[88%] rounded-xl px-3 py-2 text-xs leading-relaxed whitespace-pre-wrap ${
                    turn.role === 'bot'
                      ? 'bg-[var(--md-primary-container)]/20 border border-[var(--md-primary)]/40 text-[var(--md-on-surface)]'
                      : 'bg-black/[0.04] dark:bg-zinc-900 border border-black/[0.08] dark:border-zinc-800 text-[var(--md-on-surface)]'
                  }`}
                >
                  {turn.text}
                </div>
              </div>
            ))}
          </div>
        )}

        {testError && (
          <div className="flex items-start gap-2 text-xs px-3 py-2 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-700 dark:text-rose-300">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{testError}</span>
          </div>
        )}

        <form onSubmit={(e) => void handleRunTest(e)} className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={testSender}
            onChange={(e) => setTestSender(e.target.value)}
            placeholder={lang === 'id' ? 'Nama pengirim' : 'Sender name'}
            className="sm:w-36 bg-[var(--md-surface-dim)] border border-zinc-800 rounded-xl px-3 py-2 text-xs text-[var(--md-on-surface)] placeholder:text-zinc-600 focus:outline-none focus:border-[var(--md-primary)]"
          />
          <input
            type="text"
            value={testMessage}
            onChange={(e) => setTestMessage(e.target.value)}
            placeholder={
              lang === 'id'
                ? 'Ketik contoh pesan masuk (mis: Halo kak, masih buka hari ini?)'
                : 'Type sample incoming message...'
            }
            className="flex-1 bg-[var(--md-surface-dim)] border border-zinc-800 rounded-xl px-3 py-2 text-xs text-[var(--md-on-surface)] placeholder:text-zinc-600 focus:outline-none focus:border-[var(--md-primary)]"
          />
          <button
            type="submit"
            disabled={testing || !testMessage.trim()}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-zinc-100 text-zinc-950 hover:bg-white disabled:opacity-50 cursor-pointer shrink-0"
          >
            {testing ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Send className="w-3.5 h-3.5" />
            )}
            {lang === 'id' ? 'Tes Balasan' : 'Test Reply'}
          </button>
        </form>
      </div>
    </div>
  );
};
