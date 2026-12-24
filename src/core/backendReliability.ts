/**
 * Shared Backend Connection Reliability, Readiness State Machine,
 * Error Classification (Backend vs Gemini), Safe Diagnostics, and Bounded Retry Helpers.
 *
 * Security rule: NEVER record API keys, auth tokens, PINs, recovery codes,
 * WhatsApp message bodies, or raw session credentials in diagnostics.
 */

export type BackendLifecycleState =
  | 'STARTING'
  | 'READY'
  | 'RECOVERING'
  | 'RESTARTING'
  | 'UNAVAILABLE'
  | 'ERROR';

export type ErrorDomain = 'BACKEND' | 'GEMINI' | 'AUTH' | 'VALIDATION' | 'UNKNOWN';

export type BackendErrorCategory =
  | 'BACKEND_STARTING'
  | 'BACKEND_UNREACHABLE'
  | 'BACKEND_ENDPOINT_NOT_FOUND'
  | 'BACKEND_TIMEOUT'
  | 'BACKEND_DISCONNECTED'
  | 'BACKEND_CRASH_OR_RESTART'
  | 'BACKEND_SERVER_ERROR';

export type GeminiErrorCategory =
  | 'GEMINI_MISSING_KEY'
  | 'GEMINI_INVALID_KEY'
  | 'GEMINI_QUOTA_EXCEEDED'
  | 'GEMINI_TIMEOUT'
  | 'GEMINI_MODEL_NOT_FOUND'
  | 'GEMINI_FAILED'
  | 'GEMINI_DISABLED';

export type AuthErrorCategory =
  | 'AUTH_REQUIRED'
  | 'OWNER_LOCKED'
  | 'OWNER_REAUTH_REQUIRED'
  | 'DASHBOARD_TOKEN_REQUIRED'
  | 'REMOTE_TOKEN_REQUIRED'
  | 'LOCAL_TOKEN_REQUIRED';

export type ClassifiedErrorCategory =
  | BackendErrorCategory
  | GeminiErrorCategory
  | AuthErrorCategory
  | 'VALIDATION_ERROR'
  | 'RESOURCE_NOT_FOUND'
  | 'STALE_CONTEXT'
  | 'UNKNOWN_ERROR';

export interface BackendDiagnosticEvent {
  id: string;
  timestampMs: number;
  localTime: string;
  lifecycleState: BackendLifecycleState;
  domain: ErrorDomain;
  category: ClassifiedErrorCategory;
  endpoint: string;
  httpStatus: number | null;
  correlationId: string;
  message: string;
  recoveryAction?: string;
}

export interface BackendReliabilitySnapshot {
  lifecycleState: BackendLifecycleState;
  ready: boolean;
  reachable: boolean;
  bootStartedAtMs: number | null;
  readyAtMs: number | null;
  startupDurationMs: number | null;
  restartCount: number;
  lastRestartAtMs: number | null;
  lastRecoveredAtMs: number | null;
  lastHealthCheckAtMs: number | null;
  lastHealthLatencyMs: number | null;
  runtimeInstanceId?: string | null;
  lastHeartbeatAtMs?: number | null;
  restartReason?: string | null;
  warningCount?: number;
  lastWarningMessage?: string | null;
  lastError: BackendDiagnosticEvent | null;
  diagnostics: BackendDiagnosticEvent[];
}

export interface HealthProbeResult {
  ok: boolean;
  ready: boolean;
  lifecycleState?: 'STARTING' | 'READY' | 'RECOVERING' | 'RESTARTING' | string;
  bootStartedAtMs?: number | null;
  readyAtMs?: number | null;
  startupDurationMs?: number | null;
  instanceId?: string | null;
  heartbeatAtMs?: number | null;
  waConnectedCount?: number;
  botOperationalCount?: number;
  httpStatus?: number;
  latencyMs?: number;
  errorCategory?: ClassifiedErrorCategory;
  errorMessage?: string;
}

export class CuyaraClassifiedError extends Error {
  readonly domain: ErrorDomain;
  readonly category: ClassifiedErrorCategory;
  readonly httpStatus: number | null;
  readonly status?: number;
  readonly code: string;
  readonly correlationId: string;
  readonly retryable: boolean;
  readonly endpoint: string;

  constructor(params: {
    message: string;
    domain: ErrorDomain;
    category: ClassifiedErrorCategory;
    httpStatus?: number | null;
    code?: string;
    correlationId?: string;
    retryable?: boolean;
    endpoint?: string;
  }) {
    super(params.message);
    this.name = 'CuyaraClassifiedError';
    this.domain = params.domain;
    this.category = params.category;
    this.httpStatus = params.httpStatus ?? null;
    if (typeof params.httpStatus === 'number') {
      this.status = params.httpStatus;
    }
    this.code = params.code ?? params.category;
    this.correlationId = params.correlationId ?? '';
    this.retryable = Boolean(params.retryable);
    this.endpoint = params.endpoint ?? '';
  }
}

export class StaleBotContextError extends Error {
  readonly expectedBotId: string;
  readonly currentBotId: string;
  readonly code = 'STALE_BOT_CONTEXT';

