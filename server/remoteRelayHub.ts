import crypto from 'node:crypto';
import type http from 'node:http';
import type { Duplex } from 'node:stream';
import { WebSocket, WebSocketServer } from 'ws';

const MAX_RELAY_BODY_BYTES = 8 * 1024 * 1024;
const CHUNK_THRESHOLD_B64_CHARS = 520_000;
const CHUNK_B64_SIZE = 440_000;
const HTTP_PROXY_TIMEOUT_MS = 25_000;
const MAX_PENDING_PER_HOST = 64;
const POP_MAX_SKEW_MS = 5 * 60_000;
const HUB_HOST_ID_REGEX = /^[a-z0-9](?:[a-z0-9-]{2,46}[a-z0-9])?$/;

function normalizeHubHostId(raw: unknown): string {
  const trimmed = String(raw ?? '').trim();
  if (!trimmed || /[/\\:?#@&{}()\[\]\s]/.test(trimmed) || trimmed.includes('..')) {
    return '';
  }
  return trimmed.toLowerCase();
}

interface ChunkedHttpResponseBuffer {
  status: number;
  headers: Record<string, string>;
  chunks: string[];
  totalB64Len: number;
}

interface BoundRelayHostRecord {
  hostId: string;
  publicKeyJwk: JsonWebKey;
  fingerprint: string;
  credentialVersion: number;
  boundAtMs: number;
}

interface RegisteredRelayHost {
  hostId: string;
  hostSecretHash: string;
  hostLabel: string;
  socket: WebSocket;
  connectedAtMs: number;
  lastHeartbeatAtMs: number;
  pendingHttp: Map<
    string,
    {
      resolve: (res: RelayHttpResponsePayload) => void;
      reject: (err: Error) => void;
      timer: ReturnType<typeof setTimeout>;
    }
  >;
  pendingChunkedResponses: Map<string, ChunkedHttpResponseBuffer>;
  clientWsStreams: Map<string, WebSocket>;
}

export interface RelayHttpRequestPayload {
  type: 'http_request';
  reqId: string;
  method: string;
  path: string;
  headers: Record<string, string>;
  bodyB64: string;
  clientIp: string;
}

export interface RelayHttpResponsePayload {
  type: 'http_response';
  reqId: string;
  status: number;
  headers: Record<string, string>;
  bodyB64: string;
}

function sha256Hex(raw: string): string {
  return crypto.createHash('sha256').update(raw, 'utf8').digest('hex');
}

function computeHubJwkFingerprint(jwk: JsonWebKey): string {
  const canonical = `${jwk.kty || ''}|${jwk.crv || ''}|${jwk.x || ''}|${jwk.y || ''}`;
  return sha256Hex(canonical).slice(0, 16);
}

function isValidHubP256Jwk(jwk: unknown): jwk is JsonWebKey {
  if (!jwk || typeof jwk !== 'object') return false;
  const obj = jwk as JsonWebKey;
  return (
    obj.kty === 'EC' &&
    obj.crv === 'P-256' &&
    typeof obj.x === 'string' &&
    obj.x.length >= 32 &&
    typeof obj.y === 'string' &&
    obj.y.length >= 32
  );
}

function toPublicHubEcJwk(jwk: JsonWebKey): JsonWebKey {
  return {
    kty: 'EC',
    crv: 'P-256',
    x: jwk.x,
    y: jwk.y,
    ext: true,
  };
}

function verifyHubEcdsaSha256(jwk: JsonWebKey, payload: string, sigBase64Url: string): boolean {
  if (!isValidHubP256Jwk(jwk) || !payload || !sigBase64Url) return false;
  try {
    const publicKey = crypto.createPublicKey({
      key: { kty: 'EC', crv: 'P-256', x: jwk.x!, y: jwk.y! },
      format: 'jwk',
    });
    const sigBuf = Buffer.from(sigBase64Url, 'base64url');
    if (sigBuf.length !== 64) return false;
    return crypto.verify(
      'sha256',
      Buffer.from(payload, 'utf8'),
      { key: publicKey, dsaEncoding: 'ieee-p1363' },
      sigBuf
    );
  } catch {
    return false;
  }
}

function timingSafeHexEqual(a: string, b: string): boolean {
  if (!a || !b) return false;
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

const HOP_BY_HOP_HEADERS = new Set([
  'connection',
  'keep-alive',
  'proxy-authenticate',
  'proxy-authorization',
  'te',
  'trailer',
  'transfer-encoding',
  'upgrade',
  'host',
  'content-length',
  // Strip any external spoofing of internal tunnel markers
  'x-cuyara-remote-tunnel-internal',
  'x-cuyara-remote-client-ip',
  'x-cuyara-remote-transport',
]);

function flattenRequestHeaders(rawHeaders: http.IncomingHttpHeaders): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(rawHeaders)) {
    const key = k.toLowerCase();
    if (HOP_BY_HOP_HEADERS.has(key)) continue;
    if (typeof v === 'string') {
      out[key] = v;
    } else if (Array.isArray(v)) {
      out[key] = v.join(', ');
    }
  }
  return out;
}

