import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import type { WASocket } from '@whiskeysockets/baileys';
import { startCuyaraServer } from '../server.ts';
import { AutomationEngine } from './automationEngine.ts';
import { CommandHandler } from './commandHandler.ts';
import { ConfigManager } from './configManager.ts';
import { ContactManager } from './contactManager.ts';
import {
  collectOwnBotJids,
  deduplicateResolvedDestinations,
  isForwardLoopTarget,
  normalizeForwardEndpoint,
  resolveExplicitForwardTargetArg,
  ScopedForwardDedupRegistry,
} from './forwardingCore.ts';
import { ForwardingRouter } from './forwardingRouter.ts';
import { StructuredBotLogger } from './logger.ts';
import { PrivateChatForwarder } from './privateChatForwarder.ts';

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

function makeFakeSocket(ownerJid = '628999000111:2@s.whatsapp.net', ownerLid = '555666777@lid') {
  const sent: Array<{ jid: string; payload: Record<string, unknown> }> = [];
  let seq = 0;
  const sock = {
    user: { id: ownerJid, lid: ownerLid, name: 'BotOwner' },
    sendMessage: async (jid: string, payload: Record<string, unknown>) => {
      seq += 1;
      sent.push({ jid, payload });
      return { key: { id: `SENT_${seq}`, remoteJid: jid, fromMe: true } };
    },
  } as unknown as WASocket;
  return { sock, sent };
}

test('WS3 Routing Core: normalizes endpoints, blocks broadcast/newsletter, deduplicates device aliases, and blocks PN/LID loops', () => {
  assert.deepEqual(normalizeForwardEndpoint('OWNER'), { mode: 'OWNER', targetJid: '' });
  assert.deepEqual(normalizeForwardEndpoint('NUMBER', '0812-3456-7890'), {
    mode: 'NUMBER',
    targetJid: '6281234567890@s.whatsapp.net',
  });
  assert.deepEqual(normalizeForwardEndpoint('GROUP', '1203630111222333@g.us'), {
    mode: 'GROUP',
    targetJid: '1203630111222333@g.us',
  });

  assert.throws(() => normalizeForwardEndpoint('NUMBER', 'status@broadcast'));
  assert.throws(() => normalizeForwardEndpoint('NUMBER', '628999@broadcast'));
  assert.throws(() => normalizeForwardEndpoint('NUMBER', '1203630111@newsletter'));
  assert.throws(() => normalizeForwardEndpoint('GROUP', '6281234567890'));
  assert.equal(resolveExplicitForwardTargetArg(null, '628999@newsletter'), null);
  assert.equal(resolveExplicitForwardTargetArg(null, 'status@broadcast'), null);

  const deduped = deduplicateResolvedDestinations([
    { mode: 'NUMBER', jid: '628111222333:5@s.whatsapp.net' },
    { mode: 'NUMBER', jid: '628111222333@s.whatsapp.net' },
    { mode: 'GROUP', jid: '1203630111222333@g.us' },
  ]);
  assert.equal(deduped.length, 2);

  const { sock } = makeFakeSocket('628999000111:10@s.whatsapp.net', '444333222@lid');
  const ownJids = collectOwnBotJids(sock);
  assert.ok(ownJids.includes('628999000111@s.whatsapp.net'));
  assert.ok(ownJids.includes('444333222@lid'));

  // @lid incoming message mapped to PN JID must suppress forwarding back to that PN JID
  assert.equal(
    isForwardLoopTarget({
      targetJid: '628777123456:3@s.whatsapp.net',
      remoteJid: '1122334455@lid',
      senderPnJids: ['628777123456@s.whatsapp.net'],
    }),
    true
  );
  assert.equal(
    isForwardLoopTarget({
      targetJid: '628999000111@s.whatsapp.net',
      remoteJid: '628555666777@s.whatsapp.net',
      ownBotJids: ownJids,
      blockOwnSelfChat: true,
    }),
    true
  );
  assert.equal(
    isForwardLoopTarget({
      targetJid: '1203630111222333@g.us',
      remoteJid: '1122334455@lid',
      senderPnJids: ['628777123456@s.whatsapp.net'],
      ownBotJids: ownJids,
      blockOwnSelfChat: true,
    }),
    false
  );
});

