import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import express from 'express';
import QRCode from 'qrcode';
import { StructuredBotLogger } from './logger.ts';
import {
  ImageHostingError,
  ImageHostingService,
  inspectMediaBuffer,
} from './imageHostingService.ts';
import { QrPdfPlugin } from './qrPdfPlugin.ts';
import { SecretCrypto } from './secretCrypto.ts';
import { WhatsAppBotRuntime } from './whatsappRuntime.ts';
import { createBotApiRouter } from './apiController.ts';
import type { BotActivityStats } from './types.ts';

function makeTempDir(prefix: string): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

// Valid minimal 1x1 PNG (68 bytes)
const VALID_PNG_BYTES = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64'
);

// Valid minimal WebP lossless 1x1 image (VP8L chunk)
function makeValidWebpBuffer(): Buffer {
  // RIFF size = 4 ("WEBP") + 8 ("VP8L" + size) + 5 (VP8L payload) + 1 (pad) = 18
  const vp8l = Buffer.from([0x2f, 0x00, 0x00, 0x00, 0x00]); // 1x1 VP8L header
  const chunk = Buffer.concat([
    Buffer.from('VP8L', 'ascii'),
    Buffer.from([vp8l.length, 0, 0, 0]),
    vp8l,
    Buffer.from([0x00]), // RIFF even-byte padding
  ]);
  const riffSize = 4 + chunk.length;
  const header = Buffer.alloc(12);
  header.write('RIFF', 0, 'ascii');
  header.writeUInt32LE(riffSize, 4);
  header.write('WEBP', 8, 'ascii');
  return Buffer.concat([header, chunk]);
}

// Valid minimal JPEG with SOI + APP0 + SOF0 (1x1) + SOS + EOI
function makeValidJpegBuffer(): Buffer {
  return Buffer.from([
    0xff, 0xd8, // SOI
    0xff, 0xe0, 0x00, 0x10, // APP0 len=16
    0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x00, 0x00, 0x01, 0x00, 0x01, 0x00, 0x00,
    0xff, 0xc0, 0x00, 0x0b, // SOF0 len=11
    0x08, 0x00, 0x01, 0x00, 0x01, 0x01, 0x01, 0x11, 0x00, // 1x1 8-bit 1-comp
    0xff, 0xda, 0x00, 0x08, // SOS len=8
    0x01, 0x01, 0x00, 0x00, 0x3f, 0x00,
    0x7f, // compressed bit stub
    0xff, 0xd9, // EOI
  ]);
}

// Valid minimal GIF89a 1x1 image
function makeValidGifBuffer(): Buffer {
  return Buffer.from([
    0x47, 0x49, 0x46, 0x38, 0x39, 0x61, // GIF89a
    0x01, 0x00, 0x01, 0x00, // 1x1
    0x80, 0x00, 0x00, // GCT flag
    0x00, 0x00, 0x00, 0xff, 0xff, 0xff, // 2-color GCT
    0x2c, 0x00, 0x00, 0x00, 0x00, 0x01, 0x00, 0x01, 0x00, 0x00, // image desc
    0x02, 0x02, 0x44, 0x01, 0x00, // LZW data
    0x3b, // trailer ';'
  ]);
}

function createPluginWithMockHosting(
  dir: string,
  options?: {
    fetchImpl?: (input: string | URL, init?: RequestInit) => Promise<Response>;
    timeoutMs?: number;
    maxRetries?: number;
    maxFileSizeBytes?: number;
  }
) {
  const logger = new StructuredBotLogger(100, { botId: 'qr-test', botLabel: 'QR Test' });
  const secretCrypto = new SecretCrypto(dir);
  const hostingService = new ImageHostingService(dir, logger, {
    crypto: secretCrypto,
    fetchImpl: options?.fetchImpl,
    allowLoopbackForTests: true,
    retryBackoffMs: 10,
  });
  let stats: BotActivityStats = {
    storiesRead: 0,
    storiesLiked: 0,
    mediaDownloaded: 0,
    viewOnceCaptured: 0,
    callsRejected: 0,
    groupKicks: 0,
    storiesPosted: 0,
    qrGenerated: 0,
    messagesIn: 0,
    messagesOut: 0,
  };
  const plugin = new QrPdfPlugin(dir, logger, {
    secretCrypto,
    hostingService,
    patchStats: (u) => {
      stats = u(stats);
    },
    rememberSentId: () => undefined,
  });
  return { logger, secretCrypto, hostingService, plugin, getStats: () => stats };
}

