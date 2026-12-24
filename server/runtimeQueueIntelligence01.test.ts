import assert from 'node:assert/strict';
import express from 'express';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import type { WAMessage, WASocket } from '@whiskeysockets/baileys';
import { createBotApiRouter } from './apiController.ts';
import { MultiBotManager } from './multiBotManager.ts';
import { RuntimeIntelligenceService } from './runtimeIntelligence.ts';
import { BoundedTaskQueue } from './runtimePerformance.ts';
import {
  cleanupStaleTempWorkspaces,
  withTempWorkspace,
} from './tempDirectoryManager.ts';
import type {
  BotRuntimeInfo,
  RuntimeBackpressurePolicy,
  RuntimeIntelligenceSnapshot,
  RuntimeResourceMetrics,
  SystemMonitorSnapshot,
  MultiAccountAutomationSnapshot,
} from './types.ts';
import { WhatsAppBotRuntime } from './whatsappRuntime.ts';

function makeTempDir(prefix: string): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function createMockSocket(userId = '6289999999999@s.whatsapp.net') {
  const sentTexts: Array<{ jid: string; text: string; atMs: number }> = [];
  const sock = {
    user: { id: userId },
    sendPresenceUpdate: async () => undefined,
    sendMessage: async (jid: string, content: { text?: string }) => {
      sentTexts.push({ jid, text: String(content?.text ?? ''), atMs: Date.now() });
      return { key: { id: `sent-${sentTexts.length}-${Date.now()}` } };
    },
    signalRepository: {
      lidMapping: {
        getPNForLID: async () => null,
      },
    },
  } as unknown as WASocket;
  return { sock, sentTexts };
}

