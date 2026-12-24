import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { atomicWriteFileWithFsync, parseAuthCredsJson } from './connectionResilience.ts';
import { maskPhoneNumber, normalizePhoneDigits } from './logger.ts';

export const SESSION_TRANSFER_FORMAT = 'CUYARA_CORE_WA_SESSION_TRANSFER_V1' as const;
export const SESSION_TRANSFER_AAD = 'com.cuyara.core:wa-session-transfer:v1' as const;
export const SESSION_TRANSFER_SCHEMA_VERSION = 1 as const;
const MIN_PASSPHRASE_LENGTH = 8;
const MAX_PASSPHRASE_LENGTH = 128;
const MAX_KEY_FILE_BYTES = 2 * 1024 * 1024;
const MAX_TOTAL_SESSION_BYTES = 16 * 1024 * 1024;

export type SessionTransferErrorCode =
  | 'CONFIRMATION_REQUIRED'
  | 'INVALID_PASSPHRASE'
  | 'NO_ACTIVE_SESSION'
  | 'UNSUPPORTED_FORMAT'
  | 'CORRUPT_FILE'
  | 'WRONG_PASSPHRASE'
  | 'INVALID_SESSION_DATA'
  | 'APPLY_FAILED';

export class SessionTransferError extends Error {
  readonly code: SessionTransferErrorCode;

  constructor(code: SessionTransferErrorCode, message: string) {
    super(message);
    this.name = 'SessionTransferError';
    this.code = code;
  }
}

export interface EncryptedWhatsAppSessionEnvelope {
  format: typeof SESSION_TRANSFER_FORMAT;
  schemaVersion: typeof SESSION_TRANSFER_SCHEMA_VERSION;
  algorithm: 'aes-256-gcm';
  kdf: 'scrypt';
  aad: typeof SESSION_TRANSFER_AAD;
  sourceProduct: string;
  targetPackage: 'com.cuyara.core';
  createdAtIso: string;
  includesWhatsAppSession: true;
  excludesKeystoreMasterKeys: true;
  excludesAppCredentials: true;
  meIdMasked: string | null;
  keyFilesCount: number;
  saltB64: string;
  ivB64: string;
  authTagB64: string;
  ciphertextB64: string;
}

interface DecryptedSessionTransferPayload {
  schemaVersion: number;
  sourceProduct: string;
  exportedAtMs: number;
  meIdMasked: string | null;
  credsJson: string;
  keyFiles: Record<string, string>;
}

export interface WhatsAppSessionTransferExportResult {
  fileName: string;
  envelope: EncryptedWhatsAppSessionEnvelope;
  meIdMasked: string | null;
  keyFilesCount: number;
  warnings: string[];
}

export interface WhatsAppSessionTransferImportResult {
  imported: true;
  meIdMasked: string | null;
  appliedFilesCount: number;
  oldSessionPreservedWarning: string;
  protocolLimitations: string[];
  requiresReconnect: boolean;
}

const SAFE_KEY_FILENAME_REGEX = /^[a-zA-Z0-9._@+=-]+\.json$/;

const PROTOCOL_LIMITATIONS = [
  'Kunci Android Keystore perangkat asal tidak pernah disalin karena terikat ke hardware masing-masing HP.',
  'Sesi di perangkat lama tidak dihapus otomatis. Jangan jalankan dua perangkat dengan sesi Signal identik secara bersamaan agar WhatsApp tidak menolak/logged out.',
  'Protokol WhatsApp tetap dapat menolak transfer sesi lintas perangkat jika session epoch atau pairing token sudah kedaluwarsa di server WhatsApp; jika ditolak, lakukan pairing ulang via QR atau Pairing Code.',
];

function maskMeId(rawMeId: string | null | undefined): string | null {
  if (!rawMeId) return null;
  const digits = normalizePhoneDigits(rawMeId.split(':')[0] ?? rawMeId.split('@')[0] ?? '');
  if (!digits) return 'masked';
  return maskPhoneNumber(digits, true);
}

