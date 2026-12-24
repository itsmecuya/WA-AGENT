import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  WAProto,
  WAMessageStatus,
  jidNormalizedUser,
  type WAMessage,
  type WASocket,
} from '@whiskeysockets/baileys';
import { ConfigManager, DEFAULT_SERVER_CONFIG } from './configManager.ts';
import { StructuredBotLogger } from './logger.ts';
import {
  MAX_POLL_OPTIONS,
  NativePollMenuController,
  buildNativePollPayloadFromCard,
  computePollOptionSha256Hex,
  validateNativePollCreationMessage,
} from './nativePollMenu.ts';
import { WhatsAppBotRuntime } from './whatsappRuntime.ts';
import { DEFAULT_AUTOREADSTORY_CONFIG } from '../src/core/botBridge.ts';

function makeTempDir(prefix: string): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function seedRegisteredCreds(workspaceDir: string, phone = '628111000999', lid = '999000111222@lid'): void {
  const authDir = path.join(workspaceDir, 'auth_info_baileys');
  fs.mkdirSync(authDir, { recursive: true });
  fs.writeFileSync(
    path.join(authDir, 'creds.json'),
    JSON.stringify({
      registered: true,
      me: { id: `${phone}:1@s.whatsapp.net`, lid, name: 'PollTestBot' },
    }),
    'utf8'
  );
}

/**
 * Encrypts a PollVoteMessage using the exact WhatsApp / Baileys HMAC + AES-256-GCM algorithm
 * so `decryptPollVote()` in Baileys 7.0.2 is exercised end-to-end.
 */
function encryptTestPollVote(params: {
  pollMsgId: string;
  pollCreatorJid: string;
  voterJid: string;
  pollEncKey: Buffer;
  selectedOptionNames: string[];
}): { encPayload: Uint8Array; encIv: Uint8Array } {
  const selectedOptions = params.selectedOptionNames.map((name) =>
    crypto.createHash('sha256').update(Buffer.from(name, 'utf8')).digest()
  );
  const voteProto = WAProto.Message.PollVoteMessage.encode({
    selectedOptions,
  }).finish();

  const sign = Buffer.concat([
    Buffer.from(params.pollMsgId),
    Buffer.from(params.pollCreatorJid),
    Buffer.from(params.voterJid),
    Buffer.from('Poll Vote'),
    new Uint8Array([1]),
  ]);
  const key0 = crypto.createHmac('sha256', new Uint8Array(32)).update(params.pollEncKey).digest();
  const encKey = crypto.createHmac('sha256', key0).update(sign).digest();
  const encIv = crypto.randomBytes(12);
  const aad = Buffer.from(`${params.pollMsgId}\u0000${params.voterJid}`);

  const cipher = crypto.createCipheriv('aes-256-gcm', encKey, encIv);
  cipher.setAAD(aad);
  const ciphertext = Buffer.concat([cipher.update(voteProto), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return {
    encPayload: Buffer.concat([ciphertext, authTag]),
    encIv,
  };
}

function createPollHarnessSocket(options?: {
  botPhone?: string;
  botLid?: string;
  failPollSend?: boolean;
  nackPollSend405?: boolean;
}) {
  const ev = new EventEmitter();
  const botPhone = options?.botPhone ?? '628111000999';
  const botLid = options?.botLid ?? '999000111222@lid';
  const sentMessages: Array<{
    id: string;
    jid: string;
    payload: Record<string, unknown>;
    messageSecret?: Buffer;
  }> = [];
  let seq = 0;

  const sock = {
    ev,
    user: { id: `${botPhone}:1@s.whatsapp.net`, lid: botLid, name: 'CUYARA-Poll-Bot' },
    ws: { isOpen: true, readyState: 1, close: () => undefined },
    sendPresenceUpdate: async () => undefined,
    readMessages: async () => undefined,
    signalRepository: {
      lidMapping: {
        getPNForLID: async () => undefined,
        getLIDForPN: async () => undefined,
      },
    },
    sendMessage: async (jid: string, payload: Record<string, unknown>) => {
      if (options?.failPollSend && payload.poll) {
        throw new Error('Simulated WhatsApp poll send failure');
      }
      seq += 1;
      const id = `POLL_MSG_${seq}`;
      const pollObj = payload.poll as { messageSecret?: Buffer } | undefined;
      const messageSecret = pollObj?.messageSecret;
      sentMessages.push({ id, jid, payload, messageSecret });

      if (options?.nackPollSend405 && payload.poll) {
        setTimeout(() => {
          ev.emit('messages.update', [
            {
              key: { remoteJid: jid, fromMe: true, id },
              update: { status: WAMessageStatus.ERROR, messageStubParameters: ['405'] },
            },
          ]);
        }, 10);
      }

      return {
        key: { remoteJid: jid, fromMe: true, id },
        message: messageSecret ? { messageContextInfo: { messageSecret } } : payload,
      };
    },
    end: () => undefined,
  } as unknown as WASocket;

  return { ev, sock, sentMessages };
}

async function startConnectedRuntime(
  dir: string,
  harness: ReturnType<typeof createPollHarnessSocket>,
  configPatch?: Record<string, unknown>
): Promise<WhatsAppBotRuntime> {
  seedRegisteredCreds(dir);
  const rt = new WhatsAppBotRuntime(dir, {
    botId: 'default',
    botLabel: 'PollTestBot',
    createSocket: () => harness.sock,
    networkConnectivityProbe: async () => true,
    socketHealthProbe: async () => true,
    interactiveAckTimeoutMs: 60,
  });
  if (configPatch) {
    rt.updateConfig(configPatch as never);
  }
  await rt.startBot();
  harness.ev.emit('connection.update', { connection: 'open' });
  await new Promise((r) => setTimeout(r, 40));
  harness.sentMessages.length = 0;
  return rt;
}

async function waitFor(predicate: () => boolean, timeoutMs = 2000): Promise<boolean> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() <= deadline) {
    if (predicate()) return true;
    await new Promise((r) => setTimeout(r, 15));
  }
  return predicate();
}

