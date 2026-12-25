import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { proto, type WAMessage, type WASocket } from '@whiskeysockets/baileys';
import { AiSettingsManager } from './aiSettingsManager.ts';
import { ConfigManager } from './configManager.ts';
import { ContactManager } from './contactManager.ts';
import { ForwardingRouter } from './forwardingRouter.ts';
import { StructuredBotLogger } from './logger.ts';
import { MessageMonitor } from './messageMonitor.ts';
import { MultiBotManager } from './multiBotManager.ts';
import { OpenPluginHost } from './openPluginHost.ts';
import { PluginStoreManager } from './pluginStore.ts';
import { SecretCrypto } from './secretCrypto.ts';
import {
  CUYARA_STICKER_EXIF_DEFAULTS,
  extractWhatsAppStickerExif,
  injectWhatsAppStickerExif,
} from './stickerPlugin.ts';
import { startCuyaraServer } from '../server.ts';

function makeTempDir(prefix: string): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function createMinimalValidWebpBuffer(): Buffer {
  // Minimal valid RIFF/WEBP with a tiny VP8L lossless chunk (1x1 pixel header bytes)
  const vp8lPayload = Buffer.from([0x2f, 0x00, 0x00, 0x00, 0x00, 0x07, 0x10, 0x11, 0x11]);
  const chunkHeader = Buffer.alloc(8);
  chunkHeader.write('VP8L', 0, 4, 'ascii');
  chunkHeader.writeUInt32LE(vp8lPayload.length, 4);
  const pad = vp8lPayload.length % 2 === 1 ? Buffer.from([0x00]) : Buffer.alloc(0);
  const totalLen = 4 + 8 + vp8lPayload.length + pad.length;
  const riffHeader = Buffer.alloc(12);
  riffHeader.write('RIFF', 0, 4, 'ascii');
  riffHeader.writeUInt32LE(totalLen, 4);
  riffHeader.write('WEBP', 8, 4, 'ascii');
  return Buffer.concat([riffHeader, chunkHeader, vp8lPayload, pad]);
}

