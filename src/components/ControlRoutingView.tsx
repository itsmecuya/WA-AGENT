import React, { useCallback, useEffect, useState } from 'react';
import type {
  BotLanguage,
  BotRuntimeInfo,
  ContactMonitorEntry,
  ForwardingRule,
  ForwardingSnapshot,
  ForwardTargetEndpoint,
  ForwardTargetMode,
  KeywordAlertRule,
  PriorityContactEntry,
  SyncedContact,
} from '../core/autoReadStoryTypes';
import { controlApiClient } from '../core/controlApiClient';
import { formatPhoneWithSensor } from '../core/botBridge';
import type { GroupDirectoryEntry } from '../core/groupIdentity';
import { formatIndonesianTimeOnly } from '../core/timeFormat';
import { ConfirmActionModal } from './ConfirmActionModal';
import { PrivateChatForwarderPanel } from './PrivateChatForwarderPanel';
import {
  BellRing,
  CheckCircle2,
  Eye,
  Forward,
  GitBranch,
  Loader2,
  Pencil,
  RotateCw,
  Star,
  Trash2,
  XCircle,
} from 'lucide-react';

interface ControlRoutingViewProps {
  language: BotLanguage;
  isMock: boolean;
  sensorNomor: boolean;
  contacts: SyncedContact[];
  botInfo?: BotRuntimeInfo;
  onSyncConfigState: () => Promise<void>;
}

type RoutingTab = 'priority' | 'forwarding' | 'private-chat' | 'alerts';

type PendingConfirmAction =
  | { kind: 'priority'; phoneNumber: string; label: string }
  | { kind: 'rule'; id: string; label: string }
  | { kind: 'alert'; id: string; label: string }
  | { kind: 'monitor'; phoneNumber: string; label: string };

