import crypto from 'node:crypto';
import { decryptBackupBundle, type SmartResponderSnapshot } from './smartResponder.ts';
import type { GeminiSmartAutoReplySettings } from './geminiAutoReplyManager.ts';
import type {
  AutoReadStoryConfig,
  AutomationWorkflow,
  ConfigProfile,
  ContactMonitorEntry,
  ForwardTargetMode,
  ForwardingRule,
  GroupProtectionSettings,
  KeywordAlertRule,
  MessageTemplateItem,
  PriorityContactEntry,
  PrivateForwardDestination,
  PrivateForwardMediaFilter,
} from './types.ts';

export const CONFIG_MIGRATION_FORMAT = 'CUYARA_CORE_CONFIG_MIGRATION_V1' as const;
export const CONFIG_MIGRATION_AAD = 'com.cuyara.core:config-migration:v1' as const;
export const CONFIG_MIGRATION_SCHEMA_VERSION = 1 as const;
const MIN_PASSPHRASE_LENGTH = 8;
const MAX_PASSPHRASE_LENGTH = 128;

export type ConfigMigrationErrorCode =
  | 'UNSUPPORTED_FORMAT'
  | 'CORRUPT_FILE'
  | 'WRONG_PASSPHRASE'
  | 'INVALID_PASSPHRASE'
  | 'EMPTY_PAYLOAD'
  | 'SENSITIVE_DATA_BLOCKED'
  | 'APPLY_FAILED';

export class ConfigMigrationError extends Error {
  readonly code: ConfigMigrationErrorCode;

  constructor(code: ConfigMigrationErrorCode, message: string) {
    super(message);
    this.name = 'ConfigMigrationError';
    this.code = code;
  }
}

export type MigrationSectionId =
  | 'config'
  | 'priorityEntries'
  | 'keywordAlerts'
  | 'contactMonitors'
  | 'groupSettings'
  | 'templates'
  | 'profiles'
  | 'forwarding'
  | 'workflows'
  | 'smartResponder'
  | 'geminiAutoReply'
  | 'opsToolkit'
  | 'privateForwarder'
  | 'personalReminderTodo'
  | 'pluginConfigs';

export const ALL_MIGRATION_SECTIONS: MigrationSectionId[] = [
  'config',
  'priorityEntries',
  'keywordAlerts',
  'contactMonitors',
  'groupSettings',
  'templates',
  'profiles',
  'forwarding',
  'workflows',
  'smartResponder',
  'geminiAutoReply',
  'opsToolkit',
  'privateForwarder',
  'personalReminderTodo',
  'pluginConfigs',
];

const SECTION_LABELS: Record<MigrationSectionId, string> = {
  config: 'Pengaturan Inti Bot',
  priorityEntries: 'Kontak Prioritas',
  keywordAlerts: 'Keyword Alert',
  contactMonitors: 'Monitor Kontak',
  groupSettings: 'Pengaturan Grup',
  templates: 'Template Pesan',
  profiles: 'Profil Konfigurasi',
  forwarding: 'Forwarding Rules',
  workflows: 'Automation Workflows',
  smartResponder: 'Smart Auto-Responder',
  geminiAutoReply: 'Persona AI Auto-Reply',
  opsToolkit: 'Ops Toolkit & Reminder',
  privateForwarder: 'Private Chat Forwarder',
  personalReminderTodo: 'Personal Reminder & To-Do',
  pluginConfigs: 'Konfigurasi Plugin',
};

export type MigrationConflictStrategy =
  | 'SKIP_EXISTING'
  | 'OVERWRITE'
  | 'RENAME_DUPLICATES'
  | 'REPLACE_ALL';

export interface EncryptedConfigMigrationEnvelope {
  format: typeof CONFIG_MIGRATION_FORMAT;
  schemaVersion: typeof CONFIG_MIGRATION_SCHEMA_VERSION;
  algorithm: 'aes-256-gcm';
  kdf: 'scrypt';
  aad: typeof CONFIG_MIGRATION_AAD;
  sourceProduct: string;
  targetPackage: 'com.cuyara.core';
  createdAtIso: string;
  excludesAuthSession: true;
  excludesSecrets: true;
  saltB64: string;
  ivB64: string;
  authTagB64: string;
  ciphertextB64: string;
}

export interface MigrationForwardingConfig {
  defaultMode: ForwardTargetMode;
  defaultTargetJid: string;
  rules: ForwardingRule[];
}

export interface MigrationOpsToolkitConfig {
  deviceHealthSettings?: Record<string, unknown>;
  reminders?: Array<Record<string, unknown>>;
  cashEntries?: Array<Record<string, unknown>>;
}

export interface MigrationPrivateForwarderConfig {
  enabled: boolean;
  destinations: PrivateForwardDestination[];
  mediaFilter: PrivateForwardMediaFilter;
  excludedDigits: string[];
}

export interface MigrationPersonalReminderTodoConfig {
  ownerNotificationJid: string;
  defaultChannel: 'WHATSAPP_OWNER' | 'ANDROID_LOCAL' | 'BOTH';
  timeZone: string;
  reminders: Array<Record<string, unknown>>;
  todos: Array<Record<string, unknown>>;
}

export type MigrationPluginConfigs = Record<
  string,
  {
    enabled?: boolean;
    config?: Record<string, unknown>;
  }
>;

export interface ConfigMigrationState {
  config: AutoReadStoryConfig;
  priorityEntries: PriorityContactEntry[];
  keywordAlerts: KeywordAlertRule[];
  contactMonitors: ContactMonitorEntry[];
  groupSettings: GroupProtectionSettings;
  templates: MessageTemplateItem[];
  profiles: ConfigProfile[];
  forwarding: MigrationForwardingConfig;
  workflows: AutomationWorkflow[];
  smartResponder: SmartResponderSnapshot;
  geminiAutoReply: Partial<GeminiSmartAutoReplySettings>;
  opsToolkit: MigrationOpsToolkitConfig;
  privateForwarder: MigrationPrivateForwarderConfig;
  personalReminderTodo: MigrationPersonalReminderTodoConfig;
  pluginConfigs: MigrationPluginConfigs;
}

export interface ConfigMigrationPayload {
  schemaVersion: number;
  sourceProduct: string;
  targetPackage: 'com.cuyara.core';
  exportedAtMs: number;
  excludesAuthSession: true;
  excludesSecrets: true;
  config?: Partial<AutoReadStoryConfig>;
  priorityEntries?: PriorityContactEntry[];
  keywordAlerts?: KeywordAlertRule[];
  contactMonitors?: ContactMonitorEntry[];
  groupSettings?: Partial<GroupProtectionSettings>;
  templates?: MessageTemplateItem[];
  profiles?: ConfigProfile[];
  forwarding?: Partial<MigrationForwardingConfig>;
  workflows?: AutomationWorkflow[];
  smartResponder?: Partial<SmartResponderSnapshot>;
  geminiAutoReply?: Partial<GeminiSmartAutoReplySettings>;
  opsToolkit?: MigrationOpsToolkitConfig;
  privateForwarder?: Partial<MigrationPrivateForwarderConfig>;
  personalReminderTodo?: Partial<MigrationPersonalReminderTodoConfig>;
  pluginConfigs?: MigrationPluginConfigs;
}

export interface MigrationConflictItem {
  section: MigrationSectionId;
  sectionLabel: string;
  key: string;
  label: string;
  currentSummary: string;
  incomingSummary: string;
}

export interface MigrationSectionPreview {
  section: MigrationSectionId;
  label: string;
  incomingCount: number;
  currentCount: number;
  conflictCount: number;
}

export interface ConfigMigrationPreviewReport {
  valid: boolean;
  sourceFormat: 'CUYARA_CORE_CONFIG_MIGRATION_V1' | 'CUYARA_ENC_BACKUP_V1' | 'PLAIN_PAYLOAD';
  sourceProduct: string;
  schemaVersion: number;
  exportedAtMs: number | null;
  excludesAuthSession: true;
  excludesSecrets: true;
  availableSections: MigrationSectionPreview[];
  conflicts: MigrationConflictItem[];
  warnings: string[];
}

export interface ConfigMigrationApplySummary {
  strategy: MigrationConflictStrategy;
  sourceFormat: 'CUYARA_CORE_CONFIG_MIGRATION_V1' | 'CUYARA_ENC_BACKUP_V1' | 'PLAIN_PAYLOAD';
  appliedSections: MigrationSectionId[];
  addedCount: number;
  overwrittenCount: number;
  skippedCount: number;
  renamedCount: number;
  conflictsResolved: number;
  warnings: string[];
}

const FORBIDDEN_SENSITIVE_KEY_EXACT = new Set([
  'auth_info_baileys',
  'authinfo',
  'creds',
  'noisekey',
  'signedidentitykey',
  'signedprekey',
  'advsecretkey',
  'myappidkey',
  'pairingcode',
  'qrdataurl',
  'ownerlock',
  'users',
  'apikey',
  'geminiapikey',
  'secretkey',
  'masterkey',
  'sessiontoken',
  'ownertoken',
  'passwordhash',
  'encryptionpassphrase',
  'webhooksecret',
  'secretheader',
  'lantokens',
  'cuyara_master',
  '.cuyara_master.key',
  'creds.json',
]);

