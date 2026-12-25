import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import type { WAMessage, WASocket, proto } from '@whiskeysockets/baileys';
import {
  CommandHandler,
  detectCommandAliasCollisions,
  isKnownWhatsAppCommand,
  parseCommandText,
  resolveCanonicalCommand,
} from './commandHandler.ts';
import { ConfigManager } from './configManager.ts';
import { ContactManager } from './contactManager.ts';
import { StructuredBotLogger } from './logger.ts';
import { MessageMonitor } from './messageMonitor.ts';
import {
  buildRvoMediaPayload,
  executeRvoCommand,
  extractQuotedReplyRef,
  isRvoCommand,
  RVO_COMMAND_ALIASES,
  unwrapViewOnceMessage,
} from './rvoService.ts';
import { hasViewOnceContainerOrFlag, StoryAndMediaHandler } from './storyHandler.ts';
import type { BotActivityStats } from './types.ts';

function createInitialStats(): BotActivityStats {
  return {
    storiesRead: 0,
    storiesLiked: 0,
    mediaDownloaded: 0,
    viewOnceCaptured: 0,
    callsRejected: 0,
    groupKicks: 0,
    storiesPosted: 0,
    deletedCaptured: 0,
    editedCaptured: 0,
    priorityForwarded: 0,
    messagesIn: 0,
    messagesOut: 0,
  };
}

interface HarnessOptions {
  viewOnce?: boolean;
  language?: 'id' | 'en';
  downloadImpl?: (msg: WAMessage, sock: WASocket) => Promise<Buffer>;
  sendImpl?: (jid: string, content: Record<string, unknown>, opts?: unknown) => Promise<{ key: { id: string } }>;
  reuploadImpl?: (msg: WAMessage) => Promise<WAMessage>;
}

function createHarness(opts: HarnessOptions = {}) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wa-agent-rvo-test-'));
  const downloadsDir = path.join(tmpDir, 'downloads');
  fs.mkdirSync(downloadsDir, { recursive: true });

  const configManager = new ConfigManager(tmpDir, {
    viewOnce: opts.viewOnce ?? true,
    language: opts.language ?? 'id',
    downloadFolder: 'status_media',
  });
  const logger = new StructuredBotLogger(200, { botId: 'test-rvo-bot', botLabel: 'WA AGENT Test' });
  const contactManager = new ContactManager(tmpDir);
  let stats = createInitialStats();
  const sentMessages: Array<{ jid: string; content: Record<string, unknown>; opts?: unknown }> = [];
  const rememberedIds: string[] = [];
  let downloadCalls = 0;
  let reuploadCalls = 0;
  let sendCounter = 0;

  const patchStats = (updater: (prev: BotActivityStats) => BotActivityStats) => {
    stats = updater(stats);
  };
  const rememberSentId = (id: string | undefined | null) => {
    if (id) rememberedIds.push(id);
  };

  const storyHandler = new StoryAndMediaHandler(tmpDir, configManager, contactManager, logger, {
    botId: 'test-rvo-bot',
    getStats: () => stats,
    patchStats,
    rememberSentId,
    downloadMediaFn: async (m, s) => {
      downloadCalls += 1;
      if (opts.downloadImpl) {
        return opts.downloadImpl(m, s);
      }
      return Buffer.from('fake-media-bytes');
    },
  });

  const messageMonitor = new MessageMonitor(configManager, contactManager, logger, {
    storageRootDir: tmpDir,
    botId: 'test-rvo-bot',
    patchStats,
    rememberSentId,
  });

  const sock = {
    user: { id: '628111111111:1@s.whatsapp.net', lid: '1111111111@lid' },
    sendMessage: async (jid: string, content: Record<string, unknown>, sendOpts?: unknown) => {
      sendCounter += 1;
      if (opts.sendImpl) {
        const res = await opts.sendImpl(jid, content, sendOpts);
        sentMessages.push({ jid, content, opts: sendOpts });
        return res;
      }
      sentMessages.push({ jid, content, opts: sendOpts });
      return { key: { id: `BOT_SENT_${sendCounter}` } };
    },
    updateMediaMessage: async (m: WAMessage) => {
      reuploadCalls += 1;
      if (opts.reuploadImpl) {
        return opts.reuploadImpl(m);
      }
      return m;
    },
  } as unknown as WASocket;

  const cleanup = () => {
    storyHandler.dispose?.();
    messageMonitor.flushPersistedCache?.();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  };

  return {
    tmpDir,
    configManager,
    logger,
    contactManager,
    storyHandler,
    messageMonitor,
    sock,
    sentMessages,
    rememberedIds,
    inFlightKeys: new Set<string>(),
    getStats: () => stats,
    getDownloadCalls: () => downloadCalls,
    getReuploadCalls: () => reuploadCalls,
    patchStats,
    rememberSentId,
    cleanup,
  };
}

