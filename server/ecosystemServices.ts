import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { WASocket } from '@whiskeysockets/baileys';
import {
  DEFAULT_GEMINI_TEXT_MODEL,
  generateGeminiContextualText,
  isGeminiApiKeyConfigured,
} from './geminiClient.ts';
import { resolveSafeSubpath, sanitizeForwardTargetJid, type ConfigManager } from './configManager.ts';
import {
  areSameGroupIdentity,
  canonicalizeGroupParticipantId,
  deduplicateGroupIdentities,
  isGroupTransportJid,
  normalizeIncomingGroupEventKey,
  resolveGroupMetadataSafe,
  toBaileysGroupJid,
} from './groupIdentity.ts';
import { maskPhoneNumber, normalizePhoneDigits, type StructuredBotLogger } from './logger.ts';
import { detectMediaBinaries, validateSafeExternalUrl } from './mediaEngine.ts';
import { getHostCapabilities, isAndroidEmbeddedRuntime } from './nativeCommandRunner.ts';
import type {
  AnalyticsSnapshot,
  AutoReadStoryConfig,
  BackupRecord,
  BotActivityStats,
  BroadcastJob,
  ConfigProfile,
  ContactMonitorEntry,
  GroupProtectionSettings,
  GroupWarningRecord,
  KeywordAlertRule,
  MessageTemplateItem,
  PriorityContactEntry,
  SecurityAuditLog,
  SystemMonitorSnapshot,
  WebhookDeliveryLog,
  WebhookEndpoint,
} from './types.ts';

function generateId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

function formatBytes(byteLength: number): string {
  if (byteLength < 1024) return `${byteLength} B`;
  if (byteLength < 1024 * 1024) return `${(byteLength / 1024).toFixed(1)} KB`;
  return `${(byteLength / (1024 * 1024)).toFixed(2)} MB`;
}

export async function validateSafeWebhookUrl(rawUrl: string): Promise<URL> {
  return validateSafeExternalUrl(rawUrl, 'Webhook');
}

function getDirectorySizeBytes(dirPath: string): number {
  if (!fs.existsSync(dirPath)) return 0;
  let total = 0;
  const entries = fs.readdirSync(dirPath, { withFileTypes: true });
  for (const entry of entries) {
    const full = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      total += getDirectorySizeBytes(full);
    } else if (entry.isFile()) {
      try {
        total += fs.statSync(full).size;
      } catch {
        // Ignore transient temp files
      }
    }
  }
  return total;
}

export class PriorityDirectory {
  private readonly filePath: string;
  private readonly configManager: ConfigManager;
  private entries: PriorityContactEntry[] = [];

  constructor(storageRootDir: string, configManager: ConfigManager) {
    const resolvedRoot = path.resolve(storageRootDir);
    fs.mkdirSync(resolvedRoot, { recursive: true });
    this.filePath = resolveSafeSubpath(resolvedRoot, 'priority.json');
    this.configManager = configManager;
    this.load();
    this.syncFromConfig();
  }

  private load(): void {
    if (!fs.existsSync(this.filePath)) {
      this.save();
      return;
    }
    try {
      const parsed = JSON.parse(fs.readFileSync(this.filePath, 'utf8')) as PriorityContactEntry[];
      if (Array.isArray(parsed)) {
        this.entries = parsed;
      }
    } catch {
      this.entries = [];
    }
  }

  private save(): void {
    const tmp = `${this.filePath}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(this.entries, null, 2), 'utf8');
    fs.renameSync(tmp, this.filePath);
  }

  syncFromConfig(): void {
    const cfgNums = (this.configManager.get().priorityNumbers ?? [])
      .map((n) => normalizePhoneDigits(n))
      .filter((n) => n.length >= 6);

    const existingMap = new Map(this.entries.map((e) => [e.phoneNumber, e]));
    let changed = false;

    for (const num of cfgNums) {
      if (!existingMap.has(num)) {
        existingMap.set(num, {
          phoneNumber: num,
          alias: '',
          enabled: true,
          forwardPersonalChat: true,
          forwardStory: true,
          forwardAntiDelete: true,
          forwardAntiEdit: true,
          mediaOnly: false,
          updatedAtMs: Date.now(),
        });
        changed = true;
      }
    }

    // Drop entries removed from config if they are disabled or not in cfgNums
    const next = Array.from(existingMap.values()).filter((e) => cfgNums.includes(e.phoneNumber) || !e.enabled);
    if (changed || next.length !== this.entries.length) {
      this.entries = next;
      this.save();
    }
  }

  private pushActiveNumbersToConfig(): void {
    const activeNums = this.entries.filter((e) => e.enabled).map((e) => e.phoneNumber);
    this.configManager.update({ priorityNumbers: activeNums });
  }

  list(): PriorityContactEntry[] {
    this.syncFromConfig();
    return this.entries.map((e) => ({ ...e }));
  }

  getEntry(digits: string): PriorityContactEntry | undefined {
    const clean = normalizePhoneDigits(digits);
    return this.entries.find((e) => e.phoneNumber === clean);
  }

  upsert(input: Partial<PriorityContactEntry> & { phoneNumber: string }): PriorityContactEntry[] {
    const digits = normalizePhoneDigits(input.phoneNumber);
    if (digits.length < 6) {
      throw new Error('Nomor prioritas tidak valid (minimal 6 digit).');
    }
    const existing = this.entries.find((e) => e.phoneNumber === digits);
    const nextEntry: PriorityContactEntry = {
      phoneNumber: digits,
      alias: String(input.alias ?? existing?.alias ?? '').trim(),
      enabled: input.enabled ?? existing?.enabled ?? true,
      forwardPersonalChat: input.forwardPersonalChat ?? existing?.forwardPersonalChat ?? true,
      forwardStory: input.forwardStory ?? existing?.forwardStory ?? true,
      forwardAntiDelete: input.forwardAntiDelete ?? existing?.forwardAntiDelete ?? true,
      forwardAntiEdit: input.forwardAntiEdit ?? existing?.forwardAntiEdit ?? true,
      mediaOnly: input.mediaOnly ?? existing?.mediaOnly ?? false,
      updatedAtMs: Date.now(),
    };
    this.entries = [nextEntry, ...this.entries.filter((e) => e.phoneNumber !== digits)];
    this.save();
    this.pushActiveNumbersToConfig();
    return this.list();
  }

  remove(phoneNumber: string): PriorityContactEntry[] {
    const digits = normalizePhoneDigits(phoneNumber);
    this.entries = this.entries.filter((e) => e.phoneNumber !== digits);
    this.save();
    this.pushActiveNumbersToConfig();
    return this.list();
  }

  replaceAll(entries: PriorityContactEntry[]): void {
    this.entries = entries.map((e) => ({
      ...e,
      phoneNumber: normalizePhoneDigits(e.phoneNumber),
    })).filter((e) => e.phoneNumber.length >= 6);
    this.save();
    this.pushActiveNumbersToConfig();
  }
}

export class KeywordAlertManager {
  private readonly filePath: string;
  private rules: KeywordAlertRule[] = [];

  constructor(storageRootDir: string) {
    const resolvedRoot = path.resolve(storageRootDir);
    fs.mkdirSync(resolvedRoot, { recursive: true });
    this.filePath = resolveSafeSubpath(resolvedRoot, 'alerts.json');
    this.load();
  }

  private load(): void {
    if (!fs.existsSync(this.filePath)) {
      this.save();
      return;
    }
    try {
      const parsed = JSON.parse(fs.readFileSync(this.filePath, 'utf8')) as KeywordAlertRule[];
      if (Array.isArray(parsed)) this.rules = parsed;
    } catch {
      this.rules = [];
    }
  }

  private save(): void {
    const tmp = `${this.filePath}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(this.rules, null, 2), 'utf8');
    fs.renameSync(tmp, this.filePath);
  }

  list(): KeywordAlertRule[] {
    return this.rules.map((r) => ({ ...r }));
  }

  upsert(input: {
    id?: string;
    keyword: string;
    caseSensitive?: boolean;
    targetScope?: 'ALL' | 'PERSONAL' | 'GROUP';
    enabled?: boolean;
  }): KeywordAlertRule[] {
    const keyword = String(input.keyword ?? '').trim();
    if (!keyword || keyword.length > 120) {
      throw new Error('Kata kunci alert wajib 1-120 karakter.');
    }
    const existing = input.id ? this.rules.find((r) => r.id === input.id) : undefined;
    const rule: KeywordAlertRule = {
      id: existing?.id ?? generateId('alr'),
      keyword,
      caseSensitive: Boolean(input.caseSensitive),
      targetScope:
        input.targetScope === 'PERSONAL' || input.targetScope === 'GROUP'
          ? input.targetScope
          : 'ALL',
      enabled: input.enabled !== false,
      hitCount: existing?.hitCount ?? 0,
      lastMatchedAtMs: existing?.lastMatchedAtMs ?? null,
    };
    this.rules = [rule, ...this.rules.filter((r) => r.id !== rule.id)];
    this.save();
    return this.list();
  }

  delete(id: string): KeywordAlertRule[] {
    this.rules = this.rules.filter((r) => r.id !== id);
    this.save();
    return this.list();
  }

  deleteByKeyword(keyword: string): KeywordAlertRule[] {
    const needle = keyword.trim().toLowerCase();
    this.rules = this.rules.filter((r) => r.keyword.toLowerCase() !== needle && r.id !== keyword.trim());
    this.save();
    return this.list();
  }

  replaceAll(next: KeywordAlertRule[]): void {
    this.rules = Array.isArray(next) ? next : [];
    this.save();
  }

  matchIncomingText(text: string, isGroup: boolean): KeywordAlertRule[] {
    const clean = text.trim();
    if (!clean) return [];
    const matched: KeywordAlertRule[] = [];
    for (const rule of this.rules) {
      if (!rule.enabled) continue;
      if (rule.targetScope === 'GROUP' && !isGroup) continue;
      if (rule.targetScope === 'PERSONAL' && isGroup) continue;
      const hay = rule.caseSensitive ? clean : clean.toLowerCase();
      const needle = rule.caseSensitive ? rule.keyword : rule.keyword.toLowerCase();
      if (hay.includes(needle)) {
        rule.hitCount += 1;
        rule.lastMatchedAtMs = Date.now();
        matched.push({ ...rule });
      }
    }
    if (matched.length > 0) this.save();
    return matched;
  }
}

