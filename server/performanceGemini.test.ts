import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import type { WAMessage, WASocket } from '@whiskeysockets/baileys';
import { ContactManager } from './contactManager.ts';
import {
  DEFAULT_GEMINI_TEXT_MODEL,
  supportsGeminiThinkingLevel,
  validateGeminiApiKeyFormat,
} from './geminiClient.ts';
import { GeminiAutoReplyManager } from './geminiAutoReplyManager.ts';
import { sanitizeLogText, StructuredBotLogger } from './logger.ts';
import { resolveKeyIdentity } from './messageMonitor.ts';
import { MultiBotManager } from './multiBotManager.ts';
import {
  BoundedTaskQueue,
  PublicCommandRateLimiter,
  RuntimeLatencyTracker,
} from './runtimePerformance.ts';
import { WhatsAppBotRuntime } from './whatsappRuntime.ts';
import { startCuyaraServer } from '../server.ts';

function makeTempDir(prefix: string): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

async function withEnv(
  patch: Record<string, string | undefined>,
  fn: () => Promise<void> | void
): Promise<void> {
  const prev: Record<string, string | undefined> = {};
  for (const key of Object.keys(patch)) {
    prev[key] = process.env[key];
    if (patch[key] === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = patch[key];
    }
  }
  try {
    await fn();
  } finally {
    for (const key of Object.keys(patch)) {
      if (prev[key] === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = prev[key];
      }
    }
  }
}

function makeFakeGeminiKey(tag = 'TESTKEY001'): string {
  // Synthetic test token matching standard format for redaction/encryption tests only (never a real credential).
  return `AIzaSyTestFakeKey_${tag}_1234567890abcd`;
}

test('BoundedTaskQueue enforces concurrency, priority ordering, and bounded drop without hanging promises', async () => {
  const q = new BoundedTaskQueue({
    name: 'unit-test',
    concurrency: 2,
    maxQueueSize: 4,
    yieldBeforeStart: false,
  });

  let active = 0;
  let peakActive = 0;
  const order: string[] = [];

  const mkTask = (label: string, ms: number) => async () => {
    active += 1;
    peakActive = Math.max(peakActive, active);
    order.push(`start:${label}`);
    await new Promise((r) => setTimeout(r, ms));
    active -= 1;
    order.push(`end:${label}`);
    return label;
  };

  // Fill 2 active slots + 4 pending normal items + 1 priority (evicts oldest normal) + 1 normal (dropped)
  const p1 = q.enqueue(mkTask('a1', 45));
  const p2 = q.enqueue(mkTask('a2', 45));
  const p3 = q.enqueue(mkTask('n1', 10));
  const p4 = q.enqueue(mkTask('n2', 10));
  const p5 = q.enqueue(mkTask('n3', 10));
  const p6 = q.enqueue(mkTask('n4', 10));
  const pPrio = q.enqueue(mkTask('prio', 10), { priority: true });
  const pDrop = q.enqueue(mkTask('drop', 10), { dropWhenFull: true });

  const results = await Promise.all([p1, p2, p3, p4, p5, p6, pPrio, pDrop]);
  assert.equal(peakActive, 2);
  assert.equal(results[2], null, 'evicted normal task should resolve null');
  assert.equal(results[7], null, 'dropped overflow task should resolve null');
  assert.equal(results[6], 'prio');
  const prioIdx = order.indexOf('start:prio');
  const n2Idx = order.indexOf('start:n2');
  assert.ok(prioIdx !== -1 && n2Idx !== -1 && prioIdx < n2Idx, 'priority task must start before queued normal tasks');

  const stats = q.getStats();
  assert.equal(stats.completed, 6);
  assert.equal(stats.dropped, 2);
  assert.equal(stats.active, 0);
  assert.equal(stats.pending, 0);
});

