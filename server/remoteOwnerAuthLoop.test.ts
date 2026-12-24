import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { WebSocket } from 'ws';
import { startCuyaraServer } from '../server.ts';
import { parseCookieHeaderMap } from './cookieSession.ts';
import { RelayHostRoom } from '../docs/remote-relay/cloudflare-worker-relay.mjs';

function makeTempDir(prefix: string): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function withEnv<T>(
  patch: Record<string, string | undefined>,
  fn: () => Promise<T> | T
): Promise<T> {
  const prev: Record<string, string | undefined> = {};
  for (const key of Object.keys(patch)) {
    prev[key] = process.env[key];
    if (patch[key] === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = patch[key];
    }
  }
  return Promise.resolve()
    .then(fn)
    .finally(() => {
      for (const key of Object.keys(patch)) {
        if (prev[key] === undefined) {
          delete process.env[key];
        } else {
          process.env[key] = prev[key];
        }
      }
    });
}

async function waitForCondition(
  check: () => boolean,
  timeoutMs = 7000,
  stepMs = 40
): Promise<void> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (check()) return;
    await new Promise((r) => setTimeout(r, stepMs));
  }
  throw new Error(`Condition did not become true within ${timeoutMs}ms`);
}

interface StoredCookie {
  name: string;
  value: string;
  path: string;
  httpOnly: boolean;
  sameSite: string;
  secure: boolean;
  maxAge: number | null;
}

/**
 * Browser Cookie Jar + Vercel Reverse Proxy (https://itsmecuya.vercel.app) simulator.
 * Stores HttpOnly cookies by (name, path), rejects multi-cookie commas (matching CF DO relay),
 * and ONLY sends cookies whose Path prefix matches the request path.
 */
class BrowserProxySession {
  readonly proxyOrigin: string;
  readonly hostId: string;
  readonly relayHttpBase: string;
  private readonly cookies = new Map<string, StoredCookie>();

  constructor(options: { proxyOrigin: string; hostId: string; relayHttpBase: string }) {
    this.proxyOrigin = options.proxyOrigin;
    this.hostId = options.hostId;
    this.relayHttpBase = options.relayHttpBase.replace(/\/+$/, '');
  }

  getCookieHeaderForPath(reqPath: string): string {
    const cleanPath = reqPath.split('?')[0] || '/';
    const matched: string[] = [];
    for (const entry of this.cookies.values()) {
      if (entry.maxAge === 0 || !entry.value) continue;
      if (
        entry.path === '/' ||
        cleanPath === entry.path ||
        cleanPath.startsWith(entry.path.endsWith('/') ? entry.path : `${entry.path}/`)
      ) {
        matched.push(`${entry.name}=${encodeURIComponent(entry.value)}`);
      }
    }
    return matched.join('; ');
  }

  getCookie(name: string): StoredCookie | undefined {
    for (const c of this.cookies.values()) {
      if (c.name === name) return c;
    }
    return undefined;
  }

  setRawCookie(name: string, value: string, cookiePath = `/remote/${this.hostId}`): void {
    this.cookies.set(`${name}::${cookiePath}`, {
      name,
      value,
      path: cookiePath,
      httpOnly: true,
      sameSite: 'Lax',
      secure: true,
      maxAge: 604800,
    });
  }

  private captureSetCookie(res: Response): string[] {
    const setCookies =
      typeof res.headers.getSetCookie === 'function'
        ? res.headers.getSetCookie()
        : res.headers.get('set-cookie')
          ? [res.headers.get('set-cookie')!]
          : [];

    for (const rawLine of setCookies) {
      assert.equal(
        rawLine.includes(','),
        false,
        `Set-Cookie header MUST NOT contain comma (Cloudflare relay compatibility): ${rawLine}`
      );
      const parts = rawLine.split(';').map((p) => p.trim());
      const eqIdx = parts[0]?.indexOf('=') ?? -1;
      assert.ok(eqIdx > 0, `Malformed Set-Cookie header: ${rawLine}`);
      const name = parts[0]!.slice(0, eqIdx).trim();
      let value = parts[0]!.slice(eqIdx + 1).trim();
      try {
        value = decodeURIComponent(value);
      } catch {
        // keep raw
      }
      let cookiePath = '/';
      let httpOnly = false;
      let sameSite = '';
      let secure = false;
      let maxAge: number | null = null;

      for (const attr of parts.slice(1)) {
        const lower = attr.toLowerCase();
        if (lower.startsWith('path=')) {
          cookiePath = attr.slice(5).trim() || '/';
        } else if (lower === 'httponly') {
          httpOnly = true;
        } else if (lower === 'secure') {
          secure = true;
        } else if (lower.startsWith('samesite=')) {
          sameSite = attr.slice(9).trim();
        } else if (lower.startsWith('max-age=')) {
          const parsedAge = Number(attr.slice(8).trim());
          maxAge = Number.isFinite(parsedAge) ? parsedAge : null;
        }
      }

      const key = `${name}::${cookiePath}`;
      if (maxAge === 0 || value === '') {
        this.cookies.delete(key);
      } else {
        this.cookies.set(key, {
          name,
          value,
          path: cookiePath,
          httpOnly,
          sameSite,
          secure,
          maxAge,
        });
      }
    }
    return setCookies;
  }

