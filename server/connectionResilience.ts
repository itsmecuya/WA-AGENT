import fs from 'node:fs';
import path from 'node:path';
import { DisconnectReason } from '@whiskeysockets/baileys';
import type {
  AuthSessionStatus,
  BotConnectionState,
  BotDesiredState,
  BotRuntimeLifecycleState,
  ConnectionNetworkState,
  ConnectionSessionState,
  UnifiedConnectionState,
} from './types.ts';

export interface ParsedCredsCheck {
  valid: boolean;
  registered: boolean;
  meId: string | null;
  hasAccountIdentity?: boolean;
}

export function parseAuthCredsJson(raw: string): ParsedCredsCheck {
  if (!raw || raw.trim().length < 2) {
    return { valid: false, registered: false, meId: null, hasAccountIdentity: false };
  }
  try {
    const parsed = JSON.parse(raw) as {
      registered?: unknown;
      me?: { id?: unknown };
      account?: unknown;
      signalIdentities?: unknown;
    };
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { valid: false, registered: false, meId: null, hasAccountIdentity: false };
    }
    const meId =
      parsed.me && typeof parsed.me.id === 'string' && parsed.me.id.trim().length > 0
        ? parsed.me.id.trim()
        : null;
    const hasAccount = Boolean(
      parsed.account && typeof parsed.account === 'object' && !Array.isArray(parsed.account)
    );
    const hasSignalIdentities =
      Array.isArray(parsed.signalIdentities) && parsed.signalIdentities.length > 0;
    // Note: Baileys 7.0.2 QR pairing (configureSuccessfulPairing) saves `me`, `account`, and `signalIdentities`
    // WITHOUT setting `creds.registered = true` (only Pairing Code sets `creds.registered = true`).
    // Unconfirmed Pairing Code temp state sets `me: { id, name: '~' }` BEFORE `account`/`signalIdentities` arrive.
    const registered = Boolean(
      meId && (parsed.registered === true || hasAccount || hasSignalIdentities)
    );
    return {
      valid: true,
      registered,
      meId,
      hasAccountIdentity: Boolean(registered || hasAccount || hasSignalIdentities),
    };
  } catch {
    return { valid: false, registered: false, meId: null, hasAccountIdentity: false };
  }
}

export function getKernelBootId(): string {
  try {
    const raw = fs.readFileSync('/proc/sys/kernel/random/boot_id', 'utf8').trim();
    if (raw) return raw;
  } catch {
    // Non-Linux or restricted procfs environment
  }
  return '';
}

export function fsyncDirectorySafe(dirPath: string): void {
  try {
    const dirFd = fs.openSync(dirPath, 'r');
    try {
      fs.fsyncSync(dirFd);
    } finally {
      fs.closeSync(dirFd);
    }
  } catch {
    // Non-fatal on filesystems or platforms that do not allow directory fsync
  }
}

export function atomicWriteFileWithFsync(targetPath: string, content: string): void {
  const dir = path.dirname(targetPath);
  fs.mkdirSync(dir, { recursive: true });
  const tmpPath = `${targetPath}.tmp.${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2, 8)}`;
  const fd = fs.openSync(tmpPath, 'w', 0o600);
  try {
    fs.writeFileSync(fd, content, 'utf8');
    fs.fsyncSync(fd);
  } catch (err) {
    try {
      fs.closeSync(fd);
    } catch {
      // Ignore close error
    }
    try {
      fs.unlinkSync(tmpPath);
    } catch {
      // Ignore cleanup error
    }
    throw err;
  }
  fs.closeSync(fd);
  fs.renameSync(tmpPath, targetPath);
  try {
    fs.chmodSync(targetPath, 0o600);
  } catch {
    // Ignore chmod error on constrained mounts
  }
  fsyncDirectorySafe(dir);
}

export type DisconnectClassification =
  | 'LOGGED_OUT'
  | 'SESSION_REPLACED'
  | 'RESTART_REQUIRED'
  | 'NETWORK_OUTAGE'
  | 'TRANSIENT_SOCKET';

const NETWORK_ERROR_REGEX =
  /enotfound|eai_again|enetunreach|enetdown|ehostunreach|econnrefused|econnreset|econnaborted|etimedout|epipe|timed out|connection terminated|connection failure|connection lost|connection closed|stream errored|websocket|network is unreachable|socket hang up|fetch failed|getaddrinfo|internet|offline|dns|\b408\b|\b428\b|\b502\b|\b503\b|\b504\b/i;

export function isNetworkErrorText(message: string | undefined | null): boolean {
  if (!message) return false;
  return NETWORK_ERROR_REGEX.test(message);
}

export function classifyBaileysDisconnect(input: {
  statusCode?: number;
  errorMessage?: string | null;
  networkOnlineHint?: boolean | null;
}): DisconnectClassification {
  const { statusCode, errorMessage, networkOnlineHint } = input;

  if (statusCode === DisconnectReason.loggedOut) {
    return 'LOGGED_OUT';
  }
  if (statusCode === DisconnectReason.connectionReplaced) {
    return 'SESSION_REPLACED';
  }
  if (statusCode === DisconnectReason.restartRequired) {
    return 'RESTART_REQUIRED';
  }
  if (networkOnlineHint === false) {
    return 'NETWORK_OUTAGE';
  }
  if (isNetworkErrorText(errorMessage)) {
    return 'NETWORK_OUTAGE';
  }
  return 'TRANSIENT_SOCKET';
}