  constructor(expectedBotId: string, currentBotId: string) {
    super(`Respons diabaikan karena konteks bot berubah (${expectedBotId} -> ${currentBotId}).`);
    this.name = 'StaleBotContextError';
    this.expectedBotId = expectedBotId;
    this.currentBotId = currentBotId;
  }
}

export class RequestTimeoutAbortError extends Error {
  readonly code = 'REQUEST_TIMEOUT';
  readonly endpoint: string;
  readonly timeoutMs: number;

  constructor(endpoint: string, timeoutMs: number) {
    const cleanPath = normalizeEndpointPath(endpoint) || endpoint;
    super(`Permintaan ${cleanPath} melebihi batas waktu (${timeoutMs}ms).`);
    this.name = 'TimeoutError';
    this.endpoint = cleanPath;
    this.timeoutMs = timeoutMs;
  }
}

export class RequestLifecycleAbortError extends Error {
  readonly code = 'LIFECYCLE_ABORTED';
  readonly reason: string;

  constructor(reason = 'Permintaan dibatalkan karena perubahan lifecycle.') {
    super(reason);
    this.name = 'AbortError';
    this.reason = reason;
  }
}

export function createTimeoutAbortReason(endpoint: string, timeoutMs: number): Error {
  return new RequestTimeoutAbortError(endpoint, timeoutMs);
}

export function createLifecycleAbortReason(
  reason = 'Permintaan dibatalkan karena perubahan lifecycle.'
): Error {
  return new RequestLifecycleAbortError(reason);
}

export function normalizeAbortReason(reason: unknown, fallbackMessage?: string): Error {
  if (reason instanceof Error) {
    if (reason.message.trim().toLowerCase() === 'signal is aborted without reason') {
      return createLifecycleAbortReason(fallbackMessage);
    }
    return reason;
  }
  if (typeof reason === 'string' && reason.trim()) {
    const clean = reason.trim();
    if (clean.toLowerCase() === 'signal is aborted without reason') {
      return createLifecycleAbortReason(fallbackMessage);
    }
    return createLifecycleAbortReason(clean);
  }
  return createLifecycleAbortReason(fallbackMessage);
}

export function isTimeoutAbortError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  if (err instanceof RequestTimeoutAbortError) return true;
  const name = String((err as { name?: unknown }).name ?? '');
  const code = String((err as { code?: unknown }).code ?? '');
  return name === 'TimeoutError' || code === 'REQUEST_TIMEOUT';
}

export function isLifecycleAbortError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  if (isTimeoutAbortError(err)) return false;
  if (err instanceof RequestLifecycleAbortError) return true;
  const name = String((err as { name?: unknown }).name ?? '');
  const code = String((err as { code?: unknown }).code ?? '');
  return name === 'AbortError' || code === 'ABORT_ERR' || code === 'LIFECYCLE_ABORTED';
}

export type PluginRegistryLoadStatus = 'IDLE' | 'LOADING' | 'READY' | 'ERROR';

export interface PluginRegistryLoadState {
  status: PluginRegistryLoadStatus;
  errorMessage: string | null;
  lastAttemptAtMs: number | null;
  lastLoadedAtMs: number | null;
  retryCount: number;
}

export function createInitialPluginRegistryLoadState(): PluginRegistryLoadState {
  return {
    status: 'IDLE',
    errorMessage: null,
    lastAttemptAtMs: null,
    lastLoadedAtMs: null,
    retryCount: 0,
  };
}

