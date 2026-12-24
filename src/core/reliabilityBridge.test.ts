import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeAllRequiredReady,
  createDefaultPreviewStatus,
  createSystemReliabilityBridge,
  detectOemDiagnosticProfile,
  normalizeReliabilityStatus,
  shouldShowMandatorySetupGate,
  subscribeAppPermissions,
  type AppPermissionsSnapshot,
} from './reliabilityBridge';

test('computeAllRequiredReady requires notifications, battery exemption, and autostart confirmation', () => {
  assert.equal(
    computeAllRequiredReady({
      notificationsEnabled: true,
      batteryOptimizationIgnored: true,
      autostartConfirmedByUser: true,
    }),
    true
  );

  assert.equal(
    computeAllRequiredReady({
      notificationsEnabled: true,
      batteryOptimizationIgnored: false,
      autostartConfirmedByUser: true,
    }),
    false
  );

  assert.equal(
    computeAllRequiredReady({
      notificationsEnabled: true,
      batteryOptimizationIgnored: true,
      autostartConfirmedByUser: false,
    }),
    false
  );
});

test('shouldShowMandatorySetupGate enforces native Android requirements even if setupCompleted flag was stale', () => {
  const incompleteNative = normalizeReliabilityStatus(
    {
      isNativeAndroid: true,
      notificationsEnabled: true,
      batteryOptimizationIgnored: false,
      autostartConfirmedByUser: true,
      setupCompleted: true,
    },
    true
  );

  assert.equal(incompleteNative.allRequiredReady, false);
  assert.equal(incompleteNative.setupCompleted, false);
  assert.equal(shouldShowMandatorySetupGate(incompleteNative), true);

  const readyNative = normalizeReliabilityStatus(
    {
      isNativeAndroid: true,
      notificationsEnabled: true,
      batteryOptimizationIgnored: true,
      autostartConfirmedByUser: true,
      setupCompleted: true,
    },
    true
  );

  assert.equal(readyNative.allRequiredReady, true);
  assert.equal(shouldShowMandatorySetupGate(readyNative), false);
});

test('detectOemDiagnosticProfile identifies Xiaomi/Redmi, OPPO, Samsung, and Generic Android intents', () => {
  const redmi = detectOemDiagnosticProfile('Xiaomi', 'Redmi');
  assert.equal(redmi.key, 'xiaomi');
  assert.equal(redmi.requiresAggressiveOemAction, true);
  assert.match(redmi.autoStartIntent, /AutoStartManagementActivity/);
  assert.match(redmi.batteryIntent, /HiddenAppsConfigActivity/);

  const oppo = detectOemDiagnosticProfile('OPPO');
  assert.equal(oppo.key, 'oppo');
  assert.match(oppo.autoStartIntent, /StartupAppListActivity/);

  const samsung = detectOemDiagnosticProfile('samsung');
  assert.equal(samsung.key, 'samsung');

  const generic = detectOemDiagnosticProfile('Google', 'Pixel');
  assert.equal(generic.key, 'generic');
  assert.equal(generic.requiresAggressiveOemAction, false);
});

test('preview reliability adapter never fabricates permissions on Settings click and transitions cleanly via simulator', () => {
  const adapter = createSystemReliabilityBridge();
  assert.equal(adapter.isNativeAndroid, false);

  const initial = createDefaultPreviewStatus();
  assert.equal(initial.allRequiredReady, false);
  assert.equal(initial.checkStates.autostart, 'INACTIVE');
  assert.equal(initial.checkStates.notifications, 'UNVERIFIABLE');
  assert.equal(initial.checkStates.batteryOptimization, 'UNVERIFIABLE');
  assert.equal(initial.checkStates.autoRevoke, 'UNVERIFIABLE');

  const redmiPreview = adapter.setPreviewManufacturer?.('Xiaomi Redmi');
  assert.equal(redmiPreview?.oemProfileKey, 'xiaomi');
  assert.match(redmiPreview?.recommendedAutoStartIntent ?? '', /com\.miui\.securitycenter/);

  // Clicking Settings buttons in Web Preview MUST NOT fabricate active permissions.
  adapter.requestNotifications();
  adapter.requestDisableBatteryOptimization();
  adapter.openAutostartSettings();
  adapter.openOemBatterySettings();
  adapter.openAppPermissionsSettings();

  const afterSettingsClicks = adapter.getStatus();
  assert.equal(afterSettingsClicks.notificationsEnabled, false);
  assert.equal(afterSettingsClicks.batteryOptimizationIgnored, false);
  assert.equal(afterSettingsClicks.autoRevokeWhitelisted, false);
  assert.equal(afterSettingsClicks.allRequiredReady, false);

  // Confirming Autostart manually alone is still 1/3 -> setup cannot complete yet.
  adapter.confirmAutostartEnabled(true);
  const notCompletedYet = adapter.completeSetup();
  assert.equal(notCompletedYet.checkStates.autostart, 'ACTIVE');
  assert.equal(notCompletedYet.setupCompleted, false);

  // Using Browser Preview Web Simulator advances the native-only checks to 3/3 + recommended check.
  adapter.simulatePreviewCheck?.({
    notificationsEnabled: true,
    batteryOptimizationIgnored: true,
    autoRevokeWhitelisted: true,
  });
  const completed = adapter.completeSetup();
  assert.equal(completed.allRequiredReady, true);
  assert.equal(completed.autoRevokeWhitelisted, true);
  assert.equal(completed.setupCompleted, true);

  const reset = adapter.resetPreviewSimulation?.();
  assert.equal(reset?.allRequiredReady, false);
  assert.equal(reset?.setupCompleted, false);
  assert.equal(reset?.checkStates.autostart, 'INACTIVE');
  assert.equal(reset?.checkStates.notifications, 'UNVERIFIABLE');
});

