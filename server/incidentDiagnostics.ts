import { AsyncLocalStorage } from 'node:async_hooks';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { resolveSafeSubpath } from './configManager.ts';
import { sanitizeDiagnosticMessage } from './runtimeLifecycle.ts';
import type { CoreTelemetryBus } from './telemetryEventBus.ts';
import type {
  ClassifiedErrorInfo,
  CoreErrorCategory,
  CoreErrorDisposition,
  IncidentOverviewSnapshot,
  JobTimelineEventType,
  JobTraceFinalStatus,
  JobTraceQuerySnapshot,
  JobTraceRecord,
  JobTraceRetryAttempt,
  JobTraceTimelineEvent,
} from './types.ts';

export interface JobTraceContext {
  traceId: string;
  jobId: string;
  attemptId?: string;
  attempt?: number;
  jobKey?: string | null;
  botId: string;
  botLabel?: string;
  jobType: string;
  stage?: string;
  traceStore?: IncidentTraceStore;
}

const jobTraceAls = new AsyncLocalStorage<JobTraceContext>();

export function getActiveJobTraceContext(): JobTraceContext | undefined {
  return jobTraceAls.getStore();
}

export function runWithJobTraceContext<T>(ctx: JobTraceContext, fn: () => T): T {
  return jobTraceAls.run(ctx, fn);
}

export function generateTraceId(prefix = 'trc'): string {
  return `${prefix}_${Date.now().toString(36)}_${crypto.randomBytes(4).toString('hex')}`;
}

export function generateJobId(prefix = 'job'): string {
  return `${prefix}_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`;
}

export function formatAttemptId(jobId: string, attempt: number): string {
  const safeAttempt = Math.max(1, Math.floor(attempt));
  return `${jobId}#try-${safeAttempt}`;
}

export interface ErrorClassificationContext {
  stage?: string;
  subsystem?: string;
  failureSource?: string;
  botDisconnected?: boolean;
  intentionalCancel?: boolean;
  queueFull?: boolean;
  errorCodeHint?: string | null;
}

function extractErrorDetails(err: unknown): {
  name: string;
  code: string | null;
  statusCode: number | null;
  message: string;
} {
  if (err && typeof err === 'object') {
    const rec = err as {
      name?: unknown;
      code?: unknown;
      status?: unknown;
      statusCode?: unknown;
      message?: unknown;
      output?: { statusCode?: unknown };
      cause?: unknown;
    };
    const name = typeof rec.name === 'string' && rec.name.trim() ? rec.name.trim() : 'Error';
    const rawCode =
      typeof rec.code === 'string' || typeof rec.code === 'number'
        ? String(rec.code).trim()
        : 'causeCode' in rec && typeof (rec as { causeCode?: unknown }).causeCode === 'string'
          ? String((rec as { causeCode?: unknown }).causeCode).trim()
          : rec.cause && typeof rec.cause === 'object' && 'code' in rec.cause
            ? String((rec.cause as { code?: unknown }).code ?? '').trim()
            : '';
    const rawStatus =
      typeof rec.output?.statusCode === 'number'
        ? rec.output.statusCode
        : typeof rec.statusCode === 'number'
          ? rec.statusCode
          : typeof rec.status === 'number'
            ? rec.status
            : null;
    const message =
      typeof rec.message === 'string' && rec.message.trim()
        ? rec.message
        : sanitizeDiagnosticMessage(err, 360);
    return {
      name,
      code: rawCode || null,
      statusCode: rawStatus,
      message: sanitizeDiagnosticMessage(message, 360),
    };
  }
  return {
    name: typeof err === 'string' ? 'StringError' : 'UnknownError',
    code: null,
    statusCode: null,
    message: sanitizeDiagnosticMessage(err, 360),
  };
}

/**
 * Evidence-first error intelligence classifier.
 * Inspects structured error attributes (`name`, `code`, HTTP/Boom status, execution `stage`, `subsystem`)
 * before checking error message patterns, and avoids guessing when evidence is insufficient.
 */
