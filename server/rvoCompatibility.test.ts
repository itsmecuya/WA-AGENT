import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import type { WAMessage, WASocket } from '@whiskeysockets/baileys';
import { ConfigManager } from './configManager.ts';
import { ContactManager } from './contactManager.ts';
import { StructuredBotLogger } from './logger.ts';
import { MessageMonitor } from './messageMonitor.ts';
import {
  RVO_COMMAND_ALIASES,
  deriveRvoDiagnosticStatus,
  executeRvoCommand,
  isRvoCommand,
} from './rvoService.ts';
import type { BotActivityStats } from './types.ts';

function makeHarness() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wa-agent-rvo-compat-'));
  const configManager = new ConfigManager(dir);
  configManager.update({ viewOnce: true, language: 'id' });
  const contactManager = new ContactManager(dir);
  const logger = new StructuredBotLogger(200, { botId: 'rvo-bot', botLabel: 'WA AGENT RVO' });
  let stats: BotActivityStats = {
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
  const messageMonitor = new MessageMonitor(configManager, contactManager, logger, {
    storageRootDir: dir,
    botId: 'rvo-bot',
    patchStats: (fn) => {
      stats = fn(stats);
    },
    rememberSentId: () => {},
  });
  const sent: Array<{ jid: string; payload: Record<string, unknown> }> = [];
  const sock = {
    user: { id: '628000000001:1@s.whatsapp.net', lid: '10000000000001:1@lid' },
    sendMessage: async (jid: string, payload: Record<string, unknown>) => {
      sent.push({ jid, payload });
      return { key: { id: `SENT_${sent.length}`, remoteJid: jid, fromMe: true } };
    },
  } as unknown as WASocket;

  return {
    dir,
    configManager,
    logger,
    messageMonitor,
    sock,
    sent,
    patchStats: (fn: (prev: BotActivityStats) => BotActivityStats) => {
      stats = fn(stats);
    },
    getStats: () => stats,
    cleanup: () => {
      fs.rmSync(dir, { recursive: true, force: true });
    },
  };
}

test('RVO aliases stay unified on a single execution path', () => {
  assert.deepEqual([...RVO_COMMAND_ALIASES], ['rvo', 'vv', 'vo', 'viewonce', 'readviewonce', 'rvv']);
  for (const alias of RVO_COMMAND_ALIASES) {
    assert.equal(isRvoCommand(alias), true);
    assert.equal(isRvoCommand(alias.toUpperCase()), true);
  }
  assert.equal(isRvoCommand('ping'), false);
});

