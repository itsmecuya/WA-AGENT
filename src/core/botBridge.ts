import type {
  AutoReadStoryConfig,
  BotConnectionState,
  BotLogCategory,
  BotLogEntry,
  BotLogSeverity,
  BotRuntimeBridge,
  BotRuntimeInfo,
  CapturedStatusMedia,
  CommandExecutionResult,
  PaginatedContactsQuery,
  PaginatedContactsResponse,
  PaginatedMediaQuery,
  PaginatedMediaResponse,
  PostStoryPayload,
  PostStoryResult,
  SyncedContact,
} from './autoReadStoryTypes';
import { paginateAndFilterContacts, paginateAndFilterMedia } from './contactsMediaState';
import { WebBackendBotBridge } from './webBackendBridge';

export const AUTOREADSTORY_SOURCE_REPO = 'https://github.com/itsmecuya/CUYARA-Core';

export const DEFAULT_EMOJI_PRESETS = ['❤️', '🔥', '👍', '😂', '😍', '👏', '🎉', '💯'];

export const DEFAULT_AUTOREADSTORY_CONFIG: AutoReadStoryConfig = {
  autoReadStatus: false,
  autoLikeStatus: false,
  downloadMediaStatus: true,
  sensorNomor: false,
  antiTelpon: false,
  autoKickStory: false,
  viewOnce: true,
  antiDeleteMessage: true,
  antiEditMessage: true,
  autoFollowChannel: true,
  accessMode: 'SELF',
  language: 'id',
  emojis: ['❤️', '🔥', '👍'],
  blackList: [],
  whiteList: [],
  priorityNumbers: [],
  forwardTargetMode: 'OWNER',
  forwardTargetJid: '',
  commandPrefixes: ['.', '#', '!', '/'],
  commandTriggerMode: 'PREFIX_OPTIONAL',
  customCommandPrefix: '',
  commandCaseInsensitive: true,
  privacySettings: {
    markOnlineOnConnect: false,
    lastSeenPrivacy: 'contacts',
    onlinePrivacy: 'match_last_seen',
    readReceiptsPrivacy: 'all',
    profilePicturePrivacy: 'contacts',
    statusPrivacy: 'contacts',
  },
  downloadFolder: 'status_media',
  reconnectNotifyOwnerEnabled: true,
  reconnectNotifyOwnerNumber: '',
  reconnectNotifyDeveloperEnabled: true,
  reconnectNotifyDeveloperNumber: '628172300004',
  additionalOwnerNumbers: [],
  nativeInteractiveEnabled: false,
  nativePollMenuEnabled: false,
  nativeQuickReplyTestEnabled: false,
  locationRequired: true,
  locationOptInEnabled: true,
};

const SENSITIVE_PATTERNS: RegExp[] = [
  /(noiseKey|signedIdentityKey|signedPreKey|advSecretKey|pairingKey|privateKey|encKey|macKey|auth_info|creds\.json|me\.id)(["']?\s*[:=]\s*["']?)[^\s,"'}]+/gi,
  /(bearer|token|secret|password|apikey|session_key)\s*[:=]\s*\S+/gi,
];

/**
 * Redacts private keys, auth credentials, and sensitive tokens from any log line.
 */
export function sanitizeBotLogMessage(raw: string): string {
  let sanitized = raw;
  for (const rx of SENSITIVE_PATTERNS) {
    sanitized = sanitized.replace(rx, '$1=[REDACTED]');
  }
  return sanitized;
}

/**
 * Implements `sensorNomor` behavior for WA AGENT:
 * masks middle digits of a phone number or JID when privacy masking is enabled.
 */
export function formatPhoneWithSensor(rawPhoneOrJid: string, sensorNomor: boolean): string {
  const clean = rawPhoneOrJid.replace(/@s\.whatsapp\.net$/i, '').trim();
  if (!clean) return '-';
  if (!sensorNomor) return clean;
  const digits = clean.replace(/\D/g, '');
  if (digits.length < 7) return '***';
  return `${digits.slice(0, 4)}****${digits.slice(-3)}`;
}

export function normalizePhoneNumberInput(raw: string): string {
  let digits = String(raw ?? '').replace(/\D/g, '');
  while (digits.startsWith('00')) {
    digits = digits.slice(2);
  }
  if (digits.startsWith('620')) {
    digits = `62${digits.slice(3)}`;
  } else if (digits.startsWith('0')) {
    digits = `62${digits.slice(1)}`;
  }
  return digits;
}

