import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  WAProto,
  WAMessageStatus,
  normalizeMessageContent,
  type BinaryNode,
  type WAMessage,
  type WASocket,
} from '@whiskeysockets/baileys';
import { InteractiveValidationError } from './buttonHelper.ts';
import { CommandHandler } from './commandHandler.ts';
import { ConfigManager, DEFAULT_SERVER_CONFIG } from './configManager.ts';
import { ContactManager } from './contactManager.ts';
import { StructuredBotLogger } from './logger.ts';
import {
  ALLOWED_QUICK_REPLY_TEST_BUTTON_IDS,
  NATIVE_QUICK_REPLY_TEST_BODY,
  NativeQuickReplyTestController,
  QUICK_REPLY_TEST_BUTTON_PING_ID,
  QUICK_REPLY_TEST_BUTTON_STATUS_ID,
  buildDefaultQuickReplyTestInput,
  extractStrictQuickReplyResponse,
  validateQuickReplyTestPayload,
} from './nativeQuickReplyTest.ts';
import { WhatsAppBotRuntime } from './whatsappRuntime.ts';
import { DEFAULT_AUTOREADSTORY_CONFIG } from '../src/core/botBridge.ts';

function makeTempDir(prefix: string): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function seedRegisteredCreds(workspaceDir: string, phone = '628111000888'): void {
  const authDir = path.join(workspaceDir, 'auth_info_baileys');
  fs.mkdirSync(authDir, { recursive: true });
  fs.writeFileSync(
    path.join(authDir, 'creds.json'),
    JSON.stringify({
      registered: true,
      me: { id: `${phone}:1@s.whatsapp.net`, name: 'QuickReplyTestBot' },
    }),
    'utf8'
  );
}

interface CapturedRelay {
  jid: string;
  message: WAProto.IMessage;
  messageId?: string;
  additionalNodes?: BinaryNode[];
}

interface CapturedSend {
  jid: string;
  payload: Record<string, unknown>;
}

function createQuickReplyHarnessSocket(options?: {
  botPhone?: string;
  failRelayWith?: Error | null;
  hangRelayMs?: number;
  ackMode?: 'NONE' | 'SERVER_ACK_ONLY' | 'DELIVERY_ACK' | 'NACK_479' | 'NACK_405' | 'RECEIPT' | 'FOREIGN_ACK_ONLY';
  ackDelayMs?: number;
}) {
  const ev = new EventEmitter();
  const botPhone = options?.botPhone ?? '628111000888';
  const relayedMessages: CapturedRelay[] = [];
  const sentMessages: CapturedSend[] = [];
  let seq = 0;

  const ackMode = options?.ackMode ?? 'NONE';
  const ackDelayMs = options?.ackDelayMs ?? 10;

  const sock = {
    ev,
    user: { id: `${botPhone}:1@s.whatsapp.net`, name: 'CUYARA-QR-Test' },
    ws: { isOpen: true, readyState: 1, close: () => undefined },
    sendPresenceUpdate: async () => undefined,
    readMessages: async () => undefined,
    signalRepository: {
      lidMapping: {
        getPNForLID: async () => undefined,
        getLIDForPN: async () => undefined,
      },
    },
    relayMessage: async (
      jid: string,
      message: WAProto.IMessage,
      opts: { messageId?: string; additionalNodes?: BinaryNode[] }
    ) => {
      if (options?.hangRelayMs && options.hangRelayMs > 0) {
        await new Promise((r) => setTimeout(r, options.hangRelayMs));
      }
      if (options?.failRelayWith) {
        throw options.failRelayWith;
      }
      seq += 1;
      const msgId = opts?.messageId || `QR_RELAY_${seq}`;
      relayedMessages.push({
        jid,
        message,
        messageId: msgId,
        additionalNodes: opts?.additionalNodes,
      });

      if (ackMode !== 'NONE') {
        setTimeout(() => {
          if (ackMode === 'FOREIGN_ACK_ONLY') {
            ev.emit('messages.update', [
              {
                key: { remoteJid: jid, fromMe: true, id: `FOREIGN_${msgId}` },
                update: { status: WAMessageStatus.DELIVERY_ACK },
              },
            ]);
          } else if (ackMode === 'SERVER_ACK_ONLY') {
            ev.emit('messages.update', [
              {
                key: { remoteJid: jid, fromMe: true, id: msgId },
                update: { status: WAMessageStatus.SERVER_ACK },
              },
            ]);
          } else if (ackMode === 'DELIVERY_ACK') {
            ev.emit('messages.update', [
              {
                key: { remoteJid: jid, fromMe: true, id: msgId },
                update: { status: WAMessageStatus.DELIVERY_ACK },
              },
            ]);
          } else if (ackMode === 'NACK_479') {
            ev.emit('messages.update', [
              {
                key: { remoteJid: jid, fromMe: true, id: msgId },
                update: { status: WAMessageStatus.ERROR, messageStubParameters: ['479'] },
              },
            ]);
          } else if (ackMode === 'NACK_405') {
            ev.emit('messages.update', [
              {
                key: { remoteJid: jid, fromMe: true, id: msgId },
                update: { status: WAMessageStatus.ERROR, messageStubParameters: ['405'] },
              },
            ]);
          } else if (ackMode === 'RECEIPT') {
            ev.emit('message-receipt.update', [
              {
                key: { remoteJid: jid, fromMe: true, id: msgId },
                receipt: { userJid: jid, receiptTimestamp: Math.floor(Date.now() / 1000) },
              },
            ]);
          }
        }, ackDelayMs);
      }

      return msgId;
    },
    sendMessage: async (jid: string, payload: Record<string, unknown>) => {
      seq += 1;
      const id = `QR_SENT_${seq}`;
      sentMessages.push({ jid, payload });
      return { key: { remoteJid: jid, fromMe: true, id }, message: payload };
    },
    end: () => undefined,
  };

  return {
    sock: sock as unknown as WASocket,
    ev,
    relayedMessages,
    sentMessages,
  };
}

async function startConnectedRuntime(
  workspaceDir: string,
  harness: ReturnType<typeof createQuickReplyHarnessSocket>,
  options?: {
    configPatch?: Record<string, unknown>;
    quickReplyAckTimeoutMs?: number;
  }
) {
  seedRegisteredCreds(workspaceDir);
  const rt = new WhatsAppBotRuntime(workspaceDir, {
    createSocket: () => harness.sock,
    networkConnectivityProbe: async () => true,
    quickReplyAckTimeoutMs: options?.quickReplyAckTimeoutMs ?? 60,
    interactiveAckTimeoutMs: 60,
  });
  if (options?.configPatch) {
    rt.updateConfig(options.configPatch as never);
  }
  await rt.startBot();
  harness.ev.emit('connection.update', { connection: 'open' });
  await new Promise((r) => setTimeout(r, 35));
  harness.relayedMessages.length = 0;
  harness.sentMessages.length = 0;
  return rt;
}

