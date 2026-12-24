import fs from 'node:fs';
import path from 'node:path';
import {
  isGroupTransportJid,
  resolveBaileysTargetJid,
} from './groupIdentity.ts';
import { normalizePhoneDigits } from './logger.ts';
import { PERMANENT_DEVELOPER_WHATSAPP } from './messageFormatter.ts';
import type {
  AdditionalOwnerRecipient,
  AutoReadStoryConfig,
  CommandTriggerMode,
  WhatsAppOnlinePrivacyAudience,
  WhatsAppPrivacyAudience,
  WhatsAppPrivacySettings,
  WhatsAppReadReceiptsPrivacy,
} from './types.ts';

export const ALLOWED_COMMAND_PREFIXES = ['.', '#', '!', '/'] as const;

export const DEFAULT_PRIVACY_SETTINGS: WhatsAppPrivacySettings = {
  markOnlineOnConnect: false,
  lastSeenPrivacy: 'contacts',
  onlinePrivacy: 'match_last_seen',
  readReceiptsPrivacy: 'all',
  profilePicturePrivacy: 'contacts',
  statusPrivacy: 'contacts',
};

export function sanitizeCustomCommandPrefix(raw: unknown): string {
  const clean = String(raw ?? '').replace(/\s+/g, '').trim();
  if (!clean) return '';
  return clean.slice(0, 12);
}

export function sanitizePrivacySettings(
  raw?: Partial<WhatsAppPrivacySettings>,
  fallback: WhatsAppPrivacySettings = DEFAULT_PRIVACY_SETTINGS
): WhatsAppPrivacySettings {
  const validAudience = (v: unknown, def: WhatsAppPrivacyAudience): WhatsAppPrivacyAudience =>
    v === 'all' || v === 'contacts' || v === 'contact_blacklist' || v === 'none' ? v : def;
  const validOnline = (
    v: unknown,
    def: WhatsAppOnlinePrivacyAudience
  ): WhatsAppOnlinePrivacyAudience => (v === 'all' || v === 'match_last_seen' ? v : def);
  const validReceipts = (
    v: unknown,
    def: WhatsAppReadReceiptsPrivacy
  ): WhatsAppReadReceiptsPrivacy => (v === 'all' || v === 'none' ? v : def);

  return {
    markOnlineOnConnect:
      typeof raw?.markOnlineOnConnect === 'boolean'
        ? raw.markOnlineOnConnect
        : fallback.markOnlineOnConnect,
    lastSeenPrivacy: validAudience(raw?.lastSeenPrivacy, fallback.lastSeenPrivacy),
    onlinePrivacy: validOnline(raw?.onlinePrivacy, fallback.onlinePrivacy),
    readReceiptsPrivacy: validReceipts(raw?.readReceiptsPrivacy, fallback.readReceiptsPrivacy),
    profilePicturePrivacy: validAudience(
      raw?.profilePicturePrivacy,
      fallback.profilePicturePrivacy
    ),
    statusPrivacy: validAudience(raw?.statusPrivacy, fallback.statusPrivacy),
  };
}

export function sanitizeAdditionalOwnerRecipients(
  rawList: unknown
): AdditionalOwnerRecipient[] {
  if (!Array.isArray(rawList)) return [];
  const seen = new Set<string>();
  const result: AdditionalOwnerRecipient[] = [];
  for (const raw of rawList) {
    if (!raw || typeof raw !== 'object') continue;
    const item = raw as Partial<AdditionalOwnerRecipient>;
    let digits = normalizePhoneDigits(String(item.number ?? ''));
    if (digits.startsWith('0')) {
      digits = `62${digits.slice(1)}`;
    }
    if (digits.length < 8 || digits.length > 15) continue;
    if (digits === PERMANENT_DEVELOPER_WHATSAPP) continue;
    if (seen.has(digits)) continue;
    seen.add(digits);
    const id =
      typeof item.id === 'string' && item.id.trim()
        ? item.id.trim().slice(0, 48)
        : `owner_${digits}`;
    result.push({
      id,
      number: digits,
      label:
        typeof item.label === 'string' && item.label.trim()
          ? item.label.trim().slice(0, 40)
          : undefined,
      enabled: item.enabled !== false,
      createdAtMs:
        typeof item.createdAtMs === 'number' && Number.isFinite(item.createdAtMs)
          ? item.createdAtMs
          : Date.now(),
      updatedAtMs:
        typeof item.updatedAtMs === 'number' && Number.isFinite(item.updatedAtMs)
          ? item.updatedAtMs
          : undefined,
    });
    if (result.length >= 20) break;
  }
  return result;
}