async function readIncomingBody(req: http.IncomingMessage): Promise<Buffer> {
  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buf.length;
    if (total > MAX_RELAY_BODY_BYTES) {
      throw new Error('RELAY_BODY_TOO_LARGE');
    }
    chunks.push(buf);
  }
  return Buffer.concat(chunks);
}

/**
 * Built-in Zero-Cost Reverse WebSocket Relay Hub.
 * Allows any reachable CUYARA Core / Node relay instance to accept outbound
 * encrypted host tunnels (`/ws/relay-host`) and forward remote browser HTTP + WS
 * requests (`/remote/:hostId/*`) without requiring a paid VPS, static IP, or NAT port forwarding.
 */
export class RemoteRelayHub {
  private readonly hostWss = new WebSocketServer({ noServer: true });
  private readonly clientWss = new WebSocketServer({ noServer: true });
  private readonly hosts = new Map<string, RegisteredRelayHost>();
  private readonly expectedRegistrySecrets = new Map<string, string>(); // optional hostId -> sha256(secret)
  private readonly boundHosts = new Map<string, BoundRelayHostRecord>();
  private readonly tokenHmacSecret = crypto.randomBytes(32);
  private readonly requireKnownHosts: boolean;

  constructor(options?: { requireKnownHosts?: boolean }) {
    this.requireKnownHosts = Boolean(options?.requireKnownHosts);
    this.setupHostWss();
    this.setupClientWss();
  }

  private signHostSessionToken(record: BoundRelayHostRecord, ttlMs = 60 * 60_000): {
    token: string;
    expiresAtMs: number;
  } {
    const now = Date.now();
    const expiresAtMs = now + ttlMs;
    const payloadB64 = Buffer.from(
      JSON.stringify({
        hostId: record.hostId,
        fingerprint: record.fingerprint,
        credentialVersion: record.credentialVersion,
        issuedAtMs: now,
        expiresAtMs,
        jti: crypto.randomUUID(),
      }),
      'utf8'
    ).toString('base64url');
    const sig = crypto
      .createHmac('sha256', this.tokenHmacSecret)
      .update(payloadB64)
      .digest('base64url');
    return {
      token: `cuy_tok.${payloadB64}.${sig}`,
      expiresAtMs,
    };
  }

  private verifyHostSessionToken(
    rawToken: string,
    expectedHostId: string
  ): { hostId: string; fingerprint: string; credentialVersion: number } | null {
    if (!rawToken || !rawToken.startsWith('cuy_tok.')) return null;
    const parts = rawToken.split('.');
    if (parts.length !== 3) return null;
    const [, payloadB64, sigB64] = parts;
    const expectedSig = crypto
      .createHmac('sha256', this.tokenHmacSecret)
      .update(payloadB64)
      .digest('base64url');
    if (!timingSafeHexEqual(sigB64, expectedSig)) return null;
    try {
      const claims = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as {
        hostId?: string;
        fingerprint?: string;
        credentialVersion?: number;
        expiresAtMs?: number;
      };
      if (!claims || typeof claims.expiresAtMs !== 'number' || Date.now() >= claims.expiresAtMs) {
        return null;
      }
      if (claims.hostId !== expectedHostId) return null;
      const bound = this.boundHosts.get(expectedHostId);
      if (!bound) return null;
      if (
        claims.fingerprint !== bound.fingerprint ||
        claims.credentialVersion !== bound.credentialVersion
      ) {
        return null;
      }
      return {
        hostId: claims.hostId,
        fingerprint: claims.fingerprint,
        credentialVersion: claims.credentialVersion,
      };
    } catch {
      return null;
    }
  }

  allowHostSecret(hostId: string, secret: string): void {
    const id = hostId.trim().toLowerCase();
    if (!id || !secret) return;
    this.expectedRegistrySecrets.set(id, sha256Hex(secret));
  }

  removeAllowedHost(hostId: string): void {
    this.expectedRegistrySecrets.delete(hostId.trim().toLowerCase());
  }

