import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import express from 'express';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import { ConfigManager } from './configManager.ts';
import { ContactManager } from './contactManager.ts';
import { StructuredBotLogger } from './logger.ts';
import { StoryAndMediaHandler } from './storyHandler.ts';
import { createBotApiRouter, type ApiServerLifecycleInfo } from './apiController.ts';
import type { BotActivityStats } from './types.ts';
import type { WhatsAppBotRuntime } from './whatsappRuntime.ts';

import {
  BackendReliabilityController,
  CuyaraClassifiedError,
  StaleBotContextError,
  backendReliability,
  classifyApiFailure,
  computeBackoffDelayMs,
  isIdempotentRequest,
  sanitizeDiagnosticText,
} from '../src/core/backendReliability.ts';
import {
  isLocalEmbeddedAndroidMode,
  isLocalEmbeddedRuntimeReady,
  setBackendBaseUrl,
  updateLocalRuntimeStatusFromEvent,
} from '../src/core/apiBase.ts';
import { WebBackendBotBridge } from '../src/core/webBackendBridge.ts';
import { controlApiClient } from '../src/core/controlApiClient.ts';
import { DEFAULT_AUTOREADSTORY_CONFIG } from '../src/core/botBridge.ts';
import { AuthGate } from '../src/components/AuthGate.tsx';
import { LogsBridgeView } from '../src/components/LogsBridgeView.tsx';

function makeTempDir(prefix: string): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function makeEmptyStats(): BotActivityStats {
  return {
    storiesRead: 0,
    storiesLiked: 0,
    mediaDownloaded: 0,
    viewOnceCaptured: 0,
    callsRejected: 0,
    groupKicks: 0,
    storiesPosted: 0,
    messagesIn: 0,
    messagesOut: 0,
  };
}

