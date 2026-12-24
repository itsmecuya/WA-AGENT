import crypto from 'node:crypto';
import http from 'node:http';
import { WebSocket } from 'ws';
import {
  CANONICAL_REMOTE_RELAY_URL,
  sanitizeRemoteTextForBrowser,
  validateStrictRemoteHostId,
  type RemoteControlManager,
} from './remoteControlManager.ts';
import { sanitizeLogText } from './logger.ts';

const INITIAL_BACKOFF_MS = 1_500;
const MAX_BACKOFF_MS = 120_000;
const HEARTBEAT_INTERVAL_MS = 45_000;
const PONG_TIMEOUT_MS = 15_000;
const REGISTER_ACK_TIMEOUT_MS = 10_000;
const TOKEN_REFRESH_MARGIN_MS = 5 * 60_000;
const PROVISION_TIMEOUT_MS = 10_000;
const MAX_HTTP_RESPONSE_BYTES = 8 * 1024 * 1024;
const MAX_RELAY_BODY_BYTES = 8 * 1024 * 1024;
const CHUNK_THRESHOLD_B64_CHARS = 520_000;
const CHUNK_B64_SIZE = 440_000;
const MAX_PENDING_WS_FRAMES_PER_STREAM = 64;
const MAX_PENDING_WS_BYTES_PER_STREAM = 512 * 1024;

interface ChunkedHttpRequestBuffer {
  method: string;
  path: string;
  headers: Record<string, unknown>;
  clientIp: string;
  chunks: string[];
  totalB64Len: number;
}

interface PendingLocalWsEntry {
  frames: Array<{ data: Buffer | string; isBinary: boolean }>;
  bytes: number;
  closeFrame?: { code: number; reason: string };
}

export interface RemoteTunnelClientOptions {
  remoteManager: RemoteControlManager;
  getLocalPort: () => number;
  internalTunnelSecret: string;
  onTelemetryEvent?: (event: {
    eventType: string;
    message: string;
    severity?: 'INFO' | 'WARN' | 'ERROR';
    outcome?: 'SUCCESS' | 'FAILED' | 'INFO';
  }) => void;
}

function normalizeRelayBasePathname(pathname: string): string {
  return pathname
    .replace(/\/ws\/relay-host\/?$/i, '')
    .replace(/\/api\/relay\/(?:provision|rotate)\/?$/i, '')
    .replace(/\/remote\/[^/]+(?:\/.*)?$/i, '')
    .replace(/\/+$/, '');
}

export function toRelayWsUrl(rawUrl: string, hostId?: string): string {
  const parsed = new URL(rawUrl.trim());
  const wsProto =
    parsed.protocol === 'https:'
      ? 'wss:'
      : parsed.protocol === 'http:'
        ? 'ws:'
        : parsed.protocol;
  const basePath = normalizeRelayBasePathname(parsed.pathname);
  const pathname = `${basePath}/ws/relay-host`;
  const params = new URLSearchParams(parsed.search);
  params.delete('secret');
  if (hostId !== undefined) {
    const hostCheck = validateStrictRemoteHostId(hostId);
    if (!hostCheck.ok) {
      throw new Error(hostCheck.message);
    }
    params.set('hostId', hostCheck.hostId);
  }
  const qs = params.toString();
  return `${wsProto}//${parsed.host}${pathname}${qs ? `?${qs}` : ''}`;
}

export function toRelayApiUrl(
  rawUrl: string,
  endpointPath: '/api/relay/provision' | '/api/relay/rotate',
  hostId?: string
): string {
  const parsed = new URL(rawUrl.trim());
  const httpProto =
    parsed.protocol === 'wss:'
      ? 'https:'
      : parsed.protocol === 'ws:'
        ? 'http:'
        : parsed.protocol;
  const basePath = normalizeRelayBasePathname(parsed.pathname);
  const url = new URL(`${httpProto}//${parsed.host}${basePath}${endpointPath}`);
  if (hostId !== undefined) {
    const hostCheck = validateStrictRemoteHostId(hostId);
    if (!hostCheck.ok) {
      throw new Error(hostCheck.message);
    }
    url.searchParams.set('hostId', hostCheck.hostId);
  }
  return url.toString();
}

export class RemoteTunnelClient {
  private readonly remoteManager: RemoteControlManager;
  private readonly getLocalPort: () => number;
  private readonly internalTunnelSecret: string;
  private readonly onTelemetryEvent?: RemoteTunnelClientOptions['onTelemetryEvent'];

  private socket: WebSocket | null = null;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private tokenRefreshTimer: ReturnType<typeof setTimeout> | null = null;
  private registerAckTimer: ReturnType<typeof setTimeout> | null = null;
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  private pongTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly localWsStreams = new Map<string, WebSocket>();
  private readonly pendingLocalWsFrames = new Map<string, PendingLocalWsEntry>();
  private readonly pendingChunkedRequests = new Map<string, ChunkedHttpRequestBuffer>();
  private stopped = false;
  private networkOnline = true;
  private lastTransportSignature: string | null = null;
  private lastConfigSignature: string | null = null;
  private permanentAuthError: string | null = null;
  private awaitingPong = false;
  private lastPingSentAtMs = 0;
  private connectAttemptSeq = 0;
  private backoffAttempt = 0;
  private activeHttpRequests = 0;
  private connectInFlight = false;
  private rotationInFlight = false;

  constructor(options: RemoteTunnelClientOptions) {
    this.remoteManager = options.remoteManager;
    this.getLocalPort = options.getLocalPort;
    this.internalTunnelSecret = options.internalTunnelSecret;
    this.onTelemetryEvent = options.onTelemetryEvent;
  }

  start(): void {
    this.stopped = false;
    this.syncWithConfig();
  }

  private buildConfigSignature(): string {
    const cfg = this.remoteManager.getInternalRelayConfig();
    const identity = this.remoteManager.getHostIdentityMaterial();
    const secretDigest = cfg.relaySecret
      ? crypto.createHash('sha256').update(cfg.relaySecret).digest('hex').slice(0, 12)
      : '';
    return `${cfg.enabled}|${cfg.mode}|${cfg.relayUrl}|${cfg.hostId}|${cfg.hostLabel}|${identity.credentialVersion}|${identity.credentialFingerprint ?? ''}|${secretDigest}`;
  }

