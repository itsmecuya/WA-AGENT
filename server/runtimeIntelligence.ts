import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import v8 from 'node:v8';
import { resolveSafeSubpath } from './configManager.ts';
import { sanitizeDiagnosticMessage } from './runtimeLifecycle.ts';
import type { CoreTelemetryBus } from './telemetryEventBus.ts';
import type {
  BotRuntimeInfo,
  PluginRegistrySnapshot,
  RuntimeAccountRecoveryStatus,
  RuntimeApiLatencySummary,
  RuntimeBackpressureLevel,
  RuntimeBackpressurePolicy,
  RuntimeCrashLoopStatus,
  RuntimeHealthDeduction,
  RuntimeHealthDiagnosis,
  RuntimeHealthDiagnosisStatus,
  RuntimeHealthRecommendation,
  RuntimeIncidentCause,
  RuntimeIncidentRecord,
  RuntimeIntelligenceDiagnosticReport,
  RuntimeIntelligenceRecoveryResult,
  RuntimeIntelligenceSnapshot,
  RuntimeQueueAccountStats,
  RuntimeQueueBottleneck,
  RuntimeQueueSummary,
  RuntimeRecoveryAction,
  RuntimeResourceMetrics,
  ThermalState,
} from './types.ts';

interface PersistedAccountIsolationState {
  locked: boolean;
  lockReason: string | null;
  backoffAttempt: number;
  cooldownUntilMs: number | null;
  lastFailureAtMs: number | null;
  lastFailureCause: RuntimeIncidentCause | null;
  lastRecoveryAtMs: number | null;
  lastRecoveryAction: RuntimeRecoveryAction | null;
  totalRecoveries: number;
  failureTimestamps: number[];
  lastError: string | null;
}

interface PersistedIntelligenceState {
  version: number;
  totalAutoRecoveries: number;
  lastRecoveryAction: RuntimeRecoveryAction | null;
  lastRecoveryAtMs: number | null;
  lastFailureCause: RuntimeIncidentCause | null;
  locked: boolean;
  lockReason: string | null;
  backoffAttempt: number;
  cooldownUntilMs: number | null;
  lastCrashAtMs: number | null;
  failureTimestamps: number[];
  accountStates: Record<string, PersistedAccountIsolationState>;
  incidents: RuntimeIncidentRecord[];
}

export interface RuntimeIntelligenceHooks {
  getLifecycleStatus?: () => {
    instanceId?: string;
    lifecycleState: 'STARTING' | 'READY' | 'RECOVERING' | 'RESTARTING' | 'ERROR';
    warningCount?: number;
    fatalCount?: number;
    lastError?: string | null;
  };
  getAccountsSnapshot: () => Array<{
    botId: string;
    enabled: boolean;
    info: BotRuntimeInfo;
  }>;
  getPluginsSnapshots: () => PluginRegistrySnapshot[];
  getQueuesSnapshot?: () => RuntimeQueueAccountStats[];
  applyBackpressurePolicy?: (policy: RuntimeBackpressurePolicy) => void;
  reconnectWhatsAppAccounts: () => Promise<{
    reconnectedIds: string[];
    healthyIds: string[];
    skippedIds: string[];
  }>;
  reconnectAccount?: (botId: string) => Promise<{ ok: boolean; detail: string }>;
  recoverPlugins: () => Promise<{
    recoveredPluginIds: string[];
    isolatedPluginIds: string[];
  }>;
  syncStateAndAutoResume: () => Promise<{ resumedIds: string[] }>;
  requestSafeRuntimeRestart?: (reason: string) => Promise<{ ok: boolean; detail: string }>;
  telemetryBus?: CoreTelemetryBus;
  onRuntimeEvent?: (
    event: 'RUNTIME_DEGRADED' | 'RUNTIME_RECOVERED' | 'PLUGIN_ERROR',
    detail: { cause: RuntimeIncidentCause; message: string; botId?: string }
  ) => void;
}

function round1(val: number): number {
  if (!Number.isFinite(val)) return 0;
  return Math.round(val * 10) / 10;
}

/**
 * On Linux/Android, os.freemem() reports MemFree (ignoring reclaimable page cache/buffers),
 * which routinely sits below 8-14% on healthy phones and falsely trips HIGH/CRITICAL backpressure.
 * MemAvailable reflects actual memory available to processes without swapping.
 */
export function parseLinuxProcMeminfoAvailableBytes(rawMeminfo: string): number | null {
  if (!rawMeminfo) return null;
  const availMatch = /^MemAvailable:\s+(\d+)\s+kB/m.exec(rawMeminfo);
  if (availMatch) {
    const kb = Number(availMatch[1]);
    if (Number.isFinite(kb) && kb > 0) {
      return kb * 1024;
    }
  }
  const getKb = (field: string): number => {
    const m = new RegExp(`^${field}:\\s+(\\d+)\\s+kB`, 'm').exec(rawMeminfo);
    const val = m ? Number(m[1]) : 0;
    return Number.isFinite(val) && val > 0 ? val : 0;
  };
  const fallbackKb = getKb('MemFree') + getKb('Buffers') + getKb('Cached') + getKb('SReclaimable');
  return fallbackKb > 0 ? fallbackKb * 1024 : null;
}

function readLinuxAvailableRamBytes(): number | null {
  if (process.platform !== 'linux') return null;
  try {
    const raw = fs.readFileSync('/proc/meminfo', 'utf8');
    return parseLinuxProcMeminfoAvailableBytes(raw);
  } catch {
    return null;
  }
}

const DIR_SIZE_CACHE_TTL_MS = 15_000;
const dirSizeCache = new Map<string, { bytes: number; expiresAtMs: number }>();

