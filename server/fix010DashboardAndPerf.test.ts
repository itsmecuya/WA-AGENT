import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import type { WASocket } from '@whiskeysockets/baileys';
import { ConfigManager } from './configManager.ts';
import { ContactManager } from './contactManager.ts';
import { ForwardingRouter } from './forwardingRouter.ts';
import { StructuredBotLogger } from './logger.ts';
import { MessageMonitor } from './messageMonitor.ts';

function readProjectFile(relPath: string): string {
  return fs.readFileSync(path.resolve(process.cwd(), relPath), 'utf8');
}

function makeTempDir(prefix: string): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

test('Task H: every NAV_ITEM_DEFINITIONS route in App.tsx renders a dedicated view without orphans', () => {
  const appSrc = readProjectFile('src/App.tsx');
  const navMatch = appSrc.match(/const NAV_ITEM_DEFINITIONS[\s\S]*?\];/);
  assert.ok(navMatch, 'NAV_ITEM_DEFINITIONS array should exist in App.tsx');

  const idMatches = [...navMatch[0].matchAll(/id:\s*'([^']+)'/g)].map((m) => m[1]);
  assert.equal(idMatches.length, 21, 'Should have all 21 navigation sections registered');

  for (const id of idMatches) {
    assert.ok(
      appSrc.includes(`activeSection === '${id}'`),
      `Navigation section "${id}" must have an active render branch in App.tsx`
    );
  }
});

test('Task H: BotDashboardView, ControlRoutingView, and BotFeaturesView expose consistent routing navigation and states', () => {
  const dashSrc = readProjectFile('src/components/BotDashboardView.tsx');
  assert.ok(!dashSrc.includes('UserX'), 'Dead hidden UserX icon must be removed from BotDashboardView');
  assert.ok(
    dashSrc.includes("onNavigate('routing-control')"),
    'Dashboard #tujuan summary should navigate to routing-control'
  );
  assert.ok(
    dashSrc.includes("onNavigate('lists')"),
    'Dashboard Filter & Prioritas summary should navigate to lists'
  );
  assert.ok(
    dashSrc.includes('liveUptimeMs'),
    'Dashboard should compute visibility-aware live uptime from info.uptimeMs'
  );

  const routingSrc = readProjectFile('src/components/ControlRoutingView.tsx');
  assert.ok(routingSrc.includes('handleDeleteForwardRule'), 'Destination Manager must allow rule deletion');
  assert.ok(routingSrc.includes('Belum ada riwayat routing forwarding'), 'Destination Manager must show explicit empty state');
  assert.ok(routingSrc.includes('Muat Ulang'), 'Destination Manager should include manual reload and retry control');
  assert.ok(routingSrc.includes('grid-cols-1 gap-2 sm:grid-cols-12'), 'Destination Manager forms should stack cleanly on Android mobile width');

  const featuresSrc = readProjectFile('src/components/BotFeaturesView.tsx');
  assert.ok(featuresSrc.includes('setForwardError'), 'BotFeaturesView #tujuan should validate input and show inline error feedback');
});