function isAllowedSignalKeyFilename(name: string): boolean {
  if (!name || name === 'creds.json' || name === 'session-meta.json') return false;
  if (name.startsWith('.') || name.includes('..') || name.includes('/') || name.includes('\\')) return false;
  if (/keystore|master|lock|corrupt|\.bak$/i.test(name)) return false;
  return SAFE_KEY_FILENAME_REGEX.test(name);
}

function decodeStrictBase64(raw: unknown, fieldName: string): Buffer {
  if (typeof raw !== 'string') {
    throw new SessionTransferError(
      'CORRUPT_FILE',
      `Header kriptografi sesi "${fieldName}" hilang atau tidak valid.`
    );
  }
  const normalized = raw.replace(/\s+/g, '');
  if (!normalized || normalized.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(normalized)) {
    throw new SessionTransferError(
      'CORRUPT_FILE',
      `Data Base64 "${fieldName}" pada berkas transfer sesi rusak.`
    );
  }
  return Buffer.from(normalized, 'base64');
}

function parseEnvelopeInput(input: unknown): Record<string, unknown> {
  let candidate: unknown = input;
  if (typeof candidate === 'string') {
    const cleaned = candidate.replace(/^\uFEFF/, '').trim();
    if (!cleaned) {
      throw new SessionTransferError('CORRUPT_FILE', 'Berkas transfer sesi kosong.');
    }
    try {
      candidate = JSON.parse(cleaned);
    } catch {
      throw new SessionTransferError('CORRUPT_FILE', 'Berkas transfer sesi bukan JSON yang valid.');
    }
  }
  if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) {
    throw new SessionTransferError('CORRUPT_FILE', 'Struktur berkas transfer sesi tidak valid.');
  }
  const obj = candidate as Record<string, unknown>;
  if (obj.envelope && typeof obj.envelope === 'object' && !Array.isArray(obj.envelope)) {
    return obj.envelope as Record<string, unknown>;
  }
  return obj;
}

