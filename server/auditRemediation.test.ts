import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { EventEmitter } from 'node:events';
import type { WAMessage, WASocket } from '@whiskeysockets/baileys';
import { startCuyaraServer } from '../server.ts';
import { AssetConfigManager } from './assetConfigManager.ts';
import { ConfigManager } from './configManager.ts';
import { ContactManager } from './contactManager.ts';
import { StructuredBotLogger } from './logger.ts';
import { PluginManager } from './pluginManager.ts';
import { StoryAndMediaHandler } from './storyHandler.ts';
import type { BotActivityStats } from './types.ts';
import { WhatsAppBotRuntime } from './whatsappRuntime.ts';

function makeTempDir(prefix: string): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function makeStats(): BotActivityStats {
  return {
    storiesRead: 0,
    storiesLiked: 0,
    mediaDownloaded: 0,
    groupKicks: 0,
    callsRejected: 0,
    viewOnceCaptured: 0,
    storiesPosted: 0,
    deletedCaptured: 0,
    editedCaptured: 0,
    messagesIn: 0,
    messagesOut: 0,
    stickersCreated: 0,
  };
}

function seedRegisteredCreds(workspaceDir: string, phone = '628111000999'): void {
  const authDir = path.join(workspaceDir, 'auth_info_baileys');
  fs.mkdirSync(authDir, { recursive: true });
  fs.writeFileSync(
    path.join(authDir, 'creds.json'),
    JSON.stringify({
      registered: true,
      me: { id: `${phone}:1@s.whatsapp.net`, name: 'TestBot' },
    }),
    'utf8'
  );
}

function createHarnessSocket(options?: {
  botPhone?: string;
  failSend?: boolean;
}) {
  const ev = new EventEmitter();
  const botPhone = options?.botPhone ?? '628111000999';
  const sentMessages: Array<{ jid: string; payload: Record<string, unknown> }> = [];
  let seq = 0;

  const sock = {
    ev,
    user: { id: `${botPhone}:1@s.whatsapp.net`, name: 'CUYARA-Audit' },
    ws: { isOpen: true, readyState: 1, close: () => undefined },
    sendPresenceUpdate: async () => undefined,
    readMessages: async () => undefined,
    sendMessage: async (jid: string, payload: Record<string, unknown>) => {
      if (options?.failSend) {
        throw new Error('ECONNRESET mock socket send failure');
      }
      seq += 1;
      sentMessages.push({ jid, payload });
      return { key: { id: `OUT_${seq}_${Date.now()}`, remoteJid: jid, fromMe: true } };
    },
    logout: async () => undefined,
    end: () => undefined,
  } as unknown as WASocket;

  return {
    sock,
    ev,
    sentMessages,
    emitConnected: () => ev.emit('connection.update', { connection: 'open' }),
    emitUpsert: (messages: WAMessage[]) => ev.emit('messages.upsert', { type: 'notify', messages }),
  };
}

async function waitFor(predicate: () => boolean, timeoutMs = 3500): Promise<boolean> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() <= deadline) {
    if (predicate()) return true;
    await new Promise((r) => setTimeout(r, 15));
  }
  return predicate();
}

