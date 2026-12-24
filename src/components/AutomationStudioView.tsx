import React, { useCallback, useEffect, useState } from 'react';
import type {
  AiWorkflowDraftPreview,
  AutomationAction,
  AutomationCondition,
  AutomationConditionLogic,
  AutomationSnapshot,
  AutomationTriggerType,
  AutomationWorkflow,
  AutomationWorkflowBranch,
  BotLanguage,
} from '../core/autoReadStoryTypes';
import { controlApiClient } from '../core/controlApiClient';
import { formatIndonesianTimeOnly } from '../core/timeFormat';
import { SmartResponderPanel } from './SmartResponderPanel';
import { ConfirmActionModal } from './ConfirmActionModal';
import {
  ArrowDown,
  ArrowRight,
  CheckCircle2,
  Copy,
  Download,
  FlaskConical,
  GitBranch,
  Plus,
  ShieldAlert,
  Sparkles,
  Trash2,
  Upload,
  Workflow,
  XCircle,
} from 'lucide-react';

interface AutomationStudioViewProps {
  language: BotLanguage;
  isMock: boolean;
}

const TRIGGER_TYPES: AutomationTriggerType[] = [
  'INCOMING_MESSAGE',
  'PRIORITY_CONTACT',
  'STORY_DETECTED',
  'MEDIA_RECEIVED',
  'KEYWORD_MATCH',
  'MESSAGE_DELETED',
  'MESSAGE_EDITED',
  'GROUP_EVENT',
  'SCHEDULE_TICK',
  'OUTGOING_MESSAGE',
  'PLUGIN_EVENT',
  'BUSINESS_LOW_STOCK',
  'BUSINESS_ORDER_CREATED',
  'BUSINESS_PAYMENT_PAID',
];

const CONDITION_FIELDS: AutomationCondition['field'][] = [
  'keyword',
  'sender',
  'messageType',
  'isPriority',
  'groupJid',
  'timeWindow',
  'pluginActive',
];

const CONDITION_OPERATORS: AutomationCondition['operator'][] = [
  'contains',
  'equals',
  'matches',
  'inRange',
  'isTrue',
];

const ACTION_TYPES: AutomationAction['type'][] = [
  'SEND_MESSAGE',
  'FORWARD_MESSAGE',
  'CREATE_NOTIFICATION',
  'CALL_WEBHOOK',
  'DELAY',
  'DOWNLOAD_MEDIA',
  'SAVE_MEDIA',
  'RUN_PLUGIN',
  'RUN_AUTO_RESPONDER',
  'CREATE_FILE',
];