function makeReplyCommandMsg(params: {
  cmdId?: string;
  remoteJid?: string;
  text?: string;
  stanzaId?: string;
  quotedRemoteJid?: string;
  participant?: string;
  quotedMessage?: proto.IMessage;
  wrapEphemeral?: boolean;
}): WAMessage {
  const inner: proto.IMessage = {
    extendedTextMessage: {
      text: params.text ?? '.rvo',
      contextInfo: {
        stanzaId: params.stanzaId ?? 'SRC_MSG_1',
        remoteJid: params.quotedRemoteJid,
        participant: params.participant ?? '628222222222@s.whatsapp.net',
        quotedMessage: params.quotedMessage,
      },
    },
  };
  return {
    key: {
      id: params.cmdId ?? 'CMD_MSG_1',
      remoteJid: params.remoteJid ?? '628222222222@s.whatsapp.net',
      fromMe: true,
    },
    pushName: 'Owner',
    message: params.wrapEphemeral ? { ephemeralMessage: { message: inner } } : inner,
  };
}

test('RVO command aliases: all 6 aliases resolve to one canonical command with zero collisions', () => {
  const expected = ['rvo', 'vv', 'vo', 'viewonce', 'readviewonce', 'rvv'];
  assert.deepEqual([...RVO_COMMAND_ALIASES], expected);
  assert.deepEqual(detectCommandAliasCollisions(), []);

  for (const alias of expected) {
    assert.equal(isRvoCommand(alias), true);
    assert.equal(isRvoCommand(alias.toUpperCase()), true);
    assert.equal(isKnownWhatsAppCommand(alias), true);
    assert.equal(resolveCanonicalCommand(alias), 'rvo');

    const parsedLower = parseCommandText(`.${alias}`, {
      prefixes: ['.', '#', '!', '/'],
      triggerMode: 'PREFIX_REQUIRED',
      caseInsensitive: true,
    });
    assert.equal(parsedLower?.name, alias);

    const parsedUpper = parseCommandText(`.${alias.toUpperCase()}`, {
      prefixes: ['.', '#', '!', '/'],
      triggerMode: 'PREFIX_REQUIRED',
      caseInsensitive: true,
    });
    assert.equal(parsedUpper?.name, alias);

    // Mid-sentence plain text MUST NOT trigger command
    const plain = parseCommandText(`tolong cek fitur ${alias} ini ya`, {
      prefixes: ['.', '#', '!', '/'],
      triggerMode: 'PREFIX_OPTIONAL',
      caseInsensitive: true,
    });
    assert.equal(plain, null);
  }
});

test('RVO commandHandler fallback prints usage guide with all aliases', async () => {
  const h = createHarness();
  try {
    const ch = new CommandHandler({
      configManager: h.configManager,
      contactManager: h.contactManager,
      logger: h.logger,
      getUptimeMs: () => 1000,
      isConnected: () => true,
      postStory: async () => {
        throw new Error('not used');
      },
    });
    const res = await ch.execute('.vv', 'WHATSAPP', true);
    assert.equal(res.ok, true);
    assert.match(res.output, /Balas pesan View Once/i);
    for (const alias of ['vv', 'vo', 'viewonce', 'readviewonce', 'rvv']) {
      assert.match(res.output, new RegExp(alias, 'i'));
    }
  } finally {
    h.cleanup();
  }
});

