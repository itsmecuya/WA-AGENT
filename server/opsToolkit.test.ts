import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { StructuredBotLogger } from './logger.ts';
import { GroupManager } from './ecosystemServices.ts';
import { escapeCsvCellSafe, OpsToolkitManager } from './opsToolkitManager.ts';
import { GeminiAutoReplyManager } from './geminiAutoReplyManager.ts';

function makeTempDir(prefix: string): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

test('OpsToolkitManager: cashbook summary & formula-injection-safe CSV export', () => {
  const dir = makeTempDir('cuyara-ops-cash-');
  try {
    const logger = new StructuredBotLogger(50);
    const ops = new OpsToolkitManager(dir, logger);

    ops.addCashEntry({ type: 'IN', amount: 150000, category: 'Order', note: '=SUM(A1:A5)' });
    ops.addCashEntry({ type: 'OUT', amount: 25000, category: '+Admin', note: '@cmd|calc' });
    ops.addCashEntry({ type: 'IN', amount: 50000, category: 'Order', note: '-discount, "VIP"' });

    const sum = ops.getCashSummary('all');
    assert.equal(sum.totalIn, 200000);
    assert.equal(sum.totalOut, 25000);
    assert.equal(sum.balance, 175000);
    assert.equal(sum.count, 3);

    const csv = ops.exportCashCsv();
    assert.ok(csv.includes("'=SUM(A1:A5)"));
    assert.ok(csv.includes("'+Admin"));
    assert.ok(csv.includes("'@cmd|calc"));
    assert.equal(escapeCsvCellSafe('=1+1'), "'=1+1");
    assert.equal(escapeCsvCellSafe('normal'), 'normal');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('OpsToolkitManager: device health alerts, cooldown, and disconnect spike', () => {
  const dir = makeTempDir('cuyara-ops-health-');
  try {
    const logger = new StructuredBotLogger(50);
    const ops = new OpsToolkitManager(dir, logger);
    ops.updateHealthSettings({
      enabled: true,
      minBatteryPercent: 20,
      maxTemperatureC: 42,
      cooldownMinutes: 30,
      disconnectSpikeCount: 3,
      disconnectWindowMinutes: 15,
    });

    const t0 = 1_700_000_000_000;
    const r1 = ops.evaluateDeviceHealth({ batteryPercent: 15, isCharging: false, temperatureC: 44, nowMs: t0 });
    assert.equal(r1.alerts.length, 2);

    // Within cooldown -> suppressed
    const r2 = ops.evaluateDeviceHealth({ batteryPercent: 12, isCharging: false, temperatureC: 45, nowMs: t0 + 60_000 });
    assert.equal(r2.alerts.length, 0);

    // Disconnect spike
    ops.recordDisconnect(t0);
    ops.recordDisconnect(t0 + 10_000);
    assert.equal(ops.checkDisconnectSpike(t0 + 15_000), null);
    ops.recordDisconnect(t0 + 20_000);
    assert.ok(ops.checkDisconnectSpike(t0 + 25_000)?.includes('3x'));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('OpsToolkitManager: interactive attendance/bill confirmation & deduplication', () => {
  const dir = makeTempDir('cuyara-ops-rem-');
  try {
    const logger = new StructuredBotLogger(50);
    const ops = new OpsToolkitManager(dir, logger);
    const gJid = '1203630001@g.us';

    ops.createQuickAttendance(gJid, 'Rapat Malam');
    const c1 = ops.evaluateIncomingConfirmation({
      remoteJid: gJid,
      senderJid: '628111@s.whatsapp.net',
      senderName: 'Rani',
      text: 'Hadir kak',
    });
    assert.ok(c1);
    assert.equal(c1.reminder.confirmations.length, 1);

    // Duplicate from same sender ignored
    const c2 = ops.evaluateIncomingConfirmation({
      remoteJid: gJid,
      senderJid: '628111@s.whatsapp.net',
      senderName: 'Rani',
      text: 'hadir',
    });
    assert.equal(c2, null);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('GroupManager: admin whitelist, anti-media spam, and overnight quiet mode', () => {
  const dir = makeTempDir('cuyara-grp-guard-');
  try {
    const logger = new StructuredBotLogger(50);
    const gm = new GroupManager(dir, logger);
    gm.updateSettings({
      exemptGroupAdmins: true,
      antiLink: true,
      antiMediaSpam: true,
      maxMediaPer30s: 2,
      quietModeEnabled: true,
      quietStartTime: '23:00',
      quietEndTime: '05:00',
      groupScheduleTimezoneOffset: 420,
    });

    // 23:30 WIB == 16:30 UTC
    const nightWibMs = Date.UTC(2026, 4, 10, 16, 30, 0);
    // 10:00 WIB == 03:00 UTC
    const dayWibMs = Date.UTC(2026, 4, 10, 3, 0, 0);

    // Admin is exempt from all rules including link + quiet mode
    const adminRes = gm.inspectGroupMessage('g@g.us', 'admin@s.whatsapp.net', 'https://example.com', {
      isAdmin: true,
      isMedia: true,
      nowMs: nightWibMs,
    });
    assert.equal(adminRes.exemptedAdmin, true);
    assert.equal(adminRes.violated, false);

    // Non-admin triggers overnight quiet mode
    const nightMember = gm.inspectGroupMessage('g@g.us', 'user@s.whatsapp.net', 'halo', {
      isAdmin: false,
      nowMs: nightWibMs,
    });
    assert.equal(nightMember.isQuietMode, true);
    assert.equal(nightMember.violated, true);

    // Non-admin media spam during daytime (3rd media in 30s violates max=2)
    assert.equal(
      gm.inspectGroupMessage('g@g.us', 'm@s.whatsapp.net', '', { isMedia: true, nowMs: dayWibMs }).isMediaSpam,
      false
    );
    assert.equal(
      gm.inspectGroupMessage('g@g.us', 'm@s.whatsapp.net', '', { isMedia: true, nowMs: dayWibMs + 1000 }).isMediaSpam,
      false
    );
    assert.equal(
      gm.inspectGroupMessage('g@g.us', 'm@s.whatsapp.net', '', { isMedia: true, nowMs: dayWibMs + 2000 }).isMediaSpam,
      true
    );
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('GeminiAutoReplyManager: tone persona, rolling context, cooldown, and scope filtering', async () => {
  const dir = makeTempDir('cuyara-gemini-ar-');
  try {
    const logger = new StructuredBotLogger(50);
    const seenPrompts: Array<{ sys: string; contents: string }> = [];
    const manager = new GeminiAutoReplyManager(dir, logger, async ({ systemInstruction, contents }) => {
      seenPrompts.push({ sys: systemInstruction, contents });
      return `Balasan kontekstual #${seenPrompts.length}`;
    });

    manager.updateSettings({
      enabled: true,
      tone: 'CS_TOKO',
      scope: 'private',
      cooldownSec: 30,
      customPersona: 'Selalu sapa dengan Kak',
      businessContext: 'Buka 08:00-21:00 WIB',
    });

    const t0 = 1_700_000_000_000;
    assert.equal(
      manager.shouldReplyIncoming({ remoteJid: '123@g.us', isGroup: true, messageText: 'halo', nowMs: t0 }),
      false
    );
    assert.equal(
      manager.shouldReplyIncoming({ remoteJid: '628@s.whatsapp.net', isGroup: false, messageText: '#menu', nowMs: t0 }),
      false
    );
    assert.equal(
      manager.shouldReplyIncoming({ remoteJid: '628@s.whatsapp.net', isGroup: false, messageText: 'masih buka?', nowMs: t0 }),
      true
    );

    const r1 = await manager.generateReply({
      remoteJid: '628@s.whatsapp.net',
      senderName: 'Budi',
      messageText: 'masih buka?',
      nowMs: t0,
    });
    assert.equal(r1.tone, 'CS_TOKO');
    assert.ok(seenPrompts[0].sys.includes('CS_TOKO'));
    assert.ok(seenPrompts[0].sys.includes('Buka 08:00-21:00 WIB'));

    // Cooldown active immediately after reply
    assert.equal(
      manager.shouldReplyIncoming({ remoteJid: '628@s.whatsapp.net', isGroup: false, messageText: 'halo lagi', nowMs: t0 + 5_000 }),
      false
    );

    // Second turn includes previous conversation context
    await manager.generateReply({
      remoteJid: '628@s.whatsapp.net',
      senderName: 'Budi',
      messageText: 'harganya berapa?',
      nowMs: t0 + 35_000,
    });
    assert.ok(seenPrompts[1].contents.includes('Riwayat percakapan terakhir'));
    assert.ok(seenPrompts[1].contents.includes('masih buka?'));
    assert.equal(manager.getSettings().replyCount, 2);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
