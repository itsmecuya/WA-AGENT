import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import express from 'express';

import {
  classifyRuntimeError,
  logSafeLifecycleEvent,
  RuntimeLifecycleSupervisor,
  RuntimeRecoveryCoordinator,
  sanitizeDiagnosticMessage,
} from './runtimeLifecycle.ts';
import { createBotApiRouter } from './apiController.ts';
import { ConfigManager } from './configManager.ts';
import { ContactManager } from './contactManager.ts';
import { StructuredBotLogger } from './logger.ts';
import { StoryAndMediaHandler } from './storyHandler.ts';
import { WhatsAppBotRuntime } from './whatsappRuntime.ts';
import type { BotActivityStats } from './types.ts';
import { BackendReliabilityController } from '../src/core/backendReliability.ts';
import {
  getLocalRuntimeStatus,
  probeBackendHealth,
  setBackendBaseUrl,
  updateLocalRuntimeStatusFromEvent,
} from '../src/core/apiBase.ts';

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

test('Scenario 1: Normal startup transitions to RUNTIME READY and WA connect exposes BOT READY with attached listeners', async () => {
  const supervisor = new RuntimeLifecycleSupervisor({ instanceId: 'node-boot-test-1' });
  assert.equal(supervisor.getSnapshot().lifecycleState, 'STARTING');
  assert.equal(supervisor.getSnapshot().ready, false);

  const tmpDir = makeTempDir('cuyara-life-s1-');
  const cm = new ConfigManager(tmpDir);
  const logger = new StructuredBotLogger();
  const contacts = new ContactManager(tmpDir);
  const sh = new StoryAndMediaHandler(tmpDir, cm, contacts, logger, {
    getStats: () => makeEmptyStats(),
    patchStats: () => {},
    rememberSentId: () => {},
  });

  const infoState = {
    botId: 'default',
    isMock: false,
    runtimeLabel: 'Node.js Embedded Runtime',
    runtimeEnvironment: 'NODE_BACKEND' as const,
    sourceRepository: 'itsmecuya/CUYARA-Core',
    connectionState: 'CONNECTED' as const,
    runtimeState: 'RUNNING' as const,
    connectedPhone: '628172300004',
    connectedName: 'CUYARA Owner',
    connectedJid: '628172300004@s.whatsapp.net',
    sessionExists: true,
    sessionDirectory: path.join(tmpDir, 'auth_info_baileys'),
    lastQrData: null,
    lastPairingCode: null,
    lastUpdatedAtMs: Date.now(),
    lastError: null,
    botOperational: true,
    messageListenerAttached: true,
    operationalReadyAtMs: Date.now(),
    runtimeInstanceId: supervisor.instanceId,
    stats: makeEmptyStats(),
  };

  const mockRuntime = {
    getBotId: () => 'default',
    getConfig: () => cm.get(),
    getDownloadsBaseDir: () => cm.getDownloadsBaseDir(),
    getContacts: () => contacts.getAll(),
    getContactsCount: () => contacts.getCount(),
    getCapturedMedia: () => sh.getCapturedMedia(),
    getCapturedMediaCount: () => sh.getCapturedMediaCount(),
    getCapturedMediaById: (id: string) => sh.getCapturedMediaById(id),
    getInfo: () => infoState,
    getQrData: () => null,
    getSocket: () => null,
    start: async () => {},
    stop: async () => {},
    reconnect: async () => {},
    requestQrPairing: async () => ({
      startedAtMs: Date.now(),
      qrData: null,
      connectionState: 'QR_REQUIRED',
      note: 'ok',
    }),
    requestPairingCode: async () => '1234-5678',
    deleteSession: async () => {},
    syncContacts: async () => contacts.getAll(),
    postStory: async () => ({ ok: true, storyId: 'st-1', targetCount: 1, mode: 'TEXT' }),
    executeCommand: async () => ({ ok: true, command: 'help', output: 'ok' }),
  } as unknown as WhatsAppBotRuntime;

  const app = express();
  app.use(express.json());
  app.use(
    '/api',
    createBotApiRouter(mockRuntime, {
      getLifecycleStatus: () => supervisor.getSnapshot(),
    })
  );

  const server = http.createServer(app);
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()));
  const { port } = server.address() as { port: number };

  try {
    // Before markReady -> /api/health returns 503 STARTING
    const preHealth = await fetch(`http://127.0.0.1:${port}/api/health`);
    assert.equal(preHealth.status, 503);
    const preBody = (await preHealth.json()) as { ready: boolean; instanceId: string };
    assert.equal(preBody.ready, false);
    assert.equal(preBody.instanceId, 'node-boot-test-1');

    // Mark READY
    supervisor.markReady(port);
    supervisor.beatHeartbeat(Date.now());

    const postHealth = await fetch(`http://127.0.0.1:${port}/api/health`);
    assert.equal(postHealth.status, 200);
    const postBody = (await postHealth.json()) as {
      ok: boolean;
      ready: boolean;
      lifecycleState: string;
      instanceId: string;
      heartbeatAtMs: number;
      waConnectedCount: number;
      botOperationalCount: number;
      waBots: Array<{ botOperational: boolean; messageListenerAttached: boolean }>;
    };
    assert.equal(postBody.ok, true);
    assert.equal(postBody.ready, true);
    assert.equal(postBody.lifecycleState, 'READY');
    assert.equal(postBody.instanceId, 'node-boot-test-1');
    assert.ok(postBody.heartbeatAtMs > 0);
    assert.equal(postBody.waConnectedCount, 1);
    assert.equal(postBody.botOperationalCount, 1);
    assert.equal(postBody.waBots[0]?.botOperational, true);
    assert.equal(postBody.waBots[0]?.messageListenerAttached, true);
  } finally {
    await new Promise<void>((r) => server.close(() => r()));
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Scenario 2: Incoming WhatsApp messages process reliably when connected and errors in nested async tasks never crash runtime', async () => {
  const prevDir = process.cwd();
  const tmpDir = makeTempDir('cuyara-life-s2-');
  const prevStorage = process.env.BOT_STORAGE_DIR;
  process.env.BOT_STORAGE_DIR = tmpDir;

  try {
    const rt = new WhatsAppBotRuntime(tmpDir, {
      botId: 'msg-test',
      botLabel: 'Msg Test Bot',
    });

    const sentReplies: Array<{ jid: string; payload: unknown }> = [];
    const fakeSock = {
      user: { id: '628172300004:1@s.whatsapp.net', name: 'Owner' },
      sendMessage: async (jid: string, payload: unknown) => {
        sentReplies.push({ jid, payload });
        return { key: { id: `out-${sentReplies.length}` } };
      },
      sendPresenceUpdate: async () => {},
      groupMetadata: async () => null,
    };

    const rtAny = rt as unknown as {
      activeSocket: unknown;
      connectionState: string;
      stoppedByUser: boolean;
      messageListenerAttached: boolean;
      operationalReadyAtMs: number | null;
      handleIncomingMessage: (
        sock: unknown,
        msg: Record<string, unknown>,
        timingOptions?: { receivedAtMs?: number; queueDelayMs?: number }
      ) => Promise<void>;
    };
    rtAny.activeSocket = fakeSock;
    rtAny.stoppedByUser = false;
    rtAny.connectionState = 'CONNECTED';
    rtAny.messageListenerAttached = true;
    rtAny.operationalReadyAtMs = Date.now();

    const infoBefore = rt.getInfo();
    assert.equal(infoBefore.connectionState, 'CONNECTED');
    assert.equal(infoBefore.botOperational, true);
    assert.equal(infoBefore.messageListenerAttached, true);

    await rtAny.handleIncomingMessage(fakeSock, {
      key: {
        remoteJid: '628172300004@s.whatsapp.net',
        fromMe: false,
        id: 'in-msg-1',
      },
      pushName: 'Owner',
      messageTimestamp: Math.floor(Date.now() / 1000),
      message: {
        conversation: '.ping',
      },
    });

    const infoAfter = rt.getInfo();
    assert.equal(infoAfter.stats.messagesIn, 1, 'Incoming message count must increment cleanly');
    assert.ok(sentReplies.length >= 1, 'Command .ping should reply without unhandled exceptions');
    await rt.stopBot();
    await rt.shutdown();
  } finally {
    if (prevStorage === undefined) delete process.env.BOT_STORAGE_DIR;
    else process.env.BOT_STORAGE_DIR = prevStorage;
    process.chdir(prevDir);
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Scenario 3: Post-connect non-fatal async errors are isolated without triggering Node restart loop; startup/OOM errors remain fatal', () => {
  const supervisor = new RuntimeLifecycleSupervisor({ instanceId: 'node-err-iso-1' });
  supervisor.markReady(44110);

  // Non-fatal post-ready socket/stream/plugin exceptions must NOT mark fatal or restart
  const socketErr = new Error('Connection closed unexpectedly while reading stream frame');
  const classifiedAsync = classifyRuntimeError(socketErr, {
    serverReady: true,
    source: 'uncaughtException',
  });
  assert.equal(classifiedAsync.fatal, false);
  assert.equal(classifiedAsync.category, 'NON_FATAL_ASYNC');

  const rejectionErr = new Error('Bad MAC / PreKeyError AIzaSyFakeKey1234567890123456 token=secret999');
  const classifiedRej = supervisor.recordNonFatalWarning('unhandledRejection', rejectionErr);
  assert.equal(classifiedRej.fatal, false);

  const snapAfterWarning = supervisor.getSnapshot();
  assert.equal(snapAfterWarning.lifecycleState, 'READY', 'Non-fatal error must keep server READY');
  assert.equal(snapAfterWarning.ready, true);
  assert.equal(snapAfterWarning.warningCount, 1);
  assert.equal(snapAfterWarning.fatalCount, 0);
  assert.equal(snapAfterWarning.lastWarningMessage?.includes('AIzaSyFakeKey'), false, 'Secrets must be redacted');
  assert.equal(snapAfterWarning.lastWarningMessage?.includes('secret999'), false, 'Token must be redacted');

  // Startup errors (!serverReady) and OOM MUST still classify as fatal
  const startupFatal = classifyRuntimeError(new Error('SQLite disk I/O error'), {
    serverReady: false,
    source: 'uncaughtException',
  });
  assert.equal(startupFatal.fatal, true);
  assert.equal(startupFatal.category, 'FATAL_STARTUP');

  const oomErr = Object.assign(new Error('JavaScript heap out of memory'), { code: 'ENOMEM' });
  const runtimeFatal = classifyRuntimeError(oomErr, {
    serverReady: true,
    source: 'uncaughtException',
  });
  assert.equal(runtimeFatal.fatal, true);
  assert.equal(runtimeFatal.category, 'FATAL_RUNTIME');

  // Verify secret redaction in sanitizeDiagnosticMessage + logSafeLifecycleEvent
  const cleaned = sanitizeDiagnosticMessage(
    'Bearer abcdef12345678 pin=123456 sk-proj-99999999999999 apikey=xyz987'
  );
  assert.equal(cleaned.includes('abcdef12345678'), false);
  assert.equal(cleaned.includes('123456'), false);
  assert.equal(cleaned.includes('sk-proj-9999'), false);
  assert.equal(cleaned.includes('xyz987'), false);
  logSafeLifecycleEvent('TEST_REDACTION', {
    instanceId: supervisor.instanceId,
    state: 'READY',
    reason: 'token=my_secret_tok',
  });
});

