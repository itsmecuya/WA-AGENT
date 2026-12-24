import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  applyConfigMigration,
  assertNoSensitiveSessionOrCredentialData,
  CONFIG_MIGRATION_AAD,
  CONFIG_MIGRATION_FORMAT,
  ConfigMigrationError,
  exportEncryptedConfigMigration,
  previewConfigMigration,
  type ConfigMigrationState,
} from './configMigration.ts';
import { DEFAULT_PRIVACY_SETTINGS } from './configManager.ts';
import {
  exportEncryptedWhatsAppSession,
  importEncryptedWhatsAppSession,
  SESSION_TRANSFER_FORMAT,
  SessionTransferError,
} from './sessionTransfer.ts';
import { encryptBackupBundle } from './smartResponder.ts';
import { WhatsAppBotRuntime } from './whatsappRuntime.ts';
import {
  exportNativeMigrationFile,
  pickNativeMigrationFile,
} from '../src/core/reliabilityBridge.ts';

function makeBaseState(overrides?: Partial<ConfigMigrationState>): ConfigMigrationState {
  return {
    config: {
      autoReadStatus: true,
      autoLikeStatus: true,
      downloadMediaStatus: true,
      sensorNomor: false,
      antiTelpon: false,
      autoKickStory: false,
      viewOnce: true,
      antiDeleteMessage: true,
      antiEditMessage: true,
      autoFollowChannel: false,
      accessMode: 'SELF',
      batteryMode: 'BALANCED',
      language: 'id',
      emojis: ['🔥', '❤️'],
      blackList: [],
      whiteList: [],
      priorityNumbers: ['628111111111'],
      forwardTargetMode: 'OWNER',
      forwardTargetJid: '',
      commandPrefixes: ['#', '.', '!'],
      commandTriggerMode: 'PREFIX_OPTIONAL',
      customCommandPrefix: '',
      commandCaseInsensitive: true,
      privacySettings: { ...DEFAULT_PRIVACY_SETTINGS },
      downloadFolder: 'core_downloads',
      locationRequired: true,
      locationOptInEnabled: true,
    },
    priorityEntries: [
      {
        phoneNumber: '628111111111',
        alias: 'Boss',
        enabled: true,
        forwardPersonalChat: true,
        forwardStory: true,
        forwardAntiDelete: true,
        forwardAntiEdit: true,
        mediaOnly: false,
        updatedAtMs: 1000,
      },
    ],
    keywordAlerts: [
      {
        id: 'alr_1',
        keyword: 'urgent',
        caseSensitive: false,
        targetScope: 'ALL',
        enabled: true,
        hitCount: 0,
        lastMatchedAtMs: null,
      },
    ],
    contactMonitors: [],
    groupSettings: {
      antiSpam: true,
      antiFlood: false,
      maxMessagesPer10s: 6,
      antiLink: false,
      welcomeEnabled: false,
      welcomeTemplate: 'Welcome {user}',
      goodbyeEnabled: false,
      goodbyeTemplate: 'Bye {user}',
    },
    templates: [
      {
        id: 'tpl_1',
        name: 'Greeting',
        category: 'UMUM',
        content: 'Halo kak!',
        updatedAtMs: 1000,
      },
    ],
    profiles: [],
    forwarding: {
      defaultMode: 'OWNER',
      defaultTargetJid: '',
      rules: [
        {
          id: 'fwd_1',
          scope: 'CATEGORY',
          key: 'PRIORITY',
          mode: 'OWNER',
          targetJid: '',
          enabled: true,
          updatedAtMs: 1000,
        },
      ],
    },
    workflows: [
      {
        id: 'wf_1',
        name: 'Lead Notify',
        description: 'Notify urgent',
        enabled: true,
        trigger: 'INCOMING_MESSAGE',
        conditions: [{ field: 'keyword', operator: 'contains', value: 'order' }],
        actions: [{ type: 'CREATE_NOTIFICATION', template: 'Order masuk' }],
        executionCount: 0,
        lastExecutedAtMs: null,
        lastError: null,
        createdAtMs: 1000,
        updatedAtMs: 1000,
      },
    ],
    smartResponder: {
      rules: [
        {
          id: 'ar_1',
          name: 'Jam Kerja',
          enabled: true,
          keywords: ['halo'],
          matchMode: 'contains',
          scope: 'private',
          replyText: 'Halo juga!',
          cooldownSec: 30,
          hitCount: 0,
          createdAtMs: 1000,
          updatedAtMs: 1000,
        },
      ],
      afk: {
        enabled: false,
        reason: 'Sibuk',
        sinceMs: null,
        cooldownSec: 300,
        autoDisableOnOwnerMessage: true,
        replyTemplate: 'AFK',
      },
      businessHours: {
        enabled: false,
        timezoneOffsetMinutes: 420,
        openTime: '08:00',
        closeTime: '17:00',
        activeDays: [1, 2, 3, 4, 5],
        scope: 'private',
        cooldownSec: 600,
        afterHoursReply: 'Tutup',
      },
    },
    geminiAutoReply: {
      enabled: false,
      tone: 'RAMAH',
      customPersona: 'Core helper',
    },
    opsToolkit: {
      reminders: [],
      cashEntries: [],
    },
    privateForwarder: {
      enabled: false,
      destinations: [],
      mediaFilter: {
        text: true,
        image: true,
        video: true,
        document: true,
        audio: true,
        voiceNote: true,
        sticker: true,
      },
      excludedDigits: [],
    },
    personalReminderTodo: {
      ownerNotificationJid: '',
      defaultChannel: 'BOTH',
      timeZone: 'Asia/Jakarta',
      reminders: [],
      todos: [],
    },
    pluginConfigs: {
      'auto-read-status': { enabled: true, config: { delayMs: 250 } },
    },
    ...overrides,
  };
}

