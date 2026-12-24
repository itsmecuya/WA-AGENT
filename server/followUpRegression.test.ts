import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import express from 'express';
import { createBotApiRouter } from './apiController.ts';
import { MultiBotManager } from './multiBotManager.ts';
import { RemoteControlManager } from './remoteControlManager.ts';
import { RuntimeIntelligenceService } from './runtimeIntelligence.ts';
import { StoryAndMediaHandler } from './storyHandler.ts';
import { ConfigManager } from './configManager.ts';
import { ContactManager } from './contactManager.ts';
import { StructuredBotLogger } from './logger.ts';
import type { BotActivityStats } from './types.ts';

function makeTempDir(prefix: string): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function makeStats(): BotActivityStats {
  return {
    storiesRead: 0,
    storiesLiked: 0,
    mediaDownloaded: 0,
    groupKicks: 0,
    callsRejected: 0,
    viewOnceCaptured: 0,
    storiesPosted: 0,
    deletedCaptured: 0,
    editedCaptured: 0,
    messagesIn: 0,
    messagesOut: 0,
    stickersCreated: 0,
  };
}

async function startTestServer(handler: http.RequestListener): Promise<{
  baseUrl: string;
  close: () => Promise<void>;
}> {
  const server = http.createServer(handler);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const addr = server.address() as { port: number };
  return {
    baseUrl: `http://127.0.0.1:${addr.port}`,
    close: () => new Promise<void>((resolve, reject) => server.close((err) => (err ? reject(err) : resolve()))),
  };
}

