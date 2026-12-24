import React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import type {
  AnalyticsSnapshot,
  AutoReadStoryConfig,
  BotLogEntry,
  BotRuntimeInfo,
  PluginRegistrySnapshot,
  SystemMonitorSnapshot,
} from '../core/autoReadStoryTypes';
import {
  AUTOREADSTORY_SOURCE_REPO,
  formatPhoneWithSensor,
} from '../core/botBridge';
import { controlApiClient } from '../core/controlApiClient';
import type {
  AiProviderPublicSettings,
  PersonalReminderTodoSnapshot,
  PersonalVaultSnapshot,
  PrivateForwarderSnapshot,
  SystemOpsSummarySnapshot,
} from '../core/autoReadStoryTypes';
import {
  DEFAULT_CORE_PREFERENCES,
  type CoreUiPreferences,
  type ExperienceMode,
  type TechnicalDrawerTab,
} from '../core/corePreferences';
import {
  formatInstalledVersionLabel,
  getInstalledAppVersionInfo,
  getReleaseChannelLabel,
  isPreReleaseVersion,
  type ReleaseCheckResult,
} from '../core/releaseNotifier';
import type { BackgroundReliabilityStatus } from '../core/reliabilityBridge';
import type { LocalRuntimeStatusPayload } from '../core/apiBase';
import { UI_COPY } from '../core/i18n';
import { formatIndonesianDateTime, formatIndonesianTimeOnly } from '../core/timeFormat';
import {
  hasPersistedBotSession,
  isIntentionalBotStop,
  isStartBotButtonDisabled,
  resolveAuthSessionDisplay,
  shouldShowDisconnectAlertBanner,
} from '../core/authSessionViewModel';
import type { PluginRegistryLoadState } from '../core/backendReliability';
import { AppMark } from './AppMark';
import { BotConnectionStateBadge, PulseStatusDot } from './StatusPrimitives';
import type { SystemControlTab } from './SystemControlView';
import {
  Activity,
  AlertTriangle,
  BellRing,
  Blocks,
  CheckCircle2,
  Compass,
  Cpu,
  Download,
  ExternalLink,
  Eye,
  FolderLock,
  GitBranch,
  Globe,
  Heart,
  Info,
  LifeBuoy,
  Lock,
  Package,
  PhoneOff,
  Play,
  QrCode,
  Radio,
  RotateCw,
  ScrollText,
  Send,
  Settings,
  ShieldBan,
  ShieldCheck,
  Sliders,
  Square,
  Thermometer,
  WifiOff,
  XCircle,
} from 'lucide-react';

interface BotDashboardViewProps {
  info: BotRuntimeInfo;
  infoHydrated?: boolean;
  config: AutoReadStoryConfig;
  logs: BotLogEntry[];
  busy: boolean;
  backendReachable?: boolean;
  wsConnected?: boolean;
  localRuntimeStatus?: LocalRuntimeStatusPayload | null;
  systemMonitor?: SystemMonitorSnapshot | null;
  analyticsSnapshot?: AnalyticsSnapshot | null;
  pluginSnapshot?: PluginRegistrySnapshot | null;
  pluginRegistryState?: PluginRegistryLoadState | null;
  onRetryPluginRegistry?: () => void;
  preferences?: CoreUiPreferences;
  onChangeExperienceMode?: (mode: ExperienceMode) => void;
  onOpenTechnicalDrawer?: (tab?: TechnicalDrawerTab) => void;
  onOpenSystemControlTab?: (tab: SystemControlTab) => void;
  onRestartLocalRuntime?: () => void;
  onStart: () => void;
  onStop: () => void;
  onReconnect: () => void;
  pairingSuccessNotice?: string | null;
  onDismissPairingSuccessNotice?: () => void;
  releaseStatus?: ReleaseCheckResult | null;
  reliabilityStatus?: BackgroundReliabilityStatus | null;
  onOpenWelcome?: () => void;
  onOpenBackgroundSetup?: () => void;
  onNavigate: (
    section:
      | 'pairing'
      | 'features'
      | 'lists'
      | 'post-story'
      | 'contacts'
      | 'plugins-ecosystem'
      | 'routing-control'
      | 'private-forwarder'
      | 'scheduler-broadcast'
      | 'personal-reminders'
      | 'personal-vault'
      | 'qr-pdf-tools'
      | 'system-control'
      | 'logs'
      | 'architecture'
      | 'github'
  ) => void;
}