async function withEnv(
  vars: Record<string, string | undefined>,
  fn: () => Promise<void>
): Promise<void> {
  const prev: Record<string, string | undefined> = {};
  for (const [k, v] of Object.entries(vars)) {
    prev[k] = process.env[k];
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
  try {
    await fn();
  } finally {
    for (const [k, v] of Object.entries(prev)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  }
}

test('HTTP asset local preview endpoint: enforces auth (401/403), rejects traversal (400), handles missing (404), and streams real local JPEG (200)', async () => {
  const dir = makeTempDir('cuyara-asset-http-');
  const localRpcToken = crypto.randomBytes(16).toString('hex');
  await withEnv(
    {
      CUYARA_ANDROID_LOCAL_RUNTIME: '1',
      CUYARA_LOCAL_OWNER_SECURITY: '1',
      CUYARA_REQUIRE_AUTH: 'true',
      CUYARA_LOCAL_RPC_TOKEN: localRpcToken,
      CUYARA_KEYSTORE_MASTER_KEY: crypto.randomBytes(32).toString('base64'),
    },
    async () => {
      const handle = await startCuyaraServer({
        port: 0,
        host: '127.0.0.1',
        storageDir: dir,
        skipViteMiddleware: true,
      });
      const base = `http://127.0.0.1:${handle.port}`;
      try {
        // Bootstrap owner auth account to exercise Bearer + mt ticket
        const bootRes = await fetch(`${base}/api/auth/bootstrap-admin`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-cuyara-local-token': localRpcToken,
          },
          body: JSON.stringify({
            username: 'owner_test',
            password: 'StrongPassword#123',
            displayName: 'Owner Test',
          }),
        });
        assert.equal(bootRes.status, 200);
        const bootJson = (await bootRes.json()) as { token: string };
        assert.ok(bootJson.token);

        // 1) Missing local RPC token -> 401
        const noLocalTokenRes = await fetch(`${base}/api/bot/assets/CUYARA_MENU_BANNER_URL/local`);
        assert.equal(noLocalTokenRes.status, 401);

        // 1b) Remote transport when Remote Control is disabled -> 403
        const remoteDisabledRes = await fetch(`${base}/api/bot/assets/CUYARA_MENU_BANNER_URL/local`, {
          headers: {
            'x-cuyara-local-token': localRpcToken,
            'x-cuyara-remote-token': 'cyr_disabled_probe_token',
          },
        });
        assert.equal(remoteDisabledRes.status, 403);

        // 2) Valid local RPC token WITHOUT user auth / media ticket -> 401
        const noUserAuthRes = await fetch(`${base}/api/bot/assets/CUYARA_MENU_BANNER_URL/local`, {
          headers: { 'x-cuyara-local-token': localRpcToken },
        });
        assert.equal(noUserAuthRes.status, 401);

        // 3) Invalid key / encoded path traversal attempts -> 400 (with valid auth)
        for (const badKey of ['%2e%2e%2fpasswd', '..%5csecret', 'CUYARA_MENU_BANNER_URL%2f..', 'UNKNOWN_ASSET_KEY']) {
          const badRes = await fetch(`${base}/api/bot/assets/${badKey}/local`, {
            headers: {
              'x-cuyara-local-token': localRpcToken,
              Authorization: `Bearer ${bootJson.token}`,
            },
          });
          assert.equal(badRes.status, 400, `Expected 400 for key=${badKey}`);
        }
        // Dot-segment URL normalization never leaks filesystem contents (400 or 404)
        for (const dotSeg of ['..', '%2e%2e']) {
          const dotSegRes = await fetch(`${base}/api/bot/assets/${dotSeg}/local`, {
            headers: {
              'x-cuyara-local-token': localRpcToken,
              Authorization: `Bearer ${bootJson.token}`,
            },
          });
          assert.ok(dotSegRes.status === 400 || dotSegRes.status === 404);
        }

        // 4) Authenticated media ticket (?mt= + ?lt=) streams exact local JPEG bytes -> 200
        const ticketRes = await fetch(`${base}/api/auth/media-ticket`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-cuyara-local-token': localRpcToken,
            Authorization: `Bearer ${bootJson.token}`,
          },
          body: JSON.stringify({ botId: 'default' }),
        });
        assert.equal(ticketRes.status, 200);
        const { ticket } = (await ticketRes.json()) as { ticket: string };
        assert.ok(ticket);

        const localRes = await fetch(
          `${base}/api/bot/assets/CUYARA_MENU_BANNER_URL/local?mt=${encodeURIComponent(ticket)}&lt=${encodeURIComponent(localRpcToken)}`
        );
        assert.equal(localRes.status, 200);
        assert.match(localRes.headers.get('content-type') || '', /^image\/jpeg/i);
        assert.equal(localRes.headers.get('x-content-type-options'), 'nosniff');
        const bodyBuf = Buffer.from(await localRes.arrayBuffer());
        const expectedBuf = handle.runtime.getAssetConfigManager().getLocalAssetBuffer('CUYARA_MENU_BANNER_URL')!.buffer;
        assert.equal(Buffer.compare(bodyBuf, expectedBuf), 0);

        // 5) Missing local asset on disk -> 404
        const origGetLocal = AssetConfigManager.prototype.getLocalAssetBuffer;
        AssetConfigManager.prototype.getLocalAssetBuffer = () => null;
        try {
          const missingRes = await fetch(
            `${base}/api/bot/assets/CUYARA_MENU_BANNER_URL/local?mt=${encodeURIComponent(ticket)}&lt=${encodeURIComponent(localRpcToken)}`
          );
          assert.equal(missingRes.status, 404);
        } finally {
          AssetConfigManager.prototype.getLocalAssetBuffer = origGetLocal;
        }
      } finally {
        await handle.close();
      }
    }
  );
  fs.rmSync(dir, { recursive: true, force: true });
});

