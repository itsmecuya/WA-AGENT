import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { useMultiFileAuthState } from '@whiskeysockets/baileys';
import {
  FULL_MIGRATION_FORMAT,
  FULL_MIGRATION_SCHEMA_VERSION,
  FullMigrationError,
  collectWhatsAppSessionBundle,
  decryptAndVerifyFullMigration,
} from './fullMigration.ts';
import { MultiBotManager } from './multiBotManager.ts';
import { startCuyaraServer } from '../server.ts';

function makeTempDir(prefix: string): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function seedFullBaileysSession(sessionDir: string, phone: string, lid: string): void {
  fs.mkdirSync(sessionDir, { recursive: true });
  const creds = {
    registered: true,
    me: { id: `${phone}:1@s.whatsapp.net`, lid, name: `CUYARA-${phone.slice(-4)}` },
    noiseKey: { private: 'mockNoisePriv==', public: 'mockNoisePub==' },
    signedIdentityKey: { private: 'mockIdPriv==', public: 'mockIdPub==' },
    signedPreKey: {
      keyPair: { private: 'mockPrePriv==', public: 'mockPrePub==' },
      signature: 'mockSig==',
      keyId: 1,
    },
    registrationId: 12345,
    advSecretKey: 'mockAdvSecret==',
    account: { details: 'mockDetails', accountSignatureKey: 'mockKey', accountSignature: 'mockSig', deviceSignature: 'mockDevSig' },
    signalIdentities: [],
    myAppStateKeyId: 'AAAAAQ==',
  };
  fs.writeFileSync(path.join(sessionDir, 'creds.json'), JSON.stringify(creds, null, 2), 'utf8');
  fs.writeFileSync(path.join(sessionDir, 'creds.json.bak'), JSON.stringify(creds, null, 2), 'utf8');
  // Signal keys, App State Sync keys, LID/PN mappings, tcToken, sender-key, pre-key, session
  fs.writeFileSync(
    path.join(sessionDir, 'app-state-sync-key-AAAAAQ==.json'),
    JSON.stringify({ keyData: 'mockAppStateKeyData==' }),
    'utf8'
  );
  fs.writeFileSync(
    path.join(sessionDir, `lid-mapping-${phone}.json`),
    JSON.stringify(lid.split('@')[0]),
    'utf8'
  );
  fs.writeFileSync(
    path.join(sessionDir, `lid-mapping-${lid.split('@')[0]}_reverse.json`),
    JSON.stringify(phone),
    'utf8'
  );
  fs.writeFileSync(
    path.join(sessionDir, `tctoken-${lid}.json`),
    JSON.stringify({ token: 'mockTcToken', timestamp: 1797600000 }),
    'utf8'
  );
  fs.writeFileSync(
    path.join(sessionDir, 'sender-key-120363000111222@g.us--628111.json'),
    JSON.stringify({ senderKey: 'mockSenderKey' }),
    'utf8'
  );
  fs.writeFileSync(
    path.join(sessionDir, 'pre-key-1.json'),
    JSON.stringify({ private: 'mockPre1', public: 'mockPub1' }),
    'utf8'
  );
  fs.writeFileSync(
    path.join(sessionDir, `session-${lid.split('@')[0]}_1.0.json`),
    JSON.stringify({ chains: {} }),
    'utf8'
  );
  // Excluded artifacts that MUST NEVER be exported
  fs.writeFileSync(path.join(sessionDir, '.keystore_core_master.enc'), 'DO_NOT_EXPORT', 'utf8');
  fs.writeFileSync(path.join(sessionDir, 'debug.log'), 'SENSITIVE_LOG_DO_NOT_EXPORT', 'utf8');
  fs.writeFileSync(path.join(sessionDir, 'app-debug.apk'), 'APK_BINARY_DO_NOT_EXPORT', 'utf8');
}