export class ContactMonitorManager {
  private readonly filePath: string;
  private entries: ContactMonitorEntry[] = [];

  constructor(storageRootDir: string) {
    const resolvedRoot = path.resolve(storageRootDir);
    fs.mkdirSync(resolvedRoot, { recursive: true });
    this.filePath = resolveSafeSubpath(resolvedRoot, 'monitors.json');
    this.load();
  }

  private load(): void {
    if (!fs.existsSync(this.filePath)) {
      this.save();
      return;
    }
    try {
      const parsed = JSON.parse(fs.readFileSync(this.filePath, 'utf8')) as ContactMonitorEntry[];
      if (Array.isArray(parsed)) this.entries = parsed;
    } catch {
      this.entries = [];
    }
  }

  private save(): void {
    const tmp = `${this.filePath}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(this.entries, null, 2), 'utf8');
    fs.renameSync(tmp, this.filePath);
  }

  list(): ContactMonitorEntry[] {
    return this.entries.map((e) => ({ ...e }));
  }

  upsert(input: {
    phoneNumber: string;
    label?: string;
    trackPresence?: boolean;
    trackProfile?: boolean;
    enabled?: boolean;
  }): ContactMonitorEntry[] {
    const digits = normalizePhoneDigits(input.phoneNumber);
    if (digits.length < 6) {
      throw new Error('Nomor monitor kontak tidak valid.');
    }
    const existing = this.entries.find((e) => e.phoneNumber === digits);
    const entry: ContactMonitorEntry = {
      phoneNumber: digits,
      label: String(input.label ?? existing?.label ?? '').trim(),
      trackPresence: input.trackPresence ?? existing?.trackPresence ?? true,
      trackProfile: input.trackProfile ?? existing?.trackProfile ?? true,
      enabled: input.enabled ?? existing?.enabled ?? true,
      lastSeenAtMs: existing?.lastSeenAtMs ?? null,
      lastStatusNote: existing?.lastStatusNote ?? null,
    };
    this.entries = [entry, ...this.entries.filter((e) => e.phoneNumber !== digits)];
    this.save();
    return this.list();
  }

  remove(phoneNumber: string): ContactMonitorEntry[] {
    const digits = normalizePhoneDigits(phoneNumber);
    this.entries = this.entries.filter((e) => e.phoneNumber !== digits);
    this.save();
    return this.list();
  }

  recordPresence(jid: string, presenceState: string): ContactMonitorEntry | null {
    const digits = normalizePhoneDigits((jid.split('@')[0] ?? '').split(':')[0] ?? '');
    if (!digits) return null;
    const entry = this.entries.find((e) => e.enabled && e.trackPresence && e.phoneNumber === digits);
    if (!entry) return null;
    entry.lastSeenAtMs = Date.now();
    entry.lastStatusNote = `Presence: ${presenceState}`;
    this.save();
    return { ...entry };
  }

  replaceAll(entries: ContactMonitorEntry[]): void {
    this.entries = Array.isArray(entries) ? entries : [];
    this.save();
  }
}

const DEFAULT_GROUP_SETTINGS: GroupProtectionSettings = {
  antiSpam: false,
  antiFlood: false,
  maxMessagesPer10s: 6,
  antiLink: false,
  exemptGroupAdmins: true,
  antiMediaSpam: false,
  maxMediaPer30s: 4,
  quietModeEnabled: false,
  quietStartTime: '23:00',
  quietEndTime: '05:00',
  antiVirtex: false,
  maxMessageChars: 4000,
  maxCombiningChars: 120,
  antiBadWord: false,
  badWords: [],
  blockedDomains: [],
  autoWarnEnabled: false,
  maxWarnings: 3,
  autoKickOnMaxWarn: false,
  groupScheduleEnabled: false,
  groupOpenTime: '07:00',
  groupCloseTime: '22:00',
  groupScheduleTimezoneOffset: 420,
  scheduledGroupJids: [],
  welcomeEnabled: false,
  welcomeTemplate: 'Selamat datang {user} di grup {group}.',
  goodbyeEnabled: false,
  goodbyeTemplate: 'Sampai jumpa {user} dari {group}.',
};

function isInsideTimeWindow(
  nowMs: number,
  offsetMinutes: number,
  startHhMm: string,
  endHhMm: string
): boolean {
  const [sh, sm] = startHhMm.split(':').map(Number);
  const [eh, em] = endHhMm.split(':').map(Number);
  if (![sh, sm, eh, em].every(Number.isFinite)) return false;
  const startMin = sh * 60 + sm;
  const endMin = eh * 60 + em;
  if (startMin === endMin) return false;
  const local = new Date(nowMs + offsetMinutes * 60_000);
  const curMin = local.getUTCHours() * 60 + local.getUTCMinutes();
  if (startMin < endMin) {
    return curMin >= startMin && curMin < endMin;
  }
  // Overnight window (e.g., 23:00 - 05:00)
  return curMin >= startMin || curMin < endMin;
}

function countCombiningOrBidiChars(text: string): number {
  let count = 0;
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    if (
      (code >= 0x0300 && code <= 0x036f) ||
      (code >= 0x0483 && code <= 0x0489) ||
      (code >= 0x200b && code <= 0x200f) ||
      (code >= 0x202a && code <= 0x202e) ||
      (code >= 0x2060 && code <= 0x206f) ||
      (code >= 0xfe00 && code <= 0xfe0f)
    ) {
      count += 1;
    }
  }
  return count;
}

function sanitizeTimeHhMm(raw: unknown, fallback: string): string {
  const s = String(raw ?? '').trim();
  const m = /^(\d{1,2}):(\d{2})$/.exec(s);
  if (!m) return fallback;
  const hh = Number(m[1]);
  const mm = Number(m[2]);
  if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return fallback;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

function sanitizeStringList(raw: unknown, maxItems = 200, maxLen = 64): string[] {
  if (!Array.isArray(raw)) return [];
  return Array.from(
    new Set(
      raw
        .map((item) => String(item ?? '').trim().toLowerCase())
        .filter((s) => s.length > 0 && s.length <= maxLen)
    )
  ).slice(0, maxItems);
}

export interface GroupMessageInspectionResult {
  exemptedAdmin: boolean;
  isSpam: boolean;
  isMediaSpam: boolean;
  isQuietMode: boolean;
  hasLink: boolean;
  isVirtex: boolean;
  hasBadWord: boolean;
  matchedBadWord: string | null;
  hasBlockedDomain: boolean;
  matchedDomain: string | null;
  violated: boolean;
  reasons: string[];
  warningCount: number;
  maxWarnings: number;
  shouldWarn: boolean;
  shouldKick: boolean;
}

export class GroupManager {
  private readonly filePath: string;
  private readonly warningsPath: string;
  private readonly logger: StructuredBotLogger;
  private settings: GroupProtectionSettings = { ...DEFAULT_GROUP_SETTINGS };
  private readonly floodBuckets = new Map<string, number[]>();
  private readonly mediaSpamBuckets = new Map<string, number[]>();
  private warnings = new Map<string, GroupWarningRecord>();
  private lastScheduleActionKey: string | null = null;

  constructor(storageRootDir: string, logger: StructuredBotLogger) {
    const resolvedRoot = path.resolve(storageRootDir);
    fs.mkdirSync(resolvedRoot, { recursive: true });
    this.filePath = resolveSafeSubpath(resolvedRoot, 'group-settings.json');
    this.warningsPath = resolveSafeSubpath(resolvedRoot, 'group-warnings.json');
    this.logger = logger;
    this.load();
  }

  private load(): void {
    if (!fs.existsSync(this.filePath)) {
      this.save();
    } else {
      try {
        const parsed = JSON.parse(fs.readFileSync(this.filePath, 'utf8')) as Partial<GroupProtectionSettings>;
        this.settings = {
          ...DEFAULT_GROUP_SETTINGS,
          ...parsed,
          badWords: sanitizeStringList(parsed.badWords ?? []),
          blockedDomains: sanitizeStringList(parsed.blockedDomains ?? []),
          scheduledGroupJids: Array.isArray(parsed.scheduledGroupJids)
            ? deduplicateGroupIdentities(parsed.scheduledGroupJids.map((j) => String(j)))
                .map((id) => toBaileysGroupJid(id)!)
                .slice(0, 50)
            : [],
        };
      } catch {
        this.settings = { ...DEFAULT_GROUP_SETTINGS };
      }
    }

    if (fs.existsSync(this.warningsPath)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(this.warningsPath, 'utf8')) as GroupWarningRecord[];
        if (Array.isArray(parsed)) {
          const migrated = new Map<string, GroupWarningRecord>();
          let changed = false;
          for (const w of parsed.slice(0, 500)) {
            if (!w || !w.groupJid) continue;
            const normGroupKey = normalizeIncomingGroupEventKey(w.groupJid) || String(w.groupJid).trim();
            const normParticipant = canonicalizeGroupParticipantId(w.participantJid) || String(w.participantJid || '').trim();
            const canonKey = `${normGroupKey}:${normParticipant}`;
            const boundaryJid = toBaileysGroupJid(w.groupJid) || String(w.groupJid).trim();
            if (canonKey !== w.key || boundaryJid !== w.groupJid || normParticipant !== w.participantJid) {
              changed = true;
            }
            const existing = migrated.get(canonKey);
            if (existing) {
              changed = true;
              existing.count += Number(w.count || 0);
              if (w.updatedAtMs > existing.updatedAtMs) {
                existing.updatedAtMs = w.updatedAtMs;
                existing.lastReason = w.lastReason;
              }
            } else {
              migrated.set(canonKey, {
                ...w,
                key: canonKey,
                groupJid: boundaryJid,
                participantJid: normParticipant,
              });
            }
          }
          this.warnings = migrated;
          if (changed) this.saveWarnings();
        }
      } catch {
        this.warnings = new Map();
      }
    }
  }

  private save(): void {
    const tmp = `${this.filePath}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(this.settings, null, 2), 'utf8');
    fs.renameSync(tmp, this.filePath);
  }

  private saveWarnings(): void {
    const tmp = `${this.warningsPath}.tmp`;
    fs.writeFileSync(
      tmp,
      JSON.stringify(Array.from(this.warnings.values()).slice(0, 500), null, 2),
      'utf8'
    );
    fs.renameSync(tmp, this.warningsPath);
  }

  getSettings(): GroupProtectionSettings {
    return {
      ...this.settings,
      badWords: [...(this.settings.badWords ?? [])],
      blockedDomains: [...(this.settings.blockedDomains ?? [])],
      scheduledGroupJids: [...(this.settings.scheduledGroupJids ?? [])],
    };
  }

  updateSettings(patch: Partial<GroupProtectionSettings>): GroupProtectionSettings {
    this.settings = {
      ...this.settings,
      ...patch,
      maxMessagesPer10s: Math.max(
        3,
        Math.min(30, Math.floor(Number(patch.maxMessagesPer10s ?? this.settings.maxMessagesPer10s)))
      ),
      exemptGroupAdmins:
        patch.exemptGroupAdmins !== undefined
          ? Boolean(patch.exemptGroupAdmins)
          : this.settings.exemptGroupAdmins !== false,
      antiMediaSpam:
        patch.antiMediaSpam !== undefined
          ? Boolean(patch.antiMediaSpam)
          : Boolean(this.settings.antiMediaSpam),
      maxMediaPer30s: Math.max(
        2,
        Math.min(20, Math.floor(Number(patch.maxMediaPer30s ?? this.settings.maxMediaPer30s ?? 4)))
      ),
      quietModeEnabled:
        patch.quietModeEnabled !== undefined
          ? Boolean(patch.quietModeEnabled)
          : Boolean(this.settings.quietModeEnabled),
      quietStartTime: sanitizeTimeHhMm(patch.quietStartTime, this.settings.quietStartTime ?? '23:00'),
      quietEndTime: sanitizeTimeHhMm(patch.quietEndTime, this.settings.quietEndTime ?? '05:00'),
      maxMessageChars: Math.max(
        500,
        Math.min(20_000, Math.floor(Number(patch.maxMessageChars ?? this.settings.maxMessageChars ?? 4000)))
      ),
      maxCombiningChars: Math.max(
        20,
        Math.min(1000, Math.floor(Number(patch.maxCombiningChars ?? this.settings.maxCombiningChars ?? 120)))
      ),
      maxWarnings: Math.max(
        1,
        Math.min(10, Math.floor(Number(patch.maxWarnings ?? this.settings.maxWarnings ?? 3)))
      ),
      badWords:
        patch.badWords !== undefined
          ? sanitizeStringList(patch.badWords, 200, 64)
          : this.settings.badWords ?? [],
      blockedDomains:
        patch.blockedDomains !== undefined
          ? sanitizeStringList(patch.blockedDomains, 200, 120)
          : this.settings.blockedDomains ?? [],
      groupOpenTime: sanitizeTimeHhMm(patch.groupOpenTime, this.settings.groupOpenTime ?? '07:00'),
      groupCloseTime: sanitizeTimeHhMm(patch.groupCloseTime, this.settings.groupCloseTime ?? '22:00'),
      groupScheduleTimezoneOffset: Math.max(
        -720,
        Math.min(
          840,
          Math.floor(
            Number(patch.groupScheduleTimezoneOffset ?? this.settings.groupScheduleTimezoneOffset ?? 420)
          )
        )
      ),
      scheduledGroupJids:
        patch.scheduledGroupJids !== undefined
          ? deduplicateGroupIdentities(
              (Array.isArray(patch.scheduledGroupJids) ? patch.scheduledGroupJids : []).map((j) =>
                String(j)
              )
            )
              .map((id) => toBaileysGroupJid(id)!)
              .slice(0, 50)
          : this.settings.scheduledGroupJids ?? [],
    };
    this.save();
    this.logger.push(
      'INFO',
      'GROUP',
      `Pengaturan Group Manager diperbarui (antiSpam=${String(this.settings.antiSpam)}, antiLink=${String(this.settings.antiLink)}, antiVirtex=${String(Boolean(this.settings.antiVirtex))}, antiBadWord=${String(Boolean(this.settings.antiBadWord))}, autoWarn=${String(Boolean(this.settings.autoWarnEnabled))}).`
    );
    return this.getSettings();
  }

  listWarnings(groupJid?: string): GroupWarningRecord[] {
    const all = Array.from(this.warnings.values());
    const filtered = groupJid
      ? all.filter((w) => areSameGroupIdentity(w.groupJid, groupJid))
      : all;
    return filtered.sort((a, b) => b.updatedAtMs - a.updatedAtMs).map((w) => ({ ...w }));
  }

  resetWarning(groupJid: string, participantJid?: string): { cleared: number } {
    if (participantJid) {
      const groupKey = normalizeIncomingGroupEventKey(groupJid) || String(groupJid).trim();
      const participantKey = canonicalizeGroupParticipantId(participantJid) || String(participantJid).trim();
      const key = `${groupKey}:${participantKey}`;
      let existed = this.warnings.delete(key);
      if (!existed) {
        const fallbackKey = `${groupJid}:${participantJid}`;
        existed = this.warnings.delete(fallbackKey);
      }
      if (existed) this.saveWarnings();
      return { cleared: existed ? 1 : 0 };
    }
    let cleared = 0;
    for (const [key, rec] of this.warnings.entries()) {
      if (!groupJid || areSameGroupIdentity(rec.groupJid, groupJid) || rec.groupJid === groupJid) {
        this.warnings.delete(key);
        cleared += 1;
      }
    }
    if (cleared > 0) this.saveWarnings();
    return { cleared };
  }

  inspectGroupMessage(
    groupJid: string,
    participantJid: string,
    text: string,
    opts?: { isMedia?: boolean; isAdmin?: boolean; nowMs?: number }
  ): GroupMessageInspectionResult {
    const now = Number.isFinite(opts?.nowMs) ? Number(opts?.nowMs) : Date.now();
    const maxWarnings = Math.max(1, this.settings.maxWarnings ?? 3);

    if (opts?.isAdmin && this.settings.exemptGroupAdmins !== false) {
      return {
        exemptedAdmin: true,
        isSpam: false,
        isMediaSpam: false,
        isQuietMode: false,
        hasLink: false,
        isVirtex: false,
        hasBadWord: false,
        matchedBadWord: null,
        hasBlockedDomain: false,
        matchedDomain: null,
        violated: false,
        reasons: [],
        warningCount: 0,
        maxWarnings,
        shouldWarn: false,
        shouldKick: false,
      };
    }

    const reasons: string[] = [];

    const groupKey = normalizeIncomingGroupEventKey(groupJid) || String(groupJid).trim();
    const participantKey = canonicalizeGroupParticipantId(participantJid) || String(participantJid).trim();
    const bucketKey = `${groupKey}:${participantKey}`;
    const boundaryGroupJid = toBaileysGroupJid(groupJid) || (isGroupTransportJid(groupJid) ? groupJid : groupKey);

    let isSpam = false;
    if (this.settings.antiSpam || this.settings.antiFlood) {
      const list = (this.floodBuckets.get(bucketKey) ?? []).filter((ts) => now - ts < 10_000);
      list.push(now);
      this.floodBuckets.set(bucketKey, list);
      if (list.length > this.settings.maxMessagesPer10s) {
        isSpam = true;
        reasons.push('ANTI-SPAM');
      }
    }

    let isMediaSpam = false;
    if (opts?.isMedia && this.settings.antiMediaSpam) {
      const list = (this.mediaSpamBuckets.get(bucketKey) ?? []).filter((ts) => now - ts < 30_000);
      list.push(now);
      this.mediaSpamBuckets.set(bucketKey, list);
      const maxMedia = Math.max(2, this.settings.maxMediaPer30s ?? 4);
      if (list.length > maxMedia) {
        isMediaSpam = true;
        reasons.push('ANTI-MEDIA-SPAM');
      }
    }

    const isQuietMode =
      Boolean(this.settings.quietModeEnabled) &&
      isInsideTimeWindow(
        now,
        this.settings.groupScheduleTimezoneOffset ?? 420,
        this.settings.quietStartTime ?? '23:00',
        this.settings.quietEndTime ?? '05:00'
      );
    if (isQuietMode) reasons.push('QUIET-MODE');

    const hasLink =
      this.settings.antiLink &&
      /(https?:\/\/|chat\.whatsapp\.com\/|wa\.me\/)/i.test(text);
    if (hasLink) reasons.push('ANTI-LINK');

    const maxChars = this.settings.maxMessageChars ?? 4000;
    const maxCombining = this.settings.maxCombiningChars ?? 120;
    const isVirtex =
      Boolean(this.settings.antiVirtex) &&
      (text.length > maxChars || countCombiningOrBidiChars(text) > maxCombining);
    if (isVirtex) reasons.push('ANTI-VIRTEX');

    const lower = text.toLowerCase();
    let matchedBadWord: string | null = null;
    if (this.settings.antiBadWord && (this.settings.badWords?.length ?? 0) > 0) {
      for (const word of this.settings.badWords ?? []) {
        if (word && lower.includes(word)) {
          matchedBadWord = word;
          break;
        }
      }
    }
    const hasBadWord = matchedBadWord !== null;
    if (hasBadWord) reasons.push('KATA-KASAR');

    let matchedDomain: string | null = null;
    if ((this.settings.blockedDomains?.length ?? 0) > 0) {
      for (const dom of this.settings.blockedDomains ?? []) {
        if (dom && lower.includes(dom)) {
          matchedDomain = dom;
          break;
        }
      }
    }
    const hasBlockedDomain = matchedDomain !== null;
    if (hasBlockedDomain) reasons.push('DOMAIN-TERLARANG');

    const violated = reasons.length > 0;
    let warningCount = 0;
    let shouldWarn = false;
    let shouldKick = false;

    if (violated && this.settings.autoWarnEnabled && participantKey) {
      const prev = this.warnings.get(bucketKey);
      warningCount = (prev?.count ?? 0) + 1;
      this.warnings.set(bucketKey, {
        key: bucketKey,
        groupJid: boundaryGroupJid,
        participantJid: participantKey,
        count: warningCount,
        lastReason: reasons.join(', '),
        updatedAtMs: now,
      });
      this.saveWarnings();
      shouldWarn = true;
      if (Boolean(this.settings.autoKickOnMaxWarn) && warningCount >= maxWarnings) {
        shouldKick = true;
      }
    }

    return {
      exemptedAdmin: false,
      isSpam,
      isMediaSpam,
      isQuietMode,
      hasLink,
      isVirtex,
      hasBadWord,
      matchedBadWord,
      hasBlockedDomain,
      matchedDomain,
      violated,
      reasons,
      warningCount,
      maxWarnings,
      shouldWarn,
      shouldKick,
    };
  }

  evaluateGroupScheduleTransition(nowMs: number = Date.now()): {
    action: 'open' | 'close';
    groupJids: string[];
    hhmm: string;
  } | null {
    if (!this.settings.groupScheduleEnabled) return null;
    const groupJids = this.settings.scheduledGroupJids ?? [];
    if (groupJids.length === 0) return null;

    const offset = this.settings.groupScheduleTimezoneOffset ?? 420;
    const shifted = new Date(nowMs + offset * 60_000);
    const ymd = shifted.toISOString().slice(0, 10);
    const hhmm = `${String(shifted.getUTCHours()).padStart(2, '0')}:${String(
      shifted.getUTCMinutes()
    ).padStart(2, '0')}`;

    const openTime = this.settings.groupOpenTime ?? '07:00';
    const closeTime = this.settings.groupCloseTime ?? '22:00';
    let action: 'open' | 'close' | null = null;
    if (hhmm === openTime) action = 'open';
    else if (hhmm === closeTime) action = 'close';
    if (!action) return null;

    const dedupeKey = `${ymd}:${hhmm}:${action}`;
    if (this.lastScheduleActionKey === dedupeKey) return null;
    this.lastScheduleActionKey = dedupeKey;
    return { action, groupJids: [...groupJids], hhmm };
  }

  async handleParticipantsUpdate(
    sock: WASocket,
    event: { id: string; participants: Array<string | { id?: string }>; action: string },
    rememberSentId: (id: string | undefined | null) => void
  ): Promise<void> {
    if (event.action !== 'add' && event.action !== 'remove') return;
    if (event.action === 'add' && !this.settings.welcomeEnabled) return;
    if (event.action === 'remove' && !this.settings.goodbyeEnabled) return;

    const meta = await resolveGroupMetadataSafe(sock, event.id);
    const groupSubject = meta.subject || 'Grup';
    const boundaryGroupJid = meta.transportJid || toBaileysGroupJid(event.id) || event.id;
    if (!boundaryGroupJid) return;

    for (const participant of event.participants) {
      const pJid = typeof participant === 'string' ? participant : participant.id || '';
      if (!pJid) continue;
      const numLabel = pJid.split('@')[0]?.split(':')[0] ?? 'Anggota';
      const template =
        event.action === 'add' ? this.settings.welcomeTemplate : this.settings.goodbyeTemplate;
      const body = template
        .replace(/\{user\}/gi, `@${numLabel}`)
        .replace(/\{group\}/gi, groupSubject);
      try {
        const sent = await sock.sendMessage(boundaryGroupJid, { text: body, mentions: [pJid] });
        rememberSentId(sent?.key?.id);
        this.logger.push(
          'SUCCESS',
          'GROUP',
          `Pesan ${event.action} grup terkirim ke "${groupSubject}".`
        );
      } catch (err) {
        this.logger.push(
          'ERROR',
          'GROUP',
          `Gagal kirim ${event.action} grup: ${err instanceof Error ? err.message : 'Error'}`
        );
      }
    }
  }
}

