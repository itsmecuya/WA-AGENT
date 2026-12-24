import fs from 'node:fs';
import path from 'node:path';
import { resolveSafeSubpath } from './configManager.ts';
import type { StructuredBotLogger } from './logger.ts';
import {
  SecretCrypto,
  SecretCryptoUnavailableError,
} from './secretCrypto.ts';
import { validateSafeWebhookUrl } from './ecosystemServices.ts';
import {
  clearGeminiClientCache,
  DEFAULT_GEMINI_TEXT_MODEL,
  formatGeminiApiError,
  generateGeminiContextualTextWithMetrics,
  prewarmGeminiClient,
  sanitizeGeminiSecretText,
  validateGeminiApiKeyFormat,
  type GeminiCallMetrics,
  type GeminiKeySource,
  type GeminiReadinessStatus,
  type ResolvedGeminiConfig,
} from './geminiClient.ts';
import type {
  AiAssistMode,
  AiProviderId,
  AiProviderPublicSettings,
  AiProviderTestResult,
  EncryptedSecretPayload,
} from './types.ts';

interface StoredAiProviderEntry {
  encryptedKey: EncryptedSecretPayload | null;
  maskedKey: string;
  model: string;
  baseUrl?: string;
  updatedAtMs: number | null;
}

interface StoredAiSettingsFile {
  activeProvider: AiProviderId;
  enabled: boolean;
  systemPrompt: string;
  providers: Record<AiProviderId, StoredAiProviderEntry>;
}

interface ProviderRuntimeHealth {
  status: GeminiReadinessStatus | null;
  lastError: string | null;
  lastCheckedAtMs: number | null;
}

const DEFAULT_MODELS: Record<AiProviderId, string> = {
  gemini: DEFAULT_GEMINI_TEXT_MODEL,
  openai: 'gpt-4o-mini',
  openrouter: 'openai/gpt-4o-mini',
  custom: 'gpt-4o-mini',
};

const DEFAULT_SYSTEM_PROMPT =
  'Kamu adalah asisten resmi CUYARA Core. Jawab ringkas, sopan, akurat, dan gunakan Bahasa Indonesia kecuali diminta sebaliknya.';

function buildDefaultStoredSettings(): StoredAiSettingsFile {
  return {
    activeProvider: 'gemini',
    enabled: true,
    systemPrompt: DEFAULT_SYSTEM_PROMPT,
    providers: {
      gemini: { encryptedKey: null, maskedKey: '', model: DEFAULT_MODELS.gemini, updatedAtMs: null },
      openai: { encryptedKey: null, maskedKey: '', model: DEFAULT_MODELS.openai, updatedAtMs: null },
      openrouter: {
        encryptedKey: null,
        maskedKey: '',
        model: DEFAULT_MODELS.openrouter,
        baseUrl: 'https://openrouter.ai/api/v1/chat/completions',
        updatedAtMs: null,
      },
      custom: {
        encryptedKey: null,
        maskedKey: '',
        model: DEFAULT_MODELS.custom,
        baseUrl: '',
        updatedAtMs: null,
      },
    },
  };
}

export class AiSettingsManager {
  private readonly storageRootDir: string;
  private readonly filePath: string;
  private readonly crypto: SecretCrypto;
  private readonly logger: StructuredBotLogger;
  private state: StoredAiSettingsFile;
  private readonly health = new Map<AiProviderId, ProviderRuntimeHealth>();
  private readonly decryptedKeyCache = new Map<
    AiProviderId,
    { cipherRef: EncryptedSecretPayload | null; envKey: string; plaintext: string | null }
  >();

  constructor(storageRootDir: string, crypto: SecretCrypto, logger: StructuredBotLogger) {
    const resolvedRoot = path.resolve(storageRootDir);
    fs.mkdirSync(resolvedRoot, { recursive: true });
    this.storageRootDir = resolvedRoot;
    this.filePath = resolveSafeSubpath(resolvedRoot, 'ai-settings.json');
    this.crypto = crypto;
    this.logger = logger;
    this.state = buildDefaultStoredSettings();
    this.load();
  }

