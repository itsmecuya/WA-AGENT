import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  WAProto,
  WAMessageStatus,
  type BinaryNode,
  type WAMessage,
  type WASocket,
} from '@whiskeysockets/baileys';
import { startCuyaraServer } from '../server.ts';
import { DEFAULT_AUTOREADSTORY_CONFIG } from '../src/core/botBridge.ts';
import { CommandHandler } from './commandHandler.ts';
import { ConfigManager, DEFAULT_SERVER_CONFIG } from './configManager.ts';
import { ContactManager } from './contactManager.ts';
import { StructuredBotLogger } from './logger.ts';
import { MultiBotManager } from './multiBotManager.ts';
import { RemoteRelayHub } from './remoteRelayHub.ts';
import { WhatsAppBotRuntime } from './whatsappRuntime.ts';

function makeTempDir(prefix: string): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function seedRegisteredCreds(workspaceDir: string, phone = '628111000888'): void {
  const authDir = path.join(workspaceDir, 'auth_info_baileys');
  fs.mkdirSync(authDir, { recursive: true });
  fs.writeFileSync(
    path.join(authDir, 'creds.json'),
    JSON.stringify({
      registered: true,
      me: { id: `${phone}:1@s.whatsapp.net`, name: 'QuickReplyConfigTestBot' },
    }),
    'utf8'
  );
}

function createHarnessSocket(botPhone = '628111000888') {
  const ev = new EventEmitter();
  const relayedMessages: Array<{ jid: string; message: WAProto.IMessage; messageId?: string }> = [];
  const sentMessages: Array<{ jid: string; payload: Record<string, unknown> }> = [];
  let seq = 0;

  const sock = {
    ev,
    user: { id: `${botPhone}:1@s.whatsapp.net`, name: 'CUYARA-Config-Test' },
    ws: { isOpen: true, readyState: 1, close: () => undefined },
    sendPresenceUpdate: async () => undefined,
    readMessages: async () => undefined,
    signalRepository: {
      lidMapping: {
        getPNForLID: async () => undefined,
        getLIDForPN: async () => undefined,
      },
    },
    relayMessage: async (
      jid: string,
      message: WAProto.IMessage,
      opts: { messageId?: string; additionalNodes?: BinaryNode[] }
    ) => {
      seq += 1;
      const msgId = opts?.messageId || `REL_${seq}`;
      relayedMessages.push({ jid, message, messageId: msgId });
      setTimeout(() => {
        ev.emit('messages.update', [
          {
            key: { remoteJid: jid, fromMe: true, id: msgId },
            update: { status: WAMessageStatus.DELIVERY_ACK },
          },
        ]);
      }, 10);
      return msgId;
    },
    sendMessage: async (jid: string, payload: Record<string, unknown>) => {
      seq += 1;
      const id = `SENT_${seq}`;
      sentMessages.push({ jid, payload });
      return { key: { remoteJid: jid, fromMe: true, id } };
    },
  } as unknown as WASocket;

  return { ev, sock, relayedMessages, sentMessages };
}

async function startConnectedRuntime(
  workspaceDir: string,
  harness: ReturnType<typeof createHarnessSocket>,
  options?: { quickReplyAckTimeoutMs?: number }
): Promise<WhatsAppBotRuntime> {
  seedRegisteredCreds(workspaceDir);
  const rt = new WhatsAppBotRuntime(workspaceDir, {
    botId: 'default',
    botLabel: 'ConfigTestBot',
    createSocket: () => harness.sock,
    networkConnectivityProbe: async () => true,
    socketHealthProbe: async () => true,
    quickReplyAckTimeoutMs: options?.quickReplyAckTimeoutMs ?? 100,
  });
  await rt.startBot();
  harness.ev.emit('connection.update', { connection: 'open' });
  await new Promise((r) => setTimeout(r, 35));
  harness.relayedMessages.length = 0;
  harness.sentMessages.length = 0;
  return rt;
}

test('Regression 1: Default install keeps numbered text as default (nativeInteractiveEnabled=false, nativeQuickReplyTestEnabled=false)', async () => {
  assert.equal(DEFAULT_SERVER_CONFIG.nativeQuickReplyTestEnabled, false);
  assert.equal(DEFAULT_SERVER_CONFIG.nativeInteractiveEnabled, false);
  assert.equal(DEFAULT_AUTOREADSTORY_CONFIG.nativeQuickReplyTestEnabled, false);
  assert.equal(DEFAULT_AUTOREADSTORY_CONFIG.nativeInteractiveEnabled, false);

  const dir = makeTempDir('cuyara-qr-cfg1-');
  const harness = createHarnessSocket();
  const rt = await startConnectedRuntime(dir, harness);

  assert.equal(rt.getConfig().nativeQuickReplyTestEnabled, false);
  assert.equal(rt.getConfig().nativeInteractiveEnabled, false);

  const diag = rt.getConfigDiagnostics();
  assert.equal(diag.nativeQuickReplyTestEnabled, false);
  assert.equal(diag.nativeInteractiveEnabled, false);
  assert.equal(diag.restartRequired, false);
  assert.match(diag.configFileLabel, /config\.json$/);

  const cmdRes = await rt.executeCommand('#testbutton', 'DASHBOARD', true);
  assert.equal(cmdRes.ok, false);
  assert.match(cmdRes.output, /nativeQuickReplyTestEnabled=false/);
  assert.match(cmdRes.output, /nativeInteractiveEnabled:\s*false/);
  assert.match(cmdRes.output, /Sumber konfigurasi:/);
  assert.match(cmdRes.output, /set testbutton on/);

  // Incoming WhatsApp #testbutton from owner while disabled must not relay native card
  harness.ev.emit('messages.upsert', {
    type: 'notify',
    messages: [
      {
        key: { remoteJid: '628111000888@s.whatsapp.net', fromMe: true, id: 'IN_DISABLED_1' },
        message: { conversation: '#testbutton' },
      } as WAMessage,
    ],
  });
  await new Promise((r) => setTimeout(r, 40));
  assert.equal(harness.relayedMessages.length, 0);
  await rt.stopBot();
});

