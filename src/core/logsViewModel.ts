import type {
  BotConnectionState,
  BotLogEntry,
  BotLogSeverity,
} from './autoReadStoryTypes';

export const DEFAULT_LOG_WINDOW_SIZE = 120;

export function getLogSeverityTextColor(severity: BotLogSeverity): string {
  switch (severity) {
    case 'SUCCESS':
      return 'text-[#065F46] dark:text-[#34D399]';
    case 'WARN':
      return 'text-[#92400E] dark:text-[#FBBF24]';
    case 'ERROR':
      return 'text-[#9F1239] dark:text-[#FB7185]';
    case 'INFO':
    default:
      return 'text-[#6D28D9] dark:text-[#C084FC]';
  }
}

export function getLogSeverityFilterClass(
  sev: 'ALL' | BotLogSeverity,
  active: boolean
): string {
  if (!active) {
    return 'text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]';
  }
  switch (sev) {
    case 'INFO':
      return 'bg-[#A855F7]/15 dark:bg-[#A855F7]/20 text-[#6D28D9] dark:text-[#C084FC] border border-[#A855F7]/40 dark:border-[#A855F7]/50';
    case 'SUCCESS':
      return 'bg-[#10B981]/15 dark:bg-[#10B981]/20 text-[#065F46] dark:text-[#34D399] border border-[#10B981]/40 dark:border-[#10B981]/50';
    case 'WARN':
      return 'bg-[#F59E0B]/15 dark:bg-[#F59E0B]/20 text-[#92400E] dark:text-[#FBBF24] border border-[#F59E0B]/40 dark:border-[#F59E0B]/50';
    case 'ERROR':
      return 'bg-[#F43F5E]/15 dark:bg-[#F43F5E]/20 text-[#9F1239] dark:text-[#FB7185] border border-[#F43F5E]/40 dark:border-[#F43F5E]/50';
    case 'ALL':
    default:
      return 'bg-[#6D47F5] dark:bg-[#9333EA] text-[#F8FAFC]';
  }
}

export function getLogConnectionTone(state: BotConnectionState): string {
  switch (state) {
    case 'CONNECTED':
      return 'text-[#065F46] dark:text-[#34D399] border-[#10B981]/40 bg-[#10B981]/10';
    case 'ERROR':
    case 'LOGGED_OUT':
      return 'text-[#9F1239] dark:text-[#FB7185] border-[#F43F5E]/40 bg-[#F43F5E]/10';
    case 'NETWORK_OFFLINE':
    case 'QR_REQUIRED':
    case 'PAIRING_CODE_REQUIRED':
      return 'text-[#92400E] dark:text-[#FBBF24] border-[#F59E0B]/40 bg-[#F59E0B]/10';
    case 'RECONNECTING':
    case 'CONNECTING':
      return 'text-[#6D28D9] dark:text-[#C084FC] border-[#A855F7]/40 bg-[#A855F7]/10';
    case 'DISCONNECTED':
    default:
      return 'text-[#52525B] dark:text-[#A1A1AA] border-black/[0.08] dark:border-white/[0.08] bg-black/[0.04] dark:bg-[#030303]';
  }
}

export function getLogReliabilityBadgeTone(lifecycleState?: string | null): string {
  if (lifecycleState === 'READY') {
    return 'border-[#10B981]/40 dark:border-[#10B981]/45 bg-[#10B981]/10 text-[#065F46] dark:text-[#34D399]';
  }
  if (lifecycleState === 'STARTING' || lifecycleState === 'RESTARTING') {
    return 'border-[#F59E0B]/40 dark:border-[#F59E0B]/45 bg-[#F59E0B]/10 text-[#92400E] dark:text-[#FBBF24]';
  }
  return 'border-[#F43F5E]/40 dark:border-[#F43F5E]/45 bg-[#F43F5E]/10 text-[#9F1239] dark:text-[#FB7185]';
}

export interface LogWindowResult<T> {
  visibleEntries: T[];
  hiddenCount: number;
  isWindowed: boolean;
}

export function getVisibleLogWindow<T>(
  entries: T[],
  showAll: boolean,
  windowSize: number = DEFAULT_LOG_WINDOW_SIZE
): LogWindowResult<T> {
  if (showAll || entries.length <= windowSize) {
    return {
      visibleEntries: entries,
      hiddenCount: 0,
      isWindowed: false,
    };
  }
  const visibleEntries = entries.slice(-windowSize);
  return {
    visibleEntries,
    hiddenCount: entries.length - visibleEntries.length,
    isWindowed: true,
  };
}

export function shouldAutoScrollLogs(params: {
  autoScroll: boolean;
  userScrolledUp: boolean;
}): boolean {
  return params.autoScroll && !params.userScrolledUp;
}

export function formatExportedLogsText(
  entries: BotLogEntry[],
  formatDateTime: (timestampMs: number) => string
): string {
  return entries
    .map(
      (l) =>
        `[${formatDateTime(l.timestampMs)}] [${l.category}] [${l.severity}] ${l.message}`
    )
    .join('\n');
}
