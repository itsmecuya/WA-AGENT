import {
  buildAuthenticatedMediaUrl,
  getApiUrl,
  getAuthHeaders,
  getLocalEmbeddedUnavailableError,
  getLocalRuntimeStatus,
  getSessionToken,
  getWsUrl,
  isLocalEmbeddedAndroidMode,
  isLocalEmbeddedRuntimeReady,
  notifyDashboardTokenInvalid,
  notifyOwnerLocked,
  notifyRemoteTokenInvalid,
  notifyUnauthorized,
  onLocalRuntimeStatusChange,
} from './apiBase';
import {
  backendReliability,
  classifyApiFailure,
  computeBackoffDelayMs,
  createCorrelationId,
  createTimeoutAbortReason,
  CuyaraClassifiedError,
  isIdempotentRequest,
  isLifecycleAbortError,
  isTimeoutAbortError,
  normalizeAbortReason,
  StaleBotContextError,
  type BackendReliabilityController,
} from './backendReliability';
import type {
  AutoReadStoryConfig,
  BotConnectionState,
  BotLogEntry,
  BotRuntimeBridge,
  BotRuntimeInfo,
  CapturedStatusMedia,
  CommandExecutionResult,
  CoreTelemetryEvent,
  MultiBotSnapshot,
  PaginatedContactsQuery,
  PaginatedContactsResponse,
  PaginatedMediaQuery,
  PaginatedMediaResponse,
  PostStoryPayload,
  PostStoryResult,
  ServerAutoResponderRule,
  ServerPluginSnapshot,
  ServerScheduledTask,
  SyncedContact,
} from './autoReadStoryTypes';

const DEFAULT_REQUEST_TIMEOUT_MS = 15_000;
const DEFAULT_READINESS_WAIT_MS = 8_000;
const MAX_IDEMPOTENT_RETRIES = 2;

function appendQueryParam(params: string[], key: string, value: string | number | undefined): void {
  if (value === undefined || value === '') return;
  params.push(`${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`);
}

interface WsSnapshotPayload {
  info: BotRuntimeInfo;
  config: AutoReadStoryConfig;
  qrData: string | null;
  logs: BotLogEntry[];
  contacts: SyncedContact[];
  media: CapturedStatusMedia[];
  botsSnapshot?: MultiBotSnapshot;
  telemetryEvents?: CoreTelemetryEvent[];
}

export interface WebBackendBotBridgeOptions {
  reliability?: BackendReliabilityController;
  maxIdempotentRetries?: number;
  readinessWaitMs?: number;
}

export class WebBackendBotBridge implements BotRuntimeBridge {
  private readonly qrListeners = new Set<(qrData: string | null) => void>();
  private readonly statusListeners = new Set<
    (status: BotConnectionState, info: BotRuntimeInfo) => void
  >();
  private readonly logListeners = new Set<(log: BotLogEntry) => void>();
  private readonly botsListeners = new Set<(snap: MultiBotSnapshot) => void>();
  private readonly telemetryListeners = new Set<(event: CoreTelemetryEvent) => void>();
  private readonly backendStatusListeners = new Set<(reachable: boolean) => void>();
  private readonly wsConnectionListeners = new Set<(connected: boolean) => void>();

  private readonly reliability: BackendReliabilityController;
  private readonly maxIdempotentRetries: number;
  private readonly readinessWaitMs: number;
  private unsubReliability: (() => void) | null = null;
  private unsubRuntimePort: (() => void) | null = null;
  private lastConnectedLocalPort = 0;

  private ws: WebSocket | null = null;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private wsConnectAttempt = 0;
  private wsConnecting = false;
  private disposed = false;
  private cachedLogs: BotLogEntry[] = [];
  private activeBotId = 'default';
  private botContextEpoch = 1;
  private backendReachable = true;
  private wsConnected = false;
  private readonly inFlightGets = new Map<
    string,
    {
      dedupeKey: string;
      botId: string;
      botEpoch: number;
      controller: AbortController;
      promise: Promise<unknown>;
      waiters: number;
      settled: boolean;
      cleanup: () => void;
    }
  >();

  constructor(options?: WebBackendBotBridgeOptions) {
    this.reliability = options?.reliability ?? backendReliability;
    this.maxIdempotentRetries = options?.maxIdempotentRetries ?? MAX_IDEMPOTENT_RETRIES;
    this.readinessWaitMs = options?.readinessWaitMs ?? DEFAULT_READINESS_WAIT_MS;

    this.unsubReliability = this.reliability.subscribe((snap) => {
      this.setBackendReachable(snap.reachable);
    });
    this.unsubRuntimePort = onLocalRuntimeStatusChange((status) => {
      if (this.disposed || !status) return;
      if (status.state === 'LISTENING' && status.port > 0) {
        if (this.lastConnectedLocalPort > 0 && status.port !== this.lastConnectedLocalPort) {
          this.reconnectRealtime();
        }
        this.lastConnectedLocalPort = status.port;
      }
    });

    if (typeof window !== 'undefined') {
      void this.connectWebSocket();
    }
  }

  getReliabilityController(): BackendReliabilityController {
    return this.reliability;
  }

