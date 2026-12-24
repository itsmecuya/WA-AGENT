import fs from 'node:fs';
import path from 'node:path';
import { resolveSafeSubpath } from './configManager.ts';
import { atomicWriteFileWithFsync } from './connectionResilience.ts';
import {
  ImageHostingService,
  type HostingFetchFn,
  type ImageUploadResult,
} from './imageHostingService.ts';
import type { StructuredBotLogger } from './logger.ts';
import { validateSafeExternalUrl } from './mediaEngine.ts';

export type AssetConfigKey =
  | 'CUYARA_MENU_BANNER_URL'
  | 'CUYARA_MENU_ACCOUNT_IMAGE_URL'
  | 'CUYARA_MENU_SYSTEM_IMAGE_URL'
  | 'CUYARA_MENU_MEDIA_IMAGE_URL'
  | 'CUYARA_MENU_DOWNLOADER_IMAGE_URL'
  | 'CUYARA_MENU_STORY_IMAGE_URL'
  | 'CUYARA_MENU_REMOTE_IMAGE_URL'
  | 'CUYARA_MENU_DONATION_IMAGE_URL';

export interface AssetConfigDefinition {
  key: AssetConfigKey;
  label: string;
  description: string;
  localFallbackRelPath: string | null;
  category: 'MENU';
}

export const ASSET_CONFIG_DEFINITIONS: AssetConfigDefinition[] = [
  {
    key: 'CUYARA_MENU_BANNER_URL',
    label: 'Banner Menu Utama',
    description: 'Banner anime utama untuk #menu dan #fitur',
    localFallbackRelPath: 'server/assets/menu/banner.jpg',
    category: 'MENU',
  },
  {
    key: 'CUYARA_MENU_ACCOUNT_IMAGE_URL',
    label: 'Thumbnail Akun & Keamanan',
    description: 'Thumbnail kategori Akun, Pairing, Owner & Keamanan',
    localFallbackRelPath: 'server/assets/menu/account.jpg',
    category: 'MENU',
  },
  {
    key: 'CUYARA_MENU_SYSTEM_IMAGE_URL',
    label: 'Thumbnail Sistem & Runtime',
    description: 'Thumbnail kategori Sistem, Status, Mode & Diagnostik',
    localFallbackRelPath: 'server/assets/menu/system.jpg',
    category: 'MENU',
  },
  {
    key: 'CUYARA_MENU_MEDIA_IMAGE_URL',
    label: 'Thumbnail Media & Stiker',
    description: 'Thumbnail kategori Stiker, Brat, Media & QR/PDF',
    localFallbackRelPath: 'server/assets/menu/media.jpg',
    category: 'MENU',
  },
  {
    key: 'CUYARA_MENU_DOWNLOADER_IMAGE_URL',
    label: 'Thumbnail Downloader',
    description: 'Thumbnail kategori Auto Downloader, View Once & Media',
    localFallbackRelPath: 'server/assets/menu/downloader.jpg',
    category: 'MENU',
  },
  {
    key: 'CUYARA_MENU_STORY_IMAGE_URL',
    label: 'Thumbnail Story Manager',
    description: 'Thumbnail kategori Story WA, Whitelist, Blacklist & Post Story',
    localFallbackRelPath: 'server/assets/menu/story.jpg',
    category: 'MENU',
  },
  {
    key: 'CUYARA_MENU_REMOTE_IMAGE_URL',
    label: 'Thumbnail Remote Control',
    description: 'Thumbnail kategori Remote Control Internet & Tunnel Vercel',
    localFallbackRelPath: 'server/assets/menu/remote.jpg',
    category: 'MENU',
  },
  {
    key: 'CUYARA_MENU_DONATION_IMAGE_URL',
    label: 'Thumbnail Header Informasi',
    description: 'Thumbnail pembuka informasi & dukungan pengembang',
    localFallbackRelPath: 'server/assets/menu/donation.jpg',
    category: 'MENU',
  },
];

export type AssetReachabilityStatus = 'UNCONFIGURED' | 'UNKNOWN' | 'REACHABLE' | 'UNREACHABLE';

