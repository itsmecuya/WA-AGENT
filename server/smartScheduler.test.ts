import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import express from 'express';
import http from 'node:http';
import type { WASocket } from '@whiskeysockets/baileys';
import { ConfigManager } from './configManager.ts';
import { ContactManager } from './contactManager.ts';
import { StructuredBotLogger } from './logger.ts';
import {
  PluginManager,
  computeNextRecurrenceTimestampMs,
  getZonedParts,
  parseScheduleTimestampInput,
  zonedWallTimeToEpochMs,
} from './pluginManager.ts';
import { CommandHandler } from './commandHandler.ts';
import { WhatsAppBotRuntime } from './whatsappRuntime.ts';
import { createBotApiRouter } from './apiController.ts';
import type { BotActivityStats } from './types.ts';

function makeTempDir(prefix: string): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function makeFakeSocket(options?: { failMessage?: string }) {
  const sentRecords: Array<{ jid: string; payload: Record<string, unknown> }> = [];
  let seq = 0;

  const sock = {
    user: { id: '628999000111@s.whatsapp.net', name: 'OwnerBot' },
    sendMessage: async (jid: string, payload: Record<string, unknown>) => {
      if (options?.failMessage) {
        throw new Error(options.failMessage);
      }
      seq += 1;
      sentRecords.push({ jid, payload });
      return { key: { id: `SCHED_SENT_${seq}`, remoteJid: jid, fromMe: true } };
    },
  } as unknown as WASocket;

  return { sock, sentRecords };
}

function createPluginManager(dir: string) {
  const logger = new StructuredBotLogger(100, { botId: 'bot-sched', botLabel: 'Bot Sched' });
  const postedStories: Array<{ type: string; text: string }> = [];
  const sentIds: string[] = [];
  let stats: BotActivityStats = {
    storiesRead: 0,
    storiesLiked: 0,
    mediaDownloaded: 0,
    viewOnceCaptured: 0,
    callsRejected: 0,
    groupKicks: 0,
    storiesPosted: 0,
    messagesIn: 0,
    messagesOut: 0,
    scheduledExecuted: 0,
  };

  const manager = new PluginManager(dir, logger, {
    patchStats: (updater) => {
      stats = updater(stats);
    },
    rememberSentId: (id) => {
      if (id) sentIds.push(id);
    },
    postStory: async (payload) => {
      postedStories.push({ type: payload.type, text: payload.text });
      return { accepted: true, isMock: false, commandPreview: '#poststory', message: 'Story posted' };
    },
  });

  return { manager, logger, postedStories, sentIds, getStats: () => stats };
}

test('Timezone helpers resolve Asia/Jakarta (WIB) wall clock independent of host OS timezone', () => {
  // 2026-12-08 17:00 WIB == 2026-12-08T10:00:00Z
  const expectedUtc = Date.UTC(2026, 11, 8, 10, 0, 0, 0);
  const actual = zonedWallTimeToEpochMs(2026, 12, 8, 17, 0, 'Asia/Jakarta');
  assert.equal(actual, expectedUtc);

  const parsedIso = parseScheduleTimestampInput('2026-12-08_17:00', 'Asia/Jakarta', expectedUtc - 60_000);
  assert.equal(parsedIso, expectedUtc);

  // If now is 18:00 WIB on Dec 8, "17:00" rolls forward to Dec 9 17:00 WIB == Dec 9 10:00 UTC
  const nowAfter17 = Date.UTC(2026, 11, 8, 11, 0, 0, 0);
  const rolledTomorrow = parseScheduleTimestampInput('17:00', 'Asia/Jakarta', nowAfter17);
  assert.equal(rolledTomorrow, Date.UTC(2026, 11, 9, 10, 0, 0, 0));

  // Relative +15m
  assert.equal(parseScheduleTimestampInput('+15m', 'Asia/Jakarta', 1_000_000), 1_900_000);
  assert.equal(parseScheduleTimestampInput('+2h', 'Asia/Jakarta', 1_000_000), 1_000_000 + 7_200_000);
});