test('CORE-MIGRATION-01: Encrypted export uses CUYARA_CORE_CONFIG_MIGRATION_V1 and excludes session/secrets', () => {
  const state = makeBaseState();
  const { fileName, envelope } = exportEncryptedConfigMigration({
    currentState: state,
    passphrase: 'core-strong-passphrase',
  });

  assert.match(fileName, /^cuyara-core-migration-.*\.cuyara\.mig\.enc$/);
  assert.equal(envelope.format, CONFIG_MIGRATION_FORMAT);
  assert.equal(envelope.algorithm, 'aes-256-gcm');
  assert.equal(envelope.targetPackage, 'com.cuyara.core');
  assert.equal(envelope.excludesAuthSession, true);
  assert.equal(envelope.excludesSecrets, true);

  // Clean Core target (different defaults / empty lists) shows 0 list conflicts
  const freshCore = makeBaseState({
    priorityEntries: [],
    keywordAlerts: [],
    templates: [],
    forwarding: { defaultMode: 'OWNER', defaultTargetJid: '', rules: [] },
    workflows: [],
    smartResponder: { ...state.smartResponder, rules: [] },
    pluginConfigs: {},
  });
  freshCore.geminiAutoReply = { ...state.geminiAutoReply, excludedNumbers: [] };

  const cleanPreview = previewConfigMigration({
    envelopeOrPayload: envelope,
    passphrase: 'core-strong-passphrase',
    currentState: freshCore,
  });
  assert.equal(cleanPreview.report.valid, true);
  assert.equal(cleanPreview.report.conflicts.length, 0);

  // Re-importing onto already populated Core target detects existing colliding keys
  const populatedPreview = previewConfigMigration({
    envelopeOrPayload: envelope,
    passphrase: 'core-strong-passphrase',
    currentState: state,
  });
  assert.equal(populatedPreview.report.valid, true);
  assert.ok(populatedPreview.report.conflicts.some((c) => c.section === 'workflows'));
  assert.ok(populatedPreview.report.conflicts.some((c) => c.section === 'templates'));
});

test('CORE-MIGRATION-02: Strict validator rejects injected WhatsApp session or API credentials', () => {
  assert.throws(
    () =>
      assertNoSensitiveSessionOrCredentialData({
        config: { language: 'id' },
        creds: { noiseKey: { private: 'secret' } },
      }),
    /ditolak/i
  );

  assert.throws(
    () =>
      assertNoSensitiveSessionOrCredentialData({
        geminiAutoReply: { geminiApiKey: 'AIza-secret' },
      }),
    /ditolak/i
  );

  assert.throws(
    () =>
      previewConfigMigration({
        envelopeOrPayload: {
          config: { downloadFolder: '../auth_info_baileys' },
        },
        currentState: makeBaseState(),
      }),
    /ditolak/i
  );
});

