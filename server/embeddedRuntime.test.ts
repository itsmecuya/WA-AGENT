import assert from 'node:assert/strict';
import { spawn, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import vm from 'node:vm';
import { WebSocket } from 'ws';
import { validatePluginSourceCode } from './openPluginHost.ts';
import {
  compositeQrLogoViaHost,
  convertImageViaHost,
  getHostCapabilities,
  hasAndroidBitmapBridge,
  isAndroidEmbeddedRuntime,
  isMediaBinaryAvailable,
  renderAudioCardPngViaHost,
  renderBratPngViaHost,
  resetHostCapabilitiesCache,
  runMediaCommand,
  type AndroidNativeHostBridge,
} from './nativeCommandRunner.ts';

function makeTempDir(prefix: string): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

test('nativeCommandRunner delegates media jobs and Bitmap rendering to globalThis.__cuyaraAndroidHost', async () => {
  const globalRecord = globalThis as unknown as {
    __cuyaraAndroidHost?: AndroidNativeHostBridge;
  };
  const previousHost = globalRecord.__cuyaraAndroidHost;
  resetHostCapabilitiesCache();

  try {
    let pollAttempts = 0;
    const capturedCalls: Array<{ fn: string; payload: string }> = [];

    globalRecord.__cuyaraAndroidHost = {
      getEnvironmentInfoJson: () =>
        JSON.stringify({
          ffmpeg: true,
          ffprobe: true,
          androidBitmap: true,
          imagemagick: false,
          libreoffice: false,
          platform: 'android',
          abi: 'arm64-v8a',
          runtime: 'javet-node-android',
        }),
      startFfmpegJob: (argsJson: string) => {
        capturedCalls.push({ fn: 'startFfmpegJob', payload: argsJson });
        return JSON.stringify({ jobId: 'job-ffmpeg-1' });
      },
      startFfprobeJob: (argsJson: string) => {
        capturedCalls.push({ fn: 'startFfprobeJob', payload: argsJson });
        return JSON.stringify({ jobId: 'job-ffprobe-1' });
      },
      pollJobResult: (jobId: string) => {
        pollAttempts += 1;
        if (jobId === 'job-ffmpeg-1' && pollAttempts === 1) {
          return JSON.stringify({ status: 'RUNNING' });
        }
        if (jobId === 'job-ffprobe-1') {
          return JSON.stringify({
            status: 'FAILED',
            error: 'Invalid input probe',
          });
        }
        return JSON.stringify({
          status: 'COMPLETED',
          stdout: 'ffmpeg-ok',
          stderr: '',
          returnCode: 0,
        });
      },
      renderStickerTextPngJson: (paramsJson: string) => {
        capturedCalls.push({ fn: 'renderStickerTextPngJson', payload: paramsJson });
        return JSON.stringify({ ok: true });
      },
      renderAudioCardPngJson: (paramsJson: string) => {
        capturedCalls.push({ fn: 'renderAudioCardPngJson', payload: paramsJson });
        return JSON.stringify({ ok: true });
      },
      convertImageFormatJson: (paramsJson: string) => {
        capturedCalls.push({ fn: 'convertImageFormatJson', payload: paramsJson });
        return JSON.stringify({ ok: true });
      },
      compositeQrLogoJson: (paramsJson: string) => {
        capturedCalls.push({ fn: 'compositeQrLogoJson', payload: paramsJson });
        return JSON.stringify({ ok: true });
      },
    };

    assert.equal(isAndroidEmbeddedRuntime(), true);
    const caps = getHostCapabilities();
    assert.ok(caps);
    assert.equal(caps.abi, 'arm64-v8a');
    assert.equal(isMediaBinaryAvailable('ffmpeg'), true);
    assert.equal(isMediaBinaryAvailable('ffprobe'), true);
    assert.equal(isMediaBinaryAvailable('convert'), false);
    assert.equal(isMediaBinaryAvailable('soffice'), false);
    assert.equal(hasAndroidBitmapBridge(), true);

    const ffmpegRes = await runMediaCommand('ffmpeg', ['-i', 'in.mp4', 'out.webp']);
    assert.equal(ffmpegRes.stdout, 'ffmpeg-ok');
    assert.equal(pollAttempts, 2);

    await assert.rejects(
      () => runMediaCommand('ffprobe', ['-show_streams', 'bad.mp4']),
      /Invalid input probe/
    );

    await assert.rejects(
      () => runMediaCommand('soffice', ['--headless', '--convert-to', 'pdf', 'doc.docx']),
      /tidak tersedia di lingkungan Android terisolasi/
    );

    assert.equal(await renderBratPngViaHost('cuyara', '/tmp/brat.png', 'green'), true);
    assert.equal(
      await renderAudioCardPngViaHost({
        title: 'Audio Test',
        badgeLabel: 'MP4',
        outPngPath: '/tmp/card.png',
      }),
      true
    );
    assert.equal(
      await convertImageViaHost({
        inputPath: '/tmp/in.webp',
        outputPath: '/tmp/out.png',
        format: 'png',
      }),
      true
    );
    assert.equal(
      await compositeQrLogoViaHost({
        qrPath: '/tmp/qr.png',
        logoPath: '/tmp/logo.png',
        outPath: '/tmp/qr-out.png',
        logoSize: 96,
      }),
      true
    );

    assert.equal(
      capturedCalls.some(
        (c) => c.fn === 'renderStickerTextPngJson' && JSON.parse(c.payload).variant === 'green'
      ),
      true
    );
    assert.equal(
      capturedCalls.some(
        (c) => c.fn === 'compositeQrLogoJson' && JSON.parse(c.payload).logoSize === 96
      ),
      true
    );
  } finally {
    resetHostCapabilitiesCache();
    if (previousHost === undefined) {
      delete globalRecord.__cuyaraAndroidHost;
    } else {
      globalRecord.__cuyaraAndroidHost = previousHost;
    }
  }
});

test('standalone server-bundle.cjs runs in isolated dir without node_modules on 127.0.0.1 with local RPC token & static dist', async () => {
  const rootDir = process.cwd();
  const runtimeSrcDir = path.join(rootDir, 'android', 'app', 'src', 'main', 'assets', 'bot-runtime');
  const webSrcDir = path.join(rootDir, 'android', 'app', 'src', 'main', 'assets', 'web');
  const bundleFile = path.join(runtimeSrcDir, 'server-bundle.cjs');

  assert.equal(
    fs.existsSync(bundleFile),
    true,
    'server-bundle.cjs harus tersedia (jalankan npm run bundle:android-assets terlebih dahulu)'
  );
  assert.equal(
    fs.existsSync(path.join(webSrcDir, 'index.html')),
    true,
    'assets/web/index.html harus tersedia'
  );

  const tmpRoot = makeTempDir('cuyara-isolated-bundle-');
  const isolatedRuntimeDir = path.join(tmpRoot, 'runtime');
  const isolatedWebDir = path.join(tmpRoot, 'web');
  const isolatedDataDir = path.join(tmpRoot, 'bot_data');
  const localToken = 'test-local-token-android-rpc-99';
  let child: ChildProcess | null = null;

  try {
    fs.cpSync(runtimeSrcDir, isolatedRuntimeDir, { recursive: true });
    fs.cpSync(webSrcDir, isolatedWebDir, { recursive: true });
    fs.mkdirSync(isolatedDataDir, { recursive: true });

    // Pastikan benar-benar tidak ada node_modules di ruang isolasi
    assert.equal(fs.existsSync(path.join(tmpRoot, 'node_modules')), false);
    assert.equal(fs.existsSync(path.join(isolatedRuntimeDir, 'node_modules')), false);

    const spawnedProc: ChildProcess = spawn(
      process.execPath,
      [path.join(isolatedRuntimeDir, 'server-bundle.cjs')],
      {
        cwd: isolatedRuntimeDir,
        env: {
          ...process.env,
          NODE_ENV: 'production',
          HOST: '127.0.0.1',
          PORT: '0',
          BOT_STORAGE_DIR: isolatedDataDir,
          CUYARA_ANDROID_LOCAL_RUNTIME: '1',
          CUYARA_ANDROID_AUTOSTART: '1',
          CUYARA_ANDROID_AUTO_RESUME: '0',
          CUYARA_REQUIRE_AUTH: 'false',
          CUYARA_LOCAL_RPC_TOKEN: localToken,
          CUYARA_STATIC_DIST_DIR: isolatedWebDir,
        },
        stdio: ['ignore', 'pipe', 'pipe'],
      }
    );
    child = spawnedProc;

    const listeningPort = await new Promise<number>((resolve, reject) => {
      const stdoutChunks: string[] = [];
      const stderrChunks: string[] = [];
      let settled = false;

      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          reject(
            new Error(
              `Timeout menunggu server-bundle.cjs listening. stdout=${stdoutChunks.join('')} stderr=${stderrChunks.join('')}`
            )
          );
        }
      }, 15_000);

      spawnedProc.stdout?.on('data', (chunk: Buffer) => {
        const text = chunk.toString('utf8');
        stdoutChunks.push(text);
        const match = text.match(/Server listening on http:\/\/127\.0\.0\.1:(\d+)/);
        if (match && !settled) {
          settled = true;
          clearTimeout(timer);
          resolve(Number(match[1]));
        }
      });

      spawnedProc.stderr?.on('data', (chunk: Buffer) => {
        stderrChunks.push(chunk.toString('utf8'));
      });

      spawnedProc.on('exit', (code) => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          reject(
            new Error(
              `server-bundle.cjs keluar lebih awal (code=${code}). stdout=${stdoutChunks.join('')} stderr=${stderrChunks.join('')}`
            )
          );
        }
      });
    });

    assert.ok(listeningPort > 0);
    const baseUrl = `http://127.0.0.1:${listeningPort}`;

    // 1. /api/health terbuka tanpa token & authEnforced = false
    const healthRes = await fetch(`${baseUrl}/api/health`);
    assert.equal(healthRes.status, 200);
    const healthJson = (await healthRes.json()) as { ok: boolean; authEnforced: boolean };
    assert.equal(healthJson.ok, true);
    assert.equal(healthJson.authEnforced, false);

    // 2. Endpoint API privat diblokir tanpa X-Cuyara-Local-Token
    const unauthBotsRes = await fetch(`${baseUrl}/api/bots`);
    assert.equal(unauthBotsRes.status, 401);

    // 3. Endpoint API privat berhasil dengan X-Cuyara-Local-Token tanpa wajib login VPS
    const authBotsRes = await fetch(`${baseUrl}/api/bots`, {
      headers: { 'x-cuyara-local-token': localToken },
    });
    assert.equal(authBotsRes.status, 200);

    // 4. Endpoint network-recovered tersedia & mengembalikan struktur yang diharapkan
    const recoverRes = await fetch(`${baseUrl}/api/bots/network-recovered`, {
      method: 'POST',
      headers: { 'x-cuyara-local-token': localToken },
    });
    assert.equal(recoverRes.status, 200);
    const recoverJson = (await recoverRes.json()) as {
      ok: boolean;
      reconnectedIds: string[];
      skippedIds: string[];
    };
    assert.equal(recoverJson.ok, true);
    assert.ok(Array.isArray(recoverJson.reconnectedIds));
    assert.ok(Array.isArray(recoverJson.skippedIds));

    // 5. Static SPA disajikan dari CUYARA_STATIC_DIST_DIR tanpa Vite
    const indexRes = await fetch(`${baseUrl}/`);
    assert.equal(indexRes.status, 200);
    const indexHtml = await indexRes.text();
    assert.match(indexHtml, /<div id="root"><\/div>/i);

    // 6. WebSocket /ws/bot menolak tanpa token lt=
    await assert.rejects(
      () =>
        new Promise<void>((resolve, reject) => {
          const ws = new WebSocket(`ws://127.0.0.1:${listeningPort}/ws/bot`);
          ws.once('open', () => {
            ws.close();
            resolve();
          });
          ws.once('error', (err) => reject(err));
          ws.once('unexpected-response', () => reject(new Error('WS rejected 401')));
        })
    );

    // 7. WebSocket /ws/bot menerima dengan ?lt=<token> & mengirim snapshot
    const snapshotEvent = await new Promise<{ type: string; botId?: string }>((resolve, reject) => {
      const ws = new WebSocket(
        `ws://127.0.0.1:${listeningPort}/ws/bot?lt=${encodeURIComponent(localToken)}`
      );
      const t = setTimeout(() => {
        ws.terminate();
        reject(new Error('Timeout menunggu snapshot WebSocket lokal'));
      }, 5000);
      ws.on('message', (raw) => {
        clearTimeout(t);
        const parsed = JSON.parse(raw.toString()) as { type: string; botId?: string };
        ws.close();
        resolve(parsed);
      });
      ws.once('error', (err) => {
        clearTimeout(t);
        reject(err);
      });
    });
    assert.equal(snapshotEvent.type, 'snapshot');
    assert.ok(snapshotEvent.botId);
  } finally {
    if (child && !child.killed) {
      await new Promise<void>((resolve) => {
        const proc = child!;
        const forceTimer = setTimeout(() => {
          try {
            proc.kill('SIGKILL');
          } catch {
            // Ignore
          }
          resolve();
        }, 2500);
        proc.once('exit', () => {
          clearTimeout(forceTimer);
          resolve();
        });
        proc.kill('SIGTERM');
      });
    }
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});

