import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import type { WAMessage, WASocket } from '@whiskeysockets/baileys';
import { startCuyaraServer } from '../server.ts';
import { ConfigManager } from './configManager.ts';
import {
  classifyCoreError,
  getActiveJobTraceContext,
  IncidentTraceStore,
  runWithJobTraceContext,
} from './incidentDiagnostics.ts';
import { sanitizeLogText, StructuredBotLogger } from './logger.ts';
import { MultiBotManager } from './multiBotManager.ts';
import { OpenPluginHost } from './openPluginHost.ts';
import { RuntimeIntelligenceService } from './runtimeIntelligence.ts';
import { sanitizeDiagnosticMessage } from './runtimeLifecycle.ts';
import { BoundedTaskQueue } from './runtimePerformance.ts';
import { CoreTelemetryBus } from './telemetryEventBus.ts';
import { TempDirectoryError, withTempWorkspace } from './tempDirectoryManager.ts';
import type {
  BotRuntimeInfo,
  IncidentOverviewSnapshot,
  JobTraceQuerySnapshot,
  JobTraceRecord,
  RuntimeIntelligenceSnapshot,
  RuntimeResourceMetrics,
  SystemOpsSummarySnapshot,
} from './types.ts';
import { WhatsAppBotRuntime } from './whatsappRuntime.ts';

const INITIAL_OS_TMP = os.tmpdir();

function makeTempDir(prefix: string): string {
  fs.mkdirSync(INITIAL_OS_TMP, { recursive: true });
  return fs.mkdtempSync(path.join(INITIAL_OS_TMP, prefix));
}