test('WS3 Routing Consolidation: ForwardingRouter, CommandHandler #tujuan, AutomationEngine, and PrivateChatForwarder stay consistent and bot-isolated', async () => {
  const dirA = makeTempDir('cuyara-ws3-botA-');
  const dirB = makeTempDir('cuyara-ws3-botB-');
  try {
    const cfgA = new ConfigManager(dirA);
    const cfgB = new ConfigManager(dirB);
    const loggerA = new StructuredBotLogger(50, { botId: 'bot-a', botLabel: 'Bot A' });
    const loggerB = new StructuredBotLogger(50, { botId: 'bot-b', botLabel: 'Bot B' });

    const routerA = new ForwardingRouter(dirA, cfgA, loggerA, { botId: 'bot-a' });
    const routerB = new ForwardingRouter(dirB, cfgB, loggerB, { botId: 'bot-b' });

    // Multi-bot dedup registry isolation
    const regA = new ScopedForwardDedupRegistry('bot-a', 100);
    const regB = new ScopedForwardDedupRegistry('bot-b', 100);
    assert.equal(regA.mark('MSG_SHARED_99'), true);
    assert.equal(regA.mark('MSG_SHARED_99'), false);
    assert.equal(regB.mark('MSG_SHARED_99'), true);
    assert.equal(routerA.checkAndMarkDedup('EVT_1'), true);
    assert.equal(routerA.checkAndMarkDedup('EVT_1'), false);
    assert.equal(routerB.checkAndMarkDedup('EVT_1'), true);

    const { sock, sent } = makeFakeSocket('628999000111:4@s.whatsapp.net');

    // CommandHandler #tujuan delegates through ForwardingRouter
    const cmdHandler = new CommandHandler({
      botId: 'bot-a',
      configManager: cfgA,
      contactManager: new ContactManager(dirA),
      forwardingRouter: routerA,
      logger: loggerA,
      getUptimeMs: () => 1000,
      isConnected: () => true,
      postStory: async () => ({
        accepted: true,
        isMock: true,
        commandPreview: '',
        message: 'ok',
        sentAtMs: Date.now(),
      }),
    });
    const setNum = await cmdHandler.execute('#tujuan 081234567890', 'WHATSAPP', true);
    assert.equal(setNum.ok, true);
    assert.equal(routerA.getSnapshot().defaultMode, 'NUMBER');
    assert.equal(routerA.getSnapshot().defaultTargetJid, '6281234567890@s.whatsapp.net');
    assert.equal(routerB.getSnapshot().defaultMode, 'OWNER');

    // ForwardingRouter deduplicates device suffix targets and excludes @lid->PN loop targets
    routerA.upsertRule({
      scope: 'PLUGIN',
      key: 'keyword-alert',
      mode: 'NUMBER',
      targetJid: '628777123456:8@s.whatsapp.net',
      extraTargets: [
        { mode: 'NUMBER', targetJid: '628777123456@s.whatsapp.net' },
        { mode: 'GROUP', targetJid: '1203630111222333@g.us' },
      ],
    });
    const safeTargets = routerA.resolveSafeDestinations(sock, {
      pluginId: 'keyword-alert',
      remoteJid: '1122334455@lid',
      senderPnJids: ['628777123456@s.whatsapp.net'],
    });
    assert.deepEqual(
      safeTargets.map((t) => t.jid),
      ['1203630111222333@g.us']
    );

    // PrivateChatForwarder uses ForwardingRouter fallback when no private destinations configured
    const pfA = new PrivateChatForwarder(dirA, cfgA, loggerA, {
      botId: 'bot-a',
      botLabel: 'Bot A',
      rememberSentId: () => undefined,
      isBotOwnMessageId: () => false,
      patchStats: () => undefined,
      resolveFallbackDestination: (s) =>
        routerA.resolveDestination(s, { pluginId: 'private-forwarder', category: 'PRIVATE_CHAT' }).jid,
    });
    const fwdManual = await pfA.forwardExplicitMessage(sock, {
      key: { id: 'CMD_1', remoteJid: '628555000111@s.whatsapp.net', fromMe: true },
      messageTimestamp: 1765188000,
      message: { conversation: '#forward Catatan Penting' },
    });
    assert.equal(fwdManual.forwardedCount, 1);
    assert.equal(sent[0].jid, '6281234567890@s.whatsapp.net');

    // AutomationEngine respects resolveForwardDestination & blocks @newsletter
    const auto = new AutomationEngine(dirA, cfgA, loggerA, {
      patchStats: () => undefined,
      rememberSentId: () => undefined,
      isPluginActive: () => true,
      resolveForwardDestination: (s) =>
        routerA.resolveDestination(s, { pluginId: 'automation-workflow', category: 'AUTOMATION' }).jid,
    });
    auto.upsertWorkflow({
      name: 'Forward Alert',
      description: 'Test forwarding workflow',
      enabled: true,
      trigger: 'INCOMING_MESSAGE',
      conditions: [],
      actions: [
        { type: 'FORWARD_MESSAGE', template: 'Forwarded: {pesan}' },
        { type: 'SEND_MESSAGE', target: '120363000@newsletter', template: 'Should be blocked' },
      ],
    });
    await auto.handleTrigger(sock, {
      trigger: 'INCOMING_MESSAGE',
      senderName: 'Client',
      messageText: 'Urgent',
      remoteJid: '628555000111@s.whatsapp.net',
    });
    assert.equal(sent.length, 2);
    assert.equal(sent[1].jid, '6281234567890@s.whatsapp.net');
    assert.match(String(sent[1].payload.text), /Forwarded: Urgent/);

    // #tujuan self resets back to OWNER
    const resetRes = await cmdHandler.execute('#tujuan self', 'WHATSAPP', true);
    assert.equal(resetRes.ok, true);
    assert.equal(routerA.getSnapshot().defaultMode, 'OWNER');
    assert.equal(routerA.getSnapshot().defaultTargetJid, '');
  } finally {
    fs.rmSync(dirA, { recursive: true, force: true });
    fs.rmSync(dirB, { recursive: true, force: true });
  }
});