export const DEFAULT_SERVER_CONFIG: AutoReadStoryConfig = {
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
  batteryMode: 'BALANCED',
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
  privacySettings: { ...DEFAULT_PRIVACY_SETTINGS },
  downloadFolder: 'status_media',
  reconnectNotifyOwnerEnabled: true,
  reconnectNotifyOwnerNumber: '',
  reconnectNotifyDeveloperEnabled: true,
  reconnectNotifyDeveloperNumber: PERMANENT_DEVELOPER_WHATSAPP,
  additionalOwnerNumbers: [],
  nativeInteractiveEnabled: false,
  nativeInteractivePolicyVersion: 2,
  nativePollMenuEnabled: false,
  nativeQuickReplyTestEnabled: false,
  locationRequired: true,
  locationOptInEnabled: true,
};

export function sanitizeForwardTargetJid(raw: string): string {
  return resolveBaileysTargetJid(raw);
}

const PROTOTYPE_POLLUTION_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export const ALLOWED_BOT_CONFIG_KEYS = new Set<keyof AutoReadStoryConfig>([
  'autoReadStatus',
  'autoLikeStatus',
  'downloadMediaStatus',
  'sensorNomor',
  'antiTelpon',
  'autoKickStory',
  'viewOnce',
  'antiDeleteMessage',
  'antiEditMessage',
  'autoFollowChannel',
  'accessMode',
  'batteryMode',
  'language',
  'emojis',
  'blackList',
  'whiteList',
  'priorityNumbers',
  'forwardTargetMode',
  'forwardTargetJid',
  'commandPrefixes',
  'commandTriggerMode',
  'customCommandPrefix',
  'commandCaseInsensitive',
  'privacySettings',
  'downloadFolder',
  'reconnectNotifyOwnerEnabled',
  'reconnectNotifyOwnerNumber',
  'reconnectNotifyDeveloperEnabled',
  'reconnectNotifyDeveloperNumber',
  'additionalOwnerNumbers',
  'nativeInteractiveEnabled',
  'nativePollMenuEnabled',
  'nativeQuickReplyTestEnabled',
  'locationRequired',
  'locationOptInEnabled',
]);

export const STRICT_BOOLEAN_CONFIG_KEYS = new Set<keyof AutoReadStoryConfig>([
  'autoReadStatus',
  'autoLikeStatus',
  'downloadMediaStatus',
  'sensorNomor',
  'antiTelpon',
  'autoKickStory',
  'viewOnce',
  'antiDeleteMessage',
  'antiEditMessage',
  'autoFollowChannel',
  'commandCaseInsensitive',
  'reconnectNotifyOwnerEnabled',
  'reconnectNotifyDeveloperEnabled',
  'nativeInteractiveEnabled',
  'nativePollMenuEnabled',
  'nativeQuickReplyTestEnabled',
  'locationRequired',
  'locationOptInEnabled',
]);

const STRING_CONFIG_KEYS = new Set<keyof AutoReadStoryConfig>([
  'forwardTargetJid',
  'customCommandPrefix',
  'downloadFolder',
  'reconnectNotifyOwnerNumber',
  'reconnectNotifyDeveloperNumber',
]);

const STRING_ARRAY_CONFIG_KEYS = new Set<keyof AutoReadStoryConfig>([
  'emojis',
  'blackList',
  'whiteList',
  'priorityNumbers',
  'commandPrefixes',
]);

const ALLOWED_PRIVACY_SETTINGS_KEYS = new Set<keyof WhatsAppPrivacySettings>([
  'markOnlineOnConnect',
  'lastSeenPrivacy',
  'onlinePrivacy',
  'readReceiptsPrivacy',
  'profilePicturePrivacy',
  'statusPrivacy',
]);

export function hasDangerousPrototypeKey(obj: object): boolean {
  return Object.getOwnPropertyNames(obj).some((k) => PROTOTYPE_POLLUTION_KEYS.has(k));
}

export function pickSafeParsedConfigObject(raw: unknown): Partial<AutoReadStoryConfig> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error('Invalid config JSON root object.');
  }
  const source = raw as Record<string, unknown>;
  const safe: Record<string, unknown> = {};
  for (const key of Object.keys(source)) {
    if (PROTOTYPE_POLLUTION_KEYS.has(key)) continue;
    if (!ALLOWED_BOT_CONFIG_KEYS.has(key as keyof AutoReadStoryConfig)) continue;
    safe[key] = source[key];
  }
  return safe as Partial<AutoReadStoryConfig>;
}

