import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import type { WAMessage, WAMessageUpdate, WASocket } from '@whiskeysockets/baileys';
import { ConfigManager } from './configManager.ts';
import { ContactManager } from './contactManager.ts';
import { StructuredBotLogger } from './logger.ts';
import { StoryAndMediaHandler } from './storyHandler.ts';
import type { BotActivityStats, RuntimeBackpressurePolicy } from './types.ts';
import { WhatsAppBotRuntime } from './whatsappRuntime.ts';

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
  let sendSeq = 0;

  const sock = {
    ev,
    user: { id: `${botPhone}:1@s.whatsapp.net`, name: 'CUYARA-Story03' },
    ws: { isOpen: true, readyState: 1, close: () => undefined },
    signalRepository: options?.lidMap
      ? {
          lidMapping: {
            getPNForLID: async (lid: string) => options.lidMap?.[lid] ?? null,
          },
        }
      : undefined,
    sendPresenceUpdate: async () => undefined,
    readMessages: async () => undefined,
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
    emitConnected: () => ev.emit('connection.update', { connection: 'open' }),
    emitClose: (statusCode = 428) =>
      ev.emit('connection.update', {
        connection: 'close',
        lastDisconnect: { error: { output: { statusCode } } },
      }),
    emitUpsert: (messages: WAMessage[], type: 'notify' | 'append' = 'notify') => {
      ev.emit('messages.upsert', { type, messages });
    },
    emitUpdate: (updates: WAMessageUpdate[]) => {
      ev.emit('messages.update', updates);
    },
  };
}

async function waitForCondition(
  predicate: () => boolean,
  timeoutMs = 3500,
  stepMs = 15
): Promise<boolean> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() <= deadline) {
    if (predicate()) return true;
    await new Promise((r) => setTimeout(r, stepMs));
  }
  return predicate();
}

function makeBackpressure(level: 'NORMAL' | 'CRITICAL'): RuntimeBackpressurePolicy {
  return {
    level,
    active: level !== 'NORMAL',
    reason: level === 'NORMAL' ? 'normal' : 'test_critical_overload',
    pauseNonEssential: level !== 'NORMAL',
    concurrencyCaps:
      level === 'CRITICAL'
        ? { story: 1, media: 1, background: 1, aiReply: 1 }
        : { story: 3, media: 3, background: 4, aiReply: 3 },
    triggers: level === 'NORMAL' ? [] : ['test_critical_overload'],
    evaluatedAtMs: Date.now(),
  };
}

