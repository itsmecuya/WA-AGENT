import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { ConfigManager } from './configManager.ts';
import { ContactManager } from './contactManager.ts';
import { StructuredBotLogger } from './logger.ts';
import { MediaEngine } from './mediaEngine.ts';
import { MultiBotManager } from './multiBotManager.ts';
import { runMediaCommand } from './nativeCommandRunner.ts';
import { QrPdfPlugin } from './qrPdfPlugin.ts';
import { StickerPlugin } from './stickerPlugin.ts';
import { StoryAndMediaHandler } from './storyHandler.ts';
import {
  cleanupStaleTempWorkspaces,
  createTempWorkspace,
  CUYARA_TEMP_WORKSPACE_PREFIX,
  ensureTempRoot,
  getActiveTempWorkspacesSnapshot,
  isTempWorkspaceActive,
  prepareBaileysMediaTempEnvironment,
  prepareMediaDownloadTempEnvironment,
  registerTempFallbackRoot,
  safeCleanupTempWorkspace,
  unregisterTempFallbackRoot,
  withTempWorkspace,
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
  for (const [key, val] of Object.entries(snap)) {
    if (val === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = val;
    }
  }
}

async function createMediaFixtures(): Promise<{
  dir: string;
  pngBuf: Buffer;
  webpBuf: Buffer;
  mp4Buf: Buffer;
  cleanup: () => void;
}> {
  const dir = fs.mkdtempSync(path.join('/tmp', 'cuyara-rel02-fix-'));
  const pngPath = path.join(dir, 'sample.png');
  const webpPath = path.join(dir, 'sample.webp');
  const mp4Path = path.join(dir, 'sample.mp4');

  await runMediaCommand(
    'ffmpeg',
    ['-y', '-f', 'lavfi', '-i', 'color=c=#C2185B:s=256x256:d=1', '-frames:v', '1', pngPath],
    { timeoutMs: 15_000 }
  );
  await runMediaCommand(
    'ffmpeg',
    ['-y', '-i', pngPath, '-frames:v', '1', '-c:v', 'libwebp', '-q:v', '80', webpPath],
    { timeoutMs: 15_000 }
  );
  await runMediaCommand(
    'ffmpeg',
    [
      '-y',
      '-f',
      'lavfi',
      '-i',
      'color=c=#1E88E5:s=320x240:d=1.2',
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
      mp4Path,
    ],
    { timeoutMs: 20_000 }
  );

  return {
    dir,
    pngBuf: fs.readFileSync(pngPath),
    webpBuf: fs.readFileSync(webpPath),
    mp4Buf: fs.readFileSync(mp4Path),
    cleanup: () => fs.rmSync(dir, { recursive: true, force: true }),
  };
}

test('REG 1, 2 & 3: Missing parent directory, absolute path enforcement, and CWD invariance', () => {
  const prevEnv = snapshotEnv();
  const prevCwd = process.cwd();
  const sandbox = fs.mkdtempSync(path.join('/tmp', 'cuyara-rel02-123-'));
  const missingNestedParent = path.join(sandbox, 'nested', 'deep', 'tmp-root');
  const altCwdA = path.join(sandbox, 'cwd-alpha');
  const altCwdB = path.join(sandbox, 'cwd-beta');
  fs.mkdirSync(altCwdA, { recursive: true });
  fs.mkdirSync(altCwdB, { recursive: true });

  try {
    // Reproduce historical ENOENT pattern when calling raw mkdtempSync on missing relative 'tmp/...'
    process.chdir(altCwdA);
    assert.throws(
      () => fs.mkdtempSync('tmp/cuyara-raw-'),
      (err: unknown) => (err as NodeJS.ErrnoException)?.code === 'ENOENT'
    );

    // 1 & 2. Missing nested parent directory is created recursively & workspace uses absolute path
    process.env.CUYARA_TEMP_DIR = missingNestedParent;
    process.env.TMPDIR = 'tmp';
    process.env.TEMP = 'tmp';
    process.env.TMP = 'tmp';
    assert.equal(fs.existsSync(missingNestedParent), false);

    const wsA = createTempWorkspace({ feature: 'reg-1', botId: 'bot-a' });
    try {
      assert.equal(path.isAbsolute(wsA.rootDir), true);
      assert.equal(path.isAbsolute(wsA.path), true);
      assert.equal(wsA.rootDir, path.resolve(missingNestedParent));
      assert.equal(fs.existsSync(wsA.path), true);
      assert.equal(os.tmpdir(), wsA.rootDir);

      // 3. Changing process.cwd() does not relocate temp workspaces or leak into relative tmp/
      process.chdir(altCwdB);
      const wsB = createTempWorkspace({ feature: 'reg-3', botId: 'bot-b' });
      try {
        assert.equal(path.isAbsolute(wsB.path), true);
        assert.equal(wsB.rootDir, wsA.rootDir);
        assert.equal(fs.existsSync(path.join(altCwdA, 'tmp')), false);
        assert.equal(fs.existsSync(path.join(altCwdB, 'tmp')), false);
      } finally {
        wsB.cleanup();
      }
    } finally {
      wsA.cleanup();
    }

    assert.deepEqual(
      fs.readdirSync(missingNestedParent).filter((n) => n.startsWith(CUYARA_TEMP_WORKSPACE_PREFIX)),
      []
    );
  } finally {
    process.chdir(prevCwd);
    restoreEnv(prevEnv);
    fs.rmSync(sandbox, { recursive: true, force: true });
  }
});

