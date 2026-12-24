import { AsyncLocalStorage } from 'node:async_hooks';
import crypto from 'node:crypto';
import fs from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { getActiveJobTraceContext } from './incidentDiagnostics.ts';

export const CUYARA_TEMP_WORKSPACE_PREFIX = 'cuyara-';

export type TempDirectoryErrorCode =
  | 'ERR_TEMP_ROOT_INVALID'
  | 'ERR_TEMP_PUBLIC_STORAGE_FORBIDDEN'
  | 'ERR_TEMP_NOT_WRITABLE'
  | 'ERR_TEMP_PERMISSION_DENIED'
  | 'ERR_TEMP_DISK_FULL'
  | 'ERR_TEMP_CREATE_FAILED'
  | 'ERR_TEMP_UNSAFE_CLEANUP';

export class TempDirectoryError extends Error {
  readonly code: TempDirectoryErrorCode;
  readonly causeCode?: string;
  readonly targetPath?: string;
  readonly feature?: string;

  constructor(
    code: TempDirectoryErrorCode,
    message: string,
    options?: {
      causeCode?: string;
      targetPath?: string;
      feature?: string;
      cause?: unknown;
    }
  ) {
    super(message, options?.cause !== undefined ? { cause: options.cause } : undefined);
    this.name = 'TempDirectoryError';
    this.code = code;
    this.causeCode = options?.causeCode;
    this.targetPath = options?.targetPath;
    this.feature = options?.feature;
  }
}

export interface TempObservabilityEvent {
  event:
    | 'TEMP_ROOT_RESOLVED'
    | 'TEMP_ROOT_CANDIDATE_SKIPPED'
    | 'TEMP_WORKSPACE_CREATED'
    | 'TEMP_WORKSPACE_CLEANED'
    | 'TEMP_WORKSPACE_CLEANUP_FAILED'
    | 'TEMP_OPERATION_FAILED'
    | 'TEMP_STALE_CLEANED';
  feature: string;
  tempRoot: string;
  botId?: string;
  jobId?: string;
  workspaceName?: string;
  durationMs?: number;
  success: boolean;
  errorCode?: string;
  errorMessage?: string;
  timestampMs: number;
}

export type TempObservabilityObserver = (event: TempObservabilityEvent) => void;

export interface ResolveTempRootOptions {
  tempRoot?: string;
  feature?: string;
  botId?: string;
  syncProcessEnv?: boolean;
  strictEnvTempDir?: boolean;
  ignoreEnvOverride?: boolean;
}

export interface CreateTempWorkspaceOptions extends ResolveTempRootOptions {
  prefix?: string;
  jobId?: string;
  timeoutMs?: number;
  signal?: AbortSignal;
  observer?: TempObservabilityObserver;
}

export interface TempWorkspace {
  path: string;
  rootDir: string;
  feature: string;
  botId?: string;
  jobId: string;
  createdAtMs: number;
  cleanup: () => boolean;
}

export interface ActiveTempWorkspaceInfo {
  path: string;
  rootDir: string;
  feature: string;
  botId?: string;
  jobId: string;
  createdAtMs: number;
}

let globalObserver: TempObservabilityObserver | null = null;
let lastResolvedTempRoot: string | null = null;
const registeredFallbackRoots: string[] = [];
const activeWorkspaces = new Map<string, ActiveTempWorkspaceInfo>();
const rawNativeOsTmpdir = os.tmpdir.bind(os);
const baileysTempScopeStorage = new AsyncLocalStorage<string>();
let osTmpdirBridgeInstalled = false;

function isUsableExistingDirectory(dirPath: string | null | undefined): dirPath is string {
  const raw = String(dirPath ?? '').trim();
  if (!raw || !path.isAbsolute(raw)) return false;
  if (isForbiddenPublicOrSystemTempPath(raw)) return false;
  try {
    return fs.existsSync(raw) && fs.statSync(raw).isDirectory();
  } catch {
    return false;
  }
}

function resolvedOsTmpdirBridge(): string {
  const scopedWorkspacePath = baileysTempScopeStorage.getStore();
  if (scopedWorkspacePath) {
    try {
      if (!fs.existsSync(scopedWorkspacePath)) {
        fs.mkdirSync(scopedWorkspacePath, { recursive: true, mode: 0o700 });
      }
      return scopedWorkspacePath;
    } catch {
      // Fall back to verified temp root if scoped dir became unavailable
    }
  }

  if (lastResolvedTempRoot && !isUsableExistingDirectory(lastResolvedTempRoot)) {
    lastResolvedTempRoot = null;
  }

  const nativeRaw = String(rawNativeOsTmpdir() ?? '').trim();
  const envTmp = String(process.env.TMPDIR ?? process.env.TEMP ?? process.env.TMP ?? '').trim();
  const resolvedEnvTmp =
    envTmp && path.isAbsolute(envTmp) && !isForbiddenPublicOrSystemTempPath(envTmp)
      ? path.resolve(envTmp)
      : '';

  // Embedded Node/Javet guard: if process.env.TMPDIR points to a verified private dir
  // while native os.tmpdir() ignores process.env (e.g. still returning '/tmp'), return resolvedEnvTmp.
  if (resolvedEnvTmp && nativeRaw !== resolvedEnvTmp && isUsableExistingDirectory(resolvedEnvTmp)) {
    return resolvedEnvTmp;
  }

  if (nativeRaw && !isForbiddenPublicOrSystemTempPath(nativeRaw)) {
    return nativeRaw;
  }

  if (lastResolvedTempRoot) {
    return lastResolvedTempRoot;
  }

  try {
    return ensureTempRoot({ feature: 'os-tmpdir-autofallback', syncProcessEnv: false });
  } catch {
    return resolvedEnvTmp || nativeRaw;
  }
}