test('normalizeReliabilityStatus forces Auto-Revoke to UNVERIFIABLE on Android API < 30', () => {
  const legacyAndroid = normalizeReliabilityStatus(
    {
      isNativeAndroid: true,
      androidSdk: 28,
      notificationsEnabled: true,
      batteryOptimizationIgnored: true,
      autoRevokeWhitelisted: true,
      autostartConfirmedByUser: true,
    },
    true
  );

  assert.equal(legacyAndroid.autoRevokeSupportedByApi, false);
  assert.equal(legacyAndroid.autoRevokeWhitelisted, false);
  assert.equal(legacyAndroid.checkStates.autoRevoke, 'UNVERIFIABLE');
  assert.equal(legacyAndroid.allRequiredReady, true);
});

test('student alarm adapter handles web fallback and delegates cleanly to native Android bridge when present', () => {
  const previewAdapter = createSystemReliabilityBridge();
  const previewCaps = previewAdapter.getStudentAlarmCapabilities();
  assert.equal(previewCaps.isNativeAndroid, false);
  assert.equal(previewCaps.canScheduleExactAlarms, false);

  const fallbackRes = previewAdapter.scheduleStudentAlarm({
    alarmId: 'asg-1',
    title: 'Tugas Algoritma',
    body: 'Kumpul besok',
    triggerAtMs: Date.now() + 60_000,
    category: 'ASSIGNMENT',
    accountId: 'default',
  });
  assert.equal(fallbackRes.ok, true);
  assert.equal(fallbackRes.exact, false);
  assert.equal(previewAdapter.getStudentAlarmCapabilities().scheduledCount, 0);

  previewAdapter.cancelStudentAlarm('asg-1');
  assert.equal(previewAdapter.getStudentAlarmCapabilities().scheduledCount, 0);

  // Simulate native Android WebView bridge object
  const prevWindow = (globalThis as { window?: unknown }).window;
  const calls: string[] = [];
  (globalThis as { window?: unknown }).window = {
    __CuyaraCoreSystemBridge: {
      getReliabilityStatusJson: () =>
        JSON.stringify({
          isNativeAndroid: true,
          notificationsEnabled: true,
          batteryOptimizationIgnored: true,
          autostartConfirmedByUser: true,
          setupCompleted: true,
        }),
      requestNotifications: () => {},
      requestDisableBatteryOptimization: () => {},
      openAutostartSettings: () => {},
      openOemBatterySettings: () => {},
      openAppPermissionsSettings: () => {},
      confirmAutostartEnabled: () => '{}',
      completeSetup: () => '{}',
      scheduleStudentAlarm: (id: string, _t: string, _b: string, _ts: number, _cat: string, acc: string) => {
        calls.push(`schedule:${id}:${acc}`);
        return JSON.stringify({ ok: true, exact: true });
      },
      cancelStudentAlarm: (id: string) => {
        calls.push(`cancel:${id}`);
        return JSON.stringify({ ok: true });
      },
      syncStudentAlarmsJson: (json: string, acc: string) => {
        const list = JSON.parse(json) as Array<{ alarmId: string }>;
        calls.push(`sync:${list.length}:${acc}`);
        return JSON.stringify({ synced: list.length });
      },
      getStudentAlarmCapabilitiesJson: () =>
        JSON.stringify({ isNativeAndroid: true, canScheduleExactAlarms: true, scheduledCount: 2 }),
      openExactAlarmSettings: () => {
        calls.push('openExactAlarmSettings');
      },
    },
  };

  try {
    const nativeAdapter = createSystemReliabilityBridge();
    assert.equal(nativeAdapter.isNativeAndroid, true);
    const nativeRes = nativeAdapter.scheduleStudentAlarm({
      alarmId: 'asg-99',
      title: 'Kuis Basdat',
      body: 'Siapkan SQL',
      triggerAtMs: Date.now() + 120_000,
      category: 'ASSIGNMENT',
      accountId: 'bot-campus',
    });
    assert.equal(nativeRes.ok, true);
    assert.equal(nativeRes.exact, true);

    nativeAdapter.syncStudentAlarms(
      [
        {
          alarmId: 'asg-1',
          title: 'T1',
          body: 'B1',
          triggerAtMs: Date.now() + 1000,
          category: 'ASSIGNMENT',
          accountId: 'bot-campus',
        },
        {
          alarmId: 'asg-2',
          title: 'T2',
          body: 'B2',
          triggerAtMs: Date.now() + 2000,
          category: 'ASSIGNMENT',
          accountId: 'bot-campus',
        },
      ],
      'bot-campus'
    );
    nativeAdapter.cancelStudentAlarm('asg-99');
    nativeAdapter.openExactAlarmSettings();

    const nativeCaps = nativeAdapter.getStudentAlarmCapabilities();
    assert.equal(nativeCaps.isNativeAndroid, true);
    assert.equal(nativeCaps.canScheduleExactAlarms, true);
    assert.equal(nativeCaps.scheduledCount, 2);

    assert.deepEqual(calls, [
      'schedule:asg-99:bot-campus',
      'sync:2:bot-campus',
      'cancel:asg-99',
      'openExactAlarmSettings',
    ]);
  } finally {
    if (prevWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      (globalThis as { window?: unknown }).window = prevWindow;
    }
  }
});

