import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import express from 'express';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { DisconnectReason, type WASocket } from '@whiskeysockets/baileys';

import { createBotApiRouter, type ApiServerLifecycleInfo } from './apiController.ts';
import { ConfigManager } from './configManager.ts';
import { StructuredBotLogger } from './logger.ts';
import { OpenPluginHost } from './openPluginHost.ts';
import { WhatsAppBotRuntime } from './whatsappRuntime.ts';
import type { AutoReadStoryConfig } from './types.ts';

import { setBackendBaseUrl } from '../src/core/apiBase.ts';
import {
  BackendReliabilityController,
  CuyaraClassifiedError,
  StaleBotContextError,
  backendReliability,
  classifyApiFailure,
  createLifecycleAbortReason,
  isLifecycleAbortError,
} from '../src/core/backendReliability.ts';
import { DEFAULT_AUTOREADSTORY_CONFIG } from '../src/core/botBridge.ts';
import { DEFAULT_CORE_PREFERENCES } from '../src/core/corePreferences.ts';
import { controlApiClient } from '../src/core/controlApiClient.ts';
import { WebBackendBotBridge } from '../src/core/webBackendBridge.ts';
import { BotDashboardView } from '../src/components/BotDashboardView.tsx';

function makeTempDir(prefix: string): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function createFakeSocket() {
  const ev = new EventEmitter() as EventEmitter & {
    removeAllListeners: (event?: string | symbol) => EventEmitter;
  };
  const origRemoveAll = ev.removeAllListeners.bind(ev);
  ev.removeAllListeners = (event?: string | symbol) => origRemoveAll(event);

  const ws = { isOpen: false };
  const pairingCalls: string[] = [];
  let endCalls = 0;

  const sock = {
    ev,
    ws,
    user: undefined as { id: string; name?: string } | undefined,
    end(_err?: Error) {
      endCalls += 1;
      ws.isOpen = false;
    },
    logout: async () => undefined,
    sendPresenceUpdate: async () => undefined,
    async requestPairingCode(digits: string): Promise<string> {
      pairingCalls.push(digits);
      return 'CUYA9012';
    },
  } as unknown as WASocket;

  return {
    sock,
    ev,
    ws,
    pairingCalls,
    getEndCalls: () => endCalls,
  };
}

function seedRegisteredSession(rootDir: string, phone = '6281234567890'): void {
  const authDir = path.join(rootDir, 'auth_info_baileys');
  fs.mkdirSync(authDir, { recursive: true });
  fs.writeFileSync(
    path.join(authDir, 'creds.json'),
    JSON.stringify({
      registered: true,
      me: { id: `${phone}:1@s.whatsapp.net`, name: 'CUYARA Live Bot' },
    }),
    'utf8'
  );
}

async function startServer(app: express.Express): Promise<{
  server: http.Server;
  baseUrl: string;
}> {
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const addr = server.address();
  assert(addr && typeof addr === 'object');
  return {
    server,
    baseUrl: `http://127.0.0.1:${addr.port}`,
  };
}