test('Regression 2: Legacy config.json and global-config.json migrate missing interactive flags to false', () => {
  const dir = makeTempDir('cuyara-qr-cfg2-');
  const legacyConfig = {
    autoReadStatus: true,
    autoLikeStatus: false,
    downloadMediaStatus: true,
    sensorNomor: false,
    antiTelpon: false,
    autoKickStory: false,
    viewOnce: true,
    antiDeleteMessage: true,
    antiEditMessage: true,
    accessMode: 'SELF',
    language: 'id',
    emojis: ['❤️'],
    blackList: [],
    whiteList: [],
    priorityNumbers: [],
    forwardTargetMode: 'OWNER',
    forwardTargetJid: '',
    reconnectNotifyDeveloperEnabled: true,
    reconnectNotifyDeveloperNumber: '628172300004',
  };
  fs.writeFileSync(path.join(dir, 'config.json'), JSON.stringify(legacyConfig, null, 2), 'utf8');
  fs.writeFileSync(
    path.join(dir, 'global-config.json'),
    JSON.stringify(legacyConfig, null, 2),
    'utf8'
  );

  const cm = new ConfigManager(dir);
  assert.equal(cm.get().nativeQuickReplyTestEnabled, false);
  assert.equal(cm.get().nativeInteractiveEnabled, false);
  assert.equal(cm.get().autoReadStatus, true);

  const migratedDisk = JSON.parse(fs.readFileSync(path.join(dir, 'config.json'), 'utf8')) as Record<
    string,
    unknown
  >;
  assert.equal(migratedDisk.nativeQuickReplyTestEnabled, false);
  assert.equal(migratedDisk.nativeInteractiveEnabled, false);

  const mbm = new MultiBotManager(dir);
  const globalCfg = mbm.getGlobalConfig();
  assert.equal(globalCfg.nativeQuickReplyTestEnabled, false);
  assert.equal(globalCfg.nativeInteractiveEnabled, false);
  const migratedGlobalDisk = JSON.parse(
    fs.readFileSync(path.join(dir, 'global-config.json'), 'utf8')
  ) as Record<string, unknown>;
  assert.equal(migratedGlobalDisk.nativeQuickReplyTestEnabled, false);
  assert.equal(migratedGlobalDisk.nativeInteractiveEnabled, false);
});

test('Regression 3: External edit on config.json hot-syncs into active runtime without restart and survives unrelated updates', async () => {
  const dir = makeTempDir('cuyara-qr-cfg3-');
  const harness = createHarnessSocket();
  const rt = await startConnectedRuntime(dir, harness, { quickReplyAckTimeoutMs: 120 });

  assert.equal(rt.getConfig().nativeQuickReplyTestEnabled, false);

  // Simulate operator manually editing config.json while runtime is already running
  const cfgPath = path.join(dir, 'config.json');
  const onDisk = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as Record<string, unknown>;
  onDisk.nativeQuickReplyTestEnabled = true;
  fs.writeFileSync(cfgPath, JSON.stringify(onDisk, null, 2), 'utf8');
  const futureTime = new Date(Date.now() + 2000);
  fs.utimesSync(cfgPath, futureTime, futureTime);

  assert.equal(rt.getConfig().nativeQuickReplyTestEnabled, true);
  assert.equal(rt.getConfig().nativeInteractiveEnabled, false);
  const diag = rt.getConfigDiagnostics();
  assert.equal(diag.reloadedFromDiskOnSync, true);
  assert.equal(diag.lastUpdateChannel, 'DISK_HOT_RELOAD');

  // Updating an unrelated field must preserve the synced true value
  const afterUnrelated = rt.updateConfig({ autoReadStatus: true });
  assert.equal(afterUnrelated.nativeQuickReplyTestEnabled, true);
  assert.equal(afterUnrelated.nativeInteractiveEnabled, false);

  // Active runtime now executes #testbutton in private chat without restart
  harness.ev.emit('messages.upsert', {
    type: 'notify',
    messages: [
      {
        key: { remoteJid: '628222333444@s.whatsapp.net', fromMe: false, id: 'IN_HOT_1' },
        message: { conversation: '#testbutton' },
      } as WAMessage,
    ],
  });
  await new Promise((r) => setTimeout(r, 40));
  // SELF mode ignores non-owner; test with owner JID
  harness.ev.emit('messages.upsert', {
    type: 'notify',
    messages: [
      {
        key: { remoteJid: '628111000888@s.whatsapp.net', fromMe: true, id: 'IN_HOT_OWNER' },
        message: { conversation: '#testbutton' },
      } as WAMessage,
    ],
  });
  await new Promise((r) => setTimeout(r, 60));
  assert.equal(harness.relayedMessages.length, 1);

  await rt.stopBot();
});

