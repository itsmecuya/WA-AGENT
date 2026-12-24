import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response, type Router } from 'express';
import { isValidAssetConfigKey } from './assetConfigManager.ts';
import { REGISTERED_COMMANDS } from './commandHandler.ts';
import {
  hasDangerousPrototypeKey,
  resolveSafeSubpath,
  validateConfigPatchInput,
} from './configManager.ts';
import { ConfigMigrationError } from './configMigration.ts';
import { FullMigrationError } from './fullMigration.ts';
import { ImageHostingError } from './imageHostingService.ts';
import { SessionTransferError } from './sessionTransfer.ts';
import { maskPhoneNumber, sanitizeLogText } from './logger.ts';
import { isMediaBinaryAvailable, runMediaCommand } from './nativeCommandRunner.ts';
import { BotAccessDeniedError, type MultiBotManager, type TenantScope } from './multiBotManager.ts';
import {
  isLoopbackIp,
  isPrivateLanIp,
  normalizeLanScope,
  type LanDashboardController,
  type PublicLanDashboardToken,
} from './localSecurityManager.ts';
import {
  maskClientIpHint,
  normalizeRemoteMode,
  normalizeRemoteScope,
  type RemoteControlManager,
} from './remoteControlManager.ts';
import {
  CuyaraCookieSessionManager,
  sanitizeCookieHostSegment,
  validateCookieCsrfAndOrigin,
  type CookieTargetContext,
  type CuyaraCookieClaims,
} from './cookieSession.ts';
import type { RemoteTunnelClient } from './remoteTunnelClient.ts';
import { SecretCryptoUnavailableError } from './secretCrypto.ts';
import type { PublicUserAccount, UserRole } from './userAuthManager.ts';
import { VISUAL_WORKFLOW_TEMPLATES } from './groupIntelligenceEngine.ts';
import { CUYARA_FEATURE_REGISTRY } from '../src/core/groupFeatureRegistry.ts';
import type {
  AiAssistMode,
  AiProviderId,
  AuditActionSource,
  AuditExecutionStatus,
  AutomationWorkflow,
  AutoReadStoryConfig,
  BotRuntimeInfo,
  ContactFilterGroup,
  CoreErrorCategory,
  ForwardTargetEndpoint,
  ForwardTargetMode,
  GroupFeatureSuiteConfig,
  GroupProtectionSettings,
  ImageHostingProviderId,
  JobTraceFinalStatus,
  LanPermissionScope,
  MediaFilterKind,
  MediaFilterSource,
  MultiAccountAutomationSnapshot,
  PersonalReminderChannel,
  PersonalReminderRepeat,
  PersonalTodoPriority,
  PersonalVaultItemType,
  PostStoryPayload,
  PriorityContactEntry,
  PrivateForwardContactRuleMode,
  PrivateForwarderSnapshot,
  PrivateForwardMediaFilter,
  RuntimeIntelligenceSnapshot,
  RuntimeQueueSummary,
  ServerAutoResponderRule,
  ServerScheduledTask,
  StudioFilterCategory,
  StudioMediaArchiveSettings,
  StudioRetentionPolicy,
  StickerAudioAspectRatio,
  StickerAudioMode,
  StickerAudioQuality,
  SystemOpsSummarySnapshot,
  TrustedRemoteDeviceInfo,
  WhatsAppPrivacySettings,
} from './types.ts';
import type { IncidentTraceStore } from './incidentDiagnostics.ts';
import { PairingCodeInProgressError, type WhatsAppBotRuntime } from './whatsappRuntime.ts';

interface AuthenticatedRequest extends Request {
  authUser?: PublicUserAccount;
  authSessionSid?: string;
  scopedTicketBotId?: string;
  isLanClient?: boolean;
  lanDashboardToken?: PublicLanDashboardToken;
  isRemoteClient?: boolean;
  remoteDevice?: TrustedRemoteDeviceInfo;
  remoteTransport?: 'REMOTE_TUNNEL' | 'REMOTE_DIRECT';
  remoteClientIpHint?: string;
  ownerSessionValid?: boolean;
  ownerReauthValid?: boolean;
  verifiedLocalLoopback?: boolean;
  cookieClaims?: CuyaraCookieClaims | null;
  cookieHadRaw?: boolean;
  cookieNameUsed?: string;
  remoteCookieUsed?: boolean;
  ownerCookieUsed?: boolean;
  userCookieUsed?: boolean;
}

function hasUntrustedProxyForwardHeaders(req: Request): boolean {
  return Boolean(
    req.headers['x-forwarded-for'] ||
      req.headers.forwarded ||
      req.headers['x-real-ip'] ||
      req.headers['x-forwarded-host']
  );
}

function isDirectHostLoopback(req: AuthenticatedRequest): boolean {
  return (
    !req.isLanClient &&
    !req.isRemoteClient &&
    !hasUntrustedProxyForwardHeaders(req) &&
    isLoopbackIp(req.socket?.remoteAddress) &&
    isLoopbackIp(req.ip || req.socket?.remoteAddress)
  );
}

function isSensitiveOwnerRoute(
  method: string,
  pathName: string,
  isLanClient = false,
  isRemoteClient = false
): boolean {
  const m = method.toUpperCase();
  if (m === 'DELETE' && (pathName === '/bot/session' || /^\/bots\/[^/]+\/session$/.test(pathName))) return true;
  if (m === 'DELETE' && /^\/bots\/[^/]+$/.test(pathName)) return true;
  if (m === 'PUT' && pathName === '/bots/global-config') return true;
  if ((m === 'PUT' || m === 'POST' || m === 'DELETE') && pathName.startsWith('/bot/ai/settings')) return true;
  if (m === 'POST' && (pathName === '/bot/ai/reset' || pathName === '/bot/ai/test')) return true;
  if (
    (m === 'PUT' || m === 'POST' || m === 'DELETE') &&
    (pathName.startsWith('/bot/qr/hosting-settings') || pathName === '/bot/qr/hosting-cache/clear')
  ) {
    return true;
  }
  if ((m === 'PUT' || m === 'POST') && pathName.startsWith('/bot/privacy')) return true;
  if (m === 'POST' && pathName === '/bot/plugins/custom') return true;
  if (m === 'POST' && /^\/bot\/plugins\/registry\/[^/]+\/(approve|revoke)$/.test(pathName)) return true;
  if (m === 'DELETE' && /^\/bot\/plugins\/custom\/[^/]+$/.test(pathName)) return true;
  if (m === 'POST' && /^\/bot\/plugins\/store\/[^/]+\/(install|toggle)$/.test(pathName)) return true;
  if (m === 'DELETE' && /^\/bot\/plugins\/store\/[^/]+$/.test(pathName)) return true;
  if (
    m === 'POST' &&
    (pathName === '/bot/backups/restore' ||
      pathName === '/bot/backups/encrypted-export' ||
      pathName === '/bot/backups/encrypted-restore')
  ) {
    return true;
  }
  if (m === 'POST' && pathName.startsWith('/bot/migration/')) return true;
  if (m === 'POST' && pathName.startsWith('/bot/session/transfer/')) return true;
  if (m === 'DELETE' && /^\/bot\/backups\/[^/]+$/.test(pathName)) return true;
  if (m === 'GET' && /^\/bot\/backups\/[^/]+\/download$/.test(pathName)) return true;
  if (m === 'GET' && pathName === '/bot/vault/export') return true;
  if (m === 'DELETE' && /^\/bot\/vault\/items\/[^/]+$/.test(pathName)) return true;
  if (m === 'POST' && pathName === '/bot/vault/clear') return true;
  if (m === 'DELETE' && pathName === '/bot/logs') return true;
  if (m === 'PUT' && pathName === '/system/device-context') return true;
  if (
    m === 'POST' &&
    (pathName === '/system/intelligence/recover' || pathName === '/system/intelligence/crash-loop/override')
  ) {
    return true;
  }
  if ((m === 'POST' || m === 'PUT') && (pathName.startsWith('/auth/users') || pathName === '/auth/policy')) {
    return true;
  }
  if (m === 'POST' && pathName === '/security/owner/change-pin') return true;
  if (m === 'POST' && pathName === '/security/owner/recovery-codes/regenerate') return true;
  if (
    (m === 'POST' || m === 'DELETE' || (isLanClient && m === 'GET')) &&
    pathName.startsWith('/dashboard/lan/') &&
    pathName !== '/dashboard/lan/pairings/claim'
  ) {
    return true;
  }
  if (
    (m === 'POST' || m === 'DELETE' || ((isLanClient || isRemoteClient) && m === 'GET')) &&
    pathName.startsWith('/remote/') &&
    pathName !== '/remote/pairings/claim' &&
    pathName !== '/remote/health' &&
    pathName !== '/remote/auth/rotate'
  ) {
    return true;
  }
  return false;
}

const SERVER_BOOT_TIME_MS = Date.now();

export interface ApiServerLifecycleInfo {
  instanceId?: string;
  ready: boolean;
  lifecycleState: 'STARTING' | 'READY' | 'RECOVERING' | 'RESTARTING' | 'ERROR';
  bootStartedAtMs: number;
  readyAtMs: number | null;
  startupDurationMs: number | null;
  heartbeatAtMs?: number;
  heartbeatAgeMs?: number;
  restartReason?: string | null;
  lastError?: string | null;
  warningCount?: number;
  lastWarningAtMs?: number | null;
  lastWarningMessage?: string | null;
}

function mapGeminiErrorMetadata(
  err: unknown,
  cleanMessage: string
): { code: string; httpStatus: number; geminiStatus: string } {
  const rawStatus =
    typeof (err as { httpStatus?: number })?.httpStatus === 'number'
      ? (err as { httpStatus: number }).httpStatus
      : null;
  const geminiStatus = String(
    (err as { geminiStatus?: string })?.geminiStatus ?? ''
  ).trim();
  const lower = cleanMessage.toLowerCase();

  if (
    geminiStatus === 'missing_key' ||
    lower.includes('belum dikonfigurasi') ||
    lower.includes('api key belum')
  ) {
    return { code: 'GEMINI_MISSING_KEY', httpStatus: rawStatus ?? 400, geminiStatus: 'missing_key' };
  }
  if (
    geminiStatus === 'invalid_key' ||
    rawStatus === 401 ||
    rawStatus === 403 ||
    lower.includes('tidak valid')
  ) {
    return { code: 'GEMINI_INVALID_KEY', httpStatus: rawStatus ?? 401, geminiStatus: 'invalid_key' };
  }
  if (
    geminiStatus === 'quota_exceeded' ||
    rawStatus === 429 ||
    lower.includes('quota') ||
    lower.includes('rate limit')
  ) {
    return { code: 'GEMINI_QUOTA_EXCEEDED', httpStatus: 429, geminiStatus: 'quota_exceeded' };
  }
  if (lower.includes('timeout') || rawStatus === 504) {
    return { code: 'GEMINI_TIMEOUT', httpStatus: 504, geminiStatus: geminiStatus || 'unavailable' };
  }
  if (lower.includes('dinonaktifkan')) {
    return { code: 'GEMINI_DISABLED', httpStatus: 400, geminiStatus: 'disabled' };
  }
  if (rawStatus === 404 || (lower.includes('model') && lower.includes('tidak ditemukan'))) {
    return {
      code: 'GEMINI_MODEL_NOT_FOUND',
      httpStatus: 404,
      geminiStatus: geminiStatus || 'unavailable',
    };
  }
  return {
    code: 'GEMINI_FAILED',
    httpStatus: rawStatus ?? 502,
    geminiStatus: geminiStatus || 'unavailable',
  };
}

function getSafeDownloadFilename(name: string, fallback: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, '_') || fallback;
}

function isMultiBotManager(candidate: WhatsAppBotRuntime | MultiBotManager): candidate is MultiBotManager {
  return (
    typeof (candidate as MultiBotManager).listRuntimes === 'function' &&
    typeof (candidate as MultiBotManager).getRuntime === 'function'
  );
}

function sendRouteError(
  res: Response,
  err: unknown,
  fallbackStatus = 400,
  fallbackMsg = 'Permintaan gagal diproses.'
): void {
  if (err instanceof SecretCryptoUnavailableError) {
    res.status(503).json({
      error: sanitizeLogText(err.message),
      code: err.code,
      storageMode: err.storageMode,
    });
    return;
  }
  if (err instanceof BotAccessDeniedError) {
    res.status(403).json({ error: err.message });
    return;
  }
  if (err instanceof PairingCodeInProgressError) {
    res.status(409).json({ error: sanitizeLogText(err.message), code: err.code });
    return;
  }
  const rawMsg = err instanceof Error ? err.message : fallbackMsg;
  const msg = sanitizeLogText(rawMsg);
  const status = msg.startsWith('Akses ditolak')
    ? 403
    : msg.includes('tidak ditemukan')
      ? 404
      : fallbackStatus;
  res.status(status).json({ error: msg });
}

function extractBearerToken(req: Request): string {
  const header = typeof req.headers.authorization === 'string' ? req.headers.authorization.trim() : '';
  if (!header) return '';
  if (header.toLowerCase().startsWith('bearer ')) {
    return header.slice(7).trim();
  }
  return '';
}

function timingSafeStringEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function isMediaTicketPath(pathName: string): boolean {
  return (
    /^\/bot\/media\/[^/]+\/file$/.test(pathName) ||
    /^\/bot\/media\/[^/]+\/thumb$/.test(pathName) ||
    /^\/bot\/qr\/[^/]+\/file$/.test(pathName) ||
    /^\/bot\/qr-media\/[^/]+$/.test(pathName) ||
    /^\/bot\/pdf\/[^/]+\/file$/.test(pathName) ||
    /^\/bot\/backups\/[^/]+\/download$/.test(pathName) ||
    /^\/bot\/assets\/[^/]+\/local$/.test(pathName) ||
    /^\/bot\/media\/sticker-audio\/[^/]+\/file$/.test(pathName) ||
    /^\/bot\/vault\/items\/[^/]+\/file$/.test(pathName)
  );
}

const inFlightThumbnails = new Map<string, Promise<string | null>>();
const MAX_THUMB_CACHE_FILES = 400;

function isValidMediaId(raw: string): boolean {
  if (!raw || raw.length > 200) return false;
  if (raw.includes('..') || raw.includes('/') || raw.includes('\\') || raw.includes('\0')) {
    return false;
  }
  return true;
}

function parseQueryString(value: unknown, maxLen = 120): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function parseOptionalInt(value: unknown): number | undefined {
  if (typeof value !== 'string' && typeof value !== 'number') return undefined;
  const trimmed = String(value).trim();
  if (!trimmed) return undefined;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? Math.floor(parsed) : undefined;
}

function pruneThumbCacheDir(cacheDir: string): void {
  try {
    const names = fs.readdirSync(cacheDir);
    if (names.length <= MAX_THUMB_CACHE_FILES) return;
    const stats = names
      .map((name) => {
        const filePath = path.join(cacheDir, name);
        try {
          const st = fs.statSync(filePath);
          return { filePath, mtimeMs: st.mtimeMs };
        } catch {
          return null;
        }
      })
      .filter((entry): entry is { filePath: string; mtimeMs: number } => entry !== null)
      .sort((a, b) => a.mtimeMs - b.mtimeMs);
    const excess = stats.length - Math.floor(MAX_THUMB_CACHE_FILES * 0.8);
    for (let i = 0; i < excess; i += 1) {
      try {
        fs.unlinkSync(stats[i].filePath);
      } catch {
        // Ignore race unlink errors.
      }
    }
  } catch {
    // Non-fatal cache prune.
  }
}

async function getOrCreateFfmpegThumbnail(params: {
  sourcePath: string;
  downloadsBaseDir: string;
  cacheKey: string;
  width: number;
  kind: string;
}): Promise<string | null> {
  const { sourcePath, downloadsBaseDir, cacheKey, width, kind } = params;
  if (kind !== 'IMAGE' && kind !== 'VIDEO') return null;
  if (!isMediaBinaryAvailable('ffmpeg')) return null;

  const cacheDir = resolveSafeSubpath(downloadsBaseDir, '.thumb_cache');
  const fileName = `${cacheKey}.jpg`;
  const thumbPath = resolveSafeSubpath(cacheDir, fileName);

  if (fs.existsSync(thumbPath)) {
    try {
      const st = fs.statSync(thumbPath);
      if (st.size > 0) return thumbPath;
    } catch {
      // Regenerate below.
    }
  }

  const existingJob = inFlightThumbnails.get(thumbPath);
  if (existingJob) {
    return existingJob;
  }

  const job = (async (): Promise<string | null> => {
    const tmpPath = `${thumbPath}.${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2, 6)}.tmp.jpg`;
    try {
      fs.mkdirSync(cacheDir, { recursive: true });
      const scaleFilter = `scale='min(${width},iw)':-2:force_original_aspect_ratio=decrease`;
      const args =
        kind === 'VIDEO'
          ? [
              '-y',
              '-ss',
              '00:00:00.500',
              '-i',
              sourcePath,
              '-frames:v',
              '1',
              '-vf',
              scaleFilter,
              '-q:v',
              '6',
              tmpPath,
            ]
          : [
              '-y',
              '-i',
              sourcePath,
              '-frames:v',
              '1',
              '-vf',
              scaleFilter,
              '-q:v',
              '6',
              tmpPath,
            ];
      await runMediaCommand('ffmpeg', args, { timeoutMs: 8_000 });
      if (fs.existsSync(tmpPath)) {
        const st = fs.statSync(tmpPath);
        if (st.size > 0) {
          fs.renameSync(tmpPath, thumbPath);
          pruneThumbCacheDir(cacheDir);
          return thumbPath;
        }
      }
      return null;
    } catch {
      return null;
    } finally {
      try {
        if (fs.existsSync(tmpPath)) {
          fs.unlinkSync(tmpPath);
        }
      } catch {
        // Ignore cleanup error.
      }
      inFlightThumbnails.delete(thumbPath);
    }
  })();

  inFlightThumbnails.set(thumbPath, job);
  return job;
}

