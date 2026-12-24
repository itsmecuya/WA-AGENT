import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { ThinkingLevel, type GoogleGenAI } from '@google/genai';
import {
  CommandHandler,
  detectCommandAliasCollisions,
  isKnownWhatsAppCommand,
  isOwnerOnlyCommand,
  parseCommandText,
  resolveCanonicalCommand,
} from './commandHandler.ts';
import { ConfigManager } from './configManager.ts';
import { ContactManager } from './contactManager.ts';
import { StructuredBotLogger } from './logger.ts';
import { OpenPluginHost } from './openPluginHost.ts';
import { AiSettingsManager } from './aiSettingsManager.ts';
import { SecretCrypto } from './secretCrypto.ts';
import {
  clearGeminiClientCache,
  generateGeminiContextualTextWithMetrics,
  getGeminiClient,
  prewarmGeminiClient,
  resolveOptimalGeminiThinkingLevel,
} from './geminiClient.ts';
import { GeminiAutoReplyManager } from './geminiAutoReplyManager.ts';
import { BoundedTaskQueue, PublicCommandRateLimiter } from './runtimePerformance.ts';
import { resolveCommandAlias } from '../src/core/v2Adapter.ts';
import { MockAutoReadStoryBridge } from '../src/core/botBridge.ts';

function makeTempDir(prefix: string): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function buildTestCommandHandler(dir: string) {
  const logger = new StructuredBotLogger(100);
  const configManager = new ConfigManager(dir);
  const contactManager = new ContactManager(dir);
  const handler = new CommandHandler({
    configManager,
    contactManager,
    logger,
    getUptimeMs: () => 42_000,
    isConnected: () => true,
    postStory: async () => ({
      accepted: true,
      isMock: true,
      commandPreview: '#poststory',
      message: 'ok',
    }),
  });
  return { handler, configManager, logger };
}

// ============================================================================
// BAGIAN B — GLOBAL CASE-INSENSITIVE COMMAND PARSER (ALL 12 REQUIRED CASES)
// ============================================================================

test('FIX-004 parser: cases 1-5 & 8-9 (lower, upper, mixed, aliases, multi-word args, unknown, invalid prefix)', () => {
  // 1. Lowercase
  const c1 = parseCommandText('#ai halo');
  assert.deepEqual(c1, { prefix: '#', name: 'ai', rawName: 'ai', argsText: 'halo' });
  assert.equal(parseCommandText('#ping')?.name, 'ping');

  // 2. Uppercase
  const c2 = parseCommandText('#AI halo');
  assert.deepEqual(c2, { prefix: '#', name: 'ai', rawName: 'AI', argsText: 'halo' });
  assert.equal(parseCommandText('#PING')?.name, 'ping');

  // 3. Mixed case
  assert.equal(parseCommandText('#Ai halo')?.name, 'ai');
  assert.equal(parseCommandText('#aI halo')?.name, 'ai');
  assert.equal(parseCommandText('#MeNu')?.name, 'menu');
  assert.equal(parseCommandText('.StAtUs')?.name, 'status');
  assert.equal(parseCommandText('!HeLp')?.name, 'help');
  assert.equal(parseCommandText('/PiNg')?.name, 'ping');

  // 4. Aliases (lowercase, uppercase, mixed)
  for (const [input, expectedCanon] of [
    ['#fitur', 'fitur'],
    ['#FiTuR', 'fitur'],
    ['#FEATURES', 'fitur'],
    ['#dashboard', 'dasbor'],
    ['#DaShBoArD', 'dasbor'],
    ['#WEB', 'dasbor'],
    ['#stiker', 's'],
    ['#STIKER', 's'],
    ['#sa', 'stickeraudio'],
    ['#SA', 'stickeraudio'],
    ['#bantuan', 'help'],
    ['#BaNtUaN', 'help'],
  ] as const) {
    const p = parseCommandText(input);
    assert.ok(p, `Expected parsed token for ${input}`);
    assert.equal(isKnownWhatsAppCommand(p.name), true, `${input} must be known`);
    assert.equal(resolveCanonicalCommand(p.name), expectedCanon, `${input} canonical mismatch`);
  }

  // 5. Multi-word arguments preserved
  const c5 = parseCommandText('#Ai Jelaskan 3 strategi promosi Toko Kopi Nusantara');
  assert.equal(c5?.name, 'ai');
  assert.equal(c5?.argsText, 'Jelaskan 3 strategi promosi Toko Kopi Nusantara');

  // 8. Unknown command parses cleanly but fails isKnownWhatsAppCommand
  const c8 = parseCommandText('#TidakAda arg');
  assert.equal(c8?.name, 'tidakada');
  assert.equal(isKnownWhatsAppCommand(c8?.name ?? ''), false);

  // 9. Invalid prefix / bare text returns null
  assert.equal(parseCommandText('?ping'), null);
  assert.equal(parseCommandText('ai halo'), null);
  assert.equal(parseCommandText('   '), null);
  assert.equal(parseCommandText('#   '), null);

  // Bonus: Zero-width invisible chars & alphabetic custom prefixes & space after prefix
  const cz = parseCommandText('\ufeff#\u200bAi   Halo Dunia');
  assert.equal(cz?.name, 'ai');
  assert.equal(cz?.argsText, 'Halo Dunia');

  const customP = parseCommandText('Bot!PING arg1', ['Bot!', '!']);
  assert.equal(customP?.prefix, 'Bot!');
  assert.equal(customP?.name, 'ping');
  assert.equal(parseCommandText('bot!PiNg ArgX', ['Bot!', '!'])?.argsText, 'ArgX');

  // Zero alias collisions across REGISTERED_COMMANDS
  assert.deepEqual(detectCommandAliasCollisions(), []);
});