test('CORE-MIGRATION-03: Supports one-way encrypted import from Lite CUYARA_ENC_BACKUP_V1 with conflict preview & resolution', () => {
  const liteLegacyBundle = {
    schemaVersion: 2,
    exportedAtMs: 1700000000,
    excludesAuthSession: true,
    sourceProduct: 'CUYARA Lite',
    config: { ...makeBaseState().config, language: 'en' as const },
    templates: [
      {
        id: 'tpl_1',
        name: 'Greeting',
        category: 'UMUM',
        content: 'Hello from Lite!',
        updatedAtMs: 2000,
      },
      {
        id: 'tpl_2',
        name: 'Invoice',
        category: 'BISNIS',
        content: 'Tagihan Anda...',
        updatedAtMs: 2000,
      },
    ],
    workflowsSnapshot: {
      workflows: [
        {
          id: 'wf_1',
          name: 'Lead Notify',
          description: 'Updated description',
          enabled: true,
          trigger: 'INCOMING_MESSAGE',
          conditions: [],
          actions: [{ type: 'CREATE_NOTIFICATION', template: 'From Lite' }],
          executionCount: 5,
          lastExecutedAtMs: null,
          lastError: null,
          createdAtMs: 1000,
          updatedAtMs: 2000,
        },
      ],
      logs: [],
    },
  };

  const legacyEnvelope = encryptBackupBundle(liteLegacyBundle, 'lite-pass-2026');
  const currentCore = makeBaseState();

  const { report } = previewConfigMigration({
    envelopeOrPayload: legacyEnvelope,
    passphrase: 'lite-pass-2026',
    currentState: currentCore,
  });

  assert.equal(report.sourceFormat, 'CUYARA_ENC_BACKUP_V1');
  assert.ok(report.warnings.some((w) => /WA AGENT Lite|CUYARA Lite/i.test(w)));
  assert.ok(report.conflicts.some((c) => c.section === 'config' && c.key === 'language'));
  assert.ok(report.conflicts.some((c) => c.section === 'templates' && c.key === 'Greeting'));
  assert.ok(report.conflicts.some((c) => c.section === 'workflows' && c.key === 'Lead Notify'));

  // 1) SKIP_EXISTING preserves Core's language & Greeting content, adds Invoice
  const skipped = applyConfigMigration({
    envelopeOrPayload: legacyEnvelope,
    passphrase: 'lite-pass-2026',
    currentState: currentCore,
    conflictStrategy: 'SKIP_EXISTING',
  });
  assert.equal(skipped.nextState.config.language, 'id');
  assert.equal(skipped.nextState.templates.find((t) => t.name === 'Greeting')?.content, 'Halo kak!');
  assert.equal(skipped.nextState.templates.length, 2);

  // 2) RENAME_DUPLICATES keeps both Core and Imported templates/workflows
  const renamed = applyConfigMigration({
    envelopeOrPayload: legacyEnvelope,
    passphrase: 'lite-pass-2026',
    currentState: currentCore,
    conflictStrategy: 'RENAME_DUPLICATES',
  });
  assert.equal(renamed.nextState.templates.length, 3);
  assert.ok(renamed.nextState.templates.some((t) => t.name === 'Greeting (Imported)'));
  assert.equal(renamed.nextState.workflows.length, 2);
  assert.ok(renamed.nextState.workflows.some((w) => w.name === 'Lead Notify (Imported)'));

  // 3) OVERWRITE replaces conflicting entries & config keys
  const overwritten = applyConfigMigration({
    envelopeOrPayload: legacyEnvelope,
    passphrase: 'lite-pass-2026',
    currentState: currentCore,
    conflictStrategy: 'OVERWRITE',
  });
  assert.equal(overwritten.nextState.config.language, 'en');
  assert.equal(
    overwritten.nextState.templates.find((t) => t.name === 'Greeting')?.content,
    'Hello from Lite!'
  );

  // 4) REPLACE_ALL replaces selected section wholesale
  const replaced = applyConfigMigration({
    envelopeOrPayload: legacyEnvelope,
    passphrase: 'lite-pass-2026',
    currentState: currentCore,
    conflictStrategy: 'REPLACE_ALL',
    selectedSections: ['templates'],
  });
  assert.equal(replaced.summary.appliedSections.length, 1);
  assert.equal(replaced.nextState.config.language, 'id');
  assert.equal(replaced.nextState.templates.length, 2);
});