export function installOsTmpdirBridge(): boolean {
  if (osTmpdirBridgeInstalled && os.tmpdir === resolvedOsTmpdirBridge) {
    return true;
  }
  try {
    const desc = Object.getOwnPropertyDescriptor(os, 'tmpdir');
    if (desc && !desc.writable && !desc.configurable) {
      return false;
    }
    os.tmpdir = resolvedOsTmpdirBridge;
    try {
      syncBuiltinESMExports();
    } catch {
      // Best-effort ESM live-binding sync on embedded Node runtimes
    }
    osTmpdirBridgeInstalled = os.tmpdir === resolvedOsTmpdirBridge;
    return osTmpdirBridgeInstalled;
  } catch {
    return false;
  }
}

export function getActiveScopedBaileysTempDir(): string | undefined {
  return baileysTempScopeStorage.getStore();
}

export function setTempDirectoryObserver(observer: TempObservabilityObserver | null): void {
  globalObserver = observer;
}

export function registerTempFallbackRoot(storageOrTempRoot: string): void {
  const raw = String(storageOrTempRoot ?? '').trim();
  if (!raw || !path.isAbsolute(raw)) return;
  const normalized = path.resolve(raw);
  const candidate = path.basename(normalized).toLowerCase() === 'tmp'
    ? normalized
    : path.join(normalized, 'tmp');
  if (isForbiddenPublicOrSystemTempPath(candidate)) return;
  if (!registeredFallbackRoots.includes(candidate)) {
    registeredFallbackRoots.push(candidate);
  }
}

export function unregisterTempFallbackRoot(storageOrTempRoot: string): void {
  const raw = String(storageOrTempRoot ?? '').trim();
  if (!raw) return;
  const normalized = path.resolve(raw);
  const asTmp = path.join(normalized, 'tmp');
  for (let i = registeredFallbackRoots.length - 1; i >= 0; i -= 1) {
    const item = registeredFallbackRoots[i];
    if (item === normalized || item === asTmp || item.startsWith(`${normalized}${path.sep}`)) {
      registeredFallbackRoots.splice(i, 1);
    }
  }
  if (
    lastResolvedTempRoot &&
    (lastResolvedTempRoot === normalized ||
      lastResolvedTempRoot === asTmp ||
      lastResolvedTempRoot.startsWith(`${normalized}${path.sep}`))
  ) {
    lastResolvedTempRoot = null;
  }
}

export function getActiveTempWorkspacesSnapshot(): ActiveTempWorkspaceInfo[] {
  return Array.from(activeWorkspaces.values()).map((entry) => ({ ...entry }));
}

export function isTempWorkspaceActive(workspacePath: string): boolean {
  const raw = String(workspacePath ?? '').trim();
  if (!raw) return false;
  const resolved = path.resolve(raw);
  if (activeWorkspaces.has(resolved)) return true;
  try {
    if (fs.existsSync(resolved)) {
      const real = fs.realpathSync(resolved);
      if (activeWorkspaces.has(real)) return true;
    }
  } catch {
    // Ignore realpath error
  }
  return false;
}

function emitTempEvent(
  event: Omit<TempObservabilityEvent, 'timestampMs'>,
  localObserver?: TempObservabilityObserver
): void {
  const payload: TempObservabilityEvent = {
    ...event,
    timestampMs: Date.now(),
  };
  try {
    localObserver?.(payload);
  } catch {
    // Observer errors must never break media processing
  }
  try {
    globalObserver?.(payload);
  } catch {
    // Global observer errors must never break media processing
  }
}

function extractErrnoCode(err: unknown): string {
  if (err && typeof err === 'object' && 'code' in err) {
    const code = (err as { code?: unknown }).code;
    if (typeof code === 'string' && code.trim()) {
      return code.trim();
    }
  }
  return '';
}

function classifyFsFailure(
  err: unknown,
  targetPath: string,
  action: string,
  feature?: string
): TempDirectoryError {
  const errno = extractErrnoCode(err);
  const rawMessage = err instanceof Error ? err.message : String(err ?? 'Unknown error');

  if (errno === 'EACCES' || errno === 'EPERM') {
    return new TempDirectoryError(
      'ERR_TEMP_PERMISSION_DENIED',
      `Izin ditolak (${errno}) saat ${action} di direktori sementara "${targetPath}": ${rawMessage}`,
      { causeCode: errno, targetPath, feature, cause: err }
    );
  }
  if (errno === 'ENOSPC' || errno === 'EDQUOT') {
    return new TempDirectoryError(
      'ERR_TEMP_DISK_FULL',
      `Penyimpanan penuh (${errno}) saat ${action} di direktori sementara "${targetPath}": ${rawMessage}`,
      { causeCode: errno, targetPath, feature, cause: err }
    );
  }
  if (errno === 'EROFS') {
    return new TempDirectoryError(
      'ERR_TEMP_NOT_WRITABLE',
      `Direktori sementara "${targetPath}" bersifat read-only (${errno}) dan tidak dapat ditulis.`,
      { causeCode: errno, targetPath, feature, cause: err }
    );
  }
  if (errno === 'ENOTDIR' || errno === 'EEXIST') {
    return new TempDirectoryError(
      'ERR_TEMP_ROOT_INVALID',
      `Path direktori sementara "${targetPath}" tidak valid (${errno}): ${rawMessage}`,
      { causeCode: errno, targetPath, feature, cause: err }
    );
  }
  if (errno === 'ENOENT') {
    return new TempDirectoryError(
      'ERR_TEMP_CREATE_FAILED',
      `Direktori induk untuk "${targetPath}" tidak tersedia (${errno}) saat ${action}: ${rawMessage}`,
      { causeCode: errno, targetPath, feature, cause: err }
    );
  }
  return new TempDirectoryError(
    'ERR_TEMP_NOT_WRITABLE',
    `Gagal ${action} di direktori sementara "${targetPath}"${errno ? ` (${errno})` : ''}: ${rawMessage}`,
    { causeCode: errno || undefined, targetPath, feature, cause: err }
  );
}