function createBotRouterHarness(options?: {
  lifecycleRef?: { current: ApiServerLifecycleInfo };
  onAiFailureMode?: () => 'none' | 'missing_key' | 'invalid_key' | 'quota' | 'timeout' | 'model_404' | 'server_500';
}) {
  const tmpDir = makeTempDir('cuyara-fix006-');
  const cm = new ConfigManager(tmpDir);
  const logger = new StructuredBotLogger();
  const contacts = new ContactManager(tmpDir);
  const sh = new StoryAndMediaHandler(tmpDir, cm, contacts, logger, {
    getStats: () => makeEmptyStats(),
    patchStats: () => {},
    rememberSentId: () => {},
  });

  const mockRuntime = {
    getBotId: () => 'default',
    getConfig: () => cm.get(),
    getDownloadsBaseDir: () => cm.getDownloadsBaseDir(),
    getContacts: () => contacts.getAll(),
    getContactsCount: () => contacts.getCount(),
    getCapturedMedia: () => sh.getCapturedMedia(),
    getCapturedMediaCount: () => sh.getCapturedMediaCount(),
    getCapturedMediaById: (id: string) => sh.getCapturedMediaById(id),
    getInfo: () => ({
      isMock: false,
      runtimeLabel: 'Node.js Embedded Runtime',
      runtimeEnvironment: 'NODE_BACKEND',
      sourceRepository: 'itsmecuya/CUYARA-Core',
      connectionState: 'DISCONNECTED',
      connectedPhone: null,
      connectedName: null,
      connectedJid: null,
      sessionExists: false,
      sessionDirectory: tmpDir,
      lastQrData: null,
      lastPairingCode: null,
      lastUpdatedAtMs: Date.now(),
      lastError: null,
      stats: makeEmptyStats(),
    }),
    getQrData: () => null,
    getSocket: () => null,
    start: async () => {},
    stop: async () => {},
    reconnect: async () => {},
    requestQrPairing: async () => ({
      startedAtMs: Date.now(),
      qrData: null,
      connectionState: 'QR_REQUIRED',
      note: 'mock',
    }),
    requestPairingCode: async () => '1234-5678',
    deleteSession: async () => {},
    syncContacts: async () => contacts.getAll(),
    postStory: async () => ({ ok: true, storyId: 'st-1', targetCount: 1, mode: 'TEXT' }),
    executeCommand: async () => ({ ok: true, command: 'help', output: 'ok' }),
  } as unknown as WhatsAppBotRuntime;

  const lifecycleRef = options?.lifecycleRef ?? {
    current: {
      ready: true,
      lifecycleState: 'READY',
      bootStartedAtMs: Date.now() - 250,
      readyAtMs: Date.now(),
      startupDurationMs: 250,
    },
  };

  const wrapperApp = express();
  wrapperApp.use(express.json({ limit: '2mb' }));
  if (options?.onAiFailureMode) {
    wrapperApp.post('/api/bot/gemini-auto-reply/test', (_req, res) => {
      const mode = options.onAiFailureMode!();
      if (mode === 'missing_key') {
        res.status(400).json({
          error: 'Gemini API Key belum dikonfigurasi.',
          code: 'GEMINI_MISSING_KEY',
          errorDomain: 'GEMINI',
          geminiStatus: 'missing_key',
        });
        return;
      }
      if (mode === 'invalid_key') {
        res.status(401).json({
          error: 'Gemini API Key tidak valid.',
          code: 'GEMINI_INVALID_KEY',
          errorDomain: 'GEMINI',
          geminiStatus: 'invalid_key',
        });
        return;
      }
      if (mode === 'quota') {
        res.status(429).json({
          error: 'Quota Gemini API habis (429 rate limit).',
          code: 'GEMINI_QUOTA_EXCEEDED',
          errorDomain: 'GEMINI',
          geminiStatus: 'quota_exceeded',
        });
        return;
      }
      if (mode === 'timeout') {
        res.status(504).json({
          error: 'Gemini API request timeout.',
          code: 'GEMINI_TIMEOUT',
          errorDomain: 'GEMINI',
          geminiStatus: 'unavailable',
        });
        return;
      }
      if (mode === 'model_404') {
        res.status(404).json({
          error: 'Model Gemini gemini-xyz tidak ditemukan.',
          code: 'GEMINI_MODEL_NOT_FOUND',
          errorDomain: 'GEMINI',
          geminiStatus: 'unavailable',
        });
        return;
      }
      res.status(200).json({ replyText: 'Halo kak!', tone: 'RAMAH' });
    });
    wrapperApp.get('/api/test-server-500', (_req, res) => {
      res.status(500).json({ error: 'Simulasi error internal server.' });
    });
  }

  wrapperApp.use(
    '/api',
    createBotApiRouter(mockRuntime, {
      getLifecycleStatus: () => lifecycleRef.current,
    })
  );

  return {
    app: wrapperApp,
    tmpDir,
    cleanup: () => fs.rmSync(tmpDir, { recursive: true, force: true }),
  };
}

async function startServer(app: express.Express): Promise<{ server: http.Server; baseUrl: string }> {
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const addr = server.address() as { port: number };
  return { server, baseUrl: `http://127.0.0.1:${addr.port}` };
}

