import 'dotenv/config';
import crypto from 'node:crypto';
import express from 'express';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer, type WebSocket } from 'ws';
import { createBotApiRouter, type ApiServerLifecycleInfo } from './server/apiController.ts';
import { CuyaraCookieSessionManager } from './server/cookieSession.ts';
import {
  detectLanIpv4Addresses,
  isLoopbackIp,
  isPrivateLanIp,
  LanDashboardTokenManager,
  type LanDashboardController,
  type LanDashboardStatusSnapshot,
} from './server/localSecurityManager.ts';
import { BotAccessDeniedError, MultiBotManager } from './server/multiBotManager.ts';
import {
  isWorkersDevUrl,
  RemoteControlManager,
  resolveCanonicalRemoteProxyOrigin,
} from './server/remoteControlManager.ts';
import { RemoteRelayHub } from './server/remoteRelayHub.ts';
import { RemoteTunnelClient } from './server/remoteTunnelClient.ts';
import {
  classifyRuntimeError,
  generateRuntimeInstanceId,
  logSafeLifecycleEvent,
  RuntimeLifecycleSupervisor,
  type AndroidRuntimeHostBridge,
} from './server/runtimeLifecycle.ts';
import {
  cleanupStaleTempWorkspaces,
  ensureTempRoot,
  setTempDirectoryObserver,
} from './server/tempDirectoryManager.ts';
import type { UserRole } from './server/userAuthManager.ts';
import type { WhatsAppBotRuntime } from './server/whatsappRuntime.ts';

const resolvedFilename =
  typeof __filename === 'string' && __filename
    ? __filename
    : typeof import.meta?.url === 'string' && import.meta.url
    ? fileURLToPath(import.meta.url)
    : path.resolve('server.ts');
const resolvedDirname =
  typeof __dirname === 'string' && __dirname ? __dirname : path.dirname(resolvedFilename);

export interface CuyaraServerHandle {
  app: express.Express;
  server: http.Server;
  port: number;
  host: string;
  runtime: WhatsAppBotRuntime;
  multiBotManager: MultiBotManager;
  lanDashboard: LanDashboardController;
  remoteControl: RemoteControlManager;
  remoteRelayHub: RemoteRelayHub | null;
  remoteTunnelClient: RemoteTunnelClient;
  close: () => Promise<void>;
}

