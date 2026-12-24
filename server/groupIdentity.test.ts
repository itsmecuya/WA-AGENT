import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import type { WASocket } from '@whiskeysockets/baileys';
import { AutomationEngine } from './automationEngine.ts';
import { ConfigManager, sanitizeForwardTargetJid } from './configManager.ts';
import { GroupManager } from './ecosystemServices.ts';
import { ForwardingRouter } from './forwardingRouter.ts';
import {
  areSameGroupIdentity,
  canonicalizeGroupId,
  deduplicateGroupIdentities,
  parseGroupIdentity,
  resolveBaileysTargetJid,
  resolveGroupMetadataSafe,
  resolveJoinedGroupsDirectory,
  toBaileysGroupJid,
} from './groupIdentity.ts';
import { StructuredBotLogger } from './logger.ts';
import { OpsToolkitManager } from './opsToolkitManager.ts';

function makeTempDir(prefix: string): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

test('GroupIdentity: canonical parsing, legacy hyphenated groups, and rejection of arbitrary/personal inputs', () => {
  const modernA = parseGroupIdentity('group:120363042123456789');
  const modernB = parseGroupIdentity('120363042123456789@g.us');
  const modernC = parseGroupIdentity('120363042123456789:2@G.US');
  const modernD = parseGroupIdentity('120363042123456789');

  assert.equal(modernA?.groupId, 'group:120363042123456789');
  assert.equal(modernB?.groupId, 'group:120363042123456789');
  assert.equal(modernC?.groupId, 'group:120363042123456789');
  assert.equal(modernD?.groupId, 'group:120363042123456789');
  assert.equal(toBaileysGroupJid(modernA), '120363042123456789@g.us');
  assert.equal(areSameGroupIdentity('group:120363042123456789', '120363042123456789:0@G.US'), true);

  // Legacy hyphenated WhatsApp group key must NOT be mangled into a personal phone number
  assert.equal(sanitizeForwardTargetJid('628123456789-1612345678'), '628123456789-1612345678@g.us');
  assert.equal(sanitizeForwardTargetJid('group:628123456789-1612345678'), '628123456789-1612345678@g.us');
  assert.equal(sanitizeForwardTargetJid('6281234567890'), '6281234567890@s.whatsapp.net');

  // Strict rejections for unsupported or non-group identifiers
  assert.equal(parseGroupIdentity(''), null);
  assert.equal(parseGroupIdentity('marketing-group'), null);
  assert.equal(parseGroupIdentity('g@g.us'), null);
  assert.equal(parseGroupIdentity('6281234567890'), null);
  assert.equal(parseGroupIdentity('6281234567890@s.whatsapp.net'), null);
  assert.equal(parseGroupIdentity('120363999@newsletter'), null);
  assert.equal(parseGroupIdentity('status@broadcast'), null);
  assert.equal(resolveBaileysTargetJid('invalid-abc'), '');

  const deduped = deduplicateGroupIdentities([
    'group:120363000111222',
    '120363000111222@g.us',
    '120363000111222:1@G.US',
    '62812345-16123456',
    '62812345-16123456@g.us',
    'invalid',
  ]);
  assert.deepEqual(
    deduped.map((d) => d.groupId),
    ['group:120363000111222', 'group:62812345-16123456']
  );
});

test('GroupIdentity: joined group directory keeps distinct IDs with identical names and survives missing metadata', async () => {
  const mockSock = {
    user: { id: '628111000:1@s.whatsapp.net' },
    groupFetchAllParticipating: async () => ({
      '1203630001@g.us': {
        id: '1203630001@g.us',
        subject: 'Rapat Kelas',
        participants: [{ id: '628111000@s.whatsapp.net', admin: 'admin' }],
      },
      '1203630001:2@G.US': {
        id: '1203630001:2@G.US',
        subject: 'Rapat Kelas',
        participants: [{ id: '628111000@s.whatsapp.net', admin: 'admin' }],
      },
      '1203630002@g.us': {
        id: '1203630002@g.us',
        subject: 'Rapat Kelas',
        participants: [{ id: '628222000@s.whatsapp.net', admin: null }],
      },
      '1203630003@g.us': {
        id: '1203630003@g.us',
        subject: '',
        participants: [],
      },
    }),
    groupMetadata: async (jid: string) => {
      if (jid === '1203639999@g.us') {
        throw new Error('item-not-found');
      }
      return { id: jid, subject: 'Valid Group', participants: [] };
    },
  } as unknown as WASocket;

  const dirEntries = await resolveJoinedGroupsDirectory(mockSock);
  assert.equal(dirEntries.length, 3);
  const sameSubjectEntries = dirEntries.filter((g) => g.subject === 'Rapat Kelas');
  assert.equal(sameSubjectEntries.length, 2);
  assert.notEqual(sameSubjectEntries[0].groupId, sameSubjectEntries[1].groupId);
  assert.equal(dirEntries.find((g) => g.groupId === 'group:1203630001')?.isAdmin, true);
  assert.equal(dirEntries.find((g) => g.groupId === 'group:1203630003')?.metadataStatus, 'MISSING_METADATA');

  // Missing / deleted group metadata resolves safely instead of throwing
  const safeMissing = await resolveGroupMetadataSafe(mockSock, 'group:1203639999');
  assert.equal(safeMissing.metadataStatus, 'UNAVAILABLE');
  assert.equal(safeMissing.transportJid, '1203639999@g.us');
  assert.equal(safeMissing.participants.length, 0);
});

