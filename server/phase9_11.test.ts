import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { DisconnectReason, type WASocket } from '@whiskeysockets/baileys';
import {
  CommandHandler,
  detectCommandAliasCollisions,
  parseCommandText,
  resolveCanonicalCommand,
} from './commandHandler.ts';
import { ConfigManager } from './configManager.ts';
import { ContactManager } from './contactManager.ts';
import { StructuredBotLogger } from './logger.ts';
import { MultiBotManager } from './multiBotManager.ts';
import { PluginManager } from './pluginManager.ts';
import { WhatsAppBotRuntime } from './whatsappRuntime.ts';
import { MockAutoReadStoryBridge } from '../src/core/botBridge.ts';
import { startCuyaraServer } from '../server.ts';

function makeTempDir(prefix: string): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function createHandlerFixture(dir: string) {
  const logger = new StructuredBotLogger(150);
  const configManager = new ConfigManager(dir);
  const contactManager = new ContactManager(dir);
  const pluginManager = new PluginManager(dir, logger, {
    patchStats: () => {},
    rememberSentId: () => {},
    postStory: async (payload: { text?: string }) => ({
      accepted: true,
      isMock: true,
      commandPreview: `#poststory ${payload.text ?? ''}`,
      message: 'ok',
    }),
  });
  const handler = new CommandHandler({
    configManager,
    contactManager,
    pluginManager,
    logger,
    getUptimeMs: () => 12_345,
    isConnected: () => true,
    postStory: async (payload: { text?: string }) => ({
      accepted: true,
      isMock: true,
      commandPreview: `#poststory ${payload.text ?? ''}`,
      message: 'ok',
    }),
  });
  return { handler, configManager, pluginManager, logger };
}

// ============================================================================
// PHASE 9 — FLEXIBLE COMMAND TRIGGER TESTS
// ============================================================================