export function computeResilientReconnectDelayMs(options: {
  attempt: number;
  isRestartRequired?: boolean;
  isOffline?: boolean;
  jitterRandom?: number;
}): number {
  if (options.isRestartRequired) {
    return 800;
  }
  const safeAttempt = Math.max(1, Math.floor(options.attempt || 1));
  if (options.isOffline) {
    const offlineScheduleMs = [5_000, 10_000, 15_000, 20_000, 30_000];
    return offlineScheduleMs[Math.min(offlineScheduleMs.length - 1, safeAttempt - 1)] ?? 30_000;
  }

  // Smooth escalation: 2s -> 4s -> 8s -> 15s -> 30s -> 45s -> 60s max (+ bounded ±15% jitter)
  const scheduleMs = [2_000, 4_000, 8_000, 15_000, 30_000, 45_000, 60_000];
  const base = scheduleMs[Math.min(scheduleMs.length - 1, safeAttempt - 1)] ?? 60_000;
  const rand =
    typeof options.jitterRandom === 'number' && Number.isFinite(options.jitterRandom)
      ? Math.max(0, Math.min(1, options.jitterRandom))
      : Math.random();
  const jittered = Math.round(base * (0.85 + rand * 0.3));
  return Math.max(1_000, Math.min(60_000, jittered));
}

export function normalizeConnectionNetworkState(
  networkOnline: boolean | null,
  transport?: string | null
): ConnectionNetworkState {
  if (networkOnline === false) return 'OFFLINE';
  if (networkOnline === true) {
    const upper = String(transport ?? '').toUpperCase();
    if (upper.includes('WIFI')) return 'ONLINE_WIFI';
    if (upper.includes('CELL')) return 'ONLINE_CELLULAR';
    return 'ONLINE_OTHER';
  }
  return 'UNKNOWN';
}

export function resolveConnectionSessionState(input: {
  connectionState: BotConnectionState;
  hasRegisteredCreds: boolean;
  hasCredsFile: boolean;
}): ConnectionSessionState {
  if (input.connectionState === 'LOGGED_OUT') {
    return 'INVALID_LOGGED_OUT';
  }
  if (input.hasRegisteredCreds) {
    return 'VALID';
  }
  if (input.hasCredsFile) {
    return 'UNREGISTERED';
  }
  return 'NONE';
}

export function resolveAuthSessionStatus(input: {
  connectionState: BotConnectionState;
  runtimeState?: BotRuntimeLifecycleState;
  hasRegisteredCreds: boolean;
  hasCredsFile: boolean;
  reconnectRecoveryStatus?: string;
}): AuthSessionStatus {
  if (input.connectionState === 'LOGGED_OUT') {
    return 'AUTH_SESSION_INVALID';
  }
  const activelyConnectingOrReconnecting =
    input.connectionState === 'RECONNECTING' ||
    input.connectionState === 'CONNECTING' ||
    input.runtimeState === 'STARTING' ||
    input.runtimeState === 'RECONNECTING' ||
    (input.reconnectRecoveryStatus === 'RESTORING_SESSION' &&
      input.runtimeState !== 'STOPPED' &&
      input.connectionState !== 'DISCONNECTED');
  if ((input.hasRegisteredCreds || input.hasCredsFile) && activelyConnectingOrReconnecting) {
    return 'AUTH_SESSION_RESTORING';
  }
  if (input.hasRegisteredCreds) {
    return 'AUTH_SESSION_VALID';
  }
  if (input.hasCredsFile) {
    return 'AUTH_SESSION_PRESENT';
  }
  return 'AUTH_SESSION_MISSING';
}

export function resolveUnifiedConnectionState(input: {
  connectionState: BotConnectionState;
  desiredState: BotDesiredState;
  runtimeState: BotRuntimeLifecycleState;
  sessionState: ConnectionSessionState;
  networkState: ConnectionNetworkState;
  reconnectRecoveryStatus?: string;
}): UnifiedConnectionState {
  if (input.connectionState === 'LOGGED_OUT' || input.sessionState === 'INVALID_LOGGED_OUT') {
    return 'SESSION_INVALID';
  }
  if (input.connectionState === 'CONNECTED') {
    return 'CONNECTED';
  }
  if (
    input.connectionState === 'NETWORK_OFFLINE' ||
    (input.networkState === 'OFFLINE' &&
      input.desiredState === 'STARTED' &&
      input.sessionState === 'VALID')
  ) {
    return 'NETWORK_OFFLINE';
  }
  if (input.reconnectRecoveryStatus === 'RESTORING_SESSION') {
    return 'SESSION_RESTORING';
  }
  if (input.connectionState === 'RECONNECTING') {
    return 'RECONNECTING';
  }
  if (
    input.connectionState === 'CONNECTING' ||
    input.connectionState === 'QR_REQUIRED' ||
    input.connectionState === 'PAIRING_CODE_REQUIRED'
  ) {
    return input.runtimeState === 'STARTING' ? 'STARTING' : 'CONNECTING';
  }
  if (input.connectionState === 'ERROR') {
    if (input.reconnectRecoveryStatus === 'EXHAUSTED') {
      return 'RECOVERY_FAILED';
    }
    return 'ERROR';
  }
  if (input.desiredState === 'STARTED' && input.runtimeState === 'STARTING') {
    return input.sessionState === 'VALID' ? 'SESSION_RESTORING' : 'STARTING';
  }
  return 'STOPPED';
}