  syncWithConfig(): void {
    if (this.rotationInFlight) return;
    const cfg = this.remoteManager.getInternalRelayConfig();
    const nextConfigSig = this.buildConfigSignature();
    const configChanged =
      this.lastConfigSignature !== null && this.lastConfigSignature !== nextConfigSig;
    this.lastConfigSignature = nextConfigSig;

    if (configChanged) {
      this.permanentAuthError = null;
      this.backoffAttempt = 0;
    }

    if (this.stopped || !cfg.enabled || cfg.mode !== 'RELAY_TUNNEL' || !cfg.relayUrl) {
      const disabledByOwner = !cfg.enabled || cfg.mode === 'DISABLED';
      this.teardownSocketOnly(disabledByOwner);
      this.clearReconnectTimer();
      this.permanentAuthError = null;
      if (disabledByOwner) {
        this.remoteManager.updateTunnelTelemetry({
          state: 'DISABLED',
          connected: false,
          connectedSinceMs: null,
          nextRetryDelayMs: null,
          lastError: null,
        });
      }
      return;
    }

    if (!this.networkOnline) {
      this.teardownSocketOnly();
      this.clearReconnectTimer();
      this.remoteManager.updateTunnelTelemetry({
        state: 'DISCONNECTED',
        connected: false,
        connectedSinceMs: null,
        nextRetryDelayMs: null,
        lastError: 'Jaringan HP host sedang offline — tunnel menunggu internet.',
      });
      return;
    }

    if (
      !configChanged &&
      this.socket &&
      (this.socket.readyState === WebSocket.OPEN || this.socket.readyState === WebSocket.CONNECTING)
    ) {
      return;
    }

    if (configChanged) {
      this.clearReconnectTimer();
      this.teardownSocketOnly();
    }
    this.connectNow();
  }

  reconnectNow(): void {
    this.clearReconnectTimer();
    this.teardownSocketOnly();
    this.backoffAttempt = 0;
    this.permanentAuthError = null;
    const cfg = this.remoteManager.getInternalRelayConfig();
    if (this.stopped || !cfg.enabled || cfg.mode !== 'RELAY_TUNNEL' || !cfg.relayUrl) return;
    if (!this.networkOnline) {
      this.remoteManager.updateTunnelTelemetry({
        state: 'DISCONNECTED',
        connected: false,
        connectedSinceMs: null,
        nextRetryDelayMs: null,
        lastError: 'Jaringan HP host sedang offline — tunnel menunggu internet.',
      });
      return;
    }
    this.connectNow();
  }

  onNetworkStateChange(state: { online: boolean; transport?: string; reason?: string }): void {
    const prevOnline = this.networkOnline;
    this.networkOnline = Boolean(state.online);
    const transportSig = String(state.transport || (this.networkOnline ? 'ONLINE' : 'NONE'))
      .trim()
      .toUpperCase();
    const transportChanged =
      this.lastTransportSignature !== null && this.lastTransportSignature !== transportSig;
    this.lastTransportSignature = transportSig;

    const cfg = this.remoteManager.getInternalRelayConfig();
    if (this.stopped || !cfg.enabled || cfg.mode !== 'RELAY_TUNNEL' || !cfg.relayUrl) {
      return;
    }

    if (!this.networkOnline) {
      const wasActive = Boolean(this.socket || this.reconnectTimer);
      this.clearReconnectTimer();
      this.teardownSocketOnly();
      this.remoteManager.updateTunnelTelemetry({
        state: 'DISCONNECTED',
        connected: false,
        connectedSinceMs: null,
        nextRetryDelayMs: null,
        lastError: 'Jaringan HP host offline — tunnel dijeda untuk hemat baterai & kuota.',
      });
      if (prevOnline || wasActive) {
        this.onTelemetryEvent?.({
          eventType: 'REMOTE_TUNNEL_PAUSED_OFFLINE',
          message: `Tunnel remote dijeda karena jaringan HP host offline (${state.reason || transportSig}).`,
          severity: 'INFO',
          outcome: 'INFO',
        });
      }
      return;
    }

    // Online: do not burn retries if auth credentials were permanently rejected until config/manual reconnect
    if (this.permanentAuthError) return;

    const socketHealthy = Boolean(this.socket && this.socket.readyState === WebSocket.OPEN);
    if (!socketHealthy || transportChanged || this.awaitingPong || !prevOnline) {
      this.onTelemetryEvent?.({
        eventType: 'REMOTE_TUNNEL_NETWORK_RECOVERY',
        message: `Jaringan HP host pulih (${transportSig}); menyambungkan ulang tunnel remote.`,
        severity: 'INFO',
        outcome: 'INFO',
      });
      this.reconnectNow();
    }
  }

  onNetworkRecovered(): void {
    this.onNetworkStateChange({
      online: true,
      transport: this.lastTransportSignature || 'ONLINE',
      reason: 'network_recovered',
    });
  }

  stop(): void {
    this.stopped = true;
    this.permanentAuthError = null;
    this.clearReconnectTimer();
    this.clearTokenRefreshTimer();
    this.teardownSocketOnly();
    this.remoteManager.updateTunnelTelemetry({
      state: 'DISCONNECTED',
      connected: false,
      connectedSinceMs: null,
      nextRetryDelayMs: null,
      activeTunneledHttpRequests: 0,
      activeTunneledWsStreams: 0,
    });
  }

  private clearReconnectTimer(): void {
    if (this.reconnectTimer !== null) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  private clearTokenRefreshTimer(): void {
    if (this.tokenRefreshTimer !== null) {
      clearTimeout(this.tokenRefreshTimer);
      this.tokenRefreshTimer = null;
    }
  }

  private clearPongTimer(): void {
    this.awaitingPong = false;
    if (this.pongTimer !== null) {
      clearTimeout(this.pongTimer);
      this.pongTimer = null;
    }
  }

  private clearRegisterAckTimer(): void {
    if (this.registerAckTimer !== null) {
      clearTimeout(this.registerAckTimer);
      this.registerAckTimer = null;
    }
  }

  async rotateHostCredentialsAndReconnect(): Promise<{
    ok: boolean;
    config: ReturnType<RemoteControlManager['getPublicRelayConfig']>;
    remoteProvisioned: boolean;
    message: string;
  }> {
    this.rotationInFlight = true;
    this.clearReconnectTimer();
    this.teardownSocketOnly();
    let cfg = this.remoteManager.getInternalRelayConfig();
    let remoteProvisioned = false;
    let message = 'Kredensial host baru dibuat di perangkat dan akan disinkronkan saat tunnel terhubung.';

    try {
      const timestamp = Date.now();
      const nonce = crypto.randomBytes(12).toString('hex');
      const proof = this.remoteManager.rotateHostCredentialsWithProof(timestamp, nonce);
      cfg = this.remoteManager.getInternalRelayConfig();

      if (
        cfg.enabled &&
        cfg.mode === 'RELAY_TUNNEL' &&
        cfg.relayUrl &&
        this.networkOnline &&
        proof.oldSignature
      ) {
        try {
          const rotateUrl = toRelayApiUrl(cfg.relayUrl, '/api/relay/rotate', cfg.hostId);
          const resp = await fetch(rotateUrl, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({
              hostId: cfg.hostId,
              timestamp,
              nonce,
              oldSignature: proof.oldSignature,
              newSignature: proof.newSignature,
              newPublicKeyJwk: proof.newPublicKeyJwk,
            }),
            signal: AbortSignal.timeout(PROVISION_TIMEOUT_MS),
          });
          if (resp.ok) {
            const data = (await resp.json()) as {
              ok?: boolean;
              sessionToken?: string;
              expiresAtMs?: number;
            };
            if (data.ok && data.sessionToken) {
              remoteProvisioned = true;
              this.remoteManager.updateProvisioningState({
                authStatus: 'SECURE',
                authStatusReason: null,
                sessionToken: data.sessionToken,
                tokenExpiresAtMs:
                  typeof data.expiresAtMs === 'number' ? data.expiresAtMs : Date.now() + 3600_000,
                lastProvisionedAtMs: Date.now(),
              });
              message = 'Kredensial host berhasil dirotasi di perangkat & relay dengan token sesi baru.';
            }
          }
        } catch {
          // Reconnect flow will automatically re-provision with new keypair
        }
      }
    } finally {
      this.rotationInFlight = false;
      this.lastConfigSignature = this.buildConfigSignature();
    }

    if (cfg.enabled && cfg.mode === 'RELAY_TUNNEL') {
      this.reconnectNow();
    }
    return {
      ok: true,
      config: this.remoteManager.getPublicRelayConfig(),
      remoteProvisioned,
      message,
    };
  }

