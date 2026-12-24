/**
 * CUYARA Core — Free-Tier Cloudflare Workers + Durable Objects Reverse Tunnel Relay (Rp0)
 *
 * Arsitektur tanpa VPS berbayar, tanpa port-forwarding, dan tanpa IP publik statis:
 * - HP A (CUYARA Host) membuka outbound WebSocket ke `/ws/relay-host?hostId=<hostId>`
 *   dengan header `x-cuyara-relay-secret` + frame registrasi `{ type: 'register', hostId, hostSecret }`.
 * - HP B / Laptop Remote membuka `https://<worker>.workers.dev/remote/<hostId>/?rt_pair=...`
 * - Durable Object `RelayHostRoom` (dengan WebSocket Hibernation API) menyalurkan HTTP
 *   request/response (`http_request`/`http_response`) dan WebSocket (`ws_open`/`ws_frame`/`ws_close`)
 *   langsung ke HP A tanpa menyimpan kredensial WhatsApp, PIN Owner, atau API Key.
 *
 * Batas Cloudflare Workers Free Plan (transparan):
 * - 100.000 permintaan/hari, 10ms CPU time per invocation
 * - WebSocket Hibernation (`acceptWebSocket` + `setWebSocketAutoResponse` ping->pong) menjaga
 *   tunnel idle tetap hemat kuota tanpa biaya bulanan (Rp0).
 */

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
  // Cegah spoofing header internal tunnel dari klien eksternal
  'x-cuyara-remote-tunnel-internal',
  'x-cuyara-remote-transport',
  'x-cuyara-remote-client-ip',
]);

const MAX_RELAY_BODY_BYTES = 8 * 1024 * 1024;
const CHUNK_THRESHOLD_B64_CHARS = 520_000; // ~390 KiB binary -> safely < 1 MiB Cloudflare WS frame limit
const CHUNK_B64_SIZE = 440_000;
const HTTP_PROXY_TIMEOUT_MS = 25_000;
const NULL_BODY_STATUSES = new Set([101, 204, 205, 304]);
const HOST_ID_REGEX = /^[a-z0-9](?:[a-z0-9-]{2,46}[a-z0-9])?$/;
const TOKEN_TTL_MS = 60 * 60 * 1000; // 1 hour short-lived host tunnel token
const POP_MAX_SKEW_MS = 5 * 60 * 1000;

function normalizeHostId(raw) {
  const trimmed = String(raw || '').trim();
  if (!trimmed || /[/\\:?#@&{}()\[\]\s]/.test(trimmed) || trimmed.includes('..')) {
    return '';
  }
  return trimmed.toLowerCase();
}

function timingSafeEqualString(a, b) {
  const enc = new TextEncoder();
  const ab = enc.encode(String(a || ''));
  const bb = enc.encode(String(b || ''));
  if (ab.length !== bb.length || ab.length === 0) return false;
  let diff = 0;
  for (let i = 0; i < ab.length; i += 1) {
    diff |= ab[i] ^ bb[i];
  }
  return diff === 0;
}

function base64UrlEncodeBytes(bytes) {
  const bin = [];
  for (let i = 0; i < bytes.length; i += 1) {
    bin.push(String.fromCharCode(bytes[i]));
  }
  return btoa(bin.join('')).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlDecodeToBytes(b64u) {
  const clean = String(b64u || '').replace(/-/g, '+').replace(/_/g, '/');
  const padded = clean + '='.repeat((4 - (clean.length % 4)) % 4);
  const bin = atob(padded);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}

function isValidP256Jwk(jwk) {
  return Boolean(
    jwk &&
      typeof jwk === 'object' &&
      jwk.kty === 'EC' &&
      jwk.crv === 'P-256' &&
      typeof jwk.x === 'string' &&
      jwk.x.length >= 32 &&
      typeof jwk.y === 'string' &&
      jwk.y.length >= 32
  );
}

function toPublicEcJwk(jwk) {
  return {
    kty: 'EC',
    crv: 'P-256',
    x: String(jwk.x),
    y: String(jwk.y),
    ext: true,
  };
}

async function computeJwkFingerprint(jwk) {
  const canonical = `${jwk.kty || ''}|${jwk.crv || ''}|${jwk.x || ''}|${jwk.y || ''}`;
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(canonical));
  const bytes = new Uint8Array(digest);
  let hex = '';
  for (let i = 0; i < bytes.length; i += 1) {
    hex += bytes[i].toString(16).padStart(2, '0');
  }
  return hex.slice(0, 16);
}

async function verifyEcdsaSha256(jwk, payloadStr, sigBase64Url) {
  if (!isValidP256Jwk(jwk) || !payloadStr || !sigBase64Url) return false;
  try {
    const cryptoKey = await crypto.subtle.importKey(
      'jwk',
      toPublicEcJwk(jwk),
      { name: 'ECDSA', namedCurve: 'P-256' },
      false,
      ['verify']
    );
    const sigBytes = base64UrlDecodeToBytes(sigBase64Url);
    if (sigBytes.length !== 64) return false;
    return await crypto.subtle.verify(
      { name: 'ECDSA', hash: 'SHA-256' },
      cryptoKey,
      sigBytes,
      new TextEncoder().encode(payloadStr)
    );
  } catch {
    return false;
  }
}

async function signRoomToken(hmacSecretHex, claims) {
  const keyBytes = new TextEncoder().encode(hmacSecretHex);
  const key = await crypto.subtle.importKey(
    'raw',
    keyBytes,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const payloadB64 = base64UrlEncodeBytes(new TextEncoder().encode(JSON.stringify(claims)));
  const sigBuf = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payloadB64));
  const sigB64 = base64UrlEncodeBytes(new Uint8Array(sigBuf));
  return `cuy_tok.${payloadB64}.${sigB64}`;
}

