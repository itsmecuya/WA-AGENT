import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { WASocket } from '@whiskeysockets/baileys';
import { resolveSafeSubpath, sanitizeForwardTargetJid, type ConfigManager } from './configManager.ts';
import {
  areSameGroupIdentity,
  canonicalizeGroupId,
  parseGroupIdentity,
  resolveBaileysTargetJid,
} from './groupIdentity.ts';
import type { StructuredBotLogger } from './logger.ts';
import { resolveForwardDestinationJid } from './messageMonitor.ts';
import { resolveExplicitForwardTargetArg } from './forwardingCore.ts';
import type { CoreTelemetryBus } from './telemetryEventBus.ts';
import type {
  AutomationAction,
  AutomationCondition,
  AutomationConditionLogic,
  AutomationExecutionLog,
  AutomationSnapshot,
  AutomationTriggerType,
  AutomationWorkflow,
  AutomationWorkflowBranch,
  BotActivityStats,
} from './types.ts';

export interface AutomationRuntimeContext {
  trigger: AutomationTriggerType;
  senderDigits?: string;
  senderName?: string;
  remoteJid?: string;
  messageText?: string;
  messageType?: string;
  isPriority?: boolean;
  pluginId?: string;
  loopDepth?: number;
}

export interface AutomationEngineCallbacks {
  patchStats: (updater: (prev: BotActivityStats) => BotActivityStats) => void;
  rememberSentId: (id: string | undefined | null) => void;
  isPluginActive: (pluginId: string) => boolean;
  dispatchWebhook?: (
    eventName: string,
    payload: Record<string, unknown>,
    webhookId?: string
  ) => Promise<void>;
  executePlugin?: (pluginIdOrCommand: string, ctx: AutomationRuntimeContext) => Promise<string | void>;
  runAutoResponder?: (ctx: AutomationRuntimeContext) => Promise<string | null>;
  saveMediaEvent?: (ctx: AutomationRuntimeContext, note: string) => Promise<void>;
  resolveForwardDestination?: (sock: WASocket, target?: string) => string | null;
  telemetryBus?: CoreTelemetryBus;
  botId?: string;
}

interface PersistedWorkflows {
  workflows: AutomationWorkflow[];
  logs: AutomationExecutionLog[];
}

const MAX_LOOP_DEPTH = 3;

const ALLOWED_TRIGGERS = new Set<AutomationTriggerType>([
  'INCOMING_MESSAGE',
  'OUTGOING_MESSAGE',
  'STORY_DETECTED',
  'MEDIA_RECEIVED',
  'PRIORITY_CONTACT',
  'KEYWORD_MATCH',
  'MESSAGE_DELETED',
  'MESSAGE_EDITED',
  'GROUP_EVENT',
  'SCHEDULE_TICK',
  'PLUGIN_EVENT',
  'BUSINESS_LOW_STOCK',
  'BUSINESS_ORDER_CREATED',
  'BUSINESS_PAYMENT_PAID',
]);

function renderTemplate(template: string, ctx: AutomationRuntimeContext): string {
  const now = new Date();
  const jam = now.toTimeString().slice(0, 5);
  return template
    .replace(/\{pengirim\}/gi, ctx.senderName || 'Kontak')
    .replace(/\{pesan\}/gi, ctx.messageText || '')
    .replace(/\{jam\}/gi, jam)
    .replace(/\{trigger\}/gi, ctx.trigger);
}

