import crypto from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { resolveSafeSubpath } from './configManager.ts';
import {
  SecretCrypto,
  SecretCryptoUnavailableError,
  type SecretCryptoDiagnostics,
  type SecretCryptoErrorCode,
  type SecretCryptoStorageMode,
} from './secretCrypto.ts';
import type {
  LanPairingChallengeInfo,
  LanPermissionScope,
  LanRemoteAuditEntry,
} from './types.ts';

const OWNER_LOCK_FILE = 'owner-lock.enc';
const OWNER_SESSION_KEY_FILE = 'owner-session-key.enc';
const OWNER_REVOKED_SESSIONS_FILE = 'owner-revoked-sessions.json';
const LAN_TOKENS_FILE = 'lan-dashboard-tokens.enc';
const RECOVERY_CODE_COUNT = 6;
const OWNER_SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours
const OWNER_REAUTH_TTL_MS = 10 * 60 * 1000; // 10 minutes
const WA_RECOVERY_OTP_TTL_MS = 5 * 60 * 1000; // 5 minutes
const DEFAULT_LAN_TOKEN_TTL_MIN = 120; // 2 hours
const MIN_LAN_TOKEN_TTL_MIN = 5;
const MAX_LAN_TOKEN_TTL_MIN = 24 * 60; // 24 hours
const DEFAULT_PAIRING_TTL_MIN = 10;

interface HashedRecoveryCode {
  id: string;
  salt: string;
  hash: string;
  usedAtMs: number | null;
}

interface PersistedWaRecoveryOtp {
  salt: string;
  hash: string;
  expiresAtMs: number;
  used: boolean;
}

interface StoredOwnerLockPayload {
  version: 1;
  displayName: string;
  pinSalt: string;
  pinHash: string;
  createdAtMs: number;
  updatedAtMs: number;
  pinChangedAtMs: number;
  recoveryCodes: HashedRecoveryCode[];
  waRecoveryOtp?: PersistedWaRecoveryOtp | null;
}

export interface LocalOwnerStatus {
  configured: boolean;
  locked: boolean;
  unlocked: boolean;
  reauthValid: boolean;
  reauthExpiresAtMs: number | null;
  displayName: string;
  remainingRecoveryCodes: number;
  failedAttempts: number;
  lockoutUntilMs: number | null;
  keystoreBacked: boolean;
  storageMode: SecretCryptoStorageMode;
  keystoreAvailable: boolean;
  keystoreErrorCode: SecretCryptoErrorCode;
  keystoreWarning: string | null;
  localModePromptSetup: boolean;
  whatsappRecoveryPending: boolean;
  lockFileUnreadable?: boolean;
  lockFileError?: string | null;
}

export interface StoredLanDashboardToken {
  id: string;
  label: string;
  tokenHash: string;
  tokenPreview: string;
  botId?: string;
  issuedByUserId?: string;
  scope?: LanPermissionScope;
  pairingId?: string;
  createdAtMs: number;
  expiresAtMs: number;
  revokedAtMs: number | null;
  lastUsedAtMs: number | null;
  lastIp: string | null;
}

export interface PublicLanDashboardToken {
  id: string;
  label: string;
  tokenPreview: string;
  botId?: string;
  issuedByUserId?: string;
  scope: LanPermissionScope;
  pairingId?: string;
  createdAtMs: number;
  expiresAtMs: number;
  revokedAtMs: number | null;
  lastUsedAtMs: number | null;
  lastIp: string | null;
  active: boolean;
  expired: boolean;
  revoked: boolean;
}

interface StoredLanTokensFile {
  version: 1;
  tokens: StoredLanDashboardToken[];
  pairings?: LanPairingChallengeInfo[];
}

export interface LanInterfaceInfo {
  name: string;
  address: string;
  priority: number;
}

export interface LanDashboardStatusSnapshot {
  running: boolean;
  port: number;
  primaryIp: string | null;
  lanIps: string[];
  primaryUrl: string | null;
  localUrl: string;
  activeTokenCount: number;
  tokens: PublicLanDashboardToken[];
  pairings: LanPairingChallengeInfo[];
  auditLogs: LanRemoteAuditEntry[];
  publicExposureBlocked: boolean;
  ownerLockConfigured: boolean;
}

export interface LanDashboardController {
  getStatus: () => LanDashboardStatusSnapshot;
  start: (preferredPort?: number) => Promise<LanDashboardStatusSnapshot>;
  stop: () => Promise<LanDashboardStatusSnapshot>;
  issueAccess: (options?: {
    label?: string;
    ttlMinutes?: number;
    botId?: string;
    issuedByUserId?: string;
    scope?: LanPermissionScope;
    pairingId?: string;
    autoStart?: boolean;
  }) => Promise<{
    token: string;
    record: PublicLanDashboardToken;
    url: string;
    localUrl: string;
    lanIps: string[];
    port: number;
    expiresAtMs: number;
  }>;
  revokeToken: (tokenId: string) => boolean;
  revokeAllTokens: () => number;
  verifyToken: (rawToken: string, clientIp?: string | null) => PublicLanDashboardToken | null;
  listPairings: () => LanPairingChallengeInfo[];
  createPairing: (options?: {
    deviceLabel?: string;
    scope?: LanPermissionScope;
    botId?: string;
    issuedByUserId?: string;
    ttlMinutes?: number;
    autoStart?: boolean;
  }) => Promise<{ pairing: LanPairingChallengeInfo; status: LanDashboardStatusSnapshot }>;
  claimPairing: (input: {
    pairingCode: string;
    clientIp?: string | null;
    deviceLabel?: string;
  }) => Promise<{
    token: string;
    record: PublicLanDashboardToken;
    pairing: LanPairingChallengeInfo;
    url: string;
    localUrl: string;
    lanIps: string[];
    port: number;
    expiresAtMs: number;
  }>;
  revokePairing: (pairingId: string) => boolean;
  checkRateLimit: (key: string, maxRequests?: number, windowMs?: number) => boolean;
  recordAudit: (entry: Omit<LanRemoteAuditEntry, 'id' | 'timestampMs'>) => void;
  listAuditLogs: (limit?: number) => LanRemoteAuditEntry[];
}