export function classifyCoreError(
  err: unknown,
  ctx?: ErrorClassificationContext
): ClassifiedErrorInfo {
  const details = extractErrorDetails(err);
  const stage = String(ctx?.stage || 'EXECUTION').trim() || 'EXECUTION';
  const failureSource = String(ctx?.failureSource || ctx?.subsystem || 'RUNTIME').trim() || 'RUNTIME';
  const msgLower = details.message.toLowerCase();
  const codeUpper = String(details.code || ctx?.errorCodeHint || '').toUpperCase();
  const subsystemUpper = String(ctx?.subsystem || '').toUpperCase();
  const stageUpper = stage.toUpperCase();
  const evidence: string[] = [];

  if (details.name && details.name !== 'Error') evidence.push(`name=${details.name}`);
  if (codeUpper) evidence.push(`code=${codeUpper}`);
  if (details.statusCode !== null) evidence.push(`status=${details.statusCode}`);
  if (stage) evidence.push(`stage=${stage}`);

  const build = (
    category: CoreErrorCategory,
    disposition: CoreErrorDisposition,
    extraEvidence?: string
  ): ClassifiedErrorInfo => {
    if (extraEvidence) evidence.push(extraEvidence);
    return {
      category,
      disposition,
      retryable: disposition === 'TRANSIENT_RETRYABLE',
      permanent: disposition === 'PERMANENT',
      intentionalCancel: disposition === 'INTENTIONAL_CANCEL',
      ownerActionRequired: disposition === 'OWNER_ACTION_REQUIRED',
      stage,
      failureSource,
      originalErrorName: details.name,
      errorCode: codeUpper || (details.statusCode !== null ? String(details.statusCode) : null),
      sanitizedMessage: details.message || 'Unknown runtime error',
      evidence,
    };
  };

  // 1. Intentional cancellation / AbortSignal
  if (
    ctx?.intentionalCancel ||
    details.name === 'AbortError' ||
    codeUpper === 'ABORT_ERR' ||
    codeUpper === 'ERR_CANCELED' ||
    msgLower.includes('abortsignal') ||
    msgLower.includes('cancelled by runtime') ||
    msgLower.includes('dibatalkan') ||
    msgLower.includes('runtime shutting down')
  ) {
    return build('ABORTED', 'INTENTIONAL_CANCEL', 'signal_or_abort_matched');
  }

  // 2. Timeouts (structured TimeoutError / ETIMEDOUT / explicit timeout)
  if (
    details.name === 'TimeoutError' ||
    codeUpper === 'ETIMEDOUT' ||
    codeUpper === 'UND_ERR_HEADERS_TIMEOUT' ||
    codeUpper === 'UND_ERR_BODY_TIMEOUT' ||
    msgLower.includes('plugin_timeout:') ||
    msgLower.includes('melewati batas waktu') ||
    msgLower.includes('timed out') ||
    msgLower.includes('timeout')
  ) {
    return build('TIMEOUT', 'TRANSIENT_RETRYABLE', 'timeout_signal_matched');
  }

  // 3. Temp Workspace & Storage Errors
  if (
    details.name === 'TempDirectoryError' ||
    stageUpper.includes('TEMP_WORKSPACE') ||
    subsystemUpper === 'TEMP_STORAGE' ||
    codeUpper === 'ENOSPC' ||
    codeUpper === 'EROFS' ||
    codeUpper.startsWith('ERR_TEMP_') ||
    ((codeUpper === 'EACCES' || codeUpper === 'EPERM' || codeUpper === 'ENOENT') &&
      (stageUpper.includes('TEMP') || stageUpper.includes('STORAGE') || msgLower.includes('temp') || msgLower.includes('direktori')))
  ) {
    const needsOwner =
      codeUpper === 'ENOSPC' ||
      codeUpper === 'EROFS' ||
      codeUpper === 'EACCES' ||
      codeUpper === 'EPERM' ||
      codeUpper === 'ERR_TEMP_DISK_FULL' ||
      codeUpper === 'ERR_TEMP_PERMISSION_DENIED' ||
      codeUpper === 'ERR_TEMP_NOT_WRITABLE' ||
      codeUpper === 'ERR_TEMP_PUBLIC_STORAGE_FORBIDDEN' ||
      msgLower.includes('read-only') ||
      msgLower.includes('tidak dapat ditulis') ||
      msgLower.includes('disk penuh') ||
      msgLower.includes('public/shared storage');
    return build(
      'TEMP_STORAGE_ERROR',
      needsOwner ? 'OWNER_ACTION_REQUIRED' : 'TRANSIENT_RETRYABLE',
      'temp_storage_evidence'
    );
  }

  // 4. Authorization / Authentication / Owner credentials
  if (
    details.statusCode === 401 ||
    details.statusCode === 403 ||
    codeUpper === 'OWNER_LOCKED' ||
    codeUpper === 'OWNER_REAUTH_REQUIRED' ||
    codeUpper === 'UNAUTHORIZED' ||
    msgLower.includes('api key') ||
    msgLower.includes('unauthorized') ||
    msgLower.includes('forbidden') ||
    msgLower.includes('logged out') ||
    msgLower.includes('loggedout') ||
    msgLower.includes('akses ditolak')
  ) {
    return build('AUTHORIZATION_ERROR', 'OWNER_ACTION_REQUIRED', 'auth_or_permission_evidence');
  }

  // 5. Resource limits / Queue capacity / Memory / Thermal
  if (
    ctx?.queueFull ||
    codeUpper === 'ENOMEM' ||
    codeUpper === 'EMFILE' ||
    codeUpper === 'RESOURCE_LIMIT' ||
    details.statusCode === 429 ||
    msgLower.includes('antrean') && msgLower.includes('penuh') ||
    msgLower.includes('rate limit') ||
    msgLower.includes('out of memory') ||
    msgLower.includes('heap') ||
    msgLower.includes('thermal')
  ) {
    const needsOwner = codeUpper === 'ENOMEM' || msgLower.includes('out of memory');
    return build(
      'RESOURCE_LIMIT',
      needsOwner ? 'OWNER_ACTION_REQUIRED' : 'TRANSIENT_RETRYABLE',
      'resource_or_capacity_limit'
    );
  }

  // 6. WhatsApp socket disconnected / connection replaced / offline
  if (
    ctx?.botDisconnected ||
    subsystemUpper === 'WHATSAPP_CONNECTION' ||
    details.statusCode === 428 ||
    details.statusCode === 440 ||
    details.statusCode === 515 ||
    msgLower.includes('connection closed') ||
    msgLower.includes('whatsapp belum terhubung') ||
    msgLower.includes('whatsapp disconnected') ||
    msgLower.includes('network_offline') ||
    msgLower.includes('session replaced')
  ) {
    const needsOwner = details.statusCode === 440 || msgLower.includes('digantikan');
    return build(
      'WHATSAPP_DISCONNECTED',
      needsOwner ? 'OWNER_ACTION_REQUIRED' : 'TRANSIENT_RETRYABLE',
      'wa_connection_state_evidence'
    );
  }

  // 7. Baileys protocol / encryption / stream errors
  if (
    subsystemUpper === 'BAILEYS' ||
    msgLower.includes('baileys') ||
    msgLower.includes('bad mac') ||
    msgLower.includes('prekey') ||
    msgLower.includes('decrypt') ||
    msgLower.includes('stream errored') ||
    msgLower.includes('nosuchsession') ||
    details.statusCode === 408 ||
    details.statusCode === 410
  ) {
    const permanent =
      msgLower.includes('bad mac') ||
      msgLower.includes('decrypt') ||
      details.statusCode === 410;
    return build(
      'BAILEYS_ERROR',
      permanent ? 'PERMANENT' : 'TRANSIENT_RETRYABLE',
      'baileys_protocol_evidence'
    );
  }

  // 8. Plugin runtime isolation errors
  if (
    subsystemUpper === 'PLUGIN' ||
    failureSource.toLowerCase().includes('plugin') ||
    stageUpper.includes('PLUGIN')
  ) {
    return build('PLUGIN_ERROR', 'PERMANENT', 'plugin_stage_or_source');
  }

  // 9. Network / transport errors
  if (
    codeUpper === 'ENOTFOUND' ||
    codeUpper === 'ECONNREFUSED' ||
    codeUpper === 'ECONNRESET' ||
    codeUpper === 'ENETUNREACH' ||
    codeUpper === 'EHOSTUNREACH' ||
    codeUpper === 'EAI_AGAIN' ||
    codeUpper === 'EPIPE' ||
    codeUpper === 'FETCH_ERROR' ||
    (details.statusCode !== null && details.statusCode >= 500) ||
    msgLower.includes('network') ||
    msgLower.includes('fetch failed') ||
    msgLower.includes('socket hang up')
  ) {
    return build('NETWORK_ERROR', 'TRANSIENT_RETRYABLE', 'network_errno_or_5xx');
  }

  // 10. Media processing errors (FFmpeg, ImageMagick, WebP, PDF, QR)
  if (
    subsystemUpper === 'MEDIA' ||
    subsystemUpper === 'STICKER' ||
    subsystemUpper === 'QR_PDF' ||
    stageUpper.includes('MEDIA') ||
    stageUpper.includes('STICKER') ||
    stageUpper.includes('FFMPEG') ||
    stageUpper.includes('PDF') ||
    msgLower.includes('ffmpeg') ||
    msgLower.includes('ffprobe') ||
    msgLower.includes('imagemagick') ||
    msgLower.includes('stiker') ||
    msgLower.includes('webp')
  ) {
    const needsOwner = msgLower.includes('binary') && msgLower.includes('tidak tersedia');
    return build(
      'MEDIA_PROCESSING_ERROR',
      needsOwner ? 'OWNER_ACTION_REQUIRED' : 'PERMANENT',
      'media_stage_or_pipeline'
    );
  }

  // 11. Insufficient evidence -> UNKNOWN_ERROR (do NOT fabricate a root cause)
  return build('UNKNOWN_ERROR', 'PERMANENT', 'insufficient_evidence_for_specific_category');
}