export const ControlRoutingView: React.FC<ControlRoutingViewProps> = ({
  language,
  isMock,
  sensorNomor,
  contacts,
  botInfo,
  onSyncConfigState,
}) => {
  const [tab, setTab] = useState<RoutingTab>('priority');
  const [priorities, setPriorities] = useState<PriorityContactEntry[]>([]);
  const [forwarding, setForwarding] = useState<ForwardingSnapshot | null>(null);
  const [alerts, setAlerts] = useState<KeywordAlertRule[]>([]);
  const [monitors, setMonitors] = useState<ContactMonitorEntry[]>([]);
  const [joinedGroups, setJoinedGroups] = useState<GroupDirectoryEntry[]>([]);
  const [loading, setLoading] = useState<boolean>(() => !isMock);
  const [mutating, setMutating] = useState<boolean>(false);
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirmAction | null>(null);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);

  // Priority form
  const [prioPhone, setPrioPhone] = useState('');
  const [prioAlias, setPrioAlias] = useState('');
  const [prioChat, setPrioChat] = useState(true);
  const [prioStory, setPrioStory] = useState(true);
  const [prioAntiDelete, setPrioAntiDelete] = useState(true);
  const [prioAntiEdit, setPrioAntiEdit] = useState(true);
  const [prioMediaOnly, setPrioMediaOnly] = useState(false);

  // Forwarding form
  const [defaultMode, setDefaultMode] = useState<ForwardTargetMode>('OWNER');
  const [defaultTargetJid, setDefaultTargetJid] = useState('');
  const [editingRuleId, setEditingRuleId] = useState<string | null>(null);
  const [ruleScope, setRuleScope] = useState<'PLUGIN' | 'CONTACT' | 'CATEGORY'>('PLUGIN');
  const [ruleKey, setRuleKey] = useState('anti-delete');
  const [ruleMode, setRuleMode] = useState<ForwardTargetMode>('NUMBER');
  const [ruleTargetJid, setRuleTargetJid] = useState('');
  const [ruleExtraTargets, setRuleExtraTargets] = useState<ForwardTargetEndpoint[]>([]);
  const [extraTargetMode, setExtraTargetMode] = useState<ForwardTargetMode>('NUMBER');
  const [extraTargetJid, setExtraTargetJid] = useState('');
  const [extraTargetLabel, setExtraTargetLabel] = useState('');

  // Alerts & Monitor forms
  const [alertKeyword, setAlertKeyword] = useState('');
  const [alertScope, setAlertScope] = useState<'ALL' | 'PERSONAL' | 'GROUP'>('ALL');
  const [alertCaseSensitive, setAlertCaseSensitive] = useState(false);

  const [monPhone, setMonPhone] = useState('');
  const [monLabel, setMonLabel] = useState('');

  const loadAll = useCallback(async () => {
    if (isMock) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    try {
      const [p, f, a, m, g] = await Promise.all([
        controlApiClient.listPriorityContacts(),
        controlApiClient.getForwardingSnapshot(),
        controlApiClient.listAlerts(),
        controlApiClient.listMonitors(),
        controlApiClient.listJoinedGroups().catch(() => []),
      ]);
      setPriorities(p);
      setForwarding(f);
      setDefaultMode(f.defaultMode);
      setDefaultTargetJid(f.defaultTargetJid);
      setAlerts(a);
      setMonitors(m);
      setJoinedGroups(Array.isArray(g) ? g : []);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memuat data routing.');
    } finally {
      setLoading(false);
    }
  }, [isMock]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleSavePriority = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setNoticeMsg(null);
    setMutating(true);
    try {
      const next = await controlApiClient.upsertPriorityContact({
        phoneNumber: prioPhone,
        alias: prioAlias,
        enabled: true,
        forwardPersonalChat: prioChat,
        forwardStory: prioStory,
        forwardAntiDelete: prioAntiDelete,
        forwardAntiEdit: prioAntiEdit,
        mediaOnly: prioMediaOnly,
      });
      setPriorities(next);
      await onSyncConfigState();
      setPrioPhone('');
      setPrioAlias('');
      setNoticeMsg('Kontak prioritas tersimpan dan disinkronkan ke perintah #prioritas.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan kontak prioritas.');
    } finally {
      setMutating(false);
    }
  };

  const handleTogglePriorityFlag = async (
    entry: PriorityContactEntry,
    key: keyof Pick<
      PriorityContactEntry,
      'enabled' | 'forwardPersonalChat' | 'forwardStory' | 'forwardAntiDelete' | 'forwardAntiEdit' | 'mediaOnly'
    >
  ) => {
    setErrorMsg(null);
    setNoticeMsg(null);
    setMutating(true);
    try {
      const next = await controlApiClient.upsertPriorityContact({
        ...entry,
        [key]: !entry[key],
      });
      setPriorities(next);
      await onSyncConfigState();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memperbarui opsi kontak prioritas.');
    } finally {
      setMutating(false);
    }
  };

  const handleDeletePriority = async (phoneNumber: string) => {
    setErrorMsg(null);
    setNoticeMsg(null);
    setMutating(true);
    try {
      const next = await controlApiClient.removePriorityContact(phoneNumber);
      setPriorities(next);
      await onSyncConfigState();
      setNoticeMsg('Kontak prioritas dihapus.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menghapus kontak prioritas.');
    } finally {
      setMutating(false);
    }
  };

  const handleSaveDefaultForward = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setNoticeMsg(null);
    if (defaultMode !== 'OWNER' && !defaultTargetJid.trim()) {
      setErrorMsg(
        defaultMode === 'GROUP'
          ? 'Masukkan JID grup (@g.us) untuk tujuan default.'
          : 'Masukkan nomor WhatsApp tujuan (contoh: 6281234567890).'
      );
      return;
    }
    setMutating(true);
    try {
      const targetPayload = defaultMode === 'OWNER' ? '' : defaultTargetJid.trim();
      const snap = await controlApiClient.setDefaultForwardTarget(defaultMode, targetPayload);
      setForwarding(snap);
      setDefaultMode(snap.defaultMode);
      setDefaultTargetJid(snap.defaultTargetJid);
      await onSyncConfigState();
      setNoticeMsg('Tujuan default (#tujuan) berhasil diperbarui.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan tujuan default.');
    } finally {
      setMutating(false);
    }
  };

  const resetRuleForm = () => {
    setEditingRuleId(null);
    setRuleScope('PLUGIN');
    setRuleKey('anti-delete');
    setRuleMode('NUMBER');
    setRuleTargetJid('');
    setRuleExtraTargets([]);
    setExtraTargetMode('NUMBER');
    setExtraTargetJid('');
    setExtraTargetLabel('');
  };

  const handleEditForwardRule = (rule: ForwardingRule) => {
    setEditingRuleId(rule.id);
    setRuleScope(rule.scope);
    setRuleKey(rule.key);
    setRuleMode(rule.mode);
    setRuleTargetJid(rule.targetJid);
    setRuleExtraTargets(rule.extraTargets ? rule.extraTargets.map((t) => ({ ...t })) : []);
    setErrorMsg(null);
    setNoticeMsg(null);
  };

  const handleAddExtraTarget = () => {
    if (ruleExtraTargets.length >= 6) return;
    if (extraTargetMode !== 'OWNER' && !extraTargetJid.trim()) return;
    setRuleExtraTargets((prev) => [
      ...prev,
      {
        mode: extraTargetMode,
        targetJid: extraTargetMode === 'OWNER' ? '' : extraTargetJid.trim(),
        ...(extraTargetLabel.trim() ? { label: extraTargetLabel.trim() } : {}),
      },
    ]);
    setExtraTargetJid('');
    setExtraTargetLabel('');
  };

  const handleToggleForwardRule = async (rule: ForwardingRule) => {
    setErrorMsg(null);
    setNoticeMsg(null);
    setMutating(true);
    try {
      const snap = await controlApiClient.upsertForwardingRule({
        id: rule.id,
        scope: rule.scope,
        key: rule.key,
        mode: rule.mode,
        targetJid: rule.targetJid,
        extraTargets: rule.extraTargets,
        enabled: !rule.enabled,
      });
      setForwarding(snap);
      await onSyncConfigState();
      setNoticeMsg(`Aturan [${rule.scope}:${rule.key}] ${!rule.enabled ? 'diaktifkan' : 'dinonaktifkan'}.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengubah status aturan routing.');
    } finally {
      setMutating(false);
    }
  };

  const handleAddForwardRule = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setNoticeMsg(null);
    if (!ruleKey.trim()) {
      setErrorMsg('Key aturan routing wajib diisi.');
      return;
    }
    if (ruleMode !== 'OWNER' && !ruleTargetJid.trim()) {
      setErrorMsg('Target nomor atau JID grup wajib diisi jika mode bukan OWNER.');
      return;
    }
    setMutating(true);
    try {
      const existing = editingRuleId
        ? forwarding?.rules.find((r) => r.id === editingRuleId)
        : undefined;
      const snap = await controlApiClient.upsertForwardingRule({
        id: editingRuleId ?? undefined,
        scope: ruleScope,
        key: ruleKey.trim(),
        mode: ruleMode,
        targetJid: ruleMode === 'OWNER' ? '' : ruleTargetJid.trim(),
        extraTargets: ruleExtraTargets.length > 0 ? ruleExtraTargets : undefined,
        enabled: existing ? existing.enabled : true,
      });
      setForwarding(snap);
      const wasEditing = Boolean(editingRuleId);
      resetRuleForm();
      await onSyncConfigState();
      setNoticeMsg(
        wasEditing ? 'Aturan routing override berhasil diperbarui.' : 'Aturan routing spesifik ditambahkan.'
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan aturan routing.');
    } finally {
      setMutating(false);
    }
  };

  const handleDeleteForwardRule = async (ruleId: string) => {
    setErrorMsg(null);
    setNoticeMsg(null);
    setMutating(true);
    try {
      const snap = await controlApiClient.deleteForwardingRule(ruleId);
      setForwarding(snap);
      if (editingRuleId === ruleId) {
        resetRuleForm();
      }
      await onSyncConfigState();
      setNoticeMsg('Aturan override routing dihapus.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menghapus aturan routing.');
    } finally {
      setMutating(false);
    }
  };

  const handleAddAlert = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setNoticeMsg(null);
    setMutating(true);
    try {
      const next = await controlApiClient.upsertAlert({
        keyword: alertKeyword,
        targetScope: alertScope,
        caseSensitive: alertCaseSensitive,
        enabled: true,
      });
      setAlerts(next);
      setAlertKeyword('');
      setNoticeMsg('Keyword alert ditambahkan.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menambah keyword alert.');
    } finally {
      setMutating(false);
    }
  };

  const handleDeleteAlert = async (alertId: string) => {
    setErrorMsg(null);
    setNoticeMsg(null);
    setMutating(true);
    try {
      const next = await controlApiClient.deleteAlert(alertId);
      setAlerts(next);
      setNoticeMsg('Keyword alert dihapus.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menghapus keyword alert.');
    } finally {
      setMutating(false);
    }
  };

  const handleAddMonitor = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setNoticeMsg(null);
    setMutating(true);
    try {
      const next = await controlApiClient.upsertMonitor({
        phoneNumber: monPhone,
        label: monLabel,
        trackPresence: true,
        trackProfile: true,
        enabled: true,
      });
      setMonitors(next);
      setMonPhone('');
      setMonLabel('');
      setNoticeMsg('Contact monitor ditambahkan.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menambah contact monitor.');
    } finally {
      setMutating(false);
    }
  };

  const handleDeleteMonitor = async (phoneNumber: string) => {
    setErrorMsg(null);
    setNoticeMsg(null);
    setMutating(true);
    try {
      const next = await controlApiClient.deleteMonitor(phoneNumber);
      setMonitors(next);
      setNoticeMsg('Contact monitor dihapus.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menghapus contact monitor.');
    } finally {
      setMutating(false);
    }
  };

  const executeConfirmedDelete = async () => {
    if (!pendingConfirm) return;
    const action = pendingConfirm;
    setPendingConfirm(null);
    if (action.kind === 'priority') {
      await handleDeletePriority(action.phoneNumber);
    } else if (action.kind === 'rule') {
      await handleDeleteForwardRule(action.id);
    } else if (action.kind === 'alert') {
      await handleDeleteAlert(action.id);
    } else if (action.kind === 'monitor') {
      await handleDeleteMonitor(action.phoneNumber);
    }
  };

  if (isMock) {
    return (
      <section className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-6 space-y-2">
        <h2 className="font-display text-lg font-bold text-[var(--md-on-surface)]">
          Priority, Forwarding Router &amp; Alerts
        </h2>
        <p className="text-sm text-[var(--md-on-surface-variant)]">
          {language === 'id'
            ? 'Mode Preview UI aktif (tanpa backend Node.js). Jalankan runtime Node.js lokal agar manajemen #prioritas, #tujuan (Destination Manager), #alert, dan #monitor terhubung ke data sebenarnya.'
            : 'UI Preview mode active (no Node.js backend). Start the local Node.js runtime to connect #prioritas, #tujuan Destination Manager, #alert, and #monitor.'}
        </p>
      </section>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header + Sub-nav */}
      <section className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5 sm:p-6">
        <div className="flex flex-col gap-4 border-b border-black/[0.08] dark:border-white/[0.08] pb-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="font-display text-xl font-extrabold text-[var(--md-on-surface)]">
                {language === 'id'
                  ? 'Prioritas, Destination Manager & Alert'
                  : 'Priority Contacts, Destination Manager & Alerts'}
              </h2>
              <button
                type="button"
                disabled={loading || mutating}
                onClick={() => void loadAll()}
                className="inline-flex items-center gap-1 rounded-md border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-1 text-[11px] font-medium text-[var(--md-on-surface-variant)] hover:border-[var(--md-primary)]/60 hover:text-[var(--md-on-surface)] disabled:opacity-50"
              >
                <RotateCw className={`h-3 w-3 ${loading ? 'animate-spin' : ''}`} />
                <span>{language === 'id' ? 'Muat Ulang' : 'Reload'}</span>
              </button>
            </div>
            <p className="mt-1 text-xs text-[var(--md-on-surface-variant)]">
              {language === 'id'
                ? 'Sinkron dua arah antara UI dan perintah WhatsApp (#prioritas, #tujuan, #alert, #monitor).'
                : 'Two-way sync between Dashboard UI and WhatsApp owner commands (#prioritas, #tujuan, #alert, #monitor).'}
            </p>
          </div>
          <div className="flex flex-wrap gap-1 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-1 w-full lg:w-auto">
            <button
              type="button"
              onClick={() => setTab('priority')}
              className={`inline-flex flex-1 sm:flex-initial items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap ${
                tab === 'priority' ? 'bg-[var(--md-primary-container)] text-[var(--md-on-surface)]' : 'text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]'
              }`}
            >
              <Star className="h-3.5 w-3.5 shrink-0" />
              <span>Prioritas ({priorities.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('forwarding')}
              className={`inline-flex flex-1 sm:flex-initial items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap ${
                tab === 'forwarding' ? 'bg-[var(--md-primary-container)] text-[var(--md-on-surface)]' : 'text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]'
              }`}
            >
              <GitBranch className="h-3.5 w-3.5 shrink-0" />
              <span>Destination (#tujuan)</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('private-chat')}
              className={`inline-flex flex-1 sm:flex-initial items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap ${
                tab === 'private-chat' ? 'bg-[var(--md-primary-container)] text-[var(--md-on-surface)]' : 'text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]'
              }`}
            >
              <Forward className="h-3.5 w-3.5 shrink-0" />
              <span>Private Forwarder</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('alerts')}
              className={`inline-flex flex-1 sm:flex-initial items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap ${
                tab === 'alerts' ? 'bg-[var(--md-primary-container)] text-[var(--md-on-surface)]' : 'text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]'
              }`}
            >
              <BellRing className="h-3.5 w-3.5 shrink-0" />
              <span>Alerts &amp; Monitor</span>
            </button>
          </div>
        </div>

        {(errorMsg || noticeMsg) && (
          <div
            className={`mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3.5 py-2 text-xs ${
              errorMsg
                ? 'border-[#FB7185]/45 bg-[#FB7185]/10 text-[#9F1239] dark:text-[#FB7185]'
                : 'border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/10 text-[var(--md-primary)]'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              {errorMsg ? <XCircle className="h-4 w-4 shrink-0" /> : <CheckCircle2 className="h-4 w-4 shrink-0" />}
              <span className="break-words">{errorMsg || noticeMsg}</span>
            </div>
            {errorMsg && (
              <button
                type="button"
                onClick={() => void loadAll()}
                className="rounded border border-[#FB7185]/50 px-2 py-0.5 font-mono text-[11px] hover:bg-[#FB7185]/15"
              >
                {language === 'id' ? 'Coba Lagi' : 'Retry'}
              </button>
            )}
          </div>
        )}

        {loading && (
          <div className="mt-4 flex items-center gap-2 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3.5 py-2.5 text-xs text-[var(--md-on-surface-variant)]">
            <Loader2 className="h-4 w-4 animate-spin text-[var(--md-primary)]" />
            <span>
              {language === 'id'
                ? 'Memuat konfigurasi Destination Manager, prioritas, dan alert...'
                : 'Loading Destination Manager, priorities, and alert rules...'}
            </span>
          </div>
        )}
      </section>

      {tab === 'priority' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <section className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5 lg:col-span-4">
            <h3 className="font-display text-base font-bold text-[var(--md-on-surface)]">
              Tambah Kontak Prioritas
            </h3>
            <form onSubmit={(e) => void handleSavePriority(e)} className="mt-4 space-y-3">
              <div>
                <label className="block text-xs text-[var(--md-on-surface-variant)]">Nomor WhatsApp (628xxx)</label>
                <input
                  type="text"
                  required
                  value={prioPhone}
                  onChange={(e) => setPrioPhone(e.target.value)}
                  placeholder="6281234567890"
                  className="mt-1 w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 font-mono text-xs text-[var(--md-on-surface)]"
                />
                {contacts.length > 0 && (
                  <select
                    value=""
                    onChange={(e) => {
                      const picked = contacts.find((c) => c.phoneNumber === e.target.value);
                      if (picked) {
                        setPrioPhone(picked.phoneNumber);
                        if (!prioAlias) setPrioAlias(picked.name);
                      }
                    }}
                    className="mt-1.5 w-full rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2 py-1 text-[11px] text-[var(--md-on-surface-variant)]"
                  >
                    <option value="">-- Pilih dari kontak tersinkron --</option>
                    {contacts.slice(0, 60).map((c) => (
                      <option key={c.phoneNumber} value={c.phoneNumber}>
                        {c.name} ({formatPhoneWithSensor(c.phoneNumber, sensorNomor)})
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div>
                <label className="block text-xs text-[var(--md-on-surface-variant)]">Alias / Label</label>
                <input
                  type="text"
                  value={prioAlias}
                  onChange={(e) => setPrioAlias(e.target.value)}
                  placeholder="Contoh: Klien VIP / Atasan"
                  className="mt-1 w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-xs text-[var(--md-on-surface)]"
                />
              </div>

              <div className="space-y-2 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-3 text-xs">
                {[
                  { label: 'Teruskan Chat Personal', val: prioChat, set: setPrioChat },
                  { label: 'Teruskan Story / Status', val: prioStory, set: setPrioStory },
                  { label: 'Teruskan Anti-Delete', val: prioAntiDelete, set: setPrioAntiDelete },
                  { label: 'Teruskan Anti-Edit', val: prioAntiEdit, set: setPrioAntiEdit },
                  { label: 'Hanya Media (Skip Teks)', val: prioMediaOnly, set: setPrioMediaOnly },
                ].map((item) => (
                  <label key={item.label} className="flex items-center justify-between text-[var(--md-on-surface)]">
                    <span>{item.label}</span>
                    <input
                      type="checkbox"
                      checked={item.val}
                      onChange={(e) => item.set(e.target.checked)}
                      className="accent-[var(--md-primary)]"
                    />
                  </label>
                ))}
              </div>

              <button
                type="submit"
                className="w-full rounded-lg bg-[var(--md-primary-container)] px-4 py-2 text-xs font-semibold text-[var(--md-on-surface)] hover:brightness-110"
              >
                Simpan Kontak Prioritas
              </button>
            </form>
          </section>

          <section className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5 lg:col-span-8">
            <h3 className="font-display text-base font-bold text-[var(--md-on-surface)]">
              Daftar Prioritas Aktif ({priorities.length})
            </h3>
            <div className="mt-4 divide-y divide-black/[0.08] dark:divide-white/[0.08] rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)]">
              {priorities.length === 0 ? (
                <p className="p-5 text-xs text-[var(--md-on-surface-variant)]">
                  Belum ada kontak prioritas. Gunakan form atau kirim perintah `#prioritas add 628xxx`.
                </p>
              ) : (
                priorities.map((entry) => (
                  <div key={entry.phoneNumber} className="p-3.5 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-display text-sm font-bold text-[var(--md-on-surface)]">
                          {entry.alias || 'Kontak Prioritas'}
                        </span>
                        <span className="ml-2 font-mono text-xs text-[var(--md-primary)]">
                          {formatPhoneWithSensor(entry.phoneNumber, sensorNomor)}
                        </span>
                      </div>
                      <button
                        type="button"
                        disabled={mutating}
                        onClick={() =>
                          setPendingConfirm({
                            kind: 'priority',
                            phoneNumber: entry.phoneNumber,
                            label: entry.alias || entry.phoneNumber,
                          })
                        }
                        className="inline-flex items-center gap-1 rounded border border-[#FB7185]/40 bg-[#FB7185]/10 px-2 py-1 text-[11px] text-[#9F1239] dark:text-[#FB7185] disabled:opacity-50"
                      >
                        <Trash2 className="h-3 w-3" />
                        <span>Hapus</span>
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-1.5 text-[11px]">
                      {(
                        [
                          ['enabled', 'Aktif'],
                          ['forwardPersonalChat', 'Chat'],
                          ['forwardStory', 'Story'],
                          ['forwardAntiDelete', 'Anti-Delete'],
                          ['forwardAntiEdit', 'Anti-Edit'],
                          ['mediaOnly', 'Media-Only'],
                        ] as const
                      ).map(([field, label]) => (
                        <button
                          key={field}
                          type="button"
                          onClick={() => void handleTogglePriorityFlag(entry, field)}
                          className={`rounded border px-2 py-0.5 font-mono ${
                            entry[field]
                              ? 'border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/10 text-[var(--md-primary)]'
                              : 'border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] text-[var(--md-on-surface-variant)]'
                          }`}
                        >
                          {label}: {entry[field] ? 'ON' : 'OFF'}
                        </button>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      )}

      {tab === 'forwarding' && (
        <div className="space-y-4">
          <div className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-4 py-3 text-xs flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <p className="font-semibold text-[var(--md-on-surface)]">
                {language === 'id'
                  ? 'Prioritas Resolusi Tujuan: CONTACT > PLUGIN > CATEGORY > DEFAULT (#tujuan)'
                  : 'Destination Resolution Order: CONTACT > PLUGIN > CATEGORY > DEFAULT (#tujuan)'}
              </p>
              <p className="text-[11px] text-[var(--md-on-surface-variant)]">
                {botInfo?.connectionState === 'CONNECTED'
                  ? `Bot aktif (${botInfo.botLabel || 'Bot Utama'}) terhubung — mode OWNER otomatis mengarah ke chat pribadi pemilik.`
                  : `Bot aktif (${botInfo?.botLabel || 'Bot Utama'}) saat ini ${botInfo?.connectionState ?? 'DISCONNECTED'} — mode OWNER akan resolved otomatis setelah WhatsApp terhubung.`}
              </p>
            </div>
            <span
              className={`shrink-0 rounded-lg border px-2.5 py-1 font-mono text-[11px] font-semibold ${
                botInfo?.connectionState === 'CONNECTED'
                  ? 'border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/10 text-[var(--md-primary)]'
                  : 'border-[#FBBF24]/45 bg-[#FBBF24]/10 text-[#92400E] dark:text-[#FBBF24]'
              }`}
            >
              WA: {botInfo?.connectionState ?? 'STANDBY'}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2">
              <p className="text-[11px] uppercase tracking-wider text-[var(--md-on-surface-variant)]">Delivered</p>
              <p className="font-mono text-sm font-bold text-[var(--md-primary)] tabular-nums">
                {forwarding?.deliveredCount ?? 0}
              </p>
            </div>
            <div className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2">
              <p className="text-[11px] uppercase tracking-wider text-[var(--md-on-surface-variant)]">Failed</p>
              <p className="font-mono text-sm font-bold text-[#9F1239] dark:text-[#FB7185] tabular-nums">
                {forwarding?.failedCount ?? 0}
              </p>
            </div>
            <div className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2">
              <p className="text-[11px] uppercase tracking-wider text-[var(--md-on-surface-variant)]">Dedup Skipped</p>
              <p className="font-mono text-sm font-bold text-[var(--md-primary)] tabular-nums">
                {forwarding?.dedupSuppressedCount ?? 0}
              </p>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-12">
            <section className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5 lg:col-span-5 space-y-5">
              <form onSubmit={(e) => void handleSaveDefaultForward(e)} className="space-y-3">
                <h3 className="font-display text-base font-bold text-[var(--md-on-surface)]">
                  Tujuan Default (#tujuan)
                </h3>
                    <select
                      value={defaultMode}
                      onChange={(e) => {
                        const nextMode = e.target.value as ForwardTargetMode;
                        setDefaultMode(nextMode);
                        if (nextMode === 'OWNER') setDefaultTargetJid('');
                      }}
                      className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-xs text-[var(--md-on-surface)]"
                    >
                      <option value="OWNER">OWNER (Chat Pribadi Pemilik Bot)</option>
                      <option value="NUMBER">NUMBER (Nomor WhatsApp Tertentu)</option>
                      <option value="GROUP">GROUP (Grup WhatsApp)</option>
                    </select>
                    {defaultMode !== 'OWNER' && (
                      <div className="space-y-2">
                        <input
                          type="text"
                          required
                          value={defaultTargetJid}
                          onChange={(e) => setDefaultTargetJid(e.target.value)}
                          placeholder={defaultMode === 'GROUP' ? 'group:120363xxxx atau 120363xxxx@g.us' : '6281234567890'}
                          className="w-full rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 font-mono text-xs text-[var(--md-on-surface)]"
                        />
                        {defaultMode === 'NUMBER' && contacts.length > 0 && (
                          <select
                            value=""
                            onChange={(e) => {
                              if (e.target.value) setDefaultTargetJid(e.target.value);
                            }}
                            className="w-full rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2 py-1.5 text-[11px] text-[var(--md-on-surface-variant)]"
                          >
                            <option value="">-- Pilih cepat dari kontak tersinkron --</option>
                            {contacts.slice(0, 60).map((c) => (
                              <option key={c.phoneNumber} value={c.phoneNumber}>
                                {c.name} ({formatPhoneWithSensor(c.phoneNumber, sensorNomor)})
                              </option>
                            ))}
                          </select>
                        )}
                        {defaultMode === 'GROUP' && joinedGroups.length > 0 && (
                          <select
                            value=""
                            onChange={(e) => {
                              if (e.target.value) setDefaultTargetJid(e.target.value);
                            }}
                            className="w-full rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2 py-1.5 text-[11px] text-[var(--md-on-surface-variant)]"
                          >
                            <option value="">-- Pilih cepat dari grup WhatsApp terhubung --</option>
                            {joinedGroups.map((g) => (
                              <option key={g.groupId} value={g.groupId}>
                                {g.subject} ({g.size} anggota · {g.groupId})
                              </option>
                            ))}
                          </select>
                        )}
                      </div>
                    )}
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--md-on-surface-variant)]">
                  <span className="font-mono break-all">
                    Aktif:{' '}
                    <strong className="text-[var(--md-primary)]">
                      {forwarding?.defaultMode ?? defaultMode}
                      {forwarding?.defaultMode &&
                      forwarding.defaultMode !== 'OWNER' &&
                      forwarding.defaultTargetJid
                        ? ` (${forwarding.defaultTargetJid})`
                        : ''}
                    </strong>
                  </span>
                </div>
                <button
                  type="submit"
                  disabled={mutating}
                  className="w-full rounded-lg bg-[var(--md-primary-container)] px-4 py-2 text-xs font-semibold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-50"
                >
                  Terapkan Tujuan Default
                </button>
              </form>

              <form
                onSubmit={(e) => void handleAddForwardRule(e)}
                className="space-y-3 border-t border-black/[0.08] dark:border-white/[0.08] pt-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-sm font-bold text-[var(--md-on-surface)]">
                    {editingRuleId ? 'Edit Aturan Override' : 'Tambah Aturan Override Spesifik'}
                  </h3>
                  {editingRuleId && (
                    <button
                      type="button"
                      onClick={resetRuleForm}
                      className="text-[11px] font-medium text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]"
                    >
                      Batal Edit
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={ruleScope}
                    onChange={(e) => {
                      const nextScope = e.target.value as 'PLUGIN' | 'CONTACT' | 'CATEGORY';
                      setRuleScope(nextScope);
                      if (nextScope === 'CATEGORY') {
                        setRuleKey('PRIORITY');
                      } else if (nextScope === 'PLUGIN') {
                        setRuleKey('anti-delete');
                      } else {
                        setRuleKey('');
                      }
                    }}
                    className="rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-2 text-xs text-[var(--md-on-surface)]"
                  >
                    <option value="PLUGIN">Scope: PLUGIN</option>
                    <option value="CONTACT">Scope: CONTACT</option>
                    <option value="CATEGORY">Scope: CATEGORY</option>
                  </select>
                  {ruleScope === 'CATEGORY' ? (
                    <select
                      value={ruleKey}
                      onChange={(e) => setRuleKey(e.target.value)}
                      className="rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-2 font-mono text-xs text-[var(--md-on-surface)]"
                    >
                      <option value="PRIORITY">PRIORITY (Chat/Status Prioritas)</option>
                      <option value="STORY">STORY (Story Prioritas)</option>
                      <option value="NOTIFICATIONS">NOTIFICATIONS (Keyword Alert)</option>
                      <option value="STORE_TRANSACTIONS">STORE_TRANSACTIONS (Transaksi Toko)</option>
                      <option value="ADMIN">ADMIN (Laporan Admin)</option>
                      <option value="SECURITY">SECURITY (Anti-Delete/Edit)</option>
                    </select>
                  ) : (
                    <input
                      type="text"
                      required
                      value={ruleKey}
                      onChange={(e) => setRuleKey(e.target.value)}
                      placeholder={ruleScope === 'CONTACT' ? '6281234567890' : 'anti-delete / anti-edit'}
                      className="rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-2 font-mono text-xs text-[var(--md-on-surface)]"
                    />
                  )}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={ruleMode}
                    onChange={(e) => setRuleMode(e.target.value as ForwardTargetMode)}
                    className="rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-2 text-xs text-[var(--md-on-surface)]"
                  >
                    <option value="OWNER">OWNER</option>
                    <option value="NUMBER">NUMBER</option>
                    <option value="GROUP">GROUP</option>
                  </select>
                  <input
                    type="text"
                    value={ruleTargetJid}
                    disabled={ruleMode === 'OWNER'}
                    onChange={(e) => setRuleTargetJid(e.target.value)}
                    placeholder={ruleMode === 'OWNER' ? '(otomatis owner)' : ruleMode === 'GROUP' ? 'group:120363xxx atau xxx@g.us' : '628xxx'}
                    className="rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2.5 py-2 font-mono text-xs text-[var(--md-on-surface)] disabled:opacity-50"
                  />
                </div>
                {ruleMode === 'GROUP' && joinedGroups.length > 0 && (
                  <select
                    value=""
                    onChange={(e) => {
                      if (e.target.value) setRuleTargetJid(e.target.value);
                    }}
                    className="w-full rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2 py-1.5 text-[11px] text-[var(--md-on-surface-variant)]"
                  >
                    <option value="">-- Pilih grup target dari daftar grup aktif --</option>
                    {joinedGroups.map((g) => (
                      <option key={g.groupId} value={g.groupId}>
                        {g.subject} ({g.size} anggota · {g.groupId})
                      </option>
                    ))}
                  </select>
                )}

                <div className="rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] p-2.5 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-[var(--md-on-surface-variant)]">
                      Tujuan Ekstra / Multi-Destination ({ruleExtraTargets.length}/6)
                    </span>
                  </div>
                  {ruleExtraTargets.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {ruleExtraTargets.map((et, idx) => (
                        <span
                          key={`${et.mode}-${et.targetJid}-${idx}`}
                          className="inline-flex items-center gap-1 rounded border border-[var(--md-primary)]/40 bg-[var(--md-primary-container)]/10 px-2 py-0.5 font-mono text-[11px] text-[var(--md-primary)]"
                        >
                          <span>
                            {et.label ? `${et.label} · ` : ''}
                            {et.mode} {et.targetJid || 'OWNER'}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setRuleExtraTargets((prev) => prev.filter((_, i) => i !== idx))
                            }
                            className="text-[#9F1239] dark:text-[#FB7185] hover:text-[var(--md-on-surface)]"
                            aria-label="Hapus tujuan ekstra"
                          >
                            ×
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                  <div className="grid grid-cols-12 gap-1.5">
                    <select
                      value={extraTargetMode}
                      onChange={(e) => setExtraTargetMode(e.target.value as ForwardTargetMode)}
                      className="col-span-4 rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2 py-1 text-[11px] text-[var(--md-on-surface)]"
                    >
                      <option value="NUMBER">NUMBER</option>
                      <option value="GROUP">GROUP</option>
                      <option value="OWNER">OWNER</option>
                    </select>
                    <input
                      type="text"
                      value={extraTargetJid}
                      disabled={extraTargetMode === 'OWNER'}
                      onChange={(e) => setExtraTargetJid(e.target.value)}
                      placeholder={extraTargetMode === 'OWNER' ? 'Owner' : '628xx / xxx@g.us'}
                      className="col-span-5 rounded border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] px-2 py-1 font-mono text-[11px] text-[var(--md-on-surface)] disabled:opacity-50"
                    />
                    <button
                      type="button"
                      onClick={handleAddExtraTarget}
                      disabled={ruleExtraTargets.length >= 6}
                      className="col-span-3 rounded border border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/10 px-2 py-1 text-[11px] font-semibold text-[var(--md-primary)] disabled:opacity-45"
                    >
                      + Target
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={mutating}
                  className="w-full rounded-lg border border-[var(--md-primary)]/50 bg-[var(--md-primary-container)]/15 px-4 py-2 text-xs font-semibold text-[var(--md-on-surface)] hover:bg-[var(--md-primary-container)]/25 disabled:opacity-50"
                >
                  {editingRuleId ? 'Simpan Perubahan Aturan' : 'Tambah Aturan Routing'}
                </button>
              </form>
            </section>

            <section className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5 lg:col-span-7 space-y-5">
              <div>
                <h3 className="font-display text-base font-bold text-[var(--md-on-surface)]">
                  Aturan Override ({forwarding?.rules.length ?? 0})
                </h3>
                <div className="mt-2 divide-y divide-black/[0.08] dark:divide-white/[0.08] rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)]">
                  {(forwarding?.rules ?? []).length === 0 ? (
                    <p className="p-4 text-xs text-[var(--md-on-surface-variant)]">Belum ada aturan override; semua menggunakan tujuan default.</p>
                  ) : (
                    forwarding?.rules.map((r) => (
                      <div key={r.id} className="flex items-center justify-between gap-2 p-3 text-xs">
                        <div className="min-w-0 flex-1 break-words space-y-1">
                          <div>
                            <span className="font-mono text-[var(--md-primary)]">
                              [{r.scope}:{r.key}]
                            </span>{' '}
                            <span className="text-[var(--md-on-surface-variant)]">-&gt;</span>{' '}
                            <span className="font-mono text-[var(--md-on-surface)] break-all">
                              {r.mode} {r.targetJid}
                            </span>
                          </div>
                          {r.extraTargets && r.extraTargets.length > 0 && (
                            <div className="flex flex-wrap gap-1">
                              {r.extraTargets.map((et, idx) => (
                                <span
                                  key={`${r.id}-et-${idx}`}
                                  className="rounded border border-[var(--md-primary)]/35 bg-[var(--md-primary-container)]/10 px-1.5 py-0.5 font-mono text-[11px] text-[var(--md-primary)]"
                                >
                                  +{et.mode} {et.targetJid || 'OWNER'}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            disabled={mutating}
                            onClick={() => void handleToggleForwardRule(r)}
                            className={`rounded border px-2 py-0.5 font-mono text-[11px] font-semibold ${
                              r.enabled
                                ? 'border-[var(--md-primary)]/45 bg-[var(--md-primary-container)]/10 text-[var(--md-primary)]'
                                : 'border-black/[0.08] dark:border-white/[0.08] text-[var(--md-on-surface-variant)]'
                            }`}
                          >
                            {r.enabled ? 'ON' : 'OFF'}
                          </button>
                          <button
                            type="button"
                            disabled={mutating}
                            onClick={() => handleEditForwardRule(r)}
                            aria-label={`Edit aturan ${r.scope}:${r.key}`}
                            className="p-1 text-[var(--md-on-surface-variant)] hover:text-[var(--md-primary)] disabled:opacity-50"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={mutating}
                            onClick={() =>
                              setPendingConfirm({
                                kind: 'rule',
                                id: r.id,
                                label: `${r.scope}:${r.key} (${r.mode})`,
                              })
                            }
                            aria-label={`Hapus aturan ${r.scope}:${r.key}`}
                            className="p-1 text-[#9F1239] dark:text-[#FB7185] hover:text-[#881337] dark:hover:text-[#FB7185]/80 disabled:opacity-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div>
                <h3 className="font-display text-sm font-bold text-[var(--md-on-surface)]">
                  Riwayat Routing Terbaru
                </h3>
                <div className="mt-2 max-h-60 overflow-y-auto divide-y divide-black/[0.06] dark:divide-white/[0.056] rounded-lg border border-black/[0.06] dark:border-white/[0.056] bg-[var(--md-surface-dim)] px-3 text-xs">
                  {(forwarding?.history ?? []).length === 0 ? (
                    <p className="py-4 text-xs text-[var(--md-on-surface-variant)]">
                      {language === 'id'
                        ? 'Belum ada riwayat routing forwarding pada runtime ini.'
                        : 'No forwarding routing history recorded yet.'}
                    </p>
                ) : (
                  (forwarding?.history ?? []).slice(0, 20).map((h) => (
                    <div key={h.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                      <div className="min-w-0">
                        <span className="font-mono text-[11px] text-[var(--md-primary)]">{h.status}</span>{' '}
                        <span className="font-mono text-[var(--md-on-surface)]">{h.sourcePlugin}</span>{' '}
                        <span className="text-[var(--md-on-surface-variant)]">-&gt; {h.targetMode}</span>
                      </div>
                      <span className="font-mono text-[11px] text-[var(--md-on-surface-variant)] tabular-nums">
                        {formatIndonesianTimeOnly(h.timestampMs)}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
            </section>
          </div>
        </div>
      )}

      {tab === 'private-chat' && (
        <PrivateChatForwarderPanel
          language={language}
          isMock={isMock}
          sensorNomor={sensorNomor}
          contacts={contacts}
          botInfo={botInfo}
        />
      )}

      {tab === 'alerts' && (
        <div className="grid gap-6 lg:grid-cols-2">
          {/* Keyword Alerts */}
          <section className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5 space-y-4">
            <div className="flex items-center gap-2 border-b border-black/[0.08] dark:border-white/[0.08] pb-3">
              <BellRing className="h-4 w-4 text-[var(--md-primary)]" />
              <h3 className="font-display text-base font-bold text-[var(--md-on-surface)]">
                Keyword Alerts (#alert)
              </h3>
            </div>
            <form onSubmit={(e) => void handleAddAlert(e)} className="space-y-2.5">
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
                <input
                  type="text"
                  required
                  value={alertKeyword}
                  onChange={(e) => setAlertKeyword(e.target.value)}
                  placeholder="Kata kunci (contoh: transfer, urgent)"
                  className="sm:col-span-7 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-xs text-[var(--md-on-surface)]"
                />
                <select
                  value={alertScope}
                  onChange={(e) => setAlertScope(e.target.value as 'ALL' | 'PERSONAL' | 'GROUP')}
                  className="sm:col-span-5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-2 py-2 text-xs text-[var(--md-on-surface)]"
                >
                  <option value="ALL">ALL Chats</option>
                  <option value="PERSONAL">PERSONAL Only</option>
                  <option value="GROUP">GROUP Only</option>
                </select>
              </div>
              <div className="flex items-center justify-between gap-3">
                <label className="flex items-center gap-2 text-xs text-[var(--md-on-surface-variant)]">
                  <input
                    type="checkbox"
                    checked={alertCaseSensitive}
                    onChange={(e) => setAlertCaseSensitive(e.target.checked)}
                    className="accent-[var(--md-primary)]"
                  />
                  <span>Case Sensitive</span>
                </label>
                <button
                  type="submit"
                  disabled={mutating}
                  className="rounded-lg bg-[var(--md-primary-container)] px-4 py-1.5 text-xs font-semibold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-50"
                >
                  Tambah Alert
                </button>
              </div>
            </form>

            <div className="divide-y divide-black/[0.08] dark:divide-white/[0.08] rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)]">
              {alerts.length === 0 ? (
                <p className="p-4 text-xs text-[var(--md-on-surface-variant)]">Belum ada aturan keyword alert.</p>
              ) : (
                alerts.map((al) => (
                  <div key={al.id} className="flex items-center justify-between gap-2 p-3 text-xs">
                    <div className="min-w-0 break-words">
                      <span className="font-mono font-bold text-[var(--md-on-surface)]">"{al.keyword}"</span>
                      <span className="ml-2 font-mono text-[11px] text-[var(--md-on-surface-variant)]">
                        {al.targetScope} · {al.hitCount} hits
                      </span>
                    </div>
                    <button
                      type="button"
                      disabled={mutating}
                      onClick={() =>
                        setPendingConfirm({
                          kind: 'alert',
                          id: al.id,
                          label: `"${al.keyword}"`,
                        })
                      }
                      aria-label={`Hapus alert ${al.keyword}`}
                      className="shrink-0 p-1 text-[#9F1239] dark:text-[#FB7185] hover:text-[#881337] dark:hover:text-[#FB7185]/80 disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </section>

          {/* Contact Monitor */}
          <section className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-container)] p-5 space-y-4">
            <div className="flex items-center gap-2 border-b border-black/[0.08] dark:border-white/[0.08] pb-3">
              <Eye className="h-4 w-4 text-[var(--md-primary)]" />
              <h3 className="font-display text-base font-bold text-[var(--md-on-surface)]">
                Contact Monitor (#monitor)
              </h3>
            </div>
            <form onSubmit={(e) => void handleAddMonitor(e)} className="grid grid-cols-1 gap-2 sm:grid-cols-12">
              <input
                type="text"
                required
                value={monPhone}
                onChange={(e) => setMonPhone(e.target.value)}
                placeholder="6281234567890"
                className="sm:col-span-5 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 font-mono text-xs text-[var(--md-on-surface)]"
              />
              <input
                type="text"
                value={monLabel}
                onChange={(e) => setMonLabel(e.target.value)}
                placeholder="Label kontak"
                className="sm:col-span-4 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)] px-3 py-2 text-xs text-[var(--md-on-surface)]"
              />
              <button
                type="submit"
                disabled={mutating}
                className="sm:col-span-3 rounded-lg bg-[var(--md-primary-container)] px-3 py-2 text-xs font-semibold text-[var(--md-on-surface)] hover:brightness-110 disabled:opacity-50"
              >
                Monitor
              </button>
            </form>

            <div className="divide-y divide-black/[0.08] dark:divide-white/[0.08] rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-[var(--md-surface-dim)]">
              {monitors.length === 0 ? (
                <p className="p-4 text-xs text-[var(--md-on-surface-variant)]">Belum ada kontak yang dimonitor presence-nya.</p>
              ) : (
                monitors.map((m) => (
                  <div key={m.phoneNumber} className="flex items-center justify-between gap-2 p-3 text-xs">
                    <div className="min-w-0 break-words">
                      <span className="font-semibold text-[var(--md-on-surface)]">{m.label}</span>{' '}
                      <span className="font-mono text-[var(--md-primary)]">
                        {formatPhoneWithSensor(m.phoneNumber, sensorNomor)}
                      </span>
                      <p className="font-mono text-[11px] text-[var(--md-on-surface-variant)]">
                        {m.lastStatusNote ?? 'Menunggu event presence.update'}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={mutating}
                      onClick={() =>
                        setPendingConfirm({
                          kind: 'monitor',
                          phoneNumber: m.phoneNumber,
                          label: `${m.label} (${m.phoneNumber})`,
                        })
                      }
                      aria-label={`Hapus monitor ${m.phoneNumber}`}
                      className="shrink-0 p-1 text-[#9F1239] dark:text-[#FB7185] hover:text-[#881337] dark:hover:text-[#FB7185]/80 disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      )}

      <ConfirmActionModal
        open={Boolean(pendingConfirm)}
        title={
          pendingConfirm?.kind === 'priority'
            ? 'Hapus Kontak Prioritas?'
            : pendingConfirm?.kind === 'rule'
            ? 'Hapus Aturan Override?'
            : pendingConfirm?.kind === 'alert'
            ? 'Hapus Keyword Alert?'
            : 'Hapus Contact Monitor?'
        }
        description={`Tindakan ini akan menghapus ${pendingConfirm?.label ?? 'item ini'} dari konfigurasi aktif runtime.`}
        confirmLabel="Ya, Hapus"
        cancelLabel="Batal"
        busy={mutating}
        onCancel={() => setPendingConfirm(null)}
        onConfirm={executeConfirmedDelete}
      />
    </div>
  );
};
