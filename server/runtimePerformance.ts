import {
  formatAttemptId,
  generateJobId,
  generateTraceId,
  runWithJobTraceContext,
  type IncidentTraceStore,
  type JobTraceContext,
} from './incidentDiagnostics.ts';
import type { BatteryMode, ThermalState } from './types.ts';

export type RuntimeLatencyCategory =
  | 'COMMAND_LIGHT'
  | 'COMMAND_MEDIA'
  | 'COMMAND_AI'
  | 'MESSAGE_INCOMING'
  | 'AI_AUTO_REPLY'
  | 'STORY_WATCHER'
  | 'BACKGROUND_MEDIA';

export interface PowerProfile {
  story: number;
  media: number;
  background: number;
  aiReply: number;
  schedulerIntervalMs: number;
  nonEssentialPaused: boolean;
}

export function sanitizeBatteryMode(raw: unknown): BatteryMode {
  if (raw === 'BATTERY_SAVER' || raw === 'PERFORMANCE' || raw === 'BALANCED') {
    return raw;
  }
  return 'BALANCED';
}

export function resolveBatteryModeProfile(mode: BatteryMode): PowerProfile {
  if (mode === 'BATTERY_SAVER') {
    return {
      story: 1,
      media: 1,
      background: 1,
      aiReply: 2,
      schedulerIntervalMs: 45_000,
      nonEssentialPaused: false,
    };
  }
  if (mode === 'PERFORMANCE') {
    return {
      story: 3,
      media: 3,
      background: 4,
      aiReply: 4,
      schedulerIntervalMs: 10_000,
      nonEssentialPaused: false,
    };
  }
  return {
    story: 2,
    media: 2,
    background: 3,
    aiReply: 3,
    schedulerIntervalMs: 15_000,
    nonEssentialPaused: false,
  };
}

export function applyThermalCapToProfile(
  base: PowerProfile,
  thermalState: ThermalState
): PowerProfile {
  if (thermalState === 'NORMAL') {
    return { ...base };
  }
  if (thermalState === 'MODERATE') {
    return {
      story: Math.min(base.story, 1),
      media: Math.min(base.media, 1),
      background: Math.min(base.background, 2),
      aiReply: Math.min(base.aiReply, 2),
      schedulerIntervalMs: Math.max(base.schedulerIntervalMs, 30_000),
      nonEssentialPaused: false,
    };
  }
  if (thermalState === 'HIGH') {
    return {
      story: 1,
      media: 1,
      background: 1,
      aiReply: 1,
      schedulerIntervalMs: Math.max(base.schedulerIntervalMs, 45_000),
      nonEssentialPaused: true,
    };
  }
  return {
    story: 1,
    media: 1,
    background: 1,
    aiReply: 1,
    schedulerIntervalMs: Math.max(base.schedulerIntervalMs, 60_000),
    nonEssentialPaused: true,
  };
}

export interface LatencyCategoryStats {
  count: number;
  avgMs: number;
  p95Ms: number;
  maxMs: number;
  lastMs: number;
  lastQueueDelayMs: number;
  lastExecMs: number;
  lastAtMs: number | null;
}

export interface TaskQueueStats {
  name: string;
  concurrency: number;
  active: number;
  pending: number;
  priorityPending: number;
  normalPending: number;
  completed: number;
  failed: number;
  nonTimeoutFailed: number;
  dropped: number;
  timedOut: number;
  cancelled: number;
  retried: number;
  deduplicated: number;
  oldestPendingAgeMs: number;
  avgQueueDelayMs: number;
  maxQueueDelayMs: number;
  avgExecMs: number;
  p95ExecMs: number;
  lastFailureReason: string | null;
  lastFailureAtMs: number | null;
  backlogged: boolean;
}

export interface RuntimePerformanceSnapshot {
  categories: Record<RuntimeLatencyCategory, LatencyCategoryStats>;
  queues: {
    story: TaskQueueStats;
    media: TaskQueueStats;
    background: TaskQueueStats;
    aiReply: TaskQueueStats;
  };
  rateLimitedCommands: number;
  updatedAtMs: number;
}

interface LatencyBucket {
  samples: number[];
  count: number;
  sumMs: number;
  maxMs: number;
  lastMs: number;
  lastQueueDelayMs: number;
  lastExecMs: number;
  lastAtMs: number | null;
}

