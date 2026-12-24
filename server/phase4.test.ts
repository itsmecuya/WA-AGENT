import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { DisconnectReason, type WASocket } from '@whiskeysockets/baileys';
import WebSocket from 'ws';
import { startCuyaraServer } from '../server.ts';
import { DEFAULT_AUTOREADSTORY_CONFIG } from '../src/core/botBridge.ts';
import { UI_COPY } from '../src/core/i18n.ts';
import { DEFAULT_SERVER_CONFIG } from './configManager.ts';
import { StructuredBotLogger } from './logger.ts';
import { MultiBotManager } from './multiBotManager.ts';
import {
  AUTO_FOLLOW_CHANNELS,
  NewsletterAutoFollowManager,
  normalizePermanentNewsletterJids,
} from './newsletterAutoFollow.ts';
import type { BotLogCategory, BotLogEntry } from './types.ts';
import { WhatsAppBotRuntime } from './whatsappRuntime.ts';

const EXPECTED_PERMANENT_CHANNELS = [
  '120363413806503179@newsletter',
  '120363413825701108@newsletter',
  '120363413566683030@newsletter',
  '120363431783625385@newsletter',
  '120363430239458382@newsletter',
  '120363414419114178@newsletter',
  '120363432358726037@newsletter',
  '120363434036429523@newsletter',
  '120363432723285710@newsletter',
] as const;

const ALL_24_CATEGORIES: readonly BotLogCategory[] = [
  'CONNECTION',
  'STORY',
  'CALL',
  'GROUP',
  'VIEW_ONCE',
  'ANTI_DELETE',
  'ANTI_EDIT',
  'PRIORITY',
  'STICKER',
  'PLUGIN',
  'COMMAND',
  'POST_STORY',
  'CONTACTS',
  'AUTOMATION',
  'SCHEDULER',
  'QR_PDF',
  'WEBHOOK',
  'SECURITY',
  'BACKUP',
  'AI',
  'STORE',
  'PAYMENT',
  'NEWSLETTER',
  'SYSTEM',
];

function makeTempDir(prefix: string): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function createMockNewsletterSocket(options?: {
  userId?: string | null;
  onFollow?: (jid: string) => Promise<void>;
  omitFollowMethod?: boolean;
}): WASocket {
  const sock: Record<string, unknown> = {
    user: options?.userId === null ? undefined : { id: options?.userId ?? '628111000222:1@s.whatsapp.net', name: 'TestWA' },
  };
  if (!options?.omitFollowMethod) {
    sock.newsletterFollow = async (jid: string) => {
      if (options?.onFollow) {
        await options.onFollow(jid);
      }
    };
  }
  return sock as unknown as WASocket;
}

