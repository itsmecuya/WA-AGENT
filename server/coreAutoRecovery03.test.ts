import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { EventEmitter } from 'node:events';
import type { WASocket } from '@whiskeysockets/baileys';
import { AuthSessionManager } from './authManager.ts';
import {
  parseAuthCredsJson,
  resolveAuthSessionStatus,
} from './connectionResilience.ts';
import { WhatsAppBotRuntime } from './whatsappRuntime.ts';
import {
  hasPersistedBotSession,
  isIntentionalBotStop,
  isStartBotButtonDisabled,
  resolveAuthSessionDisplay,
  shouldShowDisconnectAlertBanner,
} from '../src/core/authSessionViewModel.ts';
import type { BotRuntimeInfo } from '../src/core/autoReadStoryTypes.ts';

function makeTempDir(prefix: string): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function createMockSocket(opts?: { isOpen?: boolean; userId?: string }) {
  const ev = new EventEmitter();
  let ended = false;
  let openState = opts?.isOpen ?? true;
  const sock = {
    ev,
    user: { id: opts?.userId ?? '628172300004:1@s.whatsapp.net', name: 'CUYARA Core' },
    sendPresenceUpdate: async () => undefined,
    fetchPrivacySettings: async () => ({
      last: 'contacts',
      online: 'match_last_seen',
      readreceipts: 'none',
      profile: 'all',
      status: 'contacts',
    }),
    end: () => {
      ended = true;
      openState = false;
    },
    ws: {
      close: () => {
        openState = false;
      },
      get isOpen() {
        return openState;
      },
    },
  } as unknown as WASocket;

  return {
    sock,
    ev,
    wasEnded: () => ended,
    setOpen: (val: boolean) => {
      openState = val;
    },
    emitConnectionUpdate: (update: Record<string, unknown>) => {
      ev.emit('connection.update', update);
    },
  };
}