test('multi-subscriber native reliability and app permissions dispatchers do not overwrite or break unsubscription order', () => {
  const prevWindow = (globalThis as { window?: unknown }).window;
  const fakeWindow: {
    __CuyaraCoreSystemBridge?: Record<string, unknown>;
    __cuyaraOnReliabilityChanged?: (s: Record<string, unknown>) => void;
    __cuyaraOnPermissionsChanged?: (s: AppPermissionsSnapshot) => void;
  } = {
    __CuyaraCoreSystemBridge: {
      getReliabilityStatusJson: () => JSON.stringify({ isNativeAndroid: true }),
      requestNotifications: () => {},
      requestDisableBatteryOptimization: () => {},
      openAutostartSettings: () => {},
      openOemBatterySettings: () => {},
      openAppPermissionsSettings: () => {},
      confirmAutostartEnabled: () => '{}',
      completeSetup: () => '{}',
    },
  };
  (globalThis as { window?: unknown }).window = fakeWindow;

  try {
    const bridgeA = createSystemReliabilityBridge();
    const bridgeB = createSystemReliabilityBridge();
    const relA: boolean[] = [];
    const relB: boolean[] = [];
    const unsubRelA = bridgeA.subscribe((s) => relA.push(s.notificationsEnabled));
    const unsubRelB = bridgeB.subscribe((s) => relB.push(s.notificationsEnabled));

    fakeWindow.__cuyaraOnReliabilityChanged?.({ isNativeAndroid: true, notificationsEnabled: true });
    assert.deepEqual(relA, [true]);
    assert.deepEqual(relB, [true]);

    unsubRelA();
    fakeWindow.__cuyaraOnReliabilityChanged?.({ isNativeAndroid: true, notificationsEnabled: false });
    assert.deepEqual(relA, [true]);
    assert.deepEqual(relB, [true, false]);
    unsubRelB();

    const permA: string[] = [];
    const permB: string[] = [];
    const unsubPermA = subscribeAppPermissions((s) => permA.push(s.location.state));
    const unsubPermB = subscribeAppPermissions((s) => permB.push(s.location.state));

    const snap1: AppPermissionsSnapshot = {
      isNativeAndroid: true,
      androidSdk: 34,
      notifications: { state: 'GRANTED', granted: true, required: true },
      location: { state: 'DENIED', granted: false, required: false },
      batteryOptimization: { state: 'GRANTED', granted: true, required: true },
    };
    fakeWindow.__cuyaraOnPermissionsChanged?.(snap1);
    assert.deepEqual(permA, ['DENIED']);
    assert.deepEqual(permB, ['DENIED']);

    // Unsubscribe A first -> B must STILL receive subsequent updates cleanly
    unsubPermA();
    fakeWindow.__cuyaraOnPermissionsChanged?.({
      ...snap1,
      location: { state: 'GRANTED', granted: true, required: false },
    });
    assert.deepEqual(permA, ['DENIED']);
    assert.deepEqual(permB, ['DENIED', 'GRANTED']);
    unsubPermB();
  } finally {
    if (prevWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      (globalThis as { window?: unknown }).window = prevWindow;
    }
  }
});