export function validateWhatsAppPhoneInput(
  raw: string,
  lang: 'id' | 'en' = 'id'
): { valid: boolean; digits: string; reason?: string } {
  const digits = normalizePhoneNumberInput(raw);
  if (!digits || digits.length < 8 || digits.length > 15) {
    return {
      valid: false,
      digits,
      reason:
        lang === 'id'
          ? 'Nomor WhatsApp tidak valid. Masukkan format internasional 8-15 digit (contoh: 6281234567890 atau 081234567890).'
          : 'Invalid WhatsApp phone number. Enter 8-15 international digits (e.g. 6281234567890 or 081234567890).',
    };
  }
  if (digits.startsWith('62') && (digits.length < 10 || digits[2] === '0')) {
    return {
      valid: false,
      digits,
      reason:
        lang === 'id'
          ? 'Nomor Indonesia tidak valid. Gunakan awalan 628... atau 08... (min. 10 digit).'
          : 'Invalid Indonesian WhatsApp number. Start with 628... or 08... (min. 10 digits).',
    };
  }
  return { valid: true, digits };
}

function generateDeterministicMockCode(digits: string, timestampMs: number): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let seed = 2166136261;
  const src = `${digits}:${timestampMs}`;
  for (let i = 0; i < src.length; i += 1) {
    seed ^= src.charCodeAt(i);
    seed = Math.imul(seed, 16777619) >>> 0;
  }
  let code = '';
  for (let i = 0; i < 8; i += 1) {
    seed = Math.imul(seed ^ (i + 13), 1664525) + 1013904223;
    code += alphabet[Math.abs(seed) % alphabet.length];
  }
  return `${code.slice(0, 4)}-${code.slice(4, 8)}`;
}

const INITIAL_MOCK_CONTACTS: SyncedContact[] = [
  {
    jid: '6281234567890@s.whatsapp.net',
    phoneNumber: '6281234567890',
    name: 'Andi Pratama',
    notify: 'Andi',
    lastSyncedAtMs: 1733300000000,
  },
  {
    jid: '6281398765432@s.whatsapp.net',
    phoneNumber: '6281398765432',
    name: 'Siti Rahma',
    notify: 'Rahma',
    lastSyncedAtMs: 1733300000000,
  },
  {
    jid: '6285711223344@s.whatsapp.net',
    phoneNumber: '6285711223344',
    name: 'Budi Santoso',
    notify: 'Budi S',
    lastSyncedAtMs: 1733300000000,
  },
  {
    jid: '6287855667788@s.whatsapp.net',
    phoneNumber: '6287855667788',
    name: 'Dewi Lestari',
    notify: 'Dewi',
    lastSyncedAtMs: 1733300000000,
  },
  {
    jid: '6289612340099@s.whatsapp.net',
    phoneNumber: '6289612340099',
    name: 'Rizky Hidayat',
    notify: 'Rizky',
    lastSyncedAtMs: 1733300000000,
  },
];

/**
 * Mock runtime adapter for UI preview ONLY.
 * Explicitly marks isMock=true, never initiates real WhatsApp sockets,
 * never stores session credentials in browser localStorage, and never claims
 * WhatsApp is connected until a simulated or real runtime handshake occurs.
 */
export class MockAutoReadStoryBridge implements BotRuntimeBridge {
  private config: AutoReadStoryConfig;
  private info: BotRuntimeInfo;
  private contacts: SyncedContact[];
  private capturedMedia: CapturedStatusMedia[];
  private logs: BotLogEntry[];
  private pairingRequestInFlight = false;

  private readonly qrListeners = new Set<(qrData: string | null) => void>();
  private readonly statusListeners = new Set<
    (status: BotConnectionState, info: BotRuntimeInfo) => void
  >();
  private readonly logListeners = new Set<(log: BotLogEntry) => void>();

  constructor(initialLanguage: 'id' | 'en' = 'id') {
    this.config = {
      ...DEFAULT_AUTOREADSTORY_CONFIG,
      language: initialLanguage,
      emojis: [...DEFAULT_AUTOREADSTORY_CONFIG.emojis],
      blackList: [],
      whiteList: [],
    };
    this.contacts = [...INITIAL_MOCK_CONTACTS];
    this.capturedMedia = [];
    this.logs = [];
    this.info = {
      isMock: true,
      runtimeLabel: 'MOCK ADAPTER (UI Preview · Bukan Koneksi WhatsApp Sungguhan)',
      sourceRepository: AUTOREADSTORY_SOURCE_REPO,
      connectionState: 'DISCONNECTED',
      connectedPhone: null,
      connectedName: null,
      connectedJid: null,
      sessionExists: false,
      sessionDirectory: '/data/user/0/wa.agent.cuya/files/core_bot/auth_info_baileys',
      lastQrData: null,
      lastPairingCode: null,
      lastUpdatedAtMs: Date.now(),
      lastError: null,
      stats: {
        storiesRead: 0,
        storiesLiked: 0,
        mediaDownloaded: 0,
        viewOnceCaptured: 0,
        callsRejected: 0,
        groupKicks: 0,
        storiesPosted: 0,
      },
    };

    this.pushLog(
      'INFO',
      'SYSTEM',
      '[MOCK] Bridge UI WA AGENT (wa.agent.cuya) diinisialisasi dalam status DISCONNECTED. Tidak ada sesi atau koneksi WhatsApp nyata.'
    );
  }