  async fetchApi<T = Record<string, unknown>>(
    subPath: string,
    init: {
      method?: string;
      body?: unknown;
      headers?: Record<string, string>;
      overrideHostIdPath?: string;
      omitCookie?: boolean;
      overrideOrigin?: string | null;
      secFetchSite?: string;
    } = {}
  ): Promise<{
    status: number;
    data: T;
    setCookies: string[];
    headers: Headers;
  }> {
    const targetHostId = init.overrideHostIdPath || this.hostId;
    const proxyPath = `/remote/${encodeURIComponent(targetHostId)}${
      subPath.startsWith('/') ? subPath : `/${subPath}`
    }`;
    const targetUrl = `${this.relayHttpBase}${proxyPath}`;
    const headers: Record<string, string> = {
      'content-type': 'application/json',
      referer: `${this.proxyOrigin}/remote/${encodeURIComponent(targetHostId)}/`,
      'x-forwarded-proto': 'https',
      'x-cuyara-host-id': targetHostId,
      'sec-fetch-site': init.secFetchSite ?? 'same-origin',
      ...(init.headers ?? {}),
    };
    if (init.overrideOrigin !== null) {
      headers.origin = init.overrideOrigin ?? this.proxyOrigin;
    }
    if (!init.omitCookie) {
      const cookieHeader = this.getCookieHeaderForPath(proxyPath);
      if (cookieHeader) {
        headers.cookie = cookieHeader;
      }
    }

    const res = await fetch(targetUrl, {
      method: init.method ?? 'GET',
      headers,
      body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
    });
    const setCookies = this.captureSetCookie(res);
    const text = await res.text();
    let parsed: unknown = {};
    try {
      parsed = text ? JSON.parse(text) : {};
    } catch {
      parsed = { raw: text };
    }
    return {
      status: res.status,
      data: parsed as T,
      setCookies,
      headers: res.headers,
    };
  }

  async openWs(
    wsBaseUrl: string,
    subPathWithQuery: string,
    options?: {
      origin?: string;
      secFetchSite?: string;
      extraHeaders?: Record<string, string>;
      overrideHostIdPath?: string;
    }
  ): Promise<{ opened: boolean; statusCode?: number; firstMessage?: Record<string, unknown>; ws?: WebSocket }> {
    const targetHostId = options?.overrideHostIdPath || this.hostId;
    const proxyPath = `/remote/${encodeURIComponent(targetHostId)}${
      subPathWithQuery.startsWith('/') ? subPathWithQuery : `/${subPathWithQuery}`
    }`;
    const fullUrl = `${wsBaseUrl}${proxyPath}`;
    const cookieHeader = this.getCookieHeaderForPath(proxyPath);

    return new Promise((resolve) => {
      const headers: Record<string, string> = {
        origin: options?.origin ?? this.proxyOrigin,
        'sec-fetch-site': options?.secFetchSite ?? 'same-origin',
        'x-forwarded-proto': 'https',
        'x-cuyara-host-id': targetHostId,
        ...(options?.extraHeaders ?? {}),
      };
      if (cookieHeader) {
        headers.cookie = cookieHeader;
      }

      const ws = new WebSocket(fullUrl, { headers });
      let settled = false;
      const done = (result: {
        opened: boolean;
        statusCode?: number;
        firstMessage?: Record<string, unknown>;
        ws?: WebSocket;
      }) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        if (!result.opened) {
          try {
            ws.terminate();
          } catch {
            // ignore
          }
        }
        resolve(result);
      };

      const timer = setTimeout(() => done({ opened: false }), 6000);
      ws.on('open', () => {
        // Wait briefly for snapshot frame so we verify full authenticated hydration
      });
      ws.on('message', (raw) => {
        try {
          const parsed = JSON.parse(raw.toString()) as Record<string, unknown>;
          done({ opened: true, firstMessage: parsed, ws });
        } catch {
          done({ opened: true, ws });
        }
      });
      ws.on('unexpected-response', (_req, res) => {
        done({ opened: false, statusCode: res.statusCode ?? 0 });
      });
      ws.on('close', (code) => {
        if (!settled) {
          done({ opened: false, statusCode: code });
        }
      });
      ws.on('error', () => {
        if (!settled) {
          done({ opened: false });
        }
      });
    });
  }
}