test('QR Maker Media Identification detects PNG, JPEG, WebP, GIF and rejects unsupported non-image files', () => {
  const png = inspectMediaBuffer(VALID_PNG_BYTES, 'photo.png', 'image/png');
  assert.equal(png.status, 'VALID_IMAGE');
  assert.equal(png.isImage, true);
  assert.equal(png.detectedFormat, 'PNG');
  assert.equal(png.detectedMimeType, 'image/png');

  const jpg = inspectMediaBuffer(makeValidJpegBuffer(), 'photo.jpg', 'image/jpeg');
  assert.equal(jpg.status, 'VALID_IMAGE');
  assert.equal(jpg.isImage, true);
  assert.equal(jpg.detectedFormat, 'JPEG');
  assert.equal(jpg.detectedMimeType, 'image/jpeg');

  const webp = inspectMediaBuffer(makeValidWebpBuffer(), 'sticker.webp', 'image/webp');
  assert.equal(webp.status, 'VALID_IMAGE');
  assert.equal(webp.isImage, true);
  assert.equal(webp.detectedFormat, 'WEBP');
  assert.equal(webp.detectedMimeType, 'image/webp');

  const gif = inspectMediaBuffer(makeValidGifBuffer(), 'anim.gif', 'image/gif');
  assert.equal(gif.status, 'VALID_IMAGE');
  assert.equal(gif.isImage, true);
  assert.equal(gif.detectedFormat, 'GIF');

  // Unsupported files: PDF, ZIP archive, MP4 video, OGG audio, SVG vector
  const pdf = inspectMediaBuffer(Buffer.from('%PDF-1.7\n1 0 obj', 'ascii'), 'doc.pdf', 'application/pdf');
  assert.equal(pdf.status, 'UNSUPPORTED_TYPE');
  assert.equal(pdf.isImage, false);
  assert.equal(pdf.detectedFormat, 'PDF');

  const zip = inspectMediaBuffer(Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00, 0x00, 0x00]), 'archive.zip', 'application/zip');
  assert.equal(zip.status, 'UNSUPPORTED_TYPE');
  assert.equal(zip.isImage, false);

  const mp4 = inspectMediaBuffer(
    Buffer.from([0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70, 0x6d, 0x70, 0x34, 0x32, 0x00, 0x00, 0x00, 0x00]),
    'clip.mp4',
    'video/mp4'
  );
  assert.equal(mp4.status, 'UNSUPPORTED_TYPE');
  assert.equal(mp4.isImage, false);

  const ogg = inspectMediaBuffer(Buffer.from('OggS\x00\x02\x00\x00', 'ascii'), 'vn.ogg', 'audio/ogg');
  assert.equal(ogg.status, 'UNSUPPORTED_TYPE');
  assert.equal(ogg.isImage, false);

  const svg = inspectMediaBuffer(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>', 'utf8'), 'icon.svg', 'image/svg+xml');
  assert.equal(svg.status, 'UNSUPPORTED_TYPE');
  assert.equal(svg.isImage, false);
});