const FORBIDDEN_SENSITIVE_KEY_SUBSTR =
  /(auth_info_baileys|noisekey|signedidentitykey|signedprekey|advsecretkey|pairingcode|ownerlock|apikey|secretkey|masterkey|sessiontoken|ownertoken|passwordhash|encryptionpassphrase|webhooksecret|secretheader|\.cuyara_master\.key|creds\.json)/i;

const FORBIDDEN_VALUE_PATTERN =
  /(\.cuyara_master\.key|auth_info_baileys|noiseKey|signedIdentityKey|signedPreKey|advSecretKey)/i;

export function assertNoSensitiveSessionOrCredentialData(
  value: unknown,
  pathTrail = 'root',
  depth = 0
): void {
  if (depth > 16 || value === null || value === undefined) return;
  if (typeof value === 'string') {
    if (FORBIDDEN_VALUE_PATTERN.test(value)) {
      throw new ConfigMigrationError(
        'SENSITIVE_DATA_BLOCKED',
        `Migrasi ditolak: terdeteksi referensi sesi WhatsApp atau kunci master sensitif pada "${pathTrail}".`
      );
    }
    return;
  }
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i += 1) {
      assertNoSensitiveSessionOrCredentialData(value[i], `${pathTrail}[${i}]`, depth + 1);
    }
    return;
  }
  if (typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    for (const [k, v] of Object.entries(obj)) {
      const lower = k.trim().toLowerCase();
      if (FORBIDDEN_SENSITIVE_KEY_EXACT.has(lower) || FORBIDDEN_SENSITIVE_KEY_SUBSTR.test(k)) {
        throw new ConfigMigrationError(
          'SENSITIVE_DATA_BLOCKED',
          `Migrasi ditolak: field sensitif "${pathTrail}.${k}" (sesi WhatsApp / kredensial / API key) tidak diizinkan dalam bundel migrasi konfigurasi.`
        );
      }
      assertNoSensitiveSessionOrCredentialData(v, `${pathTrail}.${k}`, depth + 1);
    }
  }
}

function summarizeValue(val: unknown): string {
  if (val === null || val === undefined) return '(kosong)';
  if (typeof val === 'string') return val.length > 60 ? `${val.slice(0, 57)}...` : val;
  if (typeof val === 'number' || typeof val === 'boolean') return String(val);
  try {
    const raw = JSON.stringify(val);
    return raw.length > 60 ? `${raw.slice(0, 57)}...` : raw;
  } catch {
    return '[objek]';
  }
}

function extractNormalizedSections(
  rawObj: Record<string, unknown>
): { payload: ConfigMigrationPayload; warnings: string[] } {
  assertNoSensitiveSessionOrCredentialData(rawObj);
  const warnings: string[] = [];

  // Normalize workflows whether provided directly or inside workflowsSnapshot
  let workflows: AutomationWorkflow[] | undefined;
  if (Array.isArray(rawObj.workflows)) {
    workflows = rawObj.workflows as AutomationWorkflow[];
  } else if (
    rawObj.workflowsSnapshot &&
    typeof rawObj.workflowsSnapshot === 'object' &&
    Array.isArray((rawObj.workflowsSnapshot as { workflows?: unknown }).workflows)
  ) {
    workflows = (rawObj.workflowsSnapshot as { workflows: AutomationWorkflow[] }).workflows;
  }

  // Normalize plugin configs whether provided directly or inside pluginsSnapshot
  let pluginConfigs: MigrationPluginConfigs | undefined;
  if (rawObj.pluginConfigs && typeof rawObj.pluginConfigs === 'object' && !Array.isArray(rawObj.pluginConfigs)) {
    pluginConfigs = rawObj.pluginConfigs as MigrationPluginConfigs;
  } else if (
    rawObj.pluginsSnapshot &&
    typeof rawObj.pluginsSnapshot === 'object' &&
    Array.isArray((rawObj.pluginsSnapshot as { plugins?: unknown }).plugins)
  ) {
    const map: MigrationPluginConfigs = {};
    for (const p of (rawObj.pluginsSnapshot as { plugins: Array<Record<string, unknown>> }).plugins) {
      const id = String(p?.id ?? '').trim();
      if (!id) continue;
      map[id] = {
        enabled: typeof p.enabled === 'boolean' ? p.enabled : undefined,
        config:
          p.config && typeof p.config === 'object' && !Array.isArray(p.config)
            ? (p.config as Record<string, unknown>)
            : {},
      };
    }
    pluginConfigs = map;
  }

  // Strip volatile history arrays from forwarding snapshot if coming from legacy BackupBundlePayload
  let forwarding: Partial<MigrationForwardingConfig> | undefined;
  if (rawObj.forwarding && typeof rawObj.forwarding === 'object' && !Array.isArray(rawObj.forwarding)) {
    const fw = rawObj.forwarding as Record<string, unknown>;
    forwarding = {
      defaultMode:
        fw.defaultMode === 'NUMBER' || fw.defaultMode === 'GROUP' || fw.defaultMode === 'OWNER'
          ? fw.defaultMode
          : undefined,
      defaultTargetJid: typeof fw.defaultTargetJid === 'string' ? fw.defaultTargetJid : undefined,
      rules: Array.isArray(fw.rules) ? (fw.rules as ForwardingRule[]) : undefined,
    };
  }

  // Strip runtime counters/logs from geminiAutoReply
  let geminiAutoReply: Partial<GeminiSmartAutoReplySettings> | undefined;
  if (
    rawObj.geminiAutoReply &&
    typeof rawObj.geminiAutoReply === 'object' &&
    !Array.isArray(rawObj.geminiAutoReply)
  ) {
    const g = rawObj.geminiAutoReply as Record<string, unknown>;
    geminiAutoReply = {
      enabled: typeof g.enabled === 'boolean' ? g.enabled : undefined,
      tone: typeof g.tone === 'string' ? (g.tone as GeminiSmartAutoReplySettings['tone']) : undefined,
      customPersona: typeof g.customPersona === 'string' ? g.customPersona : undefined,
      businessContext: typeof g.businessContext === 'string' ? g.businessContext : undefined,
      scope:
        g.scope === 'all' || g.scope === 'group' || g.scope === 'private' ? g.scope : undefined,
      cooldownSec: typeof g.cooldownSec === 'number' ? g.cooldownSec : undefined,
      maxReplySentences: typeof g.maxReplySentences === 'number' ? g.maxReplySentences : undefined,
      language:
        g.language === 'auto' || g.language === 'id' || g.language === 'en' ? g.language : undefined,
      includeSenderName: typeof g.includeSenderName === 'boolean' ? g.includeSenderName : undefined,
      skipOwner: typeof g.skipOwner === 'boolean' ? g.skipOwner : undefined,
      excludedNumbers: Array.isArray(g.excludedNumbers)
        ? g.excludedNumbers.map((x) => String(x))
        : undefined,
    };
  }

  // Strip volatile logs from privateForwarder
  let privateForwarder: Partial<MigrationPrivateForwarderConfig> | undefined;
  if (
    rawObj.privateForwarder &&
    typeof rawObj.privateForwarder === 'object' &&
    !Array.isArray(rawObj.privateForwarder)
  ) {
    const pf = rawObj.privateForwarder as Record<string, unknown>;
    privateForwarder = {
      enabled: typeof pf.enabled === 'boolean' ? pf.enabled : undefined,
      destinations: Array.isArray(pf.destinations)
        ? (pf.destinations as PrivateForwardDestination[])
        : undefined,
      mediaFilter:
        pf.mediaFilter && typeof pf.mediaFilter === 'object'
          ? (pf.mediaFilter as PrivateForwardMediaFilter)
          : undefined,
      excludedDigits: Array.isArray(pf.excludedDigits)
        ? pf.excludedDigits.map((x) => String(x))
        : undefined,
    };
  }

  // Strip logs from personalReminderTodo
  let personalReminderTodo: Partial<MigrationPersonalReminderTodoConfig> | undefined;
  if (
    rawObj.personalReminderTodo &&
    typeof rawObj.personalReminderTodo === 'object' &&
    !Array.isArray(rawObj.personalReminderTodo)
  ) {
    const pr = rawObj.personalReminderTodo as Record<string, unknown>;
    personalReminderTodo = {
      ownerNotificationJid:
        typeof pr.ownerNotificationJid === 'string' ? pr.ownerNotificationJid : undefined,
      defaultChannel:
        pr.defaultChannel === 'WHATSAPP_OWNER' ||
        pr.defaultChannel === 'ANDROID_LOCAL' ||
        pr.defaultChannel === 'BOTH'
          ? pr.defaultChannel
          : undefined,
      timeZone: typeof pr.timeZone === 'string' ? pr.timeZone : undefined,
      reminders: Array.isArray(pr.reminders)
        ? (pr.reminders as Array<Record<string, unknown>>)
        : undefined,
      todos: Array.isArray(pr.todos) ? (pr.todos as Array<Record<string, unknown>>) : undefined,
    };
  }

  // Normalize opsToolkit
  let opsToolkit: MigrationOpsToolkitConfig | undefined;
  if (rawObj.opsToolkit && typeof rawObj.opsToolkit === 'object' && !Array.isArray(rawObj.opsToolkit)) {
    const ops = rawObj.opsToolkit as Record<string, unknown>;
    opsToolkit = {
      deviceHealthSettings:
        ops.deviceHealthSettings && typeof ops.deviceHealthSettings === 'object'
          ? (ops.deviceHealthSettings as Record<string, unknown>)
          : undefined,
      reminders: Array.isArray(ops.reminders)
        ? (ops.reminders as Array<Record<string, unknown>>)
        : undefined,
      cashEntries: Array.isArray(ops.cashEntries)
        ? (ops.cashEntries as Array<Record<string, unknown>>)
        : undefined,
    };
  }

  const sourceProduct = String(
    rawObj.sourceProduct ?? (rawObj.workflowsSnapshot ? 'WA AGENT Lite Backup' : 'WA AGENT')
  ).trim();
  if (/lite/i.test(sourceProduct) || rawObj.workflowsSnapshot !== undefined) {
    warnings.push(
      'Arsip berasal dari WA AGENT Lite / format backup v1-v2. Hanya konfigurasi dan workflow yang diizinkan yang dimigrasikan; sesi WhatsApp dan kredensial tetap terisolasi.'
    );
  }

  const payload: ConfigMigrationPayload = {
    schemaVersion: Number(rawObj.schemaVersion ?? CONFIG_MIGRATION_SCHEMA_VERSION) || 1,
    sourceProduct,
    targetPackage: 'com.cuyara.core',
    exportedAtMs: Number(rawObj.exportedAtMs ?? Date.now()) || Date.now(),
    excludesAuthSession: true,
    excludesSecrets: true,
    config:
      rawObj.config && typeof rawObj.config === 'object' && !Array.isArray(rawObj.config)
        ? {
            ...(rawObj.config as Partial<AutoReadStoryConfig>),
            locationRequired: true,
            locationOptInEnabled: true,
          }
        : undefined,
    priorityEntries: Array.isArray(rawObj.priorityEntries)
      ? (rawObj.priorityEntries as PriorityContactEntry[])
      : undefined,
    keywordAlerts: Array.isArray(rawObj.keywordAlerts)
      ? (rawObj.keywordAlerts as KeywordAlertRule[])
      : undefined,
    contactMonitors: Array.isArray(rawObj.contactMonitors)
      ? (rawObj.contactMonitors as ContactMonitorEntry[])
      : undefined,
    groupSettings:
      rawObj.groupSettings &&
      typeof rawObj.groupSettings === 'object' &&
      !Array.isArray(rawObj.groupSettings)
        ? (rawObj.groupSettings as Partial<GroupProtectionSettings>)
        : undefined,
    templates: Array.isArray(rawObj.templates)
      ? (rawObj.templates as MessageTemplateItem[])
      : undefined,
    profiles: Array.isArray(rawObj.profiles) ? (rawObj.profiles as ConfigProfile[]) : undefined,
    forwarding,
    workflows,
    smartResponder:
      rawObj.smartResponder &&
      typeof rawObj.smartResponder === 'object' &&
      !Array.isArray(rawObj.smartResponder)
        ? (rawObj.smartResponder as Partial<SmartResponderSnapshot>)
        : undefined,
    geminiAutoReply,
    opsToolkit,
    privateForwarder,
    personalReminderTodo,
    pluginConfigs,
  };

  return { payload, warnings };
}

