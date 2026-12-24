import fs from 'node:fs';
import path from 'node:path';
import { resolveSafeSubpath } from './configManager.ts';
import { normalizePhoneDigits, type StructuredBotLogger } from './logger.ts';
import {
  DEFAULT_GEMINI_TEXT_MODEL,
  formatGeminiApiError,
  generateGeminiContextualText,
  generateGeminiContextualTextWithMetrics,
  isGeminiApiKeyConfigured,
  type GeminiKeySource,
  type GeminiReadinessStatus,
  type ResolvedGeminiConfig,
} from './geminiClient.ts';

export interface GeminiReplyStageTimings {
  contextPrepMs: number;
  geminiRequestStartAtMs: number;
  firstTokenMs: number | null;
  geminiResponseReceivedAtMs: number;
  apiLatencyMs: number;
  responseProcessingMs: number;
  attempts: number;
  streamed: boolean;
}

export type GeminiReplyTone =
  | 'RAMAH'
  | 'PROFESIONAL'
  | 'SANTAI'
  | 'CS_TOKO'
  | 'HUMORIS'
  | 'SINGKAT';

export type GeminiReplyScope = 'private' | 'all' | 'group';
export type GeminiReplyLanguage = 'auto' | 'id' | 'en';
export type GeminiAutoReplyStage =
  | 'idle'
  | 'received'
  | 'filtered'
  | 'requesting'
  | 'replied'
  | 'failed';

export interface GeminiSmartAutoReplySettings {
  enabled: boolean;
  tone: GeminiReplyTone;
  customPersona: string;
  businessContext: string;
  scope: GeminiReplyScope;
  cooldownSec: number;
  maxReplySentences: number;
  language: GeminiReplyLanguage;
  includeSenderName: boolean;
  skipOwner: boolean;
  excludedNumbers: string[];
  replyCount: number;
  lastRepliedAtMs: number | null;
  lastError: string | null;
}

export interface GeminiSmartAutoReplySnapshot extends GeminiSmartAutoReplySettings {
  model: string;
  apiConfigured: boolean;
  apiStatus: GeminiReadinessStatus;
  keySource: GeminiKeySource;
  maskedKey: string;
  activeContextChats: number;
  lastLatencyMs: number | null;
  lastStage: GeminiAutoReplyStage;
}

interface ChatTurn {
  role: 'user' | 'assistant';
  text: string;
  ts: number;
}

const VALID_TONES = new Set<GeminiReplyTone>([
  'RAMAH',
  'PROFESIONAL',
  'SANTAI',
  'CS_TOKO',
  'HUMORIS',
  'SINGKAT',
]);

export const TONE_INSTRUCTIONS: Record<GeminiReplyTone, string> = {
  RAMAH:
    'Bersikap ramah, hangat, sopan, dan empatik seperti asisten pribadi yang menyenangkan. Boleh memakai 1 emoji natural jika sesuai.',
  PROFESIONAL:
    'Bersikap profesional, formal, rapi, dan meyakinkan seperti perwakilan bisnis atau eksekutif. Hindari bahasa gaul dan emoji berlebihan.',
  SANTAI:
    'Bersikap santai, akrab, dan natural seperti teman dekat di WhatsApp. Gunakan bahasa percakapan yang mengalir dan tidak kaku.',
  CS_TOKO:
    'Bersikap seperti Customer Service / Admin toko online yang sigap, jelas, membantu, dan solutif. Arahkan pelanggan dengan sopan serta tawarkan bantuan lanjutan bila perlu.',
  HUMORIS:
    'Bersikap ceria, ramah, dan sedikit humoris/ringan agar percakapan menyenangkan, namun tetap sopan dan menjawab inti pesan dengan benar.',
  SINGKAT:
    'Jawab dengan sangat ringkas, padat, jelas, dan langsung ke inti (to the point) tanpa basa-basi panjang.',
};

const DEFAULT_SETTINGS: GeminiSmartAutoReplySettings = {
  enabled: false,
  tone: 'RAMAH',
  customPersona: '',
  businessContext: '',
  scope: 'private',
  cooldownSec: 12,
  maxReplySentences: 3,
  language: 'auto',
  includeSenderName: true,
  skipOwner: true,
  excludedNumbers: [],
  replyCount: 0,
  lastRepliedAtMs: null,
  lastError: null,
};