function evaluateCondition(
  cond: AutomationCondition,
  ctx: AutomationRuntimeContext,
  isPluginActive: (id: string) => boolean
): boolean {
  const val = (cond.value || '').trim();
  let actual = '';

  switch (cond.field) {
    case 'sender':
      actual = ctx.senderDigits || '';
      break;
    case 'groupJid': {
      const actualRaw = ctx.remoteJid || '';
      if (cond.operator === 'equals') {
        return areSameGroupIdentity(actualRaw, val);
      }
      if (cond.operator === 'isTrue') {
        return Boolean(canonicalizeGroupId(actualRaw) || actualRaw);
      }
      const parsedVal = parseGroupIdentity(val);
      const parsedActual = parseGroupIdentity(actualRaw);
      if (parsedVal && parsedActual) {
        if (cond.operator === 'contains') {
          return (
            parsedActual.groupId === parsedVal.groupId ||
            parsedActual.groupKey.includes(parsedVal.groupKey)
          );
        }
      }
      actual = parsedActual?.groupKey || actualRaw;
      break;
    }
    case 'messageType':
      actual = ctx.messageType || '';
      break;
    case 'keyword':
      actual = ctx.messageText || '';
      break;
    case 'isPriority':
      return Boolean(ctx.isPriority) === (val.toLowerCase() !== 'false');
    case 'pluginActive':
      return isPluginActive(val);
    case 'timeWindow': {
      const parts = val.split('-').map((s) => s.trim());
      if (parts.length !== 2) return true;
      const toMin = (hhmm: string) => {
        const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm);
        return m ? Number(m[1]) * 60 + Number(m[2]) : null;
      };
      const start = toMin(parts[0]);
      const end = toMin(parts[1]);
      if (start === null || end === null) return true;
      const now = new Date();
      const cur = now.getHours() * 60 + now.getMinutes();
      return start <= end ? cur >= start && cur <= end : cur >= start || cur <= end;
    }
  }

  const hay = actual.toLowerCase();
  const needle = val.toLowerCase();
  switch (cond.operator) {
    case 'equals':
      return hay === needle;
    case 'contains':
      return Boolean(needle) && hay.includes(needle);
    case 'matches':
      try {
        return new RegExp(val, 'i').test(actual);
      } catch {
        return false;
      }
    case 'isTrue':
      return Boolean(actual) && hay !== 'false';
    default:
      return hay.includes(needle);
  }
}

function evaluateConditionSet(
  conditions: AutomationCondition[],
  logic: AutomationConditionLogic | undefined,
  ctx: AutomationRuntimeContext,
  isPluginActive: (id: string) => boolean
): boolean {
  if (!conditions || conditions.length === 0) return true;
  if (logic === 'ANY') {
    return conditions.some((c) => evaluateCondition(c, ctx, isPluginActive));
  }
  return conditions.every((c) => evaluateCondition(c, ctx, isPluginActive));
}

function clampInt(raw: unknown, fallback: number, min: number, max: number): number {
  const num = Number(raw);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, Math.round(num)));
}

function normalizeBranch(raw: AutomationWorkflowBranch, idx: number): AutomationWorkflowBranch {
  return {
    id: String(raw.id || `branch_${idx + 1}`).trim() || `branch_${idx + 1}`,
    label: String(raw.label || `Cabang ${idx + 1}`).trim(),
    conditionLogic: raw.conditionLogic === 'ANY' ? 'ANY' : 'ALL',
    conditions: Array.isArray(raw.conditions) ? raw.conditions.map((c) => ({ ...c })) : [],
    actions: Array.isArray(raw.actions) ? raw.actions.map((a) => ({ ...a })) : [],
  };
}

function normalizeWorkflow(raw: Partial<AutomationWorkflow>, existing?: AutomationWorkflow): AutomationWorkflow {
  const now = Date.now();
  const trigger = ALLOWED_TRIGGERS.has(raw.trigger as AutomationTriggerType)
    ? (raw.trigger as AutomationTriggerType)
    : existing?.trigger ?? 'INCOMING_MESSAGE';

  return {
    id:
      existing?.id ??
      (typeof raw.id === 'string' && raw.id.trim()
        ? raw.id.trim().replace(/[^a-zA-Z0-9_-]/g, '_')
        : `wf_${now.toString(36)}_${Math.random().toString(36).slice(2, 6)}`),
    name: String(raw.name ?? existing?.name ?? '').trim(),
    description: String(raw.description ?? existing?.description ?? '').trim(),
    enabled: raw.enabled !== false,
    trigger,
    conditionLogic: raw.conditionLogic === 'ANY' ? 'ANY' : 'ALL',
    conditions: Array.isArray(raw.conditions) ? raw.conditions.map((c) => ({ ...c })) : [],
    actions: Array.isArray(raw.actions) ? raw.actions.map((a) => ({ ...a })) : [],
    elseActions: Array.isArray(raw.elseActions) ? raw.elseActions.map((a) => ({ ...a })) : [],
    branches: Array.isArray(raw.branches)
      ? raw.branches.map((b, idx) => normalizeBranch(b, idx))
      : [],
    priority: clampInt(raw.priority, existing?.priority ?? 10, 1, 100),
    maxRetries: clampInt(raw.maxRetries, existing?.maxRetries ?? 0, 0, 3),
    retryDelayMs: clampInt(raw.retryDelayMs, existing?.retryDelayMs ?? 500, 100, 5000),
    timeoutMs: clampInt(raw.timeoutMs, existing?.timeoutMs ?? 12_000, 500, 60_000),
    scheduleIntervalMinutes:
      raw.scheduleIntervalMinutes !== undefined
        ? clampInt(raw.scheduleIntervalMinutes, 15, 1, 1440)
        : existing?.scheduleIntervalMinutes,
    lastScheduledAtMs: existing?.lastScheduledAtMs ?? raw.lastScheduledAtMs ?? null,
    executionCount: (existing?.executionCount ?? Number(raw.executionCount ?? 0)) || 0,
    lastExecutedAtMs: existing?.lastExecutedAtMs ?? raw.lastExecutedAtMs ?? null,
    lastError: existing?.lastError ?? raw.lastError ?? null,
    createdAtMs: (existing?.createdAtMs ?? Number(raw.createdAtMs ?? now)) || now,
    updatedAtMs: now,
  };
}