// 1. Default config #testbutton opt-in vs unified nativeInteractiveEnabled
test('Test 1: nativeQuickReplyTestEnabled and nativeInteractiveEnabled default to false', () => {
  assert.equal(DEFAULT_SERVER_CONFIG.nativeQuickReplyTestEnabled, false);
  assert.equal(DEFAULT_SERVER_CONFIG.nativeInteractiveEnabled, false);
  assert.equal(DEFAULT_AUTOREADSTORY_CONFIG.nativeQuickReplyTestEnabled, false);
  assert.equal(DEFAULT_AUTOREADSTORY_CONFIG.nativeInteractiveEnabled, false);

  const dir = makeTempDir('cuyara-qr-t1-');
  const cm = new ConfigManager(dir);
  assert.equal(cm.get().nativeQuickReplyTestEnabled, false);
  assert.equal(cm.get().nativeInteractiveEnabled, false);

  const updated = cm.update({ nativeQuickReplyTestEnabled: true });
  assert.equal(updated.nativeQuickReplyTestEnabled, true);
  assert.equal(updated.nativeInteractiveEnabled, false);
});

// 2. #testbutton ditolak jika eksperimen nonaktif (serta jika di grup atau disconnected)
test('Test 2: #testbutton is rejected when experiment is disabled, in group chats, or when disconnected', async () => {
  const dir = makeTempDir('cuyara-qr-t2-');
  const cm = new ConfigManager(dir);
  const contacts = new ContactManager(dir);
  const logger = new StructuredBotLogger(100);
  let connected = true;

  const handler = new CommandHandler({
    configManager: cm,
    contactManager: contacts,
    logger,
    getUptimeMs: () => 5000,
    isConnected: () => connected,
    postStory: async () => ({
      accepted: true,
      isMock: true,
      commandPreview: '',
      message: 'ok',
    }),
  });

  // Disabled by default
  const resDisabled = await handler.execute('#testbutton', 'WHATSAPP', true, {
    remoteJid: '628111000888@s.whatsapp.net',
  });
  assert.equal(resDisabled.ok, false);
  assert.match(resDisabled.output, /nonaktif|disabled/i);

  // Enabled, but disconnected -> rejected
  cm.update({ nativeQuickReplyTestEnabled: true });
  connected = false;
  const resDisconnected = await handler.execute('#testbutton', 'WHATSAPP', true, {
    remoteJid: '628111000888@s.whatsapp.net',
  });
  assert.equal(resDisconnected.ok, false);
  assert.match(resDisconnected.output, /terhubung|connected/i);

  // Connected, but group chat -> rejected
  connected = true;
  const resGroup = await handler.execute('#testbutton', 'WHATSAPP', true, {
    remoteJid: '1203630111222333@g.us',
    targetGroupJid: '1203630111222333@g.us',
  });
  assert.equal(resGroup.ok, false);
  assert.match(resGroup.output, /private chat/i);

  // Runtime check: disabled experiment never calls relayMessage
  const harness = createQuickReplyHarnessSocket({ ackMode: 'NONE' });
  const rtDir = makeTempDir('cuyara-qr-t2-rt-');
  const rt = await startConnectedRuntime(rtDir, harness, {
    configPatch: { nativeQuickReplyTestEnabled: false, accessMode: 'PUBLIC' },
  });
  harness.ev.emit('messages.upsert', {
    type: 'notify',
    messages: [
      {
        key: { remoteJid: '628222333444@s.whatsapp.net', fromMe: false, id: 'IN_T2_1' },
        message: { conversation: '#testbutton' },
      } as WAMessage,
    ],
  });
  await new Promise((r) => setTimeout(r, 40));
  assert.equal(harness.relayedMessages.length, 0);
  await rt.stopBot();
});

// 3. #testbutton berjalan jika eksperimen aktif dan private chat
test('Test 3: #testbutton runs when nativeQuickReplyTestEnabled=true in connected private chat', async () => {
  const dir = makeTempDir('cuyara-qr-t3-');
  const harness = createQuickReplyHarnessSocket({ ackMode: 'DELIVERY_ACK', ackDelayMs: 10 });
  const rt = await startConnectedRuntime(dir, harness, {
    configPatch: { nativeQuickReplyTestEnabled: true, accessMode: 'PUBLIC' },
    quickReplyAckTimeoutMs: 120,
  });

  harness.ev.emit('messages.upsert', {
    type: 'notify',
    messages: [
      {
        key: { remoteJid: '628222333444@s.whatsapp.net', fromMe: false, id: 'IN_T3_1' },
        message: { conversation: '#testbutton' },
      } as WAMessage,
    ],
  });
  const deadline = Date.now() + 500;
  while (Date.now() < deadline && !rt.getLastQuickReplyTestOutcome()) {
    await new Promise((r) => setTimeout(r, 15));
  }

  assert.equal(harness.relayedMessages.length, 1);
  assert.equal(harness.relayedMessages[0].jid, '628222333444@s.whatsapp.net');
  const outcome = rt.getLastQuickReplyTestOutcome();
  assert.ok(outcome);
  assert.equal(outcome.payloadBuilt, true);
  assert.equal(outcome.relayAttempted, true);
  assert.equal(outcome.relayCompleted, true);
  assert.equal(outcome.deliveryAckReceived, true);
  assert.equal(outcome.nativeDeliveryConfirmed, true);
  assert.equal(outcome.realClientRenderVerified, false);
  await rt.stopBot();
});

// 4. Payload dua tombol quick_reply tervalidasi protobuf dan JSON
test('Test 4: Two quick_reply payload passes protobuf encode/decode and buttonParamsJson validation', () => {
  const input = buildDefaultQuickReplyTestInput();
  const res = validateQuickReplyTestPayload('628222333444@s.whatsapp.net', input);
  assert.equal(res.protobufValid, true);
  assert.equal(res.buttonParamsJsonValid, true);
  assert.equal(res.buttonCount, 2);
  assert.deepEqual(res.buttonTypes, ['quick_reply', 'quick_reply']);
  assert.deepEqual(res.buttonIds, [
    QUICK_REPLY_TEST_BUTTON_PING_ID,
    QUICK_REPLY_TEST_BUTTON_STATUS_ID,
  ]);
  assert.equal(res.hasMediaHeader, false);

  const normalized = normalizeMessageContent(res.messageContent);
  assert.equal(normalized?.interactiveMessage?.body?.text, NATIVE_QUICK_REPLY_TEST_BODY);
  assert.equal(normalized?.interactiveMessage?.header?.hasMediaAttachment, false);

  const buttons = normalized?.interactiveMessage?.nativeFlowMessage?.buttons ?? [];
  assert.equal(buttons.length, 2);
  assert.deepEqual(JSON.parse(String(buttons[0].buttonParamsJson)), {
    display_text: 'PING',
    id: 'cuyara_test_ping',
  });
  assert.deepEqual(JSON.parse(String(buttons[1].buttonParamsJson)), {
    display_text: 'STATUS',
    id: 'cuyara_test_status',
  });

  // Verify additionalNodes has biz->interactive(native_flow)->native_flow(name=quick_reply)
  assert.equal(res.additionalNodes[0]?.tag, 'biz');
  const interactiveNode = (res.additionalNodes[0]?.content as BinaryNode[])?.[0];
  assert.equal(interactiveNode?.tag, 'interactive');
  assert.equal(interactiveNode?.attrs?.type, 'native_flow');
  const nativeFlowNode = (interactiveNode?.content as BinaryNode[])?.[0];
  assert.equal(nativeFlowNode?.attrs?.name, 'quick_reply');
});

