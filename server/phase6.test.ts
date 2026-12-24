import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import type { WAMessage, WASocket } from '@whiskeysockets/baileys';
import { startCuyaraServer } from '../server.ts';
import { CommandHandler } from './commandHandler.ts';
import { ConfigManager } from './configManager.ts';
import {
  ConnectionNotifier,
  CUYARA_BRAND_FOOTER,
} from './connectionNotifier.ts';
import { ContactManager } from './contactManager.ts';
import { StructuredBotLogger } from './logger.ts';
import { extractTikTokVideoCandidatesFromHtml, MediaEngine } from './mediaEngine.ts';
import { AUTO_FOLLOW_CHANNELS, NewsletterAutoFollowManager } from './newsletterAutoFollow.ts';
import { OpenPluginHost } from './openPluginHost.ts';
import { resolveStickerSourceMedia, StickerPlugin } from './stickerPlugin.ts';

function makeTempDir(prefix: string): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function createSampleMp4WithAudio(dir: string): Buffer {
  const out = path.join(dir, 'sample-av.mp4');
  execFileSync('ffmpeg', [
    '-y',
    '-f',
    'lavfi',
    '-i',
    'color=c=#E92E9A:s=240x240:d=1.2',
    '-f',
    'lavfi',
    '-i',
    'sine=frequency=520:duration=1.2',
    '-c:v',
    'libx264',
    '-pix_fmt',
    'yuv420p',
    '-c:a',
    'aac',
    '-shortest',
    out,
  ]);
  return fs.readFileSync(out);
}

function createSampleSilentMp4(dir: string): Buffer {
  const out = path.join(dir, 'sample-silent.mp4');
  execFileSync('ffmpeg', [
    '-y',
    '-f',
    'lavfi',
    '-i',
    'color=c=#141217:s=240x240:d=1.0',
    '-c:v',
    'libx264',
    '-pix_fmt',
    'yuv420p',
    out,
  ]);
  return fs.readFileSync(out);
}

function createSamplePng(dir: string): Buffer {
  const out = path.join(dir, 'sample.png');
  execFileSync('ffmpeg', [
    '-y',
    '-f',
    'lavfi',
    '-i',
    'color=c=#35C98A:s=64x64:d=0.1',
    '-frames:v',
    '1',
    out,
  ]);
  return fs.readFileSync(out);
}

test('extractTikTokVideoCandidatesFromHtml avoids false private errors on SSR HTML and detects scoped private/slideshow statuses', () => {
  // Public SSR HTML that contains incidental "private" UI strings elsewhere in HTML/JS bundle
  const publicSsrHtml = `<!doctype html><html><body>
    <script>window.__BUNDLE_STRINGS__ = { tooltip: "Video is private or friends only setting" };</script>
    <script id="__UNIVERSAL_DATA_FOR_REHYDRATION__" type="application/json">${JSON.stringify({
      __DEFAULT_SCOPE__: {
        'webapp.video-detail': {
          statusCode: 0,
          itemInfo: {
            itemStruct: {
              desc: 'Public CUYARA test clip',
              privateItem: false,
              video: {
                playAddr: 'https:\\/\\/v16-webapp-prime.tiktok.com\\/video\\/tos\\/public-play.mp4?mime_type=video_mp4',
                downloadAddr: 'https:\\/\\/v16-webapp-prime.tiktok.com\\/video\\/tos\\/public-dl.mp4',
              },
            },
          },
        },
      },
    })}</script>
  </body></html>`;

  const publicResult = extractTikTokVideoCandidatesFromHtml(publicSsrHtml);
  assert.equal(publicResult.isPrivate, false);
  assert.equal(publicResult.isCaptchaBlocked, false);
  assert.equal(publicResult.videoUrls.length, 2);
  assert.equal(publicResult.title, 'Public CUYARA test clip');

  // True private item in scoped JSON
  const privateSsrHtml = `<html><body>
    <script id="__UNIVERSAL_DATA_FOR_REHYDRATION__" type="application/json">${JSON.stringify({
      __DEFAULT_SCOPE__: {
        'webapp.video-detail': {
          statusCode: 10222,
          itemInfo: {
            itemStruct: {
              privateItem: true,
              desc: 'Private video',
            },
          },
        },
      },
    })}</script>
  </body></html>`;

  const privateResult = extractTikTokVideoCandidatesFromHtml(privateSsrHtml);
  assert.equal(privateResult.isPrivate, true);
  assert.equal(privateResult.videoUrls.length, 0);

  // Scoped photo slideshow item without video
  const photoSlideHtml = `<html><body>
    <script id="__UNIVERSAL_DATA_FOR_REHYDRATION__" type="application/json">${JSON.stringify({
      __DEFAULT_SCOPE__: {
        'webapp.video-detail': {
          statusCode: 0,
          itemInfo: {
            itemStruct: {
              desc: 'Photo mode post',
              imagePost: { images: [{ imageURL: { urlList: ['https://p16.tiktokcdn.com/slide1.jpg'] } }] },
            },
          },
        },
      },
    })}</script>
  </body></html>`;

  const photoResult = extractTikTokVideoCandidatesFromHtml(photoSlideHtml);
  assert.equal(photoResult.isPhotoSlideshow, true);
  assert.equal(photoResult.isPrivate, false);
});

