import React, { useMemo, useState } from 'react';
import type {
  AutoReadStoryConfig,
  BotRuntimeInfo,
  PostStoryMediaType,
  PostStoryPayload,
  PostStoryResult,
  SyncedContact,
} from '../core/autoReadStoryTypes';
import { formatPhoneWithSensor, normalizePhoneNumberInput } from '../core/botBridge';
import {
  Type,
  Image as ImageIcon,
  Video,
  Mic,
  Send,
  Upload,
  Users,
  Check,
  AlertTriangle,
  CheckCircle2,
  X,
} from 'lucide-react';

interface PostStoryViewProps {
  info: BotRuntimeInfo;
  config: AutoReadStoryConfig;
  contacts: SyncedContact[];
  busy: boolean;
  onPostStory: (payload: PostStoryPayload) => Promise<PostStoryResult>;
}

const STORY_BG_PRESETS = [
  '#030303',
  '#13121A',
  '#9C1464',
  '#9333EA',
  '#1E3A8A',
  '#065F46',
  '#7C2D12',
];

export const PostStoryView: React.FC<PostStoryViewProps> = ({
  info,
  config,
  contacts,
  busy,
  onPostStory,
}) => {
  const lang = config.language;
  const [storyType, setStoryType] = useState<PostStoryMediaType>('TEXT');
  const [storyText, setStoryText] = useState('');
  const [bgColor, setBgColor] = useState(STORY_BG_PRESETS[2]);
  const [mediaFileName, setMediaFileName] = useState('');
  const [mediaMimeType, setMediaMimeType] = useState('');
  const [mediaPreviewUrl, setMediaPreviewUrl] = useState('');
  const [mediaBase64, setMediaBase64] = useState('');

  const [targetMode, setTargetMode] = useState<'ALL' | 'SELECTED'>('ALL');
  const [selectedNumbers, setSelectedNumbers] = useState<string[]>([]);
  const [manualNumberInput, setManualNumberInput] = useState('');

  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitResult, setSubmitResult] = useState<PostStoryResult | null>(null);

  const acceptAttr =
    storyType === 'IMAGE'
      ? 'image/*'
      : storyType === 'VIDEO'
      ? 'video/*'
      : storyType === 'AUDIO'
      ? 'audio/*'
      : undefined;

  const commandPreview = useMemo(() => {
    const cleanText = storyText.trim();
    const targets = targetMode === 'SELECTED' ? selectedNumbers : [];
    const suffix = targets.length > 0 ? ` | ${targets.join(', ')}` : '';
    if (storyType === 'TEXT') {
      return `#poststory ${cleanText || '<teks story>'}${suffix}`;
    }
    return `#poststory${cleanText ? ` ${cleanText}` : ''}${suffix} [${storyType}${
      mediaFileName ? `: ${mediaFileName}` : ''
    }]`;
  }, [storyType, storyText, targetMode, selectedNumbers, mediaFileName]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (mediaPreviewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(mediaPreviewUrl);
    }
    setMediaFileName(file.name);
    setMediaMimeType(file.type || `${storyType.toLowerCase()}/*`);
    setMediaPreviewUrl(URL.createObjectURL(file));
    setSubmitError(null);

    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      setMediaBase64(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.readAsDataURL(file);
  };

  const handleToggleContact = (phoneNumber: string) => {
    setSelectedNumbers((prev) =>
      prev.includes(phoneNumber) ? prev.filter((p) => p !== phoneNumber) : [...prev, phoneNumber]
    );
  };

  const handleAddManualTarget = () => {
    const norm = normalizePhoneNumberInput(manualNumberInput);
    if (norm.length < 7) return;
    if (!selectedNumbers.includes(norm)) {
      setSelectedNumbers((prev) => [...prev, norm]);
    }
    setManualNumberInput('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    setSubmitResult(null);

    if (targetMode === 'SELECTED' && selectedNumbers.length === 0) {
      setSubmitError(
        lang === 'id'
          ? 'Pilih minimal 1 kontak tujuan atau ubah target ke Semua Kontak.'
          : 'Select at least 1 target contact or switch target to All Contacts.'
      );
      return;
    }

    try {
      const res = await onPostStory({
        type: storyType,
        text: storyText,
        backgroundColor: storyType === 'TEXT' ? bgColor : undefined,
        mediaFileName: storyType !== 'TEXT' ? mediaFileName : undefined,
        mediaMimeType: storyType !== 'TEXT' ? mediaMimeType : undefined,
        mediaPreviewUrl: storyType !== 'TEXT' ? mediaPreviewUrl : undefined,
        mediaBase64: storyType !== 'TEXT' ? mediaBase64 || undefined : undefined,
        targetNumbers: targetMode === 'SELECTED' ? selectedNumbers : [],
      });
      setSubmitResult(res);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Failed to post story.');
    }
  };

  const typeTabs: Array<{
    type: PostStoryMediaType;
    labelId: string;
    labelEn: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { type: 'TEXT', labelId: 'Teks', labelEn: 'Text', icon: Type },
    { type: 'IMAGE', labelId: 'Foto', labelEn: 'Photo', icon: ImageIcon },
    { type: 'VIDEO', labelId: 'Video', labelEn: 'Video', icon: Video },
    { type: 'AUDIO', labelId: 'Audio', labelEn: 'Audio', icon: Mic },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Story Composer */}
        <section className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-6 xl:col-span-7 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/[0.08] dark:border-white/[0.08] pb-4">
            <div>
              <h2 className="font-display text-lg font-semibold text-[var(--md-on-surface)]">
                {lang === 'id'
                  ? 'Post Story WhatsApp (#poststory)'
                  : 'Post WhatsApp Story (#poststory)'}
              </h2>
              <p className="text-xs text-[var(--md-on-surface-variant)]">
                {lang === 'id'
                  ? 'Buat status teks, foto, video, atau audio ke semua kontak tersinkron atau nomor target (pemisah |).'
                  : 'Publish text, photo, video, or audio status to all synced contacts or specific targets (| separator).'}
              </p>
            </div>
            <span className="rounded-md border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-1 font-mono text-[11px] text-[var(--md-primary)]">
              {info.stats.storiesPosted} {lang === 'id' ? 'terkirim' : 'posted'}
            </span>
          </div>

          {info.isMock && (
            <div className="flex items-start gap-2 rounded-lg border border-[#FBBF24]/40 bg-[#FBBF24]/10 p-3 text-xs text-[#92400E] dark:text-[#FBBF24]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {lang === 'id'
                  ? 'Mode Mock Preview: payload #poststory divalidasi dan disiapkan di UI. Pengiriman nyata ke WhatsApp dilakukan oleh Baileys di Android runtime.'
                  : 'Mock Preview Mode: #poststory payload is validated in UI. Real WhatsApp upload runs via Baileys on Android runtime.'}
              </span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Type Switcher */}
            <div className="space-y-2">
              <p className="text-xs font-medium text-[var(--md-on-surface-variant)]">
                {lang === 'id' ? 'Jenis Media Story' : 'Story Media Type'}
              </p>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {typeTabs.map((tab) => {
                  const Icon = tab.icon;
                  const active = storyType === tab.type;
                  return (
                    <button
                      key={tab.type}
                      type="button"
                      onClick={() => {
                        setStoryType(tab.type);
                        setMediaFileName('');
                        setMediaMimeType('');
                        setSubmitError(null);
                      }}
                      className={`inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold ${
                        active
                          ? 'border-[var(--md-primary)] bg-[var(--md-primary-container)] text-[var(--md-on-surface)]'
                          : 'border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{lang === 'id' ? tab.labelId : tab.labelEn}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Text / Caption Input */}
            <div className="space-y-1.5">
              <label htmlFor="story-text-input" className="block text-xs font-medium text-[var(--md-on-surface-variant)]">
                {storyType === 'TEXT'
                  ? lang === 'id'
                    ? 'Teks Status'
                    : 'Status Text'
                  : lang === 'id'
                  ? 'Caption (Opsional untuk Foto/Video)'
                  : 'Caption (Optional for Photo/Video)'}
              </label>
              <textarea
                id="story-text-input"
                rows={3}
                value={storyText}
                onChange={(e) => setStoryText(e.target.value)}
                placeholder={
                  storyType === 'TEXT'
                    ? lang === 'id'
                      ? 'Tulis isi story teks di sini…'
                      : 'Write your text status here…'
                    : lang === 'id'
                    ? 'Caption opsional untuk media story…'
                    : 'Optional caption for media story…'
                }
                className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2.5 text-xs text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
              />
            </div>

            {/* Background Color (TEXT) or File Upload (IMAGE/VIDEO/AUDIO) */}
            {storyType === 'TEXT' ? (
              <div className="space-y-2">
                <p className="text-xs font-medium text-[var(--md-on-surface-variant)]">
                  {lang === 'id' ? 'Warna Latar Status Teks' : 'Text Status Background Color'}
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  {STORY_BG_PRESETS.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setBgColor(hex)}
                      aria-label={`Select background ${hex}`}
                      className={`h-8 w-8 rounded-lg border-2 ${
                        bgColor === hex ? 'border-[#F8FAFC] scale-105' : 'border-black/[0.08] dark:border-white/[0.08]'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                  <span className="ml-2 font-mono text-xs text-[var(--md-on-surface-variant)]">{bgColor}</span>
                </div>

                {storyText.trim() && (
                  <div
                    className="mt-2 flex min-h-[96px] items-center justify-center rounded-xl border border-black/[0.08] dark:border-white/[0.08] p-4 text-center text-sm font-semibold text-[var(--md-on-surface)]"
                    style={{ backgroundColor: bgColor }}
                  >
                    {storyText}
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-xs font-medium text-[var(--md-on-surface-variant)]">
                  {lang === 'id'
                    ? `Lampiran File ${storyType}`
                    : `${storyType} File Attachment`}
                </p>
                <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-5 text-center hover:border-[var(--md-primary)]/60">
                  <Upload className="h-5 w-5 text-[var(--md-primary)]" aria-hidden="true" />
                  <span className="text-xs font-medium text-[var(--md-on-surface)]">
                    {mediaFileName
                      ? mediaFileName
                      : lang === 'id'
                      ? `Pilih file ${storyType.toLowerCase()} dari perangkat`
                      : `Choose ${storyType.toLowerCase()} file from device`}
                  </span>
                  {mediaMimeType && (
                    <span className="font-mono text-[11px] text-[var(--md-on-surface-variant)]">{mediaMimeType}</span>
                  )}
                  <input
                    type="file"
                    accept={acceptAttr}
                    onChange={handleFileChange}
                    className="sr-only"
                  />
                </label>

                {mediaPreviewUrl && storyType === 'IMAGE' && (
                  <img
                    src={mediaPreviewUrl}
                    alt="Story attachment preview"
                    className="max-h-48 w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] object-contain bg-[var(--md-surface-dim)]"
                  />
                )}
              </div>
            )}

            {/* Command Preview */}
            <div className="space-y-1.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-3.5">
              <p className="text-[11px] font-medium text-[var(--md-on-surface-variant)]">
                {lang === 'id'
                  ? 'Pratinjau Perintah WA AGENT'
                  : 'WA AGENT Command Preview'}
              </p>
              <p className="break-all font-mono text-xs text-[var(--md-primary)]">{commandPreview}</p>
            </div>

            {submitError && (
              <p role="alert" className="text-xs font-medium text-[#9F1239] dark:text-[#FB7185]">
                {submitError}
              </p>
            )}

            {submitResult && (
              <div className="flex items-start gap-2 rounded-lg border border-[var(--md-primary)]/40 bg-[var(--md-primary-container)]/10 p-3 text-xs text-[var(--md-primary)]">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{submitResult.message}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="cuyara-btn-interactive inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[var(--md-primary-container)] px-5 py-2 text-xs font-semibold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-45"
            >
              <Send className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {lang === 'id' ? 'Kirim Story ke Bridge' : 'Dispatch Story via Bridge'}
              </span>
            </button>
          </form>
        </section>

        {/* Audience Targeting Panel */}
        <section className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-6 xl:col-span-5 space-y-4">
          <div className="flex items-center gap-2.5 border-b border-black/[0.08] dark:border-white/[0.08] pb-4">
            <Users className="h-4 w-4 text-[var(--md-primary)]" aria-hidden="true" />
            <div>
              <h3 className="font-display text-base font-semibold text-[var(--md-on-surface)]">
                {lang === 'id' ? 'Target Penerima Status' : 'Status Audience Target'}
              </h3>
              <p className="text-xs text-[var(--md-on-surface-variant)]">
                {lang === 'id'
                  ? 'Kirim ke seluruh kontak tersinkron atau tentukan daftar JID/nomor.'
                  : 'Send to all synced contacts or specify target numbers.'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setTargetMode('ALL')}
              className={`min-h-[38px] rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                targetMode === 'ALL'
                  ? 'border-[var(--md-primary)] bg-[var(--md-primary-container)]/20 text-[var(--md-on-surface)]'
                  : 'border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] text-[var(--md-on-surface-variant)]'
              }`}
            >
              {lang === 'id'
                ? `Semua Kontak (${contacts.length})`
                : `All Contacts (${contacts.length})`}
            </button>
            <button
              type="button"
              onClick={() => setTargetMode('SELECTED')}
              className={`min-h-[38px] rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                targetMode === 'SELECTED'
                  ? 'border-[var(--md-primary)] bg-[var(--md-primary-container)]/20 text-[var(--md-on-surface)]'
                  : 'border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] text-[var(--md-on-surface-variant)]'
              }`}
            >
              {lang === 'id'
                ? `Kontak Tertentu (${selectedNumbers.length})`
                : `Selected (${selectedNumbers.length})`}
            </button>
          </div>

          {targetMode === 'SELECTED' ? (
            <div className="space-y-4">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={manualNumberInput}
                  onChange={(e) => setManualNumberInput(e.target.value)}
                  placeholder="6281234567890"
                  aria-label="Add target phone number"
                  className="flex-1 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 font-mono text-xs text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleAddManualTarget}
                  className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container-high)] px-3 py-2 text-xs font-semibold text-[var(--md-on-surface)] hover:border-[var(--md-primary)]"
                >
                  + {lang === 'id' ? 'Target' : 'Add'}
                </button>
              </div>

              {selectedNumbers.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {selectedNumbers.map((num) => (
                    <span
                      key={num}
                      className="inline-flex items-center gap-1 rounded-md border border-[var(--md-primary)]/40 bg-[var(--md-surface-dim)] px-2 py-1 font-mono text-[11px] text-[var(--md-on-surface)]"
                    >
                      <span>{formatPhoneWithSensor(num, config.sensorNomor)}</span>
                      <button
                        type="button"
                        onClick={() => handleToggleContact(num)}
                        aria-label={`Remove target ${num}`}
                        className="text-[var(--md-on-surface-variant)] hover:text-[#9F1239] dark:hover:text-[#FB7185]"
                      >
                        <X className="h-3 w-3" aria-hidden="true" />
                      </button>
                    </span>
                  ))}
                </div>
              )}

              <div className="divide-y divide-black/[0.08] dark:divide-white/[0.08] rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)]">
                {contacts.map((c) => {
                  const selected = selectedNumbers.includes(c.phoneNumber);
                  return (
                    <button
                      key={c.jid}
                      type="button"
                      onClick={() => handleToggleContact(c.phoneNumber)}
                      className="flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left text-xs hover:bg-[var(--md-surface-container-high)]"
                    >
                      <div className="min-w-0">
                        <p className="font-medium text-[var(--md-on-surface)]">{c.name}</p>
                        <p className="font-mono text-[var(--md-on-surface-variant)]">
                          {formatPhoneWithSensor(c.phoneNumber, config.sensorNomor)}
                        </p>
                      </div>
                      <span
                        className={`flex h-5 w-5 items-center justify-center rounded border ${
                          selected
                            ? 'border-[var(--md-primary)] bg-[var(--md-primary-container)] text-[var(--md-on-surface)]'
                            : 'border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)]'
                        }`}
                      >
                        {selected && <Check className="h-3 w-3" aria-hidden="true" />}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-4 text-xs leading-relaxed text-[var(--md-on-surface-variant)]">
              {lang === 'id'
                ? `Story akan dikirim ke statusJidList berisi ${contacts.length} kontak yang tersinkron di runtime Android (setara menjalankan #poststory tanpa pemisah | nomor).`
                : `Story will target statusJidList with all ${contacts.length} synced contacts on the Android runtime (equivalent to #poststory without | targets).`}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