const MAX_JOB_TRACES = 200;
const MAX_TIMELINE_EVENTS = 24;
const MAX_RETRY_ATTEMPTS = 8;

interface PersistedJobTraceState {
  version: number;
  traces: JobTraceRecord[];
}

export class IncidentTraceStore {
  private readonly filePath: string;
  private readonly telemetryBus?: CoreTelemetryBus;
  private readonly maxTraces: number;
  private traces: JobTraceRecord[] = [];
  private readonly traceById = new Map<string, JobTraceRecord>();
  private persistTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(storageRootDir: string, options?: { telemetryBus?: CoreTelemetryBus; maxTraces?: number }) {
    const resolvedRoot = path.resolve(storageRootDir);
    fs.mkdirSync(resolvedRoot, { recursive: true });
    this.filePath = resolveSafeSubpath(resolvedRoot, 'job-traces.json');
    this.telemetryBus = options?.telemetryBus;
    this.maxTraces =
      typeof options?.maxTraces === 'number' && Number.isFinite(options.maxTraces)
        ? Math.max(1, Math.min(MAX_JOB_TRACES, Math.floor(options.maxTraces)))
        : MAX_JOB_TRACES;
    this.loadFromDisk();
  }

  private loadFromDisk(): void {
    if (!fs.existsSync(this.filePath)) return;
    try {
      const parsed = JSON.parse(fs.readFileSync(this.filePath, 'utf8')) as Partial<PersistedJobTraceState>;
      if (Array.isArray(parsed.traces)) {
        this.traces = parsed.traces.slice(0, this.maxTraces);
        this.rebuildIndex();
      }
    } catch {
      this.traces = [];
      this.traceById.clear();
    }
  }