test('QR Maker handles incorrect MIME declarations and rejects corrupted/spoofed images', async () => {
  const dir = makeTempDir('cuyara-qrmime-');
  try {
    let seenUploadType = '';
    let seenUploadFilename = '';
    const { plugin } = createPluginWithMockHosting(dir, {
      fetchImpl: async (_url, init) => {
        const fd = init?.body as FormData;
        const fileEntry = fd.get('file') as File;
        seenUploadType = fileEntry.type;
        seenUploadFilename = fileEntry.name;
        return new Response(
          JSON.stringify({
            success: true,
            url: 'https://cdn.zass.in/fixedMime123.png',
            fileName: fileEntry.name,
            fileId: 'fixedMime123',
            size: fileEntry.size,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      },
    });

    // 1. Valid PNG misdeclared as image/jpeg + .jpg extension -> detected as PNG & uploaded safely as .png
    const okRes = await plugin.generateQrForMedia({
      fileName: 'misdeclared.jpg',
      mimeType: 'image/jpeg',
      mediaBuffer: VALID_PNG_BYTES,
    });
    assert.equal(okRes.inspection.detectedFormat, 'PNG');
    assert.equal(okRes.inspection.declaredMimeMismatch, true);
    assert.equal(seenUploadType, 'image/png');
    assert.equal(seenUploadFilename, 'misdeclared.png');
    assert.equal(okRes.mediaUrl, 'https://cdn.zass.in/fixedMime123.png');

    // 2. Spoofed PDF claiming to be image/png -> rejected cleanly
    await assert.rejects(
      () =>
        plugin.generateQrForMedia({
          fileName: 'spoof.png',
          mimeType: 'image/png',
          mediaBuffer: Buffer.from('%PDF-1.7\nfake png', 'ascii'),
        }),
      (err: unknown) => err instanceof ImageHostingError && err.code === 'UNSUPPORTED_MEDIA_TYPE'
    );

    // 3. Corrupted PNG (truncated right after magic header) -> rejected cleanly
    await assert.rejects(
      () =>
        plugin.generateQrForMedia({
          fileName: 'broken.png',
          mimeType: 'image/png',
          mediaBuffer: VALID_PNG_BYTES.subarray(0, 20),
        }),
      (err: unknown) => err instanceof ImageHostingError && err.code === 'CORRUPTED_IMAGE'
    );

    // 4. Corrupted JPEG (missing EOI) -> rejected cleanly
    await assert.rejects(
      () =>
        plugin.generateQrForMedia({
          fileName: 'broken.jpg',
          mimeType: 'image/jpeg',
          mediaBuffer: Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x00, 0x00, 0x01]),
        }),
      (err: unknown) => err instanceof ImageHostingError && err.code === 'CORRUPTED_IMAGE'
    );
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('QR Maker uploads PNG/JPEG/WebP to real local HTTP hosting endpoint, prevents duplicate uploads, and generates QR encoding exact hosted URL', async () => {
  const dir = makeTempDir('cuyara-qrupload-');
  let server: http.Server | null = null;
  let uploadRequests = 0;

  try {
    server = http.createServer((req, res) => {
      if (req.method === 'POST' && req.url === '/upload') {
        uploadRequests += 1;
        const chunks: Buffer[] = [];
        req.on('data', (c) => chunks.push(Buffer.from(c)));
        req.on('end', () => {
          const bodyStr = Buffer.concat(chunks).toString('latin1');
          const ext = bodyStr.includes('image/webp')
            ? 'webp'
            : bodyStr.includes('image/jpeg')
              ? 'jpg'
              : 'png';
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(
            JSON.stringify({
              success: true,
              url: `https://cdn.example-test.invalid/img_${uploadRequests}.${ext}`,
              fileId: `img_${uploadRequests}`,
              fileName: `uploaded.${ext}`,
              size: 128,
            })
          );
        });
        return;
      }
      res.writeHead(404);
      res.end();
    });

    await new Promise<void>((resolve) => server!.listen(0, '127.0.0.1', resolve));
    const port = (server.address() as { port: number }).port;

    const { plugin, hostingService } = createPluginWithMockHosting(dir);
    await hostingService.updateSettings({
      provider: 'custom',
      uploadUrl: `http://127.0.0.1:${port}/upload`,
      fieldName: 'file',
      apiKey: 'secret-token-xyz-999',
    });

    // Verify API key is encrypted on disk and masked in public settings
    const pubSettings = hostingService.getPublicSettings();
    assert.equal(pubSettings.hasApiKey, true);
    assert.equal(pubSettings.keySource, 'ENCRYPTED_FILE');
    assert.ok(!pubSettings.maskedApiKey.includes('secret-token-xyz-999'));
    const diskJson = fs.readFileSync(path.join(dir, 'image-hosting-settings.json'), 'utf8');
    assert.ok(!diskJson.includes('secret-token-xyz-999'));
    assert.match(diskJson, /"encryptedApiKey":\s*"v1:[0-9a-f]+:[0-9a-f]+:[0-9a-f]+"/);

    // Upload PNG -> hosted URL -> QR code PNG deterministically matches hosted URL
    const pngRes = await plugin.generateQrForMedia({
      fileName: 'banner.png',
      mimeType: 'image/png',
      mediaBuffer: VALID_PNG_BYTES,
      widthPx: 320,
      fgColor: '#09090B',
      bgColor: '#FFFFFF',
    });
    assert.equal(pngRes.mediaUrl, 'https://cdn.example-test.invalid/img_1.png');
    assert.equal(pngRes.record.hostedUrl, pngRes.mediaUrl);
    assert.equal(pngRes.record.originalFileName, 'banner.png');
    assert.equal(pngRes.record.detectedFormat, 'PNG');
    assert.equal(pngRes.record.detectedMimeType, 'image/png');
    assert.equal(pngRes.record.uploadStatus, 'UPLOADED');
    assert.equal(pngRes.record.qrGenerationStatus, 'GENERATED');
    assert.equal(pngRes.record.deduplicated, false);

    // Deterministic QR verification: buffer bytes match encoding ONLY the returned hosted URL
    const expectedQrBuffer = await QRCode.toBuffer(pngRes.mediaUrl, {
      type: 'png',
      width: 320,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: { dark: '#09090B', light: '#FFFFFF' },
    });
    assert.equal(Buffer.compare(pngRes.buffer, expectedQrBuffer), 0);

    // Duplicate PNG upload should reuse cached URL (uploadRequests stays 1)
    const dupRes = await plugin.generateQrForMedia({
      fileName: 'banner_copy.png',
      mimeType: 'image/png',
      mediaBuffer: VALID_PNG_BYTES,
    });
    assert.equal(uploadRequests, 1);
    assert.equal(dupRes.record.deduplicated, true);
    assert.equal(dupRes.record.uploadStatus, 'DEDUPLICATED');
    assert.equal(dupRes.mediaUrl, pngRes.mediaUrl);

    // Upload JPEG
    const jpgRes = await plugin.generateQrForMedia({
      fileName: 'foto.jpg',
      mimeType: 'image/jpeg',
      mediaBuffer: makeValidJpegBuffer(),
    });
    assert.equal(jpgRes.record.detectedFormat, 'JPEG');
    assert.equal(jpgRes.mediaUrl, 'https://cdn.example-test.invalid/img_2.jpg');

    // Upload WebP
    const webpRes = await plugin.generateQrForMedia({
      fileName: 'stiker.webp',
      mimeType: 'image/webp',
      mediaBuffer: makeValidWebpBuffer(),
    });
    assert.equal(webpRes.record.detectedFormat, 'WEBP');
    assert.equal(webpRes.mediaUrl, 'https://cdn.example-test.invalid/img_3.webp');
    assert.equal(uploadRequests, 3);
  } finally {
    if (server) server.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('QR Maker rejects oversized images cleanly without uploading', async () => {
  const dir = makeTempDir('cuyara-qroverseize-');
  try {
    let fetchCalled = false;
    const { plugin, hostingService } = createPluginWithMockHosting(dir, {
      fetchImpl: async () => {
        fetchCalled = true;
        return new Response('{}', { status: 200 });
      },
    });
    await hostingService.updateSettings({ maxFileSizeBytes: 64 * 1024 });

    // Construct a structurally valid PNG larger than 64 KB (70 KB IDAT payload)
    const largeChunkData = Buffer.alloc(70 * 1024, 0x41);
    const ihdr = VALID_PNG_BYTES.subarray(8, 33);
    const idatLen = Buffer.alloc(4);
    idatLen.writeUInt32BE(largeChunkData.length, 0);
    const idat = Buffer.concat([idatLen, Buffer.from('IDAT', 'ascii'), largeChunkData, Buffer.alloc(4)]);
    const iend = Buffer.from([0, 0, 0, 0, 0x49, 0x45, 0x4e, 0x44, 0xae, 0x42, 0x60, 0x82]);
    const oversizedPng = Buffer.concat([VALID_PNG_BYTES.subarray(0, 8), ihdr, idat, iend]);

    await assert.rejects(
      () =>
        plugin.generateQrForMedia({
          fileName: 'huge.png',
          mimeType: 'image/png',
          mediaBuffer: oversizedPng,
        }),
      (err: unknown) => err instanceof ImageHostingError && err.code === 'FILE_TOO_LARGE'
    );
    assert.equal(fetchCalled, false);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('QR Maker handles auth failure (401), timeout, network interruption, invalid responses, and preserves original media without fake URLs', async () => {
  // 1. Hosting auth failure (401) -> no retry, clear error, never leaks API key, preserves original media
  {
    const dir = makeTempDir('cuyara-qrauth-');
    try {
      let calls = 0;
      const { plugin, hostingService, logger } = createPluginWithMockHosting(dir, {
        fetchImpl: async () => {
          calls += 1;
          return new Response(JSON.stringify({ success: false, error: 'Unauthorized super-secret-key-123' }), {
            status: 401,
            headers: { 'Content-Type': 'application/json' },
          });
        },
      });
      await hostingService.updateSettings({ apiKey: 'super-secret-key-123', maxRetries: 2 });

      await assert.rejects(
        () =>
          plugin.generateQrForMedia({
            fileName: 'authfail.png',
            mimeType: 'image/png',
            mediaBuffer: VALID_PNG_BYTES,
          }),
        (err: unknown) => err instanceof ImageHostingError && err.code === 'AUTH_FAILED'
      );
      assert.equal(calls, 1); // Never retries 401/403
      assert.equal(plugin.getSnapshot().qrRecords.length, 0); // No fake QR/URL saved
      const preserved = fs.readdirSync(path.join(dir, 'qr_preserved_media'));
      assert.equal(preserved.length, 1);
      assert.equal(Buffer.compare(fs.readFileSync(path.join(dir, 'qr_preserved_media', preserved[0])), VALID_PNG_BYTES), 0);
      const logsText = logger.getAll().map((l) => l.message).join('\n');
      assert.ok(!logsText.includes('super-secret-key-123'));
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }

  // 2. Hosting timeout -> bounded retries -> TIMEOUT error + preserved media
  {
    const dir = makeTempDir('cuyara-qrtimeout-');
    try {
      let calls = 0;
      const { plugin, hostingService } = createPluginWithMockHosting(dir, {
        fetchImpl: async (_url, init) => {
          calls += 1;
          return new Promise<Response>((_resolve, reject) => {
            init?.signal?.addEventListener('abort', () => {
              const abortErr = new Error('The operation was aborted');
              abortErr.name = 'AbortError';
              reject(abortErr);
            });
          });
        },
      });
      await hostingService.updateSettings({ timeoutMs: 2000, maxRetries: 1 });
      // Override timeout slightly via shorter abort in test? 2000ms x 2 = 4s is fast enough, let's verify timeout error!
      await assert.rejects(
        () =>
          plugin.generateQrForMedia({
            fileName: 'timeout.png',
            mimeType: 'image/png',
            mediaBuffer: VALID_PNG_BYTES,
          }),
        (err: unknown) => err instanceof ImageHostingError && err.code === 'TIMEOUT'
      );
      assert.equal(calls, 2); // 1 initial + 1 retry
      assert.equal(fs.readdirSync(path.join(dir, 'qr_preserved_media')).length, 1);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }

  // 3. Network interruption -> bounded retries -> NETWORK_ERROR + preserved media
  {
    const dir = makeTempDir('cuyara-qrnet-');
    try {
      let calls = 0;
      const { plugin, hostingService } = createPluginWithMockHosting(dir, {
        fetchImpl: async () => {
          calls += 1;
          throw new TypeError('fetch failed: ECONNRESET');
        },
      });
      await hostingService.updateSettings({ maxRetries: 2 });

      await assert.rejects(
        () =>
          plugin.generateQrForMedia({
            fileName: 'neterr.png',
            mimeType: 'image/png',
            mediaBuffer: VALID_PNG_BYTES,
          }),
        (err: unknown) => err instanceof ImageHostingError && err.code === 'NETWORK_ERROR'
      );
      assert.equal(calls, 3); // 1 + 2 retries
      assert.equal(fs.readdirSync(path.join(dir, 'qr_preserved_media')).length, 1);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }

  // 4. Invalid hosting responses (non-JSON / missing URL / non-HTTP URL) -> INVALID_RESPONSE, never fake URL
  {
    const dir = makeTempDir('cuyara-qrbadresp-');
    try {
      let mode: 'HTML' | 'MISSING_URL' | 'BAD_SCHEME' = 'HTML';
      const { plugin } = createPluginWithMockHosting(dir, {
        fetchImpl: async () => {
          if (mode === 'HTML') {
            return new Response('<html>502 Bad Gateway</html>', { status: 200 });
          }
          if (mode === 'MISSING_URL') {
            return new Response(JSON.stringify({ success: true, fileId: 'abc' }), { status: 200 });
          }
          return new Response(JSON.stringify({ success: true, url: 'javascript:alert(1)' }), { status: 200 });
        },
      });

      await assert.rejects(
        () => plugin.generateQrForMedia({ fileName: 'a.png', mimeType: 'image/png', mediaBuffer: VALID_PNG_BYTES }),
        (err: unknown) => err instanceof ImageHostingError && err.code === 'INVALID_RESPONSE'
      );

      mode = 'MISSING_URL';
      await assert.rejects(
        () => plugin.generateQrForMedia({ fileName: 'b.png', mimeType: 'image/png', mediaBuffer: VALID_PNG_BYTES }),
        (err: unknown) => err instanceof ImageHostingError && err.code === 'INVALID_RESPONSE'
      );

      mode = 'BAD_SCHEME';
      await assert.rejects(
        () => plugin.generateQrForMedia({ fileName: 'c.png', mimeType: 'image/png', mediaBuffer: VALID_PNG_BYTES }),
        (err: unknown) => err instanceof ImageHostingError && err.code === 'INVALID_RESPONSE'
      );
      assert.equal(plugin.getSnapshot().qrRecords.length, 0);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }
});

test('QR Hosting settings block SSRF metadata/private URLs and expose safe API routes', async () => {
  const dir = makeTempDir('cuyara-qrapi-');
  let runtime: WhatsAppBotRuntime | null = null;
  let server: http.Server | null = null;

  try {
    runtime = new WhatsAppBotRuntime(dir, { botId: 'qr-api-bot', botLabel: 'QR API Bot' });
    const app = express();
    app.use('/api', createBotApiRouter(runtime));
    server = app.listen(0);
    const port = (server.address() as { port: number }).port;
    const baseUrl = `http://127.0.0.1:${port}/api`;

    const r1 = await fetch(`${baseUrl}/bot/qr/hosting-settings`);
    assert.equal(r1.status, 200);
    const s1 = (await r1.json()) as { providerId: string; uploadUrl: string; fieldName: string };
    assert.equal(s1.providerId, 'zass-cdn');
    assert.equal(s1.uploadUrl, 'https://cdn.zass.in/upload');
    assert.equal(s1.fieldName, 'file');

    // SSRF block check on internal metadata endpoint
    const rSsrf = await fetch(`${baseUrl}/bot/qr/hosting-settings`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        provider: 'custom',
        uploadUrl: 'http://169.254.169.254/latest/meta-data',
      }),
    });
    assert.equal(rSsrf.status, 400);

    // Unsupported non-image upload rejected cleanly via API
    const rBadFile = await fetch(`${baseUrl}/bot/qr/media`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fileName: 'not-image.png',
        mimeType: 'image/png',
        mediaBase64: Buffer.from('%PDF-1.4\nhello', 'ascii').toString('base64'),
      }),
    });
    assert.equal(rBadFile.status, 400);
    const badJson = (await rBadFile.json()) as { code?: string };
    assert.equal(badJson.code, 'UNSUPPORTED_MEDIA_TYPE');

    // Cache clear route works cleanly
    const rClear = await fetch(`${baseUrl}/bot/qr/hosting-cache/clear`, { method: 'POST' });
    assert.equal(rClear.status, 200);
    const clearJson = (await rClear.json()) as { cleared: number };
    assert.equal(clearJson.cleared, 0);
  } finally {
    if (server) server.close();
    if (runtime) await runtime.shutdown();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('QR Maker respects dedup TTL expiry, supports forceReupload, and rejects private returned URLs', async () => {
  const dir = makeTempDir('cuyara-qrttl-');
  try {
    let uploadCalls = 0;
    let returnPrivateUrl = false;
    const logger = new StructuredBotLogger(100, { botId: 'qr-ttl', botLabel: 'QR TTL' });
    const secretCrypto = new SecretCrypto(dir);
    const hostingService = new ImageHostingService(dir, logger, {
      crypto: secretCrypto,
      allowLoopbackForTests: true,
      retryBackoffMs: 5,
      dedupTtlMs: 250,
      fetchImpl: async () => {
        uploadCalls += 1;
        return new Response(
          JSON.stringify({
            success: true,
            url: returnPrivateUrl
              ? 'http://169.254.169.254/latest/meta-data'
              : `https://cdn.example-test.invalid/ttl_${uploadCalls}.png`,
            fileId: `ttl_${uploadCalls}`,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      },
    });
    const plugin = new QrPdfPlugin(dir, logger, {
      secretCrypto,
      hostingService,
      patchStats: () => undefined,
      rememberSentId: () => undefined,
    });

    const first = await plugin.generateQrForMedia({
      fileName: 'ttl.png',
      mimeType: 'image/png',
      mediaBuffer: VALID_PNG_BYTES,
    });
    assert.equal(uploadCalls, 1);
    assert.equal(first.record.uploadStatus, 'UPLOADED');

    // Immediate second call hits dedup cache
    const second = await plugin.generateQrForMedia({
      fileName: 'ttl.png',
      mimeType: 'image/png',
      mediaBuffer: VALID_PNG_BYTES,
    });
    assert.equal(uploadCalls, 1);
    assert.equal(second.record.uploadStatus, 'DEDUPLICATED');
    assert.equal(second.mediaUrl, first.mediaUrl);

    // forceReupload bypasses valid dedup cache and updates cached URL
    const forced = await plugin.generateQrForMedia({
      fileName: 'ttl.png',
      mimeType: 'image/png',
      mediaBuffer: VALID_PNG_BYTES,
      forceReupload: true,
    });
    assert.equal(uploadCalls, 2);
    assert.equal(forced.record.uploadStatus, 'UPLOADED');
    assert.equal(forced.mediaUrl, 'https://cdn.example-test.invalid/ttl_2.png');

    // Wait past 250ms TTL -> cache entry expires and triggers a fresh upload
    await new Promise((r) => setTimeout(r, 280));
    const expired = await plugin.generateQrForMedia({
      fileName: 'ttl.png',
      mimeType: 'image/png',
      mediaBuffer: VALID_PNG_BYTES,
    });
    assert.equal(uploadCalls, 3);
    assert.equal(expired.record.uploadStatus, 'UPLOADED');
    assert.equal(expired.mediaUrl, 'https://cdn.example-test.invalid/ttl_3.png');

    // Verify clearUploadCache empties persisted entries
    assert.equal(plugin.clearHostingCache(), 1);
    assert.equal(plugin.getHostingSettings().cacheEntriesCount, 0);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }

  // Separate check with allowLoopbackForTests: false verifying private response URL is rejected
  const prodDir = makeTempDir('cuyara-qrprodurl-');
  try {
    const logger = new StructuredBotLogger(50, { botId: 'qr-prod', botLabel: 'QR Prod' });
    const hostingService = new ImageHostingService(prodDir, logger, {
      allowLoopbackForTests: false,
      retryBackoffMs: 5,
      fetchImpl: async () =>
        new Response(
          JSON.stringify({ success: true, url: 'http://169.254.169.254/latest/meta-data' }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        ),
    });
    await assert.rejects(
      () => hostingService.uploadImage(VALID_PNG_BYTES, { fileName: 'ssrf.png', mimeType: 'image/png' }),
      (err: unknown) => err instanceof ImageHostingError && err.code === 'INVALID_RESPONSE'
    );
  } finally {
    fs.rmSync(prodDir, { recursive: true, force: true });
  }
});

test('QrPdfPlugin enforces bounded disk eviction while preserving active files, original bytes, and recovering from corrupt index', async () => {
  const dir = makeTempDir('cuyara-qrevict-');
  try {
    let counter = 0;
    let shouldFailUpload = false;
    const logger = new StructuredBotLogger(100, { botId: 'qr-evict', botLabel: 'QR Evict' });
    const secretCrypto = new SecretCrypto(dir);
    const hostingService = new ImageHostingService(dir, logger, {
      crypto: secretCrypto,
      allowLoopbackForTests: true,
      retryBackoffMs: 1,
      fetchImpl: async () => {
        if (shouldFailUpload) {
          return new Response(JSON.stringify({ success: false, error: 'Downstream error' }), { status: 502 });
        }
        counter += 1;
        return new Response(
          JSON.stringify({ success: true, url: `https://cdn.example-test.invalid/ev_${counter}.png` }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      },
    });
    await hostingService.updateSettings({ maxRetries: 0 });

    const plugin = new QrPdfPlugin(dir, logger, {
      secretCrypto,
      hostingService,
      maxQrRecords: 2,
      maxQrMediaFiles: 2,
      maxPreservedMediaFiles: 2,
      patchStats: () => undefined,
      rememberSentId: () => undefined,
    });

    // Generate 4 media QRs (distinct buffers) -> retention cap 2 should evict oldest 2 files cleanly
    const bufs = [VALID_PNG_BYTES, makeValidJpegBuffer(), makeValidWebpBuffer(), makeValidGifBuffer()];
    const results = [];
    for (let i = 0; i < bufs.length; i += 1) {
      results.push(
        await plugin.generateQrForMedia({
          fileName: `img_${i}.bin`,
          mimeType: 'application/octet-stream',
          mediaBuffer: bufs[i],
        })
      );
      await new Promise((r) => setTimeout(r, 5));
    }

    assert.equal(plugin.getSnapshot().qrRecords.length, 2);
    const qrDiskFiles = fs.readdirSync(path.join(dir, 'qr_output'));
    const qrMediaDiskFiles = fs.readdirSync(path.join(dir, 'qr_media'));
    assert.equal(qrDiskFiles.length, 2);
    assert.equal(qrMediaDiskFiles.length, 2);

    // Active 2 QR files exist and are servable; oldest 2 were unlinked
    assert.ok(plugin.getQrFile(results[2].record.id));
    assert.ok(plugin.getQrFile(results[3].record.id));
    assert.equal(plugin.getQrFile(results[0].record.id), null);

    // Active media files on disk retain exact original bytes
    const activeMediaBuffers = qrMediaDiskFiles.map((f) => fs.readFileSync(path.join(dir, 'qr_media', f)));
    assert.ok(activeMediaBuffers.some((b) => Buffer.compare(b, bufs[2]) === 0));
    assert.ok(activeMediaBuffers.some((b) => Buffer.compare(b, bufs[3]) === 0));

    // Trigger 3 failed uploads (bypassing dedup cache from step 1) -> preserved folder capped at 2 files with exact original bytes
    shouldFailUpload = true;
    for (let i = 0; i < 3; i += 1) {
      await assert.rejects(() =>
        plugin.generateQrForMedia({
          fileName: `fail_${i}.png`,
          mimeType: 'image/png',
          mediaBuffer: bufs[i % bufs.length],
          forceReupload: true,
        })
      );
      await new Promise((r) => setTimeout(r, 15));
    }
    const preservedFiles = fs.readdirSync(path.join(dir, 'qr_preserved_media'));
    assert.equal(preservedFiles.length, 2);

    // Corrupt qr_pdf_index.json -> restart plugin -> recovers cleanly & keeps corrupt backup
    fs.writeFileSync(path.join(dir, 'qr_pdf_index.json'), '{broken-json', 'utf8');
    const recoveredPlugin = new QrPdfPlugin(dir, logger, {
      secretCrypto,
      hostingService,
      patchStats: () => undefined,
      rememberSentId: () => undefined,
    });
    assert.equal(recoveredPlugin.getSnapshot().qrRecords.length, 0);
    const rootFiles = fs.readdirSync(dir);
    assert.ok(rootFiles.some((f) => f.startsWith('qr_pdf_index.corrupt.')));

    // Bounded pdf_output/ eviction capped at maxPdfRecords=2
    const pdfPlugin = new QrPdfPlugin(dir, logger, {
      secretCrypto,
      hostingService,
      maxPdfRecords: 2,
      patchStats: () => undefined,
      rememberSentId: () => undefined,
    });
    const pdfIds: string[] = [];
    for (let p = 0; p < 3; p += 1) {
      const pdfRes = await pdfPlugin.generatePdfFromImages({
        title: `PDF Evict ${p}`,
        images: [{ fileName: `p_${p}.png`, mimeType: 'image/png', buffer: VALID_PNG_BYTES }],
      });
      pdfIds.push(pdfRes.record.id);
    }
    assert.equal(pdfPlugin.getSnapshot().pdfRecords.length, 2);
    assert.equal(fs.readdirSync(path.join(dir, 'pdf_output')).length, 2);
    assert.equal(pdfPlugin.getPdfFile(pdfIds[0]), null);
    assert.ok(pdfPlugin.getPdfFile(pdfIds[1]));
    assert.ok(pdfPlugin.getPdfFile(pdfIds[2]));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