export class AutomationEngine {
  private readonly filePath: string;
  private readonly outputFilesDir: string;
  private readonly configManager: ConfigManager;
  private readonly logger: StructuredBotLogger;
  private readonly callbacks: AutomationEngineCallbacks;

  private workflows: AutomationWorkflow[] = [];
  private logs: AutomationExecutionLog[] = [];
  private pendingJobs = 0;
  private runningJobs = 0;
  private completedJobs = 0;
  private failedJobs = 0;

  constructor(
    storageRootDir: string,
    configManager: ConfigManager,
    logger: StructuredBotLogger,
    callbacks: AutomationEngineCallbacks
  ) {
    const resolvedRoot = path.resolve(storageRootDir);
    fs.mkdirSync(resolvedRoot, { recursive: true });
    this.filePath = resolveSafeSubpath(resolvedRoot, 'workflows.json');
    this.outputFilesDir = resolveSafeSubpath(resolvedRoot, 'workflow_files');
    fs.mkdirSync(this.outputFilesDir, { recursive: true });
    this.configManager = configManager;
    this.logger = logger;
    this.callbacks = callbacks;
    this.loadFromDisk();
  }

  private loadFromDisk(): void {
    if (!fs.existsSync(this.filePath)) {
      this.saveToDisk();
      return;
    }
    try {
      const parsed = JSON.parse(fs.readFileSync(this.filePath, 'utf8')) as Partial<PersistedWorkflows>;
      this.workflows = Array.isArray(parsed.workflows)
        ? parsed.workflows.map((w) => normalizeWorkflow(w, w as AutomationWorkflow))
        : [];
      this.logs = Array.isArray(parsed.logs) ? parsed.logs.slice(0, 200) : [];
    } catch {
      this.workflows = [];
      this.logs = [];
    }
  }

  private saveToDisk(): void {
    const tmp = `${this.filePath}.tmp`;
    fs.writeFileSync(
      tmp,
      JSON.stringify({ workflows: this.workflows, logs: this.logs.slice(0, 200) }, null, 2),
      'utf8'
    );
    fs.renameSync(tmp, this.filePath);
  }

  getSnapshot(): AutomationSnapshot {
    return {
      workflows: this.workflows.map((w) => ({
        ...w,
        conditions: w.conditions.map((c) => ({ ...c })),
        actions: w.actions.map((a) => ({ ...a })),
        elseActions: (w.elseActions ?? []).map((a) => ({ ...a })),
        branches: (w.branches ?? []).map((b) => ({
          ...b,
          conditions: b.conditions.map((c) => ({ ...c })),
          actions: b.actions.map((a) => ({ ...a })),
        })),
      })),
      logs: this.logs.map((l) => ({ ...l })),
      queueSummary: {
        pending: this.pendingJobs,
        running: this.runningJobs,
        completed: this.completedJobs,
        failed: this.failedJobs,
      },
    };
  }

