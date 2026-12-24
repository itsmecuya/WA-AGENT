import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import type { WAMessage, WASocket } from '@whiskeysockets/baileys';
import { MultiBotManager } from './multiBotManager.ts';
import type { RuntimeBackpressurePolicy } from './types.ts';
import { WhatsAppBotRuntime } from './whatsappRuntime.ts';

function makeTempDir(prefix: string): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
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
  lidMap?: Record<string, string | null>;
  onSendMessage?: (
    jid: string,
    payload: Record<string, unknown>,
    attemptCount: number
  ) => Promise<void> | void;
}) {
  const ev = new EventEmitter();
  const botPhone = options?.botPhone ?? '628111000999';
  const sentMessages: Array<{ jid: string; payload: Record<string, unknown> }> = [];
  const readKeys: Array<Record<string, unknown>> = [];
  let sendSeq = 0;

  const sock = {
    ev,
    user: { id: `${botPhone}:1@s.whatsapp.net`, name: 'CUYARA-TestBot' },
    ws: { isOpen: true, readyState: 1, close: () => undefined },
    signalRepository: options?.lidMap
      ? {
          lidMapping: {
            getPNForLID: async (lid: string) => options.lidMap?.[lid] ?? null,
          },
        }
      : undefined,
    sendPresenceUpdate: async () => undefined,
    readMessages: async (keys: Array<Record<string, unknown>>) => {
      readKeys.push(...keys);
    },
    fetchPrivacySettings: async () => ({
      last: 'contacts',
      online: 'match_last_seen',
      readreceipts: 'none',
      profile: 'all',
      status: 'contacts',
    }),
    sendMessage: async (jid: string, payload: Record<string, unknown>) => {
      sendSeq += 1;
      if (options?.onSendMessage) {
        await options.onSendMessage(jid, payload, sendSeq);
      }
      sentMessages.push({ jid, payload });
      return { key: { id: `BOT_OUT_${sendSeq}_${Date.now()}`, remoteJid: jid, fromMe: true } };
    },
    logout: async () => undefined,
    end: () => undefined,
  } as unknown as WASocket;

  return {
    sock,
    ev,
    sentMessages,
    readKeys,
    emitConnected: () => ev.emit('connection.update', { connection: 'open' }),
    emitUpsert: (messages: WAMessage[], type: 'notify' | 'append' = 'notify') => {
      ev.emit('messages.upsert', { type, messages });
    },
  };
}

async function waitForCondition(
  predicate: () => boolean,
  timeoutMs = 3000,
  stepMs = 15
): Promise<boolean> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() <= deadline) {
    if (predicate()) return true;
    await new Promise((r) => setTimeout(r, stepMs));
  }
  return predicate();
}

function makeCriticalBackpressure(): RuntimeBackpressurePolicy {
  return {
    level: 'CRITICAL',
    active: true,
    reason: 'test_pressure',
    pauseNonEssential: true,
    concurrencyCaps: { story: 1, media: 1, background: 1, aiReply: 1 },
    triggers: ['test_pressure'],
    evaluatedAtMs: Date.now(),
  };
}

function makeNormalBackpressure(): RuntimeBackpressurePolicy {
  return {
    level: 'NORMAL',
    active: false,
    reason: 'normal',
    pauseNonEssential: false,
    concurrencyCaps: { story: 3, media: 3, background: 4, aiReply: 3 },
    triggers: [],
    evaluatedAtMs: Date.now(),
  };
}

