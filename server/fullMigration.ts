import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import {
  applyConfigMigration,
  type ConfigMigrationPayload,
  type ConfigMigrationState,
} from './configMigration.ts';
import { atomicWriteFileWithFsync, parseAuthCredsJson } from './connectionResilience.ts';
import { maskPhoneNumber, normalizePhoneDigits } from './logger.ts';
import type { AutoReadStoryConfig } from './types.ts';

export const FULL_MIGRATION_FORMAT = 'CUYARA_CORE_FULL_MIGRATION_V2' as const;
export const FULL_MIGRATION_AAD = 'com.cuyara.core:full-migration:v2' as const;
export const FULL_MIGRATION_SCHEMA_VERSION = 2 as const;

const MIN_PASSPHRASE_LENGTH = 8;
const MAX_PASSPHRASE_LENGTH = 128;
const MAX_ENVELOPE_BYTES = 24 * 1024 * 1024;
const MAX_BOT_SESSION_BYTES = 16 * 1024 * 1024;
const MAX_KEY_FILE_BYTES = 2 * 1024 * 1024;

export type FullMigrationErrorCode =
  | 'CONFIRMATION_REQUIRED'
  | 'INVALID_PASSPHRASE'
  | 'UNSUPPORTED_FORMAT'
  | 'UNSUPPORTED_SCHEMA'
  | 'CORRUPT_FILE'
  | 'WRONG_PASSPHRASE'
  | 'INTEGRITY_CHECK_FAILED'
  | 'INVALID_SESSION_DATA'
  | 'APPLY_FAILED';

export class FullMigrationError extends Error {
  readonly code: FullMigrationErrorCode;

  constructor(code: FullMigrationErrorCode, message: string) {
    super(message);
    this.name = 'FullMigrationError';
    this.code = code;
  }
}

export interface FullMigrationKdfParams {
  algorithm: 'scrypt';
  N: number;
  r: number;
  p: number;
  keyLen: number;
}

export interface EncryptedFullMigrationEnvelope {
  format: typeof FULL_MIGRATION_FORMAT;
  schemaVersion: typeof FULL_MIGRATION_SCHEMA_VERSION;
  appVersion: string;
  baileysVersion: string;
  algorithm: 'aes-256-gcm';
  compression: 'gzip';
  kdf: 'scrypt';
  kdfParams: FullMigrationKdfParams;
  aad: typeof FULL_MIGRATION_AAD;
  sourceProduct: string;
  targetPackage: 'com.cuyara.core';
  createdAtIso: string;
  botCount: number;
  sessionsIncludedCount: number;
  payloadSha256: string;
  excludesCacheAndLogs: true;
  excludesKeystoreMasterKeys: true;
  saltB64: string;
  ivB64: string;
  authTagB64: string;
  ciphertextB64: string;
}

export interface FullMigrationBotRegistryRecord {
  id: string;
  label: string;
  ownerUserId: string;
  enabled: boolean;
  isDefault: boolean;
  createdAtMs: number;
}

export interface FullMigrationBotSessionBundle {
  registered: boolean;
  meIdMasked: string | null;
  credsJson: string;
  keyFiles: Record<string, string>;
}

export interface FullMigrationBotBundle {
  record: FullMigrationBotRegistryRecord;
  featureState: ConfigMigrationPayload;
  whatsappSession: FullMigrationBotSessionBundle | null;
}

export interface FullMigrationArchivePayload {
  schemaVersion: typeof FULL_MIGRATION_SCHEMA_VERSION;
  appVersion: string;
  baileysVersion: string;
  sourceProduct: string;
  exportedAtMs: number;
  activeBotId: string;
  globalConfig: AutoReadStoryConfig;
  bots: FullMigrationBotBundle[];
}