test('RVO recovers same-chat LID <-> PN remoteJidAlt cache entry while blocking cross-chat mismatch', async () => {
  const h = makeHarness();
  try {
    const lidChat = '222333444555666@lid';
    const pnChat = '6281234567890@s.whatsapp.net';
    const otherChat = '6289998887776@s.whatsapp.net';
    const voMsgId = 'VO_LID_PN_1';

    // Original View Once message arrived under LID with remoteJidAlt pointing to PN
    h.messageMonitor.cacheMessage({
      key: {
        remoteJid: lidChat,
        remoteJidAlt: pnChat,
        id: voMsgId,
        fromMe: false,
      },
      pushName: 'Rina',
      messageTimestamp: Math.floor(Date.now() / 1000),
      message: {
        viewOnceMessageV2: {
          message: {
            imageMessage: {
              mimetype: 'image/jpeg',
              caption: 'Halo LID ke PN',
              mediaKey: new Uint8Array([10, 20, 30, 40]),
            },
          },
        },
      },
    });

    // Cross-chat lookup MUST still fail with JID_MISMATCH
    const badLookup = h.messageMonitor.inspectCacheLookup(voMsgId, {
      expectedRemoteJid: otherChat,
    });
    assert.equal(badLookup.entry, null);
    assert.equal(badLookup.missReason, 'JID_MISMATCH');

    // Same-chat lookup via PN MUST hit!
    const okLookup = h.messageMonitor.inspectCacheLookup(voMsgId, {
      expectedRemoteJid: pnChat,
    });
    assert.ok(okLookup.entry);
    assert.equal(okLookup.missReason, 'HIT');

    // Execute RVO reply coming from PN chat (quoted payload stripped by client)
    const replyMsg: WAMessage = {
      key: { remoteJid: pnChat, id: 'CMD_RVO_1', fromMe: false },
      message: {
        extendedTextMessage: {
          text: '.rvo',
          contextInfo: {
            stanzaId: voMsgId,
            remoteJid: pnChat,
            quotedMessage: {
              viewOnceMessageV2: {
                message: {
                  imageMessage: { mimetype: 'image/jpeg' }, // stripped by WhatsApp client
                },
              },
            },
          },
        },
      },
    };

    const res = await executeRvoCommand({
      botId: 'rvo-bot',
      sock: h.sock,
      msg: replyMsg,
      configManager: h.configManager,
      messageMonitor: h.messageMonitor,
      logger: h.logger,
      patchStats: h.patchStats,
      rememberSentId: () => {},
      storyHandler: {
        readCapturedMediaBufferById: () => null,
        downloadViewOnceMediaForRvo: async () => ({
          outcome: {
            item: {
              id: voMsgId,
              source: 'VIEW_ONCE',
              kind: 'IMAGE',
              mimeType: 'image/jpeg',
              fileName: 'fake.jpg',
              caption: 'Halo LID ke PN',
              senderJid: pnChat,
              senderName: 'Rina',
              capturedAtMs: Date.now(),
              sizeBytes: 4,
              sizeLabel: '4 B',
              localRelativePath: 'fake.jpg',
            },
            buffer: Buffer.from([0xff, 0xd8, 0xff, 0xd9]),
          },
          transientFailure: false,
          fromCache: false,
        }),
      },
    });

    assert.equal(res.ok, true);
    assert.equal(res.status, 'SENT');
    assert.equal(res.outcomeCode, 'SUCCESS');
    assert.equal(res.diagnosticStatus, 'SUCCESS');
    assert.equal(res.resolvedFrom, 'MESSAGE_CACHE');
    assert.equal(res.hasCaption, true);
    assert.equal(h.sent[0]?.payload.caption, 'Halo LID ke PN');
  } finally {
    h.cleanup();
  }
});