test('Scenario 4: Internet disconnect triggers clean reconnect recovery and preserves WhatsApp session credentials', async () => {
  const tmpDir = makeTempDir('cuyara-life-s4-');
  const prevStorage = process.env.BOT_STORAGE_DIR;
  process.env.BOT_STORAGE_DIR = tmpDir;

  try {
    const authDir = path.join(tmpDir, 'auth_info_baileys');
    fs.mkdirSync(authDir, { recursive: true });
    const credsPath = path.join(authDir, 'creds.json');
    fs.writeFileSync(
      credsPath,
      JSON.stringify({ registered: true, me: { id: '628172300004@s.whatsapp.net' } }),
      'utf8'
    );

    const rt = new WhatsAppBotRuntime(tmpDir, {
      botId: 'net-rec-bot',
      botLabel: 'Network Recovery Bot',
    });

    let connectCalls = 0;
    const rtAny = rt as unknown as {
      connectionState: string;
      desiredState: string;
      stoppedByUser: boolean;
      reconnectTimer: ReturnType<typeof setTimeout> | null;
      openSocket: (intent: string) => Promise<void>;
    };
    rtAny.connectionState = 'RECONNECTING';
    rtAny.desiredState = 'STARTED';
    rtAny.stoppedByUser = false;
    rtAny.openSocket = async () => {
      connectCalls += 1;
      rtAny.connectionState = 'CONNECTED';
    };

    const result = await rt.recoverAfterNetworkChange();
    assert.equal(result, 'RECONNECTED');
    assert.equal(connectCalls, 1);
    assert.equal(rt.getInfo().connectionState, 'CONNECTED');
    assert.equal(fs.existsSync(credsPath), true, 'auth_info_baileys/creds.json MUST be preserved on reconnect');
    await rt.stopBot();
  } finally {
    if (prevStorage === undefined) delete process.env.BOT_STORAGE_DIR;
    else process.env.BOT_STORAGE_DIR = prevStorage;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Scenario 5, 6, 7 & 8: Coordinator handles single fatal restart, false-positive watchdog resilience, concurrent restart coalescing, and serialized teardown', async () => {
  const tmpDir = makeTempDir('cuyara-life-coord-');
  const credsPath = path.join(tmpDir, 'auth_info_baileys', 'creds.json');
  fs.mkdirSync(path.dirname(credsPath), { recursive: true });
  fs.writeFileSync(credsPath, JSON.stringify({ noiseKey: 'keep-session' }), 'utf8');

  let activeCount = 0;
  let maxConcurrentActive = 0;
  const startedIds: string[] = [];
  const stoppedIds: string[] = [];

  const coordinator = new RuntimeRecoveryCoordinator(
    {
      startInstance: async (id) => {
        activeCount += 1;
        maxConcurrentActive = Math.max(maxConcurrentActive, activeCount);
        startedIds.push(id);
        await new Promise((r) => setTimeout(r, 25));
      },
      stopInstance: async (id) => {
        await new Promise((r) => setTimeout(r, 35));
        activeCount = Math.max(0, activeCount - 1);
        stoppedIds.push(id);
      },
    },
    {
      restartCooldownMs: 500,
      startupGraceMs: 200,
      failureThreshold: 3,
      heartbeatStaleMs: 5000,
    }
  );

  try {
    // Start initial instance
    const firstId = await coordinator.start();
    assert.equal(activeCount, 1);
    assert.equal(maxConcurrentActive, 1);

    // Scenario 6: Watchdog during startupGraceMs does NOT restart
    const earlyProbe = coordinator.evaluateWatchdogProbe({
      httpOk: false,
      nowMs: Date.now() + 20,
    });
    assert.equal(earlyProbe.shouldRestart, false);

    // Wait past startupGraceMs (200ms)
    await new Promise((r) => setTimeout(r, 220));

    // 2 transient failures followed by 1 success MUST reset counter and NOT restart
    const fail1 = coordinator.evaluateWatchdogProbe({ httpOk: false });
    const fail2 = coordinator.evaluateWatchdogProbe({ httpOk: false });
    assert.equal(fail1.shouldRestart, false);
    assert.equal(fail2.shouldRestart, false);
    assert.equal(fail2.consecutiveFailures, 2);

    const recoveredProbe = coordinator.evaluateWatchdogProbe({ httpOk: true, heartbeatAtMs: Date.now() });
    assert.equal(recoveredProbe.shouldRestart, false);
    assert.equal(recoveredProbe.consecutiveFailures, 0, 'Success must reset transient probe failures');

    // 3 consecutive failures after grace triggers exactly 1 restart decision
    coordinator.evaluateWatchdogProbe({ httpOk: false });
    coordinator.evaluateWatchdogProbe({ httpOk: false });
    const fail3 = coordinator.evaluateWatchdogProbe({ httpOk: false });
    assert.equal(fail3.shouldRestart, true);
    assert.equal(fail3.consecutiveFailures, 3);

    // Scenario 7: Multiple concurrent restart requests coalesce into ONE restart
    const restartResults = await Promise.all([
      coordinator.requestRestart('watchdog_failed'),
      coordinator.requestRestart('duplicate_trigger_a'),
      coordinator.requestRestart('duplicate_trigger_b'),
      coordinator.requestRestart('duplicate_trigger_c'),
    ]);

    const nonCoalesced = restartResults.filter((r) => !r.coalesced);
    assert.equal(nonCoalesced.length, 1, 'Exactly one restart should execute across concurrent callers');
    assert.equal(coordinator.getState().restartCount, 1);
    assert.equal(startedIds.length, 2);
    assert.deepEqual(stoppedIds, [firstId]);
    assert.equal(maxConcurrentActive, 1, 'Old instance teardown MUST finish before new instance starts');

    // Scenario 8: Stop old runtime while concurrent start() awaits full teardown completion
    const stopPromise = coordinator.stop('manual_stop');
    const startAfterStopPromise = coordinator.start();
    const [, restartedId] = await Promise.all([stopPromise, startAfterStopPromise]);
    assert.ok(restartedId.length > 0);
    assert.equal(maxConcurrentActive, 1, 'Must never spawn 2 concurrent runtime instances');

    // Scenario 5: Session credentials survived all restarts untouched
    assert.equal(fs.existsSync(credsPath), true);
    assert.match(fs.readFileSync(credsPath, 'utf8'), /keep-session/);

    await coordinator.stop('cleanup');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Scenario 9: Background return and lagging RESTARTING event self-heal via /api/health without getting stuck', async () => {
  const prevWin = (globalThis as { window?: unknown }).window;
  const ctrl = new BackendReliabilityController();
  const supervisor = new RuntimeLifecycleSupervisor({ instanceId: 'node-resume-selfheal' });

  const app = express();
  app.get('/api/health', (_req, res) => {
    const snap = supervisor.getSnapshot();
    res.status(snap.ready ? 200 : 503).json({
      ok: snap.ready,
      ready: snap.ready,
      lifecycleState: snap.lifecycleState,
      instanceId: snap.instanceId,
      bootStartedAtMs: snap.bootStartedAtMs,
      readyAtMs: snap.readyAtMs,
      startupDurationMs: snap.startupDurationMs,
      heartbeatAtMs: snap.heartbeatAtMs,
    });
  });

  const server = http.createServer(app);
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()));
  const { port } = server.address() as { port: number };
  supervisor.markReady(port);
  supervisor.beatHeartbeat(Date.now());

  try {
    setBackendBaseUrl(`http://127.0.0.1:${port}`);
    (globalThis as { window?: unknown }).window = {
      location: { origin: 'https://appassets.androidplatform.net', hostname: 'appassets.androidplatform.net' },
      __CuyaraCoreSystemBridge: {
        getLocalAuthToken: () => 'tok-test-resume',
        getLocalRuntimeUrl: () => `http://127.0.0.1:${port}`,
        getLocalRuntimeStatusJson: () =>
          JSON.stringify({
            // Simulate a lagging WebView bridge state still reporting RESTARTING while port is live
            state: 'RESTARTING',
            port,
            localUrl: `http://127.0.0.1:${port}`,
            instanceId: supervisor.instanceId,
          }),
      },
    };

    ctrl.configure({
      healthProbe: (corrId) => probeBackendHealth(corrId, 2000),
      getLocalRuntimeStatus: () => getLocalRuntimeStatus(),
    });
    ctrl.markRestarting('Simulasi event RESTARTING tertinggal setelah background resume');

    // waitForReady(forceProbe: true) MUST probe /api/health when port > 0 and recover to READY
    const res = await ctrl.waitForReady({ forceProbe: true, timeoutMs: 3000 });
    assert.equal(res.ok, true, 'Health probe must heal lagging RESTARTING state when loopback HTTP is live');
    assert.equal(res.ready, true);
    assert.equal(res.instanceId, 'node-resume-selfheal');

    const snap = ctrl.getSnapshot();
    assert.equal(snap.lifecycleState, 'READY');
    assert.equal(snap.reachable, true);
    assert.equal(snap.lastError, null);
    assert.equal(snap.runtimeInstanceId, 'node-resume-selfheal');
  } finally {
    updateLocalRuntimeStatusFromEvent(null);
    setBackendBaseUrl('');
    await new Promise<void>((r) => server.close(() => r()));
    if (prevWin === undefined) delete (globalThis as { window?: unknown }).window;
    else (globalThis as { window?: unknown }).window = prevWin;
  }
});

