import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  encryptedStream,
  prepareWAMessageMedia,
  type WASocket,
} from '@whiskeysockets/baileys';
import { ConfigManager } from './configManager.ts';
import { ContactManager } from './contactManager.ts';
import { StructuredBotLogger } from './logger.ts';
import { MessageMonitor } from './messageMonitor.ts';
import { resetHostCapabilitiesCache, runMediaCommand } from './nativeCommandRunner.ts';
import { QrPdfPlugin } from './qrPdfPlugin.ts';
import { StickerPlugin } from './stickerPlugin.ts';
import { StoryAndMediaHandler } from './storyHandler.ts';
import {
  cleanupStaleTempWorkspaces,
  CUYARA_TEMP_WORKSPACE_PREFIX,
  ensureTempRoot,
  getActiveScopedBaileysTempDir,
  getActiveTempWorkspacesSnapshot,
  installOsTmpdirBridge,
  TempDirectoryError,
  validateWritableDirectory,
  withScopedBaileysTempWorkspace,
  wrapBaileysSocketMediaTemp,
} from './tempDirectoryManager.ts';

function snapshotEnv() {
  return {
    TMPDIR: process.env.TMPDIR,
    TEMP: process.env.TEMP,
    TMP: process.env.TMP,
    CUYARA_TEMP_DIR: process.env.CUYARA_TEMP_DIR,
    BOT_STORAGE_DIR: process.env.BOT_STORAGE_DIR,
    CUYARA_ANDROID_LOCAL_RUNTIME: process.env.CUYARA_ANDROID_LOCAL_RUNTIME,
  };
}

function restoreEnv(snap: ReturnType<typeof snapshotEnv>): void {
  for (const [k, v] of Object.entries(snap)) {
    if (v === undefined) {
      delete process.env[k];
    } else {
      process.env[k] = v;
    }
  }
}

async function createSamplePngAndWebp(sandboxDir: string): Promise<{ pngBuf: Buffer; webpBuf: Buffer }> {
  const pngPath = path.join(sandboxDir, 'sample.png');
  const webpPath = path.join(sandboxDir, 'sample.webp');
  await runMediaCommand(
    'ffmpeg',
    ['-y', '-f', 'lavfi', '-i', 'color=c=#10B981:s=256x256:d=1', '-frames:v', '1', pngPath],
    { timeoutMs: 15_000 }
  );
  await runMediaCommand(
    'ffmpeg',
    ['-y', '-i', pngPath, '-frames:v', '1', '-c:v', 'libwebp', '-q:v', '80', webpPath],
    { timeoutMs: 15_000 }
  );
  return {
    pngBuf: fs.readFileSync(pngPath),
    webpBuf: fs.readFileSync(webpPath),
  };
}

test('Real FS 1: Least-privilege 0700 permissions enforced (never 0777) & Javet os.tmpdir divergence repaired', () => {
  const prevEnv = snapshotEnv();
  const sandbox = fs.mkdtempSync(path.join('/tmp', 'cuyara-mpr-perm-'));
  const permissiveDir = path.join(sandbox, 'too_open_tmp');
  const botDataDir = path.join(sandbox, 'core_data');
  fs.mkdirSync(permissiveDir, { recursive: true, mode: 0o777 });
  fs.chmodSync(permissiveDir, 0o777);
  fs.mkdirSync(botDataDir, { recursive: true });

  try {
    const validated = validateWritableDirectory(permissiveDir, { feature: 'perm-tighten' });
    assert.equal(validated, permissiveDir);
    const mode = fs.statSync(permissiveDir).mode & 0o777;
    assert.equal(mode, 0o700, `Expected least-privilege mode 0700, got ${mode.toString(8)}`);

    // Simulate Android local runtime where /tmp is forbidden
    process.env.CUYARA_ANDROID_LOCAL_RUNTIME = '1';
    process.env.BOT_STORAGE_DIR = botDataDir;
    delete process.env.CUYARA_TEMP_DIR;
    process.env.TMPDIR = '/tmp';
    process.env.TEMP = '/tmp';
    process.env.TMP = '/tmp';

    const resolved = ensureTempRoot({ feature: 'android-no-tmp' });
    assert.equal(resolved, path.join(botDataDir, 'tmp'));
    assert.notEqual(resolved, '/tmp');
    assert.equal(os.tmpdir(), resolved);
    assert.equal(fs.statSync(resolved).mode & 0o777, 0o700);
  } finally {
    restoreEnv(prevEnv);
    fs.rmSync(sandbox, { recursive: true, force: true });
  }
});