  private rebuildIndex(): void {
    this.traceById.clear();
    for (const tr of this.traces) {
      this.traceById.set(tr.traceId, tr);
    }
  }

  private schedulePersist(): void {
    if (this.persistTimer !== null) return;
    this.persistTimer = setTimeout(() => {
      this.persistTimer = null;
      this.saveToDisk();
    }, 400);
    this.persistTimer.unref?.();
  }

  saveToDisk(): void {
    try {
      const tmp = `${this.filePath}.${process.pid}.tmp`;
      fs.writeFileSync(
        tmp,
        JSON.stringify(
          {
            version: 1,
            traces: this.traces.slice(0, this.maxTraces),
          } satisfies PersistedJobTraceState,
          null,
          2
        ),
        'utf8'
      );
      fs.renameSync(tmp, this.filePath);
    } catch {
      // Non-fatal persistence safeguard
    }
  }

  dispose(): void {
    if (this.persistTimer) {
      clearTimeout(this.persistTimer);
      this.persistTimer = null;
    }
    this.saveToDisk();
  }

  private nextMonotonicTimestamp(trace: JobTraceRecord, candidateMs?: number): number {
    const raw = typeof candidateMs === 'number' && Number.isFinite(candidateMs) ? candidateMs : Date.now();
    const lastTs = trace.timeline.length > 0 ? trace.timeline[trace.timeline.length - 1].timestampMs : trace.startedAtMs;
    return Math.max(raw, lastTs);
  }