export function exportEncryptedWhatsAppSession(params: {
  sessionDir: string;
  passphrase: string;
  ownerConfirmedTransfer: boolean;
  sourceProduct?: string;
}): WhatsAppSessionTransferExportResult {
  if (params.ownerConfirmedTransfer !== true) {
    throw new SessionTransferError(
      'CONFIRMATION_REQUIRED',
      'Konfirmasi eksplisit pemilik wajib dicentang sebelum mengekspor sesi WhatsApp.'
    );
  }
  const secret = String(params.passphrase ?? '');
  if (secret.length < MIN_PASSPHRASE_LENGTH || secret.length > MAX_PASSPHRASE_LENGTH) {
    throw new SessionTransferError(
      'INVALID_PASSPHRASE',
      `Passphrase transfer sesi wajib ${MIN_PASSPHRASE_LENGTH}-${MAX_PASSPHRASE_LENGTH} karakter.`
    );
  }

  const resolvedDir = path.resolve(params.sessionDir);
  const credsPath = path.join(resolvedDir, 'creds.json');
  if (!fs.existsSync(credsPath)) {
    throw new SessionTransferError(
      'NO_ACTIVE_SESSION',
      'Belum ada sesi WhatsApp terdaftar untuk diekspor.'
    );
  }

  const credsRaw = fs.readFileSync(credsPath, 'utf8');
  const parsedCreds = parseAuthCredsJson(credsRaw);
  if (!parsedCreds.valid || !parsedCreds.registered) {
    throw new SessionTransferError(
      'NO_ACTIVE_SESSION',
      'Sesi WhatsApp belum terdaftar penuh (registered). Selesaikan pairing terlebih dahulu.'
    );
  }

  const keyFiles: Record<string, string> = {};
  let totalBytes = Buffer.byteLength(credsRaw, 'utf8');
  const entries = fs.readdirSync(resolvedDir, { withFileTypes: true });
  for (const entry of entries) {
    if (!entry.isFile() || entry.isSymbolicLink()) continue;
    if (!isAllowedSignalKeyFilename(entry.name)) continue;
    const filePath = path.join(resolvedDir, entry.name);
    const stat = fs.statSync(filePath);
    if (stat.size > MAX_KEY_FILE_BYTES) continue;
    totalBytes += stat.size;
    if (totalBytes > MAX_TOTAL_SESSION_BYTES) {
      throw new SessionTransferError(
        'APPLY_FAILED',
        'Ukuran total kunci sesi melebihi batas aman transfer (16 MB).'
      );
    }
    keyFiles[entry.name] = fs.readFileSync(filePath, 'utf8');
  }

  const meIdMasked = maskMeId(parsedCreds.meId);
  const payload: DecryptedSessionTransferPayload = {
    schemaVersion: SESSION_TRANSFER_SCHEMA_VERSION,
    sourceProduct: params.sourceProduct?.trim() || 'WA AGENT',
    exportedAtMs: Date.now(),
    meIdMasked,
    credsJson: credsRaw,
    keyFiles,
  };

  const salt = crypto.randomBytes(16);
  const iv = crypto.randomBytes(12);
  const key = crypto.scryptSync(secret, salt, 32, { N: 16384, r: 8, p: 1 });
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  cipher.setAAD(Buffer.from(SESSION_TRANSFER_AAD, 'utf8'));

  const plaintext = Buffer.from(JSON.stringify(payload), 'utf8');
  const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const authTag = cipher.getAuthTag();

  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const keyFilesCount = Object.keys(keyFiles).length;
  const envelope: EncryptedWhatsAppSessionEnvelope = {
    format: SESSION_TRANSFER_FORMAT,
    schemaVersion: SESSION_TRANSFER_SCHEMA_VERSION,
    algorithm: 'aes-256-gcm',
    kdf: 'scrypt',
    aad: SESSION_TRANSFER_AAD,
    sourceProduct: payload.sourceProduct,
    targetPackage: 'com.cuyara.core',
    createdAtIso: new Date().toISOString(),
    includesWhatsAppSession: true,
    excludesKeystoreMasterKeys: true,
    excludesAppCredentials: true,
    meIdMasked,
    keyFilesCount,
    saltB64: salt.toString('base64'),
    ivB64: iv.toString('base64'),
    authTagB64: authTag.toString('base64'),
    ciphertextB64: ciphertext.toString('base64'),
  };

  return {
    fileName: `cuyara-core-session-${stamp}.cuyara.session.enc`,
    envelope,
    meIdMasked,
    keyFilesCount,
    warnings: PROTOCOL_LIMITATIONS,
  };
}