test('Regression 4: Owner #set testbutton on/off applies live on active runtime while blocking non-owner', async () => {
  const dir = makeTempDir('cuyara-qr-cfg4-');
  const harness = createHarnessSocket();
  const rt = await startConnectedRuntime(dir, harness, { quickReplyAckTimeoutMs: 120 });
  const ownerJid = '628111000888@s.whatsapp.net';

  // Non-owner cannot toggle or inspect diagnostics
  const cm = new ConfigManager(dir);
  const contacts = new ContactManager(dir);
  const logger = new StructuredBotLogger(50);
  const cmdHandler = new CommandHandler({
    configManager: cm,
    contactManager: contacts,
    logger,
    getUptimeMs: () => 1000,
    isConnected: () => true,
    postStory: async () => ({
      accepted: true,
      isMock: true,
      commandPreview: '',
      message: 'ok',
    }),
  });
  const nonOwnerSet = await cmdHandler.execute('#set testbutton on', 'WHATSAPP', false, {
    remoteJid: '628999888777@s.whatsapp.net',
  });
  assert.equal(nonOwnerSet.ok, false);
  assert.match(nonOwnerSet.output, /ditolak|owner/i);
  assert.equal(cm.get().nativeQuickReplyTestEnabled, false);

  const nonOwnerDiag = await cmdHandler.execute('#testbutton diag', 'WHATSAPP', false, {
    remoteJid: '628999888777@s.whatsapp.net',
  });
  assert.equal(nonOwnerDiag.ok, false);
  assert.match(nonOwnerDiag.output, /ditolak|restricted/i);

  // Owner enables via WhatsApp command on live runtime
  harness.ev.emit('messages.upsert', {
    type: 'notify',
    messages: [
      {
        key: { remoteJid: ownerJid, fromMe: true, id: 'IN_SET_ON' },
        message: { conversation: '#set testbutton on' },
      } as WAMessage,
    ],
  });
  await new Promise((r) => setTimeout(r, 40));
  assert.equal(rt.getConfig().nativeQuickReplyTestEnabled, true);
  assert.equal(rt.getConfig().nativeInteractiveEnabled, false);
  const enableAckText = String(harness.sentMessages.at(-1)?.payload?.text ?? '');
  assert.match(enableAckText, /nativeQuickReplyTestEnabled:\s*true/);
  assert.match(enableAckText, /nativeInteractiveEnabled:\s*false/);
  assert.match(enableAckText, /tanpa restart/i);

  // #testbutton diag returns safe diagnostics as text (NOT triggering relayMessage)
  harness.ev.emit('messages.upsert', {
    type: 'notify',
    messages: [
      {
        key: { remoteJid: ownerJid, fromMe: true, id: 'IN_DIAG_1' },
        message: { conversation: '#testbutton diag' },
      } as WAMessage,
    ],
  });
  await new Promise((r) => setTimeout(r, 40));
  assert.equal(harness.relayedMessages.length, 0);
  const diagText = String(harness.sentMessages.at(-1)?.payload?.text ?? '');
  assert.match(diagText, /nativeQuickReplyTestEnabled:\s*true/);
  assert.match(diagText, /nativeInteractiveEnabled:\s*false/);
  assert.match(diagText, /Sumber Konfigurasi:/);

  // Now #testbutton relays the isolated 2-button quick_reply test
  harness.ev.emit('messages.upsert', {
    type: 'notify',
    messages: [
      {
        key: { remoteJid: ownerJid, fromMe: true, id: 'IN_TESTBTN_ON' },
        message: { conversation: '#testbutton' },
      } as WAMessage,
    ],
  });
  await new Promise((r) => setTimeout(r, 60));
  assert.equal(harness.relayedMessages.length, 1);

  // Owner disables via #set testbutton off -> immediately stops #testbutton
  harness.ev.emit('messages.upsert', {
    type: 'notify',
    messages: [
      {
        key: { remoteJid: ownerJid, fromMe: true, id: 'IN_SET_OFF' },
        message: { conversation: '#set testbutton off' },
      } as WAMessage,
    ],
  });
  await new Promise((r) => setTimeout(r, 40));
  assert.equal(rt.getConfig().nativeQuickReplyTestEnabled, false);
  assert.equal(rt.getConfig().nativeInteractiveEnabled, false);

  harness.relayedMessages.length = 0;
  harness.ev.emit('messages.upsert', {
    type: 'notify',
    messages: [
      {
        key: { remoteJid: ownerJid, fromMe: true, id: 'IN_TESTBTN_OFF' },
        message: { conversation: '#testbutton' },
      } as WAMessage,
    ],
  });
  await new Promise((r) => setTimeout(r, 40));
  assert.equal(harness.relayedMessages.length, 0);

  await rt.stopBot();
});