test('Scenario 1 & 10: Backend STARTING (503) transitions cleanly to READY (200) and deduplicates concurrent readiness probes', async () => {
  const lifecycleRef: { current: ApiServerLifecycleInfo } = {
    current: {
      ready: false,
      lifecycleState: 'STARTING',
      bootStartedAtMs: Date.now() - 100,
      readyAtMs: null,
      startupDurationMs: null,
    },
  };
  const harness = createBotRouterHarness({ lifecycleRef });
  const { server, baseUrl } = await startServer(harness.app);
  try {
    let healthProbeCount = 0;
    const ctrl = new BackendReliabilityController();
    ctrl.configure({
      healthProbe: async (correlationId) => {
        healthProbeCount += 1;
        const t0 = Date.now();
        const res = await fetch(`${baseUrl}/api/health`, {
          headers: { 'x-cuyara-request-id': correlationId },
        });
        const body = (await res.json()) as {
          ok: boolean;
          ready: boolean;
          lifecycleState: string;
          bootStartedAtMs?: number;
          readyAtMs?: number | null;
          startupDurationMs?: number | null;
        };
        return {
          ok: res.ok && body.ready,
          ready: body.ready,
          lifecycleState: body.lifecycleState,
          bootStartedAtMs: body.bootStartedAtMs ?? null,
          readyAtMs: body.readyAtMs ?? null,
          startupDurationMs: body.startupDurationMs ?? null,
          httpStatus: res.status,
          latencyMs: Date.now() - t0,
        };
      },
    });

    // While STARTING, non-health route must return structured 503 BACKEND_STARTING
    const earlyRes = await fetch(`${baseUrl}/api/bot/info`);
    assert.equal(earlyRes.status, 503);
    const earlyJson = (await earlyRes.json()) as { code: string; lifecycleState: string };
    assert.equal(earlyJson.code, 'BACKEND_STARTING');
    assert.equal(earlyJson.lifecycleState, 'STARTING');

    // Flip backend to READY after 350ms while 5 callers simultaneously call waitForReady()
    setTimeout(() => {
      const now = Date.now();
      lifecycleRef.current = {
        ready: true,
        lifecycleState: 'READY',
        bootStartedAtMs: lifecycleRef.current.bootStartedAtMs,
        readyAtMs: now,
        startupDurationMs: now - lifecycleRef.current.bootStartedAtMs,
      };
    }, 350);

    const results = await Promise.all([
      ctrl.waitForReady({ timeoutMs: 4000 }),
      ctrl.waitForReady({ timeoutMs: 4000 }),
      ctrl.waitForReady({ timeoutMs: 4000 }),
      ctrl.waitForReady({ timeoutMs: 4000 }),
      ctrl.waitForReady({ timeoutMs: 4000 }),
    ]);

    for (const r of results) {
      assert.equal(r.ok, true);
      assert.equal(r.ready, true);
    }
    assert.ok(healthProbeCount <= 4, `Expected deduplicated probes, got ${healthProbeCount}`);
    const snap = ctrl.getSnapshot();
    assert.equal(snap.lifecycleState, 'READY');
    assert.equal(snap.ready, true);
    assert.equal(snap.reachable, true);
    assert.ok((snap.startupDurationMs ?? 0) >= 0);
  } finally {
    await new Promise<void>((r) => server.close(() => r()));
    harness.cleanup();
  }
});

test('Scenario 2: Embedded Android mode detection holds true when boundService is temporarily null and gates requests until LISTENING', () => {
  const prevWin = (globalThis as { window?: unknown }).window;
  backendReliability.resetForTests();
  try {
    (globalThis as { window?: unknown }).window = {
      location: { origin: 'https://appassets.androidplatform.net', hostname: 'appassets.androidplatform.net' },
      __CuyaraCoreSystemBridge: {
        getLocalAuthToken: () => '',
        getLocalRuntimeUrl: () => '',
        getLocalRuntimeStatusJson: () =>
          JSON.stringify({
            state: 'STARTING',
            port: 0,
            localUrl: '',
            lastError: null,
            startedAtMs: Date.now(),
          }),
      },
    };
    assert.equal(isLocalEmbeddedAndroidMode(), true, 'Must detect embedded Android mode even before service binds');
    assert.equal(isLocalEmbeddedRuntimeReady(), false, 'Runtime is still STARTING');

    const updated = updateLocalRuntimeStatusFromEvent({
      state: 'LISTENING',
      port: 43210,
      localUrl: 'http://127.0.0.1:43210',
      startedAtMs: Date.now() - 400,
      readyAtMs: Date.now(),
      startupDurationMs: 400,
    });
    assert.equal(updated?.port, 43210);
    assert.equal(isLocalEmbeddedRuntimeReady(), true);
    assert.equal(backendReliability.getSnapshot().lifecycleState, 'READY');
  } finally {
    updateLocalRuntimeStatusFromEvent(null);
    backendReliability.resetForTests();
    if (prevWin === undefined) delete (globalThis as { window?: unknown }).window;
    else (globalThis as { window?: unknown }).window = prevWin;
  }
});