  private pushTimelineEvent(
    trace: JobTraceRecord,
    input: {
      eventType: JobTimelineEventType;
      stage: string;
      message: string;
      durationMs?: number | null;
      attempt?: number;
      attemptId?: string;
      errorCategory?: CoreErrorCategory;
      failureSource?: string;
      timestampMs?: number;
    }
  ): JobTraceTimelineEvent {
    const ts = this.nextMonotonicTimestamp(trace, input.timestampMs);
    const ev: JobTraceTimelineEvent = {
      id: `tl_${ts.toString(36)}_${crypto.randomBytes(3).toString('hex')}`,
      timestampMs: ts,
      traceId: trace.traceId,
      jobId: trace.jobId,
      ...(input.attemptId ? { attemptId: input.attemptId } : {}),
      ...(typeof input.attempt === 'number' ? { attempt: input.attempt } : {}),
      botId: trace.botId,
      eventType: input.eventType,
      stage: input.stage,
      durationMs: input.durationMs ?? null,
      ...(input.errorCategory ? { errorCategory: input.errorCategory } : {}),
      ...(input.failureSource ? { failureSource: input.failureSource } : {}),
      message: sanitizeDiagnosticMessage(input.message, 260),
    };
    if (trace.timeline.length >= MAX_TIMELINE_EVENTS) {
      // Preserve RECEIVED (index 0) and recent tail events
      trace.timeline = [trace.timeline[0], ...trace.timeline.slice(-(MAX_TIMELINE_EVENTS - 2)), ev];
    } else {
      trace.timeline.push(ev);
    }
    return ev;
  }

  createTrace(input: {
    traceId?: string;
    jobId?: string;
    jobKey?: string | null;
    botId: string;
    botLabel?: string;
    jobType: string;
    queueName?: string | null;
    stage?: string;
    receivedAtMs?: number;
    message?: string;
  }): JobTraceRecord {
    const startedAtMs =
      typeof input.receivedAtMs === 'number' && Number.isFinite(input.receivedAtMs)
        ? input.receivedAtMs
        : Date.now();
    const traceId = input.traceId?.trim() || generateTraceId('trc');
    const existing = this.traceById.get(traceId);
    if (existing) {
      return existing;
    }
    const jobId = input.jobId?.trim() || generateJobId('job');
    const stage = input.stage?.trim() || 'RECEIVED';
    const record: JobTraceRecord = {
      traceId,
      jobId,
      jobKey: input.jobKey ?? null,
      botId: String(input.botId || 'default').trim() || 'default',
      botLabel: String(input.botLabel || input.botId || 'default').trim(),
      jobType: String(input.jobType || 'TASK').trim(),
      queueName: input.queueName ?? null,
      stage,
      startedAtMs,
      finishedAtMs: null,
      durationMs: null,
      retryCount: 0,
      finalStatus: 'ACTIVE',
      failureSource: null,
      errorClassification: null,
      stageDurationsMs: {},
      retryHistory: [],
      tempWorkspaces: [],
      timeline: [],
    };
    this.pushTimelineEvent(record, {
      eventType: 'RECEIVED',
      stage,
      message: input.message || `${record.jobType} diterima untuk diproses.`,
      durationMs: 0,
      timestampMs: startedAtMs,
    });
    this.traces.unshift(record);
    if (this.traces.length > this.maxTraces) {
      const removed = this.traces.splice(this.maxTraces);
      for (const r of removed) {
        this.traceById.delete(r.traceId);
      }
    }
    this.traceById.set(record.traceId, record);
    this.schedulePersist();
    return record;
  }