function timingSafeHexEqual(a: string, b: string): boolean {
  if (!a || !b) return false;
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function hashScrypt(secret: string, saltHex: string): string {
  return crypto.scryptSync(secret, saltHex, 64).toString('hex');
}

function sha256Hex(raw: string): string {
  return crypto.createHash('sha256').update(raw, 'utf8').digest('hex');
}

function normalizeRecoveryCode(raw: string): string {
  return String(raw ?? '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
}

function formatRecoveryCode(rawAlphaNum: string): string {
  const clean = rawAlphaNum.toUpperCase();
  return `CYR-${clean.slice(0, 4)}-${clean.slice(4, 8)}`;
}

function generateHumanSafeChars(length: number): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.randomBytes(length);
  let out = '';
  for (let i = 0; i < length; i += 1) {
    out += alphabet[bytes[i] % alphabet.length];
  }
  return out;
}

export function validateOwnerPinOrPassword(raw: unknown): string {
  const value = String(raw ?? '').trim();
  if (value.length < 6 || value.length > 64) {
    throw new Error('PIN atau kata sandi Owner harus 6 hingga 64 karakter.');
  }
  return value;
}

function normalizeIp(rawIp: string | undefined | null): string {
  const clean = String(rawIp ?? '').trim();
  if (!clean) return '';
  if (clean.startsWith('::ffff:')) {
    return clean.slice(7);
  }
  return clean;
}

export function isLoopbackIp(rawIp: string | undefined | null): boolean {
  const ip = normalizeIp(rawIp);
  return ip === '127.0.0.1' || ip === '::1' || ip === 'localhost';
}

/**
 * Hanya izinkan IP loopback dan RFC1918 private LAN (Wi-Fi/Ethernet/Hotspot lokal).
 * IP internet publik ditolak secara default.
 */
export function isPrivateLanIp(rawIp: string | undefined | null): boolean {
  const ip = normalizeIp(rawIp);
  if (!ip) return false;
  if (ip === '127.0.0.1' || ip === '::1') return true;

  // Strip optional IPv6 zone index (e.g. fe80::1%wlan0) safely before validation
  const zoneMatch = ip.match(/^([^%]+)%([A-Za-z0-9_.-]{1,32})$/);
  const cleanV6 = zoneMatch ? zoneMatch[1] : ip;
  const lower = cleanV6.toLowerCase();

  if (net.isIPv6(cleanV6)) {
    // Reject AWS IPv6 Instance Metadata Service (IMDSv2)
    if (lower === 'fd00:ec2::254') return false;
    // IPv6 Unique Local Address (fc00::/7) & Link-Local (fe80::/10)
    if (/^f[cd][0-9a-f]{2}:/.test(lower) || /^fe[89ab][0-9a-f]:/.test(lower)) {
      return true;
    }
    return false;
  }

  if (!net.isIPv4(ip)) return false;
  // Block cloud instance metadata / link-local IMDS addresses explicitly
  if (ip === '169.254.169.254' || ip === '169.254.169.253' || ip === '169.254.170.2') {
    return false;
  }

  const nums = ip.split('.').map((p) => Number(p));
  if (nums.length !== 4 || nums.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return false;
  }

  const [a, b] = nums;
  if (a === 10) return true; // 10.0.0.0/8
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
  if (a === 192 && b === 168) return true; // 192.168.0.0/16
  if (a === 127) return true; // 127.0.0.0/8
  if (a === 169 && b === 254) return true; // Link-local 169.254.0.0/16 (excluding IMDS above)
  return false;
}

export function detectLanIpv4Addresses(): LanInterfaceInfo[] {
  const ifaces = os.networkInterfaces();
  const candidates: LanInterfaceInfo[] = [];

  for (const [name, entries] of Object.entries(ifaces)) {
    if (!entries) continue;
    const lowerName = name.toLowerCase();
    // Skip obvious virtual/tunnel/container interfaces when real Wi-Fi/LAN exists
    const isVirtual =
      lowerName.startsWith('lo') ||
      lowerName.startsWith('tun') ||
      lowerName.startsWith('tap') ||
      lowerName.startsWith('wg') ||
      lowerName.startsWith('docker') ||
      lowerName.startsWith('br-') ||
      lowerName.startsWith('veth') ||
      lowerName.startsWith('rmnet') ||
      lowerName.startsWith('ccmni');

    const isWifiOrHotspot =
      lowerName.startsWith('wlan') ||
      lowerName.startsWith('swlan') ||
      lowerName.startsWith('ap') ||
      lowerName.startsWith('wifi') ||
      lowerName === 'en0';
    const isEthernet = lowerName.startsWith('eth') || lowerName.startsWith('en');

    for (const entry of entries) {
      if (!entry || entry.internal) continue;
      const family = String(entry.family);
      if (family !== 'IPv4' && family !== '4') continue;
      const addr = entry.address.trim();
      if (!addr || !isPrivateLanIp(addr) || addr.startsWith('127.') || addr.startsWith('169.254.')) {
        continue;
      }
      let priority = 50;
      if (isWifiOrHotspot) priority = 10;
      else if (isEthernet) priority = 20;
      else if (isVirtual) priority = 90;

      // Prefer 192.168.x.x slightly over 10.x/172.x on typical Wi-Fi/hotspot
      if (addr.startsWith('192.168.')) priority -= 2;

      candidates.push({ name, address: addr, priority });
    }
  }

  candidates.sort((a, b) => a.priority - b.priority || a.name.localeCompare(b.name));
  const seen = new Set<string>();
  return candidates.filter((c) => {
    if (seen.has(c.address)) return false;
    seen.add(c.address);
    return true;
  });
}

function toBase64Url(input: Buffer | string): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

function fromBase64Url(input: string): Buffer {
  const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
  const pad = normalized.length % 4 === 0 ? '' : '='.repeat(4 - (normalized.length % 4));
  return Buffer.from(`${normalized}${pad}`, 'base64');
}

interface SignedOwnerTokenClaims {
  sid: string;
  scope: 'owner_session' | 'owner_reauth';
  hid?: string;
  iat: number;
  exp: number;
  pv: number; // pinChangedAtMs version so PIN change revokes all previous tokens
}

export class LocalOwnerSecurityManager {
  private readonly storageRootDir: string;
  private readonly lockFilePath: string;
  private readonly signingKeyFilePath: string;
  private readonly revokedSidsFilePath: string;
  private readonly cryptoBox: SecretCrypto;
  private readonly signingKey: Buffer;
  private readonly revokedSids = new Map<string, number>();
  private state: StoredOwnerLockPayload | null = null;
  private lockFileUnreadable = false;
  private lockFileError: string | null = null;
  private failedAttempts = 0;
  private lockoutUntilMs: number | null = null;
  private recoveryFailedAttempts = 0;
  private recoveryLockoutUntilMs: number | null = null;
  private waRecoveryOtp: PersistedWaRecoveryOtp | null = null;
  private hostIdResolver: (() => string) | null = null;

  constructor(storageRootDir: string) {
    this.storageRootDir = path.resolve(storageRootDir);
    fs.mkdirSync(this.storageRootDir, { recursive: true });
    this.lockFilePath = resolveSafeSubpath(this.storageRootDir, OWNER_LOCK_FILE);
    this.signingKeyFilePath = resolveSafeSubpath(this.storageRootDir, OWNER_SESSION_KEY_FILE);
    this.revokedSidsFilePath = resolveSafeSubpath(
      this.storageRootDir,
      OWNER_REVOKED_SESSIONS_FILE
    );
    this.cryptoBox = new SecretCrypto(this.storageRootDir);
    this.signingKey = this.loadOrInitSigningKey();
    this.loadRevokedSids();
    this.state = this.loadState();
    if (this.state?.waRecoveryOtp && !this.state.waRecoveryOtp.used && Date.now() < this.state.waRecoveryOtp.expiresAtMs) {
      this.waRecoveryOtp = { ...this.state.waRecoveryOtp };
    }
  }

  setHostIdResolver(resolver: (() => string) | null): void {
    this.hostIdResolver = resolver;
  }

  private resolveHostId(): string {
    return String(this.hostIdResolver?.() ?? '').trim().toLowerCase();
  }

  private loadOrInitSigningKey(): Buffer {
    if (fs.existsSync(this.signingKeyFilePath) && this.cryptoBox.isAvailable()) {
      try {
        const encrypted = fs.readFileSync(this.signingKeyFilePath, 'utf8').trim();
        if (encrypted) {
          const hex = this.cryptoBox.decrypt(encrypted).trim();
          if (/^[a-f0-9]{64}$/i.test(hex)) {
            return Buffer.from(hex, 'hex');
          }
        }
      } catch {
        // Fall through to re-generate if corrupted
      }
    }
    const generated = crypto.randomBytes(32);
    if (this.cryptoBox.isAvailable()) {
      try {
        const encrypted = this.cryptoBox.encrypt(generated.toString('hex'));
        const tmp = `${this.signingKeyFilePath}.tmp`;
        fs.writeFileSync(tmp, encrypted, { encoding: 'utf8', mode: 0o600 });
        fs.renameSync(tmp, this.signingKeyFilePath);
      } catch {
        // Non-fatal fallback
      }
    }
    return generated;
  }

  private loadRevokedSids(): void {
    if (!fs.existsSync(this.revokedSidsFilePath)) return;
    try {
      const parsed = JSON.parse(fs.readFileSync(this.revokedSidsFilePath, 'utf8')) as {
        revoked?: Array<[string, number]>;
      };
      const now = Date.now();
      if (Array.isArray(parsed?.revoked)) {
        for (const entry of parsed.revoked) {
          if (
            Array.isArray(entry) &&
            typeof entry[0] === 'string' &&
            typeof entry[1] === 'number' &&
            entry[1] > now
          ) {
            this.revokedSids.set(entry[0], entry[1]);
          }
        }
      }
    } catch {
      // Ignore corrupted revocation file
    }
  }

  private saveRevokedSids(): void {
    const now = Date.now();
    for (const [sid, exp] of this.revokedSids.entries()) {
      if (exp <= now) this.revokedSids.delete(sid);
    }
    try {
      const entries = Array.from(this.revokedSids.entries()).slice(-2000);
      const tmp = `${this.revokedSidsFilePath}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify({ version: 1, revoked: entries }, null, 2), {
        encoding: 'utf8',
        mode: 0o600,
      });
      fs.renameSync(tmp, this.revokedSidsFilePath);
    } catch {
      // Non-fatal
    }
  }

  private parseDecryptedState(rawJson: string): StoredOwnerLockPayload | null {
    const parsed = JSON.parse(rawJson) as Partial<StoredOwnerLockPayload>;
    if (
      parsed.version === 1 &&
      typeof parsed.pinSalt === 'string' &&
      typeof parsed.pinHash === 'string' &&
      parsed.pinHash.length === 128
    ) {
      const waOtp =
        parsed.waRecoveryOtp &&
        typeof parsed.waRecoveryOtp.salt === 'string' &&
        typeof parsed.waRecoveryOtp.hash === 'string' &&
        typeof parsed.waRecoveryOtp.expiresAtMs === 'number'
          ? {
              salt: parsed.waRecoveryOtp.salt,
              hash: parsed.waRecoveryOtp.hash,
              expiresAtMs: parsed.waRecoveryOtp.expiresAtMs,
              used: Boolean(parsed.waRecoveryOtp.used),
            }
          : null;
      return {
        version: 1,
        displayName: typeof parsed.displayName === 'string' && parsed.displayName.trim()
          ? parsed.displayName.trim()
          : 'Owner CUYARA',
        pinSalt: parsed.pinSalt,
        pinHash: parsed.pinHash,
        createdAtMs: Number(parsed.createdAtMs) || Date.now(),
        updatedAtMs: Number(parsed.updatedAtMs) || Date.now(),
        pinChangedAtMs: Number(parsed.pinChangedAtMs) || Number(parsed.updatedAtMs) || Date.now(),
        recoveryCodes: Array.isArray(parsed.recoveryCodes) ? parsed.recoveryCodes : [],
        waRecoveryOtp: waOtp,
      };
    }
    return null;
  }

  private loadState(): StoredOwnerLockPayload | null {
    this.lockFileUnreadable = false;
    this.lockFileError = null;
    if (!fs.existsSync(this.lockFilePath)) return null;
    if (!this.cryptoBox.isAvailable()) {
      const diag = this.cryptoBox.getDiagnostics();
      this.lockFileUnreadable = true;
      this.lockFileError =
        diag.diagnostic ||
        'Android Keystore tidak tersedia sehingga berkas keamanan Owner lokal (owner-lock.enc) tidak dapat dibuka.';
      return null;
    }
    try {
      const encrypted = fs.readFileSync(this.lockFilePath, 'utf8').trim();
      if (!encrypted) return null;
      try {
        const rawJson = this.cryptoBox.decrypt(encrypted);
        const parsed = this.parseDecryptedState(rawJson);
        if (parsed) return parsed;
      } catch (err) {
        if (err instanceof SecretCryptoUnavailableError) {
          this.lockFileUnreadable = true;
          this.lockFileError = err.message;
          return null;
        }
        // Attempt non-destructive migration ONLY when hardware Android Keystore is genuinely active
        if (this.cryptoBox.isKeystoreBacked() && this.cryptoBox.isAvailable()) {
          const fallbackJson = SecretCrypto.decryptWithFallbackKeyFile(this.storageRootDir, encrypted);
          if (fallbackJson) {
            const migrated = this.parseDecryptedState(fallbackJson);
            if (migrated) {
              this.saveState(migrated);
              return migrated;
            }
          }
        }
      }
      this.lockFileUnreadable = true;
      this.lockFileError =
        'Berkas keamanan Owner lokal (owner-lock.enc) ada tetapi tidak dapat didekripsi dengan kunci saat ini. Data akun dan sesi WhatsApp tetap dipertahankan.';
      return null;
    } catch {
      this.lockFileUnreadable = true;
      this.lockFileError =
        'Gagal membaca berkas keamanan Owner lokal (owner-lock.enc).';
      return null;
    }
  }

  private saveState(next: StoredOwnerLockPayload): void {
    const encrypted = this.cryptoBox.encrypt(JSON.stringify(next));
    const tmp = `${this.lockFilePath}.tmp`;
    fs.writeFileSync(tmp, encrypted, { encoding: 'utf8', mode: 0o600 });
    fs.renameSync(tmp, this.lockFilePath);
    this.state = next;
    this.lockFileUnreadable = false;
    this.lockFileError = null;
  }

  private generateRecoverySet(): { plaintext: string[]; hashed: HashedRecoveryCode[] } {
    const plaintext: string[] = [];
    const hashed: HashedRecoveryCode[] = [];
    for (let i = 0; i < RECOVERY_CODE_COUNT; i += 1) {
      const raw = generateHumanSafeChars(8);
      const formatted = formatRecoveryCode(raw);
      const salt = crypto.randomBytes(16).toString('hex');
      const hash = hashScrypt(normalizeRecoveryCode(formatted), salt);
      plaintext.push(formatted);
      hashed.push({
        id: `rc_${i + 1}_${crypto.randomBytes(3).toString('hex')}`,
        salt,
        hash,
        usedAtMs: null,
      });
    }
    return { plaintext, hashed };
  }

  private signClaims(claims: SignedOwnerTokenClaims): string {
    const body = toBase64Url(JSON.stringify(claims));
    const sig = toBase64Url(
      crypto.createHmac('sha256', this.signingKey).update(body).digest()
    );
    return `cyl1.${body}.${sig}`;
  }

  private verifySignedToken(
    rawToken: string | undefined | null,
    expectedScope: 'owner_session' | 'owner_reauth'
  ): SignedOwnerTokenClaims | null {
    if (!this.state) return null;
    const token = String(rawToken ?? '').trim();
    if (!token || !token.startsWith('cyl1.')) return null;
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const [, body, sig] = parts;
    const expectedSig = toBase64Url(
      crypto.createHmac('sha256', this.signingKey).update(body).digest()
    );
    if (!timingSafeHexEqual(sig, expectedSig)) return null;

    try {
      const claims = JSON.parse(fromBase64Url(body).toString('utf8')) as SignedOwnerTokenClaims;
      if (claims.scope !== expectedScope) return null;
      const expectedHid = this.resolveHostId();
      if (expectedHid && claims.hid !== expectedHid) return null;
      if (typeof claims.exp !== 'number' || Date.now() >= claims.exp) return null;
      if (claims.pv !== this.state.pinChangedAtMs) return null;
      if (this.revokedSids.has(claims.sid)) return null;
      return claims;
    } catch {
      return null;
    }
  }

  private assertNotLockedOut(): void {
    if (this.lockoutUntilMs && Date.now() < this.lockoutUntilMs) {
      const waitSec = Math.max(1, Math.ceil((this.lockoutUntilMs - Date.now()) / 1000));
      throw new Error(
        `Terlalu banyak percobaan PIN salah. Coba lagi dalam ${waitSec} detik atau gunakan Kode Pemulihan.`
      );
    }
    if (this.lockoutUntilMs && Date.now() >= this.lockoutUntilMs) {
      this.lockoutUntilMs = null;
    }
  }

  private assertRecoveryNotLockedOut(): void {
    if (this.recoveryLockoutUntilMs && Date.now() < this.recoveryLockoutUntilMs) {
      const waitSec = Math.max(1, Math.ceil((this.recoveryLockoutUntilMs - Date.now()) / 1000));
      throw new Error(
        `Terlalu banyak percobaan kode pemulihan salah. Coba lagi dalam ${waitSec} detik.`
      );
    }
    if (this.recoveryLockoutUntilMs && Date.now() >= this.recoveryLockoutUntilMs) {
      this.recoveryLockoutUntilMs = null;
    }
  }

  private recordFailure(): void {
    this.failedAttempts += 1;
    if (this.failedAttempts >= 10) {
      this.lockoutUntilMs = Date.now() + 5 * 60 * 1000;
    } else if (this.failedAttempts >= 5) {
      this.lockoutUntilMs = Date.now() + 30 * 1000;
    }
  }

  private recordRecoveryFailure(): void {
    this.recoveryFailedAttempts += 1;
    if (this.recoveryFailedAttempts >= 10) {
      this.recoveryLockoutUntilMs = Date.now() + 5 * 60 * 1000;
    } else if (this.recoveryFailedAttempts >= 5) {
      this.recoveryLockoutUntilMs = Date.now() + 30 * 1000;
    }
  }

  private clearFailures(): void {
    this.failedAttempts = 0;
    this.lockoutUntilMs = null;
    this.recoveryFailedAttempts = 0;
    this.recoveryLockoutUntilMs = null;
  }

  private verifyPinInternal(pin: string): boolean {
    if (!this.state) return false;
    const candidateHash = hashScrypt(pin, this.state.pinSalt);
    return timingSafeHexEqual(candidateHash, this.state.pinHash);
  }

  private issueOwnerToken(): { token: string; expiresAtMs: number } {
    const now = Date.now();
    const exp = now + OWNER_SESSION_TTL_MS;
    const hid = this.resolveHostId();
    const claims: SignedOwnerTokenClaims = {
      sid: crypto.randomBytes(12).toString('hex'),
      scope: 'owner_session',
      ...(hid ? { hid } : {}),
      iat: now,
      exp,
      pv: this.state!.pinChangedAtMs,
    };
    return { token: this.signClaims(claims), expiresAtMs: exp };
  }

  private issueReauthToken(): { reauthToken: string; expiresAtMs: number } {
    const now = Date.now();
    const exp = now + OWNER_REAUTH_TTL_MS;
    const hid = this.resolveHostId();
    const claims: SignedOwnerTokenClaims = {
      sid: crypto.randomBytes(12).toString('hex'),
      scope: 'owner_reauth',
      ...(hid ? { hid } : {}),
      iat: now,
      exp,
      pv: this.state!.pinChangedAtMs,
    };
    return { reauthToken: this.signClaims(claims), expiresAtMs: exp };
  }

  isConfigured(): boolean {
    return Boolean(this.state);
  }

  isLockFileUnreadable(): boolean {
    return this.lockFileUnreadable;
  }

  isKeystoreBacked(): boolean {
    return this.cryptoBox.isKeystoreBacked();
  }

  getCryptoDiagnostics(): SecretCryptoDiagnostics {
    return this.cryptoBox.getDiagnostics();
  }

  shouldPromptFirstRunSetup(): boolean {
    if (!this.cryptoBox.isAvailable() || this.state || this.lockFileUnreadable || fs.existsSync(this.lockFilePath)) {
      return false;
    }
    return (
      process.env.CUYARA_LOCAL_OWNER_SECURITY === '1' ||
      process.env.CUYARA_ANDROID_LOCAL_RUNTIME === '1'
    );
  }

  isOwnerSessionValid(rawToken: string | undefined | null): boolean {
    return Boolean(this.verifySignedToken(rawToken, 'owner_session'));
  }

  verifyReauth(rawToken: string | undefined | null): { valid: boolean; expiresAtMs: number | null } {
    const claims = this.verifySignedToken(rawToken, 'owner_reauth');
    return claims ? { valid: true, expiresAtMs: claims.exp } : { valid: false, expiresAtMs: null };
  }

  revokeToken(rawToken: string | undefined | null): void {
    const claims =
      this.verifySignedToken(rawToken, 'owner_session') ??
      this.verifySignedToken(rawToken, 'owner_reauth');
    if (claims) {
      this.revokedSids.set(claims.sid, claims.exp);
      this.saveRevokedSids();
    }
  }

  getStatus(
    ownerToken?: string | null,
    reauthToken?: string | null
  ): LocalOwnerStatus {
    const configured = this.isConfigured();
    const cryptoDiag = this.cryptoBox.getDiagnostics();
    const unlocked = configured ? this.isOwnerSessionValid(ownerToken) : cryptoDiag.available;
    const reauth = configured ? this.verifyReauth(reauthToken) : { valid: false, expiresAtMs: null };
    const remainingRecoveryCodes = this.state
      ? this.state.recoveryCodes.filter((c) => c.usedAtMs === null).length
      : 0;
    const waPending = Boolean(
      this.waRecoveryOtp && !this.waRecoveryOtp.used && Date.now() < this.waRecoveryOtp.expiresAtMs
    );
    return {
      configured,
      locked: (configured || this.lockFileUnreadable || !cryptoDiag.available) && !unlocked,
      unlocked: !this.lockFileUnreadable && cryptoDiag.available && unlocked,
      reauthValid: reauth.valid,
      reauthExpiresAtMs: reauth.expiresAtMs,
      displayName: this.state?.displayName ?? 'Owner CUYARA',
      remainingRecoveryCodes,
      failedAttempts: this.failedAttempts,
      lockoutUntilMs:
        this.lockoutUntilMs && Date.now() < this.lockoutUntilMs ? this.lockoutUntilMs : null,
      keystoreBacked: cryptoDiag.keystoreBacked,
      storageMode: cryptoDiag.storageMode,
      keystoreAvailable: cryptoDiag.available,
      keystoreErrorCode: cryptoDiag.errorCode,
      keystoreWarning: cryptoDiag.warning,
      localModePromptSetup: this.shouldPromptFirstRunSetup(),
      whatsappRecoveryPending: waPending,
      lockFileUnreadable: this.lockFileUnreadable,
      lockFileError: this.lockFileError,
    };
  }

  setupOwner(input: { displayName?: string; pin: string }): {
    ownerToken: string;
    ownerExpiresAtMs: number;
    reauthToken: string;
    reauthExpiresAtMs: number;
    recoveryCodes: string[];
    displayName: string;
  } {
    this.cryptoBox.assertAvailable();
    if (this.state || this.lockFileUnreadable || fs.existsSync(this.lockFilePath)) {
      throw new Error(
        this.lockFileUnreadable
          ? 'Berkas keamanan Owner lokal (owner-lock.enc) ada tetapi tidak dapat didekripsi. Pendaftaran ulang ditolak demi menjaga data Owner yang tersimpan.'
          : 'Keamanan Owner lokal sudah terdaftar. Gunakan login PIN atau pemulihan.'
      );
    }
    const pin = validateOwnerPinOrPassword(input.pin);
    const displayName = String(input.displayName ?? '').trim().slice(0, 48) || 'Owner CUYARA';
    const pinSalt = crypto.randomBytes(16).toString('hex');
    const pinHash = hashScrypt(pin, pinSalt);
    const now = Date.now();
    const { plaintext, hashed } = this.generateRecoverySet();

    this.saveState({
      version: 1,
      displayName,
      pinSalt,
      pinHash,
      createdAtMs: now,
      updatedAtMs: now,
      pinChangedAtMs: now,
      recoveryCodes: hashed,
    });
    this.clearFailures();

    const session = this.issueOwnerToken();
    const reauth = this.issueReauthToken();
    return {
      ownerToken: session.token,
      ownerExpiresAtMs: session.expiresAtMs,
      reauthToken: reauth.reauthToken,
      reauthExpiresAtMs: reauth.expiresAtMs,
      recoveryCodes: plaintext,
      displayName,
    };
  }

  unlockOwner(pinRaw: string): {
    ownerToken: string;
    ownerExpiresAtMs: number;
    reauthToken: string;
    reauthExpiresAtMs: number;
    displayName: string;
  } {
    if (!this.state) {
      throw new Error('PIN Owner lokal belum diatur.');
    }
    this.assertNotLockedOut();
    const pin = String(pinRaw ?? '').trim();
    if (!pin || !this.verifyPinInternal(pin)) {
      this.recordFailure();
      throw new Error('PIN atau kata sandi Owner salah.');
    }
    this.clearFailures();
    const session = this.issueOwnerToken();
    const reauth = this.issueReauthToken();
    return {
      ownerToken: session.token,
      ownerExpiresAtMs: session.expiresAtMs,
      reauthToken: reauth.reauthToken,
      reauthExpiresAtMs: reauth.expiresAtMs,
      displayName: this.state.displayName,
    };
  }

  reauthOwner(pinRaw: string): {
    reauthToken: string;
    reauthExpiresAtMs: number;
  } {
    if (!this.state) {
      throw new Error('PIN Owner lokal belum diatur. Atur PIN Owner di perangkat host terlebih dahulu.');
    }
    this.assertNotLockedOut();
    const pin = String(pinRaw ?? '').trim();
    if (!pin || !this.verifyPinInternal(pin)) {
      this.recordFailure();
      throw new Error('PIN atau kata sandi Owner salah.');
    }
    this.clearFailures();
    const reauth = this.issueReauthToken();
    return {
      reauthToken: reauth.reauthToken,
      reauthExpiresAtMs: reauth.expiresAtMs,
    };
  }

  changeOwnerPin(input: { currentPin: string; newPin: string; displayName?: string }): {
    ownerToken: string;
    ownerExpiresAtMs: number;
    reauthToken: string;
    reauthExpiresAtMs: number;
    displayName: string;
  } {
    if (!this.state) {
      throw new Error('PIN Owner lokal belum diatur.');
    }
    this.assertNotLockedOut();
    const currentPin = String(input.currentPin ?? '').trim();
    if (!this.verifyPinInternal(currentPin)) {
      this.recordFailure();
      throw new Error('PIN atau kata sandi saat ini salah.');
    }
    const newPin = validateOwnerPinOrPassword(input.newPin);
    const now = Date.now();
    const pinSalt = crypto.randomBytes(16).toString('hex');
    const pinHash = hashScrypt(newPin, pinSalt);
    const displayName =
      typeof input.displayName === 'string' && input.displayName.trim()
        ? input.displayName.trim().slice(0, 48)
        : this.state.displayName;

    this.saveState({
      ...this.state,
      displayName,
      pinSalt,
      pinHash,
      updatedAtMs: now,
      pinChangedAtMs: now,
    });
    this.clearFailures();
    this.revokedSids.clear();
    this.saveRevokedSids();

    const session = this.issueOwnerToken();
    const reauth = this.issueReauthToken();
    return {
      ownerToken: session.token,
      ownerExpiresAtMs: session.expiresAtMs,
      reauthToken: reauth.reauthToken,
      reauthExpiresAtMs: reauth.expiresAtMs,
      displayName,
    };
  }

  regenerateRecoveryCodes(pinRaw: string): { recoveryCodes: string[] } {
    if (!this.state) {
      throw new Error('PIN Owner lokal belum diatur.');
    }
    this.assertNotLockedOut();
    if (!this.verifyPinInternal(String(pinRaw ?? '').trim())) {
      this.recordFailure();
      throw new Error('PIN atau kata sandi Owner salah.');
    }
    this.clearFailures();
    const { plaintext, hashed } = this.generateRecoverySet();
    this.saveState({
      ...this.state,
      updatedAtMs: Date.now(),
      recoveryCodes: hashed,
    });
    return { recoveryCodes: plaintext };
  }

  issueSessionForVerifiedPrimaryOwner(): {
    ownerToken: string;
    ownerExpiresAtMs: number;
  } | null {
    if (!this.state) return null;
    const session = this.issueOwnerToken();
    return {
      ownerToken: session.token,
      ownerExpiresAtMs: session.expiresAtMs,
    };
  }

  /**
   * Diterbitkan hanya melalui perintah WhatsApp owner-only (#pinreset).
   * Kode OTP ini hanya berlaku 5 menit dan HANYA dapat dipakai di perangkat host (127.0.0.1).
   * Disimpan terenkripsi di owner-lock.enc agar tidak hilang saat restart runtime singkat.
   */
  issueWhatsAppRecoveryOtp(): { code: string; expiresAtMs: number } {
    const raw = generateHumanSafeChars(8);
    const formatted = formatRecoveryCode(raw);
    const salt = crypto.randomBytes(16).toString('hex');
    const hash = hashScrypt(normalizeRecoveryCode(formatted), salt);
    const expiresAtMs = Date.now() + WA_RECOVERY_OTP_TTL_MS;
    const otp: PersistedWaRecoveryOtp = { salt, hash, expiresAtMs, used: false };
    this.waRecoveryOtp = otp;
    if (this.state) {
      this.saveState({
        ...this.state,
        updatedAtMs: Date.now(),
        waRecoveryOtp: otp,
      });
    }
    return { code: formatted, expiresAtMs };
  }

  verifyRecoveryCredentialOnly(input: {
    recoveryCode: string;
    isHostLoopback: boolean;
  }): {
    usedMethod: 'SAVED_RECOVERY_CODE' | 'WHATSAPP_OWNER_OTP';
    remainingRecoveryCodes: number;
  } {
    if (!this.state) {
      throw new Error('Keamanan Owner lokal (PIN/Kode Pemulihan) belum diatur.');
    }
    if (!input.isHostLoopback) {
      throw new Error(
        'Pemulihan akses hanya dapat dilakukan langsung dari HP host (127.0.0.1), bukan dari perangkat LAN lain.'
      );
    }
    this.assertRecoveryNotLockedOut();
    const normalized = normalizeRecoveryCode(input.recoveryCode);
    if (normalized.length < 8) {
      throw new Error('Format kode pemulihan tidak valid.');
    }
    const now = Date.now();
    let usedMethod: 'SAVED_RECOVERY_CODE' | 'WHATSAPP_OWNER_OTP' | null = null;
    const updatedCodes = this.state.recoveryCodes.map((c) => ({ ...c }));

    for (const entry of updatedCodes) {
      if (entry.usedAtMs !== null) continue;
      const candidate = hashScrypt(normalized, entry.salt);
      if (timingSafeHexEqual(candidate, entry.hash)) {
        entry.usedAtMs = now;
        usedMethod = 'SAVED_RECOVERY_CODE';
        break;
      }
    }

    const activeOtp =
      this.waRecoveryOtp ??
      (this.state.waRecoveryOtp ? { ...this.state.waRecoveryOtp } : null);

    if (!usedMethod && activeOtp && !activeOtp.used && now < activeOtp.expiresAtMs) {
      const candidate = hashScrypt(normalized, activeOtp.salt);
      if (timingSafeHexEqual(candidate, activeOtp.hash)) {
        activeOtp.used = true;
        this.waRecoveryOtp = activeOtp;
        usedMethod = 'WHATSAPP_OWNER_OTP';
      }
    }

    if (!usedMethod) {
      this.recordRecoveryFailure();
      throw new Error('Kode pemulihan salah, sudah digunakan, atau kedaluwarsa.');
    }

    this.saveState({
      ...this.state,
      updatedAtMs: now,
      recoveryCodes: updatedCodes,
      waRecoveryOtp: usedMethod === 'WHATSAPP_OWNER_OTP' ? activeOtp : this.state.waRecoveryOtp,
    });
    this.clearFailures();

    return {
      usedMethod,
      remainingRecoveryCodes: updatedCodes.filter((c) => c.usedAtMs === null).length,
    };
  }

  recoverOwnerPin(input: {
    recoveryCode: string;
    newPin: string;
    isHostLoopback: boolean;
  }): {
    ownerToken: string;
    ownerExpiresAtMs: number;
    reauthToken: string;
    reauthExpiresAtMs: number;
    remainingRecoveryCodes: number;
    usedMethod: 'SAVED_RECOVERY_CODE' | 'WHATSAPP_OWNER_OTP';
  } {
    if (!this.state) {
      throw new Error('PIN Owner lokal belum diatur.');
    }
    if (!input.isHostLoopback) {
      throw new Error(
        'Pemulihan PIN Owner hanya dapat dilakukan langsung dari HP host (127.0.0.1), bukan dari perangkat LAN lain.'
      );
    }
    this.assertRecoveryNotLockedOut();
    const normalized = normalizeRecoveryCode(input.recoveryCode);
    if (normalized.length < 8) {
      throw new Error('Format kode pemulihan tidak valid.');
    }
    const newPin = validateOwnerPinOrPassword(input.newPin);
    const now = Date.now();

    let usedMethod: 'SAVED_RECOVERY_CODE' | 'WHATSAPP_OWNER_OTP' | null = null;
    const updatedCodes = this.state.recoveryCodes.map((c) => ({ ...c }));

    for (const entry of updatedCodes) {
      if (entry.usedAtMs !== null) continue;
      const candidate = hashScrypt(normalized, entry.salt);
      if (timingSafeHexEqual(candidate, entry.hash)) {
        entry.usedAtMs = now;
        usedMethod = 'SAVED_RECOVERY_CODE';
        break;
      }
    }

    const activeOtp =
      this.waRecoveryOtp ??
      (this.state.waRecoveryOtp ? { ...this.state.waRecoveryOtp } : null);

    if (
      !usedMethod &&
      activeOtp &&
      !activeOtp.used &&
      now < activeOtp.expiresAtMs
    ) {
      const candidate = hashScrypt(normalized, activeOtp.salt);
      if (timingSafeHexEqual(candidate, activeOtp.hash)) {
        activeOtp.used = true;
        this.waRecoveryOtp = activeOtp;
        usedMethod = 'WHATSAPP_OWNER_OTP';
      }
    }

    if (!usedMethod) {
      this.recordRecoveryFailure();
      throw new Error('Kode pemulihan salah, sudah digunakan, atau kedaluwarsa.');
    }

    const pinSalt = crypto.randomBytes(16).toString('hex');
    const pinHash = hashScrypt(newPin, pinSalt);
    this.saveState({
      ...this.state,
      pinSalt,
      pinHash,
      updatedAtMs: now,
      pinChangedAtMs: now,
      recoveryCodes: updatedCodes,
      waRecoveryOtp: usedMethod === 'WHATSAPP_OWNER_OTP' ? activeOtp : this.state.waRecoveryOtp,
    });
    this.clearFailures();
    this.revokedSids.clear();
    this.saveRevokedSids();

    const session = this.issueOwnerToken();
    const reauth = this.issueReauthToken();
    return {
      ownerToken: session.token,
      ownerExpiresAtMs: session.expiresAtMs,
      reauthToken: reauth.reauthToken,
      reauthExpiresAtMs: reauth.expiresAtMs,
      remainingRecoveryCodes: updatedCodes.filter((c) => c.usedAtMs === null).length,
      usedMethod,
    };
  }
}

export function normalizeLanScope(scope: unknown): LanPermissionScope {
  if (scope === 'READ_ONLY' || scope === 'ADMIN_LAN' || scope === 'OPERATOR') {
    return scope;
  }
  return 'OPERATOR';
}

export class LanDashboardTokenManager {
  private readonly filePath: string;
  private readonly cryptoBox: SecretCrypto;
  private tokens: StoredLanDashboardToken[] = [];
  private pairings: LanPairingChallengeInfo[] = [];
  private auditLogs: LanRemoteAuditEntry[] = [];
  private readonly rateBuckets = new Map<string, number[]>();

  constructor(storageRootDir: string) {
    const resolvedRoot = path.resolve(storageRootDir);
    fs.mkdirSync(resolvedRoot, { recursive: true });
    this.filePath = resolveSafeSubpath(resolvedRoot, LAN_TOKENS_FILE);
    this.cryptoBox = new SecretCrypto(resolvedRoot);
    const loaded = this.loadState();
    this.tokens = loaded.tokens;
    this.pairings = loaded.pairings;
  }

  private storageLoadFailed = false;

  private loadState(): { tokens: StoredLanDashboardToken[]; pairings: LanPairingChallengeInfo[] } {
    if (!fs.existsSync(this.filePath)) return { tokens: [], pairings: [] };
    if (!this.cryptoBox.isAvailable()) {
      this.storageLoadFailed = true;
      return { tokens: [], pairings: [] };
    }
    try {
      const encrypted = fs.readFileSync(this.filePath, 'utf8').trim();
      if (!encrypted) return { tokens: [], pairings: [] };
      const parsed = JSON.parse(this.cryptoBox.decrypt(encrypted)) as Partial<StoredLanTokensFile>;
      this.storageLoadFailed = false;
      return {
        tokens: Array.isArray(parsed.tokens) ? parsed.tokens.slice(0, 100) : [],
        pairings: Array.isArray(parsed.pairings) ? parsed.pairings.slice(0, 40) : [],
      };
    } catch {
      this.storageLoadFailed = true;
      return { tokens: [], pairings: [] };
    }
  }

  private saveTokens(): void {
    this.cryptoBox.assertAvailable();
    if (this.storageLoadFailed && fs.existsSync(this.filePath)) {
      throw new SecretCryptoUnavailableError(
        'Berkas token LAN terenkripsi tidak dapat dibaca; penulisan diblokir agar daftar token yang ada tidak tertimpa.',
        'DECRYPT_FAILED',
        this.cryptoBox.getStorageMode()
      );
    }
    // Keep only most recent 50 tokens and 30 pairings to bound file size
    this.tokens = this.tokens.slice(0, 50);
    this.pairings = this.pairings.slice(0, 30);
    const payload: StoredLanTokensFile = {
      version: 1,
      tokens: this.tokens,
      pairings: this.pairings,
    };
    const encrypted = this.cryptoBox.encrypt(JSON.stringify(payload));
    const tmp = `${this.filePath}.tmp`;
    fs.writeFileSync(tmp, encrypted, { encoding: 'utf8', mode: 0o600 });
    fs.renameSync(tmp, this.filePath);
  }

  private toPublic(rec: StoredLanDashboardToken): PublicLanDashboardToken {
    const now = Date.now();
    const revoked = rec.revokedAtMs !== null;
    const expired = now >= rec.expiresAtMs;
    return {
      id: rec.id,
      label: rec.label,
      tokenPreview: rec.tokenPreview,
      botId: rec.botId,
      issuedByUserId: rec.issuedByUserId,
      scope: normalizeLanScope(rec.scope),
      pairingId: rec.pairingId,
      createdAtMs: rec.createdAtMs,
      expiresAtMs: rec.expiresAtMs,
      revokedAtMs: rec.revokedAtMs,
      lastUsedAtMs: rec.lastUsedAtMs,
      lastIp: rec.lastIp,
      revoked,
      expired,
      active: !revoked && !expired,
    };
  }

  issueToken(options?: {
    label?: string;
    ttlMinutes?: number;
    botId?: string;
    issuedByUserId?: string;
    scope?: LanPermissionScope;
    pairingId?: string;
  }): { token: string; record: PublicLanDashboardToken } {
    this.cryptoBox.assertAvailable();
    const rawMin = Number(options?.ttlMinutes ?? DEFAULT_LAN_TOKEN_TTL_MIN);
    const ttlMinutes = Number.isFinite(rawMin)
      ? Math.max(MIN_LAN_TOKEN_TTL_MIN, Math.min(MAX_LAN_TOKEN_TTL_MIN, Math.floor(rawMin)))
      : DEFAULT_LAN_TOKEN_TTL_MIN;

    const rawToken = `cyd_${crypto.randomBytes(24).toString('base64url')}`;
    const now = Date.now();
    const rec: StoredLanDashboardToken = {
      id: `dt_${crypto.randomBytes(6).toString('hex')}`,
      label: String(options?.label ?? '').trim().slice(0, 60) || '#DASBOR LAN',
      tokenHash: sha256Hex(rawToken),
      tokenPreview: `${rawToken.slice(0, 8)}••••${rawToken.slice(-4)}`,
      botId: options?.botId?.trim() || undefined,
      issuedByUserId: options?.issuedByUserId?.trim() || undefined,
      scope: normalizeLanScope(options?.scope),
      pairingId: options?.pairingId,
      createdAtMs: now,
      expiresAtMs: now + ttlMinutes * 60_000,
      revokedAtMs: null,
      lastUsedAtMs: null,
      lastIp: null,
    };
    this.tokens.unshift(rec);
    this.saveTokens();
    return { token: rawToken, record: this.toPublic(rec) };
  }

  verifyToken(rawToken: string | undefined | null, clientIp?: string | null): PublicLanDashboardToken | null {
    const clean = String(rawToken ?? '').trim();
    if (!clean || !clean.startsWith('cyd_')) return null;
    const candidateHash = sha256Hex(clean);
    const now = Date.now();

    for (const rec of this.tokens) {
      if (!timingSafeHexEqual(candidateHash, rec.tokenHash)) continue;
      if (rec.revokedAtMs !== null) return null;
      if (now >= rec.expiresAtMs) return null;
      rec.lastUsedAtMs = now;
      if (clientIp) {
        rec.lastIp = normalizeIp(clientIp);
      }
      return this.toPublic(rec);
    }
    return null;
  }

  listTokens(): PublicLanDashboardToken[] {
    return this.tokens.map((t) => this.toPublic(t));
  }

  countActiveTokens(): number {
    const now = Date.now();
    return this.tokens.filter((t) => t.revokedAtMs === null && now < t.expiresAtMs).length;
  }

  isTokenIdActive(tokenId: string | undefined | null): boolean {
    const id = String(tokenId ?? '').trim();
    if (!id) return false;
    const target = this.tokens.find((t) => t.id === id);
    if (!target) return false;
    return target.revokedAtMs === null && Date.now() < target.expiresAtMs;
  }

  revokeToken(tokenId: string): boolean {
    const target = this.tokens.find((t) => t.id === tokenId);
    if (!target || target.revokedAtMs !== null) return false;
    target.revokedAtMs = Date.now();
    this.saveTokens();
    return true;
  }

  revokeAllTokens(): number {
    const now = Date.now();
    let count = 0;
    for (const rec of this.tokens) {
      if (rec.revokedAtMs === null && now < rec.expiresAtMs) {
        rec.revokedAtMs = now;
        count += 1;
      }
    }
    if (count > 0) this.saveTokens();
    return count;
  }

  createPairingChallenge(options?: {
    deviceLabel?: string;
    scope?: LanPermissionScope;
    botId?: string;
    issuedByUserId?: string;
    ttlMinutes?: number;
  }): LanPairingChallengeInfo {
    this.cryptoBox.assertAvailable();
    const rawMin = Number(options?.ttlMinutes ?? DEFAULT_PAIRING_TTL_MIN);
    const ttlMin = Number.isFinite(rawMin) ? Math.max(2, Math.min(60, Math.floor(rawMin))) : DEFAULT_PAIRING_TTL_MIN;
    const now = Date.now();
    const challenge: LanPairingChallengeInfo = {
      pairingId: `pair_${crypto.randomBytes(6).toString('hex')}`,
      pairingCode: generateHumanSafeChars(6),
      deviceLabel: String(options?.deviceLabel ?? '').trim().slice(0, 60) || 'Perangkat LAN Baru',
      scope: normalizeLanScope(options?.scope),
      botId: options?.botId?.trim() || undefined,
      issuedByUserId: options?.issuedByUserId?.trim() || undefined,
      status: 'PENDING',
      createdAtMs: now,
      expiresAtMs: now + ttlMin * 60_000,
      approvedAtMs: null,
      clientIp: null,
    };
    this.pairings.unshift(challenge);
    this.saveTokens();
    return { ...challenge };
  }

  listPairingChallenges(): LanPairingChallengeInfo[] {
    const now = Date.now();
    let mutated = false;
    for (const p of this.pairings) {
      if (p.status === 'PENDING' && now >= p.expiresAtMs) {
        p.status = 'EXPIRED';
        mutated = true;
      }
    }
    if (mutated && this.cryptoBox.isAvailable() && !this.storageLoadFailed) {
      this.saveTokens();
    }
    return this.pairings.map((p) => ({ ...p }));
  }

  claimPairingChallenge(input: {
    pairingCode: string;
    clientIp?: string | null;
    deviceLabel?: string;
  }): {
    token: string;
    record: PublicLanDashboardToken;
    pairing: LanPairingChallengeInfo;
  } {
    this.cryptoBox.assertAvailable();
    const clientIpNorm = normalizeIp(input.clientIp);
    if (input.clientIp && !isPrivateLanIp(input.clientIp)) {
      throw new Error('Klaim pairing hanya diizinkan dari jaringan Wi-Fi / LAN lokal.');
    }
    const cleanCode = String(input.pairingCode ?? '')
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '');
    if (cleanCode.length !== 6) {
      throw new Error('Kode pairing LAN harus terdiri dari 6 karakter.');
    }
    const now = Date.now();
    let matched: LanPairingChallengeInfo | null = null;
    for (const p of this.pairings) {
      if (p.status === 'PENDING' && now >= p.expiresAtMs) {
        p.status = 'EXPIRED';
        continue;
      }
      if (p.status === 'PENDING' && timingSafeHexEqual(cleanCode, p.pairingCode.toUpperCase())) {
        matched = p;
        break;
      }
    }
    if (!matched) {
      throw new Error('Kode pairing LAN tidak valid, sudah digunakan, dicabut, atau kedaluwarsa.');
    }
    matched.status = 'APPROVED';
    matched.approvedAtMs = now;
    matched.clientIp = clientIpNorm;
    if (input.deviceLabel && input.deviceLabel.trim()) {
      matched.deviceLabel = input.deviceLabel.trim().slice(0, 60);
    }

    const issued = this.issueToken({
      label: `Pair: ${matched.deviceLabel}`,
      ttlMinutes: DEFAULT_LAN_TOKEN_TTL_MIN,
      botId: matched.botId,
      issuedByUserId: matched.issuedByUserId,
      scope: matched.scope,
      pairingId: matched.pairingId,
    });
    return {
      token: issued.token,
      record: issued.record,
      pairing: { ...matched },
    };
  }

  revokePairingChallenge(pairingId: string): boolean {
    const target = this.pairings.find((p) => p.pairingId === pairingId);
    if (!target || target.status === 'REVOKED') return false;
    target.status = 'REVOKED';
    const now = Date.now();
    for (const tok of this.tokens) {
      if (tok.pairingId === pairingId && tok.revokedAtMs === null) {
        tok.revokedAtMs = now;
      }
    }
    this.saveTokens();
    return true;
  }

  checkRateLimit(key: string, maxRequests = 120, windowMs = 60_000): boolean {
    const cleanKey = String(key || 'unknown').slice(0, 120);
    const now = Date.now();
    const hits = (this.rateBuckets.get(cleanKey) ?? []).filter((ts) => now - ts < windowMs);
    if (hits.length >= maxRequests) {
      this.rateBuckets.set(cleanKey, hits);
      return false;
    }
    hits.push(now);
    this.rateBuckets.set(cleanKey, hits);
    if (this.rateBuckets.size > 400) {
      for (const [k, list] of this.rateBuckets.entries()) {
        if (list.every((ts) => now - ts >= windowMs)) this.rateBuckets.delete(k);
      }
    }
    return true;
  }

  recordAudit(entry: Omit<LanRemoteAuditEntry, 'id' | 'timestampMs'>): void {
    const item: LanRemoteAuditEntry = {
      id: `naud_${crypto.randomBytes(5).toString('hex')}`,
      timestampMs: Date.now(),
      tokenId: entry.tokenId,
      tokenLabel: entry.tokenLabel,
      scope: normalizeLanScope(entry.scope),
      clientIp: entry.clientIp,
      method: entry.method,
      path: entry.path,
      allowed: Boolean(entry.allowed),
      statusCode: Number(entry.statusCode) || 200,
      detail: String(entry.detail ?? '').slice(0, 220),
    };
    this.auditLogs.unshift(item);
    if (this.auditLogs.length > 200) {
      this.auditLogs.length = 200;
    }
  }

  listAuditLogs(limit = 100): LanRemoteAuditEntry[] {
    const cleanLimit = Math.max(1, Math.min(200, Number(limit) || 100));
    return this.auditLogs.slice(0, cleanLimit).map((a) => ({ ...a }));
  }
}