const ALL_CATEGORIES: RuntimeLatencyCategory[] = [
  'COMMAND_LIGHT',
  'COMMAND_MEDIA',
  'COMMAND_AI',
  'MESSAGE_INCOMING',
  'AI_AUTO_REPLY',
  'STORY_WATCHER',
  'BACKGROUND_MEDIA',
];

function createEmptyBucket(): LatencyBucket {
  return {
    samples: [],
    count: 0,
    sumMs: 0,
    maxMs: 0,
    lastMs: 0,
    lastQueueDelayMs: 0,
    lastExecMs: 0,
    lastAtMs: null,
  };
}

function roundMs(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  return Math.round(value * 10) / 10;
}

export class RuntimeLatencyTracker {
  private readonly maxSamples: number;
  private readonly buckets = new Map<RuntimeLatencyCategory, LatencyBucket>();

  constructor(maxSamples = 120) {
    this.maxSamples = Math.max(10, Math.floor(maxSamples));
    for (const cat of ALL_CATEGORIES) {
      this.buckets.set(cat, createEmptyBucket());
    }
  }

  record(
    category: RuntimeLatencyCategory,
    sample: { totalMs: number; queueDelayMs?: number; execMs?: number; atMs?: number }
  ): void {
    const bucket = this.buckets.get(category) ?? createEmptyBucket();
    const total = Math.max(0, Number.isFinite(sample.totalMs) ? sample.totalMs : 0);
    const queueDelay = Math.max(0, Number.isFinite(sample.queueDelayMs ?? 0) ? (sample.queueDelayMs ?? 0) : 0);
    const exec = Math.max(
      0,
      Number.isFinite(sample.execMs ?? total - queueDelay)
        ? (sample.execMs ?? Math.max(0, total - queueDelay))
        : 0
    );

    bucket.count += 1;
    bucket.sumMs += total;
    if (total > bucket.maxMs) bucket.maxMs = total;
    bucket.lastMs = total;
    bucket.lastQueueDelayMs = queueDelay;
    bucket.lastExecMs = exec;
    bucket.lastAtMs = sample.atMs ?? Date.now();
    bucket.samples.push(total);
    if (bucket.samples.length > this.maxSamples) {
      bucket.samples.shift();
    }
    this.buckets.set(category, bucket);
  }

  getCategoryStats(category: RuntimeLatencyCategory): LatencyCategoryStats {
    const b = this.buckets.get(category) ?? createEmptyBucket();
    let p95 = 0;
    if (b.samples.length > 0) {
      const sorted = [...b.samples].sort((a, bVal) => a - bVal);
      const idx = Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95));
      p95 = sorted[idx] ?? 0;
    }
    return {
      count: b.count,
      avgMs: b.count > 0 ? roundMs(b.sumMs / b.count) : 0,
      p95Ms: roundMs(p95),
      maxMs: roundMs(b.maxMs),
      lastMs: roundMs(b.lastMs),
      lastQueueDelayMs: roundMs(b.lastQueueDelayMs),
      lastExecMs: roundMs(b.lastExecMs),
      lastAtMs: b.lastAtMs,
    };
  }

  getAllStats(): Record<RuntimeLatencyCategory, LatencyCategoryStats> {
    const out = {} as Record<RuntimeLatencyCategory, LatencyCategoryStats>;
    for (const cat of ALL_CATEGORIES) {
      out[cat] = this.getCategoryStats(cat);
    }
    return out;
  }
}

export interface BoundedQueueTaskMeta {
  enqueuedAtMs: number;
  startedAtMs: number;
  queueDelayMs: number;
  signal: AbortSignal;
  attempt: number;
  traceId?: string;
  jobId?: string;
  attemptId: string;
}

export interface BoundedEnqueueOptions {
  priority?: boolean;
  dropWhenFull?: boolean;
  isNonEssential?: boolean;
  timeoutMs?: number;
  signal?: AbortSignal;
  jobKey?: string;
  maxRetries?: number;
  retryDelayMs?: number;
  maxJitterMs?: number;
  shouldRetry?: (err: unknown) => boolean;
  traceStore?: IncidentTraceStore;
  traceId?: string;
  jobId?: string;
  botId?: string;
  botLabel?: string;
  jobType?: string;
  stage?: string;
  failureSource?: string;
  receivedAtMs?: number;
}

interface QueuedEntry {
  enqueuedAtMs: number;
  jobKey?: string;
  run: () => void;
  onDrop: () => void;
  onCancel: (reason: string) => void;
}