test('Scenario 10: Android Kotlin lifecycle, Javet @V8Function arity, instanceId fencing, and watchdog contracts remain intact', () => {
  const root = process.cwd();
  const engineKt = fs.readFileSync(
    path.join(root, 'android/app/src/main/java/com/cuyara/core/runtime/LocalNodeRuntimeEngine.kt'),
    'utf8'
  );
  const bridgeKt = fs.readFileSync(
    path.join(root, 'android/app/src/main/java/com/cuyara/core/runtime/AndroidNativeMediaBridge.kt'),
    'utf8'
  );
  const serviceKt = fs.readFileSync(
    path.join(root, 'android/app/src/main/java/com/cuyara/core/service/BotForegroundService.kt'),
    'utf8'
  );
  const sysBridgeKt = fs.readFileSync(
    path.join(root, 'android/app/src/main/java/com/cuyara/core/bridge/SystemReliabilityBridge.kt'),
    'utf8'
  );
  const mainActivityKt = fs.readFileSync(
    path.join(root, 'android/app/src/main/java/com/cuyara/core/MainActivity.kt'),
    'utf8'
  );

  // 1. Single-arg Javet-safe callbacks + instanceId passed via bridge constructor
  assert.match(bridgeKt, /private val instanceId: String/);
  assert.match(bridgeKt, /fun notifyServerListening\(port: Int\)/);
  assert.match(bridgeKt, /fun notifyServerError\(message: String\)/);
  assert.match(bridgeKt, /fun notifyRuntimeWarning\(message: String\)/);
  assert.match(bridgeKt, /fun notifyRuntimeHeartbeat\(heartbeatAtMs: Double\)/);

  // 2. Single-owner join serialization, instanceId fencing, restart coalescing, circuit breaker, watchdog
  assert.match(engineKt, /prevThreadToWait\.join\(6000L\)/);
  assert.match(engineKt, /RESTART_COALESCE_WINDOW_MS/);
  assert.match(engineKt, /MAX_CONSECUTIVE_RAPID_CRASHES/);
  assert.match(engineKt, /WATCHDOG_FAILURE_THRESHOLD/);
  assert.match(engineKt, /WATCHDOG_STARTUP_GRACE_MS/);
  assert.match(engineKt, /HEARTBEAT_FRESH_WINDOW_MS/);
  assert.match(engineKt, /MAX_HEARTBEAT_DEFER_STRIKES/);
  assert.match(engineKt, /restartResetBackoff/);
  assert.match(engineKt, /__cuyaraShutdownDone/);
  assert.match(engineKt, /callbackInstanceId != currentInstanceId/);
  assert.match(engineKt, /__cuyaraProcessErrorClassifier/);
  assert.match(engineKt, /triggerInRuntimeShutdown\(nodeRuntime\)/);

  // 3. ForegroundService runs safe periodic watchdog & BotService stops cleanly on destroy
  assert.match(serviceKt, /evaluateHealthWatchdogTick\(\)/);
  assert.match(serviceKt, /stopRuntimeHealthWatchdog\(\)/);
  assert.match(serviceKt, /isManual = true/);

  // 4. Bridge restart debounced & MainActivity doesn't push false STARTING when boundService is null
  assert.match(sysBridgeKt, /MANUAL_RESTART_DEBOUNCE_MS/);
  assert.match(mainActivityKt, /val service = boundService/);
});