export function buildSafeMigrationPayload(params: {
  currentState: ConfigMigrationState;
  sourceProduct?: string;
  includeSections?: MigrationSectionId[];
}): ConfigMigrationPayload {
  const allowedSet = new Set<MigrationSectionId>(
    Array.isArray(params.includeSections) && params.includeSections.length > 0
      ? params.includeSections.filter((s) => ALL_MIGRATION_SECTIONS.includes(s))
      : ALL_MIGRATION_SECTIONS
  );

  const s = params.currentState;
  const payload: ConfigMigrationPayload = {
    schemaVersion: CONFIG_MIGRATION_SCHEMA_VERSION,
    sourceProduct: params.sourceProduct?.trim() || 'WA AGENT',
    targetPackage: 'com.cuyara.core',
    exportedAtMs: Date.now(),
    excludesAuthSession: true,
    excludesSecrets: true,
  };

  if (allowedSet.has('config')) payload.config = { ...s.config };
  if (allowedSet.has('priorityEntries')) payload.priorityEntries = s.priorityEntries.map((e) => ({ ...e }));
  if (allowedSet.has('keywordAlerts')) payload.keywordAlerts = s.keywordAlerts.map((k) => ({ ...k }));
  if (allowedSet.has('contactMonitors')) payload.contactMonitors = s.contactMonitors.map((m) => ({ ...m }));
  if (allowedSet.has('groupSettings')) payload.groupSettings = { ...s.groupSettings };
  if (allowedSet.has('templates')) payload.templates = s.templates.map((t) => ({ ...t }));
  if (allowedSet.has('profiles')) payload.profiles = s.profiles.map((p) => ({ ...p, config: { ...p.config } }));
  if (allowedSet.has('forwarding')) {
    payload.forwarding = {
      defaultMode: s.forwarding.defaultMode,
      defaultTargetJid: s.forwarding.defaultTargetJid,
      rules: s.forwarding.rules.map((r) => ({ ...r })),
    };
  }
  if (allowedSet.has('workflows')) {
    payload.workflows = s.workflows.map((w) => ({
      ...w,
      conditions: w.conditions.map((c) => ({ ...c })),
      actions: w.actions.map((a) => ({ ...a })),
    }));
  }
  if (allowedSet.has('smartResponder')) {
    payload.smartResponder = {
      rules: s.smartResponder.rules.map((r) => ({ ...r, keywords: [...r.keywords] })),
      afk: { ...s.smartResponder.afk },
      businessHours: {
        ...s.smartResponder.businessHours,
        activeDays: [...s.smartResponder.businessHours.activeDays],
      },
    };
  }
  if (allowedSet.has('geminiAutoReply')) {
    payload.geminiAutoReply = {
      enabled: s.geminiAutoReply.enabled,
      tone: s.geminiAutoReply.tone,
      customPersona: s.geminiAutoReply.customPersona,
      businessContext: s.geminiAutoReply.businessContext,
      scope: s.geminiAutoReply.scope,
      cooldownSec: s.geminiAutoReply.cooldownSec,
      maxReplySentences: s.geminiAutoReply.maxReplySentences,
      language: s.geminiAutoReply.language,
      includeSenderName: s.geminiAutoReply.includeSenderName,
      skipOwner: s.geminiAutoReply.skipOwner,
      excludedNumbers: Array.isArray(s.geminiAutoReply.excludedNumbers)
        ? [...s.geminiAutoReply.excludedNumbers]
        : [],
    };
  }
  if (allowedSet.has('opsToolkit')) {
    payload.opsToolkit = {
      deviceHealthSettings: s.opsToolkit.deviceHealthSettings
        ? { ...s.opsToolkit.deviceHealthSettings }
        : undefined,
      reminders: Array.isArray(s.opsToolkit.reminders)
        ? s.opsToolkit.reminders.map((r) => ({ ...r }))
        : [],
      cashEntries: Array.isArray(s.opsToolkit.cashEntries)
        ? s.opsToolkit.cashEntries.map((c) => ({ ...c }))
        : [],
    };
  }
  if (allowedSet.has('privateForwarder')) {
    payload.privateForwarder = {
      enabled: s.privateForwarder.enabled,
      destinations: s.privateForwarder.destinations.map((d) => ({ ...d })),
      mediaFilter: { ...s.privateForwarder.mediaFilter },
      excludedDigits: [...s.privateForwarder.excludedDigits],
    };
  }
  if (allowedSet.has('personalReminderTodo')) {
    payload.personalReminderTodo = {
      ownerNotificationJid: s.personalReminderTodo.ownerNotificationJid,
      defaultChannel: s.personalReminderTodo.defaultChannel,
      timeZone: s.personalReminderTodo.timeZone,
      reminders: s.personalReminderTodo.reminders.map((r) => ({ ...r })),
      todos: s.personalReminderTodo.todos.map((t) => ({ ...t })),
    };
  }
  if (allowedSet.has('pluginConfigs')) {
    const cleanMap: MigrationPluginConfigs = {};
    for (const [id, entry] of Object.entries(s.pluginConfigs)) {
      cleanMap[id] = {
        enabled: entry.enabled,
        config: entry.config ? { ...entry.config } : {},
      };
    }
    payload.pluginConfigs = cleanMap;
  }

  assertNoSensitiveSessionOrCredentialData(payload);
  return payload;
}