const MAX_REPLIED_MSG_IDS = 1000;
const REPLIED_MSG_TTL_MS = 10 * 60_000;

function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  const n = Math.floor(Number(value));
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function normalizeExcludedNumbers(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const unique = new Set<string>();
  for (const item of raw) {
    const digits = normalizePhoneDigits(String(item ?? '').trim());
    if (digits.length >= 6 && digits.length <= 20) {
      unique.add(digits);
    }
    if (unique.size >= 200) break;
  }
  return Array.from(unique);
}

export type GeminiTextGeneratorFn = (params: {
  systemInstruction: string;
  contents: string;
  model?: string;
  apiKey?: string | null;
}) => Promise<string>;

export interface GeminiAutoReplyManagerOptions {
  getGeminiConfig?: () => ResolvedGeminiConfig;
  onGeminiResult?: (
    ok: boolean,
    errorCode?: GeminiReadinessStatus,
    errorMessage?: string | null
  ) => void;
}

export class GeminiAutoReplyManager {
  private readonly filePath: string;
  private readonly logger: StructuredBotLogger;
  private readonly generator: GeminiTextGeneratorFn;
  private readonly isCustomGenerator: boolean;
  private readonly options?: GeminiAutoReplyManagerOptions;
  private settings: GeminiSmartAutoReplySettings = { ...DEFAULT_SETTINGS, excludedNumbers: [] };
  private readonly cooldowns = new Map<string, number>();
  private readonly inFlightChats = new Set<string>();
  private readonly processedMessageIds = new Map<string, number>();
  private readonly historyByChat = new Map<string, ChatTurn[]>();
  private lastLatencyMs: number | null = null;
  private lastStage: GeminiAutoReplyStage = 'idle';
  private cachedDefaultSystemInstruction: { key: string; value: string } | null = null;
  private pendingSaveTimer: ReturnType<typeof setTimeout> | null = null;
  private hasPendingSave = false;

  constructor(
    storageRootDir: string,
    logger: StructuredBotLogger,
    generator?: GeminiTextGeneratorFn,
    options?: GeminiAutoReplyManagerOptions
  ) {
    const resolvedRoot = path.resolve(storageRootDir);
    fs.mkdirSync(resolvedRoot, { recursive: true });
    this.filePath = resolveSafeSubpath(resolvedRoot, 'gemini-auto-reply.json');
    this.logger = logger;
    this.isCustomGenerator = typeof generator === 'function';
    this.generator = generator ?? generateGeminiContextualText;
    this.options = options;
    this.load();
  }

  private load(): void {
    if (!fs.existsSync(this.filePath)) {
      this.save();
      return;
    }
    try {
      const parsed = JSON.parse(
        fs.readFileSync(this.filePath, 'utf8')
      ) as Partial<GeminiSmartAutoReplySettings>;
      this.settings = {
        ...DEFAULT_SETTINGS,
        ...parsed,
        tone: VALID_TONES.has(parsed.tone as GeminiReplyTone)
          ? (parsed.tone as GeminiReplyTone)
          : DEFAULT_SETTINGS.tone,
        scope:
          parsed.scope === 'all' || parsed.scope === 'group' || parsed.scope === 'private'
            ? parsed.scope
            : DEFAULT_SETTINGS.scope,
        language:
          parsed.language === 'id' || parsed.language === 'en' || parsed.language === 'auto'
            ? parsed.language
            : DEFAULT_SETTINGS.language,
        cooldownSec: clampInt(parsed.cooldownSec, 0, 3600, DEFAULT_SETTINGS.cooldownSec),
        maxReplySentences: clampInt(
          parsed.maxReplySentences,
          1,
          6,
          DEFAULT_SETTINGS.maxReplySentences
        ),
        skipOwner: parsed.skipOwner !== false,
        excludedNumbers: normalizeExcludedNumbers(parsed.excludedNumbers),
        customPersona: String(parsed.customPersona ?? '').slice(0, 600),
        businessContext: String(parsed.businessContext ?? '').slice(0, 1200),
      };
      this.cachedDefaultSystemInstruction = null;
    } catch {
      this.settings = { ...DEFAULT_SETTINGS, excludedNumbers: [] };
      this.cachedDefaultSystemInstruction = null;
    }
  }