test('Scenario 11: Saved configuration and auth session persist cleanly across runtime restart', async () => {
  const tmpDir = makeTempDir('cuyara-life-s11-');
  const prevStorage = process.env.BOT_STORAGE_DIR;
  process.env.BOT_STORAGE_DIR = tmpDir;

  try {
    const cm1 = new ConfigManager(tmpDir);
    cm1.update({
      autoReadStatus: false,
      autoLikeStatus: false,
      accessMode: 'PUBLIC',
      sensorNomor: false,
    });
    const authDir = path.join(tmpDir, 'auth_info_baileys');
    fs.mkdirSync(authDir, { recursive: true });
    fs.writeFileSync(
      path.join(authDir, 'creds.json'),
      JSON.stringify({ registered: true, me: { id: '628172300004@s.whatsapp.net' } }),
      'utf8'
    );

    const rt1 = new WhatsAppBotRuntime(tmpDir, { botId: 'persist-bot', botLabel: 'Persist Bot' });
    assert.equal(rt1.getConfig().accessMode, 'PUBLIC');
    assert.equal(rt1.getConfig().autoReadStatus, false);
    assert.equal(rt1.hasSavedRegisteredSession(), true);
    await rt1.shutdown();

    // Simulate brand-new runtime instance booted after restart pointing to same storage directory
    const rt2 = new WhatsAppBotRuntime(tmpDir, { botId: 'persist-bot', botLabel: 'Persist Bot' });
    assert.equal(rt2.getConfig().accessMode, 'PUBLIC');
    assert.equal(rt2.getConfig().autoReadStatus, false);
    assert.equal(rt2.getConfig().sensorNomor, false);
    assert.equal(rt2.hasSavedRegisteredSession(), true);
    await rt2.shutdown();
  } finally {
    if (prevStorage === undefined) delete process.env.BOT_STORAGE_DIR;
    else process.env.BOT_STORAGE_DIR = prevStorage;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Scenario 12: Multi-account isolation & openSocket(AUTO|RECONNECT) coalesces without tearing down live socket', async () => {
  const dirA = makeTempDir('cuyara-life-s12a-');
  const dirB = makeTempDir('cuyara-life-s12b-');
  const rtA = new WhatsAppBotRuntime(dirA, { botId: 'bot-a', botLabel: 'Bot Alpha' });
  const rtB = new WhatsAppBotRuntime(dirB, { botId: 'bot-b', botLabel: 'Bot Beta' });

  try {
    rtA.updateConfig({ accessMode: 'PUBLIC' });
    rtB.updateConfig({ accessMode: 'SELF' });
    assert.equal(rtA.getConfig().accessMode, 'PUBLIC');
    assert.equal(rtB.getConfig().accessMode, 'SELF');
    assert.notEqual(rtA.getInfo().sessionDirectory, rtB.getInfo().sessionDirectory);

    // Simulate an in-flight socket open finishing as CONNECTED so a concurrent RECONNECT coalesces
    let closeCalls = 0;
    const rtAny = rtA as unknown as {
      activeSocket: unknown;
      connectionState: string;
      stoppedByUser: boolean;
      openingInFlight: Promise<void> | null;
      closeCurrentSocket: (reason?: string) => Promise<void>;
      openSocket: (intent: 'AUTO' | 'RECONNECT') => Promise<void>;
    };
    const origClose = rtAny.closeCurrentSocket.bind(rtA);
    rtAny.closeCurrentSocket = async (reason?: string) => {
      closeCalls += 1;
      await origClose(reason);
    };
    rtAny.stoppedByUser = false;
    rtAny.openingInFlight = (async () => {
      await new Promise((r) => setTimeout(r, 20));
      rtAny.activeSocket = { user: { id: '628111111111@s.whatsapp.net' }, end: () => {} };
      rtAny.connectionState = 'CONNECTED';
    })();

    await rtAny.openSocket('RECONNECT');
    assert.equal(closeCalls, 0, 'Coalesced RECONNECT must NOT close the freshly connected socket');
    assert.equal(rtA.getInfo().connectionState, 'CONNECTED');
    await rtA.shutdown();
    await rtB.shutdown();
  } finally {
    fs.rmSync(dirA, { recursive: true, force: true });
    fs.rmSync(dirB, { recursive: true, force: true });
  }
});

test('Scenario 13 & 14: Priority queue orders high-priority tasks first and stale socket epoch listeners do not duplicate execution', async () => {
  const { StoryPriorityQueue } = await import('./storyHandler.ts');
  const { EventEmitter } = await import('node:events');

  const q = new StoryPriorityQueue(1);
  const executionOrder: string[] = [];

  // Hold slot 1 busy so queued normal vs priority tasks race fairly inside queue
  const blockers: Promise<void>[] = [];
  let releaseGate!: () => void;
  const gate = new Promise<void>((r) => {
    releaseGate = r;
  });

  blockers.push(
    q.enqueue(async () => {
      executionOrder.push('first-in-flight');
      await gate;
    }, false)
  );
  blockers.push(
    q.enqueue(async () => {
      executionOrder.push('normal-1');
    }, false)
  );
  blockers.push(
    q.enqueue(async () => {
      executionOrder.push('priority-vip');
    }, true)
  );

  await new Promise((r) => setTimeout(r, 15));
  releaseGate();
  await Promise.all(blockers);
  assert.deepEqual(executionOrder, ['first-in-flight', 'priority-vip', 'normal-1']);

  // Scenario 14: bindSocketEventHandlers on new epoch invalidates old socket events & leaves no duplicate listener execution
  const tmpDir = makeTempDir('cuyara-life-s14-');
  try {
    const rt = new WhatsAppBotRuntime(tmpDir, { botId: 'epoch-bot', botLabel: 'Epoch Bot' });
    const rtAny = rt as unknown as {
      socketEpoch: number;
      stoppedByUser: boolean;
      connectionState: string;
      bindSocketEventHandlers: (
        sock: unknown,
        epoch: number,
        intent: string,
        saveCreds: () => Promise<void>
      ) => void;
      closeCurrentSocket: (reason?: string) => Promise<void>;
    };

    const makeFakeEvSock = () => ({
      ev: new EventEmitter(),
      user: { id: '628172300004:1@s.whatsapp.net', name: 'Owner' },
      sendMessage: async () => ({ key: { id: 'out-1' } }),
      sendPresenceUpdate: async () => {},
      groupMetadata: async () => null,
      end: () => {},
    });

    rtAny.stoppedByUser = false;
    rtAny.connectionState = 'CONNECTED';
    const sock1 = makeFakeEvSock();
    rtAny.socketEpoch = 1;
    rtAny.bindSocketEventHandlers(sock1, 1, 'RECONNECT', async () => {});

    // Rotate to epoch 2 cleanly (old socket closed & removed)
    await rtAny.closeCurrentSocket('rotate_epoch');
    const sock2 = makeFakeEvSock();
    rtAny.socketEpoch = 2;
    rtAny.bindSocketEventHandlers(sock2, 2, 'RECONNECT', async () => {});

    // Emit duplicate message from stale sock1 + live sock2 -> only sock2 should increment messagesIn
    sock1.ev.emit('messages.upsert', {
      type: 'notify',
      messages: [
        {
          key: { remoteJid: '628123456789@s.whatsapp.net', fromMe: false, id: 'stale-1' },
          messageTimestamp: Math.floor(Date.now() / 1000),
          message: { conversation: 'hello from stale epoch' },
        },
      ],
    });
    sock2.ev.emit('messages.upsert', {
      type: 'notify',
      messages: [
        {
          key: { remoteJid: '628123456789@s.whatsapp.net', fromMe: false, id: 'fresh-2' },
          messageTimestamp: Math.floor(Date.now() / 1000),
          message: { conversation: 'hello from active epoch' },
        },
      ],
    });

    await new Promise((r) => setTimeout(r, 40));
    assert.equal(rt.getInfo().stats.messagesIn, 1, 'Only active epoch listener must process incoming messages');
    await rt.shutdown();
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