function abortableSleep(waitMs: number, signal?: AbortSignal): Promise<void> {
  if (waitMs <= 0 || signal?.aborted) {
    return Promise.resolve();
  }
  return new Promise<void>((resolve) => {
    let settled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const finish = () => {
      if (settled) return;
      settled = true;
      if (timer) {
        clearTimeout(timer);
        timer = null;
      }
      signal?.removeEventListener('abort', onAbort);
      resolve();
    };
    const onAbort = () => finish();
    signal?.addEventListener('abort', onAbort, { once: true });
    timer = setTimeout(finish, waitMs);
  });
}

export class BoundedTaskQueue {
  private readonly name: string;
  private concurrency: number;
  private readonly maxQueueSize: number;
  private readonly yieldBeforeStart: boolean;
  private readonly defaultTimeoutMs: number;
  private readonly maxConsecutivePriority: number;
  private readonly backlogThreshold: number;
  private nonEssentialPaused = false;
  private activeCount = 0;
  private consecutivePriorityRuns = 0;
  private readonly priorityQueue: QueuedEntry[] = [];
  private readonly normalQueue: QueuedEntry[] = [];
  private readonly inflightJobPromises = new Map<string, Promise<unknown>>();
  private readonly activeControllers = new Set<AbortController>();
  private readonly drainWaiters = new Set<() => void>();
  private completed = 0;
  private failed = 0;
  private dropped = 0;
  private timedOut = 0;
  private cancelled = 0;
  private retried = 0;
  private deduplicated = 0;
  private deferred = 0;
  private totalQueueDelayMs = 0;
  private queueDelayCount = 0;
  private maxQueueDelayMs = 0;
  private totalExecMs = 0;
  private execCount = 0;
  private readonly execSamples: number[] = [];
  private lastFailureReason: string | null = null;
  private lastFailureAtMs: number | null = null;

  constructor(options: {
    name: string;
    concurrency: number;
    maxQueueSize?: number;
    yieldBeforeStart?: boolean;
    defaultTimeoutMs?: number;
    maxConsecutivePriority?: number;
    backlogThreshold?: number;
  }) {
    this.name = options.name;
    this.concurrency = Math.max(1, Math.floor(options.concurrency));
    this.maxQueueSize = Math.max(4, Math.floor(options.maxQueueSize ?? 100));
    this.yieldBeforeStart = options.yieldBeforeStart !== false;
    this.defaultTimeoutMs =
      typeof options.defaultTimeoutMs === 'number' && Number.isFinite(options.defaultTimeoutMs) && options.defaultTimeoutMs > 0
        ? Math.floor(options.defaultTimeoutMs)
        : 0;
    this.maxConsecutivePriority =
      typeof options.maxConsecutivePriority === 'number' && Number.isFinite(options.maxConsecutivePriority) && options.maxConsecutivePriority >= 1
        ? Math.floor(options.maxConsecutivePriority)
        : 4;
    this.backlogThreshold =
      typeof options.backlogThreshold === 'number' && options.backlogThreshold >= 1
        ? Math.floor(options.backlogThreshold)
        : Math.max(4, this.concurrency * 3);
  }

  setConcurrency(nextConcurrency: number): void {
    const safe = Math.max(1, Math.floor(Number(nextConcurrency) || 1));
    if (safe === this.concurrency) return;
    this.concurrency = safe;
    this.pump();
  }

  getConcurrency(): number {
    return this.concurrency;
  }

  setNonEssentialPaused(paused: boolean): void {
    this.nonEssentialPaused = Boolean(paused);
  }

  isNonEssentialPaused(): boolean {
    return this.nonEssentialPaused;
  }

  getDeferredCount(): number {
    return this.deferred;
  }

  hasInFlightJob(jobKey: string | undefined | null): boolean {
    const clean = jobKey ? String(jobKey).trim() : '';
    if (!clean) return false;
    return this.inflightJobPromises.has(clean);
  }

  private notifyDrainIfIdle(): void {
    if (this.activeCount === 0 && this.priorityQueue.length === 0 && this.normalQueue.length === 0) {
      if (this.drainWaiters.size > 0) {
        const waiters = Array.from(this.drainWaiters);
        this.drainWaiters.clear();
        for (const resolve of waiters) {
          resolve();
        }
      }
    }
  }

