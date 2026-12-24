import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { resolveSafeSubpath } from './configManager.ts';

const MASTER_KEY_FILE = '.cuyara_master.key';

export type SecretCryptoStorageMode =
  | 'ANDROID_KEYSTORE'
  | 'ENV_SECRET'
  | 'LOCAL_KEY_FILE'
  | 'KEYSTORE_FAILED';

export type SecretCryptoErrorCode =
  | 'NONE'
  | 'KEYSTORE_UNAVAILABLE'
  | 'KEY_PERMANENTLY_INVALIDATED'
  | 'WRAPPED_KEY_CORRUPTED'
  | 'DECRYPT_FAILED'
  | 'IO_ERROR'
  | 'INVALID_KEYSTORE_KEY_FORMAT'
  | 'KEYSTORE_MASTER_KEY_MISSING'
  | 'LOCAL_KEY_FILE_CORRUPTED';

export interface SecretCryptoDiagnostics {
  storageMode: SecretCryptoStorageMode;
  available: boolean;
  keystoreBacked: boolean;
  plaintextFallbackWarning: boolean;
  errorCode: SecretCryptoErrorCode;
  diagnostic: string | null;
  warning: string | null;
}

export class SecretCryptoUnavailableError extends Error {
  readonly code: SecretCryptoErrorCode;
  readonly storageMode: SecretCryptoStorageMode;
  readonly httpStatus = 503;

  constructor(
    message: string,
    code: SecretCryptoErrorCode = 'KEYSTORE_UNAVAILABLE',
    storageMode: SecretCryptoStorageMode = 'KEYSTORE_FAILED'
  ) {
    super(message);
    this.name = 'SecretCryptoUnavailableError';
    this.code = code;
    this.storageMode = storageMode;
  }
}

function normalizeErrorCode(raw: string | undefined, fallback: SecretCryptoErrorCode): SecretCryptoErrorCode {
  const clean = String(raw ?? '').trim().toUpperCase();
  const allowed: SecretCryptoErrorCode[] = [
    'NONE',
    'KEYSTORE_UNAVAILABLE',
    'KEY_PERMANENTLY_INVALIDATED',
    'WRAPPED_KEY_CORRUPTED',
    'DECRYPT_FAILED',
    'IO_ERROR',
    'INVALID_KEYSTORE_KEY_FORMAT',
    'KEYSTORE_MASTER_KEY_MISSING',
    'LOCAL_KEY_FILE_CORRUPTED',
  ];
  return allowed.includes(clean as SecretCryptoErrorCode)
    ? (clean as SecretCryptoErrorCode)
    : fallback;
}

function sanitizeDiagnosticMessage(raw: string | undefined, fallback: string): string {
  const cleaned = String(raw ?? '')
    .trim()
    .replace(/(?:bearer|pin|password|secret|token|apikey|api_key|key)\s*[:=]\s*\S+/gi, '[REDACTED]')
    .replace(/\s+/g, ' ');
  return cleaned ? cleaned.slice(0, 240) : fallback;
}

function isStrictBase64Key32(raw: string): Buffer | null {
  const clean = String(raw ?? '').trim();
  if (!clean || !/^[A-Za-z0-9+/]+={0,2}$/.test(clean) || clean.length % 4 !== 0) {
    return null;
  }
  try {
    const decoded = Buffer.from(clean, 'base64');
    return decoded.length === 32 ? decoded : null;
  } catch {
    return null;
  }
}

export class SecretCrypto {
  private readonly keyBuffer: Buffer | null;
  private readonly storageMode: SecretCryptoStorageMode;
  private readonly available: boolean;
  private readonly errorCode: SecretCryptoErrorCode;
  private readonly diagnostic: string | null;
  private readonly warning: string | null;

