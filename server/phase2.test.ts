import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { type WAMessage, type WASocket } from '@whiskeysockets/baileys';
import { ConfigManager } from './configManager.ts';
import { StructuredBotLogger } from './logger.ts';
import {
  detectMediaBinaries,
  MediaEngine,
  MEDIA_MAX_INPUT_BYTES,
  probeMediaFile,
  validateSafeExternalUrl,
} from './mediaEngine.ts';
import { OpenPluginHost, validatePluginSourceCode } from './openPluginHost.ts';
import { StickerPlugin } from './stickerPlugin.ts';
import type { BotActivityStats } from './types.ts';
import { startCuyaraServer } from '../server.ts';

function makeTempDir(prefix: string): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function createSamplePng(workDir: string, name = 'sample.png', color = '#E92E9A'): Buffer {
  const out = path.join(workDir, name);
  execFileSync('ffmpeg', [
    '-y',
    '-f',
    'lavfi',
    '-i',
    `color=c=${color}:s=320x240:d=1`,
    '-frames:v',
    '1',
    out,
  ]);
  return fs.readFileSync(out);
}

function createSampleWav(workDir: string, name = 'tone.wav', durationSec = 2): Buffer {
  const out = path.join(workDir, name);
  execFileSync('ffmpeg', [
    '-y',
    '-f',
    'lavfi',
    '-i',
    `sine=frequency=440:duration=${durationSec}`,
    '-c:a',
    'pcm_s16le',
    '-ar',
    '44100',
    out,
  ]);
  return fs.readFileSync(out);
}

function createSampleMp4(workDir: string, withAudio: boolean, name = 'clip.mp4'): Buffer {
  const out = path.join(workDir, name);
  const args = withAudio
    ? [
        '-y',
        '-f',
        'lavfi',
        '-i',
        'color=c=#141217:s=320x320:d=2',
        '-f',
        'lavfi',
        '-i',
        'sine=frequency=523:duration=2',
        '-c:v',
        'libx264',
        '-pix_fmt',
        'yuv420p',
        '-c:a',
        'aac',
        '-shortest',
        out,
      ]
    : [
        '-y',
        '-f',
        'lavfi',
        '-i',
        'color=c=#141217:s=320x320:d=2',
        '-c:v',
        'libx264',
        '-pix_fmt',
        'yuv420p',
        '-an',
        out,
      ];
  execFileSync('ffmpeg', args);
  return fs.readFileSync(out);
}

function createSampleAnimatedWebp(workDir: string, name = 'anim.webp'): Buffer {
  const out = path.join(workDir, name);
  execFileSync('ffmpeg', [
    '-y',
    '-f',
    'lavfi',
    '-i',
    'testsrc=size=128x128:rate=10:duration=1',
    '-vcodec',
    'libwebp_anim',
    '-loop',
    '0',
    out,
  ]);
  return fs.readFileSync(out);
}