function normalizePosixLikePath(inputPath: string): string {
  return path.resolve(inputPath).replace(/\\/g, '/').replace(/\/+$/, '') || '/';
}

function isAndroidRuntimeEnvironment(): boolean {
  if (process.env.CUYARA_ANDROID_LOCAL_RUNTIME === '1') return true;
  if (process.platform === ('android' as NodeJS.Platform)) return true;
  return Boolean((globalThis as { __cuyaraAndroidHost?: unknown }).__cuyaraAndroidHost);
}

export function isForbiddenPublicOrSystemTempPath(candidatePath: string): boolean {
  const raw = String(candidatePath ?? '').trim();
  if (!raw) return true;

  const checkSingle = (p: string): boolean => {
    const normalized = normalizePosixLikePath(p);
    const lower = normalized.toLowerCase();

    if (lower === '/') return true;
    if (isAndroidRuntimeEnvironment() && lower === '/tmp') return true;
    if (lower === '/data/local/tmp' || lower.startsWith('/data/local/tmp/')) return true;
    if (lower === '/sdcard' || lower.startsWith('/sdcard/')) return true;
    if (lower === '/mnt/sdcard' || lower.startsWith('/mnt/sdcard/')) return true;
    if (lower === '/storage/emulated' || lower.startsWith('/storage/emulated/')) return true;
    if (lower === '/storage/self' || lower.startsWith('/storage/self/')) return true;
    if (/^\/storage\/[a-z0-9._-]+(?:\/|$)/i.test(normalized)) return true;
    return false;
  };

  if (!path.isAbsolute(raw)) {
    return false;
  }
  if (checkSingle(raw)) {
    return true;
  }

  // Resolve realpath for existing paths or nearest existing ancestor to prevent symlink bypasses (e.g. /sdcard -> /storage/emulated/0)
  try {
    let cursor = path.resolve(raw);
    for (let i = 0; i < 16; i += 1) {
      if (fs.existsSync(cursor)) {
        const real = fs.realpathSync(cursor);
        if (checkSingle(real)) return true;
        break;
      }
      const parent = path.dirname(cursor);
      if (parent === cursor) break;
      cursor = parent;
    }
  } catch {
    // Ignore inspection error here; write probe will catch unusable paths
  }
  return false;
}

export function validateWritableDirectory(
  dirPath: string,
  options?: { feature?: string }
): string {
  const feature = options?.feature || 'temp-root';
  const raw = String(dirPath ?? '').trim();
  if (!raw) {
    throw new TempDirectoryError(
      'ERR_TEMP_ROOT_INVALID',
      'Path direktori sementara kosong dan tidak dapat digunakan.',
      { targetPath: raw, feature }
    );
  }
  if (!path.isAbsolute(raw)) {
    throw new TempDirectoryError(
      'ERR_TEMP_ROOT_INVALID',
      `Path direktori sementara harus berupa path absolut (ditemukan path relatif: "${raw}").`,
      { targetPath: raw, feature }
    );
  }

  const resolved = path.resolve(raw);
  if (isForbiddenPublicOrSystemTempPath(resolved)) {
    throw new TempDirectoryError(
      'ERR_TEMP_PUBLIC_STORAGE_FORBIDDEN',
      `Direktori sementara "${resolved}" ditolak karena berada di shared/public storage Android atau path sistem terlarang.`,
      { targetPath: resolved, feature }
    );
  }

  const enforceLeastPrivilegeOwnerDir = (dir: string, stat?: fs.Stats) => {
    try {
      const uid = typeof process.getuid === 'function' ? process.getuid() : null;
      if (!stat || uid === null || stat.uid === uid) {
        // Least privilege means stripping group/other bits ONLY; NEVER grant owner +w
        // to an existing directory that intentionally lacks owner write permission (e.g. 0555/0500).
        if (stat && (stat.mode & 0o200) === 0) {
          return;
        }
        if (!stat || (stat.mode & 0o077) !== 0) {
          const tightenedMode = stat ? (stat.mode & 0o700) : 0o700;
          fs.chmodSync(dir, tightenedMode || 0o700);
        }
      }
    } catch {
      // Best-effort permission tightening on POSIX filesystems
    }
  };

  if (fs.existsSync(resolved)) {
    let existingStat: fs.Stats;
    try {
      existingStat = fs.statSync(resolved);
    } catch (err) {
      throw classifyFsFailure(err, resolved, 'memeriksa direktori', feature);
    }
    if (!existingStat.isDirectory()) {
      throw new TempDirectoryError(
        'ERR_TEMP_ROOT_INVALID',
        `Path direktori sementara "${resolved}" bukan sebuah direktori.`,
        { targetPath: resolved, feature }
      );
    }
    enforceLeastPrivilegeOwnerDir(resolved, existingStat);
  } else {
    try {
      fs.mkdirSync(resolved, { recursive: true, mode: 0o700 });
    } catch (err) {
      throw classifyFsFailure(err, resolved, 'membuat direktori', feature);
    }
    let stat: fs.Stats;
    try {
      stat = fs.statSync(resolved);
    } catch (err) {
      throw classifyFsFailure(err, resolved, 'memeriksa direktori', feature);
    }
    if (!stat.isDirectory()) {
      throw new TempDirectoryError(
        'ERR_TEMP_ROOT_INVALID',
        `Path direktori sementara "${resolved}" bukan sebuah direktori.`,
        { targetPath: resolved, feature }
      );
    }
    enforceLeastPrivilegeOwnerDir(resolved, stat);
  }

  if (isForbiddenPublicOrSystemTempPath(resolved)) {
    throw new TempDirectoryError(
      'ERR_TEMP_PUBLIC_STORAGE_FORBIDDEN',
      `Direktori sementara "${resolved}" mengarah ke shared/public storage Android yang dilarang.`,
      { targetPath: resolved, feature }
    );
  }

  const probeName = `.cuyara-write-probe-${process.pid}-${Date.now()}-${crypto.randomUUID().slice(0, 8)}`;
  const probePath = path.join(resolved, probeName);
  try {
    fs.writeFileSync(probePath, '', { flag: 'wx', mode: 0o600 });
  } catch (err) {
    throw classifyFsFailure(err, resolved, 'menguji izin tulis', feature);
  } finally {
    try {
      if (fs.existsSync(probePath)) {
        fs.unlinkSync(probePath);
      }
    } catch {
      // Best-effort cleanup of probe file
    }
  }

  return resolved;
}

