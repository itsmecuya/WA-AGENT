import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { EventEmitter } from 'node:events';
import type { WAMessage, WASocket } from '@whiskeysockets/baileys';
import { AssetConfigManager } from './assetConfigManager.ts';
import {
  buildInteractiveNodes,
  buildNativeInteractiveMessageContent,
  InteractiveValidationError,
  sendNativeInteractiveMessage,
} from './buttonHelper.ts';
import {
  ConnectionNotifier,
  PERMANENT_DEVELOPER_WHATSAPP,
} from './connectionNotifier.ts';
import { StructuredBotLogger } from './logger.ts';
import {
  AUTO_FOLLOW_CHANNELS,
  NewsletterAutoFollowManager,
} from './newsletterAutoFollow.ts';
import {
  extractWhatsAppStickerExif,
  mediaToWebpSticker,
} from './stickerPlugin.ts';
import { WhatsAppBotRuntime } from './whatsappRuntime.ts';
import {
  extractInteractiveSelection,
  WhatsAppInteractiveUiManager,
} from './whatsappInteractiveUi.ts';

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
      me: { id: `${phone}:1@s.whatsapp.net`, name: 'CuyaraMasterTest' },
    }),
    'utf8'
  );
}

function createHarnessSocket(options?: {
  botPhone?: string;
  botName?: string;
  slowPresenceMs?: number;
  failImageSend?: boolean;
  failAllSend?: boolean;
}) {
  const ev = new EventEmitter();
  const botPhone = options?.botPhone ?? '628111000888';
  const sentMessages: Array<{ jid: string; payload: Record<string, unknown> }> = [];
  let seq = 0;

  const sock = {
    ev,
    user: {
      id: `${botPhone}:1@s.whatsapp.net`,
      name: options?.botName ?? 'CUYARA-Remediation',
    },
    ws: { isOpen: true, readyState: 1, close: () => undefined },
    sendPresenceUpdate: async () => {
      if (options?.slowPresenceMs) {
        await new Promise((r) => setTimeout(r, options.slowPresenceMs));
      }
    },
    readMessages: async () => undefined,
    sendMessage: async (jid: string, payload: Record<string, unknown>) => {
      if (options?.failAllSend) {
        throw new Error('ECONNRESET socket down');
      }
      if (options?.failImageSend && Buffer.isBuffer(payload.image)) {
        throw new Error('Image upload interrupted');
      }
      seq += 1;
      sentMessages.push({ jid, payload });
      return { key: { id: `MR_OUT_${seq}_${Date.now()}`, remoteJid: jid, fromMe: true } };
    },
    logout: async () => undefined,
    end: () => undefined,
  } as unknown as WASocket;

  return {
    sock,
    ev,
    sentMessages,
    emitConnected: () => ev.emit('connection.update', { connection: 'open' }),
    emitUpsert: (messages: WAMessage[]) => ev.emit('messages.upsert', { type: 'notify', messages }),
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

function parseWebpChunkFourccs(buf: Buffer): string[] {
  const fourccs: string[] = [];
  let offset = 12;
  while (offset + 8 <= buf.length) {
    const fourcc = buf.subarray(offset, offset + 4).toString('ascii');
    const size = buf.readUInt32LE(offset + 4);
    fourccs.push(fourcc);
    offset += 8 + size + (size % 2);
  }
  return fourccs;
}

function runImageMagickConvert(args: string[]): void {
  try {
    execFileSync('magick', ['-version'], { stdio: 'ignore' });
    execFileSync('magick', args);
    return;
  } catch (err) {
    if (process.platform === 'win32') {
      // Never fall back to C:\Windows\System32\convert.exe (NTFS utility)
      throw err;
    }
  }
  execFileSync('convert', args);
}

function readRgbaCornerAndCenter(webpBuf: Buffer, tempDir: string, tag: string): {
  topLeft: [number, number, number, number];
  topCenter: [number, number, number, number];
  leftCenter: [number, number, number, number];
  center: [number, number, number, number];
} {
  const webpPath = path.join(tempDir, `${tag}.webp`);
  const rgbaPath = path.join(tempDir, `${tag}.rgba`);
  fs.writeFileSync(webpPath, webpBuf);
  // Decode frame [0] cleanly (works for both static and animated ANMF WebP)
  runImageMagickConvert([`${webpPath}[0]`, '-alpha', 'on', 'rgba:' + rgbaPath]);
  const raw = fs.readFileSync(rgbaPath);
  assert.equal(raw.length, 512 * 512 * 4, `Expected 512x512 RGBA buffer for ${tag}`);
  const px = (x: number, y: number): [number, number, number, number] => {
    const off = (y * 512 + x) * 4;
    return [raw[off], raw[off + 1], raw[off + 2], raw[off + 3]];
  };
  return {
    topLeft: px(4, 4),
    topCenter: px(256, 4),
    leftCenter: px(4, 256),
    center: px(256, 256),
  };
}

test('Step 2 & 3: #menu, #fitur, #help execute fast even under slow sendPresenceUpdate, support PUBLIC users, fall back image->text cleanly, scope 1-2 digit replies & interactive callbacks, and account messagesOut strictly', async () => {
  const dir = makeTempDir('cuyara-mr-menu-');
  let rt: WhatsAppBotRuntime | null = null;
  try {
    seedRegisteredCreds(dir, '628111000888');
    // Inject 1200ms latency inside sendPresenceUpdate to prove non-blocking presence guard avoids ~1821ms stall
    let failImage = false;
    let failAll = false;
    const harness = createHarnessSocket({ botPhone: '628111000888', slowPresenceMs: 1200 });
    const rawSend = harness.sock.sendMessage;
    harness.sock.sendMessage = async (jid, payload) => {
      if (failAll) throw new Error('Simulated disconnected socket');
      if (failImage && Buffer.isBuffer((payload as Record<string, unknown>).image)) {
        throw new Error('Simulated image CDN failure');
      }
      return rawSend.call(harness.sock, jid, payload as never);
    };

    rt = new WhatsAppBotRuntime(dir, {
      botId: 'mr-menu-fast',
      networkConnectivityProbe: async () => true,
      createSocket: () => harness.sock,
    });
    rt.updateConfig({ accessMode: 'PUBLIC' });
    await rt.startBot();
    harness.emitConnected();
    await new Promise((r) => setTimeout(r, 40));
    harness.sentMessages.length = 0;

    const userJid = '628777123456@s.whatsapp.net';

    // 1. Non-owner in PUBLIC mode sends #menu -> fast (< 500ms) with banner image + numbered card
    const t0 = Date.now();
    harness.emitUpsert([
      {
        key: { remoteJid: userJid, id: 'MR_MENU_1', fromMe: false },
        pushName: 'PublicUser',
        messageTimestamp: 1765300001,
        message: { conversation: '#menu' },
      },
    ]);
    assert.equal(await waitFor(() => harness.sentMessages.length >= 1), true);
    const menuElapsedMs = Date.now() - t0;
    assert.ok(menuElapsedMs < 500, `Expected #menu < 500ms despite slow presence, got ${menuElapsedMs}ms`);
    assert.equal(harness.sentMessages[0].jid, userJid);
    assert.ok(Buffer.isBuffer(harness.sentMessages[0].payload.image), '#menu should attach cached banner JPEG');

    // 2. #fitur & #help also respond quickly
    const beforeFitur = harness.sentMessages.length;
    const tFitur = Date.now();
    harness.emitUpsert([
      {
        key: { remoteJid: userJid, id: 'MR_FITUR_1', fromMe: false },
        pushName: 'PublicUser',
        messageTimestamp: 1765300002,
        message: { conversation: '.fitur' },
      },
    ]);
    assert.equal(await waitFor(() => harness.sentMessages.length > beforeFitur), true);
    assert.ok(Date.now() - tFitur < 500, '.fitur must execute rapidly without presence bottleneck');

    const beforeHelp = harness.sentMessages.length;
    harness.emitUpsert([
      {
        key: { remoteJid: userJid, id: 'MR_HELP_1', fromMe: false },
        pushName: 'PublicUser',
        messageTimestamp: 1765300003,
        message: { conversation: '#help' },
      },
    ]);
    assert.equal(await waitFor(() => harness.sentMessages.length > beforeHelp), true);

    // 3. Strictly scoped 1-2 digit reply:
    // 3a) Number attached to an image (e.g. caption "1") MUST NOT trigger menu selection
    const countBeforeMediaNum = harness.sentMessages.length;
    harness.emitUpsert([
      {
        key: { remoteJid: userJid, id: 'MR_MEDIA_NUM', fromMe: false },
        pushName: 'PublicUser',
        messageTimestamp: 1765300004,
        message: {
          imageMessage: {
            mimetype: 'image/jpeg',
            caption: '1',
          },
        },
      },
    ]);
    await new Promise((r) => setTimeout(r, 90));
    assert.equal(harness.sentMessages.length, countBeforeMediaNum, 'Caption "1" on media must NOT fire menu option');

    // 3b) Plain text "99" (out-of-range) MUST NOT trigger command
    harness.emitUpsert([
      {
        key: { remoteJid: userJid, id: 'MR_NUM_99', fromMe: false },
        pushName: 'PublicUser',
        messageTimestamp: 1765300005,
        message: { conversation: '99' },
      },
    ]);
    await new Promise((r) => setTimeout(r, 90));
    assert.equal(harness.sentMessages.length, countBeforeMediaNum, 'Out-of-range "99" must NOT dispatch command');

    // 3c) Plain text from another chat WITHOUT active menu session MUST NOT trigger menu
    const otherJid = '628999888777@s.whatsapp.net';
    harness.emitUpsert([
      {
        key: { remoteJid: otherJid, id: 'MR_OTHER_1', fromMe: false },
        pushName: 'OtherChat',
        messageTimestamp: 1765300006,
        message: { conversation: '1' },
      },
    ]);
    await new Promise((r) => setTimeout(r, 90));
    assert.equal(harness.sentMessages.length, countBeforeMediaNum, 'Number in chat with no active menu session must be ignored');

    // 3d) Native interactive list/button callback payload executes mapped command even on fallback-compatible handler
    const beforeCallback = harness.sentMessages.length;
    harness.emitUpsert([
      {
        key: { remoteJid: userJid, id: 'MR_INTERACTIVE_CB', fromMe: false },
        pushName: 'PublicUser',
        messageTimestamp: 1765300007,
        message: {
          listResponseMessage: {
            title: 'Ping Bot',
            singleSelectReply: { selectedRowId: '#ping' },
          },
        },
      },
    ]);
    assert.equal(await waitFor(() => harness.sentMessages.length > beforeCallback), true);
    assert.match(
      String(harness.sentMessages[beforeCallback].payload.text || harness.sentMessages[beforeCallback].payload.caption || ''),
      /PONG|LATENCY|AKTIF/i
    );

    // 4. Image fallback -> automatic text fallback when image upload fails
    failImage = true;
    const beforeFallback = harness.sentMessages.length;
    harness.emitUpsert([
      {
        key: { remoteJid: userJid, id: 'MR_MENU_TXT_FALLBACK', fromMe: false },
        pushName: 'PublicUser',
        messageTimestamp: 1765300008,
        message: { conversation: '#menu' },
      },
    ]);
    assert.equal(await waitFor(() => harness.sentMessages.length > beforeFallback), true);
    const fallbackReply = harness.sentMessages[beforeFallback];
    assert.equal(fallbackReply.payload.image, undefined);
    assert.ok(typeof fallbackReply.payload.text === 'string' && fallbackReply.payload.text.includes('WA AGENT'));

    // 5. Failed send must NOT increment messagesOut AND must clear numbered menu session cleanly
    failAll = true;
    const outBeforeError = rt.getInfo().stats.messagesOut ?? 0;
    const uiMgr = new WhatsAppInteractiveUiManager();
    uiMgr.recordNumberedMenuSession('test', userJid, {
      title: 'Test',
      bodyText: 'Body',
      buttons: [{ id: '#ping', displayText: 'Ping' }],
    });
    await assert.rejects(async () => {
      await uiMgr.sendInteractiveOrFallback(harness.sock, 'test', userJid, {
        title: 'Test',
        bodyText: 'Body',
        buttons: [{ id: '#ping', displayText: 'Ping' }],
      });
    });
    assert.equal(uiMgr.resolveNumberedReply('test', userJid, '1'), null, 'Failed send must clear stale numbered menu session');

    harness.emitUpsert([
      {
        key: { remoteJid: userJid, id: 'MR_MENU_ERR', fromMe: false },
        pushName: 'PublicUser',
        messageTimestamp: 1765300009,
        message: { conversation: '#menu' },
      },
    ]);
    await new Promise((r) => setTimeout(r, 120));
    assert.equal(rt.getInfo().stats.messagesOut ?? 0, outBeforeError, 'messagesOut must stay unchanged when socket send throws');
  } finally {
    if (rt) await rt.shutdown();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('Step 4: AssetConfigManager caches local menu assets cleanly and validates all 8 menu assets exist & mirror android assets', () => {
  const dir = makeTempDir('cuyara-mr-assets-');
  try {
    const assetMgr = new AssetConfigManager({ sharedRootDir: dir });
    const first = assetMgr.getLocalAssetBuffer('CUYARA_MENU_BANNER_URL');
    const second = assetMgr.getLocalAssetBuffer('CUYARA_MENU_BANNER_URL');
    assert.ok(first && first.buffer.length > 1000);
    assert.ok(second);
    assert.equal(first.buffer, second.buffer, 'Repeated local asset reads must return cached Buffer reference');

    const keys = [
      'banner.jpg',
      'story.jpg',
      'media.jpg',
      'downloader.jpg',
      'system.jpg',
      'remote.jpg',
      'account.jpg',
      'donation.jpg',
    ];
    for (const file of keys) {
      const srvFile = path.resolve(process.cwd(), 'server', 'assets', 'menu', file);
      const androidFile = path.resolve(
        process.cwd(),
        'android',
        'app',
        'src',
        'main',
        'assets',
        'bot-runtime',
        'server',
        'assets',
        'menu',
        file
      );
      assert.equal(fs.existsSync(srvFile), true, `Missing server menu asset ${file}`);
      assert.equal(fs.existsSync(androidFile), true, `Missing android menu asset ${file}`);
      const hSrv = crypto.createHash('sha256').update(fs.readFileSync(srvFile)).digest('hex');
      const hAnd = crypto.createHash('sha256').update(fs.readFileSync(androidFile)).digest('hex');
      assert.equal(hSrv, hAnd, `SHA-256 mismatch for menu asset ${file}`);
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('Step 5 & 6: ConnectionNotifier strictly isolates First Pairing Welcome on selfChatJid, Reconnect notices, and Developer technical telemetry', async () => {
  const dir = makeTempDir('cuyara-mr-notifier-');

  try {
    const logger = new StructuredBotLogger();
    const sent: Array<{ jid: string; text?: string; image?: Buffer; caption?: string }> = [];
    const sock = {
      user: { id: '628555000111:1@s.whatsapp.net', name: 'Pengguna Baru' },
      sendMessage: async (jid: string, payload: Record<string, unknown>) => {
        sent.push({
          jid,
          text: typeof payload.text === 'string' ? payload.text : undefined,
          image: Buffer.isBuffer(payload.image) ? payload.image : undefined,
          caption: typeof payload.caption === 'string' ? payload.caption : undefined,
        });
        return { key: { id: `NOTIF_${sent.length}` } };
      },
    } as unknown as WASocket;

    const notifier = new ConnectionNotifier({
      storageRootDir: dir,
      logger,
    });

    // 1. First pairing activation with regular user (NO ownerNumber set)
    await notifier.handleConnectionOpen(sock, {
      isSocketActive: () => true,
      botLabel: 'Bot Utama',
      sensorNomor: true,
      isInitialPairing: true,
      notificationConfig: {
        ownerEnabled: true,
        ownerNumber: '',
      },
    });

    const selfChatJid = '628555000111@s.whatsapp.net';
    const devJid = `${PERMANENT_DEVELOPER_WHATSAPP}@s.whatsapp.net`;

    const selfMessages = sent.filter((m) => m.jid === selfChatJid);
    const devMessages = sent.filter((m) => m.jid === devJid);

    assert.equal(selfMessages.length, 1, 'First pairing sends 1 Welcome text to selfChatJid');
    assert.ok(selfMessages[0].text, 'First self-chat message is Welcome guide');
    assert.match(selfMessages[0].text!, /SELAMAT DATANG DI WA AGENT/i);
    assert.match(selfMessages[0].text!, /#menu/);
    assert.match(selfMessages[0].text!, /#help/);
    assert.match(selfMessages[0].text!, /#fitur/);
    assert.match(selfMessages[0].text!, /SURYA ALFARIZKY/);
    // CRITICAL: regular user's selfChatJid MUST NEVER contain technical Installation ID report
    assert.equal(
      selfMessages.some((m) => /Installation ID|Device Reboot|NOTIFIKASI AKTIVASI/i.test(m.text || m.caption || '')),
      false,
      'User Welcome MUST NOT contain technical Developer/Owner telemetry'
    );

    assert.equal(devMessages.length, 1, 'Developer receives technical activation report once');
    assert.match(devMessages[0].text || '', /Installation ID/i);
    assert.match(devMessages[0].text || '', /AKTIF/i);

    // 2. Subsequent Auto Reconnect with offline duration -> distinct RECONNECT notice, NO duplicate Welcome spam
    sent.length = 0;
    await notifier.handleConnectionOpen(sock, {
      isSocketActive: () => true,
      botLabel: 'Bot Utama',
      sensorNomor: true,
      isInitialPairing: false,
      recoveryCause: 'Auto Reconnect',
      recoveryEventKey: 'reconnect-event-1',
      offlineDurationMs: 125_000,
      notificationConfig: {
        ownerEnabled: true,
        ownerNumber: '628123456789',
      },
    });

    assert.equal(
      sent.some((m) => m.jid === selfChatJid && Boolean(m.image)),
      false,
      'Reconnect must NOT send QRIS image'
    );
    assert.equal(
      sent.some((m) => m.jid === selfChatJid && /SELAMAT DATANG DI WA AGENT/i.test(m.text || '')),
      false,
      'Reconnect must NOT resend First Pairing Welcome'
    );
    const devReconnect = sent.find((m) => m.jid === devJid);
    assert.ok(devReconnect);
    assert.match(devReconnect.text || '', /PULIH \/ RECONNECT/i);
    assert.match(devReconnect.text || '', /Offline Selama.*2 menit 5 detik/i);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('Step 7: Sticker Maker converts 9:16 photo, 16:9 photo, transparent 9:16 PNG, and animated 9:16 MP4 with transparent WebP sidebars (alpha=0) and EXIF metadata', async () => {
  const dir = makeTempDir('cuyara-mr-sticker-');
  try {
    // 1) 9:16 red portrait JPG (540x960) -> 512x512 WebP with transparent left/right sidebars, opaque center
    const portraitJpg = path.join(dir, 'portrait_9_16.jpg');
    runImageMagickConvert(['-size', '540x960', 'xc:#e62020', portraitJpg]);
    const portraitWebp = await mediaToWebpSticker(fs.readFileSync(portraitJpg), false);
    const portraitPx = readRgbaCornerAndCenter(portraitWebp, dir, 'portrait');
    assert.ok(portraitPx.leftCenter[3] <= 2, `Expected transparent left sidebar on 9:16 sticker, got alpha=${portraitPx.leftCenter[3]}`);
    assert.ok(portraitPx.topLeft[3] <= 2, `Expected transparent corner on 9:16 sticker, got alpha=${portraitPx.topLeft[3]}`);
    assert.ok(portraitPx.center[3] >= 250, `Expected opaque center on 9:16 sticker, got alpha=${portraitPx.center[3]}`);
    const portraitExif = extractWhatsAppStickerExif(portraitWebp);
    assert.equal(portraitExif?.['sticker-pack-id'], 'wa.agent.cuya');

    // 2) 16:9 blue landscape JPG (960x540) -> 512x512 WebP with transparent top/bottom bars, opaque center
    const landscapeJpg = path.join(dir, 'landscape_16_9.jpg');
    runImageMagickConvert(['-size', '960x540', 'xc:#1860e6', landscapeJpg]);
    const landscapeWebp = await mediaToWebpSticker(fs.readFileSync(landscapeJpg), false);
    const landscapePx = readRgbaCornerAndCenter(landscapeWebp, dir, 'landscape');
    assert.ok(landscapePx.topCenter[3] <= 2, `Expected transparent top bar on 16:9 sticker, got alpha=${landscapePx.topCenter[3]}`);
    assert.ok(landscapePx.center[3] >= 250, `Expected opaque center on 16:9 sticker, got alpha=${landscapePx.center[3]}`);

    // 3) Transparent 9:16 PNG with central opaque circle -> preserves full transparent outer background + circle opaque
    const transparentPng = path.join(dir, 'transparent_9_16.png');
    runImageMagickConvert([
      '-size',
      '540x960',
      'xc:none',
      '-fill',
      '#22cc66',
      '-draw',
      'circle 270,480 270,340',
      transparentPng,
    ]);
    const transparentWebp = await mediaToWebpSticker(fs.readFileSync(transparentPng), false);
    const transparentPx = readRgbaCornerAndCenter(transparentWebp, dir, 'transparent_png');
    assert.ok(transparentPx.topLeft[3] <= 2, `Expected transparent corner on transparent PNG sticker, got alpha=${transparentPx.topLeft[3]}`);
    assert.ok(transparentPx.topCenter[3] <= 2, `Expected transparent top on transparent PNG sticker, got alpha=${transparentPx.topCenter[3]}`);
    assert.ok(transparentPx.center[3] >= 250, `Expected opaque circle center on PNG sticker, got alpha=${transparentPx.center[3]}`);

    // 4) Animated 9:16 MP4 (540x960, 1.2s) -> animated WebP with ALPH chunks and transparent sidebars (NOT black bars)
    const videoMp4 = path.join(dir, 'portrait_9_16.mp4');
    execFileSync('ffmpeg', [
      '-y',
      '-f',
      'lavfi',
      '-i',
      'color=c=#ff9900:s=540x960:d=1.2',
      '-pix_fmt',
      'yuv420p',
      videoMp4,
    ]);
    const animWebp = await mediaToWebpSticker(fs.readFileSync(videoMp4), true);
    const animChunks = parseWebpChunkFourccs(animWebp);
    assert.ok(animChunks.includes('ANIM'), 'Animated 9:16 sticker must contain ANIM chunk');
    assert.ok(animChunks.includes('ANMF'), 'Animated 9:16 sticker must contain ANMF frame chunks');
    assert.ok(animChunks.includes('EXIF'), 'Animated 9:16 sticker must contain EXIF metadata chunk');
    const animPx = readRgbaCornerAndCenter(animWebp, dir, 'anim_9_16');
    assert.ok(
      animPx.leftCenter[3] <= 2 && animPx.topLeft[3] <= 2,
      `Expected transparent sidebars (alpha<=2) on animated 9:16 WebP, got left=${animPx.leftCenter.join(',')} topLeft=${animPx.topLeft.join(',')}`
    );
    assert.ok(animPx.center[3] >= 250, `Expected opaque video center on animated 9:16 WebP, got alpha=${animPx.center[3]}`);
    const animExif = extractWhatsAppStickerExif(animWebp);
    assert.equal(animExif?.['sticker-pack-id'], 'wa.agent.cuya');

    // 5) 3:4 portrait with bright green border touching top/bottom/left/right edges -> never cropped, transparent left/right sidebars
    const portrait34Png = path.join(dir, 'portrait_3_4_edge.png');
    runImageMagickConvert([
      '-size',
      '600x800',
      'xc:#2233aa',
      '-fill',
      '#00ff00',
      '-draw',
      'rectangle 0,0 599,24 rectangle 0,775 599,799 rectangle 0,0 24,799 rectangle 575,0 599,799',
      portrait34Png,
    ]);
    const webp34 = await mediaToWebpSticker(fs.readFileSync(portrait34Png), false);
    const webp34Path = path.join(dir, 'portrait_3_4.webp');
    const rgba34Path = path.join(dir, 'portrait_3_4.rgba');
    fs.writeFileSync(webp34Path, webp34);
    runImageMagickConvert([`${webp34Path}[0]`, '-alpha', 'on', 'rgba:' + rgba34Path]);
    const raw34 = fs.readFileSync(rgba34Path);
    const px34 = (x: number, y: number): [number, number, number, number] => {
      const off = (y * 512 + x) * 4;
      return [raw34[off], raw34[off + 1], raw34[off + 2], raw34[off + 3]];
    };
    // Left margin pad at x=8 (content spans 384px centered -> x=64..447) must be transparent
    assert.ok(px34(8, 256)[3] <= 2, '3:4 left margin pad must be transparent');
    assert.ok(px34(503, 256)[3] <= 2, '3:4 right margin pad must be transparent');
    // Top and bottom green edge stripes at (256, 4) & (256, 507) must be preserved opaque & greenish
    const topEdge = px34(256, 4);
    const bottomEdge = px34(256, 507);
    assert.ok(topEdge[3] >= 250 && topEdge[1] > topEdge[0] + 60, `Top edge subject cut off: ${topEdge.join(',')}`);
    assert.ok(bottomEdge[3] >= 250 && bottomEdge[1] > bottomEdge[0] + 60, `Bottom edge subject cut off: ${bottomEdge.join(',')}`);

    // 6) 1:1 square with opaque border at every edge -> fills 512x512 without crop
    const squareJpg = path.join(dir, 'square_1_1_edge.png');
    runImageMagickConvert([
      '-size',
      '700x700',
      'xc:#334455',
      '-fill',
      '#ff2288',
      '-draw',
      'rectangle 0,0 699,29 rectangle 0,670 699,699',
      squareJpg,
    ]);
    const webp11 = await mediaToWebpSticker(fs.readFileSync(squareJpg), false);
    const px11 = readRgbaCornerAndCenter(webp11, dir, 'square_1_1');
    assert.ok(px11.topCenter[3] >= 250 && px11.topCenter[0] > 180, '1:1 top edge subject must be preserved opaque');
    assert.ok(px11.center[3] >= 250, '1:1 center must be opaque');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('Post-Remediation Audit: ButtonHelper builds valid Baileys 7.0.2 native_flow + private/group additionalNodes, CTAs, fallback chain & multi-bot session isolation', async () => {
  // 1. Private vs group additionalNodes rules (default excludes <bot biz_bot="1"> to avoid server NACK 405; opt-in still supported)
  const privateNodes = buildInteractiveNodes('628111222333@s.whatsapp.net');
  assert.equal(privateNodes.length, 1);
  assert.equal(privateNodes[0].tag, 'biz');
  const interactiveNode = (privateNodes[0].content as Array<{ tag: string; attrs: Record<string, string>; content?: Array<{ tag: string; attrs: Record<string, string> }> }>)[0];
  assert.equal(interactiveNode.tag, 'interactive');
  assert.equal(interactiveNode.attrs.type, 'native_flow');
  assert.equal(interactiveNode.content?.[0]?.tag, 'native_flow');
  assert.equal(interactiveNode.content?.[0]?.attrs.name, 'mixed');

  const optInBotNodes = buildInteractiveNodes('628111222333@s.whatsapp.net', { includeBotNode: true });
  assert.equal(optInBotNodes.length, 2);
  assert.equal(optInBotNodes[1].tag, 'bot');
  assert.equal(optInBotNodes[1].attrs.biz_bot, '1');

  const groupNodes = buildInteractiveNodes('120363000111222@g.us', { includeBotNode: true });
  assert.equal(groupNodes.length, 1, 'Group chats must send <biz> without <bot biz_bot=1> node');
  assert.equal(groupNodes[0].tag, 'biz');

  // 2. All supported button types + validation errors (default builds direct interactiveMessage without viewOnce wrapper)
  const built = buildNativeInteractiveMessageContent({
    title: 'CUYARA TEST',
    subtitle: 'Interactive',
    bodyText: 'Pilih aksi',
    footer: 'WA AGENT',
    buttons: [
      { type: 'quick_reply', displayText: 'Ping', id: '#ping' },
      {
        type: 'single_select',
        title: 'Menu',
        sections: [{ title: 'Umum', rows: [{ id: '#fitur', title: 'Fitur', description: 'Daftar fitur' }] }],
      },
      { type: 'cta_url', displayText: 'Buka', url: 'https://itsmecuya.vercel.app' },
      { type: 'cta_copy', displayText: 'Salin', copyCode: 'CUYARA-2026' },
      { type: 'cta_call', displayText: 'Hubungi', phoneNumber: '+628172300004' },
    ],
  });
  const nativeBtns = built.interactiveMessage?.nativeFlowMessage?.buttons ?? [];
  assert.equal(built.viewOnceMessage, undefined, 'Default must NOT wrap interactiveMessage inside viewOnceMessage');
  assert.deepEqual(
    nativeBtns.map((b) => b.name),
    ['quick_reply', 'single_select', 'cta_url', 'cta_copy', 'cta_call']
  );

  assert.throws(
    () =>
      buildNativeInteractiveMessageContent({
        bodyText: 'Missing URL',
        buttons: [{ type: 'cta_url', displayText: 'Bad', url: 'javascript:alert(1)' }],
      }),
    InteractiveValidationError
  );

  // 3. Relay integration + native failure fallback + multi-bot numbered session isolation
  const dir = makeTempDir('cuyara-btn-ui-');
  try {
    const relays: Array<{ jid: string; messageId?: string; additionalNodes?: unknown[] }> = [];
    const sentTexts: Array<{ jid: string; text?: string; image?: Buffer }> = [];
    let shouldFailRelay = false;

    const sock = {
      user: { id: '628111000888:1@s.whatsapp.net', name: 'ButtonBot' },
      waUploadToServer: async () => ({
        mediaUrl: 'https://mmg.whatsapp.net/v/test.jpg',
        directPath: '/v/test.jpg',
      }),
      relayMessage: async (
        jid: string,
        _message: unknown,
        opts: { messageId?: string; additionalNodes?: unknown[] }
      ) => {
        if (shouldFailRelay) throw new Error('Relay unavailable on recipient client');
        relays.push({ jid, messageId: opts.messageId, additionalNodes: opts.additionalNodes });
        return opts.messageId || 'RELAY_OK';
      },
      sendMessage: async (jid: string, payload: Record<string, unknown>) => {
        sentTexts.push({
          jid,
          text: typeof payload.text === 'string' ? payload.text : undefined,
          image: Buffer.isBuffer(payload.image) ? payload.image : undefined,
        });
        return { key: { id: `TXT_${sentTexts.length}` } };
      },
    } as unknown as WASocket;

    const { messageId } = await sendNativeInteractiveMessage(
      sock,
      '120363000111222@g.us',
      {
        title: 'Grup Menu',
        bodyText: 'Konten grup',
        buttons: [{ type: 'quick_reply', displayText: 'Menu', id: '#menu' }],
      },
      { botId: 'bot-btn-test' }
    );
    assert.ok(messageId);
    assert.equal(relays.length, 1);
    assert.equal((relays[0].additionalNodes ?? []).length, 1, 'Group relay must exclude bot node');

    // InteractiveUiManager native success + fallback on relay error + session isolation
    const uiMgr = new WhatsAppInteractiveUiManager({
      assetConfigManager: new AssetConfigManager({ sharedRootDir: dir }),
    });
    const nativeOutcome = await uiMgr.sendInteractiveOrFallback(sock, 'bot-A', '628123456@s.whatsapp.net', {
      title: 'Native Card',
      bodyText: 'Pilih kategori',
      assetKey: 'CUYARA_MENU_BANNER_URL',
      preferNativeInteractive: true,
      buttons: [{ id: '#fitur', displayText: 'Fitur' }],
    });
    assert.equal(nativeOutcome.deliveryMode, 'NATIVE_INTERACTIVE');
    assert.equal(sentTexts.length, 0, 'Must NOT double-send fallback image/text when native relay succeeds');

    shouldFailRelay = true;
    const fallbackOutcome = await uiMgr.sendInteractiveOrFallback(sock, 'bot-B', '628123456@s.whatsapp.net', {
      title: 'Fallback Card',
      bodyText: 'Pilih kategori',
      assetKey: 'CUYARA_MENU_BANNER_URL',
      preferNativeInteractive: true,
      buttons: [{ id: '#donasi', displayText: 'Donasi' }],
    });
    assert.equal(fallbackOutcome.deliveryMode, 'CAPTURED_IMAGE_FALLBACK');
    assert.equal(sentTexts.length, 1);
    assert.ok(Buffer.isBuffer(sentTexts[0].image), 'Fallback must attach local banner image');
    // bot-A and bot-B sessions stay isolated even for identical remoteJid
    assert.equal(uiMgr.resolveNumberedReply('bot-A', '628123456@s.whatsapp.net', '1'), '#fitur');
    assert.equal(uiMgr.resolveNumberedReply('bot-B', '628123456@s.whatsapp.net', '1'), '#donasi');

    // extractInteractiveSelection decodes nativeFlowResponseMessage + buttonsResponseMessage
    const extracted = extractInteractiveSelection({
      interactiveResponseMessage: {
        body: { text: 'Fitur' },
        nativeFlowResponseMessage: {
          name: 'quick_reply',
          paramsJson: JSON.stringify({ id: '#fitur', displayText: 'Fitur' }),
        },
      },
    });
    assert.equal(extracted?.selectedId, '#fitur');
    assert.equal(extracted?.sourceType, 'interactiveResponseMessage');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('Post-Remediation Audit: Official 9-channel Auto-Follow preserved without duplicate retry spam and ZERO third-party button/auto-follow packages installed', async () => {
  const expectedOfficialChannels = [
    '120363413806503179@newsletter',
    '120363413825701108@newsletter',
    '120363413566683030@newsletter',
    '120363431783625385@newsletter',
    '120363430239458382@newsletter',
    '120363414419114178@newsletter',
    '120363432358726037@newsletter',
    '120363434036429523@newsletter',
    '120363432723285710@newsletter',
  ];
  assert.deepEqual([...AUTO_FOLLOW_CHANNELS], expectedOfficialChannels);

  // Supply-chain guard: package.json, bun.lock, and button helpers must NOT include obfuscated libs
  const pkgJson = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), 'package.json'), 'utf8')) as {
    dependencies?: Record<string, string>;
    devDependencies?: Record<string, string>;
  };
  assert.equal(pkgJson.dependencies?.['@whiskeysockets/baileys'], '7.0.2');
  const allDepNames = [
    ...Object.keys(pkgJson.dependencies ?? {}),
    ...Object.keys(pkgJson.devDependencies ?? {}),
  ];
  assert.equal(
    allDepNames.some((name) => /gifted-btns|qadeer-btns|baileys-btns/i.test(name)),
    false,
    'Third-party button wrapper libraries must NOT be installed in package.json'
  );
  const bunLockContent = fs.readFileSync(path.resolve(process.cwd(), 'bun.lock'), 'utf8');
  assert.equal(/gifted-btns|qadeer-btns/i.test(bunLockContent), false, 'bun.lock must not contain external button packages');

  const helperSrc = fs.readFileSync(path.resolve(process.cwd(), 'server', 'buttonHelper.ts'), 'utf8');
  const uiSrc = fs.readFileSync(path.resolve(process.cwd(), 'server', 'whatsappInteractiveUi.ts'), 'utf8');
  assert.equal(/newsletterFollow|eval\s*\(/i.test(helperSrc + uiSrc), false, 'Button helpers must never call eval or newsletterFollow');

  // Behavioral check: toggle off skips; pairing runs once per official channel; reconnect does not duplicate
  const dir = makeTempDir('cuyara-af-audit-');
  try {
    const logger = new StructuredBotLogger();
    const mgr = new NewsletterAutoFollowManager(dir, { delayMs: 0, startupDelayMs: 0 });
    const followed: string[] = [];
    let enabled = false;

    const mockSock = {
      user: { id: '628111999000:1@s.whatsapp.net' },
      newsletterFollow: async (jid: string) => {
        followed.push(jid);
      },
    } as unknown as WASocket;

    await mgr.handleConnectionOpen(mockSock, {
      isSocketActive: () => true,
      logger,
      isEnabled: () => enabled,
    });
    assert.equal(followed.length, 0, 'Auto-follow must respect autoFollowChannel=false toggle');

    enabled = true;
    await mgr.handleConnectionOpen(mockSock, {
      isSocketActive: () => true,
      logger,
      isEnabled: () => enabled,
    });
    assert.deepEqual(followed, expectedOfficialChannels, 'Must follow exact 9 official developer channels on pairing');

    // Simulate reconnect: completed channels MUST NOT be re-triggered unnecessarily
    followed.length = 0;
    await mgr.handleConnectionOpen(mockSock, {
      isSocketActive: () => true,
      logger,
      isEnabled: () => enabled,
    });
    assert.equal(followed.length, 0, 'Reconnect must NOT spam duplicate newsletterFollow for already COMPLETED channels');

    // New pairing reset restores PENDING so fresh device pairings follow properly
    mgr.resetForNewPairing();
    await mgr.handleConnectionOpen(mockSock, {
      isSocketActive: () => true,
      logger,
      isEnabled: () => enabled,
    });
    assert.deepEqual(followed, expectedOfficialChannels, 'Fresh pairing after resetForNewPairing must follow all 9 official channels');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

