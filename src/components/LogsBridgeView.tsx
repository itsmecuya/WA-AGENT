import React, { useEffect, useMemo, useRef, useState } from 'react';
import type {
  AutoReadStoryConfig,
  BotLogCategory,
  BotLogEntry,
  BotLogSeverity,
  BotRuntimeInfo,
  CommandExecutionResult,
} from '../core/autoReadStoryTypes';
import type { MockAutoReadStoryBridge } from '../core/botBridge';
import type { BackendReliabilitySnapshot } from '../core/backendReliability';
import { formatIndonesianDateTime, formatIndonesianTimeOnly } from '../core/timeFormat';
import {
  DEFAULT_LOG_WINDOW_SIZE,
  formatExportedLogsText,
  getLogConnectionTone,
  getLogReliabilityBadgeTone,
  getLogSeverityFilterClass,
  getLogSeverityTextColor,
  getVisibleLogWindow,
  shouldAutoScrollLogs,
} from '../core/logsViewModel';
import {
  Trash2,
  Download,
  FlaskConical,
  Wifi,
  Eye,
  PhoneOff,
  UserX,
  ScanEye,
  Lock,
  Terminal,
  Pause,
  Play,
  ArrowDown,
  Search,
  Bot,
  Activity,
  RefreshCw,
  Send,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';

interface LogsBridgeViewProps {
  info: BotRuntimeInfo;
  config: AutoReadStoryConfig;
  logs: BotLogEntry[];
  wsConnected?: boolean;
  reliabilitySnap?: BackendReliabilitySnapshot | null;
  onRetryBackend?: () => Promise<void>;
  onExecuteCommand?: (commandText: string) => Promise<CommandExecutionResult>;
  mockController: MockAutoReadStoryBridge | null;
  defaultAutoScroll?: boolean;
  retentionLimit?: number;
  onClearLogs: () => void;
  onRefreshState: () => Promise<void>;
}

export const ALL_BOT_LOG_CATEGORIES: readonly BotLogCategory[] = [
  'CONNECTION',
  'STORY',
  'CALL',
  'GROUP',
  'VIEW_ONCE',
  'ANTI_DELETE',
  'ANTI_EDIT',
  'PRIORITY',
  'STICKER',
  'PLUGIN',
  'COMMAND',
  'POST_STORY',
  'CONTACTS',
  'AUTOMATION',
  'SCHEDULER',
  'QR_PDF',
  'WEBHOOK',
  'SECURITY',
  'BACKUP',
  'AI',
  'STORE',
  'PAYMENT',
  'NEWSLETTER',
  'SYSTEM',
] as const;

const LOG_CATEGORY_FILTERS: Array<'ALL' | BotLogCategory> = [
  'ALL',
  ...ALL_BOT_LOG_CATEGORIES,
];

const SEVERITY_FILTERS: Array<'ALL' | BotLogSeverity> = [
  'ALL',
  'INFO',
  'SUCCESS',
  'WARN',
  'ERROR',
];

function formatTerminalTime(timestampMs: number): string {
  return formatIndonesianTimeOnly(timestampMs);
}

export const LogsBridgeView: React.FC<LogsBridgeViewProps> = ({
  info,
  config,
  logs,
  wsConnected = false,
  reliabilitySnap = null,
  onRetryBackend,
  onExecuteCommand,
  mockController,
  defaultAutoScroll = true,
  retentionLimit = 250,
  onClearLogs,
  onRefreshState,
}) => {
  const lang = config.language;
  const [severityFilter, setSeverityFilter] = useState<'ALL' | BotLogSeverity>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | BotLogCategory>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [autoScroll, setAutoScroll] = useState(defaultAutoScroll);
  const [userScrolledUp, setUserScrolledUp] = useState(false);
  const [probingBackend, setProbingBackend] = useState(false);
  const [commandInput, setCommandInput] = useState('');
  const [commandBusy, setCommandBusy] = useState(false);
  const [commandResult, setCommandResult] = useState<CommandExecutionResult | null>(null);
  const [commandError, setCommandError] = useState<string | null>(null);
  const [showAllLogs, setShowAllLogs] = useState(false);

  const terminalRef = useRef<HTMLDivElement | null>(null);
  const pendingScrollAnchorRef = useRef<{ prevScrollHeight: number; prevScrollTop: number } | null>(null);

  useEffect(() => {
    setAutoScroll(defaultAutoScroll);
  }, [defaultAutoScroll]);

  const activeBotName = info.botLabel?.trim() || info.botId?.trim() || 'Bot Utama';
  const activeBotId = info.botId?.trim() || 'default';

  const filteredLogs = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return logs.filter((entry) => {
      if (severityFilter !== 'ALL' && entry.severity !== severityFilter) return false;
      if (categoryFilter !== 'ALL' && entry.category !== categoryFilter) return false;
      if (query) {
        const hay = `${entry.category} ${entry.severity} ${entry.message}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });
  }, [logs, severityFilter, categoryFilter, searchQuery]);

  // Backend & state store newest-first; terminal renders oldest -> newest (tail -f).
  const chronologicalLogs = useMemo(() => {
    if (filteredLogs.length <= 1) return filteredLogs;
    return [...filteredLogs].sort((a, b) => a.timestampMs - b.timestampMs);
  }, [filteredLogs]);

  const logWindow = useMemo(
    () => getVisibleLogWindow(chronologicalLogs, showAllLogs, DEFAULT_LOG_WINDOW_SIZE),
    [chronologicalLogs, showAllLogs]
  );

  const scrollToBottom = () => {
    const el = terminalRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  };

  useEffect(() => {
    const el = terminalRef.current;
    const anchor = pendingScrollAnchorRef.current;
    if (el && anchor) {
      const delta = el.scrollHeight - anchor.prevScrollHeight;
      el.scrollTop = Math.max(0, anchor.prevScrollTop + delta);
      pendingScrollAnchorRef.current = null;
      return;
    }
    if (shouldAutoScrollLogs({ autoScroll, userScrolledUp })) {
      scrollToBottom();
    }
  }, [chronologicalLogs, showAllLogs, autoScroll, userScrolledUp]);

  const handleTerminalScroll = () => {
    const el = terminalRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    const nearBottom = distanceFromBottom <= 36;
    if (nearBottom && userScrolledUp) {
      setUserScrolledUp(false);
    } else if (!nearBottom && !userScrolledUp) {
      setUserScrolledUp(true);
    }
  };

  const handleToggleAutoScroll = () => {
    setAutoScroll((prev) => {
      const next = !prev;
      if (next) {
        setUserScrolledUp(false);
        requestAnimationFrame(() => scrollToBottom());
      }
      return next;
    });
  };

  const handleJumpToLatest = () => {
    setUserScrolledUp(false);
    setAutoScroll(true);
    scrollToBottom();
  };

  const handleToggleShowAllLogs = () => {
    const el = terminalRef.current;
    if (el) {
      pendingScrollAnchorRef.current = {
        prevScrollHeight: el.scrollHeight,
        prevScrollTop: el.scrollTop,
      };
    }
    setUserScrolledUp(true);
    setShowAllLogs((prev) => !prev);
  };

  const handleExportLogs = () => {
    const content = formatExportedLogsText(chronologicalLogs, formatIndonesianDateTime);
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const safeBotSlug = activeBotId.replace(/[^a-z0-9_-]/gi, '_');
    a.href = url;
    a.download = `cuyara-${safeBotSlug}-running-bot-${Date.now()}.txt`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const isLiveStreaming = !info.isMock && wsConnected;
  const isSocketReconnecting =
    !info.isMock &&
    !wsConnected &&
    (info.connectionState === 'RECONNECTING' ||
      info.connectionState === 'CONNECTING' ||
      info.connectionState === 'NETWORK_OFFLINE');

  const connectionTone = getLogConnectionTone(info.connectionState);

  const handleProbeAndRecover = async () => {
    if (!onRetryBackend || probingBackend) return;
    setProbingBackend(true);
    try {
      await onRetryBackend();
    } finally {
      setProbingBackend(false);
    }
  };

  const runTerminalCommand = async (rawCmd: string) => {
    const trimmed = rawCmd.trim();
    if (!onExecuteCommand || !trimmed || commandBusy) return;
    setCommandBusy(true);
    setCommandError(null);
    try {
      const res = await onExecuteCommand(trimmed);
      setCommandResult(res);
    } catch (err) {
      setCommandError(
        err instanceof Error
          ? err.message
          : lang === 'id'
            ? 'Gagal menjalankan perintah di runtime bot.'
            : 'Failed to execute bot command.'
      );
    } finally {
      setCommandBusy(false);
    }
  };

  const reliabilityBadgeTone = getLogReliabilityBadgeTone(reliabilitySnap?.lifecycleState);

  return (
    <div className="space-y-4">
      {/* Safe Backend Connection Diagnostics Card (no secrets logged) */}
      {!info.isMock && reliabilitySnap && (
        <section className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-black/[0.08] dark:border-white/[0.08] pb-2.5">
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-[var(--md-primary)]" aria-hidden="true" />
              <h2 className="font-display text-sm font-semibold text-[var(--md-on-surface)]">
                {lang === 'id' ? 'Diagnostik Koneksi Backend' : 'Backend Connection Diagnostics'}
              </h2>
              <span
                className={`rounded border px-2 py-0.5 font-mono text-[11px] font-semibold ${reliabilityBadgeTone}`}
              >
                {reliabilitySnap.lifecycleState}
              </span>
            </div>
            {onRetryBackend && (
              <button
                type="button"
                disabled={probingBackend}
                onClick={() => void handleProbeAndRecover()}
                className="inline-flex min-h-[32px] items-center gap-1.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-1 font-mono text-[11px] font-semibold text-[var(--md-on-surface)] hover:border-[var(--md-primary)]/60 disabled:opacity-50"
              >
                <RefreshCw
                  className={`h-3 w-3 text-[var(--md-primary)] ${probingBackend ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span>
                  {probingBackend
                    ? lang === 'id'
                      ? 'Memeriksa...'
                      : 'Checking...'
                    : lang === 'id'
                      ? 'Uji & Pulihkan Koneksi'
                      : 'Probe & Recover'}
                </span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 font-mono text-[11px]">
            <div className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2">
              <p className="text-[11px] text-[var(--md-on-surface-variant)]">Readiness</p>
              <p className="font-semibold text-[var(--md-on-surface)]">
                {reliabilitySnap.ready ? 'READY' : 'WAITING'} ·{' '}
                {wsConnected ? 'WS LIVE' : 'WS IDLE'}
              </p>
            </div>
            <div className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2">
              <p className="text-[11px] text-[var(--md-on-surface-variant)]">Startup Duration</p>
              <p className="font-semibold text-[var(--md-on-surface)]">
                {typeof reliabilitySnap.startupDurationMs === 'number'
                  ? `${reliabilitySnap.startupDurationMs} ms`
                  : '-'}
              </p>
            </div>
            <div className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2">
              <p className="text-[11px] text-[var(--md-on-surface-variant)]">Health Latency</p>
              <p className="font-semibold text-[var(--md-on-surface)]">
                {typeof reliabilitySnap.lastHealthLatencyMs === 'number'
                  ? `${reliabilitySnap.lastHealthLatencyMs} ms`
                  : '-'}
              </p>
            </div>
            <div className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2">
              <p className="text-[11px] text-[var(--md-on-surface-variant)]">Restarts / Recovery</p>
              <p className="font-semibold text-[var(--md-on-surface)]">
                {reliabilitySnap.restartCount}x
                {reliabilitySnap.lastRecoveredAtMs
                  ? ` · ${formatTerminalTime(reliabilitySnap.lastRecoveredAtMs)}`
                  : ''}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 font-mono text-[11px]">
            <div className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2">
              <p className="text-[11px] text-[var(--md-on-surface-variant)]">WA Reconnect Recovery</p>
              <p className="font-semibold text-[var(--md-on-surface)]">
                {info.reconnectRecoveryStatus ?? 'IDLE'} · #{info.reconnectAttempts ?? 0}
                {info.networkState ? ` (${info.networkState})` : ''}
              </p>
            </div>
            <div className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2">
              <p className="text-[11px] text-[var(--md-on-surface-variant)]">Handler Latency</p>
              <p className="font-semibold text-[var(--md-on-surface)]">
                avg {info.latencySummary?.avgLatencyMs ?? 0}ms · slow{' '}
                {info.latencySummary?.slowHandlersCount ?? 0}
              </p>
            </div>
            <div className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2">
              <p className="text-[11px] text-[var(--md-on-surface-variant)]">Last Reconnect Reason</p>
              <p className="font-semibold text-[var(--md-on-surface)] truncate" title={info.lastReconnectReason ?? undefined}>
                {info.lastReconnectReason || '-'}
              </p>
            </div>
          </div>

          {reliabilitySnap.lastError && (
            <div className="rounded-lg border border-[#F43F5E]/35 bg-[var(--md-surface-dim)] px-3 py-2 font-mono text-[11px] space-y-1">
              <div className="flex flex-wrap items-center gap-2 text-[#9F1239] dark:text-[#FB7185]">
                <span className="font-semibold">[{reliabilitySnap.lastError.domain}]</span>
                <span>{reliabilitySnap.lastError.category}</span>
                {reliabilitySnap.lastError.httpStatus !== null && (
                  <span>HTTP {reliabilitySnap.lastError.httpStatus}</span>
                )}
                <span className="text-[var(--md-on-surface-variant)]">{reliabilitySnap.lastError.localTime}</span>
                <span className="text-[var(--md-on-surface-variant)]">id:{reliabilitySnap.lastError.correlationId}</span>
              </div>
              <p className="text-[var(--md-on-surface)] break-words">
                {reliabilitySnap.lastError.endpoint}: {reliabilitySnap.lastError.message}
              </p>
            </div>
          )}
        </section>
      )}
      {/* Explicit Mock Adapter Simulator (Preview-Only Testing Tool) */}
      {info.isMock && mockController && (
        <section className="rounded-xl border border-[#F59E0B]/40 bg-[var(--md-surface-container)] p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-black/[0.08] dark:border-white/[0.08] pb-3">
            <div className="flex items-start gap-2.5">
              <FlaskConical className="mt-0.5 h-4 w-4 shrink-0 text-[#92400E] dark:text-[#FBBF24]" aria-hidden="true" />
              <div>
                <h2 className="font-display text-sm sm:text-base font-semibold text-[var(--md-on-surface)]">
                  {lang === 'id'
                    ? 'Simulator Event Mock Adapter (Khusus Preview UI)'
                    : 'Mock Adapter Event Simulator (UI Preview Only)'}
                </h2>
                <p className="text-xs text-[var(--md-on-surface-variant)]">
                  {lang === 'id'
                    ? 'Uji alur UI tanpa koneksi WhatsApp nyata. Setiap event tetap ditandai [MOCK] dan mematuhi toggle fitur Anda.'
                    : 'Test UI workflows without a live WhatsApp socket. All triggered events stay clearly labeled [MOCK] and obey your active feature flags.'}
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5">
            <button
              type="button"
              onClick={() => {
                mockController.simulateMockHandshake();
                void onRefreshState();
              }}
              className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-1.5 text-xs font-semibold text-[var(--md-primary)] hover:border-[var(--md-primary)]/60"
            >
              <Wifi className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Simulasi Handshake</span>
            </button>

            <button
              type="button"
              onClick={() => {
                mockController.simulateMockIncomingStory();
                void onRefreshState();
              }}
              className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-1.5 text-xs font-semibold text-[var(--md-primary)] hover:border-[var(--md-primary)]/60"
            >
              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Simulasi Story Masuk</span>
            </button>

            <button
              type="button"
              onClick={() => {
                mockController.simulateMockIncomingCall();
                void onRefreshState();
              }}
              className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-1.5 text-xs font-semibold text-[#92400E] dark:text-[#FBBF24] hover:border-[#F59E0B]/60"
            >
              <PhoneOff className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Simulasi Panggilan</span>
            </button>

            <button
              type="button"
              onClick={() => {
                mockController.simulateMockGroupStoryTag();
                void onRefreshState();
              }}
              className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-1.5 text-xs font-semibold text-[#9F1239] dark:text-[#FB7185] hover:border-[#F43F5E]/60"
            >
              <UserX className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Simulasi Tag Story Grup</span>
            </button>

            <button
              type="button"
              onClick={() => {
                mockController.simulateMockViewOnce();
                void onRefreshState();
              }}
              className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-1.5 text-xs font-semibold text-[var(--md-on-surface)] hover:border-[var(--md-primary)]/60"
            >
              <ScanEye className="h-3.5 w-3.5 text-[var(--md-primary)]" aria-hidden="true" />
              <span>Simulasi View Once</span>
            </button>
          </div>
        </section>
      )}

      {/* Obsidian Monospace Terminal Container */}
      <section className="overflow-hidden rounded-2xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container-low)] shadow-sm">
        {/* Terminal Top Window Header */}
        <div className="flex flex-col gap-3 border-b border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-4 py-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2.5 min-w-0">
            <div className="flex items-center gap-2">
              <Terminal className="h-4 w-4 text-[var(--md-primary)]" aria-hidden="true" />
              <h2 className="font-mono text-sm font-semibold text-[var(--md-on-surface)] tracking-tight">
                cuyara@{activeBotId}:~# tail -f runtime.log
              </h2>
            </div>

            <span className="inline-flex items-center gap-1.5 rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2 py-0.5 font-mono text-[11px] text-[var(--md-on-surface)]">
              <Bot className="h-3 w-3 text-[var(--md-primary)]" aria-hidden="true" />
              <span className="truncate max-w-[180px] sm:max-w-[260px]">{activeBotName}</span>
            </span>

            <span
              className={`inline-flex items-center rounded border px-2 py-0.5 font-mono text-[11px] font-semibold ${connectionTone}`}
            >
              {info.connectionState}
            </span>

            {isLiveStreaming ? (
              <span className="inline-flex items-center gap-1.5 rounded border border-[#10B981]/45 bg-[#10B981]/10 px-2 py-0.5 font-mono text-[11px] font-bold text-[#065F46] dark:text-[#34D399]">
                <span className="h-2 w-2 rounded-full bg-[#10B981] animate-pulse" />
                <span>LIVE</span>
              </span>
            ) : info.isMock ? (
              <span className="inline-flex items-center gap-1.5 rounded border border-[#F59E0B]/45 bg-[#F59E0B]/10 px-2 py-0.5 font-mono text-[11px] font-bold text-[#92400E] dark:text-[#FBBF24]">
                <span className="h-2 w-2 rounded-full bg-[#F59E0B]" />
                <span>MOCK PREVIEW</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded border border-[#F43F5E]/45 bg-[#F43F5E]/10 px-2 py-0.5 font-mono text-[11px] font-bold text-[#9F1239] dark:text-[#FB7185]">
                <span className="h-2 w-2 rounded-full bg-[#F43F5E]" />
                <span>{isSocketReconnecting ? 'STREAM RECONNECTING' : 'STREAM OFFLINE'}</span>
              </span>
            )}
          </div>

          {/* Terminal Action Controls */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleToggleAutoScroll}
              className={`inline-flex min-h-[32px] items-center gap-1.5 rounded border px-2.5 py-1 font-mono text-[11px] font-semibold transition-colors ${
                autoScroll && !userScrolledUp
                  ? 'border-[var(--md-primary)]/50 bg-[var(--md-primary-container)]/10 text-[var(--md-primary)]'
                  : 'border-[#F59E0B]/50 bg-[#F59E0B]/10 text-[#92400E] dark:text-[#FBBF24]'
              }`}
              title={
                lang === 'id'
                  ? 'Jeda atau lanjutkan auto-scroll tail -f'
                  : 'Pause or resume tail -f auto-scroll'
              }
            >
              {autoScroll && !userScrolledUp ? (
                <>
                  <Pause className="h-3 w-3" aria-hidden="true" />
                  <span>Auto-Scroll: ON</span>
                </>
              ) : (
                <>
                  <Play className="h-3 w-3" aria-hidden="true" />
                  <span>Auto-Scroll: PAUSED</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleExportLogs}
              disabled={chronologicalLogs.length === 0}
              className="inline-flex min-h-[32px] items-center gap-1.5 rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-1 font-mono text-[11px] font-medium text-[var(--md-on-surface)] hover:border-[var(--md-primary)]/60 disabled:opacity-45"
            >
              <Download className="h-3 w-3 text-[var(--md-primary)]" aria-hidden="true" />
              <span>Export .txt</span>
            </button>

            <button
              type="button"
              onClick={onClearLogs}
              disabled={logs.length === 0}
              className="inline-flex min-h-[32px] items-center gap-1.5 rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-1 font-mono text-[11px] font-medium text-[#9F1239] dark:text-[#FB7185] hover:border-[#F43F5E]/60 disabled:opacity-45"
            >
              <Trash2 className="h-3 w-3" aria-hidden="true" />
              <span>{lang === 'id' ? 'Clear' : 'Clear'}</span>
            </button>
          </div>
        </div>

        {/* Terminal Filter Toolbar */}
        <div className="flex flex-col gap-2.5 border-b border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-4 py-2.5 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex flex-wrap rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface)] p-0.5 font-mono text-[11px]">
              {SEVERITY_FILTERS.map((sev) => (
                <button
                  key={sev}
                  type="button"
                  onClick={() => setSeverityFilter(sev)}
                  className={`rounded px-2 py-1 font-semibold transition-colors ${getLogSeverityFilterClass(
                    sev,
                    severityFilter === sev
                  )}`}
                >
                  {sev}
                </button>
              ))}
            </div>

            <select
              aria-label="Filter by log category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as 'ALL' | BotLogCategory)}
              className="min-h-[30px] rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface)] px-2.5 py-1 font-mono text-[11px] text-[var(--md-on-surface)] focus:border-[var(--md-primary)] focus:outline-none"
            >
              {LOG_CATEGORY_FILTERS.map((cat) => (
                <option key={cat} value={cat}>
                  {cat === 'ALL'
                    ? lang === 'id'
                      ? `ALL CATEGORIES (${ALL_BOT_LOG_CATEGORIES.length})`
                      : `ALL CATEGORIES (${ALL_BOT_LOG_CATEGORIES.length})`
                    : cat}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative flex-1 md:w-56">
              <Search
                className="pointer-events-none absolute left-2.5 top-1/2 h-3 w-3 -translate-y-1/2 text-[var(--md-on-surface-muted)]"
                aria-hidden="true"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={lang === 'id' ? 'grep log runtime...' : 'grep runtime logs...'}
                aria-label={lang === 'id' ? 'Cari log' : 'Search logs'}
                className="w-full rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface)] py-1 pl-7 pr-2.5 font-mono text-[11px] text-[var(--md-on-surface)] placeholder-[#71717A] focus:border-[var(--md-primary)] focus:outline-none"
              />
            </div>

            <span className="shrink-0 font-mono text-[11px] text-[var(--md-on-surface-variant)] tabular-nums">
              {chronologicalLogs.length}/{logs.length} (cap {retentionLimit})
            </span>
          </div>
        </div>

        {/* Deep Obsidian Monospace Terminal Output */}
        <div className="relative bg-[var(--md-surface)]">
          <div
            ref={terminalRef}
            onScroll={handleTerminalScroll}
            className="h-[58vh] min-h-[340px] max-h-[680px] overflow-y-auto px-3 py-3 sm:px-4 font-mono text-[12px] leading-[1.6] text-[var(--md-on-surface)] selection:bg-[var(--md-primary-container)]/30"
          >
            {chronologicalLogs.length === 0 ? (
              <div className="py-10 text-center font-mono text-xs text-[var(--md-on-surface-muted)]">
                {logs.length === 0
                  ? lang === 'id'
                    ? '[--:--:--] [SYSTEM] [INFO] Menunggu output runtime bot...'
                    : '[--:--:--] [SYSTEM] [INFO] Waiting for bot runtime output...'
                  : lang === 'id'
                  ? '[FILTER] Tidak ada baris log yang cocok dengan filter aktif.'
                  : '[FILTER] No log lines match the active filter.'}
              </div>
            ) : (
              <div className="space-y-0.5">
                {chronologicalLogs.length > DEFAULT_LOG_WINDOW_SIZE && (
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-3 py-1.5 text-[11px] text-[var(--md-on-surface-variant)]">
                    <span>
                      {logWindow.isWindowed
                        ? lang === 'id'
                          ? `Menampilkan ${logWindow.visibleEntries.length} baris terbaru dari ${chronologicalLogs.length} log (optimasi WebView).`
                          : `Showing latest ${logWindow.visibleEntries.length} of ${chronologicalLogs.length} logs (WebView performance mode).`
                        : lang === 'id'
                          ? `Menampilkan seluruh ${chronologicalLogs.length} baris log.`
                          : `Showing all ${chronologicalLogs.length} log lines.`}
                    </span>
                    <button
                      type="button"
                      onClick={handleToggleShowAllLogs}
                      className="shrink-0 font-semibold text-[var(--md-primary)] hover:text-[var(--md-on-primary-container)]"
                    >
                      {logWindow.isWindowed
                        ? lang === 'id'
                          ? `Tampilkan Semua (${chronologicalLogs.length})`
                          : `Show All (${chronologicalLogs.length})`
                        : lang === 'id'
                          ? `Ringkas ${DEFAULT_LOG_WINDOW_SIZE} Terbaru`
                          : `Collapse to Latest ${DEFAULT_LOG_WINDOW_SIZE}`}
                    </button>
                  </div>
                )}
                {logWindow.visibleEntries.map((entry) => {
                  const sevColor = getLogSeverityTextColor(entry.severity);
                  return (
                    <div
                      key={entry.id}
                      className="flex items-start gap-x-1.5 rounded px-1 py-0.5 hover:bg-[var(--md-surface-container)] break-words"
                    >
                      <span className="shrink-0 text-[var(--md-on-surface-muted)] tabular-nums">
                        [{formatTerminalTime(entry.timestampMs)}]
                      </span>
                      <span className="shrink-0 text-[var(--md-on-surface-variant)]">[{entry.category}]</span>
                      <span className={`shrink-0 font-semibold ${sevColor}`}>
                        [{entry.severity}]
                      </span>
                      <span className="min-w-0 flex-1 text-[var(--md-on-surface)] whitespace-pre-wrap break-words">
                        {entry.message}
                      </span>
                    </div>
                  );
                })}
                <div className="pt-1 font-mono text-[11px] text-[var(--md-on-surface-muted)] select-none">
                  <span className="text-[var(--md-primary)]">$</span>{' '}
                  <span className={isLiveStreaming ? 'animate-pulse text-[var(--md-on-surface-variant)]' : ''}>
                    {isLiveStreaming ? '█' : '_'}
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Floating Jump-to-Latest Button when User Scrolls Up or Auto-Scroll is Paused */}
          {(!autoScroll || userScrolledUp) && chronologicalLogs.length > 0 && (
            <button
              type="button"
              onClick={handleJumpToLatest}
              className="absolute bottom-3 right-4 inline-flex items-center gap-1.5 rounded-md border border-[var(--md-primary)]/60 bg-[var(--md-surface-dim)]/95 px-3 py-1.5 font-mono text-[11px] font-semibold text-[var(--md-primary)] shadow-lg backdrop-blur hover:bg-[var(--md-surface-container-high)]"
            >
              <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{lang === 'id' ? 'Ke Baris Terbaru' : 'Jump to Latest'}</span>
            </button>
          )}
        </div>

        {/* Interactive Command Execution Prompt */}
        {onExecuteCommand && (
          <div className="border-t border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-4 py-3 space-y-2.5">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void runTerminalCommand(commandInput);
              }}
              className="flex flex-col gap-2 sm:flex-row sm:items-center"
            >
              <div className="flex flex-1 items-center gap-2 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface)] px-3 py-1.5 font-mono text-xs focus-within:border-[var(--md-primary)]">
                <span className="shrink-0 font-semibold text-[var(--md-primary)]">
                  cuyara@{activeBotId}:~#
                </span>
                <input
                  type="text"
                  value={commandInput}
                  onChange={(e) => setCommandInput(e.target.value)}
                  placeholder={lang === 'id' ? 'Ketik perintah (mis. #menu, #status, #ping)...' : 'Enter bot command (e.g. #menu, #status, #ping)...'}
                  aria-label={lang === 'id' ? 'Konsol eksekusi perintah bot' : 'Bot command console'}
                  className="w-full bg-transparent text-[var(--md-on-surface)] placeholder-[#71717A] focus:outline-none"
                />
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {(['#menu', '#status', '#ping', '#fitur'] as const).map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    disabled={commandBusy}
                    onClick={() => {
                      setCommandInput(preset);
                      void runTerminalCommand(preset);
                    }}
                    className="rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-1.5 font-mono text-[11px] font-medium text-[var(--md-primary)] hover:border-[var(--md-primary)]/60 disabled:opacity-45"
                  >
                    {preset}
                  </button>
                ))}
                <button
                  type="submit"
                  disabled={commandBusy || !commandInput.trim()}
                  className="inline-flex min-h-[32px] items-center gap-1.5 rounded-lg bg-[var(--md-primary-container)] px-3 py-1.5 font-mono text-[11px] font-semibold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-45"
                >
                  <Send className="h-3 w-3" aria-hidden="true" />
                  <span>{commandBusy ? (lang === 'id' ? 'Jalan...' : 'Running...') : 'Run'}</span>
                </button>
              </div>
            </form>

            {commandError && (
              <div className="flex items-start gap-2 rounded-lg border border-[#F43F5E]/40 bg-[#F43F5E]/10 px-3 py-2 font-mono text-[11px] text-[#9F1239] dark:text-[#FB7185]">
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>{commandError}</span>
              </div>
            )}

            {commandResult && (
              <div className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface)] p-3 font-mono text-[11px] space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[var(--md-on-surface-variant)]">
                  <span
                    className={`inline-flex items-center gap-1.5 font-semibold ${
                      commandResult.ok ? 'text-[#065F46] dark:text-[#34D399]' : 'text-[#9F1239] dark:text-[#FB7185]'
                    }`}
                  >
                    {commandResult.ok ? (
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>{commandResult.command || commandInput}</span>
                  </span>
                  <span className={commandResult.ok ? 'text-[#065F46] dark:text-[#34D399]' : 'text-[#9F1239] dark:text-[#FB7185]'}>
                    {commandResult.ok ? 'OK' : 'REJECTED'}
                  </span>
                </div>
                {commandResult.output && (
                  <pre className="max-h-40 overflow-y-auto whitespace-pre-wrap break-words text-[var(--md-on-surface)]">
                    {commandResult.output}
                  </pre>
                )}
              </div>
            )}
          </div>
        )}

        {/* Terminal Footer Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-4 py-2 font-mono text-[11px] text-[var(--md-on-surface-variant)]">
          <div className="flex items-center gap-1.5">
            <Lock className="h-3 w-3 text-[var(--md-primary)]" aria-hidden="true" />
            <span>
              {lang === 'id'
                ? 'Output disanitasi otomatis (auth credentials, key, token, dan digit sensitif disensor).'
                : 'Output auto-sanitized (auth credentials, keys, tokens, and sensitive digits redacted).'}
            </span>
          </div>
          {info.lastError && (
            <span className="text-[#9F1239] dark:text-[#FB7185] truncate max-w-full sm:max-w-md">
              lastError: {info.lastError}
            </span>
          )}
        </div>
      </section>
    </div>
  );
};