test('GroupIdentity integration: ForwardingRouter, GroupManager migration/isolation, OpsToolkit, and AutomationEngine', async () => {
  const dirA = makeTempDir('cuyara-grp-a-');
  const dirB = makeTempDir('cuyara-grp-b-');
  try {
    const logger = new StructuredBotLogger(50);

    // 1. Pre-seed legacy group-warnings.json & forwarding.json to verify safe migration
    fs.writeFileSync(
      path.join(dirA, 'group-warnings.json'),
      JSON.stringify([
        {
          key: '120363001@g.us:62855:2@s.whatsapp.net',
          groupJid: '120363001@g.us',
          participantJid: '62855:2@s.whatsapp.net',
          count: 1,
          lastReason: 'ANTI-LINK',
          updatedAtMs: 1000,
        },
        {
          key: '120363001:1@G.US:62855@s.whatsapp.net',
          groupJid: '120363001:1@G.US',
          participantJid: '62855@s.whatsapp.net',
          count: 1,
          lastReason: 'ANTI-SPAM',
          updatedAtMs: 2000,
        },
      ]),
      'utf8'
    );

    fs.writeFileSync(
      path.join(dirA, 'forwarding.json'),
      JSON.stringify({
        rules: [
          {
            id: 'rule_legacy_1',
            scope: 'CATEGORY',
            key: 'PRIORITY',
            mode: 'GROUP',
            targetJid: '1203630055:3@G.US',
            enabled: true,
            updatedAtMs: 1000,
          },
        ],
        history: [],
      }),
      'utf8'
    );

    const gmA = new GroupManager(dirA, logger);
    const gmB = new GroupManager(dirB, logger);

    // Merged warning deduplication & per-bot isolation
    const warningsA = gmA.listWarnings('group:120363001');
    assert.equal(warningsA.length, 1);
    assert.equal(warningsA[0].count, 2);
    assert.equal(gmB.listWarnings('group:120363001').length, 0);

    // Scheduled groups accept canonical `group:<id>` + legacy forms and deduplicate
    const updatedGm = gmA.updateSettings({
      scheduledGroupJids: [
        'group:120363001',
        '120363001@g.us',
        '120363001:4@G.US',
        'invalid-group-text',
      ],
    });
    assert.deepEqual(updatedGm.scheduledGroupJids, ['120363001@g.us']);

    // Reset warning works using canonical ID even if warning came from transport JID
    assert.equal(gmA.resetWarning('120363001:9@G.US', '62855:0@s.whatsapp.net').cleared, 1);
    assert.equal(gmA.listWarnings().length, 0);

    // ForwardingRouter migrates rule and resolves canonical default target to Baileys boundary JID
    const cfg = new ConfigManager(dirA);
    const router = new ForwardingRouter(dirA, cfg, logger);
    assert.equal(router.getSnapshot().rules[0].targetJid, '1203630055@g.us');
    router.setDefaultTarget('GROUP', 'group:1203630099');
    assert.equal(canonicalizeGroupId(router.getSnapshot().defaultTargetJid), 'group:1203630099');
    assert.equal(router.resolveDestination(null, { category: 'OTHER' }).jid, '1203630099@g.us');
    assert.throws(() => router.setDefaultTarget('GROUP', 'arbitrary-name'));

    // OpsToolkitManager matches reminders created with canonical ID against device-suffixed @g.us replies
    const ops = new OpsToolkitManager(dirA, logger);
    ops.createQuickAttendance('group:1203630077', 'Absen Pagi');
    const confirm = ops.evaluateIncomingConfirmation({
      remoteJid: '1203630077:1@G.US',
      senderJid: '62812000:5@s.whatsapp.net',
      senderName: 'Budi',
      text: 'Hadir',
    });
    assert.ok(confirm);
    assert.equal(confirm.reminder.targetJid, '1203630077@g.us');

    // AutomationEngine matches canonical groupJid condition and emits boundary @g.us on sock.sendMessage
    const sentDispatches: Array<{ jid: string; text: string }> = [];
    const mockSock = {
      user: { id: '628000@s.whatsapp.net' },
      sendMessage: async (jid: string, payload: { text?: string }) => {
        sentDispatches.push({ jid, text: payload.text || '' });
        return { key: { id: `m_${sentDispatches.length}` } };
      },
    } as unknown as WASocket;

    const auto = new AutomationEngine(dirA, cfg, logger, {
      patchStats: () => undefined,
      rememberSentId: () => undefined,
      isPluginActive: () => true,
    });
    auto.upsertWorkflow({
      name: 'Group Canonical Trigger',
      description: 'Match canonical group ID regardless of transport JID variant',
      enabled: true,
      trigger: 'INCOMING_MESSAGE',
      conditions: [{ field: 'groupJid', operator: 'equals', value: 'group:1203630088' }],
      actions: [{ type: 'SEND_MESSAGE', target: 'group:1203630088', template: 'Auto reply OK' }],
    });

    const ran = await auto.handleTrigger(mockSock, {
      trigger: 'INCOMING_MESSAGE',
      remoteJid: '1203630088:2@G.US',
      messageText: 'halo',
    });
    assert.equal(ran, 1);
    assert.deepEqual(sentDispatches, [{ jid: '1203630088@g.us', text: 'Auto reply OK' }]);
  } finally {
    fs.rmSync(dirA, { recursive: true, force: true });
    fs.rmSync(dirB, { recursive: true, force: true });
  }
});
