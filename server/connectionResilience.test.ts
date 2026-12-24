import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { EventEmitter } from 'node:events';
import { DisconnectReason, type WASocket } from '@whiskeysockets/baileys';
import { AuthSessionManager } from './authManager.ts';
import {
  atomicWriteFileWithFsync,
  classifyBaileysDisconnect,
  computeResilientReconnectDelayMs,
  isNetworkErrorText,
  normalizeConnectionNetworkState,
  parseAuthCredsJson,
  resolveConnectionSessionState,
  resolveUnifiedConnectionState,
} from './connectionResilience.ts';
import { MultiBotManager } from './multiBotManager.ts';
import { WhatsAppBotRuntime } from './whatsappRuntime.ts';
import { startCuyaraServer } from '../server.ts';

function makeTempDir(prefix: string): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function createMockBaileysSocket(opts?: {
  user?: { id: string; name?: string };
}) {
  const ev = new EventEmitter();
  let ended = false;
  let endReason: unknown = null;
  const sock = {
    ev,
    user: opts?.user ?? { id: '628172300004:1@s.whatsapp.net', name: 'CUYARA Core' },
    sendPresenceUpdate: async () => undefined,
    fetchPrivacySettings: async () => ({
      last: 'contacts',
      online: 'match_last_seen',
      readreceipts: 'none',
      profile: 'all',
      status: 'contacts',
    }),
    end: (reason?: unknown) => {
      ended = true;
      endReason = reason;
    },
    ws: {
      close: () => undefined,
      isOpen: true,
    },
  } as unknown as WASocket;

  return {
    sock,
    ev,
    wasEnded: () => ended,
    getEndReason: () => endReason,
    emitConnectionUpdate: (update: Record<string, unknown>) => {
      ev.emit('connection.update', update);
    },
  };
}

// ============================================================================
// 1. PURE CONNECTION RESILIENCE STATE MACHINE & HELPERS
// ============================================================================

test('connectionResilience helpers classify disconnects, network errors, and unified state accurately', () => {
  assert.equal(isNetworkErrorText('getaddrinfo ENOTFOUND web.whatsapp.com'), true);
  assert.equal(isNetworkErrorText('Socket hang up during handshake'), true);
  assert.equal(isNetworkErrorText('Invalid phone pairing'), false);

  assert.equal(
    classifyBaileysDisconnect({
      statusCode: DisconnectReason.loggedOut,
      errorMessage: 'loggedOut',
      networkOnlineHint: true,
    }),
    'LOGGED_OUT'
  );

  assert.equal(
    classifyBaileysDisconnect({
      statusCode: DisconnectReason.connectionReplaced,
      errorMessage: 'conflict replaced',
      networkOnlineHint: true,
    }),
    'SESSION_REPLACED'
  );

  assert.equal(
    classifyBaileysDisconnect({
      statusCode: DisconnectReason.restartRequired,
      errorMessage: 'restart required',
      networkOnlineHint: true,
    }),
    'RESTART_REQUIRED'
  );

  assert.equal(
    classifyBaileysDisconnect({
      statusCode: DisconnectReason.connectionLost,
      errorMessage: 'ETIMEDOUT',
      networkOnlineHint: false,
    }),
    'NETWORK_OUTAGE'
  );

  // Backoff & offline cadence curves remain strictly bounded <= 60s
  assert.equal(
    computeResilientReconnectDelayMs({ attempt: 1, isRestartRequired: true, isOffline: false }),
    800
  );
  const dNormal1 = computeResilientReconnectDelayMs({
    attempt: 1,
    isRestartRequired: false,
    isOffline: false,
    jitterRandom: 0.5,
  });
  const dNormal30 = computeResilientReconnectDelayMs({
    attempt: 30,
    isRestartRequired: false,
    isOffline: false,
  });
  const dOffline10 = computeResilientReconnectDelayMs({
    attempt: 10,
    isRestartRequired: false,
    isOffline: true,
  });
  assert.equal(dNormal1 >= 1500 && dNormal1 <= 4000, true);
  assert.equal(dNormal30 <= 60_000, true);
  assert.equal(dOffline10 >= 25_000 && dOffline10 <= 60_000, true);

  // Network & session state resolvers
  assert.equal(normalizeConnectionNetworkState(false, 'NONE'), 'OFFLINE');
  assert.equal(normalizeConnectionNetworkState(true, 'WIFI'), 'ONLINE_WIFI');
  assert.equal(normalizeConnectionNetworkState(true, 'CELLULAR'), 'ONLINE_CELLULAR');
  assert.equal(
    resolveConnectionSessionState({
      hasRegisteredCreds: true,
      hasCredsFile: true,
      connectionState: 'NETWORK_OFFLINE',
    }),
    'VALID'
  );
  assert.equal(
    resolveConnectionSessionState({
      hasRegisteredCreds: false,
      hasCredsFile: false,
      connectionState: 'LOGGED_OUT',
    }),
    'INVALID_LOGGED_OUT'
  );
  assert.equal(
    resolveUnifiedConnectionState({
      connectionState: 'RECONNECTING',
      desiredState: 'STARTED',
      runtimeState: 'RECONNECTING',
      sessionState: 'VALID',
      networkState: 'OFFLINE',
      reconnectRecoveryStatus: 'WAITING_NETWORK',
    }),
    'NETWORK_OFFLINE'
  );
  assert.equal(
    resolveUnifiedConnectionState({
      connectionState: 'CONNECTED',
      desiredState: 'STARTED',
      runtimeState: 'RUNNING',
      sessionState: 'VALID',
      networkState: 'ONLINE_WIFI',
      reconnectRecoveryStatus: 'RECOVERED',
    }),
    'CONNECTED'
  );
});