  private pushLog(severity: BotLogSeverity, category: BotLogCategory, message: string): void {
    const entry: BotLogEntry = {
      id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      timestampMs: Date.now(),
      severity,
      category,
      message: sanitizeBotLogMessage(message),
    };
    this.logs = [entry, ...this.logs].slice(0, 300);
    this.logListeners.forEach((cb) => cb(entry));
  }

  private emitStatus(state: BotConnectionState, patch: Partial<BotRuntimeInfo> = {}): void {
    this.info = {
      ...this.info,
      ...patch,
      isMock: true,
      connectionState: state,
      lastUpdatedAtMs: Date.now(),
    };
    const snapshot = this.cloneInfo();
    this.statusListeners.forEach((cb) => cb(state, snapshot));
  }

  private emitQr(qrData: string | null): void {
    this.info = {
      ...this.info,
      lastQrData: qrData,
      lastUpdatedAtMs: Date.now(),
    };
    this.qrListeners.forEach((cb) => cb(qrData));
  }

  private cloneInfo(): BotRuntimeInfo {
    return {
      ...this.info,
      stats: { ...this.info.stats },
    };
  }

  getInitialLogs(): BotLogEntry[] {
    return [...this.logs];
  }

  async startBot(): Promise<void> {
    if (this.info.connectionState === 'CONNECTED' || this.info.connectionState === 'CONNECTING') {
      this.pushLog('WARN', 'CONNECTION', '[MOCK] Bot sudah berjalan atau sedang menghubungkan.');
      return;
    }

    this.emitStatus('CONNECTING', { lastError: null });
    this.pushLog('INFO', 'CONNECTION', '[MOCK] Memulai runtime bot WA AGENT (simulasi UI)...');

    if (this.info.sessionExists) {
      this.emitStatus('CONNECTED', {
        connectedPhone: this.info.connectedPhone ?? '6281200000000',
        connectedName: this.info.connectedName ?? 'Mock Preview Device',
        connectedJid: this.info.connectedJid ?? '6281200000000@s.whatsapp.net',
      });
      this.pushLog(
        'WARN',
        'CONNECTION',
        '[MOCK] Sesi simulasi tersambung kembali (hanya preview UI, bukan koneksi Baileys nyata).'
      );
      return;
    }

    const mockQr = `MOCK_QR_PREVIEW:${Date.now()}:NOT_REAL_WHATSAPP`;
    this.emitQr(mockQr);
    this.emitStatus('QR_REQUIRED');
    this.pushLog(
      'INFO',
      'CONNECTION',
      '[MOCK] QR Pairing preview diterbitkan. Pada Android runtime nyata, string QR berasal dari Baileys socket.'
    );
  }

  async stopBot(): Promise<void> {
    // CRITICAL RULE: Stop/Disconnect MUST NOT delete session!
    this.emitQr(null);
    this.emitStatus('DISCONNECTED', {
      lastPairingCode: null,
    });
    this.pushLog(
      'INFO',
      'CONNECTION',
      `[MOCK] Runtime bot dihentikan. Sesi auth tidak dihapus (sessionExists=${String(this.info.sessionExists)}).`
    );
  }

  async reconnectBot(): Promise<void> {
    this.emitStatus('RECONNECTING');
    this.pushLog('INFO', 'CONNECTION', '[MOCK] Menjalankan siklus reconnect tanpa menghapus sesi...');
    if (this.info.sessionExists) {
      this.emitStatus('CONNECTED');
      this.pushLog('WARN', 'CONNECTION', '[MOCK] Reconnect simulasi selesai (status preview UI).');
    } else {
      const mockQr = `MOCK_QR_RECONNECT:${Date.now()}:NOT_REAL_WHATSAPP`;
      this.emitQr(mockQr);
      this.emitStatus('QR_REQUIRED');
      this.pushLog('INFO', 'CONNECTION', '[MOCK] Belum ada sesi tersimpan; menunggu QR pairing.');
    }
  }

  async requestPairingCode(phoneNumber: string): Promise<string> {
    if (this.pairingRequestInFlight) {
      const msg =
        this.config.language === 'id'
          ? 'Permintaan Pairing Code masih diproses untuk akun ini.'
          : 'A Pairing Code request is already in progress for this account.';
      throw new Error(msg);
    }

    const validation = validateWhatsAppPhoneInput(phoneNumber, this.config.language);
    if (!validation.valid) {
      const errMsg =
        validation.reason ||
        (this.config.language === 'id'
          ? 'Nomor WhatsApp tidak valid.'
          : 'Invalid WhatsApp phone number.');
      this.pushLog('ERROR', 'CONNECTION', errMsg);
      throw new Error(errMsg);
    }

    if (this.info.connectionState === 'CONNECTED' && this.info.sessionExists) {
      const msg =
        this.config.language === 'id'
          ? 'Sesi WhatsApp sudah terhubung. Hapus sesi terlebih dahulu untuk pairing baru.'
          : 'WhatsApp session already connected. Delete session first to re-pair.';
      throw new Error(msg);
    }

    this.pairingRequestInFlight = true;
    try {
      const normalized = validation.digits;
      const nowMs = Date.now();
      const code = generateDeterministicMockCode(normalized, nowMs);
      this.emitQr(null);
      this.emitStatus('PAIRING_CODE_REQUIRED', {
        lastPairingCode: code,
        connectedPhone: normalized,
        lastError: null,
      });
      const masked = formatPhoneWithSensor(normalized, this.config.sensorNomor);
      this.pushLog(
        'INFO',
        'CONNECTION',
        `[MOCK] Pairing code preview dibuat untuk ${masked} (kode bukan dari server WhatsApp nyata).`
      );
      return code;
    } finally {
      this.pairingRequestInFlight = false;
    }
  }