function getDirBytesSafe(dirPath: string, nowMs = Date.now()): number {
  const cached = dirSizeCache.get(dirPath);
  if (cached && nowMs < cached.expiresAtMs) {
    return cached.bytes;
  }
  if (!fs.existsSync(dirPath)) return 0;
  let total = 0;
  const stack = [dirPath];
  while (stack.length > 0) {
    const current = stack.pop()!;
    let entries: fs.Dirent[] = [];
    try {
      entries = fs.readdirSync(current, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const ent of entries) {
      if (ent.name === 'node_modules' || ent.name === '.git') continue;
      const full = path.join(current, ent.name);
      if (ent.isDirectory()) {
        stack.push(full);
      } else if (ent.isFile()) {
        try {
          total += fs.statSync(full).size;
        } catch {
          // Ignore file race errors
        }
      }
    }
  }
  dirSizeCache.set(dirPath, { bytes: total, expiresAtMs: nowMs + DIR_SIZE_CACHE_TTL_MS });
  return total;
}

export function classifyIncidentCause(rawMessage: unknown, hintSubsystem?: RuntimeIncidentRecord['subsystem']): RuntimeIncidentCause {
  const msg = sanitizeDiagnosticMessage(rawMessage, 400).toLowerCase();
  if (
    msg.includes('enotfound') ||
    msg.includes('econnrefused') ||
    msg.includes('econnreset') ||
    msg.includes('etimedout') ||
    msg.includes('enetunreach') ||
    msg.includes('eai_again') ||
    msg.includes('network') ||
    msg.includes('dns') ||
    msg.includes('internet') ||
    msg.includes('offline')
  ) {
    return 'NETWORK_LOSS';
  }
  if (
    msg.includes('stream errored') ||
    msg.includes('connection closed') ||
    msg.includes('restartrequired') ||
    msg.includes('socket') ||
    msg.includes('baileys') ||
    msg.includes('515') ||
    msg.includes('408')
  ) {
    return 'SOCKET_FAILURE';
  }
  if (hintSubsystem === 'PLUGIN' || msg.includes('plugin') || msg.includes('openpluginhost')) {
    return 'PLUGIN_FAULT';
  }
  if (msg.includes('event loop') || msg.includes('heartbeat') || msg.includes('watchdog_health_timeout') || msg.includes('stall')) {
    return 'EVENT_LOOP_STALL';
  }
  if (msg.includes('enomem') || msg.includes('out of memory') || msg.includes('allocation failed') || msg.includes('heap')) {
    return 'MEMORY_PRESSURE';
  }
  if (msg.includes('thermal') || msg.includes('overheat') || msg.includes('temperature')) {
    return 'THERMAL_THROTTLE';
  }
  if (msg.includes('startup') || msg.includes('eaddrinuse') || msg.includes('eacces')) {
    return 'STARTUP_FAILURE';
  }
  if (msg.includes('crash') || msg.includes('fatal') || msg.includes('unexpected_runtime_exit')) {
    return 'PROCESS_CRASH';
  }
  return hintSubsystem === 'WHATSAPP' ? 'SOCKET_FAILURE' : 'UNKNOWN';
}

export function mapCauseToRecommendedRecovery(cause: RuntimeIncidentCause): Exclude<RuntimeRecoveryAction, 'AUTO'> {
  switch (cause) {
    case 'NETWORK_LOSS':
    case 'SOCKET_FAILURE':
      return 'RECONNECT_WA';
    case 'PLUGIN_FAULT':
      return 'RECOVER_PLUGINS';
    case 'EVENT_LOOP_STALL':
    case 'MEMORY_PRESSURE':
    case 'PROCESS_CRASH':
    case 'STARTUP_FAILURE':
      return 'SAFE_RUNTIME_RESTART';
    case 'THERMAL_THROTTLE':
      return 'THROTTLE_QUEUES';
    default:
      return 'SYNC_STATE';
  }
}

export class RuntimeIntelligenceService {
  private readonly storageRootDir: string;
  private readonly statePath: string;
  private readonly bootTimeMs: number;
  private readonly bootReason: string;
  private readonly maxAttemptsInWindow: number;
  private readonly windowMs: number;
  private readonly baseBackoffMs: number;
  private readonly maxBackoffMs: number;

  private hooks: RuntimeIntelligenceHooks;
  private state: PersistedIntelligenceState;
  private prevCpuUsage: NodeJS.CpuUsage;
  private prevCpuSampleAtMs: number;
  private lastCpuPercent = 0;
  private lastEventLoopLagMs = 0;
  private lagSampleTimer: ReturnType<typeof setInterval> | null = null;

  private readonly apiLatencySamples: number[] = [];
  private apiTotalRequests = 0;
  private apiSumMs = 0;
  private apiMaxMs = 0;
  private apiSlowCount = 0;
  private apiErrorCount = 0;
  private apiLastRecordedAtMs: number | null = null;
  private currentDiagnosisStatus: RuntimeHealthDiagnosisStatus | null = null;
  private previousDiagnosisStatus: RuntimeHealthDiagnosisStatus | null = null;
  private diagnosisChangedAtMs = 0;
  private resourceOverrideForTests?: () => Partial<RuntimeResourceMetrics>;

  constructor(
    storageRootDir: string,
    hooks: RuntimeIntelligenceHooks,
    options?: {
      bootReason?: string;
      maxAttemptsInWindow?: number;
      windowMs?: number;
      baseBackoffMs?: number;
      maxBackoffMs?: number;
      resourceOverrideForTests?: () => Partial<RuntimeResourceMetrics>;
    }
  ) {
    this.storageRootDir = path.resolve(storageRootDir);
    fs.mkdirSync(this.storageRootDir, { recursive: true });
    this.statePath = resolveSafeSubpath(this.storageRootDir, 'runtime-intelligence.json');
    this.hooks = hooks;
    this.resourceOverrideForTests = options?.resourceOverrideForTests;
    this.bootTimeMs = Date.now();
    this.bootReason = sanitizeDiagnosticMessage(
      options?.bootReason || process.env.CUYARA_BOOT_REASON || 'normal_boot',
      120
    );
    this.maxAttemptsInWindow = Math.max(2, Math.floor(options?.maxAttemptsInWindow ?? 4));
    this.windowMs = Math.max(10_000, Math.floor(options?.windowMs ?? 5 * 60_000));
    this.baseBackoffMs = Math.max(200, Math.floor(options?.baseBackoffMs ?? 1500));
    this.maxBackoffMs = Math.max(this.baseBackoffMs, Math.floor(options?.maxBackoffMs ?? 60_000));

    this.prevCpuUsage = process.cpuUsage();
    this.prevCpuSampleAtMs = Date.now();
    this.diagnosisChangedAtMs = this.bootTimeMs;
    this.state = this.loadState();

    this.startEventLoopSampler();
  }

  setHooks(partialHooks: Partial<RuntimeIntelligenceHooks>): void {
    this.hooks = { ...this.hooks, ...partialHooks };
  }

  /** Test-only hook to stabilize host OS RAM/CPU metrics while keeping real V8 heap measurements intact. */
  setResourceOverrideForTests(override?: () => Partial<RuntimeResourceMetrics>): void {
    this.resourceOverrideForTests = override;
  }

  private createEmptyAccountState(): PersistedAccountIsolationState {
    return {
      locked: false,
      lockReason: null,
      backoffAttempt: 0,
      cooldownUntilMs: null,
      lastFailureAtMs: null,
      lastFailureCause: null,
      lastRecoveryAtMs: null,
      lastRecoveryAction: null,
      totalRecoveries: 0,
      failureTimestamps: [],
      lastError: null,
    };
  }

  private getOrCreateAccountState(botId: string): PersistedAccountIsolationState {
    const clean = String(botId || 'default').trim() || 'default';
    if (!this.state.accountStates[clean]) {
      this.state.accountStates[clean] = this.createEmptyAccountState();
    }
    return this.state.accountStates[clean];
  }

  private loadState(): PersistedIntelligenceState {
    const empty: PersistedIntelligenceState = {
      version: 2,
      totalAutoRecoveries: 0,
      lastRecoveryAction: null,
      lastRecoveryAtMs: null,
      lastFailureCause: null,
      locked: false,
      lockReason: null,
      backoffAttempt: 0,
      cooldownUntilMs: null,
      lastCrashAtMs: null,
      failureTimestamps: [],
      accountStates: {},
      incidents: [],
    };
    if (!fs.existsSync(this.statePath)) return empty;
    try {
      const parsed = JSON.parse(fs.readFileSync(this.statePath, 'utf8')) as Partial<PersistedIntelligenceState>;
      const rawAccountStates =
        parsed.accountStates && typeof parsed.accountStates === 'object' ? parsed.accountStates : {};
      const accountStates: Record<string, PersistedAccountIsolationState> = {};
      for (const [k, v] of Object.entries(rawAccountStates)) {
        if (!v || typeof v !== 'object') continue;
        accountStates[k] = {
          locked: Boolean(v.locked),
          lockReason: typeof v.lockReason === 'string' ? v.lockReason : null,
          backoffAttempt: Number(v.backoffAttempt) || 0,
          cooldownUntilMs: typeof v.cooldownUntilMs === 'number' ? v.cooldownUntilMs : null,
          lastFailureAtMs: typeof v.lastFailureAtMs === 'number' ? v.lastFailureAtMs : null,
          lastFailureCause: v.lastFailureCause ?? null,
          lastRecoveryAtMs: typeof v.lastRecoveryAtMs === 'number' ? v.lastRecoveryAtMs : null,
          lastRecoveryAction: v.lastRecoveryAction ?? null,
          totalRecoveries: Number(v.totalRecoveries) || 0,
          failureTimestamps: Array.isArray(v.failureTimestamps)
            ? v.failureTimestamps.filter((x): x is number => typeof x === 'number').slice(-30)
            : [],
          lastError: typeof v.lastError === 'string' ? v.lastError : null,
        };
      }
      return {
        version: 2,
        totalAutoRecoveries: Number(parsed.totalAutoRecoveries) || 0,
        lastRecoveryAction: parsed.lastRecoveryAction ?? null,
        lastRecoveryAtMs: typeof parsed.lastRecoveryAtMs === 'number' ? parsed.lastRecoveryAtMs : null,
        lastFailureCause: parsed.lastFailureCause ?? null,
        locked: Boolean(parsed.locked),
        lockReason: typeof parsed.lockReason === 'string' ? parsed.lockReason : null,
        backoffAttempt: Number(parsed.backoffAttempt) || 0,
        cooldownUntilMs: typeof parsed.cooldownUntilMs === 'number' ? parsed.cooldownUntilMs : null,
        lastCrashAtMs: typeof parsed.lastCrashAtMs === 'number' ? parsed.lastCrashAtMs : null,
        failureTimestamps: Array.isArray(parsed.failureTimestamps)
          ? parsed.failureTimestamps.filter((x): x is number => typeof x === 'number').slice(-30)
          : [],
        accountStates,
        incidents: Array.isArray(parsed.incidents) ? parsed.incidents.slice(0, 40) : [],
      };
    } catch {
      return empty;
    }
  }

  private saveState(): void {
    try {
      const tmp = `${this.statePath}.${process.pid}.${Date.now()}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(this.state, null, 2), 'utf8');
      fs.renameSync(tmp, this.statePath);
    } catch {
      // Non-fatal persistence safeguard
    }
  }

  private startEventLoopSampler(): void {
    if (this.lagSampleTimer) return;
    let lastTick = performance.now();
    this.lagSampleTimer = setInterval(() => {
      const now = performance.now();
      const lag = Math.max(0, now - lastTick - 1000);
      this.lastEventLoopLagMs = round1(lag);
      lastTick = now;
    }, 1000);
    this.lagSampleTimer.unref?.();
  }

  dispose(): void {
    if (this.lagSampleTimer) {
      clearInterval(this.lagSampleTimer);
      this.lagSampleTimer = null;
    }
  }

  recordApiLatency(durationMs: number, statusCode: number): void {
    const safeMs = Math.max(0, Number.isFinite(durationMs) ? durationMs : 0);
    this.apiTotalRequests += 1;
    this.apiSumMs += safeMs;
    if (safeMs > this.apiMaxMs) this.apiMaxMs = safeMs;
    if (safeMs >= 1000) this.apiSlowCount += 1;
    if (statusCode >= 500) this.apiErrorCount += 1;
    this.apiLastRecordedAtMs = Date.now();
    this.apiLatencySamples.push(safeMs);
    if (this.apiLatencySamples.length > 150) {
      this.apiLatencySamples.shift();
    }
  }

  private getApiLatencySummary(): RuntimeApiLatencySummary {
    let p95 = 0;
    if (this.apiLatencySamples.length > 0) {
      const sorted = [...this.apiLatencySamples].sort((a, b) => a - b);
      p95 = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))] ?? 0;
    }
    return {
      totalRequests: this.apiTotalRequests,
      avgMs: this.apiTotalRequests > 0 ? round1(this.apiSumMs / this.apiTotalRequests) : 0,
      p95Ms: round1(p95),
      maxMs: round1(this.apiMaxMs),
      slowRequestsCount: this.apiSlowCount,
      errorResponsesCount: this.apiErrorCount,
      lastRecordedAtMs: this.apiLastRecordedAtMs,
    };
  }

  private collectResourceMetrics(): RuntimeResourceMetrics {
    const now = Date.now();
    const elapsedMs = Math.max(100, now - this.prevCpuSampleAtMs);
    const deltaUsage = process.cpuUsage(this.prevCpuUsage);
    const cores = Math.max(1, os.cpus()?.length || 1);
    if (elapsedMs >= 200) {
      const totalCpuMicros = deltaUsage.user + deltaUsage.system;
      const pct = ((totalCpuMicros / 1000) / (elapsedMs * cores)) * 100;
      this.lastCpuPercent = Math.min(100, Math.max(0, round1(pct)));
      this.prevCpuUsage = process.cpuUsage();
      this.prevCpuSampleAtMs = now;
    }

    const mem = process.memoryUsage();
    const heapStats = v8.getHeapStatistics();
    const v8HeapLimitMb = round1(heapStats.heap_size_limit / (1024 * 1024));
    const effectiveHeapTotalMb = Math.max(round1(mem.heapTotal / (1024 * 1024)), v8HeapLimitMb);
    const osTotal = os.totalmem();
    const rawOsFree = os.freemem();
    const linuxAvail = readLinuxAvailableRamBytes();
    const osFree =
      linuxAvail !== null && linuxAvail > 0
        ? Math.min(osTotal, Math.max(rawOsFree, linuxAvail))
        : rawOsFree;
    const osUsedPct = osTotal > 0 ? round1(((osTotal - osFree) / osTotal) * 100) : 0;
    const storageBytes = getDirBytesSafe(this.storageRootDir);

    let storageFreeMb: number | null = null;
    let storageTotalMb: number | null = null;
    try {
      const statFs = (fs as unknown as {
        statfsSync?: (p: string) => { bavail: number; blocks: number; bsize: number };
      }).statfsSync?.(this.storageRootDir);
      if (statFs && statFs.bsize > 0) {
        storageFreeMb = Math.round((Number(statFs.bavail) * Number(statFs.bsize)) / (1024 * 1024));
        storageTotalMb = Math.round((Number(statFs.blocks) * Number(statFs.bsize)) / (1024 * 1024));
      }
    } catch {
      storageFreeMb = null;
      storageTotalMb = null;
    }

    const metrics: RuntimeResourceMetrics = {
      cpuPercent: this.lastCpuPercent,
      cpuCores: cores,
      loadAvg1m: round1(os.loadavg()[0] ?? 0),
      memoryRssMb: round1(mem.rss / (1024 * 1024)),
      heapUsedMb: round1(mem.heapUsed / (1024 * 1024)),
      heapTotalMb: effectiveHeapTotalMb,
      osTotalRamMb: Math.round(osTotal / (1024 * 1024)),
      osFreeRamMb: Math.round(osFree / (1024 * 1024)),
      osRamUsedPercent: osUsedPct,
      storageDataMb: round1(storageBytes / (1024 * 1024)),
      storageFreeMb,
      storageTotalMb,
      eventLoopLagMs: this.lastEventLoopLagMs,
    };
    const overrides = this.resourceOverrideForTests?.();
    if (overrides) {
      return { ...metrics, ...overrides };
    }
    return metrics;
  }

  private buildQueueSummary(resources: RuntimeResourceMetrics): RuntimeQueueSummary {
    const perAccount = this.hooks.getQueuesSnapshot?.() ?? [];
    const queuedTotal = perAccount.reduce((s, a) => s + a.queued, 0);
    const activeTotal = perAccount.reduce((s, a) => s + a.active, 0);
    const completedTotal = perAccount.reduce((s, a) => s + a.completed, 0);
    const failedTotal = perAccount.reduce((s, a) => s + a.failed, 0);
    const timedOutTotal = perAccount.reduce((s, a) => s + a.timedOut, 0);
    const nonTimeoutFailedTotal = perAccount.reduce(
      (s, a) => s + (a.nonTimeoutFailed ?? Math.max(0, a.failed - a.timedOut)),
      0
    );
    const cancelledTotal = perAccount.reduce((s, a) => s + a.cancelled, 0);
    const retriedTotal = perAccount.reduce((s, a) => s + a.retried, 0);
    const droppedTotal = perAccount.reduce((s, a) => s + a.dropped, 0);
    const deduplicatedTotal = perAccount.reduce((s, a) => s + a.deduplicated, 0);
    const oldestPendingAgeMs = perAccount.reduce((m, a) => Math.max(m, a.oldestPendingAgeMs), 0);
    const waitStartedTotal = perAccount.reduce((s, a) => s + a.completed + a.active, 0);
    const waitWeighted = perAccount.reduce((s, a) => s + a.avgWaitMs * (a.completed + a.active), 0);
    const execWeighted = perAccount.reduce((s, a) => s + a.avgExecMs * a.completed, 0);
    const avgWaitMs = waitStartedTotal > 0 ? Math.round(waitWeighted / waitStartedTotal) : 0;
    const avgExecMs = completedTotal > 0 ? Math.round(execWeighted / completedTotal) : 0;
    const p95ExecMs = perAccount.reduce((m, a) => Math.max(m, a.p95ExecMs), 0);
    const settledTotal = completedTotal + failedTotal;
    const successRatePercent = settledTotal > 0 ? round1((completedTotal / settledTotal) * 100) : 100;
    const failureRatePercent = settledTotal > 0 ? round1((failedTotal / settledTotal) * 100) : 0;
    const failureExcludingTimeoutRatePercent =
      settledTotal > 0 ? round1((nonTimeoutFailedTotal / settledTotal) * 100) : 0;
    const timeoutRatePercent = settledTotal > 0 ? round1((timedOutTotal / settledTotal) * 100) : 0;
    const retryRatePercent = settledTotal > 0 ? round1((retriedTotal / settledTotal) * 100) : 0;
    const activeSockets = perAccount.reduce((s, a) => s + a.activeSockets, 0);
    const attachedListeners = perAccount.reduce((s, a) => s + a.attachedListeners, 0);

    const backloggedQueues: RuntimeQueueSummary['backloggedQueues'] = [];
    for (const acc of perAccount) {
      const queues = [
        acc.queues?.story,
        acc.queues?.media,
        acc.queues?.background,
        acc.queues?.aiReply,
      ].filter((q): q is NonNullable<typeof q> => Boolean(q));
      for (const q of queues) {
        if (q.backlogged) {
          backloggedQueues.push({
            botId: acc.botId,
            queueName: q.name,
            pending: q.pending,
            oldestPendingAgeMs: q.oldestPendingAgeMs,
          });
        }
      }
    }

    const bottlenecks: RuntimeQueueBottleneck[] = [];
    for (const bq of backloggedQueues) {
      const severe = bq.oldestPendingAgeMs >= 20_000 || bq.pending >= 25;
      bottlenecks.push({
        id: `backlog-${bq.botId}-${bq.queueName}`,
        severity: severe ? 'CRITICAL' : 'WARNING',
        botId: bq.botId,
        queueName: bq.queueName,
        indicator: `Antrean ${bq.queueName} (${bq.botId}) menumpuk: ${bq.pending} queued, usia tertua ${Math.round(bq.oldestPendingAgeMs / 1000)}s`,
        recommendationId: `Kurangi beban berat pada ${bq.queueName} atau biarkan backpressure menurunkan concurrency sementara.`,
        recommendationEn: `Reduce heavy load on ${bq.queueName} queue or allow gradual backpressure throttling.`,
      });
    }
    if (timeoutRatePercent >= 15 && timedOutTotal >= 2) {
      bottlenecks.push({
        id: 'high-timeout-rate',
        severity: timeoutRatePercent >= 35 ? 'CRITICAL' : 'WARNING',
        indicator: `Tingkat timeout antrean tinggi (${timeoutRatePercent}%, total ${timedOutTotal})`,
        recommendationId: 'Periksa dependensi eksternal (FFmpeg/Gemini/jaringan) agar worker tidak melebihi batas timeout.',
        recommendationEn: 'Inspect external dependencies (FFmpeg/Gemini/network) causing jobs to hit timeout.',
      });
    }
    if (retryRatePercent >= 25 && retriedTotal >= 3) {
      bottlenecks.push({
        id: 'high-retry-rate',
        severity: 'WARNING',
        indicator: `Tingkat retry meningkat (${retryRatePercent}%, total ${retriedTotal})`,
        recommendationId: 'Validasi kestabilan jaringan atau error berulang pada handler.',
        recommendationEn: 'Check network stability or repeated transient handler errors.',
      });
    }
    if (resources.eventLoopLagMs > 180) {
      bottlenecks.push({
        id: 'event-loop-lag-bottleneck',
        severity: resources.eventLoopLagMs > 300 ? 'CRITICAL' : 'WARNING',
        indicator: `Event-loop lag tinggi (${resources.eventLoopLagMs} ms)`,
        recommendationId: 'Backpressure otomatis membatasi worker berat untuk menjaga responsivitas perintah teks.',
        recommendationEn: 'Backpressure throttles heavy workers to preserve light command responsiveness.',
      });
    }

    return {
      queuedTotal,
      activeTotal,
      completedTotal,
      failedTotal,
      nonTimeoutFailedTotal,
      timedOutTotal,
      cancelledTotal,
      retriedTotal,
      droppedTotal,
      deduplicatedTotal,
      oldestPendingAgeMs,
      avgWaitMs,
      avgExecMs,
      p95ExecMs,
      successRatePercent,
      failureRatePercent,
      failureExcludingTimeoutRatePercent,
      timeoutRatePercent,
      retryRatePercent,
      activeSockets,
      attachedListeners,
      backloggedQueues,
      bottlenecks,
      perAccount,
    };
  }

  private evaluateBackpressurePolicy(
    resources: RuntimeResourceMetrics,
    queueSummary: RuntimeQueueSummary,
    nowMs: number
  ): RuntimeBackpressurePolicy {
    const osFreeRatio = resources.osTotalRamMb > 0 ? resources.osFreeRamMb / resources.osTotalRamMb : 1;
    const heapRatio = resources.heapTotalMb > 0 ? resources.heapUsedMb / resources.heapTotalMb : 0;
    const criticalTriggers: string[] = [];
    const highTriggers: string[] = [];
    const elevatedTriggers: string[] = [];

    const ramCriticallyCorroborated =
      resources.osFreeRamMb < 160 ||
      heapRatio > 0.78 ||
      (resources.osFreeRamMb < 256 &&
        (resources.eventLoopLagMs > 180 || resources.cpuPercent > 80));
    if (osFreeRatio < 0.08 && ramCriticallyCorroborated) {
      criticalTriggers.push(`osFreeRatio=${round1(osFreeRatio * 100)}%`);
    } else if (osFreeRatio < 0.14) {
      highTriggers.push(`osFreeRatio=${round1(osFreeRatio * 100)}%`);
    } else if (osFreeRatio < 0.22) {
      elevatedTriggers.push(`osFreeRatio=${round1(osFreeRatio * 100)}%`);
    }

    if (heapRatio > 0.9) criticalTriggers.push(`heap=${round1(heapRatio * 100)}%`);
    else if (heapRatio > 0.8) highTriggers.push(`heap=${round1(heapRatio * 100)}%`);
    else if (heapRatio > 0.7) elevatedTriggers.push(`heap=${round1(heapRatio * 100)}%`);

    const memoryPressuredForLagOrCpu = resources.osFreeRamMb < 256 || heapRatio > 0.78;
    if (
      resources.eventLoopLagMs > 1500 ||
      (resources.eventLoopLagMs > 300 && memoryPressuredForLagOrCpu)
    ) {
      criticalTriggers.push(`eventLoopLag=${resources.eventLoopLagMs}ms`);
    } else if (resources.eventLoopLagMs > 180) {
      highTriggers.push(`eventLoopLag=${resources.eventLoopLagMs}ms`);
    } else if (resources.eventLoopLagMs > 90) {
      elevatedTriggers.push(`eventLoopLag=${resources.eventLoopLagMs}ms`);
    }

    if (resources.cpuPercent > 90 && memoryPressuredForLagOrCpu) {
      criticalTriggers.push(`cpu=${resources.cpuPercent}%`);
    } else if (resources.cpuPercent > 80) {
      highTriggers.push(`cpu=${resources.cpuPercent}%`);
    } else if (resources.cpuPercent > 65) {
      elevatedTriggers.push(`cpu=${resources.cpuPercent}%`);
    }

    if (queueSummary.backloggedQueues.length > 0) {
      elevatedTriggers.push(`backlogs=${queueSummary.backloggedQueues.length}`);
    }

    let level: RuntimeBackpressureLevel = 'NORMAL';
    let concurrencyCaps = { story: 3, media: 3, background: 4, aiReply: 4 };
    let pauseNonEssential = false;
    let triggers: string[] = [];

    if (criticalTriggers.length > 0) {
      level = 'CRITICAL';
      concurrencyCaps = { story: 1, media: 1, background: 1, aiReply: 1 };
      pauseNonEssential = true;
      triggers = [...criticalTriggers, ...highTriggers, ...elevatedTriggers];
    } else if (highTriggers.length > 0) {
      level = 'HIGH';
      concurrencyCaps = { story: 1, media: 1, background: 1, aiReply: 2 };
      pauseNonEssential = true;
      triggers = [...highTriggers, ...elevatedTriggers];
    } else if (elevatedTriggers.length > 0) {
      level = 'ELEVATED';
      concurrencyCaps = { story: 2, media: 1, background: 2, aiReply: 2 };
      pauseNonEssential = false;
      triggers = elevatedTriggers;
    }

    return {
      level,
      active: level !== 'NORMAL',
      reason: triggers.length > 0 ? triggers.join(' · ') : 'Resource nominal',
      evaluatedAtMs: nowMs,
      concurrencyCaps,
      pauseNonEssential,
      triggers,
    };
  }

  evaluateBackpressure(nowMs = Date.now()): RuntimeBackpressurePolicy {
    return this.getSnapshot(nowMs).backpressure!;
  }

  private computeNextRetryDelayMs(attemptZeroBased: number): number {
    const exp = Math.min(this.maxBackoffMs, this.baseBackoffMs * Math.pow(2, Math.max(0, attemptZeroBased)));
    // Bounded deterministic jitter based on attempt + count so tests stay predictable
    const jitter = Math.round(exp * 0.1);
    return Math.min(this.maxBackoffMs, exp + jitter);
  }

  private pruneWindow(nowMs: number): void {
    this.state.failureTimestamps = this.state.failureTimestamps.filter((ts) => nowMs - ts <= this.windowMs);
    for (const acc of Object.values(this.state.accountStates)) {
      acc.failureTimestamps = acc.failureTimestamps.filter((ts) => nowMs - ts <= this.windowMs);
    }
  }

  recordIncident(input: {
    subsystem: RuntimeIncidentRecord['subsystem'];
    message: string;
    botId?: string;
    cause?: RuntimeIncidentCause;
    countTowardCrashLoop?: boolean;
    nowMs?: number;
  }): RuntimeIncidentRecord {
    const now = input.nowMs ?? Date.now();
    const cleanMsg = sanitizeDiagnosticMessage(input.message, 280);
    const cause = input.cause ?? classifyIncidentCause(cleanMsg, input.subsystem);
    const botId = input.botId?.trim() || undefined;
    this.pruneWindow(now);

    const countsTowardCrashLoop = Boolean(input.countTowardCrashLoop) && cause !== 'NETWORK_LOSS';

    let attemptNum = this.state.backoffAttempt;
    if (botId && input.subsystem === 'WHATSAPP') {
      const acc = this.getOrCreateAccountState(botId);
      acc.lastFailureAtMs = now;
      acc.lastFailureCause = cause;
      acc.lastError = cleanMsg;
      if (countsTowardCrashLoop) {
        acc.failureTimestamps.push(now);
        acc.backoffAttempt += 1;
        const delayMs = this.computeNextRetryDelayMs(acc.backoffAttempt - 1);
        acc.cooldownUntilMs = now + delayMs;
        if (acc.failureTimestamps.length >= this.maxAttemptsInWindow) {
          acc.locked = true;
          acc.lockReason = `Isolasi akun [${botId}] terkunci (crash-loop): ${acc.failureTimestamps.length} kegagalan dalam ${Math.round(this.windowMs / 1000)} detik (${cause}).`;
        }
      }
      attemptNum = acc.backoffAttempt;
    } else if (countsTowardCrashLoop) {
      this.state.failureTimestamps.push(now);
      this.state.lastCrashAtMs = now;
      this.state.backoffAttempt += 1;
      const delayMs = this.computeNextRetryDelayMs(this.state.backoffAttempt - 1);
      this.state.cooldownUntilMs = now + delayMs;
      if (this.state.failureTimestamps.length >= this.maxAttemptsInWindow) {
        this.state.locked = true;
        this.state.lockReason = `Crash-loop protection aktif: ${this.state.failureTimestamps.length} insiden dalam ${Math.round(this.windowMs / 1000)} detik (${cause}).`;
      }
      attemptNum = this.state.backoffAttempt;
    }

    this.state.lastFailureCause = cause;
    const record: RuntimeIncidentRecord = {
      id: `inc_${crypto.randomBytes(5).toString('hex')}`,
      timestampMs: now,
      ...(botId ? { botId } : {}),
      subsystem: input.subsystem,
      cause,
      message: cleanMsg,
      actionTaken: null,
      outcome: 'RECORDED',
      durationMs: 0,
      attempt: attemptNum,
    };
    this.state.incidents = [record, ...this.state.incidents].slice(0, 40);
    this.saveState();

    this.hooks.onRuntimeEvent?.(cause === 'PLUGIN_FAULT' ? 'PLUGIN_ERROR' : 'RUNTIME_DEGRADED', {
      cause,
      message: cleanMsg,
      ...(botId ? { botId } : {}),
    });
    this.hooks.telemetryBus?.emit({
      source: cause === 'PLUGIN_FAULT' ? 'PLUGIN' : 'WATCHDOG',
      category: input.subsystem,
      eventType: `INCIDENT_${cause}`,
      severity: input.countTowardCrashLoop ? 'ERROR' : 'WARN',
      ...(botId ? { botId } : {}),
      outcome: 'FAILED',
      message: cleanMsg,
      metadata: { cause, attempt: attemptNum, isolatedAccount: Boolean(botId) },
    });
    return record;
  }

  manualOverrideCrashLoop(note = 'Owner manual override', botId?: string): RuntimeIntelligenceSnapshot {
    const cleanBotId = botId?.trim();
    if (cleanBotId) {
      const acc = this.getOrCreateAccountState(cleanBotId);
      acc.locked = false;
      acc.lockReason = null;
      acc.backoffAttempt = 0;
      acc.cooldownUntilMs = null;
      acc.failureTimestamps = [];
    } else {
      this.state.locked = false;
      this.state.lockReason = null;
      this.state.backoffAttempt = 0;
      this.state.cooldownUntilMs = null;
      this.state.failureTimestamps = [];
      for (const acc of Object.values(this.state.accountStates)) {
        acc.locked = false;
        acc.lockReason = null;
        acc.backoffAttempt = 0;
        acc.cooldownUntilMs = null;
        acc.failureTimestamps = [];
      }
    }
    const record: RuntimeIncidentRecord = {
      id: `ovr_${crypto.randomBytes(5).toString('hex')}`,
      timestampMs: Date.now(),
      ...(cleanBotId ? { botId: cleanBotId } : {}),
      subsystem: cleanBotId ? 'WHATSAPP' : 'RUNTIME',
      cause: this.state.lastFailureCause ?? 'UNKNOWN',
      message: sanitizeDiagnosticMessage(note, 180),
      actionTaken: 'SYNC_STATE',
      outcome: 'SUCCESS',
      durationMs: 0,
      attempt: 0,
    };
    this.state.incidents = [record, ...this.state.incidents].slice(0, 40);
    this.saveState();
    this.hooks.onRuntimeEvent?.('RUNTIME_RECOVERED', {
      cause: record.cause,
      message: cleanBotId ? `Account [${cleanBotId}] crash-loop overridden` : 'Crash loop lock overridden by owner',
      ...(cleanBotId ? { botId: cleanBotId } : {}),
    });
    this.hooks.telemetryBus?.emit({
      source: 'RECOVERY',
      category: cleanBotId ? 'WHATSAPP' : 'RUNTIME',
      eventType: 'CRASH_LOOP_OVERRIDE',
      severity: 'INFO',
      ...(cleanBotId ? { botId: cleanBotId } : {}),
      outcome: 'SUCCESS',
      message: record.message,
    });
    return this.getSnapshot();
  }

  recordAccountHealthy(botId: string): void {
    const cleanBotId = String(botId || '').trim();
    if (!cleanBotId) return;
    const acc = this.state.accountStates[cleanBotId];
    if (!acc) return;
    const changed =
      acc.locked ||
      acc.lockReason !== null ||
      acc.backoffAttempt !== 0 ||
      acc.cooldownUntilMs !== null ||
      acc.failureTimestamps.length > 0 ||
      acc.lastError !== null;
    if (!changed) return;
    acc.locked = false;
    acc.lockReason = null;
    acc.backoffAttempt = 0;
    acc.cooldownUntilMs = null;
    acc.failureTimestamps = [];
    acc.lastError = null;
    this.saveState();
  }

  removeAccountState(botId: string): void {
    const cleanBotId = String(botId || '').trim();
    if (!cleanBotId || !this.state.accountStates[cleanBotId]) return;
    delete this.state.accountStates[cleanBotId];
    this.saveState();
  }

  async executeRecovery(options?: {
    action?: RuntimeRecoveryAction;
    botId?: string;
    causeHint?: RuntimeIncidentCause;
    forceOverride?: boolean;
    reason?: string;
    nowMs?: number;
  }): Promise<RuntimeIntelligenceRecoveryResult> {
    const now = options?.nowMs ?? Date.now();
    const startMs = Date.now();
    const targetBotId = options?.botId?.trim() || undefined;
    this.pruneWindow(now);

    const requestedAction = options?.action ?? 'AUTO';
    const cause =
      options?.causeHint ??
      this.detectPrimaryActiveCause() ??
      this.state.lastFailureCause ??
      'UNKNOWN';

    const resolvedAction: Exclude<RuntimeRecoveryAction, 'AUTO'> = targetBotId && requestedAction === 'AUTO'
      ? 'RECONNECT_WA'
      : requestedAction === 'AUTO'
        ? mapCauseToRecommendedRecovery(cause)
        : requestedAction;

    const accState = targetBotId ? this.getOrCreateAccountState(targetBotId) : null;

    if (options?.forceOverride) {
      if (accState) {
        accState.locked = false;
        accState.lockReason = null;
        accState.cooldownUntilMs = null;
      } else {
        this.state.locked = false;
        this.state.lockReason = null;
        this.state.cooldownUntilMs = null;
      }
    }

    const activeLocked = accState ? accState.locked : this.state.locked;
    const activeLockReason = accState ? accState.lockReason : this.state.lockReason;
    const activeAttempt = accState ? accState.backoffAttempt : this.state.backoffAttempt;
    const activeCooldownUntil = accState ? accState.cooldownUntilMs : this.state.cooldownUntilMs;

    if (activeLocked && !options?.forceOverride) {
      const incident: RuntimeIncidentRecord = {
        id: `rec_${crypto.randomBytes(5).toString('hex')}`,
        timestampMs: now,
        ...(targetBotId ? { botId: targetBotId } : {}),
        subsystem: targetBotId ? 'WHATSAPP' : 'RUNTIME',
        cause,
        message: activeLockReason || 'Recovery diblokir oleh Crash-Loop Protection.',
        actionTaken: resolvedAction,
        outcome: 'LOCKED',
        durationMs: 0,
        attempt: activeAttempt,
      };
      this.state.incidents = [incident, ...this.state.incidents].slice(0, 40);
      this.saveState();
      this.hooks.telemetryBus?.emit({
        source: 'RECOVERY',
        category: incident.subsystem,
        eventType: 'RECOVERY_LOCKED',
        severity: 'WARN',
        ...(targetBotId ? { botId: targetBotId } : {}),
        outcome: 'BLOCKED',
        message: incident.message,
      });
      return {
        ok: false,
        blockedByCrashLoop: true,
        ...(targetBotId ? { botId: targetBotId } : {}),
        action: requestedAction,
        resolvedAction,
        cause,
        detail: incident.message,
        incident,
        snapshot: this.getSnapshot(now),
      };
    }

    if (
      !options?.forceOverride &&
      activeCooldownUntil &&
      now < activeCooldownUntil &&
      (resolvedAction === 'SAFE_RUNTIME_RESTART' || Boolean(accState))
    ) {
      const waitSec = Math.max(1, Math.ceil((activeCooldownUntil - now) / 1000));
      const detail = `Cooldown recovery aktif (${waitSec}d tersisa) untuk mencegah restart beruntun.`;
      const incident: RuntimeIncidentRecord = {
        id: `rec_${crypto.randomBytes(5).toString('hex')}`,
        timestampMs: now,
        ...(targetBotId ? { botId: targetBotId } : {}),
        subsystem: targetBotId ? 'WHATSAPP' : 'RUNTIME',
        cause,
        message: detail,
        actionTaken: resolvedAction,
        outcome: 'SKIPPED',
        durationMs: 0,
        attempt: activeAttempt,
      };
      this.state.incidents = [incident, ...this.state.incidents].slice(0, 40);
      this.saveState();
      return {
        ok: false,
        blockedByCrashLoop: false,
        ...(targetBotId ? { botId: targetBotId } : {}),
        action: requestedAction,
        resolvedAction,
        cause,
        detail,
        incident,
        snapshot: this.getSnapshot(now),
      };
    }

    let detail = '';
    let outcome: RuntimeIncidentRecord['outcome'] = 'SUCCESS';
    let subsystem: RuntimeIncidentRecord['subsystem'] = targetBotId ? 'WHATSAPP' : 'RUNTIME';

    try {
      if (targetBotId && resolvedAction === 'RECONNECT_WA' && this.hooks.reconnectAccount) {
        subsystem = 'WHATSAPP';
        const res = await this.hooks.reconnectAccount(targetBotId);
        detail = res.detail;
        outcome = res.ok ? 'SUCCESS' : 'PARTIAL';
      } else if (resolvedAction === 'RECONNECT_WA') {
        subsystem = 'WHATSAPP';
        const res = await this.hooks.reconnectWhatsAppAccounts();
        detail = `Reconnect WA selesai: ${res.reconnectedIds.length} disambungkan ulang, ${res.healthyIds.length} sudah sehat, ${res.skippedIds.length} dilewati.`;
        outcome = res.reconnectedIds.length > 0 || res.healthyIds.length > 0 ? 'SUCCESS' : 'PARTIAL';
      } else if (resolvedAction === 'RECOVER_PLUGINS') {
        subsystem = 'PLUGIN';
        const res = await this.hooks.recoverPlugins();
        detail = `Pemulihan plugin selesai: ${res.recoveredPluginIds.length} plugin pulih, ${res.isolatedPluginIds.length} tetap terisolasi.`;
        outcome = res.isolatedPluginIds.length > 0 && res.recoveredPluginIds.length === 0 ? 'PARTIAL' : 'SUCCESS';
      } else if (resolvedAction === 'SAFE_RUNTIME_RESTART') {
        subsystem = 'RUNTIME';
        if (this.hooks.requestSafeRuntimeRestart) {
          const res = await this.hooks.requestSafeRuntimeRestart(
            options?.reason || `self_healing_${cause.toLowerCase()}`
          );
          detail = res.detail;
          outcome = res.ok ? 'SUCCESS' : 'FAILED';
        } else {
          const syncRes = await this.hooks.syncStateAndAutoResume();
          detail = `Sinkronisasi & resume aman dijalankan (${syncRes.resumedIds.length} bot dilanjutkan).`;
          outcome = 'SUCCESS';
        }
      } else if (resolvedAction === 'THROTTLE_QUEUES') {
        subsystem = 'RUNTIME';
        const syncRes = await this.hooks.syncStateAndAutoResume();
        detail = `Mode stabilisasi antrean & koneksi diterapkan (${syncRes.resumedIds.length} bot disinkronkan).`;
        outcome = 'SUCCESS';
      } else {
        subsystem = 'RUNTIME';
        const syncRes = await this.hooks.syncStateAndAutoResume();
        detail = `Sinkronisasi status & layanan selesai (${syncRes.resumedIds.length} bot aktif kembali).`;
        outcome = 'SUCCESS';
      }
    } catch (err) {
      outcome = 'FAILED';
      detail = sanitizeDiagnosticMessage(err, 220);
      if (accState) {
        accState.failureTimestamps.push(now);
        accState.backoffAttempt += 1;
        accState.lastError = detail;
        accState.cooldownUntilMs = now + this.computeNextRetryDelayMs(accState.backoffAttempt - 1);
        if (accState.failureTimestamps.length >= this.maxAttemptsInWindow) {
          accState.locked = true;
          accState.lockReason = `Isolasi akun [${targetBotId}] terkunci setelah kegagalan beruntun (${accState.failureTimestamps.length}x).`;
        }
      } else {
        this.state.failureTimestamps.push(now);
        this.state.backoffAttempt += 1;
        this.state.cooldownUntilMs = now + this.computeNextRetryDelayMs(this.state.backoffAttempt - 1);
        if (this.state.failureTimestamps.length >= this.maxAttemptsInWindow) {
          this.state.locked = true;
          this.state.lockReason = `Crash-loop protection aktif setelah kegagalan beruntun (${this.state.failureTimestamps.length}x).`;
        }
      }
    }

    if (outcome === 'SUCCESS') {
      this.state.totalAutoRecoveries += 1;
      if (accState) {
        accState.totalRecoveries += 1;
        accState.backoffAttempt = Math.max(0, accState.backoffAttempt - 1);
        accState.lastRecoveryAction = resolvedAction;
        accState.lastRecoveryAtMs = now;
        if (options?.forceOverride) {
          accState.locked = false;
          accState.lockReason = null;
          accState.failureTimestamps = [];
        }
      } else {
        this.state.backoffAttempt = Math.max(0, this.state.backoffAttempt - 1);
        if (options?.forceOverride) {
          this.state.locked = false;
          this.state.lockReason = null;
          this.state.failureTimestamps = [];
        }
      }
    }

    this.state.lastRecoveryAction = resolvedAction;
    this.state.lastRecoveryAtMs = now;

    const incident: RuntimeIncidentRecord = {
      id: `rec_${crypto.randomBytes(5).toString('hex')}`,
      timestampMs: now,
      ...(targetBotId ? { botId: targetBotId } : {}),
      subsystem,
      cause,
      message: detail,
      actionTaken: resolvedAction,
      outcome,
      durationMs: Math.max(0, Date.now() - startMs),
      attempt: accState ? accState.backoffAttempt : this.state.backoffAttempt,
    };
    this.state.incidents = [incident, ...this.state.incidents].slice(0, 40);
    this.saveState();

    if (outcome === 'SUCCESS') {
      this.hooks.onRuntimeEvent?.('RUNTIME_RECOVERED', {
        cause,
        message: detail,
        ...(targetBotId ? { botId: targetBotId } : {}),
      });
    }
    this.hooks.telemetryBus?.emit({
      source: 'RECOVERY',
      category: subsystem,
      eventType: `RECOVERY_${resolvedAction}`,
      severity: outcome === 'FAILED' ? 'ERROR' : outcome === 'PARTIAL' ? 'WARN' : 'INFO',
      ...(targetBotId ? { botId: targetBotId } : {}),
      outcome: outcome === 'SUCCESS' ? 'SUCCESS' : outcome === 'FAILED' ? 'FAILED' : 'PENDING',
      message: detail,
      metadata: { cause, durationMs: incident.durationMs, attempt: incident.attempt },
    });

    return {
      ok: outcome === 'SUCCESS' || outcome === 'PARTIAL',
      blockedByCrashLoop: false,
      ...(targetBotId ? { botId: targetBotId } : {}),
      action: requestedAction,
      resolvedAction,
      cause,
      detail,
      incident,
      snapshot: this.getSnapshot(now),
    };
  }

  private detectPrimaryActiveCause(): RuntimeIncidentCause | null {
    const accounts = this.hooks.getAccountsSnapshot();
    const erroredAccounts = accounts.filter(
      (a) => a.enabled && (a.info.connectionState === 'ERROR' || a.info.lastError)
    );
    if (erroredAccounts.length > 0) {
      return classifyIncidentCause(erroredAccounts[0].info.lastError || 'socket error', 'WHATSAPP');
    }
    const pluginSnaps = this.hooks.getPluginsSnapshots();
    const erroredPlugin = pluginSnaps.flatMap((s) => s.plugins).find((p) => Boolean(p.lastError));
    if (erroredPlugin) {
      return 'PLUGIN_FAULT';
    }
    const life = this.hooks.getLifecycleStatus?.();
    if (life?.lastError) {
      return classifyIncidentCause(life.lastError, 'RUNTIME');
    }
    if (this.lastEventLoopLagMs > 300) {
      return 'EVENT_LOOP_STALL';
    }
    return null;
  }

  getSnapshot(nowMs = Date.now()): RuntimeIntelligenceSnapshot {
    this.pruneWindow(nowMs);
    const resources = this.collectResourceMetrics();
    const apiLatency = this.getApiLatencySummary();
    const queueSummary = this.buildQueueSummary(resources);
    const backpressure = this.evaluateBackpressurePolicy(resources, queueSummary, nowMs);
    this.hooks.applyBackpressurePolicy?.(backpressure);
    const life = this.hooks.getLifecycleStatus?.() ?? {
      instanceId: 'core-runtime',
      lifecycleState: 'READY' as const,
      warningCount: 0,
      fatalCount: 0,
      lastError: null,
    };

    const accounts = this.hooks.getAccountsSnapshot();
    const waConnectedAccounts = accounts.filter((a) => a.info.connectionState === 'CONNECTED').length;
    const waReconnectingAccounts = accounts.filter((a) => a.info.connectionState === 'RECONNECTING').length;
    const waOfflineAccounts = accounts.filter((a) => a.info.connectionState === 'NETWORK_OFFLINE').length;
    const waErrorAccounts = accounts.filter(
      (a) => a.info.connectionState === 'ERROR' || a.info.connectionState === 'LOGGED_OUT'
    ).length;

    const allPlugins = this.hooks.getPluginsSnapshots().flatMap((s) => s.plugins);
    const pluginsEnabled = allPlugins.filter((p) => p.enabled).length;
    const pluginsErrored = allPlugins.filter((p) => Boolean(p.lastError)).length;

    const primaryPower = accounts[0]?.info.powerThermal;
    const thermalState: ThermalState = primaryPower?.thermalState ?? 'NORMAL';
    const batteryPercent: number | null = primaryPower?.lastBatteryPercent ?? null;

    const deductions: RuntimeHealthDeduction[] = [];
    const recommendations: RuntimeHealthRecommendation[] = [];

    if (life.lifecycleState === 'ERROR') {
      deductions.push({
        code: 'RUNTIME_ERROR',
        component: 'RUNTIME',
        points: 30,
        reasonId: `Lifecycle runtime berada pada status ERROR (${life.lastError || 'fatal error'}).`,
        reasonEn: `Runtime lifecycle is in ERROR state (${life.lastError || 'fatal error'}).`,
      });
      recommendations.push({
        id: 'rec-runtime-restart',
        severity: 'CRITICAL',
        titleId: 'Pulihkan Runtime Node.js',
        titleEn: 'Recover Node.js Runtime',
        detailId: 'Runtime melaporkan status ERROR. Jalankan pemulihan aman atau sinkronisasi layanan.',
        detailEn: 'Runtime reported an ERROR state. Run safe recovery or service sync.',
        actionLabelId: 'Jalankan Pemulihan',
        actionLabelEn: 'Run Recovery',
        suggestedRecovery: 'SAFE_RUNTIME_RESTART',
      });
    } else if (life.lifecycleState === 'RECOVERING' || life.lifecycleState === 'RESTARTING') {
      deductions.push({
        code: 'RUNTIME_RECOVERING',
        component: 'RUNTIME',
        points: 12,
        reasonId: `Runtime sedang dalam transisi pemulihan (${life.lifecycleState}).`,
        reasonEn: `Runtime is undergoing recovery transition (${life.lifecycleState}).`,
      });
    }

    if (this.state.locked) {
      deductions.push({
        code: 'CRASH_LOOP_LOCK',
        component: 'CRASH_LOOP',
        points: 25,
        reasonId: this.state.lockReason || 'Crash-loop protection mengunci restart otomatis.',
        reasonEn: this.state.lockReason || 'Crash-loop protection locked automatic restarts.',
      });
      recommendations.push({
        id: 'rec-crash-loop-override',
        severity: 'CRITICAL',
        titleId: 'Crash-Loop Protection Aktif',
        titleEn: 'Crash-Loop Protection Active',
        detailId: 'Terlalu banyak kegagalan beruntun terdeteksi. Periksa insiden terakhir lalu gunakan Manual Override untuk membuka kunci pemulihan.',
        detailEn: 'Repeated rapid failures triggered crash-loop lock. Inspect latest incident and use Manual Override once safe.',
        actionLabelId: 'Buka Kunci & Pulihkan',
        actionLabelEn: 'Override Lock & Recover',
        suggestedRecovery: 'SYNC_STATE',
      });
    }

    if (waErrorAccounts > 0) {
      const pts = Math.min(25, waErrorAccounts * 15);
      deductions.push({
        code: 'WA_ACCOUNT_ERROR',
        component: 'WHATSAPP',
        points: pts,
        reasonId: `${waErrorAccounts} akun WhatsApp berada pada status ERROR / LOGGED_OUT.`,
        reasonEn: `${waErrorAccounts} WhatsApp account(s) in ERROR / LOGGED_OUT state.`,
      });
      recommendations.push({
        id: 'rec-wa-reconnect',
        severity: 'WARNING',
        titleId: 'Sambungkan Ulang Akun WhatsApp',
        titleEn: 'Reconnect WhatsApp Accounts',
        detailId: 'Gunakan Reconnect WA jika sesi masih ada, atau lakukan pairing ulang bila LOGGED_OUT.',
        detailEn: 'Dispatch WA reconnect if session remains valid, or re-pair if logged out.',
        actionLabelId: 'Reconnect WA',
        actionLabelEn: 'Reconnect WA',
        suggestedRecovery: 'RECONNECT_WA',
      });
    } else if (waOfflineAccounts > 0) {
      deductions.push({
        code: 'WA_NETWORK_OFFLINE',
        component: 'WHATSAPP',
        points: 5,
        reasonId: `${waOfflineAccounts} akun WhatsApp menunggu jaringan internet kembali (sesi auth aman).`,
        reasonEn: `${waOfflineAccounts} WhatsApp account(s) waiting for internet recovery (auth session preserved).`,
      });
      recommendations.push({
        id: 'rec-wa-wait-network',
        severity: 'INFO',
        titleId: 'Menunggu Jaringan Kembali',
        titleEn: 'Waiting for Network Return',
        detailId: 'Kredensial WhatsApp tetap tersimpan aman dan bot akan otomatis menyambung kembali saat internet aktif.',
        detailEn: 'WhatsApp credentials remain safely preserved and bot will auto-reconnect when internet returns.',
      });
    } else if (waReconnectingAccounts > 0) {
      deductions.push({
        code: 'WA_RECONNECTING',
        component: 'WHATSAPP',
        points: 8,
        reasonId: `${waReconnectingAccounts} akun WhatsApp sedang menyambung ulang.`,
        reasonEn: `${waReconnectingAccounts} WhatsApp account(s) currently reconnecting.`,
      });
    }

    if (pluginsErrored > 0) {
      const pts = Math.min(20, pluginsErrored * 8);
      deductions.push({
        code: 'PLUGIN_ERRORS',
        component: 'PLUGINS',
        points: pts,
        reasonId: `${pluginsErrored} plugin mengalami error terisolasi di OpenPluginHost.`,
        reasonEn: `${pluginsErrored} plugin(s) encountered isolated errors in OpenPluginHost.`,
      });
      recommendations.push({
        id: 'rec-plugin-recover',
        severity: 'WARNING',
        titleId: 'Pulihkan Plugin Bermasalah',
        titleEn: 'Recover Errored Plugins',
        detailId: 'Muat ulang plugin yang mengalami error atau nonaktifkan plugin yang tetap gagal.',
        detailEn: 'Reload errored plugins cleanly or isolate persistently failing plugins.',
        actionLabelId: 'Pulihkan Plugin',
        actionLabelEn: 'Recover Plugins',
        suggestedRecovery: 'RECOVER_PLUGINS',
      });
    }

    if (queueSummary.backloggedQueues.length > 0) {
      const pts = Math.min(14, queueSummary.backloggedQueues.length * 5);
      deductions.push({
        code: 'QUEUE_BACKLOG',
        component: 'QUEUE',
        points: pts,
        reasonId: `${queueSummary.backloggedQueues.length} antrean worker mengalami backlog (usia tertua ${Math.round(queueSummary.oldestPendingAgeMs / 1000)}s).`,
        reasonEn: `${queueSummary.backloggedQueues.length} worker queue(s) backlogged (oldest pending ${Math.round(queueSummary.oldestPendingAgeMs / 1000)}s).`,
      });
    }
    if (queueSummary.timeoutRatePercent >= 15 && queueSummary.timedOutTotal >= 2) {
      deductions.push({
        code: 'QUEUE_TIMEOUT_SPIKE',
        component: 'QUEUE',
        points: 10,
        reasonId: `Lonjakan timeout pekerjaan antrean (${queueSummary.timeoutRatePercent}%).`,
        reasonEn: `Elevated queue job timeout rate (${queueSummary.timeoutRatePercent}%).`,
      });
    }
    for (const b of queueSummary.bottlenecks.slice(0, 2)) {
      recommendations.push({
        id: `rec-queue-${b.id}`,
        severity: b.severity,
        titleId: b.indicator,
        titleEn: b.indicator,
        detailId: b.recommendationId,
        detailEn: b.recommendationEn,
      });
    }

    const osFreeRatio = resources.osTotalRamMb > 0 ? resources.osFreeRamMb / resources.osTotalRamMb : 1;
    if (osFreeRatio < 0.08) {
      deductions.push({
        code: 'LOW_OS_RAM',
        component: 'MEMORY',
        points: 18,
        reasonId: `Memori bebas sistem sangat rendah (${resources.osFreeRamMb} MB tersisa).`,
        reasonEn: `System free RAM critically low (${resources.osFreeRamMb} MB remaining).`,
      });
    } else if (osFreeRatio < 0.15) {
      deductions.push({
        code: 'RAM_PRESSURE',
        component: 'MEMORY',
        points: 10,
        reasonId: `Tekanan RAM sistem terdeteksi (${resources.osRamUsedPercent}% terpakai).`,
        reasonEn: `Moderate system RAM pressure (${resources.osRamUsedPercent}% used).`,
      });
    }

    if (resources.storageFreeMb !== null && resources.storageFreeMb < 200) {
      deductions.push({
        code: 'LOW_STORAGE',
        component: 'STORAGE',
        points: 15,
        reasonId: `Sisa penyimpanan perangkat rendah (${resources.storageFreeMb} MB).`,
        reasonEn: `Device free storage is low (${resources.storageFreeMb} MB free).`,
      });
    }

    if (resources.eventLoopLagMs > 250) {
      deductions.push({
        code: 'EVENT_LOOP_LAG',
        component: 'LATENCY',
        points: 12,
        reasonId: `Lonjakan lag event loop Node.js terukur (${resources.eventLoopLagMs} ms).`,
        reasonEn: `Elevated Node.js event loop lag (${resources.eventLoopLagMs} ms).`,
      });
    }

    if (apiLatency.p95Ms > 1500) {
      deductions.push({
        code: 'HIGH_API_LATENCY',
        component: 'LATENCY',
        points: 10,
        reasonId: `Latensi P95 API lokal tinggi (${apiLatency.p95Ms} ms).`,
        reasonEn: `Elevated local API P95 latency (${apiLatency.p95Ms} ms).`,
      });
    }

    if (thermalState === 'HIGH' || thermalState === 'CRITICAL') {
      deductions.push({
        code: 'THERMAL_HIGH',
        component: 'THERMAL',
        points: thermalState === 'CRITICAL' ? 14 : 8,
        reasonId: `Suhu perangkat ${thermalState}; pembatasan antrean otomatis aktif.`,
        reasonEn: `Device thermal state ${thermalState}; queue throttling active.`,
      });
    }

    if ((life.warningCount ?? 0) > 0) {
      const warnPts = Math.min(5, life.warningCount ?? 0);
      deductions.push({
        code: 'NON_FATAL_WARNINGS',
        component: 'RUNTIME',
        points: warnPts,
        reasonId: `${life.warningCount} peringatan async terisolasi tercatat pada sesi ini.`,
        reasonEn: `${life.warningCount} isolated async warning(s) recorded this session.`,
      });
    }

    const totalDeducted = deductions.reduce((sum, item) => sum + item.points, 0);
    const healthScore = Math.max(0, Math.min(100, 100 - totalDeducted));
    const healthGrade: RuntimeIntelligenceSnapshot['healthGrade'] =
      healthScore >= 85 ? 'OPTIMAL' : healthScore >= 60 ? 'DEGRADED' : 'CRITICAL';

    if (recommendations.length === 0) {
      recommendations.push({
        id: 'rec-healthy',
        severity: 'INFO',
        titleId: 'Seluruh Komponen Runtime Sehat',
        titleEn: 'All Runtime Subsystems Healthy',
        detailId: 'Memori, antrean, latensi API, WhatsApp transport, dan OpenPluginHost beroperasi normal tanpa anomali.',
        detailEn: 'Memory, queues, API latency, WhatsApp transport, and OpenPluginHost are operating normally.',
      });
    }

    const crashLoopStatus: RuntimeCrashLoopStatus = {
      locked: this.state.locked,
      lockReason: this.state.lockReason,
      attemptsInWindow: this.state.failureTimestamps.length,
      maxAttemptsInWindow: this.maxAttemptsInWindow,
      windowMs: this.windowMs,
      nextRetryDelayMs: this.computeNextRetryDelayMs(this.state.backoffAttempt),
      cooldownUntilMs:
        this.state.cooldownUntilMs && this.state.cooldownUntilMs > nowMs
          ? this.state.cooldownUntilMs
          : null,
      backoffAttempt: this.state.backoffAttempt,
      lastCrashAtMs: this.state.lastCrashAtMs,
      totalAutoRecoveries: this.state.totalAutoRecoveries,
      lastRecoveryAction: this.state.lastRecoveryAction,
      lastRecoveryAtMs: this.state.lastRecoveryAtMs,
      lastFailureCause: this.state.lastFailureCause,
    };

    const accountIsolation: Record<string, RuntimeAccountRecoveryStatus> = {};
    for (const acc of accounts) {
      const iso = this.state.accountStates[acc.botId] ?? this.createEmptyAccountState();
      const baseAccScore =
        acc.info.connectionState === 'CONNECTED'
          ? 100
          : acc.info.connectionState === 'NETWORK_OFFLINE'
            ? 82
            : acc.info.connectionState === 'CONNECTING' || acc.info.connectionState === 'RECONNECTING'
              ? 80
              : acc.info.connectionState === 'ERROR' || acc.info.connectionState === 'LOGGED_OUT'
                ? 40
                : 75;
      const accScore = Math.max(
        0,
        baseAccScore - (iso.locked ? 30 : 0) - Math.min(20, iso.failureTimestamps.length * 5)
      );
      accountIsolation[acc.botId] = {
        botId: acc.botId,
        label: acc.info.botLabel || acc.botId,
        enabled: acc.enabled,
        connectionState: acc.info.connectionState,
        runtimeState: acc.info.runtimeState ?? 'STOPPED',
        healthScore: accScore,
        locked: iso.locked,
        lockReason: iso.lockReason,
        attemptsInWindow: iso.failureTimestamps.length,
        maxAttemptsInWindow: this.maxAttemptsInWindow,
        backoffAttempt: iso.backoffAttempt,
        nextRetryDelayMs: this.computeNextRetryDelayMs(iso.backoffAttempt),
        cooldownUntilMs:
          iso.cooldownUntilMs && iso.cooldownUntilMs > nowMs ? iso.cooldownUntilMs : null,
        lastFailureAtMs: iso.lastFailureAtMs,
        lastFailureCause: iso.lastFailureCause,
        lastRecoveryAtMs: iso.lastRecoveryAtMs,
        lastRecoveryAction: iso.lastRecoveryAction,
        totalRecoveries: iso.totalRecoveries,
        lastError: acc.info.lastError || iso.lastError,
      };
    }

    const diagnosis = this.evaluateRuntimeDiagnosis({
      nowMs,
      healthScore,
      lifecycleState: life.lifecycleState,
      resources,
      apiLatency,
      queueSummary,
      backpressure,
      waTotalAccounts: accounts.length,
      waReconnectingAccounts,
      waOfflineAccounts,
      waErrorAccounts,
      pluginsErrored,
      thermalState,
      deductions,
    });

    return {
      capturedAtMs: nowMs,
      uptimeMs: Math.max(0, nowMs - this.bootTimeMs),
      instanceId: life.instanceId || 'core-runtime',
      lifecycleState: life.lifecycleState,
      bootReason: this.bootReason,
      healthScore,
      healthGrade,
      diagnosis,
      deductions,
      recommendations,
      resources,
      apiLatency,
      subsystems: {
        waTotalAccounts: accounts.length,
        waConnectedAccounts,
        waReconnectingAccounts,
        waOfflineAccounts,
        waErrorAccounts,
        pluginsTotal: allPlugins.length,
        pluginsEnabled,
        pluginsErrored,
        thermalState,
        batteryPercent,
      },
      crashLoopProtection: crashLoopStatus,
      accountIsolation,
      incidents: this.state.incidents.slice(0, 25),
      queueSummary,
      backpressure,
    };
  }

  private evaluateRuntimeDiagnosis(input: {
    nowMs: number;
    healthScore: number;
    lifecycleState: 'STARTING' | 'READY' | 'RECOVERING' | 'RESTARTING' | 'ERROR';
    resources: RuntimeResourceMetrics;
    apiLatency: RuntimeApiLatencySummary;
    queueSummary: RuntimeQueueSummary;
    backpressure: RuntimeBackpressurePolicy;
    waTotalAccounts: number;
    waReconnectingAccounts: number;
    waOfflineAccounts: number;
    waErrorAccounts: number;
    pluginsErrored: number;
    thermalState: ThermalState;
    deductions: RuntimeHealthDeduction[];
  }): RuntimeHealthDiagnosis {
    const reasons: string[] = [];
    const osFreeRatio =
      input.resources.osTotalRamMb > 0 ? input.resources.osFreeRamMb / input.resources.osTotalRamMb : 1;
    const heapRatio =
      input.resources.heapTotalMb > 0 ? input.resources.heapUsedMb / input.resources.heapTotalMb : 0;

    const isCritical =
      input.lifecycleState === 'ERROR' ||
      this.state.locked ||
      input.backpressure.level === 'CRITICAL' ||
      (input.waTotalAccounts > 0 &&
        input.waErrorAccounts >= input.waTotalAccounts &&
        input.waReconnectingAccounts === 0) ||
      (osFreeRatio < 0.08 && input.resources.eventLoopLagMs > 250) ||
      input.healthScore < 50;

    const recentRecoveryWindow =
      this.state.lastRecoveryAtMs !== null &&
      input.nowMs - this.state.lastRecoveryAtMs <= 30_000 &&
      this.currentDiagnosisStatus !== null &&
      this.currentDiagnosisStatus !== 'HEALTHY';

    const isRecovering =
      !isCritical &&
      (input.lifecycleState === 'RECOVERING' ||
        input.lifecycleState === 'RESTARTING' ||
        input.waReconnectingAccounts > 0 ||
        (recentRecoveryWindow && input.waErrorAccounts === 0));

    const isHighLoad =
      !isCritical &&
      !isRecovering &&
      (input.backpressure.level === 'HIGH' ||
        input.backpressure.level === 'ELEVATED' ||
        input.queueSummary.backloggedQueues.length > 0 ||
        input.resources.eventLoopLagMs > 120 ||
        input.resources.cpuPercent > 75 ||
        heapRatio > 0.78 ||
        input.queueSummary.queuedTotal + input.queueSummary.activeTotal >= 12);

    const nonTimeoutFailCount =
      input.queueSummary.nonTimeoutFailedTotal ??
      Math.max(0, input.queueSummary.failedTotal - input.queueSummary.timedOutTotal);
    const nonTimeoutFailRate = input.queueSummary.failureExcludingTimeoutRatePercent ?? 0;

    const isDegraded =
      !isCritical &&
      !isRecovering &&
      !isHighLoad &&
      (input.waErrorAccounts > 0 ||
        input.waOfflineAccounts > 0 ||
        input.pluginsErrored > 0 ||
        (input.queueSummary.timeoutRatePercent >= 15 && input.queueSummary.timedOutTotal >= 2) ||
        (nonTimeoutFailRate >= 20 && nonTimeoutFailCount >= 2) ||
        input.apiLatency.p95Ms > 1500 ||
        input.thermalState === 'HIGH' ||
        input.thermalState === 'CRITICAL' ||
        input.healthScore < 85);

    let nextStatus: RuntimeHealthDiagnosisStatus = 'HEALTHY';
    if (isCritical) nextStatus = 'CRITICAL';
    else if (isRecovering) nextStatus = 'RECOVERING';
    else if (isHighLoad) nextStatus = 'HIGH_LOAD';
    else if (isDegraded) nextStatus = 'DEGRADED';

    for (const d of input.deductions) {
      reasons.push(d.reasonId);
    }
    if (isRecovering && reasons.length === 0) {
      reasons.push(
        `Pemulihan runtime aktif (${input.waReconnectingAccounts} akun reconnecting, lifecycle=${input.lifecycleState}).`
      );
    }
    if (isHighLoad && input.backpressure.active && !reasons.some((r) => r.includes('Backpressure'))) {
      reasons.push(`Backpressure ${input.backpressure.level}: ${input.backpressure.reason}`);
    }
    if (reasons.length === 0) {
      reasons.push(
        `Memori (${input.resources.osRamUsedPercent}% RAM), event loop (${input.resources.eventLoopLagMs}ms), antrean (${input.queueSummary.queuedTotal} queued), dan koneksi WhatsApp beroperasi normal.`
      );
    }

    if (this.currentDiagnosisStatus !== nextStatus) {
      if (this.currentDiagnosisStatus !== null) {
        this.previousDiagnosisStatus = this.currentDiagnosisStatus;
        this.diagnosisChangedAtMs = input.nowMs;
        this.hooks.telemetryBus?.emit({
          source: 'WATCHDOG',
          category: 'RUNTIME',
          eventType: `DIAGNOSIS_${nextStatus}`,
          severity: nextStatus === 'CRITICAL' ? 'ERROR' : nextStatus === 'HEALTHY' ? 'INFO' : 'WARN',
          outcome: nextStatus === 'HEALTHY' ? 'SUCCESS' : 'INFO',
          message: `Status kesehatan runtime berubah ${this.previousDiagnosisStatus} -> ${nextStatus}: ${reasons[0]}`,
          metadata: {
            previousStatus: this.previousDiagnosisStatus,
            nextStatus,
            healthScore: input.healthScore,
            reasons: reasons.slice(0, 4),
          },
        });
      }
      this.currentDiagnosisStatus = nextStatus;
    }

    const summary =
      nextStatus === 'HEALTHY'
        ? 'Seluruh subsistem inti berjalan optimal'
        : reasons[0] || `Runtime berada dalam status ${nextStatus}`;

    return {
      status: nextStatus,
      previousStatus: this.previousDiagnosisStatus,
      changedAtMs: this.diagnosisChangedAtMs,
      reasons: reasons.slice(0, 8),
      summary,
      activeAlertsCount: nextStatus === 'HEALTHY' ? 0 : reasons.length,
    };
  }

  buildSanitizedDiagnosticReport(): RuntimeIntelligenceDiagnosticReport {
    const snapshot = this.getSnapshot();
    const qs = snapshot.queueSummary;
    const bp = snapshot.backpressure;
    const diag = snapshot.diagnosis;
    const notes: string[] = [
      `Health Score: ${snapshot.healthScore}/100 (${snapshot.healthGrade}) · Diagnosis: ${diag?.status ?? 'HEALTHY'}`,
      ...(diag?.reasons?.length ? [`Diagnosis Reasons: ${diag.reasons.slice(0, 3).join(' | ')}`] : []),
      `Runtime: ${snapshot.lifecycleState} · uptime ${Math.floor(snapshot.uptimeMs / 1000)}s · boot=${snapshot.bootReason}`,
      `CPU ${snapshot.resources.cpuPercent}% (${snapshot.resources.cpuCores} cores) · RSS ${snapshot.resources.memoryRssMb} MB · Free RAM ${snapshot.resources.osFreeRamMb}/${snapshot.resources.osTotalRamMb} MB · EventLoopLag ${snapshot.resources.eventLoopLagMs}ms`,
      `WhatsApp accounts: ${snapshot.subsystems.waConnectedAccounts}/${snapshot.subsystems.waTotalAccounts} connected, ${snapshot.subsystems.waErrorAccounts} error`,
      `Plugins: ${snapshot.subsystems.pluginsEnabled}/${snapshot.subsystems.pluginsTotal} enabled, ${snapshot.subsystems.pluginsErrored} error`,
      `Crash-Loop Protection: ${snapshot.crashLoopProtection.locked ? 'LOCKED' : 'ARMED'} (${snapshot.crashLoopProtection.attemptsInWindow}/${snapshot.crashLoopProtection.maxAttemptsInWindow} failures in window)`,
      qs
        ? `Queues: queued=${qs.queuedTotal}, active=${qs.activeTotal}, completed=${qs.completedTotal}, failed=${qs.failedTotal}, nonTimeoutFailed=${qs.nonTimeoutFailedTotal ?? 0}, timedOut=${qs.timedOutTotal}, retried=${qs.retriedTotal}, p95Exec=${qs.p95ExecMs}ms, sockets=${qs.activeSockets}, listeners=${qs.attachedListeners}`
        : 'Queues: unavailable',
      bp
        ? `Backpressure: ${bp.level} (active=${bp.active}, pauseNonEssential=${bp.pauseNonEssential}, caps=story:${bp.concurrencyCaps.story}/media:${bp.concurrencyCaps.media}/bg:${bp.concurrencyCaps.background}/ai:${bp.concurrencyCaps.aiReply})`
        : 'Backpressure: NORMAL',
    ];
    return {
      generatedAtIso: new Date(snapshot.capturedAtMs).toISOString(),
      product: 'WA AGENT',
      packageName: 'wa.agent.cuya',
      excludesCredentials: true,
      snapshot,
      sanitizedNotes: notes,
    };
  }
}