export function validateConfigPatchInput(
  raw: unknown
): { ok: true; patch: Partial<AutoReadStoryConfig> } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, error: 'Invalid config patch payload.' };
  }
  const input = raw as Record<string, unknown>;
  const ownKeys = Object.getOwnPropertyNames(input);
  for (const key of ownKeys) {
    if (PROTOTYPE_POLLUTION_KEYS.has(key)) {
      return { ok: false, error: `Forbidden config key: ${key}` };
    }
    if (!ALLOWED_BOT_CONFIG_KEYS.has(key as keyof AutoReadStoryConfig)) {
      return { ok: false, error: `Unauthorized config key: ${key}` };
    }
    const val = input[key];
    if (val === undefined) {
      continue;
    }

    const typedKey = key as keyof AutoReadStoryConfig;
    if (STRICT_BOOLEAN_CONFIG_KEYS.has(typedKey)) {
      if (typeof val !== 'boolean') {
        return { ok: false, error: `Config key "${key}" must be a boolean.` };
      }
      continue;
    }

    if (typedKey === 'accessMode') {
      if (val !== 'SELF' && val !== 'PUBLIC') {
        return { ok: false, error: 'Config key "accessMode" must be SELF or PUBLIC.' };
      }
      continue;
    }
    if (typedKey === 'batteryMode') {
      if (val !== 'BATTERY_SAVER' && val !== 'BALANCED' && val !== 'PERFORMANCE') {
        return {
          ok: false,
          error: 'Config key "batteryMode" must be BATTERY_SAVER, BALANCED, or PERFORMANCE.',
        };
      }
      continue;
    }
    if (typedKey === 'language') {
      if (val !== 'id' && val !== 'en') {
        return { ok: false, error: 'Config key "language" must be id or en.' };
      }
      continue;
    }
    if (typedKey === 'forwardTargetMode') {
      if (val !== 'OWNER' && val !== 'NUMBER' && val !== 'GROUP') {
        return { ok: false, error: 'Config key "forwardTargetMode" must be OWNER, NUMBER, or GROUP.' };
      }
      continue;
    }
    if (typedKey === 'commandTriggerMode') {
      if (val !== 'PREFIX_REQUIRED' && val !== 'PREFIX_OPTIONAL') {
        return {
          ok: false,
          error: 'Config key "commandTriggerMode" must be PREFIX_REQUIRED or PREFIX_OPTIONAL.',
        };
      }
      continue;
    }
    if (STRING_CONFIG_KEYS.has(typedKey)) {
      if (typeof val !== 'string') {
        return { ok: false, error: `Config key "${key}" must be a string.` };
      }
      continue;
    }
    if (STRING_ARRAY_CONFIG_KEYS.has(typedKey)) {
      if (!Array.isArray(val) || !val.every((item) => typeof item === 'string')) {
        return { ok: false, error: `Config key "${key}" must be an array of strings.` };
      }
      continue;
    }
    if (typedKey === 'privacySettings') {
      if (!val || typeof val !== 'object' || Array.isArray(val)) {
        return { ok: false, error: 'Config key "privacySettings" must be an object.' };
      }
      const priv = val as Record<string, unknown>;
      for (const pKey of Object.getOwnPropertyNames(priv)) {
        if (PROTOTYPE_POLLUTION_KEYS.has(pKey) || !ALLOWED_PRIVACY_SETTINGS_KEYS.has(pKey as keyof WhatsAppPrivacySettings)) {
          return { ok: false, error: `Unauthorized privacySettings key: ${pKey}` };
        }
        const pVal = priv[pKey];
        if (pVal === undefined) continue;
        if (pKey === 'markOnlineOnConnect') {
          if (typeof pVal !== 'boolean') {
            return { ok: false, error: 'privacySettings.markOnlineOnConnect must be a boolean.' };
          }
        } else if (pKey === 'onlinePrivacy') {
          if (pVal !== 'all' && pVal !== 'match_last_seen') {
            return { ok: false, error: 'Invalid privacySettings.onlinePrivacy value.' };
          }
        } else if (pKey === 'readReceiptsPrivacy') {
          if (pVal !== 'all' && pVal !== 'none') {
            return { ok: false, error: 'Invalid privacySettings.readReceiptsPrivacy value.' };
          }
        } else if (
          pVal !== 'all' &&
          pVal !== 'contacts' &&
          pVal !== 'contact_blacklist' &&
          pVal !== 'none'
        ) {
          return { ok: false, error: `Invalid privacySettings.${pKey} value.` };
        }
      }
      continue;
    }
    if (typedKey === 'additionalOwnerNumbers') {
      if (!Array.isArray(val)) {
        return { ok: false, error: 'Config key "additionalOwnerNumbers" must be an array.' };
      }
      for (const entry of val) {
        if (!entry || typeof entry !== 'object' || Array.isArray(entry) || hasDangerousPrototypeKey(entry)) {
          return { ok: false, error: 'Invalid entry in "additionalOwnerNumbers".' };
        }
      }
      continue;
    }
  }

  const cleanPatch: Record<string, unknown> = {};
  for (const key of ownKeys) {
    if (input[key] !== undefined && ALLOWED_BOT_CONFIG_KEYS.has(key as keyof AutoReadStoryConfig)) {
      if (key === 'privacySettings' && input[key] && typeof input[key] === 'object') {
        const cleanPriv: Record<string, unknown> = {};
        const privObj = input[key] as Record<string, unknown>;
        for (const pKey of Object.keys(privObj)) {
          if (privObj[pKey] !== undefined && ALLOWED_PRIVACY_SETTINGS_KEYS.has(pKey as keyof WhatsAppPrivacySettings)) {
            cleanPriv[pKey] = privObj[pKey];
          }
        }
        cleanPatch.privacySettings = cleanPriv;
      } else {
        cleanPatch[key] = input[key];
      }
    }
  }
  return { ok: true, patch: cleanPatch as Partial<AutoReadStoryConfig> };
}

