import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { WASocket } from '@whiskeysockets/baileys';
import { resolveSafeSubpath } from './configManager.ts';
import { areSameGroupIdentity, canonicalizeGroupId, toBaileysGroupJid } from './groupIdentity.ts';
import { sanitizeLogText } from './logger.ts';
import {
  CUYARA_FEATURE_REGISTRY,
  findRegistryFeatureById,
} from '../src/core/groupFeatureRegistry.ts';
import type {
  AuditActionSource,
  AuditExecutionStatus,
  GroupVisualActionSpec,
  GroupVisualActionType,
  GroupVisualCondition,
  GroupVisualConditionOperator,
  GroupVisualTriggerType,
  GroupVisualWorkflow,
  CapabilityVerificationLevel,
  ConfigAuditEntry,
  ConfigRollbackDiffItem,
  ConfigRollbackPreview,
  ConfigSnapshotVersion,
  FeatureCapabilityStatusItem,
  GroupAutoReactRule,
  GroupAutoReplyRule,
  GroupFeatureSuiteConfig,
  ModerationMemberProfile,
  ModerationRiskLevel,
  WorkflowDryRunResult,
  WorkflowExecutionRecord,
} from './types.ts';

const MAX_CONFIG_AUDIT = 350;
const MAX_SNAPSHOT_VERSIONS = 25;
const MAX_WORKFLOWS = 80;
const MAX_WORKFLOW_EXECUTIONS = 250;
const MAX_MEMBER_PROFILES = 250;

const SECRET_KEY_RE =
  /(secret|token|password|passphrase|pairing|apikey|api_key|auth|creds|private|session|cookie|key)/i;

export const ALLOWED_WORKFLOW_TRIGGERS: readonly GroupVisualTriggerType[] = [
  'MEMBER_JOIN',
  'MESSAGE_LINK',
  'MESSAGE_KEYWORD',
  'AFK_ACTIVE',
  'SCHEDULE_TICK',
];

export const ALLOWED_WORKFLOW_CONDITIONS: readonly GroupVisualConditionOperator[] = [
  'EQUALS',
  'CONTAINS',
  'NOT_CONTAINS',
  'MIN_MEMBER_COUNT',
  'BOT_IS_ADMIN',
  'KEYWORD_MATCH',
];

export const WORKFLOW_ACTION_TO_REGISTRY: Record<GroupVisualActionType, string> = {
  SEND_GROUP_MESSAGE: 'group.welcome',
  SEND_WELCOME_DM: 'group.tagnewmember',
  APPLY_WARNING: 'mod.warning',
  DELETE_MESSAGE: 'group.autodelete_command',
  LOCK_GROUP: 'mod.grouplock',
  UNLOCK_GROUP: 'mod.grouplock',
  LOG_SECURITY_NOTE: 'analytics.stats',
};

export interface WorkflowTemplatePreset {
  templateId: string;
  name: string;
  description: string;
  trigger: GroupVisualTriggerType;
  triggerValue?: string;
  scheduleIntervalMinutes?: number;
  conditions: Array<{ type: GroupVisualConditionOperator; value: string }>;
  actions: Array<{
    type: GroupVisualActionType;
    registryFeatureId: string;
    messageTemplate?: string;
    requireBotAdmin?: boolean;
  }>;
  priority: number;
  cooldownSec: number;
}

export const VISUAL_WORKFLOW_TEMPLATES: readonly WorkflowTemplatePreset[] = [
  {
    templateId: 'tpl_welcome_rules',
    name: 'Sambutan Anggota Baru & Pengingat Aturan',
    description:
      'Mengirim pesan ramah ke grup saat anggota baru masuk (jika fitur aktif dan grup mencukupi jumlah minimal anggota).',
    trigger: 'MEMBER_JOIN',
    conditions: [{ type: 'MIN_MEMBER_COUNT', value: '2' }],
    actions: [
      {
        type: 'SEND_GROUP_MESSAGE',
        registryFeatureId: 'group.welcome',
        messageTemplate:
          'Halo {user}, selamat datang di *{group}*! Mohon baca aturan grup sebelum berdiskusi.',
      },
    ],
    priority: 50,
    cooldownSec: 15,
  },
  {
    templateId: 'tpl_link_guard',
    name: 'Penjaga Tautan Otomatis',
    description:
      'Jika ada pesan berisi tautan eksternal saat bot menjadi Admin Grup, catat pelanggaran dan hapus pesan.',
    trigger: 'MESSAGE_LINK',
    conditions: [{ type: 'BOT_IS_ADMIN', value: 'true' }],
    actions: [
      {
        type: 'APPLY_WARNING',
        registryFeatureId: 'mod.warning',
        messageTemplate: 'Tautan tidak diizinkan oleh aturan grup.',
        requireBotAdmin: false,
      },
      {
        type: 'DELETE_MESSAGE',
        registryFeatureId: 'mod.antilink',
        requireBotAdmin: true,
      },
    ],
    priority: 85,
    cooldownSec: 10,
  },
  {
    templateId: 'tpl_keyword_info',
    name: 'Respon Cepat Kata Kunci Informasi',
    description:
      'Balas otomatis informasi jadwal/aturan saat anggota mengirim kata kunci tertentu tanpa memakai kode.',
    trigger: 'MESSAGE_KEYWORD',
    triggerValue: 'jadwal,aturan,info',
    conditions: [{ type: 'KEYWORD_MATCH', value: 'jadwal,aturan,info' }],
    actions: [
      {
        type: 'SEND_GROUP_MESSAGE',
        registryFeatureId: 'auto.reply_group',
        messageTemplate:
          'Halo {user}, informasi dan aturan resmi *{group}* dapat dilihat di deskripsi grup atau ketik #rules.',
      },
    ],
    priority: 40,
    cooldownSec: 45,
  },
  {
    templateId: 'tpl_afk_mention',
    name: 'Notifikasi Mode AFK Saat Admin/Bot Disebut',
    description:
      'Memberi kabar ramah di grup ketika status AFK sedang aktif dan pesan menyebut admin/bot.',
    trigger: 'AFK_ACTIVE',
    conditions: [{ type: 'NOT_CONTAINS', value: 'urgent-bypass' }],
    actions: [
      {
        type: 'SEND_GROUP_MESSAGE',
        registryFeatureId: 'auto.reply_group',
        messageTemplate:
          'Saat ini pengelola sedang AFK ({afk_reason}). Pesan Anda sudah tercatat dan akan dibalas setelah online.',
      },
    ],
    priority: 60,
    cooldownSec: 120,
  },
  {
    templateId: 'tpl_periodic_digest',
    name: 'Pengingat Berkala Grup (Terjadwal)',
    description:
      'Mengirim pengingat etika grup secara berkala sesuai interval menit yang aman dan tahan restart.',
    trigger: 'SCHEDULE_TICK',
    scheduleIntervalMinutes: 180,
    conditions: [],
    actions: [
      {
        type: 'SEND_GROUP_MESSAGE',
        registryFeatureId: 'group.rules',
        messageTemplate:
          'Pengingat berkala *{group}*: Jaga diskusi tetap tertib, hindari spam dan tautan mencurigakan.',
      },
    ],
    priority: 20,
    cooldownSec: 300,
  },
];

