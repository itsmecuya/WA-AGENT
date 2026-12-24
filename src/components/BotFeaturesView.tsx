import React, { useEffect, useState } from 'react';
import type {
  AutoReadStoryConfig,
  BotLanguage,
  CommandExecutionResult,
  CommandTriggerMode,
  ConfigDiagnosticsInfo,
  ForwardTargetMode,
  ServerAutoResponderMatchMode,
  ServerAutoResponderRule,
  ServerPluginSnapshot,
  ServerScheduledTask,
  NewsletterAutoFollowSnapshot,
  WhatsAppOnlinePrivacyAudience,
  WhatsAppPrivacyAudience,
  WhatsAppPrivacySettings,
  WhatsAppPrivacyStatusSnapshot,
} from '../core/autoReadStoryTypes';
import { DEFAULT_EMOJI_PRESETS } from '../core/botBridge';
import { controlApiClient } from '../core/controlApiClient';
import { parseGroupIdentity, toBaileysGroupJid } from '../core/groupIdentity';
import { formatIndonesianDateTime } from '../core/timeFormat';
import { PulseStatusDot } from './StatusPrimitives';
import { GeminiSmartAutoReplyPanel } from './GeminiSmartAutoReplyPanel';
import { OpsToolkitPanel } from './OpsToolkitPanel';
import { GroupManagementCenterPanel } from './GroupManagementCenterPanel';
import { ConfirmActionModal } from './ConfirmActionModal';
import {
  Eye,
  Heart,
  Download,
  EyeOff,
  PhoneOff,
  UserX,
  ScanEye,
  Languages,
  Terminal,
  Plus,
  Trash2,
  Send,
  Sparkles,
  FilePenLine,
  MessageSquareOff,
  Forward,
  Bot,
  Clock,
  Radio,
  RefreshCw,
  ShieldCheck,
  AlertTriangle,
} from 'lucide-react';

interface BotFeaturesViewProps {
  config: AutoReadStoryConfig;
  onUpdateConfig: (patch: Partial<AutoReadStoryConfig>) => Promise<void>;
  onExecuteCommand: (commandText: string) => Promise<CommandExecutionResult>;
  plugins?: ServerPluginSnapshot | null;
  onUpsertAutoResponder?: (
    rule: Omit<ServerAutoResponderRule, 'id' | 'hitCount' | 'lastTriggeredAtMs'> & { id?: string }
  ) => Promise<void>;
  onDeleteAutoResponder?: (id: string) => Promise<void>;
  onUpsertScheduledTask?: (
    task: Omit<ServerScheduledTask, 'id' | 'lastExecutedAtMs' | 'lastResultNote'> & { id?: string }
  ) => Promise<void>;
  onDeleteScheduledTask?: (id: string) => Promise<void>;
  onOpenAiSettings?: () => void;
}

