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
import { AssetConfigManager } from './assetConfigManager.ts';
import {
  InteractiveValidationError,
  buildInteractiveNodes,
  buildNativeInteractiveMessageContent,
  inspectNativeInteractivePayload,
  sendNativeInteractiveMessage,
  validateNativeFlowButtonCombination,
} from './buttonHelper.ts';
import { CommandHandler } from './commandHandler.ts';
import { ConfigManager } from './configManager.ts';
import { ContactManager } from './contactManager.ts';
import { StructuredBotLogger } from './logger.ts';
import { AUTO_FOLLOW_CHANNELS } from './newsletterAutoFollow.ts';
import {
  WhatsAppInteractiveUiManager,
  extractInteractiveSelection,
} from './whatsappInteractiveUi.ts';
import { WhatsAppBotRuntime } from './whatsappRuntime.ts';

function makeTempDir(prefix: string): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function seedRegisteredCreds(workspaceDir: string, phone = '628111000777'): void {
  const authDir = path.join(workspaceDir, 'auth_info_baileys');
  fs.mkdirSync(authDir, { recursive: true });
  fs.writeFileSync(
    path.join(authDir, 'creds.json'),
    JSON.stringify({
      registered: true,
      me: { id: `${phone}:1@s.whatsapp.net`, name: 'NativeBot' },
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

function createInteractiveHarnessSocket(options?: {
  botPhone?: string;
  failRelayWith?: Error | null;
  hangRelayMs?: number;
  failUpload?: boolean;
  failImageSend?: boolean;
  autoEmitAckMode?: 'NONE' | 'SERVER_ACK' | 'DELIVERY_ACK' | 'ERROR_479' | 'RECEIPT';
}) {
  const ev = new EventEmitter();
  const botPhone = options?.botPhone ?? '628111000777';
  const relayedMessages: CapturedRelay[] = [];
  const sentMessages: CapturedSend[] = [];
  let seq = 0;

  let failRelayError = options?.failRelayWith ?? null;
  let hangRelayMs = options?.hangRelayMs ?? 0;
  let failUpload = options?.failUpload ?? false;
  let failImageSend = options?.failImageSend ?? false;
  let ackMode = options?.autoEmitAckMode ?? 'NONE';

  const sock = {
    ev,
    user: { id: `${botPhone}:1@s.whatsapp.net`, name: 'CUYARA-Native' },
    ws: { isOpen: true, readyState: 1, close: () => undefined },
    sendPresenceUpdate: async () => undefined,
    readMessages: async () => undefined,
    waUploadToServer: async () => {
      if (failUpload) {
        throw new Error('Simulated media upload timeout');
      }
      return {
        mediaUrl: 'https://mmg.whatsapp.net/d/f/mock-banner.jpg',
        directPath: '/d/f/mock-banner.jpg',
      };
    },
    relayMessage: async (
      jid: string,
      message: WAProto.IMessage,
      opts: { messageId?: string; additionalNodes?: BinaryNode[] }
    ) => {
      if (hangRelayMs > 0) {
        await new Promise((r) => setTimeout(r, hangRelayMs));
      }
      if (failRelayError) {
        throw failRelayError;
      }
      seq += 1;
      const msgId = opts?.messageId || `RELAY_${seq}`;
      relayedMessages.push({
        jid,
        message,
        messageId: msgId,
        additionalNodes: opts?.additionalNodes,
      });

      if (ackMode !== 'NONE') {
        setTimeout(() => {
          if (ackMode === 'SERVER_ACK') {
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
          } else if (ackMode === 'ERROR_479') {
            ev.emit('messages.update', [
              {
                key: { remoteJid: jid, fromMe: true, id: msgId },
                update: { status: WAMessageStatus.ERROR, messageStubParameters: ['479'] },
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
        }, 12);
      }

      return msgId;
    },
    sendMessage: async (jid: string, payload: Record<string, unknown>) => {
      if (failImageSend && Buffer.isBuffer(payload.image)) {
        throw new Error('Simulated image send failure');
      }
      seq += 1;
      sentMessages.push({ jid, payload });
      return { key: { id: `SEND_${seq}_${Date.now()}`, remoteJid: jid, fromMe: true } };
    },
    logout: async () => undefined,
    end: () => undefined,
  } as unknown as WASocket;

  return {
    sock,
    ev,
    relayedMessages,
    sentMessages,
    setFailRelay: (err: Error | null) => {
      failRelayError = err;
    },
    setHangRelayMs: (ms: number) => {
      hangRelayMs = ms;
    },
    setFailUpload: (next: boolean) => {
      failUpload = next;
    },
    setFailImageSend: (next: boolean) => {
      failImageSend = next;
    },
    setAckMode: (mode: 'NONE' | 'SERVER_ACK' | 'DELIVERY_ACK' | 'ERROR_479' | 'RECEIPT') => {
      ackMode = mode;
    },
    emitConnected: () => ev.emit('connection.update', { connection: 'open' }),
    emitUpsert: (messages: WAMessage[]) =>
      ev.emit('messages.upsert', { type: 'notify', messages }),
  };
}

async function waitFor(predicate: () => boolean, timeoutMs = 4000): Promise<boolean> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() <= deadline) {
    if (predicate()) return true;
    await new Promise((r) => setTimeout(r, 15));
  }
  return predicate();
}

// =============================================================================
// 1. TEST MATRIX A–F (INDEPENDENT SCENARIOS)
// =============================================================================

test('Matrix A-F: independent protobuf, buttonParamsJson, count, and node inspection for all native combinations', () => {
  const privateJid = '628555222333@s.whatsapp.net';
  const groupJid = '120363000999888@g.us';

  // Skenario A: single_select saja
  const caseA = inspectNativeInteractivePayload(privateJid, {
    title: 'CUYARA MENU',
    bodyText: 'Pilih kategori menu',
    footer: 'CUYARA Core',
    buttons: [
      {
        type: 'single_select',
        title: 'Pilih Kategori',
        sections: [
          {
            title: 'Utama',
            rows: [
              { id: '#menu media', title: 'Media', description: 'Stiker & PDF' },
              { id: '#fitur', title: 'Fitur', description: 'Daftar fitur' },
            ],
          },
        ],
      },
    ],
  });
  assert.equal(caseA.protobufValid, true);
  assert.equal(caseA.buttonParamsJsonValid, true);
  assert.equal(caseA.buttonCount, 1);
  assert.deepEqual(caseA.buttonTypes, ['single_select']);
  assert.deepEqual(caseA.nodeTags, ['biz']);
  assert.equal(caseA.wrappedInViewOnce, false);
  assert.equal(caseA.compatibilityWarnings.includes('MIXED_SINGLE_SELECT_AND_QUICK_REPLY'), false);

  const optInCaseA = inspectNativeInteractivePayload(
    privateJid,
    {
      title: 'CUYARA MENU OPTIN',
      bodyText: 'Opt-in bot & viewOnce check',
      buttons: [{ type: 'quick_reply', displayText: 'Ping', id: '#ping' }],
    },
    { includeBotNode: true, wrapViewOnce: true }
  );
  assert.deepEqual(optInCaseA.nodeTags, ['biz', 'bot']);
  assert.equal(optInCaseA.wrappedInViewOnce, true);
  assert.equal(optInCaseA.compatibilityWarnings.includes('BOT_BIZ_NODE_ON_PRIVATE_CHAT'), true);
  assert.equal(optInCaseA.compatibilityWarnings.includes('VIEW_ONCE_WRAPPER_PRESENT'), true);

  // Skenario B: quick_reply saja
  const caseB = inspectNativeInteractivePayload(groupJid, {
    title: 'CUYARA QUICK',
    bodyText: 'Pilih aksi cepat',
    buttons: [
      { type: 'quick_reply', displayText: 'Menu', id: '#menu' },
      { type: 'quick_reply', displayText: 'Fitur', id: '#fitur' },
      { type: 'quick_reply', displayText: 'Ping', id: '#ping' },
    ],
  });
  assert.equal(caseB.protobufValid, true);
  assert.equal(caseB.buttonParamsJsonValid, true);
  assert.equal(caseB.buttonCount, 3);
  assert.deepEqual(caseB.buttonTypes, ['quick_reply', 'quick_reply', 'quick_reply']);
  assert.deepEqual(caseB.nodeTags, ['biz']);
  assert.equal(caseB.compatibilityWarnings.includes('MIXED_SINGLE_SELECT_AND_QUICK_REPLY'), false);

  // Skenario C: single_select + quick_reply -> terdeteksi MIXED warning, dan ditolak pada strictCompatibility
  const caseC = inspectNativeInteractivePayload(privateJid, {
    title: 'CUYARA MIXED',
    bodyText: 'Kombinasi single_select dan quick_reply',
    buttons: [
      {
        type: 'single_select',
        title: 'Pilih',
        sections: [{ title: 'Umum', rows: [{ id: '#menu system', title: 'Sistem' }] }],
      },
      { type: 'quick_reply', displayText: 'Fitur', id: '#fitur' },
    ],
  });
  assert.equal(caseC.protobufValid, true);
  assert.equal(caseC.buttonParamsJsonValid, true);
  assert.equal(caseC.buttonCount, 2);
  assert.deepEqual(caseC.buttonTypes, ['single_select', 'quick_reply']);
  assert.equal(caseC.compatibilityWarnings.includes('MIXED_SINGLE_SELECT_AND_QUICK_REPLY'), true);
  assert.throws(
    () =>
      inspectNativeInteractivePayload(
        privateJid,
        {
          title: 'Strict Reject',
          bodyText: 'Mix rejected',
          buttons: [
            {
              type: 'single_select',
              title: 'Pilih',
              sections: [{ title: 'Umum', rows: [{ id: '#menu system', title: 'Sistem' }] }],
            },
            { type: 'quick_reply', displayText: 'Fitur', id: '#fitur' },
          ],
        },
        { strictCompatibility: true }
      ),
    InteractiveValidationError
  );

  // Skenario D: quick_reply dengan CTA URL
  const caseD = inspectNativeInteractivePayload(privateJid, {
    title: 'REMOTE PORTAL',
    bodyText: 'Kelola remote dashboard',
    buttons: [
      { type: 'quick_reply', displayText: 'Menu Utama', id: '#menu' },
      { type: 'cta_url', displayText: 'Portal Remote', url: 'https://itsmecuya.vercel.app' },
    ],
  });
  assert.equal(caseD.protobufValid, true);
  assert.equal(caseD.buttonParamsJsonValid, true);
  assert.equal(caseD.buttonCount, 2);
  assert.deepEqual(caseD.buttonTypes, ['quick_reply', 'cta_url']);
  assert.equal(caseD.decodedButtons[1].parsedParams.url, 'https://itsmecuya.vercel.app/');

  // Skenario E: native tanpa media header
  const caseE = inspectNativeInteractivePayload(privateJid, {
    title: 'TEXT HEADER ONLY',
    bodyText: 'Tanpa headerMedia',
    buttons: [{ type: 'quick_reply', displayText: 'Ping', id: '#ping' }],
  });
  assert.equal(caseE.protobufValid, true);
  assert.equal(caseE.hasMediaHeader, false);
  assert.equal(caseE.compatibilityWarnings.includes('HEADER_MEDIA_WITHOUT_TOPLEVEL_MEDIATYPE'), false);
  const normE = normalizeMessageContent(caseE.messageContent);
  assert.equal(normE?.interactiveMessage?.header?.hasMediaAttachment, false);

  // Skenario F: native dengan media header
  const caseF = inspectNativeInteractivePayload(privateJid, {
    title: 'MEDIA HEADER CARD',
    bodyText: 'Dengan imageMessage header',
    headerMedia: {
      imageMessage: {
        url: 'https://mmg.whatsapp.net/d/f/banner.jpg',
        directPath: '/d/f/banner.jpg',
        mimetype: 'image/jpeg',
        fileLength: 1024,
      },
    },
    buttons: [{ type: 'quick_reply', displayText: 'Menu', id: '#menu' }],
  });
  assert.equal(caseF.protobufValid, true);
  assert.equal(caseF.hasMediaHeader, true);
  assert.equal(caseF.compatibilityWarnings.includes('HEADER_MEDIA_WITHOUT_TOPLEVEL_MEDIATYPE'), true);
  const normF = normalizeMessageContent(caseF.messageContent);
  assert.equal(normF?.interactiveMessage?.header?.hasMediaAttachment, true);
  assert.equal(normF?.interactiveMessage?.header?.imageMessage?.mimetype, 'image/jpeg');
});

// =============================================================================
// 2. INITIAL RECOVERY MODE & NO EMPTY RESPONSES FOR ALL MENU COMMANDS
// =============================================================================

test('Default mode sets nativeInteractiveEnabled=false and delivers visible non-empty responses for #menu, #help, #bantuan, #fitur, and #features', async () => {
  const dir = makeTempDir('cuyara-recovery-default-');
  let rt: WhatsAppBotRuntime | null = null;
  try {
    const cfgMgr = new ConfigManager(dir);
    assert.equal(
      cfgMgr.get().nativeInteractiveEnabled,
      false,
      'Numbered text remains default for #menu and #fitur'
    );

    const contactMgr = new ContactManager(dir);
    const logger = new StructuredBotLogger(100);
    const handler = new CommandHandler({
      configManager: cfgMgr,
      contactManager: contactMgr,
      logger,
      getUptimeMs: () => 5000,
      isConnected: () => true,
      postStory: async () => ({
        accepted: true,
        isMock: true,
        commandPreview: '#poststory',
        message: 'ok',
      }),
    });

    const defaultMenuCard = handler.buildInteractiveMenuPayload({ isOwner: true, prefix: '#' });
    assert.equal(defaultMenuCard.preferNativeInteractive, false);
    const enabledMenuCard = handler.buildInteractiveMenuPayload({
      isOwner: true,
      prefix: '#',
      enableNativeInteractive: true,
    });
    assert.equal(enabledMenuCard.preferNativeInteractive, true);

    seedRegisteredCreds(dir, '628111000777');
    const harness = createInteractiveHarnessSocket({ botPhone: '628111000777' });
    rt = new WhatsAppBotRuntime(dir, {
      botId: 'recovery-rt-1',
      networkConnectivityProbe: async () => true,
      createSocket: () => harness.sock,
      interactiveAckTimeoutMs: 50,
    });
    rt.updateConfig({ accessMode: 'PUBLIC', nativeInteractiveEnabled: false });
    await rt.startBot();
    harness.emitConnected();
    await new Promise((r) => setTimeout(r, 50));
    harness.relayedMessages.length = 0;
    harness.sentMessages.length = 0;

    const userJid = '628555222333@s.whatsapp.net';
    const menuCommands = ['#menu', '#help', '#bantuan', '#fitur', '#features'];
    for (let i = 0; i < menuCommands.length; i += 1) {
      const beforeCount = harness.sentMessages.length;
      harness.emitUpsert([
        {
          key: { remoteJid: userJid, id: `REC_CMD_${i}`, fromMe: false },
          pushName: 'RecoveryUser',
          messageTimestamp: 1765400100 + i,
          message: { conversation: menuCommands[i] },
        },
      ]);
      assert.equal(
        await waitFor(() => harness.sentMessages.length === beforeCount + 1),
        true,
        `Command ${menuCommands[i]} must send visible message`
      );
      const sentPayload = harness.sentMessages[beforeCount].payload;
      const bodyOrCaption = String(sentPayload.text ?? sentPayload.caption ?? '').trim();
      assert.ok(bodyOrCaption.length > 30, `Command ${menuCommands[i]} must not produce empty response`);
    }

    assert.equal(
      harness.relayedMessages.length,
      0,
      'Explicit nativeInteractiveEnabled=false must skip native relayMessage cleanly'
    );
    assert.equal(harness.sentMessages.length, menuCommands.length);
  } finally {
    if (rt) await rt.shutdown();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

// =============================================================================
// 3. RELAY RESOLVES WITHOUT DELIVERY PROOF / SERVER NACK / GENUINE ACK
// =============================================================================

test('Relay resolving without delivery proof NEVER sets confirmedSent=true and runtime falls back ONCE cleanly', async () => {
  const dir = makeTempDir('cuyara-ack-proof-');
  let rt: WhatsAppBotRuntime | null = null;
  try {
    // 1) Unit check on WhatsAppInteractiveUiManager without verifyDeliveryAck:
    // relayMessage resolving MUST NOT claim confirmedSent=true or server_ack_received=true
    const harness = createInteractiveHarnessSocket({ autoEmitAckMode: 'NONE' });
    const uiMgr = new WhatsAppInteractiveUiManager({
      assetConfigManager: new AssetConfigManager({ sharedRootDir: dir }),
      logger: new StructuredBotLogger(100),
    });

    const unverifiedOutcome = await uiMgr.sendInteractiveOrFallback(
      harness.sock,
      'proof-bot',
      '628555111222@s.whatsapp.net',
      {
        title: 'Test Card',
        bodyText: 'Body text',
        preferNativeInteractive: true,
        buttons: [{ id: '#ping', displayText: 'Ping' }],
      }
    );
    assert.equal(unverifiedOutcome.deliveryMode, 'NATIVE_INTERACTIVE');
    assert.equal(unverifiedOutcome.payload_built, true);
    assert.equal(unverifiedOutcome.relay_attempted, true);
    assert.equal(unverifiedOutcome.relay_completed, true);
    assert.equal(unverifiedOutcome.server_ack_received, false);
    assert.equal(unverifiedOutcome.real_client_render_verified, false);
    assert.equal(
      unverifiedOutcome.confirmedSent,
      false,
      'relayMessage() resolving alone MUST NEVER set confirmedSent=true'
    );
    assert.equal(unverifiedOutcome.delivery_status, 'NATIVE_RELAYED_UNVERIFIED_DELIVERY');

    // 2) Runtime with nativeInteractiveEnabled=true + relay resolves WITHOUT ACK -> single TEXT_FALLBACK
    seedRegisteredCreds(dir, '628111000777');
    rt = new WhatsAppBotRuntime(dir, {
      botId: 'ack-runtime',
      networkConnectivityProbe: async () => true,
      createSocket: () => harness.sock,
      interactiveAckTimeoutMs: 60,
    });
    rt.updateConfig({ accessMode: 'PUBLIC', nativeInteractiveEnabled: true });
    await rt.startBot();
    harness.emitConnected();
    await new Promise((r) => setTimeout(r, 50));
    harness.relayedMessages.length = 0;
    harness.sentMessages.length = 0;

    const privateJid = '628555222333@s.whatsapp.net';
    harness.emitUpsert([
      {
        key: { remoteJid: privateJid, id: 'NO_ACK_MENU', fromMe: false },
        pushName: 'NoAckUser',
        messageTimestamp: 1765400201,
        message: { conversation: '#menu' },
      },
    ]);
    assert.equal(await waitFor(() => harness.sentMessages.length >= 1), true);
    await new Promise((r) => setTimeout(r, 60));

    assert.equal(harness.relayedMessages.length, 1);
    assert.equal(harness.sentMessages.length, 1, 'Must send fallback ONCE when relay has no ACK');
    assert.equal(harness.sentMessages[0].payload.image, undefined);
    assert.ok(String(harness.sentMessages[0].payload.text ?? '').includes('WA AGENT'));

    const logsNoAck = rt.getLogs().map((l) => l.message).join('\n');
    assert.match(logsNoAck, /NATIVE_DELIVERY_UNCONFIRMED_FALLBACK_SENT/);
    assert.match(logsNoAck, /real_client_render_verified=false/);

    // 3) Server NACK (e.g. 479 smax-invalid) -> immediate single TEXT_FALLBACK
    harness.relayedMessages.length = 0;
    harness.sentMessages.length = 0;
    harness.setAckMode('ERROR_479');
    harness.emitUpsert([
      {
        key: { remoteJid: privateJid, id: 'NACK_479_MENU', fromMe: false },
        pushName: 'NackUser',
        messageTimestamp: 1765400202,
        message: { conversation: '#fitur' },
      },
    ]);
    assert.equal(await waitFor(() => harness.sentMessages.length >= 1), true);
    await new Promise((r) => setTimeout(r, 40));
    assert.equal(harness.sentMessages.length, 1);
    const nackLogs = rt.getLogs().map((l) => l.message).join('\n');
    assert.match(nackLogs, /server_nack_479/);

    // 4) SERVER_ACK alone without DELIVERY_ACK falls back cleanly; real DELIVERY_ACK confirms without fallback
    harness.relayedMessages.length = 0;
    harness.sentMessages.length = 0;
    harness.setAckMode('SERVER_ACK');
    harness.emitUpsert([
      {
        key: { remoteJid: privateJid, id: 'SERVER_ACK_ONLY_MENU', fromMe: false },
        pushName: 'ServerAckUser',
        messageTimestamp: 1765400203,
        message: { conversation: '#menu' },
      },
    ]);
    assert.equal(await waitFor(() => harness.sentMessages.length >= 1), true);
    const serverAckOnlyLogs = rt.getLogs().map((l) => l.message).join('\n');
    assert.match(serverAckOnlyLogs, /server_ack_without_delivery_proof/);

    harness.relayedMessages.length = 0;
    harness.sentMessages.length = 0;
    harness.setAckMode('DELIVERY_ACK');
    harness.emitUpsert([
      {
        key: { remoteJid: privateJid, id: 'WITH_DELIVERY_ACK_MENU', fromMe: false },
        pushName: 'AckUser',
        messageTimestamp: 1765400204,
        message: { conversation: '#menu' },
      },
    ]);
    assert.equal(await waitFor(() => harness.relayedMessages.length >= 1), true);
    await new Promise((r) => setTimeout(r, 80));
    assert.equal(harness.sentMessages.length, 0, 'Must NOT send fallback when DELIVERY_ACK succeeded');
    const ackLogs = rt.getLogs().map((l) => l.message).join('\n');
    assert.match(ackLogs, /delivery_ack_received=true/);
    assert.match(ackLogs, /delivery_status=NATIVE_DELIVERY_ACKED_RENDER_UNVERIFIED/);
    assert.match(ackLogs, /real_client_render_verified=false/);
  } finally {
    if (rt) await rt.shutdown();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

// =============================================================================
// 4. RELAY FAILURE, RELAY TIMEOUT, INVALID COMBINATIONS & SINGLE-SHOT FALLBACK
// =============================================================================

test('Relay failure, relay timeout, invalid button combinations, and strict single-shot fallback deduplication', async () => {
  const dir = makeTempDir('cuyara-native-fallback-');
  let rt: WhatsAppBotRuntime | null = null;
  try {
    seedRegisteredCreds(dir, '628111000777');
    const harness = createInteractiveHarnessSocket({
      botPhone: '628111000777',
      failRelayWith: new Error('Relay rejected token=SECRET_SHOULD_REDACT'),
    });

    rt = new WhatsAppBotRuntime(dir, {
      botId: 'native-fb-rt',
      networkConnectivityProbe: async () => true,
      createSocket: () => harness.sock,
      interactiveAckTimeoutMs: 50,
    });
    rt.updateConfig({ accessMode: 'PUBLIC', nativeInteractiveEnabled: true });
    await rt.startBot();
    harness.emitConnected();
    await new Promise((r) => setTimeout(r, 50));
    harness.relayedMessages.length = 0;
    harness.sentMessages.length = 0;
    const baseOut = rt.getInfo().stats.messagesOut ?? 0;

    const userJid = '628555999000@s.whatsapp.net';

    // 1) Relay error -> falls back cleanly ONCE + redacts token secret
    harness.emitUpsert([
      {
        key: { remoteJid: userJid, id: 'FB_ERR_1', fromMe: false },
        pushName: 'FallbackUser',
        messageTimestamp: 1765400020,
        message: { conversation: '#menu' },
      },
    ]);
    assert.equal(await waitFor(() => harness.sentMessages.length >= 1), true);
    await new Promise((r) => setTimeout(r, 60));
    assert.equal(harness.sentMessages.length, 1, 'Fallback must send exactly ONE message');
    assert.equal(rt.getInfo().stats.messagesOut, baseOut + 1);
    const warnLogs = rt.getLogs().map((l) => l.message).join('\n');
    assert.equal(warnLogs.includes('SECRET_SHOULD_REDACT'), false);

    // 2) Relay timeout -> falls back ONCE cleanly
    harness.setFailRelay(null);
    harness.setHangRelayMs(250);
    harness.sentMessages.length = 0;
    const uiMgr = new WhatsAppInteractiveUiManager({
      assetConfigManager: new AssetConfigManager({ sharedRootDir: dir }),
      logger: new StructuredBotLogger(50),
    });
    const timeoutOutcome = await uiMgr.sendInteractiveOrFallback(
      harness.sock,
      'timeout-bot',
      userJid,
      {
        title: 'Timeout Test',
        bodyText: 'Body',
        assetKey: 'CUYARA_MENU_BANNER_URL',
        preferNativeInteractive: true,
        buttons: [{ id: '#ping', displayText: 'Ping' }],
      },
      { relayTimeoutMs: 55 }
    );
    assert.equal(timeoutOutcome.deliveryMode, 'CAPTURED_IMAGE_FALLBACK');
    assert.equal(timeoutOutcome.payload_built, true);
    assert.equal(timeoutOutcome.relay_attempted, true);
    assert.equal(timeoutOutcome.relay_completed, false);
    assert.equal(timeoutOutcome.server_ack_received, false);
    assert.equal(timeoutOutcome.confirmedSent, true);
    assert.equal(harness.sentMessages.length, 1);

    // Wait for the background hung relay promise from step 2 to settle before step 3/4 assertions
    await new Promise((r) => setTimeout(r, 280));
    // 3) Invalid button combinations rejected before relay -> single fallback without calling relay
    harness.setHangRelayMs(0);
    harness.relayedMessages.length = 0;
    harness.sentMessages.length = 0;
    const invalidMixOutcome = await uiMgr.sendInteractiveOrFallback(
      harness.sock,
      'invalid-combo-bot',
      userJid,
      {
        title: 'Mixed Card',
        bodyText: 'Body',
        preferNativeInteractive: true,
        sections: [{ title: 'Sec', rows: [{ id: '#ping', title: 'Ping' }] }],
        buttons: [{ id: '#menu', displayText: 'Menu' }],
      },
      { strictNativeCompatibility: true }
    );
    assert.equal(harness.relayedMessages.length, 0, 'Invalid combo must NOT call relayMessage');
    assert.equal(invalidMixOutcome.payload_built, false);
    assert.equal(invalidMixOutcome.relay_attempted, false);
    assert.equal(invalidMixOutcome.deliveryMode, 'TEXT_FALLBACK');
    assert.equal(harness.sentMessages.length, 1);

    assert.throws(
      () =>
        validateNativeFlowButtonCombination([
          { type: 'single_select', title: 'S1', sections: [{ title: 'A', rows: [{ id: '#a', title: 'A' }] }] },
          { type: 'single_select', title: 'S2', sections: [{ title: 'B', rows: [{ id: '#b', title: 'B' }] }] },
        ]),
      InteractiveValidationError
    );

    assert.throws(
      () =>
        buildNativeInteractiveMessageContent({
          title: 'Too Many',
          bodyText: 'Too many buttons',
          buttons: Array.from({ length: 11 }, (_, i) => ({
            type: 'quick_reply' as const,
            displayText: `Btn ${i}`,
            id: `#btn_${i}`,
          })),
        }),
      InteractiveValidationError
    );

    // 4) Upload failure degrades headerMedia cleanly
    harness.setFailUpload(true);
    harness.relayedMessages.length = 0;
    const mediaDegraded = await sendNativeInteractiveMessage(
      harness.sock,
      userJid,
      {
        title: 'Header Degraded',
        bodyText: 'Body text',
        buttons: [{ type: 'quick_reply', displayText: 'Menu', id: '#menu' }],
      },
      {
        mediaBuf: { buffer: Buffer.from([1, 2, 3]), mimeType: 'image/jpeg' },
      }
    );
    assert.ok(mediaDegraded.messageId);
    assert.equal(harness.relayedMessages.length, 1);
    const degradedNorm = normalizeMessageContent(harness.relayedMessages[0].message);
    assert.equal(degradedNorm?.interactiveMessage?.header?.hasMediaAttachment, false);
  } finally {
    if (rt) await rt.shutdown();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

// =============================================================================
// 5. CLICK MAPPING + PRIVATE CHAT & GROUP COMPATIBILITY + OFFICIAL PRESERVATION
// =============================================================================

test('Interactive clicks & numbered replies map to commands in private and group chats, preserving Baileys 7.0.2 & 9 channels', async () => {
  const dir = makeTempDir('cuyara-native-clicks-');
  let rt: WhatsAppBotRuntime | null = null;
  try {
    seedRegisteredCreds(dir, '628111000777');
    const harness = createInteractiveHarnessSocket({
      botPhone: '628111000777',
      autoEmitAckMode: 'RECEIPT',
    });

    rt = new WhatsAppBotRuntime(dir, {
      botId: 'native-click-rt',
      networkConnectivityProbe: async () => true,
      createSocket: () => harness.sock,
      interactiveAckTimeoutMs: 80,
    });
    rt.updateConfig({ accessMode: 'PUBLIC', nativeInteractiveEnabled: true });
    await rt.startBot();
    harness.emitConnected();
    await new Promise((r) => setTimeout(r, 40));
    harness.relayedMessages.length = 0;
    harness.sentMessages.length = 0;

    const privateJid = '628555222444@s.whatsapp.net';
    const lidJid = '9988776655@lid';
    const groupJid = '120363000999888@g.us';

    // 1) Click single_select category (#menu media) in private chat
    harness.emitUpsert([
      {
        key: { remoteJid: privateJid, id: 'CLICK_SINGLE_1', fromMe: false },
        pushName: 'Clicker',
        messageTimestamp: 1765400010,
        message: {
          interactiveResponseMessage: {
            body: { text: 'Media, Stiker & Dokumen' },
            nativeFlowResponseMessage: {
              name: 'single_select',
              paramsJson: JSON.stringify({
                id: '#menu media',
                display_text: 'Media, Stiker & Dokumen',
              }),
            },
          },
        },
      },
    ]);
    assert.equal(await waitFor(() => harness.relayedMessages.length >= 1), true);
    await new Promise((r) => setTimeout(r, 40));
    const mediaSubmenu = normalizeMessageContent(harness.relayedMessages[0].message);
    assert.match(mediaSubmenu?.interactiveMessage?.header?.title ?? '', /MEDIA, STIKER/i);
    assert.deepEqual(
      (harness.relayedMessages[0].additionalNodes ?? []).map((n) => n.tag),
      ['biz']
    );
    assert.equal(harness.sentMessages.length, 0);

    // 2) Click quick_reply in Group Chat (@g.us) -> group additionalNodes omits <bot>
    harness.emitUpsert([
      {
        key: {
          remoteJid: groupJid,
          participant: '628555222444@s.whatsapp.net',
          id: 'CLICK_GROUP_FITUR',
          fromMe: false,
        },
        pushName: 'GroupMember',
        messageTimestamp: 1765400011,
        message: {
          interactiveResponseMessage: {
            body: { text: 'Semua Fitur' },
            nativeFlowResponseMessage: {
              name: 'quick_reply',
              paramsJson: JSON.stringify({ id: '#fitur', displayText: 'Semua Fitur' }),
            },
          },
        },
      },
    ]);
    assert.equal(await waitFor(() => harness.relayedMessages.length >= 2), true);
    await new Promise((r) => setTimeout(r, 40));
    const groupRelay = harness.relayedMessages[1];
    assert.equal(groupRelay.jid, groupJid);
    assert.deepEqual(
      (groupRelay.additionalNodes ?? []).map((n) => n.tag),
      ['biz']
    );

    // 3) Numbered reply ("1") in @lid private chat after menu maps to first row (#menu media)
    harness.setAckMode('NONE'); // No ACK -> fallback sends once & registers numbered menu session
    harness.sentMessages.length = 0;
    harness.emitUpsert([
      {
        key: { remoteJid: lidJid, id: 'LID_MENU_REQ', fromMe: false },
        pushName: 'LidUser',
        messageTimestamp: 1765400012,
        message: { conversation: '#menu' },
      },
    ]);
    assert.equal(await waitFor(() => harness.sentMessages.length >= 1), true);
    harness.emitUpsert([
      {
        key: { remoteJid: lidJid, id: 'LID_NUM_1', fromMe: false },
        pushName: 'LidUser',
        messageTimestamp: 1765400013,
        message: { conversation: '1' },
      },
    ]);
    assert.equal(await waitFor(() => harness.sentMessages.length >= 2), true);
    assert.match(String(harness.sentMessages[1].payload.text ?? ''), /MEDIA, STIKER/i);

    // 4) buttonsResponseMessage & deviceSentMessage extraction
    harness.emitUpsert([
      {
        key: {
          remoteJid: groupJid,
          participant: '628555222444@s.whatsapp.net',
          id: 'CLICK_PING_BTN',
          fromMe: false,
        },
        pushName: 'GroupMember',
        messageTimestamp: 1765400014,
        message: {
          buttonsResponseMessage: {
            selectedButtonId: '#ping',
            selectedDisplayText: 'Cek Ping',
          },
        },
      },
    ]);
    assert.equal(await waitFor(() => harness.sentMessages.length >= 3), true);
    assert.match(String(harness.sentMessages[2].payload.text ?? ''), /pong!/i);

    const multiDeviceExtracted = extractInteractiveSelection({
      deviceSentMessage: {
        destinationJid: privateJid,
        message: {
          interactiveResponseMessage: {
            body: { text: 'Donasi / QRIS' },
            nativeFlowResponseMessage: {
              name: 'quick_reply',
              paramsJson: JSON.stringify({ selected_row_id: '#donasi' }),
            },
          },
        },
      },
    });
    assert.equal(multiDeviceExtracted?.selectedId, '#donasi');

    // 5) Preservation checks
    assert.equal(buildInteractiveNodes('120363000111@g.us').length, 1);
    assert.equal(buildInteractiveNodes('628123456@lid').length, 1);
    assert.equal(buildInteractiveNodes('628123456@lid', { includeBotNode: true }).length, 2);
    assert.equal(AUTO_FOLLOW_CHANNELS.length, 9);
    const pkgJson = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), 'package.json'), 'utf8')) as {
      dependencies?: Record<string, string>;
    };
    assert.equal(pkgJson.dependencies?.['@whiskeysockets/baileys'], '7.0.2');
  } finally {
    if (rt) await rt.shutdown();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