export interface FullMigrationPreviewReport {
  valid: boolean;
  format: typeof FULL_MIGRATION_FORMAT;
  schemaVersion: number;
  appVersion: string;
  baileysVersion: string;
  sourceProduct: string;
  createdAtIso: string;
  botCount: number;
  sessionsIncludedCount: number;
  bots: Array<{
    botId: string;
    label: string;
    enabled: boolean;
    hasSession: boolean;
    meIdMasked: string | null;
    keyFilesCount: number;
  }>;
  warnings: string[];
}

export interface FullMigrationRestoreResult {
  imported: true;
  format: typeof FULL_MIGRATION_FORMAT;
  schemaVersion: number;
  restoredBotsCount: number;
  restoredSessionsCount: number;
  activeBotId: string;
  reconnectedBotIds: string[];
  botStatuses: Array<{
    botId: string;
    label: string;
    sessionRestored: boolean;
    meIdMasked: string | null;
    connectionState: string;
    error?: string;
  }>;
  warnings: string[];
}

const SAFE_KEY_FILENAME_REGEX = /^[a-zA-Z0-9._@+=-]+\.json$/;

export const FULL_MIGRATION_WARNINGS = [
  'Kunci Android Keystore perangkat asal tidak disalin karena terikat hardware perangkat.',
  'Pastikan bot pada perangkat lama dihentikan sebelum menjalankan sesi hasil migrasi di perangkat baru agar tidak terjadi bentrok Signal session.',
  'Jika server WhatsApp menolak sesi lama karena epoch/token kedaluwarsa, lakukan pairing ulang via QR atau Pairing Code.',
];

export function isAllowedBaileysSessionFile(name: string): boolean {
  if (!name || name === 'creds.json' || name === 'session-meta.json') return false;
  if (name.startsWith('.') || name.includes('..') || name.includes('/') || name.includes('\\')) {
    return false;
  }
  if (/keystore|master|lock|corrupt|\.bak$|\.log$|\.apk$|\.zip$/i.test(name)) {
    return false;
  }
  return SAFE_KEY_FILENAME_REGEX.test(name);
}

function maskMeId(rawMeId: string | null | undefined): string | null {
  if (!rawMeId) return null;
  const digits = normalizePhoneDigits(rawMeId.split(':')[0] ?? rawMeId.split('@')[0] ?? '');
  if (!digits) return 'masked';
  return maskPhoneNumber(digits, true);
}

function decodeStrictBase64(raw: unknown, fieldName: string): Buffer {
  if (typeof raw !== 'string') {
    throw new FullMigrationError(
      'CORRUPT_FILE',
      `Header kriptografi "${fieldName}" hilang atau tidak valid.`
    );
  }
  const normalized = raw.replace(/\s+/g, '');
  if (!normalized || normalized.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(normalized)) {
    throw new FullMigrationError(
      'CORRUPT_FILE',
      `Data Base64 "${fieldName}" pada arsip migrasi korup.`
    );
  }
  return Buffer.from(normalized, 'base64');
}

function parseEnvelopeInput(input: unknown): Record<string, unknown> {
  let candidate: unknown = input;
  if (typeof candidate === 'string') {
    if (Buffer.byteLength(candidate, 'utf8') > MAX_ENVELOPE_BYTES) {
      throw new FullMigrationError(
        'CORRUPT_FILE',
        'Ukuran berkas migrasi melebihi batas maksimal 24 MB.'
      );
    }
    const cleaned = candidate.replace(/^\uFEFF/, '').trim();
    if (!cleaned) {
      throw new FullMigrationError('CORRUPT_FILE', 'Berkas migrasi kosong.');
    }
    try {
      candidate = JSON.parse(cleaned);
    } catch {
      throw new FullMigrationError('CORRUPT_FILE', 'Berkas migrasi bukan JSON yang valid.');
    }
  }
  if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) {
    throw new FullMigrationError('CORRUPT_FILE', 'Struktur arsip migrasi tidak valid.');
  }
  const obj = candidate as Record<string, unknown>;
  if (obj.envelope && typeof obj.envelope === 'object' && !Array.isArray(obj.envelope)) {
    return obj.envelope as Record<string, unknown>;
  }
  return obj;
}

