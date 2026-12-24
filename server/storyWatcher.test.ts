import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import type { WAMessage, WASocket } from '@whiskeysockets/baileys';
import { ConfigManager } from './configManager.ts';
import { ContactManager } from './contactManager.ts';
import { StructuredBotLogger } from './logger.ts';
import { StoryAndMediaHandler } from './storyHandler.ts';
import type { BotActivityStats } from './types.ts';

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

function createFakeSocket(options?: {
  userId?: string | null;
  userLid?: string | null;
  lidMap?: Record<string, string>;
  failSend?: boolean;
}) {
  const sentMessages: Array<{ jid: string; content: unknown; opts?: unknown }> = [];
  const readKeys: unknown[] = [];

  const sock = {
    user:
      options?.userId === null
        ? options?.userLid
          ? { lid: options.userLid }
          : undefined
        : {
            id: options?.userId ?? '628111111111:1@s.whatsapp.net',
            ...(options?.userLid ? { lid: options.userLid } : {}),
          },
    signalRepository: options?.lidMap
      ? {
          lidMapping: {
            getPNForLID: async (lid: string) => options.lidMap?.[lid] ?? null,
          },
        }
      : undefined,
    readMessages: async (keys: unknown[]) => {
      readKeys.push(...keys);
    },
    sendMessage: async (jid: string, content: unknown, opts?: unknown) => {
      if (options?.failSend) {
        throw new Error('Simulated WhatsApp sendMessage socket error');
      }
      sentMessages.push({ jid, content, opts });
      return { key: { id: `out_${sentMessages.length}` } };
    },
    updateMediaMessage: async (m: WAMessage) => m,
  } as unknown as WASocket;

  return { sock, sentMessages, readKeys };
}