test('Poll-1: Default config keeps numbered text as default (nativePollMenuEnabled=false) and validates pollCreationMessageV3 <= 12 options', async () => {
  assert.equal(DEFAULT_SERVER_CONFIG.nativePollMenuEnabled, false);
  assert.equal(DEFAULT_AUTOREADSTORY_CONFIG.nativePollMenuEnabled, false);
  const dir = makeTempDir('cuyara-poll-t1-');
  try {
    const cm = new ConfigManager(dir);
    assert.equal(cm.get().nativePollMenuEnabled, false);
    assert.equal(cm.get().nativeInteractiveEnabled, false);

    // Build payload with 15 rows -> capped at MAX_POLL_OPTIONS (12) and unique option names
    const built = buildNativePollPayloadFromCard({
      title: 'CUYARA MENU',
      subtitle: 'Test',
      bodyText: 'Body',
      sections: [
        {
          title: 'Sec',
          rows: Array.from({ length: 15 }, (_, idx) => ({
            id: `#cmd_${idx}`,
            title: `Opsi ${idx}`,
          })),
        },
      ],
    });
    assert.equal(built.options.length, MAX_POLL_OPTIONS);
    assert.equal(built.selectableCount, 1);

    const secret = crypto.randomBytes(32);
    const check = await validateNativePollCreationMessage(built, secret);
    assert.equal(check.valid, true);
    assert.equal(check.pollType, 'pollCreationMessageV3');
    assert.ok(check.encodedBytes > 0);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('Poll-2: #menu poll and #fitur poll send native polls, decrypt authorized vote, execute handler, and prevent duplicate/replay/multi-select', async () => {
  const dir = makeTempDir('cuyara-poll-t2-');
  const harness = createPollHarnessSocket();
  const rt = await startConnectedRuntime(dir, harness, {
    accessMode: 'PUBLIC',
    nativePollMenuEnabled: true,
  });

  try {
    const userJid = '628222333444@s.whatsapp.net';

    // 1) #menu sends Native Poll (pollCreationMessageV3 via { poll })
    harness.ev.emit('messages.upsert', {
      type: 'notify',
      messages: [
        {
          key: { remoteJid: userJid, fromMe: false, id: 'IN_MENU_POLL_1' },
          message: { conversation: '#menu' },
        } as WAMessage,
      ],
    });
    assert.equal(await waitFor(() => harness.sentMessages.length >= 1), true);
    const menuSent = harness.sentMessages[0];
    const pollPayload = menuSent.payload.poll as {
      name: string;
      values: string[];
      selectableCount: number;
      messageSecret: Buffer;
    };
    assert.ok(pollPayload);
    assert.equal(pollPayload.selectableCount, 1);
    assert.ok(pollPayload.values.length >= 2 && pollPayload.values.length <= 12);

    // 2) Valid encrypted vote on "Media, Stiker & Dokumen" executes #menu media
    const creatorJid = jidNormalizedUser(harness.sock.user!.id);
    const encVote = encryptTestPollVote({
      pollMsgId: menuSent.id,
      pollCreatorJid: creatorJid,
      voterJid: userJid,
      pollEncKey: pollPayload.messageSecret,
      selectedOptionNames: ['Media, Stiker & Dokumen'],
    });

    harness.ev.emit('messages.upsert', {
      type: 'notify',
      messages: [
        {
          key: { remoteJid: userJid, fromMe: false, id: 'VOTE_EVT_1' },
          message: {
            pollUpdateMessage: {
              pollCreationMessageKey: { remoteJid: userJid, fromMe: true, id: menuSent.id },
              vote: encVote,
              senderTimestampMs: 1797600001000,
            },
          },
        } as WAMessage,
      ],
    });
    assert.equal(await waitFor(() => harness.sentMessages.length >= 2), true);
    assert.match(
      String(harness.sentMessages[1].payload.text ?? harness.sentMessages[1].payload.caption ?? ''),
      /MEDIA, STIKER/i
    );

    // 3) Duplicate event ID & replayed older timestamp are ignored
    harness.ev.emit('messages.upsert', {
      type: 'notify',
      messages: [
        {
          key: { remoteJid: userJid, fromMe: false, id: 'VOTE_EVT_1' },
          message: {
            pollUpdateMessage: {
              pollCreationMessageKey: { remoteJid: userJid, fromMe: true, id: menuSent.id },
              vote: encVote,
              senderTimestampMs: 1797600002000,
            },
          },
        } as WAMessage,
      ],
    });
    harness.ev.emit('messages.upsert', {
      type: 'notify',
      messages: [
        {
          key: { remoteJid: userJid, fromMe: false, id: 'VOTE_EVT_REPLAY_TS' },
          message: {
            pollUpdateMessage: {
              pollCreationMessageKey: { remoteJid: userJid, fromMe: true, id: menuSent.id },
              vote: encVote,
              senderTimestampMs: 1797600000500, // older than 1797600001000
            },
          },
        } as WAMessage,
      ],
    });
    await new Promise((r) => setTimeout(r, 60));
    assert.equal(harness.sentMessages.length, 2, 'Duplicate and replayed votes must not re-run handler');

    // 4) Multi-option vote rejected on single-select poll
    const multiVote = encryptTestPollVote({
      pollMsgId: menuSent.id,
      pollCreatorJid: creatorJid,
      voterJid: userJid,
      pollEncKey: pollPayload.messageSecret,
      selectedOptionNames: ['Media, Stiker & Dokumen', 'Downloader & Capture'],
    });
    harness.ev.emit('messages.upsert', {
      type: 'notify',
      messages: [
        {
          key: { remoteJid: userJid, fromMe: false, id: 'VOTE_EVT_MULTI' },
          message: {
            pollUpdateMessage: {
              pollCreationMessageKey: { remoteJid: userJid, fromMe: true, id: menuSent.id },
              vote: multiVote,
              senderTimestampMs: 1797600003000,
            },
          },
        } as WAMessage,
      ],
    });
    await new Promise((r) => setTimeout(r, 60));
    assert.equal(harness.sentMessages.length, 2);

    // 5) #fitur also sends Native Poll and handles vote
    harness.ev.emit('messages.upsert', {
      type: 'notify',
      messages: [
        {
          key: { remoteJid: userJid, fromMe: false, id: 'IN_FITUR_POLL_1' },
          message: { conversation: '#fitur' },
        } as WAMessage,
      ],
    });
    assert.equal(await waitFor(() => harness.sentMessages.length >= 3), true);
    assert.ok(harness.sentMessages[2].payload.poll);
  } finally {
    await rt.stopBot();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('Poll-3: Security validation rejects unauthorized SELF-mode voter, cross-chat vote, unknown poll ID, expired poll, and enforces multi-bot isolation + PN/LID mapping', async () => {
  const dirA = makeTempDir('cuyara-poll-secA-');
  const dirB = makeTempDir('cuyara-poll-secB-');
  const harnessA = createPollHarnessSocket({ botPhone: '628111000999', botLid: '999000111222@lid' });
  const loggerA = new StructuredBotLogger(100);
  const loggerB = new StructuredBotLogger(100);

  try {
    const ctrlA = new NativePollMenuController({
      storageRootDir: dirA,
      botId: 'bot-A',
      logger: loggerA,
      rememberSentId: () => undefined,
      sessionTtlMs: 60_000,
    });
    const ctrlB = new NativePollMenuController({
      storageRootDir: dirB,
      botId: 'bot-B',
      logger: loggerB,
      rememberSentId: () => undefined,
      sessionTtlMs: 60_000,
    });

    const lidChat = '777888999000@lid';
    const pnChat = '628555666777@s.whatsapp.net';
    const otherChat = '628999000111@s.whatsapp.net';
    const card = {
      title: 'MENU SEC',
      bodyText: 'Body',
      sections: [
        {
          title: 'Sec',
          rows: [
            { id: '#ping', title: 'Ping' },
            { id: '#status', title: 'Status' },
          ],
        },
      ],
    };

    // Send poll in @lid chat with PN remoteJidAlt
    const sendRes = await ctrlA.sendPollMenu(harnessA.sock, {
      remoteJid: lidChat,
      card,
      candidateAltJids: [pnChat],
    });
    assert.equal(sendRes.ok, true);
    const pollId = sendRes.pollId!;
    const secret = harnessA.sentMessages[0].messageSecret!;
    const botLid = jidNormalizedUser(harnessA.sock.user!.lid!);

    // 1) Multi-bot isolation: bot-B rejects bot-A's pollId
    const encForBotB = encryptTestPollVote({
      pollMsgId: pollId,
      pollCreatorJid: botLid,
      voterJid: pnChat,
      pollEncKey: secret,
      selectedOptionNames: ['Ping'],
    });
    const botBVote = await ctrlB.handleIncomingPollUpdate(
      harnessA.sock,
      {
        key: { remoteJid: lidChat, remoteJidAlt: pnChat, fromMe: false, id: 'V_BOTB' },
        message: {
          pollUpdateMessage: {
            pollCreationMessageKey: { remoteJid: lidChat, fromMe: true, id: pollId },
            vote: encForBotB,
            senderTimestampMs: 1797600010000,
          },
        },
      } as WAMessage,
      { isConnected: true, accessMode: 'PUBLIC', isOwnerSender: false }
    );
    assert.equal(botBVote.handled, true);
    if (botBVote.handled) {
      assert.equal(botBVote.accepted, false);
      assert.equal(botBVote.reason, 'unknown_or_foreign_poll_id');
    }

    // 2) Unknown/foreign poll ID rejected by bot-A
    const foreignVote = await ctrlA.handleIncomingPollUpdate(
      harnessA.sock,
      {
        key: { remoteJid: lidChat, fromMe: false, id: 'V_FOREIGN' },
        message: {
          pollUpdateMessage: {
            pollCreationMessageKey: { remoteJid: lidChat, fromMe: true, id: 'FOREIGN_POLL_999' },
            vote: encForBotB,
            senderTimestampMs: 1797600010001,
          },
        },
      } as WAMessage,
      { isConnected: true, accessMode: 'PUBLIC', isOwnerSender: false }
    );
    assert.equal(foreignVote.handled && !foreignVote.accepted ? foreignVote.reason : '', 'unknown_or_foreign_poll_id');

    // 3) Cross-chat vote rejected
    const crossVote = await ctrlA.handleIncomingPollUpdate(
      harnessA.sock,
      {
        key: { remoteJid: otherChat, fromMe: false, id: 'V_CROSS' },
        message: {
          pollUpdateMessage: {
            pollCreationMessageKey: { remoteJid: otherChat, fromMe: true, id: pollId },
            vote: encForBotB,
            senderTimestampMs: 1797600010002,
          },
        },
      } as WAMessage,
      { isConnected: true, accessMode: 'PUBLIC', isOwnerSender: false }
    );
    assert.equal(crossVote.handled && !crossVote.accepted ? crossVote.reason : '', 'cross_chat_poll_vote');

    // 4) Unauthorized group voter rejected in SELF mode
    const groupSend = await ctrlA.sendPollMenu(harnessA.sock, {
      remoteJid: '120363000111222@g.us',
      card,
    });
    assert.equal(groupSend.ok, true);
    const groupVote = await ctrlA.handleIncomingPollUpdate(
      harnessA.sock,
      {
        key: {
          remoteJid: '120363000111222@g.us',
          participant: otherChat,
          fromMe: false,
          id: 'V_UNAUTH_SELF',
        },
        message: {
          pollUpdateMessage: {
            pollCreationMessageKey: { remoteJid: '120363000111222@g.us', fromMe: true, id: groupSend.pollId! },
            vote: encForBotB,
            senderTimestampMs: 1797600010003,
          },
        },
      } as WAMessage,
      { isConnected: true, accessMode: 'SELF', isOwnerSender: false }
    );
    assert.equal(groupVote.handled && !groupVote.accepted ? groupVote.reason : '', 'unauthorized_voter_self_mode');

    // 5) PN/LID mapping: vote arriving from PN JID with remoteJidAlt=@lid decrypts against botLid creator
    const pnLidVote = await ctrlA.handleIncomingPollUpdate(
      harnessA.sock,
      {
        key: { remoteJid: pnChat, remoteJidAlt: lidChat, fromMe: false, id: 'V_PN_LID_OK' },
        message: {
          pollUpdateMessage: {
            pollCreationMessageKey: { remoteJid: lidChat, fromMe: true, id: pollId },
            vote: encForBotB,
            senderTimestampMs: 1797600010004,
          },
        },
      } as WAMessage,
      { isConnected: true, accessMode: 'SELF', isOwnerSender: false }
    );
    assert.equal(pnLidVote.handled && pnLidVote.accepted ? pnLidVote.commandId : '', '#ping');

    // 6) Expired poll rejected
    const expSend = await ctrlA.sendPollMenu(harnessA.sock, {
      remoteJid: pnChat,
      card,
      ttlMs: 10,
    });
    assert.equal(expSend.ok, true);
    await new Promise((r) => setTimeout(r, 25));
    const expVote = await ctrlA.handleIncomingPollUpdate(
      harnessA.sock,
      {
        key: { remoteJid: pnChat, fromMe: false, id: 'V_EXP' },
        message: {
          pollUpdateMessage: {
            pollCreationMessageKey: { remoteJid: pnChat, fromMe: true, id: expSend.pollId! },
            vote: encForBotB,
            senderTimestampMs: 1797600010005,
          },
        },
      } as WAMessage,
      { isConnected: true, accessMode: 'PUBLIC', isOwnerSender: false }
    );
    assert.equal(expVote.handled && !expVote.accepted ? expVote.reason : '', 'poll_session_expired');
  } finally {
    fs.rmSync(dirA, { recursive: true, force: true });
    fs.rmSync(dirB, { recursive: true, force: true });
  }
});

test('Poll-4: Poll send failure falls back cleanly ONCE to numbered text, maps numbered reply (1 -> command), and preserves default #menu/#fitur numbered mode', async () => {
  const dir = makeTempDir('cuyara-poll-fb-');
  const harness = createPollHarnessSocket({ failPollSend: true });
  const rt = await startConnectedRuntime(dir, harness, {
    accessMode: 'PUBLIC',
    nativePollMenuEnabled: true,
  });

  try {
    const userJid = '628777888999@s.whatsapp.net';

    // 1) #menu with poll failure -> single numbered text fallback + honest WARN log
    harness.ev.emit('messages.upsert', {
      type: 'notify',
      messages: [
        {
          key: { remoteJid: userJid, fromMe: false, id: 'IN_POLL_FB_MENU' },
          message: { conversation: '#menu' },
        } as WAMessage,
      ],
    });
    assert.equal(await waitFor(() => harness.sentMessages.length >= 1), true);
    await new Promise((r) => setTimeout(r, 40));
    assert.equal(harness.sentMessages.length, 1, 'Poll failure fallback must send exactly ONE message');
    assert.equal(harness.sentMessages[0].payload.poll, undefined);
    assert.match(String(harness.sentMessages[0].payload.text ?? ''), /CUYARA CORE/i);

    const warnLogs = rt.getLogs().map((l) => `${l.severity}:${l.message}`).join('\n');
    assert.match(warnLogs, /Pengiriman polling gagal/i);
    assert.match(warnLogs, /WARN:Balasan fallback #menu/);

    // 2) Replying "1" maps to first menu row (#menu account or #menu media)
    harness.ev.emit('messages.upsert', {
      type: 'notify',
      messages: [
        {
          key: { remoteJid: userJid, fromMe: false, id: 'IN_POLL_FB_NUM1' },
          message: { conversation: '1' },
        } as WAMessage,
      ],
    });
    assert.equal(await waitFor(() => harness.sentMessages.length >= 2), true);
    assert.match(
      String(harness.sentMessages[1].payload.text ?? harness.sentMessages[1].payload.caption ?? ''),
      /MEDIA, STIKER/i
    );

    // 3) Default mode (nativePollMenuEnabled=false) sends numbered text directly for #menu and #fitur without attempting poll
    rt.updateConfig({ nativePollMenuEnabled: false });
    harness.sentMessages.length = 0;
    for (const [idx, cmd] of ['#menu', '#fitur'].entries()) {
      const before = harness.sentMessages.length;
      harness.ev.emit('messages.upsert', {
        type: 'notify',
        messages: [
          {
            key: { remoteJid: userJid, fromMe: false, id: `IN_DEF_${idx}` },
            message: { conversation: cmd },
          } as WAMessage,
        ],
      });
      assert.equal(await waitFor(() => harness.sentMessages.length >= before + 1), true);
    }
    assert.equal(harness.sentMessages.length, 2);
    assert.equal(harness.sentMessages.some((m) => Boolean(m.payload.poll)), false);
  } finally {
    await rt.stopBot();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