  private closeSocketCleanly(socket: WebSocket | null): void {
    if (!socket) return;
    try {
      socket.onopen = null;
      socket.onmessage = null;
      socket.onclose = null;
      socket.onerror = null;
      socket.close();
    } catch {
      // Ignore
    }
  }

  reconnectRealtime(): void {
    if (this.disposed) return;
    this.cachedLogs = [];
    this.wsConnectAttempt = 0;
    this.setWsConnected(false);
    if (this.reconnectTimer !== null) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.closeSocketCleanly(this.ws);
    this.ws = null;
    void this.connectWebSocket();
  }

  getActiveBotId(): string {
    return this.activeBotId;
  }

  getBotContextEpoch(): number {
    return this.botContextEpoch;
  }

  setActiveBotId(botId: string): void {
    const clean = (botId || 'default').trim() || 'default';
    if (clean === this.activeBotId) return;
    const prevBotId = this.activeBotId;
    this.activeBotId = clean;
    this.botContextEpoch += 1;
    for (const [key, entry] of this.inFlightGets.entries()) {
      if (entry.botId === prevBotId) {
        this.inFlightGets.delete(key);
      }
    }
    this.cachedLogs = [];
    this.wsConnectAttempt = 0;
    this.setWsConnected(false);
    this.qrListeners.forEach((cb) => cb(null));
    if (this.reconnectTimer !== null) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.closeSocketCleanly(this.ws);
    this.ws = null;
    void this.connectWebSocket();
  }

  isBackendReachable(): boolean {
    return this.backendReachable;
  }

  isWsConnected(): boolean {
    return this.wsConnected;
  }

  onBackendReachability(listener: (reachable: boolean) => void): () => void {
    this.backendStatusListeners.add(listener);
    return () => {
      this.backendStatusListeners.delete(listener);
    };
  }

  onWsConnectionChange(listener: (connected: boolean) => void): () => void {
    this.wsConnectionListeners.add(listener);
    listener(this.wsConnected);
    return () => {
      this.wsConnectionListeners.delete(listener);
    };
  }

  onBotsSnapshot(listener: (snap: MultiBotSnapshot) => void): () => void {
    this.botsListeners.add(listener);
    return () => {
      this.botsListeners.delete(listener);
    };
  }

  onTelemetryEvent(listener: (event: CoreTelemetryEvent) => void): () => void {
    this.telemetryListeners.add(listener);
    return () => {
      this.telemetryListeners.delete(listener);
    };
  }

  private setBackendReachable(reachable: boolean): void {
    if (this.backendReachable !== reachable) {
      this.backendReachable = reachable;
      this.backendStatusListeners.forEach((cb) => cb(reachable));
    }
  }

  private setWsConnected(connected: boolean): void {
    if (this.wsConnected !== connected) {
      this.wsConnected = connected;
      this.wsConnectionListeners.forEach((cb) => cb(connected));
    }
  }