export interface AssetConfigItemState {
  key: AssetConfigKey;
  label: string;
  description: string;
  category: 'MENU';
  url: string;
  defaultUrl: string;
  source: 'CUSTOM' | 'ENV' | 'LOCAL_FALLBACK' | 'UNCONFIGURED';
  hasLocalFallback: boolean;
  localPreviewPath: string | null;
  lastCheckStatus: AssetReachabilityStatus;
  lastCheckedAtMs: number | null;
  lastCheckError: string | null;
  contentType: string | null;
}

export interface AssetConfigSnapshot {
  updatedAtMs: number | null;
  items: AssetConfigItemState[];
}

interface StoredAssetConfigFile {
  version: 1;
  updatedAtMs: number | null;
  urls: Partial<Record<AssetConfigKey, string>>;
  checks: Partial<
    Record<
      AssetConfigKey,
      {
        status: AssetReachabilityStatus;
        checkedAtMs: number;
        error: string | null;
        contentType: string | null;
      }
    >
  >;
}

const VALID_KEYS = new Set<AssetConfigKey>(ASSET_CONFIG_DEFINITIONS.map((d) => d.key));

export function isValidAssetConfigKey(raw: string): raw is AssetConfigKey {
  return VALID_KEYS.has(raw as AssetConfigKey);
}

async function assertHttpsAssetUrl(rawUrl: string): Promise<string> {
  const parsed = await validateSafeExternalUrl(rawUrl, 'URL aset gambar');
  if (parsed.protocol !== 'https:') {
    throw new Error('URL aset gambar wajib menggunakan protokol HTTPS.');
  }
  return parsed.toString();
}

export class AssetConfigManager {
  private readonly sharedRootDir: string;
  private readonly configFilePath: string;
  private readonly imageHostingService: ImageHostingService | null;
  private readonly logger?: StructuredBotLogger;
  private readonly fetchFn: HostingFetchFn;
  private readonly projectRootDir: string;
  private readonly localAssetCache = new Map<
    AssetConfigKey,
    { buffer: Buffer; mimeType: string; filePath: string }
  >();
  private state: StoredAssetConfigFile;

  constructor(options: {
    sharedRootDir: string;
    imageHostingService?: ImageHostingService | null;
    logger?: StructuredBotLogger;
    fetchFn?: HostingFetchFn;
    projectRootDir?: string;
  }) {
    this.sharedRootDir = path.resolve(options.sharedRootDir);
    fs.mkdirSync(this.sharedRootDir, { recursive: true });
    this.configFilePath = resolveSafeSubpath(this.sharedRootDir, 'asset-urls.json');
    this.imageHostingService = options.imageHostingService ?? null;
    this.logger = options.logger;
    this.fetchFn = options.fetchFn ?? ((input, init) => fetch(input, init));
    this.projectRootDir = path.resolve(options.projectRootDir ?? process.cwd());
    this.state = this.loadState();
  }

  private loadState(): StoredAssetConfigFile {
    if (!fs.existsSync(this.configFilePath)) {
      return { version: 1, updatedAtMs: null, urls: {}, checks: {} };
    }
    try {
      const parsed = JSON.parse(fs.readFileSync(this.configFilePath, 'utf8')) as Partial<StoredAssetConfigFile>;
      const cleanUrls: Partial<Record<AssetConfigKey, string>> = {};
      if (parsed.urls && typeof parsed.urls === 'object') {
        for (const [k, v] of Object.entries(parsed.urls)) {
          if (isValidAssetConfigKey(k) && typeof v === 'string' && v.trim()) {
            cleanUrls[k] = v.trim();
          }
        }
      }
      return {
        version: 1,
        updatedAtMs:
          typeof parsed.updatedAtMs === 'number' && Number.isFinite(parsed.updatedAtMs)
            ? parsed.updatedAtMs
            : null,
        urls: cleanUrls,
        checks: parsed.checks && typeof parsed.checks === 'object' ? parsed.checks : {},
      };
    } catch {
      return { version: 1, updatedAtMs: null, urls: {}, checks: {} };
    }
  }

  private saveState(): void {
    atomicWriteFileWithFsync(this.configFilePath, JSON.stringify(this.state, null, 2));
  }