test('Real FS 2: Real Baileys encryptedStream & prepareWAMessageMedia write -enc & -original strictly in isolated 0700 job workspace (not /tmp)', async () => {
  const prevEnv = snapshotEnv();
  const sandbox = fs.mkdtempSync(path.join('/tmp', 'cuyara-mpr-baileys-'));
  const botDataDir = path.join(sandbox, 'core_data');
  const expectedTmpRoot = path.join(botDataDir, 'tmp');
  fs.mkdirSync(botDataDir, { recursive: true });
  const fixtures = await createSamplePngAndWebp(sandbox);

  try {
    process.env.CUYARA_ANDROID_LOCAL_RUNTIME = '1';
    process.env.BOT_STORAGE_DIR = botDataDir;
    delete process.env.CUYARA_TEMP_DIR;
    process.env.TMPDIR = expectedTmpRoot;
    process.env.TEMP = expectedTmpRoot;
    process.env.TMP = expectedTmpRoot;
    ensureTempRoot({ feature: 'baileys-real-stream-test' });
    installOsTmpdirBridge();

    // Case A: Image upload (#qrmedia / deleted image forwarding) writes BOTH -enc and -original inside scoped ws.path
    const uploadedPathsImage: string[] = [];
    let capturedWsPathA = '';
    const imageMsg = await withScopedBaileysTempWorkspace(
      { feature: 'test-image-enc-orig', botId: 'bot-img' },
      async (ws) => {
        capturedWsPathA = ws.path;
        assert.equal(ws.rootDir, expectedTmpRoot);
        assert.equal(os.tmpdir(), ws.path);
        assert.equal(fs.statSync(ws.path).mode & 0o777, 0o700);

        const prepared = await prepareWAMessageMedia(
          { image: fixtures.pngBuf, caption: 'Real Baileys Image' },
          {
            upload: async (encFilePath: string) => {
              uploadedPathsImage.push(encFilePath);
              assert.ok(encFilePath.startsWith(ws.path + path.sep), `Expected enc inside ws: ${encFilePath}`);
              assert.ok(encFilePath.endsWith('-enc'), `Expected -enc file, got ${encFilePath}`);
              assert.equal(fs.existsSync(encFilePath), true);
              const dirFiles = fs.readdirSync(ws.path);
              assert.equal(
                dirFiles.some((f) => f.endsWith('-original')),
                true,
                `Expected -original temp file alongside -enc in ${ws.path}, found: ${dirFiles.join(', ')}`
              );
              const bytes = fs.readFileSync(encFilePath);
              assert.ok(bytes.length > 0);
              return { mediaUrl: 'https://mmg.whatsapp.test/img.enc', directPath: '/v/t62/img.enc' };
            },
          }
        );
        return prepared;
      }
    );
    assert.ok(imageMsg.imageMessage);
    assert.equal(uploadedPathsImage.length, 1);
    assert.equal(fs.existsSync(capturedWsPathA), false, 'Scoped image workspace must be cleaned after finish');

    // Case B: Sticker upload (#s) writes sticker...-enc inside scoped ws.path
    const uploadedPathsSticker: string[] = [];
    let capturedWsPathB = '';
    const stickerMsg = await withScopedBaileysTempWorkspace(
      { feature: 'test-sticker-enc', botId: 'bot-stk' },
      async (ws) => {
        capturedWsPathB = ws.path;
        assert.equal(os.tmpdir(), ws.path);
        return await prepareWAMessageMedia(
          { sticker: fixtures.webpBuf },
          {
            upload: async (encFilePath: string) => {
              uploadedPathsSticker.push(encFilePath);
              assert.ok(encFilePath.startsWith(ws.path + path.sep), `Expected sticker enc inside ws: ${encFilePath}`);
              assert.ok(path.basename(encFilePath).startsWith('sticker') && encFilePath.endsWith('-enc'));
              assert.equal(fs.existsSync(encFilePath), true);
              return { mediaUrl: 'https://mmg.whatsapp.test/stk.enc', directPath: '/v/t62/stk.enc' };
            },
          }
        );
      }
    );
    assert.ok(stickerMsg.stickerMessage);
    assert.equal(uploadedPathsSticker.length, 1);
    assert.equal(fs.existsSync(capturedWsPathB), false, 'Scoped sticker workspace must be cleaned after finish');

    // Case C: If Baileys throws mid-upload leaving -enc and -original files, workspace cleanup deletes ALL temp files
    let orphanDir = '';
    await assert.rejects(
      () =>
        withScopedBaileysTempWorkspace(
          { feature: 'test-baileys-crash', botId: 'bot-crash' },
          async (ws) => {
            orphanDir = ws.path;
            const streamRes = await encryptedStream(fixtures.pngBuf, 'image', {
              saveOriginalFileIfRequired: true,
            });
            assert.ok(streamRes.encFilePath.startsWith(ws.path + path.sep));
            assert.ok(streamRes.originalFilePath && streamRes.originalFilePath.startsWith(ws.path + path.sep));
            assert.equal(fs.existsSync(streamRes.encFilePath), true);
            assert.equal(fs.existsSync(streamRes.originalFilePath!), true);
            throw new Error('Simulated upload socket drop mid-stream');
          }
        ),
      /Simulated upload socket drop mid-stream/
    );
    assert.ok(orphanDir);
    assert.equal(fs.existsSync(orphanDir), false, 'Failed Baileys workspace + orphan -enc/-original must be cleaned up');
    assert.deepEqual(
      fs.readdirSync(expectedTmpRoot).filter((n) => n.startsWith(CUYARA_TEMP_WORKSPACE_PREFIX)),
      []
    );
  } finally {
    restoreEnv(prevEnv);
    fs.rmSync(sandbox, { recursive: true, force: true });
  }
});

