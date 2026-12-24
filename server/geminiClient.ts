import crypto from 'node:crypto';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import { sanitizeLogText } from './logger.ts';

export const DEFAULT_GEMINI_TEXT_MODEL = 'gemini-4-hydrogen';
const DEFAULT_REQUEST_TIMEOUT_MS = 25_000;

export type GeminiKeySource = 'encrypted_store' | 'env' | 'none';

export type GeminiReadinessStatus =
  | 'ready'
  | 'missing_key'
  | 'invalid_key'
  | 'quota_exceeded'
  | 'unavailable'
  | 'disabled';

export interface ResolvedGeminiConfig {
  apiKey: string | null;
  model: string;
  enabled: boolean;
  source: GeminiKeySource;
  maskedKey: string;
  status: GeminiReadinessStatus;
  lastError: string | null;
  lastCheckedAtMs: number | null;
  keystoreBacked: boolean;
}

export interface GeminiCallMetrics {
  clientResolveMs: number;
  requestStartAtMs: number;
  firstTokenMs: number | null;
  responseReceivedAtMs: number;
  apiLatencyMs: number;
  attempts: number;
  streamed: boolean;
  model: string;
}

export type GlobalGeminiConfigResolver = () => ResolvedGeminiConfig | null;

let globalConfigResolver: GlobalGeminiConfigResolver | null = null;
const clientCache = new Map<string, GoogleGenAI>();
let lastResolvedKey: string | null = null;
let lastResolvedClient: GoogleGenAI | null = null;
const MAX_CACHED_CLIENTS = 8;

export function registerGlobalGeminiConfigResolver(resolver: GlobalGeminiConfigResolver | null): void {
  globalConfigResolver = resolver;
}

function hashApiKeyFingerprint(apiKey: string): string {
  return crypto.createHash('sha256').update(apiKey, 'utf8').digest('hex').slice(0, 24);
}

export function clearGeminiClientCache(): void {
  clientCache.clear();
  lastResolvedKey = null;
  lastResolvedClient = null;
}

export function sanitizeGeminiSecretText(raw: string, secretKey?: string | null): string {
  let text = String(raw ?? '');
  const trimmedKey = secretKey?.trim();
  if (trimmedKey && trimmedKey.length >= 8) {
    text = text.split(trimmedKey).join('[REDACTED_API_KEY]');
  }
  return sanitizeLogText(text);
}

export function validateGeminiApiKeyFormat(rawKey: string): { ok: boolean; error?: string } {
  const trimmed = String(rawKey ?? '').trim();
  if (!trimmed) {
    return { ok: false, error: 'Gemini API Key tidak boleh kosong.' };
  }
  if (/\s/.test(trimmed)) {
    return {
      ok: false,
      error: 'Format Gemini API Key tidak valid: tidak boleh mengandung spasi atau baris baru.',
    };
  }
  if (trimmed.length < 16 || trimmed.length > 256) {
    return {
      ok: false,
      error: 'Format Gemini API Key tidak valid: panjang kunci terlalu pendek atau tidak sesuai standar.',
    };
  }
  return { ok: true };
}

/**
 * Only Gemini 3 and Gemini 4 series models accept thinkingConfig.thinkingLevel.
 * Sending thinkingLevel to Gemini 2.5 or older models causes HTTP 400.
 */
export function supportsGeminiThinkingLevel(model: string): boolean {
  const clean = String(model ?? '').trim().toLowerCase();
  return /^gemini-(?:3|4)(?:\.|-)/.test(clean);
}

/**
 * Returns the fastest valid ThinkingLevel for the user's chosen model without changing the model:
 * - gemini-3.1-flash-lite: MINIMAL (lowest latency, supported natively)
 * - other gemini-3* / gemini-4* (including gemini-4-hydrogen): LOW (MINIMAL causes HTTP 400 on gemini-4-*)
 * - gemini-2.5 and older: undefined (omit thinkingConfig)
 */
export function resolveOptimalGeminiThinkingLevel(model: string): ThinkingLevel | undefined {
  const clean = String(model ?? '').trim().toLowerCase();
  if (!clean) return undefined;
  if (/^gemini-3\.1-flash-lite(?:$|-)/.test(clean)) {
    return ThinkingLevel.MINIMAL;
  }
  if (/^gemini-(?:3|4)(?:\.|-)/.test(clean)) {
    return ThinkingLevel.LOW;
  }
  return undefined;
}