test('CORE-MIGRATION-04: Handles UTF-8 BOM + wrapper object, distinguishes wrong passphrase vs corrupt file vs unsupported format vs empty payload', () => {
  const state = makeBaseState();
  const passphrase = '  edge-case-space-passphrase!  ';
  const { envelope } = exportEncryptedConfigMigration({
    currentState: state,
    passphrase,
  });

  // Unwrap UTF-8 BOM + export wrapper object { fileName, envelope } while preserving leading/trailing spaces in passphrase
  const wrappedRaw = `\uFEFF${JSON.stringify({ fileName: 'backup.cuyara.mig.enc', envelope })}`;
  const preview = previewConfigMigration({
    envelopeOrPayload: wrappedRaw,
    passphrase,
    currentState: state,
  });
  assert.equal(preview.report.valid, true);
  assert.equal(preview.report.sourceFormat, CONFIG_MIGRATION_FORMAT);

  // Wrong passphrase -> WRONG_PASSPHRASE
  assert.throws(
    () =>
      previewConfigMigration({
        envelopeOrPayload: wrappedRaw,
        passphrase: passphrase.trim(),
        currentState: state,
      }),
    (err: unknown) => err instanceof ConfigMigrationError && err.code === 'WRONG_PASSPHRASE'
  );

  // Corrupted base64 in ciphertext -> CORRUPT_FILE
  assert.throws(
    () =>
      previewConfigMigration({
        envelopeOrPayload: { ...envelope, ciphertextB64: 'not-valid-base64!!!' },
        passphrase,
        currentState: state,
      }),
    (err: unknown) => err instanceof ConfigMigrationError && err.code === 'CORRUPT_FILE'
  );

  // Session transfer file passed to config importer -> UNSUPPORTED_FORMAT
  assert.throws(
    () =>
      previewConfigMigration({
        envelopeOrPayload: { format: SESSION_TRANSFER_FORMAT, ciphertextB64: 'AAAA' },
        passphrase,
        currentState: state,
      }),
    (err: unknown) => err instanceof ConfigMigrationError && err.code === 'UNSUPPORTED_FORMAT'
  );

  // Unrecognized plain JSON without sections -> UNSUPPORTED_FORMAT
  assert.throws(
    () =>
      previewConfigMigration({
        envelopeOrPayload: { schemaVersion: 1 },
        currentState: state,
      }),
    (err: unknown) => err instanceof ConfigMigrationError && err.code === 'UNSUPPORTED_FORMAT'
  );

  // Encrypted envelope that decrypts cleanly with zero sections -> EMPTY_PAYLOAD
  const emptySalt = crypto.randomBytes(16);
  const emptyIv = crypto.randomBytes(12);
  const emptyKey = crypto.scryptSync(passphrase, emptySalt, 32, { N: 16384, r: 8, p: 1 });
  const emptyCipher = crypto.createCipheriv('aes-256-gcm', emptyKey, emptyIv);
  emptyCipher.setAAD(Buffer.from(CONFIG_MIGRATION_AAD, 'utf8'));
  const emptyCt = Buffer.concat([
    emptyCipher.update(Buffer.from(JSON.stringify({ schemaVersion: 1 }), 'utf8')),
    emptyCipher.final(),
  ]);
  const emptyTag = emptyCipher.getAuthTag();
  assert.throws(
    () =>
      previewConfigMigration({
        envelopeOrPayload: {
          format: CONFIG_MIGRATION_FORMAT,
          schemaVersion: 1,
          algorithm: 'aes-256-gcm',
          kdf: 'scrypt',
          aad: CONFIG_MIGRATION_AAD,
          saltB64: emptySalt.toString('base64'),
          ivB64: emptyIv.toString('base64'),
          authTagB64: emptyTag.toString('base64'),
          ciphertextB64: emptyCt.toString('base64'),
        },
        passphrase,
        currentState: state,
      }),
    (err: unknown) => err instanceof ConfigMigrationError && err.code === 'EMPTY_PAYLOAD'
  );
});