test('Regression 5: Official HTTP API endpoints (/api/bot/config, /api/bots/:botId/config, /api/bots/global-config, diagnostics) update active runtime cleanly without exposing secrets', async () => {
  const dir = makeTempDir('cuyara-qr-cfg5-');
  const prevRequireAuth = process.env.CUYARA_REQUIRE_AUTH;
  process.env.CUYARA_REQUIRE_AUTH = 'false';

  const handle = await startCuyaraServer({
    port: 0,
    host: '127.0.0.1',
    storageDir: dir,
    skipViteMiddleware: true,
  });

  try {
    const baseUrl = `http://127.0.0.1:${handle.port}`;
    const headers = { 'Content-Type': 'application/json' };

    // 1. Fresh server defaults both nativeQuickReplyTestEnabled and nativeInteractiveEnabled to false
    const initDiagRes = await fetch(`${baseUrl}/api/bot/config/diagnostics`);
    assert.equal(initDiagRes.status, 200);
    const initDiag = (await initDiagRes.json()) as Record<string, unknown>;
    assert.equal(initDiag.nativeQuickReplyTestEnabled, false);
    assert.equal(initDiag.nativeInteractiveEnabled, false);
    assert.equal(initDiag.restartRequired, false);

    // Diagnostics never include secret keys, tokens, pairing codes, or numbers
    const serializedDiag = JSON.stringify(initDiag).toLowerCase();
    assert.equal(serializedDiag.includes('token'), false);
    assert.equal(serializedDiag.includes('secret'), false);
    assert.equal(serializedDiag.includes('pairing'), false);
    assert.equal(serializedDiag.includes('password'), false);

    // 2. PUT /api/bots/default/config activates on default runtime without restart
    const putBotRes = await fetch(`${baseUrl}/api/bots/default/config`, {
      method: 'PUT',
      headers,
      body: JSON.stringify({ nativeQuickReplyTestEnabled: true }),
    });
    assert.equal(putBotRes.status, 200);
    const updatedBotCfg = (await putBotRes.json()) as Record<string, unknown>;
    assert.equal(updatedBotCfg.nativeQuickReplyTestEnabled, true);
    assert.equal(updatedBotCfg.nativeInteractiveEnabled, false);

    const getBotRes = await fetch(`${baseUrl}/api/bots/default/config`);
    assert.equal(getBotRes.status, 200);
    const fetchedBotCfg = (await getBotRes.json()) as Record<string, unknown>;
    assert.equal(fetchedBotCfg.nativeQuickReplyTestEnabled, true);
    assert.equal(fetchedBotCfg.nativeInteractiveEnabled, false);

    const activeRuntime = handle.multiBotManager.getRuntime('default');
    assert.equal(activeRuntime.getConfig().nativeQuickReplyTestEnabled, true);
    assert.equal(activeRuntime.getConfig().nativeInteractiveEnabled, false);

    // 3. PUT /api/bot/config disables it cleanly
    const putActiveRes = await fetch(`${baseUrl}/api/bot/config`, {
      method: 'PUT',
      headers,
      body: JSON.stringify({ nativeQuickReplyTestEnabled: false }),
    });
    assert.equal(putActiveRes.status, 200);
    assert.equal(activeRuntime.getConfig().nativeQuickReplyTestEnabled, false);

    // 4. PUT /api/bots/global-config rejects non-boolean flag garbage with HTTP 400 and preserves existing values
    const putGlobalBadRes = await fetch(`${baseUrl}/api/bots/global-config`, {
      method: 'PUT',
      headers,
      body: JSON.stringify({
        config: { nativeQuickReplyTestEnabled: 'yes_please', nativeInteractiveEnabled: 'true' },
        applyToExistingBots: true,
      }),
    });
    assert.equal(putGlobalBadRes.status, 400);
    assert.equal(activeRuntime.getConfig().nativeQuickReplyTestEnabled, false);
    assert.equal(activeRuntime.getConfig().nativeInteractiveEnabled, false);

    const putGlobalTrueRes = await fetch(`${baseUrl}/api/bots/global-config`, {
      method: 'PUT',
      headers,
      body: JSON.stringify({
        config: { nativeQuickReplyTestEnabled: true },
        applyToExistingBots: true,
      }),
    });
    assert.equal(putGlobalTrueRes.status, 200);
    assert.equal(activeRuntime.getConfig().nativeQuickReplyTestEnabled, true);
    assert.equal(activeRuntime.getConfig().nativeInteractiveEnabled, false);

    const botDiagRes = await fetch(`${baseUrl}/api/bots/default/config/diagnostics`);
    assert.equal(botDiagRes.status, 200);
    const botDiag = (await botDiagRes.json()) as Record<string, unknown>;
    assert.equal(botDiag.botId, 'default');
    assert.equal(botDiag.nativeQuickReplyTestEnabled, true);
    assert.equal(botDiag.nativeInteractiveEnabled, false);

    // #menu, #help, #bantuan, #fitur, #status stay healthy and #status exposes safe diagnostics
    const statusCmd = await activeRuntime.executeCommand('#status', 'DASHBOARD', true);
    assert.equal(statusCmd.ok, true);
    assert.match(statusCmd.output, /nativeQuickReplyTestEnabled=true/);
    assert.match(statusCmd.output, /nativeInteractiveEnabled=false/);

    for (const cmd of ['#menu', '#fitur', '#help', '#bantuan', '#ping']) {
      const res = await activeRuntime.executeCommand(cmd, 'DASHBOARD', true);
      assert.equal(res.ok, true);
      assert.ok(res.output.trim().length > 0);
    }
  } finally {
    await handle.close();
    if (prevRequireAuth === undefined) {
      delete process.env.CUYARA_REQUIRE_AUTH;
    } else {
      process.env.CUYARA_REQUIRE_AUTH = prevRequireAuth;
    }
  }
});