test('RVO unwraps all required WhatsApp wrapper variants and preserves verbatim caption', () => {
  const exactCaption = 'Halo dunia!\nBaris kedua dengan spasi   dan simbol @#$%';
  const mediaKey = new Uint8Array([1, 2, 3, 4]);

  const cases: Array<{ name: string; message: proto.IMessage; expectCaption?: string; expectKind: 'IMAGE' | 'VIDEO' | 'AUDIO' }> = [
    {
      name: 'viewOnceMessage image with caption',
      message: {
        viewOnceMessage: {
          message: { imageMessage: { mimetype: 'image/jpeg', caption: exactCaption, mediaKey } },
        },
      },
      expectCaption: exactCaption,
      expectKind: 'IMAGE',
    },
    {
      name: 'viewOnceMessageV2 video with caption',
      message: {
        viewOnceMessageV2: {
          message: { videoMessage: { mimetype: 'video/mp4', caption: exactCaption, mediaKey } },
        },
      },
      expectCaption: exactCaption,
      expectKind: 'VIDEO',
    },
    {
      name: 'viewOnceMessageV2Extension audio ptt',
      message: {
        viewOnceMessageV2Extension: {
          message: { audioMessage: { mimetype: 'audio/ogg; codecs=opus', ptt: true, mediaKey } },
        },
      },
      expectCaption: undefined,
      expectKind: 'AUDIO',
    },
    {
      name: 'ephemeralMessage -> viewOnceMessageV2 -> imageMessage',
      message: {
        ephemeralMessage: {
          message: {
            viewOnceMessageV2: {
              message: { imageMessage: { mimetype: 'image/png', caption: exactCaption, mediaKey } },
            },
          },
        },
      },
      expectCaption: exactCaption,
      expectKind: 'IMAGE',
    },
    {
      name: 'editedMessage -> viewOnceMessage -> videoMessage',
      message: {
        editedMessage: {
          message: {
            viewOnceMessage: {
              message: { videoMessage: { mimetype: 'video/mp4', caption: exactCaption, mediaKey } },
            },
          },
        },
      },
      expectCaption: exactCaption,
      expectKind: 'VIDEO',
    },
    {
      name: 'documentWithCaptionMessage -> viewOnce image',
      message: {
        documentWithCaptionMessage: {
          message: {
            imageMessage: { mimetype: 'image/jpeg', caption: exactCaption, viewOnce: true, mediaKey },
          },
        },
      },
      expectCaption: exactCaption,
      expectKind: 'IMAGE',
    },
  ];

  for (const tc of cases) {
    const info = unwrapViewOnceMessage(tc.message);
    assert.equal(info.isViewOnce, true, tc.name);
    assert.equal(info.viewOnceClassification, 'VIEW_ONCE_DETECTED', tc.name);
    assert.equal(info.kind, tc.expectKind, tc.name);
    assert.equal(info.caption, tc.expectCaption, tc.name);
    assert.equal(info.hasMediaPayload, true, tc.name);
    assert.equal(info.mediaPayloadAvailability, 'MEDIA_PAYLOAD_AVAILABLE', tc.name);
    assert.equal(hasViewOnceContainerOrFlag(tc.message), true, tc.name);
  }

  // Normal non-View Once message must NOT be flagged
  assert.equal(
    hasViewOnceContainerOrFlag({ imageMessage: { mimetype: 'image/jpeg', caption: 'normal' } }),
    false
  );
  assert.equal(
    hasViewOnceContainerOrFlag({ conversation: 'Halo story teks' }),
    false
  );
  assert.equal(
    unwrapViewOnceMessage({ imageMessage: { mimetype: 'image/jpeg', url: 'https://example.test/media' } })
      .viewOnceClassification,
    'VIEW_ONCE_NOT_DETECTED'
  );
  for (const genericMedia of [
    { imageMessage: { mimetype: 'image/jpeg', url: 'https://example.test/i' } },
    { videoMessage: { mimetype: 'video/mp4', url: 'https://example.test/v' } },
    { audioMessage: { mimetype: 'audio/ogg', url: 'https://example.test/a' } },
  ]) {
    assert.equal(unwrapViewOnceMessage(genericMedia).viewOnceClassification, 'VIEW_ONCE_NOT_DETECTED');
  }
  assert.equal(
    unwrapViewOnceMessage({ ephemeralMessage: { message: { viewOnceMessageV2: { message: { imageMessage: {} } } } } })
      .viewOnceClassification,
    'VIEW_ONCE_DETECTED'
  );
  assert.equal(
    unwrapViewOnceMessage({ viewOnceMessageV2: { malformed: true } } as any)
      .viewOnceClassification,
    'VIEW_ONCE_CLASSIFICATION_UNKNOWN'
  );
  assert.equal(
    unwrapViewOnceMessage({ imageMessage: { mimetype: 'image/jpeg' } }).mediaPayloadAvailability,
    'MEDIA_PAYLOAD_UNAVAILABLE'
  );
  assert.equal(unwrapViewOnceMessage(null).viewOnceClassification, 'VIEW_ONCE_CLASSIFICATION_UNKNOWN');
  let deep = { imageMessage: {} } as any;
  for (let i = 0; i < 14; i += 1) deep = { ephemeralMessage: { message: deep } };
  assert.equal(unwrapViewOnceMessage(deep).viewOnceClassification, 'VIEW_ONCE_CLASSIFICATION_UNKNOWN');

  // Outgoing payload omits caption when absent (no "undefined" or "null") and never sets viewOnce
  const noCapPayload = buildRvoMediaPayload({
    kind: 'IMAGE',
    buffer: Buffer.from('abc'),
    mimeType: 'image/jpeg',
    caption: '',
  }) as Record<string, unknown>;
  assert.equal('caption' in noCapPayload, false);
  assert.equal('viewOnce' in noCapPayload, false);
});