  private resolveLocalAssetPath(relPath: string | null): string | null {
    if (!relPath) return null;
    const normalizedRel = path.posix.normalize(relPath.replace(/\\/g, '/'));
    if (normalizedRel.includes('..') || !normalizedRel.startsWith('server/assets/menu/')) {
      return null;
    }
    const baseDirs = [this.projectRootDir, process.cwd()];
    for (const root of baseDirs) {
      const allowedRoot = path.resolve(root, 'server/assets/menu');
      const candidate = path.resolve(root, normalizedRel);
      if (
        (candidate === allowedRoot || candidate.startsWith(allowedRoot + path.sep)) &&
        fs.existsSync(candidate) &&
        fs.statSync(candidate).isFile()
      ) {
        return candidate;
      }
    }
    return null;
  }

  getLocalAssetBuffer(key: AssetConfigKey): { buffer: Buffer; mimeType: string; filePath: string } | null {
    const cached = this.localAssetCache.get(key);
    if (cached && cached.buffer.length > 0) {
      return cached;
    }
    const def = ASSET_CONFIG_DEFINITIONS.find((d) => d.key === key);
    if (!def || !def.localFallbackRelPath) return null;
    const absPath = this.resolveLocalAssetPath(def.localFallbackRelPath);
    if (!absPath) return null;
    const buffer = fs.readFileSync(absPath);
    if (!buffer || buffer.length === 0) return null;
    const ext = path.extname(absPath).toLowerCase();
    const mimeType =
      ext === '.png'
        ? 'image/png'
        : ext === '.webp'
          ? 'image/webp'
          : 'image/jpeg';
    const entry = { buffer, mimeType, filePath: absPath };
    this.localAssetCache.set(key, entry);
    return entry;
  }

  resolveConfiguredUrl(key: AssetConfigKey): {
    url: string;
    source: 'CUSTOM' | 'ENV' | 'UNCONFIGURED';
  } {
    const custom = this.state.urls[key];
    if (custom && custom.trim()) {
      return { url: custom.trim(), source: 'CUSTOM' };
    }
    const envVal = process.env[key];
    if (typeof envVal === 'string' && envVal.trim()) {
      return { url: envVal.trim(), source: 'ENV' };
    }
    return { url: '', source: 'UNCONFIGURED' };
  }

  async resolveMediaBuffer(
    key: AssetConfigKey,
    options?: { timeoutMs?: number }
  ): Promise<{ buffer: Buffer; mimeType: string; source: 'REMOTE_URL' | 'LOCAL_FALLBACK'; url?: string } | null> {
    const resolved = this.resolveConfiguredUrl(key);
    if (resolved.url) {
      try {
        const safeUrl = await assertHttpsAssetUrl(resolved.url);
        const controller = new AbortController();
        const timeoutMs = Math.max(800, Math.min(12_000, options?.timeoutMs ?? 6_000));
        const timer = setTimeout(() => controller.abort(), timeoutMs);
        try {
          const resp = await this.fetchFn(safeUrl, {
            method: 'GET',
            signal: controller.signal,
            headers: { Accept: 'image/*,*/*;q=0.8' },
          });
          if (resp.ok) {
            const arr = await resp.arrayBuffer();
            const buf = Buffer.from(arr);
            if (buf.length > 0 && buf.length <= 15 * 1024 * 1024) {
              const ct = (resp.headers.get('content-type') || 'image/jpeg').split(';')[0].trim();
              if (ct.startsWith('image/')) {
                return { buffer: buf, mimeType: ct, source: 'REMOTE_URL', url: safeUrl };
              }
            }
          }
        } finally {
          clearTimeout(timer);
        }
      } catch {
        // Fallback smoothly to bundled local thumbnail below
      }
    }

    const local = this.getLocalAssetBuffer(key);
    if (local) {
      return {
        buffer: local.buffer,
        mimeType: local.mimeType,
        source: 'LOCAL_FALLBACK',
      };
    }
    return null;
  }