test('Scenario 3, 4 & 12: Disconnect -> Recovery, Restart on new port, and Background Return recover cleanly and clear errors', async () => {
  const ctrl = new BackendReliabilityController();
  let backendUp = false;

  ctrl.configure({
    healthProbe: async () => {
      if (!backendUp) {
        return {
          ok: false,
          ready: false,
          lifecycleState: 'UNAVAILABLE',
          httpStatus: 0,
          errorCategory: 'BACKEND_UNREACHABLE',
          errorMessage: 'Connection refused',
        };
      }
      return {
        ok: true,
        ready: true,
        lifecycleState: 'READY',
        httpStatus: 200,
        latencyMs: 5,
      };
    },
  });

  // Scenario 3: Temporary disconnect (4s banner dedupe prevents spam)
  ctrl.markUnavailable({
    endpoint: '/api/bot/info',
    category: 'BACKEND_UNREACHABLE',
    httpStatus: 0,
    correlationId: 'err-1',
    message: 'Koneksi terputus',
  });
  ctrl.markUnavailable({
    endpoint: '/api/bot/info',
    category: 'BACKEND_UNREACHABLE',
    httpStatus: 0,
    correlationId: 'err-2',
    message: 'Koneksi terputus',
  });
  assert.equal(ctrl.getSnapshot().lifecycleState, 'UNAVAILABLE');
  assert.equal(ctrl.getSnapshot().reachable, false);
  assert.equal(ctrl.getSnapshot().diagnostics.length, 1);

  // Scenario 4: Node.js restarts on a new ephemeral port
  ctrl.handleLocalRuntimeStatusUpdate({ state: 'RESTARTING', lastError: null });
  assert.equal(ctrl.getSnapshot().lifecycleState, 'RESTARTING');
  assert.equal(ctrl.getSnapshot().restartCount, 1);

  // Backend comes back READY on new port -> forceProbe simulates Scenario 12 background return
  backendUp = true;
  const recovered = await ctrl.waitForReady({ forceProbe: true, timeoutMs: 2000 });
  assert.equal(recovered.ok, true);

  const after = ctrl.getSnapshot();
  assert.equal(after.lifecycleState, 'READY');
  assert.equal(after.reachable, true);
  assert.equal(after.lastError, null, 'lastError must auto-clear once backend recovers');
  assert.ok(after.lastRecoveredAtMs !== null);
});

test('Scenario 5: Request timeout via AbortController classifies cleanly as BACKEND_TIMEOUT', async () => {
  const classified = classifyApiFailure({
    endpoint: '/api/bot/info',
    httpStatus: 0,
    timedOut: true,
    networkError: false,
    correlationId: 'to-123',
  });
  assert.equal(classified.domain, 'BACKEND');
  assert.equal(classified.category, 'BACKEND_TIMEOUT');
  assert.equal(classified.affectsBackendReachability, false);
  assert.equal(classified.retryable, true);

  const originalFetch = globalThis.fetch;
  const ctrl = new BackendReliabilityController();
  ctrl.markReady();
  setBackendBaseUrl('http://127.0.0.1:39999');

  try {
    globalThis.fetch = ((_url: unknown, init?: RequestInit) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => {
          const e = new Error('The operation was aborted');
          e.name = 'AbortError';
          reject(e);
        });
      })) as typeof fetch;

    const bridge = new WebBackendBotBridge({ reliability: ctrl, maxIdempotentRetries: 0 });
    await assert.rejects(
      () =>
        (
          bridge as unknown as {
            requestJson: (p: string, i?: { timeoutMs?: number }) => Promise<unknown>;
          }
        ).requestJson('/api/bot/info', { timeoutMs: 40 }),
      (err: unknown) => {
        assert.ok(err instanceof CuyaraClassifiedError);
        assert.equal(err.category, 'BACKEND_TIMEOUT');
        return true;
      }
    );
    assert.equal(ctrl.getSnapshot().reachable, true, 'Single route timeout must not mark whole server offline');
    bridge.dispose();
  } finally {
    globalThis.fetch = originalFetch;
    setBackendBaseUrl('');
  }
});