export function resolveSafeSubpath(baseDir: string, requestedSubpath: string): string {
  const resolvedBase = path.resolve(baseDir);
  const sanitizedSegment = requestedSubpath
    .replace(/\\/g, '/')
    .replace(/\0/g, '')
    .trim();
  const target = path.resolve(resolvedBase, sanitizedSegment || '.');
  if (target !== resolvedBase && !target.startsWith(`${resolvedBase}${path.sep}`)) {
    throw new Error(`Invalid path outside storage boundary: ${requestedSubpath}`);
  }
  return target;
}

export type ConfigSourceKind = 'DISK_CONFIG_JSON' | 'INITIAL_DEFAULTS' | 'SERVER_DEFAULTS';

export type ConfigUpdateChannel =
  | 'BOOT_DISK_LOAD'
  | 'DISK_HOT_RELOAD'
  | 'RUNTIME_API_OR_COMMAND'
  | 'INITIAL_DEFAULTS'
  | 'SERVER_DEFAULTS';

export interface ConfigDiagnosticsInfo {
  nativeQuickReplyTestEnabled: boolean;
  nativeInteractiveEnabled: boolean;
  configSource: ConfigSourceKind;
  lastUpdateChannel: ConfigUpdateChannel;
  configFileLabel: string;
  lastSyncedAtMs: number;
  reloadedFromDiskOnSync: boolean;
}

export class ConfigManager {
  private readonly configFilePath: string;
  private readonly downloadsRootDir: string;
  private readonly initialDefaults?: Partial<AutoReadStoryConfig>;
  private configSource: ConfigSourceKind = 'SERVER_DEFAULTS';
  private lastUpdateChannel: ConfigUpdateChannel = 'SERVER_DEFAULTS';
  private lastDiskMtimeMs = 0;
  private lastDiskCtimeMs = 0;
  private lastDiskSize = -1;
  private lastDiskIno = -1;
  private lastSyncedAtMs = Date.now();
  private lastReloadedFromDisk = false;
  private config: AutoReadStoryConfig;

  constructor(storageRootDir: string, initialDefaults?: Partial<AutoReadStoryConfig>) {
    const resolvedRoot = path.resolve(storageRootDir);
    fs.mkdirSync(resolvedRoot, { recursive: true });
    this.configFilePath = resolveSafeSubpath(resolvedRoot, 'config.json');
    this.downloadsRootDir = resolveSafeSubpath(resolvedRoot, 'downloads');
    this.initialDefaults = initialDefaults;
    fs.mkdirSync(this.downloadsRootDir, { recursive: true });
    this.config = this.loadFromDisk();
  }

  private captureDiskFingerprint(): void {
    try {
      const stat = fs.statSync(this.configFilePath);
      this.lastDiskMtimeMs = stat.mtimeMs;
      this.lastDiskCtimeMs = stat.ctimeMs;
      this.lastDiskSize = stat.size;
      this.lastDiskIno = stat.ino;
    } catch {
      this.lastDiskMtimeMs = 0;
      this.lastDiskCtimeMs = 0;
      this.lastDiskSize = -1;
      this.lastDiskIno = -1;
    }
  }

  private readConfigFileAtomic(): { stat: fs.Stats; text: string } {
    const fd = fs.openSync(this.configFilePath, 'r');
    try {
      const stat = fs.fstatSync(fd);
      const text = fs.readFileSync(fd, 'utf8');
      return { stat, text };
    } finally {
      fs.closeSync(fd);
    }
  }

