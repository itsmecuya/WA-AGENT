import type { BotLogCategory, BotLogEntry, BotLogSeverity } from './types.ts';

const SENSITIVE_PATTERNS: RegExp[] = [
  /(noiseKey|signedIdentityKey|signedPreKey|advSecretKey|pairingKey|pairingCode|pairing_code|privateKey|encKey|macKey|mediaKey|auth_info|creds\.json|me\.id|qrCode|qr_code|qrData|authToken|sessionToken|encryptionKey|masterKey)(["']?\s*[:=]\s*["']?)[^\s,"'}]+/gi,
  /(bearer|token|secret|password|apikey|api_key|authorization|x-api-key|x-goog-api-key|x-cuyara-relay-secret|x-cuyara-remote-token|relaySecret|hostSecret|session_key|ownerPin|recoveryCode|pin)\s*[:=]\s*\S+/gi,
];

const BEARER_SPACE_PATTERN = /\b(bearer)\s+\S+/gi;
const QUERY_KEY_PATTERN =
  /([?&](?:key|rt|rt_pair|secret|ot|dt|lt|signature|sig|x-amz-[a-z0-9-]+|x-goog-[a-z0-9-]+|expires|access_token|refresh_token|auth|code|token)=)[^&\s"']+/gi;

const RAW_KEY_PATTERNS: RegExp[] = [
  /\bAIza[0-9A-Za-z_-]{16,}\b/g,
  /\bsk-(?:proj-|or-v1-)?[0-9A-Za-z_-]{14,}\b/g,
];

const RAW_REMOTE_TOKEN_PATTERN = /\b(?:cyr|cyd)_[0-9A-Za-z_-]{12,}\b/g;

export function sanitizeLogText(raw: string): string {
  let sanitized = String(raw ?? '');
  for (const rx of SENSITIVE_PATTERNS) {
    sanitized = sanitized.replace(rx, '$1=[REDACTED]');
  }
  sanitized = sanitized.replace(BEARER_SPACE_PATTERN, '$1 [REDACTED]');
  sanitized = sanitized.replace(QUERY_KEY_PATTERN, '$1[REDACTED]');
  for (const rx of RAW_KEY_PATTERNS) {
    sanitized = sanitized.replace(rx, '[REDACTED_API_KEY]');
  }
  sanitized = sanitized.replace(RAW_REMOTE_TOKEN_PATTERN, '[REDACTED_REMOTE_TOKEN]');
  return sanitized;
}

export function maskPhoneNumber(rawPhoneOrJid: string, sensorNomor: boolean): string {
  const clean = rawPhoneOrJid.replace(/@(s\.whatsapp\.net|lid|g\.us)$/i, '').trim();
  if (!clean) return '-';
  if (!sensorNomor) return clean;
  const digits = clean.replace(/\D/g, '');
  if (digits.length < 7) return '***';
  return `${digits.slice(0, 4)}****${digits.slice(-3)}`;
}

export function normalizePhoneDigits(raw: string): string {
  const digits = String(raw ?? '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('00')) {
    const strippedIdd = digits.slice(2);
    if (strippedIdd.startsWith('620') && strippedIdd.length >= 10) {
      return `62${strippedIdd.slice(3)}`;
    }
    return strippedIdd;
  }
  if (digits.startsWith('0')) {
    return `62${digits.slice(1)}`;
  }
  if (digits.startsWith('620') && digits.length >= 10) {
    return `62${digits.slice(3)}`;
  }
  return digits;
}

export interface PhoneValidationResult {
  valid: boolean;
  digits: string;
  reason?: string;
}

export function validateWhatsAppPairingPhone(
  raw: string,
  lang: 'id' | 'en' = 'id'
): PhoneValidationResult {
  const digits = normalizePhoneDigits(raw);
  if (!digits || digits.length < 8 || digits.length > 15 || digits.startsWith('0')) {
    return {
      valid: false,
      digits,
      reason:
        lang === 'id'
          ? 'Nomor WhatsApp tidak valid. Gunakan 8–15 digit format internasional tanpa "+" atau spasi (contoh: 6281234567890 atau +62 812-3456-7890).'
          : 'Invalid WhatsApp phone number. Use 8–15 international digits without "+" or spaces (e.g. 6281234567890).',
    };
  }
  if (digits.startsWith('628') && (digits.length < 10 || digits.length > 15)) {
    return {
      valid: false,
      digits,
      reason:
        lang === 'id'
          ? 'Nomor WhatsApp Indonesia (628...) tidak lengkap. Masukkan minimal 10 digit (contoh: 6281234567890).'
          : 'Indonesian WhatsApp number (628...) is incomplete. Enter at least 10 digits (e.g. 6281234567890).',
    };
  }
  return { valid: true, digits };
}

export type LogListener = (entry: BotLogEntry) => void;

export class StructuredBotLogger {
  private logs: BotLogEntry[] = [];
  private readonly listeners = new Set<LogListener>();
  private readonly maxEntries: number;
  private botMeta?: { botId: string; botLabel: string };

  constructor(maxEntries = 300, botMeta?: { botId: string; botLabel: string }) {
    this.maxEntries = maxEntries;
    this.botMeta = botMeta;
  }

  setBotMeta(botMeta: { botId: string; botLabel: string }): void {
    this.botMeta = botMeta;
  }

  push(severity: BotLogSeverity, category: BotLogCategory, message: string): BotLogEntry {
    const entry: BotLogEntry = {
      id: `srv_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      timestampMs: Date.now(),
      severity,
      category,
      message: sanitizeLogText(message),
      ...(this.botMeta ? { botId: this.botMeta.botId, botLabel: this.botMeta.botLabel } : {}),
    };
    this.logs = [entry, ...this.logs].slice(0, this.maxEntries);
    for (const cb of this.listeners) {
      cb(entry);
    }
    const botTag = this.botMeta ? `[${this.botMeta.botLabel}]` : '';
    const prefix = `[CUYARA]${botTag}[${entry.severity}][${entry.category}]`;
    if (severity === 'ERROR') {
      console.error(`${prefix} ${entry.message}`);
    } else if (severity === 'WARN') {
      console.warn(`${prefix} ${entry.message}`);
    } else {
      console.log(`${prefix} ${entry.message}`);
    }
    return entry;
  }

  getAll(): BotLogEntry[] {
    return [...this.logs];
  }

  clear(): void {
    this.logs = [];
  }

  subscribe(listener: LogListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }
}