async function setupHost(options: {
  prefix: string;
  hostId: string;
  relayUrl: string;
  username: string;
  password: string;
  pin: string;
  masterKey: string;
}) {
  const dir = makeTempDir(options.prefix);
  const localRpcToken = crypto.randomBytes(16).toString('hex');
  const srv = await withEnv(
    {
      CUYARA_ANDROID_LOCAL_RUNTIME: '1',
      CUYARA_LOCAL_OWNER_SECURITY: '1',
      CUYARA_REQUIRE_AUTH: 'true',
      CUYARA_LOCAL_RPC_TOKEN: localRpcToken,
      CUYARA_ALLOW_LOCAL_REMOTE_RELAY: '1',
      CUYARA_KEYSTORE_MASTER_KEY: options.masterKey,
    },
    () =>
      startCuyaraServer({
        port: 0,
        host: '127.0.0.1',
        storageDir: dir,
        skipViteMiddleware: true,
      })
  );

  const localBase = `http://127.0.0.1:${srv.port}`;
  const localHeaders = {
    'content-type': 'application/json',
    'x-cuyara-local-token': localRpcToken,
  };

  // Bootstrap Owner account + Owner PIN
  const bootRes = await fetch(`${localBase}/api/auth/bootstrap-admin`, {
    method: 'POST',
    headers: localHeaders,
    body: JSON.stringify({
      username: options.username,
      displayName: `Owner (${options.hostId})`,
      password: options.password,
      pin: options.pin,
    }),
  });
  assert.equal(bootRes.status, 200);
  const bootJson = (await bootRes.json()) as {
    user: { id: string; username: string; role: 'ADMIN' };
    token: string;
    ownerToken: string;
    reauthToken: string;
  };
  const adminHeaders = {
    ...localHeaders,
    authorization: `Bearer ${bootJson.token}`,
    'x-cuyara-owner-token': bootJson.ownerToken,
    'x-cuyara-owner-reauth': bootJson.reauthToken,
  };

  // Configure remote relay tunnel (in test env with local loopback allowed)
  const relayCfgRes = await fetch(`${localBase}/api/remote/relay/config`, {
    method: 'POST',
    headers: adminHeaders,
    body: JSON.stringify({
      enabled: true,
      mode: 'RELAY_TUNNEL',
      relayUrl: options.relayUrl,
      hostId: options.hostId,
      hostLabel: `Host ${options.hostId}`,
      publicProxyOrigin: 'https://itsmecuya.vercel.app',
      allowLocalRelay: true,
      autoReconnect: true,
    }),
  });
  assert.equal(relayCfgRes.status, 200);

  return {
    server: srv,
    dir,
    localBase,
    localRpcToken,
    adminToken: bootJson.token,
    ownerToken: bootJson.ownerToken,
    adminHeaders,
  };
}

// ============================================================================
// PART A: REMOTE OWNER AUTHENTICATION LOOP ELIMINATION (Scenarios 1 - 12)
// ============================================================================