// ============================================================================
// 2. AUTH SESSION MANAGER ATOMIC WRITE, BACKUP AUTO-HEAL & ANTI-DOWNGRADE
// ============================================================================

test('AuthSessionManager writes atomically (0600), auto-heals from .bak, blocks unregistered downgrade, and cleans on full reset', async () => {
  const dir = makeTempDir('cuyara-auth-atomic-');
  const manager = new AuthSessionManager(dir);

  try {
    const credsPath = path.join(manager.getSessionDirectory(), 'creds.json');
    const bakPath = `${credsPath}.bak`;

    const validCreds = JSON.stringify({
      registered: true,
      me: { id: '628172300004:1@s.whatsapp.net', name: 'Core Owner' },
      noiseKey: { private: 'abc', public: 'def' },
    });

    atomicWriteFileWithFsync(credsPath, validCreds);
    atomicWriteFileWithFsync(bakPath, validCreds);
    const mode = fs.statSync(credsPath).mode & 0o777;
    assert.equal(mode, 0o600);
    assert.equal(parseAuthCredsJson(validCreds)?.registered, true);
    assert.equal(manager.isRegisteredSession(), true);

    // Corrupt primary creds.json -> auto-heal from .bak seamlessly
    fs.writeFileSync(credsPath, '{corrupted_json', 'utf8');
    const healed = manager.restoreCredsFromBackupIfNeeded();
    assert.equal(healed, true);
    assert.equal(manager.isRegisteredSession(), true);
    assert.equal(parseAuthCredsJson(fs.readFileSync(credsPath, 'utf8'))?.meId, '628172300004:1@s.whatsapp.net');

    // Missing primary creds.json -> auto-heal from .bak seamlessly
    fs.rmSync(credsPath);
    assert.equal(manager.restoreCredsFromBackupIfNeeded(), true);
    assert.equal(fs.existsSync(credsPath), true);

    // Anti-downgrade guard: calling saveCreds with unregistered state must NEVER overwrite registered session
    const state = await manager.loadMultiFileAuthState();
    state.state.creds.registered = false;
    delete state.state.creds.me;
    await state.saveCreds();
    assert.equal(manager.isRegisteredSession(), true, 'Anti-downgrade guard must keep registered session intact');
    assert.equal(parseAuthCredsJson(fs.readFileSync(credsPath, 'utf8'))?.registered, true);

    // Full explicit wipe removes creds.json and creds.json.bak cleanly
    manager.clearAllAuthFiles();
    assert.equal(fs.existsSync(credsPath), false);
    assert.equal(fs.existsSync(bakPath), false);
    assert.equal(manager.isRegisteredSession(), false);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

// ============================================================================
// 3. WHATSAPP RUNTIME NETWORK OUTAGE, NON-DESTRUCTIVE START BOT & AUTO-RECOVERY
// ============================================================================

test('WhatsAppBotRuntime survives prolonged offline outage, ignores destructive Start Bot clicks during handshake, and auto-recovers on internet return without re-pairing', async () => {
  const dir = makeTempDir('cuyara-runtime-resilience-');
  const socketsCreated: Array<ReturnType<typeof createMockBaileysSocket>> = [];
  let probeOnline = true;
  let socketHealth = true;

  const runtime = new WhatsAppBotRuntime(dir, {
    botId: 'resilience-bot',
    botLabel: 'Resilience Core',
    networkConnectivityProbe: async () => probeOnline,
    socketHealthProbe: async () => socketHealth,
    createSocket: () => {
      const created = createMockBaileysSocket();
      socketsCreated.push(created);
      return created.sock;
    },
  });

  try {
    // Seed valid registered session so startBot connects directly without QR pairing
    const authDir = path.join(dir, 'auth_info_baileys');
    fs.mkdirSync(authDir, { recursive: true });
    const credsPayload = JSON.stringify({
      registered: true,
      me: { id: '628172300004:1@s.whatsapp.net', name: 'Core Owner' },
      signedIdentityKey: { private: 'p', public: 'q' },
    });
    fs.writeFileSync(path.join(authDir, 'creds.json'), credsPayload, 'utf8');
    fs.writeFileSync(path.join(authDir, 'creds.json.bak'), credsPayload, 'utf8');

    // 1. Start bot -> enters CONNECTING -> socket emits open -> CONNECTED
    await runtime.startBot();
    assert.equal(socketsCreated.length, 1);
    assert.equal(runtime.getInfo().connectionState, 'CONNECTING');

    // Non-destructive Start Bot while CONNECTING must NOT kill the active socket
    await runtime.startBot();
    assert.equal(socketsCreated[0].wasEnded(), false, 'Start Bot during CONNECTING must not close socket');
    assert.equal(socketsCreated.length, 1);

    socketsCreated[0].emitConnectionUpdate({ connection: 'open' });
    await new Promise((r) => setTimeout(r, 20));
    assert.equal(runtime.getInfo().connectionState, 'CONNECTED');
    assert.equal(runtime.getInfo().connectedPhone, '628172300004');

    // 2. Internet drops -> notifyNetworkState(false) transitions cleanly to NETWORK_OFFLINE + WAITING_NETWORK
    probeOnline = false;
    socketHealth = false;
    const offlineOutcome = await runtime.notifyNetworkState({
      online: false,
      transport: 'NONE',
      reason: 'airplane_mode',
    });
    assert.equal(offlineOutcome, 'OFFLINE_WAIT');
    const offlineInfo = runtime.getInfo();
    assert.equal(offlineInfo.connectionState, 'NETWORK_OFFLINE');
    assert.equal(offlineInfo.unifiedConnectionState, 'NETWORK_OFFLINE');
    assert.equal(offlineInfo.reconnectRecoveryStatus, 'WAITING_NETWORK');
    assert.equal(offlineInfo.networkOnline, false);
    assert.equal(offlineInfo.sessionState, 'VALID');
    assert.equal(fs.existsSync(path.join(authDir, 'creds.json')), true, 'Offline loss must preserve creds.json');

    // Pressing Start Bot while offline must NOT error or destroy saved session
    await runtime.startBot();
    assert.equal(runtime.getInfo().connectionState, 'NETWORK_OFFLINE');
    assert.equal(fs.existsSync(path.join(authDir, 'creds.json')), true);

    // 3. Internet returns -> concurrent notifyNetworkState(true) deduplicates cleanly & auto-reconnects without manual Start
    probeOnline = true;
    socketHealth = true;
    const [r1, r2] = await Promise.all([
      runtime.notifyNetworkState({ online: true, transport: 'WIFI', reason: 'wifi_restored' }),
      runtime.notifyNetworkState({ online: true, transport: 'WIFI', reason: 'wifi_duplicate' }),
    ]);
    assert.equal(r1 === 'RECONNECTED' || r2 === 'RECONNECTED', true);
    assert.equal(socketsCreated.length, 2, 'Concurrent online notifications must open exactly 1 recovery socket');

    // Non-destructive Start Bot while RECONNECTING/CONNECTING after network restore
    await runtime.startBot();
    assert.equal(socketsCreated[1].wasEnded(), false);

    socketsCreated[1].emitConnectionUpdate({ connection: 'open' });
    await new Promise((r) => setTimeout(r, 20));
    const recoveredInfo = runtime.getInfo();
    assert.equal(recoveredInfo.connectionState, 'CONNECTED');
    assert.equal(recoveredInfo.reconnectRecoveryStatus, 'RECOVERED');
    assert.equal(recoveredInfo.networkOnline, true);

    // 4. Stale socket replacement (440 connectionReplaced) must NOT wipe creds and must pause safely
    socketsCreated[1].emitConnectionUpdate({
      connection: 'close',
      lastDisconnect: {
        error: Object.assign(new Error('Stream Errored (conflict)'), {
          output: { statusCode: DisconnectReason.connectionReplaced },
        }),
      },
    });
    await new Promise((r) => setTimeout(r, 20));
    assert.equal(fs.existsSync(path.join(authDir, 'creds.json')), true, '440 connectionReplaced must preserve creds');
    assert.equal(runtime.getInfo().connectionState, 'DISCONNECTED');

    // 5. Explicit 515 restartRequired preserves session and schedules reconnect
    const rtAny = runtime as unknown as {
      stoppedByUser: boolean;
      socketEpoch: number;
      reconnectTimer: NodeJS.Timeout | null;
      handleConnectionUpdate: (sock: WASocket, epoch: number, intent: string, update: Record<string, unknown>) => void;
    };
    rtAny.stoppedByUser = false;
    rtAny.handleConnectionUpdate(socketsCreated[1].sock, rtAny.socketEpoch, 'RECONNECT', {
      connection: 'close',
      lastDisconnect: {
        error: Object.assign(new Error('restart required'), {
          output: { statusCode: DisconnectReason.restartRequired },
        }),
      },
    });
    assert.equal(runtime.getInfo().connectionState, 'RECONNECTING');
    assert.equal(fs.existsSync(path.join(authDir, 'creds.json')), true);
    if (rtAny.reconnectTimer) {
      clearTimeout(rtAny.reconnectTimer);
      rtAny.reconnectTimer = null;
    }

    // 6. Explicit 401 loggedOut DOES wipe auth cleanly
    rtAny.handleConnectionUpdate(socketsCreated[1].sock, rtAny.socketEpoch, 'RECONNECT', {
      connection: 'close',
      lastDisconnect: {
        error: Object.assign(new Error('loggedOut'), {
          output: { statusCode: DisconnectReason.loggedOut },
        }),
      },
    });
    await new Promise((r) => setTimeout(r, 20));
    assert.equal(runtime.getInfo().connectionState, 'LOGGED_OUT');
    assert.equal(fs.existsSync(path.join(authDir, 'creds.json')), false);
  } finally {
    await runtime.stopBot().catch(() => undefined);
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

// ============================================================================
// 4. MULTIBOT ISOLATION & HTTP /api/bots/network-state + /api/bots/network-recovered
// ============================================================================

test('MultiBotManager isolates offline/recovery across enabled vs disabled bots and HTTP network endpoints sync runtime state', async () => {
  const dir = makeTempDir('cuyara-multibot-network-');
  const manager = new MultiBotManager(dir);

  try {
    // Seed creds for default bot; disable second bot so it stays untouched
    const defaultRuntime = manager.getDefaultRuntime();
    const defaultAuthDir = path.join(dir, 'auth_info_baileys');
    fs.mkdirSync(defaultAuthDir, { recursive: true });
    fs.writeFileSync(
      path.join(defaultAuthDir, 'creds.json'),
      JSON.stringify({ registered: true, me: { id: '628172300004:1@s.whatsapp.net', name: 'Default' } }),
      'utf8'
    );

    const secondary = manager.addBot({
      label: 'Secondary Disabled Bot',
      ownerUserId: 'admin',
    });
    await manager.updateBot(secondary.id, { enabled: false });

    const rtInternal = defaultRuntime as unknown as {
      stoppedByUser: boolean;
      desiredState: string;
      reconnectTimer: NodeJS.Timeout | null;
      openSocket: () => Promise<void>;
      networkConnectivityProbe: () => Promise<boolean>;
    };
    rtInternal.stoppedByUser = false;
    rtInternal.desiredState = 'STARTED';
    rtInternal.networkConnectivityProbe = async () => false;
    rtInternal.openSocket = async () => undefined;

    const offlineRes = await manager.notifyAllBotsNetworkState({
      online: false,
      transport: 'NONE',
      reason: 'wifi_lost',
    });
    assert.equal(offlineRes.offlineWaitIds.includes('default'), true);
    assert.equal(offlineRes.skippedIds.includes(secondary.id), true);
    assert.equal(defaultRuntime.getInfo().connectionState, 'NETWORK_OFFLINE');

    rtInternal.networkConnectivityProbe = async () => true;
    const onlineRes = await manager.notifyAllBotsNetworkState({
      online: true,
      transport: 'CELLULAR',
      reason: 'cellular_ready',
    });
    assert.equal(onlineRes.reconnectedIds.includes('default'), true);
    assert.equal(onlineRes.skippedIds.includes(secondary.id), true);

    if (rtInternal.reconnectTimer) {
      clearTimeout(rtInternal.reconnectTimer);
      rtInternal.reconnectTimer = null;
    }
  } finally {
    await manager.shutdownAll().catch(() => undefined);
    fs.rmSync(dir, { recursive: true, force: true });
  }

  // HTTP Integration Check for POST /api/bots/network-state and POST /api/bots/network-recovered
  const httpDir = makeTempDir('cuyara-http-network-');
  let handle: Awaited<ReturnType<typeof startCuyaraServer>> | null = null;

  try {
    handle = await startCuyaraServer({
      port: 0,
      host: '127.0.0.1',
      storageDir: httpDir,
      skipViteMiddleware: true,
    });
    const addr = handle.server.address();
    const port = addr && typeof addr === 'object' ? addr.port : handle.port;
    assert.ok(Number.isInteger(port) && port > 0);
    const stateOfflineRes = await fetch(`http://127.0.0.1:${port}/api/bots/network-state`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ online: false, transport: 'NONE', reason: 'test_http_offline' }),
    });
    assert.equal(stateOfflineRes.status, 200);
    const offlineJson = (await stateOfflineRes.json()) as {
      ok: boolean;
      online: boolean;
      transport: string;
    };
    assert.equal(offlineJson.ok, true);
    assert.equal(offlineJson.online, false);
    assert.equal(offlineJson.transport, 'NONE');

    const stateOnlineRes = await fetch(`http://127.0.0.1:${port}/api/bots/network-state`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ online: true, transport: 'WIFI', reason: 'test_http_online' }),
    });
    assert.equal(stateOnlineRes.status, 200);
    const onlineJson = (await stateOnlineRes.json()) as {
      ok: boolean;
      online: boolean;
      transport: string;
    };
    assert.equal(onlineJson.ok, true);
    assert.equal(onlineJson.online, true);
    assert.equal(onlineJson.transport, 'WIFI');

    const recoverRes = await fetch(`http://127.0.0.1:${port}/api/bots/network-recovered`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    });
    assert.equal(recoverRes.status, 200);
    const recoverJson = (await recoverRes.json()) as {
      ok: boolean;
      reconnectedIds: string[];
      healthyIds: string[];
      skippedIds: string[];
    };
    assert.equal(recoverJson.ok, true);
    assert.equal(Array.isArray(recoverJson.skippedIds), true);
  } finally {
    await handle?.close();
    fs.rmSync(httpDir, { recursive: true, force: true });
  }
});
