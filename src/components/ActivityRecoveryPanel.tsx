import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  PlugZap,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldAlert,
  Wifi,
} from 'lucide-react';
import type {
  AnalyticsSnapshot,
  BotLanguage,
  BotLogEntry,
  BotRuntimeInfo,
  PluginRegistrySnapshot,
  SystemMonitorSnapshot,
} from '../core/autoReadStoryTypes';
import type { LocalRuntimeStatusPayload } from '../core/apiBase';
import type { BackendReliabilitySnapshot } from '../core/backendReliability';
import { formatIndonesianDateTime, formatIndonesianTimeOnly } from '../core/timeFormat';
import {
  CoreActionButton,
  CoreCard,
  CoreEmptyState,
  CoreSectionHeader,
  CoreStatTile,
  CoreStatusTag,
} from './CorePrimitives';

interface ActivityMonitorSectionProps {
  language?: BotLanguage;
  logs: BotLogEntry[];
  analytics: AnalyticsSnapshot | null;
  systemMonitor: SystemMonitorSnapshot | null;
  onRefreshAnalytics?: () => Promise<void>;
}

export const ActivityMonitorSection: React.FC<ActivityMonitorSectionProps> = ({
  language = 'id',
  logs,
  analytics,
  systemMonitor,
  onRefreshAnalytics,
}) => {
  const isId = language === 'id';
  const [query, setQuery] = useState('');
  const [levelFilter, setLevelFilter] = useState<'ALL' | 'INFO' | 'SUCCESS' | 'WARN' | 'ERROR'>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [selectedEvent, setSelectedEvent] = useState<BotLogEntry | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const entry of logs) {
      set.add(entry.category);
    }
    return Array.from(set).sort();
  }, [logs]);

  const filteredEvents = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return [...logs]
      .reverse()
      .filter((entry) => {
        if (levelFilter !== 'ALL' && entry.severity !== levelFilter) return false;
        if (categoryFilter !== 'ALL' && entry.category !== categoryFilter) return false;
        if (!needle) return true;
        return (
          entry.message.toLowerCase().includes(needle) ||
          entry.category.toLowerCase().includes(needle)
        );
      })
      .slice(0, 120);
  }, [logs, query, levelFilter, categoryFilter]);

  const handleRefresh = async () => {
    if (!onRefreshAnalytics) return;
    setRefreshing(true);
    try {
      await onRefreshAnalytics();
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <div className="space-y-5">
      <CoreCard>
        <CoreSectionHeader
          title={isId ? 'Ringkasan Aktivitas Nyata Runtime' : 'Observed Runtime Activity Summary'}
          subtitle={
            isId
              ? 'Statistik aktivitas teramati langsung oleh engine WhatsApp dan modul otomasi — tidak menggunakan angka simulasi.'
              : 'Real observed activity metrics recorded by WhatsApp and automation engines.'
          }
          action={
            onRefreshAnalytics ? (
              <CoreActionButton
                size="sm"
                variant="telemetry"
                loading={refreshing}
                icon={<RefreshCw className="h-3.5 w-3.5" />}
                onClick={() => void handleRefresh()}
              >
                {isId ? 'Segarkan' : 'Refresh'}
              </CoreActionButton>
            ) : undefined
          }
        />

        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <CoreStatTile
            label={isId ? 'Pesan Masuk' : 'Incoming'}
            value={analytics?.messagesIn ?? 0}
            tone="cyan"
          />
          <CoreStatTile
            label={isId ? 'Story Terbaca' : 'Stories Read'}
            value={analytics?.storiesRead ?? 0}
            tone="emerald"
          />
          <CoreStatTile
            label={isId ? 'Auto Reply' : 'Auto Replies'}
            value={analytics?.autoRepliesSent ?? 0}
          />
          <CoreStatTile
            label={isId ? 'Workflow / Tugas' : 'Workflows'}
            value={analytics?.workflowsExecuted ?? 0}
          />
          <CoreStatTile
            label={isId ? 'Pesan Dihapus' : 'Deleted Captured'}
            value={analytics?.antiDeleteTriggered ?? 0}
            tone="warning"
          />
          <CoreStatTile
            label={isId ? 'Error Runtime' : 'Runtime Errors'}
            value={analytics?.errorsCount ?? 0}
          />
        </div>

        {systemMonitor ? (
          <p className="mt-3 text-xs text-[var(--md-on-surface-variant)]">
            {isId ? 'Status Worker:' : 'Worker Status:'}{' '}
            <span className="font-mono text-[var(--md-primary)]">
              {systemMonitor.powerThermal?.thermalState ?? 'NORMAL'}
            </span>{' '}
            ·{' '}
            <span className="font-mono">
              RSS {systemMonitor.memoryRssMb} MB · Queue{' '}
              {(systemMonitor.performance?.queues.story.pending ?? 0) +
                (systemMonitor.performance?.queues.media.pending ?? 0) +
                (systemMonitor.performance?.queues.background.pending ?? 0)}
            </span>
          </p>
        ) : null}
      </CoreCard>

      <CoreCard>
        <CoreSectionHeader
          title={isId ? 'Aliran Aktivitas & Event Inspector' : 'Activity Stream & Event Inspector'}
          subtitle={
            isId
              ? 'Cari berdasarkan kata kunci, kategori modul, atau tingkat keparahan.'
              : 'Filter by keyword, module category, or severity.'
          }
        />

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--md-on-surface-muted)]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={isId ? 'Cari aktivitas atau kategori...' : 'Search activity or category...'}
              className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] py-2 pl-9 pr-3 text-xs text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label={isId ? 'Filter kategori aktivitas' : 'Filter activity category'}
            className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-xs text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
          >
            <option value="ALL">{isId ? 'Semua Kategori' : 'All Categories'}</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <div className="inline-flex rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-0.5 text-xs">
            {(['ALL', 'INFO', 'SUCCESS', 'WARN', 'ERROR'] as const).map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => setLevelFilter(lvl)}
                className={`rounded-md px-2.5 py-1.5 font-medium whitespace-nowrap ${
                  levelFilter === lvl
                    ? 'bg-[var(--md-primary-container)] text-[var(--md-on-surface)]'
                    : 'text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]'
                }`}
              >
                {lvl}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4">
          {filteredEvents.length === 0 ? (
            <CoreEmptyState
              title={isId ? 'Belum Ada Aktivitas Cocok' : 'No Matching Events'}
              description={
                isId
                  ? 'Belum ada event pada kategori atau filter yang dipilih.'
                  : 'No events matched the selected filters.'
              }
            />
          ) : (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
              <div className="lg:col-span-7 max-h-96 overflow-y-auto rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] divide-y divide-black/[0.08] dark:divide-white/[0.08]">
                {filteredEvents.map((ev) => {
                  const active = selectedEvent?.id === ev.id;
                  const levelCls =
                    ev.severity === 'ERROR'
                      ? 'text-[#9F1239] dark:text-[#FB7185]'
                      : ev.severity === 'WARN'
                        ? 'text-[#92400E] dark:text-[#FBBF24]'
                        : ev.severity === 'SUCCESS'
                          ? 'text-[#065F46] dark:text-[#34D399]'
                          : 'text-[var(--md-primary)]';
                  return (
                    <button
                      key={ev.id}
                      type="button"
                      onClick={() => setSelectedEvent(ev)}
                      className={`w-full text-left px-3.5 py-2.5 transition-colors flex items-start justify-between gap-3 ${
                        active ? 'bg-[var(--md-surface-container-high)]' : 'hover:bg-[var(--md-surface-container)]'
                      }`}
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-2 text-[11px] font-mono">
                          <span className={`font-semibold ${levelCls}`}>{ev.severity}</span>
                          <span className="text-[var(--md-on-surface-muted)]">·</span>
                          <span className="text-[var(--md-on-surface-variant)]">{ev.category}</span>
                        </div>
                        <p className="text-xs text-[var(--md-on-surface)] line-clamp-2 break-words">
                          {ev.message}
                        </p>
                      </div>
                      <span className="font-mono text-[11px] text-[var(--md-on-surface-muted)] shrink-0 tabular-nums">
                        {formatIndonesianTimeOnly(ev.timestampMs)}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="lg:col-span-5 rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-4">
                {selectedEvent ? (
                  <div className="space-y-3 text-xs">
                    <div className="flex items-center justify-between gap-2 border-b border-black/[0.08] dark:border-white/[0.08] pb-2">
                      <span className="font-semibold text-[var(--md-on-surface)]">
                        {isId ? 'Detail Event' : 'Event Detail'}
                      </span>
                      <span className="font-mono text-[11px] text-[var(--md-primary)]">
                        {selectedEvent.category}
                      </span>
                    </div>
                    <p className="text-xs leading-relaxed text-[var(--md-on-surface)] break-words">
                      {selectedEvent.message}
                    </p>
                    <dl className="space-y-1 font-mono text-[11px] text-[var(--md-on-surface-variant)]">
                      <div className="flex justify-between gap-2">
                        <dt>Level:</dt>
                        <dd className="text-[var(--md-on-surface)]">{selectedEvent.severity}</dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt>Timestamp:</dt>
                        <dd className="text-[var(--md-on-surface)]">
                          {formatIndonesianDateTime(selectedEvent.timestampMs)}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt>Event ID:</dt>
                        <dd className="text-[var(--md-on-surface-muted)] truncate max-w-[180px]">{selectedEvent.id}</dd>
                      </div>
                    </dl>
                  </div>
                ) : (
                  <div className="flex h-full min-h-[140px] items-center justify-center text-center text-xs text-[var(--md-on-surface-muted)]">
                    {isId
                      ? 'Ketuk salah satu baris aktivitas untuk melihat detail lengkap.'
                      : 'Select an activity row to inspect full details.'}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </CoreCard>
    </div>
  );
};

interface ErrorRecoveryCenterSectionProps {
  language?: BotLanguage;
  botInfo: BotRuntimeInfo;
  localRuntimeStatus: LocalRuntimeStatusPayload | null;
  reliabilitySnap: BackendReliabilitySnapshot;
  pluginSnapshot: PluginRegistrySnapshot | null;
  onProbeBackend: () => Promise<void>;
  onReconnectWhatsApp: () => Promise<void>;
  onRestartLocalRuntime?: () => void;
  onOpenMigration?: () => void;
}

export const ErrorRecoveryCenterSection: React.FC<ErrorRecoveryCenterSectionProps> = ({
  language = 'id',
  botInfo,
  localRuntimeStatus,
  reliabilitySnap,
  pluginSnapshot,
  onProbeBackend,
  onReconnectWhatsApp,
  onRestartLocalRuntime,
  onOpenMigration,
}) => {
  const isId = language === 'id';
  const [busyAction, setBusyAction] = useState<'probe' | 'reconnect' | null>(null);
  const [actionResult, setActionResult] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const failedPlugins = useMemo(
    () => (pluginSnapshot?.plugins ?? []).filter((p) => Boolean(p.lastError)),
    [pluginSnapshot]
  );

  const latestErrorMessage =
    localRuntimeStatus?.lastError ||
    reliabilitySnap.lastError?.message ||
    botInfo.lastError ||
    failedPlugins[0]?.lastError ||
    null;

  const affectedComponent = localRuntimeStatus?.lastError
    ? 'Android Embedded Node.js Runtime'
    : reliabilitySnap.lastError?.endpoint
      ? `API Bridge (${reliabilitySnap.lastError.endpoint})`
      : botInfo.lastError
        ? 'WhatsApp Transport (Baileys)'
        : failedPlugins[0]
          ? `OpenPluginHost (${failedPlugins[0].name})`
          : isId
            ? 'Semua Komponen Normal'
            : 'All Components Nominal';

  const handleProbe = async () => {
    setBusyAction('probe');
    setActionResult(null);
    setActionError(null);
    try {
      await onProbeBackend();
      setActionResult(
        isId ? 'Probe & sinkronisasi runtime selesai.' : 'Runtime probe & sync completed.'
      );
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : isId
            ? 'Probe backend gagal dijalankan.'
            : 'Backend probe failed.'
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleReconnect = async () => {
    setBusyAction('reconnect');
    setActionResult(null);
    setActionError(null);
    try {
      await onReconnectWhatsApp();
      setActionResult(
        isId ? 'Permintaan reconnect WhatsApp dikirim ke runtime.' : 'WhatsApp reconnect dispatched.'
      );
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : isId
            ? 'Permintaan reconnect WhatsApp gagal dikirim.'
            : 'Failed to dispatch WhatsApp reconnect.'
      );
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <div className="space-y-5">
      <CoreCard>
        <CoreSectionHeader
          title={isId ? 'Pusat Error & Pemulihan Sistem' : 'Error & System Recovery Center'}
          subtitle={
            isId
              ? 'Pantau insiden terbaru, komponen terdampak, riwayat reconnect, dan jalankan pemulihan terpandu tanpa kehilangan sesi atau konfigurasi.'
              : 'Monitor active errors, affected subsystems, reconnect attempts, and run safe recovery actions.'
          }
          action={
            <CoreStatusTag
              tone={latestErrorMessage ? 'warning' : 'emerald'}
              label={latestErrorMessage ? (isId ? 'Perlu Perhatian' : 'Attention Needed') : 'Nominal'}
            />
          }
        />

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <CoreStatTile
            label={isId ? 'Komponen Terdampak' : 'Affected Subsystem'}
            value={affectedComponent}
            tone={latestErrorMessage ? 'warning' : 'emerald'}
            mono={false}
          />
          <CoreStatTile
            label={isId ? 'Status Reconnect WA' : 'WA Reconnect Status'}
            value={`${botInfo.reconnectRecoveryStatus ?? 'IDLE'} (#${botInfo.reconnectAttempts ?? 0}${botInfo.networkState ? ` · ${botInfo.networkState}` : ''})`}
            tone="cyan"
          />
          <CoreStatTile
            label={isId ? 'Insiden API Tercatat' : 'Recorded API Failures'}
            value={reliabilitySnap.diagnostics.filter((d) => d.lifecycleState !== 'READY').length}
            tone={reliabilitySnap.diagnostics.length > 0 ? 'warning' : 'neutral'}
          />
        </div>

        {/* Latest Incident Box */}
        <div className="mt-4 rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-4 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--md-on-surface)]">
              {latestErrorMessage ? (
                <AlertTriangle className="h-4 w-4 text-[#92400E] dark:text-[#FBBF24]" />
              ) : (
                <CheckCircle2 className="h-4 w-4 text-[var(--md-primary)]" />
              )}
              <span>{isId ? 'Diagnosa Insiden Terakhir' : 'Latest Incident Diagnosis'}</span>
            </span>
            {reliabilitySnap.lastError?.correlationId ? (
              <span className="font-mono text-[11px] text-[var(--md-on-surface-muted)]">
                id:{reliabilitySnap.lastError.correlationId}
              </span>
            ) : null}
          </div>

          {latestErrorMessage ? (
            <div className="space-y-1.5 text-xs">
              <p className="text-[#9F1239] dark:text-[#FB7185] font-mono break-words">{latestErrorMessage}</p>
              {reliabilitySnap.lastError?.recoveryAction ? (
                <p className="text-[var(--md-on-surface-variant)]">
                  <strong className="text-[var(--md-on-surface)]">Rekomendasi:</strong>{' '}
                  {reliabilitySnap.lastError.recoveryAction}
                </p>
              ) : null}
            </div>
          ) : (
            <p className="text-xs text-[var(--md-on-surface-variant)]">
              {isId
                ? 'Tidak ada error aktif terdeteksi pada runtime lokal, bridge API, maupun socket WhatsApp.'
                : 'No active errors detected across local runtime, API bridge, or WhatsApp socket.'}
            </p>
          )}
        </div>

        {/* Safe Recovery Controls */}
        <div className="mt-4 flex flex-wrap items-center gap-2.5">
          <CoreActionButton
            variant="primary"
            loading={busyAction === 'probe'}
            icon={<Activity className="h-4 w-4" />}
            onClick={() => void handleProbe()}
          >
            {isId ? 'Probe & Pulihkan Bridge' : 'Probe & Recover Bridge'}
          </CoreActionButton>
          <CoreActionButton
            variant="telemetry"
            loading={busyAction === 'reconnect'}
            icon={<Wifi className="h-4 w-4" />}
            onClick={() => void handleReconnect()}
          >
            {isId ? 'Reconnect WhatsApp' : 'Reconnect WhatsApp'}
          </CoreActionButton>
          {onRestartLocalRuntime ? (
            <CoreActionButton
              variant="secondary"
              icon={<RotateCcw className="h-4 w-4" />}
              onClick={onRestartLocalRuntime}
            >
              {isId ? 'Restart Runtime Lokal' : 'Restart Local Runtime'}
            </CoreActionButton>
          ) : null}
          {onOpenMigration ? (
            <CoreActionButton variant="ghost" onClick={onOpenMigration}>
              {isId ? 'Buka Migrasi & Cadangan →' : 'Open Migration & Backups →'}
            </CoreActionButton>
          ) : null}
        </div>

        {actionResult ? (
          <p className="mt-3 text-xs text-[var(--md-primary)] font-medium">{actionResult}</p>
        ) : null}
        {actionError ? (
          <p className="mt-3 text-xs text-[#9F1239] dark:text-[#FB7185] font-medium">{actionError}</p>
        ) : null}
      </CoreCard>

      {/* Diagnostics Log & Failed Plugins */}
      {failedPlugins.length > 0 ? (
        <CoreCard>
          <CoreSectionHeader
            title={isId ? 'Plugin Dengan Error' : 'Errored Plugins'}
            subtitle={
              isId
                ? 'OpenPluginHost mengisolasi error plugin agar runtime utama tetap berjalan.'
                : 'OpenPluginHost isolates plugin errors from the core WhatsApp runtime.'
            }
          />
          <ul className="mt-3 divide-y divide-black/[0.08] dark:divide-white/[0.08]">
            {failedPlugins.map((p) => (
              <li key={p.id} className="py-2.5 flex items-start gap-2.5 text-xs">
                <PlugZap className="h-4 w-4 text-[#9F1239] dark:text-[#FB7185] shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <p className="font-semibold text-[var(--md-on-surface)]">
                    {p.name} ({p.id})
                  </p>
                  <p className="font-mono text-[11px] text-[#9F1239] dark:text-[#FB7185] break-words">{p.lastError}</p>
                </div>
              </li>
            ))}
          </ul>
        </CoreCard>
      ) : null}

      <CoreCard>
        <CoreSectionHeader
          title={isId ? 'Riwayat Trace Kegagalan & Auto-Retry API' : 'API Failure & Recovery Trace'}
        />
        {reliabilitySnap.diagnostics.length === 0 ? (
          <div className="mt-4">
            <CoreEmptyState
              title={isId ? 'Belum Ada Insiden Tercatat' : 'No Recorded Incidents'}
              description={
                isId
                  ? 'Semua permintaan ke backend lokal merespons dengan sehat pada sesi ini.'
                  : 'All backend requests succeeded during this session.'
              }
            />
          </div>
        ) : (
          <div className="mt-4 rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] divide-y divide-black/[0.08] dark:divide-white/[0.08]">
            {reliabilitySnap.diagnostics.slice(0, 15).map((item) => (
              <div key={item.id} className="p-3 text-xs space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-mono text-[11px]">
                    <ShieldAlert
                      className={`h-3.5 w-3.5 shrink-0 ${
                        item.lifecycleState === 'READY' ? 'text-[#065F46] dark:text-[#34D399]' : 'text-[#9F1239] dark:text-[#FB7185]'
                      }`}
                    />
                    <span className="text-[var(--md-on-surface)]">
                      {item.domain} {item.endpoint}
                    </span>
                  </span>
                  <span className="font-mono text-[11px] text-[var(--md-on-surface-muted)]">{item.localTime}</span>
                </div>
                <p className="text-[var(--md-on-surface-variant)]">{item.message}</p>
                <p className="font-mono text-[11px] text-[var(--md-on-surface-muted)]">
                  {item.category} · id:{item.correlationId}
                  {item.recoveryAction ? ` · ${item.recoveryAction}` : ''}
                </p>
              </div>
            ))}
          </div>
        )}
      </CoreCard>
    </div>
  );
};