export function collectWhatsAppSessionBundle(sessionDir: string): FullMigrationBotSessionBundle | null {
  const resolvedDir = path.resolve(sessionDir);
  const credsPath = path.join(resolvedDir, 'creds.json');
  if (!fs.existsSync(credsPath)) {
    return null;
  }
  const credsRaw = fs.readFileSync(credsPath, 'utf8');
  const parsedCreds = parseAuthCredsJson(credsRaw);
  if (!parsedCreds.valid || !parsedCreds.registered) {
    return null;
  }

  const keyFiles: Record<string, string> = {};
  let totalBytes = Buffer.byteLength(credsRaw, 'utf8');
  const entries = fs.readdirSync(resolvedDir, { withFileTypes: true });
  for (const entry of entries) {
    if (!entry.isFile() || entry.isSymbolicLink()) continue;
    if (!isAllowedBaileysSessionFile(entry.name)) continue;
    const filePath = path.join(resolvedDir, entry.name);
    const stat = fs.statSync(filePath);
    if (stat.size > MAX_KEY_FILE_BYTES) continue;
    totalBytes += stat.size;
    if (totalBytes > MAX_BOT_SESSION_BYTES) {
      throw new FullMigrationError(
        'APPLY_FAILED',
        'Ukuran total kunci sesi WhatsApp melebihi batas aman (16 MB).'
      );
    }
    keyFiles[entry.name] = fs.readFileSync(filePath, 'utf8');
  }

  return {
    registered: true,
    meIdMasked: maskMeId(parsedCreds.meId),
    credsJson: credsRaw,
    keyFiles,
  };
}

