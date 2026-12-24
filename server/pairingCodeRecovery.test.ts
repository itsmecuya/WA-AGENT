import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import express from 'express';
import { DisconnectReason, type WASocket } from '@whiskeysockets/baileys';
import { createBotApiRouter } from './apiController.ts';
import { normalizePhoneDigits, validateWhatsAppPairingPhone } from './logger.ts';
import { MultiBotManager } from './multiBotManager.ts';
import { PairingCodeInProgressError, WhatsAppBotRuntime } from './whatsappRuntime.ts';
import { normalizePhoneNumberInput, validateWhatsAppPhoneInput } from '../src/core/botBridge.ts';

function makeTempDir(prefix: string): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function createFakeBaileysSocket() {
  const ev = new EventEmitter() as EventEmitter & {
    removeAllListeners: (event?: string | symbol) => EventEmitter;
  };
  const origRemoveAll = ev.removeAllListeners.bind(ev);
  ev.removeAllListeners = (event?: string | symbol) => origRemoveAll(event);

  const ws = { isOpen: false };
  const pairingCalls: string[] = [];
  let endReason: Error | undefined;
  let endCalls = 0;

  let nextCode = 'ABCD1234';
  let pairingResponder: ((digits: string) => Promise<string>) | null = null;

  const sock = {
    ev,
    ws,
    user: undefined as { id: string; name?: string } | undefined,
    end(err?: Error) {
      endCalls += 1;
      endReason = err;
      ws.isOpen = false;
    },
    logout: async () => undefined,
    sendPresenceUpdate: async () => undefined,
    async requestPairingCode(digits: string): Promise<string> {
      pairingCalls.push(digits);
      if (pairingResponder) {
        return pairingResponder(digits);
      }
      return nextCode;
    },
  } as unknown as WASocket;

  return {
    sock,
    ev,
    ws,
    pairingCalls,
    getEndCalls: () => endCalls,
    getEndReason: () => endReason,
    setNextCode(code: string) {
      nextCode = code;
    },
    setPairingResponder(fn: (digits: string) => Promise<string>) {
      pairingResponder = fn;
    },
  };
}

function seedRegisteredCreds(rootDir: string, phone = '6281234567890'): void {
  const authDir = path.join(rootDir, 'auth_info_baileys');
  fs.mkdirSync(authDir, { recursive: true });
  fs.writeFileSync(
    path.join(authDir, 'creds.json'),
    JSON.stringify({
      registered: true,
      me: { id: `${phone}:1@s.whatsapp.net`, name: 'CUYARA Paired Device' },
    }),
    'utf8'
  );
}