test('OpenPluginHost validates ESM/CJS syntax, isolates broken plugins, and cleans up resources without duplicate hooks on reload', async () => {
  const storageDir = makeTempDir('cuyara-plg-store-');
  const pluginsDir = makeTempDir('cuyara-plg-dir-');
  try {
    const cfg = new ConfigManager(storageDir);
    const logger = new StructuredBotLogger(200);
    const sentMsgs: Array<{ to: string; text: string }> = [];

    const host = new OpenPluginHost(storageDir, cfg, logger, pluginsDir, {
      getBotStatus: () => ({
        connectionState: 'CONNECTED',
        connectedName: 'CUYARA Bot',
        coreVersion: '1.2.0',
      }),
      sendMessage: async (to, text) => {
        sentMsgs.push({ to, text });
      },
    });

    // 1. Code validation rejects syntax errors, missing default export, credential access, and core command hijack
    const badSyntax = await validatePluginSourceCode('export default function initPlugin(api) { ((( }');
    assert.equal(badSyntax.valid, false);
    assert.equal(badSyntax.errors.some((e) => e.includes('Syntax error ESM')), true);

    const noDefault = await validatePluginSourceCode('const x = 1;');
    assert.equal(noDefault.valid, false);

    const secretAccess = await validatePluginSourceCode(
      'export default function initPlugin() { const p = "auth_info_baileys/creds.json"; }'
    );
    assert.equal(secretAccess.valid, false);

    await assert.rejects(
      host.installCustomPlugin({
        id: 'hijack-test',
        name: 'Hijack Test',
        commands: ['menu'],
        code: 'export default function initPlugin(api) { api.registerCommand("menu", () => "bad"); }',
      }),
      /command inti CUYARA Core/i
    );

    await assert.rejects(
      host.installCustomPlugin({
        id: 'unconfirmed-risk-test',
        name: 'Unconfirmed Risk Test',
        commands: ['riskping'],
        code: 'export default function initPlugin(api) { api.registerCommand("riskping", () => "ok"); }',
      }),
      /acceptUntrustedRisk/i
    );

    // 2. Install valid ESM plugin with command, event hook, storage, and onDispose tracker
    const disposeFlagPath = path.join(storageDir, 'plugin-storage', 'esm-greeter-ext', 'disposed.json');
    await host.installCustomPlugin({
      id: 'esm-greeter-ext',
      name: 'ESM Greeter Ext',
      commands: ['esmping'],
      permissions: ['commands:register', 'logs:write', 'storage:plugin', 'messages:send', 'messages:read', 'status:read'],
      acceptUntrustedRisk: true,
      code: `
        export default function initPlugin(api) {
          const prev = api.storage.readJson('state.json', { count: 0 });
          api.registerCommand('esmping', async ({ argsText }) => {
            const next = { count: prev.count + 1 };
            api.storage.writeJson('state.json', next);
            const st = api.getBotStatus();
            return 'ESM_OK:' + st.connectionState + ':' + (argsText || 'none');
          });
          api.onEvent('incoming_message', async (ctx) => {
            const cur = api.storage.readJson('hooks.json', { hits: 0 });
            api.storage.writeJson('hooks.json', { hits: cur.hits + 1, lastText: ctx.text || '' });
          });
          api.onDispose(() => {
            api.storage.writeJson('disposed.json', { disposed: true });
          });
        }
      `,
    });

    // Reload multiple times and verify hook fires EXACTLY ONCE per dispatch (no duplicate listeners)
    await host.initializeAll();
    await host.initializeAll();

    await host.dispatchHook('message:incoming', { text: 'halo' });
    const hookState = JSON.parse(
      fs.readFileSync(path.join(storageDir, 'plugin-storage', 'esm-greeter-ext', 'hooks.json'), 'utf8')
    ) as { hits: number; lastText: string };
    assert.equal(hookState.hits, 1);
    assert.equal(hookState.lastText, 'halo');

    const cmdRes = await host.executeExternalCommand('esmping', {
      argsText: 'uji',
      senderName: 'Owner',
      remoteJid: '628111@s.whatsapp.net',
      source: 'DASHBOARD',
      isOwner: true,
    });
    assert.equal(cmdRes.handled, true);
    assert.equal(cmdRes.ok, true);
    assert.equal(cmdRes.output, 'ESM_OK:CONNECTED:uji');

    // Disable -> must invoke onDispose and unregister command
    await host.setPluginEnabled('esm-greeter-ext', false);
    assert.equal(fs.existsSync(disposeFlagPath), true);
    assert.equal(host.hasRegisteredCommand('esmping'), false);

    // Enable again -> command restored cleanly
    await host.setPluginEnabled('esm-greeter-ext', true);
    assert.equal(host.hasRegisteredCommand('esmping'), true);

    // 3. Legacy CommonJS plugin compatibility adapter (module.exports)
    await host.installCustomPlugin({
      id: 'legacy-cjs-plugin',
      name: 'Legacy CJS Plugin',
      commands: ['legacyping'],
      permissions: ['commands:register', 'logs:write', 'storage:plugin', 'events:subscribe'],
      acceptUntrustedRisk: true,
      code: `
        module.exports = {
          id: 'legacy-cjs-plugin',
          async onInit(ctx) {
            ctx.log('INFO', 'Legacy CJS ready');
          },
          async onCommand(ctx, args) {
            return 'LEGACY_CJS_OK:' + (args || '-');
          },
          async onEvent(ctx, eventName, payload) {
            if (eventName === 'story_detected') {
              ctx.storage.writeJson('story.json', { seen: true, sender: payload.senderName || '' });
            }
          }
        };
      `,
    });

    const snapAfterCjs = host.getSnapshot();
    const cjsRec = snapAfterCjs.plugins.find((p) => p.id === 'legacy-cjs-plugin');
    assert.equal(cjsRec?.status, 'ACTIVE');
    assert.equal(cjsRec?.pluginFormat, 'CJS_LEGACY');

    const cjsCmdOut = await host.executeExternalCommand('legacyping', {
      argsText: 'cek',
      senderName: 'Tester',
      remoteJid: 'DASHBOARD',
      source: 'DASHBOARD',
      isOwner: true,
    });
    assert.equal(cjsCmdOut.ok, true);
    assert.equal(cjsCmdOut.output, 'LEGACY_CJS_OK:cek');

    await host.dispatchHook('story_detected', { senderName: 'VIP Story' });
    const storyLog = JSON.parse(
      fs.readFileSync(path.join(storageDir, 'plugin-storage', 'legacy-cjs-plugin', 'story.json'), 'utf8')
    ) as { seen: boolean; sender: string };
    assert.equal(storyLog.seen, true);
    assert.equal(storyLog.sender, 'VIP Story');

    // 4. Error isolation: crashing plugin registers partial command then throws -> command MUST be purged, other plugins keep working!
    const crashDir = path.join(pluginsDir, 'broken-runtime-plugin');
    fs.mkdirSync(crashDir, { recursive: true });
    fs.writeFileSync(
      path.join(crashDir, 'manifest.json'),
      JSON.stringify({
        id: 'broken-runtime-plugin',
        name: 'Broken Runtime Plugin',
        version: '1.0.0',
        commands: ['partialghost'],
        entry: 'index.js',
      })
    );
    fs.writeFileSync(
      path.join(crashDir, 'index.js'),
      `export default function initPlugin(api) {
        api.registerCommand('partialghost', () => 'should be purged');
        throw new Error('Simulasi crash saat inisialisasi');
      }`
    );

    // Missing dependency check & two-pass alphabetical dependency check
    const depMissingDir = path.join(pluginsDir, 'aaa-missing-dep');
    fs.mkdirSync(depMissingDir, { recursive: true });
    fs.writeFileSync(
      path.join(depMissingDir, 'manifest.json'),
      JSON.stringify({
        id: 'aaa-missing-dep',
        name: 'Missing Dep Plugin',
        dependencies: ['tidak-ada-sama-sekali'],
        entry: 'index.js',
      })
    );
    fs.writeFileSync(
      path.join(depMissingDir, 'index.js'),
      'export default function initPlugin() {}'
    );

    const alphaDepConsumerDir = path.join(pluginsDir, 'aaa-consumer');
    const alphaDepProviderDir = path.join(pluginsDir, 'zzz-provider');
    fs.mkdirSync(alphaDepConsumerDir, { recursive: true });
    fs.mkdirSync(alphaDepProviderDir, { recursive: true });
    fs.writeFileSync(
      path.join(alphaDepConsumerDir, 'manifest.json'),
      JSON.stringify({
        id: 'aaa-consumer',
        name: 'Alpha Consumer',
        dependencies: ['zzz-provider'],
        commands: ['consumercmd'],
      })
    );
    fs.writeFileSync(
      path.join(alphaDepConsumerDir, 'index.js'),
      'export default function initPlugin(api) { api.registerCommand("consumercmd", () => "DEP_ORDER_OK"); }'
    );
    fs.writeFileSync(
      path.join(alphaDepProviderDir, 'manifest.json'),
      JSON.stringify({ id: 'zzz-provider', name: 'Zeta Provider', dependencies: [] })
    );
    fs.writeFileSync(
      path.join(alphaDepProviderDir, 'index.js'),
      'export default function initPlugin() {}'
    );

    await host.initializeAll();
    const preApprovalSnap = host.getSnapshot();
    assert.equal(preApprovalSnap.plugins.find((p) => p.id === 'broken-runtime-plugin')?.trustLevel, 'UNTRUSTED');
    assert.equal(preApprovalSnap.plugins.find((p) => p.id === 'aaa-consumer')?.trustLevel, 'UNTRUSTED');
    assert.equal(host.hasRegisteredCommand('consumercmd'), false);

    await host.approvePluginForOwner('broken-runtime-plugin', { acceptUntrustedRisk: true });
    await host.approvePluginForOwner('aaa-missing-dep', { acceptUntrustedRisk: true });
    await host.approvePluginForOwner('zzz-provider', { acceptUntrustedRisk: true });
    await host.approvePluginForOwner('aaa-consumer', { acceptUntrustedRisk: true });

    const snap = host.getSnapshot();
    const brokenRec = snap.plugins.find((p) => p.id === 'broken-runtime-plugin');
    assert.equal(brokenRec?.status, 'ERROR');
    assert.equal(brokenRec?.enabled, false);
    assert.equal(brokenRec?.lastError?.includes('Simulasi crash saat inisialisasi'), true);
    assert.equal(host.hasRegisteredCommand('partialghost'), false);

    // Logs contain broken plugin name/ID and reason
    assert.equal(
      logger.getAll().some((l) => l.message.includes('broken-runtime-plugin') && l.message.includes('Simulasi crash')),
      true
    );

    // Missing dependency plugin is INCOMPATIBLE, alphabetical dependency consumer is ACTIVE
    assert.equal(snap.plugins.find((p) => p.id === 'aaa-missing-dep')?.status, 'INCOMPATIBLE');
    assert.equal(snap.plugins.find((p) => p.id === 'aaa-consumer')?.status, 'ACTIVE');

    // Healthy plugins unaffected!
    const stillWorking = await host.executeExternalCommand('esmping', {
      argsText: 'after-crash',
      senderName: 'Owner',
      remoteJid: 'DASHBOARD',
      source: 'DASHBOARD',
      isOwner: true,
    });
    assert.equal(stillWorking.ok, true);

    // Delete custom plugin removes dir & commands
    await host.removeCustomPlugin('esm-greeter-ext');
    assert.equal(host.hasRegisteredCommand('esmping'), false);
    assert.equal(fs.existsSync(path.join(pluginsDir, 'esm-greeter-ext')), false);
  } finally {
    fs.rmSync(storageDir, { recursive: true, force: true });
    fs.rmSync(pluginsDir, { recursive: true, force: true });
  }
});