test('Baileys 7.0.2 QR-paired creds (registered=false with me+account+signalIdentities) resolve as registered while unconfirmed temp pairing creds do not', async () => {
  const dir = makeTempDir('cuyara-core03-qr-creds-');
  try {
    const qrPairedCreds = JSON.stringify({
      registered: false,
      me: { id: '628172300004:2@s.whatsapp.net', lid: '12345@lid', name: 'CUYARA Owner' },
      account: { details: 'mock-details', accountSignatureKey: 'abc' },
      signalIdentities: [{ identifier: { name: '628172300004:2@s.whatsapp.net', deviceId: 2 } }],
      noiseKey: { private: 'k1', public: 'k2' },
    });

    const parsedQr = parseAuthCredsJson(qrPairedCreds);
    assert.equal(parsedQr?.registered, true);
    assert.equal(parsedQr?.meId, '628172300004:2@s.whatsapp.net');

    const unconfirmedPairingCodeCreds = JSON.stringify({
      registered: false,
      me: { id: '628172300004@s.whatsapp.net', name: '~' },
      pairingCode: 'ABCD1234',
      noiseKey: { private: 'k1', public: 'k2' },
    });
    const parsedUnconfirmed = parseAuthCredsJson(unconfirmedPairingCodeCreds);
    assert.equal(parsedUnconfirmed?.registered, false);

    const authMgr = new AuthSessionManager(dir);
    const credsFilePath = path.join(authMgr.getSessionDirectory(), 'creds.json');
    fs.writeFileSync(credsFilePath, qrPairedCreds, 'utf8');
    assert.equal(authMgr.isRegisteredSession(), true);
    // Primary creds.json is valid, so no backup restore is needed yet; corrupting it triggers .bak auto-heal returning true
    assert.equal(authMgr.restoreCredsFromBackupIfNeeded(), false);
    fs.writeFileSync(credsFilePath, '{corrupted-json', 'utf8');
    assert.equal(authMgr.restoreCredsFromBackupIfNeeded(), true);
    assert.equal(authMgr.isRegisteredSession(), true);

    authMgr.ensureOpenSessionMarkedRegistered('628172300004:2@s.whatsapp.net');
    const normalizedDisk = JSON.parse(
      fs.readFileSync(credsFilePath, 'utf8')
    ) as { registered?: boolean };
    assert.equal(normalizedDisk.registered, true);

    assert.equal(
      resolveAuthSessionStatus({
        hasCredsFile: true,
        hasRegisteredCreds: true,
        connectionState: 'DISCONNECTED',
      }),
      'AUTH_SESSION_VALID'
    );
    assert.equal(
      resolveAuthSessionStatus({
        hasCredsFile: true,
        hasRegisteredCreds: true,
        connectionState: 'DISCONNECTED',
        runtimeState: 'STOPPED',
        reconnectRecoveryStatus: 'RESTORING_SESSION',
      }),
      'AUTH_SESSION_VALID'
    );
    assert.equal(
      resolveAuthSessionStatus({
        hasCredsFile: true,
        hasRegisteredCreds: true,
        connectionState: 'CONNECTING',
        runtimeState: 'STARTING',
        reconnectRecoveryStatus: 'RESTORING_SESSION',
      }),
      'AUTH_SESSION_RESTORING'
    );
    assert.equal(
      resolveAuthSessionStatus({
        hasCredsFile: true,
        hasRegisteredCreds: false,
        connectionState: 'DISCONNECTED',
      }),
      'AUTH_SESSION_PRESENT'
    );
    assert.equal(
      resolveAuthSessionStatus({
        hasCredsFile: false,
        hasRegisteredCreds: false,
        connectionState: 'DISCONNECTED',
      }),
      'AUTH_SESSION_MISSING'
    );
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('WhatsAppBotRuntime startBot() rejects when unpaired, resumes stalled RECONNECTING state when socket closed, and respects explicit Stop vs autoStart on restart', async () => {
  const dir = makeTempDir('cuyara-core03-runtime-');
  const sockets: Array<ReturnType<typeof createMockSocket>> = [];
  let online = true;

  try {
    // 1. Unpaired runtime -> startBot() throws explicit error and exposes AUTH_SESSION_MISSING
    const unpairedRuntime = new WhatsAppBotRuntime(dir, {
      botId: 'core03-bot',
      botLabel: 'Core 03',
      networkConnectivityProbe: async () => online,
      socketHealthProbe: async () => online,
      createSocket: () => {
        const s = createMockSocket();
        sockets.push(s);
        return s.sock;
      },
    });
    assert.equal(unpairedRuntime.getInfo().authSessionStatus, 'AUTH_SESSION_MISSING');
    await assert.rejects(() => unpairedRuntime.startBot(), /tautkan WhatsApp|pairing/i);
    await unpairedRuntime.stopBot();

    // 2. Seed Baileys 7.0.2 QR-paired session (registered: false + account + signalIdentities)
    const authDir = path.join(dir, 'auth_info_baileys');
    fs.mkdirSync(authDir, { recursive: true });
    fs.writeFileSync(
      path.join(authDir, 'creds.json'),
      JSON.stringify({
        registered: false,
        me: { id: '628172300004:3@s.whatsapp.net', name: 'Core QR' },
        account: { details: 'qr-paired' },
        signalIdentities: [{ identifier: { name: '628172300004:3@s.whatsapp.net', deviceId: 3 } }],
        noiseKey: { private: 'p', public: 'q' },
      }),
      'utf8'
    );

    const rt1 = new WhatsAppBotRuntime(dir, {
      botId: 'core03-bot',
      botLabel: 'Core 03',
      networkConnectivityProbe: async () => online,
      socketHealthProbe: async () => online,
      createSocket: () => {
        const s = createMockSocket();
        sockets.push(s);
        return s.sock;
      },
    });

    const initialInfo = rt1.getInfo();
    assert.equal(initialInfo.sessionExists, true);
    assert.equal(initialInfo.authSessionStatus, 'AUTH_SESSION_VALID');

    // Start bot -> connects cleanly
    await rt1.startBot();
    assert.equal(sockets.length, 1);
    sockets[0].emitConnectionUpdate({ connection: 'open' });
    await new Promise((r) => setTimeout(r, 25));
    assert.equal(rt1.getInfo().connectionState, 'CONNECTED');
    assert.equal(rt1.getInfo().stoppedByUser, false);
    assert.equal(rt1.getInfo().desiredState, 'STARTED');

    // Simulate network drop -> desiredState stays STARTED & bot enters NETWORK_OFFLINE
    online = false;
    await rt1.notifyNetworkState({ online: false, transport: 'NONE', reason: 'wifi_off' });
    assert.equal(rt1.getInfo().connectionState, 'NETWORK_OFFLINE');
    assert.equal(rt1.getInfo().desiredState, 'STARTED');
    assert.equal(rt1.getInfo().stoppedByUser, false);

    // Simulate network back -> auto reconnect opens socket 2 without manual startBot
    online = true;
    await rt1.notifyNetworkState({ online: true, transport: 'WIFI', reason: 'wifi_on' });
    assert.equal(sockets.length, 2);

    // Simulate stalled RECONNECTING where socket closed while pending -> manual startBot() MUST recover
    sockets[1].setOpen(false);
    const rtInternal = rt1 as unknown as {
      sock: WASocket | null;
      connectionState: string;
      reconnectTimer: NodeJS.Timeout | null;
    };
    if (rtInternal.reconnectTimer) {
      clearTimeout(rtInternal.reconnectTimer);
      rtInternal.reconnectTimer = null;
    }
    rtInternal.sock = null;
    rtInternal.connectionState = 'RECONNECTING';

    await rt1.startBot();
    assert.equal(sockets.length, 3, 'startBot() must recover stalled RECONNECTING state without live socket');
    sockets[2].emitConnectionUpdate({ connection: 'open' });
    await new Promise((r) => setTimeout(r, 25));
    assert.equal(rt1.getInfo().connectionState, 'CONNECTED');

    // 3. Simulate app/phone reboot while bot was RUNNING (desiredState === STARTED)
    const rtAfterRebootWhileStarted = new WhatsAppBotRuntime(dir, {
      botId: 'core03-bot',
      botLabel: 'Core 03',
      networkConnectivityProbe: async () => true,
      socketHealthProbe: async () => true,
      createSocket: () => {
        const s = createMockSocket();
        sockets.push(s);
        return s.sock;
      },
    });
    assert.equal(rtAfterRebootWhileStarted.getInfo().authSessionStatus, 'AUTH_SESSION_VALID');
    assert.equal(rtAfterRebootWhileStarted.getInfo().desiredState, 'STARTED');
    const autoResumed = await rtAfterRebootWhileStarted.autoStartIfPersisted('BOOT_COMPLETED');
    assert.equal(autoResumed, true);
    assert.equal(sockets.length, 4);

    // 4. Explicit stopBot() -> desiredState=STOPPED, stoppedByUser=true, autoStartEnabled=false
    await rtAfterRebootWhileStarted.stopBot();
    assert.equal(rtAfterRebootWhileStarted.getInfo().desiredState, 'STOPPED');
    assert.equal(rtAfterRebootWhileStarted.getInfo().stoppedByUser, true);
    assert.equal(rtAfterRebootWhileStarted.getInfo().autoStartEnabled, false);
    assert.equal(rtAfterRebootWhileStarted.getInfo().authSessionStatus, 'AUTH_SESSION_VALID');

    // Reboot after explicit Stop Bot -> must NOT auto-start
    const rtAfterRebootWhileStopped = new WhatsAppBotRuntime(dir, {
      botId: 'core03-bot',
      botLabel: 'Core 03',
      networkConnectivityProbe: async () => true,
      socketHealthProbe: async () => true,
      createSocket: () => {
        const s = createMockSocket();
        sockets.push(s);
        return s.sock;
      },
    });
    assert.equal(rtAfterRebootWhileStopped.getInfo().desiredState, 'STOPPED');
    assert.equal(rtAfterRebootWhileStopped.getInfo().stoppedByUser, true);
    const shouldNotResume = await rtAfterRebootWhileStopped.autoStartIfPersisted('BOOT_COMPLETED');
    assert.equal(shouldNotResume, false);
    assert.equal(sockets.length, 4);

    await rt1.stopBot();
    await rtAfterRebootWhileStopped.stopBot();
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('CORE-03 regression: startBot succeeds from DISCONNECTED/ERROR even if DNS probe fails while online, clears stale pairingSocketPendingCode, and recovers stale CONNECTING socket on network return', async () => {
  const dir = makeTempDir('cuyara-core03-start-recover-');
  const sockets: Array<ReturnType<typeof createMockSocket>> = [];
  let dnsProbeOnline = false; // Simulates Android/Javet transient DNS lookup failure while socket transport works

  try {
    const authDir = path.join(dir, 'auth_info_baileys');
    fs.mkdirSync(authDir, { recursive: true });
    fs.writeFileSync(
      path.join(authDir, 'creds.json'),
      JSON.stringify({
        registered: true,
        me: { id: '628172300004:4@s.whatsapp.net', name: 'Core03 Start' },
      }),
      'utf8'
    );

    const rt = new WhatsAppBotRuntime(dir, {
      botId: 'core03-start',
      botLabel: 'Core 03 Start',
      networkConnectivityProbe: async () => dnsProbeOnline,
      socketHealthProbe: async () => true,
      createSocket: () => {
        const s = createMockSocket();
        sockets.push(s);
        return s.sock;
      },
    });

    const rtAny = rt as unknown as {
      pairingSocketPendingCode: boolean;
      connectionState: string;
      activeSocket: WASocket | null;
    };
    // Simulate stale pairingSocketPendingCode left behind before registered creds were healed
    rtAny.pairingSocketPendingCode = true;
    rtAny.connectionState = 'ERROR';

    // startBot() must NOT be blocked by stale pairingSocketPendingCode or DNS lookup timeout when networkOnline !== false
    await rt.startBot();
    assert.equal(rtAny.pairingSocketPendingCode, false);
    assert.equal(sockets.length, 1);

    // Simulate half-dead CONNECTING socket (ws.isOpen = false) when Android fires network-state online=true
    sockets[0].setOpen(false);
    const outcome = await rt.notifyNetworkState({
      online: true,
      transport: 'WIFI',
      reason: 'network_validated',
    });
    assert.equal(outcome, 'RECONNECTED');
    assert.equal(sockets.length, 2, 'Stale closed CONNECTING socket must trigger fresh recovery socket on NETWORK_ONLINE');

    sockets[1].emitConnectionUpdate({ connection: 'open' });
    await new Promise((r) => setTimeout(r, 20));
    assert.equal(rt.getInfo().connectionState, 'CONNECTED');

    await rt.stopBot();
    await rt.shutdown();
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('CORE-FINAL-BUGFIX-01 Scenarios A-F: Stop Bot clears stale errors & keeps Dashboard banner-free across stop/reopen/reboot, Start Bot restores session, and network/RUNNING recovery stay intact', async () => {
  const dir = makeTempDir('cuyara-final-release-af-');
  const sockets: Array<ReturnType<typeof createMockSocket>> = [];
  let online = true;
  const prevBootReason = process.env.CUYARA_BOOT_REASON;

  try {
    const authDir = path.join(dir, 'auth_info_baileys');
    fs.mkdirSync(authDir, { recursive: true });
    fs.writeFileSync(
      path.join(authDir, 'creds.json'),
      JSON.stringify({
        registered: true,
        me: { id: '628172300004:9@s.whatsapp.net', name: 'Core Final' },
        account: { details: 'final-release' },
        signalIdentities: [{ identifier: { name: '628172300004:9@s.whatsapp.net', deviceId: 9 } }],
      }),
      'utf8'
    );

    const makeRuntime = () =>
      new WhatsAppBotRuntime(dir, {
        botId: 'final-bot',
        botLabel: 'Final Core Bot',
        networkConnectivityProbe: async () => online,
        socketHealthProbe: async () => online,
        createSocket: () => {
          const s = createMockSocket();
          sockets.push(s);
          return s.sock;
        },
      });

    // Connect initially
    const rt1 = makeRuntime();
    await rt1.startBot();
    assert.equal(sockets.length, 1);
    sockets[0].emitConnectionUpdate({ connection: 'open' });
    await new Promise((r) => setTimeout(r, 25));
    assert.equal(rt1.getInfo().connectionState, 'CONNECTED');

    // Inject a prior transient error string to prove Stop Bot clears stale lastError cleanly
    (rt1 as unknown as { lastError: string | null }).lastError = 'Previous transient socket timeout';

    // Scenario A: Stop Bot -> Dashboard stays clean (no disconnect alert banner, no lastError, session preserved)
    await rt1.stopBot();
    const afterStop = rt1.getInfo();
    assert.equal(afterStop.connectionState, 'DISCONNECTED');
    assert.equal(afterStop.unifiedConnectionState, 'STOPPED');
    assert.equal(afterStop.runtimeState, 'STOPPED');
    assert.equal(afterStop.desiredState, 'STOPPED');
    assert.equal(afterStop.stoppedByUser, true);
    assert.equal(afterStop.autoStartEnabled, false);
    assert.equal(afterStop.lastError, null, 'stopBot() must clear any stale lastError');
    assert.equal(afterStop.sessionExists, true, 'stopBot() must preserve auth session');
    assert.equal(afterStop.authSessionStatus, 'AUTH_SESSION_VALID');
    assert.equal(isIntentionalBotStop(afterStop as unknown as Partial<BotRuntimeInfo>), true);
    assert.equal(
      shouldShowDisconnectAlertBanner({
        info: afterStop as unknown as Partial<BotRuntimeInfo>,
        notifyDisconnect: true,
        hasSavedSession: hasPersistedBotSession(afterStop as unknown as Partial<BotRuntimeInfo>),
      }),
      false,
      'Scenario A: Dashboard must NOT display disconnect/error alert banner after Stop Bot'
    );
    assert.equal(
      isStartBotButtonDisabled(afterStop as unknown as Partial<BotRuntimeInfo>, false),
      false,
      'Start Bot button must remain clickable after Stop Bot'
    );

    // Scenario B: Stop Bot -> close app -> reopen app -> Dashboard stays normal
    await rt1.shutdown();
    const rtReopened = makeRuntime();
    const reopenedResume = await rtReopened.autoStartIfPersisted('APP_REOPEN');
    assert.equal(reopenedResume, false);
    const reopenedInfo = rtReopened.getInfo();
    assert.equal(reopenedInfo.stoppedByUser, true);
    assert.equal(reopenedInfo.desiredState, 'STOPPED');
    assert.equal(reopenedInfo.reconnectRecoveryStatus, 'STOPPED');
    assert.equal(reopenedInfo.lastError, null);
    assert.equal(reopenedInfo.sessionExists, true);
    assert.equal(
      shouldShowDisconnectAlertBanner({
        info: reopenedInfo as unknown as Partial<BotRuntimeInfo>,
        notifyDisconnect: true,
        hasSavedSession: hasPersistedBotSession(reopenedInfo as unknown as Partial<BotRuntimeInfo>),
      }),
      false,
      'Scenario B: Reopening app after Stop Bot must NOT show disconnect/error banner'
    );
    assert.equal(
      resolveAuthSessionDisplay({
        info: reopenedInfo as unknown as Partial<BotRuntimeInfo>,
        hydrated: true,
        language: 'id',
      }).state,
      'VALID'
    );
    await rtReopened.shutdown();

    // Scenario C: Stop Bot -> simulate phone reboot -> bot stays STOPPED & Dashboard stays normal
    process.env.CUYARA_BOOT_REASON = 'boot_completed';
    const rtRebootStopped = makeRuntime();
    const bootStoppedResume = await rtRebootStopped.autoStartIfPersisted('BOOT_COMPLETED');
    assert.equal(bootStoppedResume, false, 'Scenario C: Phone reboot after Stop Bot must NOT auto-start');
    const rebootStoppedInfo = rtRebootStopped.getInfo();
    assert.equal(rebootStoppedInfo.bootRecoveryStatus, 'BOOT_SKIPPED_STOPPED');
    assert.equal(rebootStoppedInfo.desiredState, 'STOPPED');
    assert.equal(rebootStoppedInfo.stoppedByUser, true);
    assert.equal(rebootStoppedInfo.lastError, null);
    assert.equal(rebootStoppedInfo.sessionExists, true);
    assert.equal(
      shouldShowDisconnectAlertBanner({
        info: rebootStoppedInfo as unknown as Partial<BotRuntimeInfo>,
        notifyDisconnect: true,
        hasSavedSession: hasPersistedBotSession(
          rebootStoppedInfo as unknown as Partial<BotRuntimeInfo>
        ),
      }),
      false,
      'Scenario C: Dashboard after reboot while STOPPED must NOT display disconnect/error banner'
    );

    // Scenario D: Start Bot after stopped/reboot -> restores saved session without re-pairing & connects
    await rtRebootStopped.startBot();
    assert.equal(sockets.length, 2);
    sockets[1].emitConnectionUpdate({ connection: 'open' });
    await new Promise((r) => setTimeout(r, 25));
    const startedInfo = rtRebootStopped.getInfo();
    assert.equal(startedInfo.connectionState, 'CONNECTED');
    assert.equal(startedInfo.stoppedByUser, false);
    assert.equal(startedInfo.desiredState, 'STARTED');
    assert.equal(startedInfo.sessionExists, true);

    // Scenario E: Internet OFF -> ON triggers automatic reconnect cleanly
    online = false;
    const offlineOutcome = await rtRebootStopped.notifyNetworkState({
      online: false,
      transport: 'NONE',
      reason: 'wifi_disabled',
    });
    assert.equal(offlineOutcome, 'OFFLINE_WAIT');
    assert.equal(rtRebootStopped.getInfo().connectionState, 'NETWORK_OFFLINE');
    online = true;
    const onlineOutcome = await rtRebootStopped.notifyNetworkState({
      online: true,
      transport: 'WIFI',
      reason: 'wifi_enabled',
    });
    assert.equal(onlineOutcome, 'RECONNECTED');
    assert.equal(sockets.length, 3);
    sockets[2].emitConnectionUpdate({ connection: 'open' });
    await new Promise((r) => setTimeout(r, 25));
    assert.equal(rtRebootStopped.getInfo().connectionState, 'CONNECTED');

    // Scenario F: Phone reboot while bot RUNNING (desiredState === STARTED) -> auto-resumes automatically
    await rtRebootStopped.shutdown(); // app/process killed on reboot without calling stopBot()
    process.env.CUYARA_BOOT_REASON = 'boot_completed';
    const rtRebootRunning = makeRuntime();
    assert.equal(rtRebootRunning.getInfo().desiredState, 'STARTED');
    assert.equal(rtRebootRunning.getInfo().stoppedByUser, false);
    assert.equal(rtRebootRunning.getInfo().bootRecoveryStatus, 'BOOT_RECOVERY_ACTIVE');
    const bootRunningResume = await rtRebootRunning.autoStartIfPersisted('BOOT_COMPLETED');
    assert.equal(bootRunningResume, true, 'Scenario F: Bot in RUNNING state must auto-resume after reboot');
    assert.equal(sockets.length, 4);
    sockets[3].emitConnectionUpdate({ connection: 'open' });
    await new Promise((r) => setTimeout(r, 25));
    assert.equal(rtRebootRunning.getInfo().connectionState, 'CONNECTED');

    await rtRebootRunning.stopBot();
    await rtRebootRunning.shutdown();
  } finally {
    if (prevBootReason === undefined) {
      delete process.env.CUYARA_BOOT_REASON;
    } else {
      process.env.CUYARA_BOOT_REASON = prevBootReason;
    }
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