test('MultiBotManager isolates sessions, honors initial defaults vs global inheritance, preserves saved settings on reload, and isolates removal', async () => {
  const tmpDir = makeTempDir('cuyara-p3-multibot-');
  try {
    const manager = new MultiBotManager(tmpDir);
    const initialSnap = manager.getSnapshot();
    assert.equal(initialSnap.bots.length, 1);
    assert.equal(initialSnap.bots[0].id, 'default');

    // Verify Section C pairing initial defaults on clean bot
    const defCfg = initialSnap.bots[0].config;
    assert.equal(defCfg.autoReadStatus, false);
    assert.equal(defCfg.autoLikeStatus, false);
    assert.equal(defCfg.downloadMediaStatus, true);
    assert.equal(defCfg.sensorNomor, false);
    assert.equal(defCfg.antiTelpon, false);
    assert.equal(defCfg.autoKickStory, false);
    assert.equal(defCfg.viewOnce, true);
    assert.equal(defCfg.antiDeleteMessage, true);
    assert.equal(defCfg.antiEditMessage, true);

    // Customize global config without applying to existing bots
    manager.updateGlobalConfig(
      {
        autoReadStatus: true,
        autoLikeStatus: true,
        language: 'en',
        priorityNumbers: ['628111222333'],
      },
      false
    );
    assert.equal(manager.getRuntime('default').getConfig().autoReadStatus, false);

    // Add bot A inheriting global config, bot B NOT inheriting global config
    const botA = manager.addBot({ label: 'Bot Cabang A', inheritGlobalConfig: true });
    const botB = manager.addBot({ label: 'Bot Cabang B', inheritGlobalConfig: false });
    assert.notEqual(botA.workspaceDir, botB.workspaceDir);
    assert.notEqual(botA.workspaceDir, initialSnap.bots[0].workspaceDir);
    assert.equal(botA.config.autoReadStatus, true);
    assert.equal(botA.config.language, 'en');
    assert.deepEqual(botA.config.priorityNumbers, ['628111222333']);
    assert.equal(botB.config.autoReadStatus, false);
    assert.equal(botB.config.language, 'id');
    assert.deepEqual(botB.config.priorityNumbers, []);

    // Persist per-bot modification and verify it survives manager reload without being overwritten by global defaults
    manager.getRuntime(botB.id).updateConfig({ viewOnce: false, antiTelpon: true });
    await manager.updateBot(botB.id, { label: 'Bot VIP B', enabled: false });
    await assert.rejects(() => manager.startBot(botB.id), /nonaktif|disabled/i);

    manager.setActiveBotId(botA.id);
    await manager.shutdownAll();

    const reloaded = new MultiBotManager(tmpDir);
    const snap2 = reloaded.getSnapshot();
    assert.equal(snap2.activeBotId, botA.id);
    const reloadedB = snap2.bots.find((b) => b.id === botB.id);
    assert.ok(reloadedB);
    assert.equal(reloadedB.label, 'Bot VIP B');
    assert.equal(reloadedB.enabled, false);
    assert.equal(reloadedB.config.viewOnce, false);
    assert.equal(reloadedB.config.antiTelpon, true);

    // Remove bot B and confirm bot A and default remain intact
    await reloaded.removeBot(botB.id);
    assert.equal(fs.existsSync(botB.workspaceDir), false);
    assert.equal(fs.existsSync(botA.workspaceDir), true);
    assert.equal(reloaded.getSnapshot().bots.some((b) => b.id === botA.id), true);
    assert.equal(reloaded.getSnapshot().bots.some((b) => b.id === 'default'), true);

    await assert.rejects(() => reloaded.removeBot('default'), /tidak dapat dihapus/i);
    await reloaded.shutdownAll();
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Sticker EXIF defaults match WA AGENT brand spec and preserve payload across WebP injection', () => {
  assert.equal(CUYARA_STICKER_EXIF_DEFAULTS.packName, 'WA AGENT * SURYA ALFARIZKY @ITSME.CUYA');
  assert.equal(CUYARA_STICKER_EXIF_DEFAULTS.packId, 'wa.agent.cuya');
  assert.equal(CUYARA_STICKER_EXIF_DEFAULTS.publisher, 'CUYARA / @ITSME.CUYA');

  const rawWebp = createMinimalValidWebpBuffer();
  const withExif = injectWhatsAppStickerExif(rawWebp);
  const parsed = extractWhatsAppStickerExif(withExif);
  assert.ok(parsed);
  assert.equal(parsed['sticker-pack-name'], 'WA AGENT * SURYA ALFARIZKY @ITSME.CUYA');
  assert.equal(parsed['sticker-pack-id'], 'wa.agent.cuya');
  assert.equal(parsed['sticker-pack-publisher'], 'CUYARA / @ITSME.CUYA');
});

test('ForwardingRouter supports category rules and fallback categories, while MessageMonitor tags Bot label and resolves Priority + Anti-Edit/Delete', async () => {
  const tmpDir = makeTempDir('cuyara-p3-route-');
  try {
    const cfg = new ConfigManager(tmpDir);
    cfg.update({
      priorityNumbers: ['628111999000'],
      antiEditMessage: true,
      antiDeleteMessage: true,
      sensorNomor: false,
      forwardTargetMode: 'OWNER',
    });
    const logger = new StructuredBotLogger(100, { botId: 'bot_toko', botLabel: 'Bot Toko' });
    const contacts = new ContactManager(tmpDir);
    const router = new ForwardingRouter(tmpDir, cfg, logger);

    // Configure category rule: SECURITY -> group, STORE_TRANSACTIONS -> admin number
    router.upsertRule({
      scope: 'CATEGORY',
      key: 'SECURITY',
      mode: 'GROUP',
      targetJid: '120363555666777@g.us',
      enabled: true,
    });
    router.upsertRule({
      scope: 'CATEGORY',
      key: 'ADMIN',
      mode: 'NUMBER',
      targetJid: '628555444333',
      enabled: true,
    });

    const sent: Array<{ jid: string; content: Record<string, unknown> }> = [];
    const mockSock = {
      user: { id: '628123450000:1@s.whatsapp.net' },
      signalRepository: {
        lidMapping: {
          getPNForLID: async (lid: string) =>
            lid === '998877665544@lid' ? '628111999000:0@s.whatsapp.net' : null,
        },
      },
      sendMessage: async (jid: string, content: Record<string, unknown>) => {
        sent.push({ jid, content });
        return { key: { id: `OUT_${sent.length}` } };
      },
      updateMediaMessage: async (m: WAMessage) => m,
    } as unknown as WASocket;

    // Fallback category tests
    const prioDest = router.resolveDestination(mockSock, {
      category: 'PRIORITY',
      fallbackCategory: 'SECURITY',
    });
    assert.equal(prioDest.jid, '120363555666777@g.us');

    const storeDest = router.resolveDestination(mockSock, {
      category: 'STORE_TRANSACTIONS',
      fallbackCategory: 'ADMIN',
    });
    assert.equal(storeDest.jid, '628555444333@s.whatsapp.net');

    const monitor = new MessageMonitor(cfg, contacts, logger, {
      patchStats: () => undefined,
      rememberSentId: () => undefined,
      downloadMediaFn: async () => Buffer.from('bytes'),
      resolveDestination: (sock, ctx) => router.resolveDestination(sock, ctx).jid,
      botLabel: 'Bot Toko',
    });

    const msg: WAMessage = {
      key: { remoteJid: '998877665544@lid', id: 'LID_MSG_1', fromMe: false },
      pushName: 'Pelanggan VIP',
      message: { conversation: 'Pesan awal prioritas' },
    };
    assert.deepEqual(monitor.cacheMessage(msg), { outcome: 'INSERTED', evictedCount: 0 });
    const cacheLookup = monitor.inspectCacheLookup('LID_MSG_1', {
      expectedRemoteJid: '998877665544@lid',
      maxAgeMs: 60_000,
    });
    assert.equal(cacheLookup.missReason, 'HIT');
    assert.equal(cacheLookup.entry?.id, 'LID_MSG_1');
    assert.equal(typeof cacheLookup.ageMs, 'number');
    await monitor.handlePriorityPersonalChat(mockSock, msg);
    assert.equal(sent.length, 1);
    assert.equal(sent[0].jid, '120363555666777@g.us');
    assert.equal(String(sent[0].content.text).includes('Bot: Bot Toko'), true);

    await monitor.handlePossibleProtocolOrEdit(mockSock, {
      key: { remoteJid: '998877665544@lid', id: 'EDIT_1', fromMe: false },
      message: {
        protocolMessage: {
          type: proto.Message.ProtocolMessage.Type.MESSAGE_EDIT,
          key: { remoteJid: '998877665544@lid', id: 'LID_MSG_1' },
          editedMessage: { conversation: 'Pesan diubah' },
        },
      },
    });
    assert.equal(sent.length, 2);
    assert.equal(sent[1].jid, '120363555666777@g.us');
    assert.equal(String(sent[1].content.text).includes('Bot: Bot Toko'), true);
    assert.equal(String(sent[1].content.text).includes('Pesan awal prioritas'), true);
    assert.equal(String(sent[1].content.text).includes('Pesan diubah'), true);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('AiSettingsManager encrypts API keys at rest, blocks SSRF baseUrls, supports delete/reset, and MultiBot backup omits secrets', async () => {
  const tmpDir = makeTempDir('cuyara-p3-ai-');
  try {
    const cryptoSvc = new SecretCrypto(tmpDir);
    const logger = new StructuredBotLogger(100);
    const ai = new AiSettingsManager(tmpDir, cryptoSvc, logger);

    const rawSecret = 'sk-proj-superSecretKeyValue998877';
    const updated = ai.updateSettings({
      activeProvider: 'openai',
      provider: 'openai',
      apiKey: rawSecret,
      model: 'gpt-4o-mini',
    });

    assert.equal(updated.activeProvider, 'openai');
    assert.equal(updated.providers.openai.configured, true);
    assert.notEqual(updated.providers.openai.maskedKey, rawSecret);
    assert.equal(updated.providers.openai.maskedKey.includes('••••'), true);

    // Ensure disk file NEVER stores raw plaintext secret
    const onDisk = fs.readFileSync(path.join(tmpDir, 'ai-settings.json'), 'utf8');
    assert.equal(onDisk.includes(rawSecret), false);
    assert.equal(onDisk.includes('v1:'), true);

    // SSRF guard must reject loopback & metadata hosts synchronously
    assert.throws(
      () =>
        ai.updateSettings({
          provider: 'custom',
          baseUrl: 'http://127.0.0.1:8080/v1/chat/completions',
        }),
      /SSRF/i
    );
    assert.throws(
      () =>
        ai.updateSettings({
          provider: 'custom',
          baseUrl: 'http://169.254.169.254/latest/meta-data',
        }),
      /SSRF/i
    );

    // Delete single provider key & reset all
    const afterDelete = ai.deleteProviderKey('openai');
    assert.equal(afterDelete.providers.openai.hasKey, false);
    assert.equal(afterDelete.providers.openai.maskedKey, '');

    ai.updateSettings({ provider: 'openrouter', apiKey: 'or-key-1234567890' });
    const afterReset = ai.resetAll();
    assert.equal(afterReset.activeProvider, 'gemini');
    assert.equal(afterReset.providers.openrouter.hasKey, false);

    // Verify Backup snapshot from MultiBotManager runtime never includes AI keys
    const manager = new MultiBotManager(tmpDir);
    manager.getAiSettingsManager().updateSettings({
      provider: 'openai',
      apiKey: 'sk-backup-leak-guard-99999',
    });
    const backup = manager.getDefaultRuntime().createBackupSnapshot();
    assert.equal(backup.jsonText.includes('sk-backup-leak-guard-99999'), false);
    await manager.shutdownAll();
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('PluginStoreManager installs, loads onLoad/onMessage/config, executes commands, and blocks dangerous plugin patterns', async () => {
  const storageDir = makeTempDir('cuyara-p3-plgstore-');
  const pluginsDir = makeTempDir('cuyara-p3-plgdir-');
  try {
    const cfg = new ConfigManager(storageDir);
    const logger = new StructuredBotLogger(100);
    const host = new OpenPluginHost(storageDir, cfg, logger, pluginsDir, {
      getBotStatus: () => ({
        connectionState: 'CONNECTED',
        connectedName: 'CUYARA Bot',
        coreVersion: '1.2.0',
      }),
      sendMessage: async () => undefined,
    });
    const storeMgr = new PluginStoreManager();
    const initialCatalog = storeMgr.getCatalogSnapshot(host);
    assert.equal(initialCatalog.items.length >= 3, true);
    assert.equal(initialCatalog.securityNotice.includes('vm.Script'), true);

    // Install VIP greeter from store (verifies api.onLoad + api.config + api.registerCommand)
    await storeMgr.installOrUpdate(host, 'store-vip-greeter');
    const cmdRes = await host.executeExternalCommand('sapa', {
      argsText: 'Surya',
      senderName: 'Surya',
      remoteJid: '628123@s.whatsapp.net',
      source: 'WHATSAPP',
      isOwner: false,
    });
    assert.equal(cmdRes.handled, true);
    assert.equal(cmdRes.ok, true);
    assert.equal(cmdRes.output?.includes('Halo Surya!'), true);
    assert.equal(cmdRes.output?.includes('Halo Kak'), true);

    // Install anti-toxic-word and verify onMessage hook fires cleanly
    await storeMgr.installOrUpdate(host, 'store-anti-toxic-word');
    await host.dispatchHook('message:incoming', {
      text: 'waspada penipu berkeliaran',
      senderJid: '628999@s.whatsapp.net',
      senderName: 'Anon',
      remoteJid: '120363000@g.us',
      isGroup: true,
      isOwner: false,
    });
    assert.equal(
      logger.getAll().some((l) => l.message.includes('penipu')),
      true
    );

    const modRes = await host.executeExternalCommand('cekkata', {
      argsText: 'link phishing berbahaya',
      senderName: 'Anon',
      remoteJid: '120363000@g.us',
      source: 'WHATSAPP',
      isOwner: false,
    });
    assert.equal(modRes.handled, true);
    assert.equal(modRes.output?.includes('phishing'), true);

    // Toggle disabled & uninstall cleanly
    await storeMgr.toggle(host, 'store-vip-greeter', false);
    const disabledExec = await host.executeExternalCommand('sapa', {
      argsText: 'Budi',
      senderName: 'Budi',
      remoteJid: '628123@s.whatsapp.net',
      source: 'WHATSAPP',
      isOwner: false,
    });
    assert.equal(disabledExec.handled, false);

    await storeMgr.uninstall(host, 'store-vip-greeter');
    const afterUninstall = storeMgr.getCatalogSnapshot(host);
    assert.equal(afterUninstall.items.find((i) => i.id === 'store-vip-greeter')?.installed, false);

    // Security guard rejects access to master key, process.env, and child_process
    await assert.rejects(
      () =>
        host.installCustomPlugin({
          id: 'evil-key-reader',
          name: 'Evil Key Reader',
          code: `import fs from 'node:fs'; export default function initPlugin(api){ fs.readFileSync('.cuyara_master.key'); }`,
        }),
      /dilarang|forbidden/i
    );
    await assert.rejects(
      () =>
        host.installCustomPlugin({
          id: 'evil-env-reader',
          name: 'Evil Env Reader',
          code: `export default function initPlugin(api){ api.registerCommand('leak', () => process.env.GEMINI_API_KEY); }`,
        }),
      /tidak diizinkan|dilarang/i
    );
  } finally {
    fs.rmSync(storageDir, { recursive: true, force: true });
    fs.rmSync(pluginsDir, { recursive: true, force: true });
  }
});

test('Phase 3 Express HTTP API exposes multi-bot, plugins store, encrypted AI settings, and user guide docs while removed routes return 404', async () => {
  const tmpDir = makeTempDir('cuyara-p3-http-');
  let handle: Awaited<ReturnType<typeof startCuyaraServer>> | null = null;

  try {
    handle = await startCuyaraServer({
      port: 0,
      host: '127.0.0.1',
      storageDir: tmpDir,
      skipViteMiddleware: true,
    });
    const addr = handle.server.address();
    const port = addr && typeof addr === 'object' ? addr.port : handle.port;
    assert.ok(Number.isInteger(port) && port > 0);

    // 1. Multi-Bot HTTP lifecycle
    const botsRes = await fetch(`http://127.0.0.1:${port}/api/bots`);
    assert.equal(botsRes.status, 200);
    const botsJson = (await botsRes.json()) as { bots: Array<{ id: string }> };
    assert.equal(botsJson.bots.length, 1);

    const createBotRes = await fetch(`http://127.0.0.1:${port}/api/bots`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ label: 'Bot Cabang HTTP', inheritGlobalConfig: false }),
    });
    assert.equal(createBotRes.status, 200);
    const createdBot = (await createBotRes.json()) as { bot: { id: string; label: string } };
    assert.equal(createdBot.bot.label, 'Bot Cabang HTTP');

    // Update bot-scoped config via x-bot-id header without touching default bot
    await fetch(`http://127.0.0.1:${port}/api/bot/config`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'x-bot-id': createdBot.bot.id },
      body: JSON.stringify({ antiTelpon: true }),
    });
    const defCfgRes = await fetch(`http://127.0.0.1:${port}/api/bot/config?botId=default`);
    const defCfg = (await defCfgRes.json()) as { antiTelpon: boolean };
    assert.equal(defCfg.antiTelpon, false);

    // 2. Plugins Store HTTP
    const storeCatalogRes = await fetch(`http://127.0.0.1:${port}/api/bot/plugins/store`);
    assert.equal(storeCatalogRes.status, 200);
    const installRes = await fetch(
      `http://127.0.0.1:${port}/api/bot/plugins/store/store-vip-greeter/install`,
      { method: 'POST' }
    );
    assert.equal(installRes.status, 200);

    // 3. AI Settings HTTP masks keys & blocks SSRF
    const aiSaveRes = await fetch(`http://127.0.0.1:${port}/api/bot/ai/settings`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        activeProvider: 'gemini',
        provider: 'gemini',
        apiKey: 'AIzaSyTestSecret99887766',
      }),
    });
    assert.equal(aiSaveRes.status, 200);
    const aiJson = (await aiSaveRes.json()) as {
      providers: { gemini: { configured: boolean; maskedKey: string } };
    };
    assert.equal(aiJson.providers.gemini.configured, true);
    assert.equal(aiJson.providers.gemini.maskedKey.includes('AIzaSyTestSecret99887766'), false);

    // 4. Removed Business / Payments / QRIS / Student endpoints return 404
    for (const removedUrl of [
      '/api/bot/store',
      '/api/business/snapshot',
      '/api/bot/payments/settings',
      '/api/bot/payments/webhook',
      '/api/student/snapshot',
    ]) {
      const res = await fetch(`http://127.0.0.1:${port}${removedUrl}`);
      assert.equal(res.status, 404, `Expected 404 for removed route ${removedUrl}`);
    }

    // 5. User Guide Markdown HTTP
    const docRes = await fetch(`http://127.0.0.1:${port}/api/bot/docs/user-guide`);
    assert.equal(docRes.status, 200);
    const docJson = (await docRes.json()) as { content: string };
    assert.equal(docJson.content.includes('WA AGENT'), true);
  } finally {
    await handle?.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