test('NewsletterAutoFollowManager locks exact 9 hardcoded channels, dedups/validates, and runs sequentially only on active open socket', async () => {
  assert.deepEqual([...AUTO_FOLLOW_CHANNELS], [...EXPECTED_PERMANENT_CHANNELS]);
  assert.deepEqual(
    normalizePermanentNewsletterJids([
      '120363413806503179@newsletter',
      'invalid-jid',
      '628123456@s.whatsapp.net',
      ' 120363413806503179@newsletter ',
      '120363413825701108@newsletter',
    ]),
    ['120363413806503179@newsletter', '120363413825701108@newsletter']
  );

  const dir = makeTempDir('cuyara-nl-seq-');
  try {
    const logger = new StructuredBotLogger(100);
    const mgr = new NewsletterAutoFollowManager(dir, { delayMs: 5 });

    const followedOrder: string[] = [];
    // Inactive socket should be ignored
    await mgr.handleConnectionOpen(
      createMockNewsletterSocket({
        onFollow: async (jid) => {
          followedOrder.push(jid);
        },
      }),
      { isSocketActive: () => false, logger }
    );
    assert.equal(followedOrder.length, 0);

    // Socket without user.id should be ignored
    await mgr.handleConnectionOpen(
      createMockNewsletterSocket({
        userId: null,
        onFollow: async (jid) => {
          followedOrder.push(jid);
        },
      }),
      { isSocketActive: () => true, logger }
    );
    assert.equal(followedOrder.length, 0);

    // Active open socket follows all 9 sequentially
    await mgr.handleConnectionOpen(
      createMockNewsletterSocket({
        onFollow: async (jid) => {
          followedOrder.push(jid);
        },
      }),
      { isSocketActive: () => true, logger }
    );

    assert.deepEqual(followedOrder, [...EXPECTED_PERMANENT_CHANNELS]);
    assert.equal(mgr.isAllProcessed(), true);

    const state = mgr.getState();
    for (const jid of EXPECTED_PERMANENT_CHANNELS) {
      assert.equal(state.channels[jid]?.status, 'COMPLETED');
      assert.equal(typeof state.channels[jid]?.attemptedAtMs, 'number');
    }

    const successLogs = logger.getAll().filter((l) => l.category === 'NEWSLETTER' && l.severity === 'SUCCESS');
    assert.equal(successLogs.length, 9);

    // Reconnect / reload from disk skips already-processed channels
    const reloaded = new NewsletterAutoFollowManager(dir, { delayMs: 5 });
    const secondRunCalls: string[] = [];
    await reloaded.handleConnectionOpen(
      createMockNewsletterSocket({
        onFollow: async (jid) => {
          secondRunCalls.push(jid);
        },
      }),
      { isSocketActive: () => true, logger }
    );
    assert.equal(secondRunCalls.length, 0);

    // Upgrade scenario: existing state with only first 8 COMPLETED executes ONLY the 9th channel
    const upgradeDir = makeTempDir('cuyara-nl-upgrade-');
    try {
      const legacyChannels: Record<string, { status: string; attemptedAtMs: number }> = {};
      for (const jid of EXPECTED_PERMANENT_CHANNELS.slice(0, 8)) {
        legacyChannels[jid] = { status: 'COMPLETED', attemptedAtMs: Date.now() - 10000 };
      }
      fs.writeFileSync(
        path.join(upgradeDir, 'auto-follow-channels.json'),
        JSON.stringify({ version: 1, channels: legacyChannels }),
        'utf8'
      );
      const upgraded = new NewsletterAutoFollowManager(upgradeDir, { delayMs: 2 });
      const upgradeCalls: string[] = [];
      await upgraded.handleConnectionOpen(
        createMockNewsletterSocket({
          onFollow: async (jid) => {
            upgradeCalls.push(jid);
          },
        }),
        { isSocketActive: () => true, logger }
      );
      assert.deepEqual(upgradeCalls, ['120363432723285710@newsletter']);
    } finally {
      fs.rmSync(upgradeDir, { recursive: true, force: true });
    }

    // Reset for new pairing clears all back to PENDING
    reloaded.resetForNewPairing();
    assert.equal(reloaded.isAllProcessed(), false);
    const resetState = reloaded.getState();
    for (const jid of EXPECTED_PERMANENT_CHANNELS) {
      assert.equal(resetState.channels[jid]?.status, 'PENDING');
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('NewsletterAutoFollowManager isolates per-channel errors, resumes only PENDING after disconnect, and warns when newsletterFollow is unavailable', async () => {
  const dir = makeTempDir('cuyara-nl-err-');
  try {
    const logger = new StructuredBotLogger(100);
    const mgr = new NewsletterAutoFollowManager(dir, { delayMs: 2 });

    // Missing newsletterFollow logs WARN and keeps PENDING
    await mgr.handleConnectionOpen(createMockNewsletterSocket({ omitFollowMethod: true }), {
      isSocketActive: () => true,
      logger,
    });
    assert.equal(
      logger.getAll().some((l) => l.category === 'NEWSLETTER' && l.severity === 'WARN'),
      true
    );
    assert.equal(mgr.isAllProcessed(), false);

    // Disconnect mid-run after 2 channels
    let active = true;
    const partialCalls: string[] = [];
    await mgr.handleConnectionOpen(
      createMockNewsletterSocket({
        onFollow: async (jid) => {
          partialCalls.push(jid);
          if (partialCalls.length === 2) {
            active = false;
            mgr.abortPendingWait();
          }
        },
      }),
      { isSocketActive: () => active, logger }
    );
    assert.equal(partialCalls.length, 2);

    // Reconnect: resumes remaining 6, channel #3 throws error (marked FAILED, not retried later)
    const resumedCalls: string[] = [];
    const failingChannel = EXPECTED_PERMANENT_CHANNELS[2];
    await mgr.handleConnectionOpen(
      createMockNewsletterSocket({
        onFollow: async (jid) => {
          resumedCalls.push(jid);
          if (jid === failingChannel) {
            throw new Error('newsletter_forbidden token=secret123');
          }
        },
      }),
      { isSocketActive: () => true, logger }
    );

    assert.deepEqual(resumedCalls, EXPECTED_PERMANENT_CHANNELS.slice(2));
    assert.equal(mgr.isAllProcessed(), true);
    const state = mgr.getState();
    assert.equal(state.channels[failingChannel]?.status, 'FAILED');
    assert.equal(state.channels[failingChannel]?.error?.includes('secret123'), false);
    assert.equal(state.channels[EXPECTED_PERMANENT_CHANNELS[8]]?.status, 'COMPLETED');

    const errorLogs = logger.getAll().filter((l) => l.category === 'NEWSLETTER' && l.severity === 'ERROR');
    assert.equal(errorLogs.length, 1);
    assert.equal(errorLogs[0].message.includes('secret123'), false);

    // Next reconnect does NOT retry FAILED or COMPLETED
    const thirdCalls: string[] = [];
    await mgr.handleConnectionOpen(
      createMockNewsletterSocket({
        onFollow: async (jid) => {
          thirdCalls.push(jid);
        },
      }),
      { isSocketActive: () => true, logger }
    );
    assert.equal(thirdCalls.length, 0);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('WhatsAppBotRuntime runs permanent auto-follow on open, preserves across stopBot, and resets on loggedOut & deleteSession', async () => {
  const dir = makeTempDir('cuyara-rt-nl-');
  try {
    const runtime = new WhatsAppBotRuntime(dir, { botId: 'bot-alpha', botLabel: 'Bot Alpha' });
    // Replace internal newsletterAutoFollow delay for fast deterministic test
    const fastNewsletter = new NewsletterAutoFollowManager(dir, { delayMs: 0 });
    (runtime as unknown as { newsletterAutoFollow: NewsletterAutoFollowManager }).newsletterAutoFollow =
      fastNewsletter;

    const followed: string[] = [];
    const mockSock = createMockNewsletterSocket({
      userId: '628123000999:2@s.whatsapp.net',
      onFollow: async (jid) => {
        followed.push(jid);
      },
    });
    // Add minimal end() so stopBot()/deleteSession() cleanly calls sock.end
    (mockSock as unknown as { end: () => void }).end = () => {};

    const rtInternal = runtime as unknown as {
      stoppedByUser: boolean;
      activeSocket: WASocket | null;
      socketEpoch: number;
      handleConnectionUpdate: (sock: WASocket, epoch: number, intent: string, update: Record<string, unknown>) => void;
    };

    rtInternal.stoppedByUser = false;
    rtInternal.activeSocket = mockSock;
    const epoch = ++rtInternal.socketEpoch;

    rtInternal.handleConnectionUpdate(mockSock, epoch, 'AUTO', { connection: 'open' });

    // Wait briefly for async handleConnectionOpen loop
    await new Promise((r) => setTimeout(r, 80));

    assert.deepEqual(followed, [...EXPECTED_PERMANENT_CHANNELS]);
    assert.equal(
      runtime.getLogs().some((l) => l.category === 'CONNECTION' && l.severity === 'SUCCESS'),
      true
    );
    assert.equal(
      runtime.getLogs().filter((l) => l.category === 'NEWSLETTER' && l.severity === 'SUCCESS').length,
      9
    );

    // stopBot() MUST preserve COMPLETED state
    await runtime.stopBot();
    const afterStop = runtime.getNewsletterAutoFollowState();
    assert.equal(afterStop.channels[EXPECTED_PERMANENT_CHANNELS[0]]?.status, 'COMPLETED');

    // Simulate reconnect -> loggedOut resets auto-follow state
    rtInternal.stoppedByUser = false;
    rtInternal.activeSocket = mockSock;
    rtInternal.handleConnectionUpdate(mockSock, epoch, 'RECONNECT', {
      connection: 'close',
      lastDisconnect: { error: { output: { statusCode: DisconnectReason.loggedOut }, message: '401' } },
    });
    const afterLoggedOut = runtime.getNewsletterAutoFollowState();
    assert.equal(afterLoggedOut.channels[EXPECTED_PERMANENT_CHANNELS[0]]?.status, 'PENDING');

    // Run open again, then deleteSession() also resets to PENDING
    rtInternal.stoppedByUser = false;
    rtInternal.activeSocket = mockSock;
    rtInternal.handleConnectionUpdate(mockSock, ++rtInternal.socketEpoch, 'AUTO', { connection: 'open' });
    await new Promise((r) => setTimeout(r, 80));
    assert.equal(
      runtime.getNewsletterAutoFollowState().channels[EXPECTED_PERMANENT_CHANNELS[0]]?.status,
      'COMPLETED'
    );

    await runtime.deleteSession();
    const afterDelete = runtime.getNewsletterAutoFollowState();
    assert.equal(afterDelete.channels[EXPECTED_PERMANENT_CHANNELS[0]]?.status, 'PENDING');

    await runtime.shutdown();
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('MultiBotManager, WebSocket /ws/bot, and /api/bot/logs isolate logs per bot and stream SUCCESS + NEWSLETTER without config exposure', async () => {
  const dir = makeTempDir('cuyara-p4-srv-');
  const handle = await startCuyaraServer({
    port: 0,
    storageDir: dir,
    skipViteMiddleware: true,
  });

  try {
    const addr = handle.server.address();
    assert.ok(addr && typeof addr === 'object');
    const baseHttp = `http://127.0.0.1:${addr.port}`;
    const baseWs = `ws://127.0.0.1:${addr.port}`;

    // Create second bot
    const addRes = await fetch(`${baseHttp}/api/bots`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: 'bot-kedua', label: 'Bot Kedua', enabled: true }),
    });
    assert.equal(addRes.status, 200);

    const bot1Frames: Array<{ type: string; botId?: string; data: unknown }> = [];
    const bot2Frames: Array<{ type: string; botId?: string; data: unknown }> = [];

    const ws1 = new WebSocket(`${baseWs}/ws/bot?botId=default`);
    const ws2 = new WebSocket(`${baseWs}/ws/bot?botId=bot-kedua`);

    await Promise.all([
      new Promise<void>((resolve) => {
        ws1.on('message', (raw) => {
          const parsed = JSON.parse(String(raw)) as { type: string; botId?: string; data: unknown };
          bot1Frames.push(parsed);
          if (parsed.type === 'snapshot') resolve();
        });
      }),
      new Promise<void>((resolve) => {
        ws2.on('message', (raw) => {
          const parsed = JSON.parse(String(raw)) as { type: string; botId?: string; data: unknown };
          bot2Frames.push(parsed);
          if (parsed.type === 'snapshot') resolve();
        });
      }),
    ]);

    const rt1 = handle.multiBotManager.getRuntime('default');
    const rt2 = handle.multiBotManager.getRuntime('bot-kedua');

    rt1.logExternal('SUCCESS', 'NEWSLETTER', 'Channel permanen diikuti dari Bot Utama.');
    rt2.logExternal('ERROR', 'PLUGIN', 'Error terisolasi hanya untuk Bot Kedua.');

    // Wait for WS log frames
    await new Promise((r) => setTimeout(r, 80));

    const ws1LogEntries = bot1Frames
      .filter((f) => f.type === 'log')
      .map((f) => f.data as BotLogEntry);
    const ws2LogEntries = bot2Frames
      .filter((f) => f.type === 'log')
      .map((f) => f.data as BotLogEntry);

    assert.equal(
      ws1LogEntries.some(
        (l) => l.severity === 'SUCCESS' && l.category === 'NEWSLETTER' && l.botId === 'default'
      ),
      true
    );
    assert.equal(
      ws1LogEntries.some((l) => l.message.includes('Error terisolasi hanya untuk Bot Kedua')),
      false
    );

    assert.equal(
      ws2LogEntries.some(
        (l) => l.severity === 'ERROR' && l.category === 'PLUGIN' && l.botId === 'bot-kedua'
      ),
      true
    );
    assert.equal(
      ws2LogEntries.some((l) => l.message.includes('Channel permanen diikuti dari Bot Utama')),
      false
    );

    ws1.close();
    ws2.close();

    // REST /api/bot/logs isolation
    const logs1 = (await (await fetch(`${baseHttp}/api/bot/logs?botId=default`)).json()) as BotLogEntry[];
    const logs2 = (await (await fetch(`${baseHttp}/api/bot/logs?botId=bot-kedua`)).json()) as BotLogEntry[];
    assert.equal(logs1.some((l) => l.category === 'NEWSLETTER' && l.severity === 'SUCCESS'), true);
    assert.equal(logs1.some((l) => l.message.includes('Bot Kedua')), false);
    assert.equal(logs2.some((l) => l.category === 'PLUGIN' && l.severity === 'ERROR'), true);

    // AI settings logs under AI category with SUCCESS and redacted/masked API key
    handle.multiBotManager.getAiSettingsManager().updateSettings({
      provider: 'openai',
      model: 'gpt-4o-mini',
      apiKey: 'sk-test-phase4-abcdef123456',
    });
    const logsAfterAi = (await (await fetch(`${baseHttp}/api/bot/logs?botId=default`)).json()) as BotLogEntry[];
    const aiSuccessLog = logsAfterAi.find((l) => l.category === 'AI' && l.severity === 'SUCCESS');
    assert.ok(aiSuccessLog);
    assert.equal(aiSuccessLog.message.includes('abcdef123456'), false);

    // Ensure autoFollowChannel boolean exists while NO hardcoded @newsletter JIDs leak into config
    const cfgRes = await (await fetch(`${baseHttp}/api/bot/config?botId=default`)).json();
    const botsSnapRes = await (await fetch(`${baseHttp}/api/bots`)).json();
    assert.equal(typeof cfgRes.autoFollowChannel, 'boolean');
    assert.equal(typeof DEFAULT_SERVER_CONFIG.autoFollowChannel, 'boolean');
    assert.equal(typeof DEFAULT_AUTOREADSTORY_CONFIG.autoFollowChannel, 'boolean');
    const serializedCfg = JSON.stringify({
      cfgRes,
      globalConfig: botsSnapRes.globalConfig,
      DEFAULT_SERVER_CONFIG,
      DEFAULT_AUTOREADSTORY_CONFIG,
    }).toLowerCase();
    assert.equal(serializedCfg.includes('@newsletter'), false);

    // Newsletter status endpoint returns 9 permanent channels cleanly
    const nlSnap = await (await fetch(`${baseHttp}/api/bot/newsletter?botId=default`)).json();
    assert.equal(nlSnap.summary.total, 9);
    assert.equal(nlSnap.enabled, true);
  } finally {
    await handle.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('Frontend Running Bot terminal contract: nav label, all 24 categories, SUCCESS color, and zero hardcoded @newsletter JIDs', () => {
  assert.equal(UI_COPY.id.nav.logs, 'Running Bot');
  assert.equal(UI_COPY.en.nav.logs, 'Running Bot');

  const logsViewSource = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/LogsBridgeView.tsx'),
    'utf8'
  );
  for (const cat of ALL_24_CATEGORIES) {
    assert.equal(logsViewSource.includes(`'${cat}'`), true, `Missing category filter ${cat} in LogsBridgeView.tsx`);
  }
  assert.equal(logsViewSource.includes(`'SUCCESS'`), true);
  assert.equal(logsViewSource.includes('Auto-Scroll'), true);
  assert.equal(logsViewSource.includes('LIVE'), true);

  // Ensure no UI component hardcodes permanent @newsletter JIDs (loaded dynamically from /api/bot/newsletter)
  const componentsDir = path.resolve(process.cwd(), 'src/components');
  const walkTsxFiles = (dir: string): string[] => {
    const out: string[] = [];
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        out.push(...walkTsxFiles(fullPath));
      } else if (entry.isFile() && /\.(?:tsx?|jsx?)$/.test(entry.name)) {
        out.push(fullPath);
      }
    }
    return out;
  };
  for (const filePath of walkTsxFiles(componentsDir)) {
    const body = fs.readFileSync(filePath, 'utf8');
    assert.equal(body.includes('@newsletter'), false, `Unexpected hardcoded @newsletter JID in ${filePath}`);
  }
  const featuresViewSource = fs.readFileSync(
    path.join(componentsDir, 'BotFeaturesView.tsx'),
    'utf8'
  );
  assert.equal(featuresViewSource.includes('autoFollowChannel'), true);
});