export const AutomationStudioView: React.FC<AutomationStudioViewProps> = ({ language, isMock }) => {
  const [snapshot, setSnapshot] = useState<AutomationSnapshot | null>(null);
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [enabled, setEnabled] = useState(true);
  const [trigger, setTrigger] = useState<AutomationTriggerType>('INCOMING_MESSAGE');
  const [conditionLogic, setConditionLogic] = useState<AutomationConditionLogic>('ALL');
  const [conditions, setConditions] = useState<AutomationCondition[]>([
    { field: 'keyword', operator: 'contains', value: 'urgent' },
  ]);
  const [actions, setActions] = useState<AutomationAction[]>([
    {
      type: 'CREATE_NOTIFICATION',
      template: 'Workflow dipicu oleh {pengirim}: {pesan}',
    },
  ]);
  const [branches, setBranches] = useState<AutomationWorkflowBranch[]>([]);
  const [elseActions, setElseActions] = useState<AutomationAction[]>([]);
  const [priority, setPriority] = useState<number>(10);
  const [maxRetries, setMaxRetries] = useState<number>(0);
  const [retryDelayMs, setRetryDelayMs] = useState<number>(500);
  const [timeoutMs, setTimeoutMs] = useState<number>(12000);
  const [scheduleIntervalMinutes, setScheduleIntervalMinutes] = useState<number>(15);

  const [sampleSender, setSampleSender] = useState('6281234567890');
  const [sampleName, setSampleName] = useState('Kontak Uji');
  const [sampleText, setSampleText] = useState('Halo, ini pesan urgent untuk cek workflow');
  const [samplePriority, setSamplePriority] = useState(false);
  const [dryRunResult, setDryRunResult] = useState<{
    workflowName: string;
    matched: boolean;
    branchTaken?: string;
    actionPreviews: string[];
  } | null>(null);

  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);
  const [pendingDeleteWf, setPendingDeleteWf] = useState<{ id: string; name: string } | null>(null);

  // AI Workflow Draft Generator state
  const [aiDraftPrompt, setAiDraftPrompt] = useState('');
  const [aiDraftState, setAiDraftState] = useState<{
    configured: boolean;
    provider: string;
    model: string;
    preview: AiWorkflowDraftPreview;
  } | null>(null);
  const [aiDraftApproved, setAiDraftApproved] = useState(false);

  const loadSnapshot = useCallback(async () => {
    if (isMock) return;
    try {
      setSnapshot(await controlApiClient.getWorkflowsSnapshot());
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memuat Automation Studio.');
    }
  }, [isMock]);

  useEffect(() => {
    void loadSnapshot();
  }, [loadSnapshot]);

  const resetForm = () => {
    setEditingId(undefined);
    setName('');
    setDescription('');
    setEnabled(true);
    setTrigger('INCOMING_MESSAGE');
    setConditionLogic('ALL');
    setConditions([{ field: 'keyword', operator: 'contains', value: 'urgent' }]);
    setActions([{ type: 'CREATE_NOTIFICATION', template: 'Pesan dari {pengirim}: {pesan}' }]);
    setBranches([]);
    setElseActions([]);
    setPriority(10);
    setMaxRetries(0);
    setRetryDelayMs(500);
    setTimeoutMs(12000);
    setScheduleIntervalMinutes(15);
  };

  const applyPreset = (preset: 'priority-forward' | 'keyword-reply' | 'story-alert' | 'branch-router') => {
    setEditingId(undefined);
    if (preset === 'priority-forward') {
      setName('Prioritas -> Teruskan Otomatis');
      setDescription('Teruskan pesan prioritas berisi kata penting ke owner.');
      setTrigger('PRIORITY_CONTACT');
      setConditionLogic('ALL');
      setConditions([{ field: 'isPriority', operator: 'isTrue', value: 'true' }]);
      setActions([{ type: 'FORWARD_MESSAGE', template: 'Prioritas {pengirim} ({jam}): {pesan}' }]);
      setBranches([]);
      setElseActions([]);
      setPriority(25);
    } else if (preset === 'keyword-reply') {
      setName('Balas Otomatis Kata Kunci Harga');
      setDescription('Balas chat masuk yang mengandung kata harga.');
      setTrigger('INCOMING_MESSAGE');
      setConditionLogic('ALL');
      setConditions([{ field: 'keyword', operator: 'contains', value: 'harga' }]);
      setActions([
        { type: 'SEND_MESSAGE', template: 'Halo {pengirim}, daftar layanan tersedia jam {jam}.' },
      ]);
      setBranches([]);
      setElseActions([]);
      setPriority(15);
    } else if (preset === 'branch-router') {
      setName('Routing Multi-Cabang (IF / ELSE IF / ELSE)');
      setDescription('Arahkan pesan urgent ke owner, order ke katalog, selain itu catat log.');
      setTrigger('INCOMING_MESSAGE');
      setConditionLogic('ANY');
      setConditions([{ field: 'keyword', operator: 'contains', value: 'urgent' }]);
      setActions([{ type: 'FORWARD_MESSAGE', template: '[URGENT] {pengirim}: {pesan}' }]);
      setBranches([
        {
          id: 'branch_order',
          label: 'Order / Harga',
          conditionLogic: 'ANY',
          conditions: [{ field: 'keyword', operator: 'contains', value: 'order' }],
          actions: [{ type: 'RUN_AUTO_RESPONDER', template: 'Cek smart responder' }],
        },
      ]);
      setElseActions([
        { type: 'CREATE_NOTIFICATION', template: 'Pesan reguler dari {pengirim}: {pesan}' },
      ]);
      setPriority(30);
    } else {
      setName('Story Terdeteksi -> Notifikasi');
      setDescription('Catat notifikasi saat kontak mengunggah status baru.');
      setTrigger('STORY_DETECTED');
      setConditionLogic('ALL');
      setConditions([]);
      setActions([{ type: 'CREATE_NOTIFICATION', template: 'Story baru dari {pengirim}: {pesan}' }]);
      setBranches([]);
      setElseActions([]);
      setPriority(10);
    }
  };

  const loadIntoEditor = (wf: AutomationWorkflow) => {
    setEditingId(wf.id);
    setName(wf.name);
    setDescription(wf.description);
    setEnabled(wf.enabled);
    setTrigger(wf.trigger);
    setConditionLogic(wf.conditionLogic === 'ANY' ? 'ANY' : 'ALL');
    setConditions(wf.conditions.map((c) => ({ ...c })));
    setActions(wf.actions.map((a) => ({ ...a })));
    setBranches(
      (wf.branches ?? []).map((b) => ({
        ...b,
        conditions: b.conditions.map((c) => ({ ...c })),
        actions: b.actions.map((a) => ({ ...a })),
      }))
    );
    setElseActions((wf.elseActions ?? []).map((a) => ({ ...a })));
    setPriority(wf.priority ?? 10);
    setMaxRetries(wf.maxRetries ?? 0);
    setRetryDelayMs(wf.retryDelayMs ?? 500);
    setTimeoutMs(wf.timeoutMs ?? 12000);
    setScheduleIntervalMinutes(wf.scheduleIntervalMinutes ?? 15);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const next = await controlApiClient.saveWorkflow({
        id: editingId,
        name: name.trim(),
        description: description.trim(),
        enabled,
        trigger,
        conditionLogic,
        conditions,
        actions,
        branches,
        elseActions,
        priority,
        maxRetries,
        retryDelayMs,
        timeoutMs,
        scheduleIntervalMinutes: trigger === 'SCHEDULE_TICK' ? scheduleIntervalMinutes : undefined,
      });
      setSnapshot(next);
      setNoticeMsg(`Workflow "${name.trim()}" tersimpan.`);
      resetForm();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan workflow.');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleEnabled = async (wf: AutomationWorkflow) => {
    setBusy(true);
    setErrorMsg(null);
    try {
      const next = await controlApiClient.saveWorkflow({
        id: wf.id,
        name: wf.name,
        description: wf.description,
        enabled: !wf.enabled,
        trigger: wf.trigger,
        conditionLogic: wf.conditionLogic,
        conditions: wf.conditions,
        actions: wf.actions,
        branches: wf.branches,
        elseActions: wf.elseActions,
        priority: wf.priority,
        maxRetries: wf.maxRetries,
        retryDelayMs: wf.retryDelayMs,
        timeoutMs: wf.timeoutMs,
        scheduleIntervalMinutes: wf.scheduleIntervalMinutes,
      });
      setSnapshot(next);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengubah status workflow.');
    } finally {
      setBusy(false);
    }
  };

  const handleDuplicate = async (id: string) => {
    setBusy(true);
    try {
      setSnapshot(await controlApiClient.duplicateWorkflow(id));
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (id: string) => {
    setBusy(true);
    try {
      setSnapshot(await controlApiClient.deleteWorkflow(id));
      if (editingId === id) resetForm();
    } finally {
      setBusy(false);
    }
  };

  const handleDryRun = async (wf: AutomationWorkflow) => {
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await controlApiClient.testWorkflowDryRun(wf.id, {
        senderDigits: sampleSender,
        senderName: sampleName,
        messageText: sampleText,
        isPriority: samplePriority,
      });
      setDryRunResult({ workflowName: wf.name, ...res });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal dry-run workflow.');
    } finally {
      setBusy(false);
    }
  };

  const handleExportWorkflows = async () => {
    setBusy(true);
    setErrorMsg(null);
    try {
      const exported = await controlApiClient.exportWorkflows();
      const blob = new Blob([JSON.stringify(exported, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `cuyara-workflows-${Date.now()}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setNoticeMsg(`Berhasil mengekspor ${exported.workflows.length} workflow ke JSON.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengekspor workflow.');
    } finally {
      setBusy(false);
    }
  };

  const handleImportFile = async (file: File) => {
    setBusy(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const parsed = JSON.parse(await file.text()) as unknown;
      const res = await controlApiClient.importWorkflows(parsed, 'MERGE');
      setSnapshot(res.snapshot);
      setNoticeMsg(`Berhasil mengimpor ${res.importedCount} workflow (MERGE).`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengimpor JSON workflow.');
    } finally {
      setBusy(false);
    }
  };

  const handleGenerateAiDraft = async () => {
    const clean = aiDraftPrompt.trim();
    if (!clean) {
      setErrorMsg('Tuliskan deskripsi workflow terlebih dahulu.');
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    setAiDraftApproved(false);
    try {
      const res = await controlApiClient.generateAiWorkflowDraft({
        promptText: clean,
        language,
      });
      setAiDraftState(res);
      if (!res.configured) {
        setErrorMsg('AI provider belum dikonfigurasi/diaktifkan di menu QR/PDF/AI Tools.');
      } else {
        setNoticeMsg(`Draf AI "${res.preview.workflow.name}" siap ditinjau sebelum diterapkan.`);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal membuat draf workflow AI.');
    } finally {
      setBusy(false);
    }
  };

  const handleApplyAiDraftToEditor = () => {
    if (!aiDraftState) return;
    if (aiDraftState.preview.requiresApproval && !aiDraftApproved) {
      setErrorMsg('Centang persetujuan peninjauan draf AI terlebih dahulu.');
      return;
    }
    const wf = aiDraftState.preview.workflow;
    setEditingId(undefined);
    setName(wf.name);
    setDescription(wf.description ?? '');
    setEnabled(false); // Safe default until operator saves & enables
    setTrigger(wf.trigger);
    setConditionLogic(wf.conditionLogic ?? 'ALL');
    setConditions(wf.conditions.length > 0 ? wf.conditions : []);
    setActions(wf.actions.length > 0 ? wf.actions : []);
    setBranches(wf.branches ?? []);
    setElseActions(wf.elseActions ?? []);
    setPriority(wf.priority ?? 50);
    setMaxRetries(wf.maxRetries ?? 0);
    setRetryDelayMs(wf.retryDelayMs ?? 500);
    setTimeoutMs(wf.timeoutMs ?? 8000);
    setScheduleIntervalMinutes(wf.scheduleIntervalMinutes ?? 15);
    setAiDraftState(null);
    setAiDraftApproved(false);
    setNoticeMsg(`Draf AI "${wf.name}" dimuat ke editor (status awal Nonaktif sampai Anda klik Simpan).`);
  };

  if (isMock) {
    return (
      <section className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-6">
        <h2 className="font-display text-lg font-bold text-[var(--md-on-surface)]">Automation Studio</h2>
        <p className="mt-2 text-sm text-[var(--md-on-surface-variant)]">
          {language === 'id'
            ? 'Automation Studio memerlukan backend Node.js aktif untuk mengeksekusi trigger dan menyimpan workflows.json.'
            : 'Automation Studio requires the active Node.js backend to run triggers and persist workflows.json.'}
        </p>
      </section>
    );
  }

  return (
    <div className="space-y-6">
      {/* Smart Auto-Reply, AFK & Jam Operasional */}
      <SmartResponderPanel isMock={isMock} />

      {/* Header + Presets + Import/Export */}
      <section className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-black/[0.08] dark:border-white/[0.08] pb-4">
          <div>
            <div className="flex items-center gap-2">
              <Workflow className="h-5 w-5 text-[var(--md-primary)]" />
              <h2 className="font-display text-xl font-extrabold text-[var(--md-on-surface)]">
                CUYARA Visual Automation Studio
              </h2>
            </div>
            <p className="mt-1 text-xs text-[var(--md-on-surface-variant)]">
              {language === 'id'
                ? 'Susun alur Trigger -> IF / ELSE-IF / ELSE -> Action dengan prioritas, retry, timeout, scheduler, dan import/export JSON.'
                : 'Build executable Trigger -> IF / ELSE-IF / ELSE -> Action graphs with priority, retries, timeout, scheduler, and JSON import/export.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {snapshot?.queueSummary && (
              <div className="rounded-lg border border-[var(--md-primary)]/35 bg-[var(--md-primary-container)]/10 px-2.5 py-1.5 font-mono text-[11px] text-[var(--md-primary)] tabular-nums">
                Queue: {snapshot.queueSummary.running} run · {snapshot.queueSummary.completed} ok ·{' '}
                {snapshot.queueSummary.failed} fail
              </div>
            )}
            <div className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--md-primary)]/35 bg-[var(--md-primary-container)]/10 px-3 py-1.5 font-mono text-[11px] text-[var(--md-primary)]">
              <ShieldAlert className="h-3.5 w-3.5" />
              <span>Anti-Loop Guard: Max Depth 3</span>
            </div>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-[var(--md-on-surface-variant)]">
              {language === 'id' ? 'Template Cepat:' : 'Quick Templates:'}
            </span>
            <button
              type="button"
              onClick={() => applyPreset('priority-forward')}
              className="rounded-md border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-1 text-xs text-[var(--md-on-surface)] hover:border-[var(--md-primary)]/60"
            >
              + Priority Forward
            </button>
            <button
              type="button"
              onClick={() => applyPreset('keyword-reply')}
              className="rounded-md border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-1 text-xs text-[var(--md-on-surface)] hover:border-[var(--md-primary)]/60"
            >
              + Keyword Reply
            </button>
            <button
              type="button"
              onClick={() => applyPreset('branch-router')}
              className="rounded-md border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-1 text-xs text-[var(--md-primary)] hover:border-[var(--md-primary)]/60"
            >
              + Multi-Branch IF/ELSE
            </button>
            <button
              type="button"
              onClick={() => applyPreset('story-alert')}
              className="rounded-md border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-1 text-xs text-[var(--md-on-surface)] hover:border-[var(--md-primary)]/60"
            >
              + Story Notification
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleExportWorkflows()}
              className="inline-flex items-center gap-1 rounded-md border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-1 text-xs text-[var(--md-primary)] hover:border-[var(--md-primary)]/60"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export JSON</span>
            </button>
            <label className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-1 text-xs text-[var(--md-primary)] hover:border-[var(--md-primary)]/60">
              <Upload className="h-3.5 w-3.5" />
              <span>Import JSON</span>
              <input
                type="file"
                accept="application/json,.json"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handleImportFile(f);
                  e.target.value = '';
                }}
              />
            </label>
          </div>
        </div>

        {/* AI Workflow Draft Generator */}
        <div className="mt-4 rounded-xl border border-[var(--md-primary)]/30 bg-[var(--md-surface-dim)] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[var(--md-primary)]" />
              <span className="text-xs font-semibold text-[var(--md-on-surface)]">
                AI Workflow Draft Generator (Pratinjau & Gerbang Persetujuan)
              </span>
            </div>
            <span className="font-mono text-[11px] text-[var(--md-on-surface-variant)]">
              Tidak langsung aktif tanpa review Anda
            </span>
          </div>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={aiDraftPrompt}
              onChange={(e) => setAiDraftPrompt(e.target.value)}
              placeholder='Contoh: Jika ada pesan mengandung "urgent" atau "invoice" dari kontak prioritas, kirim notifikasi ke owner & teruskan pesan'
              className="flex-1 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-3 py-2 text-xs text-[var(--md-on-surface)]"
            />
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleGenerateAiDraft()}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[var(--md-primary)]/50 bg-[var(--md-primary-container)]/15 px-3.5 py-2 text-xs font-semibold text-[var(--md-primary)] hover:bg-[var(--md-primary-container)]/25 disabled:opacity-45"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Buat Draf AI</span>
            </button>
          </div>
          {aiDraftState && (
            <div className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-3 text-xs space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-[var(--md-on-surface)]">
                  {aiDraftState.preview.workflow.name} ·{' '}
                  <span className="font-mono text-[var(--md-primary)]">
                    {aiDraftState.preview.workflow.trigger}
                  </span>
                </span>
                <span
                  className={`rounded px-2 py-0.5 font-mono text-[11px] font-semibold ${
                    aiDraftState.preview.validationOk
                      ? 'bg-[var(--md-primary-container)]/15 text-[var(--md-primary)]'
                      : 'bg-[#F59E0B]/15 text-[#92400E] dark:text-[#FBBF24]'
                  }`}
                >
                  {aiDraftState.preview.validationOk ? 'VALIDATED JSON' : 'PERLU KOREKSI'}
                </span>
              </div>
              <p className="text-[11px] text-[var(--md-on-surface-variant)]">{aiDraftState.preview.summary}</p>
              {aiDraftState.preview.validationErrors.length > 0 && (
                <p className="text-[11px] text-[#9F1239] dark:text-[#FB7185]">
                  Error: {aiDraftState.preview.validationErrors.join(' · ')}
                </p>
              )}
              {aiDraftState.preview.warnings.length > 0 && (
                <p className="text-[11px] text-[#92400E] dark:text-[#FBBF24]">
                  Peringatan: {aiDraftState.preview.warnings.join(' · ')}
                </p>
              )}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <label className="flex items-center gap-2 text-[11px] text-[var(--md-on-surface)]">
                  <input
                    type="checkbox"
                    checked={aiDraftApproved}
                    onChange={(e) => setAiDraftApproved(e.target.checked)}
                    className="accent-[var(--md-primary)]"
                  />
                  <span>Saya telah meninjau trigger, kondisi, dan aksi (termasuk aksi berisiko)</span>
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setAiDraftState(null);
                      setAiDraftApproved(false);
                    }}
                    className="rounded border border-black/[0.08] dark:border-white/[0.08] px-2.5 py-1 text-[11px] text-[var(--md-on-surface-variant)]"
                  >
                    Tutup
                  </button>
                  <button
                    type="button"
                    disabled={!aiDraftApproved}
                    onClick={handleApplyAiDraftToEditor}
                    className="rounded bg-[var(--md-primary-container)] px-3 py-1 text-[11px] font-semibold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-45"
                  >
                    Muat ke Editor Visual
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Live Visual Flow Canvas Preview */}
        <div className="mt-4 rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-4 space-y-3">
          <div className="flex items-center justify-between text-[11px] font-mono text-[var(--md-on-surface-variant)]">
            <span>VISUAL WORKFLOW GRAPH PREVIEW</span>
            <span>
              Priority #{priority} · Retries {maxRetries} · Timeout {(timeoutMs / 1000).toFixed(1)}s
            </span>
          </div>
          <div className="flex flex-col lg:flex-row lg:items-center gap-3 overflow-x-auto pb-1">
            <div className="shrink-0 rounded-lg border border-[var(--md-primary)]/50 bg-[var(--md-surface-container)] px-3 py-2 text-xs">
              <p className="font-mono text-[11px] text-[var(--md-primary)]">TRIGGER</p>
              <p className="font-semibold text-[var(--md-on-surface)]">{trigger}</p>
              {trigger === 'SCHEDULE_TICK' && (
                <p className="font-mono text-[11px] text-[var(--md-on-surface-variant)]">
                  Setiap {scheduleIntervalMinutes} menit
                </p>
              )}
            </div>
            <ArrowRight className="hidden lg:block h-4 w-4 text-[var(--md-on-surface-muted)] shrink-0" />
            <ArrowDown className="lg:hidden h-4 w-4 text-[var(--md-on-surface-muted)]" />

            <div className="shrink-0 rounded-lg border border-[#F59E0B]/45 bg-[var(--md-surface-container)] px-3 py-2 text-xs">
              <p className="font-mono text-[11px] text-[#92400E] dark:text-[#FBBF24]">
                IF ({conditionLogic === 'ANY' ? 'MATCH ANY' : 'MATCH ALL'})
              </p>
              <p className="text-[var(--md-on-surface)]">
                {conditions.length === 0
                  ? 'Semua event lolos'
                  : conditions.map((c) => `${c.field} ${c.operator} "${c.value}"`).join(' · ')}
              </p>
            </div>
            <ArrowRight className="hidden lg:block h-4 w-4 text-[var(--md-on-surface-muted)] shrink-0" />
            <ArrowDown className="lg:hidden h-4 w-4 text-[var(--md-on-surface-muted)]" />

            <div className="flex flex-wrap gap-2">
              <div className="rounded-lg border border-[var(--md-primary)]/50 bg-[var(--md-primary-container)]/10 px-3 py-2 text-xs">
                <p className="font-mono text-[11px] text-[var(--md-primary)]">THEN ({actions.length})</p>
                <p className="font-mono text-[11px] text-[var(--md-on-surface)]">
                  {actions.map((a) => a.type).join(' → ')}
                </p>
              </div>
              {branches.map((br) => (
                <div
                  key={br.id}
                  className="rounded-lg border border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/10 px-3 py-2 text-xs"
                >
                  <p className="font-mono text-[11px] text-[var(--md-primary)]">
                    ELSE IF: {br.label} ({br.conditions.length})
                  </p>
                  <p className="font-mono text-[11px] text-[var(--md-on-surface)]">
                    {br.actions.map((a) => a.type).join(' → ') || 'No actions'}
                  </p>
                </div>
              ))}
              {elseActions.length > 0 && (
                <div className="rounded-lg border border-[#71717A]/50 bg-[var(--md-surface-container-high)] px-3 py-2 text-xs">
                  <p className="font-mono text-[11px] text-[var(--md-on-surface-variant)]">
                    ELSE ({elseActions.length})
                  </p>
                  <p className="font-mono text-[11px] text-[var(--md-on-surface)]">
                    {elseActions.map((a) => a.type).join(' → ')}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>

        {(errorMsg || noticeMsg) && (
          <div
            className={`mt-4 flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs ${
              errorMsg
                ? 'border-[#F43F5E]/45 bg-[#F43F5E]/10 text-[#9F1239] dark:text-[#FB7185]'
                : 'border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/10 text-[var(--md-primary)]'
            }`}
          >
            {errorMsg ? <XCircle className="h-4 w-4 shrink-0" /> : <CheckCircle2 className="h-4 w-4 shrink-0" />}
            <span>{errorMsg || noticeMsg}</span>
          </div>
        )}
      </section>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Rule Builder Form */}
        <section className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5 lg:col-span-5">
          <h3 className="font-display text-base font-bold text-[var(--md-on-surface)]">
            {editingId ? 'Edit Workflow' : language === 'id' ? 'Buat Workflow Baru' : 'New Workflow'}
          </h3>
          <form onSubmit={(e) => void handleSave(e)} className="mt-4 space-y-4">
            <div>
              <label className="block text-xs font-medium text-[var(--md-on-surface-variant)]">Nama Workflow</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Contoh: Forward Pesan Penting"
                className="mt-1 w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-xs text-[var(--md-on-surface)]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--md-on-surface-variant)]">Deskripsi</label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Catatan singkat fungsi workflow"
                className="mt-1 w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-xs text-[var(--md-on-surface)]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[var(--md-on-surface-variant)]">Trigger Event</label>
                <select
                  value={trigger}
                  onChange={(e) => setTrigger(e.target.value as AutomationTriggerType)}
                  className="mt-1 w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-2 font-mono text-xs text-[var(--md-on-surface)]"
                >
                  {TRIGGER_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex items-end">
                <label className="flex w-full items-center justify-between rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-xs text-[var(--md-on-surface)]">
                  <span>Aktifkan</span>
                  <input
                    type="checkbox"
                    checked={enabled}
                    onChange={(e) => setEnabled(e.target.checked)}
                    className="h-4 w-4 accent-[var(--md-primary)]"
                  />
                </label>
              </div>
            </div>

            {/* Priority, Retry, Timeout & Scheduler */}
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-[11px] text-[var(--md-on-surface-variant)]">Prioritas (1-100)</label>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={priority}
                  onChange={(e) => setPriority(Number(e.target.value) || 10)}
                  className="mt-1 w-full rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2 py-1.5 font-mono text-xs text-[var(--md-on-surface)]"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[var(--md-on-surface-variant)]">Max Retry (0-3)</label>
                <input
                  type="number"
                  min={0}
                  max={3}
                  value={maxRetries}
                  onChange={(e) => setMaxRetries(Number(e.target.value) || 0)}
                  className="mt-1 w-full rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2 py-1.5 font-mono text-xs text-[var(--md-on-surface)]"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[var(--md-on-surface-variant)]">Timeout (ms)</label>
                <input
                  type="number"
                  min={500}
                  max={60000}
                  value={timeoutMs}
                  onChange={(e) => setTimeoutMs(Number(e.target.value) || 12000)}
                  className="mt-1 w-full rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2 py-1.5 font-mono text-xs text-[var(--md-on-surface)]"
                />
              </div>
            </div>

            {trigger === 'SCHEDULE_TICK' && (
              <div>
                <label className="block text-[11px] text-[var(--md-on-surface-variant)]">
                  Interval Jadwal Otomatis (menit)
                </label>
                <input
                  type="number"
                  min={1}
                  max={1440}
                  value={scheduleIntervalMinutes}
                  onChange={(e) => setScheduleIntervalMinutes(Number(e.target.value) || 15)}
                  className="mt-1 w-full rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-1.5 font-mono text-xs text-[var(--md-on-surface)]"
                />
              </div>
            )}

            {/* Primary Conditions */}
            <div className="space-y-2 border-t border-black/[0.08] dark:border-white/[0.08] pt-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-[var(--md-on-surface)]">
                    IF Conditions ({conditions.length})
                  </span>
                  <select
                    value={conditionLogic}
                    onChange={(e) => setConditionLogic(e.target.value as AutomationConditionLogic)}
                    className="rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--md-primary)]"
                  >
                    <option value="ALL">ALL (AND)</option>
                    <option value="ANY">ANY (OR)</option>
                  </select>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setConditions((prev) => [
                      ...prev,
                      { field: 'keyword', operator: 'contains', value: '' },
                    ])
                  }
                  className="inline-flex items-center gap-1 text-xs text-[var(--md-primary)]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Kondisi</span>
                </button>
              </div>
              {conditions.map((cond, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-1.5 items-center">
                  <select
                    value={cond.field}
                    onChange={(e) =>
                      setConditions((prev) =>
                        prev.map((c, i) =>
                          i === idx ? { ...c, field: e.target.value as AutomationCondition['field'] } : c
                        )
                      )
                    }
                    className="col-span-4 rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2 py-1.5 font-mono text-[11px] text-[var(--md-on-surface)]"
                  >
                    {CONDITION_FIELDS.map((f) => (
                      <option key={f} value={f}>
                        {f}
                      </option>
                    ))}
                  </select>
                  <select
                    value={cond.operator}
                    onChange={(e) =>
                      setConditions((prev) =>
                        prev.map((c, i) =>
                          i === idx
                            ? { ...c, operator: e.target.value as AutomationCondition['operator'] }
                            : c
                        )
                      )
                    }
                    className="col-span-3 rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-1.5 py-1.5 font-mono text-[11px] text-[var(--md-on-surface)]"
                  >
                    {CONDITION_OPERATORS.map((op) => (
                      <option key={op} value={op}>
                        {op}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={cond.value}
                    onChange={(e) =>
                      setConditions((prev) =>
                        prev.map((c, i) => (i === idx ? { ...c, value: e.target.value } : c))
                      )
                    }
                    placeholder="value"
                    className="col-span-4 rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2 py-1.5 font-mono text-[11px] text-[var(--md-on-surface)]"
                  />
                  <button
                    type="button"
                    onClick={() => setConditions((prev) => prev.filter((_, i) => i !== idx))}
                    className="col-span-1 text-[#9F1239] dark:text-[#FB7185]"
                    aria-label="Remove condition"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>

            {/* Primary Actions */}
            <div className="space-y-2 border-t border-black/[0.08] dark:border-white/[0.08] pt-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[var(--md-on-surface)]">THEN Actions ({actions.length})</span>
                <button
                  type="button"
                  onClick={() =>
                    setActions((prev) => [
                      ...prev,
                      { type: 'SEND_MESSAGE', template: 'Halo {pengirim}' },
                    ])
                  }
                  className="inline-flex items-center gap-1 text-xs text-[var(--md-primary)]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Aksi</span>
                </button>
              </div>
              {actions.map((act, idx) => (
                <div key={idx} className="space-y-1.5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <select
                      value={act.type}
                      onChange={(e) =>
                        setActions((prev) =>
                          prev.map((a, i) =>
                            i === idx ? { ...a, type: e.target.value as AutomationAction['type'] } : a
                          )
                        )
                      }
                      className="flex-1 rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2 py-1.5 font-mono text-[11px] text-[var(--md-on-surface)]"
                    >
                      {ACTION_TYPES.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => setActions((prev) => prev.filter((_, i) => i !== idx))}
                      className="text-[#9F1239] dark:text-[#FB7185]"
                      aria-label="Remove action"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  {act.type === 'DELAY' ? (
                    <input
                      type="number"
                      min={100}
                      max={10000}
                      value={act.delayMs ?? 1000}
                      onChange={(e) =>
                        setActions((prev) =>
                          prev.map((a, i) => (i === idx ? { ...a, delayMs: Number(e.target.value) } : a))
                        )
                      }
                      placeholder="delayMs (100-10000)"
                      className="w-full rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2 py-1 font-mono text-[11px] text-[var(--md-on-surface)]"
                    />
                  ) : (
                    <>
                      <input
                        type="text"
                        value={act.target ?? ''}
                        onChange={(e) =>
                          setActions((prev) =>
                            prev.map((a, i) => (i === idx ? { ...a, target: e.target.value } : a))
                          )
                        }
                        placeholder={
                          act.type === 'RUN_PLUGIN'
                            ? 'Nama command plugin (mis: greeter)'
                            : 'Target (kosongkan = pengirim / owner)'
                        }
                        className="w-full rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2 py-1 font-mono text-[11px] text-[var(--md-on-surface)]"
                      />
                      <input
                        type="text"
                        value={act.template ?? ''}
                        onChange={(e) =>
                          setActions((prev) =>
                            prev.map((a, i) => (i === idx ? { ...a, template: e.target.value } : a))
                          )
                        }
                        placeholder="Template pesan ({pengirim}, {pesan}, {jam})"
                        className="w-full rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2 py-1 text-[11px] text-[var(--md-on-surface)]"
                      />
                    </>
                  )}
                </div>
              ))}
            </div>

            {/* ELSE-IF Branches */}
            <div className="space-y-2 border-t border-black/[0.08] dark:border-white/[0.08] pt-3">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--md-primary)]">
                  <GitBranch className="h-3.5 w-3.5" />
                  <span>ELSE-IF Branches ({branches.length})</span>
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setBranches((prev) => [
                      ...prev,
                      {
                        id: `br_${Date.now().toString(36)}`,
                        label: `Cabang ${prev.length + 1}`,
                        conditionLogic: 'ALL',
                        conditions: [{ field: 'keyword', operator: 'contains', value: '' }],
                        actions: [{ type: 'CREATE_NOTIFICATION', template: '{pengirim}: {pesan}' }],
                      },
                    ])
                  }
                  className="inline-flex items-center gap-1 text-xs text-[var(--md-primary)]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Cabang</span>
                </button>
              </div>
              {branches.map((br, bIdx) => (
                <div key={br.id} className="space-y-2 rounded-lg border border-[var(--md-primary)]/30 bg-[var(--md-surface-dim)] p-2.5 text-[11px]">
                  <div className="flex items-center justify-between gap-2">
                    <input
                      type="text"
                      value={br.label}
                      onChange={(e) =>
                        setBranches((prev) =>
                          prev.map((item, i) => (i === bIdx ? { ...item, label: e.target.value } : item))
                        )
                      }
                      className="flex-1 rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2 py-1 text-[var(--md-on-surface)]"
                      placeholder="Label cabang"
                    />
                    <button
                      type="button"
                      onClick={() => setBranches((prev) => prev.filter((_, i) => i !== bIdx))}
                      className="text-[#9F1239] dark:text-[#FB7185]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="grid grid-cols-12 gap-1">
                    <input
                      type="text"
                      value={br.conditions[0]?.value ?? ''}
                      onChange={(e) =>
                        setBranches((prev) =>
                          prev.map((item, i) =>
                            i === bIdx
                              ? {
                                  ...item,
                                  conditions: [
                                    {
                                      field: item.conditions[0]?.field ?? 'keyword',
                                      operator: item.conditions[0]?.operator ?? 'contains',
                                      value: e.target.value,
                                    },
                                  ],
                                }
                              : item
                          )
                        )
                      }
                      placeholder="Kata kunci kondisi cabang"
                      className="col-span-6 rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2 py-1 text-[var(--md-on-surface)]"
                    />
                    <select
                      value={br.actions[0]?.type ?? 'CREATE_NOTIFICATION'}
                      onChange={(e) =>
                        setBranches((prev) =>
                          prev.map((item, i) =>
                            i === bIdx
                              ? {
                                  ...item,
                                  actions: [
                                    {
                                      ...(item.actions[0] ?? { template: '' }),
                                      type: e.target.value as AutomationAction['type'],
                                    },
                                  ],
                                }
                              : item
                          )
                        )
                      }
                      className="col-span-6 rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2 py-1 font-mono text-[var(--md-on-surface)]"
                    >
                      {ACTION_TYPES.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              ))}
            </div>

            {/* ELSE Fallback */}
            <div className="space-y-2 border-t border-black/[0.08] dark:border-white/[0.08] pt-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[var(--md-on-surface-variant)]">
                  ELSE Fallback ({elseActions.length})
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setElseActions((prev) => [
                      ...prev,
                      { type: 'CREATE_NOTIFICATION', template: 'Fallback: {pengirim}' },
                    ])
                  }
                  className="inline-flex items-center gap-1 text-xs text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Else</span>
                </button>
              </div>
              {elseActions.map((act, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-1.5 items-center">
                  <select
                    value={act.type}
                    onChange={(e) =>
                      setElseActions((prev) =>
                        prev.map((a, i) =>
                          i === idx ? { ...a, type: e.target.value as AutomationAction['type'] } : a
                        )
                      )
                    }
                    className="col-span-5 rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2 py-1 font-mono text-[11px] text-[var(--md-on-surface)]"
                  >
                    {ACTION_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={act.template ?? ''}
                    onChange={(e) =>
                      setElseActions((prev) =>
                        prev.map((a, i) => (i === idx ? { ...a, template: e.target.value } : a))
                      )
                    }
                    placeholder="Template fallback..."
                    className="col-span-6 rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2 py-1 text-[11px] text-[var(--md-on-surface)]"
                  />
                  <button
                    type="button"
                    onClick={() => setElseActions((prev) => prev.filter((_, i) => i !== idx))}
                    className="col-span-1 text-[#9F1239] dark:text-[#FB7185]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>

            <div className="flex gap-2">
              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container-high)] px-3 py-2 text-xs text-[var(--md-on-surface-variant)]"
                >
                  Batal Edit
                </button>
              )}
              <button
                type="submit"
                disabled={busy || (actions.length === 0 && branches.length === 0)}
                className="flex-1 rounded-lg bg-[var(--md-primary-container)] px-4 py-2 text-xs font-semibold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-50"
              >
                {editingId ? 'Simpan Perubahan' : 'Simpan Workflow'}
              </button>
            </div>
          </form>
        </section>

        {/* Workflow List + Dry-Run Simulator + Logs */}
        <div className="space-y-6 lg:col-span-7">
          {/* Dry-Run Input Bar */}
          <section className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5">
            <div className="flex items-center gap-2 pb-3 border-b border-black/[0.08] dark:border-white/[0.08]">
              <FlaskConical className="h-4 w-4 text-[var(--md-primary)]" />
              <h3 className="font-display text-sm font-bold text-[var(--md-on-surface)]">
                Dry-Run Context Simulator
              </h3>
            </div>
            <div className="mt-3 grid gap-2.5 sm:grid-cols-3">
              <input
                type="text"
                value={sampleSender}
                onChange={(e) => setSampleSender(e.target.value)}
                placeholder="6281234567890"
                className="rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-1.5 font-mono text-xs text-[var(--md-on-surface)]"
              />
              <input
                type="text"
                value={sampleName}
                onChange={(e) => setSampleName(e.target.value)}
                placeholder="Nama Pengirim"
                className="rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-1.5 text-xs text-[var(--md-on-surface)]"
              />
              <label className="flex items-center justify-between rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-1.5 text-xs text-[var(--md-on-surface)]">
                <span>isPriority</span>
                <input
                  type="checkbox"
                  checked={samplePriority}
                  onChange={(e) => setSamplePriority(e.target.checked)}
                  className="accent-[var(--md-primary)]"
                />
              </label>
            </div>
            <input
              type="text"
              value={sampleText}
              onChange={(e) => setSampleText(e.target.value)}
              placeholder="Contoh isi pesan untuk diuji..."
              className="mt-2 w-full rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-1.5 text-xs text-[var(--md-on-surface)]"
            />

            {dryRunResult && (
              <div
                className={`mt-3 rounded-lg border p-3 text-xs ${
                  dryRunResult.matched
                    ? 'border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/10 text-[var(--md-primary)]'
                    : 'border-[#F59E0B]/45 bg-[#F59E0B]/10 text-[#92400E] dark:text-[#FBBF24]'
                }`}
              >
                <p className="font-semibold">
                  Dry-Run "{dryRunResult.workflowName}":{' '}
                  {dryRunResult.matched
                    ? `MATCHED (${dryRunResult.branchTaken ?? 'IF_PRIMARY'})`
                    : 'DID NOT MATCH CONDITIONS'}
                </p>
                {dryRunResult.actionPreviews.length > 0 && (
                  <ul className="mt-1 list-disc pl-4 font-mono text-[11px]">
                    {dryRunResult.actionPreviews.map((p, i) => (
                      <li key={i}>{p}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </section>

          {/* Workflows List */}
          <section className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5">
            <h3 className="font-display text-sm font-bold text-[var(--md-on-surface)]">
              Workflows ({snapshot?.workflows.length ?? 0})
            </h3>
            <div className="mt-3 divide-y divide-black/[0.08] dark:divide-white/[0.08] rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)]">
              {(snapshot?.workflows ?? []).length === 0 ? (
                <p className="p-4 text-xs text-[var(--md-on-surface-variant)]">Belum ada workflow tersimpan.</p>
              ) : (
                snapshot?.workflows.map((wf) => (
                  <div key={wf.id} className="p-3.5 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-display text-sm font-bold text-[var(--md-on-surface)]">
                          {wf.name}
                        </span>
                        <span className="rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2 py-0.5 font-mono text-[11px] text-[var(--md-primary)]">
                          {wf.trigger}
                        </span>
                        <span className="rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--md-on-surface-variant)]">
                          P{wf.priority ?? 10}
                          {(wf.branches?.length ?? 0) > 0 ? ` · +${wf.branches!.length} br` : ''}
                        </span>
                        <span className="font-mono text-[11px] text-[var(--md-on-surface-variant)] tabular-nums">
                          {wf.executionCount}x run
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => void handleDryRun(wf)}
                          className="rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2 py-1 text-[11px] text-[var(--md-on-surface)]"
                        >
                          Test Dry-Run
                        </button>
                        <button
                          type="button"
                          onClick={() => loadIntoEditor(wf)}
                          className="rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2 py-1 text-[11px] text-[var(--md-on-surface)]"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDuplicate(wf.id)}
                          aria-label="Duplicate workflow"
                          className="rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-1 text-[var(--md-on-surface-variant)]"
                        >
                          <Copy className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleToggleEnabled(wf)}
                          className={`rounded border px-2 py-1 text-[11px] font-semibold ${
                            wf.enabled
                              ? 'border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/10 text-[var(--md-primary)]'
                              : 'border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container-high)] text-[var(--md-on-surface-variant)]'
                          }`}
                        >
                          {wf.enabled ? 'ON' : 'OFF'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setPendingDeleteWf({ id: wf.id, name: wf.name })}
                          aria-label="Delete workflow"
                          className="rounded border border-[#F43F5E]/40 bg-[#F43F5E]/10 p-1 text-[#9F1239] dark:text-[#FB7185]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                    {wf.description && <p className="text-xs text-[var(--md-on-surface-variant)]">{wf.description}</p>}
                  </div>
                ))
              )}
            </div>
          </section>

          {/* Execution Logs */}
          <section className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5">
            <h3 className="font-display text-sm font-bold text-[var(--md-on-surface)]">
              Execution Logs ({snapshot?.logs.length ?? 0})
            </h3>
            <div className="mt-3 max-h-52 overflow-y-auto divide-y divide-black/[0.06] dark:divide-white/[0.056] text-xs">
              {(snapshot?.logs ?? []).slice(0, 20).map((log) => (
                <div key={log.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`rounded border px-1.5 py-0.5 font-mono text-[11px] ${
                        log.status === 'SUCCESS'
                          ? 'border-[var(--md-primary)]/40 text-[var(--md-primary)]'
                          : log.status === 'FAILED'
                            ? 'border-[#F43F5E]/40 text-[#9F1239] dark:text-[#FB7185]'
                            : 'border-[#F59E0B]/40 text-[#92400E] dark:text-[#FBBF24]'
                      }`}
                    >
                      {log.status}
                    </span>
                    <span className="font-medium text-[var(--md-on-surface)]">{log.workflowName}</span>
                    {log.branchTaken && (
                      <span className="font-mono text-[11px] text-[var(--md-primary)]">{log.branchTaken}</span>
                    )}
                    <span className="text-[var(--md-on-surface-variant)] truncate">{log.detail}</span>
                  </div>
                  <span className="font-mono text-[11px] text-[var(--md-on-surface-variant)] tabular-nums">
                    {log.durationMs ? `${log.durationMs}ms · ` : ''}
                    {formatIndonesianTimeOnly(log.timestampMs)}
                  </span>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>

      <ConfirmActionModal
        open={Boolean(pendingDeleteWf)}
        title="Hapus Workflow Otomasi?"
        description={
          pendingDeleteWf
            ? `Workflow "${pendingDeleteWf.name}" akan dihapus permanen dan berhenti mengeksekusi trigger.`
            : ''
        }
        confirmLabel="Ya, Hapus"
        busy={busy}
        onCancel={() => setPendingDeleteWf(null)}
        onConfirm={() => {
          if (!pendingDeleteWf) return;
          const targetId = pendingDeleteWf.id;
          void handleDelete(targetId).finally(() => setPendingDeleteWf(null));
        }}
      />
    </div>
  );
};