  receiveQr(listener: (qrData: string | null) => void): () => void {
    this.qrListeners.add(listener);
    return () => {
      this.qrListeners.delete(listener);
    };
  }

  receiveConnectionStatus(
    listener: (status: BotConnectionState, info: BotRuntimeInfo) => void
  ): () => void {
    this.statusListeners.add(listener);
    return () => {
      this.statusListeners.delete(listener);
    };
  }

  receiveBotLog(listener: (log: BotLogEntry) => void): () => void {
    this.logListeners.add(listener);
    return () => {
      this.logListeners.delete(listener);
    };
  }

  async updateBotConfig(patch: Partial<AutoReadStoryConfig>): Promise<AutoReadStoryConfig> {
    this.config = {
      ...this.config,
      ...patch,
      emojis: patch.emojis ? [...patch.emojis] : [...this.config.emojis],
      blackList: patch.blackList ? [...patch.blackList] : [...this.config.blackList],
      whiteList: patch.whiteList ? [...patch.whiteList] : [...this.config.whiteList],
      priorityNumbers: patch.priorityNumbers
        ? [...patch.priorityNumbers]
        : [...(this.config.priorityNumbers ?? [])],
    };
    this.pushLog(
      'INFO',
      'SYSTEM',
      `[MOCK] Konfigurasi diperbarui (lang=${this.config.language}, autoRead=${this.config.autoReadStatus}, autoLike=${this.config.autoLikeStatus}, downloadMedia=${this.config.downloadMediaStatus}, sensorNomor=${this.config.sensorNomor}, antiTelpon=${this.config.antiTelpon}, autoKick=${this.config.autoKickStory}, viewOnce=${this.config.viewOnce}, antiDelete=${String(this.config.antiDeleteMessage)}, antiEdit=${String(this.config.antiEditMessage)}).`
    );
    return this.getBotConfig();
  }

  async getBotConfig(): Promise<AutoReadStoryConfig> {
    return {
      ...this.config,
      emojis: [...this.config.emojis],
      blackList: [...this.config.blackList],
      whiteList: [...this.config.whiteList],
      priorityNumbers: [...(this.config.priorityNumbers ?? [])],
    };
  }

  async getContacts(): Promise<SyncedContact[]> {
    return this.contacts.map((c) => ({ ...c }));
  }

  getContactsPage = async (
    query: PaginatedContactsQuery = {},
    signal?: AbortSignal
  ): Promise<PaginatedContactsResponse> => {
    if (signal?.aborted) {
      const err = new Error('Request aborted');
      err.name = 'AbortError';
      throw err;
    }
    return paginateAndFilterContacts(this.contacts, query, {
      blackList: this.config.blackList ?? [],
      whiteList: this.config.whiteList ?? [],
      priorityNumbers: this.config.priorityNumbers ?? [],
    });
  };

  async syncContacts(): Promise<SyncedContact[]> {
    const now = Date.now();
    this.contacts = this.contacts.map((c) => ({ ...c, lastSyncedAtMs: now }));
    this.pushLog(
      'SUCCESS',
      'CONTACTS',
      `[MOCK] Sinkronisasi kontak selesai: ${this.contacts.length} kontak tersedia untuk #listkontak.`
    );
    return this.getContacts();
  }

  async getBotInfo(): Promise<BotRuntimeInfo> {
    return this.cloneInfo();
  }

  async deleteSession(): Promise<void> {
    this.emitQr(null);
    this.emitStatus('LOGGED_OUT', {
      sessionExists: false,
      connectedPhone: null,
      connectedName: null,
      connectedJid: null,
      lastPairingCode: null,
      lastError: null,
    });
    this.pushLog(
      'WARN',
      'CONNECTION',
      '[MOCK] Sesi WhatsApp dihapus secara eksplisit oleh operator (auth_info dibersihkan). Pairing ulang diperlukan.'
    );
  }