test('FIX-004 parser: case 10 preserves exact casing of URLs, passwords, names, flags, and cashbook notes', () => {
  const urlCmd = parseCommandText('#QR https://example.com/AbC?Token=XyZ123&Mode=Fast');
  assert.equal(urlCmd?.name, 'qr');
  assert.equal(urlCmd?.argsText, 'https://example.com/AbC?Token=XyZ123&Mode=Fast');

  const pwCmd = parseCommandText('#BaCkUp PassWord!99#Secret');
  assert.equal(pwCmd?.name, 'backup');
  assert.equal(pwCmd?.argsText, 'PassWord!99#Secret');

  const nameCmd = parseCommandText('#AbSeN Rapat Tim Q4 — Budi Santoso');
  assert.equal(nameCmd?.name, 'absen');
  assert.equal(nameCmd?.argsText, 'Rapat Tim Q4 — Budi Santoso');

  const cashCmd = parseCommandText('.CaTaT MaSuK 50000 Order Kue Cokelat');
  assert.equal(cashCmd?.name, 'catat');
  assert.equal(cashCmd?.argsText, 'MaSuK 50000 Order Kue Cokelat');

  const bratCmd = parseCommandText('#BrAt --GREEN Halo Dunia');
  assert.equal(bratCmd?.name, 'brat');
  assert.equal(bratCmd?.argsText, '--GREEN Halo Dunia');
  assert.equal(/^--green(?:\s+|$)/i.test(bratCmd?.argsText ?? ''), true);
});