export class WebhookManager {
  private readonly filePath: string;
  private readonly logger: StructuredBotLogger;
  private readonly onDispatchStats: () => void;
  private endpoints: WebhookEndpoint[] = [];
  private logs: WebhookDeliveryLog[] = [];

  constructor(
    storageRootDir: string,
    logger: StructuredBotLogger,
    onDispatchStats: () => void
  ) {
    const resolvedRoot = path.resolve(storageRootDir);
    fs.mkdirSync(resolvedRoot, { recursive: true });
    this.filePath = resolveSafeSubpath(resolvedRoot, 'webhooks.json');
    this.logger = logger;
    this.onDispatchStats = onDispatchStats;
    this.load();
  }

  private load(): void {
    if (!fs.existsSync(this.filePath)) {
      this.save();
      return;
    }
    try {
      const parsed = JSON.parse(fs.readFileSync(this.filePath, 'utf8')) as {
        endpoints?: WebhookEndpoint[];
        logs?: WebhookDeliveryLog[];
      };
      this.endpoints = Array.isArray(parsed.endpoints) ? parsed.endpoints : [];
      this.logs = Array.isArray(parsed.logs) ? parsed.logs.slice(0, 120) : [];
    } catch {
      this.endpoints = [];
      this.logs = [];
    }
  }

