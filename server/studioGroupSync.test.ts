import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import type { WAMessage } from '@whiskeysockets/baileys';
import { ConfigManager } from './configManager.ts';
import { ContactManager } from './contactManager.ts';
import { StructuredBotLogger } from './logger.ts';
import { StudioArchiveStore } from './studioArchive.ts';

function makeStore() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wa-agent-group-studio-'));
  const configManager = new ConfigManager(dir);
  const contactManager = new ContactManager(dir);
  contactManager.upsertFromBaileys([
    { id: '628111111111@s.whatsapp.net', name: 'Budi Santoso' },
    { id: '628222222222@s.whatsapp.net', name: 'Siti Rahma' },
  ]);
  const logger = new StructuredBotLogger(200, { botId: 'group-bot', botLabel: 'WA AGENT Group Test' });
  const store = new StudioArchiveStore(dir, configManager, contactManager, logger, {
    botId: 'group-bot',
    getGroupSubject: (jid) => store.getGroupSubject(jid),
    mediaDownloadRetryDelayMs: 5,
    mediaDownloadMaxAttempts: 2,
  });
  return {
    dir,
    configManager,
    contactManager,
    logger,
    store,
    cleanup: () => {
      store.dispose();
      fs.rmSync(dir, { recursive: true, force: true });
    },
  };
}

test('Group Studio persists metadata, isolates multi-group messages, attributes top-level participant on HISTORY_SYNC, and searches sender/JID', () => {
  const h = makeStore();
  try {
    const groupA = '120363111111111111@g.us';
    const groupB = '120363222222222222@g.us';
    const personal = '628111111111@s.whatsapp.net';

    h.store.upsertGroupMetadata({
      groupJid: groupA,
      subject: 'Tim Operasional Alpha',
      description: 'Koordinasi harian proyek alpha',
      participants: [
        { id: '628111111111@s.whatsapp.net', admin: 'superadmin' },
        { id: '628222222222@s.whatsapp.net', admin: 'admin' },
        { id: '628333333333@s.whatsapp.net', admin: null },
      ],
    });
    h.store.upsertGroupMetadata({
      groupJid: groupB,
      subject: 'Komunitas Beta',
      participants: [{ id: '628333333333@s.whatsapp.net', admin: 'superadmin' }],
    });

    // HISTORY_SYNC group message with top-level `participant` (not inside key)
    const syncedGroupMsg = {
      key: { remoteJid: groupA, id: 'G_SYNC_1', fromMe: false },
      participant: '628222222222@s.whatsapp.net',
      messageTimestamp: 1700000100,
      message: { conversation: 'Laporan shift pagi siap' },
    } as WAMessage & { participant?: string };
    const recA1 = h.store.archiveMessage(syncedGroupMsg, undefined, { sourceType: 'HISTORY_SYNC' });
    assert.ok(recA1);
    assert.equal(recA1.senderName, 'Siti Rahma');
    assert.equal(recA1.participantJid, '628222222222@s.whatsapp.net');

    // Outgoing group message from account owner
    h.store.archiveMessage({
      key: { remoteJid: groupA, id: 'G_OUT_1', fromMe: true },
      messageTimestamp: 1700000200,
      message: { conversation: 'Terima kasih tim' },
    });

    // Message in Group B must NOT mix with Group A
    h.store.archiveMessage({
      key: { remoteJid: groupB, id: 'G_B_1', fromMe: false, participant: '628333333333@s.whatsapp.net' },
      pushName: 'Raka',
      messageTimestamp: 1700000300,
      message: { conversation: 'Diskusi beta' },
    });

    // Personal chat message
    h.store.archiveMessage({
      key: { remoteJid: personal, id: 'P_1', fromMe: false },
      messageTimestamp: 1700000400,
      message: { conversation: 'Halo pribadi' },
    });

    // System event in Group A (deduplicated)
    h.store.archiveSystemMessage(groupA, '628444444444 bergabung ke grup.', 'add_1700000250_628444444444', 1700000250000);
    h.store.archiveSystemMessage(groupA, '628444444444 bergabung ke grup.', 'add_1700000250_628444444444', 1700000250000);

    // Filter GROUP
    const groupList = h.store.getConversations({ category: 'GROUP' });
    assert.equal(groupList.conversations.length, 2);
    const alphaSummary = groupList.conversations.find((c) => c.chatId === groupA);
    assert.ok(alphaSummary);
    assert.equal(alphaSummary.displayName, 'Tim Operasional Alpha');
    assert.equal(alphaSummary.groupSize, 3);
    assert.equal(alphaSummary.groupDescription, 'Koordinasi harian proyek alpha');
    assert.equal(alphaSummary.messageCount, 3); // 2 msgs + 1 deduped system event

    // Filter PERSONAL
    const personalList = h.store.getConversations({ category: 'PERSONAL' });
    assert.equal(personalList.conversations.length, 1);
    assert.equal(personalList.conversations[0].chatId, personal);

    // Detail view includes participants with roles
    const alphaMsgs = h.store.getMessages(groupA, { limit: 20 });
    assert.equal(alphaMsgs.messages.length, 3);
    assert.equal(alphaMsgs.conversation?.groupParticipants?.length, 3);
    assert.equal(alphaMsgs.conversation?.groupParticipants?.[0].role, 'OWNER');
    assert.equal(alphaMsgs.conversation?.groupParticipants?.[1].role, 'ADMIN');
    assert.equal(alphaMsgs.messages.some((m) => m.isSystem && m.textContent.includes('bergabung')), true);
    // Group B message never leaks into Group A
    assert.equal(alphaMsgs.messages.some((m) => m.messageId === 'G_B_1'), false);

    // Search by group member senderName, group JID, and description
    assert.equal(h.store.getConversations({ search: 'Siti Rahma' }).conversations[0]?.chatId, groupA);
    assert.equal(h.store.getConversations({ search: groupB }).conversations[0]?.chatId, groupB);
    assert.equal(h.store.getConversations({ search: 'proyek alpha' }).conversations[0]?.chatId, groupA);

    // Persist & reload verification
    h.store.flush();
    const reloaded = new StudioArchiveStore(h.dir, h.configManager, h.contactManager, h.logger, {
      botId: 'group-bot',
    });
    try {
      const reloadedAlpha = reloaded.getMessages(groupA, { limit: 20 });
      assert.equal(reloadedAlpha.conversation?.displayName, 'Tim Operasional Alpha');
      assert.equal(reloadedAlpha.conversation?.groupParticipants?.length, 3);
      assert.equal(reloadedAlpha.messages.length, 3);
      assert.equal(reloadedAlpha.messages[0].senderName, 'Siti Rahma');
    } finally {
      reloaded.dispose();
    }
  } finally {
    h.cleanup();
  }
});