test('Real FS 3: End-to-end #qrmedia, #s sticker, deleted-message image forwarding, & Story handler execute real Baileys media streams without EACCES', async () => {
  const prevEnv = snapshotEnv();
  const sandbox = fs.mkdtempSync(path.join('/tmp', 'cuyara-mpr-e2e-'));
  const botStorage = path.join(sandbox, 'bot_storage');
  const expectedTmpRoot = path.join(botStorage, 'tmp');
  fs.mkdirSync(botStorage, { recursive: true });
  const fixtures = await createSamplePngAndWebp(sandbox);
  const g = globalThis as unknown as { __cuyaraAndroidHost?: unknown };
  const prevAndroidHost = g.__cuyaraAndroidHost;

  try {
    process.env.CUYARA_ANDROID_LOCAL_RUNTIME = '1';
    process.env.BOT_STORAGE_DIR = botStorage;
    delete process.env.CUYARA_TEMP_DIR;
    process.env.TMPDIR = '/tmp';
    process.env.TEMP = '/tmp';
    process.env.TMP = '/tmp';
    ensureTempRoot({ feature: 'e2e-init' });

    const jobResults = new Map<string, string>();
    let jobSeq = 0;
    resetHostCapabilitiesCache();
    g.__cuyaraAndroidHost = {
      getEnvironmentInfoJson: () =>
        JSON.stringify({
          ffmpeg: true,
          ffprobe: true,
          androidBitmap: false,
          platform: 'android',
          runtime: 'javet-node-android-sim',
        }),
      startFfmpegJob: (argsJson: string) => {
        const id = `job-${++jobSeq}`;
        try {
          const args = JSON.parse(argsJson) as string[];
          execFileSync('ffmpeg', args, { stdio: 'pipe', timeout: 20_000 });
          jobResults.set(id, JSON.stringify({ status: 'COMPLETED', stdout: '', stderr: '' }));
        } catch (err) {
          jobResults.set(
            id,
            JSON.stringify({
              status: 'FAILED',
              error: err instanceof Error ? err.message : String(err),
            })
          );
        }
        return JSON.stringify({ jobId: id });
      },
      pollJobResult: (jobId: string) =>
        jobResults.get(jobId) ?? JSON.stringify({ status: 'FAILED', error: 'Job not found' }),
    };

    const observedUploads: Array<{ feature: string; encPath: string; hadOriginal: boolean }> = [];
    const logger = new StructuredBotLogger(100);
    const configManager = new ConfigManager(botStorage);
    const contactManager = new ContactManager(botStorage);

    // Build a realistic mock WASocket whose sendMessage invokes REAL Baileys prepareWAMessageMedia on disk
    const rawSock = {
      user: { id: '628111222333:1@s.whatsapp.net', lid: '11223344@lid' },
      readMessages: async () => undefined,
      sendMessage: async (_jid: string, content: Record<string, unknown>) => {
        const scopedDir = getActiveScopedBaileysTempDir();
        if ('image' in content || 'sticker' in content) {
          assert.ok(scopedDir, `Expected active scoped Baileys temp dir for media payload, got ${String(scopedDir)}`);
          assert.equal(os.tmpdir(), scopedDir);
          assert.ok(scopedDir.startsWith(expectedTmpRoot + path.sep));
          let sawOriginal = false;
          let capturedEnc = '';
          const mediaInput = 'image' in content ? { image: content.image as Buffer } : { sticker: content.sticker as Buffer };
          await prepareWAMessageMedia(mediaInput, {
            upload: async (encFilePath: string) => {
              capturedEnc = encFilePath;
              assert.ok(encFilePath.startsWith(scopedDir + path.sep));
              const files = fs.readdirSync(scopedDir);
              sawOriginal = files.some((f) => f.endsWith('-original'));
              return { mediaUrl: 'https://mmg.whatsapp.test/ok', directPath: '/v/ok' };
            },
          });
          observedUploads.push({
            feature: 'image' in content ? 'image' : 'sticker',
            encPath: capturedEnc,
            hadOriginal: sawOriginal,
          });
        }
        return { key: { id: `sent-${Date.now()}` } };
      },
      updateMediaMessage: async (m: unknown) => m,
    } as unknown as WASocket;

    const sock = wrapBaileysSocketMediaTemp(rawSock, { botId: 'bot-e2e' });

    // 1. #qrmedia flow
    const qrPlugin = new QrPdfPlugin(botStorage, logger, {
      patchStats: () => undefined,
      rememberSentId: () => undefined,
      botId: 'bot-e2e',
      hostingServiceOptions: {
        fetchImpl: async () =>
          new Response(JSON.stringify({ url: 'https://cdn.cuyara.test/qrmedia.png' }), {
            status: 200,
            headers: { 'content-type': 'application/json' },
          }),
        allowLoopbackForTests: true,
        retryBackoffMs: 5,
      },
    });
    await qrPlugin.updateHostingSettings({ provider: 'custom', uploadUrl: 'http://127.0.0.1:9998/upload' });
    await qrPlugin.handleWhatsAppQrPdfCommand(
      sock,
      {
        key: { remoteJid: '628555111222@s.whatsapp.net', id: 'cmd-qr-1', fromMe: false },
        message: { conversation: '#qr https://cuyara.dev' },
      },
      'qr',
      'https://cuyara.dev',
      'http://127.0.0.1:3000'
    );
    const qrMedia = await qrPlugin.generateQrForMedia({
      fileName: 'photo.png',
      mimeType: 'image/png',
      mediaBuffer: fixtures.pngBuf,
      publicBaseUrl: 'http://127.0.0.1:3000',
    });
    await sock.sendMessage('628555111222@s.whatsapp.net', {
      image: qrMedia.buffer,
      mimetype: 'image/png',
      caption: `QR Media ${qrMedia.mediaUrl}`,
    });

    // 2. #s sticker flow (downloadMediaFn returning real PNG -> FFmpeg WebP -> Baileys sticker...-enc)
    const stickerPlugin = new StickerPlugin(logger, {
      botId: 'bot-e2e',
      patchStats: () => undefined,
      rememberSentId: () => undefined,
      downloadMediaFn: async () => fixtures.pngBuf,
    });
    const handledSticker = await stickerPlugin.handleWhatsAppStickerCommand(
      sock,
      {
        key: { remoteJid: '628555111222@s.whatsapp.net', id: 'cmd-stk-1', fromMe: false },
        message: { imageMessage: { mimetype: 'image/png', caption: '#s' } },
      },
      's',
      ''
    );
    assert.equal(handledSticker, true);

    // 3. Deleted-message image forwarding (MessageMonitor) -> real Baileys image -enc & -original inside scoped workspace
    const monitor = new MessageMonitor(configManager, contactManager, logger, {
      storageRootDir: botStorage,
      botId: 'bot-e2e',
      patchStats: () => undefined,
      rememberSentId: () => undefined,
      downloadMediaFn: async () => fixtures.pngBuf,
    });
    configManager.update({
      antiDeleteMessage: true,
      forwardTargetMode: 'OWNER',
    });
    const senderJid = '628777888999@s.whatsapp.net';
    const deletedMsgId = 'deleted-img-01';
    monitor.cacheMessage({
      key: { remoteJid: senderJid, id: deletedMsgId, fromMe: false },
      pushName: 'Pengirim Foto',
      message: {
        imageMessage: { mimetype: 'image/png', caption: 'Foto sebelum dihapus' },
      },
      messageTimestamp: Math.floor(Date.now() / 1000),
    });
    await monitor.handleMessagesUpdate(sock, [
      {
        key: { remoteJid: senderJid, id: deletedMsgId, fromMe: false },
        update: { messageStubType: 1 }, // REVOKE / delete event
      },
    ]);

    // 4. Story media upload
    const storyHandler = new StoryAndMediaHandler(botStorage, configManager, contactManager, logger, {
      botId: 'bot-e2e',
      getStats: () => ({
        storiesRead: 0,
        storiesLiked: 0,
        mediaDownloaded: 0,
        viewOnceCaptured: 0,
        callsRejected: 0,
        groupKicks: 0,
        storiesPosted: 0,
        messagesIn: 0,
        messagesOut: 0,
        deletedCaptured: 0,
        editedCaptured: 0,
        priorityForwarded: 0,
        stickersCreated: 0,
        autoFollowChannels: 0,
        lastActiveAt: null,
      }),
      patchStats: () => undefined,
      rememberSentId: () => undefined,
      downloadMediaFn: async () => fixtures.pngBuf,
    });
    configManager.update({ downloadMediaStatus: true, autoReadStatus: true, autoLikeStatus: false });
    await storyHandler.handleStatusMessage(sock, {
      key: {
        remoteJid: 'status@broadcast',
        participant: senderJid,
        id: 'story-img-01',
        fromMe: false,
      },
      pushName: 'Teman Story',
      message: { imageMessage: { mimetype: 'image/png', caption: 'Story baru' } },
      messageTimestamp: Math.floor(Date.now() / 1000),
    });

    assert.ok(observedUploads.length >= 4, `Expected >= 4 real Baileys uploads, got ${observedUploads.length}`);
    assert.equal(
      observedUploads.some((u) => u.feature === 'sticker' && path.basename(u.encPath).startsWith('sticker')),
      true,
      'Sticker upload must create sticker...-enc'
    );
    assert.equal(
      observedUploads.some((u) => u.feature === 'image' && u.hadOriginal),
      true,
      'Image/QR/deleted-forward upload must create -enc and -original inside scoped workspace'
    );
    assert.deepEqual(
      fs.readdirSync(expectedTmpRoot).filter((n) => n.startsWith(CUYARA_TEMP_WORKSPACE_PREFIX)),
      [],
      'Zero temp workspace leftovers allowed after all flows finish'
    );
  } finally {
    if (prevAndroidHost === undefined) {
      delete g.__cuyaraAndroidHost;
    } else {
      g.__cuyaraAndroidHost = prevAndroidHost;
    }
    resetHostCapabilitiesCache();
    restoreEnv(prevEnv);
    fs.rmSync(sandbox, { recursive: true, force: true });
  }
});

