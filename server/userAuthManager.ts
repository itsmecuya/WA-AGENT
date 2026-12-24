import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { resolveSafeSubpath } from './configManager.ts';

export type UserRole = 'ADMIN' | 'USER';

export interface StoredUserRecord {
  id: string;
  username: string;
  displayName: string;
  role: UserRole;
  passwordSalt: string;
  passwordHash: string;
  disabled: boolean;
  maxBots: number;
  createdAtMs: number;
  updatedAtMs: number;
  passwordChangedAtMs: number;
}

export interface PublicUserAccount {
  id: string;
  username: string;
  displayName: string;
  role: UserRole;
  disabled: boolean;
  maxBots: number;
  createdAtMs: number;
  updatedAtMs: number;
}

interface AuthPolicyFile {
  version: 1;
  allowSelfRegistration: boolean;
  defaultMaxBotsPerUser: number;
}

interface UsersFile {
  version: 1;
  users: StoredUserRecord[];
}

export interface SessionTokenClaims {
  sid: string;
  uid: string;
  username: string;
  role: UserRole;
  hid?: string;
  iat: number;
  exp: number;
}

export interface ScopedTicketClaims {
  uid: string;
  sid?: string;
  botId?: string;
  hid?: string;
  purpose: 'ws' | 'media';
  iat: number;
  exp: number;
}

const USERNAME_REGEX = /^[a-z0-9][a-z0-9._-]{1,30}[a-z0-9]$/;
const DEFAULT_TOKEN_TTL_MS = 24 * 60 * 60 * 1000;
const DUMMY_LOGIN_SALT = '00112233445566778899aabbccddeeff';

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

function hashPasswordScrypt(password: string, saltHex: string): string {
  return crypto.scryptSync(password, saltHex, 64).toString('hex');
}

export function normalizeUsername(raw: unknown): string {
  return String(raw ?? '').trim().toLowerCase();
}

export function validatePasswordStrength(raw: unknown): string {
  const pw = String(raw ?? '');
  if (pw.length < 8 || pw.length > 128) {
    throw new Error('Kata sandi harus 8 hingga 128 karakter.');
  }
  return pw;
}

export class UserAuthManager {
  private readonly storageRootDir: string;
  private readonly usersFilePath: string;
  private readonly policyFilePath: string;
  private readonly secretKeyPath: string;
  private readonly revokedSidsPath: string;
  private readonly signingSecret: Buffer;
  private readonly revokedSids = new Map<string, number>();
  private users: StoredUserRecord[] = [];
  private usersFileLoadError = false;
  private policy: AuthPolicyFile;
  private hostIdResolver: (() => string) | null = null;

  constructor(storageRootDir: string) {
    this.storageRootDir = path.resolve(storageRootDir);
    fs.mkdirSync(this.storageRootDir, { recursive: true });
    this.usersFilePath = resolveSafeSubpath(this.storageRootDir, 'users.json');
    this.policyFilePath = resolveSafeSubpath(this.storageRootDir, 'auth-policy.json');
    this.secretKeyPath = resolveSafeSubpath(this.storageRootDir, '.cuyara_session.key');
    this.revokedSidsPath = resolveSafeSubpath(this.storageRootDir, 'revoked-sessions.json');
    this.signingSecret = this.resolveSigningSecret();
    this.policy = this.loadPolicy();
    this.users = this.loadUsers();
    this.loadRevokedSids();
  }

  setHostIdResolver(resolver: (() => string) | null): void {
    this.hostIdResolver = resolver;
  }

  private resolveHostId(): string {
    return String(this.hostIdResolver?.() ?? '').trim().toLowerCase();
  }

  private resolveSigningSecret(): Buffer {
    const envSecret = String(process.env.CUYARA_SESSION_SECRET ?? '').trim();
    if (envSecret.length >= 16) {
      return crypto.createHash('sha256').update(envSecret, 'utf8').digest();
    }
    if (fs.existsSync(this.secretKeyPath)) {
      try {
        const hex = fs.readFileSync(this.secretKeyPath, 'utf8').trim();
        if (/^[a-f0-9]{64}$/i.test(hex)) {
          return Buffer.from(hex, 'hex');
        }
      } catch {
        // Fallback below
      }
    }
    const generated = crypto.randomBytes(32);
    try {
      fs.writeFileSync(this.secretKeyPath, generated.toString('hex'), { encoding: 'utf8', mode: 0o600 });
    } catch {
      // Non-fatal if read-only storage fallback
    }
    return generated;
  }