test('RVO without reply, disabled config, and reply to non-View Once message', async () => {
  const h = createHarness();
  try {
    // 1. No reply
    const noReplyRes = await executeRvoCommand({
      botId: 'test-rvo-bot',
      sock: h.sock,
      msg: {
        key: { id: 'CMD_NO_REPLY', remoteJid: '628222@s.whatsapp.net', fromMe: true },
        message: { conversation: '.rvo' },
      },
      prefix: '.',
      configManager: h.configManager,
      storyHandler: h.storyHandler,
      messageMonitor: h.messageMonitor,
      logger: h.logger,
      patchStats: h.patchStats,
      rememberSentId: h.rememberSentId,
      inFlightKeys: h.inFlightKeys,
    });
    assert.equal(noReplyRes.ok, false);
    assert.equal(noReplyRes.status, 'NO_REPLY');
    assert.match(String(h.sentMessages.at(-1)?.content.text), /Balas pesan View Once/i);

    // 2. Non-View Once reply
    const nonVoRes = await executeRvoCommand({
      botId: 'test-rvo-bot',
      sock: h.sock,
      msg: makeReplyCommandMsg({
        cmdId: 'CMD_NON_VO',
        remoteJid: '628222@s.whatsapp.net',
        stanzaId: 'NORMAL_IMG_1',
        quotedMessage: { imageMessage: { mimetype: 'image/jpeg', mediaKey: new Uint8Array([1]) } },
      }),
      prefix: '.',
      configManager: h.configManager,
      storyHandler: h.storyHandler,
      messageMonitor: h.messageMonitor,
      logger: h.logger,
      patchStats: h.patchStats,
      rememberSentId: h.rememberSentId,
      inFlightKeys: h.inFlightKeys,
    });
    assert.equal(nonVoRes.ok, false);
    assert.equal(nonVoRes.status, 'NOT_VIEW_ONCE');
    assert.match(String(h.sentMessages.at(-1)?.content.text), /bukan media View Once/i);

    // 3. Disabled config
    h.configManager.update({ viewOnce: false });
    const disabledRes = await executeRvoCommand({
      botId: 'test-rvo-bot',
      sock: h.sock,
      msg: makeReplyCommandMsg({
        cmdId: 'CMD_DISABLED',
        remoteJid: '628222@s.whatsapp.net',
        stanzaId: 'VO_IMG_1',
        quotedMessage: { viewOnceMessageV2: { message: { imageMessage: { mimetype: 'image/jpeg', mediaKey: new Uint8Array([1]) } } } },
      }),
      prefix: '.',
      configManager: h.configManager,
      storyHandler: h.storyHandler,
      messageMonitor: h.messageMonitor,
      logger: h.logger,
      patchStats: h.patchStats,
      rememberSentId: h.rememberSentId,
      inFlightKeys: h.inFlightKeys,
    });
    assert.equal(disabledRes.ok, false);
    assert.equal(disabledRes.status, 'DISABLED');
    assert.equal(h.getDownloadCalls(), 0);
  } finally {
    h.cleanup();
  }
});