  upsertWorkflow(
    input: Omit<
      AutomationWorkflow,
      'id' | 'executionCount' | 'lastExecutedAtMs' | 'lastError' | 'createdAtMs' | 'updatedAtMs'
    > & { id?: string }
  ): AutomationSnapshot {
    const name = String(input.name ?? '').trim();
    if (!name) throw new Error('Nama workflow wajib diisi.');
    const hasBranchActions =
      Array.isArray(input.branches) &&
      input.branches.some((b) => Array.isArray(b.actions) && b.actions.length > 0);
    if ((!Array.isArray(input.actions) || input.actions.length === 0) && !hasBranchActions) {
      throw new Error('Workflow harus memiliki minimal 1 action.');
    }
    const existing = input.id ? this.workflows.find((w) => w.id === input.id) : undefined;
    const wf = normalizeWorkflow(input, existing);

    this.workflows = [wf, ...this.workflows.filter((w) => w.id !== wf.id)];
    this.saveToDisk();
    this.logger.push('SUCCESS', 'AUTOMATION', `Workflow "${wf.name}" disimpan (${wf.trigger}).`);
    this.callbacks.telemetryBus?.emit({
      source: 'WORKFLOW',
      category: 'AUTOMATION',
      severity: 'INFO',
      eventType: 'WORKFLOW_SAVED',
      outcome: 'SUCCESS',
      message: `Workflow "${wf.name}" disimpan (${wf.trigger}, priority=${wf.priority ?? 10}).`,
      botId: this.callbacks.botId,
      metadata: { workflowId: wf.id, trigger: wf.trigger, enabled: wf.enabled },
    });
    return this.getSnapshot();
  }

  duplicateWorkflow(id: string): AutomationSnapshot {
    const existing = this.workflows.find((w) => w.id === id);
    if (!existing) throw new Error('Workflow tidak ditemukan.');
    return this.upsertWorkflow({
      name: `${existing.name} (Salinan)`,
      description: existing.description,
      enabled: false,
      trigger: existing.trigger,
      conditionLogic: existing.conditionLogic,
      conditions: existing.conditions.map((c) => ({ ...c })),
      actions: existing.actions.map((a) => ({ ...a })),
      elseActions: (existing.elseActions ?? []).map((a) => ({ ...a })),
      branches: (existing.branches ?? []).map((b) => ({
        ...b,
        conditions: b.conditions.map((c) => ({ ...c })),
        actions: b.actions.map((a) => ({ ...a })),
      })),
      priority: existing.priority,
      maxRetries: existing.maxRetries,
      retryDelayMs: existing.retryDelayMs,
      timeoutMs: existing.timeoutMs,
      scheduleIntervalMinutes: existing.scheduleIntervalMinutes,
    });
  }

  deleteWorkflow(id: string): AutomationSnapshot {
    this.workflows = this.workflows.filter((w) => w.id !== id);
    this.saveToDisk();
    return this.getSnapshot();
  }

  replaceWorkflows(workflows: AutomationWorkflow[]): AutomationSnapshot {
    this.workflows = Array.isArray(workflows)
      ? workflows.map((w) => normalizeWorkflow(w, w))
      : [];
    this.saveToDisk();
    return this.getSnapshot();
  }

  exportWorkflows(): {
    schemaVersion: number;
    exportedAtMs: number;
    workflows: AutomationWorkflow[];
  } {
    return {
      schemaVersion: 1,
      exportedAtMs: Date.now(),
      workflows: this.getSnapshot().workflows,
    };
  }

