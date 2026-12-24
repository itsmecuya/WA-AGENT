import crypto from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import QRCode from 'qrcode';
import { resolveSafeSubpath } from './configManager.ts';
import { sanitizeLogText } from './logger.ts';
import { SecretCrypto, SecretCryptoUnavailableError } from './secretCrypto.ts';
import type {
  RemoteAuditEntry,
  RemoteControlStatusSnapshot,
  RemotePairingChallengeInfo,
  RemotePermissionScope,
  RemoteRelayConfigPublic,
  RemoteTransportMode,
  RemoteTunnelStatusInfo,
  TrustedRemoteDeviceInfo,
} from './types.ts';

const REMOTE_DEVICES_FILE = 'remote-control-devices.enc';
export const DEFAULT_PAIRING_TTL_MIN = 24 * 60; // 24 hours default
export const MIN_PAIRING_TTL_MIN = 5;
export const MAX_PAIRING_TTL_MIN = 72 * 60; // 72 hours max
export const REMOTE_PAIRING_TTL_PRESETS_MIN = [15, 60, 360, 1440, 4320] as const;
const DEFAULT_DEVICE_TTL_HOURS = 72; // 3 days
const MIN_DEVICE_TTL_HOURS = 1;
const MAX_DEVICE_TTL_HOURS = 24 * 30; // 30 days
const MAX_DEVICES = 40;
const MAX_PAIRINGS = 30;
const MAX_AUDIT_LOGS = 120;
export const CANONICAL_REMOTE_RELAY_URL = 'https://cuyara-remote-relay.kontakcuya.workers.dev';
export const CANONICAL_REMOTE_PROXY_ORIGIN = 'https://itsmecuya.vercel.app';
export const REMOTE_HOST_ID_REGEX = /^[a-z0-9](?:[a-z0-9-]{2,46}[a-z0-9])?$/;

export type HostIdValidationErrorCode =
  | 'HOST_ID_EMPTY'
  | 'HOST_ID_PATH_OR_PLACEHOLDER'
  | 'INVALID_HOST_ID';

export function validateStrictRemoteHostId(
  rawHostId: unknown
):
  | { ok: true; hostId: string }
  | { ok: false; code: HostIdValidationErrorCode; message: string } {
  const trimmed = String(rawHostId ?? '').trim();
  if (!trimmed) {
    return {
      ok: false,
      code: 'HOST_ID_EMPTY',
      message: 'Host ID remote tidak boleh kosong.',
    };
  }
  if (
    /[/\\:?#@&{}()\[\]\s]/.test(trimmed) ||
    trimmed.includes('..') ||
    /^remote-/i.test(trimmed) && /\/remote\//i.test(String(rawHostId ?? ''))
  ) {
    return {
      ok: false,
      code: 'HOST_ID_PATH_OR_PLACEHOLDER',
      message:
        'Host ID tidak valid: jangan masukkan path dashboard (/remote/...), placeholder (:hostId / {hostId}), spasi, atau karakter traversal.',
    };
  }
  const normalized = trimmed.toLowerCase();
  if (!REMOTE_HOST_ID_REGEX.test(normalized)) {
    return {
      ok: false,
      code: 'INVALID_HOST_ID',
      message:
        'Host ID remote harus 4–48 karakter (hanya huruf kecil a-z, angka 0-9, serta tanda hubung "-" di tengah, diawali dan diakhiri huruf/angka).',
    };
  }
  return { ok: true, hostId: normalized };
}

interface HostIdentityKeypair {
  publicKeyJwk: JsonWebKey;
  privateKeyPem: string;
  fingerprint: string;
}

interface StoredRemoteRelayConfig {
  mode: RemoteTransportMode;
  enabled: boolean;
  relayUrl: string;
  publicOriginUrl: string;
  hostId: string;
  hostLabel: string;
  relaySecret: string;
  hostPublicKeyJwk?: JsonWebKey;
  hostPrivateKeyPem?: string;
  credentialFingerprint?: string;
  credentialVersion?: number;
  lastProvisionedAtMs?: number | null;
  lastRotatedAtMs?: number | null;
  allowLocalRelay?: boolean;
  autoReconnect: boolean;
  e2eVerification: boolean;
  updatedAtMs: number | null;
}

interface StoredTrustedRemoteDevice {
  deviceId: string;
  deviceName: string;
  platform: string;
  browserHint: string;
  tokenHash: string;
  tokenPreview: string;
  tokenVersion: number;
  scope: RemotePermissionScope;
  botId?: string;
  issuedByUserId?: string;
  pairingId?: string;
  transportLastUsed: 'REMOTE_TUNNEL' | 'REMOTE_DIRECT' | 'LOCAL';
  lastIpHint: string | null;
  createdAtMs: number;
  expiresAtMs: number;
  lastSeenAtMs: number | null;
  lastRotatedAtMs: number | null;
  revokedAtMs: number | null;
}

interface StoredRemoteStateFile {
  version: 1;
  config: StoredRemoteRelayConfig;
  devices: StoredTrustedRemoteDevice[];
  pairings: RemotePairingChallengeInfo[];
}

export interface RemoteClaimFailureState {
  attempts: number;
  lockedUntilMs: number | null;
}

export interface ValidateRemoteUrlOptions {
  allowLocalNetwork?: boolean;
}

function sha256Hex(raw: string): string {
  return crypto.createHash('sha256').update(raw, 'utf8').digest('hex');
}

function timingSafeHexEqual(a: string, b: string): boolean {
  if (!a || !b) return false;
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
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

export function computeJwkFingerprint(jwk: JsonWebKey): string {
  const canonical = `${jwk.kty || ''}|${jwk.crv || ''}|${jwk.x || ''}|${jwk.y || ''}`;
  return sha256Hex(canonical).slice(0, 16);
}

function generateHostIdentityKeypair(): HostIdentityKeypair {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ec', {
    namedCurve: 'P-256',
  });
  const publicKeyJwk = publicKey.export({ format: 'jwk' }) as JsonWebKey;
  const privateKeyPem = privateKey.export({ type: 'pkcs8', format: 'pem' }).toString();
  return {
    publicKeyJwk,
    privateKeyPem,
    fingerprint: computeJwkFingerprint(publicKeyJwk),
  };
}

export function normalizeRemoteScope(scope: unknown): RemotePermissionScope {
  if (scope === 'VIEW_ONLY' || scope === 'OPERATOR' || scope === 'REMOTE_ADMIN') {
    return scope;
  }
  return 'OPERATOR';
}

export function normalizeRemoteMode(mode: unknown): RemoteTransportMode {
  if (mode === 'RELAY_TUNNEL' || mode === 'DIRECT_ORIGIN' || mode === 'DISABLED') {
    return mode;
  }
  return 'DISABLED';
}

export function maskClientIpHint(rawIp: string | undefined | null): string {
  const clean = String(rawIp ?? '').trim().replace(/^::ffff:/, '');
  if (!clean) return 'unknown';
  if (clean === '127.0.0.1' || clean === '::1') return clean;
  if (net.isIPv4(clean)) {
    const parts = clean.split('.');
    return `${parts[0]}.${parts[1]}.x.x`;
  }
  if (net.isIPv6(clean)) {
    const parts = clean.split(':').filter(Boolean);
    return `${parts.slice(0, 2).join(':')}::*`;
  }
  return clean.slice(0, 24);
}

export function parseUserAgentHints(userAgentRaw: unknown): {
  platform: string;
  browserHint: string;
} {
  const ua = String(userAgentRaw ?? '').slice(0, 240);
  if (!ua) {
    return { platform: 'Perangkat Jarak Jauh', browserHint: 'Web Client' };
  }
  const platform = /Android/i.test(ua)
    ? 'Android'
    : /iPhone|iPad|iOS/i.test(ua)
      ? 'iOS'
      : /Windows/i.test(ua)
        ? 'Windows'
        : /Macintosh|Mac OS/i.test(ua)
          ? 'macOS'
          : /Linux/i.test(ua)
            ? 'Linux'
            : 'Web';
  const browserHint = /Edg\//i.test(ua)
    ? 'Edge'
    : /Chrome\//i.test(ua) && !/Chromium/i.test(ua)
      ? 'Chrome'
      : /Firefox\//i.test(ua)
        ? 'Firefox'
        : /Safari\//i.test(ua) && !/Chrome\//i.test(ua)
          ? 'Safari'
          : /Node|undici|CUYARA/i.test(ua)
            ? 'API Client'
            : 'Browser';
  return { platform, browserHint };
}