test('GET /api/bot/logs returns newest entries first for empty, <limit, >limit, >500, and invalid limit values', async () => {
  const dir = makeTempDir('cuyara-logs-order-');
  await withEnv(
    {
      CUYARA_REQUIRE_AUTH: 'false',
      CUYARA_LOCAL_OWNER_SECURITY: '0',
      CUYARA_ANDROID_LOCAL_RUNTIME: '0',
    },
    async () => {
      const handle = await startCuyaraServer({
        port: 0,
        host: '127.0.0.1',
        storageDir: dir,
        skipViteMiddleware: true,
      });
      const base = `http://127.0.0.1:${handle.port}`;
      try {
        const logger = (handle.runtime as unknown as { logger: StructuredBotLogger }).logger;
        // Wait deterministically for background ESM plugin startup logs before clearing
        await waitFor(
          () => {
            const logs = logger.getAll();
            return (
              logs.some((l) => l.message.includes('example-greeter')) &&
              logs.some((l) => l.message.includes('store-vip-greeter'))
            );
          },
          4000
        );
        // Clear & verify empty (DELETE /api/bot/logs logs a clear-audit entry; also test empty logger state)
        await fetch(`${base}/api/bot/logs`, { method: 'DELETE' });
        logger.clear();
        const emptyRes = await fetch(`${base}/api/bot/logs?limit=10`);
        assert.equal(emptyRes.status, 200);
        const emptyArr = (await emptyRes.json()) as Array<{ message: string }>;
        assert.equal(emptyArr.length, 0);

        // Push 350 sequential logs; logger prepends newest at index 0 (buffer retains max 300)
        for (let i = 1; i <= 350; i += 1) {
          logger.push('INFO', 'SYSTEM', `LOG_SEQ_${String(i).padStart(4, '0')}`);
        }

        // Asking > stored count returns all 300 newest-first
        const storedRes = await fetch(`${base}/api/bot/logs?limit=999`);
        const stored = (await storedRes.json()) as Array<{ message: string }>;
        assert.equal(stored.length, 300);
        assert.equal(stored[0].message, 'LOG_SEQ_0350');
        assert.equal(stored[299].message, 'LOG_SEQ_0051');

        // Exact limit=5 returns 350..346
        const smallRes = await fetch(`${base}/api/bot/logs?limit=5`);
        const small = (await smallRes.json()) as Array<{ message: string }>;
        assert.deepEqual(
          small.map((l) => l.message),
          ['LOG_SEQ_0350', 'LOG_SEQ_0349', 'LOG_SEQ_0348', 'LOG_SEQ_0347', 'LOG_SEQ_0346']
        );

        // Invalid limit falls back to default 250 starting from newest
        const badLimitRes = await fetch(`${base}/api/bot/logs?limit=not-a-number`);
        const badLimit = (await badLimitRes.json()) as Array<{ message: string }>;
        assert.equal(badLimit.length, 250);
        assert.equal(badLimit[0].message, 'LOG_SEQ_0350');

        // Verify explicit >500 API cap when runtime supplies >500 logs
        const origGetLogs = handle.runtime.getLogs.bind(handle.runtime);
        handle.runtime.getLogs = () =>
          Array.from({ length: 550 }, (_, idx) => ({
            id: `syn_${550 - idx}`,
            timestampMs: 1765200000000 - idx,
            severity: 'INFO' as const,
            category: 'SYSTEM' as const,
            message: `SYN_NEW_${String(550 - idx).padStart(4, '0')}`,
          }));
        try {
          const cappedRes = await fetch(`${base}/api/bot/logs?limit=999`);
          const capped = (await cappedRes.json()) as Array<{ message: string }>;
          assert.equal(capped.length, 500);
          assert.equal(capped[0].message, 'SYN_NEW_0550');
          assert.equal(capped[499].message, 'SYN_NEW_0051');
        } finally {
          handle.runtime.getLogs = origGetLogs;
        }
      } finally {
        await handle.close();
      }
    }
  );
  fs.rmSync(dir, { recursive: true, force: true });
});