test('Scenario 1: Fresh install & first pairing (QR + Pairing Code) succeed without manual Reconnect', async () => {
  const dir = makeTempDir('cuyara-fp-s1-');
  const fake = createFakeSocket();
  let socketCreateCount = 0;

  const rt = new WhatsAppBotRuntime(dir, {
    botId: 'default',
    botLabel: 'First Pairing Bot',
    createSocket: () => {
      socketCreateCount += 1;
      setTimeout(() => {
        fake.ws.isOpen = true;
        fake.ev.emit('connection.update', { qr: 'fresh-install-qr-token-001' });
      }, 20);
      return fake.sock;
    },
  });

  const app = express();
  app.use(express.json());
  const lifecycle: ApiServerLifecycleInfo = {
    ready: true,
    lifecycleState: 'READY',
    bootStartedAtMs: Date.now() - 100,
    readyAtMs: Date.now(),
    startupDurationMs: 100,
  };
  app.use('/api', createBotApiRouter(rt, { getLifecycleStatus: () => lifecycle }));

  const { server, baseUrl } = await startServer(app);
  backendReliability.resetForTests();
  backendReliability.markReady();
  setBackendBaseUrl(baseUrl);
  controlApiClient.setActiveBotContext('default');

  const bridge = new WebBackendBotBridge({ reliability: backendReliability, maxIdempotentRetries: 1 });

  try {
    const qrInit = await bridge.requestQrPairing(false);
    assert.ok(qrInit.connectionState === 'CONNECTING' || qrInit.connectionState === 'QR_REQUIRED');
    await new Promise((r) => setTimeout(r, 45));
    const qrInfo = await bridge.getBotInfo();
    assert.equal(qrInfo.connectionState, 'QR_REQUIRED');
    assert.equal(qrInfo.lastQrData, 'fresh-install-qr-token-001');

    const code = await bridge.requestPairingCode('+62 812-3456-7890');
    assert.equal(code, 'CUYA-9012');
    assert.deepEqual(fake.pairingCalls, ['6281234567890']);

    const snap = backendReliability.getSnapshot();
    assert.equal(snap.reachable, true);
    assert.equal(
      snap.diagnostics.some((d) => d.message.toLowerCase().includes('signal is aborted without reason')),
      false
    );
    assert.ok(socketCreateCount >= 1);
  } finally {
    bridge.dispose();
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await rt.shutdown();
    setBackendBaseUrl('');
    backendReliability.resetForTests();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('Scenario 2: Slow /api/bot/plugins/registry that eventually responds succeeds cleanly without aborting', async () => {
  const dir = makeTempDir('cuyara-fp-s2-');
  const cm = new ConfigManager(dir);
  const logger = new StructuredBotLogger();
  const pluginsDir = path.join(dir, 'plugins-fixture');
  fs.mkdirSync(pluginsDir, { recursive: true });
  const host = new OpenPluginHost(dir, cm, logger, pluginsDir);
  await host.initializeAll();

  const app = express();
  app.get('/api/bot/plugins/registry', async (_req, res) => {
    await new Promise((r) => setTimeout(r, 180));
    res.json(host.getSnapshot());
  });

  const { server, baseUrl } = await startServer(app);
  backendReliability.resetForTests();
  backendReliability.markReady();
  setBackendBaseUrl(baseUrl);
  controlApiClient.setActiveBotContext('default');

  try {
    const snapshot = await controlApiClient.getPluginRegistry({ timeoutMs: 2_000, maxAttempts: 2 });
    assert.ok(Array.isArray(snapshot.plugins));
    assert.ok(snapshot.plugins.length > 0);
    assert.equal(snapshot.initializationStatus, 'READY');
    assert.equal(backendReliability.getSnapshot().reachable, true);
  } finally {
    await host.shutdown();
    await new Promise<void>((resolve) => server.close(() => resolve()));
    setBackendBaseUrl('');
    backendReliability.resetForTests();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('Scenario 3: Registry timeout or temporary disconnect gives explicit timeout error (no "signal is aborted without reason"), retries safely, keeps backend reachable, and dashboard renders honest state', async () => {
  let attemptCount = 0;
  let mode: 'always_timeout' | 'flaky_then_recover' = 'always_timeout';

  const app = express();
  app.get('/api/bot/plugins/registry', async (_req, res) => {
    attemptCount += 1;
    if (mode === 'flaky_then_recover' && attemptCount >= 2) {
      res.json({
        coreVersion: '1.0.0',
        plugins: [],
        history: [],
        initializationStatus: 'READY',
      });
      return;
    }
    if (mode === 'flaky_then_recover' && attemptCount === 1) {
      res.status(503).json({ error: 'Registry temporary busy' });
      return;
    }
    // Never respond before client timeout
    await new Promise((r) => setTimeout(r, 1_500));
    if (!res.headersSent) {
      res.json({ coreVersion: '1.0.0', plugins: [], history: [] });
    }
  });

  const { server, baseUrl } = await startServer(app);
  backendReliability.resetForTests();
  backendReliability.markReady();
  setBackendBaseUrl(baseUrl);
  controlApiClient.setActiveBotContext('default');

  try {
    // 3a. Persistent timeout on /api/bot/plugins/registry
    let caught: unknown = null;
    try {
      await controlApiClient.getPluginRegistry({ timeoutMs: 90, maxAttempts: 2 });
    } catch (err) {
      caught = err;
    }
    assert(caught instanceof CuyaraClassifiedError);
    assert.equal(caught.category, 'BACKEND_TIMEOUT');
    assert.equal(attemptCount, 2, 'bounded retry must execute maxAttempts=2');
    assert.equal(
      caught.message.toLowerCase().includes('signal is aborted without reason'),
      false,
      'must never expose raw "signal is aborted without reason"'
    );
    assert.equal(
      backendReliability.getSnapshot().reachable,
      true,
      'timeout on /api/bot/plugins/registry must NOT mark entire backend offline'
    );
    const timeoutEvents = backendReliability
      .getSnapshot()
      .diagnostics.filter((d) => d.endpoint === '/api/bot/plugins/registry');
    assert.ok(timeoutEvents.length >= 1);
    assert.equal(
      timeoutEvents.some((d) => d.message.toLowerCase().includes('signal is aborted without reason')),
      false
    );

    // Defensive check on classifyApiFailure directly if raw message arrives from browser
    const fallbackClassified = classifyApiFailure({
      endpoint: '/api/bot/plugins/registry',
      timedOut: true,
      message: 'signal is aborted without reason',
    });
    assert.equal(fallbackClassified.category, 'BACKEND_TIMEOUT');
    assert.equal(
      fallbackClassified.userMessage.toLowerCase().includes('signal is aborted without reason'),
      false
    );
    assert.equal(fallbackClassified.affectsBackendReachability, false);

    // Dashboard renders honest error & Retry control, NEVER fake "0/0 on"
    const dashboardErrorHtml = renderToStaticMarkup(
      React.createElement(BotDashboardView, {
        info: {
          isMock: false,
          runtimeLabel: 'Node.js Backend',
          runtimeEnvironment: 'NODE_BACKEND',
          sourceRepository: 'itsmecuya/SC-CUYARA-Core',
          connectionState: 'DISCONNECTED',
          connectedPhone: null,
          connectedName: null,
          connectedJid: null,
          sessionExists: false,
          sessionDirectory: 'data/auth_info_baileys',
          lastQrData: null,
          lastPairingCode: null,
          lastUpdatedAtMs: Date.now(),
          lastError: null,
          stats: {
            storiesRead: 0,
            storiesLiked: 0,
            mediaDownloaded: 0,
            viewOnceCaptured: 0,
            callsRejected: 0,
            groupKicks: 0,
            storiesPosted: 0,
            messagesIn: 0,
            messagesOut: 0,
          },
        },
        config: { ...DEFAULT_AUTOREADSTORY_CONFIG, language: 'id' },
        logs: [],
        busy: false,
        backendReachable: true,
        pluginSnapshot: null,
        pluginRegistryState: {
          status: 'ERROR',
          errorMessage: caught.message,
          lastAttemptAtMs: Date.now(),
          lastLoadedAtMs: null,
          retryCount: 1,
        },
        preferences: {
          ...DEFAULT_CORE_PREFERENCES,
          experienceMode: 'ADVANCED',
          dashboardAutoRefresh: false,
          logAutoScroll: false,
          logRetentionLimit: 250,
          confirmRiskyActions: true,
          technicalDrawerDefaultTab: 'plugins',
        },
        onRetryPluginRegistry: () => undefined,
        onStart: () => undefined,
        onStop: () => undefined,
        onReconnect: () => undefined,
        onNavigate: () => undefined,
      })
    );
    assert.match(dashboardErrorHtml, /Gagal dimuat/i);
    assert.match(dashboardErrorHtml, /Coba lagi/i);
    assert.equal(dashboardErrorHtml.includes('0/0 on'), false);

    // 3b. Temporary 503 disconnect recovers on bounded retry
    attemptCount = 0;
    mode = 'flaky_then_recover';
    const recovered = await controlApiClient.getPluginRegistry({ timeoutMs: 1_000, maxAttempts: 2 });
    assert.equal(recovered.initializationStatus, 'READY');
    assert.equal(attemptCount, 2);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    setBackendBaseUrl('');
    backendReliability.resetForTests();
  }
});

test('Scenario 4: Legitimate lifecycle AbortController cancellations are cleanly isolated and do not break shared waiters or log false timeouts', async () => {
  let serverHits = 0;
  const app = express();
  app.get('/api/bot/plugins/registry', async (_req, res) => {
    serverHits += 1;
    await new Promise((r) => setTimeout(r, 120));
    res.json({ coreVersion: '1.0.0', plugins: [], history: [], initializationStatus: 'READY' });
  });
  app.get('/api/bot/info', async (_req, res) => {
    await new Promise((r) => setTimeout(r, 120));
    res.json({ connectionState: 'DISCONNECTED' });
  });

  const { server, baseUrl } = await startServer(app);
  backendReliability.resetForTests();
  backendReliability.markReady();
  setBackendBaseUrl(baseUrl);
  controlApiClient.setActiveBotContext('default');

  const bridge = new WebBackendBotBridge({ reliability: backendReliability, maxIdempotentRetries: 1 });

  try {
    // 4a. Caller unmounts and aborts its own signal; second deduplicated waiter STILL succeeds!
    const callerAbort = new AbortController();
    const pAborted = controlApiClient.getPluginRegistry({ signal: callerAbort.signal });
    const pHealthy = controlApiClient.getPluginRegistry();

    setTimeout(() => {
      callerAbort.abort(createLifecycleAbortReason('PluginEcosystemView unmounted'));
    }, 25);

    let errA: unknown = null;
    try {
      await pAborted;
    } catch (e) {
      errA = e;
    }
    assert.equal(isLifecycleAbortError(errA), true);
    const healthyRes = await pHealthy;
    assert.equal(healthyRes.coreVersion, '1.0.0');
    assert.equal(serverHits, 1, 'shared callers deduplicate to 1 upstream request');

    const diagCount = backendReliability
      .getSnapshot()
      .diagnostics.filter((d) => d.category === 'BACKEND_TIMEOUT').length;
    assert.equal(diagCount, 0, 'legitimate lifecycle abort must not emit BACKEND_TIMEOUT diagnostic');

    // 4b. Bot context switch aborts stale in-flight bot-scoped GET with StaleBotContextError
    const pStaleInfo = bridge.getBotInfo();
    bridge.setActiveBotId('bot_secondary');
    await assert.rejects(() => pStaleInfo, (err: unknown) => err instanceof StaleBotContextError);
  } finally {
    bridge.dispose();
    await new Promise<void>((resolve) => server.close(() => resolve()));
    setBackendBaseUrl('');
    backendReliability.resetForTests();
  }
});

test('Scenario 5: First pairing & Baileys 515 restartRequired -> CONNECTED complete cleanly even when Plugin Registry fails/times out', async () => {
  const dir = makeTempDir('cuyara-fp-s5-');
  // Create a custom external plugin that exceeds timeout on onLoad to verify OpenPluginHost isolation
  const pluginsDir = path.join(dir, 'plugins-bad');
  fs.mkdirSync(path.join(pluginsDir, 'hanging-plugin'), { recursive: true });
  fs.writeFileSync(
    path.join(pluginsDir, 'hanging-plugin', 'manifest.json'),
    JSON.stringify({
      id: 'hanging-plugin',
      name: 'Hanging Plugin',
      version: '1.0.0',
      entry: 'index.js',
      permissions: ['logs:write'],
    }),
    'utf8'
  );
  fs.writeFileSync(
    path.join(pluginsDir, 'hanging-plugin', 'index.js'),
    `export default function initPlugin(api) {
       api.onLoad(async () => { await new Promise((r) => setTimeout(r, 800)); });
     }`,
    'utf8'
  );

  // Verify OpenPluginHost isolates failure cleanly without crashing caller
  const cm = new ConfigManager(dir);
  const logger = new StructuredBotLogger();
  const isolatedHost = new OpenPluginHost(dir, cm, logger, pluginsDir);
  await isolatedHost.initializeAll();
  const hostSnap = isolatedHost.getSnapshot();
  assert.ok(hostSnap.plugins.length > 0);
  await isolatedHost.shutdown();

  // Now verify full pairing + 515 restart recovery while HTTP /api/bot/plugins/registry returns 500
  const sockets: Array<ReturnType<typeof createFakeSocket>> = [];
  let credsRegisteredOnRestart = false;

  const rt = new WhatsAppBotRuntime(dir, {
    botId: 'default',
    botLabel: 'Resilient Pairing',
    createSocket: () => {
      const f = createFakeSocket();
      sockets.push(f);
      const idx = sockets.length;
      if (idx === 1) {
        setTimeout(() => {
          f.ws.isOpen = true;
          f.ev.emit('connection.update', { qr: 'first-pair-qr-005' });
        }, 15);
      } else {
        setTimeout(() => {
          if (credsRegisteredOnRestart) {
            seedRegisteredSession(dir, '628111222333');
          }
          f.sock.user = { id: '628111222333:1@s.whatsapp.net', name: 'Paired User' };
          f.ws.isOpen = true;
          f.ev.emit('connection.update', { connection: 'open' });
        }, 25);
      }
      return f.sock;
    },
  });

  const lifecycle: ApiServerLifecycleInfo = {
    ready: true,
    lifecycleState: 'READY',
    bootStartedAtMs: Date.now() - 100,
    readyAtMs: Date.now(),
    startupDurationMs: 100,
  };
  const app = express();
  app.use(express.json());
  // Failing plugin registry mounted BEFORE default router to simulate plugin registry outage
  app.get('/api/bot/plugins/registry', (_req, res) => {
    res.status(500).json({ error: 'Simulated plugin registry failure' });
  });
  app.use('/api', createBotApiRouter(rt, { getLifecycleStatus: () => lifecycle }));

  const { server, baseUrl } = await startServer(app);
  backendReliability.resetForTests();
  backendReliability.markReady();
  setBackendBaseUrl(baseUrl);
  controlApiClient.setActiveBotContext('default');
  const bridge = new WebBackendBotBridge({ reliability: backendReliability, maxIdempotentRetries: 1 });

  try {
    // 1. Registry fails
    await assert.rejects(
      () => controlApiClient.getPluginRegistry({ timeoutMs: 500, maxAttempts: 1 }),
      (err: unknown) => err instanceof CuyaraClassifiedError && err.category === 'BACKEND_SERVER_ERROR'
    );

    // 2. First QR pairing proceeds completely unhindered
    const qrInit = await bridge.requestQrPairing(false);
    assert.ok(qrInit.connectionState === 'CONNECTING' || qrInit.connectionState === 'QR_REQUIRED');
    await new Promise((r) => setTimeout(r, 45));
    const qrInfo = await bridge.getBotInfo();
    assert.equal(qrInfo.connectionState, 'QR_REQUIRED');
    assert.equal(qrInfo.lastQrData, 'first-pair-qr-005');

    // 3. Simulate Baileys post-scan 515 restartRequired during first pairing
    credsRegisteredOnRestart = true;
    seedRegisteredSession(dir, '628111222333');
    sockets[0].ev.emit('creds.update', { registered: true });
    sockets[0].ev.emit('connection.update', {
      connection: 'close',
      lastDisconnect: {
        error: Object.assign(new Error('Stream Errored (restart required)'), {
          output: { statusCode: DisconnectReason.restartRequired },
        }),
      },
    });

    const deadline = Date.now() + 3000;
    let liveInfo = await bridge.getBotInfo();
    while (liveInfo.connectionState !== 'CONNECTED' && Date.now() < deadline) {
      await new Promise((r) => setTimeout(r, 60));
      liveInfo = await bridge.getBotInfo();
    }
    assert.equal(liveInfo.connectionState, 'CONNECTED');
    assert.equal(liveInfo.sessionExists, true);
    assert.equal(liveInfo.connectedPhone, '628111222333');
  } finally {
    bridge.dispose();
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await rt.shutdown();
    setBackendBaseUrl('');
    backendReliability.resetForTests();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('Scenario 6: Manual Reconnect after connection failure continues to work normally', async () => {
  const dir = makeTempDir('cuyara-fp-s6-');
  seedRegisteredSession(dir, '628777888999');

  const sockets: Array<ReturnType<typeof createFakeSocket>> = [];
  const rt = new WhatsAppBotRuntime(dir, {
    botId: 'default',
    botLabel: 'Reconnect Bot',
    createSocket: () => {
      const f = createFakeSocket();
      sockets.push(f);
      const attempt = sockets.length;
      setTimeout(() => {
        if (attempt === 1) {
          f.ev.emit('connection.update', {
            connection: 'close',
            lastDisconnect: {
              error: Object.assign(new Error('Connection Closed'), {
                output: { statusCode: 428 },
              }),
            },
          });
        } else {
          f.sock.user = { id: '628777888999:1@s.whatsapp.net', name: 'Reconnected Bot' };
          f.ws.isOpen = true;
          f.ev.emit('connection.update', { connection: 'open' });
        }
      }, 20);
      return f.sock;
    },
  });

  const app = express();
  app.use(express.json());
  const lifecycle: ApiServerLifecycleInfo = {
    ready: true,
    lifecycleState: 'READY',
    bootStartedAtMs: Date.now() - 100,
    readyAtMs: Date.now(),
    startupDurationMs: 100,
  };
  app.use('/api', createBotApiRouter(rt, { getLifecycleStatus: () => lifecycle }));
  const { server, baseUrl } = await startServer(app);

  backendReliability.resetForTests();
  backendReliability.markReady();
  setBackendBaseUrl(baseUrl);
  const bridge = new WebBackendBotBridge({ reliability: backendReliability, maxIdempotentRetries: 1 });

  try {
    await bridge.startBot();
    await new Promise((r) => setTimeout(r, 80));

    await bridge.reconnectBot();
    await new Promise((r) => setTimeout(r, 120));

    const info = await bridge.getBotInfo();
    assert.equal(info.connectionState, 'CONNECTED');
    assert.equal(info.sessionExists, true);
    assert.ok(sockets.length >= 2);
  } finally {
    bridge.dispose();
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await rt.shutdown();
    setBackendBaseUrl('');
    backendReliability.resetForTests();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('Scenario 7: App restart with saved session auto-recovers and preserves user plugin configuration overrides', async () => {
  const dir = makeTempDir('cuyara-fp-s7-');
  seedRegisteredSession(dir, '628555444333');

  // Seed user plugin overrides (must NOT be wiped on restart/re-init)
  const customRegistryState = {
    overrides: {
      'auto-read-status': {
        enabled: false,
        config: { customReactionNote: 'preserve-user-config-777', throttleMs: 2500 },
      },
    },
    history: [],
  };
  fs.writeFileSync(
    path.join(dir, 'plugins-registry.json'),
    JSON.stringify(customRegistryState, null, 2),
    'utf8'
  );

  // First run: save lifecycle state
  const rt1 = new WhatsAppBotRuntime(dir, {
    botId: 'default',
    botLabel: 'Restart Session',
    createSocket: () => {
      const f = createFakeSocket();
      setTimeout(() => {
        f.sock.user = { id: '628555444333:1@s.whatsapp.net', name: 'Saved User' };
        f.ws.isOpen = true;
        f.ev.emit('connection.update', { connection: 'open' });
      }, 20);
      return f.sock;
    },
  });
  await rt1.reloadPluginRegistry();
  await rt1.startBot();
  await new Promise((r) => setTimeout(r, 80));
  assert.equal(rt1.getInfo().connectionState, 'CONNECTED');
  await rt1.shutdown();

  // Second run (simulated app restart): must keep saved session + preserve plugin config
  let socketRestartOpened = false;
  const rt2 = new WhatsAppBotRuntime(dir, {
    botId: 'default',
    botLabel: 'Restart Session',
    createSocket: () => {
      socketRestartOpened = true;
      const f = createFakeSocket();
      setTimeout(() => {
        f.sock.user = { id: '628555444333:1@s.whatsapp.net', name: 'Saved User' };
        f.ws.isOpen = true;
        f.ev.emit('connection.update', { connection: 'open' });
      }, 20);
      return f.sock;
    },
  });

  try {
    await rt2.reloadPluginRegistry();
    const regAfterRestart = rt2.getPluginRegistry();
    const autoReadPlugin = regAfterRestart.plugins.find((p) => p.id === 'auto-read-status');
    assert(autoReadPlugin);
    assert.equal(autoReadPlugin.config.customReactionNote, 'preserve-user-config-777');
    assert.equal(autoReadPlugin.config.throttleMs, 2500);

    await rt2.autoStartIfPersisted('APP_RESTART');
    await new Promise((r) => setTimeout(r, 100));
    assert.equal(socketRestartOpened, true);
    assert.equal(rt2.getInfo().connectionState, 'CONNECTED');
    assert.equal(rt2.getInfo().sessionExists, true);
  } finally {
    await rt2.shutdown();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('Scenario 8: Network recovery restores connectivity and concurrent burst calls produce zero duplicate HTTP requests', async () => {
  const dir = makeTempDir('cuyara-fp-s8-');
  seedRegisteredSession(dir, '628666777888');

  let registryGetHits = 0;
  let botInfoGetHits = 0;
  let healthProbeCount = 0;

  const cm = new ConfigManager(dir);
  const logger = new StructuredBotLogger();
  const host = new OpenPluginHost(dir, cm, logger);
  await host.initializeAll();

  const rt = new WhatsAppBotRuntime(dir, {
    botId: 'default',
    botLabel: 'Network Recovery',
    createSocket: () => {
      const f = createFakeSocket();
      setTimeout(() => {
        f.sock.user = { id: '628666777888:1@s.whatsapp.net', name: 'Recovered User' };
        f.ws.isOpen = true;
        f.ev.emit('connection.update', { connection: 'open' });
      }, 20);
      return f.sock;
    },
  });

  const app = express();
  app.use(express.json());
  app.get('/api/health', (_req, res) => {
    healthProbeCount += 1;
    res.json({ ok: true, ready: true, lifecycleState: 'READY' });
  });
  app.get('/api/bot/plugins/registry', async (_req, res) => {
    registryGetHits += 1;
    await new Promise((r) => setTimeout(r, 60));
    res.json(host.getSnapshot());
  });
  app.get('/api/bot/info', async (_req, res) => {
    botInfoGetHits += 1;
    await new Promise((r) => setTimeout(r, 60));
    res.json(rt.getInfo());
  });

  const { server, baseUrl } = await startServer(app);
  const rel = new BackendReliabilityController();
  rel.configure({
    healthProbe: async () => {
      healthProbeCount += 1;
      return { ok: true, ready: true, lifecycleState: 'READY' };
    },
  });
  rel.markReady();

  setBackendBaseUrl(baseUrl);
  controlApiClient.setActiveBotContext('default');
  backendReliability.resetForTests();
  backendReliability.markReady();

  const bridge = new WebBackendBotBridge({ reliability: rel, maxIdempotentRetries: 1 });

  try {
    // 8a. Concurrent burst deduplication
    const [r1, r2, r3, r4, r5] = await Promise.all([
      controlApiClient.getPluginRegistry(),
      controlApiClient.getPluginRegistry(),
      controlApiClient.getPluginRegistry(),
      controlApiClient.getPluginRegistry(),
      controlApiClient.getPluginRegistry(),
    ]);
    assert.equal(registryGetHits, 1, '5 concurrent getPluginRegistry() calls must deduplicate to 1 HTTP GET');
    assert.equal(r1.coreVersion, r5.coreVersion);
    assert.equal(r2.plugins.length, r3.plugins.length);
    assert.ok(r4.plugins.length > 0);

    const infos = await Promise.all([
      bridge.getBotInfo(),
      bridge.getBotInfo(),
      bridge.getBotInfo(),
      bridge.getBotInfo(),
      bridge.getBotInfo(),
    ]);
    assert.equal(botInfoGetHits, 1, '5 concurrent bridge.getBotInfo() calls must deduplicate to 1 HTTP GET');
    assert.equal(infos.length, 5);

    // 8b. Offline -> Online network recovery on both BackendReliabilityController & WhatsAppBotRuntime
    rel.markUnavailable({
      endpoint: '/api/bot/info',
      category: 'BACKEND_UNREACHABLE',
      message: 'Simulated temporary network drop',
    });
    assert.equal(rel.getSnapshot().reachable, false);

    const probe = await rel.waitForReady({ forceProbe: true, timeoutMs: 2_000 });
    assert.equal(probe.ok, true);
    assert.equal(rel.getSnapshot().reachable, true);
    assert.ok(healthProbeCount >= 1);

    await rt.startBot();
    await new Promise((r) => setTimeout(r, 80));
    assert.equal(rt.getInfo().connectionState, 'CONNECTED');

    await rt.notifyNetworkState({ online: false, reason: 'Wi-Fi disconnected' });
    assert.equal(rt.getInfo().connectionState, 'NETWORK_OFFLINE');

    await rt.notifyNetworkState({ online: true, reason: 'Wi-Fi restored' });
    await new Promise((r) => setTimeout(r, 120));
    assert.equal(rt.getInfo().connectionState, 'CONNECTED');
  } finally {
    bridge.dispose();
    await host.shutdown();
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await rt.shutdown();
    setBackendBaseUrl('');
    backendReliability.resetForTests();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
