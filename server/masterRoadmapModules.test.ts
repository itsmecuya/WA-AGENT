import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { AutomationEngine } from './automationEngine.ts';
import { ConfigManager } from './configManager.ts';
import { ForwardingRouter } from './forwardingRouter.ts';
import { StructuredBotLogger } from './logger.ts';
import { OpenPluginHost } from './openPluginHost.ts';
import { RuntimeIntelligenceService } from './runtimeIntelligence.ts';
import { CoreTelemetryBus } from './telemetryEventBus.ts';
import { validateWorkflowDraft } from './whatsappRuntime.ts';
import { startCuyaraServer } from '../server.ts';
import type { BotActivityStats, BotRuntimeInfo } from './types.ts';

function makeTempDir(prefix: string): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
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

function makeEmptyStats(): BotActivityStats {
  return {
    storiesRead: 0,
    storiesLiked: 0,
    mediaDownloaded: 0,
    viewOnceCaptured: 0,
    callsRejected: 0,
    groupKicks: 0,
    storiesPosted: 0,
    messagesIn: 0,
    messagesOut: 0,
    autoRepliesSent: 0,
    workflowsExecuted: 0,
    webhooksDispatched: 0,
  };
}

function makeMockBotInfo(botId: string, state: BotRuntimeInfo['connectionState']): BotRuntimeInfo {
  return {
    botId,
    botLabel: botId,
    botEnabled: true,
    isMock: false,
    runtimeLabel: 'Test Runtime',
    sourceRepository: 'itsmecuya/SC-CUYARA-Core',
    connectionState: state,
    runtimeState: state === 'CONNECTED' ? 'RUNNING' : 'RECONNECTING',
    connectedPhone: null,
    connectedName: null,
    connectedJid: null,
    sessionExists: true,
    sessionDirectory: '/tmp/session',
    lastQrData: null,
    lastPairingCode: null,
    lastUpdatedAtMs: Date.now(),
    lastError: null,
    stats: makeEmptyStats(),
  };
}