test('Real FS 4: Concurrent 2-bot isolation + active workspace protection during cleanupStaleTempWorkspaces(0)', async () => {
  const prevEnv = snapshotEnv();
  const sandbox = fs.mkdtempSync(path.join('/tmp', 'cuyara-mpr-concurrent-'));
  const tempRoot = path.join(sandbox, 'private_tmp');
  fs.mkdirSync(tempRoot, { recursive: true, mode: 0o700 });

  let releaseAlpha!: () => void;
  let releaseBeta!: () => void;
  const alphaReady = new Promise<void>((res) => {
    // will capture inner resolve
    void res;
  });
  void alphaReady;

  try {
    // Pre-create one abandoned stale dir to verify cleanup removes ONLY abandoned stale dir
    const abandonedStale = path.join(tempRoot, 'cuyara-abandoned-old');
    fs.mkdirSync(abandonedStale, { recursive: true, mode: 0o700 });
    fs.writeFileSync(path.join(abandonedStale, 'leftover-enc'), 'stale');
    const oldTime = new Date(Date.now() - 3600_000);
    fs.utimesSync(abandonedStale, oldTime, oldTime);

    let markAlphaEntered!: () => void;
    let markBetaEntered!: () => void;
    const alphaEntered = new Promise<void>((r) => {
      markAlphaEntered = r;
    });
    const betaEntered = new Promise<void>((r) => {
      markBetaEntered = r;
    });
    const alphaGate = new Promise<void>((r) => {
      releaseAlpha = r;
    });
    const betaGate = new Promise<void>((r) => {
      releaseBeta = r;
    });

    const jobAlpha = withScopedBaileysTempWorkspace(
      { tempRoot, feature: 'bot-alpha-media', botId: 'alpha' },
      async (ws) => {
        const tmpSeen = os.tmpdir();
        assert.equal(tmpSeen, ws.path);
        const encFile = path.join(tmpSeen, 'image-alpha-enc');
        fs.writeFileSync(encFile, 'alpha-bytes', { mode: 0o600 });
        markAlphaEntered();
        await alphaGate;
        // Verify active workspace & file survived cleanupStaleTempWorkspaces(0)
        assert.equal(fs.existsSync(ws.path), true);
        assert.equal(fs.readFileSync(encFile, 'utf8'), 'alpha-bytes');
        return ws.path;
      }
    );

    const jobBeta = withScopedBaileysTempWorkspace(
      { tempRoot, feature: 'bot-beta-media', botId: 'beta' },
      async (ws) => {
        const tmpSeen = os.tmpdir();
        assert.equal(tmpSeen, ws.path);
        const origFile = path.join(tmpSeen, 'image-beta-original');
        fs.writeFileSync(origFile, 'beta-bytes', { mode: 0o600 });
        markBetaEntered();
        await betaGate;
        // Verify active workspace & file survived cleanupStaleTempWorkspaces(0)
        assert.equal(fs.existsSync(ws.path), true);
        assert.equal(fs.readFileSync(origFile, 'utf8'), 'beta-bytes');
        return ws.path;
      }
    );

    await Promise.all([alphaEntered, betaEntered]);

    const activeSnapshot = getActiveTempWorkspacesSnapshot();
    assert.equal(activeSnapshot.length, 2);
    assert.notEqual(activeSnapshot[0].path, activeSnapshot[1].path);

    // Run aggressive cleanup (maxAgeMs = 0) while BOTH bot jobs are actively holding temp files!
    const cleanupSummary = cleanupStaleTempWorkspaces(0, { tempRoot });
    assert.equal(cleanupSummary.skippedActiveCount, 2);
    assert.equal(cleanupSummary.removedCount, 1);
    assert.equal(fs.existsSync(abandonedStale), false);
    assert.equal(fs.existsSync(activeSnapshot[0].path), true);
    assert.equal(fs.existsSync(activeSnapshot[1].path), true);

    releaseAlpha();
    releaseBeta();
    const [wsAlpha, wsBeta] = await Promise.all([jobAlpha, jobBeta]);
    assert.notEqual(wsAlpha, wsBeta);
    assert.equal(fs.existsSync(wsAlpha), false);
    assert.equal(fs.existsSync(wsBeta), false);
    assert.deepEqual(fs.readdirSync(tempRoot), []);
  } finally {
    restoreEnv(prevEnv);
    fs.rmSync(sandbox, { recursive: true, force: true });
  }
});