test('Group media archive downloads automatically with SHA-256 deduplication and counts archivedMediaCount', async () => {
  const h = makeStore();
  try {
    const groupA = '120363999999999999@g.us';
    const pngBytes = Buffer.from(
      '89504e470d0a1a0a0000000d4948445200000001000000010802000000907753de0000000c4944415408d763f8ffff3f0005fe02fea7d6460b0000000049454e44ae426082',
      'hex'
    );

    const imgMsg1: WAMessage = {
      key: { remoteJid: groupA, id: 'G_IMG_1', fromMe: false, participant: '628111111111@s.whatsapp.net' },
      messageTimestamp: 1700001000,
      message: {
        imageMessage: {
          mimetype: 'image/png',
          caption: 'Foto grup 1',
          mediaKey: new Uint8Array(32).fill(1),
          directPath: '/v/t62/test1',
        },
      },
    };
    const imgMsg2: WAMessage = {
      key: { remoteJid: groupA, id: 'G_IMG_2', fromMe: false, participant: '628222222222@s.whatsapp.net' },
      messageTimestamp: 1700001010,
      message: {
        imageMessage: {
          mimetype: 'image/png',
          caption: 'Foto grup identik',
          mediaKey: new Uint8Array(32).fill(2),
          directPath: '/v/t62/test2',
        },
      },
    };

    h.store.archiveMessage(imgMsg1);
    h.store.archiveMessage(imgMsg2);
    h.store.enqueueMediaArchive(imgMsg1, async () => pngBytes);
    h.store.enqueueMediaArchive(imgMsg2, async () => pngBytes);
    await h.store.waitForPendingMediaDownloads();

    const convs = h.store.getConversations({ category: 'GROUP' });
    assert.equal(convs.conversations.length, 1);
    assert.equal(convs.conversations[0].archivedMediaCount, 2);

    const msgs = h.store.getMessages(groupA, { limit: 10 });
    assert.equal(msgs.messages[0].mediaAvailability, 'AVAILABLE');
    assert.equal(msgs.messages[1].mediaAvailability, 'AVAILABLE');
    assert.equal(msgs.messages[0].mediaSha256, msgs.messages[1].mediaSha256);
    assert.equal(msgs.messages[0].mediaLocalPath, msgs.messages[1].mediaLocalPath);
  } finally {
    h.cleanup();
  }
});