export function exportEncryptedFullMigration(params: {
  passphrase: string;
  ownerConfirmed: boolean;
  appVersion: string;
  baileysVersion: string;
  activeBotId: string;
  globalConfig: AutoReadStoryConfig;
  bots: Array<{
    record: FullMigrationBotRegistryRecord;
    featureState: ConfigMigrationState;
    sessionDir: string;
  }>;
  sourceProduct?: string;
}): {
  fileName: string;
  envelope: EncryptedFullMigrationEnvelope;
  botCount: number;
  sessionsIncludedCount: number;
  warnings: string[];
} {
  if (params.ownerConfirmed !== true) {
    throw new FullMigrationError(
      'CONFIRMATION_REQUIRED',
      'Konfirmasi pemilik wajib dicentang sebelum mengekspor arsip migrasi penuh.'
    );
  }
  const secret = String(params.passphrase ?? '');
  if (secret.length < MIN_PASSPHRASE_LENGTH || secret.length > MAX_PASSPHRASE_LENGTH) {
    throw new FullMigrationError(
      'INVALID_PASSPHRASE',
      `Passphrase migrasi wajib ${MIN_PASSPHRASE_LENGTH}-${MAX_PASSPHRASE_LENGTH} karakter.`
    );
  }
  if (!Array.isArray(params.bots) || params.bots.length === 0) {
    throw new FullMigrationError('APPLY_FAILED', 'Tidak ada data bot untuk diekspor.');
  }

  const botBundles: FullMigrationBotBundle[] = [];
  let sessionsIncludedCount = 0;

  for (const bot of params.bots) {
    const waSession = collectWhatsAppSessionBundle(bot.sessionDir);
    if (waSession) {
      sessionsIncludedCount += 1;
    }
    const featurePayload: ConfigMigrationPayload = {
      schemaVersion: 1,
      sourceProduct: params.sourceProduct?.trim() || 'WA AGENT',
      targetPackage: 'com.cuyara.core',
      exportedAtMs: Date.now(),
      excludesAuthSession: true,
      excludesSecrets: true,
      ...bot.featureState,
    };
    botBundles.push({
      record: { ...bot.record },
      featureState: featurePayload,
      whatsappSession: waSession,
    });
  }

  const payload: FullMigrationArchivePayload = {
    schemaVersion: FULL_MIGRATION_SCHEMA_VERSION,
    appVersion: params.appVersion,
    baileysVersion: params.baileysVersion,
    sourceProduct: params.sourceProduct?.trim() || 'WA AGENT',
    exportedAtMs: Date.now(),
    activeBotId: params.activeBotId || 'default',
    globalConfig: { ...params.globalConfig },
    bots: botBundles,
  };

  const jsonBytes = Buffer.from(JSON.stringify(payload), 'utf8');
  const payloadSha256 = crypto.createHash('sha256').update(jsonBytes).digest('hex');
  const compressed = zlib.gzipSync(jsonBytes, { level: 6 });

  const kdfParams: FullMigrationKdfParams = {
    algorithm: 'scrypt',
    N: 16384,
    r: 8,
    p: 1,
    keyLen: 32,
  };
  const salt = crypto.randomBytes(16);
  const iv = crypto.randomBytes(12);
  const key = crypto.scryptSync(secret, salt, kdfParams.keyLen, {
    N: kdfParams.N,
    r: kdfParams.r,
    p: kdfParams.p,
  });
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  cipher.setAAD(Buffer.from(FULL_MIGRATION_AAD, 'utf8'));
  const ciphertext = Buffer.concat([cipher.update(compressed), cipher.final()]);
  const authTag = cipher.getAuthTag();

  const createdAtIso = new Date().toISOString();
  const stamp = createdAtIso.replace(/[:.]/g, '-').slice(0, 19);

  const envelope: EncryptedFullMigrationEnvelope = {
    format: FULL_MIGRATION_FORMAT,
    schemaVersion: FULL_MIGRATION_SCHEMA_VERSION,
    appVersion: params.appVersion,
    baileysVersion: params.baileysVersion,
    algorithm: 'aes-256-gcm',
    compression: 'gzip',
    kdf: 'scrypt',
    kdfParams,
    aad: FULL_MIGRATION_AAD,
    sourceProduct: payload.sourceProduct,
    targetPackage: 'com.cuyara.core',
    createdAtIso,
    botCount: botBundles.length,
    sessionsIncludedCount,
    payloadSha256,
    excludesCacheAndLogs: true,
    excludesKeystoreMasterKeys: true,
    saltB64: salt.toString('base64'),
    ivB64: iv.toString('base64'),
    authTagB64: authTag.toString('base64'),
    ciphertextB64: ciphertext.toString('base64'),
  };

  return {
    fileName: `cuyara-core-full-${stamp}.cuyara.full.enc`,
    envelope,
    botCount: botBundles.length,
    sessionsIncludedCount,
    warnings: FULL_MIGRATION_WARNINGS,
  };
}

