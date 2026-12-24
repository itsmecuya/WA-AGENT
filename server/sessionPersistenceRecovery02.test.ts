import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { DisconnectReason, type WASocket } from '@whiskeysockets/baileys';
import { AuthSessionManager } from './authManager.ts';
import { ConnectionNotifier } from './connectionNotifier.ts';
import { resolveUnifiedConnectionState } from './connectionResilience.ts';
import { StructuredBotLogger } from './logger.ts';
import { MultiBotManager } from './multiBotManager.ts';
import { WhatsAppBotRuntime } from './whatsappRuntime.ts';

function makeTempDir(prefix: string): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function createMockSocket(opts?: { user?: { id: string; name?: string } }) {
  const ev = new EventEmitter();
  let ended = false;
  let loggedOut = false;
  const sentMessages: Array<{ jid: string; payload: Record<string, unknown> }> = [];
  const sock = {
    ev,
    user: opts?.user ?? { id: '6285511223344:1@s.whatsapp.net', name: 'CoreTester' },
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
      return { key: { id: `msg-${sentMessages.length}` } };
    },
    logout: async () => {
      loggedOut = true;
    },
    end: () => {
      ended = true;
    },
    ws: {
      isOpen: true,
      readyState: 1,
      close: () => undefined,
    },
  } as unknown as WASocket;

  return {
    sock,
    ev,
    sentMessages,
    wasEnded: () => ended,
    wasLoggedOut: () => loggedOut,
    emitConnectionUpdate: (update: Record<string, unknown>) => {
      ev.emit('connection.update', update);
    },
    emitCredsUpdate: () => {
      ev.emit('creds.update', {});
    },
  };
}

