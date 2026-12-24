import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { proto, WAMessageStubType, type WAMessage, type WASocket } from '@whiskeysockets/baileys';
import { AuthSessionManager } from './authManager.ts';
import { CommandHandler } from './commandHandler.ts';
import { ConfigManager, resolveSafeSubpath } from './configManager.ts';
import { ContactManager } from './contactManager.ts';
import { ForwardingRouter } from './forwardingRouter.ts';
import { maskPhoneNumber, sanitizeLogText, StructuredBotLogger } from './logger.ts';
import {
  extractCandidateDigits,
  extractJidDigits,
  inspectProtocolOrEdit,
  isPhoneNumberJid,
  isPrioritySender,
  MessageMonitor,
  resolvePrioritySender,
} from './messageMonitor.ts';
import { PluginManager } from './pluginManager.ts';
import {
  generateBratSticker,
  generateBratVideoSticker,
  generateStickerAudioCard,
  webpStickerToPng,
} from './stickerPlugin.ts';
import { resolveOwnerPrivateChatJid, StoryAndMediaHandler } from './storyHandler.ts';
import type { BotActivityStats } from './types.ts';
import { startCuyaraServer } from '../server.ts';

function makeTempDir(prefix: string): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

test('package.json pins @whiskeysockets/baileys strictly to 7.0.2', () => {
  const pkg = JSON.parse(fs.readFileSync(path.resolve('package.json'), 'utf8')) as {
    dependencies?: Record<string, string>;
  };
  assert.equal(pkg.dependencies?.['@whiskeysockets/baileys'], '7.0.2');
});