function withEnv(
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
  return Promise.resolve()
    .then(fn)
    .finally(() => {
      for (const key of Object.keys(patch)) {
        if (prev[key] === undefined) {
          delete process.env[key];
        } else {
          process.env[key] = prev[key];
        }
      }
    });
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

test('UIR-01: Error intelligence classifies all 11 categories, separates dispositions, and avoids guessing on insufficient evidence', () => {
  const netErr = Object.assign(new Error('socket hang up'), { code: 'ECONNRESET' });
  const cNet = classifyCoreError(netErr, { stage: 'HTTP_FETCH' });
  assert.equal(cNet.category, 'NETWORK_ERROR');
  assert.equal(cNet.disposition, 'TRANSIENT_RETRYABLE');
  assert.equal(cNet.retryable, true);

  const cWaDisc = classifyCoreError(new Error('Connection Closed'), {
    botDisconnected: true,
    stage: 'WHATSAPP_SEND',
  });
  assert.equal(cWaDisc.category, 'WHATSAPP_DISCONNECTED');
  assert.equal(cWaDisc.disposition, 'TRANSIENT_RETRYABLE');

  const baileysErr = Object.assign(new Error('PreKeyError: invalid prekey bundle'), {
    output: { statusCode: 500 },
  });
  const cBaileys = classifyCoreError(baileysErr, { subsystem: 'BAILEYS', stage: 'SIGNAL_DECRYPT' });
  assert.equal(cBaileys.category, 'BAILEYS_ERROR');
  assert.equal(cBaileys.errorCode, '500');

  const tmpErr = new TempDirectoryError('ERR_TEMP_DISK_FULL', 'Disk penuh saat menulis workspace', {
    causeCode: 'ENOSPC',
  });
  const cTmp = classifyCoreError(tmpErr, { stage: 'TEMP_WORKSPACE_WRITE' });
  assert.equal(cTmp.category, 'TEMP_STORAGE_ERROR');
  assert.equal(cTmp.disposition, 'OWNER_ACTION_REQUIRED');
  assert.equal(cTmp.ownerActionRequired, true);

  const cMedia = classifyCoreError(new Error('ffmpeg exited with code 1: invalid webp frame'), {
    stage: 'MEDIA_PROCESSING',
    subsystem: 'COMMAND_MEDIA',
  });
  assert.equal(cMedia.category, 'MEDIA_PROCESSING_ERROR');
  assert.equal(cMedia.disposition, 'PERMANENT');
  assert.equal(cMedia.permanent, true);

  const toErr = Object.assign(new Error('Operation timed out after 5000ms'), { name: 'TimeoutError' });
  const cTimeout = classifyCoreError(toErr, { stage: 'QUEUE_EXEC' });
  assert.equal(cTimeout.category, 'TIMEOUT');
  assert.equal(cTimeout.disposition, 'TRANSIENT_RETRYABLE');

  const abortErr = Object.assign(new Error('Task cancelled by runtime'), { name: 'AbortError' });
  const cAbort = classifyCoreError(abortErr, { intentionalCancel: true, stage: 'SHUTDOWN' });
  assert.equal(cAbort.category, 'ABORTED');
  assert.equal(cAbort.disposition, 'INTENTIONAL_CANCEL');
  assert.equal(cAbort.intentionalCancel, true);

  const memErr = Object.assign(new Error('JavaScript heap out of memory'), { code: 'ENOMEM' });
  const cRes = classifyCoreError(memErr, { stage: 'WORKER_POOL' });
  assert.equal(cRes.category, 'RESOURCE_LIMIT');
  assert.equal(cRes.disposition, 'OWNER_ACTION_REQUIRED');

  const authErr = Object.assign(new Error('API key invalid'), { statusCode: 401 });
  const cAuth = classifyCoreError(authErr, { stage: 'AI_PROVIDER_CALL' });
  assert.equal(cAuth.category, 'AUTHORIZATION_ERROR');
  assert.equal(cAuth.disposition, 'OWNER_ACTION_REQUIRED');

  const cPlugin = classifyCoreError(new Error('ReferenceError: foo is not defined'), {
    stage: 'PLUGIN_EXECUTION',
    subsystem: 'PLUGIN',
  });
  assert.equal(cPlugin.category, 'PLUGIN_ERROR');
  assert.equal(cPlugin.disposition, 'PERMANENT');

  const ambiguous = classifyCoreError(new Error('Unexpected failure code 42 in foo bar'), {
    stage: 'CUSTOM_STAGE',
  });
  assert.equal(ambiguous.category, 'UNKNOWN_ERROR');
  assert.equal(ambiguous.disposition, 'PERMANENT');
  assert.equal(ambiguous.stage, 'CUSTOM_STAGE');
});

test('UIR-02: Job correlation propagates traceId, distinct attemptId on retry, timeline, temp workspace, and plugin errors', async () => {
  const dir = makeTempDir('cuyara-uir02-');
  const prevTmpEnv = { TMPDIR: process.env.TMPDIR, TEMP: process.env.TEMP, TMP: process.env.TMP };
  const bus = new CoreTelemetryBus(dir);
  const traceStore = new IncidentTraceStore(dir, { telemetryBus: bus, maxTraces: 200 });

  try {
    const queue = new BoundedTaskQueue({
      name: 'uir02-worker',
      concurrency: 1,
      maxQueueSize: 10,
      yieldBeforeStart: true,
    });

    let attempts = 0;
    const seenContexts: Array<{ traceId: string; jobId: string; attemptId?: string }> = [];

    const result = await queue.enqueue(
      async () => {
        attempts += 1;
        const ctx = getActiveJobTraceContext();
        assert.ok(ctx, 'Active AsyncLocalStorage JobTraceContext must exist inside worker');
        seenContexts.push({
          traceId: ctx.traceId,
          jobId: ctx.jobId,
          attemptId: ctx.attemptId,
        });

        await withTempWorkspace(
          { feature: 'uir02-', tempRoot: path.join(dir, 'tmp'), botId: ctx.botId, jobId: ctx.jobId },
          async (ws) => {
            fs.writeFileSync(path.join(ws.path, 'probe.txt'), 'ok', 'utf8');
          }
        );

        if (attempts === 1) {
          throw Object.assign(new Error('Transient network reset'), { code: 'ECONNRESET' });
        }
        return 'ok-after-retry';
      },
      {
        traceStore,
        botId: 'bot-trace-1',
        botLabel: 'Bot Trace 1',
        jobType: 'COMMAND_MEDIA',
        jobKey: 'bot-trace-1:msg-42',
        stage: 'MEDIA_PIPELINE',
        maxRetries: 1,
        retryDelayMs: 15,
        maxJitterMs: 5,
      }
    );

    assert.equal(result, 'ok-after-retry');
    assert.equal(seenContexts.length, 2);
    assert.equal(seenContexts[0].traceId, seenContexts[1].traceId, 'Retry must share root traceId');
    assert.equal(seenContexts[0].jobId, seenContexts[1].jobId, 'Retry must share jobId');
    assert.notEqual(
      seenContexts[0].attemptId,
      seenContexts[1].attemptId,
      'Each retry attempt must have a distinct attemptId'
    );
    assert.match(String(seenContexts[0].attemptId), /#try-1$/);
    assert.match(String(seenContexts[1].attemptId), /#try-2$/);

    const stored = traceStore.getTraceById(seenContexts[0].traceId);
    assert.ok(stored);
    assert.equal(stored.finalStatus, 'COMPLETED');
    assert.equal(stored.retryCount, 1);
    assert.equal(stored.retryHistory.length, 1);
    assert.equal(stored.retryHistory[0].errorCategory, 'NETWORK_ERROR');
    assert.ok(stored.tempWorkspaces.length >= 1, 'Temp workspace must be linked to job trace');

    const eventTypes = stored.timeline.map((ev) => ev.eventType);
    assert.ok(eventTypes.includes('QUEUED'));
    assert.ok(eventTypes.includes('STARTED'));
    assert.ok(eventTypes.includes('RETRYING'));
    assert.ok(eventTypes.includes('COMPLETED'));

    // Also test OpenPluginHost integration inside trace context and terminal state preservation
    const pluginsDir = path.join(dir, 'plugins');
    const badPluginDir = path.join(pluginsDir, 'broken-trace-plugin');
    fs.mkdirSync(badPluginDir, { recursive: true });
    fs.writeFileSync(
      path.join(badPluginDir, 'manifest.json'),
      JSON.stringify({
        id: 'broken-trace-plugin',
        name: 'Broken Trace Plugin',
        version: '1.0.0',
        commands: ['boom'],
        permissions: ['commands:register'],
        entry: 'index.js',
      })
    );
    fs.writeFileSync(
      path.join(badPluginDir, 'index.js'),
      'export default function init(api) { api.registerCommand("boom", () => { throw new Error("plugin boom failure"); }); }'
    );
    const cfg = new ConfigManager(dir);
    const logger = new StructuredBotLogger(50);
    const pluginHost = new OpenPluginHost(dir, cfg, logger, pluginsDir, {
      telemetryBus: bus,
      botId: 'bot-trace-1',
    });
    await pluginHost.initializeAll();
    await pluginHost.approvePluginForOwner('broken-trace-plugin', { acceptUntrustedRisk: true });
    await pluginHost.setPluginEnabled('broken-trace-plugin', true);

    const pluginTrace = traceStore.createTrace({
      botId: 'bot-trace-1',
      jobType: 'PLUGIN_COMMAND',
      stage: 'PLUGIN_DISPATCH',
    });
    await runWithJobTraceContext(
      {
        traceId: pluginTrace.traceId,
        jobId: pluginTrace.jobId,
        botId: 'bot-trace-1',
        jobType: 'PLUGIN_COMMAND',
        stage: 'PLUGIN_DISPATCH',
        traceStore,
      },
      async () => {
        const res = await pluginHost.executeExternalCommand('boom', {
          argsText: '',
          senderName: 'Tester',
          remoteJid: '6281111111111@s.whatsapp.net',
          source: 'WHATSAPP',
          isOwner: true,
        });
        assert.equal(res.handled, true);
        assert.equal(res.ok, false);
        // Simulate outer handler calling completeTrace: must NOT overwrite FAILED status
        traceStore.completeTrace(pluginTrace.traceId, { stage: 'PLUGIN_COMPLETE' });
      }
    );

    const failedPluginTrace = traceStore.getTraceById(pluginTrace.traceId);
    assert.ok(failedPluginTrace);
    assert.equal(failedPluginTrace.finalStatus, 'FAILED');
    assert.equal(failedPluginTrace.errorClassification?.category, 'PLUGIN_ERROR');
  } finally {
    traceStore.dispose();
    if (prevTmpEnv.TMPDIR === undefined) delete process.env.TMPDIR;
    else process.env.TMPDIR = prevTmpEnv.TMPDIR;
    if (prevTmpEnv.TEMP === undefined) delete process.env.TEMP;
    else process.env.TEMP = prevTmpEnv.TEMP;
    if (prevTmpEnv.TMP === undefined) delete process.env.TMP;
    else process.env.TMP = prevTmpEnv.TMP;
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('UIR-03: Privacy redaction strips WA JIDs, raw phone numbers, API keys, pairing codes, QR payloads, and signed URL params while retention stays bounded', () => {
  const dir = makeTempDir('cuyara-uir03-');
  const traceStore = new IncidentTraceStore(dir, { maxTraces: 15 });
  try {
    const dirty = [
      'Failed sending to 6281234567890@s.whatsapp.net and group 1203630445566@g.us or 9988776655@lid',
      'Contact 081234567890 / +62 812-9876-5432 failed auth',
      'url=https://cdn.example.com/media.jpg?X-Amz-Signature=deadbeef&token=secretTok&expires=99999',
      'apiKey=AIzaSySecretDemo1234567890abcdef token=sk-proj-abc1234567890xyz pairingCode="1234-5678"',
      'qr=2@AbCdEfGhIjKlMnOpQrStUvWxYz,0123456789AbCdEfGhIjKl,AbCdEfGhIjKlMnOpQrSt',
    ].join(' | ');

    const diagClean = sanitizeDiagnosticMessage(dirty, 800);
    assert.equal(diagClean.includes('6281234567890'), false);
    assert.equal(diagClean.includes('1203630445566@g.us'), false);
    assert.equal(diagClean.includes('9988776655@lid'), false);
    assert.equal(diagClean.includes('081234567890'), false);
    assert.equal(diagClean.includes('9876-5432'), false);
    assert.equal(diagClean.includes('deadbeef'), false);
    assert.equal(diagClean.includes('secretTok'), false);
    assert.equal(diagClean.includes('AIzaSySecret'), false);
    assert.equal(diagClean.includes('sk-proj-abc'), false);
    assert.equal(diagClean.includes('1234-5678'), false);
    assert.equal(diagClean.includes('AbCdEfGhIjKlMnOpQrStUvWxYz'), false);

    const logClean = sanitizeLogText(
      'https://example.com/file?sig=secretSig&X-Goog-Signature=googSig&cyr_remote1234567890'
    );
    assert.equal(logClean.includes('secretSig'), false);
    assert.equal(logClean.includes('googSig'), false);
    assert.equal(logClean.includes('cyr_remote1234567890'), false);

    // Bounded retention check (> maxTraces)
    for (let i = 0; i < 30; i += 1) {
      const tr = traceStore.createTrace({
        botId: 'bot-retention',
        jobType: 'BACKGROUND',
        stage: 'TEST',
      });
      traceStore.failTrace(tr.traceId, new Error(dirty), { stage: 'EXEC' });
    }
    const q = traceStore.queryTraces({ limit: 200 });
    assert.equal(q.totalStored, 15, 'IncidentTraceStore must cap stored traces at maxTraces');
    assert.equal(
      q.traces.every((t) => !JSON.stringify(t).includes('6281234567890')),
      true
    );

    traceStore.saveToDisk();
    const reloaded = new IncidentTraceStore(dir, { maxTraces: 15 });
    assert.equal(reloaded.queryTraces({ limit: 50 }).totalStored, 15);
    reloaded.dispose();
  } finally {
    traceStore.dispose();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('UIR-04: RuntimeHealthDiagnosis transitions contextually across HEALTHY, HIGH_LOAD, DEGRADED, RECOVERING, and CRITICAL with telemetry', () => {
  const dir = makeTempDir('cuyara-uir04-');
  const bus = new CoreTelemetryBus(dir);
  let mockAccounts: Array<{ botId: string; enabled: boolean; info: BotRuntimeInfo }> = [
    {
      botId: 'default',
      enabled: true,
      info: {
        isMock: false,
        runtimeLabel: 'Node.js',
        runtimeEnvironment: 'NODE_BACKEND',
        sourceRepository: '',
        connectionState: 'CONNECTED',
        connectedPhone: null,
        connectedName: null,
        connectedJid: null,
        sessionExists: true,
        sessionDirectory: dir,
        lastQrData: null,
        lastPairingCode: null,
        lastUpdatedAtMs: Date.now(),
        lastError: null,
        stats: {
          storiesRead: 0,
          storiesLiked: 0,
          mediaDownloaded: 0,
          viewOnceCaptured: 0,
          callsRejected: 0,
          groupKicks: 0,
          storiesPosted: 0,
          messagesIn: 0,
          messagesOut: 0,
        },
      },
    },
    {
      botId: 'bot-2',
      enabled: true,
      info: {
        isMock: false,
        runtimeLabel: 'Node.js',
        runtimeEnvironment: 'NODE_BACKEND',
        sourceRepository: '',
        connectionState: 'CONNECTED',
        connectedPhone: null,
        connectedName: null,
        connectedJid: null,
        sessionExists: true,
        sessionDirectory: dir,
        lastQrData: null,
        lastPairingCode: null,
        lastUpdatedAtMs: Date.now(),
        lastError: null,
        stats: {
          storiesRead: 0,
          storiesLiked: 0,
          mediaDownloaded: 0,
          viewOnceCaptured: 0,
          callsRejected: 0,
          groupKicks: 0,
          storiesPosted: 0,
          messagesIn: 0,
          messagesOut: 0,
        },
      },
    },
  ];
  let simResources: Partial<RuntimeResourceMetrics> = {
    cpuPercent: 10,
    heapUsedMb: 50,
    heapTotalMb: 256,
    osFreeRamMb: 4096,
    osTotalRamMb: 8192,
    eventLoopLagMs: 4,
  };

  const intel = new RuntimeIntelligenceService(
    dir,
    {
      telemetryBus: bus,
      getAccountsSnapshot: () => mockAccounts,
      getPluginsSnapshots: () => [],
      getQueuesSnapshot: () => [
        {
          botId: 'default',
          botLabel: 'Default',
          enabled: true,
          connectionState: 'CONNECTED',
          queued: 0,
          active: 0,
          completed: 50,
          failed: 2,
          nonTimeoutFailed: 0,
          timedOut: 2,
          cancelled: 0,
          retried: 1,
          dropped: 0,
          deduplicated: 0,
          oldestPendingAgeMs: 0,
          avgWaitMs: 5,
          avgExecMs: 25,
          p95ExecMs: 40,
          backlogged: false,
          backloggedQueues: [],
          activeSockets: 1,
          attachedListeners: 1,
          lastFailureReason: null,
          queues: {
            story: {
              name: 'story',
              concurrency: 2,
              active: 0,
              pending: 0,
              priorityPending: 0,
              normalPending: 0,
              completed: 4,
              failed: 0,
              nonTimeoutFailed: 0,
              timedOut: 0,
              cancelled: 0,
              retried: 0,
              dropped: 0,
              deduplicated: 0,
              oldestPendingAgeMs: 0,
              avgQueueDelayMs: 5,
              maxQueueDelayMs: 10,
              avgExecMs: 20,
              p95ExecMs: 35,
              backlogged: false,
              lastFailureReason: null,
              lastFailureAtMs: null,
            },
            media: {
              name: 'media',
              concurrency: 1,
              active: 0,
              pending: 0,
              priorityPending: 0,
              normalPending: 0,
              completed: 42,
              failed: 2,
              nonTimeoutFailed: 0,
              timedOut: 2,
              cancelled: 0,
              retried: 1,
              dropped: 0,
              deduplicated: 0,
              oldestPendingAgeMs: 0,
              avgQueueDelayMs: 5,
              maxQueueDelayMs: 10,
              avgExecMs: 30,
              p95ExecMs: 40,
              backlogged: false,
              lastFailureReason: null,
              lastFailureAtMs: null,
            },
            background: {
              name: 'background',
              concurrency: 2,
              active: 0,
              pending: 0,
              priorityPending: 0,
              normalPending: 0,
              completed: 2,
              failed: 0,
              nonTimeoutFailed: 0,
              timedOut: 0,
              cancelled: 0,
              retried: 0,
              dropped: 0,
              deduplicated: 0,
              oldestPendingAgeMs: 0,
              avgQueueDelayMs: 5,
              maxQueueDelayMs: 10,
              avgExecMs: 20,
              p95ExecMs: 30,
              backlogged: false,
              lastFailureReason: null,
              lastFailureAtMs: null,
            },
            aiReply: {
              name: 'aiReply',
              concurrency: 2,
              active: 0,
              pending: 0,
              priorityPending: 0,
              normalPending: 0,
              completed: 2,
              failed: 0,
              nonTimeoutFailed: 0,
              timedOut: 0,
              cancelled: 0,
              retried: 0,
              dropped: 0,
              deduplicated: 0,
              oldestPendingAgeMs: 0,
              avgQueueDelayMs: 5,
              maxQueueDelayMs: 10,
              avgExecMs: 25,
              p95ExecMs: 35,
              backlogged: false,
              lastFailureReason: null,
              lastFailureAtMs: null,
            },
          },
        },
      ],
      reconnectWhatsAppAccounts: async () => ({ reconnectedIds: [], healthyIds: [], skippedIds: [] }),
      recoverPlugins: async () => ({ recoveredPluginIds: [], isolatedPluginIds: [] }),
      syncStateAndAutoResume: async () => ({ resumedIds: [] }),
    },
    { resourceOverrideForTests: () => simResources }
  );

  try {
    // Healthy baseline & verify nonTimeoutFailedTotal separation
    const healthy = intel.getSnapshot();
    assert.equal(healthy.diagnosis?.status, 'HEALTHY');
    assert.equal(healthy.queueSummary?.nonTimeoutFailedTotal, 0);
    assert.equal(healthy.queueSummary?.failureExcludingTimeoutRatePercent, 0);
    assert.ok((healthy.queueSummary?.timeoutRatePercent ?? 0) > 0);

    // HIGH_LOAD under elevated heap/backpressure
    simResources = { ...simResources, heapUsedMb: 190, heapTotalMb: 256 };
    const highLoad = intel.getSnapshot();
    assert.equal(highLoad.diagnosis?.status, 'HIGH_LOAD');
    assert.equal(highLoad.diagnosis?.previousStatus, 'HEALTHY');

    // RECOVERING when WhatsApp account is actively reconnecting
    simResources = { ...simResources, heapUsedMb: 50, heapTotalMb: 256 };
    mockAccounts = [
      {
        ...mockAccounts[0],
        info: { ...mockAccounts[0].info, connectionState: 'RECONNECTING' },
      },
      mockAccounts[1],
    ];
    const recovering = intel.getSnapshot();
    assert.equal(recovering.diagnosis?.status, 'RECOVERING');

    // DEGRADED when one account errors out while other stays connected
    mockAccounts = [
      {
        ...mockAccounts[0],
        info: { ...mockAccounts[0].info, connectionState: 'CONNECTED' },
      },
      {
        ...mockAccounts[1],
        info: { ...mockAccounts[1].info, connectionState: 'ERROR' },
      },
    ];
    const degraded = intel.getSnapshot();
    assert.equal(degraded.diagnosis?.status, 'DEGRADED');

    // CRITICAL when event loop + memory critical (and all accounts down)
    simResources = { ...simResources, osFreeRamMb: 200, osTotalRamMb: 8192, eventLoopLagMs: 420 };
    const critical = intel.getSnapshot();
    assert.equal(critical.diagnosis?.status, 'CRITICAL');

    const diagnosisEvents = bus
      .query({ source: 'WATCHDOG', limit: 30 })
      .events.filter((e) => e.eventType.startsWith('DIAGNOSIS_'));
    assert.ok(diagnosisEvents.length >= 3, 'Diagnosis transitions must emit watchdog telemetry');
  } finally {
    intel.dispose();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('UIR-05: Abortable retry sleep cancels immediately on AbortSignal and cross-epoch WA reconnect redeliveries dedup per bot', async () => {
  const dir = makeTempDir('cuyara-uir05-');
  const q = new BoundedTaskQueue({
    name: 'abort-retry-test',
    concurrency: 1,
    maxQueueSize: 5,
    yieldBeforeStart: true,
  });

  const startMs = Date.now();
  const p = q.enqueue(
    async () => {
      throw Object.assign(new Error('Network glitch'), { code: 'ECONNRESET' });
    },
    {
      maxRetries: 3,
      retryDelayMs: 5000, // huge backoff: must cancel immediately on drain!
      maxJitterMs: 10,
    }
  );
  await new Promise((r) => setTimeout(r, 40));
  await q.drain(10, { cancelRemainingOnTimeout: true }); // immediate abort of waiting retry sleep
  await assert.rejects(() => p);
  const elapsed = Date.now() - startMs;
  assert.ok(elapsed < 400, `Aborting during retry backoff must resolve immediately (${elapsed}ms)`);

  // Cross-epoch dedup on WhatsAppBotRuntime without cross-bot collision
  const mgr = new MultiBotManager(dir);
  try {
    const botB = await mgr.addBot({ id: 'bot-epoch-b', label: 'Bot Epoch B' });
    const rtA = mgr.getRuntime('default');
    const rtB = mgr.getRuntime(botB.id);
    rtA.updateConfig({ accessMode: 'PUBLIC' });
    rtB.updateConfig({ accessMode: 'PUBLIC' });

    const { sock: sockA, sentTexts: sentA } = createMockSocket('628111111111@s.whatsapp.net');
    const { sock: sockB, sentTexts: sentB } = createMockSocket('628222222222@s.whatsapp.net');

    const internalA = rtA as unknown as {
      socketEpoch: number;
      handleIncomingMessage: (s: WASocket, m: WAMessage) => Promise<void>;
    };
    const internalB = rtB as unknown as {
      handleIncomingMessage: (s: WASocket, m: WAMessage) => Promise<void>;
    };

    const sharedMsg: WAMessage = {
      key: { remoteJid: '628555000111@s.whatsapp.net', id: 'reconnect-replay-msg', fromMe: false },
      pushName: 'Tester',
      message: { conversation: '#ping' },
    };

    await internalA.handleIncomingMessage(sockA, sharedMsg);
    internalA.socketEpoch += 1; // Simulate socket reconnect epoch increment
    await internalA.handleIncomingMessage(sockA, sharedMsg);
    assert.equal(sentA.length, 1, 'Redelivery after socketEpoch change must dedup on same botId');

    // Same message ID on bot B must still run independently!
    await internalB.handleIncomingMessage(sockB, sharedMsg);
    assert.equal(sentB.length, 1, 'Same message ID on different botId must execute normally');
  } finally {
    await mgr.shutdownAll();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('UIR-06: Diagnostic, trace, and incident API endpoints enforce RBAC & bot-scoping and expose redacted trace details', async () => {
  const dir = makeTempDir('cuyara-uir06-');
  const localRpcToken = crypto.randomBytes(16).toString('hex');

  await withEnv(
    {
      CUYARA_ANDROID_LOCAL_RUNTIME: '1',
      CUYARA_LOCAL_OWNER_SECURITY: '1',
      CUYARA_REQUIRE_AUTH: 'true',
      CUYARA_LOCAL_RPC_TOKEN: localRpcToken,
      CUYARA_KEYSTORE_MASTER_KEY: crypto.randomBytes(32).toString('base64'),
    },
    async () => {
      const handle = await startCuyaraServer({
        port: 0,
        host: '127.0.0.1',
        storageDir: dir,
        skipViteMiddleware: true,
      });
      const hostBase = `http://127.0.0.1:${handle.port}`;
      const hostHdr = {
        'Content-Type': 'application/json',
        'x-cuyara-local-token': localRpcToken,
      };

      try {
        const bootRes = await fetch(`${hostBase}/api/auth/bootstrap-admin`, {
          method: 'POST',
          headers: hostHdr,
          body: JSON.stringify({
            username: 'admin.uir',
            displayName: 'Admin UIR',
            password: 'AdminPassword#2026',
          }),
        });
        assert.equal(bootRes.status, 200);
        const bootJson = (await bootRes.json()) as { token: string; user: { id: string } };

        const setupRes = await fetch(`${hostBase}/api/security/owner/setup`, {
          method: 'POST',
          headers: { ...hostHdr, Authorization: `Bearer ${bootJson.token}` },
          body: JSON.stringify({ displayName: 'Owner UIR', pin: '135790' }),
        });
        assert.equal(setupRes.status, 200);
        const setupJson = (await setupRes.json()) as { ownerToken: string; reauthToken: string };

        const ownerHeaders = {
          ...hostHdr,
          Authorization: `Bearer ${bootJson.token}`,
          'x-cuyara-owner-token': setupJson.ownerToken,
          'x-cuyara-owner-reauth': setupJson.reauthToken,
        };

        const addBotB = await fetch(`${hostBase}/api/bots`, {
          method: 'POST',
          headers: ownerHeaders,
          body: JSON.stringify({ id: 'bot-scoped-b', label: 'Bot Scoped B' }),
        });
        assert.equal(addBotB.status, 200);

        // Seed traces for default and bot-scoped-b containing sensitive JID/key in error
        const traceStore = handle.multiBotManager.getIncidentTraceStore();
        const trDefault = traceStore.createTrace({
          botId: 'default',
          jobType: 'COMMAND_MEDIA',
          jobKey: 'default:job-1',
          stage: 'MEDIA_CONVERT',
        });
        traceStore.failTrace(
          trDefault.traceId,
          new Error('ffmpeg failed for 628111222333@s.whatsapp.net key=AIzaSecretDemo1234567890'),
          { stage: 'MEDIA_CONVERT', subsystem: 'COMMAND_MEDIA' }
        );

        const trBotB = traceStore.createTrace({
          botId: 'bot-scoped-b',
          jobType: 'STORY_WATCHER',
          jobKey: 'bot-scoped-b:story-1',
          stage: 'STORY_DOWNLOAD',
        });
        traceStore.completeTrace(trBotB.traceId, { stage: 'STORY_COMPLETE', durationMs: 42 });

        // Issue LAN token scoped ONLY to bot-scoped-b
        const lanTokenRes = await fetch(`${hostBase}/api/dashboard/lan/tokens`, {
          method: 'POST',
          headers: ownerHeaders,
          body: JSON.stringify({
            label: 'Operator Bot B',
            scope: 'OPERATOR',
            botId: 'bot-scoped-b',
            autoStart: true,
          }),
        });
        assert.equal(lanTokenRes.status, 200);
        const lanToken = ((await lanTokenRes.json()) as { token: string }).token;
        const lanBase = `http://127.0.0.1:${handle.lanDashboard.getStatus().port}`;
        const lanHdr = {
          'x-cuyara-dashboard-token': lanToken,
          'x-cuyara-owner-token': setupJson.ownerToken,
          Authorization: `Bearer ${bootJson.token}`,
        };

        // 1. Admin on host sees both traces + diagnosis on ops-summary + redacted failure detail
        const adminOpsRes = await fetch(`${hostBase}/api/system/ops-summary`, { headers: ownerHeaders });
        assert.equal(adminOpsRes.status, 200);
        const adminOpsJson = (await adminOpsRes.json()) as SystemOpsSummarySnapshot;
        assert.ok(adminOpsJson.diagnosis?.status);

        const adminTracesRes = await fetch(`${hostBase}/api/system/traces`, { headers: ownerHeaders });
        assert.equal(adminTracesRes.status, 200);
        const adminTracesJson = (await adminTracesRes.json()) as JobTraceQuerySnapshot;
        assert.ok(adminTracesJson.traces.some((t) => t.traceId === trDefault.traceId));
        assert.ok(adminTracesJson.traces.some((t) => t.traceId === trBotB.traceId));

        const detailRes = await fetch(`${hostBase}/api/system/traces/${trDefault.traceId}`, {
          headers: ownerHeaders,
        });
        assert.equal(detailRes.status, 200);
        const detailJson = (await detailRes.json()) as { trace: JobTraceRecord };
        assert.equal(detailJson.trace.errorClassification?.category, 'MEDIA_PROCESSING_ERROR');
        assert.equal(
          JSON.stringify(detailJson.trace).includes('628111222333'),
          false,
          'Trace response must redact JIDs and phone numbers'
        );
        assert.equal(
          JSON.stringify(detailJson.trace).includes('AIzaSecretDemo'),
          false,
          'Trace response must redact API keys'
        );

        // 2. Scoped LAN token CANNOT query default bot traces or fetch default traceId by ID (403)
        const crossTraces = await fetch(`${lanBase}/api/system/traces?botId=default`, {
          headers: lanHdr,
        });
        assert.equal(crossTraces.status, 403);

        const crossTraceById = await fetch(`${lanBase}/api/system/traces/${trDefault.traceId}`, {
          headers: lanHdr,
        });
        assert.equal(crossTraceById.status, 403);

        // 3. Scoped LAN token CAN fetch its own bot trace & scoped intelligence/incidents
        const ownTraces = await fetch(`${lanBase}/api/system/traces`, { headers: lanHdr });
        assert.equal(ownTraces.status, 200);
        const ownTracesJson = (await ownTraces.json()) as JobTraceQuerySnapshot;
        assert.equal(ownTracesJson.traces.every((t) => t.botId === 'bot-scoped-b'), true);

        const ownIntel = await fetch(`${lanBase}/api/system/intelligence`, { headers: lanHdr });
        assert.equal(ownIntel.status, 200);
        const ownIntelJson = (await ownIntel.json()) as RuntimeIntelligenceSnapshot;
        assert.equal(
          ownIntelJson.queueSummary?.perAccount.every((a) => a.botId === 'bot-scoped-b'),
          true
        );

        const ownIncidents = await fetch(`${lanBase}/api/system/incidents/overview`, {
          headers: lanHdr,
        });
        assert.equal(ownIncidents.status, 200);
        const ownIncJson = (await ownIncidents.json()) as IncidentOverviewSnapshot;
        assert.equal(ownIncJson.recentFailedCount, 0);

        // 4. Unknown traceId returns 404
        const missingRes = await fetch(`${hostBase}/api/system/traces/trc_does_not_exist`, {
          headers: ownerHeaders,
        });
        assert.equal(missingRes.status, 404);
      } finally {
        await handle.close();
      }
    }
  );
  fs.rmSync(dir, { recursive: true, force: true });
});