  private setupHostWss(): void {
    this.hostWss.on('connection', (ws: WebSocket, req?: http.IncomingMessage) => {
      let registeredHost: RegisteredRelayHost | null = null;
      let expectedUpgradeHostId = '';
      let headerSecret = '';
      let headerToken = '';
      let headerSig = '';
      let headerTs = 0;
      let headerNonce = '';
      try {
        if (req?.url) {
          const reqUrl = new URL(req.url, 'http://127.0.0.1');
          expectedUpgradeHostId = String(reqUrl.searchParams.get('hostId') ?? '')
            .trim()
            .toLowerCase();
        }
        const rawHdrSecret = req?.headers?.['x-cuyara-relay-secret'];
        if (typeof rawHdrSecret === 'string') {
          headerSecret = rawHdrSecret.trim();
        }
        const rawToken = req?.headers?.['x-cuyara-host-token'];
        if (typeof rawToken === 'string') {
          headerToken = rawToken.trim();
        }
        const rawSig = req?.headers?.['x-cuyara-host-sig'];
        if (typeof rawSig === 'string') headerSig = rawSig.trim();
        const rawTs = Number(req?.headers?.['x-cuyara-host-ts']);
        if (Number.isFinite(rawTs)) headerTs = rawTs;
        const rawNonce = req?.headers?.['x-cuyara-host-nonce'];
        if (typeof rawNonce === 'string') headerNonce = rawNonce.trim();
      } catch {
        // Ignore parse error
      }

      const authTimer = setTimeout(() => {
        if (!registeredHost) {
          try {
            ws.close(4001, 'RELAY_AUTH_TIMEOUT');
          } catch {
            ws.terminate();
          }
        }
      }, 10_000);
      if (typeof (authTimer as { unref?: () => void }).unref === 'function') {
        (authTimer as { unref: () => void }).unref();
      }

      ws.on('message', (raw) => {
        let msg: Record<string, unknown>;
        try {
          msg = JSON.parse(raw.toString()) as Record<string, unknown>;
        } catch {
          return;
        }

        if (msg.type === 'register') {
          const hostId = normalizeHubHostId(msg.hostId);
          const hostSecret = String(msg.hostSecret ?? '').trim();
          const sessionToken = String(msg.sessionToken ?? headerToken ?? '').trim();
          const hostLabel = String(msg.hostLabel ?? 'CUYARA Core Host').trim().slice(0, 60);

          if (!HUB_HOST_ID_REGEX.test(hostId)) {
            ws.send(JSON.stringify({ type: 'register_ack', ok: false, error: 'INVALID_CREDENTIALS' }));
            ws.close(4003, 'INVALID_CREDENTIALS');
            return;
          }

          if (expectedUpgradeHostId && hostId !== expectedUpgradeHostId) {
            ws.send(JSON.stringify({ type: 'register_ack', ok: false, error: 'HOST_ID_MISMATCH' }));
            ws.close(4003, 'HOST_ID_MISMATCH');
            return;
          }

          const bound = this.boundHosts.get(hostId);
          const verifiedTokenClaims = sessionToken
            ? this.verifyHostSessionToken(sessionToken, hostId)
            : null;
          const verifiedHeaderPop = Boolean(
            bound &&
              headerSig &&
              headerNonce.length >= 8 &&
              Math.abs(Date.now() - headerTs) <= 5 * 60_000 &&
              verifyHubEcdsaSha256(bound.publicKeyJwk, `ws:${hostId}:${headerTs}:${headerNonce}`, headerSig)
          );

          let authHash = '';
          if (verifiedTokenClaims || verifiedHeaderPop) {
            authHash = sha256Hex(`ecdsa:${bound!.fingerprint}:v${bound!.credentialVersion}`);
          } else {
            if (hostSecret.length < 16) {
              ws.send(JSON.stringify({ type: 'register_ack', ok: false, error: 'INVALID_CREDENTIALS' }));
              ws.close(4003, 'INVALID_CREDENTIALS');
              return;
            }
            const candidateHash = sha256Hex(hostSecret);
            if (headerSecret && !timingSafeHexEqual(sha256Hex(headerSecret), candidateHash)) {
              ws.send(JSON.stringify({ type: 'register_ack', ok: false, error: 'SECRET_MISMATCH' }));
              ws.close(4003, 'SECRET_MISMATCH');
              return;
            }
            const preAuthorizedHash = this.expectedRegistrySecrets.get(hostId);
            if ((this.requireKnownHosts || bound) && !preAuthorizedHash) {
              ws.send(JSON.stringify({ type: 'register_ack', ok: false, error: bound ? 'TOKEN_OR_SIGNATURE_REQUIRED' : 'UNKNOWN_HOST' }));
              ws.close(4003, bound ? 'TOKEN_OR_SIGNATURE_REQUIRED' : 'UNKNOWN_HOST');
              return;
            }
            if (preAuthorizedHash && !timingSafeHexEqual(candidateHash, preAuthorizedHash)) {
              ws.send(JSON.stringify({ type: 'register_ack', ok: false, error: 'SECRET_MISMATCH' }));
              ws.close(4003, 'SECRET_MISMATCH');
              return;
            }
            authHash = candidateHash;
          }

          const existing = this.hosts.get(hostId);
          if (existing) {
            if (!timingSafeHexEqual(authHash, existing.hostSecretHash)) {
              ws.send(JSON.stringify({ type: 'register_ack', ok: false, error: 'HOST_ID_IN_USE' }));
              ws.close(4003, 'HOST_ID_IN_USE');
              return;
            }
            for (const clientWs of existing.clientWsStreams.values()) {
              try {
                clientWs.close(1012, 'HOST_RECONNECTED');
              } catch {
                // Ignore
              }
            }
            for (const pending of existing.pendingHttp.values()) {
              clearTimeout(pending.timer);
              pending.reject(new Error('Host tunnel reconnected'));
            }
            try {
              existing.socket.close(1000, 'REPLACED_BY_RECONNECT');
            } catch {
              // Ignore
            }
          }

          clearTimeout(authTimer);
          registeredHost = {
            hostId,
            hostSecretHash: authHash,
            hostLabel,
            socket: ws,
            connectedAtMs: Date.now(),
            lastHeartbeatAtMs: Date.now(),
            pendingHttp: new Map(),
            pendingChunkedResponses: new Map(),
            clientWsStreams: new Map(),
          };
          this.hosts.set(hostId, registeredHost);
          ws.send(JSON.stringify({ type: 'register_ack', ok: true, hostId }));
          return;
        }

        if (!registeredHost) return;
        registeredHost.lastHeartbeatAtMs = Date.now();

        if (msg.type === 'ping') {
          ws.send(
            JSON.stringify({
              type: 'pong',
              ...(msg.ts !== undefined ? { ts: msg.ts } : {}),
            })
          );
          return;
        }

        if (msg.type === 'http_response_start') {
          const reqId = String(msg.reqId ?? '');
          if (reqId && registeredHost.pendingHttp.has(reqId)) {
            registeredHost.pendingChunkedResponses.set(reqId, {
              status: Number(msg.status) || 200,
              headers:
                msg.headers && typeof msg.headers === 'object'
                  ? (msg.headers as Record<string, string>)
                  : {},
              chunks: [],
              totalB64Len: 0,
            });
          }
          return;
        }

        if (msg.type === 'http_response_chunk') {
          const reqId = String(msg.reqId ?? '');
          const entry = registeredHost.pendingChunkedResponses.get(reqId);
          if (!entry) return;
          const chunkB64 = typeof msg.chunkB64 === 'string' ? msg.chunkB64 : '';
          entry.totalB64Len += chunkB64.length;
          if (Math.ceil((entry.totalB64Len * 3) / 4) > MAX_RELAY_BODY_BYTES) {
            registeredHost.pendingChunkedResponses.delete(reqId);
            const pending = registeredHost.pendingHttp.get(reqId);
            if (pending) {
              clearTimeout(pending.timer);
              registeredHost.pendingHttp.delete(reqId);
              pending.reject(new Error('RELAY_BODY_TOO_LARGE'));
            }
            return;
          }
          entry.chunks.push(chunkB64);
          return;
        }

        if (msg.type === 'http_response_end') {
          const reqId = String(msg.reqId ?? '');
          const entry = registeredHost.pendingChunkedResponses.get(reqId);
          registeredHost.pendingChunkedResponses.delete(reqId);
          const pending = registeredHost.pendingHttp.get(reqId);
          if (pending && entry) {
            clearTimeout(pending.timer);
            registeredHost.pendingHttp.delete(reqId);
            pending.resolve({
              type: 'http_response',
              reqId,
              status: entry.status,
              headers: entry.headers,
              bodyB64: entry.chunks.join(''),
            });
          }
          return;
        }

        if (msg.type === 'http_response') {
          const reqId = String(msg.reqId ?? '');
          registeredHost.pendingChunkedResponses.delete(reqId);
          const pending = registeredHost.pendingHttp.get(reqId);
          if (pending) {
            clearTimeout(pending.timer);
            registeredHost.pendingHttp.delete(reqId);
            pending.resolve({
              type: 'http_response',
              reqId,
              status: Number(msg.status) || 502,
              headers:
                msg.headers && typeof msg.headers === 'object'
                  ? (msg.headers as Record<string, string>)
                  : {},
              bodyB64: typeof msg.bodyB64 === 'string' ? msg.bodyB64 : '',
            });
          }
          return;
        }

        if (msg.type === 'ws_frame') {
          const streamId = String(msg.streamId ?? '');
          const targetWs = registeredHost.clientWsStreams.get(streamId);
          if (targetWs && targetWs.readyState === WebSocket.OPEN) {
            const isBinary = Boolean(msg.isBinary);
            if (isBinary && typeof msg.dataB64 === 'string') {
              targetWs.send(Buffer.from(msg.dataB64, 'base64'), { binary: true });
            } else if (typeof msg.data === 'string') {
              targetWs.send(msg.data, { binary: false });
            }
          }
          return;
        }

        if (msg.type === 'ws_close') {
          const streamId = String(msg.streamId ?? '');
          const targetWs = registeredHost.clientWsStreams.get(streamId);
          if (targetWs) {
            registeredHost.clientWsStreams.delete(streamId);
            try {
              targetWs.close(Number(msg.code) || 1000, String(msg.reason ?? '').slice(0, 120));
            } catch {
              targetWs.terminate();
            }
          }
        }
      });

      ws.on('close', () => {
        clearTimeout(authTimer);
        if (!registeredHost) return;
        const current = this.hosts.get(registeredHost.hostId);
        if (current && current.socket === ws) {
          this.hosts.delete(registeredHost.hostId);
          for (const pending of registeredHost.pendingHttp.values()) {
            clearTimeout(pending.timer);
            pending.reject(new Error('Remote host tunnel disconnected'));
          }
          for (const clientWs of registeredHost.clientWsStreams.values()) {
            try {
              clientWs.close(1013, 'HOST_OFFLINE');
            } catch {
              clientWs.terminate();
            }
          }
        }
      });
    });
  }