test('RuntimeLatencyTracker computes avg, p95, max, and last samples per category', () => {
  const tracker = new RuntimeLatencyTracker(20);
  const samples = [10, 20, 30, 40, 50, 100];
  for (const ms of samples) {
    tracker.record('COMMAND_LIGHT', { totalMs: ms, queueDelayMs: 2, execMs: ms - 2 });
  }
  const st = tracker.getCategoryStats('COMMAND_LIGHT');
  assert.equal(st.count, 6);
  assert.equal(st.maxMs, 100);
  assert.equal(st.lastMs, 100);
  assert.equal(st.lastQueueDelayMs, 2);
  assert.equal(st.lastExecMs, 98);
  assert.equal(st.avgMs, 41.7);
  assert.ok(st.p95Ms >= 50);
});

test('PublicCommandRateLimiter enforces sliding window for LIGHT/MEDIA/AI', () => {
  const limiter = new PublicCommandRateLimiter();
  const base = 1_700_000_000_000;
  for (let i = 0; i < 3; i += 1) {
    assert.equal(limiter.check('628111111111', 'MEDIA', base + i * 100).allowed, true);
  }
  const blocked = limiter.check('628111111111', 'MEDIA', base + 500);
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfterSec >= 1);
  assert.equal(limiter.getBlockedCount(), 1);

  // Separate sender is unaffected
  assert.equal(limiter.check('628222222222', 'MEDIA', base + 500).allowed, true);
  // After window expires, allowed again
  assert.equal(limiter.check('628111111111', 'MEDIA', base + 21_000).allowed, true);
});

test('resolveKeyIdentity caches LID lookups and deduplicates in-flight calls', async () => {
  let lidCalls = 0;
  const mockSock = {
    signalRepository: {
      lidMapping: {
        getPNForLID: async (lid: string) => {
          lidCalls += 1;
          await new Promise((r) => setTimeout(r, 20));
          return lid.startsWith('99887766') ? '6281234567890@s.whatsapp.net' : null;
        },
      },
    },
  } as unknown as WASocket;

  const key = { remoteJid: '99887766@lid', id: 'm1', fromMe: false };
  const [a, b, c] = await Promise.all([
    resolveKeyIdentity(mockSock, key),
    resolveKeyIdentity(mockSock, key),
    resolveKeyIdentity(mockSock, key),
  ]);
  assert.equal(lidCalls, 1, 'concurrent calls for same LID must share 1 DB lookup');
  assert.ok(a.digits.includes('6281234567890'));
  assert.ok(b.digits.includes('6281234567890'));
  assert.ok(c.digits.includes('6281234567890'));

  // Subsequent call hits TTL cache
  const d = await resolveKeyIdentity(mockSock, key);
  assert.equal(lidCalls, 1, 'cached LID must not query DB again within TTL');
  assert.ok(d.digits.includes('6281234567890'));
});