// 5. Payload malformed ditolak sebelum relay
test('Test 5: Malformed payload is rejected before relayMessage is ever invoked', async () => {
  const dir = makeTempDir('cuyara-qr-t5-');
  const harness = createQuickReplyHarnessSocket();
  const logger = new StructuredBotLogger(50);
  const controller = new NativeQuickReplyTestController({
    storageRootDir: dir,
    botId: 'default',
    logger,
    rememberSentId: () => undefined,
  });

  // Mixed single_select + quick_reply rejected
  assert.throws(
    () =>
      validateQuickReplyTestPayload('628222333444@s.whatsapp.net', {
        bodyText: NATIVE_QUICK_REPLY_TEST_BODY,
        buttons: [
          {
            type: 'single_select',
            title: 'Menu',
            sections: [{ title: 'Sec', rows: [{ id: 'r1', title: 'Row' }] }],
          },
          { type: 'quick_reply', displayText: 'PING', id: 'cuyara_test_ping' },
        ],
      }),
    InteractiveValidationError
  );

  // Media header rejected
  assert.throws(
    () =>
      validateQuickReplyTestPayload('628222333444@s.whatsapp.net', {
        bodyText: NATIVE_QUICK_REPLY_TEST_BODY,
        headerMedia: { imageMessage: { url: 'https://example.com/a.jpg' } as never },
        buttons: buildDefaultQuickReplyTestInput().buttons,
      }),
    InteractiveValidationError
  );

  // Unallowlisted button ID or only 1 button rejected before relayMessage
  await assert.rejects(
    () =>
      controller.sendTestMessage(harness.sock, {
        remoteJid: '628222333444@s.whatsapp.net',
        inboundMsg: {
          key: { remoteJid: '628222333444@s.whatsapp.net', fromMe: false, id: 'IN_MALFORMED' },
        } as WAMessage,
        payloadInput: {
          bodyText: NATIVE_QUICK_REPLY_TEST_BODY,
          buttons: [{ type: 'quick_reply', displayText: 'PING', id: 'cuyara_test_ping' }],
        },
      }),
    InteractiveValidationError
  );
  assert.equal(harness.relayedMessages.length, 0);
});

// 6. Relay resolve tetapi tidak ada ACK tidak dianggap confirmed delivery
test('Test 6: Relay resolving without delivery ACK is never treated as confirmed delivery', async () => {
  const dir = makeTempDir('cuyara-qr-t6-');
  const harness = createQuickReplyHarnessSocket({ ackMode: 'SERVER_ACK_ONLY', ackDelayMs: 5 });
  const logger = new StructuredBotLogger(50);
  const controller = new NativeQuickReplyTestController({
    storageRootDir: dir,
    botId: 'default',
    logger,
    rememberSentId: () => undefined,
    ackTimeoutMs: 60,
  });

  // Wire messages.update to controller
  harness.ev.on('messages.update', (updates: Array<{ key?: { id?: string }; update?: { status?: number } }>) => {
    for (const u of updates) {
      controller.recordAckUpdate(u.key?.id, { status: u.update?.status });
    }
  });

  const outcome = await controller.sendTestMessage(harness.sock, {
    remoteJid: '628222333444@s.whatsapp.net',
    inboundMsg: {
      key: { remoteJid: '628222333444@s.whatsapp.net', fromMe: false, id: 'IN_T6' },
    } as WAMessage,
  });

  assert.equal(outcome.relayCompleted, true);
  assert.equal(outcome.serverAckReceived, true);
  assert.equal(outcome.deliveryAckReceived, false);
  assert.equal(outcome.nativeDeliveryConfirmed, false);
  assert.equal(outcome.deliveryStatus, 'DELIVERY_UNVERIFIED');
  assert.equal(outcome.realClientRenderVerified, false);
  assert.equal(outcome.fallbackCount, 1);

  // Also verify SERVER_ACK does NOT trigger immediate fallback and waits boundedly for DELIVERY_ACK
  const harness2 = createQuickReplyHarnessSocket({ ackMode: 'NONE' });
  const controller2 = new NativeQuickReplyTestController({
    storageRootDir: makeTempDir('cuyara-qr-t6b-'),
    botId: 'default',
    logger,
    rememberSentId: () => undefined,
    ackTimeoutMs: 120,
  });
  harness2.ev.on('messages.update', (updates: Array<{ key?: { id?: string }; update?: { status?: number } }>) => {
    for (const u of updates) {
      controller2.recordAckUpdate(u.key?.id, { status: u.update?.status });
    }
  });
  const sendPromise = controller2.sendTestMessage(harness2.sock, {
    remoteJid: '628222333444@s.whatsapp.net',
    inboundMsg: {
      key: { remoteJid: '628222333444@s.whatsapp.net', fromMe: false, id: 'IN_T6B' },
    } as WAMessage,
  });
  await new Promise((r) => setTimeout(r, 10));
  const msgId2 = harness2.relayedMessages[0]?.messageId!;
  assert.ok(msgId2);
  harness2.ev.emit('messages.update', [
    { key: { remoteJid: '628222333444@s.whatsapp.net', fromMe: true, id: msgId2 }, update: { status: WAMessageStatus.SERVER_ACK } },
  ]);
  await new Promise((r) => setTimeout(r, 20));
  // Still waiting boundedly after SERVER_ACK (no premature fallback)
  assert.equal(harness2.sentMessages.length, 0);
  harness2.ev.emit('messages.update', [
    { key: { remoteJid: '628222333444@s.whatsapp.net', fromMe: true, id: msgId2 }, update: { status: WAMessageStatus.DELIVERY_ACK } },
  ]);
  const outcome2 = await sendPromise;
  assert.equal(outcome2.serverAckReceived, true);
  assert.equal(outcome2.deliveryAckReceived, true);
  assert.equal(outcome2.nativeDeliveryConfirmed, true);
  assert.equal(outcome2.fallbackCount, 0);
  assert.equal(harness2.sentMessages.length, 0);
  assert.deepEqual(outcome2.stages, [
    'PAYLOAD_BUILT',
    'RELAY_ATTEMPTED',
    'RELAY_COMPLETED',
    'SERVER_ACK_RECEIVED',
    'DELIVERY_ACK_RECEIVED',
  ]);
});

