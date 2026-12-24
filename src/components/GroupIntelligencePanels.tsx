import React, { useCallback, useEffect, useMemo, useState } from 'react';
import type {
  AuditActionSource,
  AuditExecutionStatus,
  ConfigAuditEntry,
  ConfigRollbackPreview,
  GroupFeatureSuiteConfig,
  GroupManagementCenterSnapshot,
  GroupVisualActionType,
  GroupVisualConditionOperator,
  GroupVisualTriggerType,
  GroupVisualWorkflow,
  ModerationIntelPolicy,
  MultiAccountAutomationItem,
  MultiAccountAutomationSnapshot,
  SystemReliabilityReport,
  WorkflowDryRunResult,
} from '../core/autoReadStoryTypes';
import { controlApiClient } from '../core/controlApiClient';
import { formatIndonesianDateTime } from '../core/timeFormat';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Copy,
  Database,
  GitBranch,
  History,
  Layers,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Server,
  ShieldCheck,
  Smartphone,
  Trash2,
  Workflow,
} from 'lucide-react';

export interface ConfirmRequestPayload {
  title: string;
  description: string;
  confirmLabel: string;
  onRun: () => Promise<void>;
}

const TRIGGER_LABELS: Record<GroupVisualTriggerType, string> = {
  MEMBER_JOIN: 'Anggota Baru Masuk Grup',
  MESSAGE_LINK: 'Pesan Mengandung Tautan',
  MESSAGE_KEYWORD: 'Pesan Cocok Kata Kunci',
  AFK_ACTIVE: 'Mode AFK Sedang Aktif',
  SCHEDULE_TICK: 'Jadwal Berkala (Tahan Restart)',
};

const CONDITION_LABELS: Record<GroupVisualConditionOperator, string> = {
  EQUALS: 'Teks Sama Persis',
  CONTAINS: 'Teks Mengandung',
  NOT_CONTAINS: 'Teks Tidak Mengandung',
  MIN_MEMBER_COUNT: 'Minimal Jumlah Anggota Grup',
  BOT_IS_ADMIN: 'Bot Wajib Admin Grup',
  KEYWORD_MATCH: 'Salah Satu Kata Kunci (Koma)',
};

const ACTION_OPTIONS: Array<{
  type: GroupVisualActionType;
  label: string;
  registryFeatureId: string;
  needsAdmin: boolean;
}> = [
  {
    type: 'SEND_GROUP_MESSAGE',
    label: 'Kirim Pesan ke Grup',
    registryFeatureId: 'group.welcome',
    needsAdmin: false,
  },
  {
    type: 'SEND_WELCOME_DM',
    label: 'Kirim Sambutan Singkat Anggota',
    registryFeatureId: 'group.tagnewmember',
    needsAdmin: false,
  },
  {
    type: 'APPLY_WARNING',
    label: 'Catat Peringatan Anggota (Warn)',
    registryFeatureId: 'mod.warning',
    needsAdmin: false,
  },
  {
    type: 'DELETE_MESSAGE',
    label: 'Hapus Pesan Pelanggar (Butuh Admin)',
    registryFeatureId: 'group.autodelete_command',
    needsAdmin: true,
  },
  {
    type: 'LOCK_GROUP',
    label: 'Kunci Grup Admin-Saja (Butuh Admin)',
    registryFeatureId: 'mod.grouplock',
    needsAdmin: true,
  },
  {
    type: 'UNLOCK_GROUP',
    label: 'Buka Kunci Grup (Butuh Admin)',
    registryFeatureId: 'mod.grouplock',
    needsAdmin: true,
  },
  {
    type: 'LOG_SECURITY_NOTE',
    label: 'Catat Log Keamanan Lokal',
    registryFeatureId: 'analytics.stats',
    needsAdmin: false,
  },
];