function resolveEffectiveKeyAndModel(override?: {
  apiKey?: string | null;
  model?: string | null;
}): { apiKey: string | null; model: string; source: GeminiKeySource; enabled: boolean } {
  const explicitKey = override?.apiKey?.trim();
  if (explicitKey) {
    return {
      apiKey: explicitKey,
      model: override?.model?.trim() || DEFAULT_GEMINI_TEXT_MODEL,
      source: 'encrypted_store',
      enabled: true,
    };
  }

  if (globalConfigResolver) {
    try {
      const resolved = globalConfigResolver();
      if (resolved) {
        if (!resolved.enabled) {
          return {
            apiKey: null,
            model: override?.model?.trim() || resolved.model || DEFAULT_GEMINI_TEXT_MODEL,
            source: resolved.source,
            enabled: false,
          };
        }
        if (resolved.apiKey && resolved.apiKey.trim().length > 0) {
          return {
            apiKey: resolved.apiKey.trim(),
            model: override?.model?.trim() || resolved.model || DEFAULT_GEMINI_TEXT_MODEL,
            source: resolved.source,
            enabled: true,
          };
        }
      }
    } catch {
      // Fall through to process.env.GEMINI_API_KEY
    }
  }

  const envKey = process.env.GEMINI_API_KEY?.trim();
  if (envKey) {
    return {
      apiKey: envKey,
      model: override?.model?.trim() || DEFAULT_GEMINI_TEXT_MODEL,
      source: 'env',
      enabled: true,
    };
  }

  return {
    apiKey: null,
    model: override?.model?.trim() || DEFAULT_GEMINI_TEXT_MODEL,
    source: 'none',
    enabled: true,
  };
}

function getGeminiClientForResolvedKey(apiKey: string): GoogleGenAI {
  if (lastResolvedClient && lastResolvedKey === apiKey) {
    return lastResolvedClient;
  }

  const fingerprint = hashApiKeyFingerprint(apiKey);
  const existing = clientCache.get(fingerprint);
  if (existing) {
    lastResolvedKey = apiKey;
    lastResolvedClient = existing;
    return existing;
  }

  const client = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
  clientCache.set(fingerprint, client);
  if (clientCache.size > MAX_CACHED_CLIENTS) {
    const oldest = clientCache.keys().next().value;
    if (oldest) clientCache.delete(oldest);
  }
  lastResolvedKey = apiKey;
  lastResolvedClient = client;
  return client;
}

export function isGeminiApiKeyConfigured(overrideKey?: string | null): boolean {
  const resolved = resolveEffectiveKeyAndModel({ apiKey: overrideKey });
  return Boolean(resolved.enabled && resolved.apiKey);
}

export function prewarmGeminiClient(overrideKey?: string | null): boolean {
  try {
    const resolved = resolveEffectiveKeyAndModel({ apiKey: overrideKey });
    if (!resolved.enabled || !resolved.apiKey) {
      return false;
    }
    getGeminiClientForResolvedKey(resolved.apiKey);
    return true;
  } catch {
    return false;
  }
}

export function getGeminiClient(overrideKey?: string | null): GoogleGenAI {
  const resolved = resolveEffectiveKeyAndModel({ apiKey: overrideKey });
  if (!resolved.enabled) {
    throw new Error(
      'Fitur AI global sedang dinonaktifkan. Aktifkan kembali di menu Pengaturan AI (QR/PDF/AI Tools > AI Assistant).'
    );
  }
  const apiKey = resolved.apiKey;
  if (!apiKey) {
    throw new Error(
      'Gemini API Key belum dikonfigurasi. Masukkan satu kali di Pengaturan AI WA AGENT (QR/PDF/AI Tools > AI Assistant) agar seluruh fitur AI aktif otomatis.'
    );
  }

  return getGeminiClientForResolvedKey(apiKey);
}

export interface GeminiErrorInfo {
  status: number;
  code: GeminiReadinessStatus;
  message: string;
}