// 7. Relay NACK memicu fallback satu kali
test('Test 7: Relay NACK triggers fallback strictly once and marks DELIVERY_UNVERIFIED', async () => {
  const dir = makeTempDir('cuyara-qr-t7-');
  const harness = createQuickReplyHarnessSocket({ ackMode: 'NACK_479', ackDelayMs: 10 });
  const rt = await startConnectedRuntime(dir, harness, {
    configPatch: { nativeQuickReplyTestEnabled: true, accessMode: 'PUBLIC' },
    quickReplyAckTimeoutMs: 250,
  });

  harness.ev.emit('messages.upsert', {
    type: 'notify',
    messages: [
      {
        key: { remoteJid: '628222333444@s.whatsapp.net', fromMe: false, id: 'IN_T7' },
        message: { conversation: '#testbutton' },
      } as WAMessage,
    ],
  });
  await new Promise((r) => setTimeout(r, 80));

  const outcome = rt.getLastQuickReplyTestOutcome();
  assert.ok(outcome);
  assert.equal(outcome.nackReceived, true);
  assert.equal(outcome.nackErrorCode, '479');
  assert.equal(outcome.fallbackCount, 1);
  assert.equal(outcome.deliveryStatus, 'DELIVERY_UNVERIFIED');
  assert.equal(outcome.realClientRenderVerified, false);
  assert.ok(outcome.stages.includes('NACK_RECEIVED'));
  assert.ok(outcome.stages.includes('TEXT_FALLBACK_SENT'));
  assert.ok(outcome.stages.includes('DELIVERY_UNVERIFIED'));
  assert.equal(harness.sentMessages.length, 1);
  assert.match(String(harness.sentMessages[0].payload.text), /DELIVERY_UNVERIFIED/);
  await rt.stopBot();
});

// 8. Relay timeout memicu fallback satu kali
test('Test 8: Relay timeout triggers fallback strictly once and marks DELIVERY_UNVERIFIED', async () => {
  const dir = makeTempDir('cuyara-qr-t8-');
  const harness = createQuickReplyHarnessSocket({ ackMode: 'NONE' });
  const rt = await startConnectedRuntime(dir, harness, {
    configPatch: { nativeQuickReplyTestEnabled: true, accessMode: 'PUBLIC' },
    quickReplyAckTimeoutMs: 45,
  });

  harness.ev.emit('messages.upsert', {
    type: 'notify',
    messages: [
      {
        key: { remoteJid: '628222333444@s.whatsapp.net', fromMe: false, id: 'IN_T8' },
        message: { conversation: '#testbutton' },
      } as WAMessage,
    ],
  });
  await new Promise((r) => setTimeout(r, 120));

  const outcome = rt.getLastQuickReplyTestOutcome();
  assert.ok(outcome);
  assert.equal(outcome.relayCompleted, true);
  assert.equal(outcome.timedOut, true);
  assert.equal(outcome.fallbackCount, 1);
  assert.equal(outcome.deliveryStatus, 'DELIVERY_UNVERIFIED');
  assert.equal(outcome.realClientRenderVerified, false);
  assert.ok(outcome.stages.includes('TIMEOUT'));
  assert.ok(outcome.stages.includes('TEXT_FALLBACK_SENT'));
  assert.equal(harness.sentMessages.length, 1);
  await rt.stopBot();
});

// 9. Late ACK setelah fallback tidak mengirim fallback ganda atau pesan ganda
test('Test 9: Late ACK/NACK arriving after fallback never causes duplicate fallback messages', async () => {
  const dir = makeTempDir('cuyara-qr-t9-');
  const harness = createQuickReplyHarnessSocket({ ackMode: 'NONE' });
  const rt = await startConnectedRuntime(dir, harness, {
    configPatch: { nativeQuickReplyTestEnabled: true, accessMode: 'PUBLIC' },
    quickReplyAckTimeoutMs: 35,
  });

  harness.ev.emit('messages.upsert', {
    type: 'notify',
    messages: [
      {
        key: { remoteJid: '628222333444@s.whatsapp.net', fromMe: false, id: 'IN_T9' },
        message: { conversation: '#testbutton' },
      } as WAMessage,
    ],
  });
  await new Promise((r) => setTimeout(r, 90));

  const nativeMsgId = harness.relayedMessages[0]?.messageId;
  assert.ok(nativeMsgId);
  assert.equal(harness.sentMessages.length, 1);

  // Late DELIVERY_ACK + late NACK + late receipt
  harness.ev.emit('messages.update', [
    {
      key: { remoteJid: '628222333444@s.whatsapp.net', fromMe: true, id: nativeMsgId },
      update: { status: WAMessageStatus.DELIVERY_ACK },
    },
    {
      key: { remoteJid: '628222333444@s.whatsapp.net', fromMe: true, id: nativeMsgId },
      update: { status: WAMessageStatus.ERROR, messageStubParameters: ['479'] },
    },
  ]);
  harness.ev.emit('message-receipt.update', [
    {
      key: { remoteJid: '628222333444@s.whatsapp.net', fromMe: true, id: nativeMsgId },
    },
  ]);
  await new Promise((r) => setTimeout(r, 30));

  const tracker = rt.getNativeQuickReplyTestController().getAttemptSnapshot(nativeMsgId);
  assert.ok(tracker);
  assert.equal(tracker.fallbackCount, 1);
  assert.equal(tracker.lateAckAfterFallback, true);
  assert.equal(harness.sentMessages.length, 1);
  await rt.stopBot();
});

// 10. ACK/NACK message ID lain tidak dianggap ACK pesan #testbutton
test('Test 10: ACK or NACK for another messageId does not resolve or poison #testbutton message tracking', async () => {
  const dir = makeTempDir('cuyara-qr-t10-');
  const harness = createQuickReplyHarnessSocket({
    ackMode: 'FOREIGN_ACK_ONLY',
    ackDelayMs: 5,
  });
  const rt = await startConnectedRuntime(dir, harness, {
    configPatch: { nativeQuickReplyTestEnabled: true, accessMode: 'PUBLIC' },
    quickReplyAckTimeoutMs: 55,
  });

  harness.ev.emit('messages.upsert', {
    type: 'notify',
    messages: [
      {
        key: { remoteJid: '628222333444@s.whatsapp.net', fromMe: false, id: 'IN_T10' },
        message: { conversation: '#testbutton' },
      } as WAMessage,
    ],
  });
  await new Promise((r) => setTimeout(r, 110));

  const outcome = rt.getLastQuickReplyTestOutcome();
  assert.ok(outcome);
  assert.equal(outcome.deliveryAckReceived, false);
  assert.equal(outcome.nativeDeliveryConfirmed, false);
  assert.equal(outcome.timedOut, true);
  assert.equal(outcome.fallbackCount, 1);
  assert.ok(rt.getNativeQuickReplyTestController().getIgnoredForeignAckCount() >= 1);
  await rt.stopBot();
});