// ─────────────────────────────────────────────────────────────────────────────
// 1. VISUAL AUTOMATION BUILDER (NO-CODE)
// ─────────────────────────────────────────────────────────────────────────────
export const VisualWorkflowBuilderPanel: React.FC<{
  snapshot: GroupManagementCenterSnapshot | null;
  busy: boolean;
  onBusyChange: (b: boolean) => void;
  onSnapshotUpdate: (snap: GroupManagementCenterSnapshot, message?: string) => void;
  onFeedback: (fb: { tone: 'ok' | 'err'; text: string }) => void;
  requestConfirm: (req: ConfirmRequestPayload) => void;
}> = ({ snapshot, busy, onBusyChange, onSnapshotUpdate, onFeedback, requestConfirm }) => {
  const [templates, setTemplates] = useState<
    Array<{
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
    }>
  >([]);

  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [name, setName] = useState('Sambutan & Panduan Grup');
  const [description, setDescription] = useState('');
  const [groupJid, setGroupJid] = useState('ALL_GROUPS');
  const [trigger, setTrigger] = useState<GroupVisualTriggerType>('MESSAGE_KEYWORD');
  const [triggerValue, setTriggerValue] = useState('info,aturan');
  const [scheduleMinutes, setScheduleMinutes] = useState(120);
  const [conditions, setConditions] = useState<
    Array<{ type: GroupVisualConditionOperator; value: string }>
  >([{ type: 'NOT_CONTAINS', value: 'abaikan' }]);
  const [actions, setActions] = useState<
    Array<{
      type: GroupVisualActionType;
      registryFeatureId: string;
      messageTemplate: string;
      requireBotAdmin: boolean;
    }>
  >([
    {
      type: 'SEND_GROUP_MESSAGE',
      registryFeatureId: 'auto.reply_group',
      messageTemplate: 'Halo {user}, silakan cek aturan resmi *{group}* di deskripsi.',
      requireBotAdmin: false,
    },
  ]);
  const [priority, setPriority] = useState(50);
  const [cooldownSec, setCooldownSec] = useState(30);
  const [enabled, setEnabled] = useState(true);

  // Dry-run sandbox state
  const [drySampleText, setDrySampleText] = useState('Mohon info aturan grup ini');
  const [dryMemberCount, setDryMemberCount] = useState(25);
  const [dryBotIsAdmin, setDryBotIsAdmin] = useState(true);
  const [dryAfkActive, setDryAfkActive] = useState(false);
  const [dryResult, setDryResult] = useState<WorkflowDryRunResult | null>(null);

  useEffect(() => {
    let active = true;
    void controlApiClient
      .getGroupWorkflowTemplates()
      .then((res) => {
        if (active && Array.isArray(res.templates)) {
          setTemplates(res.templates);
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const loadTemplate = (tplId: string) => {
    const tpl = templates.find((t) => t.templateId === tplId);
    if (!tpl) return;
    setEditingId(undefined);
    setName(tpl.name);
    setDescription(tpl.description);
    setTrigger(tpl.trigger);
    setTriggerValue(tpl.triggerValue ?? '');
    setScheduleMinutes(tpl.scheduleIntervalMinutes ?? 120);
    setConditions(tpl.conditions.map((c) => ({ type: c.type, value: c.value })));
    setActions(
      tpl.actions.map((a) => ({
        type: a.type,
        registryFeatureId: a.registryFeatureId,
        messageTemplate: a.messageTemplate ?? '',
        requireBotAdmin: Boolean(a.requireBotAdmin),
      }))
    );
    setPriority(tpl.priority);
    setCooldownSec(tpl.cooldownSec);
    setEnabled(true);
    setDryResult(null);
    onFeedback({ tone: 'ok', text: `Template "${tpl.name}" dimuat ke builder. Tinjau lalu simpan.` });
  };

  const loadWorkflowIntoEditor = (wf: GroupVisualWorkflow) => {
    setEditingId(wf.id);
    setName(wf.name);
    setDescription(wf.description ?? '');
    setGroupJid(wf.groupJid);
    setTrigger(wf.trigger);
    setTriggerValue(wf.triggerValue ?? '');
    setScheduleMinutes(wf.scheduleIntervalMinutes ?? 120);
    setConditions(wf.conditions.map((c) => ({ type: c.type, value: c.value })));
    setActions(
      wf.actions.map((a) => ({
        type: a.type,
        registryFeatureId: a.registryFeatureId,
        messageTemplate: a.messageTemplate ?? '',
        requireBotAdmin: Boolean(a.requireBotAdmin),
      }))
    );
    setPriority(wf.priority);
    setCooldownSec(wf.cooldownSec);
    setEnabled(wf.enabled);
    setDryResult(null);
  };

  const handleSaveWorkflow = async () => {
    onBusyChange(true);
    try {
      const res = await controlApiClient.upsertGroupVisualWorkflow({
        id: editingId,
        name: name.trim(),
        description: description.trim() || undefined,
        groupJid,
        enabled,
        trigger,
        triggerValue: triggerValue.trim() || undefined,
        scheduleIntervalMinutes: trigger === 'SCHEDULE_TICK' ? scheduleMinutes : undefined,
        conditions,
        actions,
        priority,
        cooldownSec,
      });
      setEditingId(res.workflow.id);
      onSnapshotUpdate(res.snapshot, `Workflow visual "${res.workflow.name}" berhasil disimpan.`);
    } catch (err) {
      onFeedback({
        tone: 'err',
        text: err instanceof Error ? err.message : 'Gagal menyimpan workflow.',
      });
    } finally {
      onBusyChange(false);
    }
  };

  const handleRunDryRun = async () => {
    onBusyChange(true);
    try {
      const result = await controlApiClient.dryRunGroupVisualWorkflow({
        workflowDraft: {
          name: name.trim() || 'Simulasi Workflow',
          groupJid,
          trigger,
          triggerValue: triggerValue.trim() || undefined,
          conditions,
          actions,
          priority,
          cooldownSec,
        },
        groupJid: groupJid !== 'ALL_GROUPS' ? groupJid : snapshot?.groups[0]?.groupJid,
        sampleText: drySampleText,
        memberCount: dryMemberCount,
        botIsAdmin: dryBotIsAdmin,
        afkActive: dryAfkActive,
      });
      setDryResult(result);
    } catch (err) {
      onFeedback({
        tone: 'err',
        text: err instanceof Error ? err.message : 'Gagal menjalankan simulasi workflow.',
      });
    } finally {
      onBusyChange(false);
    }
  };

  const workflows = snapshot?.workflows ?? [];
  const executions = snapshot?.workflowExecutions ?? [];

  return (
    <div className="space-y-5 text-xs">
      {/* Starter Templates */}
      <div className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-[var(--md-on-surface)] flex items-center gap-1.5">
              <Workflow className="h-4 w-4 text-[var(--md-primary)]" aria-hidden="true" />
              Pembuat Otomasi Visual Tanpa Kode (5 Template Siap Pakai)
            </h3>
            <p className="text-[11px] text-[var(--md-on-surface-variant)]">
              Semua aksi wajib terdaftar di Feature Registry &amp; mematuhi izin admin serta anti-loop cooldown.
            </p>
          </div>
          {editingId && (
            <button
              type="button"
              onClick={() => setEditingId(undefined)}
              className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-1 text-[11px] font-semibold text-[var(--md-on-surface)] hover:border-[var(--md-primary)]/60 cursor-pointer"
            >
              + Buat Workflow Baru
            </button>
          )}
        </div>

        {templates.length > 0 && (
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {templates.map((tpl) => (
              <div
                key={tpl.templateId}
                className="flex flex-col justify-between gap-2 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-3"
              >
                <div>
                  <p className="font-semibold text-[var(--md-on-surface)]">{tpl.name}</p>
                  <p className="mt-1 text-[11px] text-[var(--md-on-surface-variant)] leading-relaxed">{tpl.description}</p>
                </div>
                <div className="flex items-center justify-between pt-1">
                  <span className="font-mono text-[11px] text-[var(--md-primary)]">{tpl.trigger}</span>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => loadTemplate(tpl.templateId)}
                    className="rounded border border-[var(--md-primary)]/50 bg-[var(--md-primary-container)]/15 px-2.5 py-1 text-[11px] font-semibold text-[var(--md-on-surface)] hover:bg-[var(--md-primary-container)]/30 cursor-pointer"
                  >
                    Pakai Template
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Visual Step Builder + Dry-Run */}
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="lg:col-span-7 rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-4 space-y-4">
          <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--md-on-surface-variant)]">
            {editingId ? 'Edit Workflow Visual' : 'Rangkai Aturan Visual Baru'}
          </h4>

          <div className="grid gap-2.5 sm:grid-cols-2">
            <label className="space-y-1">
              <span className="text-[11px] text-[var(--md-on-surface-variant)]">Nama Workflow</span>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Contoh: Sambut Member Baru"
                className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-3 py-1.5 text-[var(--md-on-surface)]"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] text-[var(--md-on-surface-variant)]">Target Grup</span>
              <select
                value={groupJid}
                onChange={(e) => setGroupJid(e.target.value)}
                className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-3 py-1.5 text-[var(--md-on-surface)]"
              >
                <option value="ALL_GROUPS">Semua Grup yang Aktif</option>
                {snapshot?.groups.map((g) => (
                  <option key={g.groupJid} value={g.groupJid}>
                    {g.subject} ({g.size} anggota)
                  </option>
                ))}
              </select>
            </label>
          </div>

          {/* Step 1: Trigger */}
          <div className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-3 space-y-2">
            <p className="font-semibold text-[var(--md-on-surface)]">1. Pemicu Kejadian (Trigger)</p>
            <div className="grid gap-2 sm:grid-cols-2">
              <select
                value={trigger}
                onChange={(e) => setTrigger(e.target.value as GroupVisualTriggerType)}
                className="rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-1.5 text-[var(--md-on-surface)]"
              >
                {Object.entries(TRIGGER_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
              {trigger === 'MESSAGE_KEYWORD' ? (
                <input
                  type="text"
                  value={triggerValue}
                  onChange={(e) => setTriggerValue(e.target.value)}
                  placeholder="Kata kunci pemicu (pisah koma)"
                  className="rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-1.5 text-[var(--md-on-surface)]"
                />
              ) : trigger === 'SCHEDULE_TICK' ? (
                <label className="flex items-center gap-2 text-[11px] text-[var(--md-on-surface-variant)]">
                  Interval (menit):
                  <input
                    type="number"
                    min={5}
                    max={10080}
                    value={scheduleMinutes}
                    onChange={(e) => setScheduleMinutes(Math.max(5, Number(e.target.value) || 60))}
                    className="w-24 rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2 py-1 text-[var(--md-on-surface)] tabular-nums"
                  />
                </label>
              ) : (
                <span className="self-center text-[11px] text-[var(--md-on-surface-variant)]">
                  Otomatis memantau event {trigger}
                </span>
              )}
            </div>
          </div>

          {/* Step 2: Conditions */}
          <div className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-3 space-y-2">
            <div className="flex items-center justify-between">
              <p className="font-semibold text-[var(--md-on-surface)]">2. Kondisi Pengaman (Opsional, AND)</p>
              <button
                type="button"
                disabled={conditions.length >= 6}
                onClick={() =>
                  setConditions((prev) => [...prev, { type: 'CONTAINS', value: '' }])
                }
                className="inline-flex items-center gap-1 rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2 py-1 text-[11px] text-[var(--md-on-surface)] hover:border-[var(--md-primary)]/50 disabled:opacity-45 cursor-pointer"
              >
                <Plus className="h-3 w-3" aria-hidden="true" />
                Kondisi
              </button>
            </div>
            {conditions.length === 0 ? (
              <p className="text-[11px] text-[var(--md-on-surface-variant)]">
                Tanpa kondisi tambahan — langsung cocok saat pemicu terjadi.
              </p>
            ) : (
              <div className="space-y-2">
                {conditions.map((c, idx) => (
                  <div key={idx} className="flex flex-wrap items-center gap-2">
                    <select
                      value={c.type}
                      onChange={(e) =>
                        setConditions((prev) =>
                          prev.map((item, i) =>
                            i === idx
                              ? { ...item, type: e.target.value as GroupVisualConditionOperator }
                              : item
                          )
                        )
                      }
                      className="rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2 py-1 text-[var(--md-on-surface)]"
                    >
                      {Object.entries(CONDITION_LABELS).map(([k, lbl]) => (
                        <option key={k} value={k}>
                          {lbl}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={c.value}
                      onChange={(e) =>
                        setConditions((prev) =>
                          prev.map((item, i) => (i === idx ? { ...item, value: e.target.value } : item))
                        )
                      }
                      placeholder={
                        c.type === 'BOT_IS_ADMIN'
                          ? 'true'
                          : c.type === 'MIN_MEMBER_COUNT'
                            ? 'Contoh: 5'
                            : 'Nilai kondisi...'
                      }
                      className="min-w-0 flex-1 rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-1 text-[var(--md-on-surface)]"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setConditions((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="rounded p-1 text-[var(--md-on-surface-variant)] hover:text-[#9F1239] dark:hover:text-[#FB7185] cursor-pointer"
                      aria-label="Hapus kondisi"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Step 3: Actions */}
          <div className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-3 space-y-2">
            <div className="flex items-center justify-between">
              <p className="font-semibold text-[var(--md-on-surface)]">3. Aksi Aman Terdaftar (Registry)</p>
              <button
                type="button"
                disabled={actions.length >= 4}
                onClick={() =>
                  setActions((prev) => [
                    ...prev,
                    {
                      type: 'LOG_SECURITY_NOTE',
                      registryFeatureId: 'analytics.stats',
                      messageTemplate: 'Catatan kejadian otomatis.',
                      requireBotAdmin: false,
                    },
                  ])
                }
                className="inline-flex items-center gap-1 rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2 py-1 text-[11px] text-[var(--md-on-surface)] hover:border-[var(--md-primary)]/50 disabled:opacity-45 cursor-pointer"
              >
                <Plus className="h-3 w-3" aria-hidden="true" />
                Aksi
              </button>
            </div>

            <div className="space-y-2">
              {actions.map((act, idx) => {
                const meta = ACTION_OPTIONS.find((o) => o.type === act.type);
                return (
                  <div
                    key={idx}
                    className="rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-2.5 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <select
                        value={act.type}
                        onChange={(e) => {
                          const nextType = e.target.value as GroupVisualActionType;
                          const nextMeta = ACTION_OPTIONS.find((o) => o.type === nextType);
                          setActions((prev) =>
                            prev.map((item, i) =>
                              i === idx
                                ? {
                                    ...item,
                                    type: nextType,
                                    registryFeatureId: nextMeta?.registryFeatureId ?? item.registryFeatureId,
                                    requireBotAdmin: Boolean(nextMeta?.needsAdmin),
                                  }
                                : item
                            )
                          );
                        }}
                        className="flex-1 rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2 py-1 text-[var(--md-on-surface)]"
                      >
                        {ACTION_OPTIONS.map((opt) => (
                          <option key={opt.type} value={opt.type}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                      <span className="font-mono text-[11px] text-[var(--md-on-surface-variant)]">
                        {meta?.registryFeatureId}
                      </span>
                      {actions.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setActions((prev) => prev.filter((_, i) => i !== idx))}
                          className="rounded p-1 text-[var(--md-on-surface-variant)] hover:text-[#9F1239] dark:hover:text-[#FB7185] cursor-pointer"
                          aria-label="Hapus aksi"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                    {(act.type === 'SEND_GROUP_MESSAGE' ||
                      act.type === 'SEND_WELCOME_DM' ||
                      act.type === 'APPLY_WARNING' ||
                      act.type === 'LOG_SECURITY_NOTE') && (
                      <input
                        type="text"
                        value={act.messageTemplate}
                        onChange={(e) =>
                          setActions((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, messageTemplate: e.target.value } : item
                            )
                          )
                        }
                        placeholder="Template pesan (variabel aman: {user}, {group}, {count}, {afk_reason})"
                        className="w-full rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-1 text-[11px] text-[var(--md-on-surface)]"
                      />
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Step 4: Cooldown, Priority & Save */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-3">
            <div className="flex flex-wrap items-center gap-3">
              <label className="text-[11px] text-[var(--md-on-surface-variant)]">
                Prioritas:
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={priority}
                  onChange={(e) => setPriority(Number(e.target.value) || 50)}
                  className="ml-1.5 w-14 rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2 py-1 text-[var(--md-on-surface)] tabular-nums"
                />
              </label>
              <label className="text-[11px] text-[var(--md-on-surface-variant)]">
                Cooldown (dtk):
                <input
                  type="number"
                  min={0}
                  max={86400}
                  value={cooldownSec}
                  onChange={(e) => setCooldownSec(Math.max(0, Number(e.target.value) || 0))}
                  className="ml-1.5 w-16 rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2 py-1 text-[var(--md-on-surface)] tabular-nums"
                />
              </label>
              <label className="inline-flex items-center gap-1.5 text-[11px] text-[var(--md-on-surface)]">
                <input
                  type="checkbox"
                  checked={enabled}
                  onChange={(e) => setEnabled(e.target.checked)}
                  className="accent-[var(--md-primary)]"
                />
                Aktif
              </label>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleRunDryRun()}
                className="inline-flex items-center gap-1 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-1.5 font-semibold text-[var(--md-on-surface)] hover:border-[var(--md-primary)]/60 cursor-pointer"
              >
                <Play className="h-3.5 w-3.5 text-[var(--md-primary)]" aria-hidden="true" />
                Uji Dry-Run
              </button>
              <button
                type="button"
                disabled={busy || !name.trim()}
                onClick={() => void handleSaveWorkflow()}
                className="rounded-lg bg-[var(--md-primary-container)] px-3.5 py-1.5 font-semibold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-45 cursor-pointer"
              >
                {editingId ? 'Simpan Perubahan' : 'Simpan Workflow'}
              </button>
            </div>
          </div>
        </div>

        {/* Dry-Run Preview & Saved Workflows */}
        <div className="lg:col-span-5 space-y-4">
          <div className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-4 space-y-2.5">
            <h4 className="text-xs font-bold text-[var(--md-on-surface)]">Simulasi Uji Workflow (Tanpa Efek Nyata)</h4>
            <input
              type="text"
              value={drySampleText}
              onChange={(e) => setDrySampleText(e.target.value)}
              placeholder="Contoh teks pesan untuk pengujian..."
              className="w-full rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-1.5 text-[var(--md-on-surface)]"
            />
            <div className="flex flex-wrap items-center gap-3 text-[11px] text-[var(--md-on-surface-variant)]">
              <label>
                Anggota:
                <input
                  type="number"
                  min={1}
                  value={dryMemberCount}
                  onChange={(e) => setDryMemberCount(Math.max(1, Number(e.target.value) || 1))}
                  className="ml-1.5 w-16 rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2 py-0.5 text-[var(--md-on-surface)] tabular-nums"
                />
              </label>
              <label className="inline-flex items-center gap-1 text-[var(--md-on-surface)]">
                <input
                  type="checkbox"
                  checked={dryBotIsAdmin}
                  onChange={(e) => setDryBotIsAdmin(e.target.checked)}
                  className="accent-[var(--md-primary)]"
                />
                Bot Admin
              </label>
              <label className="inline-flex items-center gap-1 text-[var(--md-on-surface)]">
                <input
                  type="checkbox"
                  checked={dryAfkActive}
                  onChange={(e) => setDryAfkActive(e.target.checked)}
                  className="accent-[var(--md-primary)]"
                />
                AFK Aktif
              </label>
            </div>

            {dryResult ? (
              <div className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-3 space-y-1.5 text-[11px]">
                <p className="font-semibold text-[var(--md-on-surface)]">
                  Status Simulasi:{' '}
                  <span
                    className={
                      dryResult.matchedTrigger && dryResult.matchedConditions
                        ? 'text-[var(--md-primary)]'
                        : 'text-[#92400E] dark:text-[#FBBF24]'
                    }
                  >
                    {dryResult.matchedTrigger && dryResult.matchedConditions
                      ? 'COCOK — Aksi Terjadwal'
                      : 'TIDAK COCOK / TERBLOKIR'}
                  </span>
                </p>
                {dryResult.plannedActions.length > 0 && (
                  <p className="text-[var(--md-primary)]">
                    Aksi siap jalan:{' '}
                    {dryResult.plannedActions
                      .map((a) => `${a.actionType} (${a.executable ? 'Siap' : a.reason})`)
                      .join(', ')}
                  </p>
                )}
                {dryResult.blockedReasons.length > 0 && (
                  <p className="text-[#9F1239] dark:text-[#FB7185]">
                    Diblokir oleh: {dryResult.blockedReasons.join(' | ')}
                  </p>
                )}
              </div>
            ) : (
              <p className="text-[11px] text-[var(--md-on-surface-variant)]">
                Klik "Uji Dry-Run" untuk memverifikasi kondisi, izin Bot Admin, dan aksi sebelum mengaktifkan workflow.
              </p>
            )}
          </div>

          <div className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-4 space-y-2.5">
            <h4 className="text-xs font-bold text-[var(--md-on-surface)]">
              Workflow Tersimpan ({workflows.length})
            </h4>
            <div className="max-h-60 overflow-y-auto space-y-2">
              {workflows.length ? (
                workflows.map((wf) => (
                  <div
                    key={wf.id}
                    className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-2.5 space-y-1.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => loadWorkflowIntoEditor(wf)}
                        className="text-left min-w-0 cursor-pointer"
                      >
                        <p className="font-semibold text-[var(--md-on-surface)] truncate hover:text-[var(--md-primary)]">
                          {wf.name}
                        </p>
                        <p className="font-mono text-[11px] text-[var(--md-on-surface-variant)]">
                          {wf.trigger} · P{wf.priority} · CD {wf.cooldownSec}s · Jalan {wf.runCount}x
                        </p>
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          void controlApiClient
                            .toggleGroupVisualWorkflow(wf.id, !wf.enabled)
                            .then((res) =>
                              onSnapshotUpdate(
                                res.snapshot,
                                `Workflow "${wf.name}" ${!wf.enabled ? 'diaktifkan' : 'dinonaktifkan'}.`
                              )
                            )
                            .catch((err) =>
                              onFeedback({
                                tone: 'err',
                                text: err instanceof Error ? err.message : 'Gagal mengubah status.',
                              })
                            )
                        }
                        className={`shrink-0 rounded border px-2 py-0.5 text-[11px] font-semibold cursor-pointer ${
                          wf.enabled
                            ? 'border-[var(--md-primary)]/50 bg-[var(--md-primary-container)]/10 text-[var(--md-primary)]'
                            : 'border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] text-[var(--md-on-surface-variant)]'
                        }`}
                      >
                        {wf.enabled ? 'ON' : 'OFF'}
                      </button>
                    </div>
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          void controlApiClient
                            .duplicateGroupVisualWorkflow(wf.id)
                            .then((res) =>
                              onSnapshotUpdate(res.snapshot, `Salinan "${res.workflow.name}" dibuat.`)
                            )
                            .catch((err) =>
                              onFeedback({
                                tone: 'err',
                                text: err instanceof Error ? err.message : 'Gagal menduplikasi workflow.',
                              })
                            )
                        }
                        className="inline-flex items-center gap-1 rounded border border-black/[0.08] dark:border-white/[0.08] px-2 py-0.5 text-[11px] text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)] cursor-pointer"
                      >
                        <Copy className="h-3 w-3" aria-hidden="true" />
                        Duplikasi
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          requestConfirm({
                            title: 'Hapus Workflow Otomasi?',
                            description: `Workflow "${wf.name}" akan dihapus permanen. Aksi yang sudah dijalankan sebelumnya tetap tercatat di riwayat eksekusi.`,
                            confirmLabel: 'Ya, Hapus',
                            onRun: async () => {
                              const res = await controlApiClient.deleteGroupVisualWorkflow(wf.id);
                              if (editingId === wf.id) setEditingId(undefined);
                              onSnapshotUpdate(res.snapshot, 'Workflow dihapus.');
                            },
                          })
                        }
                        className="inline-flex items-center gap-1 rounded border border-[#FB7185]/40 px-2 py-0.5 text-[11px] text-[#9F1239] dark:text-[#FB7185] hover:bg-[#FB7185]/10 cursor-pointer"
                      >
                        <Trash2 className="h-3 w-3" aria-hidden="true" />
                        Hapus
                      </button>
                    </div>
                  </div>
                ))
              ) : (
                <p className="text-[11px] text-[var(--md-on-surface-variant)]">
                  Belum ada workflow tersimpan. Pilih salah satu template di atas untuk memulai dalam 1 klik.
                </p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Workflow Execution History */}
      <div className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-4 space-y-2.5">
        <h4 className="text-xs font-bold text-[var(--md-on-surface)]">
          Riwayat Eksekusi Workflow ({executions.length})
        </h4>
        <div className="max-h-48 overflow-y-auto space-y-1.5">
          {executions.length ? (
            executions.slice(0, 25).map((ex) => (
              <div
                key={ex.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-3 py-2 text-[11px]"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-[var(--md-on-surface)]">
                    {ex.dryRun ? '[DRY-RUN] ' : ''}
                    {ex.workflowName} · <span className="font-mono text-[var(--md-primary)]">{ex.trigger}</span>
                  </p>
                  <p className="text-[var(--md-on-surface-variant)] truncate">{ex.reason}</p>
                </div>
                <div className="text-right shrink-0">
                  <span
                    className={`font-mono text-[11px] font-semibold ${
                      ex.status === 'SUCCESS'
                        ? 'text-[var(--md-primary)]'
                        : ex.status === 'BLOCKED' || ex.status === 'PARTIAL'
                          ? 'text-[#92400E] dark:text-[#FBBF24]'
                          : 'text-[#9F1239] dark:text-[#FB7185]'
                    }`}
                  >
                    {ex.status}
                  </span>
                  <p className="font-mono text-[11px] text-[var(--md-on-surface-variant)]">
                    {formatIndonesianDateTime(ex.timestampMs)}
                  </p>
                </div>
              </div>
            ))
          ) : (
            <p className="text-[11px] text-[var(--md-on-surface-variant)]">
              Belum ada eksekusi workflow tercatat pada runtime ini.
            </p>
          )}
        </div>
      </div>
    </div>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// 2. ADVANCED AUDIT & RECOVERY CENTER
// ─────────────────────────────────────────────────────────────────────────────
export const AuditRecoveryPanel: React.FC<{
  snapshot: GroupManagementCenterSnapshot | null;
  busy: boolean;
  onSnapshotUpdate: (snap: GroupManagementCenterSnapshot, message?: string) => void;
  onFeedback: (fb: { tone: 'ok' | 'err'; text: string }) => void;
  requestConfirm: (req: ConfirmRequestPayload) => void;
}> = ({ snapshot, busy, onSnapshotUpdate, onFeedback, requestConfirm }) => {
  const [sourceFilter, setSourceFilter] = useState<'ALL' | AuditActionSource>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | AuditExecutionStatus>('ALL');
  const [expandedAuditId, setExpandedAuditId] = useState<string | null>(null);
  const [rollbackPreview, setRollbackPreview] = useState<ConfigRollbackPreview | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [filteredEntries, setFilteredEntries] = useState<ConfigAuditEntry[] | null>(null);

  const loadFilteredLogs = useCallback(async () => {
    try {
      const res = await controlApiClient.getGroupAuditLogs({
        source: sourceFilter === 'ALL' ? undefined : sourceFilter,
        status: statusFilter === 'ALL' ? undefined : statusFilter,
        limit: 120,
      });
      setFilteredEntries(res.entries);
    } catch {
      setFilteredEntries(null);
    }
  }, [sourceFilter, statusFilter]);

  useEffect(() => {
    void loadFilteredLogs();
  }, [loadFilteredLogs, snapshot?.updatedAtMs]);

  const auditEntries = useMemo(() => {
    const base = filteredEntries ?? snapshot?.auditLogs ?? [];
    return base.filter((entry) => {
      if (sourceFilter !== 'ALL' && entry.source !== sourceFilter) return false;
      if (statusFilter !== 'ALL' && entry.status !== statusFilter) return false;
      return true;
    });
  }, [filteredEntries, snapshot?.auditLogs, sourceFilter, statusFilter]);

  const versions = snapshot?.configVersions ?? [];

  const handleOpenPreview = async (versionId: string) => {
    setLoadingPreview(true);
    try {
      const prev = await controlApiClient.previewGroupConfigRollback(versionId);
      setRollbackPreview(prev);
    } catch (err) {
      onFeedback({
        tone: 'err',
        text: err instanceof Error ? err.message : 'Gagal memuat pratinjau rollback.',
      });
    } finally {
      setLoadingPreview(false);
    }
  };

  return (
    <div className="space-y-5 text-xs">
      {/* Rollback Diff Preview Card when active */}
      {rollbackPreview && (
        <div className="rounded-xl border border-[#FBBF24]/55 bg-[var(--md-surface-container)] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="text-sm font-bold text-[var(--md-on-surface)] flex items-center gap-1.5">
                <RotateCcw className="h-4 w-4 text-[#92400E] dark:text-[#FBBF24]" aria-hidden="true" />
                Pratinjau Rollback ({rollbackPreview.reason})
              </h4>
              <p className="text-[11px] text-[var(--md-on-surface-variant)]">{rollbackPreview.honestWhatsAppNotice}</p>
            </div>
            <button
              type="button"
              onClick={() => setRollbackPreview(null)}
              className="rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-1 text-[11px] text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)] cursor-pointer"
            >
              Tutup Pratinjau
            </button>
          </div>

          <div className="max-h-52 overflow-y-auto space-y-1.5">
            {rollbackPreview.changes.length === 0 ? (
              <p className="text-[11px] text-[var(--md-primary)]">
                Tidak ada perbedaan pengaturan dibandingkan versi saat ini.
              </p>
            ) : (
              rollbackPreview.changes.map((d, i) => (
                <div
                  key={`${d.path}-${i}`}
                  className="rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-1.5 font-mono text-[11px]"
                >
                  <p className="font-semibold text-[var(--md-on-surface)]">{d.path}</p>
                  <p className="text-[#9F1239] dark:text-[#FB7185] truncate">- Sekarang: {JSON.stringify(d.currentValue)}</p>
                  <p className="text-[var(--md-primary)] truncate">+ Akan menjadi: {JSON.stringify(d.targetValue)}</p>
                </div>
              ))
            )}
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              disabled={busy || !rollbackPreview.compatible}
              onClick={() =>
                requestConfirm({
                  title: `Konfirmasi Rollback (${rollbackPreview.reason})?`,
                  description: `${rollbackPreview.honestWhatsAppNotice} Snapshot kondisi sebelum rollback akan disimpan otomatis terlebih dahulu.`,
                  confirmLabel: 'Ya, Terapkan Rollback',
                  onRun: async () => {
                    const res = await controlApiClient.applyGroupConfigRollback(rollbackPreview.versionId);
                    setRollbackPreview(null);
                    onSnapshotUpdate(res.snapshot, `Konfigurasi berhasil di-rollback ke "${res.preview.reason}".`);
                  },
                })
              }
              className="rounded-lg bg-[#FBBF24] px-3.5 py-1.5 font-semibold text-[var(--md-surface-dim)] hover:bg-[#F59E0B] disabled:opacity-45 cursor-pointer"
            >
              Terapkan Rollback Versi Ini
            </button>
          </div>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-12">
        {/* Audit Log Viewer */}
        <div className="lg:col-span-7 rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-[var(--md-on-surface)] flex items-center gap-1.5">
                <History className="h-4 w-4 text-[var(--md-primary)]" aria-hidden="true" />
                Audit Log Konfigurasi &amp; Perubahan ({auditEntries.length})
              </h3>
              <p className="text-[11px] text-[var(--md-on-surface-variant)]">
                Semua nilai token/kredensial/rahasia disensor otomatis sebagai [REDACTED].
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <select
                value={sourceFilter}
                onChange={(e) => setSourceFilter(e.target.value as 'ALL' | AuditActionSource)}
                className="rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2 py-1 text-[11px] text-[var(--md-on-surface)]"
              >
                <option value="ALL">Semua Sumber</option>
                <option value="DASHBOARD">DASHBOARD</option>
                <option value="WHATSAPP_COMMAND">WHATSAPP_COMMAND</option>
                <option value="SCHEDULER">SCHEDULER</option>
                <option value="AUTOMATION">AUTOMATION</option>
                <option value="SYSTEM">SYSTEM</option>
              </select>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as 'ALL' | AuditExecutionStatus)}
                className="rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2 py-1 text-[11px] text-[var(--md-on-surface)]"
              >
                <option value="ALL">Semua Status</option>
                <option value="SUCCESS">SUCCESS</option>
                <option value="BLOCKED">BLOCKED</option>
                <option value="FAILED">FAILED</option>
                <option value="PARTIAL">PARTIAL</option>
              </select>
            </div>
          </div>

          <div className="max-h-80 overflow-y-auto space-y-2">
            {auditEntries.length ? (
              auditEntries.map((entry) => {
                const expanded = expandedAuditId === entry.id;
                return (
                  <div
                    key={entry.id}
                    className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-2.5 space-y-1.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-semibold text-[var(--md-on-surface)]">
                          <span className="font-mono text-[11px] text-[var(--md-primary)]">[{entry.source}]</span>{' '}
                          {entry.summary}
                        </p>
                        <p className="text-[11px] text-[var(--md-on-surface-variant)] font-mono">
                          Aktor: {entry.actor} · Scope: {entry.scope} · {formatIndonesianDateTime(entry.timestampMs)}
                        </p>
                      </div>
                      <div className="shrink-0 text-right space-y-1">
                        <span
                          className={`inline-block rounded border px-1.5 py-0.5 font-mono text-[11px] font-semibold ${
                            entry.status === 'SUCCESS'
                              ? 'border-[var(--md-primary)]/45 text-[var(--md-primary)]'
                              : entry.status === 'BLOCKED' || entry.status === 'PARTIAL'
                                ? 'border-[#FBBF24]/45 text-[#92400E] dark:text-[#FBBF24]'
                                : 'border-[#FB7185]/45 text-[#9F1239] dark:text-[#FB7185]'
                          }`}
                        >
                          {entry.status}
                        </span>
                        {(Object.keys(entry.beforePreview ?? {}).length > 0 ||
                          Object.keys(entry.afterPreview ?? {}).length > 0) && (
                          <button
                            type="button"
                            onClick={() => setExpandedAuditId(expanded ? null : entry.id)}
                            className="block w-full text-[11px] text-[var(--md-primary)] hover:underline cursor-pointer"
                          >
                            {expanded ? 'Tutup Diff' : 'Lihat Diff'}
                          </button>
                        )}
                      </div>
                    </div>
                    {entry.errorCode && (
                      <p className="text-[11px] font-mono text-[#9F1239] dark:text-[#FB7185]">Error: {entry.errorCode}</p>
                    )}
                    {expanded && (
                      <div className="grid gap-2 sm:grid-cols-2 rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-2 font-mono text-[11px]">
                        <div>
                          <p className="text-[var(--md-on-surface-variant)] mb-1">Sebelum:</p>
                          <pre className="max-h-28 overflow-auto whitespace-pre-wrap text-[#9F1239] dark:text-[#FB7185]">
                            {JSON.stringify(entry.beforePreview ?? {}, null, 2)}
                          </pre>
                        </div>
                        <div>
                          <p className="text-[var(--md-on-surface-variant)] mb-1">Sesudah:</p>
                          <pre className="max-h-28 overflow-auto whitespace-pre-wrap text-[var(--md-primary)]">
                            {JSON.stringify(entry.afterPreview ?? {}, null, 2)}
                          </pre>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            ) : (
              <p className="text-[11px] text-[var(--md-on-surface-variant)]">
                Belum ada catatan audit konfigurasi yang cocok dengan filter ini.
              </p>
            )}
          </div>
        </div>

        {/* Snapshot Versions & Recovery */}
        <div className="lg:col-span-5 rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-4 space-y-3">
          <div>
            <h3 className="text-sm font-bold text-[var(--md-on-surface)] flex items-center gap-1.5">
              <Database className="h-4 w-4 text-[var(--md-primary)]" aria-hidden="true" />
              Snapshot Versi &amp; Rollback ({versions.length})
            </h3>
            <p className="text-[11px] text-[var(--md-on-surface-variant)]">
              Snapshot otomatis tersimpan sebelum perubahan konfigurasi, import, atau workflow.
            </p>
          </div>

          <div className="max-h-80 overflow-y-auto space-y-2">
            {versions.length ? (
              versions.map((v, idx) => (
                <div
                  key={v.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-2.5"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-[var(--md-on-surface)]">
                      <span className="font-mono text-[var(--md-primary)]">v{versions.length - idx}</span> · {v.reason}
                    </p>
                    <p className="font-mono text-[11px] text-[var(--md-on-surface-variant)]">
                      {v.source} ({v.actor}) · {formatIndonesianDateTime(v.createdAtMs)}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={busy || loadingPreview}
                    onClick={() => void handleOpenPreview(v.id)}
                    className="shrink-0 rounded border border-[#FBBF24]/50 bg-[#FBBF24]/10 px-2.5 py-1 text-[11px] font-semibold text-[#92400E] dark:text-[#FBBF24] hover:bg-[#FBBF24]/20 cursor-pointer"
                  >
                    Pratinjau Rollback
                  </button>
                </div>
              ))
            ) : (
              <p className="text-[11px] text-[var(--md-on-surface-variant)]">
                Snapshot versi otomatis akan muncul setelah Anda menyimpan perubahan pengaturan grup atau workflow.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// 3. MULTI-ACCOUNT AUTOMATION MANAGER
// ─────────────────────────────────────────────────────────────────────────────
export const MultiAccountManagerPanel: React.FC<{
  busy: boolean;
  onBusyChange: (b: boolean) => void;
  onFeedback: (fb: { tone: 'ok' | 'err'; text: string }) => void;
  onSnapshotRefresh: () => Promise<void>;
  requestConfirm: (req: ConfirmRequestPayload) => void;
}> = ({ busy, onBusyChange, onFeedback, onSnapshotRefresh, requestConfirm }) => {
  const [overview, setOverview] = useState<MultiAccountAutomationSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedBotId, setSelectedBotId] = useState<string>('');
  const [isoPolicy, setIsoPolicy] = useState<ModerationIntelPolicy>('WARN');
  const [isoSimMode, setIsoSimMode] = useState(false);
  const [isoWelcome, setIsoWelcome] = useState(true);
  const [isoAntiLink, setIsoAntiLink] = useState(false);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await controlApiClient.getMultiAccountAutomationOverview();
      setOverview(data);
      if (!selectedBotId && data.accounts.length > 0) {
        setSelectedBotId(data.activeBotId || data.accounts[0].botId);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat ringkasan multi-akun.');
    } finally {
      setLoading(false);
    }
  }, [selectedBotId]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  useEffect(() => {
    if (!overview || !selectedBotId) return;
    const acc = overview.accounts.find((a) => a.botId === selectedBotId);
    if (acc?.effectivePolicy) {
      setIsoPolicy(acc.effectivePolicy.moderationIntelPolicy);
      setIsoSimMode(acc.effectivePolicy.moderationSimulationMode);
      setIsoWelcome(acc.effectivePolicy.welcomeEnabled);
      setIsoAntiLink(acc.effectivePolicy.antiLinkEnabled);
    }
  }, [overview, selectedBotId]);

  const statusBadgeStyle = (state: MultiAccountAutomationItem['normalizedState']) => {
    if (state === 'CONNECTED') return 'border-[#10B981]/50 bg-[#10B981]/10 text-[#065F46] dark:text-[#34D399]';
    if (state === 'ERROR') return 'border-[#FB7185]/50 bg-[#FB7185]/10 text-[#9F1239] dark:text-[#FB7185]';
    if (state === 'PAIRING' || state === 'CONNECTING' || state === 'RECOVERING') {
      return 'border-[#FBBF24]/50 bg-[#FBBF24]/10 text-[#92400E] dark:text-[#FBBF24]';
    }
    return 'border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] text-[var(--md-on-surface-variant)]';
  };

  return (
    <div className="space-y-4 text-xs">
      <div className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-[var(--md-on-surface)] flex items-center gap-1.5">
            <Layers className="h-4 w-4 text-[var(--md-primary)]" aria-hidden="true" />
            Manajer Otomasi Multi-Akun Terisolasi
          </h3>
          <p className="text-[11px] text-[var(--md-on-surface-variant)]">
            Setiap akun WhatsApp memiliki sesi, aturan moderasi, workflow, dan status grup terpisah. Tidak ada akun yang bercampur.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {overview && (
            <span className="font-mono text-[11px] text-[var(--md-on-surface-variant)]">
              Diperbarui: {formatIndonesianDateTime(overview.updatedAtMs)}
            </span>
          )}
          <button
            type="button"
            disabled={loading || busy}
            onClick={() => void loadOverview()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-3 py-1.5 font-semibold text-[var(--md-on-surface)] hover:border-[var(--md-primary)]/60 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            Muat Ulang Akun
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-[#FB7185]/45 bg-[#FB7185]/10 px-3.5 py-2.5 text-[#9F1239] dark:text-[#FB7185]">
          {error}
        </div>
      )}

      {overview && overview.accounts.length === 0 ? (
        <div className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-6 text-center text-[var(--md-on-surface-variant)]">
          Belum ada akun bot terdaftar pada tenant ini.
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {overview?.accounts.map((acc) => (
            <div
              key={acc.botId}
              className={`rounded-xl border p-4 space-y-3 ${
                acc.botId === selectedBotId
                  ? 'border-[var(--md-primary)]/65 bg-[var(--md-surface-container)]'
                  : 'border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)]'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-bold text-sm text-[var(--md-on-surface)] truncate">
                    {acc.label}{' '}
                    {acc.isDefault && (
                      <span className="ml-1 font-mono text-[11px] text-[var(--md-primary)]">[DEFAULT]</span>
                    )}
                    {acc.isActive && (
                      <span className="ml-1 font-mono text-[11px] text-[var(--md-primary)]">[AKTIF]</span>
                    )}
                  </p>
                  <p className="font-mono text-[11px] text-[var(--md-on-surface-variant)]">
                    ID: {acc.botId} · {acc.phoneMasked}
                  </p>
                </div>
                <span
                  className={`shrink-0 rounded border px-2 py-0.5 font-mono text-[11px] font-semibold ${statusBadgeStyle(
                    acc.normalizedState
                  )}`}
                >
                  {acc.normalizedState}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2 text-[11px] tabular-nums">
                <div className="rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-2">
                  <p className="text-[var(--md-on-surface-variant)]">Grup</p>
                  <p className="font-bold text-[var(--md-on-surface)]">
                    {acc.groupsCount !== null ? acc.groupsCount : 'Offline'}
                  </p>
                </div>
                <div className="rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-2">
                  <p className="text-[var(--md-on-surface-variant)]">Fitur / WF</p>
                  <p className="font-bold text-[var(--md-on-surface)]">
                    {acc.activeFeaturesCount}/{acc.totalRegistryFeatures} · {acc.activeWorkflowsCount} WF
                  </p>
                </div>
                <div className="rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-2">
                  <p className="text-[var(--md-on-surface-variant)]">Warn / Mod</p>
                  <p className="font-bold text-[#92400E] dark:text-[#FBBF24]">
                    {acc.warningsCount} / {acc.moderationTriggersCount}
                  </p>
                </div>
              </div>

              <p className="text-[11px] text-[var(--md-on-surface-variant)]">
                Scheduler: <span className="text-[var(--md-on-surface)]">{acc.schedulerEnabled ? 'AKTIF' : 'NONAKTIF'}</span> ·{' '}
                Enabled: <span className="text-[var(--md-on-surface)]">{acc.enabled ? 'Ya' : 'Tidak'}</span>
              </p>
              <p className="text-[11px] text-[var(--md-on-surface-variant)]">{acc.isolationScopeNote}</p>

              {acc.lastError && (
                <p className="rounded border border-[#FB7185]/40 bg-[#FB7185]/10 px-2.5 py-1.5 text-[11px] text-[#9F1239] dark:text-[#FB7185]">
                  Kendala terakhir: {acc.lastError}
                </p>
              )}

              <div className="flex flex-wrap gap-2 pt-1">
                {!acc.isDefault && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void (async () => {
                        onBusyChange(true);
                        try {
                          const res = await controlApiClient.setMultiAccountDefaultBot(acc.botId);
                          setOverview(res.overview);
                          onFeedback({ tone: 'ok', text: `Bot "${acc.label}" dijadikan akun default.` });
                        } catch (err) {
                          onFeedback({
                            tone: 'err',
                            text: err instanceof Error ? err.message : 'Gagal mengubah default bot.',
                          });
                        } finally {
                          onBusyChange(false);
                        }
                      })()
                    }
                    className="rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-1 text-[11px] font-semibold text-[var(--md-on-surface)] hover:border-[var(--md-primary)]/60 cursor-pointer"
                  >
                    Jadikan Default
                  </button>
                )}
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    if (acc.enabled) {
                      requestConfirm({
                        title: `Nonaktifkan Akun "${acc.label}"?`,
                        description:
                          'Menonaktifkan akun akan menghentikan koneksi & otomasi pada akun ini tanpa menghapus sesi QR/Pairing Code.',
                        confirmLabel: 'Ya, Nonaktifkan',
                        onRun: async () => {
                          const res = await controlApiClient.toggleMultiAccountBotEnabled(acc.botId, false);
                          setOverview(res.overview);
                          onFeedback({ tone: 'ok', text: `Akun "${acc.label}" dinonaktifkan.` });
                        },
                      });
                    } else {
                      void (async () => {
                        onBusyChange(true);
                        try {
                          const res = await controlApiClient.toggleMultiAccountBotEnabled(acc.botId, true);
                          setOverview(res.overview);
                          onFeedback({ tone: 'ok', text: `Akun "${acc.label}" diaktifkan.` });
                        } catch (err) {
                          onFeedback({
                            tone: 'err',
                            text: err instanceof Error ? err.message : 'Gagal mengaktifkan akun.',
                          });
                        } finally {
                          onBusyChange(false);
                        }
                      })();
                    }
                  }}
                  className={`rounded border px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                    acc.enabled
                      ? 'border-[#FBBF24]/45 bg-[#FBBF24]/10 text-[#92400E] dark:text-[#FBBF24]'
                      : 'border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/10 text-[var(--md-primary)]'
                  }`}
                >
                  {acc.enabled ? 'Nonaktifkan Akun' : 'Aktifkan Akun'}
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedBotId(acc.botId)}
                  className="rounded border border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/10 px-2.5 py-1 text-[11px] font-semibold text-[var(--md-on-surface)] hover:bg-[var(--md-primary-container)]/25 cursor-pointer"
                >
                  Atur Kebijakan Akun Ini
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Isolated Account Quick Config Panel */}
      {overview && overview.accounts.length > 0 && selectedBotId && (
        <div className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-4 space-y-3">
          <h4 className="text-xs font-bold text-[var(--md-on-surface)]">
            Konfigurasi Terisolasi Khusus Akun: <span className="font-mono text-[var(--md-primary)]">{selectedBotId}</span>
          </h4>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="space-y-1 text-[11px] text-[var(--md-on-surface-variant)]">
              Kebijakan Moderasi Cerdas
              <select
                value={isoPolicy}
                onChange={(e) => setIsoPolicy(e.target.value as ModerationIntelPolicy)}
                className="w-full rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-1.5 text-[var(--md-on-surface)]"
              >
                <option value="OBSERVE_ONLY">OBSERVE_ONLY (Simulasi Aman)</option>
                <option value="WARN">WARN (Catat Peringatan)</option>
                <option value="DELETE">DELETE (Hapus Pesan)</option>
                <option value="ESCALATE">ESCALATE (Warn + Auto-Kick Ambang)</option>
              </select>
            </label>
            <label className="flex items-center justify-between rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-3 py-2 text-[var(--md-on-surface)]">
              <span>Mode Simulasi Moderasi</span>
              <input
                type="checkbox"
                checked={isoSimMode}
                onChange={(e) => setIsoSimMode(e.target.checked)}
                className="accent-[var(--md-primary)]"
              />
            </label>
            <label className="flex items-center justify-between rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-3 py-2 text-[var(--md-on-surface)]">
              <span>Sambutan Welcome</span>
              <input
                type="checkbox"
                checked={isoWelcome}
                onChange={(e) => setIsoWelcome(e.target.checked)}
                className="accent-[var(--md-primary)]"
              />
            </label>
            <label className="flex items-center justify-between rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-3 py-2 text-[var(--md-on-surface)]">
              <span>AntiLink Otomatis</span>
              <input
                type="checkbox"
                checked={isoAntiLink}
                onChange={(e) => setIsoAntiLink(e.target.checked)}
                className="accent-[var(--md-primary)]"
              />
            </label>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              void (async () => {
                onBusyChange(true);
                try {
                  const res = await controlApiClient.updateMultiAccountGroupConfig(selectedBotId, {
                    moderationIntelPolicy: isoPolicy,
                    moderationSimulationMode: isoSimMode,
                    welcomeEnabled: isoWelcome,
                    antiLinkEnabled: isoAntiLink,
                  });
                  setOverview(res.overview);
                  await onSnapshotRefresh();
                  onFeedback({
                    tone: 'ok',
                    text: `Kebijakan terisolasi akun "${selectedBotId}" diperbarui tanpa memengaruhi akun lain.`,
                  });
                } catch (err) {
                  onFeedback({
                    tone: 'err',
                    text: err instanceof Error ? err.message : 'Gagal menyimpan kebijakan akun.',
                  });
                } finally {
                  onBusyChange(false);
                }
              })()
            }
            className="rounded-lg bg-[var(--md-primary-container)] px-3.5 py-2 font-semibold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-45 cursor-pointer"
          >
            Simpan Kebijakan Terisolasi
          </button>
        </div>
      )}
    </div>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// 4. RELIABILITY & CAPABILITY CENTER
// ─────────────────────────────────────────────────────────────────────────────
export const ReliabilityCapabilityPanel: React.FC<{
  busy: boolean;
}> = ({ busy }) => {
  const [report, setReport] = useState<SystemReliabilityReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [capSearch, setCapSearch] = useState('');
  const [capLevelFilter, setCapLevelFilter] = useState<string>('ALL');

  const loadReport = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await controlApiClient.getGroupReliabilityReport();
      setReport(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat laporan keandalan sistem.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadReport();
  }, [loadReport]);

  const filteredCaps = useMemo(() => {
    if (!report) return [];
    const q = capSearch.trim().toLowerCase();
    return report.capabilities.filter((c) => {
      if (capLevelFilter !== 'ALL') {
        if (capLevelFilter === 'ACTIVE' && !c.configuredEnabled) return false;
        if (capLevelFilter === 'DISABLED' && c.configuredEnabled) return false;
        if (
          capLevelFilter !== 'ACTIVE' &&
          capLevelFilter !== 'DISABLED' &&
          c.level !== capLevelFilter
        ) {
          return false;
        }
      }
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.featureId.toLowerCase().includes(q) ||
        c.statusSummary.toLowerCase().includes(q)
      );
    });
  }, [report, capSearch, capLevelFilter]);

  return (
    <div className="space-y-4 text-xs">
      <div className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-[var(--md-on-surface)] flex items-center gap-1.5">
            <ShieldCheck className="h-4 w-4 text-[var(--md-primary)]" aria-hidden="true" />
            Pusat Keandalan Runtime &amp; Kapabilitas 34 Fitur
          </h3>
          <p className="text-[11px] text-[var(--md-on-surface-variant)]">
            Evaluasi langsung terhadap socket Baileys aktif, izin admin grup, dan kesiapan penyimpanan lokal.
          </p>
        </div>
        <button
          type="button"
          disabled={loading || busy}
          onClick={() => void loadReport()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-3 py-1.5 font-semibold text-[var(--md-on-surface)] hover:border-[var(--md-primary)]/60 cursor-pointer"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
          Evaluasi Ulang
        </button>
      </div>

      {error && (
        <div className="rounded-lg border border-[#FB7185]/45 bg-[#FB7185]/10 px-3.5 py-2.5 text-[#9F1239] dark:text-[#FB7185]">
          {error}
        </div>
      )}

      {report && (
        <>
          {/* Runtime & Storage Telemetry */}
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-4 space-y-2.5">
              <h4 className="font-bold text-[var(--md-on-surface)] flex items-center gap-1.5">
                <Server className="h-4 w-4 text-[var(--md-primary)]" aria-hidden="true" />
                Kesehatan Runtime &amp; Antrean ({report.botLabel})
              </h4>
              <div className="grid grid-cols-2 gap-2 tabular-nums">
                <div className="rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-2.5">
                  <p className="text-[var(--md-on-surface-variant)]">Lifecycle / Koneksi</p>
                  <p className="font-mono font-bold text-[var(--md-on-surface)]">
                    {report.runtime.lifecycleState} · {report.runtime.connectionState}
                  </p>
                </div>
                <div className="rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-2.5">
                  <p className="text-[var(--md-on-surface-variant)]">Reconnect / Backoff</p>
                  <p className="font-mono font-bold text-[var(--md-on-surface)]">
                    {report.runtime.reconnectAttempts}x · {report.runtime.backoffDelayMs} ms
                  </p>
                </div>
                <div className="rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-2.5">
                  <p className="text-[var(--md-on-surface-variant)]">Memori Node / Versi</p>
                  <p className="font-mono font-bold text-[var(--md-on-surface)]">
                    {report.runtime.memoryRssMb} MB ({report.runtime.nodeVersion})
                  </p>
                </div>
                <div className="rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-2.5">
                  <p className="text-[var(--md-on-surface-variant)]">Antrean Aktif</p>
                  <p className="font-mono font-bold text-[var(--md-on-surface)]">
                    S:{report.runtime.queuePending.story} M:{report.runtime.queuePending.media} BG:
                    {report.runtime.queuePending.background} AI:{report.runtime.queuePending.ai}
                  </p>
                </div>
              </div>
              <p className="font-mono text-[11px] text-[var(--md-on-surface-variant)]">
                Heartbeat terakhir: {formatIndonesianDateTime(report.runtime.lastHeartbeatAtMs)}
              </p>
            </div>

            <div className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-4 space-y-2.5">
              <h4 className="font-bold text-[var(--md-on-surface)] flex items-center gap-1.5">
                <Database className="h-4 w-4 text-[var(--md-primary)]" aria-hidden="true" />
                Kesiapan Storage &amp; Sesi Lokal
              </h4>
              <div className="grid grid-cols-2 gap-2 tabular-nums">
                <div className="rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-2.5">
                  <p className="text-[var(--md-on-surface-variant)]">Direktori Sesi WA</p>
                  <p className="font-bold text-[var(--md-on-surface)]">
                    {report.storage.sessionDirPresent
                      ? `Tersedia (${report.storage.sessionFilesCount} file)`
                      : 'Belum dibuat'}
                  </p>
                </div>
                <div className="rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-2.5">
                  <p className="text-[var(--md-on-surface-variant)]">Snapshot Rollback</p>
                  <p className="font-bold text-[var(--md-on-surface)]">{report.storage.versionsCount} versi</p>
                </div>
                <div className="rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-2.5">
                  <p className="text-[var(--md-on-surface-variant)]">Audit &amp; Workflow Store</p>
                  <p className="font-bold text-[var(--md-primary)]">
                    {report.storage.auditFileReady && report.storage.workflowsFileReady
                      ? 'Terinisialisasi'
                      : 'Siap Menulis'}
                  </p>
                </div>
                <div className="rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-2.5">
                  <p className="text-[var(--md-on-surface-variant)]">Scheduler Tahan Restart</p>
                  <p className="font-bold text-[var(--md-on-surface)]">
                    {report.storage.schedulerStatePersisted ? 'Persisted' : 'Siaga'}
                  </p>
                </div>
              </div>
              <p className="font-mono text-[11px] text-[var(--md-on-surface-variant)]">
                Evaluasi keandalan: {formatIndonesianDateTime(report.evaluatedAtMs)}
              </p>
            </div>
          </div>

          {/* Diagnostics & Honest Disclaimers */}
          {report.diagnostics.length > 0 && (
            <div className="rounded-xl border border-[#FBBF24]/45 bg-[var(--md-surface-container)] p-4 space-y-2">
              <h4 className="font-bold text-[#92400E] dark:text-[#FBBF24] flex items-center gap-1.5">
                <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                Diagnostik &amp; Rekomendasi Nyata ({report.diagnostics.length})
              </h4>
              <div className="space-y-2">
                {report.diagnostics.map((d) => (
                  <div
                    key={d.id}
                    className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-2.5 space-y-0.5"
                  >
                    <p className="font-semibold text-[var(--md-on-surface)]">
                      <span
                        className={`font-mono text-[11px] mr-1.5 ${
                          d.severity === 'ERROR'
                            ? 'text-[#9F1239] dark:text-[#FB7185]'
                            : d.severity === 'WARN'
                              ? 'text-[#92400E] dark:text-[#FBBF24]'
                              : 'text-[var(--md-primary)]'
                        }`}
                      >
                        [{d.severity}]
                      </span>
                      {d.title}
                    </p>
                    <p className="text-[11px] text-[var(--md-on-surface-variant)]">{d.detail}</p>
                    <p className="text-[11px] text-[var(--md-primary)]">Saran: {d.recommendation}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 34-Feature Capability Matrix */}
          <div className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="font-bold text-[var(--md-on-surface)]">
                  Status Kapabilitas 34 Fitur Registry
                </h4>
                <p className="text-[11px] text-[var(--md-on-surface-variant)]">
                  Total: {report.summaryCounts.totalFeatures} · Socket Didukung: {report.summaryCounts.socketSupported} · Aktif Konfigurasi:{' '}
                  {report.summaryCounts.configuredActive} · Siap Izin Admin Grup: {report.summaryCounts.permissionGrantedInAnyGroup}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-[var(--md-on-surface-variant)]"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={capSearch}
                    onChange={(e) => setCapSearch(e.target.value)}
                    placeholder="Cari fitur..."
                    className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] pl-8 pr-3 py-1 text-[var(--md-on-surface)]"
                  />
                </div>
                <select
                  value={capLevelFilter}
                  onChange={(e) => setCapLevelFilter(e.target.value)}
                  className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2.5 py-1 text-[var(--md-on-surface)]"
                >
                  <option value="ALL">Semua Level ({report.capabilities.length})</option>
                  <option value="ACTIVE">Konfigurasi: Aktif</option>
                  <option value="DISABLED">Konfigurasi: Nonaktif</option>
                  <option value="PERMISSION_GRANTED">Level: PERMISSION_GRANTED</option>
                  <option value="CONFIGURED">Level: CONFIGURED</option>
                  <option value="AVAILABLE">Level: AVAILABLE</option>
                  <option value="SUPPORTED">Level: SUPPORTED</option>
                </select>
              </div>
            </div>

            <div className="grid gap-2 sm:grid-cols-2 max-h-80 overflow-y-auto pr-1">
              {filteredCaps.map((cap) => (
                <div
                  key={cap.featureId}
                  className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-2.5 space-y-1"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-semibold text-[var(--md-on-surface)] truncate">{cap.name}</p>
                      <p className="font-mono text-[11px] text-[var(--md-on-surface-variant)]">{cap.featureId}</p>
                    </div>
                    <span
                      className={`shrink-0 rounded border px-1.5 py-0.5 font-mono text-[11px] font-semibold ${
                        cap.level === 'PERMISSION_GRANTED'
                          ? 'border-[var(--md-primary)]/50 text-[var(--md-primary)]'
                          : cap.level === 'CONFIGURED'
                            ? 'border-[#FBBF24]/50 text-[#92400E] dark:text-[#FBBF24]'
                            : 'border-black/[0.08] dark:border-white/[0.08] text-[var(--md-on-surface-variant)]'
                      }`}
                    >
                      {cap.level}
                    </span>
                  </div>
                  <p className="text-[11px] text-[var(--md-on-surface-variant)]">{cap.statusSummary}</p>
                  <p className="font-mono text-[11px] text-[var(--md-primary)]">
                    {cap.configuredEnabled ? 'Enabled' : 'Disabled'} · {cap.botAdminReadySummary}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-4 space-y-1.5">
            <h4 className="font-bold text-[var(--md-on-surface)] flex items-center gap-1.5">
              <Smartphone className="h-4 w-4 text-[var(--md-primary)]" aria-hidden="true" />
              Batasan Jujur &amp; Perangkat Fisik Android
            </h4>
            {report.honestDisclaimers.map((line, i) => (
              <p key={i} className="text-[11px] text-[var(--md-on-surface-variant)]">
                · {line}
              </p>
            ))}
          </div>
        </>
      )}
    </div>
  );
};

export { Activity, CheckCircle2, GitBranch };
