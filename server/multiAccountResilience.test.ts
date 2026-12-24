import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { DisconnectReason, type WASocket } from '@whiskeysockets/baileys';
import { StructuredBotLogger } from './logger.ts';
import { MultiBotManager } from './multiBotManager.ts';
import { WhatsAppBotRuntime } from './whatsappRuntime.ts';

function makeTempDir(prefix: string): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function seedRegisteredCreds(workspaceDir: string, phone = '628111111111'): void {
  const authDir = path.join(workspaceDir, 'auth_info_baileys');
  fs.mkdirSync(authDir, { recursive: true });
  fs.writeFileSync(
    path.join(authDir, 'creds.json'),
    JSON.stringify({
      registered: true,
      me: { id: `${phone}:1@s.whatsapp.net`, name: `Tester-${phone.slice(-4)}` },
    }),
    'utf8'
  );
}

function createMockSocket(opts?: { user?: { id: string; name?: string } }) {
  const ev = new EventEmitter();
  let ended = false;
  let loggedOut = false;
  const sentMessages: Array<{ jid: string; payload: Record<string, unknown> }> = [];
  const ws = {
    isOpen: true,
    readyState: 1,
    close: () => {
      ws.isOpen = false;
      ws.readyState = 3;
    },
  };

  const sock = {
    ev,
    user: opts?.user ?? { id: '628111111111:1@s.whatsapp.net', name: 'Tester' },
    ws,
    sendPresenceUpdate: async () => undefined,
    fetchPrivacySettings: async () => ({
      last: 'contacts',
      online: 'match_last_seen',
      readreceipts: 'none',
      profile: 'all',
      status: 'contacts',
    }),
    sendMessage: async (jid: string, payload: Record<string, unknown>) => {
      sentMessages.push({ jid, payload });
      return { key: { id: `msg-${sentMessages.length}-${Date.now()}` } };
    },
    logout: async () => {
      loggedOut = true;
    },
    end: () => {
      ended = true;
      ws.isOpen = false;
      ws.readyState = 3;
    },
  } as unknown as WASocket;

  return {
    sock,
    ev,
    ws,
    sentMessages,
    wasEnded: () => ended,
    wasLoggedOut: () => loggedOut,
    emitConnectionUpdate: (update: Record<string, unknown>) => {
      ev.emit('connection.update', update);
    },
    emitMessagesUpsert: (msg: Record<string, unknown>) => {
      ev.emit('messages.upsert', { type: 'notify', messages: [msg] });
    },
  };
}