function getSafeOsTmpdirRaw(): string {
  try {
    return String(rawNativeOsTmpdir() ?? '').trim();
  } catch {
    return '';
  }
}

function collectFallbackCandidates(_options?: ResolveTempRootOptions): string[] {
  const candidates: string[] = [];
  const push = (val: string | undefined) => {
    const trimmed = String(val ?? '').trim();
    if (!trimmed) return;
    if (!candidates.includes(trimmed)) {
      candidates.push(trimmed);
    }
  };

  push(process.env.TMPDIR);
  push(process.env.TEMP);
  push(process.env.TMP);
  push(getSafeOsTmpdirRaw());

  const botStorage = String(process.env.BOT_STORAGE_DIR ?? '').trim();
  if (botStorage && path.isAbsolute(botStorage)) {
    push(path.join(path.resolve(botStorage), 'tmp'));
  }

  for (const reg of registeredFallbackRoots) {
    push(reg);
  }

  const homeDir = String(process.env.HOME ?? '').trim();
  if (homeDir && path.isAbsolute(homeDir) && normalizePosixLikePath(homeDir) !== '/') {
    push(path.join(path.resolve(homeDir), '.cuyara-tmp'));
  }

  if (!isAndroidRuntimeEnvironment()) {
    push('/tmp');
    push('/tmp/cuyara-core-tmp');
  }

  try {
    const osHome = String(os.homedir() ?? '').trim();
    if (osHome && path.isAbsolute(osHome) && normalizePosixLikePath(osHome) !== '/') {
      push(path.join(path.resolve(osHome), '.cuyara-tmp'));
    }
  } catch {
    // Ignore os.homedir() errors
  }

  return candidates;
}

export function ensureTempRoot(options?: ResolveTempRootOptions): string {
  const feature = options?.feature || 'temp-root';
  const explicitTempRoot = options?.tempRoot !== undefined ? String(options.tempRoot).trim() : '';
  const envOverride = !options?.ignoreEnvOverride ? String(process.env.CUYARA_TEMP_DIR ?? '').trim() : '';
  const strictCandidate = explicitTempRoot || envOverride;

  let validatedRoot: string;

  if (strictCandidate) {
    validatedRoot = validateWritableDirectory(strictCandidate, { feature });
  } else {
    if (options?.strictEnvTempDir) {
      const envTmp = String(process.env.TMPDIR ?? '').trim();
      if (envTmp) {
        validateWritableDirectory(envTmp, { feature });
      }
    }

    const candidates = collectFallbackCandidates(options);
    const failures: string[] = [];
    let resolved: string | null = null;

    for (const candidate of candidates) {
      if (!path.isAbsolute(candidate)) {
        const msg = `Mengabaikan kandidat temp relatif "${candidate}" (tidak bergantung pada CWD).`;
        failures.push(msg);
        emitTempEvent({
          event: 'TEMP_ROOT_CANDIDATE_SKIPPED',
          feature,
          botId: options?.botId,
          tempRoot: candidate,
          success: false,
          errorCode: 'ERR_TEMP_ROOT_INVALID',
          errorMessage: msg,
        });
        continue;
      }

      try {
        resolved = validateWritableDirectory(candidate, { feature });
        break;
      } catch (err) {
        const tempErr =
          err instanceof TempDirectoryError
            ? err
            : classifyFsFailure(err, candidate, 'memvalidasi kandidat temp', feature);
        failures.push(`${candidate}: ${tempErr.message}`);
        emitTempEvent({
          event: 'TEMP_ROOT_CANDIDATE_SKIPPED',
          feature,
          botId: options?.botId,
          tempRoot: candidate,
          success: false,
          errorCode: tempErr.code,
          errorMessage: tempErr.message,
        });
      }
    }

    if (!resolved) {
      const err = new TempDirectoryError(
        'ERR_TEMP_NOT_WRITABLE',
        `Tidak ada direktori sementara privat yang valid dan writable. Kandidat dicoba: ${
          failures.length > 0 ? failures.join(' | ') : '(kosong)'
        }`,
        { feature }
      );
      emitTempEvent({
        event: 'TEMP_OPERATION_FAILED',
        feature,
        botId: options?.botId,
        tempRoot: '',
        success: false,
        errorCode: err.code,
        errorMessage: err.message,
      });
      throw err;
    }

    validatedRoot = resolved;
  }

  const shouldSyncProcessEnv =
    options?.syncProcessEnv !== undefined ? options.syncProcessEnv : !explicitTempRoot;

  if (shouldSyncProcessEnv) {
    process.env.TMPDIR = validatedRoot;
    process.env.TEMP = validatedRoot;
    process.env.TMP = validatedRoot;
    installOsTmpdirBridge();
  }

  if (!explicitTempRoot && lastResolvedTempRoot !== validatedRoot) {
    lastResolvedTempRoot = validatedRoot;
    emitTempEvent({
      event: 'TEMP_ROOT_RESOLVED',
      feature,
      botId: options?.botId,
      tempRoot: validatedRoot,
      success: true,
    });
  }

  return validatedRoot;
}

