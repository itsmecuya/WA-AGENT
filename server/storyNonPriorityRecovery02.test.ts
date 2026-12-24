import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import type { WAMessage, WAMessageUpdate, WASocket } from '@whiskeysockets/baileys';
import { ConfigManager } from './configManager.ts';
import { ContactManager } from './contactManager.ts';
import { MultiBotManager } from './multiBotManager.ts';
import {
  parseLinuxProcMeminfoAvailableBytes,
  RuntimeIntelligenceService,
} from './runtimeIntelligence.ts';
import {
  StoryAndMediaHandler,
  createStoryTraceId,
} from './storyHandler.ts';
import { StructuredBotLogger } from './logger.ts';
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
  const readKeys: Array<Record<string, unknown>> = [];
  let sendSeq = 0;

  const sock = {
    ev,
    user: { id: `${botPhone}:1@s.whatsapp.net`, name: 'CUYARA-StoryRec2' },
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

function makeBackpressure(level: 'NORMAL' | 'HIGH' | 'CRITICAL'): RuntimeBackpressurePolicy {
  return {
    level,
    active: level !== 'NORMAL',
    reason: level === 'NORMAL' ? 'normal' : `test_${level.toLowerCase()}`,
    pauseNonEssential: level !== 'NORMAL',
    concurrencyCaps:
      level === 'CRITICAL'
        ? { story: 1, media: 1, background: 1, aiReply: 1 }
        : level === 'HIGH'
          ? { story: 1, media: 2, background: 1, aiReply: 1 }
          : { story: 3, media: 3, background: 4, aiReply: 3 },
    triggers: level === 'NORMAL' ? [] : [`test_${level.toLowerCase()}`],
    evaluatedAtMs: Date.now(),
  };
}

test('R2-1. Android /proc/meminfo MemAvailable parser prevents false HIGH/CRITICAL memory backpressure when MemFree is low but page cache is healthy', () => {
  const androidMeminfo = [
    'MemTotal:        8000000 kB',
    'MemFree:          320000 kB', // only 4% free! (would falsely trigger CRITICAL < 8% via os.freemem)
    'MemAvailable:    3840000 kB', // 48% truly available
    'Buffers:          180000 kB',
    'Cached:          3100000 kB',
    'SReclaimable:     240000 kB',
  ].join('\n');
  assert.equal(parseLinuxProcMeminfoAvailableBytes(androidMeminfo), 3840000 * 1024);

  const fallbackMeminfo = [
    'MemTotal:        4000000 kB',
    'MemFree:          160000 kB',
    'Buffers:          100000 kB',
    'Cached:          1700000 kB',
    'SReclaimable:     140000 kB',
  ].join('\n');
  assert.equal(
    parseLinuxProcMeminfoAvailableBytes(fallbackMeminfo),
    (160000 + 100000 + 1700000 + 140000) * 1024
  );

  // Also test RuntimeIntelligenceService with simulated realistic Linux/Android metrics via override:
  // healthy available RAM ratio (48%) + normal CPU/heap must evaluate to NORMAL backpressure.
  const dir = makeTempDir('cuyara-r2-meminfo-');
  const intel = new RuntimeIntelligenceService(
    dir,
    {
      getAccountsSnapshot: () => [],
      getPluginsSnapshots: () => [],
      getQueuesSnapshot: () => [],
      reconnectWhatsAppAccounts: async () => ({
        reconnectedIds: [],
        healthyIds: [],
        skippedIds: [],
      }),
      recoverPlugins: async () => ({ recoveredPluginIds: [], isolatedPluginIds: [] }),
      syncStateAndAutoResume: async () => ({ resumedIds: [] }),
    },
    {
      resourceOverrideForTests: () => ({
        heapUsedMb: 120,
        heapTotalMb: 1024,
        memoryRssMb: 210,
        osFreeRamMb: 3840,
        osTotalRamMb: 8000,
        cpuPercent: 18,
      }),
    }
  );
  try {
    const bp = intel.evaluateBackpressure();
    assert.equal(bp.level, 'NORMAL');
    assert.equal(bp.pauseNonEssential, false);
  } finally {
    intel.dispose();
    fs.rmSync(dir, { recursive: true, force: true });
  }

  // Android low MemAvailable (6.7%) with healthy heap (8%), low CPU & low event loop lag must NOT escalate to CRITICAL
  // so non-priority stories continue downloading without endless deferral.
  const dirLowAvail = makeTempDir('cuyara-r2-lowavail-');
  const intelLowAvail = new RuntimeIntelligenceService(
    dirLowAvail,
    {
      getAccountsSnapshot: () => [],
      getPluginsSnapshots: () => [],
      getQueuesSnapshot: () => [],
      reconnectWhatsAppAccounts: async () => ({
        reconnectedIds: [],
        healthyIds: [],
        skippedIds: [],
      }),
      recoverPlugins: async () => ({ recoveredPluginIds: [], isolatedPluginIds: [] }),
      syncStateAndAutoResume: async () => ({ resumedIds: [] }),
    },
    {
      resourceOverrideForTests: () => ({
        heapUsedMb: 80,
        heapTotalMb: 1024,
        memoryRssMb: 140,
        osFreeRamMb: 380,
        osTotalRamMb: 5626,
        cpuPercent: 12,
        eventLoopLagMs: 8,
      }),
    }
  );
  try {
    const bpLow = intelLowAvail.evaluateBackpressure();
    assert.equal(bpLow.level, 'HIGH');
  } finally {
    intelLowAvail.dispose();
    fs.rmSync(dirLowAvail, { recursive: true, force: true });
  }
});

test('R2-2. HIGH backpressure and HIGH/SEVERE thermal do NOT stall non-priority stories; CRITICAL defers then auto-resumes even when stepping down to HIGH', async () => {
  const dir = makeTempDir('cuyara-r2-bp-');
  let rt: WhatsAppBotRuntime | null = null;
  try {
    seedRegisteredCreds(dir, '628999000111');
    const harness = createHarnessSocket({ botPhone: '628999000111' });
    rt = new WhatsAppBotRuntime(dir, {
      botId: 'bot-r2-bp',
      botLabel: 'Bot R2 BP',
      networkConnectivityProbe: async () => true,
      createSocket: () => harness.sock,
    });
    rt.updateConfig({
      downloadMediaStatus: true,
      autoReadStatus: false,
      autoLikeStatus: false,
      priorityNumbers: [], // Empty priorityNumbers!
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
      return Buffer.from(`MEDIA_${m.key?.id || 'x'}`);
    };

    await rt.startBot();
    harness.emitConnected();
    await new Promise((r) => setTimeout(r, 30));

    // A) Apply HIGH backpressure + SEVERE Android thermal (HIGH thermalState)
    rt.applyBackpressurePolicy(makeBackpressure('HIGH'));
    rt.applyExternalDeviceHealth({
      batteryPercent: 45,
      isCharging: false,
      temperatureC: 44.5,
      thermalStatus: 'SEVERE',
      thermalStatusCode: 4,
      source: 'ANDROID',
    });

    harness.emitUpsert([
      {
        key: {
          remoteJid: 'status@broadcast',
          id: 'NP_HIGH_BP_OK',
          fromMe: false,
          participant: '628222111000@s.whatsapp.net',
        },
        pushName: 'NonPrioHighThermal',
        messageTimestamp: 1765190001,
        message: { imageMessage: { mimetype: 'image/jpeg', caption: 'Non Prio Tetap Jalan' } },
      },
    ]);

    const highDone = await waitForCondition(() => downloadedIds.includes('NP_HIGH_BP_OK'));
    assert.equal(highDone, true, 'Non-priority story MUST still run under HIGH thermal/backpressure');
    assert.equal(internal.storyHandler.getDeferredStoriesCount(), 0);

    // B) Apply CRITICAL backpressure -> non-priority defers; step back to HIGH -> MUST auto-resume!
    rt.applyExternalDeviceHealth({
      batteryPercent: 55,
      isCharging: false,
      temperatureC: 37,
      thermalStatus: 'NONE',
      thermalStatusCode: 0,
      source: 'ANDROID',
    });
    rt.applyBackpressurePolicy(makeBackpressure('CRITICAL'));

    harness.emitUpsert([
      {
        key: {
          remoteJid: 'status@broadcast',
          id: 'NP_CRIT_THEN_HIGH',
          fromMe: false,
          participant: '628222111001@s.whatsapp.net',
        },
        pushName: 'NonPrioCritStepDown',
        messageTimestamp: 1765190005,
        message: { imageMessage: { mimetype: 'image/jpeg', caption: 'Resume On High' } },
      },
    ]);

    const deferred = await waitForCondition(
      () => internal.storyHandler.getDeferredStoriesCount() === 1
    );
    assert.equal(deferred, true, 'Non-priority story must defer under CRITICAL overload');
    assert.equal(downloadedIds.includes('NP_CRIT_THEN_HIGH'), false);

    // Step down CRITICAL -> HIGH (nonEssentialPaused is still true for background, but story must resume!)
    rt.applyBackpressurePolicy(makeBackpressure('HIGH'));
    const resumedOnHigh = await waitForCondition(
      () =>
        downloadedIds.includes('NP_CRIT_THEN_HIGH') &&
        internal.storyHandler.getDeferredStoriesCount() === 0
    );
    assert.equal(
      resumedOnHigh,
      true,
      'Deferred non-priority story MUST auto-resume when overload drops from CRITICAL to HIGH'
    );
  } finally {
    if (rt) await rt.shutdown();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('R2-3. Handles PN, mapped @lid, unmapped @lid, late decryption via messages.update after !msg.message stub, filters, and dedup', async () => {
  const dir = makeTempDir('cuyara-r2-lid-upd-');
  let rt: WhatsAppBotRuntime | null = null;
  try {
    seedRegisteredCreds(dir, '628999000111');
    const harness = createHarnessSocket({
      botPhone: '628999000111',
      lidMap: {
        '7711223344@lid': '628333444555@s.whatsapp.net',
      },
    });
    rt = new WhatsAppBotRuntime(dir, {
      botId: 'bot-r2-lid',
      botLabel: 'Bot R2 LID',
      networkConnectivityProbe: async () => true,
      createSocket: () => harness.sock,
    });
    rt.updateConfig({
      downloadMediaStatus: true,
      autoReadStatus: false,
      autoLikeStatus: false,
      priorityNumbers: ['628111222333'],
      whiteList: ['628333444555', '628111222333'],
      blackList: ['628999888777'],
    });
    // Also set PrivateChatForwarder excludedDigits to verify it does NOT block Story Downloader
    rt.updatePrivateForwarderSettings({
      excludedDigits: ['628333444555'],
    });

    const internal = rt as unknown as {
      storyHandler: {
        callbacks: { downloadMediaFn?: (m: WAMessage, s: WASocket) => Promise<Buffer> };
      };
    };
    const downloadedIds: string[] = [];
    internal.storyHandler.callbacks.downloadMediaFn = async (m) => {
      downloadedIds.push(m.key?.id || '');
      return Buffer.from(`LID_STORY_${m.key?.id || 'x'}`);
    };

    await rt.startBot();
    harness.emitConnected();
    await new Promise((r) => setTimeout(r, 30));

    // 1) Mapped @lid in whitelist (not in priorityNumbers, IS in private forwarder excludedDigits) -> MUST download & forward
    // 2) PN not in whitelist -> MUST NOT download
    // 3) Initial stub without msg.message -> followed by messages.update with decrypted imageMessage -> MUST download & forward!
    harness.emitUpsert([
      {
        key: {
          remoteJid: 'status@broadcast',
          id: 'LID_MAPPED_OK',
          fromMe: false,
          participant: '7711223344@lid',
        },
        pushName: 'LidMappedContact',
        messageTimestamp: 1765190100,
        message: { imageMessage: { mimetype: 'image/jpeg', caption: 'LID Mapped Story' } },
      },
      {
        key: {
          remoteJid: 'status@broadcast',
          id: 'PN_NOT_WHITELISTED',
          fromMe: false,
          participant: '628777666555@s.whatsapp.net',
        },
        pushName: 'OutsideWhitelist',
        messageTimestamp: 1765190101,
        message: { imageMessage: { mimetype: 'image/jpeg', caption: 'Should Block' } },
      },
      {
        key: {
          remoteJid: 'status@broadcast',
          id: 'LATE_DECRYPT_1',
          fromMe: false,
          participant: '7711223344@lid',
        },
        pushName: 'LateDecryptUser',
        messageTimestamp: 1765190102,
        messageStubType: 2,
      } as unknown as WAMessage,
    ]);

    const mappedDone = await waitForCondition(() => downloadedIds.includes('LID_MAPPED_OK'));
    assert.equal(mappedDone, true, 'Mapped @lid non-priority story in whitelist must succeed');
    assert.equal(downloadedIds.includes('PN_NOT_WHITELISTED'), false);
    assert.equal(downloadedIds.includes('LATE_DECRYPT_1'), false);

    // Now Baileys delivers the decrypted payload via messages.update
    harness.emitUpdate([
      {
        key: {
          remoteJid: 'status@broadcast',
          id: 'LATE_DECRYPT_1',
          fromMe: false,
          participant: '7711223344@lid',
        },
        update: {
          pushName: 'LateDecryptUser',
          messageTimestamp: 1765190102,
          message: { imageMessage: { mimetype: 'image/jpeg', caption: 'Recovered Late Decrypt' } },
        },
      },
    ]);

    const lateDone = await waitForCondition(() => downloadedIds.includes('LATE_DECRYPT_1'));
    assert.equal(lateDone, true, 'Late-decrypted story arriving on messages.update must download & forward');

    // Re-emitting exact same messages.update must be deduplicated
    harness.emitUpdate([
      {
        key: {
          remoteJid: 'status@broadcast',
          id: 'LATE_DECRYPT_1',
          fromMe: false,
          participant: '7711223344@lid',
        },
        update: {
          message: { imageMessage: { mimetype: 'image/jpeg', caption: 'Recovered Late Decrypt' } },
        },
      },
    ]);
    await new Promise((r) => setTimeout(r, 60));
    assert.equal(downloadedIds.filter((id) => id === 'LATE_DECRYPT_1').length, 1);

    // Clear whitelist -> test unmapped @lid and downloadMediaStatus=false
    rt.updateConfig({ whiteList: [] });
    harness.emitUpsert([
      {
        key: {
          remoteJid: 'status@broadcast',
          id: 'LID_UNMAPPED_OK',
          fromMe: false,
          participant: '8899001122@lid',
        },
        pushName: 'UnmappedLidUser',
        messageTimestamp: 1765190110,
        message: { imageMessage: { mimetype: 'image/jpeg', caption: 'Unmapped LID Story' } },
      },
    ]);
    const unmappedDone = await waitForCondition(() => downloadedIds.includes('LID_UNMAPPED_OK'));
    assert.equal(unmappedDone, true, 'Unmapped @lid non-priority story must still process when whitelist empty');

    rt.updateConfig({ downloadMediaStatus: false });
    harness.emitUpsert([
      {
        key: {
          remoteJid: 'status@broadcast',
          id: 'STORY_DL_DISABLED',
          fromMe: false,
          participant: '628333444555@s.whatsapp.net',
        },
        pushName: 'DisabledDlUser',
        messageTimestamp: 1765190115,
        message: { imageMessage: { mimetype: 'image/jpeg', caption: 'Disabled DL' } },
      },
    ]);
    await new Promise((r) => setTimeout(r, 80));
    assert.equal(downloadedIds.includes('STORY_DL_DISABLED'), false);
  } finally {
    if (rt) await rt.shutdown();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('R2-4. Download & forward retries recover without duplicate audio captions or seenStatusIds poisoning on failures', async () => {
  const dir = makeTempDir('cuyara-r2-retry-');
  try {
    const cfg = new ConfigManager(dir);
    cfg.update({
      downloadMediaStatus: true,
      autoReadStatus: false,
      autoLikeStatus: false,
      priorityNumbers: [],
    });
    const logger = new StructuredBotLogger();
    const contactManager = new ContactManager(dir);

    let failMode: 'TRANSIENT_DL' | 'TRANSIENT_AUDIO_SEND' | 'EXHAUST_FWD' = 'TRANSIENT_DL';
    let dlAttempt = 0;
    let sendAttempt = 0;
    const sentPayloads: Array<Record<string, unknown>> = [];

    const harness = createHarnessSocket({
      botPhone: '628999000111',
      onSendMessage: async (_jid, payload) => {
        sendAttempt += 1;
        if (failMode === 'TRANSIENT_AUDIO_SEND' && payload.audio && sendAttempt === 2) {
          const err = new Error('ECONNRESET transient audio stream hiccup') as Error & { code?: string };
          err.code = 'ECONNRESET';
          throw err;
        }
        if (failMode === 'EXHAUST_FWD') {
          const err = new Error('ECONNRESET socket down') as Error & { code?: string };
          err.code = 'ECONNRESET';
          throw err;
        }
        sentPayloads.push(payload);
      },
    });

    const handler = new StoryAndMediaHandler(dir, cfg, contactManager, logger, {
      botId: 'r2-retry',
      getStats: makeStats,
      patchStats: () => undefined,
      rememberSentId: () => undefined,
      forwardRetryDelayMs: 10,
      maxForwardAttempts: 3,
      downloadMediaFn: async () => {
        dlAttempt += 1;
        if (failMode === 'TRANSIENT_DL' && dlAttempt === 1) {
          throw new Error('ECONNRESET temp media hiccup');
        }
        return Buffer.from('STORY_RETRY_BYTES');
      },
    });

    // A) Transient download error on attempt 1 -> succeeds on attempt 2
    failMode = 'TRANSIENT_DL';
    dlAttempt = 0;
    await handler.handleStatusMessage(harness.sock, {
      key: {
        remoteJid: 'status@broadcast',
        id: 'ST_RETRY_DL',
        fromMe: false,
        participant: '628222333444@s.whatsapp.net',
      },
      pushName: 'RetryDlUser',
      messageTimestamp: 1765190200,
      message: { imageMessage: { mimetype: 'image/jpeg', caption: 'Retry DL Caption' } },
    });
    assert.equal(dlAttempt, 2);
    assert.equal(sentPayloads.length, 1);

    // B) Audio story: caption succeeds once, audio part fails on attempt 1 -> retry sends ONLY audio (no duplicate caption!)
    failMode = 'TRANSIENT_AUDIO_SEND';
    sendAttempt = 0;
    const beforeAudioCount = sentPayloads.length;
    await handler.handleStatusMessage(harness.sock, {
      key: {
        remoteJid: 'status@broadcast',
        id: 'ST_RETRY_AUDIO',
        fromMe: false,
        participant: '628222333444@s.whatsapp.net',
      },
      pushName: 'RetryAudioUser',
      messageTimestamp: 1765190205,
      message: { audioMessage: { mimetype: 'audio/ogg; codecs=opus', ptt: true } },
    });
    const audioSentSlice = sentPayloads.slice(beforeAudioCount);
    assert.equal(audioSentSlice.length, 2, 'Audio forward must emit exactly 1 caption + 1 audio message');
    assert.equal(typeof audioSentSlice[0].text, 'string');
    assert.equal(Buffer.isBuffer(audioSentSlice[1].audio), true);

    // C) Forward exhausts retries -> must NOT poison seenStatusIds; subsequent retry recovers cleanly
    failMode = 'EXHAUST_FWD';
    sendAttempt = 0;
    const failedStoryMsg: WAMessage = {
      key: {
        remoteJid: 'status@broadcast',
        id: 'ST_NO_POISON',
        fromMe: false,
        participant: '628222333444@s.whatsapp.net',
      },
      pushName: 'NoPoisonUser',
      messageTimestamp: 1765190210,
      message: { imageMessage: { mimetype: 'image/jpeg', caption: 'Must Recover Next Try' } },
    };
    await handler.handleStatusMessage(harness.sock, failedStoryMsg);
    assert.equal(sendAttempt, 3);
    // Transient forward failure must NOT poison seenStatusIds as already_sent; it is safely queued in deferredStories for automatic retry.
    const skipAfterExhaust = handler.shouldSkipOrBlockIncomingStory('ST_NO_POISON');
    assert.equal(skipAfterExhaust.reason, 'already_deferred');
    assert.equal(handler.getDeferredStoriesCount() >= 1, true);

    // Recover socket -> clearing deferred queue and re-delivering ST_NO_POISON succeeds cleanly once!
    failMode = 'TRANSIENT_DL';
    handler.cancelDeferredStories('Test manual retry after socket recovery');
    const beforeRecover = sentPayloads.length;
    await handler.handleStatusMessage(harness.sock, failedStoryMsg);
    assert.equal(sentPayloads.length, beforeRecover + 1);
    assert.equal(handler.hasPendingOrHandledStory('ST_NO_POISON'), true);

    handler.dispose();

    // D) Reloading handler from disk: an unforwarded index item must NOT poison seenStatusIds
    const mediaIndexPath = path.join(dir, 'media_index.json');
    const savedItems = JSON.parse(fs.readFileSync(mediaIndexPath, 'utf8')) as Array<
      Record<string, unknown>
    >;
    savedItems.push({
      id: 'UNFORWARDED_DISK_ITEM',
      kind: 'IMAGE',
      source: 'STATUS_STORY',
      senderJid: '628222333444@s.whatsapp.net',
      senderName: 'DiskUser',
      mimeType: 'image/jpeg',
      fileName: 'disk.jpg',
      localRelativePath: 'status/628222333444/disk.jpg',
      sizeLabel: '10 B',
      caption: '',
      capturedAtMs: Date.now(),
      forwardedToOwner: false,
    });
    fs.writeFileSync(mediaIndexPath, JSON.stringify(savedItems), 'utf8');

    const reloadedHandler = new StoryAndMediaHandler(dir, cfg, contactManager, logger, {
      botId: 'r2-retry',
      getStats: makeStats,
      patchStats: () => undefined,
      rememberSentId: () => undefined,
    });
    assert.equal(reloadedHandler.hasPendingOrHandledStory('ST_NO_POISON'), true);
    assert.equal(reloadedHandler.hasPendingOrHandledStory('UNFORWARDED_DISK_ITEM'), false);
    reloadedHandler.dispose();
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('R2-5. Structured STORY_* traceId logs cover full lifecycle without leaking secrets, bodies, or full phone numbers, plus multi-bot isolation & stopBot cleanup', async () => {
  const dir = makeTempDir('cuyara-r2-obs-');
  let manager: MultiBotManager | null = null;
  try {
    manager = new MultiBotManager(dir);
    const botBInfo = manager.addBot({ id: 'bot_b_r2', label: 'Bot B R2' });
    const rtA = manager.getRuntime('default');
    const rtB = manager.getRuntime(botBInfo.id);

    seedRegisteredCreds(rtA.getStorageRootDir(), '628111000001');
    seedRegisteredCreds(rtB.getStorageRootDir(), '628222000002');

    let fwdShouldFail = false;
    const harnessA = createHarnessSocket({
      botPhone: '628111000001',
      onSendMessage: async () => {
        if (fwdShouldFail) {
          const err = new Error('403 Recipient unavailable') as Error & { statusCode?: number };
          err.statusCode = 403;
          throw err;
        }
      },
    });
    const harnessB = createHarnessSocket({ botPhone: '628222000002' });

    const rtAInternal = rtA as unknown as {
      socketFactory: () => WASocket;
      networkConnectivityProbe: () => Promise<boolean>;
      storyHandler: {
        callbacks: { downloadMediaFn?: (m: WAMessage) => Promise<Buffer> };
        getDeferredStoriesCount: () => number;
      };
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

    let dlShouldFail = false;
    rtAInternal.storyHandler.callbacks.downloadMediaFn = async () => {
      if (dlShouldFail) {
        const err = new Error('404 Media expired on CDN') as Error & { statusCode?: number };
        err.statusCode = 404;
        throw err;
      }
      return Buffer.from('RAW_PRIVATE_MEDIA_SECRET_PAYLOAD');
    };
    rtBInternal.storyHandler.callbacks.downloadMediaFn = async () =>
      Buffer.from('BOT_B_BYTES');

    rtA.updateConfig({
      downloadMediaStatus: true,
      autoReadStatus: false,
      autoLikeStatus: false,
      priorityNumbers: [],
    });
    rtB.updateConfig({
      downloadMediaStatus: false,
      autoReadStatus: false,
      autoLikeStatus: false,
      priorityNumbers: [],
    });

    await Promise.all([rtA.startBot(), rtB.startBot()]);
    harnessA.emitConnected();
    harnessB.emitConnected();
    await new Promise((r) => setTimeout(r, 60));
    harnessA.sentMessages.length = 0;
    harnessB.sentMessages.length = 0;

    const secretStoryCaption = 'RAHASIA_CAPTION_STORY_DO_NOT_LOG_987123';
    const fullSenderPhone = '6285512349876';

    // 1) Defer under CRITICAL -> recover -> succeed + duplicate skip -> hits RECEIVED, ELIGIBILITY_CHECK, QUEUE_ADMITTED, DEFERRED, RESUMED, DOWNLOAD_STARTED, DOWNLOAD_SUCCESS, FORWARD_STARTED, FORWARD_SUCCESS, DEDUP_SKIPPED!
    rtA.applyBackpressurePolicy(makeBackpressure('CRITICAL'));
    const deferStory: WAMessage = {
      key: {
        remoteJid: 'status@broadcast',
        id: 'OBS_FULL_1',
        fromMe: false,
        participant: `${fullSenderPhone}@s.whatsapp.net`,
      },
      pushName: 'NonPrioObs',
      messageTimestamp: 1765190300,
      message: { imageMessage: { mimetype: 'image/jpeg', caption: secretStoryCaption } },
    };
    harnessA.emitUpsert([deferStory]);

    const deferredReady = await waitForCondition(
      () => rtAInternal.storyHandler.getDeferredStoriesCount() === 1
    );
    assert.equal(deferredReady, true);

    rtA.applyBackpressurePolicy(makeBackpressure('NORMAL'));
    const obsCompleted = await waitForCondition(
      () =>
        rtA
          .getLogs()
          .some((l) => l.message.includes('[STORY_FORWARD_SUCCESS]') && l.message.includes('OBS_FULL_1'))
    );
    assert.equal(obsCompleted, true);

    // Emit duplicate -> triggers STORY_DEDUP_SKIPPED
    harnessA.emitUpsert([deferStory]);
    await waitForCondition(() =>
      rtA.getLogs().some((l) => l.message.includes('[STORY_DEDUP_SKIPPED]') && l.message.includes('OBS_FULL_1'))
    );

    // 2) Trigger STORY_DOWNLOAD_FAILED
    dlShouldFail = true;
    harnessA.emitUpsert([
      {
        key: {
          remoteJid: 'status@broadcast',
          id: 'OBS_DL_FAIL',
          fromMe: false,
          participant: `${fullSenderPhone}@s.whatsapp.net`,
        },
        pushName: 'ObsDlFail',
        messageTimestamp: 1765190310,
        message: { imageMessage: { mimetype: 'image/jpeg', caption: secretStoryCaption } },
      },
    ]);
    const dlFailLogged = await waitForCondition(() =>
      rtA.getLogs().some((l) => l.message.includes('[STORY_DOWNLOAD_FAILED]') && l.message.includes('OBS_DL_FAIL'))
    );
    assert.equal(dlFailLogged, true);

    // 3) Trigger STORY_FORWARD_FAILED
    dlShouldFail = false;
    fwdShouldFail = true;
    harnessA.emitUpsert([
      {
        key: {
          remoteJid: 'status@broadcast',
          id: 'OBS_FWD_FAIL',
          fromMe: false,
          participant: `${fullSenderPhone}@s.whatsapp.net`,
        },
        pushName: 'ObsFwdFail',
        messageTimestamp: 1765190320,
        message: { imageMessage: { mimetype: 'image/jpeg', caption: secretStoryCaption } },
      },
    ]);
    const fwdFailLogged = await waitForCondition(() =>
      rtA.getLogs().some((l) => l.message.includes('[STORY_FORWARD_FAILED]') && l.message.includes('OBS_FWD_FAIL'))
    );
    assert.equal(fwdFailLogged, true);

    const allLogsText = rtA.getLogs().map((l) => l.message).join('\n');
    const requiredEvents = [
      'STORY_RECEIVED',
      'STORY_ELIGIBILITY_CHECK',
      'STORY_QUEUE_ADMITTED',
      'STORY_DEFERRED',
      'STORY_RESUMED',
      'STORY_DOWNLOAD_STARTED',
      'STORY_DOWNLOAD_SUCCESS',
      'STORY_DOWNLOAD_FAILED',
      'STORY_FORWARD_STARTED',
      'STORY_FORWARD_SUCCESS',
      'STORY_FORWARD_FAILED',
      'STORY_DEDUP_SKIPPED',
    ];
    for (const evTag of requiredEvents) {
      assert.ok(allLogsText.includes(`[${evTag}]`), `Missing structured log event [${evTag}]`);
    }

    // Check shared traceId consistency on OBS_FULL_1 lifecycle logs
    const obs1TraceMatches = rtA
      .getLogs()
      .filter((l) => l.message.includes('OBS_FULL_1') && l.message.includes('traceId='))
      .map((l) => l.message.match(/traceId=([a-zA-Z0-9_-]+)/)?.[1])
      .filter(Boolean);
    assert.ok(obs1TraceMatches.length >= 6);
    assert.ok(createStoryTraceId().startsWith('st_'));

    // Privacy check: NEVER log message body/caption, full phone number, credentials, or raw media text
    assert.equal(allLogsText.includes(secretStoryCaption), false, 'Story caption must never appear in logs');
    assert.equal(allLogsText.includes(fullSenderPhone), false, 'Full phone number must never appear in logs');
    assert.equal(allLogsText.includes('RAW_PRIVATE_MEDIA_SECRET_PAYLOAD'), false);

    // Multi-bot isolation + stopBot() cleanup
    assert.equal(rtB.getCapturedMedia().length, 0);
    assert.equal(harnessB.sentMessages.length, 0);

    await rtA.stopBot();
    const sentBeforePostStop = harnessA.sentMessages.length;
    harnessA.emitUpsert([
      {
        key: {
          remoteJid: 'status@broadcast',
          id: 'AFTER_STOP_IGNORED',
          fromMe: false,
          participant: `${fullSenderPhone}@s.whatsapp.net`,
        },
        pushName: 'AfterStop',
        messageTimestamp: 1765190399,
        message: { imageMessage: { mimetype: 'image/jpeg', caption: 'After stop' } },
      },
    ]);
    await new Promise((r) => setTimeout(r, 80));
    assert.equal(harnessA.sentMessages.length, sentBeforePostStop);
    assert.equal(rtAInternal.storyHandler.getDeferredStoriesCount(), 0);
  } finally {
    if (manager) await manager.shutdownAll();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('R2-6. Non-priority ptvMessage video status and unmapped @lid non-priority status download cleanly even with priorityNumbers populated', async () => {
  const dir = makeTempDir('cuyara-r2-ptv-');
  let rt: WhatsAppBotRuntime | null = null;
  try {
    seedRegisteredCreds(dir, '628999000111');
    const harness = createHarnessSocket({ botPhone: '628999000111' });
    rt = new WhatsAppBotRuntime(dir, {
      botId: 'bot-r2-ptv',
      botLabel: 'Bot R2 PTV',
      networkConnectivityProbe: async () => true,
      createSocket: () => harness.sock,
    });
    rt.updateConfig({
      downloadMediaStatus: true,
      autoReadStatus: false,
      autoLikeStatus: false,
      priorityNumbers: ['628111222333'],
      whiteList: [],
      blackList: [],
    });

    const internal = rt as unknown as {
      storyHandler: {
        callbacks: { downloadMediaFn?: (m: WAMessage, s: WASocket) => Promise<Buffer> };
      };
    };
    internal.storyHandler.callbacks.downloadMediaFn = async (m) =>
      Buffer.from(`VIDEO_${m.key?.id || 'x'}`);

    await rt.startBot();
    harness.emitConnected();
    await new Promise((r) => setTimeout(r, 30));

    harness.emitUpsert([
      {
        key: {
          remoteJid: 'status@broadcast',
          id: 'NP_PTV_1',
          fromMe: false,
          participant: '628777666555@s.whatsapp.net',
        },
        pushName: 'NonPriorityPtv',
        messageTimestamp: 1765190500,
        message: { ptvMessage: { mimetype: 'video/mp4', caption: 'Video note status' } },
      },
      {
        key: {
          remoteJid: 'status@broadcast',
          id: 'NP_LID_01',
          fromMe: false,
          participant: '0987654321@lid',
        },
        pushName: 'NonPriorityLid',
        messageTimestamp: 1765190505,
        message: { imageMessage: { mimetype: 'image/jpeg', caption: 'Unmapped LID photo' } },
      },
    ]);

    const done = await waitForCondition(
      () => rt!.getCapturedMedia().length >= 2 && harness.sentMessages.length >= 2
    );
    assert.equal(done, true);
    const items = rt.getCapturedMedia();
    assert.equal(items.some((i) => i.id === 'NP_PTV_1' && i.kind === 'VIDEO'), true);
    assert.equal(items.some((i) => i.id === 'NP_LID_01' && i.localRelativePath.includes('0987654321')), true);
  } finally {
    if (rt) await rt.shutdown();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('R2-7. Android low MemAvailable + brief eventLoopLag spike with healthy heap stays HIGH (never CRITICAL) so non-priority stories forward realtime', async () => {
  const intelDir = makeTempDir('cuyara-r2-android-lag-');
  const intel = new RuntimeIntelligenceService(
    intelDir,
    {
      getAccountsSnapshot: () => [],
      getPluginsSnapshots: () => [],
      getQueuesSnapshot: () => [],
      reconnectWhatsAppAccounts: async () => ({
        reconnectedIds: [],
        healthyIds: [],
        skippedIds: [],
      }),
      recoverPlugins: async () => ({ recoveredPluginIds: [], isolatedPluginIds: [] }),
      syncStateAndAutoResume: async () => ({ resumedIds: [] }),
    },
    {
      resourceOverrideForTests: () => ({
        heapUsedMb: 90,
        heapTotalMb: 1024,
        memoryRssMb: 160,
        osFreeRamMb: 520,
        osTotalRamMb: 5626,
        cpuPercent: 25,
        eventLoopLagMs: 360,
      }),
    }
  );
  const rtDir = makeTempDir('cuyara-r2-realtime-');
  let rt: WhatsAppBotRuntime | null = null;
  try {
    const bp = intel.evaluateBackpressure();
    assert.equal(
      bp.level,
      'HIGH',
      `Android MemAvailable=520MB with lag=360ms and healthy heap must stay HIGH, got ${bp.level}`
    );

    seedRegisteredCreds(rtDir, '628999000111');
    const harness = createHarnessSocket({ botPhone: '628999000111' });
    rt = new WhatsAppBotRuntime(rtDir, {
      botId: 'bot-r2-realtime',
      botLabel: 'Bot R2 Realtime',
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
        getDeferredStoriesCount: () => number;
      };
    };
    internal.storyHandler.callbacks.downloadMediaFn = async (m) =>
      Buffer.from(`RT_${m.key?.id || 'x'}`);

    await rt.startBot();
    harness.emitConnected();
    rt.applyBackpressurePolicy(bp);
    await new Promise((r) => setTimeout(r, 30));

    harness.emitUpsert([
      {
        key: {
          remoteJid: 'status@broadcast',
          id: 'NP_REALTIME_1',
          fromMe: false,
          participant: '628777888999@s.whatsapp.net',
        },
        pushName: 'NonPriorityRealtime',
        messageTimestamp: Math.floor(Date.now() / 1000),
        message: { imageMessage: { mimetype: 'image/jpeg', caption: 'Realtime Non-Prio' } },
      },
    ]);

    const done = await waitForCondition(
      () => rt!.getCapturedMedia().length >= 1 && harness.sentMessages.length >= 1
    );
    assert.equal(done, true);
    assert.equal(internal.storyHandler.getDeferredStoriesCount(), 0);
  } finally {
    if (rt) await rt.shutdown();
    intel.dispose();
    fs.rmSync(intelDir, { recursive: true, force: true });
    fs.rmSync(rtDir, { recursive: true, force: true });
  }
});