test('F1. GET /api/bot/plugins and GET /api/bot/logs?limit=100 stay fast under concurrency with 1200 logs and bot offline', async () => {
  const dir = makeTempDir('cuyara-api-load-');
  const manager = new MultiBotManager(dir);
  try {
    const primary = manager.getDefaultRuntime();
    const internalLogger = (primary as unknown as { logger: StructuredBotLogger }).logger;
    for (let i = 0; i < 1200; i += 1) {
      internalLogger.push(i % 20 === 0 ? 'WARN' : 'INFO', 'SYSTEM', `Load test log line #${i}`);
    }

    const app = express();
    app.use('/api', createBotApiRouter(primary));
    const srv = await startTestServer(app);
    try {
      const startedAt = Date.now();
      const requests: Promise<{ kind: string; status: number; cacheControl: string | null; count: number }>[] = [];
      for (let i = 0; i < 10; i += 1) {
        requests.push(
          fetch(`${srv.baseUrl}/api/bot/plugins`).then(async (res) => {
            const json = (await res.json()) as { plugins?: unknown[] };
            return {
              kind: 'plugins',
              status: res.status,
              cacheControl: res.headers.get('cache-control'),
              count: Array.isArray(json.plugins) ? json.plugins.length : 0,
            };
          })
        );
        requests.push(
          fetch(`${srv.baseUrl}/api/bot/logs?limit=100`).then(async (res) => {
            const json = (await res.json()) as unknown[];
            return {
              kind: 'logs',
              status: res.status,
              cacheControl: res.headers.get('cache-control'),
              count: Array.isArray(json) ? json.length : 0,
            };
          })
        );
      }

      const results = await Promise.all(requests);
      const elapsedMs = Date.now() - startedAt;

      assert.ok(elapsedMs < 3000, `Expected 20 concurrent requests under 3000ms, got ${elapsedMs}ms`);
      for (const r of results) {
        assert.equal(r.status, 200, `${r.kind} returned HTTP ${r.status}`);
        assert.equal(r.cacheControl, 'no-store', `${r.kind} missing Cache-Control: no-store`);
        if (r.kind === 'logs') {
          assert.ok(r.count > 0 && r.count <= 100, `Expected 1..100 logs, got ${r.count}`);
        }
      }

      const clampedRes = await fetch(`${srv.baseUrl}/api/bot/logs?limit=9999`);
      assert.equal(clampedRes.status, 200);
      const clampedJson = (await clampedRes.json()) as unknown[];
      assert.ok(
        Array.isArray(clampedJson) && clampedJson.length > 0 && clampedJson.length <= 500,
        `Expected logs clamped to 1..500, got ${Array.isArray(clampedJson) ? clampedJson.length : 'non-array'}`
      );
    } finally {
      await srv.close();
    }
  } finally {
    await manager.shutdownAll();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('F2. RuntimeIntelligence uses V8 heap limit and StoryAndMediaHandler recovers non-priority story without poisoning or duplication', async () => {
  const dir = makeTempDir('cuyara-bp-recovery-');
  const intel = new RuntimeIntelligenceService(
    dir,
    {
      getAccountsSnapshot: () => [],
      getPluginsSnapshots: () => [],
      getQueuesSnapshot: () => [],
      reconnectWhatsAppAccounts: async () => ({ reconnectedIds: [], healthyIds: [], skippedIds: [] }),
      recoverPlugins: async () => ({ recoveredPluginIds: [], isolatedPluginIds: [] }),
      syncStateAndAutoResume: async () => ({ resumedIds: [] }),
    },
    {
      resourceOverrideForTests: () => ({
        cpuPercent: 18,
        eventLoopLagMs: 8,
        osFreeRamMb: 4096,
        osTotalRamMb: 8192,
      }),
    }
  );
  try {
    const snap = intel.getSnapshot();
    assert.ok(snap.resources.heapTotalMb >= 256, `Expected V8 heap limit >= 256MB, got ${snap.resources.heapTotalMb}`);
    assert.equal(snap.backpressure?.level, 'NORMAL');
    assert.equal(snap.backpressure?.pauseNonEssential, false);
  } finally {
    intel.dispose();
  }

  const logger = new StructuredBotLogger();
  const configManager = new ConfigManager(dir);
  configManager.update({
    downloadMediaStatus: true,
    autoReadStatus: false,
    autoLikeStatus: false,
    priorityNumbers: [],
  });
  const contactManager = new ContactManager(dir);
  const stats = makeStats();

  let isCritical = true;
  let resumedCalls = 0;
  const fakeSock = {
    user: { id: '628999000111:1@s.whatsapp.net' },
    sendMessage: async () => ({ key: { id: 'SENT_1' } }),
  } as any;

  const handler = new StoryAndMediaHandler(dir, configManager, contactManager, logger, {
    botId: 'bot-f2',
    botLabel: 'Bot F2',
    deferredRetryDelayMs: 60_000,
    maxDeferredRetries: 6,
    getStats: () => ({ ...stats }),
    patchStats: (patch) => Object.assign(stats, patch),
    rememberSentId: () => undefined,
    shouldDeferStoryMedia: ({ isPriority }: { isPriority: boolean }) => {
      if (!isPriority && isCritical) {
        return { defer: true, reason: 'backpressure=CRITICAL' };
      }
      return { defer: false };
    },
    isSocketActive: () => true,
    getActiveSocket: () => fakeSock,
    enqueueDeferredResume: async (_msgId: string, task: (signal: AbortSignal) => Promise<void>) => {
      resumedCalls += 1;
      await task(new AbortController().signal);
    },
  });

  try {
    const msg = {
      key: {
        remoteJid: 'status@broadcast',
        id: 'ST_F2_NON_PRIORITY',
        participant: '6281234567890@s.whatsapp.net',
        fromMe: false,
      },
      message: {
        imageMessage: {
          mimetype: 'image/jpeg',
          caption: 'Halo status gambar non-prioritas',
        },
      },
      messageTimestamp: Math.floor(Date.now() / 1000),
    } as any;

    await handler.handleStatusMessage(fakeSock, msg, { source: 'live' });
    assert.equal(handler.getDeferredStoriesCount(), 1);

    const guard = handler.shouldSkipOrBlockIncomingStory('ST_F2_NON_PRIORITY');
    assert.equal(guard.skip, true);
    assert.equal(guard.reason, 'already_deferred');

    // Recover from CRITICAL without restarting bot; ignoreBackoff processes immediately
    isCritical = false;
    const resumed = await handler.resumeDeferredStories('backpressure_recovered', { ignoreBackoff: true });
    assert.equal(resumed, 1);
    assert.equal(handler.getDeferredStoriesCount(), 0);
    assert.ok(resumedCalls >= 1);

    // Calling resume again must NOT duplicate
    const secondResume = await handler.resumeDeferredStories('backpressure_recovered', { ignoreBackoff: true });
    assert.equal(secondResume, 0);
  } finally {
    handler.dispose();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('F3. MultiBotManager wires RemoteControlManager into runtime/CommandHandler without leaking workers.dev', async () => {
  const dir = makeTempDir('cuyara-rc-wire-');
  const manager = new MultiBotManager(dir);
  const rc = new RemoteControlManager(dir);
  try {
    manager.setRemoteControlManager(rc);
    assert.equal(manager.getRemoteControlManager(), rc);

    const status = rc.getTunnelStatus({ redactRelayUrl: true });
    const proxyUrl = status.remoteDashboardUrl ?? '';
    assert.ok(
      proxyUrl === '' || proxyUrl.startsWith('https://itsmecuya.vercel.app/'),
      `Expected canonical Vercel proxy URL (or null when disabled), got ${proxyUrl}`
    );
    assert.ok(
      !JSON.stringify(status).includes('workers.dev'),
      'Redacted tunnel status must not leak workers.dev URL'
    );
  } finally {
    await manager.shutdownAll();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