test('RVO resolves View Once image/video/audio from cache and preserves caption verbatim', async () => {
  const imgBuf = Buffer.from('jpeg-image-bytes');
  const vidBuf = Buffer.from('mp4-video-bytes');
  const audBuf = Buffer.from('ogg-audio-bytes');

  const h = createHarness({
    downloadImpl: async (m) => {
      if (m.key.id === 'VO_IMG') return imgBuf;
      if (m.key.id === 'VO_VID') return vidBuf;
      return audBuf;
    },
  });

  try {
    const chatJid = '628333333333@s.whatsapp.net';
    const imgCaption = 'Foto rahasia!\nLine 2';
    const vidCaption = 'Video demo WA AGENT';

    h.messageMonitor.cacheMessage({
      key: { id: 'VO_IMG', remoteJid: chatJid, fromMe: false },
      pushName: 'Budi',
      message: {
        viewOnceMessageV2: {
          message: {
            imageMessage: {
              mimetype: 'image/jpeg',
              caption: imgCaption,
              mediaKey: new Uint8Array([9, 8, 7]),
            },
          },
        },
      },
    });
    h.messageMonitor.cacheMessage({
      key: { id: 'VO_VID', remoteJid: chatJid, fromMe: false },
      pushName: 'Siti',
      message: {
        ephemeralMessage: {
          message: {
            viewOnceMessage: {
              message: {
                videoMessage: {
                  mimetype: 'video/mp4',
                  caption: vidCaption,
                  gifPlayback: true,
                  mediaKey: new Uint8Array([6, 5, 4]),
                },
              },
            },
          },
        },
      },
    });
    h.messageMonitor.cacheMessage({
      key: { id: 'VO_AUD', remoteJid: chatJid, fromMe: false },
      pushName: 'Andi',
      message: {
        viewOnceMessageV2Extension: {
          message: {
            audioMessage: {
              mimetype: 'audio/ogg; codecs=opus',
              ptt: true,
              mediaKey: new Uint8Array([3, 2, 1]),
            },
          },
        },
      },
    });

    // Image with caption (via .rvo)
    const r1 = await executeRvoCommand({
      botId: 'test-rvo-bot',
      sock: h.sock,
      msg: makeReplyCommandMsg({ cmdId: 'C1', remoteJid: chatJid, stanzaId: 'VO_IMG', text: '.rvo' }),
      configManager: h.configManager,
      storyHandler: h.storyHandler,
      messageMonitor: h.messageMonitor,
      logger: h.logger,
      patchStats: h.patchStats,
      rememberSentId: h.rememberSentId,
      inFlightKeys: h.inFlightKeys,
    });
    assert.equal(r1.ok, true);
    assert.equal(r1.resolvedFrom, 'MESSAGE_CACHE');
    assert.equal(r1.mediaKind, 'IMAGE');
    assert.equal(r1.hasCaption, true);
    assert.equal(h.sentMessages[0].jid, chatJid);
    assert.equal(h.sentMessages[0].content.caption, imgCaption);
    assert.deepEqual(h.sentMessages[0].content.image, imgBuf);

    // Second request for SAME message reuses persistent media index (no re-download, no double stat count)
    const downloadsBefore = h.getDownloadCalls();
    const capturedBefore = h.getStats().viewOnceCaptured;
    const r1Cached = await executeRvoCommand({
      botId: 'test-rvo-bot',
      sock: h.sock,
      msg: makeReplyCommandMsg({ cmdId: 'C1B', remoteJid: chatJid, stanzaId: 'VO_IMG', text: '.vv' }),
      configManager: h.configManager,
      storyHandler: h.storyHandler,
      messageMonitor: h.messageMonitor,
      logger: h.logger,
      patchStats: h.patchStats,
      rememberSentId: h.rememberSentId,
      inFlightKeys: h.inFlightKeys,
    });
    assert.equal(r1Cached.ok, true);
    assert.equal(r1Cached.fromCache, true);
    assert.equal(r1Cached.resolvedFrom, 'MEDIA_INDEX');
    assert.equal(h.getDownloadCalls(), downloadsBefore);
    assert.equal(h.getStats().viewOnceCaptured, capturedBefore);
    assert.equal(h.sentMessages[1].content.caption, imgCaption);

    // Video with caption + gifPlayback (ephemeral reply too!)
    const r2 = await executeRvoCommand({
      botId: 'test-rvo-bot',
      sock: h.sock,
      msg: makeReplyCommandMsg({
        cmdId: 'C2',
        remoteJid: chatJid,
        stanzaId: 'VO_VID',
        text: '.viewonce',
        wrapEphemeral: true,
      }),
      configManager: h.configManager,
      storyHandler: h.storyHandler,
      messageMonitor: h.messageMonitor,
      logger: h.logger,
      patchStats: h.patchStats,
      rememberSentId: h.rememberSentId,
      inFlightKeys: h.inFlightKeys,
    });
    assert.equal(r2.ok, true);
    assert.equal(r2.mediaKind, 'VIDEO');
    assert.equal(h.sentMessages[2].content.caption, vidCaption);
    assert.equal(h.sentMessages[2].content.gifPlayback, true);
    assert.deepEqual(h.sentMessages[2].content.video, vidBuf);

    // Audio PTT without caption
    const r3 = await executeRvoCommand({
      botId: 'test-rvo-bot',
      sock: h.sock,
      msg: makeReplyCommandMsg({ cmdId: 'C3', remoteJid: chatJid, stanzaId: 'VO_AUD', text: '.rvv' }),
      configManager: h.configManager,
      storyHandler: h.storyHandler,
      messageMonitor: h.messageMonitor,
      logger: h.logger,
      patchStats: h.patchStats,
      rememberSentId: h.rememberSentId,
      inFlightKeys: h.inFlightKeys,
    });
    assert.equal(r3.ok, true);
    assert.equal(r3.mediaKind, 'AUDIO');
    assert.equal(r3.hasCaption, false);
    assert.equal(h.sentMessages[3].content.ptt, true);
    assert.equal('caption' in h.sentMessages[3].content, false);
    assert.deepEqual(h.sentMessages[3].content.audio, audBuf);
  } finally {
    h.cleanup();
  }
});