export function verifyEncryptedWhatsAppSession(params: {
  envelopeOrRaw: unknown;
  passphrase: string;
  ownerConfirmedTransfer: boolean;
}): {
  credsJson: string;
  parsedCreds: { valid: boolean; registered: boolean; meId: string | null };
  incomingKeyFiles: Array<[string, string]>;
  meIdMasked: string | null;
} {
  if (params.ownerConfirmedTransfer !== true) {
    throw new SessionTransferError(
      'CONFIRMATION_REQUIRED',
      'Konfirmasi eksplisit pemilik wajib dicentang sebelum mengimpor sesi WhatsApp.'
    );
  }
  const secret = String(params.passphrase ?? '');
  if (secret.length < MIN_PASSPHRASE_LENGTH || secret.length > MAX_PASSPHRASE_LENGTH) {
    throw new SessionTransferError(
      'INVALID_PASSPHRASE',
      `Passphrase transfer sesi wajib ${MIN_PASSPHRASE_LENGTH}-${MAX_PASSPHRASE_LENGTH} karakter.`
    );
  }

  const raw = parseEnvelopeInput(params.envelopeOrRaw);
  if (raw.format !== SESSION_TRANSFER_FORMAT) {
    if (raw.format === 'CUYARA_CORE_CONFIG_MIGRATION_V1' || raw.format === 'CUYARA_ENC_BACKUP_V1') {
      throw new SessionTransferError(
        'UNSUPPORTED_FORMAT',
        'Berkas ini adalah bundel migrasi konfigurasi (.cuyara.mig.enc), bukan bundel transfer sesi WhatsApp (.cuyara.session.enc).'
      );
    }
    throw new SessionTransferError(
      'UNSUPPORTED_FORMAT',
      `Format berkas transfer sesi "${String(raw.format ?? 'tidak dikenal')}" tidak didukung.`
    );
  }
  if (
    raw.schemaVersion !== undefined &&
    (typeof raw.schemaVersion !== 'number' ||
      !Number.isInteger(raw.schemaVersion) ||
      raw.schemaVersion < 1 ||
      raw.schemaVersion > SESSION_TRANSFER_SCHEMA_VERSION)
  ) {
    throw new SessionTransferError(
      'UNSUPPORTED_FORMAT',
      `Versi schema transfer sesi (${String(raw.schemaVersion)}) tidak didukung.`
    );
  }
  if (raw.algorithm !== 'aes-256-gcm' || raw.kdf !== 'scrypt') {
    throw new SessionTransferError(
      'UNSUPPORTED_FORMAT',
      'Algoritma kriptografi transfer sesi tidak didukung.'
    );
  }

  const salt = decodeStrictBase64(raw.saltB64, 'saltB64');
  const iv = decodeStrictBase64(raw.ivB64, 'ivB64');
  const authTag = decodeStrictBase64(raw.authTagB64, 'authTagB64');
  const ciphertext = decodeStrictBase64(raw.ciphertextB64, 'ciphertextB64');
  if (salt.length !== 16 || iv.length !== 12 || authTag.length !== 16 || ciphertext.length === 0) {
    throw new SessionTransferError('CORRUPT_FILE', 'Struktur kriptografi berkas transfer sesi korup.');
  }

  let decryptedUtf8 = '';
  try {
    const key = crypto.scryptSync(secret, salt, 32, { N: 16384, r: 8, p: 1 });
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAAD(Buffer.from(typeof raw.aad === 'string' && raw.aad ? raw.aad : SESSION_TRANSFER_AAD, 'utf8'));
    decipher.setAuthTag(authTag);
    const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
    decryptedUtf8 = decrypted.toString('utf8');
  } catch {
    throw new SessionTransferError(
      'WRONG_PASSPHRASE',
      'Gagal mendekripsi bundel transfer sesi. Passphrase salah atau berkas berubah.'
    );
  }

  let payload: Partial<DecryptedSessionTransferPayload>;
  try {
    payload = JSON.parse(decryptedUtf8) as Partial<DecryptedSessionTransferPayload>;
  } catch {
    throw new SessionTransferError('CORRUPT_FILE', 'Isi bundel transfer sesi korup.');
  }

  if (!payload || typeof payload !== 'object' || typeof payload.credsJson !== 'string') {
    throw new SessionTransferError('INVALID_SESSION_DATA', 'Bundel sesi tidak berisi creds.json yang sah.');
  }

  const parsedCreds = parseAuthCredsJson(payload.credsJson);
  if (!parsedCreds.valid || !parsedCreds.registered) {
    throw new SessionTransferError(
      'INVALID_SESSION_DATA',
      'Kredensial WhatsApp di dalam bundel tidak valid atau belum terdaftar.'
    );
  }

  const incomingKeyFiles: Array<[string, string]> = [];
  if (payload.keyFiles && typeof payload.keyFiles === 'object' && !Array.isArray(payload.keyFiles)) {
    for (const [name, content] of Object.entries(payload.keyFiles)) {
      if (!isAllowedSignalKeyFilename(name) || typeof content !== 'string') {
        throw new SessionTransferError(
          'INVALID_SESSION_DATA',
          `Nama berkas kunci sesi "${name}" tidak valid atau ditolak demi keamanan.`
        );
      }
      incomingKeyFiles.push([name, content]);
    }
  }

  return {
    credsJson: payload.credsJson,
    parsedCreds,
    incomingKeyFiles,
    meIdMasked: maskMeId(parsedCreds.meId) || payload.meIdMasked || null,
  };
}