  private dequeueNext(): QueuedEntry | undefined {
    const hasPrio = this.priorityQueue.length > 0;
    const hasNorm = this.normalQueue.length > 0;
    if (hasPrio && hasNorm) {
      if (this.consecutivePriorityRuns >= this.maxConsecutivePriority) {
        this.consecutivePriorityRuns = 0;
        return this.normalQueue.shift();
      }
      this.consecutivePriorityRuns += 1;
      return this.priorityQueue.shift();
    }
    if (hasPrio) {
      this.consecutivePriorityRuns += 1;
      return this.priorityQueue.shift();
    }
    if (hasNorm) {
      this.consecutivePriorityRuns = 0;
      return this.normalQueue.shift();
    }
    return undefined;
  }

  private pump(): void {
    while (this.activeCount < this.concurrency) {
      const next = this.dequeueNext();
      if (!next) break;
      next.run();
    }
    this.notifyDrainIfIdle();
  }

  private recordExecSample(execMs: number): void {
    const safe = Math.max(0, Number.isFinite(execMs) ? execMs : 0);
    this.totalExecMs += safe;
    this.execCount += 1;
    this.execSamples.push(safe);
    if (this.execSamples.length > 64) {
      this.execSamples.shift();
    }
  }

  enqueue<T>(
    task: (meta: BoundedQueueTaskMeta) => Promise<T>,
    options?: BoundedEnqueueOptions
  ): Promise<T | null> {
    const isPriority = Boolean(options?.priority);
    const traceStore = options?.traceStore;
    const traceBotId = options?.botId?.trim() || 'default';
    const traceBotLabel = options?.botLabel?.trim() || traceBotId;
    const traceJobType = options?.jobType?.trim() || this.name.toUpperCase();
    const traceStage = options?.stage?.trim() || 'EXECUTION';
    const cleanJobKey = options?.jobKey ? String(options.jobKey).trim() : '';

    if (options?.signal?.aborted) {
      this.cancelled += 1;
      if (traceStore && options.traceId) {
        traceStore.cancelTrace(options.traceId, `Tugas antrean ${this.name} dibatalkan sebelum masuk antrean.`, {
          stage: 'QUEUE_ENQUEUE',
          subsystem: traceJobType,
          failureSource: options?.failureSource || this.name,
        });
      }
      return Promise.resolve(null);
    }
    if (this.nonEssentialPaused && options?.isNonEssential && !isPriority) {
      this.deferred += 1;
      if (traceStore && options.traceId) {
        traceStore.cancelTrace(options.traceId, `Tugas non-esensial ${this.name} ditunda oleh backpressure.`, {
          stage: 'BACKPRESSURE',
          subsystem: traceJobType,
          failureSource: 'backpressure',
        });
      }
      return Promise.resolve(null);
    }

    if (cleanJobKey) {
      const existingPromise = this.inflightJobPromises.get(cleanJobKey);
      if (existingPromise) {
        this.deduplicated += 1;
        return existingPromise as Promise<T | null>;
      }
    }

    const totalPending = this.priorityQueue.length + this.normalQueue.length;
    if (totalPending >= this.maxQueueSize) {
      if (isPriority && this.normalQueue.length > 0) {
        const evicted = this.normalQueue.shift();
        this.dropped += 1;
        if (evicted?.jobKey) {
          this.inflightJobPromises.delete(evicted.jobKey);
        }
        evicted?.onDrop();
      } else {
        this.dropped += 1;
        const fullErr = new Error(
          `Antrean ${this.name} sedang penuh (${this.maxQueueSize} tugas menunggu). Coba lagi sebentar.`
        );
        if (traceStore && options?.traceId) {
          traceStore.failTrace(options.traceId, fullErr, {
            stage: 'QUEUE_ENQUEUE',
            subsystem: traceJobType,
            failureSource: this.name,
            queueFull: true,
          });
        }
        if (options?.dropWhenFull !== false) {
          return Promise.resolve(null);
        }
        return Promise.reject(fullErr);
      }
    }

    const enqueuedAtMs = Date.now();
    const traceId = options?.traceId?.trim() || (traceStore ? generateTraceId('trc') : undefined);
    const jobId = options?.jobId?.trim() || (traceId ? generateJobId('job') : undefined);
    if (traceStore && traceId) {
      traceStore.createTrace({
        traceId,
        jobId,
        jobKey: cleanJobKey || null,
        botId: traceBotId,
        botLabel: traceBotLabel,
        jobType: traceJobType,
        queueName: this.name,
        stage: 'QUEUED',
        receivedAtMs: options?.receivedAtMs ?? enqueuedAtMs,
        message: `${traceJobType} diterima (${this.name}).`,
      });
      traceStore.appendEvent(traceId, {
        eventType: 'QUEUED',
        stage: 'QUEUED',
        queueName: this.name,
        message: `Masuk antrean ${this.name} (priority=${String(isPriority)}, pending=${totalPending}).`,
        timestampMs: enqueuedAtMs,
      });
    }

    const effectiveTimeoutMs =
      typeof options?.timeoutMs === 'number' && Number.isFinite(options.timeoutMs) && options.timeoutMs > 0
        ? Math.floor(options.timeoutMs)
        : this.defaultTimeoutMs;
    const maxRetries = Math.min(3, Math.max(0, Math.floor(options?.maxRetries ?? 0)));
    const retryDelayMs = Math.max(20, Math.floor(options?.retryDelayMs ?? 120));
    const maxJitterMs = Math.min(250, Math.max(0, Math.floor(options?.maxJitterMs ?? 40)));

    let cleaned = false;
    const cleanupKey = () => {
      if (cleaned) return;
      cleaned = true;
      if (cleanJobKey) {
        this.inflightJobPromises.delete(cleanJobKey);
      }
    };

    const taskPromise = new Promise<T | null>((resolve, reject) => {
      let removedFromQueue = false;

      const execute = () => {
        removedFromQueue = true;
        const startedAtMs = Date.now();
        const queueDelayMs = Math.max(0, startedAtMs - enqueuedAtMs);
        this.totalQueueDelayMs += queueDelayMs;
        this.queueDelayCount += 1;
        if (queueDelayMs > this.maxQueueDelayMs) {
          this.maxQueueDelayMs = queueDelayMs;
        }

        const effectiveJobId = jobId || `${this.name}_job`;
        let currentAttemptNum = 1;
        let currentAttemptId = formatAttemptId(effectiveJobId, 1);
        const traceCtx: JobTraceContext | null = traceId
          ? {
              traceId,
              jobId: effectiveJobId,
              attemptId: currentAttemptId,
              attempt: 1,
              jobKey: cleanJobKey || null,
              botId: traceBotId,
              botLabel: traceBotLabel,
              jobType: traceJobType,
              stage: traceStage,
              traceStore,
            }
          : null;

        if (traceStore && traceId) {
          traceStore.appendEvent(traceId, {
            eventType: 'STARTED',
            stage: traceStage,
            attempt: 1,
            attemptId: currentAttemptId,
            durationMs: queueDelayMs,
            queueName: this.name,
            message: `Mulai dieksekusi di ${this.name} (queueWait=${queueDelayMs}ms).`,
            timestampMs: startedAtMs,
          });
        }

        const controller = new AbortController();
        this.activeControllers.add(controller);
        let settled = false;
        let timeoutHandle: ReturnType<typeof setTimeout> | null = null;

        const onExternalAbort = () => {
          if (settled) return;
          const reason =
            options?.signal?.reason instanceof Error
              ? options.signal.reason
              : new Error(`Tugas antrean ${this.name} dibatalkan (AbortSignal).`);
          if (!controller.signal.aborted) {
            controller.abort(reason);
          }
          finish('CANCEL', reason);
        };

        if (options?.signal) {
          if (options.signal.aborted) {
            onExternalAbort();
            return;
          }
          options.signal.addEventListener('abort', onExternalAbort, { once: true });
        }

        const onControllerAbort = () => {
          if (settled) return;
          const abortReason = controller.signal.reason;
          const isTimeout =
            abortReason instanceof Error && abortReason.name === 'TimeoutError';
          const err =
            abortReason instanceof Error
              ? abortReason
              : new Error(typeof abortReason === 'string' && abortReason ? abortReason : `Tugas ${this.name} dibatalkan.`);
          finish(isTimeout ? 'TIMEOUT' : 'CANCEL', err);
        };
        controller.signal.addEventListener('abort', onControllerAbort, { once: true });

        if (effectiveTimeoutMs > 0) {
          timeoutHandle = setTimeout(() => {
            if (settled) return;
            const timeoutErr = new Error(
              `Tugas antrean ${this.name} melewati batas waktu ${effectiveTimeoutMs}ms.`
            );
            timeoutErr.name = 'TimeoutError';
            if (!controller.signal.aborted) {
              controller.abort(timeoutErr);
            }
            finish('TIMEOUT', timeoutErr);
          }, effectiveTimeoutMs);
        }

        const finish = (
          outcome: 'OK' | 'FAIL' | 'TIMEOUT' | 'CANCEL',
          payload: T | unknown
        ) => {
          if (settled) return;
          settled = true;
          if (timeoutHandle) {
            clearTimeout(timeoutHandle);
            timeoutHandle = null;
          }
          options?.signal?.removeEventListener('abort', onExternalAbort);
          controller.signal.removeEventListener('abort', onControllerAbort);
          this.activeControllers.delete(controller);
          const finishedAtMs = Date.now();
          this.recordExecSample(finishedAtMs - startedAtMs);
          cleanupKey();
          this.activeCount = Math.max(0, this.activeCount - 1);

          if (outcome === 'OK') {
            this.completed += 1;
            if (traceStore && traceId) {
              traceStore.completeTrace(traceId, {
                stage: traceCtx?.stage || traceStage,
                attempt: currentAttemptNum,
                attemptId: currentAttemptId,
                finishedAtMs,
              });
            }
            this.pump();
            resolve(payload as T);
            return;
          }

          const msg =
            payload instanceof Error ? payload.message : String(payload ?? 'Queue task error');
          this.lastFailureReason = msg.slice(0, 180);
          this.lastFailureAtMs = finishedAtMs;
          if (outcome === 'TIMEOUT') {
            this.timedOut += 1;
            this.failed += 1;
          } else if (outcome === 'CANCEL') {
            this.cancelled += 1;
          } else {
            this.failed += 1;
          }
          if (traceStore && traceId) {
            if (outcome === 'CANCEL') {
              traceStore.cancelTrace(traceId, msg, {
                stage: traceCtx?.stage || traceStage,
                subsystem: traceJobType,
                failureSource: options?.failureSource || this.name,
                attempt: currentAttemptNum,
                attemptId: currentAttemptId,
                finishedAtMs,
              });
            } else {
              traceStore.failTrace(traceId, payload, {
                stage: traceCtx?.stage || traceStage,
                subsystem: traceJobType,
                failureSource: options?.failureSource || this.name,
                attempt: currentAttemptNum,
                attemptId: currentAttemptId,
                finishedAtMs,
              });
            }
          }
          this.pump();
          if (outcome === 'CANCEL') {
            reject(
              payload instanceof Error ? payload : new Error(msg || `Tugas ${this.name} dibatalkan.`)
            );
          } else {
            reject(payload instanceof Error ? payload : new Error(msg));
          }
        };

        const runAttempt = async (attempt: number): Promise<void> => {
          while (true) {
            if (settled || controller.signal.aborted) return;
            const attemptStartMs = Date.now();
            currentAttemptNum = attempt + 1;
            currentAttemptId = formatAttemptId(effectiveJobId, currentAttemptNum);
            if (traceCtx) {
              traceCtx.attempt = currentAttemptNum;
              traceCtx.attemptId = currentAttemptId;
            }
            const meta: BoundedQueueTaskMeta = {
              enqueuedAtMs,
              startedAtMs,
              queueDelayMs,
              signal: controller.signal,
              attempt,
              ...(traceId ? { traceId, jobId: effectiveJobId } : {}),
              attemptId: currentAttemptId,
            };
            try {
              const val = traceCtx
                ? await runWithJobTraceContext(traceCtx, () => task(meta))
                : await task(meta);
              finish('OK', val);
              return;
            } catch (err) {
              if (settled || controller.signal.aborted) return;
              const canRetry =
                attempt < maxRetries &&
                (options?.shouldRetry ? options.shouldRetry(err) : true);
              if (!canRetry) {
                finish('FAIL', err);
                return;
              }
              this.retried += 1;
              const baseWaitMs = Math.min(2000, retryDelayMs * Math.pow(2, attempt));
              const jitterMs = maxJitterMs > 0 ? Math.floor(Math.random() * maxJitterMs) : 0;
              const waitMs = Math.min(2200, baseWaitMs + jitterMs);
              if (traceStore && traceId) {
                traceStore.recordRetryAttempt(traceId, {
                  attempt: currentAttemptNum,
                  attemptId: currentAttemptId,
                  startedAtMs: attemptStartMs,
                  failedAtMs: Date.now(),
                  delayMs: waitMs,
                  stage: traceCtx?.stage || traceStage,
                  failureSource: options?.failureSource || this.name,
                  error: err,
                });
              }
              await abortableSleep(waitMs, controller.signal);
              attempt += 1;
            }
          }
        };

        void runAttempt(0);
      };

      const startRunner = () => {
        if (options?.signal?.aborted) {
          cleanupKey();
          this.cancelled += 1;
          if (traceStore && traceId) {
            traceStore.cancelTrace(traceId, `Tugas antrean ${this.name} dibatalkan (AbortSignal).`, {
              stage: 'QUEUE_WAIT',
              subsystem: traceJobType,
              failureSource: options?.failureSource || this.name,
            });
          }
          resolve(null);
          return;
        }
        this.activeCount += 1;
        if (this.yieldBeforeStart) {
          setImmediate(() => {
            if (removedFromQueue) return;
            execute();
          });
        } else {
          execute();
        }
      };

      const entry: QueuedEntry = {
        enqueuedAtMs,
        jobKey: cleanJobKey || undefined,
        run: startRunner,
        onDrop: () => {
          removedFromQueue = true;
          cleanupKey();
          if (traceStore && traceId) {
            traceStore.cancelTrace(traceId, `Tugas antrean ${this.name} digeser oleh tugas prioritas karena penuh.`, {
              stage: 'QUEUE_WAIT',
              subsystem: traceJobType,
              failureSource: this.name,
            });
          }
          resolve(null);
        },
        onCancel: (reason: string) => {
          if (removedFromQueue) return;
          removedFromQueue = true;
          this.cancelled += 1;
          cleanupKey();
          if (traceStore && traceId) {
            traceStore.cancelTrace(traceId, reason || `Tugas ${this.name} dibatalkan.`, {
              stage: 'QUEUE_WAIT',
              subsystem: traceJobType,
              failureSource: options?.failureSource || this.name,
            });
          }
          const err = new Error(reason || `Tugas ${this.name} dibatalkan.`);
          err.name = 'AbortError';
          reject(err);
        },
      };

      if (this.activeCount < this.concurrency) {
        startRunner();
      } else if (isPriority) {
        this.priorityQueue.push(entry);
      } else {
        this.normalQueue.push(entry);
      }
    });

    if (cleanJobKey && !cleaned) {
      this.inflightJobPromises.set(cleanJobKey, taskPromise);
    }
    return taskPromise;
  }

