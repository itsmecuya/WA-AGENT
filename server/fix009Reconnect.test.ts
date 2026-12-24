import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import type { WASocket } from '@whiskeysockets/baileys';
import { startCuyaraServer } from '../server.ts';
import { MultiBotManager } from './multiBotManager.ts';
import { WhatsAppBotRuntime } from './whatsappRuntime.ts';

function makeTempDir(prefix: string): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function seedRegisteredCreds(rootDir: string, phone = '628123456789'): void {
  const authDir = path.join(rootDir, 'auth_info_baileys');
  fs.mkdirSync(authDir, { recursive: true });
  fs.writeFileSync(
    path.join(authDir, 'creds.json'),
    JSON.stringify({
      registered: true,
      me: { id: `${phone}:1@s.whatsapp.net`, name: 'CUYARA Test' },
    }),
    'utf8'
  );
}

async function withEnv(vars: Record<string, string | undefined>, fn: () => Promise<void>): Promise<void> {
  const prev = new Map<string, string | undefined>();
  for (const [k, v] of Object.entries(vars)) {
    prev.set(k, process.env[k]);
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
  try {
    await fn();
  } finally {
    for (const [k, v] of prev.entries()) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  }
}

test('FIX-009 Task B: runtime tracks desiredState vs runtimeState, preserves manual stop, and skips network recovery when stopped', async () => {
  const dir = makeTempDir('cuyara-f009-b1-');
  try {
    seedRegisteredCreds(dir);
    const rt = new WhatsAppBotRuntime(dir, { botId: 'default', botLabel: 'Default' });
    // Registered session without lifecycle file defaults to desiredState = STARTED
    assert.equal(rt.getDesiredState(), 'STARTED');
    assert.equal(rt.getRuntimeState(), 'STOPPED');
    assert.equal(rt.wasManuallyStopped(), false);

    // Explicit stop sets desiredState = STOPPED & persists across restart
    await rt.stopBot();
    assert.equal(rt.getDesiredState(), 'STOPPED');
    assert.equal(rt.getRuntimeState(), 'STOPPED');
    assert.equal(rt.wasManuallyStopped(), true);

    const outcome = await rt.recoverAfterNetworkChange();
    assert.equal(outcome, 'SKIPPED');

    await rt.shutdown();

    const rtReloaded = new WhatsAppBotRuntime(dir, { botId: 'default', botLabel: 'Default' });
    assert.equal(rtReloaded.getDesiredState(), 'STOPPED');
    assert.equal(rtReloaded.wasManuallyStopped(), true);
    assert.equal(await rtReloaded.recoverAfterNetworkChange(), 'SKIPPED');
    await rtReloaded.shutdown();
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('FIX-009 Task B: half-open socket probe triggers reconnect cleanly and deduplicates concurrent network recovery calls', async () => {
  const dir = makeTempDir('cuyara-f009-b2-');
  try {
    seedRegisteredCreds(dir);
    let probeHealthy = true;
    let probeCalls = 0;

    const rt = new WhatsAppBotRuntime(dir, {
      botId: 'default',
      botLabel: 'Probe Bot',
      socketHealthProbe: async () => {
        probeCalls += 1;
        await new Promise((r) => setTimeout(r, 20));
        return probeHealthy;
      },
    });

    let openCalls = 0;
    const rtInternal = rt as unknown as {
      connectionState: string;
      desiredState: string;
      stoppedByUser: boolean;
      activeSocket: WASocket | null;
      openSocket: (intent: string) => Promise<void>;
      computeReconnectDelayMs: (attempt: number, isRestartRequired?: boolean) => number;
    };

    const mockSock = {
      user: { id: '628123456789:1@s.whatsapp.net' },
      ev: { removeAllListeners: () => {} },
      end: () => {},
    } as unknown as WASocket;

    rtInternal.desiredState = 'STARTED';
    rtInternal.stoppedByUser = false;
    rtInternal.connectionState = 'CONNECTED';
    rtInternal.activeSocket = mockSock;
    rtInternal.openSocket = async () => {
      openCalls += 1;
      rtInternal.connectionState = 'RECONNECTING';
    };

    // Healthy connected socket stays HEALTHY without reconnecting
    assert.equal(await rt.recoverAfterNetworkChange(), 'HEALTHY');
    assert.equal(probeCalls, 1);
    assert.equal(openCalls, 0);

    // Half-open connected socket fails probe -> closes stale socket and reopens once even under concurrent calls
    probeHealthy = false;
    const [r1, r2, r3] = await Promise.all([
      rt.recoverAfterNetworkChange(),
      rt.recoverAfterNetworkChange(),
      rt.recoverAfterNetworkChange(),
    ]);
    assert.equal(r1, 'RECONNECTED');
    assert.equal(r2, 'RECONNECTED');
    assert.equal(r3, 'RECONNECTED');
    assert.equal(probeCalls, 2);
    assert.equal(openCalls, 1);

    // Verify bounded jittered backoff calculation stays within [1000, 60000]
    for (let attempt = 1; attempt <= 12; attempt++) {
      const delay = rtInternal.computeReconnectDelayMs(attempt, false);
      assert.ok(delay >= 1000 && delay <= 60_000, `Expected bounded delay at attempt ${attempt}, got ${delay}`);
    }
    assert.equal(rtInternal.computeReconnectDelayMs(5, true), 800);

    await rt.shutdown();
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('FIX-009 Task B: MultiBotManager reconnectEnabledBots isolates per-account recovery and skips stopped/disabled/logged-out accounts', async () => {
  const dir = makeTempDir('cuyara-f009-b3-');
  try {
    const manager = new MultiBotManager(dir);
    const botB = manager.addBot({ label: 'Bot B', id: 'bot_b' });
    const botC = manager.addBot({ label: 'Bot C', id: 'bot_c' });
    const botD = manager.addBot({ label: 'Bot D', id: 'bot_d' });

    const rtDefault = manager.getRuntime('default');
    const rtB = manager.getRuntime(botB.id);
    const rtC = manager.getRuntime(botC.id);
    const rtD = manager.getRuntime(botD.id);

    // Seed registered session on default, botB, botC (leave botD unregistered/logged out)
    seedRegisteredCreds(rtDefault.getStorageRootDir(), '628111111111');
    seedRegisteredCreds(rtB.getStorageRootDir(), '628222222222');
    seedRegisteredCreds(rtC.getStorageRootDir(), '628333333333');

    // default: STARTED & DISCONNECTED -> should recover
    let defaultOpened = 0;
    const defaultInternal = rtDefault as unknown as {
      desiredState: string;
      stoppedByUser: boolean;
      connectionState: string;
      openSocket: (intent: string) => Promise<void>;
    };
    defaultInternal.desiredState = 'STARTED';
    defaultInternal.stoppedByUser = false;
    defaultInternal.connectionState = 'DISCONNECTED';
    defaultInternal.openSocket = async () => {
      defaultOpened += 1;
    };

    // botB: manually stopped -> should skip
    await manager.stopBot(botB.id);

    // botC: STARTED but throws during recovery -> isolated, must not break default
    const cInternal = rtC as unknown as {
      desiredState: string;
      stoppedByUser: boolean;
      connectionState: string;
      openSocket: (intent: string) => Promise<void>;
    };
    cInternal.desiredState = 'STARTED';
    cInternal.stoppedByUser = false;
    cInternal.connectionState = 'DISCONNECTED';
    cInternal.openSocket = async () => {
      throw new Error('Simulated socket error on botC');
    };

    // botD: unregistered/LOGGED_OUT -> should skip
    assert.equal(rtD.hasSavedRegisteredSession(), false);

    const res = await manager.reconnectEnabledBots();
    assert.equal(defaultOpened, 1);
    assert.deepEqual(res.reconnectedIds, ['default']);
    assert.equal(res.skippedIds.includes(botB.id), true);
    assert.equal(res.skippedIds.includes(botC.id), true);
    assert.equal(res.skippedIds.includes(botD.id), true);

    await manager.shutdownAll();
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('FIX-009 Task B: POST /api/bots/network-recovered enforces auth when local token is missing/wrong and allows verified loopback local token', async () => {
  const dir = makeTempDir('cuyara-f009-b4-');
  const localToken = 'fix009-loopback-recovery-token';
  try {
    await withEnv(
      {
        CUYARA_ANDROID_LOCAL_RUNTIME: '1',
        CUYARA_LOCAL_OWNER_SECURITY: '0',
        CUYARA_REQUIRE_AUTH: 'true',
        CUYARA_LOCAL_RPC_TOKEN: localToken,
      },
      async () => {
        const handle = await startCuyaraServer({
          port: 0,
          host: '127.0.0.1',
          storageDir: dir,
          skipViteMiddleware: true,
        });
        try {
          const base = `http://127.0.0.1:${handle.port}`;

          // 1. Missing token -> 401
          const noAuthRes = await fetch(`${base}/api/bots/network-recovered`, {
            method: 'POST',
          });
          assert.equal(noAuthRes.status, 401);

          // 2. Wrong local token -> 401
          const wrongRes = await fetch(`${base}/api/bots/network-recovered`, {
            method: 'POST',
            headers: { 'x-cuyara-local-token': 'wrong-token' },
          });
          assert.equal(wrongRes.status, 401);

          // 3. Verified loopback local token -> 200 (even with auth enforced!)
          const okRes = await fetch(`${base}/api/bots/network-recovered`, {
            method: 'POST',
            headers: { 'x-cuyara-local-token': localToken },
          });
          assert.equal(okRes.status, 200);
          const json = (await okRes.json()) as {
            ok: boolean;
            reconnectedIds: string[];
            healthyIds?: string[];
            skippedIds: string[];
          };
          assert.equal(json.ok, true);
          assert.ok(Array.isArray(json.reconnectedIds));
          assert.ok(Array.isArray(json.skippedIds));
        } finally {
          await handle.close();
        }
      }
    );
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