test('Remote Owner Auth Loop: Edge on Windows OPERATOR unlock persists across F5 refresh, WS, RBAC, CSRF, rotation, lock & logout', async () => {
  const relayDir = makeTempDir('cuyara-loop-relay-');
  const relayServer = await withEnv(
    {
      CUYARA_ANDROID_LOCAL_RUNTIME: '1',
      CUYARA_LOCAL_OWNER_SECURITY: '1',
      CUYARA_REQUIRE_AUTH: 'true',
      CUYARA_ALLOW_LOCAL_REMOTE_RELAY: '1',
    },
    () =>
      startCuyaraServer({
        port: 0,
        host: '127.0.0.1',
        storageDir: relayDir,
        skipViteMiddleware: true,
      })
  );
  const relayHttpBase = `http://127.0.0.1:${relayServer.port}`;
  const relayWsBase = `ws://127.0.0.1:${relayServer.port}`;
  const hostId = 'cuyara-2596d3c4';

  const host = await setupHost({
    prefix: 'cuyara-loop-host-',
    hostId,
    relayUrl: relayHttpBase,
    username: 'cuyaowner',
    password: 'StrongPassword#2026',
    pin: '246810',
    masterKey: crypto.randomBytes(32).toString('base64'),
  });

  try {
    await waitForCondition(() => Boolean(relayServer.remoteRelayHub?.hasConnectedHost(hostId)));

    // Create OPERATOR pairing for Edge on Windows
    const pairRes = await fetch(`${host.localBase}/api/remote/pairings`, {
      method: 'POST',
      headers: host.adminHeaders,
      body: JSON.stringify({
        deviceLabel: 'Edge on Windows',
        scope: 'OPERATOR',
        ttlMinutes: 15,
      }),
    });
    assert.equal(pairRes.status, 200);
    const pairJson = (await pairRes.json()) as { pairing: { pairingCode: string } };

    // Simulate Edge on Windows browser behind Vercel Developer Hub Reverse Proxy
    const edgeBrowser = new BrowserProxySession({
      proxyOrigin: 'https://itsmecuya.vercel.app',
      hostId,
      relayHttpBase,
    });

    // Claim pairing over proxy -> sets HttpOnly cookie ONLY for /remote/cuyara-2596d3c4
    const claimRes = await edgeBrowser.fetchApi<{
      ok: boolean;
      token: string;
      device: { deviceId: string; deviceName: string; scope: string; tokenVersion: number };
    }>('/api/remote/pairings/claim', {
      method: 'POST',
      body: { pairingCode: pairJson.pairing.pairingCode, deviceName: 'Edge on Windows' },
    });
    assert.equal(claimRes.status, 200);
    assert.equal(claimRes.data.device.scope, 'OPERATOR');

    const cookieName = `cuyara_rctx_${hostId}`;
    const pairedCookie = edgeBrowser.getCookie(cookieName);
    assert.ok(pairedCookie, 'Expected sealed HttpOnly remote cookie after pairing claim');
    assert.equal(pairedCookie.path, `/remote/${hostId}`);
    assert.equal(pairedCookie.httpOnly, true);
    assert.equal(pairedCookie.sameSite, 'Lax');
    assert.ok(pairedCookie.value.startsWith('cs1.'), 'Cookie must be AES-GCM sealed (cs1.*)');
    assert.equal(pairedCookie.value.includes('246810'), false);
    assert.equal(pairedCookie.value.includes('cyr_'), false);

    // Pre-PIN state (no ?rt= header, cookie-only!): recognized as OPERATOR, Owner locked
    const prePinAuth = await edgeBrowser.fetchApi<{
      authEnforced: boolean;
      isRemoteClient: boolean;
      remoteHostId: string;
      effectiveRole: string;
      user: unknown;
    }>('/api/auth/status');
    assert.equal(prePinAuth.status, 200);
    assert.equal(prePinAuth.data.isRemoteClient, true);
    assert.equal(prePinAuth.data.remoteHostId, hostId);
    assert.equal(prePinAuth.data.effectiveRole, 'OPERATOR');
    assert.equal(prePinAuth.data.user, null);

    const prePinOwner = await edgeBrowser.fetchApi<{
      configured: boolean;
      locked: boolean;
      unlocked: boolean;
      isRemoteClient: boolean;
      remoteDeviceName: string;
      remoteScope: string;
    }>('/api/security/owner/status');
    assert.equal(prePinOwner.status, 200);
    assert.equal(prePinOwner.data.locked, true);
    assert.equal(prePinOwner.data.isRemoteClient, true);
    assert.equal(prePinOwner.data.remoteDeviceName, 'Edge on Windows');
    assert.equal(prePinOwner.data.remoteScope, 'OPERATOR');

    // Scenario 1: Enter correct Owner PIN via cookie-authenticated Edge browser
    const pinRes = await edgeBrowser.fetchApi<{
      ok: boolean;
      ownerToken: string;
      reauthToken: string;
      user?: unknown;
      token?: string;
    }>('/api/auth/login-pin', {
      method: 'POST',
      body: { pin: '246810' },
    });
    assert.equal(pinRes.status, 200);
    assert.equal(pinRes.data.ok, true);
    assert.equal(pinRes.data.user, undefined, 'Must NOT leak user object to remote body');
    assert.equal(pinRes.data.token, undefined, 'Must NOT leak user bearer token to remote body');
    const postPinCookie = edgeBrowser.getCookie(cookieName);
    assert.ok(postPinCookie);
    assert.notEqual(postPinCookie.value, pairedCookie.value, 'PIN unlock must mint updated sealed cookie');

    // Scenario 2 & 4 & 5: Simulate full browser F5 refresh / redirect — ZERO in-memory headers! Only HttpOnly cookie!
    const afterRefreshAuth = await edgeBrowser.fetchApi<{
      authEnforced: boolean;
      isRemoteClient: boolean;
      effectiveRole: string;
      user: { id: string; role: string } | null;
    }>('/api/auth/status');
    assert.equal(afterRefreshAuth.status, 200);
    assert.ok(afterRefreshAuth.data.user, 'After valid Owner PIN + F5 refresh, user session MUST persist via HttpOnly cookie');
    assert.equal(afterRefreshAuth.data.effectiveRole, 'OPERATOR');

    const afterRefreshOwner = await edgeBrowser.fetchApi<{
      locked: boolean;
      unlocked: boolean;
      isRemoteClient: boolean;
      remoteScope: string;
    }>('/api/security/owner/status');
    assert.equal(afterRefreshOwner.status, 200);
    assert.equal(afterRefreshOwner.data.locked, false, 'Must NOT fall back into locked PIN loop after F5');
    assert.equal(afterRefreshOwner.data.unlocked, true);

    const botsRes = await edgeBrowser.fetchApi<{ bots: unknown[] }>('/api/bots');
    assert.equal(botsRes.status, 200);

    const mediaTicketRes = await edgeBrowser.fetchApi<{ ticket: string }>('/api/auth/media-ticket', {
      method: 'POST',
      body: {},
    });
    assert.equal(mediaTicketRes.status, 200);
    assert.ok(mediaTicketRes.data.ticket);

    // Scenario 3: WebSocket ticket & WS connection using ONLY HttpOnly cookie (no in-memory bearer/ot/rt)
    const wsTicketRes = await edgeBrowser.fetchApi<{ ticket: string }>('/api/auth/ws-ticket', {
      method: 'POST',
      body: {},
    });
    assert.equal(wsTicketRes.status, 200);
    assert.ok(wsTicketRes.data.ticket);

    const liveWs = await edgeBrowser.openWs(
      relayWsBase,
      `/ws/bot?ticket=${encodeURIComponent(wsTicketRes.data.ticket)}`
    );
    assert.equal(liveWs.opened, true);
    assert.equal(liveWs.firstMessage?.type, 'snapshot');

    // Scenario 6: Wrong Owner PIN rejected cleanly on another Edge session without dropping device trust
    const pair2Res = await fetch(`${host.localBase}/api/remote/pairings`, {
      method: 'POST',
      headers: host.adminHeaders,
      body: JSON.stringify({ deviceLabel: 'Edge Wrong PIN', scope: 'OPERATOR', ttlMinutes: 15 }),
    });
    const pair2Json = (await pair2Res.json()) as { pairing: { pairingCode: string } };
    const browserWrongPin = new BrowserProxySession({
      proxyOrigin: 'https://itsmecuya.vercel.app',
      hostId,
      relayHttpBase,
    });
    const claim2 = await browserWrongPin.fetchApi('/api/remote/pairings/claim', {
      method: 'POST',
      body: { pairingCode: pair2Json.pairing.pairingCode, deviceName: 'Edge Wrong PIN' },
    });
    assert.equal(claim2.status, 200);
    const wrongPinAttempt = await browserWrongPin.fetchApi('/api/auth/login-pin', {
      method: 'POST',
      body: { pin: '000000' },
    });
    assert.equal(wrongPinAttempt.status, 401);
    const stillPairedStatus = await browserWrongPin.fetchApi<{ isRemoteClient: boolean; user: unknown }>(
      '/api/auth/status'
    );
    assert.equal(stillPairedStatus.data.isRemoteClient, true);
    assert.equal(stillPairedStatus.data.user, null);

    // Scenario 9: Role separation — authenticated OPERATOR with unlocked PIN CANNOT access OWNER/ADMIN endpoints
    const opBlockedAi = await edgeBrowser.fetchApi<{ code: string }>('/api/bot/ai/settings', {
      method: 'PUT',
      headers: { 'x-cuyara-owner-reauth': pinRes.data.reauthToken },
      body: { apiKey: 'AIzaTestBlocked' },
    });
    assert.equal(opBlockedAi.status, 403);
    assert.equal(opBlockedAi.data.code, 'REMOTE_SCOPE_FORBIDDEN');

    const opBlockedRelayCfg = await edgeBrowser.fetchApi<{ code: string }>(
      '/api/remote/relay/config',
      {
        method: 'POST',
        headers: { 'x-cuyara-owner-reauth': pinRes.data.reauthToken },
        body: { enabled: false },
      }
    );
    assert.equal(opBlockedRelayCfg.status, 403);
    assert.equal(opBlockedRelayCfg.data.code, 'REMOTE_SCOPE_FORBIDDEN');

    const opBlockedPinChange = await edgeBrowser.fetchApi<{ code: string }>(
      '/api/security/owner/change-pin',
      {
        method: 'POST',
        headers: { 'x-cuyara-owner-reauth': pinRes.data.reauthToken },
        body: { currentPin: '246810', newPin: '999999' },
      }
    );
    assert.equal(opBlockedPinChange.status, 403);
    assert.equal(opBlockedPinChange.data.code, 'REMOTE_SCOPE_FORBIDDEN');

    const opBlockedUsers = await edgeBrowser.fetchApi<{ code: string }>('/api/auth/users');
    assert.equal(opBlockedUsers.status, 403);
    assert.equal(opBlockedUsers.data.code, 'REMOTE_SCOPE_FORBIDDEN');

    // Scenario 10: CSRF & Origin checks reject cross-site, evil Origin, and workers.dev Origin
    const csrfCrossSite = await edgeBrowser.fetchApi<{ code: string }>('/api/bots/default/start', {
      method: 'POST',
      secFetchSite: 'cross-site',
      body: {},
    });
    assert.equal(csrfCrossSite.status, 403);
    assert.equal(csrfCrossSite.data.code, 'CSRF_ORIGIN_REJECTED');

    const csrfEvilOrigin = await edgeBrowser.fetchApi<{ code: string }>('/api/auth/login-pin', {
      method: 'POST',
      overrideOrigin: 'https://evil-attacker.example',
      body: { pin: '246810' },
    });
    assert.equal(csrfEvilOrigin.status, 403);
    assert.equal(csrfEvilOrigin.data.code, 'CSRF_ORIGIN_REJECTED');

    const csrfWorkersOrigin = await edgeBrowser.fetchApi<{ code: string }>('/api/auth/login-pin', {
      method: 'POST',
      overrideOrigin: 'https://cuyara-remote-relay.kontakcuya.workers.dev',
      body: { pin: '246810' },
    });
    assert.equal(csrfWorkersOrigin.status, 403);
    assert.equal(csrfWorkersOrigin.data.code, 'CSRF_ORIGIN_REJECTED');

    // Scenario 7: Tampered cookie rejected & cleared
    const evilJar = new BrowserProxySession({
      proxyOrigin: 'https://itsmecuya.vercel.app',
      hostId,
      relayHttpBase,
    });
    evilJar.setRawCookie(cookieName, `${postPinCookie.value.slice(0, -4)}AAAA`);
    const tamperedStatus = await evilJar.fetchApi<{ code: string }>('/api/auth/status');
    assert.equal(tamperedStatus.status, 401);
    assert.equal(tamperedStatus.data.code, 'REMOTE_TOKEN_INVALID');
    assert.equal(evilJar.getCookie(cookieName), undefined, 'Tampered cookie must be cleared by Max-Age=0');
    const tamperedApi = await evilJar.fetchApi('/api/bots');
    assert.equal(tamperedApi.status, 401);

    // Scenario 11a: Token rotation updates cookie version, closes stale WS (4001), invalidates old token
    const oldCookieSnapshot = edgeBrowser.getCookie(cookieName)!.value;
    const evictedPromise = new Promise<number>((resolve) => {
      liveWs.ws!.on('close', (code) => resolve(code));
    });
    const rotateRes = await edgeBrowser.fetchApi<{ ok: boolean; token: string }>(
      '/api/remote/auth/rotate',
      { method: 'POST', body: {} }
    );
    assert.equal(rotateRes.status, 200);
    assert.equal(await evictedPromise, 4001);

    const staleBrowser = new BrowserProxySession({
      proxyOrigin: 'https://itsmecuya.vercel.app',
      hostId,
      relayHttpBase,
    });
    staleBrowser.setRawCookie(cookieName, oldCookieSnapshot);
    const staleApiRes = await staleBrowser.fetchApi('/api/bots');
    assert.equal(staleApiRes.status, 401);

    // Rotated cookie works immediately
    const rotatedBotsRes = await edgeBrowser.fetchApi('/api/bots');
    assert.equal(rotatedBotsRes.status, 200);

    // Scenario 11b: Lock Owner locks session (`OWNER_LOCKED`) & re-unlock restores without loop
    const lockRes = await edgeBrowser.fetchApi('/api/security/owner/lock', { method: 'POST' });
    assert.equal(lockRes.status, 200);
    const lockedBots = await edgeBrowser.fetchApi<{ code: string }>('/api/bots');
    assert.equal(lockedBots.status, 401);
    assert.equal(lockedBots.data.code, 'OWNER_LOCKED');

    const reunlockRes = await edgeBrowser.fetchApi('/api/auth/login-pin', {
      method: 'POST',
      body: { pin: '246810' },
    });
    assert.equal(reunlockRes.status, 200);
    assert.equal((await edgeBrowser.fetchApi('/api/bots')).status, 200);

    // Scenario 11c: Remote logout clears both user session & Owner unlock while preserving paired rId/rVer
    const logoutRes = await edgeBrowser.fetchApi('/api/auth/logout', { method: 'POST' });
    assert.equal(logoutRes.status, 200);
    const afterLogoutAuth = await edgeBrowser.fetchApi<{
      user: unknown;
      isRemoteClient: boolean;
    }>('/api/auth/status');
    assert.equal(afterLogoutAuth.data.user, null);
    assert.equal(afterLogoutAuth.data.isRemoteClient, true);
    assert.equal((await edgeBrowser.fetchApi('/api/bots')).status, 401);

    // Scenario 7b: Revoking remote device invalidates its cookie session immediately
    const revokeRes = await fetch(
      `${host.localBase}/api/remote/devices/${encodeURIComponent(claimRes.data.device.deviceId)}`,
      { method: 'DELETE', headers: host.adminHeaders }
    );
    assert.equal(revokeRes.status, 200);
    const revokedRes = await edgeBrowser.fetchApi<{ code: string }>('/api/bots');
    assert.equal(revokedRes.status, 401);
    assert.equal(revokedRes.data.code, 'REMOTE_TOKEN_INVALID');

    // Scenario 8: Host offline via Cloudflare Worker Durable Object returns 502 (distinct from 401)
    const doRoom = new RelayHostRoom({
      storage: new Map(),
      getWebSockets: () => [],
    });
    const offlineResp = await doRoom.fetch(
      new Request(`https://cuyara-remote-relay.kontakcuya.workers.dev/remote/${hostId}/api/auth/login-pin`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-cuyara-host-id': hostId,
        },
        body: JSON.stringify({ pin: '246810' }),
      })
    );
    assert.equal(offlineResp.status, 503);
    const offlineJson = (await offlineResp.json()) as { code: string };
    assert.equal(offlineJson.code, 'REMOTE_HOST_OFFLINE');

    // Scenario 12: Local host parity (`127.0.0.1` loopback unlock sets `cuyara_ctx` Path=/ HttpOnly cookie)
    const localPinRes = await fetch(`${host.localBase}/api/auth/login-pin`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-cuyara-local-token': host.localRpcToken,
      },
      body: JSON.stringify({ pin: '246810' }),
    });
    assert.equal(localPinRes.status, 200);
    const localSetCookie = localPinRes.headers.getSetCookie();
    assert.equal(localSetCookie.length, 1);
    assert.ok(localSetCookie[0]!.startsWith('cuyara_ctx='));
    assert.ok(localSetCookie[0]!.includes('HttpOnly'));
    assert.ok(localSetCookie[0]!.includes('Path=/'));

    // Extract cookie pair and verify cookie-only localhost GET /api/auth/status works
    const parsedCookie = parseCookieHeaderMap(localSetCookie[0]!.split(';')[0]);
    const localCookieStatus = await fetch(`${host.localBase}/api/auth/status`, {
      headers: {
        cookie: `cuyara_ctx=${encodeURIComponent(parsedCookie.get('cuyara_ctx')!)}`,
        'x-cuyara-local-token': host.localRpcToken,
      },
    });
    assert.equal(localCookieStatus.status, 200);
    const localStatusJson = (await localCookieStatus.json()) as { user: { username: string } | null };
    assert.equal(localStatusJson.user?.username, 'cuyaowner');
  } finally {
    await host.server.close();
    await relayServer.close();
  }
});

