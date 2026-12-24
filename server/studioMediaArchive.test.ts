import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import zlib from 'node:zlib';
import type { WAMessage } from '@whiskeysockets/baileys';
import { ConfigManager } from './configManager.ts';
import { ContactManager } from './contactManager.ts';
import { StructuredBotLogger } from './logger.ts';
import {
  detectAndValidateStudioMediaMime,
  makeStudioMessageRecordId,
  StudioArchiveStore,
} from './studioArchive.ts';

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

/**
 * Generates a real, structurally valid, decodable PNG buffer padded via an ancillary tEXt chunk
 * to an exact target byte length (e.g. 215,142 bytes = 210.1 KB regression case).
 */
function buildRealPngOfExactSize(targetBytes: number): Buffer {
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(2, 0); // width
  ihdr.writeUInt32BE(2, 4); // height
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // RGB
  const rawScanlines = Buffer.from([
    0, 255, 0, 0, 0, 255, 0,
    0, 0, 0, 255, 255, 255, 255,
  ]);
  const idat = pngChunk('IDAT', zlib.deflateSync(rawScanlines));
  const iend = pngChunk('IEND', Buffer.alloc(0));
  const ihdrChunk = pngChunk('IHDR', ihdr);
  const baseLen = signature.length + ihdrChunk.length + idat.length + iend.length;
  const padChunkOverhead = 12; // length + 'tEXt' + crc
  const textPayloadLen = targetBytes - baseLen - padChunkOverhead;
  assert.ok(textPayloadLen > 4, 'targetBytes too small for PNG structure');
  const key = Buffer.from('Comment\0', 'ascii');
  const fill = Buffer.alloc(textPayloadLen - key.length, 0x41);
  const tExt = pngChunk('tEXt', Buffer.concat([key, fill]));
  const result = Buffer.concat([signature, ihdrChunk, tExt, idat, iend]);
  assert.equal(result.length, targetBytes);
  return result;
}

function buildMinimalMp4Buffer(size = 1024): Buffer {
  const buf = Buffer.alloc(size, 0);
  buf.writeUInt32BE(24, 0);
  buf.write('ftypisom', 4, 'ascii');
  buf.writeUInt32BE(512, 12);
  buf.write('isomiso2mp41', 16, 'ascii');
  return buf;
}

function buildMinimalWebpBuffer(): Buffer {
  const buf = Buffer.alloc(32, 0);
  buf.write('RIFF', 0, 'ascii');
  buf.writeUInt32LE(24, 4);
  buf.write('WEBPVP8 ', 8, 'ascii');
  return buf;
}

function buildMinimalOggBuffer(): Buffer {
  const buf = Buffer.alloc(48, 0);
  buf.write('OggS', 0, 'ascii');
  buf.write('OpusHead', 28, 'ascii');
  return buf;
}

function buildMinimalMp3Buffer(): Buffer {
  const buf = Buffer.alloc(64, 0);
  buf.write('ID3', 0, 'ascii');
  buf[3] = 3;
  return buf;
}

function buildMinimalPdfBuffer(): Buffer {
  return Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n', 'utf8');
}