// 11. Button ID tidak dikenal atau tanpa ID ditolak aman (+ caption spoofing & cross-user spoofing)
test('Test 11: Unknown button ID, missing ID/caption-only, plain text PING, and cross-user spoofing are safely rejected', async () => {
  const dir = makeTempDir('cuyara-qr-t11-');
  const harness = createQuickReplyHarnessSocket({ ackMode: 'DELIVERY_ACK', ackDelayMs: 5 });
  const rt = await startConnectedRuntime(dir, harness, {
    configPatch: { nativeQuickReplyTestEnabled: true, accessMode: 'PUBLIC' },
    quickReplyAckTimeoutMs: 120,
  });

  // Start test session for User A
  harness.ev.emit('messages.upsert', {
    type: 'notify',
    messages: [
      {
        key: { remoteJid: '628222333444@s.whatsapp.net', fromMe: false, id: 'IN_T11_INIT' },
        message: { conversation: '#testbutton' },
      } as WAMessage,
    ],
  });
  await new Promise((r) => setTimeout(r, 60));
  const testMsgId = harness.relayedMessages[0]?.messageId!;
  assert.ok(testMsgId);

  // 11a. Caption-only interactiveResponseMessage WITHOUT paramsJson ID (must NOT fallback to body.text '#status' or 'PING')
  const captionOnlyExtract = extractStrictQuickReplyResponse({
    interactiveResponseMessage: {
      body: { text: '#status' },
      nativeFlowResponseMessage: { name: 'quick_reply', paramsJson: '{}' },
    },
  });
  assert.equal(captionOnlyExtract.kind, 'MISSING_OR_INVALID_ID');

  harness.ev.emit('messages.upsert', {
    type: 'notify',
    messages: [
      {
        key: { remoteJid: '628222333444@s.whatsapp.net', fromMe: false, id: 'IN_T11_CAP' },
        message: {
          interactiveResponseMessage: {
            body: { text: '#status' },
            contextInfo: { stanzaId: testMsgId },
            nativeFlowResponseMessage: { name: 'quick_reply', paramsJson: '{}' },
          },
        },
      } as WAMessage,
    ],
  });

  // 11b. Unknown button ID (e.g. cuyara_test_evil or #status)
  harness.ev.emit('messages.upsert', {
    type: 'notify',
    messages: [
      {
        key: { remoteJid: '628222333444@s.whatsapp.net', fromMe: false, id: 'IN_T11_UNKNOWN' },
        message: {
          interactiveResponseMessage: {
            body: { text: 'EVIL' },
            contextInfo: { stanzaId: testMsgId },
            nativeFlowResponseMessage: {
              name: 'quick_reply',
              paramsJson: JSON.stringify({ id: 'cuyara_test_evil' }),
            },
          },
        },
      } as WAMessage,
    ],
  });

  // 11c. Cross-user / cross-chat spoofing referencing User A's stanzaId
  harness.ev.emit('messages.upsert', {
    type: 'notify',
    messages: [
      {
        key: { remoteJid: '628999888777@s.whatsapp.net', fromMe: false, id: 'IN_T11_SPOOF' },
        message: {
          interactiveResponseMessage: {
            body: { text: 'PING' },
            contextInfo: { stanzaId: testMsgId },
            nativeFlowResponseMessage: {
              name: 'quick_reply',
              paramsJson: JSON.stringify({ id: QUICK_REPLY_TEST_BUTTON_PING_ID }),
            },
          },
        },
      } as WAMessage,
    ],
  });

  // 11d. Plain text "PING" (under PREFIX_REQUIRED) and raw "cuyara_test_ping" without button interaction do NOT trigger Quick Reply
  rt.updateConfig({ commandTriggerMode: 'PREFIX_REQUIRED' });
  harness.ev.emit('messages.upsert', {
    type: 'notify',
    messages: [
      {
        key: { remoteJid: '628222333444@s.whatsapp.net', fromMe: false, id: 'IN_T11_PLAINTEXT' },
        message: { conversation: 'PING' },
      } as WAMessage,
      {
        key: { remoteJid: '628222333444@s.whatsapp.net', fromMe: false, id: 'IN_T11_RAWID' },
        message: { conversation: 'cuyara_test_ping' },
      } as WAMessage,
    ],
  });

  await new Promise((r) => setTimeout(r, 60));
  assert.equal(harness.sentMessages.length, 0);
  await rt.stopBot();
});

// 12. Respons klik PING dan STATUS diproses benar
test('Test 12: Valid PING and STATUS button interactions produce exact expected replies', async () => {
  const dir = makeTempDir('cuyara-qr-t12-');
  const harness = createQuickReplyHarnessSocket({ ackMode: 'DELIVERY_ACK', ackDelayMs: 5 });
  const rt = await startConnectedRuntime(dir, harness, {
    configPatch: { nativeQuickReplyTestEnabled: true, accessMode: 'PUBLIC' },
    quickReplyAckTimeoutMs: 120,
  });

  const userJid = '628222333444@s.whatsapp.net';
  harness.ev.emit('messages.upsert', {
    type: 'notify',
    messages: [
      {
        key: { remoteJid: userJid, fromMe: false, id: 'IN_T12_INIT' },
        message: { conversation: '#testbutton' },
      } as WAMessage,
    ],
  });
  await new Promise((r) => setTimeout(r, 60));
  const testMsgId = harness.relayedMessages[0]?.messageId!;

  // Click PING via native interactiveResponseMessage
  harness.ev.emit('messages.upsert', {
    type: 'notify',
    messages: [
      {
        key: { remoteJid: userJid, fromMe: false, id: 'CLICK_PING_1' },
        message: {
          interactiveResponseMessage: {
            body: { text: 'PING' },
            contextInfo: { stanzaId: testMsgId },
            nativeFlowResponseMessage: {
              name: 'quick_reply',
              paramsJson: JSON.stringify({ id: QUICK_REPLY_TEST_BUTTON_PING_ID }),
            },
          },
        },
      } as WAMessage,
    ],
  });

  // Click STATUS via buttonsResponseMessage
  harness.ev.emit('messages.upsert', {
    type: 'notify',
    messages: [
      {
        key: { remoteJid: userJid, fromMe: false, id: 'CLICK_STATUS_1' },
        message: {
          buttonsResponseMessage: {
            selectedButtonId: QUICK_REPLY_TEST_BUTTON_STATUS_ID,
            selectedDisplayText: 'STATUS',
            contextInfo: { stanzaId: testMsgId },
          },
        },
      } as WAMessage,
    ],
  });

  await new Promise((r) => setTimeout(r, 60));
  assert.equal(harness.sentMessages.length, 2);
  assert.equal(harness.sentMessages[0].payload.text, 'WA AGENT Quick Reply: PONG.');
  assert.match(String(harness.sentMessages[1].payload.text), /^WA AGENT Quick Reply: STATUS CONNECTED/);
  await rt.stopBot();
});

// 13. Duplicate respons klik tombol dicegah
test('Test 13: Duplicate button click events (same message ID or repeated click in same session) are deduplicated', async () => {
  const dir = makeTempDir('cuyara-qr-t13-');
  const harness = createQuickReplyHarnessSocket({ ackMode: 'DELIVERY_ACK', ackDelayMs: 5 });
  const rt = await startConnectedRuntime(dir, harness, {
    configPatch: { nativeQuickReplyTestEnabled: true, accessMode: 'PUBLIC' },
    quickReplyAckTimeoutMs: 120,
  });

  const userJid = '628222333444@s.whatsapp.net';
  harness.ev.emit('messages.upsert', {
    type: 'notify',
    messages: [
      {
        key: { remoteJid: userJid, fromMe: false, id: 'IN_T13_INIT' },
        message: { conversation: '#testbutton' },
      } as WAMessage,
    ],
  });
  await new Promise((r) => setTimeout(r, 60));
  const testMsgId = harness.relayedMessages[0]?.messageId!;

  // Send 3 PING events: two with same msgId, one with new msgId targeting same testMsgId session
  for (const inboundId of ['DUP_CLICK_1', 'DUP_CLICK_1', 'DUP_CLICK_2']) {
    harness.ev.emit('messages.upsert', {
      type: 'notify',
      messages: [
        {
          key: { remoteJid: userJid, fromMe: false, id: inboundId },
          message: {
            interactiveResponseMessage: {
              body: { text: 'PING' },
              contextInfo: { stanzaId: testMsgId },
              nativeFlowResponseMessage: {
                name: 'quick_reply',
                paramsJson: JSON.stringify({ id: QUICK_REPLY_TEST_BUTTON_PING_ID }),
              },
            },
          },
        } as WAMessage,
      ],
    });
  }

  await new Promise((r) => setTimeout(r, 60));
  assert.equal(harness.sentMessages.length, 1);
  assert.equal(harness.sentMessages[0].payload.text, 'WA AGENT Quick Reply: PONG.');
  await rt.stopBot();
});