test('RVO reports honest canonical outcomeCode and cacheMissReason without leaking mediaKey secrets', async () => {
  const h = makeHarness();
  try {
    const chatId = '628111111111@s.whatsapp.net';

    // 1. Missing payload & cache miss -> INCOMPLETE_PAYLOAD + honest copy + NOT_IN_CACHE
    const incompleteRes = await executeRvoCommand({
      botId: 'rvo-bot',
      sock: h.sock,
      msg: {
        key: { remoteJid: chatId, id: 'CMD_INC_1', fromMe: false },
        message: {
          extendedTextMessage: {
            text: '.rvo',
            contextInfo: {
              stanzaId: 'NEVER_CACHED_VO',
              quotedMessage: {
                viewOnceMessageV2: {
                  message: {
                    imageMessage: { mimetype: 'image/jpeg' },
                  },
                },
              },
            },
          },
        },
      },
      configManager: h.configManager,
      messageMonitor: h.messageMonitor,
      logger: h.logger,
      patchStats: h.patchStats,
      rememberSentId: () => {},
      storyHandler: {
        readCapturedMediaBufferById: () => null,
        downloadViewOnceMediaForRvo: async () => ({ outcome: null, nonMedia: false, transientFailure: false }),
      },
    });
    assert.equal(incompleteRes.ok, false);
    assert.equal(incompleteRes.status, 'INCOMPLETE_PAYLOAD');
    assert.equal(incompleteRes.outcomeCode, 'INCOMPLETE_PAYLOAD');
    assert.equal(incompleteRes.diagnosticStatus, 'PAYLOAD_INCOMPLETE');
    assert.equal(incompleteRes.cacheMissReason, 'NOT_IN_CACHE');
    assert.ok(incompleteRes.replyText?.toLowerCase().includes('payload'));

    // 2. Disabled feature -> PRIVACY_RESTRICTED
    h.configManager.update({ viewOnce: false });
    const disabledRes = await executeRvoCommand({
      botId: 'rvo-bot',
      sock: h.sock,
      msg: {
        key: { remoteJid: chatId, id: 'CMD_DIS_1', fromMe: false },
        message: { conversation: '.rvo' },
      },
      configManager: h.configManager,
      messageMonitor: h.messageMonitor,
      logger: h.logger,
      patchStats: h.patchStats,
      rememberSentId: () => {},
      storyHandler: {
        readCapturedMediaBufferById: () => null,
        downloadViewOnceMediaForRvo: async () => ({ outcome: null, nonMedia: false, transientFailure: false }),
      },
    });
    assert.equal(disabledRes.status, 'DISABLED');
    assert.equal(disabledRes.outcomeCode, 'PRIVACY_RESTRICTED');
    assert.equal(disabledRes.diagnosticStatus, 'PRIVACY_RESTRICTED');

    // 3. No reply -> INVALID_REPLY_CONTEXT
    h.configManager.update({ viewOnce: true });
    const noReplyRes = await executeRvoCommand({
      botId: 'rvo-bot',
      sock: h.sock,
      msg: {
        key: { remoteJid: chatId, id: 'CMD_NR_1', fromMe: false },
        message: { conversation: '.rvo' },
      },
      configManager: h.configManager,
      messageMonitor: h.messageMonitor,
      logger: h.logger,
      patchStats: h.patchStats,
      rememberSentId: () => {},
      storyHandler: {
        readCapturedMediaBufferById: () => null,
        downloadViewOnceMediaForRvo: async () => ({ outcome: null, nonMedia: false, transientFailure: false }),
      },
    });
    assert.equal(noReplyRes.status, 'NO_REPLY');
    assert.equal(noReplyRes.outcomeCode, 'INVALID_REPLY_CONTEXT');
    assert.equal(noReplyRes.diagnosticStatus, 'MESSAGE_NOT_FOUND');

    // 4. Verify logs never leak raw mediaKey strings
    const logsText = JSON.stringify(h.logger.getAll());
    assert.equal(logsText.includes('mediaKey='), false);
    assert.equal(logsText.includes('cacheReason=NOT_IN_CACHE'), true);
    assert.equal(logsText.includes('quotedHasMedia=false'), true);
  } finally {
    h.cleanup();
  }
});