test('CORE-02 S1-S2: AuthSessionManager persists versioned session-meta.json, quarantines corrupt creds, and restores from .bak', async () => {
  const dir = makeTempDir('cuyara-core02-auth-');
  try {
    const auth = new AuthSessionManager(dir);
    const { state, saveCreds } = await auth.loadMultiFileAuthState();

    state.creds.registered = true;
    state.creds.me = { id: '6285511223344:1@s.whatsapp.net', name: 'CoreTester' };
    await saveCreds();
    await state.keys.set({
      session: { '6285511223344.0': { registrationId: 777 } as unknown as never },
    });
    await auth.flushWrites();

    const metaPath = path.join(auth.getSessionDirectory(), 'session-meta.json');
    const credsPath = path.join(auth.getSessionDirectory(), 'creds.json');
    assert.equal(fs.existsSync(metaPath), true);
    const metaRaw = fs.readFileSync(metaPath, 'utf8');
    const meta = JSON.parse(metaRaw) as {
      schemaVersion: number;
      registered: boolean;
      credsSha256: string;
      keysFilesCount: number;
    };
    assert.equal(meta.schemaVersion, 2);
    assert.equal(meta.registered, true);
    assert.ok(meta.credsSha256.length >= 32);
    assert.ok(meta.keysFilesCount >= 1);
    assert.equal(metaRaw.includes('registrationId'), false);

    // Simulate corrupt primary creds.json -> constructor recovery quarantines corrupt copy & heals from .bak
    fs.writeFileSync(credsPath, '{"broken": ', 'utf8');
    const restartedAuth = new AuthSessionManager(dir);
    assert.equal(restartedAuth.isRegisteredSession(), true);
    assert.equal(restartedAuth.getStorageDiagnostics().backupRecoveryStatus, 'RESTORED_FROM_BACKUP');
    const entries = fs.readdirSync(restartedAuth.getSessionDirectory());
    assert.equal(entries.some((name) => name.startsWith('creds.json.corrupt.')), true);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('CORE-02 S3-S5: shutdown() NEVER sets stoppedByUser=true and self-heals broken lifecycle files on restart', async () => {
  const dir = makeTempDir('cuyara-core02-shutdown-');
  try {
    const authDir = path.join(dir, 'auth_info_baileys');
    fs.mkdirSync(authDir, { recursive: true });
    const creds = JSON.stringify({
      registered: true,
      me: { id: '6285511223344:1@s.whatsapp.net', name: 'CoreTester' },
    });
    fs.writeFileSync(path.join(authDir, 'creds.json'), creds, 'utf8');
    fs.writeFileSync(path.join(authDir, 'creds.json.bak'), creds, 'utf8');

    const sock1 = createMockSocket();
    const rt1 = new WhatsAppBotRuntime(dir, {
      networkConnectivityProbe: async () => true,
      createSocket: () => sock1.sock,
    });

    await rt1.startBot();
    sock1.emitConnectionUpdate({ connection: 'open' });
    await new Promise((r) => setTimeout(r, 25));
    assert.equal(rt1.getInfo().connectionState, 'CONNECTED');
    assert.equal(rt1.getDesiredState(), 'STARTED');
    assert.equal(rt1.wasManuallyStopped(), false);

    // Process/app shutdown MUST keep stoppedByUser = false and desiredState = STARTED
    await rt1.shutdown();
    const lifecycleRaw = JSON.parse(
      fs.readFileSync(path.join(dir, 'runtime-lifecycle.json'), 'utf8')
    ) as { stoppedByUser: boolean; desiredState: string };
    assert.equal(lifecycleRaw.stoppedByUser, false);
    assert.equal(lifecycleRaw.desiredState, 'STARTED');

    // Also test self-healing if a legacy version had written stoppedByUser=true alongside desiredState=STARTED
    fs.writeFileSync(
      path.join(dir, 'runtime-lifecycle.json'),
      JSON.stringify({
        stoppedByUser: true,
        desiredState: 'STARTED',
        sessionEverConnected: true,
        lastSuccessfulConnectionAtMs: Date.now() - 10_000,
      }),
      'utf8'
    );

    const sock2 = createMockSocket();
    const rt2 = new WhatsAppBotRuntime(dir, {
      networkConnectivityProbe: async () => true,
      createSocket: () => sock2.sock,
    });
    assert.equal(rt2.wasManuallyStopped(), false);
    assert.equal(rt2.getDesiredState(), 'STARTED');
    assert.equal(rt2.getInfo().autoStartEnabled, true);

    await rt2.startBot();
    sock2.emitConnectionUpdate({ connection: 'open' });
    await new Promise((r) => setTimeout(r, 25));
    assert.equal(rt2.getInfo().connectionState, 'CONNECTED');
    assert.equal(rt2.getInfo().lastRecoveryCause, 'App Restart');
    await rt2.stopBot();
    await rt2.shutdown();
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('CORE-02 S6-S10: Unified state includes SESSION_RESTORING, and Start Bot after internet OFF->ON recovers cleanly without error or re-pairing', async () => {
  assert.equal(
    resolveUnifiedConnectionState({
      connectionState: 'CONNECTING',
      desiredState: 'STARTED',
      runtimeState: 'STARTING',
      sessionState: 'VALID',
      networkState: 'ONLINE_WIFI',
      reconnectRecoveryStatus: 'RESTORING_SESSION',
    }),
    'SESSION_RESTORING'
  );

  const dir = makeTempDir('cuyara-core02-offon-');
  const sockets: Array<ReturnType<typeof createMockSocket>> = [];
  let online = true;
  const rt = new WhatsAppBotRuntime(dir, {
    networkConnectivityProbe: async () => online,
    socketHealthProbe: async () => online,
    createSocket: () => {
      const s = createMockSocket();
      sockets.push(s);
      return s.sock;
    },
  });

  try {
    const authDir = path.join(dir, 'auth_info_baileys');
    fs.mkdirSync(authDir, { recursive: true });
    const creds = JSON.stringify({
      registered: true,
      me: { id: '6285511223344:1@s.whatsapp.net', name: 'CoreTester' },
    });
    fs.writeFileSync(path.join(authDir, 'creds.json'), creds, 'utf8');
    fs.writeFileSync(path.join(authDir, 'creds.json.bak'), creds, 'utf8');

    const waitForState = async (
      predicate: () => boolean,
      label: string,
      maxWaitMs = 2000
    ): Promise<void> => {
      const deadline = Date.now() + maxWaitMs;
      while (Date.now() < deadline) {
        if (predicate()) return;
        await new Promise((r) => setTimeout(r, 5));
      }
      assert.ok(predicate(), `Timed out waiting for ${label} (state=${rt.getInfo().connectionState})`);
    };

    // Connect initially
    await rt.startBot();
    sockets[0].emitConnectionUpdate({ connection: 'open' });
    await waitForState(() => rt.getInfo().connectionState === 'CONNECTED', 'initial CONNECTED');
    assert.equal(rt.getInfo().connectionState, 'CONNECTED');

    // Turn internet OFF -> close socket via EAI_AGAIN/connectionLost
    online = false;
    await rt.notifyNetworkState({ online: false, transport: 'NONE', reason: 'wifi_off' });
    assert.equal(rt.getInfo().connectionState, 'NETWORK_OFFLINE');
    assert.equal(rt.getInfo().lastError, null);
    assert.equal(rt.getInfo().sessionRegistered, true);

    // Tapping Start Bot while offline must NOT fail with connection terminated or wipe session
    await rt.startBot();
    assert.equal(rt.getInfo().connectionState, 'NETWORK_OFFLINE');
    assert.equal(rt.getInfo().lastError, null);

    // User enables internet and taps Start Bot (or Android connectivity callback arrives) -> must connect cleanly!
    online = true;
    await rt.startBot();
    assert.equal(sockets.length, 2);
    assert.equal(rt.getInfo().unifiedConnectionState, 'SESSION_RESTORING');
    sockets[1].emitConnectionUpdate({ connection: 'open' });
    await waitForState(() => rt.getInfo().connectionState === 'CONNECTED', 'reconnected CONNECTED');

    const info = rt.getInfo();
    assert.equal(info.connectionState, 'CONNECTED');
    assert.equal(info.unifiedConnectionState, 'CONNECTED');
    assert.equal(info.lastRecoveryCause, 'Auto Reconnect');
  } finally {
    await rt.stopBot().catch(() => undefined);
    await rt.shutdown().catch(() => undefined);
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('CORE-02 S11-S15: ConnectionNotifier notifies Owner + permanent developer (628172300004) and supports additional owner targets (retried, deduped & idempotent)', async () => {
  const dir = makeTempDir('cuyara-core02-notify-');
  try {
    const logger = new StructuredBotLogger();
    let nowMs = new Date('2026-12-10T10:15:30+07:00').getTime();
    const notifier = new ConnectionNotifier({
      storageRootDir: dir,
      sharedRootDir: dir,
      logger,
      nowFn: () => nowMs,
      retryDelayMs: 5,
      maxRetries: 2,
    });

    const optInSecondaryNumber = '628111222333';
    const optInSecondaryJid = `${optInSecondaryNumber}@s.whatsapp.net`;
    const sent: Array<{ jid: string; text: string }> = [];
    let secondaryFailuresLeft = 1;
    const sock = {
      user: { id: '6285511223344:1@s.whatsapp.net', name: 'CoreOwner' },
      sendMessage: async (jid: string, payload: Record<string, unknown>) => {
        if (jid === optInSecondaryJid && secondaryFailuresLeft > 0) {
          secondaryFailuresLeft -= 1;
          throw new Error('transient send glitch');
        }
        sent.push({ jid, text: String(payload.text ?? payload.caption ?? '') });
        return { key: { id: `n-${sent.length}` } };
      },
    } as unknown as WASocket;

    // 1. Default config -> notifies BOTH Owner and permanent developer (628172300004)
    const defaultStatus = await notifier.handleConnectionOpen(sock, {
      isSocketActive: () => true,
      botLabel: 'CoreOwner',
      sensorNomor: false,
      recoveryCause: 'Auto Reconnect',
      recoveryEventKey: 'rt1:epoch1:default',
      notificationConfig: {
        ownerEnabled: true,
        ownerNumber: '6281299988877',
      },
    });
    assert.equal(defaultStatus?.status, 'SENT');
    assert.equal(defaultStatus?.ownerStatus.status, 'SENT');
    assert.equal(defaultStatus?.developerStatus.enabled, true);
    assert.equal(defaultStatus?.developerStatus.status, 'SENT');

    const defaultOwnerMsgs = sent.filter(
      (m) => m.jid === '6281299988877@s.whatsapp.net' && m.text.includes('CUYARA CORE ASSISTANT')
    );
    const defaultDevMsgs = sent.filter(
      (m) => m.jid === '628172300004@s.whatsapp.net' && m.text.includes('CUYARA CORE ASSISTANT')
    );
    assert.equal(defaultOwnerMsgs.length, 1);
    assert.equal(defaultDevMsgs.length, 1);

    // 2. Additional owner recipient -> retries on transient failure and sends alongside Owner + permanent developer
    nowMs += 5000;
    const beforeEpoch2 = sent.length;
    const status = await notifier.handleConnectionOpen(sock, {
      isSocketActive: () => true,
      botLabel: 'CoreOwner',
      sensorNomor: false,
      recoveryCause: 'Auto Reconnect',
      recoveryEventKey: 'rt1:epoch2:reconnect',
      notificationConfig: {
        ownerEnabled: true,
        ownerNumber: '6281299988877',
        additionalOwners: [{ id: 'sec-1', number: optInSecondaryNumber, enabled: true, createdAtMs: nowMs }],
      },
    });

    assert.equal(status?.status, 'SENT');
    assert.equal(status?.ownerStatus.status, 'SENT');
    assert.equal(status?.developerStatus.status, 'SENT');
    const secondaryRes = status?.additionalOwnerResults?.find((r) =>
      r.targetMasked.includes('333')
    );
    assert.equal(secondaryRes?.status, 'SENT');
    assert.equal(secondaryRes?.attempts, 2);

    const epoch2Sent = sent.slice(beforeEpoch2);
    assert.equal(epoch2Sent.some((m) => m.jid === '6281299988877@s.whatsapp.net'), true);
    assert.equal(epoch2Sent.some((m) => m.jid === '628172300004@s.whatsapp.net'), true);
    assert.equal(epoch2Sent.some((m) => m.jid === optInSecondaryJid), true);

    const body = epoch2Sent[0].text;
    assert.match(body, /CUYARA CORE ASSISTANT/);
    assert.match(body, /Status Bot\s*:/i);
    assert.match(body, /Installation ID\s*:/i);
    assert.match(body, /Nomor Bot\s*:/);
    assert.match(body, /Versi Build\s*:/);
    assert.match(body, /Waktu Aktif\s*:/);
    assert.match(body, /Jenis Event\s*:/);
    assert.match(body, /Lokasi Perangkat/);

    // Replaying exact same recoveryEventKey must be idempotent (zero extra sends)
    const countAfterEpoch2 = sent.length;
    await notifier.handleConnectionOpen(sock, {
      isSocketActive: () => true,
      botLabel: 'CoreOwner',
      sensorNomor: false,
      recoveryCause: 'Auto Reconnect',
      recoveryEventKey: 'rt1:epoch2:reconnect',
      notificationConfig: {
        ownerEnabled: true,
        ownerNumber: '6281299988877',
        additionalOwners: [{ id: 'sec-1', number: optInSecondaryNumber, enabled: true, createdAtMs: nowMs }],
      },
    });
    assert.equal(sent.length, countAfterEpoch2);

    // When owner and additional owner JID are identical, dedupe so target is sent only once
    nowMs += 5000;
    const beforeEpoch3 = sent.length;
    await notifier.handleConnectionOpen(sock, {
      isSocketActive: () => true,
      botLabel: 'CoreOwner',
      sensorNomor: false,
      recoveryCause: 'Device Reboot',
      recoveryEventKey: 'rt1:epoch3:reboot',
      notificationConfig: {
        ownerEnabled: true,
        ownerNumber: optInSecondaryNumber,
        additionalOwners: [{ id: 'sec-1', number: optInSecondaryNumber, enabled: true, createdAtMs: nowMs }],
      },
    });
    const epoch3TargetMsgs = sent
      .slice(beforeEpoch3)
      .filter((m) => m.jid === optInSecondaryJid && m.text.includes('CUYARA CORE ASSISTANT'));
    assert.equal(epoch3TargetMsgs.length, 1);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('CORE-02 S16-S23: MultiBotManager auto-resumes enabled bots & detects Device Reboot via CUYARA_BOOT_REASON without touching manual stops', async () => {
  const dir = makeTempDir('cuyara-core02-multiboot-');
  const prevReason = process.env.CUYARA_BOOT_REASON;
  process.env.CUYARA_BOOT_REASON = 'boot_completed';

  try {
    const authDir = path.join(dir, 'auth_info_baileys');
    fs.mkdirSync(authDir, { recursive: true });
    const creds = JSON.stringify({
      registered: true,
      me: { id: '6285511223344:1@s.whatsapp.net', name: 'BootCore' },
    });
    fs.writeFileSync(path.join(authDir, 'creds.json'), creds, 'utf8');
    fs.writeFileSync(path.join(authDir, 'creds.json.bak'), creds, 'utf8');
    fs.writeFileSync(
      path.join(dir, 'runtime-lifecycle.json'),
      JSON.stringify({
        stoppedByUser: false,
        desiredState: 'STARTED',
        sessionEverConnected: true,
      }),
      'utf8'
    );

    const manager = new MultiBotManager(dir);
    try {
      const rt = manager.getDefaultRuntime();
      assert.equal(rt.getInfo().bootRecoveryStatus, 'BOOT_RECOVERY_ACTIVE');
      const rtAny = rt as unknown as {
        networkConnectivityProbe: () => Promise<boolean>;
        socketFactory: () => WASocket;
      };
      const bootSock = createMockSocket();
      rtAny.networkConnectivityProbe = async () => true;
      rtAny.socketFactory = () => bootSock.sock;

      const resumed = await manager.autoResumeEnabledBots();
      assert.equal(resumed.includes('default'), true);

      bootSock.emitConnectionUpdate({ connection: 'open' });
      await new Promise((r) => setTimeout(r, 25));
      assert.equal(rt.getInfo().connectionState, 'CONNECTED');
      assert.equal(rt.getInfo().bootRecoveryStatus, 'BOOT_RECOVERED');
      assert.equal(rt.getInfo().lastRecoveryCause, 'Device Reboot');

      // Explicit stopBot() preserves auth creds while marking stoppedByUser=true so subsequent boot skips
      await rt.stopBot();
      assert.equal(fs.existsSync(path.join(authDir, 'creds.json')), true);
      assert.equal(rt.wasManuallyStopped(), true);
      assert.equal(rt.getDesiredState(), 'STOPPED');

      // Delete Session wipes all auth files cleanly
      await rt.deleteSession();
      assert.equal(fs.existsSync(path.join(authDir, 'creds.json')), false);
      assert.equal(fs.existsSync(path.join(authDir, 'creds.json.bak')), false);
      assert.equal(fs.existsSync(path.join(authDir, 'session-meta.json')), false);
      assert.equal(rt.getInfo().unifiedConnectionState, 'SESSION_INVALID');
    } finally {
      await manager.shutdownAll().catch(() => undefined);
    }
  } finally {
    if (prevReason === undefined) delete process.env.CUYARA_BOOT_REASON;
    else process.env.CUYARA_BOOT_REASON = prevReason;
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