test('TEST A-J: Full Multi-Bot Config + WhatsApp Session Encrypted Migration E2E (Real Archive, KDF Metadata, Atomic Restore, Rollback & API)', async () => {
  const srcDir = makeTempDir('cuyara-fullmig-src-');
  const transferDir = makeTempDir('cuyara-fullmig-xfer-');
  const dstDir = makeTempDir('cuyara-fullmig-dst-');
  const passphrase = 'Cuyara-Strong-Passphrase-2026!';

  const srcMbm = new MultiBotManager(srcDir);
  const dstMbm = new MultiBotManager(dstDir);

  try {
    // Prepare source multi-bot environment: default + second bot ('toko')
    srcMbm.updateGlobalConfig({ language: 'en', accessMode: 'PUBLIC' }, true);
    const defaultSrc = srcMbm.getRuntime('default');
    defaultSrc.updateConfig({
      autoReadStatus: true,
      downloadMediaStatus: true,
      priorityNumbers: ['628123456789'],
    });
    seedFullBaileysSession(defaultSrc.getSessionDirectoryPath(), '628111000111', '111000111222@lid');

    const tokoCreated = srcMbm.addBot({ label: 'Bot Toko' });
    const tokoSrc = srcMbm.getRuntime(tokoCreated.id);
    tokoSrc.updateConfig({
      language: 'id',
      autoLikeStatus: true,
      forwardTargetMode: 'NUMBER',
      forwardTargetJid: '628999888777@s.whatsapp.net',
    });
    seedFullBaileysSession(tokoSrc.getSessionDirectoryPath(), '628222000222', '222000222333@lid');

    // Verify excluded artifacts are NOT collected
    const collectedDefault = collectWhatsAppSessionBundle(defaultSrc.getSessionDirectoryPath());
    assert.ok(collectedDefault);
    assert.equal(Object.keys(collectedDefault.keyFiles).includes('.keystore_core_master.enc'), false);
    assert.equal(Object.keys(collectedDefault.keyFiles).includes('debug.log'), false);
    assert.equal(Object.keys(collectedDefault.keyFiles).includes('app-debug.apk'), false);
    assert.equal(Object.keys(collectedDefault.keyFiles).includes('app-state-sync-key-AAAAAQ==.json'), true);

    // =========================================================================
    // TEST A: Export configuration and sessions from source device to real file
    // =========================================================================
    const exported = srcMbm.exportFullMigrationBundle({
      passphrase,
      ownerConfirmed: true,
    });
    assert.equal(exported.envelope.format, FULL_MIGRATION_FORMAT);
    assert.equal(exported.envelope.schemaVersion, FULL_MIGRATION_SCHEMA_VERSION);
    assert.equal(exported.envelope.algorithm, 'aes-256-gcm');
    assert.equal(exported.envelope.compression, 'gzip');
    assert.equal(exported.envelope.kdf, 'scrypt');
    assert.equal(exported.envelope.kdfParams.N, 16384);
    assert.equal(exported.envelope.kdfParams.keyLen, 32);
    assert.equal(exported.botCount, 2);
    assert.equal(exported.sessionsIncludedCount, 2);
    assert.ok(exported.envelope.payloadSha256);

    const srcArchivePath = path.join(srcDir, exported.fileName);
    fs.writeFileSync(srcArchivePath, JSON.stringify(exported.envelope, null, 2), 'utf8');

    // Ensure no plaintext passphrase or session material leaks into envelope JSON
    const rawArchiveText = fs.readFileSync(srcArchivePath, 'utf8');
    assert.equal(rawArchiveText.includes(passphrase), false);
    assert.equal(rawArchiveText.includes('mockNoisePriv=='), false);
    assert.equal(rawArchiveText.includes('mockAppStateKeyData=='), false);
    assert.equal(rawArchiveText.includes('DO_NOT_EXPORT'), false);

    // =========================================================================
    // TEST B: Copy exported archive to destination transfer location
    // =========================================================================
    const dstArchivePath = path.join(transferDir, exported.fileName);
    fs.copyFileSync(srcArchivePath, dstArchivePath);
    const copiedText = fs.readFileSync(dstArchivePath, 'utf8');

    // Seed destination with distinct existing config & session to test failure isolation (TEST F-J)
    const dstDefault = dstMbm.getRuntime('default');
    dstDefault.updateConfig({ language: 'id', accessMode: 'SELF', priorityNumbers: ['628000111222'] });
    seedFullBaileysSession(dstDefault.getSessionDirectoryPath(), '628999777666', '999777666555@lid');

    // =========================================================================
    // TEST F: Import with WRONG passphrase fails safely & preserves existing data
    // =========================================================================
    await assert.rejects(
      () =>
        dstMbm.importFullMigrationBundle({
          envelopeOrRaw: copiedText,
          passphrase: 'Wrong-Passphrase-999',
          ownerConfirmed: true,
        }),
      (err: unknown) => err instanceof FullMigrationError && err.code === 'WRONG_PASSPHRASE'
    );

    // =========================================================================
    // TEST G: Import CORRUPT file (tampered authTag & truncated JSON) fails safely
    // =========================================================================
    const tamperedEnv = JSON.parse(copiedText) as Record<string, unknown>;
    const badTag = Buffer.from(String(tamperedEnv.authTagB64), 'base64');
    badTag[0] ^= 0xff;
    tamperedEnv.authTagB64 = badTag.toString('base64');
    await assert.rejects(
      () =>
        dstMbm.importFullMigrationBundle({
          envelopeOrRaw: tamperedEnv,
          passphrase,
          ownerConfirmed: true,
        }),
      (err: unknown) => err instanceof FullMigrationError && err.code === 'WRONG_PASSPHRASE'
    );
    await assert.rejects(
      () =>
        dstMbm.importFullMigrationBundle({
          envelopeOrRaw: '{broken-json',
          passphrase,
          ownerConfirmed: true,
        }),
      (err: unknown) => err instanceof FullMigrationError && err.code === 'CORRUPT_FILE'
    );

    // =========================================================================
    // TEST H: Import UNKNOWN schemaVersion fails safely
    // =========================================================================
    const futureSchemaEnv = { ...(JSON.parse(copiedText) as Record<string, unknown>), schemaVersion: 999 };
    await assert.rejects(
      () =>
        dstMbm.importFullMigrationBundle({
          envelopeOrRaw: futureSchemaEnv,
          passphrase,
          ownerConfirmed: true,
        }),
      (err: unknown) => err instanceof FullMigrationError && err.code === 'UNSUPPORTED_SCHEMA'
    );

    // =========================================================================
    // TEST I: Simulated failure DURING restore triggers atomic rollback
    // =========================================================================
    await assert.rejects(
      () =>
        dstMbm.importFullMigrationBundle({
          envelopeOrRaw: copiedText,
          passphrase,
          ownerConfirmed: true,
          autoReconnect: false,
          simulateApplyFailureForTest: true,
        }),
      (err: unknown) => err instanceof FullMigrationError && err.code === 'APPLY_FAILED'
    );

    // =========================================================================
    // TEST J: Old data & session remain 100% intact after ALL failure scenarios
    // =========================================================================
    assert.equal(dstMbm.listRuntimes().length, 1);
    assert.equal(dstMbm.getRuntime('default').getConfig().accessMode, 'SELF');
    assert.deepEqual(dstMbm.getRuntime('default').getConfig().priorityNumbers, ['628000111222']);
    const oldCredsAfterFailures = JSON.parse(
      fs.readFileSync(path.join(dstMbm.getRuntime('default').getSessionDirectoryPath(), 'creds.json'), 'utf8')
    ) as { me?: { id?: string } };
    assert.equal(oldCredsAfterFailures.me?.id, '628999777666:1@s.whatsapp.net');

    // =========================================================================
    // TEST C, D, E: Valid import restores multi-bot config + Baileys sessions
    // =========================================================================
    const preview = decryptAndVerifyFullMigration({
      envelopeOrRaw: copiedText,
      passphrase,
      ownerConfirmed: true,
    });
    assert.equal(preview.preview.valid, true);
    assert.equal(preview.preview.botCount, 2);

    const restored = await dstMbm.importFullMigrationBundle({
      envelopeOrRaw: copiedText,
      passphrase,
      ownerConfirmed: true,
      autoReconnect: false,
    });
    assert.equal(restored.imported, true);
    assert.equal(restored.restoredBotsCount, 2);
    assert.equal(restored.restoredSessionsCount, 2);

    // TEST D: Verify configuration of all bots
    assert.equal(dstMbm.getGlobalConfig().language, 'en');
    assert.equal(dstMbm.getGlobalConfig().accessMode, 'PUBLIC');
    const dstBots = dstMbm.listRuntimes();
    assert.equal(dstBots.length, 2);
    const dstDefaultAfter = dstMbm.getRuntime('default');
    assert.equal(dstDefaultAfter.getConfig().autoReadStatus, true);
    assert.deepEqual(dstDefaultAfter.getConfig().priorityNumbers, ['628123456789']);
    const dstTokoAfter = dstMbm.getRuntime(tokoCreated.id);
    assert.equal(dstTokoAfter.getConfig().autoLikeStatus, true);
    assert.equal(dstTokoAfter.getConfig().forwardTargetMode, 'NUMBER');
    assert.equal(dstTokoAfter.getConfig().forwardTargetJid, '628999888777@s.whatsapp.net');

    // TEST E (storage & Baileys loader): Verify Baileys useMultiFileAuthState loads restored creds & keys cleanly
    for (const [rt, expectedPhone, expectedLid] of [
      [dstDefaultAfter, '628111000111', '111000111222@lid'],
      [dstTokoAfter, '628222000222', '222000222333@lid'],
    ] as const) {
      assert.equal(rt.hasSavedRegisteredSession(), true);
      const loaded = await useMultiFileAuthState(rt.getSessionDirectoryPath());
      assert.equal(loaded.state.creds.registered, true);
      assert.equal(loaded.state.creds.me?.id, `${expectedPhone}:1@s.whatsapp.net`);
      assert.equal(loaded.state.creds.me?.lid, expectedLid);
      const appKey = await loaded.state.keys.get('app-state-sync-key', ['AAAAAQ==']);
      assert.ok(appKey['AAAAAQ==']);
      const lidMap = await loaded.state.keys.get('lid-mapping', [expectedPhone]);
      assert.equal(lidMap[expectedPhone], expectedLid.split('@')[0]);
    }
  } finally {
    await srcMbm.shutdownAll();
    await dstMbm.shutdownAll();
    fs.rmSync(srcDir, { recursive: true, force: true });
    fs.rmSync(transferDir, { recursive: true, force: true });
    fs.rmSync(dstDir, { recursive: true, force: true });
  }
});