  async postStory(payload: PostStoryPayload): Promise<PostStoryResult> {
    const cleanTargets = payload.targetNumbers
      .map((n) => normalizePhoneNumberInput(n))
      .filter((n) => n.length >= 6);
    const targetSuffix = cleanTargets.length > 0 ? ` | ${cleanTargets.join(', ')}` : '';
    const textPart = payload.text.trim();
    const commandPreview =
      payload.type === 'TEXT'
        ? `#poststory ${textPart}${targetSuffix}`.trim()
        : `#poststory${textPart ? ` ${textPart}` : ''}${targetSuffix} [${payload.type}${
            payload.mediaFileName ? `: ${payload.mediaFileName}` : ''
          }]`;

    if (payload.type === 'TEXT' && !textPart) {
      throw new Error(
        this.config.language === 'id'
          ? 'Isi teks story wajib diisi untuk Post Story teks.'
          : 'Story text is required for text story posting.'
      );
    }
    if (payload.type !== 'TEXT' && !payload.mediaFileName) {
      throw new Error(
        this.config.language === 'id'
          ? 'Pilih atau lampirkan file media (foto/video/audio) terlebih dahulu.'
          : 'Select or attach a media file (image/video/audio) first.'
      );
    }

    const nextStats = {
      ...this.info.stats,
      storiesPosted: this.info.stats.storiesPosted + 1,
    };
    this.emitStatus(this.info.connectionState, { stats: nextStats });
    const targetDesc =
      cleanTargets.length > 0
        ? `${cleanTargets.length} kontak tertentu`
        : 'semua kontak tersinkron';
    this.pushLog(
      'INFO',
      'POST_STORY',
      `[MOCK] Antrean #poststory (${payload.type}) ke ${targetDesc}: ${commandPreview}`
    );

    return {
      accepted: true,
      isMock: true,
      commandPreview,
      message:
        this.config.language === 'id'
          ? `[MOCK PREVIEW] Perintah ${payload.type} story disiapkan (${targetDesc}). Pengiriman nyata dieksekusi oleh Baileys di Android runtime.`
          : `[MOCK PREVIEW] ${payload.type} story payload prepared (${targetDesc}). Live upload executes via Baileys on Android runtime.`,
    };
  }