  private getSanitizedConfigFileLabel(): string {
    const parent = path.basename(path.dirname(this.configFilePath));
    const file = path.basename(this.configFilePath);
    return parent ? `${parent}/${file}` : file;
  }

  private sanitizeConfig(
    raw: Partial<AutoReadStoryConfig>,
    fallbackBase?: AutoReadStoryConfig
  ): AutoReadStoryConfig {
    const base = fallbackBase ?? this.config ?? DEFAULT_SERVER_CONFIG;
    const nextLanguage = raw.language === 'en' ? 'en' : raw.language === 'id' ? 'id' : base.language;

    const cleanPrefixes = Array.isArray(raw.commandPrefixes)
      ? Array.from(
          new Set(
            raw.commandPrefixes
              .map((p) => String(p).trim())
              .filter((p) => (ALLOWED_COMMAND_PREFIXES as readonly string[]).includes(p))
          )
        )
      : [...(base.commandPrefixes ?? ALLOWED_COMMAND_PREFIXES)];

    const safePrefixes = cleanPrefixes.length > 0 ? cleanPrefixes : ['#'];

    const rawFolder =
      typeof raw.downloadFolder === 'string'
        ? raw.downloadFolder.trim().replace(/[^a-zA-Z0-9_-]/g, '_')
        : base.downloadFolder ?? 'status_media';
    const safeFolder = rawFolder || 'status_media';

    let nextMode =
      raw.forwardTargetMode === 'OWNER' ||
      raw.forwardTargetMode === 'NUMBER' ||
      raw.forwardTargetMode === 'GROUP'
        ? raw.forwardTargetMode
        : base.forwardTargetMode;

    let nextTargetJid =
      typeof raw.forwardTargetJid === 'string'
        ? sanitizeForwardTargetJid(raw.forwardTargetJid)
        : sanitizeForwardTargetJid(base.forwardTargetJid ?? '');

    if (nextMode === 'OWNER') {
      nextTargetJid = '';
    } else if (!nextTargetJid) {
      nextMode = 'OWNER';
    } else if (isGroupTransportJid(nextTargetJid)) {
      nextMode = 'GROUP';
    } else {
      nextMode = 'NUMBER';
    }

    return {
      autoReadStatus:
        typeof raw.autoReadStatus === 'boolean' ? raw.autoReadStatus : base.autoReadStatus,
      autoLikeStatus:
        typeof raw.autoLikeStatus === 'boolean' ? raw.autoLikeStatus : base.autoLikeStatus,
      downloadMediaStatus:
        typeof raw.downloadMediaStatus === 'boolean'
          ? raw.downloadMediaStatus
          : base.downloadMediaStatus,
      sensorNomor: typeof raw.sensorNomor === 'boolean' ? raw.sensorNomor : base.sensorNomor,
      antiTelpon: typeof raw.antiTelpon === 'boolean' ? raw.antiTelpon : base.antiTelpon,
      autoKickStory:
        typeof raw.autoKickStory === 'boolean' ? raw.autoKickStory : base.autoKickStory,
      viewOnce: typeof raw.viewOnce === 'boolean' ? raw.viewOnce : base.viewOnce,
      antiDeleteMessage:
        typeof raw.antiDeleteMessage === 'boolean'
          ? raw.antiDeleteMessage
          : base.antiDeleteMessage,
      antiEditMessage:
        typeof raw.antiEditMessage === 'boolean' ? raw.antiEditMessage : base.antiEditMessage,
      autoFollowChannel:
        typeof raw.autoFollowChannel === 'boolean'
          ? raw.autoFollowChannel
          : (base.autoFollowChannel ?? true),
      accessMode:
        raw.accessMode === 'PUBLIC'
          ? 'PUBLIC'
          : raw.accessMode === 'SELF'
          ? 'SELF'
          : base.accessMode ?? 'SELF',
      batteryMode:
        raw.batteryMode === 'BATTERY_SAVER' ||
        raw.batteryMode === 'PERFORMANCE' ||
        raw.batteryMode === 'BALANCED'
          ? raw.batteryMode
          : base.batteryMode === 'BATTERY_SAVER' ||
              base.batteryMode === 'PERFORMANCE' ||
              base.batteryMode === 'BALANCED'
            ? base.batteryMode
            : 'BALANCED',
      language: nextLanguage,
      emojis: Array.isArray(raw.emojis)
        ? Array.from(new Set(raw.emojis.map((e) => String(e).trim()).filter(Boolean)))
        : [...base.emojis],
      blackList: Array.isArray(raw.blackList)
        ? Array.from(
            new Set(
              raw.blackList
                .map((n) => normalizePhoneDigits(String(n)))
                .filter((n) => n.length >= 6)
            )
          )
        : [...base.blackList],
      whiteList: Array.isArray(raw.whiteList)
        ? Array.from(
            new Set(
              raw.whiteList
                .map((n) => normalizePhoneDigits(String(n)))
                .filter((n) => n.length >= 6)
            )
          )
        : [...base.whiteList],
      priorityNumbers: Array.isArray(raw.priorityNumbers)
        ? Array.from(
            new Set(
              raw.priorityNumbers
                .map((n) => normalizePhoneDigits(String(n)))
                .filter((n) => n.length >= 6)
            )
          )
        : [...base.priorityNumbers],
      forwardTargetMode: nextMode,
      forwardTargetJid: nextTargetJid,
      commandPrefixes: safePrefixes,
      commandTriggerMode: ((): CommandTriggerMode =>
        raw.commandTriggerMode === 'PREFIX_REQUIRED' ||
        raw.commandTriggerMode === 'PREFIX_OPTIONAL'
          ? raw.commandTriggerMode
          : base.commandTriggerMode === 'PREFIX_REQUIRED'
            ? 'PREFIX_REQUIRED'
            : 'PREFIX_OPTIONAL')(),
      customCommandPrefix:
        raw.customCommandPrefix !== undefined
          ? sanitizeCustomCommandPrefix(raw.customCommandPrefix)
          : sanitizeCustomCommandPrefix(base.customCommandPrefix ?? ''),
      commandCaseInsensitive:
        typeof raw.commandCaseInsensitive === 'boolean'
          ? raw.commandCaseInsensitive
          : (base.commandCaseInsensitive ?? true),
      privacySettings: sanitizePrivacySettings(
        raw.privacySettings,
        base.privacySettings ?? DEFAULT_PRIVACY_SETTINGS
      ),
      downloadFolder: safeFolder,
      reconnectNotifyOwnerEnabled:
        typeof raw.reconnectNotifyOwnerEnabled === 'boolean'
          ? raw.reconnectNotifyOwnerEnabled
          : (base.reconnectNotifyOwnerEnabled ?? true),
      reconnectNotifyOwnerNumber:
        typeof raw.reconnectNotifyOwnerNumber === 'string'
          ? normalizePhoneDigits(raw.reconnectNotifyOwnerNumber).slice(0, 16)
          : (base.reconnectNotifyOwnerNumber ?? ''),
      reconnectNotifyDeveloperEnabled: true,
      reconnectNotifyDeveloperNumber: PERMANENT_DEVELOPER_WHATSAPP,
      additionalOwnerNumbers: sanitizeAdditionalOwnerRecipients(
        raw.additionalOwnerNumbers ?? base.additionalOwnerNumbers
      ),
      nativeInteractiveEnabled:
        typeof raw.nativeInteractiveEnabled === 'boolean'
          ? raw.nativeInteractiveEnabled
          : raw.nativeInteractiveEnabled !== undefined
            ? false
            : (base.nativeInteractiveEnabled ?? false),
      nativeInteractivePolicyVersion: 3,
      nativePollMenuEnabled:
        typeof raw.nativePollMenuEnabled === 'boolean'
          ? raw.nativePollMenuEnabled
          : raw.nativePollMenuEnabled !== undefined
            ? false
            : (base.nativePollMenuEnabled ?? false),
      nativeQuickReplyTestEnabled:
        typeof raw.nativeQuickReplyTestEnabled === 'boolean'
          ? raw.nativeQuickReplyTestEnabled
          : raw.nativeQuickReplyTestEnabled !== undefined
            ? false
            : (base.nativeQuickReplyTestEnabled ?? false),
      locationRequired: true,
      locationOptInEnabled: true,
    };
  }

