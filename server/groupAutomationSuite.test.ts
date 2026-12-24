import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { proto, type WASocket } from '@whiskeysockets/baileys';
import { startCuyaraServer } from '../server.ts';
import {
  CUYARA_FEATURE_REGISTRY,
  findRegistryFeatureById,
} from '../src/core/groupFeatureRegistry.ts';
import { CommandHandler } from './commandHandler.ts';
import { ConfigManager } from './configManager.ts';
import { ContactManager } from './contactManager.ts';
import { GroupManager } from './ecosystemServices.ts';
import { GroupAutomationManager } from './groupAutomationSuite.ts';
import { StructuredBotLogger } from './logger.ts';
import { MessageMonitor } from './messageMonitor.ts';
import { decryptBackupBundle } from './smartResponder.ts';
import { WhatsAppBotRuntime } from './whatsappRuntime.ts';

function makeTempDir(prefix: string): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

async function withEnv(
  vars: Record<string, string | undefined>,
  fn: () => Promise<void>
): Promise<void> {
  const prev = new Map<string, string | undefined>();
  for (const [k, v] of Object.entries(vars)) {
    prev.set(k, process.env[k]);
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
  try {
    await fn();
  } finally {
    for (const [k, v] of prev.entries()) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  }
}

test('Group Suite Registry & Config Precedence: all registered features are unique and hierarchy resolves & resets cleanly', () => {
  assert.equal(CUYARA_FEATURE_REGISTRY.length, 34);
  const ids = new Set(CUYARA_FEATURE_REGISTRY.map((f) => f.id));
  assert.equal(ids.size, 34, 'Every feature ID in CUYARA_FEATURE_REGISTRY must be unique');
  for (const cat of ['GROUP_MANAGEMENT', 'MODERATION', 'SMART_AUTOMATION', 'ANALYTICS_UTILITY']) {
    assert.ok(
      CUYARA_FEATURE_REGISTRY.some((f) => f.category === cat),
      `Missing category ${cat}`
    );
  }
  assert.ok(findRegistryFeatureById('group.tagall'));
  assert.ok(findRegistryFeatureById('util.chatbackup'));

  const dir = makeTempDir('cuyara-ga-prec-');
  try {
    const logger = new StructuredBotLogger();
    const configMgr = new ConfigManager(dir);
    const groupMgr = new GroupManager(dir, logger);
    const ga = new GroupAutomationManager({
      storageRootDir: dir,
      botId: 'default',
      botLabel: 'Bot Utama',
      configManager: configMgr,
      groupManager: groupMgr,
      logger,
    });

    const g1 = '120363100000001@g.us';
    const g2 = '120363100000002@g.us';

    // Global < Account < Group < Feature override
    ga.updateGlobalConfig({ antiToxicEnabled: false, warningMaxCount: 4 });
    assert.equal(ga.resolveEffectiveConfig(g1).warningMaxCount, 4);
    assert.equal(ga.isFeatureEnabled('mod.antitoxic', g1), false);

    ga.updateAccountConfig({ warningMaxCount: 5, antiToxicEnabled: true });
    assert.equal(ga.resolveEffectiveConfig(g1).warningMaxCount, 5);
    assert.equal(ga.isFeatureEnabled('mod.antitoxic', g1), true);

    ga.updateGroupConfig(g1, { warningMaxCount: 2 });
    ga.setFeatureToggle({
      featureId: 'mod.antitoxic',
      enabled: false,
      scope: 'GROUP',
      groupJid: g1,
      cooldownSec: 12,
      autoDeleteCommand: false,
    });

    assert.equal(ga.resolveEffectiveConfig(g1).warningMaxCount, 2);
    assert.equal(ga.isFeatureEnabled('mod.antitoxic', g1), false);
    assert.equal(ga.shouldAutoDeleteCommand('mod.antitoxic', g1), false);
    // g2 still inherits account settings
    assert.equal(ga.resolveEffectiveConfig(g2).warningMaxCount, 5);
    assert.equal(ga.isFeatureEnabled('mod.antitoxic', g2), true);

    // Reset group override returns g1 back to account config
    ga.resetGroupConfig(g1);
    assert.equal(ga.resolveEffectiveConfig(g1).warningMaxCount, 5);
    assert.equal(ga.isFeatureEnabled('mod.antitoxic', g1), true);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('Group Suite Moderation: AntiLink, AntiSpam, AntiToxic (LOW/MEDIUM/HIGH + whitelist), AntiFloodMention & Warning TTL work accurately', () => {
  const dir = makeTempDir('cuyara-ga-mod-');
  try {
    const logger = new StructuredBotLogger();
    const configMgr = new ConfigManager(dir);
    const groupMgr = new GroupManager(dir, logger);
    const ga = new GroupAutomationManager({
      storageRootDir: dir,
      botId: 'default',
      botLabel: 'Bot Utama',
      configManager: configMgr,
      groupManager: groupMgr,
      logger,
    });
    const g = '120363200000001@g.us';
    const user = '628111222333@s.whatsapp.net';
    const admin = '628999888777@s.whatsapp.net';

    ga.updateGroupConfig(g, {
      exemptGroupAdmins: true,
      antiLinkEnabled: true,
      antiLinkMode: 'DELETE_AND_WARN',
      antiLinkWhitelist: ['youtube.com'],
      antiLinkBlockedDomains: ['spam.example'],
      antiSpamEnabled: true,
      antiSpamWindowSec: 10,
      antiSpamMaxMessages: 4,
      antiSpamRepeatMax: 3,
      antiSpamCmdRepeatMax: 3,
      antiSpamCooldownSec: 5,
      antiSpamMode: 'WARN',
      antiToxicEnabled: true,
      antiToxicSensitivity: 'HIGH',
      antiToxicBlockedWords: ['anjing', 'kasar'],
      antiToxicWhitelist: ['anjir'],
      antiToxicMode: 'KICK_ON_MAX_WARN',
      antiFloodMentionEnabled: true,
      antiFloodMentionMax: 3,
      warningEnabled: true,
      warningMaxCount: 3,
      warningExpiryHours: 1,
      warningAutoKick: true,
    });

    // Admin exemption
    const adminRes = ga.inspectGroupModeration({
      groupJid: g,
      participantJid: admin,
      text: 'https://spam.example anjing',
      senderIsAdmin: true,
      botIsAdmin: true,
      nowMs: 1_000_000,
    });
    assert.equal(adminRes.exemptedAdmin, true);
    assert.equal(adminRes.violated, false);

    // AntiLink whitelist passes; unwhitelisted triggers delete+warn
    const safeUrl = ga.inspectGroupModeration({
      groupJid: g,
      participantJid: user,
      text: 'Cek video https://youtube.com/watch?v=123',
      senderIsAdmin: false,
      botIsAdmin: true,
      nowMs: 1_001_000,
    });
    assert.equal(safeUrl.violated, false);

    const badUrl = ga.inspectGroupModeration({
      groupJid: g,
      participantJid: user,
      text: 'Klik https://spam.example/promo sekarang',
      senderIsAdmin: false,
      botIsAdmin: true,
      nowMs: 1_002_000,
    });
    assert.equal(badUrl.violated, true);
    assert.ok(badUrl.reasons.includes('ANTI-LINK'));
    assert.equal(badUrl.shouldDeleteMessage, true);
    assert.equal(badUrl.warningCount, 1);

    // AntiToxic whitelist passes; punctuation obfuscation normalization catches a.n.j.i.n.g under HIGH sensitivity
    const whitelistedWord = ga.inspectGroupModeration({
      groupJid: g,
      participantJid: user,
      text: 'wah anjir keren banget',
      senderIsAdmin: false,
      botIsAdmin: true,
      nowMs: 1_010_000,
    });
    assert.equal(whitelistedWord.violated, false);

    const toxicObfuscated = ga.inspectGroupModeration({
      groupJid: g,
      participantJid: user,
      text: 'dasar a.n.j.i.n.g kamu',
      senderIsAdmin: false,
      botIsAdmin: true,
      nowMs: 1_012_000,
    });
    assert.equal(toxicObfuscated.violated, true);
    assert.ok(toxicObfuscated.reasons.includes('ANTI-TOXIC'));
    assert.equal(toxicObfuscated.warningCount, 2);

    // AntiFloodMention pushes warnings to 3 -> autoKick when botIsAdmin
    const floodMention = ga.inspectGroupModeration({
      groupJid: g,
      participantJid: user,
      text: '@11111 @22222 @33333 @44444',
      mentionedJids: ['1@s.whatsapp.net', '2@s.whatsapp.net', '3@s.whatsapp.net', '4@s.whatsapp.net'],
      senderIsAdmin: false,
      botIsAdmin: true,
      nowMs: 1_020_000,
    });
    assert.equal(floodMention.violated, true);
    assert.ok(floodMention.reasons.includes('ANTI-FLOOD-MENTION'));
    assert.equal(floodMention.warningCount, 3);
    assert.equal(floodMention.shouldKick, true);

    // Warning TTL expiry (> 1 hour)
    const activeAfterExpiry = ga.listWarnings(g, 1_020_000 + 2 * 3600_000);
    assert.equal(activeAfterExpiry.length, 0);

    // AntiSpam repeated message & resetWarnings
    const spammer = '628555666777@s.whatsapp.net';
    ga.inspectGroupModeration({ groupJid: g, participantJid: spammer, text: 'halo promo', senderIsAdmin: false, botIsAdmin: false, nowMs: 5_000_000 });
    ga.inspectGroupModeration({ groupJid: g, participantJid: spammer, text: 'halo promo', senderIsAdmin: false, botIsAdmin: false, nowMs: 5_001_000 });
    const spamHit = ga.inspectGroupModeration({ groupJid: g, participantJid: spammer, text: 'halo promo', senderIsAdmin: false, botIsAdmin: false, nowMs: 5_002_000 });
    assert.equal(spamHit.violated, true);
    assert.ok(spamHit.reasons.includes('ANTI-SPAM'));
    assert.equal(spamHit.shouldDeleteMessage, false, 'Bot is not admin, cannot delete message');

    const cleared = ga.resetWarnings(g, spammer);
    assert.equal(cleared.cleared, 1);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('Group Suite AutoReply, AutoReact, Config Backup/Restore & Encrypted Local ChatBackup work reliably', () => {
  const dir = makeTempDir('cuyara-ga-smart-');
  try {
    const logger = new StructuredBotLogger();
    const configMgr = new ConfigManager(dir);
    const groupMgr = new GroupManager(dir, logger);
    const ga = new GroupAutomationManager({
      storageRootDir: dir,
      botId: 'default',
      botLabel: 'Bot Utama',
      configManager: configMgr,
      groupManager: groupMgr,
      logger,
    });

    const g1 = '120363300000001@g.us';
    const g2 = '120363300000002@g.us';

    ga.upsertAutoReplyRule({
      groupJid: g1,
      name: 'Jam Operasional',
      keywords: ['jam buka', 'buka kapan'],
      matchMode: 'contains',
      replyText: 'Toko buka pukul 08:00 - 21:00 WIB.',
      cooldownSec: 30,
    });
    ga.upsertAutoReactRule({
      groupJid: g1,
      keywords: ['mantap', 'keren'],
      emoji: '🔥',
      cooldownSec: 15,
    });

    // Cross-group isolation: g2 must NOT match g1 rules
    assert.equal(
      ga.evaluateGroupAutoReply({
        groupJid: g2,
        senderJid: '6281@s.whatsapp.net',
        text: 'jam buka?',
        isCommand: false,
        nowMs: 100_000,
      }),
      null
    );

    const arHit = ga.evaluateGroupAutoReply({
      groupJid: g1,
      senderJid: '6281@s.whatsapp.net',
      text: 'Permisi min, jam buka hari ini?',
      isCommand: false,
      nowMs: 100_000,
    });
    assert.ok(arHit);
    assert.match(arHit.replyText, /08:00 - 21:00/);
    // Cooldown suppresses immediate repeat from same sender
    assert.equal(
      ga.evaluateGroupAutoReply({
        groupJid: g1,
        senderJid: '6281@s.whatsapp.net',
        text: 'jam buka?',
        isCommand: false,
        nowMs: 105_000,
      }),
      null
    );

    const reactHit = ga.evaluateGroupAutoReact({
      groupJid: g1,
      text: 'wah mantap sekali hasilnya',
      nowMs: 100_000,
    });
    assert.equal(reactHit?.emoji, '🔥');

    // Observed chat buffer & ChatBackup consent check
    ga.recordObservedGroupMessage({
      groupJid: g1,
      groupSubject: 'Komunitas Test',
      senderJid: '6281@s.whatsapp.net',
      senderName: 'Budi',
      messageType: 'TEXT',
      text: 'Halo semua!',
      isMedia: false,
      isCommand: false,
      timestampMs: 110_000,
    });

    assert.throws(() =>
      ga.exportLocalChatBackup({
        groupJid: g1,
        consentConfirmed: false,
        format: 'txt',
      })
    );

    const txtBackup = ga.exportLocalChatBackup({
      groupJid: g1,
      consentConfirmed: true,
      format: 'txt',
    });
    assert.equal(txtBackup.encrypted, false);
    assert.match(String(txtBackup.content), /Halo semua!/);

    const encBackup = ga.exportLocalChatBackup({
      groupJid: g1,
      consentConfirmed: true,
      format: 'json',
      passphrase: 'cuyara-secret-pass-2026',
    });
    assert.equal(encBackup.encrypted, true);
    const decrypted = decryptBackupBundle(encBackup.content, 'cuyara-secret-pass-2026');
    assert.equal(decrypted.format, 'CUYARA_GROUP_CHATBACKUP_V1');
    assert.ok(Array.isArray(decrypted.bufferedMessages));
    assert.equal((decrypted.bufferedMessages as unknown[]).length, 1);

    // Export/import suite config backup
    const cfgBundle = ga.exportConfigBackup();
    const gaRestored = new GroupAutomationManager({
      storageRootDir: makeTempDir('cuyara-ga-restore-'),
      botId: 'default',
      botLabel: 'Bot Utama',
      configManager: configMgr,
      groupManager: groupMgr,
      logger,
    });
    gaRestored.importConfigBackup(cfgBundle);
    assert.equal(gaRestored.listAutoReplyRules(g1).length, 1);
    assert.equal(gaRestored.listAutoReactRules(g1).length, 1);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('WhatsAppBotRuntime Group Suite: Dashboard Actions, WhatsApp Commands, Presence Guards, AutoDelete, Moderation, AFK Group Mention, Onboarding & AntiDelete work end-to-end', async () => {
  const dir = makeTempDir('cuyara-ga-rt-');
  const rt = new WhatsAppBotRuntime(dir, { botId: 'default', botLabel: 'Bot Utama' });
  try {
    const gJid = '120363400000001@g.us';
    const ownerJid = '628172300004@s.whatsapp.net';
    const adminJid = '628123450001@s.whatsapp.net';
    const memberJid = '628123450002@s.whatsapp.net';
    const botJid = '628990000000@s.whatsapp.net';

    const sentMessages: Array<{ jid: string; content: Record<string, unknown> }> = [];
    const presenceCalls: Array<{ mode: string; jid: string }> = [];
    const readCalls: Array<unknown> = [];
    const participantUpdates: Array<{ jid: string; targets: string[]; action: string }> = [];
    const settingUpdates: Array<{ jid: string; setting: string }> = [];
    const subjectUpdates: Array<{ jid: string; subject: string }> = [];
    const descUpdates: Array<{ jid: string; desc: string }> = [];
    let revokeCodeCount = 0;

    let botRole: 'admin' | null = 'admin';

    const mockSock = {
      user: { id: `${botJid.split('@')[0]}:1@s.whatsapp.net`, name: 'CUYARA Bot' },
      ev: { removeAllListeners: () => {}, on: () => {} },
      sendMessage: async (jid: string, content: Record<string, unknown>) => {
        sentMessages.push({ jid, content });
        return { key: { id: `bot_msg_${sentMessages.length}`, remoteJid: jid, fromMe: true } };
      },
      sendPresenceUpdate: async (mode: string, jid: string) => {
        presenceCalls.push({ mode, jid });
      },
      readMessages: async (keys: unknown[]) => {
        readCalls.push(...keys);
      },
      groupFetchAllParticipating: async () => ({
        [gJid]: {
          id: gJid,
          subject: 'Grup Komunitas CUYARA',
          announce: false,
          participants: [
            { id: botJid, admin: botRole },
            { id: ownerJid, admin: 'superadmin' },
            { id: adminJid, admin: 'admin' },
            { id: memberJid, admin: null },
          ],
        },
      }),
      groupMetadata: async () => ({
        id: gJid,
        subject: 'Grup Komunitas CUYARA',
        desc: 'Grup diskusi resmi',
        announce: false,
        restrict: false,
        owner: ownerJid,
        participants: [
          { id: botJid, admin: botRole },
          { id: ownerJid, admin: 'superadmin' },
          { id: adminJid, admin: 'admin' },
          { id: memberJid, admin: null },
        ],
      }),
      groupParticipantsUpdate: async (jid: string, targets: string[], action: string) => {
        participantUpdates.push({ jid, targets, action });
      },
      groupSettingUpdate: async (jid: string, setting: string) => {
        settingUpdates.push({ jid, setting });
      },
      groupRevokeInvite: async () => {
        revokeCodeCount += 1;
        return 'NEWINVITECODE123';
      },
      groupUpdateSubject: async (jid: string, subject: string) => {
        subjectUpdates.push({ jid, subject });
      },
      groupUpdateDescription: async (jid: string, desc: string) => {
        descUpdates.push({ jid, desc });
      },
    } as unknown as WASocket;

    const rtAny = rt as unknown as {
      activeSocket: WASocket | null;
      connectionState: string;
      handleIncomingMessage: (sock: WASocket, msg: unknown, meta?: unknown) => Promise<void>;
      handleGroupParticipantsEvent: (
        sock: WASocket,
        ev: { id: string; participants: Array<string | { id?: string }>; action: string }
      ) => Promise<void>;
      messageMonitor: MessageMonitor;
      smartResponder: { updateAfk: (patch: { enabled?: boolean; reason?: string }) => unknown };
    };
    rtAny.activeSocket = mockSock;
    rtAny.connectionState = 'CONNECTED';

    // 1. Dashboard actions (Batch 1)
    const lockRes = await rt.executeGroupDashboardAction({ groupJid: gJid, action: 'LOCK' });
    assert.equal(lockRes.ok, true);
    assert.equal(settingUpdates[0]?.setting, 'announcement');

    const unlockRes = await rt.executeGroupDashboardAction({ groupJid: gJid, action: 'UNLOCK' });
    assert.equal(unlockRes.ok, true);
    assert.equal(settingUpdates[1]?.setting, 'not_announcement');

    const infoRes = await rt.executeGroupDashboardAction({ groupJid: gJid, action: 'GROUPINFO' });
    assert.equal(infoRes.ok, true);
    assert.match(infoRes.detail, /Grup Komunitas CUYARA/);

    await rt.executeGroupDashboardAction({ groupJid: gJid, action: 'TAGALL', text: 'Rapat jam 8' });
    await rt.executeGroupDashboardAction({ groupJid: gJid, action: 'HIDETAG', text: 'Pengumuman penting' });
    await rt.executeGroupDashboardAction({ groupJid: gJid, action: 'TAGADMIN', text: 'Cek laporan' });
    await rt.executeGroupDashboardAction({
      groupJid: gJid,
      action: 'POLL',
      pollQuestion: 'Pilih hari meetup?',
      pollOptions: ['Sabtu', 'Minggu'],
      multiSelect: false,
    });
    const resetLinkRes = await rt.executeGroupDashboardAction({ groupJid: gJid, action: 'RESETLINK' });
    assert.equal(revokeCodeCount, 1);
    assert.match(resetLinkRes.detail, /chat\.whatsapp\.com\/NEWINVITECODE123/);

    await rt.executeGroupDashboardAction({ groupJid: gJid, action: 'SETNAME', text: 'Nama Baru CUYARA' });
    await rt.executeGroupDashboardAction({ groupJid: gJid, action: 'SETDESC', text: 'Deskripsi Baru' });
    assert.equal(subjectUpdates[0]?.subject, 'Nama Baru CUYARA');
    assert.equal(descUpdates[0]?.desc, 'Deskripsi Baru');

    // Protect superadmin & bot self from demote
    await assert.rejects(() =>
      rt.executeGroupDashboardAction({ groupJid: gJid, action: 'DEMOTE', targetJids: [ownerJid] })
    );
    await assert.rejects(() =>
      rt.executeGroupDashboardAction({ groupJid: gJid, action: 'DEMOTE', targetJids: [botJid] })
    );
    await rt.executeGroupDashboardAction({ groupJid: gJid, action: 'DEMOTE', targetJids: [adminJid] });
    assert.equal(participantUpdates.some((u) => u.action === 'demote' && u.targets[0] === adminJid), true);

    // 2. Onboarding (welcome / tagnewmember / goodbye without duplicate sends)
    const ga = rt.getGroupAutomationManager();
    ga.updateGroupConfig(gJid, {
      welcomeEnabled: true,
      tagNewMemberEnabled: true,
      goodbyeEnabled: true,
      rulesText: '1. Sopan',
    });
    const beforeOnboardingCount = sentMessages.length;
    await rtAny.handleGroupParticipantsEvent(mockSock, {
      id: gJid,
      participants: ['628777888999@s.whatsapp.net'],
      action: 'add',
    });
    assert.equal(sentMessages.length - beforeOnboardingCount, 1, 'Welcome + TagNewMember must send only 1 message');
    assert.match(String(sentMessages[sentMessages.length - 1]?.content.text), /Aturan Grup|1\. Sopan/);

    // 3. Incoming WhatsApp commands, auto.read, auto.typing & selective AutoDeleteCommand
    ga.updateGroupConfig(gJid, {
      autoReadChatEnabled: true,
      autoTypingEnabled: true,
      autoDeleteCommandDefault: true,
      chatBackupConsent: true,
    });
    rt.updateConfig({ accessMode: 'PUBLIC' });

    // Owner/Admin sends #tagall -> reply sent + trigger deleted selectively because botIsAdmin === true
    await rtAny.handleIncomingMessage(mockSock, {
      key: { id: 'cmd_tagall_1', remoteJid: gJid, participant: adminJid, fromMe: false },
      pushName: 'Admin Satu',
      message: { conversation: '#tagall Info penting' },
    });
    assert.ok(readCalls.length >= 1, 'auto.read should mark message read');
    assert.equal(presenceCalls.some((p) => p.mode === 'composing'), true, 'auto.typing should send composing');
    assert.equal(presenceCalls.some((p) => p.mode === 'paused'), true, 'presence guard must reset to paused');
    assert.equal(
      sentMessages.some((m) => Boolean((m.content as { delete?: { id?: string } }).delete?.id === 'cmd_tagall_1')),
      true,
      'AutoDeleteCommand should revoke #tagall after reply succeeds when bot is admin'
    );

    // Non-admin member cannot run #tagall
    const preNonAdminLen = sentMessages.length;
    await rtAny.handleIncomingMessage(mockSock, {
      key: { id: 'cmd_tagall_member', remoteJid: gJid, participant: memberJid, fromMe: false },
      pushName: 'Member',
      message: { conversation: '#tagall coba' },
    });
    assert.match(String(sentMessages[preNonAdminLen]?.content.text), /khusus untuk Admin Grup/);

    // Admin runs #poll -> poll payload sent, then second #poll triggers group.poll cooldown
    await rtAny.handleIncomingMessage(mockSock, {
      key: { id: 'cmd_poll_1', remoteJid: gJid, participant: adminJid, fromMe: false },
      pushName: 'Admin Satu',
      message: { conversation: '#poll Makan apa? | Bakso | Mie' },
    });
    assert.equal(sentMessages.some((m) => Boolean(m.content.poll)), true);

    await rtAny.handleIncomingMessage(mockSock, {
      key: { id: 'cmd_poll_2', remoteJid: gJid, participant: adminJid, fromMe: false },
      pushName: 'Admin Satu',
      message: { conversation: '#poll Lagi? | Ya | Tidak' },
    });
    assert.match(String(sentMessages[sentMessages.length - 1]?.content.text), /Cooldown aktif/);

    // Admin commands: #rules set, #autoreply add, #autoreact add, #groupstats, #pin
    for (const cmdText of [
      '#rules set Dilarang spam & toxic',
      '#autoreply add jadwal | Kelas mulai jam 08.00',
      '#autoreact add mantap | 🚀',
      '#groupstats',
    ]) {
      await rtAny.handleIncomingMessage(mockSock, {
        key: { id: `cmd_${Math.random()}`, remoteJid: gJid, participant: adminJid, fromMe: false },
        pushName: 'Admin Satu',
        message: { conversation: cmdText },
      });
    }
    assert.match(String(sentMessages[sentMessages.length - 1]?.content.text), /Statistik Grup/);

    // Member message triggers AutoReact + AutoReply
    await rtAny.handleIncomingMessage(mockSock, {
      key: { id: 'msg_react_reply', remoteJid: gJid, participant: memberJid, fromMe: false },
      pushName: 'Member',
      message: { conversation: 'mantap jadwal hari ini' },
    });
    assert.equal(sentMessages.some((m) => Boolean(m.content.react)), true);
    assert.equal(
      sentMessages.some((m) => m.content.text === 'Kelas mulai jam 08.00'),
      true
    );

    // 4. Unified Moderation + Auto-Kick + AFK mention in group
    ga.updateGroupConfig(gJid, {
      antiToxicEnabled: true,
      antiToxicMode: 'KICK_ON_MAX_WARN',
      antiToxicBlockedWords: ['kasarbanget'],
      warningEnabled: true,
      warningMaxCount: 1,
      warningAutoKick: true,
    });
    await rtAny.handleIncomingMessage(mockSock, {
      key: { id: 'msg_toxic_1', remoteJid: gJid, participant: memberJid, fromMe: false },
      pushName: 'Member',
      message: { conversation: 'kamu kasarbanget!' },
    });
    assert.equal(
      sentMessages.some((m) => Boolean((m.content as { delete?: { id?: string } }).delete?.id === 'msg_toxic_1')),
      true
    );
    assert.equal(
      participantUpdates.some((u) => u.action === 'remove' && u.targets.includes(memberJid)),
      true
    );

    // AFK reply triggers when owner/bot account is mentioned in group
    rtAny.smartResponder.updateAfk({ enabled: true, reason: 'Sedang meeting' });
    await rtAny.handleIncomingMessage(mockSock, {
      key: { id: 'msg_afk_mention', remoteJid: gJid, participant: adminJid, fromMe: false },
      pushName: 'Admin Satu',
      message: {
        extendedTextMessage: {
          text: '@628990000000 halo bos',
          contextInfo: { mentionedJid: [botJid] },
        },
      },
    });
    assert.equal(
      sentMessages.some((m) => typeof m.content.text === 'string' && m.content.text.includes('Sedang meeting')),
      true
    );

    // 5. AntiDelete capture in group via MessageMonitor (real Baileys REVOKE protocolMessage flow)
    ga.updateGroupConfig(gJid, { antiDeleteEnabledInGroup: true });
    await rtAny.handleIncomingMessage(mockSock, {
      key: { id: 'cached_msg_99', remoteJid: gJid, participant: adminJid, fromMe: false },
      pushName: 'Admin Satu',
      message: { conversation: 'Pesan rahasia untuk dihapus' },
    });
    await rtAny.handleIncomingMessage(mockSock, {
      key: { id: 'revoke_ev_1', remoteJid: gJid, participant: adminJid, fromMe: false },
      pushName: 'Admin Satu',
      message: {
        protocolMessage: {
          type: proto.Message.ProtocolMessage.Type.REVOKE,
          key: { id: 'cached_msg_99', remoteJid: gJid, participant: adminJid, fromMe: false },
        },
      },
    });
    const snap = await rt.getGroupAutomationSnapshot();
    assert.ok(snap.antiDeleteLogs.some((a) => a.contentPreview.includes('Pesan rahasia untuk dihapus')));
    // Verify Pin command works when quoting a message while bot is Admin
    await rtAny.handleIncomingMessage(mockSock, {
      key: { id: 'cmd_pin_1', remoteJid: gJid, participant: ownerJid, fromMe: false },
      pushName: 'Owner',
      message: {
        extendedTextMessage: {
          text: '#pin 24',
          contextInfo: {
            stanzaId: 'quoted_99',
            participant: memberJid,
          },
        },
      },
    });
    assert.equal(
      sentMessages.some((m) => m.content.type === proto.PinInChat.Type.PIN_FOR_ALL),
      true
    );

    // Also verify non-admin bot mode suppresses AutoDelete gracefully
    botRole = null;
    await rtAny.handleIncomingMessage(mockSock, {
      key: { id: 'cmd_groupinfo_nonbotadmin', remoteJid: gJid, participant: adminJid, fromMe: false },
      pushName: 'Admin Satu',
      message: { conversation: '#groupinfo' },
    });
    assert.equal(
      sentMessages.some(
        (m) => Boolean((m.content as { delete?: { id?: string } }).delete?.id === 'cmd_groupinfo_nonbotadmin')
      ),
      false
    );
  } finally {
    await rt.shutdown();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('Group Suite HTTP API endpoints manage config, rules, warnings, backups and report disconnected socket errors cleanly', async () => {
  const dataDir = makeTempDir('cuyara-ga-http-');
  let handle: Awaited<ReturnType<typeof startCuyaraServer>> | null = null;
  try {
    await withEnv(
      {
        BOT_STORAGE_DIR: dataDir,
        PORT: '0',
        HOST: '127.0.0.1',
        NODE_ENV: 'test',
        CUYARA_REQUIRE_AUTH: 'false',
        CUYARA_ANDROID_AUTOSTART: '0',
        CUYARA_LOCAL_RPC_TOKEN: 'test-ga-token',
      },
      async () => {
        handle = await startCuyaraServer();
        const base = `http://127.0.0.1:${handle.port}`;
        const headers = {
          'content-type': 'application/json',
          'x-cuyara-local-token': 'test-ga-token',
          'x-bot-id': 'default',
        };
        const gJid = '120363500000001@g.us';

        const snapRes = await fetch(`${base}/api/bot/group-automation/snapshot`, { headers });
        assert.equal(snapRes.status, 200);

        const toggleRes = await fetch(`${base}/api/bot/group-automation/toggle`, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            featureId: 'mod.antitoxic',
            enabled: true,
            scope: 'GROUP',
            groupJid: gJid,
          }),
        });
        assert.equal(toggleRes.status, 200);

        const arRes = await fetch(`${base}/api/bot/group-automation/auto-reply`, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            groupJid: gJid,
            name: 'Rule HTTP',
            keywords: ['halo'],
            matchMode: 'contains',
            replyText: 'Hai dari HTTP',
          }),
        });
        assert.equal(arRes.status, 200);
        const arBody = (await arRes.json()) as { rule: { id: string } };

        const warnRes = await fetch(`${base}/api/bot/group-automation/warnings`, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            groupJid: gJid,
            participantJid: '628123456789@s.whatsapp.net',
            reason: 'Uji warning API',
          }),
        });
        assert.equal(warnRes.status, 200);

        const exportRes = await fetch(`${base}/api/bot/group-automation/config-backup/export`, {
          method: 'POST',
          headers,
          body: JSON.stringify({}),
        });
        assert.equal(exportRes.status, 200);
        const exportedCfg = await exportRes.json();

        const importRes = await fetch(`${base}/api/bot/group-automation/config-backup/import`, {
          method: 'POST',
          headers,
          body: JSON.stringify({ bundle: exportedCfg }),
        });
        assert.equal(importRes.status, 200);

        const chatBackupRes = await fetch(`${base}/api/bot/group-automation/chat-backup/export`, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            groupJid: gJid,
            consentConfirmed: true,
            format: 'json',
          }),
        });
        assert.equal(chatBackupRes.status, 200);

        const delArRes = await fetch(
          `${base}/api/bot/group-automation/auto-reply/${encodeURIComponent(arBody.rule.id)}`,
          { method: 'DELETE', headers }
        );
        assert.equal(delArRes.status, 200);

        // Action requires connected WhatsApp socket -> HTTP 400
        const actionRes = await fetch(`${base}/api/bot/group-automation/action`, {
          method: 'POST',
          headers,
          body: JSON.stringify({ groupJid: gJid, action: 'TAGALL' }),
        });
        assert.equal(actionRes.status, 400);
      }
    );
  } finally {
    if (handle) {
      await (handle as { close: () => Promise<void> }).close();
    }
    fs.rmSync(dataDir, { recursive: true, force: true });
  }
});

test('Group Suite Safety & UI Wiring: ConfirmActionModal wired, Dashboard integrated, zero \\p{} regexes & zero eval()', () => {
  const rootDir = process.cwd();
  const panelSrc = fs.readFileSync(
    path.join(rootDir, 'src', 'components', 'GroupManagementCenterPanel.tsx'),
    'utf8'
  );
  assert.ok(panelSrc.includes('ConfirmActionModal'), 'GroupManagementCenterPanel must use ConfirmActionModal');
  assert.ok(panelSrc.includes('CUYARA_FEATURE_REGISTRY'), 'Panel must render registry matrix');

  const botFeaturesSrc = fs.readFileSync(
    path.join(rootDir, 'src', 'components', 'BotFeaturesView.tsx'),
    'utf8'
  );
  assert.ok(botFeaturesSrc.includes('GroupManagementCenterPanel'), 'BotFeaturesView must mount GroupManagementCenterPanel');

  const qrToolsSrc = fs.readFileSync(
    path.join(rootDir, 'src', 'components', 'QrPdfAiToolsView.tsx'),
    'utf8'
  );
  assert.ok(
    qrToolsSrc.includes('Tab Grup &amp; Moderasi') || qrToolsSrc.includes('Group Management Center'),
    'QrPdfAiToolsView should direct users to Grup & Moderasi'
  );

  for (const rel of [
    'src/core/groupFeatureRegistry.ts',
    'server/groupAutomationSuite.ts',
    'src/components/GroupManagementCenterPanel.tsx',
  ]) {
    const content = fs.readFileSync(path.join(rootDir, rel), 'utf8');
    assert.equal(/\\(?:p|P)\{[^}]*\}/.test(content), false, `Found Unicode property escape in ${rel}`);
    assert.equal(/\beval\s*\(|\bnew\s+Function\s*\(/.test(content), false, `Found eval/Function in ${rel}`);
  }
});