test('Scenario 6 & 7: Unknown /api/* returns JSON 404 (not HTML) and domain 404 / 500 never mark backend unreachable', async () => {
  const harness = createBotRouterHarness({ onAiFailureMode: () => 'none' });
  const { server, baseUrl } = await startServer(harness.app);
  const ctrl = new BackendReliabilityController();
  ctrl.markReady();
  setBackendBaseUrl(baseUrl);

  try {
    // Unknown API route must return explicit JSON 404 with API_ENDPOINT_NOT_FOUND
    const unknownRes = await fetch(`${baseUrl}/api/non-existent-route`);
    assert.equal(unknownRes.status, 404);
    assert.match(unknownRes.headers.get('content-type') || '', /application\/json/);
    const unknownJson = (await unknownRes.json()) as { code: string };
    assert.equal(unknownJson.code, 'API_ENDPOINT_NOT_FOUND');

    const bridge = new WebBackendBotBridge({ reliability: ctrl, maxIdempotentRetries: 0 });
    // Missing media resource 404 MUST NOT mark backend unreachable!
    await assert.rejects(
      () =>
        (bridge as unknown as { requestJson: (p: string) => Promise<unknown> }).requestJson(
          '/api/bot/media/nonexistent-media/file'
        ),
      (err: unknown) => {
        assert.ok(err instanceof CuyaraClassifiedError);
        assert.equal(err.httpStatus, 404);
        assert.notEqual(err.category, 'BACKEND_UNREACHABLE');
        return true;
      }
    );
    assert.equal(ctrl.getSnapshot().reachable, true, '404 resource must NOT mark backend unreachable');
    assert.equal(ctrl.getSnapshot().lifecycleState, 'READY');

    // Scenario 7: Backend HTTP 500
    await assert.rejects(
      () =>
        (bridge as unknown as { requestJson: (p: string) => Promise<unknown> }).requestJson(
          '/api/test-server-500'
        ),
      (err: unknown) => {
        assert.ok(err instanceof CuyaraClassifiedError);
        assert.equal(err.category, 'BACKEND_SERVER_ERROR');
        assert.equal(err.httpStatus, 500);
        return true;
      }
    );
    assert.equal(ctrl.getSnapshot().reachable, true);
    bridge.dispose();
  } finally {
    setBackendBaseUrl('');
    await new Promise<void>((r) => server.close(() => r()));
    harness.cleanup();
  }
});

test('Scenario 8: Switching activeBotId while earlier request is in-flight rejects stale response and preserves newer bot state', async () => {
  const ctrl = new BackendReliabilityController();
  ctrl.markReady();

  const server = http.createServer((req, res) => {
    const url = new URL(req.url || '/', 'http://127.0.0.1');
    const botId = url.searchParams.get('botId') || 'default';
    if (url.pathname === '/api/health') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true, ready: true, lifecycleState: 'READY' }));
      return;
    }
    const delay = botId === 'bot-old' ? 120 : 10;
    setTimeout(() => {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          isMock: false,
          runtimeLabel: 'node',
          runtimeEnvironment: 'NODE_BACKEND',
          sourceRepository: 'repo',
          connectionState: 'CONNECTED',
          connectedPhone: botId,
          connectedName: botId,
          connectedJid: null,
          sessionExists: true,
          sessionDirectory: '/tmp',
          lastQrData: null,
          lastPairingCode: null,
          lastUpdatedAtMs: Date.now(),
          lastError: null,
          stats: makeEmptyStats(),
        })
      );
    }, delay);
  });

  await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()));
  const { port } = server.address() as { port: number };
  setBackendBaseUrl(`http://127.0.0.1:${port}`);

  try {
    const bridge = new WebBackendBotBridge({ reliability: ctrl, maxIdempotentRetries: 0 });
    bridge.setActiveBotId('bot-old');
    const slowOldPromise = bridge.getBotInfo();

    // Immediately switch to bot-new while bot-old request is still in-flight
    await new Promise((r) => setTimeout(r, 15));
    bridge.setActiveBotId('bot-new');
    const fastNewResult = await bridge.getBotInfo();

    assert.equal(fastNewResult.connectedPhone, 'bot-new');
    await assert.rejects(() => slowOldPromise, (err: unknown) => err instanceof StaleBotContextError);
    bridge.dispose();
  } finally {
    setBackendBaseUrl('');
    await new Promise<void>((r) => server.close(() => r()));
  }
});