export function resolveTempRoot(options?: ResolveTempRootOptions): string {
  return ensureTempRoot(options);
}

function normalizeWorkspacePrefix(prefix?: string, feature?: string, botId?: string): string {
  const raw = String(prefix ?? '').trim();
  const cleanBot = String(botId ?? '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 12);
  const botSegment = cleanBot && cleanBot !== 'default' ? `${cleanBot}-` : '';
  const baseSource = raw || `${CUYARA_TEMP_WORKSPACE_PREFIX}${botSegment}${feature || 'work'}-`;
  let cleaned = baseSource.replace(/[^a-zA-Z0-9_-]/g, '-').replace(/-+/g, '-');
  if (!cleaned.startsWith(CUYARA_TEMP_WORKSPACE_PREFIX)) {
    cleaned = `${CUYARA_TEMP_WORKSPACE_PREFIX}${cleaned.replace(/^-+/, '')}`;
  }
  if (botSegment && !cleaned.includes(botSegment)) {
    cleaned = `${CUYARA_TEMP_WORKSPACE_PREFIX}${botSegment}${cleaned.slice(CUYARA_TEMP_WORKSPACE_PREFIX.length)}`;
  }
  if (!cleaned.endsWith('-')) {
    cleaned = `${cleaned}-`;
  }
  return cleaned.slice(0, 48);
}

function getKnownAllowedCleanupRoots(expectedRoot?: string): string[] {
  const roots: string[] = [];
  const add = (candidate?: string | null) => {
    const raw = String(candidate ?? '').trim();
    if (!raw || !path.isAbsolute(raw)) return;
    if (isForbiddenPublicOrSystemTempPath(raw)) return;
    const resolved = path.resolve(raw);
    if (!roots.includes(resolved)) {
      roots.push(resolved);
    }
    try {
      if (fs.existsSync(resolved)) {
        const real = fs.realpathSync(resolved);
        if (!isForbiddenPublicOrSystemTempPath(real) && !roots.includes(real)) {
          roots.push(real);
        }
      }
    } catch {
      // Ignore realpath failure on missing paths
    }
  };

  add(expectedRoot);
  add(lastResolvedTempRoot);
  add(process.env.CUYARA_TEMP_DIR);
  add(process.env.TMPDIR);
  add(process.env.TEMP);
  add(process.env.TMP);
  add(getSafeOsTmpdirRaw());
  const botStorage = String(process.env.BOT_STORAGE_DIR ?? '').trim();
  if (botStorage && path.isAbsolute(botStorage)) {
    add(path.join(path.resolve(botStorage), 'tmp'));
  }
  for (const reg of registeredFallbackRoots) {
    add(reg);
  }
  if (!isAndroidRuntimeEnvironment()) {
    add('/tmp');
    add('/tmp/cuyara-core-tmp');
  }

  return roots;
}

function isProtectedPathForCleanup(candidateAbs: string): boolean {
  const norm = normalizePosixLikePath(candidateAbs);
  const protectedCandidates = [
    '/',
    process.cwd(),
    process.env.HOME,
    process.env.BOT_STORAGE_DIR,
    lastResolvedTempRoot,
    ...registeredFallbackRoots,
  ];
  for (const p of protectedCandidates) {
    if (!p) continue;
    if (norm === normalizePosixLikePath(p)) {
      return true;
    }
  }
  const base = path.basename(norm);
  if (base === 'auth_info_baileys' || base === 'core_data' || base === 'core_bot') {
    return true;
  }
  return false;
}

export function isOwnedTempWorkspace(
  workspacePath: string,
  expectedRoot?: string
): boolean {
  const raw = String(workspacePath ?? '').trim();
  if (!raw || !path.isAbsolute(raw)) return false;

  const target = path.resolve(raw);
  if (isForbiddenPublicOrSystemTempPath(target) || isProtectedPathForCleanup(target)) {
    return false;
  }

  const baseName = path.basename(target);
  if (!baseName.startsWith(CUYARA_TEMP_WORKSPACE_PREFIX)) {
    return false;
  }

  let targetReal = target;
  try {
    if (fs.existsSync(target)) {
      targetReal = fs.realpathSync(target);
      if (
        isForbiddenPublicOrSystemTempPath(targetReal) ||
        isProtectedPathForCleanup(targetReal) ||
        !path.basename(targetReal).startsWith(CUYARA_TEMP_WORKSPACE_PREFIX)
      ) {
        return false;
      }
    }
  } catch {
    return false;
  }

  const allowedRoots = getKnownAllowedCleanupRoots(expectedRoot);
  return allowedRoots.some((root) => {
    const isDirectOrNested =
      (target !== root && target.startsWith(`${root}${path.sep}`)) ||
      (targetReal !== root && targetReal.startsWith(`${root}${path.sep}`));
    return isDirectOrNested;
  });
}

export function safeCleanupTempWorkspace(
  workspacePath: string,
  options?: {
    expectedRoot?: string;
    feature?: string;
    botId?: string;
    jobId?: string;
    allowActiveCleanup?: boolean;
    observer?: TempObservabilityObserver;
  }
): boolean {
  const feature = options?.feature || 'temp-cleanup';
  const raw = String(workspacePath ?? '').trim();
  if (!raw) return false;

  if (!isOwnedTempWorkspace(raw, options?.expectedRoot)) {
    const err = new TempDirectoryError(
      'ERR_TEMP_UNSAFE_CLEANUP',
      `Menolak penghapusan direktori di luar kepemilikan CUYARA temp workspace: "${raw}"`,
      { targetPath: raw, feature }
    );
    emitTempEvent(
      {
        event: 'TEMP_WORKSPACE_CLEANUP_FAILED',
        feature,
        botId: options?.botId,
        jobId: options?.jobId,
        tempRoot: options?.expectedRoot || lastResolvedTempRoot || '',
        workspaceName: path.basename(raw),
        success: false,
        errorCode: err.code,
        errorMessage: err.message,
      },
      options?.observer
    );
    throw err;
  }

  const resolved = path.resolve(raw);
  if (!options?.allowActiveCleanup && isTempWorkspaceActive(resolved)) {
    return false;
  }

  try {
    if (!fs.existsSync(resolved)) {
      activeWorkspaces.delete(resolved);
      return true;
    }
    fs.rmSync(resolved, { recursive: true, force: true });
    const removed = !fs.existsSync(resolved);
    if (removed) {
      activeWorkspaces.delete(resolved);
    }
    return removed;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err ?? 'Unknown cleanup failure');
    emitTempEvent(
      {
        event: 'TEMP_WORKSPACE_CLEANUP_FAILED',
        feature,
        botId: options?.botId,
        jobId: options?.jobId,
        tempRoot: options?.expectedRoot || path.dirname(resolved),
        workspaceName: path.basename(resolved),
        success: false,
        errorCode: extractErrnoCode(err) || 'ERR_CLEANUP',
        errorMessage: msg,
      },
      options?.observer
    );
    return false;
  }
}