// 14. Listener bersih saat reconnect dan tetap memproses respons valid
test('Test 14: Pending ACK waiters and listeners are cleaned up on socket dispose/reconnect while valid clicks remain processed', async () => {
  const dir = makeTempDir('cuyara-qr-t14-');
  const harness1 = createQuickReplyHarnessSocket({ ackMode: 'NONE' });
  const rt1 = await startConnectedRuntime(dir, harness1, {
    configPatch: { nativeQuickReplyTestEnabled: true, accessMode: 'PUBLIC' },
    quickReplyAckTimeoutMs: 5000,
  });

  const userJid = '628222333444@s.whatsapp.net';
  // Trigger #testbutton while long ACK wait is pending
  harness1.ev.emit('messages.upsert', {
    type: 'notify',
    messages: [
      {
        key: { remoteJid: userJid, fromMe: false, id: 'IN_T14_INIT' },
        message: { conversation: '#testbutton' },
      } as WAMessage,
    ],
  });
  await new Promise((r) => setTimeout(r, 40));
  const testMsgId = harness1.relayedMessages[0]?.messageId!;
  assert.ok(testMsgId);
  assert.ok(rt1.getNativeQuickReplyTestController().getPendingWaitersCount() >= 1);

  // Stop/dispose socket 1 (simulates socket teardown before reconnect)
  await rt1.stopBot();
  assert.equal(rt1.getNativeQuickReplyTestController().getPendingWaitersCount(), 0);
  assert.equal(harness1.ev.listenerCount('messages.upsert'), 0);
  assert.equal(harness1.ev.listenerCount('messages.update'), 0);
  assert.equal(harness1.ev.listenerCount('message-receipt.update'), 0);

  // Reconnect with fresh runtime & socket against same storage dir
  const harness2 = createQuickReplyHarnessSocket({ ackMode: 'DELIVERY_ACK', ackDelayMs: 5 });
  const rt2 = await startConnectedRuntime(dir, harness2, {
    configPatch: { nativeQuickReplyTestEnabled: true, accessMode: 'PUBLIC' },
    quickReplyAckTimeoutMs: 120,
  });

  harness2.ev.emit('messages.upsert', {
    type: 'notify',
    messages: [
      {
        key: { remoteJid: userJid, fromMe: false, id: 'CLICK_AFTER_RECONNECT' },
        message: {
          interactiveResponseMessage: {
            body: { text: 'STATUS' },
            contextInfo: { stanzaId: testMsgId },
            nativeFlowResponseMessage: {
              name: 'quick_reply',
              paramsJson: JSON.stringify({ id: QUICK_REPLY_TEST_BUTTON_STATUS_ID }),
            },
          },
        },
      } as WAMessage,
    ],
  });
  await new Promise((r) => setTimeout(r, 60));

  assert.equal(harness2.sentMessages.length, 1);
  assert.match(
    String(harness2.sentMessages[0].payload.text),
    /^WA AGENT Quick Reply: STATUS CONNECTED/
  );
  assert.ok(ALLOWED_QUICK_REPLY_TEST_BUTTON_IDS.has(QUICK_REPLY_TEST_BUTTON_STATUS_ID));
  await rt2.stopBot();

  // Verify persisted session JSON contains no sensitive keys and drops expired/corrupt records on load
  const sessionsFile = path.join(dir, 'native-quick-reply-sessions.json');
  const rawSessions = fs.readFileSync(sessionsFile, 'utf8');
  assert.equal(/noiseKey|privateKey|pairingCode|authToken|relaySecret/i.test(rawSessions), false);
  const existingParsed = JSON.parse(rawSessions) as Array<Record<string, unknown>>;
  existingParsed.push(
    {
      sentMessageId: 'EXPIRED_SESSION_ID',
      botId: 'default',
      chatJid: userJid,
      senderJid: userJid,
      senderDigits: ['628222333444'],
      fromMe: false,
      createdAtMs: Date.now() - 48 * 60 * 60 * 1000,
      respondedButtonIds: [],
      respondedInboundMessageIds: [],
    },
    {
      sentMessageId: 'MISSING_TIMESTAMP_SESSION',
      botId: 'default',
      chatJid: userJid,
    }
  );
  fs.writeFileSync(sessionsFile, JSON.stringify(existingParsed, null, 2), 'utf8');

  const harness3 = createQuickReplyHarnessSocket({ ackMode: 'DELIVERY_ACK', ackDelayMs: 5 });
  const rt3 = await startConnectedRuntime(dir, harness3, {
    configPatch: { nativeQuickReplyTestEnabled: true, accessMode: 'PUBLIC' },
    quickReplyAckTimeoutMs: 120,
  });
  harness3.ev.emit('messages.upsert', {
    type: 'notify',
    messages: [
      {
        key: { remoteJid: userJid, fromMe: false, id: 'CLICK_EXPIRED_1' },
        message: {
          interactiveResponseMessage: {
            body: { text: 'PING' },
            contextInfo: { stanzaId: 'EXPIRED_SESSION_ID' },
            nativeFlowResponseMessage: {
              name: 'quick_reply',
              paramsJson: JSON.stringify({ id: QUICK_REPLY_TEST_BUTTON_PING_ID }),
            },
          },
        },
      } as WAMessage,
      {
        key: { remoteJid: userJid, fromMe: false, id: 'CLICK_MISSING_TS' },
        message: {
          interactiveResponseMessage: {
            body: { text: 'PING' },
            contextInfo: { stanzaId: 'MISSING_TIMESTAMP_SESSION' },
            nativeFlowResponseMessage: {
              name: 'quick_reply',
              paramsJson: JSON.stringify({ id: QUICK_REPLY_TEST_BUTTON_PING_ID }),
            },
          },
        },
      } as WAMessage,
    ],
  });
  await new Promise((r) => setTimeout(r, 60));
  assert.equal(harness3.sentMessages.length, 0);
  await rt3.stopBot();
});