test('Real FS 5: Permission denied (EACCES) on primary temp dir & missing directory recover cleanly to fallback root', async () => {
  const prevEnv = snapshotEnv();
  const sandbox = fs.mkdtempSync(path.join('/tmp', 'cuyara-mpr-recover-'));
  const blockedPrimary = path.join(sandbox, 'blocked_primary_tmp');
  const fallbackStorage = path.join(sandbox, 'fallback_storage');
  fs.mkdirSync(blockedPrimary, { recursive: true, mode: 0o700 });
  fs.mkdirSync(fallbackStorage, { recursive: true, mode: 0o700 });

  const isRootUser = typeof process.geteuid === 'function' && process.geteuid() === 0;

  try {
    process.env.CUYARA_ANDROID_LOCAL_RUNTIME = '1';
    delete process.env.CUYARA_TEMP_DIR;
    process.env.BOT_STORAGE_DIR = fallbackStorage;
    process.env.TMPDIR = blockedPrimary;
    process.env.TEMP = blockedPrimary;
    process.env.TMP = blockedPrimary;

    // 1. Missing nested fallback subdirs auto-created on boot
    const missingNested = path.join(sandbox, 'missing_root', 'nested', 'tmp');
    const createdRoot = ensureTempRoot({ tempRoot: missingNested, feature: 'missing-dir-create' });
    assert.equal(fs.existsSync(createdRoot), true);
    assert.equal(fs.statSync(createdRoot).mode & 0o777, 0o700);

    // 2. Make primary dir unwritable (EACCES) -> automatic fallback to BOT_STORAGE_DIR/tmp
    if (!isRootUser) {
      fs.chmodSync(blockedPrimary, 0o500);
      const recoveredPath = await withScopedBaileysTempWorkspace(
        { feature: 'eacces-fallback-recovery', botId: 'bot-recover' },
        async (ws) => {
          assert.equal(ws.rootDir, path.join(fallbackStorage, 'tmp'));
          assert.equal(os.tmpdir(), ws.path);
          const f = path.join(ws.path, 'probe-enc');
          fs.writeFileSync(f, 'ok');
          return ws.path;
        }
      );
      assert.equal(fs.existsSync(recoveredPath), false);
    }

    // 3. Explicit strict invalid override fails informatively without masking error
    assert.throws(
      () => validateWritableDirectory('/storage/emulated/0/illegal-tmp'),
      (err: unknown) => err instanceof TempDirectoryError && err.code === 'ERR_TEMP_PUBLIC_STORAGE_FORBIDDEN'
    );
  } finally {
    try {
      fs.chmodSync(blockedPrimary, 0o700);
    } catch {
      // Ignore
    }
    restoreEnv(prevEnv);
    fs.rmSync(sandbox, { recursive: true, force: true });
  }
});