  private prewarmGeminiIfConfigured(): void {
    if (!this.state.enabled) return;
    try {
      const key = this.resolveDecryptedKey('gemini');
      if (key) {
        prewarmGeminiClient(key);
      }
    } catch {
      // Non-fatal: corrupted/unreadable key is surfaced via resolveGeminiConfig()
    }
  }

  private load(): void {
    this.decryptedKeyCache.clear();
    if (!fs.existsSync(this.filePath)) {
      this.save();
      this.prewarmGeminiIfConfigured();
      return;
    }
    try {
      const raw = JSON.parse(fs.readFileSync(this.filePath, 'utf8')) as Partial<StoredAiSettingsFile>;
      const defaults = buildDefaultStoredSettings();
      const providers = { ...defaults.providers };
      if (raw.providers && typeof raw.providers === 'object') {
        for (const id of ['gemini', 'openai', 'openrouter', 'custom'] as AiProviderId[]) {
          const item = raw.providers[id];
          if (item && typeof item === 'object') {
            providers[id] = {
              encryptedKey: item.encryptedKey ?? null,
              maskedKey: typeof item.maskedKey === 'string' ? item.maskedKey : '',
              model:
                typeof item.model === 'string' && item.model.trim()
                  ? item.model.trim()
                  : defaults.providers[id].model,
              baseUrl: typeof item.baseUrl === 'string' ? item.baseUrl.trim() : defaults.providers[id].baseUrl,
              updatedAtMs: typeof item.updatedAtMs === 'number' ? item.updatedAtMs : null,
            };
          }
        }
      }
      this.state = {
        activeProvider:
          raw.activeProvider && ['gemini', 'openai', 'openrouter', 'custom'].includes(raw.activeProvider)
            ? raw.activeProvider
            : 'gemini',
        enabled: typeof raw.enabled === 'boolean' ? raw.enabled : true,
        systemPrompt:
          typeof raw.systemPrompt === 'string' && raw.systemPrompt.trim()
            ? raw.systemPrompt.trim()
            : DEFAULT_SYSTEM_PROMPT,
        providers,
      };
    } catch {
      this.state = buildDefaultStoredSettings();
    }
    this.prewarmGeminiIfConfigured();
  }

