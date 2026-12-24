import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { StructuredBotLogger } from './logger.ts';
import { GroupManager } from './ecosystemServices.ts';
import {
  decryptBackupBundle,
  encryptBackupBundle,
  isWithinBusinessHours,
  SmartResponderManager,
} from './smartResponder.ts';

function makeTempDir(prefix: string): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

test('SmartResponderManager handles keyword auto-reply with cooldown, scope, and AFK auto-disable', () => {
  const dir = makeTempDir('cuyara-smart-');
  try {
    const logger = new StructuredBotLogger();
    const mgr = new SmartResponderManager(dir, logger);

    const rule = mgr.upsertRule({
      name: 'Info Harga',
      keywords: ['harga', 'pricelist'],
      matchMode: 'contains',
      scope: 'private',
      replyText: 'Halo {pengirim}, daftar harga mulai Rp 10.000.',
      cooldownSec: 60,
    });
    assert.equal(rule.enabled, true);

    // Group should be ignored because scope is private
    const groupHit = mgr.evaluateIncomingMessage({
      remoteJid: '12036300001@g.us',
      senderName: 'Budi',
      text: 'Kak info harga dong',
      isGroup: true,
      nowMs: 1_700_000_000_000,
    });
    assert.equal(groupHit, null);

    // Private chat matches
    const privHit = mgr.evaluateIncomingMessage({
      remoteJid: '628123456@s.whatsapp.net',
      senderName: 'Siti',
      text: 'Kak info HARGA dong',
      isGroup: false,
      nowMs: 1_700_000_000_000,
    });
    assert.equal(privHit?.kind, 'KEYWORD');
    assert.match(privHit?.replyText ?? '', /Halo Siti/);

    // Cooldown prevents duplicate reply inside 60s
    const cooled = mgr.evaluateIncomingMessage({
      remoteJid: '628123456@s.whatsapp.net',
      senderName: 'Siti',
      text: 'pricelist ya',
      isGroup: false,
      nowMs: 1_700_000_010_000,
    });
    assert.equal(cooled, null);

    // AFK replies on non-keyword private chat & disables on owner activity
    mgr.updateAfk({ enabled: true, reason: 'Sedang rapat', cooldownSec: 60 });
    const afkHit = mgr.evaluateIncomingMessage({
      remoteJid: '628999999@s.whatsapp.net',
      senderName: 'Andi',
      text: 'Halo kak',
      isGroup: false,
      nowMs: 1_700_000_020_000,
    });
    assert.equal(afkHit?.kind, 'AFK');
    assert.match(afkHit?.replyText ?? '', /Sedang rapat/);

    const act = mgr.handleOwnerActivity(false);
    assert.equal(act.disabledAfk, true);
    assert.equal(mgr.getSnapshot().afk.enabled, false);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('isWithinBusinessHours accurately evaluates WIB schedule and overnight shifts', () => {
  // 2026-12-07 is Monday (day=1). 02:00 UTC = 09:00 WIB (open 08:00-21:00)
  const monMorningWib = Date.UTC(2026, 11, 7, 2, 0, 0);
  // 15:00 UTC = 22:00 WIB (closed)
  const monNightWib = Date.UTC(2026, 11, 7, 15, 0, 0);

  const settings = {
    enabled: true,
    timezoneOffsetMinutes: 420,
    openTime: '08:00',
    closeTime: '21:00',
    activeDays: [1, 2, 3, 4, 5],
    scope: 'private' as const,
    cooldownSec: 300,
    afterHoursReply: 'Tutup',
  };
  assert.equal(isWithinBusinessHours(settings, monMorningWib), true);
  assert.equal(isWithinBusinessHours(settings, monNightWib), false);
});

test('GroupManager detects anti-virtex, bad words, blocked domains, auto-warn -> kick, and scheduled transitions', () => {
  const dir = makeTempDir('cuyara-group-');
  try {
    const logger = new StructuredBotLogger();
    const gm = new GroupManager(dir, logger);
    gm.updateSettings({
      antiVirtex: true,
      maxMessageChars: 500,
      maxCombiningChars: 20,
      antiBadWord: true,
      badWords: ['judol'],
      blockedDomains: ['scam.example'],
      autoWarnEnabled: true,
      maxWarnings: 3,
      autoKickOnMaxWarn: true,
      groupScheduleEnabled: true,
      groupOpenTime: '07:00',
      groupCloseTime: '22:00',
      groupScheduleTimezoneOffset: 420,
      scheduledGroupJids: ['120363012345@g.us'],
    });

    const gJid = '120363012345@g.us';
    const userJid = '62811111@s.whatsapp.net';

    const w1 = gm.inspectGroupMessage(gJid, userJid, 'promo judol murah');
    assert.equal(w1.hasBadWord, true);
    assert.equal(w1.warningCount, 1);
    assert.equal(w1.shouldWarn, true);
    assert.equal(w1.shouldKick, false);

    const w2 = gm.inspectGroupMessage(gJid, userJid, 'klik https://scam.example/x');
    assert.equal(w2.hasBlockedDomain, true);
    assert.equal(w2.warningCount, 2);
    assert.equal(w2.shouldKick, false);

    // Combining Unicode bomb triggers anti-virtex & hits 3/3 -> shouldKick
    const w3 = gm.inspectGroupMessage(gJid, userJid, `a${'\u0301'.repeat(30)}`);
    assert.equal(w3.isVirtex, true);
    assert.equal(w3.warningCount, 3);
    assert.equal(w3.shouldKick, true);

    assert.equal(gm.listWarnings(gJid).length, 1);
    assert.equal(gm.resetWarning(gJid, userJid).cleared, 1);
    assert.equal(gm.listWarnings(gJid).length, 0);

    // 00:00 UTC = 07:00 WIB -> triggers open once (deduped second call)
    const openTs = Date.UTC(2026, 11, 7, 0, 0, 10);
    const t1 = gm.evaluateGroupScheduleTransition(openTs);
    assert.equal(t1?.action, 'open');
    assert.deepEqual(t1?.groupJids, [gJid]);
    assert.equal(gm.evaluateGroupScheduleTransition(openTs + 15_000), null);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('AES-256-GCM encrypted backup round-trips cleanly and rejects wrong passphrase or tampering', () => {
  const sample = { schemaVersion: 2, config: { autoReadStatus: true }, rules: ['harga'] };
  const envelope = encryptBackupBundle(sample, 'RahasiaKuat#2026');
  assert.equal(envelope.format, 'CUYARA_ENC_BACKUP_V1');
  assert.equal(envelope.algorithm, 'aes-256-gcm');

  const restored = decryptBackupBundle(envelope, 'RahasiaKuat#2026');
  assert.deepEqual(restored, sample);

  assert.throws(() => decryptBackupBundle(envelope, 'PasswordSalah123'), /Password salah/i);

  const tampered = { ...envelope, ciphertextB64: Buffer.from('corrupted').toString('base64') };
  assert.throws(() => decryptBackupBundle(tampered, 'RahasiaKuat#2026'), /Gagal mendekripsi/i);
});