test('WS3 Security Gate: Plugin approve/revoke & forwarding routes enforce RBAC, Owner PIN reauth, LAN scope, and cross-user isolation', async () => {
  const dir = makeTempDir('cuyara-ws3-http-');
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
      const base = `http://127.0.0.1:${handle.port}`;
      const localHdr = {
        'Content-Type': 'application/json',
        'x-cuyara-local-token': localRpcToken,
      };

      try {
        // Bootstrap primary admin & Owner PIN
        const bootRes = await fetch(`${base}/api/auth/bootstrap-admin`, {
          method: 'POST',
          headers: localHdr,
          body: JSON.stringify({
            username: 'owneradmin',
            displayName: 'Owner Admin',
            password: 'StrongPassword#2026',
          }),
        });
        assert.equal(bootRes.status, 200);
        const adminAuth = (await bootRes.json()) as { token: string };

        const pinRes = await fetch(`${base}/api/security/owner/setup`, {
          method: 'POST',
          headers: { ...localHdr, Authorization: `Bearer ${adminAuth.token}` },
          body: JSON.stringify({ displayName: 'Owner', pin: '135790' }),
        });
        assert.equal(pinRes.status, 200);
        const ownerSec = (await pinRes.json()) as { ownerToken: string; reauthToken: string };

        // Create second non-admin user
        const createUserRes = await fetch(`${base}/api/auth/users`, {
          method: 'POST',
          headers: {
            ...localHdr,
            Authorization: `Bearer ${adminAuth.token}`,
            'x-cuyara-owner-token': ownerSec.ownerToken,
            'x-cuyara-owner-reauth': ownerSec.reauthToken,
          },
          body: JSON.stringify({
            username: 'user2',
            displayName: 'User Dua',
            password: 'UserTwoPassword#2026',
            role: 'USER',
          }),
        });
        assert.equal(createUserRes.status, 200);
        const user2Login = await fetch(`${base}/api/auth/login`, {
          method: 'POST',
          headers: localHdr,
          body: JSON.stringify({ username: 'user2', password: 'UserTwoPassword#2026' }),
        });
        assert.equal(user2Login.status, 200);
        const user2Auth = (await user2Login.json()) as { token: string };

        const ownerHdr = { ...localHdr, 'x-cuyara-owner-token': ownerSec.ownerToken };

        // Create a bot owned by user2 so we test cross-user isolation against admin/default too
        const user2BotsRes = await fetch(`${base}/api/bots`, {
          headers: { ...ownerHdr, Authorization: `Bearer ${user2Auth.token}` },
        });
        assert.equal(user2BotsRes.status, 200);
        const user2Bots = (await user2BotsRes.json()) as { bots: Array<{ id: string }> };
        let user2BotId: string | undefined = user2Bots.bots[0]?.id;
        if (!user2BotId) {
          const createBotRes = await fetch(`${base}/api/bots`, {
            method: 'POST',
            headers: { ...ownerHdr, Authorization: `Bearer ${user2Auth.token}` },
            body: JSON.stringify({ label: 'Bot User 2' }),
          });
          assert.equal(createBotRes.status, 200);
          const created = (await createBotRes.json()) as {
            bot?: { id: string };
            snapshot?: { bots?: Array<{ id: string }> };
          };
          user2BotId = created.bot?.id || created.snapshot?.bots?.[0]?.id;
        }
        assert.ok(user2BotId);

        const adminBotsRes = await fetch(`${base}/api/bots`, {
          headers: { ...ownerHdr, Authorization: `Bearer ${adminAuth.token}` },
        });
        assert.equal(adminBotsRes.status, 200);
        const adminBots = (await adminBotsRes.json()) as { bots: Array<{ id: string }> };
        const adminBotId = adminBots.bots[0].id;

        // 1. Cross-user access on forwarding & private-forwarder MUST return 403
        const crossFwdRes = await fetch(`${base}/api/bot/forwarding?botId=${encodeURIComponent(adminBotId)}`, {
          headers: { ...ownerHdr, Authorization: `Bearer ${user2Auth.token}` },
        });
        assert.equal(crossFwdRes.status, 403);
        const crossPfRes = await fetch(`${base}/api/bot/private-forwarder?botId=${encodeURIComponent(adminBotId)}`, {
          headers: { ...ownerHdr, Authorization: `Bearer ${user2Auth.token}` },
        });
        assert.equal(crossPfRes.status, 403);
        const crossPrioRes = await fetch(`${base}/api/bot/priority?botId=${encodeURIComponent(adminBotId)}`, {
          headers: { ...ownerHdr, Authorization: `Bearer ${user2Auth.token}` },
        });
        assert.equal(crossPrioRes.status, 403);

        // User2 CAN access own bot forwarding routes
        const ownFwdRes = await fetch(`${base}/api/bot/forwarding?botId=${encodeURIComponent(user2BotId)}`, {
          headers: { ...ownerHdr, Authorization: `Bearer ${user2Auth.token}` },
        });
        assert.equal(ownFwdRes.status, 200);

        // 2. Non-admin USER cannot install, approve, or revoke plugins (403)
        const userPluginRes = await fetch(`${base}/api/bot/plugins/custom`, {
          method: 'POST',
          headers: {
            ...ownerHdr,
            Authorization: `Bearer ${user2Auth.token}`,
            'x-cuyara-owner-reauth': ownerSec.reauthToken,
          },
          body: JSON.stringify({
            id: 'unpriv-plugin',
            name: 'Unpriv',
            commands: ['unpriv'],
            code: 'module.exports = { onCommand() { return "hi"; } };',
            acceptUntrustedRisk: true,
          }),
        });
        assert.equal(userPluginRes.status, 403);

        const userApproveRes = await fetch(`${base}/api/bot/plugins/registry/example-greeter/approve`, {
          method: 'POST',
          headers: {
            ...ownerHdr,
            Authorization: `Bearer ${user2Auth.token}`,
            'x-cuyara-owner-reauth': ownerSec.reauthToken,
          },
          body: JSON.stringify({ acceptUntrustedRisk: true }),
        });
        assert.equal(userApproveRes.status, 403);

        // 3. Admin WITHOUT Owner PIN reauth is blocked from sensitive plugin routes
        const noPinInstall = await fetch(`${base}/api/bot/plugins/custom`, {
          method: 'POST',
          headers: {
            ...ownerHdr,
            Authorization: `Bearer ${adminAuth.token}`,
          },
          body: JSON.stringify({
            id: 'custom-ws3-plug',
            name: 'WS3 Custom',
            commands: ['ws3ping'],
            code: 'module.exports = { onCommand() { return "pong"; } };',
            acceptUntrustedRisk: true,
          }),
        });
        assert.equal(noPinInstall.status, 403);

        const noPinApprove = await fetch(`${base}/api/bot/plugins/registry/custom-ws3-plug/approve`, {
          method: 'POST',
          headers: {
            ...ownerHdr,
            Authorization: `Bearer ${adminAuth.token}`,
          },
          body: JSON.stringify({ acceptUntrustedRisk: true }),
        });
        assert.equal(noPinApprove.status, 403);

        // 4. Admin WITH Owner PIN reauth can install custom plugin (with risk acceptance) and toggle/revoke/approve
        const installOk = await fetch(`${base}/api/bot/plugins/custom`, {
          method: 'POST',
          headers: {
            ...localHdr,
            Authorization: `Bearer ${adminAuth.token}`,
            'x-cuyara-owner-token': ownerSec.ownerToken,
            'x-cuyara-owner-reauth': ownerSec.reauthToken,
          },
          body: JSON.stringify({
            id: 'custom-ws3-plug',
            name: 'WS3 Custom',
            commands: ['ws3ping'],
            code: 'module.exports = { onCommand() { return "pong"; } };',
            acceptUntrustedRisk: true,
          }),
        });
        assert.equal(installOk.status, 200);
        const snapInstalled = (await installOk.json()) as {
          plugins: Array<{ id: string; trustLevel: string; enabled: boolean }>;
        };
        const plugInstalled = snapInstalled.plugins.find((p) => p.id === 'custom-ws3-plug');
        assert.equal(plugInstalled?.trustLevel, 'OWNER_APPROVED');
        assert.equal(plugInstalled?.enabled, true);

        // Revoke trust via Owner endpoint
        const revokeRes = await fetch(`${base}/api/bot/plugins/registry/custom-ws3-plug/revoke`, {
          method: 'POST',
          headers: {
            ...localHdr,
            Authorization: `Bearer ${adminAuth.token}`,
            'x-cuyara-owner-token': ownerSec.ownerToken,
            'x-cuyara-owner-reauth': ownerSec.reauthToken,
          },
        });
        assert.equal(revokeRes.status, 200);
        const snapRevoked = (await revokeRes.json()) as {
          plugins: Array<{ id: string; trustLevel: string; enabled: boolean }>;
        };
        const plugRevoked = snapRevoked.plugins.find((p) => p.id === 'custom-ws3-plug');
        assert.equal(plugRevoked?.trustLevel, 'UNTRUSTED');
        assert.equal(plugRevoked?.enabled, false);

        // Re-approving without acceptUntrustedRisk: true fails closed
        const approveWithoutFlag = await fetch(`${base}/api/bot/plugins/registry/custom-ws3-plug/approve`, {
          method: 'POST',
          headers: {
            ...localHdr,
            Authorization: `Bearer ${adminAuth.token}`,
            'x-cuyara-owner-token': ownerSec.ownerToken,
            'x-cuyara-owner-reauth': ownerSec.reauthToken,
          },
          body: JSON.stringify({ acceptUntrustedRisk: false }),
        });
        assert.equal(approveWithoutFlag.status, 400);

        // Re-approving WITH acceptUntrustedRisk: true succeeds
        const approveWithFlag = await fetch(`${base}/api/bot/plugins/registry/custom-ws3-plug/approve`, {
          method: 'POST',
          headers: {
            ...localHdr,
            Authorization: `Bearer ${adminAuth.token}`,
            'x-cuyara-owner-token': ownerSec.ownerToken,
            'x-cuyara-owner-reauth': ownerSec.reauthToken,
          },
          body: JSON.stringify({ acceptUntrustedRisk: true }),
        });
        assert.equal(approveWithFlag.status, 200);
        const snapReapproved = (await approveWithFlag.json()) as {
          plugins: Array<{ id: string; trustLevel: string; enabled: boolean }>;
        };
        const plugReapproved = snapReapproved.plugins.find((p) => p.id === 'custom-ws3-plug');
        assert.equal(plugReapproved?.trustLevel, 'OWNER_APPROVED');
        assert.equal(plugReapproved?.enabled, true);

        // 5. LAN OPERATOR token cannot hit /bot/plugins/registry/:id/approve or /revoke (403 LAN_SCOPE_FORBIDDEN)
        const issueOpLan = await fetch(`${base}/api/dashboard/lan/tokens`, {
          method: 'POST',
          headers: {
            ...localHdr,
            Authorization: `Bearer ${adminAuth.token}`,
            'x-cuyara-owner-token': ownerSec.ownerToken,
            'x-cuyara-owner-reauth': ownerSec.reauthToken,
          },
          body: JSON.stringify({ label: 'Tablet Operator', scope: 'OPERATOR', autoStart: true }),
        });
        assert.equal(issueOpLan.status, 200);
        const opLanJson = (await issueOpLan.json()) as { token: string };
        const lanBase = `http://127.0.0.1:${handle.lanDashboard.getStatus().port}`;

        const opRevokeRes = await fetch(`${lanBase}/api/bot/plugins/registry/custom-ws3-plug/revoke`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${adminAuth.token}`,
            'x-cuyara-dashboard-token': opLanJson.token,
            'x-cuyara-owner-token': ownerSec.ownerToken,
            'x-cuyara-owner-reauth': ownerSec.reauthToken,
          },
        });
        assert.equal(opRevokeRes.status, 403);
        const opRevokeBody = (await opRevokeRes.json()) as { code?: string };
        assert.equal(opRevokeBody.code, 'LAN_SCOPE_FORBIDDEN');
      } finally {
        await handle.close();
        fs.rmSync(path.join(process.cwd(), 'plugins', 'custom-ws3-plug'), {
          recursive: true,
          force: true,
        });
      }
    }
  );
});