  private save(): void {
    const tmp = `${this.filePath}.tmp`;
    fs.writeFileSync(
      tmp,
      JSON.stringify({ endpoints: this.endpoints, logs: this.logs.slice(0, 120) }, null, 2),
      'utf8'
    );
    fs.renameSync(tmp, this.filePath);
  }

  getSnapshot(): { endpoints: WebhookEndpoint[]; logs: WebhookDeliveryLog[] } {
    return {
      endpoints: this.endpoints.map((e) => ({
        ...e,
        secretHeader: e.secretHeader ? '••••••••' : undefined,
        events: [...e.events],
      })),
      logs: this.logs.map((l) => ({ ...l })),
    };
  }

  async upsertEndpoint(input: {
    id?: string;
    name: string;
    url: string;
    secretHeader?: string;
    events?: string[];
    enabled?: boolean;
  }): Promise<{ endpoints: WebhookEndpoint[]; logs: WebhookDeliveryLog[] }> {
    const name = String(input.name ?? '').trim();
    if (!name) throw new Error('Nama Webhook wajib diisi.');
    const safeUrl = await validateSafeWebhookUrl(input.url);

    const existing = input.id ? this.endpoints.find((e) => e.id === input.id) : undefined;
    const ep: WebhookEndpoint = {
      id: existing?.id ?? generateId('wh'),
      name,
      url: safeUrl.toString(),
      secretHeader:
        input.secretHeader && input.secretHeader !== '••••••••'
          ? input.secretHeader.trim()
          : existing?.secretHeader,
      events:
        Array.isArray(input.events) && input.events.length > 0
          ? input.events.map((ev) => String(ev))
          : ['INCOMING_MESSAGE', 'STORY_DETECTED', 'PRIORITY_CONTACT'],
      enabled: input.enabled !== false,
      lastStatusCode: existing?.lastStatusCode ?? null,
      lastTriggeredAtMs: existing?.lastTriggeredAtMs ?? null,
      lastError: existing?.lastError ?? null,
    };

    this.endpoints = [ep, ...this.endpoints.filter((e) => e.id !== ep.id)];
    this.save();
    this.logger.push('INFO', 'WEBHOOK', `Webhook "${ep.name}" disimpan.`);
    return this.getSnapshot();
  }