test('RVO enforces chat ID isolation, TTL expiry, incomplete payload guard, and quoted fallback', async () => {
  const h = createHarness({
    downloadImpl: async () => Buffer.from('quoted-fallback-bytes'),
  });
  try {
    const chatA = '628100000001@s.whatsapp.net';
    const chatB = '628100000002@s.whatsapp.net';

    h.messageMonitor.cacheMessage({
      key: { id: 'CROSS_CHAT_MSG', remoteJid: chatA, fromMe: false },
      pushName: 'Alice',
      message: {
        viewOnceMessageV2: {
          message: { imageMessage: { mimetype: 'image/jpeg', mediaKey: new Uint8Array([1, 2]) } },
        },
      },
    });

    // Cross-chat lookup MUST fail
    const mismatchRes = await executeRvoCommand({
      botId: 'test-rvo-bot',
      sock: h.sock,
      msg: makeReplyCommandMsg({ cmdId: 'CM1', remoteJid: chatB, stanzaId: 'CROSS_CHAT_MSG' }),
      configManager: h.configManager,
      storyHandler: h.storyHandler,
      messageMonitor: h.messageMonitor,
      logger: h.logger,
      patchStats: h.patchStats,
      rememberSentId: h.rememberSentId,
      inFlightKeys: h.inFlightKeys,
    });
    assert.equal(mismatchRes.ok, false);
    assert.equal(mismatchRes.status, 'NOT_FOUND');

    // Quoted remoteJid mismatch MUST fail
    const quotedMismatch = await executeRvoCommand({
      botId: 'test-rvo-bot',
      sock: h.sock,
      msg: makeReplyCommandMsg({
        cmdId: 'CM2',
        remoteJid: chatB,
        quotedRemoteJid: chatA,
        stanzaId: 'CROSS_CHAT_MSG',
      }),
      configManager: h.configManager,
      storyHandler: h.storyHandler,
      messageMonitor: h.messageMonitor,
      logger: h.logger,
      patchStats: h.patchStats,
      rememberSentId: h.rememberSentId,
      inFlightKeys: h.inFlightKeys,
    });
    assert.equal(quotedMismatch.ok, false);
    assert.equal(quotedMismatch.status, 'NOT_FOUND');

    // TTL expiration evicts cached entry
    await new Promise((r) => setTimeout(r, 25));
    const expiredLookup = h.messageMonitor.getCachedMessage('CROSS_CHAT_MSG', {
      expectedRemoteJid: chatA,
      maxAgeMs: 10,
    });
    assert.equal(expiredLookup, null);
    assert.equal(h.messageMonitor.getCachedMessage('CROSS_CHAT_MSG'), null);

    // Incomplete payload (missing mediaKey / directPath / url)
    const incompleteRes = await executeRvoCommand({
      botId: 'test-rvo-bot',
      sock: h.sock,
      msg: makeReplyCommandMsg({
        cmdId: 'CM3',
        remoteJid: chatA,
        stanzaId: 'INCOMPLETE_1',
        quotedMessage: {
          viewOnceMessageV2: {
            message: { imageMessage: { mimetype: 'image/jpeg' } },
          },
        },
      }),
      configManager: h.configManager,
      storyHandler: h.storyHandler,
      messageMonitor: h.messageMonitor,
      logger: h.logger,
      patchStats: h.patchStats,
      rememberSentId: h.rememberSentId,
      inFlightKeys: h.inFlightKeys,
    });
    assert.equal(incompleteRes.ok, false);
    assert.equal(incompleteRes.status, 'INCOMPLETE_PAYLOAD');
    assert.equal(h.getDownloadCalls(), 0);

    // Quoted payload fallback works without cache
    const quotedOk = await executeRvoCommand({
      botId: 'test-rvo-bot',
      sock: h.sock,
      msg: makeReplyCommandMsg({
        cmdId: 'CM4',
        remoteJid: chatA,
        stanzaId: 'QUOTED_ONLY_1',
        quotedMessage: {
          viewOnceMessage: {
            message: {
              imageMessage: {
                mimetype: 'image/jpeg',
                caption: 'Dari payload reply',
                directPath: '/mms/image/fake',
              },
            },
          },
        },
      }),
      configManager: h.configManager,
      storyHandler: h.storyHandler,
      messageMonitor: h.messageMonitor,
      logger: h.logger,
      patchStats: h.patchStats,
      rememberSentId: h.rememberSentId,
      inFlightKeys: h.inFlightKeys,
    });
    assert.equal(quotedOk.ok, true);
    assert.equal(quotedOk.resolvedFrom, 'QUOTED_PAYLOAD');
    assert.equal(h.sentMessages.at(-1)?.content.caption, 'Dari payload reply');
  } finally {
    h.cleanup();
  }
});

