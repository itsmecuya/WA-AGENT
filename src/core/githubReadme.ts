export const CUYARA_REPO_URL = 'https://github.com/itsmecuya/CUYARA-Core';
export const CUYARA_README_BLOB_URL =
  'https://github.com/itsmecuya/CUYARA-Core/blob/main/README.md';
export const CUYARA_README_RAW_URL =
  'https://raw.githubusercontent.com/itsmecuya/CUYARA-Core/main/README.md';
export const CUYARA_REPO_BLOB_BASE =
  'https://github.com/itsmecuya/CUYARA-Core/blob/main/';
export const CUYARA_REPO_RAW_BASE =
  'https://raw.githubusercontent.com/itsmecuya/CUYARA-Core/main/';

export const README_CACHE_STORAGE_KEY = 'cuyara_core_github_readme_cache_v1';

export interface ReadmeCacheEntry {
  markdown: string;
  etag: string | null;
  lastModified: string | null;
  fetchedAtMs: number;
}

export type ReadmeErrorKind =
  | 'offline'
  | 'rate-limit'
  | 'http'
  | 'empty'
  | 'network';

export interface ReadmeLoadResult {
  markdown: string | null;
  source: 'network' | 'cache-validated' | 'cache-fallback' | 'none';
  etag: string | null;
  lastModified: string | null;
  fetchedAtMs: number | null;
  errorKind: ReadmeErrorKind | null;
  errorMessage: string | null;
}

export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

const UNSAFE_PROTOCOL_RE = /^\s*(javascript|vbscript|data|file|blob):/i;

export function resolveMarkdownHref(rawHref: string | undefined | null): string | null {
  if (!rawHref) return null;
  const trimmed = rawHref.trim();
  if (!trimmed || UNSAFE_PROTOCOL_RE.test(trimmed)) return null;
  if (trimmed.startsWith('#')) return trimmed;
  if (trimmed.startsWith('//')) return `https:${trimmed}`;

  try {
    if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)) {
      const parsed = new URL(trimmed);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        return parsed.toString();
      }
      return null;
    }
    const cleanRel = trimmed.replace(/^\/+/, '');
    return new URL(cleanRel, CUYARA_REPO_BLOB_BASE).toString();
  } catch {
    return null;
  }
}

export function resolveMarkdownImageSrc(rawSrc: string | undefined | null): string | null {
  if (!rawSrc) return null;
  const trimmed = rawSrc.trim();
  if (!trimmed || UNSAFE_PROTOCOL_RE.test(trimmed)) return null;
  if (trimmed.startsWith('//')) return `https:${trimmed}`;

  try {
    if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)) {
      const parsed = new URL(trimmed);
      // Enforce HTTPS only for remote images
      return parsed.protocol === 'https:' ? parsed.toString() : null;
    }
    const cleanRel = trimmed.replace(/^\/+/, '');
    const resolved = new URL(cleanRel, CUYARA_REPO_RAW_BASE);
    return resolved.protocol === 'https:' ? resolved.toString() : null;
  } catch {
    return null;
  }
}

export function readReadmeCache(storage: KeyValueStorage | null): ReadmeCacheEntry | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(README_CACHE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ReadmeCacheEntry>;
    if (typeof parsed.markdown !== 'string' || !parsed.markdown.trim()) return null;
    if (typeof parsed.fetchedAtMs !== 'number' || !Number.isFinite(parsed.fetchedAtMs)) return null;
    return {
      markdown: parsed.markdown,
      etag: typeof parsed.etag === 'string' ? parsed.etag : null,
      lastModified: typeof parsed.lastModified === 'string' ? parsed.lastModified : null,
      fetchedAtMs: parsed.fetchedAtMs,
    };
  } catch {
    return null;
  }
}

export function writeReadmeCache(
  storage: KeyValueStorage | null,
  entry: ReadmeCacheEntry
): void {
  if (!storage) return;
  try {
    storage.setItem(README_CACHE_STORAGE_KEY, JSON.stringify(entry));
  } catch {
    // Ignore quota exceeded errors
  }
}

