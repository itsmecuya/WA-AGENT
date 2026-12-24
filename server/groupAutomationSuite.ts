import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  areJidsSameUser,
  jidNormalizedUser,
  proto,
  type WAMessage,
  type WASocket,
} from '@whiskeysockets/baileys';
import { resolveSafeSubpath, type ConfigManager } from './configManager.ts';
import type { GroupManager } from './ecosystemServices.ts';
import {
  areSameGroupIdentity,
  canonicalizeGroupId,
  canonicalizeGroupParticipantId,
  isGroupTransportJid,
  resolveGroupMetadataSafe,
  toBaileysGroupJid,
} from './groupIdentity.ts';
import { maskPhoneNumber, normalizePhoneDigits, type StructuredBotLogger } from './logger.ts';
import { encryptBackupBundle, type EncryptedBackupEnvelope } from './smartResponder.ts';
import {
  classifyRiskLevel,
  GroupIntelligenceEngine,
  type WorkflowEvaluationContext,
  type WorkflowPlannedExecution,
} from './groupIntelligenceEngine.ts';
import type {
  AntiToxicSensitivity,
  AuditActionSource,
  AuditExecutionStatus,
  GroupVisualWorkflow,
  ConfigAuditEntry,
  ConfigRollbackPreview,
  ConfigSnapshotVersion,
  GroupActivityEvent,
  GroupAntiDeleteRecord,
  GroupAutoReactRule,
  GroupAutoReplyRule,
  GroupChatBufferEntry,
  GroupFeatureOverride,
  GroupFeatureSuiteConfig,
  GroupManagementCenterSnapshot,
  GroupModerationActionMode,
  GroupModerationAuditEntry,
  GroupPermissionActorRole,
  GroupStatsRecord,
  GroupWarningEntry,
  ModerationIntelPolicy,
  ModerationMemberProfile,
  ModerationRiskLevel,
  ModerationRiskSignal,
  WorkflowDryRunResult,
  WorkflowExecutionRecord,
} from './types.ts';
import {
  CUYARA_FEATURE_REGISTRY,
  findRegistryFeatureById,
  type FeaturePermissionRole,
} from '../src/core/groupFeatureRegistry.ts';

const MAX_AUDIT_ENTRIES = 300;
const MAX_ACTIVITY_ENTRIES = 300;
const MAX_ANTIDELETE_ENTRIES = 200;
const MAX_WARNINGS = 500;
const MAX_CHAT_BUFFER_GLOBAL = 1500;
const MAX_AUTOREPLY_RULES = 120;
const MAX_AUTOREACT_RULES = 120;
const MAX_TAGALL_CHUNK = 50;
const MIN_TAGALL_CHUNK = 5;

export const DEFAULT_GROUP_SUITE_CONFIG: GroupFeatureSuiteConfig = {
  featureOverrides: {},
  authorizedUsers: [],
  tagAllChunkSize: 25,
  tagAllDelayMs: 600,
  autoDeleteCommandDefault: true,
  rulesText: '',
  welcomeEnabled: false,
  goodbyeEnabled: false,
  tagNewMemberEnabled: false,
  welcomeTemplate: 'Selamat datang {user} di *{group}*! Saat ini ada {count} anggota.{rules}',
  goodbyeTemplate: 'Sampai jumpa {user} dari *{group}*.',
  antiLinkEnabled: false,
  antiLinkMode: 'DELETE_AND_WARN',
  antiLinkWhitelist: [],
  antiLinkBlockedDomains: [],
  antiSpamEnabled: false,
  antiSpamMaxMessages: 6,
  antiSpamWindowSec: 10,
  antiSpamRepeatMax: 3,
  antiSpamCmdRepeatMax: 4,
  antiSpamCooldownSec: 20,
  antiSpamMode: 'DELETE_AND_WARN',
  antiToxicEnabled: false,
  antiToxicSensitivity: 'MEDIUM',
  antiToxicBlockedWords: [],
  antiToxicWhitelist: [],
  antiToxicMode: 'DELETE_AND_WARN',
  warningEnabled: true,
  warningMaxCount: 3,
  warningExpiryHours: 72,
  warningAutoKick: false,
  antiFloodMentionEnabled: false,
  antiFloodMentionMax: 8,
  antiFloodMentionMode: 'DELETE_AND_WARN',
  exemptGroupAdmins: true,
  antiDeleteEnabledInGroup: true,
  previousAnnounceState: null,
  autoReadChatEnabled: false,
  autoTypingEnabled: false,
  autoRecordingEnabled: false,
  autoReplyGroupEnabled: true,
  autoReactEnabled: true,
  chatBackupConsent: false,
  chatBackupMaxMessagesPerGroup: 150,
  moderationIntelPolicy: 'WARN',
  moderationSimulationMode: false,
  moderationMemberWhitelist: [],
  moderationDuplicateWindowSec: 20,
  moderationRiskWeights: {
    antiLink: 35,
    antiSpam: 30,
    antiToxic: 40,
    antiFloodMention: 35,
  },
  moderationThresholdWarn: 25,
  moderationThresholdDelete: 50,
  moderationThresholdEscalate: 75,
};

function sanitizeStringArray(raw: unknown, maxItems = 200, maxLen = 120): string[] {
  if (!Array.isArray(raw)) return [];
  return Array.from(
    new Set(
      raw
        .map((v) => String(v ?? '').trim().toLowerCase())
        .filter((s) => s.length > 0 && s.length <= maxLen)
    )
  ).slice(0, maxItems);
}

function sanitizeModerationMode(
  raw: unknown,
  fallback: GroupModerationActionMode
): GroupModerationActionMode {
  if (
    raw === 'MONITOR_ONLY' ||
    raw === 'DELETE' ||
    raw === 'WARN' ||
    raw === 'DELETE_AND_WARN' ||
    raw === 'KICK_ON_MAX_WARN'
  ) {
    return raw;
  }
  return fallback;
}

function sanitizeSensitivity(raw: unknown, fallback: AntiToxicSensitivity): AntiToxicSensitivity {
  if (raw === 'LOW' || raw === 'MEDIUM' || raw === 'HIGH') return raw;
  return fallback;
}

function clampInt(val: unknown, fallback: number, min: number, max: number): number {
  const num = Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, Math.floor(num)));
}

export function sanitizeGroupSuiteConfig(
  raw: Partial<GroupFeatureSuiteConfig> | undefined,
  base: GroupFeatureSuiteConfig = DEFAULT_GROUP_SUITE_CONFIG
): GroupFeatureSuiteConfig {
  const nextOverrides: Record<string, GroupFeatureOverride> = { ...base.featureOverrides };
  if (raw?.featureOverrides && typeof raw.featureOverrides === 'object') {
    for (const [k, v] of Object.entries(raw.featureOverrides)) {
      if (!v || typeof v !== 'object') continue;
      nextOverrides[k] = {
        enabled: typeof v.enabled === 'boolean' ? v.enabled : nextOverrides[k]?.enabled,
        cooldownSec:
          v.cooldownSec !== undefined
            ? clampInt(v.cooldownSec, 0, 0, 86_400)
            : nextOverrides[k]?.cooldownSec,
        autoDeleteCommand:
          typeof v.autoDeleteCommand === 'boolean'
            ? v.autoDeleteCommand
            : nextOverrides[k]?.autoDeleteCommand,
      };
    }
  }

  return {
    featureOverrides: nextOverrides,
    authorizedUsers:
      raw?.authorizedUsers !== undefined
        ? sanitizeStringArray(raw.authorizedUsers, 100, 40)
            .map((s) => normalizePhoneDigits(s) || s)
            .filter(Boolean)
        : [...base.authorizedUsers],
    tagAllChunkSize: clampInt(raw?.tagAllChunkSize, base.tagAllChunkSize, MIN_TAGALL_CHUNK, MAX_TAGALL_CHUNK),
    tagAllDelayMs: clampInt(raw?.tagAllDelayMs, base.tagAllDelayMs, 200, 5000),
    autoDeleteCommandDefault:
      typeof raw?.autoDeleteCommandDefault === 'boolean'
        ? raw.autoDeleteCommandDefault
        : base.autoDeleteCommandDefault,
    rulesText:
      raw?.rulesText !== undefined
        ? String(raw.rulesText ?? '').trim().slice(0, 3000)
        : base.rulesText,
    welcomeEnabled:
      typeof raw?.welcomeEnabled === 'boolean' ? raw.welcomeEnabled : base.welcomeEnabled,
    goodbyeEnabled:
      typeof raw?.goodbyeEnabled === 'boolean' ? raw.goodbyeEnabled : base.goodbyeEnabled,
    tagNewMemberEnabled:
      typeof raw?.tagNewMemberEnabled === 'boolean'
        ? raw.tagNewMemberEnabled
        : base.tagNewMemberEnabled,
    welcomeTemplate:
      raw?.welcomeTemplate !== undefined
        ? String(raw.welcomeTemplate ?? '').trim().slice(0, 1000) || DEFAULT_GROUP_SUITE_CONFIG.welcomeTemplate
        : base.welcomeTemplate,
    goodbyeTemplate:
      raw?.goodbyeTemplate !== undefined
        ? String(raw.goodbyeTemplate ?? '').trim().slice(0, 1000) || DEFAULT_GROUP_SUITE_CONFIG.goodbyeTemplate
        : base.goodbyeTemplate,
    antiLinkEnabled:
      typeof raw?.antiLinkEnabled === 'boolean' ? raw.antiLinkEnabled : base.antiLinkEnabled,
    antiLinkMode: sanitizeModerationMode(raw?.antiLinkMode, base.antiLinkMode),
    antiLinkWhitelist:
      raw?.antiLinkWhitelist !== undefined
        ? sanitizeStringArray(raw.antiLinkWhitelist, 200, 120)
        : [...base.antiLinkWhitelist],
    antiLinkBlockedDomains:
      raw?.antiLinkBlockedDomains !== undefined
        ? sanitizeStringArray(raw.antiLinkBlockedDomains, 200, 120)
        : [...base.antiLinkBlockedDomains],
    antiSpamEnabled:
      typeof raw?.antiSpamEnabled === 'boolean' ? raw.antiSpamEnabled : base.antiSpamEnabled,
    antiSpamMaxMessages: clampInt(raw?.antiSpamMaxMessages, base.antiSpamMaxMessages, 3, 40),
    antiSpamWindowSec: clampInt(raw?.antiSpamWindowSec, base.antiSpamWindowSec, 3, 120),
    antiSpamRepeatMax: clampInt(raw?.antiSpamRepeatMax, base.antiSpamRepeatMax, 2, 15),
    antiSpamCmdRepeatMax: clampInt(raw?.antiSpamCmdRepeatMax, base.antiSpamCmdRepeatMax, 2, 15),
    antiSpamCooldownSec: clampInt(raw?.antiSpamCooldownSec, base.antiSpamCooldownSec, 3, 600),
    antiSpamMode: sanitizeModerationMode(raw?.antiSpamMode, base.antiSpamMode),
    antiToxicEnabled:
      typeof raw?.antiToxicEnabled === 'boolean' ? raw.antiToxicEnabled : base.antiToxicEnabled,
    antiToxicSensitivity: sanitizeSensitivity(raw?.antiToxicSensitivity, base.antiToxicSensitivity),
    antiToxicBlockedWords:
      raw?.antiToxicBlockedWords !== undefined
        ? sanitizeStringArray(raw.antiToxicBlockedWords, 300, 64)
        : [...base.antiToxicBlockedWords],
    antiToxicWhitelist:
      raw?.antiToxicWhitelist !== undefined
        ? sanitizeStringArray(raw.antiToxicWhitelist, 200, 64)
        : [...base.antiToxicWhitelist],
    antiToxicMode: sanitizeModerationMode(raw?.antiToxicMode, base.antiToxicMode),
    warningEnabled:
      typeof raw?.warningEnabled === 'boolean' ? raw.warningEnabled : base.warningEnabled,
    warningMaxCount: clampInt(raw?.warningMaxCount, base.warningMaxCount, 1, 15),
    warningExpiryHours: clampInt(raw?.warningExpiryHours, base.warningExpiryHours, 0, 8760),
    warningAutoKick:
      typeof raw?.warningAutoKick === 'boolean' ? raw.warningAutoKick : base.warningAutoKick,
    antiFloodMentionEnabled:
      typeof raw?.antiFloodMentionEnabled === 'boolean'
        ? raw.antiFloodMentionEnabled
        : base.antiFloodMentionEnabled,
    antiFloodMentionMax: clampInt(raw?.antiFloodMentionMax, base.antiFloodMentionMax, 3, 50),
    antiFloodMentionMode: sanitizeModerationMode(raw?.antiFloodMentionMode, base.antiFloodMentionMode),
    exemptGroupAdmins:
      typeof raw?.exemptGroupAdmins === 'boolean' ? raw.exemptGroupAdmins : base.exemptGroupAdmins,
    antiDeleteEnabledInGroup:
      typeof raw?.antiDeleteEnabledInGroup === 'boolean'
        ? raw.antiDeleteEnabledInGroup
        : base.antiDeleteEnabledInGroup,
    previousAnnounceState:
      raw?.previousAnnounceState === true || raw?.previousAnnounceState === false
        ? raw.previousAnnounceState
        : raw?.previousAnnounceState === null
          ? null
          : base.previousAnnounceState,
    autoReadChatEnabled:
      typeof raw?.autoReadChatEnabled === 'boolean'
        ? raw.autoReadChatEnabled
        : base.autoReadChatEnabled,
    autoTypingEnabled:
      typeof raw?.autoTypingEnabled === 'boolean' ? raw.autoTypingEnabled : base.autoTypingEnabled,
    autoRecordingEnabled:
      typeof raw?.autoRecordingEnabled === 'boolean'
        ? raw.autoRecordingEnabled
        : base.autoRecordingEnabled,
    autoReplyGroupEnabled:
      typeof raw?.autoReplyGroupEnabled === 'boolean'
        ? raw.autoReplyGroupEnabled
        : base.autoReplyGroupEnabled,
    autoReactEnabled:
      typeof raw?.autoReactEnabled === 'boolean' ? raw.autoReactEnabled : base.autoReactEnabled,
    chatBackupConsent:
      typeof raw?.chatBackupConsent === 'boolean' ? raw.chatBackupConsent : base.chatBackupConsent,
    chatBackupMaxMessagesPerGroup: clampInt(
      raw?.chatBackupMaxMessagesPerGroup,
      base.chatBackupMaxMessagesPerGroup,
      20,
      500
    ),
    moderationIntelPolicy:
      raw?.moderationIntelPolicy === 'OBSERVE_ONLY' ||
      raw?.moderationIntelPolicy === 'WARN' ||
      raw?.moderationIntelPolicy === 'DELETE' ||
      raw?.moderationIntelPolicy === 'ESCALATE'
        ? raw.moderationIntelPolicy
        : base.moderationIntelPolicy ?? 'WARN',
    moderationSimulationMode:
      typeof raw?.moderationSimulationMode === 'boolean'
        ? raw.moderationSimulationMode
        : Boolean(base.moderationSimulationMode),
    moderationMemberWhitelist:
      raw?.moderationMemberWhitelist !== undefined
        ? sanitizeStringArray(raw.moderationMemberWhitelist, 200, 64)
            .map((s) => normalizePhoneDigits(s) || s)
            .filter(Boolean)
        : [...(base.moderationMemberWhitelist ?? [])],
    moderationDuplicateWindowSec: clampInt(
      raw?.moderationDuplicateWindowSec,
      base.moderationDuplicateWindowSec ?? 20,
      5,
      300
    ),
    moderationRiskWeights: {
      antiLink: clampInt(
        raw?.moderationRiskWeights?.antiLink,
        base.moderationRiskWeights?.antiLink ?? 35,
        5,
        100
      ),
      antiSpam: clampInt(
        raw?.moderationRiskWeights?.antiSpam,
        base.moderationRiskWeights?.antiSpam ?? 30,
        5,
        100
      ),
      antiToxic: clampInt(
        raw?.moderationRiskWeights?.antiToxic,
        base.moderationRiskWeights?.antiToxic ?? 40,
        5,
        100
      ),
      antiFloodMention: clampInt(
        raw?.moderationRiskWeights?.antiFloodMention,
        base.moderationRiskWeights?.antiFloodMention ?? 35,
        5,
        100
      ),
    },
    moderationThresholdWarn: clampInt(
      raw?.moderationThresholdWarn,
      base.moderationThresholdWarn ?? 25,
      10,
      90
    ),
    moderationThresholdDelete: clampInt(
      raw?.moderationThresholdDelete,
      base.moderationThresholdDelete ?? 50,
      20,
      95
    ),
    moderationThresholdEscalate: clampInt(
      raw?.moderationThresholdEscalate,
      base.moderationThresholdEscalate ?? 75,
      30,
      100
    ),
  };
}

