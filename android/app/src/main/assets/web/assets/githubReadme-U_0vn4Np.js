// src/core/githubReadme.ts
var CUYARA_REPO_URL = "https://github.com/itsmecuya/CUYARA-Core";
var CUYARA_README_BLOB_URL = "https://github.com/itsmecuya/CUYARA-Core/blob/main/README.md";
var CUYARA_README_RAW_URL = "https://raw.githubusercontent.com/itsmecuya/CUYARA-Core/main/README.md";
var CUYARA_REPO_BLOB_BASE = "https://github.com/itsmecuya/CUYARA-Core/blob/main/";
var CUYARA_REPO_RAW_BASE = "https://raw.githubusercontent.com/itsmecuya/CUYARA-Core/main/";
var README_CACHE_STORAGE_KEY = "cuyara_core_github_readme_cache_v1";
var UNSAFE_PROTOCOL_RE = /^\s*(javascript|vbscript|data|file|blob):/i;
function resolveMarkdownHref(rawHref) {
	if (!rawHref) return null;
	const trimmed = rawHref.trim();
	if (!trimmed || UNSAFE_PROTOCOL_RE.test(trimmed)) return null;
	if (trimmed.startsWith("#")) return trimmed;
	if (trimmed.startsWith("//")) return `https:${trimmed}`;
	try {
		if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)) {
			const parsed = new URL(trimmed);
			if (parsed.protocol === "https:" || parsed.protocol === "http:") return parsed.toString();
			return null;
		}
		const cleanRel = trimmed.replace(/^\/+/, "");
		return new URL(cleanRel, CUYARA_REPO_BLOB_BASE).toString();
	} catch {
		return null;
	}
}
function resolveMarkdownImageSrc(rawSrc) {
	if (!rawSrc) return null;
	const trimmed = rawSrc.trim();
	if (!trimmed || UNSAFE_PROTOCOL_RE.test(trimmed)) return null;
	if (trimmed.startsWith("//")) return `https:${trimmed}`;
	try {
		if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)) {
			const parsed = new URL(trimmed);
			return parsed.protocol === "https:" ? parsed.toString() : null;
		}
		const cleanRel = trimmed.replace(/^\/+/, "");
		const resolved = new URL(cleanRel, CUYARA_REPO_RAW_BASE);
		return resolved.protocol === "https:" ? resolved.toString() : null;
	} catch {
		return null;
	}
}
function readReadmeCache(storage) {
	if (!storage) return null;
	try {
		const raw = storage.getItem(README_CACHE_STORAGE_KEY);
		if (!raw) return null;
		const parsed = JSON.parse(raw);
		if (typeof parsed.markdown !== "string" || !parsed.markdown.trim()) return null;
		if (typeof parsed.fetchedAtMs !== "number" || !Number.isFinite(parsed.fetchedAtMs)) return null;
		return {
			markdown: parsed.markdown,
			etag: typeof parsed.etag === "string" ? parsed.etag : null,
			lastModified: typeof parsed.lastModified === "string" ? parsed.lastModified : null,
			fetchedAtMs: parsed.fetchedAtMs
		};
	} catch {
		return null;
	}
}
function writeReadmeCache(storage, entry) {
	if (!storage) return;
	try {
		storage.setItem(README_CACHE_STORAGE_KEY, JSON.stringify(entry));
	} catch {}
}
async function loadCuyaraReadme(options = {}) {
	const fetchFn = options.fetchImpl ?? (typeof fetch !== "undefined" ? fetch : void 0);
	let defaultStorage = null;
	if (options.storage === void 0 && typeof window !== "undefined") try {
		defaultStorage = window.localStorage;
	} catch {
		defaultStorage = null;
	}
	const storage = options.storage !== void 0 ? options.storage : defaultStorage;
	const isOnline = options.isOnline ?? (() => typeof navigator !== "undefined" ? navigator.onLine !== false : true);
	const nowMs = options.nowMs ?? (() => Date.now());
	const cached = readReadmeCache(storage);
	if (!isOnline()) return fallbackOrError(cached, "offline", "Perangkat sedang offline. Periksa koneksi internet untuk memuat README terbaru.");
	if (!fetchFn) return fallbackOrError(cached, "network", "Fetch API tidak tersedia di runtime ini.");
	try {
		const response = await fetchFn(CUYARA_README_RAW_URL, {
			method: "GET",
			cache: "no-cache"
		});
		if (response.status === 304 && cached) {
			const validated = {
				...cached,
				fetchedAtMs: nowMs()
			};
			writeReadmeCache(storage, validated);
			return {
				markdown: validated.markdown,
				source: "cache-validated",
				etag: validated.etag,
				lastModified: validated.lastModified,
				fetchedAtMs: validated.fetchedAtMs,
				errorKind: null,
				errorMessage: null
			};
		}
		if (response.status === 403 || response.status === 429) return fallbackOrError(cached, "rate-limit", `GitHub membatasi permintaan untuk sementara (HTTP ${response.status}).`);
		if (!response.ok) return fallbackOrError(cached, "http", `Gagal mengambil README.md dari GitHub (HTTP ${response.status}).`);
		const text = await response.text();
		if (!text.trim()) return fallbackOrError(cached, "empty", "Konten README.md yang diterima dari repository kosong.");
		const entry = {
			markdown: text,
			etag: response.headers.get("etag"),
			lastModified: response.headers.get("last-modified"),
			fetchedAtMs: nowMs()
		};
		writeReadmeCache(storage, entry);
		return {
			markdown: entry.markdown,
			source: "network",
			etag: entry.etag,
			lastModified: entry.lastModified,
			fetchedAtMs: entry.fetchedAtMs,
			errorKind: null,
			errorMessage: null
		};
	} catch (err) {
		const msg = err instanceof Error && err.message ? err.message : "Koneksi jaringan ke GitHub gagal.";
		return fallbackOrError(cached, isOnline() ? "network" : "offline", isOnline() ? `Tidak dapat terhubung ke GitHub (${msg}).` : "Perangkat sedang offline. Periksa koneksi internet Anda.");
	}
}
function fallbackOrError(cached, errorKind, errorMessage) {
	if (cached) return {
		markdown: cached.markdown,
		source: "cache-fallback",
		etag: cached.etag,
		lastModified: cached.lastModified,
		fetchedAtMs: cached.fetchedAtMs,
		errorKind,
		errorMessage
	};
	return {
		markdown: null,
		source: "none",
		etag: null,
		lastModified: null,
		fetchedAtMs: null,
		errorKind,
		errorMessage
	};
}
export { resolveMarkdownImageSrc as a, resolveMarkdownHref as i, CUYARA_REPO_URL as n, loadCuyaraReadme as r, CUYARA_README_BLOB_URL as t };