export function formatGeminiApiError(
  err: unknown,
  opts?: { model?: string; secretKey?: string | null }
): GeminiErrorInfo {
  const rawUnsafe = err instanceof Error ? err.message : String(err ?? 'Unknown Gemini API error');
  const raw = sanitizeGeminiSecretText(rawUnsafe, opts?.secretKey);
  const lower = raw.toLowerCase();
  const activeModel = opts?.model?.trim() || DEFAULT_GEMINI_TEXT_MODEL;

  if (lower.includes('fitur ai global sedang dinonaktifkan')) {
    return { status: 503, code: 'disabled', message: raw };
  }
  if (
    lower.includes('gemini api key belum dikonfigurasi') ||
    lower.includes('gemini_api_key belum tersedia')
  ) {
    return { status: 503, code: 'missing_key', message: raw };
  }
  if (
    lower.includes('api_key_invalid') ||
    lower.includes('api key not valid') ||
    lower.includes('invalid api key') ||
    lower.includes('permission_denied') ||
    lower.includes('unauthenticated') ||
    lower.includes('403') ||
    lower.includes('401')
  ) {
    return {
      status: 403,
      code: 'invalid_key',
      message:
        'Gemini API Key tidak valid atau ditolak server Gemini. Periksa atau perbarui kunci di Pengaturan AI WA AGENT lalu jalankan Tes Koneksi.',
    };
  }
  if (lower.includes('resource_exhausted') || lower.includes('429') || lower.includes('quota')) {
    return {
      status: 429,
      code: 'quota_exceeded',
      message:
        'Kuota Gemini API sedang penuh (429). Tunggu beberapa saat atau gunakan Gemini API Key dengan kuota aktif di Pengaturan AI WA AGENT.',
    };
  }
  if (lower.includes('not_found') || lower.includes('404')) {
    return {
      status: 404,
      code: 'unavailable',
      message: `Model Gemini (${activeModel}) tidak ditemukan atau tidak tersedia. Ganti model ke ${DEFAULT_GEMINI_TEXT_MODEL} di Pengaturan AI WA AGENT.`,
    };
  }
  if (lower.includes('timeout') || lower.includes('aborted')) {
    return {
      status: 504,
      code: 'unavailable',
      message:
        'Permintaan ke layanan Gemini API melewati batas waktu (timeout). Periksa koneksi internet lalu coba lagi.',
    };
  }
  return {
    status: 502,
    code: 'unavailable',
    message: `Layanan Gemini API sedang tidak tersedia: ${raw.slice(0, 220)}`,
  };
}

