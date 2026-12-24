import test from 'node:test';
import assert from 'node:assert/strict';
import { V2BoundaryEngine } from './v2Adapter';
import type { AccessControlRule, AccountConfig } from './types';

const DEFAULT_ACCOUNT_CONFIG: AccountConfig = {
  prefix: '.',
  autoReconnect: true,
  maxReconnectAttempts: 5,
  selfMode: false,
  chatFilterMode: 'ALL',
  allowedJids: [],
  blockedJids: [],
  cooldownSeconds: 0,
  maintenanceMode: false,
  maintenanceMessage: '',
  commandAliases: [],
};

const sampleRules: AccessControlRule[] = [
  {
    jid: '6280000000001@s.whatsapp.net',
    displayName: 'SURYA ALFARIZKY',
    accessLevel: 'OWNER',
    isOwner: true,
    isPartner: false,
  },
  {
    jid: '6280000000002@s.whatsapp.net',
    displayName: 'Ops Partner',
    accessLevel: 'PARTNER',
    isOwner: false,
    isPartner: true,
  },
];

test('V2BoundaryEngine enforces single authoritative socket per account', () => {
  const engine = new V2BoundaryEngine({ v2SourceAvailable: false });
  assert.equal(engine.isPendingV2Source, true);
  assert.equal(engine.registerAuthoritativeSocket('acc_1', 'sock_1'), true);
  assert.equal(engine.registerAuthoritativeSocket('acc_1', 'sock_2'), false);
  assert.equal(engine.registerAuthoritativeSocket('acc_2', 'sock_3'), true);
});

test('V2BoundaryEngine blocks duplicate message dispatch and competing host.js path', () => {
  const engine = new V2BoundaryEngine({ v2SourceAvailable: false });
  const msg = { key: { id: 'wa_msg_1', remoteJid: '6280000000001@s.whatsapp.net' } };

  const first = engine.deliverRawBaileysMessage({
    accountId: 'acc_1',
    rawMessage: msg,
    accessRules: sampleRules,
  });
  assert.equal(first.blockedAsDuplicate, false);
  assert.equal(first.blockedAsCompetingHostPath, false);
  assert.equal(first.preservedMetadata.accessLevel, 'OWNER');
  assert.equal(first.preservedMetadata.isOwner, true);
  assert.equal(first.preservedMetadata.isPartner, false);

  const duplicate = engine.deliverRawBaileysMessage({
    accountId: 'acc_1',
    rawMessage: msg,
    accessRules: sampleRules,
  });
  assert.equal(duplicate.blockedAsDuplicate, true);

  const hostFallback = engine.deliverRawBaileysMessage({
    accountId: 'acc_1',
    rawMessage: { key: { id: 'wa_msg_2', remoteJid: '6280000000002@s.whatsapp.net' } },
    accessRules: sampleRules,
    fromHostJsLoader: true,
  });
  assert.equal(hostFallback.blockedAsCompetingHostPath, true);
  assert.equal(hostFallback.preservedMetadata.isPartner, true);
});