test('CORE-MIGRATION-05: Runtime migration creates atomic rollback snapshot on failure, persists across restart, and never leaks passphrases to logs', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cuyara-mig-rt-'));
  const secretPassphrase = 'SuperSecretPassphraseWithSpaces 99!';

  try {
    // 1) Export from source runtime
    const srcDir = path.join(dir, 'source');
    fs.mkdirSync(srcDir, { recursive: true });
    const srcRt = new WhatsAppBotRuntime(srcDir, { botId: 'src' });
    srcRt.updateConfig({ language: 'en', accessMode: 'PUBLIC' });
    srcRt.upsertTemplate({ name: 'MigratedPromo', category: 'PROMO', content: 'Diskon 50%!' });
    const exported = srcRt.exportEncryptedConfigMigration(secretPassphrase, ['config', 'templates']);
    await srcRt.shutdown();

    // 2) Import into target runtime
    const targetDir = path.join(dir, 'target');
    fs.mkdirSync(targetDir, { recursive: true });
    let dstRt = new WhatsAppBotRuntime(targetDir, { botId: 'dst' });
    dstRt.updateConfig({ language: 'id', accessMode: 'SELF' });
    dstRt.upsertTemplate({ name: 'LocalOnly', category: 'UMUM', content: 'Local stays!' });

    // Simulate failure mid-apply -> must rollback cleanly to language='id', templates=['LocalOnly']
    await assert.rejects(
      () =>
        dstRt.importEncryptedConfigMigration({
          envelopeOrPayload: exported.envelope,
          passphrase: secretPassphrase,
          conflictStrategy: 'OVERWRITE',
          simulateApplyFailureForTest: true,
        }),
      (err: unknown) => err instanceof ConfigMigrationError && err.code === 'APPLY_FAILED'
    );
    assert.equal(dstRt.getConfig().language, 'id');
    assert.equal(dstRt.listTemplates().some((t) => t.name === 'MigratedPromo'), false);

    // Normal apply succeeds & preserves LocalOnly under safe SKIP_EXISTING default
    const summary = await dstRt.importEncryptedConfigMigration({
      envelopeOrPayload: exported.envelope,
      passphrase: secretPassphrase,
      conflictStrategy: 'SKIP_EXISTING',
    });
    assert.ok(summary.appliedSections.includes('templates'));
    assert.equal(dstRt.listTemplates().some((t) => t.name === 'MigratedPromo'), true);
    assert.equal(dstRt.listTemplates().some((t) => t.name === 'LocalOnly'), true);

    // Logs must never contain the user passphrase
    const logBlob = dstRt.getLogs().map((l) => l.message).join('\n');
    assert.equal(logBlob.includes(secretPassphrase), false);
    await dstRt.shutdown();

    // 3) Restart runtime from same targetDir and verify imported templates persist on disk
    dstRt = new WhatsAppBotRuntime(targetDir, { botId: 'dst' });
    assert.equal(dstRt.listTemplates().some((t) => t.name === 'MigratedPromo'), true);
    assert.equal(dstRt.listTemplates().some((t) => t.name === 'LocalOnly'), true);
    await dstRt.shutdown();
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('CORE-SESSION-TRANSFER-01: Isolated encrypted WhatsApp session transfer excludes Keystore keys, requires owner confirmation, preserves old session, and rolls back on write error', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cuyara-sess-xfer-'));
  const srcAuthDir = path.join(dir, 'src_auth');
  const dstAuthDir = path.join(dir, 'dst_auth');
  fs.mkdirSync(srcAuthDir, { recursive: true });
  fs.mkdirSync(dstAuthDir, { recursive: true });

  try {
    const srcCreds = JSON.stringify({
      registered: true,
      me: { id: '628551234567:1@s.whatsapp.net', name: 'SourcePhone' },
    });
    fs.writeFileSync(path.join(srcAuthDir, 'creds.json'), srcCreds, 'utf8');
    fs.writeFileSync(
      path.join(srcAuthDir, 'app-state-sync-key-1.json'),
      JSON.stringify({ keyData: 'signal-key-material' }),
      'utf8'
    );
    // Hardware-bound master key must NEVER be exported
    fs.writeFileSync(
      path.join(srcAuthDir, '.keystore_core_master.enc'),
      'DO_NOT_EXPORT_HARDWARE_KEY',
      'utf8'
    );

    // Requires explicit owner confirmation
    assert.throws(
      () =>
        exportEncryptedWhatsAppSession({
          sessionDir: srcAuthDir,
          passphrase: 'session-xfer-pass',
          ownerConfirmedTransfer: false,
        }),
      (err: unknown) => err instanceof SessionTransferError && err.code === 'CONFIRMATION_REQUIRED'
    );

    const exported = exportEncryptedWhatsAppSession({
      sessionDir: srcAuthDir,
      passphrase: 'session-xfer-pass',
      ownerConfirmedTransfer: true,
    });
    assert.match(exported.fileName, /\.cuyara\.session\.enc$/);
    assert.equal(exported.envelope.format, SESSION_TRANSFER_FORMAT);
    assert.equal(exported.envelope.excludesKeystoreMasterKeys, true);
    assert.equal(exported.keyFilesCount, 1);

    // Old session remains intact (never auto-deleted)
    assert.equal(fs.existsSync(path.join(srcAuthDir, 'creds.json')), true);

    // Populate destination with an existing session to test atomic rollback on failure
    const prevDstCreds = JSON.stringify({
      registered: true,
      me: { id: '628998877665:1@s.whatsapp.net', name: 'OldDest' },
    });
    fs.writeFileSync(path.join(dstAuthDir, 'creds.json'), prevDstCreds, 'utf8');

    // Wrong passphrase rejected before touching destination
    assert.throws(
      () =>
        importEncryptedWhatsAppSession({
          sessionDir: dstAuthDir,
          envelopeOrRaw: exported.envelope,
          passphrase: 'wrong-session-pass',
          ownerConfirmedTransfer: true,
        }),
      (err: unknown) => err instanceof SessionTransferError && err.code === 'WRONG_PASSPHRASE'
    );
    assert.equal(fs.readFileSync(path.join(dstAuthDir, 'creds.json'), 'utf8'), prevDstCreds);

    // Simulated mid-write error rolls back destination session intact
    assert.throws(
      () =>
        importEncryptedWhatsAppSession({
          sessionDir: dstAuthDir,
          envelopeOrRaw: exported.envelope,
          passphrase: 'session-xfer-pass',
          ownerConfirmedTransfer: true,
          simulateWriteFailureForTest: true,
        }),
      (err: unknown) => err instanceof SessionTransferError && err.code === 'APPLY_FAILED'
    );
    assert.equal(fs.readFileSync(path.join(dstAuthDir, 'creds.json'), 'utf8'), prevDstCreds);

    // Clean import succeeds & discloses protocol limitations without exposing Keystore keys
    const imported = importEncryptedWhatsAppSession({
      sessionDir: dstAuthDir,
      envelopeOrRaw: exported.envelope,
      passphrase: 'session-xfer-pass',
      ownerConfirmedTransfer: true,
    });
    assert.equal(imported.imported, true);
    assert.equal(imported.appliedFilesCount, 2);
    assert.ok(imported.protocolLimitations.length >= 2);
    assert.equal(fs.readFileSync(path.join(dstAuthDir, 'creds.json'), 'utf8'), srcCreds);
    assert.equal(fs.existsSync(path.join(dstAuthDir, '.keystore_core_master.enc')), false);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('CORE-SESSION-TRANSFER-02: preserves Baileys sender-key@g.us filenames, guards active runtime on bad passphrase/corrupt file, never logs secrets, and handles >2MB chunked SAF bridge transfer', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cuyara-sess-xfer2-'));
  const srcDir = path.join(dir, 'src_runtime');
  const dstDir = path.join(dir, 'dst_runtime');
  const srcAuthDir = path.join(srcDir, 'auth_info_baileys');
  fs.mkdirSync(srcAuthDir, { recursive: true });
  fs.mkdirSync(dstDir, { recursive: true });

  const pass = 'UltraSecretTransferPassphrase!2026';
  const credsSecretToken = 'NOISE_PRIV_TEST_SECRET_KEY_MATERIAL_DO_NOT_LOG';
  const groupKeyName = 'sender-key-120363001999@g.us--628123456789--0.json';
  const base64KeyName = 'session-628123456789.0+1=.json';

  try {
    const srcCreds = JSON.stringify({
      registered: true,
      me: { id: '628123456789:1@s.whatsapp.net', name: 'SourceBot' },
      noiseKey: { private: credsSecretToken },
    });
    fs.writeFileSync(path.join(srcAuthDir, 'creds.json'), srcCreds, 'utf8');
    fs.writeFileSync(
      path.join(srcAuthDir, groupKeyName),
      JSON.stringify({ groupKey: 'group-sender-key-ok' }),
      'utf8'
    );
    fs.writeFileSync(
      path.join(srcAuthDir, base64KeyName),
      JSON.stringify({ ratchet: 'signal-ratchet-ok' }),
      'utf8'
    );

    const exported = exportEncryptedWhatsAppSession({
      sessionDir: srcAuthDir,
      passphrase: pass,
      ownerConfirmedTransfer: true,
    });
    assert.equal(exported.keyFilesCount, 2);

    // Prepare destination runtime with an existing active connected session
    const dstRt = new WhatsAppBotRuntime(dstDir, {
      botId: 'dst-live',
      networkConnectivityProbe: async () => true,
      createSocket: () =>
        ({
          user: { id: '628999111000:1@s.whatsapp.net', name: 'LivePhone' },
          ev: {
            on: () => undefined,
            off: () => undefined,
            removeAllListeners: () => undefined,
          },
          end: () => undefined,
          ws: { close: () => undefined },
        }) as unknown as import('@whiskeysockets/baileys').WASocket,
    });
    const dstAuthDir = dstRt.getInfo().sessionDirectory;
    fs.mkdirSync(dstAuthDir, { recursive: true });
    const existingCreds = JSON.stringify({
      registered: true,
      me: { id: '628999111000:1@s.whatsapp.net', name: 'LivePhone' },
    });
    fs.writeFileSync(path.join(dstAuthDir, 'creds.json'), existingCreds, 'utf8');
    await dstRt.startBot();

    try {
      let stopCallsBeforeFailure = 0;
      const origStopBot = dstRt.stopBot.bind(dstRt);
      dstRt.stopBot = async () => {
        stopCallsBeforeFailure += 1;
        return origStopBot();
      };

      // Wrong passphrase MUST fail WITHOUT calling stopBot() or modifying active session!
      await assert.rejects(
        () =>
          dstRt.importEncryptedSessionTransfer({
            envelopeOrRaw: exported.envelope,
            passphrase: 'WrongTransferPassphrase!999',
            ownerConfirmedTransfer: true,
          }),
        (err: unknown) => err instanceof SessionTransferError && err.code === 'WRONG_PASSPHRASE'
      );
      assert.equal(stopCallsBeforeFailure, 0);
      assert.equal(fs.readFileSync(path.join(dstAuthDir, 'creds.json'), 'utf8'), existingCreds);

      // Corrupt ciphertext MUST also fail WITHOUT calling stopBot() or modifying active session!
      await assert.rejects(
        () =>
          dstRt.importEncryptedSessionTransfer({
            envelopeOrRaw: { ...exported.envelope, ciphertextB64: 'AAAA' },
            passphrase: pass,
            ownerConfirmedTransfer: true,
          }),
        (err: unknown) => err instanceof SessionTransferError && err.code === 'WRONG_PASSPHRASE'
      );
      assert.equal(stopCallsBeforeFailure, 0);
      assert.equal(fs.readFileSync(path.join(dstAuthDir, 'creds.json'), 'utf8'), existingCreds);

      // Valid import tears down running socket safely and writes ALL key files including @g.us and +/=
      const imported = await dstRt.importEncryptedSessionTransfer({
        envelopeOrRaw: exported.envelope,
        passphrase: pass,
        ownerConfirmedTransfer: true,
      });
      assert.equal(stopCallsBeforeFailure, 1);
      assert.equal(imported.appliedFilesCount, 3);
      assert.equal(fs.existsSync(path.join(dstAuthDir, groupKeyName)), true);
      assert.equal(fs.existsSync(path.join(dstAuthDir, base64KeyName)), true);
      assert.equal(fs.readFileSync(path.join(dstAuthDir, 'creds.json'), 'utf8'), srcCreds);

      // Verify NO passphrase, noise key secret, or raw creds content was logged anywhere
      const allLogs = [
        ...dstRt.getLogs().map((l) => l.message),
        ...dstRt.getSecurityAuditLogs().map((a) => `${a.action} ${a.detail}`),
      ].join('\n');
      assert.equal(allLogs.includes(pass), false);
      assert.equal(allLogs.includes('WrongTransferPassphrase!999'), false);
      assert.equal(allLogs.includes(credsSecretToken), false);
    } finally {
      await dstRt.shutdown();
    }

    // Verify chunked >2 MB SAF bridge export + pick round-trip
    const prevWindow = (globalThis as Record<string, unknown>).window;
    const buffers = new Map<string, { fileName: string; chunks: string[] }>();
    const largePayload = JSON.stringify({
      format: SESSION_TRANSFER_FORMAT,
      pad: 'A'.repeat(2_200_000),
    });
    const winMock: Record<string, unknown> = {
      setTimeout: globalThis.setTimeout.bind(globalThis),
      clearTimeout: globalThis.clearTimeout.bind(globalThis),
    };
    winMock.__CuyaraCoreSystemBridge = {
      beginMigrationExport: (transferId: string, fileName: string) => {
        buffers.set(transferId, { fileName, chunks: [] });
        return true;
      },
      appendMigrationExportChunk: (transferId: string, chunk: string) => {
        buffers.get(transferId)?.chunks.push(chunk);
        return true;
      },
      commitMigrationExport: (transferId: string) => {
        const entry = buffers.get(transferId);
        if (!entry) return false;
        const assembled = entry.chunks.join('');
        setTimeout(() => {
          const cb = winMock.__cuyaraOnMigrationFileSaved as ((p: Record<string, unknown>) => void) | undefined;
          cb?.({ ok: true, fileName: entry.fileName, sizeBytes: assembled.length });
        }, 5);
        return true;
      },
      exportMigrationFile: () => {
        throw new Error('Should use chunked path for >64KB payload');
      },
      pickMigrationFile: () => {
        setTimeout(() => {
          const w = winMock as Record<string, ((p: Record<string, unknown>) => void) | undefined>;
          w.__cuyaraOnMigrationFilePickedChunkStart?.({
            transferId: 't-big',
            fileName: 'big.cuyara.session.enc',
            sizeBytes: largePayload.length,
            totalChunks: 34,
          });
          let idx = 0;
          for (let off = 0; off < largePayload.length; off += 65536) {
            w.__cuyaraOnMigrationFilePickedChunkData?.({
              transferId: 't-big',
              index: idx++,
              chunk: largePayload.slice(off, off + 65536),
            });
          }
          w.__cuyaraOnMigrationFilePickedChunkEnd?.({ transferId: 't-big' });
        }, 5);
      },
    };
    (globalThis as Record<string, unknown>).window = winMock;
    try {
      const saved = await exportNativeMigrationFile('big.cuyara.session.enc', largePayload);
      assert.equal(saved.ok, true);
      assert.equal(saved.sizeBytes, largePayload.length);
      const picked = await pickNativeMigrationFile();
      assert.equal(picked.ok, true);
      assert.equal(picked.contentText, largePayload);
    } finally {
      if (prevWindow === undefined) delete (globalThis as Record<string, unknown>).window;
      else (globalThis as Record<string, unknown>).window = prevWindow;
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