  getSnapshot(): AssetConfigSnapshot {
    return {
      updatedAtMs: this.state.updatedAtMs,
      items: ASSET_CONFIG_DEFINITIONS.map((def) => {
        const resolved = this.resolveConfiguredUrl(def.key);
        const hasLocal = Boolean(this.resolveLocalAssetPath(def.localFallbackRelPath));
        const check = this.state.checks[def.key];
        const source: AssetConfigItemState['source'] =
          resolved.source === 'CUSTOM'
            ? 'CUSTOM'
            : resolved.source === 'ENV'
              ? 'ENV'
              : hasLocal
                ? 'LOCAL_FALLBACK'
                : 'UNCONFIGURED';
        const localPreviewPath = hasLocal ? `/api/bot/assets/${def.key}/local` : null;
        return {
          key: def.key,
          label: def.label,
          description: def.description,
          category: def.category,
          url: resolved.url,
          defaultUrl: localPreviewPath ?? '',
          source,
          hasLocalFallback: hasLocal,
          localPreviewPath,
          lastCheckStatus: resolved.url
            ? check?.status ?? 'UNKNOWN'
            : hasLocal
              ? 'REACHABLE'
              : 'UNCONFIGURED',
          lastCheckedAtMs: check?.checkedAtMs ?? null,
          lastCheckError: check?.error ?? null,
          contentType: check?.contentType ?? null,
        };
      }),
    };
  }

  async updateAssetUrl(key: AssetConfigKey, rawUrl: string): Promise<AssetConfigSnapshot> {
    const trimmed = String(rawUrl ?? '').trim();
    if (!trimmed) {
      delete this.state.urls[key];
      delete this.state.checks[key];
    } else {
      const safe = await assertHttpsAssetUrl(trimmed);
      this.state.urls[key] = safe;
      this.state.checks[key] = {
        status: 'UNKNOWN',
        checkedAtMs: Date.now(),
        error: null,
        contentType: null,
      };
    }
    this.state.updatedAtMs = Date.now();
    this.saveState();
    this.logger?.push(
      'INFO',
      'SYSTEM',
      `Konfigurasi aset ${key} diperbarui (${trimmed ? 'URL kustom diset' : 'kembali ke default'}).`
    );
    return this.getSnapshot();
  }

  resetAssetUrl(key?: AssetConfigKey): AssetConfigSnapshot {
    if (key) {
      delete this.state.urls[key];
      delete this.state.checks[key];
    } else {
      this.state.urls = {};
      this.state.checks = {};
    }
    this.state.updatedAtMs = Date.now();
    this.saveState();
    return this.getSnapshot();
  }

  /**
   * Pulihkan seluruh 8 aset default kategori MENU ke aset lokal bawaan.
   */
  restoreMenuDefaults(): AssetConfigSnapshot {
    for (const def of ASSET_CONFIG_DEFINITIONS) {
      if (def.category === 'MENU') {
        delete this.state.urls[def.key];
        delete this.state.checks[def.key];
      }
    }
    this.state.updatedAtMs = Date.now();
    this.saveState();
    this.logger?.push(
      'INFO',
      'SYSTEM',
      'Seluruh 8 aset menu dikembalikan ke default lokal.'
    );
    return this.getSnapshot();
  }

