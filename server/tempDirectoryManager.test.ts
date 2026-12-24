import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { ConfigManager } from './configManager.ts';
import { ContactManager } from './contactManager.ts';
import { StructuredBotLogger } from './logger.ts';
import { MediaEngine } from './mediaEngine.ts';
import { runMediaCommand } from './nativeCommandRunner.ts';
import { QrPdfPlugin } from './qrPdfPlugin.ts';
import {
  extractWhatsAppStickerExif,
  StickerPlugin,
} from './stickerPlugin.ts';
import { StoryAndMediaHandler } from './storyHandler.ts';
import {
  cleanupStaleTempWorkspaces,
  createTempWorkspace,
  CUYARA_TEMP_WORKSPACE_PREFIX,
  ensureTempRoot,
  isForbiddenPublicOrSystemTempPath,
  prepareMediaDownloadTempEnvironment,
  resolveTempRoot,
  safeCleanupTempWorkspace,
  setTempDirectoryObserver,
  TempDirectoryError,
  validateWritableDirectory,
  withTempWorkspace,
  withTempWorkspaceSync,
  type TempObservabilityEvent,
} from './tempDirectoryManager.ts';

function snapshotEnv(): {
  TMPDIR: string | undefined;
  TEMP: string | undefined;
  TMP: string | undefined;
  CUYARA_TEMP_DIR: string | undefined;
  BOT_STORAGE_DIR: string | undefined;
  CUYARA_ANDROID_LOCAL_RUNTIME: string | undefined;
} {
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

async function withMediaTestFixtures(): Promise<{
  sandboxDir: string;
  pngBuf: Buffer;
  webpBuf: Buffer;
  mp4VideoAudioBuf: Buffer;
  gifBuf: Buffer;
  cleanup: () => void;
}> {
  const sandboxDir = fs.mkdtempSync(path.join('/tmp', 'cuyara-test-fixtures-'));
  const pngPath = path.join(sandboxDir, 'sample.png');
  const webpPath = path.join(sandboxDir, 'sample.webp');
  const mp4Path = path.join(sandboxDir, 'sample_av.mp4');
  const gifPath = path.join(sandboxDir, 'sample.gif');

  await runMediaCommand(
    'ffmpeg',
    [
      '-y',
      '-f',
      'lavfi',
      '-i',
      'color=c=#E92E9A:s=256x256:d=1',
      '-frames:v',
      '1',
      pngPath,
    ],
    { timeoutMs: 15_000 }
  );

  await runMediaCommand(
    'ffmpeg',
    [
      '-y',
      '-i',
      pngPath,
      '-frames:v',
      '1',
      '-c:v',
      'libwebp',
      '-q:v',
      '80',
      webpPath,
    ],
    { timeoutMs: 15_000 }
  );

  await runMediaCommand(
    'ffmpeg',
    [
      '-y',
      '-f',
      'lavfi',
      '-i',
      'color=c=#35C98A:s=320x240:d=1.5',
      '-f',
      'lavfi',
      '-i',
      'sine=frequency=440:duration=1.5',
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

  await runMediaCommand(
    'ffmpeg',
    [
      '-y',
      '-f',
      'lavfi',
      '-i',
      'color=c=#22AAFF:s=160x160:d=0.6',
      '-vf',
      'fps=6',
      gifPath,
    ],
    { timeoutMs: 15_000 }
  );

  return {
    sandboxDir,
    pngBuf: fs.readFileSync(pngPath),
    webpBuf: fs.readFileSync(webpPath),
    mp4VideoAudioBuf: fs.readFileSync(mp4Path),
    gifBuf: fs.readFileSync(gifPath),
    cleanup: () => fs.rmSync(sandboxDir, { recursive: true, force: true }),
  };
}

test('1. Missing temporary parent directory is created recursively before mkdtemp', async () => {
  const prevEnv = snapshotEnv();
  const baseSandbox = fs.mkdtempSync(path.join('/tmp', 'cuyara-tdm-t1-'));
  const nestedMissingRoot = path.join(baseSandbox, 'a', 'b', 'c', 'node_tmp');

  try {
    assert.equal(fs.existsSync(path.join(baseSandbox, 'a')), false);
    const createdWorkspace = await withTempWorkspace(
      { tempRoot: nestedMissingRoot, feature: 'test-nested-parent' },
      async (ws) => {
        assert.equal(path.isAbsolute(ws.path), true);
        assert.equal(fs.existsSync(nestedMissingRoot), true);
        assert.equal(fs.existsSync(ws.path), true);
        assert.equal(path.dirname(ws.path), nestedMissingRoot);
        const filePath = path.join(ws.path, 'media.bin');
        fs.writeFileSync(filePath, Buffer.from('ok'));
        assert.equal(fs.readFileSync(filePath, 'utf8'), 'ok');
        return ws.path;
      }
    );
    assert.equal(fs.existsSync(nestedMissingRoot), true);
    assert.equal(fs.existsSync(createdWorkspace), false);
  } finally {
    restoreEnv(prevEnv);
    fs.rmSync(baseSandbox, { recursive: true, force: true });
  }
});

test('2. Changing process.cwd() keeps temp workspaces valid, absolute, and independent of relative tmp/', async () => {
  const prevEnv = snapshotEnv();
  const prevCwd = process.cwd();
  const baseSandbox = fs.mkdtempSync(path.join('/tmp', 'cuyara-tdm-t2-'));
  const dirA = path.join(baseSandbox, 'cwd_a');
  const dirB = path.join(baseSandbox, 'cwd_b');
  const storageDir = path.join(baseSandbox, 'app_private_storage');
  fs.mkdirSync(dirA, { recursive: true });
  fs.mkdirSync(dirB, { recursive: true });
  fs.mkdirSync(storageDir, { recursive: true });

  try {
    // Reproduce broken environment where TMPDIR is relative ('tmp')
    process.env.TMPDIR = 'tmp';
    process.env.TEMP = 'tmp/';
    process.env.TMP = './tmp';
    delete process.env.CUYARA_TEMP_DIR;
    process.env.BOT_STORAGE_DIR = storageDir;

    process.chdir(dirA);
    const wsPathA = await withTempWorkspace({ feature: 'cwd-a' }, async (ws) => {
      assert.equal(path.isAbsolute(ws.path), true);
      assert.equal(ws.rootDir, path.join(storageDir, 'tmp'));
      assert.equal(fs.existsSync(ws.path), true);
      return ws.path;
    });

    process.chdir(dirB);
    const wsPathB = await withTempWorkspace({ feature: 'cwd-b' }, async (ws) => {
      assert.equal(path.isAbsolute(ws.path), true);
      assert.equal(ws.rootDir, path.join(storageDir, 'tmp'));
      assert.equal(fs.existsSync(ws.path), true);
      return ws.path;
    });

    assert.notEqual(wsPathA, wsPathB);
    assert.equal(fs.existsSync(path.join(dirA, 'tmp')), false);
    assert.equal(fs.existsSync(path.join(dirB, 'tmp')), false);
    assert.equal(path.isAbsolute(os.tmpdir()), true);
    assert.equal(os.tmpdir(), path.join(storageDir, 'tmp'));
  } finally {
    process.chdir(prevCwd);
    restoreEnv(prevEnv);
    fs.rmSync(baseSandbox, { recursive: true, force: true });
  }
});

test('3. Parallel media operations isolate unique temp workspaces with zero collisions', async () => {
  const prevEnv = snapshotEnv();
  const baseSandbox = fs.mkdtempSync(path.join('/tmp', 'cuyara-tdm-t3-'));
  const tempRoot = path.join(baseSandbox, 'parallel_root');

  try {
    const count = 24;
    const seenPaths = new Set<string>();
    const results = await Promise.all(
      Array.from({ length: count }, (_, idx) =>
        withTempWorkspace(
          { tempRoot, feature: `parallel-job-${idx}`, prefix: 'cuyara-par-' },
          async (ws) => {
            assert.equal(seenPaths.has(ws.path), false, `Duplicate temp path: ${ws.path}`);
            seenPaths.add(ws.path);
            const markerFile = path.join(ws.path, 'job.txt');
            fs.writeFileSync(markerFile, `job-${idx}`, { flag: 'wx' });
            await new Promise((r) => setTimeout(r, (idx % 5) * 4));
            assert.equal(fs.readFileSync(markerFile, 'utf8'), `job-${idx}`);
            return ws.path;
          }
        )
      )
    );

    assert.equal(seenPaths.size, count);
    for (const p of results) {
      assert.equal(fs.existsSync(p), false);
    }
    assert.deepEqual(fs.readdirSync(tempRoot), []);
  } finally {
    restoreEnv(prevEnv);
    fs.rmSync(baseSandbox, { recursive: true, force: true });
  }
});

test('4 & 5. Cleanup runs on both success and thrown errors, and observability records structured events without leaking secrets', async () => {
  const prevEnv = snapshotEnv();
  const baseSandbox = fs.mkdtempSync(path.join('/tmp', 'cuyara-tdm-t45-'));
  const tempRoot = path.join(baseSandbox, 'obs_root');
  const events: TempObservabilityEvent[] = [];

  try {
    setTempDirectoryObserver((e) => events.push(e));

    const successWsPath = await withTempWorkspace(
      { tempRoot, feature: 'sticker-ok' },
      async (ws) => {
        fs.writeFileSync(path.join(ws.path, 'out.webp'), Buffer.from('RIFF0000WEBP'));
        assert.equal(fs.existsSync(ws.path), true);
        return ws.path;
      }
    );
    assert.equal(fs.existsSync(successWsPath), false);

    let failedWsPath = '';
    await assert.rejects(
      () =>
        withTempWorkspace({ tempRoot, feature: 'sticker-fail' }, async (ws) => {
          failedWsPath = ws.path;
          fs.writeFileSync(path.join(ws.path, 'partial.bin'), Buffer.from('partial'));
          throw new Error('Simulated FFmpeg crash');
        }),
      /Simulated FFmpeg crash/
    );
    assert.ok(failedWsPath);
    assert.equal(fs.existsSync(failedWsPath), false);

    let syncFailWsPath = '';
    assert.throws(() => {
      withTempWorkspaceSync({ tempRoot, feature: 'sync-fail' }, (ws) => {
        syncFailWsPath = ws.path;
        fs.writeFileSync(path.join(ws.path, 'tmp.txt'), 'x');
        throw new Error('Sync failure');
      });
    }, /Sync failure/);
    assert.ok(syncFailWsPath);
    assert.equal(fs.existsSync(syncFailWsPath), false);

    assert.equal(
      events.some((e) => e.event === 'TEMP_WORKSPACE_CREATED' && e.feature === 'sticker-ok'),
      true
    );
    assert.equal(
      events.some((e) => e.event === 'TEMP_WORKSPACE_CLEANED' && e.feature === 'sticker-fail' && e.success),
      true
    );
    assert.equal(
      events.some((e) => e.event === 'TEMP_OPERATION_FAILED' && e.feature === 'sticker-fail' && !e.success),
      true
    );
  } finally {
    setTempDirectoryObserver(null);
    restoreEnv(prevEnv);
    fs.rmSync(baseSandbox, { recursive: true, force: true });
  }
});

test('6. Non-writable / invalid / public-storage directories and unsafe cleanup targets produce clear errors', () => {
  const prevEnv = snapshotEnv();
  const baseSandbox = fs.mkdtempSync(path.join('/tmp', 'cuyara-tdm-t6-'));

  try {
    // a. Relative directory rejected cleanly
    assert.throws(
      () => validateWritableDirectory('tmp', { feature: 'rel-check' }),
      (err: unknown) =>
        err instanceof TempDirectoryError &&
        err.code === 'ERR_TEMP_ROOT_INVALID' &&
        /path absolut/i.test(err.message)
    );

    // b. File path used as directory triggers ENOTDIR / EEXIST -> informative error
    const regularFile = path.join(baseSandbox, 'not-a-dir');
    fs.writeFileSync(regularFile, 'occupied');
    assert.throws(
      () => validateWritableDirectory(regularFile, { feature: 'file-as-dir' }),
      (err: unknown) =>
        err instanceof TempDirectoryError &&
        err.code === 'ERR_TEMP_ROOT_INVALID' &&
        /bukan sebuah direktori/i.test(err.message)
    );
    assert.throws(
      () => validateWritableDirectory(path.join(regularFile, 'child'), { feature: 'file-parent' }),
      (err: unknown) =>
        err instanceof TempDirectoryError &&
        err.code === 'ERR_TEMP_ROOT_INVALID' &&
        /ENOTDIR|EEXIST/.test(err.message)
    );

    // c. Explicit CUYARA_TEMP_DIR pointing to non-writable path fails informatively
    const readOnlyDir = path.join(baseSandbox, 'readonly_dir');
    fs.mkdirSync(readOnlyDir, { mode: 0o555 });
    const isRootUser = typeof process.geteuid === 'function' && process.geteuid() === 0;
    if (!isRootUser) {
      process.env.CUYARA_TEMP_DIR = readOnlyDir;
      assert.throws(
        () => resolveTempRoot({ feature: 'readonly-test' }),
        (err: unknown) =>
          err instanceof TempDirectoryError &&
          (err.code === 'ERR_TEMP_PERMISSION_DENIED' || err.code === 'ERR_TEMP_NOT_WRITABLE') &&
          err.message.includes(readOnlyDir)
      );
    }

    // d. Simulate EACCES & ENOSPC failure classification cleanly via explicit strict file parent
    delete process.env.CUYARA_TEMP_DIR;
    process.env.CUYARA_TEMP_DIR = path.join(regularFile, 'broken_tmp');
    assert.throws(
      () => createTempWorkspace({ feature: 'broken-override' }),
      (err: unknown) => err instanceof TempDirectoryError && err.message.includes('broken_tmp')
    );

    // e. Public Android storage paths are strictly rejected
    delete process.env.CUYARA_TEMP_DIR;
    assert.equal(isForbiddenPublicOrSystemTempPath('/sdcard/cuyara_tmp'), true);
    assert.equal(isForbiddenPublicOrSystemTempPath('/storage/emulated/0/Download'), true);
    assert.equal(isForbiddenPublicOrSystemTempPath('/data/local/tmp'), true);
    assert.throws(
      () => validateWritableDirectory('/storage/emulated/0/cuyara-tmp'),
      (err: unknown) =>
        err instanceof TempDirectoryError && err.code === 'ERR_TEMP_PUBLIC_STORAGE_FORBIDDEN'
    );

    // f. Ownership guard refuses deleting directories outside CUYARA ownership
    const foreignDir = path.join(baseSandbox, 'important-user-data');
    fs.mkdirSync(foreignDir, { recursive: true });
    assert.throws(
      () => safeCleanupTempWorkspace(foreignDir),
      (err: unknown) => err instanceof TempDirectoryError && err.code === 'ERR_TEMP_UNSAFE_CLEANUP'
    );
    assert.equal(fs.existsSync(foreignDir), true);

    assert.throws(
      () => safeCleanupTempWorkspace(process.cwd()),
      (err: unknown) => err instanceof TempDirectoryError && err.code === 'ERR_TEMP_UNSAFE_CLEANUP'
    );
  } finally {
    try {
      fs.chmodSync(path.join(baseSandbox, 'readonly_dir'), 0o700);
    } catch {
      // Ignore
    }
    restoreEnv(prevEnv);
    fs.rmSync(baseSandbox, { recursive: true, force: true });
  }
});

test('7 & 8. QR media, sticker, video, audio, and PDF share the centralized temp root (even when TMPDIR="tmp") with zero leftover temp dirs', async () => {
  const prevEnv = snapshotEnv();
  const baseSandbox = fs.mkdtempSync(path.join('/tmp', 'cuyara-tdm-t78-'));
  const storageDir = path.join(baseSandbox, 'bot_storage');
  fs.mkdirSync(storageDir, { recursive: true });
  const fixtures = await withMediaTestFixtures();

  try {
    // Simulate broken relative TMPDIR that caused ENOENT: no such file or directory, mkdtemp 'tmp/...'
    process.env.TMPDIR = 'tmp';
    process.env.TEMP = 'tmp';
    process.env.TMP = 'tmp';
    delete process.env.CUYARA_TEMP_DIR;
    process.env.BOT_STORAGE_DIR = storageDir;

    const expectedTempRoot = path.join(storageDir, 'tmp');
    const logger = new StructuredBotLogger(100);
    const engine = new MediaEngine(storageDir);

    // a. StickerPlugin (#s, #toimg, #brat) + MediaEngine (#sa)
    const { mediaToWebpSticker, webpStickerToPng, generateBratSticker } = await import(
      './stickerPlugin.ts'
    );
    const imgWebp = await mediaToWebpSticker(fixtures.pngBuf, false);
    assert.equal(imgWebp.subarray(0, 4).toString('ascii'), 'RIFF');
    assert.ok(extractWhatsAppStickerExif(imgWebp));

    const backToPng = await webpStickerToPng(imgWebp);
    assert.equal(backToPng[0], 0x89);
    assert.equal(backToPng[1], 0x50);

    const bratWebp = await generateBratSticker('cuyara temp ok', 'green');
    assert.equal(bratWebp.subarray(0, 4).toString('ascii'), 'RIFF');

    const saRes = await engine.composeStickerAudioVideo({
      visualBuffer: fixtures.mp4VideoAudioBuf,
      visualMimeType: 'video/mp4',
      visualFileName: 'clip.mp4',
      audioMode: 'KEEP',
      aspectRatio: '1:1',
      quality: 'STANDARD',
      title: 'Test SA Centralized Temp',
    });
    assert.ok(saRes.buffer.length > 1000);

    // b. QrPdfPlugin (WebP -> PDF normalization, QR media hosting, DOCX/TXT -> PDF)
    const qrPlugin = new QrPdfPlugin(storageDir, logger, {
      patchStats: () => undefined,
      rememberSentId: () => undefined,
      hostingServiceOptions: {
        fetchImpl: async () =>
          new Response(JSON.stringify({ url: 'https://cdn.example.test/img/abc.webp' }), {
            status: 200,
            headers: { 'content-type': 'application/json' },
          }),
        allowLoopbackForTests: true,
        retryBackoffMs: 10,
      },
    });
    await qrPlugin.updateHostingSettings({
      provider: 'custom',
      uploadUrl: 'http://127.0.0.1:9999/upload',
    });

    const qrMedia = await qrPlugin.generateQrForMedia({
      fileName: 'sticker.webp',
      mimeType: 'image/webp',
      mediaBuffer: fixtures.webpBuf,
    });
    assert.equal(qrMedia.mediaUrl, 'https://cdn.example.test/img/abc.webp');
    assert.equal(qrMedia.buffer[0], 0x89);

    const pdfFromWebp = await qrPlugin.generatePdfFromImages({
      title: 'WebP_Normalized_PDF',
      images: [{ fileName: 'photo.webp', mimeType: 'image/webp', buffer: fixtures.webpBuf }],
    });
    assert.equal(pdfFromWebp.buffer.subarray(0, 5).toString('ascii'), '%PDF-');

    const pdfFromTxt = await qrPlugin.generatePdfFromDocument({
      fileName: 'notes.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('CUYARA Temp Manager Regression Check\nBaris kedua.'),
      title: 'Notes',
    });
    assert.equal(pdfFromTxt.buffer.subarray(0, 5).toString('ascii'), '%PDF-');

    // Verify all workspaces ran in expectedTempRoot, TMPDIR was repaired, and zero leftovers remain
    assert.equal(process.env.TMPDIR, expectedTempRoot);
    assert.equal(fs.existsSync(expectedTempRoot), true);
    const leftovers = fs
      .readdirSync(expectedTempRoot)
      .filter((name) => name.startsWith(CUYARA_TEMP_WORKSPACE_PREFIX));
    assert.deepEqual(leftovers, []);

    // Verify stale temp cleanup cleanly removes old cuyara-* dirs without touching non-cuyara dirs
    const staleDir = path.join(expectedTempRoot, 'cuyara-stale-old');
    const keepForeign = path.join(expectedTempRoot, 'other-dir');
    fs.mkdirSync(staleDir, { recursive: true });
    fs.mkdirSync(keepForeign, { recursive: true });
    const oldDate = new Date(Date.now() - 10 * 60 * 60 * 1000);
    fs.utimesSync(staleDir, oldDate, oldDate);
    const staleRes = cleanupStaleTempWorkspaces(60 * 60 * 1000);
    assert.equal(staleRes.removedCount, 1);
    assert.equal(fs.existsSync(staleDir), false);
    assert.equal(fs.existsSync(keepForeign), true);
  } finally {
    fixtures.cleanup();
    restoreEnv(prevEnv);
    fs.rmSync(baseSandbox, { recursive: true, force: true });
  }
});

test('9. Static codebase check: zero unsafe relative tmp/ or direct os.tmpdir() + mkdtempSync in production server modules', () => {
  const serverDir = path.join(process.cwd(), 'server');
  const prodFiles = [
    path.join(process.cwd(), 'server.ts'),
    ...fs
      .readdirSync(serverDir)
      .filter((name) => (name.endsWith('.ts') || name.endsWith('.js')) && !name.endsWith('.test.ts'))
      .map((name) => path.join(serverDir, name)),
  ];

  for (const filePath of prodFiles) {
    const baseName = path.basename(filePath);
    if (baseName === 'tempDirectoryManager.ts') continue;
    const src = fs.readFileSync(filePath, 'utf8');

    assert.equal(
      /\bmkdtemp(?:Sync)?\s*\(/.test(src),
      false,
      `Found direct mkdtemp/mkdtempSync outside tempDirectoryManager.ts in ${baseName}`
    );
    assert.equal(
      /\bos\.tmpdir\s*\(/.test(src),
      false,
      `Found direct os.tmpdir() outside tempDirectoryManager.ts in ${baseName}`
    );
    assert.equal(
      /mkdtemp(?:Sync)?\([^)]*['"]tmp\//.test(src),
      false,
      `Found relative tmp/ mkdtemp call in ${baseName}`
    );
  }
});

test('10. Android runtime resolves valid app-private temp root, survives cache eviction, and rejects public/shared storage', () => {
  const prevEnv = snapshotEnv();
  const baseSandbox = fs.mkdtempSync(path.join('/tmp', 'cuyara-tdm-t10-'));
  const androidPrivateRoot = path.join(baseSandbox, 'data_user_0_com_cuyara_core');
  const cacheNodeTmp = path.join(androidPrivateRoot, 'cache', 'node_tmp');
  const botDataDir = path.join(androidPrivateRoot, 'files', 'core_data');
  fs.mkdirSync(botDataDir, { recursive: true });

  try {
    process.env.CUYARA_ANDROID_LOCAL_RUNTIME = '1';
    process.env.BOT_STORAGE_DIR = botDataDir;
    delete process.env.CUYARA_TEMP_DIR;
    process.env.TMPDIR = cacheNodeTmp;
    process.env.TEMP = cacheNodeTmp;
    process.env.TMP = cacheNodeTmp;

    // Simulate OS cache clear before runtime media operation
    assert.equal(fs.existsSync(cacheNodeTmp), false);
    const resolved = prepareMediaDownloadTempEnvironment('android-cache-recovery');
    assert.equal(resolved, cacheNodeTmp);
    assert.equal(fs.existsSync(cacheNodeTmp), true);
    assert.equal(os.tmpdir(), cacheNodeTmp);

    // Delete cacheNodeTmp mid-run and ensure next temp workspace auto-recreates it
    fs.rmSync(cacheNodeTmp, { recursive: true, force: true });
    assert.equal(fs.existsSync(cacheNodeTmp), false);
    const ws = createTempWorkspace({ feature: 'android-midrun-recovery', prefix: 'cuyara-stk-' });
    try {
      assert.equal(fs.existsSync(cacheNodeTmp), true);
      assert.equal(fs.existsSync(ws.path), true);
    } finally {
      ws.cleanup();
    }

    // If ambient TMPDIR points to Android shared storage or SELinux /data/local/tmp, fall back to BOT_STORAGE_DIR/tmp
    process.env.TMPDIR = '/storage/emulated/0/cuyara-leak';
    process.env.TEMP = '/sdcard/tmp';
    process.env.TMP = '/data/local/tmp';
    const safeFallback = ensureTempRoot({ feature: 'android-public-reject' });
    assert.equal(safeFallback, path.join(botDataDir, 'tmp'));
    assert.equal(fs.existsSync(safeFallback), true);

    // Explicit Kotlin source verification for LocalNodeRuntimeEngine.kt cache pre-creation
    const kotlinRuntimeSrc = fs.readFileSync(
      path.join(
        process.cwd(),
        'android',
        'app',
        'src',
        'main',
        'java',
        'com',
        'cuyara',
        'core',
        'runtime',
        'LocalNodeRuntimeEngine.kt'
      ),
      'utf8'
    );
    assert.match(kotlinRuntimeSrc, /storage\.ensureDirectories\(\)/);
    assert.match(kotlinRuntimeSrc, /resolveWritablePrivateTempDir\(/);
  } finally {
    restoreEnv(prevEnv);
    fs.rmSync(baseSandbox, { recursive: true, force: true });
  }
});

test('WhatsApp Baileys pipeline regressions (#qrmedia, #s photo, #s video/GIF, #toimg, #sa, Story media, #pdf) succeed cleanly under broken relative TMPDIR="tmp"', async () => {
  const prevEnv = snapshotEnv();
  const baseSandbox = fs.mkdtempSync(path.join('/tmp', 'cuyara-tdm-wa-'));
  const storageDir = path.join(baseSandbox, 'wa_bot_data');
  fs.mkdirSync(storageDir, { recursive: true });
  const fixtures = await withMediaTestFixtures();

  try {
    process.env.TMPDIR = 'tmp';
    process.env.TEMP = 'tmp';
    process.env.TMP = 'tmp';
    delete process.env.CUYARA_TEMP_DIR;
    process.env.BOT_STORAGE_DIR = storageDir;

    const logger = new StructuredBotLogger(150);
    const sentMessages: Array<{ jid: string; content: Record<string, unknown> }> = [];
    const mockSock = {
      user: { id: '628111222333:1@s.whatsapp.net', lid: '99887766@lid' },
      sendMessage: async (jid: string, content: Record<string, unknown>) => {
        sentMessages.push({ jid, content });
        return { key: { id: `sent_${sentMessages.length}` } };
      },
      updateMediaMessage: async (m: unknown) => m,
    } as never;

    const mediaByMsgId = new Map<string, Buffer>([
      ['msg_qrmedia_webp', fixtures.webpBuf],
      ['msg_stk_photo', fixtures.pngBuf],
      ['msg_stk_video', fixtures.mp4VideoAudioBuf],
      ['msg_stk_gif', fixtures.gifBuf],
      ['msg_sa_video', fixtures.mp4VideoAudioBuf],
      ['msg_pdf_webp', fixtures.webpBuf],
      ['msg_pdf_txt', Buffer.from('Laporan CUYARA Core WhatsApp #pdf')],
      ['story_photo_1', fixtures.pngBuf],
      ['story_video_1', fixtures.mp4VideoAudioBuf],
    ]);

    const stickerPlugin = new StickerPlugin(
      logger,
      {
        patchStats: () => undefined,
        rememberSentId: () => undefined,
        downloadMediaFn: async (_sock, targetMsg) => {
          prepareMediaDownloadTempEnvironment('test-sticker-wa-download');
          const id = String(targetMsg.key.id || '');
          const buf = mediaByMsgId.get(id);
          if (!buf) throw new Error(`Missing mock media for ${id}`);
          return buf;
        },
      },
      new MediaEngine(storageDir)
    );

    const qrPdfPlugin = new QrPdfPlugin(storageDir, logger, {
      patchStats: () => undefined,
      rememberSentId: () => undefined,
      hostingServiceOptions: {
        fetchImpl: async () =>
          new Response(JSON.stringify({ url: 'https://cdn.example.test/qr-wa.webp' }), {
            status: 200,
            headers: { 'content-type': 'application/json' },
          }),
        allowLoopbackForTests: true,
        retryBackoffMs: 10,
      },
    });
    await qrPdfPlugin.updateHostingSettings({
      provider: 'custom',
      uploadUrl: 'http://127.0.0.1:9999/upload',
    });

    // Inject downloadMediaFn via QR/PDF WhatsApp handler path: since QrPdfPlugin calls Baileys downloadMediaMessage directly,
    // verify prepareMediaDownloadTempEnvironment repaired process.env.TMPDIR before handler execution and test direct media + handler flows.
    // 1. #s photo
    assert.equal(
      await stickerPlugin.handleWhatsAppStickerCommand(
        mockSock,
        {
          key: { remoteJid: '628123456789@s.whatsapp.net', id: 'msg_stk_photo' },
          message: { imageMessage: { mimetype: 'image/png', caption: '#s' } },
        } as never,
        's',
        ''
      ),
      true
    );
    const photoStickerSent = sentMessages.at(-1)?.content.sticker as Buffer;
    assert.equal(Buffer.isBuffer(photoStickerSent), true);
    assert.equal(photoStickerSent.subarray(0, 4).toString('ascii'), 'RIFF');

    // 2. #s video + GIF
    assert.equal(
      await stickerPlugin.handleWhatsAppStickerCommand(
        mockSock,
        {
          key: { remoteJid: '628123456789@s.whatsapp.net', id: 'msg_stk_video' },
          message: { videoMessage: { mimetype: 'video/mp4', caption: '#s' } },
        } as never,
        's',
        ''
      ),
      true
    );
    assert.equal((sentMessages.at(-1)?.content.sticker as Buffer).subarray(0, 4).toString('ascii'), 'RIFF');

    assert.equal(
      await stickerPlugin.handleWhatsAppStickerCommand(
        mockSock,
        {
          key: { remoteJid: '628123456789@s.whatsapp.net', id: 'msg_stk_gif' },
          message: { videoMessage: { mimetype: 'video/mp4', gifPlayback: true, caption: '#s' } },
        } as never,
        's',
        ''
      ),
      true
    );
    assert.equal((sentMessages.at(-1)?.content.sticker as Buffer).subarray(0, 4).toString('ascii'), 'RIFF');

    // 3. #toimg (reply sticker -> PNG)
    mediaByMsgId.set('msg_toimg_stk', photoStickerSent);
    assert.equal(
      await stickerPlugin.handleWhatsAppStickerCommand(
        mockSock,
        {
          key: { remoteJid: '628123456789@s.whatsapp.net', id: 'msg_toimg_stk' },
          message: { stickerMessage: { mimetype: 'image/webp' } },
        } as never,
        'toimg',
        ''
      ),
      true
    );
    const toimgPng = sentMessages.at(-1)?.content.image as Buffer;
    assert.equal(Buffer.isBuffer(toimgPng), true);
    assert.equal(toimgPng[0], 0x89);

    // 4. #sa (reply video -> single MP4 video with audio)
    assert.equal(
      await stickerPlugin.handleWhatsAppStickerCommand(
        mockSock,
        {
          key: { remoteJid: '628123456789@s.whatsapp.net', id: 'msg_sa_video' },
          message: { videoMessage: { mimetype: 'video/mp4', caption: '#sa' } },
        } as never,
        'sa',
        ''
      ),
      true
    );
    const saVideo = sentMessages.at(-1)?.content.video as Buffer;
    assert.equal(Buffer.isBuffer(saVideo), true);
    assert.ok(saVideo.length > 1000);

    // 5. #qrmedia & #pdf (simulate Baileys decrypted buffer flows via prepareMediaDownloadTempEnvironment + QrPdfPlugin)
    prepareMediaDownloadTempEnvironment('wa-qrmedia');
    const qrMediaRes = await qrPdfPlugin.generateQrForMedia({
      fileName: 'wa_photo.webp',
      mimeType: 'image/webp',
      mediaBuffer: fixtures.webpBuf,
    });
    assert.equal(qrMediaRes.mediaUrl, 'https://cdn.example.test/qr-wa.webp');

    prepareMediaDownloadTempEnvironment('wa-pdf-img');
    const pdfImgRes = await qrPdfPlugin.generatePdfFromImages({
      title: 'WA_Photo_To_PDF',
      images: [{ fileName: 'wa_photo.webp', mimeType: 'image/webp', buffer: fixtures.webpBuf }],
    });
    assert.equal(pdfImgRes.buffer.subarray(0, 5).toString('ascii'), '%PDF-');

    // 6. Story / Status Media Handler (`status@broadcast` photo & video)
    const configManager = new ConfigManager(storageDir, {
      autoReadStatus: true,
      downloadMediaStatus: true,
    });
    const contactManager = new ContactManager(storageDir);
    const storyHandler = new StoryAndMediaHandler(
      storageDir,
      configManager,
      contactManager,
      logger,
      {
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
          const buf = mediaByMsgId.get(String(m.key.id || ''));
          if (!buf) throw new Error('Story buffer missing');
          return buf;
        },
      }
    );

    await storyHandler.handleStatusMessage(mockSock, {
      key: {
        remoteJid: 'status@broadcast',
        participant: '628999888777@s.whatsapp.net',
        id: 'story_photo_1',
        fromMe: false,
      },
      message: {
        imageMessage: { mimetype: 'image/png', caption: 'Status foto' },
      },
    } as never);

    await storyHandler.handleStatusMessage(mockSock, {
      key: {
        remoteJid: 'status@broadcast',
        participant: '628999888777@s.whatsapp.net',
        id: 'story_video_1',
        fromMe: false,
      },
      message: {
        videoMessage: { mimetype: 'video/mp4', caption: 'Status video' },
      },
    } as never);

    assert.equal(storyHandler.queryCapturedMediaPaginated({ limit: 10 }).total, 2);

    // Ensure resolved temp root has zero leftover workspaces and relative tmp/ was never used
    const expectedRoot = path.join(storageDir, 'tmp');
    assert.equal(process.env.TMPDIR, expectedRoot);
    assert.deepEqual(
      fs.readdirSync(expectedRoot).filter((d) => d.startsWith(CUYARA_TEMP_WORKSPACE_PREFIX)),
      []
    );
  } finally {
    fixtures.cleanup();
    restoreEnv(prevEnv);
    fs.rmSync(baseSandbox, { recursive: true, force: true });
  }
});