async function runWithAbortTimeout<T>(
  timeoutMs: number,
  executor: (signal: AbortSignal) => Promise<T>
): Promise<T> {
  const controller = new AbortController();
  let timedOut = false;
  let timer: ReturnType<typeof setTimeout> | null = null;
  const timeoutPromise = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => {
      timedOut = true;
      const timeoutErr = new Error(`Gemini API request timeout after ${timeoutMs}ms`);
      controller.abort(timeoutErr);
      reject(timeoutErr);
    }, timeoutMs);
  });

  try {
    return await Promise.race([executor(controller.signal), timeoutPromise]);
  } catch (err) {
    if (timedOut || controller.signal.aborted) {
      throw new Error(`Gemini API request timeout after ${timeoutMs}ms`);
    }
    throw err;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function generateGeminiContextualTextWithMetrics(params: {
  systemInstruction: string;
  contents: string;
  model?: string;
  apiKey?: string | null;
  timeoutMs?: number;
  useStreaming?: boolean;
  responseMimeType?: string;
  responseSchema?: Record<string, unknown>;
  clientOverride?: GoogleGenAI;
}): Promise<{ text: string; metrics: GeminiCallMetrics }> {
  const resolveStartMs = Date.now();
  const resolved = resolveEffectiveKeyAndModel({
    apiKey: params.apiKey,
    model: params.model,
  });
  let ai: GoogleGenAI;
  if (params.clientOverride) {
    ai = params.clientOverride;
  } else {
    if (!resolved.enabled) {
      throw new Error(
        'Fitur AI global sedang dinonaktifkan. Aktifkan kembali di menu Pengaturan AI (QR/PDF/AI Tools > AI Assistant).'
      );
    }
    if (!resolved.apiKey) {
      throw new Error(
        'Gemini API Key belum dikonfigurasi. Masukkan satu kali di Pengaturan AI WA AGENT (QR/PDF/AI Tools > AI Assistant) agar seluruh fitur AI aktif otomatis.'
      );
    }
    ai = getGeminiClientForResolvedKey(resolved.apiKey);
  }
  const clientResolveMs = Math.max(0, Date.now() - resolveStartMs);

  const model = resolved.model || DEFAULT_GEMINI_TEXT_MODEL;
  const timeoutMs = Math.max(100, Math.min(60_000, params.timeoutMs ?? DEFAULT_REQUEST_TIMEOUT_MS));
  const useStreaming = Boolean(params.useStreaming) && !params.responseSchema;
  const thinkingLevel = resolveOptimalGeminiThinkingLevel(model);

  const maxAttempts = 2;
  let lastError: unknown = null;
  const overallRequestStartAtMs = Date.now();

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    const attemptStartMs = Date.now();
    try {
      let firstTokenMs: number | null = null;
      let text = '';

      if (useStreaming && typeof ai.models.generateContentStream === 'function') {
        text = await runWithAbortTimeout(timeoutMs, async (signal) => {
          const requestConfig: Record<string, unknown> = {
            systemInstruction: params.systemInstruction,
            abortSignal: signal,
          };
          if (thinkingLevel) {
            requestConfig.thinkingConfig = { thinkingLevel };
          }
          if (params.responseMimeType) {
            requestConfig.responseMimeType = params.responseMimeType;
          }
          const stream = await ai.models.generateContentStream({
            model,
            contents: params.contents,
            config: requestConfig as Record<string, never>,
          });
          const chunks: string[] = [];
          for await (const chunk of stream) {
            if (signal.aborted) {
              throw new Error(`Gemini API request timeout after ${timeoutMs}ms`);
            }
            const piece = chunk?.text ?? '';
            if (piece.length > 0) {
              if (firstTokenMs === null) {
                firstTokenMs = Math.max(0, Date.now() - attemptStartMs);
              }
              chunks.push(piece);
            }
          }
          return chunks.join('').trim();
        });
      } else {
        text = await runWithAbortTimeout(timeoutMs, async (signal) => {
          const requestConfig: Record<string, unknown> = {
            systemInstruction: params.systemInstruction,
            abortSignal: signal,
          };
          if (thinkingLevel) {
            requestConfig.thinkingConfig = { thinkingLevel };
          }
          if (params.responseMimeType) {
            requestConfig.responseMimeType = params.responseMimeType;
          }
          if (params.responseSchema) {
            requestConfig.responseSchema = params.responseSchema;
          }
          const response = await ai.models.generateContent({
            model,
            contents: params.contents,
            config: requestConfig as Record<string, never>,
          });
          return (response.text ?? '').trim();
        });
      }

      if (!text) {
        throw new Error('Gemini API mengembalikan respons kosong.');
      }

      const responseReceivedAtMs = Date.now();
      return {
        text,
        metrics: {
          clientResolveMs,
          requestStartAtMs: overallRequestStartAtMs,
          firstTokenMs,
          responseReceivedAtMs,
          apiLatencyMs: Math.max(0, responseReceivedAtMs - overallRequestStartAtMs),
          attempts: attempt,
          streamed: useStreaming && typeof ai.models.generateContentStream === 'function',
          model,
        },
      };
    } catch (err) {
      const safeErr =
        err instanceof Error
          ? new Error(sanitizeGeminiSecretText(err.message, resolved.apiKey))
          : new Error(sanitizeGeminiSecretText(String(err), resolved.apiKey));
      lastError = safeErr;
      const msg = safeErr.message.toLowerCase();
      const isRequestTimeout = msg.includes('request timeout') || msg.includes('aborted');
      const isTransient =
        !isRequestTimeout &&
        (msg.includes('503') ||
          msg.includes('unavailable') ||
          msg.includes('econnreset') ||
          msg.includes('etimedout') ||
          msg.includes('fetch failed') ||
          msg.includes('socket'));
      const isNonRetryable =
        isRequestTimeout ||
        msg.includes('400') ||
        msg.includes('401') ||
        msg.includes('403') ||
        msg.includes('404') ||
        msg.includes('429') ||
        msg.includes('api_key_invalid') ||
        msg.includes('permission_denied') ||
        msg.includes('resource_exhausted');
      if (isTransient && !isNonRetryable && attempt < maxAttempts) {
        await new Promise((resolve) => setTimeout(resolve, 300 * attempt));
        continue;
      }
      break;
    }
  }

  throw lastError;
}

export async function generateGeminiContextualText(params: {
  systemInstruction: string;
  contents: string;
  model?: string;
  apiKey?: string | null;
  timeoutMs?: number;
  useStreaming?: boolean;
}): Promise<string> {
  const res = await generateGeminiContextualTextWithMetrics(params);
  return res.text;
}