test('V2BoundaryEngine enforces Self-Only mode, Whitelist/Blacklist filter, and Cooldown rate limiting', () => {
  const engine = new V2BoundaryEngine({ v2SourceAvailable: true });
  const baseConfig: AccountConfig = {
    ...DEFAULT_ACCOUNT_CONFIG,
    selfMode: true,
  };

  // Self-Only blocks non-OWNER
  const blockedSelf = engine.deliverRawBaileysMessage({
    accountId: 'acc_guard',
    rawMessage: { key: { id: 'm1', remoteJid: '6280000000002@s.whatsapp.net' } },
    accessRules: sampleRules,
    accountConfig: baseConfig,
  });
  assert.equal(blockedSelf.blockedBySelfMode, true);
  assert.equal(blockedSelf.dispatched, false);

  // Whitelist blocks non-listed JID and allows listed JID
  const whitelistConfig: AccountConfig = {
    ...baseConfig,
    selfMode: false,
    chatFilterMode: 'WHITELIST',
    allowedJids: ['6289999@s.whatsapp.net'],
  };
  const blockedWhitelist = engine.deliverRawBaileysMessage({
    accountId: 'acc_guard',
    rawMessage: { key: { id: 'm2', remoteJid: '6280000000002@s.whatsapp.net' } },
    accessRules: sampleRules,
    accountConfig: whitelistConfig,
  });
  assert.equal(blockedWhitelist.blockedByFilter, true);

  const allowedWhitelist = engine.deliverRawBaileysMessage({
    accountId: 'acc_guard',
    rawMessage: { key: { id: 'm3', remoteJid: '6289999@s.whatsapp.net' } },
    accessRules: sampleRules,
    accountConfig: whitelistConfig,
    nowMs: 10_000,
  });
  assert.equal(allowedWhitelist.dispatched, true);

  // Blacklist blocks listed JID
  const blacklistConfig: AccountConfig = {
    ...baseConfig,
    selfMode: false,
    chatFilterMode: 'BLACKLIST',
    blockedJids: ['6287777@s.whatsapp.net'],
  };
  const blockedBlacklist = engine.deliverRawBaileysMessage({
    accountId: 'acc_guard',
    rawMessage: { key: { id: 'm4', remoteJid: '6287777@s.whatsapp.net' } },
    accessRules: sampleRules,
    accountConfig: blacklistConfig,
  });
  assert.equal(blockedBlacklist.blockedByFilter, true);

  // Cooldown rate-limits back-to-back messages from the same JID
  const cooldownConfig: AccountConfig = {
    ...baseConfig,
    selfMode: false,
    cooldownSeconds: 15,
  };
  const firstCool = engine.deliverRawBaileysMessage({
    accountId: 'acc_cool',
    rawMessage: { key: { id: 'c1', remoteJid: '6285555@s.whatsapp.net' } },
    accessRules: sampleRules,
    accountConfig: cooldownConfig,
    nowMs: 50_000,
  });
  assert.equal(firstCool.dispatched, true);

  const secondCool = engine.deliverRawBaileysMessage({
    accountId: 'acc_cool',
    rawMessage: { key: { id: 'c2', remoteJid: '6285555@s.whatsapp.net' } },
    accessRules: sampleRules,
    accountConfig: cooldownConfig,
    nowMs: 55_000,
  });
  assert.equal(secondCool.blockedByCooldown, true);

  const afterCool = engine.deliverRawBaileysMessage({
    accountId: 'acc_cool',
    rawMessage: { key: { id: 'c3', remoteJid: '6285555@s.whatsapp.net' } },
    accessRules: sampleRules,
    accountConfig: cooldownConfig,
    nowMs: 66_000,
  });
  assert.equal(afterCool.dispatched, true);
});

test('V2BoundaryEngine enforces Maintenance Mode (OWNER bypass) and resolves Command Aliases', () => {
  const engine = new V2BoundaryEngine({ v2SourceAvailable: true });
  const maintenanceConfig: AccountConfig = {
    ...DEFAULT_ACCOUNT_CONFIG,
    prefix: '.',
    maintenanceMode: true,
    maintenanceMessage: 'Sedang perbaikan server sebentar.',
    commandAliases: [
      { id: 'a1', alias: 'm', targetCommand: 'menu', enabled: true },
      { id: 'a2', alias: 'off', targetCommand: 'disabled', enabled: false },
    ],
  };

  // Non-OWNER blocked by Maintenance Mode with custom reply
  const blockedUser = engine.deliverRawBaileysMessage({
    accountId: 'acc_maint',
    rawMessage: {
      key: { id: 'maint_1', remoteJid: '6281299990000@s.whatsapp.net' },
      text: '.m extra',
    },
    accessRules: sampleRules,
    accountConfig: maintenanceConfig,
  });
  assert.equal(blockedUser.dispatched, false);
  assert.equal(blockedUser.blockedByMaintenance, true);
  assert.equal(blockedUser.maintenanceReply, 'Sedang perbaikan server sebentar.');
  assert.equal(blockedUser.resolvedAlias?.rewrittenText, '.menu extra');

  // OWNER bypasses Maintenance Mode and receives resolved alias
  const allowedOwner = engine.deliverRawBaileysMessage({
    accountId: 'acc_maint',
    rawMessage: {
      key: { id: 'maint_2', remoteJid: '6280000000001@s.whatsapp.net' },
      text: '.m all',
    },
    accessRules: sampleRules,
    accountConfig: maintenanceConfig,
  });
  assert.equal(allowedOwner.dispatched, true);
  assert.equal(allowedOwner.blockedByMaintenance, false);
  assert.equal(allowedOwner.resolvedAlias?.targetCommand, 'menu');
  assert.equal(allowedOwner.resolvedAlias?.rewrittenText, '.menu all');

  // Disabled alias does not resolve
  const disabledAliasOutcome = engine.deliverRawBaileysMessage({
    accountId: 'acc_maint',
    rawMessage: {
      key: { id: 'maint_3', remoteJid: '6280000000001@s.whatsapp.net' },
      text: '.off',
    },
    accessRules: sampleRules,
    accountConfig: maintenanceConfig,
  });
  assert.equal(disabledAliasOutcome.resolvedAlias, null);
});