export function decryptAndVerifyFullMigration(params: {
  envelopeOrRaw: unknown;
  passphrase: string;
  ownerConfirmed: boolean;
}): {
  envelope: EncryptedFullMigrationEnvelope;
  payload: FullMigrationArchivePayload;
  preview: FullMigrationPreviewReport;
} {
  if (params.ownerConfirmed !== true) {
    throw new FullMigrationError(
      'CONFIRMATION_REQUIRED',
      'Konfirmasi pemilik wajib dicentang sebelum memulihkan arsip migrasi penuh.'
    );
  }
  const secret = String(params.passphrase ?? '');
  if (secret.length < MIN_PASSPHRASE_LENGTH || secret.length > MAX_PASSPHRASE_LENGTH) {
    throw new FullMigrationError(
      'INVALID_PASSPHRASE',
      `Passphrase migrasi wajib ${MIN_PASSPHRASE_LENGTH}-${MAX_PASSPHRASE_LENGTH} karakter.`
    );
  }

  const raw = parseEnvelopeInput(params.envelopeOrRaw);
  if (raw.format !== FULL_MIGRATION_FORMAT) {
    throw new FullMigrationError(
      'UNSUPPORTED_FORMAT',
      `Format arsip "${String(raw.format ?? 'tidak dikenal')}" bukan arsip migrasi penuh (${FULL_MIGRATION_FORMAT}).`
    );
  }
  if (
    typeof raw.schemaVersion !== 'number' ||
    !Number.isInteger(raw.schemaVersion) ||
    raw.schemaVersion !== FULL_MIGRATION_SCHEMA_VERSION
  ) {
    throw new FullMigrationError(
      'UNSUPPORTED_SCHEMA',
      `Versi schema arsip migrasi (${String(raw.schemaVersion)}) tidak didukung.`
    );
  }
  if (raw.algorithm !== 'aes-256-gcm' || raw.kdf !== 'scrypt') {
    throw new FullMigrationError(
      'UNSUPPORTED_FORMAT',
      'Algoritma enkripsi atau derivasi kunci pada arsip tidak didukung.'
    );
  }

  const kdfRaw = raw.kdfParams as Partial<FullMigrationKdfParams> | undefined;
  const kdfN = typeof kdfRaw?.N === 'number' && kdfRaw.N >= 1024 && kdfRaw.N <= 131072 ? kdfRaw.N : 16384;
  const kdfR = typeof kdfRaw?.r === 'number' && kdfRaw.r >= 1 && kdfRaw.r <= 16 ? kdfRaw.r : 8;
  const kdfP = typeof kdfRaw?.p === 'number' && kdfRaw.p >= 1 && kdfRaw.p <= 8 ? kdfRaw.p : 1;
  const kdfLen = kdfRaw?.keyLen === 32 ? 32 : 32;

  const salt = decodeStrictBase64(raw.saltB64, 'saltB64');
  const iv = decodeStrictBase64(raw.ivB64, 'ivB64');
  const authTag = decodeStrictBase64(raw.authTagB64, 'authTagB64');
  const ciphertext = decodeStrictBase64(raw.ciphertextB64, 'ciphertextB64');
  if (salt.length !== 16 || iv.length !== 12 || authTag.length !== 16 || ciphertext.length === 0) {
    throw new FullMigrationError('CORRUPT_FILE', 'Header kriptografi arsip migrasi rusak.');
  }

  let decompressed: Buffer;
  try {
    const key = crypto.scryptSync(secret, salt, kdfLen, { N: kdfN, r: kdfR, p: kdfP });
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAAD(
      Buffer.from(
        typeof raw.aad === 'string' && raw.aad ? raw.aad : FULL_MIGRATION_AAD,
        'utf8'
      )
    );
    decipher.setAuthTag(authTag);
    const compressed = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
    decompressed = raw.compression === 'gzip' ? zlib.gunzipSync(compressed) : compressed;
  } catch {
    throw new FullMigrationError(
      'WRONG_PASSPHRASE',
      'Gagal mendekripsi arsip migrasi. Passphrase salah atau berkas telah dimodifikasi/rusak.'
    );
  }

  const actualSha = crypto.createHash('sha256').update(decompressed).digest('hex');
  if (typeof raw.payloadSha256 === 'string' && raw.payloadSha256 && raw.payloadSha256 !== actualSha) {
    throw new FullMigrationError(
      'INTEGRITY_CHECK_FAILED',
      'Checksum integritas payload arsip migrasi tidak cocok.'
    );
  }

  let parsedPayload: Partial<FullMigrationArchivePayload>;
  try {
    parsedPayload = JSON.parse(decompressed.toString('utf8')) as Partial<FullMigrationArchivePayload>;
  } catch {
    throw new FullMigrationError('CORRUPT_FILE', 'Isi JSON payload arsip migrasi rusak.');
  }

  if (
    !parsedPayload ||
    typeof parsedPayload !== 'object' ||
    parsedPayload.schemaVersion !== FULL_MIGRATION_SCHEMA_VERSION ||
    !parsedPayload.globalConfig ||
    !Array.isArray(parsedPayload.bots) ||
    parsedPayload.bots.length === 0
  ) {
    throw new FullMigrationError(
      'CORRUPT_FILE',
      'Struktur payload arsip migrasi tidak lengkap atau tidak valid.'
    );
  }

  const validatedBots: FullMigrationBotBundle[] = [];
  const previewBots: FullMigrationPreviewReport['bots'] = [];

  for (const bot of parsedPayload.bots) {
    if (!bot || typeof bot !== 'object' || !bot.record?.id || !bot.featureState) {
      throw new FullMigrationError(
        'CORRUPT_FILE',
        'Data konfigurasi bot di dalam arsip migrasi tidak valid.'
      );
    }
    const cleanId = String(bot.record.id).replace(/[^a-zA-Z0-9_-]/g, '_');
    if (!cleanId) {
      throw new FullMigrationError('CORRUPT_FILE', 'ID bot di dalam arsip migrasi tidak valid.');
    }

    let validSession: FullMigrationBotSessionBundle | null = null;
    if (bot.whatsappSession) {
      if (typeof bot.whatsappSession.credsJson !== 'string') {
        throw new FullMigrationError(
          'INVALID_SESSION_DATA',
          `Data creds.json untuk bot "${cleanId}" hilang atau tidak valid.`
        );
      }
      const parsedCreds = parseAuthCredsJson(bot.whatsappSession.credsJson);
      if (!parsedCreds.valid || !parsedCreds.registered) {
        throw new FullMigrationError(
          'INVALID_SESSION_DATA',
          `Kredensial WhatsApp bot "${cleanId}" tidak sah atau belum terdaftar.`
        );
      }
      const cleanKeyFiles: Record<string, string> = {};
      if (
        bot.whatsappSession.keyFiles &&
        typeof bot.whatsappSession.keyFiles === 'object' &&
        !Array.isArray(bot.whatsappSession.keyFiles)
      ) {
        for (const [kName, kContent] of Object.entries(bot.whatsappSession.keyFiles)) {
          if (!isAllowedBaileysSessionFile(kName) || typeof kContent !== 'string') {
            throw new FullMigrationError(
              'INVALID_SESSION_DATA',
              `Berkas kunci sesi "${kName}" pada bot "${cleanId}" ditolak demi keamanan.`
            );
          }
          cleanKeyFiles[kName] = kContent;
        }
      }
      validSession = {
        registered: true,
        meIdMasked: maskMeId(parsedCreds.meId) || bot.whatsappSession.meIdMasked || null,
        credsJson: bot.whatsappSession.credsJson,
        keyFiles: cleanKeyFiles,
      };
    }

    validatedBots.push({
      record: {
        id: cleanId,
        label: String(bot.record.label || cleanId).trim() || cleanId,
        ownerUserId:
          typeof bot.record.ownerUserId === 'string' && bot.record.ownerUserId.trim()
            ? bot.record.ownerUserId.replace(/[^a-zA-Z0-9_-]/g, '_')
            : 'admin',
        enabled: bot.record.enabled !== false,
        isDefault: cleanId === 'default',
        createdAtMs: Number(bot.record.createdAtMs) || Date.now(),
      },
      featureState: bot.featureState,
      whatsappSession: validSession,
    });

    previewBots.push({
      botId: cleanId,
      label: String(bot.record.label || cleanId).trim() || cleanId,
      enabled: bot.record.enabled !== false,
      hasSession: Boolean(validSession),
      meIdMasked: validSession?.meIdMasked ?? null,
      keyFilesCount: validSession ? Object.keys(validSession.keyFiles).length : 0,
    });
  }

  const envelope = raw as unknown as EncryptedFullMigrationEnvelope;
  const payload: FullMigrationArchivePayload = {
    schemaVersion: FULL_MIGRATION_SCHEMA_VERSION,
    appVersion: String(parsedPayload.appVersion ?? envelope.appVersion ?? '1.1.0'),
    baileysVersion: String(parsedPayload.baileysVersion ?? envelope.baileysVersion ?? '7.0.2'),
    sourceProduct: String(parsedPayload.sourceProduct ?? envelope.sourceProduct ?? 'WA AGENT'),
    exportedAtMs: Number(parsedPayload.exportedAtMs) || Date.now(),
    activeBotId: String(parsedPayload.activeBotId || 'default'),
    globalConfig: parsedPayload.globalConfig,
    bots: validatedBots,
  };

  return {
    envelope,
    payload,
    preview: {
      valid: true,
      format: FULL_MIGRATION_FORMAT,
      schemaVersion: FULL_MIGRATION_SCHEMA_VERSION,
      appVersion: payload.appVersion,
      baileysVersion: payload.baileysVersion,
      sourceProduct: payload.sourceProduct,
      createdAtIso: String(envelope.createdAtIso ?? new Date(payload.exportedAtMs).toISOString()),
      botCount: validatedBots.length,
      sessionsIncludedCount: previewBots.filter((b) => b.hasSession).length,
      bots: previewBots,
      warnings: FULL_MIGRATION_WARNINGS,
    },
  };
}