export function exportEncryptedConfigMigration(params: {
  currentState: ConfigMigrationState;
  passphrase: string;
  sourceProduct?: string;
  includeSections?: MigrationSectionId[];
}): { fileName: string; envelope: EncryptedConfigMigrationEnvelope } {
  const secret = String(params.passphrase ?? '');
  if (secret.length < MIN_PASSPHRASE_LENGTH) {
    throw new ConfigMigrationError(
      'INVALID_PASSPHRASE',
      `Passphrase migrasi minimal ${MIN_PASSPHRASE_LENGTH} karakter.`
    );
  }
  if (secret.length > MAX_PASSPHRASE_LENGTH) {
    throw new ConfigMigrationError(
      'INVALID_PASSPHRASE',
      `Passphrase migrasi maksimal ${MAX_PASSPHRASE_LENGTH} karakter.`
    );
  }

  const payload = buildSafeMigrationPayload({
    currentState: params.currentState,
    sourceProduct: params.sourceProduct,
    includeSections: params.includeSections,
  });

  const salt = crypto.randomBytes(16);
  const iv = crypto.randomBytes(12);
  const key = crypto.scryptSync(secret, salt, 32, { N: 16384, r: 8, p: 1 });
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  cipher.setAAD(Buffer.from(CONFIG_MIGRATION_AAD, 'utf8'));

  const plaintext = Buffer.from(JSON.stringify(payload), 'utf8');
  const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const authTag = cipher.getAuthTag();

  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  return {
    fileName: `cuyara-core-migration-${stamp}.cuyara.mig.enc`,
    envelope: {
      format: CONFIG_MIGRATION_FORMAT,
      schemaVersion: CONFIG_MIGRATION_SCHEMA_VERSION,
      algorithm: 'aes-256-gcm',
      kdf: 'scrypt',
      aad: CONFIG_MIGRATION_AAD,
      sourceProduct: payload.sourceProduct,
      targetPackage: 'com.cuyara.core',
      createdAtIso: new Date().toISOString(),
      excludesAuthSession: true,
      excludesSecrets: true,
      saltB64: salt.toString('base64'),
      ivB64: iv.toString('base64'),
      authTagB64: authTag.toString('base64'),
      ciphertextB64: encrypted.toString('base64'),
    },
  };
}

function decodeStrictBase64(raw: unknown, fieldName: string): Buffer {
  if (typeof raw !== 'string') {
    throw new ConfigMigrationError(
      'CORRUPT_FILE',
      `Header kriptografi "${fieldName}" hilang atau bukan string Base64.`
    );
  }
  const normalized = raw.replace(/\s+/g, '');
  if (!normalized || normalized.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(normalized)) {
    throw new ConfigMigrationError(
      'CORRUPT_FILE',
      `Struktur Base64 pada "${fieldName}" rusak atau terpotong.`
    );
  }
  return Buffer.from(normalized, 'base64');
}

function parseMigrationInputObject(envelopeOrPayload: unknown): Record<string, unknown> {
  let candidate: unknown = envelopeOrPayload;
  if (typeof candidate === 'string') {
    const cleaned = candidate.replace(/^\uFEFF/, '').trim();
    if (!cleaned) {
      throw new ConfigMigrationError('CORRUPT_FILE', 'Berkas migrasi kosong dan tidak berisi data.');
    }
    try {
      candidate = JSON.parse(cleaned);
    } catch {
      throw new ConfigMigrationError(
        'CORRUPT_FILE',
        'Berkas migrasi bukan JSON yang valid (kemungkinan rusak atau terpotong).'
      );
    }
  }
  if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) {
    throw new ConfigMigrationError('CORRUPT_FILE', 'Format berkas migrasi tidak valid.');
  }
  const obj = candidate as Record<string, unknown>;
  if (obj.envelope && typeof obj.envelope === 'object' && !Array.isArray(obj.envelope)) {
    return obj.envelope as Record<string, unknown>;
  }
  return obj;
}

function countExtractedSections(payload: ConfigMigrationPayload): number {
  const sections: unknown[] = [
    payload.config,
    payload.priorityEntries,
    payload.keywordAlerts,
    payload.contactMonitors,
    payload.groupSettings,
    payload.templates,
    payload.profiles,
    payload.forwarding,
    payload.workflows,
    payload.smartResponder,
    payload.geminiAutoReply,
    payload.opsToolkit,
    payload.privateForwarder,
    payload.personalReminderTodo,
    payload.pluginConfigs,
  ];
  return sections.filter((s) => s !== undefined).length;
}

export function decryptMigrationEnvelope(
  envelopeOrPayload: unknown,
  passphrase?: string
): {
  sourceFormat: 'CUYARA_CORE_CONFIG_MIGRATION_V1' | 'CUYARA_ENC_BACKUP_V1' | 'PLAIN_PAYLOAD';
  payload: ConfigMigrationPayload;
  warnings: string[];
} {
  const raw = parseMigrationInputObject(envelopeOrPayload);

  if (raw.format === CONFIG_MIGRATION_FORMAT) {
    if (
      raw.schemaVersion !== undefined &&
      (typeof raw.schemaVersion !== 'number' ||
        !Number.isInteger(raw.schemaVersion) ||
        raw.schemaVersion < 1 ||
        raw.schemaVersion > CONFIG_MIGRATION_SCHEMA_VERSION)
    ) {
      throw new ConfigMigrationError(
        'UNSUPPORTED_FORMAT',
        `Versi schema migrasi (${String(raw.schemaVersion)}) tidak didukung oleh WA AGENT ini.`
      );
    }
    const secret = String(passphrase ?? '');
    if (secret.length < MIN_PASSPHRASE_LENGTH || secret.length > MAX_PASSPHRASE_LENGTH) {
      throw new ConfigMigrationError(
        'INVALID_PASSPHRASE',
        'Passphrase migrasi wajib diisi (8-128 karakter).'
      );
    }
    const env = raw as Partial<EncryptedConfigMigrationEnvelope>;
    if (env.algorithm !== 'aes-256-gcm' || env.kdf !== 'scrypt') {
      throw new ConfigMigrationError(
        'UNSUPPORTED_FORMAT',
        `Algoritma/KDF enkripsi "${String(env.algorithm ?? '-')}/${String(env.kdf ?? '-')}" tidak didukung.`
      );
    }
    const salt = decodeStrictBase64(env.saltB64, 'saltB64');
    const iv = decodeStrictBase64(env.ivB64, 'ivB64');
    const authTag = decodeStrictBase64(env.authTagB64, 'authTagB64');
    const ciphertext = decodeStrictBase64(env.ciphertextB64, 'ciphertextB64');
    if (salt.length !== 16 || iv.length !== 12 || authTag.length !== 16 || ciphertext.length === 0) {
      throw new ConfigMigrationError('CORRUPT_FILE', 'Struktur kriptografi berkas migrasi korup.');
    }
    let decryptedUtf8 = '';
    try {
      const key = crypto.scryptSync(secret, salt, 32, { N: 16384, r: 8, p: 1 });
      const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
      decipher.setAAD(Buffer.from(env.aad || CONFIG_MIGRATION_AAD, 'utf8'));
      decipher.setAuthTag(authTag);
      const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
      decryptedUtf8 = decrypted.toString('utf8');
    } catch {
      throw new ConfigMigrationError(
        'WRONG_PASSPHRASE',
        'Gagal mendekripsi berkas migrasi. Passphrase salah atau berkas berubah.'
      );
    }
    let parsed: Record<string, unknown>;
    try {
      const rawParsed = JSON.parse(decryptedUtf8);
      if (!rawParsed || typeof rawParsed !== 'object' || Array.isArray(rawParsed)) {
        throw new Error('Invalid JSON root');
      }
      parsed = rawParsed as Record<string, unknown>;
    } catch {
      throw new ConfigMigrationError(
        'CORRUPT_FILE',
        'Isi payload terdekripsi rusak dan bukan objek konfigurasi yang valid.'
      );
    }
    const { payload, warnings } = extractNormalizedSections(parsed);
    if (countExtractedSections(payload) === 0) {
      throw new ConfigMigrationError(
        'EMPTY_PAYLOAD',
        'Bundel migrasi berhasil didekripsi tetapi tidak berisi bagian konfigurasi apa pun.'
      );
    }
    return {
      sourceFormat: CONFIG_MIGRATION_FORMAT,
      payload,
      warnings,
    };
  }

  if (raw.format === 'CUYARA_ENC_BACKUP_V1') {
    const secret = String(passphrase ?? '');
    if (secret.length < MIN_PASSPHRASE_LENGTH || secret.length > MAX_PASSPHRASE_LENGTH) {
      throw new ConfigMigrationError(
        'INVALID_PASSPHRASE',
        'Passphrase backup terenkripsi wajib diisi (8-128 karakter).'
      );
    }
    let decrypted: Record<string, unknown>;
    try {
      decrypted = decryptBackupBundle(raw, secret);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal mendekripsi backup CUYARA_ENC_BACKUP_V1.';
      if (/tidak lengkap|format|korup|valid/i.test(msg)) {
        throw new ConfigMigrationError('CORRUPT_FILE', msg);
      }
      throw new ConfigMigrationError(
        'WRONG_PASSPHRASE',
        'Passphrase backup CUYARA_ENC_BACKUP_V1 salah atau berkas telah dimodifikasi.'
      );
    }
    const { payload, warnings } = extractNormalizedSections(decrypted);
    if (countExtractedSections(payload) === 0) {
      throw new ConfigMigrationError(
        'EMPTY_PAYLOAD',
        'Backup terenkripsi berhasil didekripsi tetapi tidak memiliki data konfigurasi yang didukung.'
      );
    }
    return {
      sourceFormat: 'CUYARA_ENC_BACKUP_V1',
      payload,
      warnings,
    };
  }

  if (typeof raw.format === 'string') {
    if (raw.format === 'CUYARA_CORE_WA_SESSION_TRANSFER_V1') {
      throw new ConfigMigrationError(
        'UNSUPPORTED_FORMAT',
        'Berkas ini adalah bundel Transfer Sesi WhatsApp terpisah (.cuyara.session.enc), bukan bundel migrasi konfigurasi. Gunakan bagian Transfer Sesi WhatsApp untuk mengimpornya.'
      );
    }
    throw new ConfigMigrationError(
      'UNSUPPORTED_FORMAT',
      `Format berkas migrasi "${raw.format}" tidak didukung oleh WA AGENT.`
    );
  }

  // Plain JSON payload (already decrypted / exported JSON config bundle)
  const { payload, warnings } = extractNormalizedSections(raw);
  if (countExtractedSections(payload) === 0) {
    throw new ConfigMigrationError(
      'UNSUPPORTED_FORMAT',
      'Berkas JSON tidak dikenali sebagai format migrasi konfigurasi WA AGENT atau WA AGENT Lite.'
    );
  }
  return {
    sourceFormat: 'PLAIN_PAYLOAD',
    payload,
    warnings,
  };
}