test('StoryAndMediaHandler captures & forwards image, video, audio, text, @lid mapped, outer participant, and ephemeral wrapped stories cleanly', async () => {
  const dir = makeTempDir('cuyara-story-ok-');
  const authDir = path.join(dir, 'auth_info_baileys');
  fs.mkdirSync(authDir, { recursive: true });
  const credsPath = path.join(authDir, 'creds.json');
  const credsPayload = '{"me":{"id":"628111111111:1@s.whatsapp.net"}}';
  fs.writeFileSync(credsPath, credsPayload, 'utf8');

  try {
    const configMgr = new ConfigManager(dir);
    configMgr.update({
      autoReadStatus: true,
      autoLikeStatus: true,
      downloadMediaStatus: true,
      forwardTargetMode: 'OWNER',
      sensorNomor: false,
    });
    const contactMgr = new ContactManager(dir);
    contactMgr.upsertFromBaileys([
      {
        id: '628222222222@s.whatsapp.net',
        phoneNumber: '628222222222',
        name: 'Budi',
      },
    ]);
    const logger = new StructuredBotLogger();
    let stats = makeStats();

    const { sock, sentMessages, readKeys } = createFakeSocket({
      lidMap: {
        '998877665544@lid': '628222222222@s.whatsapp.net',
      },
    });

    const handler = new StoryAndMediaHandler(dir, configMgr, contactMgr, logger, {
      getStats: () => stats,
      patchStats: (up) => {
        stats = up(stats);
      },
      rememberSentId: () => undefined,
      downloadMediaFn: async (msg) => Buffer.from(`media:${msg.key.id}`),
    });

    // 1. Ephemeral-wrapped image story from @lid contact (with lidMapping -> Budi)
    await handler.handleStatusMessage(sock, {
      key: {
        remoteJid: 'status@broadcast',
        id: 'story_img_lid_1',
        fromMe: false,
        participant: '998877665544@lid',
      },
      pushName: 'Budi WA',
      messageTimestamp: 1700000000,
      message: {
        ephemeralMessage: {
          message: {
            imageMessage: {
              mimetype: 'image/jpeg',
              caption: 'Foto pagi hari',
            },
          },
        },
      },
    } as WAMessage);

    // 2. Video story with top-level msg.participant (key.participant omitted)
    await handler.handleStatusMessage(sock, {
      key: {
        remoteJid: 'status@broadcast',
        id: 'story_vid_outer_2',
        fromMe: false,
      },
      participant: '628333333333@s.whatsapp.net',
      pushName: 'Ani',
      messageTimestamp: 1700000100,
      message: {
        videoMessage: {
          mimetype: 'video/mp4',
          caption: 'Video singkat',
        },
      },
    } as unknown as WAMessage);

    // 3. Text story (extendedTextMessage)
    await handler.handleStatusMessage(sock, {
      key: {
        remoteJid: 'status@broadcast',
        id: 'story_text_3',
        fromMe: false,
        participant: '628444444444@s.whatsapp.net',
      },
      pushName: 'Citra',
      messageTimestamp: 1700000200,
      message: {
        extendedTextMessage: {
          text: 'Promo akhir pekan CUYARA!',
        },
      },
    } as WAMessage);

    // 4. Audio story (audioMessage)
    await handler.handleStatusMessage(sock, {
      key: {
        remoteJid: 'status@broadcast',
        id: 'story_audio_4',
        fromMe: false,
        participant: '628555555555@s.whatsapp.net',
      },
      pushName: 'Deni',
      messageTimestamp: 1700000300,
      message: {
        audioMessage: {
          mimetype: 'audio/ogg; codecs=opus',
          ptt: true,
        },
      },
    } as WAMessage);

    assert.equal(readKeys.length, 4);
    assert.equal(stats.storiesRead, 4);
    assert.equal(stats.storiesLiked, 4);
    assert.equal(stats.mediaDownloaded, 3);
    assert.equal(handler.getCapturedMedia().length, 3);

    const ownerForwards = sentMessages.filter(
      (m) => m.jid === '628111111111@s.whatsapp.net'
    );
    // 1 image + 1 video + 1 text + (1 audio header text + 1 audio voice note) = 5 messages forwarded to owner
    assert.equal(ownerForwards.length, 5);
    const imgFwd = ownerForwards[0].content as { caption?: string };
    assert.match(String(imgFwd.caption), /NEW STORY WA/);
    assert.match(String(imgFwd.caption), /Dari: Budi/);
    assert.match(String(imgFwd.caption), /Tipe: FOTO/);
    assert.match(String(imgFwd.caption), /Foto pagi hari/);

    // Baileys creds.json MUST remain completely untouched
    assert.equal(fs.readFileSync(credsPath, 'utf8'), credsPayload);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('StoryAndMediaHandler emits explicit diagnostic logs for empty payload, filter skip, download failure, forward failure, and invalid destination', async () => {
  const dir = makeTempDir('cuyara-story-diag-');
  try {
    const configMgr = new ConfigManager(dir);
    configMgr.update({
      autoReadStatus: false,
      autoLikeStatus: false,
      downloadMediaStatus: true,
      blackList: ['628999000111'],
    });
    const contactMgr = new ContactManager(dir);
    const logger = new StructuredBotLogger();
    let stats = makeStats();

    // Case A: Empty payload stub + Blacklist filter + Media download error
    let shouldFailDownload = true;
    const { sock: okSock } = createFakeSocket();
    const handlerA = new StoryAndMediaHandler(dir, configMgr, contactMgr, logger, {
      getStats: () => stats,
      patchStats: (up) => {
        stats = up(stats);
      },
      rememberSentId: () => undefined,
      downloadMediaFn: async () => {
        if (shouldFailDownload) {
          throw new Error('410 media gone from WA CDN');
        }
        return Buffer.from('ok-image-bytes');
      },
    });

    // Empty message stub
    await handlerA.handleStatusMessage(okSock, {
      key: { remoteJid: 'status@broadcast', id: 'stub_1', fromMe: false },
      messageStubType: 2,
    } as unknown as WAMessage);

    // Blacklisted sender
    await handlerA.handleStatusMessage(okSock, {
      key: {
        remoteJid: 'status@broadcast',
        id: 'black_2',
        fromMe: false,
        participant: '628999000111@s.whatsapp.net',
      },
      pushName: 'BlockedUser',
      message: { conversation: 'skip me' },
    } as WAMessage);

    // Media download failure
    await handlerA.handleStatusMessage(okSock, {
      key: {
        remoteJid: 'status@broadcast',
        id: 'dlfail_3',
        fromMe: false,
        participant: '628777000111@s.whatsapp.net',
      },
      pushName: 'FailUser',
      message: { imageMessage: { mimetype: 'image/jpeg' } },
    } as WAMessage);

    // Case B: Download succeeds, but destination JID is unavailable (sock.user undefined)
    shouldFailDownload = false;
    const { sock: noUserSock } = createFakeSocket({ userId: null, userLid: null });
    await handlerA.handleStatusMessage(noUserSock, {
      key: {
        remoteJid: 'status@broadcast',
        id: 'nodest_4',
        fromMe: false,
        participant: '628777000222@s.whatsapp.net',
      },
      pushName: 'NoDestUser',
      message: { imageMessage: { mimetype: 'image/jpeg' } },
    } as WAMessage);

    // Case C: Download succeeds, but sendMessage throws during forward
    const { sock: failSendSock } = createFakeSocket({ failSend: true });
    await handlerA.handleStatusMessage(failSendSock, {
      key: {
        remoteJid: 'status@broadcast',
        id: 'sendfail_5',
        fromMe: false,
        participant: '628777000333@s.whatsapp.net',
      },
      pushName: 'SendFailUser',
      message: { imageMessage: { mimetype: 'image/jpeg' } },
    } as WAMessage);

    const logMessages = logger.getAll().map((l) => `[${l.severity}:${l.category}] ${l.message}`);
    assert.ok(logMessages.some((m) => /tanpa payload msg\.message/i.test(m)), logMessages.join('\n'));
    assert.ok(logMessages.some((m) => /dilewati karena filter.*Blacklist/i.test(m)), logMessages.join('\n'));
    assert.ok(logMessages.some((m) => /Unduhan media gagal.*410 media gone/i.test(m)), logMessages.join('\n'));
    assert.ok(
      logMessages.some((m) => /tujuan penerusan tidak valid atau tidak tersedia/i.test(m)),
      logMessages.join('\n')
    );
    assert.ok(
      logMessages.some((m) => /Pengiriman media IMAGE ke tujuan aktif gagal.*Simulated WhatsApp sendMessage/i.test(m)),
      logMessages.join('\n')
    );
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('StoryPriorityQueue preempts queued normal stories, retries transient download failures, exempts priorityNumbers from whitelist exclusion, and emits timing logs', async () => {
  const { StoryPriorityQueue } = await import('./storyHandler.ts');
  const { MessageMonitor } = await import('./messageMonitor.ts');

  const dir = makeTempDir('cuyara-story-prio-');
  try {
    // 1. StoryPriorityQueue ordering: 1 concurrency -> task1 runs, then normal2 & normal3 queued, then prio4 queued -> prio4 executes BEFORE normal2/normal3
    const queue = new StoryPriorityQueue(1);
    const executionOrder: string[] = [];
    let releaseFirst!: () => void;
    const firstGate = new Promise<void>((resolve) => {
      releaseFirst = resolve;
    });

    const p1 = queue.enqueue(async () => {
      executionOrder.push('normal_1_start');
      await firstGate;
      executionOrder.push('normal_1_end');
    }, false);
    const p2 = queue.enqueue(async () => {
      executionOrder.push('normal_2');
    }, false);
    const p3 = queue.enqueue(async () => {
      executionOrder.push('normal_3');
    }, false);
    const p4 = queue.enqueue(async ({ queueDelayMs }) => {
      executionOrder.push('priority_4');
      assert.equal(queueDelayMs >= 0, true);
    }, true);

    releaseFirst();
    await Promise.all([p1, p2, p3, p4]);
    assert.deepEqual(executionOrder, [
      'normal_1_start',
      'normal_1_end',
      'priority_4',
      'normal_2',
      'normal_3',
    ]);

    // 2. Whitelist exemption + transient retry + extraParticipant priority forwarding + parallel read/like
    const configMgr = new ConfigManager(dir);
    configMgr.update({
      autoReadStatus: true,
      autoLikeStatus: true,
      downloadMediaStatus: true,
      whiteList: ['628444000000'],
      priorityNumbers: ['628999000777'],
      forwardTargetMode: 'OWNER',
    });
    const contactMgr = new ContactManager(dir);
    const logger = new StructuredBotLogger();
    let stats = makeStats();
    const { sock, sentMessages } = createFakeSocket();

    const monitor = new MessageMonitor(configMgr, contactMgr, logger, {
      storageRootDir: dir,
      patchStats: (up) => {
        stats = up(stats);
      },
      rememberSentId: () => undefined,
    });

    let dlAttempts = 0;
    const handler = new StoryAndMediaHandler(dir, configMgr, contactMgr, logger, {
      getStats: () => stats,
      patchStats: (up) => {
        stats = up(stats);
      },
      rememberSentId: () => undefined,
      downloadMediaFn: async () => {
        dlAttempts += 1;
        if (dlAttempts === 1) {
          throw new Error('ECONNRESET transient timeout');
        }
        return Buffer.from('recovered-story-image');
      },
      onPriorityStory: (s, msg, media) => monitor.handlePriorityStory(s, msg, media),
    });

    await handler.handleStatusMessage(
      sock,
      {
        key: {
          remoteJid: 'status@broadcast',
          id: 'prio_retry_extra_1',
          fromMe: false,
        },
        participant: '628999000777@s.whatsapp.net',
        pushName: 'VIP Outer',
        messageTimestamp: 1765008931,
        message: {
          imageMessage: {
            mimetype: 'image/jpeg',
            caption: 'VIP transient retry test',
          },
        },
      } as unknown as WAMessage,
      { receivedAtMs: Date.now() - 12, queueDelayMs: 12 }
    );

    assert.equal(dlAttempts, 2);
    assert.equal(stats.mediaDownloaded, 1);
    assert.equal(stats.storiesRead, 1);
    assert.equal(stats.storiesLiked, 1);
    assert.equal(stats.priorityForwarded, 1);

    const ownerForwards = sentMessages.filter((m) => m.jid === '628111111111@s.whatsapp.net');
    assert.equal(ownerForwards.length, 1);

    const logText = logger.getAll().map((l) => l.message).join('\n');
    assert.match(logText, /percobaan #1 gagal sementara/i);
    assert.match(logText, /\[queue=12ms, dl=\d+ms, fwd=\d+ms, total=\d+ms, originalEventAtMs=1765008931000\]/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

