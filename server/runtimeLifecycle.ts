import crypto from 'node:crypto';
import { sanitizeLogText } from './logger.ts';

export type ServerLifecycleState = 'STARTING' | 'READY' | 'RECOVERING' | 'RESTARTING' | 'ERROR';

export type RuntimeErrorClassificationCategory =
  | 'FATAL_STARTUP'
  | 'FATAL_RUNTIME'
  | 'NON_FATAL_ASYNC';

export interface ClassifiedRuntimeError {
  fatal: boolean;
  category: RuntimeErrorClassificationCategory;
  errorName: string;
  sanitizedMessage: string;
}

export interface RuntimeLifecycleSnapshot {
  instanceId: string;
  ready: boolean;
  lifecycleState: ServerLifecycleState;
  bootStartedAtMs: number;
  readyAtMs: number | null;
  startupDurationMs: number | null;
  heartbeatAtMs: number;
  heartbeatAgeMs: number;
  restartReason: string | null;
  lastError: string | null;
  warningCount: number;
  lastWarningAtMs: number | null;
  lastWarningMessage: string | null;
  fatalCount: number;
}

export interface AndroidRuntimeHostBridge {
  notifyServerListening?: (port: number) => void;
  notifyServerError?: (msg: string) => void;
  notifyRuntimeWarning?: (msg: string) => void;
  notifyRuntimeHeartbeat?: (heartbeatAtMs: number) => void;
}

export function generateRuntimeInstanceId(prefix = 'node'): string {
  const cleanPrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '') || 'node';
  const rand = crypto.randomBytes(3).toString('hex');
  return `${cleanPrefix}-${Date.now().toString(36)}-${rand}`;
}

