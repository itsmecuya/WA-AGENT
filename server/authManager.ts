import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { BufferJSON, useMultiFileAuthState } from '@whiskeysockets/baileys';
import { resolveSafeSubpath } from './configManager.ts';
import {
  atomicWriteFileWithFsync,
  getKernelBootId,
  parseAuthCredsJson,
} from './connectionResilience.ts';
import { maskPhoneNumber, normalizePhoneDigits } from './logger.ts';

export interface AuthStateHandle {
  state: Awaited<ReturnType<typeof useMultiFileAuthState>>['state'];
  saveCreds: Awaited<ReturnType<typeof useMultiFileAuthState>>['saveCreds'];
  sessionDirectory: string;
}

export type BackupRecoveryStatus = 'NONE' | 'STANDBY' | 'RESTORED_FROM_BACKUP' | 'CORRUPT';

export interface SessionMetaRecord {
  schemaVersion: 2;
  namespace: string;
  registered: boolean;
  meIdMasked: string | null;
  credsSha256: string | null;
  keysFilesCount: number;
  savedAtMs: number;
  backupUpdatedAtMs: number | null;
  lastValidatedAtMs: number;
}

export interface AuthStorageDiagnostics {
  sessionPersisted: boolean;
  sessionRegistered: boolean;
  authStorageReadable: boolean;
  authStorageWritable: boolean;
  authFilesCount: number;
  lastAuthSaveAtMs: number | null;
  backupRecoveryStatus: BackupRecoveryStatus;
}

