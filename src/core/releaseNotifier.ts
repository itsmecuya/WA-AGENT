import {
  resolveMarkdownHref,
  resolveMarkdownImageSrc,
  type KeyValueStorage,
} from './githubReadme';

export const APP_CURRENT_VERSION = '1.0.0';
export const APP_CURRENT_VERSION_CODE = 1;
export const APP_PACKAGE_ID = 'wa.agent.cuya';
export const PUBLIC_RELEASES_REPO_SLUG = 'itsmecuya/CUYARA-Core';
export const GITHUB_REPO_PAGE_URL = `https://github.com/${PUBLIC_RELEASES_REPO_SLUG}`;
export const GITHUB_RELEASES_PAGE_URL = `https://github.com/${PUBLIC_RELEASES_REPO_SLUG}/releases`;
export const COMMUNITY_WHATSAPP_URL =
  'https://chat.whatsapp.com/JPFnTYtMgWk3ZTT5zk7q7d?s=cl&p=a&iam=2';
export const GITHUB_RELEASES_API_URL = `https://api.github.com/repos/${PUBLIC_RELEASES_REPO_SLUG}/releases/latest`;
export const GITHUB_RELEASES_LIST_API_URL = `https://api.github.com/repos/${PUBLIC_RELEASES_REPO_SLUG}/releases?per_page=1`;
export const GITHUB_TAGS_API_URL = `https://api.github.com/repos/${PUBLIC_RELEASES_REPO_SLUG}/tags?per_page=1`;
export const GITHUB_WELCOME_CONFIG_URL =
  'https://raw.githubusercontent.com/itsmecuya/CUYARA-Core/main/cuyara-welcome.json';
export const GITHUB_WELCOME_DEFAULT_ASSET_PATH = 'assets/welcome-banner.jpg';

export const WELCOME_DISMISSED_STORAGE_KEY = 'cuyara_core_welcome_dismissed_version_v1';

export type ReleaseCheckStatus =
  | 'update-available'
  | 'up-to-date'
  | 'no-release'
  | 'offline'
  | 'error';

export interface ReleaseApkAsset {
  name: string;
  downloadUrl: string;
  sizeBytes: number;
  sha256: string | null;
}

export interface ReleaseCheckResult {
  status: ReleaseCheckStatus;
  currentVersion: string;
  currentVersionCode: number;
  latestVersion: string | null;
  latestVersionCode: number | null;
  releaseName: string | null;
  releaseNotes: string | null;
  releaseUrl: string;
  publishedAt: string | null;
  apkAsset: ReleaseApkAsset | null;
  isOfficialSource: boolean;
  hasUpdate: boolean;
  checkedAtMs: number;
  errorMessage: string | null;
}

export interface InstalledAppVersionInfo {
  packageName: string;
  versionName: string;
  versionCode: number;
  isNativeAndroid: boolean;
}

export interface GitHubWelcomeConfig {
  enabled: boolean;
  version: string;
  badge: string;
  title: string;
  message: string;
  imagePath: string | null;
  ctaLabel: string;
  ctaUrl: string;
  latestAppVersion: string | null;
  latestAppVersionCode: number | null;
  source: 'github' | 'fallback';
}

interface GitHubReleaseAssetRaw {
  name?: string;
  browser_download_url?: string;
  size?: number;
  digest?: string;
  content_type?: string;
}

interface GitHubReleasePayloadRaw {
  tag_name?: string;
  name?: string;
  body?: string;
  html_url?: string;
  published_at?: string;
  draft?: boolean;
  assets?: GitHubReleaseAssetRaw[];
}

interface ParsedSemver {
  major: number;
  minor: number;
  patch: number;
  prerelease: string | null;
}