test('Scenario 1-3: phone number normalization & validation rejects invalid inputs and aligns client/server', async () => {
  assert.equal(normalizePhoneDigits('+62 812-3456-7890'), '6281234567890');
  assert.equal(normalizePhoneDigits('0812 3456 7890'), '6281234567890');
  assert.equal(normalizePhoneDigits('0062 812 3456 7890'), '6281234567890');
  assert.equal(normalizePhoneDigits('+62081234567890'), '6281234567890');

  // Frontend normalization parity
  assert.equal(normalizePhoneNumberInput('+62 812-3456-7890'), '6281234567890');
  assert.equal(normalizePhoneNumberInput('0812-3456-7890'), '6281234567890');
  assert.equal(normalizePhoneNumberInput('0062 812 3456 7890'), '6281234567890');
  assert.equal(normalizePhoneNumberInput('+62081234567890'), '6281234567890');

  assert.equal(validateWhatsAppPairingPhone('081234567890', 'id').valid, true);
  assert.equal(validateWhatsAppPairingPhone('6281234567890', 'id').valid, true);
  assert.equal(validateWhatsAppPairingPhone('123', 'id').valid, false);
  assert.equal(validateWhatsAppPairingPhone('abc', 'id').valid, false);
  assert.equal(validateWhatsAppPairingPhone('08123', 'id').valid, false);
  assert.equal(validateWhatsAppPairingPhone('628123456789012345', 'id').valid, false);

  assert.equal(validateWhatsAppPhoneInput('081234567890', 'id').valid, true);
  assert.equal(validateWhatsAppPhoneInput('123', 'id').valid, false);
  assert.equal(validateWhatsAppPhoneInput('abc', 'id').valid, false);

  const dir = makeTempDir('cuyara-pair-val-');
  const rt = new WhatsAppBotRuntime(dir, { botId: 'default', botLabel: 'Test' });
  try {
    await assert.rejects(() => rt.requestPairingCode('123'), /Nomor WhatsApp tidak valid/i);
    await assert.rejects(() => rt.requestPairingCode('abc!@#'), /Nomor WhatsApp tidak valid/i);
    await assert.rejects(() => rt.requestPairingCode('0812'), /Nomor WhatsApp tidak valid/i);
    await assert.rejects(() => rt.requestPairingCode('08123456'), /Nomor WhatsApp Indonesia.*tidak lengkap/i);
    await assert.rejects(() => rt.requestPairingCode('6281234567890123456'), /Nomor WhatsApp tidak valid/i);
  } finally {
    await rt.shutdown();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('Scenario 4: waits for Noise/QR stream readiness (ignores premature connecting tick), requests code once, sets PAIRING_CODE_REQUIRED, and emits non-sensitive diagnostics', async () => {
  const dir = makeTempDir('cuyara-pair-ok-');
  const fake = createFakeBaileysSocket();
  fake.setNextCode('WXYZ5678');

  const rt = new WhatsAppBotRuntime(dir, {
    botId: 'default',
    botLabel: 'Pairing OK',
    createSocket: () => {
      // Simulate real Baileys 7.0.2 sequence:
      // 1) nextTick emits { connection: 'connecting' } with ws.isOpen = false
      process.nextTick(() => {
        fake.ev.emit('connection.update', { connection: 'connecting' });
      });
      // 2) Only later after Noise validateConnection completes, ws opens and pair-device emits { qr }
      setTimeout(() => {
        assert.equal(
          fake.pairingCalls.length,
          0,
          'requestPairingCode MUST NOT be called during premature connecting tick before ws/Noise ready'
        );
        fake.ws.isOpen = true;
        fake.ev.emit('connection.update', { qr: 'mock_qr_pair_device_token' });
      }, 40);
      return fake.sock;
    },
  });

  try {
    const code = await rt.requestPairingCode('+62 812-3456-7890');
    assert.equal(code, 'WXYZ-5678');
    assert.deepEqual(fake.pairingCalls, ['6281234567890']);

    const info = rt.getInfo();
    assert.equal(info.connectionState, 'PAIRING_CODE_REQUIRED');
    assert.equal(info.lastPairingCode, 'WXYZ-5678');
    assert.equal(info.connectedPhone, '6281234567890');
    assert.equal(info.lastError, null);
    // Socket must remain open waiting for user to enter pairing code on WhatsApp phone
    assert.equal(fake.getEndCalls(), 0);

    // Calling startBot while PAIRING_CODE_REQUIRED must NOT wipe/close the active pairing socket
    await rt.startBot();
    assert.equal(rt.getInfo().connectionState, 'PAIRING_CODE_REQUIRED');
    assert.equal(fake.getEndCalls(), 0);

    const logs = rt.getLogs().map((l) => l.message);
    const joined = logs.join('\n');
    for (const stage of [
      'stage=PAIRING_REQUEST_RECEIVED',
      'stage=PHONE_VALIDATION',
      'stage=AUTH_STATE_INITIALIZATION',
      'stage=SOCKET_INITIALIZATION',
      'stage=CONNECTION_UPDATE',
      'stage=PAIRING_CODE_REQUEST_STARTED',
      'stage=PAIRING_CODE_REQUEST_SUCCESS',
    ]) {
      assert.ok(joined.includes(stage), `Missing required diagnostic stage: ${stage}`);
    }
    // Pairing code must NEVER leak into diagnostic logs
    assert.equal(joined.includes('WXYZ-5678'), false);
    assert.equal(joined.includes('WXYZ5678'), false);
  } finally {
    await rt.shutdown();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('Scenario 5: pairing code handshake timeout and requestPairingCode timeout fail cleanly and dispose failed socket', async () => {
  // 5a: Handshake timeout before { qr } arrives
  const dirA = makeTempDir('cuyara-pair-hs-to-');
  const fakeA = createFakeBaileysSocket();
  const rtA = new WhatsAppBotRuntime(dirA, {
    botId: 'default',
    botLabel: 'HS Timeout',
    pairingHandshakeTimeoutMs: 60,
    createSocket: () => {
      process.nextTick(() => {
        fakeA.ev.emit('connection.update', { connection: 'connecting' });
      });
      return fakeA.sock;
    },
  });

  try {
    await assert.rejects(() => rtA.requestPairingCode('6281234567890'), /Timeout|timed out/i);
    assert.equal(fakeA.pairingCalls.length, 0);
    assert.equal(fakeA.getEndCalls(), 1);
    assert.equal(rtA.getInfo().connectionState, 'ERROR');
    assert.equal(rtA.getInfo().lastPairingCode, null);
  } finally {
    await rtA.shutdown();
    fs.rmSync(dirA, { recursive: true, force: true });
  }

  // 5b: requestPairingCode() RPC timeout after handshake opened
  const dirB = makeTempDir('cuyara-pair-rpc-to-');
  const fakeB = createFakeBaileysSocket();
  fakeB.setPairingResponder(
    () =>
      new Promise<string>(() => {
        // Never resolves to trigger PAIRING_CODE_REQUEST_TIMEOUT_MS
      })
  );
  const rtB = new WhatsAppBotRuntime(dirB, {
    botId: 'default',
    botLabel: 'RPC Timeout',
    pairingHandshakeTimeoutMs: 1000,
    pairingCodeRequestTimeoutMs: 60,
    createSocket: () => {
      setTimeout(() => {
        fakeB.ws.isOpen = true;
        fakeB.ev.emit('connection.update', { qr: 'ready_for_pair_rpc' });
      }, 10);
      return fakeB.sock;
    },
  });

  try {
    await assert.rejects(() => rtB.requestPairingCode('6281234567890'), /batas waktu|timed out/i);
    assert.equal(fakeB.pairingCalls.length, 1);
    assert.equal(fakeB.getEndCalls(), 1);
    assert.equal(rtB.getInfo().connectionState, 'ERROR');
    assert.ok(
      rtB.getLogs().some((l) => l.message.includes('stage=PAIRING_CODE_REQUEST_FAILURE')),
      'Expected PAIRING_CODE_REQUEST_FAILURE log on timeout'
    );
  } finally {
    await rtB.shutdown();
    fs.rmSync(dirB, { recursive: true, force: true });
  }
});

test('Scenario 6: socket close ("Connection Terminated") during pairing reports clear DisconnectReason error and cleans socket', async () => {
  const dir = makeTempDir('cuyara-pair-term-');
  const fake = createFakeBaileysSocket();
  const rt = new WhatsAppBotRuntime(dir, {
    botId: 'default',
    botLabel: 'Terminated',
    createSocket: () => {
      setTimeout(() => {
        const err = Object.assign(new Error('Connection Terminated'), {
          output: { statusCode: DisconnectReason.connectionClosed },
        });
        fake.ev.emit('connection.update', {
          connection: 'close',
          lastDisconnect: { error: err },
        });
      }, 20);
      return fake.sock;
    },
  });

  try {
    await assert.rejects(
      () => rt.requestPairingCode('6281234567890'),
      /Connection Terminated.*connectionClosed/
    );
    assert.equal(fake.getEndCalls(), 1);
    const info = rt.getInfo();
    assert.equal(info.connectionState, 'ERROR');
    assert.equal(info.lastPairingCode, null);
    assert.match(info.lastError ?? '', /Connection Terminated/);
    const joined = rt.getLogs().map((l) => l.message).join('\n');
    assert.ok(joined.includes('stage=CONNECTION_CLOSE'));
    assert.ok(joined.includes('DisconnectReason=connectionClosed (428)'));
  } finally {
    await rt.shutdown();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('Scenario 7: duplicate concurrent pairing requests for the same account are rejected without terminating the first socket (and HTTP returns 409)', async () => {
  const dir = makeTempDir('cuyara-pair-dup-');
  const fake = createFakeBaileysSocket();
  fake.setNextCode('DUPL9999');

  let socketCreations = 0;
  const rt = new WhatsAppBotRuntime(dir, {
    botId: 'default',
    botLabel: 'Dup Guard',
    createSocket: () => {
      socketCreations += 1;
      setTimeout(() => {
        fake.ws.isOpen = true;
        fake.ev.emit('connection.update', { qr: 'qr_dup_ready' });
      }, 70);
      return fake.sock;
    },
  });

  const app = express();
  app.use('/api', createBotApiRouter(rt));
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => server.once('listening', () => resolve()));

  try {
    const addr = server.address();
    assert.ok(addr && typeof addr !== 'string');
    const baseUrl = `http://127.0.0.1:${addr.port}`;

    // HTTP 400 on invalid phone number
    const httpBadRes = await fetch(`${baseUrl}/api/bot/pairing-code`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phoneNumber: '123' }),
    });
    assert.equal(httpBadRes.status, 400);
    const httpBadJson = (await httpBadRes.json()) as { error?: string };
    assert.match(httpBadJson.error ?? '', /Nomor WhatsApp tidak valid/i);

    // Start first pairing request in flight
    const firstPromise = rt.requestPairingCode('081234567890');
    await new Promise((r) => setTimeout(r, 20));

    // Concurrent direct call must fail with PairingCodeInProgressError without closing first socket
    await assert.rejects(
      () => rt.requestPairingCode('081234567890'),
      (err: unknown) => err instanceof PairingCodeInProgressError && err.code === 'PAIRING_IN_PROGRESS'
    );

    // Concurrent HTTP POST /api/bot/pairing-code must return HTTP 409 PAIRING_IN_PROGRESS
    const httpDupRes = await fetch(`${baseUrl}/api/bot/pairing-code`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phoneNumber: '6281234567890' }),
    });
    assert.equal(httpDupRes.status, 409);
    const httpDupJson = (await httpDupRes.json()) as { code?: string; error?: string };
    assert.equal(httpDupJson.code, 'PAIRING_IN_PROGRESS');

    // First pairing request still succeeds cleanly on its untouched socket!
    const code = await firstPromise;
    assert.equal(code, 'DUPL-9999');
    assert.equal(socketCreations, 1);
    assert.equal(fake.getEndCalls(), 0);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await rt.shutdown();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('Scenario 8 & 13: multi-account pairing runs in strict isolation and failed Account A never wipes Account B valid session', async () => {
  const dir = makeTempDir('cuyara-pair-multi-');
  const manager = new MultiBotManager(dir);

  try {
    const botA = manager.addBot({ label: 'Account A', id: 'acc_alpha' });
    const botB = manager.addBot({ label: 'Account B', id: 'acc_beta' });
    const rtA = manager.getRuntime(botA.id);
    const rtB = manager.getRuntime(botB.id);

    const fakeA = createFakeBaileysSocket();
    fakeA.setNextCode('AAAA1111');
    const fakeB = createFakeBaileysSocket();
    fakeB.setNextCode('BBBB2222');

    (rtA as unknown as { socketFactory: () => WASocket }).socketFactory = () => {
      setTimeout(() => {
        fakeA.ws.isOpen = true;
        fakeA.ev.emit('connection.update', { qr: 'qr_alpha' });
      }, 25);
      return fakeA.sock;
    };
    (rtB as unknown as { socketFactory: () => WASocket }).socketFactory = () => {
      setTimeout(() => {
        fakeB.ws.isOpen = true;
        fakeB.ev.emit('connection.update', { qr: 'qr_beta' });
      }, 35);
      return fakeB.sock;
    };

    // Simultaneous pairing across both accounts succeeds independently
    const [resA, resB] = await Promise.all([
      manager.requestPairingCode('acc_alpha', '08111111111'),
      manager.requestPairingCode('acc_beta', '08222222222'),
    ]);

    assert.equal(resA.code, 'AAAA-1111');
    assert.equal(resB.code, 'BBBB-2222');
    assert.notEqual(resA.info.sessionDirectory, resB.info.sessionDirectory);
    assert.equal(rtA.getInfo().connectedPhone, '628111111111');
    assert.equal(rtB.getInfo().connectedPhone, '628222222222');

    // Now seed valid registered creds for Account B, and force Account A into a failed pairing attempt
    await rtB.stopBot();
    seedRegisteredCreds(rtB.getStorageRootDir(), '628222222222');
    assert.equal(rtB.hasSavedRegisteredSession(), true);

    await rtA.stopBot();
    const failFakeA = createFakeBaileysSocket();
    (rtA as unknown as { socketFactory: () => WASocket }).socketFactory = () => {
      setTimeout(() => {
        const err = Object.assign(new Error('Connection Terminated'), {
          output: { statusCode: DisconnectReason.connectionLost },
        });
        failFakeA.ev.emit('connection.update', {
          connection: 'close',
          lastDisconnect: { error: err },
        });
      }, 15);
      return failFakeA.sock;
    };

    await assert.rejects(() => manager.requestPairingCode('acc_alpha', '08111111111'), /Connection Terminated/);
    assert.equal(rtA.getInfo().connectionState, 'ERROR');
    // Account B's valid registered creds.json and session status MUST remain intact
    assert.equal(rtB.hasSavedRegisteredSession(), true);
    assert.equal(
      fs.existsSync(path.join(rtB.getStorageRootDir(), 'auth_info_baileys', 'creds.json')),
      true
    );
  } finally {
    await manager.shutdownAll();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('Scenario 9 & 10: creds.json persists across 515 restartRequired and reconnect finishes CONNECTED with sessionExists=true & botOperational=true', async () => {
  const dir = makeTempDir('cuyara-pair-515-');
  const firstFake = createFakeBaileysSocket();
  firstFake.setNextCode('PAIR5150');
  const secondFake = createFakeBaileysSocket();

  let attempt = 0;
  let capturedCreds: { registered?: boolean; me?: { id: string; name?: string } } | null = null;

  const rt = new WhatsAppBotRuntime(dir, {
    botId: 'default',
    botLabel: '515 Recovery',
    createSocket: (cfg) => {
      attempt += 1;
      if (attempt === 1) {
        capturedCreds = cfg.auth.creds as unknown as {
          registered?: boolean;
          me?: { id: string; name?: string };
        };
        setTimeout(() => {
          firstFake.ws.isOpen = true;
          firstFake.ev.emit('connection.update', { qr: 'qr_for_515' });
        }, 15);
        return firstFake.sock;
      }

      // Second socket (after 515 restartRequired) MUST read persisted registered=true creds from disk
      assert.equal(
        Boolean(cfg.auth.creds.registered),
        true,
        'Reconnect socket after 515 must load persisted registered=true from creds.json'
      );
      secondFake.sock.user = { id: '6281234567890:1@s.whatsapp.net', name: 'Linked Owner' };
      setTimeout(() => {
        secondFake.ws.isOpen = true;
        secondFake.ev.emit('connection.update', { connection: 'open' });
      }, 20);
      return secondFake.sock;
    },
  });

  try {
    const code = await rt.requestPairingCode('081234567890');
    assert.equal(code, 'PAIR-5150');
    assert.equal(rt.getInfo().connectionState, 'PAIRING_CODE_REQUIRED');

    // Simulate user entering code on phone -> Baileys updates creds + receives 515 restartRequired
    const activeCreds = capturedCreds as { registered?: boolean; me?: { id: string; name?: string } } | null;
    assert.ok(activeCreds);
    activeCreds.registered = true;
    activeCreds.me = { id: '6281234567890:1@s.whatsapp.net', name: 'Linked Owner' };
    firstFake.ev.emit('creds.update', activeCreds);
    firstFake.ev.emit('connection.update', {
      isNewLogin: true,
      connection: 'close',
      lastDisconnect: {
        error: Object.assign(new Error('Stream Errored (restart required)'), {
          output: { statusCode: DisconnectReason.restartRequired },
        }),
      },
    });

    // Wait for flushPendingCredsSave + 800ms restartRequired reconnect + openSocket('RECONNECT')
    const deadline = Date.now() + 3500;
    while (rt.getInfo().connectionState !== 'CONNECTED' && Date.now() < deadline) {
      await new Promise((r) => setTimeout(r, 40));
    }

    const finalInfo = rt.getInfo();
    assert.equal(attempt, 2);
    assert.equal(finalInfo.connectionState, 'CONNECTED');
    assert.equal(finalInfo.sessionExists, true);
    assert.equal(finalInfo.botOperational, true);
    assert.equal(finalInfo.connectedPhone, '6281234567890');

    // Verify creds.json was genuinely written on disk
    const diskCreds = JSON.parse(
      fs.readFileSync(path.join(dir, 'auth_info_baileys', 'creds.json'), 'utf8')
    ) as { registered?: boolean; me?: { id?: string } };
    assert.equal(diskCreds.registered, true);
    assert.ok(diskCreds.me?.id?.startsWith('6281234567890'));
  } finally {
    await rt.shutdown();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('Scenario 11: QR pairing remains intact and emits QR_REQUIRED normally', async () => {
  const dir = makeTempDir('cuyara-pair-qr-');
  const fake = createFakeBaileysSocket();
  const rt = new WhatsAppBotRuntime(dir, {
    botId: 'default',
    botLabel: 'QR Intact',
    createSocket: () => {
      setTimeout(() => {
        fake.ws.isOpen = true;
        fake.ev.emit('connection.update', { qr: '2@REAL_QR_PAYLOAD_TEST' });
      }, 20);
      return fake.sock;
    },
  });

  try {
    await rt.requestQrPairing(false);
    const deadline = Date.now() + 1000;
    while (rt.getInfo().connectionState !== 'QR_REQUIRED' && Date.now() < deadline) {
      await new Promise((r) => setTimeout(r, 20));
    }
    const info = rt.getInfo();
    assert.equal(info.connectionState, 'QR_REQUIRED');
    assert.equal(info.lastQrData, '2@REAL_QR_PAYLOAD_TEST');
    assert.equal(fake.pairingCalls.length, 0);
  } finally {
    await rt.shutdown();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('Scenario 12: existing registered session is preserved and never overwritten when requesting pairing code', async () => {
  const dir = makeTempDir('cuyara-pair-existing-');
  seedRegisteredCreds(dir, '6289988776655');
  let socketCreated = false;
  const rt = new WhatsAppBotRuntime(dir, {
    botId: 'default',
    botLabel: 'Existing Session',
    createSocket: () => {
      socketCreated = true;
      return createFakeBaileysSocket().sock;
    },
  });

  try {
    await assert.rejects(
      () => rt.requestPairingCode('6281234567890'),
      /Sesi WhatsApp sudah tersimpan/i
    );
    assert.equal(socketCreated, false);
    assert.equal(rt.hasSavedRegisteredSession(), true);
    const creds = JSON.parse(
      fs.readFileSync(path.join(dir, 'auth_info_baileys', 'creds.json'), 'utf8')
    ) as { me?: { id?: string }; registered?: boolean };
    assert.equal(creds.registered, true);
    assert.ok(creds.me?.id?.startsWith('6289988776655'));
  } finally {
    await rt.shutdown();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