  private save(): void {
    if (this.pendingSaveTimer) {
      clearTimeout(this.pendingSaveTimer);
      this.pendingSaveTimer = null;
    }
    this.hasPendingSave = false;
    const tmp = `${this.filePath}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(this.settings, null, 2), 'utf8');
    fs.renameSync(tmp, this.filePath);
  }

  private scheduleSave(delayMs = 800): void {
    this.hasPendingSave = true;
    if (this.pendingSaveTimer) return;
    this.pendingSaveTimer = setTimeout(() => {
      this.pendingSaveTimer = null;
      if (!this.hasPendingSave) return;
      try {
        this.save();
      } catch {
        // Best-effort deferred persistence; next update or shutdown will retry
      }
    }, delayMs);
    if (typeof this.pendingSaveTimer.unref === 'function') {
      this.pendingSaveTimer.unref();
    }
  }

  flushPendingSave(): void {
    if (this.pendingSaveTimer) {
      clearTimeout(this.pendingSaveTimer);
      this.pendingSaveTimer = null;
    }
    if (!this.hasPendingSave) return;
    this.save();
  }

  private resolveGlobalConfig(): ResolvedGeminiConfig {
    if (this.options?.getGeminiConfig) {
      return this.options.getGeminiConfig();
    }
    const envKey = process.env.GEMINI_API_KEY?.trim() || null;
    const configured = isGeminiApiKeyConfigured();
    return {
      apiKey: envKey,
      model: DEFAULT_GEMINI_TEXT_MODEL,
      enabled: true,
      source: envKey ? 'env' : configured ? 'encrypted_store' : 'none',
      maskedKey: envKey ? 'ENV:GEMINI_****' : '',
      status: configured ? 'ready' : 'missing_key',
      lastError: null,
      lastCheckedAtMs: null,
      keystoreBacked: false,
    };
  }

  private pruneProcessedMessages(nowMs: number): void {
    if (this.processedMessageIds.size <= MAX_REPLIED_MSG_IDS) return;
    for (const [id, ts] of this.processedMessageIds.entries()) {
      if (nowMs - ts > REPLIED_MSG_TTL_MS) {
        this.processedMessageIds.delete(id);
      }
    }
    while (this.processedMessageIds.size > MAX_REPLIED_MSG_IDS) {
      const oldest = this.processedMessageIds.keys().next().value;
      if (oldest) this.processedMessageIds.delete(oldest);
      else break;
    }
  }

  getSettings(): GeminiSmartAutoReplySettings {
    return {
      ...this.settings,
      excludedNumbers: [...this.settings.excludedNumbers],
    };
  }

  getSnapshot(options?: { redactMaskedKey?: boolean }): GeminiSmartAutoReplySnapshot {
    const resolved = this.resolveGlobalConfig();
    const apiConfigured = Boolean(resolved.enabled && resolved.apiKey);
    return {
      ...this.settings,
      excludedNumbers: [...this.settings.excludedNumbers],
      model: resolved.model || DEFAULT_GEMINI_TEXT_MODEL,
      apiConfigured,
      apiStatus: resolved.status,
      keySource: resolved.source,
      maskedKey: options?.redactMaskedKey ? '' : resolved.maskedKey,
      activeContextChats: this.historyByChat.size,
      lastLatencyMs: this.lastLatencyMs,
      lastStage: this.lastStage,
      lastError: this.settings.lastError ?? resolved.lastError ?? null,
    };
  }

  updateSettings(patch: Partial<GeminiSmartAutoReplySettings>): GeminiSmartAutoReplySnapshot {
    const nextTone =
      patch.tone && VALID_TONES.has(patch.tone) ? patch.tone : this.settings.tone;
    const nextScope =
      patch.scope === 'private' || patch.scope === 'all' || patch.scope === 'group'
        ? patch.scope
        : this.settings.scope;
    const nextLang =
      patch.language === 'auto' || patch.language === 'id' || patch.language === 'en'
        ? patch.language
        : this.settings.language;

    this.settings = {
      ...this.settings,
      enabled: patch.enabled !== undefined ? Boolean(patch.enabled) : this.settings.enabled,
      tone: nextTone,
      scope: nextScope,
      language: nextLang,
      cooldownSec:
        patch.cooldownSec !== undefined
          ? clampInt(patch.cooldownSec, 0, 3600, this.settings.cooldownSec)
          : this.settings.cooldownSec,
      maxReplySentences:
        patch.maxReplySentences !== undefined
          ? clampInt(patch.maxReplySentences, 1, 6, this.settings.maxReplySentences)
          : this.settings.maxReplySentences,
      includeSenderName:
        patch.includeSenderName !== undefined
          ? Boolean(patch.includeSenderName)
          : this.settings.includeSenderName,
      skipOwner:
        patch.skipOwner !== undefined ? Boolean(patch.skipOwner) : this.settings.skipOwner,
      excludedNumbers:
        patch.excludedNumbers !== undefined
          ? normalizeExcludedNumbers(patch.excludedNumbers)
          : this.settings.excludedNumbers,
      customPersona:
        patch.customPersona !== undefined
          ? String(patch.customPersona).trim().slice(0, 600)
          : this.settings.customPersona,
      businessContext:
        patch.businessContext !== undefined
          ? String(patch.businessContext).trim().slice(0, 1200)
          : this.settings.businessContext,
    };
    this.cachedDefaultSystemInstruction = null;
    this.save();
    this.logger.push(
      'INFO',
      'AI',
      `Smart Auto-Reply AI diperbarui (enabled=${String(this.settings.enabled)}, tone=${this.settings.tone}, scope=${this.settings.scope}, excluded=${this.settings.excludedNumbers.length}).`
    );
    return this.getSnapshot();
  }

  clearHistory(remoteJid?: string): { clearedChats: number } {
    if (remoteJid) {
      const existed = this.historyByChat.delete(remoteJid);
      return { clearedChats: existed ? 1 : 0 };
    }
    const count = this.historyByChat.size;
    this.historyByChat.clear();
    return { clearedChats: count };
  }

  private isExcludedSender(
    remoteJid: string,
    senderDigits?: string,
    extraExcluded?: string[]
  ): boolean {
    const combined =
      extraExcluded && extraExcluded.length > 0
        ? new Set([
            ...this.settings.excludedNumbers,
            ...normalizeExcludedNumbers(extraExcluded),
          ])
        : new Set(this.settings.excludedNumbers);
    if (combined.size === 0) return false;

    const candidates: string[] = [];
    if (senderDigits) {
      const norm = normalizePhoneDigits(senderDigits);
      if (norm.length >= 6) candidates.push(norm);
    }
    const jidUser = remoteJid.split('@')[0]?.split(':')[0] ?? '';
    const jidDigits = normalizePhoneDigits(jidUser);
    if (jidDigits.length >= 6) candidates.push(jidDigits);

    return candidates.some((d) => combined.has(d));
  }

  evaluateIncomingEligibility(input: {
    remoteJid: string;
    isGroup: boolean;
    messageText: string;
    messageId?: string | null;
    senderDigits?: string;
    isOwner?: boolean;
    extraExcludedNumbers?: string[];
    nowMs?: number;
  }): { allowed: boolean; reason?: string } {
    if (!this.settings.enabled) return { allowed: false, reason: 'disabled' };
    const text = String(input.messageText ?? '').trim();
    if (!text || text.length < 2) return { allowed: false, reason: 'empty_or_too_short' };
    if (input.remoteJid === 'status@broadcast') return { allowed: false, reason: 'status_broadcast' };
    if (/^[#./!]/.test(text)) return { allowed: false, reason: 'bot_command' };

    if (this.settings.skipOwner && input.isOwner) {
      return { allowed: false, reason: 'owner_excluded' };
    }

    if (this.settings.scope === 'private' && input.isGroup) {
      return { allowed: false, reason: 'scope_private_only' };
    }
    if (this.settings.scope === 'group' && !input.isGroup) {
      return { allowed: false, reason: 'scope_group_only' };
    }

    if (this.isExcludedSender(input.remoteJid, input.senderDigits, input.extraExcludedNumbers)) {
      return { allowed: false, reason: 'number_excluded' };
    }

    const now = Number.isFinite(input.nowMs) ? Number(input.nowMs) : Date.now();
    const msgId = String(input.messageId ?? '').trim();
    if (msgId) {
      const prevTs = this.processedMessageIds.get(msgId);
      if (prevTs && now - prevTs < REPLIED_MSG_TTL_MS) {
        return { allowed: false, reason: 'duplicate_message' };
      }
    }

    if (this.inFlightChats.has(input.remoteJid)) {
      return { allowed: false, reason: 'in_flight' };
    }

    const lastTs = this.cooldowns.get(input.remoteJid) ?? 0;
    if (this.settings.cooldownSec > 0 && now - lastTs < this.settings.cooldownSec * 1000) {
      return { allowed: false, reason: 'cooldown' };
    }

    return { allowed: true };
  }

  shouldReplyIncoming(input: {
    remoteJid: string;
    isGroup: boolean;
    messageText: string;
    messageId?: string | null;
    senderDigits?: string;
    isOwner?: boolean;
    extraExcludedNumbers?: string[];
    nowMs?: number;
  }): boolean {
    return this.evaluateIncomingEligibility(input).allowed;
  }

  buildSystemInstruction(override?: {
    tone?: GeminiReplyTone;
    customPersona?: string;
    businessContext?: string;
    maxReplySentences?: number;
    language?: GeminiReplyLanguage;
    includeSenderName?: boolean;
  }): string {
    const hasOverride = Boolean(
      override &&
        (override.tone !== undefined ||
          override.customPersona !== undefined ||
          override.businessContext !== undefined ||
          override.maxReplySentences !== undefined ||
          override.language !== undefined ||
          override.includeSenderName !== undefined)
    );
    if (!hasOverride) {
      const cacheKey = `${this.settings.tone}|${this.settings.maxReplySentences}|${this.settings.language}|${this.settings.includeSenderName ? '1' : '0'}|${this.settings.customPersona}|${this.settings.businessContext}`;
      if (this.cachedDefaultSystemInstruction?.key === cacheKey) {
        return this.cachedDefaultSystemInstruction.value;
      }
    }

    const tone =
      override?.tone && VALID_TONES.has(override.tone) ? override.tone : this.settings.tone;
    const customPersona = (override?.customPersona ?? this.settings.customPersona).trim();
    const businessContext = (override?.businessContext ?? this.settings.businessContext).trim();
    const maxSentences = clampInt(
      override?.maxReplySentences ?? this.settings.maxReplySentences,
      1,
      6,
      3
    );
    const language = override?.language ?? this.settings.language;
    const includeSenderName =
      override?.includeSenderName ?? this.settings.includeSenderName;

    const langRule =
      language === 'id'
        ? 'Selalu balas dalam Bahasa Indonesia.'
        : language === 'en'
          ? 'Always reply in English.'
          : 'Sesuaikan bahasa balasan dengan bahasa yang digunakan pengirim (default Bahasa Indonesia jika ambigu).';

    const lines = [
      'Anda adalah asisten Smart Auto-Reply WhatsApp untuk pemilik akun.',
      `Gaya bahasa & kepribadian (Tone: ${tone}): ${TONE_INSTRUCTIONS[tone]}`,
      langRule,
      `Tulis balasan natural khas chat WhatsApp dalam maksimal ${maxSentences} kalimat singkat. Jangan gunakan format markdown yang berlebihan atau heading (#).`,
      includeSenderName
        ? 'Jika nama pengirim tersedia dan relevan, boleh menyapa secara natural di awal percakapan.'
        : 'Tidak perlu menyebut nama pengirim kecuali diminta.',
      'Jangan mengarang janji, harga, atau informasi sensitif yang tidak ada di konteks. Jika butuh konfirmasi langsung dari pemilik akun, sampaikan dengan sopan bahwa pesan akan segera ditinjau.',
      'Keluarkan HANYA teks balasan yang siap dikirim ke WhatsApp tanpa tanda kutip pembungkus atau penjelasan tambahan.',
    ];

    if (customPersona) {
      lines.push(`Instruksi kepribadian tambahan dari pemilik: ${customPersona}`);
    }
    if (businessContext) {
      lines.push(`Konteks bisnis / informasi acuan:\n${businessContext}`);
    }

    const compiled = lines.join('\n');
    if (!hasOverride) {
      const cacheKey = `${this.settings.tone}|${this.settings.maxReplySentences}|${this.settings.language}|${this.settings.includeSenderName ? '1' : '0'}|${this.settings.customPersona}|${this.settings.businessContext}`;
      this.cachedDefaultSystemInstruction = { key: cacheKey, value: compiled };
    }
    return compiled;
  }