  private save(): void {
    const tmp = `${this.filePath}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(this.state, null, 2), { encoding: 'utf8', mode: 0o600 });
    fs.renameSync(tmp, this.filePath);
  }

  private clearHealth(providerId: AiProviderId): void {
    this.health.delete(providerId);
  }

  private setHealth(
    providerId: AiProviderId,
    status: GeminiReadinessStatus,
    lastError: string | null = null
  ): void {
    this.health.set(providerId, {
      status,
      lastError: lastError ? sanitizeGeminiSecretText(lastError) : null,
      lastCheckedAtMs: Date.now(),
    });
  }

  recordGeminiRuntimeResult(
    ok: boolean,
    errorCode?: GeminiReadinessStatus,
    errorMessage?: string | null
  ): void {
    if (ok) {
      this.setHealth('gemini', 'ready', null);
      return;
    }
    const status = errorCode ?? 'unavailable';
    this.setHealth('gemini', status, errorMessage ?? null);
  }

  private resolveProviderStatus(providerId: AiProviderId, hasKey: boolean): {
    status: GeminiReadinessStatus;
    lastError: string | null;
    lastCheckedAtMs: number | null;
  } {
    if (!this.state.enabled) {
      return { status: 'disabled', lastError: null, lastCheckedAtMs: null };
    }
    if (!hasKey) {
      return { status: 'missing_key', lastError: null, lastCheckedAtMs: null };
    }
    const cached = this.health.get(providerId);
    if (cached && cached.status && cached.status !== 'missing_key' && cached.status !== 'disabled') {
      return {
        status: cached.status,
        lastError: cached.lastError,
        lastCheckedAtMs: cached.lastCheckedAtMs,
      };
    }
    return {
      status: 'ready',
      lastError: null,
      lastCheckedAtMs: cached?.lastCheckedAtMs ?? null,
    };
  }

  /**
   * Single source of truth for Gemini API key & model across all features
   * (Smart AI #ai, Smart Auto-Reply Gemini, AI Assistant, System Monitor).
   * Priority: encrypted user setting in ai-settings.json -> process.env.GEMINI_API_KEY.
   */
  resolveGeminiConfig(): ResolvedGeminiConfig {
    const entry = this.state.providers.gemini;
    let source: GeminiKeySource = 'none';
    let apiKey: string | null = null;
    let maskedKey = '';

    if (entry.encryptedKey) {
      try {
        const decrypted = this.resolveDecryptedKey('gemini');
        if (decrypted) {
          apiKey = decrypted;
          source = 'encrypted_store';
          maskedKey = entry.maskedKey || SecretCrypto.maskSecret(decrypted);
        }
      } catch (err) {
        const msg = sanitizeGeminiSecretText(
          err instanceof Error ? err.message : 'Gagal mendekripsi Gemini API Key tersimpan.'
        );
        return {
          apiKey: null,
          model: entry.model || DEFAULT_MODELS.gemini,
          enabled: this.state.enabled,
          source: 'encrypted_store',
          maskedKey: entry.maskedKey || '',
          status: 'invalid_key',
          lastError:
            err instanceof SecretCryptoUnavailableError
              ? err.message
              : `Kunci terenkripsi tidak dapat dibaca (${msg}). Simpan ulang Gemini API Key di Pengaturan AI.`,
          lastCheckedAtMs: Date.now(),
          keystoreBacked: this.crypto.isKeystoreBacked(),
        };
      }
    }

    if (!apiKey) {
      const envKey = process.env.GEMINI_API_KEY?.trim();
      if (envKey) {
        apiKey = envKey;
        source = 'env';
        maskedKey = 'ENV:GEMINI_****';
      }
    }

    const { status, lastError, lastCheckedAtMs } = this.resolveProviderStatus('gemini', Boolean(apiKey));
    return {
      apiKey,
      model: entry.model || DEFAULT_MODELS.gemini,
      enabled: this.state.enabled,
      source,
      maskedKey,
      status,
      lastError,
      lastCheckedAtMs,
      keystoreBacked: this.crypto.isKeystoreBacked(),
    };
  }

  isGeminiConfigured(): boolean {
    const cfg = this.resolveGeminiConfig();
    return Boolean(cfg.enabled && cfg.apiKey);
  }

  getPublicSettings(options?: { redactMaskedKey?: boolean }): AiProviderPublicSettings {
    const redactMaskedKey = Boolean(options?.redactMaskedKey);
    const envGemini = Boolean(process.env.GEMINI_API_KEY?.trim());
    const providers = {} as AiProviderPublicSettings['providers'];
    for (const id of ['gemini', 'openai', 'openrouter', 'custom'] as AiProviderId[]) {
      const entry = this.state.providers[id];
      const hasSavedKey = Boolean(entry.encryptedKey);
      const hasKey = hasSavedKey || (id === 'gemini' && envGemini);
      const source: GeminiKeySource = hasSavedKey
        ? 'encrypted_store'
        : id === 'gemini' && envGemini
          ? 'env'
          : 'none';
      const health = this.resolveProviderStatus(id, hasKey);
      const rawMasked = entry.maskedKey || (id === 'gemini' && envGemini ? 'ENV:GEMINI_****' : '');
      providers[id] = {
        provider: id,
        configured: hasKey,
        hasKey,
        maskedKey: redactMaskedKey ? '' : rawMasked,
        model: entry.model,
        baseUrl: entry.baseUrl,
        updatedAtMs: entry.updatedAtMs,
        source,
        status: health.status,
        lastError: health.lastError,
        lastCheckedAtMs: health.lastCheckedAtMs,
      };
    }

    const cryptoDiag = this.crypto.getDiagnostics();
    const geminiEntry = providers.gemini;
    return {
      activeProvider: this.state.activeProvider,
      enabled: this.state.enabled,
      systemPrompt: this.state.systemPrompt,
      providers,
      usingEnvFallback:
        this.state.activeProvider === 'gemini' &&
        !this.state.providers.gemini.encryptedKey &&
        envGemini,
      keystoreBacked: cryptoDiag.keystoreBacked,
      storageMode: cryptoDiag.storageMode,
      keystoreErrorCode: cryptoDiag.errorCode,
      keystoreWarning: cryptoDiag.warning,
      lanRestricted: redactMaskedKey,
      geminiGlobalStatus: {
        configured: Boolean(this.state.enabled && geminiEntry.hasKey),
        status: geminiEntry.status ?? (geminiEntry.hasKey ? 'ready' : 'missing_key'),
        source: geminiEntry.source ?? 'none',
        model: geminiEntry.model,
        maskedKey: redactMaskedKey ? '' : geminiEntry.maskedKey,
        lastError: geminiEntry.lastError ?? null,
        lastCheckedAtMs: geminiEntry.lastCheckedAtMs ?? null,
      },
    };
  }

  isAnyProviderConfigured(): boolean {
    const pub = this.getPublicSettings();
    return Boolean(pub.providers[pub.activeProvider]?.configured);
  }

  updateSettings(input: {
    activeProvider?: AiProviderId;
    enabled?: boolean;
    systemPrompt?: string;
    provider?: AiProviderId;
    apiKey?: string;
    model?: string;
    baseUrl?: string;
  }): AiProviderPublicSettings {
    if (
      input.activeProvider &&
      ['gemini', 'openai', 'openrouter', 'custom'].includes(input.activeProvider)
    ) {
      this.state.activeProvider = input.activeProvider;
    }
    if (typeof input.enabled === 'boolean') {
      this.state.enabled = input.enabled;
    }
    if (typeof input.systemPrompt === 'string') {
      this.state.systemPrompt = input.systemPrompt.trim() || DEFAULT_SYSTEM_PROMPT;
    }

    const targetProvider = input.provider ?? this.state.activeProvider;
    if (['gemini', 'openai', 'openrouter', 'custom'].includes(targetProvider)) {
      const cur = this.state.providers[targetProvider];
      if (typeof input.model === 'string' && input.model.trim()) {
        cur.model = input.model.trim().slice(0, 120);
        this.clearHealth(targetProvider);
      }
      if (typeof input.baseUrl === 'string') {
        const cleanUrl = input.baseUrl.trim();
        if (cleanUrl) {
          let parsed: URL;
          try {
            parsed = new URL(cleanUrl);
          } catch {
            throw new Error('Base URL AI tidak valid.');
          }
          if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
            throw new Error('Base URL AI harus menggunakan protokol http:// atau https://.');
          }
          if (parsed.username || parsed.password) {
            throw new Error('Base URL AI tidak boleh menyertakan kredensial user:pass.');
          }
          const host = parsed.hostname.toLowerCase();
          if (
            host === 'localhost' ||
            host === '0.0.0.0' ||
            host === '::1' ||
            host === '[::1]' ||
            host.endsWith('.local') ||
            host.endsWith('.internal') ||
            host.endsWith('.localhost') ||
            /^127\./.test(host) ||
            /^10\./.test(host) ||
            /^192\.168\./.test(host) ||
            /^169\.254\./.test(host) ||
            /^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
            /^fc00:|^fe80:/i.test(host)
          ) {
            throw new Error('Base URL AI tidak diizinkan mengarah ke host internal atau loopback (SSRF protection).');
          }
        }
        cur.baseUrl = cleanUrl;
      }
      if (typeof input.apiKey === 'string' && input.apiKey.trim().length > 0) {
        const rawKey = input.apiKey.trim();
        if (targetProvider === 'gemini') {
          const check = validateGeminiApiKeyFormat(rawKey);
          if (!check.ok) {
            throw new Error(check.error || 'Format Gemini API Key tidak valid.');
          }
          clearGeminiClientCache();
        }
        cur.encryptedKey = this.crypto.encrypt(rawKey);
        cur.maskedKey = SecretCrypto.maskSecret(rawKey);
        cur.updatedAtMs = Date.now();
        this.decryptedKeyCache.delete(targetProvider);
        this.clearHealth(targetProvider);
        if (targetProvider === 'gemini' && this.state.enabled) {
          prewarmGeminiClient(rawKey);
        }
        this.logger.push(
          'SUCCESS',
          'AI',
          `API Key AI (${targetProvider}) diperbarui dan dienkripsi AES-256-GCM (${cur.maskedKey}).`
        );
      }
    }

    this.save();
    if (this.state.enabled) {
      this.prewarmGeminiIfConfigured();
    }
    return this.getPublicSettings();
  }

  deleteProviderKey(providerId: AiProviderId): AiProviderPublicSettings {
    const entry = this.state.providers[providerId];
    if (entry) {
      entry.encryptedKey = null;
      entry.maskedKey = '';
      entry.updatedAtMs = Date.now();
      this.decryptedKeyCache.delete(providerId);
      this.clearHealth(providerId);
      if (providerId === 'gemini') {
        clearGeminiClientCache();
      }
      this.save();
      this.logger.push('WARN', 'AI', `API Key AI (${providerId}) dihapus dari konfigurasi terenkripsi.`);
    }
    return this.getPublicSettings();
  }

  resetAll(): AiProviderPublicSettings {
    this.state = buildDefaultStoredSettings();
    this.decryptedKeyCache.clear();
    this.health.clear();
    clearGeminiClientCache();
    this.save();
    this.logger.push('WARN', 'AI', 'Seluruh konfigurasi AI & API key direset ke bawaan.');
    return this.getPublicSettings();
  }

  private resolveDecryptedKey(providerId: AiProviderId): string | null {
    const entry = this.state.providers[providerId];
    const cipherRef = entry?.encryptedKey ?? null;
    const envKey = providerId === 'gemini' ? process.env.GEMINI_API_KEY?.trim() || '' : '';
    const cached = this.decryptedKeyCache.get(providerId);
    if (cached && cached.cipherRef === cipherRef && cached.envKey === envKey) {
      return cached.plaintext;
    }

    if (cipherRef) {
      try {
        const decrypted = this.crypto.decrypt(cipherRef);
        this.decryptedKeyCache.set(providerId, {
          cipherRef,
          envKey,
          plaintext: decrypted,
        });
        return decrypted;
      } catch (primaryErr) {
        // Fallback migration ONLY when hardware-backed Android Keystore is genuinely active & available.
        if (this.crypto.isKeystoreBacked() && this.crypto.isAvailable()) {
          const recovered = SecretCrypto.decryptWithFallbackKeyFile(
            this.storageRootDir,
            cipherRef
          );
          if (recovered) {
            entry.encryptedKey = this.crypto.encrypt(recovered);
            entry.maskedKey = SecretCrypto.maskSecret(recovered);
            this.decryptedKeyCache.set(providerId, {
              cipherRef: entry.encryptedKey,
              envKey,
              plaintext: recovered,
            });
            this.save();
            this.logger.push(
              'INFO',
              'AI',
              `API Key AI (${providerId}) dimigrasikan ke kunci master terenkripsi terbaru secara otomatis.`
            );
            return recovered;
          }
        }
        this.decryptedKeyCache.delete(providerId);
        throw primaryErr;
      }
    }
    if (providerId === 'gemini') {
      const resolvedEnv = envKey || null;
      this.decryptedKeyCache.set(providerId, {
        cipherRef: null,
        envKey,
        plaintext: resolvedEnv,
      });
      return resolvedEnv;
    }
    this.decryptedKeyCache.set(providerId, {
      cipherRef: null,
      envKey: '',
      plaintext: null,
    });
    return null;
  }

  private async callProvider(params: {
    providerId: AiProviderId;
    systemInstruction: string;
    promptText: string;
    resolvedApiKey?: string | null;
    useStreaming?: boolean;
    responseMimeType?: string;
    responseSchema?: Record<string, unknown>;
  }): Promise<{ model: string; output: string; metrics?: GeminiCallMetrics }> {
    const { providerId, systemInstruction, promptText } = params;
    const entry = this.state.providers[providerId];
    const apiKey =
      params.resolvedApiKey !== undefined
        ? params.resolvedApiKey
        : this.resolveDecryptedKey(providerId);
    if (!apiKey) {
      if (providerId === 'gemini') {
        throw new Error(
          'Gemini API Key belum dikonfigurasi. Masukkan satu kali di Pengaturan AI CUYARA Core (QR/PDF/AI Tools > AI Assistant).'
        );
      }
      throw new Error(
        `API Key untuk provider "${providerId}" belum dikonfigurasi. Simpan API Key terenkripsi di menu AI Assistant terlebih dahulu.`
      );
    }

    if (providerId === 'gemini') {
      const model = entry.model || DEFAULT_MODELS.gemini;
      try {
        const res = await generateGeminiContextualTextWithMetrics({
          apiKey,
          model,
          systemInstruction,
          contents: promptText.slice(0, 6000),
          useStreaming: params.useStreaming ?? false,
          responseMimeType: params.responseMimeType,
          responseSchema: params.responseSchema,
        });
        this.setHealth('gemini', 'ready', null);
        return { model, output: res.text, metrics: res.metrics };
      } catch (err) {
        const info = formatGeminiApiError(err, { model, secretKey: apiKey });
        this.setHealth('gemini', info.code, info.message);
        throw Object.assign(new Error(info.message), {
          httpStatus: info.status,
          geminiStatus: info.code,
        });
      }
    }

    const endpoint =
      providerId === 'openai'
        ? entry.baseUrl || 'https://api.openai.com/v1/chat/completions'
        : providerId === 'openrouter'
          ? entry.baseUrl || 'https://openrouter.ai/api/v1/chat/completions'
          : entry.baseUrl || '';
    if (!endpoint) {
      throw new Error('Base URL wajib diisi untuk provider AI Custom OpenAI-compatible.');
    }
    const safeEndpoint = await validateSafeWebhookUrl(endpoint);
    const requestPayload: Record<string, unknown> = {
      model: entry.model || DEFAULT_MODELS[providerId],
      messages: [
        { role: 'system', content: systemInstruction },
        { role: 'user', content: promptText.slice(0, 6000) },
      ],
      temperature: params.responseMimeType === 'application/json' ? 0.2 : 0.4,
    };
    if (params.responseMimeType === 'application/json' && (providerId === 'openai' || providerId === 'openrouter')) {
      requestPayload.response_format = { type: 'json_object' };
    }
    const res = await fetch(safeEndpoint, {
      method: 'POST',
      redirect: 'manual',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify(requestPayload),
      signal: AbortSignal.timeout(20_000),
    });
    if (res.status >= 300 && res.status < 400) {
      const msg = `Provider ${providerId} mengembalikan redirect HTTP ${res.status} yang ditolak demi keamanan.`;
      this.setHealth(providerId, 'unavailable', msg);
      throw Object.assign(new Error(msg), { geminiStatus: 'unavailable' });
    }

    if (!res.ok) {
      const bodyText = sanitizeGeminiSecretText(await res.text().catch(() => ''), apiKey);
      const errStatus: GeminiReadinessStatus =
        res.status === 401 || res.status === 403
          ? 'invalid_key'
          : res.status === 429
            ? 'quota_exceeded'
            : 'unavailable';
      const msg = `Provider ${providerId} HTTP ${res.status}: ${bodyText.slice(0, 180) || 'Request gagal'}`;
      this.setHealth(providerId, errStatus, msg);
      throw Object.assign(new Error(msg), { geminiStatus: errStatus });
    }

    const json = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const output = json.choices?.[0]?.message?.content?.trim() || '(Respons kosong dari model.)';
    this.setHealth(providerId, 'ready', null);
    return {
      model: entry.model || DEFAULT_MODELS[providerId],
      output,
    };
  }

  async testConnection(providerId?: AiProviderId): Promise<AiProviderTestResult> {
    const target = providerId ?? this.state.activeProvider;
    const entry = this.state.providers[target];
    const started = Date.now();
    try {
      const res = await this.callProvider({
        providerId: target,
        systemInstruction: 'Reply concisely with OK.',
        promptText: 'Respond with exactly: OK',
      });
      const latencyMs = Date.now() - started;
      this.logger.push('SUCCESS', 'AI', `Uji koneksi AI (${target}/${res.model}) berhasil (${latencyMs}ms).`);
      return {
        ok: true,
        provider: target,
        model: res.model,
        latencyMs,
        status: 'ready',
        message: `Koneksi ${target} (${res.model}) berhasil (${latencyMs}ms): "${res.output.slice(0, 60)}"`,
      };
    } catch (err) {
      const latencyMs = Date.now() - started;
      const errStatus = (err as { geminiStatus?: GeminiReadinessStatus })?.geminiStatus;
      const reason = sanitizeGeminiSecretText(
        err instanceof Error ? err.message : 'Uji koneksi AI gagal'
      );
      const computedStatus: GeminiReadinessStatus =
        errStatus ??
        (reason.toLowerCase().includes('belum dikonfigurasi') ? 'missing_key' : 'unavailable');
      this.logger.push('ERROR', 'AI', `Uji koneksi AI (${target}) gagal: ${reason}`);
      return {
        ok: false,
        provider: target,
        model: entry?.model || DEFAULT_MODELS[target],
        latencyMs,
        status: computedStatus,
        message: reason,
      };
    }
  }

  async generateAssist(input: {
    mode: AiAssistMode;
    promptText: string;
    language?: 'id' | 'en';
    sanitizedContext?: string;
  }): Promise<{
    configured: boolean;
    provider: AiProviderId;
    model: string;
    output: string;
    metrics?: GeminiCallMetrics;
  }> {
    const provider = this.state.activeProvider;
    const entry = this.state.providers[provider];
    if (!this.state.enabled) {
      return {
        configured: false,
        provider,
        model: entry.model,
        output:
          'Fitur AI Assistant saat ini dinonaktifkan pada pengaturan CUYARA. Aktifkan toggle AI terlebih dahulu untuk memproses permintaan AI.',
      };
    }
    let resolvedApiKey: string | null = null;
    try {
      resolvedApiKey = this.resolveDecryptedKey(provider);
    } catch (err) {
      const msg = sanitizeGeminiSecretText(
        err instanceof Error ? err.message : 'Gagal mendekripsi API Key.'
      );
      return {
        configured: false,
        provider,
        model: entry.model,
        output: `API Key (${provider}) tidak dapat dibaca (${msg}). Simpan ulang API Key di Pengaturan AI CUYARA Core.`,
      };
    }
    if (!resolvedApiKey) {
      return {
        configured: false,
        provider,
        model: entry.model,
        output:
          provider === 'gemini'
            ? 'Gemini API Key belum dikonfigurasi. Masukkan satu kali di Pengaturan AI CUYARA Core (QR/PDF/AI Tools > AI Assistant).'
            : `Provider AI (${provider}) belum memiliki API Key. Simpan API Key terenkripsi di menu AI Assistant terlebih dahulu.`,
      };
    }

    const langLabel = input.language === 'en' ? 'English' : 'Bahasa Indonesia';
    const systemInstruction =
      input.mode === 'SUGGEST_WORKFLOW'
        ? `Kamu adalah arsitek otomasi CUYARA Core. Buat rekomendasi aturan Automation Studio (Trigger -> Condition -> Action) dalam ${langLabel} yang ringkas dan praktis.`
        : input.mode === 'SUMMARIZE'
          ? `Ringkas teks atau log pesan WhatsApp berikut secara singkat, jelas, dan netral dalam ${langLabel}.`
          : input.mode === 'WHATSAPP_QA'
            ? `${this.state.systemPrompt}\nJawab pertanyaan WhatsApp ini dengan ringkas, akurat, dan ramah dalam ${langLabel}.`
            : input.mode === 'TROUBLESHOOT'
              ? `Kamu adalah engineer diagnostik runtime CUYARA Core. Analisis gejala dan snapshot sistem tersanitasi berikut, lalu berikan langkah perbaikan konkret & aman dalam ${langLabel}. Jangan pernah meminta kredensial, PIN, atau API key.`
              : input.mode === 'DIAGNOSE'
                ? `Kamu adalah auditor kesehatan runtime CUYARA Core. Evaluasi metrik kesehatan, antrean, crash-loop protection, dan konektivitas WhatsApp tersanitasi dalam ${langLabel} dalam format ringkas dan actionable.`
                : input.mode === 'ACTIVITY_ANALYSIS'
                  ? `Analisis pola aktivitas, peristiwa telemetri, dan trafik pesan bot CUYARA Core secara objektif dalam ${langLabel} berdasarkan ringkasan tersanitasi berikut.`
                  : input.mode === 'PLUGIN_ASSIST'
                    ? `Kamu adalah arsitek keamanan plugin CUYARA Core. Bantu analisis izin (least-privilege), timeout, kompatibilitas, dan perbaikan konfigurasi plugin dalam ${langLabel} secara aman.`
                    : `Buat draf balasan chat WhatsApp yang sopan, singkat, dan siap pakai dalam ${langLabel} (boleh sertakan variabel {pengirim} atau {jam}).`;

    const combinedPrompt = input.sanitizedContext
      ? `${input.promptText.trim()}\n\n--- SANITIZED SYSTEM CONTEXT ---\n${input.sanitizedContext}`
      : input.promptText;

    try {
      const res = await this.callProvider({
        providerId: provider,
        systemInstruction,
        promptText: combinedPrompt,
        resolvedApiKey,
        useStreaming: provider === 'gemini' && input.mode === 'WHATSAPP_QA',
      });
      const metricNote = res.metrics
        ? ` [api=${res.metrics.apiLatencyMs}ms${res.metrics.firstTokenMs !== null ? `, ttft=${res.metrics.firstTokenMs}ms` : ''}, att=${res.metrics.attempts}]`
        : '';
      this.logger.push(
        'SUCCESS',
        'AI',
        `AI Assistant (${provider}/${res.model}) memproses mode ${input.mode}${metricNote}.`
      );
      return {
        configured: true,
        provider,
        model: res.model,
        output: res.output,
        metrics: res.metrics,
      };
    } catch (err) {
      const reason = sanitizeGeminiSecretText(
        err instanceof Error ? err.message : 'AI request error'
      );
      const httpStatus = (err as { httpStatus?: number })?.httpStatus;
      const geminiStatus = (err as { geminiStatus?: GeminiReadinessStatus })?.geminiStatus;
      this.logger.push('ERROR', 'AI', `AI Assistant (${provider}) gagal: ${reason}`);
      throw Object.assign(new Error(reason), {
        ...(typeof httpStatus === 'number' ? { httpStatus } : {}),
        ...(geminiStatus ? { geminiStatus } : {}),
      });
    }
  }

  async generateStructuredJson(input: {
    systemInstruction: string;
    promptText: string;
    responseSchema?: Record<string, unknown>;
  }): Promise<{
    configured: boolean;
    provider: AiProviderId;
    model: string;
    output: string;
  }> {
    const provider = this.state.activeProvider;
    const entry = this.state.providers[provider];
    if (!this.state.enabled) {
      return {
        configured: false,
        provider,
        model: entry.model,
        output: '',
      };
    }
    let resolvedApiKey: string | null = null;
    try {
      resolvedApiKey = this.resolveDecryptedKey(provider);
    } catch {
      resolvedApiKey = null;
    }
    if (!resolvedApiKey) {
      return {
        configured: false,
        provider,
        model: entry.model,
        output: '',
      };
    }
    const res = await this.callProvider({
      providerId: provider,
      systemInstruction: input.systemInstruction,
      promptText: input.promptText,
      resolvedApiKey,
      responseMimeType: 'application/json',
      responseSchema: input.responseSchema,
    });
    return {
      configured: true,
      provider,
      model: res.model,
      output: res.output,
    };
  }
}