function mergePartialSuiteConfig(
  base: GroupFeatureSuiteConfig,
  ...patches: Array<Partial<GroupFeatureSuiteConfig> | undefined>
): GroupFeatureSuiteConfig {
  let current = sanitizeGroupSuiteConfig(base, DEFAULT_GROUP_SUITE_CONFIG);
  for (const patch of patches) {
    if (!patch || typeof patch !== 'object') continue;
    current = sanitizeGroupSuiteConfig(
      {
        ...patch,
        featureOverrides: {
          ...current.featureOverrides,
          ...(patch.featureOverrides ?? {}),
        },
      },
      current
    );
  }
  return current;
}

export interface GroupPermissionEvaluation {
  allowed: boolean;
  actorRole: GroupPermissionActorRole;
  isAppOwner: boolean;
  isGroupOwner: boolean;
  isGroupAdmin: boolean;
  isAuthorizedUser: boolean;
  botIsAdmin: boolean;
  reason?: string;
}

export function evaluatePermissionAgainstRoles(params: {
  requiredRole: FeaturePermissionRole;
  requiresBotAdmin: boolean;
  isAppOwner: boolean;
  isGroupOwner: boolean;
  isGroupAdmin: boolean;
  isAuthorizedUser: boolean;
  botIsAdmin: boolean;
}): GroupPermissionEvaluation {
  const actorRole: GroupPermissionActorRole = params.isAppOwner
    ? 'APP_OWNER'
    : params.isGroupOwner
      ? 'GROUP_OWNER'
      : params.isGroupAdmin
        ? 'GROUP_ADMIN'
        : params.isAuthorizedUser
          ? 'AUTHORIZED_USER'
          : 'GROUP_MEMBER';

  let roleAllowed = false;
  switch (params.requiredRole) {
    case 'APP_OWNER':
      roleAllowed = params.isAppOwner;
      break;
    case 'GROUP_OWNER':
      roleAllowed = params.isAppOwner || params.isGroupOwner;
      break;
    case 'GROUP_ADMIN_OR_OWNER':
      roleAllowed =
        params.isAppOwner || params.isGroupOwner || params.isGroupAdmin || params.isAuthorizedUser;
      break;
    case 'AUTHORIZED_USER':
      roleAllowed = params.isAppOwner || params.isGroupOwner || params.isGroupAdmin || params.isAuthorizedUser;
      break;
    case 'GROUP_MEMBER':
      roleAllowed = true;
      break;
  }

  if (!roleAllowed) {
    const labelMap: Record<FeaturePermissionRole, string> = {
      APP_OWNER: 'khusus Pemilik Aplikasi',
      GROUP_OWNER: 'khusus Pembuat Grup (Superadmin) atau Pemilik Aplikasi',
      GROUP_ADMIN_OR_OWNER: 'khusus Admin Grup, Pembuat Grup, atau Pemilik Aplikasi',
      AUTHORIZED_USER: 'khusus Pengguna Terotorisasi / Admin',
      GROUP_MEMBER: 'Anggota Grup',
    };
    return {
      allowed: false,
      actorRole,
      ...params,
      reason: `Akses ditolak: perintah ini ${labelMap[params.requiredRole]}.`,
    };
  }

  if (params.requiresBotAdmin && !params.botIsAdmin) {
    return {
      allowed: false,
      actorRole,
      ...params,
      reason: 'Bot belum menjadi Admin Grup. Jadikan akun bot Admin Grup terlebih dahulu.',
    };
  }

  return {
    allowed: true,
    actorRole,
    ...params,
  };
}

export function extractUrlsFromText(text: string): string[] {
  if (!text) return [];
  const matches = text.match(
    /(https?:\/\/[^\s]+|www\.[^\s]+|chat\.whatsapp\.com\/[A-Za-z0-9]+|wa\.me\/\d+|\b[a-z0-9-]{2,63}\.(com|net|org|id|co\.id|xyz|site|online|shop|store|top|info|me|io|ly|gg|vip|cc|tv|app|link)(\/[^\s]*)?)/gi
  );
  return matches ? Array.from(new Set(matches.map((m) => m.trim()))) : [];
}

export function extractDomainFromCandidateUrl(candidate: string): string {
  const cleaned = candidate.trim().toLowerCase();
  try {
    const withProto = /^https?:\/\//i.test(cleaned) ? cleaned : `https://${cleaned}`;
    const u = new URL(withProto);
    return u.hostname.replace(/^www\./, '').toLowerCase();
  } catch {
    return cleaned.split('/')[0]?.replace(/^www\./, '').toLowerCase() ?? '';
  }
}