export function sanitizeDiagnosticMessage(raw: unknown, maxLen = 280): string {
  const rawText =
    raw instanceof Error
      ? `${raw.name ? `${raw.name}: ` : ''}${raw.message}`
      : typeof raw === 'string'
        ? raw
        : String(raw ?? 'Unknown error');

  const firstPass = sanitizeLogText(rawText)
    .replace(/\b(bearer)\s+\S+/gi, '$1 [REDACTED]')
    .replace(/(pin|password|secret|token|apikey|api_key|bearer|cookie|session|pairingcode|qrcode|qr_code)\s*[:=]\s*\S+/gi, '$1=[REDACTED]')
    .replace(/\bAIza[0-9A-Za-z_-]{16,}\b/g, '[REDACTED_KEY]')
    .replace(/\bsk-[0-9A-Za-z_-]{12,}\b/g, '[REDACTED_KEY]')
    .replace(/\b[0-9A-Za-z._-]{4,40}(?::\d+)?@(?:s\.whatsapp\.net|lid|g\.us|c\.us|newsletter)\b/gi, '[REDACTED_JID]')
    .replace(/(?<![A-Za-z0-9_#.-])(?:\+?62|08)(?:[\s-]?\d){7,13}\b/g, '[REDACTED_PHONE]')
    .replace(/(?<![A-Za-z0-9_#.-])\+\d{1,3}[\s-]?\d{2,4}(?:[\s-]?\d{2,5}){2,3}\b/g, '[REDACTED_PHONE]')
    .replace(/\b[0-9]+@[A-Za-z0-9+/=]{20,},[A-Za-z0-9+/=]{20,},[A-Za-z0-9+/=]{16,}(?:,[A-Za-z0-9+/=]+)?\b/g, '[REDACTED_QR]')
    .replace(/\s+/g, ' ')
    .trim();

  if (!firstPass) return 'Unknown error';
  return firstPass.length > maxLen ? `${firstPass.slice(0, maxLen - 3)}...` : firstPass;
}

export function classifyRuntimeError(
  err: unknown,
  context: {
    serverReady: boolean;
    source: 'uncaughtException' | 'unhandledRejection' | 'serverError';
  }
): ClassifiedRuntimeError {
  const errorName =
    err instanceof Error && err.name ? err.name : typeof err === 'object' && err !== null ? 'RuntimeError' : 'UnknownError';
  const sanitizedMessage = sanitizeDiagnosticMessage(err);
  const code = String((err as { code?: unknown } | null | undefined)?.code ?? '').toUpperCase();
  const lower = sanitizedMessage.toLowerCase();

  if (!context.serverReady) {
    return {
      fatal: true,
      category: 'FATAL_STARTUP',
      errorName,
      sanitizedMessage,
    };
  }

  if (
    code === 'ENOMEM' ||
    code === 'ERR_WORKER_OUT_OF_MEMORY' ||
    lower.includes('out of memory') ||
    lower.includes('allocation failed')
  ) {
    return {
      fatal: true,
      category: 'FATAL_RUNTIME',
      errorName,
      sanitizedMessage,
    };
  }

  if (
    context.source === 'serverError' &&
    (code === 'EADDRINUSE' || code === 'EACCES' || code === 'EADDRNOTAVAIL')
  ) {
    return {
      fatal: true,
      category: 'FATAL_RUNTIME',
      errorName,
      sanitizedMessage,
    };
  }

  // Once the HTTP server is READY, async exceptions/rejections from Baileys sockets,
  // network hiccups, DNS timeouts, Signal prekey/stream resets, or plugin timers MUST NOT
  // tear down the entire Javet NodeRuntime and lock CUYARA in a RESTARTING loop.
  return {
    fatal: false,
    category: 'NON_FATAL_ASYNC',
    errorName,
    sanitizedMessage,
  };
}

export function logSafeLifecycleEvent(
  event: string,
  payload: {
    instanceId: string;
    state: string;
    reason?: string | null;
    port?: number;
    waStatus?: string;
    extra?: Record<string, unknown>;
  }
): void {
  const safeRecord: Record<string, unknown> = {
    ts: new Date().toISOString(),
    instanceId: payload.instanceId,
    event,
    state: payload.state,
  };
  if (typeof payload.port === 'number' && payload.port > 0) {
    safeRecord.port = payload.port;
  }
  if (payload.waStatus) {
    safeRecord.waStatus = payload.waStatus;
  }
  if (payload.reason) {
    safeRecord.reason = sanitizeDiagnosticMessage(payload.reason);
  }
  if (payload.extra) {
    for (const [k, v] of Object.entries(payload.extra)) {
      safeRecord[k] = typeof v === 'string' ? sanitizeDiagnosticMessage(v, 180) : v;
    }
  }
  console.log(`[CUYARA-LIFECYCLE] ${JSON.stringify(safeRecord)}`);
}

export class RuntimeLifecycleSupervisor {
  readonly instanceId: string;
  private readonly bootStartedAtMs: number;
  private readyAtMs: number | null = null;
  private startupDurationMs: number | null = null;
  private heartbeatAtMs: number;
  private lifecycleState: ServerLifecycleState = 'STARTING';
  private serverReady = false;
  private restartReason: string | null = null;
  private lastError: string | null = null;
  private warningCount = 0;
  private lastWarningAtMs: number | null = null;
  private lastWarningMessage: string | null = null;
  private fatalCount = 0;
  private boundPort = 0;
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null;

  constructor(options?: { instanceId?: string; bootStartedAtMs?: number }) {
    this.instanceId = options?.instanceId || generateRuntimeInstanceId('cuyara');
    const now = options?.bootStartedAtMs ?? Date.now();
    this.bootStartedAtMs = now;
    this.heartbeatAtMs = now;
  }

  markReady(port: number): void {
    const now = Date.now();
    this.boundPort = port;
    if (this.readyAtMs === null) {
      this.readyAtMs = now;
      this.startupDurationMs = Math.max(0, now - this.bootStartedAtMs);
    }
    this.heartbeatAtMs = now;
    this.serverReady = true;
    this.lifecycleState = 'READY';
    this.lastError = null;
    logSafeLifecycleEvent('RUNTIME_READY', {
      instanceId: this.instanceId,
      state: this.lifecycleState,
      port,
      extra: { startupDurationMs: this.startupDurationMs },
    });
  }

  markRecovering(reason: string): void {
    this.heartbeatAtMs = Date.now();
    this.restartReason = sanitizeDiagnosticMessage(reason);
    if (this.serverReady) {
      this.lifecycleState = 'RECOVERING';
    }
    logSafeLifecycleEvent('RUNTIME_RECOVERING', {
      instanceId: this.instanceId,
      state: this.lifecycleState,
      port: this.boundPort,
      reason: this.restartReason,
    });
  }

  markRestarting(reason: string): void {
    this.serverReady = false;
    this.lifecycleState = 'RESTARTING';
    this.restartReason = sanitizeDiagnosticMessage(reason);
    logSafeLifecycleEvent('RUNTIME_RESTARTING', {
      instanceId: this.instanceId,
      state: this.lifecycleState,
      port: this.boundPort,
      reason: this.restartReason,
    });
  }

  markError(reason: string): void {
    this.fatalCount += 1;
    this.serverReady = false;
    this.lifecycleState = 'ERROR';
    this.lastError = sanitizeDiagnosticMessage(reason);
    logSafeLifecycleEvent('RUNTIME_ERROR', {
      instanceId: this.instanceId,
      state: this.lifecycleState,
      port: this.boundPort,
      reason: this.lastError,
      extra: { fatalCount: this.fatalCount },
    });
  }

  recordNonFatalWarning(source: string, err: unknown): ClassifiedRuntimeError {
    const classified = classifyRuntimeError(err, {
      serverReady: this.serverReady,
      source: source === 'unhandledRejection' ? 'unhandledRejection' : 'uncaughtException',
    });
    const now = Date.now();
    this.heartbeatAtMs = now;
    this.warningCount += 1;
    this.lastWarningAtMs = now;
    this.lastWarningMessage = `[${source}] ${classified.sanitizedMessage}`;
    logSafeLifecycleEvent('NON_FATAL_ERROR_ISOLATED', {
      instanceId: this.instanceId,
      state: this.lifecycleState,
      port: this.boundPort,
      reason: this.lastWarningMessage,
      extra: { warningCount: this.warningCount, errorName: classified.errorName },
    });
    return classified;
  }

  beatHeartbeat(nowMs = Date.now()): number {
    this.heartbeatAtMs = nowMs;
    return this.heartbeatAtMs;
  }

  startHeartbeatLoop(onBeat?: (ts: number, instanceId: string) => void, intervalMs = 5000): void {
    this.stopHeartbeatLoop();
    this.heartbeatTimer = setInterval(() => {
      const ts = this.beatHeartbeat();
      try {
        onBeat?.(ts, this.instanceId);
      } catch {
        // Non-fatal
      }
    }, Math.max(1000, intervalMs));
    this.heartbeatTimer.unref?.();
  }

  stopHeartbeatLoop(): void {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
  }

  getSnapshot(nowMs = Date.now()): RuntimeLifecycleSnapshot {
    return {
      instanceId: this.instanceId,
      ready: this.serverReady,
      lifecycleState: this.lifecycleState,
      bootStartedAtMs: this.bootStartedAtMs,
      readyAtMs: this.readyAtMs,
      startupDurationMs: this.startupDurationMs,
      heartbeatAtMs: this.heartbeatAtMs,
      heartbeatAgeMs: Math.max(0, nowMs - this.heartbeatAtMs),
      restartReason: this.restartReason,
      lastError: this.lastError,
      warningCount: this.warningCount,
      lastWarningAtMs: this.lastWarningAtMs,
      lastWarningMessage: this.lastWarningMessage,
      fatalCount: this.fatalCount,
    };
  }
}

export interface WatchdogProbeEvaluation {
  shouldRestart: boolean;
  consecutiveFailures: number;
  reason: string | null;
}

export interface CoordinatedStartStopHandlers {
  startInstance: (instanceId: string) => Promise<void>;
  stopInstance: (instanceId: string, reason: string) => Promise<void>;
}

/**
 * Single-owner runtime lifecycle & recovery coordinator:
 * - Memastikan hanya 1 runtime instance aktif pada satu waktu.
 * - Memblokir start instance baru selama proses teardown instance lama belum selesai.
 * - Menggabungkan (coalesce) beberapa permintaan restart bersamaan menjadi 1 eksekusi.
 * - Watchdog hanya memicu restart setelah kegagalan probe beruntun melampaui grace period & ambang batas.
 */
export class RuntimeRecoveryCoordinator {
  private currentInstanceId: string | null = null;
  private instanceSeq = 0;
  private isRunning = false;
  private isStopping = false;
  private inFlightStart: Promise<string> | null = null;
  private inFlightStop: Promise<void> | null = null;
  private inFlightRestart: Promise<{ instanceId: string; coalesced: boolean }> | null = null;
  private restartPendingWaiters = 0;
  private restartCount = 0;
  private lastRestartAtMs = 0;
  private instanceStartedAtMs = 0;
  private consecutiveProbeFailures = 0;
  private readonly handlers: CoordinatedStartStopHandlers;
  private readonly restartCooldownMs: number;
  private readonly startupGraceMs: number;
  private readonly failureThreshold: number;
  private readonly heartbeatStaleMs: number;

  constructor(
    handlers: CoordinatedStartStopHandlers,
    options?: {
      restartCooldownMs?: number;
      startupGraceMs?: number;
      failureThreshold?: number;
      heartbeatStaleMs?: number;
    }
  ) {
    this.handlers = handlers;
    this.restartCooldownMs = Math.max(0, options?.restartCooldownMs ?? 1500);
    this.startupGraceMs = Math.max(0, options?.startupGraceMs ?? 12_000);
    this.failureThreshold = Math.max(2, options?.failureThreshold ?? 3);
    this.heartbeatStaleMs = Math.max(3_000, options?.heartbeatStaleMs ?? 30_000);
  }

  getState() {
    return {
      currentInstanceId: this.currentInstanceId,
      isRunning: this.isRunning,
      isStopping: this.isStopping,
      restartCount: this.restartCount,
      consecutiveProbeFailures: this.consecutiveProbeFailures,
      inFlightRestart: Boolean(this.inFlightRestart),
    };
  }

  async start(): Promise<string> {
    if (this.inFlightStop) {
      await this.inFlightStop;
    }
    if (this.inFlightStart) {
      return this.inFlightStart;
    }
    if (this.isRunning && this.currentInstanceId && !this.isStopping) {
      return this.currentInstanceId;
    }

    const startTask = (async (): Promise<string> => {
      if (this.inFlightStop) {
        await this.inFlightStop;
      }
      if (this.isStopping) {
        throw new Error('Cannot start new runtime while previous runtime is stopping');
      }
      this.instanceSeq += 1;
      const nextId = generateRuntimeInstanceId(`inst${this.instanceSeq}`);
      this.currentInstanceId = nextId;
      this.instanceStartedAtMs = Date.now();
      this.consecutiveProbeFailures = 0;
      await this.handlers.startInstance(nextId);
      this.isRunning = true;
      return nextId;
    })().finally(() => {
      this.inFlightStart = null;
    });

    this.inFlightStart = startTask;
    return startTask;
  }

  async stop(reason = 'manual_stop'): Promise<void> {
    if (this.inFlightStop) {
      await this.inFlightStop;
      return;
    }
    if (this.inFlightStart) {
      await this.inFlightStart.catch(() => undefined);
    }
    const targetId = this.currentInstanceId;
    if (!targetId && !this.isRunning) {
      return;
    }

    const stopTask = (async () => {
      this.isStopping = true;
      try {
        if (targetId) {
          await this.handlers.stopInstance(targetId, reason);
        }
      } finally {
        this.isRunning = false;
        this.isStopping = false;
        this.consecutiveProbeFailures = 0;
      }
    })().finally(() => {
      this.inFlightStop = null;
    });

    this.inFlightStop = stopTask;
    return stopTask;
  }

  async requestRestart(reason: string): Promise<{ instanceId: string; coalesced: boolean }> {
    if (this.inFlightRestart) {
      this.restartPendingWaiters += 1;
      const existing = await this.inFlightRestart;
      return { instanceId: existing.instanceId, coalesced: true };
    }

    const now = Date.now();
    if (
      this.restartCooldownMs > 0 &&
      this.lastRestartAtMs > 0 &&
      now - this.lastRestartAtMs < this.restartCooldownMs &&
      this.isRunning &&
      this.currentInstanceId
    ) {
      return { instanceId: this.currentInstanceId, coalesced: true };
    }

    const task = (async (): Promise<{ instanceId: string; coalesced: boolean }> => {
      this.restartPendingWaiters = 0;
      this.restartCount += 1;
      this.lastRestartAtMs = Date.now();
      logSafeLifecycleEvent('COORDINATOR_RESTART_BEGIN', {
        instanceId: this.currentInstanceId || 'none',
        state: 'RESTARTING',
        reason,
        extra: { restartCount: this.restartCount },
      });
      await this.stop(`restart:${reason}`);
      const nextId = await this.start();
      return { instanceId: nextId, coalesced: false };
    })().finally(() => {
      this.inFlightRestart = null;
    });

    this.inFlightRestart = task;
    return task;
  }

  evaluateWatchdogProbe(params: {
    httpOk: boolean;
    heartbeatAtMs?: number | null;
    nowMs?: number;
  }): WatchdogProbeEvaluation {
    const now = params.nowMs ?? Date.now();
    if (!this.isRunning || this.isStopping || this.inFlightRestart) {
      return {
        shouldRestart: false,
        consecutiveFailures: this.consecutiveProbeFailures,
        reason: null,
      };
    }

    if (now - this.instanceStartedAtMs < this.startupGraceMs) {
      return {
        shouldRestart: false,
        consecutiveFailures: 0,
        reason: null,
      };
    }

    const heartbeatStale =
      typeof params.heartbeatAtMs === 'number' &&
      params.heartbeatAtMs > 0 &&
      now - params.heartbeatAtMs > this.heartbeatStaleMs;

    if (params.httpOk && !heartbeatStale) {
      this.consecutiveProbeFailures = 0;
      return {
        shouldRestart: false,
        consecutiveFailures: 0,
        reason: null,
      };
    }

    this.consecutiveProbeFailures += 1;
    if (this.consecutiveProbeFailures < this.failureThreshold) {
      return {
        shouldRestart: false,
        consecutiveFailures: this.consecutiveProbeFailures,
        reason: heartbeatStale ? 'heartbeat_stale_transient' : 'probe_failed_transient',
      };
    }

    const reason = heartbeatStale
      ? `heartbeat_stale_confirmed (${this.consecutiveProbeFailures}x)`
      : `health_probe_failed (${this.consecutiveProbeFailures}x)`;
    return {
      shouldRestart: true,
      consecutiveFailures: this.consecutiveProbeFailures,
      reason,
    };
  }
}