  private scheduleWsReconnect(baseDelayMs = 1500): void {
    if (this.disposed || typeof window === 'undefined') return;
    if (this.reconnectTimer !== null) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    const base = computeBackoffDelayMs(this.wsConnectAttempt, baseDelayMs, 8000);
    const isHidden =
      typeof document !== 'undefined' && document.visibilityState === 'hidden';
    const delayMs = isHidden ? Math.max(base, 30_000) : base;
    this.wsConnectAttempt = Math.min(this.wsConnectAttempt + 1, 6);
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      void this.connectWebSocket();
    }, delayMs);
  }

  private async resolveWsTicket(): Promise<{
    okToConnect: boolean;
    ticket: string;
    shouldRetry: boolean;
  }> {
    if (isLocalEmbeddedAndroidMode() && !isLocalEmbeddedRuntimeReady()) {
      const readyRes = await this.reliability.waitForReady({
        timeoutMs: Math.min(this.readinessWaitMs, 4000),
      });
      if (!readyRes.ok) {
        return { okToConnect: false, ticket: '', shouldRetry: true };
      }
    }

    const token = getSessionToken();
    const corrId = createCorrelationId('ws');
    try {
      const statusRes = await fetch(getApiUrl('/api/auth/status'), {
        credentials: 'include',
        headers: {
          'x-cuyara-request-id': corrId,
          ...getAuthHeaders(),
        },
      });
      if (!statusRes.ok) {
        if (statusRes.status === 503 || statusRes.status >= 500) {
          this.reliability.markUnavailable({
            endpoint: '/api/auth/status',
            category: statusRes.status === 503 ? 'BACKEND_STARTING' : 'BACKEND_SERVER_ERROR',
            httpStatus: statusRes.status,
            correlationId: corrId,
            message: 'Backend belum siap untuk stream WebSocket.',
          });
          return { okToConnect: false, ticket: '', shouldRetry: true };
        }
        return { okToConnect: false, ticket: '', shouldRetry: false };
      }
      this.reliability.markReady();
      const status = (await statusRes.json()) as { authEnforced?: boolean; user?: unknown };
      if (!status.authEnforced) {
        return { okToConnect: true, ticket: '', shouldRetry: false };
      }
      if (!token && !status.user) {
        return { okToConnect: false, ticket: '', shouldRetry: false };
      }
      const ticketRes = await fetch(getApiUrl('/api/auth/ws-ticket'), {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'x-cuyara-request-id': corrId,
          ...getAuthHeaders(),
        },
        body: JSON.stringify({ botId: this.activeBotId }),
      });
      if (ticketRes.status === 401) {
        const errBody = (await ticketRes.json().catch(() => null)) as { code?: unknown; error?: unknown } | null;
        const errCode = typeof errBody?.code === 'string' ? errBody.code : '';
        const errMsg = typeof errBody?.error === 'string' ? errBody.error : undefined;
        if (errCode === 'OWNER_LOCKED') {
          notifyOwnerLocked();
        } else if (errCode === 'DASHBOARD_TOKEN_REQUIRED') {
          notifyDashboardTokenInvalid(errMsg);
        } else if (errCode === 'REMOTE_TOKEN_REQUIRED' || errCode === 'REMOTE_TOKEN_INVALID') {
          notifyRemoteTokenInvalid(errMsg);
        } else {
          notifyUnauthorized();
        }
        return { okToConnect: false, ticket: '', shouldRetry: false };
      }
      if (!ticketRes.ok) {
        return {
          okToConnect: false,
          ticket: '',
          shouldRetry: ticketRes.status === 503 || ticketRes.status >= 500,
        };
      }
      const ticketData = (await ticketRes.json()) as { ticket?: string };
      return {
        okToConnect: Boolean(ticketData.ticket),
        ticket: ticketData.ticket ?? '',
        shouldRetry: !ticketData.ticket,
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Koneksi WS gagal.';
      this.reliability.markUnavailable({
        endpoint: '/api/auth/status',
        category: 'BACKEND_UNREACHABLE',
        correlationId: corrId,
        message: msg,
      });
      return { okToConnect: false, ticket: '', shouldRetry: true };
    }
  }

  private async connectWebSocket(): Promise<void> {
    if (this.disposed || typeof window === 'undefined' || this.wsConnecting) return;
    this.wsConnecting = true;
    const targetBotId = this.activeBotId;
    const targetEpoch = this.botContextEpoch;

    try {
      const { okToConnect, ticket, shouldRetry } = await this.resolveWsTicket();
      if (this.disposed || targetEpoch !== this.botContextEpoch || targetBotId !== this.activeBotId) {
        return;
      }
      if (!okToConnect) {
        this.setWsConnected(false);
        if (shouldRetry) {
          this.scheduleWsReconnect(1500);
        }
        return;
      }

      const query = `botId=${encodeURIComponent(targetBotId)}${
        ticket ? `&ticket=${encodeURIComponent(ticket)}` : ''
      }`;
      const wsUrl = getWsUrl(`/ws/bot?${query}`);

      const socket = new WebSocket(wsUrl);
      this.ws = socket;

      socket.onopen = () => {
        if (this.disposed || targetEpoch !== this.botContextEpoch) {
          try {
            socket.close();
          } catch {
            // Ignore
          }
          return;
        }
        const activeLocalStatus = getLocalRuntimeStatus();
        if (activeLocalStatus?.port && activeLocalStatus.port > 0) {
          this.lastConnectedLocalPort = activeLocalStatus.port;
        }
        this.wsConnectAttempt = 0;
        this.reliability.markReady();
        this.setWsConnected(true);
      };

      socket.onmessage = (event) => {
        if (targetEpoch !== this.botContextEpoch) return;
        try {
          const msg = JSON.parse(String(event.data)) as
            | { type: 'snapshot'; botId?: string; data: WsSnapshotPayload }
            | { type: 'status'; botId?: string; data: BotRuntimeInfo }
            | { type: 'qr'; botId?: string; data: string | null }
            | { type: 'log'; botId?: string; data: BotLogEntry }
            | { type: 'telemetry_event'; botId?: string; data: CoreTelemetryEvent }
            | { type: 'bots'; data: MultiBotSnapshot };

          if (msg.type === 'bots') {
            if (msg.data.activeBotId && msg.data.activeBotId !== this.activeBotId) {
              this.setActiveBotId(msg.data.activeBotId);
            }
            this.botsListeners.forEach((cb) => cb(msg.data));
            return;
          }

          if (msg.type === 'telemetry_event') {
            this.telemetryListeners.forEach((cb) => cb(msg.data));
            return;
          }

          if (msg.botId && msg.botId !== this.activeBotId) {
            return;
          }

          if (msg.type === 'snapshot') {
            this.cachedLogs = msg.data.logs ?? [];
            this.qrListeners.forEach((cb) => cb(msg.data.qrData ?? null));
            this.statusListeners.forEach((cb) => cb(msg.data.info.connectionState, msg.data.info));
            if (msg.data.botsSnapshot) {
              this.botsListeners.forEach((cb) => cb(msg.data.botsSnapshot!));
            }
            if (Array.isArray(msg.data.telemetryEvents)) {
              for (let i = msg.data.telemetryEvents.length - 1; i >= 0; i -= 1) {
                this.telemetryListeners.forEach((cb) => cb(msg.data.telemetryEvents![i]));
              }
            }
            for (let i = this.cachedLogs.length - 1; i >= 0; i -= 1) {
              this.logListeners.forEach((cb) => cb(this.cachedLogs[i]));
            }
          } else if (msg.type === 'status') {
            this.statusListeners.forEach((cb) => cb(msg.data.connectionState, msg.data));
          } else if (msg.type === 'qr') {
            this.qrListeners.forEach((cb) => cb(msg.data));
          } else if (msg.type === 'log') {
            this.cachedLogs = [msg.data, ...this.cachedLogs].slice(0, 300);
            this.logListeners.forEach((cb) => cb(msg.data));
          }
        } catch {
          // Ignore malformed frame.
        }
      };

      socket.onclose = (event) => {
        if (this.ws === socket) {
          this.ws = null;
        }
        this.closeSocketCleanly(socket);
        this.setWsConnected(false);
        if (event.code === 4001) {
          const reason = String(event.reason || '').trim();
          if (reason.startsWith('REMOTE_')) {
            const friendly =
              reason === 'REMOTE_TOKEN_ROTATED'
                ? 'Token perangkat remote telah diputar. Masukkan token baru atau lakukan pairing ulang.'
                : reason === 'REMOTE_DISABLED'
                  ? 'Akses Remote Control internet telah dinonaktifkan oleh Owner di HP host.'
                  : 'Akses perangkat remote ini telah dicabut atau kedaluwarsa.';
            notifyRemoteTokenInvalid(friendly);
            return;
          }
          if (reason.startsWith('LAN_') || reason.startsWith('DASHBOARD_')) {
            notifyDashboardTokenInvalid(
              'Token Local Web Dashboard (#DASBOR) tidak valid, kedaluwarsa, atau dicabut.'
            );
            return;
          }
          if (
            reason === 'OWNER_LOCKED' ||
            reason === 'OWNER_PIN_CHANGED' ||
            reason === 'OWNER_PIN_RECOVERED'
          ) {
            notifyOwnerLocked();
            return;
          }
          notifyUnauthorized();
          return;
        }
        if (!this.disposed && targetEpoch === this.botContextEpoch) {
          this.scheduleWsReconnect(2000);
        }
      };

      socket.onerror = () => {
        this.setWsConnected(false);
        if (this.ws === socket) {
          this.ws = null;
        }
        this.closeSocketCleanly(socket);
        if (!this.disposed && targetEpoch === this.botContextEpoch) {
          this.scheduleWsReconnect(2000);
        }
      };
    } catch {
      this.setWsConnected(false);
      if (!this.disposed) {
        this.scheduleWsReconnect(2000);
      }
    } finally {
      this.wsConnecting = false;
    }
  }

  dispose(): void {
    this.disposed = true;
    const disposeReason = normalizeAbortReason('WebBackendBotBridge disposed');
    for (const [key, entry] of this.inFlightGets.entries()) {
      if (!entry.controller.signal.aborted) {
        entry.controller.abort(disposeReason);
      }
      this.inFlightGets.delete(key);
    }
    this.setWsConnected(false);
    if (this.reconnectTimer !== null) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.unsubReliability?.();
    this.unsubReliability = null;
    this.unsubRuntimePort?.();
    this.unsubRuntimePort = null;
    this.closeSocketCleanly(this.ws);
    this.ws = null;
    this.qrListeners.clear();
    this.statusListeners.clear();
    this.logListeners.clear();
    this.botsListeners.clear();
    this.telemetryListeners.clear();
    this.backendStatusListeners.clear();
    this.wsConnectionListeners.clear();
  }

  private withBotQuery(url: string, botId: string): string {
    const sep = url.includes('?') ? '&' : '?';
    return `${url}${sep}botId=${encodeURIComponent(botId)}`;
  }

  private async sleepWithAbort(ms: number, signal?: AbortSignal): Promise<void> {
    if (signal?.aborted) {
      throw normalizeAbortReason(signal.reason, 'Permintaan dibatalkan sebelum retry.');
    }
    await new Promise<void>((resolve, reject) => {
      const onAbort = () => {
        clearTimeout(timer);
        reject(normalizeAbortReason(signal?.reason, 'Permintaan dibatalkan saat menunggu retry.'));
      };
      const timer = setTimeout(() => {
        signal?.removeEventListener('abort', onAbort);
        resolve();
      }, ms);
      signal?.addEventListener('abort', onAbort, { once: true });
    });
  }

  private async awaitSharedGet<T>(
    entry: {
      dedupeKey: string;
      controller: AbortController;
      promise: Promise<unknown>;
      waiters: number;
      settled: boolean;
      cleanup: () => void;
    },
    externalSignal?: AbortSignal
  ): Promise<T> {
    if (externalSignal?.aborted) {
      throw normalizeAbortReason(externalSignal.reason, 'Permintaan dibatalkan oleh pemanggil.');
    }
    entry.waiters += 1;
    if (!externalSignal) {
      try {
        return (await entry.promise) as T;
      } finally {
        entry.waiters = Math.max(0, entry.waiters - 1);
        entry.cleanup();
      }
    }

    return await new Promise<T>((resolve, reject) => {
      let settled = false;
      const onExternalAbort = () => {
        if (settled) return;
        settled = true;
        externalSignal.removeEventListener('abort', onExternalAbort);
        entry.waiters = Math.max(0, entry.waiters - 1);
        const abortErr = normalizeAbortReason(
          externalSignal.reason,
          'Permintaan dibatalkan karena perubahan lifecycle.'
        );
        if (entry.waiters <= 0 && !entry.controller.signal.aborted) {
          entry.controller.abort(abortErr);
        }
        entry.cleanup();
        reject(abortErr);
      };
      externalSignal.addEventListener('abort', onExternalAbort, { once: true });
      entry.promise.then(
        (value) => {
          if (settled) return;
          settled = true;
          externalSignal.removeEventListener('abort', onExternalAbort);
          entry.waiters = Math.max(0, entry.waiters - 1);
          entry.cleanup();
          resolve(value as T);
        },
        (err) => {
          if (settled) return;
          settled = true;
          externalSignal.removeEventListener('abort', onExternalAbort);
          entry.waiters = Math.max(0, entry.waiters - 1);
          entry.cleanup();
          reject(err);
        }
      );
    });
  }

  private async executeRequestAttempts<T>(params: {
    url: string;
    fetchInit: RequestInit;
    requestBotId: string;
    requestEpoch: number;
    allowRetry: boolean;
    timeoutMs: number;
    lifecycleSignal?: AbortSignal;
  }): Promise<T> {
    const { url, fetchInit, requestBotId, requestEpoch, allowRetry, timeoutMs, lifecycleSignal } = params;
    const maxAttempts = allowRetry ? 1 + this.maxIdempotentRetries : 1;

    for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
      if (lifecycleSignal?.aborted) {
        throw normalizeAbortReason(lifecycleSignal.reason, 'Permintaan dibatalkan oleh pemanggil.');
      }
      if (requestEpoch !== this.botContextEpoch || requestBotId !== this.activeBotId) {
        throw new StaleBotContextError(requestBotId, this.activeBotId);
      }

      const correlationId = createCorrelationId('api');
      const controller = new AbortController();
      let timedOut = false;

      const onLifecycleAbort = () => {
        controller.abort(
          normalizeAbortReason(
            lifecycleSignal?.reason,
            'Permintaan dibatalkan karena perubahan lifecycle.'
          )
        );
      };
      lifecycleSignal?.addEventListener('abort', onLifecycleAbort, { once: true });

      const timer =
        timeoutMs > 0
          ? setTimeout(() => {
              timedOut = true;
              controller.abort(createTimeoutAbortReason(url, timeoutMs));
            }, timeoutMs)
          : null;

      try {
        const res = await fetch(getApiUrl(this.withBotQuery(url, requestBotId)), {
          ...fetchInit,
          credentials: fetchInit.credentials ?? 'include',
          signal: controller.signal,
          headers: {
            'Content-Type': 'application/json',
            'x-bot-id': requestBotId,
            'x-cuyara-request-id': correlationId,
            ...getAuthHeaders(),
            ...(fetchInit.headers ?? {}),
          },
        });

        const text = await res.text();
        let parsed: Record<string, unknown> = {};
        try {
          parsed = text ? (JSON.parse(text) as Record<string, unknown>) : {};
        } catch {
          parsed = { error: text };
        }

        // Reject stale responses from a previously selected botId before touching state
        if (requestEpoch !== this.botContextEpoch || requestBotId !== this.activeBotId) {
          throw new StaleBotContextError(requestBotId, this.activeBotId);
        }

        if (!res.ok) {
          const errCode = typeof parsed.code === 'string' ? parsed.code : '';
          const errDomainHint = typeof parsed.errorDomain === 'string' ? parsed.errorDomain : '';
          const rawErrMsg = typeof parsed.error === 'string' ? parsed.error : `HTTP ${res.status}`;

          const classified = classifyApiFailure({
            endpoint: url,
            httpStatus: res.status,
            code: errCode,
            errorDomain: errDomainHint,
            message: rawErrMsg,
            localRuntimeState: getLocalRuntimeStatus()?.state ?? null,
            correlationId,
          });

          if (res.status === 401 && classified.domain === 'AUTH') {
            if (errCode === 'OWNER_LOCKED') {
              notifyOwnerLocked();
            } else if (errCode === 'DASHBOARD_TOKEN_REQUIRED') {
              notifyDashboardTokenInvalid(rawErrMsg);
            } else if (errCode === 'REMOTE_TOKEN_REQUIRED' || errCode === 'REMOTE_TOKEN_INVALID') {
              notifyRemoteTokenInvalid(rawErrMsg);
            } else {
              notifyUnauthorized();
            }
          } else if (res.status === 403 && errCode === 'REMOTE_DISABLED') {
            notifyRemoteTokenInvalid(rawErrMsg);
          }

          if (classified.domain === 'BACKEND' && classified.affectsBackendReachability) {
            this.reliability.markUnavailable({
              endpoint: url,
              category: classified.category,
              httpStatus: res.status,
              correlationId,
              message: classified.userMessage,
            });
          } else {
            this.reliability.recordNonFatalFailure({
              domain: classified.domain,
              category: classified.category,
              endpoint: url,
              httpStatus: res.status,
              correlationId,
              message: classified.userMessage,
            });
          }

          if (allowRetry && classified.retryable && attempt + 1 < maxAttempts) {
            const backoffMs = computeBackoffDelayMs(attempt, 350, 2200);
            await this.sleepWithAbort(backoffMs, lifecycleSignal);
            continue;
          }

          throw new CuyaraClassifiedError({
            message: classified.userMessage,
            domain: classified.domain,
            category: classified.category,
            httpStatus: res.status,
            code: errCode || classified.category,
            correlationId,
            retryable: classified.retryable,
            endpoint: url,
          });
        }

        this.reliability.markReady();
        return parsed as unknown as T;
      } catch (err) {
        if (err instanceof StaleBotContextError || err instanceof CuyaraClassifiedError) {
          throw err;
        }
        if (requestEpoch !== this.botContextEpoch || requestBotId !== this.activeBotId) {
          throw new StaleBotContextError(requestBotId, this.activeBotId);
        }
        const abortedByCaller =
          !timedOut &&
          (Boolean(lifecycleSignal?.aborted) ||
            isLifecycleAbortError(controller.signal.reason) ||
            isLifecycleAbortError(err));
        if (abortedByCaller) {
          throw normalizeAbortReason(
            lifecycleSignal?.aborted ? lifecycleSignal.reason : err,
            'Permintaan dibatalkan karena perubahan lifecycle.'
          );
        }

        const effectiveTimeout =
          timedOut || isTimeoutAbortError(controller.signal.reason) || isTimeoutAbortError(err);
        const isNetworkErr = !effectiveTimeout && err instanceof TypeError;
        const errMessage = effectiveTimeout
          ? createTimeoutAbortReason(url, timeoutMs).message
          : err instanceof Error
            ? err.message
            : undefined;
        const classified = classifyApiFailure({
          endpoint: url,
          timedOut: effectiveTimeout,
          networkError: isNetworkErr,
          message: errMessage,
          localRuntimeState: getLocalRuntimeStatus()?.state ?? null,
          correlationId,
        });

        if (classified.affectsBackendReachability) {
          this.reliability.markUnavailable({
            endpoint: url,
            category: classified.category,
            httpStatus: null,
            correlationId,
            message: classified.userMessage,
          });
        } else {
          this.reliability.recordNonFatalFailure({
            domain: classified.domain,
            category: classified.category,
            endpoint: url,
            httpStatus: null,
            correlationId,
            message: classified.userMessage,
          });
        }

        if (allowRetry && classified.retryable && attempt + 1 < maxAttempts) {
          const backoffMs = computeBackoffDelayMs(attempt, 350, 2200);
          await this.sleepWithAbort(backoffMs, lifecycleSignal);
          continue;
        }

        throw new CuyaraClassifiedError({
          message: classified.userMessage,
          domain: classified.domain,
          category: classified.category,
          httpStatus: null,
          code: classified.category,
          correlationId,
          retryable: classified.retryable,
          endpoint: url,
        });
      } finally {
        if (timer) clearTimeout(timer);
        lifecycleSignal?.removeEventListener('abort', onLifecycleAbort);
      }
    }

    throw new CuyaraClassifiedError({
      message: 'Permintaan gagal setelah beberapa kali percobaan.',
      domain: 'BACKEND',
      category: 'BACKEND_UNREACHABLE',
      endpoint: url,
    });
  }

  private async requestJson<T>(
    url: string,
    init?: RequestInit & { timeoutMs?: number; idempotent?: boolean; skipReadinessGate?: boolean }
  ): Promise<T> {
    const {
      timeoutMs = DEFAULT_REQUEST_TIMEOUT_MS,
      signal: externalSignal,
      idempotent: explicitIdempotent,
      skipReadinessGate,
      ...fetchInit
    } = init ?? {};

    if (externalSignal?.aborted) {
      throw normalizeAbortReason(externalSignal.reason, 'Permintaan dibatalkan sebelum dikirim.');
    }

    const requestBotId = this.activeBotId;
    const requestEpoch = this.botContextEpoch;
    const method = String(fetchInit.method ?? 'GET').toUpperCase();
    const allowRetry = isIdempotentRequest(method, url, explicitIdempotent);

    if (!skipReadinessGate) {
      const snap = this.reliability.getSnapshot();
      if (!snap.ready || (isLocalEmbeddedAndroidMode() && !isLocalEmbeddedRuntimeReady())) {
        const probe = await this.reliability.waitForReady({ timeoutMs: this.readinessWaitMs });
        if (!probe.ok) {
          const msg = isLocalEmbeddedAndroidMode()
            ? getLocalEmbeddedUnavailableError().message
            : probe.errorMessage || 'Backend Node.js belum siap menerima permintaan.';
          throw new CuyaraClassifiedError({
            message: msg,
            domain: 'BACKEND',
            category: probe.errorCategory ?? 'BACKEND_STARTING',
            httpStatus: probe.httpStatus ?? null,
            retryable: true,
            endpoint: url,
          });
        }
        if (externalSignal?.aborted) {
          throw normalizeAbortReason(
            externalSignal.reason,
            'Permintaan dibatalkan saat menunggu backend siap.'
          );
        }
      }
    }

    const canDeduplicateGet =
      method === 'GET' &&
      fetchInit.body === undefined &&
      !fetchInit.headers;

    if (canDeduplicateGet) {
      const tokenKey = getSessionToken() ?? '';
      const dedupeKey = `${requestBotId}::${requestEpoch}::${tokenKey}::${timeoutMs}::${url}`;
      const existing = this.inFlightGets.get(dedupeKey);
      if (existing && !existing.settled && !existing.controller.signal.aborted) {
        return this.awaitSharedGet<T>(existing, externalSignal ?? undefined);
      }

      const sharedController = new AbortController();
      const entry = {
        dedupeKey,
        botId: requestBotId,
        botEpoch: requestEpoch,
        controller: sharedController,
        promise: Promise.resolve(undefined as unknown),
        waiters: 0,
        settled: false,
        cleanup: () => {
          if (entry.settled || (entry.waiters <= 0 && entry.controller.signal.aborted)) {
            if (this.inFlightGets.get(dedupeKey) === entry) {
              this.inFlightGets.delete(dedupeKey);
            }
          }
        },
      };
      entry.promise = this.executeRequestAttempts<T>({
        url,
        fetchInit,
        requestBotId,
        requestEpoch,
        allowRetry,
        timeoutMs,
        lifecycleSignal: sharedController.signal,
      }).finally(() => {
        entry.settled = true;
        if (this.inFlightGets.get(dedupeKey) === entry) {
          this.inFlightGets.delete(dedupeKey);
        }
      });
      this.inFlightGets.set(dedupeKey, entry);
      return this.awaitSharedGet<T>(entry, externalSignal ?? undefined);
    }

    return this.executeRequestAttempts<T>({
      url,
      fetchInit,
      requestBotId,
      requestEpoch,
      allowRetry,
      timeoutMs,
      lifecycleSignal: externalSignal ?? undefined,
    });
  }

  async startBot(): Promise<void> {
    const info = await this.requestJson<BotRuntimeInfo>('/api/bot/start', { method: 'POST' });
    this.statusListeners.forEach((cb) => cb(info.connectionState, info));
  }

  async requestQrPairing(isRefresh = false): Promise<BotRuntimeInfo> {
    const endpoint = isRefresh ? '/api/bot/qr/refresh' : '/api/bot/qr/request';
    const info = await this.requestJson<BotRuntimeInfo>(endpoint, { method: 'POST' });
    this.qrListeners.forEach((cb) => cb(info.lastQrData));
    this.statusListeners.forEach((cb) => cb(info.connectionState, info));
    return info;
  }

  async stopBot(): Promise<void> {
    const info = await this.requestJson<BotRuntimeInfo>('/api/bot/stop', { method: 'POST' });
    this.qrListeners.forEach((cb) => cb(null));
    this.statusListeners.forEach((cb) => cb(info.connectionState, info));
  }

  async reconnectBot(): Promise<void> {
    const info = await this.requestJson<BotRuntimeInfo>('/api/bot/reconnect', { method: 'POST' });
    this.statusListeners.forEach((cb) => cb(info.connectionState, info));
  }

  async requestPairingCode(phoneNumber: string): Promise<string> {
    const res = await this.requestJson<{ code: string; info: BotRuntimeInfo }>(
      '/api/bot/pairing-code',
      {
        method: 'POST',
        timeoutMs: 60_000,
        idempotent: false,
        body: JSON.stringify({ phoneNumber }),
      }
    );
    this.qrListeners.forEach((cb) => cb(null));
    this.statusListeners.forEach((cb) => cb(res.info.connectionState, res.info));
    return res.code;
  }

  receiveQr(listener: (qrData: string | null) => void): () => void {
    this.qrListeners.add(listener);
    return () => {
      this.qrListeners.delete(listener);
    };
  }

  receiveConnectionStatus(
    listener: (status: BotConnectionState, info: BotRuntimeInfo) => void
  ): () => void {
    this.statusListeners.add(listener);
    return () => {
      this.statusListeners.delete(listener);
    };
  }

  receiveBotLog(listener: (log: BotLogEntry) => void): () => void {
    this.logListeners.add(listener);
    return () => {
      this.logListeners.delete(listener);
    };
  }

  async updateBotConfig(patch: Partial<AutoReadStoryConfig>): Promise<AutoReadStoryConfig> {
    return this.requestJson<AutoReadStoryConfig>('/api/bot/config', {
      method: 'PUT',
      body: JSON.stringify(patch),
    });
  }

  async getBotConfig(): Promise<AutoReadStoryConfig> {
    return this.requestJson<AutoReadStoryConfig>('/api/bot/config');
  }

  async getContacts(): Promise<SyncedContact[]> {
    return this.requestJson<SyncedContact[]>('/api/bot/contacts');
  }

  getContactsPage = async (
    query: PaginatedContactsQuery = {},
    signal?: AbortSignal
  ): Promise<PaginatedContactsResponse> => {
    const params = ['paginated=1'];
    appendQueryParam(params, 'limit', query.limit);
    appendQueryParam(params, 'offset', query.offset);
    appendQueryParam(params, 'q', query.q?.trim());
    if (query.group && query.group !== 'ALL') {
      appendQueryParam(params, 'group', query.group);
    }
    if (query.letter) {
      appendQueryParam(params, 'letter', query.letter.trim().toUpperCase());
    }
    return this.requestJson<PaginatedContactsResponse>(`/api/bot/contacts?${params.join('&')}`, {
      signal,
    });
  };

  async getBotInfo(): Promise<BotRuntimeInfo> {
    return this.requestJson<BotRuntimeInfo>('/api/bot/info');
  }

  async syncContacts(): Promise<SyncedContact[]> {
    return this.requestJson<SyncedContact[]>('/api/bot/contacts/sync', { method: 'POST' });
  }

  async deleteSession(): Promise<void> {
    const info = await this.requestJson<BotRuntimeInfo>('/api/bot/session', { method: 'DELETE' });
    this.qrListeners.forEach((cb) => cb(null));
    this.statusListeners.forEach((cb) => cb(info.connectionState, info));
  }

  async postStory(payload: PostStoryPayload): Promise<PostStoryResult> {
    return this.requestJson<PostStoryResult>('/api/bot/story', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  async executeBotCommand(commandText: string): Promise<CommandExecutionResult> {
    return this.requestJson<CommandExecutionResult>('/api/bot/commands/execute', {
      method: 'POST',
      body: JSON.stringify({ commandText }),
    });
  }

  async getCapturedMedia(): Promise<CapturedStatusMedia[]> {
    return this.requestJson<CapturedStatusMedia[]>('/api/bot/media');
  }

  getCapturedMediaPage = async (
    query: PaginatedMediaQuery = {},
    signal?: AbortSignal
  ): Promise<PaginatedMediaResponse> => {
    const params = ['paginated=1'];
    appendQueryParam(params, 'limit', query.limit);
    appendQueryParam(params, 'offset', query.offset);
    appendQueryParam(params, 'q', query.q?.trim());
    if (query.kind && query.kind !== 'ALL') {
      appendQueryParam(params, 'kind', query.kind);
    }
    if (query.source && query.source !== 'ALL') {
      appendQueryParam(params, 'source', query.source);
    }
    return this.requestJson<PaginatedMediaResponse>(`/api/bot/media?${params.join('&')}`, {
      signal,
    });
  };

  getMediaFileUrl = (mediaId: string, download = false): string => {
    const cleanId = typeof mediaId === 'string' ? mediaId.trim() : '';
    if (!cleanId) return '';
    const encoded = encodeURIComponent(cleanId);
    return buildAuthenticatedMediaUrl(`/api/bot/media/${encoded}/file`, {
      download,
      botId: this.activeBotId,
    });
  };

  getMediaThumbnailUrl = (mediaId: string, width = 320): string => {
    const cleanId = typeof mediaId === 'string' ? mediaId.trim() : '';
    if (!cleanId) return '';
    const encoded = encodeURIComponent(cleanId);
    const safeWidth = Number.isFinite(width) ? Math.min(640, Math.max(120, Math.floor(width))) : 320;
    return buildAuthenticatedMediaUrl(`/api/bot/media/${encoded}/thumb?w=${safeWidth}`, {
      botId: this.activeBotId,
    });
  };

  async getPlugins(): Promise<ServerPluginSnapshot> {
    return this.requestJson<ServerPluginSnapshot>('/api/bot/plugins');
  }

  async upsertAutoResponder(
    rule: Omit<ServerAutoResponderRule, 'id' | 'hitCount' | 'lastTriggeredAtMs'> & { id?: string }
  ): Promise<ServerPluginSnapshot> {
    return this.requestJson<ServerPluginSnapshot>('/api/bot/plugins/responder', {
      method: 'POST',
      body: JSON.stringify(rule),
    });
  }

  async deleteAutoResponder(id: string): Promise<ServerPluginSnapshot> {
    return this.requestJson<ServerPluginSnapshot>(
      `/api/bot/plugins/responder/${encodeURIComponent(id)}`,
      { method: 'DELETE' }
    );
  }

  async upsertScheduledTask(
    task: Omit<ServerScheduledTask, 'id' | 'lastExecutedAtMs' | 'lastResultNote'> & { id?: string }
  ): Promise<ServerPluginSnapshot> {
    return this.requestJson<ServerPluginSnapshot>('/api/bot/plugins/scheduler', {
      method: 'POST',
      body: JSON.stringify(task),
    });
  }

  async deleteScheduledTask(id: string): Promise<ServerPluginSnapshot> {
    return this.requestJson<ServerPluginSnapshot>(
      `/api/bot/plugins/scheduler/${encodeURIComponent(id)}`,
      { method: 'DELETE' }
    );
  }

  async getLogs(): Promise<BotLogEntry[]> {
    const list = await this.requestJson<BotLogEntry[]>('/api/bot/logs');
    this.cachedLogs = list;
    return list;
  }

  async clearLogs(): Promise<void> {
    await this.requestJson('/api/bot/logs', { method: 'DELETE' });
    this.cachedLogs = [];
  }
}