test('QI-1: Light command (#ping) completes rapidly while mediaCommandQueue is saturated', async () => {
  const dir = makeTempDir('cuyara-qi1-');
  const rt = new WhatsAppBotRuntime(dir, { botId: 'qi-1', botLabel: 'QI-1' });
  try {
    rt.updateConfig({ accessMode: 'PUBLIC' });
    const { sock, sentTexts } = createMockSocket();

    const internal = rt as unknown as {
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

    let mediaDone = 0;
    internal.stickerPlugin.handleWhatsAppStickerCommand = async () => {
      await new Promise((r) => setTimeout(r, 220));
      mediaDone += 1;
      return true;
    };

    // Saturate mediaCommandQueue (concurrency=2) with 4 slow sticker jobs
    for (let i = 1; i <= 4; i += 1) {
      await internal.handleIncomingMessage(sock, {
        key: { remoteJid: `62811100000${i}@s.whatsapp.net`, id: `stk-${i}`, fromMe: false },
        pushName: `MediaUser${i}`,
        message: { conversation: '#s' },
      });
    }

    const pingStart = Date.now();
    await internal.handleIncomingMessage(sock, {
      key: { remoteJid: '6281222333444@s.whatsapp.net', id: 'ping-fast', fromMe: false },
      pushName: 'PingUser',
      message: { conversation: '#ping' },
    });
    const pingElapsed = Date.now() - pingStart;

    assert.ok(
      sentTexts.some((item) => /pong|latency|aktif|cuyara/i.test(item.text)),
      'Light #ping reply must be sent while media jobs are pending'
    );
    assert.ok(pingElapsed < 120, `Expected #ping < 120ms, got ${pingElapsed}ms`);
    assert.equal(mediaDone, 0, '#ping must complete before saturated media jobs finish');

    await rt.drainBackgroundQueues(1500);
    assert.equal(mediaDone, 4);
  } finally {
    await rt.shutdown();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('QI-2: Two WhatsApp accounts run concurrently without one backlog blocking the other', async () => {
  const dir = makeTempDir('cuyara-qi2-');
  const manager = new MultiBotManager(dir);
  try {
    const second = await manager.addBot({ id: 'bot-b', label: 'Bot Beta' });
    const rtA = manager.getRuntime('default');
    const rtB = manager.getRuntime(second.id);

    rtA.updateConfig({ accessMode: 'PUBLIC' });
    rtB.updateConfig({ accessMode: 'PUBLIC' });

    const internalA = rtA as unknown as {
      mediaCommandQueue: BoundedTaskQueue;
    };
    const internalB = rtB as unknown as {
      mediaCommandQueue: BoundedTaskQueue;
    };

    let releaseAccountA: () => void = () => undefined;
    const gateA = new Promise<void>((resolve) => {
      releaseAccountA = resolve;
    });

    // Saturate Account A media queue (blocked on gateA)
    const blockedA1 = internalA.mediaCommandQueue.enqueue(async () => gateA, { jobKey: 'a1' });
    const blockedA2 = internalA.mediaCommandQueue.enqueue(async () => gateA, { jobKey: 'a2' });
    const pendingA3 = internalA.mediaCommandQueue.enqueue(async () => undefined, { jobKey: 'a3' });

    // Account B finishes immediately despite Account A being backlogged
    const bStart = Date.now();
    const bResult = await internalB.mediaCommandQueue.enqueue(async () => 'bot-b-ok', {
      jobKey: 'b1',
    });
    const bElapsed = Date.now() - bStart;

    assert.equal(bResult, 'bot-b-ok');
    assert.ok(bElapsed < 80, `Account B should not wait on Account A (${bElapsed}ms)`);
    assert.equal(rtA.getRuntimeQueueSnapshot().queued + rtA.getRuntimeQueueSnapshot().active, 3);
    assert.equal(rtB.getRuntimeQueueSnapshot().completed, 1);

    releaseAccountA();
    await Promise.all([blockedA1, blockedA2, pendingA3]);
  } finally {
    await manager.shutdownAll();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('QI-3: Heavy jobs enforce bounded concurrency cap strictly', async () => {
  const q = new BoundedTaskQueue({
    name: 'bounded-test',
    concurrency: 2,
    maxQueueSize: 20,
    yieldBeforeStart: true,
  });

  let active = 0;
  let peakActive = 0;

  await Promise.all(
    Array.from({ length: 8 }, (_, idx) =>
      q.enqueue(async () => {
        active += 1;
        peakActive = Math.max(peakActive, active);
        await new Promise((r) => setTimeout(r, 25));
        active -= 1;
        return idx;
      })
    )
  );

  assert.equal(peakActive, 2);
  assert.equal(q.getStats().completed, 8);
  assert.equal(q.getStats().active, 0);
});

test('QI-4: Priority tasks preempt normal queued tasks ahead of pending FIFO items', async () => {
  const q = new BoundedTaskQueue({
    name: 'priority-test',
    concurrency: 1,
    maxQueueSize: 20,
    yieldBeforeStart: false,
    maxConsecutivePriority: 4,
  });

  const order: string[] = [];
  let releaseFirst: () => void = () => undefined;
  const firstGate = new Promise<void>((r) => {
    releaseFirst = r;
  });

  const p0 = q.enqueue(async () => {
    order.push('active-0');
    await firstGate;
  });
  const pN1 = q.enqueue(async () => {
    order.push('normal-1');
  });
  const pN2 = q.enqueue(async () => {
    order.push('normal-2');
  });
  const pPrio = q.enqueue(
    async () => {
      order.push('priority-urgent');
    },
    { priority: true }
  );

  releaseFirst();
  await Promise.all([p0, pN1, pN2, pPrio]);

  assert.deepEqual(order, ['active-0', 'priority-urgent', 'normal-1', 'normal-2']);
});

test('QI-5: Anti-starvation guarantees normal jobs still run under continuous priority arrivals', async () => {
  const q = new BoundedTaskQueue({
    name: 'starvation-test',
    concurrency: 1,
    maxQueueSize: 30,
    yieldBeforeStart: false,
    maxConsecutivePriority: 2,
  });

  const order: string[] = [];
  let releaseFirst: () => void = () => undefined;
  const gate = new Promise<void>((r) => {
    releaseFirst = r;
  });

  const first = q.enqueue(async () => {
    order.push('seed');
    await gate;
  });

  const normalJob = q.enqueue(async () => {
    order.push('normal-waited');
  });

  const prioPromises: Array<Promise<void | null>> = [];
  for (let i = 1; i <= 6; i += 1) {
    prioPromises.push(
      q.enqueue(
        async () => {
          order.push(`prio-${i}`);
        },
        { priority: true }
      )
    );
  }

  releaseFirst();
  await Promise.all([first, normalJob, ...prioPromises]);

  const normalIndex = order.indexOf('normal-waited');
  assert.ok(normalIndex > 0, 'normal job must execute');
  assert.ok(
    normalIndex <= 3,
    `normal job must run after at most 2 consecutive priority jobs (order=${order.join(',')})`
  );
});

test('QI-6: Task timeout + AbortSignal cancellation reject cleanly, free slot, and protect active temp workspaces', async () => {
  const tmpBase = makeTempDir('cuyara-qi6-');
  const q = new BoundedTaskQueue({
    name: 'timeout-cancel-test',
    concurrency: 1,
    maxQueueSize: 10,
    defaultTimeoutMs: 60,
    yieldBeforeStart: true,
  });

  try {
    let abortedObserved = false;
    let protectedDirDuringRun = '';
    let workspaceSurvivedCleanup = false;

    const timedOutPromise = q.enqueue(
      async ({ signal }) => {
        await withTempWorkspace({ feature: 'qi6-job-', tempRoot: tmpBase }, async (ws) => {
          protectedDirDuringRun = ws.path;
          const markerFile = path.join(ws.path, 'active.bin');
          fs.writeFileSync(markerFile, 'in-use');

          // Active temp directory must never be deleted while job is running
          const cleanupRes = cleanupStaleTempWorkspaces(0, { tempRoot: ws.rootDir });
          workspaceSurvivedCleanup =
            fs.existsSync(markerFile) && cleanupRes.skippedActiveCount >= 1;

          await new Promise<void>((resolve) => {
            signal.addEventListener(
              'abort',
              () => {
                abortedObserved = true;
                resolve();
              },
              { once: true }
            );
          });
        });
      },
      { timeoutMs: 60 }
    );

    await assert.rejects(() => timedOutPromise, /TimeoutError|batas waktu|timed out/i);
    assert.equal(abortedObserved, true, 'AbortSignal must fire on timeout');
    assert.equal(workspaceSurvivedCleanup, true, 'Active temp workspace must be protected');
    assert.ok(protectedDirDuringRun);

    // Slot must be released so next task succeeds cleanly
    const nextRes = await q.enqueue(async () => 'recovered-slot', { timeoutMs: 200 });
    assert.equal(nextRes, 'recovered-slot');
    const stats = q.getStats();
    assert.equal(stats.timedOut, 1);
    assert.equal(stats.failed, 1);
    assert.equal(stats.completed, 1);
    assert.equal(stats.active, 0);
  } finally {
    fs.rmSync(tmpBase, { recursive: true, force: true });
  }
});

test('QI-7: Duplicate jobKey and repeated message IDs are deduplicated without double execution', async () => {
  const dir = makeTempDir('cuyara-qi7-');
  const rt = new WhatsAppBotRuntime(dir, { botId: 'qi-7', botLabel: 'QI-7' });
  try {
    rt.updateConfig({ accessMode: 'PUBLIC' });
    const q = new BoundedTaskQueue({
      name: 'dedup-test',
      concurrency: 2,
      maxQueueSize: 10,
      yieldBeforeStart: true,
    });

    let runs = 0;
    const p1 = q.enqueue(
      async () => {
        runs += 1;
        await new Promise((r) => setTimeout(r, 40));
        return 'shared-result';
      },
      { jobKey: 'msg:1:abc123' }
    );
    const p2 = q.enqueue(
      async () => {
        runs += 1;
        return 'should-not-run';
      },
      { jobKey: 'msg:1:abc123' }
    );

    const [r1, r2] = await Promise.all([p1, p2]);
    assert.equal(r1, 'shared-result');
    assert.equal(r2, 'shared-result');
    assert.equal(runs, 1);
    assert.equal(q.getStats().deduplicated, 1);

    // Also test runtime incoming message deduplication on duplicate message ID replay
    const { sock, sentTexts } = createMockSocket();
    const internal = rt as unknown as {
      handleIncomingMessage: (s: WASocket, m: WAMessage) => Promise<void>;
    };
    const replayMsg: WAMessage = {
      key: { remoteJid: '628123450001@s.whatsapp.net', id: 'dup-msg-1', fromMe: false },
      pushName: 'ReplayUser',
      message: { conversation: '#ping' },
    };
    await internal.handleIncomingMessage(sock, replayMsg);
    await internal.handleIncomingMessage(sock, replayMsg);
    assert.equal(sentTexts.length, 1, 'Duplicate replayed WhatsApp message ID must only reply once');
  } finally {
    await rt.shutdown();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('QI-8: stopBot() and MultiBotManager.removeBot() cancel queued/active work for target account only', async () => {
  const dir = makeTempDir('cuyara-qi8-');
  const manager = new MultiBotManager(dir);
  try {
    const added = await manager.addBot({ id: 'bot-remove', label: 'Removable Bot' });
    const rtRemove = manager.getRuntime(added.id);
    const rtDefault = manager.getRuntime('default');

    let abortedOnRemoved = false;
    let releaseKeep = false;
    const removedInternal = rtRemove as unknown as {
      mediaCommandQueue: BoundedTaskQueue;
    };
    const defaultInternal = rtDefault as unknown as {
      mediaCommandQueue: BoundedTaskQueue;
    };

    const activeRemovedJob = removedInternal.mediaCommandQueue.enqueue(
      async ({ signal }) =>
        new Promise<string>((_resolve, reject) => {
          signal.addEventListener(
            'abort',
            () => {
              abortedOnRemoved = true;
              reject(new Error('Aborted due to removal'));
            },
            { once: true }
          );
        })
    );
    const activeRemovedJob2 = removedInternal.mediaCommandQueue.enqueue(
      async ({ signal }) =>
        new Promise<string>((_resolve, reject) => {
          signal.addEventListener(
            'abort',
            () => {
              reject(new Error('Aborted slot 2 due to removal'));
            },
            { once: true }
          );
        })
    );
    const pendingRemovedJob = removedInternal.mediaCommandQueue.enqueue(async () => 'never');

    const defaultKeepJob = defaultInternal.mediaCommandQueue.enqueue(async () => {
      await new Promise((r) => setTimeout(r, 40));
      releaseKeep = true;
      return 'default-intact';
    });

    const rejectActive1 = assert.rejects(() => activeRemovedJob);
    const rejectActive2 = assert.rejects(() => activeRemovedJob2);
    const rejectPending = assert.rejects(() => pendingRemovedJob);

    await manager.removeBot(added.id);

    await Promise.all([rejectActive1, rejectActive2, rejectPending]);
    assert.equal(abortedOnRemoved, true, 'Removed bot active task AbortSignal must fire');
    assert.equal(await defaultKeepJob, 'default-intact');
    assert.equal(releaseKeep, true);
  } finally {
    await manager.shutdownAll();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('QI-9: Queue failures in Account A remain isolated and never degrade Account B queues', async () => {
  const dir = makeTempDir('cuyara-qi9-');
  const manager = new MultiBotManager(dir);
  try {
    const added = await manager.addBot({ id: 'bot-healthy', label: 'Healthy Bot' });
    const rtA = manager.getRuntime('default');
    const rtB = manager.getRuntime(added.id);

    const qA = (rtA as unknown as { mediaCommandQueue: BoundedTaskQueue }).mediaCommandQueue;
    const qB = (rtB as unknown as { mediaCommandQueue: BoundedTaskQueue }).mediaCommandQueue;

    await assert.rejects(
      () =>
        qA.enqueue(async () => {
          throw new Error('FFmpeg crash simulation');
        }),
      /FFmpeg crash simulation/
    );
    await assert.rejects(
      () =>
        qA.enqueue(
          async () => new Promise<void>(() => undefined),
          { timeoutMs: 30 }
        ),
      /TimeoutError|batas waktu|timed out/i
    );

    const bOk = await qB.enqueue(async () => 'account-b-clean');
    assert.equal(bOk, 'account-b-clean');

    const snapA = rtA.getRuntimeQueueSnapshot();
    const snapB = rtB.getRuntimeQueueSnapshot();
    assert.equal(snapA.failed, 2);
    assert.equal(snapA.timedOut, 1);
    assert.equal(snapB.failed, 0);
    assert.equal(snapB.completed, 1);
  } finally {
    await manager.shutdownAll();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('QI-10: RuntimeIntelligenceService applies gradual backpressure and recovers when pressure drops', async () => {
  const dir = makeTempDir('cuyara-qi10-');
  const rt = new WhatsAppBotRuntime(dir, { botId: 'bp-bot', botLabel: 'BP Bot' });
  try {
    let simResources: Partial<RuntimeResourceMetrics> = {
      cpuPercent: 12,
      heapUsedMb: 40,
      heapTotalMb: 200,
      osFreeRamMb: 4096,
      osTotalRamMb: 8192,
      eventLoopLagMs: 4,
    };

    const intel = new RuntimeIntelligenceService(
      dir,
      {
        getAccountsSnapshot: () => [{ botId: 'bp-bot', enabled: true, info: rt.getInfo() }],
        getPluginsSnapshots: () => [rt.getPluginRegistry()],
        getQueuesSnapshot: () => [rt.getRuntimeQueueSnapshot()],
        applyBackpressurePolicy: (policy: RuntimeBackpressurePolicy) => {
          rt.applyBackpressurePolicy(policy);
        },
        reconnectWhatsAppAccounts: async () => ({
          reconnectedIds: [],
          healthyIds: [],
          skippedIds: [],
        }),
        recoverPlugins: async () => ({ recoveredPluginIds: [], isolatedPluginIds: [] }),
        syncStateAndAutoResume: async () => ({ resumedIds: [] }),
      },
      { resourceOverrideForTests: () => simResources }
    );

    try {
      // Baseline NORMAL
      const normalSnap = intel.getSnapshot();
      assert.equal(normalSnap.backpressure?.level, 'NORMAL');
      assert.equal(rt.getPowerThermalSnapshot().backpressureLevel, 'NORMAL');

      // ELEVATED: heap > 70%
      simResources = {
        ...simResources,
        heapUsedMb: 150,
        heapTotalMb: 200,
      };
      const elevatedSnap = intel.getSnapshot();
      assert.equal(elevatedSnap.backpressure?.level, 'ELEVATED');
      assert.equal(rt.getPowerThermalSnapshot().effectiveConcurrency.media, 1);
      assert.equal(rt.getPowerThermalSnapshot().nonEssentialPaused, false);

      // HIGH: cpu 85% + heap 85%
      simResources = {
        ...simResources,
        cpuPercent: 85,
        heapUsedMb: 170,
        heapTotalMb: 200,
      };
      const highSnap = intel.getSnapshot();
      assert.equal(highSnap.backpressure?.level, 'HIGH');
      assert.equal(rt.getPowerThermalSnapshot().effectiveConcurrency.story, 1);
      assert.equal(rt.getPowerThermalSnapshot().nonEssentialPaused, true);

      // CRITICAL: osFreeRam < 8% & lag > 300ms
      simResources = {
        ...simResources,
        osFreeRamMb: 300,
        osTotalRamMb: 8192,
        eventLoopLagMs: 360,
      };
      const criticalSnap = intel.getSnapshot();
      assert.equal(criticalSnap.backpressure?.level, 'CRITICAL');
      assert.deepEqual(rt.getPowerThermalSnapshot().effectiveConcurrency, {
        story: 1,
        media: 1,
        background: 1,
        aiReply: 1,
      });

      // Recovery back to NORMAL
      simResources = {
        cpuPercent: 10,
        heapUsedMb: 40,
        heapTotalMb: 200,
        osFreeRamMb: 5000,
        osTotalRamMb: 8192,
        eventLoopLagMs: 5,
      };
      const recoveredSnap = intel.getSnapshot();
      assert.equal(recoveredSnap.backpressure?.level, 'NORMAL');
      assert.equal(rt.getPowerThermalSnapshot().backpressureLevel, 'NORMAL');
      assert.equal(rt.getPowerThermalSnapshot().nonEssentialPaused, false);
      assert.ok(rt.getPowerThermalSnapshot().effectiveConcurrency.media >= 2);
    } finally {
      intel.dispose();
    }
  } finally {
    await rt.shutdown();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('QI-11: shutdown() and drain(cancelRemainingOnTimeout) terminate hung jobs cleanly without hanging', async () => {
  const dir = makeTempDir('cuyara-qi11-');
  const rt = new WhatsAppBotRuntime(dir, { botId: 'qi-11', botLabel: 'QI-11' });
  try {
    const q = (rt as unknown as { backgroundTaskQueue: BoundedTaskQueue }).backgroundTaskQueue;
    let signalAborted = false;

    const hungPromise = q.enqueue(async ({ signal }) => {
      await new Promise<void>((resolve) => {
        signal.addEventListener(
          'abort',
          () => {
            signalAborted = true;
            resolve();
          },
          { once: true }
        );
      });
    });

    const t0 = Date.now();
    await rt.drainBackgroundQueues(75);
    const elapsed = Date.now() - t0;

    assert.ok(elapsed < 400, `drain must finish shortly after 75ms timeout (got ${elapsed}ms)`);
    assert.equal(signalAborted, true, 'Hung job AbortSignal must abort when drain times out');
    await hungPromise.catch(() => undefined);
  } finally {
    await rt.shutdown();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('QI-12: Backend intelligence, monitor, and multi-bot API routes serve live real queue metrics', async () => {
  const dir = makeTempDir('cuyara-qi12-');
  const manager = new MultiBotManager(dir);
  const app = express();
  app.use(express.json());
  app.use('/api', createBotApiRouter(manager));

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  assert.ok(addr && typeof addr === 'object');
  const baseUrl = `http://127.0.0.1:${addr.port}/api`;

  try {
    const rt = manager.getRuntime('default');
    const q = (rt as unknown as { mediaCommandQueue: BoundedTaskQueue }).mediaCommandQueue;
    await q.enqueue(async () => 'ok-1');
    await assert.rejects(() => q.enqueue(async () => new Promise<void>(() => undefined), { timeoutMs: 25 }));

    const intelRes = await fetch(`${baseUrl}/system/intelligence`);
    assert.equal(intelRes.status, 200);
    const intelJson = (await intelRes.json()) as RuntimeIntelligenceSnapshot;
    assert.ok(intelJson.queueSummary, 'queueSummary must be returned from backend intelligence endpoint');
    assert.equal(intelJson.queueSummary!.completedTotal, 1);
    assert.equal(intelJson.queueSummary!.failedTotal, 1);
    assert.equal(intelJson.queueSummary!.timedOutTotal, 1);
    assert.ok(intelJson.backpressure, 'backpressure policy must be present');

    const monRes = await fetch(`${baseUrl}/bot/monitor`);
    assert.equal(monRes.status, 200);
    const monJson = (await monRes.json()) as SystemMonitorSnapshot;
    assert.equal(monJson.performance?.queues.media.completed, 1);
    assert.equal(monJson.performance?.queues.media.timedOut, 1);

    const multiRes = await fetch(`${baseUrl}/multi-account/automation/overview`);
    assert.equal(multiRes.status, 200);
    const multiJson = (await multiRes.json()) as MultiAccountAutomationSnapshot;
    assert.equal(multiJson.accounts.length >= 1, true);
    const defaultAcc = multiJson.accounts.find((a) => a.botId === 'default');
    assert.ok(defaultAcc?.queueStats);
    assert.equal(defaultAcc!.queueStats!.completed, 1);
    assert.equal(defaultAcc!.queueStats!.timedOut, 1);

    // Ensure non-empty diagnostic report renders real notes
    const reportRes = await fetch(`${baseUrl}/system/intelligence/report`);
    assert.equal(reportRes.status, 200);
    const reportJson = (await reportRes.json()) as { sanitizedNotes: string[] };
    assert.ok(reportJson.sanitizedNotes.some((n) => n.includes('Queues:')));
    assert.ok(reportJson.sanitizedNotes.some((n) => n.includes('Backpressure:')));
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await manager.shutdownAll();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