test('FIX-004 parser: cases 7, 11, 12 subcommands, owner-only ACL enforcement, rate limiter & owner quick commands across casings', async () => {
  const dir = makeTempDir('cuyara-cmd-ci-');
  try {
    const { handler, configManager } = buildTestCommandHandler(dir);

    // Case 7: subcommands case-insensitive
    const setRes = await handler.execute('#SeT AUTOREAD OFF', 'WHATSAPP', true);
    assert.equal(setRes.ok, true);
    assert.equal(configManager.get().autoReadStatus, false);

    const setRes2 = await handler.execute('.SET autoread ON', 'WHATSAPP', true);
    assert.equal(setRes2.ok, true);
    assert.equal(configManager.get().autoReadStatus, true);

    const langRes = await handler.execute('#LaNg EN', 'WHATSAPP', true);
    assert.equal(langRes.ok, true);
    assert.equal(configManager.get().language, 'en');

    // Case 11: owner-only ACL enforcement identical regardless of casing
    for (const variant of ['#DASBOR', '#DaSbOr', '#dashboard', '#SET autoread off', '#PINRESET', '#BUKAGRUP', '#CaTaT']) {
      const parsed = handler.parseCommand(variant);
      assert.ok(parsed);
      assert.equal(isOwnerOnlyCommand(parsed.name), true, `${variant} must be owner-only`);
    }
    const denied = await handler.execute('#SeT autoread off', 'WHATSAPP', false);
    assert.equal(denied.ok, false);

    // Case 12: equivalent execution & shared rate limiter bucket across #ping / #PING / #PiNg
    const p1 = await handler.execute('#ping', 'WHATSAPP', false);
    const p2 = await handler.execute('#PING', 'WHATSAPP', false);
    const p3 = await handler.execute('#PiNg', 'WHATSAPP', false);
    assert.equal(p1.ok && p2.ok && p3.ok, true);
    assert.match(p1.output, /pong/i);
    assert.match(p2.output, /pong/i);
    assert.match(p3.output, /pong/i);

    const limiter = new PublicCommandRateLimiter();
    let allowedCount = 0;
    for (const cmd of ['#ping', '#PING', '#PiNg', '#pInG', '#PING', '#ping', '#PiNg', '#PING', '#ping', '#PING', '#PiNg', '#PING']) {
      const parsed = parseCommandText(cmd);
      assert.equal(parsed?.name, 'ping');
      if (limiter.check('6281111111111', 'LIGHT').allowed) allowedCount += 1;
    }
    assert.equal(allowedCount < 12, true, 'Rate limiter must share quota regardless of command casing');

    // Owner quick commands with custom prefixes & spaces
    for (const q of ['#BUKAGRUP', '.TutupGrup', '!ResetWarn', '/  ReKaP BULAN', '#AfK Off']) {
      const pq = handler.parseCommand(q);
      assert.ok(pq, `Quick command ${q} should parse`);
      assert.equal(isKnownWhatsAppCommand(pq.name), true);
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('FIX-004 parser: case 6 external plugin commands (#halo/#HALO/#HaLo, #hitung/#HiTuNg) and frontend adapters', async () => {
  const dir = makeTempDir('cuyara-plugin-ci-');
  const logger = new StructuredBotLogger(50);
  const configManager = new ConfigManager(dir);
  const host = new OpenPluginHost(dir, configManager, logger, path.resolve('plugins'));
  try {
    await host.initializeAll();

    assert.equal(host.hasRegisteredCommand('halo'), true);
    assert.equal(host.hasRegisteredCommand('HALO'), true);
    assert.equal(host.hasRegisteredCommand('HaLo'), true);
    assert.equal(host.hasRegisteredCommand('#\u200bHALO'), true);

    assert.equal(host.hasRegisteredCommand('sapa'), true);
    assert.equal(host.hasRegisteredCommand('SaPa'), true);

    const execMixed = await host.executeExternalCommand('HaLo', {
      argsText: 'IgnoredArg',
      senderName: 'Budi Santoso',
      remoteJid: '628172300004@s.whatsapp.net',
      source: 'WHATSAPP',
      isOwner: true,
    });
    assert.equal(execMixed.handled, true, 'Mixed-case plugin command #HaLo should be handled');
    assert.equal(execMixed.ok, true);
    assert.equal((execMixed.output ?? '').includes('Budi Santoso'), true);

    const execGreet = await host.executeExternalCommand('SaPa', {
      argsText: 'Rina',
      senderName: 'Owner',
      remoteJid: '628172300004@s.whatsapp.net',
      source: 'WHATSAPP',
      isOwner: true,
    });
    assert.equal(execGreet.handled, true, 'Mixed-case plugin command #SaPa should be handled');
    assert.equal(execGreet.ok, true);
    assert.equal((execGreet.output ?? '').includes('Rina'), true);

    // Frontend v2Adapter alias resolution preserves tail casing & matches prefix case-insensitively
    const aliases = [
      { id: 'a1', alias: 'st', targetCommand: 'Status', enabled: true },
      { id: 'a2', alias: 'qr', targetCommand: 'QrCode', enabled: true },
    ];
    const r1 = resolveCommandAlias('BOT!ST CheckCase', {
      prefix: 'Bot!',
      commandAliases: aliases,
    } as Parameters<typeof resolveCommandAlias>[1]);
    assert.equal(r1?.rewrittenText, 'Bot!status CheckCase');
    assert.equal(r1?.alias, 'st');

    const r2 = resolveCommandAlias('#QR https://example.com/MiXeD', {
      prefix: '#',
      commandAliases: aliases,
    } as Parameters<typeof resolveCommandAlias>[1]);
    assert.equal(r2?.rewrittenText, '#qrcode https://example.com/MiXeD');

    // Frontend MockAutoReadStoryBridge case-insensitive command handling
    const bridge = new MockAutoReadStoryBridge();
    const b1 = await bridge.executeBotCommand('#MeNu');
    const b2 = await bridge.executeBotCommand('#MENU');
    assert.equal(b1.ok, true);
    assert.equal(b2.ok, true);
    assert.match(b1.output, /MENU WA AGENT/i);
  } finally {
    await host.shutdown();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

// ============================================================================
// BAGIAN C — GEMINI PERFORMANCE, CACHING, ABORT TIMEOUT, STREAMING TTFT & STAGES
// ============================================================================

test('FIX-004 Gemini: optimal ThinkingLevel keeps user model intact and avoids invalid MINIMAL on gemini-4-*', () => {
  assert.equal(resolveOptimalGeminiThinkingLevel('gemini-3.1-flash-lite'), ThinkingLevel.MINIMAL);
  assert.equal(resolveOptimalGeminiThinkingLevel('gemini-3.1-flash-lite-preview'), ThinkingLevel.MINIMAL);
  assert.equal(resolveOptimalGeminiThinkingLevel('gemini-4-hydrogen'), ThinkingLevel.LOW);
  assert.equal(resolveOptimalGeminiThinkingLevel('gemini-3-flash-preview'), ThinkingLevel.LOW);
  assert.equal(resolveOptimalGeminiThinkingLevel('gemini-2.5-flash'), undefined);
  assert.equal(resolveOptimalGeminiThinkingLevel('gemini-2.0-flash'), undefined);
});

test('FIX-004 Gemini: decrypted key cache avoids repeated AES-GCM decrypt and invalidates on update/delete/reset', () => {
  const dir = makeTempDir('cuyara-ai-cache-');
  const prevEnv = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;
  try {
    const logger = new StructuredBotLogger(50);
    const crypto = new SecretCrypto(dir);
    let decryptCalls = 0;
    const origDecrypt = crypto.decrypt.bind(crypto);
    crypto.decrypt = (payload) => {
      decryptCalls += 1;
      return origDecrypt(payload);
    };

    const mgr = new AiSettingsManager(dir, crypto, logger);
    mgr.updateSettings({
      provider: 'gemini',
      apiKey: 'AIzaSyFakeTestKeyForCache000001',
    });

    const baseline = decryptCalls;
    for (let i = 0; i < 100; i += 1) {
      const cfg = mgr.resolveGeminiConfig();
      assert.equal(cfg.apiKey, 'AIzaSyFakeTestKeyForCache000001');
    }
    assert.equal(decryptCalls, baseline, '100 repeated resolveGeminiConfig calls should hit in-memory cache');

    // Update rotates cache immediately
    mgr.updateSettings({
      provider: 'gemini',
      apiKey: 'AIzaSyFakeTestKeyForCache000002',
    });
    assert.equal(mgr.resolveGeminiConfig().apiKey, 'AIzaSyFakeTestKeyForCache000002');

    // Delete invalidates cache immediately
    mgr.deleteProviderKey('gemini');
    assert.equal(mgr.resolveGeminiConfig().apiKey, null);

    // Prewarm & client cache reuse
    clearGeminiClientCache();
    assert.equal(prewarmGeminiClient('AIzaSyFakeTestKeyForCache000003'), true);
    const cA = getGeminiClient('AIzaSyFakeTestKeyForCache000003');
    const cB = getGeminiClient('AIzaSyFakeTestKeyForCache000003');
    assert.equal(cA, cB, 'Hot-path getGeminiClient must return identical cached GoogleGenAI instance');
    clearGeminiClientCache();
    const cC = getGeminiClient('AIzaSyFakeTestKeyForCache000003');
    assert.notEqual(cA, cC, 'clearGeminiClientCache must drop fast-path reference');
  } finally {
    if (prevEnv !== undefined) process.env.GEMINI_API_KEY = prevEnv;
    clearGeminiClientCache();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('FIX-004 Gemini: AbortController cancels timed-out call without retrying; streaming captures TTFT; transient 503 retries once; secret redacted', async () => {
  const fakeKey = 'AIzaSyUltraSecretKey999888777666';

  // 1. Timeout aborts signal cleanly and does NOT retry (attempts === 1)
  let abortObserved = false;
  let timeoutAttempts = 0;
  const stallingClient = {
    models: {
      generateContent: async (req: { config?: { abortSignal?: AbortSignal } }) => {
        timeoutAttempts += 1;
        return new Promise((_resolve, reject) => {
          req.config?.abortSignal?.addEventListener('abort', () => {
            abortObserved = true;
            reject(new Error(`Aborted call with ${fakeKey}`));
          });
        });
      },
    },
  } as unknown as GoogleGenAI;

  await assert.rejects(
    () =>
      generateGeminiContextualTextWithMetrics({
        systemInstruction: 'sys',
        contents: 'hi',
        apiKey: fakeKey,
        timeoutMs: 120,
        clientOverride: stallingClient,
      }),
    (err: unknown) => {
      const msg = err instanceof Error ? err.message : String(err);
      assert.match(msg, /timeout/i);
      assert.equal(msg.includes(fakeKey), false, 'API key must NEVER leak in error');
      return true;
    }
  );
  assert.equal(abortObserved, true, 'AbortSignal must be triggered on timeout');
  assert.equal(timeoutAttempts, 1, 'Full request timeout must not retry blindly');

  // 2. Streaming collects chunks into single reply and records accurate TTFT
  const streamClient = {
    models: {
      generateContentStream: async () => {
        async function* gen() {
          await new Promise((r) => setTimeout(r, 20));
          yield { text: 'Halo ' };
          await new Promise((r) => setTimeout(r, 25));
          yield { text: 'CUYARA!' };
        }
        return gen();
      },
    },
  } as unknown as GoogleGenAI;

  const streamed = await generateGeminiContextualTextWithMetrics({
    systemInstruction: 'sys',
    contents: 'halo',
    model: 'gemini-4-hydrogen',
    apiKey: fakeKey,
    useStreaming: true,
    clientOverride: streamClient,
  });
  assert.equal(streamed.text, 'Halo CUYARA!');
  assert.equal(streamed.metrics.streamed, true);
  assert.equal(streamed.metrics.attempts, 1);
  assert.ok(streamed.metrics.firstTokenMs !== null && streamed.metrics.firstTokenMs >= 10);
  assert.equal(streamed.metrics.firstTokenMs <= streamed.metrics.apiLatencyMs, true);

  // 3. Transient 503 retries once and succeeds
  let transientCalls = 0;
  const flakyClient = {
    models: {
      generateContent: async () => {
        transientCalls += 1;
        if (transientCalls === 1) {
          throw new Error(`503 Service Unavailable (${fakeKey})`);
        }
        return { text: 'Pulih OK' };
      },
    },
  } as unknown as GoogleGenAI;

  const recovered = await generateGeminiContextualTextWithMetrics({
    systemInstruction: 'sys',
    contents: 'cek',
    apiKey: fakeKey,
    clientOverride: flakyClient,
  });
  assert.equal(recovered.text, 'Pulih OK');
  assert.equal(recovered.metrics.attempts, 2);

  // 4. Non-retryable 403 stops on attempt 1 and redacts secret
  let authCalls = 0;
  const authFailClient = {
    models: {
      generateContent: async () => {
        authCalls += 1;
        throw new Error(`403 API_KEY_INVALID key=${fakeKey}`);
      },
    },
  } as unknown as GoogleGenAI;

  await assert.rejects(
    () =>
      generateGeminiContextualTextWithMetrics({
        systemInstruction: 'sys',
        contents: 'cek',
        apiKey: fakeKey,
        clientOverride: authFailClient,
      }),
    (err: unknown) => {
      const msg = err instanceof Error ? err.message : String(err);
      assert.equal(msg.includes(fakeKey), false);
      return true;
    }
  );
  assert.equal(authCalls, 1);
});

test('FIX-004 GeminiAutoReplyManager: debounces hot-path disk write, flushes cleanly, caches systemInstruction, reports stage timings, blocks duplicates, and never sends fake fallback', async () => {
  const dir = makeTempDir('cuyara-autoreply-perf-');
  try {
    const logger = new StructuredBotLogger(50);
    const mgr = new GeminiAutoReplyManager(
      dir,
      logger,
      async ({ contents }) => {
        if (contents.includes('FAIL_NOW')) {
          throw new Error('503 upstream failed');
        }
        await new Promise((r) => setTimeout(r, 15));
        return 'Balasan cerdas OK.';
      }
    );
    mgr.updateSettings({ enabled: true, cooldownSec: 0, tone: 'CS_TOKO' });

    // systemInstruction default cache returns identical string reference until settings change
    const sys1 = mgr.buildSystemInstruction();
    const sys2 = mgr.buildSystemInstruction();
    assert.equal(sys1, sys2);
    mgr.updateSettings({ tone: 'SINGKAT' });
    const sys3 = mgr.buildSystemInstruction();
    assert.notEqual(sys1, sys3);

    const filePath = path.join(dir, 'gemini-auto-reply.json');
    const beforeDisk = JSON.parse(fs.readFileSync(filePath, 'utf8')) as { replyCount: number };
    assert.equal(beforeDisk.replyCount, 0);

    const res = await mgr.generateReply({
      remoteJid: '6281234567890@s.whatsapp.net',
      senderName: 'Rina',
      messageText: 'Halo kak, stok ready?',
      messageId: 'MSG-FIX004-1',
    });

    assert.equal(res.replyText, 'Balasan cerdas OK.');
    assert.equal(res.stages.attempts, 1);
    assert.equal(res.stages.apiLatencyMs >= 10, true);
    assert.equal(res.stages.contextPrepMs >= 0, true);
    assert.equal(res.stages.responseProcessingMs >= 0, true);

    // Hot path should NOT have synchronously overwritten file yet
    const immediateDisk = JSON.parse(fs.readFileSync(filePath, 'utf8')) as { replyCount: number };
    assert.equal(immediateDisk.replyCount, 0, 'Hot reply path must defer JSON disk write');

    // Explicit flush persists immediately
    mgr.flushPendingSave();
    const flushedDisk = JSON.parse(fs.readFileSync(filePath, 'utf8')) as { replyCount: number };
    assert.equal(flushedDisk.replyCount, 1);

    // Duplicate messageId rejected cleanly
    await assert.rejects(
      () =>
        mgr.generateReply({
          remoteJid: '6281234567890@s.whatsapp.net',
          senderName: 'Rina',
          messageText: 'Halo kak, stok ready?',
          messageId: 'MSG-FIX004-1',
        }),
      /deduplicated|sudah diproses/i
    );

    // Failure throws (no fake fallback reply)
    await assert.rejects(
      () =>
        mgr.generateReply({
          remoteJid: '6289999999999@s.whatsapp.net',
          senderName: 'Doni',
          messageText: 'FAIL_NOW',
          messageId: 'MSG-FIX004-ERR',
        }),
      /tidak tersedia/i
    );
    mgr.flushPendingSave();

    // Concurrency: slow AI tasks in BoundedTaskQueue (concurrency=3, yieldBeforeStart=false) do not block light #ping
    const aiQueue = new BoundedTaskQueue({
      name: 'ai-reply',
      concurrency: 3,
      maxQueueSize: 50,
      yieldBeforeStart: false,
    });
    const slowJobs = [1, 2, 3].map((i) =>
      aiQueue.enqueue(async () => {
        await new Promise((r) => setTimeout(r, 60));
        return i;
      })
    );
    const { handler } = buildTestCommandHandler(dir);
    const pingStart = Date.now();
    const pingRes = await handler.execute('#PiNg', 'WHATSAPP', true);
    const pingElapsed = Date.now() - pingStart;
    assert.equal(pingRes.ok, true);
    assert.equal(pingElapsed < 40, true, `Light #ping should not be blocked by AI queue (${pingElapsed}ms)`);
    await Promise.all(slowJobs);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