  private setupClientWss(): void {
    this.clientWss.on(
      'connection',
      (
        ws: WebSocket,
        req: http.IncomingMessage,
        ctx: { hostId: string; targetPathAndQuery: string; clientIp: string }
      ) => {
        const host = this.hosts.get(ctx.hostId);
        if (!host || host.socket.readyState !== WebSocket.OPEN) {
          ws.close(1013, 'HOST_OFFLINE');
          return;
        }
        const streamId = `wstr_${crypto.randomBytes(8).toString('hex')}`;
        host.clientWsStreams.set(streamId, ws);

        host.socket.send(
          JSON.stringify({
            type: 'ws_open',
            streamId,
            path: ctx.targetPathAndQuery,
            headers: flattenRequestHeaders(req.headers),
            clientIp: ctx.clientIp,
          })
        );

        ws.on('message', (data, isBinary) => {
          const liveHost = this.hosts.get(ctx.hostId);
          if (!liveHost || liveHost.socket.readyState !== WebSocket.OPEN) {
            ws.close(1013, 'HOST_OFFLINE');
            return;
          }
          liveHost.socket.send(
            JSON.stringify({
              type: 'ws_frame',
              streamId,
              isBinary,
              data: isBinary ? undefined : data.toString(),
              dataB64: isBinary ? Buffer.from(data as Buffer).toString('base64') : undefined,
            })
          );
        });

        ws.on('close', (code, reason) => {
          const liveHost = this.hosts.get(ctx.hostId);
          if (liveHost) {
            liveHost.clientWsStreams.delete(streamId);
            if (liveHost.socket.readyState === WebSocket.OPEN) {
              liveHost.socket.send(
                JSON.stringify({
                  type: 'ws_close',
                  streamId,
                  code,
                  reason: reason.toString(),
                })
              );
            }
          }
        });
      }
    );
  }