test('Regression 6 (Security Audit): Auth, cross-bot isolation, RBAC, allowlist/boolean validation, mass assignment, fail-closed hot-reload, and owner commands', async () => {
  const dir = makeTempDir('cuyara-qr-sec-audit-');
  const prevRequireAuth = process.env.CUYARA_REQUIRE_AUTH;
  process.env.CUYARA_REQUIRE_AUTH = 'true';

  const handle = await startCuyaraServer({
    port: 0,
    host: '127.0.0.1',
    storageDir: dir,
    skipViteMiddleware: true,
  });

  try {
    const baseUrl = `http://127.0.0.1:${handle.port}`;
    const jsonHeaders = { 'Content-Type': 'application/json' };

    // 1. Anonymous requests rejected (401) across all 5 audited config endpoints when auth is enforced
    for (const [method, endpoint, body] of [
      ['GET', '/api/bots/default/config', undefined],
      ['PUT', '/api/bots/default/config', { nativeQuickReplyTestEnabled: true }],
      ['GET', '/api/bots/default/config/diagnostics', undefined],
      ['GET', '/api/bot/config/diagnostics', undefined],
      ['PUT', '/api/bot/config', { nativeQuickReplyTestEnabled: true }],
      ['GET', '/api/bot/config', undefined],
      ['PUT', '/api/bots/global-config', { config: { nativeQuickReplyTestEnabled: true } }],
    ] as const) {
      const res = await fetch(`${baseUrl}${endpoint}`, {
        method,
        headers: body ? jsonHeaders : undefined,
        body: body ? JSON.stringify(body) : undefined,
      });
      assert.equal(res.status, 401, `Anonymous ${method} ${endpoint} must return 401`);
    }

    // Bootstrap primary admin & configure Owner PIN + register two separate user accounts
    const adminBootRes = await fetch(`${baseUrl}/api/auth/bootstrap-admin`, {
      method: 'POST',
      headers: jsonHeaders,
      body: JSON.stringify({
        username: 'secadmin',
        password: 'AdminPassword#2026',
        displayName: 'Security Admin',
      }),
    });
    assert.equal(adminBootRes.status, 200);
    const adminBootJson = (await adminBootRes.json()) as { token: string };
    const adminToken = adminBootJson.token;

    const ownerSetupRes = await fetch(`${baseUrl}/api/security/owner/setup`, {
      method: 'POST',
      headers: { ...jsonHeaders, Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ pin: '246810' }),
    });
    assert.equal(ownerSetupRes.status, 200);
    const ownerSetupJson = (await ownerSetupRes.json()) as { ownerToken: string; reauthToken: string };
    const ownerToken = ownerSetupJson.ownerToken;
    const reauthToken = ownerSetupJson.reauthToken;

    // Even with valid Bearer token, missing Owner PIN lock token returns 401 OWNER_LOCKED
    for (const [method, endpoint, body] of [
      ['GET', '/api/bots/default/config', undefined],
      ['PUT', '/api/bots/default/config', { nativeQuickReplyTestEnabled: true }],
      ['GET', '/api/bots/default/config/diagnostics', undefined],
      ['GET', '/api/bot/config/diagnostics', undefined],
      ['PUT', '/api/bot/config', { nativeQuickReplyTestEnabled: true }],
    ] as const) {
      const lockedRes = await fetch(`${baseUrl}${endpoint}`, {
        method,
        headers: {
          ...(body ? jsonHeaders : {}),
          Authorization: `Bearer ${adminToken}`,
        },
        body: body ? JSON.stringify(body) : undefined,
      });
      assert.equal(lockedRes.status, 401);
      const lockedJson = (await lockedRes.json()) as { code?: string };
      assert.equal(lockedJson.code, 'OWNER_LOCKED');
    }

    const adminAuthHeaders = {
      ...jsonHeaders,
      Authorization: `Bearer ${adminToken}`,
      'x-cuyara-owner-token': ownerToken,
    };

    // Enable self-registration for multi-user cross-bot ownership test
    const policyRes = await fetch(`${baseUrl}/api/auth/policy`, {
      method: 'PUT',
      headers: { ...adminAuthHeaders, 'x-cuyara-owner-reauth': reauthToken },
      body: JSON.stringify({ allowSelfRegistration: true, defaultMaxBotsPerUser: 3 }),
    });
    assert.equal(policyRes.status, 200);

    const regARes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: jsonHeaders,
      body: JSON.stringify({ username: 'usera', password: 'UserAPass#2026', displayName: 'User A' }),
    });
    assert.equal(regARes.status, 200);
    const userAToken = ((await regARes.json()) as { token: string }).token;

    const regBRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: jsonHeaders,
      body: JSON.stringify({ username: 'userb', password: 'UserBPass#2026', displayName: 'User B' }),
    });
    assert.equal(regBRes.status, 200);
    const userBToken = ((await regBRes.json()) as { token: string }).token;

    const userAHeaders = {
      ...jsonHeaders,
      Authorization: `Bearer ${userAToken}`,
      'x-cuyara-owner-token': ownerToken,
    };
    const userBHeaders = {
      ...jsonHeaders,
      Authorization: `Bearer ${userBToken}`,
      'x-cuyara-owner-token': ownerToken,
    };

    const createBotARes = await fetch(`${baseUrl}/api/bots`, {
      method: 'POST',
      headers: userAHeaders,
      body: JSON.stringify({ label: 'Alpha UserA Bot', inheritGlobalConfig: false }),
    });
    assert.equal(createBotARes.status, 200);
    const botAId = ((await createBotARes.json()) as { bot: { id: string } }).bot.id;

    const createBotBRes = await fetch(`${baseUrl}/api/bots`, {
      method: 'POST',
      headers: userBHeaders,
      body: JSON.stringify({ label: 'Beta UserB Bot', inheritGlobalConfig: false }),
    });
    assert.equal(createBotBRes.status, 200);
    const botBId = ((await createBotBRes.json()) as { bot: { id: string } }).bot.id;

    // 2. Cross-bot ownership checks + nonexistent botId must NOT fall back to default
    for (const [method, endpoint, headers, body] of [
      ['GET', `/api/bots/${botBId}/config`, userAHeaders, undefined],
      ['PUT', `/api/bots/${botBId}/config`, userAHeaders, { nativeQuickReplyTestEnabled: true }],
      ['GET', `/api/bots/${botBId}/config/diagnostics`, userAHeaders, undefined],
      ['GET', `/api/bot/config?botId=${botBId}`, userAHeaders, undefined],
      ['PUT', `/api/bot/config?botId=${botBId}`, userAHeaders, { nativeQuickReplyTestEnabled: true }],
      ['GET', `/api/bot/config/diagnostics?botId=${botBId}`, userAHeaders, undefined],
      ['PUT', '/api/bot/config', { ...userAHeaders, 'x-bot-id': botBId }, { nativeQuickReplyTestEnabled: true }],
      ['GET', '/api/bots/default/config', userAHeaders, undefined],
      ['PUT', '/api/bots/default/config', userAHeaders, { nativeQuickReplyTestEnabled: true }],
    ] as const) {
      const res = await fetch(`${baseUrl}${endpoint}`, {
        method,
        headers,
        body: body ? JSON.stringify(body) : undefined,
      });
      assert.equal(res.status, 403, `Cross-bot ${method} ${endpoint} must return 403`);
    }
    assert.equal(handle.multiBotManager.getRuntime(botBId).getConfig().nativeQuickReplyTestEnabled, false);

    // Nonexistent botId returns 404 (does not silently fall back to 'default')
    for (const [method, endpoint, body] of [
      ['GET', '/api/bots/nonexistent-bot-xyz/config', undefined],
      ['PUT', '/api/bots/nonexistent-bot-xyz/config', { nativeQuickReplyTestEnabled: true }],
      ['GET', '/api/bots/nonexistent-bot-xyz/config/diagnostics', undefined],
      ['GET', '/api/bot/config?botId=nonexistent-bot-xyz', undefined],
      ['PUT', '/api/bot/config?botId=nonexistent-bot-xyz', { nativeQuickReplyTestEnabled: true }],
    ] as const) {
      const nfRes = await fetch(`${baseUrl}${endpoint}`, {
        method,
        headers: adminAuthHeaders,
        body: body ? JSON.stringify(body) : undefined,
      });
      assert.equal(nfRes.status, 404, `Nonexistent ${method} ${endpoint} must return 404`);
    }
    assert.equal(handle.multiBotManager.getRuntime('default').getConfig().nativeQuickReplyTestEnabled, false);

    // 3. Unauthorized config keys, mass assignment, prototype pollution, and non-boolean values rejected (400)
    const badPayloads = [
      { unknownKey: true },
      { isAdmin: true, role: 'ADMIN' },
      { nativeQuickReplyTestEnabled: 'true' },
      { nativeQuickReplyTestEnabled: 1 },
      { nativeQuickReplyTestEnabled: null },
      { nativeInteractiveEnabled: 'false' },
      { language: 'fr' },
      { accessMode: 'ADMIN_ALL' },
      { privacySettings: { markOnlineOnConnect: 'yes', injectedField: 1 } },
      '__PROTO_INJECTION__',
    ] as const;

    for (const targetEndpoint of [
      `/api/bots/${botAId}/config`,
      `/api/bot/config?botId=${botAId}`,
    ]) {
      for (const payload of badPayloads) {
        const rawBody =
          payload === '__PROTO_INJECTION__'
            ? '{"nativeQuickReplyTestEnabled":true,"__proto__":{"polluted":true}}'
            : JSON.stringify(payload);
        const badRes = await fetch(`${baseUrl}${targetEndpoint}`, {
          method: 'PUT',
          headers: userAHeaders,
          body: rawBody,
        });
        assert.equal(badRes.status, 400, `Expected 400 on ${targetEndpoint} for ${rawBody}`);
      }
    }

    // Mass assignment on global-config rejected (both wrapper extra keys and non-boolean config fields)
    const globalBad1 = await fetch(`${baseUrl}/api/bots/global-config`, {
      method: 'PUT',
      headers: { ...adminAuthHeaders, 'x-cuyara-owner-reauth': reauthToken },
      body: JSON.stringify({ applyToExistingBots: true, injectedGlobal: 'bad' }),
    });
    assert.equal(globalBad1.status, 400);

    const globalBad2 = await fetch(`${baseUrl}/api/bots/global-config`, {
      method: 'PUT',
      headers: { ...adminAuthHeaders, 'x-cuyara-owner-reauth': reauthToken },
      body: JSON.stringify({ config: { nativeQuickReplyTestEnabled: 1, secretKey: 'abc' }, applyToExistingBots: true }),
    });
    assert.equal(globalBad2.status, 400);

    const globalJsonDisk = fs.readFileSync(path.join(dir, 'global-config.json'), 'utf8');
    assert.equal(globalJsonDisk.includes('applyToExistingBots'), false);
    assert.equal(globalJsonDisk.includes('injectedGlobal'), false);
    assert.equal(globalJsonDisk.includes('secretKey'), false);

    // 4. Bot A update stays isolated from Bot B & default
    const validUpdateA = await fetch(`${baseUrl}/api/bots/${botAId}/config`, {
      method: 'PUT',
      headers: userAHeaders,
      body: JSON.stringify({ nativeQuickReplyTestEnabled: true }),
    });
    assert.equal(validUpdateA.status, 200);
    assert.equal(handle.multiBotManager.getRuntime(botAId).getConfig().nativeQuickReplyTestEnabled, true);
    assert.equal(handle.multiBotManager.getRuntime(botAId).getConfig().nativeInteractiveEnabled, false);
    assert.equal(handle.multiBotManager.getRuntime(botBId).getConfig().nativeQuickReplyTestEnabled, false);
    assert.equal(handle.multiBotManager.getRuntime('default').getConfig().nativeQuickReplyTestEnabled, false);

    // 5. Secrets, tokens, credentials, pairing codes, and absolute storage paths never leak in GET /config or diagnostics
    handle.multiBotManager.getAiSettingsManager().updateSettings({
      provider: 'gemini',
      model: 'gemini-2.5-flash',
      apiKey: 'AIzaSyFakeSecretAuditKey123456',
    });
    for (const getEp of [
      `/api/bots/${botAId}/config`,
      `/api/bots/${botAId}/config/diagnostics`,
      `/api/bot/config?botId=${botAId}`,
      `/api/bot/config/diagnostics?botId=${botAId}`,
    ]) {
      const res = await fetch(`${baseUrl}${getEp}`, { headers: userAHeaders });
      assert.equal(res.status, 200);
      const text = await res.text();
      assert.equal(text.includes('AIzaSyFakeSecretAuditKey123456'), false);
      assert.equal(text.includes('246810'), false);
      assert.equal(text.includes(adminToken), false);
      assert.equal(text.includes(ownerToken), false);
      assert.equal(text.includes(dir), false, `Diagnostics/config must not leak storage root ${dir}`);
      const lower = text.toLowerCase();
      assert.equal(lower.includes('privatekey'), false);
      assert.equal(lower.includes('pairingcode'), false);
      assert.equal(lower.includes('sessiontoken'), false);
    }

    // 6. RBAC: LAN OPERATOR blocked on PUT /api/bot/config and PUT /api/bots/:botId/config;
    //    Bot-scoped ADMIN_LAN and REMOTE_ADMIN cannot touch other bots or PUT /api/bots/global-config
    const lanAdminIssueRes = await fetch(`${baseUrl}/api/dashboard/lan/tokens`, {
      method: 'POST',
      headers: { ...adminAuthHeaders, 'x-cuyara-owner-reauth': reauthToken },
      body: JSON.stringify({ label: 'Scoped LAN Admin', scope: 'ADMIN_LAN', botId: 'default', autoStart: true }),
    });
    assert.equal(lanAdminIssueRes.status, 200);
    const lanAdminToken = ((await lanAdminIssueRes.json()) as { token: string }).token;

    const lanOpIssueRes = await fetch(`${baseUrl}/api/dashboard/lan/tokens`, {
      method: 'POST',
      headers: { ...adminAuthHeaders, 'x-cuyara-owner-reauth': reauthToken },
      body: JSON.stringify({ label: 'LAN Operator', scope: 'OPERATOR', autoStart: true }),
    });
    assert.equal(lanOpIssueRes.status, 200);
    const lanOpToken = ((await lanOpIssueRes.json()) as { token: string }).token;
    const lanBase = `http://127.0.0.1:${handle.lanDashboard.getStatus().port}`;

    // LAN OPERATOR blocked on PUT /api/bot/config and PUT /api/bots/default/config
    for (const ep of ['/api/bot/config', '/api/bots/default/config']) {
      const opPutRes = await fetch(`${lanBase}${ep}`, {
        method: 'PUT',
        headers: {
          ...adminAuthHeaders,
          'x-cuyara-dashboard-token': lanOpToken,
        },
        body: JSON.stringify({ nativeQuickReplyTestEnabled: true }),
      });
      assert.equal(opPutRes.status, 403, `LAN OPERATOR must be blocked on PUT ${ep}`);
    }

    // Bot-scoped ADMIN_LAN (bound to 'default') blocked from cross-bot access and global-config
    const lanCrossBotRes = await fetch(`${lanBase}/api/bots/${botAId}/config`, {
      headers: {
        ...adminAuthHeaders,
        'x-cuyara-dashboard-token': lanAdminToken,
      },
    });
    assert.equal(lanCrossBotRes.status, 403);

    const lanScopedGlobalRes = await fetch(`${lanBase}/api/bots/global-config`, {
      method: 'PUT',
      headers: {
        ...adminAuthHeaders,
        'x-cuyara-owner-reauth': reauthToken,
        'x-cuyara-dashboard-token': lanAdminToken,
      },
      body: JSON.stringify({ config: { nativeQuickReplyTestEnabled: true }, applyToExistingBots: true }),
    });
    assert.equal(lanScopedGlobalRes.status, 403);

    // Enable remote relay tunnel & test REMOTE OPERATOR + bot-scoped REMOTE_ADMIN
    const prevAllowLocalRelay = process.env.CUYARA_ALLOW_LOCAL_RELAY;
    process.env.CUYARA_ALLOW_LOCAL_RELAY = '1';
    const relayHub = new RemoteRelayHub();
    const relayHttp = http.createServer((req, res) => {
      void relayHub.handleHttpRequest(req, res).then((handled) => {
        if (!handled) {
          res.writeHead(404);
          res.end();
        }
      });
    });
    relayHttp.on('upgrade', (req, socket, head) => {
      if (!relayHub.handleUpgrade(req, socket, head)) {
        socket.destroy();
      }
    });
    await new Promise<void>((resolve) => relayHttp.listen(0, '127.0.0.1', resolve));
    const relayPort = (relayHttp.address() as { port: number }).port;
    try {
      const remoteEnableRes = await fetch(`${baseUrl}/api/remote/relay/config`, {
        method: 'POST',
        headers: { ...adminAuthHeaders, 'x-cuyara-owner-reauth': reauthToken },
        body: JSON.stringify({
          enabled: true,
          mode: 'RELAY_TUNNEL',
          relayUrl: `http://127.0.0.1:${relayPort}`,
          hostId: 'hp-sec-audit',
          relaySecret: 'sec-audit-relay-2026',
          allowLocalRelay: true,
        }),
      });
      assert.equal(remoteEnableRes.status, 200);
      for (let i = 0; i < 40; i += 1) {
        if (handle.remoteControl.getTunnelStatus().connected && relayHub.hasConnectedHost('hp-sec-audit')) {
          break;
        }
        await new Promise((r) => setTimeout(r, 25));
      }
      assert.equal(handle.remoteControl.getTunnelStatus().connected, true);
      const tunnelBase = `http://127.0.0.1:${relayPort}/remote/hp-sec-audit`;

      const remoteOpPairRes = await fetch(`${baseUrl}/api/remote/pairings`, {
        method: 'POST',
        headers: { ...adminAuthHeaders, 'x-cuyara-owner-reauth': reauthToken },
        body: JSON.stringify({ deviceLabel: 'Remote Op', scope: 'OPERATOR', ttlMinutes: 15 }),
      });
      assert.equal(remoteOpPairRes.status, 200);
      const remoteOpCode = ((await remoteOpPairRes.json()) as { pairing: { pairingCode: string } }).pairing.pairingCode;
      const remoteOpClaimRes = await fetch(`${tunnelBase}/api/remote/pairings/claim`, {
        method: 'POST',
        headers: jsonHeaders,
        body: JSON.stringify({ pairingCode: remoteOpCode, deviceName: 'Remote Op Device' }),
      });
      assert.equal(remoteOpClaimRes.status, 200);
      const remoteOpToken = ((await remoteOpClaimRes.json()) as { token: string }).token;

      const remoteAdminScopedPairRes = await fetch(`${baseUrl}/api/remote/pairings`, {
        method: 'POST',
        headers: { ...adminAuthHeaders, 'x-cuyara-owner-reauth': reauthToken },
        body: JSON.stringify({ deviceLabel: 'Remote Scoped Admin', scope: 'REMOTE_ADMIN', botId: 'default', ttlMinutes: 15 }),
      });
      assert.equal(remoteAdminScopedPairRes.status, 200);
      const remoteAdminCode = ((await remoteAdminScopedPairRes.json()) as { pairing: { pairingCode: string } }).pairing.pairingCode;
      const remoteAdminClaimRes = await fetch(`${tunnelBase}/api/remote/pairings/claim`, {
        method: 'POST',
        headers: jsonHeaders,
        body: JSON.stringify({ pairingCode: remoteAdminCode, deviceName: 'Remote Scoped Admin Device' }),
      });
      assert.equal(remoteAdminClaimRes.status, 200);
      const remoteAdminToken = ((await remoteAdminClaimRes.json()) as { token: string }).token;

      for (const ep of ['/api/bot/config', '/api/bots/default/config']) {
        const remOpPutRes = await fetch(`${tunnelBase}${ep}`, {
          method: 'PUT',
          headers: {
            ...adminAuthHeaders,
            'x-cuyara-remote-token': remoteOpToken,
          },
          body: JSON.stringify({ nativeQuickReplyTestEnabled: true }),
        });
        assert.equal(remOpPutRes.status, 403, `REMOTE OPERATOR must be blocked on PUT ${ep}`);
      }

      const remCrossBotRes = await fetch(`${tunnelBase}/api/bots/${botAId}/config/diagnostics`, {
        headers: {
          ...adminAuthHeaders,
          'x-cuyara-remote-token': remoteAdminToken,
        },
      });
      assert.equal(remCrossBotRes.status, 403);

      const remScopedGlobalRes = await fetch(`${tunnelBase}/api/bots/global-config`, {
        method: 'PUT',
        headers: {
          ...adminAuthHeaders,
          'x-cuyara-owner-reauth': reauthToken,
          'x-cuyara-remote-token': remoteAdminToken,
        },
        body: JSON.stringify({ config: { nativeQuickReplyTestEnabled: true }, applyToExistingBots: true }),
      });
      assert.equal(remScopedGlobalRes.status, 403);
    } finally {
      await handle.close();
      relayHub.close();
      relayHttp.closeAllConnections?.();
      relayHttp.close();
      if (prevAllowLocalRelay === undefined) {
        delete process.env.CUYARA_ALLOW_LOCAL_RELAY;
      } else {
        process.env.CUYARA_ALLOW_LOCAL_RELAY = prevAllowLocalRelay;
      }
    }
  } finally {
    await handle.close().catch(() => undefined);
    if (prevRequireAuth === undefined) {
      delete process.env.CUYARA_REQUIRE_AUTH;
    } else {
      process.env.CUYARA_REQUIRE_AUTH = prevRequireAuth;
    }
  }
});