test('ConfigManager persists settings and rejects path traversal outside storage root', () => {
  const tmpDir = makeTempDir('cuyara-cfg-');
  try {
    assert.throws(() => resolveSafeSubpath(tmpDir, '../../etc/passwd'));

    const cfg = new ConfigManager(tmpDir);
    assert.equal(cfg.get().language, 'id');
    const updated = cfg.update({
      language: 'en',
      autoLikeStatus: false,
      commandPrefixes: ['#', '!'],
      downloadFolder: 'custom_media',
    });
    assert.equal(updated.language, 'en');
    assert.equal(updated.autoLikeStatus, false);
    assert.deepEqual(updated.commandPrefixes, ['#', '!']);

    const cfgReloaded = new ConfigManager(tmpDir);
    assert.equal(cfgReloaded.get().language, 'en');
    assert.equal(cfgReloaded.get().downloadFolder, 'custom_media');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('StructuredBotLogger redacts Baileys auth keys and sensitive tokens', () => {
  const clean = sanitizeLogText(
    'noiseKey="abc123SECRET" privateKey=deadbeef token=tok_xyz me.id="62812@s.whatsapp.net"'
  );
  assert.equal(clean.includes('abc123SECRET'), false);
  assert.equal(clean.includes('deadbeef'), false);
  assert.equal(clean.includes('tok_xyz'), false);
  assert.equal(clean.includes('[REDACTED]'), true);

  assert.equal(maskPhoneNumber('6281234567890@s.whatsapp.net', true), '6281****890');
  assert.equal(maskPhoneNumber('6281234567890@s.whatsapp.net', false), '6281234567890');
});

test('CommandHandler supports multi-prefix commands, #lang, #listkontak, and self-loop protection', async () => {
  const tmpDir = makeTempDir('cuyara-cmd-');
  try {
    const configManager = new ConfigManager(tmpDir);
    const contactManager = new ContactManager(tmpDir);
    contactManager.upsertFromBaileys([
      { id: '6281234567890@s.whatsapp.net', name: 'Budi', notify: 'Budi' },
      { id: '6285711223344@s.whatsapp.net', name: 'Siti', notify: 'Siti' },
    ]);
    const logger = new StructuredBotLogger();
    const handler = new CommandHandler({
      configManager,
      contactManager,
      logger,
      getUptimeMs: () => 65_000,
      isConnected: () => false,
      postStory: async (payload) => ({
        accepted: true,
        isMock: false,
        commandPreview: `#poststory ${payload.text}`,
        message: 'Dispatched',
      }),
    });

    const pingRes = await handler.execute('!ping');
    assert.equal(pingRes.ok, true);
    assert.equal(pingRes.output.includes('pong!'), true);

    const helpRes = await handler.execute('/help');
    assert.equal(helpRes.ok, true);
    assert.match(helpRes.output, /[.#!/]menu/);

    const langRes = await handler.execute('.lang en');
    assert.equal(langRes.ok, true);
    assert.equal(configManager.get().language, 'en');

    const contactsRes = await handler.execute('#listkontak Budi');
    assert.equal(contactsRes.ok, true);
    assert.equal(contactsRes.output.includes('Budi'), true);

    handler.rememberBotSentId('msg-own-1');
    assert.equal(handler.isBotOwnMessageId('msg-own-1'), true);
    assert.equal(handler.markProcessedMessage('msg-in-1'), true);
    assert.equal(handler.markProcessedMessage('msg-in-1'), false);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('AuthSessionManager isolates session namespaces and loads valid Baileys multi-file state', async () => {
  const tmpDir = makeTempDir('cuyara-auth-');
  try {
    const authA = new AuthSessionManager(tmpDir, 'account_a');
    const authB = new AuthSessionManager(tmpDir, 'account_b');
    assert.notEqual(authA.getSessionDirectory(), authB.getSessionDirectory());

    authA.acquireProcessLock();
    const loaded = await authA.loadMultiFileAuthState();
    assert.ok(loaded.state.creds);
    await loaded.saveCreds();
    assert.equal(authA.hasCredsFile(), true);
    assert.equal(authA.isRegisteredSession(), false);
    authA.releaseProcessLock();
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Express HTTP API + Baileys 7.0.2 runtime starts cleanly and handles QR socket lifecycle', async () => {
  const tmpDir = makeTempDir('cuyara-srv-');
  let handle: Awaited<ReturnType<typeof startCuyaraServer>> | null = null;

  try {
    const activeHandle = await startCuyaraServer({
      port: 0,
      host: '127.0.0.1',
      storageDir: tmpDir,
      skipViteMiddleware: true,
    });
    handle = activeHandle;
    const addr = activeHandle.server.address();
    const port = addr && typeof addr === 'object' ? addr.port : activeHandle.port;
    assert.ok(Number.isInteger(port) && port > 0);
    const infoRes = await fetch(`http://127.0.0.1:${port}/api/bot/info`);
    assert.equal(infoRes.status, 200);
    const infoJson = (await infoRes.json()) as {
      isMock: boolean;
      baileysVersion: string;
      connectionState: string;
    };
    assert.equal(infoJson.isMock, false);
    assert.equal(infoJson.baileysVersion, '7.0.2');

    const cmdRes = await fetch(`http://127.0.0.1:${port}/api/bot/commands/execute`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ commandText: '!ping' }),
    });
    assert.equal(cmdRes.status, 200);
    const cmdJson = (await cmdRes.json()) as { ok: boolean; output: string };
    assert.equal(cmdJson.ok, true);
    assert.equal(cmdJson.output.includes('pong!'), true);

    // Attempt a real Baileys QR request and wait briefly for live qr or network error
    const qrPromise = new Promise<{ qrReceived: boolean; qrLen: number; error: string | null }>(
      (resolve) => {
        const timer = setTimeout(() => {
          resolve({
            qrReceived: Boolean(activeHandle.runtime.getInfo().lastQrData),
            qrLen: activeHandle.runtime.getInfo().lastQrData?.length ?? 0,
            error: activeHandle.runtime.getInfo().lastError,
          });
        }, 6500);
        const unsub = activeHandle.runtime.subscribeQr((qr) => {
          if (qr) {
            clearTimeout(timer);
            unsub();
            resolve({ qrReceived: true, qrLen: qr.length, error: null });
          }
        });
      }
    );

    const reqQrRes = await fetch(`http://127.0.0.1:${port}/api/bot/qr/request`, { method: 'POST' });
    assert.equal(reqQrRes.status, 200);
    const probe = await qrPromise;
    console.log('[TEST2_BAILEYS_QR_PROBE]', JSON.stringify(probe));

    const stopRes = await fetch(`http://127.0.0.1:${port}/api/bot/stop`, { method: 'POST' });
    assert.equal(stopRes.status, 200);
    const afterStop = (await stopRes.json()) as { connectionState: string };
    assert.equal(afterStop.connectionState, 'DISCONNECTED');
  } finally {
    await handle?.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

function createTestStats(): BotActivityStats {
  return {
    storiesRead: 0,
    storiesLiked: 0,
    mediaDownloaded: 0,
    viewOnceCaptured: 0,
    callsRejected: 0,
    groupKicks: 0,
    storiesPosted: 0,
    messagesIn: 0,
    messagesOut: 0,
  };
}

test('resolveOwnerPrivateChatJid normalizes owner JID and rejects invalid targets', () => {
  assert.equal(
    resolveOwnerPrivateChatJid({ user: { id: '6281234567890:15@s.whatsapp.net' } } as unknown as WASocket),
    '6281234567890@s.whatsapp.net'
  );
  assert.equal(resolveOwnerPrivateChatJid(null), null);
  assert.equal(
    resolveOwnerPrivateChatJid({ user: { id: 'status@broadcast' } } as unknown as WASocket),
    null
  );
  assert.equal(
    resolveOwnerPrivateChatJid({ user: { id: '1203630001@g.us' } } as unknown as WASocket),
    null
  );
});

test('StoryAndMediaHandler forwards photo, video, and audio status media to owner private chat without leaks or duplicates', async () => {
  const tmpDir = makeTempDir('cuyara-story-');
  try {
    const configManager = new ConfigManager(tmpDir);
    configManager.update({
      autoReadStatus: true,
      autoLikeStatus: false,
      downloadMediaStatus: true,
      language: 'id',
    });
    const contactManager = new ContactManager(tmpDir);
    const logger = new StructuredBotLogger();
    let stats = createTestStats();
    const rememberedIds: string[] = [];

    const payloadByMsgId = new Map<string, Buffer>([
      ['IMG_1', Buffer.from('fake-jpeg-bytes')],
      ['VID_1', Buffer.from('fake-mp4-bytes')],
      ['AUD_1', Buffer.from('fake-opus-bytes')],
    ]);

    const handler = new StoryAndMediaHandler(tmpDir, configManager, contactManager, logger, {
      getStats: () => ({ ...stats }),
      patchStats: (updater) => {
        stats = updater(stats);
      },
      rememberSentId: (id) => {
        if (id) rememberedIds.push(id);
      },
      downloadMediaFn: async (msg) => {
        const buf = payloadByMsgId.get(msg.key.id || '');
        if (!buf) throw new Error('Unexpected message ID');
        return buf;
      },
    });

    const sentCalls: Array<{ jid: string; content: Record<string, unknown> }> = [];
    const readCalls: unknown[] = [];
    let outCounter = 0;

    const mockSock = {
      user: { id: '6281234567890:22@s.whatsapp.net', name: 'OwnerBot' },
      readMessages: async (keys: unknown[]) => {
        readCalls.push(keys);
      },
      sendMessage: async (jid: string, content: Record<string, unknown>) => {
        outCounter += 1;
        sentCalls.push({ jid, content });
        return { key: { id: `OUT_${outCounter}` } };
      },
      updateMediaMessage: async (m: WAMessage) => m,
    } as unknown as WASocket;

    const photoMsg: WAMessage = {
      key: {
        remoteJid: 'status@broadcast',
        id: 'IMG_1',
        fromMe: false,
        participant: '97406284726375@lid',
        participantAlt: '6289876543210@s.whatsapp.net',
      },
      pushName: 'Teman 6289876543210',
      message: {
        imageMessage: {
          mimetype: 'image/jpeg',
          caption: 'Foto uji coba',
          url: 'https://mmg.whatsapp.net/test-img',
        },
      },
    };

    const videoMsg: WAMessage = {
      key: {
        remoteJid: 'status@broadcast',
        id: 'VID_1',
        fromMe: false,
        participant: '97406284726375@lid',
      },
      pushName: 'VideoSender',
      message: {
        videoMessage: {
          mimetype: 'video/mp4',
          caption: 'Video uji coba',
          gifPlayback: true,
          url: 'https://mmg.whatsapp.net/test-vid',
        },
      },
    };

    const audioMsg: WAMessage = {
      key: {
        remoteJid: 'status@broadcast',
        id: 'AUD_1',
        fromMe: false,
        participant: '97406284726375@lid',
      },
      pushName: 'AudioSender',
      message: {
        audioMessage: {
          mimetype: 'audio/ogg; codecs=opus',
          ptt: true,
          url: 'https://mmg.whatsapp.net/test-aud',
        },
      },
    };

    await handler.handleStatusMessage(mockSock, photoMsg);
    // Re-send same photo status event -> must be ignored (no duplicate forward)
    await handler.handleStatusMessage(mockSock, photoMsg);
    await handler.handleStatusMessage(mockSock, videoMsg);
    await handler.handleStatusMessage(mockSock, audioMsg);

    // 1 photo + 1 video + 2 audio (caption text + audio payload) = 4 outbound messages
    assert.equal(sentCalls.length, 4);
    assert.equal(readCalls.length, 3);
    assert.equal(stats.mediaDownloaded, 3);
    assert.equal(stats.messagesOut, 4);
    assert.deepEqual(rememberedIds, ['OUT_1', 'OUT_2', 'OUT_3', 'OUT_4']);

    // Photo verification (NEW STORY WA · FOTO)
    assert.equal(sentCalls[0].jid, '6281234567890@s.whatsapp.net');
    assert.equal(Buffer.isBuffer(sentCalls[0].content.image), true);
    assert.equal((sentCalls[0].content.image as Buffer).toString(), 'fake-jpeg-bytes');
    assert.equal(sentCalls[0].content.mimetype, 'image/jpeg');
    assert.equal(String(sentCalls[0].content.caption).includes('NEW STORY WA'), true);
    assert.equal(String(sentCalls[0].content.caption).includes('Tipe: FOTO'), true);
    assert.equal(String(sentCalls[0].content.caption).includes('Foto uji coba'), true);
    assert.equal(String(sentCalls[0].content.caption).includes('CUYARA Assistant - @ITSME.CUYA'), true);

    // Video verification (NEW STORY WA · VIDEO)
    assert.equal(sentCalls[1].jid, '6281234567890@s.whatsapp.net');
    assert.equal(Buffer.isBuffer(sentCalls[1].content.video), true);
    assert.equal((sentCalls[1].content.video as Buffer).toString(), 'fake-mp4-bytes');
    assert.equal(sentCalls[1].content.gifPlayback, true);
    assert.equal(String(sentCalls[1].content.caption).includes('Tipe: VIDEO'), true);

    // Audio verification (NEW STORY WA · SOUND text card + audio)
    assert.equal(sentCalls[2].jid, '6281234567890@s.whatsapp.net');
    assert.equal(String(sentCalls[2].content.text).includes('NEW STORY WA'), true);
    assert.equal(String(sentCalls[2].content.text).includes('Tipe: SOUND'), true);
    assert.equal(sentCalls[3].jid, '6281234567890@s.whatsapp.net');
    assert.equal(Buffer.isBuffer(sentCalls[3].content.audio), true);
    assert.equal((sentCalls[3].content.audio as Buffer).toString(), 'fake-opus-bytes');
    assert.equal(sentCalls[3].content.mimetype, 'audio/ogg; codecs=opus');
    assert.equal(sentCalls[3].content.ptt, true);

    const captured = handler.getCapturedMedia();
    assert.equal(captured.length, 3);
    assert.equal(captured.every((item) => item.forwardedToOwner === true), true);

    // Ensure logs never expose raw phone numbers
    const allLogsText = logger
      .getAll()
      .map((l) => l.message)
      .join('\n');
    assert.equal(allLogsText.includes('6281234567890'), false);
    assert.equal(allLogsText.includes('6289876543210'), false);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('StoryAndMediaHandler handles non-media status, download failure, send failure, and filters cleanly', async () => {
  const tmpDir = makeTempDir('cuyara-story-edge-');
  try {
    const configManager = new ConfigManager(tmpDir);
    configManager.update({
      autoReadStatus: false,
      autoLikeStatus: false,
      downloadMediaStatus: true,
      blackList: ['628555000111'],
    });
    const contactManager = new ContactManager(tmpDir);
    const logger = new StructuredBotLogger();
    let stats = createTestStats();

    let downloadShouldFail = false;
    let sendShouldFail = false;

    const handler = new StoryAndMediaHandler(tmpDir, configManager, contactManager, logger, {
      getStats: () => ({ ...stats }),
      patchStats: (updater) => {
        stats = updater(stats);
      },
      rememberSentId: () => undefined,
      downloadMediaFn: async () => {
        if (downloadShouldFail) {
          throw new Error('HTTP 410 Media expired');
        }
        return Buffer.from('ok-media-buffer');
      },
    });

    const sentPayloads: unknown[] = [];
    const mockSock = {
      user: { id: '6281234567890:1@s.whatsapp.net' },
      sendMessage: async (_jid: string, payload: unknown) => {
        if (sendShouldFail) {
          throw new Error('Socket closed during sendMessage');
        }
        sentPayloads.push(payload);
        return { key: { id: 'OUT_OK' } };
      },
      updateMediaMessage: async (m: WAMessage) => m,
    } as unknown as WASocket;

    // 1. Text status forwards with Tipe: TEKS and protocol frame is ignored safely
    await handler.handleStatusMessage(mockSock, {
      key: { remoteJid: 'status@broadcast', id: 'TXT_1', fromMe: false, participant: '628111222333@s.whatsapp.net' },
      pushName: 'Teman Teks',
      messageTimestamp: Math.floor(Date.now() / 1000),
      message: { extendedTextMessage: { text: 'Status teks saja' } },
    });
    await handler.handleStatusMessage(mockSock, {
      key: { remoteJid: 'status@broadcast', id: 'PROTO_1', fromMe: false, participant: '628111222333@s.whatsapp.net' },
      message: { protocolMessage: { type: 0 } },
    });
    assert.equal(sentPayloads.length, 1);
    assert.equal(
      String((sentPayloads[0] as { text?: string }).text).includes('Tipe: TEKS'),
      true
    );
    assert.equal(
      String((sentPayloads[0] as { text?: string }).text).includes('Status teks saja'),
      true
    );

    // 2. Blacklisted contact with :device suffix -> skipped cleanly
    await handler.handleStatusMessage(mockSock, {
      key: { remoteJid: 'status@broadcast', id: 'BLK_1', fromMe: false, participant: '628555000111:4@s.whatsapp.net' },
      message: { imageMessage: { mimetype: 'image/jpeg', url: 'https://mmg.whatsapp.net/blk' } },
    });
    assert.equal(sentPayloads.length, 1);

    // 3. Download failure -> logged as ERROR, never calls sendMessage
    downloadShouldFail = true;
    await handler.handleStatusMessage(mockSock, {
      key: { remoteJid: 'status@broadcast', id: 'DL_FAIL_1', fromMe: false, participant: '628777888999@s.whatsapp.net' },
      message: { imageMessage: { mimetype: 'image/jpeg', url: 'https://mmg.whatsapp.net/fail' } },
    });
    assert.equal(sentPayloads.length, 1);
    assert.equal(stats.mediaDownloaded, 0);
    assert.equal(
      logger.getAll().some((l) => l.severity === 'ERROR' && l.message.includes('HTTP 410 Media expired')),
      true
    );

    // 4. Send failure -> downloaded locally, error logged clearly, forwardedToOwner remains false
    downloadShouldFail = false;
    sendShouldFail = true;
    await handler.handleStatusMessage(mockSock, {
      key: { remoteJid: 'status@broadcast', id: 'SEND_FAIL_1', fromMe: false, participant: '628777888999@s.whatsapp.net' },
      message: { imageMessage: { mimetype: 'image/jpeg', url: 'https://mmg.whatsapp.net/ok' } },
    });
    assert.equal(stats.mediaDownloaded, 1);
    assert.equal(handler.getCapturedMedia()[0]?.forwardedToOwner, false);
    assert.equal(
      logger.getAll().some((l) => l.severity === 'ERROR' && l.message.includes('Socket closed during sendMessage')),
      true
    );
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('MessageMonitor handles Anti-Delete, Anti-Edit, Priority personal chat/story, and #tujuan target routing', async () => {
  const tmpDir = makeTempDir('cuyara-mon-');
  try {
    const configManager = new ConfigManager(tmpDir);
    configManager.update({
      antiDeleteMessage: true,
      antiEditMessage: true,
      priorityNumbers: ['628999000111'],
      forwardTargetMode: 'GROUP',
      forwardTargetJid: '120363111222333@g.us',
      sensorNomor: true,
    });
    const contactManager = new ContactManager(tmpDir);
    contactManager.upsertFromBaileys([
      { id: '628999000111@s.whatsapp.net', name: 'VIP Prioritas', notify: 'VIP' },
    ]);
    const logger = new StructuredBotLogger();
    let stats = createTestStats();

    const monitor = new MessageMonitor(configManager, contactManager, logger, {
      patchStats: (updater) => {
        stats = updater(stats);
      },
      rememberSentId: () => undefined,
      downloadMediaFn: async () => Buffer.from('deleted-photo-bytes'),
    });

    const sent: Array<{ jid: string; content: Record<string, unknown> }> = [];
    const mockSock = {
      user: { id: '6281234567890:1@s.whatsapp.net' },
      sendMessage: async (jid: string, content: Record<string, unknown>) => {
        sent.push({ jid, content });
        return { key: { id: `MON_${sent.length}` } };
      },
      updateMediaMessage: async (m: WAMessage) => m,
    } as unknown as WASocket;

    // 1. Incoming personal chat from priority contact
    const prioMsg: WAMessage = {
      key: {
        remoteJid: '628999000111@s.whatsapp.net',
        id: 'MSG_PRIO_1',
        fromMe: false,
      },
      pushName: 'VIP Prioritas',
      messageTimestamp: Math.floor(Date.now() / 1000),
      message: {
        imageMessage: {
          mimetype: 'image/jpeg',
          caption: 'Rahasia penting',
          url: 'https://mmg.whatsapp.net/prio-img',
        },
      },
    };
    monitor.cacheMessage(prioMsg);
    await monitor.handlePriorityPersonalChat(mockSock, prioMsg);
    // Dedup check
    await monitor.handlePriorityPersonalChat(mockSock, prioMsg);

    assert.equal(sent.length, 1);
    assert.equal(sent[0].jid, '120363111222333@g.us');
    assert.equal(String(sent[0].content.caption).includes('⭐ PRIORITAS -'), true);
    assert.equal(String(sent[0].content.caption).includes('Chat: Pribadi'), true);
    assert.equal(String(sent[0].content.caption).includes('Rahasia penting'), true);
    assert.equal(String(sent[0].content.caption).includes('CUYARA Assistant - @ITSME.CUYA'), true);

    // 2. Edit detected on cached message (protocolMessage.type === 14)
    await monitor.handlePossibleProtocolOrEdit(mockSock, {
      key: { remoteJid: '628999000111@s.whatsapp.net', id: 'EDIT_EVT_1', fromMe: false },
      message: {
        protocolMessage: {
          type: 14,
          key: { remoteJid: '628999000111@s.whatsapp.net', id: 'MSG_PRIO_1' },
          editedMessage: { conversation: 'Rahasia diubah' },
        },
      },
    });
    assert.equal(sent.length, 2);
    assert.equal(String(sent[1].content.text).includes('ANTI-EDIT'), true);
    assert.equal(String(sent[1].content.text).includes('Rahasia penting'), true);
    assert.equal(String(sent[1].content.text).includes('Rahasia diubah'), true);

    // 3. Revoke / Delete detected on cached media message (protocolMessage.type === 0)
    await monitor.handlePossibleProtocolOrEdit(mockSock, {
      key: { remoteJid: '628999000111@s.whatsapp.net', id: 'DEL_EVT_1', fromMe: false },
      message: {
        protocolMessage: {
          type: 0,
          key: { remoteJid: '628999000111@s.whatsapp.net', id: 'MSG_PRIO_1' },
        },
      },
    });
    assert.equal(sent.length, 3);
    assert.equal(Buffer.isBuffer(sent[2].content.image), true);
    assert.equal(String(sent[2].content.caption).includes('ANTI-DELETE'), true);

    // 4. Priority Story when downloadMediaStatus=false still forwards media + metadata
    await monitor.handlePriorityStory(
      mockSock,
      {
        key: {
          remoteJid: 'status@broadcast',
          participant: '628999000111@s.whatsapp.net',
          id: 'STORY_PRIO_1',
          fromMe: false,
        },
        pushName: 'VIP Prioritas',
        message: {
          imageMessage: { mimetype: 'image/jpeg', caption: 'Story prioritas ku', url: 'https://mmg.whatsapp.net/sp' },
        },
      },
      null
    );
    assert.equal(sent.length, 4);
    assert.equal(String(sent[3].content.caption).includes('⭐ PRIORITAS -'), true);
    assert.equal(String(sent[3].content.caption).includes('Chat: Story WA'), true);
    assert.equal(stats.priorityForwarded, 2);
    assert.equal(stats.editedCaptured, 1);
    assert.equal(stats.deletedCaptured, 1);

    // Ensure raw number never leaks into logger entries
    const logsText = logger.getAll().map((l) => l.message).join('\n');
    assert.equal(logsText.includes('628999000111'), false);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('StickerPlugin generates real WebP stickers (#brat, #brat --green, #bratvideo, #stickeraudio) and PNG (#toimg)', async () => {
  const bratWhite = await generateBratSticker('cuyara core');
  assert.equal(bratWhite.subarray(0, 4).toString('ascii'), 'RIFF');
  assert.equal(bratWhite.subarray(8, 12).toString('ascii'), 'WEBP');

  const bratGreen = await generateBratSticker('brat hijau', 'green');
  assert.equal(bratGreen.subarray(0, 4).toString('ascii'), 'RIFF');
  assert.equal(bratGreen.subarray(8, 12).toString('ascii'), 'WEBP');

  const bratAnim = await generateBratVideoSticker('cuyara core mantap');
  assert.equal(bratAnim.subarray(0, 4).toString('ascii'), 'RIFF');
  assert.equal(bratAnim.subarray(8, 12).toString('ascii'), 'WEBP');
  assert.equal(bratAnim.length > bratWhite.length, true);

  const audioCard = await generateStickerAudioCard('Voice Note Owner', 42);
  assert.equal(audioCard.subarray(0, 4).toString('ascii'), 'RIFF');
  assert.equal(audioCard.subarray(8, 12).toString('ascii'), 'WEBP');

  const pngOut = await webpStickerToPng(bratWhite);
  assert.equal(pngOut.subarray(0, 4).toString('hex'), '89504e47');
});

test('CommandHandler enforces owner-only guard on remote WhatsApp #set/#prioritas/#tujuan and updates config for owner', async () => {
  const tmpDir = makeTempDir('cuyara-owner-');
  try {
    const configManager = new ConfigManager(tmpDir);
    const contactManager = new ContactManager(tmpDir);
    const logger = new StructuredBotLogger();
    const pluginManager = new PluginManager(tmpDir, logger, {
      patchStats: () => undefined,
      rememberSentId: () => undefined,
      postStory: async () => ({
        accepted: true,
        isMock: false,
        commandPreview: '#poststory',
        message: 'ok',
      }),
    });

    const handler = new CommandHandler({
      configManager,
      contactManager,
      pluginManager,
      logger,
      getUptimeMs: () => 5000,
      isConnected: () => true,
      listJoinedGroups: async () => [{ jid: '120363999@g.us', subject: 'Bot Archive', size: 3 }],
      postStory: async () => ({
        accepted: true,
        isMock: false,
        commandPreview: '#poststory',
        message: 'ok',
      }),
    });

    // Non-owner WhatsApp caller must be denied for admin commands
    const denied = await handler.execute('#prioritas add 62811112222', 'WHATSAPP', false);
    assert.equal(denied.ok, false);
    assert.equal(denied.output.includes('pemilik'), true);

    // Owner remote execution succeeds
    const addPrio = await handler.execute('#prioritas add 62811112222', 'WHATSAPP', true);
    assert.equal(addPrio.ok, true);
    assert.deepEqual(configManager.get().priorityNumbers, ['62811112222']);

    const setRes = await handler.execute('#set antiedit off', 'WHATSAPP', true);
    assert.equal(setRes.ok, true);
    assert.equal(configManager.get().antiEditMessage, false);

    const tujuanGroup = await handler.execute('#tujuan 120363999@g.us', 'WHATSAPP', true);
    assert.equal(tujuanGroup.ok, true);
    assert.equal(configManager.get().forwardTargetMode, 'GROUP');
    assert.equal(configManager.get().forwardTargetJid, '120363999@g.us');

    const listGrup = await handler.execute('#tujuan listgrup', 'WHATSAPP', true);
    assert.equal(listGrup.ok, true);
    assert.equal(listGrup.output.includes('Bot Archive'), true);

    const statusRes = await handler.execute('#status', 'WHATSAPP', true);
    assert.equal(statusRes.ok, true);
    assert.equal(statusRes.output.includes('CUYARA CORE'), true);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('PluginManager evaluates Auto-Responder rules with cooldown & persists plugins.json, plus HTTP plugin endpoints', async () => {
  const tmpDir = makeTempDir('cuyara-plg-');
  let handle: Awaited<ReturnType<typeof startCuyaraServer>> | null = null;

  try {
    handle = await startCuyaraServer({
      port: 0,
      host: '127.0.0.1',
      storageDir: tmpDir,
      skipViteMiddleware: true,
    });
    const addr = handle.server.address();
    const port = addr && typeof addr === 'object' ? addr.port : handle.port;
    assert.ok(Number.isInteger(port) && port > 0);
    // CRUD auto-responder via HTTP
    const createRule = await fetch(`http://127.0.0.1:${port}/api/bot/plugins/responder`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Sapa Pagi',
        matchMode: 'CONTAINS',
        pattern: 'pagi',
        caseSensitive: false,
        replyText: 'Selamat pagi {pengirim}, jam {jam}',
        cooldownSeconds: 30,
        ignoreGroups: false,
        enabled: true,
      }),
    });
    assert.equal(createRule.status, 200);
    const plgJson = (await createRule.json()) as {
      autoResponders: Array<{ id: string; pattern: string }>;
      scheduledTasks: unknown[];
    };
    assert.equal(plgJson.autoResponders.length, 1);
    assert.equal(plgJson.autoResponders[0].pattern, 'pagi');

    const createTask = await fetch(`http://127.0.0.1:${port}/api/bot/plugins/scheduler`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: 'Promo Harian',
        targetJid: 'status@broadcast',
        messagePayload: 'Halo semuanya',
        intervalMinutes: 120,
        quietHoursEnabled: true,
        quietStart: '23:00',
        quietEnd: '06:00',
        enabled: true,
      }),
    });
    assert.equal(createTask.status, 200);
    const afterTask = (await createTask.json()) as { scheduledTasks: Array<{ id: string }> };
    assert.equal(afterTask.scheduledTasks.length, 1);

    // Direct PluginManager auto-reply evaluation & cooldown test
    const logger = new StructuredBotLogger();
    const pm = new PluginManager(tmpDir, logger, {
      patchStats: () => undefined,
      rememberSentId: () => undefined,
      postStory: async () => ({
        accepted: true,
        isMock: false,
        commandPreview: '#poststory',
        message: 'ok',
      }),
    });
    const replies: Array<{ jid: string; text: string }> = [];
    const mockSock = {
      user: { id: '6281234567890@s.whatsapp.net' },
      sendMessage: async (jid: string, content: { text: string }) => {
        replies.push({ jid, text: content.text });
        return { key: { id: `AR_${replies.length}` } };
      },
    } as unknown as WASocket;

    const incoming: WAMessage = {
      key: { remoteJid: '6285551234@s.whatsapp.net', id: 'IN_AR_1', fromMe: false },
      pushName: 'Rina',
      message: { conversation: 'halo pagi kak' },
    };
    const matched1 = await pm.evaluateIncomingAutoResponder(mockSock, incoming, 'halo pagi kak');
    const matched2 = await pm.evaluateIncomingAutoResponder(mockSock, incoming, 'pagi lagi');
    assert.equal(matched1, true);
    assert.equal(matched2, false); // Blocked by 30s cooldown
    assert.equal(replies.length, 1);
    assert.equal(replies[0].text.includes('Selamat pagi Rina'), true);

    // Media file 404 safety check
    const missingMediaRes = await fetch(`http://127.0.0.1:${port}/api/bot/media/non-existent/file`);
    assert.equal(missingMediaRes.status, 404);
  } finally {
    await handle?.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Priority Contacts resolves @lid, remoteJidAlt, participantAlt, signalRepository.lidMapping, rejects invalid/group chats, and honors #tujuan + Story', async () => {
  const tmpDir = makeTempDir('cuyara-prio-lid-');
  try {
    const configManager = new ConfigManager(tmpDir);
    configManager.update({
      priorityNumbers: ['628999000111'],
      forwardTargetMode: 'NUMBER',
      forwardTargetJid: '628777888999@s.whatsapp.net',
      sensorNomor: false,
      antiDeleteMessage: false,
      antiEditMessage: false,
    });
    const contactManager = new ContactManager(tmpDir);
    contactManager.upsertFromBaileys([
      { id: '628999000111@s.whatsapp.net', name: 'Klien VIP', notify: 'VIP' },
    ]);
    const logger = new StructuredBotLogger();
    const forwardingRouter = new ForwardingRouter(tmpDir, configManager, logger);
    let stats = createTestStats();

    const monitor = new MessageMonitor(configManager, contactManager, logger, {
      patchStats: (updater) => {
        stats = updater(stats);
      },
      rememberSentId: () => undefined,
      downloadMediaFn: async () => Buffer.from('prio-story-bytes'),
      resolveDestination: (sock, ctx) => forwardingRouter.resolveDestination(sock, ctx).jid,
    });

    const sent: Array<{ jid: string; content: Record<string, unknown> }> = [];
    const lidLookupCalls: string[] = [];
    const mockSock = {
      user: { id: '628111222333:1@s.whatsapp.net' },
      signalRepository: {
        lidMapping: {
          getPNForLID: async (lid: string) => {
            lidLookupCalls.push(lid);
            if (lid === '97406284726375@lid') {
              return '628999000111:0@s.whatsapp.net';
            }
            if (lid === '88800011122233@lid') {
              throw new Error('Signal store unavailable');
            }
            return null;
          },
        },
      },
      sendMessage: async (jid: string, content: Record<string, unknown>) => {
        sent.push({ jid, content });
        return { key: { id: `PRIO_SENT_${sent.length}` } };
      },
      updateMediaMessage: async (m: WAMessage) => m,
    } as unknown as WASocket;

    // Case 7 (Identity validation): Non-PN / invalid JIDs must never be parsed as phone numbers
    assert.equal(isPhoneNumberJid('97406284726375@lid'), false);
    assert.equal(isPhoneNumberJid('628999000111@newsletter'), false);
    assert.equal(isPhoneNumberJid('628999000111@broadcast'), false);
    assert.equal(isPhoneNumberJid('628999000111@g.us'), false);
    assert.equal(isPhoneNumberJid('123@s.whatsapp.net'), false);
    assert.equal(isPhoneNumberJid('abc123456@s.whatsapp.net'), false);
    assert.equal(isPhoneNumberJid('628999000111:0@s.whatsapp.net'), true);
    assert.equal(extractJidDigits('97406284726375@lid'), '');
    assert.equal(extractJidDigits('628999000111@newsletter'), '');
    assert.deepEqual(
      extractCandidateDigits({
        remoteJid: '628999000111@newsletter',
        participant: '97406284726375@lid',
        id: 'INVALID_1',
      }),
      []
    );

    // Case 1 & 2 & 9: Personal chat with @lid remoteJid + remoteJidAlt phone JID -> forwarded to #tujuan
    await monitor.handlePriorityPersonalChat(mockSock, {
      key: {
        remoteJid: '97406284726375@lid',
        remoteJidAlt: '628999000111@s.whatsapp.net',
        id: 'PRIO_LID_ALT_1',
        fromMe: false,
      },
      pushName: 'Klien VIP',
      messageTimestamp: Math.floor(Date.now() / 1000),
      message: { conversation: 'Halo via remoteJidAlt' },
    });
    assert.equal(sent.length, 1);
    assert.equal(sent[0].jid, '628777888999@s.whatsapp.net');
    assert.equal(String(sent[0].content.text).includes('Halo via remoteJidAlt'), true);
    assert.equal(String(sent[0].content.text).includes('628999000111'), true);

    // Case 3: participantAlt recognized synchronously and asynchronously
    const participantAltResult = await resolvePrioritySender(
      configManager.get(),
      {
        remoteJid: 'status@broadcast',
        participant: '97406284726375@lid',
        participantAlt: '628999000111@s.whatsapp.net',
        id: 'STATUS_ALT_1',
      },
      mockSock
    );
    assert.equal(participantAltResult.isPriority, true);
    assert.equal(participantAltResult.matchedDigits, '628999000111');
    assert.equal(
      isPrioritySender(configManager.get(), {
        remoteJid: '12345@lid',
        remoteJidAlt: '628999000111@s.whatsapp.net',
      }).isPriority,
      true
    );

    // Case 4: Personal chat with ONLY @lid (no remoteJidAlt) resolved via sock.signalRepository.lidMapping.getPNForLID
    await monitor.handlePriorityPersonalChat(mockSock, {
      key: {
        remoteJid: '97406284726375@lid',
        id: 'PRIO_LID_MAP_2',
        fromMe: false,
      },
      pushName: 'Klien VIP',
      messageTimestamp: Math.floor(Date.now() / 1000),
      message: { extendedTextMessage: { text: 'Halo via lidMapping' } },
    });
    assert.equal(sent.length, 2);
    assert.equal(lidLookupCalls.includes('97406284726375@lid'), true);
    assert.equal(String(sent[1].content.text).includes('Halo via lidMapping'), true);
    assert.equal(String(sent[1].content.text).includes('628999000111'), true);
    assert.equal(String(sent[1].content.text).includes('97406284726375'), false);

    // Case 5: LID mapping returns null -> skipped safely, even if LID digits somehow matched config
    configManager.update({ priorityNumbers: ['628999000111', '55544433322211'] });
    await monitor.handlePriorityPersonalChat(mockSock, {
      key: {
        remoteJid: '55544433322211@lid',
        id: 'PRIO_LID_UNMAPPED_3',
        fromMe: false,
      },
      message: { conversation: 'Tidak boleh dianggap nomor telepon' },
    });
    assert.equal(sent.length, 2);

    // Case 6: LID mapping throws error -> no crash, safely skipped
    await monitor.handlePriorityPersonalChat(mockSock, {
      key: {
        remoteJid: '88800011122233@lid',
        id: 'PRIO_LID_ERR_4',
        fromMe: false,
      },
      message: { conversation: 'Error lookup harus aman' },
    });
    assert.equal(sent.length, 2);

    // Case 8: Group chat (@g.us) with priority participantAlt must NEVER forward as priority personal chat
    await monitor.handlePriorityPersonalChat(mockSock, {
      key: {
        remoteJid: '120363888999000@g.us',
        participant: '97406284726375@lid',
        participantAlt: '628999000111@s.whatsapp.net',
        id: 'GRP_PRIO_MSG_5',
        fromMe: false,
      },
      pushName: 'Klien VIP',
      message: { conversation: 'Pesan di dalam grup' },
    });
    assert.equal(sent.length, 2);

    // Case 10: Priority Story via StoryAndMediaHandler callback still works with @lid + participantAlt / lidMapping
    const storyHandler = new StoryAndMediaHandler(tmpDir, configManager, contactManager, logger, {
      getStats: () => stats,
      patchStats: (updater) => {
        stats = updater(stats);
      },
      rememberSentId: () => undefined,
      downloadMediaFn: async () => Buffer.from('story-media-bytes'),
      resolveDestination: (sock, ctx) => forwardingRouter.resolveDestination(sock, ctx).jid,
      onPriorityStory: (sock, msg, alreadyForwardedMedia) =>
        monitor.handlePriorityStory(sock, msg, alreadyForwardedMedia),
    });
    configManager.update({
      autoReadStatus: false,
      autoLikeStatus: false,
      downloadMediaStatus: false,
    });
    await storyHandler.handleStatusMessage(mockSock, {
      key: {
        remoteJid: 'status@broadcast',
        participant: '97406284726375@lid',
        id: 'PRIO_STORY_LID_1',
        fromMe: false,
      },
      pushName: 'Klien VIP',
      messageTimestamp: Math.floor(Date.now() / 1000),
      message: {
        imageMessage: {
          mimetype: 'image/jpeg',
          caption: 'Story VIP via LID',
          url: 'https://mmg.whatsapp.net/story-lid',
        },
      },
    });
    assert.equal(sent.length, 3);
    assert.equal(String(sent[2].content.caption).includes('⭐ PRIORITAS -'), true);
    assert.equal(String(sent[2].content.caption).includes('Chat: Story WA'), true);
    assert.equal(String(sent[2].content.caption).includes('Story VIP via LID'), true);
    assert.equal(String(sent[2].content.caption).includes('628999000111'), true);
    assert.equal(stats.priorityForwarded, 3);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Anti-Edit captures Baileys 7.0.2 edit variants, ephemeral wrappers, cache hits/misses, avoids duplicates/false positives, and preserves Anti-Delete', async () => {
  const tmpDir = makeTempDir('cuyara-antiedit-');
  try {
    const configManager = new ConfigManager(tmpDir);
    configManager.update({
      antiEditMessage: true,
      antiDeleteMessage: true,
      forwardTargetMode: 'OWNER',
      sensorNomor: false,
    });
    const contactManager = new ContactManager(tmpDir);
    const logger = new StructuredBotLogger();
    let stats = createTestStats();

    const monitor = new MessageMonitor(configManager, contactManager, logger, {
      patchStats: (updater) => {
        stats = updater(stats);
      },
      rememberSentId: () => undefined,
      downloadMediaFn: async () => Buffer.from('media-bytes'),
    });

    const sent: Array<{ jid: string; content: Record<string, unknown> }> = [];
    const mockSock = {
      user: { id: '628000111222:1@s.whatsapp.net' },
      signalRepository: {
        lidMapping: {
          getPNForLID: async (lid: string) =>
            lid === '444555666777@lid' ? '628555666777:0@s.whatsapp.net' : null,
        },
      },
      sendMessage: async (jid: string, content: Record<string, unknown>) => {
        sent.push({ jid, content });
        return { key: { id: `AE_${sent.length}` } };
      },
      updateMediaMessage: async (m: WAMessage) => m,
    } as unknown as WASocket;

    // 7a. Normal messages (including ephemeral & viewOnce & non-edit protocolMessage) MUST NOT be treated as edits
    const normalMsg: WAMessage = {
      key: { remoteJid: '628333444555@s.whatsapp.net', id: 'NORM_1', fromMe: false },
      pushName: 'Budi',
      message: { conversation: 'Pesan biasa' },
    };
    const normalEphemeralMsg: WAMessage = {
      key: { remoteJid: '628333444555@s.whatsapp.net', id: 'NORM_EPHEM_1', fromMe: false },
      pushName: 'Budi',
      message: {
        ephemeralMessage: {
          message: { extendedTextMessage: { text: 'Pesan ephemeral awal' } },
        },
      },
    };
    const ephemeralSettingProto: WAMessage = {
      key: { remoteJid: '628333444555@s.whatsapp.net', id: 'PROTO_SETTING_1', fromMe: false },
      message: {
        protocolMessage: {
          type: proto.Message.ProtocolMessage.Type.EPHEMERAL_SETTING,
          ephemeralExpiration: 86400,
        },
      },
    };

    assert.equal(await monitor.handlePossibleProtocolOrEdit(mockSock, normalMsg), false);
    assert.equal(await monitor.handlePossibleProtocolOrEdit(mockSock, normalEphemeralMsg), false);
    assert.equal(await monitor.handlePossibleProtocolOrEdit(mockSock, ephemeralSettingProto), true);
    await monitor.handleMessagesUpdate(mockSock, [
      { key: normalEphemeralMsg.key, update: { message: normalEphemeralMsg.message } },
    ]);
    assert.equal(sent.length, 0);
    assert.equal(stats.editedCaptured ?? 0, 0);

    // Cache original messages (normal & ephemeral)
    monitor.cacheMessage(normalMsg);
    monitor.cacheMessage(normalEphemeralMsg);

    // 1 + 4 + 6. protocolMessage.editedMessage + cache hit + dedup across messages.upsert & messages.update
    await monitor.handlePossibleProtocolOrEdit(mockSock, {
      key: { remoteJid: '628333444555@s.whatsapp.net', id: 'EDIT_UP_1', fromMe: false },
      pushName: 'Budi',
      message: {
        protocolMessage: {
          type: proto.Message.ProtocolMessage.Type.MESSAGE_EDIT,
          key: { remoteJid: '628333444555@s.whatsapp.net', id: 'NORM_1' },
          editedMessage: { conversation: 'Pesan sudah diedit v1' },
        },
      },
    });
    // Baileys messages.update emits editedMessage.message for the SAME edit -> must deduplicate!
    await monitor.handleMessagesUpdate(mockSock, [
      {
        key: { remoteJid: '628333444555@s.whatsapp.net', id: 'NORM_1', fromMe: false },
        update: {
          message: {
            editedMessage: {
              message: { conversation: 'Pesan sudah diedit v1' },
            },
          },
        },
      },
    ]);
    assert.equal(sent.length, 1);
    assert.equal(String(sent[0].content.text).includes('Sebelum:\nPesan biasa'), true);
    assert.equal(String(sent[0].content.text).includes('Sesudah:\nPesan sudah diedit v1'), true);
    assert.equal(stats.editedCaptured, 1);

    // 2. Payload editedMessage.message via messages.update (nested protocolMessage variant too) & subsequent edit on same message
    await monitor.handleMessagesUpdate(mockSock, [
      {
        key: { remoteJid: '628333444555@s.whatsapp.net', id: 'NORM_1', fromMe: false },
        update: {
          message: {
            editedMessage: {
              message: {
                protocolMessage: {
                  type: 14,
                  key: { id: 'NORM_1' },
                  editedMessage: { extendedTextMessage: { text: 'Pesan sudah diedit v2' } },
                },
              },
            },
          },
        },
      },
    ]);
    assert.equal(sent.length, 2);
    assert.equal(String(sent[1].content.text).includes('Sebelum:\nPesan sudah diedit v1'), true);
    assert.equal(String(sent[1].content.text).includes('Sesudah:\nPesan sudah diedit v2'), true);

    // 3. Edit wrapped in ephemeralMessage (both messages.upsert & messages.update)
    await monitor.handlePossibleProtocolOrEdit(mockSock, {
      key: { remoteJid: '628333444555@s.whatsapp.net', id: 'EDIT_EPHEM_EVT', fromMe: false },
      pushName: 'Budi',
      message: {
        ephemeralMessage: {
          message: {
            protocolMessage: {
              type: 14,
              key: { remoteJid: '628333444555@s.whatsapp.net', id: 'NORM_EPHEM_1' },
              editedMessage: {
                ephemeralMessage: {
                  message: { extendedTextMessage: { text: 'Pesan ephemeral diubah' } },
                },
              },
            },
          },
        },
      },
    });
    assert.equal(sent.length, 3);
    assert.equal(String(sent[2].content.text).includes('Sebelum:\nPesan ephemeral awal'), true);
    assert.equal(String(sent[2].content.text).includes('Sesudah:\nPesan ephemeral diubah'), true);

    await monitor.handleMessagesUpdate(mockSock, [
      {
        key: { remoteJid: '444555666777@lid', id: 'EPHEM_UPD_UNCACHED', fromMe: false },
        update: {
          message: {
            ephemeralMessage: {
              message: {
                editedMessage: {
                  message: { conversation: 'Edit ephemeral via update' },
                },
              },
            },
          },
        },
      },
    ]);
    // 5. Original message not in cache -> still reports "(Tidak tercatat di cache)" + new text + resolved LID number
    assert.equal(sent.length, 4);
    assert.equal(String(sent[3].content.text).includes('(Tidak tercatat di cache)'), true);
    assert.equal(String(sent[3].content.text).includes('Sesudah:\nEdit ephemeral via update'), true);
    assert.equal(String(sent[3].content.text).includes('628555666777'), true);

    // Verify inspectProtocolOrEdit handles image caption edit inside documentWithCaptionMessage/ephemeral
    const inspectedMediaEdit = inspectProtocolOrEdit(
      {
        ephemeralMessage: {
          message: {
            protocolMessage: {
              type: 14,
              key: { id: 'IMG_EDIT_1' },
              editedMessage: {
                imageMessage: { caption: 'Caption foto baru', mimetype: 'image/jpeg' },
              },
            },
          },
        },
      },
      { remoteJid: '628333444555@s.whatsapp.net', id: 'WRAP_1' }
    );
    assert.equal(inspectedMediaEdit?.kind, 'EDIT');

    // 8. Anti-Delete regression check (ephemeral revoke + messages.update WAMessageStubType.REVOKE)
    await monitor.handlePossibleProtocolOrEdit(mockSock, {
      key: { remoteJid: '628333444555@s.whatsapp.net', id: 'DEL_EPHEM_EVT', fromMe: false },
      pushName: 'Budi',
      message: {
        ephemeralMessage: {
          message: {
            protocolMessage: {
              type: proto.Message.ProtocolMessage.Type.REVOKE,
              key: { remoteJid: '628333444555@s.whatsapp.net', id: 'NORM_EPHEM_1' },
            },
          },
        },
      },
    });
    assert.equal(sent.length, 5);
    assert.equal(String(sent[4].content.text).includes('ANTI-DELETE'), true);
    assert.equal(String(sent[4].content.text).includes('Pesan ephemeral diubah'), true);

    await monitor.handleMessagesUpdate(mockSock, [
      {
        key: { remoteJid: '628333444555@s.whatsapp.net', id: 'NORM_1', fromMe: false },
        update: { messageStubType: WAMessageStubType.REVOKE, message: null },
      },
    ]);
    assert.equal(sent.length, 6);
    assert.equal(String(sent[5].content.text).includes('ANTI-DELETE'), true);
    assert.equal(stats.editedCaptured, 4);
    assert.equal(stats.deletedCaptured, 2);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