  constructor(storageRootDir: string) {
    const resolvedRoot = path.resolve(storageRootDir);
    fs.mkdirSync(resolvedRoot, { recursive: true });

    const strictKeystore =
      process.env.CUYARA_STRICT_KEYSTORE === '1' ||
      process.env.CUYARA_STRICT_KEYSTORE === 'true';
    const keystoreStatus = String(process.env.CUYARA_KEYSTORE_STATUS || '').trim().toUpperCase();
    const envErrorCode = process.env.CUYARA_KEYSTORE_ERROR_CODE;
    const envDiagnostic = process.env.CUYARA_KEYSTORE_DIAGNOSTIC;
    const keystoreB64 = (process.env.CUYARA_KEYSTORE_MASTER_KEY || '').trim();

    if (
      keystoreStatus.length > 0 &&
      !['OK', 'READY', 'NONE', 'DISABLED'].includes(keystoreStatus)
    ) {
      this.keyBuffer = null;
      this.storageMode = 'KEYSTORE_FAILED';
      this.available = false;
      this.errorCode = normalizeErrorCode(envErrorCode, 'KEYSTORE_UNAVAILABLE');
      this.diagnostic = sanitizeDiagnosticMessage(
        envDiagnostic,
        'Android Keystore gagal menyiapkan atau membuka master key aplikasi. Penyimpanan rahasia dinonaktifkan secara aman (tanpa fallback plaintext).'
      );
      this.warning = this.diagnostic;
      return;
    }

    if (keystoreB64.length > 0) {
      const decoded = isStrictBase64Key32(keystoreB64);
      if (decoded) {
        this.keyBuffer = decoded;
        this.storageMode = 'ANDROID_KEYSTORE';
        this.available = true;
        this.errorCode = 'NONE';
        this.diagnostic = null;
        this.warning = null;
        return;
      }
      this.keyBuffer = null;
      this.storageMode = 'KEYSTORE_FAILED';
      this.available = false;
      this.errorCode = 'INVALID_KEYSTORE_KEY_FORMAT';
      this.diagnostic =
        'Master key Android Keystore tidak valid (harus 32-byte base64). Fallback ke file plaintext diblokir.';
      this.warning = this.diagnostic;
      return;
    }

    if (strictKeystore) {
      this.keyBuffer = null;
      this.storageMode = 'KEYSTORE_FAILED';
      this.available = false;
      this.errorCode = normalizeErrorCode(envErrorCode, 'KEYSTORE_MASTER_KEY_MISSING');
      this.diagnostic = sanitizeDiagnosticMessage(
        envDiagnostic,
        'Mode strict Android Keystore aktif tetapi master key tidak tersedia. Operasi enkripsi diblokir demi keamanan.'
      );
      this.warning = this.diagnostic;
      return;
    }

    const envSecret = (process.env.CUYARA_SECRET_KEY || '').trim();
    if (envSecret.length > 0) {
      this.keyBuffer = crypto.scryptSync(envSecret, 'cuyara-core-secret-salt-v1', 32);
      this.storageMode = 'ENV_SECRET';
      this.available = true;
      this.errorCode = 'NONE';
      this.diagnostic = null;
      this.warning = null;
      return;
    }

    const keyFilePath = resolveSafeSubpath(resolvedRoot, MASTER_KEY_FILE);
    if (fs.existsSync(keyFilePath)) {
      try {
        const raw = fs.readFileSync(keyFilePath, 'utf8').trim();
        const decoded = isStrictBase64Key32(raw);
        if (decoded) {
          this.keyBuffer = decoded;
          this.storageMode = 'LOCAL_KEY_FILE';
          this.available = true;
          this.errorCode = 'NONE';
          this.diagnostic = null;
          this.warning =
            'Master key menggunakan file lokal (.cuyara_master.key) tanpa perlindungan hardware Android Keystore.';
          return;
        }
      } catch {
        // Handled below without overwriting existing file
      }
      this.keyBuffer = null;
      this.storageMode = 'KEYSTORE_FAILED';
      this.available = false;
      this.errorCode = 'LOCAL_KEY_FILE_CORRUPTED';
      this.diagnostic =
        'File master key lokal (.cuyara_master.key) rusak atau tidak dapat dibaca. File dipertahankan tanpa ditimpa agar data terenkripsi tetap aman.';
      this.warning = this.diagnostic;
      return;
    }

    const generated = crypto.randomBytes(32);
    const tmpPath = `${keyFilePath}.tmp`;
    fs.writeFileSync(tmpPath, generated.toString('base64'), { encoding: 'utf8', mode: 0o600 });
    fs.renameSync(tmpPath, keyFilePath);
    try {
      fs.chmodSync(keyFilePath, 0o600);
    } catch {
      // Ignore chmod issues on filesystems without POSIX permissions
    }
    this.keyBuffer = generated;
    this.storageMode = 'LOCAL_KEY_FILE';
    this.available = true;
    this.errorCode = 'NONE';
    this.diagnostic = null;
    this.warning =
      'Master key menggunakan file lokal (.cuyara_master.key) tanpa perlindungan hardware Android Keystore.';
  }