  hasConnectedHost(hostId: string): boolean {
    const host = this.hosts.get(hostId.trim().toLowerCase());
    return Boolean(host && host.socket.readyState === WebSocket.OPEN);
  }

  getConnectedHostCount(): number {
    return this.hosts.size;
  }

  handleUpgrade(request: http.IncomingMessage, socket: Duplex, head: Buffer): boolean {
    let parsed: URL;
    try {
      parsed = new URL(request.url || '/', 'http://127.0.0.1');
    } catch {
      return false;
    }

    if (parsed.pathname === '/ws/relay-host') {
      this.hostWss.handleUpgrade(request, socket, head, (ws) => {
        this.hostWss.emit('connection', ws, request);
      });
      return true;
    }

    const remoteWsMatch = parsed.pathname.match(/^\/remote\/([a-z0-9-]{4,48})\/ws\/bot$/i);
    if (remoteWsMatch) {
      const hostId = remoteWsMatch[1].toLowerCase();
      if (!this.hasConnectedHost(hostId)) {
        socket.write('HTTP/1.1 503 Service Unavailable\r\nConnection: close\r\n\r\n');
        socket.destroy();
        return true;
      }
      const targetPathAndQuery = `/ws/bot${parsed.search}`;
      const clientIp = String(request.socket?.remoteAddress ?? 'remote');
      this.clientWss.handleUpgrade(request, socket, head, (ws) => {
        this.clientWss.emit('connection', ws, request, {
          hostId,
          targetPathAndQuery,
          clientIp,
        });
      });
      return true;
    }

    return false;
  }