test('MediaEngine composes single playable MP4 (H.264 + AAC) from Image/WebP/Video + Audio, enforces limits & cleans temp dirs', async () => {
  const bins = detectMediaBinaries();
  assert.equal(bins.ffmpeg, true);
  assert.equal(bins.ffprobe, true);

  const storageDir = makeTempDir('cuyara-media-store-');
  const fixtureDir = makeTempDir('cuyara-media-fix-');
  try {
    const engine = new MediaEngine(storageDir);
    const pngBuf = createSamplePng(fixtureDir);
    const wavBuf = createSampleWav(fixtureDir, 'tone.wav', 2);
    const webpAnimBuf = createSampleAnimatedWebp(fixtureDir);
    const videoWithAudioBuf = createSampleMp4(fixtureDir, true, 'with_audio.mp4');
    const silentVideoBuf = createSampleMp4(fixtureDir, false, 'silent.mp4');

    // 1. Image + Audio -> Single MP4
    const imgMp4 = await engine.composeStickerAudioVideo({
      visualBuffer: pngBuf,
      visualMimeType: 'image/png',
      visualFileName: 'sample.png',
      audioBuffer: wavBuf,
      audioMimeType: 'audio/wav',
      audioFileName: 'tone.wav',
      audioMode: 'REPLACE',
      aspectRatio: '1:1',
      quality: 'STANDARD',
      durationSeconds: 10,
      title: 'Test Image Audio',
    });
    assert.equal(imgMp4.record.mimeType, 'video/mp4');
    assert.equal(imgMp4.record.width, 720);
    assert.equal(imgMp4.record.height, 720);
    const probeImg = await probeMediaFile(imgMp4.absPath);
    assert.equal(probeImg.hasVideo, true);
    assert.equal(probeImg.hasAudio, true);
    assert.equal(probeImg.videoCodec, 'h264');
    assert.equal(probeImg.audioCodec, 'aac');

    // 2. Animated WebP + Audio -> Single MP4
    const webpMp4 = await engine.composeStickerAudioVideo({
      visualBuffer: webpAnimBuf,
      visualMimeType: 'image/webp',
      visualFileName: 'anim.webp',
      audioBuffer: wavBuf,
      audioMimeType: 'audio/wav',
      audioFileName: 'tone.wav',
      audioMode: 'REPLACE',
      aspectRatio: '9:16',
      quality: 'COMPACT',
      title: 'Test WebP Audio',
    });
    const probeWebp = await probeMediaFile(webpMp4.absPath);
    assert.equal(probeWebp.hasVideo, true);
    assert.equal(probeWebp.hasAudio, true);

    // 3. Video + KEEP original audio -> Single MP4
    const keepMp4 = await engine.composeStickerAudioVideo({
      visualBuffer: videoWithAudioBuf,
      visualMimeType: 'video/mp4',
      visualFileName: 'with_audio.mp4',
      audioMode: 'KEEP',
      aspectRatio: 'ORIGINAL',
      quality: 'STANDARD',
    });
    const probeKeep = await probeMediaFile(keepMp4.absPath);
    assert.equal(probeKeep.hasVideo, true);
    assert.equal(probeKeep.hasAudio, true);

    // 4. Video + REPLACE audio -> Single MP4
    const replaceMp4 = await engine.composeStickerAudioVideo({
      visualBuffer: silentVideoBuf,
      visualMimeType: 'video/mp4',
      visualFileName: 'silent.mp4',
      audioBuffer: wavBuf,
      audioMimeType: 'audio/wav',
      audioFileName: 'tone.wav',
      audioMode: 'REPLACE',
      aspectRatio: '16:9',
      quality: 'COMPACT',
    });
    const probeRep = await probeMediaFile(replaceMp4.absPath);
    assert.equal(probeRep.hasVideo, true);
    assert.equal(probeRep.hasAudio, true);

    // 5. Silent video with audioMode KEEP must return clear error
    await assert.rejects(
      engine.composeStickerAudioVideo({
        visualBuffer: silentVideoBuf,
        visualMimeType: 'video/mp4',
        visualFileName: 'silent.mp4',
        audioMode: 'KEEP',
      }),
      /tidak memiliki track audio asli/i
    );

    // 6. SSRF / invalid audio URL validation
    await assert.rejects(
      validateSafeExternalUrl('http://127.0.0.1:8080/audio.mp3', 'URL Audio'),
      /SSRF/i
    );
    await assert.rejects(
      validateSafeExternalUrl('http://169.254.169.254/latest/meta-data/', 'URL Audio'),
      /SSRF/i
    );
    await assert.rejects(
      engine.composeStickerAudioVideo({
        visualBuffer: pngBuf,
        visualMimeType: 'image/png',
        audioUrl: 'http://localhost:3000/secret.mp3',
        audioMode: 'REPLACE',
      }),
      /SSRF/i
    );

    // 7. Oversized buffer rejection & corrupt audio error + verify temp directory cleanup
    const fakeOversize = Buffer.alloc(MEDIA_MAX_INPUT_BYTES + 1024);
    await assert.rejects(
      engine.composeStickerAudioVideo({
        visualBuffer: fakeOversize,
        visualMimeType: 'image/png',
        audioBuffer: wavBuf,
      }),
      /melebihi batas maksimal/i
    );

    const beforeDirs = new Set(fs.readdirSync(os.tmpdir()).filter((d) => d.startsWith('cuyara-sa-')));
    await assert.rejects(
      engine.composeStickerAudioVideo({
        visualBuffer: pngBuf,
        visualMimeType: 'image/png',
        audioBuffer: Buffer.from('not-a-valid-audio-stream'),
        audioMimeType: 'audio/mpeg',
        audioMode: 'REPLACE',
      }),
      /gagal dibaca|tidak mengandung stream audio/i
    );
    const afterDirs = fs.readdirSync(os.tmpdir()).filter((d) => d.startsWith('cuyara-sa-'));
    const leaked = afterDirs.filter((d) => !beforeDirs.has(d));
    assert.equal(leaked.length, 0);
  } finally {
    fs.rmSync(storageDir, { recursive: true, force: true });
    fs.rmSync(fixtureDir, { recursive: true, force: true });
  }
});