  async testAssetUrl(
    key: AssetConfigKey,
    candidateUrl?: string
  ): Promise<{
    key: AssetConfigKey;
    reachable: boolean;
    status: AssetReachabilityStatus;
    httpStatus: number | null;
    contentType: string | null;
    error: string | null;
    testedUrl: string;
  }> {
    const rawTarget = (candidateUrl ?? this.resolveConfiguredUrl(key).url).trim();
    if (!rawTarget) {
      const hasLocal = Boolean(this.resolveLocalAssetPath(
        ASSET_CONFIG_DEFINITIONS.find((d) => d.key === key)?.localFallbackRelPath ?? null
      ));
      return {
        key,
        reachable: hasLocal,
        status: hasLocal ? 'REACHABLE' : 'UNCONFIGURED',
        httpStatus: null,
        contentType: hasLocal ? 'image/jpeg' : null,
        error: hasLocal ? null : 'URL gambar belum dikonfigurasi.',
        testedUrl: '',
      };
    }

    let safeUrl: string;
    try {
      safeUrl = await assertHttpsAssetUrl(rawTarget);
    } catch (err) {
      const reason = err instanceof Error ? err.message : 'URL tidak valid atau melanggar keamanan SSRF.';
      this.state.checks[key] = {
        status: 'UNREACHABLE',
        checkedAtMs: Date.now(),
        error: reason,
        contentType: null,
      };
      this.saveState();
      return {
        key,
        reachable: false,
        status: 'UNREACHABLE',
        httpStatus: null,
        contentType: null,
        error: reason,
        testedUrl: rawTarget,
      };
    }

    const probe = this.imageHostingService
      ? await this.imageHostingService.verifyHostedUrlAccessible(safeUrl)
      : await (async () => {
          const controller = new AbortController();
          const timer = setTimeout(() => controller.abort(), 8000);
          try {
            const resp = await this.fetchFn(safeUrl, { method: 'HEAD', signal: controller.signal });
            return {
              accessible: resp.ok,
              httpStatus: resp.status,
              contentType: resp.headers.get('content-type'),
              error: resp.ok ? null : `HTTP ${resp.status}`,
            };
          } catch (err) {
            return {
              accessible: false,
              httpStatus: null,
              contentType: null,
              error: err instanceof Error ? err.message : 'Gagal menghubungi URL.',
            };
          } finally {
            clearTimeout(timer);
          }
        })();

    const status: AssetReachabilityStatus = probe.accessible ? 'REACHABLE' : 'UNREACHABLE';
    this.state.checks[key] = {
      status,
      checkedAtMs: Date.now(),
      error: probe.error,
      contentType: probe.contentType,
    };
    this.saveState();

    return {
      key,
      reachable: probe.accessible,
      status,
      httpStatus: probe.httpStatus,
      contentType: probe.contentType,
      error: probe.error,
      testedUrl: safeUrl,
    };
  }

  async uploadAndBindAsset(params: {
    key: AssetConfigKey;
    buffer: Buffer;
    fileName?: string;
    mimeType?: string;
  }): Promise<{ upload: ImageUploadResult; snapshot: AssetConfigSnapshot }> {
    if (!this.imageHostingService) {
      throw new Error('ImageHostingService (cdn.zass.in) tidak tersedia pada runtime ini.');
    }
    const upload = await this.imageHostingService.uploadImage(params.buffer, {
      fileName: params.fileName || `${params.key.toLowerCase()}.jpg`,
      mimeType: params.mimeType,
    });
    const probe = await this.imageHostingService.verifyHostedUrlAccessible(upload.hostedUrl);
    this.state.urls[params.key] = upload.hostedUrl;
    this.state.checks[params.key] = {
      status: probe.accessible ? 'REACHABLE' : 'UNREACHABLE',
      checkedAtMs: Date.now(),
      error: probe.error,
      contentType: probe.contentType ?? upload.inspection.detectedMimeType,
    };
    this.state.updatedAtMs = Date.now();
    this.saveState();
    return {
      upload,
      snapshot: this.getSnapshot(),
    };
  }

  /**
   * Unggah aset default lokal ke CDN (https://cdn.zass.in/).
   * Jika URL CDN yang ada sudah REACHABLE dan force=false, lewati unggah ulang.
   */
  async uploadDefaultToCdn(
    key: AssetConfigKey,
    options?: { force?: boolean }
  ): Promise<{
    skipped: boolean;
    reason?: string;
    upload?: ImageUploadResult;
    snapshot: AssetConfigSnapshot;
  }> {
    const existing = this.resolveConfiguredUrl(key);
    const check = this.state.checks[key];
    if (!options?.force && existing.url && check?.status === 'REACHABLE') {
      return {
        skipped: true,
        reason: 'URL CDN yang tersimpan sudah valid dan dapat diakses.',
        snapshot: this.getSnapshot(),
      };
    }
    const local = this.getLocalAssetBuffer(key);
    if (!local) {
      throw new Error(`Aset lokal default untuk ${key} tidak tersedia.`);
    }
    const res = await this.uploadAndBindAsset({
      key,
      buffer: local.buffer,
      fileName: path.basename(local.filePath),
      mimeType: local.mimeType,
    });
    return {
      skipped: false,
      upload: res.upload,
      snapshot: res.snapshot,
    };
  }
}