  private appendHistory(remoteJid: string, role: 'user' | 'assistant', text: string, now: number): void {
    const prev = this.historyByChat.get(remoteJid) ?? [];
    const next = [...prev, { role, text: text.slice(0, 600), ts: now }].slice(-8);
    this.historyByChat.set(remoteJid, next);
    if (this.historyByChat.size > 200) {
      const oldestKey = this.historyByChat.keys().next().value;
      if (oldestKey) this.historyByChat.delete(oldestKey);
    }
  }

  async generateReply(input: {
    remoteJid: string;
    senderName?: string;
    messageText: string;
    messageId?: string | null;
    isGroup?: boolean;
    isPreview?: boolean;
    override?: {
      tone?: GeminiReplyTone;
      customPersona?: string;
      businessContext?: string;
      maxReplySentences?: number;
      language?: GeminiReplyLanguage;
      includeSenderName?: boolean;
    };
    nowMs?: number;
  }): Promise<{
    replyText: string;
    tone: GeminiReplyTone;
    model: string;
    latencyMs: number;
    stages: GeminiReplyStageTimings;
  }> {
    const cleanText = String(input.messageText ?? '').trim().slice(0, 1500);
    if (!cleanText) {
      throw new Error('Pesan masuk tidak boleh kosong.');
    }

    const now = Number.isFinite(input.nowMs) ? Number(input.nowMs) : Date.now();
    const isPreview = Boolean(input.isPreview);
    const msgId = String(input.messageId ?? '').trim();

    if (!isPreview) {
      if (msgId && this.processedMessageIds.has(msgId)) {
        const prevTs = this.processedMessageIds.get(msgId) ?? 0;
        if (now - prevTs < REPLIED_MSG_TTL_MS) {
          throw new Error('Pesan sudah diproses oleh Smart Auto-Reply AI (deduplicated).');
        }
      }
      if (this.inFlightChats.has(input.remoteJid)) {
        throw new Error('Permintaan Smart Auto-Reply AI untuk chat ini sedang berjalan.');
      }
      this.inFlightChats.add(input.remoteJid);
      if (msgId) {
        this.processedMessageIds.set(msgId, now);
        this.pruneProcessedMessages(now);
      }
      this.lastStage = 'received';
    }

    const startedMs = Date.now();
    const resolved = this.resolveGlobalConfig();
    const effectiveModel = resolved.model || DEFAULT_GEMINI_TEXT_MODEL;

    try {
      if (!this.isCustomGenerator) {
        if (!resolved.enabled) {
          throw new Error(
            'Fitur AI global sedang dinonaktifkan. Aktifkan kembali di menu Pengaturan AI WA AGENT (QR/PDF/AI Tools > AI Assistant).'
          );
        }
        if (!resolved.apiKey) {
          throw new Error(
            resolved.lastError ||
              'Gemini API Key belum dikonfigurasi. Masukkan satu kali di Pengaturan AI WA AGENT (QR/PDF/AI Tools > AI Assistant) agar seluruh fitur AI aktif otomatis.'
          );
        }
      }

      const senderName = String(input.senderName ?? '').trim().slice(0, 60) || 'Kontak';
      const historyKey = isPreview
        ? `__preview__:${input.remoteJid || 'default'}`
        : input.remoteJid;
      const prevTurns = this.historyByChat.get(historyKey) ?? [];

      const contextLines: string[] = [];
      if (prevTurns.length > 0) {
        contextLines.push('Riwayat percakapan terakhir:');
        for (const turn of prevTurns.slice(-6)) {
          contextLines.push(`${turn.role === 'user' ? senderName : 'Bot'}: ${turn.text}`);
        }
        contextLines.push('');
      }
      contextLines.push(`Konteks chat: ${input.isGroup ? 'Grup WhatsApp' : 'Chat Pribadi'}`);
      contextLines.push(`Pesan terbaru dari ${senderName}: ${cleanText}`);

      const effectiveTone =
        input.override?.tone && VALID_TONES.has(input.override.tone)
          ? input.override.tone
          : this.settings.tone;

      const systemInstruction = this.buildSystemInstruction(input.override);
      const contents = contextLines.join('\n');
      const geminiRequestStartAtMs = Date.now();
      const contextPrepMs = Math.max(0, geminiRequestStartAtMs - startedMs);

      if (!isPreview) {
        this.lastStage = 'requesting';
      }

      let replyText = '';
      let firstTokenMs: number | null = null;
      let geminiResponseReceivedAtMs = geminiRequestStartAtMs;
      let apiLatencyMs = 0;
      let attempts = 1;
      let streamed = false;

      if (!this.isCustomGenerator) {
        const res = await generateGeminiContextualTextWithMetrics({
          model: effectiveModel,
          apiKey: resolved.apiKey,
          systemInstruction,
          contents,
          useStreaming: true,
        });
        replyText = res.text.trim();
        firstTokenMs = res.metrics.firstTokenMs;
        geminiResponseReceivedAtMs = res.metrics.responseReceivedAtMs;
        apiLatencyMs = res.metrics.apiLatencyMs;
        attempts = res.metrics.attempts;
        streamed = res.metrics.streamed;
      } else {
        replyText = (
          await this.generator({
            model: effectiveModel,
            apiKey: resolved.apiKey,
            systemInstruction,
            contents,
          })
        ).trim();
        geminiResponseReceivedAtMs = Date.now();
        apiLatencyMs = Math.max(0, geminiResponseReceivedAtMs - geminiRequestStartAtMs);
      }

      if (!replyText) {
        throw new Error('Gemini API mengembalikan respons kosong.');
      }

      this.options?.onGeminiResult?.(true);

      this.appendHistory(historyKey, 'user', cleanText, now);
      this.appendHistory(historyKey, 'assistant', replyText, now);

      if (!isPreview) {
        this.cooldowns.set(input.remoteJid, now);
        this.settings.replyCount += 1;
        this.settings.lastRepliedAtMs = now;
        this.settings.lastError = null;
        this.lastStage = 'replied';
        this.scheduleSave(800);
      }

      const doneMs = Date.now();
      const latencyMs = Math.max(0, doneMs - startedMs);
      const responseProcessingMs = Math.max(0, doneMs - geminiResponseReceivedAtMs);
      this.lastLatencyMs = latencyMs;

      return {
        replyText,
        tone: effectiveTone,
        model: effectiveModel,
        latencyMs,
        stages: {
          contextPrepMs,
          geminiRequestStartAtMs,
          firstTokenMs,
          geminiResponseReceivedAtMs,
          apiLatencyMs,
          responseProcessingMs,
          attempts,
          streamed,
        },
      };
    } catch (err) {
      const latencyMs = Math.max(0, Date.now() - startedMs);
      this.lastLatencyMs = latencyMs;
      const info = formatGeminiApiError(err, {
        model: effectiveModel,
        secretKey: resolved.apiKey,
      });
      this.options?.onGeminiResult?.(false, info.code, info.message);
      if (!isPreview) {
        this.settings.lastError = info.message;
        this.lastStage = 'failed';
        this.scheduleSave(800);
      }
      throw Object.assign(new Error(info.message), {
        httpStatus: info.status,
        geminiStatus: info.code,
      });
    } finally {
      if (!isPreview) {
        this.inFlightChats.delete(input.remoteJid);
      }
    }
  }

  replaceAll(raw: unknown): void {
    if (!raw || typeof raw !== 'object') return;
    const data = raw as Partial<GeminiSmartAutoReplySettings>;
    this.updateSettings(data);
  }
}