test('REG 4, 5, 6 & 7: Concurrent jobs, concurrent multi-account media, isolated failure/timeout, and non-premature cleanup', async () => {
  const prevEnv = snapshotEnv();
  const sandbox = fs.mkdtempSync(path.join('/tmp', 'cuyara-rel02-4567-'));
  const tempRoot = path.join(sandbox, 'shared-temp');
  const storageRoot = path.join(sandbox, 'core-storage');
  fs.mkdirSync(storageRoot, { recursive: true });
  const fixtures = await createMediaFixtures();

  try {
    process.env.CUYARA_TEMP_DIR = tempRoot;
    process.env.BOT_STORAGE_DIR = storageRoot;
    process.env.TMPDIR = 'tmp';

    const logger = new StructuredBotLogger(100);
    const manager = new MultiBotManager(storageRoot);
    try {
      await manager.addBot({ id: 'bot-beta', label: 'Bot Beta' });
      const rtA = manager.getRuntime('default');
      const rtB = manager.getRuntime('bot-beta');
      assert.ok(rtA && rtB);
      assert.notEqual(rtA.getStorageRootDir(), rtB.getStorageRootDir());

      // 4. Two concurrent media jobs on same account isolate their files completely
      const [wsPath1, wsPath2] = await Promise.all([
        withTempWorkspace({ feature: 'sticker', botId: 'default', jobId: 'job-1' }, async (ws) => {
          const target = path.join(ws.path, 'shared-name.bin');
          fs.writeFileSync(target, 'account-default-job-1');
          await new Promise((r) => setTimeout(r, 40));
          assert.equal(fs.readFileSync(target, 'utf8'), 'account-default-job-1');
          return ws.path;
        }),
        withTempWorkspace({ feature: 'sticker', botId: 'default', jobId: 'job-2' }, async (ws) => {
          const target = path.join(ws.path, 'shared-name.bin');
          fs.writeFileSync(target, 'account-default-job-2');
          await new Promise((r) => setTimeout(r, 40));
          assert.equal(fs.readFileSync(target, 'utf8'), 'account-default-job-2');
          return ws.path;
        }),
      ]);
      assert.notEqual(wsPath1, wsPath2);
      assert.equal(fs.existsSync(wsPath1), false);
      assert.equal(fs.existsSync(wsPath2), false);

      // 5 & 6. Two accounts process real FFmpeg/PDF media concurrently while one account fails & another times out
      const engineA = new MediaEngine(rtA.getStorageRootDir(), { botId: 'default' });
      const engineB = new MediaEngine(rtB.getStorageRootDir(), { botId: 'bot-beta' });

      const accountAWorkspace = createTempWorkspace({ feature: 'long-media', botId: 'default' });
      const accountBWorkspace = createTempWorkspace({ feature: 'long-media', botId: 'bot-beta' });
      try {
        assert.match(path.basename(accountBWorkspace.path), /cuyara-bot-beta-/);
        assert.equal(isTempWorkspaceActive(accountAWorkspace.path), true);
        assert.equal(isTempWorkspaceActive(accountBWorkspace.path), true);

        // Stale cleanup (even maxAgeMs=0) MUST NOT delete active workspaces of in-flight jobs
        const staleDuringActive = cleanupStaleTempWorkspaces(0, { tempRoot });
        assert.ok(staleDuringActive.skippedActiveCount >= 2);
        assert.equal(fs.existsSync(accountAWorkspace.path), true);
        assert.equal(fs.existsSync(accountBWorkspace.path), true);
        assert.equal(safeCleanupTempWorkspace(accountBWorkspace.path, { expectedRoot: tempRoot }), false);
        assert.equal(fs.existsSync(accountBWorkspace.path), true);
      } finally {
        accountAWorkspace.cleanup();
        accountBWorkspace.cleanup();
      }

      // Run Account A real FFmpeg #sa + Account B real PDF concurrently alongside a failing job & timeout job
      const [saRes, qrPdfRes, failErr, timeoutErr] = await Promise.all([
        engineA.composeStickerAudioVideo({
          visualBuffer: fixtures.mp4Buf,
          visualMimeType: 'video/mp4',
          visualFileName: 'a.mp4',
          audioMode: 'KEEP',
          aspectRatio: '1:1',
          quality: 'STANDARD',
          title: 'Account A Concurrent SA',
        }),
        new QrPdfPlugin(rtB.getStorageRootDir(), logger, {
          patchStats: () => undefined,
          rememberSentId: () => undefined,
          botId: 'bot-beta',
        }).generatePdfFromImages({
          title: 'Account_B_PDF',
          images: [{ fileName: 'b.webp', mimeType: 'image/webp', buffer: fixtures.webpBuf }],
        }),
        withTempWorkspace({ feature: 'failing-media', botId: 'bot-fail' }, async (ws) => {
          fs.writeFileSync(path.join(ws.path, 'partial.tmp'), 'broken');
          throw new Error('Simulated Account Failure');
        }).catch((err: unknown) => err),
        withTempWorkspace({ feature: 'timeout-media', botId: 'bot-timeout', timeoutMs: 40 }, async (ws) => {
          fs.writeFileSync(path.join(ws.path, 'slow.tmp'), 'pending');
          await new Promise((r) => setTimeout(r, 150));
          return 'unexpected';
        }).catch((err: unknown) => err),
      ]);

      assert.ok(saRes.buffer.length > 1000);
      assert.equal(qrPdfRes.buffer.subarray(0, 5).toString('ascii'), '%PDF-');
      assert.ok(failErr instanceof Error && failErr.message.includes('Simulated Account Failure'));
      assert.ok(timeoutErr instanceof Error && timeoutErr.name === 'TimeoutError');

      // Stopping or removing bot-beta must not break default's ability to create/use workspaces
      await manager.stopBot('bot-beta');
      const afterStopWs = createTempWorkspace({ feature: 'after-other-stop', botId: 'default' });
      try {
        assert.equal(fs.existsSync(afterStopWs.path), true);
      } finally {
        afterStopWs.cleanup();
      }
      await manager.removeBot('bot-beta');

      // Wait briefly to ensure timeout timer callback finishes cleanly
      await new Promise((r) => setTimeout(r, 160));
    } finally {
      await manager.shutdownAll();
    }

    // 10. Zero orphan workspaces & zero active entries
    assert.deepEqual(getActiveTempWorkspacesSnapshot(), []);
    assert.deepEqual(
      fs.readdirSync(tempRoot).filter((n) => n.startsWith(CUYARA_TEMP_WORKSPACE_PREFIX)),
      []
    );
  } finally {
    fixtures.cleanup();
    restoreEnv(prevEnv);
    fs.rmSync(sandbox, { recursive: true, force: true });
  }
});