export function redactAuditValue(value: unknown, keyHint = '', depth = 0): unknown {
  if (depth > 5) return '[ringkas]';
  if (keyHint && SECRET_KEY_RE.test(keyHint)) {
    if (value === undefined || value === null || value === '') return null;
    if (typeof value === 'boolean' || typeof value === 'number') return value;
    return '[TERSEMBUNYI]';
  }
  if (value === null || value === undefined) return value;
  if (typeof value === 'string') {
    return sanitizeLogText(value).slice(0, 300);
  }
  if (typeof value === 'number' || typeof value === 'boolean') {
    return value;
  }
  if (Array.isArray(value)) {
    return value.slice(0, 15).map((item) => redactAuditValue(item, '', depth + 1));
  }
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    const entries = Object.entries(value as Record<string, unknown>).slice(0, 40);
    for (const [k, v] of entries) {
      out[k] = redactAuditValue(v, k, depth + 1);
    }
    return out;
  }
  return String(value);
}

export function classifyRiskLevel(score: number): ModerationRiskLevel {
  if (score >= 75) return 'CRITICAL';
  if (score >= 50) return 'HIGH';
  if (score >= 25) return 'MEDIUM';
  return 'LOW';
}

function assertSafeWorkflowText(raw: unknown, fieldName: string, maxLen = 800): string {
  const s = String(raw ?? '').trim().slice(0, maxLen);
  if (/<\s*script|javascript:|eval\(|new\s+function\(/i.test(s)) {
    throw new Error(`Input ${fieldName} ditolak karena mengandung pola skrip tidak aman.`);
  }
  return s;
}

interface StoredSnapshotPayload {
  id: string;
  createdAtMs: number;
  source: AuditActionSource;
  actor: string;
  reason: string;
  globalConfig: GroupFeatureSuiteConfig;
  accountConfig: Partial<GroupFeatureSuiteConfig>;
  groupOverrides: Record<string, Partial<GroupFeatureSuiteConfig>>;
  autoReplyRules: GroupAutoReplyRule[];
  autoReactRules: GroupAutoReactRule[];
  workflows: GroupVisualWorkflow[];
}

interface PersistedAuditAndVersionsFile {
  auditLogs: ConfigAuditEntry[];
  versions: StoredSnapshotPayload[];
  memberProfiles: ModerationMemberProfile[];
}

interface PersistedWorkflowsFile {
  workflows: GroupVisualWorkflow[];
  executions: WorkflowExecutionRecord[];
}

export interface WorkflowEvaluationContext {
  trigger: GroupVisualTriggerType;
  groupJid: string;
  groupSubject: string;
  memberCount: number;
  botIsAdmin: boolean;
  senderJid?: string;
  senderName?: string;
  messageText?: string;
  hasLink?: boolean;
  isAfkActive?: boolean;
  afkReason?: string;
  eventId?: string;
  isBotSelfMessage?: boolean;
  nowMs?: number;
  visitedWorkflowIds?: Set<string>;
}

export interface WorkflowPlannedExecution {
  workflow: GroupVisualWorkflow;
  actions: Array<{
    spec: GroupVisualActionSpec;
    renderedMessage: string;
  }>;
}

export class GroupIntelligenceEngine {
  private readonly auditPath: string;
  private readonly workflowsPath: string;
  private readonly botId: string;

  private auditLogs: ConfigAuditEntry[] = [];
  private versions: StoredSnapshotPayload[] = [];
  private workflows: GroupVisualWorkflow[] = [];
  private executions: WorkflowExecutionRecord[] = [];
  private memberProfiles = new Map<string, ModerationMemberProfile>();
  private readonly eventDedupCache = new Map<string, number>();

  constructor(params: { storageRootDir: string; botId: string }) {
    const resolved = path.resolve(params.storageRootDir);
    fs.mkdirSync(resolved, { recursive: true });
    this.auditPath = resolveSafeSubpath(resolved, 'group-audit.json');
    this.workflowsPath = resolveSafeSubpath(resolved, 'group-workflows.json');
    this.botId = params.botId;
    this.load();
  }

  private load(): void {
    if (fs.existsSync(this.auditPath)) {
      try {
        const parsed = JSON.parse(
          fs.readFileSync(this.auditPath, 'utf8')
        ) as Partial<PersistedAuditAndVersionsFile>;
        if (Array.isArray(parsed.auditLogs)) {
          this.auditLogs = parsed.auditLogs.slice(0, MAX_CONFIG_AUDIT);
        }
        if (Array.isArray(parsed.versions)) {
          this.versions = parsed.versions.slice(0, MAX_SNAPSHOT_VERSIONS);
        }
        if (Array.isArray(parsed.memberProfiles)) {
          for (const p of parsed.memberProfiles.slice(0, MAX_MEMBER_PROFILES)) {
            if (p && p.key) this.memberProfiles.set(p.key, p);
          }
        }
      } catch {
        // Recover cleanly with empty audit arrays if corrupt
      }
    } else {
      this.saveAuditAndVersions();
    }

    if (fs.existsSync(this.workflowsPath)) {
      try {
        const parsed = JSON.parse(
          fs.readFileSync(this.workflowsPath, 'utf8')
        ) as Partial<PersistedWorkflowsFile>;
        if (Array.isArray(parsed.workflows)) {
          this.workflows = parsed.workflows.slice(0, MAX_WORKFLOWS);
        }
        if (Array.isArray(parsed.executions)) {
          this.executions = parsed.executions.slice(0, MAX_WORKFLOW_EXECUTIONS);
        }
      } catch {
        // Recover cleanly
      }
    } else {
      this.saveWorkflows();
    }
  }

  private saveAuditAndVersions(): void {
    const payload: PersistedAuditAndVersionsFile = {
      auditLogs: this.auditLogs.slice(0, MAX_CONFIG_AUDIT),
      versions: this.versions.slice(0, MAX_SNAPSHOT_VERSIONS),
      memberProfiles: Array.from(this.memberProfiles.values())
        .sort((a, b) => b.lastViolationAtMs - a.lastViolationAtMs)
        .slice(0, MAX_MEMBER_PROFILES),
    };
    const tmp = `${this.auditPath}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(payload, null, 2), 'utf8');
    fs.renameSync(tmp, this.auditPath);
  }

  private saveWorkflows(): void {
    const payload: PersistedWorkflowsFile = {
      workflows: this.workflows.slice(0, MAX_WORKFLOWS),
      executions: this.executions.slice(0, MAX_WORKFLOW_EXECUTIONS),
    };
    const tmp = `${this.workflowsPath}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(payload, null, 2), 'utf8');
    fs.renameSync(tmp, this.workflowsPath);
  }

  getStorageDiagnostics(): {
    auditFileReady: boolean;
    workflowsFileReady: boolean;
    versionsCount: number;
    lastBackupAtMs: number | null;
  } {
    return {
      auditFileReady: fs.existsSync(this.auditPath),
      workflowsFileReady: fs.existsSync(this.workflowsPath),
      versionsCount: this.versions.length,
      lastBackupAtMs: this.versions[0]?.createdAtMs ?? null,
    };
  }

  // ─── AUDIT & SNAPSHOT RECOVERY (IMPROVEMENT D) ────────────────────────────
  recordAudit(entry: {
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
    const cleanBefore = redactAuditValue(entry.before ?? {});
    const cleanAfter = redactAuditValue(entry.after ?? {});
    const rec: ConfigAuditEntry = {
      id: `aud_${Date.now().toString(36)}_${crypto.randomBytes(2).toString('hex')}`,
      botId: this.botId,
      source: entry.source,
      actor: sanitizeLogText(entry.actor || 'System').slice(0, 80),
      scope: entry.scope,
      targetGroupJid: entry.targetGroupJid
        ? toBaileysGroupJid(entry.targetGroupJid) || entry.targetGroupJid
        : undefined,
      targetMemberJid: entry.targetMemberJid ? sanitizeLogText(entry.targetMemberJid) : undefined,
      actionType: String(entry.actionType).slice(0, 64),
      summary: sanitizeLogText(entry.summary).slice(0, 240),
      beforePreview:
        cleanBefore && typeof cleanBefore === 'object' && !Array.isArray(cleanBefore)
          ? (cleanBefore as Record<string, unknown>)
          : {},
      afterPreview:
        cleanAfter && typeof cleanAfter === 'object' && !Array.isArray(cleanAfter)
          ? (cleanAfter as Record<string, unknown>)
          : {},
      status: entry.status,
      errorCode: entry.errorCode ? String(entry.errorCode).slice(0, 48) : null,
      errorDetail: entry.errorDetail ? sanitizeLogText(entry.errorDetail).slice(0, 200) : null,
      timestampMs: Date.now(),
    };
    this.auditLogs = [rec, ...this.auditLogs].slice(0, MAX_CONFIG_AUDIT);
    this.saveAuditAndVersions();
    return rec;
  }

  listAuditLogs(filter?: {
    source?: AuditActionSource;
    status?: AuditExecutionStatus;
    groupJid?: string;
    limit?: number;
  }): ConfigAuditEntry[] {
    let items = this.auditLogs;
    if (filter?.source) items = items.filter((i) => i.source === filter.source);
    if (filter?.status) items = items.filter((i) => i.status === filter.status);
    if (filter?.groupJid) {
      items = items.filter(
        (i) => i.targetGroupJid && areSameGroupIdentity(i.targetGroupJid, filter.groupJid!)
      );
    }
    const limit = Math.max(1, Math.min(250, filter?.limit ?? 120));
    return items.slice(0, limit);
  }

  captureConfigSnapshot(params: {
    source: AuditActionSource;
    actor: string;
    reason: string;
    globalConfig: GroupFeatureSuiteConfig;
    accountConfig: Partial<GroupFeatureSuiteConfig>;
    groupOverrides: Record<string, Partial<GroupFeatureSuiteConfig>>;
    autoReplyRules: GroupAutoReplyRule[];
    autoReactRules: GroupAutoReactRule[];
  }): ConfigSnapshotVersion {
    const snap: StoredSnapshotPayload = {
      id: `ver_${Date.now().toString(36)}_${crypto.randomBytes(2).toString('hex')}`,
      createdAtMs: Date.now(),
      source: params.source,
      actor: sanitizeLogText(params.actor || 'Admin').slice(0, 80),
      reason: sanitizeLogText(params.reason || 'Snapshot otomatis sebelum perubahan').slice(0, 140),
      globalConfig: JSON.parse(JSON.stringify(params.globalConfig)) as GroupFeatureSuiteConfig,
      accountConfig: JSON.parse(
        JSON.stringify(params.accountConfig)
      ) as Partial<GroupFeatureSuiteConfig>,
      groupOverrides: JSON.parse(
        JSON.stringify(params.groupOverrides)
      ) as Record<string, Partial<GroupFeatureSuiteConfig>>,
      autoReplyRules: JSON.parse(JSON.stringify(params.autoReplyRules)) as GroupAutoReplyRule[],
      autoReactRules: JSON.parse(JSON.stringify(params.autoReactRules)) as GroupAutoReactRule[],
      workflows: JSON.parse(JSON.stringify(this.workflows)) as GroupVisualWorkflow[],
    };
    this.versions = [snap, ...this.versions].slice(0, MAX_SNAPSHOT_VERSIONS);
    this.saveAuditAndVersions();
    return this.toVersionSummary(snap);
  }

  private toVersionSummary(v: StoredSnapshotPayload): ConfigSnapshotVersion {
    return {
      id: v.id,
      createdAtMs: v.createdAtMs,
      source: v.source,
      actor: v.actor,
      reason: v.reason,
      autoReplyRulesCount: v.autoReplyRules.length,
      autoReactRulesCount: v.autoReactRules.length,
      workflowsCount: v.workflows.length,
      groupOverridesCount: Object.keys(v.groupOverrides).length,
    };
  }

  listConfigVersions(): ConfigSnapshotVersion[] {
    return this.versions.map((v) => this.toVersionSummary(v));
  }

  getStoredVersion(versionId: string): StoredSnapshotPayload | null {
    return this.versions.find((v) => v.id === versionId) ?? null;
  }

  previewRollback(
    versionId: string,
    currentState: {
      globalConfig: GroupFeatureSuiteConfig;
      accountConfig: Partial<GroupFeatureSuiteConfig>;
      groupOverrides: Record<string, Partial<GroupFeatureSuiteConfig>>;
      autoReplyRulesCount: number;
      autoReactRulesCount: number;
    }
  ): ConfigRollbackPreview {
    const honestWhatsAppNotice =
      'Catatan jujur: Rollback hanya memulihkan konfigurasi fitur, aturan moderasi, AutoReply/React, dan workflow di aplikasi. Aksi WhatsApp yang sudah terkirim (misalnya mengeluarkan anggota atau menghapus pesan) tidak dapat ditarik kembali.';
    const target = this.getStoredVersion(versionId);
    if (!target) {
      return {
        versionId,
        createdAtMs: 0,
        reason: 'Versi tidak ditemukan',
        compatible: false,
        compatibilityError: 'Snapshot konfigurasi tidak ditemukan atau sudah terhapus dari retensi.',
        changes: [],
        totalChanges: 0,
        honestWhatsAppNotice,
      };
    }
    if (!target.globalConfig || typeof target.globalConfig !== 'object') {
      return {
        versionId,
        createdAtMs: target.createdAtMs,
        reason: target.reason,
        compatible: false,
        compatibilityError: 'Skema snapshot konfigurasi tidak kompatibel.',
        changes: [],
        totalChanges: 0,
        honestWhatsAppNotice,
      };
    }

    const changes: ConfigRollbackDiffItem[] = [];
    const keys = new Set([
      ...Object.keys(currentState.globalConfig),
      ...Object.keys(target.globalConfig),
    ]);
    for (const k of keys) {
      const curVal = (currentState.globalConfig as unknown as Record<string, unknown>)[k];
      const tgtVal = (target.globalConfig as unknown as Record<string, unknown>)[k];
      if (JSON.stringify(curVal) !== JSON.stringify(tgtVal)) {
        changes.push({
          path: `globalConfig.${k}`,
          currentValue: redactAuditValue(curVal, k),
          targetValue: redactAuditValue(tgtVal, k),
        });
      }
    }

    if (JSON.stringify(currentState.accountConfig) !== JSON.stringify(target.accountConfig)) {
      changes.push({
        path: 'accountConfig',
        currentValue: redactAuditValue(currentState.accountConfig),
        targetValue: redactAuditValue(target.accountConfig),
      });
    }
    if (JSON.stringify(currentState.groupOverrides) !== JSON.stringify(target.groupOverrides)) {
      changes.push({
        path: 'groupOverrides',
        currentValue: `${Object.keys(currentState.groupOverrides).length} grup`,
        targetValue: `${Object.keys(target.groupOverrides).length} grup`,
      });
    }
    if (currentState.autoReplyRulesCount !== target.autoReplyRules.length) {
      changes.push({
        path: 'autoReplyRules.length',
        currentValue: currentState.autoReplyRulesCount,
        targetValue: target.autoReplyRules.length,
      });
    }
    if (currentState.autoReactRulesCount !== target.autoReactRules.length) {
      changes.push({
        path: 'autoReactRules.length',
        currentValue: currentState.autoReactRulesCount,
        targetValue: target.autoReactRules.length,
      });
    }
    if (this.workflows.length !== target.workflows.length) {
      changes.push({
        path: 'workflows.length',
        currentValue: this.workflows.length,
        targetValue: target.workflows.length,
      });
    }

    return {
      versionId: target.id,
      createdAtMs: target.createdAtMs,
      reason: target.reason,
      compatible: true,
      changes: changes.slice(0, 60),
      totalChanges: changes.length,
      honestWhatsAppNotice,
    };
  }

  restoreWorkflowsFromVersion(workflows: GroupVisualWorkflow[]): void {
    this.workflows = JSON.parse(JSON.stringify(workflows)) as GroupVisualWorkflow[];
    this.saveWorkflows();
  }

  // ─── MEMBER RISK PROFILES (IMPROVEMENT B) ─────────────────────────────────
  recordMemberRiskEvent(params: {
    groupJid: string;
    participantJid: string;
    participantLabel: string;
    featureId: string;
    riskScore: number;
    riskLevel: ModerationRiskLevel;
    reason: string;
    actionTaken: string;
    simulated: boolean;
    nowMs?: number;
  }): ModerationMemberProfile {
    const now = params.nowMs ?? Date.now();
    const gKey = canonicalizeGroupId(params.groupJid) || params.groupJid;
    const key = `${gKey}:${params.participantJid}`;
    const boundaryGroup = toBaileysGroupJid(params.groupJid) || params.groupJid;
    const prev = this.memberProfiles.get(key);
    const nextProfile: ModerationMemberProfile = {
      key,
      groupJid: boundaryGroup,
      participantJid: params.participantJid,
      participantLabel: params.participantLabel,
      totalViolations: (prev?.totalViolations ?? 0) + 1,
      lastRiskScore: params.riskScore,
      maxRiskScore: Math.max(prev?.maxRiskScore ?? 0, params.riskScore),
      lastRiskLevel: params.riskLevel,
      lastReason: params.reason,
      lastActionTaken: params.actionTaken,
      lastViolationAtMs: now,
      recentEvents: [
        {
          atMs: now,
          featureId: params.featureId,
          riskScore: params.riskScore,
          riskLevel: params.riskLevel,
          reason: params.reason,
          actionTaken: params.actionTaken,
          simulated: params.simulated,
        },
        ...(prev?.recentEvents ?? []),
      ].slice(0, 15),
    };
    this.memberProfiles.set(key, nextProfile);
    this.saveAuditAndVersions();
    return nextProfile;
  }

  listMemberRiskProfiles(groupJid?: string): ModerationMemberProfile[] {
    const items = Array.from(this.memberProfiles.values());
    const filtered = groupJid
      ? items.filter((p) => areSameGroupIdentity(p.groupJid, groupJid))
      : items;
    return filtered.sort((a, b) => b.lastViolationAtMs - a.lastViolationAtMs).slice(0, 120);
  }

  clearMemberRiskProfiles(groupJid?: string): number {
    let cleared = 0;
    for (const [k, v] of this.memberProfiles.entries()) {
      if (!groupJid || areSameGroupIdentity(v.groupJid, groupJid)) {
        this.memberProfiles.delete(k);
        cleared += 1;
      }
    }
    if (cleared > 0) this.saveAuditAndVersions();
    return cleared;
  }

  // ─── VISUAL AUTOMATION BUILDER (IMPROVEMENT C) ────────────────────────────
  listWorkflows(groupJid?: string): GroupVisualWorkflow[] {
    const filtered = groupJid
      ? this.workflows.filter(
          (w) => w.groupJid === 'ALL_GROUPS' || areSameGroupIdentity(w.groupJid, groupJid)
        )
      : this.workflows;
    return [...filtered]
      .sort((a, b) => b.priority - a.priority || b.updatedAtMs - a.updatedAtMs)
      .map((w) => ({
        ...w,
        conditions: w.conditions.map((c) => ({ ...c })),
        actions: w.actions.map((a) => ({ ...a })),
      }));
  }

  listWorkflowExecutions(workflowId?: string, limit = 80): WorkflowExecutionRecord[] {
    const filtered = workflowId
      ? this.executions.filter((e) => e.workflowId === workflowId)
      : this.executions;
    return filtered.slice(0, limit);
  }

  upsertWorkflow(input: {
    id?: string;
    name: string;
    description?: string;
    groupJid?: string;
    trigger: GroupVisualTriggerType;
    triggerValue?: string;
    conditions?: Array<{ id?: string; type: GroupVisualConditionOperator; value?: string }>;
    actions: Array<{
      id?: string;
      type: GroupVisualActionType;
      registryFeatureId?: string;
      messageTemplate?: string;
      requireBotAdmin?: boolean;
    }>;
    priority?: number;
    cooldownSec?: number;
    scheduleIntervalMinutes?: number;
    enabled?: boolean;
    templateId?: string | null;
  }): GroupVisualWorkflow {
    const name = assertSafeWorkflowText(input.name, 'nama workflow', 90);
    if (!name) throw new Error('Nama workflow wajib diisi.');
    const description = assertSafeWorkflowText(input.description ?? '', 'deskripsi', 240);

    if (!ALLOWED_WORKFLOW_TRIGGERS.includes(input.trigger)) {
      throw new Error(`Trigger "${String(input.trigger)}" tidak diizinkan oleh Visual Automation Builder.`);
    }

    const rawGroup = String(input.groupJid ?? 'ALL_GROUPS').trim();
    const groupJid =
      rawGroup === '' || rawGroup === 'ALL_GROUPS' || rawGroup === 'ACCOUNT'
        ? 'ALL_GROUPS'
        : toBaileysGroupJid(rawGroup) || '';
    if (!groupJid) {
      throw new Error('Target grup workflow tidak valid.');
    }

    const rawConditions = Array.isArray(input.conditions) ? input.conditions : [];
    const conditions: GroupVisualCondition[] = rawConditions.slice(0, 8).map((c, idx) => {
      if (!ALLOWED_WORKFLOW_CONDITIONS.includes(c.type)) {
        throw new Error(`Kondisi "${String(c.type)}" tidak didukung oleh builder deklaratif.`);
      }
      return {
        id: c.id || `cnd_${idx + 1}_${crypto.randomBytes(2).toString('hex')}`,
        type: c.type,
        value: assertSafeWorkflowText(c.value ?? '', `nilai kondisi #${idx + 1}`, 200),
      };
    });

    const rawActions = Array.isArray(input.actions) ? input.actions : [];
    if (rawActions.length === 0) {
      throw new Error('Workflow minimal harus memiliki 1 aksi yang valid.');
    }
    const actions: GroupVisualActionSpec[] = rawActions.slice(0, 6).map((a, idx) => {
      const mappedFeature = WORKFLOW_ACTION_TO_REGISTRY[a.type];
      if (!mappedFeature) {
        throw new Error(`Aksi "${String(a.type)}" tidak terdaftar pada allowlist aksi aman.`);
      }
      const featureId = a.registryFeatureId && findRegistryFeatureById(a.registryFeatureId)
        ? a.registryFeatureId
        : mappedFeature;
      const msgTpl =
        a.messageTemplate !== undefined
          ? assertSafeWorkflowText(a.messageTemplate, `template aksi #${idx + 1}`, 1000)
          : undefined;
      return {
        id: a.id || `act_${idx + 1}_${crypto.randomBytes(2).toString('hex')}`,
        type: a.type,
        registryFeatureId: featureId,
        messageTemplate: msgTpl,
        requireBotAdmin:
          typeof a.requireBotAdmin === 'boolean'
            ? a.requireBotAdmin
            : a.type === 'DELETE_MESSAGE' || a.type === 'LOCK_GROUP' || a.type === 'UNLOCK_GROUP',
      };
    });

    // Guard against obvious self-loop: sending a keyword-triggering message when trigger matches same keyword
    if (input.trigger === 'MESSAGE_KEYWORD') {
      const triggerKws = String(input.triggerValue ?? '')
        .toLowerCase()
        .split(/[,\s]+/)
        .filter((k) => k.length >= 2);
      for (const act of actions) {
        if (act.type === 'SEND_GROUP_MESSAGE' && act.messageTemplate) {
          const tplLower = act.messageTemplate.toLowerCase();
          if (triggerKws.some((kw) => tplLower.includes(kw)) && Number(input.cooldownSec ?? 30) === 0) {
            throw new Error(
              'Potensi loop terdeteksi: teks balasan mengandung kata kunci pemicu tanpa cooldown.'
            );
          }
        }
      }
    }

    const existing = input.id ? this.workflows.find((w) => w.id === input.id) : undefined;
    const priority = Math.max(1, Math.min(100, Math.floor(Number(input.priority ?? existing?.priority ?? 50) || 50)));
    const cooldownSec = Math.max(5, Math.min(86_400, Math.floor(Number(input.cooldownSec ?? existing?.cooldownSec ?? 30) || 30)));
    const scheduleIntervalMinutes =
      input.trigger === 'SCHEDULE_TICK'
        ? Math.max(5, Math.min(10_080, Math.floor(Number(input.scheduleIntervalMinutes ?? existing?.scheduleIntervalMinutes ?? 60) || 60)))
        : undefined;

    const wf: GroupVisualWorkflow = {
      id: existing?.id ?? `wf_${crypto.randomBytes(4).toString('hex')}`,
      name,
      description,
      botId: this.botId,
      groupJid,
      trigger: input.trigger,
      triggerValue: input.triggerValue
        ? assertSafeWorkflowText(input.triggerValue, 'nilai trigger', 200)
        : undefined,
      conditions,
      actions,
      priority,
      cooldownSec,
      scheduleIntervalMinutes,
      enabled: input.enabled ?? existing?.enabled ?? true,
      templateId: input.templateId ?? existing?.templateId ?? null,
      lastRunAtMs: existing?.lastRunAtMs ?? null,
      runCount: existing?.runCount ?? 0,
      blockedCount: existing?.blockedCount ?? 0,
      updatedAtMs: Date.now(),
    };

    this.workflows = [wf, ...this.workflows.filter((w) => w.id !== wf.id)].slice(0, MAX_WORKFLOWS);
    this.saveWorkflows();
    return wf;
  }

  toggleWorkflow(id: string, enabled: boolean): GroupVisualWorkflow {
    const found = this.workflows.find((w) => w.id === id);
    if (!found) throw new Error('Workflow tidak ditemukan.');
    found.enabled = enabled;
    found.updatedAtMs = Date.now();
    this.saveWorkflows();
    return found;
  }

  duplicateWorkflow(id: string): GroupVisualWorkflow {
    const found = this.workflows.find((w) => w.id === id);
    if (!found) throw new Error('Workflow tidak ditemukan.');
    return this.upsertWorkflow({
      name: `${found.name} (Salinan)`,
      description: found.description,
      groupJid: found.groupJid,
      trigger: found.trigger,
      triggerValue: found.triggerValue,
      conditions: found.conditions.map((c) => ({ type: c.type, value: c.value })),
      actions: found.actions.map((a) => ({
        type: a.type,
        registryFeatureId: a.registryFeatureId,
        messageTemplate: a.messageTemplate,
        requireBotAdmin: a.requireBotAdmin,
      })),
      priority: found.priority,
      cooldownSec: found.cooldownSec,
      scheduleIntervalMinutes: found.scheduleIntervalMinutes,
      enabled: false,
      templateId: found.templateId,
    });
  }

  deleteWorkflow(id: string): boolean {
    const before = this.workflows.length;
    this.workflows = this.workflows.filter((w) => w.id !== id);
    if (this.workflows.length !== before) {
      this.saveWorkflows();
      return true;
    }
    return false;
  }

  private renderWorkflowTemplate(tpl: string, ctx: WorkflowEvaluationContext): string {
    const mention = ctx.senderJid
      ? `@${ctx.senderJid.split('@')[0]?.split(':')[0] ?? 'anggota'}`
      : ctx.senderName || 'Anggota';
    return tpl
      .replace(/\{user\}/gi, mention)
      .replace(/\{group\}/gi, (ctx.groupSubject || 'Grup').replace(/@/g, ''))
      .replace(/\{count\}/gi, String(ctx.memberCount ?? 0))
      .replace(/\{afk_reason\}/gi, ctx.afkReason || 'Sedang tidak di tempat');
  }

  private matchesTrigger(wf: GroupVisualWorkflow, ctx: WorkflowEvaluationContext): boolean {
    if (wf.trigger !== ctx.trigger) return false;
    if (ctx.trigger === 'MESSAGE_LINK') return Boolean(ctx.hasLink);
    if (ctx.trigger === 'AFK_ACTIVE') return Boolean(ctx.isAfkActive);
    if (ctx.trigger === 'MESSAGE_KEYWORD') {
      const kws = String(wf.triggerValue ?? '')
        .split(/[,\n]+/)
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean);
      if (kws.length === 0) return true;
      const lowerText = String(ctx.messageText ?? '').toLowerCase();
      return kws.some((k) => lowerText.includes(k));
    }
    if (ctx.trigger === 'SCHEDULE_TICK') {
      const now = ctx.nowMs ?? Date.now();
      const intervalMs = Math.max(5, wf.scheduleIntervalMinutes ?? 60) * 60_000;
      if (wf.lastRunAtMs && now - wf.lastRunAtMs < intervalMs) {
        return false;
      }
      return true;
    }
    return true;
  }

  private evaluateConditions(
    wf: GroupVisualWorkflow,
    ctx: WorkflowEvaluationContext
  ): { passed: boolean; failedReason: string | null } {
    const textLower = String(ctx.messageText ?? '').toLowerCase();
    for (const c of wf.conditions) {
      const val = String(c.value ?? '').trim();
      const valLower = val.toLowerCase();
      switch (c.type) {
        case 'EQUALS':
          if (textLower.trim() !== valLower) {
            return { passed: false, failedReason: `Kondisi EQUALS "${val}" tidak terpenuhi.` };
          }
          break;
        case 'CONTAINS':
          if (!textLower.includes(valLower)) {
            return { passed: false, failedReason: `Kondisi CONTAINS "${val}" tidak terpenuhi.` };
          }
          break;
        case 'NOT_CONTAINS':
          if (valLower && textLower.includes(valLower)) {
            return { passed: false, failedReason: `Kondisi NOT_CONTAINS "${val}" memblokir eksekusi.` };
          }
          break;
        case 'MIN_MEMBER_COUNT': {
          const min = Number(val) || 0;
          if ((ctx.memberCount ?? 0) < min) {
            return {
              passed: false,
              failedReason: `Jumlah anggota (${ctx.memberCount}) kurang dari minimal ${min}.`,
            };
          }
          break;
        }
        case 'BOT_IS_ADMIN': {
          const wantAdmin = valLower !== 'false';
          if (ctx.botIsAdmin !== wantAdmin) {
            return {
              passed: false,
              failedReason: wantAdmin
                ? 'Bot belum menjadi Admin Grup.'
                : 'Workflow diset hanya saat bot bukan admin.',
            };
          }
          break;
        }
        case 'KEYWORD_MATCH': {
          const parts = valLower.split(/[,\n]+/).map((p) => p.trim()).filter(Boolean);
          if (parts.length > 0 && !parts.some((p) => textLower.includes(p))) {
            return { passed: false, failedReason: `Kata kunci (${parts.join(', ')}) tidak cocok.` };
          }
          break;
        }
      }
    }
    return { passed: true, failedReason: null };
  }

  evaluateWorkflowEvent(ctx: WorkflowEvaluationContext): WorkflowPlannedExecution[] {
    if (ctx.isBotSelfMessage) return [];
    const now = ctx.nowMs ?? Date.now();
    const visited = ctx.visitedWorkflowIds ?? new Set<string>();
    const gKey = canonicalizeGroupId(ctx.groupJid) || ctx.groupJid;
    const candidates = this.listWorkflows(ctx.groupJid).filter((w) => w.enabled);

    const planned: WorkflowPlannedExecution[] = [];
    for (const wf of candidates) {
      if (visited.has(wf.id)) continue;
      if (!this.matchesTrigger(wf, ctx)) continue;

      if (ctx.eventId) {
        const dedupKey = `${wf.id}:${gKey}:${ctx.eventId}`;
        const seenAt = this.eventDedupCache.get(dedupKey);
        if (seenAt && now - seenAt < 60_000) continue;
        this.eventDedupCache.set(dedupKey, now);
        if (this.eventDedupCache.size > 1000) {
          const first = this.eventDedupCache.keys().next().value;
          if (first) this.eventDedupCache.delete(first);
        }
      }

      if (wf.lastRunAtMs && wf.cooldownSec > 0 && now - wf.lastRunAtMs < wf.cooldownSec * 1000) {
        continue;
      }

      const cond = this.evaluateConditions(wf, ctx);
      if (!cond.passed) {
        this.recordWorkflowExecution({
          workflowId: wf.id,
          workflowName: wf.name,
          trigger: wf.trigger,
          groupJid: ctx.groupJid,
          status: 'BLOCKED',
          reason: cond.failedReason || 'Kondisi tidak terpenuhi',
          actionsExecuted: [],
          blockedReason: cond.failedReason,
          dryRun: false,
          timestampMs: now,
        });
        continue;
      }

      visited.add(wf.id);
      const renderedActions = wf.actions.map((spec) => ({
        spec,
        renderedMessage: spec.messageTemplate ? this.renderWorkflowTemplate(spec.messageTemplate, ctx) : '',
      }));
      planned.push({ workflow: wf, actions: renderedActions });
    }
    return planned;
  }

  markWorkflowCompleted(params: {
    workflowId: string;
    workflowName?: string;
    trigger?: GroupVisualTriggerType;
    groupJid: string;
    status: AuditExecutionStatus;
    actionsExecuted: string[];
    reason: string;
    blockedReason?: string | null;
    nowMs?: number;
  }): void {
    const now = params.nowMs ?? Date.now();
    const target = this.workflows.find((w) => w.id === params.workflowId);
    if (target) {
      if (params.status === 'SUCCESS' || params.status === 'PARTIAL') {
        target.lastRunAtMs = now;
        target.runCount += 1;
      } else {
        target.blockedCount += 1;
      }
      target.updatedAtMs = now;
      this.saveWorkflows();
    }
    this.recordWorkflowExecution({
      workflowId: params.workflowId,
      workflowName: params.workflowName ?? target?.name ?? params.workflowId,
      trigger: params.trigger ?? target?.trigger ?? 'MESSAGE_KEYWORD',
      groupJid: params.groupJid,
      status: params.status,
      reason: params.reason,
      actionsExecuted: params.actionsExecuted,
      blockedReason: params.blockedReason ?? null,
      dryRun: false,
      timestampMs: now,
    });
  }

  private recordWorkflowExecution(rec: Omit<WorkflowExecutionRecord, 'id'>): void {
    const item: WorkflowExecutionRecord = {
      id: `wfe_${Date.now().toString(36)}_${crypto.randomBytes(2).toString('hex')}`,
      ...rec,
    };
    this.executions = [item, ...this.executions].slice(0, MAX_WORKFLOW_EXECUTIONS);
    this.saveWorkflows();
  }

  dryRunWorkflow(params: {
    workflowId?: string;
    draftWorkflow?: Partial<GroupVisualWorkflow>;
    sampleContext: {
      groupJid?: string;
      groupSubject?: string;
      memberCount?: number;
      botIsAdmin?: boolean;
      messageText?: string;
      hasLink?: boolean;
      isAfkActive?: boolean;
    };
  }): WorkflowDryRunResult {
    const wf = params.workflowId
      ? this.workflows.find((w) => w.id === params.workflowId)
      : (params.draftWorkflow as GroupVisualWorkflow | undefined);
    if (!wf) throw new Error('Workflow untuk simulasi dry-run tidak ditemukan.');

    const ctx: WorkflowEvaluationContext = {
      trigger: wf.trigger,
      groupJid: params.sampleContext.groupJid || wf.groupJid || 'sample@g.us',
      groupSubject: params.sampleContext.groupSubject || 'Grup Simulasi',
      memberCount: params.sampleContext.memberCount ?? 12,
      botIsAdmin: Boolean(params.sampleContext.botIsAdmin),
      senderJid: '6281234567890@s.whatsapp.net',
      senderName: 'Anggota Uji',
      messageText: params.sampleContext.messageText ?? '',
      hasLink:
        params.sampleContext.hasLink ??
        /https?:\/\/|www\.|chat\.whatsapp\.com/i.test(params.sampleContext.messageText ?? ''),
      isAfkActive: params.sampleContext.isAfkActive ?? true,
      afkReason: 'Simulasi AFK',
      nowMs: Date.now(),
    };

    const matchedTrigger =
      wf.trigger === 'SCHEDULE_TICK' ? true : this.matchesTrigger(wf, ctx);
    const cond = this.evaluateConditions(wf, ctx);
    const blockedReasons: string[] = [];
    if (!matchedTrigger) blockedReasons.push('Trigger workflow tidak cocok dengan sampel uji.');
    if (!cond.passed && cond.failedReason) blockedReasons.push(cond.failedReason);

    const plannedActions = wf.actions.map((act) => {
      const needsAdmin =
        Boolean(act.requireBotAdmin) ||
        act.type === 'DELETE_MESSAGE' ||
        act.type === 'LOCK_GROUP' ||
        act.type === 'UNLOCK_GROUP';
      const executable = matchedTrigger && cond.passed && (!needsAdmin || ctx.botIsAdmin);
      const reason = !matchedTrigger
        ? 'Trigger belum cocok'
        : !cond.passed
          ? cond.failedReason || 'Kondisi belum terpenuhi'
          : needsAdmin && !ctx.botIsAdmin
            ? 'Diblokir: membutuhkan bot menjadi Admin Grup'
            : 'Siap dijalankan';
      return {
        actionType: act.type,
        registryFeatureId: act.registryFeatureId,
        previewOutput: act.messageTemplate
          ? this.renderWorkflowTemplate(act.messageTemplate, ctx)
          : `${act.type} (${act.registryFeatureId})`,
        executable,
        reason,
      };
    });

    const res: WorkflowDryRunResult = {
      workflowId: wf.id || 'draft',
      workflowName: wf.name || 'Draft Workflow',
      matchedTrigger,
      matchedConditions: cond.passed,
      blockedReasons,
      plannedActions,
      timestampMs: Date.now(),
    };

    this.recordWorkflowExecution({
      workflowId: res.workflowId,
      workflowName: res.workflowName,
      trigger: wf.trigger,
      groupJid: ctx.groupJid,
      status: blockedReasons.length > 0 ? 'BLOCKED' : 'SUCCESS',
      reason:
        blockedReasons.length > 0
          ? `Dry-Run: ${blockedReasons[0]}`
          : `Dry-Run lolos (${plannedActions.length} aksi)`,
      actionsExecuted: plannedActions.filter((p) => p.executable).map((p) => p.actionType),
      blockedReason: blockedReasons[0] ?? null,
      dryRun: true,
      timestampMs: res.timestampMs,
    });

    return res;
  }

  // ─── RELIABILITY & CAPABILITY CENTER (IMPROVEMENT F) ─────────────────────
  evaluateCapabilities(params: {
    sock: WASocket | null | undefined;
    isConnected: boolean;
    effectiveConfig: GroupFeatureSuiteConfig;
    isFeatureEnabled: (featureId: string) => boolean;
    groupsSummary: Array<{ groupJid: string; botIsAdmin: boolean }>;
  }): {
    capabilities: FeatureCapabilityStatusItem[];
    summaryCounts: {
      totalFeatures: number;
      socketSupported: number;
      configuredActive: number;
      permissionGrantedInAnyGroup: number;
      verifiedPhysicalDevice: number;
    };
  } {
    const s = params.sock as unknown as Record<string, unknown> | null | undefined;
    const hasFn = (name: string) => Boolean(s && typeof s[name] === 'function');
    const anyBotAdmin = params.groupsSummary.some((g) => g.botIsAdmin);
    const hasJoinedGroups = params.groupsSummary.length > 0;

    const methodMap: Record<string, { label: string; ok: boolean }> = {
      'group.tagall': { label: 'sock.sendMessage + groupMetadata', ok: hasFn('sendMessage') && hasFn('groupMetadata') },
      'group.hidetag': { label: 'sock.sendMessage + groupMetadata', ok: hasFn('sendMessage') && hasFn('groupMetadata') },
      'group.autodelete_command': { label: 'sock.sendMessage(delete)', ok: hasFn('sendMessage') },
      'group.tagadmin': { label: 'sock.groupMetadata', ok: hasFn('groupMetadata') },
      'group.info': { label: 'sock.groupMetadata', ok: hasFn('groupMetadata') },
      'group.promote': { label: 'sock.groupParticipantsUpdate', ok: hasFn('groupParticipantsUpdate') },
      'group.demote': { label: 'sock.groupParticipantsUpdate', ok: hasFn('groupParticipantsUpdate') },
      'group.resetlink': { label: 'sock.groupRevokeInvite', ok: hasFn('groupRevokeInvite') },
      'group.setname': { label: 'sock.groupUpdateSubject', ok: hasFn('groupUpdateSubject') },
      'group.setdesc': { label: 'sock.groupUpdateDescription', ok: hasFn('groupUpdateDescription') },
      'group.poll': { label: 'sock.sendMessage(poll)', ok: hasFn('sendMessage') },
      'group.pin': { label: 'sock.sendMessage(pin)', ok: hasFn('sendMessage') },
      'mod.grouplock': { label: 'sock.groupSettingUpdate', ok: hasFn('groupSettingUpdate') },
      'mod.warning': { label: 'local storage + groupParticipantsUpdate', ok: true },
      'auto.typing': { label: 'sock.sendPresenceUpdate', ok: hasFn('sendPresenceUpdate') },
      'auto.recording': { label: 'sock.sendPresenceUpdate', ok: hasFn('sendPresenceUpdate') },
      'auto.read': { label: 'sock.readMessages', ok: hasFn('readMessages') },
      'auto.anticall': { label: 'sock.rejectCall', ok: hasFn('rejectCall') },
    };

    let socketSupported = 0;
    let configuredActive = 0;
    let permissionGrantedInAnyGroup = 0;

    const capabilities: FeatureCapabilityStatusItem[] = CUYARA_FEATURE_REGISTRY.map((feat) => {
      const req = methodMap[feat.id] ?? {
        label: feat.requiresBotAdmin || feat.category === 'MODERATION' ? 'sock.sendMessage + local rule' : 'local engine',
        ok: true,
      };
      // If socket is disconnected, API method availability is based on Baileys implementation capability
      const socketMethodPresent = params.isConnected ? req.ok : true;
      const configuredEnabled = params.isFeatureEnabled(feat.id);

      let level: CapabilityVerificationLevel = 'SUPPORTED';
      if (params.isConnected && hasJoinedGroups && (!feat.requiresBotAdmin || anyBotAdmin) && configuredEnabled) {
        level = 'PERMISSION_GRANTED';
      } else if (configuredEnabled) {
        level = 'CONFIGURED';
      } else if (params.isConnected && socketMethodPresent) {
        level = 'AVAILABLE';
      } else {
        level = 'SUPPORTED';
      }

      if (socketMethodPresent) socketSupported += 1;
      if (configuredEnabled) configuredActive += 1;
      if (level === 'PERMISSION_GRANTED') permissionGrantedInAnyGroup += 1;

      const botAdminReadySummary = !feat.requiresBotAdmin
        ? 'Tidak wajib Admin Grup'
        : !params.isConnected
          ? 'Butuh Admin Grup (sesi offline)'
          : anyBotAdmin
            ? 'Tersedia di >=1 grup (Bot Admin)'
            : 'Belum ada grup di mana bot menjadi Admin';

      return {
        featureId: feat.id,
        name: feat.nameId,
        category: feat.category,
        socketMethodRequired: req.label,
        socketMethodPresent,
        configuredEnabled,
        requiresBotAdmin: feat.requiresBotAdmin,
        botAdminReadySummary,
        level,
        statusSummary:
          level === 'PERMISSION_GRANTED'
            ? 'Aktif & izin grup siap'
            : level === 'CONFIGURED'
              ? params.isConnected
                ? 'Aktif (cek izin admin per grup)'
                : 'Aktif di konfigurasi (menunggu koneksi WA)'
              : level === 'AVAILABLE'
                ? 'Tersedia di socket (fitur nonaktif)'
                : 'Didukung kode & registry (menunggu runtime aktif)',
        physicalVerificationNote: 'Belum diverifikasi langsung di perangkat Android fisik.',
      };
    });

    return {
      capabilities,
      summaryCounts: {
        totalFeatures: CUYARA_FEATURE_REGISTRY.length,
        socketSupported,
        configuredActive,
        permissionGrantedInAnyGroup,
        verifiedPhysicalDevice: 0,
      },
    };
  }
}