test('03-1 & 03-2. Non-priority story forwards once & priority story forwards EXACTLY ONCE (no double send)', async () => {
  const dir = makeTempDir('cuyara-03-prio-single-');
  let rt: WhatsAppBotRuntime | null = null;
  try {
    seedRegisteredCreds(dir, '628111000999');
    const harness = createHarnessSocket({ botPhone: '628111000999' });
    rt = new WhatsAppBotRuntime(dir, {
      botId: 'bot-03-main',
      botLabel: 'Bot 03 Main',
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
        callbacks: { downloadMediaFn?: (m: WAMessage, s: WASocket) => Promise<Buffer> };
      };
    };
    internal.storyHandler.callbacks.downloadMediaFn = async (m) =>
      Buffer.from(`BYTES_${m.key?.id}`);

    await rt.startBot();
    harness.emitConnected();
    await new Promise((r) => setTimeout(r, 20));

    harness.emitUpsert([
      {
        key: {
          remoteJid: 'status@broadcast',
          id: 'ST_NP_LIVE_01',
          fromMe: false,
          participant: '628555111222@s.whatsapp.net',
        },
        pushName: 'NonPrioritySender',
        messageTimestamp: 1765300001,
        message: { imageMessage: { mimetype: 'image/jpeg', caption: 'Non Prio Live Photo' } },
      },
      {
        key: {
          remoteJid: 'status@broadcast',
          id: 'ST_PRIO_LIVE_01',
          fromMe: false,
          participant: '628111222333@s.whatsapp.net',
        },
        pushName: 'PrioritySender',
        messageTimestamp: 1765300002,
        message: { imageMessage: { mimetype: 'image/jpeg', caption: 'Priority Live Photo' } },
      },
      {
        key: {
          remoteJid: 'status@broadcast',
          id: 'ST_PRIO_TXT_01',
          fromMe: false,
          participant: '628111222333@s.whatsapp.net',
        },
        pushName: 'PrioritySender',
        messageTimestamp: 1765300003,
        message: { extendedTextMessage: { text: 'Priority Live Text' } },
      },
    ]);

    const ok = await waitForCondition(
      () =>
        harness.sentMessages.filter((m) => String(m.payload.caption || '').includes('Non Prio Live Photo')).length === 1 &&
        harness.sentMessages.filter((m) => String(m.payload.caption || '').includes('Priority Live Photo')).length === 1 &&
        harness.sentMessages.filter((m) => String(m.payload.text || '').includes('Priority Live Text')).length === 1
    );
    assert.equal(ok, true, 'All 3 stories must forward');
    await new Promise((r) => setTimeout(r, 60));

    const npCount = harness.sentMessages.filter((m) =>
      String(m.payload.caption || '').includes('Non Prio Live Photo')
    ).length;
    const prioImgCount = harness.sentMessages.filter((m) =>
      String(m.payload.caption || '').includes('Priority Live Photo')
    ).length;
    const prioTxtCount = harness.sentMessages.filter((m) =>
      String(m.payload.text || '').includes('Priority Live Text')
    ).length;

    assert.equal(npCount, 1, 'Non-priority story must forward exactly once');
    assert.equal(prioImgCount, 1, 'Priority media story must NOT double-forward');
    assert.equal(prioTxtCount, 1, 'Priority text story must NOT double-forward');
    assert.equal(rt.getInfo().stats.priorityForwarded, 2, 'priorityForwarded stat increments once per priority story');

    // When downloadMediaStatus=false, priority story still forwards once via priority monitor
    rt.updateConfig({ downloadMediaStatus: false });
    harness.emitUpsert([
      {
        key: {
          remoteJid: 'status@broadcast',
          id: 'ST_PRIO_DLOFF_02',
          fromMe: false,
          participant: '628111222333@s.whatsapp.net',
        },
        pushName: 'PrioritySender',
        messageTimestamp: 1765300004,
        message: { extendedTextMessage: { text: 'Priority DL Off Text' } },
      },
    ]);
    const okOff = await waitForCondition(
      () => harness.sentMessages.filter((m) => String(m.payload.text || '').includes('Priority DL Off Text')).length === 1
    );
    assert.equal(okOff, true, 'Priority story still forwards once when downloadMediaStatus=false');
    await new Promise((r) => setTimeout(r, 40));
    assert.equal(
      harness.sentMessages.filter((m) => String(m.payload.text || '').includes('Priority DL Off Text')).length,
      1
    );
  } finally {
    if (rt) await rt.shutdown();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('03-3, 03-4 & 03-5. Deduplicates upsert+update, duplicate upsert, and @lid <-> @s.whatsapp.net + remoteJidAlt aliases', async () => {
  const dir = makeTempDir('cuyara-03-dedup-lid-');
  let rt: WhatsAppBotRuntime | null = null;
  try {
    seedRegisteredCreds(dir, '628111000999');
    const harness = createHarnessSocket({
      botPhone: '628111000999',
      lidMap: {
        '77889900@lid': '628555222333@s.whatsapp.net',
      },
    });
    rt = new WhatsAppBotRuntime(dir, {
      botId: 'bot-03-dedup',
      botLabel: 'Bot 03 Dedup',
      networkConnectivityProbe: async () => true,
      createSocket: () => harness.sock,
    });
    rt.updateConfig({
      downloadMediaStatus: true,
      autoReadStatus: false,
      autoLikeStatus: false,
      priorityNumbers: ['628999888777'],
      whiteList: ['628555222333'],
    });
    const internal = rt as unknown as {
      storyHandler: {
        callbacks: { downloadMediaFn?: (m: WAMessage, s: WASocket) => Promise<Buffer> };
      };
    };
    internal.storyHandler.callbacks.downloadMediaFn = async (m) => Buffer.from(`B_${m.key?.id}`);

    await rt.startBot();
    harness.emitConnected();
    await new Promise((r) => setTimeout(r, 20));

    // A) Same story arriving via messages.upsert + messages.update + duplicate messages.upsert
    harness.emitUpsert([
      {
        key: {
          remoteJid: 'status@broadcast',
          id: 'ST_UPSERT_UPD_01',
          fromMe: false,
          participant: '628999888777@s.whatsapp.net',
        },
        pushName: 'VIP1',
        messageTimestamp: 1765300010,
        message: { imageMessage: { mimetype: 'image/jpeg', caption: 'Single Upsert+Update' } },
      },
    ]);
    harness.emitUpdate([
      {
        key: {
          remoteJid: 'status@broadcast',
          id: 'ST_UPSERT_UPD_01',
          fromMe: false,
          participant: '628999888777@s.whatsapp.net',
        },
        update: {
          message: { imageMessage: { mimetype: 'image/jpeg', caption: 'Single Upsert+Update' } },
        },
      },
    ]);
    harness.emitUpsert([
      {
        key: {
          remoteJid: 'status@broadcast',
          id: 'ST_UPSERT_UPD_01',
          fromMe: false,
          participant: '628999888777@s.whatsapp.net',
        },
        pushName: 'VIP1',
        messageTimestamp: 1765300010,
        message: { imageMessage: { mimetype: 'image/jpeg', caption: 'Single Upsert+Update' } },
      },
    ]);

    // B) Non-priority @lid mapped via Baileys lidMapping, followed by PN alias + remoteJidAlt story
    harness.emitUpsert([
      {
        key: {
          remoteJid: 'status@broadcast',
          id: 'ST_LID_DEDUP_01',
          fromMe: false,
          participant: '77889900@lid',
        },
        pushName: 'LidUser',
        messageTimestamp: 1765300011,
        message: { imageMessage: { mimetype: 'image/jpeg', caption: 'LID NonPrio Once' } },
      },
    ]);
    await waitForCondition(
      () => harness.sentMessages.filter((m) => String(m.payload.caption || '').includes('LID NonPrio Once')).length === 1
    );
    harness.emitUpsert([
      {
        key: {
          remoteJid: 'status@broadcast',
          id: 'ST_LID_DEDUP_01',
          fromMe: false,
          participant: '628555222333@s.whatsapp.net',
        },
        pushName: 'LidUser',
        messageTimestamp: 1765300011,
        message: { imageMessage: { mimetype: 'image/jpeg', caption: 'LID NonPrio Once' } },
      },
    ]);

    // C) Baileys 7.0.2 remoteJidAlt carries PN while participant holds @lid
    harness.emitUpsert([
      {
        key: {
          remoteJid: 'status@broadcast',
          id: 'ST_ALT_NP_01',
          fromMe: false,
          participant: '99112233@lid',
          remoteJidAlt: '628555222333@s.whatsapp.net',
        },
        pushName: 'RemoteAltUser',
        messageTimestamp: 1765300012,
        message: { imageMessage: { mimetype: 'image/jpeg', caption: 'RemoteJidAlt Whitelisted' } },
      },
    ]);

    const ok = await waitForCondition(
      () =>
        harness.sentMessages.filter((m) => String(m.payload.caption || '').includes('Single Upsert+Update')).length === 1 &&
        harness.sentMessages.filter((m) => String(m.payload.caption || '').includes('RemoteJidAlt Whitelisted')).length === 1
    );
    assert.equal(ok, true);
    await new Promise((r) => setTimeout(r, 60));

    assert.equal(
      harness.sentMessages.filter((m) => String(m.payload.caption || '').includes('Single Upsert+Update')).length,
      1
    );
    assert.equal(
      harness.sentMessages.filter((m) => String(m.payload.caption || '').includes('LID NonPrio Once')).length,
      1
    );
    assert.equal(
      harness.sentMessages.filter((m) => String(m.payload.caption || '').includes('RemoteJidAlt Whitelisted')).length,
      1
    );
  } finally {
    if (rt) await rt.shutdown();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('03-6. Undecrypted stub in messages.upsert does NOT block subsequent decrypted messages.update for both non-priority and priority', async () => {
  const dir = makeTempDir('cuyara-03-stub-decrypt-');
  let rt: WhatsAppBotRuntime | null = null;
  try {
    seedRegisteredCreds(dir, '628111000999');
    const harness = createHarnessSocket({ botPhone: '628111000999' });
    rt = new WhatsAppBotRuntime(dir, {
      botId: 'bot-03-stub',
      botLabel: 'Bot 03 Stub',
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
        callbacks: { downloadMediaFn?: (m: WAMessage, s: WASocket) => Promise<Buffer> };
      };
    };
    internal.storyHandler.callbacks.downloadMediaFn = async (m) => Buffer.from(`DEC_${m.key?.id}`);

    await rt.startBot();
    harness.emitConnected();
    await new Promise((r) => setTimeout(r, 30));
    harness.sentMessages.length = 0;

    // Stub 1: empty msg.message for non-priority story, stub 2: senderKeyDistributionMessage-only for priority story
    harness.emitUpsert([
      {
        key: {
          remoteJid: 'status@broadcast',
          id: 'ST_NP_STUB_01',
          fromMe: false,
          participant: '628555444333@s.whatsapp.net',
        },
        messageStubType: 2,
      } as unknown as WAMessage,
      {
        key: {
          remoteJid: 'status@broadcast',
          id: 'ST_PRIO_STUB_01',
          fromMe: false,
          participant: '628111222333@s.whatsapp.net',
        },
        message: { senderKeyDistributionMessage: { groupId: 'status@broadcast' } },
      } as unknown as WAMessage,
    ]);

    await new Promise((r) => setTimeout(r, 25));
    assert.equal(harness.sentMessages.length, 0, 'Stubs alone must not forward');

    // Now decrypted payload arrives via messages.update
    harness.emitUpdate([
      {
        key: {
          remoteJid: 'status@broadcast',
          id: 'ST_NP_STUB_01',
          fromMe: false,
          participant: '628555444333@s.whatsapp.net',
        },
        update: {
          pushName: 'NonPrioRecovered',
          messageTimestamp: 1765300020,
          message: { imageMessage: { mimetype: 'image/jpeg', caption: 'Recovered NonPrio Stub' } },
        },
      },
      {
        key: {
          remoteJid: 'status@broadcast',
          id: 'ST_PRIO_STUB_01',
          fromMe: false,
          participant: '628111222333@s.whatsapp.net',
        },
        update: {
          pushName: 'PrioRecovered',
          messageTimestamp: 1765300021,
          message: { imageMessage: { mimetype: 'image/jpeg', caption: 'Recovered Prio Stub' } },
        },
      },
    ]);

    const ok = await waitForCondition(
      () =>
        harness.sentMessages.filter((m) => String(m.payload.caption || '').includes('Recovered NonPrio Stub')).length === 1 &&
        harness.sentMessages.filter((m) => String(m.payload.caption || '').includes('Recovered Prio Stub')).length === 1
    );
    assert.equal(ok, true, 'Both decrypted stories must forward after stub recovery');
    await new Promise((r) => setTimeout(r, 50));

    assert.equal(
      harness.sentMessages.filter((m) => String(m.payload.caption || '').includes('Recovered NonPrio Stub')).length,
      1
    );
    assert.equal(
      harness.sentMessages.filter((m) => String(m.payload.caption || '').includes('Recovered Prio Stub')).length,
      1
    );
    const logs = rt.getLogs().map((l) => l.message).join('\n');
    assert.match(logs, /\[STORY_DECRYPTION_PENDING\]/);
    assert.match(logs, /\[STORY_DECRYPTION_READY\]/);
  } finally {
    if (rt) await rt.shutdown();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('03-7, 03-8 & 03-11. Failure states (transient ECONNRESET, ambiguous ETIMEDOUT no-blind-retry, permanent 403), parallel race lock, and restart persistence', async () => {
  const dir = makeTempDir('cuyara-03-failures-lock-');
  try {
    const cfg = new ConfigManager(dir);
    cfg.update({
      downloadMediaStatus: true,
      autoReadStatus: false,
      autoLikeStatus: false,
      priorityNumbers: [],
    });
    const contactManager = new ContactManager(dir);
    const logger = new StructuredBotLogger();

    let mode: 'AMBIGUOUS' | 'PERMANENT' | 'TRANSIENT_RECOVER' | 'PARALLEL_SLOW' = 'AMBIGUOUS';
    let sendCount = 0;
    let transientFirst = true;

    const harness = createHarnessSocket({
      botPhone: '628111000999',
      onSendMessage: async () => {
        sendCount += 1;
        if (mode === 'AMBIGUOUS') {
          const err = new Error('ETIMEDOUT ACK response lost') as Error & { code?: string };
          err.code = 'ETIMEDOUT';
          throw err;
        }
        if (mode === 'PERMANENT') {
          const err = new Error('403 Forbidden target') as Error & { statusCode?: number };
          err.statusCode = 403;
          throw err;
        }
        if (mode === 'TRANSIENT_RECOVER' && transientFirst) {
          transientFirst = false;
          const err = new Error('ECONNRESET temp socket') as Error & { code?: string };
          err.code = 'ECONNRESET';
          throw err;
        }
        if (mode === 'PARALLEL_SLOW') {
          await new Promise((r) => setTimeout(r, 40));
        }
      },
    });

    const handler = new StoryAndMediaHandler(dir, cfg, contactManager, logger, {
      botId: 'bot-03-state',
      getStats: makeStats,
      patchStats: () => undefined,
      rememberSentId: () => undefined,
      forwardRetryDelayMs: 10,
      maxForwardAttempts: 2,
      downloadMediaFn: async (m) => Buffer.from(`DATA_${m.key?.id}`),
    });

    // A) Ambiguous error: must NOT retry blindly and must NOT mark SENT; subsequent event blocked
    mode = 'AMBIGUOUS';
    sendCount = 0;
    await handler.handleStatusMessage(harness.sock, {
      key: { remoteJid: 'status@broadcast', id: 'ST_AMBIG_01', fromMe: false, participant: '628555000111@s.whatsapp.net' },
      pushName: 'AmbigSender',
      messageTimestamp: 1765300030,
      message: { imageMessage: { mimetype: 'image/jpeg', caption: 'Ambiguous Send' } },
    } as unknown as WAMessage);
    assert.equal(sendCount, 1, 'Ambiguous ETIMEDOUT must NOT trigger automatic retry');
    assert.equal(handler.getStoryLifecycleState('ST_AMBIG_01'), 'RETRYABLE_FAILURE');

    await handler.handleStatusMessage(harness.sock, {
      key: { remoteJid: 'status@broadcast', id: 'ST_AMBIG_01', fromMe: false, participant: '628555000111@s.whatsapp.net' },
      pushName: 'AmbigSender',
      messageTimestamp: 1765300030,
      message: { imageMessage: { mimetype: 'image/jpeg', caption: 'Ambiguous Send' } },
    } as unknown as WAMessage);
    assert.equal(sendCount, 1, 'Duplicate replay after ambiguous send must stay blocked');

    // B) Permanent error (403)
    mode = 'PERMANENT';
    await handler.handleStatusMessage(harness.sock, {
      key: { remoteJid: 'status@broadcast', id: 'ST_PERM_01', fromMe: false, participant: '628555000111@s.whatsapp.net' },
      pushName: 'PermSender',
      messageTimestamp: 1765300031,
      message: { imageMessage: { mimetype: 'image/jpeg', caption: 'Permanent Error' } },
    } as unknown as WAMessage);
    assert.equal(handler.getStoryLifecycleState('ST_PERM_01'), 'PERMANENT_FAILURE');

    // C) Transient ECONNRESET recovers to SENT on retry
    mode = 'TRANSIENT_RECOVER';
    await handler.handleStatusMessage(harness.sock, {
      key: { remoteJid: 'status@broadcast', id: 'ST_TRANS_01', fromMe: false, participant: '628555000111@s.whatsapp.net' },
      pushName: 'TransSender',
      messageTimestamp: 1765300032,
      message: { imageMessage: { mimetype: 'image/jpeg', caption: 'Transient Recovery' } },
    } as unknown as WAMessage);
    assert.equal(handler.getStoryLifecycleState('ST_TRANS_01'), 'SENT');

    // D) Parallel workers + resumeDeferredStories race for the same msgId -> strictly 1 send
    mode = 'PARALLEL_SLOW';
    sendCount = 0;
    const parallelMsg = {
      key: { remoteJid: 'status@broadcast', id: 'ST_RACE_01', fromMe: false, participant: '628555000111@s.whatsapp.net' },
      pushName: 'RaceSender',
      messageTimestamp: 1765300033,
      message: { imageMessage: { mimetype: 'image/jpeg', caption: 'Race Lock Story' } },
    } as unknown as WAMessage;
    await Promise.all([
      handler.handleStatusMessage(harness.sock, parallelMsg, { source: 'worker_1' }),
      handler.handleStatusMessage(harness.sock, parallelMsg, { source: 'worker_2' }),
      handler.resumeDeferredStories('race_trigger'),
    ]);
    assert.equal(sendCount, 1, 'Parallel workers must forward strictly once due to atomic lock');
    assert.equal(handler.getStoryLifecycleState('ST_RACE_01'), 'SENT');

    // E) Restart persistence: new handler instance on same dir must keep SENT & ambiguous blocked
    const handlerRestarted = new StoryAndMediaHandler(dir, cfg, contactManager, logger, {
      botId: 'bot-03-state',
      getStats: makeStats,
      patchStats: () => undefined,
      rememberSentId: () => undefined,
      downloadMediaFn: async () => Buffer.from('NEW_BYTES'),
    });
    const beforeRestartSent = harness.sentMessages.length;
    await handlerRestarted.handleStatusMessage(harness.sock, parallelMsg, { source: 'post_restart' });
    await handlerRestarted.handleStatusMessage(harness.sock, {
      key: { remoteJid: 'status@broadcast', id: 'ST_AMBIG_01', fromMe: false, participant: '628555000111@s.whatsapp.net' },
      pushName: 'AmbigSender',
      messageTimestamp: 1765300030,
      message: { imageMessage: { mimetype: 'image/jpeg', caption: 'Ambiguous Send' } },
    } as unknown as WAMessage);
    assert.equal(harness.sentMessages.length, beforeRestartSent, 'Restarted bot must not re-forward SENT or ambiguous stories');

    const logs = logger.getAll().map((l) => l.message).join('\n');
    assert.match(logs, /\[STORY_FORWARD_AMBIGUOUS\]/);
    assert.match(logs, /\[STORY_FORWARD_LOCK_ACQUIRED\]/);
    assert.match(logs, /\[STORY_FORWARD_DUPLICATE_BLOCKED\]/);
    assert.match(logs, /\[STORY_RETRY_SCHEDULED\]/);
    assert.match(logs, /\[STORY_FORWARD_FAILED\]/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('03-9 & 03-10. Deferred non-priority story survives socket disconnect/reconnect & multi-bot state remains isolated', async () => {
  const dirA = makeTempDir('cuyara-03-reconn-a-');
  const dirB = makeTempDir('cuyara-03-reconn-b-');
  let rtA: WhatsAppBotRuntime | null = null;
  let rtB: WhatsAppBotRuntime | null = null;
  try {
    seedRegisteredCreds(dirA, '628111000111');
    seedRegisteredCreds(dirB, '628111000222');

    let socketSeqA = 0;
    const hA1 = createHarnessSocket({ botPhone: '628111000111' });
    const hA2 = createHarnessSocket({ botPhone: '628111000111' });
    const hB = createHarnessSocket({ botPhone: '628111000222' });

    rtA = new WhatsAppBotRuntime(dirA, {
      botId: 'bot-A-isolated',
      botLabel: 'Bot A',
      networkConnectivityProbe: async () => true,
      createSocket: () => {
        socketSeqA += 1;
        return socketSeqA === 1 ? hA1.sock : hA2.sock;
      },
    });
    rtB = new WhatsAppBotRuntime(dirB, {
      botId: 'bot-B-isolated',
      botLabel: 'Bot B',
      networkConnectivityProbe: async () => true,
      createSocket: () => hB.sock,
    });

    rtA.updateConfig({ downloadMediaStatus: true, autoReadStatus: false, autoLikeStatus: false });
    rtB.updateConfig({ downloadMediaStatus: true, autoReadStatus: false, autoLikeStatus: false });

    const internalA = rtA as unknown as {
      storyHandler: {
        callbacks: { downloadMediaFn?: (m: WAMessage, s: WASocket) => Promise<Buffer>; deferredRetryDelayMs?: number };
        getDeferredStoriesCount: () => number;
      };
      finalizeConnectionOpen: (sock: WASocket, epoch: number, intent: 'AUTO' | 'RECONNECT') => void;
      socketEpoch: number;
      activeSocket: WASocket | null;
      bindSocketEventHandlers: (sock: WASocket, epoch: number, intent: 'AUTO' | 'RECONNECT', saveCreds: () => Promise<void>) => void;
    };
    const internalB = rtB as unknown as {
      storyHandler: {
        callbacks: { downloadMediaFn?: (m: WAMessage, s: WASocket) => Promise<Buffer> };
      };
    };
    internalA.storyHandler.callbacks.deferredRetryDelayMs = 40;
    internalA.storyHandler.callbacks.downloadMediaFn = async (m) => Buffer.from(`A_${m.key?.id}`);
    internalB.storyHandler.callbacks.downloadMediaFn = async (m) => Buffer.from(`B_${m.key?.id}`);

    await rtA.startBot();
    hA1.emitConnected();
    await rtB.startBot();
    hB.emitConnected();
    await new Promise((r) => setTimeout(r, 30));
    hA1.sentMessages.length = 0;
    hB.sentMessages.length = 0;

    // Defer non-priority story on Bot A under CRITICAL backpressure
    rtA.applyBackpressurePolicy(makeBackpressure('CRITICAL'));
    hA1.emitUpsert([
      {
        key: {
          remoteJid: 'status@broadcast',
          id: 'ST_RECONN_DEFER_01',
          fromMe: false,
          participant: '628555777888@s.whatsapp.net',
        },
        pushName: 'DeferReconnUser',
        messageTimestamp: 1765300040,
        message: { imageMessage: { mimetype: 'image/jpeg', caption: 'Survives Reconnect' } },
      },
    ]);

    const deferredReady = await waitForCondition(
      () => internalA.storyHandler.getDeferredStoriesCount() === 1
    );
    assert.equal(deferredReady, true, 'Story must be parked in deferredStories');

    // Simulate disconnect and reconnect onto a fresh socket hA2, then recover backpressure
    hA1.emitClose(428);
    await new Promise((r) => setTimeout(r, 25));
    rtA.applyBackpressurePolicy(makeBackpressure('NORMAL'));
    internalA.socketEpoch += 1;
    internalA.bindSocketEventHandlers(hA2.sock, internalA.socketEpoch, 'RECONNECT', async () => undefined);
    hA2.emitConnected();

    const resumedOnNewSocket = await waitForCondition(
      () =>
        hA2.sentMessages.filter((m) => String(m.payload.caption || '').includes('Survives Reconnect')).length === 1 &&
        internalA.storyHandler.getDeferredStoriesCount() === 0
    );
    assert.equal(resumedOnNewSocket, true, 'Deferred non-priority story must survive reconnect and forward on hA2');
    assert.equal(
      hA1.sentMessages.filter((m) => String(m.payload.caption || '').includes('NEW STORY WA')).length,
      0
    );

    // Same msgId on Bot B must process independently (per-bot isolation)
    hB.emitUpsert([
      {
        key: {
          remoteJid: 'status@broadcast',
          id: 'ST_RECONN_DEFER_01',
          fromMe: false,
          participant: '628555777888@s.whatsapp.net',
        },
        pushName: 'DeferReconnUser',
        messageTimestamp: 1765300040,
        message: { imageMessage: { mimetype: 'image/jpeg', caption: 'Survives Reconnect' } },
      },
    ]);
    const okB = await waitForCondition(
      () => hB.sentMessages.filter((m) => String(m.payload.caption || '').includes('Survives Reconnect')).length === 1
    );
    assert.equal(okB, true, 'Bot B must independently process same msgId');
  } finally {
    if (rtA) await rtA.shutdown();
    if (rtB) await rtB.shutdown();
    fs.rmSync(dirA, { recursive: true, force: true });
    fs.rmSync(dirB, { recursive: true, force: true });
  }
});

test('03-12 & 03-13. Filters (OFF, blacklist, whitelist, fromMe, control frames), ALL 18 observability events, and ZERO sensitive data leaks', async () => {
  const dir = makeTempDir('cuyara-03-obs-privacy-');
  let rt: WhatsAppBotRuntime | null = null;
  try {
    seedRegisteredCreds(dir, '628111000999');
    const harness = createHarnessSocket({ botPhone: '628111000999' });
    rt = new WhatsAppBotRuntime(dir, {
      botId: 'bot-03-obs-628111000999',
      botLabel: 'Bot 03 Obs',
      networkConnectivityProbe: async () => true,
      createSocket: () => harness.sock,
    });

    rt.updateConfig({
      downloadMediaStatus: true,
      autoReadStatus: false,
      autoLikeStatus: false,
      sensorNomor: true,
      blackList: ['628777000111'],
      whiteList: ['628555666777'],
      priorityNumbers: ['628999111222'],
    });

    const internal = rt as unknown as {
      storyHandler: {
        callbacks: {
          downloadMediaFn?: (m: WAMessage, s: WASocket) => Promise<Buffer>;
          maxForwardAttempts?: number;
          forwardRetryDelayMs?: number;
        };
      };
    };
    internal.storyHandler.callbacks.forwardRetryDelayMs = 5;
    let dlPhase: 'FAIL_PERMANENT' | 'OK' = 'FAIL_PERMANENT';
    let fwdPhase: 'AMBIGUOUS' | 'TRANSIENT_THEN_OK' = 'TRANSIENT_THEN_OK';
    let transientOnce = true;

    internal.storyHandler.callbacks.downloadMediaFn = async (m) => {
      if (dlPhase === 'FAIL_PERMANENT') {
        throw new Error('410 Gone media expired');
      }
      return Buffer.from(`OBS_${m.key?.id}`);
    };
    const origSend = harness.sock.sendMessage;
    (harness.sock as unknown as { sendMessage: typeof origSend }).sendMessage = async (jid, payload) => {
      if (fwdPhase === 'AMBIGUOUS') {
        const err = new Error('ETIMEDOUT lost ACK') as Error & { code?: string };
        err.code = 'ETIMEDOUT';
        throw err;
      }
      if (transientOnce && jid !== 'status@broadcast') {
        transientOnce = false;
        const err = new Error('ECONNRESET temp fwd blip') as Error & { code?: string };
        err.code = 'ECONNRESET';
        throw err;
      }
      return origSend(jid, payload);
    };

    await rt.startBot();
    harness.emitConnected();
    await new Promise((r) => setTimeout(r, 30));
    harness.sentMessages.length = 0;

    // Secret values that MUST NEVER appear in any log line
    const secretCaption = 'RAHASIA_CAPTION_PRIBADI_9988';
    const fullPhoneBl = '628777000111';
    const fullPhoneWl = '628555666777';
    const fullPhoneNotWl = '628444333222';
    const fullPhonePrio = '628999111222';

    // 1. Control frame, fromMe, Blacklisted, Non-Whitelisted -> STORY_ELIGIBILITY_REJECTED
    harness.emitUpsert([
      {
        key: { remoteJid: 'status@broadcast', id: 'ST_FROM_ME', fromMe: true, participant: `${fullPhoneWl}@s.whatsapp.net` },
        message: { extendedTextMessage: { text: secretCaption } },
      } as unknown as WAMessage,
      {
        key: { remoteJid: 'status@broadcast', id: 'ST_REACTION_CTRL', fromMe: false, participant: `${fullPhoneWl}@s.whatsapp.net` },
        message: { reactionMessage: { text: '🔥', key: { id: 'x' } } },
      } as unknown as WAMessage,
      {
        key: { remoteJid: 'status@broadcast', id: 'ST_BL_REJECT', fromMe: false, participant: `${fullPhoneBl}@s.whatsapp.net` },
        message: { imageMessage: { mimetype: 'image/jpeg', caption: secretCaption } },
      } as unknown as WAMessage,
      {
        key: { remoteJid: 'status@broadcast', id: 'ST_WL_REJECT', fromMe: false, participant: `${fullPhoneNotWl}@s.whatsapp.net` },
        message: { imageMessage: { mimetype: 'image/jpeg', caption: secretCaption } },
      } as unknown as WAMessage,
    ]);

    // 2. Stub -> update (produces DECRYPTION_PENDING & DECRYPTION_READY) + download failure (DOWNLOAD_FAILED)
    harness.emitUpsert([
      {
        key: { remoteJid: 'status@broadcast', id: 'ST_OBS_DLFAIL', fromMe: false, participant: `${fullPhoneWl}@s.whatsapp.net` },
      } as unknown as WAMessage,
    ]);
    await new Promise((r) => setTimeout(r, 15));
    dlPhase = 'FAIL_PERMANENT';
    harness.emitUpdate([
      {
        key: { remoteJid: 'status@broadcast', id: 'ST_OBS_DLFAIL', fromMe: false, participant: `${fullPhoneWl}@s.whatsapp.net` },
        update: {
          pushName: 'ObsWL',
          messageTimestamp: 1765300050,
          message: { imageMessage: { mimetype: 'image/jpeg', caption: secretCaption } },
        },
      },
    ]);
    await waitForCondition(() =>
      rt!.getLogs().some((l) => l.message.includes('STORY_DOWNLOAD_FAILED') && l.message.includes('ST_OBS_DLFAIL'))
    );

    // 3. Transient fwd recovery + duplicate upsert/update rejection (RETRY_SCHEDULED, DOWNLOAD_SUCCESS, FORWARD_LOCK_ACQUIRED, FORWARD_STARTED, FORWARD_SUCCESS, FORWARD_DUPLICATE_BLOCKED, QUEUE_REJECTED)
    dlPhase = 'OK';
    fwdPhase = 'TRANSIENT_THEN_OK';
    transientOnce = true;
    harness.emitUpsert([
      {
        key: { remoteJid: 'status@broadcast', id: 'ST_OBS_OK', fromMe: false, participant: `${fullPhonePrio}@s.whatsapp.net` },
        pushName: 'ObsPrio',
        messageTimestamp: 1765300051,
        message: { imageMessage: { mimetype: 'image/jpeg', caption: secretCaption } },
      },
    ]);
    await waitForCondition(() =>
      rt!.getLogs().some((l) => l.message.includes('STORY_FORWARD_SUCCESS') && l.message.includes('ST_OBS_OK'))
    );
    harness.emitUpdate([
      {
        key: { remoteJid: 'status@broadcast', id: 'ST_OBS_OK', fromMe: false, participant: `${fullPhonePrio}@s.whatsapp.net` },
        update: {
          pushName: 'ObsPrio',
          messageTimestamp: 1765300051,
          message: { imageMessage: { mimetype: 'image/jpeg', caption: secretCaption } },
        },
      },
    ]);

    // 4. Ambiguous send failure (STORY_FORWARD_AMBIGUOUS, STORY_FORWARD_FAILED)
    fwdPhase = 'AMBIGUOUS';
    harness.emitUpsert([
      {
        key: { remoteJid: 'status@broadcast', id: 'ST_OBS_AMBIG', fromMe: false, participant: `${fullPhoneWl}@s.whatsapp.net` },
        pushName: 'ObsAmbig',
        messageTimestamp: 1765300052,
        message: { imageMessage: { mimetype: 'image/jpeg', caption: secretCaption } },
      },
    ]);
    await waitForCondition(() =>
      rt!.getLogs().some((l) => l.message.includes('STORY_FORWARD_AMBIGUOUS') && l.message.includes('ST_OBS_AMBIG'))
    );

    // Only ST_OBS_OK should have been forwarded!
    const storyForwards = harness.sentMessages.filter((m) =>
      String(m.payload.caption || m.payload.text || '').includes('NEW STORY WA')
    );
    assert.equal(storyForwards.length, 1);

    const requiredEvents = [
      'STORY_EVENT_RECEIVED',
      'STORY_DECRYPTION_PENDING',
      'STORY_DECRYPTION_READY',
      'STORY_ID_NORMALIZED',
      'STORY_ELIGIBILITY_ALLOWED',
      'STORY_ELIGIBILITY_REJECTED',
      'STORY_QUEUE_ADMITTED',
      'STORY_QUEUE_REJECTED',
      'STORY_PROCESS_STARTED',
      'STORY_DOWNLOAD_SUCCESS',
      'STORY_DOWNLOAD_FAILED',
      'STORY_FORWARD_LOCK_ACQUIRED',
      'STORY_FORWARD_DUPLICATE_BLOCKED',
      'STORY_FORWARD_STARTED',
      'STORY_FORWARD_SUCCESS',
      'STORY_FORWARD_FAILED',
      'STORY_FORWARD_AMBIGUOUS',
      'STORY_RETRY_SCHEDULED',
    ] as const;

    const allStoryLogs = rt
      .getLogs()
      .filter((l) => l.category === 'STORY' || l.category === 'PRIORITY')
      .map((l) => l.message);
    const joinedLogs = allStoryLogs.join('\n');

    for (const evt of requiredEvents) {
      const matchingLines = allStoryLogs.filter((line) => line.includes(`[${evt}]`));
      assert.ok(matchingLines.length >= 1, `Missing mandatory observability event [${evt}]`);
      for (const line of matchingLines) {
        if (line.includes('traceId=')) {
          assert.match(line, /traceId=st_/, `[${evt}] must include traceId`);
          assert.match(line, /botId=/, `[${evt}] must include masked botId`);
          assert.match(line, /storyKey=stkey:/, `[${evt}] must include safe storyKey`);
          assert.match(line, /source=/, `[${evt}] must include event source`);
          assert.match(line, /priorityClass=(priority|non_priority|unknown)/, `[${evt}] must include priorityClass`);
          assert.match(line, /reason=/, `[${evt}] must include decision reason`);
        }
      }
    }

    // Security & privacy audit: NO full numbers, NO story caption/body in logs!
    assert.equal(joinedLogs.includes(secretCaption), false, 'Story body/caption MUST NEVER be logged');
    assert.equal(joinedLogs.includes(fullPhoneBl), false, 'Full blacklisted phone MUST NEVER be logged');
    assert.equal(joinedLogs.includes(fullPhoneWl), false, 'Full whitelisted phone MUST NEVER be logged');
    assert.equal(joinedLogs.includes(fullPhoneNotWl), false, 'Full non-whitelisted phone MUST NEVER be logged');
    assert.equal(joinedLogs.includes(fullPhonePrio), false, 'Full priority phone MUST NEVER be logged');
  } finally {
    if (rt) await rt.shutdown();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
