import React, { useEffect, useState } from 'react';
import {
  Activity,
  Cpu,
  PlugZap,
  ShieldAlert,
  Smartphone,
  Wifi,
  X,
} from 'lucide-react';
import type {
  BotLanguage,
  BotRuntimeInfo,
  PluginRegistrySnapshot,
  SystemMonitorSnapshot,
} from '../core/autoReadStoryTypes';
import type { LocalRuntimeStatusPayload } from '../core/apiBase';
import type { BackendReliabilitySnapshot } from '../core/backendReliability';
import type { ExperienceMode, TechnicalDrawerTab } from '../core/corePreferences';
import {
  hasPersistedBotSession,
  resolveAuthSessionDisplay,
} from '../core/authSessionViewModel';
import { CoreActionButton, CoreStatTile, CoreStatusTag } from './CorePrimitives';

interface TechnicalDrawerProps {
  open: boolean;
  initialTab?: TechnicalDrawerTab;
  language?: BotLanguage;
  experienceMode: ExperienceMode;
  onChangeExperienceMode: (mode: ExperienceMode) => void;
  onClose: () => void;
  botInfo: BotRuntimeInfo;
  systemMonitor: SystemMonitorSnapshot | null;
  pluginSnapshot: PluginRegistrySnapshot | null;
  localRuntimeStatus: LocalRuntimeStatusPayload | null;
  reliabilitySnap: BackendReliabilitySnapshot;
  isMockMode: boolean;
  onRefreshMonitor?: () => Promise<void>;
}

const DRAWER_TABS: Array<{
  id: TechnicalDrawerTab;
  labelId: string;
  labelEn: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'runtime', labelId: 'Runtime Node', labelEn: 'Node Runtime', icon: Cpu },
  { id: 'whatsapp', labelId: 'Transport WA', labelEn: 'WA Transport', icon: Wifi },
  { id: 'plugins', labelId: 'Plugin Host', labelEn: 'Plugin Host', icon: PlugZap },
  { id: 'bridge', labelId: 'Bridge Android', labelEn: 'Android Bridge', icon: Smartphone },
  { id: 'reliability', labelId: 'Diagnostik', labelEn: 'Diagnostics', icon: ShieldAlert },
];

