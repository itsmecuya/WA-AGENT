import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { computeNextThermalState } from './opsToolkitManager.ts';
import {
  BoundedTaskQueue,
  applyThermalCapToProfile,
  resolveBatteryModeProfile,
} from './runtimePerformance.ts';
import { StoryPriorityQueue } from './storyHandler.ts';
import { WhatsAppBotRuntime } from './whatsappRuntime.ts';

function readProjectFile(relPath: string): string {
  return fs.readFileSync(path.resolve(process.cwd(), relPath), 'utf8');
}

function makeTempDir(prefix: string): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

test('Task H: mobile navigation drawer groups CORE/STUDIO/SYSTEM and ConfirmActionModal guards destructive actions', () => {
  const appSrc = readProjectFile('src/App.tsx');
  assert.ok(
    appSrc.includes('aria-label="Mobile Navigation"') &&
      appSrc.includes("(['CORE', 'PERSONAL', 'STUDIO', 'SYSTEM'] as const).map"),
    'Mobile drawer should group items into CORE, PERSONAL, STUDIO, and SYSTEM'
  );
  assert.ok(
    appSrc.includes('backendReachable={backendReachable}') &&
      appSrc.includes('localRuntimeStatus={localRuntimeStatus}') &&
      appSrc.includes('botInfo={info}') &&
      appSrc.includes('batteryMode={config.batteryMode'),
    'App.tsx must pass runtime readiness, botInfo, and batteryMode props to child views'
  );

  const dashSrc = readProjectFile('src/components/BotDashboardView.tsx');
  assert.ok(
    dashSrc.includes("'Bot Utama'") && dashSrc.includes('{activeBotLabel} ({botOperationalLabel})'),
    'Dashboard must show activeBotLabel (e.g. Bot Utama) with operational state'
  );
  assert.ok(
    dashSrc.includes('Runtime Node.js') && dashSrc.includes('RUNTIME READY'),
    'Dashboard must display Runtime Node.js & RUNTIME READY status'
  );
  assert.ok(dashSrc.includes('Izin Latar'), 'Dashboard must show Izin Latar status');
  assert.ok(dashSrc.includes('break-all'), 'Dashboard must wrap sessionDirectory path cleanly without clipping');
  assert.ok(dashSrc.includes('Fitur & Perintah'), 'Dashboard quick card should match command/features section name');

  const routingSrc = readProjectFile('src/components/ControlRoutingView.tsx');
  assert.ok(
    routingSrc.includes('CONTACT > PLUGIN > CATEGORY > DEFAULT'),
    'Destination Manager must explain precedence order'
  );
  assert.ok(routingSrc.includes('editingRuleId'), 'Destination Manager must support editing existing override rules');

  const guardedViews = [
    'src/components/ControlRoutingView.tsx',
    'src/components/SystemControlView.tsx',
    'src/components/OpsToolkitPanel.tsx',
    'src/components/BotFeaturesView.tsx',
    'src/components/SchedulerBroadcastView.tsx',
    'src/components/AutomationStudioView.tsx',
    'src/components/PrivateChatForwarderPanel.tsx',
    'src/components/PersonalReminderTodoView.tsx',
    'src/components/PersonalVaultView.tsx',
  ];
  for (const viewPath of guardedViews) {
    const src = readProjectFile(viewPath);
    assert.ok(
      src.includes('ConfirmActionModal'),
      `${viewPath} must wire ConfirmActionModal for destructive delete/clear actions`
    );
  }
});

test('Task I: BatteryMode profiles, thermal caps, and dynamic queue deferral work deterministically', async () => {
  const saver = resolveBatteryModeProfile('BATTERY_SAVER');
  const balanced = resolveBatteryModeProfile('BALANCED');
  const perf = resolveBatteryModeProfile('PERFORMANCE');

  assert.equal(saver.schedulerIntervalMs, 45_000);
  assert.equal(balanced.schedulerIntervalMs, 15_000);
  assert.equal(perf.schedulerIntervalMs, 10_000);
  assert.ok(perf.background > balanced.background && balanced.background > saver.background);

  const cappedHigh = applyThermalCapToProfile(perf, 'HIGH');
  assert.equal(cappedHigh.nonEssentialPaused, true);
  assert.equal(cappedHigh.story, 1);
  assert.equal(cappedHigh.background, 1);
  assert.ok(cappedHigh.schedulerIntervalMs >= 45_000);

  const queue = new BoundedTaskQueue({
    name: 'test-bg',
    concurrency: 3,
    maxQueueSize: 20,
    yieldBeforeStart: false,
  });
  assert.equal(queue.getConcurrency(), 3);
  queue.setConcurrency(1);
  assert.equal(queue.getConcurrency(), 1);

  queue.setNonEssentialPaused(true);
  let essentialRan = false;
  let nonEssentialRan = false;

  const nonEssentialResult = await queue.enqueue(
    async () => {
      nonEssentialRan = true;
      return 'ran';
    },
    { isNonEssential: true }
  );
  assert.equal(nonEssentialResult, null);
  assert.equal(queue.getDeferredCount(), 1);
  assert.equal(nonEssentialRan, false);

  const essentialResult = await queue.enqueue(async () => {
    essentialRan = true;
    return 'essential-ok';
  });
  assert.equal(essentialResult, 'essential-ok');
  assert.equal(essentialRan, true);

  const storyQueue = new StoryPriorityQueue(3);
  assert.equal(storyQueue.getConcurrency(), 3);
  storyQueue.setConcurrency(1);
  assert.equal(storyQueue.getConcurrency(), 1);
});