  appendEvent(
    traceId: string,
    input: {
      eventType: JobTimelineEventType;
      stage?: string;
      message: string;
      durationMs?: number | null;
      attempt?: number;
      attemptId?: string;
      queueName?: string | null;
      errorCategory?: CoreErrorCategory;
      failureSource?: string;
      timestampMs?: number;
    }
  ): JobTraceRecord | null {
    const trace = this.traceById.get(traceId);
    if (!trace) return null;
    const stage = input.stage?.trim() || trace.stage;
    trace.stage = stage;
    if (input.queueName && !trace.queueName) {
      trace.queueName = input.queueName;
    }
    if (typeof input.durationMs === 'number' && Number.isFinite(input.durationMs) && input.durationMs >= 0) {
      trace.stageDurationsMs[stage] = Math.round(input.durationMs);
    }
    if (input.eventType === 'RETRYING') {
      trace.finalStatus = 'RETRYING';
    }
    this.pushTimelineEvent(trace, {
      eventType: input.eventType,
      stage,
      message: input.message,
      durationMs: input.durationMs ?? null,
      attempt: input.attempt,
      attemptId: input.attemptId,
      errorCategory: input.errorCategory,
      failureSource: input.failureSource,
      timestampMs: input.timestampMs,
    });
    this.schedulePersist();
    return trace;
  }

  attachTempWorkspace(traceId: string, workspaceName: string): void {
    const trace = this.traceById.get(traceId);
    if (!trace || !workspaceName) return;
    if (!trace.tempWorkspaces.includes(workspaceName) && trace.tempWorkspaces.length < 10) {
      trace.tempWorkspaces.push(workspaceName);
      this.schedulePersist();
    }
  }

  recordRetryAttempt(
    traceId: string,
    input: {
      attempt: number;
      attemptId: string;
      startedAtMs: number;
      failedAtMs?: number;
      delayMs: number;
      stage?: string;
      failureSource?: string;
      error: unknown;
    }
  ): JobTraceRecord | null {
    const trace = this.traceById.get(traceId);
    if (!trace) return null;
    const stage = input.stage?.trim() || trace.stage;
    const classified = classifyCoreError(input.error, {
      stage,
      subsystem: trace.jobType,
      failureSource: input.failureSource,
    });
    const failedAtMs = input.failedAtMs ?? Date.now();
    trace.retryCount += 1;
    trace.finalStatus = 'RETRYING';
    trace.stage = stage;
    const attemptEntry: JobTraceRetryAttempt = {
      attempt: input.attempt,
      attemptId: input.attemptId,
      startedAtMs: input.startedAtMs,
      failedAtMs,
      delayMs: Math.max(0, Math.round(input.delayMs)),
      stage,
      errorCategory: classified.category,
      failureSource: classified.failureSource,
      sanitizedMessage: classified.sanitizedMessage,
    };
    trace.retryHistory = [...trace.retryHistory, attemptEntry].slice(-MAX_RETRY_ATTEMPTS);
    this.pushTimelineEvent(trace, {
      eventType: 'RETRYING',
      stage,
      attempt: input.attempt,
      attemptId: input.attemptId,
      durationMs: Math.max(0, failedAtMs - input.startedAtMs),
      errorCategory: classified.category,
      failureSource: classified.failureSource,
      message: `Retry #${input.attempt} (${input.attemptId}) dijadwalkan dalam ${attemptEntry.delayMs}ms: ${classified.sanitizedMessage}`,
      timestampMs: failedAtMs,
    });
    this.schedulePersist();
    return trace;
  }