test('Scenario 9: Idempotent GET retries use bounded backoff+jitter while non-idempotent POST never auto-retries', async () => {
  assert.equal(isIdempotentRequest('GET', '/api/bot/info'), true);
  assert.equal(isIdempotentRequest('POST', '/api/bot/story'), false);
  assert.equal(isIdempotentRequest('POST', '/api/bot/commands/execute'), false);
  assert.equal(isIdempotentRequest('DELETE', '/api/bot/session'), false);

  const d0 = computeBackoffDelayMs(0, 200, 2000, () => 0.5);
  const d1 = computeBackoffDelayMs(1, 200, 2000, () => 0.5);
  assert.ok(d1 > d0, `Expected exponential backoff (${d0} -> ${d1})`);

  let getHits = 0;
  let postHits = 0;
  const server = http.createServer((req, res) => {
    const url = new URL(req.url || '/', 'http://127.0.0.1');
    if (url.pathname === '/api/health') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true, ready: true, lifecycleState: 'READY' }));
      return;
    }
    if (url.pathname === '/api/bot/info') {
      getHits += 1;
      if (getHits < 3) {
        res.writeHead(502, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Transient 502' }));
        return;
      }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ connectionState: 'DISCONNECTED', stats: makeEmptyStats() }));
      return;
    }
    if (url.pathname === '/api/bot/commands/execute') {
      postHits += 1;
      res.writeHead(502, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Transient 502 on POST' }));
      return;
    }
    res.writeHead(404).end();
  });

  await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()));
  const { port } = server.address() as { port: number };
  setBackendBaseUrl(`http://127.0.0.1:${port}`);

  const ctrl = new BackendReliabilityController();
  ctrl.markReady();

  try {
    const bridge = new WebBackendBotBridge({ reliability: ctrl, maxIdempotentRetries: 2 });
    const info = await bridge.getBotInfo();
    assert.equal(getHits, 3, 'Idempotent GET should retry up to 2 times and succeed on 3rd try');
    assert.equal(info.connectionState, 'DISCONNECTED');

    await assert.rejects(() => bridge.executeBotCommand('#status'));
    assert.equal(postHits, 1, 'Mutating POST command MUST NOT auto-retry');
    bridge.dispose();
  } finally {
    setBackendBaseUrl('');
    await new Promise<void>((r) => server.close(() => r()));
  }
});