test('StickerPlugin #sa / #stickeraudio sends ONE single MP4 video message (not split WebP + PTT audio)', async () => {
  const storageDir = makeTempDir('cuyara-stk-mp4-');
  const fixtureDir = makeTempDir('cuyara-stk-fix-');
  try {
    const logger = new StructuredBotLogger();
    const engine = new MediaEngine(storageDir);
    let stats: BotActivityStats = {
      storiesRead: 0,
      storiesLiked: 0,
      mediaDownloaded: 0,
      viewOnceCaptured: 0,
      callsRejected: 0,
      groupKicks: 0,
      storiesPosted: 0,
      stickersCreated: 0,
    };

    const plugin = new StickerPlugin(
      logger,
      {
        patchStats: (updater) => {
          stats = updater(stats);
        },
        rememberSentId: () => undefined,
      },
      engine
    );

    const sent: Array<{ jid: string; content: Record<string, unknown> }> = [];
    const mockSock = {
      updateMediaMessage: async (m: WAMessage) => m,
      sendMessage: async (jid: string, content: Record<string, unknown>) => {
        sent.push({ jid, content });
        return { key: { id: `SA_${sent.length}` } };
      },
    } as unknown as WASocket;

    // Mock downloadMedia via subclassing or testing video passthrough? Instead mock audio via video message with audio or intercept downloadMedia!
    const videoWithAudioBuf = createSampleMp4(fixtureDir, true, 'wa_clip.mp4');
    // Override downloadMedia safely in test via prototype spy on plugin instance
    (plugin as unknown as { downloadMedia: () => Promise<Buffer> }).downloadMedia = async () =>
      videoWithAudioBuf;

    const waMsg: WAMessage = {
      key: { remoteJid: '628123456789@s.whatsapp.net', id: 'CMD_SA_1', fromMe: false },
      message: {
        extendedTextMessage: {
          text: '#sa Video Keren',
          contextInfo: {
            stanzaId: 'QUOTED_VID_1',
            quotedMessage: {
              videoMessage: {
                mimetype: 'video/mp4',
                seconds: 2,
              },
            },
          },
        },
      },
    };

    const handled = await plugin.handleWhatsAppStickerCommand(mockSock, waMsg, 'sa', 'Video Keren');
    assert.equal(handled, true);
    assert.equal(sent.length, 1);
    assert.equal(sent[0].content.mimetype, 'video/mp4');
    assert.equal(Buffer.isBuffer(sent[0].content.video), true);
    assert.equal(sent[0].content.sticker, undefined);
    assert.equal(sent[0].content.audio, undefined);
    assert.equal(stats.stickersCreated, 1);

    // Verify returned video buffer contains real H.264 + AAC MP4 streams
    const verifyPath = path.join(fixtureDir, 'wa_out.mp4');
    fs.writeFileSync(verifyPath, sent[0].content.video as Buffer);
    const outProbe = await probeMediaFile(verifyPath);
    assert.equal(outProbe.hasVideo, true);
    assert.equal(outProbe.hasAudio, true);
  } finally {
    fs.rmSync(storageDir, { recursive: true, force: true });
    fs.rmSync(fixtureDir, { recursive: true, force: true });
  }
});