test('RVO accurately reports RESTART_NO_MEDIA_PAYLOAD for persisted media stubs with and without captions', async () => {
  const h = makeHarness();
  try {
    const chatId = '6281111111111@s.whatsapp.net';
    const now = Date.now();

    const makeStubLookup = (params: { id: string; text: string; hasMessageObj: boolean }) => ({
      getCachedMessage: () => null,
      inspectCacheLookup: () => ({
        missReason: 'HIT' as const,
        entry: {
          id: params.id,
          remoteJid: chatId,
          senderJid: chatId,
          senderDigits: '6281111111111',
          senderName: 'Pengirim',
          timestampMs: now - 5_000,
          cachedAtMs: now - 5_000,
          summary: {
            text: params.text,
            contentType: 'imageMessage',
            mediaKind: 'IMAGE' as const,
            hasMedia: true,
            mimeType: 'image/jpeg',
          },
          rawMessage: {
            key: { remoteJid: chatId, id: params.id, fromMe: false },
            message: params.hasMessageObj ? { conversation: params.text } : undefined,
          },
        },
      }),
    });

    // Case A: Media-only stub without caption (rawMessage.message === undefined)
    const resNoCaption = await executeRvoCommand({
      botId: 'rvo-bot',
      sock: h.sock,
      msg: {
        key: { remoteJid: chatId, id: 'CMD_STUB_1', fromMe: false },
        message: {
          extendedTextMessage: {
            text: '.rvo',
            contextInfo: {
              stanzaId: 'RESTART_STUB_NOCAP',
              quotedMessage: {
                viewOnceMessageV2: {
                  message: { imageMessage: { mimetype: 'image/jpeg' } },
                },
              },
            },
          },
        },
      },
      configManager: h.configManager,
      messageMonitor: makeStubLookup({ id: 'RESTART_STUB_NOCAP', text: '', hasMessageObj: false }),
      logger: h.logger,
      patchStats: h.patchStats,
      rememberSentId: () => {},
      storyHandler: {
        readCapturedMediaBufferById: () => null,
        downloadViewOnceMediaForRvo: async () => ({ outcome: null, nonMedia: false, transientFailure: false }),
      },
    });
    assert.equal(resNoCaption.ok, false);
    assert.equal(resNoCaption.status, 'INCOMPLETE_PAYLOAD');
    assert.equal(resNoCaption.diagnosticStatus, 'PAYLOAD_INCOMPLETE');
    assert.equal(resNoCaption.cacheMissReason, 'RESTART_NO_MEDIA_PAYLOAD');
    assert.equal(resNoCaption.resolvedFrom, 'QUOTED_PAYLOAD');

    // Case B: Media stub WITH caption (rawMessage.message fell back to { conversation: caption })
    const resWithCaption = await executeRvoCommand({
      botId: 'rvo-bot',
      sock: h.sock,
      msg: {
        key: { remoteJid: chatId, id: 'CMD_STUB_2', fromMe: false },
        message: {
          extendedTextMessage: {
            text: '.rvo',
            contextInfo: {
              stanzaId: 'RESTART_STUB_CAP',
              quotedMessage: {
                viewOnceMessageV2: {
                  message: { imageMessage: { mimetype: 'image/jpeg', caption: 'rahasia' } },
                },
              },
            },
          },
        },
      },
      configManager: h.configManager,
      messageMonitor: makeStubLookup({ id: 'RESTART_STUB_CAP', text: 'rahasia', hasMessageObj: true }),
      logger: h.logger,
      patchStats: h.patchStats,
      rememberSentId: () => {},
      storyHandler: {
        readCapturedMediaBufferById: () => null,
        downloadViewOnceMediaForRvo: async () => ({ outcome: null, nonMedia: false, transientFailure: false }),
      },
    });
    assert.equal(resWithCaption.ok, false);
    assert.equal(resWithCaption.status, 'INCOMPLETE_PAYLOAD');
    assert.equal(resWithCaption.diagnosticStatus, 'PAYLOAD_INCOMPLETE');
    assert.equal(resWithCaption.cacheMissReason, 'RESTART_NO_MEDIA_PAYLOAD');
    assert.equal(resWithCaption.resolvedFrom, 'QUOTED_PAYLOAD');

    const logsText = JSON.stringify(h.logger.getAll());
    assert.equal(logsText.includes('cacheReason=RESTART_NO_MEDIA_PAYLOAD'), true);
    assert.equal(logsText.includes('mediaKey='), false);

    assert.equal(
      deriveRvoDiagnosticStatus({
        ok: false,
        status: 'NOT_FOUND',
        cacheMissReason: 'RESTART_NO_MEDIA_PAYLOAD',
      }),
      'RESTART_NO_MEDIA_PAYLOAD'
    );
    assert.equal(
      deriveRvoDiagnosticStatus({
        ok: false,
        status: 'NOT_FOUND',
        cacheMissReason: 'NOT_IN_CACHE',
      }),
      'CACHE_MISS'
    );
  } finally {
    h.cleanup();
  }
});