  deleteEndpoint(id: string): { endpoints: WebhookEndpoint[]; logs: WebhookDeliveryLog[] } {
    this.endpoints = this.endpoints.filter((e) => e.id !== id);
    this.save();
    return this.getSnapshot();
  }

  private pushLog(entry: Omit<WebhookDeliveryLog, 'id' | 'timestampMs'>): void {
    const log: WebhookDeliveryLog = {
      id: generateId('whl'),
      timestampMs: Date.now(),
      ...entry,
    };
    this.logs = [log, ...this.logs].slice(0, 120);
  }

  async dispatchEvent(
    eventName: string,
    payload: Record<string, unknown>,
    onlyEndpointId?: string
  ): Promise<WebhookDeliveryLog[]> {
    const targets = this.endpoints.filter((e) => {
      if (onlyEndpointId) return e.id === onlyEndpointId;
      return e.enabled && (e.events.includes('*') || e.events.includes(eventName));
    });

    const results: WebhookDeliveryLog[] = [];
    for (const ep of targets) {
      try {
        const safeUrl = await validateSafeWebhookUrl(ep.url);
        const headers: Record<string, string> = {
          'Content-Type': 'application/json',
          'X-Cuyara-Event': eventName,
        };
        if (ep.secretHeader) {
          headers['X-Cuyara-Secret'] = ep.secretHeader;
        }
        const res = await fetch(safeUrl, {
          method: 'POST',
          redirect: 'manual',
          headers,
          body: JSON.stringify({ event: eventName, timestampMs: Date.now(), payload }),
          signal: AbortSignal.timeout(6000),
        });
        if (res.status >= 300 && res.status < 400) {
          throw new Error(`HTTP redirect (${res.status}) pada webhook ditolak oleh proteksi SSRF.`);
        }
        ep.lastStatusCode = res.status;
        ep.lastTriggeredAtMs = Date.now();
        ep.lastError = res.ok ? null : `HTTP ${res.status}`;
        this.pushLog({
          webhookId: ep.id,
          webhookName: ep.name,
          event: eventName,
          statusCode: res.status,
          ok: res.ok,
          detail: res.ok ? `Delivered (${res.status})` : `Server responded ${res.status}`,
        });
        results.push(this.logs[0]);
        this.onDispatchStats();
        this.logger.push(
          res.ok ? 'SUCCESS' : 'WARN',
          'WEBHOOK',
          `Webhook "${ep.name}" (${eventName}) -> HTTP ${res.status}.`
        );
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Webhook request failed';
        ep.lastStatusCode = null;
        ep.lastTriggeredAtMs = Date.now();
        ep.lastError = msg;
        this.pushLog({
          webhookId: ep.id,
          webhookName: ep.name,
          event: eventName,
          statusCode: null,
          ok: false,
          detail: msg,
        });
        results.push(this.logs[0]);
        this.logger.push('ERROR', 'WEBHOOK', `Webhook "${ep.name}" gagal: ${msg}`);
      }
    }
    if (targets.length > 0) this.save();
    return results;
  }
}