test('HTTP API exposes Sticker Audio MP4 compose/list/download, Plugin Validate/Source, and Monitor dependencies', async () => {
  const storageDir = makeTempDir('cuyara-p2-http-');
  const fixtureDir = makeTempDir('cuyara-p2-fix-');
  let handle: Awaited<ReturnType<typeof startCuyaraServer>> | null = null;
  try {
    handle = await startCuyaraServer({
      port: 0,
      host: '127.0.0.1',
      storageDir,
      skipViteMiddleware: true,
    });
    const addr = handle.server.address();
    const port = addr && typeof addr === 'object' ? addr.port : handle.port;
    assert.ok(Number.isInteger(port) && port > 0);
    const baseUrl = `http://127.0.0.1:${port}`;

    // 1. Validate custom plugin endpoint
    const badValRes = await fetch(`${baseUrl}/api/bot/plugins/custom/validate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: 'api-val-test',
        code: 'export default function initPlugin( { syntax error',
      }),
    });
    assert.equal(badValRes.status, 200);
    const badValJson = (await badValRes.json()) as { valid: boolean; errors: string[] };
    assert.equal(badValJson.valid, false);
    assert.equal(badValJson.errors.length > 0, true);

    // 2. Compose Sticker Audio MP4 via API
    const pngB64 = createSamplePng(fixtureDir).toString('base64');
    const wavB64 = createSampleWav(fixtureDir, 'api.wav', 1).toString('base64');

    const composeRes = await fetch(`${baseUrl}/api/bot/media/sticker-audio`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        visualBase64: pngB64,
        visualMimeType: 'image/png',
        visualFileName: 'photo.png',
        audioBase64: wavB64,
        audioMimeType: 'audio/wav',
        audioFileName: 'api.wav',
        audioMode: 'REPLACE',
        aspectRatio: '1:1',
        quality: 'COMPACT',
        durationSeconds: 5,
        title: 'API MP4 Test',
      }),
    });
    assert.equal(composeRes.status, 200);
    const composed = (await composeRes.json()) as {
      record: { id: string; mimeType: string; downloadUrl: string; videoCodec: string; audioCodec: string };
    };
    assert.equal(composed.record.mimeType, 'video/mp4');
    assert.equal(composed.record.videoCodec, 'h264');
    assert.equal(composed.record.audioCodec, 'aac');

    const dlRes = await fetch(`${baseUrl}${composed.record.downloadUrl}`);
    assert.equal(dlRes.status, 200);
    assert.equal(dlRes.headers.get('content-type'), 'video/mp4');
    assert.equal(dlRes.headers.get('x-content-type-options'), 'nosniff');
    const mp4Bytes = Buffer.from(await dlRes.arrayBuffer());
    assert.equal(mp4Bytes.length > 1000, true);

    // 3. System Monitor reports ffmpeg, ffprobe, imagemagick & honest Android note
    const monRes = await fetch(`${baseUrl}/api/bot/monitor`);
    assert.equal(monRes.status, 200);
    const mon = (await monRes.json()) as {
      dependencies: { ffmpeg: boolean; ffprobe: boolean; imagemagick: boolean };
      runtimeCapabilities: { stickerAudioEngineNote: string };
    };
    assert.equal(mon.dependencies.ffmpeg, true);
    assert.equal(mon.dependencies.ffprobe, true);
    assert.equal(mon.runtimeCapabilities.stickerAudioEngineNote.includes('MP4'), true);
  } finally {
    await handle?.close();
    fs.rmSync(storageDir, { recursive: true, force: true });
    fs.rmSync(fixtureDir, { recursive: true, force: true });
  }
});