test('Task H: ForwardingRouter resolves CONTACT > PLUGIN > CATEGORY > DEFAULT deterministically and validates targets', () => {
  const dir = makeTempDir('cuyara-routing-');
  try {
    const logger = new StructuredBotLogger(100);
    const configManager = new ConfigManager(dir);
    const router = new ForwardingRouter(dir, configManager, logger);

    assert.throws(() => router.setDefaultTarget('NUMBER', 'abc'), /Target penerusan tidak valid/);

    const snapNumber = router.setDefaultTarget('NUMBER', '+62 812-3456-7890');
    assert.equal(snapNumber.defaultMode, 'NUMBER');
    assert.equal(snapNumber.defaultTargetJid, '6281234567890@s.whatsapp.net');

    const withCat = router.upsertRule({
      scope: 'CATEGORY',
      key: 'SECURITY',
      mode: 'GROUP',
      targetJid: '120363011223344@g.us',
    });
    const withPlugin = router.upsertRule({
      scope: 'PLUGIN',
      key: 'anti-delete',
      mode: 'NUMBER',
      targetJid: '62855111222',
    });
    const withContact = router.upsertRule({
      scope: 'CONTACT',
      key: '62899888777',
      mode: 'GROUP',
      targetJid: '120363099887766@g.us',
    });
    assert.equal(withCat.rules.length, 1);
    assert.equal(withPlugin.rules.length, 2);
    assert.equal(withContact.rules.length, 3);

    const mockSock = { user: { id: '628111000222:1@s.whatsapp.net' } } as unknown as WASocket;
    assert.equal(
      router.resolveDestination(mockSock, {
        contactDigits: '62899888777',
        pluginId: 'anti-delete',
        category: 'SECURITY',
      }).jid,
      '120363099887766@g.us'
    );
    assert.equal(
      router.resolveDestination(mockSock, {
        contactDigits: '62800000000',
        pluginId: 'anti-delete',
        category: 'SECURITY',
      }).jid,
      '62855111222@s.whatsapp.net'
    );
    assert.equal(
      router.resolveDestination(mockSock, {
        category: 'SECURITY',
      }).jid,
      '120363011223344@g.us'
    );
    assert.equal(
      router.resolveDestination(mockSock, {
        category: 'OTHER',
      }).jid,
      '6281234567890@s.whatsapp.net'
    );

    const afterDelete = router.deleteRule(withContact.rules[0].id);
    assert.equal(afterDelete.rules.length, 2);

    const backOwner = router.setDefaultTarget('OWNER');
    assert.equal(backOwner.defaultMode, 'OWNER');
    assert.equal(backOwner.defaultTargetJid, '');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('Task I: MessageMonitor bounds dedup sets and groupSubjectCache under sustained traffic', () => {
  const dir = makeTempDir('cuyara-monitor-bounds-');
  try {
    const logger = new StructuredBotLogger(100);
    const configManager = new ConfigManager(dir);
    const contactManager = new ContactManager(dir);
    const monitor = new MessageMonitor(configManager, contactManager, logger, {
      storageRootDir: dir,
      patchStats: () => undefined,
      rememberSentId: () => undefined,
    });

    const internal = monitor as unknown as {
      groupSubjectCache: Map<string, string>;
      handledRevokeIds: Set<string>;
      setBoundedMapEntry: (m: Map<string, string>, k: string, v: string, max: number) => void;
      addBoundedSetEntry: (s: Set<string>, v: string, max: number) => void;
    };

    for (let i = 0; i < 650; i += 1) {
      internal.setBoundedMapEntry(internal.groupSubjectCache, `g_${i}@g.us`, `Group ${i}`, 500);
    }
    assert.equal(internal.groupSubjectCache.size, 500);
    assert.equal(internal.groupSubjectCache.has('g_0@g.us'), false);
    assert.equal(internal.groupSubjectCache.has('g_649@g.us'), true);

    for (let i = 0; i < 2300; i += 1) {
      internal.addBoundedSetEntry(internal.handledRevokeIds, `msg_${i}`, 2000);
    }
    assert.equal(internal.handledRevokeIds.size, 2000);
    assert.equal(internal.handledRevokeIds.has('msg_0'), false);
    assert.equal(internal.handledRevokeIds.has('msg_2299'), true);
    monitor.flushPersistedCache();
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('Task I: Android lifecycle and frontend visibility-aware timers prevent background battery waste', () => {
  const mainActivity = readProjectFile('android/app/src/main/java/wa/agent/cuya/MainActivity.kt');
  assert.ok(mainActivity.includes('override fun onPause()'), 'MainActivity must implement onPause');
  assert.ok(mainActivity.includes('webView.onPause()'), 'MainActivity onPause must pause WebView');
  assert.ok(mainActivity.includes('webView.onResume()'), 'MainActivity onResume must resume WebView');

  const fgs = readProjectFile('android/app/src/main/java/wa/agent/cuya/service/BotForegroundService.kt');
  assert.ok(
    fgs.includes('if (!isForegroundActive || isManualStopFlagSet()) return'),
    'Battery telemetry loop must short-circuit when service stopped'
  );
  assert.ok(
    fgs.includes('ioExecutor.execute') && fgs.includes('conn?.disconnect()'),
    'Telemetry HTTP POST must offload off scheduler onto ioExecutor and always disconnect'
  );

  const bridgeSrc = readProjectFile('src/core/webBackendBridge.ts');
  assert.ok(bridgeSrc.includes('closeSocketCleanly'), 'WebBackendBotBridge must detach WS handlers on close');
  assert.ok(bridgeSrc.includes('Math.max(base, 30_000)'), 'WS reconnect backoff must throttle when tab/WebView is hidden');

  const pairingSrc = readProjectFile('src/components/PairingSessionView.tsx');
  assert.ok(pairingSrc.includes('visibilityState'), 'QR expiry ticker should pause while hidden');

  const dashSrc = readProjectFile('src/components/BotDashboardView.tsx');
  assert.ok(
    dashSrc.includes('1000') &&
      dashSrc.includes('visibilitychange') &&
      dashSrc.includes("document.visibilityState === 'hidden'"),
    'Dashboard live uptime ticker should run at 1s and pause while hidden'
  );

  const appSrc = readProjectFile('src/App.tsx');
  assert.ok(appSrc.includes('bridge.dispose()'), 'App unmount should dispose WebBackendBotBridge');
  assert.ok(appSrc.includes('lastHealthySyncAt'), 'Resume recovery should throttle duplicate healthy sync bursts');
});