export const BotDashboardView: React.FC<BotDashboardViewProps> = ({
  info,
  infoHydrated = true,
  config,
  logs,
  busy,
  backendReachable = true,
  wsConnected = false,
  localRuntimeStatus = null,
  systemMonitor = null,
  analyticsSnapshot = null,
  pluginSnapshot = null,
  pluginRegistryState = null,
  onRetryPluginRegistry,
  preferences = DEFAULT_CORE_PREFERENCES,
  onChangeExperienceMode,
  onOpenTechnicalDrawer,
  onOpenSystemControlTab,
  onRestartLocalRuntime,
  onStart,
  onStop,
  onReconnect,
  pairingSuccessNotice = null,
  onDismissPairingSuccessNotice,
  releaseStatus = null,
  reliabilityStatus = null,
  onOpenBackgroundSetup,
  onNavigate,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const lang = config.language;
  const isId = lang === 'id';
  const copy = UI_COPY[lang];
  const installedInfo = React.useMemo(() => getInstalledAppVersionInfo(), []);
  const isPrerelease = isPreReleaseVersion(installedInfo.versionName);
  const releaseChannel = getReleaseChannelLabel(installedInfo.versionName);
  const [nowMs, setNowMs] = React.useState(() => Date.now());
  const [opsSummary, setOpsSummary] = React.useState<SystemOpsSummarySnapshot | null>(null);
  const [recoveringOps, setRecoveringOps] = React.useState(false);
  const [opsFeedback, setOpsFeedback] = React.useState<string | null>(null);
  const [readinessData, setReadinessData] = React.useState<{
    forwarder: PrivateForwarderSnapshot | null;
    ai: AiProviderPublicSettings | null;
    reminders: PersonalReminderTodoSnapshot | null;
    vault: PersonalVaultSnapshot | null;
  }>({
    forwarder: null,
    ai: null,
    reminders: null,
    vault: null,
  });

  const refreshOpsSummary = React.useCallback(async () => {
    if (info.isMock || !backendReachable) return;
    try {
      const next = await controlApiClient.getSystemOpsSummary();
      setOpsSummary(next);
    } catch {
      // Non-fatal summary probe
    }
  }, [info.isMock, backendReachable]);

  React.useEffect(() => {
    if (info.isMock || !backendReachable) return;
    let active = true;
    const controller = new AbortController();
    const signalInit = { signal: controller.signal };
    void Promise.all([
      controlApiClient.getPrivateForwarder(signalInit).catch(() => null),
      controlApiClient.getAiSettings(signalInit).catch(() => null),
      controlApiClient.getPersonalReminders(signalInit).catch(() => null),
      controlApiClient.getPersonalVault(undefined, signalInit).catch(() => null),
      controlApiClient.getSystemOpsSummary(signalInit).catch(() => null),
    ]).then(([forwarder, ai, reminders, vault, ops]) => {
      if (!active || controller.signal.aborted) return;
      setReadinessData({ forwarder, ai, reminders, vault });
      if (ops) setOpsSummary(ops);
    });
    return () => {
      active = false;
      const err = new Error('BotDashboardView unmounted');
      err.name = 'AbortError';
      controller.abort(err);
    };
  }, [info.isMock, info.botId, backendReachable]);

  React.useEffect(() => {
    if (info.connectionState !== 'CONNECTED' || !info.uptimeMs) return;
    let timer: number | null = null;
    const syncTick = () => setNowMs(Date.now());
    const startIfVisible = () => {
      if (timer !== null) {
        window.clearInterval(timer);
        timer = null;
      }
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      syncTick();
      timer = window.setInterval(syncTick, 1000);
    };
    startIfVisible();
    const onVisibilityChange = () => startIfVisible();
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', onVisibilityChange);
    }
    return () => {
      if (timer !== null) window.clearInterval(timer);
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', onVisibilityChange);
      }
    };
  }, [info.connectionState, info.uptimeMs, info.lastUpdatedAtMs]);

  const liveUptimeMs =
    info.connectionState === 'CONNECTED' && info.uptimeMs
      ? info.uptimeMs + Math.max(0, nowMs - info.lastUpdatedAtMs)
      : 0;

  const isRunning =
    info.connectionState === 'CONNECTED' ||
    info.connectionState === 'CONNECTING' ||
    info.connectionState === 'QR_REQUIRED' ||
    info.connectionState === 'PAIRING_CODE_REQUIRED' ||
    info.connectionState === 'RECONNECTING' ||
    info.connectionState === 'NETWORK_OFFLINE' ||
    info.unifiedConnectionState === 'SESSION_RESTORING';

  const activeBotLabel = info.botLabel || 'Bot Utama';
  const botOperational = Boolean(
    info.botOperational ?? (info.connectionState === 'CONNECTED' && info.messageListenerAttached !== false)
  );
  const hostStateUpper = String(localRuntimeStatus?.state ?? '').toUpperCase();
  const runtimeLifecycleLabel = info.isMock
    ? 'MOCK_PREVIEW'
    : !backendReachable
      ? hostStateUpper === 'RESTARTING' || hostStateUpper === 'STARTING' || hostStateUpper === 'ERROR'
        ? hostStateUpper
        : 'OFFLINE'
      : 'RUNTIME READY';
  const botOperationalLabel =
    info.connectionState === 'CONNECTED'
      ? botOperational
        ? 'BOT OPERATIONAL'
        : 'LISTENER SYNCING'
      : info.connectionState;

  const maskedConnectedPhone = info.connectedPhone
    ? formatPhoneWithSensor(info.connectedPhone, config.sensorNomor)
    : copy.dashboard.notConnected;

  const powerThermal = info.powerThermal;
  const activeBatteryMode = powerThermal?.batteryMode ?? config.batteryMode ?? 'BALANCED';
  const thermalState = powerThermal?.thermalState ?? 'NORMAL';

  const plugins = pluginSnapshot?.plugins ?? [];
  const enabledPluginsCount = plugins.filter((p) => p.enabled).length;
  const erroredPlugins = plugins.filter((p) => Boolean(p.lastError));

  const hasSavedSession = hasPersistedBotSession(info);
  const authSessionDisplay = resolveAuthSessionDisplay({
    info,
    hydrated: infoHydrated,
    language: lang,
  });
  const safeStats = info?.stats ?? {
    storiesRead: 0,
    storiesLiked: 0,
    mediaDownloaded: 0,
    viewOnceCaptured: 0,
    callsRejected: 0,
    groupKicks: 0,
    storiesPosted: 0,
    messagesIn: 0,
    messagesOut: 0,
  };
  const safeEmojis = Array.isArray(config?.emojis) ? config.emojis : [];
  const safeBlackList = Array.isArray(config?.blackList) ? config.blackList : [];
  const safeWhiteList = Array.isArray(config?.whiteList) ? config.whiteList : [];
  const safeLogs = Array.isArray(logs) ? logs : [];

  const intentionalStop = isIntentionalBotStop(info);
  const showDisconnectNotice = shouldShowDisconnectAlertBanner({
    info,
    notifyDisconnect: preferences.notifyDisconnect,
    hasSavedSession,
  });

  const showPluginErrorNotice = preferences.notifyPluginError && erroredPlugins.length > 0;

  const cardPadding = preferences.compactDensity ? 'p-4 sm:p-5' : 'p-6 sm:p-7';

  const recentLogs = safeLogs.slice(0, 6);

  const featureSummary = [
    { label: 'Auto Read Status', active: config.autoReadStatus },
    { label: 'Auto Like Status', active: config.autoLikeStatus },
    { label: 'Download Media Status', active: config.downloadMediaStatus },
    { label: 'Sensor Nomor', active: config.sensorNomor },
    { label: 'Anti-Telpon', active: config.antiTelpon },
    { label: 'Auto Kick Story Grup', active: config.autoKickStory },
    { label: 'View Once', active: config.viewOnce },
    { label: 'Anti-Delete Pesan', active: Boolean(config.antiDeleteMessage ?? true) },
    { label: 'Anti-Edit Pesan', active: Boolean(config.antiEditMessage ?? true) },
  ];

  // Beginner Guided Mode next-step cue
  const guidedStep = (() => {
    if (!backendReachable && !info.isMock) {
      return {
        tone: 'error' as const,
        stepLabel: isId ? 'Langkah Pemulihan' : 'Recovery Step',
        title: isId ? 'Runtime Node.js lokal belum siap' : 'Local Node.js runtime is not ready',
        desc: isId
          ? 'Tunggu beberapa detik atau buka Pusat Pemulihan / restart runtime lokal agar bot bisa terhubung.'
          : 'Wait a moment or open the Recovery Center / restart the local runtime.',
        actionLabel: onRestartLocalRuntime
          ? isId
            ? 'Restart Runtime Lokal'
            : 'Restart Local Runtime'
          : isId
          ? 'Buka Pusat Pemulihan'
          : 'Open Recovery Center',
        onAction: onRestartLocalRuntime ?? (() => onOpenSystemControlTab?.('recovery')),
      };
    }
    if (!infoHydrated && !info.isMock) {
      return {
        tone: 'emerald' as const,
        stepLabel: isId ? 'Sinkronisasi Status' : 'Syncing State',
        title: isId ? 'Memeriksa status sesi WhatsApp…' : 'Checking WhatsApp session status…',
        desc: isId
          ? 'Membaca status koneksi dan penyimpanan auth session dari runtime lokal.'
          : 'Reading connection and auth session state from the local runtime.',
        actionLabel: isId ? 'Muat Ulang Status' : 'Refresh Status',
        onAction: onReconnect,
      };
    }
    if (!hasSavedSession || info.connectionState === 'LOGGED_OUT') {
      return {
        tone: 'warning' as const,
        stepLabel: isId ? 'Langkah 1 · Tautkan Akun' : 'Step 1 · Link Account',
        title: isId ? 'Hubungkan Nomor WhatsApp Anda' : 'Link Your WhatsApp Number',
        desc: isId
          ? 'Pindai QR Code atau gunakan Pairing Code agar WA AGENT dapat membaca status, membalas chat, dan menjalankan fitur otomatis.'
          : 'Scan a QR Code or use a Pairing Code to start automating WhatsApp.',
        actionLabel: isId ? 'Buka Pairing Sekarang' : 'Open Pairing Now',
        onAction: () => onNavigate('pairing'),
      };
    }
    if (reliabilityStatus?.isNativeAndroid && !reliabilityStatus.allRequiredReady && onOpenBackgroundSetup) {
      return {
        tone: 'warning' as const,
        stepLabel: isId ? 'Langkah 2 · Stabilitas 24 Jam' : 'Step 2 · 24/7 Reliability',
        title: isId ? 'Lengkapi Izin Latar Belakang Android' : 'Complete Android Background Permissions',
        desc: isId
          ? 'Agar bot tidak dimatikan oleh sistem Android saat layar terkunci, aktifkan seluruh izin wajib.'
          : 'Enable required Android background permissions so automation stays alive.',
        actionLabel: isId ? 'Atur Izin Latar' : 'Configure Permissions',
        onAction: onOpenBackgroundSetup,
      };
    }
    if (info.connectionState === 'NETWORK_OFFLINE') {
      return {
        tone: 'warning' as const,
        stepLabel: isId ? 'Menunggu Koneksi Internet' : 'Waiting for Internet',
        title: isId
          ? 'Jaringan terputus — Sesi WhatsApp tersimpan aman'
          : 'Network offline — WhatsApp session saved safely',
        desc: isId
          ? 'Bot akan otomatis terhubung kembali begitu internet aktif tanpa perlu pairing ulang atau menekan Start Bot.'
          : 'The bot will reconnect automatically once internet returns — no re-pairing or manual Start needed.',
        actionLabel: isId ? 'Cek Jaringan & Sambung' : 'Probe & Reconnect',
        onAction: onReconnect,
      };
    }
    if (
      info.unifiedConnectionState === 'SESSION_RESTORING' ||
      info.connectionState === 'RECONNECTING' ||
      info.connectionState === 'CONNECTING'
    ) {
      const restoringSession = info.unifiedConnectionState === 'SESSION_RESTORING';
      return {
        tone: 'emerald' as const,
        stepLabel: isId ? 'Pemulihan Otomatis' : 'Automatic Recovery',
        title: restoringSession
          ? isId
            ? 'Memulihkan sesi WhatsApp tersimpan…'
            : 'Restoring saved WhatsApp session…'
          : isId
          ? 'Bot sedang menyambung ulang ke WhatsApp…'
          : 'Bot is auto-reconnecting to WhatsApp…',
        desc: isId
          ? 'Kredensial sesi valid dan tetap terlindungi. Bot akan otomatis operasional dalam beberapa detik.'
          : 'Your auth session is valid and protected. The bot will become operational automatically.',
        actionLabel: isId ? 'Reconnect Sekarang' : 'Reconnect Now',
        onAction: onReconnect,
      };
    }
    if (info.connectionState !== 'CONNECTED') {
      return {
        tone: 'emerald' as const,
        stepLabel: isId ? 'Langkah Berikutnya' : 'Next Step',
        title: isId ? 'Sesi Tersimpan — Siap Dijalankan' : 'Session Saved — Ready to Start',
        desc: isId
          ? 'Klik Start Bot untuk mengaktifkan koneksi WhatsApp, atau atur fitur auto-read dan auto-reply terlebih dahulu.'
          : 'Tap Start Bot to connect WhatsApp, or customize automation rules first.',
        actionLabel: isId ? 'Start Bot Sekarang' : 'Start Bot Now',
        onAction: onStart,
      };
    }
    return {
      tone: 'emerald' as const,
      stepLabel: isId ? 'Semua Sistem Operasional' : 'All Systems Operational',
      title: isId
        ? 'WA AGENT berjalan aktif & stabil'
        : 'WA AGENT is running actively & stably',
      desc: isId
        ? 'Pantau aktivitas nyata, pasang plugin OpenPluginHost, atau buat cadangan terenkripsi kapan saja.'
        : 'Monitor live activity, manage OpenPluginHost plugins, or create encrypted backups anytime.',
      actionLabel: isId ? 'Kelola Fitur & Perintah' : 'Configure Features',
      onAction: () => onNavigate('features'),
    };
  })();

  const fadeUp = (delay = 0) =>
    prefersReducedMotion
      ? {}
      : {
          initial: { opacity: 0, y: 10 },
          animate: { opacity: 1, y: 0 },
          transition: { duration: 0.24, delay, ease: [0.16, 1, 0.3, 1] as const },
        };

  return (
    <div className="min-w-0 w-full space-y-6">
      {/* Operational Alert Strip (Disconnect or Plugin Errors) */}
      {(showDisconnectNotice || showPluginErrorNotice) && (
        <motion.section {...fadeUp(0)} className="space-y-2.5">
          {showDisconnectNotice && (
            <div
              className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs ${
                info.connectionState === 'NETWORK_OFFLINE' || info.connectionState === 'RECONNECTING'
                  ? 'border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/10'
                  : 'border-[#F59E0B]/45 bg-[#F59E0B]/10'
              }`}
            >
              <div className="flex items-start gap-2.5 min-w-0">
                {info.connectionState === 'NETWORK_OFFLINE' ? (
                  <WifiOff className="h-4 w-4 shrink-0 text-[#92400E] dark:text-[#FBBF24] mt-0.5" />
                ) : (
                  <AlertTriangle
                    className={`h-4 w-4 shrink-0 mt-0.5 ${
                      info.connectionState === 'RECONNECTING' ? 'text-[var(--md-primary)]' : 'text-[#92400E] dark:text-[#FBBF24]'
                    }`}
                  />
                )}
                <div className="min-w-0">
                  <p
                    className={`font-semibold ${
                      info.connectionState === 'RECONNECTING' ? 'text-[var(--md-primary)]' : 'text-[#92400E] dark:text-[#FBBF24]'
                    }`}
                  >
                    {info.connectionState === 'NETWORK_OFFLINE'
                      ? isId
                        ? 'Internet terputus — sesi auth tersimpan aman'
                        : 'Internet offline — auth session preserved'
                      : info.connectionState === 'RECONNECTING'
                      ? isId
                        ? 'Koneksi WhatsApp sedang menyambung ulang otomatis'
                        : 'WhatsApp auto-reconnecting'
                      : isId
                      ? 'Koneksi WhatsApp terputus'
                      : `WhatsApp connection ${info.connectionState.toLowerCase()}`}
                  </p>
                  <p className="text-[var(--md-on-surface)]">
                    {info.connectionState === 'NETWORK_OFFLINE'
                      ? isId
                        ? 'Bot otomatis tersambung kembali saat internet aktif tanpa perlu pairing ulang.'
                        : 'Bot will reconnect automatically when internet returns without re-pairing.'
                      : info.lastReconnectReason ||
                        info.lastError ||
                        (isId
                          ? 'Sesi tetap tersimpan. Gunakan Reconnect atau buka Pusat Pemulihan jika terputus berulang.'
                          : 'Session preserved. Use Reconnect or inspect Recovery Center.')}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={onReconnect}
                  className="rounded-lg bg-[var(--md-primary-container)] px-3 py-1.5 font-semibold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-45"
                >
                  {copy.controls.reconnect}
                </button>
                {onOpenSystemControlTab && (
                  <button
                    type="button"
                    onClick={() => onOpenSystemControlTab('recovery')}
                    className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-3 py-1.5 font-medium text-[var(--md-primary)] hover:border-[var(--md-primary)]/50"
                  >
                    {isId ? 'Pusat Pemulihan' : 'Recovery Center'}
                  </button>
                )}
              </div>
            </div>
          )}

          {showPluginErrorNotice && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#F43F5E]/45 bg-[#F43F5E]/10 px-4 py-3 text-xs">
              <div className="flex items-start gap-2.5 min-w-0">
                <XCircle className="h-4 w-4 shrink-0 text-[#9F1239] dark:text-[#FB7185] mt-0.5" />
                <div className="min-w-0">
                  <p className="font-semibold text-[#9F1239] dark:text-[#FB7185]">
                    {erroredPlugins.length} {isId ? 'plugin mengalami error terisolasi' : 'plugin error(s) isolated'}
                  </p>
                  <p className="text-[var(--md-on-surface)] truncate">
                    {erroredPlugins[0]?.name}: {erroredPlugins[0]?.lastError}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onNavigate('plugins-ecosystem')}
                  className="rounded-lg border border-[#F43F5E]/45 bg-[var(--md-surface-dim)] px-3 py-1.5 font-semibold text-[#9F1239] dark:text-[#FB7185] hover:bg-[var(--md-surface-container-high)]"
                >
                  {isId ? 'Buka Plugin Host' : 'Open Plugin Host'}
                </button>
                {onOpenTechnicalDrawer && (
                  <button
                    type="button"
                    onClick={() => onOpenTechnicalDrawer('plugins')}
                    className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-3 py-1.5 font-medium text-[var(--md-primary)]"
                  >
                    {isId ? 'Detail Error' : 'Inspect'}
                  </button>
                )}
              </div>
            </div>
          )}
        </motion.section>
      )}

      {/* Hero Control Center Panel */}
      <motion.section
        {...fadeUp(0)}
        className="relative overflow-hidden rounded-[28px] lg-surface-elevated"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-28 -top-28 h-80 w-80 rounded-full blur-3xl transition-opacity duration-150"
          style={{
            backgroundColor: 'var(--md-ambient-a)',
            opacity: 'var(--md-ambient-scale, 1)',
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-28 -bottom-28 h-72 w-72 rounded-full blur-3xl transition-opacity duration-150"
          style={{
            backgroundColor: 'var(--md-ambient-b)',
            opacity: 'var(--md-ambient-scale, 1)',
          }}
        />

        <div className="relative grid grid-cols-1 items-stretch lg:grid-cols-12">
          <div className={`flex flex-col justify-between gap-5 ${cardPadding} lg:col-span-7`}>
            <div className="space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex flex-wrap items-center gap-3 min-w-0">
                  <AppMark
                    size={42}
                    glow
                    pulseActive={isRunning}
                    pulseTone={
                      info.connectionState === 'CONNECTED' && !info.isMock ? 'success' : 'warning'
                    }
                  />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--md-on-surface-variant)]">
                      <span className="font-display font-semibold tracking-tight text-[var(--md-primary)]">
                        {copy.appTitle}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="text-[var(--md-on-surface-variant)]">
                        {installedInfo.packageName}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums text-[var(--md-on-surface)]">
                        {formatInstalledVersionLabel(installedInfo)}
                      </span>
                      {isPrerelease && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-medium text-[#92400E] dark:text-[#FBBF24]">
                            {releaseChannel}
                          </span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span className="font-medium text-[var(--md-primary)]">
                        {activeBotLabel} ({botOperationalLabel})
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-[var(--md-on-surface-muted)]">
                      {copy.appSubtitle}
                    </p>
                  </div>
                </div>
              </div>

              <div className="space-y-1.5 max-w-2xl">
                <h2 className="font-display text-2xl font-bold tracking-tight text-[var(--md-on-surface)] sm:text-3xl [text-wrap:balance]">
                  {copy.dashboard.heroTitle}
                </h2>
                <p className="text-sm leading-relaxed text-[var(--md-on-surface-variant)]">
                  {copy.dashboard.heroDesc}
                </p>
              </div>

              {/* Dual-Experience Contextual Block: Beginner Guided Next Step vs Advanced Live Telemetry */}
              {preferences.experienceMode === 'BEGINNER' ? (
                <div
                  className={`rounded-[20px] p-4 flex flex-wrap items-center justify-between gap-3 ${
                    guidedStep.tone === 'error'
                      ? 'bg-[#F43F5E]/12'
                      : guidedStep.tone === 'warning'
                      ? 'bg-[#F59E0B]/12'
                      : 'bg-[var(--md-secondary-container)]/65'
                  }`}
                >
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <Compass
                      className={`h-5 w-5 shrink-0 mt-0.5 ${
                        guidedStep.tone === 'error'
                          ? 'text-[#9F1239] dark:text-[#FB7185]'
                          : guidedStep.tone === 'warning'
                          ? 'text-[#92400E] dark:text-[#FBBF24]'
                          : 'text-[var(--md-primary)]'
                      }`}
                      aria-hidden="true"
                    />
                    <div className="min-w-0 space-y-0.5">
                      <p
                        className={`text-xs font-medium ${
                          guidedStep.tone === 'error'
                            ? 'text-[#9F1239] dark:text-[#FB7185]'
                            : guidedStep.tone === 'warning'
                            ? 'text-[#92400E] dark:text-[#FBBF24]'
                            : 'text-[var(--md-primary)]'
                        }`}
                      >
                        {guidedStep.stepLabel}
                      </p>
                      <p className="text-sm font-semibold text-[var(--md-on-surface)]">{guidedStep.title}</p>
                      <p className="text-xs leading-relaxed text-[var(--md-on-surface-variant)]">{guidedStep.desc}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={guidedStep.onAction}
                    className="cuyara-btn-interactive inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-full bg-[var(--md-primary)] px-4 py-1.5 text-xs font-semibold text-[var(--md-on-primary)] hover:brightness-105 disabled:opacity-45"
                  >
                    <span>{guidedStep.actionLabel}</span>
                  </button>
                </div>
              ) : (
                <div className="rounded-[20px] bg-[var(--md-surface-dim)]/65 p-4 space-y-3 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[var(--md-primary)]">
                      {isId ? 'Telemetri teknis' : 'Technical telemetry'}
                    </span>
                    {onOpenTechnicalDrawer && (
                      <div className="flex flex-wrap items-center gap-1.5 font-mono text-[11px]">
                        {(['runtime', 'whatsapp', 'plugins', 'bridge'] as const).map((tabKey) => (
                          <button
                            key={tabKey}
                            type="button"
                            onClick={() => onOpenTechnicalDrawer(tabKey)}
                            className="rounded-full bg-[var(--md-surface-container-high)]/85 px-2.5 py-0.5 text-[var(--md-on-surface-variant)] hover:bg-[var(--md-secondary-container)] hover:text-[var(--md-on-secondary-container)]"
                          >
                            {tabKey}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 font-mono text-[11px]">
                    <div className="rounded-[14px] bg-[var(--md-surface-container)]/75 px-3 py-2">
                      <p className="text-[11px] font-sans text-[var(--md-on-surface-variant)]">Node RSS / Heap</p>
                      <p className="mt-0.5 font-semibold text-[var(--md-on-surface)] tabular-nums">
                        {systemMonitor
                          ? `${systemMonitor.memoryRssMb}/${systemMonitor.heapUsedMb} MB`
                          : '--'}
                      </p>
                    </div>
                    <div className="rounded-[14px] bg-[var(--md-surface-container)]/75 px-3 py-2">
                      <div className="flex items-center justify-between gap-1">
                        <p className="text-[11px] font-sans text-[var(--md-on-surface-variant)]">OpenPluginHost</p>
                        {pluginRegistryState?.status === 'ERROR' && onRetryPluginRegistry ? (
                          <button
                            type="button"
                            onClick={onRetryPluginRegistry}
                            className="text-[11px] text-[var(--md-primary)] underline hover:text-[var(--md-on-primary-container)]"
                          >
                            {isId ? 'Coba lagi' : 'Retry'}
                          </button>
                        ) : null}
                      </div>
                      {pluginRegistryState?.status === 'ERROR' && !pluginSnapshot ? (
                        <p
                          className="mt-0.5 font-semibold text-[#9F1239] dark:text-[#FB7185] truncate"
                          title={pluginRegistryState.errorMessage || undefined}
                        >
                          {isId ? 'Gagal dimuat' : 'Load error'}
                        </p>
                      ) : !pluginSnapshot &&
                        !info.isMock &&
                        (pluginRegistryState?.status === 'LOADING' ||
                          pluginRegistryState?.status === 'IDLE') ? (
                        <p className="mt-0.5 font-semibold text-[#92400E] dark:text-[#FBBF24]">
                          {isId ? 'Memuat...' : 'Loading...'}
                        </p>
                      ) : (
                        <p
                          className={`mt-0.5 font-semibold tabular-nums ${
                            pluginRegistryState?.status === 'ERROR'
                              ? 'text-[#92400E] dark:text-[#FBBF24]'
                              : 'text-[var(--md-primary)]'
                          }`}
                          title={
                            pluginRegistryState?.status === 'ERROR'
                              ? pluginRegistryState.errorMessage || undefined
                              : undefined
                          }
                        >
                          {enabledPluginsCount}/{plugins.length} on
                          {erroredPlugins.length > 0 ? (
                            <span className="text-[#9F1239] dark:text-[#FB7185]"> · {erroredPlugins.length} err</span>
                          ) : null}
                          {pluginRegistryState?.status === 'ERROR' ? (
                            <span className="text-[#9F1239] dark:text-[#FB7185]"> · stale</span>
                          ) : null}
                        </p>
                      )}
                    </div>
                    <div className="rounded-[14px] bg-[var(--md-surface-container)]/75 px-3 py-2">
                      <p className="text-[11px] font-sans text-[var(--md-on-surface-variant)]">Total Observed</p>
                      <p className="mt-0.5 font-semibold text-[var(--md-primary)] tabular-nums">
                        {analyticsSnapshot
                          ? `${analyticsSnapshot.messagesIn}in/${analyticsSnapshot.storiesRead}st`
                          : `${safeStats.messagesIn ?? 0}in/${safeStats.storiesRead}st`}
                      </p>
                    </div>
                    <div className="rounded-[14px] bg-[var(--md-surface-container)]/75 px-3 py-2">
                      <p className="text-[11px] font-sans text-[var(--md-on-surface-variant)]">WS / Reconnect</p>
                      <p className="mt-0.5 font-semibold text-[var(--md-on-surface)] tabular-nums">
                        {wsConnected ? 'WS ON' : 'POLL'} · {info.reconnectAttempts ?? 0}x
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* Scannable 3-layer status strip: App/Backend vs Background Service vs Power/Thermal */}
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 text-xs">
                <div className="rounded-[18px] bg-[var(--md-surface-dim)]/65 px-3.5 py-2.5">
                  <p className="text-[11px] font-medium text-[var(--md-on-surface-variant)]">
                    {lang === 'id' ? 'Runtime Node.js' : 'Node.js Runtime'}
                  </p>
                  <p
                    className={`mt-0.5 text-xs font-semibold tabular-nums ${
                      info.isMock
                        ? 'text-[#92400E] dark:text-[#FBBF24]'
                        : backendReachable
                        ? 'text-[#065F46] dark:text-[#34D399]'
                        : hostStateUpper === 'RESTARTING' || hostStateUpper === 'STARTING'
                        ? 'text-[#92400E] dark:text-[#FBBF24]'
                        : 'text-[#9F1239] dark:text-[#FB7185]'
                    }`}
                  >
                    {info.isMock
                      ? 'Mock Preview'
                      : backendReachable
                      ? `${runtimeLifecycleLabel} · ${wsConnected ? 'WS Live' : 'Polling'}`
                      : runtimeLifecycleLabel}
                  </p>
                  <p className="mt-0.5 truncate text-[11px] text-[var(--md-on-surface-muted)] tabular-nums">
                    WA: {info.connectionState}
                    {localRuntimeStatus?.instanceId
                      ? ` · ${localRuntimeStatus.instanceId.slice(-8)}`
                      : localRuntimeStatus?.state
                      ? ` · Host ${localRuntimeStatus.state}`
                      : ''}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={onOpenBackgroundSetup}
                  className="rounded-[18px] bg-[var(--md-surface-dim)]/65 px-3.5 py-2.5 text-left hover:bg-[var(--md-surface-container-high)]/75 transition-colors"
                >
                  <p className="text-[11px] font-medium text-[var(--md-on-surface-variant)]">
                    {lang === 'id' ? 'Izin Latar' : 'Background Guard'}
                  </p>
                  <p
                    className={`mt-0.5 text-xs font-semibold tabular-nums ${
                      reliabilityStatus?.allRequiredReady ? 'text-[#065F46] dark:text-[#34D399]' : 'text-[#92400E] dark:text-[#FBBF24]'
                    }`}
                  >
                    {reliabilityStatus?.allRequiredReady
                      ? lang === 'id'
                        ? 'Siap (3/3 Wajib)'
                        : 'Ready (3/3 Required)'
                      : lang === 'id'
                      ? 'Perlu Konfigurasi'
                      : 'Setup Required'}
                  </p>
                  <p className="mt-0.5 truncate text-[11px] text-[var(--md-on-surface-muted)]">
                    {lang === 'id' ? 'Ketuk untuk cek izin' : 'Tap to inspect'}
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate('system-control')}
                  className="rounded-[18px] bg-[var(--md-surface-dim)]/65 px-3.5 py-2.5 text-left hover:bg-[var(--md-surface-container-high)]/75 transition-colors"
                >
                  <p className="text-[11px] font-medium text-[var(--md-on-surface-variant)]">
                    {lang === 'id' ? 'Daya & Termal' : 'Power & Thermal'}
                  </p>
                  <p
                    className={`mt-0.5 text-xs font-semibold tabular-nums ${
                      thermalState === 'CRITICAL' || thermalState === 'HIGH'
                        ? 'text-[#9F1239] dark:text-[#FB7185]'
                        : thermalState === 'MODERATE'
                        ? 'text-[#92400E] dark:text-[#FBBF24]'
                        : 'text-[#065F46] dark:text-[#34D399]'
                    }`}
                  >
                    {activeBatteryMode} · {thermalState}
                  </p>
                  <p className="mt-0.5 truncate font-mono text-[11px] text-[var(--md-on-surface-muted)]">
                    {powerThermal?.lastTemperatureC !== null && powerThermal?.lastTemperatureC !== undefined
                      ? `${powerThermal.lastTemperatureC}°C${
                          powerThermal.lastBatteryPercent !== null
                            ? ` · Bat ${powerThermal.lastBatteryPercent}%`
                            : ''
                        }`
                      : `Tick ${Math.round((powerThermal?.schedulerIntervalMs ?? 15000) / 1000)}s`}
                  </p>
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              {pairingSuccessNotice && (
                <div className="w-full rounded-[18px] bg-[#10B981]/12 px-4 py-2.5 text-xs text-[#065F46] dark:text-[#34D399] flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 font-medium">
                    <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{pairingSuccessNotice}</span>
                  </span>
                  {onDismissPairingSuccessNotice && (
                    <button
                      type="button"
                      onClick={onDismissPairingSuccessNotice}
                      className="text-[11px] font-semibold underline hover:text-[#065F46] dark:hover:text-[#6EE7B7]"
                    >
                      {lang === 'id' ? 'Tutup' : 'Dismiss'}
                    </button>
                  )}
                </div>
              )}

              <button
                type="button"
                disabled={isStartBotButtonDisabled(info, busy)}
                onClick={onStart}
                className="cuyara-btn-interactive inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[var(--md-primary)] px-5 py-2 text-xs sm:text-sm font-semibold text-[var(--md-on-primary)] hover:brightness-105 disabled:opacity-45 whitespace-nowrap"
              >
                <Play className="h-4 w-4" aria-hidden="true" />
                <span>
                  {infoHydrated && !hasSavedSession && info.connectionState === 'DISCONNECTED'
                    ? lang === 'id'
                      ? 'Start Bot (Tautkan WA)'
                      : 'Start Bot (Link WA)'
                    : copy.controls.start}
                </span>
              </button>

              <button
                type="button"
                disabled={
                  busy ||
                  (info.connectionState === 'DISCONNECTED' &&
                    info.unifiedConnectionState !== 'SESSION_RESTORING')
                }
                onClick={onStop}
                className="cuyara-btn-interactive inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[var(--md-surface-container-high)]/90 px-5 py-2 text-xs sm:text-sm font-semibold text-[var(--md-on-surface)] hover:bg-[#F43F5E]/20 hover:text-[#9F1239] dark:hover:text-[#FB7185] disabled:opacity-45 whitespace-nowrap"
              >
                <Square className="h-3.5 w-3.5 text-[#9F1239] dark:text-[#FB7185]" aria-hidden="true" />
                <span>{copy.controls.stop}</span>
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={onReconnect}
                className="cuyara-btn-interactive inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[var(--md-surface-container-high)]/90 px-5 py-2 text-xs sm:text-sm font-semibold text-[var(--md-on-surface)] hover:bg-[var(--md-secondary-container)] hover:text-[var(--md-on-secondary-container)] disabled:opacity-45 whitespace-nowrap"
              >
                <RotateCw className="h-3.5 w-3.5 text-[var(--md-primary)]" aria-hidden="true" />
                <span>{copy.controls.reconnect}</span>
              </button>
            </div>
          </div>

          {/* Right Status Panel */}
          <div
            className={`border-t border-[var(--md-outline-variant)] bg-[var(--md-surface-dim)]/45 ${cardPadding} lg:col-span-5 lg:border-l lg:border-t-0 flex flex-col justify-between gap-5`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="space-y-1.5">
                <p className="text-xs font-medium text-[var(--md-on-surface-variant)]">
                  {copy.dashboard.runtimeStatusTitle}
                </p>
                <BotConnectionStateBadge
                  state={info.connectionState}
                  isMock={info.isMock}
                  language={lang}
                  sessionExists={hasSavedSession}
                  authSessionStatus={info.authSessionStatus}
                  runtimeState={info.runtimeState}
                  unifiedConnectionState={info.unifiedConnectionState}
                  stoppedByUser={info.stoppedByUser}
                  desiredState={info.desiredState}
                />
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--md-surface-container-high)]/85 px-3 py-1 font-mono text-[11px] font-semibold text-[var(--md-on-surface)]">
                <Cpu className="h-3.5 w-3.5 text-[var(--md-primary)]" aria-hidden="true" />
                <span>{runtimeLifecycleLabel}</span>
              </span>
            </div>

            <dl className="divide-y divide-black/[0.07] dark:divide-white/[0.06] border-y border-black/[0.07] dark:border-white/[0.06] text-xs">
              <div className="flex items-center justify-between gap-3 py-2.5">
                <dt className="text-[var(--md-on-surface-variant)]">{lang === 'id' ? 'Bot Aktif' : 'Active Bot'}</dt>
                <dd className="font-mono font-medium text-[var(--md-on-surface)] text-right">
                  {activeBotLabel} ({info.connectionState})
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3 py-2.5">
                <dt className="text-[var(--md-on-surface-variant)]">{copy.dashboard.connectedNumberLabel}</dt>
                <dd className="font-mono font-medium text-[var(--md-on-surface)] text-right">
                  {maskedConnectedPhone}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3 py-2.5">
                <dt className="text-[var(--md-on-surface-variant)]">{copy.dashboard.sessionStatusLabel}</dt>
                <dd className={`text-right ${authSessionDisplay.toneClass}`}>
                  {authSessionDisplay.label}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3 py-2.5">
                <dt className="text-[var(--md-on-surface-variant)]">Bridge Runtime</dt>
                <dd className="font-mono text-[var(--md-primary)] text-right break-words max-w-[230px]">
                  {info.isMock ? 'Mock Adapter (Preview)' : info.runtimeLabel}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3 py-2.5">
                <dt className="text-[var(--md-on-surface-variant)]">
                  {lang === 'id' ? 'Uptime & Pesan (Masuk / Keluar)' : 'Uptime & Messages (In / Out)'}
                </dt>
                <dd className="font-mono text-[var(--md-on-surface)] text-right tabular-nums">
                  {liveUptimeMs > 0
                    ? `${Math.floor(liveUptimeMs / 60000)}m ${Math.floor((liveUptimeMs % 60000) / 1000)}s`
                    : '0m 0s'}{' '}
                  · {safeStats.messagesIn ?? 0} / {safeStats.messagesOut ?? 0}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3 py-2.5">
                <dt className="text-[var(--md-on-surface-variant)]">
                  {lang === 'id' ? 'Bahasa, Mode & Daya' : 'Language, Mode & Power'}
                </dt>
                <dd className="font-mono text-[var(--md-on-surface)] text-right">
                  {config.language.toUpperCase()} · {config.accessMode ?? 'SELF'} · {activeBatteryMode}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3 py-2.5">
                <dt className="text-[var(--md-on-surface-variant)]">
                  {lang === 'id' ? 'Recovery Reconnect' : 'Reconnect Recovery'}
                </dt>
                <dd className="font-mono text-right">
                  <span
                    className={`font-semibold ${
                      info.reconnectRecoveryStatus === 'EXHAUSTED'
                        ? 'text-[#9F1239] dark:text-[#FB7185]'
                        : info.reconnectRecoveryStatus === 'WAITING_NETWORK'
                        ? 'text-[var(--md-primary)]'
                        : info.reconnectRecoveryStatus === 'RECONNECTING'
                        ? 'text-[#92400E] dark:text-[#FBBF24]'
                        : info.reconnectRecoveryStatus === 'RECOVERED'
                        ? 'text-[var(--md-primary)]'
                        : 'text-[var(--md-on-surface)]'
                    }`}
                  >
                    {info.reconnectRecoveryStatus ?? 'IDLE'}
                  </span>
                  <span className="text-[var(--md-on-surface-variant)]">
                    {' '}
                    (#{info.reconnectAttempts ?? 0}
                    {info.networkState ? ` · ${info.networkState}` : ''})
                  </span>
                  {info.lastReconnectReason && (
                    <span className="block text-[11px] text-[var(--md-on-surface-variant)] truncate max-w-[230px]">
                      {info.lastReconnectReason}
                    </span>
                  )}
                </dd>
              </div>
              {info.latencySummary && (
                <div className="flex items-center justify-between gap-3 py-2.5">
                  <dt className="text-[var(--md-on-surface-variant)]">
                    {lang === 'id' ? 'Latensi & Antrean' : 'Latency & Queues'}
                  </dt>
                  <dd className="font-mono text-[11px] text-[var(--md-on-surface)] text-right tabular-nums">
                    avg {info.latencySummary.avgLatencyMs}ms · max {info.latencySummary.maxLatencyMs}ms
                    {info.latencySummary.slowHandlersCount > 0 && (
                      <span className="text-[#92400E] dark:text-[#FBBF24]">
                        {' '}
                        · slow {info.latencySummary.slowHandlersCount}
                      </span>
                    )}
                    {info.queueSummary && (
                      <span className="block text-[11px] text-[var(--md-on-surface-variant)]">
                        Q: st {info.queueSummary.storyPending} · md {info.queueSummary.mediaPending} · bg{' '}
                        {info.queueSummary.backgroundPending} · ai {info.queueSummary.aiReplyPending}
                      </span>
                    )}
                  </dd>
                </div>
              )}
              <div className="flex items-center justify-between gap-3 py-2.5">
                <dt className="text-[var(--md-on-surface-variant)]">
                  {lang === 'id' ? 'Trigger & Privasi WA' : 'Trigger & WA Privacy'}
                </dt>
                <dd className="font-mono text-[11px] text-[var(--md-on-surface)] text-right">
                  {(config.commandTriggerMode ?? 'PREFIX_OPTIONAL') === 'PREFIX_OPTIONAL'
                    ? lang === 'id'
                      ? 'Prefix Opsional'
                      : 'Prefix Optional'
                    : lang === 'id'
                    ? 'Wajib Prefix'
                    : 'Prefix Required'}
                  {config.customCommandPrefix ? ` (${config.customCommandPrefix})` : ''} ·{' '}
                  <span
                    className={
                      (info.privacySummary?.markOnlineOnConnect ??
                        config.privacySettings?.markOnlineOnConnect ??
                        false)
                        ? 'text-[#92400E] dark:text-[#FBBF24]'
                        : 'text-[var(--md-primary)]'
                    }
                  >
                    {(info.privacySummary?.markOnlineOnConnect ??
                      config.privacySettings?.markOnlineOnConnect ??
                      false)
                      ? 'Online: ON'
                      : 'Online: OFF'}
                  </span>
                  {' · '}
                  {(info.privacySummary?.readReceiptsPrivacy ??
                    config.privacySettings?.readReceiptsPrivacy ??
                    'all') === 'none'
                    ? 'Ticks: Grey'
                    : 'Ticks: Blue'}
                </dd>
              </div>
              {(info.lastError || powerThermal?.thermalThrottled) && (
                <div className="py-2.5 space-y-1.5">
                  {info.lastError && (
                    <div className="rounded-lg border border-[#F43F5E]/40 bg-[#F43F5E]/10 px-2.5 py-2">
                      <dt className="text-[#9F1239] dark:text-[#FB7185] font-semibold">
                        {lang === 'id' ? 'Peringatan / Error Terakhir' : 'Latest Warning / Error'}
                      </dt>
                      <dd className="mt-0.5 font-mono text-[11px] text-[#9F1239] dark:text-[#FB7185] break-words">
                        {info.lastError}
                      </dd>
                    </div>
                  )}
                  {powerThermal?.thermalThrottled && (
                    <div className="flex items-center gap-1.5 rounded-lg border border-[#F59E0B]/40 bg-[#F59E0B]/10 px-2.5 py-1.5 font-mono text-[11px] text-[#92400E] dark:text-[#FBBF24]">
                      <Thermometer className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>
                        Thermal Governor: {powerThermal.thermalState}
                        {powerThermal.nonEssentialPaused ? ' (tugas berat ditunda)' : ' (concurrency diturunkan)'}
                      </span>
                    </div>
                  )}
                </div>
              )}
              {reliabilityStatus && (
                <div className="flex items-center justify-between gap-3 py-2.5">
                  <dt className="text-[var(--md-on-surface-variant)]">
                    {lang === 'id' ? 'Izin Latar Belakang' : 'Background Guard'}
                  </dt>
                  <dd className="text-right">
                    <button
                      type="button"
                      onClick={onOpenBackgroundSetup}
                      className={`font-mono font-semibold underline decoration-dotted underline-offset-4 ${
                        reliabilityStatus.allRequiredReady
                          ? 'text-[var(--md-primary)]'
                          : 'text-[#92400E] dark:text-[#FBBF24]'
                      }`}
                    >
                      {reliabilityStatus.allRequiredReady
                        ? lang === 'id'
                          ? 'Siap (3/3 Wajib)'
                          : 'Ready (3/3 Required)'
                        : lang === 'id'
                        ? 'Perlu Konfigurasi'
                        : 'Setup Required'}
                    </button>
                  </dd>
                </div>
              )}
            </dl>

            <div className="flex items-start gap-2 text-[11px] leading-relaxed text-[var(--md-on-surface-variant)]">
              <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--md-primary)]" aria-hidden="true" />
              <span className="break-all">
                {lang === 'id'
                  ? `Direktori sesi: ${info.sessionDirectory} (tersimpan lokal & terisolasi di Core).`
                  : `Session directory: ${info.sessionDirectory} (stored locally & isolated in Core).`}
              </span>
            </div>
          </div>
        </div>
      </motion.section>

      {/* 4-column Activity Rail */}
      <motion.section
        {...fadeUp(0.05)}
        aria-label={copy.dashboard.quickStatsTitle}
        className="overflow-hidden rounded-2xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)]"
      >
        <div className="grid grid-cols-1 divide-y divide-black/[0.08] dark:divide-white/[0.08] sm:grid-cols-2 sm:divide-y-0 xl:grid-cols-4 xl:divide-x">
          <div className="p-5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-[var(--md-on-surface-variant)]">Auto Read Status</p>
              <Eye className="h-4 w-4 text-[var(--md-primary)]" aria-hidden="true" />
            </div>
            <p className="mt-2.5 font-display text-2xl font-bold tabular-nums text-[var(--md-on-surface)]">
              {safeStats.storiesRead}
            </p>
            <p className="mt-1 text-xs text-[var(--md-on-surface-variant)]">
              {config.autoReadStatus ? 'ON · Siap membaca status' : 'OFF · Dinonaktifkan'}
            </p>
          </div>

          <div className="p-5 sm:border-l sm:border-white/[0.08] xl:border-l-0">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-[var(--md-on-surface-variant)]">Auto Like Status</p>
              <Heart className="h-4 w-4 text-[var(--md-primary)]" aria-hidden="true" />
            </div>
            <p className="mt-2.5 font-display text-2xl font-bold tabular-nums text-[var(--md-on-surface)]">
              {safeStats.storiesLiked}
            </p>
            <p className="mt-1 truncate text-xs text-[var(--md-on-surface-variant)]">
              Emoji: {safeEmojis.length > 0 ? safeEmojis.join(' ') : '-'}
            </p>
          </div>

          <div className="p-5 sm:border-t sm:border-white/[0.08] xl:border-t-0">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-[var(--md-on-surface-variant)]">Download Media &amp; View Once</p>
              <Download className="h-4 w-4 text-[var(--md-primary)]" aria-hidden="true" />
            </div>
            <p className="mt-2.5 font-display text-2xl font-bold tabular-nums text-[var(--md-on-surface)]">
              {safeStats.mediaDownloaded + safeStats.viewOnceCaptured}
            </p>
            <p className="mt-1 text-xs text-[var(--md-on-surface-variant)]">
              {safeStats.mediaDownloaded} story · {safeStats.viewOnceCaptured} view-once
            </p>
          </div>

          <div className="p-5 sm:border-l sm:border-t sm:border-white/[0.08] xl:border-l-0 xl:border-t-0">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-[var(--md-on-surface-variant)]">Proteksi &amp; Plugin Bot</p>
              <PhoneOff className="h-4 w-4 text-[#92400E] dark:text-[#FBBF24]" aria-hidden="true" />
            </div>
            <p className="mt-2.5 font-display text-2xl font-bold tabular-nums text-[var(--md-on-surface)]">
              {safeStats.callsRejected +
                safeStats.groupKicks +
                (safeStats.deletedCaptured ?? 0) +
                (safeStats.editedCaptured ?? 0)}
            </p>
            <p className="mt-1 text-xs text-[var(--md-on-surface-variant)]">
              {safeStats.callsRejected} call · {safeStats.deletedCaptured ?? 0} del ·{' '}
              {safeStats.editedCaptured ?? 0} edit · {safeStats.stickersCreated ?? 0} stiker
            </p>
          </div>
        </div>
      </motion.section>

      {/* Quick Control Center Navigation Strip */}
      <motion.section {...fadeUp(0.08)} className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            label: lang === 'id' ? 'QR & Pairing Code' : 'QR & Pairing Code',
            desc: lang === 'id' ? 'Tautkan & kelola sesi WhatsApp' : 'Link & manage WhatsApp sessions',
            icon: QrCode,
            onClick: () => onNavigate('pairing'),
            primary: true,
          },
          {
            label: lang === 'id' ? 'Fitur & Perintah' : 'Features & Commands',
            desc: lang === 'id' ? 'Status, Auto-Reply AI, & proteksi' : 'Status, AI Auto-Reply & protection',
            icon: Sliders,
            onClick: () => onNavigate('features'),
            primary: false,
          },
          {
            label: 'Blacklist & Whitelist',
            desc: `${safeBlackList.length} black · ${safeWhiteList.length} white`,
            icon: ShieldBan,
            onClick: () => onNavigate('lists'),
            primary: false,
          },
          {
            label: 'Post Story (#poststory)',
            desc: lang === 'id' ? 'Publikasi teks, foto, video & audio' : 'Publish text, photo, video & audio',
            icon: Send,
            onClick: () => onNavigate('post-story'),
            primary: false,
          },
          {
            label: 'Plugin Host (OpenPluginHost)',
            desc: `${enabledPluginsCount} aktif · ${plugins.length} terpasang`,
            icon: Blocks,
            onClick: () => onNavigate('plugins-ecosystem'),
            primary: false,
          },
          {
            label: lang === 'id' ? 'Pemantau Aktivitas' : 'Activity Monitor',
            desc: lang === 'id' ? 'Event nyata runtime & statistik' : 'Real runtime events & stats',
            icon: Activity,
            onClick: () =>
              onOpenSystemControlTab
                ? onOpenSystemControlTab('activity')
                : onNavigate('system-control'),
            primary: false,
          },
          {
            label: lang === 'id' ? 'Migrasi Terenkripsi' : 'Encrypted Migration',
            desc: lang === 'id' ? 'Ekspor/Impor konfigurasi AES-256' : 'AES-256 config export/import',
            icon: FolderLock,
            onClick: () =>
              onOpenSystemControlTab
                ? onOpenSystemControlTab('migration')
                : onNavigate('system-control'),
            primary: false,
          },
          {
            label: lang === 'id' ? 'Pemulihan & Setelan' : 'Recovery & Settings',
            desc: lang === 'id' ? 'Mode pemula/teknis & diagnosa' : 'Guided mode & incident recovery',
            icon: LifeBuoy,
            onClick: () =>
              onOpenSystemControlTab
                ? onOpenSystemControlTab('recovery')
                : onNavigate('system-control'),
            primary: false,
          },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.label}
              type="button"
              onClick={card.onClick}
              className={`cuyara-btn-interactive group flex min-h-[68px] items-center gap-3.5 rounded-xl border p-4 text-left ${
                card.primary
                  ? 'border-[var(--md-primary)]/50 bg-[var(--md-surface-container-high)] hover:border-[var(--md-primary)]'
                  : 'border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] hover:border-[var(--md-primary)]/50 hover:bg-[var(--md-surface-container-high)]'
              }`}
            >
              <span
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border ${
                  card.primary
                    ? 'border-[var(--md-primary)]/40 bg-[var(--md-primary-container)] text-[var(--md-on-surface)]'
                    : 'border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] text-[var(--md-primary)]'
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[var(--md-on-surface)]">{card.label}</p>
                <p className="truncate text-xs text-[var(--md-on-surface-variant)]">{card.desc}</p>
              </div>
            </button>
          );
        })}
      </motion.section>

      {/* Session Persistence, Recovery & Notification Diagnostics Panel */}
      <motion.section
        {...fadeUp(0.1)}
        data-testid="connection-diagnostics-panel"
        className="rounded-2xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-6 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/[0.08] dark:border-white/[0.08] pb-3.5">
          <div>
            <h3 className="font-display text-base font-semibold text-[var(--md-on-surface)]">
              {isId
                ? 'Diagnostik Sesi, Pemulihan Otomatis & Notifikasi Reconnect'
                : 'Session Persistence, Auto-Recovery & Reconnect Notification Diagnostics'}
            </h3>
            <p className="text-xs text-[var(--md-on-surface-variant)]">
              {isId
                ? 'Status real-time penyimpanan kredensial, pemulihan jaringan/boot Android, dan pengiriman notifikasi WA (tanpa menampilkan rahasia/token).'
                : 'Live credential persistence status, Android network/boot recovery state, and WA reconnect delivery telemetry (credentials redacted).'}
            </p>
          </div>
          {onOpenSystemControlTab && (
            <button
              type="button"
              onClick={() => onOpenSystemControlTab('settings')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-1.5 text-xs font-medium text-[var(--md-primary)] hover:border-[var(--md-primary)]/50 hover:text-[var(--md-primary)]"
            >
              <BellRing className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isId ? 'Atur Notifikasi Reconnect' : 'Reconnect Notifications'}</span>
            </button>
          )}
        </div>

        {(() => {
          const sessionPersisted = hasSavedSession;
          const sessionRegistered = Boolean(info.sessionRegistered ?? hasSavedSession);
          const authReadable = info.authStorageReadable !== false;
          const lastAuthSave = info.lastAuthSaveAtMs
            ? formatIndonesianDateTime(info.lastAuthSaveAtMs)
            : isId
            ? 'Belum tercatat'
            : 'Not recorded';
          const lastSuccessConn =
            info.lastSuccessfulConnectionAtMs || info.connectedSinceMs
              ? formatIndonesianDateTime(
                  (info.lastSuccessfulConnectionAtMs ?? info.connectedSinceMs) as number
                )
              : '-';
          const lastDisconnectReason =
            info.lastDisconnectReason || info.lastReconnectReason || '-';
          const networkStatusLabel = info.networkState
            ? `${info.networkState}${info.networkTransport && info.networkTransport !== 'NONE' ? ` (${info.networkTransport})` : ''}`
            : info.networkOnline === false
            ? 'OFFLINE'
            : 'UNKNOWN';
          const runtimeStatusLabel = `${runtimeLifecycleLabel} · ${info.runtimeState ?? info.connectionState}`;
          const autoStartEnabled = Boolean(
            localRuntimeStatus?.autoStartEnabled ??
              info.autoStartEnabled ??
              (hasSavedSession && info.desiredState !== 'STOPPED' && !info.stoppedByUser)
          );
          const bootRecoveryStatus =
            localRuntimeStatus?.bootRecoveryStatus || info.bootRecoveryStatus || 'IDLE';
          const nextRetryLabel =
            info.nextRetryAtMs && info.nextRetryAtMs > 0
              ? formatIndonesianTimeOnly(info.nextRetryAtMs)
              : info.currentRetryDelayMs
              ? `${Math.round(info.currentRetryDelayMs / 1000)}s`
              : '-';
          const lastRecoveryResult =
            info.recoveryResult ||
            (info.lastRecoveryCause ? `${info.lastRecoveryCause} · OK` : '-');
          const notif = info.notificationDeliveryStatus;
          const notifSummary = notif
            ? `${notif.status ?? 'IDLE'}${
                notif.recoveryCause ? ` (${notif.recoveryCause})` : ''
              } · Owner: ${notif.ownerStatus?.status ?? '-'} (${notif.ownerStatus?.targetMasked ?? '-'}) · Dev: ${notif.developerStatus?.status ?? '-'} (${notif.developerStatus?.targetMasked ?? '-'})`
            : 'IDLE';

          const rows: Array<{
            label: string;
            value: string;
            tone?: 'emerald' | 'amber' | 'rose' | 'cyan' | 'neutral';
          }> = [
            {
              label: 'Unified connection state',
              value: info.unifiedConnectionState ?? info.connectionState,
              tone:
                info.unifiedConnectionState === 'CONNECTED'
                  ? 'emerald'
                  : info.unifiedConnectionState === 'SESSION_INVALID' ||
                      info.unifiedConnectionState === 'RECOVERY_FAILED'
                    ? 'rose'
                    : info.unifiedConnectionState === 'SESSION_RESTORING' ||
                        info.unifiedConnectionState === 'RECONNECTING'
                      ? 'cyan'
                      : info.unifiedConnectionState === 'NETWORK_OFFLINE'
                        ? 'amber'
                        : 'neutral',
            },
            {
              label: 'Session persisted',
              value: sessionPersisted ? 'YES' : 'NO',
              tone: sessionPersisted ? 'emerald' : 'amber',
            },
            {
              label: 'Session registered',
              value: sessionRegistered ? 'YES' : 'NO',
              tone: sessionRegistered ? 'emerald' : 'amber',
            },
            {
              label: 'Auth storage readable',
              value: authReadable
                ? `YES${typeof info.authFilesCount === 'number' ? ` (${info.authFilesCount} files)` : ''}`
                : 'NO',
              tone: authReadable ? 'emerald' : 'rose',
            },
            {
              label: 'Last auth save timestamp',
              value: lastAuthSave,
              tone: 'neutral',
            },
            {
              label: 'Last successful connection',
              value: lastSuccessConn,
              tone: 'neutral',
            },
            {
              label: 'Last disconnect reason',
              value: lastDisconnectReason,
              tone: lastDisconnectReason !== '-' && !intentionalStop ? 'amber' : 'neutral',
            },
            {
              label: 'Network status',
              value: networkStatusLabel,
              tone: networkStatusLabel.startsWith('OFFLINE') ? 'rose' : 'cyan',
            },
            {
              label: 'Runtime status',
              value: runtimeStatusLabel,
              tone: backendReachable ? 'emerald' : 'amber',
            },
            {
              label: 'Auto-start enabled',
              value: autoStartEnabled ? 'YES' : 'NO',
              tone: autoStartEnabled ? 'emerald' : 'neutral',
            },
            {
              label: 'Boot recovery status',
              value: bootRecoveryStatus,
              tone: bootRecoveryStatus.includes('RESTRICTED') ? 'amber' : 'cyan',
            },
            {
              label: 'Reconnect attempts',
              value: String(info.reconnectAttempts ?? 0),
              tone: (info.reconnectAttempts ?? 0) > 0 ? 'amber' : 'neutral',
            },
            {
              label: 'Next retry',
              value: nextRetryLabel,
              tone: 'neutral',
            },
            {
              label: 'Last recovery result',
              value: lastRecoveryResult,
              tone: 'neutral',
            },
            {
              label: 'Notification delivery status',
              value: notifSummary,
              tone:
                notif?.status === 'SENT'
                  ? 'emerald'
                  : notif?.status === 'FAILED'
                  ? 'rose'
                  : notif?.status === 'PARTIAL'
                  ? 'amber'
                  : 'neutral',
            },
          ];

          const toneClass = (tone?: 'emerald' | 'amber' | 'rose' | 'cyan' | 'neutral') => {
            if (tone === 'emerald') return 'text-[var(--md-primary)]';
            if (tone === 'amber') return 'text-[#92400E] dark:text-[#FBBF24]';
            if (tone === 'rose') return 'text-[#9F1239] dark:text-[#FB7185]';
            if (tone === 'cyan') return 'text-[var(--md-primary)]';
            return 'text-[var(--md-on-surface)]';
          };

          return (
            <dl className="grid grid-cols-1 gap-x-6 divide-y divide-black/[0.06] dark:divide-white/[0.056] border-y border-black/[0.06] dark:border-white/[0.056] md:grid-cols-2">
              {rows.map((row) => (
                <div
                  key={row.label}
                  className="flex items-center justify-between gap-3 py-2.5 text-xs"
                >
                  <dt className="text-[var(--md-on-surface-variant)] shrink-0">{row.label}</dt>
                  <dd
                    className={`font-mono text-right break-words min-w-0 tabular-nums font-medium ${toneClass(
                      row.tone
                    )}`}
                  >
                    {row.value}
                  </dd>
                </div>
              ))}
            </dl>
          );
        })()}
      </motion.section>

      {/* Dual Section: Active Features + Recent Logs */}
      <motion.section {...fadeUp(0.12)} className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-6 lg:col-span-5 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between gap-3 border-b border-black/[0.08] dark:border-white/[0.08] pb-3.5">
            <div>
              <h3 className="font-display text-base font-semibold text-[var(--md-on-surface)]">
                {copy.dashboard.featureSummaryTitle}
              </h3>
              <p className="text-xs text-[var(--md-on-surface-variant)]">
                {lang === 'id'
                  ? 'Konfigurasi aktif yang berjalan pada runtime lokal perangkat'
                  : 'Active configuration running on the local device runtime'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('features')}
              className="text-xs font-medium text-[var(--md-primary)] hover:text-[var(--md-primary)] shrink-0"
            >
              {lang === 'id' ? 'Atur Fitur' : 'Configure'}
            </button>
          </div>

          <div className="divide-y divide-black/[0.06] dark:divide-white/[0.056]">
            {featureSummary.map((item) => (
              <div key={item.label} className="flex items-center justify-between py-2.5 text-xs">
                <span className="text-[var(--md-on-surface)]">{item.label}</span>
                <span className="inline-flex items-center gap-2 font-mono">
                  <PulseStatusDot
                    active={item.active}
                    tone={item.active ? 'success' : 'muted'}
                  />
                  <span className={item.active ? 'text-[var(--md-primary)]' : 'text-[var(--md-on-surface-variant)]'}>
                    {item.active ? 'ON' : 'OFF'}
                  </span>
                </span>
              </div>
            ))}
            <div className="flex items-center justify-between gap-3 py-2.5 text-xs">
              <span className="text-[var(--md-on-surface)]">Filter &amp; Prioritas</span>
              <button
                type="button"
                onClick={() => onNavigate('lists')}
                className="font-mono text-[var(--md-on-surface-variant)] hover:text-[var(--md-primary)] text-right transition-colors"
              >
                {safeBlackList.length} black · {safeWhiteList.length} white ·{' '}
                <span className="text-[#92400E] dark:text-[#FBBF24]">{(config?.priorityNumbers ?? []).length} prioritas</span>
              </button>
            </div>
            <div className="flex items-center justify-between gap-3 py-2.5 text-xs">
              <span className="inline-flex items-center gap-1.5 text-[var(--md-on-surface)]">
                <GitBranch className="h-3.5 w-3.5 text-[var(--md-primary)]" aria-hidden="true" />
                <span>Tujuan Penerusan (#tujuan)</span>
              </span>
              <button
                type="button"
                onClick={() => onNavigate('routing-control')}
                className="font-mono text-[var(--md-primary)] hover:underline text-right break-all"
                title={lang === 'id' ? 'Buka Destination Manager (#tujuan)' : 'Open Destination Manager'}
              >
                {config.forwardTargetMode ?? 'OWNER'}
                {config.forwardTargetMode && config.forwardTargetMode !== 'OWNER' && config.forwardTargetJid
                  ? ` · ${config.forwardTargetJid}`
                  : ''}
              </button>
            </div>
            <div className="flex items-center justify-between py-2.5 text-xs">
              <span className="text-[var(--md-on-surface)]">Mode Akses (#self / #public)</span>
              <span
                className={`font-mono font-semibold ${
                  (config.accessMode ?? 'SELF') === 'SELF' ? 'text-[#92400E] dark:text-[#FBBF24]' : 'text-[var(--md-primary)]'
                }`}
              >
                {config.accessMode ?? 'SELF'}
              </span>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-6 lg:col-span-7 flex flex-col">
          <div className="flex items-center justify-between gap-4 border-b border-black/[0.08] dark:border-white/[0.08] pb-3.5">
            <div>
              <h3 className="font-display text-base font-semibold text-[var(--md-on-surface)]">
                {copy.dashboard.recentLogsTitle}
              </h3>
              <p className="text-xs text-[var(--md-on-surface-variant)]">
                {lang === 'id'
                  ? 'Pemantauan aktivitas bot dan sistem secara real-time (data sensitif disanitasi)'
                  : 'Real-time bot & system activity monitoring (sensitive data redacted)'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('logs')}
              className="text-xs font-medium text-[var(--md-primary)] hover:text-[var(--md-primary)] shrink-0"
            >
              {lang === 'id' ? 'Lihat Semua' : 'View All'}
            </button>
          </div>

          {recentLogs.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center py-10 text-center space-y-2">
              <ScrollText className="h-6 w-6 text-[var(--md-on-surface-variant)]" aria-hidden="true" />
              <p className="text-xs text-[var(--md-on-surface-variant)]">
                {lang === 'id' ? 'Belum ada aktivitas tercatat.' : 'No runtime activity recorded yet.'}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-black/[0.08] dark:divide-white/[0.08]">
              {recentLogs.map((entry) => {
                const SeverityIcon =
                  entry.severity === 'ERROR'
                    ? XCircle
                    : entry.severity === 'WARN'
                    ? AlertTriangle
                    : entry.severity === 'SUCCESS'
                    ? CheckCircle2
                    : Info;
                const iconColor =
                  entry.severity === 'ERROR'
                    ? 'text-[#9F1239] dark:text-[#FB7185]'
                    : entry.severity === 'WARN'
                    ? 'text-[#92400E] dark:text-[#FBBF24]'
                    : entry.severity === 'SUCCESS'
                    ? 'text-[#065F46] dark:text-[#34D399]'
                    : 'text-[var(--md-primary)]';
                return (
                  <div key={entry.id} className="flex items-start gap-3 py-3">
                    <SeverityIcon
                      className={`mt-0.5 h-4 w-4 shrink-0 ${iconColor}`}
                      aria-hidden="true"
                    />
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <p className="text-xs leading-relaxed text-[var(--md-on-surface)] break-words">
                        {entry.message}
                      </p>
                      <p className="font-mono text-[11px] text-[var(--md-on-surface-variant)] tabular-nums">
                        {formatIndonesianTimeOnly(entry.timestampMs)}{' '}
                        · {entry.category}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </motion.section>

      {/* Remote Control & Operational Recovery Summary Card */}
      {!info.isMock && (
        <motion.section
          {...fadeUp(0.13)}
          className="rounded-2xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-6 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/[0.08] dark:border-white/[0.08] pb-3.5">
            <div className="flex items-center gap-2.5">
              <Globe className="h-5 w-5 text-[var(--md-primary)]" aria-hidden="true" />
              <div>
                <h3 className="font-display text-base font-semibold text-[var(--md-on-surface)]">
                  {isId ? 'Status Remote & Ringkasan Operasional' : 'Remote & Operational Summary'}
                </h3>
                <p className="text-xs text-[var(--md-on-surface-variant)]">
                  {isId
                    ? 'Kesehatan tunnel jarak jauh, sesi WhatsApp aktif, dan pemulihan koneksi 1-klik'
                    : 'Cross-network tunnel health, active WhatsApp sessions, and 1-click connection recovery'}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {onOpenSystemControlTab && (
                <button
                  type="button"
                  onClick={() => onOpenSystemControlTab('security')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/12 px-3 py-1.5 text-xs font-semibold text-[var(--md-primary)] hover:bg-[var(--md-primary-container)]/20"
                >
                  <Globe className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{isId ? 'Kelola Remote' : 'Manage Remote'}</span>
                </button>
              )}
              <button
                type="button"
                disabled={recoveringOps || !backendReachable}
                onClick={() => {
                  setRecoveringOps(true);
                  setOpsFeedback(null);
                  void controlApiClient
                    .recoverBotConnection()
                    .then((res) => {
                      setOpsFeedback(res.message);
                      return refreshOpsSummary();
                    })
                    .catch((err) => {
                      setOpsFeedback(
                        err instanceof Error ? err.message : 'Gagal memulihkan koneksi.'
                      );
                    })
                    .finally(() => setRecoveringOps(false));
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--md-primary-container)] px-3 py-1.5 text-xs font-semibold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-45"
              >
                <RotateCw
                  className={`h-3.5 w-3.5 ${recoveringOps ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span>{recoveringOps ? 'Memulihkan...' : isId ? 'Pulihkan Koneksi' : 'Recover Connection'}</span>
              </button>
            </div>
          </div>

          {opsFeedback && (
            <div className="rounded-lg border border-[var(--md-primary)]/40 bg-[var(--md-primary-container)]/10 px-3 py-2 text-xs text-[var(--md-primary)]">
              {opsFeedback}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6 text-xs">
            <div className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-3">
              <p className="text-[11px] uppercase text-[var(--md-on-surface-variant)]">WhatsApp Aktif</p>
              <p
                className={`mt-1 font-mono text-sm font-bold tabular-nums ${
                  opsSummary && opsSummary.waConnectedCount > 0 ? 'text-[#065F46] dark:text-[#34D399]' : 'text-[var(--md-on-surface)]'
                }`}
              >
                {opsSummary ? `${opsSummary.waConnectedCount} / ${opsSummary.waTotalCount}` : '—'}
              </p>
            </div>
            <div className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-3">
              <p className="text-[11px] uppercase text-[var(--md-on-surface-variant)]">Tunnel Remote</p>
              <p
                className={`mt-1 font-mono text-sm font-bold ${
                  opsSummary?.remoteTunnelState === 'CONNECTED'
                    ? 'text-[#065F46] dark:text-[#34D399]'
                    : opsSummary?.remoteTunnelState === 'ERROR'
                      ? 'text-[#9F1239] dark:text-[#FB7185]'
                      : opsSummary?.remoteMode === 'DISABLED'
                        ? 'text-[var(--md-on-surface-variant)]'
                        : 'text-[#92400E] dark:text-[#FBBF24]'
                }`}
              >
                {opsSummary ? opsSummary.remoteTunnelState : '—'}
              </p>
            </div>
            <div className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-3">
              <p className="text-[11px] uppercase text-[var(--md-on-surface-variant)]">Client Remote</p>
              <p className="mt-1 font-mono text-sm font-bold text-[var(--md-primary)] tabular-nums">
                {opsSummary
                  ? `${opsSummary.remoteOnlineDevices} online · ${opsSummary.remoteActiveDevices} aktif`
                  : '—'}
              </p>
            </div>
            <div className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-3">
              <p className="text-[11px] uppercase text-[var(--md-on-surface-variant)]">LAN #DASBOR</p>
              <p className="mt-1 font-mono text-sm font-bold text-[var(--md-on-surface)]">
                {opsSummary
                  ? opsSummary.lanRunning
                    ? `AKTIF (${opsSummary.lanActiveTokens} token)`
                    : 'NONAKTIF'
                  : '—'}
              </p>
            </div>
            <div className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-3">
              <p className="text-[11px] uppercase text-[var(--md-on-surface-variant)]">RAM / Event Loop</p>
              <p className="mt-1 font-mono text-sm font-bold text-[var(--md-on-surface)] tabular-nums">
                {opsSummary ? `${opsSummary.memoryRssMb}MB · ${opsSummary.eventLoopLagMs}ms` : '—'}
              </p>
            </div>
            <div className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-3">
              <p className="text-[11px] uppercase text-[var(--md-on-surface-variant)]">Skor Kesehatan</p>
              <p
                className={`mt-1 font-mono text-sm font-bold tabular-nums ${
                  opsSummary?.healthGrade === 'OPTIMAL'
                    ? 'text-[var(--md-primary)]'
                    : opsSummary?.healthGrade === 'CRITICAL'
                      ? 'text-[#9F1239] dark:text-[#FB7185]'
                      : 'text-[#92400E] dark:text-[#FBBF24]'
                }`}
              >
                {opsSummary ? `${opsSummary.healthScore} (${opsSummary.healthGrade})` : '—'}
              </p>
            </div>
          </div>
        </motion.section>
      )}

      {/* Feature Readiness Matrix */}
      <motion.section
        {...fadeUp(0.14)}
        className="rounded-2xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-6 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-black/[0.08] dark:border-white/[0.08] pb-3.5">
          <div>
            <h3 className="font-display text-base font-semibold text-[var(--md-on-surface)]">
              {lang === 'id' ? 'Status Kesiapan Fitur & Alat Pribadi' : 'Feature & Personal Tools Readiness'}
            </h3>
            <p className="text-xs text-[var(--md-on-surface-variant)]">
              {lang === 'id'
                ? 'Status aktual setiap modul berdasarkan konfigurasi dan ketersediaan runtime perangkat'
                : 'Actual module readiness based on current configuration and device runtime state'}
            </p>
          </div>
          {onOpenSystemControlTab && (
            <button
              type="button"
              onClick={() => onOpenSystemControlTab('settings')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-1.5 text-xs font-medium text-[var(--md-on-surface-variant)] hover:border-[var(--md-primary)]/50 hover:text-[var(--md-on-surface)]"
            >
              <Settings className="h-3.5 w-3.5 text-[var(--md-primary)]" />
              <span>{lang === 'id' ? 'Setelan Core' : 'Core Settings'}</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {(() => {
            type ReadinessBadge = 'Available' | 'Needs Configuration' | 'Disabled' | 'Unsupported';
            const badgeStyle = (badge: ReadinessBadge) => {
              if (badge === 'Available') {
                return 'border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/10 text-[var(--md-primary)]';
              }
              if (badge === 'Needs Configuration') {
                return 'border-[#F59E0B]/45 bg-[#F59E0B]/10 text-[#92400E] dark:text-[#FBBF24]';
              }
              if (badge === 'Disabled') {
                return 'border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] text-[var(--md-on-surface-variant)]';
              }
              return 'border-[#F43F5E]/45 bg-[#F43F5E]/10 text-[#9F1239] dark:text-[#FB7185]';
            };

            const fwd = readinessData.forwarder;
            const fwdDestinations = Array.isArray(fwd?.destinations) ? fwd.destinations : [];
            const fwdActiveDest = fwdDestinations.filter((d) => d.enabled).length;
            const fwdBadge: ReadinessBadge = info.isMock
              ? 'Unsupported'
              : !fwd
              ? 'Needs Configuration'
              : !fwd.enabled
              ? 'Disabled'
              : fwdActiveDest > 0
              ? 'Available'
              : 'Needs Configuration';

            const ai = readinessData.ai;
            const activeAiProvider = ai?.providers?.[ai.activeProvider];
            const aiBadge: ReadinessBadge = info.isMock
              ? 'Unsupported'
              : !ai
              ? 'Needs Configuration'
              : !ai.enabled
              ? 'Disabled'
              : activeAiProvider?.configured
              ? 'Available'
              : 'Needs Configuration';

            const remSnap = readinessData.reminders;
            const remList = Array.isArray(remSnap?.reminders) ? remSnap.reminders : [];
            const todoList = Array.isArray(remSnap?.todos) ? remSnap.todos : [];
            const remActive = remList.filter((r) => r.status !== 'COMPLETED').length;
            const remTodoOpen = todoList.filter((t) => !t.completed).length;

            const vaultSnap = readinessData.vault;

            const cards: Array<{
              title: string;
              badge: ReadinessBadge;
              detail: string;
              target: Parameters<typeof onNavigate>[0];
            }> = [
              {
                title: 'Private Chat Forwarder',
                badge: fwdBadge,
                detail: info.isMock
                  ? 'Memerlukan runtime Node.js'
                  : fwd?.enabled
                  ? `${fwdActiveDest} tujuan aktif · format CUYARA MESSAGE FORWARD`
                  : 'Aktifkan untuk meneruskan chat pribadi 1-on-1',
                target: 'private-forwarder',
              },
              {
                title: 'Message Scheduler (#jadwal)',
                badge: info.isMock ? 'Unsupported' : 'Available',
                detail: info.isMock
                  ? 'Memerlukan runtime Node.js'
                  : 'Jadwal sekali, harian & mingguan (Asia/Jakarta)',
                target: 'scheduler-broadcast',
              },
              {
                title: 'Reminder & To-Do (#ingat / #todo)',
                badge: info.isMock ? 'Unsupported' : 'Available',
                detail: info.isMock
                  ? 'Memerlukan runtime Node.js'
                  : `${remActive} pengingat aktif · ${remTodoOpen} to-do terbuka · tanpa API key`,
                target: 'personal-reminders',
              },
              {
                title: 'Personal Vault (#save / #vault)',
                badge: info.isMock ? 'Unsupported' : 'Available',
                detail: info.isMock
                  ? 'Memerlukan runtime Node.js'
                  : `${vaultSnap?.stats?.totalItems ?? 0} item tersimpan lokal · tanpa API key`,
                target: 'personal-vault',
              },
              {
                title: 'AI Gemini (#ai / Smart Reply)',
                badge: aiBadge,
                detail: info.isMock
                  ? 'Memerlukan runtime Node.js'
                  : activeAiProvider?.configured
                  ? `Provider aktif: ${ai?.activeProvider} (${activeAiProvider.model})`
                  : 'Opsional — isi API key jika ingin fitur AI',
                target: 'qr-pdf-tools',
              },
              {
                title: 'Group Intelligence & Otomasi (34 Fitur)',
                badge: info.isMock ? 'Unsupported' : 'Available',
                detail: info.isMock
                  ? 'Memerlukan runtime Node.js'
                  : 'Dasbor grup, Smart Moderation, Visual Builder, Audit Rollback, Multi-Akun & Keandalan',
                target: 'features',
              },
            ];

            return cards.map((card) => (
              <button
                key={card.title}
                type="button"
                onClick={() => onNavigate(card.target)}
                className="flex flex-col justify-between gap-2 rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-4 text-left transition-colors hover:border-[var(--md-primary)]/55 hover:bg-[var(--md-surface-container-high)]/80"
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="font-display text-xs font-bold text-[var(--md-on-surface)]">
                    {card.title}
                  </span>
                  <span
                    className={`shrink-0 rounded border px-1.5 py-0.5 font-mono text-[11px] font-semibold ${badgeStyle(
                      card.badge
                    )}`}
                  >
                    {card.badge}
                  </span>
                </div>
                <p className="text-[11px] text-[var(--md-on-surface-variant)] leading-relaxed">{card.detail}</p>
              </button>
            ));
          })()}
        </div>
      </motion.section>

      {/* Source Script Attribution Card */}
      <motion.section
        {...fadeUp(0.15)}
        className="rounded-2xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs text-[var(--md-on-surface-variant)]">
            <Radio className="h-3.5 w-3.5 text-[var(--md-primary)]" aria-hidden="true" />
            <span>@ITSME.CUYA</span>
          </div>
          <p className="font-mono text-sm font-semibold text-[var(--md-on-surface)]">
            itsmecuya/CUYARA-Core
          </p>
          <p className="text-xs text-[var(--md-on-surface-variant)]">
            {lang === 'id'
              ? 'Platform otomasi WhatsApp mandiri di Android dengan manajemen multi-bot, AI Gemini, media, dan pemantauan aktivitas.'
              : 'Self-contained Android WhatsApp automation platform with multi-bot management, Gemini AI, media tools, and live monitoring.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {onOpenBackgroundSetup && (
            <button
              type="button"
              onClick={onOpenBackgroundSetup}
              className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-3.5 py-1.5 text-xs font-medium ${
                reliabilityStatus?.allRequiredReady
                  ? 'border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/10 text-[var(--md-primary)] hover:border-[var(--md-primary)]'
                  : 'border-[#F59E0B]/55 bg-[#F59E0B]/15 text-[#92400E] dark:text-[#FBBF24] hover:bg-[#F59E0B]/25'
              }`}
            >
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {lang === 'id' ? 'Izin Latar Belakang' : 'Background Setup'}
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={() => onNavigate('github')}
            className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-3.5 py-1.5 text-xs font-medium ${
              releaseStatus?.hasUpdate
                ? 'border-[#F59E0B]/60 bg-[#F59E0B]/15 text-[#92400E] dark:text-[#FBBF24] hover:bg-[#F59E0B]/25'
                : 'border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container-high)] text-[var(--md-on-surface)] hover:border-[var(--md-primary)]/60'
            }`}
          >
            <BellRing className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {releaseStatus?.hasUpdate
                ? `Update ${releaseStatus.latestVersion}`
                : copy.controls.checkUpdate}
            </span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('architecture')}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container-high)] px-3.5 py-1.5 text-xs font-medium text-[var(--md-on-surface)] hover:border-[var(--md-primary)]/60"
          >
            <Package className="h-3.5 w-3.5 text-[var(--md-primary)]" aria-hidden="true" />
            <span>{lang === 'id' ? 'Cek Dependencies & Bridge' : 'View Dependencies & Bridge'}</span>
          </button>
          <a
            href={AUTOREADSTORY_SOURCE_REPO}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[var(--md-primary-container)] px-3.5 py-1.5 text-xs font-semibold text-[var(--md-on-surface)] hover:brightness-110"
          >
            <span>GitHub Repo</span>
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        </div>
      </motion.section>
    </div>
  );
};
