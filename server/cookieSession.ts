import crypto from 'node:crypto';
import fs from 'node:fs';
import type http from 'node:http';
import { resolveSafeSubpath } from './configManager.ts';
import { isWorkersDevUrl } from './remoteControlManager.ts';

export interface CuyaraCookieClaims {
  v: 1;
  hId?: string;
  rId?: string;
  rVer?: number;
  dId?: string;
  oTok?: string;
  uTok?: string;
  iat: number;
  exp: number;
}

export interface CookieTargetContext {
  isRemoteClient?: boolean;
  remoteTransport?: 'REMOTE_TUNNEL' | 'REMOTE_DIRECT' | null;
  hostId?: string | null;
  allowLocalRelay?: boolean;
  secureRequest?: boolean;
  originHeader?: string;
  refererHeader?: string;
  forwardedProto?: string;
}

const DEFAULT_COOKIE_MAX_AGE_SEC = 7 * 24 * 3600; // 7 days (bound tokens still enforce shorter TTLs individually)
const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

function toBase64Url(buf: Buffer | string): string {
  return Buffer.from(buf)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

function fromBase64Url(raw: string): Buffer {
  const norm = raw.replace(/-/g, '+').replace(/_/g, '/');
  const pad = norm.length % 4 === 0 ? '' : '='.repeat(4 - (norm.length % 4));
  return Buffer.from(`${norm}${pad}`, 'base64');
}

export function sanitizeCookieHostSegment(hostId: string | null | undefined): string {
  const clean = String(hostId ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '');
  return clean || 'default';
}

export function resolveCookieDescriptor(ctx: CookieTargetContext): {
  name: string;
  path: string;
  secure: boolean;
} {
  const safeHostId = sanitizeCookieHostSegment(ctx.hostId);
  const useRemoteCookie = Boolean(ctx.isRemoteClient);
  const name = useRemoteCookie ? `cuyara_rctx_${safeHostId}` : 'cuyara_ctx';

  let cookiePath = '/';
  if (useRemoteCookie) {
    const refHasHostPrefix = Boolean(
      ctx.refererHeader &&
        (() => {
          try {
            return new URL(ctx.refererHeader).pathname.startsWith(`/remote/${safeHostId}`);
          } catch {
            return false;
          }
        })()
    );
    if (ctx.remoteTransport === 'REMOTE_TUNNEL' || refHasHostPrefix) {
      cookiePath = `/remote/${safeHostId}`;
    }
  }

  const forwardedHttps = String(ctx.forwardedProto ?? '')
    .split(',')[0]
    ?.trim()
    .toLowerCase() === 'https';
  const originHttps = Boolean(ctx.originHeader && ctx.originHeader.toLowerCase().startsWith('https://'));
  const refererHttps = Boolean(
    ctx.refererHeader && ctx.refererHeader.toLowerCase().startsWith('https://')
  );
  const productionTunnelHttps =
    ctx.remoteTransport === 'REMOTE_TUNNEL' && !ctx.allowLocalRelay;

  const secure = Boolean(
    ctx.secureRequest || forwardedHttps || originHttps || refererHttps || productionTunnelHttps
  );

  return { name, path: cookiePath, secure };
}

export function parseCookieHeaderMap(cookieHeader: string | undefined | null): Map<string, string> {
  const map = new Map<string, string>();
  const raw = String(cookieHeader ?? '');
  if (!raw) return map;
  for (const part of raw.split(';')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = part.slice(0, eqIdx).trim();
    const val = part.slice(eqIdx + 1).trim();
    if (!key) continue;
    try {
      map.set(key, decodeURIComponent(val));
    } catch {
      map.set(key, val);
    }
  }
  return map;
}

export class CuyaraCookieSessionManager {
  private readonly aesKey: Buffer;

  constructor(storageRootDir: string) {
    const secret = this.resolveCookieSecret(storageRootDir);
    this.aesKey = crypto
      .createHash('sha256')
      .update('cuyara-http-cookie-seal-v1:')
      .update(secret)
      .digest();
  }

  private resolveCookieSecret(storageRootDir: string): Buffer {
    const envSecret = String(process.env.CUYARA_SESSION_SECRET ?? '').trim();
    if (envSecret.length >= 16) {
      return crypto.createHash('sha256').update(envSecret, 'utf8').digest();
    }
    const keyPath = resolveSafeSubpath(storageRootDir, '.cuyara_session.key');
    if (fs.existsSync(keyPath)) {
      try {
        const hex = fs.readFileSync(keyPath, 'utf8').trim();
        if (/^[a-f0-9]{64}$/i.test(hex)) {
          return Buffer.from(hex, 'hex');
        }
      } catch {
        // Fallback below
      }
    }
    const generated = crypto.randomBytes(32);
    try {
      fs.mkdirSync(storageRootDir, { recursive: true });
      fs.writeFileSync(keyPath, generated.toString('hex'), { encoding: 'utf8', mode: 0o600 });
    } catch {
      // Non-fatal fallback
    }
    return generated;
  }

  sealClaims(
    claims: Omit<CuyaraCookieClaims, 'v' | 'iat' | 'exp'> & { ttlSec?: number },
    cookieName: string
  ): { token: string; maxAgeSec: number } {
    const now = Date.now();
    const maxAgeSec = Math.max(
      60,
      Math.min(30 * 24 * 3600, Math.floor(claims.ttlSec ?? DEFAULT_COOKIE_MAX_AGE_SEC))
    );
    const full: CuyaraCookieClaims = {
      v: 1,
      ...(claims.hId ? { hId: claims.hId } : {}),
      ...(claims.rId ? { rId: claims.rId } : {}),
      ...(typeof claims.rVer === 'number' ? { rVer: claims.rVer } : {}),
      ...(claims.dId ? { dId: claims.dId } : {}),
      ...(claims.oTok ? { oTok: claims.oTok } : {}),
      ...(claims.uTok ? { uTok: claims.uTok } : {}),
      iat: now,
      exp: now + maxAgeSec * 1000,
    };
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', this.aesKey, iv);
    cipher.setAAD(Buffer.from(`cuyara-cookie-v1:${cookieName}`, 'utf8'));
    const encrypted = Buffer.concat([
      cipher.update(JSON.stringify(full), 'utf8'),
      cipher.final(),
    ]);
    const tag = cipher.getAuthTag();
    return {
      token: `cs1.${toBase64Url(iv)}.${toBase64Url(encrypted)}.${toBase64Url(tag)}`,
      maxAgeSec,
    };
  }

  unsealClaims(
    rawValue: string | undefined | null,
    cookieName: string,
    expectedHostId?: string | null
  ): CuyaraCookieClaims | null {
    const token = String(rawValue ?? '').trim();
    if (!token.startsWith('cs1.')) return null;
    const parts = token.split('.');
    if (parts.length !== 4) return null;
    try {
      const iv = fromBase64Url(parts[1]);
      const encrypted = fromBase64Url(parts[2]);
      const tag = fromBase64Url(parts[3]);
      if (iv.length !== 12 || tag.length !== 16) return null;
      const decipher = crypto.createDecipheriv('aes-256-gcm', this.aesKey, iv);
      decipher.setAAD(Buffer.from(`cuyara-cookie-v1:${cookieName}`, 'utf8'));
      decipher.setAuthTag(tag);
      const plain = Buffer.concat([decipher.update(encrypted), decipher.final()]).toString('utf8');
      const parsed = JSON.parse(plain) as Partial<CuyaraCookieClaims>;
      if (parsed.v !== 1 || typeof parsed.exp !== 'number' || Date.now() >= parsed.exp) {
        return null;
      }
      if (expectedHostId) {
        const expectedSafeHost = sanitizeCookieHostSegment(expectedHostId);
        if (!parsed.hId || parsed.hId !== expectedSafeHost) {
          return null;
        }
      }
      return {
        v: 1,
        hId: typeof parsed.hId === 'string' && parsed.hId ? parsed.hId : undefined,
        rId: typeof parsed.rId === 'string' && parsed.rId ? parsed.rId : undefined,
        rVer: typeof parsed.rVer === 'number' ? parsed.rVer : undefined,
        dId: typeof parsed.dId === 'string' && parsed.dId ? parsed.dId : undefined,
        oTok: typeof parsed.oTok === 'string' && parsed.oTok ? parsed.oTok : undefined,
        uTok: typeof parsed.uTok === 'string' && parsed.uTok ? parsed.uTok : undefined,
        iat: Number(parsed.iat) || 0,
        exp: parsed.exp,
      };
    } catch {
      return null;
    }
  }

  readFromRequest(
    cookieHeader: string | undefined | null,
    ctx: CookieTargetContext
  ): {
    cookieName: string;
    claims: CuyaraCookieClaims | null;
    hadRawCookie: boolean;
  } {
    const desc = resolveCookieDescriptor(ctx);
    const map = parseCookieHeaderMap(cookieHeader);
    const rawVal = map.get(desc.name);
    if (rawVal) {
      return {
        cookieName: desc.name,
        claims: this.unsealClaims(rawVal, desc.name, ctx.hostId ?? undefined),
        hadRawCookie: true,
      };
    }
    return {
      cookieName: desc.name,
      claims: null,
      hadRawCookie: false,
    };
  }

  buildSetCookieHeader(
    claims: Omit<CuyaraCookieClaims, 'v' | 'iat' | 'exp'> & { ttlSec?: number },
    ctx: CookieTargetContext
  ): string {
    const desc = resolveCookieDescriptor(ctx);
    const hasAnyField = Boolean(claims.rId || claims.dId || claims.oTok || claims.uTok);
    if (!hasAnyField) {
      return this.buildClearCookieHeader(ctx);
    }
    const safeHost = ctx.hostId ? sanitizeCookieHostSegment(ctx.hostId) : claims.hId;
    const { token, maxAgeSec } = this.sealClaims(
      { ...claims, ...(safeHost ? { hId: safeHost } : {}) },
      desc.name
    );
    // Single Set-Cookie string without Expires (no commas) so Cloudflare Worker / proxy preserves it cleanly
    const parts = [
      `${desc.name}=${token}`,
      `Path=${desc.path}`,
      'HttpOnly',
      'SameSite=Lax',
      `Max-Age=${maxAgeSec}`,
    ];
    if (desc.secure) {
      parts.push('Secure');
    }
    return parts.join('; ');
  }

  buildClearCookieHeader(ctx: CookieTargetContext): string {
    const desc = resolveCookieDescriptor(ctx);
    const parts = [
      `${desc.name}=`,
      `Path=${desc.path}`,
      'HttpOnly',
      'SameSite=Lax',
      'Max-Age=0',
    ];
    if (desc.secure) {
      parts.push('Secure');
    }
    return parts.join('; ');
  }
}

export function validateCookieCsrfAndOrigin(
  req: http.IncomingMessage & { method?: string; isRemoteClient?: boolean },
  options: {
    allowedProxyOrigins: Set<string>;
    allowedConfiguredOrigins?: Set<string>;
    trustProxy?: boolean;
    allowLocalLoopback?: boolean;
  }
): { ok: boolean; reason?: string } {
  const method = String(req.method ?? 'GET').toUpperCase();
  if (SAFE_METHODS.has(method)) {
    return { ok: true };
  }

  const secFetchSite =
    typeof req.headers['sec-fetch-site'] === 'string'
      ? req.headers['sec-fetch-site'].trim().toLowerCase()
      : '';
  if (secFetchSite === 'cross-site') {
    return { ok: false, reason: 'Permintaan lintas-situs (Sec-Fetch-Site: cross-site) ditolak.' };
  }

  const originHeader =
    typeof req.headers.origin === 'string' ? req.headers.origin.trim() : '';
  let candidateOrigin = originHeader;
  if (!candidateOrigin && typeof req.headers.referer === 'string' && req.headers.referer.trim()) {
    try {
      candidateOrigin = new URL(req.headers.referer.trim()).origin;
    } catch {
      return { ok: false, reason: 'Header Referer tidak valid.' };
    }
  }

  if (!candidateOrigin) {
    if (secFetchSite && secFetchSite !== 'same-origin' && secFetchSite !== 'same-site' && secFetchSite !== 'none') {
      return { ok: false, reason: 'Konteks origin permintaan tidak diizinkan.' };
    }
    return { ok: true };
  }

  if (isWorkersDevUrl(candidateOrigin)) {
    return { ok: false, reason: 'Origin workers.dev tidak diizinkan.' };
  }

  const hostHeader = typeof req.headers.host === 'string' ? req.headers.host.trim() : '';
  const fwdHost =
    options.trustProxy && !req.isRemoteClient && typeof req.headers['x-forwarded-host'] === 'string'
      ? req.headers['x-forwarded-host'].split(',')[0]?.trim()
      : '';

  const isSameHostOrigin = (h: string) =>
    Boolean(h && (candidateOrigin === `http://${h}` || candidateOrigin === `https://${h}`));

  if (
    isSameHostOrigin(hostHeader) ||
    isSameHostOrigin(fwdHost) ||
    options.allowedProxyOrigins.has(candidateOrigin) ||
    Boolean(options.allowedConfiguredOrigins?.has(candidateOrigin)) ||
    (options.allowLocalLoopback &&
      /^https?:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?$/i.test(candidateOrigin))
  ) {
    return { ok: true };
  }

  return { ok: false, reason: `Origin "${candidateOrigin}" tidak diizinkan untuk permintaan sesi ini.` };
}