  private teardownSocketOnly(disabledByOwner = false): void {
    this.clearPongTimer();
    this.clearRegisterAckTimer();
    this.pendingChunkedRequests.clear();
    this.pendingLocalWsFrames.clear();
    if (this.heartbeatTimer !== null) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    if (disabledByOwner && this.socket && this.socket.readyState === WebSocket.OPEN) {
      for (const streamId of this.localWsStreams.keys()) {
        try {
          this.socket.send(
            JSON.stringify({
              type: 'ws_close',
              streamId,
              code: 4001,
              reason: 'REMOTE_DISABLED',
            })
          );
        } catch {
          // Ignore send error during shutdown
        }
      }
    }
    for (const localWs of this.localWsStreams.values()) {
      try {
        localWs.close(disabledByOwner ? 4001 : 1001, disabledByOwner ? 'REMOTE_DISABLED' : 'TUNNEL_CLOSED');
      } catch {
        localWs.terminate();
      }
    }
    this.localWsStreams.clear();
    this.remoteManager.updateTunnelTelemetry({
      activeTunneledWsStreams: 0,
    });
    if (this.socket) {
      const staleSocket = this.socket;
      this.socket = null;
      try {
        staleSocket.removeAllListeners();
        staleSocket.on('error', () => {});
        if (staleSocket.readyState === WebSocket.OPEN) {
          staleSocket.close(1000, 'CLIENT_STOP');
        } else {
          staleSocket.terminate();
        }
      } catch {
        try {
          staleSocket.terminate();
        } catch {
          // Ignore
        }
      }
    }
  }