function fixBaileysKeyFileName(file: string): string {
  return file.replace(/\//g, '__').replace(/\\/g, '__').replace(/:/g, '-');
}

function maskMeId(rawMeId: string | null | undefined): string | null {
  if (!rawMeId) return null;
  const digits = normalizePhoneDigits(rawMeId.split(':')[0] ?? rawMeId.split('@')[0] ?? '');
  if (!digits) return 'masked';
  return maskPhoneNumber(digits, true);
}

function sha256Hex(raw: string): string {
  return crypto.createHash('sha256').update(raw, 'utf8').digest('hex');
}

export class AuthSessionManager {
  private readonly storageRootDir: string;
  private readonly namespace: string;
  private readonly sessionDir: string;
  private readonly lockFilePath: string;
  private activeLockOwned = false;
  private saveWriteChain: Promise<void> = Promise.resolve();
  private clearEpoch = 0;
  private lastAuthSaveAtMs: number | null = null;
  private backupRecoveryStatus: BackupRecoveryStatus = 'NONE';

  constructor(storageRootDir: string, namespace = 'default') {
    this.storageRootDir = path.resolve(storageRootDir);
    const cleanNamespace = namespace.replace(/[^a-zA-Z0-9_-]/g, '_') || 'default';
    this.namespace = cleanNamespace;
    const relativeSession =
      cleanNamespace === 'default'
        ? 'auth_info_baileys'
        : path.join('sessions', cleanNamespace, 'auth_info_baileys');
    this.sessionDir = resolveSafeSubpath(this.storageRootDir, relativeSession);
    fs.mkdirSync(this.sessionDir, { recursive: true });
    this.lockFilePath = resolveSafeSubpath(this.storageRootDir, `session-${cleanNamespace}.lock`);
    this.migrateSiblingCoreLayoutIfNeeded();
    this.restoreCredsFromBackupIfNeeded();
  }

  private getCredsPath(): string {
    return path.join(this.sessionDir, 'creds.json');
  }

  private getBackupPath(): string {
    return path.join(this.sessionDir, 'creds.json.bak');
  }

  private getMetaPath(): string {
    return path.join(this.sessionDir, 'session-meta.json');
  }

  getSessionDirectory(): string {
    return this.sessionDir;
  }

  private countKeyJsonFiles(): number {
    try {
      const files = fs.readdirSync(this.sessionDir);
      return files.filter(
        (f) => f.endsWith('.json') && f !== 'creds.json' && f !== 'session-meta.json'
      ).length;
    } catch {
      return 0;
    }
  }

  readSessionMeta(): SessionMetaRecord | null {
    const metaPath = this.getMetaPath();
    if (!fs.existsSync(metaPath)) return null;
    try {
      const parsed = JSON.parse(fs.readFileSync(metaPath, 'utf8')) as Partial<SessionMetaRecord>;
      if (!parsed || typeof parsed !== 'object') return null;
      return {
        schemaVersion: 2,
        namespace: typeof parsed.namespace === 'string' ? parsed.namespace : this.namespace,
        registered: Boolean(parsed.registered),
        meIdMasked: typeof parsed.meIdMasked === 'string' ? parsed.meIdMasked : null,
        credsSha256: typeof parsed.credsSha256 === 'string' ? parsed.credsSha256 : null,
        keysFilesCount:
          typeof parsed.keysFilesCount === 'number' && Number.isFinite(parsed.keysFilesCount)
            ? parsed.keysFilesCount
            : 0,
        savedAtMs:
          typeof parsed.savedAtMs === 'number' && Number.isFinite(parsed.savedAtMs)
            ? parsed.savedAtMs
            : Date.now(),
        backupUpdatedAtMs:
          typeof parsed.backupUpdatedAtMs === 'number' && Number.isFinite(parsed.backupUpdatedAtMs)
            ? parsed.backupUpdatedAtMs
            : null,
        lastValidatedAtMs:
          typeof parsed.lastValidatedAtMs === 'number' && Number.isFinite(parsed.lastValidatedAtMs)
            ? parsed.lastValidatedAtMs
            : Date.now(),
      };
    } catch {
      return null;
    }
  }

  private writeSessionMeta(input: {
    registered: boolean;
    meId?: string | null;
    rawCreds?: string | null;
    backupUpdatedAtMs?: number | null;
  }): void {
    try {
      const prev = this.readSessionMeta();
      const now = Date.now();
      const meta: SessionMetaRecord = {
        schemaVersion: 2,
        namespace: this.namespace,
        registered: input.registered,
        meIdMasked: input.meId ? maskMeId(input.meId) : prev?.meIdMasked ?? null,
        credsSha256: input.rawCreds ? sha256Hex(input.rawCreds) : prev?.credsSha256 ?? null,
        keysFilesCount: this.countKeyJsonFiles(),
        savedAtMs: now,
        backupUpdatedAtMs:
          input.backupUpdatedAtMs !== undefined
            ? input.backupUpdatedAtMs
            : prev?.backupUpdatedAtMs ?? null,
        lastValidatedAtMs: now,
      };
      atomicWriteFileWithFsync(this.getMetaPath(), JSON.stringify(meta, null, 2));
    } catch {
      // Non-fatal metadata write
    }
  }

  private quarantineCorruptCredsFile(credsPath: string): void {
    try {
      if (!fs.existsSync(credsPath)) return;
      const quarantinePath = path.join(this.sessionDir, `creds.json.corrupt.${Date.now()}`);
      fs.renameSync(credsPath, quarantinePath);
    } catch {
      // Non-fatal quarantine fallback
    }
  }

  /**
   * One-time safe migration strictly within the same com.cuyara.core files root
   * (e.g. legacy `<filesDir>/auth_info_baileys` -> `<filesDir>/core_data/auth_info_baileys`).
   * Never scans or reads external app storage directories (never touches Lite).
   */
  private migrateSiblingCoreLayoutIfNeeded(): void {
    if (this.namespace !== 'default') return;
    if (path.basename(this.storageRootDir) !== 'core_data') return;

    const currentCreds = this.getCredsPath();
    if (fs.existsSync(currentCreds)) {
      try {
        const parsed = parseAuthCredsJson(fs.readFileSync(currentCreds, 'utf8'));
        if (parsed.valid && parsed.registered) return;
      } catch {
        // Proceed to check sibling or backup
      }
    }

    const legacyDir = path.join(path.dirname(this.storageRootDir), 'auth_info_baileys');
    if (legacyDir === this.sessionDir || !fs.existsSync(legacyDir)) return;
    const legacyCreds = path.join(legacyDir, 'creds.json');
    if (!fs.existsSync(legacyCreds)) return;

    try {
      const rawLegacy = fs.readFileSync(legacyCreds, 'utf8');
      const parsedLegacy = parseAuthCredsJson(rawLegacy);
      if (!parsedLegacy.valid || !parsedLegacy.registered) return;

      const entries = fs.readdirSync(legacyDir, { withFileTypes: true });
      for (const entry of entries) {
        if (!entry.isFile() || !entry.name.endsWith('.json')) continue;
        const srcPath = path.join(legacyDir, entry.name);
        const dstPath = path.join(this.sessionDir, entry.name);
        if (!fs.existsSync(dstPath) || entry.name === 'creds.json') {
          const content = fs.readFileSync(srcPath, 'utf8');
          atomicWriteFileWithFsync(dstPath, content);
        }
      }
      atomicWriteFileWithFsync(this.getBackupPath(), rawLegacy);
      const now = Date.now();
      this.backupRecoveryStatus = 'STANDBY';
      this.lastAuthSaveAtMs = now;
      this.writeSessionMeta({
        registered: true,
        meId: parsedLegacy.meId,
        rawCreds: rawLegacy,
        backupUpdatedAtMs: now,
      });
    } catch {
      // Non-fatal legacy Core migration fallback
    }
  }

  restoreCredsFromBackupIfNeeded(): boolean {
    const credsPath = this.getCredsPath();
    const bakPath = this.getBackupPath();

    let primaryExists = fs.existsSync(credsPath);
    let primaryValid = false;
    let primaryRegistered = false;

    if (primaryExists) {
      try {
        const raw = fs.readFileSync(credsPath, 'utf8');
        const parsed = parseAuthCredsJson(raw);
        primaryValid = parsed.valid;
        primaryRegistered = parsed.registered;
        if (parsed.valid && parsed.registered) {
          let backupWrittenAt: number | undefined;
          if (!fs.existsSync(bakPath)) {
            try {
              atomicWriteFileWithFsync(bakPath, raw);
              backupWrittenAt = Date.now();
            } catch {
              // Non-fatal backup heal
            }
          }
          const existingMeta = this.readSessionMeta();
          if (!existingMeta || !existingMeta.registered) {
            this.writeSessionMeta({
              registered: true,
              meId: parsed.meId,
              rawCreds: raw,
              backupUpdatedAtMs: backupWrittenAt ?? Date.now(),
            });
          }
          if (this.backupRecoveryStatus === 'NONE') {
            this.backupRecoveryStatus = 'STANDBY';
          }
          return false;
        }
      } catch {
        primaryValid = false;
        primaryRegistered = false;
      }
    }

    if (fs.existsSync(bakPath)) {
      try {
        const bakRaw = fs.readFileSync(bakPath, 'utf8');
        const bakParsed = parseAuthCredsJson(bakRaw);
        if (bakParsed.valid && bakParsed.registered && (!primaryExists || !primaryValid || !primaryRegistered)) {
          if (primaryExists && !primaryValid) {
            this.quarantineCorruptCredsFile(credsPath);
          }
          atomicWriteFileWithFsync(credsPath, bakRaw);
          const now = Date.now();
          this.backupRecoveryStatus = 'RESTORED_FROM_BACKUP';
          this.lastAuthSaveAtMs = now;
          this.writeSessionMeta({
            registered: true,
            meId: bakParsed.meId,
            rawCreds: bakRaw,
            backupUpdatedAtMs: now,
          });
          return true;
        }
      } catch {
        if (!primaryValid) {
          this.backupRecoveryStatus = 'CORRUPT';
        }
      }
    } else if (primaryExists && !primaryValid) {
      this.backupRecoveryStatus = 'CORRUPT';
    }

    return false;
  }

  hasCredsFile(): boolean {
    this.restoreCredsFromBackupIfNeeded();
    const credsPath = this.getCredsPath();
    if (!fs.existsSync(credsPath)) return false;
    try {
      const stat = fs.statSync(credsPath);
      return stat.isFile() && stat.size > 10;
    } catch {
      return false;
    }
  }

  isRegisteredSession(): boolean {
    this.restoreCredsFromBackupIfNeeded();
    const credsPath = this.getCredsPath();
    if (!fs.existsSync(credsPath)) return false;
    try {
      const parsed = parseAuthCredsJson(fs.readFileSync(credsPath, 'utf8'));
      return parsed.registered;
    } catch {
      return false;
    }
  }

  async flushWrites(): Promise<void> {
    try {
      await this.saveWriteChain;
    } catch {
      // Ignore write chain error during flush; already guarded per-write.
    }
  }

  getStorageDiagnostics(): AuthStorageDiagnostics {
    this.restoreCredsFromBackupIfNeeded();
    const credsPath = this.getCredsPath();
    const bakPath = this.getBackupPath();

    let readable = false;
    let writable = false;
    let authFilesCount = 0;
    let sessionPersisted = false;
    let sessionRegistered = false;
    let latestMtimeMs: number | null = this.lastAuthSaveAtMs;

    try {
      fs.accessSync(this.sessionDir, fs.constants.R_OK);
      readable = true;
      const files = fs.readdirSync(this.sessionDir);
      authFilesCount = files.filter((f) => f.endsWith('.json') || f.endsWith('.bak')).length;
    } catch {
      readable = false;
    }

    try {
      fs.accessSync(this.sessionDir, fs.constants.W_OK);
      writable = true;
    } catch {
      writable = false;
    }

    if (fs.existsSync(credsPath)) {
      try {
        const stat = fs.statSync(credsPath);
        const raw = fs.readFileSync(credsPath, 'utf8');
        const parsed = parseAuthCredsJson(raw);
        if (parsed.valid) {
          sessionPersisted = true;
          sessionRegistered = parsed.registered;
          if (!latestMtimeMs || stat.mtimeMs > latestMtimeMs) {
            latestMtimeMs = Math.round(stat.mtimeMs);
          }
        }
      } catch {
        sessionPersisted = false;
      }
    }

    let backupStatus = this.backupRecoveryStatus;
    if (backupStatus === 'NONE' && fs.existsSync(bakPath)) {
      try {
        const bakParsed = parseAuthCredsJson(fs.readFileSync(bakPath, 'utf8'));
        backupStatus = bakParsed.valid && bakParsed.registered ? 'STANDBY' : 'CORRUPT';
      } catch {
        backupStatus = 'CORRUPT';
      }
    }

    return {
      sessionPersisted,
      sessionRegistered,
      authStorageReadable: readable,
      authStorageWritable: writable,
      authFilesCount,
      lastAuthSaveAtMs: latestMtimeMs,
      backupRecoveryStatus: backupStatus,
    };
  }

  acquireProcessLock(): void {
    if (this.activeLockOwned) return;
    const currentBootId = getKernelBootId();
    const currentInstanceId = String(process.env.CUYARA_RUNTIME_INSTANCE_ID ?? '').trim();

    if (fs.existsSync(this.lockFilePath)) {
      try {
        const raw = fs.readFileSync(this.lockFilePath, 'utf8');
        const parsed = JSON.parse(raw) as {
          pid?: number;
          bootId?: string;
          instanceId?: string;
        };
        const sameBoot =
          !parsed.bootId || !currentBootId || parsed.bootId === currentBootId;
        const differentExternalProcess =
          Boolean(parsed.pid) &&
          parsed.pid !== process.pid &&
          (!currentInstanceId || parsed.instanceId !== currentInstanceId);

        if (sameBoot && differentExternalProcess && parsed.pid) {
          try {
            process.kill(parsed.pid, 0);
            throw new Error(
              `Session directory already locked by active PID ${parsed.pid}. Stop the existing instance first.`
            );
          } catch (err) {
            if (err instanceof Error && err.message.includes('already locked')) {
              throw err;
            }
            // Stale lockfile from crashed/rebooted process — safe to reclaim.
          }
        }
      } catch (err) {
        if (err instanceof Error && err.message.includes('already locked')) {
          throw err;
        }
      }
    }
    atomicWriteFileWithFsync(
      this.lockFilePath,
      JSON.stringify({
        pid: process.pid,
        bootId: currentBootId || undefined,
        instanceId: currentInstanceId || undefined,
        acquiredAtMs: Date.now(),
      })
    );
    this.activeLockOwned = true;
  }

  releaseProcessLock(): void {
    if (!this.activeLockOwned) return;
    this.activeLockOwned = false;
    try {
      if (fs.existsSync(this.lockFilePath)) {
        fs.unlinkSync(this.lockFilePath);
      }
    } catch {
      // Ignore cleanup errors.
    }
  }

  async loadMultiFileAuthState(): Promise<AuthStateHandle> {
    fs.mkdirSync(this.sessionDir, { recursive: true });
    this.restoreCredsFromBackupIfNeeded();
    const loadedEpoch = this.clearEpoch;
    const { state } = await useMultiFileAuthState(this.sessionDir);

    const atomicSaveCreds = async (): Promise<void> => {
      const runSave = this.saveWriteChain
        .catch(() => undefined)
        .then(async () => {
          if (loadedEpoch !== this.clearEpoch) {
            // Explicitly cleared session must never be overwritten by an older socket's creds.update
            return;
          }
          const credsPath = this.getCredsPath();
          const bakPath = this.getBackupPath();

          const memCreds = state.creds as unknown as {
            registered?: unknown;
            me?: { id?: unknown };
            account?: unknown;
            signalIdentities?: unknown;
          };
          const memMeId =
            typeof memCreds?.me?.id === 'string' && memCreds.me.id.trim().length > 0
              ? memCreds.me.id.trim()
              : null;
          const memHasAccount = Boolean(
            memCreds?.account &&
              typeof memCreds.account === 'object' &&
              !Array.isArray(memCreds.account)
          );
          const memHasSignals =
            Array.isArray(memCreds?.signalIdentities) && memCreds.signalIdentities.length > 0;
          const incomingRegistered = Boolean(
            memMeId && (memCreds?.registered === true || memHasAccount || memHasSignals)
          );
          if (incomingRegistered && memCreds.registered !== true) {
            // Baileys QR configureSuccessfulPairing does not set creds.registered=true; normalize it once paired.
            (state.creds as unknown as { registered: boolean }).registered = true;
          }
          const incomingHasIdentity = incomingRegistered || memHasAccount || memHasSignals;

          if (fs.existsSync(credsPath)) {
            try {
              const diskParsed = parseAuthCredsJson(fs.readFileSync(credsPath, 'utf8'));
              if (diskParsed.registered && !incomingRegistered) {
                // Strict anti-downgrade: never overwrite a registered session on disk with unregistered creds.
                return;
              }
              if (diskParsed.hasAccountIdentity && !incomingHasIdentity) {
                return;
              }
            } catch {
              if (this.restoreCredsFromBackupIfNeeded()) {
                return;
              }
            }
          } else if (fs.existsSync(bakPath) && !incomingRegistered) {
            try {
              const bakParsed = parseAuthCredsJson(fs.readFileSync(bakPath, 'utf8'));
              if (bakParsed.registered) {
                this.restoreCredsFromBackupIfNeeded();
                return;
              }
            } catch {
              // Fall through
            }
          }

          const serialized = JSON.stringify(state.creds, BufferJSON.replacer, 2);
          const parsedSerialized = parseAuthCredsJson(serialized);
          if (!parsedSerialized.valid) {
            this.restoreCredsFromBackupIfNeeded();
            return;
          }

          atomicWriteFileWithFsync(credsPath, serialized);
          const now = Date.now();
          this.lastAuthSaveAtMs = now;
          if (parsedSerialized.registered) {
            atomicWriteFileWithFsync(bakPath, serialized);
            if (this.backupRecoveryStatus === 'NONE') {
              this.backupRecoveryStatus = 'STANDBY';
            }
            this.writeSessionMeta({
              registered: true,
              meId: parsedSerialized.meId,
              rawCreds: serialized,
              backupUpdatedAtMs: now,
            });
          } else {
            this.writeSessionMeta({
              registered: false,
              meId: parsedSerialized.meId,
              rawCreds: serialized,
            });
          }
        });
      this.saveWriteChain = runSave;
      return runSave;
    };

    const rawKeys = state.keys;
    const atomicKeys: AuthStateHandle['state']['keys'] = {
      get: rawKeys.get.bind(rawKeys),
      set: async (data) => {
        const runKeyWrite = this.saveWriteChain
          .catch(() => undefined)
          .then(async () => {
            if (loadedEpoch !== this.clearEpoch) return;
            for (const category of Object.keys(data)) {
              const categoryMap = (data as Record<string, Record<string, unknown> | undefined>)[category];
              if (!categoryMap || typeof categoryMap !== 'object') continue;
              for (const id of Object.keys(categoryMap)) {
                const value = categoryMap[id];
                const fileName = fixBaileysKeyFileName(`${category}-${id}.json`);
                const targetPath = path.join(this.sessionDir, fileName);
                if (value) {
                  atomicWriteFileWithFsync(
                    targetPath,
                    JSON.stringify(value, BufferJSON.replacer)
                  );
                } else {
                  try {
                    if (fs.existsSync(targetPath)) {
                      fs.unlinkSync(targetPath);
                    }
                  } catch {
                    // Ignore key unlink error
                  }
                }
              }
            }
            this.lastAuthSaveAtMs = Date.now();
            if (this.isRegisteredSession()) {
              this.writeSessionMeta({ registered: true });
            }
          });
        this.saveWriteChain = runKeyWrite;
        return runKeyWrite;
      },
    };

    return {
      state: {
        creds: state.creds,
        keys: atomicKeys,
      },
      saveCreds: atomicSaveCreds,
      sessionDirectory: this.sessionDir,
    };
  }

  clearPendingUnregisteredCredsIfCorrupt(): boolean {
    // Always attempt backup recovery FIRST so a valid registered session is never lost.
    if (this.restoreCredsFromBackupIfNeeded()) {
      return false;
    }
    const meta = this.readSessionMeta();
    const credsPath = this.getCredsPath();
    if (!fs.existsSync(credsPath)) return false;
    let raw = '';
    try {
      raw = fs.readFileSync(credsPath, 'utf8');
    } catch {
      // Do NOT wipe auth files on transient filesystem read/permission error.
      return false;
    }
    const parsed = parseAuthCredsJson(raw);
    if (parsed.valid && (parsed.registered || parsed.hasAccountIdentity)) {
      return false;
    }
    if (meta?.registered) {
      // Metadata confirms a registered session previously existed; do not blindly nuke session keys/files.
      return false;
    }
    if (!parsed.valid || !parsed.registered) {
      // Safe to clear half-finished unregistered pairing artifact when no account identity, registered meta, or registered backup exists.
      this.clearAllAuthFiles();
      return true;
    }
    return false;
  }

  ensureOpenSessionMarkedRegistered(meIdHint?: string | null): void {
    const credsPath = this.getCredsPath();
    if (!fs.existsSync(credsPath)) return;
    try {
      const raw = fs.readFileSync(credsPath, 'utf8');
      const parsed = JSON.parse(raw) as Record<string, unknown>;
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return;
      const existingMe =
        parsed.me && typeof parsed.me === 'object' && !Array.isArray(parsed.me)
          ? (parsed.me as Record<string, unknown>)
          : null;
      const existingMeId =
        existingMe && typeof existingMe.id === 'string' && existingMe.id.trim()
          ? existingMe.id.trim()
          : null;
      const cleanHint = typeof meIdHint === 'string' && meIdHint.trim() ? meIdHint.trim() : null;
      if (!existingMeId && !cleanHint) return;
      if (!existingMeId && cleanHint) {
        parsed.me = { ...(existingMe ?? {}), id: cleanHint };
      }
      const needsWrite =
        parsed.registered !== true || !existingMeId || !fs.existsSync(this.getBackupPath());
      if (!needsWrite) {
        const meta = this.readSessionMeta();
        if (meta?.registered) return;
      }
      parsed.registered = true;
      const updatedRaw = JSON.stringify(parsed, null, 2);
      atomicWriteFileWithFsync(credsPath, updatedRaw);
      atomicWriteFileWithFsync(this.getBackupPath(), updatedRaw);
      const now = Date.now();
      this.lastAuthSaveAtMs = now;
      if (this.backupRecoveryStatus === 'NONE') {
        this.backupRecoveryStatus = 'STANDBY';
      }
      this.writeSessionMeta({
        registered: true,
        meId: existingMeId || cleanHint,
        rawCreds: updatedRaw,
        backupUpdatedAtMs: now,
      });
    } catch {
      // Non-fatal normalization
    }
  }

  clearAllAuthFiles(): void {
    this.clearEpoch += 1;
    this.backupRecoveryStatus = 'NONE';
    this.lastAuthSaveAtMs = null;

    this.releaseProcessLock();
    if (fs.existsSync(this.lockFilePath)) {
      fs.rmSync(this.lockFilePath, { force: true });
    }

    if (fs.existsSync(this.sessionDir)) {
      fs.rmSync(this.sessionDir, { recursive: true, force: true });
    }

    // Prevent legacy sibling directory from resurrecting deleted default sessions on restart
    if (this.namespace === 'default' && path.basename(this.storageRootDir) === 'core_data') {
      const legacyDir = path.join(path.dirname(this.storageRootDir), 'auth_info_baileys');
      if (legacyDir !== this.sessionDir && fs.existsSync(legacyDir)) {
        fs.rmSync(legacyDir, { recursive: true, force: true });
      }
    }

    if (fs.existsSync(this.sessionDir)) {
      throw new Error(`Gagal membersihkan direktori sesi auth (${this.sessionDir}).`);
    }
    if (fs.existsSync(this.lockFilePath)) {
      throw new Error(`Gagal menghapus file kunci sesi (${this.lockFilePath}).`);
    }

    fs.mkdirSync(this.sessionDir, { recursive: true });
    const remaining = fs.readdirSync(this.sessionDir);
    if (remaining.length > 0) {
      throw new Error(`Direktori sesi auth masih menyisakan ${remaining.length} artefak setelah dihapus.`);
    }
  }
}