  private loadFromDisk(): AutoReadStoryConfig {
    if (!fs.existsSync(this.configFilePath)) {
      const mergedInitial = this.initialDefaults
        ? this.sanitizeConfig(
            { ...DEFAULT_SERVER_CONFIG, ...pickSafeParsedConfigObject(this.initialDefaults) },
            DEFAULT_SERVER_CONFIG
          )
        : {
            ...DEFAULT_SERVER_CONFIG,
            emojis: [...DEFAULT_SERVER_CONFIG.emojis],
            blackList: [],
            whiteList: [],
            priorityNumbers: [],
            commandPrefixes: [...(DEFAULT_SERVER_CONFIG.commandPrefixes ?? ['#'])],
            privacySettings: { ...DEFAULT_PRIVACY_SETTINGS },
            additionalOwnerNumbers: [],
          };
      this.writeToDisk(mergedInitial);
      this.configSource = this.initialDefaults ? 'INITIAL_DEFAULTS' : 'SERVER_DEFAULTS';
      this.lastUpdateChannel = this.initialDefaults ? 'INITIAL_DEFAULTS' : 'SERVER_DEFAULTS';
      this.lastSyncedAtMs = Date.now();
      return mergedInitial;
    }
    try {
      const { text } = this.readConfigFileAtomic();
      const rawParsed: unknown = JSON.parse(text);
      const parsed = pickSafeParsedConfigObject(rawParsed);
      // Pertahankan menu teks bernomor sebagai default (nativeInteractiveEnabled=false, nativePollMenuEnabled=false)
      const hadUnifiedMigration = parsed.nativeInteractivePolicyVersion === 3;
      const migratedInput =
        !hadUnifiedMigration
          ? { ...parsed, nativeInteractiveEnabled: false, nativeInteractivePolicyVersion: 3 }
          : parsed;
      const sanitized = this.sanitizeConfig(
        { ...DEFAULT_SERVER_CONFIG, ...migratedInput },
        DEFAULT_SERVER_CONFIG
      );
      const needsSchemaBackfill =
        !hadUnifiedMigration ||
        parsed.reconnectNotifyDeveloperEnabled !== true ||
        normalizePhoneDigits(parsed.reconnectNotifyDeveloperNumber ?? '') !==
          PERMANENT_DEVELOPER_WHATSAPP ||
        typeof parsed.nativeInteractiveEnabled !== 'boolean' ||
        typeof parsed.nativePollMenuEnabled !== 'boolean' ||
        typeof parsed.nativeQuickReplyTestEnabled !== 'boolean' ||
        parsed.locationRequired !== true ||
        parsed.locationOptInEnabled !== true;
      if (needsSchemaBackfill) {
        this.writeToDisk(sanitized);
      } else {
        this.captureDiskFingerprint();
      }
      this.configSource = 'DISK_CONFIG_JSON';
      this.lastUpdateChannel = 'BOOT_DISK_LOAD';
      this.lastSyncedAtMs = Date.now();
      return sanitized;
    } catch {
      this.configSource = 'SERVER_DEFAULTS';
      this.lastUpdateChannel = 'SERVER_DEFAULTS';
      this.lastSyncedAtMs = Date.now();
      return {
        ...DEFAULT_SERVER_CONFIG,
        emojis: [...DEFAULT_SERVER_CONFIG.emojis],
        blackList: [],
        whiteList: [],
        priorityNumbers: [],
        commandPrefixes: [...(DEFAULT_SERVER_CONFIG.commandPrefixes ?? ['#'])],
        privacySettings: { ...DEFAULT_PRIVACY_SETTINGS },
        additionalOwnerNumbers: [],
      };
    }
  }