const yieldEventLoop = (): Promise<void> =>
  new Promise((resolve) => setImmediate(resolve));

export async function stageAndVerifySessionDirectory(params: {
  stagingRoot: string;
  botId: string;
  session: FullMigrationBotSessionBundle;
}): Promise<string> {
  const botStageDir = path.join(path.resolve(params.stagingRoot), params.botId);
  await fs.promises.mkdir(botStageDir, { recursive: true });

  atomicWriteFileWithFsync(path.join(botStageDir, 'creds.json'), params.session.credsJson);
  atomicWriteFileWithFsync(path.join(botStageDir, 'creds.json.bak'), params.session.credsJson);

  const keyEntries = Object.entries(params.session.keyFiles);
  const BATCH_SIZE = 64;
  for (let i = 0; i < keyEntries.length; i += BATCH_SIZE) {
    const batch = keyEntries.slice(i, i + BATCH_SIZE);
    await Promise.all(
      batch.map(async ([keyName, keyContent]) => {
        if (!isAllowedBaileysSessionFile(keyName)) {
          throw new FullMigrationError(
            'INVALID_SESSION_DATA',
            `Nama kunci sesi tidak sah saat staging: ${keyName}`
          );
        }
        const dst = path.resolve(botStageDir, keyName);
        if (!dst.startsWith(`${botStageDir}${path.sep}`)) {
          throw new FullMigrationError('INVALID_SESSION_DATA', 'Path traversal terdeteksi saat staging.');
        }
        await fs.promises.writeFile(dst, keyContent, 'utf8');
      })
    );
    await yieldEventLoop();
  }

  const now = Date.now();
  const meta = {
    schemaVersion: 2,
    namespace: params.botId === 'default' ? 'default' : params.botId,
    registered: true,
    meIdMasked: params.session.meIdMasked,
    credsSha256: crypto.createHash('sha256').update(params.session.credsJson, 'utf8').digest('hex'),
    keysFilesCount: keyEntries.length,
    savedAtMs: now,
    backupUpdatedAtMs: now,
    lastValidatedAtMs: now,
  };
  atomicWriteFileWithFsync(path.join(botStageDir, 'session-meta.json'), JSON.stringify(meta, null, 2));

  // Verify staged creds.json before committing to target dir
  const check = parseAuthCredsJson(await fs.promises.readFile(path.join(botStageDir, 'creds.json'), 'utf8'));
  if (!check.valid || !check.registered) {
    throw new FullMigrationError(
      'INVALID_SESSION_DATA',
      `Verifikasi staging creds.json gagal untuk bot "${params.botId}".`
    );
  }
  return botStageDir;
}