  cancelPending(reason = 'Pending queue cleared'): number {
    let cleared = 0;
    while (this.priorityQueue.length > 0) {
      const item = this.priorityQueue.shift();
      if (item) {
        cleared += 1;
        item.onCancel(reason);
      }
    }
    while (this.normalQueue.length > 0) {
      const item = this.normalQueue.shift();
      if (item) {
        cleared += 1;
        item.onCancel(reason);
      }
    }
    this.lastFailureReason = reason ? String(reason).slice(0, 180) : this.lastFailureReason;
    this.notifyDrainIfIdle();
    return cleared;
  }

  cancelAll(reason = 'Queue cancelled'): { cancelledPending: number; abortedActive: number } {
    const cancelledPending = this.cancelPending(reason);
    const err = new Error(reason);
    err.name = 'AbortError';
    let abortedActive = 0;
    for (const ctrl of Array.from(this.activeControllers)) {
      if (!ctrl.signal.aborted) {
        abortedActive += 1;
        ctrl.abort(err);
      }
    }
    this.notifyDrainIfIdle();
    return { cancelledPending, abortedActive };
  }

  async drain(
    timeoutMs = 3000,
    options?: { cancelRemainingOnTimeout?: boolean; cancelReason?: string }
  ): Promise<void> {
    if (this.activeCount === 0 && this.priorityQueue.length === 0 && this.normalQueue.length === 0) {
      return;
    }
    await new Promise<void>((resolve) => {
      let timer: ReturnType<typeof setTimeout> | null = null;
      const done = () => {
        if (timer) {
          clearTimeout(timer);
          timer = null;
        }
        this.drainWaiters.delete(done);
        resolve();
      };
      this.drainWaiters.add(done);
      timer = setTimeout(() => {
        this.drainWaiters.delete(done);
        if (options?.cancelRemainingOnTimeout) {
          this.cancelAll(options.cancelReason || `Drain timeout after ${timeoutMs}ms`);
        }
        resolve();
      }, Math.max(10, timeoutMs));
      if (typeof (timer as { unref?: () => void }).unref === 'function') {
        (timer as { unref: () => void }).unref();
      }
      // Double-check in case queue became idle synchronously before listener registration
      this.notifyDrainIfIdle();
    });
  }