  private scheduleReconnect(reason: string): void {
    if (this.stopped || this.permanentAuthError) return;
    const cfg = this.remoteManager.getInternalRelayConfig();
    if (!this.networkOnline) {
      this.remoteManager.updateTunnelTelemetry({
        state: 'DISCONNECTED',
        connected: false,
        connectedSinceMs: null,
        nextRetryDelayMs: null,
        lastError: 'Jaringan HP host offline — menunggu koneksi kembali.',
      });
      return;
    }
    if (!cfg.enabled || cfg.mode !== 'RELAY_TUNNEL' || !cfg.autoReconnect) {
      this.remoteManager.updateTunnelTelemetry({
        state: 'DISCONNECTED',
        connected: false,
        connectedSinceMs: null,
        nextRetryDelayMs: null,
        lastError: reason,
      });
      return;
    }
    this.clearReconnectTimer();
    const baseDelay = Math.min(
      MAX_BACKOFF_MS,
      Math.round(INITIAL_BACKOFF_MS * Math.pow(1.8, this.backoffAttempt))
    );
    const jitterMs = Math.floor(Math.random() * 400);
    const delayMs = Math.min(MAX_BACKOFF_MS, baseDelay + jitterMs);
    this.backoffAttempt = Math.min(this.backoffAttempt + 1, 10);
    const prevStatus = this.remoteManager.getTunnelStatus();
    this.remoteManager.updateTunnelTelemetry({
      state: 'RECONNECTING',
      connected: false,
      connectedSinceMs: null,
      reconnectCount: prevStatus.reconnectCount + 1,
      nextRetryDelayMs: delayMs,
      lastError: reason,
    });
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this.connectNow();
    }, delayMs);
    if (typeof (this.reconnectTimer as { unref?: () => void }).unref === 'function') {
      (this.reconnectTimer as { unref: () => void }).unref();
    }
  }

  private scheduleTokenRefresh(expiresAtMs: number): void {
    this.clearTokenRefreshTimer();
    const refreshDelay = Math.max(30_000, expiresAtMs - Date.now() - TOKEN_REFRESH_MARGIN_MS);
    this.tokenRefreshTimer = setTimeout(() => {
      this.tokenRefreshTimer = null;
      if (this.stopped || !this.networkOnline || this.permanentAuthError) return;
      void this.ensureProvisionedSession(this.remoteManager.getInternalRelayConfig());
    }, refreshDelay);
    if (typeof (this.tokenRefreshTimer as { unref?: () => void }).unref === 'function') {
      (this.tokenRefreshTimer as { unref: () => void }).unref();
    }
  }

  private async ensureProvisionedSession(cfg: ReturnType<RemoteControlManager['getInternalRelayConfig']>): Promise<{
    proceed: boolean;
    sessionToken: string | null;
    legacyFallback: boolean;
  }> {
    const hostCheck = validateStrictRemoteHostId(cfg.hostId);
    if (!hostCheck.ok) {
      this.permanentAuthError = hostCheck.code;
      this.remoteManager.updateProvisioningState({
        authStatus: 'ERROR',
        authStatusReason: `Validasi Host ID gagal (${hostCheck.code}): ${hostCheck.message}`,
        sessionToken: null,
        tokenExpiresAtMs: null,
      });
      this.remoteManager.updateTunnelTelemetry({
        state: 'ERROR',
        connected: false,
        connectedSinceMs: null,
        nextRetryDelayMs: null,
        lastError: `Validasi Host ID gagal (${hostCheck.code}): ${hostCheck.message}`,
      });
      return { proceed: false, sessionToken: null, legacyFallback: false };
    }
    const validHostId = hostCheck.hostId;

    const identity = this.remoteManager.getHostIdentityMaterial();
    if (!identity.keystoreAvailable || identity.storageLoadFailed) {
      const reason = !identity.keystoreAvailable
        ? `Android Keystore / SecretCrypto tidak tersedia (${identity.cryptoErrorCode}). Operasi provisioning diblokir demi keamanan (tanpa fallback plaintext).`
        : 'Gagal mendekripsi konfigurasi & kredensial host lokal (remote-control-devices.enc). Periksa Android Keystore sebelum menyambungkan tunnel.';
      this.permanentAuthError = !identity.keystoreAvailable
        ? identity.cryptoErrorCode || 'KEYSTORE_UNAVAILABLE'
        : 'DECRYPT_FAILED';
      this.remoteManager.updateProvisioningState({
        authStatus: 'ERROR',
        authStatusReason: reason,
        sessionToken: null,
        tokenExpiresAtMs: null,
      });
      this.remoteManager.updateTunnelTelemetry({
        state: 'ERROR',
        connected: false,
        connectedSinceMs: null,
        nextRetryDelayMs: null,
        lastError: reason,
      });
      return { proceed: false, sessionToken: null, legacyFallback: false };
    }

    const now = Date.now();
    if (
      identity.sessionToken &&
      typeof identity.tokenExpiresAtMs === 'number' &&
      Number.isFinite(identity.tokenExpiresAtMs) &&
      now < identity.tokenExpiresAtMs - TOKEN_REFRESH_MARGIN_MS
    ) {
      this.scheduleTokenRefresh(identity.tokenExpiresAtMs);
      return { proceed: true, sessionToken: identity.sessionToken, legacyFallback: false };
    }

    if (!identity.publicKeyJwk) {
      this.permanentAuthError = 'MISSING_HOST_KEYPAIR';
      this.remoteManager.updateProvisioningState({
        authStatus: 'ERROR',
        authStatusReason: 'Identitas kriptografis ECDSA P-256 host belum tersedia. Lakukan rotasi kredensial host.',
        sessionToken: null,
        tokenExpiresAtMs: null,
      });
      this.remoteManager.updateTunnelTelemetry({
        state: 'ERROR',
        connected: false,
        connectedSinceMs: null,
        nextRetryDelayMs: null,
        lastError: 'Identitas kriptografis host belum siap. Lakukan rotasi kredensial host.',
      });
      return { proceed: false, sessionToken: null, legacyFallback: false };
    }

    const provisionUrl = toRelayApiUrl(cfg.relayUrl, '/api/relay/provision', validHostId);
    const ts = Date.now();
    const nonce = crypto.randomBytes(12).toString('hex');
    const signature = this.remoteManager.signHostAuthPayload(`provision:${validHostId}:${ts}:${nonce}`);
    if (!signature) {
      this.permanentAuthError = 'SIGNING_FAILED';
      this.remoteManager.updateProvisioningState({
        authStatus: 'ERROR',
        authStatusReason: 'Gagal menandatangani permintaan provisioning host dengan private key lokal. Coba rotasi kredensial host.',
        sessionToken: null,
        tokenExpiresAtMs: null,
      });
      this.remoteManager.updateTunnelTelemetry({
        state: 'ERROR',
        connected: false,
        connectedSinceMs: null,
        nextRetryDelayMs: null,
        lastError: 'Gagal menandatangani permintaan provisioning host.',
      });
      return { proceed: false, sessionToken: null, legacyFallback: false };
    }

    const isCanonicalWorker = cfg.relayUrl.replace(/\/+$/, '') === CANONICAL_REMOTE_RELAY_URL;
    const headers: Record<string, string> = {
      'content-type': 'application/json',
      'x-cuyara-host-id': validHostId,
    };
    // Only send optional pre-shared secret to custom/local staging hubs — never to canonical Worker.
    if (!isCanonicalWorker && cfg.relaySecret && cfg.relaySecret.length >= 16) {
      headers['x-cuyara-relay-secret'] = cfg.relaySecret;
    }

    try {
      const resp = await fetch(provisionUrl, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          hostId: validHostId,
          timestamp: ts,
          nonce,
          publicKeyJwk: identity.publicKeyJwk,
          signature,
        }),
        signal: AbortSignal.timeout(PROVISION_TIMEOUT_MS),
      });

      if (resp.status === 404 || resp.status === 405 || resp.status === 501) {
        this.remoteManager.updateProvisioningState({
          authStatus: 'PROVISIONING_REQUIRED',
          authStatusReason:
            'Endpoint provisioning otomatis belum tersedia di relay tujuan; mencoba fallback autentikasi.',
        });
        return { proceed: true, sessionToken: null, legacyFallback: true };
      }

      const rawText = await resp.text();
      let json: {
        ok?: boolean;
        error?: string;
        detail?: string;
        hostId?: string;
        sessionToken?: string;
        expiresAtMs?: number;
      } = {};
      try {
        json = JSON.parse(rawText) as typeof json;
      } catch {
        json = {};
      }

      const returnedCode = String(json.error || `HTTP_${resp.status}`);
      const isOutdatedWorkerCatchAll =
        resp.status === 400 && /valid hostid required.*\/remote\/:hostid\//i.test(returnedCode);

      if (isOutdatedWorkerCatchAll) {
        const outdatedMsg =
          'Relay Worker tujuan belum mendukung route provisioning otomatis /api/relay/provision (Worker masih versi lama dan meneruskan request ke matcher /remote/:hostId/). Sinkronkan & deploy ulang docs/remote-relay/cloudflare-worker-relay.mjs ke Cloudflare Worker.';
        this.permanentAuthError = 'RELAY_PROVISION_ENDPOINT_UNAVAILABLE';
        this.remoteManager.updateProvisioningState({
          authStatus: 'ERROR',
          authStatusReason: outdatedMsg,
          sessionToken: null,
          tokenExpiresAtMs: null,
        });
        this.remoteManager.updateTunnelTelemetry({
          state: 'ERROR',
          connected: false,
          connectedSinceMs: null,
          nextRetryDelayMs: null,
          lastError: outdatedMsg,
        });
        this.onTelemetryEvent?.({
          eventType: 'REMOTE_TUNNEL_PROVISION_UNSUPPORTED',
          message: sanitizeRemoteTextForBrowser(outdatedMsg) || outdatedMsg,
          severity: 'ERROR',
          outcome: 'FAILED',
        });
        return { proceed: false, sessionToken: null, legacyFallback: false };
      }

      const responseHostId =
        typeof json.hostId === 'string' ? json.hostId.trim().toLowerCase() : '';
      const validTokenPayload =
        resp.ok &&
        json.ok === true &&
        typeof json.sessionToken === 'string' &&
        json.sessionToken.trim().length > 0 &&
        (!responseHostId || responseHostId === validHostId) &&
        typeof json.expiresAtMs === 'number' &&
        Number.isFinite(json.expiresAtMs) &&
        json.expiresAtMs > Date.now();

      if (!validTokenPayload) {
        const code = !resp.ok
          ? returnedCode
          : responseHostId && responseHostId !== validHostId
            ? 'HOST_ID_MISMATCH'
            : 'INVALID_PROVISION_RESPONSE';
        const isPermanent =
          resp.status === 401 ||
          resp.status === 403 ||
          resp.status === 400 ||
          code === 'INVALID_PROVISION_RESPONSE' ||
          code === 'HOST_ID_MISMATCH';
        const recoveryHint =
          code === 'HOST_ALREADY_CLAIMED'
            ? `Host ID "${validHostId}" sudah terikat ke instalasi perangkat lain. Buat/ubah Host ID atau lakukan reset pairing perangkat.`
            : code === 'SECRET_MISMATCH' || code === 'UNKNOWN_HOST'
              ? 'Relay lokal menolak otorisasi host. Periksa konfigurasi relay staging.'
              : code === 'INVALID_SIGNATURE'
                ? 'Signature ECDSA host ditolak relay (INVALID_SIGNATURE). Coba Rotasi Kredensial Host lalu Reconnect Tunnel.'
                : code === 'INVALID_PROVISION_RESPONSE'
                  ? 'Respons token provisioning dari relay tidak lengkap atau sudah kedaluwarsa (INVALID_PROVISION_RESPONSE).'
                  : `Provisioning autentikasi host gagal (${code}). Klik Reconnect Tunnel atau Rotasi Kredensial Host.`;

        this.remoteManager.updateProvisioningState({
          authStatus: isPermanent ? 'ERROR' : 'PROVISIONING_REQUIRED',
          authStatusReason: recoveryHint,
          sessionToken: null,
          tokenExpiresAtMs: null,
        });

        if (isPermanent) {
          this.permanentAuthError = code;
          this.remoteManager.updateTunnelTelemetry({
            state: 'ERROR',
            connected: false,
            connectedSinceMs: null,
            nextRetryDelayMs: null,
            lastError: recoveryHint,
          });
          this.onTelemetryEvent?.({
            eventType: 'REMOTE_TUNNEL_PROVISION_REJECTED',
            message: sanitizeRemoteTextForBrowser(recoveryHint) || recoveryHint,
            severity: 'ERROR',
            outcome: 'FAILED',
          });
          return { proceed: false, sessionToken: null, legacyFallback: false };
        }

        this.scheduleReconnect(recoveryHint);
        return { proceed: false, sessionToken: null, legacyFallback: false };
      }

      const sessionToken = json.sessionToken!.trim();
      const expiresAtMs = json.expiresAtMs!;
      this.remoteManager.updateProvisioningState({
        authStatus: 'SECURE',
        authStatusReason: null,
        sessionToken,
        tokenExpiresAtMs: expiresAtMs,
        lastProvisionedAtMs: Date.now(),
      });
      this.scheduleTokenRefresh(expiresAtMs);
      return { proceed: true, sessionToken, legacyFallback: false };
    } catch (err) {
      const msg = sanitizeLogText(err instanceof Error ? err.message : 'Provisioning timeout');
      this.remoteManager.updateProvisioningState({
        authStatus: 'PROVISIONING_REQUIRED',
        authStatusReason: `Menunggu koneksi ke relay (${msg}). Akan mencoba ulang otomatis.`,
      });
      this.scheduleReconnect(`Gagal terhubung ke relay saat provisioning: ${msg}`);
      return { proceed: false, sessionToken: null, legacyFallback: false };
    }
  }

  private connectNow(): void {
    if (
      this.stopped ||
      !this.networkOnline ||
      this.permanentAuthError ||
      this.connectInFlight ||
      this.rotationInFlight
    ) {
      return;
    }
    const cfg = this.remoteManager.getInternalRelayConfig();
    if (!cfg.enabled || cfg.mode !== 'RELAY_TUNNEL' || !cfg.relayUrl) return;
    this.connectInFlight = true;
    void this.establishTunnelConnection(cfg).finally(() => {
      this.connectInFlight = false;
    });
  }

  private async establishTunnelConnection(
    cfg: ReturnType<RemoteControlManager['getInternalRelayConfig']>
  ): Promise<void> {
    if (this.stopped || !this.networkOnline || this.permanentAuthError) return;

    let wsUrl: string;
    try {
      wsUrl = toRelayWsUrl(cfg.relayUrl, cfg.hostId);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'URL relay tidak valid.';
      this.remoteManager.updateTunnelTelemetry({
        state: 'ERROR',
        connected: false,
        nextRetryDelayMs: null,
        lastError: msg,
      });
      return;
    }

    this.remoteManager.updateTunnelTelemetry({
      state: 'CONNECTING',
      connected: false,
      lastAttemptAtMs: Date.now(),
      nextRetryDelayMs: null,
    });

    const provision = await this.ensureProvisionedSession(cfg);
    if (!provision.proceed || this.stopped || !this.networkOnline || this.permanentAuthError) {
      return;
    }

    this.teardownSocketOnly();
    const attemptSeq = ++this.connectAttemptSeq;

    const wsTs = Date.now();
    const wsNonce = crypto.randomBytes(12).toString('hex');
    const wsSig = this.remoteManager.signHostAuthPayload(`ws:${cfg.hostId}:${wsTs}:${wsNonce}`);
    const isCanonicalWorker = cfg.relayUrl.replace(/\/+$/, '') === CANONICAL_REMOTE_RELAY_URL;
    const wsHeaders: Record<string, string> = {
      'x-cuyara-host-label': cfg.hostLabel || 'CUYARA Host',
    };
    if (provision.sessionToken) {
      wsHeaders['x-cuyara-host-token'] = provision.sessionToken;
    }
    if (wsSig) {
      wsHeaders['x-cuyara-host-ts'] = String(wsTs);
      wsHeaders['x-cuyara-host-nonce'] = wsNonce;
      wsHeaders['x-cuyara-host-sig'] = wsSig;
    }
    if ((provision.legacyFallback || !isCanonicalWorker) && cfg.relaySecret && cfg.relaySecret.length >= 16) {
      wsHeaders['x-cuyara-relay-secret'] = cfg.relaySecret;
    }

    const ws = new WebSocket(wsUrl, {
      handshakeTimeout: 12_000,
      headers: wsHeaders,
    });
    this.socket = ws;

    ws.on('open', () => {
      if (this.socket !== ws || attemptSeq !== this.connectAttemptSeq) {
        ws.terminate();
        return;
      }
      this.clearRegisterAckTimer();
      this.registerAckTimer = setTimeout(() => {
        if (this.socket === ws && attemptSeq === this.connectAttemptSeq) {
          this.remoteManager.updateTunnelTelemetry({
            lastError: 'Relay tidak merespons handshake register_ack tepat waktu — menyambung ulang.',
          });
          try {
            ws.terminate();
          } catch {
            // Ignore
          }
        }
      }, REGISTER_ACK_TIMEOUT_MS);
      if (typeof (this.registerAckTimer as { unref?: () => void }).unref === 'function') {
        (this.registerAckTimer as { unref: () => void }).unref();
      }
      ws.send(
        JSON.stringify({
          type: 'register',
          hostId: cfg.hostId,
          sessionToken: provision.sessionToken ?? undefined,
          hostSecret: provision.sessionToken ? undefined : cfg.relaySecret,
          hostLabel: cfg.hostLabel,
        })
      );
    });

    ws.on('unexpected-response', (_req, res) => {
      if (this.socket !== ws || attemptSeq !== this.connectAttemptSeq) return;
      const code = res.statusCode || 0;
      if (code === 401 || code === 403 || code === 400) {
        this.permanentAuthError = `HTTP_${code}`;
        this.remoteManager.updateProvisioningState({
          authStatus: 'ERROR',
          authStatusReason:
            code === 401 || code === 403
              ? `Relay menolak autentikasi host (HTTP ${code}). Klik Rotasi Kredensial Host atau Reconnect.`
              : `Relay menolak Host ID "${cfg.hostId}" (HTTP ${code}).`,
          sessionToken: null,
          tokenExpiresAtMs: null,
        });
        const friendly =
          code === 401 || code === 403
            ? `Autentikasi Relay ditolak (HTTP ${code}). Gunakan Rotasi Kredensial Host jika perlu memulihkan sesi.`
            : `Relay menolak Host ID "${cfg.hostId}" (HTTP ${code}).`;
        this.teardownSocketOnly();
        this.remoteManager.updateTunnelTelemetry({
          state: 'ERROR',
          connected: false,
          connectedSinceMs: null,
          nextRetryDelayMs: null,
          lastError: friendly,
        });
        this.onTelemetryEvent?.({
          eventType: 'REMOTE_TUNNEL_AUTH_REJECTED',
          message: friendly,
          severity: 'ERROR',
          outcome: 'FAILED',
        });
      }
    });

    ws.on('message', (raw) => {
      if (this.socket !== ws || attemptSeq !== this.connectAttemptSeq) return;
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(raw.toString()) as Record<string, unknown>;
      } catch {
        return;
      }

      if (msg.type === 'register_ack') {
        this.clearRegisterAckTimer();
        if (msg.ok) {
          const connectedAt = Date.now();
          this.backoffAttempt = 0;
          this.permanentAuthError = null;
          this.remoteManager.updateProvisioningState({
            authStatus: 'SECURE',
            authStatusReason: null,
          });
          this.remoteManager.updateTunnelTelemetry({
            state: 'CONNECTED',
            connected: true,
            connectedSinceMs: connectedAt,
            lastConnectedAtMs: connectedAt,
            lastError: null,
            nextRetryDelayMs: null,
          });
          this.onTelemetryEvent?.({
            eventType: 'REMOTE_TUNNEL_CONNECTED',
            message: `Tunnel remote aktif ke relay (${cfg.hostId}).`,
            severity: 'INFO',
            outcome: 'SUCCESS',
          });
          this.startHeartbeat(ws, attemptSeq);
        } else {
          const errCode = String(msg.error || 'REGISTER_REJECTED');
          this.permanentAuthError = errCode;
          const rejectMsg = `Relay menolak registrasi (${errCode}). Klik Reconnect Tunnel atau Rotasi Kredensial Host.`;
          this.remoteManager.updateProvisioningState({
            authStatus: 'ERROR',
            authStatusReason: rejectMsg,
            sessionToken: null,
            tokenExpiresAtMs: null,
          });
          this.remoteManager.updateTunnelTelemetry({
            state: 'ERROR',
            connected: false,
            connectedSinceMs: null,
            nextRetryDelayMs: null,
            lastError: rejectMsg,
          });
          ws.close(4003, errCode);
        }
        return;
      }

      if (msg.type === 'pong') {
        this.clearPongTimer();
        const now = Date.now();
        const rawTs = Number(msg.ts);
        const sentTs = Number.isFinite(rawTs) && rawTs > 0 ? rawTs : this.lastPingSentAtMs;
        this.remoteManager.updateTunnelTelemetry({
          lastPingMs: now,
          latencyMs: sentTs > 0 ? Math.max(0, now - sentTs) : 0,
        });
        return;
      }

      if (msg.type === 'http_request_start') {
        const reqId = String(msg.reqId ?? '');
        if (reqId) {
          this.pendingChunkedRequests.set(reqId, {
            method: String(msg.method ?? 'GET').toUpperCase(),
            path: String(msg.path ?? '/'),
            headers:
              msg.headers && typeof msg.headers === 'object'
                ? (msg.headers as Record<string, unknown>)
                : {},
            clientIp: String(msg.clientIp ?? ''),
            chunks: [],
            totalB64Len: 0,
          });
        }
        return;
      }

      if (msg.type === 'http_request_chunk') {
        const reqId = String(msg.reqId ?? '');
        const entry = this.pendingChunkedRequests.get(reqId);
        if (!entry) return;
        const chunkB64 = typeof msg.chunkB64 === 'string' ? msg.chunkB64 : '';
        entry.totalB64Len += chunkB64.length;
        if (Math.ceil((entry.totalB64Len * 3) / 4) > MAX_RELAY_BODY_BYTES) {
          this.pendingChunkedRequests.delete(reqId);
          this.sendHttpResponseFrames(ws, reqId, 413, { 'content-type': 'application/json' }, Buffer.from(JSON.stringify({ error: 'Payload permintaan melebihi batas 8 MB relay.' })));
          return;
        }
        entry.chunks.push(chunkB64);
        return;
      }

      if (msg.type === 'http_request_end') {
        const reqId = String(msg.reqId ?? '');
        const entry = this.pendingChunkedRequests.get(reqId);
        this.pendingChunkedRequests.delete(reqId);
        if (entry) {
          void this.handleTunneledHttpRequest(ws, {
            reqId,
            method: entry.method,
            path: entry.path,
            headers: entry.headers,
            clientIp: entry.clientIp,
            bodyB64: entry.chunks.join(''),
          });
        }
        return;
      }

      if (msg.type === 'http_request' || msg.type === 'http_req') {
        void this.handleTunneledHttpRequest(ws, msg);
        return;
      }

      if (msg.type === 'ws_open') {
        this.handleTunneledWsOpen(ws, msg);
        return;
      }

      if (msg.type === 'ws_frame' || msg.type === 'ws_data') {
        const streamId = String(msg.streamId ?? '');
        const localWs = this.localWsStreams.get(streamId);
        if (!localWs) return;
        const isBinary = Boolean(msg.isBinary);
        let payload: Buffer | string | null = null;
        if (isBinary && typeof msg.dataB64 === 'string') {
          payload = Buffer.from(msg.dataB64, 'base64');
        } else if (typeof msg.data === 'string') {
          payload = msg.data;
        } else if (typeof msg.dataB64 === 'string') {
          payload = Buffer.from(msg.dataB64, 'base64').toString('utf8');
        }
        if (payload === null) return;
        if (localWs.readyState === WebSocket.OPEN) {
          localWs.send(payload, { binary: isBinary });
        } else if (localWs.readyState === WebSocket.CONNECTING) {
          const pending = this.pendingLocalWsFrames.get(streamId) ?? { frames: [], bytes: 0 };
          const payloadSize = typeof payload === 'string' ? Buffer.byteLength(payload, 'utf8') : payload.length;
          if (
            pending.frames.length < MAX_PENDING_WS_FRAMES_PER_STREAM &&
            pending.bytes + payloadSize <= MAX_PENDING_WS_BYTES_PER_STREAM
          ) {
            pending.frames.push({ data: payload, isBinary });
            pending.bytes += payloadSize;
            this.pendingLocalWsFrames.set(streamId, pending);
          }
        }
        return;
      }

      if (msg.type === 'ws_close') {
        const streamId = String(msg.streamId ?? '');
        const localWs = this.localWsStreams.get(streamId);
        if (localWs) {
          const closeCode = Number(msg.code) || 1000;
          const closeReason = String(msg.reason ?? '').slice(0, 120);
          if (localWs.readyState === WebSocket.CONNECTING) {
            const pending = this.pendingLocalWsFrames.get(streamId) ?? { frames: [], bytes: 0 };
            pending.closeFrame = { code: closeCode, reason: closeReason };
            this.pendingLocalWsFrames.set(streamId, pending);
            return;
          }
          this.localWsStreams.delete(streamId);
          this.pendingLocalWsFrames.delete(streamId);
          this.remoteManager.updateTunnelTelemetry({
            activeTunneledWsStreams: this.localWsStreams.size,
          });
          try {
            localWs.close(closeCode, closeReason);
          } catch {
            localWs.terminate();
          }
        }
      }
    });

    ws.on('error', (err) => {
      if (this.socket !== ws || attemptSeq !== this.connectAttemptSeq) return;
      if (this.permanentAuthError) return;
      const msg = sanitizeLogText(err?.message || 'Tunnel socket error');
      this.remoteManager.updateTunnelTelemetry({
        state: 'ERROR',
        connected: false,
        lastError: msg,
      });
    });

    ws.on('close', (code, reason) => {
      if (this.socket !== ws || attemptSeq !== this.connectAttemptSeq) return;
      const wasConnected = this.remoteManager.getTunnelStatus().connected;
      this.teardownSocketOnly();
      if (wasConnected) {
        this.remoteManager.updateTunnelTelemetry({
          lastDisconnectedAtMs: Date.now(),
        });
      }
      const reasonText = sanitizeLogText(reason?.toString() || `code ${code}`);

      if (code === 4003 || this.permanentAuthError) {
        if (!this.permanentAuthError) {
          this.permanentAuthError = reasonText;
        }
        this.remoteManager.updateTunnelTelemetry({
          state: 'ERROR',
          connected: false,
          connectedSinceMs: null,
          nextRetryDelayMs: null,
          lastError: `Autentikasi relay ditolak (${reasonText}). Perbaiki konfigurasi sebelum menyambung ulang.`,
        });
        return;
      }

      if (!this.stopped) {
        const safeReasonForTelemetry = sanitizeRemoteTextForBrowser(reasonText) || reasonText;
        this.onTelemetryEvent?.({
          eventType: 'REMOTE_TUNNEL_DISCONNECTED',
          message: `Tunnel remote terputus (${safeReasonForTelemetry})${this.networkOnline ? ', menjadwalkan reconnect.' : ' (offline).'}`,
          severity: 'WARN',
          outcome: 'INFO',
        });
        this.scheduleReconnect(`Koneksi tunnel terputus (${reasonText})`);
      }
    });
  }

  private startHeartbeat(ws: WebSocket, attemptSeq: number): void {
    if (this.heartbeatTimer !== null) {
      clearInterval(this.heartbeatTimer);
    }
    this.clearPongTimer();
    this.heartbeatTimer = setInterval(() => {
      if (
        this.socket !== ws ||
        attemptSeq !== this.connectAttemptSeq ||
        ws.readyState !== WebSocket.OPEN
      ) {
        return;
      }
      if (this.awaitingPong) {
        // Previous ping still unanswered -> stale zombie socket
        ws.terminate();
        return;
      }
      this.awaitingPong = true;
      this.lastPingSentAtMs = Date.now();
      // Exact payload matches Cloudflare Durable Object setWebSocketAutoResponse('{"type":"ping"}', '{"type":"pong"}')
      ws.send('{"type":"ping"}');
      this.pongTimer = setTimeout(() => {
        if (
          this.awaitingPong &&
          this.socket === ws &&
          attemptSeq === this.connectAttemptSeq
        ) {
          this.remoteManager.updateTunnelTelemetry({
            lastError: 'Heartbeat pong timeout dari relay — menyambung ulang tunnel.',
          });
          try {
            ws.terminate();
          } catch {
            // Ignore
          }
        }
      }, PONG_TIMEOUT_MS);
      if (typeof (this.pongTimer as { unref?: () => void }).unref === 'function') {
        (this.pongTimer as { unref: () => void }).unref();
      }
    }, HEARTBEAT_INTERVAL_MS);
    if (typeof (this.heartbeatTimer as { unref?: () => void }).unref === 'function') {
      (this.heartbeatTimer as { unref: () => void }).unref();
    }
  }

  private sendHttpResponseFrames(
    tunnelWs: WebSocket,
    reqId: string,
    status: number,
    headers: Record<string, string>,
    body: Buffer
  ): void {
    if (tunnelWs.readyState !== WebSocket.OPEN) return;
    const bodyB64 = body.length > 0 ? body.toString('base64') : '';
    if (bodyB64.length <= CHUNK_THRESHOLD_B64_CHARS) {
      tunnelWs.send(
        JSON.stringify({
          type: 'http_response',
          reqId,
          status,
          headers,
          bodyB64,
        })
      );
      return;
    }
    tunnelWs.send(
      JSON.stringify({
        type: 'http_response_start',
        reqId,
        status,
        headers,
      })
    );
    for (let offset = 0; offset < bodyB64.length; offset += CHUNK_B64_SIZE) {
      if (tunnelWs.readyState !== WebSocket.OPEN) return;
      tunnelWs.send(
        JSON.stringify({
          type: 'http_response_chunk',
          reqId,
          chunkB64: bodyB64.slice(offset, offset + CHUNK_B64_SIZE),
        })
      );
    }
    if (tunnelWs.readyState === WebSocket.OPEN) {
      tunnelWs.send(
        JSON.stringify({
          type: 'http_response_end',
          reqId,
        })
      );
    }
  }

  private async handleTunneledHttpRequest(
    tunnelWs: WebSocket,
    msg: Record<string, unknown>
  ): Promise<void> {
    const reqId = String(msg.reqId ?? '');
    if (!reqId) return;
    const localPort = this.getLocalPort();
    if (!localPort || localPort <= 0) {
      this.sendHttpResponseFrames(
        tunnelWs,
        reqId,
        503,
        { 'content-type': 'application/json' },
        Buffer.from(JSON.stringify({ error: 'Local server not ready' }))
      );
      return;
    }

    this.activeHttpRequests += 1;
    this.remoteManager.updateTunnelTelemetry({
      activeTunneledHttpRequests: this.activeHttpRequests,
    });

    const method = String(msg.method ?? 'GET').toUpperCase();
    const targetPath = String(msg.path ?? '/');
    const bodyBuf = typeof msg.bodyB64 === 'string' && msg.bodyB64
      ? Buffer.from(msg.bodyB64, 'base64')
      : Buffer.alloc(0);

    const reqHeaders: Record<string, string> = {};
    if (msg.headers && typeof msg.headers === 'object') {
      for (const [k, v] of Object.entries(msg.headers as Record<string, unknown>)) {
        const lower = k.toLowerCase();
        if (
          typeof v === 'string' &&
          lower !== 'host' &&
          lower !== 'content-length' &&
          lower !== 'x-cuyara-remote-tunnel-internal'
        ) {
          reqHeaders[lower] = v;
        }
      }
    }
    const clientIp =
      String(msg.clientIp ?? '').trim() ||
      (typeof reqHeaders['x-forwarded-for'] === 'string'
        ? reqHeaders['x-forwarded-for'].split(',')[0].trim()
        : 'relay-client');
    reqHeaders['x-cuyara-remote-tunnel-internal'] = this.internalTunnelSecret;
    reqHeaders['x-cuyara-remote-transport'] = 'REMOTE_TUNNEL';
    reqHeaders['x-cuyara-remote-client-ip'] = clientIp.slice(0, 80);
    if (bodyBuf.length > 0 && !reqHeaders['content-length']) {
      reqHeaders['content-length'] = String(bodyBuf.length);
    }

    try {
      const localRes = await new Promise<{
        status: number;
        headers: Record<string, string>;
        body: Buffer;
      }>((resolve, reject) => {
        const req = http.request(
          {
            hostname: '127.0.0.1',
            port: localPort,
            path: targetPath.startsWith('/') ? targetPath : `/${targetPath}`,
            method,
            headers: reqHeaders,
            timeout: 22_000,
          },
          (res) => {
            const chunks: Buffer[] = [];
            let total = 0;
            res.on('data', (chunk) => {
              const b = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
              total += b.length;
              if (total > MAX_HTTP_RESPONSE_BYTES) {
                req.destroy(new Error('LOCAL_RESPONSE_TOO_LARGE'));
                return;
              }
              chunks.push(b);
            });
            res.on('end', () => {
              const outHeaders: Record<string, string> = {};
              for (const [k, v] of Object.entries(res.headers)) {
                if (typeof v === 'string') outHeaders[k] = v;
                else if (Array.isArray(v)) outHeaders[k] = v.join(', ');
              }
              resolve({
                status: res.statusCode || 200,
                headers: outHeaders,
                body: Buffer.concat(chunks),
              });
            });
          }
        );
        req.on('error', reject);
        req.on('timeout', () => req.destroy(new Error('LOCAL_REQUEST_TIMEOUT')));
        if (bodyBuf.length > 0) {
          req.write(bodyBuf);
        }
        req.end();
      });

      this.sendHttpResponseFrames(
        tunnelWs,
        reqId,
        localRes.status,
        localRes.headers,
        localRes.body
      );
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : 'Local dispatch error';
      this.sendHttpResponseFrames(
        tunnelWs,
        reqId,
        502,
        { 'content-type': 'application/json' },
        Buffer.from(JSON.stringify({ error: errMsg }))
      );
    } finally {
      this.activeHttpRequests = Math.max(0, this.activeHttpRequests - 1);
      this.remoteManager.updateTunnelTelemetry({
        activeTunneledHttpRequests: this.activeHttpRequests,
      });
    }
  }

  private handleTunneledWsOpen(tunnelWs: WebSocket, msg: Record<string, unknown>): void {
    const streamId = String(msg.streamId ?? '');
    const targetPath = String(msg.path ?? '/ws/bot');
    const localPort = this.getLocalPort();
    if (!streamId || !localPort || localPort <= 0) return;

    const hdrs =
      msg.headers && typeof msg.headers === 'object'
        ? (msg.headers as Record<string, unknown>)
        : {};
    const clientIp =
      String(msg.clientIp ?? '').trim() ||
      (typeof hdrs['x-forwarded-for'] === 'string'
        ? hdrs['x-forwarded-for'].split(',')[0].trim()
        : 'relay-client');

    const wsHeaders: Record<string, string> = {
      'x-cuyara-remote-tunnel-internal': this.internalTunnelSecret,
      'x-cuyara-remote-transport': 'REMOTE_TUNNEL',
      'x-cuyara-remote-client-ip': clientIp.slice(0, 80),
    };
    for (const copyHeader of [
      'authorization',
      'cookie',
      'origin',
      'sec-fetch-site',
      'x-forwarded-proto',
      'x-forwarded-host',
      'x-cuyara-remote-token',
      'x-cuyara-owner-token',
      'user-agent',
    ]) {
      if (typeof hdrs[copyHeader] === 'string' && hdrs[copyHeader]) {
        wsHeaders[copyHeader] = String(hdrs[copyHeader]);
      }
    }

    const localWs = new WebSocket(
      `ws://127.0.0.1:${localPort}${targetPath.startsWith('/') ? targetPath : `/${targetPath}`}`,
      { headers: wsHeaders }
    );
    this.localWsStreams.set(streamId, localWs);
    this.remoteManager.updateTunnelTelemetry({
      activeTunneledWsStreams: this.localWsStreams.size,
    });

    localWs.on('open', () => {
      const pending = this.pendingLocalWsFrames.get(streamId);
      if (!pending) return;
      this.pendingLocalWsFrames.delete(streamId);
      for (const frame of pending.frames) {
        if (localWs.readyState !== WebSocket.OPEN) break;
        localWs.send(frame.data, { binary: frame.isBinary });
      }
      if (pending.closeFrame) {
        this.localWsStreams.delete(streamId);
        this.remoteManager.updateTunnelTelemetry({
          activeTunneledWsStreams: this.localWsStreams.size,
        });
        try {
          localWs.close(pending.closeFrame.code, pending.closeFrame.reason);
        } catch {
          localWs.terminate();
        }
      }
    });

    localWs.on('message', (data, isBinary) => {
      if (tunnelWs.readyState !== WebSocket.OPEN) return;
      tunnelWs.send(
        JSON.stringify({
          type: 'ws_frame',
          streamId,
          isBinary,
          data: isBinary ? undefined : data.toString(),
          dataB64: isBinary ? Buffer.from(data as Buffer).toString('base64') : undefined,
        })
      );
    });

    localWs.on('close', (code, reason) => {
      this.localWsStreams.delete(streamId);
      this.pendingLocalWsFrames.delete(streamId);
      this.remoteManager.updateTunnelTelemetry({
        activeTunneledWsStreams: this.localWsStreams.size,
      });
      if (tunnelWs.readyState === WebSocket.OPEN) {
        tunnelWs.send(
          JSON.stringify({
            type: 'ws_close',
            streamId,
            code,
            reason: reason.toString(),
          })
        );
      }
    });

    localWs.on('error', () => {
      this.localWsStreams.delete(streamId);
      this.pendingLocalWsFrames.delete(streamId);
      this.remoteManager.updateTunnelTelemetry({
        activeTunneledWsStreams: this.localWsStreams.size,
      });
      if (tunnelWs.readyState === WebSocket.OPEN) {
        tunnelWs.send(
          JSON.stringify({
            type: 'ws_close',
            streamId,
            code: 4001,
            reason: 'LOCAL_WS_REJECTED',
          })
        );
      }
    });
  }
}