test('ContactManager skips unchanged writes and flushes cleanly to disk', () => {
  const dir = makeTempDir('cuyara-contact-perf-');
  try {
    const cm = new ContactManager(dir);
    cm.upsertFromBaileys([{ id: '628123450000@s.whatsapp.net', name: 'Alya' }]);
    cm.flushToDisk();
    const contactsPath = path.join(dir, 'contacts.json');
    assert.equal(fs.existsSync(contactsPath), true);
    const firstStat = fs.statSync(contactsPath);

    // Repeating identical contact should not rewrite immediately or alter data
    for (let i = 0; i < 20; i += 1) {
      cm.upsertFromBaileys([{ id: '628123450000@s.whatsapp.net', name: 'Alya' }]);
    }
    cm.flushToDisk();
    const secondStat = fs.statSync(contactsPath);
    assert.equal(secondStat.mtimeMs, firstStat.mtimeMs);
    assert.equal(cm.getAll().length, 1);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('MessageMonitor debounces cacheMessage disk writes and persists across restart on flush', async () => {
  const dir = makeTempDir('cuyara-msgcache-perf-');
  const rt1 = new WhatsAppBotRuntime(dir);
  try {
    const mon1 = (rt1 as unknown as {
      messageMonitor: {
        cacheMessage: (m: WAMessage) => void;
        flushPersistedCache: () => void;
      };
    }).messageMonitor;
    for (let i = 0; i < 40; i += 1) {
      mon1.cacheMessage({
        key: { remoteJid: '6281234567890@s.whatsapp.net', id: `cmsg-${i}`, fromMe: false },
        message: { conversation: `pesan uji ${i}` },
      });
    }
    rt1.flushPendingPersistence();
    const cacheFile = path.join(dir, 'message_audit_cache.json');
    assert.equal(fs.existsSync(cacheFile), true);
    const parsed = JSON.parse(fs.readFileSync(cacheFile, 'utf8')) as unknown[];
    assert.ok(Array.isArray(parsed) && parsed.length === 40);
  } finally {
    await rt1.shutdown();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('supportsGeminiThinkingLevel enables thinkingConfig only on Gemini 3/4 series', () => {
  assert.equal(DEFAULT_GEMINI_TEXT_MODEL, 'gemini-4-hydrogen');
  assert.equal(supportsGeminiThinkingLevel('gemini-4-hydrogen'), true);
  assert.equal(supportsGeminiThinkingLevel('gemini-3.1-flash-lite-preview'), true);
  assert.equal(supportsGeminiThinkingLevel('gemini-3-flash-preview'), true);
  assert.equal(supportsGeminiThinkingLevel('gemini-2.5-flash'), false);
  assert.equal(supportsGeminiThinkingLevel('gemini-2.0-flash'), false);
});

test('sanitizeLogText redacts Gemini/OpenAI keys, headers, and query params while keeping key=[REDACTED]', () => {
  const fakeGem = makeFakeGeminiKey('REDACT');
  const fakeSk = 'sk-proj-TestFakeOpenAiSecret1234567890';
  const raw = `error token=abc123456 x-goog-api-key=${fakeGem} url=https://generativelanguage.googleapis.com/v1?key=${fakeGem}&foo=1 bearer ${fakeSk}`;
  const clean = sanitizeLogText(raw);
  assert.equal(clean.includes(fakeGem), false);
  assert.equal(clean.includes(fakeSk), false);
  assert.ok(clean.includes('token=[REDACTED]'));
  assert.ok(clean.includes('?key=[REDACTED]'));
});

test('Global Gemini API Key encrypts with AES-256-GCM, survives restart across all AI features, validates format, and clears on delete', async () => {
  const dir = makeTempDir('cuyara-gem-global-');
  const fakeMasterKey = crypto.randomBytes(32).toString('base64');
  const fakeApiKey = makeFakeGeminiKey('GLOBALPERSIST');

  await withEnv(
    {
      GEMINI_API_KEY: undefined,
      CUYARA_KEYSTORE_MASTER_KEY: fakeMasterKey,
    },
    async () => {
      let mb1: MultiBotManager | null = null;
      let mb2: MultiBotManager | null = null;
      try {
        // Validation rejects empty/short/whitespace keys
        assert.equal(validateGeminiApiKeyFormat('short').ok, false);
        assert.equal(validateGeminiApiKeyFormat('AIza with spaces 1234567890').ok, false);
        assert.equal(validateGeminiApiKeyFormat(fakeApiKey).ok, true);

        // First boot: save Gemini key ONCE through shared AiSettingsManager
        mb1 = new MultiBotManager(dir);
        const rt1 = mb1.getDefaultRuntime();
        assert.equal(rt1.getGeminiAutoReplySnapshot().apiConfigured, false);
        assert.equal(rt1.getGeminiAutoReplySnapshot().apiStatus, 'missing_key');
        assert.equal(rt1.getSystemMonitorSnapshot().dependencies.geminiConfigured, false);

        const aiMgr1 = rt1.getAiSettingsManager();
        assert.throws(() =>
          aiMgr1.updateSettings({ provider: 'gemini', apiKey: 'bad key', enabled: true })
        );

        const saved = aiMgr1.updateSettings({
          activeProvider: 'gemini',
          provider: 'gemini',
          enabled: true,
          apiKey: fakeApiKey,
        });
        assert.equal(saved.keystoreBacked, true);
        assert.equal(saved.providers.gemini.configured, true);
        assert.equal(saved.providers.gemini.source, 'encrypted_store');
        assert.equal(saved.providers.gemini.status, 'ready');
        assert.equal(saved.providers.gemini.maskedKey.includes(fakeApiKey), false);

        // Immediately visible to Smart Auto-Reply & System Monitor without restart
        const autoSnap1 = rt1.getGeminiAutoReplySnapshot();
        assert.equal(autoSnap1.apiConfigured, true);
        assert.equal(autoSnap1.apiStatus, 'ready');
        assert.equal(autoSnap1.keySource, 'encrypted_store');
        assert.equal(autoSnap1.model, DEFAULT_GEMINI_TEXT_MODEL);
        assert.equal(autoSnap1.maskedKey.includes(fakeApiKey), false);
        assert.equal(rt1.getSystemMonitorSnapshot().dependencies.geminiConfigured, true);

        // Verify disk file is encrypted ciphertext and NEVER contains plaintext key
        const rawAiFile = fs.readFileSync(path.join(dir, 'ai-settings.json'), 'utf8');
        assert.equal(rawAiFile.includes(fakeApiKey), false);
        assert.ok(rawAiFile.includes('v1:'), 'ai-settings.json must store v1 AES-256-GCM ciphertext');

        await mb1.shutdownAll();
        mb1 = null;

        // Simulate full Android/Node process restart with same Keystore master key
        mb2 = new MultiBotManager(dir);
        const rt2 = mb2.getDefaultRuntime();
        const resolved = rt2.getAiSettingsManager().resolveGeminiConfig();
        assert.equal(resolved.apiKey, fakeApiKey);
        assert.equal(resolved.source, 'encrypted_store');
        assert.equal(rt2.getGeminiAutoReplySnapshot().apiConfigured, true);
        assert.equal(rt2.getSystemMonitorSnapshot().dependencies.geminiConfigured, true);

        // Record invalid key failure -> status flips to invalid_key without leaking raw key
        rt2
          .getAiSettingsManager()
          .recordGeminiRuntimeResult(false, 'invalid_key', `API key ${fakeApiKey} tidak valid`);
        const invalidSnap = rt2.getGeminiAutoReplySnapshot();
        assert.equal(invalidSnap.apiStatus, 'invalid_key');
        assert.equal(String(invalidSnap.lastError ?? '').includes(fakeApiKey), false);

        // Delete key -> immediately clears availability across all AI features
        rt2.getAiSettingsManager().deleteProviderKey('gemini');
        assert.equal(rt2.getAiSettingsManager().isGeminiConfigured(), false);
        assert.equal(rt2.getGeminiAutoReplySnapshot().apiConfigured, false);
        assert.equal(rt2.getGeminiAutoReplySnapshot().apiStatus, 'missing_key');
        assert.equal(rt2.getSystemMonitorSnapshot().dependencies.geminiConfigured, false);

        await mb2.shutdownAll();
        mb2 = null;
      } finally {
        if (mb1) await mb1.shutdownAll();
        if (mb2) await mb2.shutdownAll();
        fs.rmSync(dir, { recursive: true, force: true });
      }
    }
  );
});

test('Smart Auto-Reply Gemini deduplicates messageId, locks concurrent chat bursts, skips owner/excluded numbers, and never sends fake reply on error', async () => {
  const dir = makeTempDir('cuyara-gem-autoreply-');
  const logger = new StructuredBotLogger(100);
  const fakeKey = makeFakeGeminiKey('AUTOREPLY');
  let callCount = 0;

  try {
    const mgr = new GeminiAutoReplyManager(
      dir,
      logger,
      async (params) => {
        callCount += 1;
        assert.equal(params.apiKey, fakeKey);
        await new Promise((r) => setTimeout(r, 40));
        return 'Halo! Terima kasih sudah menghubungi.';
      },
      {
        getGeminiConfig: () => ({
          apiKey: fakeKey,
          model: DEFAULT_GEMINI_TEXT_MODEL,
          enabled: true,
          source: 'encrypted_store',
          maskedKey: 'AIza****abcd',
          status: 'ready',
          lastError: null,
          lastCheckedAtMs: null,
          keystoreBacked: true,
        }),
      }
    );

    mgr.updateSettings({
      enabled: true,
      scope: 'private',
      cooldownSec: 0,
      skipOwner: true,
      excludedNumbers: ['0813-9999-8888'],
    });

    // Owner skipped
    const ownerElig = mgr.evaluateIncomingEligibility({
      remoteJid: '6281234567890@s.whatsapp.net',
      isGroup: false,
      messageText: 'Halo bot',
      isOwner: true,
    });
    assert.equal(ownerElig.allowed, false);
    assert.equal(ownerElig.reason, 'owner_excluded');

    // Excluded number normalized (0813... -> 62813...) skipped
    const exclElig = mgr.evaluateIncomingEligibility({
      remoteJid: '6281399998888@s.whatsapp.net',
      isGroup: false,
      messageText: 'Halo kak',
      senderDigits: '6281399998888',
    });
    assert.equal(exclElig.allowed, false);
    assert.equal(exclElig.reason, 'number_excluded');

    // Concurrent burst to same chat -> only 1 Gemini call runs
    const [r1, r2] = await Promise.allSettled([
      mgr.generateReply({
        remoteJid: '6285711112222@s.whatsapp.net',
        senderName: 'Budi',
        messageText: 'Halo kak',
        messageId: 'MSG-1',
      }),
      mgr.generateReply({
        remoteJid: '6285711112222@s.whatsapp.net',
        senderName: 'Budi',
        messageText: 'Halo kak lagi',
        messageId: 'MSG-2',
      }),
    ]);
    assert.equal(callCount, 1);
    assert.equal(r1.status, 'fulfilled');
    assert.equal(r2.status, 'rejected');

    // Duplicate messageId rejected
    const dupElig = mgr.evaluateIncomingEligibility({
      remoteJid: '6285711112222@s.whatsapp.net',
      isGroup: false,
      messageText: 'Halo kak',
      messageId: 'MSG-1',
    });
    assert.equal(dupElig.allowed, false);
    assert.equal(dupElig.reason, 'duplicate_message');

    // Failure records lastStage='failed', throws sanitized error, never fabricates fake reply
    const failingMgr = new GeminiAutoReplyManager(
      dir,
      logger,
      async () => {
        throw new Error(`403 API_KEY_INVALID for key=${fakeKey}`);
      },
      {
        getGeminiConfig: () => ({
          apiKey: fakeKey,
          model: DEFAULT_GEMINI_TEXT_MODEL,
          enabled: true,
          source: 'encrypted_store',
          maskedKey: 'AIza****abcd',
          status: 'ready',
          lastError: null,
          lastCheckedAtMs: null,
          keystoreBacked: true,
        }),
      }
    );
    await assert.rejects(
      () =>
        failingMgr.generateReply({
          remoteJid: '6285799990000@s.whatsapp.net',
          senderName: 'Siti',
          messageText: 'Cek stok',
          messageId: 'MSG-FAIL-1',
        }),
      (err: Error) => {
        assert.equal(err.message.includes(fakeKey), false, 'error must not leak API key');
        return /invalid|tidak valid|API Key/i.test(err.message);
      }
    );
    const failSnap = failingMgr.getSnapshot();
    assert.equal(failSnap.lastStage, 'failed');
    assert.ok(failSnap.lastError);
    assert.equal(failSnap.lastError!.includes(fakeKey), false);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('LAN clients have maskedKey redacted and cannot modify, test, delete, or reset AI API keys while host owner succeeds', async () => {
  const dir = makeTempDir('cuyara-lan-ai-sec-');
  const localRpcToken = crypto.randomBytes(16).toString('hex');
  const fakeKeystoreKey = crypto.randomBytes(32).toString('base64');
  const fakeApiKey = makeFakeGeminiKey('LANBLOCK');

  await withEnv(
    {
      GEMINI_API_KEY: undefined,
      CUYARA_LOCAL_RPC_TOKEN: localRpcToken,
      CUYARA_KEYSTORE_MASTER_KEY: fakeKeystoreKey,
      CUYARA_LOCAL_OWNER_SECURITY: '1',
    },
    async () => {
      const handle = await startCuyaraServer({
        port: 0,
        host: '127.0.0.1',
        storageDir: dir,
        skipViteMiddleware: true,
      });

      const hostBase = `http://127.0.0.1:${handle.port}`;
      const hostHeaders = {
        'Content-Type': 'application/json',
        'x-cuyara-local-token': localRpcToken,
      };

      try {
        // Start #DASBOR LAN dashboard
        const dasborRes = await handle.runtime.executeCommand('#dasbor', 'WHATSAPP', true);
        const tokenMatch = String(dasborRes.output ?? '').match(/\?dt=(cyd_[A-Za-z0-9_-]+)/);
        assert.ok(tokenMatch);
        const lanToken = tokenMatch[1];
        const lanBase = `http://127.0.0.1:${handle.lanDashboard.getStatus().port}`;

        // Setup Owner PIN on host & save Gemini key on host
        const setupRes = await fetch(`${hostBase}/api/security/owner/setup`, {
          method: 'POST',
          headers: hostHeaders,
          body: JSON.stringify({ displayName: 'Owner', pin: '135791' }),
        });
        assert.equal(setupRes.status, 200);
        const setupJson = (await setupRes.json()) as { ownerToken: string; reauthToken: string };

        const ownerAuthHeaders = {
          ...hostHeaders,
          'x-cuyara-owner-token': setupJson.ownerToken,
          'x-cuyara-owner-reauth': setupJson.reauthToken,
        };

        const saveRes = await fetch(`${hostBase}/api/bot/ai/settings`, {
          method: 'PUT',
          headers: ownerAuthHeaders,
          body: JSON.stringify({
            activeProvider: 'gemini',
            provider: 'gemini',
            enabled: true,
            apiKey: fakeApiKey,
          }),
        });
        assert.equal(saveRes.status, 200);
        const saveBody = await saveRes.text();
        assert.equal(saveBody.includes(fakeApiKey), false, 'plaintext API key must never be returned');

        // Host GET shows maskedKey (non-empty) and lanRestricted=false
        const hostGetAi = (await (
          await fetch(`${hostBase}/api/bot/ai/settings`, { headers: ownerAuthHeaders })
        ).json()) as { lanRestricted?: boolean; providers: { gemini: { maskedKey: string } } };
        assert.equal(hostGetAi.lanRestricted, false);
        assert.ok(hostGetAi.providers.gemini.maskedKey.length > 0);

        // LAN GET without ownerToken fails closed (401 OWNER_LOCKED)
        const lanHeaders = {
          'Content-Type': 'application/json',
          'x-cuyara-dashboard-token': lanToken,
        };
        const lanLockedRes = await fetch(`${lanBase}/api/bot/ai/settings`, { headers: lanHeaders });
        assert.equal(lanLockedRes.status, 401);
        assert.equal(((await lanLockedRes.json()) as { code?: string }).code, 'OWNER_LOCKED');

        // LAN GET WITH ownerToken redacts maskedKey to '' on both /bot/ai/settings & /bot/gemini-auto-reply
        const lanUnlockedHeaders = {
          ...lanHeaders,
          'x-cuyara-owner-token': setupJson.ownerToken,
        };
        const lanGetAi = (await (
          await fetch(`${lanBase}/api/bot/ai/settings`, { headers: lanUnlockedHeaders })
        ).json()) as { lanRestricted?: boolean; providers: { gemini: { maskedKey: string; configured: boolean } } };
        assert.equal(lanGetAi.lanRestricted, true);
        assert.equal(lanGetAi.providers.gemini.configured, true);
        assert.equal(lanGetAi.providers.gemini.maskedKey, '');

        const lanGetAuto = (await (
          await fetch(`${lanBase}/api/bot/gemini-auto-reply`, { headers: lanUnlockedHeaders })
        ).json()) as { apiConfigured: boolean; maskedKey: string };
        assert.equal(lanGetAuto.apiConfigured, true);
        assert.equal(lanGetAuto.maskedKey, '');

        // Even WITH reauth header, #dasbor OPERATOR token is blocked from AI config by LAN_SCOPE_FORBIDDEN,
        // and even ADMIN_LAN is blocked from reading/setting/testing/deleting/resetting API keys (LAN_KEY_ACCESS_BLOCKED)
        const lanWithReauth = {
          ...lanHeaders,
          'x-cuyara-owner-token': setupJson.ownerToken,
          'x-cuyara-owner-reauth': setupJson.reauthToken,
        };

        const opPutKey = await fetch(`${lanBase}/api/bot/ai/settings`, {
          method: 'PUT',
          headers: lanWithReauth,
          body: JSON.stringify({ provider: 'gemini', apiKey: makeFakeGeminiKey('EVIL') }),
        });
        assert.equal(opPutKey.status, 403);
        assert.equal(((await opPutKey.json()) as { code?: string }).code, 'LAN_SCOPE_FORBIDDEN');

        const issueAdminLan = await fetch(`${hostBase}/api/dashboard/lan/tokens`, {
          method: 'POST',
          headers: ownerAuthHeaders,
          body: JSON.stringify({ label: 'Admin LAN Key Check', scope: 'ADMIN_LAN', autoStart: false }),
        });
        assert.equal(issueAdminLan.status, 200);
        const adminLanToken = ((await issueAdminLan.json()) as { token: string }).token;
        const adminLanWithReauth = {
          'Content-Type': 'application/json',
          'x-cuyara-dashboard-token': adminLanToken,
          'x-cuyara-owner-token': setupJson.ownerToken,
          'x-cuyara-owner-reauth': setupJson.reauthToken,
        };

        const lanPutKey = await fetch(`${lanBase}/api/bot/ai/settings`, {
          method: 'PUT',
          headers: adminLanWithReauth,
          body: JSON.stringify({ provider: 'gemini', apiKey: makeFakeGeminiKey('EVIL') }),
        });
        assert.equal(lanPutKey.status, 403);
        assert.equal(((await lanPutKey.json()) as { code?: string }).code, 'LAN_KEY_ACCESS_BLOCKED');

        const lanTestKey = await fetch(`${lanBase}/api/bot/ai/test`, {
          method: 'POST',
          headers: adminLanWithReauth,
          body: JSON.stringify({ provider: 'gemini' }),
        });
        assert.equal(lanTestKey.status, 403);
        assert.equal(((await lanTestKey.json()) as { code?: string }).code, 'LAN_KEY_ACCESS_BLOCKED');

        const lanDelKey = await fetch(`${lanBase}/api/bot/ai/settings/gemini`, {
          method: 'DELETE',
          headers: adminLanWithReauth,
        });
        assert.equal(lanDelKey.status, 403);
        assert.equal(((await lanDelKey.json()) as { code?: string }).code, 'LAN_KEY_ACCESS_BLOCKED');

        const lanReset = await fetch(`${lanBase}/api/bot/ai/reset`, {
          method: 'POST',
          headers: adminLanWithReauth,
        });
        assert.equal(lanReset.status, 403);
        assert.equal(((await lanReset.json()) as { code?: string }).code, 'LAN_KEY_ACCESS_BLOCKED');

        // Logs endpoint must never contain plaintext API key
        const logsBody = await (
          await fetch(`${hostBase}/api/bot/logs`, { headers: ownerAuthHeaders })
        ).text();
        assert.equal(logsBody.includes(fakeApiKey), false);
      } finally {
        await handle.close();
        fs.rmSync(dir, { recursive: true, force: true });
      }
    }
  );
});

test('Light #ping command is NOT blocked by slow priority media forwarding or heavy sticker command', async () => {
  const dir = makeTempDir('cuyara-nonblocking-');
  const rt = new WhatsAppBotRuntime(dir);
  try {
    rt.updateConfig({
      accessMode: 'PUBLIC',
      priorityNumbers: ['6281234567890'],
    });

    const sentTexts: Array<{ text: string; atMs: number }> = [];
    const mockSock = {
      user: { id: '6289999999999@s.whatsapp.net' },
      sendMessage: async (_jid: string, content: { text?: string }) => {
        sentTexts.push({ text: String(content?.text ?? ''), atMs: Date.now() });
        return { key: { id: `sent-${sentTexts.length}` } };
      },
      signalRepository: {
        lidMapping: {
          getPNForLID: async () => {
            await new Promise((r) => setTimeout(r, 15));
            return '6281234567890@s.whatsapp.net';
          },
        },
      },
    } as unknown as WASocket;

    // Stub slow 250ms priority media handler & slow 300ms sticker handler
    const internal = rt as unknown as {
      messageMonitor: {
        handlePriorityPersonalChat: (s: WASocket, m: WAMessage) => Promise<void>;
      };
      stickerPlugin: {
        handleWhatsAppStickerCommand: (
          s: WASocket,
          m: WAMessage,
          cmd: string,
          args: string
        ) => Promise<boolean>;
      };
      handleIncomingMessage: (s: WASocket, m: WAMessage) => Promise<void>;
    };

    let prioFinished = false;
    internal.messageMonitor.handlePriorityPersonalChat = async () => {
      await new Promise((r) => setTimeout(r, 250));
      prioFinished = true;
    };

    let stickerFinished = false;
    internal.stickerPlugin.handleWhatsAppStickerCommand = async () => {
      await new Promise((r) => setTimeout(r, 300));
      stickerFinished = true;
      return true;
    };

    // Trigger heavy sticker command first
    const t0 = Date.now();
    await internal.handleIncomingMessage(mockSock, {
      key: { remoteJid: '6281111222233@s.whatsapp.net', id: 'stk-1', fromMe: false },
      pushName: 'Tester',
      message: { conversation: '#s' },
    });

    // Trigger #ping caption from priority sender right away
    const pingStart = Date.now();
    await internal.handleIncomingMessage(mockSock, {
      key: { remoteJid: '6281234567890@s.whatsapp.net', id: 'ping-1', fromMe: false },
      pushName: 'PrioUser',
      message: {
        imageMessage: { caption: '#ping', mimetype: 'image/jpeg' },
      },
    });
    const pingElapsed = Date.now() - pingStart;

    assert.ok(sentTexts.some((s) => /pong|latency|aktif|cuyara/i.test(s.text)), 'expected #ping reply');
    assert.ok(
      pingElapsed < 150,
      `#ping should not wait for 250ms priority download or 300ms sticker (took ${pingElapsed}ms)`
    );
    assert.equal(prioFinished, false, 'priority handler should still be running in background');
    assert.equal(stickerFinished, false, 'sticker worker should still be running in background');

    // Wait for background queues to finish cleanly
    await rt.drainBackgroundQueues(1500);
    assert.equal(prioFinished, true);
    assert.equal(stickerFinished, true);
    assert.ok(Date.now() - t0 >= 250);

    // Performance metrics populated on System Monitor snapshot
    const perf = rt.getSystemMonitorSnapshot().performance;
    assert.ok(perf);
    assert.ok(perf.categories.COMMAND_LIGHT.count >= 1);
    assert.ok(perf.categories.COMMAND_MEDIA.count >= 1);
    assert.ok(perf.categories.BACKGROUND_MEDIA.count >= 1);
  } finally {
    await rt.shutdown();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('Bundled Android runtime assets exclude secret files (ai-settings.json, master key, owner-lock, .env)', () => {
  const botRuntimeDir = path.resolve(process.cwd(), 'android/app/src/main/assets/bot-runtime');
  const forbidden = ['ai-settings.json', '.cuyara_master.key', 'owner-lock.enc', '.env'];
  for (const name of forbidden) {
    assert.equal(
      fs.existsSync(path.join(botRuntimeDir, name)),
      false,
      `bot-runtime must not contain ${name}`
    );
  }
});