  importWorkflows(
    payload: unknown,
    mode: 'MERGE' | 'REPLACE' = 'MERGE'
  ): { importedCount: number; snapshot: AutomationSnapshot } {
    const rawList = Array.isArray(payload)
      ? payload
      : payload && typeof payload === 'object' && Array.isArray((payload as { workflows?: unknown[] }).workflows)
        ? (payload as { workflows: unknown[] }).workflows
        : null;
    if (!rawList) {
      throw new Error('Format JSON workflow tidak valid (harus array atau objek { workflows: [...] }).');
    }

    const validImported: AutomationWorkflow[] = [];
    for (const item of rawList) {
      if (!item || typeof item !== 'object') continue;
      const obj = item as Partial<AutomationWorkflow>;
      const cleanName = String(obj.name ?? '').trim();
      if (!cleanName || !obj.trigger || !ALLOWED_TRIGGERS.has(obj.trigger)) continue;
      const hasAnyAction =
        (Array.isArray(obj.actions) && obj.actions.length > 0) ||
        (Array.isArray(obj.branches) && obj.branches.some((b) => Array.isArray(b.actions) && b.actions.length > 0));
      if (!hasAnyAction) continue;
      validImported.push(
        normalizeWorkflow({
          ...obj,
          id:
            mode === 'MERGE' && obj.id && this.workflows.some((existing) => existing.id === obj.id)
              ? `${String(obj.id)}_imp_${Date.now().toString(36).slice(-4)}`
              : obj.id,
        })
      );
    }

    if (validImported.length === 0) {
      throw new Error('Tidak ada workflow valid di dalam berkas JSON yang diimpor.');
    }

    if (mode === 'REPLACE') {
      this.workflows = validImported;
    } else {
      const existingIds = new Set(validImported.map((w) => w.id));
      this.workflows = [...validImported, ...this.workflows.filter((w) => !existingIds.has(w.id))];
    }
    this.saveToDisk();
    this.logger.push(
      'SUCCESS',
      'AUTOMATION',
      `Mengimpor ${validImported.length} workflow (${mode}).`
    );
    this.callbacks.telemetryBus?.emit({
      source: 'WORKFLOW',
      category: 'AUTOMATION',
      severity: 'INFO',
      eventType: 'WORKFLOWS_IMPORTED',
      outcome: 'SUCCESS',
      message: `Impor ${validImported.length} workflow (mode=${mode}).`,
      botId: this.callbacks.botId,
      metadata: { importedCount: validImported.length, mode },
    });
    return { importedCount: validImported.length, snapshot: this.getSnapshot() };
  }