  completeTrace(
    traceId: string,
    input?: {
      stage?: string;
      message?: string;
      durationMs?: number;
      attempt?: number;
      attemptId?: string;
      finishedAtMs?: number;
    }
  ): JobTraceRecord | null {
    const trace = this.traceById.get(traceId);
    if (!trace) return null;
    if (trace.finalStatus === 'FAILED' || trace.finalStatus === 'CANCELLED') {
      return trace;
    }
    const finishedAtMs = this.nextMonotonicTimestamp(trace, input?.finishedAtMs);
    const totalMs =
      typeof input?.durationMs === 'number' && Number.isFinite(input.durationMs)
        ? Math.max(0, Math.round(input.durationMs))
        : Math.max(0, finishedAtMs - trace.startedAtMs);
    const stage = input?.stage?.trim() || 'COMPLETED';
    trace.stage = stage;
    trace.finishedAtMs = finishedAtMs;
    trace.durationMs = totalMs;
    trace.finalStatus = 'COMPLETED';
    trace.stageDurationsMs[stage] = totalMs;
    this.pushTimelineEvent(trace, {
      eventType: 'COMPLETED',
      stage,
      durationMs: totalMs,
      attempt: input?.attempt,
      attemptId: input?.attemptId,
      message: input?.message || `${trace.jobType} selesai (${totalMs}ms).`,
      timestampMs: finishedAtMs,
    });
    this.schedulePersist();
    return trace;
  }

  failTrace(
    traceId: string,
    err: unknown,
    ctx?: ErrorClassificationContext & {
      attempt?: number;
      attemptId?: string;
      finishedAtMs?: number;
    }
  ): JobTraceRecord | null {
    const trace = this.traceById.get(traceId);
    if (!trace) return null;
    const stage = ctx?.stage?.trim() || trace.stage || 'EXECUTION';
    const classified = classifyCoreError(err, {
      ...ctx,
      stage,
      subsystem: ctx?.subsystem || trace.jobType,
    });
    const finishedAtMs = this.nextMonotonicTimestamp(trace, ctx?.finishedAtMs);
    const totalMs = Math.max(0, finishedAtMs - trace.startedAtMs);
    trace.stage = stage;
    trace.finishedAtMs = finishedAtMs;
    trace.durationMs = totalMs;
    trace.failureSource = classified.failureSource;
    trace.errorClassification = classified;
    trace.finalStatus = classified.intentionalCancel ? 'CANCELLED' : 'FAILED';
    trace.stageDurationsMs[stage] = totalMs;

    this.pushTimelineEvent(trace, {
      eventType: classified.intentionalCancel ? 'CANCELLED' : 'FAILED',
      stage,
      durationMs: totalMs,
      attempt: ctx?.attempt,
      attemptId: ctx?.attemptId,
      errorCategory: classified.category,
      failureSource: classified.failureSource,
      message: `${classified.category}: ${classified.sanitizedMessage}`,
      timestampMs: finishedAtMs,
    });

    this.telemetryBus?.emit({
      source: classified.category === 'PLUGIN_ERROR' ? 'PLUGIN' : 'RUNTIME',
      category: trace.jobType,
      eventType: classified.intentionalCancel ? 'JOB_CANCELLED' : `JOB_FAILED_${classified.category}`,
      severity: classified.intentionalCancel ? 'INFO' : 'ERROR',
      botId: trace.botId,
      correlationId: trace.traceId,
      outcome: classified.intentionalCancel ? 'SKIPPED' : 'FAILED',
      message: `[${trace.jobType}/${stage}] ${classified.sanitizedMessage}`,
      metadata: {
        jobId: trace.jobId,
        errorCategory: classified.category,
        disposition: classified.disposition,
        failureSource: classified.failureSource,
        retryCount: trace.retryCount,
      },
    });

    this.schedulePersist();
    return trace;
  }