// 15. Command lain seperti #menu dan #fitur tetap berjalan normal tanpa terdampak
test('Test 15: Enabling nativeQuickReplyTestEnabled leaves #menu, #fitur, #help, and #ping on normal behavior without calling relayMessage', async () => {
  const dir = makeTempDir('cuyara-qr-t15-');
  const harness = createQuickReplyHarnessSocket({ ackMode: 'NONE' });
  const rt = await startConnectedRuntime(dir, harness, {
    configPatch: {
      nativeQuickReplyTestEnabled: true,
      nativeInteractiveEnabled: false,
      accessMode: 'PUBLIC',
    },
    quickReplyAckTimeoutMs: 100,
  });

  assert.equal(rt.getConfig().nativeQuickReplyTestEnabled, true);
  assert.equal(rt.getConfig().nativeInteractiveEnabled, false);

  const userJid = '628222333444@s.whatsapp.net';
  for (const [idx, cmd] of ['#menu', '#fitur', '#help', '#ping'].entries()) {
    harness.ev.emit('messages.upsert', {
      type: 'notify',
      messages: [
        {
          key: { remoteJid: userJid, fromMe: false, id: `IN_T15_${idx}` },
          message: { conversation: cmd },
        } as WAMessage,
      ],
    });
  }

  await new Promise((r) => setTimeout(r, 120));
  // None of #menu, #fitur, #help, #ping should invoke native relayMessage!
  assert.equal(harness.relayedMessages.length, 0);
  assert.equal(harness.sentMessages.length, 4);
  const sentTexts = harness.sentMessages.map((m) =>
    String(m.payload.text ?? m.payload.caption ?? '')
  );
  assert.ok(sentTexts.some((t) => /pong! WA AGENT/i.test(t)));
  assert.ok(sentTexts.some((t) => /MENU|CUYARA/i.test(t)));
  assert.ok(sentTexts.some((t) => /FITUR|PANDUAN/i.test(t)));
  await rt.stopBot();
});

test('Test 16: #testbutton text fallback supports numbered reply (1 -> #ping) and PN/LID button click correlation', async () => {
  const dir = makeTempDir('cuyara-qr-t16-');
  const harness = createQuickReplyHarnessSocket({ ackMode: 'NACK_479', ackDelayMs: 5 });
  const rt = await startConnectedRuntime(dir, harness, {
    configPatch: {
      nativeQuickReplyTestEnabled: true,
      nativeInteractiveEnabled: false,
      accessMode: 'PUBLIC',
    },
    quickReplyAckTimeoutMs: 120,
  });

  const lidJid = '1234567890@lid';
  const pnJid = '628222333444@s.whatsapp.net';

  // 1) #testbutton gets NACK 479 -> sends clear numbered text fallback
  harness.ev.emit('messages.upsert', {
    type: 'notify',
    messages: [
      {
        key: { remoteJid: lidJid, participantAlt: pnJid, fromMe: false, id: 'IN_T16_1' },
        message: { conversation: '#testbutton' },
      } as WAMessage,
    ],
  });
  const fbDeadline = Date.now() + 500;
  while (Date.now() < fbDeadline && harness.sentMessages.length < 1) {
    await new Promise((r) => setTimeout(r, 15));
  }
  assert.equal(harness.sentMessages.length, 1);
  assert.match(String(harness.sentMessages[0].payload.text ?? ''), /1\.\s*\*PING\*/i);

  // 2) User replies "1" -> resolves to #ping automatically
  harness.ev.emit('messages.upsert', {
    type: 'notify',
    messages: [
      {
        key: { remoteJid: lidJid, fromMe: false, id: 'IN_T16_NUM_1' },
        message: { conversation: '1' },
      } as WAMessage,
    ],
  });
  const pingDeadline = Date.now() + 500;
  while (Date.now() < pingDeadline && harness.sentMessages.length < 2) {
    await new Promise((r) => setTimeout(r, 15));
  }
  assert.equal(harness.sentMessages.length, 2);
  assert.match(String(harness.sentMessages[1].payload.text ?? ''), /pong! WA AGENT/i);

  // 3) Wrapped ephemeral quick_reply click from same user PN alias referencing stanzaId correlates cleanly
  const sentMsgId = harness.relayedMessages[0]?.messageId;
  assert.ok(sentMsgId);
  harness.ev.emit('messages.upsert', {
    type: 'notify',
    messages: [
      {
        key: {
          remoteJid: pnJid,
          remoteJidAlt: lidJid,
          fromMe: false,
          id: 'IN_T16_BTN',
        },
        message: {
          ephemeralMessage: {
            message: {
              interactiveResponseMessage: {
                body: { text: 'STATUS' },
                contextInfo: { stanzaId: sentMsgId },
                nativeFlowResponseMessage: {
                  name: 'quick_reply',
                  paramsJson: JSON.stringify({ id: QUICK_REPLY_TEST_BUTTON_STATUS_ID }),
                },
              },
            },
          },
        },
      } as WAMessage,
    ],
  });
  const statusDeadline = Date.now() + 500;
  while (Date.now() < statusDeadline && harness.sentMessages.length < 3) {
    await new Promise((r) => setTimeout(r, 15));
  }
  assert.equal(harness.sentMessages.length, 3);
  assert.match(String(harness.sentMessages[2].payload.text ?? ''), /Quick Reply: STATUS CONNECTED/i);
  await rt.stopBot();
});

test('Test 17: Owner-sent .testbutton in @lid private chat correlates recipient PN click, nested ephemeral->deviceSentMessage clicks, and diag output', async () => {
  const dir = makeTempDir('cuyara-qr-t17-');
  const lidJid = '123456789012@lid';
  const pnJid = '628333444555@s.whatsapp.net';
  const harness = createQuickReplyHarnessSocket({ ackMode: 'DELIVERY_ACK', ackDelayMs: 5 });
  // Return undefined initially so senderDigits isn't pre-populated at send time, forcing PN/LID alt correlation
  (harness.sock.signalRepository as { lidMapping: { getPNForLID: (j: string) => Promise<string | undefined>; getLIDForPN: (j: string) => Promise<string | undefined> } }).lidMapping.getPNForLID = async () => undefined;

  const rt = await startConnectedRuntime(dir, harness, {
    configPatch: { nativeQuickReplyTestEnabled: true, accessMode: 'SELF' },
    quickReplyAckTimeoutMs: 120,
  });

  // Owner types .testbutton in approved @lid private chat with remoteJidAlt set
  harness.ev.emit('messages.upsert', {
    type: 'notify',
    messages: [
      {
        key: { remoteJid: lidJid, remoteJidAlt: pnJid, fromMe: true, id: 'IN_T17_OWNER' },
        message: { conversation: '.testbutton' },
      } as WAMessage,
    ],
  });
  await new Promise((r) => setTimeout(r, 60));
  const testMsgId = harness.relayedMessages[0]?.messageId!;
  assert.ok(testMsgId);

  // Nested ephemeralMessage -> deviceSentMessage -> interactiveResponseMessage extraction
  const nestedExtracted = extractStrictQuickReplyResponse({
    ephemeralMessage: {
      message: {
        deviceSentMessage: {
          destinationJid: lidJid,
          message: {
            interactiveResponseMessage: {
              body: { text: 'PING' },
              contextInfo: { stanzaId: testMsgId },
              nativeFlowResponseMessage: {
                name: 'quick_reply',
                paramsJson: JSON.stringify({ id: QUICK_REPLY_TEST_BUTTON_PING_ID }),
              },
            },
          },
        },
      },
    },
  });
  assert.equal(nestedExtracted.kind, 'BUTTON_RESPONSE');
  if (nestedExtracted.kind === 'BUTTON_RESPONSE') {
    assert.equal(nestedExtracted.buttonId, QUICK_REPLY_TEST_BUTTON_PING_ID);
  }

  // Recipient clicks PING from PN JID even under SELF mode and fromMe:false
  harness.ev.emit('messages.upsert', {
    type: 'notify',
    messages: [
      {
        key: { remoteJid: pnJid, fromMe: false, id: 'CLICK_T17_PN' },
        message: {
          interactiveResponseMessage: {
            body: { text: 'PING' },
            contextInfo: { stanzaId: testMsgId },
            nativeFlowResponseMessage: {
              name: 'quick_reply',
              paramsJson: JSON.stringify({ id: QUICK_REPLY_TEST_BUTTON_PING_ID }),
            },
          },
        },
      } as WAMessage,
    ],
  });
  await new Promise((r) => setTimeout(r, 50));
  assert.equal(harness.sentMessages.length, 1);
  assert.equal(harness.sentMessages[0].payload.text, 'WA AGENT Quick Reply: PONG.');

  // .testbutton diag includes honest delivery & session counts
  const diagRes = await rt.executeCommand('.testbutton diag', 'WHATSAPP', true);
  assert.equal(diagRes.ok, true);
  assert.match(diagRes.output, /DELIVERY_ACK_RECEIVED/);
  assert.match(diagRes.output, /clientRenderVerified=false/);
  await rt.stopBot();
});