export interface FetchReadmeOptions {
  fetchImpl?: typeof fetch;
  storage?: KeyValueStorage | null;
  isOnline?: () => boolean;
  nowMs?: () => number;
}

export async function loadCuyaraReadme(
  options: FetchReadmeOptions = {}
): Promise<ReadmeLoadResult> {
  const fetchFn = options.fetchImpl ?? (typeof fetch !== 'undefined' ? fetch : undefined);
  let defaultStorage: KeyValueStorage | null = null;
  if (options.storage === undefined && typeof window !== 'undefined') {
    try {
      defaultStorage = window.localStorage;
    } catch {
      defaultStorage = null;
    }
  }
  const storage = options.storage !== undefined ? options.storage : defaultStorage;
  const isOnline =
    options.isOnline ??
    (() => (typeof navigator !== 'undefined' ? navigator.onLine !== false : true));
  const nowMs = options.nowMs ?? (() => Date.now());

  const cached = readReadmeCache(storage);

  if (!isOnline()) {
    return fallbackOrError(
      cached,
      'offline',
      'Perangkat sedang offline. Periksa koneksi internet untuk memuat README terbaru.'
    );
  }

  if (!fetchFn) {
    return fallbackOrError(cached, 'network', 'Fetch API tidak tersedia di runtime ini.');
  }

  try {
    // Avoid sending custom CORS headers like If-None-Match in browser fetch because
    // raw.githubusercontent.com rejects CORS preflight OPTIONS requests for custom headers.
    const response = await fetchFn(CUYARA_README_RAW_URL, {
      method: 'GET',
      cache: 'no-cache',
    });

    if (response.status === 304 && cached) {
      const validated: ReadmeCacheEntry = {
        ...cached,
        fetchedAtMs: nowMs(),
      };
      writeReadmeCache(storage, validated);
      return {
        markdown: validated.markdown,
        source: 'cache-validated',
        etag: validated.etag,
        lastModified: validated.lastModified,
        fetchedAtMs: validated.fetchedAtMs,
        errorKind: null,
        errorMessage: null,
      };
    }

    if (response.status === 403 || response.status === 429) {
      return fallbackOrError(
        cached,
        'rate-limit',
        `GitHub membatasi permintaan untuk sementara (HTTP ${response.status}).`
      );
    }

    if (!response.ok) {
      return fallbackOrError(
        cached,
        'http',
        `Gagal mengambil README.md dari GitHub (HTTP ${response.status}).`
      );
    }

    const text = await response.text();
    if (!text.trim()) {
      return fallbackOrError(
        cached,
        'empty',
        'Konten README.md yang diterima dari repository kosong.'
      );
    }

    const entry: ReadmeCacheEntry = {
      markdown: text,
      etag: response.headers.get('etag'),
      lastModified: response.headers.get('last-modified'),
      fetchedAtMs: nowMs(),
    };
    writeReadmeCache(storage, entry);

    return {
      markdown: entry.markdown,
      source: 'network',
      etag: entry.etag,
      lastModified: entry.lastModified,
      fetchedAtMs: entry.fetchedAtMs,
      errorKind: null,
      errorMessage: null,
    };
  } catch (err) {
    const msg =
      err instanceof Error && err.message
        ? err.message
        : 'Koneksi jaringan ke GitHub gagal.';
    return fallbackOrError(
      cached,
      isOnline() ? 'network' : 'offline',
      isOnline()
        ? `Tidak dapat terhubung ke GitHub (${msg}).`
        : 'Perangkat sedang offline. Periksa koneksi internet Anda.'
    );
  }
}

function fallbackOrError(
  cached: ReadmeCacheEntry | null,
  errorKind: ReadmeErrorKind,
  errorMessage: string
): ReadmeLoadResult {
  if (cached) {
    return {
      markdown: cached.markdown,
      source: 'cache-fallback',
      etag: cached.etag,
      lastModified: cached.lastModified,
      fetchedAtMs: cached.fetchedAtMs,
      errorKind,
      errorMessage,
    };
  }
  return {
    markdown: null,
    source: 'none',
    etag: null,
    lastModified: null,
    fetchedAtMs: null,
    errorKind,
    errorMessage,
  };
}