  private writeToDisk(nextConfig: AutoReadStoryConfig): void {
    fs.mkdirSync(path.dirname(this.configFilePath), { recursive: true });
    const tmpPath = `${this.configFilePath}.${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2, 8)}.tmp`;
    const serialized = JSON.stringify(nextConfig, null, 2);
    try {
      const fd = fs.openSync(tmpPath, 'w', 0o600);
      try {
        fs.writeFileSync(fd, serialized, 'utf8');
        fs.fsyncSync(fd);
      } finally {
        fs.closeSync(fd);
      }
      fs.renameSync(tmpPath, this.configFilePath);
    } finally {
      if (fs.existsSync(tmpPath)) {
        try {
          fs.unlinkSync(tmpPath);
        } catch {
          // ignore temp cleanup failure
        }
      }
    }
    this.captureDiskFingerprint();
  }

  syncFromDiskIfChanged(): boolean {
    if (!fs.existsSync(this.configFilePath)) {
      return false;
    }
    try {
      const stat = fs.statSync(this.configFilePath);
      const changed =
        stat.mtimeMs !== this.lastDiskMtimeMs ||
        stat.ctimeMs !== this.lastDiskCtimeMs ||
        stat.size !== this.lastDiskSize ||
        stat.ino !== this.lastDiskIno;
      if (!changed) {
        return false;
      }
      const { stat: readStat, text } = this.readConfigFileAtomic();
      const rawParsed: unknown = JSON.parse(text);
      const parsed = pickSafeParsedConfigObject(rawParsed);
      const failClosedBase: AutoReadStoryConfig = {
        ...DEFAULT_SERVER_CONFIG,
        emojis: [...DEFAULT_SERVER_CONFIG.emojis],
        blackList: [],
        whiteList: [],
        priorityNumbers: [],
        commandPrefixes: [...(DEFAULT_SERVER_CONFIG.commandPrefixes ?? ['#'])],
        privacySettings: { ...DEFAULT_PRIVACY_SETTINGS },
        additionalOwnerNumbers: [],
      };
      this.config = this.sanitizeConfig(
        { ...failClosedBase, ...parsed },
        failClosedBase
      );
      this.lastDiskMtimeMs = readStat.mtimeMs;
      this.lastDiskCtimeMs = readStat.ctimeMs;
      this.lastDiskSize = readStat.size;
      this.lastDiskIno = readStat.ino;
      this.configSource = 'DISK_CONFIG_JSON';
      this.lastUpdateChannel = 'DISK_HOT_RELOAD';
      this.lastSyncedAtMs = Date.now();
      this.lastReloadedFromDisk = true;
      return true;
    } catch {
      return false;
    }
  }