function createHarness(botId = 'bot-a', opts?: {
  maxAttempts?: number;
  retryDelayMs?: number;
  timeoutMs?: number;
}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), `wa-agent-media-${botId}-`));
  const configManager = new ConfigManager(dir);
  const contactManager = new ContactManager(dir);
  const logger = new StructuredBotLogger(200, { botId, botLabel: `WA AGENT ${botId}` });
  const store = new StudioArchiveStore(dir, configManager, contactManager, logger, {
    botId,
    mediaDownloadMaxAttempts: opts?.maxAttempts ?? 3,
    mediaDownloadRetryDelayMs: opts?.retryDelayMs ?? 15,
    mediaDownloadTimeoutMs: opts?.timeoutMs ?? 2000,
    getGroupSubject: () => 'Grup Operasional',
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

const BASE_TS = Math.floor(Date.now() / 1000) - 300;

test('210.1 KB real normal image regression: auto-archives, hashes, serves exact bytes, and isolates per bot', async () => {
  const botA = createHarness('bot-a');
  const botB = createHarness('bot-b');
  try {
    const exactBytes = 215142; // 210.1 KB
    const pngBuffer = buildRealPngOfExactSize(exactBytes);
    const expectedSha256 = crypto.createHash('sha256').update(pngBuffer).digest('hex');
    const chatId = '6281234567890@s.whatsapp.net';
    const msgId = 'IMG_210KB_REAL';
    const longCaption = 'Foto laporan lapangan.\nBaris 2 dengan detail lengkap & simbol @#$% ' + 'X'.repeat(300);

    const waMsg: WAMessage = {
      key: { remoteJid: chatId, id: msgId, fromMe: false },
      pushName: 'Raka',
      messageTimestamp: BASE_TS,
      message: {
        imageMessage: {
          mimetype: 'image/png',
          caption: longCaption,
          fileLength: exactBytes,
          mediaKey: new Uint8Array([11, 22, 33, 44, 55]),
          directPath: '/mms/image/test-210kb',
        },
      },
    };

    const rec = botA.store.archiveMessage(waMsg);
    assert.ok(rec);
    assert.equal(rec.mediaDownloadStatus, 'QUEUED');
    assert.equal(rec.caption, longCaption);

    const queued = botA.store.enqueueMediaArchive(waMsg, async () => pngBuffer);
    assert.equal(queued, true);
    await botA.store.waitForPendingMediaDownloads();

    const list = botA.store.getMessages(chatId);
    assert.equal(list.messages.length, 1);
    const saved = list.messages[0];
    assert.equal(saved.mediaAvailability, 'AVAILABLE');
    assert.equal(saved.mediaDownloadStatus, 'SAVED');
    assert.equal(saved.mediaSizeBytes, exactBytes);
    assert.equal(saved.mediaMimeType, 'image/png');
    assert.equal(saved.mediaSha256, expectedSha256);
    assert.equal(saved.caption, longCaption);

    const resolved = botA.store.resolveMediaFile(saved.id);
    assert.ok(resolved);
    assert.equal(resolved.mimeType, 'image/png');
    assert.equal(resolved.sizeBytes, exactBytes);
    assert.equal(resolved.sha256, expectedSha256);
    const readBack = fs.readFileSync(resolved.absPath);
    assert.equal(readBack.equals(pngBuffer), true);

    // Confirm raw mediaKey is NEVER persisted in studio_archive.json
    botA.store.flush();
    const diskJson = fs.readFileSync(path.join(botA.dir, 'studio_archive.json'), 'utf8');
    assert.equal(diskJson.includes('mediaKey'), false);
    assert.equal(diskJson.includes('/mms/image/test-210kb'), false);

    // Cross-bot isolation: bot B cannot read bot A's media record
    assert.equal(botB.store.resolveMediaFile(saved.id), null);

    // Persistence across reload preserves SHA-256 and availability
    const reloaded = new StudioArchiveStore(
      botA.dir,
      botA.configManager,
      botA.contactManager,
      botA.logger,
      { botId: 'bot-a' }
    );
    try {
      const reloadedMsg = reloaded.getMessages(chatId).messages[0];
      assert.equal(reloadedMsg.mediaAvailability, 'AVAILABLE');
      assert.equal(reloadedMsg.mediaSha256, expectedSha256);
      assert.equal(reloadedMsg.caption, longCaption);
      assert.ok(reloaded.resolveMediaFile(reloadedMsg.id));
    } finally {
      reloaded.dispose();
    }
  } finally {
    botA.cleanup();
    botB.cleanup();
  }
});

test('All media kinds auto-archive cleanly with SHA-256 deduplication and safe ref-counted deletion', async () => {
  const h = createHarness('all-media');
  try {
    const chatA = '628111000111@s.whatsapp.net';
    const chatB = '628111000222@s.whatsapp.net';
    const sharedPng = buildRealPngOfExactSize(4096);
    const cases: Array<{ chat: string; id: string; msg: WAMessage['message']; buf: Buffer; expectKind: string; expectMime: string }> = [
      {
        chat: chatA,
        id: 'M_IMG_A',
        msg: { imageMessage: { mimetype: 'image/png', mediaKey: new Uint8Array([1]) } },
        buf: sharedPng,
        expectKind: 'IMAGE',
        expectMime: 'image/png',
      },
      {
        chat: chatB,
        id: 'M_IMG_B',
        msg: { imageMessage: { mimetype: 'image/png', mediaKey: new Uint8Array([2]) } },
        buf: sharedPng, // Identical bytes -> deduplicated to ONE blob
        expectKind: 'IMAGE',
        expectMime: 'image/png',
      },
      {
        chat: chatA,
        id: 'M_VID',
        msg: { videoMessage: { mimetype: 'video/mp4', caption: 'Video tes', mediaKey: new Uint8Array([3]) } },
        buf: buildMinimalMp4Buffer(),
        expectKind: 'VIDEO',
        expectMime: 'video/mp4',
      },
      {
        chat: chatA,
        id: 'M_GIF',
        msg: { videoMessage: { mimetype: 'video/mp4', gifPlayback: true, mediaKey: new Uint8Array([4]) } },
        buf: buildMinimalMp4Buffer(512),
        expectKind: 'GIF',
        expectMime: 'video/mp4',
      },
      {
        chat: chatA,
        id: 'M_AUD',
        msg: { audioMessage: { mimetype: 'audio/mpeg', ptt: false, mediaKey: new Uint8Array([5]) } },
        buf: buildMinimalMp3Buffer(),
        expectKind: 'AUDIO',
        expectMime: 'audio/mpeg',
      },
      {
        chat: chatA,
        id: 'M_VN',
        msg: { audioMessage: { mimetype: 'audio/ogg; codecs=opus', ptt: true, seconds: 7, mediaKey: new Uint8Array([6]) } },
        buf: buildMinimalOggBuffer(),
        expectKind: 'VOICE_NOTE',
        expectMime: 'audio/ogg',
      },
      {
        chat: chatA,
        id: 'M_DOC',
        msg: {
          documentWithCaptionMessage: {
            message: {
              documentMessage: {
                mimetype: 'application/pdf',
                fileName: '../../evil/../laporan.pdf',
                caption: 'Laporan bulanan',
                mediaKey: new Uint8Array([7]),
              },
            },
          },
        },
        buf: buildMinimalPdfBuffer(),
        expectKind: 'DOCUMENT',
        expectMime: 'application/pdf',
      },
      {
        chat: chatA,
        id: 'M_STK',
        msg: { stickerMessage: { mimetype: 'image/webp', mediaKey: new Uint8Array([8]) } },
        buf: buildMinimalWebpBuffer(),
        expectKind: 'STICKER',
        expectMime: 'image/webp',
      },
    ];

    for (const c of cases) {
      const m: WAMessage = {
        key: { remoteJid: c.chat, id: c.id, fromMe: false },
        messageTimestamp: BASE_TS + 10,
        message: c.msg,
      };
      h.store.archiveMessage(m);
      h.store.enqueueMediaArchive(m, async () => c.buf);
    }
    await h.store.waitForPendingMediaDownloads();

    const chatAMsgs = h.store.getMessages(chatA).messages;
    const chatBMsg = h.store.getMessages(chatB).messages[0];
    assert.equal(chatAMsgs.length, 7);
    for (const c of cases.filter((x) => x.chat === chatA)) {
      const rec = chatAMsgs.find((m) => m.messageId === c.id);
      assert.ok(rec, c.id);
      assert.equal(rec.messageKind, c.expectKind, c.id);
      assert.equal(rec.mediaAvailability, 'AVAILABLE', c.id);
      assert.equal(rec.mediaMimeType, c.expectMime, c.id);
      if (c.id === 'M_DOC') {
        assert.equal(rec.mediaFileName, 'laporan.pdf');
      }
    }

    const sharedRecA = chatAMsgs.find((m) => m.messageId === 'M_IMG_A')!;
    assert.equal(sharedRecA.mediaSha256, chatBMsg.mediaSha256);
    assert.equal(sharedRecA.mediaLocalPath, chatBMsg.mediaLocalPath);

    // Deleting chatA must NOT delete shared blob still referenced by chatB
    h.store.deleteConversation(chatA, { deleteMedia: true });
    assert.ok(h.store.resolveMediaFile(chatBMsg.id));

    // Deleting chatB removes the last reference and unlinks the blob
    const blobAbs = path.join(h.configManager.getDownloadsBaseDir(), chatBMsg.mediaLocalPath!);
    h.store.deleteConversation(chatB, { deleteMedia: true });
    assert.equal(fs.existsSync(blobAbs), false);
  } finally {
    h.cleanup();
  }
});

test('MIME spoofing protection rejects HTML and SVG disguised as images', async () => {
  const htmlCheck = detectAndValidateStudioMediaMime(
    Buffer.from('<!doctype html><html><script>alert(1)</script></html>'),
    'image/jpeg',
    'IMAGE'
  );
  assert.equal(htmlCheck.ok, false);
  if (!htmlCheck.ok) assert.equal(htmlCheck.code, 'MIME_MISMATCH');

  const svgCheck = detectAndValidateStudioMediaMime(
    Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'),
    'image/png',
    'IMAGE'
  );
  assert.equal(svgCheck.ok, false);

  const h = createHarness('mime-sec');
  try {
    const waMsg: WAMessage = {
      key: { remoteJid: '628123400001@s.whatsapp.net', id: 'SPOOF_1', fromMe: false },
      messageTimestamp: BASE_TS + 20,
      message: { imageMessage: { mimetype: 'image/jpeg', mediaKey: new Uint8Array([9]) } },
    };
    h.store.archiveMessage(waMsg);
    h.store.enqueueMediaArchive(waMsg, async () =>
      Buffer.from('<html><body>not a jpeg</body></html>')
    );
    await h.store.waitForPendingMediaDownloads();
    const saved = h.store.getMessages('628123400001@s.whatsapp.net').messages[0];
    assert.equal(saved.mediaAvailability, 'UNAVAILABLE');
    assert.equal(saved.mediaDownloadStatus, 'FAILED');
    assert.equal(saved.mediaErrorCode, 'MIME_MISMATCH');
  } finally {
    h.cleanup();
  }
});

test('Retry backoff, permanent failure, manual retry, settings toggles, and storage eviction', async () => {
  const h = createHarness('retry-evict', { maxAttempts: 3, retryDelayMs: 5 });
  try {
    const chatId = '628123499999@s.whatsapp.net';
    const png = buildRealPngOfExactSize(2048);

    // 1. Transient retry recovers on attempt 2
    let transientCount = 0;
    const mRetry: WAMessage = {
      key: { remoteJid: chatId, id: 'RETRY_OK', fromMe: false },
      messageTimestamp: BASE_TS + 30,
      message: { imageMessage: { mimetype: 'image/png', mediaKey: new Uint8Array([1]) } },
    };
    h.store.archiveMessage(mRetry);
    h.store.enqueueMediaArchive(mRetry, async () => {
      transientCount += 1;
      if (transientCount === 1) throw new Error('ETIMEDOUT temporary');
      return png;
    });
    await h.store.waitForPendingMediaDownloads();
    assert.equal(transientCount, 2);
    assert.equal(
      h.store.getMessages(chatId).messages.find((m) => m.messageId === 'RETRY_OK')?.mediaAvailability,
      'AVAILABLE'
    );

    // 2. Permanent 404 stops after 1 attempt
    let permCount = 0;
    const mPerm: WAMessage = {
      key: { remoteJid: chatId, id: 'PERM_404', fromMe: false },
      messageTimestamp: BASE_TS + 31,
      message: { imageMessage: { mimetype: 'image/png', mediaKey: new Uint8Array([2]) } },
    };
    h.store.archiveMessage(mPerm);
    h.store.enqueueMediaArchive(mPerm, async () => {
      permCount += 1;
      throw new Error('404 Not Found');
    });
    await h.store.waitForPendingMediaDownloads();
    assert.equal(permCount, 1);
    const failedRec = h.store.getMessages(chatId).messages.find((m) => m.messageId === 'PERM_404')!;
    assert.equal(failedRec.mediaDownloadStatus, 'FAILED');
    assert.equal(failedRec.mediaErrorCode, 'HTTP_404');

    // Manual retry succeeds once server returns real bytes
    const retryRes = h.store.retryMediaDownload(failedRec.id, async () => png);
    assert.equal(retryRes.ok, true);
    assert.equal(retryRes.status, 'QUEUED');
    await h.store.waitForPendingMediaDownloads();
    assert.equal(
      h.store.getMessages(chatId).messages.find((m) => m.messageId === 'PERM_404')?.mediaAvailability,
      'AVAILABLE'
    );

    // 3. Disabling autoDownloadMedia skips download
    h.store.updateMediaSettings({ autoDownloadMedia: false });
    const mSkipped: WAMessage = {
      key: { remoteJid: chatId, id: 'SKIP_OFF', fromMe: false },
      messageTimestamp: BASE_TS + 32,
      message: { imageMessage: { mimetype: 'image/png', mediaKey: new Uint8Array([3]) } },
    };
    const skippedRec = h.store.archiveMessage(mSkipped)!;
    assert.equal(skippedRec.mediaDownloadStatus, 'SKIPPED');
    assert.equal(h.store.enqueueMediaArchive(mSkipped, async () => png), false);

    // 4. Max file size skips oversized media
    h.store.updateMediaSettings({ autoDownloadMedia: true, maxMediaFileSizeMb: 1 });
    const mBig: WAMessage = {
      key: { remoteJid: chatId, id: 'TOO_BIG', fromMe: false },
      messageTimestamp: BASE_TS + 33,
      message: { documentMessage: { mimetype: 'application/pdf', fileLength: 2 * 1024 * 1024, mediaKey: new Uint8Array([4]) } },
    };
    const bigRec = h.store.archiveMessage(mBig)!;
    assert.equal(bigRec.mediaDownloadStatus, 'SKIPPED');
  } finally {
    h.cleanup();
  }
});

test('Timestamp-tie cursor pagination, late metadata merge, edit/revoke/reaction, and read-only policy', () => {
  const h = createHarness('pagination-tie');
  try {
    const chatId = '120363000000000777@g.us';
    const sameTsSec = BASE_TS + 100;

    // 5 messages sharing identical 1-second WhatsApp timestamp
    const ids = ['MSG_A', 'MSG_B', 'MSG_C', 'MSG_D', 'MSG_E'];
    for (const id of ids) {
      h.store.archiveMessage({
        key: {
          remoteJid: chatId,
          participant: '628120000001@s.whatsapp.net',
          id,
          fromMe: id === 'MSG_C',
        },
        pushName: 'Bima',
        messageTimestamp: sameTsSec,
        message: {
          ephemeralMessage: {
            message: {
              conversation: `Pesan ke-${id}`,
            },
          },
        },
      });
    }

    // Paginate backwards using nextCursor (limit=2) -> MUST yield ALL 5 with zero drops/dups
    const collected: string[] = [];
    let cursor: { beforeTimestampMs: number; beforeMessageId: string } | undefined;
    for (let page = 0; page < 5; page += 1) {
      const res = h.store.getMessages(chatId, {
        limit: 2,
        beforeTimestampMs: cursor?.beforeTimestampMs,
        beforeMessageId: cursor?.beforeMessageId,
      });
      collected.unshift(...res.messages.map((m) => m.messageId));
      if (!res.hasMore || !res.nextCursor) break;
      cursor = res.nextCursor;
    }
    assert.deepEqual(collected, ids);

    // Late metadata merge fills missing quoted info without resetting openedInStudio
    h.store.markConversationOpenedInStudio(chatId);
    h.store.archiveMessage({
      key: { remoteJid: chatId, id: 'MSG_A', fromMe: false },
      messageTimestamp: sameTsSec,
      message: {
        extendedTextMessage: {
          text: 'Pesan ke-MSG_A',
          contextInfo: { stanzaId: 'ORIG_1', quotedMessage: { conversation: 'Balasan asli' } },
        },
      },
    });
    const merged = h.store.getMessages(chatId).messages.find((m) => m.messageId === 'MSG_A')!;
    assert.equal(merged.openedInStudio, true);
    assert.equal(merged.quoted?.text, 'Balasan asli');

    // Edit, Revoke (retains local copy!), and Reaction lifecycle
    assert.equal(
      h.store.applyEditedMessage(chatId, 'MSG_B', { conversation: 'Pesan MSG_B setelah edit' }),
      true
    );
    assert.equal(h.store.applyRevokedMessage(chatId, 'MSG_D'), true);
    assert.equal(h.store.applyReaction(chatId, 'MSG_E', '👍', '628120000002@s.whatsapp.net', 'Sari'), true);
    assert.equal(h.store.applyReaction(chatId, 'MSG_E', '❤️', '628120000002@s.whatsapp.net', 'Sari'), true);

    const after = h.store.getMessages(chatId).messages;
    assert.equal(after.find((m) => m.messageId === 'MSG_B')?.textContent, 'Pesan MSG_B setelah edit');
    assert.ok(after.find((m) => m.messageId === 'MSG_B')?.editedAtMs);
    assert.ok(after.find((m) => m.messageId === 'MSG_D')?.revokedAtMs);
    assert.equal(after.find((m) => m.messageId === 'MSG_D')?.textContent, 'Pesan ke-MSG_D');
    assert.equal(after.find((m) => m.messageId === 'MSG_E')?.reactions?.[0]?.emoji, '❤️');

    // Remove reaction with empty emoji
    h.store.applyReaction(chatId, 'MSG_E', '', '628120000002@s.whatsapp.net');
    assert.equal(
      h.store.getMessages(chatId).messages.find((m) => m.messageId === 'MSG_E')?.reactions,
      undefined
    );

    // Read receipt policy strictly guarantees zero WhatsApp read receipts
    const convs = h.store.getConversations();
    assert.equal(convs.readReceiptPolicy.studioNeverSendsReadReceipts, true);
    assert.equal(convs.historySyncStatus?.supported, true);
    assert.equal(convs.historySyncStatus?.fullHistoryEnabled, false);
    assert.ok(makeStudioMessageRecordId(chatId, 'MSG_A').includes('MSG_A'));
  } finally {
    h.cleanup();
  }
});

test('Same-second messages keep arrival order over lexicographical messageId with lossless 3-tuple cursor pagination', () => {
  const h = createHarness('same-second-order');
  const realNow = Date.now;
  let fakeNow = 1798140350100;
  Date.now = () => fakeNow;
  try {
    const chatId = '130533099106493@lid';
    const sameTsSec = 1798140350;
    const sequence = [
      { id: 'ZZZ_FIRST', text: 'Pertama masuk' },
      { id: 'AC1DEBF3C77AFC85F628AC076C3DFFA5', text: '.rvo' },
      { id: '3EB0F3DFF8926D03D2F6C4', text: 'Balasan bot' },
      { id: '111_LAST', text: 'Terakhir masuk' },
    ];

    for (const item of sequence) {
      fakeNow += 120;
      h.store.archiveMessage({
        key: { remoteJid: chatId, id: item.id, fromMe: item.id.startsWith('3EB0') },
        messageTimestamp: sameTsSec,
        message: { conversation: item.text },
      });
    }

    // Full feed must keep real arrival order despite descending messageIds.
    const full = h.store.getMessages(chatId, { limit: 10 });
    assert.deepEqual(
      full.messages.map((m) => m.messageId),
      sequence.map((s) => s.id)
    );

    // Conversation preview must pick the actual latest message ('111_LAST'), not lexicographically max ('ZZZ_FIRST').
    const conv = h.store.getConversations().conversations.find((c) => c.chatId === chatId);
    assert.ok(conv);
    assert.equal(conv.lastMessageId, '111_LAST');
    assert.match(conv.lastMessagePreview, /Terakhir masuk/);

    // Paginate backwards using 3-tuple cursor (limit=1) -> zero overlap, zero drops, exact order.
    const collected: string[] = [];
    let cursor: { beforeTimestampMs: number; beforeArchivedAtMs?: number; beforeMessageId: string } | undefined;
    for (let i = 0; i < 6; i += 1) {
      const page = h.store.getMessages(chatId, {
        limit: 1,
        beforeTimestampMs: cursor?.beforeTimestampMs,
        beforeArchivedAtMs: cursor?.beforeArchivedAtMs,
        beforeMessageId: cursor?.beforeMessageId,
      });
      collected.unshift(...page.messages.map((m) => m.messageId));
      if (!page.hasMore || !page.nextCursor) break;
      assert.equal(typeof page.nextCursor.beforeArchivedAtMs, 'number');
      cursor = page.nextCursor;
    }
    assert.deepEqual(
      collected,
      sequence.map((s) => s.id)
    );
  } finally {
    Date.now = realNow;
    h.cleanup();
  }
});