async function verifyRoomToken(hmacSecretHex, tokenStr) {
  if (!hmacSecretHex || !tokenStr || !tokenStr.startsWith('cuy_tok.')) return null;
  const parts = tokenStr.split('.');
  if (parts.length !== 3) return null;
  const [, payloadB64, sigB64] = parts;
  try {
    const key = await crypto.subtle.importKey(
      'raw',
      new TextEncoder().encode(hmacSecretHex),
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['verify']
    );
    const sigBytes = base64UrlDecodeToBytes(sigB64);
    const ok = await crypto.subtle.verify(
      'HMAC',
      key,
      sigBytes,
      new TextEncoder().encode(payloadB64)
    );
    if (!ok) return null;
    const claims = JSON.parse(new TextDecoder().decode(base64UrlDecodeToBytes(payloadB64)));
    if (!claims || typeof claims.expiresAtMs !== 'number' || Date.now() >= claims.expiresAtMs) {
      return null;
    }
    return claims;
  } catch {
    return null;
  }
}

function arrayBufferToBase64(buffer) {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

function textToBase64(text) {
  return arrayBufferToBase64(new TextEncoder().encode(String(text || '')).buffer);
}

function base64ToUint8Array(b64) {
  if (!b64) return new Uint8Array(0);
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

function extractClientIp(request) {
  return (
    request.headers.get('cf-connecting-ip') ||
    request.headers.get('x-real-ip') ||
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    'cloudflare-client'
  );
}

function collectSafeHeaders(requestHeaders) {
  const headers = {};
  for (const [k, v] of requestHeaders.entries()) {
    const lower = k.toLowerCase();
    if (!HOP_BY_HOP_HEADERS.has(lower) && !lower.startsWith('x-cuyara-remote-tunnel')) {
      headers[lower] = v;
    }
  }
  return headers;
}

export class RelayHostRoom {
  constructor(state, env) {
    this.state = state;
    this.env = env;
    this.pendingHttp = new Map();
    this.pendingChunkedResponses = new Map();
    this.legacyHostSocket = null;
    this.legacyClientWs = new Map();
    this.memoryBoundHost = null;
    this.memoryHmacSecret = null;

    // Auto-reply static heartbeat `{"type":"ping"}` -> `{"type":"pong"}` without waking the DO
    if (
      this.state &&
      typeof this.state.setWebSocketAutoResponse === 'function' &&
      typeof WebSocketRequestResponsePair === 'function'
    ) {
      try {
        this.state.setWebSocketAutoResponse(
          new WebSocketRequestResponsePair('{"type":"ping"}', '{"type":"pong"}')
        );
      } catch {
        // Non-fatal if environment lacks WebSocketRequestResponsePair
      }
    }
  }

  async getBoundHost() {
    if (this.memoryBoundHost) return this.memoryBoundHost;
    if (this.state?.storage && typeof this.state.storage.get === 'function') {
      const stored = await this.state.storage.get('boundHost');
      if (stored) {
        this.memoryBoundHost = stored;
        return stored;
      }
    }
    return null;
  }

  async setBoundHost(record) {
    this.memoryBoundHost = record;
    if (this.state?.storage && typeof this.state.storage.put === 'function') {
      await this.state.storage.put('boundHost', record);
    }
  }

  async getOrCreateHmacSecret(forceRotate = false) {
    if (!forceRotate && this.memoryHmacSecret) return this.memoryHmacSecret;
    if (!forceRotate && this.state?.storage && typeof this.state.storage.get === 'function') {
      const stored = await this.state.storage.get('roomHmacSecret');
      if (typeof stored === 'string' && stored.length >= 32) {
        this.memoryHmacSecret = stored;
        return stored;
      }
    }
    const rand = new Uint8Array(32);
    crypto.getRandomValues(rand);
    let hex = '';
    for (let i = 0; i < rand.length; i += 1) {
      hex += rand[i].toString(16).padStart(2, '0');
    }
    this.memoryHmacSecret = hex;
    if (this.state?.storage && typeof this.state.storage.put === 'function') {
      await this.state.storage.put('roomHmacSecret', hex);
    }
    return hex;
  }

  usesHibernationApi() {
    return Boolean(
      this.state &&
        typeof this.state.acceptWebSocket === 'function' &&
        typeof this.state.getWebSockets === 'function'
    );
  }

  getSocketMeta(ws) {
    if (ws && typeof ws.deserializeAttachment === 'function') {
      return ws.deserializeAttachment() || null;
    }
    return ws?.__cuyaraMeta || null;
  }

  setSocketMeta(ws, meta) {
    if (ws && typeof ws.serializeAttachment === 'function') {
      ws.serializeAttachment(meta);
    }
    if (ws) {
      ws.__cuyaraMeta = meta;
    }
  }

  getActiveHostSocket() {
    if (this.usesHibernationApi()) {
      const hostSockets = this.state.getWebSockets('host');
      for (const ws of hostSockets) {
        const meta = this.getSocketMeta(ws);
        const readyOk = typeof ws.readyState === 'number' ? ws.readyState === 1 : true;
        if (readyOk && meta && meta.registered) {
          return ws;
        }
      }
      return null;
    }
    if (
      this.legacyHostSocket &&
      (typeof this.legacyHostSocket.readyState !== 'number' || this.legacyHostSocket.readyState === 1) &&
      this.getSocketMeta(this.legacyHostSocket)?.registered
    ) {
      return this.legacyHostSocket;
    }
    return null;
  }

  getAllHostSockets() {
    if (this.usesHibernationApi()) {
      return this.state.getWebSockets('host');
    }
    return this.legacyHostSocket ? [this.legacyHostSocket] : [];
  }

  getClientSocket(streamId) {
    if (this.usesHibernationApi()) {
      const list = this.state.getWebSockets(`client:${streamId}`);
      return list.length > 0 ? list[0] : null;
    }
    return this.legacyClientWs.get(streamId) || null;
  }

  getAllClientSockets() {
    if (this.usesHibernationApi()) {
      return this.state.getWebSockets('client');
    }
    return Array.from(this.legacyClientWs.values());
  }

  async fetch(request) {
    const url = new URL(request.url);
    const pathname = url.pathname;

    if (pathname === '/api/relay/provision' && request.method === 'POST') {
      let body = null;
      try {
        body = await request.json();
      } catch {
        return new Response(JSON.stringify({ ok: false, error: 'INVALID_JSON' }), {
          status: 400,
          headers: { 'content-type': 'application/json' },
        });
      }
      const headerOrQueryHostId = normalizeHostId(
        url.searchParams.get('hostId') || request.headers.get('x-cuyara-host-id') || ''
      );
      const hostId = normalizeHostId(body?.hostId);
      if (headerOrQueryHostId && hostId && headerOrQueryHostId !== hostId) {
        return new Response(JSON.stringify({ ok: false, error: 'HOST_ID_MISMATCH' }), {
          status: 400,
          headers: { 'content-type': 'application/json' },
        });
      }
      const timestamp = Number(body?.timestamp);
      const nonce = String(body?.nonce || '').trim();
      const signature = String(body?.signature || '').trim();
      const jwk = body?.publicKeyJwk;
      if (
        !HOST_ID_REGEX.test(hostId) ||
        !isValidP256Jwk(jwk) ||
        !Number.isFinite(timestamp) ||
        Math.abs(Date.now() - timestamp) > POP_MAX_SKEW_MS ||
        nonce.length < 8
      ) {
        return new Response(JSON.stringify({ ok: false, error: 'INVALID_PROVISION_PAYLOAD' }), {
          status: 400,
          headers: { 'content-type': 'application/json' },
        });
      }

      const proofOk = await verifyEcdsaSha256(
        jwk,
        `provision:${hostId}:${timestamp}:${nonce}`,
        signature
      );
      if (!proofOk) {
        return new Response(JSON.stringify({ ok: false, error: 'INVALID_SIGNATURE' }), {
          status: 401,
          headers: { 'content-type': 'application/json' },
        });
      }

      const fingerprint = await computeJwkFingerprint(jwk);
      const existing = await this.getBoundHost();
      const expectedSecret = String(this.env.CUYARA_RELAY_SECRET || '').trim();
      const providedSecret = request.headers.get('x-cuyara-relay-secret') || '';
      const hasSecretOverride = Boolean(expectedSecret && timingSafeEqualString(providedSecret, expectedSecret));

      let boundRecord = existing;
      if (!existing) {
        boundRecord = {
          hostId,
          publicKeyJwk: toPublicEcJwk(jwk),
          fingerprint,
          credentialVersion: 1,
          boundAtMs: Date.now(),
        };
        await this.setBoundHost(boundRecord);
      } else if (existing.fingerprint !== fingerprint) {
        if (!hasSecretOverride) {
          return new Response(
            JSON.stringify({
              ok: false,
              error: 'HOST_ALREADY_CLAIMED',
              detail: 'Host ID sudah terikat ke instalasi perangkat lain.',
            }),
            { status: 403, headers: { 'content-type': 'application/json' } }
          );
        }
        boundRecord = {
          hostId,
          publicKeyJwk: toPublicEcJwk(jwk),
          fingerprint,
          credentialVersion: (existing.credentialVersion || 1) + 1,
          boundAtMs: Date.now(),
        };
        await this.setBoundHost(boundRecord);
      }

      const hmacKey = await this.getOrCreateHmacSecret(false);
      const now = Date.now();
      const expiresAtMs = now + TOKEN_TTL_MS;
      const sessionToken = await signRoomToken(hmacKey, {
        hostId,
        fingerprint: boundRecord.fingerprint,
        credentialVersion: boundRecord.credentialVersion,
        issuedAtMs: now,
        expiresAtMs,
        jti: crypto.randomUUID(),
      });

      return new Response(
        JSON.stringify({
          ok: true,
          hostId,
          fingerprint: boundRecord.fingerprint,
          credentialVersion: boundRecord.credentialVersion,
          sessionToken,
          expiresAtMs,
        }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      );
    }

    if (pathname === '/api/relay/rotate' && request.method === 'POST') {
      let body = null;
      try {
        body = await request.json();
      } catch {
        return new Response(JSON.stringify({ ok: false, error: 'INVALID_JSON' }), {
          status: 400,
          headers: { 'content-type': 'application/json' },
        });
      }
      const headerOrQueryHostId = normalizeHostId(
        url.searchParams.get('hostId') || request.headers.get('x-cuyara-host-id') || ''
      );
      const hostId = normalizeHostId(body?.hostId);
      if (!HOST_ID_REGEX.test(hostId)) {
        return new Response(JSON.stringify({ ok: false, error: 'INVALID_HOST_ID' }), {
          status: 400,
          headers: { 'content-type': 'application/json' },
        });
      }
      if (headerOrQueryHostId && headerOrQueryHostId !== hostId) {
        return new Response(JSON.stringify({ ok: false, error: 'HOST_ID_MISMATCH' }), {
          status: 400,
          headers: { 'content-type': 'application/json' },
        });
      }
      const timestamp = Number(body?.timestamp);
      const nonce = String(body?.nonce || '').trim();
      const oldSig = String(body?.oldSignature || '').trim();
      const newSig = String(body?.newSignature || '').trim();
      const newJwk = body?.newPublicKeyJwk;
      const existing = await this.getBoundHost();
      if (!existing || existing.hostId !== hostId) {
        return new Response(JSON.stringify({ ok: false, error: 'HOST_NOT_PROVISIONED' }), {
          status: 404,
          headers: { 'content-type': 'application/json' },
        });
      }
      if (
        !isValidP256Jwk(newJwk) ||
        !Number.isFinite(timestamp) ||
        Math.abs(Date.now() - timestamp) > POP_MAX_SKEW_MS ||
        nonce.length < 8
      ) {
        return new Response(JSON.stringify({ ok: false, error: 'INVALID_ROTATE_PAYLOAD' }), {
          status: 400,
          headers: { 'content-type': 'application/json' },
        });
      }
      const newFingerprint = await computeJwkFingerprint(newJwk);
      const oldOk = await verifyEcdsaSha256(
        existing.publicKeyJwk,
        `rotate-old:${hostId}:${newFingerprint}:${timestamp}:${nonce}`,
        oldSig
      );
      const newOk = await verifyEcdsaSha256(
        newJwk,
        `rotate-new:${hostId}:${newFingerprint}:${timestamp}:${nonce}`,
        newSig
      );
      if (!oldOk || !newOk) {
        return new Response(JSON.stringify({ ok: false, error: 'INVALID_ROTATE_SIGNATURE' }), {
          status: 401,
          headers: { 'content-type': 'application/json' },
        });
      }

      const nextRecord = {
        hostId,
        publicKeyJwk: toPublicEcJwk(newJwk),
        fingerprint: newFingerprint,
        credentialVersion: (existing.credentialVersion || 1) + 1,
        boundAtMs: Date.now(),
      };
      await this.setBoundHost(nextRecord);
      const hmacKey = await this.getOrCreateHmacSecret(true);
      const now = Date.now();
      const expiresAtMs = now + TOKEN_TTL_MS;
      const sessionToken = await signRoomToken(hmacKey, {
        hostId,
        fingerprint: nextRecord.fingerprint,
        credentialVersion: nextRecord.credentialVersion,
        issuedAtMs: now,
        expiresAtMs,
        jti: crypto.randomUUID(),
      });
      return new Response(
        JSON.stringify({
          ok: true,
          hostId,
          fingerprint: nextRecord.fingerprint,
          credentialVersion: nextRecord.credentialVersion,
          sessionToken,
          expiresAtMs,
        }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      );
    }

    if (pathname === '/ws/relay-host') {
      if ((request.headers.get('upgrade') || '').toLowerCase() !== 'websocket') {
        return new Response('WebSocket upgrade required', { status: 426 });
      }

      const hostId = normalizeHostId(url.searchParams.get('hostId'));
      if (!HOST_ID_REGEX.test(hostId)) {
        return new Response(
          JSON.stringify({ ok: false, error: 'INVALID_HOST_ID' }),
          { status: 400, headers: { 'content-type': 'application/json' } }
        );
      }

      const expectedSecret = String(this.env.CUYARA_RELAY_SECRET || '').trim();
      const providedSecret =
        request.headers.get('x-cuyara-relay-secret') || url.searchParams.get('secret') || '';
      const secretMatch = Boolean(expectedSecret && timingSafeEqualString(providedSecret, expectedSecret));

      let authMethod = '';
      const boundHost = await this.getBoundHost();
      const hostToken = request.headers.get('x-cuyara-host-token') || '';
      if (hostToken && boundHost) {
        const hmacKey = await this.getOrCreateHmacSecret(false);
        const claims = await verifyRoomToken(hmacKey, hostToken);
        if (
          claims &&
          claims.hostId === hostId &&
          claims.fingerprint === boundHost.fingerprint &&
          claims.credentialVersion === boundHost.credentialVersion
        ) {
          authMethod = 'SESSION_TOKEN';
        }
      }

      if (!authMethod && boundHost) {
        const sigTs = Number(request.headers.get('x-cuyara-host-ts'));
        const sigNonce = String(request.headers.get('x-cuyara-host-nonce') || '').trim();
        const sigVal = String(request.headers.get('x-cuyara-host-sig') || '').trim();
        if (
          Number.isFinite(sigTs) &&
          Math.abs(Date.now() - sigTs) <= POP_MAX_SKEW_MS &&
          sigNonce.length >= 8 &&
          sigVal
        ) {
          const sigOk = await verifyEcdsaSha256(
            boundHost.publicKeyJwk,
            `ws:${hostId}:${sigTs}:${sigNonce}`,
            sigVal
          );
          if (sigOk) {
            authMethod = 'ECDSA_POP';
          }
        }
      }

      if (!authMethod && secretMatch) {
        authMethod = 'LEGACY_SECRET';
      }

      if (!authMethod) {
        return new Response(
          JSON.stringify({ ok: false, error: 'Unauthorized relay credentials' }),
          { status: 401, headers: { 'content-type': 'application/json' } }
        );
      }

      const pair = new WebSocketPair();
      const client = pair[0];
      const server = pair[1];
      const meta = {
        role: 'host',
        hostId,
        hostLabel: (request.headers.get('x-cuyara-host-label') || url.searchParams.get('hostLabel') || 'CUYARA Host').slice(0, 60),
        registered: false,
        authMethod,
        connectedAtMs: Date.now(),
      };

      if (this.usesHibernationApi()) {
        this.state.acceptWebSocket(server, ['host', `host:${hostId}`]);
        this.setSocketMeta(server, meta);
      } else {
        server.accept();
        this.setSocketMeta(server, meta);
        this.legacyHostSocket = server;
        server.addEventListener('message', (event) => {
          this.handleSocketMessage(server, event.data);
        });
        server.addEventListener('close', () => {
          this.handleSocketClose(server);
        });
        server.addEventListener('error', () => {
          this.handleSocketClose(server);
        });
      }

      return new Response(null, { status: 101, webSocket: client });
    }

    const hostSocket = this.getActiveHostSocket();
    if (!hostSocket) {
      return new Response(
        JSON.stringify({
          ok: false,
          code: 'REMOTE_HOST_OFFLINE',
          error: 'HP host CUYARA Core sedang offline dari relay tunnel.',
        }),
        { status: 503, headers: { 'content-type': 'application/json' } }
      );
    }

    const match = /^\/remote\/([^/]+)(\/.*)?$/.exec(pathname);
    if (!match) {
      return new Response('Not found', { status: 404 });
    }
    const routeHostId = normalizeHostId(decodeURIComponent(match[1]));
    if (!match[2]) {
      return Response.redirect(`${url.origin}/remote/${encodeURIComponent(routeHostId)}/${url.search}`, 302);
    }

    const forwardedPath = `${match[2] || '/'}${url.search}`;
    const clientIp = extractClientIp(request);

    // Tunneled client WebSocket (/remote/:hostId/ws/bot)
    if ((request.headers.get('upgrade') || '').toLowerCase() === 'websocket') {
      const pair = new WebSocketPair();
      const client = pair[0];
      const server = pair[1];
      const streamId = `wstr_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
      const clientMeta = {
        role: 'client',
        streamId,
        hostId: routeHostId,
      };

      if (this.usesHibernationApi()) {
        this.state.acceptWebSocket(server, ['client', `client:${streamId}`]);
        this.setSocketMeta(server, clientMeta);
      } else {
        server.accept();
        this.setSocketMeta(server, clientMeta);
        this.legacyClientWs.set(streamId, server);
        server.addEventListener('message', (event) => {
          this.handleSocketMessage(server, event.data);
        });
        server.addEventListener('close', (event) => {
          this.handleSocketClose(server, event.code, event.reason);
        });
      }

      const headers = collectSafeHeaders(request.headers);
      if (clientIp) headers['x-forwarded-for'] = clientIp;

      this.sendToHost(hostSocket, {
        type: 'ws_open',
        streamId,
        path: forwardedPath,
        headers,
        clientIp,
      });

      return new Response(null, { status: 101, webSocket: client });
    }

    // Tunneled HTTP request
    const reqId = `hr_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
    const method = (request.method || 'GET').toUpperCase();
    const rawBody =
      method !== 'GET' && method !== 'HEAD' ? await request.arrayBuffer() : new ArrayBuffer(0);
    if (rawBody.byteLength > MAX_RELAY_BODY_BYTES) {
      return new Response(
        JSON.stringify({ ok: false, error: 'Payload permintaan melebihi batas 8 MB relay.' }),
        { status: 413, headers: { 'content-type': 'application/json' } }
      );
    }

    const headers = collectSafeHeaders(request.headers);
    if (clientIp) headers['x-forwarded-for'] = clientIp;

    return await new Promise((resolve) => {
      const timer = setTimeout(() => {
        this.pendingHttp.delete(reqId);
        this.pendingChunkedResponses.delete(reqId);
        resolve(
          new Response(
            JSON.stringify({
              ok: false,
              code: 'REMOTE_TUNNEL_TIMEOUT',
              error: 'Host CUYARA Core tidak merespons tepat waktu melalui tunnel.',
            }),
            { status: 504, headers: { 'content-type': 'application/json' } }
          )
        );
      }, HTTP_PROXY_TIMEOUT_MS);

      this.pendingHttp.set(reqId, { resolve, timer });
      const bodyB64 = rawBody.byteLength > 0 ? arrayBufferToBase64(rawBody) : '';
      if (bodyB64.length <= CHUNK_THRESHOLD_B64_CHARS) {
        this.sendToHost(hostSocket, {
          type: 'http_request',
          reqId,
          method,
          path: forwardedPath,
          headers,
          bodyB64,
          clientIp,
        });
      } else {
        this.sendToHost(hostSocket, {
          type: 'http_request_start',
          reqId,
          method,
          path: forwardedPath,
          headers,
          clientIp,
        });
        for (let offset = 0; offset < bodyB64.length; offset += CHUNK_B64_SIZE) {
          this.sendToHost(hostSocket, {
            type: 'http_request_chunk',
            reqId,
            chunkB64: bodyB64.slice(offset, offset + CHUNK_B64_SIZE),
          });
        }
        this.sendToHost(hostSocket, {
          type: 'http_request_end',
          reqId,
        });
      }
    });
  }

  // Cloudflare Durable Objects WebSocket Hibernation Handlers
  webSocketMessage(ws, message) {
    this.handleSocketMessage(ws, message);
  }

  webSocketClose(ws, code, reason) {
    this.handleSocketClose(ws, code, reason);
  }

  webSocketError(ws) {
    this.handleSocketClose(ws, 1011, 'WEBSOCKET_ERROR');
  }

  handleSocketMessage(ws, raw) {
    const meta = this.getSocketMeta(ws);
    if (!meta) return;

    if (meta.role === 'client') {
      const hostSocket = this.getActiveHostSocket();
      if (!hostSocket) {
        try {
          ws.close(1013, 'HOST_OFFLINE');
        } catch {
          // Ignore
        }
        return;
      }
      const isBinary = typeof raw !== 'string';
      this.sendToHost(hostSocket, {
        type: 'ws_frame',
        streamId: meta.streamId,
        isBinary,
        data: isBinary ? undefined : raw,
        dataB64: isBinary ? arrayBufferToBase64(raw) : undefined,
      });
      return;
    }

    if (meta.role === 'host') {
      this.handleHostFrame(ws, meta, raw);
    }
  }

  handleSocketClose(ws, code = 1000, reason = '') {
    const meta = this.getSocketMeta(ws);
    if (!meta) return;

    if (meta.role === 'client') {
      this.legacyClientWs.delete(meta.streamId);
      const hostSocket = this.getActiveHostSocket();
      if (hostSocket) {
        this.sendToHost(hostSocket, {
          type: 'ws_close',
          streamId: meta.streamId,
          code: Number(code) || 1000,
          reason: String(reason || ''),
        });
      }
      return;
    }

    if (meta.role === 'host') {
      if (this.legacyHostSocket === ws) {
        this.legacyHostSocket = null;
      }
      // Only fail pending streams if no other registered host socket remains
      const remainingHost = this.getActiveHostSocket();
      if (!remainingHost || remainingHost === ws) {
        for (const [, pending] of this.pendingHttp.entries()) {
          clearTimeout(pending.timer);
          pending.resolve(
            new Response(
              JSON.stringify({ ok: false, code: 'HOST_DISCONNECTED', error: 'Host tunnel disconnected' }),
              { status: 502, headers: { 'content-type': 'application/json' } }
            )
          );
        }
        this.pendingHttp.clear();
        this.pendingChunkedResponses.clear();
        for (const clientWs of this.getAllClientSockets()) {
          try {
            clientWs.close(1013, 'HOST_OFFLINE');
          } catch {
            // Ignore
          }
        }
        this.legacyClientWs.clear();
      }
    }
  }

  sendToHost(hostSocket, frame) {
    if (!hostSocket) return;
    try {
      hostSocket.send(JSON.stringify(frame));
    } catch {
      // Ignore send error; close handler cleans up
    }
  }

  handleHostFrame(ws, meta, raw) {
    let msg;
    try {
      msg = JSON.parse(typeof raw === 'string' ? raw : new TextDecoder().decode(raw));
    } catch {
      return;
    }
    if (!msg || typeof msg.type !== 'string') return;

    if (msg.type === 'register') {
      const expectedSecret = String(this.env.CUYARA_RELAY_SECRET || '').trim();
      const msgHostId = normalizeHostId(msg.hostId);
      const msgSecret = String(msg.hostSecret || '').trim();
      if (!HOST_ID_REGEX.test(msgHostId) || msgHostId !== meta.hostId) {
        this.sendToHost(ws, { type: 'register_ack', ok: false, error: 'HOST_ID_MISMATCH' });
        try {
          ws.close(4003, 'HOST_ID_MISMATCH');
        } catch {
          // Ignore
        }
        return;
      }
      const isCryptographicAuth =
        meta.authMethod === 'SESSION_TOKEN' || meta.authMethod === 'ECDSA_POP';
      if (!isCryptographicAuth) {
        if (!expectedSecret || !timingSafeEqualString(msgSecret, expectedSecret)) {
          this.sendToHost(ws, { type: 'register_ack', ok: false, error: 'SECRET_MISMATCH' });
          try {
            ws.close(4003, 'SECRET_MISMATCH');
          } catch {
            // Ignore
          }
          return;
        }
      }

      // Mark new host socket registered BEFORE closing replaced sockets so getActiveHostSocket() never drops active streams
      const socketsToClose = [];
      for (const existingWs of this.getAllHostSockets()) {
        if (existingWs !== ws) {
          const existingMeta = this.getSocketMeta(existingWs);
          if (existingMeta) {
            existingMeta.registered = false;
            this.setSocketMeta(existingWs, existingMeta);
          }
          socketsToClose.push(existingWs);
        }
      }

      meta.registered = true;
      meta.hostLabel = String(msg.hostLabel || meta.hostLabel || 'CUYARA Host').slice(0, 60);
      this.setSocketMeta(ws, meta);
      if (!this.usesHibernationApi()) {
        this.legacyHostSocket = ws;
      }
      this.sendToHost(ws, { type: 'register_ack', ok: true, hostId: meta.hostId });

      for (const oldWs of socketsToClose) {
        try {
          oldWs.close(1000, 'REPLACED_BY_RECONNECT');
        } catch {
          // Ignore
        }
      }
      return;
    }

    if (!meta.registered) {
      try {
        ws.close(4001, 'REGISTER_REQUIRED');
      } catch {
        // Ignore
      }
      return;
    }

    if (msg.type === 'ping') {
      this.sendToHost(ws, {
        type: 'pong',
        ...(msg.ts !== undefined ? { ts: msg.ts } : {}),
      });
      return;
    }

    if (msg.type === 'http_response_start' && msg.reqId) {
      const reqId = String(msg.reqId);
      if (this.pendingHttp.has(reqId)) {
        this.pendingChunkedResponses.set(reqId, {
          status: Number(msg.status) || 200,
          headers: msg.headers && typeof msg.headers === 'object' ? msg.headers : {},
          chunks: [],
          totalB64Len: 0,
        });
      }
      return;
    }

    if (msg.type === 'http_response_chunk' && msg.reqId) {
      const reqId = String(msg.reqId);
      const entry = this.pendingChunkedResponses.get(reqId);
      if (!entry) return;
      const chunkB64 = typeof msg.chunkB64 === 'string' ? msg.chunkB64 : '';
      entry.totalB64Len += chunkB64.length;
      if (Math.ceil((entry.totalB64Len * 3) / 4) > MAX_RELAY_BODY_BYTES) {
        this.pendingChunkedResponses.delete(reqId);
        const pending = this.pendingHttp.get(reqId);
        if (pending) {
          this.pendingHttp.delete(reqId);
          clearTimeout(pending.timer);
          pending.resolve(
            new Response(
              JSON.stringify({ ok: false, error: 'Respons host melebihi batas 8 MB relay.' }),
              { status: 502, headers: { 'content-type': 'application/json' } }
            )
          );
        }
        return;
      }
      entry.chunks.push(chunkB64);
      return;
    }

    if (msg.type === 'http_response_end' && msg.reqId) {
      const reqId = String(msg.reqId);
      const entry = this.pendingChunkedResponses.get(reqId);
      this.pendingChunkedResponses.delete(reqId);
      const pending = this.pendingHttp.get(reqId);
      if (!pending || !entry) return;
      this.pendingHttp.delete(reqId);
      clearTimeout(pending.timer);
      const outHeaders = new Headers();
      for (const [k, v] of Object.entries(entry.headers)) {
        const lower = k.toLowerCase();
        if (!HOP_BY_HOP_HEADERS.has(lower)) {
          outHeaders.set(k, Array.isArray(v) ? v.join(', ') : String(v));
        }
      }
      const status = entry.status || 200;
      const fullB64 = entry.chunks.join('');
      const bytes =
        !NULL_BODY_STATUSES.has(status) && fullB64 ? base64ToUint8Array(fullB64) : null;
      pending.resolve(
        new Response(bytes && bytes.byteLength > 0 ? bytes : null, {
          status,
          headers: outHeaders,
        })
      );
      return;
    }

    if ((msg.type === 'http_response' || msg.type === 'http_res') && msg.reqId) {
      const pending = this.pendingHttp.get(msg.reqId);
      if (!pending) return;
      this.pendingHttp.delete(msg.reqId);
      this.pendingChunkedResponses.delete(String(msg.reqId));
      clearTimeout(pending.timer);
      const outHeaders = new Headers();
      if (msg.headers && typeof msg.headers === 'object') {
        for (const [k, v] of Object.entries(msg.headers)) {
          const lower = k.toLowerCase();
          if (!HOP_BY_HOP_HEADERS.has(lower)) {
            outHeaders.set(k, Array.isArray(v) ? v.join(', ') : String(v));
          }
        }
      }
      const status = Number(msg.status) || 502;
      const bytes =
        !NULL_BODY_STATUSES.has(status) && msg.bodyB64 ? base64ToUint8Array(msg.bodyB64) : null;
      pending.resolve(
        new Response(bytes && bytes.byteLength > 0 ? bytes : null, {
          status,
          headers: outHeaders,
        })
      );
      return;
    }

    if ((msg.type === 'ws_frame' || msg.type === 'ws_data') && msg.streamId) {
      const clientWs = this.getClientSocket(String(msg.streamId));
      if (!clientWs) return;
      try {
        if (msg.isBinary) {
          const bytes = base64ToUint8Array(msg.dataB64 || '');
          clientWs.send(bytes);
        } else if (typeof msg.data === 'string') {
          clientWs.send(msg.data);
        } else if (typeof msg.dataB64 === 'string') {
          const bytes = base64ToUint8Array(msg.dataB64);
          clientWs.send(new TextDecoder().decode(bytes));
        }
      } catch {
        // Ignore broken client socket
      }
      return;
    }

    if (msg.type === 'ws_close' && msg.streamId) {
      const streamId = String(msg.streamId);
      const clientWs = this.getClientSocket(streamId);
      if (!clientWs) return;
      this.legacyClientWs.delete(streamId);
      try {
        clientWs.close(Number(msg.code) || 1000, String(msg.reason || 'Closed').slice(0, 120));
      } catch {
        // Ignore
      }
    }
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/relay/health') {
      return new Response(
        JSON.stringify({
          ok: true,
          service: 'cuyara-cloudflare-relay',
          protocolVersion: 2,
          capabilities: ['ecdsa-provision-v1', 'ws-hibernation-v2'],
          freeTierModel: 'Cloudflare Workers + Durable Objects (WebSocket Hibernation)',
          limits: '100,000 req/day · 10ms CPU/invocation (Free Plan)',
        }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      );
    }

    let hostId = '';
    if (url.pathname === '/api/relay/provision' || url.pathname === '/api/relay/rotate') {
      if (request.method !== 'POST') {
        return new Response(
          JSON.stringify({ ok: false, error: 'METHOD_NOT_ALLOWED' }),
          { status: 405, headers: { 'content-type': 'application/json', allow: 'POST' } }
        );
      }
      hostId = normalizeHostId(
        url.searchParams.get('hostId') || request.headers.get('x-cuyara-host-id') || ''
      );
      if (!hostId) {
        try {
          const parsedBody = await request.clone().json();
          hostId = normalizeHostId(parsedBody?.hostId);
        } catch {
          hostId = '';
        }
      }
      if (!hostId || !HOST_ID_REGEX.test(hostId)) {
        return new Response(
          JSON.stringify({ ok: false, error: 'INVALID_HOST_ID' }),
          { status: 400, headers: { 'content-type': 'application/json' } }
        );
      }
    } else if (url.pathname === '/ws/relay-host') {
      hostId = normalizeHostId(url.searchParams.get('hostId'));
      const expectedSecret = String(env.CUYARA_RELAY_SECRET || '').trim();
      const providedSecret =
        request.headers.get('x-cuyara-relay-secret') || url.searchParams.get('secret') || '';
      const hasLegacySecret = Boolean(
        expectedSecret && timingSafeEqualString(providedSecret, expectedSecret)
      );
      const hasSessionToken = Boolean(
        (request.headers.get('x-cuyara-host-token') || '').trim().includes('.')
      );
      const hasPopHeaders = Boolean(
        (request.headers.get('x-cuyara-host-ts') || '').trim() &&
          (request.headers.get('x-cuyara-host-nonce') || '').trim().length >= 8 &&
          (request.headers.get('x-cuyara-host-sig') || '').trim()
      );
      if (!hasLegacySecret && !hasSessionToken && !hasPopHeaders) {
        return new Response(
          JSON.stringify({ ok: false, error: 'Unauthorized relay credentials' }),
          { status: 401, headers: { 'content-type': 'application/json' } }
        );
      }
    } else {
      const match = /^\/remote\/([^/]+)(?:\/|$)/.exec(url.pathname);
      if (match) {
        try {
          hostId = normalizeHostId(decodeURIComponent(match[1]));
        } catch {
          hostId = '';
        }
      } else {
        hostId = '';
      }
    }

    if (!hostId || !HOST_ID_REGEX.test(hostId)) {
      return new Response(
        JSON.stringify({ ok: false, error: 'Valid hostId required (/remote/:hostId/)' }),
        { status: 400, headers: { 'content-type': 'application/json' } }
      );
    }

    const id = env.RELAY_HOST_ROOM.idFromName(hostId);
    const stub = env.RELAY_HOST_ROOM.get(id);
    return stub.fetch(request);
  },
};

export { textToBase64 };