test('HTTP API /api/system/migration/full/* exports, previews, and imports full archive safely', async () => {
  const dir = makeTempDir('cuyara-fullmig-http-');
  const prevRequireAuth = process.env.CUYARA_REQUIRE_AUTH;
  process.env.CUYARA_REQUIRE_AUTH = 'false';

  const handle = await startCuyaraServer({
    port: 0,
    host: '127.0.0.1',
    storageDir: dir,
    skipViteMiddleware: true,
  });

  try {
    const baseUrl = `http://127.0.0.1:${handle.port}`;
    const rt = handle.multiBotManager.getRuntime('default');
    rt.updateConfig({ autoReadStatus: true });
    seedFullBaileysSession(rt.getSessionDirectoryPath(), '628333000333', '333000333444@lid');

    const expRes = await fetch(`${baseUrl}/api/system/migration/full/export`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ passphrase: 'HttpMigrationPass2026', ownerConfirmed: true }),
    });
    assert.equal(expRes.status, 200);
    const expJson = (await expRes.json()) as { fileName: string; envelope: unknown; sessionsIncludedCount: number };
    assert.match(expJson.fileName, /\.cuyara\.full\.enc$/);
    assert.equal(expJson.sessionsIncludedCount, 1);

    const prevRes = await fetch(`${baseUrl}/api/system/migration/full/preview`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        envelope: expJson.envelope,
        passphrase: 'HttpMigrationPass2026',
        ownerConfirmed: true,
      }),
    });
    assert.equal(prevRes.status, 200);
    const prevJson = (await prevRes.json()) as { valid: boolean; botCount: number };
    assert.equal(prevJson.valid, true);
    assert.equal(prevJson.botCount, 1);

    // Wrong passphrase over HTTP returns 400 WRONG_PASSPHRASE
    const badRes = await fetch(`${baseUrl}/api/system/migration/full/import`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        envelope: expJson.envelope,
        passphrase: 'WrongPassOverHttp123',
        ownerConfirmed: true,
      }),
    });
    assert.equal(badRes.status, 400);
    const badJson = (await badRes.json()) as { code: string };
    assert.equal(badJson.code, 'WRONG_PASSPHRASE');
  } finally {
    await handle.close();
    if (prevRequireAuth === undefined) {
      delete process.env.CUYARA_REQUIRE_AUTH;
    } else {
      process.env.CUYARA_REQUIRE_AUTH = prevRequireAuth;
    }
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