test('Scenario 11: WebSocket ticket failure schedules automatic reconnect instead of silent death, and dispose cleans up resources', async () => {
  const prevWin = (globalThis as { window?: unknown }).window;
  const ctrl = new BackendReliabilityController();
  ctrl.markReady();

  const server = http.createServer((req, res) => {
    if (req.url === '/api/health') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true, ready: true, lifecycleState: 'READY' }));
      return;
    }
    if (req.url?.startsWith('/api/auth/status')) {
      res.writeHead(503, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Starting' }));
      return;
    }
    res.writeHead(404).end();
  });

  await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()));
  const { port } = server.address() as { port: number };
  setBackendBaseUrl(`http://127.0.0.1:${port}`);

  try {
    (globalThis as { window?: unknown }).window = {
      location: { origin: `http://127.0.0.1:${port}`, hostname: '127.0.0.1', href: `http://127.0.0.1:${port}/` },
    };
    const bridge = new WebBackendBotBridge({ reliability: ctrl, maxIdempotentRetries: 0 });
    // Wait briefly so initial async connectWebSocket resolves resolveWsTicket and schedules reconnectTimer
    await new Promise((r) => setTimeout(r, 80));
    const timerBeforeDispose = (bridge as unknown as { reconnectTimer: unknown }).reconnectTimer;
    assert.ok(timerBeforeDispose !== null, 'Reconnect timer must be scheduled even when ws handshake fails');

    bridge.dispose();
    const timerAfterDispose = (bridge as unknown as { reconnectTimer: unknown }).reconnectTimer;
    assert.equal(timerAfterDispose, null, 'dispose() must clear pending reconnectTimer');
  } finally {
    setBackendBaseUrl('');
    if (prevWin === undefined) delete (globalThis as { window?: unknown }).window;
    else (globalThis as { window?: unknown }).window = prevWin;
    await new Promise<void>((r) => server.close(() => r()));
  }
});

test('Scenario 13 & 14: Gemini errors (missing key, invalid key, 429 quota, timeout, model 404) NEVER mark backend UNAVAILABLE', async () => {
  let mode: 'missing_key' | 'invalid_key' | 'quota' | 'timeout' | 'model_404' = 'missing_key';
  const harness = createBotRouterHarness({ onAiFailureMode: () => mode });
  const { server, baseUrl } = await startServer(harness.app);
  setBackendBaseUrl(baseUrl);
  backendReliability.resetForTests();
  backendReliability.markReady();

  try {
    for (const nextMode of ['missing_key', 'invalid_key', 'quota', 'timeout', 'model_404'] as const) {
      mode = nextMode;
      await assert.rejects(
        () =>
          controlApiClient.testGeminiAutoReply({
            messageText: 'Halo',
            senderName: 'Budi',
          }),
        (err: unknown) => {
          assert.ok(err instanceof CuyaraClassifiedError, `Expected CuyaraClassifiedError for ${nextMode}`);
          assert.equal(err.domain, 'GEMINI', `Mode ${nextMode} must classify as GEMINI domain`);
          return true;
        }
      );

      // CRITICAL: Backend MUST remain READY & reachable and regular /api/* routes MUST keep working!
      const snap = backendReliability.getSnapshot();
      assert.equal(snap.lifecycleState, 'READY', `Gemini ${nextMode} changed lifecycleState!`);
      assert.equal(snap.reachable, true, `Gemini ${nextMode} falsely marked backend unreachable!`);

      const authStatus = await controlApiClient.getAuthStatus();
      assert.equal(typeof authStatus.authEnforced, 'boolean');
    }
  } finally {
    backendReliability.resetForTests();
    setBackendBaseUrl('');
    await new Promise<void>((r) => server.close(() => r()));
    harness.cleanup();
  }
});