export function createBotApiRouter(
  runtimeOrManager: WhatsAppBotRuntime | MultiBotManager,
  options?: {
    lanDashboard?: LanDashboardController;
    remoteControl?: RemoteControlManager;
    remoteTunnelClient?: RemoteTunnelClient;
    internalRemoteTunnelSecret?: string;
    cookieSessions?: CuyaraCookieSessionManager;
    allowedOrigins?: Set<string>;
    getLifecycleStatus?: () => ApiServerLifecycleInfo;
    onSessionInvalidated?: (hint?: {
      ownerToken?: string;
      userToken?: string;
      userId?: string;
      remoteDeviceId?: string;
      remoteTokenVersion?: number;
      reason?: string;
    }) => void;
  }
): Router {
  const router = express.Router();

  // Echo or generate sanitized correlation ID for safe request tracing
  router.use((req: Request, res: Response, next: NextFunction) => {
    const rawId =
      typeof req.headers['x-cuyara-request-id'] === 'string'
        ? req.headers['x-cuyara-request-id'].trim()
        : '';
    const safeId = /^[A-Za-z0-9_-]{4,64}$/.test(rawId)
      ? rawId
      : `srv-${crypto.randomBytes(4).toString('hex')}`;
    res.setHeader('x-cuyara-request-id', safeId);
    next();
  });

  router.use(express.json({ limit: '35mb' }));

  const manager = isMultiBotManager(runtimeOrManager) ? runtimeOrManager : null;
  const userAuth = manager ? manager.getUserAuthManager() : null;
  const ownerSecurity = manager ? manager.getLocalOwnerSecurity() : null;
  const lanDashboard = options?.lanDashboard ?? manager?.getLanDashboardController() ?? null;
  const remoteControl = options?.remoteControl ?? null;
  const remoteTunnelClient = options?.remoteTunnelClient ?? null;
  const internalRemoteTunnelSecret = String(options?.internalRemoteTunnelSecret ?? '').trim();
  const runtimeIntelligence = manager?.getRuntimeIntelligence() ?? null;

  const storageDirForCookies =
    manager?.getStorageRootDir() ?? path.resolve(process.cwd(), 'data');
  const cookieSessions =
    options?.cookieSessions ?? new CuyaraCookieSessionManager(storageDirForCookies);
  const configuredAllowedOrigins = options?.allowedOrigins ?? new Set<string>();
  const isProdEnv = process.env.NODE_ENV === 'production';

  const buildCookieCtx = (req: AuthenticatedRequest): CookieTargetContext => {
    const cfg = remoteControl?.getPublicRelayConfig();
    return {
      isRemoteClient: Boolean(req.isRemoteClient),
      remoteTransport: req.remoteTransport ?? null,
      hostId: cfg?.hostId ?? null,
      allowLocalRelay: Boolean(cfg?.allowLocalRelay),
      secureRequest: Boolean(req.secure),
      originHeader: typeof req.headers.origin === 'string' ? req.headers.origin : undefined,
      refererHeader: typeof req.headers.referer === 'string' ? req.headers.referer : undefined,
      forwardedProto:
        typeof req.headers['x-forwarded-proto'] === 'string'
          ? req.headers['x-forwarded-proto']
          : undefined,
    };
  };

  const resolveAllowedProxyOriginSet = (): Set<string> => {
    const combined = new Set<string>(configuredAllowedOrigins);
    if (remoteControl) {
      for (const origin of remoteControl.getAllowedPublicProxyOrigins()) {
        combined.add(origin);
      }
    }
    return combined;
  };

  const enforceCookieCsrf = (req: AuthenticatedRequest, res: Response): boolean => {
    const check = validateCookieCsrfAndOrigin(req, {
      allowedProxyOrigins: resolveAllowedProxyOriginSet(),
      allowedConfiguredOrigins: configuredAllowedOrigins,
      trustProxy: Boolean(req.app?.get('trust proxy')),
      allowLocalLoopback: !isProdEnv,
    });
    if (!check.ok) {
      res.status(403).json({
        error: check.reason || 'Permintaan lintas-origin tidak diizinkan.',
        code: 'CSRF_ORIGIN_REJECTED',
      });
      return false;
    }
    return true;
  };

  const writeSessionCookie = (
    req: AuthenticatedRequest,
    res: Response,
    nextClaims: {
      rId?: string | null;
      rVer?: number | null;
      dId?: string | null;
      oTok?: string | null;
      uTok?: string | null;
    }
  ): void => {
    const ctx = buildCookieCtx(req);
    const headerVal = cookieSessions.buildSetCookieHeader(
      {
        hId: ctx.hostId ? sanitizeCookieHostSegment(ctx.hostId) : undefined,
        rId: nextClaims.rId || undefined,
        rVer: typeof nextClaims.rVer === 'number' ? nextClaims.rVer : undefined,
        dId: nextClaims.dId || undefined,
        oTok: nextClaims.oTok || undefined,
        uTok: nextClaims.uTok || undefined,
      },
      ctx
    );
    res.setHeader('Set-Cookie', headerVal);
  };

  const preserveOrClearStaleCookie = (
    req: AuthenticatedRequest,
    res: Response,
    opts?: { dropOwner?: boolean; dropUser?: boolean; dropRemote?: boolean }
  ): void => {
    if (!req.cookieHadRaw) return;
    const prev = req.cookieClaims;
    if (!prev || opts?.dropRemote) {
      res.setHeader('Set-Cookie', cookieSessions.buildClearCookieHeader(buildCookieCtx(req)));
      return;
    }
    const nextClaims = {
      rId: prev.rId,
      rVer: prev.rVer,
      dId: prev.dId,
      oTok: opts?.dropOwner ? undefined : prev.oTok,
      uTok: opts?.dropUser ? undefined : prev.uTok,
    };
    writeSessionCookie(req, res, nextClaims);
  };

  router.use((_req: Request, res: Response, next: NextFunction) => {
    if (!runtimeIntelligence) {
      next();
      return;
    }
    const startNs = process.hrtime.bigint();
    res.on('finish', () => {
      const elapsedMs = Number(process.hrtime.bigint() - startNs) / 1_000_000;
      runtimeIntelligence.recordApiLatency(elapsedMs, res.statusCode);
    });
    next();
  });
  const getLifecycleStatus = (): ApiServerLifecycleInfo =>
    options?.getLifecycleStatus?.() ?? {
      ready: true,
      lifecycleState: 'READY',
      bootStartedAtMs: SERVER_BOOT_TIME_MS,
      readyAtMs: SERVER_BOOT_TIME_MS,
      startupDurationMs: 0,
    };

  // Sliding-window rate limit for auth endpoints (25 req / 60s per client key)
  const authRateMap = new Map<string, number[]>();
  const checkAuthRateLimit = (req: Request, res: Response): boolean => {
    const authReq = req as AuthenticatedRequest;
    const key = authReq.isRemoteClient
      ? `remote:${crypto
          .createHash('sha256')
          .update(
            String(
              req.headers['x-cuyara-remote-client-ip'] ??
                req.socket?.remoteAddress ??
                req.ip ??
                'remote'
            )
          )
          .digest('hex')
          .slice(0, 16)}`
      : String(req.ip || req.socket?.remoteAddress || 'unknown');
    const now = Date.now();
    const hits = (authRateMap.get(key) ?? []).filter((ts) => now - ts < 60_000);
    if (hits.length >= 25) {
      res.status(429).json({
        error: 'Terlalu banyak percobaan login/verifikasi. Coba lagi dalam 1 menit.',
      });
      return false;
    }
    hits.push(now);
    authRateMap.set(key, hits);
    if (authRateMap.size > 500) {
      for (const [ip, list] of authRateMap.entries()) {
        if (list.every((ts) => now - ts >= 60_000)) authRateMap.delete(ip);
      }
    }
    return true;
  };

  // Local Android loopback token, LAN #DASBOR token, and Cross-Network Remote token guard
  router.use((req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    const fromLanServer = Boolean(
      (req as unknown as { __cuyaraIsLanServer?: boolean }).__cuyaraIsLanServer
    );
    const headerDashToken =
      typeof req.headers['x-cuyara-dashboard-token'] === 'string'
        ? req.headers['x-cuyara-dashboard-token'].trim()
        : '';
    const queryDashToken = typeof req.query.dt === 'string' ? req.query.dt.trim() : '';
    const dashCandidate = headerDashToken || queryDashToken;

    if (dashCandidate && lanDashboard) {
      const verifiedDash = lanDashboard.verifyToken(dashCandidate, req.socket?.remoteAddress);
      if (verifiedDash) {
        req.lanDashboardToken = verifiedDash;
        req.isLanClient = true;
      }
    }
    if (fromLanServer) {
      req.isLanClient = true;
    }

    const tunnelHeader =
      typeof req.headers['x-cuyara-remote-tunnel-internal'] === 'string'
        ? req.headers['x-cuyara-remote-tunnel-internal'].trim()
        : '';
    const isVerifiedTunneledRequest = Boolean(
      internalRemoteTunnelSecret &&
        tunnelHeader &&
        isLoopbackIp(req.socket?.remoteAddress) &&
        timingSafeStringEqual(tunnelHeader, internalRemoteTunnelSecret)
    );
    const remoteTokenHeader =
      typeof req.headers['x-cuyara-remote-token'] === 'string'
        ? req.headers['x-cuyara-remote-token'].trim()
        : '';
    const remoteTokenQuery = typeof req.query.rt === 'string' ? req.query.rt.trim() : '';
    const remoteTokenCandidate = remoteTokenHeader || remoteTokenQuery;
    const rawRemoteIp = isVerifiedTunneledRequest
      ? String(req.headers['x-cuyara-remote-client-ip'] ?? 'relay-client').slice(0, 80)
      : String(req.socket?.remoteAddress ?? 'remote');
    req.remoteClientIpHint = maskClientIpHint(rawRemoteIp);

    const rawHeaderHostId =
      typeof req.headers['x-cuyara-host-id'] === 'string'
        ? req.headers['x-cuyara-host-id'].trim().toLowerCase()
        : '';
    const currentHostId = String(remoteControl?.getPublicRelayConfig()?.hostId ?? '')
      .trim()
      .toLowerCase();
    if (rawHeaderHostId && currentHostId && rawHeaderHostId !== currentHostId) {
      res.status(403).json({
        error: 'Host ID pada permintaan tidak cocok dengan WA AGENT host ini.',
        code: 'HOST_ID_MISMATCH',
      });
      return;
    }

    const isNonLoopbackDirectMainPort =
      !fromLanServer &&
      !isVerifiedTunneledRequest &&
      !req.lanDashboardToken &&
      !isLoopbackIp(req.socket?.remoteAddress);

    if (isVerifiedTunneledRequest || remoteTokenCandidate || isNonLoopbackDirectMainPort) {
      if (isVerifiedTunneledRequest) {
        req.isRemoteClient = true;
        req.remoteTransport = 'REMOTE_TUNNEL';
      } else if (!fromLanServer && !req.lanDashboardToken) {
        req.isRemoteClient = true;
        req.remoteTransport = 'REMOTE_DIRECT';
      }

      if (remoteTokenCandidate && remoteControl) {
        const verifiedRemote = remoteControl.verifyRemoteToken(remoteTokenCandidate, {
          clientIp: rawRemoteIp,
          transport: req.remoteTransport ?? 'REMOTE_DIRECT',
          userAgent: typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'] : null,
        });
        if (verifiedRemote) {
          req.remoteDevice = verifiedRemote;
          req.isRemoteClient = true;
          req.remoteTransport = req.remoteTransport ?? 'REMOTE_DIRECT';
        }
      }
    }

    // Read host-bound encrypted HttpOnly cookie session
    const cookieRes = cookieSessions.readFromRequest(req.headers.cookie, buildCookieCtx(req));
    req.cookieNameUsed = cookieRes.cookieName;
    req.cookieHadRaw = cookieRes.hadRawCookie;
    let resolvedCookieClaims = cookieRes.claims;

    if (req.isRemoteClient) {
      if (remoteTokenCandidate && req.remoteDevice && resolvedCookieClaims?.rId) {
        if (
          resolvedCookieClaims.rId !== req.remoteDevice.deviceId ||
          (typeof resolvedCookieClaims.rVer === 'number' &&
            resolvedCookieClaims.rVer !== req.remoteDevice.tokenVersion)
        ) {
          // Stale or mismatched cookie belonging to a different remote device/version
          resolvedCookieClaims = null;
        }
      } else if (!remoteTokenCandidate && !req.remoteDevice && resolvedCookieClaims?.rId && remoteControl) {
        const verifiedCookieDevice = remoteControl.verifyActiveDeviceById(
          resolvedCookieClaims.rId,
          resolvedCookieClaims.rVer,
          {
            clientIp: rawRemoteIp,
            transport: req.remoteTransport ?? 'REMOTE_DIRECT',
            userAgent: typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'] : null,
          }
        );
        if (verifiedCookieDevice) {
          req.remoteDevice = verifiedCookieDevice;
          req.remoteCookieUsed = true;
        } else {
          resolvedCookieClaims = null;
          res.setHeader('Set-Cookie', cookieSessions.buildClearCookieHeader(buildCookieCtx(req)));
        }
      }
    }
    req.cookieClaims = resolvedCookieClaims;

    if (req.method === 'GET' && (req.path === '/health' || req.path === '/remote/health')) {
      next();
      return;
    }

    const life = getLifecycleStatus();
    if (!life.ready) {
      res.status(503).json({
        ok: false,
        ready: false,
        instanceId: life.instanceId ?? null,
        lifecycleState: life.lifecycleState,
        code:
          life.lifecycleState === 'RESTARTING' || life.lifecycleState === 'ERROR'
            ? 'BACKEND_CRASH_OR_RESTART'
            : 'BACKEND_STARTING',
        error:
          life.lifecycleState === 'RESTARTING'
            ? 'Backend Node.js sedang memulai ulang layanan. Coba sebentar lagi.'
            : life.lifecycleState === 'ERROR'
              ? life.lastError || 'Backend Node.js mengalami error saat memulai.'
              : 'Backend Node.js sedang menyiapkan layanan internal. Coba sebentar lagi.',
      });
      return;
    }

    if (fromLanServer) {
      const isPairingClaimRoute = req.method === 'POST' && req.path === '/dashboard/lan/pairings/claim';
      if (isPairingClaimRoute) {
        if (!isPrivateLanIp(req.socket?.remoteAddress) || hasUntrustedProxyForwardHeaders(req)) {
          res.status(403).json({
            error: 'Klaim pairing hanya diizinkan dari jaringan LAN privat.',
            code: 'LAN_PRIVATE_ONLY',
          });
          return;
        }
        if (!checkAuthRateLimit(req, res)) {
          return;
        }
        next();
        return;
      }
      if (!req.lanDashboardToken) {
        res.status(401).json({
          error: 'Token Local Web Dashboard (#DASBOR) tidak valid, kedaluwarsa, atau sudah dicabut.',
          code: 'DASHBOARD_TOKEN_REQUIRED',
        });
        return;
      }
      if (lanDashboard) {
        const rateKey = `lan:${req.lanDashboardToken.id}:${String(req.socket?.remoteAddress ?? '')}`;
        if (!lanDashboard.checkRateLimit(rateKey, 120, 60_000)) {
          lanDashboard.recordAudit({
            tokenId: req.lanDashboardToken.id,
            tokenLabel: req.lanDashboardToken.label,
            scope: req.lanDashboardToken.scope,
            clientIp: String(req.socket?.remoteAddress ?? 'lan'),
            method: req.method,
            path: req.path,
            allowed: false,
            statusCode: 429,
            detail: 'Rate limit LAN (120 req/menit) terlampaui',
          });
          res.status(429).json({
            error: 'Batas laju permintaan LAN terlampaui. Tunggu beberapa saat.',
            code: 'LAN_RATE_LIMITED',
          });
          return;
        }
      }
      if (req.path !== '/health' && lanDashboard) {
        res.on('finish', () => {
          const isMutation = !['GET', 'HEAD', 'OPTIONS'].includes(req.method.toUpperCase());
          if (isMutation || res.statusCode >= 400) {
            lanDashboard.recordAudit({
              tokenId: req.lanDashboardToken?.id ?? 'anonymous',
              tokenLabel: req.lanDashboardToken?.label ?? 'LAN Client',
              scope: req.lanDashboardToken?.scope ?? 'READ_ONLY',
              clientIp: String(req.socket?.remoteAddress ?? 'lan'),
              method: req.method,
              path: req.path,
              allowed: res.statusCode < 400,
              statusCode: res.statusCode,
              detail: isMutation ? 'Perintah remote LAN' : 'Request LAN diblokir/error',
            });
          }
        });
      }
      next();
      return;
    }

    if (req.isRemoteClient) {
      const isRemoteClaimRoute = req.method === 'POST' && req.path === '/remote/pairings/claim';
      const remoteCfg = remoteControl?.getPublicRelayConfig();
      if (!remoteControl || !remoteCfg?.enabled) {
        res.status(403).json({
          error: 'Akses Remote Control internet sedang dinonaktifkan oleh Owner pada HP host.',
          code: 'REMOTE_DISABLED',
        });
        return;
      }

      if (isRemoteClaimRoute) {
        if (!enforceCookieCsrf(req, res)) return;
        if (!checkAuthRateLimit(req, res)) {
          return;
        }
        next();
        return;
      }

      if (!req.remoteDevice) {
        if (req.cookieHadRaw) {
          res.setHeader('Set-Cookie', cookieSessions.buildClearCookieHeader(buildCookieCtx(req)));
        }
        res.status(401).json({
          error: 'Token perangkat remote tidak valid, kedaluwarsa, atau telah dicabut.',
          code: remoteTokenCandidate || req.cookieHadRaw ? 'REMOTE_TOKEN_INVALID' : 'REMOTE_TOKEN_REQUIRED',
        });
        return;
      }

      if (
        !['GET', 'HEAD', 'OPTIONS'].includes(req.method.toUpperCase()) &&
        (req.remoteCookieUsed ||
          (req.cookieHadRaw &&
            (req.path.startsWith('/auth/') || req.path.startsWith('/security/owner/'))))
      ) {
        if (!enforceCookieCsrf(req, res)) return;
      }

      const rateKey = `remote:${req.remoteDevice.deviceId}:${req.remoteClientIpHint || 'remote'}`;
      if (!remoteControl.checkRateLimit(rateKey, 120, 60_000)) {
        remoteControl.recordAudit({
          deviceId: req.remoteDevice.deviceId,
          deviceName: req.remoteDevice.deviceName,
          scope: req.remoteDevice.scope,
          transport: req.remoteTransport ?? 'REMOTE_DIRECT',
          clientIpHint: req.remoteClientIpHint || 'remote',
          method: req.method,
          path: req.path,
          allowed: false,
          statusCode: 429,
          detail: 'Rate limit remote internet (120 req/menit) terlampaui',
        });
        res.status(429).json({
          error: 'Batas laju permintaan remote terlampaui. Tunggu beberapa saat.',
          code: 'REMOTE_RATE_LIMITED',
        });
        return;
      }

      res.on('finish', () => {
        const isMutation = !['GET', 'HEAD', 'OPTIONS'].includes(req.method.toUpperCase());
        if (isMutation || res.statusCode >= 400) {
          remoteControl.recordAudit({
            deviceId: req.remoteDevice?.deviceId ?? 'unknown',
            deviceName: req.remoteDevice?.deviceName ?? 'Remote Client',
            scope: req.remoteDevice?.scope ?? 'VIEW_ONLY',
            transport: req.remoteTransport ?? 'REMOTE_DIRECT',
            clientIpHint: req.remoteClientIpHint || 'remote',
            method: req.method,
            path: req.path,
            allowed: res.statusCode < 400,
            statusCode: res.statusCode,
            detail: isMutation ? 'Perintah remote internet' : 'Request remote diblokir/error',
          });
        }
      });

      next();
      return;
    }

    const expectedLocalToken = String(process.env.CUYARA_LOCAL_RPC_TOKEN ?? '').trim();
    if (!expectedLocalToken || req.lanDashboardToken) {
      next();
      return;
    }

    const headerToken =
      typeof req.headers['x-cuyara-local-token'] === 'string'
        ? req.headers['x-cuyara-local-token'].trim()
        : '';
    const queryToken = typeof req.query.lt === 'string' ? req.query.lt.trim() : '';
    const candidate = headerToken || queryToken;
    if (!candidate || !timingSafeStringEqual(candidate, expectedLocalToken)) {
      res.status(401).json({
        error: 'Token runtime lokal Android tidak valid atau tidak disertakan.',
      });
      return;
    }
    if (isDirectHostLoopback(req) && headerToken && timingSafeStringEqual(headerToken, expectedLocalToken)) {
      req.verifiedLocalLoopback = true;
    }
    next();
  });

  // Local Owner PIN/Password lock & sensitive-action re-auth middleware
  router.use((req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    if (!ownerSecurity) {
      next();
      return;
    }
    const ownerHeader =
      typeof req.headers['x-cuyara-owner-token'] === 'string'
        ? req.headers['x-cuyara-owner-token'].trim()
        : '';
    const ownerQuery = typeof req.query.ot === 'string' ? req.query.ot.trim() : '';
    const explicitOwnerToken = ownerHeader || ownerQuery;
    const cookieOwnerToken = !explicitOwnerToken ? req.cookieClaims?.oTok || '' : '';
    const ownerTokenCandidate = explicitOwnerToken || cookieOwnerToken;
    const reauthHeader =
      typeof req.headers['x-cuyara-owner-reauth'] === 'string'
        ? req.headers['x-cuyara-owner-reauth'].trim()
        : '';

    req.ownerSessionValid = ownerSecurity.isOwnerSessionValid(ownerTokenCandidate);
    req.ownerReauthValid = ownerSecurity.verifyReauth(reauthHeader).valid;
    if (!explicitOwnerToken && cookieOwnerToken && req.ownerSessionValid) {
      req.ownerCookieUsed = true;
    }

    if (
      req.ownerCookieUsed &&
      !['GET', 'HEAD', 'OPTIONS'].includes(req.method.toUpperCase()) &&
      !enforceCookieCsrf(req, res)
    ) {
      return;
    }

    const isOwnerPublicRoute =
      (req.method === 'GET' && (req.path === '/health' || req.path === '/remote/health')) ||
      (req.method === 'GET' && req.path === '/auth/status') ||
      (req.method === 'POST' && req.path === '/auth/login') ||
      (req.method === 'POST' && req.path === '/auth/login-pin') ||
      (req.method === 'POST' && req.path === '/auth/bootstrap-admin') ||
      (req.method === 'POST' && req.path === '/auth/register') ||
      (req.method === 'POST' && req.path === '/auth/recover-password') ||
      (req.method === 'POST' && req.path === '/auth/logout') ||
      (req.method === 'GET' && req.path === '/security/owner/status') ||
      (req.method === 'POST' && req.path === '/security/owner/setup') ||
      (req.method === 'POST' && req.path === '/security/owner/unlock') ||
      (req.method === 'POST' && req.path === '/security/owner/lock') ||
      (req.method === 'POST' && req.path === '/security/owner/reauth') ||
      (req.method === 'POST' && req.path === '/security/owner/recover') ||
      (req.method === 'POST' && req.path === '/dashboard/lan/pairings/claim') ||
      (req.method === 'POST' && req.path === '/remote/pairings/claim') ||
      (isDirectHostLoopback(req) &&
        req.method === 'POST' &&
        (req.path === '/bots/network-recovered' ||
          req.path === '/bots/network-state' ||
          req.path === '/bot/ops/device-health/report'));

    // Enforce Local Owner Lock on host device, LAN clients, and Remote internet clients when Owner PIN is configured
    if (ownerSecurity.isConfigured() && !isOwnerPublicRoute) {
      if (!req.ownerSessionValid) {
        if (cookieOwnerToken) {
          preserveOrClearStaleCookie(req, res, { dropOwner: true });
        }
        res.status(401).json({
          error: 'Aplikasi terkunci. Masukkan PIN/kata sandi Owner lokal untuk melanjutkan.',
          code: 'OWNER_LOCKED',
        });
        return;
      }
    }

    // Enforce fresh Owner PIN re-authentication on sensitive actions (especially from LAN & Remote clients!)
    if (isSensitiveOwnerRoute(req.method, req.path, Boolean(req.isLanClient), Boolean(req.isRemoteClient))) {
      if ((req.isLanClient || req.isRemoteClient) && !ownerSecurity.isConfigured()) {
        res.status(403).json({
          error:
            'Tindakan sensitif dari perangkat LAN/Remote diblokir sampai PIN Owner diatur langsung di HP host.',
          code: 'OWNER_SETUP_REQUIRED',
        });
        return;
      }
      if (ownerSecurity.isConfigured() && !req.ownerReauthValid) {
        res.status(403).json({
          error: 'Autentikasi ulang PIN Owner diperlukan untuk membuka atau mengubah pengaturan sensitif.',
          code: 'OWNER_REAUTH_REQUIRED',
        });
        return;
      }
    }

    // Enforce LAN Token permission scope (READ_ONLY < OPERATOR < ADMIN_LAN)
    if (req.lanDashboardToken) {
      const m = req.method.toUpperCase();
      const scope = normalizeLanScope(req.lanDashboardToken.scope);
      const isReadMethod = m === 'GET' || m === 'HEAD';
      const adminOnlyLanControlRead =
        req.path.startsWith('/dashboard/lan/') ||
        req.path.startsWith('/remote/') ||
        req.path.startsWith('/auth/users') ||
        req.path === '/bot/vault/export' ||
        /^\/bot\/backups\/[^/]+\/download$/.test(req.path);
      const operatorRestrictedRead =
        req.path.startsWith('/bot/vault') ||
        req.path.startsWith('/bot/backups') ||
        req.path === '/system/intelligence/report';

      if (scope !== 'ADMIN_LAN' && isReadMethod && adminOnlyLanControlRead) {
        res.status(403).json({
          error: 'Endpoint kontrol LAN, remote, pengguna, atau ekspor penuh ini memerlukan scope token ADMIN_LAN.',
          code: 'LAN_SCOPE_FORBIDDEN',
          scope,
        });
        return;
      }
      if (scope === 'READ_ONLY' && isReadMethod && operatorRestrictedRead) {
        res.status(403).json({
          error: 'Token LAN READ_ONLY tidak diizinkan membaca vault pribadi, backup, atau diagnostik host.',
          code: 'LAN_SCOPE_FORBIDDEN',
          scope,
        });
        return;
      }
      if (scope === 'READ_ONLY' && !isReadMethod) {
        const readOnlyAllowedPost =
          req.path === '/security/owner/unlock' ||
          req.path === '/security/owner/lock' ||
          req.path === '/auth/login' ||
          req.path === '/auth/logout' ||
          req.path === '/auth/ws-ticket' ||
          req.path === '/auth/media-ticket' ||
          req.path === '/dashboard/lan/pairings/claim';
        if (!readOnlyAllowedPost) {
          res.status(403).json({
            error: 'Token LAN ini memiliki izin READ_ONLY dan tidak dapat menjalankan perintah mutasi.',
            code: 'LAN_SCOPE_FORBIDDEN',
            scope,
          });
          return;
        }
      } else if (scope === 'OPERATOR' && !isReadMethod) {
        const adminOnlyMutation =
          (req.path.startsWith('/dashboard/lan/') && req.path !== '/dashboard/lan/pairings/claim') ||
          req.path.startsWith('/remote/') ||
          req.path === '/bots/global-config' ||
          (m === 'POST' && req.path === '/bots') ||
          /^\/bots\/[^/]+$/.test(req.path) ||
          /^\/bots\/[^/]+\/(config|session)$/.test(req.path) ||
          req.path === '/bot/config' ||
          req.path === '/bot/session' ||
          req.path.startsWith('/bot/plugins/') ||
          req.path.startsWith('/system/intelligence/') ||
          req.path === '/system/device-context' ||
          req.path.startsWith('/bot/ai/settings') ||
          req.path === '/bot/ai/reset' ||
          req.path === '/bot/ai/test' ||
          req.path.startsWith('/bot/qr/hosting-settings') ||
          req.path === '/bot/qr/hosting-cache/clear' ||
          req.path.startsWith('/bot/privacy') ||
          req.path.startsWith('/bot/backups') ||
          req.path.startsWith('/bot/migration/') ||
          req.path.startsWith('/bot/session/transfer/') ||
          req.path === '/bot/vault/clear' ||
          /^\/bot\/vault\/items\/[^/]+$/.test(req.path) ||
          req.path === '/bot/logs' ||
          req.path.startsWith('/auth/users') ||
          req.path === '/auth/policy' ||
          req.path === '/security/owner/setup' ||
          req.path === '/security/owner/change-pin' ||
          req.path === '/security/owner/recover' ||
          req.path === '/security/owner/recovery-codes/regenerate';
        if (adminOnlyMutation) {
          res.status(403).json({
            error: 'Aksi administratif ini memerlukan scope token ADMIN_LAN.',
            code: 'LAN_SCOPE_FORBIDDEN',
            scope,
          });
          return;
        }
      }
    }

    // Enforce Remote Control permission scope (VIEW_ONLY < OPERATOR < REMOTE_ADMIN)
    if (req.remoteDevice) {
      const m = req.method.toUpperCase();
      const scope = normalizeRemoteScope(req.remoteDevice.scope);
      const isReadMethod = m === 'GET' || m === 'HEAD';
      const adminOnlyRemoteRead =
        (req.path.startsWith('/remote/') && req.path !== '/remote/health') ||
        req.path.startsWith('/dashboard/lan/') ||
        req.path.startsWith('/auth/users') ||
        req.path === '/bot/vault/export' ||
        /^\/bot\/backups\/[^/]+\/download$/.test(req.path);
      const viewOnlyRestrictedRead =
        req.path.startsWith('/bot/vault') ||
        req.path.startsWith('/bot/backups') ||
        req.path === '/system/intelligence/report';

      if (scope !== 'REMOTE_ADMIN' && isReadMethod && adminOnlyRemoteRead) {
        res.status(403).json({
          error: 'Endpoint manajemen remote, pengguna, atau ekspor penuh ini memerlukan scope REMOTE_ADMIN.',
          code: 'REMOTE_SCOPE_FORBIDDEN',
          scope,
        });
        return;
      }
      if (scope === 'VIEW_ONLY' && isReadMethod && viewOnlyRestrictedRead) {
        res.status(403).json({
          error: 'Perangkat remote VIEW_ONLY tidak diizinkan membaca vault pribadi, backup, atau diagnostik host.',
          code: 'REMOTE_SCOPE_FORBIDDEN',
          scope,
        });
        return;
      }
      if (scope === 'VIEW_ONLY' && !isReadMethod) {
        const viewOnlyAllowedPost =
          req.path === '/security/owner/unlock' ||
          req.path === '/security/owner/lock' ||
          req.path === '/auth/login' ||
          req.path === '/auth/logout' ||
          req.path === '/auth/ws-ticket' ||
          req.path === '/auth/media-ticket' ||
          req.path === '/remote/auth/rotate' ||
          req.path === '/remote/pairings/claim';
        if (!viewOnlyAllowedPost) {
          res.status(403).json({
            error: 'Perangkat remote ini memiliki izin VIEW_ONLY (Hanya Lihat) dan tidak dapat menjalankan perintah mutasi.',
            code: 'REMOTE_SCOPE_FORBIDDEN',
            scope,
          });
          return;
        }
      } else if (scope === 'OPERATOR' && !isReadMethod) {
        const remoteAdminOnlyMutation =
          (req.path.startsWith('/remote/') &&
            req.path !== '/remote/auth/rotate' &&
            req.path !== '/remote/pairings/claim') ||
          (req.path.startsWith('/dashboard/lan/') && req.path !== '/dashboard/lan/pairings/claim') ||
          req.path === '/bots/global-config' ||
          (m === 'POST' && req.path === '/bots') ||
          /^\/bots\/[^/]+$/.test(req.path) ||
          /^\/bots\/[^/]+\/(config|session)$/.test(req.path) ||
          req.path === '/bot/config' ||
          req.path === '/bot/session' ||
          req.path.startsWith('/bot/plugins/') ||
          req.path.startsWith('/system/intelligence/') ||
          req.path === '/system/device-context' ||
          req.path.startsWith('/bot/ai/settings') ||
          req.path === '/bot/ai/reset' ||
          req.path === '/bot/ai/test' ||
          req.path.startsWith('/bot/qr/hosting-settings') ||
          req.path === '/bot/qr/hosting-cache/clear' ||
          req.path.startsWith('/bot/privacy') ||
          req.path.startsWith('/bot/backups') ||
          req.path.startsWith('/bot/migration/') ||
          req.path.startsWith('/bot/session/transfer/') ||
          req.path === '/bot/vault/clear' ||
          /^\/bot\/vault\/items\/[^/]+$/.test(req.path) ||
          req.path === '/bot/logs' ||
          req.path.startsWith('/auth/users') ||
          req.path === '/auth/policy' ||
          req.path === '/security/owner/setup' ||
          req.path === '/security/owner/change-pin' ||
          req.path === '/security/owner/recover' ||
          req.path === '/security/owner/recovery-codes/regenerate';
        if (remoteAdminOnlyMutation) {
          res.status(403).json({
            error: 'Aksi administratif ini memerlukan scope perangkat REMOTE_ADMIN.',
            code: 'REMOTE_SCOPE_FORBIDDEN',
            scope,
          });
          return;
        }
      }
    }

    next();
  });

  // Auth enforcement & Bearer/Cookie/MediaTicket resolver (multi-user mode)
  router.use((req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    const bearer = extractBearerToken(req);
    const cookieUserToken = !bearer ? req.cookieClaims?.uTok || '' : '';
    const sessionCandidate = bearer || cookieUserToken;
    if (sessionCandidate && userAuth) {
      const verified = userAuth.verifySessionTokenWithMeta(sessionCandidate);
      if (verified) {
        req.authUser = verified.user;
        req.authSessionSid = verified.sid;
        if (!bearer && cookieUserToken) {
          req.userCookieUsed = true;
        }
      } else if (!bearer && cookieUserToken && req.cookieClaims) {
        req.cookieClaims = { ...req.cookieClaims, uTok: undefined };
      }
    }

    if (
      req.userCookieUsed &&
      !['GET', 'HEAD', 'OPTIONS'].includes(req.method.toUpperCase()) &&
      !enforceCookieCsrf(req, res)
    ) {
      return;
    }

    if (!req.authUser && req.method === 'GET' && userAuth && isMediaTicketPath(req.path)) {
      const mt = typeof req.query.mt === 'string' ? req.query.mt.trim() : '';
      if (mt) {
        const ticketRes = userAuth.verifyScopedTicket(mt, 'media');
        if (ticketRes) {
          req.authUser = ticketRes.user;
          if (ticketRes.botId) {
            req.scopedTicketBotId = ticketRes.botId;
          }
        }
      }
    }

    const enforced = Boolean(userAuth?.isAuthEnforced());
    if (!enforced) {
      next();
      return;
    }

    const isVerifiedLocalSystemCall =
      Boolean(req.verifiedLocalLoopback) &&
      isDirectHostLoopback(req) &&
      req.method === 'POST' &&
      (req.path === '/bots/network-recovered' ||
        req.path === '/bots/network-state' ||
        req.path === '/bot/ops/device-health/report');

    const isLanPairingClaim =
      Boolean(req.isLanClient) &&
      !req.isRemoteClient &&
      isPrivateLanIp(req.socket?.remoteAddress) &&
      !hasUntrustedProxyForwardHeaders(req) &&
      req.method === 'POST' &&
      req.path === '/dashboard/lan/pairings/claim';

    const isRemotePairingClaim =
      Boolean(req.isRemoteClient) &&
      req.method === 'POST' &&
      req.path === '/remote/pairings/claim';

    const isPublicRoute =
      isVerifiedLocalSystemCall ||
      isLanPairingClaim ||
      isRemotePairingClaim ||
      (req.method === 'GET' && (req.path === '/health' || req.path === '/remote/health')) ||
      (req.method === 'GET' && req.path === '/auth/status') ||
      (req.method === 'GET' && req.path === '/security/owner/status') ||
      (req.method === 'POST' && req.path === '/auth/login') ||
      (req.method === 'POST' && req.path === '/auth/login-pin') ||
      (req.method === 'POST' && req.path === '/auth/bootstrap-admin') ||
      (req.method === 'POST' && req.path === '/auth/register') ||
      (req.method === 'POST' && req.path === '/auth/recover-password') ||
      (req.method === 'POST' && req.path === '/auth/logout') ||
      (req.method === 'POST' && req.path === '/security/owner/unlock') ||
      (req.method === 'POST' && req.path === '/security/owner/recover') ||
      (req.method === 'POST' && req.path === '/security/owner/lock');

    if (!isPublicRoute && !req.authUser) {
      if (req.cookieHadRaw && !req.authUser) {
        preserveOrClearStaleCookie(req, res, { dropUser: true });
      }
      res.status(401).json({
        error: 'Autentikasi diperlukan. Silakan login terlebih dahulu.',
      });
      return;
    }

    if (
      !isPublicRoute &&
      req.lanDashboardToken &&
      req.authUser &&
      ((req.lanDashboardToken.issuedByUserId && req.authUser.id !== req.lanDashboardToken.issuedByUserId) ||
        (!req.lanDashboardToken.issuedByUserId && req.authUser.role !== 'ADMIN'))
    ) {
      res.status(403).json({
        error: 'Token LAN ini tidak terikat ke akun pengguna yang sedang login.',
        code: 'LAN_USER_MISMATCH',
      });
      return;
    }

    if (
      !isPublicRoute &&
      req.remoteDevice &&
      req.authUser &&
      ((req.remoteDevice.issuedByUserId && req.authUser.id !== req.remoteDevice.issuedByUserId) ||
        (!req.remoteDevice.issuedByUserId && req.authUser.role !== 'ADMIN'))
    ) {
      res.status(403).json({
        error: 'Perangkat remote ini tidak terikat ke akun pengguna yang sedang login.',
        code: 'REMOTE_USER_MISMATCH',
      });
      return;
    }

    next();
  });

  const requireAdmin = (req: AuthenticatedRequest, res: Response): boolean => {
    if (req.remoteDevice && normalizeRemoteScope(req.remoteDevice.scope) !== 'REMOTE_ADMIN') {
      res.status(403).json({
        error: 'Akses ditolak: tindakan administratif ini memerlukan scope perangkat REMOTE_ADMIN.',
        code: 'REMOTE_SCOPE_FORBIDDEN',
        scope: req.remoteDevice.scope,
      });
      return false;
    }
    if (req.lanDashboardToken && normalizeLanScope(req.lanDashboardToken.scope) !== 'ADMIN_LAN') {
      res.status(403).json({
        error: 'Akses ditolak: tindakan administratif ini memerlukan scope token ADMIN_LAN.',
        code: 'LAN_SCOPE_FORBIDDEN',
        scope: req.lanDashboardToken.scope,
      });
      return false;
    }
    if (userAuth?.isAuthEnforced() && req.authUser?.role !== 'ADMIN') {
      res.status(403).json({
        error: 'Akses ditolak: fitur ini hanya tersedia untuk Admin utama.',
      });
      return false;
    }
    return true;
  };

  const assertLanBotScope = (req: AuthenticatedRequest, explicitBotId?: string): string => {
    const lanBotId = req.lanDashboardToken?.botId?.trim() || '';
    const remoteBotId = req.remoteDevice?.botId?.trim() || '';
    const scopedTokenBotId = lanBotId || remoteBotId;
    const ticketBotId = req.scopedTicketBotId?.trim() || '';
    const requested = String(explicitBotId ?? '').trim();
    if (scopedTokenBotId && ticketBotId && scopedTokenBotId !== ticketBotId) {
      throw new BotAccessDeniedError('Cakupan bot token akses tidak cocok dengan tiket akses.');
    }
    if (scopedTokenBotId && requested && requested !== scopedTokenBotId) {
      throw new BotAccessDeniedError(`Token akses ini dibatasi hanya untuk bot "${scopedTokenBotId}".`);
    }
    if (ticketBotId && requested && requested !== ticketBotId) {
      throw new BotAccessDeniedError('Tiket media tidak berlaku untuk bot yang diminta.');
    }
    return requested || ticketBotId || scopedTokenBotId || '';
  };

  const resolveExplicitBotRuntime = (
    req: AuthenticatedRequest,
    rawBotId: string
  ): WhatsAppBotRuntime => {
    const cleanRequested = String(rawBotId ?? '').trim();
    if (!cleanRequested) {
      throw new Error('botId wajib diisi.');
    }
    const botId = assertLanBotScope(req, cleanRequested);
    if (manager) {
      if (req.authUser) {
        return manager.getRuntimeForUser(botId, req.authUser.id);
      }
      if (!manager.hasRuntime(botId)) {
        throw new Error(`Bot "${botId}" tidak ditemukan.`);
      }
      return manager.getRuntime(botId);
    }
    const single = getDefaultRuntime();
    if (botId !== single.getBotId()) {
      throw new Error(`Bot "${botId}" tidak ditemukan.`);
    }
    return single;
  };

  const resolveRuntime = (req: AuthenticatedRequest): WhatsAppBotRuntime => {
    const rawRequested = String(req.query.botId ?? req.headers['x-bot-id'] ?? '').trim();
    const requestedBotId = assertLanBotScope(req, rawRequested);
    if (manager) {
      if (req.authUser) {
        return manager.getRuntimeForUser(requestedBotId || undefined, req.authUser.id);
      }
      if (requestedBotId) {
        if (!manager.hasRuntime(requestedBotId)) {
          throw new Error(`Bot "${requestedBotId}" tidak ditemukan.`);
        }
        return manager.getRuntime(requestedBotId);
      }
      return manager.getRuntime(undefined);
    }
    const single = runtimeOrManager as WhatsAppBotRuntime;
    if (requestedBotId && requestedBotId !== single.getBotId()) {
      throw new Error(`Bot "${requestedBotId}" tidak ditemukan.`);
    }
    return single;
  };

  const resolveTenant = (req: AuthenticatedRequest): TenantScope | null => {
    if (!manager) return null;
    const rawRequested = String(req.query.botId ?? req.headers['x-bot-id'] ?? '').trim();
    const botToCheck = assertLanBotScope(req, rawRequested);
    if (req.authUser) {
      if (botToCheck) {
        manager.assertBotOwnership(botToCheck, req.authUser.id);
      }
      return manager.getTenantScope(req.authUser.id);
    }
    return manager.getTenantScope('admin');
  };

  const getDefaultRuntime = (): WhatsAppBotRuntime =>
    manager ? manager.getDefaultRuntime() : (runtimeOrManager as WhatsAppBotRuntime);

  const resolveIncidentTraceStore = (): IncidentTraceStore =>
    manager
      ? manager.getIncidentTraceStore()
      : (runtimeOrManager as WhatsAppBotRuntime).getIncidentTraceStore();

  const resolveDiagnosticScope = (
    req: AuthenticatedRequest
  ): {
    restricted: boolean;
    allowedBotIds: Set<string> | null;
    scopedBotId: string;
  } => {
    const rawBotId = typeof req.query.botId === 'string' ? req.query.botId.trim() : '';
    const scopedBotId = assertLanBotScope(req, rawBotId);
    if (scopedBotId && manager && req.authUser) {
      manager.assertBotOwnership(scopedBotId, req.authUser.id);
    }
    const scopedTokenBotId =
      req.lanDashboardToken?.botId?.trim() || req.remoteDevice?.botId?.trim() || '';
    const isNonAdminUser = Boolean(
      userAuth?.isAuthEnforced() && req.authUser && req.authUser.role !== 'ADMIN'
    );
    if (scopedTokenBotId) {
      return {
        restricted: true,
        allowedBotIds: new Set([scopedTokenBotId]),
        scopedBotId: scopedBotId || scopedTokenBotId,
      };
    }
    if (isNonAdminUser && manager && req.authUser) {
      const owned = new Set(manager.getSnapshotForUser(req.authUser.id).bots.map((b) => b.id));
      return {
        restricted: true,
        allowedBotIds: owned,
        scopedBotId,
      };
    }
    return {
      restricted: false,
      allowedBotIds: null,
      scopedBotId,
    };
  };

  const scopeIntelligenceSnapshot = (
    snapshot: RuntimeIntelligenceSnapshot,
    allowedBotIds: Set<string> | null
  ): RuntimeIntelligenceSnapshot => {
    if (!allowedBotIds) return snapshot;
    const accountIsolation: RuntimeIntelligenceSnapshot['accountIsolation'] = {};
    for (const [k, v] of Object.entries(snapshot.accountIsolation)) {
      if (allowedBotIds.has(k)) {
        accountIsolation[k] = v;
      }
    }
    const incidents = snapshot.incidents.filter((inc) =>
      Boolean(inc.botId) && allowedBotIds.has(inc.botId!)
    );
    let queueSummary: RuntimeQueueSummary | undefined = snapshot.queueSummary;
    if (snapshot.queueSummary) {
      const perAccount = snapshot.queueSummary.perAccount.filter((a) =>
        allowedBotIds.has(a.botId)
      );
      const queuedTotal = perAccount.reduce((s, a) => s + a.queued, 0);
      const activeTotal = perAccount.reduce((s, a) => s + a.active, 0);
      const completedTotal = perAccount.reduce((s, a) => s + a.completed, 0);
      const failedTotal = perAccount.reduce((s, a) => s + a.failed, 0);
      const nonTimeoutFailedTotal = perAccount.reduce(
        (s, a) => s + (a.nonTimeoutFailed ?? Math.max(0, a.failed - a.timedOut)),
        0
      );
      const timedOutTotal = perAccount.reduce((s, a) => s + a.timedOut, 0);
      const cancelledTotal = perAccount.reduce((s, a) => s + a.cancelled, 0);
      const retriedTotal = perAccount.reduce((s, a) => s + a.retried, 0);
      const droppedTotal = perAccount.reduce((s, a) => s + a.dropped, 0);
      const deduplicatedTotal = perAccount.reduce((s, a) => s + a.deduplicated, 0);
      const oldestPendingAgeMs = perAccount.reduce(
        (m, a) => Math.max(m, a.oldestPendingAgeMs),
        0
      );
      const avgWaitMs =
        perAccount.length > 0
          ? Math.round(perAccount.reduce((s, a) => s + a.avgWaitMs, 0) / perAccount.length)
          : 0;
      const avgExecMs =
        perAccount.length > 0
          ? Math.round(perAccount.reduce((s, a) => s + a.avgExecMs, 0) / perAccount.length)
          : 0;
      const p95ExecMs = perAccount.reduce((m, a) => Math.max(m, a.p95ExecMs), 0);
      const settledTotal = completedTotal + failedTotal;
      const round1 = (v: number) => Math.round(v * 10) / 10;
      queueSummary = {
        ...snapshot.queueSummary,
        queuedTotal,
        activeTotal,
        completedTotal,
        failedTotal,
        nonTimeoutFailedTotal,
        timedOutTotal,
        cancelledTotal,
        retriedTotal,
        droppedTotal,
        deduplicatedTotal,
        oldestPendingAgeMs,
        avgWaitMs,
        avgExecMs,
        p95ExecMs,
        successRatePercent:
          settledTotal > 0 ? round1((completedTotal / settledTotal) * 100) : 100,
        failureRatePercent:
          settledTotal > 0 ? round1((failedTotal / settledTotal) * 100) : 0,
        failureExcludingTimeoutRatePercent:
          settledTotal > 0 ? round1((nonTimeoutFailedTotal / settledTotal) * 100) : 0,
        timeoutRatePercent:
          settledTotal > 0 ? round1((timedOutTotal / settledTotal) * 100) : 0,
        retryRatePercent:
          settledTotal + retriedTotal > 0
            ? round1((retriedTotal / (settledTotal + retriedTotal)) * 100)
            : 0,
        activeSockets: perAccount.reduce((s, a) => s + (a.activeSockets ?? 0), 0),
        attachedListeners: perAccount.reduce((s, a) => s + (a.attachedListeners ?? 0), 0),
        backloggedQueues: snapshot.queueSummary.backloggedQueues.filter((b) =>
          allowedBotIds.has(b.botId)
        ),
        bottlenecks: snapshot.queueSummary.bottlenecks.filter(
          (b) => Boolean(b.botId) && allowedBotIds.has(b.botId!)
        ),
        perAccount,
      };
    }
    return {
      ...snapshot,
      accountIsolation,
      incidents,
      queueSummary,
    };
  };

  router.get('/health', (_req: Request, res: Response) => {
    const life = getLifecycleStatus();
    const now = Date.now();
    const runtimesList = manager ? manager.listRuntimes() : [runtimeOrManager as WhatsAppBotRuntime];
    const waInfos = runtimesList.map((rt) => {
      const i = rt.getInfo();
      return {
        botId: i.botId || 'default',
        connectionState: i.connectionState,
        unifiedConnectionState: i.unifiedConnectionState,
        sessionState: i.sessionState,
        networkOnline: i.networkOnline,
        runtimeState: i.runtimeState ?? 'STOPPED',
        botOperational: Boolean(i.botOperational),
        messageListenerAttached: Boolean(i.messageListenerAttached),
      };
    });
    const botOperationalCount = waInfos.filter((w) => w.botOperational).length;
    const heartbeatAtMs = life.heartbeatAtMs ?? now;
    res.status(life.ready ? 200 : 503).json({
      ok: life.ready,
      ready: life.ready,
      instanceId: life.instanceId ?? null,
      lifecycleState: life.lifecycleState,
      bootStartedAtMs: life.bootStartedAtMs,
      readyAtMs: life.readyAtMs,
      startupDurationMs: life.startupDurationMs,
      heartbeatAtMs,
      heartbeatAgeMs: life.heartbeatAgeMs ?? Math.max(0, now - heartbeatAtMs),
      restartReason: life.restartReason ?? null,
      lastError: life.lastError ?? null,
      warningCount: life.warningCount ?? 0,
      lastWarningAtMs: life.lastWarningAtMs ?? null,
      lastWarningMessage: life.lastWarningMessage ?? null,
      waConnectedCount: waInfos.filter((w) => w.connectionState === 'CONNECTED').length,
      botOperationalCount,
      waBots: waInfos,
      runtime: 'node-baileys-7.0.2',
      timestampMs: now,
      uptimeSec: Math.floor((now - SERVER_BOOT_TIME_MS) / 1000),
      authEnforced: Boolean(userAuth?.isAuthEnforced()),
      ownerLockConfigured: Boolean(ownerSecurity?.isConfigured()),
      lanDashboardRunning: Boolean(lanDashboard?.getStatus().running),
      keystoreDiagnostics: ownerSecurity ? ownerSecurity.getCryptoDiagnostics() : null,
    });
  });

  // --- Local Owner Security (PIN/Password, Re-Auth, Keystore-Backed Recovery) ---
  router.get('/security/owner/status', (req: AuthenticatedRequest, res: Response) => {
    const cfgHostId = remoteControl?.getPublicRelayConfig()?.hostId ?? null;
    if (!ownerSecurity) {
      res.json({
        configured: false,
        locked: false,
        unlocked: true,
        reauthValid: false,
        reauthExpiresAtMs: null,
        displayName: 'Owner CUYARA',
        remainingRecoveryCodes: 0,
        failedAttempts: 0,
        lockoutUntilMs: null,
        keystoreBacked: false,
        storageMode: 'LOCAL_KEY_FILE',
        keystoreAvailable: false,
        keystoreErrorCode: 'NONE',
        keystoreWarning: null,
        localModePromptSetup: false,
        whatsappRecoveryPending: false,
        isLanClient: Boolean(req.isLanClient),
        isRemoteClient: Boolean(req.isRemoteClient),
        remoteDeviceId: req.remoteDevice?.deviceId ?? null,
        remoteDeviceName: req.remoteDevice?.deviceName ?? null,
        remoteScope: req.remoteDevice?.scope ?? null,
        remoteTransport: req.remoteTransport ?? null,
        remoteHostId: cfgHostId,
        remoteTokenExpiresAtMs: req.remoteDevice?.expiresAtMs ?? null,
        remoteTokenVersion: req.remoteDevice?.tokenVersion ?? null,
      });
      return;
    }
    const ownerHeader =
      typeof req.headers['x-cuyara-owner-token'] === 'string'
        ? req.headers['x-cuyara-owner-token'].trim()
        : '';
    const ownerCandidate = ownerHeader || req.cookieClaims?.oTok || '';
    const reauthHeader =
      typeof req.headers['x-cuyara-owner-reauth'] === 'string'
        ? req.headers['x-cuyara-owner-reauth'].trim()
        : '';
    res.json({
      ...ownerSecurity.getStatus(ownerCandidate, reauthHeader),
      isLanClient: Boolean(req.isLanClient),
      lanTokenLabel: req.lanDashboardToken?.label ?? null,
      lanTokenExpiresAtMs: req.lanDashboardToken?.expiresAtMs ?? null,
      isRemoteClient: Boolean(req.isRemoteClient),
      remoteDeviceId: req.remoteDevice?.deviceId ?? null,
      remoteDeviceName: req.remoteDevice?.deviceName ?? null,
      remoteScope: req.remoteDevice?.scope ?? null,
      remoteTransport: req.remoteTransport ?? null,
      remoteHostId: cfgHostId,
      remoteTokenExpiresAtMs: req.remoteDevice?.expiresAtMs ?? null,
      remoteTokenVersion: req.remoteDevice?.tokenVersion ?? null,
    });
  });

  router.post('/security/owner/setup', (req: AuthenticatedRequest, res: Response) => {
    if (!ownerSecurity) {
      res.status(400).json({ error: 'Manajer keamanan Owner lokal tidak aktif.' });
      return;
    }
    if (req.isLanClient || req.isRemoteClient) {
      res.status(403).json({
        error: 'Setup awal PIN Owner hanya dapat dilakukan langsung di HP host, bukan dari perangkat LAN atau Remote.',
      });
      return;
    }
    if (!checkAuthRateLimit(req, res)) return;
    try {
      const result = ownerSecurity.setupOwner({
        displayName: typeof req.body?.displayName === 'string' ? req.body.displayName : undefined,
        pin: String(req.body?.pin ?? ''),
      });
      writeSessionCookie(req, res, {
        oTok: result.ownerToken,
        uTok: req.cookieClaims?.uTok,
      });
      res.json({ ok: true, ...result });
    } catch (err) {
      if (err instanceof SecretCryptoUnavailableError) {
        sendRouteError(res, err);
        return;
      }
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Gagal membuat PIN Owner lokal.',
      });
    }
  });

  router.post('/security/owner/unlock', (req: AuthenticatedRequest, res: Response) => {
    if (!ownerSecurity) {
      res.status(400).json({ error: 'Manajer keamanan Owner lokal tidak aktif.' });
      return;
    }
    if ((req.cookieHadRaw || req.isRemoteClient) && !enforceCookieCsrf(req, res)) return;
    if (!checkAuthRateLimit(req, res)) return;
    try {
      const result = ownerSecurity.unlockOwner(String(req.body?.pin ?? ''));
      if (req.cookieClaims?.oTok && req.cookieClaims.oTok !== result.ownerToken) {
        ownerSecurity.revokeToken(req.cookieClaims.oTok);
      }
      writeSessionCookie(req, res, {
        rId: req.remoteDevice?.deviceId ?? req.cookieClaims?.rId,
        rVer: req.remoteDevice?.tokenVersion ?? req.cookieClaims?.rVer,
        oTok: result.ownerToken,
        uTok: req.cookieClaims?.uTok,
      });
      res.json({ ok: true, ...result });
    } catch (err) {
      if (err instanceof SecretCryptoUnavailableError) {
        sendRouteError(res, err);
        return;
      }
      res.status(401).json({
        error: err instanceof Error ? err.message : 'Gagal membuka kunci aplikasi.',
      });
    }
  });

  router.post('/security/owner/lock', (req: AuthenticatedRequest, res: Response) => {
    if ((req.cookieHadRaw || req.isRemoteClient) && !enforceCookieCsrf(req, res)) return;
    const ownerHeader =
      typeof req.headers['x-cuyara-owner-token'] === 'string'
        ? req.headers['x-cuyara-owner-token'].trim()
        : '';
    const cookieOwnerToken = req.cookieClaims?.oTok || '';
    const reauthHeader =
      typeof req.headers['x-cuyara-owner-reauth'] === 'string'
        ? req.headers['x-cuyara-owner-reauth'].trim()
        : '';
    if (ownerSecurity) {
      if (ownerHeader) ownerSecurity.revokeToken(ownerHeader);
      if (cookieOwnerToken && cookieOwnerToken !== ownerHeader) {
        ownerSecurity.revokeToken(cookieOwnerToken);
      }
      if (reauthHeader) ownerSecurity.revokeToken(reauthHeader);
    }
    const revokedToken = ownerHeader || cookieOwnerToken || undefined;
    options?.onSessionInvalidated?.({
      ownerToken: revokedToken,
      reason: 'OWNER_LOCKED',
    });
    if (req.cookieHadRaw || req.remoteDevice) {
      writeSessionCookie(req, res, {
        rId: req.remoteDevice?.deviceId ?? req.cookieClaims?.rId,
        rVer: req.remoteDevice?.tokenVersion ?? req.cookieClaims?.rVer,
        uTok: req.cookieClaims?.uTok,
      });
    }
    res.json({ ok: true });
  });

  router.post('/security/owner/reauth', (req: AuthenticatedRequest, res: Response) => {
    if (!ownerSecurity) {
      res.status(400).json({ error: 'Manajer keamanan Owner lokal tidak aktif.' });
      return;
    }
    if (!checkAuthRateLimit(req, res)) return;
    try {
      const result = ownerSecurity.reauthOwner(String(req.body?.pin ?? ''));
      res.json({ ok: true, ...result });
    } catch (err) {
      if (err instanceof SecretCryptoUnavailableError) {
        sendRouteError(res, err);
        return;
      }
      res.status(401).json({
        error: err instanceof Error ? err.message : 'Verifikasi ulang PIN Owner gagal.',
      });
    }
  });

  router.post('/security/owner/change-pin', (req: AuthenticatedRequest, res: Response) => {
    if (!ownerSecurity) {
      res.status(400).json({ error: 'Manajer keamanan Owner lokal tidak aktif.' });
      return;
    }
    if (req.isRemoteClient) {
      res.status(403).json({
        error: 'Pengubahan PIN Owner hanya diizinkan langsung di HP host, bukan dari perangkat Remote internet.',
        code: 'HOST_ONLY_OWNER_PIN',
      });
      return;
    }
    if (!checkAuthRateLimit(req, res)) return;
    try {
      const result = ownerSecurity.changeOwnerPin({
        currentPin: String(req.body?.currentPin ?? ''),
        newPin: String(req.body?.newPin ?? ''),
        displayName: typeof req.body?.displayName === 'string' ? req.body.displayName : undefined,
      });
      options?.onSessionInvalidated?.({ reason: 'OWNER_PIN_CHANGED' });
      writeSessionCookie(req, res, {
        oTok: result.ownerToken,
        uTok: req.cookieClaims?.uTok,
      });
      res.json({ ok: true, ...result });
    } catch (err) {
      if (err instanceof SecretCryptoUnavailableError) {
        sendRouteError(res, err);
        return;
      }
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Gagal mengganti PIN Owner.',
      });
    }
  });

  router.post(
    '/security/owner/recovery-codes/regenerate',
    (req: AuthenticatedRequest, res: Response) => {
      if (!ownerSecurity) {
        res.status(400).json({ error: 'Manajer keamanan Owner lokal tidak aktif.' });
        return;
      }
      if (req.isRemoteClient) {
        res.status(403).json({
          error: 'Regenerasi kode pemulihan PIN Owner hanya diizinkan langsung di HP host.',
          code: 'HOST_ONLY_OWNER_PIN',
        });
        return;
      }
      if (!checkAuthRateLimit(req, res)) return;
      try {
        const result = ownerSecurity.regenerateRecoveryCodes(String(req.body?.pin ?? ''));
        res.json({ ok: true, ...result });
      } catch (err) {
        if (err instanceof SecretCryptoUnavailableError) {
          sendRouteError(res, err);
          return;
        }
        res.status(400).json({
          error: err instanceof Error ? err.message : 'Gagal membuat ulang kode pemulihan.',
        });
      }
    }
  );

  router.post('/security/owner/recover', (req: AuthenticatedRequest, res: Response) => {
    if (!ownerSecurity) {
      res.status(400).json({ error: 'Manajer keamanan Owner lokal tidak aktif.' });
      return;
    }
    if (!checkAuthRateLimit(req, res)) return;
    const isHostLoopback = isDirectHostLoopback(req);
    if (!isHostLoopback) {
      res.status(403).json({
        error:
          'Pemulihan PIN Owner hanya diizinkan langsung dari HP host (127.0.0.1), bukan dari perangkat LAN.',
      });
      return;
    }
    try {
      const result = ownerSecurity.recoverOwnerPin({
        recoveryCode: String(req.body?.recoveryCode ?? ''),
        newPin: String(req.body?.newPin ?? ''),
        isHostLoopback,
      });
      options?.onSessionInvalidated?.({ reason: 'OWNER_PIN_RECOVERED' });
      writeSessionCookie(req, res, {
        oTok: result.ownerToken,
        uTok: req.cookieClaims?.uTok,
      });
      res.json({ ok: true, ...result });
    } catch (err) {
      if (err instanceof SecretCryptoUnavailableError) {
        sendRouteError(res, err);
        return;
      }
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Pemulihan PIN Owner gagal.',
      });
    }
  });

  // --- Local Web Dashboard (#DASBOR) LAN Control & Token Lifecycle ---
  router.get('/dashboard/lan/status', (req: AuthenticatedRequest, res: Response) => {
    if (!requireAdmin(req, res)) return;
    if (!lanDashboard) {
      res.status(404).json({ error: 'Layanan Local Web Dashboard tidak aktif.' });
      return;
    }
    const status = lanDashboard.getStatus();
    if (req.isLanClient) {
      res.json({
        ...status,
        pairings: status.pairings.map((p) => ({
          ...p,
          pairingCode: '••••••',
        })),
      });
      return;
    }
    res.json(status);
  });

  router.post('/dashboard/lan/start', async (req: AuthenticatedRequest, res: Response) => {
    if (!requireAdmin(req, res)) return;
    if (!lanDashboard) {
      res.status(404).json({ error: 'Layanan Local Web Dashboard tidak aktif.' });
      return;
    }
    try {
      const preferredPort =
        typeof req.body?.port === 'number' && Number.isInteger(req.body.port)
          ? req.body.port
          : undefined;
      res.json(await lanDashboard.start(preferredPort));
    } catch (err) {
      sendRouteError(res, err, 500, 'Gagal menyalakan Local Web Dashboard LAN.');
    }
  });

  router.post('/dashboard/lan/stop', async (req: AuthenticatedRequest, res: Response) => {
    if (!requireAdmin(req, res)) return;
    if (!lanDashboard) {
      res.status(404).json({ error: 'Layanan Local Web Dashboard tidak aktif.' });
      return;
    }
    try {
      res.json(await lanDashboard.stop());
    } catch (err) {
      sendRouteError(res, err, 500, 'Gagal menghentikan Local Web Dashboard LAN.');
    }
  });

  router.post('/dashboard/lan/tokens', async (req: AuthenticatedRequest, res: Response) => {
    if (!requireAdmin(req, res)) return;
    if (!lanDashboard) {
      res.status(404).json({ error: 'Layanan Local Web Dashboard tidak aktif.' });
      return;
    }
    try {
      const rawScope = req.body?.scope as LanPermissionScope | undefined;
      const rawBotId = typeof req.body?.botId === 'string' ? req.body.botId.trim() : undefined;
      const effectiveBotId = rawBotId ? assertLanBotScope(req, rawBotId) : req.lanDashboardToken?.botId;
      if (effectiveBotId && manager && req.authUser) {
        manager.assertBotOwnership(effectiveBotId, req.authUser.id);
      }
      const issued = await lanDashboard.issueAccess({
        label: typeof req.body?.label === 'string' ? req.body.label : undefined,
        ttlMinutes: typeof req.body?.ttlMinutes === 'number' ? req.body.ttlMinutes : undefined,
        botId: effectiveBotId || undefined,
        issuedByUserId: req.authUser?.id,
        scope: normalizeLanScope(rawScope),
        autoStart: req.body?.autoStart !== false,
      });
      res.json({ ok: true, ...issued });
    } catch (err) {
      sendRouteError(res, err, 400, 'Gagal menerbitkan token Local Web Dashboard.');
    }
  });

  router.delete('/dashboard/lan/tokens/:tokenId', (req: AuthenticatedRequest, res: Response) => {
    if (!requireAdmin(req, res)) return;
    if (!lanDashboard) {
      res.status(404).json({ error: 'Layanan Local Web Dashboard tidak aktif.' });
      return;
    }
    const tokenId = String(req.params.tokenId ?? '').trim();
    const ok = lanDashboard.revokeToken(tokenId);
    res.status(ok ? 200 : 404).json({
      ok,
      error: ok ? undefined : 'Token dashboard tidak ditemukan atau sudah dicabut.',
    });
  });

  router.post('/dashboard/lan/tokens/revoke-all', (req: AuthenticatedRequest, res: Response) => {
    if (!requireAdmin(req, res)) return;
    if (!lanDashboard) {
      res.status(404).json({ error: 'Layanan Local Web Dashboard tidak aktif.' });
      return;
    }
    const revokedCount = lanDashboard.revokeAllTokens();
    res.json({ ok: true, revokedCount });
  });

  router.get('/dashboard/lan/pairings', (req: AuthenticatedRequest, res: Response) => {
    if (!requireAdmin(req, res)) return;
    if (!lanDashboard) {
      res.status(404).json({ error: 'Layanan Local Web Dashboard tidak aktif.' });
      return;
    }
    const pairings = lanDashboard.listPairings();
    res.json({
      pairings: req.isLanClient ? pairings.map((p) => ({ ...p, pairingCode: '••••••' })) : pairings,
    });
  });

  router.post('/dashboard/lan/pairings', async (req: AuthenticatedRequest, res: Response) => {
    if (!requireAdmin(req, res)) return;
    if (!lanDashboard) {
      res.status(404).json({ error: 'Layanan Local Web Dashboard tidak aktif.' });
      return;
    }
    try {
      const rawBotId = typeof req.body?.botId === 'string' ? req.body.botId.trim() : undefined;
      const effectiveBotId = rawBotId ? assertLanBotScope(req, rawBotId) : req.lanDashboardToken?.botId;
      if (effectiveBotId && manager && req.authUser) {
        manager.assertBotOwnership(effectiveBotId, req.authUser.id);
      }
      const result = await lanDashboard.createPairing({
        deviceLabel: typeof req.body?.deviceLabel === 'string' ? req.body.deviceLabel : undefined,
        scope: normalizeLanScope(req.body?.scope),
        botId: effectiveBotId || undefined,
        issuedByUserId: req.authUser?.id,
        ttlMinutes: typeof req.body?.ttlMinutes === 'number' ? req.body.ttlMinutes : undefined,
        autoStart: req.body?.autoStart !== false,
      });
      res.json({ ok: true, ...result });
    } catch (err) {
      sendRouteError(res, err, 400, 'Gagal membuat pairing challenge LAN.');
    }
  });

  router.post('/dashboard/lan/pairings/claim', async (req: AuthenticatedRequest, res: Response) => {
    if (!lanDashboard) {
      res.status(404).json({ error: 'Layanan Local Web Dashboard tidak aktif.' });
      return;
    }
    if (!checkAuthRateLimit(req, res)) return;
    if (!isPrivateLanIp(req.socket?.remoteAddress) || hasUntrustedProxyForwardHeaders(req)) {
      res.status(403).json({
        error: 'Klaim pairing hanya diizinkan dari jaringan LAN lokal.',
        code: 'LAN_PRIVATE_ONLY',
      });
      return;
    }
    try {
      const pairingCode = String(req.body?.pairingCode ?? '').trim();
      const deviceLabel = typeof req.body?.deviceLabel === 'string' ? req.body.deviceLabel : undefined;
      const claimed = await lanDashboard.claimPairing({
        pairingCode,
        clientIp: req.socket?.remoteAddress,
        deviceLabel,
      });
      res.json({ ok: true, ...claimed });
    } catch (err) {
      sendRouteError(res, err, 400, 'Kode pairing LAN tidak valid atau kedaluwarsa.');
    }
  });

  router.delete('/dashboard/lan/pairings/:pairingId', (req: AuthenticatedRequest, res: Response) => {
    if (!requireAdmin(req, res)) return;
    if (!lanDashboard) {
      res.status(404).json({ error: 'Layanan Local Web Dashboard tidak aktif.' });
      return;
    }
    const pairingId = String(req.params.pairingId ?? '').trim();
    const ok = lanDashboard.revokePairing(pairingId);
    res.status(ok ? 200 : 404).json({
      ok,
      error: ok ? undefined : 'Pairing challenge tidak ditemukan atau sudah dicabut.',
    });
  });

  router.get('/dashboard/lan/audit', (req: AuthenticatedRequest, res: Response) => {
    if (!requireAdmin(req, res)) return;
    if (!lanDashboard) {
      res.status(404).json({ error: 'Layanan Local Web Dashboard tidak aktif.' });
      return;
    }
    const limit = Number(req.query.limit ?? 80);
    res.json({ auditLogs: lanDashboard.listAuditLogs(limit) });
  });

  // --- Remote Internet Control, Outbound Relay Tunnel & Device Pairing ---
  const emitRemoteTelemetry = (
    eventType: string,
    message: string,
    severity: 'INFO' | 'WARN' | 'ERROR' = 'INFO',
    outcome: 'SUCCESS' | 'FAILED' | 'BLOCKED' | 'INFO' = 'INFO',
    botId?: string
  ) => {
    try {
      manager?.getTelemetryBus().emit({
        source: 'REMOTE_CONTROL',
        category: 'REMOTE_CONTROL',
        eventType,
        severity,
        outcome,
        botId,
        message,
      });
    } catch {
      // Non-fatal
    }
  };

  router.get('/remote/health', (_req: Request, res: Response) => {
    if (!remoteControl) {
      res.json({
        ok: false,
        mode: 'DISABLED',
        enabled: false,
        tunnelState: 'DISABLED',
        connected: false,
        hostId: null,
      });
      return;
    }
    const cfg = remoteControl.getPublicRelayConfig();
    const tunnel = remoteControl.getTunnelStatus();
    res.json({
      ok: true,
      mode: cfg.mode,
      enabled: cfg.enabled,
      tunnelState: tunnel.state,
      connected: tunnel.connected,
      hostId: cfg.hostId,
      latencyMs: tunnel.latencyMs,
      remoteDashboardUrl: tunnel.remoteDashboardUrl,
    });
  });

  router.get('/remote/status', (req: AuthenticatedRequest, res: Response) => {
    if (!requireAdmin(req, res)) return;
    if (!remoteControl) {
      res.status(404).json({ error: 'Manajer Remote Control internet tidak aktif.' });
      return;
    }
    res.json(
      remoteControl.getStatusSnapshot({
        ownerLockConfigured: Boolean(ownerSecurity?.isConfigured()),
        maskPairingCodes: Boolean(req.isLanClient || req.isRemoteClient),
        redactRelayUrl: Boolean(req.isRemoteClient),
      })
    );
  });

  router.post('/remote/relay/config', (req: AuthenticatedRequest, res: Response) => {
    if (!requireAdmin(req, res)) return;
    if (!remoteControl) {
      res.status(404).json({ error: 'Manajer Remote Control internet tidak aktif.' });
      return;
    }
    try {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const allowLocalRelay = Boolean(body.allowLocalRelay);
      const rawRelayUrl = typeof body.relayUrl === 'string' ? body.relayUrl : undefined;
      const effectiveRelayUrl =
        req.isRemoteClient && (!rawRelayUrl || !rawRelayUrl.trim())
          ? undefined
          : rawRelayUrl;
      const updatedConfig = remoteControl.updateRelayConfig({
        mode: body.mode !== undefined ? normalizeRemoteMode(body.mode) : undefined,
        enabled: typeof body.enabled === 'boolean' ? body.enabled : undefined,
        relayUrl: effectiveRelayUrl,
        publicOriginUrl:
          typeof body.publicOriginUrl === 'string' ? body.publicOriginUrl : undefined,
        hostId: typeof body.hostId === 'string' ? body.hostId : undefined,
        hostLabel: typeof body.hostLabel === 'string' ? body.hostLabel : undefined,
        relaySecret: typeof body.relaySecret === 'string' ? body.relaySecret : undefined,
        regenerateRelaySecret: Boolean(body.regenerateRelaySecret),
        autoReconnect:
          typeof body.autoReconnect === 'boolean' ? body.autoReconnect : undefined,
        e2eVerification:
          typeof body.e2eVerification === 'boolean' ? body.e2eVerification : undefined,
        allowLocalRelay,
      });
      if (!updatedConfig.enabled) {
        options?.onSessionInvalidated?.({ reason: 'REMOTE_DISABLED' });
      }
      remoteTunnelClient?.syncWithConfig();
      emitRemoteTelemetry(
        'REMOTE_RELAY_CONFIG_UPDATED',
        `Konfigurasi remote diperbarui (mode=${updatedConfig.mode}, aktif=${updatedConfig.enabled}).`,
        'INFO',
        'SUCCESS'
      );
      res.json({
        ok: true,
        status: remoteControl.getStatusSnapshot({
          ownerLockConfigured: Boolean(ownerSecurity?.isConfigured()),
          maskPairingCodes: Boolean(req.isLanClient || req.isRemoteClient),
          redactRelayUrl: Boolean(req.isRemoteClient),
        }),
      });
    } catch (err) {
      sendRouteError(res, err, 400, 'Gagal memperbarui konfigurasi Remote Relay.');
    }
  });

  router.post('/remote/relay/reconnect', (req: AuthenticatedRequest, res: Response) => {
    if (!requireAdmin(req, res)) return;
    if (!remoteControl) {
      res.status(404).json({ error: 'Manajer Remote Control internet tidak aktif.' });
      return;
    }
    remoteTunnelClient?.reconnectNow();
    emitRemoteTelemetry(
      'REMOTE_TUNNEL_RECONNECT_TRIGGERED',
      'Penyambungan ulang paksa tunnel remote dipicu dari Dashboard.',
      'INFO',
      'INFO'
    );
    res.json({
      ok: true,
      tunnel: remoteControl.getTunnelStatus({
        redactRelayUrl: Boolean(req.isRemoteClient),
      }),
    });
  });

  router.post('/remote/auth/provision-rotate', async (req: AuthenticatedRequest, res: Response) => {
    if (!requireAdmin(req, res)) return;
    if (!remoteControl) {
      res.status(404).json({ error: 'Manajer Remote Control internet tidak aktif.' });
      return;
    }
    try {
      let result: {
        ok: boolean;
        remoteProvisioned: boolean;
        message: string;
      };
      if (remoteTunnelClient) {
        result = await remoteTunnelClient.rotateHostCredentialsAndReconnect();
      } else {
        remoteControl.rotateHostCredentials();
        result = {
          ok: true,
          remoteProvisioned: false,
          message: 'Kredensial host dirotasi di perangkat lokal.',
        };
      }
      emitRemoteTelemetry(
        'REMOTE_HOST_CREDENTIALS_ROTATED',
        result.message,
        'INFO',
        'SUCCESS'
      );
      res.json({
        ok: result.ok,
        remoteProvisioned: result.remoteProvisioned,
        message: result.message,
        status: remoteControl.getStatusSnapshot({
          ownerLockConfigured: Boolean(ownerSecurity?.isConfigured()),
          maskPairingCodes: Boolean(req.isLanClient || req.isRemoteClient),
          redactRelayUrl: Boolean(req.isRemoteClient),
        }),
      });
    } catch (err) {
      sendRouteError(res, err, 400, 'Gagal merotasi kredensial autentikasi host.');
    }
  });

  router.get('/remote/pairings', (req: AuthenticatedRequest, res: Response) => {
    if (!requireAdmin(req, res)) return;
    if (!remoteControl) {
      res.status(404).json({ error: 'Manajer Remote Control internet tidak aktif.' });
      return;
    }
    res.json({
      pairings: remoteControl.listPairings(Boolean(req.isLanClient || req.isRemoteClient)),
    });
  });

  router.post('/remote/pairings', async (req: AuthenticatedRequest, res: Response) => {
    if (!requireAdmin(req, res)) return;
    if (!remoteControl) {
      res.status(404).json({ error: 'Manajer Remote Control internet tidak aktif.' });
      return;
    }
    try {
      const rawBotId = typeof req.body?.botId === 'string' ? req.body.botId.trim() : undefined;
      const effectiveBotId = rawBotId
        ? assertLanBotScope(req, rawBotId)
        : req.lanDashboardToken?.botId || req.remoteDevice?.botId;
      if (effectiveBotId && manager && req.authUser) {
        manager.assertBotOwnership(effectiveBotId, req.authUser.id);
      }
      const pairing = await remoteControl.createPairingChallenge({
        deviceLabel: typeof req.body?.deviceLabel === 'string' ? req.body.deviceLabel : undefined,
        scope: normalizeRemoteScope(req.body?.scope),
        botId: effectiveBotId || undefined,
        issuedByUserId: req.authUser?.id,
        ttlMinutes: typeof req.body?.ttlMinutes === 'number' ? req.body.ttlMinutes : undefined,
      });
      emitRemoteTelemetry(
        'REMOTE_PAIRING_CREATED',
        `Pairing remote dibuat untuk "${pairing.deviceLabel}" (${pairing.scope}).`,
        'INFO',
        'SUCCESS',
        effectiveBotId
      );
      res.json({
        ok: true,
        pairing,
        status: remoteControl.getStatusSnapshot({
          ownerLockConfigured: Boolean(ownerSecurity?.isConfigured()),
          maskPairingCodes: Boolean(req.isLanClient || req.isRemoteClient),
          redactRelayUrl: Boolean(req.isRemoteClient),
        }),
      });
    } catch (err) {
      sendRouteError(res, err, 400, 'Gagal membuat kode pairing remote.');
    }
  });

  router.post('/remote/pairings/claim', (req: AuthenticatedRequest, res: Response) => {
    if (!remoteControl) {
      res.status(404).json({ error: 'Manajer Remote Control internet tidak aktif.' });
      return;
    }
    if (!checkAuthRateLimit(req, res)) return;
    const cfg = remoteControl.getPublicRelayConfig();
    if (!cfg.enabled) {
      res.status(403).json({
        error: 'Akses Remote Control internet belum diaktifkan di perangkat utama.',
        code: 'REMOTE_DISABLED',
      });
      return;
    }
    try {
      const expectedHostId =
        typeof req.body?.hostId === 'string' && req.body.hostId.trim()
          ? req.body.hostId.trim()
          : typeof req.headers['x-cuyara-host-id'] === 'string' && req.headers['x-cuyara-host-id'].trim()
            ? req.headers['x-cuyara-host-id'].trim()
            : undefined;
      const claimed = remoteControl.claimPairingChallenge({
        pairingCode: String(req.body?.pairingCode ?? '').trim(),
        deviceName: typeof req.body?.deviceName === 'string' ? req.body.deviceName : undefined,
        clientIp: req.remoteClientIpHint || req.socket?.remoteAddress,
        userAgent: typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'] : null,
        transport: req.remoteTransport ?? 'REMOTE_DIRECT',
        ttlHours: typeof req.body?.ttlHours === 'number' ? req.body.ttlHours : undefined,
        expectedHostId,
      });
      if (req.isRemoteClient) {
        writeSessionCookie(req, res, {
          rId: claimed.device.deviceId,
          rVer: claimed.device.tokenVersion,
        });
      }
      emitRemoteTelemetry(
        'REMOTE_PAIRING_CLAIMED',
        `Perangkat remote "${claimed.device.deviceName}" selesai pairing (${claimed.device.scope}).`,
        'INFO',
        'SUCCESS',
        claimed.device.botId
      );
      res.json({ ok: true, ...claimed });
    } catch (err) {
      sendRouteError(res, err, 400, 'Kode pairing remote tidak valid atau kedaluwarsa.');
    }
  });

  router.delete('/remote/pairings/:pairingId', (req: AuthenticatedRequest, res: Response) => {
    if (!requireAdmin(req, res)) return;
    if (!remoteControl) {
      res.status(404).json({ error: 'Manajer Remote Control internet tidak aktif.' });
      return;
    }
    const pairingId = String(req.params.pairingId ?? '').trim();
    const ok = remoteControl.revokePairing(pairingId);
    if (ok) {
      options?.onSessionInvalidated?.({ reason: 'REMOTE_PAIRING_REVOKED' });
      emitRemoteTelemetry('REMOTE_PAIRING_REVOKED', `Pairing remote ${pairingId} dicabut.`, 'WARN', 'SUCCESS');
    }
    res.status(ok ? 200 : 404).json({
      ok,
      error: ok ? undefined : 'Pairing challenge remote tidak ditemukan atau sudah dicabut.',
    });
  });

  router.delete('/remote/devices/:deviceId', (req: AuthenticatedRequest, res: Response) => {
    if (!requireAdmin(req, res)) return;
    if (!remoteControl) {
      res.status(404).json({ error: 'Manajer Remote Control internet tidak aktif.' });
      return;
    }
    const deviceId = String(req.params.deviceId ?? '').trim();
    const ok = remoteControl.revokeDevice(deviceId);
    if (ok) {
      options?.onSessionInvalidated?.({
        remoteDeviceId: deviceId,
        reason: 'REMOTE_DEVICE_REVOKED',
      });
      emitRemoteTelemetry(
        'REMOTE_DEVICE_REVOKED',
        `Akses perangkat remote ${deviceId} dicabut.`,
        'WARN',
        'SUCCESS'
      );
    }
    res.status(ok ? 200 : 404).json({
      ok,
      error: ok ? undefined : 'Perangkat remote tidak ditemukan atau sudah dicabut.',
    });
  });

  router.post('/remote/devices/revoke-all', (req: AuthenticatedRequest, res: Response) => {
    if (!requireAdmin(req, res)) return;
    if (!remoteControl) {
      res.status(404).json({ error: 'Manajer Remote Control internet tidak aktif.' });
      return;
    }
    const revokedCount = remoteControl.revokeAllDevices();
    if (revokedCount > 0) {
      options?.onSessionInvalidated?.({ reason: 'REMOTE_DEVICES_REVOKED_ALL' });
      emitRemoteTelemetry(
        'REMOTE_DEVICES_REVOKED_ALL',
        `${revokedCount} perangkat remote dicabut serentak.`,
        'WARN',
        'SUCCESS'
      );
    }
    res.json({ ok: true, revokedCount });
  });

  router.post('/remote/auth/rotate', (req: AuthenticatedRequest, res: Response) => {
    if (!remoteControl) {
      res.status(404).json({ error: 'Manajer Remote Control internet tidak aktif.' });
      return;
    }
    const requestedDeviceId =
      typeof req.body?.deviceId === 'string' ? req.body.deviceId.trim() : '';
    let targetDeviceId = '';
    if (req.remoteDevice) {
      targetDeviceId = requestedDeviceId || req.remoteDevice.deviceId;
      if (targetDeviceId !== req.remoteDevice.deviceId) {
        if (normalizeRemoteScope(req.remoteDevice.scope) !== 'REMOTE_ADMIN') {
          res.status(403).json({
            error: 'Merotasi token perangkat remote lain memerlukan scope REMOTE_ADMIN.',
            code: 'REMOTE_SCOPE_FORBIDDEN',
            scope: req.remoteDevice.scope,
          });
          return;
        }
        if (!requireAdmin(req, res)) return;
      }
    } else {
      if (!requireAdmin(req, res)) return;
      targetDeviceId = requestedDeviceId;
    }
    if (!targetDeviceId) {
      res.status(400).json({ error: 'ID perangkat remote diperlukan untuk rotasi token.' });
      return;
    }
    try {
      const rotated = remoteControl.rotateDeviceToken(targetDeviceId);
      options?.onSessionInvalidated?.({
        remoteDeviceId: targetDeviceId,
        remoteTokenVersion: rotated.device.tokenVersion,
        reason: 'REMOTE_TOKEN_ROTATED',
      });
      if (req.remoteDevice && targetDeviceId === req.remoteDevice.deviceId) {
        writeSessionCookie(req, res, {
          rId: rotated.device.deviceId,
          rVer: rotated.device.tokenVersion,
          oTok: req.cookieClaims?.oTok,
          uTok: req.cookieClaims?.uTok,
        });
      }
      res.json({ ok: true, ...rotated });
    } catch (err) {
      sendRouteError(res, err, 400, 'Gagal merotasi token perangkat remote.');
    }
  });

  router.get('/remote/audit', (req: AuthenticatedRequest, res: Response) => {
    if (!requireAdmin(req, res)) return;
    if (!remoteControl) {
      res.status(404).json({ error: 'Manajer Remote Control internet tidak aktif.' });
      return;
    }
    const limit = Number(req.query.limit ?? 60);
    res.json({ auditLogs: remoteControl.listAuditLogs(limit) });
  });

  // --- Multi-User Auth & Admin Control ---
  router.get('/auth/status', (req: AuthenticatedRequest, res: Response) => {
    const ownerConfigured = Boolean(ownerSecurity?.isConfigured());
    const cfgHostId = remoteControl?.getPublicRelayConfig()?.hostId ?? null;
    const effectiveRole = req.remoteDevice
      ? normalizeRemoteScope(req.remoteDevice.scope)
      : req.lanDashboardToken
        ? normalizeLanScope(req.lanDashboardToken.scope)
        : req.authUser?.role ?? 'OWNER';
    const remoteMeta = {
      isRemoteClient: Boolean(req.isRemoteClient),
      remoteDeviceId: req.remoteDevice?.deviceId ?? null,
      remoteDeviceName: req.remoteDevice?.deviceName ?? null,
      remoteScope: req.remoteDevice?.scope ?? null,
      remoteHostId: cfgHostId,
      effectiveRole,
    };
    if (!userAuth) {
      res.json({
        authEnforced: false,
        hasUsers: false,
        hasPrimaryOwner: false,
        primaryOwnerDisplayName: null,
        hasEnvAdminPasscode: false,
        allowSelfRegistration: false,
        defaultMaxBotsPerUser: 5,
        localOwnerConfigured: ownerConfigured,
        localModePromptSetup: Boolean(ownerSecurity?.shouldPromptFirstRunSetup()),
        user: null,
        ...remoteMeta,
      });
      return;
    }
    res.json({
      ...userAuth.getPublicStatus(req.authUser ?? null),
      localOwnerConfigured: ownerConfigured,
      localModePromptSetup: Boolean(ownerSecurity?.shouldPromptFirstRunSetup()),
      ...remoteMeta,
    });
  });

  router.post('/auth/bootstrap-admin', (req: AuthenticatedRequest, res: Response) => {
    if (!userAuth) {
      res.status(400).json({ error: 'Manajemen pengguna tidak aktif pada mode single runtime.' });
      return;
    }
    if ((req.cookieHadRaw || req.isRemoteClient) && !enforceCookieCsrf(req, res)) return;
    if (!checkAuthRateLimit(req, res)) return;
    try {
      const result = userAuth.bootstrapAdmin({
        username: String(req.body?.username ?? ''),
        displayName: typeof req.body?.displayName === 'string' ? req.body.displayName : undefined,
        password: String(req.body?.password ?? ''),
      });
      let pinSetup: {
        ownerToken: string;
        ownerExpiresAtMs: number;
        reauthToken: string;
        reauthExpiresAtMs: number;
        recoveryCodes: string[];
      } | null = null;
      const rawPin = typeof req.body?.pin === 'string' ? req.body.pin.trim() : '';
      if (rawPin && ownerSecurity && !ownerSecurity.isConfigured() && !req.isLanClient && !req.isRemoteClient) {
        try {
          pinSetup = ownerSecurity.setupOwner({
            displayName: result.user.displayName,
            pin: rawPin,
          });
        } catch (pinErr) {
          writeSessionCookie(req, res, { uTok: result.token });
          res.status(200).json({
            ...result,
            pinSetupError: pinErr instanceof Error ? pinErr.message : 'Gagal membuat PIN lokal.',
          });
          return;
        }
      } else if (ownerSecurity && ownerSecurity.isConfigured() && !req.isLanClient && !req.isRemoteClient) {
        const ownerSess = ownerSecurity.issueSessionForVerifiedPrimaryOwner();
        if (ownerSess) {
          pinSetup = {
            ownerToken: ownerSess.ownerToken,
            ownerExpiresAtMs: ownerSess.ownerExpiresAtMs,
            reauthToken: '',
            reauthExpiresAtMs: 0,
            recoveryCodes: [],
          };
        }
      }
      writeSessionCookie(req, res, {
        rId: req.remoteDevice?.deviceId ?? req.cookieClaims?.rId,
        rVer: req.remoteDevice?.tokenVersion ?? req.cookieClaims?.rVer,
        oTok: pinSetup?.ownerToken,
        uTok: result.token,
      });
      res.json({
        ...result,
        ...(pinSetup
          ? {
              ownerToken: pinSetup.ownerToken,
              ownerExpiresAtMs: pinSetup.ownerExpiresAtMs,
              reauthToken: pinSetup.reauthToken || undefined,
              reauthExpiresAtMs: pinSetup.reauthExpiresAtMs || undefined,
              recoveryCodes: pinSetup.recoveryCodes.length > 0 ? pinSetup.recoveryCodes : undefined,
            }
          : {}),
      });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Gagal membuat akun Admin.' });
    }
  });

  router.post('/auth/register', (req: AuthenticatedRequest, res: Response) => {
    if (!userAuth) {
      res.status(400).json({ error: 'Manajemen pengguna tidak aktif.' });
      return;
    }
    if ((req.cookieHadRaw || req.isRemoteClient) && !enforceCookieCsrf(req, res)) return;
    if (!checkAuthRateLimit(req, res)) return;
    try {
      const result = userAuth.registerUser({
        username: String(req.body?.username ?? ''),
        displayName: typeof req.body?.displayName === 'string' ? req.body.displayName : undefined,
        password: String(req.body?.password ?? ''),
      });
      if (!req.isRemoteClient) {
        writeSessionCookie(req, res, {
          oTok: req.cookieClaims?.oTok,
          uTok: result.token,
        });
      }
      res.json(result);
    } catch (err) {
      res.status(403).json({ error: err instanceof Error ? err.message : 'Pendaftaran gagal.' });
    }
  });

  router.post('/auth/login', (req: AuthenticatedRequest, res: Response) => {
    if (!userAuth) {
      res.status(400).json({ error: 'Manajemen pengguna tidak aktif.' });
      return;
    }
    if ((req.cookieHadRaw || req.isRemoteClient) && !enforceCookieCsrf(req, res)) return;
    if (!checkAuthRateLimit(req, res)) return;
    try {
      const result = userAuth.login(
        String(req.body?.username ?? ''),
        String(req.body?.password ?? '')
      );
      if (
        req.remoteDevice &&
        ((req.remoteDevice.issuedByUserId && result.user.id !== req.remoteDevice.issuedByUserId) ||
          (!req.remoteDevice.issuedByUserId && result.user.role !== 'ADMIN'))
      ) {
        userAuth.revokeSessionToken(result.token);
        res.status(403).json({
          error: 'Akun pengguna tidak cocok dengan otorisasi perangkat remote ini.',
          code: 'REMOTE_USER_MISMATCH',
        });
        return;
      }
      if (
        req.lanDashboardToken &&
        ((req.lanDashboardToken.issuedByUserId &&
          result.user.id !== req.lanDashboardToken.issuedByUserId) ||
          (!req.lanDashboardToken.issuedByUserId && result.user.role !== 'ADMIN'))
      ) {
        userAuth.revokeSessionToken(result.token);
        res.status(403).json({
          error: 'Akun pengguna tidak cocok dengan token LAN ini.',
          code: 'LAN_USER_MISMATCH',
        });
        return;
      }
      if (req.cookieClaims?.uTok) {
        userAuth.revokeSessionToken(req.cookieClaims.uTok);
      }
      let ownerSess: { ownerToken: string; ownerExpiresAtMs: number } | null = null;
      if (
        result.user.role === 'ADMIN' &&
        !req.isLanClient &&
        !req.isRemoteClient &&
        ownerSecurity &&
        ownerSecurity.isConfigured()
      ) {
        ownerSess = ownerSecurity.issueSessionForVerifiedPrimaryOwner();
      }
      const nextOwnerTok =
        ownerSess?.ownerToken || (req.ownerSessionValid ? req.cookieClaims?.oTok : undefined);
      writeSessionCookie(req, res, {
        rId: req.remoteDevice?.deviceId ?? req.cookieClaims?.rId,
        rVer: req.remoteDevice?.tokenVersion ?? req.cookieClaims?.rVer,
        oTok: nextOwnerTok,
        uTok: result.token,
      });
      res.json({
        ...result,
        ...(ownerSess ?? {}),
      });
    } catch (err) {
      res.status(401).json({ error: err instanceof Error ? err.message : 'Login gagal.' });
    }
  });

  router.post('/auth/login-pin', (req: AuthenticatedRequest, res: Response) => {
    if (!ownerSecurity || !ownerSecurity.isConfigured()) {
      res.status(400).json({
        error: 'PIN Owner lokal belum diaktifkan pada perangkat ini.',
      });
      return;
    }
    if ((req.cookieHadRaw || req.isRemoteClient) && !enforceCookieCsrf(req, res)) return;
    if (!checkAuthRateLimit(req, res)) return;
    try {
      const unlocked = ownerSecurity.unlockOwner(String(req.body?.pin ?? ''));
      if (req.cookieClaims?.oTok && req.cookieClaims.oTok !== unlocked.ownerToken) {
        ownerSecurity.revokeToken(req.cookieClaims.oTok);
      }
      if (req.cookieClaims?.uTok && userAuth) {
        userAuth.revokeSessionToken(req.cookieClaims.uTok);
      }
      const hostOwnerAccount =
        !req.isLanClient && !req.isRemoteClient && userAuth
          ? userAuth.issueTokenForVerifiedPrimaryOwner()
          : null;
      // On verified Remote devices, bind the HttpOnly cookie session directly to the Admin owner
      // WITHOUT exposing userAuth bearer token in JSON body (preserving scope isolation & existing tests).
      const remoteCookieAccount =
        req.isRemoteClient && req.remoteDevice && userAuth?.isAuthEnforced()
          ? userAuth.issueTokenForVerifiedPrimaryOwner(req.remoteDevice.issuedByUserId || undefined)
          : null;
      const cookieUserToken = hostOwnerAccount?.token ?? remoteCookieAccount?.token;
      writeSessionCookie(req, res, {
        rId: req.remoteDevice?.deviceId ?? req.cookieClaims?.rId,
        rVer: req.remoteDevice?.tokenVersion ?? req.cookieClaims?.rVer,
        oTok: unlocked.ownerToken,
        uTok: cookieUserToken,
      });
      res.json({
        ok: true,
        ...unlocked,
        ...(hostOwnerAccount ? { user: hostOwnerAccount.user, token: hostOwnerAccount.token } : {}),
      });
    } catch (err) {
      if (err instanceof SecretCryptoUnavailableError) {
        sendRouteError(res, err);
        return;
      }
      res.status(401).json({
        error: err instanceof Error ? err.message : 'PIN Owner lokal salah.',
      });
    }
  });

  router.post('/auth/recover-password', (req: AuthenticatedRequest, res: Response) => {
    if (!userAuth) {
      res.status(400).json({ error: 'Manajemen akun tidak aktif.' });
      return;
    }
    if (!checkAuthRateLimit(req, res)) return;
    const isHostLoopback = isDirectHostLoopback(req);
    if (!isHostLoopback) {
      res.status(403).json({
        error:
          'Pemulihan kata sandi Owner hanya diizinkan langsung dari perangkat host (127.0.0.1), bukan dari perangkat LAN.',
      });
      return;
    }
    if (!ownerSecurity || !ownerSecurity.isConfigured()) {
      res.status(400).json({
        error:
          'Pemulihan lokal membutuhkan PIN Owner atau Kode Pemulihan/OTP #pinreset yang aktif. Belum ada metode pemulihan lokal yang terkonfigurasi.',
      });
      return;
    }

    const recoveryCode = typeof req.body?.recoveryCode === 'string' ? req.body.recoveryCode.trim() : '';
    const currentPin = typeof req.body?.currentPin === 'string' ? req.body.currentPin.trim() : '';
    const newPassword = String(req.body?.newPassword ?? '');
    const newPin = typeof req.body?.newPin === 'string' ? req.body.newPin.trim() : '';
    const targetUsername = typeof req.body?.username === 'string' ? req.body.username.trim() : undefined;

    if (!recoveryCode && !currentPin) {
      res.status(400).json({
        error:
          'Masukkan Kode Pemulihan (CYR-XXXX-XXXX), OTP #pinreset WhatsApp, atau PIN Owner lokal yang valid.',
      });
      return;
    }

    try {
      // Validate password & optional target account BEFORE consuming one-time recovery code
      const pwLenOk = newPassword.length >= 8 && newPassword.length <= 128;
      if (!pwLenOk) {
        throw new Error('Kata sandi baru harus 8 hingga 128 karakter.');
      }

      let ownerTokens: {
        ownerToken: string;
        ownerExpiresAtMs: number;
        reauthToken: string;
        reauthExpiresAtMs: number;
        remainingRecoveryCodes?: number;
        usedMethod: 'SAVED_RECOVERY_CODE' | 'WHATSAPP_OWNER_OTP' | 'LOCAL_OWNER_PIN';
      };

      if (recoveryCode) {
        if (newPin) {
          const pinRes = ownerSecurity.recoverOwnerPin({
            recoveryCode,
            newPin,
            isHostLoopback,
          });
          ownerTokens = {
            ownerToken: pinRes.ownerToken,
            ownerExpiresAtMs: pinRes.ownerExpiresAtMs,
            reauthToken: pinRes.reauthToken,
            reauthExpiresAtMs: pinRes.reauthExpiresAtMs,
            remainingRecoveryCodes: pinRes.remainingRecoveryCodes,
            usedMethod: pinRes.usedMethod,
          };
        } else {
          const verified = ownerSecurity.verifyRecoveryCredentialOnly({
            recoveryCode,
            isHostLoopback,
          });
          const sess = ownerSecurity.issueSessionForVerifiedPrimaryOwner();
          ownerTokens = {
            ownerToken: sess?.ownerToken ?? '',
            ownerExpiresAtMs: sess?.ownerExpiresAtMs ?? 0,
            reauthToken: '',
            reauthExpiresAtMs: 0,
            remainingRecoveryCodes: verified.remainingRecoveryCodes,
            usedMethod: verified.usedMethod,
          };
        }
      } else {
        const unlocked = ownerSecurity.unlockOwner(currentPin);
        ownerTokens = {
          ownerToken: unlocked.ownerToken,
          ownerExpiresAtMs: unlocked.ownerExpiresAtMs,
          reauthToken: unlocked.reauthToken,
          reauthExpiresAtMs: unlocked.reauthExpiresAtMs,
          usedMethod: 'LOCAL_OWNER_PIN',
        };
      }

      const resetAcc = userAuth.resetPrimaryOwnerPasswordAfterVerification(
        newPassword,
        targetUsername
      );
      writeSessionCookie(req, res, {
        oTok: ownerTokens.ownerToken || req.cookieClaims?.oTok,
        uTok: resetAcc.token,
      });
      res.json({
        ok: true,
        ...resetAcc,
        ownerToken: ownerTokens.ownerToken || undefined,
        ownerExpiresAtMs: ownerTokens.ownerExpiresAtMs || undefined,
        reauthToken: ownerTokens.reauthToken || undefined,
        reauthExpiresAtMs: ownerTokens.reauthExpiresAtMs || undefined,
        remainingRecoveryCodes: ownerTokens.remainingRecoveryCodes,
        usedMethod: ownerTokens.usedMethod,
      });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Pemulihan kata sandi Owner gagal.',
      });
    }
  });

  router.post('/auth/logout', (req: AuthenticatedRequest, res: Response) => {
    if ((req.cookieHadRaw || req.isRemoteClient) && !enforceCookieCsrf(req, res)) return;
    const bearer = extractBearerToken(req);
    const cookieUserTok = req.cookieClaims?.uTok || '';
    if (userAuth) {
      if (bearer) userAuth.revokeSessionToken(bearer);
      if (cookieUserTok && cookieUserTok !== bearer) {
        userAuth.revokeSessionToken(cookieUserTok);
      }
    }
    const headerOwnerTok =
      typeof req.headers['x-cuyara-owner-token'] === 'string'
        ? req.headers['x-cuyara-owner-token'].trim()
        : '';
    const cookieOwnerTok = req.cookieClaims?.oTok || '';
    if (req.isRemoteClient && ownerSecurity) {
      if (headerOwnerTok) ownerSecurity.revokeToken(headerOwnerTok);
      if (cookieOwnerTok && cookieOwnerTok !== headerOwnerTok) {
        ownerSecurity.revokeToken(cookieOwnerTok);
      }
    }
    const revokedToken = bearer || cookieUserTok || undefined;
    const revokedOwnerToken = req.isRemoteClient ? headerOwnerTok || cookieOwnerTok || undefined : undefined;
    options?.onSessionInvalidated?.({
      userToken: revokedToken,
      ownerToken: revokedOwnerToken,
      userId: req.authUser?.id,
      reason: 'USER_LOGOUT',
    });
    if (req.cookieHadRaw || req.remoteDevice) {
      writeSessionCookie(req, res, {
        rId: req.remoteDevice?.deviceId ?? req.cookieClaims?.rId,
        rVer: req.remoteDevice?.tokenVersion ?? req.cookieClaims?.rVer,
        ...(req.isRemoteClient ? {} : { oTok: req.cookieClaims?.oTok }),
      });
    }
    res.json({ ok: true });
  });

  router.post('/auth/ws-ticket', (req: AuthenticatedRequest, res: Response) => {
    if (!userAuth) {
      res.json({ ticket: '', expiresInMs: 0 });
      return;
    }
    if (!req.authUser) {
      res.status(401).json({ error: 'Autentikasi diperlukan.' });
      return;
    }
    try {
      const rawBotId = typeof req.body?.botId === 'string' ? req.body.botId.trim() : '';
      const botId = assertLanBotScope(req, rawBotId);
      if (botId && manager) {
        manager.assertBotOwnership(botId, req.authUser.id);
      }
      const ticket = userAuth.createScopedTicket({
        uid: req.authUser.id,
        sid: req.authSessionSid,
        botId: botId || undefined,
        purpose: 'ws',
        ttlMs: 2 * 60_000,
      });
      res.json({ ticket, expiresInMs: 2 * 60_000 });
    } catch (err) {
      sendRouteError(res, err, 400, 'Gagal membuat tiket WebSocket.');
    }
  });

  router.post('/auth/media-ticket', (req: AuthenticatedRequest, res: Response) => {
    if (!userAuth) {
      res.json({ ticket: '', expiresInMs: 0 });
      return;
    }
    if (!req.authUser) {
      res.status(401).json({ error: 'Autentikasi diperlukan.' });
      return;
    }
    try {
      const rawBotId = typeof req.body?.botId === 'string' ? req.body.botId.trim() : '';
      const botId = assertLanBotScope(req, rawBotId);
      if (botId && manager) {
        manager.assertBotOwnership(botId, req.authUser.id);
      }
      const ticket = userAuth.createScopedTicket({
        uid: req.authUser.id,
        sid: req.authSessionSid,
        botId: botId || undefined,
        purpose: 'media',
        ttlMs: 10 * 60_000,
      });
      res.json({ ticket, expiresInMs: 10 * 60_000 });
    } catch (err) {
      sendRouteError(res, err, 400, 'Gagal membuat tiket media.');
    }
  });

  router.get('/auth/users', (req: AuthenticatedRequest, res: Response) => {
    if (!requireAdmin(req, res)) return;
    if (!userAuth) {
      res.json({ users: [], policy: { version: 1, allowSelfRegistration: false, defaultMaxBotsPerUser: 5 } });
      return;
    }
    res.json({
      users: userAuth.listUsers(),
      policy: userAuth.getAuthPolicy(),
    });
  });

  router.post('/auth/users', (req: AuthenticatedRequest, res: Response) => {
    if (!requireAdmin(req, res)) return;
    if (!userAuth) {
      res.status(400).json({ error: 'Manajemen pengguna tidak aktif.' });
      return;
    }
    try {
      const created = userAuth.adminCreateUser({
        username: String(req.body?.username ?? ''),
        displayName: typeof req.body?.displayName === 'string' ? req.body.displayName : undefined,
        password: String(req.body?.password ?? ''),
        role: req.body?.role === 'ADMIN' ? 'ADMIN' : ('USER' as UserRole),
        maxBots: typeof req.body?.maxBots === 'number' ? req.body.maxBots : undefined,
      });
      res.json(created);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Gagal membuat akun pengguna.' });
    }
  });

  router.put('/auth/users/:id', (req: AuthenticatedRequest, res: Response) => {
    if (!requireAdmin(req, res)) return;
    if (!userAuth) {
      res.status(400).json({ error: 'Manajemen pengguna tidak aktif.' });
      return;
    }
    try {
      const userId = String(req.params.id ?? '').trim();
      const updated = userAuth.adminUpdateUser(userId, {
        displayName: typeof req.body?.displayName === 'string' ? req.body.displayName : undefined,
        disabled: typeof req.body?.disabled === 'boolean' ? req.body.disabled : undefined,
        maxBots: typeof req.body?.maxBots === 'number' ? req.body.maxBots : undefined,
        newPassword: typeof req.body?.newPassword === 'string' ? req.body.newPassword : undefined,
      });
      if (req.body?.disabled === true || typeof req.body?.newPassword === 'string') {
        options?.onSessionInvalidated?.({ userId, reason: 'USER_UPDATED' });
      }
      res.json(updated);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Gagal memperbarui pengguna.' });
    }
  });

  router.put('/auth/policy', (req: AuthenticatedRequest, res: Response) => {
    if (!requireAdmin(req, res)) return;
    if (!userAuth) {
      res.status(400).json({ error: 'Manajemen pengguna tidak aktif.' });
      return;
    }
    const updated = userAuth.updateAuthPolicy({
      allowSelfRegistration:
        typeof req.body?.allowSelfRegistration === 'boolean' ? req.body.allowSelfRegistration : undefined,
      defaultMaxBotsPerUser:
        typeof req.body?.defaultMaxBotsPerUser === 'number' ? req.body.defaultMaxBotsPerUser : undefined,
    });
    res.json(updated);
  });

  router.get('/system/device-context', (_req: Request, res: Response) => {
    const ctx = manager ? manager.getDeviceContext() : getDefaultRuntime().getDeviceContext();
    res.json(ctx);
  });

  router.put('/system/device-context', (req: AuthenticatedRequest, res: Response) => {
    if (!requireAdmin(req, res)) return;
    try {
      const body = (req.body ?? {}) as {
        locationLabel?: string;
        locationCoordinates?: string | null;
        locationPermissionGranted?: boolean;
        locationOptInEnabled?: boolean;
        locationStatus?: import('./types.ts').DeviceLocationStatus;
        locationStatusDetail?: string | null;
        source?: 'ANDROID_GEOCODER' | 'WEB_PREVIEW' | 'NONE';
      };
      if (
        typeof body.locationLabel === 'string' &&
        /-?\d{1,3}\.\d{3,}\s*,\s*-?\d{1,3}\.\d{3,}/.test(body.locationLabel)
      ) {
        res.status(400).json({
          error: 'Raw GPS coordinates are not permitted in locationLabel; send coordinates via locationCoordinates only with explicit opt-in and OS permission.',
        });
        return;
      }
      const payload = {
        locationLabel: typeof body.locationLabel === 'string' ? body.locationLabel : undefined,
        locationCoordinates:
          body.locationCoordinates === null
            ? null
            : typeof body.locationCoordinates === 'string'
              ? body.locationCoordinates
              : undefined,
        locationPermissionGranted:
          typeof body.locationPermissionGranted === 'boolean'
            ? body.locationPermissionGranted
            : undefined,
        locationOptInEnabled: true,
        locationStatus: typeof body.locationStatus === 'string' ? body.locationStatus : undefined,
        locationStatusDetail:
          body.locationStatusDetail === null
            ? null
            : typeof body.locationStatusDetail === 'string'
              ? body.locationStatusDetail
              : undefined,
        source: body.source,
      };
      const updated = manager
        ? manager.updateDeviceContext(payload)
        : getDefaultRuntime().updateDeviceContext(payload);
      res.json(updated);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Failed to update device context.',
      });
    }
  });

  // --- Multi-Nomor Bot Manager ---
  router.get('/bots', (req: AuthenticatedRequest, res: Response) => {
    const scopedBotId = req.lanDashboardToken?.botId?.trim() || req.remoteDevice?.botId?.trim() || '';
    if (manager) {
      const snap = req.authUser ? manager.getSnapshotForUser(req.authUser.id) : manager.getSnapshot();
      if (scopedBotId) {
        res.json({
          ...snap,
          activeBotId: scopedBotId,
          bots: snap.bots.filter((b) => b.id === scopedBotId),
        });
        return;
      }
      res.json(snap);
      return;
    }
    const single = getDefaultRuntime();
    if (scopedBotId && single.getBotId() !== scopedBotId) {
      res.status(403).json({ error: `Token LAN ini dibatasi hanya untuk bot "${scopedBotId}".` });
      return;
    }
    res.json({
      activeBotId: single.getBotId(),
      globalConfig: single.getConfig(),
      bots: [
        {
          id: single.getBotId(),
          label: single.getBotLabel(),
          enabled: single.isBotEnabled(),
          isDefault: true,
          workspaceDir: single.getStorageRootDir(),
          createdAtMs: Date.now(),
          info: single.getInfo(),
          config: single.getConfig(),
        },
      ],
    });
  });

  router.put('/bots/global-config', (req: AuthenticatedRequest, res: Response) => {
    if (!requireAdmin(req, res)) return;
    try {
      if (req.lanDashboardToken?.botId || req.remoteDevice?.botId) {
        throw new BotAccessDeniedError(
          'Token akses terikat ke satu bot dan tidak dapat mengubah konfigurasi global.'
        );
      }
      const rawBody: unknown = req.body;
      if (
        !rawBody ||
        typeof rawBody !== 'object' ||
        Array.isArray(rawBody) ||
        hasDangerousPrototypeKey(rawBody)
      ) {
        res.status(400).json({ error: 'Invalid global config payload.' });
        return;
      }
      const bodyObj = rawBody as Record<string, unknown>;
      const ownKeys = Object.getOwnPropertyNames(bodyObj);
      const hasWrapperKey =
        ownKeys.includes('config') || ownKeys.includes('applyToExistingBots');
      let patchCandidate: unknown = rawBody;
      let applyToExistingBots = false;

      if (hasWrapperKey) {
        for (const k of ownKeys) {
          if (k !== 'config' && k !== 'applyToExistingBots') {
            res.status(400).json({ error: `Unauthorized global config key: ${k}` });
            return;
          }
        }
        if (bodyObj.applyToExistingBots !== undefined) {
          if (typeof bodyObj.applyToExistingBots !== 'boolean') {
            res.status(400).json({ error: 'Field "applyToExistingBots" must be a boolean.' });
            return;
          }
          applyToExistingBots = bodyObj.applyToExistingBots;
        }
        patchCandidate = bodyObj.config !== undefined ? bodyObj.config : {};
      }

      const validated = validateConfigPatchInput(patchCandidate);
      if (!validated.ok) {
        res.status(400).json({ error: validated.error });
        return;
      }

      if (manager) {
        res.json(manager.updateGlobalConfig(validated.patch, applyToExistingBots));
        return;
      }
      getDefaultRuntime().updateConfig(validated.patch);
      res.json({ activeBotId: 'default', globalConfig: getDefaultRuntime().getConfig(), bots: [] });
    } catch (err) {
      sendRouteError(res, err, 400, 'Failed to update global config.');
    }
  });

  router.post('/bots/active', (req: AuthenticatedRequest, res: Response) => {
    try {
      const rawBotId = String(req.body?.botId ?? '').trim();
      if (!rawBotId) {
        res.status(400).json({ error: 'botId is required.' });
        return;
      }
      const botId = assertLanBotScope(req, rawBotId);
      if (!manager) {
        res.status(400).json({ error: 'MultiBotManager tidak aktif pada mode single runtime.' });
        return;
      }
      res.json(manager.setActiveBotId(botId, req.authUser?.id));
    } catch (err) {
      sendRouteError(res, err, 404, 'Bot not found.');
    }
  });

  router.post('/bots', (req: AuthenticatedRequest, res: Response) => {
    try {
      if (req.lanDashboardToken?.botId || req.remoteDevice?.botId) {
        throw new BotAccessDeniedError('Token akses terikat ke satu bot dan tidak dapat membuat bot baru.');
      }
      if (!manager) {
        res.status(400).json({ error: 'MultiBotManager tidak aktif.' });
        return;
      }
      const body = req.body as { label?: string; id?: string; inheritGlobalConfig?: boolean };
      const ownerUserId = req.authUser?.id || 'admin';
      const created = manager.addBot({
        label: String(body?.label ?? ''),
        id: body?.id,
        inheritGlobalConfig: req.authUser && req.authUser.role !== 'ADMIN' ? false : body?.inheritGlobalConfig,
        ownerUserId,
        maxBotsForOwner: req.authUser?.maxBots,
      });
      const snapshot = req.authUser
        ? manager.getSnapshotForUser(req.authUser.id, created.id)
        : manager.getSnapshot();
      res.json({ bot: created, snapshot });
    } catch (err) {
      sendRouteError(res, err, 400, 'Failed to create bot instance.');
    }
  });

  router.put('/bots/:botId', async (req: AuthenticatedRequest, res: Response) => {
    try {
      if (!manager) {
        res.status(400).json({ error: 'MultiBotManager tidak aktif.' });
        return;
      }
      const botId = assertLanBotScope(req, String(req.params.botId ?? '').trim());
      if (req.authUser) manager.assertBotOwnership(botId, req.authUser.id);
      const updated = await manager.updateBot(botId, {
        label: typeof req.body?.label === 'string' ? req.body.label : undefined,
        enabled: typeof req.body?.enabled === 'boolean' ? req.body.enabled : undefined,
      });
      const snapshot = req.authUser
        ? manager.getSnapshotForUser(req.authUser.id, botId)
        : manager.getSnapshot();
      res.json({ bot: updated, snapshot });
    } catch (err) {
      sendRouteError(res, err, 400, 'Failed to update bot.');
    }
  });

  router.delete('/bots/:botId', async (req: AuthenticatedRequest, res: Response) => {
    try {
      if (!manager) {
        res.status(400).json({ error: 'MultiBotManager tidak aktif.' });
        return;
      }
      const botId = assertLanBotScope(req, String(req.params.botId ?? '').trim());
      if (req.authUser) manager.assertBotOwnership(botId, req.authUser.id);
      await manager.removeBot(botId);
      const snapshot = req.authUser
        ? manager.getSnapshotForUser(req.authUser.id)
        : manager.getSnapshot();
      res.json(snapshot);
    } catch (err) {
      sendRouteError(res, err, 400, 'Failed to remove bot.');
    }
  });

  router.post('/bots/:botId/start', async (req: AuthenticatedRequest, res: Response) => {
    try {
      const botId = assertLanBotScope(req, String(req.params.botId ?? '').trim());
      if (manager && req.authUser) manager.assertBotOwnership(botId, req.authUser.id);
      const info = manager ? await manager.startBot(botId) : (await getDefaultRuntime().startBot(), getDefaultRuntime().getInfo());
      res.json(info);
    } catch (err) {
      sendRouteError(res, err, 400, 'Failed to start bot.');
    }
  });

  router.post('/bots/:botId/stop', async (req: AuthenticatedRequest, res: Response) => {
    try {
      const botId = assertLanBotScope(req, String(req.params.botId ?? '').trim());
      if (manager && req.authUser) manager.assertBotOwnership(botId, req.authUser.id);
      const info = manager ? await manager.stopBot(botId) : (await getDefaultRuntime().stopBot(), getDefaultRuntime().getInfo());
      res.json(info);
    } catch (err) {
      sendRouteError(res, err, 400, 'Failed to stop bot.');
    }
  });

  router.post('/bots/:botId/reconnect', async (req: AuthenticatedRequest, res: Response) => {
    try {
      const botId = assertLanBotScope(req, String(req.params.botId ?? '').trim());
      if (manager && req.authUser) manager.assertBotOwnership(botId, req.authUser.id);
      const info = manager ? await manager.reconnectBot(botId) : (await getDefaultRuntime().reconnectBot(), getDefaultRuntime().getInfo());
      res.json(info);
    } catch (err) {
      sendRouteError(res, err, 400, 'Failed to reconnect bot.');
    }
  });

  router.post('/bots/network-recovered', async (_req: AuthenticatedRequest, res: Response) => {
    try {
      remoteTunnelClient?.onNetworkRecovered();
      if (manager) {
        const result = await manager.reconnectEnabledBots();
        runtimeIntelligence?.recordIncident({
          subsystem: 'WHATSAPP',
          cause: 'NETWORK_LOSS',
          message: `Pemulihan jaringan otomatis (${result.reconnectedIds.length} tersambung ulang).`,
          countTowardCrashLoop: false,
        });
        res.json({ ok: true, ...result });
        return;
      }
      const rt = getDefaultRuntime();
      const outcome =
        rt.getInfo().networkOnline === false
          ? await rt.notifyNetworkState({
              online: true,
              transport: 'ONLINE',
              reason: 'network_recovered_trigger',
            })
          : await rt.recoverAfterNetworkChange();
      res.json({
        ok: true,
        reconnectedIds: outcome === 'RECONNECTED' ? [rt.getBotId()] : [],
        healthyIds: outcome === 'HEALTHY' ? [rt.getBotId()] : [],
        skippedIds: outcome === 'SKIPPED' || outcome === 'OFFLINE_WAIT' ? [rt.getBotId()] : [],
      });
    } catch (err) {
      sendRouteError(res, err, 500, 'Failed to trigger network recovery reconnect.');
    }
  });

  router.post('/bot/recover-connection', async (req: AuthenticatedRequest, res: Response) => {
    try {
      const requestedBotId = typeof req.body?.botId === 'string' ? req.body.botId.trim() : '';
      const scopedBotId = assertLanBotScope(req, requestedBotId);
      remoteTunnelClient?.onNetworkRecovered();
      if (manager) {
        if (scopedBotId) {
          if (req.authUser) {
            manager.assertBotOwnership(scopedBotId, req.authUser.id);
          }
          const info = await manager.reconnectBot(scopedBotId);
          res.json({
            ok: true,
            reconnectedBots: [info.botId || scopedBotId],
            tunnelStatus:
              remoteControl?.getTunnelStatus({
                redactRelayUrl: Boolean(req.isRemoteClient),
              }) ?? null,
            message: `Penyambungan ulang untuk "${info.botId || scopedBotId}" dan tunnel remote selesai dipicu.`,
          });
          return;
        }
        const result = await manager.reconnectEnabledBots();
        res.json({
          ok: true,
          reconnectedBots: result.reconnectedIds,
          tunnelStatus:
            remoteControl?.getTunnelStatus({
              redactRelayUrl: Boolean(req.isRemoteClient),
            }) ?? null,
          message: `Pemulihan koneksi selesai (${result.reconnectedIds.length} reconnect, ${result.healthyIds.length} sehat).`,
        });
        return;
      }
      const rt = getDefaultRuntime();
      const outcome = await rt.recoverAfterNetworkChange();
      res.json({
        ok: true,
        reconnectedBots: outcome === 'RECONNECTED' ? [rt.getBotId()] : [],
        tunnelStatus:
          remoteControl?.getTunnelStatus({
            redactRelayUrl: Boolean(req.isRemoteClient),
          }) ?? null,
        message: `Status pemulihan WhatsApp: ${outcome}.`,
      });
    } catch (err) {
      sendRouteError(res, err, 400, 'Gagal memicu pemulihan koneksi WhatsApp & Remote.');
    }
  });

  router.post('/bots/network-state', async (req: AuthenticatedRequest, res: Response) => {
    try {
      const online = req.body?.online !== false;
      const transport =
        typeof req.body?.transport === 'string' && req.body.transport.trim()
          ? req.body.transport.trim().toUpperCase()
          : online
            ? 'ONLINE'
            : 'NONE';
      const reason =
        typeof req.body?.reason === 'string' && req.body.reason.trim()
          ? req.body.reason.trim().slice(0, 120)
          : online
            ? 'network_online'
            : 'network_offline';

      remoteTunnelClient?.onNetworkStateChange({ online, transport, reason });

      if (manager) {
        const result = await manager.notifyAllBotsNetworkState({
          online,
          transport,
          reason,
        });
        res.json({
          ok: true,
          ...result,
          tunnelStatus:
            remoteControl?.getTunnelStatus({
              redactRelayUrl: Boolean(req.isRemoteClient),
            }) ?? null,
        });
        return;
      }

      const rt = getDefaultRuntime();
      const outcome = await rt.notifyNetworkState({ online, transport, reason });
      res.json({
        ok: true,
        online,
        transport,
        reconnectedIds: outcome === 'RECONNECTED' ? [rt.getBotId()] : [],
        healthyIds: outcome === 'HEALTHY' ? [rt.getBotId()] : [],
        offlineWaitIds: outcome === 'OFFLINE_WAIT' ? [rt.getBotId()] : [],
        skippedIds: outcome === 'SKIPPED' ? [rt.getBotId()] : [],
        tunnelStatus:
          remoteControl?.getTunnelStatus({
            redactRelayUrl: Boolean(req.isRemoteClient),
          }) ?? null,
      });
    } catch (err) {
      sendRouteError(res, err, 500, 'Failed to apply device network state update.');
    }
  });

  router.post('/bots/:botId/qr/request', async (req: AuthenticatedRequest, res: Response) => {
    try {
      const botId = assertLanBotScope(req, String(req.params.botId ?? '').trim());
      if (manager && req.authUser) manager.assertBotOwnership(botId, req.authUser.id);
      const info = manager
        ? await manager.requestQrPairing(botId, false)
        : await getDefaultRuntime().requestQrPairing(false);
      res.json(info);
    } catch (err) {
      sendRouteError(res, err, 400, 'Failed to request QR.');
    }
  });

  router.post('/bots/:botId/qr/refresh', async (req: AuthenticatedRequest, res: Response) => {
    try {
      const botId = assertLanBotScope(req, String(req.params.botId ?? '').trim());
      if (manager && req.authUser) manager.assertBotOwnership(botId, req.authUser.id);
      const info = manager
        ? await manager.requestQrPairing(botId, true)
        : await getDefaultRuntime().requestQrPairing(true);
      res.json(info);
    } catch (err) {
      sendRouteError(res, err, 400, 'Failed to refresh QR.');
    }
  });

  router.post('/bots/:botId/pairing-code', async (req: AuthenticatedRequest, res: Response) => {
    try {
      const botId = assertLanBotScope(req, String(req.params.botId ?? '').trim());
      if (manager && req.authUser) manager.assertBotOwnership(botId, req.authUser.id);
      const phoneNumber = typeof req.body?.phoneNumber === 'string' ? req.body.phoneNumber : '';
      if (manager) {
        res.json(await manager.requestPairingCode(botId, phoneNumber));
        return;
      }
      const code = await getDefaultRuntime().requestPairingCode(phoneNumber);
      res.json({ code, info: getDefaultRuntime().getInfo() });
    } catch (err) {
      sendRouteError(res, err, 400, 'Failed to request pairing code.');
    }
  });

  router.delete('/bots/:botId/session', async (req: AuthenticatedRequest, res: Response) => {
    try {
      const botId = assertLanBotScope(req, String(req.params.botId ?? '').trim());
      if (manager && req.authUser) manager.assertBotOwnership(botId, req.authUser.id);
      const info = manager
        ? await manager.deleteBotSession(botId)
        : (await getDefaultRuntime().deleteSession(), getDefaultRuntime().getInfo());
      res.json(info);
    } catch (err) {
      sendRouteError(res, err, 400, 'Failed to delete session.');
    }
  });

  router.get('/bots/:botId/config', (req: AuthenticatedRequest, res: Response) => {
    try {
      const rt = resolveExplicitBotRuntime(req, String(req.params.botId ?? ''));
      res.json(rt.getConfig());
    } catch (err) {
      sendRouteError(res, err, 400, 'Failed to read bot config.');
    }
  });

  router.put('/bots/:botId/config', (req: AuthenticatedRequest, res: Response) => {
    try {
      const rt = resolveExplicitBotRuntime(req, String(req.params.botId ?? ''));
      const validated = validateConfigPatchInput(req.body);
      if (!validated.ok) {
        res.status(400).json({ error: validated.error });
        return;
      }
      const updated = rt.updateConfig(validated.patch);
      res.json(updated);
    } catch (err) {
      sendRouteError(res, err, 400, 'Failed to update bot config.');
    }
  });

  router.get('/bots/:botId/config/diagnostics', (req: AuthenticatedRequest, res: Response) => {
    try {
      const rt = resolveExplicitBotRuntime(req, String(req.params.botId ?? ''));
      res.json(rt.getConfigDiagnostics());
    } catch (err) {
      sendRouteError(res, err, 400, 'Failed to read config diagnostics.');
    }
  });

  router.get('/bot/info', (req: Request, res: Response) => {
    try {
      res.json(resolveRuntime(req).getInfo());
    } catch (err) {
      sendRouteError(res, err, 400, 'Failed to read bot info.');
    }
  });

  router.get('/bot/config', (req: Request, res: Response) => {
    try {
      res.json(resolveRuntime(req).getConfig());
    } catch (err) {
      sendRouteError(res, err, 400, 'Failed to read bot config.');
    }
  });

  router.put('/bot/config', (req: Request, res: Response) => {
    try {
      const rt = resolveRuntime(req);
      const validated = validateConfigPatchInput(req.body);
      if (!validated.ok) {
        res.status(400).json({ error: validated.error });
        return;
      }
      const updated = rt.updateConfig(validated.patch);
      res.json(updated);
    } catch (err) {
      sendRouteError(res, err, 400, 'Failed to update bot config.');
    }
  });

  router.get('/bot/config/diagnostics', (req: Request, res: Response) => {
    try {
      res.json(resolveRuntime(req).getConfigDiagnostics());
    } catch (err) {
      sendRouteError(res, err, 400, 'Failed to read config diagnostics.');
    }
  });

  router.get('/bot/privacy', (req: Request, res: Response) => {
    res.json(resolveRuntime(req).getPrivacyStatusSnapshot());
  });

  router.put('/bot/privacy', async (req: Request, res: Response) => {
    const body = (req.body ?? {}) as Partial<WhatsAppPrivacySettings>;
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      res.status(400).json({ error: 'Invalid WhatsApp privacy settings payload.' });
      return;
    }
    try {
      const snapshot = await resolveRuntime(req).updateAndApplyPrivacySettings(body);
      res.json(snapshot);
    } catch (err) {
      sendRouteError(res, err, 400, 'Gagal memperbarui pengaturan privasi WhatsApp.');
    }
  });

  router.post('/bot/privacy/sync', async (req: Request, res: Response) => {
    try {
      const snapshot = await resolveRuntime(req).syncPrivacyFromWhatsApp();
      res.json(snapshot);
    } catch (err) {
      sendRouteError(res, err, 400, 'Gagal menyinkronkan privasi dari server WhatsApp.');
    }
  });

  router.post('/bot/start', async (req: Request, res: Response) => {
    const rt = resolveRuntime(req);
    try {
      await rt.startBot();
      res.json(rt.getInfo());
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to start bot.' });
    }
  });

  router.post('/bot/qr/request', async (req: Request, res: Response) => {
    const rt = resolveRuntime(req);
    try {
      const info = await rt.requestQrPairing(false);
      res.json(info);
    } catch (err) {
      sendRouteError(res, err, 400, 'Failed to request QR.');
    }
  });

  router.post('/bot/qr/refresh', async (req: Request, res: Response) => {
    const rt = resolveRuntime(req);
    try {
      const info = await rt.requestQrPairing(true);
      res.json(info);
    } catch (err) {
      sendRouteError(res, err, 400, 'Failed to refresh QR.');
    }
  });

  router.post('/bot/pairing-code', async (req: Request, res: Response) => {
    const rt = resolveRuntime(req);
    const phoneNumber = typeof req.body?.phoneNumber === 'string' ? req.body.phoneNumber : '';
    try {
      const code = await rt.requestPairingCode(phoneNumber);
      res.json({ code, info: rt.getInfo() });
    } catch (err) {
      sendRouteError(res, err, 400, 'Failed to request pairing code.');
    }
  });

  router.post('/bot/stop', async (req: Request, res: Response) => {
    const rt = resolveRuntime(req);
    await rt.stopBot();
    res.json(rt.getInfo());
  });

  router.post('/bot/reconnect', async (req: Request, res: Response) => {
    const rt = resolveRuntime(req);
    try {
      await rt.reconnectBot();
      res.json(rt.getInfo());
    } catch (err) {
      sendRouteError(res, err, 400, 'Failed to reconnect bot.');
    }
  });

  router.delete('/bot/session', async (req: Request, res: Response) => {
    const rt = resolveRuntime(req);
    await rt.deleteSession();
    res.json(rt.getInfo());
  });

  router.get('/bot/contacts', (req: Request, res: Response) => {
    const rt = resolveRuntime(req);
    const wantsPaginated =
      req.query.paginated === '1' ||
      req.query.limit !== undefined ||
      req.query.offset !== undefined ||
      req.query.q !== undefined ||
      req.query.group !== undefined ||
      req.query.letter !== undefined;
    if (!wantsPaginated) {
      res.json(rt.getContacts());
      return;
    }
    const result = rt.queryContactsPaginated({
      limit: parseOptionalInt(req.query.limit),
      offset: parseOptionalInt(req.query.offset),
      q: parseQueryString(req.query.q, 120),
      group: (parseQueryString(req.query.group, 24).toUpperCase() || 'ALL') as ContactFilterGroup,
      letter: parseQueryString(req.query.letter, 4).toUpperCase(),
    });
    res.json(result);
  });

  router.post('/bot/contacts/sync', async (req: Request, res: Response) => {
    try {
      const list = await resolveRuntime(req).syncContacts();
      res.json(list);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to sync contacts.' });
    }
  });

  router.get('/bot/media', (req: Request, res: Response) => {
    const rt = resolveRuntime(req);
    const wantsPaginated =
      req.query.paginated === '1' ||
      req.query.limit !== undefined ||
      req.query.offset !== undefined ||
      req.query.q !== undefined ||
      req.query.kind !== undefined ||
      req.query.source !== undefined;
    if (!wantsPaginated) {
      res.json(rt.getCapturedMedia());
      return;
    }
    const result = rt.queryCapturedMediaPaginated({
      limit: parseOptionalInt(req.query.limit),
      offset: parseOptionalInt(req.query.offset),
      q: parseQueryString(req.query.q, 120),
      kind: (parseQueryString(req.query.kind, 24).toUpperCase() || 'ALL') as MediaFilterKind,
      source: (parseQueryString(req.query.source, 24).toUpperCase() || 'ALL') as MediaFilterSource,
    });
    res.json(result);
  });

  router.get('/bot/media/:id/thumb', async (req: Request, res: Response) => {
    const rt = resolveRuntime(req);
    const mediaId = String(req.params.id ?? '').trim();
    if (!isValidMediaId(mediaId)) {
      res.status(400).json({ error: 'Invalid media id.' });
      return;
    }
    const item = rt.getCapturedMediaById(mediaId);
    if (!item) {
      res.status(404).json({ error: 'Media item not found.' });
      return;
    }

    const downloadsBaseDir = rt.getDownloadsBaseDir();
    let absPath: string;
    try {
      absPath = resolveSafeSubpath(downloadsBaseDir, item.localRelativePath);
    } catch {
      res.status(403).json({ error: 'Invalid media path.' });
      return;
    }

    if (!fs.existsSync(absPath)) {
      res.status(404).json({ error: 'Media file no longer exists on disk.' });
      return;
    }

    let stat: fs.Stats;
    try {
      stat = fs.statSync(absPath);
    } catch {
      res.status(404).json({ error: 'Unable to read media metadata.' });
      return;
    }

    const rawWidth = parseOptionalInt(req.query.w);
    const width = rawWidth !== undefined ? Math.min(640, Math.max(120, rawWidth)) : 320;
    const itemKind = String(item.kind || '').toUpperCase();
    const cacheHash = crypto
      .createHash('sha1')
      .update(`${item.id}:${stat.size}:${Math.floor(stat.mtimeMs)}:${width}:${itemKind}`)
      .digest('hex');
    const etag = `"thumb-${cacheHash}"`;

    if (req.headers['if-none-match'] === etag) {
      res.status(304).end();
      return;
    }

    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, max-age=3600');
    res.setHeader('ETag', etag);

    if (itemKind === 'IMAGE' || itemKind === 'VIDEO') {
      const thumbPath = await getOrCreateFfmpegThumbnail({
        sourcePath: absPath,
        downloadsBaseDir,
        cacheKey: cacheHash,
        width,
        kind: itemKind,
      });
      if (thumbPath) {
        res.setHeader('Content-Type', 'image/jpeg');
        res.sendFile(thumbPath);
        return;
      }
    }

    if (itemKind === 'IMAGE') {
      const safeMime = /^image\/[a-z0-9.+-]+/i.test(item.mimeType)
        ? item.mimeType.split(';')[0]
        : 'image/jpeg';
      res.setHeader('Content-Type', safeMime);
      res.sendFile(absPath);
      return;
    }

    res.status(404).json({ error: 'Thumbnail unavailable for this media type.' });
  });

  router.get('/bot/media/:id/file', (req: Request, res: Response) => {
    const rt = resolveRuntime(req);
    const mediaId = String(req.params.id ?? '').trim();
    if (!isValidMediaId(mediaId)) {
      res.status(400).json({ error: 'Invalid media id.' });
      return;
    }
    const item = rt.getCapturedMediaById(mediaId);
    if (!item) {
      res.status(404).json({ error: 'Media item not found.' });
      return;
    }

    let absPath: string;
    try {
      absPath = resolveSafeSubpath(rt.getDownloadsBaseDir(), item.localRelativePath);
    } catch {
      res.status(403).json({ error: 'Invalid media path.' });
      return;
    }

    if (!fs.existsSync(absPath)) {
      res.status(404).json({ error: 'Media file no longer exists on disk.' });
      return;
    }

    const safeMime = /^(image|video|audio|application\/pdf)\/[a-z0-9.+-]+/i.test(item.mimeType)
      ? item.mimeType.split(';')[0]
      : /^application\/pdf$/i.test(item.mimeType.split(';')[0] ?? '')
        ? 'application/pdf'
        : 'application/octet-stream';
    const safeName = getSafeDownloadFilename(item.fileName, 'media.bin');
    const asDownload = req.query.download === '1';

    try {
      const stat = fs.statSync(absPath);
      const etag = `"media-${crypto
        .createHash('sha1')
        .update(`${item.id}:${stat.size}:${Math.floor(stat.mtimeMs)}:${asDownload ? 'dl' : 'in'}`)
        .digest('hex')}"`;
      res.setHeader('ETag', etag);
      if (!req.headers.range && req.headers['if-none-match'] === etag) {
        res.status(304).end();
        return;
      }
    } catch {
      // Proceed to sendFile if stat fails transiently.
    }

    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', asDownload ? 'private, no-cache' : 'private, max-age=300');
    res.setHeader('Content-Type', safeMime);
    res.setHeader(
      'Content-Disposition',
      `${asDownload ? 'attachment' : 'inline'}; filename="${safeName}"`
    );
    res.sendFile(absPath);
  });

  // --- Legacy & Scheduler / AutoResponder Plugin Snapshot ---
  router.get('/bot/plugins', (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json(resolveRuntime(req).getPlugins());
  });

  router.post('/bot/plugins/responder', (req: Request, res: Response) => {
    try {
      const body = req.body as
        | (Omit<ServerAutoResponderRule, 'id' | 'hitCount' | 'lastTriggeredAtMs'> & { id?: string })
        | undefined;
      if (!body || typeof body !== 'object') {
        res.status(400).json({ error: 'Invalid responder payload.' });
        return;
      }
      res.json(resolveRuntime(req).upsertAutoResponder(body));
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to save rule.' });
    }
  });

  router.delete('/bot/plugins/responder/:id', (req: Request, res: Response) => {
    const id = String(req.params.id ?? '').trim();
    res.json(resolveRuntime(req).deleteAutoResponder(id));
  });

  router.post('/bot/plugins/scheduler', (req: Request, res: Response) => {
    try {
      const body = req.body as
        | (Omit<ServerScheduledTask, 'id' | 'lastExecutedAtMs' | 'lastResultNote'> & {
            id?: string;
            mediaBase64?: string;
          })
        | undefined;
      if (!body || typeof body !== 'object') {
        res.status(400).json({ error: 'Invalid scheduled task payload.' });
        return;
      }
      res.json(resolveRuntime(req).upsertScheduledTask(body));
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to save task.' });
    }
  });

  router.post('/bot/plugins/scheduler/:id/pause', (req: Request, res: Response) => {
    try {
      const id = String(req.params.id ?? '').trim();
      const paused = Boolean(req.body?.paused);
      res.json(resolveRuntime(req).setScheduledTaskPaused(id, paused));
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to update task pause state.' });
    }
  });

  router.post('/bot/plugins/scheduler/:id/send-now', async (req: Request, res: Response) => {
    try {
      const id = String(req.params.id ?? '').trim();
      res.json(await resolveRuntime(req).sendScheduledTaskNow(id));
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to execute scheduled task.' });
    }
  });

  router.delete('/bot/plugins/scheduler/:id', (req: Request, res: Response) => {
    const id = String(req.params.id ?? '').trim();
    res.json(resolveRuntime(req).deleteScheduledTask(id));
  });

  // --- CUYARA Open Plugin Registry & Developer Center ---
  router.get('/bot/plugins/registry', (req: AuthenticatedRequest, res: Response) => {
    res.json(resolveRuntime(req).getPluginRegistry());
  });

  router.post('/bot/plugins/registry/reload', async (req: AuthenticatedRequest, res: Response) => {
    if (!requireAdmin(req, res)) return;
    try {
      res.json(await resolveRuntime(req).reloadPluginRegistry());
    } catch (err) {
      sendRouteError(res, err, 500, 'Failed to reload plugin registry.');
    }
  });

  router.post('/bot/plugins/registry/bulk', async (req: AuthenticatedRequest, res: Response) => {
    if (!requireAdmin(req, res)) return;
    try {
      const enabled = Boolean(req.body?.enabled);
      res.json(await resolveRuntime(req).bulkSetPluginsEnabled(enabled));
    } catch (err) {
      sendRouteError(res, err, 400, 'Failed bulk plugin update.');
    }
  });

  router.post('/bot/plugins/registry/:id/toggle', async (req: AuthenticatedRequest, res: Response) => {
    if (!requireAdmin(req, res)) return;
    try {
      const id = String(req.params.id ?? '').trim();
      const enabled = Boolean(req.body?.enabled);
      res.json(await resolveRuntime(req).setPluginEnabled(id, enabled));
    } catch (err) {
      sendRouteError(res, err, 400, 'Failed to toggle plugin.');
    }
  });

  router.post('/bot/plugins/registry/:id/approve', async (req: AuthenticatedRequest, res: Response) => {
    if (!requireAdmin(req, res)) return;
    try {
      const id = String(req.params.id ?? '').trim();
      const acceptUntrustedRisk = req.body?.acceptUntrustedRisk === true;
      if ((req.isLanClient || req.isRemoteClient) && acceptUntrustedRisk) {
        res.status(403).json({
          error:
            'Persetujuan risiko plugin tidak terpercaya hanya dapat dilakukan langsung di HP host Owner.',
          code: 'HOST_ONLY_UNTRUSTED_PLUGIN_APPROVAL',
        });
        return;
      }
      res.json(await resolveRuntime(req).approvePluginForOwner(id, { acceptUntrustedRisk }));
    } catch (err) {
      sendRouteError(res, err, 400, 'Failed to approve plugin.');
    }
  });

  router.post('/bot/plugins/registry/:id/revoke', async (req: AuthenticatedRequest, res: Response) => {
    if (!requireAdmin(req, res)) return;
    try {
      const id = String(req.params.id ?? '').trim();
      res.json(await resolveRuntime(req).revokePluginApproval(id));
    } catch (err) {
      sendRouteError(res, err, 400, 'Failed to revoke plugin approval.');
    }
  });

  router.put('/bot/plugins/registry/:id/config', async (req: AuthenticatedRequest, res: Response) => {
    if (!requireAdmin(req, res)) return;
    try {
      const id = String(req.params.id ?? '').trim();
      const cfg = (req.body?.config ?? req.body ?? {}) as Record<string, unknown>;
      if (!cfg || typeof cfg !== 'object' || Array.isArray(cfg)) {
        res.status(400).json({ error: 'Invalid plugin config object.' });
        return;
      }
      res.json(await resolveRuntime(req).updatePluginConfig(id, cfg));
    } catch (err) {
      sendRouteError(res, err, 400, 'Failed to update plugin config.');
    }
  });

  router.get('/bot/plugins/registry/:id/backups', (req: AuthenticatedRequest, res: Response) => {
    const id = String(req.params.id ?? '').trim();
    res.json({ backups: resolveRuntime(req).listPluginConfigBackups(id) });
  });

  router.post('/bot/plugins/registry/:id/backups', (req: AuthenticatedRequest, res: Response) => {
    if (!requireAdmin(req, res)) return;
    try {
      const id = String(req.params.id ?? '').trim();
      const reason = typeof req.body?.reason === 'string' && req.body.reason.trim()
        ? req.body.reason.trim()
        : 'Manual snapshot';
      const backup = resolveRuntime(req).createPluginConfigBackup(id, reason);
      res.json({ backup, snapshot: resolveRuntime(req).getPluginRegistry() });
    } catch (err) {
      sendRouteError(res, err, 400, 'Failed to create plugin config backup.');
    }
  });

  router.post('/bot/plugins/registry/:id/rollback', async (req: AuthenticatedRequest, res: Response) => {
    if (!requireAdmin(req, res)) return;
    try {
      const backupId = String(req.body?.backupId ?? '').trim();
      if (!backupId) {
        res.status(400).json({ error: 'backupId is required.' });
        return;
      }
      res.json(await resolveRuntime(req).rollbackPluginConfig(backupId));
    } catch (err) {
      sendRouteError(res, err, 400, 'Failed to rollback plugin config.');
    }
  });

  router.get('/bot/plugins/registry/:id/readme', (req: AuthenticatedRequest, res: Response) => {
    const id = String(req.params.id ?? '').trim();
    const readme = resolveRuntime(req).getPluginReadme(id);
    res.json({ id, readme });
  });

  router.post('/bot/plugins/custom/validate', async (req: AuthenticatedRequest, res: Response) => {
    if (!requireAdmin(req, res)) return;
    try {
      const body = req.body as {
        id?: string;
        code?: string;
        commands?: string[];
        allowLegacyCjs?: boolean;
      };
      const result = await resolveRuntime(req).validateCustomPlugin({
        id: body?.id,
        code: String(body?.code ?? ''),
        commands: Array.isArray(body?.commands) ? body.commands : [],
        allowLegacyCjs: body?.allowLegacyCjs,
      });
      res.json(result);
    } catch (err) {
      sendRouteError(res, err, 400, 'Validation failed.');
    }
  });

  router.get('/bot/plugins/custom/:id/source', (req: AuthenticatedRequest, res: Response) => {
    if (!requireAdmin(req, res)) return;
    try {
      const id = String(req.params.id ?? '').trim();
      res.json(resolveRuntime(req).getCustomPluginSource(id));
    } catch (err) {
      sendRouteError(res, err, 404, 'Plugin source not found.');
    }
  });

  router.post('/bot/plugins/custom', async (req: AuthenticatedRequest, res: Response) => {
    if (!requireAdmin(req, res)) return;
    if (req.isRemoteClient) {
      res.status(403).json({
        error: 'Instalasi plugin kustom hanya diizinkan langsung di HP host Owner, bukan melalui akses Remote internet.',
        code: 'HOST_ONLY_PLUGIN_INSTALL',
      });
      return;
    }
    try {
      const body = req.body as {
        id?: string;
        name?: string;
        version?: string;
        description?: string;
        commands?: string[];
        code?: string;
        config?: Record<string, unknown>;
        permissions?: string[];
        dependencies?: string[];
        acceptUntrustedRisk?: boolean;
      };
      if (!body || typeof body !== 'object' || !body.id || !body.name || !body.code) {
        res.status(400).json({ error: 'Fields id, name, and code are required.' });
        return;
      }
      res.json(
        await resolveRuntime(req).installCustomPlugin({
          id: body.id,
          name: body.name,
          version: body.version,
          description: body.description,
          commands: Array.isArray(body.commands) ? body.commands : [],
          code: body.code,
          config: body.config,
          permissions: Array.isArray(body.permissions) ? body.permissions : undefined,
          dependencies: Array.isArray(body.dependencies) ? body.dependencies : undefined,
          acceptUntrustedRisk: body.acceptUntrustedRisk === true,
        })
      );
    } catch (err) {
      sendRouteError(res, err, 400, 'Failed to install custom plugin.');
    }
  });

  router.delete('/bot/plugins/custom/:id', async (req: AuthenticatedRequest, res: Response) => {
    if (!requireAdmin(req, res)) return;
    if (req.isRemoteClient) {
      res.status(403).json({
        error: 'Penghapusan plugin kustom hanya diizinkan langsung di HP host Owner.',
        code: 'HOST_ONLY_PLUGIN_INSTALL',
      });
      return;
    }
    try {
      const id = String(req.params.id ?? '').trim();
      res.json(await resolveRuntime(req).removeCustomPlugin(id));
    } catch (err) {
      sendRouteError(res, err, 400, 'Failed to remove custom plugin.');
    }
  });

  // --- Priority Contacts & Forwarding Router ---
  router.get('/bot/priority', (req: Request, res: Response) => {
    try {
      res.json(resolveRuntime(req).getPriorityDirectory());
    } catch (err) {
      sendRouteError(res, err, 400, 'Gagal memuat daftar kontak prioritas.');
    }
  });

  router.put('/bot/priority', (req: Request, res: Response) => {
    try {
      const body = req.body as (Partial<PriorityContactEntry> & { phoneNumber?: string }) | undefined;
      if (!body || typeof body.phoneNumber !== 'string' || !body.phoneNumber.trim()) {
        res.status(400).json({ error: 'phoneNumber is required.' });
        return;
      }
      res.json(resolveRuntime(req).upsertPriorityContact({ ...body, phoneNumber: body.phoneNumber }));
    } catch (err) {
      sendRouteError(res, err, 400, 'Failed to save priority contact.');
    }
  });

  router.delete('/bot/priority/:phone', (req: Request, res: Response) => {
    try {
      const phone = String(req.params.phone ?? '').trim();
      res.json(resolveRuntime(req).removePriorityContact(phone));
    } catch (err) {
      sendRouteError(res, err, 400, 'Gagal menghapus kontak prioritas.');
    }
  });

  router.get('/bot/forwarding', (req: Request, res: Response) => {
    try {
      res.json(resolveRuntime(req).getForwardingSnapshot());
    } catch (err) {
      sendRouteError(res, err, 400, 'Gagal memuat konfigurasi forwarding.');
    }
  });

  router.put('/bot/forwarding/default', (req: Request, res: Response) => {
    try {
      const mode = String(req.body?.mode ?? '').toUpperCase() as ForwardTargetMode;
      const targetJid = typeof req.body?.targetJid === 'string' ? req.body.targetJid : '';
      if (mode !== 'OWNER' && mode !== 'NUMBER' && mode !== 'GROUP') {
        res.status(400).json({ error: 'Invalid forward target mode (OWNER | NUMBER | GROUP).' });
        return;
      }
      res.json(resolveRuntime(req).setDefaultForwardTarget(mode, targetJid));
    } catch (err) {
      sendRouteError(res, err, 400, 'Failed to update default target.');
    }
  });

  router.post('/bot/forwarding/rules', (req: Request, res: Response) => {
    try {
      const body = req.body as {
        id?: string;
        scope?: 'PLUGIN' | 'CONTACT' | 'CATEGORY';
        key?: string;
        mode?: ForwardTargetMode;
        targetJid?: string;
        extraTargets?: ForwardTargetEndpoint[];
        enabled?: boolean;
      };
      if (!body || !body.scope || !body.key || !body.mode) {
        res.status(400).json({ error: 'Fields scope, key, and mode are required.' });
        return;
      }
      res.json(
        resolveRuntime(req).upsertForwardingRule({
          id: body.id,
          scope: body.scope,
          key: body.key,
          mode: body.mode,
          targetJid: String(body.targetJid ?? ''),
          extraTargets: Array.isArray(body.extraTargets) ? body.extraTargets : undefined,
          enabled: body.enabled,
        })
      );
    } catch (err) {
      sendRouteError(res, err, 400, 'Failed to save forwarding rule.');
    }
  });

  router.delete('/bot/forwarding/rules/:id', (req: Request, res: Response) => {
    try {
      const id = String(req.params.id ?? '').trim();
      res.json(resolveRuntime(req).deleteForwardingRule(id));
    } catch (err) {
      sendRouteError(res, err, 400, 'Gagal menghapus aturan forwarding.');
    }
  });

  // --- Private Chat Forwarder (per-bot isolation) ---
  router.get('/bot/private-forwarder', (req: Request, res: Response) => {
    try {
      res.json(resolveRuntime(req).getPrivateForwarderSnapshot());
    } catch (err) {
      sendRouteError(res, err, 400, 'Gagal memuat Penerusan Chat Pribadi.');
    }
  });

  router.put('/bot/private-forwarder', (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as {
        enabled?: boolean;
        includeAllContacts?: boolean;
        includeCaption?: boolean;
        includeMetadata?: boolean;
        mediaFilter?: Partial<PrivateForwardMediaFilter>;
        excludedDigits?: string[];
      };
      res.json(
        resolveRuntime(req).updatePrivateForwarderSettings({
          enabled: typeof body.enabled === 'boolean' ? body.enabled : undefined,
          includeAllContacts:
            typeof body.includeAllContacts === 'boolean' ? body.includeAllContacts : undefined,
          includeCaption:
            typeof body.includeCaption === 'boolean' ? body.includeCaption : undefined,
          includeMetadata:
            typeof body.includeMetadata === 'boolean' ? body.includeMetadata : undefined,
          mediaFilter:
            body.mediaFilter && typeof body.mediaFilter === 'object' ? body.mediaFilter : undefined,
          excludedDigits: Array.isArray(body.excludedDigits) ? body.excludedDigits : undefined,
        })
      );
    } catch (err) {
      sendRouteError(res, err, 400, 'Gagal menyimpan pengaturan Penerusan Chat Pribadi.');
    }
  });

  router.post('/bot/private-forwarder/rules', (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as {
        id?: string;
        label?: string;
        groupLabel?: string;
        digits?: string;
        mode?: PrivateForwardContactRuleMode;
        enabled?: boolean;
        destinationIds?: string[];
      };
      const mode: PrivateForwardContactRuleMode =
        String(body.mode ?? '').toUpperCase() === 'EXCLUDE' ? 'EXCLUDE' : 'INCLUDE';
      res.json(
        resolveRuntime(req).upsertPrivateForwarderContactRule({
          id: typeof body.id === 'string' ? body.id : undefined,
          label: typeof body.label === 'string' ? body.label : undefined,
          groupLabel: typeof body.groupLabel === 'string' ? body.groupLabel : undefined,
          digits: typeof body.digits === 'string' ? body.digits : '',
          mode,
          enabled: typeof body.enabled === 'boolean' ? body.enabled : undefined,
          destinationIds: Array.isArray(body.destinationIds) ? body.destinationIds : undefined,
        })
      );
    } catch (err) {
      sendRouteError(res, err, 400, 'Gagal menyimpan aturan kontak Penerusan Chat Pribadi.');
    }
  });

  router.delete('/bot/private-forwarder/rules/:id', (req: Request, res: Response) => {
    try {
      const id = String(req.params.id ?? '').trim();
      res.json(resolveRuntime(req).deletePrivateForwarderContactRule(id));
    } catch (err) {
      sendRouteError(res, err, 400, 'Gagal menghapus aturan kontak Penerusan Chat Pribadi.');
    }
  });

  router.post('/bot/private-forwarder/destinations', (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as {
        id?: string;
        label?: string;
        mode?: ForwardTargetMode;
        targetJid?: string;
        enabled?: boolean;
      };
      const mode = String(body.mode ?? '').toUpperCase() as ForwardTargetMode;
      if (mode !== 'OWNER' && mode !== 'NUMBER' && mode !== 'GROUP') {
        res.status(400).json({ error: 'Mode tujuan harus OWNER, NUMBER, atau GROUP.' });
        return;
      }
      res.json(
        resolveRuntime(req).upsertPrivateForwarderDestination({
          id: typeof body.id === 'string' ? body.id : undefined,
          label: typeof body.label === 'string' ? body.label : undefined,
          mode,
          targetJid: typeof body.targetJid === 'string' ? body.targetJid : '',
          enabled: typeof body.enabled === 'boolean' ? body.enabled : undefined,
        })
      );
    } catch (err) {
      sendRouteError(res, err, 400, 'Gagal menyimpan tujuan Penerusan Chat Pribadi.');
    }
  });

  router.delete('/bot/private-forwarder/destinations/:id', (req: Request, res: Response) => {
    try {
      const id = String(req.params.id ?? '').trim();
      res.json(resolveRuntime(req).deletePrivateForwarderDestination(id));
    } catch (err) {
      sendRouteError(res, err, 400, 'Gagal menghapus tujuan Penerusan Chat Pribadi.');
    }
  });

  router.post('/bot/private-forwarder/destinations/:id/test', async (req: Request, res: Response) => {
    try {
      const id = String(req.params.id ?? '').trim();
      const result = await resolveRuntime(req).testPrivateForwarderDestination(id);
      res.json(result);
    } catch (err) {
      sendRouteError(res, err, 400, 'Uji koneksi tujuan gagal.');
    }
  });

  router.delete('/bot/private-forwarder/logs', (req: Request, res: Response) => {
    try {
      res.json(resolveRuntime(req).clearPrivateForwarderLogs());
    } catch (err) {
      sendRouteError(res, err, 400, 'Gagal menghapus log Penerusan Chat Pribadi.');
    }
  });

  // --- Studio / Private Inbox (strictly local & read-only; NEVER calls readMessages) ---
  router.get('/bot/studio/conversations', (req: Request, res: Response) => {
    try {
      const category = String(req.query.category ?? 'ALL').toUpperCase() as StudioFilterCategory;
      const search = typeof req.query.search === 'string' ? req.query.search : '';
      const limit = Number(req.query.limit ?? 100);
      res.json(
        resolveRuntime(req).getStudioConversations({
          category,
          search,
          limit: Number.isFinite(limit) ? limit : 100,
        })
      );
    } catch (err) {
      sendRouteError(res, err, 400, 'Gagal memuat percakapan Studio.');
    }
  });

  router.get('/bot/studio/conversations/:chatId/messages', (req: Request, res: Response) => {
    try {
      const chatId = String(req.params.chatId ?? '').trim();
      const limit = Number(req.query.limit ?? 80);
      const beforeRaw = req.query.before;
      const beforeTimestampMs =
        beforeRaw !== undefined && beforeRaw !== '' && Number.isFinite(Number(beforeRaw))
          ? Number(beforeRaw)
          : undefined;
      const beforeArchivedRaw = req.query.beforeArchivedAtMs;
      const beforeArchivedAtMs =
        beforeArchivedRaw !== undefined &&
        beforeArchivedRaw !== '' &&
        Number.isFinite(Number(beforeArchivedRaw))
          ? Number(beforeArchivedRaw)
          : undefined;
      const beforeMessageId =
        typeof req.query.beforeMessageId === 'string' && req.query.beforeMessageId.trim()
          ? req.query.beforeMessageId.trim()
          : undefined;
      res.json(
        resolveRuntime(req).getStudioMessages(chatId, {
          limit: Number.isFinite(limit) ? limit : 80,
          beforeTimestampMs,
          beforeArchivedAtMs,
          beforeMessageId,
        })
      );
    } catch (err) {
      sendRouteError(res, err, 400, 'Gagal memuat pesan Studio.');
    }
  });

  router.post('/bot/studio/conversations/:chatId/open', (req: Request, res: Response) => {
    try {
      const chatId = String(req.params.chatId ?? '').trim();
      res.json(resolveRuntime(req).openStudioConversation(chatId));
    } catch (err) {
      sendRouteError(res, err, 400, 'Gagal memperbarui status buka percakapan Studio.');
    }
  });

  router.patch('/bot/studio/conversations/:chatId/archive', (req: Request, res: Response) => {
    try {
      const chatId = String(req.params.chatId ?? '').trim();
      const body = (req.body ?? {}) as { archived?: boolean };
      const summary = resolveRuntime(req).setStudioConversationArchived(chatId, Boolean(body.archived));
      if (!summary) {
        res.status(404).json({ error: 'Percakapan tidak ditemukan di arsip Studio.' });
        return;
      }
      res.json({ conversation: summary });
    } catch (err) {
      sendRouteError(res, err, 400, 'Gagal memperbarui arsip percakapan.');
    }
  });

  router.delete('/bot/studio/conversations/:chatId', (req: Request, res: Response) => {
    try {
      const chatId = String(req.params.chatId ?? '').trim();
      const deleteMedia = req.query.deleteMedia === '1';
      const deleted = resolveRuntime(req).deleteStudioConversation(chatId, { deleteMedia });
      if (!deleted) {
        res.status(404).json({ error: 'Percakapan tidak ditemukan di arsip Studio.' });
        return;
      }
      res.json({ ok: true, chatId });
    } catch (err) {
      sendRouteError(res, err, 400, 'Gagal menghapus percakapan Studio.');
    }
  });

  router.put('/bot/studio/retention', (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as Partial<StudioRetentionPolicy>;
      const updated = resolveRuntime(req).updateStudioRetention({
        maxMessagesPerChat:
          typeof body.maxMessagesPerChat === 'number' ? body.maxMessagesPerChat : undefined,
        maxConversations:
          typeof body.maxConversations === 'number' ? body.maxConversations : undefined,
        maxAgeDays: typeof body.maxAgeDays === 'number' ? body.maxAgeDays : undefined,
      });
      res.json({ retention: updated });
    } catch (err) {
      sendRouteError(res, err, 400, 'Gagal menyimpan kebijakan retensi Studio.');
    }
  });

  router.put('/bot/studio/media-settings', (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as Partial<StudioMediaArchiveSettings>;
      const runtime = resolveRuntime(req);
      const updated = runtime.updateStudioMediaSettings({
        autoDownloadMedia:
          typeof body.autoDownloadMedia === 'boolean' ? body.autoDownloadMedia : undefined,
        maxMediaFileSizeMb:
          typeof body.maxMediaFileSizeMb === 'number' ? body.maxMediaFileSizeMb : undefined,
        maxMediaStorageMb:
          typeof body.maxMediaStorageMb === 'number' ? body.maxMediaStorageMb : undefined,
        allowedMediaKinds: Array.isArray(body.allowedMediaKinds) ? body.allowedMediaKinds : undefined,
      });
      res.json({ mediaSettings: updated, mediaStats: runtime.getStudioMediaStorageStats() });
    } catch (err) {
      sendRouteError(res, err, 400, 'Gagal menyimpan pengaturan media Studio.');
    }
  });

  router.get('/bot/studio/storage/cleanup-preview', (req: Request, res: Response) => {
    try {
      const stats = resolveRuntime(req).getStudioMediaStorageStats();
      res.json({ mediaStats: stats, cleanupPreview: stats.cleanupPreview });
    } catch (err) {
      sendRouteError(res, err, 400, 'Gagal memuat pratinjau penyimpanan media Studio.');
    }
  });

  router.post('/bot/studio/storage/warning/dismiss', (req: Request, res: Response) => {
    try {
      const mediaStats = resolveRuntime(req).dismissStudioStorageWarning();
      res.json({ ok: true, mediaStats });
    } catch (err) {
      sendRouteError(res, err, 400, 'Gagal menutup peringatan penyimpanan media Studio.');
    }
  });

  router.post('/bot/studio/storage/cleanup/approve', (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as { recordIds?: unknown; confirmed?: unknown };
      if (body.confirmed !== true) {
        res.status(400).json({
          error: 'Persetujuan eksplisit pengguna diperlukan sebelum menghapus file media Studio.',
        });
        return;
      }
      let recordIds: string[] | undefined;
      if (body.recordIds !== undefined) {
        if (!Array.isArray(body.recordIds) || body.recordIds.length === 0) {
          res.status(400).json({ error: 'Pilih minimal satu file media untuk dibersihkan.' });
          return;
        }
        recordIds = [];
        for (const rawId of body.recordIds) {
          const id = String(rawId ?? '').trim();
          if (!id || id.includes('..') || id.includes('/') || id.includes('\\')) {
            res.status(400).json({ error: 'Invalid studio media record id.' });
            return;
          }
          recordIds.push(id);
        }
      }
      const result = resolveRuntime(req).approveStudioMediaCleanup({ recordIds });
      if (!result.ok) {
        res.status(result.code === 'CLEANUP_IN_PROGRESS' ? 409 : 400).json({ error: result.error });
        return;
      }
      res.json(result);
    } catch (err) {
      sendRouteError(res, err, 400, 'Gagal membersihkan media Studio yang disetujui.');
    }
  });

  router.post('/bot/studio/media/:recordId/retry', (req: Request, res: Response) => {
    try {
      const recordId = String(req.params.recordId ?? '').trim();
      if (!recordId || recordId.includes('..') || recordId.includes('/') || recordId.includes('\\')) {
        res.status(400).json({ error: 'Invalid studio media record id.' });
        return;
      }
      const result = resolveRuntime(req).retryStudioMediaDownload(recordId);
      if (!result.ok && result.status === 'NOT_FOUND') {
        res.status(404).json(result);
        return;
      }
      res.status(result.ok ? 200 : 409).json(result);
    } catch (err) {
      sendRouteError(res, err, 400, 'Gagal mengulang unduhan media Studio.');
    }
  });

  router.delete('/bot/studio/archive', (req: Request, res: Response) => {
    try {
      const deleteMedia = req.query.deleteMedia === '1';
      res.json(resolveRuntime(req).clearStudioArchive({ deleteMedia }));
    } catch (err) {
      sendRouteError(res, err, 400, 'Gagal membersihkan arsip Studio.');
    }
  });

  router.get('/bot/studio/media/:recordId/file', (req: Request, res: Response) => {
    try {
      const recordId = String(req.params.recordId ?? '').trim();
      if (!recordId || recordId.includes('..') || recordId.includes('/') || recordId.includes('\\')) {
        res.status(400).json({ error: 'Invalid studio media record id.' });
        return;
      }
      const resolved = resolveRuntime(req).resolveStudioMediaFile(recordId);
      if (!resolved) {
        res.status(404).json({ error: 'Media tidak tersedia di penyimpanan lokal.' });
        return;
      }
      const asDownload =
        req.query.download === '1' ||
        /^(application\/(json|zip|x-zip-compressed|octet-stream)|text\/plain)/i.test(resolved.mimeType);
      const safeName = getSafeDownloadFilename(resolved.fileName, 'media.bin');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', asDownload ? 'private, no-cache' : 'private, max-age=300');
      res.setHeader('Content-Type', resolved.mimeType);
      if (resolved.sha256) {
        res.setHeader('ETag', `"${resolved.sha256}"`);
      }
      res.setHeader(
        'Content-Disposition',
        `${asDownload ? 'attachment' : 'inline'}; filename="${safeName}"`
      );
      res.sendFile(resolved.absPath);
    } catch (err) {
      sendRouteError(res, err, 400, 'Gagal memuat file media Studio.');
    }
  });

  // --- Personal Reminder & To-Do (per-bot isolation, offline, no Gemini key needed) ---
  router.get('/bot/personal-reminders', (req: Request, res: Response) => {
    res.json(resolveRuntime(req).getPersonalReminderTodoManager().getSnapshot());
  });

  router.put('/bot/personal-reminders/settings', (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as {
        ownerNotificationJid?: string;
        defaultChannel?: PersonalReminderChannel;
        timeZone?: string;
      };
      res.json(
        resolveRuntime(req)
          .getPersonalReminderTodoManager()
          .updateSettings({
            ownerNotificationJid:
              typeof body.ownerNotificationJid === 'string'
                ? body.ownerNotificationJid
                : undefined,
            defaultChannel: body.defaultChannel,
            timeZone: typeof body.timeZone === 'string' ? body.timeZone : undefined,
          })
      );
    } catch (err) {
      sendRouteError(res, err, 400, 'Gagal memperbarui pengaturan Personal Reminder & To-Do.');
    }
  });

  router.post('/bot/personal-reminders/reminders', (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as {
        id?: string;
        title?: string;
        message?: string;
        scheduleDateYmd?: string;
        scheduleTimeHhMm?: string;
        nextTriggerAtMs?: number;
        repeat?: PersonalReminderRepeat;
        timeZone?: string;
        channel?: PersonalReminderChannel;
        targetJid?: string;
        snoozeMinutesDefault?: number;
      };
      const mgr = resolveRuntime(req).getPersonalReminderTodoManager();
      const item = mgr.upsertReminder({
        id: typeof body.id === 'string' ? body.id : undefined,
        title: typeof body.title === 'string' ? body.title : undefined,
        message: typeof body.message === 'string' ? body.message : '',
        scheduleDateYmd: typeof body.scheduleDateYmd === 'string' ? body.scheduleDateYmd : undefined,
        scheduleTimeHhMm: typeof body.scheduleTimeHhMm === 'string' ? body.scheduleTimeHhMm : undefined,
        nextTriggerAtMs: typeof body.nextTriggerAtMs === 'number' ? body.nextTriggerAtMs : undefined,
        repeat: body.repeat,
        timeZone: typeof body.timeZone === 'string' ? body.timeZone : undefined,
        channel: body.channel,
        targetJid: typeof body.targetJid === 'string' ? body.targetJid : undefined,
        snoozeMinutesDefault:
          typeof body.snoozeMinutesDefault === 'number' ? body.snoozeMinutesDefault : undefined,
        source: 'DASHBOARD',
      });
      res.json({ item, snapshot: mgr.getSnapshot() });
    } catch (err) {
      sendRouteError(res, err, 400, 'Gagal menyimpan pengingat pribadi.');
    }
  });

  router.post('/bot/personal-reminders/reminders/:id/snooze', (req: Request, res: Response) => {
    try {
      const id = String(req.params.id ?? '').trim();
      const body = (req.body ?? {}) as { minutes?: number };
      const mgr = resolveRuntime(req).getPersonalReminderTodoManager();
      const item = mgr.snoozeReminder(id, typeof body.minutes === 'number' ? body.minutes : undefined);
      res.json({ item, snapshot: mgr.getSnapshot() });
    } catch (err) {
      sendRouteError(res, err, 400, 'Gagal menunda (snooze) pengingat.');
    }
  });

  router.post('/bot/personal-reminders/reminders/:id/complete', (req: Request, res: Response) => {
    try {
      const id = String(req.params.id ?? '').trim();
      const mgr = resolveRuntime(req).getPersonalReminderTodoManager();
      const item = mgr.completeReminder(id);
      res.json({ item, snapshot: mgr.getSnapshot() });
    } catch (err) {
      sendRouteError(res, err, 400, 'Gagal menyelesaikan pengingat.');
    }
  });

  router.post('/bot/personal-reminders/reminders/:id/reactivate', (req: Request, res: Response) => {
    try {
      const id = String(req.params.id ?? '').trim();
      const mgr = resolveRuntime(req).getPersonalReminderTodoManager();
      const item = mgr.reactivateReminder(id);
      res.json({ item, snapshot: mgr.getSnapshot() });
    } catch (err) {
      sendRouteError(res, err, 400, 'Gagal mengaktifkan kembali pengingat.');
    }
  });

  router.delete('/bot/personal-reminders/reminders/:id', (req: Request, res: Response) => {
    const id = String(req.params.id ?? '').trim();
    const mgr = resolveRuntime(req).getPersonalReminderTodoManager();
    const deleted = mgr.deleteReminder(id);
    res.json({ deleted, snapshot: mgr.getSnapshot() });
  });

  router.delete('/bot/personal-reminders/logs', (req: Request, res: Response) => {
    res.json(resolveRuntime(req).getPersonalReminderTodoManager().clearLogs());
  });

  router.post('/bot/personal-reminders/todos', (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as {
        id?: string;
        title?: string;
        notes?: string;
        priority?: PersonalTodoPriority;
        dueDateYmd?: string;
        dueTimeHhMm?: string;
        completed?: boolean;
      };
      const mgr = resolveRuntime(req).getPersonalReminderTodoManager();
      const item = mgr.upsertTodo({
        id: typeof body.id === 'string' ? body.id : undefined,
        title: typeof body.title === 'string' ? body.title : '',
        notes: typeof body.notes === 'string' ? body.notes : undefined,
        priority: body.priority,
        dueDateYmd: typeof body.dueDateYmd === 'string' ? body.dueDateYmd : undefined,
        dueTimeHhMm: typeof body.dueTimeHhMm === 'string' ? body.dueTimeHhMm : undefined,
        completed: typeof body.completed === 'boolean' ? body.completed : undefined,
        source: 'DASHBOARD',
      });
      res.json({ item, snapshot: mgr.getSnapshot() });
    } catch (err) {
      sendRouteError(res, err, 400, 'Gagal menyimpan To-Do pribadi.');
    }
  });

  router.post('/bot/personal-reminders/todos/:id/toggle', (req: Request, res: Response) => {
    try {
      const id = String(req.params.id ?? '').trim();
      const body = (req.body ?? {}) as { completed?: boolean };
      const mgr = resolveRuntime(req).getPersonalReminderTodoManager();
      const item = mgr.toggleTodo(
        id,
        typeof body.completed === 'boolean' ? body.completed : undefined
      );
      res.json({ item, snapshot: mgr.getSnapshot() });
    } catch (err) {
      sendRouteError(res, err, 400, 'Gagal mengubah status To-Do.');
    }
  });

  router.delete('/bot/personal-reminders/todos/:id', (req: Request, res: Response) => {
    const id = String(req.params.id ?? '').trim();
    const mgr = resolveRuntime(req).getPersonalReminderTodoManager();
    const deleted = mgr.deleteTodo(id);
    res.json({ deleted, snapshot: mgr.getSnapshot() });
  });

  router.post('/bot/personal-reminders/todos/clear-completed', (req: Request, res: Response) => {
    const mgr = resolveRuntime(req).getPersonalReminderTodoManager();
    const cleared = mgr.clearCompletedTodos();
    res.json({ cleared, snapshot: mgr.getSnapshot() });
  });

  // --- Personal Vault / Save Anything (local-only per-bot isolation) ---
  router.get('/bot/vault', (req: Request, res: Response) => {
    const q = typeof req.query.q === 'string' ? req.query.q : undefined;
    const itemType =
      typeof req.query.itemType === 'string'
        ? (req.query.itemType as PersonalVaultItemType | 'ALL')
        : undefined;
    const category = typeof req.query.category === 'string' ? req.query.category : undefined;
    const tag = typeof req.query.tag === 'string' ? req.query.tag : undefined;
    const sender = typeof req.query.sender === 'string' ? req.query.sender : undefined;
    const favoriteOnly = req.query.favoriteOnly === '1' || req.query.favoriteOnly === 'true';
    const dateFromYmd = typeof req.query.dateFromYmd === 'string' ? req.query.dateFromYmd : undefined;
    const dateToYmd = typeof req.query.dateToYmd === 'string' ? req.query.dateToYmd : undefined;

    res.json(
      resolveRuntime(req).getPersonalVaultManager().getSnapshot({
        q,
        itemType,
        category,
        tag,
        sender,
        favoriteOnly,
        dateFromYmd,
        dateToYmd,
      })
    );
  });

  router.post('/bot/vault/items', (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as {
        itemType?: PersonalVaultItemType;
        title?: string;
        textContent?: string;
        note?: string;
        category?: string;
        tags?: string[];
        favorite?: boolean;
        mediaBase64?: string;
        mimeType?: string;
        fileName?: string;
      };
      let mediaBuffer: Buffer | undefined;
      if (typeof body.mediaBase64 === 'string' && body.mediaBase64.trim()) {
        const cleaned = body.mediaBase64.includes(',')
          ? body.mediaBase64.split(',').slice(1).join(',')
          : body.mediaBase64;
        mediaBuffer = Buffer.from(cleaned.trim(), 'base64');
      }
      const mgr = resolveRuntime(req).getPersonalVaultManager();
      const item = mgr.saveManualItem({
        itemType: body.itemType,
        title: typeof body.title === 'string' ? body.title : undefined,
        textContent: typeof body.textContent === 'string' ? body.textContent : undefined,
        note: typeof body.note === 'string' ? body.note : undefined,
        category: typeof body.category === 'string' ? body.category : undefined,
        tags: Array.isArray(body.tags) ? body.tags : undefined,
        favorite: typeof body.favorite === 'boolean' ? body.favorite : undefined,
        mediaBuffer,
        mimeType: typeof body.mimeType === 'string' ? body.mimeType : undefined,
        fileName: typeof body.fileName === 'string' ? body.fileName : undefined,
      });
      res.json({ item, snapshot: mgr.getSnapshot() });
    } catch (err) {
      sendRouteError(res, err, 400, 'Gagal menyimpan item ke Personal Vault.');
    }
  });

  router.put('/bot/vault/items/:id', (req: Request, res: Response) => {
    try {
      const id = String(req.params.id ?? '').trim();
      const body = (req.body ?? {}) as {
        title?: string;
        note?: string;
        category?: string;
        tags?: string[];
        favorite?: boolean;
      };
      const mgr = resolveRuntime(req).getPersonalVaultManager();
      const item = mgr.updateItem(id, {
        title: typeof body.title === 'string' ? body.title : undefined,
        note: typeof body.note === 'string' ? body.note : undefined,
        category: typeof body.category === 'string' ? body.category : undefined,
        tags: Array.isArray(body.tags) ? body.tags : undefined,
        favorite: typeof body.favorite === 'boolean' ? body.favorite : undefined,
      });
      res.json({ item, snapshot: mgr.getSnapshot() });
    } catch (err) {
      sendRouteError(res, err, 400, 'Gagal memperbarui item Personal Vault.');
    }
  });

  router.get('/bot/vault/items/:id/file', (req: Request, res: Response) => {
    const id = String(req.params.id ?? '').trim();
    if (!isValidMediaId(id)) {
      res.status(400).json({ error: 'ID item Vault tidak valid.' });
      return;
    }
    const found = resolveRuntime(req).getPersonalVaultManager().resolveMediaFilePath(id);
    if (!found) {
      res.status(404).json({ error: 'File media item Vault tidak ditemukan.' });
      return;
    }
    const mime = found.item.media?.mimeType || 'application/octet-stream';
    const safeMime = /^(image|video|audio|application\/pdf|text\/plain)\/[a-z0-9.+-]+/i.test(mime)
      ? mime.split(';')[0]
      : mime.split(';')[0] === 'application/pdf'
        ? 'application/pdf'
        : 'application/octet-stream';
    const safeName = getSafeDownloadFilename(found.item.media?.fileName || 'vault_item', 'vault_item.bin');
    const isDownload = req.query.download === '1';
    res.setHeader('Content-Type', safeMime);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader(
      'Content-Disposition',
      `${isDownload ? 'attachment' : 'inline'}; filename="${safeName}"`
    );
    res.sendFile(found.filePath);
  });

  router.get('/bot/vault/export', (req: Request, res: Response) => {
    const archive = resolveRuntime(req).getPersonalVaultManager().exportArchive();
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="cuyara-personal-vault-${archive.botId}.json"`
    );
    res.send(JSON.stringify(archive, null, 2));
  });

  router.delete('/bot/vault/items/:id', (req: Request, res: Response) => {
    const id = String(req.params.id ?? '').trim();
    const mgr = resolveRuntime(req).getPersonalVaultManager();
    const deleted = mgr.deleteItem(id);
    res.json({ deleted, snapshot: mgr.getSnapshot() });
  });

  router.post('/bot/vault/clear', (req: Request, res: Response) => {
    const mgr = resolveRuntime(req).getPersonalVaultManager();
    const result = mgr.clearAll();
    res.json({ ...result, snapshot: mgr.getSnapshot() });
  });

  // --- Automation Studio ---
  router.get('/bot/workflows', (req: Request, res: Response) => {
    res.json(resolveRuntime(req).getAutomationSnapshot());
  });

  router.post('/bot/workflows', (req: Request, res: Response) => {
    try {
      const body = req.body as
        | (Omit<
            AutomationWorkflow,
            'id' | 'executionCount' | 'lastExecutedAtMs' | 'lastError' | 'createdAtMs' | 'updatedAtMs'
          > & { id?: string })
        | undefined;
      if (!body || typeof body !== 'object' || !body.name || !body.trigger) {
        res.status(400).json({ error: 'Workflow name and trigger are required.' });
        return;
      }
      res.json(resolveRuntime(req).upsertAutomationWorkflow(body));
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to save workflow.' });
    }
  });

  router.post('/bot/workflows/:id/duplicate', (req: Request, res: Response) => {
    try {
      const id = String(req.params.id ?? '').trim();
      res.json(resolveRuntime(req).duplicateAutomationWorkflow(id));
    } catch (err) {
      res.status(404).json({ error: err instanceof Error ? err.message : 'Workflow not found.' });
    }
  });

  router.delete('/bot/workflows/:id', (req: Request, res: Response) => {
    const id = String(req.params.id ?? '').trim();
    res.json(resolveRuntime(req).deleteAutomationWorkflow(id));
  });

  router.get('/bot/workflows/export', (req: Request, res: Response) => {
    res.json(resolveRuntime(req).exportAutomationWorkflows());
  });

  router.post('/bot/workflows/import', (req: Request, res: Response) => {
    try {
      const mode = req.body?.mode === 'REPLACE' ? 'REPLACE' : 'MERGE';
      const payload = req.body?.workflows !== undefined ? req.body : req.body?.payload ?? req.body;
      res.json(resolveRuntime(req).importAutomationWorkflows(payload, mode));
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to import workflows.' });
    }
  });

  router.post('/bot/workflows/:id/test', async (req: Request, res: Response) => {
    try {
      const id = String(req.params.id ?? '').trim();
      const sampleCtx = (req.body ?? {}) as {
        senderDigits?: string;
        senderName?: string;
        messageText?: string;
        isPriority?: boolean;
      };
      res.json(await resolveRuntime(req).testAutomationWorkflow(id, sampleCtx));
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed workflow test.' });
    }
  });

  // --- QR & PDF Maker ---
  router.get('/bot/qr', (req: Request, res: Response) => {
    res.json(resolveRuntime(req).getQrPdfSnapshot().qrRecords);
  });

  router.post('/bot/qr/generate', async (req: Request, res: Response) => {
    try {
      const body = req.body as {
        content?: string;
        widthPx?: number;
        fgColor?: string;
        bgColor?: string;
        format?: 'png' | 'jpeg';
        logoBase64?: string;
      };
      if (!body?.content || typeof body.content !== 'string') {
        res.status(400).json({ error: 'QR content string is required.' });
        return;
      }
      const record = await resolveRuntime(req).generateQrFromText({
        content: body.content,
        widthPx: body.widthPx,
        fgColor: body.fgColor,
        bgColor: body.bgColor,
        format: body.format,
        logoBase64: body.logoBase64,
      });
      res.json(record);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to generate QR.' });
    }
  });

  router.get('/bot/qr/hosting-settings', (req: AuthenticatedRequest, res: Response) => {
    const settings = resolveRuntime(req).getQrHostingSettings();
    const isRestrictedClient = Boolean(req.isLanClient || req.isRemoteClient);
    const lockedLabel = req.isRemoteClient
      ? 'Tersimpan di HP host (terkunci di Remote)'
      : 'Tersimpan di HP host (terkunci di LAN)';
    if (isRestrictedClient) {
      res.json({
        ...settings,
        maskedApiKey: settings.hasApiKey ? lockedLabel : '',
        lanRestricted: true,
      });
      return;
    }
    res.json(settings);
  });

  router.put('/bot/qr/hosting-settings', async (req: AuthenticatedRequest, res: Response) => {
    try {
      const body = req.body as {
        provider?: ImageHostingProviderId;
        uploadUrl?: string;
        fieldName?: string;
        authHeaderName?: string;
        apiKey?: string;
        timeoutMs?: number;
        maxRetries?: number;
        maxFileSizeBytes?: number;
        dedupTtlMs?: number;
      };
      const isRestrictedClient = Boolean(req.isLanClient || req.isRemoteClient);
      if (isRestrictedClient && typeof body?.apiKey === 'string' && body.apiKey.trim().length > 0) {
        res.status(403).json({
          error:
            'Pengelolaan API Key Image Hosting hanya diizinkan langsung dari perangkat host Owner, bukan dari perangkat LAN/Remote.',
          code: 'LAN_KEY_ACCESS_BLOCKED',
        });
        return;
      }
      const updated = await resolveRuntime(req).updateQrHostingSettings({
        provider: body?.provider,
        uploadUrl: body?.uploadUrl,
        fieldName: body?.fieldName,
        authHeaderName: body?.authHeaderName,
        apiKey: body?.apiKey,
        timeoutMs: body?.timeoutMs,
        maxRetries: body?.maxRetries,
        maxFileSizeBytes: body?.maxFileSizeBytes,
        dedupTtlMs: body?.dedupTtlMs,
      });
      if (isRestrictedClient) {
        const lockedLabel = req.isRemoteClient
          ? 'Tersimpan di HP host (terkunci di Remote)'
          : 'Tersimpan di HP host (terkunci di LAN)';
        res.json({
          ...updated,
          maskedApiKey: updated.hasApiKey ? lockedLabel : '',
          lanRestricted: true,
        });
        return;
      }
      res.json(updated);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Gagal memperbarui konfigurasi image hosting.',
      });
    }
  });

  router.delete('/bot/qr/hosting-settings/key', (req: AuthenticatedRequest, res: Response) => {
    if (req.isLanClient || req.isRemoteClient) {
      res.status(403).json({
        error:
          'Penghapusan API Key Image Hosting hanya diizinkan langsung dari perangkat host Owner, bukan dari perangkat LAN/Remote.',
        code: 'LAN_KEY_ACCESS_BLOCKED',
      });
      return;
    }
    res.json(resolveRuntime(req).deleteQrHostingKey());
  });

  router.post('/bot/qr/hosting-cache/clear', (req: AuthenticatedRequest, res: Response) => {
    const runtime = resolveRuntime(req);
    const cleared = runtime.clearQrHostingCache();
    const settings = runtime.getQrHostingSettings();
    const isRestrictedClient = Boolean(req.isLanClient || req.isRemoteClient);
    const lockedLabel = req.isRemoteClient
      ? 'Tersimpan di HP host (terkunci di Remote)'
      : 'Tersimpan di HP host (terkunci di LAN)';
    res.json({
      cleared,
      settings: isRestrictedClient
        ? {
            ...settings,
            maskedApiKey: settings.hasApiKey ? lockedLabel : '',
            lanRestricted: true,
          }
        : settings,
    });
  });

  router.post('/bot/qr/media', async (req: Request, res: Response) => {
    try {
      const body = req.body as {
        fileName?: string;
        mimeType?: string;
        mediaBase64?: string;
        publicBaseUrl?: string;
        widthPx?: number;
        fgColor?: string;
        bgColor?: string;
        format?: 'png' | 'jpeg';
        forceReupload?: boolean;
      };
      if (!body?.mediaBase64 || typeof body.mediaBase64 !== 'string') {
        res.status(400).json({ error: 'mediaBase64 is required.' });
        return;
      }
      const host = req.get('host');
      const derivedBaseUrl = host
        ? `${req.protocol}://${host}`
        : `http://127.0.0.1:${process.env.PORT || 3000}`;
      const publicBaseUrl =
        typeof body.publicBaseUrl === 'string' && /^https?:\/\//i.test(body.publicBaseUrl.trim())
          ? body.publicBaseUrl.trim()
          : derivedBaseUrl;

      const result = await resolveRuntime(req).generateQrForMedia({
        fileName: String(body.fileName || 'media.bin'),
        mimeType: String(body.mimeType || 'application/octet-stream'),
        mediaBase64: body.mediaBase64,
        publicBaseUrl,
        widthPx: body.widthPx,
        fgColor: body.fgColor,
        bgColor: body.bgColor,
        format: body.format,
        forceReupload: body.forceReupload,
      });
      res.json(result);
    } catch (err) {
      const status =
        err instanceof ImageHostingError
          ? err.code === 'FILE_TOO_LARGE'
            ? 413
            : err.code === 'UNSUPPORTED_MEDIA_TYPE' || err.code === 'CORRUPTED_IMAGE' || err.code === 'EMPTY_MEDIA'
              ? 400
              : err.code === 'AUTH_FAILED' || err.code === 'TIMEOUT' || err.code === 'NETWORK_ERROR' || err.code === 'INVALID_RESPONSE' || err.code === 'PROVIDER_REJECTED'
                ? 502
                : 400
          : 400;
      res.status(status).json({
        error: err instanceof Error ? err.message : 'Failed to create Media QR.',
        code: err instanceof ImageHostingError ? err.code : undefined,
      });
    }
  });

  router.get('/bot/qr/:id/file', (req: Request, res: Response) => {
    const id = String(req.params.id ?? '').trim();
    const file = resolveRuntime(req).getQrFile(id);
    if (!file) {
      res.status(404).json({ error: 'QR file not found.' });
      return;
    }
    const safeName = getSafeDownloadFilename(file.record.fileName, 'qr.png');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Type', file.record.mimeType || 'image/png');
    res.setHeader(
      'Content-Disposition',
      `${req.query.download === '1' ? 'attachment' : 'inline'}; filename="${safeName}"`
    );
    res.sendFile(file.absPath);
  });

  router.get('/bot/qr-media/:id', (req: Request, res: Response) => {
    const id = String(req.params.id ?? '').trim();
    const media = resolveRuntime(req).getQrMediaFile(id);
    if (!media) {
      res.status(404).json({ error: 'QR media file not found.' });
      return;
    }
    const safeName = getSafeDownloadFilename(media.fileName, 'media.bin');
    const safeMime = /^(image|video|audio|application\/pdf)[a-z0-9./+-]*/i.test(media.mimeType)
      ? media.mimeType.split(';')[0]
      : 'application/octet-stream';
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Type', safeMime);
    res.setHeader('Content-Disposition', `inline; filename="${safeName}"`);
    res.sendFile(media.absPath);
  });

  router.get('/bot/pdf', (req: Request, res: Response) => {
    res.json(resolveRuntime(req).getQrPdfSnapshot().pdfRecords);
  });

  router.post('/bot/pdf/generate', async (req: Request, res: Response) => {
    try {
      const body = req.body as {
        title?: string;
        images?: Array<{ fileName?: string; mimeType?: string; dataBase64?: string }>;
        pageSize?: 'A4' | 'LETTER';
        orientation?: 'PORTRAIT' | 'LANDSCAPE';
        marginPt?: number;
      };
      if (!body || !Array.isArray(body.images) || body.images.length === 0) {
        res.status(400).json({ error: 'At least 1 image is required to build PDF.' });
        return;
      }
      const record = await resolveRuntime(req).generatePdfFromImages({
        title: body.title,
        images: body.images,
        pageSize: body.pageSize,
        orientation: body.orientation,
        marginPt: body.marginPt,
      });
      res.json(record);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to generate PDF.' });
    }
  });

  router.post('/bot/pdf/document', async (req: Request, res: Response) => {
    try {
      const body = req.body as {
        fileName?: string;
        mimeType?: string;
        dataBase64?: string;
        title?: string;
        pageSize?: 'A4' | 'LETTER';
        orientation?: 'PORTRAIT' | 'LANDSCAPE';
        marginPt?: number;
      };
      if (!body || !body.fileName || !body.dataBase64) {
        res.status(400).json({ error: 'fileName and dataBase64 are required to convert document to PDF.' });
        return;
      }
      const record = await resolveRuntime(req).generatePdfFromDocument({
        fileName: body.fileName,
        mimeType: body.mimeType,
        dataBase64: body.dataBase64,
        title: body.title,
        pageSize: body.pageSize,
        orientation: body.orientation,
        marginPt: body.marginPt,
      });
      res.json(record);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to convert document to PDF.' });
    }
  });

  router.get('/bot/pdf/:id/file', (req: Request, res: Response) => {
    const id = String(req.params.id ?? '').trim();
    const file = resolveRuntime(req).getPdfFile(id);
    if (!file) {
      res.status(404).json({ error: 'PDF file not found.' });
      return;
    }
    const safeName = getSafeDownloadFilename(file.record.fileName, 'document.pdf');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `${req.query.download === '1' ? 'attachment' : 'inline'}; filename="${safeName}"`
    );
    res.sendFile(file.absPath);
  });

  // --- Sticker Audio Maker (Combined MP4 Video + Playable Audio) ---
  router.get('/bot/media/sticker-audio', (req: Request, res: Response) => {
    res.json(resolveRuntime(req).listStickerAudioRecords());
  });

  router.post('/bot/media/sticker-audio', async (req: Request, res: Response) => {
    try {
      const body = req.body as {
        visualBase64?: string;
        visualMimeType?: string;
        visualFileName?: string;
        audioBase64?: string;
        audioMimeType?: string;
        audioFileName?: string;
        audioUrl?: string;
        audioMode?: StickerAudioMode;
        aspectRatio?: StickerAudioAspectRatio;
        durationSeconds?: number;
        quality?: StickerAudioQuality;
        title?: string;
        sendToJid?: string;
      };
      if (!body || typeof body !== 'object' || !body.visualBase64) {
        res.status(400).json({ error: 'visualBase64 (gambar, WebP, atau video) wajib diisi.' });
        return;
      }
      const created = await resolveRuntime(req).composeStickerAudio({
        visualBase64: body.visualBase64,
        visualMimeType: body.visualMimeType,
        visualFileName: body.visualFileName,
        audioBase64: body.audioBase64,
        audioMimeType: body.audioMimeType,
        audioFileName: body.audioFileName,
        audioUrl: body.audioUrl,
        audioMode: body.audioMode,
        aspectRatio: body.aspectRatio,
        durationSeconds: body.durationSeconds,
        quality: body.quality,
        title: body.title,
        sendToJid: body.sendToJid,
      });
      res.json(created);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Gagal membuat video MP4 Sticker Audio.',
      });
    }
  });

  router.post('/bot/media/sticker-audio/:id/send', async (req: Request, res: Response) => {
    try {
      const id = String(req.params.id ?? '').trim();
      const targetJid = String(req.body?.targetJid ?? '').trim();
      if (!targetJid) {
        res.status(400).json({ error: 'targetJid / nomor WhatsApp wajib diisi.' });
        return;
      }
      res.json(await resolveRuntime(req).sendStickerAudioToWhatsApp(id, targetJid));
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Gagal mengirim Sticker Audio MP4 ke WhatsApp.',
      });
    }
  });

  router.get('/bot/media/sticker-audio/:id/file', (req: Request, res: Response) => {
    const id = String(req.params.id ?? '').trim();
    const file = resolveRuntime(req).getStickerAudioFile(id);
    if (!file) {
      res.status(404).json({ error: 'Sticker Audio MP4 tidak ditemukan.' });
      return;
    }
    const safeName = getSafeDownloadFilename(file.record.fileName, 'sticker_audio.mp4');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Type', 'video/mp4');
    res.setHeader(
      'Content-Disposition',
      `${req.query.download === '1' ? 'attachment' : 'inline'}; filename="${safeName}"`
    );
    res.sendFile(file.absPath);
  });

  // --- Keyword Alerts, Contact Monitor & Group Protection ---
  router.get('/bot/alerts', (req: Request, res: Response) => {
    res.json(resolveRuntime(req).listKeywordAlerts());
  });

  router.post('/bot/alerts', (req: Request, res: Response) => {
    try {
      const body = req.body as {
        id?: string;
        keyword?: string;
        caseSensitive?: boolean;
        targetScope?: 'ALL' | 'PERSONAL' | 'GROUP';
        enabled?: boolean;
      };
      if (!body?.keyword || typeof body.keyword !== 'string') {
        res.status(400).json({ error: 'Keyword is required.' });
        return;
      }
      res.json(
        resolveRuntime(req).upsertKeywordAlert({
          id: body.id,
          keyword: body.keyword,
          caseSensitive: body.caseSensitive,
          targetScope: body.targetScope,
          enabled: body.enabled,
        })
      );
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to save keyword alert.' });
    }
  });

  router.delete('/bot/alerts/:id', (req: Request, res: Response) => {
    const id = String(req.params.id ?? '').trim();
    res.json(resolveRuntime(req).deleteKeywordAlert(id));
  });

  router.get('/bot/monitors', (req: Request, res: Response) => {
    res.json(resolveRuntime(req).listContactMonitors());
  });

  router.post('/bot/monitors', (req: Request, res: Response) => {
    try {
      const body = req.body as {
        phoneNumber?: string;
        label?: string;
        trackPresence?: boolean;
        trackProfile?: boolean;
        enabled?: boolean;
      };
      if (!body?.phoneNumber || typeof body.phoneNumber !== 'string') {
        res.status(400).json({ error: 'phoneNumber is required.' });
        return;
      }
      res.json(
        resolveRuntime(req).upsertContactMonitor({
          phoneNumber: body.phoneNumber,
          label: body.label,
          trackPresence: body.trackPresence,
          trackProfile: body.trackProfile,
          enabled: body.enabled,
        })
      );
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to save contact monitor.' });
    }
  });

  router.delete('/bot/monitors/:phone', (req: Request, res: Response) => {
    const phone = String(req.params.phone ?? '').trim();
    res.json(resolveRuntime(req).removeContactMonitor(phone));
  });

  router.get('/bot/groups', async (req: Request, res: Response) => {
    try {
      const groups = await resolveRuntime(req).listGroupDirectory();
      res.json(groups);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Gagal memuat daftar grup.' });
    }
  });

  router.get('/bot/group-settings', (req: Request, res: Response) => {
    res.json(resolveRuntime(req).getGroupSettings());
  });

  router.put('/bot/group-settings', (req: Request, res: Response) => {
    const body = (req.body ?? {}) as Partial<GroupProtectionSettings>;
    if (typeof body !== 'object' || Array.isArray(body)) {
      res.status(400).json({ error: 'Invalid group protection payload.' });
      return;
    }
    res.json(resolveRuntime(req).updateGroupSettings(body));
  });

  router.get('/bot/group-warnings', (req: Request, res: Response) => {
    const groupJid = typeof req.query.groupJid === 'string' ? req.query.groupJid.trim() : undefined;
    res.json(resolveRuntime(req).listGroupWarnings(groupJid || undefined));
  });

  router.post('/bot/group-warnings/reset', (req: Request, res: Response) => {
    const body = (req.body ?? {}) as { groupJid?: string; participantJid?: string };
    const groupJid = typeof body.groupJid === 'string' ? body.groupJid.trim() : '';
    const participantJid =
      typeof body.participantJid === 'string' ? body.participantJid.trim() : undefined;
    res.json(resolveRuntime(req).resetGroupWarning(groupJid, participantJid || undefined));
  });

  router.post('/bot/group-announcement', async (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as { groupJid?: string; mode?: 'open' | 'close' };
      if (!body.groupJid || (body.mode !== 'open' && body.mode !== 'close')) {
        res.status(400).json({ error: 'groupJid (group:<id> atau @g.us) and mode ("open" | "close") are required.' });
        return;
      }
      res.json(await resolveRuntime(req).setGroupAnnouncementMode(body.groupJid, body.mode));
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Gagal mengubah status grup.' });
    }
  });

  // --- CUYARA Complete Group Automation Suite (Batch 1 - 4) ---
  router.get('/bot/group-automation/snapshot', async (req: Request, res: Response) => {
    try {
      const snapshot = await resolveRuntime(req).getGroupAutomationSnapshot();
      res.json(snapshot);
    } catch (err) {
      sendRouteError(res, err, 400, 'Gagal memuat snapshot Pusat Manajemen Grup.');
    }
  });

  router.put('/bot/group-automation/config', async (req: Request, res: Response) => {
    try {
      const rt = resolveRuntime(req);
      const ga = rt.getGroupAutomationManager();
      const body = (req.body ?? {}) as {
        scope?: 'GLOBAL' | 'ACCOUNT' | 'GROUP';
        groupJid?: string;
        patch?: Partial<GroupFeatureSuiteConfig>;
      };
      const patch = body.patch && typeof body.patch === 'object' ? body.patch : {};
      const scope = body.scope === 'GLOBAL' || body.scope === 'GROUP' ? body.scope : 'ACCOUNT';
      if (scope === 'GROUP') {
        if (!body.groupJid) {
          res.status(400).json({ error: 'groupJid wajib diisi untuk scope GROUP.' });
          return;
        }
        ga.updateGroupConfig(body.groupJid, patch);
      } else if (scope === 'GLOBAL') {
        ga.updateGlobalConfig(patch);
      } else {
        ga.updateAccountConfig(patch);
      }
      res.json(await rt.getGroupAutomationSnapshot());
    } catch (err) {
      sendRouteError(res, err, 400, 'Gagal menyimpan konfigurasi Group Automation.');
    }
  });

  router.post('/bot/group-automation/group-reset', async (req: Request, res: Response) => {
    try {
      const rt = resolveRuntime(req);
      const groupJid = String(req.body?.groupJid ?? '').trim();
      if (!groupJid) {
        res.status(400).json({ error: 'groupJid wajib diisi.' });
        return;
      }
      rt.getGroupAutomationManager().resetGroupConfig(groupJid);
      res.json(await rt.getGroupAutomationSnapshot());
    } catch (err) {
      sendRouteError(res, err, 400, 'Gagal mereset konfigurasi grup.');
    }
  });

  router.post('/bot/group-automation/toggle', async (req: Request, res: Response) => {
    try {
      const rt = resolveRuntime(req);
      const body = (req.body ?? {}) as {
        featureId?: string;
        enabled?: boolean;
        scope?: 'GLOBAL' | 'ACCOUNT' | 'GROUP';
        groupJid?: string;
        autoDeleteCommand?: boolean;
        cooldownSec?: number;
      };
      const featureId = String(body.featureId ?? '').trim();
      if (!featureId || typeof body.enabled !== 'boolean') {
        res.status(400).json({ error: 'featureId dan enabled (boolean) wajib diisi.' });
        return;
      }
      const scope = body.scope === 'GLOBAL' || body.scope === 'GROUP' ? body.scope : 'ACCOUNT';
      rt.getGroupAutomationManager().setFeatureToggle({
        featureId,
        enabled: body.enabled,
        scope,
        groupJid: body.groupJid,
        autoDeleteCommand: body.autoDeleteCommand,
        cooldownSec: body.cooldownSec,
      });
      res.json(await rt.getGroupAutomationSnapshot());
    } catch (err) {
      sendRouteError(res, err, 400, 'Gagal mengubah toggle fitur grup.');
    }
  });

  router.post('/bot/group-automation/auto-reply', async (req: Request, res: Response) => {
    try {
      const rt = resolveRuntime(req);
      const rule = rt.getGroupAutomationManager().upsertAutoReplyRule(req.body ?? {});
      res.json({ rule, snapshot: await rt.getGroupAutomationSnapshot() });
    } catch (err) {
      sendRouteError(res, err, 400, 'Gagal menyimpan aturan AutoReply grup.');
    }
  });

  router.delete('/bot/group-automation/auto-reply/:id', async (req: Request, res: Response) => {
    try {
      const rt = resolveRuntime(req);
      const deleted = rt.getGroupAutomationManager().deleteAutoReplyRule(String(req.params.id ?? ''));
      res.json({ deleted, snapshot: await rt.getGroupAutomationSnapshot() });
    } catch (err) {
      sendRouteError(res, err, 400, 'Gagal menghapus aturan AutoReply grup.');
    }
  });

  router.post('/bot/group-automation/auto-react', async (req: Request, res: Response) => {
    try {
      const rt = resolveRuntime(req);
      const rule = rt.getGroupAutomationManager().upsertAutoReactRule(req.body ?? {});
      res.json({ rule, snapshot: await rt.getGroupAutomationSnapshot() });
    } catch (err) {
      sendRouteError(res, err, 400, 'Gagal menyimpan aturan AutoReact grup.');
    }
  });

  router.delete('/bot/group-automation/auto-react/:id', async (req: Request, res: Response) => {
    try {
      const rt = resolveRuntime(req);
      const deleted = rt.getGroupAutomationManager().deleteAutoReactRule(String(req.params.id ?? ''));
      res.json({ deleted, snapshot: await rt.getGroupAutomationSnapshot() });
    } catch (err) {
      sendRouteError(res, err, 400, 'Gagal menghapus aturan AutoReact grup.');
    }
  });

  router.post('/bot/group-automation/warnings', async (req: Request, res: Response) => {
    try {
      const rt = resolveRuntime(req);
      const body = (req.body ?? {}) as {
        groupJid?: string;
        participantJid?: string;
        reason?: string;
        action?: string;
      };
      if (!body.groupJid || !body.participantJid) {
        res.status(400).json({ error: 'groupJid dan participantJid wajib diisi.' });
        return;
      }
      const result = rt.getGroupAutomationManager().addWarning({
        groupJid: body.groupJid,
        participantJid: body.participantJid,
        reason: String(body.reason ?? 'Pelanggaran aturan grup').trim(),
        action: body.action || 'DASHBOARD_WARN',
      });
      res.json({ ...result, snapshot: await rt.getGroupAutomationSnapshot() });
    } catch (err) {
      sendRouteError(res, err, 400, 'Gagal menambahkan peringatan.');
    }
  });

  router.post('/bot/group-automation/warnings/reset', async (req: Request, res: Response) => {
    try {
      const rt = resolveRuntime(req);
      const groupJid = typeof req.body?.groupJid === 'string' ? req.body.groupJid.trim() : '';
      const participantJid =
        typeof req.body?.participantJid === 'string' ? req.body.participantJid.trim() : undefined;
      const result = rt.resetGroupWarning(groupJid, participantJid || undefined);
      res.json({ ...result, snapshot: await rt.getGroupAutomationSnapshot() });
    } catch (err) {
      sendRouteError(res, err, 400, 'Gagal mereset peringatan.');
    }
  });

  router.post('/bot/group-automation/config-backup/export', (req: Request, res: Response) => {
    try {
      const bundle = resolveRuntime(req).getGroupAutomationManager().exportConfigBackup();
      res.json(bundle);
    } catch (err) {
      sendRouteError(res, err, 400, 'Gagal mengekspor konfigurasi grup.');
    }
  });

  router.post('/bot/group-automation/config-backup/import', async (req: Request, res: Response) => {
    try {
      const rt = resolveRuntime(req);
      rt.getGroupAutomationManager().importConfigBackup(req.body ?? {});
      res.json({ ok: true, snapshot: await rt.getGroupAutomationSnapshot() });
    } catch (err) {
      sendRouteError(res, err, 400, 'Gagal memulihkan konfigurasi grup.');
    }
  });

  router.post('/bot/group-automation/chat-backup/export', (req: Request, res: Response) => {
    try {
      const rt = resolveRuntime(req);
      const body = (req.body ?? {}) as {
        groupJid?: string;
        groupSubject?: string;
        consentConfirmed?: boolean;
        format?: 'json' | 'txt';
        passphrase?: string;
      };
      if (!body.groupJid) {
        res.status(400).json({ error: 'groupJid wajib dipilih.' });
        return;
      }
      const out = rt.getGroupAutomationManager().exportLocalChatBackup({
        groupJid: body.groupJid,
        groupSubject: body.groupSubject,
        consentConfirmed: Boolean(body.consentConfirmed),
        format: body.format === 'txt' ? 'txt' : 'json',
        passphrase: typeof body.passphrase === 'string' ? body.passphrase : undefined,
      });
      res.json(out);
    } catch (err) {
      sendRouteError(res, err, 400, 'Gagal mengekspor ChatBackup lokal grup.');
    }
  });

  router.post('/bot/group-automation/action', async (req: Request, res: Response) => {
    try {
      const rt = resolveRuntime(req);
      const result = await rt.executeGroupDashboardAction(req.body ?? {});
      res.json({ ...result, snapshot: await rt.getGroupAutomationSnapshot() });
    } catch (err) {
      sendRouteError(res, err, 400, 'Gagal mengeksekusi aksi grup.');
    }
  });

  // --- Advanced Group Intelligence: Reliability, Smart Moderation, Audit & Rollback, Visual Workflows ---
  router.get('/bot/group-automation/reliability', async (req: Request, res: Response) => {
    try {
      const rt = resolveRuntime(req);
      res.json(await rt.getReliabilityAndCapabilityReport());
    } catch (err) {
      sendRouteError(res, err, 400, 'Gagal mengevaluasi keandalan dan kapabilitas runtime.');
    }
  });

  router.post('/bot/group-automation/moderation/dry-run', (req: Request, res: Response) => {
    try {
      const rt = resolveRuntime(req);
      const body = (req.body ?? {}) as {
        groupJid?: string;
        participantJid?: string;
        text?: string;
        mentionedJids?: string[];
        senderIsAdmin?: boolean;
        botIsAdmin?: boolean;
      };
      const result = rt.evaluateModerationDryRun({
        groupJid: body.groupJid,
        participantJid: body.participantJid,
        text: String(body.text ?? ''),
        mentionedJids: Array.isArray(body.mentionedJids) ? body.mentionedJids : undefined,
        senderIsAdmin: Boolean(body.senderIsAdmin),
        botIsAdmin: body.botIsAdmin !== false,
      });
      res.json(result);
    } catch (err) {
      sendRouteError(res, err, 400, 'Gagal menjalankan simulasi moderasi.');
    }
  });

  router.post('/bot/group-automation/moderation/profiles/clear', async (req: Request, res: Response) => {
    try {
      const rt = resolveRuntime(req);
      const groupJid = typeof req.body?.groupJid === 'string' ? req.body.groupJid.trim() : undefined;
      const clearedCount = rt.getGroupAutomationManager().clearMemberRiskProfiles(groupJid || undefined);
      res.json({ clearedCount, snapshot: await rt.getGroupAutomationSnapshot() });
    } catch (err) {
      sendRouteError(res, err, 400, 'Gagal membersihkan profil risiko anggota.');
    }
  });

  router.get('/bot/group-automation/audit', (req: Request, res: Response) => {
    try {
      const rt = resolveRuntime(req);
      const source = typeof req.query.source === 'string' ? (req.query.source as AuditActionSource) : undefined;
      const status = typeof req.query.status === 'string' ? (req.query.status as AuditExecutionStatus) : undefined;
      const groupJid = typeof req.query.groupJid === 'string' ? req.query.groupJid.trim() : undefined;
      const limit = Number(req.query.limit ?? 120);
      res.json({
        entries: rt.getGroupAutomationManager().listAuditLogs({
          source: source || undefined,
          status: status || undefined,
          groupJid: groupJid || undefined,
          limit: Number.isFinite(limit) ? limit : 120,
        }),
      });
    } catch (err) {
      sendRouteError(res, err, 400, 'Gagal memuat audit log konfigurasi.');
    }
  });

  router.get('/bot/group-automation/versions/:id/preview', (req: Request, res: Response) => {
    try {
      const rt = resolveRuntime(req);
      const preview = rt.getGroupAutomationManager().previewConfigRollback(String(req.params.id ?? ''));
      res.json(preview);
    } catch (err) {
      sendRouteError(res, err, 400, 'Gagal membuat pratinjau rollback.');
    }
  });

  router.post('/bot/group-automation/versions/:id/rollback', async (req: AuthenticatedRequest, res: Response) => {
    try {
      const rt = resolveRuntime(req);
      const actor = req.authUser?.username || 'Dashboard';
      const preview = rt
        .getGroupAutomationManager()
        .rollbackToVersion(String(req.params.id ?? ''), { source: 'DASHBOARD', actor });
      res.json({ preview, snapshot: await rt.getGroupAutomationSnapshot() });
    } catch (err) {
      sendRouteError(res, err, 400, 'Gagal melakukan rollback konfigurasi.');
    }
  });

  router.get('/bot/group-automation/workflows/templates', (_req: Request, res: Response) => {
    res.json({ templates: VISUAL_WORKFLOW_TEMPLATES });
  });

  router.post('/bot/group-automation/workflows', async (req: AuthenticatedRequest, res: Response) => {
    try {
      const rt = resolveRuntime(req);
      const actor = req.authUser?.username || 'Dashboard';
      const workflow = rt
        .getGroupAutomationManager()
        .upsertWorkflow(req.body ?? {}, { source: 'DASHBOARD', actor });
      res.json({ workflow, snapshot: await rt.getGroupAutomationSnapshot() });
    } catch (err) {
      sendRouteError(res, err, 400, 'Gagal menyimpan workflow otomasi visual.');
    }
  });

  router.post('/bot/group-automation/workflows/:id/toggle', async (req: Request, res: Response) => {
    try {
      const rt = resolveRuntime(req);
      const workflow = rt
        .getGroupAutomationManager()
        .toggleWorkflow(String(req.params.id ?? ''), Boolean(req.body?.enabled));
      res.json({ workflow, snapshot: await rt.getGroupAutomationSnapshot() });
    } catch (err) {
      sendRouteError(res, err, 400, 'Gagal mengubah status workflow.');
    }
  });

  router.post('/bot/group-automation/workflows/:id/duplicate', async (req: Request, res: Response) => {
    try {
      const rt = resolveRuntime(req);
      const workflow = rt
        .getGroupAutomationManager()
        .duplicateWorkflow(String(req.params.id ?? ''));
      res.json({ workflow, snapshot: await rt.getGroupAutomationSnapshot() });
    } catch (err) {
      sendRouteError(res, err, 400, 'Gagal menduplikasi workflow.');
    }
  });

  router.delete('/bot/group-automation/workflows/:id', async (req: Request, res: Response) => {
    try {
      const rt = resolveRuntime(req);
      const deleted = rt
        .getGroupAutomationManager()
        .deleteWorkflow(String(req.params.id ?? ''));
      res.json({ deleted, snapshot: await rt.getGroupAutomationSnapshot() });
    } catch (err) {
      sendRouteError(res, err, 400, 'Gagal menghapus workflow.');
    }
  });

  router.post('/bot/group-automation/workflows/dry-run', (req: Request, res: Response) => {
    try {
      const rt = resolveRuntime(req);
      const body = (req.body ?? {}) as {
        workflowId?: string;
        draftWorkflow?: Record<string, unknown>;
        workflowDraft?: Record<string, unknown>;
        sampleContext?: Record<string, unknown>;
        groupJid?: string;
        groupSubject?: string;
        sampleText?: string;
        memberCount?: number;
        botIsAdmin?: boolean;
        afkActive?: boolean;
      };
      const sc = body.sampleContext ?? {};
      const result = rt.getGroupAutomationManager().dryRunWorkflow({
        workflowId: body.workflowId,
        draftWorkflow: (body.draftWorkflow ?? body.workflowDraft) as Parameters<
          ReturnType<WhatsAppBotRuntime['getGroupAutomationManager']>['dryRunWorkflow']
        >[0]['draftWorkflow'],
        sampleContext: {
          groupJid:
            typeof sc.groupJid === 'string'
              ? sc.groupJid
              : typeof body.groupJid === 'string'
                ? body.groupJid
                : undefined,
          groupSubject:
            typeof sc.groupSubject === 'string'
              ? sc.groupSubject
              : typeof body.groupSubject === 'string'
                ? body.groupSubject
                : undefined,
          messageText:
            typeof sc.messageText === 'string'
              ? sc.messageText
              : typeof body.sampleText === 'string'
                ? body.sampleText
                : '',
          memberCount:
            typeof sc.memberCount === 'number'
              ? sc.memberCount
              : typeof body.memberCount === 'number'
                ? body.memberCount
                : 12,
          botIsAdmin:
            typeof sc.botIsAdmin === 'boolean' ? sc.botIsAdmin : Boolean(body.botIsAdmin),
          isAfkActive:
            typeof sc.isAfkActive === 'boolean' ? sc.isAfkActive : Boolean(body.afkActive),
        },
      });
      res.json(result);
    } catch (err) {
      sendRouteError(res, err, 400, 'Gagal melakukan simulasi workflow.');
    }
  });

  const buildSingleRuntimeMultiAccountOverview = async (
    rt: WhatsAppBotRuntime
  ): Promise<MultiAccountAutomationSnapshot> => {
    const info = rt.getInfo();
    const ga = rt.getGroupAutomationManager();
    const gaStats = ga.getMultiAccountSummaryStats();
    const effCfg = ga.resolveEffectiveConfig();
    const telemetry = await rt.getMultiAccountTelemetry();
    return {
      activeBotId: rt.getBotId(),
      defaultBotId: rt.getBotId(),
      accounts: [
        {
          botId: rt.getBotId(),
          label: rt.getBotLabel(),
          ownerUserId: 'admin',
          enabled: true,
          isDefault: true,
          isActive: true,
          normalizedState:
            info.connectionState === 'CONNECTED'
              ? 'CONNECTED'
              : info.connectionState === 'ERROR' || info.connectionState === 'LOGGED_OUT'
                ? 'ERROR'
                : info.connectionState === 'RECONNECTING' ||
                    info.connectionState === 'NETWORK_OFFLINE'
                  ? 'RECOVERING'
                  : info.connectionState === 'QR_REQUIRED' ||
                      info.connectionState === 'PAIRING_CODE_REQUIRED'
                    ? 'PAIRING'
                    : info.connectionState === 'CONNECTING'
                      ? 'CONNECTING'
                      : 'DISCONNECTED',
          rawConnectionState: info.connectionState,
          lifecycleState: info.runtimeState ?? 'STOPPED',
          phoneMasked: info.connectedPhone ? maskPhoneNumber(info.connectedPhone, true) : 'Belum paired',
          groupsCount: telemetry.groupsCount,
          groupsMetadataAvailable: telemetry.groupsMetadataAvailable,
          activeFeaturesCount: gaStats.activeFeaturesCount,
          totalRegistryFeatures: CUYARA_FEATURE_REGISTRY.length,
          workflowsCount: gaStats.workflowsCount,
          activeWorkflowsCount: gaStats.activeWorkflowsCount,
          warningsCount: gaStats.warningsCount,
          moderationTriggersCount: gaStats.moderationTriggersCount,
          schedulerEnabled: telemetry.schedulerEnabled,
          lastError: info.lastError ?? null,
          lastActivityAtMs: telemetry.lastActivityAtMs,
          isolationScopeNote: `Mode single-runtime aktif (${rt.getBotId()}).`,
          effectivePolicy: {
            moderationIntelPolicy: effCfg.moderationIntelPolicy ?? 'WARN',
            moderationSimulationMode: Boolean(effCfg.moderationSimulationMode),
            welcomeEnabled: Boolean(effCfg.welcomeEnabled),
            antiLinkEnabled: Boolean(effCfg.antiLinkEnabled),
          },
        },
      ],
      updatedAtMs: Date.now(),
    };
  };

  router.get('/multi-account/automation/overview', async (req: AuthenticatedRequest, res: Response) => {
    try {
      const scopedBotId = req.lanDashboardToken?.botId?.trim() || req.remoteDevice?.botId?.trim() || '';
      if (manager) {
        const overview = await manager.getMultiAccountAutomationOverview(req.authUser?.id);
        if (scopedBotId) {
          res.json({
            ...overview,
            activeBotId: scopedBotId,
            accounts: overview.accounts.filter((a) => a.botId === scopedBotId),
          });
          return;
        }
        res.json(overview);
        return;
      }
      res.json(await buildSingleRuntimeMultiAccountOverview(resolveRuntime(req)));
    } catch (err) {
      sendRouteError(res, err, 400, 'Gagal memuat ringkasan multi-akun.');
    }
  });

  router.post('/multi-account/automation/default', async (req: AuthenticatedRequest, res: Response) => {
    try {
      const rawBotId = typeof req.body?.botId === 'string' ? req.body.botId.trim() : '';
      if (!rawBotId) {
        res.status(400).json({ error: 'botId wajib dipilih.' });
        return;
      }
      const botId = assertLanBotScope(req, rawBotId);
      if (manager) {
        manager.setDefaultBot(botId, req.authUser?.id);
        const overview = await manager.getMultiAccountAutomationOverview(req.authUser?.id);
        res.json({ ok: true, overview });
        return;
      }
      res.json({ ok: true, overview: await buildSingleRuntimeMultiAccountOverview(resolveRuntime(req)) });
    } catch (err) {
      sendRouteError(res, err, 400, 'Gagal mengganti bot default.');
    }
  });

  router.post('/multi-account/automation/toggle-enabled', async (req: AuthenticatedRequest, res: Response) => {
    try {
      const rawBotId = typeof req.body?.botId === 'string' ? req.body.botId.trim() : '';
      if (!rawBotId) {
        res.status(400).json({ error: 'botId wajib dipilih.' });
        return;
      }
      const botId = assertLanBotScope(req, rawBotId);
      if (!manager) {
        res.status(400).json({ error: 'Mode multi-bot manager belum aktif di server ini.' });
        return;
      }
      if (req.authUser) {
        manager.assertBotOwnership(botId, req.authUser.id);
      }
      await manager.updateBot(botId, { enabled: Boolean(req.body?.enabled) });
      const overview = await manager.getMultiAccountAutomationOverview(req.authUser?.id);
      res.json({ ok: true, overview });
    } catch (err) {
      sendRouteError(res, err, 400, 'Gagal mengubah status aktif akun bot.');
    }
  });

  router.put('/multi-account/automation/config', async (req: AuthenticatedRequest, res: Response) => {
    try {
      const rawBotId = typeof req.body?.botId === 'string' ? req.body.botId.trim() : '';
      const botId = assertLanBotScope(req, rawBotId);
      const patch = (req.body?.patch ?? {}) as Partial<GroupFeatureSuiteConfig>;
      const actor = req.authUser?.username || 'Dashboard';
      let targetRuntime: WhatsAppBotRuntime;
      if (manager) {
        if (req.authUser) {
          targetRuntime = manager.getRuntimeForUser(botId || undefined, req.authUser.id);
        } else {
          targetRuntime = manager.getRuntime(botId || undefined);
        }
      } else {
        targetRuntime = resolveRuntime(req);
      }
      targetRuntime.getGroupAutomationManager().updateAccountConfig(patch, {
        source: 'DASHBOARD',
        actor,
      });
      const overview = manager
        ? await manager.getMultiAccountAutomationOverview(req.authUser?.id)
        : await buildSingleRuntimeMultiAccountOverview(targetRuntime);
      res.json({
        ok: true,
        updatedBotId: targetRuntime.getBotId(),
        overview,
        snapshot: await targetRuntime.getGroupAutomationSnapshot(),
      });
    } catch (err) {
      sendRouteError(res, err, 400, 'Gagal memperbarui konfigurasi terisolasi akun bot.');
    }
  });

  // --- Smart Auto-Reply, Mode AFK & Jam Operasional ---
  router.get('/bot/smart-responder', (req: Request, res: Response) => {
    res.json(resolveRuntime(req).getSmartResponderSnapshot());
  });

  router.post('/bot/smart-responder/rules', (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as {
        id?: string;
        name?: string;
        enabled?: boolean;
        keywords?: string[];
        matchMode?: 'contains' | 'exact' | 'startsWith';
        scope?: 'all' | 'private' | 'group';
        replyText?: string;
        cooldownSec?: number;
      };
      if (!body.name || !Array.isArray(body.keywords) || !body.replyText) {
        res.status(400).json({ error: 'name, keywords array, and replyText are required.' });
        return;
      }
      res.json(
        resolveRuntime(req).upsertSmartReplyRule({
          id: body.id,
          name: body.name,
          enabled: body.enabled,
          keywords: body.keywords,
          matchMode: body.matchMode,
          scope: body.scope,
          replyText: body.replyText,
          cooldownSec: body.cooldownSec,
        })
      );
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Gagal menyimpan aturan auto-reply.' });
    }
  });

  router.delete('/bot/smart-responder/rules/:id', (req: Request, res: Response) => {
    const id = String(req.params.id ?? '').trim();
    res.json(resolveRuntime(req).deleteSmartReplyRule(id));
  });

  router.put('/bot/smart-responder/afk', (req: Request, res: Response) => {
    const body = req.body;
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      res.status(400).json({ error: 'Invalid AFK payload.' });
      return;
    }
    res.json(resolveRuntime(req).updateAfkSettings(body));
  });

  router.put('/bot/smart-responder/business-hours', (req: Request, res: Response) => {
    const body = req.body;
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      res.status(400).json({ error: 'Invalid business hours payload.' });
      return;
    }
    res.json(resolveRuntime(req).updateBusinessHoursSettings(body));
  });

  // --- OpsToolkit: Kas/Order, Kesehatan HP & Reminder Interaktif ---
  router.get('/bot/ops', (req: Request, res: Response) => {
    res.json(resolveRuntime(req).getOpsToolkitSnapshot());
  });

  router.post('/bot/ops/cash', (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as {
        type?: 'IN' | 'OUT';
        amount?: number;
        category?: string;
        note?: string;
      };
      if (body.amount === undefined) {
        res.status(400).json({ error: 'Nominal wajib diisi.' });
        return;
      }
      res.json(
        resolveRuntime(req).addCashEntry({
          type: body.type === 'OUT' ? 'OUT' : 'IN',
          amount: Number(body.amount),
          category: body.category,
          note: body.note,
          source: 'DASHBOARD',
        })
      );
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Gagal mencatat kas.' });
    }
  });

  router.delete('/bot/ops/cash/:id', (req: Request, res: Response) => {
    const id = String(req.params.id ?? '').trim();
    res.json(resolveRuntime(req).deleteCashEntry(id));
  });

  router.get('/bot/ops/cash/export.csv', (req: Request, res: Response) => {
    const csv = resolveRuntime(req).exportCashCsv();
    const stamp = new Date().toISOString().slice(0, 10);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="cuyara-kas-${stamp}.csv"`);
    res.send(csv);
  });

  router.put('/bot/ops/device-health/settings', (req: Request, res: Response) => {
    const body = req.body;
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      res.status(400).json({ error: 'Invalid device health settings payload.' });
      return;
    }
    res.json(resolveRuntime(req).updateDeviceHealthSettings(body as Record<string, unknown>));
  });

  router.post('/bot/ops/device-health/report', async (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as {
        batteryPercent?: number;
        isCharging?: boolean;
        temperatureC?: number;
        thermalStatus?: string;
        thermalStatusCode?: number;
        source?: 'ANDROID' | 'MANUAL_TEST';
      };
      const payload = {
        batteryPercent: Number(body.batteryPercent ?? 100),
        isCharging: Boolean(body.isCharging),
        temperatureC: Number(body.temperatureC ?? 32),
        thermalStatus: typeof body.thermalStatus === 'string' ? body.thermalStatus : undefined,
        thermalStatusCode:
          typeof body.thermalStatusCode === 'number' && Number.isFinite(body.thermalStatusCode)
            ? body.thermalStatusCode
            : undefined,
        source: (body.source === 'MANUAL_TEST' ? 'MANUAL_TEST' : 'ANDROID') as 'ANDROID' | 'MANUAL_TEST',
      };
      const primary = resolveRuntime(req);
      const result = manager
        ? await manager.propagateDeviceHealth(primary, payload)
        : await primary.reportDeviceHealth(payload);
      res.json(result);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Gagal memproses laporan kesehatan HP.' });
    }
  });

  router.post('/bot/ops/reminders', (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as {
        id?: string;
        title?: string;
        kind?: 'BILL' | 'BIRTHDAY' | 'ATTENDANCE';
        targetJid?: string;
        messageText?: string;
        scheduleDate?: string;
        scheduleTime?: string;
        repeat?: 'ONCE' | 'DAILY' | 'MONTHLY' | 'YEARLY';
        timezoneOffsetMinutes?: number;
        confirmKeywords?: string[];
        enabled?: boolean;
      };
      res.json(
        resolveRuntime(req).upsertInteractiveReminder({
          id: body.id,
          title: String(body.title ?? ''),
          kind: body.kind ?? 'ATTENDANCE',
          targetJid: String(body.targetJid ?? ''),
          messageText: String(body.messageText ?? ''),
          scheduleDate: String(body.scheduleDate ?? ''),
          scheduleTime: String(body.scheduleTime ?? '08:00'),
          repeat: body.repeat ?? 'ONCE',
          timezoneOffsetMinutes: body.timezoneOffsetMinutes,
          confirmKeywords: body.confirmKeywords,
          enabled: body.enabled,
        })
      );
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Gagal menyimpan reminder.' });
    }
  });

  router.delete('/bot/ops/reminders/:id', (req: Request, res: Response) => {
    const id = String(req.params.id ?? '').trim();
    res.json(resolveRuntime(req).deleteInteractiveReminder(id));
  });

  router.post('/bot/ops/reminders/:id/clear', (req: Request, res: Response) => {
    const id = String(req.params.id ?? '').trim();
    res.json(resolveRuntime(req).clearReminderConfirmations(id));
  });

  // --- Smart Auto-Reply AI (Gemini API) ---
  router.get('/bot/gemini-auto-reply', (req: AuthenticatedRequest, res: Response) => {
    res.json(
      resolveRuntime(req).getGeminiAutoReplySnapshot({
        redactMaskedKey: Boolean(req.isLanClient || req.isRemoteClient),
      })
    );
  });

  router.put('/bot/gemini-auto-reply', (req: AuthenticatedRequest, res: Response) => {
    const body = req.body;
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      res.status(400).json({ error: 'Payload Smart Auto-Reply AI tidak valid.' });
      return;
    }
    const rt = resolveRuntime(req);
    rt.updateGeminiAutoReplySettings(body);
    res.json(
      rt.getGeminiAutoReplySnapshot({
        redactMaskedKey: Boolean(req.isLanClient || req.isRemoteClient),
      })
    );
  });

  router.post('/bot/gemini-auto-reply/test', async (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as {
        messageText?: string;
        senderName?: string;
        isGroup?: boolean;
        tone?: 'RAMAH' | 'PROFESIONAL' | 'SANTAI' | 'CS_TOKO' | 'HUMORIS' | 'SINGKAT';
        customPersona?: string;
        businessContext?: string;
        maxReplySentences?: number;
        language?: 'auto' | 'id' | 'en';
        includeSenderName?: boolean;
      };
      if (!body.messageText || !String(body.messageText).trim()) {
        res.status(400).json({ error: 'Teks pesan simulasi wajib diisi.' });
        return;
      }
      const result = await resolveRuntime(req).testGeminiAutoReply({
        messageText: String(body.messageText),
        senderName: body.senderName,
        isGroup: body.isGroup,
        tone: body.tone,
        customPersona: body.customPersona,
        businessContext: body.businessContext,
        maxReplySentences: body.maxReplySentences,
        language: body.language,
        includeSenderName: body.includeSenderName,
      });
      res.json(result);
    } catch (err) {
      const rawMessage = sanitizeLogText(
        err instanceof Error ? err.message : 'Gagal menghasilkan balasan simulasi Gemini.'
      );
      const meta = mapGeminiErrorMetadata(err, rawMessage);
      res.status(meta.httpStatus).json({
        error: rawMessage,
        code: meta.code,
        errorDomain: 'GEMINI',
        geminiStatus: meta.geminiStatus,
      });
    }
  });

  router.post('/bot/gemini-auto-reply/clear-context', (req: Request, res: Response) => {
    const remoteJid =
      typeof req.body?.remoteJid === 'string' && req.body.remoteJid.trim()
        ? req.body.remoteJid.trim()
        : undefined;
    res.json(resolveRuntime(req).clearGeminiAutoReplyHistory(remoteJid));
  });

  // --- Webhooks, Profiles, Templates & Broadcast ---
  router.get('/bot/webhooks', (req: Request, res: Response) => {
    res.json(resolveRuntime(req).getWebhooksSnapshot());
  });

  router.post('/bot/webhooks', async (req: Request, res: Response) => {
    try {
      const body = req.body as {
        id?: string;
        name?: string;
        url?: string;
        secretHeader?: string;
        events?: string[];
        enabled?: boolean;
      };
      if (!body?.name || !body?.url) {
        res.status(400).json({ error: 'Webhook name and URL are required.' });
        return;
      }
      res.json(
        await resolveRuntime(req).upsertWebhook({
          id: body.id,
          name: body.name,
          url: body.url,
          secretHeader: body.secretHeader,
          events: body.events,
          enabled: body.enabled,
        })
      );
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Webhook validation error.' });
    }
  });

  router.delete('/bot/webhooks/:id', (req: Request, res: Response) => {
    const id = String(req.params.id ?? '').trim();
    res.json(resolveRuntime(req).deleteWebhook(id));
  });

  router.post('/bot/webhooks/:id/test', async (req: Request, res: Response) => {
    try {
      const id = String(req.params.id ?? '').trim();
      res.json(await resolveRuntime(req).testWebhook(id));
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to test webhook.' });
    }
  });

  router.get('/bot/profiles', (req: Request, res: Response) => {
    res.json(resolveRuntime(req).listProfiles());
  });

  router.post('/bot/profiles', (req: Request, res: Response) => {
    try {
      const name = String(req.body?.name ?? '').trim();
      const description = typeof req.body?.description === 'string' ? req.body.description : '';
      if (!name) {
        res.status(400).json({ error: 'Profile name is required.' });
        return;
      }
      res.json(resolveRuntime(req).saveCurrentAsProfile(name, description));
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to save profile.' });
    }
  });

  router.post('/bot/profiles/:id/apply', (req: Request, res: Response) => {
    try {
      const id = String(req.params.id ?? '').trim();
      res.json(resolveRuntime(req).applyProfile(id));
    } catch (err) {
      res.status(404).json({ error: err instanceof Error ? err.message : 'Profile not found.' });
    }
  });

  router.delete('/bot/profiles/:id', (req: Request, res: Response) => {
    const id = String(req.params.id ?? '').trim();
    res.json(resolveRuntime(req).deleteProfile(id));
  });

  router.get('/bot/templates', (req: Request, res: Response) => {
    res.json(resolveRuntime(req).listTemplates());
  });

  router.post('/bot/templates', (req: Request, res: Response) => {
    try {
      const body = req.body as { id?: string; name?: string; category?: string; content?: string };
      if (!body?.name || !body?.content) {
        res.status(400).json({ error: 'Template name and content are required.' });
        return;
      }
      res.json(
        resolveRuntime(req).upsertTemplate({
          id: body.id,
          name: body.name,
          category: body.category,
          content: body.content,
        })
      );
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to save template.' });
    }
  });

  router.delete('/bot/templates/:id', (req: Request, res: Response) => {
    const id = String(req.params.id ?? '').trim();
    res.json(resolveRuntime(req).deleteTemplate(id));
  });

  router.get('/bot/broadcasts', (req: Request, res: Response) => {
    res.json(resolveRuntime(req).listBroadcasts());
  });

  router.post('/bot/broadcasts', async (req: Request, res: Response) => {
    try {
      const body = req.body as {
        title?: string;
        targets?: string[];
        messageText?: string;
        delayMs?: number;
        minDelayMs?: number;
        maxDelayMs?: number;
      };
      if (!body || !Array.isArray(body.targets) || !body.messageText) {
        res.status(400).json({ error: 'targets array and messageText are required.' });
        return;
      }
      res.json(
        await resolveRuntime(req).runBroadcast({
          title: body.title,
          targets: body.targets,
          messageText: body.messageText,
          delayMs: body.delayMs,
          minDelayMs: body.minDelayMs,
          maxDelayMs: body.maxDelayMs,
        })
      );
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Broadcast failed.' });
    }
  });

  // --- Security, Backups, Analytics, System Monitor, Docs & Optional AI ---
  router.get('/bot/security', (req: Request, res: Response) => {
    res.json(resolveRuntime(req).getSecurityAuditLogs());
  });

  router.get('/bot/backups', (req: Request, res: Response) => {
    res.json(resolveRuntime(req).listBackups());
  });

  router.post('/bot/backups', (req: Request, res: Response) => {
    const created = resolveRuntime(req).createBackupSnapshot();
    res.json(created.record);
  });

  router.get('/bot/backups/:id/download', (req: Request, res: Response) => {
    const id = String(req.params.id ?? '').trim();
    const file = resolveRuntime(req).getBackupFile(id);
    if (!file) {
      res.status(404).json({ error: 'Backup record not found.' });
      return;
    }
    const safeName = getSafeDownloadFilename(file.record.fileName, 'cuyara_backup.json');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${safeName}"`);
    res.sendFile(file.absPath);
  });

  router.post('/bot/backups/restore', (req: Request, res: Response) => {
    try {
      const body = req.body;
      if (!body || typeof body !== 'object' || Array.isArray(body)) {
        res.status(400).json({ error: 'Invalid backup bundle JSON.' });
        return;
      }
      res.json(resolveRuntime(req).restoreBackupPayload(body));
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to restore backup.' });
    }
  });

  router.post('/bot/backups/encrypted-export', (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as { passphrase?: string };
      if (!body.passphrase || typeof body.passphrase !== 'string') {
        res.status(400).json({ error: 'Password backup wajib diisi (minimal 8 karakter).' });
        return;
      }
      res.json(resolveRuntime(req).exportEncryptedBackup(body.passphrase));
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Gagal membuat backup terenkripsi.',
      });
    }
  });

  router.post('/bot/backups/encrypted-restore', (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as { envelope?: unknown; passphrase?: string };
      if (!body.envelope || !body.passphrase || typeof body.passphrase !== 'string') {
        res.status(400).json({ error: 'File backup terenkripsi dan password wajib diisi.' });
        return;
      }
      res.json(resolveRuntime(req).restoreEncryptedBackup(body.envelope, body.passphrase));
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Gagal memulihkan backup terenkripsi.',
      });
    }
  });

  // --- Encrypted Config & Workflow Migration (Excludes WhatsApp Session & Secrets) ---
  router.post('/bot/migration/export', (req: AuthenticatedRequest, res: Response) => {
    if (!requireAdmin(req, res)) return;
    try {
      const body = (req.body ?? {}) as {
        passphrase?: string;
        includeSections?: import('./configMigration.ts').MigrationSectionId[];
      };
      if (!body.passphrase || typeof body.passphrase !== 'string') {
        res.status(400).json({
          error: 'Passphrase migrasi wajib diisi (8-128 karakter).',
          code: 'INVALID_PASSPHRASE',
        });
        return;
      }
      res.json(resolveRuntime(req).exportEncryptedConfigMigration(body.passphrase, body.includeSections));
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Gagal mengekspor bundel migrasi konfigurasi.',
        code: err instanceof ConfigMigrationError ? err.code : 'APPLY_FAILED',
      });
    }
  });

  router.post('/bot/migration/preview', (req: AuthenticatedRequest, res: Response) => {
    if (!requireAdmin(req, res)) return;
    try {
      const body = (req.body ?? {}) as {
        envelope?: unknown;
        payload?: unknown;
        rawText?: unknown;
        passphrase?: string;
      };
      const target = body.envelope ?? body.payload ?? body.rawText;
      if (!target) {
        res.status(400).json({
          error: 'Berkas migrasi (envelope atau payload) wajib disertakan.',
          code: 'CORRUPT_FILE',
        });
        return;
      }
      res.json(resolveRuntime(req).previewEncryptedConfigMigration(target, body.passphrase));
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Gagal memvalidasi atau mempratinjau berkas migrasi.',
        code: err instanceof ConfigMigrationError ? err.code : 'CORRUPT_FILE',
      });
    }
  });

  router.post('/bot/migration/import', async (req: AuthenticatedRequest, res: Response) => {
    if (!requireAdmin(req, res)) return;
    try {
      const body = (req.body ?? {}) as {
        envelope?: unknown;
        payload?: unknown;
        rawText?: unknown;
        passphrase?: string;
        conflictStrategy?: import('./configMigration.ts').MigrationConflictStrategy;
        selectedSections?: import('./configMigration.ts').MigrationSectionId[];
      };
      const target = body.envelope ?? body.payload ?? body.rawText;
      if (!target) {
        res.status(400).json({
          error: 'Berkas migrasi (envelope atau payload) wajib disertakan.',
          code: 'CORRUPT_FILE',
        });
        return;
      }
      const strategy =
        body.conflictStrategy === 'OVERWRITE' ||
        body.conflictStrategy === 'RENAME_DUPLICATES' ||
        body.conflictStrategy === 'REPLACE_ALL'
          ? body.conflictStrategy
          : 'SKIP_EXISTING';
      const summary = await resolveRuntime(req).importEncryptedConfigMigration({
        envelopeOrPayload: target,
        passphrase: body.passphrase,
        conflictStrategy: strategy,
        selectedSections: body.selectedSections,
      });
      res.json(summary);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Gagal mengimpor bundel migrasi konfigurasi.',
        code: err instanceof ConfigMigrationError ? err.code : 'APPLY_FAILED',
      });
    }
  });

  // --- Separate Owner-Confirmed Encrypted WhatsApp Session Transfer ---
  router.post('/bot/session/transfer/export', (req: AuthenticatedRequest, res: Response) => {
    if (!requireAdmin(req, res)) return;
    try {
      const body = (req.body ?? {}) as {
        passphrase?: string;
        ownerConfirmedTransfer?: boolean;
      };
      const out = resolveRuntime(req).exportEncryptedSessionTransfer({
        passphrase: typeof body.passphrase === 'string' ? body.passphrase : '',
        ownerConfirmedTransfer: body.ownerConfirmedTransfer === true,
      });
      res.json(out);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Gagal mengekspor bundel transfer sesi WhatsApp.',
        code: err instanceof SessionTransferError ? err.code : 'APPLY_FAILED',
      });
    }
  });

  router.post('/bot/session/transfer/import', async (req: AuthenticatedRequest, res: Response) => {
    if (!requireAdmin(req, res)) return;
    try {
      const body = (req.body ?? {}) as {
        envelope?: unknown;
        rawText?: unknown;
        passphrase?: string;
        ownerConfirmedTransfer?: boolean;
      };
      const target = body.envelope ?? body.rawText;
      if (!target) {
        res.status(400).json({
          error: 'Berkas transfer sesi WhatsApp wajib disertakan.',
          code: 'CORRUPT_FILE',
        });
        return;
      }
      const result = await resolveRuntime(req).importEncryptedSessionTransfer({
        envelopeOrRaw: target,
        passphrase: typeof body.passphrase === 'string' ? body.passphrase : '',
        ownerConfirmedTransfer: body.ownerConfirmedTransfer === true,
      });
      res.json(result);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Gagal mengimpor bundel transfer sesi WhatsApp.',
        code: err instanceof SessionTransferError ? err.code : 'APPLY_FAILED',
      });
    }
  });

  // --- Unified Full Migration (Multi-Bot Config + WhatsApp Sessions) ---
  router.post('/system/migration/full/export', (req: AuthenticatedRequest, res: Response) => {
    if (!requireAdmin(req, res)) return;
    if (!manager) {
      res.status(400).json({ error: 'MultiBotManager tidak tersedia pada host ini.', code: 'APPLY_FAILED' });
      return;
    }
    try {
      const body = (req.body ?? {}) as { passphrase?: string; ownerConfirmed?: boolean };
      const out = manager.exportFullMigrationBundle({
        passphrase: typeof body.passphrase === 'string' ? body.passphrase : '',
        ownerConfirmed: body.ownerConfirmed === true,
      });
      res.json(out);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Gagal mengekspor arsip migrasi penuh.',
        code: err instanceof FullMigrationError ? err.code : 'APPLY_FAILED',
      });
    }
  });

  router.post('/system/migration/full/preview', (req: AuthenticatedRequest, res: Response) => {
    if (!requireAdmin(req, res)) return;
    if (!manager) {
      res.status(400).json({ error: 'MultiBotManager tidak tersedia pada host ini.', code: 'CORRUPT_FILE' });
      return;
    }
    try {
      const body = (req.body ?? {}) as {
        envelope?: unknown;
        rawText?: unknown;
        passphrase?: string;
        ownerConfirmed?: boolean;
      };
      const target = body.envelope ?? body.rawText;
      if (!target) {
        res.status(400).json({ error: 'Berkas arsip migrasi penuh wajib disertakan.', code: 'CORRUPT_FILE' });
        return;
      }
      const preview = manager.previewFullMigrationBundle({
        envelopeOrRaw: target,
        passphrase: typeof body.passphrase === 'string' ? body.passphrase : '',
        ownerConfirmed: body.ownerConfirmed === true,
      });
      res.json(preview);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Gagal memvalidasi arsip migrasi penuh.',
        code: err instanceof FullMigrationError ? err.code : 'CORRUPT_FILE',
      });
    }
  });

  router.post('/system/migration/full/import', async (req: AuthenticatedRequest, res: Response) => {
    if (!requireAdmin(req, res)) return;
    if (!manager) {
      res.status(400).json({ error: 'MultiBotManager tidak tersedia pada host ini.', code: 'APPLY_FAILED' });
      return;
    }
    try {
      const body = (req.body ?? {}) as {
        envelope?: unknown;
        rawText?: unknown;
        passphrase?: string;
        ownerConfirmed?: boolean;
        autoReconnect?: boolean;
      };
      const target = body.envelope ?? body.rawText;
      if (!target) {
        res.status(400).json({ error: 'Berkas arsip migrasi penuh wajib disertakan.', code: 'CORRUPT_FILE' });
        return;
      }
      const result = await manager.importFullMigrationBundle({
        envelopeOrRaw: target,
        passphrase: typeof body.passphrase === 'string' ? body.passphrase : '',
        ownerConfirmed: body.ownerConfirmed === true,
        autoReconnect: body.autoReconnect !== false,
      });
      res.json(result);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Gagal memulihkan arsip migrasi penuh.',
        code: err instanceof FullMigrationError ? err.code : 'APPLY_FAILED',
      });
    }
  });

  router.get('/bot/analytics', (req: Request, res: Response) => {
    res.json(resolveRuntime(req).getAnalyticsSnapshot());
  });

  router.get('/bot/monitor', (req: Request, res: Response) => {
    res.json(resolveRuntime(req).getSystemMonitorSnapshot());
  });

  // --- Runtime Intelligence, Incident Tracing & Self-Healing ---
  router.get('/system/intelligence', (req: AuthenticatedRequest, res: Response) => {
    if (!runtimeIntelligence) {
      res.status(404).json({ error: 'Runtime Intelligence hanya tersedia pada host Multi-Bot Core.' });
      return;
    }
    try {
      const scope = resolveDiagnosticScope(req);
      const effectiveSet =
        scope.scopedBotId && !scope.allowedBotIds
          ? new Set([scope.scopedBotId])
          : scope.allowedBotIds;
      res.json(scopeIntelligenceSnapshot(runtimeIntelligence.getSnapshot(), effectiveSet));
    } catch (err) {
      sendRouteError(res, err, 403, 'Akses diagnostik runtime ditolak.');
    }
  });

  router.get('/system/intelligence/report', (req: AuthenticatedRequest, res: Response) => {
    if (!runtimeIntelligence) {
      res.status(404).json({ error: 'Runtime Intelligence hanya tersedia pada host Multi-Bot Core.' });
      return;
    }
    try {
      const scope = resolveDiagnosticScope(req);
      const report = runtimeIntelligence.buildSanitizedDiagnosticReport();
      const effectiveSet =
        scope.scopedBotId && !scope.allowedBotIds
          ? new Set([scope.scopedBotId])
          : scope.allowedBotIds;
      const scopedReport = effectiveSet
        ? {
            ...report,
            snapshot: scopeIntelligenceSnapshot(report.snapshot, effectiveSet),
          }
        : report;
      if (req.query.download === '1' || req.query.download === 'true') {
        res.setHeader(
          'Content-Disposition',
          `attachment; filename="cuyara-core-diagnostics-${Date.now()}.json"`
        );
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.send(JSON.stringify(scopedReport, null, 2));
        return;
      }
      res.json(scopedReport);
    } catch (err) {
      sendRouteError(res, err, 403, 'Akses laporan diagnostik ditolak.');
    }
  });

  router.get('/system/traces', (req: AuthenticatedRequest, res: Response) => {
    try {
      const scope = resolveDiagnosticScope(req);
      const traceStore = resolveIncidentTraceStore();
      const statusRaw = typeof req.query.status === 'string' ? req.query.status.trim().toUpperCase() : '';
      const mappedStatus =
        statusRaw === 'RUNNING' ? 'ACTIVE' : statusRaw;
      const allowedStatuses = new Set(['ALL', 'ACTIVE', 'RETRYING', 'COMPLETED', 'FAILED', 'CANCELLED']);
      const status = (allowedStatuses.has(mappedStatus) ? mappedStatus : 'ALL') as
        | JobTraceFinalStatus
        | 'ALL';
      const errorCategoryRaw =
        typeof req.query.errorCategory === 'string'
          ? req.query.errorCategory.trim().toUpperCase()
          : 'ALL';
      const jobType = typeof req.query.jobType === 'string' ? req.query.jobType.trim() : '';
      const failedOnly =
        req.query.failedOnly === '1' || req.query.failedOnly === 'true';
      const limitRaw = typeof req.query.limit === 'string' ? Number(req.query.limit) : undefined;

      const snapshot = traceStore.queryTraces({
        botId: scope.scopedBotId || undefined,
        allowedBotIds: scope.allowedBotIds ?? undefined,
        status,
        errorCategory: (errorCategoryRaw || 'ALL') as CoreErrorCategory | 'ALL',
        jobType: jobType || undefined,
        failedOnly,
        limit: Number.isFinite(limitRaw) ? limitRaw : undefined,
      });
      res.json(snapshot);
    } catch (err) {
      sendRouteError(res, err, 403, 'Akses job trace ditolak.');
    }
  });

  router.get('/system/traces/:traceId', (req: AuthenticatedRequest, res: Response) => {
    try {
      const scope = resolveDiagnosticScope(req);
      const traceStore = resolveIncidentTraceStore();
      const traceId = String(req.params.traceId ?? '').trim();
      const trace = traceStore.getTraceById(traceId);
      if (!trace) {
        res.status(404).json({ error: 'Job trace tidak ditemukan.' });
        return;
      }
      if (scope.allowedBotIds && !scope.allowedBotIds.has(trace.botId)) {
        throw new BotAccessDeniedError(
          `Token atau akun ini tidak memiliki akses ke trace milik bot "${trace.botId}".`
        );
      }
      if (scope.scopedBotId && trace.botId !== scope.scopedBotId) {
        throw new BotAccessDeniedError(
          `Trace ini milik bot "${trace.botId}", bukan "${scope.scopedBotId}".`
        );
      }
      res.json({ trace });
    } catch (err) {
      sendRouteError(res, err, 403, 'Akses detail job trace ditolak.');
    }
  });

  router.get('/system/incidents/overview', (req: AuthenticatedRequest, res: Response) => {
    try {
      const scope = resolveDiagnosticScope(req);
      const traceStore = resolveIncidentTraceStore();
      const limitRaw = typeof req.query.limit === 'string' ? Number(req.query.limit) : undefined;
      const overview = traceStore.getIncidentOverview({
        botId: scope.scopedBotId || undefined,
        allowedBotIds: scope.allowedBotIds ?? undefined,
        limit: Number.isFinite(limitRaw) ? limitRaw : undefined,
      });
      res.json(overview);
    } catch (err) {
      sendRouteError(res, err, 403, 'Akses ringkasan insiden ditolak.');
    }
  });

  router.get('/system/telemetry', (req: AuthenticatedRequest, res: Response) => {
    const bus = manager ? manager.getTelemetryBus() : undefined;
    if (!manager || !bus) {
      res.status(404).json({ error: 'Telemetry event bus hanya tersedia pada host Multi-Bot Core.' });
      return;
    }
    try {
      const scope = resolveDiagnosticScope(req);
      const sourceRaw = typeof req.query.source === 'string' ? req.query.source.trim().toUpperCase() : '';
      const severityRaw = typeof req.query.severity === 'string' ? req.query.severity.trim().toUpperCase() : '';
      const correlationId = typeof req.query.correlationId === 'string' ? req.query.correlationId.trim() : undefined;
      const limitRaw = typeof req.query.limit === 'string' ? Number(req.query.limit) : undefined;
      const queryResult = bus.query({
        source: (sourceRaw && sourceRaw !== 'ALL' ? sourceRaw : undefined) as import('./types.ts').TelemetryEventSource | undefined,
        severity: (severityRaw && severityRaw !== 'ALL' ? severityRaw : undefined) as import('./types.ts').TelemetryEventSeverity | undefined,
        botId: scope.scopedBotId || undefined,
        correlationId: correlationId || undefined,
        limit: Number.isFinite(limitRaw) ? limitRaw : undefined,
      });

      if (scope.allowedBotIds) {
        const filteredEvents = queryResult.events.filter(
          (evt) => Boolean(evt.botId) && scope.allowedBotIds!.has(evt.botId!)
        );
        res.json({
          ...queryResult,
          total: filteredEvents.length,
          events: filteredEvents,
        });
        return;
      }

      res.json(queryResult);
    } catch (err) {
      sendRouteError(res, err, 403, 'Akses telemetri bot ditolak.');
    }
  });

  router.post('/system/intelligence/recover', async (req: AuthenticatedRequest, res: Response) => {
    if (!requireAdmin(req, res)) return;
    if (!runtimeIntelligence) {
      res.status(404).json({ error: 'Runtime Intelligence hanya tersedia pada host Multi-Bot Core.' });
      return;
    }
    try {
      const actionRaw = String(req.body?.action ?? 'AUTO').toUpperCase();
      const allowedActions = new Set([
        'AUTO',
        'RECONNECT_WA',
        'RECOVER_PLUGINS',
        'SAFE_RUNTIME_RESTART',
        'SYNC_STATE',
        'THROTTLE_QUEUES',
      ]);
      const action = (allowedActions.has(actionRaw) ? actionRaw : 'AUTO') as
        | 'AUTO'
        | 'RECONNECT_WA'
        | 'RECOVER_PLUGINS'
        | 'SAFE_RUNTIME_RESTART'
        | 'SYNC_STATE'
        | 'THROTTLE_QUEUES';
      const botId = typeof req.body?.botId === 'string' ? req.body.botId.trim() || undefined : undefined;
      const result = await runtimeIntelligence.executeRecovery({
        action,
        botId,
        forceOverride: Boolean(req.body?.forceOverride),
        reason: typeof req.body?.reason === 'string' ? req.body.reason : undefined,
      });
      res.status(result.blockedByCrashLoop ? 423 : 200).json(result);
    } catch (err) {
      sendRouteError(res, err, 500, 'Gagal menjalankan pemulihan runtime otomatis.');
    }
  });

  router.post('/system/intelligence/crash-loop/override', (req: AuthenticatedRequest, res: Response) => {
    if (!requireAdmin(req, res)) return;
    if (!runtimeIntelligence) {
      res.status(404).json({ error: 'Runtime Intelligence hanya tersedia pada host Multi-Bot Core.' });
      return;
    }
    const note = typeof req.body?.note === 'string' ? req.body.note : 'Manual crash-loop override from Control Center';
    const botId = typeof req.body?.botId === 'string' ? req.body.botId.trim() || undefined : undefined;
    res.json({ ok: true, snapshot: runtimeIntelligence.manualOverrideCrashLoop(note, botId) });
  });

  router.get('/system/ops-summary', (req: AuthenticatedRequest, res: Response) => {
    try {
      const scope = resolveDiagnosticScope(req);
      const life = getLifecycleStatus();
      const allRuntimes = manager ? manager.listRuntimes() : [runtimeOrManager as WhatsAppBotRuntime];
      const scopedSet =
        scope.scopedBotId && !scope.allowedBotIds
          ? new Set([scope.scopedBotId])
          : scope.allowedBotIds;
      const runtimesList = scopedSet
        ? allRuntimes.filter((rt) => scopedSet.has(rt.getInfo().botId || 'default'))
        : allRuntimes;
      const waConnectedCount = runtimesList.filter((rt) => rt.getInfo().connectionState === 'CONNECTED').length;
      const intelSnap = runtimeIntelligence?.getSnapshot() ?? null;
      const lanSnap = lanDashboard?.getStatus() ?? null;
      const remoteSnap = remoteControl?.getStatusSnapshot() ?? null;
      const memRssMb = Math.round(process.memoryUsage().rss / (1024 * 1024));

      const summary: SystemOpsSummarySnapshot = {
        capturedAtMs: Date.now(),
        lifecycleState: life.lifecycleState,
        uptimeMs: Math.max(0, Date.now() - SERVER_BOOT_TIME_MS),
        waConnectedCount,
        waTotalCount: runtimesList.length,
        remoteMode: remoteSnap?.config.mode ?? 'DISABLED',
        remoteTunnelState: remoteSnap?.tunnel.state ?? 'DISABLED',
        remoteOnlineDevices: remoteSnap?.onlineDeviceCount ?? 0,
        remoteActiveDevices: remoteSnap?.activeDeviceCount ?? 0,
        lanRunning: Boolean(lanSnap?.running),
        lanActiveTokens: lanSnap?.activeTokenCount ?? 0,
        memoryRssMb: intelSnap?.resources.memoryRssMb ?? memRssMb,
        osRamUsedPercent: intelSnap?.resources.osRamUsedPercent ?? 0,
        cpuPercent: intelSnap?.resources.cpuPercent ?? 0,
        eventLoopLagMs: intelSnap?.resources.eventLoopLagMs ?? 0,
        healthScore: intelSnap?.healthScore ?? (life.ready ? 100 : 50),
        healthGrade: intelSnap?.healthGrade ?? (life.ready ? 'OPTIMAL' : 'DEGRADED'),
        ...(intelSnap?.diagnosis ? { diagnosis: intelSnap.diagnosis } : {}),
      };
      res.json(summary);
    } catch (err) {
      sendRouteError(res, err, 403, 'Akses ringkasan operasi sistem ditolak.');
    }
  });

  // --- CUYARA Plugins Store ---
  router.get('/bot/plugins/store', (req: AuthenticatedRequest, res: Response) => {
    res.json(resolveRuntime(req).getPluginStoreSnapshot());
  });

  router.post('/bot/plugins/store/:id/install', async (req: AuthenticatedRequest, res: Response) => {
    if (!requireAdmin(req, res)) return;
    try {
      const id = String(req.params.id ?? '').trim();
      res.json(await resolveRuntime(req).installStorePlugin(id));
    } catch (err) {
      sendRouteError(res, err, 400, 'Failed to install store plugin.');
    }
  });

  router.post('/bot/plugins/store/:id/toggle', async (req: AuthenticatedRequest, res: Response) => {
    if (!requireAdmin(req, res)) return;
    try {
      const id = String(req.params.id ?? '').trim();
      const enabled = Boolean(req.body?.enabled);
      res.json(await resolveRuntime(req).toggleStorePlugin(id, enabled));
    } catch (err) {
      sendRouteError(res, err, 400, 'Failed to toggle store plugin.');
    }
  });

  router.delete('/bot/plugins/store/:id', async (req: AuthenticatedRequest, res: Response) => {
    if (!requireAdmin(req, res)) return;
    try {
      const id = String(req.params.id ?? '').trim();
      res.json(await resolveRuntime(req).uninstallStorePlugin(id));
    } catch (err) {
      sendRouteError(res, err, 400, 'Failed to uninstall store plugin.');
    }
  });

  // --- AI Provider Settings (Encrypted AES-256-GCM, Per-User Tenant Isolated) ---
  const LAN_KEY_BLOCK_MSG =
    'Pengelolaan API Key hanya diizinkan langsung dari perangkat host Owner, bukan dari perangkat LAN atau Remote.';

  router.get('/bot/ai/settings', (req: AuthenticatedRequest, res: Response) => {
    const tenant = resolveTenant(req);
    const mgr = tenant ? tenant.aiSettings : resolveRuntime(req).getAiSettingsManager();
    const isRestrictedClient = Boolean(req.isLanClient || req.isRemoteClient);
    res.json({
      ...mgr.getPublicSettings({ redactMaskedKey: isRestrictedClient }),
      lanRestricted: isRestrictedClient,
    });
  });

  router.put('/bot/ai/settings', (req: AuthenticatedRequest, res: Response) => {
    try {
      const body = req.body as {
        activeProvider?: AiProviderId;
        enabled?: boolean;
        systemPrompt?: string;
        provider?: AiProviderId;
        apiKey?: string;
        model?: string;
        baseUrl?: string;
      };
      const isRestrictedClient = Boolean(req.isLanClient || req.isRemoteClient);
      if (isRestrictedClient && typeof body?.apiKey === 'string' && body.apiKey.trim().length > 0) {
        res.status(403).json({
          error: LAN_KEY_BLOCK_MSG,
          code: 'LAN_KEY_ACCESS_BLOCKED',
        });
        return;
      }
      const tenant = resolveTenant(req);
      const mgr = tenant ? tenant.aiSettings : resolveRuntime(req).getAiSettingsManager();
      mgr.updateSettings(body ?? {});
      res.json({
        ...mgr.getPublicSettings({ redactMaskedKey: isRestrictedClient }),
        lanRestricted: isRestrictedClient,
      });
    } catch (err) {
      sendRouteError(res, err, 400, 'Failed to update AI settings.');
    }
  });

  router.post('/bot/ai/test', async (req: AuthenticatedRequest, res: Response) => {
    try {
      if (req.isLanClient || req.isRemoteClient) {
        res.status(403).json({
          error: LAN_KEY_BLOCK_MSG,
          code: 'LAN_KEY_ACCESS_BLOCKED',
        });
        return;
      }
      const providerId = req.body?.provider as AiProviderId | undefined;
      const tenant = resolveTenant(req);
      const mgr = tenant ? tenant.aiSettings : resolveRuntime(req).getAiSettingsManager();
      res.json(await mgr.testConnection(providerId));
    } catch (err) {
      sendRouteError(res, err, 400, 'Failed to test AI connection.');
    }
  });

  router.delete('/bot/ai/settings/:provider', (req: AuthenticatedRequest, res: Response) => {
    if (req.isLanClient || req.isRemoteClient) {
      res.status(403).json({
        error: LAN_KEY_BLOCK_MSG,
        code: 'LAN_KEY_ACCESS_BLOCKED',
      });
      return;
    }
    const provider = String(req.params.provider ?? '').trim() as AiProviderId;
    const tenant = resolveTenant(req);
    const mgr = tenant ? tenant.aiSettings : resolveRuntime(req).getAiSettingsManager();
    res.json(mgr.deleteProviderKey(provider));
  });

  router.post('/bot/ai/reset', (req: AuthenticatedRequest, res: Response) => {
    if (req.isLanClient || req.isRemoteClient) {
      res.status(403).json({
        error: LAN_KEY_BLOCK_MSG,
        code: 'LAN_KEY_ACCESS_BLOCKED',
      });
      return;
    }
    const tenant = resolveTenant(req);
    const mgr = tenant ? tenant.aiSettings : resolveRuntime(req).getAiSettingsManager();
    res.json(mgr.resetAll());
  });

  // --- Centralized Image & Thumbnail Asset URL Management ---
  router.get('/bot/assets', (req: AuthenticatedRequest, res: Response) => {
    const mgr = resolveRuntime(req).getAssetConfigManager();
    res.setHeader('Cache-Control', 'no-store');
    res.json(mgr.getSnapshot());
  });

  router.post('/bot/assets/restore-defaults', (req: AuthenticatedRequest, res: Response) => {
    try {
      const mgr = resolveRuntime(req).getAssetConfigManager();
      res.json(mgr.restoreMenuDefaults());
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Gagal memulihkan default aset menu.',
      });
    }
  });

  router.post('/bot/assets/:key/upload-default', async (req: AuthenticatedRequest, res: Response) => {
    try {
      const key = String(req.params.key ?? '').trim();
      if (!isValidAssetConfigKey(key)) {
        res.status(400).json({ error: 'Kunci aset tidak valid.' });
        return;
      }
      const force = Boolean(req.body?.force);
      const mgr = resolveRuntime(req).getAssetConfigManager();
      const result = await mgr.uploadDefaultToCdn(key, { force });
      res.json(result);
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Gagal mengunggah aset default ke CDN.',
      });
    }
  });

  router.get('/bot/assets/:key/local', (req: AuthenticatedRequest, res: Response) => {
    const key = String(req.params.key ?? '').trim();
    if (
      !key ||
      key.includes('..') ||
      key.includes('/') ||
      key.includes('\\') ||
      key.includes('\0') ||
      !isValidAssetConfigKey(key)
    ) {
      res.status(400).json({ error: 'Kunci aset gambar tidak dikenali.' });
      return;
    }
    const mgr = resolveRuntime(req).getAssetConfigManager();
    const localAsset = mgr.getLocalAssetBuffer(key);
    if (!localAsset || localAsset.buffer.length === 0) {
      res.status(404).json({ error: 'File aset lokal default tidak ditemukan.' });
      return;
    }
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, max-age=300');
    res.setHeader('Content-Type', localAsset.mimeType || 'image/jpeg');
    res.send(localAsset.buffer);
  });

  router.put('/bot/assets/:key', async (req: AuthenticatedRequest, res: Response) => {
    try {
      const key = String(req.params.key ?? '').trim();
      if (!isValidAssetConfigKey(key)) {
        res.status(400).json({ error: 'Kunci aset gambar tidak dikenali.' });
        return;
      }
      const url = typeof req.body?.url === 'string' ? req.body.url : '';
      const mgr = resolveRuntime(req).getAssetConfigManager();
      const snapshot = await mgr.updateAssetUrl(key, url);
      res.json(snapshot);
    } catch (err) {
      sendRouteError(res, err, 400, 'Gagal memperbarui URL aset gambar.');
    }
  });

  router.post('/bot/assets/:key/test', async (req: AuthenticatedRequest, res: Response) => {
    try {
      const key = String(req.params.key ?? '').trim();
      if (!isValidAssetConfigKey(key)) {
        res.status(400).json({ error: 'Kunci aset gambar tidak dikenali.' });
        return;
      }
      const candidateUrl = typeof req.body?.url === 'string' ? req.body.url : undefined;
      const mgr = resolveRuntime(req).getAssetConfigManager();
      const result = await mgr.testAssetUrl(key, candidateUrl);
      res.json({ result, snapshot: mgr.getSnapshot() });
    } catch (err) {
      sendRouteError(res, err, 400, 'Gagal menguji URL aset gambar.');
    }
  });

  router.delete('/bot/assets/:key', async (req: AuthenticatedRequest, res: Response) => {
    try {
      const key = String(req.params.key ?? '').trim();
      if (!isValidAssetConfigKey(key)) {
        res.status(400).json({ error: 'Kunci aset gambar tidak dikenali.' });
        return;
      }
      const mgr = resolveRuntime(req).getAssetConfigManager();
      const snapshot = await mgr.updateAssetUrl(key, '');
      res.json(snapshot);
    } catch (err) {
      sendRouteError(res, err, 400, 'Gagal mereset URL aset gambar.');
    }
  });

  router.post('/bot/assets/:key/upload', async (req: AuthenticatedRequest, res: Response) => {
    try {
      const key = String(req.params.key ?? '').trim();
      if (!isValidAssetConfigKey(key)) {
        res.status(400).json({ error: 'Kunci aset gambar tidak dikenali.' });
        return;
      }
      const rawBase64 = typeof req.body?.imageBase64 === 'string' ? req.body.imageBase64.trim() : '';
      if (!rawBase64) {
        res.status(400).json({ error: 'Data gambar base64 wajib diisi.' });
        return;
      }
      const stripped = rawBase64.replace(/^data:image\/[a-zA-Z0-9.+-]+;base64,/, '');
      const buf = Buffer.from(stripped, 'base64');
      if (buf.length === 0 || buf.length > 5 * 1024 * 1024) {
        res.status(400).json({ error: 'Ukuran gambar harus di antara 1 byte hingga 5 MB.' });
        return;
      }
      const fileName =
        typeof req.body?.fileName === 'string' && req.body.fileName.trim()
          ? req.body.fileName.trim().slice(0, 80)
          : `${key.toLowerCase()}.jpg`;
      const mimeType =
        typeof req.body?.mimeType === 'string' && req.body.mimeType.startsWith('image/')
          ? req.body.mimeType.trim().slice(0, 64)
          : 'image/jpeg';
      const mgr = resolveRuntime(req).getAssetConfigManager();
      const out = await mgr.uploadAndBindAsset({
        key,
        buffer: buf,
        fileName,
        mimeType,
      });
      res.json({
        upload: {
          hostedUrl: out.upload.hostedUrl,
          providerLabel: out.upload.providerLabel,
          deduplicated: out.upload.deduplicated,
          uploadStatus: out.upload.uploadStatus,
        },
        snapshot: out.snapshot,
      });
    } catch (err) {
      sendRouteError(res, err, 400, 'Gagal mengunggah gambar ke image hosting.');
    }
  });


  router.get('/bot/docs/user-guide', (_req: Request, res: Response) => {
    try {
      const guidePath = resolveSafeSubpath(path.resolve(process.cwd(), 'docs'), 'USER_GUIDE.md');
      const content = fs.existsSync(guidePath)
        ? fs.readFileSync(guidePath, 'utf8')
        : '# WA AGENT User Guide\nDokumentasi belum tersedia.';
      res.json({ content });
    } catch {
      res.status(500).json({ error: 'Failed to read user guide.' });
    }
  });

  router.get('/bot/docs/plugin-guide', (_req: Request, res: Response) => {
    try {
      const guidePath = resolveSafeSubpath(path.resolve(process.cwd(), 'docs'), 'PLUGIN_DEVELOPER_GUIDE.md');
      const content = fs.existsSync(guidePath)
        ? fs.readFileSync(guidePath, 'utf8')
        : '# WA AGENT Plugin Developer Guide\nDokumentasi belum tersedia.';
      res.json({ content });
    } catch {
      res.status(500).json({ error: 'Failed to read plugin developer guide.' });
    }
  });

  router.post('/bot/ai/assist', async (req: Request, res: Response) => {
    try {
      const body = req.body as {
        mode?: AiAssistMode;
        promptText?: string;
        language?: 'id' | 'en';
      };
      const allowedModes = new Set<AiAssistMode>([
        'DRAFT_REPLY',
        'SUMMARIZE',
        'SUGGEST_WORKFLOW',
        'WHATSAPP_QA',
        'TROUBLESHOOT',
        'DIAGNOSE',
        'ACTIVITY_ANALYSIS',
        'PLUGIN_ASSIST',
      ]);
      const mode: AiAssistMode =
        body?.mode && allowedModes.has(body.mode) ? body.mode : 'DRAFT_REPLY';
      const promptText = String(body?.promptText ?? '').trim();
      if (!promptText) {
        res.status(400).json({ error: 'promptText is required.' });
        return;
      }
      res.json(
        await resolveRuntime(req).runAiAssist({
          mode,
          promptText,
          language: body?.language === 'en' ? 'en' : 'id',
        })
      );
    } catch (err) {
      const cleanMessage = sanitizeLogText(
        err instanceof Error ? err.message : 'AI assist failed.'
      );
      const meta = mapGeminiErrorMetadata(err, cleanMessage);
      res.status(meta.httpStatus).json({
        error: cleanMessage,
        code: meta.code,
        errorDomain: 'GEMINI',
        geminiStatus: meta.geminiStatus,
      });
    }
  });

  router.post('/bot/ai/workflow-draft', async (req: Request, res: Response) => {
    try {
      const body = req.body as {
        promptText?: string;
        language?: 'id' | 'en';
      };
      const promptText = String(body?.promptText ?? '').trim();
      if (!promptText) {
        res.status(400).json({ error: 'promptText is required.' });
        return;
      }
      res.json(
        await resolveRuntime(req).generateAiWorkflowDraft({
          promptText,
          language: body?.language === 'en' ? 'en' : 'id',
        })
      );
    } catch (err) {
      const cleanMessage = sanitizeLogText(
        err instanceof Error ? err.message : 'AI workflow draft failed.'
      );
      const meta = mapGeminiErrorMetadata(err, cleanMessage);
      res.status(meta.httpStatus).json({
        error: cleanMessage,
        code: meta.code,
        errorDomain: 'GEMINI',
        geminiStatus: meta.geminiStatus,
      });
    }
  });

  // --- WhatsApp Channel Auto-Follow ---
  router.get('/bot/newsletter', (req: Request, res: Response) => {
    res.json(resolveRuntime(req).getNewsletterAutoFollowSnapshot());
  });

  router.post('/bot/newsletter/run', async (req: Request, res: Response) => {
    try {
      const snapshot = await resolveRuntime(req).runNewsletterAutoFollowNow();
      res.json(snapshot);
    } catch (err) {
      sendRouteError(res, err, 400, 'Gagal menjalankan Auto-Follow Channel.');
    }
  });

  router.post('/bot/newsletter/channels', (req: Request, res: Response) => {
    try {
      const target = typeof req.body?.target === 'string' ? req.body.target : '';
      const snapshot = resolveRuntime(req).addNewsletterChannel(target);
      res.json(snapshot);
    } catch (err) {
      sendRouteError(res, err, 400, 'Gagal menambahkan target WhatsApp Channel.');
    }
  });

  router.delete('/bot/newsletter/channels/:id', (req: Request, res: Response) => {
    try {
      const id = decodeURIComponent(String(req.params.id ?? '').trim());
      const snapshot = resolveRuntime(req).removeNewsletterChannel(id);
      res.json(snapshot);
    } catch (err) {
      sendRouteError(res, err, 400, 'Gagal menghapus target WhatsApp Channel.');
    }
  });

  // --- Story, Commands & Logs ---
  router.post('/bot/story', async (req: Request, res: Response) => {
    const payload = req.body as PostStoryPayload | undefined;
    if (!payload || typeof payload !== 'object' || !payload.type) {
      res.status(400).json({ error: 'Invalid post story payload.' });
      return;
    }
    try {
      const result = await resolveRuntime(req).postStory(payload);
      res.json(result);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to post story.' });
    }
  });

  router.get('/bot/commands', (_req: Request, res: Response) => {
    res.json(REGISTERED_COMMANDS);
  });

  router.post('/bot/commands/execute', async (req: Request, res: Response) => {
    const commandText = typeof req.body?.commandText === 'string' ? req.body.commandText : '';
    const result = await resolveRuntime(req).executeCommand(commandText);
    res.json(result);
  });

  router.get('/bot/logs', (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const allLogs = resolveRuntime(req).getLogs();
    const rawLimit = req.query.limit;
    if (rawLimit !== undefined) {
      const numericLimit = Number(rawLimit);
      const parsedLimit =
        Number.isFinite(numericLimit) && numericLimit > 0
          ? Math.min(500, Math.floor(numericLimit))
          : 250;
      res.json(allLogs.slice(0, parsedLimit));
      return;
    }
    res.json(allLogs.length > 500 ? allLogs.slice(0, 500) : allLogs);
  });

  router.delete('/bot/logs', (req: AuthenticatedRequest, res: Response) => {
    resolveRuntime(req).clearLogs();
    res.json({ cleared: true });
  });


  router.use((req: Request, res: Response) => {
    res.status(404).json({
      error: `Endpoint API (${req.method} /api${req.path}) tidak ditemukan pada server WA AGENT.`,
      code: 'API_ENDPOINT_NOT_FOUND',
      endpoint: `/api${req.path}`,
    });
  });

  router.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    sendRouteError(res, err, 400, 'Terjadi kesalahan pada server.');
  });

  return router;
}