export function getInstalledAppVersionInfo(): InstalledAppVersionInfo {
  if (typeof window !== 'undefined') {
    const bridge = (
      window as unknown as {
        __CuyaraCoreSystemBridge?: {
          getAppVersionInfoJson?: () => string;
        };
      }
    ).__CuyaraCoreSystemBridge;
    if (bridge && typeof bridge.getAppVersionInfoJson === 'function') {
      try {
        const raw = bridge.getAppVersionInfoJson();
        const parsed = JSON.parse(raw) as Partial<InstalledAppVersionInfo>;
        const code = Number(parsed.versionCode);
        return {
          packageName:
            typeof parsed.packageName === 'string' && parsed.packageName.trim()
              ? parsed.packageName.trim()
              : APP_PACKAGE_ID,
          versionName:
            typeof parsed.versionName === 'string' && parsed.versionName.trim()
              ? parsed.versionName.trim()
              : APP_CURRENT_VERSION,
          versionCode: Number.isInteger(code) && code > 0 ? code : APP_CURRENT_VERSION_CODE,
          isNativeAndroid: true,
        };
      } catch {
        // Fallback to compiled constants below
      }
    }
  }
  return {
    packageName: APP_PACKAGE_ID,
    versionName: APP_CURRENT_VERSION,
    versionCode: APP_CURRENT_VERSION_CODE,
    isNativeAndroid: false,
  };
}

export function isPreReleaseVersion(versionName: string): boolean {
  const parsed = parseVersion(versionName);
  return Boolean(parsed?.prerelease);
}

export function getReleaseChannelLabel(
  versionName: string
): 'Release Candidate' | 'Pre-Release' | 'Stable' {
  const parsed = parseVersion(versionName);
  const pre = parsed?.prerelease ?? '';
  if (!pre) return 'Stable';
  if (/(?:^|\.)rc(?:\.|\d|$)/i.test(pre)) return 'Release Candidate';
  return 'Pre-Release';
}

export function formatInstalledVersionLabel(
  installed: Pick<InstalledAppVersionInfo, 'versionName' | 'versionCode'> = getInstalledAppVersionInfo()
): string {
  return `v${installed.versionName} (Build ${installed.versionCode})`;
}

function parseVersion(raw: string): ParsedSemver | null {
  const cleaned = raw.trim().replace(/^v/i, '');
  const match = /^(\d+)(?:\.(\d+))?(?:\.(\d+))?(?:-([0-9A-Za-z.-]+))?/.exec(cleaned);
  if (!match) return null;
  return {
    major: Number(match[1]) || 0,
    minor: Number(match[2] ?? 0) || 0,
    patch: Number(match[3] ?? 0) || 0,
    prerelease: match[4] ? match[4].toLowerCase() : null,
  };
}

/**
 * Returns > 0 if `candidate` is strictly newer than `current`,
 * 0 if equal, < 0 if older.
 */
export function compareReleaseVersions(current: string, candidate: string): number {
  const cur = parseVersion(current);
  const cand = parseVersion(candidate);
  if (!cur || !cand) {
    const a = current.trim().replace(/^v/i, '').toLowerCase();
    const b = candidate.trim().replace(/^v/i, '').toLowerCase();
    if (a === b) return 0;
    return b > a ? 1 : -1;
  }

  if (cand.major !== cur.major) return cand.major - cur.major;
  if (cand.minor !== cur.minor) return cand.minor - cur.minor;
  if (cand.patch !== cur.patch) return cand.patch - cur.patch;

  // Same major.minor.patch: stable release (null prerelease) > prerelease
  if (cur.prerelease === null && cand.prerelease === null) return 0;
  if (cur.prerelease !== null && cand.prerelease === null) return 1;
  if (cur.prerelease === null && cand.prerelease !== null) return -1;

  if (cur.prerelease === cand.prerelease) return 0;
  return (cand.prerelease ?? '') > (cur.prerelease ?? '') ? 1 : -1;
}