  getStorageMode(): SecretCryptoStorageMode {
    return this.storageMode;
  }

  isAvailable(): boolean {
    return this.available && this.keyBuffer !== null;
  }

  isKeystoreBacked(): boolean {
    return this.storageMode === 'ANDROID_KEYSTORE' && this.available && this.keyBuffer !== null;
  }

  getDiagnostics(): SecretCryptoDiagnostics {
    return {
      storageMode: this.storageMode,
      available: this.isAvailable(),
      keystoreBacked: this.isKeystoreBacked(),
      plaintextFallbackWarning: this.storageMode === 'LOCAL_KEY_FILE',
      errorCode: this.errorCode,
      diagnostic: this.diagnostic,
      warning: this.warning,
    };
  }

  assertAvailable(): Buffer {
    if (!this.available || !this.keyBuffer) {
      throw new SecretCryptoUnavailableError(
        this.diagnostic ||
          'Penyimpanan rahasia terenkripsi (Android Keystore) sedang tidak tersedia.',
        this.errorCode,
        this.storageMode
      );
    }
    return this.keyBuffer;
  }

  static decryptWithFallbackKeyFile(storageRootDir: string, payload: string): string | null {
    try {
      const keyFilePath = resolveSafeSubpath(path.resolve(storageRootDir), MASTER_KEY_FILE);
      if (!fs.existsSync(keyFilePath)) return null;
      const raw = fs.readFileSync(keyFilePath, 'utf8').trim();
      const decoded = isStrictBase64Key32(raw);
      if (!decoded) return null;
      const parts = String(payload ?? '').trim().split(':');
      if (parts.length !== 4 || parts[0] !== 'v1') return null;
      const iv = Buffer.from(parts[1], 'hex');
      const tag = Buffer.from(parts[2], 'hex');
      const ciphertext = Buffer.from(parts[3], 'hex');
      const decipher = crypto.createDecipheriv('aes-256-gcm', decoded, iv);
      decipher.setAuthTag(tag);
      const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
      return decrypted.toString('utf8');
    } catch {
      return null;
    }
  }

  encrypt(plainText: string): string {
    const key = this.assertAvailable();
    const clean = String(plainText ?? '');
    if (!clean) return '';
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
    const encrypted = Buffer.concat([cipher.update(clean, 'utf8'), cipher.final()]);
    const tag = cipher.getAuthTag();
    return `v1:${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`;
  }

  decrypt(payload: string): string {
    const key = this.assertAvailable();
    const clean = String(payload ?? '').trim();
    if (!clean) return '';
    const parts = clean.split(':');
    if (parts.length !== 4 || parts[0] !== 'v1') {
      throw new Error('Format secret terenkripsi tidak valid.');
    }
    const iv = Buffer.from(parts[1], 'hex');
    const tag = Buffer.from(parts[2], 'hex');
    const ciphertext = Buffer.from(parts[3], 'hex');
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(tag);
    const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
    return decrypted.toString('utf8');
  }

  static maskSecret(raw: string): string {
    const trimmed = String(raw ?? '').trim();
    if (!trimmed) return '';
    if (trimmed.length <= 8) return '••••••••';
    return `${trimmed.slice(0, 4)}••••${trimmed.slice(-4)}`;
  }
}
