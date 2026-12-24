import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import zlib from 'node:zlib';
import type { WAMessage } from '@whiskeysockets/baileys';
import { ConfigManager } from './configManager.ts';
import { ContactManager } from './contactManager.ts';
import { StructuredBotLogger } from './logger.ts';
import { StudioArchiveStore } from './studioArchive.ts';

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    c ^= buf[i];
    for (let k = 0; k < 8; k += 1) {
      c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function buildRealPng(targetBytes: number, seedByte = 0x41): Buffer {
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(2, 0);
  ihdr.writeUInt32BE(2, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  const idat = pngChunk(
    'IDAT',
    zlib.deflateSync(Buffer.from([0, 255, 0, 0, 0, 255, 0, 0, 0, 0, 255, 255, 255, 255]))
  );
  const iend = pngChunk('IEND', Buffer.alloc(0));
  const ihdrChunk = pngChunk('IHDR', ihdr);
  const baseLen = signature.length + ihdrChunk.length + idat.length + iend.length;
  const key = Buffer.from('Comment\0', 'ascii');
  const fillLen = targetBytes - baseLen - 12 - key.length;
  assert.ok(fillLen > 0, 'targetBytes must be large enough');
  const tExt = pngChunk('tEXt', Buffer.concat([key, Buffer.alloc(fillLen, seedByte)]));
  const out = Buffer.concat([signature, ihdrChunk, tExt, idat, iend]);
  assert.equal(out.length, targetBytes);
  return out;
}

function createConsentHarness(budgetBytes: number) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wa-agent-consent-'));
  const configManager = new ConfigManager(dir);
  const contactManager = new ContactManager(dir);
  const logger = new StructuredBotLogger(200, { botId: 'consent-bot', botLabel: 'WA AGENT Consent' });
  const makeStore = () =>
    new StudioArchiveStore(dir, configManager, contactManager, logger, {
      botId: 'consent-bot',
      mediaStorageBudgetBytesOverride: budgetBytes,
      mediaDownloadMaxAttempts: 1,
      mediaDownloadRetryDelayMs: 0,
      getGroupSubject: () => 'Grup Audit Retensi',
    });
  const store = makeStore();
  return {
    dir,
    configManager,
    contactManager,
    logger,
    store,
    makeStore,
    cleanup: () => {
      store.dispose();
      fs.rmSync(dir, { recursive: true, force: true });
    },
  };
}

const NOW_SEC = Math.floor(Date.now() / 1000) - 120;

test('Storage capacity triggers NEAR_LIMIT & FULL warnings without deleting ANY existing media', async () => {
  // Budget = 10,000 bytes; 2 blobs of 4,500 bytes = 9,000 (90% -> NEAR_LIMIT); 3rd blob of 4,500 overflows -> FULL
  const h = createConsentHarness(10_000);
  try {
    const chatId = '628111222333@s.whatsapp.net';
    const png1 = buildRealPng(4_500, 0x41);
    const png2 = buildRealPng(4_500, 0x42);
    const png3 = buildRealPng(4_500, 0x43);

    const makeImg = (id: string, tsOffset: number, caption: string): WAMessage => ({
      key: { remoteJid: chatId, id, fromMe: false },
      pushName: 'Nadia',
      messageTimestamp: NOW_SEC + tsOffset,
      message: {
        imageMessage: {
          mimetype: 'image/png',
          caption,
          mediaKey: new Uint8Array([1, 2, 3]),
        },
      },
    });

    const m1 = makeImg('IMG_1', 1, 'Foto pertama');
    h.store.archiveMessage(m1);
    h.store.enqueueMediaArchive(m1, async () => png1);
    await h.store.waitForPendingMediaDownloads();
    assert.equal(h.store.getMediaStorageStats().warning.level, 'NONE');

    const m2 = makeImg('IMG_2', 2, 'Foto kedua');
    h.store.archiveMessage(m2);
    h.store.enqueueMediaArchive(m2, async () => png2);
    await h.store.waitForPendingMediaDownloads();
    const after2 = h.store.getMediaStorageStats();
    assert.equal(after2.warning.level, 'NEAR_LIMIT');
    assert.equal(after2.savedCount, 2);
    assert.equal(after2.usedBytes, 9_000);

    // Overflowing 3rd image MUST be skipped without deleting IMG_1 or IMG_2
    const m3 = makeImg('IMG_3', 3, 'Foto ketiga overflow');
    h.store.archiveMessage(m3);
    h.store.enqueueMediaArchive(m3, async () => png3);
    await h.store.waitForPendingMediaDownloads();

    const after3 = h.store.getMediaStorageStats();
    assert.equal(after3.warning.level, 'FULL');
    assert.equal(after3.savedCount, 2);
    assert.equal(after3.usedBytes, 9_000);
    assert.equal(after3.cleanupPreview.candidateCount, 2);
    assert.equal(after3.cleanupPreview.estimatedBytesFreed, 9_000);
    assert.equal(after3.cleanupPreview.items[0].messageId, 'IMG_1'); // oldest first

    const msgs = h.store.getMessages(chatId).messages;
    const r1 = msgs.find((m) => m.messageId === 'IMG_1')!;
    const r2 = msgs.find((m) => m.messageId === 'IMG_2')!;
    const r3 = msgs.find((m) => m.messageId === 'IMG_3')!;
    assert.equal(r1.mediaAvailability, 'AVAILABLE');
    assert.equal(r2.mediaAvailability, 'AVAILABLE');
    assert.ok(h.store.resolveMediaFile(r1.id));
    assert.ok(h.store.resolveMediaFile(r2.id));
    assert.equal(r3.mediaDownloadStatus, 'SKIPPED');
    assert.equal(r3.mediaErrorCode, 'STORAGE_LIMIT_APPROVAL_REQUIRED');

    // Cancel / dismiss preserves ALL files and persists across reload
    const dismissedStats = h.store.dismissStorageWarning();
    assert.ok(dismissedStats.warning.dismissedAtMs);
    assert.equal(dismissedStats.savedCount, 2);
    assert.ok(h.store.resolveMediaFile(r1.id));
    assert.ok(h.store.resolveMediaFile(r2.id));

    h.store.flush();
    const reloaded = h.makeStore();
    try {
      const reloadedStats = reloaded.getMediaStorageStats();
      assert.equal(reloadedStats.warning.level, 'FULL');
      assert.ok(reloadedStats.warning.dismissedAtMs);
      assert.equal(reloadedStats.savedCount, 2);
    } finally {
      reloaded.dispose();
    }
  } finally {
    h.cleanup();
  }
});

test('Approve deletion removes ONLY selected oldest-first files, preserves FULL message & metadata, and is idempotent', async () => {
  const h = createConsentHarness(20_000);
  try {
    const groupJid = '120363000000000555@g.us';
    const participantJid = '628999000111@s.whatsapp.net';
    const pngOld = buildRealPng(3_000, 0x51);
    const pngNew = buildRealPng(3_000, 0x52);

    const oldMsg: WAMessage = {
      key: { remoteJid: groupJid, participant: participantJid, id: 'GRP_OLD', fromMe: false },
      pushName: 'Raka',
      messageTimestamp: NOW_SEC - 1000,
      message: {
        imageMessage: {
          mimetype: 'image/png',
          caption: 'Caption penting yang harus tetap tersimpan',
          mediaKey: new Uint8Array([9, 8, 7]),
          contextInfo: { stanzaId: 'PREV_1', quotedMessage: { conversation: 'Pesan rujukan' } },
        },
      },
    };
    const newMsg: WAMessage = {
      key: { remoteJid: groupJid, participant: participantJid, id: 'GRP_NEW', fromMe: false },
      pushName: 'Raka',
      messageTimestamp: NOW_SEC,
      message: {
        imageMessage: {
          mimetype: 'image/png',
          caption: 'Foto terbaru tetap ada',
          mediaKey: new Uint8Array([4, 5, 6]),
        },
      },
    };

    h.store.archiveMessage(oldMsg);
    h.store.archiveMessage(newMsg);
    h.store.enqueueMediaArchive(oldMsg, async () => pngOld);
    h.store.enqueueMediaArchive(newMsg, async () => pngNew);
    await h.store.waitForPendingMediaDownloads();

    // Add edit, revoke, and reaction metadata on oldMsg before cleanup
    h.store.applyEditedMessage(groupJid, 'GRP_OLD', {
      imageMessage: { caption: 'Caption setelah edit' },
    });
    h.store.applyReaction(groupJid, 'GRP_OLD', '🔥', '628888000222@s.whatsapp.net', 'Sari');
    h.store.applyRevokedMessage(groupJid, 'GRP_OLD');

    const beforeMsgs = h.store.getMessages(groupJid).messages;
    const oldBefore = beforeMsgs.find((m) => m.messageId === 'GRP_OLD')!;
    const newBefore = beforeMsgs.find((m) => m.messageId === 'GRP_NEW')!;
    const oldBlobAbs = path.join(h.configManager.getDownloadsBaseDir(), oldBefore.mediaLocalPath!);
    assert.equal(fs.existsSync(oldBlobAbs), true);

    // Reject path traversal recordIds
    const badRes = h.store.approveMediaCleanup({ recordIds: ['../../etc/passwd'] });
    assert.equal(badRes.ok, false);

    // Approve deletion ONLY for GRP_OLD
    const approveRes = h.store.approveMediaCleanup({ recordIds: [oldBefore.id] });
    assert.equal(approveRes.ok, true);
    if (approveRes.ok) {
      assert.equal(approveRes.deletedCount, 1);
      assert.equal(approveRes.freedBytes, 3_000);
      assert.equal(approveRes.preservedMessagesCount, 1);
    }

    // Old blob deleted from disk; new blob untouched
    assert.equal(fs.existsSync(oldBlobAbs), false);
    assert.ok(h.store.resolveMediaFile(newBefore.id));

    // Message record and ALL metadata preserved with distinct RETENTION_REMOVED status
    const afterMsgs = h.store.getMessages(groupJid).messages;
    const oldAfter = afterMsgs.find((m) => m.messageId === 'GRP_OLD')!;
    assert.equal(oldAfter.mediaDownloadStatus, 'RETENTION_REMOVED');
    assert.equal(oldAfter.mediaAvailability, 'EXPIRED');
    assert.equal(oldAfter.mediaErrorCode, 'RETENTION_REMOVED');
    assert.equal(oldAfter.mediaLocalPath, undefined);
    assert.equal(oldAfter.caption, 'Caption setelah edit');
    assert.equal(oldAfter.timestampMs, oldBefore.timestampMs);
    assert.equal(oldAfter.senderName, oldBefore.senderName);
    assert.equal(oldAfter.quoted?.text, 'Pesan rujukan');
    assert.ok(oldAfter.editedAtMs);
    assert.ok(oldAfter.revokedAtMs);
    assert.equal(oldAfter.reactions?.[0]?.emoji, '🔥');
    assert.equal(oldAfter.mediaMimeType, oldBefore.mediaMimeType);
    assert.equal(oldAfter.mediaSizeBytes, 3_000);
    assert.equal(oldAfter.mediaSha256, oldBefore.mediaSha256);

    // Repeating approval for same ID is completely idempotent
    const repeatRes = h.store.approveMediaCleanup({ recordIds: [oldBefore.id] });
    assert.equal(repeatRes.ok, true);
    if (repeatRes.ok) {
      assert.equal(repeatRes.deletedCount, 0);
      assert.equal(repeatRes.freedBytes, 0);
      assert.equal(repeatRes.skippedCount, 1);
    }

    // Persist & reload keeps RETENTION_REMOVED intact (never overwritten with generic error)
    h.store.flush();
    const reloaded = h.makeStore();
    try {
      const reloadedOld = reloaded
        .getMessages(groupJid)
        .messages.find((m) => m.messageId === 'GRP_OLD')!;
      assert.equal(reloadedOld.mediaDownloadStatus, 'RETENTION_REMOVED');
      assert.equal(reloadedOld.mediaAvailability, 'EXPIRED');
      assert.equal(reloadedOld.mediaErrorCode, 'RETENTION_REMOVED');
      assert.equal(reloadedOld.caption, 'Caption setelah edit');
    } finally {
      reloaded.dispose();
    }
  } finally {
    h.cleanup();
  }
});

test('Retention limits NEVER auto-delete message records or media files', async () => {
  const h = createConsentHarness(50_000);
  try {
    const oldTsSec = Math.floor(Date.now() / 1000) - 200 * 24 * 60 * 60; // 200 days old
    const png = buildRealPng(1_500, 0x61);

    for (let i = 0; i < 4; i += 1) {
      const chatId = `62810000000${i}@s.whatsapp.net`;
      const m: WAMessage = {
        key: { remoteJid: chatId, id: `OLD_MSG_${i}`, fromMe: false },
        messageTimestamp: oldTsSec + i,
        message: {
          imageMessage: {
            mimetype: 'image/png',
            caption: `Arsip lama #${i}`,
            mediaKey: new Uint8Array([i + 1]),
          },
        },
      };
      h.store.archiveMessage(m);
      h.store.enqueueMediaArchive(m, async () => png);
    }
    await h.store.waitForPendingMediaDownloads();

    // Tighten retention far below existing messages/chats
    h.store.updateRetention({ maxAgeDays: 7, maxMessagesPerChat: 1, maxConversations: 1 });
    h.store.flush();

    const convs = h.store.getConversations();
    assert.equal(convs.totalConversations, 4);
    assert.equal(convs.totalMessages, 4);
    assert.equal(convs.mediaStats?.savedCount, 4);
    assert.equal(
      convs.mediaStats?.cleanupPreview.items.every((it) => it.olderThanRetention === true),
      true
    );

    // Reloading from disk MUST also preserve all 4 old conversations & media
    const reloaded = h.makeStore();
    try {
      const reloadedConvs = reloaded.getConversations();
      assert.equal(reloadedConvs.totalConversations, 4);
      assert.equal(reloadedConvs.totalMessages, 4);
      assert.equal(reloadedConvs.mediaStats?.savedCount, 4);
    } finally {
      reloaded.dispose();
    }
  } finally {
    h.cleanup();
  }
});

test('Reconnect downloader resume processes QUEUED normal media and RETENTION_REMOVED blocks retry', async () => {
  const h = createConsentHarness(50_000);
  try {
    const chatId = '628555000999@s.whatsapp.net';
    const png = buildRealPng(2_200, 0x77);
    const msg: WAMessage = {
      key: { remoteJid: chatId, id: 'RECONN_IMG_1', fromMe: false },
      pushName: 'Tama',
      messageTimestamp: NOW_SEC + 20,
      message: {
        imageMessage: {
          mimetype: 'image/png',
          caption: 'Gambar saat reconnect',
          mediaKey: new Uint8Array([3, 3, 3]),
        },
      },
    };

    // Archived while socket is disconnected (no default downloader yet -> stays QUEUED)
    const archived = h.store.archiveMessage(msg);
    assert.ok(archived);
    assert.equal(archived.mediaDownloadStatus, 'QUEUED');

    // Reconnect registers fresh downloader -> queued media resumes automatically
    let dlCalls = 0;
    h.store.setDefaultMediaDownloader(async () => {
      dlCalls += 1;
      return png;
    });
    await h.store.waitForPendingMediaDownloads();
    assert.equal(dlCalls, 1);

    const saved = h.store.getMessages(chatId).messages[0];
    assert.equal(saved.mediaAvailability, 'AVAILABLE');
    assert.equal(saved.mediaDownloadStatus, 'SAVED');

    // After user approves retention deletion, retryMediaDownload MUST refuse to silently re-fetch it
    const approve = h.store.approveMediaCleanup({ recordIds: [saved.id] });
    assert.equal(approve.ok, true);
    const retryRes = h.store.retryMediaDownload(saved.id, async () => png);
    assert.equal(retryRes.ok, false);
    assert.equal(retryRes.status, 'UNAVAILABLE');
    assert.equal(dlCalls, 1);
  } finally {
    h.cleanup();
  }
});
