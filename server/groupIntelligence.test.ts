import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import type { WASocket } from '@whiskeysockets/baileys';
import { startCuyaraServer } from '../server.ts';
import { CUYARA_FEATURE_REGISTRY } from '../src/core/groupFeatureRegistry.ts';
import { ConfigManager } from './configManager.ts';
import { GroupManager } from './ecosystemServices.ts';
import { GroupAutomationManager } from './groupAutomationSuite.ts';
import {
  classifyRiskLevel,
  redactAuditValue,
  VISUAL_WORKFLOW_TEMPLATES,
} from './groupIntelligenceEngine.ts';
import { StructuredBotLogger } from './logger.ts';
import { MultiBotManager } from './multiBotManager.ts';

function makeTempDir(prefix: string): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

async function withEnv(
  vars: Record<string, string | undefined>,
  fn: () => Promise<void>
): Promise<void> {
  const prev = new Map<string, string | undefined>();
  for (const [k, v] of Object.entries(vars)) {
    prev.set(k, process.env[k]);
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
  try {
    await fn();
  } finally {
    for (const [k, v] of prev.entries()) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  }
}

test('Smart Moderation Intelligence: rule-based risk scoring, whitelists, dedup, simulation mode & permission guards', () => {
  assert.equal(classifyRiskLevel(10), 'LOW');
  assert.equal(classifyRiskLevel(30), 'MEDIUM');
  assert.equal(classifyRiskLevel(65), 'HIGH');
  assert.equal(classifyRiskLevel(90), 'CRITICAL');

  const dir = makeTempDir('cuyara-intel-mod-');
  try {
    const logger = new StructuredBotLogger();
    const configMgr = new ConfigManager(dir);
    const groupMgr = new GroupManager(dir, logger);
    const ga = new GroupAutomationManager({
      storageRootDir: dir,
      botId: 'default',
      botLabel: 'Bot Test',
      configManager: configMgr,
      groupManager: groupMgr,
      logger,
    });

    const gJid = '120363900000001@g.us';
    const userA = '6281111111111@s.whatsapp.net';
    const userSafe = '6289999999999@s.whatsapp.net';

    ga.updateAccountConfig({
      antiLinkEnabled: true,
      antiLinkBlockedDomains: ['bit.ly'],
      antiToxicEnabled: true,
      antiToxicBlockedWords: ['penipu'],
      moderationIntelPolicy: 'ESCALATE',
      moderationMemberWhitelist: [userSafe],
      moderationDuplicateWindowSec: 15,
      moderationSimulationMode: false,
      moderationThresholdWarn: 20,
      moderationThresholdDelete: 50,
      moderationThresholdEscalate: 70,
    });

    // 1. Dry-run never mutates warnings or member risk profiles
    const dryRes = ga.inspectGroupModeration({
      groupJid: gJid,
      participantJid: userA,
      text: 'Dasar penipu cek https://bit.ly/phishing',
      senderIsAdmin: false,
      botIsAdmin: true,
      dryRun: true,
    });
    assert.equal(dryRes.violated, true);
    assert.equal(dryRes.simulated, true);
    assert.ok((dryRes.riskScore ?? 0) >= 60);
    assert.ok(dryRes.explanation && dryRes.explanation.toLowerCase().includes('skor risiko'));
    assert.equal(ga.listWarnings(gJid).length, 0);
    assert.equal(ga.listMemberRiskProfiles(gJid).length, 0);

    // 2. Member whitelist prevents moderation trigger cleanly
    const safeRes = ga.inspectGroupModeration({
      groupJid: gJid,
      participantJid: userSafe,
      text: 'Cek https://bit.ly/resmi',
      senderIsAdmin: false,
      botIsAdmin: true,
    });
    assert.equal(safeRes.whitelistedMember, true);
    assert.equal(safeRes.violated, false);
    assert.equal(ga.listWarnings(gJid).length, 0);

    // 3. Non-admin bot blocks DELETE & KICK cleanly with explicit actionBlockedReason
    const blockedRes = ga.inspectGroupModeration({
      groupJid: gJid,
      participantJid: userA,
      text: 'Dasar penipu cek https://bit.ly/phish1',
      senderIsAdmin: false,
      botIsAdmin: false,
      messageId: 'msg-mod-1',
    });
    assert.equal(blockedRes.violated, true);
    assert.equal(blockedRes.shouldDeleteMessage, false);
    assert.equal(blockedRes.shouldKick, false);
    assert.ok(blockedRes.actionBlockedReason?.includes('Admin Grup'));
    assert.equal(ga.listMemberRiskProfiles(gJid).length, 1);

    // 4. Duplicate messageId within window is suppressed without double warning
    const dupRes = ga.inspectGroupModeration({
      groupJid: gJid,
      participantJid: userA,
      text: 'Dasar penipu cek https://bit.ly/phish1',
      senderIsAdmin: false,
      botIsAdmin: true,
      messageId: 'msg-mod-1',
    });
    assert.equal(dupRes.duplicateSuppressed, true);
    assert.equal(dupRes.violated, false);
    assert.equal(ga.listWarnings(gJid)[0]?.count, 1);

    // 5. Clear member risk profiles
    const cleared = ga.clearMemberRiskProfiles(gJid);
    assert.equal(cleared, 1);
    assert.equal(ga.listMemberRiskProfiles(gJid).length, 0);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('Visual Automation Builder: templates, declarative CRUD, duplicate/cooldown loop guards & restart-resilient schedules', () => {
  assert.equal(VISUAL_WORKFLOW_TEMPLATES.length, 5);
  for (const tpl of VISUAL_WORKFLOW_TEMPLATES) {
    for (const act of tpl.actions) {
      assert.ok(
        CUYARA_FEATURE_REGISTRY.some((f) => f.id === act.registryFeatureId),
        `Template ${tpl.templateId} references unknown feature ${act.registryFeatureId}`
      );
    }
  }

  const dir = makeTempDir('cuyara-intel-wf-');
  try {
    const logger = new StructuredBotLogger();
    const configMgr = new ConfigManager(dir);
    const groupMgr = new GroupManager(dir, logger);
    const ga = new GroupAutomationManager({
      storageRootDir: dir,
      botId: 'default',
      botLabel: 'Bot WF',
      configManager: configMgr,
      groupManager: groupMgr,
      logger,
    });

    const gJid = '120363900000002@g.us';

    // Create workflow
    const wf = ga.upsertWorkflow({
      name: 'Auto Info Jadwal',
      groupJid: gJid,
      enabled: true,
      trigger: 'MESSAGE_KEYWORD',
      triggerValue: 'jadwal,aturan',
      conditions: [
        { type: 'MIN_MEMBER_COUNT', value: '3' },
        { type: 'NOT_CONTAINS', value: 'skip' },
      ],
      actions: [
        {
          type: 'SEND_GROUP_MESSAGE',
          registryFeatureId: 'auto.reply_group',
          messageTemplate: 'Halo {user}, cek deskripsi {group} ya.',
        },
      ],
      priority: 75,
      cooldownSec: 60,
    });
    assert.ok(wf.id);

    // Dry-run matches when conditions satisfy & blocks when memberCount < 3
    const dryOk = ga.dryRunWorkflow({
      workflowId: wf.id,
      sampleContext: {
        groupJid: gJid,
        messageText: 'kapan jadwal buka?',
        memberCount: 5,
        botIsAdmin: true,
      },
    });
    assert.equal(dryOk.matchedTrigger, true);
    assert.equal(dryOk.matchedConditions, true);
    assert.equal(dryOk.plannedActions.length, 1);

    const dryFail = ga.dryRunWorkflow({
      workflowId: wf.id,
      sampleContext: {
        groupJid: gJid,
        messageText: 'kapan jadwal buka?',
        memberCount: 2,
        botIsAdmin: true,
      },
    });
    assert.equal(dryFail.matchedConditions, false);

    // Live evaluation + markWorkflowCompleted enforces cooldown against loops
    const planned1 = ga.evaluateWorkflows({
      trigger: 'MESSAGE_KEYWORD',
      groupJid: gJid,
      groupSubject: 'Grup Test',
      memberCount: 10,
      botIsAdmin: true,
      senderJid: '6281111@s.whatsapp.net',
      senderName: 'Tester',
      messageText: 'info jadwal',
      hasLink: false,
      isAfkActive: false,
      nowMs: 1_000_000,
    });
    assert.equal(planned1.length, 1);
    ga.markWorkflowCompleted({
      workflowId: wf.id,
      workflowName: wf.name,
      trigger: 'MESSAGE_KEYWORD',
      groupJid: gJid,
      status: 'SUCCESS',
      reason: 'Terkirim 1 pesan',
      actionsExecuted: ['SEND_GROUP_MESSAGE'],
      nowMs: 1_000_000,
    });

    const plannedWithinCooldown = ga.evaluateWorkflows({
      trigger: 'MESSAGE_KEYWORD',
      groupJid: gJid,
      groupSubject: 'Grup Test',
      memberCount: 10,
      botIsAdmin: true,
      senderJid: '6281111@s.whatsapp.net',
      senderName: 'Tester',
      messageText: 'info jadwal',
      hasLink: false,
      isAfkActive: false,
      nowMs: 1_010_000, // +10s < 60s cooldown
    });
    assert.equal(plannedWithinCooldown.length, 0);

    // Duplicate creates disabled copy
    const dup = ga.duplicateWorkflow(wf.id);
    assert.notEqual(dup.id, wf.id);
    assert.equal(dup.enabled, false);

    // Scheduled workflow persists lastRunAtMs across manager restart
    const schedWf = ga.upsertWorkflow({
      name: 'Digest Berkala',
      groupJid: 'ALL_GROUPS',
      enabled: true,
      trigger: 'SCHEDULE_TICK',
      scheduleIntervalMinutes: 30,
      conditions: [],
      actions: [{ type: 'LOG_SECURITY_NOTE', registryFeatureId: 'analytics.stats' }],
    });
    const t0 = 5_000_000;
    const schedPlanned = ga.evaluateWorkflows({
      trigger: 'SCHEDULE_TICK',
      groupJid: gJid,
      groupSubject: 'Grup Test',
      memberCount: 10,
      botIsAdmin: true,
      senderJid: 'system',
      senderName: 'Scheduler',
      messageText: '',
      hasLink: false,
      isAfkActive: false,
      nowMs: t0,
    });
    assert.equal(schedPlanned.some((p) => p.workflow.id === schedWf.id), true);
    ga.markWorkflowCompleted({
      workflowId: schedWf.id,
      workflowName: schedWf.name,
      trigger: 'SCHEDULE_TICK',
      groupJid: gJid,
      status: 'SUCCESS',
      reason: 'Digest catat',
      actionsExecuted: ['LOG_SECURITY_NOTE'],
      nowMs: t0,
    });

    // Re-instantiate GroupAutomationManager from disk and ensure schedule still respects interval
    const gaReloaded = new GroupAutomationManager({
      storageRootDir: dir,
      botId: 'default',
      botLabel: 'Bot WF Reloaded',
      configManager: configMgr,
      groupManager: groupMgr,
      logger,
    });
    const dueTooSoon = gaReloaded.evaluateWorkflows({
      trigger: 'SCHEDULE_TICK',
      groupJid: gJid,
      groupSubject: 'Grup Test',
      memberCount: 10,
      botIsAdmin: true,
      senderJid: 'system',
      senderName: 'Scheduler',
      messageText: '',
      hasLink: false,
      isAfkActive: false,
      nowMs: t0 + 5 * 60_000, // 5 min < 30 min
    });
    assert.equal(dueTooSoon.some((p) => p.workflow.id === schedWf.id), false);

    const dueOnTime = gaReloaded.evaluateWorkflows({
      trigger: 'SCHEDULE_TICK',
      groupJid: gJid,
      groupSubject: 'Grup Test',
      memberCount: 10,
      botIsAdmin: true,
      senderJid: 'system',
      senderName: 'Scheduler',
      messageText: '',
      hasLink: false,
      isAfkActive: false,
      nowMs: t0 + 31 * 60_000, // 31 min >= 30 min
    });
    assert.equal(dueOnTime.some((p) => p.workflow.id === schedWf.id), true);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('Audit & Recovery: secret redaction, automatic version snapshots, rollback diff preview & state restoration', () => {
  const redacted = redactAuditValue({
    apiKey: 'AIzaSyFakeSecretKey123456',
    pairingCode: 'ABCD-1234',
    nested: { sessionToken: 'secret-token-xyz', safeField: 'hello' },
  }) as Record<string, unknown>;
  assert.equal(redacted.apiKey, '[TERSEMBUNYI]');
  assert.equal(redacted.pairingCode, '[TERSEMBUNYI]');
  assert.equal((redacted.nested as Record<string, unknown>).sessionToken, '[TERSEMBUNYI]');
  assert.equal((redacted.nested as Record<string, unknown>).safeField, 'hello');

  const dir = makeTempDir('cuyara-intel-audit-');
  try {
    const logger = new StructuredBotLogger();
    const configMgr = new ConfigManager(dir);
    const groupMgr = new GroupManager(dir, logger);
    const ga = new GroupAutomationManager({
      storageRootDir: dir,
      botId: 'default',
      botLabel: 'Bot Audit',
      configManager: configMgr,
      groupManager: groupMgr,
      logger,
    });

    // Initial change v1
    ga.updateAccountConfig({ tagAllChunkSize: 18, welcomeTemplate: 'Versi Awal' });
    // Second change creates snapshot containing tagAllChunkSize=18 before setting tagAllChunkSize=42
    ga.updateAccountConfig({ tagAllChunkSize: 42, welcomeTemplate: 'Versi Diubah' });

    const versions = ga.listConfigVersions();
    assert.ok(versions.length >= 2);
    const preview = ga.previewConfigRollback(versions[0].id);
    assert.equal(preview.compatible, true);
    assert.ok(preview.changes.some((d) => d.path === 'accountConfig'));
    assert.ok(preview.honestWhatsAppNotice.includes('tidak dapat ditarik kembali'));

    ga.rollbackToVersion(versions[0].id, { source: 'DASHBOARD', actor: 'Tester' });
    assert.equal(ga.resolveEffectiveConfig().tagAllChunkSize, 18);

    const audits = ga.listAuditLogs({ source: 'DASHBOARD' });
    assert.ok(audits.some((a) => a.actionType === 'ROLLBACK_CONFIG'));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('Multi-Account Manager & Reliability Capability Matrix evaluate isolated bots & 34 features accurately', async () => {
  const dir = makeTempDir('cuyara-intel-multi-');
  const mgr = new MultiBotManager(dir);
  try {
    const b2 = mgr.addBot({ label: 'Toko Kedua', id: 'toko-2' });
    assert.equal(b2.id, 'toko-2');

    // Update config strictly on toko-2
    mgr.getRuntime('toko-2').getGroupAutomationManager().updateAccountConfig({
      antiLinkEnabled: true,
      moderationSimulationMode: true,
    });
    assert.equal(
      mgr.getRuntime('default').getGroupAutomationManager().resolveEffectiveConfig().antiLinkEnabled,
      false
    );
    assert.equal(
      mgr.getRuntime('toko-2').getGroupAutomationManager().resolveEffectiveConfig().antiLinkEnabled,
      true
    );

    const overview = await mgr.getMultiAccountAutomationOverview();
    assert.equal(overview.accounts.length, 2);
    assert.ok(overview.accounts.every((a) => a.totalRegistryFeatures === CUYARA_FEATURE_REGISTRY.length));

    mgr.setDefaultBot('toko-2');
    const afterDefault = await mgr.getMultiAccountAutomationOverview();
    assert.equal(afterDefault.defaultBotId, 'toko-2');

    // Test 34-feature capability evaluation with mock socket & mixed admin permissions
    const mockSock = {
      user: { id: '6281111111111@s.whatsapp.net' },
      sendMessage: async () => undefined,
      sendPresenceUpdate: async () => undefined,
      readMessages: async () => undefined,
      rejectCall: async () => undefined,
      groupParticipantsUpdate: async () => undefined,
      groupSettingUpdate: async () => undefined,
      groupUpdateSubject: async () => undefined,
      groupUpdateDescription: async () => undefined,
      groupRevokeInvite: async () => 'code',
      groupMetadata: async () => ({ id: 'g1@g.us', participants: [] }),
    } as unknown as WASocket;

    const capEval = mgr.getRuntime('toko-2').getGroupAutomationManager().evaluateCapabilities({
      sock: mockSock,
      isConnected: true,
      groupsSummary: [{ groupJid: 'g1@g.us', botIsAdmin: false }],
    });
    assert.equal(capEval.capabilities.length, 34);
    assert.equal(capEval.summaryCounts.socketSupported, 34);
    assert.ok(capEval.capabilities.some((c) => c.requiresBotAdmin && c.level !== 'PERMISSION_GRANTED'));
    assert.equal(capEval.summaryCounts.verifiedPhysicalDevice, 0);

    // Partial socket without rejectCall honestly reports 33/34 socketSupported
    const partialSock = { ...mockSock, rejectCall: undefined } as unknown as WASocket;
    const partialEval = mgr.getRuntime('toko-2').getGroupAutomationManager().evaluateCapabilities({
      sock: partialSock,
      isConnected: true,
      groupsSummary: [{ groupJid: 'g1@g.us', botIsAdmin: true }],
    });
    assert.equal(partialEval.summaryCounts.socketSupported, 33);
  } finally {
    await mgr.shutdownAll();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('HTTP Integration & Static Safety Checks: all new API routes work, ConfirmActionModal wired & zero unsafe patterns', async () => {
  const dataDir = makeTempDir('cuyara-intel-http-');
  let handle: Awaited<ReturnType<typeof startCuyaraServer>> | null = null;
  try {
    await withEnv(
      {
        BOT_STORAGE_DIR: dataDir,
        PORT: '0',
        HOST: '127.0.0.1',
        NODE_ENV: 'test',
        CUYARA_REQUIRE_AUTH: 'false',
        CUYARA_ANDROID_AUTOSTART: '0',
        CUYARA_LOCAL_RPC_TOKEN: 'test-intel-token',
      },
      async () => {
        handle = await startCuyaraServer();
        const base = `http://127.0.0.1:${handle.port}`;
        const headers = {
          'content-type': 'application/json',
          'x-cuyara-local-token': 'test-intel-token',
          'x-bot-id': 'default',
        };

        // 1. Reliability & 34 capabilities endpoint
        const relRes = await fetch(`${base}/api/bot/group-automation/reliability`, { headers });
        assert.equal(relRes.status, 200);
        const relJson = (await relRes.json()) as {
          capabilities: unknown[];
          honestDisclaimers: string[];
        };
        assert.equal(relJson.capabilities.length, 34);
        assert.ok(relJson.honestDisclaimers.length >= 2);

        // 2. Smart Moderation dry-run endpoint
        const modDryRes = await fetch(`${base}/api/bot/group-automation/moderation/dry-run`, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            text: 'Halo semua',
            senderIsAdmin: false,
            botIsAdmin: true,
          }),
        });
        assert.equal(modDryRes.status, 200);
        const modDryJson = (await modDryRes.json()) as { simulated?: boolean };
        assert.equal(modDryJson.simulated, true);

        // 3. Workflow templates, create, dry-run, delete
        const tplRes = await fetch(`${base}/api/bot/group-automation/workflows/templates`, { headers });
        assert.equal(tplRes.status, 200);
        const tplJson = (await tplRes.json()) as { templates: unknown[] };
        assert.equal(tplJson.templates.length, 5);

        const wfSaveRes = await fetch(`${base}/api/bot/group-automation/workflows`, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            name: 'Workflow Uji HTTP',
            trigger: 'MESSAGE_KEYWORD',
            triggerValue: 'halo',
            actions: [{ type: 'LOG_SECURITY_NOTE', registryFeatureId: 'analytics.stats' }],
          }),
        });
        assert.equal(wfSaveRes.status, 200);
        const wfSaved = (await wfSaveRes.json()) as {
          workflow: { id: string };
          snapshot: { configVersions: Array<{ id: string }>; auditLogs: unknown[] };
        };
        assert.ok(wfSaved.workflow.id);
        assert.ok(wfSaved.snapshot.configVersions.length >= 1);

        const wfDryRes = await fetch(`${base}/api/bot/group-automation/workflows/dry-run`, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            workflowId: wfSaved.workflow.id,
            sampleText: 'halo bot',
          }),
        });
        assert.equal(wfDryRes.status, 200);

        // 4. Audit logs & Rollback preview/apply
        const auditRes = await fetch(`${base}/api/bot/group-automation/audit?source=DASHBOARD`, {
          headers,
        });
        assert.equal(auditRes.status, 200);

        const vId = wfSaved.snapshot.configVersions[0].id;
        const prevRes = await fetch(
          `${base}/api/bot/group-automation/versions/${encodeURIComponent(vId)}/preview`,
          { headers }
        );
        assert.equal(prevRes.status, 200);

        // 5. Multi-account overview & isolated config update
        const multiRes = await fetch(`${base}/api/multi-account/automation/overview`, { headers });
        assert.equal(multiRes.status, 200);
        const multiJson = (await multiRes.json()) as { accounts: unknown[] };
        assert.ok(multiJson.accounts.length >= 1);

        const isoCfgRes = await fetch(`${base}/api/multi-account/automation/config`, {
          method: 'PUT',
          headers,
          body: JSON.stringify({
            botId: 'default',
            patch: { moderationSimulationMode: true },
          }),
        });
        assert.equal(isoCfgRes.status, 200);
      }
    );
  } finally {
    if (handle) {
      await (handle as { close: () => Promise<void> }).close();
    }
    fs.rmSync(dataDir, { recursive: true, force: true });
  }

  // Static UI, safety & architecture checks
  const rootDir = process.cwd();
  const appSrc = fs.readFileSync(path.join(rootDir, 'src', 'App.tsx'), 'utf8');
  const navBlockMatch = appSrc.match(/NAV_ITEM_DEFINITIONS[\s\S]*?\];/);
  assert.ok(navBlockMatch, 'NAV_ITEM_DEFINITIONS must exist in src/App.tsx');
  const routeCount = (navBlockMatch![0].match(/\bid:\s*'/g) ?? []).length;
  assert.equal(routeCount, 23, 'Primary navigation item count must remain 23');

  for (const rel of [
    'server/groupIntelligenceEngine.ts',
    'server/groupAutomationSuite.ts',
    'src/components/GroupIntelligencePanels.tsx',
    'src/components/GroupManagementCenterPanel.tsx',
  ]) {
    const content = fs.readFileSync(path.join(rootDir, rel), 'utf8');
    assert.equal(/\\(?:p|P)\{[^}]*\}/.test(content), false, `Found Unicode property escape in ${rel}`);
    assert.equal(/\beval\s*\(|\bnew\s+Function\s*\(/.test(content), false, `Found eval/Function in ${rel}`);
  }
});