  private writeJsonAtomic(filePath: string, payload: unknown): void {
    const tmp = `${filePath}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(payload, null, 2), { encoding: 'utf8', mode: 0o600 });
    fs.renameSync(tmp, filePath);
  }

  private loadPolicy(): AuthPolicyFile {
    const defaultAllowSelf = String(process.env.CUYARA_ALLOW_SELF_REGISTER ?? '').toLowerCase() === 'true';
    const defaultQuota = Math.max(
      1,
      Math.min(20, Number(process.env.MAX_BOTS_PER_USER || 5) || 5)
    );
    if (!fs.existsSync(this.policyFilePath)) {
      const initial: AuthPolicyFile = {
        version: 1,
        allowSelfRegistration: defaultAllowSelf,
        defaultMaxBotsPerUser: defaultQuota,
      };
      this.writeJsonAtomic(this.policyFilePath, initial);
      return initial;
    }
    try {
      const parsed = JSON.parse(fs.readFileSync(this.policyFilePath, 'utf8')) as Partial<AuthPolicyFile>;
      return {
        version: 1,
        allowSelfRegistration:
          typeof parsed.allowSelfRegistration === 'boolean' ? parsed.allowSelfRegistration : defaultAllowSelf,
        defaultMaxBotsPerUser:
          typeof parsed.defaultMaxBotsPerUser === 'number' && parsed.defaultMaxBotsPerUser >= 1
            ? Math.min(50, Math.floor(parsed.defaultMaxBotsPerUser))
            : defaultQuota,
      };
    } catch {
      return {
        version: 1,
        allowSelfRegistration: defaultAllowSelf,
        defaultMaxBotsPerUser: defaultQuota,
      };
    }
  }

  private loadUsers(): StoredUserRecord[] {
    if (!fs.existsSync(this.usersFilePath)) {
      this.usersFileLoadError = false;
      return [];
    }
    try {
      const parsed = JSON.parse(fs.readFileSync(this.usersFilePath, 'utf8')) as Partial<UsersFile>;
      if (!parsed || !Array.isArray(parsed.users)) {
        this.usersFileLoadError = true;
        return [];
      }
      this.usersFileLoadError = false;
      return parsed.users;
    } catch {
      this.usersFileLoadError = true;
      return [];
    }
  }

  private saveUsers(): void {
    const payload: UsersFile = { version: 1, users: this.users };
    this.writeJsonAtomic(this.usersFilePath, payload);
  }

  private loadRevokedSids(): void {
    if (!fs.existsSync(this.revokedSidsPath)) return;
    try {
      const parsed = JSON.parse(fs.readFileSync(this.revokedSidsPath, 'utf8')) as {
        revoked?: Array<[string, number]>;
      };
      const now = Date.now();
      if (Array.isArray(parsed?.revoked)) {
        for (const item of parsed.revoked) {
          if (
            Array.isArray(item) &&
            typeof item[0] === 'string' &&
            typeof item[1] === 'number' &&
            item[1] >= now
          ) {
            this.revokedSids.set(item[0], item[1]);
          }
        }
      }
    } catch {
      // Ignore corrupt revocation store
    }
  }

  private saveRevokedSids(): void {
    const now = Date.now();
    for (const [sid, exp] of this.revokedSids.entries()) {
      if (exp < now) this.revokedSids.delete(sid);
    }
    try {
      const entries = Array.from(this.revokedSids.entries()).slice(-2000);
      this.writeJsonAtomic(this.revokedSidsPath, { version: 1, revoked: entries });
    } catch {
      // Non-fatal
    }
  }

  private toPublicUser(rec: StoredUserRecord): PublicUserAccount {
    return {
      id: rec.id,
      username: rec.username,
      displayName: rec.displayName,
      role: rec.role,
      disabled: rec.disabled,
      maxBots: rec.maxBots,
      createdAtMs: rec.createdAtMs,
      updatedAtMs: rec.updatedAtMs,
    };
  }

  hasUsers(): boolean {
    return this.users.length > 0;
  }

  hasEnvAdminPasscode(): boolean {
    return String(process.env.CUYARA_ADMIN_PASSWORD ?? '').trim().length >= 8;
  }

  isAuthEnforced(): boolean {
    if (this.usersFileLoadError) {
      return true;
    }
    if (this.users.length > 0) {
      return true;
    }
    if (process.env.CUYARA_REQUIRE_AUTH === 'false') return false;
    if (process.env.CUYARA_ANDROID_LOCAL_RUNTIME === '1' && process.env.CUYARA_REQUIRE_AUTH !== 'true') {
      return false;
    }
    return (
      process.env.CUYARA_REQUIRE_AUTH === 'true' ||
      this.hasEnvAdminPasscode()
    );
  }

  getAuthPolicy(): AuthPolicyFile {
    return { ...this.policy };
  }

  updateAuthPolicy(patch: {
    allowSelfRegistration?: boolean;
    defaultMaxBotsPerUser?: number;
  }): AuthPolicyFile {
    if (typeof patch.allowSelfRegistration === 'boolean') {
      this.policy.allowSelfRegistration = patch.allowSelfRegistration;
    }
    if (typeof patch.defaultMaxBotsPerUser === 'number' && Number.isFinite(patch.defaultMaxBotsPerUser)) {
      this.policy.defaultMaxBotsPerUser = Math.max(1, Math.min(50, Math.floor(patch.defaultMaxBotsPerUser)));
    }
    this.writeJsonAtomic(this.policyFilePath, this.policy);
    return { ...this.policy };
  }

  getPrimaryOwnerAccount(): PublicUserAccount | null {
    const rec =
      this.users.find((u) => u.id === 'admin' && !u.disabled) ??
      this.users.find((u) => u.role === 'ADMIN' && !u.disabled) ??
      null;
    return rec ? this.toPublicUser(rec) : null;
  }

  getPublicStatus(currentUser: PublicUserAccount | null) {
    const primaryOwner = this.getPrimaryOwnerAccount();
    return {
      authEnforced: this.isAuthEnforced(),
      hasUsers: this.users.length > 0,
      hasPrimaryOwner: Boolean(primaryOwner),
      primaryOwnerDisplayName: primaryOwner?.displayName ?? null,
      hasEnvAdminPasscode: this.hasEnvAdminPasscode(),
      allowSelfRegistration: this.policy.allowSelfRegistration,
      defaultMaxBotsPerUser: this.policy.defaultMaxBotsPerUser,
      user: currentUser,
    };
  }

  listUsers(): PublicUserAccount[] {
    return this.users.map((u) => this.toPublicUser(u));
  }

  getUserById(userId: string): PublicUserAccount | null {
    const rec = this.users.find((u) => u.id === userId);
    return rec ? this.toPublicUser(rec) : null;
  }

  private createUserInternal(input: {
    id?: string;
    username: string;
    displayName?: string;
    password: string;
    role: UserRole;
    maxBots?: number;
  }): StoredUserRecord {
    const username = normalizeUsername(input.username);
    if (!USERNAME_REGEX.test(username)) {
      throw new Error(
        'Username harus 3-32 karakter huruf kecil/angka/titik/garis bawah/strip (contoh: budi.wa).'
      );
    }
    if (this.users.some((u) => u.username === username)) {
      throw new Error(`Username "${username}" sudah digunakan.`);
    }
    const pw = validatePasswordStrength(input.password);
    const salt = crypto.randomBytes(16).toString('hex');
    const hash = hashPasswordScrypt(pw, salt);
    const now = Date.now();
    const record: StoredUserRecord = {
      id:
        input.id ||
        (input.role === 'ADMIN' && !this.users.some((u) => u.id === 'admin')
          ? 'admin'
          : `usr_${crypto.randomBytes(6).toString('hex')}`),
      username,
      displayName: String(input.displayName ?? username).trim().slice(0, 64) || username,
      role: input.role,
      passwordSalt: salt,
      passwordHash: hash,
      disabled: false,
      maxBots:
        typeof input.maxBots === 'number' && input.maxBots >= 1
          ? Math.min(50, Math.floor(input.maxBots))
          : input.role === 'ADMIN'
          ? 25
          : this.policy.defaultMaxBotsPerUser,
      createdAtMs: now,
      updatedAtMs: now,
      passwordChangedAtMs: now,
    };
    this.users.push(record);
    this.saveUsers();
    return record;
  }

  bootstrapAdmin(input: { username: string; displayName?: string; password: string }): {
    user: PublicUserAccount;
    token: string;
  } {
    if (this.usersFileLoadError || (fs.existsSync(this.usersFilePath) && this.users.length === 0)) {
      throw new Error(
        'Berkas akun pengguna (users.json) ada tetapi tidak dapat dibaca. Pembuatan ulang Admin ditolak (fail-closed).'
      );
    }
    if (this.users.length > 0) {
      throw new Error('Akun Admin utama sudah pernah dibuat. Silakan login.');
    }
    const created = this.createUserInternal({
      id: 'admin',
      username: input.username,
      displayName: input.displayName || 'Owner Utama',
      password: input.password,
      role: 'ADMIN',
      maxBots: 25,
    });
    const token = this.issueSessionToken(created);
    return { user: this.toPublicUser(created), token };
  }

  registerUser(input: { username: string; displayName?: string; password: string }): {
    user: PublicUserAccount;
    token: string;
  } {
    if (!this.policy.allowSelfRegistration) {
      throw new Error('Pendaftaran mandiri dinonaktifkan oleh Owner. Minta akun kepada Admin server.');
    }
    if (this.users.length === 0) {
      throw new Error('Owner belum menyelesaikan setup akun Admin awal.');
    }
    const created = this.createUserInternal({
      username: input.username,
      displayName: input.displayName,
      password: input.password,
      role: 'USER',
      maxBots: this.policy.defaultMaxBotsPerUser,
    });
    const token = this.issueSessionToken(created);
    return { user: this.toPublicUser(created), token };
  }

  adminCreateUser(input: {
    username: string;
    displayName?: string;
    password: string;
    role?: UserRole;
    maxBots?: number;
  }): PublicUserAccount {
    const rec = this.createUserInternal({
      username: input.username,
      displayName: input.displayName,
      password: input.password,
      role: input.role === 'ADMIN' ? 'ADMIN' : 'USER',
      maxBots: input.maxBots,
    });
    return this.toPublicUser(rec);
  }

  adminUpdateUser(
    userId: string,
    patch: { displayName?: string; disabled?: boolean; maxBots?: number; newPassword?: string }
  ): PublicUserAccount {
    const rec = this.users.find((u) => u.id === userId);
    if (!rec) {
      throw new Error('Pengguna tidak ditemukan.');
    }
    if (typeof patch.displayName === 'string' && patch.displayName.trim()) {
      rec.displayName = patch.displayName.trim().slice(0, 64);
    }
    if (typeof patch.disabled === 'boolean') {
      if (rec.id === 'admin' && patch.disabled) {
        throw new Error('Akun Admin utama tidak dapat dinonaktifkan.');
      }
      rec.disabled = patch.disabled;
    }
    if (typeof patch.maxBots === 'number' && Number.isFinite(patch.maxBots)) {
      rec.maxBots = Math.max(1, Math.min(50, Math.floor(patch.maxBots)));
    }
    if (typeof patch.newPassword === 'string' && patch.newPassword.length > 0) {
      const validPw = validatePasswordStrength(patch.newPassword);
      const salt = crypto.randomBytes(16).toString('hex');
      rec.passwordSalt = salt;
      rec.passwordHash = hashPasswordScrypt(validPw, salt);
      rec.passwordChangedAtMs = Date.now();
    }
    rec.updatedAtMs = Date.now();
    this.saveUsers();
    return this.toPublicUser(rec);
  }

  login(usernameRaw: string, passwordRaw: string): { user: PublicUserAccount; token: string } {
    const username = normalizeUsername(usernameRaw);
    const password = String(passwordRaw ?? '');
    if (!username || !password) {
      throw new Error('Username dan kata sandi wajib diisi.');
    }

    // Optional env-configured admin passcode always authorizes the primary admin
    const envAdminPass = String(process.env.CUYARA_ADMIN_PASSWORD ?? '').trim();
    const envAdminUser = normalizeUsername(process.env.CUYARA_ADMIN_USERNAME || 'admin');
    if (envAdminPass.length >= 8 && username === envAdminUser) {
      const expectedBuf = Buffer.from(envAdminPass, 'utf8');
      const providedBuf = Buffer.from(password, 'utf8');
      if (
        expectedBuf.length === providedBuf.length &&
        crypto.timingSafeEqual(expectedBuf, providedBuf)
      ) {
        let adminRec = this.users.find((u) => u.id === 'admin' || u.username === envAdminUser);
        if (!adminRec) {
          adminRec = this.createUserInternal({
            id: 'admin',
            username: envAdminUser,
            displayName: 'Owner Utama',
            password,
            role: 'ADMIN',
            maxBots: 25,
          });
        }
        return { user: this.toPublicUser(adminRec), token: this.issueSessionToken(adminRec) };
      }
    }

    const rec = this.users.find((u) => u.username === username);
    const salt = rec ? rec.passwordSalt : DUMMY_LOGIN_SALT;
    const candidateHash = hashPasswordScrypt(password, salt);
    const expectedHex = rec ? rec.passwordHash : candidateHash;
    const a = Buffer.from(candidateHash, 'hex');
    const b = Buffer.from(expectedHex, 'hex');
    const passwordMatches = Boolean(rec) && a.length === b.length && crypto.timingSafeEqual(a, b);
    if (!passwordMatches) {
      throw new Error('Username atau kata sandi salah.');
    }
    if (rec!.disabled) {
      throw new Error('Akun Anda sedang dinonaktifkan oleh Admin.');
    }

    return { user: this.toPublicUser(rec!), token: this.issueSessionToken(rec!) };
  }

  issueTokenForVerifiedPrimaryOwner(
    preferredAdminUserId?: string
  ): { user: PublicUserAccount; token: string } | null {
    const cleanId = String(preferredAdminUserId ?? '').trim();
    const rec = cleanId
      ? this.users.find((u) => u.id === cleanId && u.role === 'ADMIN' && !u.disabled) ?? null
      : this.users.find((u) => u.id === 'admin' && !u.disabled) ??
        this.users.find((u) => u.role === 'ADMIN' && !u.disabled) ??
        null;
    if (!rec) return null;
    return {
      user: this.toPublicUser(rec),
      token: this.issueSessionToken(rec),
    };
  }

  resetPrimaryOwnerPasswordAfterVerification(
    newPasswordRaw: string,
    targetUsername?: string
  ): { user: PublicUserAccount; token: string } {
    const cleanUsername = targetUsername ? normalizeUsername(targetUsername) : '';
    const rec = cleanUsername
      ? this.users.find(
          (u) => u.username === cleanUsername && u.role === 'ADMIN' && !u.disabled
        )
      : this.users.find((u) => u.id === 'admin' && !u.disabled) ??
        this.users.find((u) => u.role === 'ADMIN' && !u.disabled);
    if (!rec) {
      throw new Error(
        cleanUsername
          ? `Akun Owner dengan username "${cleanUsername}" tidak ditemukan.`
          : 'Akun Owner belum terdaftar.'
      );
    }
    const validPw = validatePasswordStrength(newPasswordRaw);
    const salt = crypto.randomBytes(16).toString('hex');
    rec.passwordSalt = salt;
    rec.passwordHash = hashPasswordScrypt(validPw, salt);
    rec.passwordChangedAtMs = Date.now();
    rec.updatedAtMs = rec.passwordChangedAtMs;
    this.saveUsers();
    return {
      user: this.toPublicUser(rec),
      token: this.issueSessionToken(rec),
    };
  }

  private signPayload(prefix: string, payloadObj: unknown): string {
    const body = toBase64Url(JSON.stringify(payloadObj));
    const sig = toBase64Url(
      crypto.createHmac('sha256', this.signingSecret).update(`${prefix}.${body}`).digest()
    );
    return `${prefix}.${body}.${sig}`;
  }

  private verifySignedPayload<T>(token: string, expectedPrefix: string): T | null {
    const parts = String(token ?? '').trim().split('.');
    if (parts.length !== 3 || parts[0] !== expectedPrefix) return null;
    const [, body, sig] = parts;
    const expectedSig = toBase64Url(
      crypto.createHmac('sha256', this.signingSecret).update(`${expectedPrefix}.${body}`).digest()
    );
    const a = Buffer.from(sig, 'utf8');
    const b = Buffer.from(expectedSig, 'utf8');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return null;
    }
    try {
      return JSON.parse(fromBase64Url(body).toString('utf8')) as T;
    } catch {
      return null;
    }
  }

  issueSessionToken(user: StoredUserRecord | PublicUserAccount): string {
    const now = Date.now();
    const hid = this.resolveHostId();
    const claims: SessionTokenClaims = {
      sid: crypto.randomBytes(12).toString('hex'),
      uid: user.id,
      username: user.username,
      role: user.role,
      ...(hid ? { hid } : {}),
      iat: now,
      exp: now + DEFAULT_TOKEN_TTL_MS,
    };
    return this.signPayload('cuy1', claims);
  }

  verifySessionTokenWithMeta(
    token: string | undefined | null
  ): { user: PublicUserAccount; sid: string } | null {
    if (!token) return null;
    const claims = this.verifySignedPayload<SessionTokenClaims>(token, 'cuy1');
    if (!claims || !claims.uid || !claims.sid) return null;
    const expectedHid = this.resolveHostId();
    if (expectedHid && claims.hid !== expectedHid) return null;
    const now = Date.now();
    if (typeof claims.exp !== 'number' || now > claims.exp) return null;
    if (this.revokedSids.has(claims.sid)) return null;

    const user = this.users.find((u) => u.id === claims.uid);
    if (!user || user.disabled) return null;
    if (claims.iat < user.passwordChangedAtMs - 1000) return null;
    return { user: this.toPublicUser(user), sid: claims.sid };
  }

  verifySessionToken(token: string | undefined | null): PublicUserAccount | null {
    return this.verifySessionTokenWithMeta(token)?.user ?? null;
  }

  revokeSessionToken(token: string | undefined | null): void {
    if (!token) return;
    const claims = this.verifySignedPayload<SessionTokenClaims>(token, 'cuy1');
    if (claims?.sid) {
      this.revokedSids.set(claims.sid, claims.exp || Date.now() + DEFAULT_TOKEN_TTL_MS);
      this.saveRevokedSids();
    }
  }

  createScopedTicket(params: {
    uid: string;
    sid?: string;
    botId?: string;
    purpose: 'ws' | 'media';
    ttlMs?: number;
  }): string {
    const now = Date.now();
    const hid = this.resolveHostId();
    const ttlMs = Math.max(15_000, Math.min(10 * 60_000, params.ttlMs ?? 5 * 60_000));
    const claims: ScopedTicketClaims = {
      uid: params.uid,
      ...(params.sid ? { sid: params.sid } : {}),
      botId: params.botId,
      ...(hid ? { hid } : {}),
      purpose: params.purpose,
      iat: now,
      exp: now + ttlMs,
    };
    return this.signPayload('tkt1', claims);
  }

  verifyScopedTicket(
    ticket: string | undefined | null,
    expectedPurpose: 'ws' | 'media'
  ): { user: PublicUserAccount; botId?: string } | null {
    if (!ticket) return null;
    const claims = this.verifySignedPayload<ScopedTicketClaims>(ticket, 'tkt1');
    if (!claims || claims.purpose !== expectedPurpose || !claims.uid) return null;
    const expectedHid = this.resolveHostId();
    if (expectedHid && claims.hid !== expectedHid) return null;
    const now = Date.now();
    if (typeof claims.exp !== 'number' || now > claims.exp) return null;
    if (claims.sid && this.revokedSids.has(claims.sid)) return null;
    const user = this.users.find((u) => u.id === claims.uid);
    if (!user || user.disabled) return null;
    if (typeof claims.iat !== 'number' || claims.iat < user.passwordChangedAtMs - 1000) return null;
    return { user: this.toPublicUser(user), botId: claims.botId };
  }
}