// ============================================================================
// PART B: MULTI-HOST IDENTITY COLLISION & CROSS-HOST AUTHORIZATION AUDIT
// ============================================================================

test('Multi-Host Isolation: Two hosts with identical username, password, and PIN cannot collide, swap sessions, or escalate across hosts', async () => {
  const relayDir = makeTempDir('cuyara-multihost-relay-');
  const relayServer = await withEnv(
    {
      CUYARA_ANDROID_LOCAL_RUNTIME: '1',
      CUYARA_LOCAL_OWNER_SECURITY: '1',
      CUYARA_REQUIRE_AUTH: 'true',
      CUYARA_ALLOW_LOCAL_REMOTE_RELAY: '1',
    },
    () =>
      startCuyaraServer({
        port: 0,
        host: '127.0.0.1',
        storageDir: relayDir,
        skipViteMiddleware: true,
      })
  );
  const relayHttpBase = `http://127.0.0.1:${relayServer.port}`;

  const SHARED_USERNAME = 'cuya.shared';
  const SHARED_PASSWORD = 'IdenticalPassword#88';
  const SHARED_PIN = '556677';

  // Use different per-host master keys (matching per-device Keystore / secret file isolation)
  const hostA = await setupHost({
    prefix: 'cuyara-multi-a-',
    hostId: 'cuyara-alpha1111',
    relayUrl: relayHttpBase,
    username: SHARED_USERNAME,
    password: SHARED_PASSWORD,
    pin: SHARED_PIN,
    masterKey: crypto.randomBytes(32).toString('base64'),
  });

  // Also test Host B defaults first: verify CSPRNG default hostIds differ and are NOT derived from credentials
  const freshDir1 = makeTempDir('cuyara-csprng-1-');
  const freshDir2 = makeTempDir('cuyara-csprng-2-');
  const s1 = await startCuyaraServer({
    port: 0,
    host: '127.0.0.1',
    storageDir: freshDir1,
    skipViteMiddleware: true,
  });
  const s2 = await startCuyaraServer({
    port: 0,
    host: '127.0.0.1',
    storageDir: freshDir2,
    skipViteMiddleware: true,
  });
  const defaultId1 = s1.remoteControl.getInternalRelayConfig().hostId;
  const defaultId2 = s2.remoteControl.getInternalRelayConfig().hostId;
  assert.match(defaultId1, /^cuyara-[a-f0-9]{12}$/);
  assert.match(defaultId2, /^cuyara-[a-f0-9]{12}$/);
  assert.notEqual(defaultId1, defaultId2);
  await s1.close();
  await s2.close();

  const hostB = await setupHost({
    prefix: 'cuyara-multi-b-',
    hostId: 'cuyara-beta2222',
    relayUrl: relayHttpBase,
    username: SHARED_USERNAME,
    password: SHARED_PASSWORD,
    pin: SHARED_PIN,
    masterKey: crypto.randomBytes(32).toString('base64'),
  });

  try {
    await waitForCondition(
      () =>
        Boolean(relayServer.remoteRelayHub?.hasConnectedHost('cuyara-alpha1111')) &&
        Boolean(relayServer.remoteRelayHub?.hasConnectedHost('cuyara-beta2222'))
    );

    // Pair Browser 1 as OPERATOR on Host A, Browser 2 as OPERATOR on Host B
    const pairARes = await fetch(`${hostA.localBase}/api/remote/pairings`, {
      method: 'POST',
      headers: hostA.adminHeaders,
      body: JSON.stringify({ deviceLabel: 'Browser A', scope: 'OPERATOR', ttlMinutes: 15 }),
    });
    const pairA = (await pairARes.json()) as { pairing: { pairingCode: string } };

    const pairBRes = await fetch(`${hostB.localBase}/api/remote/pairings`, {
      method: 'POST',
      headers: hostB.adminHeaders,
      body: JSON.stringify({ deviceLabel: 'Browser B', scope: 'OPERATOR', ttlMinutes: 15 }),
    });
    const pairB = (await pairBRes.json()) as { pairing: { pairingCode: string } };

    // 1. Pairing code created on Host A MUST NOT be claimable on Host B
    const browserA = new BrowserProxySession({
      proxyOrigin: 'https://itsmecuya.vercel.app',
      hostId: 'cuyara-alpha1111',
      relayHttpBase,
    });
    const crossPairAttempt = await browserA.fetchApi('/api/remote/pairings/claim', {
      method: 'POST',
      overrideHostIdPath: 'cuyara-beta2222',
      body: { pairingCode: pairA.pairing.pairingCode, deviceName: 'Cross Host' },
    });
    assert.equal(crossPairAttempt.status, 400);

    // Claim legitimate Host A & Host B pairings
    const claimA = await browserA.fetchApi<{ ok: boolean; token: string }>('/api/remote/pairings/claim', {
      method: 'POST',
      body: { pairingCode: pairA.pairing.pairingCode, deviceName: 'Browser A' },
    });
    assert.equal(claimA.status, 200);

    const browserB = new BrowserProxySession({
      proxyOrigin: 'https://itsmecuya.vercel.app',
      hostId: 'cuyara-beta2222',
      relayHttpBase,
    });
    const claimB = await browserB.fetchApi<{ ok: boolean; token: string }>('/api/remote/pairings/claim', {
      method: 'POST',
      body: { pairingCode: pairB.pairing.pairingCode, deviceName: 'Browser B' },
    });
    assert.equal(claimB.status, 200);

    // Unlock both hosts with the IDENTICAL PIN ('556677')
    assert.equal(
      (await browserA.fetchApi('/api/auth/login-pin', { method: 'POST', body: { pin: SHARED_PIN } })).status,
      200
    );
    assert.equal(
      (await browserB.fetchApi('/api/auth/login-pin', { method: 'POST', body: { pin: SHARED_PIN } })).status,
      200
    );

    // Verify both sessions resolve to their OWN distinct host IDs
    const authA = await browserA.fetchApi<{ remoteHostId: string; user: { id: string } | null }>(
      '/api/auth/status'
    );
    const authB = await browserB.fetchApi<{ remoteHostId: string; user: { id: string } | null }>(
      '/api/auth/status'
    );
    assert.equal(authA.data.remoteHostId, 'cuyara-alpha1111');
    assert.equal(authB.data.remoteHostId, 'cuyara-beta2222');
    assert.ok(authA.data.user && authB.data.user);

    // 2. Cookie path scoping prevents Browser A sending Host A cookie to /remote/cuyara-beta2222
    assert.equal(
      browserA.getCookieHeaderForPath('/remote/cuyara-beta2222/api/bots'),
      '',
      'Cookie Path=/remote/cuyara-alpha1111 must NEVER be sent to Host B'
    );

    // 3. Even if an attacker forces Browser A's cookie, bearer token, owner token, or rt onto Host B, Host B rejects it!
    const cookieA = browserA.getCookie('cuyara_rctx_cuyara-alpha1111')!;
    const replayCookieRes = await fetch(`${relayHttpBase}/remote/cuyara-beta2222/api/bots`, {
      headers: {
        origin: 'https://itsmecuya.vercel.app',
        referer: 'https://itsmecuya.vercel.app/remote/cuyara-beta2222/',
        cookie: `cuyara_rctx_cuyara-beta2222=${encodeURIComponent(cookieA.value)}`,
      },
    });
    assert.equal(replayCookieRes.status, 401);

    // Replay Host A's user token, owner token, and remote rt token directly against Host B
    const replayBearerRes = await fetch(`${hostB.localBase}/api/bots`, {
      headers: {
        authorization: `Bearer ${hostA.adminToken}`,
        'x-cuyara-owner-token': hostA.ownerToken,
        'x-cuyara-local-token': hostB.localRpcToken,
      },
    });
    assert.equal(replayBearerRes.status, 401);

    const replayRemoteTokenRes = await fetch(`${relayHttpBase}/remote/cuyara-beta2222/api/bots`, {
      headers: {
        'x-cuyara-remote-token': claimA.data.token,
        'x-cuyara-remote-transport': 'REMOTE_TUNNEL',
      },
    });
    assert.equal(replayRemoteTokenRes.status, 401);

    // Host ID header mismatch on proxy/backend returns 403 HOST_ID_MISMATCH
    const mismatchHeaderRes = await browserA.fetchApi<{ code: string }>('/api/bots', {
      headers: { 'x-cuyara-host-id': 'cuyara-beta2222' },
    });
    assert.equal(mismatchHeaderRes.status, 403);
    assert.equal(mismatchHeaderRes.data.code, 'HOST_ID_MISMATCH');

    // 4. Non-leaking auth error messages: nonexistent user vs wrong password return identical error
    const wrongPw = await fetch(`${hostA.localBase}/api/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-cuyara-local-token': hostA.localRpcToken },
      body: JSON.stringify({ username: SHARED_USERNAME, password: 'WrongPassword#1' }),
    });
    const noUser = await fetch(`${hostA.localBase}/api/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-cuyara-local-token': hostA.localRpcToken },
      body: JSON.stringify({ username: 'definitely.nonexistent.user', password: 'WrongPassword#1' }),
    });
    assert.equal(wrongPw.status, 401);
    assert.equal(noUser.status, 401);
    const wrongPwJson = (await wrongPw.json()) as { error: string };
    const noUserJson = (await noUser.json()) as { error: string };
    assert.equal(wrongPwJson.error, noUserJson.error);

    // 5. Scoped PIN & password change on Host A revokes Host A ONLY; Browser B on Host B stays untouched!
    const changePinA = await fetch(`${hostA.localBase}/api/security/owner/change-pin`, {
      method: 'POST',
      headers: hostA.adminHeaders,
      body: JSON.stringify({ currentPin: SHARED_PIN, newPin: '998877' }),
    });
    assert.equal(changePinA.status, 200);

    // Browser A's old PIN/ownerToken session is now invalid
    assert.equal((await browserA.fetchApi('/api/bots')).status, 401);
    // Browser B on Host B with identical original PIN/password MUST remain 200 OK
    assert.equal((await browserB.fetchApi('/api/bots')).status, 200);

    // 6. Per-remote-IP rate-limiting isolation behind tunnel: IP 1 brute-force doesn't lock out IP 2 or Host A
    for (let i = 0; i < 26; i += 1) {
      await browserB.fetchApi('/api/auth/login', {
        method: 'POST',
        body: { username: SHARED_USERNAME, password: 'bad' },
      });
    }
    const attackerBlocked = await browserB.fetchApi('/api/auth/login', {
      method: 'POST',
      body: { username: SHARED_USERNAME, password: SHARED_PASSWORD },
    });
    assert.equal(attackerBlocked.status, 429);

    // Legitimate client on Host B direct loopback (`!isRemoteClient`) & re-authenticated Host A remain unblocked
    const legitHostBDirect = await fetch(`${hostB.localBase}/api/auth/login`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-cuyara-local-token': hostB.localRpcToken,
      },
      body: JSON.stringify({ username: SHARED_USERNAME, password: SHARED_PASSWORD }),
    });
    assert.equal(legitHostBDirect.status, 200);

    const legitHostARelayed = await fetch(`${hostA.localBase}/api/auth/login`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-cuyara-local-token': hostA.localRpcToken,
      },
      body: JSON.stringify({ username: SHARED_USERNAME, password: SHARED_PASSWORD }),
    });
    assert.equal(legitHostARelayed.status, 200);
  } finally {
    await hostA.server.close();
    await hostB.server.close();
    await relayServer.close();
  }
});