test('Test 18: Server NACK 405 across .testbutton, #menu, and #fitur + #menu/#fitur callback dedup & PN/LID/remoteJidAlt matching', async () => {
  const dir = makeTempDir('cuyara-qr-t18-405-');
  const lidJid = '555444333222@lid';
  const pnJid = '628444555666@s.whatsapp.net';
  const harness = createQuickReplyHarnessSocket({ ackMode: 'NACK_405', ackDelayMs: 5 });

  // Verify default payload generation omits <bot biz_bot="1"> and viewOnce wrapper
  const validation = validateQuickReplyTestPayload(lidJid, buildDefaultQuickReplyTestInput());
  assert.equal(validation.wrappedInViewOnce, false);
  assert.equal(validation.messageContent.viewOnceMessage, undefined);
  assert.ok(validation.messageContent.interactiveMessage);
  assert.deepEqual(
    validation.additionalNodes.map((n) => n.tag),
    ['biz']
  );

  const rt = await startConnectedRuntime(dir, harness, {
    configPatch: {
      nativeQuickReplyTestEnabled: true,
      nativeInteractiveEnabled: true,
      accessMode: 'SELF',
    },
    quickReplyAckTimeoutMs: 120,
  });

  // 1) .testbutton gets server NACK 405 -> honest DELIVERY_UNVERIFIED + WARN log + 1 fallback
  harness.ev.emit('messages.upsert', {
    type: 'notify',
    messages: [
      {
        key: { remoteJid: lidJid, remoteJidAlt: pnJid, fromMe: true, id: 'IN_T18_TB' },
        message: { conversation: '.testbutton' },
      } as WAMessage,
    ],
  });
  await new Promise((r) => setTimeout(r, 70));
  assert.equal(harness.relayedMessages.length, 1);
  assert.equal(harness.sentMessages.length, 1);
  const tbFb = String(harness.sentMessages[0].payload.text ?? '');
  assert.match(tbFb, /DELIVERY_UNVERIFIED/);
  assert.match(tbFb, /server_nack_405/);
  assert.equal(rt.getLastQuickReplyTestOutcome()?.nackErrorCode, '405');
  assert.equal(rt.getLastQuickReplyTestOutcome()?.nativeDeliveryConfirmed, false);

  // 2) #menu & #fitur use the SAME native interactive pipeline, get NACK 405 -> honest single fallback
  harness.relayedMessages.length = 0;
  harness.sentMessages.length = 0;
  for (const [idx, cmd] of ['#menu', '#fitur'].entries()) {
    const beforeSend = harness.sentMessages.length;
    harness.ev.emit('messages.upsert', {
      type: 'notify',
      messages: [
        {
          key: { remoteJid: lidJid, remoteJidAlt: pnJid, fromMe: true, id: `IN_T18_MENU_${idx}` },
          message: { conversation: cmd },
        } as WAMessage,
      ],
    });
    const dl = Date.now() + 500;
    while (Date.now() < dl && harness.sentMessages.length < beforeSend + 1) {
      await new Promise((r) => setTimeout(r, 15));
    }
  }
  assert.equal(harness.relayedMessages.length, 2, 'Both #menu and #fitur must attempt unified native relay');
  for (const relayed of harness.relayedMessages) {
    assert.deepEqual(
      (relayed.additionalNodes ?? []).map((n) => n.tag),
      ['biz']
    );
    const encoded = WAProto.Message.encode(relayed.message).finish();
    const decoded = WAProto.Message.decode(encoded);
    assert.equal(decoded.viewOnceMessage, null);
    assert.ok(decoded.interactiveMessage?.nativeFlowMessage);
  }
  assert.equal(harness.sentMessages.length, 2);
  for (const sent of harness.sentMessages) {
    const text = String(sent.payload.text ?? '');
    assert.match(text, /server_nack_405/);
    assert.match(text, /DELIVERY_UNVERIFIED/);
  }
  const logsText = rt.getLogs().map((l) => `${l.severity}:${l.message}`).join('\n');
  assert.match(logsText, /WARN:Balasan fallback \.testbutton .*server_nack_405/);
  assert.match(logsText, /WARN:Balasan fallback #menu .*server_nack_405/);
  assert.match(logsText, /WARN:Balasan fallback #fitur .*server_nack_405/);

  // 3) #menu interactive callback from PN alias matches @lid session even under SELF mode & deduplicates duplicate click
  const menuStanzaId = harness.relayedMessages[0]?.messageId!;
  harness.sentMessages.length = 0;
  for (const clickId of ['MENU_CLICK_1', 'MENU_CLICK_2_DUP']) {
    harness.ev.emit('messages.upsert', {
      type: 'notify',
      messages: [
        {
          key: {
            remoteJid: pnJid,
            remoteJidAlt: lidJid,
            fromMe: false,
            id: clickId,
          },
          message: {
            interactiveResponseMessage: {
              body: { text: 'Media, Stiker & Dokumen' },
              contextInfo: { stanzaId: menuStanzaId },
              nativeFlowResponseMessage: {
                name: 'single_select',
                paramsJson: JSON.stringify({ id: '#menu media', display_text: 'Media, Stiker & Dokumen' }),
              },
            },
          },
        } as WAMessage,
      ],
    });
    await new Promise((r) => setTimeout(r, 40));
  }
  assert.equal(
    harness.sentMessages.length,
    1,
    'Duplicate interactive callback click on same (stanzaId, buttonId) must produce exactly ONE reply'
  );
  assert.match(String(harness.sentMessages[0].payload.text ?? ''), /MEDIA, STIKER/i);

  await rt.stopBot();
});