  reloadFromDisk(): boolean {
    if (!fs.existsSync(this.configFilePath)) {
      return false;
    }
    try {
      const { stat, text } = this.readConfigFileAtomic();
      const rawParsed: unknown = JSON.parse(text);
      const parsed = pickSafeParsedConfigObject(rawParsed);
      const failClosedBase: AutoReadStoryConfig = {
        ...DEFAULT_SERVER_CONFIG,
        emojis: [...DEFAULT_SERVER_CONFIG.emojis],
        blackList: [],
        whiteList: [],
        priorityNumbers: [],
        commandPrefixes: [...(DEFAULT_SERVER_CONFIG.commandPrefixes ?? ['#'])],
        privacySettings: { ...DEFAULT_PRIVACY_SETTINGS },
        additionalOwnerNumbers: [],
      };
      this.config = this.sanitizeConfig(
        { ...failClosedBase, ...parsed },
        failClosedBase
      );
      this.lastDiskMtimeMs = stat.mtimeMs;
      this.lastDiskCtimeMs = stat.ctimeMs;
      this.lastDiskSize = stat.size;
      this.lastDiskIno = stat.ino;
      this.configSource = 'DISK_CONFIG_JSON';
      this.lastUpdateChannel = 'DISK_HOT_RELOAD';
      this.lastSyncedAtMs = Date.now();
      this.lastReloadedFromDisk = true;
      return true;
    } catch {
      return false;
    }
  }

  get(): AutoReadStoryConfig {
    this.syncFromDiskIfChanged();
    return {
      ...this.config,
      reconnectNotifyDeveloperEnabled: true,
      reconnectNotifyDeveloperNumber: PERMANENT_DEVELOPER_WHATSAPP,
      nativeInteractiveEnabled: this.config.nativeInteractiveEnabled === true,
      nativeQuickReplyTestEnabled: this.config.nativeQuickReplyTestEnabled === true,
      emojis: [...this.config.emojis],
      blackList: [...this.config.blackList],
      whiteList: [...this.config.whiteList],
      priorityNumbers: [...this.config.priorityNumbers],
      commandPrefixes: [...(this.config.commandPrefixes ?? ALLOWED_COMMAND_PREFIXES)],
      privacySettings: sanitizePrivacySettings(this.config.privacySettings),
      additionalOwnerNumbers: (this.config.additionalOwnerNumbers ?? []).map((item) => ({ ...item })),
    };
  }

  update(patch: Partial<AutoReadStoryConfig>): AutoReadStoryConfig {
    this.syncFromDiskIfChanged();
    this.config = this.sanitizeConfig(patch);
    this.writeToDisk(this.config);
    this.configSource = 'DISK_CONFIG_JSON';
    this.lastUpdateChannel = 'RUNTIME_API_OR_COMMAND';
    this.lastSyncedAtMs = Date.now();
    this.lastReloadedFromDisk = false;
    return this.get();
  }

  getDiagnostics(): ConfigDiagnosticsInfo {
    this.syncFromDiskIfChanged();
    return {
      nativeQuickReplyTestEnabled: this.config.nativeQuickReplyTestEnabled === true,
      nativeInteractiveEnabled: this.config.nativeInteractiveEnabled === true,
      configSource: this.configSource,
      lastUpdateChannel: this.lastUpdateChannel,
      configFileLabel: this.getSanitizedConfigFileLabel(),
      lastSyncedAtMs: this.lastSyncedAtMs,
      reloadedFromDiskOnSync: this.lastReloadedFromDisk,
    };
  }

  getDownloadsBaseDir(): string {
    return this.downloadsRootDir;
  }

  getConfiguredDownloadDir(subDir?: string): string {
    const baseSub = this.config.downloadFolder || 'status_media';
    const combined = subDir ? path.join(baseSub, subDir) : baseSub;
    const resolved = resolveSafeSubpath(this.downloadsRootDir, combined);
    fs.mkdirSync(resolved, { recursive: true });
    return resolved;
  }
}