  async handleHttpRequest(req: http.IncomingMessage, res: http.ServerResponse): Promise<boolean> {
    let parsed: URL;
    try {
      parsed = new URL(req.url || '/', 'http://127.0.0.1');
    } catch {
      return false;
    }

    if (parsed.pathname === '/relay/health') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          ok: true,
          service: 'cuyara-remote-relay-hub',
          connectedHosts: this.hosts.size,
        })
      );
      return true;
    }

    if (parsed.pathname === '/api/relay/provision' || parsed.pathname === '/api/relay/rotate') {
      const method = (req.method ?? 'GET').toUpperCase();
      if (method !== 'POST') {
        res.writeHead(405, { 'Content-Type': 'application/json', Allow: 'POST' });
        res.end(JSON.stringify({ ok: false, error: 'METHOD_NOT_ALLOWED' }));
        return true;
      }
      let bodyBuf: Buffer;
      try {
        bodyBuf = await readIncomingBody(req);
      } catch {
        res.writeHead(413, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: 'PAYLOAD_TOO_LARGE' }));
        return true;
      }
      let payload: Record<string, unknown> = {};
      try {
        payload = JSON.parse(bodyBuf.toString('utf8')) as Record<string, unknown>;
      } catch {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: 'INVALID_JSON' }));
        return true;
      }

      const rawQueryOrHeaderHost =
        parsed.searchParams.get('hostId') ??
        (typeof req.headers['x-cuyara-host-id'] === 'string' ? req.headers['x-cuyara-host-id'] : '');
      const queryOrHeaderHostId = normalizeHubHostId(rawQueryOrHeaderHost);
      if (String(rawQueryOrHeaderHost).trim() && !HUB_HOST_ID_REGEX.test(queryOrHeaderHostId)) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: 'INVALID_HOST_ID' }));
        return true;
      }
      const bodyHostId = normalizeHubHostId(payload.hostId);
      if (queryOrHeaderHostId && bodyHostId && queryOrHeaderHostId !== bodyHostId) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: 'HOST_ID_MISMATCH' }));
        return true;
      }
      const hostId = bodyHostId || queryOrHeaderHostId;

      if (parsed.pathname === '/api/relay/provision') {
        const timestamp = Number(payload.timestamp);
        const nonce = String(payload.nonce ?? '').trim();
        const signature = String(payload.signature ?? '').trim();
        const publicKeyJwk = payload.publicKeyJwk as JsonWebKey | undefined;
        if (!HUB_HOST_ID_REGEX.test(hostId)) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: false, error: 'INVALID_HOST_ID' }));
          return true;
        }
        if (
          !isValidHubP256Jwk(publicKeyJwk) ||
          !Number.isFinite(timestamp) ||
          Math.abs(Date.now() - timestamp) > POP_MAX_SKEW_MS ||
          nonce.length < 8
        ) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: false, error: 'INVALID_PROVISION_PAYLOAD' }));
          return true;
        }
      const proofOk = verifyHubEcdsaSha256(
        publicKeyJwk,
        `provision:${hostId}:${timestamp}:${nonce}`,
        signature
      );
      if (!proofOk) {
        res.writeHead(401, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: 'INVALID_SIGNATURE' }));
        return true;
      }
      const fingerprint = computeHubJwkFingerprint(publicKeyJwk);
      const existing = this.boundHosts.get(hostId);
      const expectedPreSecret = this.expectedRegistrySecrets.get(hostId);
      const hdrSecret = String(req.headers['x-cuyara-relay-secret'] ?? '').trim();
      const hasSecretOverride = Boolean(
        expectedPreSecret && hdrSecret && timingSafeHexEqual(sha256Hex(hdrSecret), expectedPreSecret)
      );
      let boundRecord: BoundRelayHostRecord;
      if (!existing) {
        if (this.requireKnownHosts && (!expectedPreSecret || !hasSecretOverride)) {
          res.writeHead(403, { 'Content-Type': 'application/json' });
          res.end(
            JSON.stringify({
              ok: false,
              error: expectedPreSecret ? 'SECRET_MISMATCH' : 'UNKNOWN_HOST',
            })
          );
          return true;
        }
        boundRecord = {
          hostId,
          publicKeyJwk: toPublicHubEcJwk(publicKeyJwk),
          fingerprint,
          credentialVersion: 1,
          boundAtMs: Date.now(),
        };
        this.boundHosts.set(hostId, boundRecord);
      } else if (existing.fingerprint !== fingerprint) {
        if (!hasSecretOverride) {
          res.writeHead(403, { 'Content-Type': 'application/json' });
          res.end(
            JSON.stringify({
              ok: false,
              error: 'HOST_ALREADY_CLAIMED',
              detail: 'Host ID sudah terikat ke instalasi perangkat lain.',
            })
          );
          return true;
        }
        boundRecord = {
          hostId,
          publicKeyJwk: toPublicHubEcJwk(publicKeyJwk),
          fingerprint,
          credentialVersion: existing.credentialVersion + 1,
          boundAtMs: Date.now(),
        };
        this.boundHosts.set(hostId, boundRecord);
      } else {
        boundRecord = existing;
      }
      const { token, expiresAtMs } = this.signHostSessionToken(boundRecord);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          ok: true,
          hostId,
          fingerprint: boundRecord.fingerprint,
          credentialVersion: boundRecord.credentialVersion,
          sessionToken: token,
          expiresAtMs,
        })
      );
      return true;
    }

      const timestamp = Number(payload.timestamp);
      const nonce = String(payload.nonce ?? '').trim();
      const oldSignature = String(payload.oldSignature ?? '').trim();
      const newSignature = String(payload.newSignature ?? '').trim();
      const newPublicKeyJwk = payload.newPublicKeyJwk as JsonWebKey | undefined;
      if (!HUB_HOST_ID_REGEX.test(hostId)) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: 'INVALID_HOST_ID' }));
        return true;
      }
      const existing = this.boundHosts.get(hostId);
      if (!existing) {
        res.writeHead(404, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: 'HOST_NOT_PROVISIONED' }));
        return true;
      }
      if (
        !isValidHubP256Jwk(newPublicKeyJwk) ||
        !Number.isFinite(timestamp) ||
        Math.abs(Date.now() - timestamp) > POP_MAX_SKEW_MS ||
        nonce.length < 8
      ) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: 'INVALID_ROTATE_PAYLOAD' }));
        return true;
      }
      const newFingerprint = computeHubJwkFingerprint(newPublicKeyJwk);
      const oldOk = verifyHubEcdsaSha256(
        existing.publicKeyJwk,
        `rotate-old:${hostId}:${newFingerprint}:${timestamp}:${nonce}`,
        oldSignature
      );
      const newOk = verifyHubEcdsaSha256(
        newPublicKeyJwk,
        `rotate-new:${hostId}:${newFingerprint}:${timestamp}:${nonce}`,
        newSignature
      );
      if (!oldOk || !newOk) {
        res.writeHead(401, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: 'INVALID_ROTATE_SIGNATURE' }));
        return true;
      }
      const nextRecord: BoundRelayHostRecord = {
        hostId,
        publicKeyJwk: toPublicHubEcJwk(newPublicKeyJwk),
        fingerprint: newFingerprint,
        credentialVersion: existing.credentialVersion + 1,
        boundAtMs: Date.now(),
      };
      this.boundHosts.set(hostId, nextRecord);
      const { token, expiresAtMs } = this.signHostSessionToken(nextRecord);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          ok: true,
          hostId,
          fingerprint: nextRecord.fingerprint,
          credentialVersion: nextRecord.credentialVersion,
          sessionToken: token,
          expiresAtMs,
        })
      );
      return true;
    }

    const match = parsed.pathname.match(/^\/remote\/([a-z0-9-]{4,48})(\/.*)?$/i);
    if (!match) return false;

    const hostId = match[1].toLowerCase();
    // Force trailing slash on /remote/:hostId so SPA relative assets and URL params stay consistent
    if (!match[2]) {
      res.writeHead(302, {
        Location: `/remote/${encodeURIComponent(hostId)}/${parsed.search}`,
      });
      res.end();
      return true;
    }

    const host = this.hosts.get(hostId);
    if (!host || host.socket.readyState !== WebSocket.OPEN) {
      res.writeHead(503, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          error: 'Perangkat utama CUYARA Core sedang offline atau belum tersambung ke Relay.',
          code: 'REMOTE_HOST_OFFLINE',
          hostId,
        })
      );
      return true;
    }

    if (host.pendingHttp.size >= MAX_PENDING_PER_HOST) {
      res.writeHead(429, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Terlalu banyak permintaan bersamaan ke host remote.' }));
      return true;
    }

    let bodyBuf: Buffer;
    try {
      bodyBuf = await readIncomingBody(req);
    } catch {
      res.writeHead(413, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Payload permintaan melebihi batas 8 MB.' }));
      return true;
    }

    const subPath = match[2] || '/';
    const forwardPath = `${subPath}${parsed.search}`;
    const reqId = `hr_${crypto.randomBytes(8).toString('hex')}`;
    const clientIp = String(req.socket?.remoteAddress ?? 'remote');

    const bodyB64 = bodyBuf.toString('base64');
    const method = String(req.method ?? 'GET').toUpperCase();
    const headers = flattenRequestHeaders(req.headers);

    try {
      const response = await new Promise<RelayHttpResponsePayload>((resolve, reject) => {
        const timer = setTimeout(() => {
          host.pendingHttp.delete(reqId);
          host.pendingChunkedResponses.delete(reqId);
          reject(new Error('REMOTE_TUNNEL_TIMEOUT'));
        }, HTTP_PROXY_TIMEOUT_MS);
        if (typeof (timer as { unref?: () => void }).unref === 'function') {
          (timer as { unref: () => void }).unref();
        }
        host.pendingHttp.set(reqId, { resolve, reject, timer });
        if (bodyB64.length <= CHUNK_THRESHOLD_B64_CHARS) {
          const payload: RelayHttpRequestPayload = {
            type: 'http_request',
            reqId,
            method,
            path: forwardPath,
            headers,
            bodyB64,
            clientIp,
          };
          host.socket.send(JSON.stringify(payload));
        } else {
          host.socket.send(
            JSON.stringify({
              type: 'http_request_start',
              reqId,
              method,
              path: forwardPath,
              headers,
              clientIp,
            })
          );
          for (let offset = 0; offset < bodyB64.length; offset += CHUNK_B64_SIZE) {
            host.socket.send(
              JSON.stringify({
                type: 'http_request_chunk',
                reqId,
                chunkB64: bodyB64.slice(offset, offset + CHUNK_B64_SIZE),
              })
            );
          }
          host.socket.send(JSON.stringify({ type: 'http_request_end', reqId }));
        }
      });

      const outHeaders: Record<string, string> = {};
      for (const [k, v] of Object.entries(response.headers || {})) {
        if (!HOP_BY_HOP_HEADERS.has(k.toLowerCase()) && typeof v === 'string') {
          outHeaders[k] = v;
        }
      }
      const status = response.status || 200;
      res.writeHead(status, outHeaders);
      if (status === 204 || status === 205 || status === 304) {
        res.end();
      } else {
        res.end(response.bodyB64 ? Buffer.from(response.bodyB64, 'base64') : Buffer.alloc(0));
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      res.writeHead(msg === 'REMOTE_TUNNEL_TIMEOUT' ? 504 : 502, {
        'Content-Type': 'application/json',
      });
      res.end(
        JSON.stringify({
          error:
            msg === 'REMOTE_TUNNEL_TIMEOUT'
              ? 'Host CUYARA Core tidak merespons tepat waktu melalui tunnel.'
              : 'Koneksi tunnel ke host CUYARA Core terputus.',
          code: msg,
        })
      );
    }

    return true;
  }

  close(): void {
    for (const host of this.hosts.values()) {
      for (const pending of host.pendingHttp.values()) {
        clearTimeout(pending.timer);
        pending.reject(new Error('Relay hub shutdown'));
      }
      for (const clientWs of host.clientWsStreams.values()) {
        try {
          clientWs.close(1001, 'RELAY_SHUTDOWN');
        } catch {
          clientWs.terminate();
        }
      }
      try {
        host.socket.close(1001, 'RELAY_SHUTDOWN');
      } catch {
        host.socket.terminate();
      }
    }
    this.hosts.clear();
    this.hostWss.close();
    this.clientWss.close();
  }
}