  private pushLog(entry: Omit<AutomationExecutionLog, 'id' | 'timestampMs'>): void {
    const item: AutomationExecutionLog = {
      id: `al_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      timestampMs: Date.now(),
      ...entry,
    };
    this.logs = [item, ...this.logs].slice(0, 200);
  }

  private resolveExecutionPath(
    wf: AutomationWorkflow,
    ctx: AutomationRuntimeContext
  ): { matched: boolean; branchTaken: string; selectedActions: AutomationAction[] } {
    const primaryMatched = evaluateConditionSet(
      wf.conditions,
      wf.conditionLogic,
      ctx,
      this.callbacks.isPluginActive
    );
    if (primaryMatched) {
      return {
        matched: true,
        branchTaken: 'IF_PRIMARY',
        selectedActions: wf.actions,
      };
    }

    if (Array.isArray(wf.branches)) {
      for (const branch of wf.branches) {
        if (
          evaluateConditionSet(
            branch.conditions,
            branch.conditionLogic,
            ctx,
            this.callbacks.isPluginActive
          )
        ) {
          return {
            matched: true,
            branchTaken: `ELSE_IF:${branch.label || branch.id}`,
            selectedActions: branch.actions,
          };
        }
      }
    }

    if (Array.isArray(wf.elseActions) && wf.elseActions.length > 0) {
      return {
        matched: true,
        branchTaken: 'ELSE',
        selectedActions: wf.elseActions,
      };
    }

    return {
      matched: false,
      branchTaken: 'NONE',
      selectedActions: [],
    };
  }

  async testWorkflowDryRun(
    id: string,
    sampleCtx?: Partial<AutomationRuntimeContext>
  ): Promise<{ matched: boolean; branchTaken: string; actionPreviews: string[] }> {
    const wf = this.workflows.find((w) => w.id === id);
    if (!wf) throw new Error('Workflow tidak ditemukan.');
    const ctx: AutomationRuntimeContext = {
      trigger: wf.trigger,
      senderDigits: sampleCtx?.senderDigits ?? '6281234567890',
      senderName: sampleCtx?.senderName ?? 'Tester',
      remoteJid: sampleCtx?.remoteJid ?? '6281234567890@s.whatsapp.net',
      messageText: sampleCtx?.messageText ?? 'halo test workflow',
      messageType: sampleCtx?.messageType ?? 'TEXT',
      isPriority: sampleCtx?.isPriority ?? true,
      loopDepth: 0,
    };
    const pathRes = this.resolveExecutionPath(wf, ctx);
    const previews = pathRes.selectedActions.map(
      (a) => `${a.type}: ${renderTemplate(a.template || a.target || a.pluginId || '-', ctx)}`
    );
    this.pushLog({
      workflowId: wf.id,
      workflowName: wf.name,
      trigger: wf.trigger,
      status: pathRes.matched ? 'SUCCESS' : 'SKIPPED',
      branchTaken: pathRes.branchTaken,
      detail: pathRes.matched
        ? `Dry-run cocok pada jalur ${pathRes.branchTaken} (${previews.length} aksi)`
        : 'Dry-run tidak memenuhi kondisi.',
    });
    this.saveToDisk();
    return { matched: pathRes.matched, branchTaken: pathRes.branchTaken, actionPreviews: previews };
  }

  async tickScheduledWorkflows(sock: WASocket | null): Promise<number> {
    const now = Date.now();
    const due = this.workflows
      .filter((w) => w.enabled && w.trigger === 'SCHEDULE_TICK')
      .sort((a, b) => (b.priority ?? 10) - (a.priority ?? 10));
    let fired = 0;
    for (const wf of due) {
      const intervalMs = clampInt(wf.scheduleIntervalMinutes, 15, 1, 1440) * 60_000;
      const last = wf.lastScheduledAtMs ?? 0;
      if (now - last < intervalMs) continue;
      wf.lastScheduledAtMs = now;
      const executed = await this.executeSingleWorkflow(
        sock,
        wf,
        {
          trigger: 'SCHEDULE_TICK',
          senderName: 'Scheduler',
          messageText: `Scheduled tick (${wf.name})`,
          loopDepth: 0,
        },
        this.configManager.get()
      );
      if (executed) fired += 1;
    }
    if (due.length > 0) {
      this.saveToDisk();
    }
    return fired;
  }

  async handleTrigger(sock: WASocket | null, ctx: AutomationRuntimeContext): Promise<number> {
    const depth = ctx.loopDepth ?? 0;
    if (depth >= MAX_LOOP_DEPTH) {
      this.logger.push(
        'WARN',
        'AUTOMATION',
        `Loop guard memblokir eksekusi workflow pada depth=${depth}.`
      );
      return 0;
    }

    const matching = this.workflows
      .filter((w) => w.enabled && w.trigger === ctx.trigger)
      .sort((a, b) => (b.priority ?? 10) - (a.priority ?? 10));
    if (matching.length === 0) return 0;

    let executed = 0;
    const cfg = this.configManager.get();

    for (const wf of matching) {
      const ok = await this.executeSingleWorkflow(sock, wf, ctx, cfg);
      if (ok) executed += 1;
    }

    this.saveToDisk();
    return executed;
  }

  private async executeSingleWorkflow(
    sock: WASocket | null,
    wf: AutomationWorkflow,
    ctx: AutomationRuntimeContext,
    cfg: ReturnType<ConfigManager['get']>
  ): Promise<boolean> {
    const pathRes = this.resolveExecutionPath(wf, ctx);
    if (!pathRes.matched || pathRes.selectedActions.length === 0) {
      return false;
    }

    const correlationId = `wf-${crypto.randomBytes(4).toString('hex')}`;
    const maxAttempts = clampInt(wf.maxRetries, 0, 0, 3) + 1;
    const retryDelayMs = clampInt(wf.retryDelayMs, 500, 100, 5000);
    const timeoutMs = clampInt(wf.timeoutMs, 12_000, 500, 60_000);
    const startedAt = Date.now();

    this.pendingJobs += 1;
    this.runningJobs += 1;
    this.pendingJobs = Math.max(0, this.pendingJobs - 1);

    let lastErr: unknown = null;
    try {
      for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
        try {
          await this.runWithTimeout(
            async () => {
              for (const action of pathRes.selectedActions) {
                await this.executeAction(sock, action, ctx, cfg);
              }
            },
            timeoutMs,
            wf.name
          );
          const durationMs = Date.now() - startedAt;
          wf.executionCount += 1;
          wf.lastExecutedAtMs = Date.now();
          wf.lastError = null;
          this.completedJobs += 1;
          this.callbacks.patchStats((prev) => ({
            ...prev,
            workflowsExecuted: (prev.workflowsExecuted ?? 0) + 1,
          }));
          this.pushLog({
            workflowId: wf.id,
            workflowName: wf.name,
            trigger: wf.trigger,
            status: 'SUCCESS',
            correlationId,
            branchTaken: pathRes.branchTaken,
            attempts: attempt,
            durationMs,
            detail: `${pathRes.selectedActions.length} aksi selesai via ${pathRes.branchTaken} (${durationMs}ms).`,
          });
          this.logger.push(
            'SUCCESS',
            'AUTOMATION',
            `Workflow "${wf.name}" (${wf.trigger}/${pathRes.branchTaken}) mengeksekusi ${pathRes.selectedActions.length} aksi.`
          );
          this.callbacks.telemetryBus?.emit({
            source: 'WORKFLOW',
            category: 'AUTOMATION',
            severity: 'INFO',
            eventType: 'WORKFLOW_EXECUTED',
            outcome: 'SUCCESS',
            message: `Workflow "${wf.name}" berhasil (${pathRes.branchTaken}, ${durationMs}ms).`,
            botId: this.callbacks.botId,
            correlationId,
            metadata: {
              workflowId: wf.id,
              trigger: wf.trigger,
              branchTaken: pathRes.branchTaken,
              attempts: attempt,
              durationMs,
            },
          });
          return true;
        } catch (err) {
          lastErr = err;
          if (attempt < maxAttempts) {
            await new Promise((r) => setTimeout(r, retryDelayMs));
          }
        }
      }

      const msg = lastErr instanceof Error ? lastErr.message : 'Workflow execution error';
      wf.lastError = msg;
      this.failedJobs += 1;
      const durationMs = Date.now() - startedAt;
      this.pushLog({
        workflowId: wf.id,
        workflowName: wf.name,
        trigger: wf.trigger,
        status: 'FAILED',
        correlationId,
        branchTaken: pathRes.branchTaken,
        attempts: maxAttempts,
        durationMs,
        detail: msg,
      });
      this.logger.push('ERROR', 'AUTOMATION', `Workflow "${wf.name}" gagal: ${msg}`);
      this.callbacks.telemetryBus?.emit({
        source: 'WORKFLOW',
        category: 'AUTOMATION',
        severity: 'ERROR',
        eventType: 'WORKFLOW_FAILED',
        outcome: 'FAILED',
        message: `Workflow "${wf.name}" gagal setelah ${maxAttempts} percobaan: ${msg}`,
        botId: this.callbacks.botId,
        correlationId,
        metadata: {
          workflowId: wf.id,
          trigger: wf.trigger,
          branchTaken: pathRes.branchTaken,
          attempts: maxAttempts,
        },
      });
      return false;
    } finally {
      this.runningJobs = Math.max(0, this.runningJobs - 1);
    }
  }

  private async runWithTimeout(
    fn: () => Promise<void>,
    timeoutMs: number,
    wfName: string
  ): Promise<void> {
    let timer: ReturnType<typeof setTimeout> | null = null;
    try {
      await Promise.race([
        fn(),
        new Promise<void>((_resolve, reject) => {
          timer = setTimeout(() => {
            reject(new Error(`Workflow "${wfName}" melewati batas timeout (${timeoutMs}ms).`));
          }, timeoutMs);
        }),
      ]);
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  private async executeAction(
    sock: WASocket | null,
    action: AutomationAction,
    ctx: AutomationRuntimeContext,
    cfg: ReturnType<ConfigManager['get']>
  ): Promise<void> {
    const text = renderTemplate(action.template || '', ctx);
    switch (action.type) {
      case 'DELAY': {
        const ms = Math.min(10_000, Math.max(50, Number(action.delayMs ?? 500)));
        await new Promise((r) => setTimeout(r, ms));
        return;
      }
      case 'CREATE_NOTIFICATION': {
        this.logger.push('INFO', 'AUTOMATION', `[Notifikasi Workflow] ${text || ctx.trigger}`);
        return;
      }
      case 'CREATE_FILE': {
        const safeName = `wf_${Date.now()}_${Math.random().toString(36).slice(2, 5)}.txt`;
        const abs = resolveSafeSubpath(this.outputFilesDir, safeName);
        fs.writeFileSync(abs, text || JSON.stringify(ctx, null, 2), 'utf8');
        return;
      }
      case 'DOWNLOAD_MEDIA':
      case 'SAVE_MEDIA': {
        if (this.callbacks.saveMediaEvent) {
          await this.callbacks.saveMediaEvent(ctx, text || `Workflow ${action.type}`);
        } else {
          const safeName = `media_note_${Date.now()}.json`;
          const abs = resolveSafeSubpath(this.outputFilesDir, safeName);
          fs.writeFileSync(
            abs,
            JSON.stringify(
              {
                capturedAtMs: Date.now(),
                trigger: ctx.trigger,
                sender: ctx.senderName ?? ctx.senderDigits ?? 'unknown',
                messageType: ctx.messageType ?? 'UNKNOWN',
                note: text,
              },
              null,
              2
            ),
            'utf8'
          );
        }
        return;
      }
      case 'RUN_PLUGIN': {
        const pluginTarget = (action.pluginId || action.target || '').trim();
        if (!pluginTarget) {
          throw new Error('Action RUN_PLUGIN membutuhkan pluginId atau command plugin.');
        }
        if (this.callbacks.executePlugin) {
          await this.callbacks.executePlugin(pluginTarget, {
            ...ctx,
            messageText: text || ctx.messageText,
            loopDepth: (ctx.loopDepth ?? 0) + 1,
          });
        }
        return;
      }
      case 'RUN_AUTO_RESPONDER': {
        if (this.callbacks.runAutoResponder) {
          const reply = await this.callbacks.runAutoResponder(ctx);
          if (reply && sock?.user && ctx.remoteJid) {
            const sent = await sock.sendMessage(ctx.remoteJid, { text: reply });
            this.callbacks.rememberSentId(sent?.key?.id);
            this.callbacks.patchStats((prev) => ({
              ...prev,
              autoRepliesSent: (prev.autoRepliesSent ?? 0) + 1,
              messagesOut: (prev.messagesOut ?? 0) + 1,
            }));
          }
        }
        return;
      }
      case 'SEND_MESSAGE': {
        if (!sock?.user) return;
        const rawTarget = action.target?.trim() || ctx.remoteJid || '';
        const explicit = resolveExplicitForwardTargetArg(sock, rawTarget);
        const targetJid =
          explicit?.jid ||
          resolveBaileysTargetJid(rawTarget) ||
          sanitizeForwardTargetJid(rawTarget);
        if (!targetJid || !text) return;
        const sent = await sock.sendMessage(targetJid, { text });
        this.callbacks.rememberSentId(sent?.key?.id);
        this.callbacks.patchStats((prev) => ({
          ...prev,
          messagesOut: (prev.messagesOut ?? 0) + 1,
        }));
        return;
      }
      case 'FORWARD_MESSAGE': {
        if (!sock?.user) return;
        const rawTarget = action.target?.trim() || '';
        const dest = rawTarget
          ? resolveExplicitForwardTargetArg(sock, rawTarget)?.jid ||
            resolveBaileysTargetJid(rawTarget) ||
            sanitizeForwardTargetJid(rawTarget)
          : (this.callbacks.resolveForwardDestination?.(sock, action.target) ??
              resolveForwardDestinationJid(sock, cfg));
        if (!dest) return;
        const body =
          text || `[Workflow Forward] ${ctx.senderName ?? 'Kontak'}: ${ctx.messageText ?? ''}`;
        const sent = await sock.sendMessage(dest, { text: body });
        this.callbacks.rememberSentId(sent?.key?.id);
        this.callbacks.patchStats((prev) => ({
          ...prev,
          messagesOut: (prev.messagesOut ?? 0) + 1,
        }));
        return;
      }
      case 'CALL_WEBHOOK': {
        if (this.callbacks.dispatchWebhook) {
          await this.callbacks.dispatchWebhook(
            ctx.trigger,
            { ...ctx, messageText: text || ctx.messageText },
            action.webhookId
          );
        }
        return;
      }
      default:
        this.logger.push('INFO', 'AUTOMATION', `Aksi workflow "${action.type}" tercatat.`);
    }
  }
}