export function extractVersionCodeFromText(
  tagName?: string | null,
  releaseName?: string | null,
  body?: string | null
): number | null {
  const sources = [body ?? '', releaseName ?? '', tagName ?? ''];
  for (const src of sources) {
    if (!src) continue;
    const explicitMatch =
      /(?:version[\s_-]*code|build[\s_-]*(?:number|code)?|vc)\s*[:=#]?\s*(\d{1,7})\b/i.exec(src);
    if (explicitMatch) {
      const n = Number(explicitMatch[1]);
      if (Number.isInteger(n) && n > 0) return n;
    }
  }
  for (const src of [tagName ?? '', releaseName ?? '']) {
    if (!src) continue;
    const plusMatch = /\+(\d{1,7})\b/.exec(src);
    if (plusMatch) {
      const n = Number(plusMatch[1]);
      if (Number.isInteger(n) && n > 0) return n;
    }
  }
  return null;
}

export function isOfficialReleaseAssetUrl(rawUrl: string | null | undefined): boolean {
  if (!rawUrl || typeof rawUrl !== 'string') return false;
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    if (host === 'github.com') {
      return /^\/itsmecuya\/cuyara-core\/releases\/download\/.+/i.test(parsed.pathname);
    }
    if (host === 'objects.githubusercontent.com' || host === 'release-assets.githubusercontent.com') {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

function extractSha256ForAsset(
  asset: GitHubReleaseAssetRaw,
  body?: string | null
): string | null {
  if (typeof asset.digest === 'string') {
    const m = /^sha256:([a-f0-9]{64})$/i.exec(asset.digest.trim());
    if (m) return m[1].toLowerCase();
  }
  const text = typeof body === 'string' ? body : '';
  if (!text) return null;
  const escapedName = (asset.name ?? '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  if (escapedName) {
    const fileLineMatch = new RegExp(`([a-f0-9]{64})\\s+\\*?${escapedName}`, 'i').exec(text);
    if (fileLineMatch) return fileLineMatch[1].toLowerCase();
  }
  const genericMatch = /sha-?256\s*[:=]\s*`?([a-f0-9]{64})`?/i.exec(text);
  return genericMatch ? genericMatch[1].toLowerCase() : null;
}

export function extractOfficialApkAsset(
  assets: GitHubReleaseAssetRaw[] | undefined,
  body?: string | null
): ReleaseApkAsset | null {
  if (!Array.isArray(assets) || assets.length === 0) return null;
  const apkCandidates = assets.filter((item) => {
    const name = typeof item?.name === 'string' ? item.name.trim() : '';
    const url = typeof item?.browser_download_url === 'string' ? item.browser_download_url.trim() : '';
    return (
      name.toLowerCase().endsWith('.apk') &&
      !name.toLowerCase().includes('debug') &&
      isOfficialReleaseAssetUrl(url)
    );
  });
  if (apkCandidates.length === 0) return null;
  const preferred =
    apkCandidates.find((a) => /arm64|release/i.test(a.name ?? '')) ?? apkCandidates[0];
  return {
    name: String(preferred.name).trim(),
    downloadUrl: String(preferred.browser_download_url).trim(),
    sizeBytes: typeof preferred.size === 'number' && preferred.size > 0 ? preferred.size : 0,
    sha256: extractSha256ForAsset(preferred, body),
  };
}

function resolveHasUpdate(
  currentVersion: string,
  currentVersionCode: number,
  latestVersion: string,
  latestVersionCode: number | null
): boolean {
  if (latestVersionCode !== null && Number.isInteger(latestVersionCode) && latestVersionCode > 0) {
    return latestVersionCode > currentVersionCode;
  }
  return compareReleaseVersions(currentVersion, latestVersion) > 0;
}

export interface NetworkFetchOptions {
  fetchImpl?: typeof fetch;
  isOnline?: () => boolean;
  nowMs?: () => number;
  currentVersion?: string;
  currentVersionCode?: number;
}

export async function checkLatestGitHubRelease(
  options: NetworkFetchOptions = {}
): Promise<ReleaseCheckResult> {
  const installed = getInstalledAppVersionInfo();
  const fetchFn = options.fetchImpl ?? (typeof fetch !== 'undefined' ? fetch : undefined);
  const isOnline =
    options.isOnline ??
    (() => (typeof navigator !== 'undefined' ? navigator.onLine !== false : true));
  const nowMs = options.nowMs ?? (() => Date.now());
  const currentVersion = options.currentVersion ?? installed.versionName;
  const currentVersionCode = options.currentVersionCode ?? installed.versionCode;

  if (!isOnline()) {
    return {
      status: 'offline',
      currentVersion,
      currentVersionCode,
      latestVersion: null,
      latestVersionCode: null,
      releaseName: null,
      releaseNotes: null,
      releaseUrl: GITHUB_RELEASES_PAGE_URL,
      publishedAt: null,
      apkAsset: null,
      isOfficialSource: true,
      hasUpdate: false,
      checkedAtMs: nowMs(),
      errorMessage: 'Offline: tidak dapat memeriksa rilis terbaru GitHub.',
    };
  }

  if (!fetchFn) {
    return {
      status: 'error',
      currentVersion,
      currentVersionCode,
      latestVersion: null,
      latestVersionCode: null,
      releaseName: null,
      releaseNotes: null,
      releaseUrl: GITHUB_RELEASES_PAGE_URL,
      publishedAt: null,
      apkAsset: null,
      isOfficialSource: true,
      hasUpdate: false,
      checkedAtMs: nowMs(),
      errorMessage: 'Fetch API tidak tersedia.',
    };
  }

  const buildFromRelease = (rel: GitHubReleasePayloadRaw): ReleaseCheckResult | null => {
    const tagName = typeof rel.tag_name === 'string' ? rel.tag_name.trim() : '';
    if (!tagName) return null;
    const releaseName =
      typeof rel.name === 'string' && rel.name.trim() ? rel.name.trim() : tagName;
    const releaseNotes =
      typeof rel.body === 'string' && rel.body.trim() ? rel.body.trim() : null;
    const latestVersionCode = extractVersionCodeFromText(tagName, releaseName, releaseNotes);
    const hasUpdate = resolveHasUpdate(
      currentVersion,
      currentVersionCode,
      tagName,
      latestVersionCode
    );
    const safeUrl = resolveMarkdownHref(rel.html_url) ?? GITHUB_RELEASES_PAGE_URL;
    const apkAsset = extractOfficialApkAsset(rel.assets, releaseNotes);
    return {
      status: hasUpdate ? 'update-available' : 'up-to-date',
      currentVersion,
      currentVersionCode,
      latestVersion: tagName,
      latestVersionCode,
      releaseName,
      releaseNotes,
      releaseUrl: safeUrl,
      publishedAt: typeof rel.published_at === 'string' ? rel.published_at : null,
      apkAsset,
      isOfficialSource: safeUrl.toLowerCase().startsWith(GITHUB_RELEASES_PAGE_URL.toLowerCase()),
      hasUpdate,
      checkedAtMs: nowMs(),
      errorMessage: null,
    };
  };

  try {
    const res = await fetchFn(GITHUB_RELEASES_API_URL, {
      method: 'GET',
      cache: 'no-cache',
      headers: { Accept: 'application/vnd.github+json' },
    });

    if (res.status === 404) {
      // Check pre-releases list first (/releases/latest returns 404 if only pre-releases exist)
      const listRes = await fetchFn(GITHUB_RELEASES_LIST_API_URL, {
        method: 'GET',
        cache: 'no-cache',
        headers: { Accept: 'application/vnd.github+json' },
      });
      if (listRes.ok) {
        const list = (await listRes.json()) as GitHubReleasePayloadRaw[];
        const firstRelease = Array.isArray(list)
          ? list.find((r) => r && !r.draft && r.tag_name)
          : null;
        if (firstRelease) {
          const built = buildFromRelease(firstRelease);
          if (built) return built;
        }
      }

      // Check git tags fallback in case owner pushed a tag without publishing a GitHub Release yet
      const tagsRes = await fetchFn(GITHUB_TAGS_API_URL, {
        method: 'GET',
        cache: 'no-cache',
        headers: { Accept: 'application/vnd.github+json' },
      });
      if (tagsRes.ok) {
        const tags = (await tagsRes.json()) as Array<{ name?: string }>;
        const latestTag = Array.isArray(tags) && tags[0]?.name ? tags[0].name.trim() : null;
        if (latestTag) {
          const latestVersionCode = extractVersionCodeFromText(latestTag, null, null);
          const hasUpdate = resolveHasUpdate(
            currentVersion,
            currentVersionCode,
            latestTag,
            latestVersionCode
          );
          return {
            status: hasUpdate ? 'update-available' : 'up-to-date',
            currentVersion,
            currentVersionCode,
            latestVersion: latestTag,
            latestVersionCode,
            releaseName: `Tag ${latestTag}`,
            releaseNotes: null,
            releaseUrl: GITHUB_RELEASES_PAGE_URL,
            publishedAt: null,
            apkAsset: null,
            isOfficialSource: true,
            hasUpdate,
            checkedAtMs: nowMs(),
            errorMessage: null,
          };
        }
      }

      return {
        status: 'no-release',
        currentVersion,
        currentVersionCode,
        latestVersion: null,
        latestVersionCode: null,
        releaseName: null,
        releaseNotes: null,
        releaseUrl: GITHUB_RELEASES_PAGE_URL,
        publishedAt: null,
        apkAsset: null,
        isOfficialSource: true,
        hasUpdate: false,
        checkedAtMs: nowMs(),
        errorMessage: null,
      };
    }

    if (!res.ok) {
      return {
        status: 'error',
        currentVersion,
        currentVersionCode,
        latestVersion: null,
        latestVersionCode: null,
        releaseName: null,
        releaseNotes: null,
        releaseUrl: GITHUB_RELEASES_PAGE_URL,
        publishedAt: null,
        apkAsset: null,
        isOfficialSource: true,
        hasUpdate: false,
        checkedAtMs: nowMs(),
        errorMessage: `Gagal memeriksa rilis GitHub (HTTP ${res.status}).`,
      };
    }

    const data = (await res.json()) as GitHubReleasePayloadRaw;
    const built = buildFromRelease(data);
    if (built) return built;

    return {
      status: 'no-release',
      currentVersion,
      currentVersionCode,
      latestVersion: null,
      latestVersionCode: null,
      releaseName: null,
      releaseNotes: null,
      releaseUrl: GITHUB_RELEASES_PAGE_URL,
      publishedAt: null,
      apkAsset: null,
      isOfficialSource: true,
      hasUpdate: false,
      checkedAtMs: nowMs(),
      errorMessage: null,
    };
  } catch (err) {
    return {
      status: 'error',
      currentVersion,
      currentVersionCode,
      latestVersion: null,
      latestVersionCode: null,
      releaseName: null,
      releaseNotes: null,
      releaseUrl: GITHUB_RELEASES_PAGE_URL,
      publishedAt: null,
      apkAsset: null,
      isOfficialSource: true,
      hasUpdate: false,
      checkedAtMs: nowMs(),
      errorMessage:
        err instanceof Error && err.message
          ? `Gagal mengecek rilis GitHub (${err.message}).`
          : 'Gagal mengecek rilis GitHub.',
    };
  }
}

export function mergeVersionWithWelcomeFallback(
  releaseResult: ReleaseCheckResult,
  welcomeLatestVersion: string | null,
  currentVersion = releaseResult.currentVersion || APP_CURRENT_VERSION,
  welcomeLatestVersionCode: number | null = null
): ReleaseCheckResult {
  if (releaseResult.hasUpdate) return releaseResult;
  // If official GitHub Releases already reported a valid versionCode <= currentVersionCode, do not override it
  if (
    releaseResult.status === 'up-to-date' &&
    releaseResult.latestVersionCode !== null &&
    (welcomeLatestVersionCode === null || welcomeLatestVersionCode <= releaseResult.currentVersionCode)
  ) {
    return releaseResult;
  }

  if (
    welcomeLatestVersionCode !== null &&
    Number.isInteger(welcomeLatestVersionCode) &&
    welcomeLatestVersionCode > releaseResult.currentVersionCode
  ) {
    const label = welcomeLatestVersion?.trim() || `build-${welcomeLatestVersionCode}`;
    return {
      ...releaseResult,
      status: 'update-available',
      latestVersion: label,
      latestVersionCode: welcomeLatestVersionCode,
      releaseName: `Update ${label}`,
      hasUpdate: true,
    };
  }

  if (!welcomeLatestVersion || !welcomeLatestVersion.trim()) return releaseResult;

  const isNewer = compareReleaseVersions(currentVersion, welcomeLatestVersion) > 0;
  if (!isNewer) return releaseResult;

  return {
    ...releaseResult,
    status: 'update-available',
    latestVersion: welcomeLatestVersion.trim(),
    releaseName: `Update ${welcomeLatestVersion.trim()}`,
    hasUpdate: true,
  };
}

export function buildDefaultWelcomeConfig(): GitHubWelcomeConfig {
  return {
    enabled: true,
    version: '1.2.0',
    badge: 'WA AGENT · PLATFORM OTOMASI WHATSAPP',
    title: 'Selamat Datang di WA AGENT',
    message:
      'WA AGENT merupakan platform inti otomasi WhatsApp dengan isolasi penyimpanan mandiri, manajemen multi-bot, fitur otomatisasi, kecerdasan buatan Gemini, pengelolaan media, dan kontrol runtime dalam satu aplikasi Android.',
    imagePath: null,
    ctaLabel: 'Cek Update',
    ctaUrl: GITHUB_RELEASES_PAGE_URL,
    latestAppVersion: null,
    latestAppVersionCode: null,
    source: 'fallback',
  };
}

export async function loadGitHubWelcomeConfig(
  options: NetworkFetchOptions = {}
): Promise<GitHubWelcomeConfig> {
  const fallback = buildDefaultWelcomeConfig();
  const fetchFn = options.fetchImpl ?? (typeof fetch !== 'undefined' ? fetch : undefined);
  const isOnline =
    options.isOnline ??
    (() => (typeof navigator !== 'undefined' ? navigator.onLine !== false : true));

  if (!isOnline() || !fetchFn) {
    return fallback;
  }

  try {
    const res = await fetchFn(GITHUB_WELCOME_CONFIG_URL, {
      method: 'GET',
      cache: 'no-cache',
    });
    if (!res.ok) {
      return fallback;
    }
    const raw = (await res.json()) as Partial<GitHubWelcomeConfig>;
    if (!raw || typeof raw !== 'object') {
      return fallback;
    }

    const resolvedImg =
      typeof raw.imagePath === 'string' && raw.imagePath.trim()
        ? resolveMarkdownImageSrc(raw.imagePath.trim())
        : null;
    const resolvedCtaUrl =
      typeof raw.ctaUrl === 'string' && raw.ctaUrl.trim()
        ? resolveMarkdownHref(raw.ctaUrl.trim()) ?? fallback.ctaUrl
        : fallback.ctaUrl;

    const rawVc = Number(raw.latestAppVersionCode);

    return {
      enabled: raw.enabled !== false,
      version:
        typeof raw.version === 'string' && raw.version.trim()
          ? raw.version.trim()
          : fallback.version,
      badge:
        typeof raw.badge === 'string' && raw.badge.trim() ? raw.badge.trim() : fallback.badge,
      title:
        typeof raw.title === 'string' && raw.title.trim() ? raw.title.trim() : fallback.title,
      message:
        typeof raw.message === 'string' && raw.message.trim()
          ? raw.message.trim()
          : fallback.message,
      imagePath: resolvedImg,
      ctaLabel:
        typeof raw.ctaLabel === 'string' && raw.ctaLabel.trim()
          ? raw.ctaLabel.trim()
          : fallback.ctaLabel,
      ctaUrl: resolvedCtaUrl,
      latestAppVersion:
        typeof raw.latestAppVersion === 'string' && raw.latestAppVersion.trim()
          ? raw.latestAppVersion.trim()
          : null,
      latestAppVersionCode: Number.isInteger(rawVc) && rawVc > 0 ? rawVc : null,
      source: 'github',
    };
  } catch {
    return fallback;
  }
}

export function getWelcomeAppDismissalId(
  installed: Pick<
    InstalledAppVersionInfo,
    'packageName' | 'versionName' | 'versionCode'
  > = getInstalledAppVersionInfo()
): string {
  const pkg = (installed.packageName || APP_PACKAGE_ID).trim() || APP_PACKAGE_ID;
  const verName = (installed.versionName || APP_CURRENT_VERSION).trim() || APP_CURRENT_VERSION;
  const verCode =
    Number.isInteger(installed.versionCode) && installed.versionCode > 0
      ? installed.versionCode
      : APP_CURRENT_VERSION_CODE;
  return `${pkg}#${verName}#${verCode}`;
}

export function hasDismissedWelcomeVersion(
  storage: KeyValueStorage | null,
  versionOrAppId: string
): boolean {
  if (!storage || !versionOrAppId.trim()) return false;
  try {
    return storage.getItem(WELCOME_DISMISSED_STORAGE_KEY) === versionOrAppId.trim();
  } catch {
    return false;
  }
}

export function markWelcomeVersionDismissed(
  storage: KeyValueStorage | null,
  versionOrAppId: string
): void {
  if (!storage || !versionOrAppId.trim()) return;
  try {
    storage.setItem(WELCOME_DISMISSED_STORAGE_KEY, versionOrAppId.trim());
  } catch {
    // Ignore storage errors
  }
}

export function shouldShowWelcomePopup(
  storage: KeyValueStorage | null,
  config: Pick<GitHubWelcomeConfig, 'enabled'>,
  installed: Pick<
    InstalledAppVersionInfo,
    'packageName' | 'versionName' | 'versionCode'
  > = getInstalledAppVersionInfo()
): boolean {
  if (!config.enabled) return false;
  return !hasDismissedWelcomeVersion(storage, getWelcomeAppDismissalId(installed));
}

export function dismissWelcomePopupForCurrentAppVersion(
  storage: KeyValueStorage | null,
  installed: Pick<
    InstalledAppVersionInfo,
    'packageName' | 'versionName' | 'versionCode'
  > = getInstalledAppVersionInfo()
): string {
  const dismissalId = getWelcomeAppDismissalId(installed);
  markWelcomeVersionDismissed(storage, dismissalId);
  return dismissalId;
}

export const UPDATE_SNOOZED_STORAGE_KEY = 'cuyara_core_update_snoozed_release_v1';

export function buildReleaseSnoozeId(result: Pick<ReleaseCheckResult, 'latestVersion' | 'latestVersionCode'>): string {
  const ver = (result.latestVersion ?? '').trim();
  const vc = result.latestVersionCode ?? 0;
  return `${ver}#${vc}`;
}

export function isReleaseSnoozed(
  storage: KeyValueStorage | null,
  result: Pick<ReleaseCheckResult, 'latestVersion' | 'latestVersionCode'> | null
): boolean {
  if (!storage || !result) return false;
  const key = buildReleaseSnoozeId(result);
  if (key === '#0') return false;
  try {
    return storage.getItem(UPDATE_SNOOZED_STORAGE_KEY) === key;
  } catch {
    return false;
  }
}

export function markReleaseSnoozed(
  storage: KeyValueStorage | null,
  result: Pick<ReleaseCheckResult, 'latestVersion' | 'latestVersionCode'> | null
): void {
  if (!storage || !result) return;
  const key = buildReleaseSnoozeId(result);
  if (key === '#0') return;
  try {
    storage.setItem(UPDATE_SNOOZED_STORAGE_KEY, key);
  } catch {
    // Ignore storage errors
  }
}