test('RVO retries transiently, prevents duplicate in-flight sends, handles send errors, and does not leak secrets', async () => {
  let attempt = 0;
  const h = createHarness({
    downloadImpl: async (m) => {
      if (m.key.id === 'RETRY_OK') {
        attempt += 1;
        if (attempt < 2) {
          const err = new Error('ETIMEDOUT transient network error');
          (err as Error & { code?: string }).code = 'ETIMEDOUT';
          throw err;
        }
        return Buffer.from('recovered-after-retry');
      }
      if (m.key.id === 'PERM_FAIL') {
        throw new Error('403 Forbidden mediaKey=SUPER_SECRET_MEDIA_KEY_999');
      }
      return Buffer.from('ok-bytes');
    },
  });

  try {
    const chatJid = '628444444444@s.whatsapp.net';
    const quotedImg = (id: string) =>
      makeReplyCommandMsg({
        cmdId: `CMD_${id}`,
        remoteJid: chatJid,
        stanzaId: id,
        quotedMessage: {
          viewOnceMessageV2: {
            message: {
              imageMessage: {
                mimetype: 'image/jpeg',
                caption: 'Caption bertahan',
                mediaKey: new Uint8Array([1, 2, 3]),
              },
            },
          },
        },
      });

    // Transient retry recovers
    const retryRes = await executeRvoCommand({
      botId: 'test-rvo-bot',
      sock: h.sock,
      msg: quotedImg('RETRY_OK'),
      configManager: h.configManager,
      storyHandler: h.storyHandler,
      messageMonitor: h.messageMonitor,
      logger: h.logger,
      patchStats: h.patchStats,
      rememberSentId: h.rememberSentId,
      inFlightKeys: h.inFlightKeys,
    });
    assert.equal(retryRes.ok, true);
    assert.equal(attempt, 2);

    // Permanent failure fails cleanly without throwing
    const failRes = await executeRvoCommand({
      botId: 'test-rvo-bot',
      sock: h.sock,
      msg: quotedImg('PERM_FAIL'),
      configManager: h.configManager,
      storyHandler: h.storyHandler,
      messageMonitor: h.messageMonitor,
      logger: h.logger,
      patchStats: h.patchStats,
      rememberSentId: h.rememberSentId,
      inFlightKeys: h.inFlightKeys,
    });
    assert.equal(failRes.ok, false);
    assert.equal(failRes.status, 'DOWNLOAD_FAILED');
    const serializedLogs = JSON.stringify(h.logger.getAll());
    assert.equal(serializedLogs.includes('SUPER_SECRET_MEDIA_KEY_999'), false);

    // Duplicate in-flight guard blocks simultaneous identical command IDs
    const dupMsg = quotedImg('CONCURRENT_1');
    const [d1, d2] = await Promise.all([
      executeRvoCommand({
        botId: 'test-rvo-bot',
        sock: h.sock,
        msg: dupMsg,
        configManager: h.configManager,
        storyHandler: h.storyHandler,
        messageMonitor: h.messageMonitor,
        logger: h.logger,
        patchStats: h.patchStats,
        rememberSentId: h.rememberSentId,
        inFlightKeys: h.inFlightKeys,
      }),
      executeRvoCommand({
        botId: 'test-rvo-bot',
        sock: h.sock,
        msg: dupMsg,
        configManager: h.configManager,
        storyHandler: h.storyHandler,
        messageMonitor: h.messageMonitor,
        logger: h.logger,
        patchStats: h.patchStats,
        rememberSentId: h.rememberSentId,
        inFlightKeys: h.inFlightKeys,
      }),
    ]);
    const statuses = [d1.status, d2.status].sort();
    assert.deepEqual(statuses, ['DUPLICATE_IN_FLIGHT', 'SENT']);

    // Multiple distinct messages run concurrently without cross-contamination
    const [m1, m2] = await Promise.all([
      executeRvoCommand({
        botId: 'test-rvo-bot',
        sock: h.sock,
        msg: quotedImg('BATCH_A'),
        configManager: h.configManager,
        storyHandler: h.storyHandler,
        messageMonitor: h.messageMonitor,
        logger: h.logger,
        patchStats: h.patchStats,
        rememberSentId: h.rememberSentId,
        inFlightKeys: h.inFlightKeys,
      }),
      executeRvoCommand({
        botId: 'test-rvo-bot',
        sock: h.sock,
        msg: quotedImg('BATCH_B'),
        configManager: h.configManager,
        storyHandler: h.storyHandler,
        messageMonitor: h.messageMonitor,
        logger: h.logger,
        patchStats: h.patchStats,
        rememberSentId: h.rememberSentId,
        inFlightKeys: h.inFlightKeys,
      }),
    ]);
    assert.equal(m1.ok, true);
    assert.equal(m2.ok, true);

    // Send failure does not crash
    const hSendFail = createHarness({
      sendImpl: async (_jid, content) => {
        if (content.image) throw new Error('Simulated send failure');
        return { key: { id: 'FALLBACK_TEXT' } };
      },
    });
    try {
      const sf = await executeRvoCommand({
        botId: 'test-rvo-bot',
        sock: hSendFail.sock,
        msg: quotedImg('SEND_FAIL_1'),
        configManager: hSendFail.configManager,
        storyHandler: hSendFail.storyHandler,
        messageMonitor: hSendFail.messageMonitor,
        logger: hSendFail.logger,
        patchStats: hSendFail.patchStats,
        rememberSentId: hSendFail.rememberSentId,
        inFlightKeys: hSendFail.inFlightKeys,
      });
      assert.equal(sf.ok, false);
      assert.equal(sf.status, 'SEND_FAILED');
    } finally {
      hSendFail.cleanup();
    }

    // extractQuotedReplyRef returns null on plain non-reply messages
    assert.equal(extractQuotedReplyRef({ key: { id: 'X' }, message: { conversation: '.rvo' } }), null);

    // Verify ephemeral-wrapped View Once is still captured by StoryAndMediaHandler.handlePossibleViewOnce
    const handled = await h.storyHandler.handlePossibleViewOnce(h.sock, {
      key: { id: 'EPHEM_VO_AUTO', remoteJid: chatJid, fromMe: false },
      pushName: 'Rina',
      message: {
        ephemeralMessage: {
          message: {
            viewOnceMessageV2: {
              message: {
                imageMessage: {
                  mimetype: 'image/jpeg',
                  caption: 'Auto capture ephem VO',
                  mediaKey: new Uint8Array([4, 5, 6]),
                },
              },
            },
          },
        },
      },
    });
    assert.equal(handled, true);
    const stored = h.storyHandler.getCapturedMediaById('EPHEM_VO_AUTO');
    assert.ok(stored);
    assert.equal(stored?.caption, 'Auto capture ephem VO');
  } finally {
    h.cleanup();
  }
});