test('MULTI-ACCOUNT 2-4: Concurrent multi-account sessions isolate disconnect, reconnect, logout, and deleteSession', async () => {
  const dir = makeTempDir('cuyara-ma-iso-');
  try {
    const manager = new MultiBotManager(dir);
    const botB = manager.addBot({ label: 'Toko WA', id: 'bot_toko' });

    const rtA = manager.getRuntime('default');
    const rtB = manager.getRuntime(botB.id);

    seedRegisteredCreds(rtA.getStorageRootDir(), '628111000001');
    seedRegisteredCreds(rtB.getStorageRootDir(), '628222000002');

    const socksA: Array<ReturnType<typeof createMockSocket>> = [];
    const socksB: Array<ReturnType<typeof createMockSocket>> = [];

    const rtAInternal = rtA as unknown as {
      socketFactory: () => WASocket;
      networkConnectivityProbe: () => Promise<boolean>;
      socketHealthProbe: () => Promise<boolean>;
    };
    const rtBInternal = rtB as unknown as {
      socketFactory: () => WASocket;
      networkConnectivityProbe: () => Promise<boolean>;
      socketHealthProbe: () => Promise<boolean>;
    };

    rtAInternal.networkConnectivityProbe = async () => true;
    rtAInternal.socketHealthProbe = async () => true;
    rtAInternal.socketFactory = () => {
      const s = createMockSocket({ user: { id: '628111000001:1@s.whatsapp.net', name: 'Bot A' } });
      socksA.push(s);
      return s.sock;
    };

    rtBInternal.networkConnectivityProbe = async () => true;
    rtBInternal.socketHealthProbe = async () => true;
    rtBInternal.socketFactory = () => {
      const s = createMockSocket({ user: { id: '628222000002:1@s.whatsapp.net', name: 'Bot B' } });
      socksB.push(s);
      return s.sock;
    };

    await Promise.all([rtA.startBot(), rtB.startBot()]);
    socksA[0].emitConnectionUpdate({ connection: 'open' });
    socksB[0].emitConnectionUpdate({ connection: 'open' });
    await new Promise((r) => setTimeout(r, 30));

    assert.equal(rtA.getInfo().connectionState, 'CONNECTED');
    assert.equal(rtB.getInfo().connectionState, 'CONNECTED');
    assert.ok(rtA.getInfo().lastSuccessfulConnectionAtMs);
    assert.ok(rtB.getInfo().lastSuccessfulConnectionAtMs);

    // 1. Account A disconnects -> Account B stays CONNECTED and operational
    socksA[0].emitConnectionUpdate({
      connection: 'close',
      lastDisconnect: { error: new Error('Stream Error 500') },
    });
    await new Promise((r) => setTimeout(r, 25));

    assert.equal(rtA.getInfo().connectionState, 'RECONNECTING');
    assert.ok(rtA.getInfo().lastDisconnectedAtMs);
    assert.equal(rtB.getInfo().connectionState, 'CONNECTED');
    assert.equal(socksB[0].wasEnded(), false);

    // 2. Reconnect Account A -> Account B stays untouched on original socket
    await rtA.reconnectBot();
    assert.equal(socksA.length >= 2, true);
    socksA[socksA.length - 1].emitConnectionUpdate({ connection: 'open' });
    await new Promise((r) => setTimeout(r, 25));

    assert.equal(rtA.getInfo().connectionState, 'CONNECTED');
    assert.equal(rtB.getInfo().connectionState, 'CONNECTED');
    assert.equal(socksB.length, 1, 'Reconnecting A must NOT recreate B socket');
    assert.equal(socksB[0].wasEnded(), false);

    // 3. Account A logs out (401) -> Account A auth wiped, Account B creds & session intact
    socksA[socksA.length - 1].emitConnectionUpdate({
      connection: 'close',
      lastDisconnect: { error: { output: { statusCode: DisconnectReason.loggedOut } } },
    });
    await new Promise((r) => setTimeout(r, 30));

    assert.equal(rtA.getInfo().connectionState, 'LOGGED_OUT');
    assert.equal(rtA.hasSavedRegisteredSession(), false);
    assert.equal(rtB.getInfo().connectionState, 'CONNECTED');
    assert.equal(rtB.hasSavedRegisteredSession(), true);
    assert.equal(
      fs.existsSync(path.join(rtB.getStorageRootDir(), 'auth_info_baileys', 'creds.json')),
      true
    );

    await manager.shutdownAll();
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('MULTI-ACCOUNT 5: Half-open & stuck CONNECTING watchdog recovers only unhealthy account concurrently without disturbing healthy B', async () => {
  const dir = makeTempDir('cuyara-ma-watchdog-');
  try {
    const manager = new MultiBotManager(dir);
    const botB = manager.addBot({ label: 'Bot Sehat', id: 'bot_sehat' });
    const rtA = manager.getRuntime('default');
    const rtB = manager.getRuntime(botB.id);

    seedRegisteredCreds(rtA.getStorageRootDir(), '628111000011');
    seedRegisteredCreds(rtB.getStorageRootDir(), '628222000022');

    const socksA: Array<ReturnType<typeof createMockSocket>> = [];
    const socksB: Array<ReturnType<typeof createMockSocket>> = [];

    const rtAInternal = rtA as unknown as {
      socketFactory: () => WASocket;
      networkConnectivityProbe: () => Promise<boolean>;
      socketHealthProbe: () => Promise<boolean>;
    };
    const rtBInternal = rtB as unknown as {
      socketFactory: () => WASocket;
      networkConnectivityProbe: () => Promise<boolean>;
      socketHealthProbe: () => Promise<boolean>;
    };

    rtAInternal.networkConnectivityProbe = async () => true;
    rtAInternal.socketHealthProbe = async () => false;
    rtAInternal.socketFactory = () => {
      const s = createMockSocket({ user: { id: '628111000011:1@s.whatsapp.net', name: 'A' } });
      socksA.push(s);
      return s.sock;
    };

    rtBInternal.networkConnectivityProbe = async () => true;
    rtBInternal.socketHealthProbe = async () => true;
    rtBInternal.socketFactory = () => {
      const s = createMockSocket({ user: { id: '628222000022:1@s.whatsapp.net', name: 'B' } });
      socksB.push(s);
      return s.sock;
    };

    await Promise.all([rtA.startBot(), rtB.startBot()]);
    socksA[0].emitConnectionUpdate({ connection: 'open' });
    socksB[0].emitConnectionUpdate({ connection: 'open' });
    await new Promise((r) => setTimeout(r, 25));

    // Simulate silent half-open WebSocket death on Account A only
    socksA[0].ws.isOpen = false;
    socksA[0].ws.readyState = 3;

    const mgrInternal = manager as unknown as {
      runPerAccountSelfHealingTick: () => Promise<void>;
    };
    await mgrInternal.runPerAccountSelfHealingTick();

    assert.equal(socksA.length >= 2, true, 'Watchdog must reopen half-open Account A');
    assert.equal(socksB.length, 1, 'Healthy Account B socket must not be disturbed');
    assert.equal(socksB[0].wasEnded(), false);

    // Stuck CONNECTING handshake timeout test on isolated runtime
    const stuckDir = path.join(dir, 'stuck-rt');
    seedRegisteredCreds(stuckDir, '628333000033');
    const stuckSocks: Array<ReturnType<typeof createMockSocket>> = [];
    const stuckRt = new WhatsAppBotRuntime(stuckDir, {
      botId: 'stuck_bot',
      connectingTimeoutMs: 250,
      networkConnectivityProbe: async () => true,
      createSocket: () => {
        const s = createMockSocket({ user: { id: '628333000033:1@s.whatsapp.net', name: 'Stuck' } });
        stuckSocks.push(s);
        return s.sock;
      },
    });
    await stuckRt.startBot();
    const stuckInitialState = stuckRt.getInfo().connectionState;
    assert.equal(
      stuckInitialState === 'CONNECTING' || stuckInitialState === 'RECONNECTING',
      true,
      `Expected CONNECTING or RECONNECTING while handshake is stalled, got ${stuckInitialState}`
    );
    await new Promise((r) => setTimeout(r, 420));
    assert.equal(
      stuckSocks.length >= 2,
      true,
      'Stuck handshake runtime must trigger isolated retry after connectingTimeoutMs'
    );
    await stuckRt.shutdown();

    await manager.shutdownAll();
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('MULTI-ACCOUNT 6: Backend restart autoResumeEnabledBots restores STARTED accounts and skips STOPPED accounts', async () => {
  const dir = makeTempDir('cuyara-ma-restart-');
  try {
    const manager1 = new MultiBotManager(dir);
    const botB = manager1.addBot({ label: 'Auto B', id: 'bot_b' });
    const botC = manager1.addBot({ label: 'Stopped C', id: 'bot_c' });

    const rtA1 = manager1.getRuntime('default');
    const rtB1 = manager1.getRuntime(botB.id);
    const rtC1 = manager1.getRuntime(botC.id);

    seedRegisteredCreds(rtA1.getStorageRootDir(), '628111000101');
    seedRegisteredCreds(rtB1.getStorageRootDir(), '628222000202');
    seedRegisteredCreds(rtC1.getStorageRootDir(), '628333000303');

    // Simulate A & B were STARTED while C was explicitly stopped
    (rtA1 as unknown as { socketFactory: () => WASocket; networkConnectivityProbe: () => Promise<boolean> }).networkConnectivityProbe = async () => true;
    (rtA1 as unknown as { socketFactory: () => WASocket }).socketFactory = () => createMockSocket({ user: { id: '628111000101:1@s.whatsapp.net', name: 'A1' } }).sock;
    (rtB1 as unknown as { socketFactory: () => WASocket; networkConnectivityProbe: () => Promise<boolean> }).networkConnectivityProbe = async () => true;
    (rtB1 as unknown as { socketFactory: () => WASocket }).socketFactory = () => createMockSocket({ user: { id: '628222000202:1@s.whatsapp.net', name: 'B1' } }).sock;

    await Promise.all([rtA1.startBot(), rtB1.startBot()]);
    await rtC1.stopBot();
    await manager1.shutdownAll();

    // Backend restart with fresh MultiBotManager
    const manager2 = new MultiBotManager(dir);
    const rtA2 = manager2.getRuntime('default');
    const rtB2 = manager2.getRuntime(botB.id);
    const rtC2 = manager2.getRuntime(botC.id);

    const sockA2 = createMockSocket({ user: { id: '628111000101:1@s.whatsapp.net', name: 'A2' } });
    const sockB2 = createMockSocket({ user: { id: '628222000202:1@s.whatsapp.net', name: 'B2' } });
    (rtA2 as unknown as { networkConnectivityProbe: () => Promise<boolean>; socketFactory: () => WASocket }).networkConnectivityProbe = async () => true;
    (rtA2 as unknown as { socketFactory: () => WASocket }).socketFactory = () => sockA2.sock;
    (rtB2 as unknown as { networkConnectivityProbe: () => Promise<boolean>; socketFactory: () => WASocket }).networkConnectivityProbe = async () => true;
    (rtB2 as unknown as { socketFactory: () => WASocket }).socketFactory = () => sockB2.sock;

    const resumed = await manager2.autoResumeEnabledBots();
    assert.equal(resumed.includes('default'), true);
    assert.equal(resumed.includes(botB.id), true);
    assert.equal(resumed.includes(botC.id), false, 'Manually stopped account C must NOT auto-resume');

    sockA2.emitConnectionUpdate({ connection: 'open' });
    sockB2.emitConnectionUpdate({ connection: 'open' });
    await new Promise((r) => setTimeout(r, 25));

    assert.equal(rtA2.getInfo().connectionState, 'CONNECTED');
    assert.equal(rtB2.getInfo().connectionState, 'CONNECTED');
    assert.equal(rtC2.getInfo().connectionState, 'DISCONNECTED');

    await manager2.shutdownAll();
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('MULTI-ACCOUNT 7-8: Crash-loop isolation, message routing isolation, and full resource cleanup on removeBot', async () => {
  const dir = makeTempDir('cuyara-ma-clean-');
  try {
    const manager = new MultiBotManager(dir);
    const botB = manager.addBot({ label: 'Bot Routing', id: 'bot_route' });
    const rtA = manager.getRuntime('default');
    const rtB = manager.getRuntime(botB.id);

    seedRegisteredCreds(rtA.getStorageRootDir(), '628111000888');
    seedRegisteredCreds(rtB.getStorageRootDir(), '628222000999');

    const sockA = createMockSocket({ user: { id: '628111000888:1@s.whatsapp.net', name: 'BotA' } });
    const sockB = createMockSocket({ user: { id: '628222000999:1@s.whatsapp.net', name: 'BotB' } });

    (rtA as unknown as { networkConnectivityProbe: () => Promise<boolean>; socketFactory: () => WASocket }).networkConnectivityProbe = async () => true;
    (rtA as unknown as { socketFactory: () => WASocket }).socketFactory = () => sockA.sock;
    (rtB as unknown as { networkConnectivityProbe: () => Promise<boolean>; socketFactory: () => WASocket }).networkConnectivityProbe = async () => true;
    (rtB as unknown as { socketFactory: () => WASocket }).socketFactory = () => sockB.sock;

    await Promise.all([rtA.startBot(), rtB.startBot()]);
    sockA.emitConnectionUpdate({ connection: 'open' });
    sockB.emitConnectionUpdate({ connection: 'open' });
    await new Promise((r) => setTimeout(r, 25));

    // Message command routing isolation: send `.ping` fromMe on Bot B only
    const sockABefore = sockA.sentMessages.length;
    const sockBBefore = sockB.sentMessages.length;
    sockB.emitMessagesUpsert({
      key: {
        id: 'cmd-b-1',
        remoteJid: '628222000999@s.whatsapp.net',
        fromMe: true,
      },
      message: { conversation: '.ping' },
    });
    await new Promise((r) => setTimeout(r, 60));

    assert.equal(sockB.sentMessages.length > sockBBefore, true, 'Bot B must reply to command on its own session');
    assert.equal(
      sockA.sentMessages.length,
      sockABefore,
      'Bot A must NOT send replies for commands received on Bot B'
    );

    // Crash-loop isolation in RuntimeIntelligenceService
    const intel = manager.getRuntimeIntelligence();
    for (let i = 0; i < 6; i++) {
      intel.recordIncident({
        subsystem: 'WHATSAPP',
        botId: botB.id,
        cause: 'SOCKET_FAILURE',
        message: `Simulated fault #${i}`,
        countTowardCrashLoop: true,
      });
    }
    const snapLocked = intel.getSnapshot();
    assert.equal(snapLocked.accountIsolation?.[botB.id]?.locked, true, 'Bot B must lock in crash-loop');
    assert.equal(Boolean(snapLocked.accountIsolation?.['default']?.locked), false, 'Bot A must stay unlocked');

    // removeBot cleans up listeners, workspace directory, and runtimeIntelligence account state
    const botBWorkspace = rtB.getStorageRootDir();
    assert.equal(fs.existsSync(botBWorkspace), true);
    await manager.removeBot(botB.id);

    assert.equal(fs.existsSync(botBWorkspace), false, 'Removed bot workspace must be deleted');
    for (const evName of [
      'connection.update',
      'creds.update',
      'messages.upsert',
      'messages.update',
      'contacts.upsert',
      'contacts.update',
      'call',
      'group-participants.update',
      'presence.update',
    ]) {
      assert.equal(
        sockB.ev.listenerCount(evName),
        0,
        `Socket listener ${evName} on removed bot must be completely removed`
      );
    }
    assert.equal(
      intel.getSnapshot().accountIsolation?.[botB.id],
      undefined,
      'RuntimeIntelligence accountIsolation entry must be removed on removeBot'
    );
    assert.equal(rtA.getInfo().connectionState, 'CONNECTED', 'Bot A remains healthy after removing Bot B');

    await manager.shutdownAll();
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