test('REG 8: Simulated backend restart wipes & recovers fresh valid temp workspaces', async () => {
  const prevEnv = snapshotEnv();
  const sandbox = fs.mkdtempSync(path.join('/tmp', 'cuyara-rel02-restart-'));
  const storageRoot = path.join(sandbox, 'core_data');
  fs.mkdirSync(storageRoot, { recursive: true });

  try {
    delete process.env.CUYARA_TEMP_DIR;
    process.env.BOT_STORAGE_DIR = storageRoot;
    process.env.TMPDIR = 'tmp';
    process.env.TEMP = 'tmp';
    process.env.TMP = 'tmp';

    // Boot 1
    const manager1 = new MultiBotManager(storageRoot);
    let firstRoot = '';
    try {
      const ws1 = createTempWorkspace({ feature: 'boot-1', botId: 'default' });
      firstRoot = ws1.rootDir;
      assert.equal(fs.existsSync(ws1.path), true);
      ws1.cleanup();
    } finally {
      await manager1.shutdownAll();
    }

    // Simulate OS / restart removing tmp root directory completely
    fs.rmSync(firstRoot, { recursive: true, force: true });
    assert.equal(fs.existsSync(firstRoot), false);
    unregisterTempFallbackRoot(storageRoot);

    // Boot 2 (simulate relative TMPDIR again on fresh process restart)
    process.env.TMPDIR = 'tmp';
    const manager2 = new MultiBotManager(storageRoot);
    try {
      const ws2 = createTempWorkspace({ feature: 'boot-2', botId: 'default' });
      try {
        assert.equal(path.isAbsolute(ws2.path), true);
        assert.equal(fs.existsSync(ws2.path), true);
        assert.equal(os.tmpdir(), ws2.rootDir);
      } finally {
        ws2.cleanup();
      }
    } finally {
      await manager2.shutdownAll();
    }

    assert.deepEqual(getActiveTempWorkspacesSnapshot(), []);
  } finally {
    unregisterTempFallbackRoot(storageRoot);
    restoreEnv(prevEnv);
    fs.rmSync(sandbox, { recursive: true, force: true });
  }
});