function detectConflicts(
  payload: ConfigMigrationPayload,
  currentState: ConfigMigrationState
): {
  sectionPreviews: MigrationSectionPreview[];
  conflicts: MigrationConflictItem[];
} {
  const sectionPreviews: MigrationSectionPreview[] = [];
  const conflicts: MigrationConflictItem[] = [];

  const pushConflict = (
    section: MigrationSectionId,
    key: string,
    label: string,
    curVal: unknown,
    incVal: unknown
  ) => {
    conflicts.push({
      section,
      sectionLabel: SECTION_LABELS[section],
      key,
      label,
      currentSummary: summarizeValue(curVal),
      incomingSummary: summarizeValue(incVal),
    });
  };

  if (payload.config) {
    const entries = Object.entries(payload.config);
    let cCount = 0;
    const curCfg = currentState.config as unknown as Record<string, unknown>;
    for (const [k, v] of entries) {
      if (v === undefined) continue;
      if (JSON.stringify(curCfg[k]) !== JSON.stringify(v)) {
        cCount += 1;
        pushConflict('config', k, `config.${k}`, curCfg[k], v);
      }
    }
    sectionPreviews.push({
      section: 'config',
      label: SECTION_LABELS.config,
      incomingCount: entries.length,
      currentCount: Object.keys(currentState.config).length,
      conflictCount: cCount,
    });
  }

  if (payload.priorityEntries) {
    const curMap = new Map(currentState.priorityEntries.map((e) => [e.phoneNumber, e]));
    let cCount = 0;
    for (const item of payload.priorityEntries) {
      const existing = curMap.get(item.phoneNumber);
      if (existing) {
        cCount += 1;
        pushConflict(
          'priorityEntries',
          item.phoneNumber,
          item.alias ? `${item.alias} (${item.phoneNumber})` : item.phoneNumber,
          existing.alias || existing.phoneNumber,
          item.alias || item.phoneNumber
        );
      }
    }
    sectionPreviews.push({
      section: 'priorityEntries',
      label: SECTION_LABELS.priorityEntries,
      incomingCount: payload.priorityEntries.length,
      currentCount: currentState.priorityEntries.length,
      conflictCount: cCount,
    });
  }

  if (payload.keywordAlerts) {
    const curByKw = new Map(currentState.keywordAlerts.map((k) => [k.keyword.toLowerCase(), k]));
    let cCount = 0;
    for (const item of payload.keywordAlerts) {
      const existing = curByKw.get(String(item.keyword ?? '').toLowerCase());
      if (existing) {
        cCount += 1;
        pushConflict('keywordAlerts', item.keyword, `Alert "${item.keyword}"`, existing.targetScope, item.targetScope);
      }
    }
    sectionPreviews.push({
      section: 'keywordAlerts',
      label: SECTION_LABELS.keywordAlerts,
      incomingCount: payload.keywordAlerts.length,
      currentCount: currentState.keywordAlerts.length,
      conflictCount: cCount,
    });
  }

  if (payload.contactMonitors) {
    const curMap = new Map(currentState.contactMonitors.map((m) => [m.phoneNumber, m]));
    let cCount = 0;
    for (const item of payload.contactMonitors) {
      const existing = curMap.get(item.phoneNumber);
      if (existing) {
        cCount += 1;
        pushConflict('contactMonitors', item.phoneNumber, item.label || item.phoneNumber, existing.label, item.label);
      }
    }
    sectionPreviews.push({
      section: 'contactMonitors',
      label: SECTION_LABELS.contactMonitors,
      incomingCount: payload.contactMonitors.length,
      currentCount: currentState.contactMonitors.length,
      conflictCount: cCount,
    });
  }

  if (payload.groupSettings) {
    const entries = Object.entries(payload.groupSettings);
    let cCount = 0;
    const curGrp = currentState.groupSettings as unknown as Record<string, unknown>;
    for (const [k, v] of entries) {
      if (v === undefined) continue;
      if (JSON.stringify(curGrp[k]) !== JSON.stringify(v)) {
        cCount += 1;
        pushConflict('groupSettings', k, `group.${k}`, curGrp[k], v);
      }
    }
    sectionPreviews.push({
      section: 'groupSettings',
      label: SECTION_LABELS.groupSettings,
      incomingCount: entries.length,
      currentCount: Object.keys(currentState.groupSettings).length,
      conflictCount: cCount,
    });
  }

  if (payload.templates) {
    const byName = new Map(currentState.templates.map((t) => [t.name.toLowerCase(), t]));
    const byId = new Map(currentState.templates.map((t) => [t.id, t]));
    let cCount = 0;
    for (const item of payload.templates) {
      const existing = byId.get(item.id) ?? byName.get(item.name.toLowerCase());
      if (existing) {
        cCount += 1;
        pushConflict('templates', item.name, `Template "${item.name}"`, existing.content, item.content);
      }
    }
    sectionPreviews.push({
      section: 'templates',
      label: SECTION_LABELS.templates,
      incomingCount: payload.templates.length,
      currentCount: currentState.templates.length,
      conflictCount: cCount,
    });
  }

  if (payload.profiles) {
    const byName = new Map(currentState.profiles.map((p) => [p.name.toLowerCase(), p]));
    const byId = new Map(currentState.profiles.map((p) => [p.id, p]));
    let cCount = 0;
    for (const item of payload.profiles) {
      const existing = byId.get(item.id) ?? byName.get(item.name.toLowerCase());
      if (existing) {
        cCount += 1;
        pushConflict('profiles', item.name, `Profil "${item.name}"`, existing.description || existing.name, item.description || item.name);
      }
    }
    sectionPreviews.push({
      section: 'profiles',
      label: SECTION_LABELS.profiles,
      incomingCount: payload.profiles.length,
      currentCount: currentState.profiles.length,
      conflictCount: cCount,
    });
  }

  if (payload.forwarding) {
    const incRules = payload.forwarding.rules ?? [];
    const byScopeKey = new Map(
      currentState.forwarding.rules.map((r) => [`${r.scope}:${r.key.toLowerCase()}`, r])
    );
    let cCount = 0;
    if (
      payload.forwarding.defaultMode &&
      (payload.forwarding.defaultMode !== currentState.forwarding.defaultMode ||
        (payload.forwarding.defaultTargetJid ?? '') !== currentState.forwarding.defaultTargetJid)
    ) {
      cCount += 1;
      pushConflict(
        'forwarding',
        'defaultTarget',
        'Default Forwarding Target',
        `${currentState.forwarding.defaultMode}:${currentState.forwarding.defaultTargetJid}`,
        `${payload.forwarding.defaultMode}:${payload.forwarding.defaultTargetJid ?? ''}`
      );
    }
    for (const r of incRules) {
      const existing = byScopeKey.get(`${r.scope}:${r.key.toLowerCase()}`);
      if (existing) {
        cCount += 1;
        pushConflict(
          'forwarding',
          `${r.scope}:${r.key}`,
          `Forward Rule ${r.scope}:${r.key}`,
          `${existing.mode}:${existing.targetJid}`,
          `${r.mode}:${r.targetJid}`
        );
      }
    }
    sectionPreviews.push({
      section: 'forwarding',
      label: SECTION_LABELS.forwarding,
      incomingCount: incRules.length,
      currentCount: currentState.forwarding.rules.length,
      conflictCount: cCount,
    });
  }

  if (payload.workflows) {
    const byId = new Map(currentState.workflows.map((w) => [w.id, w]));
    const byName = new Map(currentState.workflows.map((w) => [w.name.toLowerCase(), w]));
    let cCount = 0;
    for (const wf of payload.workflows) {
      const existing = byId.get(wf.id) ?? byName.get(wf.name.toLowerCase());
      if (existing) {
        cCount += 1;
        pushConflict(
          'workflows',
          wf.name,
          `Workflow "${wf.name}"`,
          `${existing.trigger} (${existing.actions.length} aksi)`,
          `${wf.trigger} (${wf.actions.length} aksi)`
        );
      }
    }
    sectionPreviews.push({
      section: 'workflows',
      label: SECTION_LABELS.workflows,
      incomingCount: payload.workflows.length,
      currentCount: currentState.workflows.length,
      conflictCount: cCount,
    });
  }

  if (payload.smartResponder) {
    const incRules = payload.smartResponder.rules ?? [];
    const byName = new Map(
      currentState.smartResponder.rules.map((r) => [r.name.toLowerCase(), r])
    );
    const byId = new Map(currentState.smartResponder.rules.map((r) => [r.id, r]));
    let cCount = 0;
    for (const r of incRules) {
      const existing = byId.get(r.id) ?? byName.get(r.name.toLowerCase());
      if (existing) {
        cCount += 1;
        pushConflict('smartResponder', r.name, `Responder "${r.name}"`, existing.replyText, r.replyText);
      }
    }
    sectionPreviews.push({
      section: 'smartResponder',
      label: SECTION_LABELS.smartResponder,
      incomingCount: incRules.length,
      currentCount: currentState.smartResponder.rules.length,
      conflictCount: cCount,
    });
  }

  if (payload.geminiAutoReply) {
    const entries = Object.entries(payload.geminiAutoReply).filter(([, v]) => v !== undefined);
    let cCount = 0;
    const curG = currentState.geminiAutoReply as Record<string, unknown>;
    for (const [k, v] of entries) {
      if (JSON.stringify(curG[k]) !== JSON.stringify(v)) {
        cCount += 1;
        pushConflict('geminiAutoReply', k, `gemini.${k}`, curG[k], v);
      }
    }
    sectionPreviews.push({
      section: 'geminiAutoReply',
      label: SECTION_LABELS.geminiAutoReply,
      incomingCount: entries.length,
      currentCount: Object.keys(currentState.geminiAutoReply).length,
      conflictCount: cCount,
    });
  }

  if (payload.opsToolkit) {
    const incRem = payload.opsToolkit.reminders ?? [];
    const curRem = currentState.opsToolkit.reminders ?? [];
    const curIds = new Set(curRem.map((r) => String(r.id ?? '')));
    let cCount = 0;
    for (const r of incRem) {
      const id = String(r.id ?? '');
      if (id && curIds.has(id)) {
        cCount += 1;
        pushConflict('opsToolkit', id, `Ops Reminder "${String(r.title ?? id)}"`, id, id);
      }
    }
    sectionPreviews.push({
      section: 'opsToolkit',
      label: SECTION_LABELS.opsToolkit,
      incomingCount: incRem.length + (payload.opsToolkit.cashEntries?.length ?? 0),
      currentCount: curRem.length + (currentState.opsToolkit.cashEntries?.length ?? 0),
      conflictCount: cCount,
    });
  }

  if (payload.privateForwarder) {
    const incDests = payload.privateForwarder.destinations ?? [];
    const curByKey = new Map(
      currentState.privateForwarder.destinations.map((d) => [`${d.mode}:${d.targetJid}`, d])
    );
    let cCount = 0;
    for (const d of incDests) {
      const existing = curByKey.get(`${d.mode}:${d.targetJid}`);
      if (existing) {
        cCount += 1;
        pushConflict('privateForwarder', `${d.mode}:${d.targetJid}`, `Tujuan "${d.label}"`, existing.label, d.label);
      }
    }
    sectionPreviews.push({
      section: 'privateForwarder',
      label: SECTION_LABELS.privateForwarder,
      incomingCount: incDests.length,
      currentCount: currentState.privateForwarder.destinations.length,
      conflictCount: cCount,
    });
  }

  if (payload.personalReminderTodo) {
    const incCount =
      (payload.personalReminderTodo.reminders?.length ?? 0) +
      (payload.personalReminderTodo.todos?.length ?? 0);
    const curCount =
      currentState.personalReminderTodo.reminders.length +
      currentState.personalReminderTodo.todos.length;
    const curRemIds = new Set(currentState.personalReminderTodo.reminders.map((r) => String(r.id ?? '')));
    let cCount = 0;
    for (const r of payload.personalReminderTodo.reminders ?? []) {
      const id = String(r.id ?? '');
      if (id && curRemIds.has(id)) {
        cCount += 1;
        pushConflict('personalReminderTodo', id, `Reminder ${id}`, id, id);
      }
    }
    sectionPreviews.push({
      section: 'personalReminderTodo',
      label: SECTION_LABELS.personalReminderTodo,
      incomingCount: incCount,
      currentCount: curCount,
      conflictCount: cCount,
    });
  }

  if (payload.pluginConfigs) {
    const entries = Object.entries(payload.pluginConfigs);
    let cCount = 0;
    for (const [id, inc] of entries) {
      const cur = currentState.pluginConfigs[id];
      if (cur && JSON.stringify(cur) !== JSON.stringify(inc)) {
        cCount += 1;
        pushConflict('pluginConfigs', id, `Plugin "${id}"`, cur, inc);
      }
    }
    sectionPreviews.push({
      section: 'pluginConfigs',
      label: SECTION_LABELS.pluginConfigs,
      incomingCount: entries.length,
      currentCount: Object.keys(currentState.pluginConfigs).length,
      conflictCount: cCount,
    });
  }

  return { sectionPreviews, conflicts };
}