  async executeBotCommand(commandText: string): Promise<CommandExecutionResult> {
    const trimmed = commandText.trim();
    if (!trimmed) {
      return { ok: false, command: '', output: 'Empty command.' };
    }
    const basePrefixes = this.config.commandPrefixes?.length
      ? this.config.commandPrefixes
      : ['#', '.', '!', '/'];
    const customPrefix = String(this.config.customCommandPrefix ?? '').replace(/\s+/g, '').trim();
    const prefixes = Array.from(
      new Set(customPrefix ? [...basePrefixes, customPrefix] : basePrefixes)
    ).sort((a, b) => b.length - a.length);
    const triggerMode = this.config.commandTriggerMode ?? 'PREFIX_OPTIONAL';
    const caseInsensitive = this.config.commandCaseInsensitive !== false;
    const trimmedCompare = caseInsensitive ? trimmed.toLowerCase() : trimmed;
    const matchedPrefix = prefixes.find((p) =>
      trimmedCompare.startsWith(caseInsensitive ? p.toLowerCase() : p)
    );
    let cmdName = '';
    let argsText = '';
    if (matchedPrefix) {
      const withoutPrefix = trimmed.slice(matchedPrefix.length).trim();
      const spaceIdx = withoutPrefix.search(/\s/);
      const rawCmd = spaceIdx === -1 ? withoutPrefix : withoutPrefix.slice(0, spaceIdx);
      cmdName = caseInsensitive ? rawCmd.toLowerCase() : rawCmd;
      argsText = spaceIdx !== -1 ? withoutPrefix.slice(spaceIdx + 1).trim() : '';
    } else if (triggerMode === 'PREFIX_OPTIONAL') {
      const spaceIdx = trimmed.search(/\s/);
      const rawCmd = spaceIdx === -1 ? trimmed : trimmed.slice(0, spaceIdx);
      if (rawCmd.length >= 2 && (caseInsensitive || rawCmd === rawCmd.toLowerCase())) {
        const cand = caseInsensitive ? rawCmd.toLowerCase() : rawCmd;
        if (
          ['menu', 'help', 'bantuan', 'lang', 'bahasa', 'listkontak', 'contacts', 'poststory', 'sticker', 'stiker', 'jadwal', 'schedule'].includes(
            cand
          )
        ) {
          cmdName = cand;
          argsText = spaceIdx !== -1 ? trimmed.slice(spaceIdx + 1).trim() : '';
        }
      }
    }

    if (cmdName === 'menu' || cmdName === 'help' || cmdName === 'bantuan') {
      const menuText =
        this.config.language === 'id'
          ? [
              '=== MENU WA AGENT (PREVIEW) ===',
              `1. Auto Read Status: ${this.config.autoReadStatus ? 'ON' : 'OFF'}`,
              `2. Auto Like Status: ${this.config.autoLikeStatus ? 'ON' : 'OFF'} (${this.config.emojis.join(' ')})`,
              `3. Download Media Status: ${this.config.downloadMediaStatus ? 'ON' : 'OFF'}`,
              `4. Sensor Nomor: ${this.config.sensorNomor ? 'ON' : 'OFF'}`,
              `5. Anti-Telpon: ${this.config.antiTelpon ? 'ON' : 'OFF'}`,
              `6. Auto Kick Story Grup: ${this.config.autoKickStory ? 'ON' : 'OFF'}`,
              `7. View Once: ${this.config.viewOnce ? 'ON' : 'OFF'}`,
              `8. Bahasa (#lang id/en): ${this.config.language.toUpperCase()}`,
              'Perintah: #menu | menu | help | bantuan | #lang id | #lang en | #poststory | #listkontak [nama/nomor]',
            ].join('\n')
          : [
              '=== WA AGENT MENU (PREVIEW) ===',
              `1. Auto Read Status: ${this.config.autoReadStatus ? 'ON' : 'OFF'}`,
              `2. Auto Like Status: ${this.config.autoLikeStatus ? 'ON' : 'OFF'} (${this.config.emojis.join(' ')})`,
              `3. Download Media Status: ${this.config.downloadMediaStatus ? 'ON' : 'OFF'}`,
              `4. Number Masking: ${this.config.sensorNomor ? 'ON' : 'OFF'}`,
              `5. Anti-Call: ${this.config.antiTelpon ? 'ON' : 'OFF'}`,
              `6. Auto Kick Group Story: ${this.config.autoKickStory ? 'ON' : 'OFF'}`,
              `7. View Once: ${this.config.viewOnce ? 'ON' : 'OFF'}`,
              `8. Language (#lang id/en): ${this.config.language.toUpperCase()}`,
              'Commands: #menu | menu | help | bantuan | #lang id | #lang en | #poststory | #listkontak [name/number]',
            ].join('\n');
      this.pushLog('INFO', 'COMMAND', `[MOCK] Command dieksekusi: ${trimmed}`);
      return { ok: true, command: trimmed, output: menuText };
    }

    if (cmdName === 'lang' || cmdName === 'bahasa') {
      const arg = argsText.toLowerCase();
      if (arg === 'id' || arg === 'en') {
        await this.updateBotConfig({ language: arg });
        const msg =
          arg === 'id'
            ? 'Bahasa bot diubah ke Indonesia (id).'
            : 'Bot language switched to English (en).';
        this.pushLog('INFO', 'COMMAND', `[MOCK] ${trimmed} -> ${msg}`);
        return { ok: true, command: trimmed, output: msg };
      }
      return { ok: false, command: trimmed, output: 'Usage: #lang id | #lang en' };
    }

    if (cmdName === 'listkontak' || cmdName === 'contacts') {
      const query = argsText.toLowerCase();
      const matched = query
        ? this.contacts.filter(
            (c) =>
              c.name.toLowerCase().includes(query) ||
              c.phoneNumber.includes(query) ||
              (c.notify && c.notify.toLowerCase().includes(query))
          )
        : this.contacts;
      const lines =
        matched.length === 0
          ? ['Tidak ada kontak yang cocok.']
          : [
              `Total kontak tersinkron: ${this.contacts.length} (cocok: ${matched.length})`,
              ...matched.map(
                (c, i) =>
                  `${i + 1}. ${c.name} (${formatPhoneWithSensor(c.phoneNumber, this.config.sensorNomor)})`
              ),
            ];
      this.pushLog('INFO', 'COMMAND', `[MOCK] Command ${trimmed} -> ${matched.length} hasil.`);
      return { ok: true, command: trimmed, output: lines.join('\n') };
    }

    if (cmdName === 'poststory') {
      const [textPart, targetsPart] = argsText.split('|').map((s) => s.trim());
      const targets = targetsPart
        ? targetsPart
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean)
        : [];
      const res = await this.postStory({
        type: 'TEXT',
        text: textPart || 'Status dari perintah #poststory',
        targetNumbers: targets,
      });
      return { ok: true, command: trimmed, output: res.message };
    }

    if (cmdName === 'sticker' || cmdName === 'stiker') {
      this.pushLog('INFO', 'COMMAND', `[MOCK] Command dieksekusi: ${trimmed}`);
      return {
        ok: true,
        command: trimmed,
        output:
          this.config.language === 'id'
            ? '🎨 Sticker Maker (#s / sticker / stiker): kirim atau balas foto/video/GIF dengan caption *sticker* di WhatsApp untuk mengubahnya menjadi stiker.'
            : '🎨 Sticker Maker (#s / sticker): send or reply to an image/video/GIF with caption *sticker* on WhatsApp.',
      };
    }