test('0. Idle runtime metrics use V8 heap limit so idle server stays NORMAL (never falsely CRITICAL)', async () => {
  const dir = makeTempDir('cuyara-rec-idle-bp-');
  let manager: MultiBotManager | null = null;
  try {
    manager = new MultiBotManager(dir);
    const intel = manager.getRuntimeIntelligence();
    // Pin host OS/CPU metrics deterministically so unit test asserts V8 heap limit behavior without host RAM flakiness.
    intel.setResourceOverrideForTests(() => ({
      cpuPercent: 10,
      eventLoopLagMs: 5,
      osFreeRamMb: 4096,
      osTotalRamMb: 8192,
    }));
    const policy = intel.evaluateBackpressure();
    const snap = intel.getSnapshot();
    assert.ok(
      snap.resources.heapTotalMb >= 256,
      `Expected effective heapTotalMb >= 256MB (V8 heap limit), got ${snap.resources.heapTotalMb}MB`
    );
    assert.equal(policy.level, 'NORMAL');
    assert.equal(policy.pauseNonEssential, false);
    assert.equal(snap.backpressure?.level, 'NORMAL');
    assert.equal(manager.getDefaultRuntime().getPowerThermalSnapshot().nonEssentialPaused, false);
  } finally {
    if (manager) await manager.shutdownAll();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('1 & 2. Real messages.upsert processes both priority and eligible non-priority stories, while respecting blacklist/whitelist filters', async () => {
  const dir = makeTempDir('cuyara-rec-story-ok-');
  let rt: WhatsAppBotRuntime | null = null;
  try {
    seedRegisteredCreds(dir, '628999000111');
    const harness = createHarnessSocket({ botPhone: '628999000111' });
    rt = new WhatsAppBotRuntime(dir, {
      botId: 'bot-story-ok',
      botLabel: 'Bot Story OK',
      networkConnectivityProbe: async () => true,
      createSocket: () => harness.sock,
    });
    rt.updateConfig({
      downloadMediaStatus: true,
      autoReadStatus: false,
      autoLikeStatus: false,
      priorityNumbers: ['628111222333'],
      blackList: ['628444555666'],
      whiteList: [],
    });

    const internal = rt as unknown as {
      storyHandler: {
        callbacks: { downloadMediaFn?: (m: WAMessage, s: WASocket) => Promise<Buffer> };
        getDeferredStoriesCount: () => number;
      };
    };
    const downloadedIds: string[] = [];
    internal.storyHandler.callbacks.downloadMediaFn = async (m) => {
      downloadedIds.push(m.key?.id || '');
      return Buffer.from(`STORY_BYTES_${m.key?.id || 'x'}`);
    };

    await rt.startBot();
    harness.emitConnected();
    await new Promise((r) => setTimeout(r, 25));

    // Emit batch containing: priority story, eligible non-priority story, and blacklisted non-priority story
    harness.emitUpsert([
      {
        key: {
          remoteJid: 'status@broadcast',
          id: 'STORY_NP_ELIGIBLE',
          fromMe: false,
          participant: '628222333444@s.whatsapp.net',
        },
        pushName: 'NonPrioritySender',
        messageTimestamp: 1765188001,
        message: { imageMessage: { mimetype: 'image/jpeg', caption: 'Promo Non-Prio' } },
      },
      {
        key: {
          remoteJid: 'status@broadcast',
          id: 'STORY_PRIO_1',
          fromMe: false,
          participant: '628111222333@s.whatsapp.net',
        },
        pushName: 'PrioSender',
        messageTimestamp: 1765188002,
        message: { imageMessage: { mimetype: 'image/jpeg', caption: 'Info Prioritas' } },
      },
      {
        key: {
          remoteJid: 'status@broadcast',
          id: 'STORY_BLACKLISTED',
          fromMe: false,
          participant: '628444555666@s.whatsapp.net',
        },
        pushName: 'BlacklistedSender',
        messageTimestamp: 1765188003,
        message: { imageMessage: { mimetype: 'image/jpeg', caption: 'Blocked' } },
      },
    ]);

    const done = await waitForCondition(
      () => downloadedIds.includes('STORY_NP_ELIGIBLE') && downloadedIds.includes('STORY_PRIO_1')
    );
    assert.equal(done, true, 'Both priority and non-priority eligible stories must download');
    await rt.drainBackgroundQueues(1500);

    assert.equal(downloadedIds.includes('STORY_BLACKLISTED'), false);
    assert.equal(internal.storyHandler.getDeferredStoriesCount(), 0);

    const mediaItems = rt.getCapturedMedia();
    assert.ok(mediaItems.some((m) => m.id === 'STORY_NP_ELIGIBLE' && m.forwardedToOwner));
    assert.ok(mediaItems.some((m) => m.id === 'STORY_PRIO_1' && m.forwardedToOwner));
    assert.equal(mediaItems.some((m) => m.id === 'STORY_BLACKLISTED'), false);

    // Priority story should be forwarded by both story downloader and priority monitor
    const ownerForwards = harness.sentMessages.filter((s) => s.jid === '628999000111@s.whatsapp.net');
    assert.ok(ownerForwards.some((s) => String(s.payload.caption || '').includes('Promo Non-Prio')));
    assert.ok(ownerForwards.some((s) => String(s.payload.caption || '').includes('Info Prioritas')));
  } finally {
    if (rt) await rt.shutdown();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('3. Non-priority story deferred under thermal/backpressure resumes automatically on recovery, never drops event, and bounds retries/cancellation', async () => {
  const dir = makeTempDir('cuyara-rec-story-defer-');
  let rt: WhatsAppBotRuntime | null = null;
  try {
    seedRegisteredCreds(dir, '628999000111');
    const harness = createHarnessSocket({ botPhone: '628999000111' });
    rt = new WhatsAppBotRuntime(dir, {
      botId: 'bot-story-defer',
      botLabel: 'Bot Story Defer',
      networkConnectivityProbe: async () => true,
      createSocket: () => harness.sock,
    });
    rt.updateConfig({
      downloadMediaStatus: true,
      autoReadStatus: false,
      autoLikeStatus: false,
      priorityNumbers: ['628111222333'],
    });

    const internal = rt as unknown as {
      storyHandler: {
        callbacks: {
          downloadMediaFn?: (m: WAMessage, s: WASocket) => Promise<Buffer>;
          deferredRetryDelayMs?: number;
        };
        getDeferredStoriesCount: () => number;
      };
    };
    const downloadedIds: string[] = [];
    internal.storyHandler.callbacks.downloadMediaFn = async (m) => {
      downloadedIds.push(m.key?.id || '');
      return Buffer.from(`RECOVERED_${m.key?.id || 'x'}`);
    };

    await rt.startBot();
    harness.emitConnected();
    await new Promise((r) => setTimeout(r, 25));

    // Apply CRITICAL backpressure -> non-priority story should defer, priority story must still run immediately
    rt.applyBackpressurePolicy(makeCriticalBackpressure());

    harness.emitUpsert([
      {
        key: {
          remoteJid: 'status@broadcast',
          id: 'DEFER_NP_1',
          fromMe: false,
          participant: '628555000111@s.whatsapp.net',
        },
        pushName: 'NonPrioDefer',
        messageTimestamp: 1765188100,
        message: { imageMessage: { mimetype: 'image/jpeg', caption: 'Deferred Story Media' } },
      },
      {
        key: {
          remoteJid: 'status@broadcast',
          id: 'BYPASS_PRIO_1',
          fromMe: false,
          participant: '628111222333@s.whatsapp.net',
        },
        pushName: 'VIPDeferBypass',
        messageTimestamp: 1765188101,
        message: { imageMessage: { mimetype: 'image/jpeg', caption: 'VIP Instant' } },
      },
    ]);

    const prioDone = await waitForCondition(
      () =>
        downloadedIds.includes('BYPASS_PRIO_1') &&
        internal.storyHandler.getDeferredStoriesCount() === 1
    );
    assert.equal(prioDone, true, 'Priority must finish while non-priority is parked in deferredStories');
    assert.equal(downloadedIds.includes('DEFER_NP_1'), false);

    // Recover backpressure to NORMAL -> deferred story must automatically resume & complete
    rt.applyBackpressurePolicy(makeNormalBackpressure());
    const resumedDone = await waitForCondition(
      () =>
        downloadedIds.includes('DEFER_NP_1') &&
        internal.storyHandler.getDeferredStoriesCount() === 0
    );
    assert.equal(resumedDone, true, 'Deferred non-priority story must resume & complete after recovery');
    await rt.drainBackgroundQueues(1500);

    const mediaItems = rt.getCapturedMedia();
    assert.ok(mediaItems.some((m) => m.id === 'DEFER_NP_1' && m.forwardedToOwner));

    // Re-emitting exact same msgId must be deduplicated cleanly (never downloaded twice)
    const countBeforeDup = downloadedIds.filter((id) => id === 'DEFER_NP_1').length;
    harness.emitUpsert([
      {
        key: {
          remoteJid: 'status@broadcast',
          id: 'DEFER_NP_1',
          fromMe: false,
          participant: '628555000111@s.whatsapp.net',
        },
        pushName: 'NonPrioDefer',
        messageTimestamp: 1765188100,
        message: { imageMessage: { mimetype: 'image/jpeg', caption: 'Deferred Story Media' } },
      },
    ]);
    await new Promise((r) => setTimeout(r, 80));
    assert.equal(downloadedIds.filter((id) => id === 'DEFER_NP_1').length, countBeforeDup);

    // Verify structured observability lifecycle logs
    const logs = rt.getLogs().map((l) => `[${l.severity}:${l.category}] ${l.message}`);
    assert.ok(logs.some((m) => /Event story diterima & masuk antrean.*DEFER_NP_1/.test(m)));
    assert.ok(
      logs.some((m) =>
        /Unduhan media story non-prioritas ditunda sementara.*DEFER_NP_1.*backpressure=CRITICAL/.test(m)
      )
    );
    assert.ok(logs.some((m) => /Story tertunda dilanjutkan kembali.*DEFER_NP_1/.test(m)));

    // Verify clean cancellation on stopBot() when a deferred entry is still pending
    rt.applyBackpressurePolicy(makeCriticalBackpressure());
    harness.emitUpsert([
      {
        key: {
          remoteJid: 'status@broadcast',
          id: 'DEFER_CANCEL_STOP',
          fromMe: false,
          participant: '628555000222@s.whatsapp.net',
        },
        pushName: 'CancelOnStop',
        messageTimestamp: 1765188200,
        message: { imageMessage: { mimetype: 'image/jpeg', caption: 'Should Cancel' } },
      },
    ]);
    const parked = await waitForCondition(() => internal.storyHandler.getDeferredStoriesCount() === 1);
    assert.equal(parked, true);
    await rt.stopBot();
    assert.equal(internal.storyHandler.getDeferredStoriesCount(), 0);

    // Also verify bounded retry expiry when thermal/backpressure stays active past maxDeferredRetries
    const internalRetry = rt as unknown as {
      storyHandler: {
        deferredRetryDelayMs: number;
        maxDeferredRetries: number;
        getDeferredStoriesCount: () => number;
      };
    };
    internalRetry.storyHandler.deferredRetryDelayMs = 15;
    internalRetry.storyHandler.maxDeferredRetries = 2;
    await rt.startBot();
    harness.emitConnected();
    await new Promise((r) => setTimeout(r, 25));
    rt.applyBackpressurePolicy(makeCriticalBackpressure());
    harness.emitUpsert([
      {
        key: {
          remoteJid: 'status@broadcast',
          id: 'DEFER_EXPIRE_1',
          fromMe: false,
          participant: '628555000333@s.whatsapp.net',
        },
        pushName: 'ExpireUser',
        messageTimestamp: 1765188210,
        message: { imageMessage: { mimetype: 'image/jpeg', caption: 'Should Expire' } },
      },
    ]);
    const expiredCleanly = await waitForCondition(
      () =>
        rt!
          .getLogs()
          .some((l) => /Story tertunda melebihi batas retry.*DEFER_EXPIRE_1/.test(l.message)),
      2000
    );
    assert.equal(expiredCleanly, true, 'Persistent deferral must expire safely at maxDeferredRetries');
    assert.equal(internalRetry.storyHandler.getDeferredStoriesCount(), 0);
  } finally {
    if (rt) await rt.shutdown();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('4 & 5. Real messages.upsert forwards private messages from BOTH priority and non-priority contacts (even with empty priorityNumbers and under backpressure), without logging message body', async () => {
  const dir = makeTempDir('cuyara-rec-pforward-ok-');
  let rt: WhatsAppBotRuntime | null = null;
  try {
    seedRegisteredCreds(dir, '628999000111');
    const harness = createHarnessSocket({ botPhone: '628999000111' });
    rt = new WhatsAppBotRuntime(dir, {
      botId: 'bot-pf-ok',
      botLabel: 'Bot PF OK',
      networkConnectivityProbe: async () => true,
      createSocket: () => harness.sock,
    });
    // First test with EMPTY priorityNumbers (the exact bug condition in production)
    rt.updateConfig({
      priorityNumbers: [],
      accessMode: 'PUBLIC',
    });

    rt.updatePrivateForwarderSettings({ enabled: true });
    rt.upsertPrivateForwarderDestination({
      label: 'Arsip Tujuan',
      mode: 'NUMBER',
      targetJid: '628777888999',
      enabled: true,
    });
    const rtInternal = rt as unknown as {
      privateChatForwarder: {
        callbacks: { downloadMediaFn?: (m: WAMessage, s: WASocket) => Promise<Buffer> };
      };
    };
    rtInternal.privateChatForwarder.callbacks.downloadMediaFn = async () =>
      Buffer.from('PRIVATE_IMG_BYTES');

    await rt.startBot();
    harness.emitConnected();
    await new Promise((r) => setTimeout(r, 60));
    harness.sentMessages.length = 0;

    // Apply CRITICAL backpressure while priorityNumbers is empty!
    rt.applyBackpressurePolicy(makeCriticalBackpressure());

    const secretBody = 'RAHASIA_KONTEN_PRIBADI_OTP_994421';
    harness.emitUpsert([
      {
        key: {
          id: 'PF_NP_TEXT_1',
          remoteJid: '628555111222@s.whatsapp.net',
          fromMe: false,
        },
        pushName: 'Pelanggan Biasa',
        messageTimestamp: 1765188300,
        message: { conversation: secretBody },
      },
      {
        key: {
          id: 'PF_NP_IMG_1',
          remoteJid: '628555111333@s.whatsapp.net',
          fromMe: false,
        },
        pushName: 'Pelanggan Foto',
        messageTimestamp: 1765188305,
        message: { imageMessage: { caption: 'Lampiran resi', mimetype: 'image/jpeg' } },
      },
    ]);

    const destMessages = () =>
      harness.sentMessages.filter((m) => m.jid === '628777888999@s.whatsapp.net');
    const npForwarded = await waitForCondition(() => destMessages().length === 2);
    assert.equal(
      npForwarded,
      true,
      'Non-priority private text & image must forward even with empty priorityNumbers and CRITICAL backpressure'
    );

    const forwardedText = String(destMessages()[0].payload.text || '');
    assert.match(forwardedText, /WA AGENT MESSAGE FORWARD/);
    assert.match(forwardedText, /\+628555111222/);
    assert.ok(forwardedText.includes(secretBody));

    const forwardedImg = destMessages()[1].payload;
    assert.ok(Buffer.isBuffer(forwardedImg.image));
    assert.match(String(forwardedImg.caption || ''), /Lampiran resi/);

    // Verify private message body is NEVER leaked into structured runtime logs
    const runtimeLogs = rt.getLogs().map((l) => l.message).join('\n');
    assert.equal(runtimeLogs.includes(secretBody), false, 'Private message content must never appear in logs');
    assert.equal(runtimeLogs.includes('Lampiran resi'), false, 'Private caption must never appear in logs');
    assert.match(runtimeLogs, /Event chat pribadi masuk antrean penerusan/);
    assert.match(runtimeLogs, /Forwarding chat pribadi dimulai/);
    assert.match(runtimeLogs, /berhasil diteruskan ke 1 tujuan/);

    // Now also configure priorityNumbers and send from priority contact
    rt.updateConfig({ priorityNumbers: ['628111000222'] });
    harness.emitUpsert([
      {
        key: {
          id: 'PF_PRIO_TEXT_1',
          remoteJid: '628111000222@s.whatsapp.net',
          fromMe: false,
        },
        pushName: 'VIP Contact',
        messageTimestamp: 1765188310,
        message: { conversation: 'Pesan VIP Penting' },
      },
    ]);
    const prioDone = await waitForCondition(
      () =>
        harness.sentMessages.some(
          (m) => m.jid === '628777888999@s.whatsapp.net' && String(m.payload.text || '').includes('Pesan VIP Penting')
        ) &&
        harness.sentMessages.some(
          (m) => m.jid === '628999000111@s.whatsapp.net' && String(m.payload.text || '').includes('PRIORITAS')
        )
    );
    assert.equal(prioDone, true, 'Priority private chat must forward through both forwarder & priority monitor');
  } finally {
    if (rt) await rt.shutdown();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('6. Disallowed/excluded contacts (PN, mapped @lid, disabled filter, empty destinations, disabled forwarder) must NOT forward', async () => {
  const dir = makeTempDir('cuyara-rec-pforward-block-');
  let rt: WhatsAppBotRuntime | null = null;
  try {
    seedRegisteredCreds(dir, '628999000111');
    const harness = createHarnessSocket({
      botPhone: '628999000111',
      lidMap: { '5544332211@lid': '628666777888@s.whatsapp.net' },
    });
    rt = new WhatsAppBotRuntime(dir, {
      botId: 'bot-pf-block',
      botLabel: 'Bot PF Block',
      networkConnectivityProbe: async () => true,
      createSocket: () => harness.sock,
    });
    rt.updateConfig({ priorityNumbers: [] });
    rt.updatePrivateForwarderSettings({
      enabled: true,
      excludedDigits: ['628666777888', '628444000111'],
      mediaFilter: { sticker: false },
    });
    rt.upsertPrivateForwarderDestination({
      label: 'Arsip',
      mode: 'NUMBER',
      targetJid: '628777888999',
      enabled: true,
    });

    await rt.startBot();
    harness.emitConnected();
    await new Promise((r) => setTimeout(r, 60));
    harness.sentMessages.length = 0;

    harness.emitUpsert([
      // Excluded direct PN
      {
        key: { id: 'BLK_PN', remoteJid: '628444000111@s.whatsapp.net', fromMe: false },
        message: { conversation: 'Blocked PN' },
      },
      // Excluded via @lid mapping
      {
        key: { id: 'BLK_LID', remoteJid: '5544332211@lid', fromMe: false },
        message: { conversation: 'Blocked LID' },
      },
      // Filtered media type (sticker disabled)
      {
        key: { id: 'BLK_STK', remoteJid: '628333222111@s.whatsapp.net', fromMe: false },
        message: { stickerMessage: { mimetype: 'image/webp' } },
      },
      // Group chat must never trigger private forwarder
      {
        key: {
          id: 'BLK_GRP',
          remoteJid: '120363000111222@g.us',
          participant: '628333222111@s.whatsapp.net',
          fromMe: false,
        },
        message: { conversation: 'Group message' },
      },
    ]);

    await new Promise((r) => setTimeout(r, 120));
    await rt.drainBackgroundQueues(1500);
    assert.equal(harness.sentMessages.length, 0);

    // Disable forwarder -> eligible contact also must NOT forward
    rt.updatePrivateForwarderSettings({ enabled: false });
    harness.emitUpsert([
      {
        key: { id: 'BLK_DISABLED', remoteJid: '628333222111@s.whatsapp.net', fromMe: false },
        message: { conversation: 'When disabled' },
      },
    ]);
    await new Promise((r) => setTimeout(r, 80));
    assert.equal(harness.sentMessages.length, 0);
  } finally {
    if (rt) await rt.shutdown();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('7. Transient delivery failures retry safely without double-caption/duplication, and permanent failures log errorCode without false SUCCESS or dedup poisoning', async () => {
  const dir = makeTempDir('cuyara-rec-pforward-retry-');
  let rt: WhatsAppBotRuntime | null = null;
  try {
    seedRegisteredCreds(dir, '628999000111');
    let mode: 'OFF' | 'TRANSIENT_TEXT' | 'TRANSIENT_AUDIO_PART2' | 'PERMANENT_FAIL' = 'OFF';
    let attemptCounter = 0;

    const harness = createHarnessSocket({
      botPhone: '628999000111',
      onSendMessage: async (jid, payload) => {
        if (jid !== '628777888999@s.whatsapp.net') return;
        attemptCounter += 1;
        if (mode === 'TRANSIENT_TEXT' && attemptCounter === 1) {
          const err = new Error('Socket ECONNRESET during forward') as Error & { code?: string };
          err.code = 'ECONNRESET';
          throw err;
        }
        if (mode === 'TRANSIENT_AUDIO_PART2' && payload.audio && attemptCounter === 2) {
          const err = new Error('ETIMEDOUT uploading audio') as Error & { code?: string };
          err.code = 'ETIMEDOUT';
          throw err;
        }
        if (mode === 'PERMANENT_FAIL') {
          const err = new Error('403 Forbidden: recipient blocked') as Error & { statusCode?: number };
          err.statusCode = 403;
          throw err;
        }
      },
    });

    rt = new WhatsAppBotRuntime(dir, {
      botId: 'bot-pf-retry',
      botLabel: 'Bot PF Retry',
      networkConnectivityProbe: async () => true,
      createSocket: () => harness.sock,
    });
    rt.updateConfig({ priorityNumbers: [] });
    rt.updatePrivateForwarderSettings({ enabled: true });
    rt.upsertPrivateForwarderDestination({
      label: 'Target Retry',
      mode: 'NUMBER',
      targetJid: '628777888999',
      enabled: true,
    });
    const rtRetryInternal = rt as unknown as {
      privateChatForwarder: {
        callbacks: {
          deliveryRetryDelayMs?: number;
          downloadMediaFn?: (m: WAMessage, s: WASocket) => Promise<Buffer>;
        };
        deliveryRetryDelayMs: number;
        processIncomingPrivateMessage: (
          sock: WASocket,
          msg: WAMessage
        ) => Promise<{ forwardedCount: number; skippedReason?: string }>;
      };
    };
    rtRetryInternal.privateChatForwarder.deliveryRetryDelayMs = 15;
    rtRetryInternal.privateChatForwarder.callbacks.downloadMediaFn = async () =>
      Buffer.from('AUDIO_OGG_BYTES');

    await rt.startBot();
    harness.emitConnected();
    await new Promise((r) => setTimeout(r, 60));
    harness.sentMessages.length = 0;

    // A) Transient failure on attempt 1 -> retry succeeds on attempt 2 -> duplicate event does NOT re-send
    mode = 'TRANSIENT_TEXT';
    attemptCounter = 0;
    const msgTransient: WAMessage = {
      key: { id: 'RETRY_TEXT_1', remoteJid: '628555444333@s.whatsapp.net', fromMe: false },
      pushName: 'RetryUser',
      messageTimestamp: 1765188400,
      message: { conversation: 'Coba retry text' },
    };
    harness.emitUpsert([msgTransient]);
    const okTransient = await waitForCondition(() => harness.sentMessages.length === 1);
    assert.equal(okTransient, true);
    assert.equal(attemptCounter, 2);

    // Re-emit same message ID -> deduplicated!
    harness.emitUpsert([msgTransient]);
    await new Promise((r) => setTimeout(r, 80));
    assert.equal(harness.sentMessages.length, 1, 'Duplicate msgId after successful forward must not re-send');

    // B) Audio 2-part forward: caption succeeds once, audio fails transiently once -> retry sends ONLY audio (no duplicate caption)
    mode = 'TRANSIENT_AUDIO_PART2';
    attemptCounter = 0;
    const beforeAudioLen = harness.sentMessages.length;
    harness.emitUpsert([
      {
        key: { id: 'RETRY_AUDIO_1', remoteJid: '628555444333@s.whatsapp.net', fromMe: false },
        pushName: 'RetryAudioUser',
        messageTimestamp: 1765188410,
        message: { audioMessage: { ptt: true, mimetype: 'audio/ogg; codecs=opus' } },
      },
    ]);
    const okAudio = await waitForCondition(
      () => harness.sentMessages.length === beforeAudioLen + 2
    );
    assert.equal(okAudio, true);
    assert.ok(typeof harness.sentMessages[beforeAudioLen].payload.text === 'string');
    assert.ok(Buffer.isBuffer(harness.sentMessages[beforeAudioLen + 1].payload.audio));

    // C) Permanent failure -> does NOT emit SUCCESS log, logs ERROR with errorCode=403, records FAILED, and does NOT poison dedup
    mode = 'PERMANENT_FAIL';
    attemptCounter = 0;
    const logLenBeforeFail = rt.getLogs().length;
    const permMsg: WAMessage = {
      key: { id: 'PERM_FAIL_1', remoteJid: '628555444333@s.whatsapp.net', fromMe: false },
      pushName: 'PermFailUser',
      messageTimestamp: 1765188420,
      message: { conversation: 'Should permanently fail' },
    };
    harness.emitUpsert([permMsg]);
    const permLogged = await waitForCondition(
      () =>
        rt!
          .getPrivateForwarderSnapshot()
          .logs.some((l) => l.msgId === 'PERM_FAIL_1' && l.status === 'FAILED')
    );
    assert.equal(permLogged, true);
    // Permanent error should NOT retry 3 times
    assert.equal(attemptCounter, 1);

    const newLogs = rt.getLogs().slice(0, Math.max(1, rt.getLogs().length - logLenBeforeFail));
    assert.equal(
      newLogs.some((l) => l.severity === 'SUCCESS' && l.message.includes('PERM_FAIL_1')),
      false,
      'Must never log SUCCESS when forwarding failed'
    );
    assert.ok(
      newLogs.some((l) => l.severity === 'ERROR' && /PERM_FAIL_1.*errorCode=403/.test(l.message)),
      'Failure log must include errorCode and cause'
    );

    // Because failed delivery did NOT poison PrivateChatForwarder's dedup registry,
    // re-invoking processIncomingPrivateMessage when destination recovers succeeds,
    // whereas RETRY_TEXT_1 remains deduplicated!
    mode = 'TRANSIENT_TEXT'; // succeeds on attempt 2, fails attempt 1
    attemptCounter = 0;
    const dupRetry = await rtRetryInternal.privateChatForwarder.processIncomingPrivateMessage(
      harness.sock,
      msgTransient
    );
    assert.equal(dupRetry.forwardedCount, 0, 'Succeeded msgId must remain deduplicated in forwarder');

    const sentBeforeRetryRecovered = harness.sentMessages.length;
    const retriedPerm = await rtRetryInternal.privateChatForwarder.processIncomingPrivateMessage(
      harness.sock,
      permMsg
    );
    assert.equal(retriedPerm.forwardedCount, 1, 'Failed forward must not permanently poison forwarder dedup');
    assert.equal(harness.sentMessages.length, sentBeforeRetryRecovered + 1);
  } finally {
    if (rt) await rt.shutdown();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('8. Multi-bot isolation: Bot A and Bot B keep Story Downloader and Private Chat Forwarder strictly isolated across messages.upsert', async () => {
  const dir = makeTempDir('cuyara-rec-multibot-');
  let manager: MultiBotManager | null = null;
  try {
    manager = new MultiBotManager(dir);
    const botBInfo = manager.addBot({ id: 'bot_b', label: 'Bot B' });
    const rtA = manager.getRuntime('default');
    const rtB = manager.getRuntime(botBInfo.id);

    seedRegisteredCreds(rtA.getStorageRootDir(), '628111000001');
    seedRegisteredCreds(rtB.getStorageRootDir(), '628222000002');

    const harnessA = createHarnessSocket({ botPhone: '628111000001' });
    const harnessB = createHarnessSocket({ botPhone: '628222000002' });

    const rtAInternal = rtA as unknown as {
      socketFactory: () => WASocket;
      networkConnectivityProbe: () => Promise<boolean>;
      storyHandler: { callbacks: { downloadMediaFn?: () => Promise<Buffer> } };
    };
    const rtBInternal = rtB as unknown as {
      socketFactory: () => WASocket;
      networkConnectivityProbe: () => Promise<boolean>;
      storyHandler: { callbacks: { downloadMediaFn?: () => Promise<Buffer> } };
    };

    rtAInternal.networkConnectivityProbe = async () => true;
    rtBInternal.networkConnectivityProbe = async () => true;
    rtAInternal.socketFactory = () => harnessA.sock;
    rtBInternal.socketFactory = () => harnessB.sock;

    let dlCountA = 0;
    let dlCountB = 0;
    rtAInternal.storyHandler.callbacks.downloadMediaFn = async () => {
      dlCountA += 1;
      return Buffer.from('BOT_A_STORY');
    };
    rtBInternal.storyHandler.callbacks.downloadMediaFn = async () => {
      dlCountB += 1;
      return Buffer.from('BOT_B_STORY');
    };

    // Bot A: story downloader ON, private forwarder ON -> 628888000001
    rtA.updateConfig({ downloadMediaStatus: true, autoReadStatus: false, autoLikeStatus: false, priorityNumbers: [] });
    rtA.updatePrivateForwarderSettings({ enabled: true });
    rtA.upsertPrivateForwarderDestination({
      label: 'Dest Bot A',
      mode: 'NUMBER',
      targetJid: '628888000001',
      enabled: true,
    });

    // Bot B: story downloader OFF, private forwarder OFF
    rtB.updateConfig({ downloadMediaStatus: false, autoReadStatus: false, autoLikeStatus: false, priorityNumbers: [] });
    rtB.updatePrivateForwarderSettings({ enabled: false });

    await Promise.all([rtA.startBot(), rtB.startBot()]);
    harnessA.emitConnected();
    harnessB.emitConnected();
    await new Promise((r) => setTimeout(r, 60));
    harnessA.sentMessages.length = 0;
    harnessB.sentMessages.length = 0;

    // Send private chat & story to Bot A
    harnessA.emitUpsert([
      {
        key: { id: 'MB_PF_A', remoteJid: '628555999001@s.whatsapp.net', fromMe: false },
        pushName: 'SenderForA',
        messageTimestamp: 1765188500,
        message: { conversation: 'Khusus Bot A' },
      },
      {
        key: {
          id: 'MB_ST_A',
          remoteJid: 'status@broadcast',
          fromMe: false,
          participant: '628555999001@s.whatsapp.net',
        },
        pushName: 'StoryForA',
        messageTimestamp: 1765188501,
        message: { imageMessage: { mimetype: 'image/jpeg', caption: 'Story Bot A' } },
      },
    ]);

    // Send private chat & story to Bot B (both features disabled on Bot B!)
    harnessB.emitUpsert([
      {
        key: { id: 'MB_PF_B', remoteJid: '628555999002@s.whatsapp.net', fromMe: false },
        pushName: 'SenderForB',
        messageTimestamp: 1765188502,
        message: { conversation: 'Khusus Bot B' },
      },
      {
        key: {
          id: 'MB_ST_B',
          remoteJid: 'status@broadcast',
          fromMe: false,
          participant: '628555999002@s.whatsapp.net',
        },
        pushName: 'StoryForB',
        messageTimestamp: 1765188503,
        message: { imageMessage: { mimetype: 'image/jpeg', caption: 'Story Bot B' } },
      },
    ]);

    const botADone = await waitForCondition(
      () =>
        dlCountA === 1 &&
        harnessA.sentMessages.some((m) => m.jid === '628888000001@s.whatsapp.net') &&
        harnessA.sentMessages.some((m) => m.jid === '628111000001@s.whatsapp.net')
    );
    assert.equal(botADone, true);
    await new Promise((r) => setTimeout(r, 80));

    // Bot B must NOT forward anything and must NOT download story media; Bot A must NOT see Bot B's messages
    assert.equal(dlCountB, 0);
    assert.equal(harnessB.sentMessages.length, 0);
    assert.equal(
      harnessA.sentMessages.some((m) => String(m.payload.text || '').includes('Khusus Bot B')),
      false
    );
    assert.equal(rtB.getPrivateForwarderSnapshot().logs.length, 0);
    assert.equal(rtB.getCapturedMedia().length, 0);
  } finally {
    if (manager) await manager.shutdownAll();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