export class TemplateProfileBroadcastManager {
  private readonly filePath: string;
  private readonly broadcastsPath: string;
  private readonly configManager: ConfigManager;
  private readonly logger: StructuredBotLogger;
  private profiles: ConfigProfile[] = [];
  private templates: MessageTemplateItem[] = [];
  private broadcasts: BroadcastJob[] = [];

  constructor(
    storageRootDir: string,
    configManager: ConfigManager,
    logger: StructuredBotLogger
  ) {
    const resolvedRoot = path.resolve(storageRootDir);
    fs.mkdirSync(resolvedRoot, { recursive: true });
    this.filePath = resolveSafeSubpath(resolvedRoot, 'templates-profiles.json');
    this.broadcastsPath = resolveSafeSubpath(resolvedRoot, 'broadcasts.json');
    this.configManager = configManager;
    this.logger = logger;
    this.load();
  }

  private load(): void {
    if (fs.existsSync(this.filePath)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(this.filePath, 'utf8')) as {
          profiles?: ConfigProfile[];
          templates?: MessageTemplateItem[];
        };
        this.profiles = Array.isArray(parsed.profiles) ? parsed.profiles : [];
        this.templates = Array.isArray(parsed.templates) ? parsed.templates : [];
      } catch {
        this.profiles = [];
        this.templates = [];
      }
    }
    if (fs.existsSync(this.broadcastsPath)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(this.broadcastsPath, 'utf8')) as BroadcastJob[];
        this.broadcasts = Array.isArray(parsed) ? parsed.slice(0, 60) : [];
      } catch {
        this.broadcasts = [];
      }
    }
  }

  private saveTemplatesProfiles(): void {
    const tmp = `${this.filePath}.tmp`;
    fs.writeFileSync(
      tmp,
      JSON.stringify({ profiles: this.profiles, templates: this.templates }, null, 2),
      'utf8'
    );
    fs.renameSync(tmp, this.filePath);
  }

  private saveBroadcasts(): void {
    const tmp = `${this.broadcastsPath}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(this.broadcasts.slice(0, 60), null, 2), 'utf8');
    fs.renameSync(tmp, this.broadcastsPath);
  }

  listProfiles(): ConfigProfile[] {
    return this.profiles.map((p) => ({ ...p, config: { ...p.config } }));
  }

  saveCurrentAsProfile(name: string, description = ''): ConfigProfile[] {
    const clean = name.trim();
    if (!clean) throw new Error('Nama profil konfigurasi wajib diisi.');
    const profile: ConfigProfile = {
      id: generateId('prof'),
      name: clean,
      description: description.trim(),
      createdAtMs: Date.now(),
      config: this.configManager.get(),
    };
    this.profiles = [profile, ...this.profiles].slice(0, 20);
    this.saveTemplatesProfiles();
    return this.listProfiles();
  }

  applyProfile(id: string): AutoReadStoryConfig {
    const profile = this.profiles.find((p) => p.id === id);
    if (!profile) throw new Error('Profil tidak ditemukan.');
    const updated = this.configManager.update(profile.config);
    this.logger.push('INFO', 'SYSTEM', `Profil konfigurasi "${profile.name}" diterapkan.`);
    return updated;
  }

  deleteProfile(id: string): ConfigProfile[] {
    this.profiles = this.profiles.filter((p) => p.id !== id);
    this.saveTemplatesProfiles();
    return this.listProfiles();
  }

  listTemplates(): MessageTemplateItem[] {
    return this.templates.map((t) => ({ ...t }));
  }

  upsertTemplate(input: { id?: string; name: string; category?: string; content: string }): MessageTemplateItem[] {
    const name = String(input.name ?? '').trim();
    const content = String(input.content ?? '').trim();
    if (!name || !content) throw new Error('Nama dan isi template pesan wajib diisi.');
    const item: MessageTemplateItem = {
      id: input.id || generateId('tpl'),
      name,
      category: String(input.category || 'UMUM').trim(),
      content,
      updatedAtMs: Date.now(),
    };
    this.templates = [item, ...this.templates.filter((t) => t.id !== item.id)];
    this.saveTemplatesProfiles();
    return this.listTemplates();
  }

  deleteTemplate(id: string): MessageTemplateItem[] {
    this.templates = this.templates.filter((t) => t.id !== id);
    this.saveTemplatesProfiles();
    return this.listTemplates();
  }

  listBroadcasts(): BroadcastJob[] {
    return this.broadcasts.map((b) => ({ ...b, targetJids: [...b.targetJids] }));
  }

  async runBroadcast(
    sock: WASocket | null,
    input: {
      title?: string;
      targets: string[];
      messageText: string;
      delayMs?: number;
      minDelayMs?: number;
      maxDelayMs?: number;
    },
    rememberSentId: (id: string | undefined | null) => void,
    onSent: () => void
  ): Promise<BroadcastJob> {
    const messageText = String(input.messageText ?? '').trim();
    if (!messageText) throw new Error('Isi pesan broadcast wajib diisi.');
    const targetJids = Array.from(
      new Set(
        (input.targets ?? [])
          .map((raw) => sanitizeForwardTargetJid(raw))
          .filter(Boolean)
      )
    ).slice(0, 50);

    if (targetJids.length === 0) {
      throw new Error('Masukkan minimal 1 nomor/JID target broadcast yang valid.');
    }

    if (!sock || !sock.user) {
      throw new Error('WhatsApp belum terhubung. Hubungkan sesi sebelum menjalankan broadcast.');
    }

    const baseDelay = Math.min(60_000, Math.max(800, Math.floor(Number(input.delayMs ?? 5000))));
    const rawMin = input.minDelayMs !== undefined ? Math.floor(Number(input.minDelayMs)) : baseDelay;
    const rawMax = input.maxDelayMs !== undefined ? Math.floor(Number(input.maxDelayMs)) : baseDelay;
    const minDelayMs = Math.min(60_000, Math.max(800, Number.isFinite(rawMin) ? rawMin : baseDelay));
    const maxDelayMs = Math.min(
      60_000,
      Math.max(minDelayMs, Number.isFinite(rawMax) ? rawMax : minDelayMs)
    );
    const useJitter = maxDelayMs > minDelayMs;

    let sentCount = 0;
    let failedCount = 0;

    for (let i = 0; i < targetJids.length; i += 1) {
      const jid = targetJids[i];
      try {
        const sent = await sock.sendMessage(jid, { text: messageText });
        rememberSentId(sent?.key?.id);
        sentCount += 1;
        onSent();
      } catch {
        failedCount += 1;
      }
      if (i < targetJids.length - 1) {
        const waitMs = useJitter
          ? minDelayMs + Math.floor(Math.random() * (maxDelayMs - minDelayMs + 1))
          : minDelayMs;
        await new Promise((r) => setTimeout(r, waitMs));
      }
    }

    const delayNote = useJitter
      ? `jeda acak ${(minDelayMs / 1000).toFixed(1)}–${(maxDelayMs / 1000).toFixed(1)} dtk/pesan (anti-ban)`
      : `jeda ${minDelayMs}ms/pesan`;

    const job: BroadcastJob = {
      id: generateId('bc'),
      title: String(input.title || 'Broadcast Manual').trim(),
      targetJids: targetJids.map((j) => maskPhoneNumber(j, this.configManager.get().sensorNomor)),
      messageText: messageText.slice(0, 140),
      delayMs: Math.round((minDelayMs + maxDelayMs) / 2),
      minDelayMs,
      maxDelayMs,
      sentCount,
      failedCount,
      status: failedCount === 0 ? 'COMPLETED' : sentCount > 0 ? 'PARTIAL' : 'BLOCKED',
      createdAtMs: Date.now(),
      note: `${sentCount} terkirim, ${failedCount} gagal (${delayNote}).`,
    };
    this.broadcasts = [job, ...this.broadcasts].slice(0, 60);
    this.saveBroadcasts();
    this.logger.push(
      job.status === 'COMPLETED' ? 'SUCCESS' : job.status === 'PARTIAL' ? 'WARN' : 'ERROR',
      'SYSTEM',
      `Broadcast "${job.title}": ${job.note}`
    );
    return job;
  }

  replaceTemplatesAndProfiles(data: { profiles?: ConfigProfile[]; templates?: MessageTemplateItem[] }): void {
    if (Array.isArray(data.profiles)) this.profiles = data.profiles;
    if (Array.isArray(data.templates)) this.templates = data.templates;
    this.saveTemplatesProfiles();
  }
}

export class SecurityAuditManager {
  private readonly filePath: string;
  private logs: SecurityAuditLog[] = [];

  constructor(storageRootDir: string) {
    const resolvedRoot = path.resolve(storageRootDir);
    fs.mkdirSync(resolvedRoot, { recursive: true });
    this.filePath = resolveSafeSubpath(resolvedRoot, 'security.json');
    this.load();
  }

  private load(): void {
    if (!fs.existsSync(this.filePath)) {
      this.save();
      return;
    }
    try {
      const parsed = JSON.parse(fs.readFileSync(this.filePath, 'utf8')) as SecurityAuditLog[];
      if (Array.isArray(parsed)) this.logs = parsed.slice(0, 200);
    } catch {
      this.logs = [];
    }
  }

  private save(): void {
    const tmp = `${this.filePath}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(this.logs.slice(0, 200), null, 2), 'utf8');
    fs.renameSync(tmp, this.filePath);
  }

  record(actor: string, action: string, allowed: boolean, detail: string): void {
    const entry: SecurityAuditLog = {
      id: generateId('sec'),
      actor,
      action,
      allowed,
      detail,
      timestampMs: Date.now(),
    };
    this.logs = [entry, ...this.logs].slice(0, 200);
    this.save();
  }

  list(): SecurityAuditLog[] {
    return this.logs.map((l) => ({ ...l }));
  }
}