  getStats(): TaskQueueStats {
    const now = Date.now();
    const oldestPrio = this.priorityQueue[0]?.enqueuedAtMs;
    const oldestNorm = this.normalQueue[0]?.enqueuedAtMs;
    let oldestPendingAgeMs = 0;
    if (oldestPrio !== undefined && oldestNorm !== undefined) {
      oldestPendingAgeMs = Math.max(0, now - Math.min(oldestPrio, oldestNorm));
    } else if (oldestPrio !== undefined) {
      oldestPendingAgeMs = Math.max(0, now - oldestPrio);
    } else if (oldestNorm !== undefined) {
      oldestPendingAgeMs = Math.max(0, now - oldestNorm);
    }

    let p95ExecMs = 0;
    if (this.execSamples.length > 0) {
      const sorted = [...this.execSamples].sort((a, b) => a - b);
      p95ExecMs = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))] ?? 0;
    }

    const pending = this.priorityQueue.length + this.normalQueue.length;
    const backlogged = pending >= this.backlogThreshold || oldestPendingAgeMs >= 5000;

    return {
      name: this.name,
      concurrency: this.concurrency,
      active: this.activeCount,
      pending,
      priorityPending: this.priorityQueue.length,
      normalPending: this.normalQueue.length,
      completed: this.completed,
      failed: this.failed,
      nonTimeoutFailed: Math.max(0, this.failed - this.timedOut),
      dropped: this.dropped,
      timedOut: this.timedOut,
      cancelled: this.cancelled,
      retried: this.retried,
      deduplicated: this.deduplicated,
      oldestPendingAgeMs,
      avgQueueDelayMs:
        this.queueDelayCount > 0 ? roundMs(this.totalQueueDelayMs / this.queueDelayCount) : 0,
      maxQueueDelayMs: roundMs(this.maxQueueDelayMs),
      avgExecMs: this.execCount > 0 ? roundMs(this.totalExecMs / this.execCount) : 0,
      p95ExecMs: roundMs(p95ExecMs),
      lastFailureReason: this.lastFailureReason,
      lastFailureAtMs: this.lastFailureAtMs,
      backlogged,
    };
  }
}