test('Task I: ThermalGovernor state machine enforces hysteresis and Android OS thermal status escalation', () => {
  assert.equal(computeNextThermalState('NORMAL', 37.5, 'NONE'), 'NORMAL');
  assert.equal(computeNextThermalState('NORMAL', 41.2, 'LIGHT'), 'MODERATE');
  assert.equal(computeNextThermalState('MODERATE', 44.3, 'NONE'), 'HIGH');
  // Hysteresis: stays HIGH at 43.0C (must cool below 42.5C)
  assert.equal(computeNextThermalState('HIGH', 43.0, 'NONE'), 'HIGH');
  assert.equal(computeNextThermalState('HIGH', 42.0, 'NONE'), 'MODERATE');
  // Drops back to NORMAL below 39.5C
  assert.equal(computeNextThermalState('MODERATE', 38.0, 'NONE'), 'NORMAL');
  // Android PowerManager CRITICAL overrides temperature
  assert.equal(computeNextThermalState('NORMAL', 36.0, 'CRITICAL'), 'CRITICAL');
});

test('Task I: WhatsAppBotRuntime updates batteryMode and dynamically throttles/recovers on thermal reports', () => {
  const dir = makeTempDir('cuyara-perf-runtime-');
  const runtime = new WhatsAppBotRuntime(dir);
  try {
    const initial = runtime.getPowerThermalSnapshot();
    assert.equal(initial.batteryMode, 'BALANCED');
    assert.equal(initial.thermalState, 'NORMAL');
    assert.equal(initial.schedulerIntervalMs, 15_000);

    runtime.updateConfig({ batteryMode: 'PERFORMANCE' });
    const perfSnap = runtime.getPowerThermalSnapshot();
    assert.equal(perfSnap.batteryMode, 'PERFORMANCE');
    assert.equal(perfSnap.schedulerIntervalMs, 10_000);
    assert.equal(perfSnap.effectiveConcurrency.background, 4);

    // Thermal spike -> throttles concurrency & pauses non-essential tasks
    runtime.applyExternalDeviceHealth({
      batteryPercent: 55,
      isCharging: false,
      temperatureC: 45.2,
      thermalStatus: 'SEVERE',
      thermalStatusCode: 4,
      source: 'ANDROID',
    });
    const hotSnap = runtime.getPowerThermalSnapshot();
    assert.equal(hotSnap.thermalState, 'HIGH');
    assert.equal(hotSnap.thermalThrottled, true);
    assert.equal(hotSnap.nonEssentialPaused, true);
    assert.equal(hotSnap.effectiveConcurrency.story, 1);
    assert.equal(hotSnap.effectiveConcurrency.background, 1);
    assert.ok(hotSnap.schedulerIntervalMs >= 45_000);

    // Cool down -> recovers PERFORMANCE profile
    runtime.applyExternalDeviceHealth({
      batteryPercent: 54,
      isCharging: false,
      temperatureC: 37.8,
      thermalStatus: 'NONE',
      thermalStatusCode: 0,
      source: 'ANDROID',
    });
    const coolSnap = runtime.getPowerThermalSnapshot();
    assert.equal(coolSnap.thermalState, 'NORMAL');
    assert.equal(coolSnap.thermalThrottled, false);
    assert.equal(coolSnap.nonEssentialPaused, false);
    assert.equal(coolSnap.effectiveConcurrency.background, 4);
    assert.equal(runtime.getSystemMonitorSnapshot().powerThermal?.batteryMode, 'PERFORMANCE');
  } finally {
    void runtime.shutdown();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('Task I: Android BotForegroundService reports PowerManager thermalStatus with adaptive recursive loop and clean stop', () => {
  const fgs = readProjectFile('android/app/src/main/java/wa/agent/cuya/service/BotForegroundService.kt');
  assert.ok(
    fgs.includes('PowerManager') && fgs.includes('currentThermalStatus'),
    'BotForegroundService must read Android PowerManager.currentThermalStatus on API 29+'
  );
  assert.ok(
    fgs.includes('thermalStatus') && fgs.includes('thermalStatusCode'),
    'Android telemetry payload must include thermalStatus and thermalStatusCode'
  );
  assert.ok(
    fgs.includes('scheduleNextTelemetryTick') && fgs.includes('stopBatteryTelemetryLoop'),
    'Android telemetry must use adaptive recursive scheduler and stop cleanly on shutdown'
  );
});