export interface BackupBundlePayload {
  schemaVersion: number;
  exportedAtMs: number;
  excludesAuthSession: true;
  config: AutoReadStoryConfig;
  priorityEntries: PriorityContactEntry[];
  keywordAlerts: KeywordAlertRule[];
  contactMonitors: ContactMonitorEntry[];
  groupSettings: GroupProtectionSettings;
  templates: MessageTemplateItem[];
  profiles: ConfigProfile[];
  forwarding: unknown;
  pluginsSnapshot: unknown;
  workflowsSnapshot: unknown;
  smartResponder?: unknown;
  opsToolkit?: unknown;
  geminiAutoReply?: unknown;
  privateForwarder?: unknown;
  personalReminderTodo?: unknown;
}

export class BackupManager {
  private readonly backupsDir: string;
  private readonly indexPath: string;
  private records: BackupRecord[] = [];

  constructor(storageRootDir: string) {
    const resolvedRoot = path.resolve(storageRootDir);
    fs.mkdirSync(resolvedRoot, { recursive: true });
    this.backupsDir = resolveSafeSubpath(resolvedRoot, 'backups');
    this.indexPath = resolveSafeSubpath(resolvedRoot, 'backups_index.json');
    fs.mkdirSync(this.backupsDir, { recursive: true });
    this.load();
  }

  private load(): void {
    if (!fs.existsSync(this.indexPath)) {
      this.save();
      return;
    }
    try {
      const parsed = JSON.parse(fs.readFileSync(this.indexPath, 'utf8')) as BackupRecord[];
      if (Array.isArray(parsed)) this.records = parsed.slice(0, 30);
    } catch {
      this.records = [];
    }
  }