export function createTempWorkspace(options?: CreateTempWorkspaceOptions): TempWorkspace {
  const activeTrace = getActiveJobTraceContext();
  const feature = options?.feature || 'media';
  const botId = options?.botId ?? activeTrace?.botId;
  const jobId = options?.jobId || activeTrace?.jobId || crypto.randomUUID().slice(0, 12);
  let rootDir = ensureTempRoot({
    tempRoot: options?.tempRoot,
    feature,
    botId,
    syncProcessEnv: options?.syncProcessEnv,
    strictEnvTempDir: options?.strictEnvTempDir,
    ignoreEnvOverride: options?.ignoreEnvOverride,
  });

  const normalizedPrefix = normalizeWorkspacePrefix(options?.prefix, feature, botId);
  const createdAtMs = Date.now();
  let workspacePath = '';

  const createInRoot = (targetRoot: string): string => {
    fs.mkdirSync(targetRoot, { recursive: true, mode: 0o700 });
    const created = fs.mkdtempSync(path.join(targetRoot, normalizedPrefix));
    try {
      fs.chmodSync(created, 0o700);
    } catch {
      // Ignore chmod failure on platforms/FS without POSIX permissions
    }
    return created;
  };

  try {
    workspacePath = createInRoot(rootDir);
  } catch (err) {
    const errno = extractErrnoCode(err);
    const canRecoverFallback =
      !options?.tempRoot &&
      (options?.ignoreEnvOverride || !String(process.env.CUYARA_TEMP_DIR ?? '').trim()) &&
      (errno === 'EACCES' || errno === 'EPERM' || errno === 'EROFS' || errno === 'ENOENT');

    let recovered = false;
    if (canRecoverFallback) {
      lastResolvedTempRoot = null;
      try {
        const fallbackRoot = ensureTempRoot({
          feature,
          botId,
          syncProcessEnv: options?.syncProcessEnv,
          strictEnvTempDir: options?.strictEnvTempDir,
          ignoreEnvOverride: options?.ignoreEnvOverride,
        });
        if (fallbackRoot !== rootDir || errno === 'ENOENT') {
          rootDir = fallbackRoot;
          workspacePath = createInRoot(rootDir);
          recovered = true;
        }
      } catch {
        // Report original root error cleanly below if fallback recovery also failed
      }
    }

    if (!recovered) {
      const wrapped = classifyFsFailure(
        err,
        path.join(rootDir, normalizedPrefix),
        'membuat workspace sementara',
        feature
      );
      emitTempEvent(
        {
          event: 'TEMP_OPERATION_FAILED',
          feature,
          botId,
          jobId,
          tempRoot: rootDir,
          success: false,
          errorCode: wrapped.code,
          errorMessage: wrapped.message,
        },
        options?.observer
      );
      throw wrapped;
    }
  }

  const resolvedWorkspacePath = path.resolve(workspacePath);
  const activeInfo: ActiveTempWorkspaceInfo = {
    path: resolvedWorkspacePath,
    rootDir,
    feature,
    botId,
    jobId,
    createdAtMs,
  };
  activeWorkspaces.set(resolvedWorkspacePath, activeInfo);
  try {
    const real = fs.realpathSync(resolvedWorkspacePath);
    if (real !== resolvedWorkspacePath) {
      activeWorkspaces.set(real, activeInfo);
    }
  } catch {
    // Ignore realpath failure
  }

  const workspaceName = path.basename(resolvedWorkspacePath);
  if (activeTrace?.traceStore) {
    activeTrace.traceStore.attachTempWorkspace(activeTrace.traceId, workspaceName);
    activeTrace.traceStore.appendEvent(activeTrace.traceId, {
      eventType: 'PROCESSING',
      stage: `TEMP_WORKSPACE:${feature}`,
      message: `Temp workspace dibuat (${workspaceName})`,
      attempt: activeTrace.attempt,
      attemptId: activeTrace.attemptId,
    });
  }

  emitTempEvent(
    {
      event: 'TEMP_WORKSPACE_CREATED',
      feature,
      botId,
      jobId,
      tempRoot: rootDir,
      workspaceName,
      success: true,
    },
    options?.observer
  );

  let cleaned = false;
  const cleanup = (): boolean => {
    activeWorkspaces.delete(resolvedWorkspacePath);
    try {
      if (fs.existsSync(resolvedWorkspacePath)) {
        const real = fs.realpathSync(resolvedWorkspacePath);
        activeWorkspaces.delete(real);
      }
    } catch {
      // Ignore realpath error
    }

    if (cleaned && !fs.existsSync(resolvedWorkspacePath)) {
      return true;
    }
    const ok = safeCleanupTempWorkspace(resolvedWorkspacePath, {
      expectedRoot: rootDir,
      feature,
      botId,
      jobId,
      allowActiveCleanup: true,
      observer: options?.observer,
    });
    cleaned = ok;
    if (ok) {
      emitTempEvent(
        {
          event: 'TEMP_WORKSPACE_CLEANED',
          feature,
          botId,
          jobId,
          tempRoot: rootDir,
          workspaceName: path.basename(resolvedWorkspacePath),
          durationMs: Math.max(0, Date.now() - createdAtMs),
          success: true,
        },
        options?.observer
      );
    }
    return ok;
  };

  return {
    path: resolvedWorkspacePath,
    rootDir,
    feature,
    botId,
    jobId,
    createdAtMs,
    cleanup,
  };
}