test('REG 9 & 10: Sticker, photo, video, status downloader, postStory, and PDF pipelines verify os.tmpdir() at Baileys upload time and leave zero orphans', async () => {
  const prevEnv = snapshotEnv();
  const sandbox = fs.mkdtempSync(path.join('/tmp', 'cuyara-rel02-pipelines-'));
  const storageDir = path.join(sandbox, 'wa_storage');
  const tempRoot = path.join(sandbox, 'wa_tmp_root');
  fs.mkdirSync(storageDir, { recursive: true });
  const fixtures = await createMediaFixtures();

  try {
    process.env.CUYARA_TEMP_DIR = tempRoot;
    process.env.BOT_STORAGE_DIR = storageDir;
    registerTempFallbackRoot(storageDir);

    const logger = new StructuredBotLogger(150);
    const sendAsserts: Array<{ kind: string; tmpdirAtSend: string }> = [];
    const mockSock = {
      user: { id: '628111222333:1@s.whatsapp.net', lid: '99887766@lid' },
      sendMessage: async (_jid: string, content: Record<string, unknown>) => {
        const curTmp = os.tmpdir();
        assert.equal(path.isAbsolute(curTmp), true, 'os.tmpdir() must be absolute during Baileys sendMessage');
        assert.equal(fs.existsSync(curTmp), true, 'os.tmpdir() must exist on disk during Baileys sendMessage');
        const kind =
          'sticker' in content
            ? 'sticker'
            : 'video' in content
              ? 'video'
              : 'image' in content
                ? 'image'
                : 'document' in content
                  ? 'document'
                  : 'text';
        sendAsserts.push({ kind, tmpdirAtSend: curTmp });
        return { key: { id: `rel02_sent_${sendAsserts.length}` } };
      },
      updateMediaMessage: async (m: unknown) => m,
    } as never;

    const stickerPlugin = new StickerPlugin(
      logger,
      {
        botId: 'acc-media-1',
        patchStats: () => undefined,
        rememberSentId: () => undefined,
        downloadMediaFn: async (_sock, msg) => {
          prepareMediaDownloadTempEnvironment('test-dl', { botId: 'acc-media-1' });
          const id = String(msg.key.id || '');
          if (id === 'stk_img') return fixtures.pngBuf;
          if (id === 'stk_vid' || id === 'sa_vid') return fixtures.mp4Buf;
          throw new Error(`Unknown mock media id ${id}`);
        },
      },
      new MediaEngine(storageDir, { botId: 'acc-media-1' })
    );

    const qrPdfPlugin = new QrPdfPlugin(storageDir, logger, {
      botId: 'acc-media-1',
      patchStats: () => undefined,
      rememberSentId: () => undefined,
    });

    const configManager = new ConfigManager(storageDir, {
      autoReadStatus: true,
      downloadMediaStatus: true,
    });
    const contactManager = new ContactManager(storageDir);
    const storyHandler = new StoryAndMediaHandler(storageDir, configManager, contactManager, logger, {
      botId: 'acc-media-1',
      getStats: () => ({
        storiesRead: 0,
        storiesLiked: 0,
        mediaDownloaded: 0,
        viewOnceCaptured: 0,
        callsRejected: 0,
        groupKicks: 0,
        storiesPosted: 0,
      }),
      patchStats: () => undefined,
      rememberSentId: () => undefined,
      downloadMediaFn: async (m) => {
        const id = String(m.key.id || '');
        if (id === 'st_img') return fixtures.pngBuf;
        if (id === 'st_vid') return fixtures.mp4Buf;
        throw new Error(`Unknown story id ${id}`);
      },
    });

    // Poison process.env.TMPDIR before each Baileys media upload/download to prove runtime auto-repairs it
    const poisonRelativeTmp = () => {
      process.env.TMPDIR = 'tmp';
      process.env.TEMP = 'tmp';
      process.env.TMP = 'tmp';
    };

    // 9a. Sticker photo
    poisonRelativeTmp();
    assert.equal(
      await stickerPlugin.handleWhatsAppStickerCommand(
        mockSock,
        { key: { remoteJid: '62812@s.whatsapp.net', id: 'stk_img' }, message: { imageMessage: { mimetype: 'image/png' } } } as never,
        's',
        ''
      ),
      true
    );

    // 9b. Sticker audio (#sa video)
    poisonRelativeTmp();
    assert.equal(
      await stickerPlugin.handleWhatsAppStickerCommand(
        mockSock,
        { key: { remoteJid: '62812@s.whatsapp.net', id: 'sa_vid' }, message: { videoMessage: { mimetype: 'video/mp4' } } } as never,
        'sa',
        ''
      ),
      true
    );

    // 9c. Status downloader (photo & video)
    poisonRelativeTmp();
    await storyHandler.handleStatusMessage(mockSock, {
      key: { remoteJid: 'status@broadcast', participant: '628555444333@s.whatsapp.net', id: 'st_img', fromMe: false },
      message: { imageMessage: { mimetype: 'image/png', caption: 'Status foto rel02' } },
    } as never);
    poisonRelativeTmp();
    await storyHandler.handleStatusMessage(mockSock, {
      key: { remoteJid: 'status@broadcast', participant: '628555444333@s.whatsapp.net', id: 'st_vid', fromMe: false },
      message: { videoMessage: { mimetype: 'video/mp4', caption: 'Status video rel02' } },
    } as never);

    // 9d. PostStory image upload
    poisonRelativeTmp();
    await storyHandler.postStory(mockSock, {
      type: 'IMAGE',
      text: 'PostStory test',
      mediaBase64: fixtures.pngBuf.toString('base64'),
      mediaMimeType: 'image/png',
      mediaFileName: 'story.png',
      targetNumbers: ['628555444333'],
    });

    // 9e. PDF command (#pdf from DOCX/TXT buffer + image) and #qr sendMessage
    poisonRelativeTmp();
    const pdfRes = await qrPdfPlugin.generatePdfFromImages({
      title: 'Rel02_PDF',
      images: [{ fileName: 'photo.webp', mimeType: 'image/webp', buffer: fixtures.webpBuf }],
    });
    assert.equal(pdfRes.buffer.subarray(0, 5).toString('ascii'), '%PDF-');

    poisonRelativeTmp();
    await qrPdfPlugin.handleWhatsAppQrPdfCommand(
      mockSock,
      { key: { remoteJid: '62812@s.whatsapp.net', id: 'qr_cmd_1' }, message: { conversation: '#qr https://cuyara.test' } } as never,
      'qr',
      'https://cuyara.test',
      'http://localhost:3000'
    );

    const mediaSends = sendAsserts.filter((s) => s.kind !== 'text');
    assert.ok(mediaSends.length >= 6, `Expected at least 6 media sends, got ${mediaSends.length}`);
    for (const s of mediaSends) {
      assert.ok(
        s.tmpdirAtSend === tempRoot ||
          (s.tmpdirAtSend.startsWith(`${tempRoot}${path.sep}`) &&
            path.basename(s.tmpdirAtSend).startsWith(CUYARA_TEMP_WORKSPACE_PREFIX)),
        `Expected os.tmpdir() at Baileys upload to be inside ${tempRoot}, got ${s.tmpdirAtSend}`
      );
    }

    // Also test ensureTempRoot when tempRoot is deleted mid-flight
    fs.rmSync(tempRoot, { recursive: true, force: true });
    assert.equal(fs.existsSync(tempRoot), false);
    const repaired = prepareBaileysMediaTempEnvironment('midrun-delete-recovery', { botId: 'acc-media-1' });
    assert.equal(repaired, tempRoot);
    assert.equal(fs.existsSync(tempRoot), true);

    // 10. Zero orphan temporary directories
    assert.deepEqual(getActiveTempWorkspacesSnapshot(), []);
    assert.deepEqual(
      fs.readdirSync(tempRoot).filter((n) => n.startsWith(CUYARA_TEMP_WORKSPACE_PREFIX)),
      []
    );
    assert.equal(fs.existsSync(path.join(process.cwd(), 'tmp')), false);
  } finally {
    unregisterTempFallbackRoot(storageDir);
    fixtures.cleanup();
    restoreEnv(prevEnv);
    fs.rmSync(sandbox, { recursive: true, force: true });
  }
});