  private save(): void {
    const tmp = `${this.indexPath}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(this.records.slice(0, 30), null, 2), 'utf8');
    fs.renameSync(tmp, this.indexPath);
  }

  list(): BackupRecord[] {
    return this.records.map((r) => ({ ...r }));
  }

  createBackup(bundle: BackupBundlePayload): { record: BackupRecord; jsonText: string } {
    const safeBundle: BackupBundlePayload = {
      ...bundle,
      excludesAuthSession: true,
    };
    const jsonText = JSON.stringify(safeBundle, null, 2);
    const id = generateId('bak');
    const fileName = `cuyara_core_backup_${new Date().toISOString().slice(0, 10)}_${id}.json`;
    const abs = resolveSafeSubpath(this.backupsDir, fileName);
    fs.writeFileSync(abs, jsonText, 'utf8');

    const record: BackupRecord = {
      id,
      fileName,
      createdAtMs: Date.now(),
      sizeLabel: formatBytes(Buffer.byteLength(jsonText, 'utf8')),
      includesSession: false,
    };
    this.records = [record, ...this.records].slice(0, 30);
    this.save();
    return { record, jsonText };
  }

  getBackupFile(id: string): { absPath: string; record: BackupRecord } | null {
    const record = this.records.find((r) => r.id === id);
    if (!record) return null;
    const absPath = resolveSafeSubpath(this.backupsDir, record.fileName);
    if (!fs.existsSync(absPath)) return null;
    return { absPath, record };
  }
}

export class SystemMonitorService {
  private readonly storageRootDir: string;
  private cachedBinaries: { ffmpeg: boolean; ffprobe: boolean; imagemagick: boolean } | null = null;
  private cachedStorageBytes: number | null = null;
  private cachedStorageAtMs = 0;
  private watchdogRestarts = 0;
  private lastWatchdogNote: string | null = null;

  constructor(storageRootDir: string) {
    this.storageRootDir = path.resolve(storageRootDir);
  }

  recordWatchdogRestart(note: string): void {
    this.watchdogRestarts += 1;
    this.lastWatchdogNote = note;
  }

  private getCachedStorageBytes(nowMs = Date.now()): number {
    if (this.cachedStorageBytes === null || nowMs - this.cachedStorageAtMs >= 15_000) {
      this.cachedStorageBytes = getDirectorySizeBytes(this.storageRootDir);
      this.cachedStorageAtMs = nowMs;
    }
    return this.cachedStorageBytes;
  }

  getMonitorSnapshot(params: {
    uptimeMs: number;
    baileysVersion: string;
    cuyaraCoreVersion: string;
    schedulerCount: number;
    workflowsCount: number;
    webhooksCount: number;
  }): SystemMonitorSnapshot {
    if (!this.cachedBinaries) {
      this.cachedBinaries = detectMediaBinaries();
    }

    const embeddedAndroid = isAndroidEmbeddedRuntime();
    const hostCaps = getHostCapabilities();
    const mem = process.memoryUsage();
    return {
      memoryRssMb: Math.round((mem.rss / (1024 * 1024)) * 10) / 10,
      heapUsedMb: Math.round((mem.heapUsed / (1024 * 1024)) * 10) / 10,
      systemTotalMb: Math.round(os.totalmem() / (1024 * 1024)),
      systemFreeMb: Math.round(os.freemem() / (1024 * 1024)),
      storageUsedBytes: this.getCachedStorageBytes(),
      uptimeMs: params.uptimeMs,
      nodeVersion: process.version,
      baileysVersion: params.baileysVersion,
      cuyaraCoreVersion: params.cuyaraCoreVersion,
      platform: embeddedAndroid ? `android (${hostCaps?.abi || os.arch()})` : os.platform(),
      arch: os.arch(),
      activeQueues: {
        scheduler: params.schedulerCount,
        workflows: params.workflowsCount,
        webhooks: params.webhooksCount,
      },
      watchdogRestarts: this.watchdogRestarts,
      lastWatchdogNote: this.lastWatchdogNote,
      dependencies: {
        ffmpeg: this.cachedBinaries.ffmpeg,
        ffprobe: this.cachedBinaries.ffprobe,
        imagemagick: this.cachedBinaries.imagemagick || Boolean(hostCaps?.androidBitmap),
        qrcode: true,
        pdfLib: true,
        geminiConfigured: isGeminiApiKeyConfigured(),
      },
      runtimeCapabilities: {
        docxConversionNote:
          'Foto & multi-gambar -> PDF didukung penuh via pdf-lib. Dokumen .docx -> PDF memakai renderer OOXML high-fidelity di Node.js (mempertahankan heading, teks bold/italic/warna, list, tabel, gambar tersemat, header/footer, dan ukuran halaman) serta LibreOffice soffice headless jika terpasang. File .doc biner 97-2003 membutuhkan LibreOffice headless.',
        qrMediaUrlNote: embeddedAndroid
          ? 'QR Media URL menautkan media yang tersimpan di runtime lokal Android (127.0.0.1) selama sesi lokal berjalan; untuk akses lintas perangkat dari luar HP gunakan mode VPS atau bagikan file hasil langsung.'
          : 'QR Media URL menautkan media yang tersimpan di server CUYARA aktif selama host server dapat diakses perangkat pemindai.',
        stickerAudioEngineNote: embeddedAndroid
          ? 'Berjalan langsung di perangkat Android menggunakan Embedded Node.js (Javet), FFmpegKit Native (output MP4), dan Android Bitmap Canvas tanpa VPS atau Termux.'
          : 'Sticker & media engine (output MP4) berjalan native di Node.js menggunakan FFmpeg/FFprobe serta ImageMagick pada Linux (dan FFmpegKit + Android Bitmap pada APK Android Native).',
      },
    };
  }
}

export function buildAnalyticsSnapshot(
  stats: BotActivityStats,
  errorsCount: number
): AnalyticsSnapshot {
  return {
    messagesIn: stats.messagesIn ?? 0,
    messagesOut: stats.messagesOut ?? 0,
    storiesRead: stats.storiesRead,
    storiesLiked: stats.storiesLiked,
    mediaDownloaded: stats.mediaDownloaded,
    viewOnceCaptured: stats.viewOnceCaptured,
    antiDeleteTriggered: stats.deletedCaptured ?? 0,
    antiEditTriggered: stats.editedCaptured ?? 0,
    priorityForwarded: stats.priorityForwarded ?? 0,
    stickersCreated: stats.stickersCreated ?? 0,
    autoRepliesSent: stats.autoRepliesSent ?? 0,
    scheduledSent: stats.scheduledExecuted ?? 0,
    workflowsExecuted: stats.workflowsExecuted ?? 0,
    qrGenerated: stats.qrGenerated ?? 0,
    pdfGenerated: stats.pdfGenerated ?? 0,
    webhooksDispatched: stats.webhooksDispatched ?? 0,
    keywordAlertsTriggered: stats.keywordAlertsTriggered ?? 0,
    errorsCount,
    updatedAtMs: Date.now(),
  };
}

export async function runOptionalAiAssistant(input: {
  mode: 'DRAFT_REPLY' | 'SUMMARIZE' | 'SUGGEST_WORKFLOW';
  promptText: string;
  language?: 'id' | 'en';
  apiKey?: string | null;
  model?: string;
}): Promise<{ configured: boolean; model: string; output: string }> {
  const activeModel = input.model?.trim() || DEFAULT_GEMINI_TEXT_MODEL;
  if (!isGeminiApiKeyConfigured(input.apiKey)) {
    return {
      configured: false,
      model: activeModel,
      output:
        'Gemini API Key belum dikonfigurasi. Masukkan satu kali di Pengaturan AI WA AGENT (QR/PDF/AI Tools > AI Assistant) agar seluruh fitur AI aktif. Fitur WhatsApp bot lainnya tetap berjalan penuh.',
    };
  }

  const langLabel = input.language === 'en' ? 'English' : 'Bahasa Indonesia';
  const systemInstruction =
    input.mode === 'SUGGEST_WORKFLOW'
      ? `Kamu adalah arsitek otomasi WA AGENT. Buat rekomendasi aturan Automation Studio (Trigger -> Condition -> Action) dalam ${langLabel} yang ringkas dan praktis.`
      : input.mode === 'SUMMARIZE'
        ? `Ringkas teks atau log pesan WhatsApp berikut secara singkat, jelas, dan netral dalam ${langLabel}.`
        : `Buat draf balasan chat WhatsApp yang sopan, singkat, dan siap pakai dalam ${langLabel} (boleh sertakan variabel {pengirim} atau {jam}).`;

  const output = await generateGeminiContextualText({
    apiKey: input.apiKey,
    model: activeModel,
    systemInstruction,
    contents: String(input.promptText ?? '').slice(0, 4000),
  });

  return {
    configured: true,
    model: activeModel,
    output: output || '(Tidak ada output teks dari model.)',
  };
}