test('#menu & #fitur route through WhatsAppInteractiveUiManager with media/numbered fallback, real reply dispatch, and accurate messagesOut accounting', async () => {
  const dir = makeTempDir('cuyara-menu-ui-');
  let rt: WhatsAppBotRuntime | null = null;
  try {
    seedRegisteredCreds(dir, '628111000333');
    let shouldFailSend = false;
    const harness = createHarnessSocket({ botPhone: '628111000333' });
    const origSend = harness.sock.sendMessage;
    harness.sock.sendMessage = async (jid, payload) => {
      if (shouldFailSend) throw new Error('Network write failed');
      return origSend.call(harness.sock, jid, payload as never);
    };

    rt = new WhatsAppBotRuntime(dir, {
      botId: 'menu-ui-test',
      networkConnectivityProbe: async () => true,
      createSocket: () => harness.sock,
    });
    rt.updateConfig({ accessMode: 'PUBLIC' });
    await rt.startBot();
    harness.emitConnected();
    await new Promise((r) => setTimeout(r, 40));
    harness.sentMessages.length = 0;

    // 1) #menu sends offline banner + interactive card
    harness.emitUpsert([
      {
        key: { remoteJid: '628555111222@s.whatsapp.net', id: 'MENU_REQ_1', fromMe: false },
        pushName: 'UserMenu',
        messageTimestamp: 1765200100,
        message: { conversation: '#menu' },
      },
    ]);
    assert.equal(await waitFor(() => harness.sentMessages.length >= 1), true);
    const outCountAfterMenu = rt.getInfo().stats.messagesOut ?? 0;
    assert.ok(outCountAfterMenu >= 1);

    // 2) Replying "1" triggers real mapped command from interactive numbered cache
    const countBeforeNum = harness.sentMessages.length;
    harness.emitUpsert([
      {
        key: { remoteJid: '628555111222@s.whatsapp.net', id: 'MENU_NUM_1', fromMe: false },
        pushName: 'UserMenu',
        messageTimestamp: 1765200101,
        message: { conversation: '1' },
      },
    ]);
    assert.equal(await waitFor(() => harness.sentMessages.length > countBeforeNum), true);

    // 3) #fitur works too
    const countBeforeFitur = harness.sentMessages.length;
    harness.emitUpsert([
      {
        key: { remoteJid: '628555111222@s.whatsapp.net', id: 'FITUR_REQ_1', fromMe: false },
        pushName: 'UserMenu',
        messageTimestamp: 1765200102,
        message: { conversation: '#fitur' },
      },
    ]);
    assert.equal(await waitFor(() => harness.sentMessages.length > countBeforeFitur), true);

    // 4) When sendMessage throws, messagesOut must NOT falsely increment
    const outBeforeFail = rt.getInfo().stats.messagesOut ?? 0;
    shouldFailSend = true;
    harness.emitUpsert([
      {
        key: { remoteJid: '628555111222@s.whatsapp.net', id: 'MENU_FAIL_1', fromMe: false },
        pushName: 'UserMenu',
        messageTimestamp: 1765200103,
        message: { conversation: '#menu' },
      },
    ]);
    await new Promise((r) => setTimeout(r, 80));
    assert.equal(rt.getInfo().stats.messagesOut ?? 0, outBeforeFail);
  } finally {
    if (rt) await rt.shutdown();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('PluginManager.upsertScheduledTask enforces 10 MB decoded Base64 limit and rejects malformed payloads', () => {
  const dir = makeTempDir('cuyara-plugin-limit-');
  try {
    const logger = new StructuredBotLogger();
    const pm = new PluginManager(dir, logger, {
      patchStats: () => undefined,
      rememberSentId: () => undefined,
      postStory: async () => ({
        ok: true,
        accepted: true,
        isMock: true,
        message: 'ok',
        type: 'TEXT',
        postedAtMs: Date.now(),
        recipientCount: 0,
        commandPreview: '',
        summary: 'ok',
      }),
    });

    const baseTaskFields = {
      intervalMinutes: 60,
      quietHoursEnabled: false,
      quietStart: '22:00',
      quietEnd: '06:00',
      enabled: true,
    };

    // Reject oversized (>10 MB)
    const bigBuf = Buffer.alloc(10 * 1024 * 1024 + 64, 0x41);
    assert.throws(
      () =>
        pm.upsertScheduledTask({
          ...baseTaskFields,
          title: 'Oversized Task',
          targetJid: '6281234567890@s.whatsapp.net',
          messagePayload: 'Test',
          mediaBase64: bigBuf.toString('base64'),
          mediaFileName: 'huge.jpg',
          mediaMimeType: 'image/jpeg',
        }),
      /10 MB/i
    );

    // Reject invalid base64
    assert.throws(
      () =>
        pm.upsertScheduledTask({
          ...baseTaskFields,
          title: 'Invalid Base64 Task',
          targetJid: '6281234567890@s.whatsapp.net',
          messagePayload: 'Test',
          mediaBase64: '!!!not-valid-base64!!!',
          mediaFileName: 'bad.jpg',
          mediaMimeType: 'image/jpeg',
        }),
      /Base64/i
    );

    // Accept valid small base64 (with data URI prefix)
    const snap = pm.upsertScheduledTask({
      ...baseTaskFields,
      title: 'Valid Task',
      targetJid: '6281234567890@s.whatsapp.net',
      messagePayload: 'Halo',
      mediaBase64: `data:image/jpeg;base64,${Buffer.from([0xff, 0xd8, 0xff, 0xd9]).toString('base64')}`,
      mediaFileName: 'ok.jpg',
      mediaMimeType: 'image/jpeg',
    });
    assert.equal(snap.scheduledTasks.length, 1);
    assert.ok(snap.scheduledTasks[0].mediaRelativePath?.endsWith('_ok.jpg'));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('StoryAndMediaHandler persists deferred queue across shutdown/restart, resumes cleanly without duplicating SENT records, and survives backpressure cycles', async () => {
  const dir = makeTempDir('cuyara-story-persist-');
  try {
    const cfg = new ConfigManager(dir);
    cfg.update({ downloadMediaStatus: true, autoReadStatus: false, autoLikeStatus: false });
    const contacts = new ContactManager(dir);
    const logger = new StructuredBotLogger();

    let criticalActive = true;
    const harness1 = createHarnessSocket({ botPhone: '628111000444' });

    const handler1 = new StoryAndMediaHandler(dir, cfg, contacts, logger, {
      botId: 'persist-bot',
      getStats: makeStats,
      patchStats: () => undefined,
      rememberSentId: () => undefined,
      deferredRetryDelayMs: 5000,
      shouldDeferStoryMedia: ({ isPriority }) =>
        !isPriority && criticalActive ? { defer: true, reason: 'backpressure=CRITICAL' } : { defer: false },
      isSocketActive: () => true,
      getActiveSocket: () => harness1.sock,
      downloadMediaFn: async () => Buffer.from('PERSISTED_STORY_BYTES'),
    });

    await handler1.handleStatusMessage(harness1.sock, {
      key: {
        remoteJid: 'status@broadcast',
        id: 'ST_PERSIST_1',
        fromMe: false,
        participant: '628222333444@s.whatsapp.net',
      },
      pushName: 'PersistUser',
      messageTimestamp: 1765200200,
      message: {
        imageMessage: {
          mimetype: 'image/jpeg',
          caption: 'Offline queue',
          mediaKey: Uint8Array.from([1, 2, 3, 4]),
        },
      },
    });
    assert.equal(handler1.getDeferredStoriesCount(), 1);

    // Simulate process restart via dispose() -> queue must survive on disk
    handler1.dispose('Simulated restart');
    const queueFile = path.join(dir, 'story-deferred-queue.json');
    assert.equal(fs.existsSync(queueFile), true);

    // Restart with recovered backpressure -> resumes and forwards ONCE
    criticalActive = false;
    const harness2 = createHarnessSocket({ botPhone: '628111000444' });
    let dlCalls = 0;
    const handler2 = new StoryAndMediaHandler(dir, cfg, contacts, logger, {
      botId: 'persist-bot',
      getStats: makeStats,
      patchStats: () => undefined,
      rememberSentId: () => undefined,
      deferredRetryDelayMs: 50,
      shouldDeferStoryMedia: () => ({ defer: false }),
      isSocketActive: () => true,
      getActiveSocket: () => harness2.sock,
      downloadMediaFn: async (m) => {
        dlCalls += 1;
        assert.ok(m.message?.imageMessage?.mediaKey instanceof Uint8Array || Buffer.isBuffer(m.message?.imageMessage?.mediaKey));
        return Buffer.from('RECOVERED_BYTES');
      },
    });
    assert.equal(handler2.getDeferredStoriesCount(), 1);
    const resumed = await handler2.resumeDeferredStories('socket_reconnected', { ignoreBackoff: true });
    assert.equal(resumed, 1);
    assert.equal(dlCalls, 1);
    assert.equal(harness2.sentMessages.length, 1);
    assert.equal(handler2.getDeferredStoriesCount(), 0);

    // Reloading again after SENT must NEVER re-queue or duplicate
    handler2.dispose('Clean shutdown');
    const handler3 = new StoryAndMediaHandler(dir, cfg, contacts, logger, {
      botId: 'persist-bot',
      getStats: makeStats,
      patchStats: () => undefined,
      rememberSentId: () => undefined,
    });
    assert.equal(handler3.getDeferredStoriesCount(), 0);
    assert.equal(handler3.shouldSkipOrBlockIncomingStory('ST_PERSIST_1').skip, true);
    handler3.dispose();
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