    if (cmdName === 'jadwal' || cmdName === 'schedule') {
      this.pushLog('INFO', 'COMMAND', `[MOCK] Command dieksekusi: ${trimmed}`);
      return {
        ok: true,
        command: trimmed,
        output:
          this.config.language === 'id'
            ? '🗓️ Smart Scheduler (#jadwal / jadwal): gunakan *#jadwal 20:00 628xxx Pesan* atau kelola di menu Personal Tools → Message Scheduler.'
            : '🗓️ Smart Scheduler (#jadwal / schedule): use *#jadwal 20:00 628xxx Message* or manage in Personal Tools → Message Scheduler.',
      };
    }

    this.pushLog('WARN', 'COMMAND', `[MOCK] Perintah tidak dikenal: ${trimmed}`);
    return {
      ok: false,
      command: trimmed,
      output:
        this.config.language === 'id'
          ? `Perintah "${trimmed}" tidak dikenal. Gunakan #menu, #lang id/en, #listkontak, atau #poststory.`
          : `Unknown command "${trimmed}". Try #menu, #lang id/en, #listkontak, or #poststory.`,
    };
  }

  async getCapturedMedia(): Promise<CapturedStatusMedia[]> {
    return [...this.capturedMedia];
  }

  getCapturedMediaPage = async (
    query: PaginatedMediaQuery = {},
    signal?: AbortSignal
  ): Promise<PaginatedMediaResponse> => {
    if (signal?.aborted) {
      const err = new Error('Request aborted');
      err.name = 'AbortError';
      throw err;
    }
    return paginateAndFilterMedia(this.capturedMedia, query);
  };

  // --- Explicit Mock Preview Simulators (clearly labeled as Mock Events) ---

  simulateMockHandshake(phoneInput = '6281234567890', displayName = 'Mock Preview Device'): void {
    const normalized = normalizePhoneNumberInput(phoneInput) || '6281234567890';
    this.emitQr(null);
    this.emitStatus('CONNECTED', {
      sessionExists: true,
      connectedPhone: normalized,
      connectedName: displayName,
      connectedJid: `${normalized}@s.whatsapp.net`,
      lastPairingCode: null,
      lastError: null,
    });
    this.pushLog(
      'SUCCESS',
      'CONNECTION',
      `[MOCK SIMULATOR] Status diubah ke CONNECTED (${formatPhoneWithSensor(normalized, this.config.sensorNomor)}). Ini hanya simulasi UI, bukan WhatsApp nyata.`
    );
  }

  simulateMockIncomingStory(): void {
    const contact = this.contacts[Math.floor(Math.random() * this.contacts.length)];
    const phoneDisplay = formatPhoneWithSensor(contact.phoneNumber, this.config.sensorNomor);
    const inBlacklist = this.config.blackList.some(
      (b) => normalizePhoneNumberInput(b) === contact.phoneNumber
    );
    const whitelistActive = this.config.whiteList.length > 0;
    const inWhitelist = this.config.whiteList.some(
      (w) => normalizePhoneNumberInput(w) === contact.phoneNumber
    );

    if (inBlacklist) {
      this.pushLog(
        'INFO',
        'STORY',
        `[MOCK] Story dari ${contact.name} (${phoneDisplay}) diabaikan karena masuk Blacklist.`
      );
      return;
    }
    if (whitelistActive && !inWhitelist) {
      this.pushLog(
        'INFO',
        'STORY',
        `[MOCK] Story dari ${contact.name} (${phoneDisplay}) diabaikan karena tidak ada di Whitelist.`
      );
      return;
    }
    if (!this.config.autoReadStatus) {
      this.pushLog(
        'INFO',
        'STORY',
        `[MOCK] Story dari ${contact.name} (${phoneDisplay}) terdeteksi, Auto Read Status sedang OFF.`
      );
      return;
    }

    const nextStats = { ...this.info.stats, storiesRead: this.info.stats.storiesRead + 1 };
    let extra = '';

    if (this.config.autoLikeStatus && this.config.emojis.length > 0) {
      const emoji =
        this.config.emojis[Math.floor(Math.random() * this.config.emojis.length)] ?? '❤️';
      nextStats.storiesLiked += 1;
      extra += ` · Like ${emoji}`;
    }

    if (this.config.downloadMediaStatus) {
      nextStats.mediaDownloaded += 1;
      const item: CapturedStatusMedia = {
        id: `media_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        senderJid: contact.jid,
        senderName: contact.name,
        kind: 'IMAGE',
        source: 'STATUS_STORY',
        fileName: `story_${contact.phoneNumber.slice(-4)}_${Date.now().toString().slice(-5)}.jpg`,
        mimeType: 'image/jpeg',
        sizeLabel: '248 KB',
        caption: `Simulasi media status dari ${contact.name}`,
        capturedAtMs: Date.now(),
        localRelativePath: `downloads/status/${contact.phoneNumber}/story.jpg`,
      };
      this.capturedMedia = [item, ...this.capturedMedia].slice(0, 50);
      extra += ` · Media diunduh (${item.fileName})`;
    }

    this.emitStatus(this.info.connectionState, { stats: nextStats });
    this.pushLog(
      'SUCCESS',
      'STORY',
      `[MOCK] Auto Read Status: ${contact.name} (${phoneDisplay})${extra}.`
    );
  }

  simulateMockIncomingCall(): void {
    const contact = this.contacts[0];
    const phoneDisplay = formatPhoneWithSensor(contact.phoneNumber, this.config.sensorNomor);
    if (!this.config.antiTelpon) {
      this.pushLog(
        'INFO',
        'CALL',
        `[MOCK] Panggilan masuk dari ${phoneDisplay} terdeteksi (Anti-Telpon OFF).`
      );
      return;
    }
    const nextStats = { ...this.info.stats, callsRejected: this.info.stats.callsRejected + 1 };
    this.emitStatus(this.info.connectionState, { stats: nextStats });
    this.pushLog(
      'WARN',
      'CALL',
      `[MOCK] Anti-Telpon aktif: panggilan masuk dari ${phoneDisplay} ditolak otomatis.`
    );
  }

  simulateMockGroupStoryTag(): void {
    const contact = this.contacts[2];
    const phoneDisplay = formatPhoneWithSensor(contact.phoneNumber, this.config.sensorNomor);
    if (!this.config.autoKickStory) {
      this.pushLog(
        'INFO',
        'GROUP',
        `[MOCK] Tag grup di story oleh ${phoneDisplay} terdeteksi (Auto Kick Story Grup OFF).`
      );
      return;
    }
    const nextStats = { ...this.info.stats, groupKicks: this.info.stats.groupKicks + 1 };
    this.emitStatus(this.info.connectionState, { stats: nextStats });
    this.pushLog(
      'WARN',
      'GROUP',
      `[MOCK] Auto Kick Story Grup: ${contact.name} (${phoneDisplay}) ditandai untuk dikeluarkan karena tag grup di story.`
    );
  }

  simulateMockViewOnce(): void {
    const contact = this.contacts[1];
    const phoneDisplay = formatPhoneWithSensor(contact.phoneNumber, this.config.sensorNomor);
    if (!this.config.viewOnce) {
      this.pushLog(
        'INFO',
        'VIEW_ONCE',
        `[MOCK] Pesan View Once dari ${phoneDisplay} diterima (fitur View Once OFF).`
      );
      return;
    }
    const nextStats = {
      ...this.info.stats,
      viewOnceCaptured: this.info.stats.viewOnceCaptured + 1,
    };
    const item: CapturedStatusMedia = {
      id: `vo_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      senderJid: contact.jid,
      senderName: contact.name,
      kind: 'VIDEO',
      source: 'VIEW_ONCE',
      fileName: `viewonce_${contact.phoneNumber.slice(-4)}_${Date.now().toString().slice(-5)}.mp4`,
      mimeType: 'video/mp4',
      sizeLabel: '1.1 MB',
      caption: `Simulasi View Once dari ${contact.name}`,
      capturedAtMs: Date.now(),
      localRelativePath: `downloads/viewonce/${contact.phoneNumber}/media.mp4`,
    };
    this.capturedMedia = [item, ...this.capturedMedia].slice(0, 50);
    this.emitStatus(this.info.connectionState, { stats: nextStats });
    this.pushLog(
      'SUCCESS',
      'VIEW_ONCE',
      `[MOCK] View Once diekstrak dari ${contact.name} (${phoneDisplay}): ${item.fileName}.`
    );
  }
}