test('Real FS 6: Read-only 0555 directory never gets owner +w escalated and explicit tempRoot preserves ambient TMPDIR', () => {
  const prevEnv = snapshotEnv();
  const prevHome = process.env.HOME;
  const sandbox = fs.mkdtempSync(path.join('/tmp', 'cuyara-mpr-ro-preserve-'));
  const readOnlyDir = path.join(sandbox, 'readonly_0555');
  const ambientPrimary = path.join(sandbox, 'ambient_primary');
  const explicitTemp = path.join(sandbox, 'explicit_scoped_tmp');
  const privateHome = path.join(sandbox, 'private_home');
  fs.mkdirSync(readOnlyDir, { recursive: true, mode: 0o555 });
  fs.chmodSync(readOnlyDir, 0o555);
  fs.mkdirSync(ambientPrimary, { recursive: true, mode: 0o700 });
  fs.mkdirSync(privateHome, { recursive: true, mode: 0o700 });

  const isRootUser = typeof process.geteuid === 'function' && process.geteuid() === 0;

  try {
    // 1. validateWritableDirectory must NEVER add owner +w bit to a read-only 0555 directory
    if (isRootUser) {
      validateWritableDirectory(readOnlyDir, { feature: 'ro-non-escalation-root' });
    } else {
      assert.throws(
        () => validateWritableDirectory(readOnlyDir, { feature: 'ro-non-escalation' }),
        (err: unknown) =>
          err instanceof TempDirectoryError &&
          (err.code === 'ERR_TEMP_PERMISSION_DENIED' || err.code === 'ERR_TEMP_NOT_WRITABLE')
      );
    }
    const modeAfter = fs.statSync(readOnlyDir).mode & 0o777;
    assert.equal(modeAfter & 0o200, 0, `Expected owner write bit 0 on read-only dir, got mode ${modeAfter.toString(8)}`);

    // 2. Explicit options.tempRoot must NOT clobber ambient TMPDIR
    process.env.CUYARA_ANDROID_LOCAL_RUNTIME = '1';
    delete process.env.CUYARA_TEMP_DIR;
    process.env.BOT_STORAGE_DIR = path.join(sandbox, 'bot_data');
    process.env.TMPDIR = ambientPrimary;
    process.env.TEMP = ambientPrimary;
    process.env.TMP = ambientPrimary;

    const createdExplicit = ensureTempRoot({ tempRoot: explicitTemp, feature: 'explicit-scoped' });
    assert.equal(createdExplicit, explicitTemp);
    assert.equal(process.env.TMPDIR, ambientPrimary);

    // 3. On Android when primary TMPDIR & BOT_STORAGE_DIR are unusable/unset, fallback uses HOME/.cuyara-tmp (never /tmp)
    delete process.env.BOT_STORAGE_DIR;
    process.env.HOME = privateHome;
    process.env.TMPDIR = '/storage/emulated/0/blocked';
    process.env.TEMP = '/tmp';
    process.env.TMP = '/data/local/tmp';
    const androidHomeFallback = ensureTempRoot({ feature: 'android-no-tmp-home-fallback' });
    assert.equal(androidHomeFallback, path.join(privateHome, '.cuyara-tmp'));
    assert.notEqual(androidHomeFallback, '/tmp');
  } finally {
    try {
      fs.chmodSync(readOnlyDir, 0o700);
    } catch {
      // Ignore
    }
    if (prevHome === undefined) {
      delete process.env.HOME;
    } else {
      process.env.HOME = prevHome;
    }
    restoreEnv(prevEnv);
    fs.rmSync(sandbox, { recursive: true, force: true });
  }
});