function domainMatchesRule(domain: string, ruleDomain: string): boolean {
  const d = domain.replace(/^www\./, '').toLowerCase();
  const r = ruleDomain.replace(/^https?:\/\//i, '').replace(/^www\./, '').split('/')[0]?.toLowerCase() ?? '';
  if (!d || !r) return false;
  return d === r || d.endsWith(`.${r}`);
}

function normalizeToxicCheckText(text: string, sensitivity: AntiToxicSensitivity): string {
  const lower = text.toLowerCase();
  if (sensitivity === 'HIGH') {
    // Strip separator dots/dashes/underscores and collapse repeated characters for obfuscation catches (rule-based only)
    return lower
      .replace(/[._*\-~|]/g, '')
      .replace(/(.)\1{2,}/g, '$1$1')
      .replace(/\s+/g, ' ')
      .trim();
  }
  return lower.replace(/\s+/g, ' ').trim();
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function splitParticipantsForChunks(
  participantJids: string[],
  chunkSize: number = 25
): string[][] {
  const deduped = Array.from(
    new Set(participantJids.map((j) => String(j ?? '').trim()).filter((j) => j.includes('@')))
  );
  const safeSize = clampInt(chunkSize, 25, MIN_TAGALL_CHUNK, MAX_TAGALL_CHUNK);
  const chunks: string[][] = [];
  for (let i = 0; i < deduped.length; i += safeSize) {
    chunks.push(deduped.slice(i, i + safeSize));
  }
  return chunks;
}

export function renderSafeGroupTemplate(
  template: string,
  vars: {
    userMention: string;
    groupSubject: string;
    memberCount: number;
    rulesText?: string;
  }
): string {
  const safeSubject = vars.groupSubject.replace(/@/g, '').trim() || 'Grup';
  const rulesBlock = vars.rulesText?.trim()
    ? `\n\n📜 *Aturan Grup:*\n${vars.rulesText.trim().slice(0, 800)}`
    : '';
  return template
    .replace(/\{user\}/gi, vars.userMention)
    .replace(/\{group\}/gi, safeSubject)
    .replace(/\{count\}/gi, String(vars.memberCount))
    .replace(/\{rules\}/gi, rulesBlock);
}

export interface SelectiveAutoDeleteResult {
  attempted: boolean;
  deleted: boolean;
  skippedReason?: string;
  error?: string;
}

export async function executeWithSelectiveAutoDeleteCommand<T>(params: {
  sock: WASocket | null | undefined;
  triggerMsg: WAMessage;
  enabled: boolean;
  botIsAdmin: boolean;
  revokedMessageIds: Set<string>;
  runAction: () => Promise<{ ok: boolean; result?: T; error?: string }>;
  onRevokeError?: (errMessage: string) => void;
}): Promise<{
  actionOk: boolean;
  result?: T;
  error?: string;
  autoDelete: SelectiveAutoDeleteResult;
}> {
  const actionOutcome = await params.runAction();
  if (!actionOutcome.ok) {
    return {
      actionOk: false,
      error: actionOutcome.error,
      autoDelete: { attempted: false, deleted: false, skippedReason: 'PRIMARY_ACTION_FAILED' },
    };
  }

  const msgId = params.triggerMsg.key?.id ?? '';
  const remoteJid = params.triggerMsg.key?.remoteJid ?? '';
  if (!params.enabled || !params.sock || !remoteJid || !msgId) {
    return {
      actionOk: true,
      result: actionOutcome.result,
      autoDelete: { attempted: false, deleted: false, skippedReason: 'DISABLED_OR_NO_KEY' },
    };
  }

  if (params.revokedMessageIds.has(msgId)) {
    return {
      actionOk: true,
      result: actionOutcome.result,
      autoDelete: { attempted: false, deleted: false, skippedReason: 'ALREADY_REVOKED' },
    };
  }

  const isFromMe = Boolean(params.triggerMsg.key.fromMe);
  if (!isFromMe && !params.botIsAdmin) {
    return {
      actionOk: true,
      result: actionOutcome.result,
      autoDelete: {
        attempted: false,
        deleted: false,
        skippedReason: 'BOT_NOT_GROUP_ADMIN',
      },
    };
  }

  try {
    await params.sock.sendMessage(remoteJid, { delete: params.triggerMsg.key });
    params.revokedMessageIds.add(msgId);
    if (params.revokedMessageIds.size > 1000) {
      const oldest = params.revokedMessageIds.values().next().value;
      if (oldest) params.revokedMessageIds.delete(oldest);
    }
    return {
      actionOk: true,
      result: actionOutcome.result,
      autoDelete: { attempted: true, deleted: true },
    };
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : 'Gagal menghapus pesan perintah.';
    params.onRevokeError?.(errMsg);
    return {
      actionOk: true,
      result: actionOutcome.result,
      autoDelete: { attempted: true, deleted: false, error: errMsg },
    };
  }
}

export async function runWithBoundedPresence<T>(params: {
  sock: WASocket | null | undefined;
  remoteJid: string;
  mode: 'composing' | 'recording';
  enabled: boolean;
  timeoutMs?: number;
  task: () => Promise<T>;
}): Promise<T> {
  if (!params.enabled || !params.sock || !params.remoteJid || typeof params.sock.sendPresenceUpdate !== 'function') {
    return params.task();
  }
  const timeoutMs = clampInt(params.timeoutMs, 4000, 500, 15_000);
  let stopped = false;
  try {
    await params.sock.sendPresenceUpdate(params.mode, params.remoteJid).catch(() => undefined);
  } catch {
    // Non-fatal
  }
  const timer = setTimeout(() => {
    if (!stopped) {
      stopped = true;
      void params.sock?.sendPresenceUpdate('paused', params.remoteJid).catch(() => undefined);
    }
  }, timeoutMs);
  try {
    return await params.task();
  } finally {
    clearTimeout(timer);
    if (!stopped) {
      stopped = true;
      await params.sock.sendPresenceUpdate('paused', params.remoteJid).catch(() => undefined);
    }
  }
}

interface PersistedSuiteFile {
  globalConfig: GroupFeatureSuiteConfig;
  accountConfig: Partial<GroupFeatureSuiteConfig>;
  groupOverrides: Record<string, Partial<GroupFeatureSuiteConfig>>;
  autoReplyRules: GroupAutoReplyRule[];
  autoReactRules: GroupAutoReactRule[];
  warnings: GroupWarningEntry[];
  moderationAudit: GroupModerationAuditEntry[];
  antiDeleteLogs: GroupAntiDeleteRecord[];
  updatedAtMs: number;
}

interface PersistedStatsFile {
  statsByGroup: Record<string, GroupStatsRecord>;
  activityTimeline: GroupActivityEvent[];
}

export interface ModerationInspectionOutput {
  exemptedAdmin: boolean;
  whitelistedMember?: boolean;
  duplicateSuppressed?: boolean;
  simulated?: boolean;
  violated: boolean;
  featureId: string | null;
  actionMode: GroupModerationActionMode;
  policy?: ModerationIntelPolicy;
  riskScore?: number;
  riskLevel?: ModerationRiskLevel;
  signals?: ModerationRiskSignal[];
  reasons: string[];
  shouldDeleteMessage: boolean;
  shouldNotifyWarning: boolean;
  shouldKick: boolean;
  shouldNotifyCooldownActive: boolean;
  warningCount: number;
  maxWarnings: number;
  matchedDetail: string;
  explanation?: string;
  actionBlockedReason?: string | null;
}

export class GroupAutomationManager {
  private readonly suitePath: string;
  private readonly statsPath: string;
  private readonly chatBufferPath: string;
  private readonly botId: string;
  private readonly botLabel: string;
  private readonly configManager: ConfigManager;
  private readonly groupManager: GroupManager;
  private readonly logger: StructuredBotLogger;
  private readonly intelligence: GroupIntelligenceEngine;

  private globalConfig: GroupFeatureSuiteConfig = { ...DEFAULT_GROUP_SUITE_CONFIG };
  private accountConfig: Partial<GroupFeatureSuiteConfig> = {};
  private groupOverrides: Record<string, Partial<GroupFeatureSuiteConfig>> = {};
  private autoReplyRules: GroupAutoReplyRule[] = [];
  private autoReactRules: GroupAutoReactRule[] = [];
  private warnings = new Map<string, GroupWarningEntry>();
  private moderationAudit: GroupModerationAuditEntry[] = [];
  private antiDeleteLogs: GroupAntiDeleteRecord[] = [];
  private statsByGroup = new Map<string, GroupStatsRecord>();
  private activityTimeline: GroupActivityEvent[] = [];
  private chatBuffer: GroupChatBufferEntry[] = [];

  private readonly spamMessageWindow = new Map<string, number[]>();
  private readonly spamRepeatTracker = new Map<string, { text: string; count: number; ts: number }>();
  private readonly spamCommandTracker = new Map<string, { cmd: string; count: number; ts: number }>();
  private readonly moderationNoticeCooldown = new Map<string, number>();
  private readonly moderationDuplicateEvent = new Map<string, number>();
  private readonly autoReplyCooldown = new Map<string, number>();
  private readonly autoReactCooldown = new Map<string, number>();
  private readonly commandCooldowns = new Map<string, number>();
  private readonly revokedCommandIds = new Set<string>();
  private bufferSaveTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(params: {
    storageRootDir: string;
    botId: string;
    botLabel: string;
    configManager: ConfigManager;
    groupManager: GroupManager;
    logger: StructuredBotLogger;
  }) {
    const resolvedRoot = path.resolve(params.storageRootDir);
    fs.mkdirSync(resolvedRoot, { recursive: true });
    this.suitePath = resolveSafeSubpath(resolvedRoot, 'group-suite.json');
    this.statsPath = resolveSafeSubpath(resolvedRoot, 'group-stats.json');
    this.chatBufferPath = resolveSafeSubpath(resolvedRoot, 'group-chat-buffer.json');
    this.botId = params.botId;
    this.botLabel = params.botLabel;
    this.configManager = params.configManager;
    this.groupManager = params.groupManager;
    this.logger = params.logger;
    this.intelligence = new GroupIntelligenceEngine({
      storageRootDir: resolvedRoot,
      botId: params.botId,
    });
    this.load();
  }

  private load(): void {
    // Hydrate initial defaults from existing GroupManager so upgrades preserve current settings seamlessly
    const legacyGroup = this.groupManager.getSettings();
    const legacyBot = this.configManager.get();

    this.globalConfig = sanitizeGroupSuiteConfig({
      antiLinkEnabled: legacyGroup.antiLink,
      antiSpamEnabled: legacyGroup.antiSpam || legacyGroup.antiFlood,
      antiSpamMaxMessages: legacyGroup.maxMessagesPer10s,
      antiToxicEnabled: Boolean(legacyGroup.antiBadWord),
      antiToxicBlockedWords: legacyGroup.badWords ?? [],
      antiLinkBlockedDomains: legacyGroup.blockedDomains ?? [],
      warningEnabled: legacyGroup.autoWarnEnabled
        ? true
        : !(legacyGroup.antiLink || legacyGroup.antiSpam || legacyGroup.antiBadWord)
          ? DEFAULT_GROUP_SUITE_CONFIG.warningEnabled
          : false,
      warningMaxCount: legacyGroup.maxWarnings ?? 3,
      warningAutoKick: Boolean(legacyGroup.autoKickOnMaxWarn),
      exemptGroupAdmins: legacyGroup.exemptGroupAdmins !== false,
      welcomeEnabled: legacyGroup.welcomeEnabled,
      goodbyeEnabled: legacyGroup.goodbyeEnabled,
      welcomeTemplate: legacyGroup.welcomeTemplate,
      goodbyeTemplate: legacyGroup.goodbyeTemplate,
      antiDeleteEnabledInGroup: legacyBot.antiDeleteMessage,
    });

    if (fs.existsSync(this.suitePath)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(this.suitePath, 'utf8')) as Partial<PersistedSuiteFile>;
        if (parsed.globalConfig) {
          this.globalConfig = sanitizeGroupSuiteConfig(parsed.globalConfig, this.globalConfig);
        }
        if (parsed.accountConfig && typeof parsed.accountConfig === 'object') {
          this.accountConfig = parsed.accountConfig;
        }
        if (parsed.groupOverrides && typeof parsed.groupOverrides === 'object') {
          this.groupOverrides = parsed.groupOverrides;
        }
        if (Array.isArray(parsed.autoReplyRules)) {
          this.autoReplyRules = parsed.autoReplyRules.slice(0, MAX_AUTOREPLY_RULES);
        }
        if (Array.isArray(parsed.autoReactRules)) {
          this.autoReactRules = parsed.autoReactRules.slice(0, MAX_AUTOREACT_RULES);
        }
        if (Array.isArray(parsed.warnings)) {
          for (const w of parsed.warnings.slice(0, MAX_WARNINGS)) {
            if (w && w.key) this.warnings.set(w.key, w);
          }
        }
        if (Array.isArray(parsed.moderationAudit)) {
          this.moderationAudit = parsed.moderationAudit.slice(0, MAX_AUDIT_ENTRIES);
        }
        if (Array.isArray(parsed.antiDeleteLogs)) {
          this.antiDeleteLogs = parsed.antiDeleteLogs.slice(0, MAX_ANTIDELETE_ENTRIES);
        }
      } catch {
        // Fallback safely to hydrated defaults
      }
    } else {
      this.saveSuite();
    }

    if (fs.existsSync(this.statsPath)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(this.statsPath, 'utf8')) as Partial<PersistedStatsFile>;
        if (parsed.statsByGroup && typeof parsed.statsByGroup === 'object') {
          for (const [k, rec] of Object.entries(parsed.statsByGroup)) {
            if (rec && rec.groupJid) this.statsByGroup.set(k, rec);
          }
        }
        if (Array.isArray(parsed.activityTimeline)) {
          this.activityTimeline = parsed.activityTimeline.slice(0, MAX_ACTIVITY_ENTRIES);
        }
      } catch {
        // Ignore corrupt stats file
      }
    }

    if (fs.existsSync(this.chatBufferPath)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(this.chatBufferPath, 'utf8')) as GroupChatBufferEntry[];
        if (Array.isArray(parsed)) {
          this.chatBuffer = parsed.slice(0, MAX_CHAT_BUFFER_GLOBAL);
        }
      } catch {
        this.chatBuffer = [];
      }
    }
  }

  private saveSuite(): void {
    const payload: PersistedSuiteFile = {
      globalConfig: this.globalConfig,
      accountConfig: this.accountConfig,
      groupOverrides: this.groupOverrides,
      autoReplyRules: this.autoReplyRules.slice(0, MAX_AUTOREPLY_RULES),
      autoReactRules: this.autoReactRules.slice(0, MAX_AUTOREACT_RULES),
      warnings: Array.from(this.warnings.values()).slice(0, MAX_WARNINGS),
      moderationAudit: this.moderationAudit.slice(0, MAX_AUDIT_ENTRIES),
      antiDeleteLogs: this.antiDeleteLogs.slice(0, MAX_ANTIDELETE_ENTRIES),
      updatedAtMs: Date.now(),
    };
    const tmp = `${this.suitePath}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(payload, null, 2), 'utf8');
    fs.renameSync(tmp, this.suitePath);
  }

  private saveStats(): void {
    const obj: Record<string, GroupStatsRecord> = {};
    for (const [k, v] of this.statsByGroup.entries()) obj[k] = v;
    const payload: PersistedStatsFile = {
      statsByGroup: obj,
      activityTimeline: this.activityTimeline.slice(0, MAX_ACTIVITY_ENTRIES),
    };
    const tmp = `${this.statsPath}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(payload, null, 2), 'utf8');
    fs.renameSync(tmp, this.statsPath);
  }

  private scheduleSaveChatBuffer(): void {
    if (this.bufferSaveTimer) return;
    this.bufferSaveTimer = setTimeout(() => {
      this.bufferSaveTimer = null;
      this.flushChatBuffer();
    }, 1500);
  }

  flushChatBuffer(): void {
    try {
      const tmp = `${this.chatBufferPath}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(this.chatBuffer.slice(0, MAX_CHAT_BUFFER_GLOBAL)), 'utf8');
      fs.renameSync(tmp, this.chatBufferPath);
    } catch {
      // Non-fatal
    }
  }

  getRevokedCommandIdsSet(): Set<string> {
    return this.revokedCommandIds;
  }

  normalizeGroupKey(groupJidOrId: string): string {
    return canonicalizeGroupId(groupJidOrId) || String(groupJidOrId ?? '').trim();
  }

  resolveEffectiveConfig(groupJid?: string): GroupFeatureSuiteConfig {
    const groupKey = groupJid ? this.normalizeGroupKey(groupJid) : '';
    const groupPatch = groupKey ? this.groupOverrides[groupKey] : undefined;
    return mergePartialSuiteConfig(
      DEFAULT_GROUP_SUITE_CONFIG,
      this.globalConfig,
      this.accountConfig,
      groupPatch
    );
  }

  isFeatureEnabled(featureId: string, groupJid?: string): boolean {
    const cfg = this.resolveEffectiveConfig(groupJid);
    const override = cfg.featureOverrides?.[featureId];
    if (typeof override?.enabled === 'boolean') {
      return override.enabled;
    }
    switch (featureId) {
      case 'group.welcome':
        return cfg.welcomeEnabled;
      case 'group.tagnewmember':
        return cfg.tagNewMemberEnabled;
      case 'group.autodelete_command':
        return cfg.autoDeleteCommandDefault;
      case 'mod.antilink':
        return cfg.antiLinkEnabled;
      case 'mod.antispam':
        return cfg.antiSpamEnabled;
      case 'mod.antitoxic':
        return cfg.antiToxicEnabled;
      case 'mod.warning':
        return cfg.warningEnabled;
      case 'mod.antifloodmention':
        return cfg.antiFloodMentionEnabled;
      case 'mod.antidelete':
        return cfg.antiDeleteEnabledInGroup;
      case 'auto.reply_group':
        return cfg.autoReplyGroupEnabled;
      case 'auto.react':
        return cfg.autoReactEnabled;
      case 'auto.read':
        return cfg.autoReadChatEnabled;
      case 'auto.typing':
        return cfg.autoTypingEnabled;
      case 'auto.recording':
        return cfg.autoRecordingEnabled;
      case 'auto.anticall':
        return Boolean(this.configManager.get().antiTelpon);
      default: {
        const def = findRegistryFeatureById(featureId);
        return def ? def.defaultEnabled : true;
      }
    }
  }

  shouldAutoDeleteCommand(featureId: string, groupJid?: string): boolean {
    const cfg = this.resolveEffectiveConfig(groupJid);
    const featOverride = cfg.featureOverrides?.[featureId]?.autoDeleteCommand;
    if (typeof featOverride === 'boolean') return featOverride;
    if (!this.isFeatureEnabled('group.autodelete_command', groupJid)) return false;
    const def = findRegistryFeatureById(featureId);
    if (!def?.autoDeleteEligible) return false;
    return cfg.autoDeleteCommandDefault && def.defaultAutoDeleteCommand;
  }

  checkCommandCooldown(
    featureId: string,
    groupJid: string,
    actorKey: string,
    bypassCooldown = false,
    nowMs = Date.now()
  ): { allowed: boolean; retryAfterSec: number } {
    if (bypassCooldown) return { allowed: true, retryAfterSec: 0 };
    const cfg = this.resolveEffectiveConfig(groupJid);
    const def = findRegistryFeatureById(featureId);
    const cooldownSec =
      cfg.featureOverrides?.[featureId]?.cooldownSec ?? def?.defaultCooldownSec ?? 0;
    if (cooldownSec <= 0) return { allowed: true, retryAfterSec: 0 };

    const key = `${featureId}:${this.normalizeGroupKey(groupJid)}:${actorKey}`;
    const prev = this.commandCooldowns.get(key);
    if (prev && nowMs - prev < cooldownSec * 1000) {
      return {
        allowed: false,
        retryAfterSec: Math.max(1, Math.ceil((cooldownSec * 1000 - (nowMs - prev)) / 1000)),
      };
    }
    this.commandCooldowns.set(key, nowMs);
    return { allowed: true, retryAfterSec: 0 };
  }

  private syncOverlappingLegacyConfig(): void {
    const eff = this.resolveEffectiveConfig();
    this.groupManager.updateSettings({
      antiLink: eff.antiLinkEnabled,
      antiSpam: eff.antiSpamEnabled,
      antiFlood: eff.antiSpamEnabled,
      maxMessagesPer10s: eff.antiSpamMaxMessages,
      antiBadWord: eff.antiToxicEnabled,
      badWords: eff.antiToxicBlockedWords,
      blockedDomains: eff.antiLinkBlockedDomains,
      autoWarnEnabled: eff.warningEnabled,
      maxWarnings: eff.warningMaxCount,
      autoKickOnMaxWarn: eff.warningAutoKick,
      exemptGroupAdmins: eff.exemptGroupAdmins,
      welcomeEnabled: eff.welcomeEnabled,
      goodbyeEnabled: eff.goodbyeEnabled,
      welcomeTemplate: eff.welcomeTemplate,
      goodbyeTemplate: eff.goodbyeTemplate,
    });
  }

  private captureSnapshot(source: AuditActionSource, actor: string, reason: string): ConfigSnapshotVersion {
    return this.intelligence.captureConfigSnapshot({
      source,
      actor,
      reason,
      globalConfig: this.globalConfig,
      accountConfig: this.accountConfig,
      groupOverrides: this.groupOverrides,
      autoReplyRules: this.autoReplyRules,
      autoReactRules: this.autoReactRules,
    });
  }

  recordExternalAudit(params: {
    source: AuditActionSource;
    actor: string;
    scope: ConfigAuditEntry['scope'];
    targetGroupJid?: string;
    targetMemberJid?: string;
    actionType: string;
    summary: string;
    before?: unknown;
    after?: unknown;
    status: AuditExecutionStatus;
    errorCode?: string | null;
    errorDetail?: string | null;
  }): ConfigAuditEntry {
    return this.intelligence.recordAudit(params);
  }

  updateGlobalConfig(
    patch: Partial<GroupFeatureSuiteConfig>,
    auditMeta?: { source?: AuditActionSource; actor?: string }
  ): GroupFeatureSuiteConfig {
    const src = auditMeta?.source ?? 'DASHBOARD';
    const actor = auditMeta?.actor ?? 'Dashboard';
    const before = { ...this.globalConfig };
    this.captureSnapshot(src, actor, 'Sebelum pembaruan konfigurasi Global');
    this.globalConfig = sanitizeGroupSuiteConfig(
      {
        ...patch,
        featureOverrides: {
          ...this.globalConfig.featureOverrides,
          ...(patch.featureOverrides ?? {}),
        },
      },
      this.globalConfig
    );
    this.saveSuite();
    this.syncOverlappingLegacyConfig();
    this.intelligence.recordAudit({
      source: src,
      actor,
      scope: 'GLOBAL',
      actionType: 'UPDATE_GLOBAL_CONFIG',
      summary: `Konfigurasi Global diperbarui (${Object.keys(patch).length} field).`,
      before,
      after: this.globalConfig,
      status: 'SUCCESS',
    });
    this.logger.push('INFO', 'GROUP', `Konfigurasi Global Group Suite diperbarui.`);
    return this.resolveEffectiveConfig();
  }

  updateAccountConfig(
    patch: Partial<GroupFeatureSuiteConfig>,
    auditMeta?: { source?: AuditActionSource; actor?: string }
  ): GroupFeatureSuiteConfig {
    const src = auditMeta?.source ?? 'DASHBOARD';
    const actor = auditMeta?.actor ?? 'Dashboard';
    const before = { ...this.accountConfig };
    this.captureSnapshot(src, actor, `Sebelum pembaruan konfigurasi akun ${this.botLabel}`);
    const merged = mergePartialSuiteConfig(
      sanitizeGroupSuiteConfig(this.accountConfig, this.globalConfig),
      patch
    );
    this.accountConfig = merged;
    this.saveSuite();
    this.syncOverlappingLegacyConfig();
    this.intelligence.recordAudit({
      source: src,
      actor,
      scope: 'ACCOUNT',
      actionType: 'UPDATE_ACCOUNT_CONFIG',
      summary: `Konfigurasi Akun (${this.botLabel}) diperbarui (${Object.keys(patch).length} field).`,
      before,
      after: patch,
      status: 'SUCCESS',
    });
    this.logger.push('INFO', 'GROUP', `Konfigurasi Akun Bot (${this.botLabel}) diperbarui.`);
    return this.resolveEffectiveConfig();
  }

  updateGroupConfig(
    groupJid: string,
    patch: Partial<GroupFeatureSuiteConfig>,
    auditMeta?: { source?: AuditActionSource; actor?: string }
  ): GroupFeatureSuiteConfig {
    const groupKey = this.normalizeGroupKey(groupJid);
    if (!groupKey) throw new Error('JID/ID grup tidak valid.');
    const src = auditMeta?.source ?? 'DASHBOARD';
    const actor = auditMeta?.actor ?? 'Dashboard';
    const existing = this.groupOverrides[groupKey] ?? {};
    const currentEffective = this.resolveEffectiveConfig(groupJid);
    this.captureSnapshot(src, actor, `Sebelum pembaruan override grup ${groupKey}`);

    const nextPatch: Partial<GroupFeatureSuiteConfig> = {
      ...existing,
      ...patch,
      featureOverrides: {
        ...(existing.featureOverrides ?? {}),
        ...(patch.featureOverrides ?? {}),
      },
    };
    const sanitized = sanitizeGroupSuiteConfig(nextPatch, currentEffective);
    const stored: Partial<GroupFeatureSuiteConfig> = { ...existing };
    for (const key of Object.keys(patch) as Array<keyof GroupFeatureSuiteConfig>) {
      (stored as Record<string, unknown>)[key] = sanitized[key];
    }
    this.groupOverrides[groupKey] = stored;
    this.saveSuite();
    this.intelligence.recordAudit({
      source: src,
      actor,
      scope: 'GROUP',
      targetGroupJid: groupJid,
      actionType: 'UPDATE_GROUP_OVERRIDE',
      summary: `Pengaturan khusus grup ${groupKey} diperbarui.`,
      before: existing,
      after: stored,
      status: 'SUCCESS',
    });
    this.recordActivityEvent({
      groupJid: toBaileysGroupJid(groupJid) || groupJid,
      type: 'SETTING',
      actorLabel: actor,
      detail: `Konfigurasi khusus grup diperbarui.`,
    });
    return this.resolveEffectiveConfig(groupJid);
  }

  resetGroupConfig(
    groupJid: string,
    auditMeta?: { source?: AuditActionSource; actor?: string }
  ): GroupFeatureSuiteConfig {
    const groupKey = this.normalizeGroupKey(groupJid);
    if (!groupKey) throw new Error('JID/ID grup tidak valid.');
    const src = auditMeta?.source ?? 'DASHBOARD';
    const actor = auditMeta?.actor ?? 'Dashboard';
    const before = this.groupOverrides[groupKey] ?? {};
    this.captureSnapshot(src, actor, `Sebelum reset override grup ${groupKey}`);
    delete this.groupOverrides[groupKey];
    this.saveSuite();
    this.intelligence.recordAudit({
      source: src,
      actor,
      scope: 'GROUP',
      targetGroupJid: groupJid,
      actionType: 'RESET_GROUP_OVERRIDE',
      summary: `Override grup ${groupKey} direset ke pengaturan Akun/Global.`,
      before,
      after: {},
      status: 'SUCCESS',
    });
    this.recordActivityEvent({
      groupJid: toBaileysGroupJid(groupJid) || groupJid,
      type: 'SETTING',
      actorLabel: actor,
      detail: 'Override konfigurasi grup direset kembali mengikuti pengaturan Akun/Global.',
    });
    return this.resolveEffectiveConfig(groupJid);
  }

  setFeatureToggle(params: {
    featureId: string;
    enabled: boolean;
    scope: 'GLOBAL' | 'ACCOUNT' | 'GROUP';
    groupJid?: string;
    autoDeleteCommand?: boolean;
    cooldownSec?: number;
    source?: AuditActionSource;
    actor?: string;
  }): GroupFeatureSuiteConfig {
    const def = findRegistryFeatureById(params.featureId);
    if (!def) throw new Error(`Fitur "${params.featureId}" tidak terdaftar di registry.`);

    const patch: Partial<GroupFeatureSuiteConfig> = {
      featureOverrides: {
        [params.featureId]: {
          enabled: params.enabled,
          ...(params.autoDeleteCommand !== undefined
            ? { autoDeleteCommand: params.autoDeleteCommand }
            : {}),
          ...(params.cooldownSec !== undefined ? { cooldownSec: params.cooldownSec } : {}),
        },
      },
    };

    switch (params.featureId) {
      case 'group.welcome':
        patch.welcomeEnabled = params.enabled;
        break;
      case 'group.tagnewmember':
        patch.tagNewMemberEnabled = params.enabled;
        break;
      case 'group.autodelete_command':
        patch.autoDeleteCommandDefault = params.enabled;
        break;
      case 'mod.antilink':
        patch.antiLinkEnabled = params.enabled;
        break;
      case 'mod.antispam':
        patch.antiSpamEnabled = params.enabled;
        break;
      case 'mod.antitoxic':
        patch.antiToxicEnabled = params.enabled;
        break;
      case 'mod.warning':
        patch.warningEnabled = params.enabled;
        break;
      case 'mod.antifloodmention':
        patch.antiFloodMentionEnabled = params.enabled;
        break;
      case 'mod.antidelete':
        patch.antiDeleteEnabledInGroup = params.enabled;
        if (params.scope !== 'GROUP') {
          this.configManager.update({ antiDeleteMessage: params.enabled });
        }
        break;
      case 'auto.reply_group':
        patch.autoReplyGroupEnabled = params.enabled;
        break;
      case 'auto.react':
        patch.autoReactEnabled = params.enabled;
        break;
      case 'auto.read':
        patch.autoReadChatEnabled = params.enabled;
        break;
      case 'auto.typing':
        patch.autoTypingEnabled = params.enabled;
        break;
      case 'auto.recording':
        patch.autoRecordingEnabled = params.enabled;
        break;
      case 'auto.anticall':
        this.configManager.update({ antiTelpon: params.enabled });
        break;
    }

    const auditMeta = { source: params.source ?? 'DASHBOARD', actor: params.actor ?? 'Dashboard' };
    if (params.scope === 'GROUP' && params.groupJid) {
      return this.updateGroupConfig(params.groupJid, patch, auditMeta);
    }
    if (params.scope === 'ACCOUNT') {
      return this.updateAccountConfig(patch, auditMeta);
    }
    return this.updateGlobalConfig(patch, auditMeta);
  }

  exportConfigBackup(): Record<string, unknown> {
    this.intelligence.recordAudit({
      source: 'DASHBOARD',
      actor: 'Dashboard',
      scope: 'ACCOUNT',
      actionType: 'EXPORT_CONFIG',
      summary: 'Ekspor cadangan konfigurasi Group Automation Suite.',
      status: 'SUCCESS',
    });
    return {
      format: 'CUYARA_GROUP_SUITE_CONFIG_V1',
      exportedAtIso: new Date().toISOString(),
      botId: this.botId,
      botLabel: this.botLabel,
      globalConfig: this.globalConfig,
      accountConfig: this.accountConfig,
      groupOverrides: this.groupOverrides,
      autoReplyRules: this.autoReplyRules,
      autoReactRules: this.autoReactRules,
      workflows: this.intelligence.listWorkflows(),
    };
  }

  importConfigBackup(raw: unknown, auditMeta?: { source?: AuditActionSource; actor?: string }): void {
    const src = auditMeta?.source ?? 'DASHBOARD';
    const actor = auditMeta?.actor ?? 'Dashboard';
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      this.intelligence.recordAudit({
        source: src,
        actor,
        scope: 'ACCOUNT',
        actionType: 'IMPORT_CONFIG',
        summary: 'Impor konfigurasi grup gagal karena format tidak valid.',
        status: 'FAILED',
        errorCode: 'INVALID_IMPORT_FORMAT',
        errorDetail: 'Payload bukan objek JSON valid.',
      });
      throw new Error('Format file konfigurasi grup tidak valid.');
    }
    const obj = raw as Record<string, unknown>;
    this.captureSnapshot(src, actor, 'Sebelum impor konfigurasi cadangan');
    if (obj.globalConfig && typeof obj.globalConfig === 'object') {
      this.globalConfig = sanitizeGroupSuiteConfig(obj.globalConfig as Partial<GroupFeatureSuiteConfig>);
    }
    if (obj.accountConfig && typeof obj.accountConfig === 'object') {
      this.accountConfig = obj.accountConfig as Partial<GroupFeatureSuiteConfig>;
    }
    if (obj.groupOverrides && typeof obj.groupOverrides === 'object') {
      this.groupOverrides = obj.groupOverrides as Record<string, Partial<GroupFeatureSuiteConfig>>;
    }
    if (Array.isArray(obj.autoReplyRules)) {
      this.autoReplyRules = (obj.autoReplyRules as GroupAutoReplyRule[]).slice(0, MAX_AUTOREPLY_RULES);
    }
    if (Array.isArray(obj.autoReactRules)) {
      this.autoReactRules = (obj.autoReactRules as GroupAutoReactRule[]).slice(0, MAX_AUTOREACT_RULES);
    }
    if (Array.isArray(obj.workflows)) {
      this.intelligence.restoreWorkflowsFromVersion(obj.workflows as GroupVisualWorkflow[]);
    }
    this.saveSuite();
    this.syncOverlappingLegacyConfig();
    this.intelligence.recordAudit({
      source: src,
      actor,
      scope: 'ACCOUNT',
      actionType: 'IMPORT_CONFIG',
      summary: 'Konfigurasi Group Automation Suite berhasil dipulihkan dari berkas ekspor.',
      status: 'SUCCESS',
    });
    this.logger.push('SUCCESS', 'GROUP', `Konfigurasi Group Automation Suite berhasil dipulihkan.`);
  }

  previewConfigRollback(versionId: string): ConfigRollbackPreview {
    return this.intelligence.previewRollback(versionId, {
      globalConfig: this.globalConfig,
      accountConfig: this.accountConfig,
      groupOverrides: this.groupOverrides,
      autoReplyRulesCount: this.autoReplyRules.length,
      autoReactRulesCount: this.autoReactRules.length,
    });
  }

  rollbackToVersion(
    versionId: string,
    auditMeta?: { source?: AuditActionSource; actor?: string }
  ): ConfigRollbackPreview {
    const src = auditMeta?.source ?? 'DASHBOARD';
    const actor = auditMeta?.actor ?? 'Dashboard';
    const preview = this.previewConfigRollback(versionId);
    const stored = this.intelligence.getStoredVersion(versionId);
    if (!preview.compatible || !stored) {
      this.intelligence.recordAudit({
        source: src,
        actor,
        scope: 'ACCOUNT',
        actionType: 'ROLLBACK_CONFIG',
        summary: `Rollback ke versi ${versionId} gagal/diblokir.`,
        status: 'FAILED',
        errorCode: 'ROLLBACK_INCOMPATIBLE',
        errorDetail: preview.compatibilityError || 'Snapshot tidak ditemukan',
      });
      throw new Error(preview.compatibilityError || 'Versi konfigurasi tidak dapat dipulihkan.');
    }

    this.captureSnapshot(src, actor, `Backup otomatis sebelum rollback ke ${versionId}`);
    this.globalConfig = sanitizeGroupSuiteConfig(stored.globalConfig);
    this.accountConfig = { ...stored.accountConfig };
    this.groupOverrides = { ...stored.groupOverrides };
    this.autoReplyRules = stored.autoReplyRules.slice(0, MAX_AUTOREPLY_RULES);
    this.autoReactRules = stored.autoReactRules.slice(0, MAX_AUTOREACT_RULES);
    this.intelligence.restoreWorkflowsFromVersion(stored.workflows);
    this.saveSuite();
    this.syncOverlappingLegacyConfig();

    this.intelligence.recordAudit({
      source: src,
      actor,
      scope: 'ACCOUNT',
      actionType: 'ROLLBACK_CONFIG',
      summary: `Rollback konfigurasi berhasil ke snapshot "${stored.reason}" (${preview.totalChanges} perubahan).`,
      status: 'SUCCESS',
    });
    return preview;
  }

  // ─── WARNINGS WITH TTL EXPIRY & AUDIT ───────────────────────────────────────
  private pruneExpiredWarnings(nowMs = Date.now()): void {
    let changed = false;
    for (const [key, entry] of this.warnings.entries()) {
      if (entry.expiresAtMs && entry.expiresAtMs <= nowMs) {
        this.warnings.delete(key);
        changed = true;
      }
    }
    if (changed) this.saveSuite();
  }

  listWarnings(groupJid?: string, nowMs = Date.now()): GroupWarningEntry[] {
    this.pruneExpiredWarnings(nowMs);
    const items = Array.from(this.warnings.values());
    const filtered = groupJid
      ? items.filter((w) => areSameGroupIdentity(w.groupJid, groupJid))
      : items;
    return filtered.sort((a, b) => b.updatedAtMs - a.updatedAtMs).map((w) => ({
      ...w,
      history: [...w.history],
    }));
  }

  addWarning(params: {
    groupJid: string;
    participantJid: string;
    reason: string;
    action?: string;
    nowMs?: number;
  }): { entry: GroupWarningEntry; maxWarnings: number; reachedMax: boolean } {
    const now = params.nowMs ?? Date.now();
    this.pruneExpiredWarnings(now);
    const cfg = this.resolveEffectiveConfig(params.groupJid);
    const groupKey = this.normalizeGroupKey(params.groupJid);
    const participantKey = canonicalizeGroupParticipantId(params.participantJid) || params.participantJid;
    const key = `${groupKey}:${participantKey}`;
    const boundaryGroupJid = toBaileysGroupJid(params.groupJid) || params.groupJid;
    const label = participantKey.split('@')[0]?.split(':')[0] || participantKey;
    const expiryMs =
      cfg.warningExpiryHours > 0 ? now + cfg.warningExpiryHours * 3600_000 : null;

    const prev = this.warnings.get(key);
    const nextCount = (prev?.count ?? 0) + 1;
    const nextEntry: GroupWarningEntry = {
      key,
      groupJid: boundaryGroupJid,
      participantJid: participantKey,
      participantLabel: maskPhoneNumber(label, this.configManager.get().sensorNomor),
      count: nextCount,
      reason: params.reason,
      updatedAtMs: now,
      expiresAtMs: expiryMs,
      history: [
        { atMs: now, reason: params.reason, action: params.action || 'WARN' },
        ...(prev?.history ?? []),
      ].slice(0, 20),
    };
    this.warnings.set(key, nextEntry);
    this.saveSuite();

    const stats = this.ensureStatsRecord(boundaryGroupJid);
    stats.warningsIssued += 1;
    this.saveStats();

    return {
      entry: { ...nextEntry, history: [...nextEntry.history] },
      maxWarnings: cfg.warningMaxCount,
      reachedMax: nextCount >= cfg.warningMaxCount,
    };
  }

  resetWarnings(groupJid?: string, participantJid?: string): { cleared: number } {
    let cleared = 0;
    if (groupJid && participantJid) {
      const groupKey = this.normalizeGroupKey(groupJid);
      const participantKey = canonicalizeGroupParticipantId(participantJid) || participantJid;
      const key = `${groupKey}:${participantKey}`;
      if (this.warnings.delete(key)) cleared = 1;
    } else {
      for (const [k, v] of this.warnings.entries()) {
        if (!groupJid || areSameGroupIdentity(v.groupJid, groupJid)) {
          this.warnings.delete(k);
          cleared += 1;
        }
      }
    }
    if (cleared > 0) this.saveSuite();
    return { cleared };
  }

  recordModerationAudit(entry: Omit<GroupModerationAuditEntry, 'id' | 'timestampMs'>): void {
    const rec: GroupModerationAuditEntry = {
      id: `ma_${Date.now().toString(36)}_${crypto.randomBytes(2).toString('hex')}`,
      timestampMs: Date.now(),
      ...entry,
    };
    this.moderationAudit = [rec, ...this.moderationAudit].slice(0, MAX_AUDIT_ENTRIES);
    this.saveSuite();
  }

  // ─── BATCH 2 + SMART MODERATION INTELLIGENCE (RULE-BASED) ───────────────────
  inspectGroupModeration(params: {
    groupJid: string;
    participantJid: string;
    text: string;
    mentionedJids?: string[];
    isCommand?: boolean;
    commandName?: string;
    senderIsAdmin: boolean;
    botIsAdmin: boolean;
    messageId?: string;
    dryRun?: boolean;
    nowMs?: number;
  }): ModerationInspectionOutput {
    const now = params.nowMs ?? Date.now();
    const cfg = this.resolveEffectiveConfig(params.groupJid);
    const maxWarnings = cfg.warningMaxCount;
    const policy = cfg.moderationIntelPolicy ?? 'WARN';
    const simulationMode = Boolean(params.dryRun || cfg.moderationSimulationMode);

    if (params.senderIsAdmin && cfg.exemptGroupAdmins) {
      return {
        exemptedAdmin: true,
        whitelistedMember: false,
        duplicateSuppressed: false,
        simulated: simulationMode,
        violated: false,
        featureId: null,
        actionMode: 'MONITOR_ONLY',
        policy,
        riskScore: 0,
        riskLevel: 'LOW',
        signals: [],
        reasons: [],
        shouldDeleteMessage: false,
        shouldNotifyWarning: false,
        shouldKick: false,
        shouldNotifyCooldownActive: false,
        warningCount: 0,
        maxWarnings,
        matchedDetail: '',
        explanation: 'Pengirim adalah Admin Grup dan aturan pengecualian admin aktif.',
        actionBlockedReason: null,
      };
    }

    const groupKey = this.normalizeGroupKey(params.groupJid);
    const pKey = canonicalizeGroupParticipantId(params.participantJid) || params.participantJid;
    const pDigits = normalizePhoneDigits(pKey.split('@')[0]?.split(':')[0] ?? pKey);
    const memberWhitelist = cfg.moderationMemberWhitelist ?? [];
    if (
      memberWhitelist.some(
        (w) =>
          w === pKey.toLowerCase() ||
          (pDigits && normalizePhoneDigits(w) === pDigits)
      )
    ) {
      return {
        exemptedAdmin: false,
        whitelistedMember: true,
        duplicateSuppressed: false,
        simulated: simulationMode,
        violated: false,
        featureId: null,
        actionMode: 'MONITOR_ONLY',
        policy,
        riskScore: 0,
        riskLevel: 'LOW',
        signals: [],
        reasons: [],
        shouldDeleteMessage: false,
        shouldNotifyWarning: false,
        shouldKick: false,
        shouldNotifyCooldownActive: false,
        warningCount: 0,
        maxWarnings,
        matchedDetail: '',
        explanation: 'Anggota termasuk dalam Whitelist Moderasi grup.',
        actionBlockedReason: null,
      };
    }

    // Duplicate event suppression prevents double-scoring the same messageId or instant duplicate burst
    if (!params.dryRun) {
      const dupWinMs = (cfg.moderationDuplicateWindowSec ?? 20) * 1000;
      const dupSignature = params.messageId
        ? `${groupKey}:id:${params.messageId}`
        : `${groupKey}:txt:${pKey}:${params.text.trim().slice(0, 80)}`;
      const prevDup = this.moderationDuplicateEvent.get(dupSignature);
      if (params.messageId && prevDup && now - prevDup < dupWinMs) {
        return {
          exemptedAdmin: false,
          whitelistedMember: false,
          duplicateSuppressed: true,
          simulated: simulationMode,
          violated: false,
          featureId: null,
          actionMode: 'MONITOR_ONLY',
          policy,
          riskScore: 0,
          riskLevel: 'LOW',
          signals: [],
          reasons: [],
          shouldDeleteMessage: false,
          shouldNotifyWarning: false,
          shouldKick: false,
          shouldNotifyCooldownActive: false,
          warningCount: 0,
          maxWarnings,
          matchedDetail: '',
          explanation: 'Event pesan duplikat dilewati untuk mencegah penalti ganda.',
          actionBlockedReason: 'DUPLICATE_EVENT_SUPPRESSED',
        };
      }
      if (params.messageId) {
        this.moderationDuplicateEvent.set(dupSignature, now);
        if (this.moderationDuplicateEvent.size > 800) {
          const firstKey = this.moderationDuplicateEvent.keys().next().value;
          if (firstKey) this.moderationDuplicateEvent.delete(firstKey);
        }
      }
    }

    const bucketKey = `${groupKey}:${pKey}`;
    const reasons: string[] = [];
    const matchedDetails: string[] = [];
    const signals: ModerationRiskSignal[] = [];
    const weights = cfg.moderationRiskWeights ?? {
      antiLink: 35,
      antiSpam: 30,
      antiToxic: 40,
      antiFloodMention: 35,
    };
    let primaryFeatureId: string | null = null;
    let actionMode: GroupModerationActionMode = 'MONITOR_ONLY';

    const rankMode = (
      current: GroupModerationActionMode,
      mode: GroupModerationActionMode
    ): GroupModerationActionMode => {
      const rank: Record<GroupModerationActionMode, number> = {
        MONITOR_ONLY: 0,
        WARN: 1,
        DELETE: 2,
        DELETE_AND_WARN: 3,
        KICK_ON_MAX_WARN: 4,
      };
      return rank[mode] > rank[current] ? mode : current;
    };

    // 1. AntiLink with Domain Whitelist & Blocked Domains
    if (this.isFeatureEnabled('mod.antilink', params.groupJid) && params.text) {
      const urls = extractUrlsFromText(params.text);
      const suspiciousUrls = urls.filter((u) => {
        const domain = extractDomainFromCandidateUrl(u);
        if (!domain) return false;
        const isWhitelisted = cfg.antiLinkWhitelist.some((w) => domainMatchesRule(domain, w));
        if (isWhitelisted) return false;
        if (cfg.antiLinkBlockedDomains.length > 0) {
          const isExplicitBlocked = cfg.antiLinkBlockedDomains.some((b) =>
            domainMatchesRule(domain, b)
          );
          if (isExplicitBlocked) return true;
        }
        return true;
      });

      if (suspiciousUrls.length > 0) {
        reasons.push('ANTI-LINK');
        const detail = suspiciousUrls.slice(0, 2).join(', ');
        matchedDetails.push(detail);
        const explicitBlockedHit = suspiciousUrls.some((u) => {
          const dom = extractDomainFromCandidateUrl(u);
          return dom && cfg.antiLinkBlockedDomains.some((b) => domainMatchesRule(dom, b));
        });
        signals.push({
          rule: 'ANTI-LINK',
          featureId: 'mod.antilink',
          weight: Math.min(100, weights.antiLink + (explicitBlockedHit ? 20 : 0)),
          detail: `Link mencurigakan: ${detail}`,
        });
        primaryFeatureId ??= 'mod.antilink';
        actionMode = rankMode(actionMode, cfg.antiLinkMode);
      }
    }

    // 2. AntiSpam (sliding window + repeated text + command flood)
    if (this.isFeatureEnabled('mod.antispam', params.groupJid)) {
      const winMs = cfg.antiSpamWindowSec * 1000;
      let spamDetected = false;
      const spamNotes: string[] = [];

      if (!params.dryRun) {
        const list = (this.spamMessageWindow.get(bucketKey) ?? []).filter((ts) => now - ts < winMs);
        list.push(now);
        this.spamMessageWindow.set(bucketKey, list);
        if (list.length > cfg.antiSpamMaxMessages) {
          spamDetected = true;
          spamNotes.push(`${list.length} pesan/${cfg.antiSpamWindowSec}s`);
        }

        const normText = params.text.trim().toLowerCase();
        if (normText.length >= 2) {
          const prevRep = this.spamRepeatTracker.get(bucketKey);
          if (prevRep && prevRep.text === normText && now - prevRep.ts < winMs * 3) {
            prevRep.count += 1;
            prevRep.ts = now;
            if (prevRep.count >= cfg.antiSpamRepeatMax) {
              spamDetected = true;
              spamNotes.push(`teks berulang x${prevRep.count}`);
            }
          } else {
            this.spamRepeatTracker.set(bucketKey, { text: normText, count: 1, ts: now });
          }
        }

        if (params.isCommand && params.commandName) {
          const prevCmd = this.spamCommandTracker.get(bucketKey);
          if (prevCmd && prevCmd.cmd === params.commandName && now - prevCmd.ts < winMs * 2) {
            prevCmd.count += 1;
            prevCmd.ts = now;
            if (prevCmd.count >= cfg.antiSpamCmdRepeatMax) {
              spamDetected = true;
              spamNotes.push(`spam command ${params.commandName} x${prevCmd.count}`);
            }
          } else {
            this.spamCommandTracker.set(bucketKey, { cmd: params.commandName, count: 1, ts: now });
          }
        }
      }

      if (spamDetected) {
        reasons.push('ANTI-SPAM');
        const detail = spamNotes.join(', ');
        matchedDetails.push(detail);
        signals.push({
          rule: 'ANTI-SPAM',
          featureId: 'mod.antispam',
          weight: weights.antiSpam,
          detail,
        });
        primaryFeatureId ??= 'mod.antispam';
        actionMode = rankMode(actionMode, cfg.antiSpamMode);
      }
    }

    // 3. AntiToxic (strictly rule-based lexical matching + whitelist, never claiming AI)
    if (
      this.isFeatureEnabled('mod.antitoxic', params.groupJid) &&
      params.text &&
      cfg.antiToxicBlockedWords.length > 0
    ) {
      const normalized = normalizeToxicCheckText(params.text, cfg.antiToxicSensitivity);
      let masked = normalized;
      for (const safeWord of cfg.antiToxicWhitelist) {
        if (!safeWord) continue;
        masked = masked.replace(new RegExp(escapeRegExp(safeWord), 'gi'), ' ');
      }

      const matchedWords: string[] = [];
      for (const bad of cfg.antiToxicBlockedWords) {
        const cleanBad = bad.trim().toLowerCase();
        if (!cleanBad) continue;
        if (cfg.antiToxicSensitivity === 'LOW') {
          const re = new RegExp(`(?:^|\\s|[.,!?;:()])${escapeRegExp(cleanBad)}(?:$|\\s|[.,!?;:()])`, 'i');
          if (re.test(masked)) matchedWords.push(cleanBad);
        } else if (cfg.antiToxicSensitivity === 'MEDIUM') {
          const re = new RegExp(`\\b${escapeRegExp(cleanBad)}`, 'i');
          if (re.test(masked) || masked.split(/\s+/).some((tok) => tok === cleanBad)) {
            matchedWords.push(cleanBad);
          }
        } else {
          if (masked.includes(cleanBad.replace(/[._*\-~|]/g, ''))) {
            matchedWords.push(cleanBad);
          }
        }
        if (matchedWords.length >= 3) break;
      }

      if (matchedWords.length > 0) {
        reasons.push('ANTI-TOXIC');
        const detail = matchedWords.join(', ');
        matchedDetails.push(detail);
        signals.push({
          rule: 'ANTI-TOXIC',
          featureId: 'mod.antitoxic',
          weight: Math.min(100, weights.antiToxic + (matchedWords.length > 1 ? 15 : 0)),
          detail: `Kata terlarang (${cfg.antiToxicSensitivity}): ${detail}`,
        });
        primaryFeatureId ??= 'mod.antitoxic';
        actionMode = rankMode(actionMode, cfg.antiToxicMode);
      }
    }

    // 4. AntiFloodMention
    if (this.isFeatureEnabled('mod.antifloodmention', params.groupJid)) {
      const structuredMentions = Array.isArray(params.mentionedJids) ? params.mentionedJids.length : 0;
      const inlineMentions = (params.text.match(/@\d{5,}/g) ?? []).length;
      const totalMentions = Math.max(structuredMentions, inlineMentions);
      if (totalMentions > cfg.antiFloodMentionMax) {
        reasons.push('ANTI-FLOOD-MENTION');
        const detail = `${totalMentions} mention (maks ${cfg.antiFloodMentionMax})`;
        matchedDetails.push(detail);
        signals.push({
          rule: 'ANTI-FLOOD-MENTION',
          featureId: 'mod.antifloodmention',
          weight: weights.antiFloodMention,
          detail,
        });
        primaryFeatureId ??= 'mod.antifloodmention';
        actionMode = rankMode(actionMode, cfg.antiFloodMentionMode);
      }
    }

    const violated = reasons.length > 0;
    if (!violated) {
      return {
        exemptedAdmin: false,
        whitelistedMember: false,
        duplicateSuppressed: false,
        simulated: simulationMode,
        violated: false,
        featureId: null,
        actionMode: 'MONITOR_ONLY',
        policy,
        riskScore: 0,
        riskLevel: 'LOW',
        signals: [],
        reasons: [],
        shouldDeleteMessage: false,
        shouldNotifyWarning: false,
        shouldKick: false,
        shouldNotifyCooldownActive: false,
        warningCount: 0,
        maxWarnings,
        matchedDetail: '',
        explanation: 'Tidak ditemukan pelanggaran aturan berbasis rule.',
        actionBlockedReason: null,
      };
    }

    // Factor in member prior warnings to risk score transparently
    const existingWarn = this.warnings.get(`${groupKey}:${pKey}`);
    const priorWarnBonus = existingWarn ? Math.min(20, existingWarn.count * 10) : 0;
    const rawRiskScore =
      signals.reduce((acc, s) => acc + s.weight, 0) + priorWarnBonus;
    const riskScore = Math.max(10, Math.min(100, rawRiskScore));
    const riskLevel = classifyRiskLevel(riskScore);

    // Apply policy constraint on actionMode cleanly (never weaken if OBSERVE_ONLY forces monitoring)
    if (policy === 'OBSERVE_ONLY' || simulationMode) {
      actionMode = 'MONITOR_ONLY';
    } else if (policy === 'WARN') {
      if (actionMode === 'MONITOR_ONLY' && riskScore >= (cfg.moderationThresholdWarn ?? 25)) {
        actionMode = 'WARN';
      }
    } else if (policy === 'DELETE') {
      if (riskScore >= (cfg.moderationThresholdDelete ?? 50)) {
        actionMode = rankMode(actionMode, cfg.warningEnabled ? 'DELETE_AND_WARN' : 'DELETE');
      } else if (actionMode === 'MONITOR_ONLY' && riskScore >= (cfg.moderationThresholdWarn ?? 25)) {
        actionMode = 'WARN';
      }
    } else if (policy === 'ESCALATE' && riskScore >= (cfg.moderationThresholdEscalate ?? 75)) {
      actionMode = rankMode(actionMode, cfg.warningAutoKick ? 'KICK_ON_MAX_WARN' : 'DELETE_AND_WARN');
    }

    const blockedReasons: string[] = [];
    if (simulationMode) {
      blockedReasons.push('Mode Simulasi/Observasi aktif: tindakan otomatis tidak dieksekusi.');
    }
    const wantsDelete =
      !simulationMode &&
      (actionMode === 'DELETE' ||
        actionMode === 'DELETE_AND_WARN' ||
        actionMode === 'KICK_ON_MAX_WARN');
    if (wantsDelete && !params.botIsAdmin) {
      blockedReasons.push('Hapus pesan dilewati karena bot bukan Admin Grup.');
    }
    const shouldDeleteMessage = wantsDelete && params.botIsAdmin;

    let warningCount = existingWarn?.count ?? 0;
    let shouldNotifyWarning = false;
    let shouldKick = false;

    const wantsWarn =
      !simulationMode &&
      cfg.warningEnabled &&
      (actionMode === 'WARN' || actionMode === 'DELETE_AND_WARN' || actionMode === 'KICK_ON_MAX_WARN');

    const cdKey = `${groupKey}:${pKey}`;
    const lastNotice = this.moderationNoticeCooldown.get(cdKey) ?? 0;
    const noticeAllowed = now - lastNotice >= cfg.antiSpamCooldownSec * 1000;

    if (wantsWarn) {
      const warnRes = this.addWarning({
        groupJid: params.groupJid,
        participantJid: params.participantJid,
        reason: reasons.join(', '),
        action: actionMode,
        nowMs: now,
      });
      warningCount = warnRes.entry.count;
      shouldNotifyWarning = noticeAllowed;
      if (noticeAllowed) this.moderationNoticeCooldown.set(cdKey, now);

      if ((actionMode === 'KICK_ON_MAX_WARN' || cfg.warningAutoKick) && warnRes.reachedMax) {
        if (params.botIsAdmin) {
          shouldKick = true;
        } else {
          blockedReasons.push('Auto-kick diblokir karena bot bukan Admin Grup.');
        }
      }
    }

    const detailStr = matchedDetails.join(' · ') || reasons.join(', ');
    const actionTakenLabel = simulationMode
      ? 'SIMULATION_OBSERVE'
      : shouldKick
        ? 'KICK_ON_MAX_WARN'
        : shouldDeleteMessage && wantsWarn
          ? 'DELETE_AND_WARN'
          : shouldDeleteMessage
            ? 'DELETE'
            : wantsWarn
              ? 'WARN'
              : 'MONITOR_ONLY';

    const explanation = [
      `Terdeteksi ${reasons.join(', ')} (skor risiko ${riskScore}/100 · ${riskLevel}).`,
      signals.map((s) => s.detail).join('; '),
      `Kebijakan: ${policy} -> Aksi: ${actionTakenLabel}.`,
      blockedReasons.length > 0 ? blockedReasons.join(' ') : '',
    ]
      .filter(Boolean)
      .join(' ');

    if (!params.dryRun) {
      const stats = this.ensureStatsRecord(params.groupJid);
      stats.moderationTriggers += 1;
      this.saveStats();

      const memberLabel = maskPhoneNumber(
        pKey.split('@')[0] || 'Anggota',
        this.configManager.get().sensorNomor
      );
      this.recordModerationAudit({
        groupJid: toBaileysGroupJid(params.groupJid) || params.groupJid,
        participantJid: pKey,
        featureId: primaryFeatureId || 'mod.general',
        reason: `${reasons.join(', ')}${detailStr ? ` (${detailStr})` : ''}`,
        actionTaken: actionTakenLabel,
        botIsAdmin: params.botIsAdmin,
        riskScore,
        riskLevel,
        explanation,
        actionBlockedReason: blockedReasons[0] ?? null,
        simulated: simulationMode,
        policy,
      });

      this.intelligence.recordMemberRiskEvent({
        groupJid: params.groupJid,
        participantJid: pKey,
        participantLabel: memberLabel,
        featureId: primaryFeatureId || 'mod.general',
        riskScore,
        riskLevel,
        reason: `${reasons.join(', ')} (${detailStr})`,
        actionTaken: actionTakenLabel,
        simulated: simulationMode,
        nowMs: now,
      });

      this.recordActivityEvent({
        groupJid: params.groupJid,
        type: 'MODERATION',
        actorLabel: memberLabel,
        detail: `${reasons.join(', ')} [${riskLevel} ${riskScore}/100] -> ${actionTakenLabel}`,
      });
    }

    return {
      exemptedAdmin: false,
      whitelistedMember: false,
      duplicateSuppressed: false,
      simulated: simulationMode,
      violated: true,
      featureId: primaryFeatureId,
      actionMode,
      policy,
      riskScore,
      riskLevel,
      signals,
      reasons,
      shouldDeleteMessage,
      shouldNotifyWarning,
      shouldKick,
      shouldNotifyCooldownActive: !noticeAllowed && wantsWarn,
      warningCount,
      maxWarnings,
      matchedDetail: detailStr,
      explanation,
      actionBlockedReason: blockedReasons[0] ?? null,
    };
  }

  // ─── BATCH 3: PER-GROUP AUTOREPLY & AUTOREACT ───────────────────────────────
  listAutoReplyRules(groupJid?: string): GroupAutoReplyRule[] {
    const filtered = groupJid
      ? this.autoReplyRules.filter((r) => areSameGroupIdentity(r.groupJid, groupJid))
      : this.autoReplyRules;
    return filtered
      .sort((a, b) => b.priority - a.priority || b.updatedAtMs - a.updatedAtMs)
      .map((r) => ({ ...r, keywords: [...r.keywords] }));
  }

  upsertAutoReplyRule(input: {
    id?: string;
    groupJid: string;
    name: string;
    keywords: string[];
    matchMode?: 'contains' | 'exact' | 'startsWith';
    replyText: string;
    priority?: number;
    cooldownSec?: number;
    enabled?: boolean;
  }): GroupAutoReplyRule {
    const boundaryGroup = toBaileysGroupJid(input.groupJid);
    if (!boundaryGroup) throw new Error('JID grup tidak valid untuk aturan AutoReply.');
    const name = String(input.name ?? '').trim().slice(0, 80);
    const replyText = String(input.replyText ?? '').trim().slice(0, 2000);
    const keywords = sanitizeStringArray(input.keywords, 30, 80);
    if (!name) throw new Error('Nama aturan AutoReply grup wajib diisi.');
    if (keywords.length === 0) throw new Error('Minimal 1 kata kunci wajib diisi.');
    if (!replyText) throw new Error('Teks balasan AutoReply wajib diisi.');

    const existing = input.id ? this.autoReplyRules.find((r) => r.id === input.id) : undefined;
    const rule: GroupAutoReplyRule = {
      id: existing?.id ?? `gar_${crypto.randomBytes(4).toString('hex')}`,
      groupJid: boundaryGroup,
      name,
      keywords,
      matchMode:
        input.matchMode === 'exact' || input.matchMode === 'startsWith'
          ? input.matchMode
          : 'contains',
      replyText,
      priority: clampInt(input.priority, existing?.priority ?? 10, 1, 100),
      cooldownSec: clampInt(input.cooldownSec, existing?.cooldownSec ?? 30, 0, 86_400),
      enabled: input.enabled ?? existing?.enabled ?? true,
      hitCount: existing?.hitCount ?? 0,
      updatedAtMs: Date.now(),
    };
    this.autoReplyRules = [rule, ...this.autoReplyRules.filter((r) => r.id !== rule.id)].slice(
      0,
      MAX_AUTOREPLY_RULES
    );
    this.saveSuite();
    return { ...rule, keywords: [...rule.keywords] };
  }

  deleteAutoReplyRule(id: string): boolean {
    const before = this.autoReplyRules.length;
    this.autoReplyRules = this.autoReplyRules.filter((r) => r.id !== id);
    if (this.autoReplyRules.length !== before) {
      this.saveSuite();
      return true;
    }
    return false;
  }

  evaluateGroupAutoReply(params: {
    groupJid: string;
    senderJid: string;
    text: string;
    isCommand: boolean;
    nowMs?: number;
  }): { rule: GroupAutoReplyRule; replyText: string } | null {
    if (params.isCommand || !this.isFeatureEnabled('auto.reply_group', params.groupJid)) {
      return null;
    }
    const now = params.nowMs ?? Date.now();
    const clean = params.text.trim().toLowerCase();
    if (!clean) return null;

    const rules = this.listAutoReplyRules(params.groupJid).filter((r) => r.enabled);
    for (const rule of rules) {
      const matched = rule.keywords.some((kw) => {
        if (rule.matchMode === 'exact') return clean === kw;
        if (rule.matchMode === 'startsWith') return clean.startsWith(kw);
        return clean.includes(kw);
      });
      if (!matched) continue;

      const cdKey = `${rule.id}:${this.normalizeGroupKey(params.groupJid)}:${params.senderJid}`;
      const prev = this.autoReplyCooldown.get(cdKey);
      if (rule.cooldownSec > 0 && prev && now - prev < rule.cooldownSec * 1000) {
        return null;
      }
      this.autoReplyCooldown.set(cdKey, now);

      const target = this.autoReplyRules.find((r) => r.id === rule.id);
      if (target) {
        target.hitCount += 1;
        this.saveSuite();
      }
      return { rule, replyText: rule.replyText };
    }
    return null;
  }

  listAutoReactRules(groupJid?: string): GroupAutoReactRule[] {
    const filtered = groupJid
      ? this.autoReactRules.filter((r) => areSameGroupIdentity(r.groupJid, groupJid))
      : this.autoReactRules;
    return filtered.map((r) => ({ ...r, keywords: [...r.keywords] }));
  }

  upsertAutoReactRule(input: {
    id?: string;
    groupJid: string;
    keywords: string[];
    emoji: string;
    cooldownSec?: number;
    enabled?: boolean;
  }): GroupAutoReactRule {
    const boundaryGroup = toBaileysGroupJid(input.groupJid);
    if (!boundaryGroup) throw new Error('JID grup tidak valid untuk AutoReact.');
    const keywords = sanitizeStringArray(input.keywords, 30, 64);
    const emoji = String(input.emoji ?? '').trim().slice(0, 12);
    if (keywords.length === 0) throw new Error('Minimal 1 kata kunci wajib diisi.');
    if (!emoji) throw new Error('Emoji reaksi wajib diisi.');

    const existing = input.id ? this.autoReactRules.find((r) => r.id === input.id) : undefined;
    const rule: GroupAutoReactRule = {
      id: existing?.id ?? `grc_${crypto.randomBytes(4).toString('hex')}`,
      groupJid: boundaryGroup,
      keywords,
      emoji,
      cooldownSec: clampInt(input.cooldownSec, existing?.cooldownSec ?? 15, 0, 86_400),
      enabled: input.enabled ?? existing?.enabled ?? true,
      hitCount: existing?.hitCount ?? 0,
      updatedAtMs: Date.now(),
    };
    this.autoReactRules = [rule, ...this.autoReactRules.filter((r) => r.id !== rule.id)].slice(
      0,
      MAX_AUTOREACT_RULES
    );
    this.saveSuite();
    return { ...rule, keywords: [...rule.keywords] };
  }

  deleteAutoReactRule(id: string): boolean {
    const before = this.autoReactRules.length;
    this.autoReactRules = this.autoReactRules.filter((r) => r.id !== id);
    if (this.autoReactRules.length !== before) {
      this.saveSuite();
      return true;
    }
    return false;
  }

  evaluateGroupAutoReact(params: {
    groupJid: string;
    text: string;
    nowMs?: number;
  }): GroupAutoReactRule | null {
    if (!this.isFeatureEnabled('auto.react', params.groupJid)) return null;
    const now = params.nowMs ?? Date.now();
    const clean = params.text.trim().toLowerCase();
    if (!clean) return null;

    const rules = this.listAutoReactRules(params.groupJid).filter((r) => r.enabled);
    for (const rule of rules) {
      if (!rule.keywords.some((kw) => clean.includes(kw))) continue;
      const cdKey = `${rule.id}:${this.normalizeGroupKey(params.groupJid)}`;
      const prev = this.autoReactCooldown.get(cdKey);
      if (rule.cooldownSec > 0 && prev && now - prev < rule.cooldownSec * 1000) {
        return null;
      }
      this.autoReactCooldown.set(cdKey, now);
      const target = this.autoReactRules.find((r) => r.id === rule.id);
      if (target) {
        target.hitCount += 1;
        this.saveSuite();
      }
      return rule;
    }
    return null;
  }

  // ─── BATCH 2 & 4: ANTIDELETE LOGS, STATS, ACTIVITY & LOCAL CHATBACKUP ───────
  recordAntiDeleteEvent(entry: Omit<GroupAntiDeleteRecord, 'id' | 'capturedAtMs'>): void {
    const rec: GroupAntiDeleteRecord = {
      id: `ad_${Date.now().toString(36)}_${crypto.randomBytes(2).toString('hex')}`,
      capturedAtMs: Date.now(),
      ...entry,
    };
    this.antiDeleteLogs = [rec, ...this.antiDeleteLogs].slice(0, MAX_ANTIDELETE_ENTRIES);
    this.saveSuite();
    if (entry.groupJid.endsWith('@g.us')) {
      this.recordActivityEvent({
        groupJid: entry.groupJid,
        type: 'ANTI_DELETE',
        actorLabel: entry.senderName,
        detail: `Pesan ditarik pengirim: "${entry.contentPreview.slice(0, 80)}"`,
      });
    }
  }

  private ensureStatsRecord(groupJid: string, subjectHint?: string): GroupStatsRecord {
    const boundary = toBaileysGroupJid(groupJid) || groupJid;
    const key = this.normalizeGroupKey(boundary);
    let existing = this.statsByGroup.get(key);
    if (!existing) {
      existing = {
        groupJid: boundary,
        groupSubject: subjectHint || boundary,
        messagesTotal: 0,
        textMessages: 0,
        mediaMessages: 0,
        commandsExecuted: 0,
        moderationTriggers: 0,
        warningsIssued: 0,
        joinsCount: 0,
        leavesCount: 0,
        participantCounts: {},
        lastActivityAtMs: Date.now(),
      };
      this.statsByGroup.set(key, existing);
    } else if (subjectHint && subjectHint !== boundary) {
      existing.groupSubject = subjectHint;
    }
    return existing;
  }

  recordObservedGroupMessage(params: {
    groupJid: string;
    groupSubject?: string;
    senderJid: string;
    senderName: string;
    messageType: string;
    text: string;
    isMedia: boolean;
    isCommand: boolean;
    timestampMs?: number;
  }): void {
    const now = params.timestampMs ?? Date.now();
    const boundary = toBaileysGroupJid(params.groupJid) || params.groupJid;
    const stats = this.ensureStatsRecord(boundary, params.groupSubject);
    stats.messagesTotal += 1;
    if (params.isMedia) stats.mediaMessages += 1;
    else stats.textMessages += 1;
    if (params.isCommand) stats.commandsExecuted += 1;
    stats.lastActivityAtMs = now;

    const pKey = canonicalizeGroupParticipantId(params.senderJid) || params.senderJid;
    if (pKey) {
      stats.participantCounts[pKey] = (stats.participantCounts[pKey] ?? 0) + 1;
      // Keep top 80 active participants per group bounded
      const keys = Object.keys(stats.participantCounts);
      if (keys.length > 80) {
        keys
          .sort((a, b) => stats.participantCounts[b] - stats.participantCounts[a])
          .slice(80)
          .forEach((drop) => delete stats.participantCounts[drop]);
      }
    }
    this.saveStats();

    // Local ChatBackup buffer (strictly in-app observed session buffer)
    const cfg = this.resolveEffectiveConfig(boundary);
    const maxPerGroup = cfg.chatBackupMaxMessagesPerGroup;
    const bufEntry: GroupChatBufferEntry = {
      id: `cb_${now.toString(36)}_${crypto.randomBytes(2).toString('hex')}`,
      groupJid: boundary,
      senderJid: pKey,
      senderName: params.senderName || 'Anggota',
      messageType: params.messageType || 'TEXT',
      text: params.text.slice(0, 1000),
      timestampMs: now,
    };
    this.chatBuffer.push(bufEntry);
    // Trim per group cap & global cap
    const groupMsgs = this.chatBuffer.filter((m) => areSameGroupIdentity(m.groupJid, boundary));
    if (groupMsgs.length > maxPerGroup) {
      const dropId = groupMsgs[0]?.id;
      if (dropId) this.chatBuffer = this.chatBuffer.filter((m) => m.id !== dropId);
    }
    if (this.chatBuffer.length > MAX_CHAT_BUFFER_GLOBAL) {
      this.chatBuffer = this.chatBuffer.slice(this.chatBuffer.length - MAX_CHAT_BUFFER_GLOBAL);
    }
    this.scheduleSaveChatBuffer();
  }

  recordGroupJoinLeave(groupJid: string, groupSubject: string, action: 'add' | 'remove', count: number): void {
    const stats = this.ensureStatsRecord(groupJid, groupSubject);
    if (action === 'add') stats.joinsCount += count;
    else stats.leavesCount += count;
    stats.lastActivityAtMs = Date.now();
    this.saveStats();
    this.recordActivityEvent({
      groupJid,
      type: action === 'add' ? 'JOIN' : 'LEAVE',
      actorLabel: `${count} anggota`,
      detail: action === 'add' ? `Anggota bergabung ke ${groupSubject}` : `Anggota keluar dari ${groupSubject}`,
    });
  }

  recordActivityEvent(event: Omit<GroupActivityEvent, 'id' | 'timestampMs'>): void {
    const boundary = toBaileysGroupJid(event.groupJid) || event.groupJid;
    const item: GroupActivityEvent = {
      id: `act_${Date.now().toString(36)}_${crypto.randomBytes(2).toString('hex')}`,
      timestampMs: Date.now(),
      ...event,
      groupJid: boundary,
    };
    this.activityTimeline = [item, ...this.activityTimeline].slice(0, MAX_ACTIVITY_ENTRIES);
    this.saveStats();
  }

  getGroupStats(groupJid: string): GroupStatsRecord {
    return { ...this.ensureStatsRecord(groupJid) };
  }

  listActivityTimeline(groupJid?: string, limit = 50): GroupActivityEvent[] {
    const filtered = groupJid
      ? this.activityTimeline.filter((e) => areSameGroupIdentity(e.groupJid, groupJid))
      : this.activityTimeline;
    return filtered.slice(0, limit).map((e) => ({ ...e }));
  }

  exportLocalChatBackup(params: {
    groupJid: string;
    groupSubject?: string;
    consentConfirmed: boolean;
    format: 'json' | 'txt';
    passphrase?: string;
  }): {
    fileName: string;
    mimeType: string;
    encrypted: boolean;
    messageCount: number;
    content: string | EncryptedBackupEnvelope;
    honestScopeNote: string;
  } {
    if (!params.consentConfirmed) {
      throw new Error(
        'Persetujuan privasi wajib dicentang/disetujui sebelum mengekspor ChatBackup lokal grup.'
      );
    }
    const boundary = toBaileysGroupJid(params.groupJid) || params.groupJid;
    const messages = this.chatBuffer.filter((m) => areSameGroupIdentity(m.groupJid, boundary));
    const stats = this.ensureStatsRecord(boundary, params.groupSubject);
    const effective = this.resolveEffectiveConfig(boundary);
    const timeline = this.listActivityTimeline(boundary, 80);
    const honestScopeNote =
      'Batasan jujur WhatsApp/Baileys: Ekspor ini hanya mencakup metadata grup, aturan, statistik, dan buffer pesan yang sempat diterima saat runtime bot aktif (bukan riwayat pesan lama sebelum bot menyala). Tersimpan lokal saja.';

    const safeSlug = (stats.groupSubject || boundary).replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 32);
    const dateTag = new Date().toISOString().slice(0, 10);

    if (params.passphrase && params.passphrase.trim()) {
      const payload = {
        format: 'CUYARA_GROUP_CHATBACKUP_V1',
        exportedAtIso: new Date().toISOString(),
        groupJid: boundary,
        groupSubject: stats.groupSubject,
        honestScopeNote,
        stats,
        effectiveConfig: effective,
        timeline,
        bufferedMessages: messages,
      };
      const encrypted = encryptBackupBundle(payload, params.passphrase.trim());
      return {
        fileName: `cuyara-chatbackup-${safeSlug}-${dateTag}.enc.json`,
        mimeType: 'application/json',
        encrypted: true,
        messageCount: messages.length,
        content: encrypted,
        honestScopeNote,
      };
    }

    if (params.format === 'txt') {
      const lines = [
        `CUYARA CORE - LOCAL CHAT BACKUP`,
        `Grup: ${stats.groupSubject} (${boundary})`,
        `Tanggal Ekspor: ${new Date().toISOString()}`,
        `Catatan Cakupan: ${honestScopeNote}`,
        `Total Pesan Tercatat (Sesi Aktif): ${stats.messagesTotal} · Buffer Tersedia: ${messages.length}`,
        `---`,
        ...messages.map(
          (m) =>
            `[${new Date(m.timestampMs).toISOString()}] ${m.senderName} (${m.messageType}): ${m.text || '(media/non-teks)'}`
        ),
      ];
      return {
        fileName: `cuyara-chatbackup-${safeSlug}-${dateTag}.txt`,
        mimeType: 'text/plain; charset=utf-8',
        encrypted: false,
        messageCount: messages.length,
        content: lines.join('\n'),
        honestScopeNote,
      };
    }

    const jsonBundle = {
      format: 'CUYARA_GROUP_CHATBACKUP_V1',
      exportedAtIso: new Date().toISOString(),
      groupJid: boundary,
      groupSubject: stats.groupSubject,
      honestScopeNote,
      stats,
      effectiveConfig: effective,
      timeline,
      bufferedMessages: messages,
    };
    return {
      fileName: `cuyara-chatbackup-${safeSlug}-${dateTag}.json`,
      mimeType: 'application/json',
      encrypted: false,
      messageCount: messages.length,
      content: JSON.stringify(jsonBundle, null, 2),
      honestScopeNote,
    };
  }

  // ─── BATCH 1 HELPER: NATIVE WHATSAPP POLL & PIN/UNPIN ──────────────────────
  async sendNativePoll(
    sock: WASocket,
    groupJid: string,
    question: string,
    options: string[],
    multiSelect = false,
    rememberSentId?: (id: string | undefined | null) => void
  ): Promise<string | null> {
    const cleanQ = question.trim().slice(0, 255);
    const cleanOpts = options.map((o) => o.trim().slice(0, 100)).filter(Boolean);
    if (!cleanQ) throw new Error('Pertanyaan polling tidak boleh kosong.');
    if (cleanOpts.length < 2 || cleanOpts.length > 12) {
      throw new Error('Polling WhatsApp membutuhkan minimal 2 dan maksimal 12 pilihan jawaban.');
    }
    const sent = await sock.sendMessage(groupJid, {
      poll: {
        name: cleanQ,
        values: cleanOpts,
        selectableCount: multiSelect ? cleanOpts.length : 1,
      },
    });
    rememberSentId?.(sent?.key?.id);
    this.recordActivityEvent({
      groupJid,
      type: 'COMMAND',
      actorLabel: 'Poll',
      detail: `Poll dibuat: "${cleanQ}" (${cleanOpts.length} opsi)`,
    });
    return sent?.key?.id ?? null;
  }

  async sendPinInChat(
    sock: WASocket,
    groupJid: string,
    targetKey: proto.IMessageKey,
    action: 'PIN' | 'UNPIN',
    durationHours: 24 | 168 | 720 = 168,
    rememberSentId?: (id: string | undefined | null) => void
  ): Promise<void> {
    const durationSec = durationHours === 24 ? 86400 : durationHours === 720 ? 2592000 : 604800;
    const pinType =
      action === 'PIN' ? proto.PinInChat.Type.PIN_FOR_ALL : proto.PinInChat.Type.UNPIN_FOR_ALL;
    const sent = await sock.sendMessage(groupJid, {
      pin: targetKey,
      type: pinType,
      time: durationSec as 86400 | 604800 | 2592000,
    });
    rememberSentId?.(sent?.key?.id);
    this.recordActivityEvent({
      groupJid,
      type: 'COMMAND',
      actorLabel: action,
      detail: action === 'PIN' ? `Pesan disematkan (${durationHours} jam)` : 'Sematan pesan dilepas',
    });
  }

  // ─── INTELLIGENCE DELEGATION (AUDIT, WORKFLOWS, PROFILES, CAPABILITIES) ────
  listAuditLogs(filter?: {
    source?: AuditActionSource;
    status?: AuditExecutionStatus;
    groupJid?: string;
    limit?: number;
  }): ConfigAuditEntry[] {
    return this.intelligence.listAuditLogs(filter);
  }

  listConfigVersions(): ConfigSnapshotVersion[] {
    return this.intelligence.listConfigVersions();
  }

  listMemberRiskProfiles(groupJid?: string): ModerationMemberProfile[] {
    return this.intelligence.listMemberRiskProfiles(groupJid);
  }

  clearMemberRiskProfiles(groupJid?: string): number {
    return this.intelligence.clearMemberRiskProfiles(groupJid);
  }

  listWorkflows(groupJid?: string): GroupVisualWorkflow[] {
    return this.intelligence.listWorkflows(groupJid);
  }

  listWorkflowExecutions(workflowId?: string, limit = 80): WorkflowExecutionRecord[] {
    return this.intelligence.listWorkflowExecutions(workflowId, limit);
  }

  upsertWorkflow(
    input: Parameters<GroupIntelligenceEngine['upsertWorkflow']>[0],
    auditMeta?: { source?: AuditActionSource; actor?: string }
  ): GroupVisualWorkflow {
    const src = auditMeta?.source ?? 'DASHBOARD';
    const actor = auditMeta?.actor ?? 'Dashboard';
    this.captureSnapshot(src, actor, `Sebelum simpan workflow "${input.name}"`);
    const saved = this.intelligence.upsertWorkflow(input);
    this.intelligence.recordAudit({
      source: src,
      actor,
      scope: 'WORKFLOW',
      targetGroupJid: saved.groupJid !== 'ALL_GROUPS' ? saved.groupJid : undefined,
      actionType: input.id ? 'UPDATE_WORKFLOW' : 'CREATE_WORKFLOW',
      summary: `Workflow visual "${saved.name}" (${saved.trigger}) disimpan.`,
      after: saved,
      status: 'SUCCESS',
    });
    return saved;
  }

  toggleWorkflow(id: string, enabled: boolean): GroupVisualWorkflow {
    const updated = this.intelligence.toggleWorkflow(id, enabled);
    this.intelligence.recordAudit({
      source: 'DASHBOARD',
      actor: 'Dashboard',
      scope: 'WORKFLOW',
      actionType: 'TOGGLE_WORKFLOW',
      summary: `Workflow "${updated.name}" ${enabled ? 'diaktifkan' : 'dinonaktifkan'}.`,
      after: { id, enabled },
      status: 'SUCCESS',
    });
    return updated;
  }

  duplicateWorkflow(id: string): GroupVisualWorkflow {
    const copy = this.intelligence.duplicateWorkflow(id);
    this.intelligence.recordAudit({
      source: 'DASHBOARD',
      actor: 'Dashboard',
      scope: 'WORKFLOW',
      actionType: 'DUPLICATE_WORKFLOW',
      summary: `Workflow "${copy.name}" dibuat sebagai salinan nonaktif.`,
      after: { id: copy.id },
      status: 'SUCCESS',
    });
    return copy;
  }

  deleteWorkflow(id: string): boolean {
    const deleted = this.intelligence.deleteWorkflow(id);
    if (deleted) {
      this.intelligence.recordAudit({
        source: 'DASHBOARD',
        actor: 'Dashboard',
        scope: 'WORKFLOW',
        actionType: 'DELETE_WORKFLOW',
        summary: `Workflow ${id} dihapus.`,
        status: 'SUCCESS',
      });
    }
    return deleted;
  }

  dryRunWorkflow(params: Parameters<GroupIntelligenceEngine['dryRunWorkflow']>[0]): WorkflowDryRunResult {
    return this.intelligence.dryRunWorkflow(params);
  }

  evaluateWorkflows(ctx: WorkflowEvaluationContext): WorkflowPlannedExecution[] {
    return this.intelligence.evaluateWorkflowEvent(ctx);
  }

  markWorkflowCompleted(params: Parameters<GroupIntelligenceEngine['markWorkflowCompleted']>[0]): void {
    this.intelligence.markWorkflowCompleted(params);
  }

  getIntelligenceStorageDiagnostics() {
    return {
      suiteFileReady: fs.existsSync(this.suitePath),
      statsFileReady: fs.existsSync(this.statsPath),
      ...this.intelligence.getStorageDiagnostics(),
    };
  }

  getMultiAccountSummaryStats(): {
    activeFeaturesCount: number;
    workflowsCount: number;
    activeWorkflowsCount: number;
    warningsCount: number;
    moderationTriggersCount: number;
    lastActivityAtMs: number | null;
  } {
    this.pruneExpiredWarnings();
    let activeFeaturesCount = 0;
    for (const def of CUYARA_FEATURE_REGISTRY) {
      if (this.isFeatureEnabled(def.id)) activeFeaturesCount += 1;
    }
    const wfs = this.intelligence.listWorkflows();
    let moderationTriggersCount = 0;
    let lastActivityAtMs: number | null = null;
    for (const st of this.statsByGroup.values()) {
      moderationTriggersCount += st.moderationTriggers;
      if (!lastActivityAtMs || st.lastActivityAtMs > lastActivityAtMs) {
        lastActivityAtMs = st.lastActivityAtMs;
      }
    }
    return {
      activeFeaturesCount,
      workflowsCount: wfs.length,
      activeWorkflowsCount: wfs.filter((w) => w.enabled).length,
      warningsCount: this.warnings.size,
      moderationTriggersCount,
      lastActivityAtMs,
    };
  }

  evaluateCapabilities(params: {
    sock: WASocket | null | undefined;
    isConnected: boolean;
    groupsSummary: Array<{ groupJid: string; botIsAdmin: boolean }>;
  }) {
    return this.intelligence.evaluateCapabilities({
      sock: params.sock,
      isConnected: params.isConnected,
      effectiveConfig: this.resolveEffectiveConfig(),
      isFeatureEnabled: (id) => this.isFeatureEnabled(id),
      groupsSummary: params.groupsSummary,
    });
  }

  async buildSnapshot(
    joinedGroups: Array<{
      jid: string;
      groupId?: string;
      subject: string;
      size: number;
      isAdmin?: boolean;
      isAnnounceLocked?: boolean | null;
    }>
  ): Promise<GroupManagementCenterSnapshot> {
    this.pruneExpiredWarnings();
    const allWarnings = this.listWarnings();
    const chatBufferCounts: Record<string, number> = {};
    for (const item of this.chatBuffer) {
      const k = this.normalizeGroupKey(item.groupJid);
      chatBufferCounts[k] = (chatBufferCounts[k] ?? 0) + 1;
    }

    const groups = joinedGroups.map((g) => {
      const gKey = this.normalizeGroupKey(g.jid);
      const eff = this.resolveEffectiveConfig(g.jid);
      const stats = this.ensureStatsRecord(g.jid, g.subject);
      return {
        groupJid: g.jid,
        groupId: g.groupId || gKey,
        subject: g.subject,
        size: g.size,
        botIsAdmin: Boolean(g.isAdmin),
        isAnnounceLocked: g.isAnnounceLocked ?? null,
        hasCustomOverride: Boolean(
          this.groupOverrides[gKey] && Object.keys(this.groupOverrides[gKey]).length > 0
        ),
        effectiveConfig: eff,
        warningsCount: allWarnings.filter((w) => areSameGroupIdentity(w.groupJid, g.jid)).length,
        stats,
      };
    });

    const nowMs = Date.now();
    return {
      botId: this.botId,
      botLabel: this.botLabel,
      globalConfig: sanitizeGroupSuiteConfig(this.globalConfig),
      accountConfig: { ...this.accountConfig },
      groupOverrides: { ...this.groupOverrides },
      groups,
      autoReplyRules: this.listAutoReplyRules(),
      autoReactRules: this.listAutoReactRules(),
      warnings: allWarnings,
      moderationAudit: this.moderationAudit.slice(0, 120).map((a) => ({ ...a })),
      antiDeleteLogs: this.antiDeleteLogs.slice(0, 80).map((d) => ({ ...d })),
      activityTimeline: this.listActivityTimeline(undefined, 120),
      chatBufferCounts,
      auditLogs: this.intelligence.listAuditLogs({ limit: 150 }),
      configVersions: this.intelligence.listConfigVersions(),
      workflows: this.intelligence.listWorkflows(),
      workflowExecutions: this.intelligence.listWorkflowExecutions(undefined, 100),
      memberRiskProfiles: this.intelligence.listMemberRiskProfiles(),
      dataFreshness: {
        snapshotSource: joinedGroups.length > 0 ? 'LIVE_SOCKET_AND_LOCAL' : 'LOCAL_CACHE_ONLY',
        groupsMetadataLive: joinedGroups.length > 0,
        statsObservedOnly: true,
        capturedAtMs: nowMs,
        staleAfterSec: 45,
      },
      updatedAtMs: nowMs,
    };
  }
}

export function getParticipantMetadataInfo(
  participants: Array<{ id: string; phoneNumber?: string; admin?: string | null }>,
  candidateIdentifiers: string[]
): { found: boolean; isOwner: boolean; isAdmin: boolean; participantId: string | null } {
  const normSet = new Set(
    candidateIdentifiers.flatMap((id) => {
      const s = String(id ?? '').trim();
      if (!s) return [];
      const norm = s.includes('@') ? jidNormalizedUser(s) : s;
      const canon = canonicalizeGroupParticipantId(s);
      const digits = normalizePhoneDigits(s.split('@')[0]?.split(':')[0] ?? s);
      return [norm, canon, digits].filter(Boolean);
    })
  );

  for (const p of participants) {
    const pNorm = p.id ? jidNormalizedUser(p.id) : '';
    const pCanon = canonicalizeGroupParticipantId(p.id);
    const pDigits = p.id ? normalizePhoneDigits(p.id.split('@')[0]?.split(':')[0] ?? '') : '';
    const pPhoneDigits = p.phoneNumber
      ? normalizePhoneDigits(p.phoneNumber.split('@')[0]?.split(':')[0] ?? '')
      : '';

    const matched =
      (pNorm && normSet.has(pNorm)) ||
      (pCanon && normSet.has(pCanon)) ||
      (pDigits && normSet.has(pDigits)) ||
      (pPhoneDigits && normSet.has(pPhoneDigits)) ||
      candidateIdentifiers.some((cid) => cid.includes('@') && p.id && areJidsSameUser(cid, p.id));

    if (matched) {
      const isOwner = p.admin === 'superadmin';
      const isAdmin = p.admin === 'admin' || p.admin === 'superadmin';
      return { found: true, isOwner, isAdmin, participantId: p.id };
    }
  }

  return { found: false, isOwner: false, isAdmin: false, participantId: null };
}

export async function fetchJoinedGroupsExtended(
  sock: WASocket | null | undefined
): Promise<
  Array<{
    jid: string;
    groupId: string;
    subject: string;
    size: number;
    isAdmin: boolean;
    isAnnounceLocked: boolean | null;
  }>
> {
  if (!sock || !sock.user || typeof sock.groupFetchAllParticipating !== 'function') {
    return [];
  }
  try {
    const rawMap = await sock.groupFetchAllParticipating();
    const ownIds = [sock.user.id, (sock.user as { lid?: string } | undefined)?.lid].filter(
      (v): v is string => Boolean(v)
    );
    const rows: Array<{
      jid: string;
      groupId: string;
      subject: string;
      size: number;
      isAdmin: boolean;
      isAnnounceLocked: boolean | null;
    }> = [];
    const seen = new Set<string>();

    for (const [k, raw] of Object.entries(rawMap ?? {})) {
      const jid = raw?.id || k;
      if (!isGroupTransportJid(jid)) continue;
      const gId = canonicalizeGroupId(jid) || jid;
      if (seen.has(gId)) continue;
      seen.add(gId);
      const participants = Array.isArray(raw?.participants) ? raw.participants : [];
      const botMeta = getParticipantMetadataInfo(
        participants.map((p) => ({
          id: p.id,
          phoneNumber: (p as { phoneNumber?: string }).phoneNumber,
          admin: p.admin ?? null,
        })),
        ownIds
      );
      rows.push({
        jid: toBaileysGroupJid(jid) || jid,
        groupId: gId,
        subject: typeof raw?.subject === 'string' && raw.subject.trim() ? raw.subject.trim() : gId,
        size: participants.length,
        isAdmin: botMeta.isAdmin,
        isAnnounceLocked:
          typeof (raw as { announce?: boolean }).announce === 'boolean'
            ? Boolean((raw as { announce?: boolean }).announce)
            : null,
      });
    }
    return rows.sort((a, b) => a.subject.localeCompare(b.subject));
  } catch {
    return [];
  }
}

export async function safeResolveGroupMetadataDetailed(
  sock: WASocket | null | undefined,
  groupJid: string
) {
  const safe = await resolveGroupMetadataSafe(sock, groupJid);
  let desc = '';
  let announce: boolean | null = null;
  let restrict: boolean | null = null;
  let owner: string | null = null;
  if (sock && safe.transportJid && typeof sock.groupMetadata === 'function') {
    try {
      const full = await sock.groupMetadata(safe.transportJid);
      desc = typeof full?.desc === 'string' ? full.desc : '';
      announce = typeof full?.announce === 'boolean' ? full.announce : null;
      restrict = typeof full?.restrict === 'boolean' ? full.restrict : null;
      owner = typeof full?.owner === 'string' ? full.owner : null;
    } catch {
      // Fallback safely
    }
  }
  return { ...safe, desc, announce, restrict, owner };
}

export { CUYARA_FEATURE_REGISTRY };