test('Regression 7 (Hot-Reload & Non-Owner WA Command): Fail-closed JSON/type handling and strict owner enforcement', async () => {
  const dir = makeTempDir('cuyara-qr-hotreload-sec-');
  const cm = new ConfigManager(dir);
  assert.equal(cm.get().nativeQuickReplyTestEnabled, false);
  assert.equal(cm.get().nativeInteractiveEnabled, false);

  cm.update({ nativeQuickReplyTestEnabled: true });
  assert.equal(cm.get().nativeQuickReplyTestEnabled, true);
  assert.equal(cm.get().nativeInteractiveEnabled, false);

  const cfgPath = path.join(dir, 'config.json');

  // 1. Corrupt JSON fails closed on syncFromDiskIfChanged (does not crash)
  fs.writeFileSync(cfgPath, '{invalid-json', 'utf8');
  assert.equal(cm.syncFromDiskIfChanged(), false);

  // 2. Non-object valid JSON (array / null) fails closed without resetting/crashing
  fs.writeFileSync(cfgPath, '[]', 'utf8');
  assert.equal(cm.syncFromDiskIfChanged(), false);
  fs.writeFileSync(cfgPath, 'null', 'utf8');
  assert.equal(cm.syncFromDiskIfChanged(), false);

  // 3. String "true" in disk JSON fails closed to false (never preserves old true or coerces "true")
  const tamperedRaw = {
    ...DEFAULT_SERVER_CONFIG,
    nativeQuickReplyTestEnabled: 'true',
    nativeInteractiveEnabled: 'true',
  };
  fs.writeFileSync(cfgPath, JSON.stringify(tamperedRaw, null, 2), 'utf8');
  await new Promise((r) => setTimeout(r, 15));
  assert.equal(cm.syncFromDiskIfChanged(), true);
  assert.equal(cm.get().nativeQuickReplyTestEnabled, false);
  assert.equal(cm.get().nativeInteractiveEnabled, false);

  // 3b. Newer disk edit is synced before update() merges an unrelated field (no stale overwrite)
  const newerDiskCfg = {
    ...DEFAULT_SERVER_CONFIG,
    language: 'en',
    nativeQuickReplyTestEnabled: true,
    nativeInteractiveEnabled: false,
  };
  fs.writeFileSync(cfgPath, JSON.stringify(newerDiskCfg, null, 2), 'utf8');
  await new Promise((r) => setTimeout(r, 15));
  const afterPartialUpdate = cm.update({ autoReadStatus: true });
  assert.equal(afterPartialUpdate.language, 'en');
  assert.equal(afterPartialUpdate.nativeQuickReplyTestEnabled, true);
  assert.equal(afterPartialUpdate.nativeInteractiveEnabled, false);
  assert.equal(afterPartialUpdate.autoReadStatus, true);

  // 4. WhatsApp runtime rejects non-owner commands even with spoofed pushName/text and suppresses disabled diagnostics
  const botDir = path.join(dir, 'bot-wa-sec');
  const harness = createHarnessSocket('628111000888');
  const rt = await startConnectedRuntime(botDir, harness);
  rt.updateConfig({ accessMode: 'PUBLIC', nativeQuickReplyTestEnabled: false });

  // Non-owner with spoofed pushName "Owner CUYARA" tries #set testbutton on & #testbutton diag & #testbutton
  for (const text of [
    '#set testbutton on',
    '#set testbutton off',
    '#testbutton diag',
    '#testbutton status',
    '#testbutton',
  ]) {
    harness.sentMessages.length = 0;
    harness.ev.emit('messages.upsert', {
      type: 'notify',
      messages: [
        {
          key: {
            remoteJid: '628999888777@s.whatsapp.net',
            fromMe: false,
            id: `NONOWNER_${Math.random()}`,
          },
          pushName: 'Owner CUYARA Official',
          messageTimestamp: Math.floor(Date.now() / 1000),
          message: { conversation: text },
        } as WAMessage,
      ],
    });
    await new Promise((r) => setTimeout(r, 35));
    assert.equal(rt.getConfig().nativeQuickReplyTestEnabled, false);
    if (harness.sentMessages.length > 0) {
      const replyText = String(harness.sentMessages[0].payload.text ?? '');
      assert.equal(replyText.includes('/api/bot/config'), false);
      assert.equal(replyText.includes('nativeInteractiveEnabled'), false);
      assert.equal(replyText.includes('#set testbutton on'), false);
    }
  }

  // Non-owner #set testbutton direct invocation via executeCommand is rejected
  const nonOwnerSet = await rt.executeCommand('#set testbutton on', 'WHATSAPP', false);
  assert.equal(nonOwnerSet.ok, false);
  assert.equal(rt.getConfig().nativeQuickReplyTestEnabled, false);

  const nonOwnerTestDisabled = await rt.executeCommand('#testbutton', 'WHATSAPP', false);
  assert.equal(nonOwnerTestDisabled.ok, false);
  assert.equal(nonOwnerTestDisabled.output.includes('/api/bot/config'), false);
  assert.equal(nonOwnerTestDisabled.output.includes('nativeInteractiveEnabled'), false);

  await rt.stopBot();
});

