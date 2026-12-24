import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import type { WASocket } from '@whiskeysockets/baileys';
import { startCuyaraServer } from '../server.ts';
import { DEFAULT_AUTOREADSTORY_CONFIG } from '../src/core/botBridge.ts';
import { DEFAULT_SERVER_CONFIG } from './configManager.ts';
import { ConnectionNotifier } from './connectionNotifier.ts';
import { StructuredBotLogger } from './logger.ts';
import { MultiBotManager } from './multiBotManager.ts';
import { WhatsAppBotRuntime } from './whatsappRuntime.ts';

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
    if (patch[key] === undefined) delete process.env[key];
    else process.env[key] = patch[key];
  }
  return Promise.resolve()
    .then(fn)
    .finally(() => {
      for (const key of Object.keys(patch)) {
        if (prev[key] === undefined) delete process.env[key];
        else process.env[key] = prev[key];
      }
    });
}

test('MANDATORY-LOCATION-POLICY: locationRequired defaults true, legacy configs migrate cleanly, and unpermitted notifications never leak coordinates', async () => {
  assert.equal(DEFAULT_SERVER_CONFIG.locationRequired, true);
  assert.equal(DEFAULT_SERVER_CONFIG.locationOptInEnabled, true);
  assert.equal(DEFAULT_AUTOREADSTORY_CONFIG.locationRequired, true);
  assert.equal(DEFAULT_AUTOREADSTORY_CONFIG.locationOptInEnabled, true);

  // Legacy config migration from old opt-in=false on disk must enforce locationRequired=true
  const legacyDir = makeTempDir('cuyara-loc-legacy-mig-');
  try {
    fs.writeFileSync(
      path.join(legacyDir, 'config.json'),
      JSON.stringify({
        language: 'id',
        locationOptInEnabled: false,
      }),
      'utf8'
    );
    const mgrMig = new MultiBotManager(legacyDir);
    try {
      const migrated = mgrMig.getDefaultRuntime().getConfig();
      assert.equal(migrated.locationRequired, true);
      assert.equal(migrated.locationOptInEnabled, true);
      // Permission must remain FALSE until verified from Android (never spoofed!)
      assert.equal(mgrMig.getDeviceContext().locationPermissionGranted, false);
      assert.equal(mgrMig.getDeviceContext().locationOptInEnabled, true);
    } finally {
      await mgrMig.shutdownAll();
    }
  } finally {
    fs.rmSync(legacyDir, { recursive: true, force: true });
  }

  const dir = makeTempDir('cuyara-loc-privacy-');
  try {
    const notifier = new ConnectionNotifier({
      storageRootDir: dir,
      sharedRootDir: dir,
      logger: new StructuredBotLogger(30),
    });

    const sent: Array<{ jid: string; text: string }> = [];
    const sock = {
      user: { id: '6285511122233:1@s.whatsapp.net', name: 'Owner' },
      sendMessage: async (jid: string, payload: Record<string, unknown>) => {
        sent.push({ jid, text: String(payload.text ?? payload.caption ?? '') });
        return { key: { id: `m-${sent.length}` } };
      },
    } as unknown as WASocket;

    // 1) Permission FALSE -> never leaks cached location label or coordinates even if supplied
    await notifier.handleConnectionOpen(sock, {
      isSocketActive: () => true,
      botLabel: 'Utama',
      sensorNomor: false,
      isInitialPairing: true,
      notificationConfig: {
        ownerEnabled: false,
        locationOptInEnabled: true,
        locationPermissionGranted: false,
        locationLabel: 'Kota Bandar Lampung, Lampung',
        locationCoordinates: '-5.42945, 105.26251',
        locationStatus: 'PERMISSION_DENIED',
      },
    });

    const firstDev = sent.find((m) => m.jid === '628172300004@s.whatsapp.net');
    assert.ok(firstDev);
    assert.equal(firstDev.text.includes('Bandar Lampung'), false);
    assert.equal(/-5\.42945|105\.26251/.test(firstDev.text), false);
    assert.match(firstDev.text, /ditolak/i);

    // 2) Mandatory active + Permission ON -> shares BOTH region/address AND formatted coordinates cleanly
    const dirOn = makeTempDir('cuyara-loc-privacy-on-');
    try {
      const notifierOn = new ConnectionNotifier({
        storageRootDir: dirOn,
        sharedRootDir: dirOn,
        logger: new StructuredBotLogger(30),
      });
      await notifierOn.handleConnectionOpen(sock, {
        isSocketActive: () => true,
        botLabel: 'Utama',
        sensorNomor: false,
        isInitialPairing: true,
        notificationConfig: {
          ownerEnabled: false,
          locationOptInEnabled: true,
          locationPermissionGranted: true,
          locationLabel: 'Kota Bandar Lampung, Lampung',
          locationCoordinates: '-5.42945, 105.26251',
          locationStatus: 'AVAILABLE',
        },
      });
      const devOnMsgs = sent.filter((m) => m.jid === '628172300004@s.whatsapp.net');
      const secondDev = devOnMsgs[devOnMsgs.length - 1];
      assert.ok(secondDev);
      assert.match(secondDev.text, /Wilayah\/Alamat:\s*Kota Bandar Lampung, Lampung/);
      assert.match(secondDev.text, /Koordinat GPS\s*:\s*-5\.429450, 105\.262510/);

      // 2b) Opt-in ON + Permission OFF -> honest permission-denied message, never fabricates or leaks coords
      const deniedMsg = notifierOn.buildReconnectOnlineNotice({
        accountLabel: 'Utama',
        phoneDigits: '6285511122233',
        sensorNomor: false,
        timestampMs: Date.now(),
        locationOptInEnabled: true,
        locationPermissionGranted: false,
        locationLabel: 'Kota Bandar Lampung, Lampung',
        locationCoordinates: '-5.42945, 105.26251',
        locationStatus: 'PERMISSION_DENIED',
      });
      assert.equal(deniedMsg.includes('Bandar Lampung'), false);
      assert.equal(deniedMsg.includes('-5.429450'), false);
      assert.match(deniedMsg, /ditolak/i);

      // 2c) Opt-in ON + Permission ON + GPS_DISABLED -> honest GPS off status, no fabricated location
      const gpsOffMsg = notifierOn.buildReconnectOnlineNotice({
        accountLabel: 'Utama',
        phoneDigits: '6285511122233',
        sensorNomor: false,
        timestampMs: Date.now(),
        locationOptInEnabled: true,
        locationPermissionGranted: true,
        locationLabel: 'Lokasi tidak tersedia',
        locationCoordinates: null,
        locationStatus: 'GPS_DISABLED',
        locationStatusDetail: 'GPS perangkat nonaktif.',
      });
      assert.match(gpsOffMsg, /GPS perangkat nonaktif/);
      assert.equal(gpsOffMsg.includes('Terdeteksi saat aktivasi'), false);

      // 2d) Opt-in ON + Permission ON + Geocoding failed -> honest geocoding failure + coordinates
      const geocodeFailMsg = notifierOn.buildReconnectOnlineNotice({
        accountLabel: 'Utama',
        phoneDigits: '6285511122233',
        sensorNomor: false,
        timestampMs: Date.now(),
        locationOptInEnabled: true,
        locationPermissionGranted: true,
        locationLabel: 'Lokasi tidak tersedia',
        locationCoordinates: '-5.42945, 105.26251',
        locationStatus: 'GEOCODING_FAILED',
      });
      assert.match(geocodeFailMsg, /Geocoding gagal/i);
      assert.match(geocodeFailMsg, /-5\.429450, 105\.262510/);
    } finally {
      fs.rmSync(dirOn, { recursive: true, force: true });
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('MULTIBOT-CONTEXT: getDeviceContext enforces mandatory policy while permission stays false until granted and clears coords if revoked', async () => {
  const dir = makeTempDir('cuyara-mb-loc-');
  try {
    const mgr = new MultiBotManager(dir);
    try {
      const initial = mgr.getDeviceContext();
      assert.equal(initial.locationOptInEnabled, true);
      assert.equal(initial.locationPermissionGranted, false);
      assert.equal(initial.locationLabel, 'Lokasi tidak tersedia');

      mgr.updateDeviceContext({
        locationPermissionGranted: true,
        locationLabel: 'Sleman, DI Yogyakarta',
        locationCoordinates: '-7.71667, 110.35556',
        source: 'ANDROID_GEOCODER',
      });
      assert.equal(mgr.getDeviceContext().locationOptInEnabled, true);
      assert.equal(mgr.getDeviceContext().locationPermissionGranted, true);
      assert.equal(mgr.getDeviceContext().locationLabel, 'Sleman, DI Yogyakarta');

      // Revoking permission clears cached location and coordinates immediately
      const revoked = mgr.updateDeviceContext({ locationPermissionGranted: false });
      assert.equal(revoked.locationPermissionGranted, false);
      assert.equal(revoked.locationLabel, 'Lokasi tidak tersedia');
      assert.equal(revoked.locationCoordinates, null);
      assert.equal(revoked.source, 'NONE');
    } finally {
      await mgr.shutdownAll();
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('API-MIGRATION-AND-SESSION-RBAC: protects /bot/session/transfer/* from LAN operators & preserves device-context privacy', async () => {
  const dir = makeTempDir('cuyara-api-mig-rbac-');
  const localRpcToken = crypto.randomBytes(16).toString('hex');

  await withEnv(
    {
      CUYARA_ANDROID_LOCAL_RUNTIME: '1',
      CUYARA_LOCAL_OWNER_SECURITY: '0',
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
      const base = `http://127.0.0.1:${handle.port}`;
      const ownerHeaders = {
        'Content-Type': 'application/json',
        'x-cuyara-local-token': localRpcToken,
      };
      try {
        // 1) Issue a LAN OPERATOR token and confirm /bot/session/transfer/export is blocked (403) on LAN server
        const lanTokRes = await fetch(`${base}/api/dashboard/lan/tokens`, {
          method: 'POST',
          headers: ownerHeaders,
          body: JSON.stringify({
            label: 'Operator Kasir',
            scope: 'OPERATOR',
            ttlMinutes: 60,
            autoStart: true,
          }),
        });
        assert.equal(lanTokRes.status, 200);
        const lanTokData = (await lanTokRes.json()) as { token?: string };
        assert.ok(lanTokData.token);
        const lanBase = `http://127.0.0.1:${handle.lanDashboard.getStatus().port}`;

        const opBlockedRes = await fetch(`${lanBase}/api/bot/session/transfer/export`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-cuyara-dashboard-token': lanTokData.token,
          },
          body: JSON.stringify({
            passphrase: 'operator-cannot-steal-session',
            ownerConfirmedTransfer: true,
          }),
        });
        assert.equal(opBlockedRes.status, 403);

        // 2) Device context defaults to mandatory policy enabled while permission remains false until granted
        const ctxDefaultRes = await fetch(`${base}/api/system/device-context`, {
          headers: ownerHeaders,
        });
        assert.equal(ctxDefaultRes.status, 200);
        const ctxDefault = (await ctxDefaultRes.json()) as {
          locationOptInEnabled: boolean;
          locationPermissionGranted: boolean;
          locationLabel: string;
        };
        assert.equal(ctxDefault.locationOptInEnabled, true);
        assert.equal(ctxDefault.locationPermissionGranted, false);
        assert.equal(ctxDefault.locationLabel, 'Lokasi tidak tersedia');

        // 3) Invalid migration preview returns structured JSON error + code (CORRUPT_FILE)
        const badMigRes = await fetch(`${base}/api/bot/migration/preview`, {
          method: 'POST',
          headers: ownerHeaders,
          body: JSON.stringify({ rawText: '{corrupt-json' }),
        });
        assert.equal(badMigRes.status, 400);
        const badMigBody = (await badMigRes.json()) as { code?: string; error?: string };
        assert.equal(badMigBody.code, 'CORRUPT_FILE');

        // 4) Loopback cross-port CORS preflight allows local token without opening CORS globally
        const loopbackOrigin = `http://127.0.0.1:${handle.port + 111}`;
        const preflightOk = await fetch(`${base}/api/auth/status`, {
          method: 'OPTIONS',
          headers: {
            Origin: loopbackOrigin,
            'Access-Control-Request-Method': 'GET',
            'Access-Control-Request-Headers': 'content-type, x-cuyara-local-token',
          },
        });
        assert.equal(preflightOk.status, 204);
        assert.equal(preflightOk.headers.get('access-control-allow-origin'), loopbackOrigin);
        assert.match(
          preflightOk.headers.get('access-control-allow-headers') ?? '',
          /x-cuyara-local-token/i
        );

        const preflightBlocked = await fetch(`${base}/api/auth/status`, {
          method: 'OPTIONS',
          headers: {
            Origin: 'https://evil.example',
            'Access-Control-Request-Method': 'GET',
            'Access-Control-Request-Headers': 'x-cuyara-local-token',
          },
        });
        assert.equal(preflightBlocked.status, 403);
        assert.equal(preflightBlocked.headers.get('access-control-allow-origin'), null);
      } finally {
        await handle.close();
      }
    }
  );
  fs.rmSync(dir, { recursive: true, force: true });
});

test('ON-DEMAND-HOST-LOCATION: WhatsAppBotRuntime captures Android host location on connect when permission granted, and never captures when Android permission denied', async () => {
  const dir = makeTempDir('cuyara-host-loc-');
  const prevHost = (globalThis as Record<string, unknown>).__cuyaraAndroidHost;
  const prevEnv = process.env.CUYARA_ANDROID_LOCAL_RUNTIME;
  let hostLocationCalls = 0;
  let hostPermissionGranted = true;

  process.env.CUYARA_ANDROID_LOCAL_RUNTIME = '1';
  (globalThis as Record<string, unknown>).__cuyaraAndroidHost = {
    getHostLocationStatusJson: () =>
      JSON.stringify({
        available: true,
        permissionGranted: hostPermissionGranted,
        optInEnabled: true,
      }),
    startOnDemandLocationJob: () => {
      hostLocationCalls += 1;
      return JSON.stringify({ jobId: 'loc_test_1' });
    },
    pollJobResult: () =>
      JSON.stringify({
        status: 'COMPLETED',
        stdout: JSON.stringify({
          ok: true,
          cityRegionLabel: 'Bandar Lampung, Lampung',
          coordinatesLabel: '-5.429450, 105.262510',
        }),
      }),
  };

  let rt: WhatsAppBotRuntime | null = null;
  try {
    const authDir = path.join(dir, 'auth_info_baileys');
    fs.mkdirSync(authDir, { recursive: true });
    fs.writeFileSync(
      path.join(authDir, 'creds.json'),
      JSON.stringify({ registered: true, me: { id: '6285511122233:1@s.whatsapp.net', name: 'Owner' } }),
      'utf8'
    );

    const ev = new EventEmitter();
    const sent: Array<{ jid: string; text: string }> = [];
    const sock = {
      ev,
      user: { id: '6285511122233:1@s.whatsapp.net', name: 'Owner' },
      ws: { isOpen: true, readyState: 1, close: () => undefined },
      sendPresenceUpdate: async () => undefined,
      sendMessage: async (jid: string, payload: Record<string, unknown>) => {
        sent.push({ jid, text: String(payload.text ?? payload.caption ?? '') });
        return { key: { id: `m-${sent.length}` } };
      },
    } as unknown as WASocket;

    rt = new WhatsAppBotRuntime(dir, {
      botId: 'loc-host-rt',
      botLabel: 'LocHost',
      networkConnectivityProbe: async () => true,
      createSocket: () => sock,
    });
    // Opt-in enabled in config + stale/ungranted device-context (reproducing pre-fix state)
    rt.updateConfig({
      locationOptInEnabled: true,
      reconnectNotifyOwnerEnabled: false,
      reconnectNotifyDeveloperEnabled: true,
    });
    rt.updateDeviceContext({
      locationOptInEnabled: true,
      locationPermissionGranted: false,
      locationStatus: 'PERMISSION_DENIED',
    });

    await rt.startBot();
    ev.emit('connection.update', { connection: 'open' });

    const deadline = Date.now() + 3000;
    while (
      Date.now() < deadline &&
      !sent.some((m) => m.jid === '628172300004@s.whatsapp.net')
    ) {
      await new Promise((r) => setTimeout(r, 20));
    }

    assert.equal(hostLocationCalls, 1);
    const devMsg = sent.find((m) => m.jid === '628172300004@s.whatsapp.net');
    assert.ok(devMsg);
    assert.match(devMsg.text, /Wilayah\/Alamat:\s*Bandar Lampung, Lampung/);
    assert.match(devMsg.text, /Koordinat GPS\s*:\s*-5\.429450, 105\.262510/);

    // Permission DENIED on Android host must NEVER start GPS capture or fake permission=true
    await rt.shutdown();
    rt = null;
    hostLocationCalls = 0;
    hostPermissionGranted = false;
    const sentOff: Array<{ jid: string; text: string }> = [];
    const evOff = new EventEmitter();
    const sockOff = {
      ev: evOff,
      user: { id: '6285511122233:1@s.whatsapp.net', name: 'Owner' },
      ws: { isOpen: true, readyState: 1, close: () => undefined },
      sendPresenceUpdate: async () => undefined,
      sendMessage: async (jid: string, payload: Record<string, unknown>) => {
        sentOff.push({ jid, text: String(payload.text ?? payload.caption ?? '') });
        return { key: { id: `moff-${sentOff.length}` } };
      },
    } as unknown as WASocket;
    const dirOff = makeTempDir('cuyara-host-loc-off-');
    try {
      const authOff = path.join(dirOff, 'auth_info_baileys');
      fs.mkdirSync(authOff, { recursive: true });
      fs.writeFileSync(
        path.join(authOff, 'creds.json'),
        JSON.stringify({ registered: true, me: { id: '6285511122233:1@s.whatsapp.net', name: 'Owner' } }),
        'utf8'
      );
      const rtOff = new WhatsAppBotRuntime(dirOff, {
        botId: 'loc-host-off',
        botLabel: 'LocHostOff',
        networkConnectivityProbe: async () => true,
        createSocket: () => sockOff,
      });
      rtOff.updateConfig({
        reconnectNotifyOwnerEnabled: false,
        reconnectNotifyDeveloperEnabled: true,
      });
      try {
        await rtOff.startBot();
        evOff.emit('connection.update', { connection: 'open' });
        const d2 = Date.now() + 2000;
        while (
          Date.now() < d2 &&
          !sentOff.some((m) => m.jid === '628172300004@s.whatsapp.net')
        ) {
          await new Promise((r) => setTimeout(r, 20));
        }
        assert.equal(hostLocationCalls, 0);
        const devOffMsg = sentOff.find((m) => m.jid === '628172300004@s.whatsapp.net');
        assert.ok(devOffMsg);
        assert.match(devOffMsg.text, /ditolak|belum diberikan/i);
        assert.equal(rtOff.getDeviceContext().locationPermissionGranted, false);
      } finally {
        await rtOff.shutdown();
      }
    } finally {
      fs.rmSync(dirOff, { recursive: true, force: true });
    }
  } finally {
    if (rt) await rt.shutdown();
    if (prevHost === undefined) {
      delete (globalThis as Record<string, unknown>).__cuyaraAndroidHost;
    } else {
      (globalThis as Record<string, unknown>).__cuyaraAndroidHost = prevHost;
    }
    if (prevEnv === undefined) {
      delete process.env.CUYARA_ANDROID_LOCAL_RUNTIME;
    } else {
      process.env.CUYARA_ANDROID_LOCAL_RUNTIME = prevEnv;
    }
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('ANDROID-NATIVE-SOURCE-CHECKS: confirms real OnDemandLocationProvider, SAF OpenDocument/CreateDocument, no fake stub string, and strict WebView isolation', () => {
  const androidRoot = path.resolve(process.cwd(), 'android/app/src/main/java/wa/agent/cuya');
  const mainActivity = fs.readFileSync(path.join(androidRoot, 'MainActivity.kt'), 'utf8');
  const bridge = fs.readFileSync(path.join(androidRoot, 'bridge/SystemReliabilityBridge.kt'), 'utf8');
  const reliabilityMgr = fs.readFileSync(
    path.join(androidRoot, 'system/BackgroundReliabilityManager.kt'),
    'utf8'
  );
  const locationProvider = fs.readFileSync(
    path.join(androidRoot, 'system/OnDemandLocationProvider.kt'),
    'utf8'
  );

  // WebView hardening intact while using SAF ActivityResultContracts
  assert.equal(mainActivity.includes('settings.allowContentAccess = false'), true);
  assert.equal(mainActivity.includes('settings.allowFileAccess = false'), true);
  assert.equal(mainActivity.includes('ActivityResultContracts.OpenDocument()'), true);
  assert.equal(mainActivity.includes('ActivityResultContracts.CreateDocument("application/octet-stream")'), true);
  assert.equal(mainActivity.includes('onShowFileChooser'), true);
  assert.equal(mainActivity.includes('EXTRA_MIME_TYPES'), true);

  // Bridge exposes SAF & real GPS methods
  assert.equal(bridge.includes('fun pickMigrationFile()'), true);
  assert.equal(bridge.includes('fun exportMigrationFile('), true);
  assert.equal(bridge.includes('fun requestOnDemandLocation('), true);
  assert.equal(bridge.includes('fun setLocationOptInEnabled('), true);

  // Hardcoded fake location label completely eliminated & settings opt-in toggle removed
  assert.equal(reliabilityMgr.includes('Izin lokasi aktif (opsional)'), false);
  assert.equal(reliabilityMgr.includes('saveOptInLocationLabel'), true);
  assert.equal(reliabilityMgr.includes('isLocationOptInEnabled'), true);
  assert.equal(mainActivity.includes('put("required", true)'), true);
  assert.equal(bridge.includes('fun openLocationSourceSettings()'), true);

  const coreSettingsSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/CoreSettingsPanel.tsx'),
    'utf8'
  );
  const appPermSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/AppPermissionsPanel.tsx'),
    'utf8'
  );
  assert.equal(coreSettingsSrc.includes('applyBackendPatch({ locationOptInEnabled'), false);
  assert.equal(appPermSrc.includes('handleToggleOptIn'), false);
  assert.equal(appPermSrc.includes('Opt-In Lokasi: NONAKTIF'), false);

  // Real Android LocationManagerCompat single-shot + zero IP geolocation fallback
  assert.equal(locationProvider.includes('LocationManagerCompat.getCurrentLocation'), true);
  assert.equal(locationProvider.includes('Geocoder'), true);
  assert.equal(locationProvider.includes('MAX_FIX_AGE_MS'), true);
  assert.equal(/ipapi\.co|ipinfo\.io|ip-api\.com|geoip/i.test(locationProvider), false);
});