test('CORE-INTELLIGENCE-01: CoreTelemetryBus redacts secrets & RuntimeIntelligence isolates crash-loop per account', () => {
  const dir = makeTempDir('cuyara-intel-');
  try {
    const bus = new CoreTelemetryBus(dir);
    const emitted = bus.emit({
      source: 'WATCHDOG',
      category: 'SECURITY',
      eventType: 'SECRET_CHECK',
      severity: 'WARN',
      botId: 'bot-a',
      message: 'Failed with AIzaSyDummySecretToken1234567890 and pin=654321 Bearer tok_abc12345',
      metadata: {
        apiKey: 'sk-live-secret-987654321',
        token: 'cyd_secret_token_xyz',
        safeNote: 'diagnostics-only',
      },
    });
    assert.ok(emitted);
    assert.equal(emitted.message.includes('AIzaSyDummySecretToken'), false);
    assert.equal(emitted.message.includes('654321'), false);
    assert.equal((emitted.metadata as Record<string, unknown>).apiKey, '[REDACTED]');
    assert.equal((emitted.metadata as Record<string, unknown>).token, '[REDACTED]');
    assert.equal((emitted.metadata as Record<string, unknown>).safeNote, 'diagnostics-only');

    const queried = bus.query({ botId: 'bot-a', source: 'WATCHDOG', limit: 10 });
    assert.equal(queried.events.length, 1);

    const intel = new RuntimeIntelligenceService(
      dir,
      {
        telemetryBus: bus,
        getAccountsSnapshot: () => [
          { botId: 'bot-a', enabled: true, info: makeMockBotInfo('bot-a', 'CONNECTING') },
          { botId: 'bot-b', enabled: true, info: makeMockBotInfo('bot-b', 'CONNECTED') },
        ],
        getPluginsSnapshots: () => [],
        reconnectWhatsAppAccounts: async () => ({
          reconnectedIds: [],
          healthyIds: [],
          skippedIds: [],
        }),
        recoverPlugins: async () => ({
          recoveredPluginIds: [],
          isolatedPluginIds: [],
        }),
        syncStateAndAutoResume: async () => ({ resumedIds: [] }),
      },
      { maxAttemptsInWindow: 3, windowMs: 60_000, baseBackoffMs: 250, maxBackoffMs: 1000 }
    );

    try {
      for (let i = 0; i < 3; i += 1) {
        intel.recordIncident({
          subsystem: 'WHATSAPP',
          botId: 'bot-a',
          message: `Disconnect AIzaSySecretKey1234567890 #${i + 1}`,
          countTowardCrashLoop: true,
        });
      }

      const snap1 = intel.getSnapshot();
      assert.equal(snap1.accountIsolation['bot-a']?.locked, true);
      assert.equal(snap1.accountIsolation['bot-b']?.locked ?? false, false);
      assert.equal(snap1.crashLoopProtection.locked, false);

      // Override only bot-a
      const snap2 = intel.manualOverrideCrashLoop('Cleared by test', 'bot-a');
      assert.equal(snap2.accountIsolation['bot-a']?.locked, false);
      assert.equal(snap2.accountIsolation['bot-a']?.backoffAttempt, 0);

      const report = intel.buildSanitizedDiagnosticReport();
      assert.equal(report.excludesCredentials, true);
      const serialized = JSON.stringify(report);
      assert.equal(serialized.includes('AIzaSySecretKey1234567890'), false);
    } finally {
      intel.dispose();
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('CORE-AUTOMATION-INTELLIGENCE-01: Conditional branching (ELSE-IF / ELSE), priority queue, retry recovery, & import/export', async () => {
  const dir = makeTempDir('cuyara-auto-');
  try {
    const logger = new StructuredBotLogger();
    const cfg = new ConfigManager(dir);
    const telemetryBus = new CoreTelemetryBus(dir);
    const executionOrder: string[] = [];
    let failFirstTime = true;
    let stats = makeEmptyStats();

    const engine = new AutomationEngine(dir, cfg, logger, {
      patchStats: (updater) => {
        stats = updater(stats);
      },
      rememberSentId: () => {},
      isPluginActive: () => true,
      telemetryBus,
      executePlugin: async (pluginTarget) => {
        executionOrder.push(pluginTarget);
        if (pluginTarget === 'flaky-op' && failFirstTime) {
          failFirstTime = false;
          throw new Error('Simulated transient failure');
        }
      },
    });

    // Lower priority workflow (priority 10)
    engine.upsertWorkflow({
      name: 'Low Priority Branching',
      description: 'Test branching workflow',
      enabled: true,
      trigger: 'KEYWORD_MATCH',
      conditionLogic: 'ALL',
      conditions: [{ field: 'keyword', operator: 'contains', value: 'vip-only' }],
      branches: [
        {
          id: 'br_silver',
          label: 'Silver Member',
          conditionLogic: 'ANY',
          conditions: [
            { field: 'keyword', operator: 'contains', value: 'silver' },
            { field: 'keyword', operator: 'contains', value: 'promo' },
          ],
          actions: [{ type: 'RUN_PLUGIN', pluginId: 'silver-branch' }],
        },
      ],
      elseActions: [{ type: 'RUN_PLUGIN', pluginId: 'else-fallback' }],
      actions: [{ type: 'RUN_PLUGIN', pluginId: 'vip-then' }],
      priority: 10,
      maxRetries: 0,
      retryDelayMs: 50,
      timeoutMs: 3000,
    });

    // Higher priority workflow (priority 90) with retry
    engine.upsertWorkflow({
      name: 'High Priority Flaky Recovery',
      description: 'Test retry recovery workflow',
      enabled: true,
      trigger: 'KEYWORD_MATCH',
      conditionLogic: 'ALL',
      conditions: [{ field: 'keyword', operator: 'contains', value: 'promo' }],
      actions: [{ type: 'RUN_PLUGIN', pluginId: 'flaky-op' }],
      priority: 90,
      maxRetries: 1,
      retryDelayMs: 50,
      timeoutMs: 3000,
    });

    // Matches High Priority (retry succeeds) AND Silver ELSE-IF branch on Low Priority
    const triggeredCount = await engine.handleTrigger(null, {
      trigger: 'KEYWORD_MATCH',
      messageText: 'info promo silver hari ini',
      senderDigits: '628123456789',
      senderName: 'Budi',
    });
    assert.equal(triggeredCount, 2);
    // Priority 90 runs before Priority 10; flaky-op runs twice (fail + retry success) then silver-branch
    assert.deepEqual(executionOrder, ['flaky-op', 'flaky-op', 'silver-branch']);

    // Now test ELSE branch when neither primary nor ELSE-IF matches on Low Priority
    executionOrder.length = 0;
    await engine.handleTrigger(null, {
      trigger: 'KEYWORD_MATCH',
      messageText: 'pesan biasa tanpa kata kunci khusus',
      senderDigits: '628123456789',
    });
    assert.deepEqual(executionOrder, ['else-fallback']);

    // Export and REPLACE import
    const bundle = engine.exportWorkflows();
    assert.equal(bundle.workflows.length, 2);

    const lowOnlyBundle = {
      ...bundle,
      workflows: bundle.workflows.filter((w) => w.name === 'Low Priority Branching'),
    };
    const importedRes = engine.importWorkflows(lowOnlyBundle, 'REPLACE');
    assert.equal(importedRes.importedCount, 1);
    assert.equal(importedRes.snapshot.workflows.length, 1);
    assert.equal(importedRes.snapshot.workflows[0].branches?.length, 1);
    assert.equal(importedRes.snapshot.workflows[0].elseActions?.length, 1);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('CORE-WHATSAPP-INTELLIGENCE-01: Multi-destination forwarding dedupes targets & tracks delivery counters', () => {
  const dir = makeTempDir('cuyara-fwd-');
  try {
    const logger = new StructuredBotLogger();
    const cfg = new ConfigManager(dir);
    const router = new ForwardingRouter(dir, cfg, logger);

    router.upsertRule({
      scope: 'CONTACT',
      key: '628111222333',
      mode: 'NUMBER',
      targetJid: '628999000111@s.whatsapp.net',
      extraTargets: [
        { mode: 'GROUP', targetJid: '120363012345678901@g.us', label: 'Ops Group' },
        { mode: 'NUMBER', targetJid: '628999000111@s.whatsapp.net', label: 'Dup' },
      ],
      enabled: true,
    });

    const destinations = router.resolveDestinations(null, { contactDigits: '628111222333' });
    assert.equal(destinations.length, 2);
    assert.equal(destinations[0].jid, '628999000111@s.whatsapp.net');
    assert.equal(destinations[1].jid, '120363012345678901@g.us');

    assert.equal(router.checkAndMarkDedup('msg_1:dest_1'), true);
    assert.equal(router.checkAndMarkDedup('msg_1:dest_1'), false);

    router.recordDelivery({
      sourcePlugin: 'auto-forward',
      category: 'PRIVATE_MESSAGE',
      senderLabel: '628111222333',
      targetMode: 'NUMBER',
      targetJid: '628999000111@s.whatsapp.net',
      status: 'DELIVERED',
      detail: 'Test ok',
    });
    router.recordDelivery({
      sourcePlugin: 'auto-forward',
      category: 'PRIVATE_MESSAGE',
      senderLabel: '628111222333',
      targetMode: 'GROUP',
      targetJid: '120363012345678901@g.us',
      status: 'FAILED',
      detail: 'Test fail',
    });

    const snap = router.getSnapshot();
    assert.equal(snap.deliveredCount, 1);
    assert.equal(snap.failedCount, 1);
    assert.equal(snap.dedupSuppressedCount, 1);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('CORE-PLUGIN-SECURITY-01: Sandbox fail-closed permissions, timeout telemetry, compatibility, & config rollback', async () => {
  const dir = makeTempDir('cuyara-plugin-');
  const pluginsDir = path.join(dir, 'plugins');
  fs.mkdirSync(pluginsDir, { recursive: true });

  try {
    const cfg = new ConfigManager(dir);
    const logger = new StructuredBotLogger();
    const telemetryBus = new CoreTelemetryBus(dir);

    // 1. Plugin with empty permissions [] -> fail-closed when calling registerCommand
    const noPermDir = path.join(pluginsDir, 'no-perm-test');
    fs.mkdirSync(noPermDir, { recursive: true });
    fs.writeFileSync(
      path.join(noPermDir, 'manifest.json'),
      JSON.stringify({
        id: 'no-perm-test',
        name: 'No Perm Plugin',
        version: '1.0.0',
        minCuyaraVersion: '1.0.0',
        commands: ['noperm'],
        permissions: [],
        entry: 'index.js',
      })
    );
    fs.writeFileSync(
      path.join(noPermDir, 'index.js'),
      `export default function initPlugin(api) { api.registerCommand('noperm', () => 'ok'); }\n`
    );

    // 2. Plugin with valid permission that intentionally times out (executionTimeoutMs: 250)
    const slowDir = path.join(pluginsDir, 'slow-timeout-test');
    fs.mkdirSync(slowDir, { recursive: true });
    fs.writeFileSync(
      path.join(slowDir, 'manifest.json'),
      JSON.stringify({
        id: 'slow-timeout-test',
        name: 'Slow Timeout Plugin',
        version: '1.0.0',
        minCuyaraVersion: '1.0.0',
        commands: ['slowop'],
        permissions: ['commands:register'],
        entry: 'index.js',
      })
    );
    fs.writeFileSync(
      path.join(slowDir, 'config.json'),
      JSON.stringify({ executionTimeoutMs: 250, label: 'initial' })
    );
    fs.writeFileSync(
      path.join(slowDir, 'index.js'),
      `export default function initPlugin(api) {
        api.registerCommand('slowop', async () => {
          await new Promise((r) => setTimeout(r, 900));
          return 'done';
        });
      }\n`
    );

    const host = new OpenPluginHost(dir, cfg, logger, pluginsDir, { telemetryBus });
    await host.initializeAll();

    // Before Owner approval, both unverified external plugins MUST fail closed as UNTRUSTED
    const unapprovedSnap = host.getSnapshot();
    const unapprovedNoPerm = unapprovedSnap.plugins.find((p) => p.id === 'no-perm-test');
    const unapprovedSlow = unapprovedSnap.plugins.find((p) => p.id === 'slow-timeout-test');
    assert.equal(unapprovedNoPerm?.trustLevel, 'UNTRUSTED');
    assert.equal(unapprovedNoPerm?.status, 'ERROR');
    assert.equal(unapprovedSlow?.trustLevel, 'UNTRUSTED');
    assert.equal(unapprovedSlow?.status, 'ERROR');
    assert.equal(host.hasRegisteredCommand('slowop'), false);

    // Explicitly reject bulk enable or setPluginEnabled on UNTRUSTED plugins
    await assert.rejects(() => host.setPluginEnabled('slow-timeout-test', true), /UNTRUSTED/i);
    await host.bulkSetEnabled(true);
    assert.equal(
      host.getSnapshot().plugins.find((p) => p.id === 'slow-timeout-test')?.trustLevel,
      'UNTRUSTED'
    );

    // Owner explicitly reviews & approves both plugins
    await host.approvePluginForOwner('no-perm-test', { acceptUntrustedRisk: true });
    await host.approvePluginForOwner('slow-timeout-test', { acceptUntrustedRisk: true });

    const snapBefore = host.getSnapshot();
    const noPermRec = snapBefore.plugins.find((p) => p.id === 'no-perm-test');
    assert.ok(noPermRec);
    assert.equal(noPermRec.trustLevel, 'OWNER_APPROVED');
    assert.equal(noPermRec.status, 'ERROR');
    assert.equal(noPermRec.compatibilityOk, false);
    assert.match(String(noPermRec.lastError), /commands:register/i);

    const slowRec = snapBefore.plugins.find((p) => p.id === 'slow-timeout-test');
    assert.ok(slowRec);
    assert.equal(slowRec.trustLevel, 'OWNER_APPROVED');
    assert.equal(slowRec.status, 'ACTIVE');
    assert.equal(slowRec.compatibilityOk, true);

    // Trigger timeout
    const timeoutRes = await host.executeExternalCommand('slowop', {
      source: 'DASHBOARD',
      isOwner: true,
      senderName: 'Owner',
      remoteJid: '628111111111@s.whatsapp.net',
      argsText: '',
    });
    assert.equal(timeoutRes.handled, true);
    assert.equal(timeoutRes.ok, false);
    assert.match(String(timeoutRes.output), /PLUGIN_TIMEOUT/i);

    const snapAfterTimeout = host.getSnapshot();
    const slowRecAfter = snapAfterTimeout.plugins.find((p) => p.id === 'slow-timeout-test');
    assert.equal(slowRecAfter?.timeoutCount, 1);

    // File tampering after Owner approval immediately invalidates SHA-256 trust -> fail-closed UNTRUSTED
    fs.appendFileSync(path.join(slowDir, 'index.js'), '\n// tampered post-approval\n');
    await host.initializeAll();
    const tamperedRec = host.getSnapshot().plugins.find((p) => p.id === 'slow-timeout-test');
    assert.equal(tamperedRec?.trustLevel, 'UNTRUSTED');
    assert.equal(tamperedRec?.status, 'ERROR');
    assert.equal(host.hasRegisteredCommand('slowop'), false);

    // Re-approve after restoring original content or current content, then verify config rollback
    await host.approvePluginForOwner('slow-timeout-test', { acceptUntrustedRisk: true });
    const manualSnap = host.createConfigBackup('slow-timeout-test', 'Before test edit');
    await host.updatePluginConfig('slow-timeout-test', { label: 'mutated' });
    const mutatedSnap = host.getSnapshot().plugins.find((p) => p.id === 'slow-timeout-test');
    assert.equal(mutatedSnap?.config.label, 'mutated');

    const rolledBack = await host.rollbackPluginConfig(manualSnap.id);
    const restoredPlugin = rolledBack.plugins.find((p) => p.id === 'slow-timeout-test');
    assert.equal(restoredPlugin?.config.label, 'initial');

    // Wildcard permissions ('*' / 'all') MUST never grant capability access
    await assert.rejects(
      () =>
        host.installCustomPlugin({
          id: 'wildcard-denied',
          name: 'Wildcard Denied',
          permissions: ['*'],
          commands: ['wild'],
          code: `export default function initPlugin(api){ api.registerCommand('wild', () => 'nope'); }`,
          acceptUntrustedRisk: true,
        }),
      /Wildcard permission/i
    );

    // Revoking Owner approval returns plugin immediately to UNTRUSTED fail-closed
    await host.revokePluginApproval('slow-timeout-test');
    const revokedRec = host.getSnapshot().plugins.find((p) => p.id === 'slow-timeout-test');
    assert.equal(revokedRec?.trustLevel, 'UNTRUSTED');
    assert.equal(revokedRec?.status, 'ERROR');
    assert.equal(host.hasRegisteredCommand('slowop'), false);

    const pluginEvents = telemetryBus.query({ source: 'PLUGIN', limit: 30 }).events;
    assert.ok(pluginEvents.some((e) => e.eventType === 'PLUGIN_PERMISSION_DENIED'));
    assert.ok(pluginEvents.some((e) => e.eventType === 'PLUGIN_UNTRUSTED_BLOCKED'));
    assert.ok(pluginEvents.some((e) => e.eventType === 'PLUGIN_TRUST_REVOKED'));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('CORE-REMOTE-CONTROL-01 & CORE-AI-ASSISTANT-01: LAN scopes, pairing lifecycle, & workflow draft validation', async () => {
  // Unit validation for AI Workflow Draft Safety Gate
  const invalidDraft = validateWorkflowDraft(
    {
      name: 'Risky Draft',
      trigger: 'INVALID_TRIGGER_XYZ',
      actions: [
        { type: 'CALL_WEBHOOK', target: 'https://example.com/hook' },
      ],
    },
    'kirim webhook'
  );
  assert.equal(invalidDraft.validationOk, false);
  assert.equal(invalidDraft.workflow.trigger, 'KEYWORD_MATCH');
  assert.equal(invalidDraft.workflow.enabled, false);
  assert.equal(invalidDraft.requiresApproval, true);
  assert.ok(invalidDraft.riskyActions.includes('CALL_WEBHOOK'));

  const validDraft = validateWorkflowDraft(
    {
      name: 'Valid Greeting',
      trigger: 'KEYWORD_MATCH',
      conditionLogic: 'ALL',
      conditions: [{ field: 'keyword', operator: 'contains', value: 'halo' }],
      actions: [{ type: 'SEND_MESSAGE', template: 'Halo {pengirim}' }],
    },
    'balas halo'
  );
  assert.equal(validDraft.validationOk, true);
  assert.equal(validDraft.workflow.enabled, false);
  assert.equal(validDraft.requiresApproval, true);

  // E2E LAN Scope + Device Pairing + AI workflow-draft input guard
  const dir = makeTempDir('cuyara-remote-e2e-');
  const localRpcToken = crypto.randomBytes(16).toString('hex');
  await withEnv(
    {
      CUYARA_ANDROID_LOCAL_RUNTIME: '1',
      CUYARA_LOCAL_OWNER_SECURITY: '1',
      CUYARA_REQUIRE_AUTH: 'false',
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
      const hostHeaders = {
        'Content-Type': 'application/json',
        'x-cuyara-local-token': localRpcToken,
      };

      try {
        // Setup owner + reauth on host
        const setupRes = await fetch(`${hostBase}/api/security/owner/setup`, {
          method: 'POST',
          headers: hostHeaders,
          body: JSON.stringify({ displayName: 'Owner', pin: '654321' }),
        });
        assert.equal(setupRes.status, 200);
        const setupJson = (await setupRes.json()) as { ownerToken: string; reauthToken: string };

        // Start LAN dashboard
        await handle.lanDashboard.start();
        const lanStatus = handle.lanDashboard.getStatus();
        assert.equal(lanStatus.running, true);
        const lanBase = `http://127.0.0.1:${lanStatus.port}`;

        // Issue READ_ONLY LAN token via Owner API
        const issueRes = await fetch(`${hostBase}/api/dashboard/lan/tokens`, {
          method: 'POST',
          headers: {
            ...hostHeaders,
            'x-cuyara-owner-token': setupJson.ownerToken,
            'x-cuyara-owner-reauth': setupJson.reauthToken,
          },
          body: JSON.stringify({ label: 'Tablet Monitor', scope: 'READ_ONLY' }),
        });
        assert.equal(issueRes.status, 200);
        const issued = (await issueRes.json()) as { token: string; record: { scope: string } };
        assert.equal(issued.record.scope, 'READ_ONLY');

        // READ_ONLY token without Owner PIN token must be rejected (401 OWNER_LOCKED)
        const roLocked = await fetch(`${lanBase}/api/bots`, {
          headers: { 'x-cuyara-dashboard-token': issued.token },
        });
        assert.equal(roLocked.status, 401);
        const roLockedBody = (await roLocked.json()) as { code?: string };
        assert.equal(roLockedBody.code, 'OWNER_LOCKED');

        // READ_ONLY token WITH Owner session token can GET /api/bots
        const roRead = await fetch(`${lanBase}/api/bots`, {
          headers: {
            'x-cuyara-dashboard-token': issued.token,
            'x-cuyara-owner-token': setupJson.ownerToken,
          },
        });
        assert.equal(roRead.status, 200);

        // READ_ONLY token is blocked (403 LAN_SCOPE_FORBIDDEN) on OPERATOR mutation route
        const roMutate = await fetch(`${lanBase}/api/bots/active`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-cuyara-dashboard-token': issued.token,
            'x-cuyara-owner-token': setupJson.ownerToken,
          },
          body: JSON.stringify({ botId: 'default' }),
        });
        assert.equal(roMutate.status, 403);
        const roMutateBody = (await roMutate.json()) as { code?: string };
        assert.equal(roMutateBody.code, 'LAN_SCOPE_FORBIDDEN');

        // Create Device Pairing Challenge (OPERATOR) -> Claim on LAN -> Use token -> Revoke
        const pairCreateRes = await fetch(`${hostBase}/api/dashboard/lan/pairings`, {
          method: 'POST',
          headers: {
            ...hostHeaders,
            'x-cuyara-owner-token': setupJson.ownerToken,
            'x-cuyara-owner-reauth': setupJson.reauthToken,
          },
          body: JSON.stringify({ deviceLabel: 'Laptop Ops', scope: 'OPERATOR' }),
        });
        assert.equal(pairCreateRes.status, 200);
        const pairCreated = (await pairCreateRes.json()) as {
          pairing: { pairingId: string; pairingCode: string; scope: string };
        };
        assert.match(pairCreated.pairing.pairingCode, /^[A-Z0-9]{6}$/);

        const claimRes = await fetch(`${lanBase}/api/dashboard/lan/pairings/claim`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            pairingCode: pairCreated.pairing.pairingCode,
            deviceLabel: 'Laptop Ops Browser',
          }),
        });
        assert.equal(claimRes.status, 200);
        const claimed = (await claimRes.json()) as { token: string; record: { scope: string } };
        assert.equal(claimed.record.scope, 'OPERATOR');

        // Paired OPERATOR token WITH Owner session can read system telemetry
        const opTelemetry = await fetch(`${lanBase}/api/system/telemetry`, {
          headers: {
            'x-cuyara-dashboard-token': claimed.token,
            'x-cuyara-owner-token': setupJson.ownerToken,
          },
        });
        assert.equal(opTelemetry.status, 200);

        // Audit logs recorded LAN activity
        const auditRes = await fetch(`${hostBase}/api/dashboard/lan/audit?limit=15`, {
          headers: { ...hostHeaders, 'x-cuyara-owner-token': setupJson.ownerToken },
        });
        assert.equal(auditRes.status, 200);
        const auditJson = (await auditRes.json()) as { auditLogs: Array<{ path: string }> };
        assert.ok(auditJson.auditLogs.length >= 2);

        // Revoke pairing & verify paired token returns 401
        const revokePairRes = await fetch(
          `${hostBase}/api/dashboard/lan/pairings/${encodeURIComponent(pairCreated.pairing.pairingId)}`,
          {
            method: 'DELETE',
            headers: {
              ...hostHeaders,
              'x-cuyara-owner-token': setupJson.ownerToken,
              'x-cuyara-owner-reauth': setupJson.reauthToken,
            },
          }
        );
        assert.equal(revokePairRes.status, 200);

        const afterRevoke = await fetch(`${lanBase}/api/bots`, {
          headers: {
            'x-cuyara-dashboard-token': claimed.token,
            'x-cuyara-owner-token': setupJson.ownerToken,
          },
        });
        assert.equal(afterRevoke.status, 401);

        // AI Workflow Draft endpoint validates missing prompt cleanly
        const emptyDraftRes = await fetch(`${hostBase}/api/bot/ai/workflow-draft`, {
          method: 'POST',
          headers: { ...hostHeaders, 'x-cuyara-owner-token': setupJson.ownerToken },
          body: JSON.stringify({ prompt: '   ' }),
        });
        assert.equal(emptyDraftRes.status, 400);
      } finally {
        await handle.close();
      }
    }
  );
  fs.rmSync(dir, { recursive: true, force: true });
});