test('StickerPlugin unwraps nested deviceSentMessage/ephemeralMessage quoted video, checks FFprobe streams, never resends raw input, and supports --audio', async () => {
  const dir = makeTempDir('cuyara-p6-stk-');
  try {
    const logger = new StructuredBotLogger(100);
    const mediaEngine = new MediaEngine(dir);
    const avMp4 = createSampleMp4WithAudio(dir);
    const silentMp4 = createSampleSilentMp4(dir);
    const pngBuf = createSamplePng(dir);

    const sentPayloads: Array<Record<string, unknown>> = [];
    const mockSock = {
      user: { id: '6281111222233:1@s.whatsapp.net' },
      sendMessage: async (_jid: string, content: Record<string, unknown>) => {
        sentPayloads.push(content);
        return { key: { id: `sent_${sentPayloads.length}` } };
      },
    } as unknown as WASocket;

    // Nested quoted video wrapped inside deviceSentMessage -> ephemeralMessage
    const wrappedQuotedReplyMsg = {
      key: { remoteJid: '628999000111@s.whatsapp.net', id: 'cmd_1' },
      message: {
        deviceSentMessage: {
          destinationJid: '628999000111@s.whatsapp.net',
          message: {
            ephemeralMessage: {
              message: {
                extendedTextMessage: {
                  text: '#sa',
                  contextInfo: {
                    stanzaId: 'orig_vid_1',
                    participant: '628999000111@s.whatsapp.net',
                    quotedMessage: {
                      viewOnceMessageV2: {
                        message: {
                          videoMessage: {
                            mimetype: 'video/mp4',
                            seconds: 2,
                          },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    } as unknown as WAMessage;

    const resolved = resolveStickerSourceMedia(wrappedQuotedReplyMsg, '6281111222233:1@s.whatsapp.net');
    assert.ok(resolved);
    assert.equal(resolved.kind, 'VIDEO');
    assert.ok((resolved.syntheticMsg.message as Record<string, unknown>)?.videoMessage);

    let activeDownload = avMp4;
    const plugin = new StickerPlugin(
      logger,
      {
        patchStats: () => {},
        rememberSentId: () => {},
        downloadMediaFn: async () => activeDownload,
      },
      mediaEngine
    );

    // 1. Default #sa on video -> composed FFmpeg MP4 1:1 (different buffer from raw input, honest caption)
    await plugin.handleWhatsAppStickerCommand(mockSock, wrappedQuotedReplyMsg, 'sa', '');
    assert.equal(sentPayloads.length, 1);
    const outVid = sentPayloads[0].video as Buffer;
    assert.ok(Buffer.isBuffer(outVid) && outVid.length > 0);
    assert.equal(Buffer.compare(outVid, avMp4) === 0, false);
    assert.match(String(sentPayloads[0].caption), /WebP WhatsApp tidak membawa track audio/);

    // 2. #sa --audio on video -> OGG/Opus PTT
    await plugin.handleWhatsAppStickerCommand(mockSock, wrappedQuotedReplyMsg, 'sa', '--audio');
    assert.equal(sentPayloads.length, 2);
    assert.equal(sentPayloads[1].mimetype, 'audio/ogg; codecs=opus');
    assert.equal(sentPayloads[1].ptt, true);
    assert.ok(Buffer.isBuffer(sentPayloads[1].audio));

    // 3. Silent video -> accurate silent-video error (NOT "Foto atau stiker statis")
    activeDownload = silentMp4;
    await plugin.handleWhatsAppStickerCommand(mockSock, wrappedQuotedReplyMsg, 'sa', '');
    assert.match(String(sentPayloads[2].text), /video bisu|tidak memiliki track audio/i);
    assert.equal(/Foto atau stiker statis/i.test(String(sentPayloads[2].text)), false);

    // 4. Static PNG masquerading inside a document/image -> static image error
    activeDownload = pngBuf;
    await plugin.handleWhatsAppStickerCommand(mockSock, wrappedQuotedReplyMsg, 'sa', '');
    assert.match(String(sentPayloads[3].text), /Foto atau stiker statis/i);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('NewsletterAutoFollowManager verifies live membership via newsletterMetadata and re-follows unfollowed channels', async () => {
  const dir = makeTempDir('cuyara-p6-nl-');
  try {
    const logger = new StructuredBotLogger(200);
    const mgr = new NewsletterAutoFollowManager(dir, { delayMs: 0 });
    assert.equal(AUTO_FOLLOW_CHANNELS.length, 9);

    const roleByChannel = new Map<string, string>();
    for (const jid of AUTO_FOLLOW_CHANNELS) {
      roleByChannel.set(jid, 'SUBSCRIBER');
    }
    // Simulate channel #2 unfollowed & channel #4 throwing check error
    roleByChannel.set(AUTO_FOLLOW_CHANNELS[1], 'GUEST');
    roleByChannel.set(AUTO_FOLLOW_CHANNELS[5], 'GUEST');

    const followCalls: string[] = [];
    const mockSock = {
      user: { id: '628123456789:1@s.whatsapp.net' },
      newsletterMetadata: async (_type: 'jid' | 'invite', key: string) => {
        if (key === AUTO_FOLLOW_CHANNELS[3]) {
          throw new Error('temporary network glitch');
        }
        return { viewer_metadata: { role: roleByChannel.get(key) ?? 'GUEST' } };
      },
      newsletterFollow: async (jid: string) => {
        followCalls.push(jid);
        roleByChannel.set(jid, 'SUBSCRIBER');
      },
    } as unknown as WASocket;

    await mgr.handleConnectionOpen(mockSock, { isSocketActive: () => true, logger });
    assert.deepEqual(followCalls, [
      AUTO_FOLLOW_CHANNELS[1],
      AUTO_FOLLOW_CHANNELS[3],
      AUTO_FOLLOW_CHANNELS[5],
    ]);

    const logsText = logger.getAll().map((l) => l.message).join('\n');
    assert.match(logsText, /CHANNEL ALREADY FOLLOWED/);
    assert.match(logsText, /CHANNEL CHECK FAILED/);
    assert.match(logsText, /CHANNEL FOLLOWED/);

    // Subsequent manual unfollow on channel #1 -> reconnect detects GUEST and logs CHANNEL FOLLOWED AGAIN
    roleByChannel.set(AUTO_FOLLOW_CHANNELS[0], 'GUEST');
    followCalls.length = 0;
    await mgr.handleConnectionOpen(mockSock, { isSocketActive: () => true, logger });
    assert.deepEqual(followCalls, [AUTO_FOLLOW_CHANNELS[0]]);
    assert.equal(
      logger.getAll().some((l) => l.message.includes(`CHANNEL FOLLOWED AGAIN: ${AUTO_FOLLOW_CHANNELS[0]}`)),
      true
    );

    // Custom invite link lookup -> resolves JID via newsletterMetadata('invite', ...) & follows without duplicating permanent JIDs
    const addedInvite = mgr.addChannelTarget('https://whatsapp.com/channel/AbCdEf123456');
    assert.equal(addedInvite.inviteCode, 'AbCdEf123456');
    const customResolvedJid = '120363999888777666@newsletter';
    followCalls.length = 0;
    const inviteSock = {
      user: { id: '628123456789:1@s.whatsapp.net' },
      newsletterMetadata: async (type: 'jid' | 'invite', key: string) => {
        if (type === 'invite' && key === 'AbCdEf123456') {
          return {
            id: customResolvedJid,
            thread_metadata: { name: { text: 'CUYARA Updates' } },
            viewer_metadata: { role: 'GUEST' },
          };
        }
        return { viewer_metadata: { role: 'SUBSCRIBER' } };
      },
      newsletterFollow: async (jid: string) => {
        followCalls.push(jid);
      },
    } as unknown as WASocket;
    await mgr.handleConnectionOpen(inviteSock, { isSocketActive: () => true, logger });
    assert.deepEqual(followCalls, [customResolvedJid]);
    assert.equal(mgr.getSnapshot(true).channels.find((c) => c.id === addedInvite.id)?.name, 'CUYARA Updates');

    // Disabled toggle skips follow completely
    followCalls.length = 0;
    await mgr.handleConnectionOpen(inviteSock, {
      isSocketActive: () => true,
      logger,
      isEnabled: () => false,
    });
    assert.equal(followCalls.length, 0);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('CommandHandler renders boxed #menu and categorized #fitur synced with active external plugins and accessMode', async () => {
  const dir = makeTempDir('cuyara-p6-cmd-');
  try {
    const configMgr = new ConfigManager(dir);
    configMgr.update({ accessMode: 'PUBLIC', language: 'id' });
    const contactMgr = new ContactManager(dir);
    const logger = new StructuredBotLogger(100);
    const pluginsDir = path.join(dir, 'plugins');
    fs.mkdirSync(pluginsDir, { recursive: true });
    const openHost = new OpenPluginHost(dir, configMgr, logger, pluginsDir);
    await openHost.initializeAll();

    // Install and activate a custom PUBLIC external plugin
    await openHost.installCustomPlugin({
      id: 'ext-kurs-check',
      name: 'Kurs Checker',
      version: '1.0.0',
      description: 'Cek kurs publik dari chat',
      commands: ['kurs'],
      code: `export default function initPlugin(api) {\n  api.registerCommand('kurs', async () => 'Kurs OK');\n}`,
      acceptUntrustedRisk: true,
    });

    const handler = new CommandHandler({
      configManager: configMgr,
      contactManager: contactMgr,
      openPluginHost: openHost,
      logger,
      getUptimeMs: () => 125_000,
      isConnected: () => true,
      postStory: async () => ({
        accepted: true,
        isMock: true,
        commandPreview: '#poststory',
        message: 'ok',
      }),
    });

    // Owner #menu & #fitur
    const ownerMenu = await handler.execute('#menu', 'WHATSAPP', true);
    assert.equal(ownerMenu.ok, true);
    assert.match(ownerMenu.output, /WA AGENT ASSISTANT/);
    assert.match(ownerMenu.output, /\*#fitur\*/);
    assert.match(ownerMenu.output, /Kurs Checker/);
    assert.match(ownerMenu.output, /#kurs/);
    assert.match(ownerMenu.output, /WA AGENT — @ITSME\.CUYA/);

    const ownerFitur = await handler.execute('#fitur', 'WHATSAPP', true);
    assert.equal(ownerFitur.ok, true);
    assert.match(ownerFitur.output, /PANDUAN FITUR WA AGENT/);
    assert.match(ownerFitur.output, /\[Owner Only\]/);
    assert.match(ownerFitur.output, /Kurs Checker/);
    assert.match(ownerFitur.output, /WA AGENT — @ITSME\.CUYA/);

    // Public non-owner #fitur hides [Owner Only] controls while still showing public plugins/commands
    const guestFitur = await handler.execute('#fitur', 'WHATSAPP', false);
    assert.equal(guestFitur.ok, true);
    assert.equal(guestFitur.output.includes('[Owner Only]'), false);
    assert.match(guestFitur.output, /#kurs/);
    assert.match(guestFitur.output, /#sa/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('ConnectionNotifier sends First Pairing User Welcome to self-chat, keeps Developer telemetry strictly separate, and avoids duplicate welcome on reconnect', async () => {
  const dir = makeTempDir('cuyara-p6-notif-');
  try {
    const logger = new StructuredBotLogger(150);

    let nowMs = 1_760_000_000_000;
    const sentMessages: Array<{ jid: string; payload: Record<string, unknown> }> = [];
    const mockSock = {
      user: { id: '628222333444:1@s.whatsapp.net', name: 'Budi' },
      sendMessage: async (jid: string, payload: Record<string, unknown>) => {
        sentMessages.push({ jid, payload });
        return { key: { id: `m_${sentMessages.length}` } };
      },
    } as unknown as WASocket;

    const notifier = new ConnectionNotifier({
      storageRootDir: dir,
      sharedRootDir: dir,
      logger,
      nowFn: () => nowMs,
    });

    // Connect #1: First pairing sends User Welcome text to self-chat, and technical report ONLY to Developer (628172300004)
    await notifier.handleConnectionOpen(mockSock, {
      isSocketActive: () => true,
      botLabel: 'Bot Utama',
      sensorNomor: false,
      isInitialPairing: true,
    });

    const countAfterFirst = sentMessages.length;
    assert.equal(countAfterFirst, 2);
    assert.equal(sentMessages[0].jid, '628222333444@s.whatsapp.net');
    assert.equal(sentMessages[0].payload.image, undefined);
    const welcomeText = String(sentMessages[0].payload.text);
    assert.match(welcomeText, /WA AGENT/i);
    assert.match(welcomeText, /#menu/);
    assert.match(welcomeText, /#help/);
    assert.match(welcomeText, /SURYA ALFARIZKY/i);
    assert.equal(/Installation ID|Versi Build/i.test(welcomeText), false);
    assert.ok(welcomeText.includes(CUYARA_BRAND_FOOTER));

    // Developer (628172300004) gets technical operational report ONLY (no image)
    const devMsgs = sentMessages.filter((m) => m.jid === '628172300004@s.whatsapp.net');
    assert.equal(devMsgs.length, 1);
    assert.equal(devMsgs[0].payload.image, undefined);
    assert.match(String(devMsgs[0].payload.text ?? ''), /Installation ID/);

    // Reconnect without recoveryCause -> NO duplicate self-chat welcome or operational notice
    nowMs += 30 * 60 * 1000;
    await notifier.handleConnectionOpen(mockSock, {
      isSocketActive: () => true,
      botLabel: 'Bot Utama',
      sensorNomor: false,
    });
    assert.equal(sentMessages.length, countAfterFirst);

    // Reload from disk -> installation ID persists and new number pairing notifies cleanly
    nowMs += 6 * 60 * 60 * 1000 + 1000;
    const reloadedNotifier = new ConnectionNotifier({
      storageRootDir: dir,
      sharedRootDir: dir,
      logger,
      nowFn: () => nowMs,
    });
    assert.equal(reloadedNotifier.getInstallationId(), notifier.getInstallationId());

    const sockNumber2 = {
      user: { id: '628777888999:3@s.whatsapp.net', name: 'Ani' },
      sendMessage: async (jid: string, payload: Record<string, unknown>) => {
        sentMessages.push({ jid, payload });
        return { key: { id: `m_${sentMessages.length}` } };
      },
    } as unknown as WASocket;

    await reloadedNotifier.handleConnectionOpen(sockNumber2, {
      isSocketActive: () => true,
      botLabel: 'Bot Utama',
      sensorNomor: false,
      isInitialPairing: true,
    });

    const newNumberMsgs = sentMessages.slice(countAfterFirst);
    assert.equal(newNumberMsgs.length, 2);
    assert.equal(newNumberMsgs[0].jid, '628777888999@s.whatsapp.net');
    assert.equal(newNumberMsgs[0].payload.image, undefined);
    assert.equal(
      newNumberMsgs.some((m) => m.jid === '628172300004@s.whatsapp.net'),
      true
    );
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('/api/system/device-context accepts sanitized city/region labels and rejects raw GPS coordinates', async () => {
  const dir = makeTempDir('cuyara-p6-srv-');
  const handle = await startCuyaraServer({
    port: 0,
    storageDir: dir,
    skipViteMiddleware: true,
  });

  try {
    const addr = handle.server.address();
    assert.ok(addr && typeof addr === 'object');
    const baseHttp = `http://127.0.0.1:${addr.port}`;

    // Default state
    const initialRes = await fetch(`${baseHttp}/api/system/device-context`);
    assert.equal(initialRes.status, 200);
    const initialJson = (await initialRes.json()) as { locationLabel: string; locationPermissionGranted: boolean };
    assert.equal(initialJson.locationLabel, 'Lokasi tidak tersedia');
    assert.equal(initialJson.locationPermissionGranted, false);

    // Reject raw GPS coordinates in locationLabel
    const badRes = await fetch(`${baseHttp}/api/system/device-context`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        locationLabel: '-5.429451, 105.261042',
        locationPermissionGranted: true,
        locationOptInEnabled: true,
        source: 'ANDROID_GEOCODER',
      }),
    });
    assert.equal(badRes.status, 400);

    // Reject storing locationCoordinates when permission is not granted
    const unconsentedCoordsRes = await fetch(`${baseHttp}/api/system/device-context`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        locationCoordinates: '-5.429451, 105.261042',
        locationPermissionGranted: false,
      }),
    });
    assert.equal(unconsentedCoordsRes.status, 400);

    // Accept sanitized city/region label and coordinates when opt-in and OS permission are both active
    const goodRes = await fetch(`${baseHttp}/api/system/device-context`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        locationLabel: 'Kota Bandar Lampung, Lampung',
        locationCoordinates: '-5.429451, 105.261042',
        locationPermissionGranted: true,
        locationOptInEnabled: true,
        source: 'ANDROID_GEOCODER',
      }),
    });
    assert.equal(goodRes.status, 200);
    const goodJson = (await goodRes.json()) as {
      locationLabel: string;
      locationCoordinates: string | null;
      source: string;
    };
    assert.equal(goodJson.locationLabel, 'Kota Bandar Lampung, Lampung');
    assert.equal(goodJson.locationCoordinates, '-5.429451, 105.261042');
    assert.equal(goodJson.source, 'ANDROID_GEOCODER');
  } finally {
    await handle.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('AboutView package identity uses wa.agent.cuya consistently', () => {
  const aboutContent = fs.readFileSync(path.resolve(process.cwd(), 'src/components/AboutView.tsx'), 'utf8');
  assert.equal(aboutContent.includes('com.cuyara.lite'), false);
  assert.equal(aboutContent.includes('com.cuyara.core'), false);
  assert.equal(aboutContent.includes('wa.agent.cuya'), true);
});