export const BotFeaturesView: React.FC<BotFeaturesViewProps> = ({
  config,
  onUpdateConfig,
  onExecuteCommand,
  plugins = null,
  onUpsertAutoResponder,
  onDeleteAutoResponder,
  onUpsertScheduledTask,
  onDeleteScheduledTask,
  onOpenAiSettings,
}) => {
  const lang = config.language;
  const [activeGroup, setActiveGroup] = useState<
    'all' | 'ai' | 'status_media' | 'privacy' | 'group' | 'automation' | 'ops' | 'commands'
  >('all');
  const [customEmoji, setCustomEmoji] = useState('');
  const [commandInput, setCommandInput] = useState('#menu');
  const [commandResult, setCommandResult] = useState<CommandExecutionResult | null>(null);

  const [targetMode, setTargetMode] = useState<ForwardTargetMode>(
    config.forwardTargetMode ?? 'OWNER'
  );
  const [targetJidInput, setTargetJidInput] = useState(config.forwardTargetJid ?? '');
  const [forwardError, setForwardError] = useState<string | null>(null);
  const [forwardSavedNote, setForwardSavedNote] = useState<string | null>(null);

  // Auto-responder create state
  const [ruleName, setRuleName] = useState('');
  const [rulePattern, setRulePattern] = useState('');
  const [ruleMatchMode, setRuleMatchMode] = useState<ServerAutoResponderMatchMode>('CONTAINS');
  const [ruleReplyText, setRuleReplyText] = useState('');

  // Scheduler create state
  const [taskTitle, setTaskTitle] = useState('');
  const [taskTargetJid, setTaskTargetJid] = useState('status@broadcast');
  const [taskMessagePayload, setTaskMessagePayload] = useState('');
  const [taskIntervalMinutes, setTaskIntervalMinutes] = useState(60);

  // Phase 9: Custom prefix input state
  const [customPrefixInput, setCustomPrefixInput] = useState(config.customCommandPrefix ?? '');
  const [customPrefixNote, setCustomPrefixNote] = useState<string | null>(null);

  // Phase 11: WhatsApp Privacy Compatibility state
  const [privacySnapshot, setPrivacySnapshot] = useState<WhatsAppPrivacyStatusSnapshot | null>(null);
  const [privacyBusy, setPrivacyBusy] = useState(false);
  const [privacyFeedback, setPrivacyFeedback] = useState<string | null>(null);

  // Newsletter Auto-Follow state
  const [newsletterSnapshot, setNewsletterSnapshot] =
    useState<NewsletterAutoFollowSnapshot | null>(null);
  const [newsletterTargetInput, setNewsletterTargetInput] = useState('');
  const [newsletterBusy, setNewsletterBusy] = useState(false);
  const [newsletterFeedback, setNewsletterFeedback] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<
    | { kind: 'newsletter'; id: string; label: string }
    | { kind: 'responder'; id: string; label: string }
    | { kind: 'task'; id: string; label: string }
    | null
  >(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [configDiag, setConfigDiag] = useState<ConfigDiagnosticsInfo | null>(null);
  const [configDiagBusy, setConfigDiagBusy] = useState(false);

  const loadConfigDiagnostics = async (signal?: AbortSignal) => {
    try {
      const diag = await controlApiClient.getBotConfigDiagnostics();
      if (!signal?.aborted) {
        setConfigDiag(diag);
      }
    } catch {
      // Preview or runtime booting
    }
  };

  const loadNewsletterSnapshot = async (signal?: AbortSignal) => {
    try {
      const snap = await controlApiClient.getNewsletterStatus(signal ? { signal } : undefined);
      if (!signal?.aborted) {
        setNewsletterSnapshot(snap);
      }
    } catch {
      // Runtime might still be booting or view unmounted
    }
  };

  const loadPrivacySnapshot = async (signal?: AbortSignal) => {
    try {
      const snap = await controlApiClient.getWhatsAppPrivacyStatus(signal ? { signal } : undefined);
      if (!signal?.aborted) {
        setPrivacySnapshot(snap);
      }
    } catch {
      // Mock preview, booting runtime, or view unmounted
    }
  };

  useEffect(() => {
    setTargetMode(config.forwardTargetMode ?? 'OWNER');
    setTargetJidInput(config.forwardTargetJid ?? '');
  }, [config.forwardTargetMode, config.forwardTargetJid]);

  useEffect(() => {
    setCustomPrefixInput(config.customCommandPrefix ?? '');
  }, [config.customCommandPrefix]);

  useEffect(() => {
    const controller = new AbortController();
    void loadNewsletterSnapshot(controller.signal);
    void loadPrivacySnapshot(controller.signal);
    void loadConfigDiagnostics(controller.signal);
    return () => {
      const err = new Error('BotFeaturesView unmounted');
      err.name = 'AbortError';
      controller.abort(err);
    };
  }, [config.autoFollowChannel, config.nativeQuickReplyTestEnabled, config.nativeInteractiveEnabled]);

  const featureRows: Array<{
    key:
      | 'autoReadStatus'
      | 'autoLikeStatus'
      | 'downloadMediaStatus'
      | 'sensorNomor'
      | 'antiTelpon'
      | 'autoKickStory'
      | 'viewOnce'
      | 'antiDeleteMessage'
      | 'antiEditMessage'
      | 'autoFollowChannel';
    group: 'status_media' | 'privacy' | 'group';
    configKey: string;
    defaultVal: boolean;
    titleId: string;
    titleEn: string;
    descId: string;
    descEn: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    {
      key: 'autoReadStatus',
      group: 'status_media',
      configKey: 'autoReadStatus',
      defaultVal: false,
      titleId: 'Auto Read Status',
      titleEn: 'Auto Read Status',
      descId: 'Membaca/melihat status WhatsApp kontak secara otomatis segera setelah diposting.',
      descEn: 'Automatically views contacts’ WhatsApp statuses as soon as they are posted.',
      icon: Eye,
    },
    {
      key: 'autoLikeStatus',
      group: 'status_media',
      configKey: 'autoLikeStatus',
      defaultVal: false,
      titleId: 'Auto Like Status',
      titleEn: 'Auto Like Status',
      descId: 'Mengirim reaksi emoji otomatis ke status yang dilihat menggunakan daftar emoji aktif.',
      descEn: 'Automatically sends an emoji reaction to viewed statuses from your emoji list.',
      icon: Heart,
    },
    {
      key: 'downloadMediaStatus',
      group: 'status_media',
      configKey: 'downloadMediaStatus',
      defaultVal: true,
      titleId: 'Download Media Status',
      titleEn: 'Download Media Status',
      descId: 'Mengunduh media foto, video, dan audio dari status WhatsApp kontak ke penyimpanan lokal.',
      descEn: 'Automatically downloads photo, video, and audio media from viewed statuses.',
      icon: Download,
    },
    {
      key: 'sensorNomor',
      group: 'privacy',
      configKey: 'sensorNomor',
      defaultVal: false,
      titleId: 'Sensor Nomor',
      titleEn: 'Number Masking (Sensor Nomor)',
      descId: 'Menyensor bagian tengah nomor telepon di log aktivitas dan daftar kontak demi privasi.',
      descEn: 'Masks middle digits of phone numbers in activity logs and contact listings.',
      icon: EyeOff,
    },
    {
      key: 'antiTelpon',
      group: 'privacy',
      configKey: 'antiTelpon',
      defaultVal: false,
      titleId: 'Anti-Telpon',
      titleEn: 'Anti-Call (Anti-Telpon)',
      descId: 'Menolak panggilan suara/video WhatsApp yang masuk secara otomatis.',
      descEn: 'Automatically rejects incoming WhatsApp voice and video calls.',
      icon: PhoneOff,
    },
    {
      key: 'autoKickStory',
      group: 'group',
      configKey: 'autoKickStory',
      defaultVal: false,
      titleId: 'Auto Kick Story Grup',
      titleEn: 'Auto Kick Group Story',
      descId: 'Mengeluarkan anggota grup yang terdeteksi menandai/mention grup di story WhatsApp.',
      descEn: 'Automatically kicks group members detected tagging a group in their WhatsApp story.',
      icon: UserX,
    },
    {
      key: 'viewOnce',
      group: 'status_media',
      configKey: 'viewOnce',
      defaultVal: true,
      titleId: 'View Once & RVO',
      titleEn: 'View Once & RVO',
      descId: 'Mengekstrak media sekali lihat secara otomatis serta memproses perintah reply .rvo (.vv, .vo, .viewonce, .readviewonce, .rvv) beserta caption aslinya.',
      descEn: 'Automatically captures View Once media and enables reply commands .rvo (.vv, .vo, .viewonce, .readviewonce, .rvv) with original captions.',
      icon: ScanEye,
    },
    {
      key: 'antiDeleteMessage',
      group: 'privacy',
      configKey: 'antiDeleteMessage',
      defaultVal: true,
      titleId: 'Anti-Delete Pesan',
      titleEn: 'Anti-Delete Message',
      descId: 'Menangkap pesan teks/media yang ditarik/dihapus pengirim lalu meneruskannya ke tujuan aktif.',
      descEn: 'Recovers revoked/deleted text and media messages and forwards them to the active target.',
      icon: MessageSquareOff,
    },
    {
      key: 'antiEditMessage',
      group: 'privacy',
      configKey: 'antiEditMessage',
      defaultVal: true,
      titleId: 'Anti-Edit Pesan',
      titleEn: 'Anti-Edit Message',
      descId: 'Mendeteksi pesan yang diedit dan melaporkan isi sebelum & sesudah edit ke tujuan aktif.',
      descEn: 'Detects edited messages and forwards original vs. edited diff reports to the active target.',
      icon: FilePenLine,
    },
    {
      key: 'autoFollowChannel',
      group: 'status_media',
      configKey: 'autoFollowChannel',
      defaultVal: true,
      titleId: 'Auto Follow WhatsApp Channel',
      titleEn: 'Auto Follow WhatsApp Channel',
      descId: 'Otomatis mengikuti WhatsApp Channel resmi & daftar channel kustom saat bot terhubung.',
      descEn: 'Automatically follows configured official & custom WhatsApp Channels when connected.',
      icon: Radio,
    },
  ];

  const handleAddEmoji = (emoji: string) => {
    const clean = emoji.trim();
    if (!clean) return;
    if (config.emojis.includes(clean)) return;
    void onUpdateConfig({ emojis: [...config.emojis, clean] });
    setCustomEmoji('');
  };

  const handleRemoveEmoji = (emoji: string) => {
    void onUpdateConfig({ emojis: config.emojis.filter((e) => e !== emoji) });
  };

  const handleLanguageSwitch = (nextLang: BotLanguage) => {
    void onUpdateConfig({ language: nextLang });
  };

  const handleRunCommand = async (cmd: string) => {
    const res = await onExecuteCommand(cmd);
    setCommandResult(res);
  };

  const handleSaveForwardTarget = async (e: React.FormEvent) => {
    e.preventDefault();
    setForwardError(null);
    setForwardSavedNote(null);
    const cleanedJid = targetJidInput.trim();
    if (targetMode === 'OWNER') {
      try {
        await onUpdateConfig({ forwardTargetMode: 'OWNER', forwardTargetJid: '' });
        setForwardSavedNote(lang === 'id' ? 'Tujuan diatur ke Chat Pribadi Owner.' : 'Target set to Owner Self.');
      } catch (err) {
        setForwardError(err instanceof Error ? err.message : 'Gagal menyimpan tujuan penerusan.');
      }
      return;
    }
    if (!cleanedJid) {
      setForwardError(
        lang === 'id'
          ? 'Masukkan nomor WhatsApp atau JID grup (@g.us).'
          : 'Enter a WhatsApp number or group JID (@g.us).'
      );
      return;
    }
    let resolvedJid = '';
    if (targetMode === 'GROUP') {
      const parsedGroup =
        parseGroupIdentity(cleanedJid) ||
        parseGroupIdentity(`group:${cleanedJid.replace(/[^0-9-]/g, '')}`);
      resolvedJid = toBaileysGroupJid(parsedGroup) ?? '';
      if (!resolvedJid) {
        setForwardError(
          'ID grup tidak valid. Pilih dari #tujuan listgrup atau masukkan ID grup / JID @g.us yang valid.'
        );
        return;
      }
    } else {
      resolvedJid = cleanedJid.replace(/[^0-9]/g, '');
      if (resolvedJid.length < 8 || resolvedJid.length > 15) {
        setForwardError(
          'Nomor WhatsApp tidak valid. Gunakan digit internasional, contoh: 6281234567890'
        );
        return;
      }
    }
    try {
      await onUpdateConfig({
        forwardTargetMode: targetMode,
        forwardTargetJid: resolvedJid,
      });
      setForwardSavedNote(
        lang === 'id' ? 'Tujuan penerusan (#tujuan) berhasil disimpan.' : 'Forwarding target saved.'
      );
    } catch (err) {
      setForwardError(err instanceof Error ? err.message : 'Gagal menyimpan tujuan penerusan.');
    }
  };

  const handleCreateAutoResponder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onUpsertAutoResponder || !rulePattern.trim() || !ruleReplyText.trim()) return;
    await onUpsertAutoResponder({
      name: ruleName.trim() || `Balas "${rulePattern.trim()}"`,
      matchMode: ruleMatchMode,
      pattern: rulePattern.trim(),
      caseSensitive: false,
      replyText: ruleReplyText.trim(),
      cooldownSeconds: 15,
      ignoreGroups: true,
      enabled: true,
    });
    setRuleName('');
    setRulePattern('');
    setRuleReplyText('');
  };

  const handleCreateScheduledTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onUpsertScheduledTask || !taskMessagePayload.trim()) return;
    await onUpsertScheduledTask({
      title: taskTitle.trim() || 'Pesan Terjadwal',
      targetJid: taskTargetJid.trim() || 'status@broadcast',
      messagePayload: taskMessagePayload.trim(),
      intervalMinutes: Math.max(1, Number(taskIntervalMinutes) || 60),
      quietHoursEnabled: true,
      quietStart: '23:00',
      quietEnd: '06:00',
      enabled: true,
    });
    setTaskTitle('');
    setTaskMessagePayload('');
  };

  const handleRunNewsletterNow = async () => {
    setNewsletterBusy(true);
    setNewsletterFeedback(null);
    try {
      const snap = await controlApiClient.runNewsletterAutoFollow();
      setNewsletterSnapshot(snap);
      setNewsletterFeedback(
        lang === 'id'
          ? `Verifikasi selesai (${snap.summary.completed}/${snap.summary.total} diikuti).`
          : `Verification done (${snap.summary.completed}/${snap.summary.total} followed).`
      );
    } catch (err) {
      setNewsletterFeedback(
        err instanceof Error ? err.message : 'Gagal menjalankan Auto Follow Channel.'
      );
    } finally {
      setNewsletterBusy(false);
    }
  };

  const handleAddNewsletterTarget = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newsletterTargetInput.trim()) return;
    setNewsletterBusy(true);
    setNewsletterFeedback(null);
    try {
      const snap = await controlApiClient.addNewsletterChannel(newsletterTargetInput.trim());
      setNewsletterSnapshot(snap);
      setNewsletterTargetInput('');
      setNewsletterFeedback(
        lang === 'id' ? 'Target channel ditambahkan.' : 'Channel target added.'
      );
    } catch (err) {
      setNewsletterFeedback(
        err instanceof Error ? err.message : 'Format channel tidak valid.'
      );
    } finally {
      setNewsletterBusy(false);
    }
  };

  const handleRemoveNewsletterTarget = async (id: string) => {
    setNewsletterBusy(true);
    setNewsletterFeedback(null);
    try {
      const snap = await controlApiClient.removeNewsletterChannel(id);
      setNewsletterSnapshot(snap);
    } catch (err) {
      setNewsletterFeedback(
        err instanceof Error ? err.message : 'Gagal menghapus target channel.'
      );
    } finally {
      setNewsletterBusy(false);
    }
  };

  const visibleFeatureRows =
    activeGroup === 'status_media' || activeGroup === 'privacy' || activeGroup === 'group'
      ? featureRows.filter((f) => f.group === activeGroup)
      : featureRows;

  const showCoreGrid =
    activeGroup === 'all' ||
    activeGroup === 'status_media' ||
    activeGroup === 'privacy' ||
    activeGroup === 'group';
  const showPrivacyPanel = activeGroup === 'all' || activeGroup === 'privacy';
  const showAiPanel = activeGroup === 'all' || activeGroup === 'ai';
  const showAutomation = activeGroup === 'all' || activeGroup === 'automation';
  const showOpsPanel = activeGroup === 'all' || activeGroup === 'ops';
  const showCommands = activeGroup === 'all' || activeGroup === 'commands';

  const effectivePrivacy: WhatsAppPrivacySettings = privacySnapshot?.settings ??
    config.privacySettings ?? {
      markOnlineOnConnect: false,
      lastSeenPrivacy: 'contacts',
      onlinePrivacy: 'match_last_seen',
      readReceiptsPrivacy: 'none',
      profilePicturePrivacy: 'all',
      statusPrivacy: 'contacts',
    };

  const handleUpdatePrivacy = async (patch: Partial<WhatsAppPrivacySettings>) => {
    const nextSettings: WhatsAppPrivacySettings = {
      ...effectivePrivacy,
      ...patch,
    };
    setPrivacyBusy(true);
    setPrivacyFeedback(null);
    try {
      const snap = await controlApiClient.updateWhatsAppPrivacySettings(patch);
      setPrivacySnapshot(snap);
      await onUpdateConfig({ privacySettings: snap.settings });
      setPrivacyFeedback(
        snap.connected
          ? snap.lastSyncError
            ? lang === 'id'
              ? `Tersimpan lokal; sebagian sinkronisasi WA gagal: ${snap.lastSyncError}`
              : `Saved locally; partial WA sync failure: ${snap.lastSyncError}`
            : lang === 'id'
            ? 'Pengaturan privasi disimpan & disinkronkan ke WhatsApp.'
            : 'Privacy settings saved & synced to WhatsApp.'
          : lang === 'id'
          ? 'Tersimpan lokal (pending sync saat WhatsApp terhubung).'
          : 'Saved locally (pending sync when WhatsApp connects).'
      );
    } catch {
      await onUpdateConfig({ privacySettings: nextSettings });
      setPrivacyFeedback(
        lang === 'id'
          ? 'Disimpan di konfigurasi lokal (preview/offline).'
          : 'Saved to local configuration (preview/offline).'
      );
    } finally {
      setPrivacyBusy(false);
    }
  };

  const handleSyncPrivacy = async () => {
    setPrivacyBusy(true);
    setPrivacyFeedback(null);
    try {
      const snap = await controlApiClient.syncWhatsAppPrivacy();
      setPrivacySnapshot(snap);
      await onUpdateConfig({ privacySettings: snap.settings });
      setPrivacyFeedback(
        snap.connected
          ? lang === 'id'
            ? 'Status privasi berhasil disinkronkan dari server WhatsApp.'
            : 'Privacy settings synced from WhatsApp servers.'
          : lang === 'id'
          ? 'WhatsApp belum terhubung; menampilkan konfigurasi lokal.'
          : 'WhatsApp not connected; showing local configuration.'
      );
    } catch (err) {
      setPrivacyFeedback(
        err instanceof Error
          ? err.message
          : lang === 'id'
          ? 'Sinkronisasi privasi gagal.'
          : 'Failed to sync WhatsApp privacy.'
      );
    } finally {
      setPrivacyBusy(false);
    }
  };

  const groupTabs: Array<{
    id: typeof activeGroup;
    labelId: string;
    labelEn: string;
  }> = [
    { id: 'all', labelId: 'Semua', labelEn: 'All' },
    { id: 'ai', labelId: 'Smart AI (Gemini)', labelEn: 'Smart AI (Gemini)' },
    { id: 'status_media', labelId: 'Status & Media', labelEn: 'Status & Media' },
    { id: 'privacy', labelId: 'Privasi & Keamanan', labelEn: 'Privacy & Safety' },
    { id: 'group', labelId: 'Grup & Moderasi', labelEn: 'Groups' },
    { id: 'automation', labelId: 'Otomasi & Jadwal', labelEn: 'Automation' },
    { id: 'ops', labelId: 'Kas, Reminder & HP', labelEn: 'Cash & Health' },
    { id: 'commands', labelId: 'Perintah (#)', labelEn: 'Commands' },
  ];

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Category Group Filter Tabs */}
      <div className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-2.5 sm:p-3">
        <div className="flex flex-wrap gap-1.5">
          {groupTabs.map((tab) => {
            const isActive = activeGroup === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveGroup(tab.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-[var(--md-primary-container)] text-[var(--md-on-surface)]'
                    : 'bg-[var(--md-surface-dim)] text-[var(--md-on-surface-variant)] border border-black/[0.08] dark:border-white/[0.08] hover:text-[var(--md-on-surface)] hover:border-[var(--md-primary)]/50'
                }`}
              >
                {lang === 'id' ? tab.labelId : tab.labelEn}
              </button>
            );
          })}
        </div>
      </div>

      {/* Gemini Smart Auto-Reply AI Panel */}
      {showAiPanel && (
        <GeminiSmartAutoReplyPanel lang={lang} onOpenAiSettings={onOpenAiSettings} />
      )}

      {/* Core Feature Toggles + Language */}
      {showCoreGrid && (
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-4 sm:p-6 lg:col-span-7 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/[0.08] dark:border-white/[0.08] pb-4">
            <div>
              <h2 className="font-display text-lg font-semibold text-[var(--md-on-surface)]">
                {lang === 'id'
                  ? 'Pengaturan Fitur WA AGENT'
                  : 'WA AGENT Feature Controls'}
              </h2>
              <p className="text-xs text-[var(--md-on-surface-variant)]">
                {lang === 'id'
                  ? 'Seluruh flag konfigurasi config.json dikirim ke runtime melalui updateBotConfig().'
                  : 'All config.json flags dispatched to the bot runtime via updateBotConfig().'}
              </p>
            </div>
            <div className="inline-flex items-center gap-1 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-1 text-xs">
              <Languages className="ml-1.5 h-3.5 w-3.5 text-[var(--md-primary)]" aria-hidden="true" />
              <button
                type="button"
                onClick={() => handleLanguageSwitch('id')}
                className={`rounded-md px-2.5 py-1 font-semibold ${
                  lang === 'id'
                    ? 'bg-[var(--md-primary-container)] text-[var(--md-on-surface)]'
                    : 'text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]'
                }`}
              >
                Indonesia (id)
              </button>
              <button
                type="button"
                onClick={() => handleLanguageSwitch('en')}
                className={`rounded-md px-2.5 py-1 font-semibold ${
                  lang === 'en'
                    ? 'bg-[var(--md-primary-container)] text-[var(--md-on-surface)]'
                    : 'text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]'
                }`}
              >
                English (en)
              </button>
            </div>
          </div>

          {/* Mode Akses Bot (SELF / PUBLIC) */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-3.5">
            <div className="min-w-0 space-y-0.5">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-sm font-semibold text-[var(--md-on-surface)]">
                  {lang === 'id' ? 'Mode Akses Perintah Bot' : 'Bot Command Access Mode'}
                </p>
                <span
                  className={`rounded border px-2 py-0.5 font-mono text-[11px] font-semibold ${
                    (config.accessMode ?? 'SELF') === 'SELF'
                      ? 'border-[#FBBF24]/50 bg-[#FBBF24]/10 text-[#92400E] dark:text-[#FBBF24]'
                      : 'border-[var(--md-primary)]/50 bg-[var(--md-primary-container)]/10 text-[var(--md-primary)]'
                  }`}
                >
                  {config.accessMode ?? 'SELF'}
                </span>
              </div>
              <p className="text-xs text-[var(--md-on-surface-variant)]">
                {lang === 'id'
                  ? 'SELF = hanya akun bot terhubung & device ter-pair. PUBLIC = semua chat dapat menjalankan command non-owner. Bisa diubah via #self / #public.'
                  : 'SELF = paired bot account & linked devices only. PUBLIC = anyone can invoke public commands. Also toggleable via #self / #public.'}
              </p>
            </div>
            <div className="inline-flex rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-1 text-xs shrink-0">
              {(['SELF', 'PUBLIC'] as const).map((mode) => {
                const active = (config.accessMode ?? 'SELF') === mode;
                return (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => void onUpdateConfig({ accessMode: mode })}
                    className={`rounded-md px-3 py-1.5 font-mono font-semibold transition-colors ${
                      active
                        ? mode === 'SELF'
                          ? 'bg-[#FBBF24] text-[var(--md-surface-dim)]'
                          : 'bg-[var(--md-primary-container)] text-[var(--md-surface-dim)]'
                        : 'text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]'
                    }`}
                  >
                    {mode}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="divide-y divide-black/[0.08] dark:divide-white/[0.08]">
            {visibleFeatureRows.map((item) => {
              const Icon = item.icon;
              const enabled = Boolean(config[item.key] ?? item.defaultVal);
              return (
                <div
                  key={item.key}
                  className="flex items-center justify-between gap-4 py-3.5"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] text-[var(--md-primary)]">
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-semibold text-[var(--md-on-surface)]">
                          {lang === 'id' ? item.titleId : item.titleEn}
                        </p>
                        <span className="font-mono text-[11px] text-[var(--md-on-surface-variant)]">
                          {item.configKey}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-[var(--md-on-surface-variant)]">
                        {lang === 'id' ? item.descId : item.descEn}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={enabled}
                    aria-label={lang === 'id' ? item.titleId : item.titleEn}
                    onClick={() => void onUpdateConfig({ [item.key]: !enabled })}
                    className={`inline-flex min-h-[36px] shrink-0 items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                      enabled
                        ? 'border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/15 text-[var(--md-primary)]'
                        : 'border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container-high)] text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]'
                    }`}
                  >
                    <PulseStatusDot active={enabled} tone={enabled ? 'success' : 'muted'} />
                    <span>{enabled ? 'ON' : 'OFF'}</span>
                  </button>
                </div>
              );
            })}
          </div>

          {/* Isolated Experimental Opt-In: Native Quick Reply (#testbutton) */}
          <div className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0 flex-1 space-y-0.5">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-semibold text-[var(--md-on-surface)]">
                    {lang === 'id'
                      ? 'Eksperimen Native Quick Reply (#testbutton)'
                      : 'Native Quick Reply Experiment (#testbutton)'}
                  </p>
                  <span className="rounded border border-[#FBBF24]/40 bg-[#FBBF24]/10 px-2 py-0.5 font-mono text-[11px] font-semibold text-[#92400E] dark:text-[#FBBF24]">
                    OPT-IN
                  </span>
                </div>
                <p className="text-xs text-[var(--md-on-surface-variant)]">
                  {lang === 'id'
                    ? 'Default nonaktif (false). Mengaktifkan uji coba terisolasi #testbutton khusus private chat memakai komponen native_flow terpadu yang sama dengan #menu dan #fitur.'
                    : 'Off by default (false). Enables isolated private-chat #testbutton testing using the same unified native_flow engine as #menu and #fitur.'}
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={config.nativeQuickReplyTestEnabled === true}
                aria-label={
                  lang === 'id'
                    ? 'Aktifkan eksperimen Native Quick Reply (#testbutton)'
                    : 'Toggle Native Quick Reply experiment (#testbutton)'
                }
                disabled={configDiagBusy}
                onClick={() => {
                  const next = !(config.nativeQuickReplyTestEnabled === true);
                  setConfigDiagBusy(true);
                  void Promise.resolve(onUpdateConfig({ nativeQuickReplyTestEnabled: next }))
                    .then(() => loadConfigDiagnostics())
                    .finally(() => setConfigDiagBusy(false));
                }}
                className={`inline-flex min-h-[36px] shrink-0 items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                  config.nativeQuickReplyTestEnabled === true
                    ? 'border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/15 text-[var(--md-primary)]'
                    : 'border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container-high)] text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]'
                }`}
              >
                <PulseStatusDot
                  active={config.nativeQuickReplyTestEnabled === true}
                  tone={config.nativeQuickReplyTestEnabled === true ? 'success' : 'muted'}
                />
                <span>{config.nativeQuickReplyTestEnabled === true ? 'ON' : 'OFF'}</span>
              </button>
            </div>
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-t border-black/[0.07] dark:border-white/[0.064] pt-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-semibold text-[var(--md-on-surface)]">
                    {lang === 'id'
                      ? 'Mode Native Polls (#menu & #fitur)'
                      : 'Native Polls Mode (#menu & #fitur)'}
                  </p>
                  <span className="rounded border border-[var(--md-primary)]/40 bg-[var(--md-primary)]/10 px-2 py-0.5 font-mono text-[11px] font-semibold text-[var(--md-primary)]">
                    TAP-TO-SELECT
                  </span>
                </div>
                <p className="text-xs text-[var(--md-on-surface-variant)]">
                  {lang === 'id'
                    ? 'Default nonaktif (menu teks bernomor tetap default & fallback). Saat aktif, #menu dan #fitur dikirim sebagai WhatsApp Native Poll (1 pilihan per pengguna).'
                    : 'Off by default (numbered text menu remains default & fallback). When enabled, #menu and #fitur are sent as a single-select WhatsApp Native Poll.'}
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={config.nativePollMenuEnabled === true}
                aria-label={
                  lang === 'id'
                    ? 'Aktifkan Mode Native Polls (#menu & #fitur)'
                    : 'Toggle Native Polls Mode (#menu & #fitur)'
                }
                disabled={configDiagBusy}
                onClick={() => {
                  const next = !(config.nativePollMenuEnabled === true);
                  setConfigDiagBusy(true);
                  void Promise.resolve(onUpdateConfig({ nativePollMenuEnabled: next }))
                    .then(() => loadConfigDiagnostics())
                    .finally(() => setConfigDiagBusy(false));
                }}
                className={`inline-flex min-h-[36px] shrink-0 items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                  config.nativePollMenuEnabled === true
                    ? 'border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/15 text-[var(--md-primary)]'
                    : 'border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container-high)] text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]'
                }`}
              >
                <PulseStatusDot
                  active={config.nativePollMenuEnabled === true}
                  tone={config.nativePollMenuEnabled === true ? 'success' : 'muted'}
                />
                <span>{config.nativePollMenuEnabled === true ? 'ON' : 'OFF'}</span>
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-black/[0.07] dark:border-white/[0.064] pt-2 font-mono text-[11px] text-[var(--md-on-surface-variant)]">
              <span>
                nativeQuickReplyTestEnabled:{' '}
                <strong
                  className={
                    (configDiag?.nativeQuickReplyTestEnabled ??
                      config.nativeQuickReplyTestEnabled === true)
                      ? 'text-[var(--md-primary)]'
                      : 'text-[var(--md-on-surface)]'
                  }
                >
                  {String(
                    configDiag?.nativeQuickReplyTestEnabled ??
                      config.nativeQuickReplyTestEnabled === true
                  )}
                </strong>
              </span>
              <span>
                nativeInteractiveEnabled:{' '}
                <strong className="text-[var(--md-on-surface)]">
                  {String(
                    configDiag?.nativeInteractiveEnabled ??
                      config.nativeInteractiveEnabled === true
                  )}
                </strong>
              </span>
              <span>
                source:{' '}
                <strong className="text-[var(--md-primary)]">
                  {configDiag
                    ? `${configDiag.configSource} (${configDiag.configFileLabel})`
                    : 'config.json'}
                </strong>
              </span>
            </div>
          </div>
        </section>

        {/* Right Column: Tujuan Penerusan + Emoji Auto-Like + Prefix */}
        <div className="lg:col-span-5 space-y-6">
          {/* Global Forwarding Target (#tujuan) */}
          <section className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-6 space-y-4">
            <div className="flex items-center justify-between gap-2 border-b border-black/[0.08] dark:border-white/[0.08] pb-3.5">
              <div>
                <h2 className="font-display text-lg font-semibold text-[var(--md-on-surface)]">
                  {lang === 'id' ? 'Tujuan Penerusan (#tujuan)' : 'Forwarding Target (#tujuan)'}
                </h2>
                <p className="text-xs text-[var(--md-on-surface-variant)]">
                  {lang === 'id'
                    ? 'Mengatur tujuan untuk Story, View Once, Anti-Delete, Anti-Edit & Prioritas.'
                    : 'Routes Story, View Once, Anti-Delete, Anti-Edit & Priority forwards.'}
                </p>
              </div>
              <Forward className="h-4 w-4 text-[var(--md-primary)]" aria-hidden="true" />
            </div>

            <form onSubmit={(e) => void handleSaveForwardTarget(e)} className="space-y-3">
              <div className="grid grid-cols-3 gap-2 text-xs">
                {(
                  [
                    { mode: 'OWNER', labelId: 'Chat Pribadi', labelEn: 'Owner Self' },
                    { mode: 'NUMBER', labelId: 'Nomor WA', labelEn: 'Phone Number' },
                    { mode: 'GROUP', labelId: 'Grup WA', labelEn: 'WA Group' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.mode}
                    type="button"
                    onClick={() => {
                      setForwardError(null);
                      setForwardSavedNote(null);
                      setTargetMode(item.mode);
                      if (item.mode === 'OWNER') {
                        setTargetJidInput('');
                        void onUpdateConfig({ forwardTargetMode: 'OWNER', forwardTargetJid: '' }).catch((err) => {
                          setForwardError(
                            err instanceof Error ? err.message : 'Gagal mengatur tujuan OWNER.'
                          );
                        });
                      }
                    }}
                    className={`rounded-lg border px-2.5 py-2 font-semibold transition-colors ${
                      targetMode === item.mode
                        ? 'border-[var(--md-primary)] bg-[var(--md-primary-container)]/15 text-[var(--md-on-surface)]'
                        : 'border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]'
                    }`}
                  >
                    {lang === 'id' ? item.labelId : item.labelEn}
                  </button>
                ))}
              </div>

              {targetMode !== 'OWNER' && (
                <div className="flex flex-col gap-2 sm:flex-row">
                  <input
                    type="text"
                    value={targetJidInput}
                    onChange={(e) => setTargetJidInput(e.target.value)}
                    placeholder={
                      targetMode === 'GROUP' ? '120363xxxxxx@g.us' : '6281234567890'
                    }
                    aria-label="Forward target number or group JID"
                    className="min-w-0 flex-1 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 font-mono text-xs text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="inline-flex min-h-[38px] items-center justify-center rounded-lg bg-[var(--md-primary-container)] px-3.5 py-2 text-xs font-semibold text-[var(--md-on-surface)] hover:brightness-110"
                  >
                    {lang === 'id' ? 'Simpan' : 'Save'}
                  </button>
                </div>
              )}

              {(forwardError || forwardSavedNote) && (
                <p
                  className={`text-[11px] font-medium ${
                    forwardError ? 'text-[#9F1239] dark:text-[#FB7185]' : 'text-[var(--md-primary)]'
                  }`}
                >
                  {forwardError || forwardSavedNote}
                </p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--md-on-surface-variant)]">
                <span className="font-mono break-all">
                  {lang === 'id' ? 'Aktif:' : 'Active:'}{' '}
                  <strong className="text-[var(--md-primary)]">
                    {config.forwardTargetMode ?? 'OWNER'}
                    {config.forwardTargetMode &&
                    config.forwardTargetMode !== 'OWNER' &&
                    config.forwardTargetJid
                      ? ` (${config.forwardTargetJid})`
                      : ''}
                  </strong>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setCommandInput('#tujuan listgrup');
                    void handleRunCommand('#tujuan listgrup');
                  }}
                  className="font-mono text-[var(--md-primary)] hover:underline"
                >
                  #tujuan listgrup
                </button>
              </div>
            </form>
          </section>

          {/* Emoji Auto-Like Settings */}
          <section className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-6 space-y-5">
            <div className="flex items-center justify-between gap-2 border-b border-black/[0.08] dark:border-white/[0.08] pb-4">
              <div>
                <h2 className="font-display text-lg font-semibold text-[var(--md-on-surface)]">
                  {lang === 'id' ? 'Pengaturan Emoji Auto-Like' : 'Auto-Like Emoji Settings'}
                </h2>
                <p className="text-xs text-[var(--md-on-surface-variant)]">
                  {lang === 'id'
                    ? 'Array emojis[] di config.json yang dipakai acak/berurutan saat Auto Like Status aktif.'
                    : 'Array emojis[] in config.json used when Auto Like Status reacts to stories.'}
                </p>
              </div>
              <Sparkles className="h-4 w-4 text-[var(--md-primary)]" aria-hidden="true" />
            </div>

            <div className="space-y-2">
              <p className="text-xs font-medium text-[var(--md-on-surface-variant)]">
                {lang === 'id'
                  ? `Emoji Aktif (${config.emojis.length})`
                  : `Active Emojis (${config.emojis.length})`}
              </p>
              {config.emojis.length === 0 ? (
                <p className="rounded-lg border border-dashed border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-4 text-center text-xs text-[#92400E] dark:text-[#FBBF24]">
                  {lang === 'id'
                    ? 'Daftar emoji kosong. Tambahkan minimal 1 emoji agar Auto Like Status bekerja.'
                    : 'Emoji list is empty. Add at least 1 emoji for Auto Like Status.'}
                </p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {config.emojis.map((emoji) => (
                    <span
                      key={emoji}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--md-primary)]/40 bg-[var(--md-surface-dim)] px-2.5 py-1.5 text-sm"
                    >
                      <span>{emoji}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveEmoji(emoji)}
                        aria-label={`Remove emoji ${emoji}`}
                        className="rounded p-0.5 text-[var(--md-on-surface-variant)] hover:text-[#9F1239] dark:hover:text-[#FB7185]"
                      >
                        <Trash2 className="h-3 w-3" aria-hidden="true" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-2">
              <p className="text-xs font-medium text-[var(--md-on-surface-variant)]">
                {lang === 'id' ? 'Tambah Cepat dari Preset' : 'Quick-Add Presets'}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {DEFAULT_EMOJI_PRESETS.map((preset) => {
                  const already = config.emojis.includes(preset);
                  return (
                    <button
                      key={preset}
                      type="button"
                      disabled={already}
                      onClick={() => handleAddEmoji(preset)}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] text-base hover:border-[var(--md-primary)] disabled:opacity-35"
                    >
                      {preset}
                    </button>
                  );
                })}
              </div>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleAddEmoji(customEmoji);
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={customEmoji}
                onChange={(e) => setCustomEmoji(e.target.value)}
                placeholder={lang === 'id' ? 'Emoji kustom (mis. 🥳)' : 'Custom emoji (e.g. 🥳)'}
                aria-label="Custom emoji"
                className="flex-1 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-xs text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
              />
              <button
                type="submit"
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[var(--md-primary-container)] px-3.5 py-2 text-xs font-semibold text-[var(--md-on-surface)] hover:brightness-110"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{lang === 'id' ? 'Tambah' : 'Add'}</span>
              </button>
            </form>

            {/* Command Prefixes, Trigger Mode & Download Folder Settings */}
            <div className="border-t border-black/[0.08] dark:border-white/[0.08] pt-4 space-y-4">
              <div className="space-y-2">
                <p className="text-xs font-medium text-[var(--md-on-surface-variant)]">
                  {lang === 'id' ? 'Mode Pemicu Perintah (Phase 9)' : 'Command Trigger Mode (Phase 9)'}
                </p>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  {(
                    [
                      {
                        mode: 'PREFIX_OPTIONAL' as CommandTriggerMode,
                        labelId: 'Tanpa / Dengan Prefix',
                        labelEn: 'Prefix Optional (Default)',
                      },
                      {
                        mode: 'PREFIX_REQUIRED' as CommandTriggerMode,
                        labelId: 'Wajib Pakai Prefix',
                        labelEn: 'Prefix Required',
                      },
                    ] as const
                  ).map((item) => {
                    const active = (config.commandTriggerMode ?? 'PREFIX_OPTIONAL') === item.mode;
                    return (
                      <button
                        key={item.mode}
                        type="button"
                        onClick={() => void onUpdateConfig({ commandTriggerMode: item.mode })}
                        className={`rounded-lg border px-2.5 py-2 font-semibold transition-colors ${
                          active
                            ? 'border-[var(--md-primary)] bg-[var(--md-primary-container)]/15 text-[var(--md-on-surface)]'
                            : 'border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]'
                        }`}
                      >
                        {lang === 'id' ? item.labelId : item.labelEn}
                      </button>
                    );
                  })}
                </div>
                <p className="text-[11px] text-[var(--md-on-surface-variant)]">
                  {lang === 'id'
                    ? 'Saat Prefix Opsional aktif, "menu", "Menu", "help", "bantuan", "stiker", "jadwal" di awal pesan dikenali tanpa memicu obrolan biasa.'
                    : 'With Prefix Optional, leading tokens like "menu", "help", "bantuan", "sticker", "schedule" trigger without false-triggering chat sentences.'}
                </p>
              </div>

              <div className="flex items-center justify-between gap-3 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2.5">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[var(--md-on-surface)]">
                    {lang === 'id' ? 'Case-Insensitive Command' : 'Case-Insensitive Command'}
                  </p>
                  <p className="text-[11px] text-[var(--md-on-surface-variant)]">
                    {lang === 'id'
                      ? 'Aktif = Menu, MENU, MeNu, #MENU tetap berjalan.'
                      : 'Enabled = Menu, MENU, MeNu, #MENU all match cleanly.'}
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={config.commandCaseInsensitive !== false}
                  onClick={() =>
                    void onUpdateConfig({
                      commandCaseInsensitive: !(config.commandCaseInsensitive !== false),
                    })
                  }
                  className={`inline-flex min-h-[32px] shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold ${
                    config.commandCaseInsensitive !== false
                      ? 'border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/15 text-[var(--md-primary)]'
                      : 'border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] text-[var(--md-on-surface-variant)]'
                  }`}
                >
                  <span>{config.commandCaseInsensitive !== false ? 'ON' : 'OFF'}</span>
                </button>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-medium text-[var(--md-on-surface-variant)]">
                  {lang === 'id' ? 'Prefix Command Bot Aktif' : 'Active Bot Command Prefixes'}
                </p>
                <div className="flex flex-wrap gap-2">
                  {(['.', '#', '!', '/'] as const).map((prefix) => {
                    const activePrefixes = config.commandPrefixes ?? ['.', '#', '!', '/'];
                    const enabled = activePrefixes.includes(prefix);
                    return (
                      <button
                        key={prefix}
                        type="button"
                        onClick={() => {
                          const next = enabled
                            ? activePrefixes.filter((p) => p !== prefix)
                            : [...activePrefixes, prefix];
                          if (next.length > 0 || (config.customCommandPrefix ?? '').trim()) {
                            void onUpdateConfig({ commandPrefixes: next });
                          }
                        }}
                        className={`inline-flex h-9 min-w-[44px] items-center justify-center rounded-lg border font-mono text-xs font-bold ${
                          enabled
                            ? 'border-[var(--md-primary)]/50 bg-[var(--md-primary-container)]/15 text-[var(--md-primary)]'
                            : 'border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]'
                        }`}
                      >
                        {prefix}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="custom-prefix-input"
                  className="block text-xs font-medium text-[var(--md-on-surface-variant)]"
                >
                  {lang === 'id' ? 'Custom Prefix Tambahan (Opsional)' : 'Additional Custom Prefix (Optional)'}
                </label>
                <div className="flex gap-2">
                  <input
                    id="custom-prefix-input"
                    type="text"
                    maxLength={8}
                    value={customPrefixInput}
                    onChange={(e) => setCustomPrefixInput(e.target.value)}
                    placeholder={lang === 'id' ? 'Mis. @ atau bot!' : 'e.g. @ or bot!'}
                    className="min-w-0 flex-1 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 font-mono text-xs text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const clean = customPrefixInput.replace(/\s+/g, '').slice(0, 8);
                      void onUpdateConfig({ customCommandPrefix: clean }).then(() => {
                        setCustomPrefixNote(
                          clean
                            ? lang === 'id'
                              ? `Custom prefix "${clean}" disimpan.`
                              : `Custom prefix "${clean}" saved.`
                            : lang === 'id'
                            ? 'Custom prefix dikosongkan.'
                            : 'Custom prefix cleared.'
                        );
                      });
                    }}
                    className="rounded-lg bg-[var(--md-primary-container)] px-3 py-2 text-xs font-semibold text-[var(--md-on-surface)] hover:brightness-110"
                  >
                    {lang === 'id' ? 'Simpan' : 'Save'}
                  </button>
                </div>
                {customPrefixNote && (
                  <p className="text-[11px] text-[var(--md-primary)]">{customPrefixNote}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="download-folder-input"
                  className="block text-xs font-medium text-[var(--md-on-surface-variant)]"
                >
                  {lang === 'id' ? 'Subfolder Penyimpanan Media' : 'Media Download Subfolder'}
                </label>
                <input
                  id="download-folder-input"
                  type="text"
                  value={config.downloadFolder ?? 'status_media'}
                  onChange={(e) => void onUpdateConfig({ downloadFolder: e.target.value })}
                  className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 font-mono text-xs text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
                />
              </div>
            </div>
          </section>

          {/* Auto Follow WhatsApp Channel Status & Custom Links */}
          <section className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-black/[0.08] dark:border-white/[0.08] pb-3.5">
              <div>
                <h2 className="font-display text-base font-semibold text-[var(--md-on-surface)] flex items-center gap-2">
                  <Radio className="h-4 w-4 text-[var(--md-primary)]" aria-hidden="true" />
                  <span>
                    {lang === 'id' ? 'Status Auto Follow Channel' : 'Channel Auto-Follow Status'}
                  </span>
                </h2>
                <p className="text-xs text-[var(--md-on-surface-variant)]">
                  {newsletterSnapshot
                    ? `${newsletterSnapshot.summary.completed}/${newsletterSnapshot.summary.total} COMPLETED · ${newsletterSnapshot.summary.failed} FAILED · ${newsletterSnapshot.summary.pending} PENDING`
                    : lang === 'id'
                      ? 'Memuat status channel...'
                      : 'Loading channel status...'}
                </p>
              </div>
              <button
                type="button"
                disabled={newsletterBusy}
                onClick={() => void handleRunNewsletterNow()}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[var(--md-primary)]/50 bg-[var(--md-primary-container)]/15 px-3 py-1.5 text-xs font-semibold text-[var(--md-primary)] hover:bg-[var(--md-primary-container)]/25 disabled:opacity-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${newsletterBusy ? 'animate-spin' : ''}`} aria-hidden="true" />
                <span>{lang === 'id' ? 'Follow Sekarang' : 'Run Now'}</span>
              </button>
            </div>

            <form onSubmit={(e) => void handleAddNewsletterTarget(e)} className="flex gap-2">
              <input
                type="text"
                value={newsletterTargetInput}
                onChange={(e) => setNewsletterTargetInput(e.target.value)}
                placeholder="https://whatsapp.com/channel/... atau ID channel"
                aria-label="WhatsApp Channel invite URL or JID"
                className="min-w-0 flex-1 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 font-mono text-xs text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
              />
              <button
                type="submit"
                disabled={newsletterBusy || !newsletterTargetInput.trim()}
                className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-[var(--md-primary-container)] px-3 py-2 text-xs font-semibold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-50"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{lang === 'id' ? 'Tambah' : 'Add'}</span>
              </button>
            </form>

            {newsletterFeedback && (
              <p className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-xs text-[var(--md-on-surface)]">
                {newsletterFeedback}
              </p>
            )}

            {newsletterSnapshot && newsletterSnapshot.channels.length > 0 && (
              <ul className="max-h-56 overflow-y-auto divide-y divide-black/[0.08] dark:divide-white/[0.08] rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)]">
                {newsletterSnapshot.channels.map((ch) => (
                  <li key={ch.id} className="flex items-start justify-between gap-2 px-3 py-2 text-xs">
                    <div className="min-w-0 space-y-0.5">
                      <p className="font-mono text-[11px] font-semibold text-[var(--md-on-surface)] truncate">
                        {ch.name ? `${ch.name} · ` : ''}
                        {ch.jid || ch.inviteUrl || ch.id}
                      </p>
                      <p className="text-[11px] text-[var(--md-on-surface-variant)] truncate">
                        {ch.role ? `Role: ${ch.role}` : ch.isPermanent ? 'Channel Permanen' : 'Channel Kustom'}
                        {ch.lastCheckedAtMs
                          ? ` · ${formatIndonesianDateTime(ch.lastCheckedAtMs)}`
                          : ''}
                        {ch.error ? ` · Error: ${ch.error}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span
                        className={`rounded border px-1.5 py-0.5 font-mono text-[11px] font-semibold ${
                          ch.status === 'COMPLETED'
                            ? 'border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/10 text-[var(--md-primary)]'
                            : ch.status === 'FAILED'
                              ? 'border-[#FB7185]/45 bg-[#FB7185]/10 text-[#9F1239] dark:text-[#FB7185]'
                              : 'border-[#FBBF24]/45 bg-[#FBBF24]/10 text-[#92400E] dark:text-[#FBBF24]'
                        }`}
                      >
                        {ch.status}
                      </span>
                      {!ch.isPermanent && (
                        <button
                          type="button"
                          onClick={() =>
                            setPendingDelete({
                              kind: 'newsletter',
                              id: ch.id,
                              label: ch.name || ch.inviteUrl || ch.jid || ch.id,
                            })
                          }
                          aria-label={`Remove channel ${ch.id}`}
                          className="rounded p-1 text-[var(--md-on-surface-variant)] hover:text-[#9F1239] dark:hover:text-[#FB7185]"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
      )}

      {/* Phase 11: WhatsApp Privacy Compatibility Panel */}
      {showPrivacyPanel && (
        <section className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-4 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/[0.08] dark:border-white/[0.08] pb-3.5">
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="mt-0.5 h-4 w-4 text-[var(--md-primary)]" aria-hidden="true" />
              <div>
                <h2 className="font-display text-lg font-semibold text-[var(--md-on-surface)]">
                  {lang === 'id'
                    ? 'Kompatibilitas Privasi WhatsApp (Phase 11)'
                    : 'WhatsApp Privacy Compatibility (Phase 11)'}
                </h2>
                <p className="text-xs text-[var(--md-on-surface-variant)]">
                  {lang === 'id'
                    ? 'Kontrol resmi Baileys/WhatsApp untuk presence online, last seen, centang biru (read receipts), foto profil, dan status.'
                    : 'Native Baileys/WhatsApp privacy controls for online presence, last seen, read receipts (blue ticks), profile photo, and status.'}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {privacySnapshot && (
                <span
                  className={`rounded border px-2 py-0.5 font-mono text-[11px] font-semibold ${
                    privacySnapshot.pendingSyncToServer
                      ? 'border-[#FBBF24]/45 bg-[#FBBF24]/10 text-[#92400E] dark:text-[#FBBF24]'
                      : privacySnapshot.connected
                      ? 'border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/10 text-[var(--md-primary)]'
                      : 'border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] text-[var(--md-on-surface-variant)]'
                  }`}
                >
                  {privacySnapshot.pendingSyncToServer
                    ? 'PENDING SYNC'
                    : privacySnapshot.connected
                    ? 'SYNCED TO WA'
                    : 'LOCAL CONFIG'}
                </span>
              )}
              <button
                type="button"
                disabled={privacyBusy}
                onClick={() => void handleSyncPrivacy()}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/15 px-3 py-1.5 text-xs font-semibold text-[var(--md-primary)] hover:bg-[var(--md-primary-container)]/25 disabled:opacity-50"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${privacyBusy ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span>{lang === 'id' ? 'Sinkronkan dari WA' : 'Sync from WA'}</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {/* Mark Online on Connect */}
            <div className="flex items-center justify-between gap-3 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-3.5">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[var(--md-on-surface)]">
                  {lang === 'id' ? 'Tampil Online Saat Terhubung' : 'Mark Online On Connect'}
                </p>
                <p className="mt-0.5 text-xs text-[var(--md-on-surface-variant)]">
                  {lang === 'id'
                    ? 'OFF (disarankan) = socket menjaga presence "unavailable" dan tidak memunculkan status Online terus-menerus.'
                    : 'OFF (recommended) = keeps socket presence unavailable so bot does not advertise Online constantly.'}
                </p>
              </div>
              <button
                type="button"
                role="switch"
                disabled={privacyBusy}
                aria-checked={effectivePrivacy.markOnlineOnConnect}
                onClick={() =>
                  void handleUpdatePrivacy({
                    markOnlineOnConnect: !effectivePrivacy.markOnlineOnConnect,
                  })
                }
                className={`inline-flex min-h-[36px] shrink-0 items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                  effectivePrivacy.markOnlineOnConnect
                    ? 'border-[#FBBF24]/45 bg-[#FBBF24]/15 text-[#92400E] dark:text-[#FBBF24]'
                    : 'border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/15 text-[var(--md-primary)]'
                }`}
              >
                <span>{effectivePrivacy.markOnlineOnConnect ? 'ONLINE' : 'OFF (STEALTH)'}</span>
              </button>
            </div>

            {/* Read Receipts (Blue Ticks) */}
            <div className="flex items-center justify-between gap-3 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-3.5">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[var(--md-on-surface)]">
                  {lang === 'id' ? 'Centang Biru (Read Receipts)' : 'Blue Ticks (Read Receipts)'}
                </p>
                <p className="mt-0.5 text-xs text-[var(--md-on-surface-variant)]">
                  {lang === 'id'
                    ? 'Matikan ("none") untuk menonaktifkan laporan dibaca (centang biru).'
                    : 'Set to "none" to disable blue read receipts via WhatsApp privacy settings.'}
                </p>
              </div>
              <button
                type="button"
                role="switch"
                disabled={privacyBusy}
                aria-checked={effectivePrivacy.readReceiptsPrivacy === 'all'}
                onClick={() =>
                  void handleUpdatePrivacy({
                    readReceiptsPrivacy:
                      effectivePrivacy.readReceiptsPrivacy === 'all' ? 'none' : 'all',
                  })
                }
                className={`inline-flex min-h-[36px] shrink-0 items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                  effectivePrivacy.readReceiptsPrivacy === 'none'
                    ? 'border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/15 text-[var(--md-primary)]'
                    : 'border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] text-[var(--md-on-surface)]'
                }`}
              >
                <span>
                  {effectivePrivacy.readReceiptsPrivacy === 'none'
                    ? 'NONE (GREY)'
                    : 'ALL (BLUE)'}
                </span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 text-xs">
            <label className="space-y-1.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-3">
              <span className="block font-medium text-[var(--md-on-surface-variant)]">Last Seen Privacy</span>
              <select
                disabled={privacyBusy}
                value={effectivePrivacy.lastSeenPrivacy}
                onChange={(e) =>
                  void handleUpdatePrivacy({
                    lastSeenPrivacy: e.target.value as WhatsAppPrivacyAudience,
                  })
                }
                className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-2 font-mono text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
              >
                <option value="none">none (Tidak Ada)</option>
                <option value="contacts">contacts (Kontak)</option>
                <option value="contact_blacklist">contact_blacklist</option>
                <option value="all">all (Semua)</option>
              </select>
            </label>

            <label className="space-y-1.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-3">
              <span className="block font-medium text-[var(--md-on-surface-variant)]">Online Visibility</span>
              <select
                disabled={privacyBusy}
                value={effectivePrivacy.onlinePrivacy}
                onChange={(e) =>
                  void handleUpdatePrivacy({
                    onlinePrivacy: e.target.value as WhatsAppOnlinePrivacyAudience,
                  })
                }
                className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-2 font-mono text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
              >
                <option value="match_last_seen">match_last_seen</option>
                <option value="all">all (Semua)</option>
              </select>
            </label>

            <label className="space-y-1.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-3">
              <span className="block font-medium text-[var(--md-on-surface-variant)]">Profile Photo Privacy</span>
              <select
                disabled={privacyBusy}
                value={effectivePrivacy.profilePicturePrivacy}
                onChange={(e) =>
                  void handleUpdatePrivacy({
                    profilePicturePrivacy: e.target.value as WhatsAppPrivacyAudience,
                  })
                }
                className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-2 font-mono text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
              >
                <option value="all">all (Semua)</option>
                <option value="contacts">contacts (Kontak)</option>
                <option value="contact_blacklist">contact_blacklist</option>
                <option value="none">none (Tidak Ada)</option>
              </select>
            </label>

            <label className="space-y-1.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-3">
              <span className="block font-medium text-[var(--md-on-surface-variant)]">Status / Story Privacy</span>
              <select
                disabled={privacyBusy}
                value={effectivePrivacy.statusPrivacy}
                onChange={(e) =>
                  void handleUpdatePrivacy({
                    statusPrivacy: e.target.value as WhatsAppPrivacyAudience,
                  })
                }
                className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-2 font-mono text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
              >
                <option value="contacts">contacts (Kontak)</option>
                <option value="contact_blacklist">contact_blacklist</option>
                <option value="all">all (Semua)</option>
                <option value="none">none (Tidak Ada)</option>
              </select>
            </label>
          </div>

          {privacyFeedback && (
            <p className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-xs text-[var(--md-on-surface)]">
              {privacyFeedback}
            </p>
          )}

          <div className="flex items-start gap-2.5 rounded-lg border border-[#FBBF24]/35 bg-[#FBBF24]/10 px-3.5 py-2.5 text-xs text-[var(--md-on-surface)]">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#92400E] dark:text-[#FBBF24]" aria-hidden="true" />
            <div className="space-y-1">
              <p className="font-semibold text-[#92400E] dark:text-[#FBBF24]">
                {lang === 'id'
                  ? 'Batasan Protokol WhatsApp (Delivery Receipt / Centang Dua Abu-Abu)'
                  : 'WhatsApp Protocol Boundary (Delivery Receipts / Double Grey Tick)'}
              </p>
              <p className="text-[11px] leading-relaxed text-[var(--md-on-surface-variant)]">
                {privacySnapshot?.deliveryReceiptLimitationNote ??
                  'Centang biru (Read Receipts) dapat dimatikan via privasi resmi WhatsApp, namun Delivery Receipt (centang dua abu-abu) tetap dikirim protokol WhatsApp saat socket aktif menerima pesan dan tidak dapat dipaksa menjadi centang satu tanpa memutus koneksi.'}
              </p>
            </div>
          </div>
        </section>
      )}

      {/* Group Management Center (30 Features: Batch 1-4) */}
      {activeGroup === 'group' && <GroupManagementCenterPanel lang={lang} />}
      {activeGroup === 'all' && (
        <GroupManagementCenterPanel
          lang={lang}
          compactSummaryOnly
          onOpenFullTab={() => setActiveGroup('group')}
        />
      )}

      {/* OpsToolkit: Kas & Order, Reminder Interaktif & Kesehatan HP */}
      {showOpsPanel && <OpsToolkitPanel lang={lang} />}

      {/* Backend Auto-Responder & Scheduled Tasks Manager */}
      {showAutomation && plugins && onUpsertAutoResponder && onDeleteAutoResponder && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Auto-Responder */}
          <section className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-6 space-y-4">
            <div className="flex items-center justify-between gap-2 border-b border-black/[0.08] dark:border-white/[0.08] pb-3.5">
              <div className="flex items-center gap-2">
                <Bot className="h-4 w-4 text-[var(--md-primary)]" aria-hidden="true" />
                <div>
                  <h2 className="font-display text-base font-semibold text-[var(--md-on-surface)]">
                    {lang === 'id'
                      ? `Auto-Responder Backend (${plugins.autoResponders.length})`
                      : `Backend Auto-Responders (${plugins.autoResponders.length})`}
                  </h2>
                  <p className="text-xs text-[var(--md-on-surface-variant)]">
                    {lang === 'id'
                      ? 'Mendukung variabel {pengirim}, {jam}, {hari}, {tanggal} & perintah #responder.'
                      : 'Supports {pengirim}, {jam}, {hari}, {tanggal} variables & #responder command.'}
                  </p>
                </div>
              </div>
            </div>

            <form onSubmit={(e) => void handleCreateAutoResponder(e)} className="space-y-2.5 text-xs">
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                <input
                  type="text"
                  value={ruleName}
                  onChange={(e) => setRuleName(e.target.value)}
                  placeholder={lang === 'id' ? 'Nama rule (opsional)' : 'Rule name'}
                  className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
                />
                <select
                  value={ruleMatchMode}
                  onChange={(e) => setRuleMatchMode(e.target.value as ServerAutoResponderMatchMode)}
                  className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 font-mono text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
                >
                  <option value="CONTAINS">CONTAINS</option>
                  <option value="EXACT">EXACT</option>
                  <option value="STARTS_WITH">STARTS_WITH</option>
                  <option value="REGEX">REGEX</option>
                </select>
                <input
                  type="text"
                  required
                  value={rulePattern}
                  onChange={(e) => setRulePattern(e.target.value)}
                  placeholder={lang === 'id' ? 'Kata kunci (mis. halo)' : 'Keyword (e.g. hello)'}
                  className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 font-mono text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
                />
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  required
                  value={ruleReplyText}
                  onChange={(e) => setRuleReplyText(e.target.value)}
                  placeholder={
                    lang === 'id'
                      ? 'Balasan otomatis (mis. Halo {pengirim}, pesan diterima jam {jam})'
                      : 'Auto reply (e.g. Hi {pengirim}, received at {jam})'
                  }
                  className="min-w-0 flex-1 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
                />
                <button
                  type="submit"
                  className="inline-flex min-h-[38px] items-center gap-1 rounded-lg bg-[var(--md-primary-container)] px-3.5 py-2 font-semibold text-[var(--md-on-surface)] hover:brightness-110"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{lang === 'id' ? 'Tambah' : 'Add'}</span>
                </button>
              </div>
            </form>

            {plugins.autoResponders.length === 0 ? (
              <p className="rounded-lg border border-dashed border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] py-5 text-center text-xs text-[var(--md-on-surface-variant)]">
                {lang === 'id'
                  ? 'Belum ada aturan Auto-Responder aktif.'
                  : 'No Auto-Responder rules yet.'}
              </p>
            ) : (
              <ul className="divide-y divide-black/[0.08] dark:divide-white/[0.08] rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)]">
                {plugins.autoResponders.map((rule) => (
                  <li key={rule.id} className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs">
                    <div className="min-w-0">
                      <p className="font-semibold text-[var(--md-on-surface)] truncate">
                        {rule.name}{' '}
                        <span className="font-mono text-[11px] text-[var(--md-primary)]">
                          [{rule.matchMode}] &ldquo;{rule.pattern}&rdquo;
                        </span>
                      </p>
                      <p className="text-[var(--md-on-surface-variant)] truncate">
                        → {rule.replyText} ({rule.hitCount}x)
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          void onUpsertAutoResponder({
                            id: rule.id,
                            name: rule.name,
                            matchMode: rule.matchMode,
                            pattern: rule.pattern,
                            caseSensitive: rule.caseSensitive,
                            replyText: rule.replyText,
                            cooldownSeconds: rule.cooldownSeconds,
                            ignoreGroups: rule.ignoreGroups,
                            enabled: !rule.enabled,
                          })
                        }
                        className={`rounded border px-2 py-0.5 font-mono text-[11px] ${
                          rule.enabled
                            ? 'border-[var(--md-primary)]/50 bg-[var(--md-primary-container)]/10 text-[var(--md-primary)]'
                            : 'border-black/[0.08] dark:border-white/[0.08] text-[var(--md-on-surface-variant)]'
                        }`}
                      >
                        {rule.enabled ? 'ON' : 'OFF'}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setPendingDelete({
                            kind: 'responder',
                            id: rule.id,
                            label: rule.name || rule.pattern,
                          })
                        }
                        aria-label={`Delete rule ${rule.name}`}
                        className="rounded p-1 text-[var(--md-on-surface-variant)] hover:text-[#9F1239] dark:hover:text-[#FB7185]"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Scheduled Tasks */}
          {onUpsertScheduledTask && onDeleteScheduledTask && (
            <section className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-6 space-y-4">
              <div className="flex items-center justify-between gap-2 border-b border-black/[0.08] dark:border-white/[0.08] pb-3.5">
                <div className="flex items-center gap-2">
                  <Clock className="h-4 w-4 text-[var(--md-primary)]" aria-hidden="true" />
                  <div>
                    <h2 className="font-display text-base font-semibold text-[var(--md-on-surface)]">
                      {lang === 'id'
                        ? `Jadwal Otomatis (${plugins.scheduledTasks.length})`
                        : `Scheduled Broadcasts (${plugins.scheduledTasks.length})`}
                    </h2>
                    <p className="text-xs text-[var(--md-on-surface-variant)]">
                      {lang === 'id'
                        ? 'Kirim story (status@broadcast) atau pesan chat berkala dengan jam tenang.'
                        : 'Periodic story (status@broadcast) or chat message tasks with quiet hours.'}
                    </p>
                  </div>
                </div>
              </div>

              <form onSubmit={(e) => void handleCreateScheduledTask(e)} className="space-y-2.5 text-xs">
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <input
                    type="text"
                    value={taskTitle}
                    onChange={(e) => setTaskTitle(e.target.value)}
                    placeholder={lang === 'id' ? 'Judul jadwal' : 'Task title'}
                    className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
                  />
                  <input
                    type="text"
                    value={taskTargetJid}
                    onChange={(e) => setTaskTargetJid(e.target.value)}
                    placeholder="status@broadcast"
                    className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 font-mono text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
                  />
                  <input
                    type="number"
                    min={1}
                    max={1440}
                    value={taskIntervalMinutes}
                    onChange={(e) => setTaskIntervalMinutes(Number(e.target.value))}
                    placeholder="Menit"
                    className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 font-mono text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
                  />
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    required
                    value={taskMessagePayload}
                    onChange={(e) => setTaskMessagePayload(e.target.value)}
                    placeholder={lang === 'id' ? 'Isi pesan terjadwal…' : 'Scheduled message text…'}
                    className="min-w-0 flex-1 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="inline-flex min-h-[38px] items-center gap-1 rounded-lg bg-[var(--md-primary-container)] px-3.5 py-2 font-semibold text-[var(--md-on-surface)] hover:brightness-110"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{lang === 'id' ? 'Tambah' : 'Add'}</span>
                  </button>
                </div>
              </form>

              {plugins.scheduledTasks.length === 0 ? (
                <p className="rounded-lg border border-dashed border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] py-5 text-center text-xs text-[var(--md-on-surface-variant)]">
                  {lang === 'id' ? 'Belum ada jadwal aktif.' : 'No scheduled tasks yet.'}
                </p>
              ) : (
                <ul className="divide-y divide-black/[0.08] dark:divide-white/[0.08] rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)]">
                  {plugins.scheduledTasks.map((task) => (
                    <li key={task.id} className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs">
                      <div className="min-w-0">
                        <p className="font-semibold text-[var(--md-on-surface)] truncate">
                          {task.title}{' '}
                          <span className="font-mono text-[11px] text-[var(--md-primary)]">
                            /{task.intervalMinutes}m → {task.targetJid}
                          </span>
                        </p>
                        <p className="text-[var(--md-on-surface-variant)] truncate">{task.messagePayload}</p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            void onUpsertScheduledTask({
                              id: task.id,
                              title: task.title,
                              targetJid: task.targetJid,
                              messagePayload: task.messagePayload,
                              intervalMinutes: task.intervalMinutes,
                              quietHoursEnabled: task.quietHoursEnabled,
                              quietStart: task.quietStart,
                              quietEnd: task.quietEnd,
                              enabled: !task.enabled,
                            })
                          }
                          className={`rounded border px-2 py-0.5 font-mono text-[11px] ${
                            task.enabled
                              ? 'border-[var(--md-primary)]/50 bg-[var(--md-primary-container)]/10 text-[var(--md-primary)]'
                              : 'border-black/[0.08] dark:border-white/[0.08] text-[var(--md-on-surface-variant)]'
                          }`}
                        >
                          {task.enabled ? 'ON' : 'OFF'}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setPendingDelete({
                              kind: 'task',
                              id: task.id,
                              label: task.title || task.targetJid,
                            })
                          }
                          aria-label={`Delete task ${task.title}`}
                          className="rounded p-1 text-[var(--md-on-surface-variant)] hover:text-[#9F1239] dark:hover:text-[#FB7185]"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}
        </div>
      )}

      {/* Bot Command Console */}
      {showCommands && (
      <section className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-4 sm:p-6 space-y-4">
        <div className="flex flex-col gap-3 border-b border-black/[0.08] dark:border-white/[0.08] pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5">
            <Terminal className="h-4 w-4 text-[var(--md-primary)]" aria-hidden="true" />
            <div>
              <h2 className="font-display text-lg font-semibold text-[var(--md-on-surface)]">
                {lang === 'id'
                  ? 'Command Manager WA AGENT'
                  : 'WA AGENT Command Manager'}
              </h2>
              <p className="text-xs text-[var(--md-on-surface-variant)]">
                {lang === 'id'
                  ? 'Uji perintah bot dengan atau tanpa prefix (#menu, menu, help, bantuan, stiker, jadwal, #status, #afk).'
                  : 'Test bot commands with or without prefixes (#menu, menu, help, bantuan, sticker, schedule, #status, #afk).'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {[
              '#menu',
              '#fitur',
              '#status',
              '#afk',
              '#rekap hari',
              '#absen Harian',
              '#cekabsen',
              '#bukagrup',
              '#tutupgrup',
              '#resetwarn',
              '#prioritas list',
              '#tujuan status',
              '#responder list',
            ].map((cmd) => (
              <button
                key={cmd}
                type="button"
                onClick={() => {
                  setCommandInput(cmd);
                  void handleRunCommand(cmd);
                }}
                className="rounded-md border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-1 font-mono text-xs text-[var(--md-primary)] hover:border-[var(--md-primary)] cursor-pointer"
              >
                {cmd}
              </button>
            ))}
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleRunCommand(commandInput);
          }}
          className="flex flex-col gap-2 sm:flex-row"
        >
          <input
            type="text"
            value={commandInput}
            onChange={(e) => setCommandInput(e.target.value)}
            placeholder="#menu"
            aria-label="Bot command input"
            className="flex-1 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 font-mono text-xs text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
          />
          <button
            type="submit"
            className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg bg-[var(--md-primary-container)] px-4 py-2 text-xs font-semibold text-[var(--md-on-surface)] hover:brightness-110"
          >
            <Send className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{lang === 'id' ? 'Jalankan Perintah' : 'Run Command'}</span>
          </button>
        </form>

        {commandResult && (
          <pre className="overflow-x-auto rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-4 font-mono text-xs leading-relaxed text-[var(--md-on-surface)]">
            <code>{commandResult.output}</code>
          </pre>
        )}

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3 text-xs">
          {[
            {
              cmd: '#status & #set [fitur] [on|off]',
              desc:
                lang === 'id'
                  ? 'Cek status lengkap & toggle fitur langsung dari chat owner (antidelete, antiedit, autoread, viewonce, testbutton, dll.)'
                  : 'Inspect runtime stats and toggle bot features from owner chat',
            },
            {
              cmd: '#testbutton & #testbutton diag',
              desc:
                lang === 'id'
                  ? 'Uji coba terisolasi Native Quick Reply (saat nativeQuickReplyTestEnabled=true) & cek diagnostik konfigurasi aman'
                  : 'Run isolated Native Quick Reply test (when enabled) or inspect safe config diagnostics',
            },
            {
              cmd: '#prioritas [add|del|list] [nomor]',
              desc:
                lang === 'id'
                  ? 'Kelola nomor prioritas; chat personal, story, anti-delete & anti-edit otomatis diteruskan'
                  : 'Manage priority contacts for automatic personal chat, story, anti-delete & anti-edit forwarding',
            },
            {
              cmd: '#tujuan [self|listgrup|nomor|jid]',
              desc:
                lang === 'id'
                  ? 'Ubah tujuan penerusan semua fitur ke chat pribadi, grup tertentu, atau nomor lain'
                  : 'Redirect all plugin forwards to owner self chat, specific group, or target phone number',
            },
            {
              cmd: '#s / #sticker & #toimg',
              desc:
                lang === 'id'
                  ? 'Ubah gambar/video/GIF menjadi stiker WhatsApp WebP 512×512 atau konversi stiker ke PNG'
                  : 'Convert image/video/GIF into 512×512 WebP WhatsApp stickers or convert sticker to PNG',
            },
            {
              cmd: '#brat & #bratvideo [teks]',
              desc:
                lang === 'id'
                  ? 'Buat stiker teks Brat statis (tambah --green untuk hijau) atau Brat Video animasi kata-per-kata'
                  : 'Generate static Brat text stickers (--green supported) or animated word-by-word Brat Video stickers',
            },
            {
              cmd: '#self & #public',
              desc:
                lang === 'id'
                  ? 'Batasi bot khusus akun owner terhubung (SELF) atau buka perintah publik (PUBLIC) dari chat owner'
                  : 'Switch between owner-only SELF mode and PUBLIC command access directly from owner chat',
            },
            {
              cmd: '#sa / #stickeraudio [judul]',
              desc:
                lang === 'id'
                  ? 'Sticker Audio Maker: ubah audio, voice note, atau video menjadi kartu Audio Sticker OGG/MP3 atau stiker WebP (--webp / --audio / --mp3)'
                  : 'Sticker Audio Maker: convert audio, voice note, or video into Audio Sticker card OGG/MP3 or WebP sticker (--webp / --audio / --mp3)',
            },
            {
              cmd: '#pdf / #topdf [judul]',
              desc:
                lang === 'id'
                  ? 'Konversi gambar atau dokumen (.docx, .xlsx, .xls, .txt, .csv, .md) menjadi PDF siap unduh & kirim balik via WhatsApp'
                  : 'Convert replied image or document (.docx, .xlsx, .xls, .txt, .csv, .md) into a downloadable PDF sent back via WhatsApp',
            },
            {
              cmd: '#whitelist / #blacklist / #responder',
              desc:
                lang === 'id'
                  ? 'Kelola filter whitelist/blacklist & rule auto-responder langsung dari chat owner'
                  : 'Manage whitelist/blacklist filters and auto-responder rules remotely from owner chat',
            },
            {
              cmd: '#poststory [teks] | [nomor]',
              desc:
                lang === 'id'
                  ? 'Membuat story teks/foto/video/audio ke semua atau kontak target'
                  : 'Posts text/photo/video/audio story to all or targeted contacts',
            },
            {
              cmd: '#menu / !ping / #lang [id|en]',
              desc:
                lang === 'id'
                  ? 'Menu perintah lengkap, cek koneksi/uptime, dan ganti bahasa bot'
                  : 'Displays full command menu, runtime latency/uptime check, and language switch',
            },
            {
              cmd: '#afk [alasan|off]',
              desc:
                lang === 'id'
                  ? 'Aktifkan/matikan mode AFK auto-reply saat sedang sibuk'
                  : 'Toggle AFK auto-reply mode with optional reason',
            },
            {
              cmd: '#catat masuk|keluar [nominal] [note]',
              desc:
                lang === 'id'
                  ? 'Catat pemasukan/pengeluaran kas & order (#rekap untuk laporan)'
                  : 'Log cashbook income/expense (#rekap for summary)',
            },
            {
              cmd: '#absen [judul] / #cekabsen',
              desc:
                lang === 'id'
                  ? 'Buat absen interaktif di grup (anggota balas "Hadir" untuk tercatat)'
                  : 'Start interactive group attendance (members reply "Hadir")',
            },
            {
              cmd: '#bukagrup / #tutupgrup / #resetwarn',
              desc:
                lang === 'id'
                  ? 'Kontrol cepat status grup & reset peringatan pelanggaran'
                  : 'Quickly open/close group chat and reset group warnings',
            },
            {
              cmd: '#tagall / #hidetag / #poll / #pin / #groupstats',
              desc:
                lang === 'id'
                  ? 'Group Automation Suite 30 fitur: mention semua/admin, polling, pin pesan, moderasi grup, auto-reply/react & analitik'
                  : '30-feature Group Automation Suite: mention all/admins, polls, pin, moderation, auto-reply/react & analytics',
            },
          ].map((item) => (
            <div
              key={item.cmd}
              className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)]/80 p-3 space-y-1"
            >
              <p className="font-mono font-semibold text-[var(--md-primary)]">{item.cmd}</p>
              <p className="text-[11px] leading-relaxed text-[var(--md-on-surface-variant)]">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>
      )}

      <ConfirmActionModal
        open={Boolean(pendingDelete)}
        title={
          pendingDelete?.kind === 'newsletter'
            ? 'Hapus Target Channel?'
            : pendingDelete?.kind === 'responder'
            ? 'Hapus Aturan Auto-Responder?'
            : 'Hapus Jadwal Otomatis?'
        }
        description={
          pendingDelete
            ? `"${pendingDelete.label}" akan dihapus dari konfigurasi bot aktif.`
            : ''
        }
        confirmLabel="Ya, Hapus"
        busy={deleteBusy}
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => {
          if (!pendingDelete) return;
          void (async () => {
            setDeleteBusy(true);
            try {
              if (pendingDelete.kind === 'newsletter') {
                await handleRemoveNewsletterTarget(pendingDelete.id);
              } else if (pendingDelete.kind === 'responder' && onDeleteAutoResponder) {
                await onDeleteAutoResponder(pendingDelete.id);
              } else if (pendingDelete.kind === 'task' && onDeleteScheduledTask) {
                await onDeleteScheduledTask(pendingDelete.id);
              }
              setPendingDelete(null);
            } finally {
              setDeleteBusy(false);
            }
          })();
        }}
      />
    </div>
  );
};