test('Phase 9: prefixless start-of-message commands work across case variants & aliases without false-triggering chat sentences', async () => {
  const dir = makeTempDir('cuyara-p9-prefixless-');
  try {
    const { handler, configManager, pluginManager } = createHandlerFixture(dir);

    assert.equal(configManager.get().commandTriggerMode, 'PREFIX_OPTIONAL');
    assert.equal(configManager.get().commandCaseInsensitive, true);
    assert.deepEqual(detectCommandAliasCollisions(), []);

    // All required prefixless menu/help/bantuan examples
    for (const variant of ['menu', 'Menu', 'MENU', 'MeNu', '  menu dong', 'help', 'bantuan']) {
      const res = await handler.execute(variant, 'WHATSAPP', true);
      assert.equal(res.ok, true, `Expected "${variant}" to succeed`);
      assert.equal(res.output.includes('WA AGENT'), true, `Expected menu output for "${variant}"`);
      assert.equal(/[.#!/]menu/i.test(res.output), true, `Expected menu reference for "${variant}"`);
    }

    // All legacy prefixes remain functional across cases
    for (const prefixed of ['#menu', '/menu', '.menu', '!menu', '/MENU', '#MeNu', '!HeLp']) {
      const res = await handler.execute(prefixed, 'WHATSAPP', true);
      assert.equal(res.ok, true, `Expected "${prefixed}" to succeed`);
      assert.equal(res.output.includes('WA AGENT'), true);
    }

    // Conversational sentences containing command words mid-sentence MUST NOT trigger
    for (const nonCmd of [
      'Tolong tampilkan menu',
      'Aku mau membuat sticker',
      'Nanti kita bahas jadwal',
      'Saya butuh bantuan',
      's apa kabar',
      'Bisa cek status paketku?',
    ]) {
      assert.equal(
        handler.parseCommand(nonCmd),
        null,
        `Conversational sentence "${nonCmd}" must NOT trigger a command`
      );
    }

    // Sticker / stiker aliases (both prefixed and unprefixed)
    for (const st of ['sticker', 'stiker', 'STIKER', '#s', '#sticker', '#stiker']) {
      const parsed = handler.parseCommand(st);
      assert.ok(parsed, `Expected "${st}" to parse`);
      assert.equal(resolveCanonicalCommand(parsed.name), 's');
      const res = await handler.execute(st, 'WHATSAPP', true);
      assert.equal(res.ok, true, `Expected "${st}" dashboard/handler guide to succeed`);
    }

    // Jadwal / schedule aliases
    for (const jd of ['jadwal', 'schedule', 'JADWAL', '#jadwal', '/schedule']) {
      const parsed = handler.parseCommand(jd);
      assert.ok(parsed, `Expected "${jd}" to parse`);
      const res = await handler.execute(jd, 'WHATSAPP', true);
      assert.equal(res.ok, true);
    }

    // Quoted/arg preservation in #jadwal via PluginManager
    const schedRes = await handler.execute('jadwal +10m 6281234567890 halo', 'WHATSAPP', true);
    assert.equal(schedRes.ok, true);
    assert.equal(pluginManager.getSnapshot().scheduledTasks.length, 1);

    // Frontend Mock bridge supports prefixless & menu aliases identically
    const mockBridge = new MockAutoReadStoryBridge();
    for (const mCmd of ['menu', 'Menu', 'help', 'bantuan', 'stiker', 'jadwal', '#menu']) {
      const mr = await mockBridge.executeBotCommand(mCmd);
      assert.equal(mr.ok, true, `Mock bridge must handle "${mCmd}"`);
    }
    assert.equal(
      (mockBridge as unknown as { parseCommand?: (s: string) => unknown }).parseCommand?.('Tolong tampilkan menu') ?? null,
      null
    );
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('Phase 9: PREFIX_REQUIRED, customCommandPrefix, case sensitivity, ACL permissions, and MultiBot persistence work cleanly', async () => {
  const dir = makeTempDir('cuyara-p9-config-');
  try {
    const { handler, configManager } = createHandlerFixture(dir);

    // Custom prefix + Case Sensitive toggle
    configManager.update({
      commandTriggerMode: 'PREFIX_REQUIRED',
      customCommandPrefix: '@@',
      commandCaseInsensitive: false,
    });

    // Prefixless rejected when PREFIX_REQUIRED
    assert.equal(handler.parseCommand('menu'), null);
    assert.equal(handler.parseCommand('help'), null);

    // Lowercase exact prefixed + custom prefix accepted
    assert.equal(handler.parseCommand('#menu')?.name, 'menu');
    assert.equal(handler.parseCommand('@@menu')?.prefix, '@@');
    assert.equal(handler.parseCommand('@@menu')?.name, 'menu');

    // Mixed/upper rejected when commandCaseInsensitive === false
    assert.equal(handler.parseCommand('#MENU'), null);
    assert.equal(handler.parseCommand('@@Menu'), null);

    // Restore case-insensitive optional & verify owner-only ACL is NEVER bypassed in prefixless mode
    configManager.update({
      commandTriggerMode: 'PREFIX_OPTIONAL',
      commandCaseInsensitive: true,
    });
    const deniedOwnerCmd = await handler.execute('set autoread off', 'WHATSAPP', false);
    assert.equal(deniedOwnerCmd.ok, false);
    assert.equal(configManager.get().autoReadStatus, false, 'Unauthorized WHATSAPP user cannot mutate config');

    // Direct parseCommandText still keeps strict backwards-compatible default when no options passed
    assert.equal(parseCommandText('ai halo'), null);
    assert.equal(
      parseCommandText('menu', {
        prefixes: ['#', '/'],
        triggerMode: 'PREFIX_OPTIONAL',
        caseInsensitive: true,
      })?.name,
      'menu'
    );

    // MultiBotManager config persistence for Phase 9 fields
    const multiMgr = new MultiBotManager(dir);
    try {
      const defaultBot = multiMgr.getDefaultRuntime();
      defaultBot.updateConfig({
        commandTriggerMode: 'PREFIX_REQUIRED',
        customCommandPrefix: 'cuy!',
        commandCaseInsensitive: false,
      });
      const reloaded = defaultBot.getConfig();
      assert.equal(reloaded.commandTriggerMode, 'PREFIX_REQUIRED');
      assert.equal(reloaded.customCommandPrefix, 'cuy!');
      assert.equal(reloaded.commandCaseInsensitive, false);
    } finally {
      await multiMgr.shutdownAll();
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

// ============================================================================
// PHASE 10 — PERFORMANCE, RELIABILITY & RECONNECT TESTS
// ============================================================================

test('Phase 10: reconnect loop is bounded with exponential backoff, continues safely past 12 attempts without EXHAUSTED lock, preserves auth creds, transitions -> RECOVERED, and tracks incoming latency', async () => {
  const dir = makeTempDir('cuyara-p10-reconnect-');
  const runtime = new WhatsAppBotRuntime(dir, {
    botId: 'p10-test',
    botLabel: 'P10 Test',
    networkConnectivityProbe: async () => true,
  });
  try {
    // Seed valid registered creds fixture in auth directory so reconnect branch triggers instead of loggedOut
    const authDir = path.join(dir, 'auth_info_baileys');
    fs.mkdirSync(authDir, { recursive: true });
    fs.writeFileSync(
      path.join(authDir, 'creds.json'),
      JSON.stringify({ registered: true, me: { id: '628172300004:1@s.whatsapp.net', name: 'Tester' } }),
      'utf8'
    );

    const rtInternal = runtime as unknown as {
      socketEpoch: number;
      stoppedByUser: boolean;
      reconnectTimer: NodeJS.Timeout | null;
      openSocket: (intent: string) => Promise<void>;
      handleConnectionUpdate: (
        sock: WASocket,
        epoch: number,
        intent: string,
        update: Record<string, unknown>
      ) => void;
      handleIncomingMessage: (
        sock: WASocket,
        msg: Record<string, unknown>,
        timingOptions?: { receivedAtMs?: number; queueDelayMs?: number }
      ) => Promise<void>;
      computeReconnectDelayMs: (attempt: number, restartRequired: boolean) => number;
    };

    // Stub openSocket so timers never touch real network, and mark runtime started
    rtInternal.stoppedByUser = false;
    rtInternal.openSocket = async () => undefined;

    // Verify bounded backoff curve
    const d1 = rtInternal.computeReconnectDelayMs(1, false);
    const d10 = rtInternal.computeReconnectDelayMs(10, false);
    assert.equal(d1 >= 1500 && d1 <= 5000, true);
    assert.equal(d10 <= 60_000, true, 'Backoff delay must remain bounded');

    const fakeSocket = {
      user: { id: '628172300004:1@s.whatsapp.net', name: 'Tester' },
      sendPresenceUpdate: async () => undefined,
      fetchPrivacySettings: async () => ({
        last: 'contacts',
        online: 'match_last_seen',
        readreceipts: 'none',
        profile: 'all',
        status: 'contacts',
      }),
    } as unknown as WASocket;

    // Simulate 15 transient disconnects -> stays in RECONNECTING (never EXHAUSTED) without wiping creds
    for (let attempt = 1; attempt <= 15; attempt += 1) {
      rtInternal.handleConnectionUpdate(fakeSocket, rtInternal.socketEpoch, 'RECONNECT', {
        connection: 'close',
        lastDisconnect: { error: new Error('network timeout') },
      });
      if (rtInternal.reconnectTimer) {
        clearTimeout(rtInternal.reconnectTimer);
        rtInternal.reconnectTimer = null;
      }
      const stepInfo = runtime.getInfo();
      assert.equal(stepInfo.reconnectRecoveryStatus, 'RECONNECTING');
      assert.equal(stepInfo.reconnectAttempts, attempt);
    }

    const persistentInfo = runtime.getInfo();
    assert.equal(persistentInfo.connectionState, 'RECONNECTING');
    assert.equal(persistentInfo.reconnectRecoveryStatus, 'RECONNECTING');
    assert.equal((persistentInfo.currentRetryDelayMs ?? 0) <= 60_000, true);
    assert.equal(fs.existsSync(path.join(authDir, 'creds.json')), true, 'Continuous recovery must NEVER wipe creds');

    // Subsequent open transitions cleanly to RECOVERED
    rtInternal.handleConnectionUpdate(fakeSocket, rtInternal.socketEpoch, 'RECONNECT', {
      connection: 'open',
    });
    const recoveredInfo = runtime.getInfo();
    assert.equal(recoveredInfo.connectionState, 'CONNECTED');
    assert.equal(recoveredInfo.reconnectRecoveryStatus, 'RECOVERED');
    assert.ok(typeof recoveredInfo.lastRecoveredAtMs === 'number');

    // Non-status incoming message records MESSAGE_INCOMING latency
    await rtInternal.handleIncomingMessage(
      fakeSocket,
      {
        key: {
          remoteJid: '6281111111111@s.whatsapp.net',
          id: 'MSG-LAT-001',
          fromMe: false,
        },
        messageTimestamp: Math.floor(Date.now() / 1000),
        pushName: 'Klien',
        message: { conversation: 'Halo kak, cek jam operasional' },
      },
      { receivedAtMs: Date.now() - 5 }
    );
    const afterMsgInfo = runtime.getInfo();
    assert.equal((afterMsgInfo.latencySummary?.totalSamples ?? 0) >= 1, true);
    assert.equal(typeof afterMsgInfo.queueSummary?.storyPending, 'number');

    // Explicit loggedOut still wipes creds legitimately
    rtInternal.handleConnectionUpdate(fakeSocket, rtInternal.socketEpoch, 'START', {
      connection: 'close',
      lastDisconnect: {
        error: Object.assign(new Error('loggedOut'), {
          output: { statusCode: DisconnectReason.loggedOut },
        }),
      },
    });
    assert.equal(runtime.getInfo().connectionState, 'LOGGED_OUT');
  } finally {
    await runtime.stopBot().catch(() => undefined);
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

// ============================================================================
// PHASE 11 — WHATSAPP PRIVACY COMPATIBILITY TESTS
// ============================================================================

test('Phase 11: WhatsApp privacy defaults stealth presence, applies Baileys privacy methods when connected, and exposes honest delivery receipt limit', async () => {
  const dir = makeTempDir('cuyara-p11-privacy-');
  const runtime = new WhatsAppBotRuntime(dir, { botId: 'p11-test', botLabel: 'P11 Test' });
  try {
    // 1. Safe stealth default on new instance
    const initial = runtime.getPrivacyStatusSnapshot();
    assert.equal(initial.settings.markOnlineOnConnect, false);
    assert.equal(initial.settings.readReceiptsPrivacy, 'all');
    assert.equal(initial.deliveryReceiptLimitationNote.toLowerCase().includes('centang dua abu-abu'), true);

    // 2. Offline update persists locally & flags pendingSyncToServer
    const offlineSnap = await runtime.updateAndApplyPrivacySettings({
      lastSeenPrivacy: 'none',
      onlinePrivacy: 'match_last_seen',
      readReceiptsPrivacy: 'none',
      profilePicturePrivacy: 'contacts',
      statusPrivacy: 'contacts',
      markOnlineOnConnect: false,
    });
    assert.equal(offlineSnap.pendingSyncToServer, true);
    assert.equal(offlineSnap.results?.every((r) => !r.appliedToWhatsApp), true);
    assert.equal(new ConfigManager(dir).get().privacySettings?.lastSeenPrivacy, 'none');

    // 3. Mock connected Baileys socket & apply privacy calls
    const recordedCalls: Array<{ method: string; arg: unknown }> = [];
    const mockSock = {
      user: { id: '628172300004:1@s.whatsapp.net', name: 'PrivacyBot' },
      sendPresenceUpdate: async (presence: string) => {
        recordedCalls.push({ method: 'sendPresenceUpdate', arg: presence });
      },
      updateLastSeenPrivacy: async (val: string) => {
        recordedCalls.push({ method: 'updateLastSeenPrivacy', arg: val });
      },
      updateOnlinePrivacy: async (val: string) => {
        recordedCalls.push({ method: 'updateOnlinePrivacy', arg: val });
      },
      updateReadReceiptsPrivacy: async (val: string) => {
        recordedCalls.push({ method: 'updateReadReceiptsPrivacy', arg: val });
      },
      updateProfilePicturePrivacy: async (val: string) => {
        recordedCalls.push({ method: 'updateProfilePicturePrivacy', arg: val });
      },
      updateStatusPrivacy: async (val: string) => {
        recordedCalls.push({ method: 'updateStatusPrivacy', arg: val });
      },
      fetchPrivacySettings: async () => ({
        last: 'none',
        online: 'match_last_seen',
        readreceipts: 'none',
        profile: 'contacts',
        status: 'contacts',
      }),
    } as unknown as WASocket;

    const rtInternal = runtime as unknown as {
      activeSocket: WASocket | null;
      connectionState: string;
    };
    rtInternal.activeSocket = mockSock;
    rtInternal.connectionState = 'CONNECTED';

    const onlineSnap = await runtime.updateAndApplyPrivacySettings({
      markOnlineOnConnect: false,
      lastSeenPrivacy: 'none',
      onlinePrivacy: 'match_last_seen',
      readReceiptsPrivacy: 'none',
      profilePicturePrivacy: 'contacts',
      statusPrivacy: 'contacts',
    });

    assert.equal(onlineSnap.connected, true);
    assert.equal(onlineSnap.pendingSyncToServer, false);
    assert.equal(onlineSnap.remoteServerSettings.lastSeen, 'none');
    assert.equal(onlineSnap.remoteServerSettings.readReceipts, 'none');
    assert.equal(onlineSnap.results?.every((r) => r.appliedToWhatsApp), true);
    assert.deepEqual(
      recordedCalls.map((c) => `${c.method}:${String(c.arg)}`),
      [
        'sendPresenceUpdate:unavailable',
        'updateLastSeenPrivacy:none',
        'updateOnlinePrivacy:match_last_seen',
        'updateReadReceiptsPrivacy:none',
        'updateProfilePicturePrivacy:contacts',
        'updateStatusPrivacy:contacts',
      ]
    );
  } finally {
    await runtime.stopBot().catch(() => undefined);
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('Phase 9 & 11 HTTP API endpoints roundtrip config trigger settings and WhatsApp privacy controls', async () => {
  const dir = makeTempDir('cuyara-p9-11-http-');
  let handle: Awaited<ReturnType<typeof startCuyaraServer>> | null = null;

  try {
    handle = await startCuyaraServer({
      port: 0,
      host: '127.0.0.1',
      storageDir: dir,
      skipViteMiddleware: true,
    });
    const addr = handle.server.address();
    const port = addr && typeof addr === 'object' ? addr.port : handle.port;
    assert.ok(Number.isInteger(port) && port > 0);

    // 1. Update Phase 9 config via PUT /api/bot/config
    const cfgRes = await fetch(`http://127.0.0.1:${port}/api/bot/config`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        commandTriggerMode: 'PREFIX_OPTIONAL',
        customCommandPrefix: '@@',
        commandCaseInsensitive: true,
      }),
    });
    assert.equal(cfgRes.status, 200);
    const cfgJson = (await cfgRes.json()) as {
      commandTriggerMode?: string;
      customCommandPrefix?: string;
      commandCaseInsensitive?: boolean;
    };
    assert.equal(cfgJson.commandTriggerMode, 'PREFIX_OPTIONAL');
    assert.equal(cfgJson.customCommandPrefix, '@@');
    assert.equal(cfgJson.commandCaseInsensitive, true);

    // 2. GET /api/bot/privacy
    const getPriv = await fetch(`http://127.0.0.1:${port}/api/bot/privacy`);
    assert.equal(getPriv.status, 200);
    const privInit = (await getPriv.json()) as {
      settings: { markOnlineOnConnect: boolean; readReceiptsPrivacy: string };
      deliveryReceiptLimitationNote: string;
    };
    assert.equal(privInit.settings.markOnlineOnConnect, false);
    assert.equal(typeof privInit.deliveryReceiptLimitationNote, 'string');

    // 3. PUT /api/bot/privacy
    const putPriv = await fetch(`http://127.0.0.1:${port}/api/bot/privacy`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        markOnlineOnConnect: false,
        readReceiptsPrivacy: 'none',
        lastSeenPrivacy: 'contacts',
      }),
    });
    assert.equal(putPriv.status, 200);
    const privUpdated = (await putPriv.json()) as {
      pendingSyncToServer: boolean;
      settings: { lastSeenPrivacy: string };
    };
    assert.equal(privUpdated.pendingSyncToServer, true);
    assert.equal(privUpdated.settings.lastSeenPrivacy, 'contacts');

    // 4. POST /api/bot/privacy/sync
    const syncPriv = await fetch(`http://127.0.0.1:${port}/api/bot/privacy/sync`, {
      method: 'POST',
    });
    assert.equal(syncPriv.status, 200);
  } finally {
    await handle?.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