declare global {
  interface Window {
    AndroidBotBridge?: Partial<BotRuntimeBridge>;
  }
}

/**
 * Checks for an injected Android native WebView bridge (`window.AndroidBotBridge`),
 * otherwise connects to the real Node.js + Baileys 7.0.2 backend via `/api/bot/*` and `/ws/bot`.
 * Explicit `?mock=1` activates MockAutoReadStoryBridge for isolated UI testing.
 */
export function createBotRuntimeBridge(): {
  bridge: BotRuntimeBridge;
  isMock: boolean;
  mockController: MockAutoReadStoryBridge | null;
} {
  if (
    typeof window !== 'undefined' &&
    window.AndroidBotBridge &&
    typeof window.AndroidBotBridge.startBot === 'function' &&
    typeof window.AndroidBotBridge.stopBot === 'function' &&
    typeof window.AndroidBotBridge.getBotInfo === 'function'
  ) {
    return {
      bridge: window.AndroidBotBridge as BotRuntimeBridge,
      isMock: false,
      mockController: null,
    };
  }

  const wantsMock =
    typeof window === 'undefined' ||
    new URLSearchParams(window.location.search).get('mock') === '1';

  if (!wantsMock) {
    return {
      bridge: new WebBackendBotBridge(),
      isMock: false,
      mockController: null,
    };
  }

  const mock = new MockAutoReadStoryBridge('id');
  return {
    bridge: mock,
    isMock: true,
    mockController: mock,
  };
}