test('server-bundle.cjs boots via CJS require() with __cuyaraAndroidHost callback, serves QR/pairing endpoints, and avoids global Long hoisting in vm.runInThisContext', async () => {
  const rootDir = process.cwd();
  const runtimeSrcDir = path.join(rootDir, 'android', 'app', 'src', 'main', 'assets', 'bot-runtime');
  const webSrcDir = path.join(rootDir, 'android', 'app', 'src', 'main', 'assets', 'web');
  const bundleFile = path.join(runtimeSrcDir, 'server-bundle.cjs');

  assert.equal(fs.existsSync(bundleFile), true, 'server-bundle.cjs harus tersedia');
  assert.equal(fs.existsSync(path.join(webSrcDir, 'index.html')), true, 'assets/web/index.html harus tersedia');

  const tmpRoot = makeTempDir('cuyara-javet-sim-');
  const isolatedRuntimeDir = path.join(tmpRoot, 'runtime');
  const isolatedWebDir = path.join(tmpRoot, 'web');
  const isolatedDataDir = path.join(tmpRoot, 'bot_data');
  const localToken = 'test-javet-sim-token-777';

  // 1. Uji eksekusi via vm.runInThisContext (mode global script sebelum patch Javet require)
  // Memastikan IIFE wrapper di esbuild mencegah crash: TypeError: $util.Long.fromBits is not a function
  let vmChild: ChildProcess | null = null;
  let cjsChild: ChildProcess | null = null;

  const stopChild = async (proc: ChildProcess | null) => {
    if (!proc || proc.killed) return;
    await new Promise<void>((resolve) => {
      const forceTimer = setTimeout(() => {
        try {
          proc.kill('SIGKILL');
        } catch {
          // Ignore
        }
        resolve();
      }, 2500);
      proc.once('exit', () => {
        clearTimeout(forceTimer);
        resolve();
      });
      proc.kill('SIGTERM');
    });
  };

  try {
    fs.cpSync(runtimeSrcDir, isolatedRuntimeDir, { recursive: true });
    fs.cpSync(webSrcDir, isolatedWebDir, { recursive: true });
    fs.mkdirSync(isolatedDataDir, { recursive: true });

    const vmDataDir = path.join(tmpRoot, 'vm_bot_data');
    fs.mkdirSync(vmDataDir, { recursive: true });

    const vmScript = `
      const fs = require('node:fs');
      const vm = require('node:vm');
      const { createRequire } = require('node:module');
      const bundlePath = process.argv[1];
      globalThis.__cuyaraAndroidHost = {
        notifyServerListening(port) {
          process.stdout.write('HOST_LISTENING:' + port + '\\n');
        },
        notifyServerError(msg) {
          process.stderr.write('HOST_ERROR:' + msg + '\\n');
        },
      };
      // Sediakan require/module/filename/dirname seperti mode CJS atau global wrapper
      globalThis.require = createRequire(bundlePath);
      const code = fs.readFileSync(bundlePath, 'utf8');
      vm.runInThisContext(code, { filename: bundlePath });
    `;

    vmChild = spawn(
      process.execPath,
      ['-e', vmScript, path.join(isolatedRuntimeDir, 'server-bundle.cjs')],
      {
        cwd: isolatedRuntimeDir,
        env: {
          ...process.env,
          NODE_ENV: 'production',
          HOST: '127.0.0.1',
          PORT: '0',
          BOT_STORAGE_DIR: vmDataDir,
          CUYARA_ANDROID_LOCAL_RUNTIME: '1',
          CUYARA_ANDROID_AUTOSTART: '1',
          CUYARA_ANDROID_AUTO_RESUME: '0',
          CUYARA_REQUIRE_AUTH: 'false',
          CUYARA_LOCAL_RPC_TOKEN: localToken,
          CUYARA_STATIC_DIST_DIR: isolatedWebDir,
        },
        stdio: ['ignore', 'pipe', 'pipe'],
      }
    );

    const vmListeningPort = await new Promise<number>((resolve, reject) => {
      let stdout = '';
      let stderr = '';
      let settled = false;
      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          reject(new Error(`Timeout vm.runInThisContext bundle startup. stdout=${stdout} stderr=${stderr}`));
        }
      }, 15_000);

      vmChild?.stdout?.on('data', (chunk: Buffer) => {
        stdout += chunk.toString('utf8');
        const m = stdout.match(/HOST_LISTENING:(\d+)/);
        if (m && !settled) {
          settled = true;
          clearTimeout(timer);
          resolve(Number(m[1]));
        }
      });
      vmChild?.stderr?.on('data', (chunk: Buffer) => {
        stderr += chunk.toString('utf8');
      });
      vmChild?.on('exit', (code) => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          reject(new Error(`vm.runInThisContext exit early code=${code}. stdout=${stdout} stderr=${stderr}`));
        }
      });
    });
    assert.ok(vmListeningPort > 0);
    await stopChild(vmChild);
    vmChild = null;

    // 2. Uji mode CommonJS require() seperti LocalNodeRuntimeEngine.kt terbaru
    const cjsScript = `
      const path = require('node:path');
      const bundlePath = process.argv[1];
      globalThis.__cuyaraAndroidHost = {
        notifyServerListening(port) {
          process.stdout.write('CJS_HOST_LISTENING:' + port + '\\n');
        },
        notifyServerError(msg) {
          process.stderr.write('CJS_HOST_ERROR:' + msg + '\\n');
        },
      };
      require(path.resolve(bundlePath));
    `;

    cjsChild = spawn(
      process.execPath,
      ['-e', cjsScript, path.join(isolatedRuntimeDir, 'server-bundle.cjs')],
      {
        cwd: isolatedRuntimeDir,
        env: {
          ...process.env,
          NODE_ENV: 'production',
          HOST: '127.0.0.1',
          PORT: '0',
          BOT_STORAGE_DIR: isolatedDataDir,
          CUYARA_ANDROID_LOCAL_RUNTIME: '1',
          CUYARA_ANDROID_AUTOSTART: '1',
          CUYARA_ANDROID_AUTO_RESUME: '0',
          CUYARA_REQUIRE_AUTH: 'false',
          CUYARA_LOCAL_RPC_TOKEN: localToken,
          CUYARA_STATIC_DIST_DIR: isolatedWebDir,
        },
        stdio: ['ignore', 'pipe', 'pipe'],
      }
    );

    const cjsPort = await new Promise<number>((resolve, reject) => {
      let stdout = '';
      let stderr = '';
      let settled = false;
      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          reject(new Error(`Timeout CJS require bundle startup. stdout=${stdout} stderr=${stderr}`));
        }
      }, 15_000);

      cjsChild?.stdout?.on('data', (chunk: Buffer) => {
        stdout += chunk.toString('utf8');
        const m = stdout.match(/CJS_HOST_LISTENING:(\d+)/);
        if (m && !settled) {
          settled = true;
          clearTimeout(timer);
          resolve(Number(m[1]));
        }
      });
      cjsChild?.stderr?.on('data', (chunk: Buffer) => {
        stderr += chunk.toString('utf8');
      });
      cjsChild?.on('exit', (code) => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          reject(new Error(`CJS require exit early code=${code}. stdout=${stdout} stderr=${stderr}`));
        }
      });
    });

    assert.ok(cjsPort > 0);
    const baseUrl = `http://127.0.0.1:${cjsPort}`;

    // Verifikasi /api/auth/status tanpa login VPS di mode lokal Android
    const authRes = await fetch(`${baseUrl}/api/auth/status`, {
      headers: { 'x-cuyara-local-token': localToken },
    });
    assert.equal(authRes.status, 200);
    const authJson = (await authRes.json()) as { authEnforced: boolean };
    assert.equal(authJson.authEnforced, false);

    // Verifikasi /ws/bot?lt=<token> menerima snapshot (termasuk qrData / info)
    const wsSnapshot = await new Promise<{ type: string; botId?: string; qrData?: string | null }>((resolve, reject) => {
      const ws = new WebSocket(
        `ws://127.0.0.1:${cjsPort}/ws/bot?lt=${encodeURIComponent(localToken)}`
      );
      const timer = setTimeout(() => {
        ws.terminate();
        reject(new Error('Timeout menunggu snapshot WebSocket mode CJS'));
      }, 5000);
      ws.on('message', (raw) => {
        clearTimeout(timer);
        const parsed = JSON.parse(raw.toString()) as { type: string; botId?: string; qrData?: string | null };
        ws.close();
        resolve(parsed);
      });
      ws.once('error', (err) => {
        clearTimeout(timer);
        reject(err);
      });
    });
    assert.equal(wsSnapshot.type, 'snapshot');
    assert.equal(wsSnapshot.botId, 'default');

    // Verifikasi endpoint /api/bot/qr/request merespons BotRuntimeInfo JSON valid (tidak failed to fetch)
    const qrRes = await fetch(`${baseUrl}/api/bot/qr/request`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-cuyara-local-token': localToken,
      },
      body: JSON.stringify({}),
    });
    assert.equal(qrRes.status, 200);
    const qrJson = (await qrRes.json()) as {
      botId?: string;
      connectionState?: string;
      qrStatus?: string;
      runtimeEnvironment?: string;
    };
    assert.equal(qrJson.botId, 'default');
    assert.equal(qrJson.runtimeEnvironment, 'NODE_BACKEND');
    assert.ok(typeof qrJson.connectionState === 'string' && qrJson.connectionState.length > 0);
    assert.ok(typeof qrJson.qrStatus === 'string' && qrJson.qrStatus.length > 0);

    // Verifikasi endpoint /api/bot/pairing-code menolak input tidak valid dengan 400 JSON (membuktikan router aktif)
    const badPairingRes = await fetch(`${baseUrl}/api/bot/pairing-code`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-cuyara-local-token': localToken,
      },
      body: JSON.stringify({ phoneNumber: '123' }),
    });
    assert.equal(badPairingRes.status, 400);
    const badPairingJson = (await badPairingRes.json()) as { error?: string };
    assert.match(badPairingJson.error ?? '', /Nomor WhatsApp tidak valid/i);
  } finally {
    await stopChild(vmChild);
    await stopChild(cjsChild);
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});