function isMetadataOrMulticastIp(rawHost: string): boolean {
  const host = rawHost.trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (!host) return true;
  if (
    host === '169.254.169.254' ||
    host === '169.254.169.253' ||
    host === '169.254.170.2' ||
    host === 'metadata.google.internal' ||
    host === 'metadata' ||
    host === 'fd00:ec2::254' ||
    host === '0.0.0.0' ||
    host === '::'
  ) {
    return true;
  }
  if (net.isIPv4(host)) {
    const first = Number(host.split('.')[0]);
    if (first === 0 || first >= 224) return true;
    if (host.startsWith('169.254.')) return true;
  }
  return false;
}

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
    const parsed = new URL(trimmed);
    return isWorkersDevHostname(parsed.hostname);
  } catch {
    return /(?:^|[/.])workers\.dev(?:[:/?#]|$)/i.test(trimmed);
  }
}

export function isLoopbackOrPrivateHostname(rawHostname: string): boolean {
  const host = String(rawHostname ?? '')
    .trim()
    .toLowerCase()
    .replace(/^\[|\]$/g, '');
  return (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host === '127.0.0.1' ||
    host === '::1' ||
    host.startsWith('10.') ||
    host.startsWith('192.168.') ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(host)
  );
}

export function sanitizeRemoteTextForBrowser(rawText: string | null | undefined): string | null {
  if (!rawText) return null;
  const cleaned = sanitizeLogText(rawText)
    .replace(/(?:https?|wss?):\/\/[^\s"'<>]*workers\.dev[^\s"'<>]*/gi, '[REMOTE_RELAY_ENDPOINT]')
    .replace(/\b(?:[a-z0-9-]+\.)*workers\.dev\b/gi, '[REMOTE_RELAY_ENDPOINT]');
  return cleaned.slice(0, 240);
}

export function normalizePublicProxyBaseOrigin(rawOrigin: string | null | undefined): string | null {
  const trimmed = String(rawOrigin ?? '').trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    if (isWorkersDevHostname(parsed.hostname)) return null;
    const basePath =
      parsed.pathname === '/'
        ? ''
        : parsed.pathname.replace(/\/remote\/[^/]+\/?$/i, '').replace(/\/+$/, '');
    return `${parsed.protocol}//${parsed.host}${basePath}`;
  } catch {
    return null;
  }
}

export function resolveCanonicalRemoteProxyOrigin(): string {
  const envOrigin = normalizePublicProxyBaseOrigin(process.env.CUYARA_REMOTE_PUBLIC_ORIGIN);
  return envOrigin || CANONICAL_REMOTE_PROXY_ORIGIN;
}

export function validateRemoteRelayOrOriginUrl(
  rawUrl: string,
  options?: ValidateRemoteUrlOptions
): URL {
  const trimmed = String(rawUrl ?? '').trim();
  if (!trimmed) {
    throw new Error('URL Relay / Origin Remote tidak boleh kosong.');
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error('Format URL Relay / Origin Remote tidak valid.');
  }
  if (!['http:', 'https:', 'ws:', 'wss:'].includes(parsed.protocol)) {
    throw new Error('URL Relay / Origin Remote harus menggunakan protokol https://, wss://, http://, atau ws://.');
  }
  if (!parsed.hostname) {
    throw new Error('Hostname URL Relay / Origin Remote tidak valid.');
  }
  if (parsed.username || parsed.password) {
    throw new Error('URL Relay tidak boleh menyertakan kredensial userinfo di URL.');
  }
  const host = parsed.hostname.toLowerCase();
  if (isMetadataOrMulticastIp(host)) {
    throw new Error('URL mengarah ke alamat metadata/sistem terlarang dan diblokir.');
  }
  const allowLocal = Boolean(
    options?.allowLocalNetwork || process.env.CUYARA_ALLOW_LOCAL_RELAY === '1'
  );
  if (!allowLocal) {
    const isLocalLiteral =
      host === 'localhost' ||
      host.endsWith('.localhost') ||
      host.endsWith('.local') ||
      host === '127.0.0.1' ||
      host === '::1' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host);
    if (isLocalLiteral) {
      throw new Error(
        'Untuk akses internet lintas jaringan, gunakan URL publik HTTPS/WSS (mis. Cloudflare Worker / TryCloudflare). Untuk uji lokal aktifkan opsi allowLocal.'
      );
    }
    if (parsed.protocol === 'http:' || parsed.protocol === 'ws:') {
      throw new Error('Relay internet publik wajib memakai TLS terenkripsi (https:// atau wss://).');
    }
  }
  return parsed;
}

export class RemoteControlManager {
  private readonly storageRootDir: string;
  private readonly filePath: string;
  private readonly cryptoBox: SecretCrypto;
  private state: StoredRemoteStateFile;
  private storageLoadFailed = false;
  private auditLogs: RemoteAuditEntry[] = [];
  private readonly rateBuckets = new Map<string, number[]>();
  private readonly claimFailures = new Map<string, RemoteClaimFailureState>();
  private readonly activeWsByDevice = new Map<string, number>();
  private readonly tunnelStatus: RemoteTunnelStatusInfo = {
    state: 'DISABLED',
    connected: false,
    relayUrl: '',
    remoteDashboardUrl: null,
    connectedSinceMs: null,
    lastConnectedAtMs: null,
    lastDisconnectedAtMs: null,
    lastAttemptAtMs: null,
    lastPingMs: null,
    latencyMs: null,
    reconnectCount: 0,
    nextRetryDelayMs: null,
    lastError: null,
    activeTunneledHttpRequests: 0,
    activeTunneledWsStreams: 0,
  };
  private readonly changeListeners = new Set<() => void>();

  private activeSessionToken: string | null = null;
  private activeSessionTokenExpiresAtMs: number | null = null;
  private authStatus: 'SECURE' | 'PROVISIONING_REQUIRED' | 'ERROR' = 'PROVISIONING_REQUIRED';
  private authStatusReason: string | null = null;

  constructor(storageRootDir: string) {
    this.storageRootDir = path.resolve(storageRootDir);
    fs.mkdirSync(this.storageRootDir, { recursive: true });
    this.filePath = resolveSafeSubpath(this.storageRootDir, REMOTE_DEVICES_FILE);
    this.cryptoBox = new SecretCrypto(this.storageRootDir);
    this.state = this.loadState();
    this.authStatus = this.computeBaselineAuthStatus();
    this.syncTunnelConfigSnapshot();
  }

  private computeBaselineAuthStatus(): 'SECURE' | 'PROVISIONING_REQUIRED' | 'ERROR' {
    if (!this.cryptoBox.isAvailable() || this.storageLoadFailed) {
      return 'ERROR';
    }
    const cfg = this.state?.config;
    if (!cfg?.hostPrivateKeyPem || !cfg?.hostPublicKeyJwk) {
      return 'PROVISIONING_REQUIRED';
    }
    if (!cfg.enabled || cfg.mode === 'DISABLED') {
      return 'SECURE';
    }
    if (this.activeSessionToken && this.activeSessionTokenExpiresAtMs && Date.now() < this.activeSessionTokenExpiresAtMs) {
      return 'SECURE';
    }
    return cfg.lastProvisionedAtMs ? 'SECURE' : 'PROVISIONING_REQUIRED';
  }

  private buildDefaultState(): StoredRemoteStateFile {
    const hostSuffix = crypto.randomBytes(6).toString('hex');
    const kp = generateHostIdentityKeypair();
    return {
      version: 1,
      config: {
        mode: 'DISABLED',
        enabled: false,
        relayUrl: CANONICAL_REMOTE_RELAY_URL,
        publicOriginUrl: CANONICAL_REMOTE_PROXY_ORIGIN,
        hostId: `cuyara-${hostSuffix}`,
        hostLabel: 'WA AGENT Host',
        relaySecret: crypto.randomBytes(24).toString('base64url'),
        hostPublicKeyJwk: kp.publicKeyJwk,
        hostPrivateKeyPem: kp.privateKeyPem,
        credentialFingerprint: kp.fingerprint,
        credentialVersion: 1,
        lastProvisionedAtMs: null,
        lastRotatedAtMs: null,
        allowLocalRelay: false,
        autoReconnect: true,
        e2eVerification: true,
        updatedAtMs: null,
      },
      devices: [],
      pairings: [],
    };
  }

  private loadState(): StoredRemoteStateFile {
    const defaults = this.buildDefaultState();
    if (!fs.existsSync(this.filePath)) return defaults;
    if (!this.cryptoBox.isAvailable()) {
      this.storageLoadFailed = true;
      return defaults;
    }
    try {
      const rawEnc = fs.readFileSync(this.filePath, 'utf8').trim();
      if (!rawEnc) return defaults;
      const parsed = JSON.parse(this.cryptoBox.decrypt(rawEnc)) as Partial<StoredRemoteStateFile>;
      this.storageLoadFailed = false;
      const cfg = parsed.config ?? ({} as Partial<StoredRemoteRelayConfig>);
      const hasValidKp = Boolean(
        cfg.hostPublicKeyJwk &&
          typeof cfg.hostPrivateKeyPem === 'string' &&
          cfg.hostPrivateKeyPem.includes('BEGIN PRIVATE KEY')
      );
      const fallbackKp = hasValidKp ? null : generateHostIdentityKeypair();
      const rawRelay = typeof cfg.relayUrl === 'string' ? cfg.relayUrl.trim() : '';
      const rawOrigin =
        typeof cfg.publicOriginUrl === 'string' && !isWorkersDevUrl(cfg.publicOriginUrl)
          ? cfg.publicOriginUrl.trim()
          : '';
      return {
        version: 1,
        config: {
          mode: normalizeRemoteMode(cfg.mode),
          enabled: Boolean(cfg.enabled),
          relayUrl: rawRelay || CANONICAL_REMOTE_RELAY_URL,
          publicOriginUrl: rawOrigin || CANONICAL_REMOTE_PROXY_ORIGIN,
          hostId: (() => {
            const check = validateStrictRemoteHostId(cfg.hostId);
            return check.ok ? check.hostId : defaults.config.hostId;
          })(),
          hostLabel:
            typeof cfg.hostLabel === 'string' && cfg.hostLabel.trim()
              ? cfg.hostLabel.trim().slice(0, 60)
              : defaults.config.hostLabel,
          relaySecret:
            typeof cfg.relaySecret === 'string' && cfg.relaySecret.trim().length >= 16
              ? cfg.relaySecret.trim()
              : defaults.config.relaySecret,
          hostPublicKeyJwk: hasValidKp ? cfg.hostPublicKeyJwk : fallbackKp?.publicKeyJwk,
          hostPrivateKeyPem: hasValidKp ? cfg.hostPrivateKeyPem : fallbackKp?.privateKeyPem,
          credentialFingerprint: hasValidKp
            ? cfg.credentialFingerprint || computeJwkFingerprint(cfg.hostPublicKeyJwk!)
            : fallbackKp?.fingerprint,
          credentialVersion:
            typeof cfg.credentialVersion === 'number' && cfg.credentialVersion >= 1
              ? Math.floor(cfg.credentialVersion)
              : 1,
          lastProvisionedAtMs:
            typeof cfg.lastProvisionedAtMs === 'number' ? cfg.lastProvisionedAtMs : null,
          lastRotatedAtMs:
            typeof cfg.lastRotatedAtMs === 'number' ? cfg.lastRotatedAtMs : null,
          allowLocalRelay: Boolean(cfg.allowLocalRelay),
          autoReconnect: cfg.autoReconnect !== false,
          e2eVerification: cfg.e2eVerification !== false,
          updatedAtMs: typeof cfg.updatedAtMs === 'number' ? cfg.updatedAtMs : null,
        },
        devices: Array.isArray(parsed.devices) ? parsed.devices.slice(0, MAX_DEVICES) : [],
        pairings: Array.isArray(parsed.pairings) ? parsed.pairings.slice(0, MAX_PAIRINGS) : [],
      };
    } catch {
      this.storageLoadFailed = true;
      return defaults;
    }
  }

  private pruneCollections(now = Date.now()): void {
    // Keep active devices first (most recently created/seen), then historical revoked/expired entries up to MAX_DEVICES
    const activeDevices = this.state.devices.filter(
      (d) => d.revokedAtMs === null && now < d.expiresAtMs
    );
    const inactiveDevices = this.state.devices.filter(
      (d) => d.revokedAtMs !== null || now >= d.expiresAtMs
    );
    this.state.devices = [...activeDevices, ...inactiveDevices].slice(0, MAX_DEVICES);

    // Mark stale pending pairings as EXPIRED and keep active PENDING entries ahead of historical ones
    for (const p of this.state.pairings) {
      if (p.status === 'PENDING' && now >= p.expiresAtMs) {
        p.status = 'EXPIRED';
      }
    }
    const pendingPairings = this.state.pairings.filter((p) => p.status === 'PENDING');
    const settledPairings = this.state.pairings.filter((p) => p.status !== 'PENDING');
    this.state.pairings = [...pendingPairings, ...settledPairings].slice(0, MAX_PAIRINGS);
  }

  private saveState(notify = true): void {
    this.cryptoBox.assertAvailable();
    if (this.storageLoadFailed && fs.existsSync(this.filePath)) {
      throw new SecretCryptoUnavailableError(
        'Berkas perangkat remote terenkripsi tidak dapat dibaca; penulisan ditolak agar data perangkat tidak tertimpa.',
        'DECRYPT_FAILED',
        this.cryptoBox.getStorageMode()
      );
    }
    this.pruneCollections(Date.now());
    const encrypted = this.cryptoBox.encrypt(JSON.stringify(this.state));
    const tmp = `${this.filePath}.tmp`;
    fs.writeFileSync(tmp, encrypted, { encoding: 'utf8', mode: 0o600 });
    fs.renameSync(tmp, this.filePath);
    if (notify) {
      this.notifyListeners();
    }
  }

  private notifyListeners(): void {
    this.changeListeners.forEach((cb) => {
      try {
        cb();
      } catch {
        // Non-fatal
      }
    });
  }

  onChange(listener: () => void): () => void {
    this.changeListeners.add(listener);
    return () => {
      this.changeListeners.delete(listener);
    };
  }

  private syncTunnelConfigSnapshot(): void {
    const cfg = this.state.config;
    this.tunnelStatus.relayUrl = cfg.relayUrl;
    if (!cfg.enabled || cfg.mode === 'DISABLED') {
      this.tunnelStatus.state = 'DISABLED';
      this.tunnelStatus.connected = false;
      this.tunnelStatus.remoteDashboardUrl = null;
      this.tunnelStatus.nextRetryDelayMs = null;
    } else if (cfg.mode === 'DIRECT_ORIGIN') {
      this.tunnelStatus.state = cfg.publicOriginUrl ? 'CONNECTED' : 'DISCONNECTED';
      this.tunnelStatus.connected = Boolean(cfg.publicOriginUrl);
      this.tunnelStatus.remoteDashboardUrl = cfg.publicOriginUrl || null;
      this.tunnelStatus.nextRetryDelayMs = null;
    } else {
      this.tunnelStatus.remoteDashboardUrl = this.buildRemoteDashboardBaseUrl();
      if (this.tunnelStatus.state === 'DISABLED') {
        this.tunnelStatus.state = 'DISCONNECTED';
      }
    }
  }

  buildRemoteDashboardBaseUrl(): string | null {
    const cfg = this.state.config;
    if (!cfg.enabled || cfg.mode === 'DISABLED') return null;
    if (cfg.mode === 'DIRECT_ORIGIN') {
      if (!cfg.publicOriginUrl || isWorkersDevUrl(cfg.publicOriginUrl)) return null;
      return `${cfg.publicOriginUrl.replace(/\/+$/, '')}/`;
    }
    if (cfg.mode === 'RELAY_TUNNEL' && cfg.relayUrl) {
      const explicitProxyBase = normalizePublicProxyBaseOrigin(cfg.publicOriginUrl);
      if (explicitProxyBase) {
        return `${explicitProxyBase}/remote/${encodeURIComponent(cfg.hostId)}/`;
      }
      const envProxyBase = normalizePublicProxyBaseOrigin(process.env.CUYARA_REMOTE_PUBLIC_ORIGIN);
      if (envProxyBase) {
        return `${envProxyBase}/remote/${encodeURIComponent(cfg.hostId)}/`;
      }
      try {
        const relayParsed = new URL(cfg.relayUrl);
        if (isLoopbackOrPrivateHostname(relayParsed.hostname)) {
          const httpProto =
            relayParsed.protocol === 'wss:'
              ? 'https:'
              : relayParsed.protocol === 'ws:'
                ? 'http:'
                : relayParsed.protocol;
          const basePath =
            relayParsed.pathname === '/'
              ? ''
              : relayParsed.pathname.replace(/\/ws\/relay-host\/?$/, '').replace(/\/+$/, '');
          return `${httpProto}//${relayParsed.host}${basePath}/remote/${encodeURIComponent(cfg.hostId)}/`;
        }
      } catch {
        // Fall through to canonical Vercel proxy origin
      }
      return `${CANONICAL_REMOTE_PROXY_ORIGIN}/remote/${encodeURIComponent(cfg.hostId)}/`;
    }
    return null;
  }

  getAllowedPublicProxyOrigins(): Set<string> {
    const origins = new Set<string>();
    const canonical = resolveCanonicalRemoteProxyOrigin();
    try {
      origins.add(new URL(canonical).origin);
    } catch {
      origins.add(CANONICAL_REMOTE_PROXY_ORIGIN);
    }
    const cfgOrigin = this.state.config.publicOriginUrl;
    if (cfgOrigin && !isWorkersDevUrl(cfgOrigin)) {
      try {
        origins.add(new URL(cfgOrigin).origin);
      } catch {
        // Ignore malformed optional origin
      }
    }
    return origins;
  }

  getHostIdentityMaterial(): {
    hostId: string;
    hostLabel: string;
    publicKeyJwk: JsonWebKey | null;
    credentialFingerprint: string | null;
    credentialVersion: number;
    sessionToken: string | null;
    tokenExpiresAtMs: number | null;
    relaySecret: string;
    keystoreAvailable: boolean;
    storageLoadFailed: boolean;
    cryptoErrorCode: string;
  } {
    const cfg = this.state.config;
    const cryptoDiag = this.cryptoBox.getDiagnostics();
    return {
      hostId: cfg.hostId,
      hostLabel: cfg.hostLabel,
      publicKeyJwk: cfg.hostPublicKeyJwk ?? null,
      credentialFingerprint: cfg.credentialFingerprint ?? null,
      credentialVersion: cfg.credentialVersion ?? 1,
      sessionToken: this.activeSessionToken,
      tokenExpiresAtMs: this.activeSessionTokenExpiresAtMs,
      relaySecret: cfg.relaySecret,
      keystoreAvailable: this.cryptoBox.isAvailable(),
      storageLoadFailed: this.storageLoadFailed,
      cryptoErrorCode: cryptoDiag.errorCode,
    };
  }

  signHostAuthPayload(payload: string): string | null {
    const pem = this.state.config.hostPrivateKeyPem;
    if (!pem) return null;
    try {
      const sig = crypto.sign('sha256', Buffer.from(payload, 'utf8'), {
        key: pem,
        dsaEncoding: 'ieee-p1363',
      });
      return sig.toString('base64url');
    } catch {
      return null;
    }
  }

  updateProvisioningState(patch: {
    authStatus: 'SECURE' | 'PROVISIONING_REQUIRED' | 'ERROR';
    authStatusReason?: string | null;
    sessionToken?: string | null;
    tokenExpiresAtMs?: number | null;
    lastProvisionedAtMs?: number | null;
  }): void {
    this.authStatus = patch.authStatus;
    if (patch.authStatusReason !== undefined) {
      this.authStatusReason = patch.authStatusReason
        ? sanitizeLogText(patch.authStatusReason).slice(0, 240)
        : null;
    }
    if (patch.sessionToken !== undefined) {
      this.activeSessionToken = patch.sessionToken;
    }
    if (patch.tokenExpiresAtMs !== undefined) {
      this.activeSessionTokenExpiresAtMs = patch.tokenExpiresAtMs;
    }
    if (typeof patch.lastProvisionedAtMs === 'number') {
      this.state.config.lastProvisionedAtMs = patch.lastProvisionedAtMs;
      if (this.cryptoBox.isAvailable() && !this.storageLoadFailed) {
        try {
          this.saveState();
        } catch {
          // Non-fatal
        }
      }
    }
  }

  rotateHostCredentials(): RemoteRelayConfigPublic {
    return this.rotateHostCredentialsWithProof(Date.now(), crypto.randomBytes(12).toString('hex')).config;
  }

  rotateHostCredentialsWithProof(
    timestamp: number,
    nonce: string
  ): {
    config: RemoteRelayConfigPublic;
    hostId: string;
    newPublicKeyJwk: JsonWebKey;
    newFingerprint: string;
    oldSignature: string | null;
    newSignature: string;
  } {
    this.cryptoBox.assertAvailable();
    const prevPem = this.state.config.hostPrivateKeyPem;
    const hostId = this.state.config.hostId;
    const kp = generateHostIdentityKeypair();

    let oldSignature: string | null = null;
    if (prevPem) {
      try {
        oldSignature = crypto
          .sign(
            'sha256',
            Buffer.from(`rotate-old:${hostId}:${kp.fingerprint}:${timestamp}:${nonce}`, 'utf8'),
            { key: prevPem, dsaEncoding: 'ieee-p1363' }
          )
          .toString('base64url');
      } catch {
        oldSignature = null;
      }
    }

    const newSignature = crypto
      .sign(
        'sha256',
        Buffer.from(`rotate-new:${hostId}:${kp.fingerprint}:${timestamp}:${nonce}`, 'utf8'),
        { key: kp.privateKeyPem, dsaEncoding: 'ieee-p1363' }
      )
      .toString('base64url');

    const prevVersion = this.state.config.credentialVersion ?? 1;
    const now = Date.now();
    this.state.config.hostPublicKeyJwk = kp.publicKeyJwk;
    this.state.config.hostPrivateKeyPem = kp.privateKeyPem;
    this.state.config.credentialFingerprint = kp.fingerprint;
    this.state.config.credentialVersion = prevVersion + 1;
    this.state.config.relaySecret = crypto.randomBytes(24).toString('base64url');
    this.state.config.lastRotatedAtMs = now;
    this.state.config.updatedAtMs = now;
    this.activeSessionToken = null;
    this.activeSessionTokenExpiresAtMs = null;
    this.authStatus = 'PROVISIONING_REQUIRED';
    this.authStatusReason = 'Kredensial host dirotasi — menunggu sinkronisasi token sesi baru ke relay.';
    this.saveState(false);
    this.recordAudit({
      deviceId: this.state.config.hostId,
      deviceName: this.state.config.hostLabel,
      scope: 'REMOTE_ADMIN',
      transport: 'REMOTE_TUNNEL',
      clientIpHint: 'host',
      method: 'POST',
      path: '/remote/auth/provision-rotate',
      allowed: true,
      statusCode: 200,
      detail: `Kredensial host dirotasi ke v${this.state.config.credentialVersion} (${kp.fingerprint})`,
    });
    return {
      config: this.getPublicRelayConfig(),
      hostId,
      newPublicKeyJwk: kp.publicKeyJwk,
      newFingerprint: kp.fingerprint,
      oldSignature,
      newSignature,
    };
  }

  getInternalRelayConfig(): {
    mode: RemoteTransportMode;
    enabled: boolean;
    relayUrl: string;
    publicOriginUrl: string;
    hostId: string;
    hostLabel: string;
    relaySecret: string;
    autoReconnect: boolean;
  } {
    return { ...this.state.config };
  }

  getPublicRelayConfig(options?: { redactRelayUrl?: boolean }): RemoteRelayConfigPublic {
    const cfg = this.state.config;
    const sec = cfg.relaySecret || '';
    const redact = Boolean(options?.redactRelayUrl);
    const safeOrigin =
      cfg.publicOriginUrl && !isWorkersDevUrl(cfg.publicOriginUrl)
        ? cfg.publicOriginUrl
        : CANONICAL_REMOTE_PROXY_ORIGIN;
    const effectiveRelayUrl = cfg.relayUrl || CANONICAL_REMOTE_RELAY_URL;
    const isCanonicalRelay =
      effectiveRelayUrl.replace(/\/+$/, '') === CANONICAL_REMOTE_RELAY_URL;
    const resolvedAuthStatus =
      !this.cryptoBox.isAvailable() || this.storageLoadFailed
        ? 'ERROR'
        : this.authStatus;
    const resolvedAuthReason = redact
      ? sanitizeRemoteTextForBrowser(this.authStatusReason)
      : this.authStatusReason;
    return {
      mode: cfg.mode,
      enabled: cfg.enabled,
      relayUrl: redact ? '' : effectiveRelayUrl,
      publicOriginUrl: safeOrigin,
      hostId: cfg.hostId,
      hostLabel: cfg.hostLabel,
      hasRelaySecret: sec.length >= 16,
      relaySecretPreview: sec ? `${sec.slice(0, 4)}••••${sec.slice(-4)}` : '',
      relayUrlMode: isCanonicalRelay ? 'LOCKED_CANONICAL' : 'LOCAL_STAGING_OVERRIDE',
      browserProxyMode: 'LOCKED_CANONICAL',
      authStatus: resolvedAuthStatus,
      authStatusReason: resolvedAuthReason,
      credentialFingerprint: cfg.credentialFingerprint ?? null,
      credentialVersion: cfg.credentialVersion ?? 1,
      tokenExpiresAtMs: this.activeSessionTokenExpiresAtMs,
      lastProvisionedAtMs: cfg.lastProvisionedAtMs ?? null,
      lastRotatedAtMs: cfg.lastRotatedAtMs ?? null,
      allowLocalRelay: Boolean(cfg.allowLocalRelay),
      autoReconnect: cfg.autoReconnect,
      e2eVerification: cfg.e2eVerification,
      updatedAtMs: cfg.updatedAtMs,
    };
  }

  updateRelayConfig(
    input: {
      mode?: RemoteTransportMode;
      enabled?: boolean;
      relayUrl?: string;
      publicOriginUrl?: string;
      hostId?: string;
      hostLabel?: string;
      relaySecret?: string;
      regenerateRelaySecret?: boolean;
      autoReconnect?: boolean;
      e2eVerification?: boolean;
      allowLocalRelay?: boolean;
    }
  ): RemoteRelayConfigPublic {
    this.cryptoBox.assertAvailable();
    const cur = this.state.config;
    const nextMode = input.mode !== undefined ? normalizeRemoteMode(input.mode) : cur.mode;
    const nextEnabled =
      input.enabled !== undefined
        ? Boolean(input.enabled) && nextMode !== 'DISABLED'
        : nextMode !== 'DISABLED';

    const nextAllowLocalRelay =
      input.allowLocalRelay !== undefined ? Boolean(input.allowLocalRelay) : Boolean(cur.allowLocalRelay);

    const requestedRelayUrl =
      input.relayUrl !== undefined ? String(input.relayUrl).trim() : '';
    let nextRelayUrl =
      requestedRelayUrl ||
      (cur.relayUrl ? cur.relayUrl : CANONICAL_REMOTE_RELAY_URL);

    if (!nextAllowLocalRelay && !requestedRelayUrl && cur.allowLocalRelay) {
      nextRelayUrl = CANONICAL_REMOTE_RELAY_URL;
    }

    if (nextEnabled && nextMode === 'RELAY_TUNNEL') {
      const parsed = validateRemoteRelayOrOriginUrl(nextRelayUrl, {
        allowLocalNetwork: nextAllowLocalRelay,
      });
      nextRelayUrl = parsed.toString().replace(/\/+$/, '');
    } else if (nextRelayUrl) {
      const parsed = validateRemoteRelayOrOriginUrl(nextRelayUrl, {
        allowLocalNetwork: nextAllowLocalRelay,
      });
      nextRelayUrl = parsed.toString().replace(/\/+$/, '');
    }

    let nextOriginUrl =
      input.publicOriginUrl !== undefined
        ? String(input.publicOriginUrl).trim()
        : cur.publicOriginUrl || CANONICAL_REMOTE_PROXY_ORIGIN;

    if (nextEnabled && nextMode === 'DIRECT_ORIGIN') {
      const parsed = validateRemoteRelayOrOriginUrl(nextOriginUrl, {
        allowLocalNetwork: nextAllowLocalRelay,
      });
      if (isWorkersDevHostname(parsed.hostname)) {
        throw new Error(
          'Public Origin URL untuk browser tidak boleh menggunakan domain workers.dev.'
        );
      }
      nextOriginUrl = parsed.toString().replace(/\/+$/, '');
    } else if (nextOriginUrl) {
      const parsed = validateRemoteRelayOrOriginUrl(nextOriginUrl, {
        allowLocalNetwork: nextAllowLocalRelay,
      });
      if (isWorkersDevHostname(parsed.hostname)) {
        throw new Error(
          'Public Proxy Origin untuk browser tidak boleh mengarah ke domain workers.dev. Domain kanonis https://itsmecuya.vercel.app dikunci otomatis.'
        );
      }
      const cleanBasePath =
        parsed.pathname === '/'
          ? ''
          : parsed.pathname.replace(/\/remote\/[^/]+\/?$/i, '').replace(/\/+$/, '');
      nextOriginUrl = `${parsed.protocol}//${parsed.host}${cleanBasePath}`;
    } else {
      nextOriginUrl = CANONICAL_REMOTE_PROXY_ORIGIN;
    }

    let nextHostId = cur.hostId;
    if (input.hostId !== undefined) {
      const hostIdValidation = validateStrictRemoteHostId(input.hostId);
      if (!hostIdValidation.ok) {
        throw new Error(hostIdValidation.message);
      }
      nextHostId = hostIdValidation.hostId;
    }

    const nextHostLabel =
      input.hostLabel !== undefined
        ? String(input.hostLabel).trim().slice(0, 60) || cur.hostLabel
        : cur.hostLabel;

    let nextSecret = cur.relaySecret;
    let nextKp: HostIdentityKeypair | null = null;
    let nextCredVersion = cur.credentialVersion ?? 1;
    let nextRotatedAt = cur.lastRotatedAtMs ?? null;
    if (input.regenerateRelaySecret) {
      nextSecret = crypto.randomBytes(24).toString('base64url');
      nextKp = generateHostIdentityKeypair();
      nextCredVersion += 1;
      nextRotatedAt = Date.now();
      this.activeSessionToken = null;
      this.activeSessionTokenExpiresAtMs = null;
      this.authStatus = 'PROVISIONING_REQUIRED';
    } else if (typeof input.relaySecret === 'string' && input.relaySecret.trim()) {
      if (input.relaySecret.trim().length < 16) {
        throw new Error('Relay secret minimal 16 karakter.');
      }
      nextSecret = input.relaySecret.trim();
      this.activeSessionToken = null;
      this.activeSessionTokenExpiresAtMs = null;
    }

    const relayEndpointChanged = nextRelayUrl !== cur.relayUrl || nextHostId !== cur.hostId;
    if (relayEndpointChanged) {
      this.activeSessionToken = null;
      this.activeSessionTokenExpiresAtMs = null;
      this.authStatus = 'PROVISIONING_REQUIRED';
      this.authStatusReason = null;
    }

    this.state.config = {
      mode: nextEnabled ? nextMode : 'DISABLED',
      enabled: nextEnabled,
      relayUrl: nextRelayUrl,
      publicOriginUrl: nextOriginUrl,
      hostId: nextHostId,
      hostLabel: nextHostLabel,
      relaySecret: nextSecret,
      hostPublicKeyJwk: nextKp ? nextKp.publicKeyJwk : cur.hostPublicKeyJwk,
      hostPrivateKeyPem: nextKp ? nextKp.privateKeyPem : cur.hostPrivateKeyPem,
      credentialFingerprint: nextKp ? nextKp.fingerprint : cur.credentialFingerprint,
      credentialVersion: nextCredVersion,
      lastProvisionedAtMs: cur.lastProvisionedAtMs ?? null,
      lastRotatedAtMs: nextRotatedAt,
      allowLocalRelay: nextAllowLocalRelay,
      autoReconnect:
        input.autoReconnect !== undefined ? Boolean(input.autoReconnect) : cur.autoReconnect,
      e2eVerification:
        input.e2eVerification !== undefined ? Boolean(input.e2eVerification) : cur.e2eVerification,
      updatedAtMs: Date.now(),
    };
    this.saveState();
    this.syncTunnelConfigSnapshot();
    return this.getPublicRelayConfig();
  }

  updateTunnelTelemetry(patch: Partial<RemoteTunnelStatusInfo>): void {
    Object.assign(this.tunnelStatus, patch);
    if (typeof patch.lastError === 'string' && patch.lastError) {
      this.tunnelStatus.lastError = sanitizeLogText(patch.lastError).slice(0, 240);
    }
    this.tunnelStatus.remoteDashboardUrl = this.buildRemoteDashboardBaseUrl();
  }

  getTunnelStatus(options?: { redactRelayUrl?: boolean }): RemoteTunnelStatusInfo {
    this.syncTunnelConfigSnapshot();
    const redact = Boolean(options?.redactRelayUrl);
    return {
      ...this.tunnelStatus,
      relayUrl: redact ? '' : this.tunnelStatus.relayUrl,
      lastError: redact
        ? sanitizeRemoteTextForBrowser(this.tunnelStatus.lastError)
        : this.tunnelStatus.lastError,
    };
  }

  private toPublicDevice(dev: StoredTrustedRemoteDevice): TrustedRemoteDeviceInfo {
    const now = Date.now();
    const revoked = dev.revokedAtMs !== null;
    const expired = now >= dev.expiresAtMs;
    const active = !revoked && !expired;
    const activeWsCount = this.activeWsByDevice.get(dev.deviceId) ?? 0;
    const online =
      active &&
      (activeWsCount > 0 || (dev.lastSeenAtMs !== null && now - dev.lastSeenAtMs <= 45_000));
    return {
      deviceId: dev.deviceId,
      hostId: this.state.config.hostId,
      deviceName: dev.deviceName,
      platform: dev.platform,
      browserHint: dev.browserHint,
      tokenPreview: dev.tokenPreview,
      tokenVersion: dev.tokenVersion,
      scope: normalizeRemoteScope(dev.scope),
      botId: dev.botId,
      issuedByUserId: dev.issuedByUserId,
      pairingId: dev.pairingId,
      transportLastUsed: dev.transportLastUsed,
      lastIpHint: dev.lastIpHint,
      createdAtMs: dev.createdAtMs,
      expiresAtMs: dev.expiresAtMs,
      lastSeenAtMs: dev.lastSeenAtMs,
      lastRotatedAtMs: dev.lastRotatedAtMs,
      revokedAtMs: dev.revokedAtMs,
      activeWsCount,
      online,
      active,
      expired,
      revoked,
    };
  }

  listDevices(): TrustedRemoteDeviceInfo[] {
    return this.state.devices.map((d) => this.toPublicDevice(d));
  }

  listPairings(maskCodes = false): RemotePairingChallengeInfo[] {
    const now = Date.now();
    let mutated = false;
    for (const p of this.state.pairings) {
      if (p.status === 'PENDING' && now >= p.expiresAtMs) {
        p.status = 'EXPIRED';
        mutated = true;
      }
    }
    if (mutated && this.cryptoBox.isAvailable() && !this.storageLoadFailed) {
      try {
        this.saveState();
      } catch {
        // Non-fatal
      }
    }
    return this.state.pairings.map((p) => ({
      ...p,
      pairingCode: maskCodes ? '••••••••' : p.pairingCode,
      claimUrl: maskCodes ? null : p.claimUrl,
      qrDataUrl: maskCodes ? null : p.qrDataUrl,
    }));
  }

  async createPairingChallenge(options?: {
    deviceLabel?: string;
    scope?: RemotePermissionScope;
    botId?: string;
    issuedByUserId?: string;
    ttlMinutes?: number;
  }): Promise<RemotePairingChallengeInfo> {
    this.cryptoBox.assertAvailable();
    const rawMin = Number(options?.ttlMinutes ?? DEFAULT_PAIRING_TTL_MIN);
    const ttlMinutes = Number.isFinite(rawMin)
      ? Math.max(MIN_PAIRING_TTL_MIN, Math.min(MAX_PAIRING_TTL_MIN, Math.floor(rawMin)))
      : DEFAULT_PAIRING_TTL_MIN;
    const now = Date.now();
    const rawCode = generateHumanSafeChars(8);
    const pairingCode = `${rawCode.slice(0, 4)}-${rawCode.slice(4, 8)}`;
    const baseUrl = this.buildRemoteDashboardBaseUrl();
    const botSuffix =
      options?.botId && options.botId !== 'default'
        ? `&botId=${encodeURIComponent(options.botId)}`
        : '';
    const claimUrl = baseUrl
      ? `${baseUrl}?rt_pair=${encodeURIComponent(pairingCode)}${botSuffix}`
      : null;

    let qrDataUrl: string | null = null;
    try {
      const qrTarget = claimUrl || `CUYARA-REMOTE:${this.state.config.hostId}:${pairingCode}`;
      qrDataUrl = await QRCode.toDataURL(qrTarget, {
        width: 240,
        margin: 1,
        color: { dark: '#052E16', light: '#FFFFFF' },
      });
    } catch {
      qrDataUrl = null;
    }

    const challenge: RemotePairingChallengeInfo = {
      pairingId: `rpair_${crypto.randomBytes(6).toString('hex')}`,
      pairingCode,
      qrDataUrl,
      claimUrl,
      hostId: this.state.config.hostId,
      deviceLabel:
        String(options?.deviceLabel ?? '').trim().slice(0, 60) || 'Perangkat Remote Baru',
      scope: normalizeRemoteScope(options?.scope),
      botId: options?.botId?.trim() || undefined,
      issuedByUserId: options?.issuedByUserId?.trim() || undefined,
      status: 'PENDING',
      createdAtMs: now,
      expiresAtMs: now + ttlMinutes * 60_000,
      claimedAtMs: null,
      failedAttempts: 0,
      maxAttempts: 5,
      claimedDeviceId: null,
    };

    this.state.pairings.unshift(challenge);
    this.saveState();
    return { ...challenge };
  }

  claimPairingChallenge(input: {
    pairingCode: string;
    expectedHostId?: string;
    deviceName?: string;
    clientIp?: string | null;
    userAgent?: string | null;
    transport?: 'REMOTE_TUNNEL' | 'REMOTE_DIRECT' | 'LOCAL';
    ttlHours?: number;
  }): {
    token: string;
    device: TrustedRemoteDeviceInfo;
    pairing: RemotePairingChallengeInfo;
  } {
    this.cryptoBox.assertAvailable();
    if (input.expectedHostId !== undefined && String(input.expectedHostId).trim()) {
      const checkExpected = validateStrictRemoteHostId(input.expectedHostId);
      if (!checkExpected.ok || checkExpected.hostId !== this.state.config.hostId) {
        throw new Error('Kode pairing ditolak: Host ID tidak cocok dengan instalasi target.');
      }
    }
    const ipHint = maskClientIpHint(input.clientIp);
    const now = Date.now();

    const failState = this.claimFailures.get(ipHint);
    if (failState?.lockedUntilMs && now < failState.lockedUntilMs) {
      const waitSec = Math.max(1, Math.ceil((failState.lockedUntilMs - now) / 1000));
      throw new Error(
        `Terlalu banyak percobaan kode pairing remote gagal. Coba lagi dalam ${waitSec} detik.`
      );
    }

    const cleanCode = String(input.pairingCode ?? '')
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '');
    if (cleanCode.length !== 8) {
      throw new Error('Kode pairing remote harus terdiri dari 8 karakter.');
    }

    let matched: RemotePairingChallengeInfo | null = null;
    let expiredMutated = false;
    for (const p of this.state.pairings) {
      if (p.status === 'PENDING' && now >= p.expiresAtMs) {
        p.status = 'EXPIRED';
        expiredMutated = true;
        continue;
      }
      if (p.hostId && p.hostId !== this.state.config.hostId) {
        continue;
      }
      const pClean = p.pairingCode.replace(/[^A-Z0-9]/g, '').toUpperCase();
      if (p.status === 'PENDING' && timingSafeHexEqual(cleanCode, pClean)) {
        matched = p;
        break;
      }
    }

    if (!matched) {
      const nextAttempts = (failState?.attempts ?? 0) + 1;
      const lockedUntilMs =
        nextAttempts >= 5 ? now + 5 * 60_000 : null;
      this.claimFailures.set(ipHint, { attempts: nextAttempts, lockedUntilMs });

      // Increment failed attempts on active pending challenges so an attacker cannot keep guessing indefinitely
      let mutated = expiredMutated;
      for (const p of this.state.pairings) {
        if (p.status === 'PENDING') {
          p.failedAttempts += 1;
          if (p.failedAttempts >= p.maxAttempts) {
            p.status = 'REVOKED';
          }
          mutated = true;
        }
      }
      if (mutated) {
        this.saveState();
      }
      this.recordAudit({
        deviceId: 'unpaired',
        deviceName: String(input.deviceName ?? 'Unknown Device').slice(0, 48),
        scope: 'VIEW_ONLY',
        transport: 'PAIRING',
        clientIpHint: ipHint,
        method: 'POST',
        path: '/remote/pairings/claim',
        allowed: false,
        statusCode: 400,
        detail: 'Klaim kode pairing remote ditolak (kode salah/kedaluwarsa)',
      });
      throw new Error('Kode pairing remote tidak valid, sudah digunakan, dicabut, atau kedaluwarsa.');
    }

    this.claimFailures.delete(ipHint);
    const rawHours = Number(input.ttlHours ?? DEFAULT_DEVICE_TTL_HOURS);
    const ttlHours = Number.isFinite(rawHours)
      ? Math.max(MIN_DEVICE_TTL_HOURS, Math.min(MAX_DEVICE_TTL_HOURS, Math.floor(rawHours)))
      : DEFAULT_DEVICE_TTL_HOURS;

    const uaHints = parseUserAgentHints(input.userAgent);
    const deviceId = `rdev_${crypto.randomBytes(6).toString('hex')}`;
    const rawToken = `cyr_${crypto.randomBytes(28).toString('base64url')}`;
    const deviceName =
      String(input.deviceName ?? '').trim().slice(0, 60) || matched.deviceLabel;

    const deviceRec: StoredTrustedRemoteDevice = {
      deviceId,
      deviceName,
      platform: uaHints.platform,
      browserHint: uaHints.browserHint,
      tokenHash: sha256Hex(rawToken),
      tokenPreview: `${rawToken.slice(0, 8)}••••${rawToken.slice(-4)}`,
      tokenVersion: 1,
      scope: matched.scope,
      botId: matched.botId,
      issuedByUserId: matched.issuedByUserId,
      pairingId: matched.pairingId,
      transportLastUsed: input.transport ?? 'REMOTE_DIRECT',
      lastIpHint: ipHint,
      createdAtMs: now,
      expiresAtMs: now + ttlHours * 3_600_000,
      lastSeenAtMs: now,
      lastRotatedAtMs: null,
      revokedAtMs: null,
    };

    matched.status = 'CLAIMED';
    matched.claimedAtMs = now;
    matched.claimedDeviceId = deviceId;
    matched.deviceLabel = deviceName;

    this.state.devices.unshift(deviceRec);
    this.saveState();

    const pub = this.toPublicDevice(deviceRec);
    this.recordAudit({
      deviceId: pub.deviceId,
      deviceName: pub.deviceName,
      scope: pub.scope,
      transport: 'PAIRING',
      clientIpHint: ipHint,
      method: 'POST',
      path: '/remote/pairings/claim',
      allowed: true,
      statusCode: 200,
      detail: `Perangkat remote terhubung (${pub.platform} · ${pub.browserHint})`,
    });

    return {
      token: rawToken,
      device: pub,
      pairing: { ...matched },
    };
  }

  verifyRemoteToken(
    rawToken: string | undefined | null,
    ctx?: {
      clientIp?: string | null;
      transport?: 'REMOTE_TUNNEL' | 'REMOTE_DIRECT' | 'LOCAL';
      userAgent?: string | null;
    }
  ): TrustedRemoteDeviceInfo | null {
    const clean = String(rawToken ?? '').trim();
    if (!clean || !clean.startsWith('cyr_')) return null;
    const candidateHash = sha256Hex(clean);
    const now = Date.now();

    for (const dev of this.state.devices) {
      if (!timingSafeHexEqual(candidateHash, dev.tokenHash)) continue;
      if (dev.revokedAtMs !== null) return null;
      if (now >= dev.expiresAtMs) return null;
      dev.lastSeenAtMs = now;
      if (ctx?.clientIp) {
        dev.lastIpHint = maskClientIpHint(ctx.clientIp);
      }
      if (ctx?.transport) {
        dev.transportLastUsed = ctx.transport;
      }
      if (ctx?.userAgent) {
        const hints = parseUserAgentHints(ctx.userAgent);
        dev.platform = hints.platform;
        dev.browserHint = hints.browserHint;
      }
      return this.toPublicDevice(dev);
    }
    return null;
  }

  rotateDeviceToken(deviceId: string): {
    token: string;
    device: TrustedRemoteDeviceInfo;
  } {
    this.cryptoBox.assertAvailable();
    const now = Date.now();
    const target = this.state.devices.find((d) => d.deviceId === deviceId);
    if (!target || target.revokedAtMs !== null || now >= target.expiresAtMs) {
      throw new Error('Sesi perangkat remote sudah tidak aktif atau dicabut.');
    }
    const nextToken = `cyr_${crypto.randomBytes(28).toString('base64url')}`;
    target.tokenHash = sha256Hex(nextToken);
    target.tokenPreview = `${nextToken.slice(0, 8)}••••${nextToken.slice(-4)}`;
    target.tokenVersion += 1;
    target.lastRotatedAtMs = now;
    target.lastSeenAtMs = now;
    this.saveState();

    const pub = this.toPublicDevice(target);
    this.recordAudit({
      deviceId: pub.deviceId,
      deviceName: pub.deviceName,
      scope: pub.scope,
      transport: target.transportLastUsed === 'REMOTE_TUNNEL' ? 'REMOTE_TUNNEL' : 'REMOTE_DIRECT',
      clientIpHint: pub.lastIpHint || 'unknown',
      method: 'POST',
      path: '/remote/auth/rotate',
      allowed: true,
      statusCode: 200,
      detail: `Token dirotasi ke versi v${pub.tokenVersion}`,
    });
    return { token: nextToken, device: pub };
  }

  isDeviceActive(deviceId: string | undefined | null, minTokenVersion?: number): boolean {
    const id = String(deviceId ?? '').trim();
    if (!id) return false;
    const target = this.state.devices.find((d) => d.deviceId === id);
    if (!target) return false;
    if (target.revokedAtMs !== null || Date.now() >= target.expiresAtMs) return false;
    if (typeof minTokenVersion === 'number' && target.tokenVersion !== minTokenVersion) {
      return false;
    }
    return true;
  }

  verifyActiveDeviceById(
    deviceId: string | undefined | null,
    expectedTokenVersion?: number,
    ctx?: {
      clientIp?: string | null;
      transport?: 'REMOTE_TUNNEL' | 'REMOTE_DIRECT' | 'LOCAL';
      userAgent?: string | null;
    }
  ): TrustedRemoteDeviceInfo | null {
    const id = String(deviceId ?? '').trim();
    if (!id) return null;
    const dev = this.state.devices.find((d) => d.deviceId === id);
    if (!dev) return null;
    const now = Date.now();
    if (dev.revokedAtMs !== null || now >= dev.expiresAtMs) return null;
    if (typeof expectedTokenVersion === 'number' && dev.tokenVersion !== expectedTokenVersion) {
      return null;
    }
    dev.lastSeenAtMs = now;
    if (ctx?.clientIp) {
      dev.lastIpHint = maskClientIpHint(ctx.clientIp);
    }
    if (ctx?.transport) {
      dev.transportLastUsed = ctx.transport;
    }
    if (ctx?.userAgent) {
      const hints = parseUserAgentHints(ctx.userAgent);
      dev.platform = hints.platform;
      dev.browserHint = hints.browserHint;
    }
    return this.toPublicDevice(dev);
  }

  revokePairing(pairingId: string): boolean {
    const target = this.state.pairings.find((p) => p.pairingId === pairingId);
    if (!target || target.status === 'REVOKED') return false;
    target.status = 'REVOKED';
    if (target.claimedDeviceId) {
      const dev = this.state.devices.find((d) => d.deviceId === target.claimedDeviceId);
      if (dev && dev.revokedAtMs === null) {
        dev.revokedAtMs = Date.now();
      }
    }
    this.saveState();
    return true;
  }

  revokePendingPairings(targetIdOrCode?: string): { revokedCount: number; revokedIds: string[] } {
    const filterClean = String(targetIdOrCode ?? '').trim();
    const filterCode = filterClean.toUpperCase().replace(/[^A-Z0-9]/g, '');
    const revokedIds: string[] = [];
    const now = Date.now();

    for (const p of this.state.pairings) {
      if (p.status === 'PENDING' && now >= p.expiresAtMs) {
        p.status = 'EXPIRED';
        continue;
      }
      if (p.status !== 'PENDING') continue;
      if (filterClean) {
        const pCode = p.pairingCode.toUpperCase().replace(/[^A-Z0-9]/g, '');
        if (p.pairingId !== filterClean && pCode !== filterCode) {
          continue;
        }
      }
      p.status = 'REVOKED';
      revokedIds.push(p.pairingId);
    }

    if (revokedIds.length > 0) {
      this.saveState();
    }
    return { revokedCount: revokedIds.length, revokedIds };
  }

  revokeDevice(deviceId: string): boolean {
    const target = this.state.devices.find((d) => d.deviceId === deviceId);
    if (!target || target.revokedAtMs !== null) return false;
    target.revokedAtMs = Date.now();
    this.saveState();
    this.recordAudit({
      deviceId: target.deviceId,
      deviceName: target.deviceName,
      scope: normalizeRemoteScope(target.scope),
      transport: 'REMOTE_DIRECT',
      clientIpHint: target.lastIpHint || 'host',
      method: 'DELETE',
      path: `/remote/devices/${target.deviceId}`,
      allowed: true,
      statusCode: 200,
      detail: 'Akses perangkat remote dicabut oleh admin',
    });
    return true;
  }

  revokeAllDevices(): number {
    const now = Date.now();
    let count = 0;
    for (const dev of this.state.devices) {
      if (dev.revokedAtMs === null && now < dev.expiresAtMs) {
        dev.revokedAtMs = now;
        count += 1;
      }
    }
    for (const p of this.state.pairings) {
      if (p.status === 'PENDING') {
        p.status = 'REVOKED';
      }
    }
    if (count > 0 || this.state.pairings.some((p) => p.status === 'REVOKED')) {
      this.saveState();
    }
    return count;
  }

  markWsConnected(deviceId: string | null | undefined): void {
    if (!deviceId) return;
    this.activeWsByDevice.set(deviceId, (this.activeWsByDevice.get(deviceId) ?? 0) + 1);
  }

  markWsDisconnected(deviceId: string | null | undefined): void {
    if (!deviceId) return;
    const next = Math.max(0, (this.activeWsByDevice.get(deviceId) ?? 0) - 1);
    if (next === 0) {
      this.activeWsByDevice.delete(deviceId);
    } else {
      this.activeWsByDevice.set(deviceId, next);
    }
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
      for (const [bucketKey, timestamps] of this.rateBuckets.entries()) {
        if (timestamps.every((ts) => now - ts >= windowMs)) {
          this.rateBuckets.delete(bucketKey);
        }
      }
    }
    return true;
  }

  recordAudit(entry: Omit<RemoteAuditEntry, 'id' | 'timestampMs'>): void {
    const next: RemoteAuditEntry = {
      id: `ra_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`,
      timestampMs: Date.now(),
      deviceId: sanitizeLogText(entry.deviceId).slice(0, 48),
      deviceName: sanitizeLogText(entry.deviceName).slice(0, 60),
      scope: normalizeRemoteScope(entry.scope),
      transport: entry.transport,
      clientIpHint: sanitizeLogText(entry.clientIpHint).slice(0, 48),
      method: sanitizeLogText(entry.method).slice(0, 12),
      path: sanitizeLogText(entry.path).slice(0, 120),
      allowed: Boolean(entry.allowed),
      statusCode: Number(entry.statusCode) || 0,
      detail: sanitizeLogText(entry.detail).slice(0, 180),
    };
    this.auditLogs.unshift(next);
    if (this.auditLogs.length > MAX_AUDIT_LOGS) {
      this.auditLogs = this.auditLogs.slice(0, MAX_AUDIT_LOGS);
    }
  }

  listAuditLogs(limit = 60): RemoteAuditEntry[] {
    const max = Math.max(1, Math.min(MAX_AUDIT_LOGS, Math.floor(limit)));
    return this.auditLogs.slice(0, max);
  }

  getStatusSnapshot(options?: {
    ownerLockConfigured?: boolean;
    maskPairingCodes?: boolean;
    redactRelayUrl?: boolean;
  }): RemoteControlStatusSnapshot {
    const devices = this.listDevices();
    const redact = Boolean(options?.redactRelayUrl);
    const auditLogs = this.listAuditLogs(60).map((entry) =>
      redact
        ? {
            ...entry,
            detail: sanitizeRemoteTextForBrowser(entry.detail) ?? entry.detail,
          }
        : entry
    );
    return {
      config: this.getPublicRelayConfig({ redactRelayUrl: redact }),
      tunnel: this.getTunnelStatus({ redactRelayUrl: redact }),
      activeDeviceCount: devices.filter((d) => d.active).length,
      onlineDeviceCount: devices.filter((d) => d.online).length,
      devices,
      pairings: this.listPairings(Boolean(options?.maskPairingCodes)),
      auditLogs,
      ownerLockConfigured: Boolean(options?.ownerLockConfigured),
      keystoreAvailable: this.cryptoBox.isAvailable(),
    };
  }
}