function parseAllowedOrigins(): Set<string> {
  const configured = String(process.env.ALLOWED_ORIGINS ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const origins = new Set<string>(configured);
  const appUrl = String(process.env.APP_URL ?? '').trim();
  if (appUrl) {
    try {
      origins.add(new URL(appUrl).origin);
    } catch {
      // Ignore malformed optional APP_URL
    }
  }
  // Android APK WebViewAssetLoader origin
  origins.add('https://appassets.androidplatform.net');
  // Canonical Vercel reverse proxy origin for Remote Control Internet
  const canonicalRemoteOrigin = resolveCanonicalRemoteProxyOrigin();
  if (!isWorkersDevUrl(canonicalRemoteOrigin)) {
    try {
      origins.add(new URL(canonicalRemoteOrigin).origin);
    } catch {
      // Ignore malformed optional override
    }
  }
  return origins;
}

export async function startCuyaraServer(options?: {
  port?: number;
  host?: string;
  storageDir?: string;
  skipViteMiddleware?: boolean;
}): Promise<CuyaraServerHandle> {
  const isAndroidLocal = process.env.CUYARA_ANDROID_LOCAL_RUNTIME === '1';
  const rawPort = options?.port ?? (process.env.PORT !== undefined ? Number(process.env.PORT) : 3000);
  const port = Number.isFinite(rawPort) && rawPort >= 0 ? rawPort : 3000;
  const host = options?.host ?? (isAndroidLocal ? '127.0.0.1' : process.env.HOST || '0.0.0.0');
  const isProd = process.env.NODE_ENV === 'production';

  const instanceId =
    String(process.env.CUYARA_RUNTIME_INSTANCE_ID ?? '').trim() ||
    generateRuntimeInstanceId(isAndroidLocal ? 'android-node' : 'srv');
  const supervisor = new RuntimeLifecycleSupervisor({ instanceId });

  const getAndroidHost = (): AndroidRuntimeHostBridge | undefined =>
    (globalThis as unknown as { __cuyaraAndroidHost?: AndroidRuntimeHostBridge }).__cuyaraAndroidHost;

  logSafeLifecycleEvent('SERVER_BOOT_START', {
    instanceId: supervisor.instanceId,
    state: 'STARTING',
    extra: { host, requestedPort: port, isAndroidLocal },
  });

  setTempDirectoryObserver((evt) => {
    if (
      evt.event === 'TEMP_ROOT_RESOLVED' ||
      evt.event === 'TEMP_WORKSPACE_CLEANUP_FAILED' ||
      evt.event === 'TEMP_OPERATION_FAILED' ||
      evt.event === 'TEMP_ROOT_CANDIDATE_SKIPPED'
    ) {
      logSafeLifecycleEvent('TEMP_DIR_EVENT', {
        instanceId: supervisor.instanceId,
        state: supervisor.getSnapshot().lifecycleState,
        extra: {
          tempEvent: evt.event,
          feature: evt.feature,
          tempRoot: evt.tempRoot,
          workspaceName: evt.workspaceName,
          success: evt.success,
          errorCode: evt.errorCode,
        },
      });
    }
  });
  try {
    const resolvedTempRoot = ensureTempRoot({ feature: 'server-boot' });
    const staleSummary = cleanupStaleTempWorkspaces();
    if (staleSummary.removedCount > 0) {
      logSafeLifecycleEvent('TEMP_STALE_CLEANUP_DONE', {
        instanceId: supervisor.instanceId,
        state: supervisor.getSnapshot().lifecycleState,
        extra: {
          tempRoot: resolvedTempRoot,
          removedCount: staleSummary.removedCount,
        },
      });
    }
  } catch (tempErr) {
    supervisor.recordNonFatalWarning('tempDirectoryInit', tempErr);
  }

  const multiBotManager = new MultiBotManager(options?.storageDir);
  const userAuth = multiBotManager.getUserAuthManager();
  const ownerSecurity = multiBotManager.getLocalOwnerSecurity();
  const lanTokens = new LanDashboardTokenManager(multiBotManager.getStorageRootDir());
  const cookieSessions = new CuyaraCookieSessionManager(multiBotManager.getStorageRootDir());
  const remoteControl = new RemoteControlManager(multiBotManager.getStorageRootDir());
  multiBotManager.setRemoteControlManager(remoteControl);
  const remoteRelayCfg = remoteControl.getPublicRelayConfig();
  const remoteTunnelPub = remoteControl.getTunnelStatus({ redactRelayUrl: true });
  console.log(
    `[CUYARA-SELFCHECK] RemoteControlManager registered (enabled=${String(remoteRelayCfg.enabled)}, proxy=${remoteTunnelPub.remoteDashboardUrl || 'default'}, hostId=${remoteRelayCfg.hostId ? 'set' : 'auto'})`
  );
  const remoteRelayHub = process.env.CUYARA_REMOTE_RELAY_HUB === '0' ? null : new RemoteRelayHub();
  const internalRemoteTunnelSecret = crypto.randomBytes(24).toString('hex');
  const runtime = multiBotManager.getDefaultRuntime();
  const runtimeIntelligence = multiBotManager.getRuntimeIntelligence();
  runtimeIntelligence.setHooks({
    getLifecycleStatus: () => supervisor.getSnapshot(),
    requestSafeRuntimeRestart: async (reason) => {
      supervisor.markRecovering(reason);
      const reconnected = await multiBotManager.reconnectEnabledBots();
      const resumed = await multiBotManager.autoResumeEnabledBots();
      supervisor.markReady(primaryBoundPort || port);
      return {
        ok: true,
        detail: `Pemulihan aman selesai (${reconnected.reconnectedIds.length} reconnect, ${resumed.length} resume).`,
      };
    },
  });
  const app = express();
  app.disable('x-powered-by');

  const trustProxyRaw = String(process.env.TRUST_PROXY ?? (isProd ? '1' : '')).trim();
  if (trustProxyRaw === '1' || trustProxyRaw === 'true') {
    app.set('trust proxy', 1);
  }

  let primaryBoundPort = port;
  let lanServer: http.Server | null = null;
  let lanBoundPort = 0;

  const allowedOrigins = parseAllowedOrigins();
  const isOriginAllowed = (origin: string, hostHeader: string | undefined): boolean => {
    if (!origin) return false;
    if (isWorkersDevUrl(origin)) return false;
    const sameOriginHttp = hostHeader ? `http://${hostHeader}` : '';
    const sameOriginHttps = hostHeader ? `https://${hostHeader}` : '';
    const isLoopbackOrigin = /^https?:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?$/i.test(origin);
    const dynamicRemoteOrigins = remoteControl.getAllowedPublicProxyOrigins();
    return (
      origin === sameOriginHttp ||
      origin === sameOriginHttps ||
      allowedOrigins.has(origin) ||
      dynamicRemoteOrigins.has(origin) ||
      ((!isProd || isAndroidLocal) && isLoopbackOrigin)
    );
  };
  const hasProxyForwardHeaders = (headers: http.IncomingHttpHeaders): boolean =>
    Boolean(
      headers['x-forwarded-for'] ||
        headers.forwarded ||
        headers['x-real-ip'] ||
        headers['x-forwarded-host']
    );

  app.use((req, res, next) => {
    const isLanReq = Boolean((req as unknown as { __cuyaraIsLanServer?: boolean }).__cuyaraIsLanServer);
    if (isLanReq && (!isPrivateLanIp(req.socket?.remoteAddress) || hasProxyForwardHeaders(req.headers))) {
      res.status(403).json({
        error: 'Akses Local Web Dashboard ditolak: hanya diizinkan dari jaringan Wi-Fi/LAN lokal.',
      });
      return;
    }

    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');

    const origin = typeof req.headers.origin === 'string' ? req.headers.origin.trim() : '';
    const originAllowed = isOriginAllowed(origin, req.get('host'));

    if (originAllowed) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Access-Control-Allow-Credentials', 'true');
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,DELETE,OPTIONS');
      res.setHeader(
        'Access-Control-Allow-Headers',
        'Authorization, Content-Type, x-bot-id, x-cuyara-request-id, x-cuyara-host-id, x-cuyara-csrf, x-cuyara-local-token, x-cuyara-dashboard-token, x-cuyara-remote-token, x-cuyara-remote-transport, x-cuyara-owner-token, x-cuyara-owner-reauth'
      );
    }

    if (req.method === 'OPTIONS') {
      res.status(originAllowed ? 204 : 403).end();
      return;
    }
    next();
  });

  const remoteTunnelClient = new RemoteTunnelClient({
    remoteManager: remoteControl,
    getLocalPort: () => primaryBoundPort || port,
    internalTunnelSecret: internalRemoteTunnelSecret,
    onTelemetryEvent: (evt) => {
      try {
        multiBotManager.getTelemetryBus().emit({
          source: 'REMOTE_CONTROL',
          category: 'REMOTE_TUNNEL',
          eventType: evt.eventType,
          severity: evt.severity ?? 'INFO',
          outcome: evt.outcome ?? 'INFO',
          message: evt.message,
        });
      } catch {
        // Ignore telemetry error
      }
    },
  });

  const buildLanStatus = (): LanDashboardStatusSnapshot => {
    const ifaces = detectLanIpv4Addresses();
    const lanIps = ifaces.map((i) => i.address);
    const primaryIp = lanIps[0] ?? null;
    const running = Boolean(lanServer && lanBoundPort > 0);
    const localUrl = `http://127.0.0.1:${running ? lanBoundPort : primaryBoundPort}/`;
    const primaryUrl = running && primaryIp ? `http://${primaryIp}:${lanBoundPort}/` : null;
    return {
      running,
      port: running ? lanBoundPort : 0,
      primaryIp,
      lanIps,
      primaryUrl,
      localUrl,
      activeTokenCount: lanTokens.countActiveTokens(),
      tokens: lanTokens.listTokens(),
      pairings: lanTokens.listPairingChallenges(),
      auditLogs: lanTokens.listAuditLogs(80),
      publicExposureBlocked: true,
      ownerLockConfigured: ownerSecurity.isConfigured(),
    };
  };

  let handleWsUpgrade: (
    request: http.IncomingMessage,
    socket: import('node:stream').Duplex,
    head: Buffer,
    fromLanServer: boolean
  ) => void = () => {};
  let pruneUnauthorizedWsClients: (hint?: {
    ownerToken?: string;
    userToken?: string;
    userId?: string;
    remoteDeviceId?: string;
    remoteTokenVersion?: number;
    reason?: string;
  }) => void = () => {};

  const emitLanTelemetry = (
    eventType: string,
    message: string,
    severity: 'DEBUG' | 'INFO' | 'WARN' | 'ERROR' | 'CRITICAL' = 'INFO',
    outcome: 'SUCCESS' | 'FAILED' | 'BLOCKED' | 'INFO' = 'INFO',
    botId?: string
  ) => {
    try {
      multiBotManager.getTelemetryBus().emit({
        source: 'REMOTE_LAN',
        category: 'LAN_DASHBOARD',
        eventType,
        severity,
        outcome,
        botId,
        message,
      });
    } catch {
      // Ignore telemetry failures
    }
  };

  const lanDashboard: LanDashboardController = {
    getStatus: () => buildLanStatus(),
    start: async (preferredPort?: number) => {
      if (lanServer && lanBoundPort > 0) {
        return buildLanStatus();
      }
      const envLanPort = process.env.CUYARA_LAN_DASHBOARD_PORT
        ? Number(process.env.CUYARA_LAN_DASHBOARD_PORT)
        : 0;
      const desiredPort =
        typeof preferredPort === 'number' && Number.isInteger(preferredPort) && preferredPort >= 0
          ? preferredPort
          : Number.isInteger(envLanPort) && envLanPort >= 0
          ? envLanPort
          : 0;

      const srv = http.createServer((req, res) => {
        (req as unknown as { __cuyaraIsLanServer?: boolean }).__cuyaraIsLanServer = true;
        if (!isPrivateLanIp(req.socket?.remoteAddress)) {
          lanTokens.recordAudit({
            tokenId: 'none',
            tokenLabel: 'non-private-ip',
            scope: 'READ_ONLY',
            clientIp: String(req.socket?.remoteAddress ?? 'unknown'),
            method: String(req.method ?? 'GET'),
            path: String(req.url ?? '/').slice(0, 120),
            allowed: false,
            statusCode: 403,
            detail: 'Blocked non-RFC1918 LAN request',
          });
          emitLanTelemetry(
            'LAN_NON_PRIVATE_BLOCKED',
            `Akses non-LAN diblokir (${String(req.socket?.remoteAddress ?? 'unknown')})`,
            'WARN',
            'BLOCKED'
          );
          res.writeHead(403, { 'Content-Type': 'application/json' });
          res.end(
            JSON.stringify({
              error: 'Local Web Dashboard hanya dapat diakses dari jaringan Wi-Fi/LAN lokal.',
            })
          );
          return;
        }
        app(req, res);
      });

      srv.on('upgrade', (request, socket, head) => {
        handleWsUpgrade(request, socket, head, true);
      });

      const actualPort = await new Promise<number>((resolve, reject) => {
        const tryListen = (p: number, fallbackToEphemeral: boolean) => {
          const onError = (err: NodeJS.ErrnoException) => {
            if (fallbackToEphemeral && p !== 0 && err.code === 'EADDRINUSE') {
              srv.off('error', onError);
              tryListen(0, false);
              return;
            }
            reject(err);
          };
          srv.once('error', onError);
          srv.listen(p, '0.0.0.0', () => {
            srv.off('error', onError);
            const addr = srv.address();
            resolve(addr && typeof addr === 'object' ? addr.port : p);
          });
        };
        tryListen(desiredPort, true);
      });

      lanServer = srv;
      lanBoundPort = actualPort;
      console.log(`[CUYARA] Local Web Dashboard (#DASBOR) listening on LAN port ${actualPort} (private LAN only)`);
      emitLanTelemetry('LAN_SERVER_STARTED', `LAN Dashboard aktif di port ${actualPort}.`, 'INFO', 'SUCCESS');
      return buildLanStatus();
    },
    stop: async () => {
      const current = lanServer;
      lanServer = null;
      lanBoundPort = 0;
      pruneUnauthorizedWsClients({ reason: 'LAN_STOPPED' });
      if (current) {
        current.closeAllConnections?.();
        await new Promise<void>((resolve) => {
          current.close(() => resolve());
        });
      }
      emitLanTelemetry('LAN_SERVER_STOPPED', 'LAN Dashboard dihentikan.', 'INFO', 'INFO');
      return buildLanStatus();
    },
    issueAccess: async (opts) => {
      const shouldAutoStart = opts?.autoStart !== false;
      if (shouldAutoStart && (!lanServer || lanBoundPort <= 0)) {
        await lanDashboard.start();
      }
      const status = buildLanStatus();
      const activePort = status.running ? status.port : primaryBoundPort;
      const { token, record } = lanTokens.issueToken({
        label: opts?.label,
        ttlMinutes: opts?.ttlMinutes,
        botId: opts?.botId,
        issuedByUserId: opts?.issuedByUserId,
        scope: opts?.scope,
        pairingId: opts?.pairingId,
      });
      const hostForUrl = status.primaryIp || '127.0.0.1';
      const botParam = opts?.botId && opts.botId !== 'default' ? `&botId=${encodeURIComponent(opts.botId)}` : '';
      emitLanTelemetry(
        'LAN_TOKEN_ISSUED',
        `Token LAN diterbitkan (${record.label} · ${record.scope}).`,
        'INFO',
        'SUCCESS',
        opts?.botId
      );
      return {
        token,
        record,
        url: `http://${hostForUrl}:${activePort}/?dt=${encodeURIComponent(token)}${botParam}`,
        localUrl: `http://127.0.0.1:${activePort}/?dt=${encodeURIComponent(token)}${botParam}`,
        lanIps: status.lanIps,
        port: activePort,
        expiresAtMs: record.expiresAtMs,
      };
    },
    revokeToken: (tokenId: string) => {
      const ok = lanTokens.revokeToken(tokenId);
      if (ok) {
        pruneUnauthorizedWsClients({ reason: 'LAN_TOKEN_REVOKED' });
        emitLanTelemetry('LAN_TOKEN_REVOKED', `Token LAN ${tokenId} dicabut.`, 'WARN', 'SUCCESS');
      }
      return ok;
    },
    revokeAllTokens: () => {
      const count = lanTokens.revokeAllTokens();
      if (count > 0) {
        pruneUnauthorizedWsClients({ reason: 'LAN_TOKENS_REVOKED_ALL' });
        emitLanTelemetry('LAN_TOKENS_REVOKED_ALL', `${count} token LAN aktif dicabut.`, 'WARN', 'SUCCESS');
      }
      return count;
    },
    verifyToken: (rawToken: string, clientIp?: string | null) =>
      lanTokens.verifyToken(rawToken, clientIp),
    listPairings: () => lanTokens.listPairingChallenges(),
    createPairing: async (opts) => {
      const shouldAutoStart = opts?.autoStart !== false;
      if (shouldAutoStart && (!lanServer || lanBoundPort <= 0)) {
        await lanDashboard.start();
      }
      const pairing = lanTokens.createPairingChallenge({
        deviceLabel: opts?.deviceLabel,
        scope: opts?.scope,
        botId: opts?.botId,
        issuedByUserId: opts?.issuedByUserId,
        ttlMinutes: opts?.ttlMinutes,
      });
      emitLanTelemetry(
        'LAN_PAIRING_CREATED',
        `Pairing LAN dibuat untuk "${pairing.deviceLabel}" (${pairing.scope}).`,
        'INFO',
        'SUCCESS',
        opts?.botId
      );
      return { pairing, status: buildLanStatus() };
    },
    claimPairing: async (input) => {
      if (!lanServer || lanBoundPort <= 0) {
        await lanDashboard.start();
      }
      const status = buildLanStatus();
      const activePort = status.running ? status.port : primaryBoundPort;
      const claimed = lanTokens.claimPairingChallenge(input);
      const hostForUrl = status.primaryIp || '127.0.0.1';
      const botParam =
        claimed.record.botId && claimed.record.botId !== 'default'
          ? `&botId=${encodeURIComponent(claimed.record.botId)}`
          : '';
      lanTokens.recordAudit({
        tokenId: claimed.record.id,
        tokenLabel: claimed.record.label,
        scope: claimed.record.scope,
        clientIp: String(input.clientIp ?? 'lan'),
        method: 'POST',
        path: '/dashboard/lan/pairings/claim',
        allowed: true,
        statusCode: 200,
        detail: `Pairing disetujui untuk ${claimed.pairing.deviceLabel}`,
      });
      emitLanTelemetry(
        'LAN_PAIRING_CLAIMED',
        `Perangkat LAN "${claimed.pairing.deviceLabel}" selesai pairing (${claimed.record.scope}).`,
        'INFO',
        'SUCCESS',
        claimed.record.botId
      );
      return {
        ...claimed,
        url: `http://${hostForUrl}:${activePort}/?dt=${encodeURIComponent(claimed.token)}${botParam}`,
        localUrl: `http://127.0.0.1:${activePort}/?dt=${encodeURIComponent(claimed.token)}${botParam}`,
        lanIps: status.lanIps,
        port: activePort,
        expiresAtMs: claimed.record.expiresAtMs,
      };
    },
    revokePairing: (pairingId: string) => {
      const ok = lanTokens.revokePairingChallenge(pairingId);
      if (ok) {
        pruneUnauthorizedWsClients({ reason: 'LAN_PAIRING_REVOKED' });
        emitLanTelemetry('LAN_PAIRING_REVOKED', `Pairing LAN ${pairingId} dicabut.`, 'WARN', 'SUCCESS');
      }
      return ok;
    },
    checkRateLimit: (key: string, maxRequests?: number, windowMs?: number) =>
      lanTokens.checkRateLimit(key, maxRequests, windowMs),
    recordAudit: (entry) => lanTokens.recordAudit(entry),
    listAuditLogs: (limit?: number) => lanTokens.listAuditLogs(limit),
  };

  multiBotManager.setLanDashboardController(lanDashboard);
  app.use(
    '/api',
    createBotApiRouter(multiBotManager, {
      lanDashboard,
      remoteControl,
      remoteTunnelClient,
      internalRemoteTunnelSecret,
      cookieSessions,
      allowedOrigins,
      onSessionInvalidated: (hint) => pruneUnauthorizedWsClients(hint),
      getLifecycleStatus: () => {
        supervisor.beatHeartbeat();
        return supervisor.getSnapshot();
      },
    })
  );

  const server = http.createServer((req, res) => {
    if (remoteRelayHub) {
      void remoteRelayHub.handleHttpRequest(req, res).then(
        (handled) => {
          if (!handled) {
            app(req, res);
          }
        },
        (err) => {
          console.error('[CUYARA] RemoteRelayHub HTTP error:', err);
          if (!res.headersSent) {
            res.writeHead(502, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ error: 'Relay hub error' }));
          }
        }
      );
      return;
    }
    app(req, res);
  });
  const wss = new WebSocketServer({ noServer: true });
  interface WsClientMeta {
    botId: string;
    userId: string | null;
    userRole: UserRole | null;
    scopedBotId: string | null;
    lanTokenId: string | null;
    remoteDeviceId: string | null;
    remoteTokenVersion: number | null;
    ownerToken: string | null;
    userToken: string | null;
    fromLanServer: boolean;
    fromRemoteTunnel: boolean;
    isAlive: boolean;
  }

  const wsClients = new Map<WebSocket, WsClientMeta>();

  const isWsClientStillAuthorized = (
    meta: WsClientMeta,
    hint?: {
      ownerToken?: string;
      userToken?: string;
      userId?: string;
      remoteDeviceId?: string;
      remoteTokenVersion?: number;
      reason?: string;
    }
  ): boolean => {
    if (meta.fromLanServer && (!lanServer || lanBoundPort <= 0)) {
      return false;
    }
    if (meta.lanTokenId && !lanTokens.isTokenIdActive(meta.lanTokenId)) {
      return false;
    }
    if (meta.remoteDeviceId) {
      if (!remoteControl.getPublicRelayConfig().enabled) {
        return false;
      }
      if (
        hint?.remoteDeviceId &&
        meta.remoteDeviceId === hint.remoteDeviceId &&
        hint.reason === 'REMOTE_DEVICE_REVOKED'
      ) {
        return false;
      }
      if (
        hint?.remoteDeviceId &&
        meta.remoteDeviceId === hint.remoteDeviceId &&
        typeof hint.remoteTokenVersion === 'number' &&
        meta.remoteTokenVersion !== null &&
        meta.remoteTokenVersion !== hint.remoteTokenVersion
      ) {
        return false;
      }
      if (!remoteControl.isDeviceActive(meta.remoteDeviceId, meta.remoteTokenVersion ?? undefined)) {
        return false;
      }
    }
    if (ownerSecurity.isConfigured()) {
      if (!meta.ownerToken || !ownerSecurity.isOwnerSessionValid(meta.ownerToken)) {
        return false;
      }
      if (hint?.ownerToken && meta.ownerToken === hint.ownerToken) {
        return false;
      }
    }
    if (hint?.userToken && meta.userToken && meta.userToken === hint.userToken) {
      return false;
    }
    if (hint?.reason === 'USER_UPDATED' && hint.userId && meta.userId === hint.userId) {
      return false;
    }
    if (userAuth.isAuthEnforced()) {
      if (meta.userToken && !userAuth.verifySessionToken(meta.userToken)) {
        return false;
      }
      if (!meta.userId) {
        return false;
      }
      const u = userAuth.getUserById(meta.userId);
      if (!u || u.disabled) {
        return false;
      }
    }
    return true;
  };

  pruneUnauthorizedWsClients = (hint) => {
    for (const [client, meta] of wsClients.entries()) {
      if (!isWsClientStillAuthorized(meta, hint)) {
        wsClients.delete(client);
        remoteControl.markWsDisconnected(meta.remoteDeviceId);
        try {
          client.close(4001, hint?.reason || 'SESSION_REVOKED');
          const killTimer = setTimeout(() => {
            try {
              client.terminate();
            } catch {
              // Ignore
            }
          }, 150);
          if (typeof (killTimer as { unref?: () => void }).unref === 'function') {
            (killTimer as { unref: () => void }).unref();
          }
        } catch {
          try {
            client.terminate();
          } catch {
            // Ignore
          }
        }
      }
    }
  };

  const broadcast = (
    event: { type: string; data: unknown; botId?: string },
    targetBotId?: string
  ) => {
    pruneUnauthorizedWsClients();
    const encoded = JSON.stringify(event);
    const ownerUserId = targetBotId ? multiBotManager.getBotOwnerId(targetBotId) : null;
    for (const [client, meta] of wsClients.entries()) {
      if (client.readyState !== 1) continue;
      if (ownerUserId && meta.userId && meta.userId !== ownerUserId) continue;
      if (meta.scopedBotId && targetBotId && meta.scopedBotId !== targetBotId) continue;
      if (!targetBotId) {
        if (meta.scopedBotId) continue;
        if (meta.userId && meta.userRole !== 'ADMIN') continue;
      }
      if (!targetBotId || meta.botId === targetBotId) {
        client.send(encoded);
      }
    }
  };

  const unsubStatus = multiBotManager.subscribeAllBotStatus((info) => {
    broadcast({ type: 'status', data: info, botId: info.botId }, info.botId);
  });
  const unsubQr = multiBotManager.subscribeAllBotQr(({ botId, qrData }) => {
    broadcast({ type: 'qr', data: qrData, botId }, botId);
  });
  const unsubLogs = multiBotManager.subscribeAllBotLogs((entry) => {
    const targetBot = entry.botId || 'default';
    broadcast({ type: 'log', data: entry, botId: targetBot }, targetBot);
  });
  const unsubMulti = multiBotManager.subscribeSnapshots((snap) => {
    pruneUnauthorizedWsClients();
    for (const [client, meta] of wsClients.entries()) {
      if (client.readyState !== 1) continue;
      const baseSnap = meta.userId ? multiBotManager.getSnapshotForUser(meta.userId) : snap;
      const scopedSnap = meta.scopedBotId
        ? {
            ...baseSnap,
            activeBotId: meta.scopedBotId,
            bots: baseSnap.bots.filter((b) => b.id === meta.scopedBotId),
          }
        : baseSnap;
      client.send(JSON.stringify({ type: 'bots', data: scopedSnap }));
    }
  });
  const unsubTelemetry = multiBotManager.getTelemetryBus().subscribe((event) => {
    broadcast({ type: 'telemetry_event', data: event, botId: event.botId }, event.botId);
  });

  const heartbeatInterval = setInterval(() => {
    pruneUnauthorizedWsClients();
    for (const [client, meta] of wsClients.entries()) {
      if (!meta.isAlive) {
        client.terminate();
        wsClients.delete(client);
        continue;
      }
      meta.isAlive = false;
      try {
        client.ping();
      } catch {
        wsClients.delete(client);
      }
    }
  }, 30_000);

  wss.on(
    'connection',
    (
      ws: WebSocket,
      _req: http.IncomingMessage,
      authCtx: {
        userId: string | null;
        userRole: UserRole | null;
        resolvedBotId: string;
        scopedBotId: string | null;
        lanTokenId: string | null;
        remoteDeviceId: string | null;
        remoteTokenVersion: number | null;
        ownerToken: string | null;
        userToken: string | null;
        fromLanServer: boolean;
        fromRemoteTunnel: boolean;
      }
    ) => {
      const targetRt = multiBotManager.getRuntime(authCtx.resolvedBotId);
      const activeBotId = targetRt.getBotId();
      const authUserId = authCtx.userId;
      const scopedBotId = authCtx.scopedBotId;
      wsClients.set(ws, {
        botId: activeBotId,
        userId: authUserId,
        userRole: authCtx.userRole,
        scopedBotId,
        lanTokenId: authCtx.lanTokenId,
        remoteDeviceId: authCtx.remoteDeviceId,
        remoteTokenVersion: authCtx.remoteTokenVersion,
        ownerToken: authCtx.ownerToken,
        userToken: authCtx.userToken,
        fromLanServer: authCtx.fromLanServer,
        fromRemoteTunnel: authCtx.fromRemoteTunnel,
        isAlive: true,
      });
      remoteControl.markWsConnected(authCtx.remoteDeviceId);

      ws.on('pong', () => {
        const entry = wsClients.get(ws);
        if (entry) entry.isAlive = true;
      });

      const baseSnapshot = authUserId
        ? multiBotManager.getSnapshotForUser(authUserId, activeBotId)
        : multiBotManager.getSnapshot();
      const botsSnapshot = scopedBotId
        ? {
            ...baseSnapshot,
            activeBotId: scopedBotId,
            bots: baseSnapshot.bots.filter((b) => b.id === scopedBotId),
          }
        : baseSnapshot;

      const initialContactsPage = targetRt.queryContactsPaginated({ limit: 50, offset: 0 });
      const initialMediaPage = targetRt.queryCapturedMediaPaginated({ limit: 50, offset: 0 });
      const initialTelemetry = multiBotManager
        .getTelemetryBus()
        .query({ botId: activeBotId, limit: 60 }).events;

      ws.send(
        JSON.stringify({
          type: 'snapshot',
          botId: activeBotId,
          data: {
            info: targetRt.getInfo(),
            config: targetRt.getConfig(),
            qrData: targetRt.getInfo().lastQrData,
            logs: targetRt.getLogs().slice(0, 100),
            contacts: initialContactsPage.items,
            contactsTotal: initialContactsPage.total,
            media: initialMediaPage.items,
            mediaTotal: initialMediaPage.total,
            botsSnapshot,
            telemetryEvents: initialTelemetry,
          },
        })
      );
      ws.on('close', () => {
        wsClients.delete(ws);
        remoteControl.markWsDisconnected(authCtx.remoteDeviceId);
      });
    }
  );

  handleWsUpgrade = (request, socket, head, fromLanServer) => {
    if (!fromLanServer && remoteRelayHub && remoteRelayHub.handleUpgrade(request, socket, head)) {
      return;
    }

    if (fromLanServer && (!isPrivateLanIp(request.socket?.remoteAddress) || hasProxyForwardHeaders(request.headers))) {
      socket.write('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');
      socket.destroy();
      return;
    }

    const wsOrigin = typeof request.headers.origin === 'string' ? request.headers.origin.trim() : '';
    const wsHost = typeof request.headers.host === 'string' ? request.headers.host.trim() : undefined;
    const forwardedHostRaw =
      !fromLanServer && (trustProxyRaw === '1' || trustProxyRaw === 'true') && typeof request.headers['x-forwarded-host'] === 'string'
        ? request.headers['x-forwarded-host'].split(',')[0]?.trim()
        : undefined;
    const tunnelHdr =
      typeof request.headers['x-cuyara-remote-tunnel-internal'] === 'string'
        ? request.headers['x-cuyara-remote-tunnel-internal'].trim()
        : '';
    const tunnelHdrBuf = Buffer.from(tunnelHdr, 'utf8');
    const tunnelSecBuf = Buffer.from(internalRemoteTunnelSecret, 'utf8');
    const isVerifiedTunneledWs = Boolean(
      tunnelHdr &&
        isLoopbackIp(request.socket?.remoteAddress) &&
        tunnelHdrBuf.length === tunnelSecBuf.length &&
        crypto.timingSafeEqual(tunnelHdrBuf, tunnelSecBuf)
    );

    const wsSecFetchSite =
      typeof request.headers['sec-fetch-site'] === 'string'
        ? request.headers['sec-fetch-site'].trim().toLowerCase()
        : '';
    if (wsSecFetchSite === 'cross-site') {
      socket.write('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');
      socket.destroy();
      return;
    }

    if (
      wsOrigin &&
      !isOriginAllowed(wsOrigin, wsHost) &&
      !(forwardedHostRaw && !isVerifiedTunneledWs && isOriginAllowed(wsOrigin, forwardedHostRaw))
    ) {
      socket.write('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');
      socket.destroy();
      return;
    }

    const headerHostId =
      typeof request.headers['x-cuyara-host-id'] === 'string'
        ? request.headers['x-cuyara-host-id'].trim().toLowerCase()
        : '';
    const activeHostId = String(remoteControl.getPublicRelayConfig().hostId ?? '')
      .trim()
      .toLowerCase();
    if (headerHostId && activeHostId && headerHostId !== activeHostId) {
      socket.write('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');
      socket.destroy();
      return;
    }

    const parsedUrl = new URL(request.url || '/ws/bot', 'http://127.0.0.1');
    if (parsedUrl.pathname !== '/ws/bot') {
      socket.destroy();
      return;
    }

    const expectedLocalToken = String(process.env.CUYARA_LOCAL_RPC_TOKEN ?? '').trim();
    const headerDashToken =
      typeof request.headers['x-cuyara-dashboard-token'] === 'string'
        ? request.headers['x-cuyara-dashboard-token'].trim()
        : '';
    const queryDashToken = parsedUrl.searchParams.get('dt')?.trim() || '';
    const dashCandidate = headerDashToken || queryDashToken;
    const verifiedDashToken = dashCandidate
      ? lanTokens.verifyToken(dashCandidate, request.socket?.remoteAddress)
      : null;

    const remoteTokenHeader =
      typeof request.headers['x-cuyara-remote-token'] === 'string'
        ? request.headers['x-cuyara-remote-token'].trim()
        : '';
    const remoteTokenQuery = parsedUrl.searchParams.get('rt')?.trim() || '';
    const remoteTokenCandidate = remoteTokenHeader || remoteTokenQuery;
    const isRemoteAttempt =
      !fromLanServer &&
      !verifiedDashToken &&
      (isVerifiedTunneledWs ||
        Boolean(remoteTokenCandidate) ||
        !isLoopbackIp(request.socket?.remoteAddress));

    const wsCookieRes = cookieSessions.readFromRequest(request.headers.cookie, {
      isRemoteClient: isRemoteAttempt,
      remoteTransport: isRemoteAttempt
        ? isVerifiedTunneledWs
          ? 'REMOTE_TUNNEL'
          : 'REMOTE_DIRECT'
        : null,
      hostId: remoteControl.getPublicRelayConfig().hostId,
      allowLocalRelay: remoteControl.getPublicRelayConfig().allowLocalRelay,
      originHeader: wsOrigin || undefined,
      refererHeader:
        typeof request.headers.referer === 'string' ? request.headers.referer : undefined,
      forwardedProto:
        typeof request.headers['x-forwarded-proto'] === 'string'
          ? request.headers['x-forwarded-proto']
          : undefined,
    });
    let wsCookieClaims = wsCookieRes.claims;

    let verifiedRemoteDevice = null as ReturnType<RemoteControlManager['verifyRemoteToken']>;
    if (isRemoteAttempt) {
      if (!remoteControl.getPublicRelayConfig().enabled) {
        socket.write('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');
        socket.destroy();
        return;
      }
      const remoteIp = isVerifiedTunneledWs
        ? String(request.headers['x-cuyara-remote-client-ip'] ?? 'relay-client')
        : String(request.socket?.remoteAddress ?? 'remote');
      if (remoteTokenCandidate) {
        verifiedRemoteDevice = remoteControl.verifyRemoteToken(remoteTokenCandidate, {
          clientIp: remoteIp,
          transport: isVerifiedTunneledWs ? 'REMOTE_TUNNEL' : 'REMOTE_DIRECT',
          userAgent: typeof request.headers['user-agent'] === 'string' ? request.headers['user-agent'] : null,
        });
        if (
          verifiedRemoteDevice &&
          wsCookieClaims?.rId &&
          (wsCookieClaims.rId !== verifiedRemoteDevice.deviceId ||
            (typeof wsCookieClaims.rVer === 'number' &&
              wsCookieClaims.rVer !== verifiedRemoteDevice.tokenVersion))
        ) {
          wsCookieClaims = null;
        }
      } else if (wsCookieClaims?.rId) {
        verifiedRemoteDevice = remoteControl.verifyActiveDeviceById(
          wsCookieClaims.rId,
          wsCookieClaims.rVer,
          {
            clientIp: remoteIp,
            transport: isVerifiedTunneledWs ? 'REMOTE_TUNNEL' : 'REMOTE_DIRECT',
            userAgent: typeof request.headers['user-agent'] === 'string' ? request.headers['user-agent'] : null,
          }
        );
        if (!verifiedRemoteDevice) {
          wsCookieClaims = null;
        }
      }
      if (!verifiedRemoteDevice) {
        socket.write('HTTP/1.1 401 Unauthorized\r\nConnection: close\r\n\r\n');
        socket.destroy();
        return;
      }
    }

    if (fromLanServer) {
      if (!verifiedDashToken) {
        socket.write('HTTP/1.1 401 Unauthorized\r\nConnection: close\r\n\r\n');
        socket.destroy();
        return;
      }
    } else if (expectedLocalToken && !verifiedDashToken && !verifiedRemoteDevice) {
      const headerToken =
        typeof request.headers['x-cuyara-local-token'] === 'string'
          ? request.headers['x-cuyara-local-token'].trim()
          : '';
      const queryToken = parsedUrl.searchParams.get('lt')?.trim() || '';
      const candidate = headerToken || queryToken;
      const bufA = Buffer.from(candidate, 'utf8');
      const bufB = Buffer.from(expectedLocalToken, 'utf8');
      if (!candidate || bufA.length !== bufB.length || !crypto.timingSafeEqual(bufA, bufB)) {
        socket.write('HTTP/1.1 401 Unauthorized\r\nConnection: close\r\n\r\n');
        socket.destroy();
        return;
      }
    }

    // Enforce Local Owner PIN lock consistently across host loopback, LAN, and Remote internet clients
    let ownerTokenCandidate: string | null = null;
    if (ownerSecurity.isConfigured()) {
      const ownerHeader =
        typeof request.headers['x-cuyara-owner-token'] === 'string'
          ? request.headers['x-cuyara-owner-token'].trim()
          : '';
      const ownerQuery = parsedUrl.searchParams.get('ot')?.trim() || '';
      ownerTokenCandidate = ownerHeader || ownerQuery || wsCookieClaims?.oTok || null;
      if (!ownerSecurity.isOwnerSessionValid(ownerTokenCandidate)) {
        socket.write('HTTP/1.1 401 Unauthorized\r\nConnection: close\r\n\r\n');
        socket.destroy();
        return;
      }
    }

    const requestedBotId = parsedUrl.searchParams.get('botId')?.trim() || '';
    const lanScopedBotId =
      verifiedDashToken?.botId?.trim() || verifiedRemoteDevice?.botId?.trim() || null;
    if (lanScopedBotId && requestedBotId && requestedBotId !== lanScopedBotId) {
      socket.write('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');
      socket.destroy();
      return;
    }

    const enforced = userAuth.isAuthEnforced();
    let authedUserId: string | null = null;
    let authedUserRole: UserRole | null = null;
    let authedBearerToken: string | null = null;
    let ticketBotId: string | null = null;

    if (enforced) {
      const ticket = parsedUrl.searchParams.get('ticket');
      const authHeader = typeof request.headers.authorization === 'string' ? request.headers.authorization : '';
      const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
      const cookieUserToken = wsCookieClaims?.uTok || '';

      const ticketResult = ticket ? userAuth.verifyScopedTicket(ticket, 'ws') : null;
      const bearerUser = !ticketResult && bearer ? userAuth.verifySessionToken(bearer) : null;
      const cookieUser =
        !ticketResult && !bearerUser && cookieUserToken
          ? userAuth.verifySessionToken(cookieUserToken)
          : null;
      const authedUser = ticketResult?.user ?? bearerUser ?? cookieUser ?? null;

      if (!authedUser) {
        socket.write('HTTP/1.1 401 Unauthorized\r\nConnection: close\r\n\r\n');
        socket.destroy();
        return;
      }
      if (ticketResult?.botId && requestedBotId && ticketResult.botId !== requestedBotId) {
        socket.write('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');
        socket.destroy();
        return;
      }
      if (lanScopedBotId && ticketResult?.botId && ticketResult.botId !== lanScopedBotId) {
        socket.write('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');
        socket.destroy();
        return;
      }
      if (
        verifiedDashToken &&
        ((verifiedDashToken.issuedByUserId && authedUser.id !== verifiedDashToken.issuedByUserId) ||
          (!verifiedDashToken.issuedByUserId && authedUser.role !== 'ADMIN'))
      ) {
        socket.write('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');
        socket.destroy();
        return;
      }
      if (
        verifiedRemoteDevice &&
        ((verifiedRemoteDevice.issuedByUserId && authedUser.id !== verifiedRemoteDevice.issuedByUserId) ||
          (!verifiedRemoteDevice.issuedByUserId && authedUser.role !== 'ADMIN'))
      ) {
        socket.write('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');
        socket.destroy();
        return;
      }
      authedUserId = authedUser.id;
      authedUserRole = authedUser.role;
      authedBearerToken =
        bearerUser && bearer ? bearer : cookieUser && cookieUserToken ? cookieUserToken : null;
      ticketBotId = ticketResult?.botId?.trim() || null;
    }

    const effectiveScopedBotId = lanScopedBotId || ticketBotId;
    const effectiveRequestedBotId = requestedBotId || effectiveScopedBotId || '';
    let resolvedBotId =
      effectiveRequestedBotId || (authedUserId ? '' : multiBotManager.getActiveBotId() || 'default');
    try {
      if (authedUserId) {
        const userRt = multiBotManager.getRuntimeForUser(effectiveRequestedBotId || undefined, authedUserId);
        resolvedBotId = userRt.getBotId();
      } else {
        resolvedBotId = multiBotManager.getRuntime(resolvedBotId).getBotId();
      }
    } catch (err) {
      if (err instanceof BotAccessDeniedError) {
        socket.write('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');
        socket.destroy();
        return;
      }
      if (enforced || verifiedDashToken || verifiedRemoteDevice || effectiveRequestedBotId) {
        socket.write('HTTP/1.1 404 Not Found\r\nConnection: close\r\n\r\n');
        socket.destroy();
        return;
      }
      resolvedBotId = runtime.getBotId();
    }

    wss.handleUpgrade(request, socket, head, (ws) => {
      wss.emit('connection', ws, request, {
        userId: authedUserId,
        userRole: authedUserRole,
        resolvedBotId,
        scopedBotId: effectiveScopedBotId,
        lanTokenId: verifiedDashToken?.id ?? null,
        remoteDeviceId: verifiedRemoteDevice?.deviceId ?? null,
        remoteTokenVersion: verifiedRemoteDevice?.tokenVersion ?? null,
        ownerToken: ownerTokenCandidate,
        userToken: authedBearerToken,
        fromLanServer,
        fromRemoteTunnel: isVerifiedTunneledWs,
      });
    });
  };

  server.on('upgrade', (request, socket, head) => {
    handleWsUpgrade(request, socket, head, false);
  });

  let viteServer: { close: () => Promise<void>; middlewares: express.RequestHandler } | null = null;

  if (!options?.skipViteMiddleware) {
    if (!isProd && !isAndroidLocal) {
      const { createServer: createViteServer } = await import('vite');
      viteServer = await createViteServer({
        server: { middlewareMode: true },
        appType: 'spa',
      });
      app.use(viteServer.middlewares);
    } else {
      const staticDir = path.resolve(
        process.env.CUYARA_STATIC_DIST_DIR || path.join(resolvedDirname, 'dist')
      );
      if (fs.existsSync(staticDir)) {
        app.use(express.static(staticDir));
        app.use((_req, res) => {
          const indexHtml = path.join(staticDir, 'index.html');
          if (fs.existsSync(indexHtml)) {
            res.sendFile(indexHtml);
          } else {
            res.status(404).json({ error: 'Frontend asset index.html tidak ditemukan.' });
          }
        });
      }
    }
  }

  // Guard process-level async errors so transient Baileys/socket/plugin errors are isolated cleanly
  // without crashing or force-restarting a healthy Express/Node.js runtime.
  const handleGuardedProcessError = (
    source: 'uncaughtException' | 'unhandledRejection',
    err: unknown
  ) => {
    const snap = supervisor.getSnapshot();
    const classified = classifyRuntimeError(err, {
      serverReady: snap.ready,
      source,
    });
    if (!classified.fatal) {
      supervisor.recordNonFatalWarning(source, err);
      runtimeIntelligence.recordIncident({
        subsystem: 'RUNTIME',
        message: `[${source}] ${classified.sanitizedMessage}`,
        countTowardCrashLoop: false,
      });
      try {
        getAndroidHost()?.notifyRuntimeWarning?.(
          `[${source}] ${classified.sanitizedMessage}`
        );
      } catch {
        // Non-fatal
      }
      return;
    }

    supervisor.markError(classified.sanitizedMessage);
    runtimeIntelligence.recordIncident({
      subsystem: 'RUNTIME',
      message: `[${source}] ${classified.sanitizedMessage}`,
      countTowardCrashLoop: true,
    });
    console.error(`[CUYARA] Fatal ${source}:`, classified.sanitizedMessage);
    try {
      getAndroidHost()?.notifyServerError?.(classified.sanitizedMessage);
    } catch {
      // Ignore bridge notify error
    }
  };

  (
    globalThis as unknown as {
      __cuyaraProcessErrorClassifier?: (
        source: 'uncaughtException' | 'unhandledRejection',
        err: unknown
      ) => void;
    }
  ).__cuyaraProcessErrorClassifier = handleGuardedProcessError;

  const onUncaughtException = (err: unknown) => handleGuardedProcessError('uncaughtException', err);
  const onUnhandledRejection = (reason: unknown) =>
    handleGuardedProcessError('unhandledRejection', reason);

  // Only install top-level listeners directly when Android bootstrap hasn't already installed
  // the delegating hooks (which forward directly to __cuyaraProcessErrorClassifier above).
  const bootstrapHooksInstalled = Boolean(
    (globalThis as unknown as { __cuyaraErrorHooksInstalled?: boolean }).__cuyaraErrorHooksInstalled
  );
  if (!bootstrapHooksInstalled) {
    process.on('uncaughtException', onUncaughtException);
    process.on('unhandledRejection', onUnhandledRejection);
  }

  let boundPort = 0;
  try {
    boundPort = await new Promise<number>((resolve, reject) => {
      const onListenError = (err: Error) => {
        reject(err);
      };
      server.once('error', onListenError);
      server.listen(port, host, () => {
        server.off('error', onListenError);
        const addr = server.address();
        const actualPort = addr && typeof addr === 'object' ? addr.port : port;
        primaryBoundPort = actualPort;
        supervisor.markReady(actualPort);
        const snap = supervisor.getSnapshot();
        console.log(
          `[CUYARA] Server listening on http://${host}:${actualPort} (instance=${supervisor.instanceId}, startup=${snap.startupDurationMs ?? 0}ms)`
        );
        resolve(actualPort);
      });
    });
  } catch (listenErr) {
    supervisor.markError(listenErr instanceof Error ? listenErr.message : String(listenErr));
    clearInterval(heartbeatInterval);
    unsubStatus();
    unsubQr();
    unsubLogs();
    unsubMulti();
    unsubTelemetry();
    if (!bootstrapHooksInstalled) {
      process.off('uncaughtException', onUncaughtException);
      process.off('unhandledRejection', onUnhandledRejection);
    }
    remoteRelayHub?.close();
    wss.close();
    await lanDashboard.stop().catch(() => undefined);
    await multiBotManager.shutdownAll().catch(() => undefined);
    if (viteServer) {
      await viteServer.close().catch(() => undefined);
    }
    throw listenErr;
  }

  supervisor.startHeartbeatLoop((hbMs) => {
    try {
      getAndroidHost()?.notifyRuntimeHeartbeat?.(hbMs);
    } catch {
      // Non-fatal
    }
  }, 5000);

  try {
    getAndroidHost()?.notifyServerListening?.(boundPort);
  } catch {
    // Non-fatal
  }

  remoteTunnelClient.start();

  const shouldAutoResumeOnStartup =
    (isAndroidLocal && process.env.CUYARA_ANDROID_AUTO_RESUME !== '0') ||
    (!isAndroidLocal &&
      !process.env.NODE_TEST_CONTEXT &&
      process.env.CUYARA_AUTO_RESUME !== '0');
  if (shouldAutoResumeOnStartup) {
    const resumeTimer = setTimeout(() => {
      if (closingPromise) return;
      void multiBotManager.autoResumeEnabledBots().catch((err) => {
        supervisor.recordNonFatalWarning('autoResumeEnabledBots', err);
      });
    }, 350);
    if (typeof (resumeTimer as { unref?: () => void }).unref === 'function') {
      (resumeTimer as { unref: () => void }).unref();
    }
  }

  let closingPromise: Promise<void> | null = null;
  const close = async () => {
    if (closingPromise) {
      return closingPromise;
    }
    (globalThis as unknown as { __cuyaraShutdownDone?: boolean }).__cuyaraShutdownDone = false;
    closingPromise = (async () => {
      try {
        supervisor.markRestarting('graceful_shutdown');
        supervisor.stopHeartbeatLoop();
        clearInterval(heartbeatInterval);
        unsubStatus();
        unsubQr();
        unsubLogs();
        unsubMulti();
        unsubTelemetry();
        if (!bootstrapHooksInstalled) {
          process.off('uncaughtException', onUncaughtException);
          process.off('unhandledRejection', onUnhandledRejection);
        }
        if (
          (
            globalThis as unknown as {
              __cuyaraProcessErrorClassifier?: unknown;
            }
          ).__cuyaraProcessErrorClassifier === handleGuardedProcessError
        ) {
          delete (globalThis as unknown as { __cuyaraProcessErrorClassifier?: unknown })
            .__cuyaraProcessErrorClassifier;
        }
        remoteTunnelClient.stop();
        remoteRelayHub?.close();
        for (const client of wsClients.keys()) {
          try {
            client.close();
            client.terminate();
          } catch {
            // Ignore already-closed WS socket
          }
        }
        wsClients.clear();
        wss.close();
        await lanDashboard.stop();
        await multiBotManager.shutdownAll();
        if (viteServer) {
          await viteServer.close();
        }
        server.closeAllConnections?.();
        await new Promise<void>((resolve) => {
          server.close(() => resolve());
        });
        logSafeLifecycleEvent('SERVER_SHUTDOWN_COMPLETE', {
          instanceId: supervisor.instanceId,
          state: 'STOPPED',
          port: boundPort,
        });
      } finally {
        (globalThis as unknown as { __cuyaraShutdownDone?: boolean }).__cuyaraShutdownDone = true;
      }
    })();
    return closingPromise;
  };

  (globalThis as unknown as { __cuyaraShutdownServer?: () => Promise<void> }).__cuyaraShutdownServer =
    close;

  return {
    app,
    server,
    port: boundPort,
    host,
    runtime,
    multiBotManager,
    lanDashboard,
    remoteControl,
    remoteRelayHub,
    remoteTunnelClient,
    close,
  };
}

const isEntrypoint =
  Boolean(process.argv[1] && path.resolve(process.argv[1]) === path.resolve(resolvedFilename)) ||
  process.env.CUYARA_ANDROID_AUTOSTART === '1';

if (isEntrypoint) {
  startCuyaraServer()
    .then((handle) => {
      const handleSignal = async () => {
        await handle.close();
        process.exit(0);
      };
      process.on('SIGINT', () => {
        void handleSignal();
      });
      process.on('SIGTERM', () => {
        void handleSignal();
      });
    })
    .catch((err) => {
      console.error('[CUYARA] Fatal server startup error:', err);
      const androidHost = (
        globalThis as unknown as {
          __cuyaraAndroidHost?: AndroidRuntimeHostBridge;
        }
      ).__cuyaraAndroidHost;
      try {
        androidHost?.notifyServerError?.(
          err instanceof Error ? err.message : String(err)
        );
      } catch {
        // Ignore
      }
      const isEmbeddedAndroid =
        Boolean(androidHost) || process.env.CUYARA_ANDROID_LOCAL_RUNTIME === '1';
      if (!isEmbeddedAndroid) {
        process.exit(1);
      }
    });
}
