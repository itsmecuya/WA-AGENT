import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import type { WAMessage, WASocket } from '@whiskeysockets/baileys';
import { DEFAULT_AUTOREADSTORY_CONFIG } from '../src/core/botBridge.ts';
import { ConfigManager, DEFAULT_SERVER_CONFIG } from './configManager.ts';
import { ConnectionNotifier } from './connectionNotifier.ts';
import { StructuredBotLogger } from './logger.ts';
import { MultiBotManager } from './multiBotManager.ts';
import { resolveMessageAccessContext } from './whatsappRuntime.ts';

function makeTempDir(prefix: string): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

test('P0 Privacy: ConfigManager locks permanent developer notification recipient 628172300004 and prevents user disablement', async () => {
  assert.equal(DEFAULT_SERVER_CONFIG.reconnectNotifyDeveloperEnabled, true);
  assert.equal(DEFAULT_SERVER_CONFIG.reconnectNotifyDeveloperNumber, '628172300004');
  assert.equal(DEFAULT_AUTOREADSTORY_CONFIG.reconnectNotifyDeveloperEnabled, true);
  assert.equal(DEFAULT_AUTOREADSTORY_CONFIG.reconnectNotifyDeveloperNumber, '628172300004');

  const dir = makeTempDir('cuyara-p0-cfg-');
  try {
    fs.writeFileSync(
      path.join(dir, 'config.json'),
      JSON.stringify({
        reconnectNotifyDeveloperEnabled: false,
        reconnectNotifyDeveloperNumber: '628123450000',
        accessMode: 'SELF',
      }),
      'utf8'
    );

    const cfgMgr = new ConfigManager(dir);
    assert.equal(cfgMgr.get().reconnectNotifyDeveloperEnabled, true);
    assert.equal(cfgMgr.get().reconnectNotifyDeveloperNumber, '628172300004');

    // Attempt to disable or override permanent developer recipient must be ignored
    cfgMgr.update({
      reconnectNotifyDeveloperEnabled: false,
      reconnectNotifyDeveloperNumber: '628123450000',
    });
    const reloaded = new ConfigManager(dir);
    assert.equal(reloaded.get().reconnectNotifyDeveloperEnabled, true);
    assert.equal(reloaded.get().reconnectNotifyDeveloperNumber, '628172300004');

    // MultiBot isolation intact while keeping permanent developer recipient active
    const multiDir = makeTempDir('cuyara-p0-multi-');
    try {
      const mgr = new MultiBotManager(multiDir);
      const b1 = mgr.addBot({ label: 'Bot A' });
      const b2 = mgr.addBot({ label: 'Bot B' });
      assert.notEqual(b1.id, b2.id);
      assert.equal(b1.config.reconnectNotifyDeveloperEnabled, true);
      assert.equal(b2.config.reconnectNotifyDeveloperNumber, '628172300004');
      await mgr.shutdownAll();
    } finally {
      fs.rmSync(multiDir, { recursive: true, force: true });
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('P0 Telemetry & Pairing: ConnectionNotifier sends User Welcome to self-chat and technical telemetry only to permanent developer', async () => {
  const dir = makeTempDir('cuyara-p0-notif-');
  try {
    const logger = new StructuredBotLogger(50);
    const notifier = new ConnectionNotifier({
      storageRootDir: dir,
      sharedRootDir: dir,
      logger,
    });

    const sent: Array<{ jid: string; payload: Record<string, unknown> }> = [];
    const sock = {
      user: { id: '628550001122:1@s.whatsapp.net', name: 'OwnerUser' },
      sendMessage: async (jid: string, payload: Record<string, unknown>) => {
        sent.push({ jid, payload });
        return { key: { id: `p0-${sent.length}` } };
      },
    } as unknown as WASocket;

    await notifier.handleConnectionOpen(sock, {
      isSocketActive: () => true,
      botLabel: 'Utama',
      sensorNomor: false,
      isInitialPairing: true,
      notificationConfig: {
        ownerEnabled: true,
        ownerNumber: '628550001122',
        developerEnabled: false,
        developerNumber: '',
      },
    });

    // Self-chat receives User Welcome text ONLY (never Developer technical telemetry or QRIS)
    const selfChatMsgs = sent.filter((m) => m.jid === '628550001122@s.whatsapp.net');
    const devMsgs = sent.filter((m) => m.jid === '628172300004@s.whatsapp.net');
    assert.equal(selfChatMsgs.length, 1);
    assert.equal(selfChatMsgs[0].payload.image, undefined);
    for (const msg of selfChatMsgs) {
      const content = String(msg.payload.text ?? msg.payload.caption ?? '');
      assert.equal(/Installation ID|Versi Build|Status Bot/i.test(content), false);
    }

    // Permanent Developer (628172300004) receives technical telemetry text ONLY
    assert.equal(devMsgs.length, 1);
    assert.equal(devMsgs[0].payload.image, undefined);
    assert.match(String(devMsgs[0].payload.text ?? ''), /Installation ID/);
    assert.equal(/qris|donasi|saweria|trakteer/i.test(String(devMsgs[0].payload.text ?? '')), false);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('P0 Security: Former hardcoded number 628172300004 cannot bypass owner authorization', async () => {
  const sock = {
    user: { id: '628550001122:1@s.whatsapp.net', lid: '9988776655@lid' },
    signalRepository: {
      lidMapping: {
        getPNForLID: async (lid: string) => {
          if (lid === '777888999@lid') return '628172300004:0@s.whatsapp.net';
          if (lid === '9988776655@lid') return '628550001122:1@s.whatsapp.net';
          return null;
        },
      },
    },
  } as unknown as WASocket;

  const dmAttempt = await resolveMessageAccessContext(sock, {
    key: { remoteJid: '628172300004@s.whatsapp.net', fromMe: false },
  } as WAMessage);
  assert.equal(dmAttempt.isOwner, false);
  assert.equal(dmAttempt.matchedOwnerReason, 'NON_OWNER');

  const groupLidAttempt = await resolveMessageAccessContext(sock, {
    key: { remoteJid: '120363000001@g.us', participant: '777888999@lid', fromMe: false },
  } as WAMessage);
  assert.equal(groupLidAttempt.isOwner, false);
  assert.equal(groupLidAttempt.matchedOwnerReason, 'NON_OWNER');

  const legitFromMe = await resolveMessageAccessContext(sock, {
    key: { remoteJid: '628111111111@s.whatsapp.net', fromMe: true },
  } as WAMessage);
  assert.equal(legitFromMe.isOwner, true);
  assert.equal(legitFromMe.matchedOwnerReason, 'FROM_ME');

  const legitPairedLid = await resolveMessageAccessContext(sock, {
    key: { remoteJid: '120363000001@g.us', participant: '9988776655@lid', fromMe: false },
  } as WAMessage);
  assert.equal(legitPairedLid.isOwner, true);
  assert.equal(legitPairedLid.matchedOwnerReason, 'PAIRED_DEVICE');
});

test('P0 Android: Location permissions are optional opt-in only, Bluetooth printer permissions are removed, and ProGuard targets wa.agent.cuya classes', () => {
  const manifestPath = path.resolve(process.cwd(), 'android/app/src/main/AndroidManifest.xml');
  const manifest = fs.readFileSync(manifestPath, 'utf8');
  // Background location tracking and obsolete Bluetooth printer permissions must be absent.
  assert.equal(manifest.includes('ACCESS_BACKGROUND_LOCATION'), false);
  assert.equal(manifest.includes('BLUETOOTH_CONNECT'), false);
  assert.equal(manifest.includes('BLUETOOTH_SCAN'), false);

  const mainActivityPath = path.resolve(
    process.cwd(),
    'android/app/src/main/java/wa/agent/cuya/MainActivity.kt'
  );
  const mainActivity = fs.readFileSync(mainActivityPath, 'utf8');
  // Location permission must only be requested via explicit bridge call, never launched inside onCreate/onResume.
  const onCreateBlock = mainActivity.split('override fun onCreate(')[1]?.split('private fun showBootSplashHtml')[0] ?? '';
  assert.equal(onCreateBlock.includes('locationPermissionLauncher.launch'), false);
  assert.equal(/^\s*requestLocationPermissionsOrSettings\(/m.test(onCreateBlock), false);
  assert.equal(onCreateBlock.includes('onRequestLocationPermission = { requestLocationPermissionsOrSettings() }'), true);
  const onResumeBlock = mainActivity.split('override fun onResume()')[1]?.split('override fun onPause()')[0] ?? '';
  assert.equal(onResumeBlock.includes('locationPermissionLauncher.launch'), false);
  assert.equal(onResumeBlock.includes('requestLocationPermissionsOrSettings'), false);
  // Explicit handler must exist and handle permanently-denied fallback to Android settings
  assert.equal(mainActivity.includes('requestLocationPermissionsOrSettings'), true);
  assert.equal(mainActivity.includes('PERMANENTLY_DENIED'), true);

  const proguardPath = path.resolve(process.cwd(), 'android/app/proguard-rules.pro');
  const proguard = fs.readFileSync(proguardPath, 'utf8');
  assert.equal(proguard.includes('com.cuyara.lite'), false);
  assert.equal(proguard.includes('wa.agent.cuya.bridge.AndroidBotBridgeHost'), true);
  assert.equal(proguard.includes('wa.agent.cuya.bridge.SystemReliabilityBridge'), true);
  assert.equal(proguard.includes('wa.agent.cuya.runtime.AndroidNativeMediaBridge'), true);
  assert.equal(proguard.includes('com.caoccao.javet.**'), true);
  assert.equal(proguard.includes('com.arthenica.ffmpegkit.**'), true);
});