export function sanitizeDiagnosticText(input: unknown, maxLen = 260): string {
  const raw = String(input ?? '').trim();
  if (!raw) return '';
  const sanitized = raw
    .replace(/AIza[0-9A-Za-z_-]{12,}/g, 'AIza***REDACTED***')
    .replace(/sk-[A-Za-z0-9_-]{12,}/g, 'sk-***REDACTED***')
    .replace(/Bearer\s+[A-Za-z0-9._~+/=-]{8,}/gi, 'Bearer ***REDACTED***')
    .replace(/([?&](?:lt|dt|rt|rt_pair|ot|mt|ticket|token|key|apiKey|pin|recoveryCode|relaySecret)=)[^&\s]+/gi, '$1***')
    .replace(/\bcyr_[A-Za-z0-9_-]{8,}\b/g, 'cyr_***REDACTED***')
    .replace(/("(?:apiKey|token|ownerToken|reauthToken|password|pin|recoveryCode|creds|relaySecret)"\s*:\s*")[^"]+"/gi, '$1***"')
    .replace(/\s+/g, ' ')
    .trim();
  return sanitized.slice(0, maxLen);
}

export function formatLocalDiagnosticTimestamp(tsMs: number): string {
  try {
    return new Date(tsMs).toLocaleTimeString('id-ID', {
      hour12: false,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch {
    return new Date(tsMs).toISOString();
  }
}

export function createCorrelationId(prefix = 'req'): string {
  const rand = Math.random().toString(36).slice(2, 8);
  const ts = Date.now().toString(36).slice(-5);
  return `${prefix}-${ts}-${rand}`;
}

export function normalizeEndpointPath(rawUrl: string): string {
  if (!rawUrl) return '';
  try {
    const u = /^https?:\/\//i.test(rawUrl)
      ? new URL(rawUrl)
      : new URL(rawUrl, 'http://127.0.0.1');
    return u.pathname;
  } catch {
    return rawUrl.split('?')[0] || rawUrl;
  }
}

export function isGeminiOrAiEndpoint(url: string): boolean {
  const p = normalizeEndpointPath(url);
  return (
    p.startsWith('/api/bot/ai/') ||
    p === '/api/bot/ai' ||
    p.startsWith('/api/bot/gemini-auto-reply')
  );
}

export function isIdempotentRequest(
  method?: string,
  url?: string,
  explicitIdempotent?: boolean
): boolean {
  if (explicitIdempotent === true) return true;
  if (explicitIdempotent === false) return false;
  const m = String(method ?? 'GET').toUpperCase();
  if (m === 'GET' || m === 'HEAD' || m === 'OPTIONS') return true;
  const p = normalizeEndpointPath(url ?? '');
  return (
    p === '/api/auth/ws-ticket' ||
    p === '/api/auth/media-ticket' ||
    p === '/api/bots/network-recovered'
  );
}

export function computeBackoffDelayMs(
  attemptIndex: number,
  baseMs = 300,
  maxMs = 3500,
  randomFn: () => number = Math.random
): number {
  const safeAttempt = Math.max(0, Math.min(8, Math.floor(attemptIndex)));
  const exp = Math.min(maxMs, baseMs * Math.pow(2, safeAttempt));
  const jitter = Math.floor(exp * 0.25 * Math.max(0, Math.min(1, randomFn())));
  return Math.min(maxMs, Math.round(exp + jitter));
}

export interface ClassifyFailureInput {
  endpoint: string;
  httpStatus?: number | null;
  code?: string;
  errorDomain?: string;
  message?: string;
  timedOut?: boolean;
  networkError?: boolean;
  localRuntimeState?: string | null;
  correlationId?: string;
}

export interface ClassifiedFailureResult {
  domain: ErrorDomain;
  category: ClassifiedErrorCategory;
  retryable: boolean;
  affectsBackendReachability: boolean;
  userMessage: string;
}

export function classifyApiFailure(input: ClassifyFailureInput): ClassifiedFailureResult {
  const endpoint = normalizeEndpointPath(input.endpoint);
  const status = typeof input.httpStatus === 'number' ? input.httpStatus : null;
  const code = String(input.code ?? '').trim().toUpperCase();
  const domainHint = String(input.errorDomain ?? '').trim().toUpperCase();
  const sanitizedMsg = sanitizeDiagnosticText(input.message || '');
  const rawMsg =
    sanitizedMsg.toLowerCase() === 'signal is aborted without reason' ? '' : sanitizedMsg;
  const lowerMsg = rawMsg.toLowerCase();
  const localState = String(input.localRuntimeState ?? '').trim().toUpperCase();

  const isExplicitGeminiError =
    domainHint === 'GEMINI' ||
    domainHint === 'AI_PROVIDER' ||
    code.startsWith('GEMINI_');

  // 1. Auth / Owner lock errors never mark backend unreachable
  if (
    !isExplicitGeminiError &&
    (status === 401 ||
      code === 'OWNER_LOCKED' ||
      code === 'OWNER_REAUTH_REQUIRED' ||
      code === 'DASHBOARD_TOKEN_REQUIRED' ||
      code === 'REMOTE_TOKEN_REQUIRED' ||
      code === 'REMOTE_TOKEN_INVALID' ||
      code === 'OWNER_SETUP_REQUIRED')
  ) {
    const category: AuthErrorCategory =
      code === 'OWNER_LOCKED'
        ? 'OWNER_LOCKED'
        : code === 'OWNER_REAUTH_REQUIRED'
          ? 'OWNER_REAUTH_REQUIRED'
          : code === 'DASHBOARD_TOKEN_REQUIRED'
            ? 'DASHBOARD_TOKEN_REQUIRED'
            : code === 'REMOTE_TOKEN_REQUIRED' || code === 'REMOTE_TOKEN_INVALID'
              ? 'REMOTE_TOKEN_REQUIRED'
              : lowerMsg.includes('token runtime lokal')
                ? 'LOCAL_TOKEN_REQUIRED'
                : 'AUTH_REQUIRED';
    return {
      domain: 'AUTH',
      category,
      retryable: false,
      affectsBackendReachability: false,
      userMessage: rawMsg || 'Autentikasi diperlukan untuk melanjutkan.',
    };
  }

  // 2. Backend lifecycle / starting / restarting / connectivity errors
  if (
    code === 'BACKEND_STARTING' ||
    localState === 'STARTING' ||
    localState === 'EXTRACTING'
  ) {
    return {
      domain: 'BACKEND',
      category: 'BACKEND_STARTING',
      retryable: true,
      affectsBackendReachability: true,
      userMessage:
        rawMsg ||
        'Backend Node.js lokal sedang memulai layanan. Mohon tunggu beberapa detik...',
    };
  }

  if (localState === 'RESTARTING') {
    return {
      domain: 'BACKEND',
      category: 'BACKEND_CRASH_OR_RESTART',
      retryable: true,
      affectsBackendReachability: true,
      userMessage:
        rawMsg ||
        'Backend Node.js lokal sedang restart dan memulihkan koneksi...',
    };
  }

  // 3. Explicit Gemini / AI Provider error separation (MUST NEVER mark backend UNAVAILABLE)
  const isGeminiSignal =
    domainHint === 'GEMINI' ||
    domainHint === 'AI_PROVIDER' ||
    code.startsWith('GEMINI_') ||
    isGeminiOrAiEndpoint(endpoint);

  if (isGeminiSignal && status !== 503 && code !== 'API_ENDPOINT_NOT_FOUND') {
    if (input.timedOut || status === 504 || code === 'GEMINI_TIMEOUT' || lowerMsg.includes('timeout')) {
      return {
        domain: 'GEMINI',
        category: 'GEMINI_TIMEOUT',
        retryable: false,
        affectsBackendReachability: false,
        userMessage:
          rawMsg || 'Permintaan ke Gemini API melebihi batas waktu (timeout). Backend bot tetap aktif.',
      };
    }
    if (
      code === 'GEMINI_MISSING_KEY' ||
      code === 'MISSING_KEY' ||
      lowerMsg.includes('belum dikonfigurasi') ||
      lowerMsg.includes('api key belum')
    ) {
      return {
        domain: 'GEMINI',
        category: 'GEMINI_MISSING_KEY',
        retryable: false,
        affectsBackendReachability: false,
        userMessage:
          rawMsg ||
          'Gemini API Key belum dikonfigurasi. Fitur AI perlu API Key, sementara bot WhatsApp tetap aktif.',
      };
    }
    if (
      code === 'GEMINI_INVALID_KEY' ||
      code === 'INVALID_KEY' ||
      lowerMsg.includes('api key tidak valid') ||
      lowerMsg.includes('api_key_invalid')
    ) {
      return {
        domain: 'GEMINI',
        category: 'GEMINI_INVALID_KEY',
        retryable: false,
        affectsBackendReachability: false,
        userMessage: rawMsg || 'Gemini API Key tidak valid atau ditolak oleh layanan Gemini.',
      };
    }
    if (
      status === 429 ||
      code === 'GEMINI_QUOTA_EXCEEDED' ||
      code === 'QUOTA_EXCEEDED' ||
      lowerMsg.includes('quota') ||
      lowerMsg.includes('rate limit')
    ) {
      return {
        domain: 'GEMINI',
        category: 'GEMINI_QUOTA_EXCEEDED',
        retryable: false,
        affectsBackendReachability: false,
        userMessage: rawMsg || 'Kuota atau rate limit Gemini API terlampaui.',
      };
    }
    if (
      code === 'GEMINI_DISABLED' ||
      lowerMsg.includes('dinonaktifkan')
    ) {
      return {
        domain: 'GEMINI',
        category: 'GEMINI_DISABLED',
        retryable: false,
        affectsBackendReachability: false,
        userMessage: rawMsg || 'Fitur AI sedang dinonaktifkan pada pengaturan CUYARA.',
      };
    }
    if (
      status === 404 ||
      code === 'GEMINI_MODEL_NOT_FOUND' ||
      (lowerMsg.includes('model') && lowerMsg.includes('tidak ditemukan'))
    ) {
      return {
        domain: 'GEMINI',
        category: 'GEMINI_MODEL_NOT_FOUND',
        retryable: false,
        affectsBackendReachability: false,
        userMessage: rawMsg || 'Model Gemini yang dipilih tidak ditemukan.',
      };
    }
    if (!input.networkError && status !== 0) {
      return {
        domain: 'GEMINI',
        category: 'GEMINI_FAILED',
        retryable: false,
        affectsBackendReachability: false,
        userMessage: rawMsg || 'Permintaan Gemini API gagal diproses.',
      };
    }
  }

  // 4. Timeouts on regular backend routes (check BEFORE status === 0 so client AbortController timeouts classify accurately)
  if (input.timedOut || status === 504) {
    return {
      domain: 'BACKEND',
      category: 'BACKEND_TIMEOUT',
      retryable: true,
      affectsBackendReachability: false,
      userMessage:
        rawMsg || 'Permintaan ke backend melebihi batas waktu (timeout).',
    };
  }

  if (input.networkError || status === 0) {
    return {
      domain: 'BACKEND',
      category: 'BACKEND_UNREACHABLE',
      retryable: true,
      affectsBackendReachability: true,
      userMessage:
        rawMsg ||
        'Koneksi ke server CUYARA terputus sementara atau backend belum merespons.',
    };
  }

  // 5. Explicit missing backend route vs domain resource 404
  if (code === 'API_ENDPOINT_NOT_FOUND') {
    return {
      domain: 'BACKEND',
      category: 'BACKEND_ENDPOINT_NOT_FOUND',
      retryable: false,
      affectsBackendReachability: false,
      userMessage: rawMsg || `Endpoint API (${endpoint}) tidak ditemukan pada server.`,
    };
  }

  if (status === 404) {
    return {
      domain: 'VALIDATION',
      category: 'RESOURCE_NOT_FOUND',
      retryable: false,
      affectsBackendReachability: false,
      userMessage: rawMsg || 'Data atau resource yang diminta tidak ditemukan.',
    };
  }

  if (status === 503) {
    return {
      domain: 'BACKEND',
      category: 'BACKEND_STARTING',
      retryable: true,
      affectsBackendReachability: true,
      userMessage:
        rawMsg || 'Backend Node.js sedang memulai ulang atau belum siap menerima permintaan.',
    };
  }

  if (status !== null && status >= 500) {
    return {
      domain: 'BACKEND',
      category: 'BACKEND_SERVER_ERROR',
      retryable: status === 502 || status === 503,
      affectsBackendReachability: false,
      userMessage: rawMsg || `Server mengalami gangguan internal (HTTP ${status}).`,
    };
  }

  if (status !== null && status >= 400) {
    return {
      domain: 'VALIDATION',
      category: 'VALIDATION_ERROR',
      retryable: false,
      affectsBackendReachability: false,
      userMessage: rawMsg || `Permintaan ditolak (HTTP ${status}).`,
    };
  }

  return {
    domain: 'UNKNOWN',
    category: 'UNKNOWN_ERROR',
    retryable: false,
    affectsBackendReachability: false,
    userMessage: rawMsg || 'Terjadi kesalahan saat memproses permintaan.',
  };
}

const MAX_DIAGNOSTIC_EVENTS = 30;

export class BackendReliabilityController {
  private lifecycleState: BackendLifecycleState = 'STARTING';
  private ready = false;
  private reachable = true;
  private bootStartedAtMs: number | null = Date.now();
  private readyAtMs: number | null = null;
  private startupDurationMs: number | null = null;
  private restartCount = 0;
  private lastRestartAtMs: number | null = null;
  private lastRecoveredAtMs: number | null = null;
  private lastHealthCheckAtMs: number | null = null;
  private lastHealthLatencyMs: number | null = null;
  private runtimeInstanceId: string | null = null;
  private lastHeartbeatAtMs: number | null = null;
  private restartReason: string | null = null;
  private warningCount = 0;
  private lastWarningMessage: string | null = null;
  private lastError: BackendDiagnosticEvent | null = null;
  private diagnostics: BackendDiagnosticEvent[] = [];
  private lastBannerDedupeKey = '';
  private lastBannerDedupeAtMs = 0;

  private readonly listeners = new Set<(snap: BackendReliabilitySnapshot) => void>();
  private inFlightReadyWait: Promise<HealthProbeResult> | null = null;

  private healthProbeFn: ((correlationId: string) => Promise<HealthProbeResult>) | null = null;
  private localRuntimeStateGetter: (() => {
    state?: string;
    port?: number;
    lastError?: string | null;
    instanceId?: string | null;
  } | null) | null = null;

  configure(options: {
    healthProbe?: (correlationId: string) => Promise<HealthProbeResult>;
    getLocalRuntimeStatus?: () => {
      state?: string;
      port?: number;
      lastError?: string | null;
      instanceId?: string | null;
    } | null;
  }): void {
    if (options.healthProbe) this.healthProbeFn = options.healthProbe;
    if (options.getLocalRuntimeStatus) this.localRuntimeStateGetter = options.getLocalRuntimeStatus;
  }

  getSnapshot(): BackendReliabilitySnapshot {
    return {
      lifecycleState: this.lifecycleState,
      ready: this.ready,
      reachable: this.reachable,
      bootStartedAtMs: this.bootStartedAtMs,
      readyAtMs: this.readyAtMs,
      startupDurationMs: this.startupDurationMs,
      restartCount: this.restartCount,
      lastRestartAtMs: this.lastRestartAtMs,
      lastRecoveredAtMs: this.lastRecoveredAtMs,
      lastHealthCheckAtMs: this.lastHealthCheckAtMs,
      lastHealthLatencyMs: this.lastHealthLatencyMs,
      runtimeInstanceId: this.runtimeInstanceId,
      lastHeartbeatAtMs: this.lastHeartbeatAtMs,
      restartReason: this.restartReason,
      warningCount: this.warningCount,
      lastWarningMessage: this.lastWarningMessage,
      lastError: this.lastError ? { ...this.lastError } : null,
      diagnostics: this.diagnostics.map((d) => ({ ...d })),
    };
  }

  subscribe(listener: (snap: BackendReliabilitySnapshot) => void): () => void {
    this.listeners.add(listener);
    listener(this.getSnapshot());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(): void {
    const snap = this.getSnapshot();
    this.listeners.forEach((cb) => cb(snap));
  }

  markStarting(bootStartedAtMs?: number | null): void {
    const changed = this.lifecycleState !== 'STARTING' || this.ready;
    this.lifecycleState = 'STARTING';
    this.ready = false;
    if (bootStartedAtMs) this.bootStartedAtMs = bootStartedAtMs;
    else if (!this.bootStartedAtMs) this.bootStartedAtMs = Date.now();
    if (changed) this.emit();
  }

  markRestarting(
    reason?: string,
    meta?: { instanceId?: string | null; restartCount?: number | null }
  ): void {
    const now = Date.now();
    const alreadyRestartingSameInstance =
      this.lifecycleState === 'RESTARTING' &&
      (!meta?.instanceId || meta.instanceId === this.runtimeInstanceId) &&
      this.lastRestartAtMs !== null &&
      now - this.lastRestartAtMs < 4000;

    if (typeof meta?.restartCount === 'number' && meta.restartCount >= 0) {
      this.restartCount = Math.max(this.restartCount, meta.restartCount);
    } else if (!alreadyRestartingSameInstance) {
      this.restartCount += 1;
    }

    this.lastRestartAtMs = now;
    if (meta?.instanceId) {
      this.runtimeInstanceId = meta.instanceId;
    }
    this.restartReason = reason ? sanitizeDiagnosticText(reason, 200) : this.restartReason;
    this.lifecycleState = 'RESTARTING';
    this.ready = false;
    this.reachable = false;

    if (!alreadyRestartingSameInstance) {
      this.recordDiagnostic({
        domain: 'BACKEND',
        category: 'BACKEND_CRASH_OR_RESTART',
        endpoint: '/runtime/lifecycle',
        httpStatus: null,
        correlationId: createCorrelationId('rst'),
        message: reason || 'Runtime Node.js sedang restart.',
        recoveryAction: 'Menunggu runtime kembali READY dan memulihkan koneksi otomatis',
      });
    }
    this.emit();
  }

  markReady(meta?: {
    bootStartedAtMs?: number | null;
    readyAtMs?: number | null;
    startupDurationMs?: number | null;
    latencyMs?: number | null;
    instanceId?: string | null;
    heartbeatAtMs?: number | null;
  }): void {
    const now = Date.now();
    const wasDownOrRestarting =
      this.lifecycleState === 'UNAVAILABLE' ||
      this.lifecycleState === 'ERROR' ||
      this.lifecycleState === 'RESTARTING' ||
      !this.reachable;

    if (meta?.bootStartedAtMs) this.bootStartedAtMs = meta.bootStartedAtMs;
    this.readyAtMs = meta?.readyAtMs ?? this.readyAtMs ?? now;
    if (typeof meta?.startupDurationMs === 'number' && meta.startupDurationMs >= 0) {
      this.startupDurationMs = meta.startupDurationMs;
    } else if (this.bootStartedAtMs && this.readyAtMs >= this.bootStartedAtMs) {
      this.startupDurationMs = this.readyAtMs - this.bootStartedAtMs;
    }
    if (typeof meta?.latencyMs === 'number') {
      this.lastHealthLatencyMs = meta.latencyMs;
    }
    if (meta?.instanceId) {
      this.runtimeInstanceId = meta.instanceId;
    }
    if (typeof meta?.heartbeatAtMs === 'number') {
      this.lastHeartbeatAtMs = meta.heartbeatAtMs;
    }
    this.lastHealthCheckAtMs = now;

    const changed = !this.ready || !this.reachable || this.lifecycleState !== 'READY';
    this.lifecycleState = 'READY';
    this.ready = true;
    this.reachable = true;
    if (wasDownOrRestarting) {
      this.lastRecoveredAtMs = now;
      this.lastError = null;
      this.restartReason = null;
      this.lastBannerDedupeKey = '';
      this.recordDiagnostic({
        domain: 'BACKEND',
        category: 'BACKEND_STARTING',
        endpoint: '/api/health',
        httpStatus: 200,
        correlationId: createCorrelationId('rec'),
        message: 'Backend Node.js kembali siap (READY).',
        recoveryAction: 'Recovered cleanly',
      });
    }
    if (changed || wasDownOrRestarting) {
      this.emit();
    }
  }

  markUnavailable(params: {
    endpoint: string;
    category: ClassifiedErrorCategory;
    httpStatus?: number | null;
    correlationId?: string;
    message: string;
    isFatalError?: boolean;
  }): void {
    const targetState: BackendLifecycleState = params.isFatalError ? 'ERROR' : 'UNAVAILABLE';
    const dedupeKey = `${targetState}|${params.category}|${params.endpoint}|${params.message}`;
    const now = Date.now();
    const isDuplicateSpam =
      this.lastBannerDedupeKey === dedupeKey && now - this.lastBannerDedupeAtMs < 4000;

    this.lifecycleState = targetState;
    this.ready = false;
    this.reachable = false;

    if (!isDuplicateSpam) {
      this.lastBannerDedupeKey = dedupeKey;
      this.lastBannerDedupeAtMs = now;
      this.recordDiagnostic({
        domain: 'BACKEND',
        category: params.category,
        endpoint: params.endpoint,
        httpStatus: params.httpStatus ?? null,
        correlationId: params.correlationId || createCorrelationId('err'),
        message: params.message,
      });
      this.emit();
    }
  }

  recordNonFatalFailure(params: {
    domain: ErrorDomain;
    category: ClassifiedErrorCategory;
    endpoint: string;
    httpStatus?: number | null;
    correlationId?: string;
    message: string;
  }): void {
    this.recordDiagnostic({
      ...params,
      correlationId: params.correlationId || createCorrelationId('nf'),
    });
    this.emit();
  }

  private recordDiagnostic(params: {
    domain: ErrorDomain;
    category: ClassifiedErrorCategory;
    endpoint: string;
    httpStatus?: number | null;
    correlationId: string;
    message: string;
    recoveryAction?: string;
  }): void {
    const ts = Date.now();
    const event: BackendDiagnosticEvent = {
      id: `${ts}-${Math.random().toString(36).slice(2, 7)}`,
      timestampMs: ts,
      localTime: formatLocalDiagnosticTimestamp(ts),
      lifecycleState: this.lifecycleState,
      domain: params.domain,
      category: params.category,
      endpoint: normalizeEndpointPath(params.endpoint) || params.endpoint,
      httpStatus: params.httpStatus ?? null,
      correlationId: params.correlationId,
      message: sanitizeDiagnosticText(params.message),
      recoveryAction: params.recoveryAction,
    };
    if (params.recoveryAction !== 'Recovered cleanly') {
      this.lastError = event;
    }
    this.diagnostics = [event, ...this.diagnostics].slice(0, MAX_DIAGNOSTIC_EVENTS);
  }

  handleLocalRuntimeStatusUpdate(status: {
    state?: string;
    port?: number;
    lastError?: string | null;
    startedAtMs?: number | null;
    readyAtMs?: number | null;
    startupDurationMs?: number | null;
    restartCount?: number | null;
    instanceId?: string | null;
    heartbeatAtMs?: number | null;
    restartReason?: string | null;
    warningCount?: number;
    lastWarningMessage?: string | null;
  }): void {
    if (status.instanceId) {
      this.runtimeInstanceId = status.instanceId;
    }
    if (typeof status.heartbeatAtMs === 'number' && status.heartbeatAtMs > 0) {
      this.lastHeartbeatAtMs = status.heartbeatAtMs;
    }
    if (typeof status.warningCount === 'number') {
      this.warningCount = status.warningCount;
    }
    if (typeof status.lastWarningMessage === 'string' && status.lastWarningMessage) {
      this.lastWarningMessage = sanitizeDiagnosticText(status.lastWarningMessage, 200);
    }

    const state = String(status.state ?? '').toUpperCase();
    if (state === 'EXTRACTING' || state === 'STARTING') {
      this.markStarting(status.startedAtMs);
    } else if (state === 'RESTARTING') {
      this.markRestarting(status.restartReason || status.lastError || undefined, {
        instanceId: status.instanceId,
        restartCount: status.restartCount,
      });
    } else if (state === 'LISTENING' && (status.port ?? 0) > 0) {
      this.markReady({
        bootStartedAtMs: status.startedAtMs ?? this.bootStartedAtMs,
        readyAtMs: status.readyAtMs ?? Date.now(),
        startupDurationMs: status.startupDurationMs ?? null,
        instanceId: status.instanceId ?? null,
        heartbeatAtMs: status.heartbeatAtMs ?? null,
      });
    } else if (state === 'ERROR') {
      this.markUnavailable({
        endpoint: '/runtime/android-node',
        category: 'BACKEND_CRASH_OR_RESTART',
        message: status.lastError || 'Runtime Node.js lokal Android mengalami error.',
        isFatalError: true,
      });
    } else if (state === 'STOPPED') {
      const bootElapsedMs = this.bootStartedAtMs ? Date.now() - this.bootStartedAtMs : 0;
      const withinInitialWarmup = !this.readyAtMs && !status.lastError && bootElapsedMs < 6000;
      if (withinInitialWarmup) {
        this.markStarting(status.startedAtMs);
      } else {
        this.markUnavailable({
          endpoint: '/runtime/android-node',
          category: 'BACKEND_DISCONNECTED',
          message: status.lastError || 'Runtime Node.js lokal Android sedang berhenti.',
          isFatalError: false,
        });
      }
    }
  }

  async waitForReady(options?: {
    timeoutMs?: number;
    forceProbe?: boolean;
  }): Promise<HealthProbeResult> {
    const forceProbe = Boolean(options?.forceProbe);
    if (this.ready && this.reachable && !forceProbe) {
      return {
        ok: true,
        ready: true,
        lifecycleState: 'READY',
        bootStartedAtMs: this.bootStartedAtMs,
        readyAtMs: this.readyAtMs,
        startupDurationMs: this.startupDurationMs,
        instanceId: this.runtimeInstanceId,
        heartbeatAtMs: this.lastHeartbeatAtMs,
      };
    }

    if (this.inFlightReadyWait && !forceProbe) {
      return this.inFlightReadyWait;
    }

    const runner = (async (): Promise<HealthProbeResult> => {
      const timeoutMs = Math.max(500, options?.timeoutMs ?? 8000);
      const deadline = Date.now() + timeoutMs;
      let attempt = 0;
      let lastRes: HealthProbeResult = {
        ok: false,
        ready: false,
        lifecycleState: this.lifecycleState,
      };

      while (Date.now() <= deadline) {
        const localStatus = this.localRuntimeStateGetter?.();
        const localState = String(localStatus?.state ?? '').toUpperCase();
        const hasReachablePort = (localStatus?.port ?? 0) > 0;
        if (localStatus && localState) {
          if (localState === 'ERROR') {
            lastRes = {
              ok: false,
              ready: false,
              lifecycleState: 'ERROR',
              errorCategory: 'BACKEND_CRASH_OR_RESTART',
              errorMessage:
                localStatus.lastError || 'Runtime Node.js lokal Android gagal dimulai.',
            };
            this.markUnavailable({
              endpoint: '/api/health',
              category: 'BACKEND_CRASH_OR_RESTART',
              message: lastRes.errorMessage!,
              isFatalError: true,
            });
            return lastRes;
          }
          if (localState === 'STOPPED') {
            if (!localStatus.lastError && attempt < 4 && Date.now() < deadline) {
              this.markStarting();
              const remaining = deadline - Date.now();
              if (remaining > 0) {
                const waitMs = Math.min(remaining, computeBackoffDelayMs(attempt, 250, 800));
                await new Promise((r) => setTimeout(r, waitMs));
                attempt += 1;
                continue;
              }
            }
            lastRes = {
              ok: false,
              ready: false,
              lifecycleState: 'UNAVAILABLE',
              errorCategory: 'BACKEND_DISCONNECTED',
              errorMessage:
                localStatus.lastError || 'Runtime Node.js lokal Android sedang berhenti.',
            };
            this.markUnavailable({
              endpoint: '/api/health',
              category: 'BACKEND_DISCONNECTED',
              message: lastRes.errorMessage!,
            });
            return lastRes;
          }
          // Skip polling HTTP only while port has not yet bound (or extraction is in progress).
          // Once port > 0, allow /api/health to verify and self-heal lagging RESTARTING/STARTING events.
          if (
            localState === 'EXTRACTING' ||
            ((localState === 'STARTING' || localState === 'RESTARTING') && !hasReachablePort) ||
            !hasReachablePort
          ) {
            if (localState === 'RESTARTING') {
              if (this.lifecycleState !== 'RESTARTING') {
                this.markRestarting(undefined, { instanceId: localStatus.instanceId });
              }
            } else {
              this.markStarting();
            }
            const remaining = deadline - Date.now();
            if (remaining <= 0) break;
            const waitMs = Math.min(remaining, computeBackoffDelayMs(attempt, 250, 1200));
            await new Promise((r) => setTimeout(r, waitMs));
            attempt += 1;
            continue;
          }
        }

        if (!this.healthProbeFn) {
          this.markReady();
          return { ok: true, ready: true, lifecycleState: 'READY' };
        }

        const corrId = createCorrelationId('hlth');
        const probe = await this.healthProbeFn(corrId);
        lastRes = probe;
        if (probe.ok && probe.ready) {
          this.markReady({
            bootStartedAtMs: probe.bootStartedAtMs,
            readyAtMs: probe.readyAtMs,
            startupDurationMs: probe.startupDurationMs,
            latencyMs: probe.latencyMs,
            instanceId: probe.instanceId,
            heartbeatAtMs: probe.heartbeatAtMs,
          });
          return probe;
        }

        const probeState = String(probe.lifecycleState ?? '').toUpperCase();
        if (probeState === 'STARTING' || probeState === 'RESTARTING' || probe.httpStatus === 503) {
          if (probeState === 'RESTARTING') {
            if (this.lifecycleState !== 'RESTARTING') {
              this.markRestarting(undefined, { instanceId: probe.instanceId });
            }
          } else {
            this.markStarting(probe.bootStartedAtMs);
          }
        }

        const remaining = deadline - Date.now();
        if (remaining <= 0) break;
        const delayMs = Math.min(remaining, computeBackoffDelayMs(attempt, 250, 1400));
        await new Promise((r) => setTimeout(r, delayMs));
        attempt += 1;
      }

      const finalMsg =
        lastRes.errorMessage ||
        (this.lifecycleState === 'RESTARTING'
          ? 'Backend Node.js masih memulihkan layanan setelah restart.'
          : 'Backend Node.js belum merespons pemeriksaan kesiapan.');
      const finalCategory: ClassifiedErrorCategory =
        lastRes.errorCategory ??
        (this.lifecycleState === 'RESTARTING'
          ? 'BACKEND_CRASH_OR_RESTART'
          : this.lifecycleState === 'STARTING'
            ? 'BACKEND_STARTING'
            : 'BACKEND_UNREACHABLE');
      this.markUnavailable({
        endpoint: '/api/health',
        category: finalCategory,
        httpStatus: lastRes.httpStatus ?? null,
        message: finalMsg,
      });
      return {
        ...lastRes,
        ok: false,
        ready: false,
        errorCategory: finalCategory,
        errorMessage: finalMsg,
      };
    })().finally(() => {
      this.inFlightReadyWait = null;
    });

    this.inFlightReadyWait = runner;
    return runner;
  }

  resetForTests(): void {
    this.lifecycleState = 'STARTING';
    this.ready = false;
    this.reachable = true;
    this.bootStartedAtMs = Date.now();
    this.readyAtMs = null;
    this.startupDurationMs = null;
    this.restartCount = 0;
    this.lastRestartAtMs = null;
    this.lastRecoveredAtMs = null;
    this.lastHealthCheckAtMs = null;
    this.lastHealthLatencyMs = null;
    this.runtimeInstanceId = null;
    this.lastHeartbeatAtMs = null;
    this.restartReason = null;
    this.warningCount = 0;
    this.lastWarningMessage = null;
    this.lastError = null;
    this.diagnostics = [];
    this.lastBannerDedupeKey = '';
    this.lastBannerDedupeAtMs = 0;
    this.inFlightReadyWait = null;
  }
}

export const backendReliability = new BackendReliabilityController();