test('code generation diagnostic verifies eval() and new Function() on host runtime, reproduces line 20 error when disallowed, and blocks plugin eval/Function', async () => {
  const rootDir = process.cwd();
  const bundleFile = path.join(rootDir, 'android', 'app', 'src', 'main', 'assets', 'bot-runtime', 'server-bundle.cjs');
  assert.equal(fs.existsSync(bundleFile), true, 'server-bundle.cjs harus tersedia');

  // 1. Reproduksi kegagalan identik saat code generation dilarang pada context V8 (--disallow-code-generation-from-strings)
  const disallowedOut = await new Promise<{ code: number | null; stderr: string }>((resolve) => {
    const p = spawn(
      process.execPath,
      ['--disallow-code-generation-from-strings', '-e', `require(${JSON.stringify(bundleFile)})`],
      { stdio: ['ignore', 'pipe', 'pipe'] }
    );
    let stderr = '';
    p.stderr?.on('data', (chunk: Buffer) => {
      stderr += chunk.toString('utf8');
    });
    p.on('exit', (code) => resolve({ code, stderr }));
  });
  assert.notEqual(disallowedOut.code, 0);
  assert.match(disallowedOut.stderr, /Code generation from strings disallowed for this context/);
  assert.match(disallowedOut.stderr, /server-bundle\.cjs:20/);

  // 2. Uji diagnostik eval() + new Function() berhasil pada runtime Node yang mengizinkan code generation (setara allowEval(true))
  const allowedDiagOut = await new Promise<{ code: number | null; stdout: string; stderr: string }>((resolve) => {
    const diagScript = `
      if (eval('1 + 1') !== 2) throw new Error('eval check failed');
      const fn = new Function('a', 'b', 'return a + b');
      if (fn(2, 3) !== 5) throw new Error('new Function check failed');
      process.stdout.write('CODEGEN_OK\\n');
    `;
    const p = spawn(process.execPath, ['-e', diagScript], { stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    p.stdout?.on('data', (chunk: Buffer) => {
      stdout += chunk.toString('utf8');
    });
    p.stderr?.on('data', (chunk: Buffer) => {
      stderr += chunk.toString('utf8');
    });
    p.on('exit', (code) => resolve({ code, stdout, stderr }));
  });
  assert.equal(allowedDiagOut.code, 0, allowedDiagOut.stderr);
  assert.match(allowedDiagOut.stdout, /CODEGEN_OK/);

  // 3. Evaluasi keamanan plugin: validator menolak eval() & new Function() pada kode plugin tidak tepercaya
  const badEvalPlugin = await validatePluginSourceCode(
    `export default function initPlugin(api) { return eval('1+1'); }`
  );
  assert.equal(badEvalPlugin.valid, false);
  assert.ok(badEvalPlugin.errors.some((e) => /eval\(\) atau Function\(\)/i.test(e)));

  const badFnPlugin = await validatePluginSourceCode(
    `export default function initPlugin(api) { return new Function('return 42')(); }`
  );
  assert.equal(badFnPlugin.valid, false);
  assert.ok(badFnPlugin.errors.some((e) => /eval\(\) atau Function\(\)/i.test(e)));

  // 4. Sandbox vm.createContext dengan codeGeneration.strings=false memblokir eval/Function di dalam context terisolasi
  const lockedSandbox = vm.createContext({}, { codeGeneration: { strings: false, wasm: false } });
  assert.throws(
    () => new vm.Script(`eval('1+1')`).runInContext(lockedSandbox),
    /Code generation from strings disallowed for this context/
  );
});