export function previewConfigMigration(params: {
  envelopeOrPayload: unknown;
  passphrase?: string;
  currentState: ConfigMigrationState;
}): {
  report: ConfigMigrationPreviewReport;
  payload: ConfigMigrationPayload;
} {
  const decrypted = decryptMigrationEnvelope(params.envelopeOrPayload, params.passphrase);
  const { sectionPreviews, conflicts } = detectConflicts(decrypted.payload, params.currentState);
  return {
    report: {
      valid: true,
      sourceFormat: decrypted.sourceFormat,
      sourceProduct: decrypted.payload.sourceProduct,
      schemaVersion: decrypted.payload.schemaVersion,
      exportedAtMs: decrypted.payload.exportedAtMs,
      excludesAuthSession: true,
      excludesSecrets: true,
      availableSections: sectionPreviews,
      conflicts,
      warnings: decrypted.warnings,
    },
    payload: decrypted.payload,
  };
}

function mergeArrayByKey<T>(params: {
  current: T[];
  incoming: T[];
  strategy: MigrationConflictStrategy;
  getKey: (item: T) => string;
  renameDuplicate?: (item: T, seq: number) => T;
}): {
  items: T[];
  addedCount: number;
  overwrittenCount: number;
  skippedCount: number;
  renamedCount: number;
} {
  const { current, incoming, strategy, getKey, renameDuplicate } = params;
  if (strategy === 'REPLACE_ALL') {
    return {
      items: incoming.map((x) => ({ ...x })),
      addedCount: incoming.length,
      overwrittenCount: 0,
      skippedCount: 0,
      renamedCount: 0,
    };
  }

  const out = current.map((x) => ({ ...x }));
  const indexByKey = new Map<string, number>();
  out.forEach((item, idx) => {
    const k = getKey(item);
    if (k) indexByKey.set(k, idx);
  });

  let addedCount = 0;
  let overwrittenCount = 0;
  let skippedCount = 0;
  let renamedCount = 0;

  for (let i = 0; i < incoming.length; i += 1) {
    const inc = { ...incoming[i] };
    const k = getKey(inc);
    const hitIdx = k ? indexByKey.get(k) : undefined;
    if (hitIdx === undefined) {
      out.push(inc);
      if (k) indexByKey.set(k, out.length - 1);
      addedCount += 1;
      continue;
    }

    if (strategy === 'SKIP_EXISTING') {
      skippedCount += 1;
    } else if (strategy === 'OVERWRITE') {
      out[hitIdx] = inc;
      overwrittenCount += 1;
    } else if (strategy === 'RENAME_DUPLICATES') {
      if (renameDuplicate) {
        const cloned = renameDuplicate(inc, i + 1);
        out.push(cloned);
        renamedCount += 1;
      } else {
        skippedCount += 1;
      }
    }
  }

  return { items: out, addedCount, overwrittenCount, skippedCount, renamedCount };
}