export function importEncryptedWhatsAppSession(params: {
  sessionDir: string;
  envelopeOrRaw: unknown;
  passphrase: string;
  ownerConfirmedTransfer: boolean;
  simulateWriteFailureForTest?: boolean;
}): WhatsAppSessionTransferImportResult {
  const verified = verifyEncryptedWhatsAppSession({
    envelopeOrRaw: params.envelopeOrRaw,
    passphrase: params.passphrase,
    ownerConfirmedTransfer: params.ownerConfirmedTransfer,
  });
  const { credsJson, incomingKeyFiles, meIdMasked } = verified;

  const resolvedDir = path.resolve(params.sessionDir);
  fs.mkdirSync(resolvedDir, { recursive: true });

  // Snapshot existing session files for atomic rollback if apply fails
  const previousFiles = new Map<string, string>();
  for (const entry of fs.readdirSync(resolvedDir, { withFileTypes: true })) {
    if (!entry.isFile() || entry.isSymbolicLink()) continue;
    if (entry.name.endsWith('.json') || entry.name === 'creds.json.bak') {
      previousFiles.set(entry.name, fs.readFileSync(path.join(resolvedDir, entry.name), 'utf8'));
    }
  }

  try {
    // Remove only old Signal key json files before writing incoming session keys
    for (const name of previousFiles.keys()) {
      if (name === 'creds.json' || name === 'creds.json.bak' || name === 'session-meta.json' || isAllowedSignalKeyFilename(name)) {
        const target = path.join(resolvedDir, name);
        if (fs.existsSync(target)) fs.unlinkSync(target);
      }
    }

    atomicWriteFileWithFsync(path.join(resolvedDir, 'creds.json'), credsJson);
    atomicWriteFileWithFsync(path.join(resolvedDir, 'creds.json.bak'), credsJson);

    for (const [keyName, keyContent] of incomingKeyFiles) {
      if (params.simulateWriteFailureForTest) {
        throw new Error('Simulated disk write failure during session transfer');
      }
      const dst = path.resolve(resolvedDir, keyName);
      if (!dst.startsWith(`${resolvedDir}${path.sep}`)) {
        throw new SessionTransferError('INVALID_SESSION_DATA', 'Path traversal terdeteksi pada kunci sesi.');
      }
      atomicWriteFileWithFsync(dst, keyContent);
    }

    if (params.simulateWriteFailureForTest) {
      throw new Error('Simulated disk write failure during session transfer');
    }

    const now = Date.now();
    const meta = {
      schemaVersion: 2,
      namespace: 'transferred',
      registered: true,
      meIdMasked,
      credsSha256: crypto.createHash('sha256').update(credsJson, 'utf8').digest('hex'),
      keysFilesCount: incomingKeyFiles.length,
      savedAtMs: now,
      backupUpdatedAtMs: now,
      lastValidatedAtMs: now,
    };
    atomicWriteFileWithFsync(path.join(resolvedDir, 'session-meta.json'), JSON.stringify(meta, null, 2));

    return {
      imported: true,
      meIdMasked,
      appliedFilesCount: 1 + incomingKeyFiles.length,
      oldSessionPreservedWarning:
        'Sesi di perangkat lama TIDAK dihapus otomatis. Nonaktifkan bot pada perangkat lama sebelum menyambungkan sesi ini untuk menghindari bentrok.',
      protocolLimitations: PROTOCOL_LIMITATIONS,
      requiresReconnect: true,
    };
  } catch (err) {
    // Rollback directory state on failure
    try {
      for (const entry of fs.readdirSync(resolvedDir, { withFileTypes: true })) {
        if (!entry.isFile() || entry.isSymbolicLink()) continue;
        if (entry.name.endsWith('.json') || entry.name === 'creds.json.bak') {
          fs.unlinkSync(path.join(resolvedDir, entry.name));
        }
      }
      for (const [prevName, prevContent] of previousFiles.entries()) {
        atomicWriteFileWithFsync(path.join(resolvedDir, prevName), prevContent);
      }
    } catch {
      // Best-effort rollback
    }
    if (err instanceof SessionTransferError) throw err;
    throw new SessionTransferError(
      'APPLY_FAILED',
      err instanceof Error
        ? `Gagal menerapkan sesi WhatsApp (perubahan di-rollback): ${err.message}`
        : 'Gagal menerapkan sesi WhatsApp (perubahan di-rollback).'
    );
  }
}