export async function withTempWorkspace<T>(
  options: CreateTempWorkspaceOptions | string,
  fn: (workspace: TempWorkspace) => Promise<T> | T
): Promise<T> {
  const opts: CreateTempWorkspaceOptions =
    typeof options === 'string' ? { feature: options } : options;
  const workspace = createTempWorkspace(opts);

  const runWithOptionalTimeout = async (): Promise<T> => {
    const timeoutMs =
      typeof opts.timeoutMs === 'number' && Number.isFinite(opts.timeoutMs) && opts.timeoutMs > 0
        ? Math.max(10, Math.floor(opts.timeoutMs))
        : 0;
    if (timeoutMs === 0 && !opts.signal) {
      return await fn(workspace);
    }

    return await new Promise<T>((resolve, reject) => {
      let settled = false;
      let timer: ReturnType<typeof setTimeout> | null = null;

      const onAbort = () => {
        if (settled) return;
        settled = true;
        if (timer) clearTimeout(timer);
        reject(new Error(`Operasi media (${workspace.feature}) dibatalkan (signal aborted).`));
      };

      if (opts.signal) {
        if (opts.signal.aborted) {
          onAbort();
          return;
        }
        opts.signal.addEventListener('abort', onAbort, { once: true });
      }

      if (timeoutMs > 0) {
        timer = setTimeout(() => {
          if (settled) return;
          settled = true;
          opts.signal?.removeEventListener('abort', onAbort);
          const timeoutErr = new Error(
            `Operasi media (${workspace.feature}) melewati batas waktu ${timeoutMs}ms.`
          );
          timeoutErr.name = 'TimeoutError';
          reject(timeoutErr);
        }, timeoutMs);
      }

      Promise.resolve()
        .then(() => fn(workspace))
        .then(
          (val) => {
            if (settled) return;
            settled = true;
            if (timer) clearTimeout(timer);
            opts.signal?.removeEventListener('abort', onAbort);
            resolve(val);
          },
          (err) => {
            if (settled) return;
            settled = true;
            if (timer) clearTimeout(timer);
            opts.signal?.removeEventListener('abort', onAbort);
            reject(err);
          }
        );
    });
  };

  try {
    return await runWithOptionalTimeout();
  } catch (err) {
    emitTempEvent(
      {
        event: 'TEMP_OPERATION_FAILED',
        feature: workspace.feature,
        botId: workspace.botId,
        jobId: workspace.jobId,
        tempRoot: workspace.rootDir,
        workspaceName: path.basename(workspace.path),
        durationMs: Math.max(0, Date.now() - workspace.createdAtMs),
        success: false,
        errorCode: err instanceof TempDirectoryError ? err.code : extractErrnoCode(err) || 'ERR_OP',
        errorMessage: err instanceof Error ? err.message : String(err ?? 'Unknown error'),
      },
      opts.observer
    );
    throw err;
  } finally {
    try {
      workspace.cleanup();
    } catch {
      // Never mask original processing outcome if cleanup fails on unexpected error
    }
  }
}