export async function applyStagedSessionToTarget(
  stagedDir: string,
  targetSessionDir: string
): Promise<void> {
  const resolvedStaged = path.resolve(stagedDir);
  const resolvedTarget = path.resolve(targetSessionDir);
  await fs.promises.mkdir(path.dirname(resolvedTarget), { recursive: true });

  // Fast O(1) atomic directory swap when source and target share the same filesystem.
  const oldBackupDir = `${resolvedTarget}._mig_old_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
  let movedOldToBackup = false;
  try {
    if (fs.existsSync(resolvedTarget)) {
      await fs.promises.rename(resolvedTarget, oldBackupDir);
      movedOldToBackup = true;
    }
    await fs.promises.rename(resolvedStaged, resolvedTarget);
    if (movedOldToBackup) {
      await fs.promises.rm(oldBackupDir, { recursive: true, force: true }).catch(() => undefined);
    }
    return;
  } catch {
    if (movedOldToBackup && !fs.existsSync(resolvedTarget) && fs.existsSync(oldBackupDir)) {
      await fs.promises.rename(oldBackupDir, resolvedTarget).catch(() => undefined);
    }
  }

  // Fallback for cross-device / Windows handle locks: async batched copy without blocking event loop.
  await fs.promises.mkdir(resolvedTarget, { recursive: true });
  const existingEntries = await fs.promises.readdir(resolvedTarget, { withFileTypes: true });
  const toDelete = existingEntries.filter(
    (entry) =>
      entry.isFile() &&
      !entry.isSymbolicLink() &&
      (entry.name === 'creds.json' ||
        entry.name === 'creds.json.bak' ||
        entry.name === 'session-meta.json' ||
        isAllowedBaileysSessionFile(entry.name))
  );
  const BATCH_SIZE = 64;
  for (let i = 0; i < toDelete.length; i += BATCH_SIZE) {
    const batch = toDelete.slice(i, i + BATCH_SIZE);
    await Promise.all(batch.map((entry) => fs.promises.unlink(path.join(resolvedTarget, entry.name))));
    await yieldEventLoop();
  }

  const stagedEntries = (await fs.promises.readdir(resolvedStaged, { withFileTypes: true })).filter(
    (entry) => entry.isFile() && !entry.isSymbolicLink()
  );
  for (let i = 0; i < stagedEntries.length; i += BATCH_SIZE) {
    const batch = stagedEntries.slice(i, i + BATCH_SIZE);
    await Promise.all(
      batch.map(async (entry) => {
        const content = await fs.promises.readFile(path.join(resolvedStaged, entry.name), 'utf8');
        await fs.promises.writeFile(path.join(resolvedTarget, entry.name), content, 'utf8');
      })
    );
    await yieldEventLoop();
  }
}

export async function verifyRestoredSessionOnDisk(
  targetSessionDir: string,
  expectedKeyFilesCount: number
): Promise<boolean> {
  const resolvedTarget = path.resolve(targetSessionDir);
  const credsPath = path.join(resolvedTarget, 'creds.json');
  if (!fs.existsSync(credsPath)) return false;
  const credsRaw = await fs.promises.readFile(credsPath, 'utf8');
  const parsed = parseAuthCredsJson(credsRaw);
  if (!parsed.valid || !parsed.registered) return false;
  if (expectedKeyFilesCount <= 0) return true;
  const entries = await fs.promises.readdir(resolvedTarget, { withFileTypes: true });
  const keyCount = entries.filter(
    (e) => e.isFile() && !e.isSymbolicLink() && isAllowedBaileysSessionFile(e.name)
  ).length;
  return keyCount >= expectedKeyFilesCount;
}

export function buildFeatureNextState(
  currentState: ConfigMigrationState,
  incomingFeatureState: ConfigMigrationPayload
): ConfigMigrationState {
  const { nextState } = applyConfigMigration({
    envelopeOrPayload: incomingFeatureState,
    currentState,
    conflictStrategy: 'REPLACE_ALL',
  });
  return nextState;
}