test('PluginManager executes ONE_TIME schedule once, prevents duplicates across disk reload, and records history', async () => {
  const dir = makeTempDir('cuyara-sched-once-');
  try {
    const { manager, getStats } = createPluginManager(dir);
    const dueMs = Date.UTC(2026, 11, 8, 10, 0, 0, 0);

    manager.upsertScheduledTask({
      title: 'Kirim Invoice',
      targetJid: '6281234567890@s.whatsapp.net',
      messagePayload: 'Halo, tagihan jatuh tempo {tanggal} pukul {jam} WIB.',
      intervalMinutes: 60,
      quietHoursEnabled: false,
      quietStart: '22:00',
      quietEnd: '06:00',
      enabled: true,
      scheduleKind: 'ONE_TIME',
      scheduledAtMs: dueMs,
      timezone: 'Asia/Jakarta',
      recurrence: 'NONE',
    });

    const { sock, sentRecords } = makeFakeSocket();

    // Before due -> does not fire
    await manager.tickScheduler(sock, dueMs - 10_000);
    assert.equal(sentRecords.length, 0);

    // At due -> fires once
    await manager.tickScheduler(sock, dueMs + 1_000);
    assert.equal(sentRecords.length, 1);
    assert.equal(sentRecords[0].jid, '6281234567890@s.whatsapp.net');
    assert.match(String(sentRecords[0].payload.text), /08\/12\/2026 pukul 17:00 WIB/);

    // Subsequent tick does NOT duplicate
    await manager.tickScheduler(sock, dueMs + 2_000);
    assert.equal(sentRecords.length, 1);

    const snap = manager.getSnapshot();
    assert.equal(snap.scheduledTasks[0].status, 'SENT');
    assert.equal(snap.scheduledTasks[0].enabled, false);
    assert.equal(snap.scheduleHistory?.length, 1);
    assert.equal(snap.scheduleHistory?.[0].status, 'SENT');
    assert.equal(getStats().scheduledExecuted, 1);

    // Reload from disk preserves SENT & history & executedOccurrences
    const { manager: reloaded } = createPluginManager(dir);
    await reloaded.tickScheduler(sock, dueMs + 5_000);
    assert.equal(sentRecords.length, 1);
    assert.equal(reloaded.getSnapshot().scheduleHistory?.length, 1);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('PluginManager marks stale ONE_TIME (>24h late) as EXPIRED and handles retry -> FAILED', async () => {
  const dir = makeTempDir('cuyara-sched-exp-');
  try {
    const { manager } = createPluginManager(dir);
    const oldDue = Date.UTC(2026, 11, 1, 10, 0, 0, 0);
    const expCreated = manager.upsertScheduledTask({
      title: 'Promo Kemarin',
      targetJid: '628123000111@s.whatsapp.net',
      messagePayload: 'Telat',
      intervalMinutes: 60,
      quietHoursEnabled: false,
      quietStart: '22:00',
      quietEnd: '06:00',
      enabled: true,
      scheduleKind: 'ONE_TIME',
      scheduledAtMs: oldDue,
      timezone: 'Asia/Jakarta',
      recurrence: 'NONE',
    });
    const expId = expCreated.scheduledTasks[0].id;

    const dueNow = oldDue + 25 * 60 * 60 * 1000;
    const { sock: okSock, sentRecords } = makeFakeSocket();
    await manager.tickScheduler(okSock, dueNow);
    assert.equal(sentRecords.length, 0);
    let snap = manager.getSnapshot();
    const expiredTask = snap.scheduledTasks.find((t) => t.id === expId);
    assert.equal(expiredTask?.status, 'EXPIRED');
    assert.equal(snap.scheduleHistory?.[0]?.status, 'EXPIRED');

    // Failure retries up to maxRetries then becomes FAILED
    const failDue = dueNow - 1_000;
    const failCreated = manager.upsertScheduledTask({
      title: 'Kirim Gagal',
      targetJid: '628123000222@s.whatsapp.net',
      messagePayload: 'Harusnya gagal',
      intervalMinutes: 60,
      quietHoursEnabled: false,
      quietStart: '22:00',
      quietEnd: '06:00',
      enabled: true,
      scheduleKind: 'ONE_TIME',
      scheduledAtMs: failDue,
      timezone: 'Asia/Jakarta',
      recurrence: 'NONE',
      maxRetries: 1,
    });
    const failId = failCreated.scheduledTasks[0].id;

    const { sock: failSock } = makeFakeSocket({ failMessage: 'Connection closed' });
    await manager.tickScheduler(failSock, dueNow); // retryCount = 1 (still pending)
    snap = manager.getSnapshot();
    assert.equal(snap.scheduledTasks.find((t) => t.id === failId)?.retryCount, 1);
    assert.equal(snap.scheduledTasks.find((t) => t.id === failId)?.status, 'PENDING');

    await manager.tickScheduler(failSock, dueNow + 10_000); // retryCount = 2 > maxRetries(1) => FAILED
    snap = manager.getSnapshot();
    const failedTask = snap.scheduledTasks.find((t) => t.id === failId);
    assert.equal(failedTask?.status, 'FAILED');
    assert.equal(failedTask?.enabled, false);
    assert.equal(snap.scheduleHistory?.some((h) => h.taskId === failId && h.status === 'FAILED'), true);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('PluginManager advances DAILY and WEEKLY (daysOfWeek) schedules in task timezone & honors quiet hours', async () => {
  const dir = makeTempDir('cuyara-sched-rec-');
  try {
    const { manager } = createPluginManager(dir);
    // Tuesday Dec 8, 2026 08:00 WIB == 01:00 UTC
    const tue08Wib = zonedWallTimeToEpochMs(2026, 12, 8, 8, 0, 'Asia/Jakarta');
    assert.equal(getZonedParts(tue08Wib, 'Asia/Jakarta').weekday, 2);

    const recCreated = manager.upsertScheduledTask({
      title: 'Laporan Mingguan',
      targetJid: '1203630111222333@g.us',
      messagePayload: 'Update tim mingguan',
      intervalMinutes: 60,
      quietHoursEnabled: true,
      quietStart: '22:00',
      quietEnd: '06:00',
      enabled: true,
      scheduleKind: 'RECURRING',
      scheduledAtMs: tue08Wib,
      timezone: 'Asia/Jakarta',
      recurrence: 'WEEKLY',
      daysOfWeek: [2, 5], // Tuesday (2) & Friday (5)
    });
    const recId = recCreated.scheduledTasks[0].id;

    // Next occurrence after Tuesday Dec 8 08:01 WIB must be Friday Dec 11 08:00 WIB
    const nextWedOrFri = computeNextRecurrenceTimestampMs({
      recurrence: 'WEEKLY',
      timeZone: 'Asia/Jakarta',
      hour: 8,
      minute: 0,
      daysOfWeek: [2, 5],
      afterMs: tue08Wib + 60_000,
    });
    assert.equal(nextWedOrFri, zonedWallTimeToEpochMs(2026, 12, 11, 8, 0, 'Asia/Jakarta'));

    const { sock, sentRecords } = makeFakeSocket();
    await manager.tickScheduler(sock, tue08Wib + 5_000);
    assert.equal(sentRecords.length, 1);

    const updated = manager.getSnapshot().scheduledTasks.find((t) => t.id === recId);
    assert.equal(updated?.status, 'ACTIVE');
    assert.equal(updated?.scheduledAtMs, zonedWallTimeToEpochMs(2026, 12, 11, 8, 0, 'Asia/Jakarta'));

    // Quiet-hours deferral in Asia/Jakarta (23:30 WIB falls inside 22:00-06:00 WIB)
    const lateWib = zonedWallTimeToEpochMs(2026, 12, 8, 23, 30, 'Asia/Jakarta');
    const qCreated = manager.upsertScheduledTask({
      title: 'Tunda Jam Tenang',
      targetJid: '628123444555@s.whatsapp.net',
      messagePayload: 'Seharusnya tertunda',
      intervalMinutes: 60,
      quietHoursEnabled: true,
      quietStart: '22:00',
      quietEnd: '06:00',
      enabled: true,
      scheduleKind: 'ONE_TIME',
      scheduledAtMs: lateWib - 5_000,
      timezone: 'Asia/Jakarta',
      recurrence: 'NONE',
    });
    const qId = qCreated.scheduledTasks[0].id;
    await manager.tickScheduler(sock, lateWib);
    assert.equal(sentRecords.length, 1);
    assert.match(manager.getSnapshot().scheduledTasks.find((t) => t.id === qId)?.lastResultNote ?? '', /jam tenang/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('CommandHandler #jadwal and #kirimchat create, list, pause, resume, show history, and cancel schedules', async () => {
  const dir = makeTempDir('cuyara-cmd-sched-');
  try {
    const configManager = new ConfigManager(dir);
    configManager.update({ sensorNomor: false });
    const contactManager = new ContactManager(dir);
    const { manager, logger } = createPluginManager(dir);

    const handler = new CommandHandler({
      configManager,
      contactManager,
      pluginManager: manager,
      logger,
      getUptimeMs: () => 5000,
      isConnected: () => true,
      postStory: async () => ({
        accepted: true,
        isMock: false,
        commandPreview: '#poststory',
        message: 'ok',
      }),
    });

    // #jadwal <HH:mm> <pesan> uses remoteJid context when target omitted
    const r1 = await handler.execute('#jadwal +10m Jangan lupa meeting', 'WHATSAPP', true, {
      remoteJid: '628555444333@s.whatsapp.net',
    });
    assert.equal(r1.ok, true);
    assert.match(r1.output, /Jadwal \[sch_/);

    // #jadwal daily 07:30 628999888777 Selamat pagi
    const r2 = await handler.execute('#jadwal daily 07:30 628999888777 Selamat pagi');
    assert.equal(r2.ok, true);
    assert.match(r2.output, /DAILY/);

    // #kirimchat 2027-01-15_09:00 status Update Status Otomatis
    const r3 = await handler.execute('#kirimchat 2027-01-15_09:00 status Update Status Otomatis');
    assert.equal(r3.ok, true);
    assert.match(r3.output, /status@broadcast/);

    const listRes = await handler.execute('#jadwal list');
    assert.equal(listRes.ok, true);
    assert.match(listRes.output, /Daftar Jadwal \(3\)/);

    const createdId = manager.getSnapshot().scheduledTasks[0].id;
    const pauseRes = await handler.execute(`#jadwal pause ${createdId}`);
    assert.equal(pauseRes.ok, true);
    assert.equal(manager.getSnapshot().scheduledTasks.find((t) => t.id === createdId)?.paused, true);

    const resumeRes = await handler.execute(`#jadwal resume ${createdId}`);
    assert.equal(resumeRes.ok, true);
    assert.equal(manager.getSnapshot().scheduledTasks.find((t) => t.id === createdId)?.paused, false);

    const cancelRes = await handler.execute(`#jadwal cancel ${createdId}`);
    assert.equal(cancelRes.ok, true);
    assert.equal(manager.getSnapshot().scheduledTasks.length, 2);

    const histEmpty = await handler.execute('#jadwal history');
    assert.equal(histEmpty.ok, true);
    assert.match(histEmpty.output, /Belum ada riwayat/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('HTTP API /api/bot/plugins/scheduler supports create, edit, pause, and delete cleanly', async () => {
  const dir = makeTempDir('cuyara-api-sched-');
  const runtime = new WhatsAppBotRuntime(dir, {
    botId: 'main',
    botLabel: 'Main',
  });
  const app = express();
  app.use(express.json());
  app.use('/api', createBotApiRouter(runtime));

  const server = await new Promise<http.Server>((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });

  try {
    const addr = server.address() as { port: number };
    const base = `http://127.0.0.1:${addr.port}/api`;

    const createRes = await fetch(`${base}/bot/plugins/scheduler`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: 'Follow Up Klien',
        targetJid: '6281299988877',
        messagePayload: 'Halo Kak, follow up penawaran.',
        intervalMinutes: 60,
        quietHoursEnabled: false,
        quietStart: '22:00',
        quietEnd: '06:00',
        enabled: true,
        scheduleKind: 'ONE_TIME',
        scheduledAtMs: Date.UTC(2027, 0, 1, 3, 0, 0),
        timezone: 'Asia/Jakarta',
        recurrence: 'NONE',
      }),
    });
    assert.equal(createRes.status, 200);
    const createdJson = (await createRes.json()) as { scheduledTasks: Array<{ id: string; title: string; paused?: boolean }> };
    assert.equal(createdJson.scheduledTasks.length, 1);
    const taskId = createdJson.scheduledTasks[0].id;

    // Edit same task id
    const editRes = await fetch(`${base}/bot/plugins/scheduler`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: taskId,
        title: 'Follow Up Klien (Revisi)',
        targetJid: '6281299988877',
        messagePayload: 'Halo Kak, revisi penawaran.',
        intervalMinutes: 60,
        quietHoursEnabled: false,
        quietStart: '22:00',
        quietEnd: '06:00',
        enabled: true,
        scheduleKind: 'ONE_TIME',
        scheduledAtMs: Date.UTC(2027, 0, 2, 3, 0, 0),
        timezone: 'Asia/Jakarta',
        recurrence: 'NONE',
      }),
    });
    assert.equal(editRes.status, 200);
    const editJson = (await editRes.json()) as { scheduledTasks: Array<{ id: string; title: string }> };
    assert.equal(editJson.scheduledTasks.length, 1);
    assert.equal(editJson.scheduledTasks[0].title, 'Follow Up Klien (Revisi)');

    // Pause
    const pauseRes = await fetch(`${base}/bot/plugins/scheduler/${taskId}/pause`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ paused: true }),
    });
    assert.equal(pauseRes.status, 200);
    const pauseJson = (await pauseRes.json()) as { scheduledTasks: Array<{ paused?: boolean }> };
    assert.equal(pauseJson.scheduledTasks[0].paused, true);

    // Delete
    const delRes = await fetch(`${base}/bot/plugins/scheduler/${taskId}`, { method: 'DELETE' });
    assert.equal(delRes.status, 200);
    const delJson = (await delRes.json()) as { scheduledTasks: unknown[] };
    assert.equal(delJson.scheduledTasks.length, 0);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    runtime.shutdown();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