  cancelTrace(
    traceId: string,
    reason: string,
    ctx?: Omit<ErrorClassificationContext, 'intentionalCancel'> & {
      attempt?: number;
      attemptId?: string;
      finishedAtMs?: number;
    }
  ): JobTraceRecord | null {
    const cancelErr = new Error(reason || 'Job cancelled');
    cancelErr.name = 'AbortError';
    return this.failTrace(traceId, cancelErr, {
      ...ctx,
      intentionalCancel: true,
    });
  }

  getTraceById(traceId: string): JobTraceRecord | null {
    const tr = this.traceById.get(String(traceId || '').trim());
    return tr ? structuredClone(tr) : null;
  }

  queryTraces(filter?: {
    botId?: string;
    allowedBotIds?: Set<string> | null;
    status?: JobTraceFinalStatus | 'ALL';
    errorCategory?: CoreErrorCategory | 'ALL';
    jobType?: string;
    failedOnly?: boolean;
    limit?: number;
  }): JobTraceQuerySnapshot {
    const limit = Math.max(1, Math.min(200, filter?.limit ?? 60));
    let list = this.traces;
    if (filter?.allowedBotIds) {
      list = list.filter((t) => filter.allowedBotIds!.has(t.botId));
    }
    if (filter?.botId) {
      list = list.filter((t) => t.botId === filter.botId);
    }
    if (filter?.status && filter.status !== 'ALL') {
      list = list.filter((t) => t.finalStatus === filter.status);
    }
    if (filter?.failedOnly) {
      list = list.filter((t) => t.finalStatus === 'FAILED');
    }
    if (filter?.errorCategory && filter.errorCategory !== 'ALL') {
      list = list.filter((t) => t.errorClassification?.category === filter.errorCategory);
    }
    if (filter?.jobType) {
      const jt = filter.jobType.trim().toUpperCase();
      list = list.filter((t) => t.jobType.toUpperCase() === jt);
    }
    return {
      traces: list.slice(0, limit).map((t) => structuredClone(t)),
      totalStored: list.length,
      updatedAtMs: Date.now(),
    };
  }

  getIncidentOverview(options?: {
    botId?: string;
    allowedBotIds?: Set<string> | null;
    limit?: number;
  }): IncidentOverviewSnapshot {
    const limit = Math.max(1, Math.min(80, options?.limit ?? 25));
    let scoped = this.traces;
    if (options?.allowedBotIds) {
      scoped = scoped.filter((t) => options.allowedBotIds!.has(t.botId));
    }
    if (options?.botId) {
      scoped = scoped.filter((t) => t.botId === options.botId);
    }
    const failed = scoped.filter((t) => t.finalStatus === 'FAILED');
    const activeCount = scoped.filter((t) => t.finalStatus === 'ACTIVE' || t.finalStatus === 'RETRYING').length;
    const countsByCategory: Record<string, number> = {};
    const countsByBot: Record<string, number> = {};
    let retryableFailedCount = 0;
    let permanentFailedCount = 0;
    let ownerActionRequiredCount = 0;

    for (const item of failed) {
      const cat = item.errorClassification?.category ?? 'UNKNOWN_ERROR';
      countsByCategory[cat] = (countsByCategory[cat] ?? 0) + 1;
      countsByBot[item.botId] = (countsByBot[item.botId] ?? 0) + 1;
      if (item.errorClassification?.retryable) retryableFailedCount += 1;
      if (item.errorClassification?.permanent) permanentFailedCount += 1;
      if (item.errorClassification?.ownerActionRequired) ownerActionRequiredCount += 1;
    }

    return {
      totalTrackedTraces: scoped.length,
      recentFailedCount: failed.length,
      activeCount,
      retryableFailedCount,
      permanentFailedCount,
      ownerActionRequiredCount,
      countsByCategory,
      countsByBot,
      recentFailures: failed.slice(0, limit).map((t) => structuredClone(t)),
      updatedAtMs: Date.now(),
    };
  }
}