export const TechnicalDrawer: React.FC<TechnicalDrawerProps> = ({
  open,
  initialTab = 'runtime',
  language = 'id',
  experienceMode,
  onChangeExperienceMode,
  onClose,
  botInfo,
  systemMonitor,
  pluginSnapshot,
  localRuntimeStatus,
  reliabilitySnap,
  isMockMode,
  onRefreshMonitor,
}) => {
  const isId = language === 'id';
  const [activeTab, setActiveTab] = useState<TechnicalDrawerTab>(initialTab);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    if (open) {
      setActiveTab(initialTab);
    }
  }, [open, initialTab]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const uptimeSec = Math.floor((botInfo.uptimeMs ?? 0) / 1000);
  const formattedUptime =
    uptimeSec >= 3600
      ? `${Math.floor(uptimeSec / 3600)}j ${Math.floor((uptimeSec % 3600) / 60)}m`
      : uptimeSec >= 60
        ? `${Math.floor(uptimeSec / 60)}m ${uptimeSec % 60}d`
        : `${uptimeSec}d`;

  const plugins = pluginSnapshot?.plugins ?? [];
  const erroredPlugins = plugins.filter((p) => Boolean(p.lastError));

  const handleRefresh = async () => {
    if (!onRefreshMonitor) return;
    setRefreshing(true);
    try {
      await onRefreshMonitor();
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[var(--md-surface-dim)]/75 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={isId ? 'Drawer Teknis Lanjutan' : 'Advanced Technical Drawer'}
      onClick={onClose}
    >
      <aside
        onClick={(e) => e.stopPropagation()}
        className="flex h-full w-full max-w-xl flex-col border-l border-black/[0.08] dark:border-white/[0.08] lg-modal-glass"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-5 py-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <Activity className="h-4 w-4 text-[var(--md-primary)] shrink-0" aria-hidden="true" />
              <h2 className="font-display text-base font-bold text-[var(--md-on-surface)]">
                {isId ? 'Inspector Teknis Core' : 'Core Technical Inspector'}
              </h2>
              <CoreStatusTag
                tone={reliabilitySnap.lifecycleState === 'READY' ? 'emerald' : 'cyan'}
                label={reliabilitySnap.lifecycleState}
              />
            </div>
            <p className="mt-1 text-xs text-[var(--md-on-surface-variant)]">
              {isId
                ? 'Telemetri runtime nyata tersanitasi — tanpa kredensial, token, atau sesi pairing.'
                : 'Sanitized live runtime telemetry — zero credentials, tokens, or pairing keys.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isId ? 'Tutup Drawer Teknis' : 'Close Technical Drawer'}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] text-[var(--md-on-surface-variant)] hover:border-black/[0.14] dark:hover:border-white/[0.14] hover:text-[var(--md-on-surface)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Experience Mode Quick Switch + Tab Bar */}
        <div className="border-b border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)]/70 px-5 py-3 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-[var(--md-on-surface-variant)]">
              {isId ? 'Mode Antarmuka Utama:' : 'Primary Interface Mode:'}
            </span>
            <div className="inline-flex rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-0.5 text-xs">
              <button
                type="button"
                onClick={() => onChangeExperienceMode('BEGINNER')}
                className={`rounded-md px-2.5 py-1 font-medium whitespace-nowrap ${
                  experienceMode === 'BEGINNER'
                    ? 'bg-[var(--md-primary-container)] text-[var(--md-on-surface)]'
                    : 'text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]'
                }`}
              >
                {isId ? 'Terpandu (Pemula)' : 'Beginner Guided'}
              </button>
              <button
                type="button"
                onClick={() => onChangeExperienceMode('ADVANCED')}
                className={`rounded-md px-2.5 py-1 font-medium whitespace-nowrap ${
                  experienceMode === 'ADVANCED'
                    ? 'bg-[var(--md-primary-container)] text-[var(--md-on-surface)]'
                    : 'text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]'
                }`}
              >
                {isId ? 'Teknis Lanjutan' : 'Advanced'}
              </button>
            </div>
          </div>

          <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
            {DRAWER_TABS.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                    active
                      ? 'border-[var(--md-primary)]/50 bg-[var(--md-primary-container)]/15 text-[var(--md-primary)]'
                      : 'border-transparent bg-transparent text-[var(--md-on-surface-variant)] hover:bg-[var(--md-surface-container-high)] hover:text-[var(--md-on-surface)]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span>{isId ? tab.labelId : tab.labelEn}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
          {activeTab === 'runtime' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <CoreStatTile
                  label={isId ? 'Siklus Runtime' : 'Runtime Lifecycle'}
                  value={botInfo.runtimeState ?? reliabilitySnap.lifecycleState}
                  tone="cyan"
                />
                <CoreStatTile
                  label={isId ? 'Uptime Aktual' : 'Actual Uptime'}
                  value={formattedUptime}
                  tone="emerald"
                />
                <CoreStatTile
                  label="Node.js / Engine"
                  value={systemMonitor?.nodeVersion ?? 'Embedded'}
                />
                <CoreStatTile
                  label="Memory RSS / Heap"
                  value={
                    systemMonitor
                      ? `${systemMonitor.memoryRssMb} MB / ${systemMonitor.heapUsedMb} MB`
                      : 'N/A'
                  }
                />
              </div>

              <div className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-4 space-y-2.5">
                <p className="font-semibold text-[var(--md-on-surface)]">
                  {isId ? 'Antrean Proses Aktif (Queue & Thermal)' : 'Active Process Queues & Thermal'}
                </p>
                {systemMonitor ? (
                  <div className="grid grid-cols-2 gap-2 font-mono text-[11px] text-[var(--md-on-surface)] tabular-nums">
                    <div>Story Queue: {systemMonitor.performance?.queues.story.pending ?? 0}</div>
                    <div>Media Queue: {systemMonitor.performance?.queues.media.pending ?? 0}</div>
                    <div>Background Tasks: {systemMonitor.performance?.queues.background.pending ?? 0}</div>
                    <div>AI Queue: {systemMonitor.performance?.queues.aiReply.pending ?? 0}</div>
                    <div className="col-span-2 text-[var(--md-on-surface-variant)]">
                      Thermal: {systemMonitor.powerThermal?.thermalState ?? 'NORMAL'} · Active Workers:{' '}
                      {(systemMonitor.performance?.queues.story.active ?? 0) +
                        (systemMonitor.performance?.queues.media.active ?? 0) +
                        (systemMonitor.performance?.queues.background.active ?? 0) +
                        (systemMonitor.performance?.queues.aiReply.active ?? 0)}
                    </div>
                  </div>
                ) : (
                  <p className="text-[var(--md-on-surface-variant)]">
                    {isId
                      ? 'Snapshot monitor sistem belum diterima. Ketuk Segarkan Data di bawah.'
                      : 'System monitor snapshot not yet loaded.'}
                  </p>
                )}
              </div>
            </div>
          )}

          {activeTab === 'whatsapp' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <CoreStatTile
                  label={isId ? 'Status Koneksi WA' : 'WA Connection State'}
                  value={botInfo.unifiedConnectionState ?? botInfo.connectionState}
                  tone={
                    botInfo.connectionState === 'CONNECTED'
                      ? 'emerald'
                      : botInfo.unifiedConnectionState === 'SESSION_RESTORING' ||
                          botInfo.connectionState === 'NETWORK_OFFLINE' ||
                          botInfo.connectionState === 'RECONNECTING'
                        ? 'cyan'
                        : botInfo.unifiedConnectionState === 'SESSION_INVALID' ||
                            botInfo.unifiedConnectionState === 'RECOVERY_FAILED'
                          ? 'error'
                          : 'warning'
                  }
                />
                <CoreStatTile
                  label={isId ? 'Pemulihan Reconnect' : 'Reconnect Status'}
                  value={botInfo.reconnectRecoveryStatus ?? 'IDLE'}
                  tone="cyan"
                />
                <CoreStatTile
                  label={isId ? 'Percobaan & Jaringan' : 'Attempts & Network'}
                  value={`#${botInfo.reconnectAttempts ?? 0} · ${botInfo.networkState ?? 'UNKNOWN'}`}
                />
                <CoreStatTile
                  label={isId ? 'Status Sesi Auth' : 'Auth Session State'}
                  value={
                    resolveAuthSessionDisplay({
                      info: botInfo,
                      hydrated: true,
                      language,
                    }).label
                  }
                  tone={
                    botInfo.authSessionStatus === 'AUTH_SESSION_INVALID' ||
                    botInfo.connectionState === 'LOGGED_OUT'
                      ? 'error'
                      : hasPersistedBotSession(botInfo)
                        ? 'emerald'
                        : 'warning'
                  }
                />
              </div>

              <div className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-4 space-y-2">
                <p className="font-semibold text-[var(--md-on-surface)]">
                  {isId ? 'Detail Sesi Akun Aktif (Tersanitasi)' : 'Active Account Telemetry'}
                </p>
                <dl className="space-y-1.5 font-mono text-[11px]">
                  <div className="flex justify-between gap-2">
                    <dt className="text-[var(--md-on-surface-variant)]">Bot Profile ID:</dt>
                    <dd className="text-[var(--md-on-surface)]">{botInfo.botId ?? 'default'}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-[var(--md-on-surface-variant)]">Transport Mode:</dt>
                    <dd className="text-[var(--md-on-surface)]">
                      {isMockMode ? 'Web Preview Mock' : 'Baileys Real Socket'}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-[var(--md-on-surface-variant)]">Detailed State:</dt>
                    <dd className="text-[var(--md-primary)]">{botInfo.detailedState ?? botInfo.connectionState}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-[var(--md-on-surface-variant)]">Session Present:</dt>
                    <dd className="text-[var(--md-on-surface)]">
                      {hasPersistedBotSession(botInfo)
                        ? `Yes (${botInfo.authSessionStatus ?? botInfo.sessionState ?? 'VALID'} · Isolated Core)`
                        : 'No'}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-[var(--md-on-surface-variant)]">Network Online:</dt>
                    <dd className="text-[var(--md-on-surface)]">
                      {botInfo.networkOnline === false
                        ? 'false (OFFLINE)'
                        : botInfo.networkOnline === true
                          ? `true (${botInfo.networkTransport ?? 'ONLINE'})`
                          : 'UNKNOWN'}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-[var(--md-on-surface-variant)]">Recovery Backoff:</dt>
                    <dd className="text-[var(--md-on-surface)]">
                      {typeof botInfo.currentRetryDelayMs === 'number'
                        ? `${Math.round(botInfo.currentRetryDelayMs / 1000)}s`
                        : '-'}
                      {botInfo.recoveryResult ? ` · ${botInfo.recoveryResult}` : ''}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-[var(--md-on-surface-variant)]">Last Reconnect Reason:</dt>
                    <dd className="text-[var(--md-on-surface)] text-right">{botInfo.lastReconnectReason || '-'}</dd>
                  </div>
                </dl>
              </div>
            </div>
          )}

          {activeTab === 'plugins' && (
            <div className="space-y-4">
              <div className="grid grid-cols-3 gap-3">
                <CoreStatTile label="Total Plugin" value={plugins.length} tone="cyan" />
                <CoreStatTile
                  label="Aktif"
                  value={plugins.filter((p) => p.enabled).length}
                  tone="emerald"
                />
                <CoreStatTile
                  label="Error"
                  value={erroredPlugins.length}
                  tone={erroredPlugins.length > 0 ? 'error' : 'neutral'}
                />
              </div>

              <div className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-4 space-y-2.5">
                <p className="font-semibold text-[var(--md-on-surface)]">OpenPluginHost Registry</p>
                {plugins.length === 0 ? (
                  <p className="text-[var(--md-on-surface-variant)]">
                    {isId ? 'Tidak ada plugin terdaftar saat ini.' : 'No plugins registered.'}
                  </p>
                ) : (
                  <ul className="divide-y divide-black/[0.08] dark:divide-white/[0.08]">
                    {plugins.map((plugin) => (
                      <li key={plugin.id} className="py-2 flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="font-medium text-[var(--md-on-surface)] truncate">{plugin.name}</p>
                          <p className="font-mono text-[11px] text-[var(--md-on-surface-muted)]">
                            {plugin.id} · v{plugin.version}
                          </p>
                          {plugin.lastError ? (
                            <p className="mt-1 text-[11px] text-[#9F1239] dark:text-[#FB7185]">{plugin.lastError}</p>
                          ) : null}
                        </div>
                        <span
                          className={`font-mono text-[11px] shrink-0 ${
                            plugin.lastError
                              ? 'text-[#9F1239] dark:text-[#FB7185]'
                              : plugin.enabled
                                ? 'text-[var(--md-primary)]'
                                : 'text-[var(--md-on-surface-muted)]'
                          }`}
                        >
                          {plugin.lastError ? 'ERROR' : plugin.enabled ? 'ENABLED' : 'DISABLED'}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}

          {activeTab === 'bridge' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <CoreStatTile
                  label="Native Mode"
                  value={localRuntimeStatus?.runtimeEngine === 'ANDROID_NATIVE' ? 'Android APK Bridge' : 'Web Browser'}
                  tone="cyan"
                />
                <CoreStatTile
                  label="Local Runtime"
                  value={
                    localRuntimeStatus?.state ??
                    (isMockMode ? 'MOCK_PREVIEW' : reliabilitySnap.lifecycleState)
                  }
                  tone={
                    localRuntimeStatus?.state === 'ERROR' ||
                    (!localRuntimeStatus &&
                      !isMockMode &&
                      (!reliabilitySnap.reachable || reliabilitySnap.lifecycleState === 'UNAVAILABLE'))
                      ? 'error'
                      : !localRuntimeStatus &&
                          !isMockMode &&
                          (reliabilitySnap.lifecycleState === 'STARTING' ||
                            reliabilitySnap.lifecycleState === 'RESTARTING')
                        ? 'warning'
                        : 'emerald'
                  }
                />
              </div>

              <div className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-4 space-y-2">
                <p className="font-semibold text-[var(--md-on-surface)]">
                  __CuyaraCoreSystemBridge Status (Sanitized)
                </p>
                <dl className="space-y-1.5 font-mono text-[11px]">
                  <div className="flex justify-between gap-2">
                    <dt className="text-[var(--md-on-surface-variant)]">Package Target:</dt>
                    <dd className="text-[var(--md-primary)]">wa.agent.cuya</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-[var(--md-on-surface-variant)]">Loopback Port:</dt>
                    <dd className="text-[var(--md-on-surface)]">
                      {localRuntimeStatus?.port ??
                        (isMockMode
                          ? 'Mock Preview'
                          : typeof window !== 'undefined' && window.location.port
                            ? window.location.port
                            : 'HTTP Origin')}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-[var(--md-on-surface-variant)]">Server Running:</dt>
                    <dd className="text-[var(--md-on-surface)]">
                      {localRuntimeStatus
                        ? String(localRuntimeStatus.state === 'LISTENING')
                        : isMockMode
                          ? 'false (mock)'
                          : String(reliabilitySnap.ready && reliabilitySnap.reachable)}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-[var(--md-on-surface-variant)]">Storage Isolation:</dt>
                    <dd className="text-[var(--md-primary)]">core_bot / core_data / core_downloads</dd>
                  </div>
                </dl>
              </div>
            </div>
          )}

          {activeTab === 'reliability' && (
            <div className="space-y-4">
              <div className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-4 space-y-2">
                <p className="font-semibold text-[var(--md-on-surface)]">
                  {isId ? 'Jejak Diagnostik Request (Terbaru)' : 'Recent Request Diagnostics'}
                </p>
                {reliabilitySnap.diagnostics.length === 0 ? (
                  <p className="text-[var(--md-on-surface-variant)]">
                    {isId ? 'Belum ada catatan kegagalan API pada sesi ini.' : 'No recent API failure traces.'}
                  </p>
                ) : (
                  <ul className="divide-y divide-black/[0.08] dark:divide-white/[0.08]">
                    {reliabilitySnap.diagnostics.slice(0, 12).map((d) => (
                      <li key={d.id} className="py-2 space-y-1">
                        <div className="flex items-center justify-between gap-2 font-mono text-[11px]">
                          <span className={d.lifecycleState === 'READY' ? 'text-[#065F46] dark:text-[#34D399]' : 'text-[#9F1239] dark:text-[#FB7185]'}>
                            {d.domain} {d.endpoint}
                          </span>
                          <span className="text-[var(--md-on-surface-muted)]">{d.localTime}</span>
                        </div>
                        <p className="text-[11px] text-[var(--md-on-surface)]">{d.message}</p>
                        <p className="font-mono text-[11px] text-[var(--md-on-surface-muted)]">
                          id:{d.correlationId} · {d.category}
                          {d.httpStatus ? ` · HTTP ${d.httpStatus}` : ''}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 border-t border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-5 py-3">
          <span className="font-mono text-[11px] text-[var(--md-on-surface-muted)]">
            WA AGENT · Obsidian Emerald
          </span>
          <div className="flex items-center gap-2">
            {onRefreshMonitor ? (
              <CoreActionButton
                variant="telemetry"
                size="sm"
                loading={refreshing}
                onClick={() => void handleRefresh()}
              >
                {isId ? 'Segarkan Data' : 'Refresh'}
              </CoreActionButton>
            ) : null}
            <CoreActionButton variant="secondary" size="sm" onClick={onClose}>
              {isId ? 'Tutup' : 'Close'}
            </CoreActionButton>
          </div>
        </div>
      </aside>
    </div>
  );
};
