/**
 * Central in-memory session token, short-lived media ticket, local Android loopback token,
 * and backend URL configuration.
 * Secrets & session tokens are NEVER written to browser localStorage/sessionStorage.
 */

import type {
  LanPairingChallengeInfo,
  LanPermissionScope,
  LanRemoteAuditEntry,
  RemotePermissionScope,
} from './autoReadStoryTypes';

export interface AuthUserAccount {
  id: string;
  username: string;
  displayName: string;
  role: 'ADMIN' | 'USER';
  disabled: boolean;
  maxBots: number;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface AuthStatusPayload {
  authEnforced: boolean;
  hasUsers: boolean;
  hasPrimaryOwner?: boolean;
  primaryOwnerDisplayName?: string | null;
  hasEnvAdminPasscode: boolean;
  allowSelfRegistration: boolean;
  defaultMaxBotsPerUser: number;
  localOwnerConfigured?: boolean;
  localModePromptSetup?: boolean;
  isRemoteClient?: boolean;
  remoteHostId?: string | null;
  effectiveRole?: 'OWNER' | 'ADMIN' | 'OPERATOR' | 'USER' | null;
  user: AuthUserAccount | null;
}

export interface AuthPolicyPayload {
  version: 1;
  allowSelfRegistration: boolean;
  defaultMaxBotsPerUser: number;
}

export interface LocalOwnerStatusPayload {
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
  storageMode?: 'ANDROID_KEYSTORE' | 'ENV_SECRET' | 'LOCAL_KEY_FILE' | 'KEYSTORE_FAILED';
  keystoreAvailable?: boolean;
  keystoreErrorCode?: string;
  keystoreWarning?: string | null;
  localModePromptSetup: boolean;
  whatsappRecoveryPending: boolean;
  lockFileUnreadable?: boolean;
  lockFileError?: string | null;
  isLanClient?: boolean;
  lanTokenLabel?: string | null;
  lanTokenExpiresAtMs?: number | null;
  isRemoteClient?: boolean;
  remoteDeviceId?: string | null;
  remoteDeviceName?: string | null;
  remoteScope?: RemotePermissionScope | null;
  remoteTransport?: 'REMOTE_TUNNEL' | 'REMOTE_DIRECT' | null;
  remoteHostId?: string | null;
  remoteTokenExpiresAtMs?: number | null;
  remoteTokenVersion?: number | null;
}

export interface LanDashboardTokenInfo {
  id: string;
  label: string;
  tokenPreview: string;
  botId?: string;
  scope?: LanPermissionScope;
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

export interface LanDashboardStatusPayload {
  running: boolean;
  port: number;
  primaryIp: string | null;
  lanIps: string[];
  primaryUrl: string | null;
  localUrl: string;
  activeTokenCount: number;
  tokens: LanDashboardTokenInfo[];
  pairings?: LanPairingChallengeInfo[];
  auditLogs?: LanRemoteAuditEntry[];
  publicExposureBlocked: boolean;
  ownerLockConfigured: boolean;
}

import './reliabilityBridge';
import {
  backendReliability,
  classifyApiFailure,
  createCorrelationId,
  type HealthProbeResult,
} from './backendReliability';

let inMemorySessionToken: string | null = null;
let inMemoryOwnerToken: string | null = null;
let inMemoryOwnerReauthToken: string | null = null;
let inMemoryOwnerReauthExpiresAt = 0;
let inMemoryDashboardToken: string | null = null;
let inMemoryRemoteToken: string | null = null;
let inMemoryPendingRemotePairingCode: string | null = null;
let dashboardTokenCapturedFromUrl = false;
let inMemoryMediaTicket = '';
let inMemoryMediaTicketBotId = '';
let inMemoryMediaTicketExpiresAt = 0;
let inMemoryBackendBaseUrl: string | null = null;
let inMemoryLocalRuntimeOverride: LocalRuntimeStatusPayload | null = null;

const unauthorizedListeners = new Set<() => void>();
const ownerLockedListeners = new Set<() => void>();
const ownerReauthListeners = new Set<(message?: string) => void>();
const dashboardTokenInvalidListeners = new Set<(message?: string) => void>();
const remoteTokenInvalidListeners = new Set<(message?: string) => void>();
const mediaTicketListeners = new Set<(ticket: string) => void>();
const localRuntimeStatusListeners = new Set<(status: LocalRuntimeStatusPayload | null) => void>();

export const CANONICAL_REMOTE_PROXY_ORIGIN = 'https://itsmecuya.vercel.app';

export function isWorkersDevHostname(rawHostname: string): boolean {
  const host = String(rawHostname ?? '')
    .trim()
    .toLowerCase()
    .replace(/^\.+|\.+$/g, '')
    .replace(/^\[|\]$/g, '');
  return host === 'workers.dev' || host.endsWith('.workers.dev');
}

export function isWorkersDevUrl(rawUrl: string | null | undefined): boolean {
  const trimmed = String(rawUrl ?? '').trim();
  if (!trimmed) return false;
  try {
    return isWorkersDevHostname(new URL(trimmed).hostname);
  } catch {
    return /(?:^|[/.])workers\.dev(?:[:/?#]|$)/i.test(trimmed);
  }
}

export function getRemoteBasePathPrefix(): string {
  if (typeof window === 'undefined') return '';
  const match = /^\/remote\/([^/]+)(?:\/|$)/.exec(window.location.pathname || '');
  if (!match || !match[1]) return '';
  return `/remote/${match[1]}`;
}

export function isRemoteRelayUrlPath(): boolean {
  return getRemoteBasePathPrefix().length > 0;
}

export function isRemoteBrowserClient(): boolean {
  if (typeof window === 'undefined') return false;
  if (isRemoteRelayUrlPath()) return true;
  if (isAndroidAssetOrigin() || isLocalEmbeddedAndroidMode()) return false;
  if (isLanBrowserOrigin()) return false;
  const host = window.location.hostname.toLowerCase();
  if (host === 'localhost' || host === '127.0.0.1' || host === '::1') return false;
  return Boolean(inMemoryRemoteToken || inMemoryPendingRemotePairingCode);
}

function captureDashboardTokenFromUrlOnce(): void {
  if (dashboardTokenCapturedFromUrl || typeof window === 'undefined') return;
  dashboardTokenCapturedFromUrl = true;
  try {
    const url = new URL(window.location.href);
    let dirty = false;
    const dt = url.searchParams.get('dt')?.trim();
    if (dt) {
      inMemoryDashboardToken = dt;
      url.searchParams.delete('dt');
      dirty = true;
    }
    const rt = url.searchParams.get('rt')?.trim();
    if (rt) {
      inMemoryRemoteToken = rt;
      url.searchParams.delete('rt');
      dirty = true;
    }
    const rtPair = url.searchParams.get('rt_pair')?.trim();
    if (rtPair) {
      inMemoryPendingRemotePairingCode = rtPair
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, '');
      url.searchParams.delete('rt_pair');
      dirty = true;
    }
    if (dirty) {
      const nextUrl = `${url.pathname}${url.searchParams.toString() ? `?${url.searchParams.toString()}` : ''}${url.hash}`;
      window.history.replaceState(null, '', nextUrl);
    }
  } catch {
    // Ignore malformed URL in non-standard environments
  }
}

captureDashboardTokenFromUrlOnce();

export function isAndroidAssetOrigin(): boolean {
  return (
    typeof window !== 'undefined' &&
    window.location?.origin === 'https://appassets.androidplatform.net'
  );
}

export function getLocalRuntimeUrl(): string {
  if (typeof window === 'undefined') return '';
  try {
    const bridgeUrl = window.__CuyaraCoreSystemBridge?.getLocalRuntimeUrl?.();
    if (bridgeUrl && bridgeUrl.trim()) {
      return bridgeUrl.trim().replace(/\/+$/, '');
    }
  } catch {
    // Ignore
  }
  if (inMemoryLocalRuntimeOverride?.state === 'LISTENING' && inMemoryLocalRuntimeOverride.localUrl) {
    return inMemoryLocalRuntimeOverride.localUrl.trim().replace(/\/+$/, '');
  }
  if (
    isLocalEmbeddedAndroidMode() &&
    (window.location.hostname === '127.0.0.1' || window.location.hostname === 'localhost')
  ) {
    return window.location.origin;
  }
  return '';
}

export function getLocalAuthToken(): string {
  if (typeof window === 'undefined') return '';
  try {
    const token = window.__CuyaraCoreSystemBridge?.getLocalAuthToken?.();
    return token ? token.trim() : '';
  } catch {
    return '';
  }
}

export interface LocalRuntimeStatusPayload {
  state: 'STOPPED' | 'EXTRACTING' | 'STARTING' | 'RESTARTING' | 'LISTENING' | 'ERROR' | string;
  port: number;
  localUrl: string;
  lastError?: string | null;
  startedAtMs?: number | null;
  readyAtMs?: number | null;
  startupDurationMs?: number | null;
  restartCount?: number | null;
  runtimeEngine?: string;
  instanceId?: string | null;
  heartbeatAtMs?: number | null;
  restartReason?: string | null;
  warningCount?: number;
  lastWarningMessage?: string | null;
  bootRecoveryStatus?: string | null;
  bootRecoveryAtMs?: number | null;
  autoStartEnabled?: boolean;
}

export function onLocalRuntimeStatusChange(
  listener: (status: LocalRuntimeStatusPayload | null) => void
): () => void {
  localRuntimeStatusListeners.add(listener);
  return () => {
    localRuntimeStatusListeners.delete(listener);
  };
}

export function updateLocalRuntimeStatusFromEvent(
  status: Partial<LocalRuntimeStatusPayload> | null | undefined
): LocalRuntimeStatusPayload | null {
  if (status === null) {
    inMemoryLocalRuntimeOverride = null;
    localRuntimeStatusListeners.forEach((cb) => cb(null));
    return null;
  }
  if (!status || typeof status !== 'object') return null;
  const normalized: LocalRuntimeStatusPayload = {
    state: typeof status.state === 'string' ? status.state : 'STARTING',
    port: typeof status.port === 'number' ? status.port : 0,
    localUrl: typeof status.localUrl === 'string' ? status.localUrl.trim().replace(/\/+$/, '') : '',
    lastError: typeof status.lastError === 'string' ? status.lastError : null,
    startedAtMs: typeof status.startedAtMs === 'number' ? status.startedAtMs : null,
    readyAtMs: typeof status.readyAtMs === 'number' ? status.readyAtMs : null,
    startupDurationMs: typeof status.startupDurationMs === 'number' ? status.startupDurationMs : null,
    restartCount: typeof status.restartCount === 'number' ? status.restartCount : null,
    runtimeEngine: typeof status.runtimeEngine === 'string' ? status.runtimeEngine : undefined,
    instanceId: typeof status.instanceId === 'string' && status.instanceId ? status.instanceId : null,
    heartbeatAtMs: typeof status.heartbeatAtMs === 'number' ? status.heartbeatAtMs : null,
    restartReason: typeof status.restartReason === 'string' ? status.restartReason : null,
    warningCount: typeof status.warningCount === 'number' ? status.warningCount : 0,
    lastWarningMessage:
      typeof status.lastWarningMessage === 'string' ? status.lastWarningMessage : null,
    bootRecoveryStatus:
      typeof status.bootRecoveryStatus === 'string' ? status.bootRecoveryStatus : null,
    bootRecoveryAtMs: typeof status.bootRecoveryAtMs === 'number' ? status.bootRecoveryAtMs : null,
    autoStartEnabled:
      typeof status.autoStartEnabled === 'boolean' ? status.autoStartEnabled : undefined,
  };

  if (
    inMemoryLocalRuntimeOverride?.instanceId &&
    normalized.instanceId &&
    normalized.instanceId !== inMemoryLocalRuntimeOverride.instanceId &&
    inMemoryLocalRuntimeOverride.startedAtMs &&
    normalized.startedAtMs &&
    normalized.startedAtMs < inMemoryLocalRuntimeOverride.startedAtMs
  ) {
    return inMemoryLocalRuntimeOverride;
  }

  inMemoryLocalRuntimeOverride = normalized;
  backendReliability.handleLocalRuntimeStatusUpdate(normalized);
  localRuntimeStatusListeners.forEach((cb) => cb(normalized));
  return normalized;
}

export function getLocalRuntimeStatus(): LocalRuntimeStatusPayload | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.__CuyaraCoreSystemBridge?.getLocalRuntimeStatusJson?.();
    if (raw && raw.trim()) {
      const parsed = JSON.parse(raw) as Partial<LocalRuntimeStatusPayload>;
      const bridgeState = typeof parsed.state === 'string' ? parsed.state : 'STARTING';
      const bridgePort = typeof parsed.port === 'number' ? parsed.port : 0;
      const bridgeInstanceId =
        typeof parsed.instanceId === 'string' && parsed.instanceId ? parsed.instanceId : null;
      // Preserve a freshly health-verified LISTENING override for the exact same live port/instance
      // if the Android bridge snapshot temporarily lags behind with RESTARTING/STARTING.
      const overrideHealedSameLiveInstance =
        inMemoryLocalRuntimeOverride?.state === 'LISTENING' &&
        bridgePort > 0 &&
        inMemoryLocalRuntimeOverride.port === bridgePort &&
        (bridgeState === 'RESTARTING' || bridgeState === 'STARTING') &&
        (!bridgeInstanceId ||
          !inMemoryLocalRuntimeOverride.instanceId ||
          bridgeInstanceId === inMemoryLocalRuntimeOverride.instanceId);
      if (overrideHealedSameLiveInstance) {
        return inMemoryLocalRuntimeOverride;
      }
      // Prefer bridge truth if it has a live listening port or override is stale
      if (
        bridgePort > 0 ||
        !inMemoryLocalRuntimeOverride ||
        bridgeState === 'ERROR' ||
        bridgeState === 'STOPPED'
      ) {
        return {
          state: bridgeState,
          port: bridgePort,
          localUrl: typeof parsed.localUrl === 'string' ? parsed.localUrl : '',
          lastError: typeof parsed.lastError === 'string' ? parsed.lastError : null,
          startedAtMs: typeof parsed.startedAtMs === 'number' ? parsed.startedAtMs : null,
          readyAtMs: typeof parsed.readyAtMs === 'number' ? parsed.readyAtMs : null,
          startupDurationMs:
            typeof parsed.startupDurationMs === 'number' ? parsed.startupDurationMs : null,
          restartCount: typeof parsed.restartCount === 'number' ? parsed.restartCount : null,
          runtimeEngine: typeof parsed.runtimeEngine === 'string' ? parsed.runtimeEngine : undefined,
          instanceId: bridgeInstanceId,
          heartbeatAtMs: typeof parsed.heartbeatAtMs === 'number' ? parsed.heartbeatAtMs : null,
          restartReason:
            typeof parsed.restartReason === 'string' ? parsed.restartReason : null,
          warningCount: typeof parsed.warningCount === 'number' ? parsed.warningCount : 0,
          lastWarningMessage:
            typeof parsed.lastWarningMessage === 'string' ? parsed.lastWarningMessage : null,
        };
      }
    }
  } catch {
    // Fall through to in-memory override
  }
  return inMemoryLocalRuntimeOverride;
}

export function isLocalEmbeddedAndroidMode(): boolean {
  if (typeof window === 'undefined') return false;
  const sys = window.__CuyaraCoreSystemBridge;
  if (!sys) return false;
  try {
    if (typeof sys.getLocalAuthToken === 'function' && sys.getLocalAuthToken().trim().length > 0) {
      return true;
    }
    if (typeof sys.getLocalRuntimeUrl === 'function' && sys.getLocalRuntimeUrl().trim().length > 0) {
      return true;
    }
    // Even if boundService is temporarily null during startup or service restart,
    // presence of getLocalRuntimeStatusJson / Android asset origin confirms native embedded mode.
    if (typeof sys.getLocalRuntimeStatusJson === 'function') {
      const raw = sys.getLocalRuntimeStatusJson();
      if (raw && raw.trim().length > 0) return true;
    }
    if (isAndroidAssetOrigin()) {
      return true;
    }
  } catch {
    // Ignore
  }
  return false;
}

export function isLocalEmbeddedRuntimeReady(): boolean {
  if (!isLocalEmbeddedAndroidMode()) return true;
  const status = getLocalRuntimeStatus();
  if (
    status &&
    (status.state === 'RESTARTING' ||
      status.state === 'STARTING' ||
      status.state === 'EXTRACTING' ||
      status.state === 'ERROR' ||
      status.state === 'STOPPED')
  ) {
    return false;
  }
  return getLocalRuntimeUrl().length > 0;
}

export function getLocalEmbeddedUnavailableError(): Error {
  const status = getLocalRuntimeStatus();
  if (status?.state === 'ERROR' && status.lastError) {
    return new Error(`Runtime Node.js lokal Android gagal dimulai: ${status.lastError}`);
  }
  if (status?.state === 'RESTARTING') {
    return new Error(
      'Runtime Node.js lokal Android sedang memulai ulang layanan. Mohon tunggu sebentar...'
    );
  }
  if (status?.state === 'STARTING' || status?.state === 'EXTRACTING') {
    return new Error(
      'Runtime Node.js lokal Android sedang memulai server internal (127.0.0.1). Mohon tunggu beberapa detik...'
    );
  }
  return new Error(
    'Runtime Node.js lokal Android (127.0.0.1) belum aktif atau sedang memulai ulang. Ketuk Restart Runtime Lokal atau tunggu beberapa detik.'
  );
}

export function isLoopbackHostname(rawHostname: string): boolean {
  const host = String(rawHostname ?? '')
    .trim()
    .toLowerCase()
    .replace(/^\[|\]$/g, '');
  return host === 'localhost' || host === '127.0.0.1' || host === '::1';
}

export function isLoopbackHttpOrWsUrl(rawUrl: string | null | undefined): boolean {
  const trimmed = String(rawUrl ?? '').trim();
  if (!trimmed || trimmed.startsWith('//')) return false;
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return false;
  }
  if (
    parsed.protocol !== 'http:' &&
    parsed.protocol !== 'https:' &&
    parsed.protocol !== 'ws:' &&
    parsed.protocol !== 'wss:'
  ) {
    return false;
  }
  // Reject URL authority manipulation such as http://127.0.0.1@evil.com or userinfo injection
  if (parsed.username || parsed.password || trimmed.split(/[/?#]/, 3)[2]?.includes('@')) {
    return false;
  }
  return isLoopbackHostname(parsed.hostname);
}

export function normalizeBackendUrl(raw: string): string {
  const trimmed = String(raw ?? '').trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error('URL server tidak valid. Contoh: https://bot.domainanda.com');
  }
  if (parsed.username || parsed.password || trimmed.split(/[/?#]/, 3)[2]?.includes('@')) {
    throw new Error('URL server tidak boleh menyertakan kredensial (@).');
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('URL server harus menggunakan protokol https:// atau http://.');
  }
  if (parsed.protocol === 'http:') {
    const host = parsed.hostname.toLowerCase();
    const isLocalOrLan =
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '10.0.2.2' ||
      host.startsWith('192.168.') ||
      host.startsWith('10.') ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host);
    if (!isLocalOrLan) {
      throw new Error(
        'Untuk domain publik, wajib gunakan HTTPS (https://...) agar login dan data bot terenkripsi.'
      );
    }
  }
  if (isWorkersDevHostname(parsed.hostname)) {
    throw new Error(
      `Browser tidak boleh terhubung langsung ke domain workers.dev. Gunakan proxy Vercel ${CANONICAL_REMOTE_PROXY_ORIGIN}/remote/{hostId}/.`
    );
  }
  return `${parsed.origin}${parsed.pathname === '/' ? '' : parsed.pathname.replace(/\/+$/, '')}`;
}

function readInitialBackendBaseUrl(): string {
  if (isRemoteRelayUrlPath()) {
    return '';
  }
  const localRuntimeUrl = getLocalRuntimeUrl();
  if (localRuntimeUrl) {
    try {
      return normalizeBackendUrl(localRuntimeUrl);
    } catch {
      return localRuntimeUrl;
    }
  }
  if (isLocalEmbeddedAndroidMode()) {
    return '';
  }
  if (typeof window !== 'undefined') {
    try {
      const nativeUrl = window.__CuyaraCoreSystemBridge?.getBackendUrl?.();
      if (nativeUrl && nativeUrl.trim()) {
        return normalizeBackendUrl(nativeUrl);
      }
    } catch {
      // Ignore malformed native cached URL
    }
  }
  const envUrl =
    typeof import.meta !== 'undefined' &&
    (import.meta as unknown as { env?: Record<string, string | undefined> }).env?.VITE_BACKEND_URL;
  if (envUrl && envUrl.trim()) {
    try {
      return normalizeBackendUrl(envUrl);
    } catch {
      return '';
    }
  }
  return '';
}

export function getBackendBaseUrl(): string {
  if (isRemoteRelayUrlPath()) {
    inMemoryBackendBaseUrl = '';
    return '';
  }
  const localUrl = getLocalRuntimeUrl();
  if (localUrl) {
    inMemoryBackendBaseUrl = localUrl;
    return localUrl;
  }
  if (isLocalEmbeddedAndroidMode()) {
    inMemoryBackendBaseUrl = '';
    return '';
  }
  if (inMemoryBackendBaseUrl === null) {
    inMemoryBackendBaseUrl = readInitialBackendBaseUrl();
  }
  return inMemoryBackendBaseUrl;
}

export function setBackendBaseUrl(rawUrl: string): string {
  const normalized = normalizeBackendUrl(rawUrl);
  inMemoryBackendBaseUrl = normalized;
  if (typeof window !== 'undefined') {
    try {
      window.__CuyaraCoreSystemBridge?.setBackendUrl?.(normalized);
    } catch {
      // Ignore if running in browser preview
    }
  }
  return normalized;
}

function resolveCurrentBrowserOrigin(): string {
  if (typeof window === 'undefined' || !window.location) return '';
  if (window.location.origin && window.location.origin !== 'null') {
    return window.location.origin;
  }
  if (window.location.protocol && window.location.host) {
    return `${window.location.protocol}//${window.location.host}`;
  }
  if (window.location.href) {
    try {
      return new URL(window.location.href).origin;
    } catch {
      return '';
    }
  }
  return '';
}

export function shouldAttachLocalTokenForTarget(targetUrlOrPath?: string): boolean {
  if (isRemoteRelayUrlPath() || isLanBrowserOrigin()) {
    return false;
  }
  const rawTarget = String(targetUrlOrPath ?? '').trim();
  if (rawTarget) {
    // Block protocol-relative //evil.com and explicit external URLs
    if (rawTarget.startsWith('//')) {
      return false;
    }
    if (/^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(rawTarget)) {
      return isLoopbackHttpOrWsUrl(rawTarget);
    }
  }
  const base = getBackendBaseUrl();
  if (base) {
    return isLoopbackHttpOrWsUrl(base);
  }
  const browserOrigin = resolveCurrentBrowserOrigin();
  return isLoopbackHttpOrWsUrl(browserOrigin);
}

export function getApiUrl(pathOrUrl: string): string {
  const trimmed = String(pathOrUrl ?? '').trim();
  if (trimmed.startsWith('//')) {
    return trimmed;
  }
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  const normalizedPath = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  const base = getBackendBaseUrl();
  if (!base) {
    const remotePrefix = getRemoteBasePathPrefix();
    if (
      remotePrefix &&
      normalizedPath !== remotePrefix &&
      !normalizedPath.startsWith(`${remotePrefix}/`)
    ) {
      return `${remotePrefix}${normalizedPath}`;
    }
    return pathOrUrl;
  }
  return `${base}${normalizedPath}`;
}

export function getWsUrl(pathAndQuery: string): string {
  captureDashboardTokenFromUrlOnce();
  const base = getBackendBaseUrl();
  const remotePrefix = !base ? getRemoteBasePathPrefix() : '';

  let targetOriginUrl = '';
  let resolvedPath = pathAndQuery.startsWith('/') ? pathAndQuery : `/${pathAndQuery}`;
  if (base) {
    const u = new URL(base);
    const wsProto = u.protocol === 'https:' ? 'wss:' : 'ws:';
    const basePath = u.pathname === '/' ? '' : u.pathname.replace(/\/+$/, '');
    targetOriginUrl = `${wsProto}//${u.host}${basePath}`;
  } else if (typeof window !== 'undefined') {
    if (
      remotePrefix &&
      resolvedPath !== remotePrefix &&
      !resolvedPath.startsWith(`${remotePrefix}/`)
    ) {
      resolvedPath = `${remotePrefix}${resolvedPath}`;
    }
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    targetOriginUrl = `${protocol}//${window.location.host}`;
  }

  const lt =
    targetOriginUrl && shouldAttachLocalTokenForTarget(targetOriginUrl)
      ? getLocalAuthToken()
      : !targetOriginUrl && shouldAttachLocalTokenForTarget()
        ? getLocalAuthToken()
        : '';
  if (lt && !/[?&]lt=/.test(resolvedPath)) {
    resolvedPath += `${resolvedPath.includes('?') ? '&' : '?'}lt=${encodeURIComponent(lt)}`;
  }
  if (inMemoryDashboardToken && !/[?&]dt=/.test(resolvedPath)) {
    resolvedPath += `${resolvedPath.includes('?') ? '&' : '?'}dt=${encodeURIComponent(inMemoryDashboardToken)}`;
  }
  if (inMemoryRemoteToken && !/[?&]rt=/.test(resolvedPath)) {
    resolvedPath += `${resolvedPath.includes('?') ? '&' : '?'}rt=${encodeURIComponent(inMemoryRemoteToken)}`;
  }
  if (inMemoryOwnerToken && !/[?&]ot=/.test(resolvedPath)) {
    resolvedPath += `${resolvedPath.includes('?') ? '&' : '?'}ot=${encodeURIComponent(inMemoryOwnerToken)}`;
  }

  return targetOriginUrl ? `${targetOriginUrl}${resolvedPath}` : resolvedPath;
}

export function getSessionToken(): string | null {
  return inMemorySessionToken;
}

export function setSessionToken(token: string | null): void {
  inMemorySessionToken = token && token.trim() ? token.trim() : null;
  if (!inMemorySessionToken) {
    inMemoryMediaTicket = '';
    inMemoryMediaTicketBotId = '';
    inMemoryMediaTicketExpiresAt = 0;
  }
}

export function getOwnerToken(): string | null {
  return inMemoryOwnerToken;
}

export function setOwnerToken(token: string | null): void {
  inMemoryOwnerToken = token && token.trim() ? token.trim() : null;
}

export function getOwnerReauthToken(): string | null {
  if (inMemoryOwnerReauthToken && inMemoryOwnerReauthExpiresAt > 0 && Date.now() >= inMemoryOwnerReauthExpiresAt) {
    inMemoryOwnerReauthToken = null;
    inMemoryOwnerReauthExpiresAt = 0;
    return null;
  }
  return inMemoryOwnerReauthToken;
}

export function getOwnerReauthExpiresAt(): number {
  return getOwnerReauthToken() ? inMemoryOwnerReauthExpiresAt : 0;
}

export function setOwnerReauthToken(token: string | null, expiresAtMs?: number): void {
  inMemoryOwnerReauthToken = token && token.trim() ? token.trim() : null;
  inMemoryOwnerReauthExpiresAt = inMemoryOwnerReauthToken
    ? expiresAtMs && expiresAtMs > Date.now()
      ? expiresAtMs
      : Date.now() + 10 * 60_000
    : 0;
}

export function clearOwnerSecurityTokens(): void {
  inMemoryOwnerToken = null;
  inMemoryOwnerReauthToken = null;
  inMemoryOwnerReauthExpiresAt = 0;
}

export function getDashboardToken(): string | null {
  captureDashboardTokenFromUrlOnce();
  return inMemoryDashboardToken;
}

export function setDashboardToken(token: string | null): void {
  inMemoryDashboardToken = token && token.trim() ? token.trim() : null;
}

export function getRemoteToken(): string | null {
  captureDashboardTokenFromUrlOnce();
  return inMemoryRemoteToken;
}

export function setRemoteToken(token: string | null): void {
  inMemoryRemoteToken = token && token.trim() ? token.trim() : null;
}

export function getPendingRemotePairingCode(): string | null {
  captureDashboardTokenFromUrlOnce();
  return inMemoryPendingRemotePairingCode;
}

export function clearPendingRemotePairingCode(): void {
  inMemoryPendingRemotePairingCode = null;
}

export function isLanBrowserOrigin(): boolean {
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname.toLowerCase();
  if (host === 'localhost' || host === '127.0.0.1' || host === '::1' || isAndroidAssetOrigin()) {
    return false;
  }
  return (
    host.startsWith('192.168.') ||
    host.startsWith('10.') ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(host)
  );
}

export function getAuthHeaders(targetUrlOrPath?: string): Record<string, string> {
  captureDashboardTokenFromUrlOnce();
  const headers: Record<string, string> = {};
  const rawTarget = String(targetUrlOrPath ?? '').trim();
  const isCrossOriginExternalTarget =
    rawTarget.startsWith('//') ||
    (/^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(rawTarget) &&
      (() => {
        try {
          const parsed = new URL(rawTarget);
          const expectedBase = getBackendBaseUrl() || resolveCurrentBrowserOrigin();
          return !expectedBase || parsed.origin !== new URL(expectedBase).origin;
        } catch {
          return true;
        }
      })());

  if (isCrossOriginExternalTarget) {
    return headers;
  }

  if (inMemorySessionToken) {
    headers.Authorization = `Bearer ${inMemorySessionToken}`;
  }
  if (shouldAttachLocalTokenForTarget(targetUrlOrPath)) {
    const localToken = getLocalAuthToken();
    if (localToken) {
      headers['x-cuyara-local-token'] = localToken;
    }
  }
  if (inMemoryDashboardToken) {
    headers['x-cuyara-dashboard-token'] = inMemoryDashboardToken;
  }
  if (inMemoryRemoteToken) {
    headers['x-cuyara-remote-token'] = inMemoryRemoteToken;
    headers['x-cuyara-remote-transport'] = isRemoteRelayUrlPath()
      ? 'REMOTE_TUNNEL'
      : 'REMOTE_DIRECT';
  }
  if (inMemoryOwnerToken) {
    headers['x-cuyara-owner-token'] = inMemoryOwnerToken;
  }
  const reauth = getOwnerReauthToken();
  if (reauth) {
    headers['x-cuyara-owner-reauth'] = reauth;
  }
  return headers;
}

export function onUnauthorized(listener: () => void): () => void {
  unauthorizedListeners.add(listener);
  return () => {
    unauthorizedListeners.delete(listener);
  };
}

export function notifyUnauthorized(): void {
  setSessionToken(null);
  unauthorizedListeners.forEach((cb) => cb());
}

export function onOwnerLocked(listener: () => void): () => void {
  ownerLockedListeners.add(listener);
  return () => {
    ownerLockedListeners.delete(listener);
  };
}

export function notifyOwnerLocked(): void {
  clearOwnerSecurityTokens();
  ownerLockedListeners.forEach((cb) => cb());
}

export function onOwnerReauthRequired(listener: (message?: string) => void): () => void {
  ownerReauthListeners.add(listener);
  return () => {
    ownerReauthListeners.delete(listener);
  };
}

export function notifyOwnerReauthRequired(message?: string): void {
  setOwnerReauthToken(null);
  ownerReauthListeners.forEach((cb) => cb(message));
}

export function onDashboardTokenInvalid(listener: (message?: string) => void): () => void {
  dashboardTokenInvalidListeners.add(listener);
  return () => {
    dashboardTokenInvalidListeners.delete(listener);
  };
}

export function notifyDashboardTokenInvalid(message?: string): void {
  setDashboardToken(null);
  dashboardTokenInvalidListeners.forEach((cb) => cb(message));
}

export function onRemoteTokenInvalid(listener: (message?: string) => void): () => void {
  remoteTokenInvalidListeners.add(listener);
  return () => {
    remoteTokenInvalidListeners.delete(listener);
  };
}

export function notifyRemoteTokenInvalid(message?: string): void {
  setRemoteToken(null);
  remoteTokenInvalidListeners.forEach((cb) => cb(message));
}

export function getCachedMediaTicket(): string {
  if (inMemoryMediaTicket && Date.now() < inMemoryMediaTicketExpiresAt - 15_000) {
    return inMemoryMediaTicket;
  }
  return '';
}

export function onMediaTicketChange(listener: (ticket: string) => void): () => void {
  mediaTicketListeners.add(listener);
  return () => {
    mediaTicketListeners.delete(listener);
  };
}

export async function refreshMediaTicket(
  botId?: string,
  options?: { allowCookieSession?: boolean }
): Promise<string> {
  const token = getSessionToken();
  if (!token && !options?.allowCookieSession && !isRemoteBrowserClient()) {
    inMemoryMediaTicket = '';
    return '';
  }
  try {
    const res = await fetch(getApiUrl('/api/auth/media-ticket'), {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeaders(),
      },
      body: JSON.stringify({ botId: botId || undefined }),
    });
    if (!res.ok) return '';
    const data = (await res.json()) as { ticket?: string; expiresInMs?: number };
    if (typeof data.ticket === 'string' && data.ticket) {
      inMemoryMediaTicket = data.ticket;
      inMemoryMediaTicketBotId = botId || '';
      inMemoryMediaTicketExpiresAt = Date.now() + (Number(data.expiresInMs) || 600_000);
      mediaTicketListeners.forEach((cb) => cb(inMemoryMediaTicket));
      return inMemoryMediaTicket;
    }
  } catch {
    // Non-fatal
  }
  return '';
}

export async function ensureMediaTicket(
  botId?: string,
  options?: { allowCookieSession?: boolean }
): Promise<string> {
  if (
    inMemoryMediaTicket &&
    Date.now() < inMemoryMediaTicketExpiresAt - 60_000 &&
    (!botId || inMemoryMediaTicketBotId === botId)
  ) {
    return inMemoryMediaTicket;
  }
  return refreshMediaTicket(botId, options);
}

export function buildAuthenticatedMediaUrl(
  pathOrUrl: string,
  options?: { download?: boolean; botId?: string }
): string {
  const resolvedBaseUrl = getApiUrl(pathOrUrl);
  const trimmedOrig = String(pathOrUrl ?? '').trim();
  const isExternalNonLoopbackOverride =
    trimmedOrig.startsWith('//') ||
    (/^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(trimmedOrig) &&
      (() => {
        try {
          const parsed = new URL(trimmedOrig);
          const expectedBase = getBackendBaseUrl() || resolveCurrentBrowserOrigin();
          return !expectedBase || parsed.origin !== new URL(expectedBase).origin;
        } catch {
          return true;
        }
      })());

  if (isExternalNonLoopbackOverride) {
    return resolvedBaseUrl;
  }

  let out = resolvedBaseUrl;
  const params: string[] = [];
  if (options?.download && !/[?&]download=1\b/.test(out)) {
    params.push('download=1');
  }
  if (options?.botId && !/[?&]botId=/.test(out)) {
    params.push(`botId=${encodeURIComponent(options.botId)}`);
  }
  const mt = getCachedMediaTicket();
  if (mt && !/[?&]mt=/.test(out)) {
    params.push(`mt=${encodeURIComponent(mt)}`);
  }
  if (shouldAttachLocalTokenForTarget(out)) {
    const lt = getLocalAuthToken();
    if (lt && !/[?&]lt=/.test(out)) {
      params.push(`lt=${encodeURIComponent(lt)}`);
    }
  }
  const dt = getDashboardToken();
  if (dt && !/[?&]dt=/.test(out)) {
    params.push(`dt=${encodeURIComponent(dt)}`);
  }
  const rt = getRemoteToken();
  if (rt && !/[?&]rt=/.test(out)) {
    params.push(`rt=${encodeURIComponent(rt)}`);
  }
  const ot = getOwnerToken();
  if (ot && !/[?&]ot=/.test(out)) {
    params.push(`ot=${encodeURIComponent(ot)}`);
  }
  if (params.length > 0) {
    out += (out.includes('?') ? '&' : '?') + params.join('&');
  }
  return out;
}

export async function probeBackendHealth(
  correlationId: string = createCorrelationId('hlth'),
  timeoutMs = 3500
): Promise<HealthProbeResult> {
  const localStatus = getLocalRuntimeStatus();
  const hasActiveLoopbackPort = Boolean(
    localStatus &&
      localStatus.port > 0 &&
      localStatus.localUrl &&
      localStatus.state !== 'ERROR' &&
      localStatus.state !== 'STOPPED'
  );
  if (isLocalEmbeddedAndroidMode() && !isLocalEmbeddedRuntimeReady() && !hasActiveLoopbackPort) {
    return {
      ok: false,
      ready: false,
      lifecycleState: localStatus?.state || 'STARTING',
      instanceId: localStatus?.instanceId ?? null,
      errorCategory:
        localStatus?.state === 'ERROR'
          ? 'BACKEND_CRASH_OR_RESTART'
          : localStatus?.state === 'RESTARTING'
            ? 'BACKEND_CRASH_OR_RESTART'
            : 'BACKEND_STARTING',
      errorMessage: getLocalEmbeddedUnavailableError().message,
    };
  }

  const startedAt = Date.now();
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    const timeoutErr = new Error(`Health probe /api/health melebihi batas waktu (${timeoutMs}ms).`);
    timeoutErr.name = 'TimeoutError';
    controller.abort(timeoutErr);
  }, timeoutMs);

  try {
    const res = await fetch(getApiUrl('/api/health'), {
      method: 'GET',
      credentials: 'include',
      signal: controller.signal,
      headers: {
        'x-cuyara-request-id': correlationId,
        ...getAuthHeaders(),
      },
    });
    const latencyMs = Math.max(0, Date.now() - startedAt);
    const text = await res.text();
    let payload: Record<string, unknown> = {};
    try {
      payload = text ? (JSON.parse(text) as Record<string, unknown>) : {};
    } catch {
      payload = {};
    }
    const ready = res.ok && payload.ok !== false && payload.ready !== false;
    if (ready) {
      const instanceId =
        typeof payload.instanceId === 'string' && payload.instanceId ? payload.instanceId : null;
      const heartbeatAtMs =
        typeof payload.heartbeatAtMs === 'number' ? payload.heartbeatAtMs : null;

      if (
        isLocalEmbeddedAndroidMode() &&
        localStatus &&
        localStatus.port > 0 &&
        localStatus.state !== 'LISTENING'
      ) {
        updateLocalRuntimeStatusFromEvent({
          ...localStatus,
          state: 'LISTENING',
          lastError: null,
          instanceId: instanceId ?? localStatus.instanceId ?? null,
          heartbeatAtMs: heartbeatAtMs ?? localStatus.heartbeatAtMs ?? Date.now(),
        });
      }

      return {
        ok: true,
        ready: true,
        lifecycleState: typeof payload.lifecycleState === 'string' ? payload.lifecycleState : 'READY',
        bootStartedAtMs:
          typeof payload.bootStartedAtMs === 'number' ? payload.bootStartedAtMs : null,
        readyAtMs: typeof payload.readyAtMs === 'number' ? payload.readyAtMs : null,
        startupDurationMs:
          typeof payload.startupDurationMs === 'number' ? payload.startupDurationMs : null,
        instanceId,
        heartbeatAtMs,
        waConnectedCount:
          typeof payload.waConnectedCount === 'number' ? payload.waConnectedCount : undefined,
        botOperationalCount:
          typeof payload.botOperationalCount === 'number' ? payload.botOperationalCount : undefined,
        httpStatus: res.status,
        latencyMs,
      };
    }

    const classified = classifyApiFailure({
      endpoint: '/api/health',
      httpStatus: res.status,
      code: typeof payload.code === 'string' ? payload.code : undefined,
      message: typeof payload.error === 'string' ? payload.error : `Health HTTP ${res.status}`,
      localRuntimeState: getLocalRuntimeStatus()?.state ?? null,
    });
    return {
      ok: false,
      ready: false,
      lifecycleState:
        typeof payload.lifecycleState === 'string' ? payload.lifecycleState : 'UNAVAILABLE',
      httpStatus: res.status,
      latencyMs,
      errorCategory: classified.category,
      errorMessage: classified.userMessage,
    };
  } catch (err) {
    const localState = getLocalRuntimeStatus()?.state ?? null;
    const classified = classifyApiFailure({
      endpoint: '/api/health',
      networkError: !timedOut,
      timedOut,
      message: err instanceof Error ? err.message : undefined,
      localRuntimeState: localState,
    });
    return {
      ok: false,
      ready: false,
      lifecycleState: localState === 'RESTARTING' ? 'RESTARTING' : localState === 'STARTING' ? 'STARTING' : 'UNAVAILABLE',
      errorCategory: classified.category,
      errorMessage: classified.userMessage,
    };
  } finally {
    clearTimeout(timer);
  }
}

backendReliability.configure({
  healthProbe: (corrId) => probeBackendHealth(corrId),
  getLocalRuntimeStatus: () => getLocalRuntimeStatus(),
});

