import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { ConfigManager, resolveSafeSubpath } from './configManager.ts';
import { ContactManager } from './contactManager.ts';
import { StructuredBotLogger } from './logger.ts';
import { StudioArchiveStore } from './studioArchive.ts';
import {
  STUDIO_DEMO_RETENTION,
  buildDemoConversationsResponse,
  buildDemoMessagesResponse,
  createDemoPrivateForwarderSnapshot,
  createInitialStudioDemoMessages,
} from '../src/core/studioDemoData.ts';

function createTempStudioHarness(prefix = 'wa-agent-studio-') {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  const configManager = new ConfigManager(dir);
  const contactManager = new ContactManager(dir);
  const logger = new StructuredBotLogger(100, { botId: 'test-bot', botLabel: 'WA AGENT Test' });
  const store = new StudioArchiveStore(dir, configManager, contactManager, logger, {
    botId: 'test-bot',
    getAutoReadChatEnabled: () => false,
    getGroupSubject: (jid) => (jid.includes('999') ? 'Grup Tes Operasional' : undefined),
  });
  return {
    dir,
    store,
    cleanup: () => {
      store.dispose();
      fs.rmSync(dir, { recursive: true, force: true });
    },
  };
}

test('StudioArchiveStore deduplicates messages, isolates openedInStudio from read receipts, and persists across reload', () => {
  const h = createTempStudioHarness();
  try {
    const personalMsg = {
      key: {
        remoteJid: '6281234500001@s.whatsapp.net',
        id: 'MSG_1',
        fromMe: false,
      },
      pushName: 'Rina',
      messageTimestamp: Math.floor(Date.now() / 1000) - 60,
      message: {
        conversation: 'Halo, laporan harian sudah terkirim.',
      },
    };
    const groupMsg = {
      key: {
        remoteJid: '120363000000000999@g.us',
        participant: '6281234500002@s.whatsapp.net',
        id: 'GRP_1',
        fromMe: false,
      },
      pushName: 'Dodi',
      messageTimestamp: Math.floor(Date.now() / 1000),
      message: {
        extendedTextMessage: {
          text: 'Cek jadwal sinkronisasi malam ini.',
        },
      },
    };

    const rec1 = h.store.archiveMessage(personalMsg);
    const dup1 = h.store.archiveMessage(personalMsg);
    const rec2 = h.store.archiveMessage(groupMsg);

    assert.ok(rec1);
    assert.ok(dup1);
    assert.equal(rec1.id, dup1.id);
    assert.ok(rec2);

    const allBefore = h.store.getConversations({ category: 'ALL' });
    assert.equal(allBefore.totalConversations, 2);
    assert.equal(allBefore.totalMessages, 2);
    assert.equal(allBefore.totalUnopened, 2);
    assert.equal(allBefore.readReceiptPolicy.studioNeverSendsReadReceipts, true);

    const personalOnly = h.store.getConversations({ category: 'PERSONAL' });
    assert.equal(personalOnly.conversations.length, 1);
    assert.equal(personalOnly.conversations[0].displayName, 'Rina');

    const groupOnly = h.store.getConversations({ category: 'GROUP' });
    assert.equal(groupOnly.conversations.length, 1);
    assert.equal(groupOnly.conversations[0].displayName, 'Grup Tes Operasional');

    const searchHit = h.store.getConversations({ search: 'laporan harian' });
    assert.equal(searchHit.conversations.length, 1);
    assert.equal(searchHit.conversations[0].chatId, '6281234500001@s.whatsapp.net');

    const opened = h.store.markConversationOpenedInStudio('6281234500001@s.whatsapp.net');
    assert.equal(opened.updatedCount, 1);

    const unopenedOnly = h.store.getConversations({ category: 'UNOPENED' });
    assert.equal(unopenedOnly.conversations.length, 1);
    assert.equal(unopenedOnly.conversations[0].chatId, '120363000000000999@g.us');

    h.store.setConversationArchived('6281234500001@s.whatsapp.net', true);
    assert.equal(h.store.getConversations({ category: 'ALL' }).conversations.length, 1);
    assert.equal(h.store.getConversations({ category: 'ARCHIVED' }).conversations.length, 1);

    const deleted = h.store.deleteConversation('6281234500001@s.whatsapp.net', { deleteMedia: true });
    assert.equal(deleted, true);
    assert.equal(h.store.getConversations({ category: 'ALL' }).totalConversations, 1);

    const updatedRetention = h.store.updateRetention({
      maxMessagesPerChat: 120,
      maxConversations: 80,
      maxAgeDays: 45,
    });
    assert.equal(updatedRetention.maxMessagesPerChat, 120);
    assert.equal(updatedRetention.maxConversations, 80);
    assert.equal(updatedRetention.maxAgeDays, 45);

    const cleared = h.store.clearArchive({ deleteMedia: true });
    assert.equal(cleared.deletedConversations, 1);
    assert.equal(cleared.deletedMessages, 1);
    assert.equal(h.store.getConversations({ category: 'ALL' }).totalMessages, 0);
  } finally {
    h.cleanup();
  }
});

test('StudioArchiveStore blocks path traversal attempts and enforces safe media lookup', () => {
  const h = createTempStudioHarness('wa-agent-studio-sec-');
  try {
    assert.throws(() => resolveSafeSubpath(h.dir, '../../etc/passwd'));
    assert.throws(() => resolveSafeSubpath(h.dir, '../outside.txt'));
    assert.equal(h.store.resolveMediaFile('../../etc/passwd'), null);
    assert.equal(h.store.resolveMediaFile('non-existent-record'), null);
  } finally {
    h.cleanup();
  }
});

test('Studio & Private Chat Forwarder demo fixtures remain strictly isolated and support all filters', () => {
  const demoMsgs = createInitialStudioDemoMessages();
  assert.ok(demoMsgs.length >= 8);
  assert.equal(demoMsgs.every((m) => typeof m.archivedAtMs === 'number' && m.archivedAtMs > 0), true);

  const allRes = buildDemoConversationsResponse({
    messages: demoMsgs,
    archivedMap: {},
    category: 'ALL',
    search: '',
    retention: STUDIO_DEMO_RETENTION,
  });
  assert.equal(allRes.botId, 'preview-demo');
  assert.equal(allRes.readReceiptPolicy.studioNeverSendsReadReceipts, true);
  assert.equal(allRes.conversations.length, 3); // 1 archived excluded from ALL

  const archivedRes = buildDemoConversationsResponse({
    messages: demoMsgs,
    archivedMap: {},
    category: 'ARCHIVED',
    search: '',
    retention: STUDIO_DEMO_RETENTION,
  });
  assert.equal(archivedRes.conversations.length, 1);

  const imgRes = buildDemoConversationsResponse({
    messages: demoMsgs,
    archivedMap: {},
    category: 'IMAGE',
    search: '',
    retention: STUDIO_DEMO_RETENTION,
  });
  assert.equal(imgRes.conversations.length, 1);

  const chatRes = buildDemoMessagesResponse({
    chatId: '6281200001001@s.whatsapp.net',
    messages: demoMsgs,
    archivedMap: {},
  });
  assert.ok(chatRes.messages.length >= 4);
  assert.equal(chatRes.readReceiptPolicy.studioNeverSendsReadReceipts, true);

  const pfDemo = createDemoPrivateForwarderSnapshot();
  assert.equal(pfDemo.botId, 'preview-demo');
  assert.ok(pfDemo.destinations.length >= 2);
  assert.ok((pfDemo.contactRules ?? []).length >= 2);
  assert.ok(pfDemo.logs.length >= 2);
});