export function withTempWorkspaceSync<T>(
  options: CreateTempWorkspaceOptions | string,
  fn: (workspace: TempWorkspace) => T
): T {
  const opts: CreateTempWorkspaceOptions =
    typeof options === 'string' ? { feature: options } : options;
  const workspace = createTempWorkspace(opts);
  try {
    return fn(workspace);
  } catch (err) {
    emitTempEvent(
      {
        event: 'TEMP_OPERATION_FAILED',
        feature: workspace.feature,
        botId: workspace.botId,
        jobId: workspace.jobId,
        tempRoot: workspace.rootDir,
        workspaceName: path.basename(workspace.path),
        durationMs: Math.max(0, Date.now() - workspace.createdAtMs),
        success: false,
        errorCode: err instanceof TempDirectoryError ? err.code : extractErrnoCode(err) || 'ERR_OP',
        errorMessage: err instanceof Error ? err.message : String(err ?? 'Unknown error'),
      },
      opts.observer
    );
    throw err;
  } finally {
    try {
      workspace.cleanup();
    } catch {
      // Never mask original processing outcome if cleanup fails
    }
  }
}

export function prepareMediaDownloadTempEnvironment(
  feature = 'whatsapp-media-download',
  options?: { botId?: string; tempRoot?: string }
): string {
  const root = ensureTempRoot({
    feature,
    botId: options?.botId,
    tempRoot: options?.tempRoot,
  });
  installOsTmpdirBridge();
  return root;
}

export function prepareBaileysMediaTempEnvironment(
  feature = 'whatsapp-baileys-media',
  options?: { botId?: string; tempRoot?: string }
): string {
  const root = ensureTempRoot({
    feature,
    botId: options?.botId,
    tempRoot: options?.tempRoot,
  });
  installOsTmpdirBridge();
  return root;
}

export function isBaileysMediaPayload(content: unknown): boolean {
  if (!content || typeof content !== 'object') return false;
  const record = content as Record<string, unknown>;
  return (
    'image' in record ||
    'video' in record ||
    'audio' in record ||
    'sticker' in record ||
    'document' in record ||
    'ptv' in record ||
    'product' in record
  );
}

export async function withScopedBaileysTempWorkspace<T>(
  options: CreateTempWorkspaceOptions | string,
  fn: (workspace: TempWorkspace) => Promise<T> | T
): Promise<T> {
  installOsTmpdirBridge();
  const opts: CreateTempWorkspaceOptions =
    typeof options === 'string' ? { feature: options } : options;
  return await withTempWorkspace(opts, async (workspace) => {
    return await baileysTempScopeStorage.run(workspace.path, () => fn(workspace));
  });
}

const BAILEYS_MEDIA_TEMP_WRAPPED = Symbol.for('cuyara.baileysMediaTempWrapped');

export function wrapBaileysSocketMediaTemp<
  TSocket extends { sendMessage?: (...args: never[]) => Promise<unknown> } | null | undefined,
>(sock: TSocket, options?: { botId?: string; tempRoot?: string }): TSocket {
  if (!sock || typeof sock.sendMessage !== 'function') return sock;
  const flagged = sock as unknown as Record<symbol, unknown>;
  if (flagged[BAILEYS_MEDIA_TEMP_WRAPPED]) return sock;

  const rawSendMessage = sock.sendMessage.bind(sock) as (
    ...args: unknown[]
  ) => Promise<unknown>;
  const wrappedSendMessage = async (...args: unknown[]) => {
    const content = args[1];
    if (!isBaileysMediaPayload(content)) {
      return await rawSendMessage(...args);
    }
    if (getActiveScopedBaileysTempDir()) {
      prepareBaileysMediaTempEnvironment('baileys-send-media', options);
      return await rawSendMessage(...args);
    }
    return await withScopedBaileysTempWorkspace(
      { feature: 'baileys-send-media', botId: options?.botId, tempRoot: options?.tempRoot },
      async () => await rawSendMessage(...args)
    );
  };

  Object.defineProperty(sock, BAILEYS_MEDIA_TEMP_WRAPPED, {
    value: true,
    enumerable: false,
    configurable: true,
  });
  sock.sendMessage = wrappedSendMessage as NonNullable<TSocket>['sendMessage'];
  return sock;
}

export function cleanupStaleTempWorkspaces(
  maxAgeMs = 6 * 60 * 60 * 1000,
  options?: ResolveTempRootOptions
): { tempRoot: string; removedCount: number; failedCount: number; skippedActiveCount: number } {
  const rootDir = ensureTempRoot({
    ...options,
    feature: options?.feature || 'stale-temp-cleanup',
  });
  let removedCount = 0;
  let failedCount = 0;
  let skippedActiveCount = 0;
  const cutoff = Date.now() - Math.max(0, maxAgeMs);

  let entries: fs.Dirent[] = [];
  try {
    entries = fs.readdirSync(rootDir, { withFileTypes: true });
  } catch {
    return { tempRoot: rootDir, removedCount: 0, failedCount: 0, skippedActiveCount: 0 };
  }

  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    if (!entry.name.startsWith(CUYARA_TEMP_WORKSPACE_PREFIX)) continue;
    const candidate = path.join(rootDir, entry.name);
    if (isTempWorkspaceActive(candidate)) {
      skippedActiveCount += 1;
      continue;
    }
    try {
      const stat = fs.statSync(candidate);
      if (stat.mtimeMs > cutoff) continue;
      if (safeCleanupTempWorkspace(candidate, { expectedRoot: rootDir, feature: 'stale-temp-cleanup' })) {
        removedCount += 1;
        emitTempEvent({
          event: 'TEMP_STALE_CLEANED',
          feature: 'stale-temp-cleanup',
          tempRoot: rootDir,
          workspaceName: entry.name,
          success: true,
        });
      } else {
        failedCount += 1;
      }
    } catch {
      failedCount += 1;
    }
  }

  return { tempRoot: rootDir, removedCount, failedCount, skippedActiveCount };
}