test('Scenario 15: Diagnostics include safe metadata and strictly redact API keys, tokens, PINs, and query secrets', () => {
  const dirty =
    'Request failed with AIzaSyAbCdEfGhIjKlMnOpQrStUvWxYz12345 and sk-proj-999999999999999 and Bearer secretToken12345 at /api/bot/info?lt=localsecret&dt=dashsecret&ot=ownersecret&mt=mediasecret {"apiKey":"AIza999","pin":"123456","recoveryCode":"REC-99"}';
  const cleaned = sanitizeDiagnosticText(dirty, 500);

  assert.equal(cleaned.includes('AIzaSyAbCdEf'), false, 'Gemini key leaked');
  assert.equal(cleaned.includes('sk-proj-9999'), false, 'OpenAI key leaked');
  assert.equal(cleaned.includes('secretToken12345'), false, 'Bearer token leaked');
  assert.equal(cleaned.includes('localsecret'), false, 'lt query param leaked');
  assert.equal(cleaned.includes('dashsecret'), false, 'dt query param leaked');
  assert.equal(cleaned.includes('ownersecret'), false, 'ot query param leaked');
  assert.equal(cleaned.includes('mediasecret'), false, 'mt query param leaked');
  assert.equal(cleaned.includes('"123456"'), false, 'PIN leaked');
  assert.equal(cleaned.includes('REC-99'), false, 'Recovery code leaked');

  const ctrl = new BackendReliabilityController();
  ctrl.markUnavailable({
    endpoint: '/api/bot/info?lt=mysecret',
    category: 'BACKEND_UNREACHABLE',
    httpStatus: 0,
    correlationId: 'req-diag-1',
    message: dirty,
  });
  const snap = ctrl.getSnapshot();
  assert.ok(snap.lastError);
  assert.equal(snap.lastError.correlationId, 'req-diag-1');
  assert.ok(snap.lastError.localTime.length > 0);
  assert.equal(snap.lastError.endpoint, '/api/bot/info');
  assert.equal(snap.lastError.message.includes('AIzaSyAbCdEf'), false);
});

test('Scenario 16: UI renders accurate lifecycle states (STARTING, UNAVAILABLE, READY) and diagnostics cleanly via SSR', () => {
  const ctrl = new BackendReliabilityController();
  ctrl.markUnavailable({
    endpoint: '/api/bot/info',
    category: 'BACKEND_TIMEOUT',
    httpStatus: 504,
    correlationId: 'ui-corr-99',
    message: 'Permintaan timeout',
  });
  const downSnap = ctrl.getSnapshot();

  const authHtml = renderToStaticMarkup(
    React.createElement(AuthGate, {
      authStatus: null,
      ownerSecurity: null,
      checking: false,
      backendOnline: false,
      reliabilitySnap: downSnap,
      localRuntimeStatus: { state: 'RESTARTING', port: 0, localUrl: '' },
      onRefreshStatus: async () => {},
      onAuthenticated: () => {},
      onOwnerUnlocked: () => {},
    })
  );
  assert.match(authHtml, /Memulihkan Koneksi Runtime Node\.js/);
  assert.match(authHtml, /ui-corr-99/);
  assert.match(authHtml, /Coba Lagi/);

  ctrl.markReady({ bootStartedAtMs: Date.now() - 320, readyAtMs: Date.now(), startupDurationMs: 320, latencyMs: 7 });
  const readySnap = ctrl.getSnapshot();
  assert.equal(readySnap.lastError, null, 'Ready transition clears lastError');

  const logsHtml = renderToStaticMarkup(
    React.createElement(LogsBridgeView, {
      info: {
        isMock: false,
        runtimeLabel: 'Node.js',
        runtimeEnvironment: 'NODE_BACKEND',
        sourceRepository: 'itsmecuya/CUYARA-Core',
        connectionState: 'CONNECTED',
        connectedPhone: '628123456',
        connectedName: 'Owner',
        connectedJid: '628123456@s.whatsapp.net',
        sessionExists: true,
        sessionDirectory: 'data',
        lastQrData: null,
        lastPairingCode: null,
        lastUpdatedAtMs: Date.now(),
        lastError: null,
        stats: makeEmptyStats(),
      },
      config: DEFAULT_AUTOREADSTORY_CONFIG,
      logs: [],
      wsConnected: true,
      reliabilitySnap: readySnap,
      onRetryBackend: async () => {},
      mockController: null,
      onClearLogs: () => {},
      onRefreshState: async () => {},
    })
  );
  assert.match(logsHtml, /Diagnostik Koneksi Backend/);
  assert.match(logsHtml, /READY/);
  assert.match(logsHtml, /320 ms/);
  assert.match(logsHtml, /Uji &amp; Pulihkan Koneksi/);
});