export function applyConfigMigration(params: {
  envelopeOrPayload: unknown;
  passphrase?: string;
  currentState: ConfigMigrationState;
  conflictStrategy: MigrationConflictStrategy;
  selectedSections?: MigrationSectionId[];
}): {
  nextState: ConfigMigrationState;
  summary: ConfigMigrationApplySummary;
} {
  const decrypted = decryptMigrationEnvelope(params.envelopeOrPayload, params.passphrase);
  const payload = decrypted.payload;
  const strategy = params.conflictStrategy;
  const selectedSet = new Set<MigrationSectionId>(
    Array.isArray(params.selectedSections) && params.selectedSections.length > 0
      ? params.selectedSections.filter((s) => ALL_MIGRATION_SECTIONS.includes(s))
      : ALL_MIGRATION_SECTIONS
  );

  const cur = params.currentState;
  const next: ConfigMigrationState = {
    config: { ...cur.config },
    priorityEntries: cur.priorityEntries.map((e) => ({ ...e })),
    keywordAlerts: cur.keywordAlerts.map((k) => ({ ...k })),
    contactMonitors: cur.contactMonitors.map((m) => ({ ...m })),
    groupSettings: { ...cur.groupSettings },
    templates: cur.templates.map((t) => ({ ...t })),
    profiles: cur.profiles.map((p) => ({ ...p, config: { ...p.config } })),
    forwarding: {
      defaultMode: cur.forwarding.defaultMode,
      defaultTargetJid: cur.forwarding.defaultTargetJid,
      rules: cur.forwarding.rules.map((r) => ({ ...r })),
    },
    workflows: cur.workflows.map((w) => ({
      ...w,
      conditions: w.conditions.map((c) => ({ ...c })),
      actions: w.actions.map((a) => ({ ...a })),
    })),
    smartResponder: {
      rules: cur.smartResponder.rules.map((r) => ({ ...r, keywords: [...r.keywords] })),
      afk: { ...cur.smartResponder.afk },
      businessHours: {
        ...cur.smartResponder.businessHours,
        activeDays: [...cur.smartResponder.businessHours.activeDays],
      },
    },
    geminiAutoReply: { ...cur.geminiAutoReply },
    opsToolkit: {
      deviceHealthSettings: cur.opsToolkit.deviceHealthSettings
        ? { ...cur.opsToolkit.deviceHealthSettings }
        : undefined,
      reminders: (cur.opsToolkit.reminders ?? []).map((r) => ({ ...r })),
      cashEntries: (cur.opsToolkit.cashEntries ?? []).map((c) => ({ ...c })),
    },
    privateForwarder: {
      enabled: cur.privateForwarder.enabled,
      destinations: cur.privateForwarder.destinations.map((d) => ({ ...d })),
      mediaFilter: { ...cur.privateForwarder.mediaFilter },
      excludedDigits: [...cur.privateForwarder.excludedDigits],
    },
    personalReminderTodo: {
      ownerNotificationJid: cur.personalReminderTodo.ownerNotificationJid,
      defaultChannel: cur.personalReminderTodo.defaultChannel,
      timeZone: cur.personalReminderTodo.timeZone,
      reminders: cur.personalReminderTodo.reminders.map((r) => ({ ...r })),
      todos: cur.personalReminderTodo.todos.map((t) => ({ ...t })),
    },
    pluginConfigs: { ...cur.pluginConfigs },
  };

  const appliedSections: MigrationSectionId[] = [];
  let addedCount = 0;
  let overwrittenCount = 0;
  let skippedCount = 0;
  let renamedCount = 0;

    if (selectedSet.has('config') && payload.config) {
      const curRec = next.config as unknown as Record<string, unknown>;
      const normalizedIncomingConfig: Record<string, unknown> = {
        ...payload.config,
        locationRequired: true,
        locationOptInEnabled: true,
      };
      for (const [k, v] of Object.entries(normalizedIncomingConfig)) {
        if (v === undefined) continue;
        if (strategy === 'SKIP_EXISTING' || strategy === 'RENAME_DUPLICATES') {
          if (curRec[k] === undefined) {
            curRec[k] = v;
            addedCount += 1;
          } else if (JSON.stringify(curRec[k]) !== JSON.stringify(v)) {
            skippedCount += 1;
          }
        } else {
          if (JSON.stringify(curRec[k]) !== JSON.stringify(v)) overwrittenCount += 1;
          curRec[k] = v;
        }
      }
      curRec.locationRequired = true;
      curRec.locationOptInEnabled = true;
      appliedSections.push('config');
    }

  if (selectedSet.has('priorityEntries') && payload.priorityEntries) {
    const merged = mergeArrayByKey({
      current: next.priorityEntries,
      incoming: payload.priorityEntries,
      strategy,
      getKey: (e) => e.phoneNumber,
    });
    next.priorityEntries = merged.items;
    addedCount += merged.addedCount;
    overwrittenCount += merged.overwrittenCount;
    skippedCount += merged.skippedCount;
    renamedCount += merged.renamedCount;
    appliedSections.push('priorityEntries');
  }

  if (selectedSet.has('keywordAlerts') && payload.keywordAlerts) {
    const merged = mergeArrayByKey({
      current: next.keywordAlerts,
      incoming: payload.keywordAlerts,
      strategy,
      getKey: (k) => String(k.keyword ?? '').toLowerCase(),
      renameDuplicate: (k, seq) => ({
        ...k,
        id: `${k.id || 'alr'}_imp_${seq}_${Date.now().toString(36)}`,
        keyword: `${k.keyword} (Imported)`,
      }),
    });
    next.keywordAlerts = merged.items;
    addedCount += merged.addedCount;
    overwrittenCount += merged.overwrittenCount;
    skippedCount += merged.skippedCount;
    renamedCount += merged.renamedCount;
    appliedSections.push('keywordAlerts');
  }

  if (selectedSet.has('contactMonitors') && payload.contactMonitors) {
    const merged = mergeArrayByKey({
      current: next.contactMonitors,
      incoming: payload.contactMonitors,
      strategy,
      getKey: (m) => m.phoneNumber,
    });
    next.contactMonitors = merged.items;
    addedCount += merged.addedCount;
    overwrittenCount += merged.overwrittenCount;
    skippedCount += merged.skippedCount;
    renamedCount += merged.renamedCount;
    appliedSections.push('contactMonitors');
  }

  if (selectedSet.has('groupSettings') && payload.groupSettings) {
    const curGrp = next.groupSettings as unknown as Record<string, unknown>;
    for (const [k, v] of Object.entries(payload.groupSettings)) {
      if (v === undefined) continue;
      if (strategy === 'SKIP_EXISTING' || strategy === 'RENAME_DUPLICATES') {
        if (curGrp[k] === undefined) {
          curGrp[k] = v;
          addedCount += 1;
        } else if (JSON.stringify(curGrp[k]) !== JSON.stringify(v)) {
          skippedCount += 1;
        }
      } else {
        if (JSON.stringify(curGrp[k]) !== JSON.stringify(v)) overwrittenCount += 1;
        curGrp[k] = v;
      }
    }
    appliedSections.push('groupSettings');
  }

  if (selectedSet.has('templates') && payload.templates) {
    const merged = mergeArrayByKey({
      current: next.templates,
      incoming: payload.templates,
      strategy,
      getKey: (t) => t.name.toLowerCase(),
      renameDuplicate: (t, seq) => ({
        ...t,
        id: `tpl_imp_${seq}_${Date.now().toString(36)}`,
        name: `${t.name} (Imported)`,
        updatedAtMs: Date.now(),
      }),
    });
    next.templates = merged.items;
    addedCount += merged.addedCount;
    overwrittenCount += merged.overwrittenCount;
    skippedCount += merged.skippedCount;
    renamedCount += merged.renamedCount;
    appliedSections.push('templates');
  }

  if (selectedSet.has('profiles') && payload.profiles) {
    const merged = mergeArrayByKey({
      current: next.profiles,
      incoming: payload.profiles,
      strategy,
      getKey: (p) => p.name.toLowerCase(),
      renameDuplicate: (p, seq) => ({
        ...p,
        id: `prof_imp_${seq}_${Date.now().toString(36)}`,
        name: `${p.name} (Imported)`,
      }),
    });
    next.profiles = merged.items;
    addedCount += merged.addedCount;
    overwrittenCount += merged.overwrittenCount;
    skippedCount += merged.skippedCount;
    renamedCount += merged.renamedCount;
    appliedSections.push('profiles');
  }

  if (selectedSet.has('forwarding') && payload.forwarding) {
    if (strategy === 'OVERWRITE' || strategy === 'REPLACE_ALL') {
      if (payload.forwarding.defaultMode) {
        next.forwarding.defaultMode = payload.forwarding.defaultMode;
        next.forwarding.defaultTargetJid = payload.forwarding.defaultTargetJid ?? '';
      }
    }
    const merged = mergeArrayByKey({
      current: next.forwarding.rules,
      incoming: payload.forwarding.rules ?? [],
      strategy,
      getKey: (r) => `${r.scope}:${r.key.toLowerCase()}`,
      renameDuplicate: (r, seq) => ({
        ...r,
        id: `fwd_imp_${seq}_${Date.now().toString(36)}`,
        key: `${r.key} (Imported)`,
      }),
    });
    next.forwarding.rules = merged.items;
    addedCount += merged.addedCount;
    overwrittenCount += merged.overwrittenCount;
    skippedCount += merged.skippedCount;
    renamedCount += merged.renamedCount;
    appliedSections.push('forwarding');
  }

  if (selectedSet.has('workflows') && payload.workflows) {
    const merged = mergeArrayByKey({
      current: next.workflows,
      incoming: payload.workflows,
      strategy,
      getKey: (w) => w.name.toLowerCase(),
      renameDuplicate: (w, seq) => ({
        ...w,
        id: `wf_imp_${seq}_${Date.now().toString(36)}`,
        name: `${w.name} (Imported)`,
        updatedAtMs: Date.now(),
      }),
    });
    next.workflows = merged.items;
    addedCount += merged.addedCount;
    overwrittenCount += merged.overwrittenCount;
    skippedCount += merged.skippedCount;
    renamedCount += merged.renamedCount;
    appliedSections.push('workflows');
  }

  if (selectedSet.has('smartResponder') && payload.smartResponder) {
    const merged = mergeArrayByKey({
      current: next.smartResponder.rules,
      incoming: payload.smartResponder.rules ?? [],
      strategy,
      getKey: (r) => r.name.toLowerCase(),
      renameDuplicate: (r, seq) => ({
        ...r,
        id: `ar_imp_${seq}_${Date.now().toString(36)}`,
        name: `${r.name} (Imported)`,
        updatedAtMs: Date.now(),
      }),
    });
    next.smartResponder.rules = merged.items;
    if (strategy === 'OVERWRITE' || strategy === 'REPLACE_ALL') {
      if (payload.smartResponder.afk) next.smartResponder.afk = { ...payload.smartResponder.afk };
      if (payload.smartResponder.businessHours) {
        next.smartResponder.businessHours = { ...payload.smartResponder.businessHours };
      }
    }
    addedCount += merged.addedCount;
    overwrittenCount += merged.overwrittenCount;
    skippedCount += merged.skippedCount;
    renamedCount += merged.renamedCount;
    appliedSections.push('smartResponder');
  }

  if (selectedSet.has('geminiAutoReply') && payload.geminiAutoReply) {
    const curG = next.geminiAutoReply as Record<string, unknown>;
    for (const [k, v] of Object.entries(payload.geminiAutoReply)) {
      if (v === undefined) continue;
      if (strategy === 'SKIP_EXISTING' || strategy === 'RENAME_DUPLICATES') {
        if (curG[k] === undefined) {
          curG[k] = v;
          addedCount += 1;
        } else if (JSON.stringify(curG[k]) !== JSON.stringify(v)) {
          skippedCount += 1;
        }
      } else {
        if (JSON.stringify(curG[k]) !== JSON.stringify(v)) overwrittenCount += 1;
        curG[k] = v;
      }
    }
    appliedSections.push('geminiAutoReply');
  }

  if (selectedSet.has('opsToolkit') && payload.opsToolkit) {
    if (strategy === 'OVERWRITE' || strategy === 'REPLACE_ALL') {
      if (payload.opsToolkit.deviceHealthSettings) {
        next.opsToolkit.deviceHealthSettings = { ...payload.opsToolkit.deviceHealthSettings };
      }
    }
    if (Array.isArray(payload.opsToolkit.reminders)) {
      const mergedRem = mergeArrayByKey({
        current: next.opsToolkit.reminders ?? [],
        incoming: payload.opsToolkit.reminders,
        strategy,
        getKey: (r) => String(r.id ?? ''),
        renameDuplicate: (r, seq) => ({
          ...r,
          id: `rem_imp_${seq}_${Date.now().toString(36)}`,
          title: `${String(r.title ?? 'Reminder')} (Imported)`,
        }),
      });
      next.opsToolkit.reminders = mergedRem.items;
      addedCount += mergedRem.addedCount;
      overwrittenCount += mergedRem.overwrittenCount;
      skippedCount += mergedRem.skippedCount;
      renamedCount += mergedRem.renamedCount;
    }
    if (Array.isArray(payload.opsToolkit.cashEntries)) {
      const mergedCash = mergeArrayByKey({
        current: next.opsToolkit.cashEntries ?? [],
        incoming: payload.opsToolkit.cashEntries,
        strategy,
        getKey: (c) => String(c.id ?? ''),
        renameDuplicate: (c, seq) => ({
          ...c,
          id: `cash_imp_${seq}_${Date.now().toString(36)}`,
        }),
      });
      next.opsToolkit.cashEntries = mergedCash.items;
      addedCount += mergedCash.addedCount;
      overwrittenCount += mergedCash.overwrittenCount;
      skippedCount += mergedCash.skippedCount;
      renamedCount += mergedCash.renamedCount;
    }
    appliedSections.push('opsToolkit');
  }

  if (selectedSet.has('privateForwarder') && payload.privateForwarder) {
    if (strategy === 'OVERWRITE' || strategy === 'REPLACE_ALL') {
      if (typeof payload.privateForwarder.enabled === 'boolean') {
        next.privateForwarder.enabled = payload.privateForwarder.enabled;
      }
      if (payload.privateForwarder.mediaFilter) {
        next.privateForwarder.mediaFilter = { ...payload.privateForwarder.mediaFilter };
      }
      if (Array.isArray(payload.privateForwarder.excludedDigits)) {
        next.privateForwarder.excludedDigits = [...payload.privateForwarder.excludedDigits];
      }
    }
    const merged = mergeArrayByKey({
      current: next.privateForwarder.destinations,
      incoming: payload.privateForwarder.destinations ?? [],
      strategy,
      getKey: (d) => `${d.mode}:${d.targetJid}`,
      renameDuplicate: (d, seq) => ({
        ...d,
        id: `pf_imp_${seq}_${Date.now().toString(36)}`,
        label: `${d.label} (Imported)`,
      }),
    });
    next.privateForwarder.destinations = merged.items;
    addedCount += merged.addedCount;
    overwrittenCount += merged.overwrittenCount;
    skippedCount += merged.skippedCount;
    renamedCount += merged.renamedCount;
    appliedSections.push('privateForwarder');
  }

  if (selectedSet.has('personalReminderTodo') && payload.personalReminderTodo) {
    if (strategy === 'OVERWRITE' || strategy === 'REPLACE_ALL') {
      if (payload.personalReminderTodo.ownerNotificationJid !== undefined) {
        next.personalReminderTodo.ownerNotificationJid =
          payload.personalReminderTodo.ownerNotificationJid;
      }
      if (payload.personalReminderTodo.defaultChannel) {
        next.personalReminderTodo.defaultChannel = payload.personalReminderTodo.defaultChannel;
      }
      if (payload.personalReminderTodo.timeZone) {
        next.personalReminderTodo.timeZone = payload.personalReminderTodo.timeZone;
      }
    }
    const mergedRem = mergeArrayByKey({
      current: next.personalReminderTodo.reminders,
      incoming: payload.personalReminderTodo.reminders ?? [],
      strategy,
      getKey: (r) => String(r.id ?? ''),
      renameDuplicate: (r, seq) => ({
        ...r,
        id: `pr_imp_${seq}_${Date.now().toString(36)}`,
      }),
    });
    const mergedTodos = mergeArrayByKey({
      current: next.personalReminderTodo.todos,
      incoming: payload.personalReminderTodo.todos ?? [],
      strategy,
      getKey: (t) => String(t.id ?? ''),
      renameDuplicate: (t, seq) => ({
        ...t,
        id: `td_imp_${seq}_${Date.now().toString(36)}`,
      }),
    });
    next.personalReminderTodo.reminders = mergedRem.items;
    next.personalReminderTodo.todos = mergedTodos.items;
    addedCount += mergedRem.addedCount + mergedTodos.addedCount;
    overwrittenCount += mergedRem.overwrittenCount + mergedTodos.overwrittenCount;
    skippedCount += mergedRem.skippedCount + mergedTodos.skippedCount;
    renamedCount += mergedRem.renamedCount + mergedTodos.renamedCount;
    appliedSections.push('personalReminderTodo');
  }

  if (selectedSet.has('pluginConfigs') && payload.pluginConfigs) {
    if (strategy === 'REPLACE_ALL') {
      next.pluginConfigs = { ...payload.pluginConfigs };
      overwrittenCount += Object.keys(payload.pluginConfigs).length;
    } else {
      for (const [id, inc] of Object.entries(payload.pluginConfigs)) {
        const curEntry = next.pluginConfigs[id];
        if (!curEntry) {
          next.pluginConfigs[id] = { ...inc };
          addedCount += 1;
        } else if (strategy === 'SKIP_EXISTING' || strategy === 'RENAME_DUPLICATES') {
          skippedCount += 1;
        } else {
          next.pluginConfigs[id] = {
            enabled: inc.enabled !== undefined ? inc.enabled : curEntry.enabled,
            config: { ...(curEntry.config ?? {}), ...(inc.config ?? {}) },
          };
          overwrittenCount += 1;
        }
      }
    }
    appliedSections.push('pluginConfigs');
  }

  return {
    nextState: next,
    summary: {
      strategy,
      sourceFormat: decrypted.sourceFormat,
      appliedSections,
      addedCount,
      overwrittenCount,
      skippedCount,
      renamedCount,
      conflictsResolved: overwrittenCount + skippedCount + renamedCount,
      warnings: decrypted.warnings,
    },
  };
}