export type PublicCommandTier = 'LIGHT' | 'MEDIA' | 'AI';

const TIER_LIMITS: Record<PublicCommandTier, { maxHits: number; windowMs: number }> = {
  LIGHT: { maxHits: 8, windowMs: 10_000 },
  MEDIA: { maxHits: 3, windowMs: 20_000 },
  AI: { maxHits: 4, windowMs: 30_000 },
};

/**
 * Lightweight sliding-window anti-spam guard for NON-OWNER callers in PUBLIC mode.
 * Owner & SELF mode bypass this completely so owner commands remain instantaneous.
 */
export class PublicCommandRateLimiter {
  private readonly hitsByKey = new Map<string, number[]>();
  private blockedCount = 0;
  private readonly maxKeys = 1000;

  check(
    senderKey: string,
    tier: PublicCommandTier,
    nowMs: number = Date.now()
  ): { allowed: boolean; retryAfterSec: number } {
    const cleanSender = String(senderKey || '').trim() || 'unknown';
    const limit = TIER_LIMITS[tier];
    const mapKey = `${tier}:${cleanSender}`;
    const prev = this.hitsByKey.get(mapKey) ?? [];
    const active = prev.filter((ts) => nowMs - ts < limit.windowMs);

    if (active.length >= limit.maxHits) {
      this.hitsByKey.set(mapKey, active);
      this.blockedCount += 1;
      const oldest = active[0] ?? nowMs;
      const retryAfterSec = Math.max(1, Math.ceil((limit.windowMs - (nowMs - oldest)) / 1000));
      return { allowed: false, retryAfterSec };
    }

    active.push(nowMs);
    this.hitsByKey.set(mapKey, active);

    if (this.hitsByKey.size > this.maxKeys) {
      for (const [k, list] of this.hitsByKey.entries()) {
        if (list.length === 0 || nowMs - list[list.length - 1] > 60_000) {
          this.hitsByKey.delete(k);
        }
      }
      while (this.hitsByKey.size > this.maxKeys) {
        const first = this.hitsByKey.keys().next().value;
        if (first) this.hitsByKey.delete(first);
        else break;
      }
    }

    return { allowed: true, retryAfterSec: 0 };
  }

  getBlockedCount(): number {
    return this.blockedCount;
  }
}
